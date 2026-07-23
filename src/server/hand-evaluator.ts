/**
 * 自走棋扑克模式 — 德州牌型判定器
 *
 * 纯函数，零外部依赖。输入 5 张牌 → 输出德州牌型 + 倍率 + 关键牌索引 + 溢出规则。
 * 9 张牌 → 5 个滑动窗口。
 */
import type { AcCard } from '../types/card.js';
import { AcHandType, HAND_TYPE_MULTIPLIERS, HAND_TYPE_NAMES_CN } from '../types/golem.js';
import type { WindowResult, OverflowRule } from '../types/golem.js';

// ─── HandResult 类型 ──────────────────────────────────

export interface HandResult {
  handType: AcHandType;
  multiplier: number;
  /** 窗口内关键牌的偏移索引（0-4） */
  keyCardIndices: number[];
  /** 溢出规则（null = 无溢出） */
  overflowRule: OverflowRule | null;
}

// ─── 判定辅助 ────────────────────────────────────────

function isSameSuit(cards: AcCard[]): boolean {
  return cards.every(c => c.suit === cards[0].suit);
}

function isStraight(numbers: number[]): boolean {
  const sorted = [...numbers].sort((a, b) => a - b);
  if (sorted.every((n, i) => i === 0 || n === sorted[i - 1] + 1)) return true;
  if (sorted[0] === 2 && sorted[1] === 3 && sorted[2] === 4 && sorted[3] === 5 && sorted[4] === 14) return true;
  return false;
}

function countByNumber(cards: AcCard[]): Array<{ number: number; count: number; indices: number[] }> {
  const map = new Map<number, number[]>();
  for (let i = 0; i < cards.length; i++) {
    const arr = map.get(cards[i].number) ?? [];
    arr.push(i);
    map.set(cards[i].number, arr);
  }
  return [...map.entries()]
    .map(([number, indices]) => ({ number, count: indices.length, indices }))
    .sort((a, b) => b.count - a.count || b.number - a.number);
}

// ─── 关键牌索引辅助 ──────────────────────────────────

function getPairIndices(cards: AcCard[]): number[] {
  return countByNumber(cards).find(g => g.count === 2)?.indices ?? [];
}

function getTwoPairIndices(cards: AcCard[]): number[] {
  return countByNumber(cards)
    .filter(g => g.count === 2)
    .flatMap(g => g.indices);
}

function getThreeOfAKindIndices(cards: AcCard[]): number[] {
  return countByNumber(cards).find(g => g.count === 3)?.indices ?? [];
}

function getFourOfAKindIndices(cards: AcCard[]): number[] {
  return countByNumber(cards).find(g => g.count === 4)?.indices ?? [];
}

// ─── 溢出规则生成 ────────────────────────────────────

function getOverflowRule(handType: AcHandType, cards: AcCard[]): OverflowRule | null {
  switch (handType) {
    case AcHandType.ONE_PAIR:
      return { type: 'adjacent', multiplier: HAND_TYPE_MULTIPLIERS[AcHandType.ONE_PAIR] };

    case AcHandType.TWO_PAIR:
      return { type: 'even', multiplier: HAND_TYPE_MULTIPLIERS[AcHandType.TWO_PAIR] };

    case AcHandType.THREE_OF_A_KIND:
      return { type: 'odd', multiplier: HAND_TYPE_MULTIPLIERS[AcHandType.THREE_OF_A_KIND] };

    case AcHandType.STRAIGHT: {
      const numbers = cards.map(c => c.number);
      const min = Math.min(...numbers);
      const max = Math.max(...numbers);
      // A-2-3-4-5 小顺子特殊处理
      const actualMin = min === 2 && max === 14 ? 2 : min;
      const actualMax = min === 2 && max === 14 ? 5 : max;
      return {
        type: 'range',
        multiplier: HAND_TYPE_MULTIPLIERS[AcHandType.STRAIGHT],
        rangeMin: actualMin,
        rangeMax: actualMax,
      };
    }

    case AcHandType.FLUSH:
      return {
        type: 'suit',
        multiplier: HAND_TYPE_MULTIPLIERS[AcHandType.FLUSH],
        suit: cards[0].suit,
      };

    // 高牌 / 葫芦 / 四条 / 同花顺 / 皇家同花顺 → 无溢出
    default:
      return null;
  }
}

// ─── 牌型判定 ────────────────────────────────────────

function isRoyalFlush(cards: AcCard[]): boolean {
  if (!isSameSuit(cards)) return false;
  const nums = cards.map(c => c.number).sort((a, b) => a - b);
  return nums[0] === 10 && nums[1] === 11 && nums[2] === 12 && nums[3] === 13 && nums[4] === 14;
}

function isStraightFlush(cards: AcCard[]): boolean {
  return isSameSuit(cards) && isStraight(cards.map(c => c.number));
}

function isFourOfAKind(cards: AcCard[]): boolean {
  return countByNumber(cards)[0].count === 4;
}

function isFullHouse(cards: AcCard[]): boolean {
  const counts = countByNumber(cards);
  return counts[0].count === 3 && counts[1].count === 2;
}

function isFlush(cards: AcCard[]): boolean {
  return isSameSuit(cards);
}

function isStraightFn(cards: AcCard[]): boolean {
  return isStraight(cards.map(c => c.number));
}

function isThreeOfAKind(cards: AcCard[]): boolean {
  return countByNumber(cards)[0].count === 3;
}

function isTwoPair(cards: AcCard[]): boolean {
  const counts = countByNumber(cards);
  return counts[0].count === 2 && counts[1].count === 2;
}

