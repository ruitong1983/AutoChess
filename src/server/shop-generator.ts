/**
 * 自走棋扑克模式 — 商店刷新生成器
 *
 * 纯函数。卡牌生成规则：
 * 1. 所有数值 2-14 等概率随机
 * 2. 四种花色等概率随机
 * 3. 按天数 roll 星级（与天数挂钩）
 * 4. 售价仅按星级计算（统一基准价）
 *
 * 已取消 1-5 费系统。
 */
import type { AcCard } from '../types/card.js';
import { AcSuit, AcRank } from '../types/card.js';
import type { AcNumber } from '../types/card.js';
import type { OwnedCardInfo } from '../types/protocol.js';

// ─── 商品类型 ────────────────────────────────────────

export interface ShopItem {
  card: AcCard;
  price: number;
}

/** 商店统一基准价（所有卡牌基础售价相同，仅星级影响最终价格）*/
export const SHOP_BASE_PRICE = 3;

// ─── 星级出现概率（商店直接刷出）─────────────────
//
// 解锁规则：每种星级固定天数解锁（以此类推）
//   ★ IRON     → Day 1 起
//   ★★ SILVER  → Day 2 起
//   ★★★ GOLD   → Day 5 起
//   ★★★★ RAINBOW → Day 8 起
//
// 每天独立权重，平滑过渡。
// IRON 一路渐降，SILVER 先升后降（中期过渡），
// GOLD/RAINBOW 稳步上升。
// 保持末尾少量低星，让合成路线始终有价值。
//
// 每行格式: [IRON, SILVER, GOLD, RAINBOW] (weight 总和=100)

interface StarWeight {
  rank: AcRank;
  weight: number;
}

const STAR_WEIGHTS: Record<number, StarWeight[]> = {
  1:  [{ rank: AcRank.IRON, weight: 100 }],
  2:  [{ rank: AcRank.IRON, weight: 85 }, { rank: AcRank.SILVER, weight: 15 }],
  3:  [{ rank: AcRank.IRON, weight: 75 }, { rank: AcRank.SILVER, weight: 25 }],
  4:  [{ rank: AcRank.IRON, weight: 60 }, { rank: AcRank.SILVER, weight: 40 }],
  5:  [{ rank: AcRank.IRON, weight: 48 }, { rank: AcRank.SILVER, weight: 37 }, { rank: AcRank.GOLD, weight: 15 }],
  6:  [{ rank: AcRank.IRON, weight: 38 }, { rank: AcRank.SILVER, weight: 35 }, { rank: AcRank.GOLD, weight: 27 }],
  7:  [{ rank: AcRank.IRON, weight: 28 }, { rank: AcRank.SILVER, weight: 32 }, { rank: AcRank.GOLD, weight: 40 }],
  8:  [{ rank: AcRank.IRON, weight: 25 }, { rank: AcRank.SILVER, weight: 28 }, { rank: AcRank.GOLD, weight: 35 }, { rank: AcRank.RAINBOW, weight: 12 }],
  9:  [{ rank: AcRank.IRON, weight: 20 }, { rank: AcRank.SILVER, weight: 25 }, { rank: AcRank.GOLD, weight: 38 }, { rank: AcRank.RAINBOW, weight: 17 }],
  10: [{ rank: AcRank.IRON, weight: 18 }, { rank: AcRank.SILVER, weight: 22 }, { rank: AcRank.GOLD, weight: 38 }, { rank: AcRank.RAINBOW, weight: 22 }],
  11: [{ rank: AcRank.IRON, weight: 15 }, { rank: AcRank.SILVER, weight: 20 }, { rank: AcRank.GOLD, weight: 40 }, { rank: AcRank.RAINBOW, weight: 25 }],
  12: [{ rank: AcRank.IRON, weight: 12 }, { rank: AcRank.SILVER, weight: 18 }, { rank: AcRank.GOLD, weight: 42 }, { rank: AcRank.RAINBOW, weight: 28 }],
  13: [{ rank: AcRank.IRON, weight: 10 }, { rank: AcRank.SILVER, weight: 17 }, { rank: AcRank.GOLD, weight: 42 }, { rank: AcRank.RAINBOW, weight: 31 }],
  14: [{ rank: AcRank.IRON, weight: 10 }, { rank: AcRank.SILVER, weight: 15 }, { rank: AcRank.GOLD, weight: 42 }, { rank: AcRank.RAINBOW, weight: 33 }],
  15: [{ rank: AcRank.IRON, weight: 10 }, { rank: AcRank.SILVER, weight: 15 }, { rank: AcRank.GOLD, weight: 40 }, { rank: AcRank.RAINBOW, weight: 35 }],
};

// ─── 随机工具 ────────────────────────────────────────

/** RNG 接口（供 rollByWeights / rollRank 使用，兼容各处的 SeededRandom 实现）*/
export interface Rng { next(): number; }

class SeededRandom {
  private seed: number;
  constructor(seed: number) {
    this.seed = seed % 2147483647;
    if (this.seed <= 0) this.seed += 2147483646;
  }
  next(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return (this.seed - 1) / 2147483646;
  }
  nextInt(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }
}

// ─── 核心函数 ────────────────────────────────────────

export function rollByWeights<T extends { weight: number }>(items: T[], rng: Rng): T {
  const totalWeight = items.reduce((sum, w) => sum + w.weight, 0);
  let roll = rng.next() * totalWeight;
  for (const item of items) {
    roll -= item.weight;
    if (roll <= 0) return item;
  }
  return items[items.length - 1];
}

