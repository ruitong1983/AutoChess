/**
 * 流派强度评估脚本
 *
 * 遍历每个流派 Bot 的快照，以每个 Bot 为玩家与同天其余 Bot 对战，
 * 统计胜率评估流派强度。
 *
 * 运行: npx tsx scripts/evaluate-synergy-strength.ts
 */
import Database from 'better-sqlite3';
import type { AcCard, HeroId } from '../src/types/card.js';
import type { AcSnapshotRow } from '../src/server/db/ac-db.js';
import { calculateSynergies } from '../src/server/synergy-engine.js';
import { resolveBattle, type BattleHeroContext } from '../src/server/battle-resolver.js';

// ─── 类型 ──────────────────────────────────────────────

interface SynergyStat {
  synergyId: string;
  synergyName: string;
  icon: string;
  totalBattles: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;       // 总胜率 (含平局分母)
  effectiveWinRate: number;  // 有效胜率 (不计平局)
  byDay: Record<number, { battles: number; wins: number; losses: number; draws: number }>;
  byOpponent: Record<string, { battles: number; wins: number }>;
}

// ─── 辅助 ──────────────────────────────────────────────

/** 行列转置: [synergyId][day] → AcSnapshotRow[] */
function groupBySynergyAndDay(rows: AcSnapshotRow[]): Map<string, Map<number, AcSnapshotRow[]>> {
  const grouped = new Map<string, Map<number, AcSnapshotRow[]>>();

  for (const row of rows) {
    // player_id 格式: synergy-{template.id}-{winDay}-{botIndex}
    // template.id 可能含连字符 (heart-eternal) 也可能不含 (resonance)
    // 所以最后 2 节总是 winDay 和 botIndex
    const parts = row.player_id.split('-');
    if (parts.length < 4) continue; // 最少: synergy-id-winDay-botIndex
    const synergyId = parts.slice(1, -2).join('-');
    const day = row.day;

    if (!grouped.has(synergyId)) grouped.set(synergyId, new Map());
    const byDay = grouped.get(synergyId)!;
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day)!.push(row);
  }

  return grouped;
}

/** 从 player_id 解析 synergy id */
function parseSynergyId(playerId: string): string {
  const parts = playerId.split('-');
  return parts.slice(1, -2).join('-');
}

/** 从 AcSnapshotRow 构建 9 格手牌数组 */
function toHandCards(row: AcSnapshotRow): (AcCard | null)[] {
  const cards: AcCard[] = JSON.parse(row.hand_cards);
  const hand: (AcCard | null)[] = [];
  for (let i = 0; i < 9; i++) hand[i] = cards[i] ?? null;
  return hand;
}

// ─── 名称映射 ──────────────────────────────────────────

const SYNERGY_NAMES: Record<string, { name: string; icon: string }> = {
  'heart-eternal': { name: '永恒之心', icon: '♥' },
  'spade-assassin': { name: '暗影刺杀', icon: '♠' },
  'diamond-bulwark': { name: '不破金盾', icon: '♦' },
  'plague-source': { name: '瘟疫之源', icon: '♣' },
  'bloodthirst': { name: '嗜血狂战', icon: '⚔️' },
  'thorn-poison': { name: '荆棘毒阵', icon: '☠️' },
  'sacred-cycle': { name: '圣盾永动', icon: '♻️' },
  'black-death': { name: '黑死病', icon: '💀' },
  'swift-rush': { name: '疾风快攻', icon: '⚡' },
  'heavy-strike': { name: '聚能重击', icon: '💥' },
  'resonance': { name: '同频共振', icon: '🧲' },
  'all-in': { name: '孤注一掷', icon: '🎯' },
};

// ─── 主逻辑 ────────────────────────────────────────────

