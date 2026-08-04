/**
 * 自走棋扑克模式 — 真人玩家风格 Bot 快照生成器
 *
 * 参考真人玩家快照数据（6c057c58「radio」的 ♣ DoT 梅花流阵容，
 * 11 天通关）生成 10 组 Bot：
 *   获胜天 11-15，各 2 组（A/B 两套阵容变体）。
 * 每组含从第 1 天到获胜天的完整快照序列。
 *
 * 与流派 Bot 生成器的差异：
 *   - 阵容取材自真实玩家数据（♣ DoT 双彩虹核心 + 梅花辅助）
 *   - handCards 为扁平紧凑数组（无 null，与真人快照一致，
 *     由前端 centerPadSlots 补齐到 9 槽）
 */
import { AcSuit, AcRank } from '../types/card.js';
import type { AcCard, AcNumber, HeroId } from '../types/card.js';
import type { AcSnapshot } from '../types/snapshot.js';

// ─── 类型 ──────────────────────────────────────────────

interface RealCardSpec {
  suit: AcSuit;
  number: AcNumber;
  /** 5 个获胜天（11-15）对应的终态 rank */
  finalRanks: [AcRank, AcRank, AcRank, AcRank, AcRank];
  /** 该卡进入棋盘的起始天（1-based） */
  enterDay: number;
}

interface RealTemplate {
  /** 变体标识：'a' | 'b' */
  variant: 'a' | 'b';
  heroId: HeroId;
  cards: RealCardSpec[];
  warehouseCards: RealCardSpec[];
}

// ─── 星级权重助手 ──────────────────────────────────────

/** 根据获胜天获取第 N 天卡牌的合理星级（与流派 Bot 相同的渐进逻辑） */
function getTargetRank(
  card: RealCardSpec,
  day: number,
  winDay: number,
): AcRank {
  const winIndex = winDay - 11;
  const finalRank = card.finalRanks[winIndex] ?? AcRank.IRON;
  const enterDay = card.enterDay;

  if (day < enterDay) {
    throw new Error(`day ${day} < enterDay ${enterDay}`);
  }
  if (day >= winDay) return finalRank;

  // 从 enterDay (IRON) 到 winDay (finalRank) 的渐进升级
  const steps = finalRank === AcRank.RAINBOW ? 3
    : finalRank === AcRank.GOLD ? 2
    : finalRank === AcRank.SILVER ? 1
    : 0;

  if (steps === 0) return AcRank.IRON;

  const duration = winDay - enterDay;
  const elapsed = day - enterDay;
  const progress = elapsed / duration;

  const stepInterval = 1 / steps;
  const stepAchieved = Math.min(Math.floor(progress / stepInterval), steps);

  const rankValues: AcRank[] = [
    AcRank.IRON,
    AcRank.SILVER,
    AcRank.GOLD,
    AcRank.RAINBOW,
  ];
  return rankValues[stepAchieved];
}

/** 获取当天可用的棋盘槽位数（与 game engine 一致） */
function getMaxSlots(day: number): number {
  if (day >= 3) return 9;
  if (day === 2) return 7;
  return 5;
}

// ─── 阵容模板定义 ────────────────────────────────────
//
// 参考真人玩家 6c057c58 第 11 天最终阵容（♣ DoT 梅花流）：
//   11♣★★★★, 13♣★★, 10♣, 7♣★★, 6♣★★★★, 5♣★★, 14♣★★, 2♣★★, 2♣
// A 变体忠实复刻该阵容；B 变体用相近梅花数值替换辅助位形成区分。
// finalRanks 是 [day11, day12, day13, day14, day15] 对应的终态星级。
// 数值意义: 1=IRON, 2=SILVER, 4=GOLD, 8=RAINBOW

