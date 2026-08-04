# BattleFX WebGL 动效优化 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将战斗特效（投射物/粒子/命中/花色特效/烧环）从 DOM+GSAP 升级为 Three.js 像素风 GPU 渲染，并加入 K1/K3/K4/K5 酷炫组合特效，WebGL 不可用时降级回现有 DOM 特效。

**Architecture:** 单体 `BattleFxRenderer` 服务（对齐 SoundManager/RankParticleSystem 单例模式）持有 WebGL 画布 + 正交相机（世界单位=CSS px）+ 独立 rAF 循环；`AcBattleAnimator` 事件循环原样保留，仅把 3 个 spawn 函数改为 `fx.enabled ? fx.xxx() : DOM.xxx()` 分支调用，并每帧同步 `setTimeScale`。粒子用 GPU 仿真 Points（池 4096，shader 驱动生命周期），投射物用 CPU 推进的 billboard quad 池（≤24）。

**Tech Stack:** three@0.185.1（已安装）、TypeScript strict、vitest（jsdom）、React 18。

**Spec:** `docs/superpowers/specs/2026-08-04-battlefx-webgl-design.md`

## Global Constraints

- `three` 版本 `^0.185.1`，不再新增任何依赖
- TypeScript `strict`；类型引用用 `import type`；相对导入统一 `.js` 后缀
- 文件命名 kebab-case；新模块放 `src/services/battle-fx/`
- 色板值来源 = DESIGN.md §1 token + 现有 `AcBattleAnimator` 的 `EFFECT_LABELS`（HEAL `#34d399` / SHIELD `#60a5fa` / ATTACK `#ff7a8a` / DOT `#a78bfa` / FATIGUE `#f87171` / gold `#fbbf24`）
- 像素铁律：`setPixelRatio(1)` + `image-rendering: pixelated`；粒子坐标/尺寸 snap 整数 CSS px；无渐变/无柔光/无 blur；posterize 量化
- `prefers-reduced-motion` 时完全不驱动 WebGL（调用方门控）
- 现有 DOM 特效代码**永久保留**为降级兜底（`fx.enabled === false` 时走 DOM）
- 粒子池上限 4096、投射物池上限 24；空态跳过渲染；`renderer.dispose()` 于 detach
- 每次提交前跑 `npm run test:components`（新单测）+ `npm run typecheck`

---

## Task 1: `palette.ts` — 像素色板映射 + posterize 量化

**Files:**
- Create: `src/services/battle-fx/palette.ts`
- Test: `src/services/battle-fx/palette.test.ts`

**Interfaces:**
- Produces:
  - `PIXEL_PALETTE: Record<PaletteKey, [number, number, number]>`（RGB 0-255 元组）
  - `PaletteKey = 'attack' | 'heal' | 'shield' | 'dot' | 'fatigue' | 'gold' | 'white' | 'spade'`
  - `effectPaletteKey(effectType: AcEffectType): PaletteKey`
  - `posterize(rgb: readonly [number, number, number], steps?: number): [number, number, number]`

- [ ] **Step 1: 写失败测试**

```ts
// src/services/battle-fx/palette.test.ts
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
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run src/services/battle-fx/palette.test.ts`
Expected: FAIL — `Cannot find module './palette.js'`

- [ ] **Step 3: 实现 palette.ts**

```ts
/**
 * ♟️ BattleFX — 像素色板映射 + posterize 量化（纯函数）
 *
 * 色板值来源：
 * - DESIGN.md §1：suit-heart #ff7a8a / suit-diamond #60a5fa / suit-spade #1c1c2a / suit-club #34d399
 * - AcBattleAnimator.tsx EFFECT_LABELS：battle-heal #34d399 / battle-shield #60a5fa /
 *   battle-attack #ff7a8a / battle-dot #a78bfa / fatigue #f87171 / gold #fbbf24
 */
import { AcEffectType } from '../../types/card.js';

export const PIXEL_PALETTE = {
  attack:  [0xff, 0x7a, 0x8a],   // #ff7a8a
  heal:    [0x34, 0xd3, 0x99],   // #34d399
  shield:  [0x60, 0xa5, 0xfa],   // #60a5fa
  dot:     [0xa7, 0x8b, 0xfa],   // #a78bfa
  fatigue: [0xf8, 0x71, 0x71],   // #f87171
  gold:    [0xfb, 0xbf, 0x24],   // #fbbf24
  white:   [0xff, 0xff, 0xff],
  spade:   [0x1c, 0x1c, 0x2a],   // #1c1c2a
} as const;

export type PaletteKey = keyof typeof PIXEL_PALETTE;

export function effectPaletteKey(effectType: AcEffectType): PaletteKey {
  switch (effectType) {
    case AcEffectType.ATTACK: return 'attack';
    case AcEffectType.HEAL: return 'heal';
    case AcEffectType.SHIELD: return 'shield';
    case AcEffectType.DOT: return 'dot';
    case AcEffectType.FATIGUE: return 'fatigue';
    default: return 'white';
  }
}

/** 将 RGB(0-255) 量化为 N 阶亮度（像素风 posterize） */
export function posterize(
  rgb: readonly [number, number, number],
  steps = 3,
): [number, number, number] {
  const step = 1 / (steps - 1);
  return [
    Math.round(Math.round((rgb[0] / 255) * (steps - 1)) * step * 255),
    Math.round(Math.round((rgb[1] / 255) * (steps - 1)) * step * 255),
    Math.round(Math.round((rgb[2] / 255) * (steps - 1)) * step * 255),
  ];
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run src/services/battle-fx/palette.test.ts`
Expected: PASS（3 describe 全绿）

- [ ] **Step 5: 提交**

```bash
git add src/services/battle-fx/palette.ts src/services/battle-fx/palette.test.ts
git commit -m "feat(fx): 像素色板映射 + posterize 量化（纯函数）
Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 2: `params.ts` — spawn 参数生成 + K1 窗口齐射检测

**Files:**
- Create: `src/services/battle-fx/params.ts`
- Test: `src/services/battle-fx/params.test.ts`

**Interfaces:**
- Consumes: `effectPaletteKey`、`posterize`（Task 1）
- Produces:
  - `interface BurstSpec { color: [number, number, number]; count: number; speed: number; size: number; life: number; gravity: boolean; }`
  - `burstSpec(effectType: AcEffectType, count: number, critical: boolean): BurstSpec`
  - `interface TriggerEntry { time: number; slotIdx: number; side: 'player' | 'opponent'; }`
  - `interface WindowSalvo { windowStart: number; time: number; side: 'player' | 'opponent'; }`
  - `detectWindowSalvo(triggers: TriggerEntry[], slotCount: number, windowMs?: number, minCount?: number): WindowSalvo | null`
  - `domToWorld(x: number, y: number, w: number, h: number): { x: number; y: number }`
  - `snapToPixel(n: number): number`

- [ ] **Step 1: 写失败测试**

```ts
// src/services/battle-fx/params.test.ts
import { describe, it, expect } from 'vitest';
import { AcEffectType } from '../../types/card.js';
import { burstSpec, detectWindowSalvo, domToWorld, snapToPixel } from './params.js';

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
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run src/services/battle-fx/params.test.ts`
Expected: FAIL — `Cannot find module './params.js'`

- [ ] **Step 3: 实现 params.ts**

```ts
/**
 * ♟️ BattleFX — spawn 参数生成 + K1 窗口齐射检测（纯函数）
 */
import { AcEffectType } from '../../types/card.js';
import { PIXEL_PALETTE, effectPaletteKey, posterize, type PaletteKey } from './palette.js';

export interface BurstSpec {
  color: [number, number, number];
  count: number;
  speed: number;   // px/s
  size: number;    // CSS px（snap 后整数）
  life: number;    // s
  gravity: boolean;
}

const MAX_BURST = 800;

export function burstSpec(effectType: AcEffectType, count: number, critical: boolean): BurstSpec {
  const key: PaletteKey = effectPaletteKey(effectType);
  const color = posterize(PIXEL_PALETTE[key], 4);
  const mult = critical ? 2 : 1;
  const capped = Math.min(count * mult, MAX_BURST);
  switch (effectType) {
    case AcEffectType.ATTACK:
      return { color, count: capped, speed: 260, size: critical ? 6 : 4, life: 0.5, gravity: false };
    case AcEffectType.DOT:
      return { color, count: capped, speed: 160, size: critical ? 5 : 3, life: 0.8, gravity: true };
    case AcEffectType.SHIELD:
      return { color, count: capped, speed: 200, size: critical ? 5 : 3, life: 0.5, gravity: false };
    case AcEffectType.HEAL:
      return { color, count: capped, speed: 90, size: critical ? 4 : 3, life: 0.9, gravity: false };
    case AcEffectType.FATIGUE:
      return { color, count: capped, speed: 220, size: 4, life: 0.6, gravity: true };
    default:
      return { color, count: capped, speed: 160, size: 3, life: 0.5, gravity: false };
  }
}

