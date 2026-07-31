/**
 * 商店刷新生成器测试
 *
 * 已取消 1-5 费系统：所有数值 2-14 均匀分布，售价仅按星级计算。
 */
import { describe, it } from 'node:test';
import assert from 'node:assert';
import { AcRank, AcSuit } from '../types/card.js';
import type { AcNumber } from '../types/card.js';
import type { OwnedCardInfo, EventType } from '../types/protocol.js';
import { generateShop, calcCardPrice, calcSellPrice, SHOP_BASE_PRICE, getTodayOptions, getUnlockedShops, generateShopByType, extractCard, fuseCards, recolorCard, repointCard, rollEvent, getUnlockedEvents, generateChoiceSlots, executeEvent } from './shop-generator.js';
import { SeededRandom, deriveSeed, CONTEXT_CODES } from './rng.js';

describe('generateShop', () => {
  it('生成 3 件商品', () => {
    const shop = generateShop(1, 42);
    assert.strictEqual(shop.length, 3);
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

// ─── 多店型系统测试 ──────────────────────────────────

describe('getTodayOptions', () => {
  it('Day 1 返回 2 种 Day1 解锁的店型', () => {
    const options = getTodayOptions(1);
    assert.strictEqual(options.length, 2);
    const unlocked = getUnlockedShops(1);
    for (const opt of options) {
      assert.ok(unlocked.includes(opt), `${opt} 应在 Day1 解锁`);
    }
  });

  it('Day 2+ 不会出现昨日已出现的店型', () => {
    for (let day = 2; day <= 10; day++) {
      const today = getTodayOptions(day);
      const yesterday = getTodayOptions(day - 1);
      for (const y of yesterday) {
        assert.ok(!today.includes(y), `Day ${day} 不应出现昨日的 ${y}`);
      }
    }
  });

  it('Day 1 总是选已解锁店型', () => {
    for (let day = 1; day <= 3; day++) {
      const options = getTodayOptions(day);
      const unlocked = getUnlockedShops(day);
      for (const opt of options) {
        assert.ok(unlocked.includes(opt), `${opt} 应在 Day ${day} 已解锁`);
      }
    }
  });
});

describe('generateShopByType', () => {
  it('红牌店仅出 ♥♦ 花色', () => {
    const shop = generateShopByType(5, 'red', [], 42);
    assert.strictEqual(shop.length, 3);
    for (const item of shop) {
      assert.ok(item.card.suit === 'heart' || item.card.suit === 'diamond',
        `红牌店不应出现 ${item.card.suit}`);
    }
  });

  it('黑牌店仅出 ♠♣ 花色', () => {
    const shop = generateShopByType(5, 'black', [], 42);
    for (const item of shop) {
      assert.ok(item.card.suit === 'spade' || item.card.suit === 'club',
        `黑牌店不应出现 ${item.card.suit}`);
    }
  });

  it('小牌店仅出 2-6', () => {
    const shop = generateShopByType(5, 'small', [], 42);
    for (const item of shop) {
      assert.ok(item.card.number >= 2 && item.card.number <= 6,
        `小牌店不应出现 ${item.card.number}`);
    }
  });

  it('中牌店仅出 6-10', () => {
    const shop = generateShopByType(5, 'medium', [], 42);
    for (const item of shop) {
      assert.ok(item.card.number >= 6 && item.card.number <= 10,
        `中牌店不应出现 ${item.card.number}`);
    }
  });

  it('大牌店仅出 10-14', () => {
    const shop = generateShopByType(5, 'large', [], 42);
    for (const item of shop) {
      assert.ok(item.card.number >= 10 && item.card.number <= 14,
        `大牌店不应出现 ${item.card.number}`);
    }
  });

  it('白银店仅出 ★★', () => {
    const shop = generateShopByType(5, 'silver', [], 42);
    for (const item of shop) {
      assert.strictEqual(item.card.rank, AcRank.SILVER,
        `白银店不应出现 ${item.card.rank}`);
    }
  });

  it('黄金店仅出 ★★★', () => {
    const shop = generateShopByType(7, 'gold', [], 42);
    for (const item of shop) {
      assert.strictEqual(item.card.rank, AcRank.GOLD,
        `黄金店不应出现 ${item.card.rank}`);
    }
  });

  it('彩虹店仅出 ★★★★', () => {
    const shop = generateShopByType(10, 'rainbow', [], 42);
    for (const item of shop) {
      assert.strictEqual(item.card.rank, AcRank.RAINBOW,
        `彩虹店不应出现 ${item.card.rank}`);
    }
  });

  it('相同种子产生相同结果', () => {
    const shop1 = generateShopByType(5, 'red', [], 12345);
    const shop2 = generateShopByType(5, 'red', [], 12345);
    assert.strictEqual(shop1.length, shop2.length);
    for (let i = 0; i < shop1.length; i++) {
      assert.strictEqual(shop1[i].card.suit, shop2[i].card.suit);
      assert.strictEqual(shop1[i].card.number, shop2[i].card.number);
    }
  });

  it('同花色同点数在 3 件商品中不重复', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const shop = generateShopByType(5, 'red', [], seed);
      const keys = new Set<string>();
      for (const item of shop) {
        const key = `${item.card.suit}-${item.card.number}`;
        assert.ok(!keys.has(key), `种子 ${seed} 出现重复: ${key}`);
        keys.add(key);
      }
    }
  });

  it('偶数店仅出偶数数值 2,4,6,8,10,12,14', () => {
    const shop = generateShopByType(5, 'even', [], 42);
    assert.strictEqual(shop.length, 3);
    for (const item of shop) {
      assert.strictEqual(item.card.number % 2, 0,
        `偶数店不应出现奇数 ${item.card.number}`);
    }
  });

  it('奇数店仅出奇数数值 3,5,7,9,11,13', () => {
    const shop = generateShopByType(5, 'odd', [], 42);
    assert.strictEqual(shop.length, 3);
    for (const item of shop) {
      assert.strictEqual(item.card.number % 2, 1,
        `奇数店不应出现偶数 ${item.card.number}`);
    }
  });

  it('折扣店每张便宜 1 金', () => {
    const shop = generateShopByType(5, 'sale', [], 42);
    assert.strictEqual(shop.length, 3);
    for (const item of shop) {
      const normalPrice = calcCardPrice(item.card);
      assert.strictEqual(item.price, Math.max(1, normalPrice - 1),
        `折扣店价格应为 ${normalPrice - 1}，实际 ${item.price}`);
    }
  });

  it('折扣店 ★ 黑铁牌售价 2 金（3-1=2）', () => {
    // 用固定种子确保有 IRON 牌
    for (let seed = 1; seed <= 50; seed++) {
      const shop = generateShopByType(1, 'sale', [], seed);
      const ironCards = shop.filter(i => i.card.rank === AcRank.IRON);
      if (ironCards.length > 0) {
        for (const item of ironCards) {
          assert.strictEqual(item.price, 2,
            `折扣 IRON 应为 2g，实际 ${item.price}`);
        }
        break;
      }
    }
  });
});

describe('generateShopByType alignment', () => {
  it('红牌店+星级对齐：玩家有 ♥7★★ 时商店 ♥7 升到 ★★', () => {
    const owned: OwnedCardInfo[] = [
      { suit: AcSuit.HEART, number: 7 as AcNumber, rank: AcRank.SILVER },
    ];
    let verified = false;
    for (let seed = 1; seed <= 500; seed++) {
      const baseline = generateShopByType(5, 'red', [], seed);
      const aligned = generateShopByType(5, 'red', owned, seed);
      const baseCard = baseline.find(i => i.card.suit === 'heart' && i.card.number === 7);
      const alignedCard = aligned.find(i => i.card.suit === 'heart' && i.card.number === 7);
      if (baseCard && alignedCard && baseCard.card.rank < AcRank.SILVER) {
        assert.strictEqual(alignedCard.card.rank, AcRank.SILVER,
          `种子 ${seed}: 应对齐到 ★★ (原 ${baseCard.card.rank})`);
        verified = true;
        break;
      }
    }
    assert.ok(verified, '未找到可对齐的 ♥7 测试样本（500 个种子应足够）');
  });

  it('白银店不对齐：固定 ★★ 店不执行星级对齐', () => {
    const owned: OwnedCardInfo[] = [
      { suit: AcSuit.SPADE, number: 10 as AcNumber, rank: AcRank.IRON },
    ];
    // 白银店 fixedRank=SILVER，玩家的低星不应降低商店牌
    for (let seed = 1; seed <= 100; seed++) {
      const shop = generateShopByType(5, 'silver', owned, seed);
      const matched = shop.find(i => i.card.suit === 'spade' && i.card.number === 10);
      if (matched) {
        // 固定 ★★ 店不受对齐影响（也没有低星影响，因为 always SILVER）
        assert.strictEqual(matched.card.rank, AcRank.SILVER);
      }
    }
  });
});

describe('generateShopByType exclusion', () => {
  it('白银店+满星排除：玩家有 ★★★★ 同款时不出', () => {
    const owned: OwnedCardInfo[] = [
      { suit: AcSuit.SPADE, number: 10 as AcNumber, rank: AcRank.RAINBOW },
    ];
    for (let seed = 1; seed <= 100; seed++) {
      const shop = generateShopByType(10, 'silver', owned, seed);
      const found = shop.some(i => i.card.suit === 'spade' && i.card.number === 10);
      assert.ok(!found, `种子 ${seed}: 白银店不应出现已满星的 ♠10`);
    }
  });
});

// ─── 萃取测试 ───────────────────────────────────────

describe('extractCard', () => {
  it('偶数 4 → 2+2', () => {
    const result = extractCard(mockCard(AcSuit.HEART, 4, AcRank.IRON));
    assert.strictEqual(result.cardA.number, 2);
    assert.strictEqual(result.cardB.number, 2);
    assert.strictEqual(result.cardA.suit, AcSuit.HEART);
    assert.strictEqual(result.cardB.suit, AcSuit.HEART);
    assert.strictEqual(result.cardA.rank, AcRank.IRON);
    assert.strictEqual(result.cardB.rank, AcRank.IRON);
  });

  it('奇数 7 → 3+4', () => {
    const result = extractCard(mockCard(AcSuit.SPADE, 7, AcRank.SILVER));
    assert.strictEqual(result.cardA.number, 3);
    assert.strictEqual(result.cardB.number, 4);
    assert.strictEqual(result.cardA.suit, AcSuit.SPADE);
    assert.strictEqual(result.cardB.suit, AcSuit.SPADE);
  });

  it('14 → 7+7', () => {
    const result = extractCard(mockCard(AcSuit.CLUB, 14, AcRank.GOLD));
    assert.strictEqual(result.cardA.number, 7);
    assert.strictEqual(result.cardB.number, 7);
  });

  it('均分 10 → 5+5', () => {
    const result = extractCard(mockCard(AcSuit.DIAMOND, 10, AcRank.IRON));
    assert.strictEqual(result.cardA.number, 5);
    assert.strictEqual(result.cardB.number, 5);
  });

  it('花色不变', () => {
    const result = extractCard(mockCard(AcSuit.HEART, 9, AcRank.IRON));
    assert.strictEqual(result.cardA.suit, AcSuit.HEART);
    assert.strictEqual(result.cardB.suit, AcSuit.HEART);
  });

  it('向下对齐：玩家有同牌低星时降级', () => {
    const owned: OwnedCardInfo[] = [
      { suit: AcSuit.HEART, number: 4 as AcNumber, rank: AcRank.IRON },
    ];
    const result = extractCard(mockCard(AcSuit.HEART, 8, AcRank.SILVER), owned);
    assert.strictEqual(result.cardA.rank, AcRank.IRON);
    assert.strictEqual(result.cardB.rank, AcRank.IRON);
  });

  it('向下对齐：玩家有同牌高星时不升级（只降不升）', () => {
    const owned: OwnedCardInfo[] = [
      { suit: AcSuit.SPADE, number: 3 as AcNumber, rank: AcRank.GOLD },
    ];
    const result = extractCard(mockCard(AcSuit.SPADE, 5, AcRank.SILVER), owned);
    assert.strictEqual(result.cardA.rank, AcRank.SILVER);
  });

  it('向下对齐：玩家无同牌时保持自然星级', () => {
    const owned: OwnedCardInfo[] = [
      { suit: AcSuit.HEART, number: 10 as AcNumber, rank: AcRank.SILVER },
    ];
    const result = extractCard(mockCard(AcSuit.CLUB, 7, AcRank.GOLD), owned);
    assert.strictEqual(result.cardA.rank, AcRank.GOLD);
    assert.strictEqual(result.cardB.rank, AcRank.GOLD);
  });

  it('ID 不重复（连续调用生成不同 ID）', () => {
    const r1 = extractCard(mockCard(AcSuit.HEART, 10, AcRank.IRON));
    const r2 = extractCard(mockCard(AcSuit.HEART, 10, AcRank.IRON));
    assert.notStrictEqual(r1.cardA.id, r2.cardA.id);
    assert.notStrictEqual(r1.cardB.id, r2.cardB.id);
  });
});

// ─── 融合测试 ───────────────────────────────────────

describe('fuseCards', () => {
  it('2+3=5 同花色同星级', () => {
    const result = fuseCards(
      mockCard(AcSuit.HEART, 2, AcRank.IRON),
      mockCard(AcSuit.HEART, 3, AcRank.IRON),
    );
    assert.strictEqual(result.card.number, 5);
    assert.strictEqual(result.card.suit, AcSuit.HEART);
    assert.strictEqual(result.card.rank, AcRank.IRON);
  });

  it('7+7=14 边界值', () => {
    const result = fuseCards(
      mockCard(AcSuit.SPADE, 7, AcRank.SILVER),
      mockCard(AcSuit.SPADE, 7, AcRank.SILVER),
    );
    assert.strictEqual(result.card.number, 14);
  });

  it('保留花色', () => {
    const result = fuseCards(
      mockCard(AcSuit.DIAMOND, 5, AcRank.IRON),
      mockCard(AcSuit.DIAMOND, 6, AcRank.IRON),
    );
    assert.strictEqual(result.card.suit, AcSuit.DIAMOND);
  });

  it('向下对齐：玩家有同牌低星时降级', () => {
    const owned: OwnedCardInfo[] = [
      { suit: AcSuit.CLUB, number: 7 as AcNumber, rank: AcRank.IRON },
    ];
    const result = fuseCards(
      mockCard(AcSuit.CLUB, 3, AcRank.SILVER),
      mockCard(AcSuit.CLUB, 4, AcRank.SILVER),
      owned,
    );
    assert.strictEqual(result.card.rank, AcRank.IRON);
  });

  it('向下对齐：玩家无同牌时保持自然星级', () => {
    const owned: OwnedCardInfo[] = [
      { suit: AcSuit.HEART, number: 3 as AcNumber, rank: AcRank.GOLD },
    ];
    const result = fuseCards(
      mockCard(AcSuit.SPADE, 5, AcRank.SILVER),
      mockCard(AcSuit.SPADE, 6, AcRank.SILVER),
      owned,
    );
    assert.strictEqual(result.card.rank, AcRank.SILVER);
  });
});

describe('recolorCard', () => {
  it('保持数值不变', () => {
    const card = mockCard(AcSuit.HEART, 7, AcRank.SILVER);
    const rng = new SeededRandom(42);
    const result = recolorCard(card, rng);
    assert.strictEqual(result.number, 7);
    assert.strictEqual(result.rank, AcRank.SILVER);
  });

  it('花色变为不同于原花色的另一种', () => {
    // 用 100 个种子验证转出的花色永远不会等于原花色
    for (let seed = 1; seed <= 100; seed++) {
      const card = mockCard(AcSuit.SPADE, 10, AcRank.IRON);
      const rng = new SeededRandom(seed);
      const result = recolorCard(card, rng);
      assert.notStrictEqual(result.suit, AcSuit.SPADE,
        `种子 ${seed}: 花色不应保持 ♠ 不变`);
      assert.ok([AcSuit.HEART, AcSuit.DIAMOND, AcSuit.CLUB].includes(result.suit),
        `种子 ${seed}: 无效花色 ${result.suit}`);
    }
  });

  it('确定种子产生确定结果', () => {
    const card = mockCard(AcSuit.CLUB, 5, AcRank.GOLD);
    const r1 = recolorCard(card, new SeededRandom(12345));
    const r2 = recolorCard(card, new SeededRandom(12345));
    assert.strictEqual(r1.suit, r2.suit);
    assert.strictEqual(r1.number, r2.number);
    assert.strictEqual(r1.rank, r2.rank);
  });
});

describe('repointCard', () => {
  it('保持花色不变', () => {
    const card = mockCard(AcSuit.HEART, 7, AcRank.SILVER);
    const rng = new SeededRandom(42);
    const result = repointCard(card, rng);
    assert.strictEqual(result.suit, AcSuit.HEART);
    assert.strictEqual(result.rank, AcRank.SILVER);
  });

  it('数值变为不同于原数值的另一个', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const card = mockCard(AcSuit.DIAMOND, 8, AcRank.IRON);
      const rng = new SeededRandom(seed);
      const result = repointCard(card, rng);
      assert.notStrictEqual(result.number, 8,
        `种子 ${seed}: 数值不应保持 8 不变`);
      assert.ok(result.number >= 2 && result.number <= 14,
        `种子 ${seed}: 无效数值 ${result.number}`);
    }
  });

  it('确定种子产生确定结果', () => {
    const card = mockCard(AcSuit.SPADE, 14, AcRank.RAINBOW);
    const r1 = repointCard(card, new SeededRandom(9999));
    const r2 = repointCard(card, new SeededRandom(9999));
    assert.strictEqual(r1.suit, r2.suit);
    assert.strictEqual(r1.number, r2.number);
    assert.strictEqual(r1.rank, r2.rank);
  });
});

