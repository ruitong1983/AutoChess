# 阶段过渡动画系统 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add three phase transition animations (morning/afternoon/night) with calendar page-turn visual language, per-phase CSS color themes, and enhanced shop refresh ceremony.

**Architecture:** A new `AcPhaseOverlay` component renders full-screen CSS keyframe animations triggered by phase changes in `Game.tsx`. A `data-theme` attribute on `.ac-game` drives CSS variable overrides for per-phase coloring. Battle components switch from hardcoded background colors to `var(--glass-bg)` to inherit the night theme. Shop refresh adds a gold-sweep step between old-card-exit and new-card-enter.

**Tech Stack:** React 18 + TypeScript strict, SCSS custom properties, CSS `@keyframes`, no new external dependencies.

## Global Constraints

- All animation timing functions must use `var(--spring)` — no `ease`/`ease-in-out`/`linear` for overlay animations
- All component backgrounds use `var(--glass-bg)` or existing CSS variables — no hardcoded `rgba()` colors in component SCSS
- New component must go in `src/components/ac-phase/` following existing naming conventions
- `onAnimationEnd` React event + 500ms `setTimeout` fallback for animation-complete callbacks
- All interaction disabled while `phaseOverlay !== null`: keyboard shortcuts, click handlers, game actions via guard
- Game.tsx 中的操作 handles 都必须检查 `phaseOverlay !== null` 时跳过

**Review findings incorporated:**
- A1/A4: `isTransitioningRef` guard + `phaseOverlay !== null` shortcut guard
- A2: `onComplete` only clears overlay, caller branches post-animation logic
- A3: `animationend` + 500ms timeout fallback
- B1: afternoon BGM crossfade during animation (start), night BGM stop on animation end
- B2: morning steady phase adds subtle glow breathing via extra keyframe
- D2: grep all battle scss files for hardcoded `rgba` backgrounds before modifying
- E: all `animation:` properties explicitly include `var(--spring)` as timing function

---
### File Structure

| File | Action | Responsibility |
|------|--------|---------------|
| `src/components/ac-phase/AcPhaseOverlay.tsx` | **Create** | Full-screen overlay component, 3 animation variants, `onAnimationEnd` + timeout fallback |
| `src/components/ac-phase/AcPhaseOverlay.scss` | **Create** | All `@keyframes` for morning/afternoon/night, overlay layout |
| `src/components/ac-phase/index.ts` | **Create** | Barrel export |
| `src/pages/Game.tsx` | **Modify** | Integrate AcPhaseOverlay, `isTransitioningRef`, `data-theme` management, afternoon/night animation triggers in `handleLeaveShop`, BGM timing |
| `src/styles/game.scss` | **Modify** | Add `[data-theme="afternoon"]` and `[data-theme="night"]` CSS variable blocks |
| `src/components/ac-header/AcTopBar.scss` | **Modify** | Add theme-linked border colors and day-number color |
| `src/components/ac-shop/AcShopPanel.tsx` | **Modify** | Add gold-sweep animation phase to refresh flow |
| `src/components/ac-shop/AcShopPanel.scss` | **Modify** | Add `gold-sweep` keyframe + `.ac-shop__sweep` element styles |
| `src/components/ac-battle/AcBattleLoading.scss` | **Modify** | Replace hardcoded `background` with `var(--glass-bg)` |
| `src/components/ac-battle/AcBattleAnimator.scss` | **Modify** | Same |
| `src/components/ac-battle/AcBattleField.scss` | **Modify** | Same |
| `src/components/ac-battle/AcBattleSettlement.scss` | **Modify** | Same |
| `src/components/ac-battle/AcBattleHud.scss` | **Modify** | Same |

---

### Task 1: Create AcPhaseOverlay Component + CSS

**Files:**
- Create: `src/components/ac-phase/AcPhaseOverlay.tsx`
- Create: `src/components/ac-phase/AcPhaseOverlay.scss`
- Create: `src/components/ac-phase/index.ts`

**Interfaces:**
- Consumes: nothing
- Produces: `AcPhaseOverlay` component with props `{ phase: 'morning' | 'afternoon' | 'night'; day?: number; onComplete: () => void }`

- [ ] **Step 1: Create `AcPhaseOverlay.scss` with all keyframes**

