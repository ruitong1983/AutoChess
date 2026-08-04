/**
 * ♟️ BattleFX — WebGL 特效渲染器（单例）
 *
 * 战斗特效 GPU 渲染层。世界单位 = CSS px，正交相机中心为容器中心。
 * jsdom / WebGL 不可用 / shader 编译失败时 `enabled=false`，全部命令 no-op，
 * 调用方（AcBattleAnimator）降级走现有 DOM 特效。
 *
 * 像素铁律：setPixelRatio(1) + image-rendering: pixelated + 坐标 snap 整数。
 */
import * as THREE from 'three';
import { ProjectilePool } from './ProjectilePool.js';
import { ParticleSystem, type ParticleSeed } from './ParticleSystem.js';
import { slashSeeds, healWaveSeeds, hexShieldSeeds, fireBurstSeeds } from './suit-shapes.js';
import { burstSpec, snapToPixel, domToWorld } from './params.js';
import { createFullScreenQuad, createBeamQuad, beamSegments, noiseParams } from './overlay-meshes.js';
import type { FxProjectile, FxBurst, FxFlash, FxRing, FxSalvo, FxShatter, FxBeam, FxNoise } from './types.js';
import { PIXEL_PALETTE, posterize, effectPaletteKey } from './palette.js';

export function isWebGLSupported(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export class BattleFxRenderer {
  private _enabled = false;
  /** 会话内「曾经激活」闩锁：attach 成功过一次即恒 true（detach 不重置，供 E2E 断言 GPU 层真实激活） */
  private _readyEver = false;
  /** setTimeScale 调用计数（供 E2E 断言动画器已接线并按帧同步） */
  private setTimeScaleCalls = 0;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera: THREE.OrthographicCamera | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private container: HTMLElement | null = null;
  private rafId = 0;
  private _timeScale = 1;
  private uTime = 0;
  private lastTs = 0;
  private W = 0;
  private H = 0;
  private pool: ProjectilePool | null = null;
  private particles: ParticleSystem | null = null;
  /** K4 全屏噪点+暗角 quad（visible=false 时不可见） */
  private noiseQuad: THREE.Mesh | null = null;
  /** K5 光谱色带 quad（含 uniforms 供 tick 推进 uTime） */
  private beamQuad: { mesh: THREE.Mesh; uniforms: Record<string, THREE.IUniform> } | null = null;

  constructor() {
    this._enabled = isWebGLSupported();
  }

  get enabled(): boolean { return this._enabled; }
  /** 渲染器已 attach 就绪（canvas 挂载成功）；attach 前为 false → 调用方应走 DOM 兜底 */
  get ready(): boolean {
    return this.renderer !== null;
  }
  /** 会话内「曾经激活」闩锁：WebGL renderer 创建成功过即恒 true（detach 不重置） */
  get readyEver(): boolean { return this._readyEver; }
  /** setTimeScale 累计调用次数（供 E2E 断言 Hit-Stop/慢放时间同步已接线） */
  get timeScaleCalls(): number { return this.setTimeScaleCalls; }
  get timeScale(): number { return this._timeScale; }
  get particleCount(): number { return this.particles?.live ?? 0; }
  get projectileCount(): number { return this.pool?.count ?? 0; }
  get drawCalls(): number { return this._enabled ? 1 : 0; }
  /** 世界尺寸（CSS px）— 供坐标换算/调试读取；Task 6 的 burst/flash/ring 亦据此换算 */
  get size(): Readonly<{ width: number; height: number }> {
    return { width: this.W, height: this.H };
  }

  /** 挂载画布（幂等；重复 attach 同画布直接复用；换 canvas 先 detach 旧渲染器防双 rAF 泄漏） */
  attach(canvas: HTMLCanvasElement, container: HTMLElement): void {
    if (!this._enabled) return;
    if (this.canvas === canvas) return;
    if (this.renderer || this.rafId) this.detach();   // 清理旧 renderer + 旧 rAF，避免双循环泄漏
    this.canvas = canvas;
    this.container = container;
    canvas.style.imageRendering = 'pixelated';
    try {
      this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
      this.renderer.setPixelRatio(1);
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.setClearColor(0x000000, 0);
      if (this.renderer.debug && this.renderer.debug.onShaderError !== undefined) {
        this.renderer.debug.onShaderError = () => this.disable();
      }
    } catch {
      this._enabled = false;
      this.renderer = null;
      this.canvas = null;      // 清理构造失败残留的 canvas/container
      this.container = null;
      return;
    }
    this._readyEver = true;    // renderer 创建成功 → 会话闩锁置位（detach 不重置）
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -100, 100);
    this.resize();
    this.pool = new ProjectilePool();
    this.pool.mount(this.scene);
    this.particles = new ParticleSystem(this.scene);
    this.particles.tick(0);
    // 🆕 K4/K5 overlay quad（初始隐藏；beam 的 uTime 由 tick 推进）
    this.noiseQuad = createFullScreenQuad(this.renderer);
    this.noiseQuad.visible = false;
    this.scene.add(this.noiseQuad);
    this.beamQuad = createBeamQuad();
    this.beamQuad.mesh.visible = false;
    this.scene.add(this.beamQuad.mesh);
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  /** 卸载画布 + 释放 GPU 资源 */
  detach(): void {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = 0;
    this.clear();
    if (this.noiseQuad) {
      this.scene.remove(this.noiseQuad);
      this.noiseQuad.geometry.dispose();
      (this.noiseQuad.material as THREE.Material).dispose();
      this.noiseQuad = null;
    }
    if (this.beamQuad) {
      this.scene.remove(this.beamQuad.mesh);
      this.beamQuad.mesh.geometry.dispose();
      (this.beamQuad.mesh.material as THREE.Material).dispose();
      this.beamQuad = null;
    }
    if (this.renderer) this.renderer.dispose();
    this.renderer = null;
    this.camera = null;
    this.canvas = null;
    this.container = null;
    this.pool?.dispose();
    this.pool = null;
    this.particles?.dispose();
    this.particles = null;
  }

  /** 清除全部活跃特效 */
  clear(): void {
    this.uTime = 0;
    this._timeScale = 1;
    this.pool?.clear();
    this.particles?.clear();
    // overlay quad 一并复位隐藏（不释放几何；detach 时才 dispose）
    if (this.noiseQuad) this.noiseQuad.visible = false;
    if (this.beamQuad) {
      this.beamQuad.mesh.visible = false;
      this.beamQuad.uniforms.uActive.value = 0;
    }
  }

  /** 战斗时钟时间缩放：1 正常 / 0 Hit-Stop 冻结 / 0.2 终结技慢放 */
  setTimeScale(n: number): void {
    if (!this._enabled) return;
    this._timeScale = n;
    this.setTimeScaleCalls++;
  }

  /** 容器尺寸变化时更新相机与画布（由 ResizeObserver 调用） */
  setSize(w: number, h: number): void {
    if (!this._enabled || !this.renderer || !this.camera) return;
    this.W = w; this.H = h;
    this.renderer.setSize(w, h, false);
    this.camera.left = -w / 2;
    this.camera.right = w / 2;
    this.camera.top = h / 2;
    this.camera.bottom = -h / 2;
    this.camera.updateProjectionMatrix();
  }

  private resize(): void {
    if (!this.container) return;
    this.setSize(this.container.clientWidth, this.container.clientHeight);
  }

  private disable(): void {
    this._enabled = false;
    this.detach();
  }

  /** 渲染循环：仅当有活跃特效时渲染；dt × timeScale 推进 uTime */
  private tick = (ts: number): void => {
    if (!this._enabled || !this.renderer || !this.camera) return;
    const dt = Math.min((ts - this.lastTs) / 1000, 0.05);
    this.lastTs = ts;
    this.uTime += dt * this._timeScale;
    this.pool?.tick(dt * this._timeScale);
    this.particles?.tick(dt * this._timeScale);
    // K5 光谱柱推进 uTime（驱动纵向扫过）
    if (this.beamQuad) this.beamQuad.uniforms.uTime.value += dt * this._timeScale;
    this.renderer.render(this.scene, this.camera);
    this.rafId = requestAnimationFrame(this.tick);
  };

  /** 发射投射物（enabled 且池有空位才真正发射；onHit 在命中时回调） */
  projectile(p: FxProjectile): void {
    if (!this._enabled || !this.pool) return;
    this.pool.fire(p);
  }

  /** 粒子爆发：按 burstSpec 生成发射种子 */
  burst(p: FxBurst): void {
    if (!this._enabled || !this.particles) return;
    const spec = burstSpec(p.effectType, p.count, p.critical);
    const { x, y } = domToWorld(p.x, p.y, this.W, this.H);
    const seeds: ParticleSeed[] = [];
    for (let i = 0; i < spec.count; i++) {
      const ang = (Math.PI * 2 * i) / Math.max(spec.count, 1) + Math.random() * 0.5;
      const speed = spec.speed * (0.4 + Math.random() * 0.8);
      const size = snapToPixel(spec.size * (0.7 + Math.random() * 0.6));
      seeds.push({
        origin: [x, y, 0],
        velocity: [Math.cos(ang) * speed, Math.sin(ang) * speed, 0],
        color: spec.color,
        size,
        life: spec.life * (0.7 + Math.random() * 0.6),
        type: spec.gravity ? 1 : 0,
      });
    }
    this.particles.emit(seeds);
  }

  /** 命中闪光：静态大尺寸像素块（type=3） */
  flash(p: FxFlash): void {
    if (!this._enabled || !this.particles) return;
    const rgb = PIXEL_PALETTE[effectPaletteKey(p.effectType)];
    const { x, y } = domToWorld(p.x, p.y, this.W, this.H);
    this.particles.emit([{
      origin: [x, y, 0], velocity: [0, 0, 0],
      color: posterize(rgb, 4),
      size: p.critical ? 56 : 40,
      life: p.critical ? 0.18 : 0.12,
      type: 3,
    }]);
  }

  /** 冲击环：环形膨胀粒子（type=2，n 个点均匀分布成环） */
  ring(p: FxRing): void {
    if (!this._enabled || !this.particles) return;
    const { x, y } = domToWorld(p.x, p.y, this.W, this.H);
    const n = p.critical ? 48 : 32;
    const seeds: ParticleSeed[] = [];
    for (let i = 0; i < n; i++) {
      const ang = (Math.PI * 2 * i) / n;
      seeds.push({
        origin: [x, y, 0],
        velocity: [Math.cos(ang), Math.sin(ang), 0],   // 方向
        color: p.color,
        size: p.critical ? 5 : 4,
        life: 0.3,
        type: 2,
      });
    }
    // type=2 用 aVelocity.z 当速度；这里对每个点填相同速度量
    for (let i = 0; i < n; i++) {
      seeds[i].velocity[2] = p.critical ? 340 : 260;
    }
    this.particles.emit(seeds);
  }

  /** ♠ 斜线扫切（ATTACK）：一行粒子沿 ±45° 散开 */
  slash(p: { x: number; y: number; color: [number, number, number]; critical: boolean }): void {
    if (!this._enabled || !this.particles) return;
    const { x, y } = domToWorld(p.x, p.y, this.W, this.H);
    this.particles.emit(slashSeeds(x, y, p.color, p.critical ? 20 : 12));
  }

  /** ♥ 治疗波（HEAL）：阶梯量化圆环膨胀 */
  healWave(p: { x: number; y: number; color: [number, number, number]; critical: boolean }): void {
    if (!this._enabled || !this.particles) return;
    const { x, y } = domToWorld(p.x, p.y, this.W, this.H);
    this.particles.emit(healWaveSeeds(x, y, p.color, p.critical ? 40 : 28));
  }

  /** ♦ 护盾六边形（SHIELD）：6 顶点粒子框架 */
  hexShield(p: { x: number; y: number; color: [number, number, number]; critical: boolean }): void {
    if (!this._enabled || !this.particles) return;
    const { x, y } = domToWorld(p.x, p.y, this.W, this.H);
    this.particles.emit(hexShieldSeeds(x, y, p.color, p.critical ? 12 : 6));
  }

  /** ♣ 火焰爆燃（DOT）：重力火星升腾 */
  fireBurst(p: { x: number; y: number; color: [number, number, number]; critical: boolean }): void {
    if (!this._enabled || !this.particles) return;
    const { x, y } = domToWorld(p.x, p.y, this.W, this.H);
    this.particles.emit(fireBurstSeeds(x, y, p.color, p.critical ? 22 : 14));
  }

  /** K1 窗口齐射：金色粒子爆发 + 横向扫带（窗口中心，type=0 大爆发） */
  salvo(p: FxSalvo): void {
    if (!this._enabled || !this.particles) return;
    const { x, y } = domToWorld(p.x, p.y, this.W, this.H);
    const gold = posterize(PIXEL_PALETTE.gold, 4);
    const seeds: ParticleSeed[] = [];
    for (let i = 0; i < 60; i++) {
      const ang = (Math.PI * 2 * i) / 60 + Math.random() * 0.4;
      seeds.push({
        origin: [x, y, 0],
        velocity: [Math.cos(ang) * 420, Math.sin(ang) * 420, 0],
        color: gold,
        size: 4 + Math.random() * 3,
        life: 0.55,
        type: 0,
      });
    }
    this.particles.emit(seeds);
  }

  /** K3 致命一击：英雄面板黑色像素碎块（重力飞散） */
  shatter(p: FxShatter): void {
    if (!this._enabled || !this.particles) return;
    const { x, y } = domToWorld(p.x, p.y, this.W, this.H);
    const black = posterize([0x1c, 0x1c, 0x2a], 3);
    const seeds: ParticleSeed[] = [];
    const n = p.critical ? 26 : 16;
    for (let i = 0; i < n; i++) {
      seeds.push({
        origin: [x, y, 0],
        velocity: [(Math.random() - 0.5) * 500, (Math.random() - 0.2) * 400, 0],
        color: black,
        size: 5 + Math.random() * 6,
        life: 0.8 + Math.random() * 0.4,
        type: 1,
      });
    }
    this.particles.emit(seeds);
  }

  /** K4 疲劳像素噪点 + 暗角开关 */
  noise(p: FxNoise): void {
    if (!this._enabled || !this.noiseQuad) return;
    const np = noiseParams(p.active, p.tint);
    const mat = this.noiseQuad.material as THREE.ShaderMaterial;
    mat.uniforms.uStrength.value = np.strength;
    mat.uniforms.uTint.value.setRGB(np.tint[0] / 255, np.tint[1] / 255, np.tint[2] / 255);
    mat.uniforms.uW.value = this.W;
    mat.uniforms.uH.value = this.H;
    this.noiseQuad.visible = p.active;
  }

  /** K5 ★★★★ 彩虹光谱柱 */
  beam(p: FxBeam): void {
    if (!this._enabled || !this.beamQuad) return;
    const { x, y } = domToWorld(p.x, p.y, this.W, this.H);
    const segs = beamSegments(p.rainbow ? 6 : 3);
    // 真彩虹：把 beamSegments 色相写入 uColors[6]（未填满的槽位补黑，非彩虹只用前 3 色）
    const colors = this.beamQuad.uniforms.uColors.value as THREE.Vector3[];
    for (let i = 0; i < colors.length; i++) {
      const c = segs[i]?.color ?? [0, 0, 0];
      colors[i].set(c[0] / 255, c[1] / 255, c[2] / 255);
    }
    this.beamQuad.uniforms.uSegments.value = segs.length;
    this.beamQuad.mesh.position.set(x, y, 5);
    this.beamQuad.mesh.scale.set(90, 400, 1);
    this.beamQuad.uniforms.uTime.value = 0;
    this.beamQuad.mesh.visible = true;
    // 2s 后自动隐藏
    this.beamQuad.uniforms.uActive.value = 1;
    setTimeout(() => { if (this.beamQuad) { this.beamQuad.mesh.visible = false; this.beamQuad.uniforms.uActive.value = 0; } }, 2000);
  }
}

/** 全局单例 */
export const battleFx = new BattleFxRenderer();
