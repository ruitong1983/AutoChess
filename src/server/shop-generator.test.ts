/**
 * 商店刷新生成器测试
 */
import { describe, it } from 'node:test';
import assert from 'node:assert';
import { AcRank, AcSuit } from '../types/card.js';
import type { AcNumber } from '../types/card.js';
import { generateShop, calcCardPrice, calcSellPrice } from './shop-generator.js';

describe('generateShop', () => {
  it('生成 5 件商品', () => {
    const shop = generateShop(1, 42);
    assert.strictEqual(shop.length, 5);
  });

  it('第 1-2 天只有 1 费牌', () => {
    for (const day of [1, 2]) {
      const shop = generateShop(day, day * 10000);
      for (const item of shop) {
        const num = item.card.number;
        assert.ok(num >= 2 && num <= 4, `第 ${day} 天应为 1 费(2-4)，实际: ${num}`);
      }
    }
  });

  it('相同种子产生相同结果', () => {
    const shop1 = generateShop(5, 12345);
    const shop2 = generateShop(5, 12345);
    assert.strictEqual(shop1.length, shop2.length);
    for (let i = 0; i < shop1.length; i++) {
      assert.strictEqual(shop1[i].card.suit, shop2[i].card.suit);
      assert.strictEqual(shop1[i].card.number, shop2[i].card.number);
      assert.strictEqual(shop1[i].card.rank, shop2[i].card.rank);
    }
  });
});

describe('calcCardPrice / calcSellPrice', () => {
  it('售价 = 费用等级 × 2 × 星级倍率', () => {
    const card = { id: 'test', suit: AcSuit.SPADE, number: 5 as AcNumber, rank: AcRank.SILVER };
    // 5 = 2费, SILVER=3 → 2×2×3=12
    assert.strictEqual(calcCardPrice(card), 12);
  });

  it('出售价 = 售价打对折向下取整', () => {
    const card = { id: 'test', suit: AcSuit.HEART, number: 3 as AcNumber, rank: AcRank.IRON };
    // 3 = 1费, IRON=1 → 售价=1×2×1=2, 出售=floor(2/2)=1
    assert.strictEqual(calcSellPrice(card), 1);
  });

  it('高星牌售价更高', () => {
    const ironCard = { id: 't', suit: AcSuit.SPADE, number: 14 as AcNumber, rank: AcRank.IRON };
    const rainbowCard = { id: 't', suit: AcSuit.SPADE, number: 14 as AcNumber, rank: AcRank.RAINBOW };
    assert.ok(calcCardPrice(rainbowCard) > calcCardPrice(ironCard));
  });
});
