/**
 * 手牌判定器测试
 */
import { describe, it } from 'node:test';
import assert from 'node:assert';
import { AcHandType } from '../types/golem.js';
import type { OverflowRule } from '../types/golem.js';
import { AcSuit, AcRank } from '../types/card.js';
import type { AcCard } from '../types/card.js';
import { evaluateHand, evaluateWindows } from './hand-evaluator.js';

// ─── 测试辅助 ────────────────────────────────────────

function card(suit: AcSuit, number: number, rank: AcRank = AcRank.IRON): AcCard {
  return { id: `${suit}-${number}`, suit, number: number as any, rank };
}
function h(n: number): AcCard { return card(AcSuit.HEART, n); }
function d(n: number): AcCard { return card(AcSuit.DIAMOND, n); }
function s(n: number): AcCard { return card(AcSuit.SPADE, n); }
function c(n: number): AcCard { return card(AcSuit.CLUB, n); }

// ─── 溢出规则断言辅助 ─────────────────────────────────

function assertOverflow(
  actual: OverflowRule | null,
  expected: OverflowRule | null,
): void {
  if (expected === null) {
    assert.strictEqual(actual, null);
  } else {
    assert.ok(actual, 'expected overflowRule to be non-null');
    assert.strictEqual(actual.type, expected.type);
    assert.strictEqual(actual.multiplier, expected.multiplier);
    if (expected.rangeMin !== undefined) assert.strictEqual(actual.rangeMin, expected.rangeMin);
    if (expected.rangeMax !== undefined) assert.strictEqual(actual.rangeMax, expected.rangeMax);
    if (expected.suit !== undefined) assert.strictEqual(actual.suit, expected.suit);
  }
}

// ─── evaluateHand 测试 ───────────────────────────────

