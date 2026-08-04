import { describe, it, expect } from 'vitest';
import { AcEffectType } from '../../types/card.js';
import { PIXEL_PALETTE, effectPaletteKey, posterize } from './palette.js';

describe('PIXEL_PALETTE', () => {
  it('锁定 DESIGN.md 色板值', () => {
    expect(PIXEL_PALETTE.attack).toEqual([0xff, 0x7a, 0x8a]);   // #ff7a8a
    expect(PIXEL_PALETTE.heal).toEqual([0x34, 0xd3, 0x99]);     // #34d399
    expect(PIXEL_PALETTE.shield).toEqual([0x60, 0xa5, 0xfa]);   // #60a5fa
    expect(PIXEL_PALETTE.dot).toEqual([0xa7, 0x8b, 0xfa]);      // #a78bfa
    expect(PIXEL_PALETTE.gold).toEqual([0xfb, 0xbf, 0x24]);     // #fbbf24
  });
});

describe('effectPaletteKey', () => {
  it('效果类型 → 色板键', () => {
    expect(effectPaletteKey(AcEffectType.ATTACK)).toBe('attack');
    expect(effectPaletteKey(AcEffectType.HEAL)).toBe('heal');
    expect(effectPaletteKey(AcEffectType.SHIELD)).toBe('shield');
    expect(effectPaletteKey(AcEffectType.DOT)).toBe('dot');
    expect(effectPaletteKey(AcEffectType.FATIGUE)).toBe('fatigue');
  });
});

describe('posterize', () => {
  it('将颜色量化为 N 阶', () => {
    const white = posterize([255, 255, 255], 3);          // 3 阶：0 / 128 / 255
    expect(white).toEqual([255, 255, 255]);
    const low = posterize([20, 20, 20], 3);               // 0-42 → 第 0 阶 → 0
    expect(low).toEqual([0, 0, 0]);
  });

  it('量化后 RGB 各通道独立且在 0-255 内', () => {
    const r = posterize([200, 100, 50], 4);
    r.forEach(c => { expect(c).toBeGreaterThanOrEqual(0); expect(c).toBeLessThanOrEqual(255); });
  });
});