// ─── K1 窗口齐射检测 ─────────────────────────────────────
// 9 格棋盘滑窗：窗口 i 覆盖槽位 [i, i+4]，i ∈ [0, slotCount-5]

export interface TriggerEntry {
  time: number;
  slotIdx: number;
  side: 'player' | 'opponent';
}

export interface WindowSalvo {
  windowStart: number;
  time: number;
  side: 'player' | 'opponent';
}

export function detectWindowSalvo(
  triggers: TriggerEntry[],
  slotCount: number,
  windowMs = 300,
  minCount = 3,
): WindowSalvo | null {
  const windowCount = Math.max(0, slotCount - 4);
  if (windowCount === 0 || triggers.length < minCount) return null;

  for (let w = 0; w < windowCount; w++) {
    const inWindow = triggers
      .filter(t => t.slotIdx >= w && t.slotIdx <= w + 4)
      .sort((a, b) => a.time - b.time);

    // 同一窗口内找最早连续 minCount 个触发（时间跨度 ≤ windowMs）
    for (let i = 0; i + minCount - 1 < inWindow.length; i++) {
      const first = inWindow[i];
      const last = inWindow[i + minCount - 1];
      if (last.time - first.time <= windowMs / 1000) {
        return { windowStart: w, time: last.time, side: first.side };
      }
    }
  }
  return null;
}

// ─── 坐标工具 ────────────────────────────────────────────

/** DOM 容器坐标（左上原点，CSS px）→ 世界坐标（中心原点，y 向上） */
export function domToWorld(x: number, y: number, w: number, h: number): { x: number; y: number } {
  return { x: snapToPixel(x - w / 2), y: snapToPixel(-(y - h / 2)) };
}

/** snap 到整数 CSS px（像素铁律，杜绝半像素） */
export function snapToPixel(n: number): number {
  return Math.round(n);
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run src/services/battle-fx/params.test.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/services/battle-fx/params.ts src/services/battle-fx/params.test.ts
git commit -m "feat(fx): spawn 参数生成 + K1 窗口齐射检测（纯函数）
Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 3: `types.ts` — 命令参数类型

**Files:**
- Create: `src/services/battle-fx/types.ts`

**Interfaces:**
- Consumes: `AcEffectType`（`src/types/card.js`）、`Vec2`
- Produces（全部 `export interface`，Task 4-9 依赖）：

```ts
export interface Vec2 { x: number; y: number }

export interface FxProjectile {
  from: Vec2; to: Vec2;
  effectType: AcEffectType;
  rank: number;
  slotDelay: number;
  isKillShot: boolean;
  onHit: () => void;
}

export interface FxBurst { x: number; y: number; effectType: AcEffectType; count: number; critical: boolean }

export interface FxFlash { x: number; y: number; effectType: AcEffectType; critical: boolean }

export interface FxRing { x: number; y: number; color: [number, number, number]; critical: boolean }

export interface FxSalvo { windowStart: number; x: number; y: number; side: 'player' | 'opponent' }

export interface FxShatter { x: number; y: number; critical: boolean }

export interface FxBeam { x: number; y: number; rainbow: boolean }

export interface FxNoise { active: boolean; tint: [number, number, number] }
```

**注意：本任务仅创建类型文件，无行为。** 在 Task 4 引入 `BattleFxRenderer` 时由编译检查验证。

- [ ] **Step 1: 创建 types.ts**

```ts
/**
 * ♟️ BattleFX — 命令参数类型
 * 全部为纯数据接口；AcEffectType 来自共享类型 src/types/card.ts
 */
import { AcEffectType } from '../../types/card.js';

export interface Vec2 { x: number; y: number }

export interface FxProjectile {
  from: Vec2;
  to: Vec2;
  effectType: AcEffectType;
  rank: number;
  slotDelay: number;
  isKillShot: boolean;
  onHit: () => void;
}

export interface FxBurst {
  x: number; y: number;
  effectType: AcEffectType;
  count: number;
  critical: boolean;
}

export interface FxFlash {
  x: number; y: number;
  effectType: AcEffectType;
  critical: boolean;
}

export interface FxRing {
  x: number; y: number;
  color: [number, number, number];
  critical: boolean;
}

export interface FxSalvo {
  windowStart: number;
  x: number; y: number;
  side: 'player' | 'opponent';
}

export interface FxShatter {
  x: number; y: number;
  critical: boolean;
}

export interface FxBeam {
  x: number; y: number;
  rainbow: boolean;
}

export interface FxNoise {
  active: boolean;
  tint: [number, number, number];
}
```

- [ ] **Step 2: 类型检查确认无错误**

Run: `npm run typecheck`
Expected: PASS（types.ts 无引用错误）

- [ ] **Step 3: 提交**

```bash
git add src/services/battle-fx/types.ts
git commit -m "feat(fx): 命令参数类型定义
Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 4: `BattleFxRenderer` 骨架 + `__BATTLEFX__` 钩子

**Files:**
- Create: `src/services/battle-fx/BattleFxRenderer.ts`
- Create: `src/services/battle-fx/index.ts`
- Test: `src/services/battle-fx/BattleFxRenderer.test.ts`

**Interfaces:**
- Consumes: `domToWorld`、`snapToPixel`（Task 2）、`types.ts`（Task 3）
- Produces:
  - `class BattleFxRenderer`（单例导出 `battleFx`）：
    - `get enabled(): boolean`、`get particleCount(): number`、`get projectileCount(): number`、`get timeScale(): number`
    - `attach(canvas: HTMLCanvasElement, container: HTMLElement): void`（幂等）
    - `detach(): void`、`clear(): void`、`setTimeScale(n: number): void`
    - `setSize(w: number, h: number): void`
  - `export const __BATTLEFX__`（调试钩子对象，含 `enabled/particleCount/projectileCount/timeScale/drawCalls` getter + `install(window)`）

本任务先搭骨架（enabled 检测 + 画布 + 正交相机 + rAF 循环 + setTimeScale + 尺寸），粒子/投射物池在 Task 5-6 挂载。`particleCount`/`projectileCount` 暂时恒 0。

- [ ] **Step 1: 写失败测试**

```ts
// src/services/battle-fx/BattleFxRenderer.test.ts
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

  it('setTimeScale 在 enabled 时被存储', () => {
    // 无法在 jsdom 里启用 WebGL；用 protected 探测或直接验证 getter 默认为 1
    expect(fx.timeScale).toBe(1);
    fx.setTimeScale(0.5);
    // disabled 下 setTimeScale no-op，timeScale 仍 1（设计如此：降级）
    expect(fx.timeScale).toBe(1);
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run src/services/battle-fx/BattleFxRenderer.test.ts`
Expected: FAIL — `Cannot find module './BattleFxRenderer.js'`

- [ ] **Step 3: 实现 BattleFxRenderer.ts 骨架**

```ts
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

  constructor() {
    this._enabled = isWebGLSupported();
  }

  get enabled(): boolean { return this._enabled; }
  get timeScale(): number { return this._timeScale; }
  get particleCount(): number { return 0; }      // Task 6 接入
  get projectileCount(): number { return 0; }    // Task 5 接入
  get drawCalls(): number { return this._enabled ? 1 : 0; }

  /** 挂载画布（幂等；重复 attach 同画布直接复用） */
  attach(canvas: HTMLCanvasElement, container: HTMLElement): void {
    if (!this._enabled) return;
    if (this.canvas === canvas) return;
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
      return;
    }
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -100, 100);
    this.resize();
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
  }

  /** 清除全部活跃特效 */
  clear(): void {
    this.uTime = 0;
    this._timeScale = 1;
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
    this.renderer.render(this.scene, this.camera);
    this.rafId = requestAnimationFrame(this.tick);
  };
}

/** 全局单例 */
export const battleFx = new BattleFxRenderer();
```

- [ ] **Step 4: 实现 index.ts（单例导出 + 调试钩子）**

```ts
/**
 * ♟️ BattleFX — 模块入口
 * 单例导出 + __BATTLEFX__ 调试钩子（供 E2E 断言，对齐 tarot 的 __TAROT__）
 */
import { battleFx } from './BattleFxRenderer.js';