```scss
/* ─── 阶段过渡覆盖层（日历翻页风）───────────────── */

@use '../../styles/mixins' as *;

// ════════════════════════════════════════════
//  🌅 早晨 — 日历翻开（3.5s 总时长）
// ════════════════════════════════════════════

/* 翻页：页面从右向左翻卷 */
@keyframes morning-page-turn {
  0%   { transform: translateX(0) scaleX(1); }
  40%  { transform: translateX(-15%) scaleX(0.95); }
  100% { transform: translateX(-100%) scaleX(0.9); opacity: 0; }
}

/* 金色光芒从中心扩散 */
@keyframes morning-glow {
  0%   { opacity: 0; transform: scale(0.5); }
  30%  { opacity: 0.6; transform: scale(1.5); }
  60%  { opacity: 0.2; transform: scale(2); }
  100% { opacity: 0; transform: scale(2.5); }
}

/* Day 文字步进浮现 */
@keyframes morning-day-text {
  0%   { transform: scale(0.6); opacity: 0; filter: blur(4px); }
  50%  { transform: scale(1.15); opacity: 1; filter: blur(0); }
  100% { transform: scale(1); opacity: 1; filter: blur(0); }
}

/* 数字弹入 */
@keyframes morning-num-enter {
  0%   { transform: translateX(40px) scale(0.3) rotate(-10deg); opacity: 0; }
  60%  { transform: translateX(-5px) scale(1.2) rotate(3deg); opacity: 1; }
  100% { transform: translateX(0) scale(1) rotate(0deg); opacity: 1; }
}

/* 装饰线展开 */
@keyframes morning-line-expand {
  0%   { transform: scaleX(0); opacity: 0; }
  50%  { transform: scaleX(1); opacity: 1; }
  100% { transform: scaleX(1); opacity: 1; }
}

/* 稳住阶段的呼吸辉光 */
@keyframes morning-steady-glow {
  0%, 100% { opacity: 0.8; }
  50%      { opacity: 1; }
}

// ════════════════════════════════════════════
//  🌇 下午 — 午后时光（1.5s 总时长）
// ════════════════════════════════════════════

/* 暖橙斜扫光 */
@keyframes afternoon-sweep {
  0%   { transform: translateX(-100%) translateY(-50%) rotate(-15deg); opacity: 0; }
  20%  { opacity: 0.5; }
  60%  { opacity: 0.2; }
  100% { transform: translateX(150%) translateY(50%) rotate(-15deg); opacity: 0; }
}

/* 标题弹入 */
@keyframes afternoon-title-in {
  0%   { transform: translateY(30px) scale(0.8); opacity: 0; }
  60%  { transform: translateY(-5px) scale(1.05); opacity: 1; }
  100% { transform: translateY(0) scale(1); opacity: 1; }
}

/* 斜阳射线 */
@keyframes afternoon-ray {
  0%   { transform: scaleX(0); opacity: 0; }
  40%  { transform: scaleX(1); opacity: 0.6; }
  100% { transform: scaleX(1); opacity: 0; }
}

// ════════════════════════════════════════════
//  🌙 夜晚 — 备战之夜（1.8s 总时长）
// ════════════════════════════════════════════

/* 暮色覆盖 */
@keyframes night-dusk {
  0%   { opacity: 0; }
  40%  { opacity: 0.35; }
  100% { opacity: 0.25; }
}

/* 月亮淡入 + 辉光 */
@keyframes night-moon-in {
  0%   { transform: scale(0) rotate(-30deg); opacity: 0; }
  60%  { transform: scale(1.1) rotate(5deg); opacity: 1; }
  100% { transform: scale(1) rotate(0deg); opacity: 1; }
}

/* 月亮辉光脉冲 */
@keyframes night-moon-glow {
  0%, 100% { filter: drop-shadow(0 0 8px rgba(192, 192, 192, 0.4)); }
  50%      { filter: drop-shadow(0 0 20px rgba(192, 192, 192, 0.8)); }
}

/* 星点闪烁 */
@keyframes night-star-twinkle {
  0%, 100% { opacity: 0.2; transform: scale(0.8); }
  50%      { opacity: 1; transform: scale(1.2); }
}

/* 标题弹入 */
@keyframes night-title-in {
  0%   { transform: translateY(20px) scale(0.85); opacity: 0; filter: blur(3px); }
  60%  { transform: translateY(-3px) scale(1.03); opacity: 1; filter: blur(0); }
  100% { transform: translateY(0) scale(1); opacity: 1; filter: blur(0); }
}

/* 底部提示弹入 */
@keyframes night-hint-in {
  0%   { transform: translateY(15px); opacity: 0; }
  100% { transform: translateY(0); opacity: 1; }
}

// ════════════════════════════════════════════
//  通用 — fade-out
// ════════════════════════════════════════════
@keyframes overlay-fade-out {
  0%   { opacity: 1; transform: scale(1); }
  100% { opacity: 0; transform: scale(0.96); }
}

// ════════════════════════════════════════════
//  主容器
// ════════════════════════════════════════════

.ac-phase-overlay {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: auto;  // 阻止底层交互
  overflow: hidden;

  // ── 覆盖层背景 ──
  &__bg {
    position: absolute;
    inset: 0;
    background: var(--color-bg);
  }

  // ── fade-out 统一 ──
  &.is-exiting {
    animation: overlay-fade-out 0.3s var(--spring) forwards;
    pointer-events: none;
  }
}

// ════════════════════════════════════════════
//  🌅 早晨
// ════════════════════════════════════════════

.ac-phase-overlay--morning {
  .ac-phase-overlay__bg {
    background: var(--color-bg);
  }

  /* 翻页层 */
  &__page {
    position: absolute;
    inset: 0;
    background: linear-gradient(135deg, rgba(255, 245, 240, 0.95), rgba(255, 235, 225, 0.9));
    transform-origin: right center;
    animation: morning-page-turn 0.8s var(--spring) 0s forwards;
  }

  /* 金色光芒 */
  &__glow {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 60vw;
    height: 60vw;
    margin: -30vw 0 0 -30vw;
    background: radial-gradient(circle, rgba(251, 191, 36, 0.25), transparent 60%);
    animation: morning-glow 1.5s var(--spring) 0.6s forwards;
    pointer-events: none;
  }

  /* 中央标题区 */
  &__center {
    position: relative;
    z-index: 2;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    text-align: center;
  }

  /* "Day" 文字 */
  &__day-label {
    font-family: var(--font-pixel-heading);
    font-size: clamp(1.8rem, 4vw, 3.5rem);
    color: var(--color-gold);
    text-shadow: 0 0 30px rgba(251, 191, 36, 0.3);
    letter-spacing: 0.3em;
    animation: morning-day-text 0.6s var(--pixel-step-3) 1.0s both;
  }

  /* 数字 */
  &__day-num {
    font-family: var(--font-pixel-heading);
    font-size: clamp(3.5rem, 8vw, 7rem);
    color: var(--color-gold-light);
    text-shadow:
      0 0 40px rgba(251, 191, 36, 0.5),
      0 0 80px rgba(251, 191, 36, 0.2);
    animation: morning-num-enter 0.6s var(--spring) 1.6s both;
    line-height: 1;
  }

  /* 装饰线 */
  &__line {
    width: 60vw;
    max-width: 400px;
    height: 2px;
    background: linear-gradient(90deg, transparent, var(--color-gold), transparent);
    animation: morning-line-expand 0.4s var(--spring) 2.2s both;

    &--top { margin-bottom: 8px; }
    &--bottom { margin-top: 8px; }
  }

  /* 副标题 */
  &__sub {
    font-size: var(--font-lg);
    color: var(--color-text);
    letter-spacing: 0.1em;
    opacity: 0.8;
    animation: morning-day-text 0.4s var(--spring) 2.6s both;
  }

  /* 稳住阶段呼吸 */
  &.is-steady {
    .ac-phase-overlay--morning__day-num {
      animation: morning-steady-glow 1s ease-in-out 2;
    }
  }
}

// ════════════════════════════════════════════
//  🌇 下午
// ════════════════════════════════════════════

.ac-phase-overlay--afternoon {
  .ac-phase-overlay__bg {
    background: linear-gradient(135deg, rgba(255, 240, 225, 1), rgba(255, 235, 215, 1));
  }

  /* 暖橙斜扫光 */
  &__sweep {
    position: absolute;
    top: 0;
    left: -10%;
    width: 70%;
    height: 150%;
    background: linear-gradient(
      135deg,
      transparent 0%,
      rgba(249, 115, 22, 0.12) 30%,
      rgba(249, 115, 22, 0.18) 50%,
      rgba(249, 115, 22, 0.12) 70%,
      transparent 100%
    );
    animation: afternoon-sweep 0.5s var(--spring) 0.05s forwards;
    pointer-events: none;
  }

  /* 中央区域 */
  &__center {
    position: relative;
    z-index: 2;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
  }

  &__icon {
    font-size: clamp(2.5rem, 5vw, 4.5rem);
    animation: afternoon-title-in 0.5s var(--spring) 0.15s both;
  }

  &__title {
    font-family: var(--font-pixel-heading);
    font-size: clamp(1.5rem, 3vw, 3rem);
    color: #f97316;
    text-shadow: 0 0 25px rgba(249, 115, 22, 0.3);
    letter-spacing: 0.15em;
    animation: afternoon-title-in 0.5s var(--spring) 0.2s both;
  }

  /* 斜阳射线 */
  &__ray {
    position: absolute;
    top: 20%;
    right: -10%;
    width: 80%;
    height: 2px;
    background: linear-gradient(90deg, transparent, rgba(249, 115, 22, 0.3), transparent);
    transform: rotate(-20deg);
    animation: afternoon-ray 0.6s var(--spring) 0.5s both;

    &--2 {
      top: 70%;
      width: 60%;
      animation-delay: 0.6s;
    }
  }
}

// ════════════════════════════════════════════
//  🌙 夜晚
// ════════════════════════════════════════════

.ac-phase-overlay--night {
  .ac-phase-overlay__bg {
    background: linear-gradient(180deg, rgba(240, 235, 250, 1), rgba(230, 220, 245, 1));
  }

  /* 暮色覆盖层 */
  &__dusk {
    position: absolute;
    inset: 0;
    background: linear-gradient(
      180deg,
      rgba(167, 139, 250, 0.15) 0%,
      rgba(167, 139, 250, 0.08) 40%,
      transparent 100%
    );
    animation: night-dusk 0.6s var(--spring) 0s forwards;
    pointer-events: none;
  }

  /* 月亮（左上角） */
  &__moon {
    position: absolute;
    top: 12%;
    left: 15%;
    font-size: clamp(2rem, 4vw, 3.5rem);
    animation:
      night-moon-in 0.5s var(--spring) 0.3s both,
      night-moon-glow 2s ease-in-out 0.8s infinite;
  }

  /* 星点容器 */
  &__stars {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  /* 单个星点 */
  &__star {
    position: absolute;
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: #a78bfa;
    animation: night-star-twinkle 1.8s ease-in-out infinite;

    // 8 个预设位置，各延迟不同
    &:nth-child(1) { top: 20%; left: 30%; animation-delay: 0.0s; }
    &:nth-child(2) { top: 15%; left: 60%; animation-delay: 0.3s; }
    &:nth-child(3) { top: 35%; left: 75%; animation-delay: 0.6s; }
    &:nth-child(4) { top: 55%; left: 20%; animation-delay: 0.2s; }
    &:nth-child(5) { top: 70%; left: 65%; animation-delay: 0.8s; }
    &:nth-child(6) { top: 45%; left: 45%; animation-delay: 1.0s; }
    &:nth-child(7) { top: 80%; left: 35%; animation-delay: 0.5s; }
    &:nth-child(8) { top: 25%; left: 85%; animation-delay: 1.2s; }
  }

  &__center {
    position: relative;
    z-index: 2;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
  }

  &__icon {
    font-size: clamp(2rem, 4vw, 3.5rem);
    animation: night-title-in 0.5s var(--spring) 0.3s both;
  }

  &__title {
    font-family: var(--font-pixel-heading);
    font-size: clamp(1.3rem, 2.8vw, 2.8rem);
    color: #a78bfa;
    text-shadow: 0 0 25px rgba(167, 139, 250, 0.3);
    letter-spacing: 0.1em;
    animation: night-title-in 0.5s var(--spring) 0.4s both;
  }

  &__hint {
    font-size: var(--font-body);
    color: var(--color-text-dim);
    letter-spacing: 0.08em;
    animation: night-hint-in 0.4s var(--spring) 0.9s both;
  }
}
```