/** 根据天数 roll 星级（对齐 STAR_WEIGHTS 表）*/
export function rollRank(day: number, rng: Rng): AcRank {
  const weights = STAR_WEIGHTS[Math.min(day, 15)] ?? STAR_WEIGHTS[1];
  return rollByWeights(weights, rng).rank;
}

/** 计算卡牌售价（统一基准价 × 星级倍率）*/
export function calcCardPrice(card: AcCard): number {
  // 基准价 × 星级倍率（IRON=1, SILVER=2, GOLD=4, RAINBOW=8）
  return SHOP_BASE_PRICE * card.rank;
}

/** 计算出售价格（标准售价打对折，向下取整）*/
export function calcSellPrice(card: AcCard): number {
  return Math.floor(calcCardPrice(card) / 2);
}

/** 所有可选数值（2-14 均匀分布）*/
const ALL_NUMBERS: AcNumber[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
const ALL_SUITS: AcSuit[] = [AcSuit.HEART, AcSuit.DIAMOND, AcSuit.SPADE, AcSuit.CLUB];

/** 生成一张随机牌（确保不重复同花色同数值）*/
function generateCard(rng: SeededRandom, day: number, usedKeys: Set<string>): AcCard {
  // 最多尝试 52 次（全牌池），理论上 5 张不可能耗尽
  for (let attempt = 0; attempt < 52; attempt++) {
    // 1. 所有数值 2-14 等概率随机
    const number = ALL_NUMBERS[rng.nextInt(0, ALL_NUMBERS.length - 1)];

    // 2. 随机花色
    const suit = ALL_SUITS[rng.nextInt(0, 3)];

    const key = `${suit}-${number}`;
    if (usedKeys.has(key)) continue; // 同花色同点数已存在 → 重 roll

    // 3. Roll 星级
    // 超过 15 天按第 15 天的概率封顶
    const starWeights = STAR_WEIGHTS[Math.min(day, 15)] ?? STAR_WEIGHTS[1];
    const rank = rollByWeights(starWeights, rng).rank;

    usedKeys.add(key);
    const id = `ac-${suit}-${number}-${rank}-${rng.nextInt(1000, 9999)}`;

    return { id, suit, number, rank };
  }

  // 安全回退（理论上不会执行到此处）
  return { id: `ac-fallback-${rng.nextInt(1000, 9999)}`, suit: AcSuit.SPADE, number: 2 as AcNumber, rank: AcRank.IRON };
}

/**
 * 为第 N 天生成商店商品
 *
 * 星级解锁规则：IRON(Day1) → SILVER(Day2) → GOLD(Day5) → RAINBOW(Day8)。
 * 每张牌的花色+数值在 5 件商品中唯一。
 *
 * 当传入 ownedCards 时，执行星级对齐 + 满星排除：
 * 1. 玩家已有 ★★★★ 的牌型 → 从商店排除（重 roll 其他牌）
 * 2. 玩家有同花色同数值且未满星的牌型 → 商店牌星级对齐到玩家最高级
 *
 * @param day 当前天数（>=1，超过 15 天按第 15 天概率封顶）
 * @param rngSeed 随机种子
 * @param ownedCards 玩家已有卡牌摘要（用于星级对齐和满星排除）
 * @returns 5 张商品牌 + 售价
 */
export function generateShop(
  day: number,
  rngSeed?: number,
  ownedCards?: OwnedCardInfo[],
): ShopItem[] {
  const seed = rngSeed ?? day * 10000 + 42;
  const rng = new SeededRandom(seed);
  const items: ShopItem[] = [];
  const usedKeys = new Set<string>();

  // ── 构建玩家卡牌映射 ──────────────────────────
  const excludedTypes = new Set<string>();   // ★★★★ 牌型 → 不在商店出现
  const rankAlignMap = new Map<string, AcRank>(); // 未满星牌型 → 对齐到该星级

  if (ownedCards) {
    for (const c of ownedCards) {
      const key = `${c.suit}-${c.number}`;
      if (c.rank >= AcRank.RAINBOW) {
        excludedTypes.add(key);
      } else {
        const current = rankAlignMap.get(key) ?? AcRank.IRON;
        if (c.rank > current) rankAlignMap.set(key, c.rank);
      }
    }
  }

  for (let i = 0; i < 5; i++) {
    let card = generateCard(rng, day, usedKeys);

    // 满星排除：玩家已有 ★★★★ 的牌型 → 重 roll
    // 安全假设：52 种牌型中玩家满星的远少于 47 种，52 次重试足够
    if (ownedCards) {
      let attempts = 0;
      while (excludedTypes.has(`${card.suit}-${card.number}`) && attempts < 52) {
        card = generateCard(rng, day, usedKeys);
        attempts++;
      }
    }

    // 星级对齐：玩家有同花色同数值且未满星的牌型 → 升星
    if (ownedCards) {
      const alignKey = `${card.suit}-${card.number}`;
      const playerRank = rankAlignMap.get(alignKey);
      if (playerRank && playerRank > card.rank) {
        card = { ...card, rank: playerRank, id: card.id.replace(/-[^-]+$/, '-aligned') };
      }
    }

    const price = calcCardPrice(card);
    items.push({ card, price });
  }

  return items;
}