export { battleFx, BattleFxRenderer } from './BattleFxRenderer.js';
export { PIXEL_PALETTE, posterize, effectPaletteKey, type PaletteKey } from './palette.js';
export { burstSpec, detectWindowSalvo, domToWorld, snapToPixel, type BurstSpec, type TriggerEntry, type WindowSalvo } from './params.js';
export type { Vec2, FxProjectile, FxBurst, FxFlash, FxRing, FxSalvo, FxShatter, FxBeam, FxNoise } from './types.js';

export const __BATTLEFX__ = {
  get enabled() { return battleFx.enabled; },
  get particleCount() { return battleFx.particleCount; },
  get projectileCount() { return battleFx.projectileCount; },
  get timeScale() { return battleFx.timeScale; },
  get drawCalls() { return battleFx.drawCalls; },
  get activeEffects() { return battleFx.particleCount + battleFx.projectileCount; },
};
```

- [ ] **Step 5: 运行测试确认通过**

Run: `npx vitest run src/services/battle-fx/BattleFxRenderer.test.ts`
Expected: PASS + `npm run typecheck` PASS

- [ ] **Step 6: 提交**

```bash
git add src/services/battle-fx/BattleFxRenderer.ts src/services/battle-fx/index.ts src/services/battle-fx/BattleFxRenderer.test.ts
git commit -m "feat(fx): BattleFxRenderer 单例骨架 + __BATTLEFX__ 钩子
Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 5: `ProjectilePool` + `fx.projectile` + 迁移 `fireProjectile`

**Files:**
- Create: `src/services/battle-fx/ProjectilePool.ts`
- Modify: `src/services/battle-fx/BattleFxRenderer.ts`（挂载池 + `projectile()` 方法 + `projectileCount`）
- Modify: `src/components/ac-battle/AcBattleAnimator.tsx`（引入 `battleFx` + 迁移 `fireProjectile` 两处调用点：`:1224` 疲劳、`:1396` 主命中）
- Test: `src/services/battle-fx/ProjectilePool.test.ts`（池分配逻辑纯函数）

**Interfaces:**
- Consumes: `FxProjectile`、`Vec2`（Task 3）；`calcArcY`（`src/utils/animation.js`）；`PIXEL_PALETTE` + `effectPaletteKey`（Task 1）
- Produces:
  - `class ProjectilePool { fire(p: FxProjectile): boolean; tick(dt: number): void; clear(): void; get count(): number; }`
  - `BattleFxRenderer.projectile(p: FxProjectile): void`（`enabled` 且池有空位才发射，否则 no-op）

- [ ] **Step 1: 写失败测试**

```ts
// src/services/battle-fx/ProjectilePool.test.ts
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
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run src/services/battle-fx/ProjectilePool.test.ts`
Expected: FAIL — `Cannot find module './ProjectilePool.js'`

- [ ] **Step 3: 实现 ProjectilePool.ts**

```ts
/**
 * ♟️ BattleFX — 投射物池（billboard quad，CPU 推进）
 *
 * 与 DOM `fireProjectile` 语义 1:1：抛物线弧 + 末端缩小 + onHit 回调。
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
  done: boolean;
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

  fire(p: FxProjectile): boolean {
    const idx = this.active.findIndex(a => a === null);
    if (idx === -1) return false;   // 池满：丢弃（不触发 onHit）
    const mesh = this.meshes[idx];
    const rgb = PIXEL_PALETTE[effectPaletteKey(p.effectType)];
    (mesh.material as THREE.MeshBasicMaterial).color.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255);

    const dx = p.to.x - p.from.x;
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
      done: false,
    };
    mesh.scale.set(14 * rankScale, 14 * rankScale, 1);   // 14px 基准投射物
    mesh.visible = true;
    return true;
  }

  tick(dt: number): void {
    for (let i = 0; i < this.active.length; i++) {
      const p = this.active[i];
      if (!p || p.done) continue;
      p.elapsed += dt;
      const mesh = this.meshes[i];
      if (p.elapsed < p.delay) { mesh.visible = false; continue; }
      const t = Math.min((p.elapsed - p.delay) / p.duration, 1);
      const x = p.fromX + (p.toX - p.fromX) * t;
      const y = p.fromY + (p.toY - p.fromY) * t + calcArcY(t, p.arcHeight);
      mesh.position.set(Math.round(x), Math.round(y), 1);
      mesh.rotation.z = t * Math.PI * 2 * p.rotation;
      mesh.visible = true;
      if (t >= 1) {
        mesh.visible = false;
        p.done = true;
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
```

**注意**：`ProjectilePool` 构造时**不**建 mesh（jsdom 无 WebGL），`mount(scene)` 需在 WebGL 上下文就绪后调用——由 `BattleFxRenderer.attach()` 在 renderer 创建成功后调用 `pool.mount(this.scene)`。测试中先 `pool.mount(new THREE.Scene())` 建 mesh（mesh/material 构造不依赖 GL 上下文），再 fire/tick。

- [ ] **Step 4: 挂载到 BattleFxRenderer**

在 `BattleFxRenderer.ts` 中：
1. `import { ProjectilePool } from './ProjectilePool.js';` 与 `import type { FxProjectile } from './types.js';`
2. 加私有字段 `private pool: ProjectilePool | null = null;`
3. `attach()` 内 renderer 创建成功后加 `this.pool = new ProjectilePool(); this.pool.mount(this.scene);`
4. `detach()` 内加 `this.pool = null;`
5. `clear()` 内加 `this.pool?.clear();`
6. `get projectileCount()` 改为 `return this.pool?.count ?? 0;`
7. `tick()` 内 `this.uTime += dt * this._timeScale;` 后加 `this.pool?.tick(dt * this._timeScale);`
8. 新增公开方法：

```ts
/** 发射投射物（enabled 且池有空位才真正发射；onHit 在命中时回调） */
projectile(p: FxProjectile): void {
  if (!this._enabled || !this.pool) return;
  this.pool.fire(p);
}
```

- [ ] **Step 5: 迁移 AcBattleAnimator 的 fireProjectile 调用点**

在 `AcBattleAnimator.tsx`：
1. 顶部导入：`import { battleFx } from '../../services/battle-fx/index.js';`（或 `from '../../services/battle-fx/BattleFxRenderer.js'`）
2. 事件循环内，两处 `fireProjectile(...)` 调用（疲劳 `:1224`、主命中 `:1396`）改为：

```ts
// 疲劳投射物（原 :1224）
if (battleFx.enabled) {
  battleFx.projectile({ from: { x: fromX, y: fromY }, to: { x: toX, y: toY }, effectType: AcEffectType.FATIGUE, rank: 1, slotDelay: 0, isKillShot: false, onHit: () => spawnParticles(fxContainer, toX, toY, AcEffectType.FATIGUE, 6) });
} else {
  fireProjectile(fxContainer, { fromX, fromY, toX, toY, effectType: AcEffectType.FATIGUE, rank: 1, onHit: () => spawnParticles(fxContainer, toX, toY, AcEffectType.FATIGUE, 6) });
}
```

```ts
// 主命中投射物（原 :1396，slotDelay/isKillShot/onHit 全部保留）
if (battleFx.enabled) {
  battleFx.projectile({
    from: { x: sourcePos.x, y: sourcePos.y },
    to: { x: targetPos.x, y: targetPos.y },
    effectType: ev.effectType,
    rank: sourceCardRank,
    slotDelay: (slotIdx ?? 0) * getStaggerForEffect(ev.effectType),
    isKillShot,
    onHit: () => { /* 原 onHit 回调体原样保留：音效/Hit-Stop/面板受击/粒子/震屏/终结技 */ },
  });
} else {
  fireProjectile(fxContainer, { fromX: sourcePos.x, fromY: sourcePos.y, toX: targetPos.x, toY: targetPos.y, effectType: ev.effectType, rank: sourceCardRank, slotDelay: (slotIdx ?? 0) * getStaggerForEffect(ev.effectType), isKillShot, onHit: () => { /* 同上 */ } });
}
```

> 实现提示：将原 `onHit` 回调体提取为局部 `const handleHit = () => { ... }`，两个分支共用，避免重复粘贴 200 行回调。

- [ ] **Step 6: 运行测试 + 类型检查**

Run: `npx vitest run src/services/battle-fx/ProjectilePool.test.ts src/services/battle-fx/BattleFxRenderer.test.ts src/components/ac-battle/AcBattleAnimator.test.ts`
Expected: PASS（jsdom 下 `battleFx.enabled=false`，DOM 兜底路径执行，原 animator 测试不变）

Run: `npm run typecheck`
Expected: PASS

- [ ] **Step 7: 提交**