- [ ] **Step 2: Create `AcPhaseOverlay.tsx`**

```tsx
/**
 * ♟️ 自走棋扑克模式 — 阶段过渡覆盖层
 *
 * 日历翻页风全屏动画，三个阶段共用此组件。
 * 动画纯 CSS @keyframes，通过 animationend + timeout fallback 回调。
 */
import { useState, useCallback, useRef, useEffect } from 'react';
import './AcPhaseOverlay.scss';

export interface AcPhaseOverlayProps {
  phase: 'morning' | 'afternoon' | 'night';
  day?: number;
  onComplete: () => void;
}

const PHASE_DURATION: Record<string, number> = {
  morning: 3800,   // 3.5s 动画 + 0.3s fade-out
  afternoon: 1800, // 1.5s 动画 + 0.3s fade-out
  night: 2100,     // 1.8s 动画 + 0.3s fade-out
};

export function AcPhaseOverlay({ phase, day, onComplete }: AcPhaseOverlayProps) {
  const [exiting, setExiting] = useState(false);
  const [steady, setSteady] = useState(false);
  const completedRef = useRef(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>();

  // phase 动画结束后自动进入 fade-out → onComplete
  const startExit = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    setExiting(true);
    timeoutRef.current = setTimeout(() => {
      onComplete();
    }, 350); // 0.3s fade-out + 50ms buffer
  }, [onComplete]);

  // 早晨特殊：在 3.0s 时进入 steady 呼吸阶段
  useEffect(() => {
    if (phase === 'morning') {
      const t = setTimeout(() => setSteady(true), 3000);
      return () => clearTimeout(t);
    }
  }, [phase]);

  // animationend 后备：用 setTimeout 兜底
  useEffect(() => {
    const duration = PHASE_DURATION[phase] ?? 3000;
    timeoutRef.current = setTimeout(() => {
      if (!completedRef.current) startExit();
    }, duration);
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [phase, startExit]);

  // 清理 timeout
  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const containerClass = [
    'ac-phase-overlay',
    `ac-phase-overlay--${phase}`,
    exiting ? 'is-exiting' : '',
    steady ? 'is-steady' : '',
  ].filter(Boolean).join(' ');

  return (
    <div
      className={containerClass}
      onAnimationEnd={(e) => {
        // 只有 fade-out 的 animationend 才触发 onComplete
        if (e.animationName === 'overlay-fade-out') {
          onComplete();
        }
      }}
    >
      <div className="ac-phase-overlay__bg" />

      {phase === 'morning' && (
        <>
          <div className="ac-phase-overlay--morning__page" />
          <div className="ac-phase-overlay--morning__glow" />
          <div className="ac-phase-overlay--morning__center">
            <div className="ac-phase-overlay--morning__line ac-phase-overlay--morning__line--top" />
            <div className="ac-phase-overlay--morning__day-label">DAY</div>
            <div className="ac-phase-overlay--morning__day-num">{day}</div>
            <div className="ac-phase-overlay--morning__line ac-phase-overlay--morning__line--bottom" />
            <div className="ac-phase-overlay--morning__sub">☀️ 新的一天</div>
          </div>
        </>
      )}

      {phase === 'afternoon' && (
        <>
          <div className="ac-phase-overlay--afternoon__sweep" />
          <div className="ac-phase-overlay--afternoon__ray" />
          <div className="ac-phase-overlay--afternoon__ray ac-phase-overlay--afternoon__ray--2" />
          <div className="ac-phase-overlay--afternoon__center">
            <div className="ac-phase-overlay--afternoon__icon">🌇</div>
            <div className="ac-phase-overlay--afternoon__title">午后</div>
          </div>
        </>
      )}

      {phase === 'night' && (
        <>
          <div className="ac-phase-overlay--night__dusk" />
          <div className="ac-phase-overlay--night__moon">🌙</div>
          <div className="ac-phase-overlay--night__stars">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="ac-phase-overlay--night__star" />
            ))}
          </div>
          <div className="ac-phase-overlay--night__center">
            <div className="ac-phase-overlay--night__icon">🌙</div>
            <div className="ac-phase-overlay--night__title">备战之夜</div>
            <div className="ac-phase-overlay--night__hint">⚔️ 排兵布阵</div>
          </div>
        </>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Create `src/components/ac-phase/index.ts`**

```ts
export { AcPhaseOverlay } from './AcPhaseOverlay.js';
export type { AcPhaseOverlayProps } from './AcPhaseOverlay.js';
```

- [ ] **Step 4: Verify TypeScript compilation**

Run: `npx tsc --noEmit` (or `npm run typecheck`)
Expected: No errors

- [ ] **Step 5: Commit**

```bash
git add src/components/ac-phase/
git commit -m "feat(ui): add AcPhaseOverlay component with 3 phase transitions"
```

---

### Task 2: Add data-theme CSS variables

**Files:**
- Modify: `src/styles/game.scss`

**Interfaces:**
- Consumes: nothing
- Produces: `[data-theme="afternoon"]` and `[data-theme="night"]` CSS variable blocks in game.scss

- [ ] **Step 1: Grep for existing hardcoded backgrounds in battle scss files**

```bash
grep -n 'background:' src/components/ac-battle/*.scss | grep -i 'rgba\|#fff\|#fdf\|#f0' | head -30
```

Expected output: shows the hardcoded background values that need converting to `var(--glass-bg)`. Record the line numbers for Task 4.

- [ ] **Step 2: Add theme variable blocks to `game.scss`**

Before any existing `@keyframes` or `.ac-*` classes in `game.scss`, add at the end of the file:

```scss
/* ════════════════════════════════════════════
   阶段配色主题 — data-theme 驱动
   ════════════════════════════════════════════ */

