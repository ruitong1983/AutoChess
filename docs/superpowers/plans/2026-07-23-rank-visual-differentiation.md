# 🌟 星级卡牌视觉区分度 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为 ★ 黑铁 → ★★★★ 彩虹四个星级增加 CSS 边框差异化 + GSAP 粒子系统视觉区分

**Architecture:** 新增 `RankParticleSystem` 单例服务封装所有 GSAP 动效逻辑；AcCardSlot 组件通过 `useEffect` 管理粒子生命周期；CSS 边框通过 `outline`/`box-shadow`/`border-image` + `@property` 实现，零新素材依赖。

**Tech Stack:** GSAP v3 (已安装), CSS `@property`, TypeScript strict

## Global Constraints

- 零新增图片/SVG 素材，全部使用 CSS + GSAP
- 保留现有 `glow-iron/silver/gold/rainbow` 类不变
- `prefers-reduced-motion: reduce` 时跳过 GSAP，仅保留 CSS 静态边框
- 全局活跃粒子 ≤ 120
- 遵守 Pixel Candy 主题色板：gold = `#fbbf24`, pink = `#ff7a8a`

---

### Task 1: 创建 RankParticleSystem 服务

**Files:**
- Create: `src/services/rank-particle-system.ts`

**Interfaces:**
- Consumes: `AcRank` enum from `src/types/card.js`
- Produces: `RankParticleSystem` class with `createParticles(el, rank)` / `destroyParticles(el)` methods

- [ ] **Step 1: Create the service file**