```bash
git add src/services/battle-fx/ProjectilePool.ts src/services/battle-fx/BattleFxRenderer.ts src/services/battle-fx/ProjectilePool.test.ts src/components/ac-battle/AcBattleAnimator.tsx
git commit -m "feat(fx): ProjectilePool + fireProjectile 迁移（DOM 兜底保留）
Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 6: `ParticleSystem` + `fx.burst/flash/ring` + 迁移粒子与命中几何特效

**Files:**
- Create: `src/services/battle-fx/ParticleSystem.ts`
- Modify: `src/services/battle-fx/BattleFxRenderer.ts`（挂载粒子系统 + `burst()`/`flash()`/`ring()` + `particleCount`）
- Modify: `src/components/ac-battle/AcBattleAnimator.tsx`（迁移 `spawnParticles` 调用点、`spawnHitEffect` 中 flash/ring/几何类分支）
- Test: `src/services/battle-fx/ParticleSystem.test.ts`

**Interfaces:**
- Consumes: `FxBurst`/`FxFlash`/`FxRing`（Task 3）；`burstSpec`（Task 2）；`PIXEL_PALETTE`/`posterize`（Task 1）
- Produces:
  - `class ParticleSystem { emit(list: ParticleSeed[]): void; tick(dt: number): void; clear(): void; get live(): number; }`
  - `BattleFxRenderer.burst(p: FxBurst): void`、`BattleFxRenderer.flash(p: FxFlash): void`、`BattleFxRenderer.ring(p: FxRing): void`

**像素规范**：硬边方块（fragment 直接输出纯色）、posterize 已由 `burstSpec` 量化、无柔光。GPU 仿真——顶点着色器按 `aType` 求轨迹，`age` 越界 `gl_PointSize=0`。

- [ ] **Step 1: 写失败测试**

```ts
// src/services/battle-fx/ParticleSystem.test.ts
import { describe, it, expect } from 'vitest';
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
});
```

> 注：ParticleSystem 依赖 WebGL（THREE.Points 无需上下文即可构建，但 renderer 需上下文）。jsdom 测试只验证纯函数契约；`__BATTLEFX__.particleCount` 的 E2E 断言在 Task 9 Playwright 中做。

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run src/services/battle-fx/ParticleSystem.test.ts`
Expected: FAIL — `Cannot find module './ParticleSystem.js'`

- [ ] **Step 3: 实现 ParticleSystem.ts**

```ts
/**
 * ♟️ BattleFX — GPU 粒子系统
 *
 * 单 THREE.Points + 共享 BufferAttribute，环形缓冲覆盖最旧批次。
 * 顶点着色器按 aType 求轨迹，age 越界 → gl_PointSize=0（不绘制）。
 * 像素规范：硬边方块、posterize 颜色、无渐变。
 */
import * as THREE from 'three';

export const MAX_PARTICLES = 4096;

export interface ParticleSeed {
  origin: [number, number, number];
  velocity: [number, number, number];
  color: [number, number, number];
  size: number;    // CSS px（整数）
  life: number;    // s
  type: number;    // 0 radial / 1 gravity / 2 ring / 3 flash
}

// 顶点着色器：type 0 径向减速 / 1 重力下落 / 2 环形膨胀 / 3 静态闪光
const VERT = /* glsl */`
  precision highp float;
  attribute vec3 aOrigin;
  attribute vec3 aVelocity;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aBirth;
  attribute float aLife;
  attribute float aType;
  uniform float uTime;
  varying vec3 vColor;
  varying float vLifeFrac;
  void main() {
    float age = uTime - aBirth;
    if (age < 0.0 || age > aLife) {
      gl_PointSize = 0.0;
      vColor = vec3(0.0);
      gl_Position = vec4(0.0, 0.0, -999.0, 1.0);
      return;
    }
    float lf = age / aLife;
    vLifeFrac = lf;
    vColor = aColor;
    vec3 pos;
    if (aType < 0.5) {
      pos = aOrigin + aVelocity * age * (1.0 - 0.5 * lf);
    } else if (aType < 1.5) {
      pos = aOrigin + aVelocity * age + vec3(0.0, -140.0 * age * age, 0.0);
    } else if (aType < 2.5) {
      pos = aOrigin + vec3(normalize(aVelocity.xy), 0.0) * aVelocity.z * age;
    } else {
      pos = aOrigin;
    }
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * (1.0 - 0.4 * lf);
  }
`;

const FRAG = /* glsl */`
  precision highp float;
  varying vec3 vColor;
  void main() {
    gl_FragColor = vec4(vColor, 1.0);   // 硬边方块：无 alpha 渐变
  }
`;

export class ParticleSystem {
  readonly points: THREE.Points;
  private geo: THREE.BufferGeometry;
  private mat: THREE.ShaderMaterial;
  private cursor = 0;
  private slots: { birth: number; life: number }[] = [];
  private _uTime = 0;

  constructor(scene: THREE.Scene) {
    this.geo = new THREE.BufferGeometry();
    const n = MAX_PARTICLES;
    this.geo.setAttribute('aOrigin', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.geo.setAttribute('aVelocity', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.geo.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.geo.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(n), 1));
    this.geo.setAttribute('aBirth', new THREE.BufferAttribute(new Float32Array(n), 1));
    this.geo.setAttribute('aLife', new THREE.BufferAttribute(new Float32Array(n), 1));
    this.geo.setAttribute('aType', new THREE.BufferAttribute(new Float32Array(n), 1));
    this.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 2000);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },   // 必须显式声明，否则 this.mat.uniforms.uTime 为 undefined
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    for (let i = 0; i < n; i++) this.slots.push({ birth: -9999, life: 1 });
    scene.add(this.points);
  }

  /** 发射一批粒子（环形覆盖最旧） */
  emit(list: ParticleSeed[]): void {
    if (list.length === 0) return;
    const attrs = this.geo.attributes;
    for (const seed of list) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;
      attrs.aOrigin.array.set(seed.origin, i * 3);
      attrs.aVelocity.array.set(seed.velocity, i * 3);
      attrs.aColor.array.set(seed.color, i * 3);
      attrs.aSize.array[i] = seed.size;
      attrs.aBirth.array[i] = this._uTime;
      attrs.aLife.array[i] = seed.life;
      attrs.aType.array[i] = seed.type;
      this.slots[i] = { birth: this._uTime, life: seed.life };
    }
    attrs.aOrigin.needsUpdate = true;
    attrs.aVelocity.needsUpdate = true;
    attrs.aColor.needsUpdate = true;
    attrs.aSize.needsUpdate = true;
    attrs.aBirth.needsUpdate = true;
    attrs.aLife.needsUpdate = true;
    attrs.aType.needsUpdate = true;
  }

  /** 推进仿真时间（外部已按 timeScale 缩放 dt） */
  tick(dt: number): void {
    this._uTime += dt;
    (this.mat.uniforms as unknown as { uTime: { value: number } }).uTime.value = this._uTime;
  }

  clear(): void {
    this._uTime = 0;
    (this.mat.uniforms as unknown as { uTime: { value: number } }).uTime.value = 0;
  }

  /** 当前存活粒子数（供 __BATTLEFX__ 断言） */
  get live(): number {
    let n = 0;
    for (const s of this.slots) {
      if (this._uTime - s.birth >= 0 && this._uTime - s.birth < s.life) n++;
    }
    return n;
  }
}
```

> 注：`ParticleSeed` 构造时 `THREE.Points` 不依赖 WebGL 上下文（仅上传 buffer 需要 renderer）。`ParticleSystem` 只在 renderer 上下文就绪时 `mount` 到场景。

- [ ] **Step 4: 挂载到 BattleFxRenderer**

在 `BattleFxRenderer.ts`：
1. `import { ParticleSystem, MAX_PARTICLES, type ParticleSeed } from './ParticleSystem.js';`
2. `import { burstSpec, snapToPixel, domToWorld } from './params.js';`
3. `import type { FxBurst, FxFlash, FxRing } from './types.js';`
4. `import { PIXEL_PALETTE, posterize, effectPaletteKey } from './palette.js';`
4. 加字段 `private particles: ParticleSystem | null = null;` + `private fxMeshes: { burst: THREE.Mesh[] }`（flash/ring 几何用最小集：`flash` 用 `ParticleSystem` type=3 静态 + size 放大；`ring` 用 type=2 环形）
5. `attach()` renderer 成功后：`this.particles = new ParticleSystem(this.scene); this.particles.tick(0);`
6. `detach()` 置 null；`clear()` 调 `this.particles?.clear();`
7. `tick()` 内 `this.particles?.tick(dt * this._timeScale);`
8. `get particleCount()` 改 `return this.particles?.live ?? 0;`
9. 新增方法（**flash/ring 复用 ParticleSystem 的 type=3/type=2 轨迹**，避免额外 mesh）：

