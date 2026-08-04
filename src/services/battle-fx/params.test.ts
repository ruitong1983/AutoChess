// src/services/battle-fx/params.test.ts
import { describe, it, expect } from 'vitest';
import { AcEffectType } from '../../types/card.js';
import { burstSpec, detectWindowSalvo, domToWorld, snapToPixel, type TriggerEntry } from './params.js';

describe('burstSpec', () => {
  it('花色不同则颜色不同', () => {
    expect(burstSpec(AcEffectType.ATTACK, 10, false).color)
      .not.toEqual(burstSpec(AcEffectType.HEAL, 10, false).color);
  });

  it('critical 粒子数翻倍、尺寸更大', () => {
    const normal = burstSpec(AcEffectType.ATTACK, 10, false);
    const crit = burstSpec(AcEffectType.ATTACK, 10, true);
    expect(crit.count).toBe(normal.count * 2);
    expect(crit.size).toBeGreaterThan(normal.size);
  });

  it('count 不超过 800 上限', () => {
    expect(burstSpec(AcEffectType.ATTACK, 5000, false).count).toBeLessThanOrEqual(800);
  });
});

describe('detectWindowSalvo', () => {
  const slotCount = 9; // 3 窗口：0-4 / 1-5 / 2-6 ... 共 5 个窗口（0..slotCount-5）

  it('同窗口 3 卡 0.3s 内触发 → 检出齐射', () => {
    const triggers: TriggerEntry[] = [
      { time: 1.0, slotIdx: 0, side: 'player' },
      { time: 1.1, slotIdx: 1, side: 'player' },
      { time: 1.2, slotIdx: 2, side: 'player' },
    ];
    const salvo = detectWindowSalvo(triggers, slotCount);
    expect(salvo).not.toBeNull();
    expect(salvo!.windowStart).toBe(0);      // 窗口 [0..4]
  });

  it('窗口内不足 3 卡 → 不触发', () => {
    const triggers: TriggerEntry[] = [
      { time: 1.0, slotIdx: 0, side: 'player' },
      { time: 1.1, slotIdx: 1, side: 'player' },
    ];
    expect(detectWindowSalvo(triggers, slotCount)).toBeNull();
  });

  it('同卡不重复计（slotIdx 去重）', () => {
    const triggers: TriggerEntry[] = [
      { time: 1.0, slotIdx: 0, side: 'player' },
      { time: 1.1, slotIdx: 0, side: 'player' },
      { time: 1.2, slotIdx: 1, side: 'player' },
      { time: 1.3, slotIdx: 2, side: 'player' },
    ];
    expect(detectWindowSalvo(triggers, slotCount)).not.toBeNull();
  });

  it('同卡重复触发不计入（仅 2 个不同槽位 → 不触发）', () => {
    const triggers: TriggerEntry[] = [
      { time: 1.0, slotIdx: 0, side: 'player' },
      { time: 1.1, slotIdx: 0, side: 'player' },
      { time: 1.2, slotIdx: 1, side: 'player' },
    ];
    expect(detectWindowSalvo(triggers, slotCount)).toBeNull();
  });
});

describe('domToWorld / snapToPixel', () => {
  it('容器中心 → 世界原点', () => {
    expect(domToWorld(500, 300, 1000, 600)).toEqual({ x: 0, y: 0 });
  });
  it('左上角 → (-W/2, +H/2)', () => {
    expect(domToWorld(0, 0, 1000, 600)).toEqual({ x: -500, y: 300 });
  });
  it('坐标 snap 到整数像素', () => {
    expect(snapToPixel(10.6)).toBe(11);
    expect(snapToPixel(10.4)).toBe(10);
  });
});
