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
import type { OwnedCardInfo, ShopItem, ShopType } from '../types/protocol.js';
import { SeededRandom, deriveSeed, CONTEXT_CODES, type Rng } from './rng.js';

// ─── 商品类型 ────────────────────────────────────────

// ShopItem 定义已移至 protocol.ts

/** 商店统一基准价（所有卡牌基础售价相同，仅星级影响最终价格）*/
export const SHOP_BASE_PRICE = 3;

// ─── 商店多店型系统 ────────────────────────────────────

/** 店类型解锁天数 */
export const SHOP_TYPE_UNLOCK: Record<ShopType, number> = {
  red: 1,
  black: 1,
  small: 1,
  medium: 1,
  large: 1,
  silver: 2,
  gold: 5,
  rainbow: 8,
  extract: 3,
  fuse: 2,
  even: 1,
  odd: 1,
  sale: 1,
  recolor: 2,
  repoint: 2,
};

/** 获取当前天数已解锁的店类型列表 */
export function getUnlockedShops(day: number): ShopType[] {
  return (Object.entries(SHOP_TYPE_UNLOCK) as [ShopType, number][])
    .filter(([, unlockDay]) => day >= unlockDay)
    .map(([type]) => type);
}

/** 从数组中随机选 2 个元素（不重复） */
export function pickTwo<T>(arr: T[], rng: SeededRandom): [T, T] {
  const idx1 = Math.floor(rng.next() * arr.length);
  let idx2 = Math.floor(rng.next() * (arr.length - 1));
  if (idx2 >= idx1) idx2++;
  return [arr[idx1], arr[idx2]];
}

/**
 * 获取今日可选商店类型（确定性算法）
 * Day 1 直接随机选 2 个已解锁店型（可传入 gameSeed 实现不同游戏的差异性）
 * Day 2+ 排除昨日出现的店型，避免重复
 * @param eventIndex 事件序号（0=上午, 1=下午），确保同一天两次事件产生不同选项
 */
export function getTodayOptions(day: number, eventIndex: number = 0, gameSeed?: number): [ShopType, ShopType] {
  const unlocked = getUnlockedShops(day);
  if (day <= 1) {
    // Day 1 也使用 gameSeed（如有），确保不同游戏有不同的开局选项
    const seed = gameSeed !== undefined
      ? deriveSeed(gameSeed, CONTEXT_CODES.SHOP_OPTIONS, day, eventIndex)
      : day * 7919 + eventIndex * 13 + 100000; // +100k 避免 LCG 小种子 (<25565) 偏 'red'
    const rng = new SeededRandom(seed);
    return pickTwo(unlocked, rng);
  }
  const yesterdayOptions = getTodayOptions(day - 1, 0, gameSeed);
  const available = unlocked.filter(s => !yesterdayOptions.includes(s));
  // 安全兜底：如果所有店都被排除（极少场景），退回到全部已解锁
  if (available.length < 2) {
    const seed = gameSeed !== undefined
      ? deriveSeed(gameSeed, CONTEXT_CODES.SHOP_OPTIONS, day, eventIndex)
      : day * 7919 + eventIndex * 13;
    const rng = new SeededRandom(seed);
    return pickTwo(unlocked, rng);
  }
  const seed = gameSeed !== undefined
    ? deriveSeed(gameSeed, CONTEXT_CODES.SHOP_OPTIONS, day, eventIndex)
    : day * 7919 + eventIndex * 13;
  const rng = new SeededRandom(seed);
  return pickTwo(available, rng);
}

/** 店类型过滤规则 */
export interface ShopTypeRule {
  /** 花色过滤器：返回 true 表示允许该花色 */
  suitFilter?: (suit: AcSuit) => boolean;
  /** 数值范围过滤器 */
  numberRange?: { min: AcNumber; max: AcNumber };
  /** 奇偶过滤器 */
  parity?: 'even' | 'odd';
  /** 是否固定星级（不按天数 roll，指定该星级） */
  fixedRank?: AcRank;
  /** 是否执行星级对齐（仅对非固定星级店类型有效） */
  enableAlignment?: boolean;
  /** 售价减免（折扣店专用） */
  priceDiscount?: number;
}

/** 各店类型的过滤规则配置 */
export const SHOP_TYPE_RULES: Record<ShopType, ShopTypeRule> = {
  red:     { suitFilter: s => s === AcSuit.HEART || s === AcSuit.DIAMOND, enableAlignment: true },
  black:   { suitFilter: s => s === AcSuit.SPADE || s === AcSuit.CLUB, enableAlignment: true },
  small:   { numberRange: { min: 2 as AcNumber, max: 6 as AcNumber }, enableAlignment: true },
  medium:  { numberRange: { min: 6 as AcNumber, max: 10 as AcNumber }, enableAlignment: true },
  large:   { numberRange: { min: 10 as AcNumber, max: 14 as AcNumber }, enableAlignment: true },
  silver:  { fixedRank: AcRank.SILVER, enableAlignment: false },
  gold:    { fixedRank: AcRank.GOLD, enableAlignment: false },
  rainbow: { fixedRank: AcRank.RAINBOW, enableAlignment: false },
  extract: { enableAlignment: false },
  fuse:    { enableAlignment: false },
  // ── 新增 ──
  even:    { parity: 'even', enableAlignment: true },
  odd:     { parity: 'odd', enableAlignment: true },
  sale:    { enableAlignment: true, priceDiscount: 1 },
  recolor: { enableAlignment: false },
  repoint: { enableAlignment: false },
};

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