const REAL_TEMPLATES: RealTemplate[] = [
  // ══════════════════════════════════════════════════════
  // 变体 A — ♣ DoT 梅花流（复刻真人 11 天通关阵容）
  // ══════════════════════════════════════════════════════
  {
    variant: 'a',
    heroId: 'shopkeep',
    cards: [
      { suit: AcSuit.CLUB, number: 11, finalRanks: [8, 8, 8, 8, 8], enterDay: 1 }, // J 核心 ★★★★
      { suit: AcSuit.CLUB, number: 13, finalRanks: [2, 2, 4, 4, 8], enterDay: 2 }, // K
      { suit: AcSuit.CLUB, number: 10, finalRanks: [1, 2, 2, 4, 4], enterDay: 1 }, // 10
      { suit: AcSuit.CLUB, number: 7,  finalRanks: [2, 2, 4, 8, 8], enterDay: 1 }, // 7
      { suit: AcSuit.CLUB, number: 6,  finalRanks: [8, 8, 8, 8, 8], enterDay: 1 }, // 6 核心 ★★★★
      { suit: AcSuit.CLUB, number: 5,  finalRanks: [2, 2, 4, 4, 8], enterDay: 1 }, // 5
      { suit: AcSuit.CLUB, number: 14, finalRanks: [2, 2, 4, 8, 8], enterDay: 2 }, // A
      { suit: AcSuit.CLUB, number: 2,  finalRanks: [2, 4, 4, 8, 8], enterDay: 1 }, // 2
      { suit: AcSuit.CLUB, number: 2,  finalRanks: [1, 1, 2, 2, 4], enterDay: 1 }, // 2（二张）
    ],
    warehouseCards: [
      { suit: AcSuit.CLUB, number: 3, finalRanks: [1, 1, 2, 2, 4], enterDay: 1 },
      { suit: AcSuit.CLUB, number: 4, finalRanks: [1, 1, 2, 4, 4], enterDay: 1 },
    ],
  },

  // ══════════════════════════════════════════════════════
  // 变体 B — ♣ DoT 梅花流（相近梅花数值，辅助位差异化）
  // ══════════════════════════════════════════════════════
  {
    variant: 'b',
    heroId: 'samurai',
    cards: [
      { suit: AcSuit.CLUB, number: 11, finalRanks: [8, 8, 8, 8, 8], enterDay: 1 }, // J 核心 ★★★★
      { suit: AcSuit.CLUB, number: 12, finalRanks: [2, 2, 4, 4, 8], enterDay: 2 }, // Q
      { suit: AcSuit.CLUB, number: 9,  finalRanks: [1, 2, 2, 4, 4], enterDay: 1 }, // 9
      { suit: AcSuit.CLUB, number: 8,  finalRanks: [2, 2, 4, 8, 8], enterDay: 1 }, // 8
      { suit: AcSuit.CLUB, number: 6,  finalRanks: [8, 8, 8, 8, 8], enterDay: 1 }, // 6 核心 ★★★★
      { suit: AcSuit.CLUB, number: 4,  finalRanks: [2, 4, 4, 8, 8], enterDay: 1 }, // 4
      { suit: AcSuit.CLUB, number: 14, finalRanks: [2, 2, 4, 8, 8], enterDay: 2 }, // A
      { suit: AcSuit.CLUB, number: 3,  finalRanks: [2, 2, 4, 4, 4], enterDay: 1 }, // 3
      { suit: AcSuit.CLUB, number: 2,  finalRanks: [1, 1, 2, 2, 4], enterDay: 1 }, // 2
    ],
    warehouseCards: [
      { suit: AcSuit.CLUB, number: 5, finalRanks: [1, 1, 2, 2, 4], enterDay: 1 },
      { suit: AcSuit.CLUB, number: 7, finalRanks: [1, 1, 2, 4, 4], enterDay: 1 },
    ],
  },
];

// ─── Bot 名称池 ──────────────────────────────────────

/** 10 个 Bot 名（winDay 11-15 × 变体 A/B） */
const REAL_BOT_NAMES: string[] = [
  '病梅', '毒芽',        // 11 天
  '瘴气君', '腐蚀者',    // 12 天
  '万毒归宗', '瘟疫使徒', // 13 天
  '黑霉王', '枯荣道人',  // 14 天
  '灭世毒龙', '永恒瘟疫', // 15 天
];

// ─── 快照生成 ──────────────────────────────────────────

/** 根据 CardSpec 生成 AcCard */
function makeCard(
  spec: RealCardSpec,
  rank: AcRank,
  playerId: string,
  day: number,
): AcCard {
  const id = `real-${playerId}-${spec.suit}-${spec.number}-r${rank}-d${day}`;
  return { id, suit: spec.suit, number: spec.number, rank };
}

/**
 * 为单个 Bot 生成快照序列（第 1 天到获胜天）
 *
 * @param template 阵容模板（变体 A/B）
 * @param winDay 获胜天 (11-15)
 * @returns AcSnapshot[] 第 1 天到 winDay 的快照
 */
