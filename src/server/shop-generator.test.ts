/**
 * 商店刷新生成器测试
 *
 * 已取消 1-5 费系统：所有数值 2-14 均匀分布，售价仅按星级计算。
 */
import { describe, it } from 'node:test';
import assert from 'node:assert';
import { AcRank, AcSuit } from '../types/card.js';
import type { AcNumber } from '../types/card.js';
import type { OwnedCardInfo } from '../types/protocol.js';
import { generateShop, calcCardPrice, calcSellPrice, SHOP_BASE_PRICE } from './shop-generator.js';

describe('generateShop', () => {
  it('生成 5 件商品', () => {
    const shop = generateShop(1, 42);
    assert.strictEqual(shop.length, 5);
  });

  it('所有数值 2-14 均匀分布（无费用限制）', () => {
    // 多次生成检查数值范围（不检查分布，只检查合法性）
    for (let day = 1; day <= 10; day++) {
      const shop = generateShop(day, day * 1000);
      for (const item of shop) {
        const num = item.card.number;
        assert.ok(num >= 2 && num <= 14, `数值范围 2-14，实际: ${num}`);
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

  it('同花色同点数不重复（模拟 52 张牌池）', () => {
    // 用多个不同种子反复测试，确保不会出现重复
    for (let seed = 1; seed <= 100; seed++) {
      const shop = generateShop(5, seed);
      const keys = new Set<string>();
      for (const item of shop) {
        const key = `${item.card.suit}-${item.card.number}`;
        assert.ok(!keys.has(key), `种子 ${seed} 出现重复: ${key}`);
        keys.add(key);
      }
    }
  });

});

describe('calcCardPrice / calcSellPrice', () => {
  it('售价 = 统一基准价 × 星级倍率', () => {
    const card = { id: 'test', suit: AcSuit.SPADE, number: 5 as AcNumber, rank: AcRank.SILVER };
    // SHOP_BASE_PRICE=3, SILVER=2 → 3×2=6
    assert.strictEqual(calcCardPrice(card), SHOP_BASE_PRICE * AcRank.SILVER);
  });

  it('所有黑铁牌同价（不分数值）', () => {
    const card2 = { id: 't1', suit: AcSuit.HEART, number: 2 as AcNumber, rank: AcRank.IRON };
    const cardA = { id: 't2', suit: AcSuit.SPADE, number: 14 as AcNumber, rank: AcRank.IRON };
    assert.strictEqual(calcCardPrice(card2), calcCardPrice(cardA));
  });

  it('出售价 = 售价打对折向下取整', () => {
    const card = { id: 'test', suit: AcSuit.HEART, number: 3 as AcNumber, rank: AcRank.IRON };
    // 售价=3×1=3, 出售=floor(3/2)=1
    assert.strictEqual(calcSellPrice(card), 1);
  });

  it('高星牌售价更高', () => {
    const ironCard = { id: 't', suit: AcSuit.SPADE, number: 14 as AcNumber, rank: AcRank.IRON };
    const rainbowCard = { id: 't', suit: AcSuit.SPADE, number: 14 as AcNumber, rank: AcRank.RAINBOW };
    assert.ok(calcCardPrice(rainbowCard) > calcCardPrice(ironCard));
  });
});

describe('generateShop with ownedCards (rank alignment)', () => {
  it('对齐：玩家有 ★★ 同款牌时，商店牌升至 ★★', () => {
    const owned: OwnedCardInfo[] = [{ suit: AcSuit.HEART, number: 7 as AcNumber, rank: AcRank.SILVER }];
    let verified = false;
    for (let seed = 1; seed <= 200; seed++) {
      const baseline = generateShop(5, seed);
      const aligned = generateShop(5, seed, owned);
      const baseCard = baseline.find(i => i.card.suit === AcSuit.HEART && i.card.number === 7);
      const alignedCard = aligned.find(i => i.card.suit === AcSuit.HEART && i.card.number === 7);
      if (baseCard && alignedCard && baseCard.card.rank < AcRank.SILVER) {
        assert.strictEqual(alignedCard.card.rank, AcRank.SILVER,
          `种子 ${seed}: 应升至 ★★ (原 ${baseCard.card.rank})`);
        verified = true;
        break;
      }
    }
    assert.ok(verified, '未找到可对齐的 ♥7 测试样本');
  });

  it('对齐：不降级 — 商店牌星级不因玩家低星而降低', () => {
    const owned: OwnedCardInfo[] = [{ suit: AcSuit.SPADE, number: 14 as AcNumber, rank: AcRank.IRON }];
    // 用 100 个种子验证：当玩家有低星牌时，商店匹配牌不会降级
    for (let seed = 1; seed <= 100; seed++) {
      const baseline = generateShop(5, seed); // 无 ownedCards 时的原始 shop
      const aligned = generateShop(5, seed, owned); // 有 ownedCards 后的 shop
      // 对 ♠A（14），aligned 版不低于 baseline 版的 rank
      const baselineCard = baseline.find(i => i.card.suit === AcSuit.SPADE && i.card.number === 14);
      const alignedCard = aligned.find(i => i.card.suit === AcSuit.SPADE && i.card.number === 14);
      if (baselineCard && alignedCard) {
        assert.ok(alignedCard.card.rank >= baselineCard.card.rank,
          `种子 ${seed}: 不应降级 (${baselineCard.card.rank} → ${alignedCard.card.rank})`);
      }
    }
  });

  it('对齐：售价随星级上涨', () => {
    const owned: OwnedCardInfo[] = [{ suit: AcSuit.CLUB, number: 10 as AcNumber, rank: AcRank.SILVER }];
    let verified = false;
    for (let seed = 1; seed <= 200; seed++) {
      const baseline = generateShop(5, seed);
      const aligned = generateShop(5, seed, owned);
      const baseCard = baseline.find(i => i.card.suit === AcSuit.CLUB && i.card.number === 10);
      const alignedCard = aligned.find(i => i.card.suit === AcSuit.CLUB && i.card.number === 10);
      if (baseCard && alignedCard && baseCard.card.rank < AcRank.SILVER) {
        assert.strictEqual(alignedCard.price, SHOP_BASE_PRICE * AcRank.SILVER,
          `种子 ${seed}: 价格应随星级上涨`);
        verified = true;
        break;
      }
    }
    assert.ok(verified, '未找到可验证价格的 ♣10 测试样本');
  });
});

describe('generateShop with ownedCards (exclusion)', () => {
  it('排除：玩家有 ★★★★ 同款牌时，商店不出现该牌', () => {
    const owned: OwnedCardInfo[] = [{ suit: AcSuit.HEART, number: 7 as AcNumber, rank: AcRank.RAINBOW }];
    for (let seed = 1; seed <= 100; seed++) {
      const shop = generateShop(10, seed, owned);
      const found = shop.some(i => i.card.suit === AcSuit.HEART && i.card.number === 7);
      assert.ok(!found, `种子 ${seed} 仍出现已满星的 ♥7`);
    }
  });
});

describe('generateShop backward compatibility', () => {
  it('不传 ownedCards 时行为不变', () => {
    const shop1 = generateShop(5, 12345);
    const shop2 = generateShop(5, 12345, []);
    assert.strictEqual(shop1.length, shop2.length);
    for (let i = 0; i < shop1.length; i++) {
      assert.strictEqual(shop1[i].card.suit, shop2[i].card.suit);
      assert.strictEqual(shop1[i].card.number, shop2[i].card.number);
      assert.strictEqual(shop1[i].card.rank, shop2[i].card.rank);
      assert.strictEqual(shop1[i].price, shop2[i].price);
    }
  });
});