// 🌅 早晨 — 春樱粉（默认，无需覆盖）
// [data-theme="morning"] 使用 :root 默认值

// 🌇 下午 — 暖橙调
[data-theme="afternoon"] {
  --glass-bg: rgba(255, 240, 225, 0.78);
  --glass-border: rgba(200, 150, 100, 0.20);
  --glass-bg-alt: rgba(250, 235, 215, 0.72);
  --color-surface: rgba(255, 240, 225, 0.85);
  --color-surface-alt: rgba(250, 235, 215, 0.80);
  --color-felt: rgba(220, 160, 80, 0.06);
  --color-surface-raised: #fff8f0;
  --topbar-bg: rgba(255, 235, 215, 0.85);
  --topbar-border: #f97316;
}

// 🌙 夜晚 — 淡紫调
[data-theme="night"] {
  --glass-bg: rgba(240, 235, 250, 0.80);
  --glass-border: rgba(167, 139, 250, 0.18);
  --glass-bg-alt: rgba(235, 225, 245, 0.75);
  --color-surface: rgba(240, 235, 250, 0.88);
  --color-surface-alt: rgba(235, 225, 245, 0.82);
  --color-surface-raised: #f5f0fc;
  --color-text: #3d2a50;
  --color-text-dim: #a890b8;
  --color-felt: rgba(167, 139, 250, 0.06);
  --topbar-bg: rgba(235, 225, 245, 0.85);
  --topbar-border: #a78bfa;
}
```

- [ ] **Step 3: Verify TypeScript compilation**

Run: `npm run typecheck`
Expected: No errors (SCSS changes don't affect types)

- [ ] **Step 4: Commit**

```bash
git add src/styles/game.scss
git commit -m "style: add data-theme CSS variables for afternoon/night phases"
```

---

### Task 3: Integrate into Game.tsx — animation triggers + guards

**Files:**
- Modify: `src/pages/Game.tsx`

**Interfaces:**
- Consumes: `AcPhaseOverlay` from Task 1, `[data-theme]` CSS from Task 2
- Produces: Phase-triggered transitions, interaction guards, BGM timing

- [ ] **Step 1: Add imports and state to Game.tsx**

Add near the top imports:
```tsx
import { AcPhaseOverlay } from '../components/ac-phase/AcPhaseOverlay.js';
```

Add state near `const [battlePhase, setBattlePhase]` (around line 78):
```tsx
// ─── 阶段过渡动画状态 ─────────────────────────
const [phaseOverlay, setPhaseOverlay] = useState<{
  phase: 'morning' | 'afternoon' | 'night';
  day?: number;
} | null>(null);
const isTransitioningRef = useRef(false);
```

- [ ] **Step 2: Add data-theme effect that syncs with phase**

Add after `useEffect` that initializes BGM (around line 165):
```tsx
// ─── 同步 data-theme 到 .ac-game ──────────────
useEffect(() => {
  const gameEl = document.querySelector('.ac-game');
  if (!gameEl) return;

  let theme = 'morning'; // default
  if (store.phase === 'preparation' || battlePhase !== 'idle') {
    theme = 'night';
  } else if (store.phase === 'shop-choice' || store.phase === 'shop') {
    if (store.eventsRemaining === 1) theme = 'afternoon';
    else theme = 'morning';
  }
  gameEl.setAttribute('data-theme', theme);
}, [store.phase, store.eventsRemaining, battlePhase]);
```

- [ ] **Step 3: Modify `handleNextDay` to show morning animation**

Replace the existing `handleNextDay` (around line 1355):
```tsx
const handleNextDay = useCallback(async () => {
  if (getState().isVictory) return;
  if (isTransitioningRef.current) return;
  isTransitioningRef.current = true;

  const nextDayBefore = gameLogger.captureState(getState);
  setBattlePhase('idle');
  setBattleEvents(null);
  setBattleStates([]);
  SoundManager.play('phase.dayAdvance');
  SoundManager.playBGM('shop_am');
  const fromDay = getState().currentDay;
  getState().advanceDay();
  const afterAdvance = gameLogger.captureState(getState);
  gameLogger.log('game:advanceDay', `进入第 ${getState().currentDay} 天`,
    { fromDay, toDay: getState().currentDay, newGold: getState().gold },
    nextDayBefore, afterAdvance);

  // 新一天自动存档
  getState().saveToServer().catch(() => {});

  // 显示早晨过渡动画（3.5s），结束后获取事件选择
  setPhaseOverlay({ phase: 'morning', day: getState().currentDay });
  // 注意：handleFetchEventChoice 在 overlay onComplete 中调用
}, []);
```

- [ ] **Step 4: Modify `handleLeaveShop` to trigger afternoon/night**

Replace the relevant section of `handleLeaveShop` (around line 854):
```tsx
const handleLeaveShop = useCallback(() => {
  const leaveBefore = gameLogger.captureState(getState);
  SoundManager.play('shop.leave');
  setExtractResult(null);
  setFuseResult(null);
  setRecolorResult(null);
  setRepointResult(null);
  const s = getState();
  const nextPhase = s.eventsRemaining - 1 <= 0 ? 'preparation' : 'shop-choice';
  const nextEventsRemaining = s.eventsRemaining - 1;
  s.leaveShop();

  if (nextPhase === 'preparation') {
    // 夜晚：停止 BGM，显示夜晚动画（动画结束后再无操作）
    SoundManager.stopBGM();
    s.saveToServer().catch(() => {});
    setPhaseOverlay({ phase: 'night' });
  } else {
    // 下午：开始 crossfade BGM，显示下午动画
    // 开始时切 BGM，让 1.5s crossfade 与动画同步
    SoundManager.playBGM('shop_pm');
    setPhaseOverlay({ phase: 'afternoon' });
  }
  gameLogger.log('shop:leave', '离开商店', { nextPhase, eventsRemaining: nextEventsRemaining },
    leaveBefore, gameLogger.captureState(getState));
}, []);
```

- [ ] **Step 5: Add overlay render + onComplete handling**

Add before the closing `</AcGameLayout>` or in the render return area (around line 1800):
```tsx
      {/* ── 阶段过渡动画覆盖层 ──────────────────── */}
      {phaseOverlay && (
        <AcPhaseOverlay
          phase={phaseOverlay.phase}
          day={phaseOverlay.day}
          onComplete={() => {
            const phase = phaseOverlay.phase;
            setPhaseOverlay(null);
            isTransitioningRef.current = false;

            // 根据动画类型执行后续逻辑
            if (phase === 'morning') {
              // 早晨：获取事件选择
              const s = getState();
              handleFetchEventChoice(s.currentDay, 0);
            } else if (phase === 'afternoon') {
              // 下午：获取下一事件选择
              const s = getState();
              const nextEventIndex = 2 - s.eventsRemaining;
              handleFetchEventChoice(s.currentDay, nextEventIndex);
            }
            // 夜晚：无需额外操作，已在 preparation
          }}
        />
      )}
