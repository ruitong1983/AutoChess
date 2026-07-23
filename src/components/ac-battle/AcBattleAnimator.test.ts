/**
 * ♟️ AcBattleAnimator — 纯函数测试
 *
 * 测试 Wind-up 阈值 / 脉冲缩放 / 投射物缩放等纯函数。
 * 这些函数驱动了战斗视觉反馈的星级差异化逻辑。
 */
import { describe, it, expect } from 'vitest';
import {
  getWindUpThreshold,
  getPulseScale,
  getProjectileScale,
  getBatchKey,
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
