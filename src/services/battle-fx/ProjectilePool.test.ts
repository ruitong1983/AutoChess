import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { ProjectilePool, MAX_PROJECTILES } from './ProjectilePool.js';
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

  it('池满时 fire 返回 false 且不触发 onHit（丢弃）', () => {
    let hits = 0;
    const scene = new THREE.Scene();
    const pool = new ProjectilePool();
    pool.mount(scene);
    const p: FxProjectile = {
      from: { x: 0, y: 0 }, to: { x: 100, y: 0 },
      effectType: 'attack' as never,
      rank: 1, slotDelay: 0, isKillShot: false,
      onHit: () => { hits++; },
    };
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      expect(pool.fire(p)).toBe(true);
    }
    expect(pool.count).toBe(MAX_PROJECTILES);
    expect(pool.fire(p)).toBe(false);   // 第 25 个被丢弃
    expect(hits).toBe(0);               // 丢弃不触发 onHit
    pool.tick(1);                       // 推进全部命中
    expect(hits).toBe(MAX_PROJECTILES); // 只有 24 个命中
    expect(pool.count).toBe(0);
  });

  it('clear() 后 count 归零且不触发 onHit', () => {
    let hits = 0;
    const scene = new THREE.Scene();
    const pool = new ProjectilePool();
    pool.mount(scene);
    const p: FxProjectile = {
      from: { x: 0, y: 0 }, to: { x: 100, y: 0 },
      effectType: 'attack' as never,
      rank: 1, slotDelay: 0, isKillShot: false,
      onHit: () => { hits++; },
    };
    pool.fire(p);
    pool.fire(p);
    expect(pool.count).toBe(2);
    pool.clear();
    expect(pool.count).toBe(0);
    pool.tick(1);
    expect(hits).toBe(0);  // 清理后不触发 onHit
  });

  it('dispose() 移除全部 mesh 且 count 归零（可再次 mount）', () => {
    const scene = new THREE.Scene();
    const pool = new ProjectilePool();
    pool.mount(scene);
    const p: FxProjectile = {
      from: { x: 0, y: 0 }, to: { x: 100, y: 0 },
      effectType: 'attack' as never,
      rank: 1, slotDelay: 0, isKillShot: false,
      onHit: () => {},
    };
    pool.fire(p);
    expect(pool.count).toBe(1);
    pool.dispose();
    expect(pool.count).toBe(0);
    expect(scene.children.length).toBe(0);   // mesh 已从场景移除
    // dispose 后可再次 mount（attach/detach 循环安全）
    pool.mount(scene);
    expect(pool.fire(p)).toBe(true);
    expect(pool.count).toBe(1);
  });
});