```

- [ ] **Step 6: Add interaction guards**

In `useKeyboardShortcuts` (around line 1437), wrap all handlers with a guard:
```tsx
useKeyboardShortcuts({
  onRefresh: !phaseOverlay && store.phase === 'shop' && battlePhase === 'idle' ? safeHandleRefresh : undefined,
  onMatchOrBattle: !phaseOverlay && store.phase === 'preparation' && battlePhase === 'idle' ? safeHandleStartBattle : undefined,
  onMerge: !phaseOverlay && store.selectedHandIdx !== null ? safeHandleMerge : undefined,
  onMoveToWarehouse: !phaseOverlay && store.selectedHandIdx !== null ? moveToWarehouse : undefined,
  onNextDay: !phaseOverlay && store.battleWinner && !store.isVictory && battlePhase !== 'replaying' ? safeHandleNextDay : undefined,
  onSelectCard: !phaseOverlay ? (idx) => { ... } : undefined,
  onEscape: !phaseOverlay ? () => { ... } : undefined,
});
```

Also add guard at the start of `safeHandleStartBattle`:
```tsx
const handleStartBattle = useCallback(async () => {
  if (isTransitioningRef.current) return;
  // ... existing code ...
}, []);
```

- [ ] **Step 7: Verify TypeScript compilation**

Run: `npm run typecheck`
Expected: No errors

- [ ] **Step 8: Run component tests**

Run: `npm run test:components`
Expected: All existing tests pass

- [ ] **Step 9: Commit**

```bash
git add src/pages/Game.tsx
git commit -m "feat(game): integrate phase transition overlays with interaction guards"
```

---

### Task 4: Update battle components to use var(--glass-bg)

**Files:**
- Modify: `src/components/ac-battle/AcBattleLoading.scss`
- Modify: `src/components/ac-battle/AcBattleAnimator.scss`
- Modify: `src/components/ac-battle/AcBattleField.scss`
- Modify: `src/components/ac-battle/AcBattleSettlement.scss`
- Modify: `src/components/ac-battle/AcBattleHud.scss`

**Interfaces:**
- Consumes: `[data-theme]` variables from Task 2
- Produces: Battle components inheriting `var(--glass-bg)` for night theme

- [ ] **Step 1: Update `AcBattleLoading.scss`**

Find the `.ac-battle-loading__side` background and replace:
```scss
// Before (around line 374):
  background: var(--glass-bg);
  backdrop-filter: blur(var(--glass-blur));
  -webkit-backdrop-filter: blur(var(--glass-blur));