```typescript
/**
 * ♟️ 星级卡牌 GSAP 粒子系统
 *
 * 为不同星级卡牌创建对应的 GSAP 粒子动效：
 * - ★ 无
 * - ★★ light sweep 光晕缓扫
 * - ★★★ 金色微尘浮升
 * - ★★★★ 彩色粒子 + 光谱扫描 + 辉光脉动
 *
 * 单例，全局粒子数上限 120。
 */
import gsap from 'gsap';
import { AcRank } from '../types/card.js';

// ─── DOM 元素创建 ──────────────────────────────────────

function createParticleElement(color: string, size: number = 3): HTMLDivElement {
  const el = document.createElement('div');
  el.className = 'ac-rank-particle';
  el.style.setProperty('--color', color);
  el.style.setProperty('--size', `${size}px`);
  el.style.width = `var(--size, ${size}px)`;
  el.style.height = `var(--size, ${size}px)`;
  el.style.background = color;
  return el;
}

function createSweepElement(): HTMLDivElement {
  const el = document.createElement('div');
  el.className = 'ac-rank-sweep';
  return el;
}

function createScanElement(): HTMLDivElement {
  const el = document.createElement('div');
  el.className = 'ac-rank-scan';
  return el;
}

// ─── 颜色辅助 ──────────────────────────────────────────

function randomHSL(): string {
  return `hsl(${Math.random() * 360}, 80%, 65%)`;
}

const GOLD = '#fbbf24';

// ─── 主类 ──────────────────────────────────────────────

export class RankParticleSystem {
  private particleCount = 0;
  private readonly MAX_PARTICLES = 120;
  private reducedMotion = false;
  private activeTimelines = new WeakMap<HTMLElement, gsap.core.Timeline>();

  constructor() {
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /** 是否为指定星级创建粒子效果 */
  createParticles(cardEl: HTMLElement, rank: AcRank): void {
    if (this.reducedMotion || rank <= AcRank.IRON) return;

    // 先销毁已有
    this.destroyParticles(cardEl);

    let tl: gsap.core.Timeline | null = null;

    switch (rank) {
      case AcRank.SILVER:
        tl = this.createLightSweep(cardEl);
        break;
      case AcRank.GOLD:
        tl = this.createGoldParticles(cardEl);
        break;
      case AcRank.RAINBOW:
        tl = this.createRainbowParticles(cardEl);
        break;
    }

    if (tl) {
      this.activeTimelines.set(cardEl, tl);
    }
  }

  /** 销毁卡牌上的粒子 */
  destroyParticles(cardEl: HTMLElement): void {
    const tl = this.activeTimelines.get(cardEl);
    if (tl) {
      tl.kill();
      this.activeTimelines.delete(cardEl);
    }

    // 清理 DOM 粒子
    const particles = cardEl.querySelectorAll('.ac-rank-particle, .ac-rank-sweep, .ac-rank-scan');
    particles.forEach(p => p.remove());

    // 重新计数
    this.particleCount = Math.max(0, this.particleCount - particles.length);
  }

  /** 检查粒子池是否还有容量 */
  private canSpawn(count: number = 1): boolean {
    return this.particleCount + count <= this.MAX_PARTICLES;
  }

  // ── ★★ 光晕缓扫 ──────────────────────────────────────

  private createLightSweep(cardEl: HTMLElement): gsap.core.Timeline {
    const sweep = createSweepElement();
    cardEl.appendChild(sweep);
    this.particleCount++;

    const tl = gsap.timeline({ repeat: -1, repeatDelay: 2.0 });
    tl.set(sweep, { x: '-120%', opacity: 0 });
    tl.to(sweep, {
      x: '220%',
      opacity: [0, 0.4, 0.4, 0],
      duration: 0.8,
      ease: 'power2.inOut',
    });
    return tl;
  }

  // ── ★★★ 金色微尘 ─────────────────────────────────────

  private createGoldParticles(cardEl: HTMLElement): gsap.core.Timeline {
    const COUNT = 7;
    const tl = gsap.timeline({ repeat: -1 });
    const cardW = cardEl.offsetWidth || 100;

    for (let i = 0; i < COUNT; i++) {
      if (!this.canSpawn()) break;
      const p = createParticleElement(GOLD, 2 + Math.random() * 2);
      p.style.left = `${15 + Math.random() * 70}%`;
      p.style.bottom = '4px';
      cardEl.appendChild(p);
      this.particleCount++;

      const driftX = (Math.random() - 0.5) * 24; // ±12px
      const riseY = 30 + Math.random() * 20;     // 30-50px
      const duration = 0.8 + Math.random() * 0.6; // 0.8-1.4s

      tl.to(p, {
        x: driftX,
        y: -riseY,
        opacity: 0,
        scale: 0.3,
        duration,
        ease: 'power1.out',
        delay: Math.random() * 0.5,
      }, i * 0.12); // 交错 0.12s
    }

    return tl;
  }

  // ── ★★★★ 彩色粒子 + 光谱扫描 ─────────────────────────

  private createRainbowParticles(cardEl: HTMLElement): gsap.core.Timeline {
    const COUNT = 14;
    const tl = gsap.timeline({ repeat: -1 });

    // 彩色粒子
    for (let i = 0; i < COUNT; i++) {
      if (!this.canSpawn()) break;
      const p = createParticleElement(randomHSL(), 3 + Math.random() * 2);
      p.style.left = `${10 + Math.random() * 80}%`;
      p.style.bottom = '2px';
      cardEl.appendChild(p);
      this.particleCount++;

      const driftX = (Math.random() - 0.5) * 36; // ±18px
      const riseY = 35 + Math.random() * 25;
      const duration = 1.0 + Math.random() * 0.8;

      tl.to(p, {
        x: driftX,
        y: -riseY,
        opacity: 0,
        scale: 0.2,
        duration,
        ease: 'power1.out',
        delay: Math.random() * 0.6,
      }, i * 0.08);
    }

    // 光谱扫描线
    const scan = createScanElement();
    cardEl.appendChild(scan);
    this.particleCount++;

    tl.to(scan, {
      y: '110%',
      opacity: 0.15,
      duration: 1.5,
      ease: 'sine.inOut',
    }, 0);

    tl.to(scan, {
      opacity: 0,
      duration: 0.1,
    }, 1.5);

    // 辉光脉动（复用 rank-glow 样式）
    tl.to(cardEl, {
      boxShadow: '0 0 20px rgba(255,122,138,0.3), 0 0 40px rgba(192,132,252,0.2)',
      duration: 1.0,
      ease: 'sine.inOut',
      yoyo: true,
      repeat: 1,
    }, 0);

    return tl;
  }
}

/** 全局单例 */
export const rankParticleSystem = new RankParticleSystem();
```

- [ ] **Step 2: Verify file compiles with TypeScript**

```bash
npx tsc --noEmit src/services/rank-particle-system.ts
```

Expected: No type errors.

- [ ] **Step 3: Commit**

```bash
git add src/services/rank-particle-system.ts
git commit -m "feat(rank): add RankParticleSystem service with GSAP particle effects"
```

---

### Task 2: CSS 边框 + 粒子元素基础样式

**Files:**
- Modify: `src/components/ac-card/AcCardSlot.scss`

**Interfaces:**
- Consumes: CSS classes `.ac-card--rank-{iron/silver/gold/rainbow}` consumed by AcCardSlot
- Produces: Visual border + overlay styles per rank, `.ac-rank-particle`/`.ac-rank-sweep`/`.ac-rank-scan` element styles

- [ ] **Step 1: Add `@property --angle` and `@keyframes` at top of file**

Insert after the existing imports/usings:

```scss
/* ─── 星级边框专用 @property ──────────────────────── */
@property --angle {
  syntax: '<angle>';
  initial-value: 0deg;
  inherits: false;
}

/* ─── 星级光效关键帧 ───────────────────────────────── */
@keyframes rainbow-angle {
  to { --angle: 360deg; }
}

@keyframes rank-pulse {
  0%, 100% { opacity: 0.06; }
  50% { opacity: 0.15; }
}
```

