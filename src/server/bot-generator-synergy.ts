/**
 * 自走棋扑克模式 — 基于流派的 Bot 快照生成器
 *
 * 为每个流派生成 6 组 Bot（分别在 10-15 天获胜），
 * 每组含 1-15 天的完整快照序列。
 * 卡牌构成贴合流派条件，星级按天数自然演进。
 */
import { AcSuit, AcRank, AcNumber } from '../types/card.js';
import type { AcCard, HeroId } from '../types/card.js';
import type { AcSnapshot } from '../types/snapshot.js';

// ─── 类型 ──────────────────────────────────────────────

interface CardSpec {
  suit: AcSuit;
  number: AcNumber;
  /** 6 个获胜天（10-15）对应的终态 rank */
  finalRanks: [AcRank, AcRank, AcRank, AcRank, AcRank, AcRank];
  /** 该卡进入棋盘的起始天（1-based） */
  enterDay: number;
  /** 是否核心流派牌（影响优先级排序） */
  isCore: boolean;
}

interface SynergyTemplate {
  id: string;
  name: string;
  icon: string;
  heroId: HeroId;
  cards: CardSpec[];
  warehouseCards: CardSpec[];
}

// ─── 星级权重助手 ──────────────────────────────────────

/** 根据获胜天获取第 N 天卡牌的合理星级 */
function getTargetRank(
  card: CardSpec,
  day: number,
  winDay: number,
): AcRank {
  // 找到 winDay 对应的 finalRank
  const winIndex = winDay - 10;
  const finalRank = card.finalRanks[winIndex] ?? AcRank.IRON;
  const enterDay = card.enterDay;

  if (day < enterDay) {
    // 还没入场，不该出现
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

  // 稳定分段升级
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

// ─── 12 流派模板定义 ───────────────────────────────────
//
// 每个模板定义 9 张主力牌 + 3 张候补牌。
// finalRanks 是 [day10, day11, day12, day13, day14, day15] 对应的终态星级。
// 数值意义: 1=IRON, 2=SILVER, 4=GOLD, 8=RAINBOW

const SYNERGY_TEMPLATES: SynergyTemplate[] = [

  // ══════════════════════════════════════════════════════
  // ① ♥ 永恒之心 — 6♥ 纯色回血流
  // ══════════════════════════════════════════════════════
  {
    id: 'heart-eternal', name: '永恒之心', icon: '♥',
    heroId: 'shopkeep',
    cards: [
      { suit: AcSuit.HEART, number: 2,  finalRanks: [1, 1, 2, 2, 4, 4], enterDay: 1, isCore: true },
      { suit: AcSuit.HEART, number: 3,  finalRanks: [1, 2, 2, 4, 4, 4], enterDay: 1, isCore: true },
      { suit: AcSuit.HEART, number: 5,  finalRanks: [2, 2, 4, 4, 4, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.HEART, number: 7,  finalRanks: [2, 2, 4, 4, 8, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.HEART, number: 10, finalRanks: [2, 4, 4, 8, 8, 8], enterDay: 2, isCore: true },
      { suit: AcSuit.HEART, number: 14, finalRanks: [1, 1, 2, 4, 4, 8], enterDay: 3, isCore: true },
      { suit: AcSuit.SPADE, number: 6,  finalRanks: [1, 1, 1, 2, 2, 4], enterDay: 1, isCore: false },
      { suit: AcSuit.DIAMOND, number: 4, finalRanks: [1, 1, 2, 2, 4, 4], enterDay: 1, isCore: false },
      { suit: AcSuit.CLUB, number: 9,   finalRanks: [1, 1, 1, 2, 2, 4], enterDay: 2, isCore: false },
    ],
    warehouseCards: [
      { suit: AcSuit.DIAMOND, number: 8,  finalRanks: [1, 1, 1, 2, 2, 2], enterDay: 1, isCore: false },
      { suit: AcSuit.SPADE, number: 11,   finalRanks: [1, 1, 1, 1, 2, 2], enterDay: 1, isCore: false },
    ],
  },

  // ══════════════════════════════════════════════════════
  // ② ♠ 暗影刺杀 — 6♠ 纯色爆发流
  // ══════════════════════════════════════════════════════
  {
    id: 'spade-assassin', name: '暗影刺杀', icon: '♠',
    heroId: 'samurai',
    cards: [
      { suit: AcSuit.SPADE, number: 2,   finalRanks: [1, 2, 2, 4, 4, 4], enterDay: 1, isCore: true },
      { suit: AcSuit.SPADE, number: 4,   finalRanks: [2, 2, 4, 4, 4, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.SPADE, number: 7,   finalRanks: [2, 4, 4, 8, 8, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.SPADE, number: 8,   finalRanks: [1, 2, 2, 4, 4, 8], enterDay: 2, isCore: true },
      { suit: AcSuit.SPADE, number: 11,  finalRanks: [2, 2, 4, 4, 8, 8], enterDay: 3, isCore: true },
      { suit: AcSuit.SPADE, number: 14,  finalRanks: [1, 1, 2, 4, 4, 8], enterDay: 4, isCore: true },
      { suit: AcSuit.HEART, number: 5,   finalRanks: [1, 1, 1, 2, 2, 4], enterDay: 1, isCore: false },
      { suit: AcSuit.DIAMOND, number: 3, finalRanks: [1, 1, 1, 2, 4, 4], enterDay: 1, isCore: false },
      { suit: AcSuit.CLUB, number: 9,    finalRanks: [1, 1, 2, 2, 4, 4], enterDay: 2, isCore: false },
    ],
    warehouseCards: [
      { suit: AcSuit.HEART, number: 10,  finalRanks: [1, 1, 1, 2, 2, 2], enterDay: 1, isCore: false },
      { suit: AcSuit.DIAMOND, number: 6, finalRanks: [1, 1, 1, 1, 2, 2], enterDay: 1, isCore: false },
    ],
  },

  // ══════════════════════════════════════════════════════
  // ③ ♦ 不破金盾 — 6♦ 纯色护盾流
  // ══════════════════════════════════════════════════════
  {
    id: 'diamond-bulwark', name: '不破金盾', icon: '♦',
    heroId: 'fatty',
    cards: [
      { suit: AcSuit.DIAMOND, number: 2,  finalRanks: [1, 2, 2, 4, 4, 4], enterDay: 1, isCore: true },
      { suit: AcSuit.DIAMOND, number: 3,  finalRanks: [2, 2, 4, 4, 4, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.DIAMOND, number: 6,  finalRanks: [1, 2, 4, 4, 8, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.DIAMOND, number: 8,  finalRanks: [2, 4, 4, 8, 8, 8], enterDay: 2, isCore: true },
      { suit: AcSuit.DIAMOND, number: 10, finalRanks: [2, 2, 4, 4, 8, 8], enterDay: 3, isCore: true },
      { suit: AcSuit.DIAMOND, number: 14, finalRanks: [1, 1, 2, 4, 4, 8], enterDay: 4, isCore: true },
      { suit: AcSuit.SPADE, number: 5,    finalRanks: [1, 1, 1, 2, 2, 4], enterDay: 1, isCore: false },
      { suit: AcSuit.HEART, number: 7,    finalRanks: [1, 1, 2, 2, 4, 4], enterDay: 1, isCore: false },
      { suit: AcSuit.CLUB, number: 9,     finalRanks: [1, 1, 1, 2, 2, 4], enterDay: 2, isCore: false },
    ],
    warehouseCards: [
      { suit: AcSuit.HEART, number: 4,  finalRanks: [1, 1, 1, 1, 2, 2], enterDay: 1, isCore: false },
      { suit: AcSuit.SPADE, number: 11, finalRanks: [1, 1, 1, 2, 2, 2], enterDay: 1, isCore: false },
    ],
  },

  // ══════════════════════════════════════════════════════
  // ④ ♣ 瘟疫之源 — 6♣ 纯色 DoT 流
  // ══════════════════════════════════════════════════════
  {
    id: 'plague-source', name: '瘟疫之源', icon: '♣',
    heroId: 'shopkeep',
    cards: [
      { suit: AcSuit.CLUB, number: 2,   finalRanks: [1, 1, 2, 4, 4, 4], enterDay: 1, isCore: true },
      { suit: AcSuit.CLUB, number: 4,   finalRanks: [2, 2, 4, 4, 4, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.CLUB, number: 5,   finalRanks: [2, 4, 4, 8, 8, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.CLUB, number: 7,   finalRanks: [1, 2, 2, 4, 4, 8], enterDay: 2, isCore: true },
      { suit: AcSuit.CLUB, number: 9,   finalRanks: [2, 2, 4, 4, 8, 8], enterDay: 3, isCore: true },
      { suit: AcSuit.CLUB, number: 14,  finalRanks: [1, 1, 2, 4, 4, 8], enterDay: 4, isCore: true },
      { suit: AcSuit.SPADE, number: 6,  finalRanks: [1, 1, 1, 2, 2, 4], enterDay: 1, isCore: false },
      { suit: AcSuit.HEART, number: 8,  finalRanks: [1, 1, 1, 2, 2, 4], enterDay: 1, isCore: false },
      { suit: AcSuit.DIAMOND, number: 10, finalRanks: [1, 1, 2, 2, 4, 4], enterDay: 2, isCore: false },
    ],
    warehouseCards: [
      { suit: AcSuit.SPADE, number: 3,   finalRanks: [1, 1, 1, 1, 2, 2], enterDay: 1, isCore: false },
      { suit: AcSuit.HEART, number: 11,  finalRanks: [1, 1, 1, 2, 2, 2], enterDay: 1, isCore: false },
    ],
  },

  // ══════════════════════════════════════════════════════
  // ⑤ ⚔️ 嗜血狂战 — ♠+♥ 双色吸血流
  // ══════════════════════════════════════════════════════
  {
    id: 'bloodthirst', name: '嗜血狂战', icon: '⚔️',
    heroId: 'samurai',
    cards: [
      { suit: AcSuit.SPADE, number: 3,   finalRanks: [2, 2, 4, 4, 8, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.SPADE, number: 6,   finalRanks: [2, 4, 4, 8, 8, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.SPADE, number: 9,   finalRanks: [1, 2, 2, 4, 4, 4], enterDay: 1, isCore: true },
      { suit: AcSuit.SPADE, number: 12,  finalRanks: [2, 2, 4, 4, 8, 8], enterDay: 3, isCore: true },
      { suit: AcSuit.HEART, number: 4,   finalRanks: [2, 2, 4, 4, 4, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.HEART, number: 7,   finalRanks: [1, 2, 4, 4, 8, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.HEART, number: 10,  finalRanks: [2, 4, 4, 8, 8, 8], enterDay: 2, isCore: true },
      { suit: AcSuit.HEART, number: 13,  finalRanks: [1, 1, 2, 2, 4, 4], enterDay: 4, isCore: true },
      { suit: AcSuit.DIAMOND, number: 5, finalRanks: [1, 1, 1, 2, 2, 4], enterDay: 1, isCore: false },
    ],
    warehouseCards: [
      { suit: AcSuit.CLUB, number: 8,  finalRanks: [1, 1, 1, 1, 2, 2], enterDay: 1, isCore: false },
      { suit: AcSuit.DIAMOND, number: 2, finalRanks: [1, 1, 1, 2, 2, 2], enterDay: 1, isCore: false },
    ],
  },

  // ══════════════════════════════════════════════════════
  // ⑥ ☠️ 荆棘毒阵 — ♦+♣ 防守反伤流
  // ══════════════════════════════════════════════════════
  {
    id: 'thorn-poison', name: '荆棘毒阵', icon: '☠️',
    heroId: 'fatty',
    cards: [
      { suit: AcSuit.DIAMOND, number: 3,  finalRanks: [2, 2, 4, 4, 4, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.DIAMOND, number: 6,  finalRanks: [1, 2, 4, 4, 8, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.DIAMOND, number: 8,  finalRanks: [2, 4, 4, 8, 8, 8], enterDay: 2, isCore: true },
      { suit: AcSuit.DIAMOND, number: 11, finalRanks: [2, 2, 4, 4, 8, 8], enterDay: 4, isCore: true },
      { suit: AcSuit.CLUB, number: 2,     finalRanks: [1, 2, 2, 4, 4, 4], enterDay: 1, isCore: true },
      { suit: AcSuit.CLUB, number: 5,     finalRanks: [2, 2, 4, 4, 4, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.CLUB, number: 7,     finalRanks: [1, 2, 4, 4, 8, 8], enterDay: 2, isCore: true },
      { suit: AcSuit.CLUB, number: 10,    finalRanks: [2, 2, 4, 4, 8, 8], enterDay: 3, isCore: true },
      { suit: AcSuit.HEART, number: 9,    finalRanks: [1, 1, 1, 2, 2, 4], enterDay: 1, isCore: false },
    ],
    warehouseCards: [
      { suit: AcSuit.SPADE, number: 4, finalRanks: [1, 1, 1, 1, 2, 2], enterDay: 1, isCore: false },
      { suit: AcSuit.HEART, number: 6, finalRanks: [1, 1, 1, 2, 2, 2], enterDay: 1, isCore: false },
    ],
  },

  // ══════════════════════════════════════════════════════
  // ⑦ ♻️ 圣盾永动 — ♥+♦ 永动机
  // ══════════════════════════════════════════════════════
  {
    id: 'sacred-cycle', name: '圣盾永动', icon: '♻️',
    heroId: 'fatty',
    cards: [
      { suit: AcSuit.HEART, number: 2,   finalRanks: [2, 2, 4, 4, 4, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.HEART, number: 4,   finalRanks: [1, 2, 4, 4, 8, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.HEART, number: 7,   finalRanks: [2, 4, 4, 8, 8, 8], enterDay: 2, isCore: true },
      { suit: AcSuit.HEART, number: 10,  finalRanks: [2, 2, 4, 4, 8, 8], enterDay: 3, isCore: true },
      { suit: AcSuit.DIAMOND, number: 3, finalRanks: [2, 2, 4, 4, 4, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.DIAMOND, number: 6, finalRanks: [1, 2, 4, 4, 8, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.DIAMOND, number: 8, finalRanks: [2, 4, 4, 8, 8, 8], enterDay: 2, isCore: true },
      { suit: AcSuit.DIAMOND, number: 11, finalRanks: [1, 2, 2, 4, 4, 4], enterDay: 4, isCore: true },
      { suit: AcSuit.SPADE, number: 5,   finalRanks: [1, 1, 1, 2, 2, 4], enterDay: 1, isCore: false },
    ],
    warehouseCards: [
      { suit: AcSuit.CLUB, number: 9,  finalRanks: [1, 1, 1, 1, 2, 2], enterDay: 1, isCore: false },
      { suit: AcSuit.SPADE, number: 2, finalRanks: [1, 1, 1, 2, 2, 2], enterDay: 1, isCore: false },
    ],
  },

  // ══════════════════════════════════════════════════════
  // ⑧ 💀 黑死病 — ♠+♣ 攻击毒混流
  // ══════════════════════════════════════════════════════
  {
    id: 'black-death', name: '黑死病', icon: '💀',
    heroId: 'samurai',
    cards: [
      { suit: AcSuit.SPADE, number: 3,   finalRanks: [2, 2, 4, 4, 4, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.SPADE, number: 5,   finalRanks: [1, 2, 4, 4, 8, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.SPADE, number: 8,   finalRanks: [2, 4, 4, 8, 8, 8], enterDay: 2, isCore: true },
      { suit: AcSuit.SPADE, number: 11,  finalRanks: [2, 2, 4, 4, 8, 8], enterDay: 4, isCore: true },
      { suit: AcSuit.CLUB, number: 2,    finalRanks: [1, 2, 2, 4, 4, 4], enterDay: 1, isCore: true },
      { suit: AcSuit.CLUB, number: 4,    finalRanks: [2, 2, 4, 4, 4, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.CLUB, number: 7,    finalRanks: [2, 4, 4, 8, 8, 8], enterDay: 2, isCore: true },
      { suit: AcSuit.CLUB, number: 10,   finalRanks: [1, 2, 2, 4, 4, 4], enterDay: 3, isCore: true },
      { suit: AcSuit.HEART, number: 6,   finalRanks: [1, 1, 1, 2, 2, 4], enterDay: 1, isCore: false },
    ],
    warehouseCards: [
      { suit: AcSuit.DIAMOND, number: 9, finalRanks: [1, 1, 1, 1, 2, 2], enterDay: 1, isCore: false },
      { suit: AcSuit.HEART, number: 12,  finalRanks: [1, 1, 1, 2, 2, 2], enterDay: 1, isCore: false },
    ],
  },

  // ══════════════════════════════════════════════════════
  // ⑨ ⚡ 疾风快攻 — 小牌 2-6 高频流
  // ══════════════════════════════════════════════════════
  {
    id: 'swift-rush', name: '疾风快攻', icon: '⚡',
    heroId: 'shopkeep',
    cards: [
      { suit: AcSuit.HEART, number: 2,   finalRanks: [2, 2, 4, 4, 4, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.SPADE, number: 2,   finalRanks: [1, 2, 4, 4, 8, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.DIAMOND, number: 3, finalRanks: [2, 4, 4, 8, 8, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.CLUB, number: 3,    finalRanks: [2, 2, 4, 4, 8, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.HEART, number: 4,   finalRanks: [2, 4, 4, 8, 8, 8], enterDay: 2, isCore: true },
      { suit: AcSuit.SPADE, number: 5,   finalRanks: [1, 2, 2, 4, 4, 4], enterDay: 1, isCore: true },
      { suit: AcSuit.DIAMOND, number: 5, finalRanks: [2, 2, 4, 4, 8, 8], enterDay: 2, isCore: true },
      { suit: AcSuit.CLUB, number: 6,    finalRanks: [1, 2, 2, 4, 4, 4], enterDay: 1, isCore: true },
      { suit: AcSuit.HEART, number: 6,   finalRanks: [2, 2, 4, 4, 8, 8], enterDay: 3, isCore: true },
    ],
    warehouseCards: [
      { suit: AcSuit.SPADE, number: 4,  finalRanks: [1, 1, 1, 2, 2, 4], enterDay: 1, isCore: true },
      { suit: AcSuit.CLUB, number: 2,   finalRanks: [1, 1, 2, 2, 4, 4], enterDay: 1, isCore: true },
    ],
  },

  // ══════════════════════════════════════════════════════
  // ⑩ 💥 聚能重击 — 大牌 10-14 一波流
  // ══════════════════════════════════════════════════════
  {
    id: 'heavy-strike', name: '聚能重击', icon: '💥',
    heroId: 'samurai',
    cards: [
      { suit: AcSuit.SPADE, number: 10,  finalRanks: [2, 2, 4, 4, 8, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.HEART, number: 11,  finalRanks: [2, 4, 4, 8, 8, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.DIAMOND, number: 11, finalRanks: [1, 2, 4, 4, 8, 8], enterDay: 1, isCore: true },
      { suit: AcSuit.CLUB, number: 12,   finalRanks: [2, 4, 4, 8, 8, 8], enterDay: 2, isCore: true },
      { suit: AcSuit.SPADE, number: 12,  finalRanks: [1, 2, 2, 4, 4, 4], enterDay: 1, isCore: true },
      { suit: AcSuit.HEART, number: 13,  finalRanks: [2, 2, 4, 4, 8, 8], enterDay: 3, isCore: true },
      { suit: AcSuit.CLUB, number: 13,   finalRanks: [1, 2, 2, 4, 4, 4], enterDay: 2, isCore: true },
      { suit: AcSuit.DIAMOND, number: 14, finalRanks: [1, 1, 2, 4, 4, 8], enterDay: 4, isCore: true },
      { suit: AcSuit.HEART, number: 14,  finalRanks: [1, 1, 2, 2, 4, 4], enterDay: 4, isCore: true },
    ],
    warehouseCards: [
      { suit: AcSuit.SPADE, number: 14,  finalRanks: [1, 1, 1, 2, 4, 4], enterDay: 1, isCore: true },
    ],
  },

  // ══════════════════════════════════════════════════════
  // ⑪ 🧲 同频共振 — 相邻同数链
  // ══════════════════════════════════════════════════════
  // 核心是相邻位置放相同数字，按位置排列不走排序。
  // 第 1 链: pos0-1 都是 5; 第 2 链: pos3-4 都是 8;
  // 第 3 链: pos6-7 都是 11; 其余位置补填。
  // ══════════════════════════════════════════════════════
  {
    id: 'resonance', name: '同频共振', icon: '🧲',
    heroId: 'shopkeep',
    cards: [
      // pos0 chain 1 start: 5
      { suit: AcSuit.HEART, number: 5,   finalRanks: [2, 2, 4, 4, 4, 8], enterDay: 1, isCore: true },
      // pos1 chain 1 end: 5
      { suit: AcSuit.SPADE, number: 5,   finalRanks: [2, 4, 4, 8, 8, 8], enterDay: 1, isCore: true },
      // pos2 filler
      { suit: AcSuit.HEART, number: 3,   finalRanks: [1, 2, 2, 4, 4, 4], enterDay: 1, isCore: false },
      // pos3 chain 2 start: 8
      { suit: AcSuit.DIAMOND, number: 8, finalRanks: [2, 4, 4, 8, 8, 8], enterDay: 2, isCore: true },
      // pos4 chain 2 end: 8
      { suit: AcSuit.CLUB, number: 8,    finalRanks: [1, 2, 4, 4, 8, 8], enterDay: 2, isCore: true },
      // pos5 filler
      { suit: AcSuit.SPADE, number: 2,   finalRanks: [1, 1, 2, 2, 4, 4], enterDay: 1, isCore: false },
      // pos6 chain 3 start: 11
      { suit: AcSuit.HEART, number: 11,  finalRanks: [2, 2, 4, 4, 8, 8], enterDay: 3, isCore: true },
      // pos7 chain 3 end: 11
      { suit: AcSuit.DIAMOND, number: 11, finalRanks: [1, 2, 2, 4, 4, 8], enterDay: 3, isCore: true },
      // pos8 filler
      { suit: AcSuit.CLUB, number: 7,    finalRanks: [1, 1, 1, 2, 2, 4], enterDay: 1, isCore: false },
    ],
    warehouseCards: [
      { suit: AcSuit.DIAMOND, number: 4, finalRanks: [1, 1, 1, 2, 2, 2], enterDay: 1, isCore: false },
      { suit: AcSuit.CLUB, number: 9,    finalRanks: [1, 1, 1, 1, 2, 2], enterDay: 1, isCore: false },
    ],
  },

  // ══════════════════════════════════════════════════════
  // ⑫ 🎯 孤注一掷 — 养 C 位（中心牌为王）
  // ══════════════════════════════════════════════════════
  // 中心牌 (pos4) 是 Ace, 周围放低数值牌。
  // 王牌凸显: T3 需要 center >= max_other*2 AND > sum_others/2
  // 我们让 center=14, 周围 8 张 ≤ 4，确保 T3。
  // 较弱的配阵用 center=11/12/13, 周围稍微抬一点。
  // ══════════════════════════════════════════════════════
  {
    id: 'all-in', name: '孤注一掷', icon: '🎯',
    heroId: 'samurai',
    cards: [
      // pos0 低值
      { suit: AcSuit.HEART, number: 2,   finalRanks: [1, 1, 1, 2, 2, 4], enterDay: 1, isCore: false },
      // pos1 低值
      { suit: AcSuit.SPADE, number: 2,   finalRanks: [1, 1, 2, 2, 4, 4], enterDay: 1, isCore: false },
      // pos2
      { suit: AcSuit.HEART, number: 3,   finalRanks: [1, 1, 1, 2, 2, 4], enterDay: 1, isCore: false },
      // pos3
      { suit: AcSuit.SPADE, number: 3,   finalRanks: [1, 1, 2, 2, 4, 4], enterDay: 1, isCore: false },
      // pos4 ★中心★ Ace
      { suit: AcSuit.SPADE, number: 14,  finalRanks: [2, 4, 4, 8, 8, 8], enterDay: 1, isCore: true },
      // pos5
      { suit: AcSuit.DIAMOND, number: 3, finalRanks: [1, 1, 1, 2, 2, 4], enterDay: 1, isCore: false },
      // pos6
      { suit: AcSuit.CLUB, number: 3,    finalRanks: [1, 1, 2, 2, 4, 4], enterDay: 1, isCore: false },
      // pos7
      { suit: AcSuit.DIAMOND, number: 4, finalRanks: [1, 1, 1, 2, 2, 4], enterDay: 1, isCore: false },
      // pos8
      { suit: AcSuit.CLUB, number: 4,    finalRanks: [1, 1, 2, 2, 4, 4], enterDay: 1, isCore: false },
    ],
    warehouseCards: [
      { suit: AcSuit.HEART, number: 5,  finalRanks: [1, 1, 1, 1, 2, 2], enterDay: 1, isCore: false },
      { suit: AcSuit.SPADE, number: 5,  finalRanks: [1, 1, 1, 2, 2, 2], enterDay: 1, isCore: false },
    ],
  },
];

// ─── Bot 名称池 ──────────────────────────────────────

const SYNERGY_BOT_NAMES: Record<string, string[]> = {
  'heart-eternal': ['心愈喵', '治愈天使', '奶妈一号', '不灭之心', '永恒守护', '莲花医师'],
  'spade-assassin': ['暗影喵', '剑圣阿七', '无影刀', '一击必杀', '夜幕行者', '暗杀星'],
  'diamond-bulwark': ['金盾喵', '铁壁金刚', '不动如山', '硬邦邦', '钻石王', '护盾专家'],
  'plague-source': ['瘟疫喵', '毒王阿强', '病魔缠身', '腐蚀之影', '万毒归宗', '瘴气领'],
  'bloodthirst': ['嗜血喵', '狂暴战神', '血色收割', '饮血剑豪', '狂战士', '不灭狂战'],
  'thorn-poison': ['荆棘喵', '毒刺玫瑰', '反甲骑士', '荆棘之兴', '毒阵专家', '仙人掌王'],
  'sacred-cycle': ['永动喵', '无限循环', '圣盾守护', '永动机甲', '生命之环', '不竭之源'],
  'black-death': ['黑死喵', '死神降临', '瘟疫骑士', '黑死帝', '亡语使者', '绝望之影'],
  'swift-rush': ['疾风喵', '闪电侠', '迅捷斥候', '风一样', '急速狂飙', '光速小子'],
  'heavy-strike': ['重击喵', '一拳超人', '毁灭者', '泰山压顶', '核弹投手', '终结者'],
  'resonance': ['共振喵', '同频战士', '音波大师', '和弦大师', '共鸣体', '节奏大师'],
  'all-in': ['孤注喵', '梭哈达人', '王牌聚焦', '中心点', '赌神喵', 'C位出道'],
};

// ─── Bot 位置映射 ────────────────────────────────────
//
// 每个流派模板的 cards 数组按棋盘位置 pos0-pos8 排列。
// 索引即位置。
// 仓库牌在 warehouseCards 中。

// ─── 主力生成 ──────────────────────────────────────

/**
 * 为单个流派模板生成 Bot 快照序列
 *
 * @param template 流派模板
 * @param winDay 获胜天 (10-15)
 * @param botIndex 该流派下的 Bot 序号 (0-based)
 * @returns AcSnapshot[] 第 1 天到 winDay 的快照
 */
function generateSynergyBot(
  template: SynergyTemplate,
  winDay: number,
  botIndex: number,
): AcSnapshot[] {
  const snapshots: AcSnapshot[] = [];
  const botName = (SYNERGY_BOT_NAMES[template.id] ?? ['bot'])[botIndex]
    ?? `${template.name}Bot${botIndex}`;
  const botPlayerId = `synergy-${template.id}-${winDay}-${botIndex}`;

  for (let day = 1; day <= winDay; day++) {
    const maxSlots = getMaxSlots(day);
    const heroId = template.heroId;

    // 按模板位置入阵，保留位置信息
    // 用 null 填充 9 格未入场或超出 maxSlots 的位置
    const handPositions: (AcCard | null)[] = new Array(9).fill(null);
    for (let pos = 0; pos < template.cards.length; pos++) {
      const spec = template.cards[pos];
      if (day < spec.enterDay) continue;
      if (pos >= maxSlots) break; // 超出棋盘可用槽位的牌不进手牌
      const rank = getTargetRank(spec, day, winDay);
      handPositions[pos] = makeCard(spec, rank, botPlayerId, day);
    }

    // 前 maxSlots 个位置是棋盘，保留 null 空缺
    const activeCards: (AcCard | null)[] = handPositions.slice(0, maxSlots);
    // 超出棋盘槽位的牌 → 仓库
    const warehouseCards: AcCard[] = [];
    for (let pos = maxSlots; pos < 9; pos++) {
      if (handPositions[pos] !== null) {
        warehouseCards.push(handPositions[pos]!);
      }
    }

    // 补充仓库：从 warehouseCards 模板取未入手的牌
    for (const spec of template.warehouseCards) {
      if (day >= spec.enterDay) {
        const rank = getTargetRank(spec, day, winDay);
        const cardId = `syn-${template.id}-wh-${spec.suit}-${spec.number}-r${rank}-d${day}-b${botIndex}`;
        warehouseCards.push({ id: cardId, suit: spec.suit, number: spec.number, rank });
      }
    }

    const snapshot: AcSnapshot = {
      id: `synergy-${template.id}-${winDay}-${botIndex}-day-${day}`,
      playerId: botPlayerId,
      day,
      // 位置数组含 null 空缺位，JSON 序列化保留它们
      // 下游 (battle-resolver) 接受 (AcCard|null)[] 可直接解析
      handCards: activeCards as unknown as AcCard[],
      warehouseCards: warehouseCards.slice(0, 5), // 仓库最多5张
      heroName: botName,
      isBot: true,
      createdAt: Date.now() + day * 1000, // 防止严格同时间戳
      heroId,
    };

    snapshots.push(snapshot);
  }

  return snapshots;
}

/** 根据 CardSpec 生成 AcCard */
function makeCard(
  spec: CardSpec,
  rank: AcRank,
  playerId: string,
  day: number,
): AcCard {
  const id = `syn-${playerId}-${spec.suit}-${spec.number}-r${rank}-d${day}`;
  return { id, suit: spec.suit, number: spec.number, rank };
}

// ─── 批量生成 ──────────────────────────────────────

export interface SynergyBotResult {
  template: SynergyTemplate;
  winDay: number;
  botIndex: number;
  snapshots: AcSnapshot[];
}

/**
 * 为所有流派生成 Bot 快照
 *
 * @returns 所有 Bot 的快照列表（压平为一维数组，可直接插入 DB）
 */
export function generateAllSynergyBots(): AcSnapshot[] {
  const allSnapshots: AcSnapshot[] = [];

  for (const template of SYNERGY_TEMPLATES) {
    // 获胜天 10-15
    for (let winDay = 10; winDay <= 15; winDay++) {
      // 每个获胜天 1 个 Bot
      const botIndex = winDay - 10;
      const snapshots = generateSynergyBot(template, winDay, botIndex);
      allSnapshots.push(...snapshots);
    }
  }

  return allSnapshots;
}

/**
 * 获取所有流派模板元数据（用于调试 / 信息展示）
 */
export function getSynergyTemplates(): SynergyTemplate[] {
  return [...SYNERGY_TEMPLATES];
}

/**
 * 统计各流派生成的数据量
 */
export function countSynergyBots(): Record<string, { days: number; bots: number }> {
  const counts: Record<string, { days: number; bots: number }> = {};
  for (const t of SYNERGY_TEMPLATES) {
    let totalDays = 0;
    for (let wd = 10; wd <= 15; wd++) {
      totalDays += wd; // day 1 → winDay
    }
    counts[t.id] = { days: totalDays, bots: 6 };
  }
  return counts;
}