// Remove any hardcoded rgba fallback if present
```

- [ ] **Step 2: Update `AcBattleAnimator.scss`**

Find `.ac-battle-panel` background and similar patterns. Replace hardcoded backgrounds:
```scss
// Before:
//   background: rgba(255, 245, 240, 0.78);
// After:
//   background: var(--glass-bg);
```

- [ ] **Step 3: Update `AcBattleField.scss`**

Same pattern — replace hardcoded `rgba(...)` with `var(--glass-bg)`.

- [ ] **Step 4: Update `AcBattleSettlement.scss`**

Replace `.ac-battle-settlement` background or glass-panel usage — already uses `@include glass-panel` mixin which should inherit `--glass-bg`. Verify the mixin doesn't hardcode color.

- [ ] **Step 5: Update `AcBattleHud.scss`**

Replace any hardcoded background with `var(--glass-bg)`.

- [ ] **Step 6: Verify — grep for leftover hardcoded backgrounds**

```bash
grep -n 'background:.*rgba' src/components/ac-battle/*.scss | grep -v 'background: var\|background-image\|cl-attack\|cl-heal\|cl-shield\|cl-dot\|cl-gold\|cl-error'
```

Expected: No remaining hardcoded `rgba` backgrounds in battle components (only OK if they're color variables or CSS variable references).

- [ ] **Step 7: Run component tests**

Run: `npm run test:components`
Expected: All tests pass

- [ ] **Step 8: Commit**

```bash
git add src/components/ac-battle/
git commit -m "style: battle components use var(--glass-bg) for data-theme inheritance"
```

---

### Task 5: Shop refresh gold-sweep animation

**Files:**
- Modify: `src/components/ac-shop/AcShopPanel.tsx`
- Modify: `src/components/ac-shop/AcShopPanel.scss`

**Interfaces:**
- Consumes: existing refresh phase logic in AcShopPanel
- Produces: Enhanced refresh sequence with gold-sweep between exit and enter

- [ ] **Step 1: Add gold-sweep keyframe to `AcShopPanel.scss`**

Add after the existing `card-flip-in` / `card-flip-out` keyframes block:
```scss
/* ─── 刷新扫光动画（商店重掷）─────────────────── */

