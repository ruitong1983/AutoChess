/**
 * ♟️ AcBattleAnimator — 纯函数测试
 *
 * 测试 Wind-up 阈值 / 脉冲缩放 / 投射物缩放等纯函数。
 * 这些函数驱动了战斗视觉反馈的星级差异化逻辑。
 */
import { describe, it, expect } from 'vitest';
import type { AcCard } from '../../types/card.js';
import { AcSuit, AcRank } from '../../types/card.js';
import {
  getWindUpThreshold,
  getPulseScale,
  getProjectileScale,
  getBatchKey,
  getAnimatedCardImageUrl,
} from './AcBattleAnimator.js';

// ─── AcRank 常量（匹配 card.ts 中的定义）────────────
const IRON = 1;
const SILVER = 2;
const GOLD = 4;
const RAINBOW = 8;

describe('getWindUpThreshold', () => {
  it('returns 0.90 for Iron (★) rank', () => {
    expect(getWindUpThreshold(IRON)).toBeCloseTo(0.90, 2);
  });

  it('returns 0.86 for Silver (★★) rank', () => {
    expect(getWindUpThreshold(SILVER)).toBeCloseTo(0.86, 2);
  });

  it('returns 0.80 for Gold (★★★) rank', () => {
    expect(getWindUpThreshold(GOLD)).toBeCloseTo(0.80, 2);
  });

  it('returns 0.72 for Rainbow (★★★★) rank', () => {
    expect(getWindUpThreshold(RAINBOW)).toBeCloseTo(0.72, 2);
  });

  it('decreases monotonically with higher rank', () => {
    const thresholds = [IRON, SILVER, GOLD, RAINBOW].map(getWindUpThreshold);
    for (let i = 1; i < thresholds.length; i++) {
      expect(thresholds[i]).toBeLessThan(thresholds[i - 1]);
    }
  });
});

describe('getPulseScale', () => {
  it('returns ~1.10 for Iron rank', () => {
    const result = getPulseScale(IRON);
    expect(result).toBeCloseTo(1.10, 2);
    expect(result).toBeGreaterThan(1);
  });

  it('returns ~1.26 for Rainbow rank', () => {
    const result = getPulseScale(RAINBOW);
    expect(result).toBeCloseTo(1.26, 2);
  });

  it('scales linearly with rank', () => {
    const iron = getPulseScale(IRON);
    const silver = getPulseScale(SILVER);
    const gold = getPulseScale(GOLD);
    const rainbow = getPulseScale(RAINBOW);

    // Each step should be larger than the last
    expect(silver).toBeGreaterThan(iron);
    expect(gold).toBeGreaterThan(silver);
    expect(rainbow).toBeGreaterThan(gold);

    // Linear: difference between consecutive steps should be equal
    // (rank doubles each step, so differences increase proportionally)
    const step1 = silver - iron;
    const step2 = gold - silver;
    const step4 = rainbow - gold;
    expect(step2).toBeCloseTo(step1 * 2, 4);
    expect(step4).toBeCloseTo(step2 * 2, 4);
  });
});

describe('getProjectileScale', () => {
  it('returns ~1.075 for Iron rank', () => {
    const result = getProjectileScale(IRON);
    expect(result).toBeCloseTo(1.075, 3);
  });

  it('returns ~1.6 for Rainbow rank', () => {
    const result = getProjectileScale(RAINBOW);
    expect(result).toBeCloseTo(1.6, 1);
  });

  it('returns 1.0 for rank 0 edge case', () => {
    expect(getProjectileScale(0)).toBe(1);
  });
});

describe('getBatchKey', () => {
  it('should format key correctly', () => {
    expect(getBatchKey(0, 'player', 'attack')).toBe('player|0|attack');
    expect(getBatchKey(3, 'opponent', 'heal')).toBe('opponent|3|heal');
    expect(getBatchKey(8, 'player', 'shield')).toBe('player|8|shield');
  });
});

// ─── getAnimatedCardImageUrl：战斗回放卡牌素材链 ─────────
// 回放界面必须与全游戏统一使用"像素卡"素材（AcCardSlot 同一素材链）：
//   pixel_ranked → pixel_unranked → hd_unranked → 文本
// 回归点：星级卡在战斗回放里曾加载 HD 素材（选错素材族），
// 修复后像素星级变体必须被优先选中。

const STAR_CARD: AcCard = { id: 'c1', suit: AcSuit.SPADE, number: 10, rank: AcRank.SILVER };

describe('getAnimatedCardImageUrl', () => {
  it('uses pixel ranked card for a star-ranked card at fallback level 0', () => {
    expect(getAnimatedCardImageUrl(STAR_CARD, 0))
      .toBe('/assets/images/cards_extracted_ranked/10_spades_r2.png');
  });

  it('uses pixel unranked card at fallback level 1', () => {
    expect(getAnimatedCardImageUrl(STAR_CARD, 1))
      .toBe('/assets/images/cards_extracted/10_spades.png');
  });

  it('uses HD unranked card only as last-resort at fallback level 2', () => {
    expect(getAnimatedCardImageUrl(STAR_CARD, 2))
      .toBe('/assets/images/cards/10_spades.png');
  });

  it('maps J/Q/K/A numbers and plural suit names', () => {
    const jackHeart: AcCard = { id: 'c2', suit: AcSuit.HEART, number: 11, rank: AcRank.GOLD };
    expect(getAnimatedCardImageUrl(jackHeart, 0))
      .toBe('/assets/images/cards_extracted_ranked/J_hearts_r4.png');
  });

  it('keeps the _r1 pixel variant for Iron (★) ranked cards', () => {
    const iron: AcCard = { id: 'c3', suit: AcSuit.CLUB, number: 7, rank: AcRank.IRON };
    expect(getAnimatedCardImageUrl(iron, 0))
      .toBe('/assets/images/cards_extracted_ranked/7_clubs_r1.png');
  });
});