function main(): void {
  const db = new Database('data/auto-chess.db');

  // 1. 读取所有 is_bot=1 的快照
  const allBotRows = db.prepare(
    'SELECT * FROM ac_snapshots WHERE is_bot=1 ORDER BY player_id, day'
  ).all() as AcSnapshotRow[];

  console.log(`📊 共读取 ${allBotRows.length} 个 Bot 快照\n`);

  // 2. 按 synergy + day 分组
  const grouped = groupBySynergyAndDay(allBotRows);

  // 3. 初始化统计
  const stats = new Map<string, SynergyStat>();
  for (const [synergyId, info] of Object.entries(SYNERGY_NAMES)) {
    stats.set(synergyId, {
      synergyId,
      synergyName: info.name,
      icon: info.icon,
      totalBattles: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      winRate: 0,
      effectiveWinRate: 0,
      byDay: {},
      byOpponent: {},
    });
  }

  // 4. 模拟对战
  let totalBattles = 0;
  const dayBuckets = new Set<number>();

  // 收集所有 day
  for (const [, byDay] of grouped) {
    for (const day of byDay.keys()) {
      dayBuckets.add(day);
    }
  }

  const sortedDays = [...dayBuckets].sort((a, b) => a - b);
  console.log(`📅 对战天数: ${sortedDays.join(', ')}\n`);

  for (const day of sortedDays) {
    // 收集该天的所有 Bot（来自各流派）
    const dayBots: AcSnapshotRow[] = [];
    for (const [, byDay] of grouped) {
      const bots = byDay.get(day);
      if (bots) dayBots.push(...bots);
    }

    if (dayBots.length < 2) {
      console.log(`  Day ${day}: 只有 ${dayBots.length} 个 Bot, 跳过`);
      continue;
    }

    console.log(`  Day ${day}: ${dayBots.length} 个 Bot 参与对战`);

    // 每个 Bot 作为玩家与其他所有 Bot 对战
    for (let i = 0; i < dayBots.length; i++) {
      const playerRow = dayBots[i];
      const playerSynergyId = parseSynergyId(playerRow.player_id);
      const playerCards = toHandCards(playerRow);

      // 跳过无法解析的
      if (!stats.has(playerSynergyId)) continue;

      for (let j = 0; j < dayBots.length; j++) {
        if (i === j) continue; // 不打自己
        const opponentRow = dayBots[j];

        // 跳过无法解析的
        const opponentSynergyId = parseSynergyId(opponentRow.player_id);
        if (!stats.has(opponentSynergyId)) continue;

        const opponentCards = toHandCards(opponentRow);

        // 计算双方的流派状态
        const playerSynergies = calculateSynergies(playerCards);
        const opponentSynergies = calculateSynergies(opponentCards);

        // 构建英雄上下文
        const heroContext: BattleHeroContext = {
          playerHeroId: (playerRow.hero_id as HeroId) || undefined,
          opponentHeroId: (opponentRow.hero_id as HeroId) || undefined,
        };

        const result = resolveBattle(playerCards, opponentCards, playerSynergies, heroContext, opponentSynergies);

        const stat = stats.get(playerSynergyId)!;
        stat.totalBattles++;

        if (result.winner === 'player') {
          stat.wins++;
        } else if (result.winner === 'opponent') {
          stat.losses++;
        } else {
          stat.draws++;
        }

        // 按天统计
        if (!stat.byDay[day]) {
          stat.byDay[day] = { battles: 0, wins: 0, losses: 0, draws: 0 };
        }
        stat.byDay[day].battles++;
        if (result.winner === 'player') stat.byDay[day].wins++;
        else if (result.winner === 'opponent') stat.byDay[day].losses++;
        else stat.byDay[day].draws++;

        // 按对手统计
        if (!stat.byOpponent[opponentSynergyId]) {
          stat.byOpponent[opponentSynergyId] = { battles: 0, wins: 0 };
        }
        stat.byOpponent[opponentSynergyId].battles++;
        if (result.winner === 'player') stat.byOpponent[opponentSynergyId].wins++;

        totalBattles++;
      }
    }
  }

  // 5. 计算胜率
  for (const stat of stats.values()) {
    stat.winRate = stat.totalBattles > 0
      ? Math.round((stat.wins / stat.totalBattles) * 10000) / 100
      : 0;
    const nonDraws = stat.totalBattles - stat.draws;
    stat.effectiveWinRate = nonDraws > 0
      ? Math.round((stat.wins / nonDraws) * 10000) / 100
      : 0;
  }

  // 6. 输出
  const sorted = [...stats.values()].sort((a, b) => b.effectiveWinRate - a.effectiveWinRate);

  console.log('\n' + '='.repeat(90));
  console.log('🏆 流派强度排名 (按有效胜率降序)');
  console.log('='.repeat(90));
  console.log('');
  console.log(
    ` ${'排名'.padStart(2)} | ${'流派'.padEnd(14)} | ${'总场'.padStart(5)} | ${'胜'.padStart(4)} | ${'负'.padStart(4)} | ${'平'.padStart(3)} | ${'胜率'.padStart(6)} | ${'有效胜率'.padStart(8)} | ${'强度评级'}`
  );
  console.log('-'.repeat(90));

  let rank = 1;
  for (const stat of sorted) {
    const rating = stat.effectiveWinRate >= 55 ? '💪强势'
      : stat.effectiveWinRate >= 48 ? '✅均衡'
      : stat.totalBattles > 0 ? '📉弱势'
      : '❓数据不足';
    console.log(
      ` ${String(rank++).padStart(2)} | ${(stat.icon + ' ' + stat.synergyName).padEnd(14)} | ` +
      `${String(stat.totalBattles).padStart(5)} | ${String(stat.wins).padStart(4)} | ` +
      `${String(stat.losses).padStart(4)} | ${String(stat.draws).padStart(3)} | ` +
      `${stat.winRate.toFixed(1).padStart(5)}% | ${stat.effectiveWinRate.toFixed(1).padStart(5)}% | ${rating}`
    );
  }

  // 7. 按天详细输出
  console.log('\n' + '='.repeat(90));
  console.log('📅 按天胜率详情');
  console.log('='.repeat(90));

  for (const day of sortedDays) {
    console.log(`\n  Day ${day}:`);
    const dayStats: { synergy: string; icon: string; wins: number; total: number }[] = [];

    for (const stat of sorted) {
      const d = stat.byDay[day];
      if (d && d.battles > 0) {
        dayStats.push({
          synergy: stat.synergyName,
          icon: stat.icon,
          wins: d.wins,
          total: d.battles,
        });
      }
    }

    dayStats.sort((a, b) => b.wins / b.total - a.wins / a.total);
    for (const ds of dayStats) {
      const rate = Math.round((ds.wins / ds.total) * 100);
      const bar = '█'.repeat(Math.floor(rate / 10)) + '░'.repeat(10 - Math.floor(rate / 10));
      console.log(`    ${ds.icon} ${ds.synergy.padEnd(10)} ${bar} ${rate}% (${ds.wins}/${ds.total})`);
    }
  }

  // 8. 对阵矩阵
  console.log('\n' + '='.repeat(90));
  console.log('🔄 对阵矩阵 (行=玩家胜率 vs 列=对手)');
  console.log('='.repeat(90));
  console.log('');

  const ids = sorted.map(s => s.synergyId);
  const names = sorted.map(s => s.icon);
  // 列标题
  process.stdout.write(' '.repeat(14));
  for (const n of names) process.stdout.write(` ${n.padStart(4)} `);
  console.log('');

  for (const stat of sorted) {
    const label = stat.icon + stat.synergyName.substring(0, 6);
    process.stdout.write(label.padEnd(14));
    for (const oppId of ids) {
      const vs = stat.byOpponent[oppId];
      if (vs && vs.battles > 0) {
        const wr = Math.round((vs.wins / vs.battles) * 100);
        const color = wr >= 60 ? '🟢' : wr >= 40 ? '🟡' : '🔴';
        process.stdout.write(` ${color}${String(wr).padStart(2)}% `);
      } else {
        process.stdout.write(`  ───  `);
      }
    }
    console.log('');
  }

  // 9. 总结分析
  console.log('\n' + '='.repeat(90));
  console.log('📋 综合分析');
  console.log('='.repeat(90));
  console.log('');
  console.log(`总对战数: ${totalBattles}`);
  console.log(`参与流派: ${sorted.length}`);

  // Top 3
  console.log('\n🥇 Top 3 强势流派:');
  for (let i = 0; i < Math.min(3, sorted.length); i++) {
    const s = sorted[i];
    console.log(`  ${i + 1}. ${s.icon} ${s.synergyName}: 有效胜率 ${s.effectiveWinRate}%`);
  }

  // Bottom 3
  console.log('\n🥉 Bottom 3 弱势流派:');
  for (let i = Math.max(0, sorted.length - 3); i < sorted.length; i++) {
    const s = sorted[i];
    console.log(`  ${sorted.length - i}. ${s.icon} ${s.synergyName}: 有效胜率 ${s.effectiveWinRate}%`);
  }

  // 稳定性分析: 各天胜率方差（标准差）
  console.log('\n📈 稳定性分析 (按天胜率波动):');
  for (const stat of sorted) {
    const rates = Object.entries(stat.byDay)
      .filter(([, d]) => d.battles > 0)
      .map(([day, d]) => ({ day: parseInt(day), rate: d.battles > 0 ? d.wins / d.battles : 0 }));

    if (rates.length >= 3) {
      const mean = rates.reduce((s, r) => s + r.rate, 0) / rates.length;
      const variance = rates.reduce((s, r) => s + (r.rate - mean) ** 2, 0) / rates.length;
      const stddev = Math.round(Math.sqrt(variance) * 1000) / 10;
      const stability = stddev <= 12 ? '🟢稳定' : stddev <= 20 ? '🟡波动' : '🔴大起大落';
      console.log(`  ${stat.icon} ${stat.synergyName.padEnd(10)} 标准差 ${stddev.toFixed(1)}% ${stability}`);
    }
  }

  // 10. 头对头综合胜率矩阵 (两侧平均)
  console.log('\n' + '='.repeat(90));
  console.log('⚖️ 头对头综合胜率 (两侧对战平均 — 行 vs 列的真实胜率)');
  console.log('='.repeat(90));
  console.log('');

  process.stdout.write(' '.repeat(14));
  for (const n of names) process.stdout.write(` ${n.padStart(4)} `);
  console.log('');

  for (const rowStat of sorted) {
    const label = rowStat.icon + rowStat.synergyName.substring(0, 6);
    process.stdout.write(label.padEnd(14));
    for (const colId of ids) {
      if (rowStat.synergyId === colId) {
        process.stdout.write(`   ⬤   `);
        continue;
      }
      // row vs col: row as player win rate + col as player loss rate → average
      const rowVsCol = rowStat.byOpponent[colId];
      const colVsRow = stats.get(colId)?.byOpponent[rowStat.synergyId];

      if (rowVsCol && colVsRow && rowVsCol.battles > 0 && colVsRow.battles > 0) {
        // row win rate = row as player wins / games
        const rowWinsAsPlayer = rowVsCol.wins;
        // col wins as player vs row → row loses those games
        const colWinsAsPlayer = colVsRow.wins;
        const colLossRows = colVsRow.battles - colWinsAsPlayer; // row wins as opponent
        const totalH2h = rowVsCol.battles + colVsRow.battles;
        const rowTotalWins = rowWinsAsPlayer + colLossRows;
        const combinedWr = Math.round((rowTotalWins / totalH2h) * 100);

        const color = combinedWr >= 60 ? '🟢' : combinedWr >= 45 ? '🟡' : '🔴';
        process.stdout.write(` ${color}${String(combinedWr).padStart(2)}% `);
      } else {
        process.stdout.write(`  ───  `);
      }
    }
    console.log('');
  }

  // 11. 平衡性建议
  console.log('\n' + '='.repeat(90));
  console.log('🔧 平衡性调整建议');
  console.log('='.repeat(90));
  console.log('');

  // 找出需要调整的
  interface BalanceSuggestion {
    synergyId: string;
    icon: string;
    name: string;
    msg: string;
  }
  const suggestions: BalanceSuggestion[] = [];

  for (const stat of sorted) {
    if (stat.effectiveWinRate >= 98) {
      suggestions.push({
        synergyId: stat.synergyId, icon: stat.icon, name: stat.synergyName,
        msg: `⚠️ 胜率 ${stat.effectiveWinRate}% — 建议削弱: 降低 CD 缩减或提高门槛条件`,
      });
    } else if (stat.effectiveWinRate <= 30) {
      suggestions.push({
        synergyId: stat.synergyId, icon: stat.icon, name: stat.synergyName,
        msg: `⚠️ 胜率 ${stat.effectiveWinRate}% — 建议增强: 提速或增加即时收益`,
      });
    }
  }

  // 特殊分析: 是否某些 synergy 在后期才能发力
  for (const stat of sorted) {
    const dayRates = Object.entries(stat.byDay)
      .filter(([, d]) => d.battles >= 10)
      .map(([day, d]) => ({ day: parseInt(day), rate: d.wins / d.battles }));
    if (dayRates.length < 5) continue;

    const early = dayRates.filter(d => d.day <= 5).reduce((s, r) => s + r.rate, 0) / Math.max(1, dayRates.filter(d => d.day <= 5).length);
    const late = dayRates.filter(d => d.day >= 10).reduce((s, r) => s + r.rate, 0) / Math.max(1, dayRates.filter(d => d.day >= 10).length);
    const gap = late - early;

    if (gap > 0.3) {
      suggestions.push({
        synergyId: stat.synergyId, icon: stat.icon, name: stat.synergyName,
        msg: `📈 后期发力型 (前期${(early*100).toFixed(0)}% → 后期${(late*100).toFixed(0)}%, +${(gap*100).toFixed(0)}%) — 可加强前期过渡或保持现状`,
      });
    } else if (gap < -0.3) {
      suggestions.push({
        synergyId: stat.synergyId, icon: stat.icon, name: stat.synergyName,
        msg: `📉 前期强势型 (前期${(early*100).toFixed(0)}% → 后期${(late*100).toFixed(0)}%, ${(gap*100).toFixed(0)}%) — 后期成长曲线需检查`,
      });
    }
  }

  for (const s of suggestions) {
    console.log(`  ${s.icon} ${s.name}: ${s.msg}`);
  }

  if (suggestions.length === 0) {
    console.log('  ✅ 所有流派胜率在合理范围内');
  }

  db.close();
}

main();