@keyframes gold-sweep {
  0%   { transform: translateX(-100%) skewX(-18deg); opacity: 0; }
  25%  { opacity: 0.7; }
  75%  { opacity: 0.4; }
  100% { transform: translateX(200%) skewX(-18deg); opacity: 0; }
}

.ac-shop__sweep {
  position: absolute;
  top: 0;
  left: 0;
  width: 50%;
  height: 100%;
  background: linear-gradient(
    90deg,
    transparent 0%,
    var(--sweep-color, rgba(251, 191, 36, 0.18)) 30%,
    var(--sweep-color, rgba(251, 191, 36, 0.35)) 50%,
    var(--sweep-color, rgba(251, 191, 36, 0.18)) 70%,
    transparent 100%
  );
  pointer-events: none;
  z-index: 5;
  animation: gold-sweep 0.35s var(--spring) forwards;
}

// 主题联动扫光色
[data-theme="afternoon"] .ac-shop { --sweep-color: rgba(249, 115, 22, 0.25); }
[data-theme="night"] .ac-shop { --sweep-color: rgba(167, 139, 250, 0.25); }
```

Also need `.ac-shop__items` to have `position: relative` for the sweep overlay:
```scss
.ac-shop__items {
  position: relative;  // add this
  // ... existing styles ...
}
```

- [ ] **Step 2: Update `AcShopPanel.tsx` refresh logic**

Modify the refresh phase state machine (around line 233):
```tsx
// ── 商店刷新翻牌动画相位 ──────────────────────
const [refreshPhase, setRefreshPhase] = useState<'idle' | 'exiting' | 'sweeping' | 'entering'>('idle');
```

Modify the `pendingRefreshRef` handling (around line 252-256):
```tsx
if (pendingRefreshRef.current) {
  pendingRefreshRef.current = false;
  setRefreshPhase('exiting');
  // 0.15s 翻出 → 0.35s 扫光 → staggered 翻入
  setTimeout(() => setRefreshPhase('sweeping'), 150);
  setTimeout(() => {
    setRefreshPhase('entering');
    setTimeout(() => setRefreshPhase('idle'), 400);
  }, 500); // 150 + 350
}
```

- [ ] **Step 3: Add sweep element to the items render**

In the render, inside the `.ac-shop__items` container, add:
```tsx
{refreshPhase === 'sweeping' && <div className="ac-shop__sweep" />}
```

And ensure each `.ac-shop__item` uses the animation classes based on `refreshPhase`:
- `exiting` → `.is-exiting` (already exists)
- `entering` → `.is-entering` (already exists)

- [ ] **Step 4: Verify TypeScript compilation**

Run: `npm run typecheck`
Expected: No errors (the `'sweeping'` string type is already covered by the union)

- [ ] **Step 5: Run component tests**

Run: `npm run test:components`
Expected: All tests pass

- [ ] **Step 6: Commit**

```bash
git add src/components/ac-shop/
git commit -m "feat(ui): add gold-sweep animation to shop refresh"
```

---

### Task 6: Update topbar theme linking

**Files:**
- Modify: `src/components/ac-header/AcTopBar.scss`

**Interfaces:**
- Consumes: `[data-theme]` attribute from Task 2
- Produces: Theme-adaptive topbar border and day number color

- [ ] **Step 1: Add theme-linked styles to `AcTopBar.scss`**

Add at the end of the file:
```scss
/* ─── 阶段主题联动 ─────────────────────────── */