// ─── 店类型解锁测试 ─────────────────────────────────

describe('ShopType unlock for extract/fuse', () => {
  it('fusion 第 2 天解锁', () => {
    const day1 = getUnlockedShops(1);
    assert.ok(!day1.includes('fuse'), 'Day1 不应解锁融合店');
    const day2 = getUnlockedShops(2);
    assert.ok(day2.includes('fuse'), 'Day2 应解锁融合店');
  });

  it('extract 第 3 天解锁', () => {
    const day2 = getUnlockedShops(2);
    assert.ok(!day2.includes('extract'), 'Day2 不应解锁萃取店');
    const day3 = getUnlockedShops(3);
    assert.ok(day3.includes('extract'), 'Day3 应解锁萃取店');
  });

  it('extract/fuse 出现在 Day3+ 的 options 中', () => {
    const unlocked = getUnlockedShops(3);
    assert.ok(unlocked.includes('extract'));
    assert.ok(unlocked.includes('fuse'));
  });

  it('even/odd/sale 第 1 天解锁', () => {
    const day1 = getUnlockedShops(1);
    assert.ok(day1.includes('even'), 'Day1 应解锁 even');
    assert.ok(day1.includes('odd'), 'Day1 应解锁 odd');
    assert.ok(day1.includes('sale'), 'Day1 应解锁 sale');
  });

  it('recolor/repoint 第 2 天解锁', () => {
    const day1 = getUnlockedShops(1);
    assert.ok(!day1.includes('recolor'), 'Day1 不应解锁 recolor');
    assert.ok(!day1.includes('repoint'), 'Day1 不应解锁 repoint');
    const day2 = getUnlockedShops(2);
    assert.ok(day2.includes('recolor'), 'Day2 应解锁 recolor');
    assert.ok(day2.includes('repoint'), 'Day2 应解锁 repoint');
  });
});