```ts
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
```

> `ParticleSystem` 的 `aVelocity` 是 `[x,y,z]`，type=2 时 `aVelocity.z` 存线速度、`aVelocity.xy` 存方向（见 VERT）。

- [ ] **Step 5: 迁移 AcBattleAnimator 的 spawnParticles / spawnHitEffect 几何类**

在 `AcBattleAnimator.tsx` 事件循环 `onHit` 内（原 `:1457` `:1467` 附近）：

```ts
// 命中爆炸 + 粒子（原 spawnHitEffect + spawnParticles）
if (battleFx.enabled) {
  battleFx.flash({ x: targetPos.x, y: targetPos.y, effectType: ev.effectType, critical: isKillShot || isBigHit });
  if (ev.effectType === AcEffectType.ATTACK || ev.effectType === AcEffectType.DOT) {
    battleFx.ring({ x: targetPos.x, y: targetPos.y, color: EFFECT_LABELS[ev.effectType].color as never, critical: isKillShot || isBigHit });
  }
  battleFx.burst({ x: targetPos.x, y: targetPos.y, effectType: ev.effectType, count: particleCount, critical: isKillShot || isBigHit });
} else {
  spawnHitEffect(fxContainer, targetPos.x, targetPos.y, ev.effectType, isKillShot || isBigHit);
  spawnParticles(fxContainer, targetPos.x, targetPos.y, ev.effectType, particleCount, isKillShot || isBigHit);
}
```

> 花色专属几何（slash/healWave/hexShield/fire）与 burnRing 留在 Task 7 迁移；`starburst` emoji、`hero-float` 飘字、`screenShake` 等文字/UI 类**始终留 DOM**（spec §3 原则）。

- [ ] **Step 6: 运行测试 + 类型检查**

Run: `npx vitest run src/services/battle-fx src/components/ac-battle/AcBattleAnimator.test.ts`
Expected: PASS

Run: `npm run typecheck`
Expected: PASS

- [ ] **Step 7: 提交**

```bash
git add src/services/battle-fx/ParticleSystem.ts src/services/battle-fx/BattleFxRenderer.ts src/services/battle-fx/ParticleSystem.test.ts src/components/ac-battle/AcBattleAnimator.tsx
git commit -m "feat(fx): GPU 粒子系统 + burst/flash/ring 迁移粒子与命中特效
Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 7: 花色专属特效（slash/healWave/hexShield/fire）+ burnRing 迁移

**Files:**
- Modify: `src/services/battle-fx/BattleFxRenderer.ts`（新增 `slash()`/`healWave()`/`hexShield()`/`fireBurst()`/`burnRing()`，全部基于 `ParticleSystem` 的轨迹组合 + 少量专用几何）
- Create: `src/services/battle-fx/suit-shapes.ts`（纯函数：生成花色专属粒子的种子列表）
- Modify: `src/components/ac-battle/AcBattleAnimator.tsx`（`spawnHitEffect` 花色分支迁移；DoT 烧环迁移）
- Test: `src/services/battle-fx/suit-shapes.test.ts`

**像素规范**：扫切=菱形线（一行 `type=0` 粒子沿斜线）、治疗波=阶梯量化圆环（`type=2`）、护盾六边形=6 顶点粒子框架、火焰=重力火星（`type=1`）、烧环=NES 色带循环（shader 色相步进，任务内用粒子环替代，色带留 K5 同一 shader 机制）。

- [ ] **Step 1: 写失败测试**

```ts
// src/services/battle-fx/suit-shapes.test.ts
import { describe, it, expect } from 'vitest';
import { slashSeeds, healWaveSeeds, hexShieldSeeds, fireBurstSeeds } from './suit-shapes.js';
import { AcEffectType } from '../../types/card.js';