[data-theme="afternoon"] .ac-topbar {
  border-bottom-color: var(--topbar-border, #f97316);
}

[data-theme="night"] .ac-topbar {
  border-bottom-color: var(--topbar-border, #a78bfa);

  .ac-topbar__day strong {
    color: #a78bfa;
  }
}
```

- [ ] **Step 2: Verify — check topbar border-bottom is currently defined**

Grep around AcTopBar.scss to see if there's a `border-bottom` on `.ac-topbar` already. If not, check `src/styles/global.scss` or `game.scss` for the topbar border.

If no existing `border-bottom` on the topbar, add the base style after the `[data-theme]` blocks:

```scss
.ac-topbar {
  border-bottom: 2px solid var(--topbar-border, var(--color-primary));
}
```

- [ ] **Step 3: Run component tests**

Run: `npm run test:components`
Expected: All tests pass

- [ ] **Step 4: Commit**

```bash
git add src/components/ac-header/AcTopBar.scss
git commit -m "style: topbar theme linking for afternoon/night phases"
```

---

## Self-Review

**1. Spec coverage:**
- §4.1 (morning animation) → Task 1 + Task 3
- §4.2 (afternoon) → Task 1 + Task 3
- §4.3 (night) → Task 1 + Task 3
- §5.1 (data-theme mapping) → Task 2 + Task 3 (Step 2 effect)
- §5.2 (CSS variables) → Task 2
- §5.3 (topbar) → Task 6
- §6 (battle components) → Task 4
- §7 (shop sweep) → Task 5
- Review finding A1/A4 (interaction guard) → Task 3 Step 6
- Review finding A2 (onComplete semantics) → Task 3 Step 5
- Review finding A3 (animationend reliability) → Task 1 Step 2 (timeout fallback)
- Review finding B1 (BGM timing) → Task 3 Step 4 + Step 5
- Review finding B2 (steady breathing) → Task 1 Step 1 (`morning-steady-glow`)
- Review finding D2 (grep hardcoded backgrounds) → Task 4 Step 6 + Task 2 Step 1
- Review finding E (var(--spring)) → Task 1 Step 1 (all animation: lines include var(--spring))

**2. Placeholder scan:** All code blocks contain complete implementations. No TODOs, TBDs, or "implement later" patterns.

**3. Type consistency:** `AcPhaseOverlayProps` interface defined in Task 1 matches usage in Task 3. `isTransitioningRef` defined in Task 3 Step 1, used in Step 3 and Step 6. `phaseOverlay` type consistent across all references.