/** 测试辅助：创建一张模拟卡牌 */
function mockCard(suit: AcSuit, number: number, rank: AcRank): import('../types/card.js').AcCard {
  return {
    id: `mock-${suit}-${number}-${rank}-${Math.random()}`,
    suit,
    number: number as AcNumber,
    rank,
  };
}

// ─── 事件池系统测试 ──────────────────────────────────

// ── 解锁天数测试 ──

describe('Event Pool - Unlock', () => {
  it('Day 1 has 8 event types unlocked', () => {
    const events = getUnlockedEvents(1);
    // suit-heart, suit-diamond, suit-spade, suit-club,
    // number-small, number-medium, number-large, gold-gift = 8
    assert.strictEqual(events.length, 8);
    assert.ok(events.includes('suit-heart'));
    assert.ok(events.includes('gold-gift'));
    assert.ok(!events.includes('silver-gift'));
    assert.ok(!events.includes('hp-gift'));
  });

  it('Day 2 unlocks silver-gift and star-infusion (10 total)', () => {
    const events = getUnlockedEvents(2);
    assert.strictEqual(events.length, 10);
    assert.ok(events.includes('silver-gift'));
    assert.ok(events.includes('star-infusion'));
  });

  it('Day 4 unlocks hp-gift (11 total)', () => {
    const events = getUnlockedEvents(4);
    assert.ok(events.includes('hp-gift'));
    assert.strictEqual(events.length, 11);
  });

  it('Day 5 unlocks gold-gift-rank (12 total)', () => {
    const events = getUnlockedEvents(5);
    assert.ok(events.includes('gold-gift-rank'));
    assert.strictEqual(events.length, 12);
  });

  it('Day 8 unlocks rainbow-gift (13 total)', () => {
    const events = getUnlockedEvents(8);
    assert.ok(events.includes('rainbow-gift'));
    assert.strictEqual(events.length, 13);
  });
});