- [ ] **Step 2: Add rank-specific border/overlay classes**

After the `.ac-card` block and before `.ac-card__image`:

```scss
/* ─── 星级边框 + 卡面光效 ──────────────────────────── */

// ★ 铁：保留原有 glow-iron，无需额外样式
// .ac-card--rank-iron 无需额外规则

// ★★ 银：双层银框 + 高光线
.ac-card--rank-silver {
  outline: 1px solid rgba(200, 200, 200, 0.5);
  outline-offset: -1px;
  box-shadow: 0 0 6px rgba(192, 192, 192, 0.4), 0 0 12px rgba(192, 192, 192, 0.1);

  &::before {
    content: '';
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 40%;
    background: linear-gradient(180deg,
      rgba(255, 255, 255, 0.12),
      transparent);
    pointer-events: none;
    border-radius: inherit;
    z-index: 2;
  }
}

// ★★★ 金：金色浮雕框 + 底部辉光层
.ac-card--rank-gold {
  outline: 2px solid rgba(251, 191, 36, 0.5);
  outline-offset: -1px;
  box-shadow:
    0 0 8px rgba(251, 191, 36, 0.4),
    inset 0 0 12px rgba(251, 191, 36, 0.06);

  &::after {
    content: '';
    position: absolute;
    inset: 0;
    background: radial-gradient(ellipse at 50% 85%,
      rgba(251, 191, 36, 0.08) 0%,
      transparent 70%);
    pointer-events: none;
    z-index: 2;
    border-radius: inherit;
  }
}

// ★★★★ 虹：彩虹渐变边框 + 色相流转 + 呼吸辉光
.ac-card--rank-rainbow {
  outline: 2px solid transparent;
  position: relative;
  box-shadow:
    0 0 12px rgba(255, 122, 138, 0.3),
    0 0 24px rgba(192, 132, 252, 0.15);

  // 彩虹渐变边框（通过 mask 实现）
  &::before {
    content: '';
    position: absolute;
    inset: -2px;
    border-radius: inherit;
    background: conic-gradient(
      from var(--angle, 0deg),
      #ff7a8a, #fbbf24, #34d399, #818cf8, #ff7a8a
    );
    z-index: -1;
    padding: 2px;
    mask:
      linear-gradient(#fff 0 0) content-box,
      linear-gradient(#fff 0 0);
    mask-composite: exclude;
    -webkit-mask-composite: xor;
    animation: rainbow-angle 3s linear infinite;
    pointer-events: none;
  }

  // 呼吸辉光
  &::after {
    content: '';
    position: absolute;
    inset: 0;
    background: radial-gradient(ellipse at 50% 50%,
      rgba(255, 122, 138, 0.06) 0%,
      rgba(192, 132, 252, 0.03) 40%,
      transparent 70%);
    animation: rank-pulse 2s ease-in-out infinite;
    pointer-events: none;
    z-index: 2;
    border-radius: inherit;
  }
}
```

- [ ] **Step 3: Add GSAP 粒子元素的基础样式**

After the rank classes, before `.ac-card__image`:

```scss
/* ─── GSAP 粒子/光效 DOM 元素样式 ─────────────────── */

.ac-rank-particle {
  position: absolute;
  width: var(--size, 3px);
  height: var(--size, 3px);
  border-radius: 50%;
  background: var(--color, #fbbf24);
  pointer-events: none;
  z-index: 5;
  will-change: transform, opacity;
  bottom: 0;
  left: 50%;
}

.ac-rank-sweep {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    110deg,
    transparent 0%,
    rgba(255, 255, 255, 0.05) 30%,
    rgba(255, 255, 255, 0.12) 45%,
    rgba(255, 255, 255, 0.05) 60%,
    transparent 100%
  );
  pointer-events: none;
  z-index: 4;
  border-radius: inherit;
  will-change: transform, opacity;
}

.ac-rank-scan {
  position: absolute;
  left: 0; right: 0;
  height: 3px;
  top: -3px;
  background: linear-gradient(
    90deg,
    transparent,
    #ff7a8a,
    #fbbf24,
    #34d399,
    #818cf8,
    transparent
  );
  pointer-events: none;
  z-index: 4;
  will-change: transform, opacity;
  box-shadow: 0 0 8px rgba(255, 122, 138, 0.3);
}
```

- [ ] **Step 4: Compile check SCSS**

```bash
npx tsc --noEmit && npm run typecheck
```

Expected: No errors.

- [ ] **Step 5: Commit**

```bash
git add src/components/ac-card/AcCardSlot.scss
git commit -m "feat(rank): add CSS border styles and particle element styles per star level"
```

