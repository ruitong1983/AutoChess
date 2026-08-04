import { describe, it, expect } from 'vitest';
import { beamSegments, noiseParams } from './overlay-meshes.js';

describe('overlay-meshes 纯函数', () => {
  it('beamSegments 生成 N 段色带（posterize 彩虹）', () => {
    const segs = beamSegments(6);
    expect(segs.length).toBe(6);
    // 相邻段颜色不同（彩虹渐变）
    expect(segs[0].color).not.toEqual(segs[1].color);
  });

  it('noiseParams 生成带强度的噪点参数', () => {
    const p = noiseParams(true);
    expect(p.active).toBe(true);
    expect(p.strength).toBeGreaterThan(0);
  });
});
