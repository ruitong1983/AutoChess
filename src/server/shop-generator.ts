/**
 * 自走棋扑克模式 — 商店刷新生成器
 *
 * 纯函数。费用体系：
 * 1. 按天数 roll 费用等级
 * 2. 在费用对应数值范围中随机选 + 花色
 * 3. 按天数 roll 星级
 * 4. 计算售价
 */
import type { AcCard } from '../types/card.js';
import { AcSuit, AcRank, getCost, COST_RANGES } from '../types/card.js';
import type { AcNumber, AcCost } from '../types/card.js';

// ─── 商品类型 ────────────────────────────────────────

export interface ShopItem {
  card: AcCard;
  price: number;
}

// ─── 费用出现概率 ────────────────────────────────────

const COST_WEIGHTS: Record<number, Record<AcCost, number>> = {
  1: { 1: 100, 2: 0, 3: 0, 4: 0, 5: 0 },
  2: { 1: 100, 2: 0, 3: 0, 4: 0, 5: 0 },
  3: { 1: 70, 2: 25, 3: 5, 4: 0, 5: 0 },
  4: { 1: 70, 2: 25, 3: 5, 4: 0, 5: 0 },
  5: { 1: 40, 2: 35, 3: 20, 4: 5, 5: 0 },
  6: { 1: 40, 2: 35, 3: 20, 4: 5, 5: 0 },
  7: { 1: 20, 2: 30, 3: 30, 4: 15, 5: 5 },
  8: { 1: 20, 2: 30, 3: 30, 4: 15, 5: 5 },
  9: { 1: 10, 2: 20, 3: 25, 4: 30, 5: 15 },
  10: { 1: 10, 2: 20, 3: 25, 4: 30, 5: 15 },
};

// ─── 星级出现概率（商店直接刷出）─────────────────

interface StarWeight {
  rank: AcRank;
  weight: number;
}

const STAR_WEIGHTS: Record<number, StarWeight[]> = {
  1: [{ rank: AcRank.IRON, weight: 95 }, { rank: AcRank.SILVER, weight: 5 }],
  2: [{ rank: AcRank.IRON, weight: 95 }, { rank: AcRank.SILVER, weight: 5 }],
  3: [{ rank: AcRank.IRON, weight: 80 }, { rank: AcRank.SILVER, weight: 18 }, { rank: AcRank.GOLD, weight: 2 }],
  4: [{ rank: AcRank.IRON, weight: 80 }, { rank: AcRank.SILVER, weight: 18 }, { rank: AcRank.GOLD, weight: 2 }],
  5: [{ rank: AcRank.IRON, weight: 60 }, { rank: AcRank.SILVER, weight: 30 }, { rank: AcRank.GOLD, weight: 9 }, { rank: AcRank.RAINBOW, weight: 1 }],
  6: [{ rank: AcRank.IRON, weight: 60 }, { rank: AcRank.SILVER, weight: 30 }, { rank: AcRank.GOLD, weight: 9 }, { rank: AcRank.RAINBOW, weight: 1 }],
  7: [{ rank: AcRank.IRON, weight: 40 }, { rank: AcRank.SILVER, weight: 35 }, { rank: AcRank.GOLD, weight: 20 }, { rank: AcRank.RAINBOW, weight: 5 }],
  8: [{ rank: AcRank.IRON, weight: 40 }, { rank: AcRank.SILVER, weight: 35 }, { rank: AcRank.GOLD, weight: 20 }, { rank: AcRank.RAINBOW, weight: 5 }],
  9: [{ rank: AcRank.IRON, weight: 30 }, { rank: AcRank.SILVER, weight: 30 }, { rank: AcRank.GOLD, weight: 28 }, { rank: AcRank.RAINBOW, weight: 12 }],
  10: [{ rank: AcRank.IRON, weight: 30 }, { rank: AcRank.SILVER, weight: 30 }, { rank: AcRank.GOLD, weight: 28 }, { rank: AcRank.RAINBOW, weight: 12 }],
};

// ─── 随机工具 ────────────────────────────────────────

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

function rollByWeights<T extends { weight: number }>(items: T[], rng: SeededRandom): T {
  const totalWeight = items.reduce((sum, w) => sum + w.weight, 0);
  let roll = rng.next() * totalWeight;
  for (const item of items) {
    roll -= item.weight;
    if (roll <= 0) return item;
  }
  return items[items.length - 1];
}

/** 计算卡牌售价（黑铁基准价 = cost × 2） */
export function calcCardPrice(card: AcCard): number {
  const cost = getCost(card.number);
  // 黑铁基准价 = cost × 2，高星 × 星级倍率
  const rankMultiplier = card.rank;
  return (cost * 2) * rankMultiplier;
}

/** 计算出售价格（标准售价打对折，向下取整）*/
export function calcSellPrice(card: AcCard): number {
  return Math.floor(calcCardPrice(card) / 2);
}

/** 生成一张随机牌 */
function generateCard(rng: SeededRandom, day: number): AcCard {
  // 1. Roll 费用等级
  const costWeights = COST_WEIGHTS[day] ?? COST_WEIGHTS[1];
  const costs = Object.entries(costWeights).map(([cost, weight]) => ({
    cost: Number(cost) as AcCost,
    weight,
  }));
  const rolled = rollByWeights(costs, rng);
  const cost = rolled.cost;

  // 2. 在费用对应的数值范围中随机选
  const numbers = COST_RANGES[cost];
  const number = numbers[rng.nextInt(0, numbers.length - 1)];

  // 3. 随机花色
  const allSuits: AcSuit[] = [AcSuit.HEART, AcSuit.DIAMOND, AcSuit.SPADE, AcSuit.CLUB];
  const suit = allSuits[rng.nextInt(0, 3)];

  // 4. Roll 星级
  const starWeights = STAR_WEIGHTS[day] ?? STAR_WEIGHTS[1];
  const rank = rollByWeights(starWeights, rng).rank;

  const id = `ac-${suit}-${number}-${rank}-${rng.nextInt(1000, 9999)}`;

  return { id, suit, number: number as AcNumber, rank };
}

/**
 * 为第 N 天生成商店商品
 *
 * @param day 当前天数 (1-10)
 * @param rngSeed 随机种子
 * @returns 5 张商品牌 + 售价
 */
export function generateShop(day: number, rngSeed?: number): ShopItem[] {
  const seed = rngSeed ?? day * 10000 + 42;
  const rng = new SeededRandom(seed);
  const items: ShopItem[] = [];

  for (let i = 0; i < 5; i++) {
    const card = generateCard(rng, day);
    const price = calcCardPrice(card);
    items.push({ card, price });
  }

  return items;
}
