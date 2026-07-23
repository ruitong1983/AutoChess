# AutoChess Design System

> Poker AutoChess — 扑克自走棋 Apple HIG 风格设计规范 · Casino Luxe 赌场奢华配色
> Based on Apple Human Interface Guidelines · visionOS Glass aesthetic · Dark Mode · Casino Luxe
>
> **Design Tokens:** `src/styles/global.scss` (CSS variables) · **Design Rules:** `.claude/rules/apple-hig-design.md`
> **Visual Preview:** Open `design-preview.html` in browser to see color palette and tokens.

## Table of Contents

1. [Colors](#1-colors)
2. [Typography](#2-typography)
3. [Spacing & Sizing](#3-spacing--sizing)
4. [Glass & Elevation](#4-glass--elevation)
5. [Animation](#5-animation)
6. [Borders & Radius](#6-borders--radius)
7. [Cards](#7-cards)
8. [Buttons](#8-buttons)
9. [Layout](#9-layout)
10. [Interactive States](#10-interactive-states)
11. [Visual Identity](#11-visual-identity--暗色赌场--扑克牌桌)
12. [SCSS Mixin System](#12-scss-mixin-system)
13. [ACSS Utility Classes](#13-acss-utility-classes)
14. [GSAP Animation System](#14-gsap-animation-system)
15. [Battle Color Semantics](#15-battle-color-semantics)

---

## 1. Colors

### 1.1 Background & Surface

| Token | Value | Usage |
|-------|-------|-------|
| `--color-bg` | `#0c0808` | Page background (warm black) |
| `--color-surface` | `#1a0e0e` | Deep wine surface panels |
| `--color-surface-alt` | `#120a0a` | Darker surface variant |

### 1.2 Brand & Accent

| Token | Value | Usage |
|-------|-------|-------|
| `--color-primary` | `#8b1a1a` | Deep crimson — primary actions, main accent |
| `--color-primary-hover` | `#c0392b` | Primary hover state |
| `--color-crimson` | `#8b1a1a` | Brand wine red (alias for primary) |
| `--color-crimson-hover` | `#c0392b` | Crimson hover |
| `--color-crimson-glow` | `rgba(139,26,26,0.35)` | Crimson glow for selection states |
| `--color-secondary` | `#2a1a1a` | Secondary surfaces |
| `--color-secondary-hover` | `#3a2020` | Secondary hover state |
| `--color-accent` | `#c8922a` | Dark gold — links, highlights |

### 1.3 Semantic Colors

| Token | Value | Source | Usage |
|-------|-------|--------|-------|
| `--color-success` | `#2e7d32` | Dark green | Success, HP healed |
| `--color-warning` | `#b8860a` | Dark gold-orange | Warnings, mid-HP |
| `--color-error` | `#9a2020` | Deep red | Errors, damage taken |
| `--color-gold` | `#c8922a` | — | General gold accent |
| `--color-gold-strong` | `#c8922a` | — | Strong dark gold |
| `--color-gold-light` | `#dbb042` | — | Bright gold (VS/stars/premium) |
| `--color-gold-glow` | `rgba(200,146,42,0.35)` | — | Gold glow effect |
| `--color-silver` | `#9a9a9a` | — | Silver rank, secondary |

### 1.4 Card Suit Colors

| Suit | Token | Value | Texture |
|------|-------|-------|---------|
| ♥ Heart | `--color-heart` | `#c41e3a` | Deep red velvet |
| ♦ Diamond | `--color-diamond` | `#c8760a` | Amber gold |
| ♠ Spade | `--color-spade` | `#1c1c2a` | Ebony wood |
| ♣ Club | `--color-club` | `#2a6e3a` | Dark green chip |

### 1.5 Casino-Specific Tokens

| Token | Value | Usage |
|-------|-------|-------|
| `--color-felt` | `#1a5c2a` | Green felt (board overlay) |
| `--color-felt-light` | `#2d7a3e` | Felt highlight |
| `--color-felt-glow` | `rgba(26,92,42,0.25)` | Felt glow |
| `--color-navy` | `#1a2a4a` | Info panel dark blue |
| `--color-navy-light` | `#2a4a7a` | Navy highlight |

### 1.6 Text

| Token | Value | Usage |
|-------|-------|-------|
| `--color-text` | `#e8e8e8` | Primary text (light grey) |
| `--color-text-dim` | `#8899aa` | Secondary text, hints, labels |

### 1.7 Star Rank Glow Effects

| Rank | CSS Class | Effect |
|------|-----------|--------|
| ★ Iron | `.glow-iron` | `0 0 6px rgba(150, 150, 150, 0.3)` |
| ★★ Silver | `.glow-silver` | `0 0 8px rgba(192, 192, 192, 0.5)` |
| ★★★ Gold | `.glow-gold` | `0 0 12px rgba(219, 176, 66, 0.6)` |
| ★★★★ Rainbow | `.glow-rainbow` | `0 0 16px rgba(255, 0, 255, 0.7), 0 0 24px rgba(0, 255, 255, 0.5)` |

---

## 2. Typography

### 2.1 Font Stack

```css
font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text',
  'Segoe UI', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', sans-serif;
```

- System-native font stack, Apple SF Pro preferred
- Chinese font support: PingFang SC / Microsoft YaHei / Noto Sans SC

### 2.2 Font Sizes (responsive via clamp)

| Token | CSS | @1920px | Usage |
|-------|-----|---------|-------|
| `--font-mini` | `clamp(11px, 0.6vw, 13px)` | ~12px | Labels, badges |
| `--font-small` | `clamp(12px, 0.7vw, 14px)` | ~13px | Hints, secondary text |
| `--font-body` | `clamp(14px, 0.9vw, 17px)` | ~17px | Body text |
| `--font-button` | `clamp(13px, 0.8vw, 16px)` | ~15px | Button text |
| `--font-md` | `clamp(15px, 1vw, 18px)` | ~19px | Medium emphasis |
| `--font-lg` | `clamp(18px, 1.3vw, 24px)` | ~25px | Section titles |
| `--font-xl` | `clamp(24px, 1.8vw, 36px)` | ~35px | Hero / big numbers |

### 2.3 Font Weights

| Weight | Usage |
|--------|-------|
| 400 | Body text |
| 500 | Button text, medium emphasis |
| 600 | Emphasized text, labels |
| 700 | Titles, HP numbers, gold highlights |

- Letter-spacing: `0.02em` for buttons and labels
- Text rendering: `-webkit-font-smoothing: antialiased` (macOS subpixel disabled for dark mode)

---

## 3. Spacing & Sizing

### 3.1 Card Dimensions

| Token | CSS | @1920px |
|-------|-----|---------|
| `--card-width` | `clamp(90px, 7.2vw, 155px)` | ~138px |
| `--card-height` | `calc(var(--card-width) * 1.4)` | ~193px |

### 3.2 Gap System

| Context | CSS | @1920px |
|---------|-----|---------|
| Card grid gap | `clamp(6px, 0.5vw, 12px)` | ~10px |
| Panel padding | `clamp(8px, 0.6vw, 14px)` | ~12px |
| Section spacing | `clamp(12px, 1vw, 20px)` | ~19px |

- All spacing uses `clamp()` for viewport responsiveness
- 1920×1080 is the primary target resolution

---

## 4. Glass & Elevation

### 4.1 Glass Morphism (visionOS style)

| Token | Value | Usage |
|-------|-------|-------|
| `--glass-bg` | `rgba(30, 12, 12, 0.68)` | Default panel background (warm tint) |
| `--glass-bg-alt` | `rgba(18, 10, 10, 0.6)` | Alternative panel (sidebars, darker) |
| `--glass-bg-hover` | `rgba(255, 255, 255, 0.06)` | Hover highlight |
| `--glass-border` | `rgba(255, 255, 255, 0.08)` | Panel borders |
| `--glass-border-hover` | `rgba(255, 255, 255, 0.15)` | Hover border |
| `--glass-blur` | `24px` | Standard backdrop blur |
| `--glass-blur-heavy` | `40px` | Modal/dialog blur |
| `--glass-blur-light` | `12px` | Subtle blur |

**Usage pattern:**
```css
.panel {
  background: var(--glass-bg);
  backdrop-filter: blur(var(--glass-blur));
  -webkit-backdrop-filter: blur(var(--glass-blur));
  border: 1px solid var(--glass-border);
}
```

### 4.2 Elevation System

| Token | Value | Usage |
|-------|-------|-------|
| `--elevation-0` | `none` | Flat elements |
| `--elevation-1` | `0 1px 3px rgba(0,0,0,0.3)` | Cards, subtle depth |
| `--elevation-2` | `0 4px 12px rgba(0,0,0,0.4)` | Hovered elements |
| `--elevation-3` | `0 8px 28px rgba(0,0,0,0.5)` | Dropdowns, toasts |
| `--elevation-4` | `0 16px 48px rgba(0,0,0,0.6)` | Modals, highest layer |

- Elevation follows Apple HIG Depth principle: higher elements cast deeper shadows

---

## 5. Animation

### 5.1 Spring Curves

| Token | Value | Usage |
|-------|-------|-------|
| `--spring` | `cubic-bezier(0.32, 0.72, 0, 1)` | Standard transitions |
| `--spring-slow` | `cubic-bezier(0.34, 0.78, 0, 1)` | Slower, more deliberate |
| `--spring-bounce` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | Bouncy, playful |

### 5.2 Keyframe Animations

| Name | Purpose | Duration |
|------|---------|----------|
| `springIn` | Element appear (scale 0.9→1.03→1) | `0.35s` |
| `fadeIn` | Simple opacity entry | `0.3s` |
| `slideUp` | Translate Y + opacity | `0.35s` |
| `pulse` | Subtle breathing opacity | `2s` infinite |

**Appear pattern:**
```css
animation: springIn 0.35s var(--spring);
```

### 5.3 Transition Patterns

- **Interactive elements:** `0.25s var(--spring)` (hover, active)
- **HP bars:** `0.6s var(--spring)` (smooth health changes)
- **Shield bars:** `0.15s linear` (real-time shield updates)

---

## 6. Borders & Radius

| Context | Radius | Notes |
|---------|--------|-------|
| Standard buttons | `10px` | Apple default |
| Large buttons | `14px` | `.ac-btn--lg` |
| Small buttons | `8px` | `.ac-btn--small` |
| Tiny buttons | `6px` | `.ac-btn--tiny` |
| Input fields | `10px` | Matches button radius |
| HP bars | `999px` | Pill shape |
| Badges | `4px` | Small info chips |
| Panels | inherited | Following glass border |

---

## 7. Cards

### 7.1 Playing Card PNG System

- Card images: `public/assets/images/cards/{number}_{suit}.png`
  - Number: 2–14 (11=J, 12=Q, 13=K, 14=A)
  - Suit: heart, diamond, spade, club
  - Example: `2_heart.png`, `14_spade.png`
- Card back: `card-back.png`, `card-back-sm.png` etc.
- Preloaded at game start via `asset-preloader.ts`
- Text fallback: auto-renders if PNG fails to load

### 7.2 Card Display Rules

| Element | Detail |
|---------|--------|
| Number | Large, top-left & bottom-right |
| Suit icon | Below number |
| Star rank | ★★★★ icons (gold for gold+ tier) |
| Glow | Per rank glow effect (see 1.6) |
| CD cooldown ring | Animated circular progress during battle |

---

## 8. Buttons

### 8.1 Button Tokens

```css
.ac-btn {
  padding: clamp(8px, 0.6vw, 14px) clamp(16px, 1.2vw, 28px);
  font-size: clamp(13px, 0.8vw, 16px);
  border-radius: 10px;
  font-weight: 500;
  letter-spacing: 0.02em;
  white-space: nowrap;
  user-select: none;
}
```

### 8.2 Button Variants

| Variant | Class | Background | Text |
|---------|-------|------------|------|
| Default | `.ac-btn` | `--color-secondary` (#2a1a1a) | White |
| Primary | `.ac-btn--primary` | `--color-primary` (#8b1a1a) | White |
| Small | `.ac-btn--small` | Same as base + 8px radius | — |
| Large | `.ac-btn--lg` | Same as base + 14px radius | Larger font |

### 8.3 Button States

| State | Transform | Shadow | Background |
|-------|-----------|--------|------------|
| Normal | — | none | base color |
| Hover | `translateY(-2px)` | `--elevation-2` | hover variant |
| Active | `scale(0.96)` | `--elevation-1` | base color |
| Disabled | none | none | 35% opacity |
| Primary hover | `translateY(-2px)` | `0 4px 16px rgba(139,26,26,0.3)` | `--color-primary-hover` |

---

## 9. Layout

### 9.1 Page Structure

```
┌─────────────┬──────────────────────────────────┐
│  Left Panel  │         Center Panel              │
│  340px fixed │        flex: 1                     │
│              │                                   │
│  Shop/       │   Board (9 card slots)            │
│  Warehouse   │   Hand preview / battle           │
│  Settlement  │                                   │
└─────────────┴──────────────────────────────────┘
```

- CSS Grid: `grid-template-columns: 340px 1fr` (two-column)
- Or: `grid-template-columns: 280px 1fr 300px` (three-column layout)

### 9.2 Card Grid (9 Slots)

```
          Position layout:
     [0]     [1]     [2]
     [3]     [4]     [5]
     [6]     [7]     [8]

  Fixed 9-slot array, null = empty position.
  CSS: flex row, center-aligned, gap responsive.
```

### 9.3 Battle Phase Layout (mirror)

```
     ┌─── Opponent cards (above VS) ───┐
     │ [card] [card] [card] ... [card]  │
     └──────────────────────────────────┘

              ⚔️ GOLDEN VS ⚔️

     ┌─── Player cards (below VS) ─────┐
     │ [card] [card] [card] ... [card]  │
     └──────────────────────────────────┘

  HP bars on outer sides (opponent top, player bottom).
  Mirror symmetry layout.
```

---

## 10. Interactive States

### 10.1 Focus

```css
:focus-visible {
  outline: 2px solid var(--color-gold-light, #dbb042);
  outline-offset: 2px;
}
```

- Gold outline for keyboard navigation (PC requirement)

### 10.2 Hover (PC primary)

- All interactive elements must have hover state
- Card hover: `scale(1.05)` + `--elevation-2`
- Panel hover: `--glass-border-hover` border, `--glass-bg-hover` background
- Button hover: `translateY(-2px)` + depth shadow

### 10.3 Active / Press

```css
transform: scale(0.96);
box-shadow: var(--elevation-1);
```

### 10.4 Drag & Drop

- HTML5 native drag-and-drop
- Drag-over targets: crimson outline `rgba(139, 26, 26, 0.3)` + crimson tint background
- Drag source: reduced opacity (0.5)

### 10.5 Scrollbar (Apple slim style)

```css
::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.1);
  border-radius: 3px;
}
```

---

## Appendix: CSS Variable Source Map

| File | Content |
|------|---------|
| `src/styles/global.scss` | Root CSS variables, global resets, animations |
| `src/styles/_mixins.scss` | Reusable SCSS mixins (glass, card-row, spring-transition, etc.) |
| `src/styles/_utilities.scss` | ACSS utility classes (.text-gold, .flex-center, .appear-spring, etc.) |
| `src/styles/game.scss` | Game layout, HP bars, battle phase |
| `src/styles/components/_buttons.scss` | Button system (`.ac-btn` variants) |
| `.claude/rules/apple-hig-design.md` | Enforceable design rules for AI |
| `docs/design.md` | Game design document (mechanics, economy) |

---

## 11. Visual Identity — 暗色赌场 · 扑克牌桌

### 11.1 Theme Concept

The game's visual identity blends **Apple HIG dark mode** with **casino luxury + board game warmth**:

| Element | Inspiration | Implementation |
|---------|------------|---------------|
| Background | Warm black `#0c0808` | `--color-bg` + checkerboard pattern overlay |
| Board | Green felt poker table | `rgba(26, 92, 42, 0.12)` gradient overlay on `.ac-hand-board` |
| Shop | Casino carpet | Subtle `rgba(139, 26, 26, 0.08)` radial gradient on left panel |
| VS | Neon casino sign | `--gradient-gold` text + glow |
| Titles | Gold foil | `--gradient-gold` text on `.ac-preview__best` |
| Scoreboard | Sports/casino score display | Tabular numbers, gold accents, compact rows |
| Cards | Standard poker deck | PNG assets, rank glow, image outline |

### 11.2 Golden Gradient

```css
--gradient-gold: linear-gradient(135deg, #dbb042 0%, #c8922a 50%, #dbb042 100%);
```

Used on: VS text, best hand preview, premium titles.

Usage pattern:
```css
.element {
  background: var(--gradient-gold);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  filter: drop-shadow(0 0 12px rgba(200, 146, 42, 0.4));
}
```

---

## 12. SCSS Mixin System

Located in `src/styles/_mixins.scss`. All 11 component SCSS files import via `@use '../../styles/mixins' as *;`.

| Mixin | Parameters | Effect | Used By |
|-------|-----------|--------|---------|
| `glass-panel($blur, $bg)` | blur (default `--glass-blur`), bg (default `--glass-bg`) | Full glass morphism statement | Header, sidebar, sections, cards |
| `card-row($gap)` | gap (default `clamp(6px, 0.5vw, 12px)`) | Horizontal flex card layout | Board grid, shop items, battlefield, battle animator |
| `empty-slot($border-color)` | border-color (default `rgba(255,255,255,0.08)`) | Dashed empty card placeholder | Board, shop, battlefield |
| `spring-transition($properties, $duration)` | properties list, duration (default `0.25s`) | Apple spring transition | All interactive elements |
| `appear-spring($duration)` | duration (default `0.35s`) | `springIn` animation | Panels, buttons, items |
| `drag-hover-glow` | — | Crimson outline + tint for drag targets | Board, warehouse, shop |
| `gold-accent` | — | Gold color + deep shadow | Type labels, titles |
| `tabular-numbers` | — | `font-variant-numeric: tabular-nums` | All dynamic numbers |
| `section-title` | — | Standard section heading | Shop title, section titles |
| `section-panel($radius)` | radius (default `--radius-section`) | Glass panel + title ready | Generic content blocks |

---

## 13. ACSS Utility Classes

Located in `src/styles/_utilities.scss`. Used directly in TSX `className` to reduce inline style repetition.

| Class | Effect |
|-------|--------|
| `.text-gold` | Gold text color |
| `.text-dim` | Dim/secondary text |
| `.text-tabular` | Tabular number rendering |
| `.text-balance` | Balanced text wrapping |
| `.flex-center` | `flex + center + center` |
| `.flex-between` | `flex + space-between` |
| `.gap-small / .gap-medium / .gap-large` | Standard gap sizes |
| `.appear-spring` | Spring entrance animation |
| `.font-body / .font-lg / .font-xl` | Font size mapping |
| `.truncate` | Ellipsis overflow |

---

## 14. GSAP Animation System

GSAP v3.15.0 is installed for choreographed battle animations.

### 14.1 Current Animations

| Animation | Trigger | Timeline |
|-----------|---------|----------|
| Card entrance stagger | Component mount | Opponent cards: `y: -60 → 0`, `stagger: 0.05s`; Player cards: `y: 60 → 0`, `stagger: 0.05s`; Both use `back.out(1.7)` easing |
| VS text entrance | Component mount | `scale: 0.5 → 1`, `delay: 0.3s` |

### 14.2 Usage Pattern

```typescript
import gsap from 'gsap';

// Stagger entrance
gsap.fromTo(elements,
  { y: 60, opacity: 0, scale: 0.85 },
  { y: 0, opacity: 1, scale: 1, duration: 0.5, stagger: 0.05, ease: 'back.out(1.7)' }
);

// Timeline for chained animations
const tl = gsap.timeline();
tl.to(cardEl, { scale: 1.2, duration: 0.15 })
  .to(cardEl, { scale: 1, duration: 0.3, ease: 'elastic.out(1, 0.3)' });
```

### 14.3 CSS Safety Net

```scss
// GSAP sets initial state via JS; CSS provides fallback
.ac-animator__slot {
  @media (prefers-reduced-motion: reduce) {
    opacity: 1 !important;
    transform: none !important;
  }
}
```

---

## 15. Battle Color Semantics

| Token | Hex | Usage |
|-------|-----|-------|
| `--color-battle-heal` | `#2e7d32` | Healing float text, HP bar green |
| `--color-battle-shield` | `#1a4a7a` | Shield float text, shield bar |
| `--color-battle-attack` | `#c41e3a` | Attack float text, damage effects |
| `--color-battle-dot` | `#b8860a` | DoT float text, burn effects |

These replace previously hardcoded hex values across 5 battle component files.

---

> **Generated for awesome-design-md compatibility**
> Based on Apple Human Interface Guidelines · AutoChess Poker Mode
> Last updated: 2026-07-23