// Rng 接口和 SeededRandom 已移至 ./rng.js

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
 * 每张牌的花色+数值在 3 件商品中唯一。
 *
 * 当传入 ownedCards 时，执行星级对齐 + 满星排除：
 * 1. 玩家已有 ★★★★ 的牌型 → 从商店排除（重 roll 其他牌）
 * 2. 玩家有同花色同数值且未满星的牌型 → 商店牌星级对齐到玩家最高级
 *
 * @param day 当前天数（>=1，超过 15 天按第 15 天概率封顶）
 * @param rngSeed 随机种子
 * @param ownedCards 玩家已有卡牌摘要（用于星级对齐和满星排除）
 * @returns 3 张商品牌 + 售价
 */
export function generateShop(
  day: number,
  rngSeed?: number,
  ownedCards?: OwnedCardInfo[],
): ShopItem[] {
  const seed = rngSeed ?? day * 100000 + 42; // *100k 确保 ≥ 25565 避免 LCG 小种子偏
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

  for (let i = 0; i < 3; i++) {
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

// ─── 多店型生成 ──────────────────────────────────────

/**
 * 按店类型规则生成一张随机牌（确保不重复同花色同数值）
 * 数值/花色/星级受 shopType 规则约束
 */
function generateCardForType(
  rng: SeededRandom,
  day: number,
  usedKeys: Set<string>,
  rule: ShopTypeRule,
  excludedTypes: Set<string>,
): AcCard {
  for (let attempt = 0; attempt < 52; attempt++) {
    // 按规则选择数值
    let number: AcNumber;
    if (rule.numberRange) {
      const range = rule.numberRange.max - rule.numberRange.min + 1;
      number = (rule.numberRange.min + Math.floor(rng.next() * range)) as AcNumber;
    } else if (rule.parity) {
      // 奇偶过滤：从符合条件的数值中随机选
      const eligible = ALL_NUMBERS.filter(n => {
        if (rule.parity === 'even') return n % 2 === 0;
        return n % 2 === 1;
      });
      number = eligible[rng.nextInt(0, eligible.length - 1)];
    } else {
      number = ALL_NUMBERS[rng.nextInt(0, ALL_NUMBERS.length - 1)];
    }

    // 按规则选择花色
    let suit: AcSuit;
    if (rule.suitFilter) {
      const allowed = ALL_SUITS.filter(rule.suitFilter);
      suit = allowed[rng.nextInt(0, allowed.length - 1)];
    } else {
      suit = ALL_SUITS[rng.nextInt(0, 3)];
    }

    const key = `${suit}-${number}`;
    if (usedKeys.has(key)) continue;
    if (excludedTypes.has(key)) continue;

    // 固定星级 或 按天数 roll
    let rank: AcRank;
    if (rule.fixedRank) {
      rank = rule.fixedRank;
    } else {
      rank = rollRank(day, rng);
    }

    usedKeys.add(key);
    const id = `ac-${suit}-${number}-${rank}-${rng.nextInt(1000, 9999)}`;
    return { id, suit, number, rank };
  }

  // 安全回退
  return { id: `ac-fallback-${rng.nextInt(1000, 9999)}`, suit: AcSuit.SPADE, number: 2 as AcNumber, rank: AcRank.IRON };
}

/** 店类型 → 哈希值（用于默认种子派生） */
const SHOP_TYPE_HASH: Record<ShopType, number> = {
  red: 11, black: 13, small: 17, medium: 19, large: 23,
  silver: 29, gold: 31, rainbow: 37, extract: 41, fuse: 43,
  even: 47, odd: 53, sale: 59, recolor: 61, repoint: 67,
};

/**
 * 按店类型生成商店商品列表
 *
 * @param day 当前天数
 * @param shopType 店类型
 * @param ownedCards 玩家已有卡牌（用于星级对齐 + 满星排除）
 * @param rngSeed 随机种子（可选，默认基于 day+shopType）
 * @returns 3 张商品牌 + 售价
 */
export function generateShopByType(
  day: number,
  shopType: ShopType,
  ownedCards?: OwnedCardInfo[],
  rngSeed?: number,
): ShopItem[] {
  const seed = rngSeed ?? day * 100000 + (SHOP_TYPE_HASH[shopType] ?? 0) * 100 + 42; // *100k 确保 ≥ 25565
  const rng = new SeededRandom(seed);
  const rule = SHOP_TYPE_RULES[shopType];
  const items: ShopItem[] = [];
  const usedKeys = new Set<string>();

  // 满星排除映射
  const excludedTypes = new Set<string>();
  const rankAlignMap = new Map<string, AcRank>();

  if (ownedCards) {
    for (const c of ownedCards) {
      const key = `${c.suit}-${c.number}`;
      if (c.rank >= AcRank.RAINBOW) {
        excludedTypes.add(key);
      } else if (rule.enableAlignment !== false) {
        // 非固定星级店：记录对齐映射
        const current = rankAlignMap.get(key) ?? AcRank.IRON;
        if (c.rank > current) rankAlignMap.set(key, c.rank);
      }
    }
  }

  for (let i = 0; i < 3; i++) {
    let card = generateCardForType(rng, day, usedKeys, rule, excludedTypes);

    // 星级对齐（仅 enableAlignment 店）
    if (ownedCards && rule.enableAlignment !== false) {
      const alignKey = `${card.suit}-${card.number}`;
      const playerRank = rankAlignMap.get(alignKey);
      if (playerRank && playerRank > card.rank) {
        card = { ...card, rank: playerRank, id: card.id.replace(/-[^-]+$/, '-aligned') };
      }
    }

    const price = Math.max(1, calcCardPrice(card) - (rule.priceDiscount ?? 0));
    items.push({ card, price });
  }

  return items;
}

// ─── 萃取/融合纯函数 ──────────────────────────────────

/** 生成唯一 ID */
let _idCounter = 0;
function genId(prefix: string, suit: AcSuit, num: number): string {
  _idCounter++;
  return `${prefix}-${suit}-${num}-${_idCounter}-${Date.now()}`;
}

/**
 * 向下对齐：结果星级 = min(自然星级, 玩家同牌最高星)
 * 只降不升，提取/融合结果卡专用
 */
function alignDown(card: AcCard, ownedCards: OwnedCardInfo[]): AcCard {
  const match = ownedCards.find(c => c.suit === card.suit && c.number === card.number);
  if (!match) return card;
  const alignedRank = Math.min(card.rank, match.rank) as unknown as AcRank;
  if (alignedRank < card.rank) {
    return { ...card, rank: alignedRank, id: card.id.replace(/-[^-]+$/, '-aligned') };
  }
  return card;
}

/**
 * 萃取：1 张牌 → 均分为 2 张
 * - 不能萃取 2、3（调用方负责校验）
 * - 偶数 → n/2 + n/2
 * - 奇数 → floor(n/2) + ceil(n/2)
 * - 花色不变，星级受向下对齐影响
 */
export function extractCard(
  card: AcCard,
  ownedCards?: OwnedCardInfo[],
): { cardA: AcCard; cardB: AcCard } {
  const num = card.number;
  const a = Math.floor(num / 2) as AcNumber;
  const b = Math.ceil(num / 2) as AcNumber;

  let cardA: AcCard = {
    id: genId('extract', card.suit, a),
    suit: card.suit,
    number: a,
    rank: card.rank,
  };
  let cardB: AcCard = {
    id: genId('extract', card.suit, b),
    suit: card.suit,
    number: b,
    rank: card.rank,
  };

  if (ownedCards) {
    cardA = alignDown(cardA, ownedCards);
    cardB = alignDown(cardB, ownedCards);
  }

  return { cardA, cardB };
}

/**
 * 融合：2 张同花色同星级 → 1 张，点数相加
 * - 调用方确保同花色、同星级、和 ≤ 14
 * - 结果星级受向下对齐影响
 */
export function fuseCards(
  cardA: AcCard,
  cardB: AcCard,
  ownedCards?: OwnedCardInfo[],
): { card: AcCard } {
  const sum = (cardA.number + cardB.number) as AcNumber;

  let result: AcCard = {
    id: genId('fuse', cardA.suit, sum),
    suit: cardA.suit,
    number: sum,
    rank: cardA.rank,
  };

  if (ownedCards) {
    result = alignDown(result, ownedCards);
  }

  return { card: result };
}

/** 换色：保持数值不变，随机转换花色 */
export function recolorCard(
  card: AcCard,
  rng: SeededRandom,
): AcCard {
  const otherSuits = ALL_SUITS.filter(s => s !== card.suit);
  const newSuit = otherSuits[rng.nextInt(0, otherSuits.length - 1)];
  return {
    id: genId('recolor', newSuit, card.number),
    suit: newSuit,
    number: card.number,
    rank: card.rank,
  };
}

/** 换点：保持花色不变，随机转换数值 */
export function repointCard(
  card: AcCard,
  rng: SeededRandom,
): AcCard {
  const otherNumbers = ALL_NUMBERS.filter(n => n !== card.number);
  const newNumber = otherNumbers[rng.nextInt(0, otherNumbers.length - 1)];
  return {
    id: genId('repoint', card.suit, newNumber),
    suit: card.suit,
    number: newNumber,
    rank: card.rank,
  };
}
