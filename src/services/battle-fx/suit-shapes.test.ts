import { describe, it, expect } from 'vitest';
import { slashSeeds, healWaveSeeds, hexShieldSeeds, fireBurstSeeds } from './suit-shapes.js';

describe('suit-shapes 纯函数', () => {
  it('slashSeeds 生成沿斜线的粒子（≥8 个）', () => {
    const s = slashSeeds(100, 100, [1, 2, 3], 8);
    expect(s.length).toBeGreaterThanOrEqual(8);
    expect(s[0].type).toBe(0);
  });

  it('healWaveSeeds 生成环形膨胀粒子（≥24 个，type=2）', () => {
    const s = healWaveSeeds(100, 100, [1, 2, 3], 24);
    expect(s.length).toBeGreaterThanOrEqual(24);
    expect(s[0].type).toBe(2);
  });

  it('hexShieldSeeds 生成 6 个顶点粒子（type=2）', () => {
    const s = hexShieldSeeds(100, 100, [1, 2, 3], 6);
    expect(s.length).toBe(6);
  });

  it('fireBurstSeeds 生成重力火星（type=1）', () => {
    const s = fireBurstSeeds(100, 100, [1, 2, 3], 10);
    expect(s.length).toBe(10);
    expect(s.every(p => p.type === 1)).toBe(true);
  });
});
