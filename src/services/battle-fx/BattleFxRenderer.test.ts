import { describe, it, expect, beforeEach } from 'vitest';
import { BattleFxRenderer } from './BattleFxRenderer.js';

describe('BattleFxRenderer 骨架', () => {
  let fx: BattleFxRenderer;

  beforeEach(() => { fx = new BattleFxRenderer(); });

  it('jsdom 无 WebGL → enabled === false（降级路径前提）', () => {
    expect(fx.enabled).toBe(false);
  });

  it('disabled 时所有命令为 no-op，不抛错', () => {
    const canvas = document.createElement('canvas');
    const container = document.createElement('div');
    expect(() => {
      fx.attach(canvas, container);
      fx.setTimeScale(0);
      fx.clear();
      fx.setSize(100, 200);
      fx.detach();
    }).not.toThrow();
    expect(fx.particleCount).toBe(0);
    expect(fx.projectileCount).toBe(0);
  });

  it('disabled 下 setTimeScale 为 no-op（保持 1）', () => {
    // 无法在 jsdom 里启用 WebGL；用 protected 探测或直接验证 getter 默认为 1
    expect(fx.timeScale).toBe(1);
    fx.setTimeScale(0.5);
    // disabled 下 setTimeScale no-op，timeScale 仍 1（设计如此：降级）
    expect(fx.timeScale).toBe(1);
  });
});
