import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { ProjectilePool } from './ProjectilePool.js';
import { domToWorld } from './params.js';
import type { FxProjectile } from './types.js';

// 池分配是纯函数逻辑（不启动 WebGL）：将 tick 推进与 onHit 触发抽取为可测纯函数
describe('projectile 轨迹纯函数', () => {
  it('domToWorld 将命中点映射为世界坐标（供发射参数）', () => {
    const w = domToWorld(500, 300, 1000, 600);
    expect(w).toEqual({ x: 0, y: 0 });
  });

  it('onHit 只在 t ≥ 1 时触发一次', () => {
    let hits = 0;
    const p: FxProjectile = {
      from: { x: 0, y: 0 }, to: { x: 100, y: 0 },
      effectType: 'attack' as never,
      rank: 1, slotDelay: 0, isKillShot: false,
      onHit: () => { hits++; },
    };
    const scene = new THREE.Scene();
    const pool = new ProjectilePool();
    pool.mount(scene);
    const fired = pool.fire(p);
    expect(fired).toBe(true);
    pool.tick(0.2);   // 0.2s
    pool.tick(0.2);   // 0.4s（duration 0.35 → t≥1）
    expect(hits).toBe(1);
    pool.tick(0.2);   // 不再触发
    expect(hits).toBe(1);
    expect(pool.count).toBe(0);
  });

  it('slotDelay 内不触发 onHit', () => {
    let hits = 0;
    const p: FxProjectile = {
      from: { x: 0, y: 0 }, to: { x: 0, y: -50 },
      effectType: 'heal' as never,
      rank: 1, slotDelay: 0.1, isKillShot: false,
      onHit: () => { hits++; },
    };
    const scene = new THREE.Scene();
    const pool = new ProjectilePool();
    pool.mount(scene);
    pool.fire(p);
    pool.tick(0.05);  // elapsed 0.05 < delay 0.1
    expect(hits).toBe(0);
  });
});