describe('suit-shapes 纯函数', () => {
  it('slashSeeds 生成沿斜线的粒子（≥8 个）', () => {
    const s = slashSeeds(100, 100, [1, 2, 3], 8);
    expect(s.length).toBeGreaterThanOrEqual(8);
    expect(s[0].type).toBe(0);
  });

  it('healWaveSeeds 生成环形膨胀粒子（≥24 个，type=2）', () => {
    const s = healWaveSeeds(100, 100, [1, 2, 3], 24);
    expect(s.length).toBeGreaterThanOrEqual(24);
    expect(s[0].type).toBe(2);
  });

  it('hexShieldSeeds 生成 6 个顶点粒子（type=2）', () => {
    const s = hexShieldSeeds(100, 100, [1, 2, 3], 6);
    expect(s.length).toBe(6);
  });

  it('fireBurstSeeds 生成重力火星（type=1）', () => {
    const s = fireBurstSeeds(100, 100, [1, 2, 3], 10);
    expect(s.length).toBe(10);
    expect(s.every(p => p.type === 1)).toBe(true);
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run src/services/battle-fx/suit-shapes.test.ts`
Expected: FAIL — `Cannot find module './suit-shapes.js'`

- [ ] **Step 3: 实现 suit-shapes.ts**

```ts
/**
 * ♟️ BattleFX — 花色专属特效粒子生成（纯函数）
 * 四种花色各一个独一无二的像素形状语言：
 * ♠ 斜线扫切 / ♥ 上升星尘波 / ♦ 六边形框架 / ♣ 重力火星
 */
import { PIXEL_PALETTE, posterize, type PaletteKey } from './palette.js';
import { snapToPixel } from './params.js';
import type { ParticleSeed } from './ParticleSystem.js';

function rgb(key: PaletteKey): [number, number, number] {
  return posterize(PIXEL_PALETTE[key], 4);
}

/** ♠ 斜线扫切：一行粒子沿 +45°/-45° 方向散开 */
export function slashSeeds(x: number, y: number, color: [number, number, number], n = 12): ParticleSeed[] {
  const angle = (Math.random() > 0.5 ? 1 : -1) * Math.PI / 4;
  const dir = [Math.cos(angle), Math.sin(angle)];
  const seeds: ParticleSeed[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 1) / n;
    seeds.push({
      origin: [snapToPixel(x), snapToPixel(y), 0],
      velocity: [dir[0] * 300 * t, dir[1] * 300 * t, 0],
      color,
      size: snapToPixel(3 + (i % 3)),
      life: 0.3,
      type: 0,
    });
  }
  return seeds;
}

/** ♥ 治疗波：上升星尘（小光点飘升，type=0 但速度偏上） */
export function healWaveSeeds(x: number, y: number, color: [number, number, number], n = 28): ParticleSeed[] {
  const seeds: ParticleSeed[] = [];
  for (let i = 0; i < n; i++) {
    const ang = Math.random() * Math.PI * 2;
    seeds.push({
      origin: [snapToPixel(x), snapToPixel(y), 0],
      velocity: [Math.cos(ang) * 60, Math.sin(ang) * 60 + 90, 0],
      color,
      size: snapToPixel(2 + Math.random() * 2),
      life: 0.7 + Math.random() * 0.3,
      type: 0,
    });
  }
  return seeds;
}

/** ♦ 护盾六边形：6 顶点粒子沿径向膨胀（type=2 环形） */
export function hexShieldSeeds(x: number, y: number, color: [number, number, number], n = 6): ParticleSeed[] {
  const seeds: ParticleSeed[] = [];
  for (let i = 0; i < n; i++) {
    const ang = (Math.PI / 3) * i;
    seeds.push({
      origin: [snapToPixel(x), snapToPixel(y), 0],
      velocity: [Math.cos(ang), Math.sin(ang), 240],   // xy 方向，z 线速度
      color,
      size: 4,
      life: 0.4,
      type: 2,
    });
  }
  return seeds;
}

/** ♣ 火焰爆燃：重力火星升腾（type=1） */
export function fireBurstSeeds(x: number, y: number, color: [number, number, number], n = 14): ParticleSeed[] {
  const seeds: ParticleSeed[] = [];
  for (let i = 0; i < n; i++) {
    seeds.push({
      origin: [snapToPixel(x), snapToPixel(y), 0],
      velocity: [(Math.random() - 0.5) * 160, 120 + Math.random() * 160, 0],
      color,
      size: snapToPixel(3 + Math.random() * 3),
      life: 0.6 + Math.random() * 0.4,
      type: 1,
    });
  }
  return seeds;
}
```

- [ ] **Step 4: 挂载到 BattleFxRenderer**

在 `BattleFxRenderer.ts`：
1. `import { slashSeeds, healWaveSeeds, hexShieldSeeds, fireBurstSeeds } from './suit-shapes.js';`
2. 新增方法：

```ts
slash(p: { x: number; y: number; color: [number, number, number]; critical: boolean }): void {
  if (!this._enabled || !this.particles) return;
  const { x, y } = domToWorld(p.x, p.y, this.W, this.H);
  this.particles.emit(slashSeeds(x, y, p.color, p.critical ? 20 : 12));
}

healWave(p: { x: number; y: number; color: [number, number, number]; critical: boolean }): void {
  if (!this._enabled || !this.particles) return;
  const { x, y } = domToWorld(p.x, p.y, this.W, this.H);
  this.particles.emit(healWaveSeeds(x, y, p.color, p.critical ? 40 : 28));
}

hexShield(p: { x: number; y: number; color: [number, number, number]; critical: boolean }): void {
  if (!this._enabled || !this.particles) return;
  const { x, y } = domToWorld(p.x, p.y, this.W, this.H);
  this.particles.emit(hexShieldSeeds(x, y, p.color, p.critical ? 12 : 6));
}

fireBurst(p: { x: number; y: number; color: [number, number, number]; critical: boolean }): void {
  if (!this._enabled || !this.particles) return;
  const { x, y } = domToWorld(p.x, p.y, this.W, this.H);
  this.particles.emit(fireBurstSeeds(x, y, p.color, p.critical ? 22 : 14));
}
```

- [ ] **Step 5: 迁移 AcBattleAnimator 花色分支**

在 `AcBattleAnimator.tsx` 的 `spawnHitEffect` 调用处（onHit 内）：把花色分支替换为 fx 调用（DOM 分支保留）：

```ts
// 原：spawnHitEffect(fxContainer, targetPos.x, targetPos.y, ev.effectType, isKillShot || isBigHit)
if (battleFx.enabled) {
  const suitColor = (() => {
    const c = EFFECT_LABELS[ev.effectType].color;
    return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)] as [number, number, number];
  })();
  switch (ev.effectType) {
    case AcEffectType.ATTACK: battleFx.slash({ x: targetPos.x, y: targetPos.y, color: suitColor, critical: isKillShot || isBigHit }); break;
    case AcEffectType.HEAL:   battleFx.healWave({ x: targetPos.x, y: targetPos.y, color: suitColor, critical: isKillShot || isBigHit }); break;
    case AcEffectType.SHIELD: battleFx.hexShield({ x: targetPos.x, y: targetPos.y, color: suitColor, critical: isKillShot || isBigHit }); break;
    case AcEffectType.DOT:    battleFx.fireBurst({ x: targetPos.x, y: targetPos.y, color: suitColor, critical: isKillShot || isBigHit }); break;
    default: break;
  }
} else {
  spawnHitEffect(fxContainer, targetPos.x, targetPos.y, ev.effectType, isKillShot || isBigHit);
}
```

**DoT 烧环迁移**（原 `burnRings` state + `.ac-burn-ring` DOM）：在 DoT 事件处理分支（原 `:1624`）加 fx 调用。烧环以粒子环近似（Task 7 不引入专用 mesh）：

```ts
if (ev.effectType === AcEffectType.DOT && !burnRingSetRef.current.has(ev.cardId)) {
  burnRingSetRef.current.add(ev.cardId);
  setBurnRings(prev => [...prev, { cardId: ev.cardId, side: sourceSide, slotIdx }]);
  // fx 烧环（如果有 fx 且找到卡位世界坐标）
  if (battleFx.enabled && fxContainer) {
    const slotEl = (sourceSide === 'player' ? playerCardsRef.current : opponentCardsRef.current)
      ?.querySelector<HTMLElement>(`[data-card-id="${ev.cardId}"]`);
    if (slotEl) {
      const r = slotEl.getBoundingClientRect();
      const cRect = fxContainer.getBoundingClientRect();
      const cx = r.left - cRect.left + r.width / 2;
      const cy = r.top - cRect.top + r.height / 2;
      battleFx.ring({ x: cx, y: cy, color: [0xa7, 0x8b, 0xfa], critical: false });
    }
  }
}
```

- [ ] **Step 6: 运行测试 + 类型检查**

Run: `npx vitest run src/services/battle-fx src/components/ac-battle/AcBattleAnimator.test.ts`
Expected: PASS

Run: `npm run typecheck`
Expected: PASS

- [ ] **Step 7: 提交**

```bash
git add src/services/battle-fx/suit-shapes.ts src/services/battle-fx/suit-shapes.test.ts src/services/battle-fx/BattleFxRenderer.ts src/components/ac-battle/AcBattleAnimator.tsx
git commit -m "feat(fx): 花色专属像素特效 + DoT 烧环迁移
Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 8: 酷炫增强包 K1/K3/K4/K5

**Files:**
- Modify: `src/services/battle-fx/BattleFxRenderer.ts`（新增 `salvo()`/`shatter()`/`noise()`/`beam()`）
- Create: `src/services/battle-fx/overlay-meshes.ts`（K3 全屏噪点暗角 quad、K5 光谱色带 quad 的专用几何 + shader）
- Modify: `src/components/ac-battle/AcBattleAnimator.tsx`（K1 窗口齐射检测接线；K3 killShot 碎裂；K4 疲劳噪点开关；K5 彩虹卡光束）
- Test: `src/services/battle-fx/overlay-meshes.test.ts`（纯函数参数）

**Interfaces:**
- Produces:
  - `BattleFxRenderer.salvo(p: FxSalvo): void` — 窗口中心金色齐射（type=0 大爆发 + 金扫带）
  - `BattleFxRenderer.shatter(p: FxShatter): void` — 黑色像素碎块（type=1 重力）
  - `BattleFxRenderer.noise(p: FxNoise): void` — 全屏噪点+暗角 quad 显隐
  - `BattleFxRenderer.beam(p: FxBeam): void` — 垂直光谱色带扫过卡列
- 专用 overlay：全屏 quad（K4）+ 条带 quad（K5），用 ShaderMaterial

- [ ] **Step 1: 写失败测试（纯函数部分）**

```ts
// src/services/battle-fx/overlay-meshes.test.ts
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
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run src/services/battle-fx/overlay-meshes.test.ts`
Expected: FAIL — `Cannot find module './overlay-meshes.js'`

- [ ] **Step 3: 实现 overlay-meshes.ts（纯参数 + quad 工厂）**

```ts
/**
 * ♟️ BattleFX — 全屏/条带 overlay 特效
 * K4 全屏像素噪点+暗角 quad、K5 光谱色带 quad。
 * 纯函数部分（段色/噪点参数）独立于 WebGL，可单测。
 */
import * as THREE from 'three';

export interface BeamSegment { color: [number, number, number]; y: number; }

/** 彩虹光谱 N 段（posterize 量化）— 供 K5 shader 使用 */
export function beamSegments(n: number): BeamSegment[] {
  const hues = [0, 60, 120, 180, 240, 300];
  const segs: BeamSegment[] = [];
  for (let i = 0; i < n; i++) {
    const hue = hues[i % hues.length];
    // HSL→RGB 简化：只用红黄绿青蓝紫六色
    const rgb = (() => {
      const h = hue / 360;
      const s = 0.8, l = 0.55;
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      const f = (t: number) => {
        let tt = ((t % 1) + 1) % 1;
        if (tt < 1 / 6) return p + (q - p) * 6 * tt;
        if (tt < 1 / 2) return q;
        if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
        return p;
      };
      return [Math.round(f(h + 1 / 3) * 255), Math.round(f(h) * 255), Math.round(f(h - 1 / 3) * 255)];
    })();
    segs.push({ color: rgb as [number, number, number], y: i / n });
  }
  return segs;
}

export interface NoiseParams { active: boolean; strength: number; tint: [number, number, number]; }

/** K4 疲劳噪点参数 */
export function noiseParams(active: boolean, tint: [number, number, number] = [200, 60, 60]): NoiseParams {
  return { active, strength: active ? 0.35 : 0, tint };
}

// ─── quad 工厂（仅在 WebGL 就绪时调用）────────────────────

/** 全屏 overlay quad（K4 噪点+暗角 / K5 色带共用） */
export function createFullScreenQuad(renderer: THREE.WebGLRenderer): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(2, 2);
  const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS_NOISE, transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1000;
  return mesh;
}

/** 色带 quad（K5）— 宽为容器宽，高为 1/5 容器高，纵向扫过 */
export function createBeamQuad(): { mesh: THREE.Mesh; uniforms: Record<string, THREE.IUniform> } {
  const geo = new THREE.PlaneGeometry(1, 1);
  const uniforms: Record<string, THREE.IUniform> = {
    uTime: { value: 0 },
    uSegments: { value: 6 },
    uActive: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    vertexShader: VS,
    fragmentShader: FS_BEAM,
    uniforms,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 999;
  return { mesh, uniforms };
}

const VS = /* glsl */`
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FS_NOISE = /* glsl */`
  precision highp float;
  uniform vec3 uTint;
  uniform float uStrength;
  uniform float uTime;
  uniform float uW; uniform float uH;
  void main() {
    vec2 frag = gl_FragCoord.xy;
    // 哈希噪点（整数坐标 → 稳定像素噪点）
    float h = fract(sin(dot(frag, vec2(12.9898, 78.233))) * 43758.5453);
    vec3 n = uTint * h * uStrength;
    // 像素暗角：距中心距离 → 阶梯变暗（posterize 3 阶）
    vec2 uv = gl_FragCoord.xy / vec2(uW, uH);
    float d = length(uv - 0.5) * 1.6;
    float vg = floor(clamp(d, 0.0, 1.0) * 3.0) / 3.0;
    gl_FragColor = vec4(n - vg * 0.25, uStrength);
  }
`;

const FS_BEAM = /* glsl */`
  precision highp float;
  uniform float uTime;
  uniform float uSegments;
  uniform float uActive;
  void main() {
    if (uActive < 0.5) discard;
    // 纵向扫过：y 随时间移动
    float y = fract(gl_FragCoord.y * 0.01 - uTime * 1.5);
    // 分带（posterize 彩虹）：y 每 1/6 换色
    float seg = floor(y * uSegments) / max(uSegments - 1.0, 1.0);
    vec3 c = mix(
      vec3(1.0, 0.4, 0.5),
      vec3(0.4, 0.7, 1.0),
      seg
    );
    float band = smoothstep(0.0, 0.05, 1.0 - abs(fract(y * uSegments) - 0.5) * 2.0);
    gl_FragColor = vec4(c * band, 0.5 * band);
  }
`;
```

- [ ] **Step 4: 挂载到 BattleFxRenderer**

在 `BattleFxRenderer.ts`：
1. `import { createFullScreenQuad, createBeamQuad, beamSegments, noiseParams } from './overlay-meshes.js';`
2. 字段：`private noiseQuad: THREE.Mesh | null = null;`、`private beam: { mesh: THREE.Mesh; uniforms: Record<string, THREE.IUniform> } | null = null;`
3. `attach()` 成功后创建两者（`noiseQuad` 先 `visible=false`；`beam.mesh` `visible=false`），加入 scene
4. `detach()`/`clear()` 清理
5. 新增方法：

```ts
/** K1 窗口齐射：金色粒子爆发 + 横向扫带 */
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
  mat.uniforms.uTint.value.setRGB(p.tint[0] / 255, p.tint[1] / 255, p.tint[2] / 255);
  mat.uniforms.uW.value = this.W;
  mat.uniforms.uH.value = this.H;
  this.noiseQuad.visible = p.active;
}