function generateRealBot(
  template: RealTemplate,
  winDay: number,
): AcSnapshot[] {
  const snapshots: AcSnapshot[] = [];
  const botPlayerId = `real-${winDay}-${template.variant}`;
  // 名字池按 (winDay-11)*2 + 变体索引 定位：a=0, b=1
  const nameIndex = (winDay - 11) * 2 + (template.variant === 'b' ? 1 : 0);
  const botName = REAL_BOT_NAMES[nameIndex] ?? `${winDay}天Bot-${template.variant}`;

  for (let day = 1; day <= winDay; day++) {
    const maxSlots = getMaxSlots(day);

    // 已入场的牌按模板顺序排列
    const entered = template.cards.filter(spec => spec.enterDay <= day);
    const activeSpecs = entered.slice(0, maxSlots);
    const overflowSpecs = entered.slice(maxSlots);

    // 主力牌：扁平紧凑数组（无 null，与真人快照一致）
    const handCards: AcCard[] = activeSpecs.map(spec => {
      const rank = getTargetRank(spec, day, winDay);
      return makeCard(spec, rank, botPlayerId, day);
    });

    // 仓库：溢出牌 + 模板候补牌，最多 5 张
    const warehouseCards: AcCard[] = [];
    for (const spec of [...overflowSpecs, ...template.warehouseCards]) {
      if (spec.enterDay > day) continue;
      if (warehouseCards.length >= 5) break;
      const rank = getTargetRank(spec, day, winDay);
      warehouseCards.push(makeCard(spec, rank, botPlayerId, day));
    }

    const snapshot: AcSnapshot = {
      id: `real-${botPlayerId}-day-${day}`,
      playerId: botPlayerId,
      day,
      handCards,
      warehouseCards,
      heroName: botName,
      isBot: false, // 伪装真人：is_bot=0，走真人快照池匹配
      createdAt: Date.now() + day * 1000, // 防止严格同时间戳
      heroId: template.heroId,
    };

    snapshots.push(snapshot);
  }

  return snapshots;
}

// ─── 批量生成 ──────────────────────────────────────

/**
 * 生成全部 10 组真人风格 Bot 快照
 *
 * 获胜天 11-15，各 2 组（变体 A/B）。
 *
 * @returns 所有 Bot 的快照列表（压平为一维数组，可直接插入 DB）
 */
export function generateRealBots(): AcSnapshot[] {
  const allSnapshots: AcSnapshot[] = [];

  for (let winDay = 11; winDay <= 15; winDay++) {
    for (const template of REAL_TEMPLATES) {
      const snapshots = generateRealBot(template, winDay);
      allSnapshots.push(...snapshots);
    }
  }

  return allSnapshots;
}

/**
 * 统计真人风格 Bot 数据量
 */
export function countRealBots(): { days: number; bots: number } {
  let totalDays = 0;
  for (let winDay = 11; winDay <= 15; winDay++) {
    totalDays += winDay * 2; // 每个获胜天 2 组
  }
  return { days: totalDays, bots: 10 };
}

/**
 * 获取 Bot 名称池（用于调试 / 信息展示）
 */
export function getRealBotNames(): string[] {
  return [...REAL_BOT_NAMES];
}

// ─── ELO 伪装真人 ──────────────────────────────────────

export interface RealBotEloRow {
  playerId: string;
  elo: number;
  wins: number;
  losses: number;
  draws: number;
  streak: number;
  peakElo: number;
}

/**
 * 生成 10 个 Bot 的 ELO 记录（伪装真人，供 ELO 匹配命中）
 *
 * ELO 按获胜天指数递增，覆盖青铜→传说全段位：
 *   11 天 → ~200，12 天 → ~600，13 天 → ~1100，14 天 → ~1700，15 天 → ~2200
 * 相邻 Bot 最大 ELO 差 ≤ 500（小于 findEloMatch 最大搜索范围 ±800），
 * 保证任意段位玩家都能匹配到对手，避免高段位 404。
 * 同获胜天两变体错开 ±50，避免排到一起被排除。
 */
export function generateRealBotElo(): RealBotEloRow[] {
  const baseByWinDay: Record<number, number> = {
    11: 200,
    12: 600,
    13: 1100,
    14: 1700,
    15: 2200,
  };
  const rows: RealBotEloRow[] = [];
  for (let winDay = 11; winDay <= 15; winDay++) {
    for (const variant of ['a', 'b'] as const) {
      const baseElo = baseByWinDay[winDay];
      const offset = variant === 'b' ? 50 : -50;
      const elo = baseElo + offset;
      rows.push({
        playerId: `real-${winDay}-${variant}`,
        elo,
        wins: 0,
        losses: 0,
        draws: 0,
        streak: 0,
        peakElo: elo,
      });
    }
  }
  return rows;
}