// ── 权重测试 ──

describe('Event Pool - Weights', () => {
  it('rollEvent returns only unlocked event types', () => {
    const rng = new SeededRandom(42);
    for (let i = 0; i < 50; i++) {
      const event = rollEvent(1, rng);
      assert.ok(getUnlockedEvents(1).includes(event));
    }
  });

  it('rollEvent on Day 8 can return rainbow-gift', () => {
    const rng = new SeededRandom(42);
    const results = new Set<EventType>();
    for (let i = 0; i < 100; i++) {
      results.add(rollEvent(8, rng));
    }
    assert.ok(results.has('rainbow-gift'));
  });
});

// ── 3 选项生成测试 ──

describe('Event Pool - Choice Slots', () => {
  it('generateChoiceSlots returns 3 slots', () => {
    const slots = generateChoiceSlots(1, 0, 12345);
    assert.strictEqual(slots.length, 3);
  });

  it('Slot 1 is always a shop', () => {
    const slots = generateChoiceSlots(1, 0, 12345);
    assert.strictEqual(slots[0].kind, 'shop');
  });

  it('Slot 3 is always an event', () => {
    const slots = generateChoiceSlots(1, 0, 12345);
    assert.strictEqual(slots[2].kind, 'event');
  });

  it('Slot 2 can be either shop or event', () => {
    // Run multiple times to verify both possibilities
    const kinds = new Set<string>();
    for (let seed = 0; seed < 50; seed++) {
      const slots = generateChoiceSlots(1, 0, seed);
      kinds.add(slots[1].kind);
    }
    assert.ok(kinds.has('shop'));
    assert.ok(kinds.has('event'));
  });

  it('Same seed produces same result (deterministic)', () => {
    const slots1 = generateChoiceSlots(1, 0, 12345);
    const slots2 = generateChoiceSlots(1, 0, 12345);
    assert.deepStrictEqual(slots1[0], slots2[0]);
    assert.deepStrictEqual(slots1[1], slots2[1]);
    assert.deepStrictEqual(slots1[2], slots2[2]);
  });

  it('Different eventIndex produces different slots', () => {
    const slots1 = generateChoiceSlots(1, 0, 12345);
    const slots2 = generateChoiceSlots(1, 1, 12345);
    // At least one slot should differ
    const same = JSON.stringify(slots1) === JSON.stringify(slots2);
    // Very unlikely to be identical with different seeds
    assert.strictEqual(same, false);
  });

  // ── 回归测试：上午/下午不再连续出现相同商店 ──────────
  // 旧 deriveSeed 对 eventIndex 只做 +1 差分，Park-Miller LCG 相邻种子
  // 首输出几乎相同，导致 slot1（必为商店）在上午(eventIndex=0)/下午(=1)间
  // 约 100% 相同。修复后应回落到随机碰撞基线（≈1/店型池大小）。
  it('slot1 shop type differs between morning/afternoon at random baseline', () => {
    const SAMPLE = 5000;
    let same = 0;
    for (let seed = 1; seed <= SAMPLE; seed++) {
      const am = generateChoiceSlots(3, 0, seed);
      const pm = generateChoiceSlots(3, 1, seed);
      if (am[0].kind === 'shop' && pm[0].kind === 'shop' && am[0].shopType === pm[0].shopType) same++;
    }
    const rate = same / SAMPLE;
    // Day3 解锁 13 家店，随机碰撞基线 ≈ 7.7%；破损实现为 ~100%
    assert.ok(rate < 0.15, `slot1 商店上/下午相同率过高: ${(rate * 100).toFixed(1)}%`);
  });

  it('getTodayOptions first pick differs between morning/afternoon at random baseline', () => {
    const SAMPLE = 5000;
    let same = 0;
    for (let seed = 1; seed <= SAMPLE; seed++) {
      const am = getTodayOptions(3, 0, seed);
      const pm = getTodayOptions(3, 1, seed);
      if (am[0] === pm[0]) same++;
    }
    const rate = same / SAMPLE;
    assert.ok(rate < 0.15, `getTodayOptions 首店上/下午相同率过高: ${(rate * 100).toFixed(1)}%`);
  });

  it('no-gameSeed fallback also separates morning/afternoon', () => {
    for (let day = 1; day <= 8; day++) {
      const am = getTodayOptions(day, 0, undefined);
      const pm = getTodayOptions(day, 1, undefined);
      assert.notStrictEqual(am[0], pm[0], `Day ${day} 兜底路径首店上/下午相同`);
    }
  });

  it('deriveSeed avalanches consecutive eventIndex seeds', () => {
    const s0 = deriveSeed(12345, CONTEXT_CODES.SHOP_OPTIONS, 3, 0);
    const s1 = deriveSeed(12345, CONTEXT_CODES.SHOP_OPTIONS, 3, 1);
    // 旧实现相邻上下文种子仅差 1（LCG 首输出几乎相同）；修复后必须显著分离
    const diff = Math.abs(s0 - s1);
    assert.ok(diff > 1_000_000, `相邻 eventIndex 种子差异过小: ${diff}`);
    // 两个种子的首个 next() 应指向不同索引（slot1 选店依赖首次抽样）
    const pool = getUnlockedShops(3).length;
    const i0 = Math.floor(new SeededRandom(s0).next() * pool);
    const i1 = Math.floor(new SeededRandom(s1).next() * pool);
    assert.notStrictEqual(i0, i1, '相邻 eventIndex 首抽样索引不应相同');
  });
});

