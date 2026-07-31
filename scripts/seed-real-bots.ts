/**
 * 自走棋扑克模式 — 真人玩家风格 Bot 数据播种脚本
 *
 * 参考真人玩家快照数据生成 10 组 Bot（获胜天 11-15 × 2 变体），
 * 取代之前的通用/流派 Bot 数据。
 *
 * 运行方式:
 *   npx tsx scripts/seed-real-bots.ts
 *
 * 效果:
 *   1. 清除所有旧的 Bot 快照和玩家记录
 *   2. 生成 10 个真人玩家风格 Bot 快照
 *   3. 写入数据库
 */
import { initAcTables, AcSnapshotDB, AcPlayerEloDB, AcBotPlayerDB } from '../src/server/db/ac-db.js';
import { generateRealBots, generateRealBotElo, countRealBots, getRealBotNames } from '../src/server/bot-generator-real.js';

// ─── 主流程 ──────────────────────────────────────────

function main(): void {
  console.log('═══════════════════════════════════════════');
  console.log('  真人玩家风格 Bot 数据播种开始');
  console.log('═══════════════════════════════════════════');

  // 1. 确保表已创建
  initAcTables();
  console.log('✓ 数据库表已就绪');

  // 2. 清除所有旧 Bot 数据（伪装真人后不再使用 ac_bot_players，清掉历史残留）
  AcSnapshotDB.deleteAllBotSnapshots();
  AcBotPlayerDB.deleteAll();
  console.log('✓ 已清除所有旧 Bot 快照 + ac_bot_players 记录');

  // 3. 生成数据
  console.log('\n📊 真人风格 Bot 数据概览:');
  const info = countRealBots();
  console.log(`  ${info.bots} 个 Bot × 获胜天 11-15（各 2 组）= ${info.days} 个快照`);
  console.log(`  Bot 名称: ${getRealBotNames().join(' / ')}`);

  const allSnapshots = generateRealBots();
  console.log(`\n✓ 生成了 ${allSnapshots.length} 个快照`);

  // 4. 写入 ELO 记录（伪装真人，供 ELO 匹配命中）
  const eloRows = generateRealBotElo();
  for (const row of eloRows) {
    AcPlayerEloDB.upsert(row);
  }
  console.log(`✓ 已写入 ${eloRows.length} 个 Bot ELO 记录（伪装真人）`);

  // 5. 写入快照（is_bot=0，走真人快照池）
  const dbRows = allSnapshots.map(s => ({
    id: s.id,
    playerId: s.playerId,
    day: s.day,
    handCards: s.handCards,
    warehouseCards: s.warehouseCards,
    heroName: s.heroName,
    isBot: false,
    heroId: s.heroId ?? null,
  }));

  AcSnapshotDB.bulkInsert(dbRows);
  console.log(`✓ 已写入 ${dbRows.length} 个快照到数据库`);

  // 6. 打印验证信息
  console.log('\n🔍 验证摘要:');

  // 按玩家统计
  const byPlayer = new Map<string, number>();
  for (const s of allSnapshots) {
    byPlayer.set(s.playerId, (byPlayer.get(s.playerId) ?? 0) + 1);
  }
  console.log('  按 Bot（playerId）统计快照数:');
  for (const [pid, cnt] of byPlayer) {
    console.log(`    ${pid}: ${cnt} 天`);
  }

  // 按天统计每个天的 Bot 快照数
  const byDay = new Map<number, number>();
  for (const s of allSnapshots) {
    byDay.set(s.day, (byDay.get(s.day) ?? 0) + 1);
  }
  console.log('\n  按天分布:');
  for (let day = 1; day <= 15; day++) {
    const count = byDay.get(day) ?? 0;
    // 获胜天 ∈ [11,15]，每个获胜天 2 组
    // day ≤ 11 → 全部10; day=12 → 8; day=13 → 6; day=14 → 4; day=15 → 2
    const expected = day <= 11 ? 10 : Math.max(0, 2 * (16 - day));
    const status = count === expected ? '✓' : '✗';
    console.log(`    ${status} Day ${day.toString().padStart(2)}: ${count.toString().padStart(4)} 快照 (期望 ${expected})`);
  }

  console.log('\n═══════════════════════════════════════════');
  console.log('  ✅ 播种完成!');
  console.log('═══════════════════════════════════════════');
}

main();