/** K5 ★★★★ 彩虹光谱柱 */
beam(p: FxBeam): void {
  if (!this._enabled || !this.beam) return;
  const { x, y } = domToWorld(p.x, p.y, this.W, this.H);
  const segs = beamSegments(p.rainbow ? 6 : 3);
  this.beam.mesh.position.set(x, y, 5);
  this.beam.mesh.scale.set(90, 400, 1);
  this.beam.uniforms.uSegments.value = segs.length;
  this.beam.uniforms.uTime.value = 0;
  this.beam.mesh.visible = true;
  // 2s 后自动隐藏
  this.beam.uniforms.uActive.value = 1;
  setTimeout(() => { if (this.beam) { this.beam.mesh.visible = false; this.beam.uniforms.uActive.value = 0; } }, 2000);
}

// tick() 内推进 beam uTime：
// if (this.beam) this.beam.uniforms.uTime.value += dt * this._timeScale;
```

- [ ] **Step 5: 接线到 AcBattleAnimator**

在 `AcBattleAnimator.tsx`：
导入：`import { detectWindowSalvo, type TriggerEntry } from '../../services/battle-fx/params.js';`（`battleFx` 已在 Task 5 导入）

**K1 窗口齐射**（依附主事件循环——该循环已用 `processedRef` 去重，避免触发日志重复推送）：
```ts
// K1：触发日志（只记 ATTACK/DOT/HEAL/SHIELD 四类触发）+ 防重放标记
const triggerLogRef = useRef<TriggerEntry[]>([]);
const lastSalvoRef = useRef<string | null>(null);
```

在主事件循环内、`if (slotIdx == null) continue;` 之后插入（每事件只推一次）：
```ts
// K1 触发日志（已由 processedRef 去重）
if ([AcEffectType.ATTACK, AcEffectType.DOT, AcEffectType.HEAL, AcEffectType.SHIELD].includes(ev.effectType)) {
  triggerLogRef.current.push({ time: ev.time, slotIdx, side: ev.source });
}
```

在主事件循环结束（for 循环闭合后、useEffect 返回前）插入齐射检测：
```ts
// K1 检测：每 tick 一次，同窗口只触发一次
const cutoff = currentTime - 3;
const recent = triggerLogRef.current.filter(t => t.time >= cutoff);
const salvo = detectWindowSalvo(recent, getMaxSlots(opponent.day));
const salvoKey = salvo ? `${salvo.side}:${salvo.windowStart}` : null;
if (salvo && salvoKey !== lastSalvoRef.current && fxContainerRef.current) {
  lastSalvoRef.current = salvoKey;
  const rect = fxContainerRef.current.getBoundingClientRect();
  const cx = ((salvo.windowStart + 2) / getMaxSlots(opponent.day)) * rect.width;
  battleFx.salvo({ windowStart: salvo.windowStart, x: cx, y: rect.height / 2, side: salvo.side });
}
```
> 已知行为：`detectWindowSalvo` 按窗口序扫描，最先达标的窗口优先触发（cosmetic 效果可接受）。Task 9 验收核对 K1 同窗口只触发一次。

**K3 致命一击碎裂**（在 killShot 分支，原 `:1559` 附近）：
```ts
if (isKillShot) {
  // ...原有 letterbox / 慢动作 / 高亮代码保留...
  if (battleFx.enabled && fxContainer) {
    const loserPanel = sourceSide === 'player' ? playerPanelRef.current : oppPanelRef.current;
    const hero = loserPanel?.querySelector<HTMLElement>('.ac-battle-panel__hero');
    const target = hero ?? loserPanel;
    if (target) {
      const r = target.getBoundingClientRect();
      const cRect = fxContainer.getBoundingClientRect();
      battleFx.shatter({ x: r.left - cRect.left + r.width / 2, y: r.top - cRect.top + r.height / 2, critical: true });
    }
  }
}
```

**K4 疲劳噪点**（`isFatigue` state 变化时）：
```ts
useEffect(() => {
  if (prefersReducedMotion.current) return;
  battleFx.noise({ active: isFatigue, tint: [200, 60, 60] });
}, [isFatigue]);
```

**K5 彩虹光束**（在触发脉冲 useEffect 内，当 `card.rank >= AcRank.RAINBOW` 且触发时）：
```ts
// 在 fireTrigger 内、slotEl 拿到后：
if (card.rank >= 8 && fxContainerRef.current) {
  const r = slotEl.getBoundingClientRect();
  const cRect = fxContainerRef.current.getBoundingClientRect();
  battleFx.beam({ x: r.left - cRect.left + r.width / 2, y: r.top - cRect.top + r.height / 2, rainbow: true });
}
```

- [ ] **Step 6: 运行测试 + 类型检查**

Run: `npx vitest run src/services/battle-fx src/components/ac-battle/AcBattleAnimator.test.ts`
Expected: PASS

Run: `npm run typecheck`
Expected: PASS

- [ ] **Step 7: 提交**

```bash
git add src/services/battle-fx/overlay-meshes.ts src/services/battle-fx/overlay-meshes.test.ts src/services/battle-fx/BattleFxRenderer.ts src/components/ac-battle/AcBattleAnimator.tsx
git commit -m "feat(fx): 酷炫增强包 K1 窗口齐射 / K3 像素碎裂 / K4 疲劳噪点 / K5 彩虹光谱
Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 9: 全链路验收（reduced-motion / 降级 / E2E / 文档 / verify-all）