---

### Task 3: 集成粒子系统到 AcCardSlot 组件

**Files:**
- Modify: `src/components/ac-card/AcCardSlot.tsx`

**Interfaces:**
- Consumes: `rankParticleSystem` from `src/services/rank-particle-system.js`
- Produces: AcCardSlot renders rank-specific borders and hosts GSAP particles

- [ ] **Step 1: Add import and ref + useEffect**

Add at top of `AcCardSlot.tsx` (after existing imports):

```typescript
import { rankParticleSystem } from '../../services/rank-particle-system.js';
```

Add `useRef` to the existing React import:

```typescript
import { useState, useCallback, useRef, useEffect } from 'react';
```

Add a ref variable inside the component function (after the `showImg` line at ~110):

```typescript
const cardRef = useRef<HTMLDivElement>(null);
```

Add the particle lifecycle effect (after all existing hooks):

```typescript
// ── 星级粒子效果 ─────────────────────────────────────
useEffect(() => {
  const el = cardRef.current;
  if (!el || !card) return;

  rankParticleSystem.createParticles(el, card.rank);
  return () => { rankParticleSystem.destroyParticles(el); };
}, [card?.rank]);
```

- [ ] **Step 2: Attach ref and update RANK_CLASS**

Find the `className` variable construction (~140-153) and:

a) Add `ref={cardRef}` to the root `<div>` (before `className`)
b) Extend `RANK_CLASS` to include the new visual classes:

```typescript
const RANK_CLASS: Record<AcRank, string> = {
  [AcRank.IRON]: 'glow-iron',
  [AcRank.SILVER]: 'glow-silver ac-card--rank-silver',
  [AcRank.GOLD]: 'glow-gold ac-card--rank-gold',
  [AcRank.RAINBOW]: 'glow-rainbow ac-card--rank-rainbow',
};
```

The root `<div>` should now look like:

```tsx
return (
  <div
    ref={cardRef}
    className={className}
    onClick={onClick}
    onContextMenu={handleContextMenu}
    onMouseEnter={handleMouseEnter}
    onMouseLeave={handleMouseLeave}
    draggable={!!onDragStart}
    onDragStart={onDragStart}
    onDragOver={onDragOver}
    onDrop={onDrop}
    data-index={dataIndex}
  >
```

- [ ] **Step 3: TypeScript compile check**

```bash
npx tsx --test src/server/*.test.ts 2>/dev/null; npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 4: Commit**

```bash
git add src/components/ac-card/AcCardSlot.tsx
git commit -m "feat(rank): integrate RankParticleSystem into AcCardSlot with ref + useEffect"
```

---

### Task 4: 更新 DESIGN.md 设计 Token 文档

**Files:**
- Modify: `DESIGN.md` (project root)

- [ ] **Step 1: Update §1.7 Star Rank Glow Effects**

Find the existing rank glow table (around line 97-102) and append the new visual spec:

```markdown
### 1.7 Star Rank Visual Differentiation

| Rank | Border | Overlay | GSAP Effect |
|------|--------|---------|-------------|
| ★ Iron | `outline: 1px solid rgba(150,150,150,0.3)` | None | None |
| ★★ Silver | `outline: 1px solid rgba(200,200,200,0.5)` + `box-shadow` | `::before` metallic highlight (top 40%) | Light sweep, 0.8s cycles, 2s repeat delay |
| ★★★ Gold | `outline: 2px solid rgba(251,191,36,0.5)` + gold box-shadow | `::after` radial gold glow at bottom | 6-8 gold dust particles floating upward, 0.8-1.4s |
| ★★★★ Rainbow | `border-image: conic-gradient(...)` + hue rotation 3s | `::after` breathing radial glow, `animation: pulse 2s` | 12-16 colored particles + spectral scan line + glow pulse |
```

- [ ] **Step 2: Commit**

```bash
git add DESIGN.md
git commit -m "docs(rank): update DESIGN.md with star level visual differentiation spec"
```

---

### Self-Review Checklist

- ✅ Spec coverage: §2 每级视觉规范 → Task 1 (particle logic) + Task 2 (CSS border) + Task 3 (component integration)
- ✅ Spec coverage: §3 技术架构 → Task 1 (RankParticleSystem service structure matches)
- ✅ Spec coverage: §4 粒子生命周期 → Task 3 useEffect mount/unmount
- ✅ Spec coverage: §5 CSS 边框 → Task 2 CSS classes
- ✅ Spec coverage: §7 AcCardSlot 修改 → Task 3
- ✅ No placeholders — all code blocks have complete implementation code
- ✅ Type consistency — `rankParticleSystem.createParticles(el, rank)` is used identically in Task 1 (definition) and Task 3 (call site)
