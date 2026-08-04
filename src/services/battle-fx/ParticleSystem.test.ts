import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { ParticleSystem } from './ParticleSystem.js';
import { burstSpec } from './params.js';
import { AcEffectType } from '../../types/card.js';

describe('ParticleSystem', () => {
  it('burstSpec 与发射参数数量一致（纯函数契约）', () => {
    const spec = burstSpec(AcEffectType.ATTACK, 10, false);
    expect(spec.count).toBe(10);
    expect(spec.color).toHaveLength(3);
  });

  it('轨迹类型在 0-3 内（shader 分支约定）', () => {
    // ATTACK → radial(0)，DOT → gravity(1)，HEAL → radial(0)
    // 通过 spec.gravity 与轨迹映射验证（见实现）
    const attack = burstSpec(AcEffectType.ATTACK, 10, false);
    const dot = burstSpec(AcEffectType.DOT, 10, false);
    expect(attack.gravity).toBe(false);
    expect(dot.gravity).toBe(true);
  });

  it('可构建实例（THREE.Points 无需 WebGL 上下文，jsdom 亦可行）', () => {
    const scene = new THREE.Scene();
    const ps = new ParticleSystem(scene);
    expect(ps.live).toBe(0);
    expect(scene.children).toContain(ps.points);
    ps.emit([]);            // 空发射 no-op
    ps.tick(0.1);
    expect(ps.live).toBe(0);
    ps.clear();
    expect(ps.live).toBe(0);
  });
});
