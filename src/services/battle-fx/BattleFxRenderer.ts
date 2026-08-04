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
import type { FxProjectile } from './types.js';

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

  constructor() {
    this._enabled = isWebGLSupported();
  }

  get enabled(): boolean { return this._enabled; }
  get timeScale(): number { return this._timeScale; }
  get particleCount(): number { return 0; }      // Task 6 接入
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
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -100, 100);
    this.resize();
    this.pool = new ProjectilePool();
    this.pool.mount(this.scene);
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  /** 卸载画布 + 释放 GPU 资源 */
  detach(): void {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = 0;
    this.clear();
    if (this.renderer) this.renderer.dispose();
    this.renderer = null;
    this.camera = null;
    this.canvas = null;
    this.container = null;
    this.pool?.dispose();
    this.pool = null;
  }

  /** 清除全部活跃特效 */
  clear(): void {
    this.uTime = 0;
    this._timeScale = 1;
    this.pool?.clear();
  }

  /** 战斗时钟时间缩放：1 正常 / 0 Hit-Stop 冻结 / 0.2 终结技慢放 */
  setTimeScale(n: number): void {
    if (!this._enabled) return;
    this._timeScale = n;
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
    this.renderer.render(this.scene, this.camera);
    this.rafId = requestAnimationFrame(this.tick);
  };

  /** 发射投射物（enabled 且池有空位才真正发射；onHit 在命中时回调） */
  projectile(p: FxProjectile): void {
    if (!this._enabled || !this.pool) return;
    this.pool.fire(p);
  }
}

/** 全局单例 */
export const battleFx = new BattleFxRenderer();
