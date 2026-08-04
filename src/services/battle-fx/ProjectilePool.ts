/**
 * ♟️ BattleFX — 投射物池（billboard quad，CPU 推进）
 *
 * 与 DOM `fireProjectile` 语义 1:1：抛物线弧 + 末端缩小 + 淡出 + onHit 回调。
 * 命中回调由 tick 在 t ≥ 1 时触发一次；timeScale 由外部把 dt 缩放后传入，
 * 故 Hit-Stop 冻结时投射物也冻结（vs DOM 版本投射物不冻结——降级路径保留原行为）。
 */
import * as THREE from 'three';
import { calcArcY } from '../../utils/animation.js';
import { PIXEL_PALETTE, effectPaletteKey } from './palette.js';
import type { FxProjectile } from './types.js';

export const MAX_PROJECTILES = 24;

// 花色 → 旋转圈数（对齐 DOM rotations 表）
const ROTATIONS: Record<string, number> = {
  heal: 1, shield: 0.8, attack: 0.5, dot: 1.5, fatigue: 0.2,
};

interface ActiveProjectile {
  fromX: number; fromY: number;
  toX: number; toY: number;
  arcHeight: number;
  duration: number;
  delay: number;
  elapsed: number;
  scale: number;
  rotation: number;
  onHit: () => void;
}

export class ProjectilePool {
  private meshes: THREE.Mesh[] = [];
  private active: (ActiveProjectile | null)[] = [];
  private geo: THREE.PlaneGeometry;

  constructor() {
    this.geo = new THREE.PlaneGeometry(1, 1);
  }

  /** 挂载到场景（需 WebGL 上下文可用；由 renderer 在 attach 时调用） */
  mount(scene: THREE.Scene): void {
    const baseMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      const m = new THREE.Mesh(this.geo, baseMat.clone());
      m.visible = false;
      scene.add(m);
      this.meshes.push(m);
      this.active.push(null);
    }
  }

  /** 释放全部 GPU 资源并从场景移除（由 renderer 在 detach 时调用，防止池 mesh 累积泄漏） */
  dispose(): void {
    for (const m of this.meshes) {
      m.parent?.remove(m);
      (m.material as THREE.Material).dispose();
    }
    this.meshes = [];
    this.active = [];
    this.geo.dispose();
  }

  fire(p: FxProjectile): boolean {
    const idx = this.active.findIndex(a => a === null);
    if (idx === -1) return false;   // 池满：丢弃（不触发 onHit）
    const mesh = this.meshes[idx];
    const rgb = PIXEL_PALETTE[effectPaletteKey(p.effectType)];
    (mesh.material as THREE.MeshBasicMaterial).color.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255);

    const dy = p.to.y - p.from.y;
    const arcHeight = -Math.max(60, Math.abs(dy) * 0.6);
    const rankScale = (1 + (p.rank / 8) * 0.6) * (p.isKillShot ? 1.3 : 1);
    const duration = p.isKillShot ? 0.6 : 0.3 + Math.random() * 0.1;

    this.active[idx] = {
      fromX: p.from.x, fromY: p.from.y,
      toX: p.to.x, toY: p.to.y,
      arcHeight,
      duration,
      delay: p.slotDelay,
      elapsed: 0,
      scale: rankScale,
      rotation: ROTATIONS[p.effectType] ?? 1,
      onHit: p.onHit,
    };
    mesh.scale.set(14 * rankScale, 14 * rankScale, 1);   // 14px 基准投射物
    (mesh.material as THREE.MeshBasicMaterial).opacity = 1;   // 重置淡出
    mesh.visible = true;
    return true;
  }

  tick(dt: number): void {
    for (let i = 0; i < this.active.length; i++) {
      const p = this.active[i];
      if (!p) continue;
      p.elapsed += dt;
      const mesh = this.meshes[i];
      if (p.elapsed < p.delay) { mesh.visible = false; continue; }
      const t = Math.min((p.elapsed - p.delay) / p.duration, 1);
      const x = p.fromX + (p.toX - p.fromX) * t;
      const y = p.fromY + (p.toY - p.fromY) * t + calcArcY(t, p.arcHeight);
      mesh.position.set(Math.round(x), Math.round(y), 1);
      mesh.rotation.z = t * Math.PI * 2 * p.rotation;
      // 末端缩小 + 淡出（对齐 DOM fireProjectile：缩小到 70%，最后 0.05s 淡出）
      const shrinkScale = p.scale * (1 - t * 0.3);
      mesh.scale.set(14 * shrinkScale, 14 * shrinkScale, 1);
      const fade = t > 0.95 ? 1 - (t - 0.95) / 0.05 : 1;
      (mesh.material as THREE.MeshBasicMaterial).opacity = fade;
      mesh.visible = true;
      if (t >= 1) {
        mesh.visible = false;
        this.active[i] = null;
        p.onHit();
      }
    }
  }

  clear(): void {
    for (let i = 0; i < this.active.length; i++) {
      if (this.active[i]) {
        this.active[i] = null;
        this.meshes[i].visible = false;
      }
    }
  }

  get count(): number {
    return this.active.filter(Boolean).length;
  }
}