// ── 事件执行测试 ──

describe('Event Pool - Execute', () => {
  it('gold-gift returns correct amount for Day 1-3', () => {
    const rng = new SeededRandom(42);
    const result = executeEvent('gold-gift', 1, [], rng);
    assert.strictEqual(result.goldAmount, 3);
  });

  it('gold-gift returns 6 for Day 4-7', () => {
    const rng = new SeededRandom(42);
    const result = executeEvent('gold-gift', 5, [], rng);
    assert.strictEqual(result.goldAmount, 6);
  });

  it('gold-gift returns 9 for Day 8+', () => {
    const rng = new SeededRandom(42);
    const result = executeEvent('gold-gift', 8, [], rng);
    assert.strictEqual(result.goldAmount, 9);
  });

  it('hp-gift returns 5 HP', () => {
    const rng = new SeededRandom(42);
    const result = executeEvent('hp-gift', 5, [], rng);
    assert.strictEqual(result.hpAmount, 5);
  });

  it('suit-heart generates a heart card', () => {
    const rng = new SeededRandom(42);
    const result = executeEvent('suit-heart', 3, [], rng);
    assert.ok(result.card !== undefined);
    assert.strictEqual(result.card!.suit, AcSuit.HEART);
  });

  it('number-small generates a 2-6 card', () => {
    const rng = new SeededRandom(42);
    const result = executeEvent('number-small', 3, [], rng);
    assert.ok(result.card !== undefined);
    assert.ok(result.card!.number >= 2);
    assert.ok(result.card!.number <= 6);
  });

  it('silver-gift generates a ★★ card', () => {
    const rng = new SeededRandom(42);
    const result = executeEvent('silver-gift', 3, [], rng);
    assert.ok(result.card !== undefined);
    assert.strictEqual(result.card!.rank, AcRank.SILVER);
  });

  it('rainbow-gift generates a ★★★★ card', () => {
    const rng = new SeededRandom(42);
    const result = executeEvent('rainbow-gift', 8, [], rng);
    assert.ok(result.card !== undefined);
    assert.strictEqual(result.card!.rank, AcRank.RAINBOW);
  });

  it('card event excludes max-rank owned cards', () => {
    const rng = new SeededRandom(42);
    const owned: OwnedCardInfo[] = [
      { suit: AcSuit.HEART, number: 7 as AcNumber, rank: AcRank.RAINBOW },
    ];
    const result = executeEvent('suit-heart', 5, owned, rng);
    assert.ok(result.card !== undefined);
    // Should not generate ♥7 since it's max rank
    assert.ok(result.card!.suit !== AcSuit.HEART || result.card!.number !== 7);
  });

  it('star-infusion returns message only (no card/gold/hp)', () => {
    const rng = new SeededRandom(42);
    const result = executeEvent('star-infusion', 5, [], rng);
    assert.ok(result.message !== undefined);
    assert.strictEqual(result.card, undefined);
    assert.strictEqual(result.goldAmount, undefined);
    assert.strictEqual(result.hpAmount, undefined);
  });
});