describe('evaluateHand', () => {
  it('皇家同花顺 - ♠A ♠K ♠Q ♠J ♠10', () => {
    const cards = [s(14), s(13), s(12), s(11), s(10)];
    const result = evaluateHand(cards);
    assert.strictEqual(result.handType, AcHandType.ROYAL_FLUSH);
    assert.strictEqual(result.multiplier, 20);
    assert.deepStrictEqual(result.keyCardIndices, [0, 1, 2, 3, 4]);
    assertOverflow(result.overflowRule, null);
  });

  it('同花顺 - ♠9 ♠8 ♠7 ♠6 ♠5', () => {
    const cards = [s(9), s(8), s(7), s(6), s(5)];
    const result = evaluateHand(cards);
    assert.strictEqual(result.handType, AcHandType.STRAIGHT_FLUSH);
    assert.strictEqual(result.multiplier, 15);
    assert.deepStrictEqual(result.keyCardIndices, [0, 1, 2, 3, 4]);
    assertOverflow(result.overflowRule, null);
  });

  it('四条', () => {
    const cards = [s(10), h(10), d(10), c(10), s(5)];
    const result = evaluateHand(cards);
    assert.strictEqual(result.handType, AcHandType.FOUR_OF_A_KIND);
    assert.strictEqual(result.multiplier, 10);
    assert.deepStrictEqual(result.keyCardIndices, [0, 1, 2, 3]); // 四条的位置
    assertOverflow(result.overflowRule, null);
  });

  it('葫芦', () => {
    const cards = [s(10), h(10), d(10), c(5), s(5)];
    const result = evaluateHand(cards);
    assert.strictEqual(result.handType, AcHandType.FULL_HOUSE);
    assert.strictEqual(result.multiplier, 8);
    assert.deepStrictEqual(result.keyCardIndices, [0, 1, 2, 3, 4]);
    assertOverflow(result.overflowRule, null);
  });

  it('同花', () => {
    const cards = [s(14), s(10), s(7), s(5), s(2)];
    const result = evaluateHand(cards);
    assert.strictEqual(result.handType, AcHandType.FLUSH);
    assert.strictEqual(result.multiplier, 6);
    assert.deepStrictEqual(result.keyCardIndices, [0, 1, 2, 3, 4]);
    assertOverflow(result.overflowRule, { type: 'suit', multiplier: 6, suit: AcSuit.SPADE });
  });

  it('顺子 - 10-J-Q-K-A', () => {
    const cards = [s(10), h(11), d(12), c(13), s(14)];
    const result = evaluateHand(cards);
    assert.strictEqual(result.handType, AcHandType.STRAIGHT);
    assert.strictEqual(result.multiplier, 5);
    assert.deepStrictEqual(result.keyCardIndices, [0, 1, 2, 3, 4]);
    assertOverflow(result.overflowRule, { type: 'range', multiplier: 5, rangeMin: 10, rangeMax: 14 });
  });

  it('小顺子 - A-2-3-4-5', () => {
    const cards = [s(14), h(2), d(3), c(4), s(5)];
    const result = evaluateHand(cards);
    assert.strictEqual(result.handType, AcHandType.STRAIGHT);
    assert.strictEqual(result.multiplier, 5);
    assert.deepStrictEqual(result.keyCardIndices, [0, 1, 2, 3, 4]);
    // A-2-3-4-5 小顺子区间是 [2, 5]
    assertOverflow(result.overflowRule, { type: 'range', multiplier: 5, rangeMin: 2, rangeMax: 5 });
  });

  it('三条', () => {
    const cards = [s(7), h(7), d(7), c(5), s(2)];
    const result = evaluateHand(cards);
    assert.strictEqual(result.handType, AcHandType.THREE_OF_A_KIND);
    assert.strictEqual(result.multiplier, 4);
    assert.deepStrictEqual(result.keyCardIndices, [0, 1, 2]); // 三条在位置 0,1,2
    assertOverflow(result.overflowRule, { type: 'odd', multiplier: 4 });
  });

  it('两对', () => {
    const cards = [s(14), h(14), d(5), c(5), s(2)];
    const result = evaluateHand(cards);
    assert.strictEqual(result.handType, AcHandType.TWO_PAIR);
    assert.strictEqual(result.multiplier, 3);
    assert.deepStrictEqual(result.keyCardIndices, [0, 1, 2, 3]); // 两对在位置 0,1,2,3
    assertOverflow(result.overflowRule, { type: 'even', multiplier: 3 });
  });

  it('一对', () => {
    const cards = [s(14), h(14), d(10), c(5), s(2)];
    const result = evaluateHand(cards);
    assert.strictEqual(result.handType, AcHandType.ONE_PAIR);
    assert.strictEqual(result.multiplier, 2);
    assert.deepStrictEqual(result.keyCardIndices, [0, 1]); // 对子在位置 0,1
    assertOverflow(result.overflowRule, { type: 'adjacent', multiplier: 2 });
  });

  it('高牌', () => {
    const cards = [s(14), h(10), d(7), c(5), s(2)];
    const result = evaluateHand(cards);
    assert.strictEqual(result.handType, AcHandType.HIGH_CARD);
    assert.strictEqual(result.multiplier, 1);
    assert.deepStrictEqual(result.keyCardIndices, []);
    assertOverflow(result.overflowRule, null);
  });
});

// ─── evaluateWindows 测试 ────────────────────────────

describe('evaluateWindows', () => {
  it('9 张牌扫描出 5 个窗口', () => {
    const cards: AcCard[] = [s(14), h(10), d(7), c(5), s(2), h(9), d(3), c(8), h(4)];
    const results = evaluateWindows(cards);
    assert.strictEqual(results.length, 5);
  });

  it('每个窗口包含起始索引和新字段', () => {
    const cards: AcCard[] = [s(14), h(10), d(7), c(5), s(2), h(9), d(3), c(8), h(4)];
    const results = evaluateWindows(cards);
    for (let i = 0; i < 5; i++) {
      assert.strictEqual(results[i].startIndex, i);
      assert.strictEqual(results[i].cards.length, 5);
      assert.ok(Array.isArray(results[i].keyCardWindowIndices));
      // overflowRule 可能是 null，也可能是对象
      assert.ok(results[i].overflowRule === null ||
        (typeof results[i].overflowRule === 'object' && results[i].overflowRule !== null));
    }
  });

  it('牌数不足 5 时返回空数组', () => {
    const results = evaluateWindows([s(2), h(3)]);
    assert.strictEqual(results.length, 0);
  });

  it('7 张牌返回 3 个窗口', () => {
    const cards: AcCard[] = [s(14), h(10), d(7), c(5), s(2), h(9), d(3)];
    const results = evaluateWindows(cards);
    assert.strictEqual(results.length, 3);
  });
});