function isOnePair(cards: AcCard[]): boolean {
  return countByNumber(cards)[0].count === 2;
}

// ─── 公开 API ────────────────────────────────────────

/**
 * 判定 5 张牌的德州牌型
 * 返回牌型、倍率、关键牌索引和溢出规则。
 */
export function evaluateHand(cards: AcCard[]): HandResult {
  if (cards.length !== 5) {
    throw new Error(`evaluateHand requires exactly 5 cards, got ${cards.length}`);
  }

  if (isRoyalFlush(cards)) {
    return {
      handType: AcHandType.ROYAL_FLUSH,
      multiplier: HAND_TYPE_MULTIPLIERS[AcHandType.ROYAL_FLUSH],
      keyCardIndices: [0, 1, 2, 3, 4],
      overflowRule: null,
    };
  }
  if (isStraightFlush(cards)) {
    return {
      handType: AcHandType.STRAIGHT_FLUSH,
      multiplier: HAND_TYPE_MULTIPLIERS[AcHandType.STRAIGHT_FLUSH],
      keyCardIndices: [0, 1, 2, 3, 4],
      overflowRule: null,
    };
  }
  if (isFourOfAKind(cards)) {
    return {
      handType: AcHandType.FOUR_OF_A_KIND,
      multiplier: HAND_TYPE_MULTIPLIERS[AcHandType.FOUR_OF_A_KIND],
      keyCardIndices: getFourOfAKindIndices(cards),
      overflowRule: null,
    };
  }
  if (isFullHouse(cards)) {
    return {
      handType: AcHandType.FULL_HOUSE,
      multiplier: HAND_TYPE_MULTIPLIERS[AcHandType.FULL_HOUSE],
      keyCardIndices: [0, 1, 2, 3, 4],
      overflowRule: null,
    };
  }
  if (isFlush(cards)) {
    const handType = AcHandType.FLUSH;
    return {
      handType,
      multiplier: HAND_TYPE_MULTIPLIERS[handType],
      keyCardIndices: [0, 1, 2, 3, 4],
      overflowRule: getOverflowRule(handType, cards),
    };
  }
  if (isStraightFn(cards)) {
    const handType = AcHandType.STRAIGHT;
    return {
      handType,
      multiplier: HAND_TYPE_MULTIPLIERS[handType],
      keyCardIndices: [0, 1, 2, 3, 4],
      overflowRule: getOverflowRule(handType, cards),
    };
  }
  if (isThreeOfAKind(cards)) {
    const handType = AcHandType.THREE_OF_A_KIND;
    return {
      handType,
      multiplier: HAND_TYPE_MULTIPLIERS[handType],
      keyCardIndices: getThreeOfAKindIndices(cards),
      overflowRule: getOverflowRule(handType, cards),
    };
  }
  if (isTwoPair(cards)) {
    const handType = AcHandType.TWO_PAIR;
    return {
      handType,
      multiplier: HAND_TYPE_MULTIPLIERS[handType],
      keyCardIndices: getTwoPairIndices(cards),
      overflowRule: getOverflowRule(handType, cards),
    };
  }
  if (isOnePair(cards)) {
    const handType = AcHandType.ONE_PAIR;
    return {
      handType,
      multiplier: HAND_TYPE_MULTIPLIERS[handType],
      keyCardIndices: getPairIndices(cards),
      overflowRule: getOverflowRule(handType, cards),
    };
  }

  return {
    handType: AcHandType.HIGH_CARD,
    multiplier: HAND_TYPE_MULTIPLIERS[AcHandType.HIGH_CARD],
    keyCardIndices: [],
    overflowRule: null,
  };
}

/**
 * 扫描 9 张牌的 5 个滑动窗口
 *
 * 窗 0: [0][1][2][3][4]
 * 窗 1: [1][2][3][4][5]
 * 窗 2: [2][3][4][5][6]
 * 窗 3: [3][4][5][6][7]
 * 窗 4: [4][5][6][7][8]
 *
 * 支持 9 槽数组中含 null（空位），每个窗口过滤 null 后评估。
 * 若窗口有效牌不足 5 张 → High Card ×1。
 */
export function evaluateWindows(cards: (AcCard | null)[]): WindowResult[] {
  if (cards.length < 5) {
    return [];
  }

  const results: WindowResult[] = [];
  const maxStart = cards.length - 5;
  for (let start = 0; start <= maxStart; start++) {
    const windowCards = cards.slice(start, start + 5);
    const validCards = windowCards.filter((c): c is AcCard => c !== null);
    if (validCards.length < 5) {
      results.push({
        startIndex: start,
        handType: AcHandType.HIGH_CARD,
        multiplier: 1,
        cards: validCards,
        keyCardWindowIndices: [],
        overflowRule: null,
      });
    } else {
      const { handType, multiplier, keyCardIndices, overflowRule } = evaluateHand(validCards);
      results.push({
        startIndex: start,
        handType,
        multiplier,
        cards: validCards,
        keyCardWindowIndices: keyCardIndices,
        overflowRule,
      });
    }
  }
  return results;
}

/**
 * 获取最佳窗口
 */
export function getBestWindow(results: WindowResult[]): WindowResult {
  return results.reduce((best, cur) =>
    cur.multiplier > best.multiplier ? cur : best
  );
}

/**
 * 格式化为中文摘要
 */
export function formatWindowResults(results: WindowResult[]): string[] {
  return results.map(r => {
    const name = HAND_TYPE_NAMES_CN[r.handType] ?? r.handType;
    return `窗${r.startIndex + 1}: ${name} ×${r.multiplier}`;
  });
}