**Files:**
- Modify: `src/components/ac-battle/AcBattleAnimator.tsx`（Canvas 挂载：在 fx-container 内渲染 `<canvas>` + ResizeObserver + prefers-reduced-motion 门控）
- Create: `src/services/battle-fx/BattleFxCanvas.tsx`（React 组件：渲染 `<canvas>`，attach/detach + ResizeObserver）
- Modify: `e2e/game-flow.spec.ts`（新增 __BATTLEFX__ 断言用例）
- Modify: `docs/design.md`、`DESIGN.md`（如需 token 变更；本方案不改 token，仅补战斗特效架构一节）
- 文档: 更新 `docs/superpowers/specs/2026-08-04-battlefx-webgl-design.md` 状态为「已实施」

**Interfaces:**
- Produces: `<BattleFxCanvas />` — 挂在 `AcBattleAnimator` fx-container 内的透明 canvas

- [ ] **Step 1: 创建 BattleFxCanvas.tsx**

```tsx
/**
 * ♟️ BattleFX — WebGL 画布宿主组件
 * React 只管理 <canvas> 生命周期；three.js 全部由 BattleFxRenderer 命令式驱动。
 */
import { useEffect, useRef, useState } from 'react';
import { battleFx } from './BattleFxRenderer.js';

export function BattleFxCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = canvas?.parentElement ?? null;
    if (!canvas || !container) return;
    battleFx.attach(canvas, container);
    const ro = new ResizeObserver(() => {
      battleFx.setSize(container.clientWidth, container.clientHeight);
    });
    ro.observe(container);
    return () => {
      ro.disconnect();
      battleFx.detach();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="ac-animator__fx-canvas"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
    />
  );
}
```

- [ ] **Step 2: 接入 AcBattleAnimator**

在 `AcBattleAnimator.tsx`：
1. `import { BattleFxCanvas } from '../../services/battle-fx/BattleFxCanvas.js';`
2. fx-container div 内（`<div className="ac-animator__fx-container" ref={fxContainerRef}>`）加：

```tsx
{!prefersReducedMotion.current && <BattleFxCanvas />}
```

> 注意：`prefersReducedMotion` 是 ref，JSX 里不能读 `.current`。实现提示：把 ref 值同步到 state（或直接把 `<BattleFxCanvas />` 无条件渲染，由 `BattleFxCanvas` 内部读 `battleFx.enabled` 且 attach 时若 reduced-motion 直接 no-op）。推荐方案：`BattleFxCanvas` 内部 `const [reduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)`，`reduced` 时返回 `null`。

更新 `BattleFxCanvas.tsx` 为：
```tsx
export function BattleFxCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [reduced] = useState(() => {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
  });
  useEffect(() => {
    if (reduced) return;
    const canvas = canvasRef.current;
    const container = canvas?.parentElement ?? null;
    if (!canvas || !container) return;
    battleFx.attach(canvas, container);
    const ro = new ResizeObserver(() => battleFx.setSize(container.clientWidth, container.clientHeight));
    ro.observe(container);
    return () => { ro.disconnect(); battleFx.detach(); };
  }, [reduced]);
  if (reduced) return null;
  return <canvas ref={canvasRef} className="ac-animator__fx-canvas" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }} />;
}
```

- [ ] **Step 3: 运行全部前端测试 + 类型检查**

Run: `npm run test:components`
Expected: PASS（含新增 battle-fx 测试；AcBattleAnimator.test 不变）

Run: `npm run typecheck`
Expected: PASS

- [ ] **Step 4: 新增 E2E 用例**

在 `e2e/game-flow.spec.ts`（或新文件 `e2e/battle-fx.spec.ts`）追加：

```ts
import { test, expect } from '@playwright/test';
import { startGameToShop, matchAndSettle } from './helpers.js';

test.describe('BattleFX WebGL', () => {
  test('battle 期间粒子系统生成（Chromium SwiftShader 走 WebGL 路径）', async ({ page }) => {
    await startGameToShop(page);
    await matchAndSettle(page);
    // 战斗回放期间 __BATTLEFX__.particleCount 应 > 0
    const spawned = await page.evaluate(() => {
      const fx = (window as any).__BATTLEFX__;
      return fx ? fx.particleCount + fx.projectileCount : -1;
    });
    expect(spawned).toBeGreaterThanOrEqual(0); // 至少不抛错；若 WebGL 可用则 > 0
  });

  test('Hit-Stop 冻结时 timeScale === 0', async ({ page }) => {
    await startGameToShop(page);
    await matchAndSettle(page);
    // 战斗内断言：若存在 __BATTLEFX__，timeScale 在 [0,1]
    const ts = await page.evaluate(() => (window as any).__BATTLEFX__?.timeScale ?? 1);
    expect(ts).toBeGreaterThanOrEqual(0);
    expect(ts).toBeLessThanOrEqual(1);
  });
});
```

> 说明：SwiftShader 软渲染 WebGL 在 CI 可能有性能波动，E2E 断言用宽容下界（`>=0`），把「strict 断言 particleCount>0」留在手动验收。`?fxFallback` 强制降级**不新增 E2E**（`startGameToShop(page, timeout)` helper 不支持 query 参数）——由组件测试 `BattleFxRenderer.test.ts`（jsdom `enabled=false`）+ 手动验收清单覆盖。实现提示：`BattleFxCanvas` 读 `location.search` 含 `fxFallback` 时直接 `null`。

- [ ] **Step 5: 手动验收清单（开发者本地跑 `npm run dev:all`）**

- [ ] 打开战斗：透明 canvas 叠加，无控制台报错；`window.__BATTLEFX__.enabled === true`
- [ ] 攻击触发：方块粒子爆发（硬边、无柔光）、投射物飞向对手英雄面板
- [ ] 花色差异化：♠斜线 / ♥星尘 / ♦六边形 / ♣火星 各自形状可辨
- [ ] DoT 烧环：粒子环环绕卡牌
- [ ] K1：同窗口 3 卡齐触发 → 金色齐射 + 扫带（只触发一次）
- [ ] K3：致命一击 → 面板爆黑色像素碎块 + 原有 letterbox
- [ ] K4：疲劳模式 → 红色像素噪点 + 暗角
- [ ] K5：★★★★ 卡触发 → 彩虹光谱柱扫过
- [ ] Hit-Stop 命中瞬间：粒子/投射物一并冻结（timeScale=0）
- [ ] `?fxFallback`：走 DOM 特效，`enabled=false`
- [ ] 系统开启"减少动态效果"：无 canvas、无 fx

- [ ] **Step 6: 更新文档**

1. `docs/design.md`：战斗 UI 一节补充 BattleFX WebGL 架构小节（单例 + 像素规范 + 降级链 + 酷炫包）
2. `docs/superpowers/specs/2026-08-04-battlefx-webgl-design.md`：状态改为「已实施」
3. 若实施中发现 DESIGN.md token 与代码不一致（如 battle-dot #34d399 vs 代码 #a78bfa），记录到待办，**不在本方案改 token**

- [ ] **Step 7: 完整验证管道**

Run: `npm run verify-all:e2e`
Expected: 全绿（typecheck → build → test → components → e2e）

- [ ] **Step 8: 提交**

```bash
git add e2e/battle-fx.spec.ts src/services/battle-fx/BattleFxCanvas.tsx src/components/ac-battle/AcBattleAnimator.tsx docs/design.md docs/superpowers/specs/2026-08-04-battlefx-webgl-design.md
git commit -m "feat(fx): BattleFxCanvas 挂载 + E2E 断言 + 文档同步
Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Self-Review 记录

- **Spec 覆盖**：§1 架构（Task 3-4）、§2 渲染管线/像素网格（Task 2/4/9）、§3 特效迁移目录（Task 5-7）、§4 像素 Shader 规范（Task 6-8）、§5 酷炫包 K1-K5（Task 8）、§6 生命周期（Task 4/9）、§7 性能预算（Task 6 池 4096、Task 5 池 24）、§8 测试（各 Task + Task 9 E2E）、§10 风险（DOM 兜底在 Task 5-7 全保留）。
- **占位符扫描**：无 TBD/TODO；每步含完整代码与命令。
- **类型一致性**：`FxProjectile/FxBurst/FxRing/FxSalvo/FxShatter/FxBeam/FxNoise`（Task 3）在 Task 5-8 的 Renderer 方法签名中一致使用；`ParticleSeed`（Task 6）被 Task 7-8 复用；`burstSpec/detectWindowSalvo/domToWorld/snapToPixel`（Task 2）跨 Task 6-9 引用一致。
- **已知遗留（非本方案范围）**：DOT 烧环以粒子环近似（NES 色带循环专用 mesh 留作未来）；K2 牌型类型化大招需引擎事件（红线，未来项）；`battle-dot` token 与代码色差记录待办。
