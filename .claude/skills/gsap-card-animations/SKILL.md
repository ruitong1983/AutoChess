---
name: gsap-card-animations
description: GSAP card animation patterns for AutoChess — entry, hover, battle, shop, merge, damage floating text. Use when implementing or modifying card animations, transitions, or visual effects.
---

# GSAP Card Animations — AutoChess

> GSAP v3 (`npm install gsap`) · Import: `import { gsap } from 'gsap'`
> Target 1920×1080, 60fps, Apple `var(--spring)` curve equivalent: `"power2.out"` or custom `cubic-bezier(0.32, 0.72, 0, 1)`

## Animation Patterns

### 1. Card Appear / Draw (商店→手牌)

```tsx
import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';

function CardSlot({ card, index }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current || !card) return;
    // Staggered entry: each card flies in with a slight delay
    gsap.fromTo(ref.current,
      { y: -40, opacity: 0, scale: 0.85, rotation: -5 },
      {
        y: 0, opacity: 1, scale: 1, rotation: 0,
        duration: 0.4,
        delay: index * 0.06,          // stagger by index
        ease: 'power2.out',
        clearProps: 'transform',       // let CSS hover take over
      }
    );
  }, [card, index]);

  return <div ref={ref}>{/* card content */}</div>;
}
```

### 2. Card Hover Lift (悬停上浮)

```tsx
function CardHoverEffect() {
  const onEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    gsap.to(e.currentTarget, {
      y: -12, scale: 1.08,
      boxShadow: '0 8px 28px rgba(0,0,0,0.5)',
      duration: 0.25, ease: 'power2.out',
    });
  };
  const onLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    gsap.to(e.currentTarget, {
      y: 0, scale: 1,
      boxShadow: 'var(--elevation-1)',
      duration: 0.2, ease: 'power2.out',
    });
  };
  return <div onPointerEnter={onEnter} onPointerLeave={onLeave} />;
}
```

### 3. Star Rank Glow Pulse (星级辉光呼吸)

```tsx
// Call once when card mounts or rank changes
function glowPulse(el: Element, rank: AcRank) {
  if (rank === 'RAINBOW') {
    gsap.to(el, {
      boxShadow: '0 0 20px rgba(255,0,255,0.8), 0 0 32px rgba(0,255,255,0.5)',
      duration: 1.5, yoyo: true, repeat: -1, ease: 'sine.inOut',
    });
  } else if (rank === 'GOLD') {
    gsap.to(el, {
      boxShadow: '0 0 16px rgba(255,215,0,0.7)',
      duration: 2, yoyo: true, repeat: -1, ease: 'sine.inOut',
    });
  }
}
```

### 4. Merge / Synthesis Flash (合成闪光)

```tsx
function mergeFlash(el: Element) {
  const tl = gsap.timeline();
  tl.to(el, { scale: 1.15, duration: 0.15, ease: 'power2.out' })
    .to(el, {
      scale: 1.3, opacity: 0,
      boxShadow: '0 0 40px rgba(255,215,0,0.9), 0 0 80px rgba(255,215,0,0.4)',
      duration: 0.3, ease: 'power1.in',
    })
    .set(el, { clearProps: 'all' })
    .fromTo(el, { scale: 0.8, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.25, ease: 'back.out(1.7)' });
}
```

### 5. Battle Damage Text (战斗飘字)

```tsx
function spawnFloatingText(parent: Element, text: string, type: 'heal' | 'damage' | 'shield') {
  const el = document.createElement('div');
  el.className = `ac-battle-float-text ac-battle-float-text--${type}`;
  el.textContent = text;
  parent.appendChild(el);

  gsap.fromTo(el,
    { y: 0, opacity: 1, scale: 0.5 },
    {
      y: -60, opacity: 0, scale: 1.2,
      duration: 1.0, ease: 'power2.out',
      onComplete: () => el.remove(),
    }
  );
}
```

### 6. Phase Transition (阶段过渡)

```tsx
function phaseTransition(container: Element, direction: 'shop-to-battle' | 'battle-to-shop') {
  const tl = gsap.timeline();
  tl.to(container, {
    opacity: 0, scale: 0.95,
    duration: 0.2, ease: 'power2.in',
  })
  .set(container, { clearProps: 'all' })
  .fromTo(container,
    { opacity: 0, y: direction === 'shop-to-battle' ? 20 : -20 },
    { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' }
  );
}
```

### 7. Card Array Shuffle (拖拽换位动画)

```tsx
function swapCards(el1: Element, el2: Element) {
  const rect1 = el1.getBoundingClientRect();
  const rect2 = el2.getBoundingClientRect();
  const dx1 = rect2.left - rect1.left;
  const dy1 = rect2.top - rect1.top;
  const dx2 = rect1.left - rect2.left;
  const dy2 = rect1.top - rect2.top;

  gsap.to([el1, el2], {
    x: (i) => i === 0 ? dx1 : dx2,
    y: (i) => i === 0 ? dy1 : dy2,
    duration: 0.3, ease: 'power2.out',
    clearProps: 'transform',
  });
}
```

### 8. CD Cooldown Ring Pulse (CD 圆环脉冲)

```tsx
function cdTriggerPulse(ringEl: Element) {
  const tl = gsap.timeline();
  tl.to(ringEl, {
    scale: 1.2, opacity: 0.7,
    duration: 0.15, ease: 'power2.out',
  })
  .to(ringEl, {
    scale: 1, opacity: 1,
    duration: 0.3, ease: 'bounce.out',
  });
}
```

## Performance Rules

| Rule | Detail |
|------|--------|
| **Cleanup** | Always `gsap.killTweensOf(el)` on unmount / useEffect return |
| **Batch** | Use timelines (`.timeline()`) for multi-step sequences |
| **GPU** | Animate `transform` and `opacity` only — avoid `left/top/width/height` |
| **Stagger** | Use `delay: index * N` pattern for list entries, not nested callbacks |
| **Reduced motion** | Wrap in `const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches` |

## GSAP + React Integration

```tsx
// useGSAP hook pattern
import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';

function useGsapAnimation(deps: any[], setup: (scope: Element) => gsap.core.Timeline | void) {
  const scopeRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const ctx = gsap.context(() => {
      if (scopeRef.current) setup(scopeRef.current);
    }, scopeRef);
    return () => ctx.revert();
  }, deps);
  return scopeRef;
}
// Usage: const ref = useGsapAnimation([card], (scope) => { gsap.from(...) });
```

## Reference

- Official: `https://gsap.com/docs/`
- Ease visualizer: `https://gsap.com/docs/v3/Eases`
- `power2.out` ≈ Apple `var(--spring)` curve
- `back.out(1.7)` = elastic spring entry
- `bounce.out` = bouncy settle
