# AutoChess Design System

> Poker AutoChess — 扑克自走棋 Apple HIG 风格设计规范 · Pixel Candy 可爱像素配色
> Based on Apple Human Interface Guidelines · visionOS Glass aesthetic · Dark Mode · Pixel Candy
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
11. [Visual Identity](#11-visual-identity--可爱像素--卡牌世界)
12. [SCSS Mixin System](#12-scss-mixin-system)
13. [ACSS Utility Classes](#13-acss-utility-classes)
14. [GSAP Animation System](#14-gsap-animation-system)
15. [Battle Color Semantics](#15-battle-color-semantics)
16. [Pixel Accents](#16-pixel-accents)

---

## 1. Colors

### 1.1 Background & Surface (🌸 Sakura Pink)

| Token | Value | Usage |
|-------|-------|-------|
| `--color-bg` | `#fdf0f5` | Page background (cherry blossom pink) |
| `--color-surface` | `rgba(255,245,240,0.85)` | Warm pink-white panels |
| `--color-surface-alt` | `rgba(245,235,235,0.80)` | Warmer variant |
| `--color-surface-raised` | `#fff8fa` | Near-white elevated elements |

### 1.2 Brand & Accent

| Token | Value | Usage |
|-------|-------|-------|
| `--color-primary` | `#ff7a8a` | 🎀 Coral pink — primary actions, main accent |
| `--color-primary-hover` | `#ff95a3` | Primary hover state |
| `--color-candy-pink` | `#ff7a8a` | Coral pink (alias for primary) |
| `--color-candy-pink-glow` | `rgba(255,122,138,0.25)` | Pink glow (lighter on light bg) |
| `--color-secondary` | `#d4a0f0` | 💜 Soft lavender (light bg adjusted) |
| `--color-secondary-hover` | `#e0b8f8` | Lavender hover state |
| `--color-accent` | `#fbbf24` | 🌟 Warm yellow — links, highlights |

### 1.3 Semantic Colors

| Token | Value | Source | Usage |
|-------|-------|--------|-------|
| `--color-success` | `#34d399` | Mint green | Success, HP healed |
| `--color-warning` | `#fbbf24` | Warm yellow | Warnings, mid-HP |
| `--color-error` | `#e86868` | Warm red | Errors, damage taken (adjusted for light bg) |
| `--color-gold` | `#fbbf24` | ⭐ Star yellow | General gold accent, stars |
| `--color-gold-light` | `#fcd34d` | — | Bright gold (VS/stars/premium) |
| `--color-gold-glow` | `rgba(251,191,36,0.35)` | — | Gold glow effect |
| `--color-silver` | `#c0c0c0` | — | Silver rank, secondary |

### 1.4 Card Suit Colors

| Suit | Token | Value | Texture |
|------|-------|-------|---------|
| ♥ Heart | `--color-heart` | `#ff7a8a` | Warm pink |
| ♦ Diamond | `--color-diamond` | `#fbbf24` | Bright yellow |
| ♠ Spade | `--color-spade` | `#818cf8` | Periwinkle blue |
| ♣ Club | `--color-club` | `#34d399` | Mint green |

### 1.5 Pixel Candy Tokens (🌸 Sakura Pink)

| Token | Value | Usage |
|-------|-------|-------|
| `--color-candy-pink` | `#ff7a8a` | Coral pink (primary alias) |
| `--color-candy-pink-hover` | `#ff95a3` | Pink hover |
| `--color-candy-pink-glow` | `rgba(255,122,138,0.25)` | Pink selection glow (lighter on light bg) |
| `--color-candy-purple` | `#d4a0f0` | Soft lavender (light bg adjusted) |
| `--color-candy-yellow` | `#fbbf24` | Warm yellow |
| `--color-candy-mint` | `#34d399` | Mint green |
| `--color-felt` | `rgba(200,100,100,0.08)` | Warm pink felt (board overlay) |
| `--color-felt-light` | `rgba(200,100,100,0.04)` | Felt highlight |
| `--color-felt-glow` | `rgba(200,100,100,0.15)` | Felt glow |

### 1.6 Text (🌸 Sakura Pink)

| Token | Value | Usage |
|-------|-------|-------|
| `--color-text` | `#4a3548` | Primary text (deep warm purple-gray) |
| `--color-text-dim` | `#b098a0` | Secondary text, hints, labels (warm gray) |

### 1.7 Star Rank Visual Differentiation

| Rank | Glow Effect | Border | Overlay | GSAP Effect |
|------|-------------|--------|---------|-------------|
| ★ Iron | `.glow-iron`: `0 0 6px rgba(150, 150, 150, 0.3)` | `outline: 1px solid rgba(150,150,150,0.3)` (inherited) | None | None |
| ★★ Silver | `.glow-silver`: `0 0 8px rgba(192, 192, 192, 0.5)` | `outline: 1px solid rgba(200,200,200,0.5)` + metallic top `linear-gradient` | `::before` 40% white gradient overlay | Light sweep 0.8s, repeatDelay 2s |
| ★★★ Gold | `.glow-gold`: `0 0 12px rgba(251, 191, 36, 0.6)` | `outline: 2px solid rgba(251,191,36,0.5)` + gold `box-shadow` + inset glow | `::after` radial gold gradient at bottom | 7 gold dust particles floating upward, 0.8-1.4s |
| ★★★★ Rainbow | `.glow-rainbow`: `0 0 16px rgba(255, 122, 138, 0.5), 0 0 24px rgba(192, 132, 252, 0.5)` | `conic-gradient` border via CSS mask, `@property --angle`, hue-rotate 3s | `::after` breathing radial glow, `animation: pulse 2s` | 14 colored particles + spectral scan line + glow pulse |

Design tokens:
- `--color-gold`: `#fbbf24` (gold border / particle color)
- `--color-silver`: `#c0c0c0` (silver border)
- `--angle`: CSS `@property` for rainbow hue rotation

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

### 2.3 Pixel Font Tokens (Pixel Candy)

| Token | Font | Usage |
|-------|------|-------|
| `--font-pixel-heading` | `'Press Start 2P', cursive, 'PingFang SC', sans-serif` | Titles, star ranks, hand types, settlement results |
| `--font-pixel-mono` | `'VT323', monospace` | HP numbers, gold amounts, stat values, timers |

**Usage rules:**
- `Press Start 2P` — **display only**: game result ("胜利！"/"败北"), 牌型名称, 星级显示, 结算大标题
- `VT323` — **数字专用**: HP/金币/统计数值/战斗时长
- 中文内容、按钮文字、面板标题、说明文字 **不应用像素字体**（保持 SF Pro / PingFang SC 保证可读性）
- 像素字体通过 Google Fonts CDN 加载，在 `index.html` 中 preconnect

**加载方式：**
```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Press+Start+2P&family=VT323&display=swap" rel="stylesheet" />
```

### 2.4 Font Weights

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

| Token | CSS | @1920px | Usage |
|-------|-----|---------|-------|
| `--gap-tiny` | `clamp(4px, 0.3vw, 8px)` | ~6px | Micro spacing, badge gaps |
| `--gap-small` | `clamp(6px, 0.5vw, 12px)` | ~10px | Card grid gap, tight rows |
| `--gap-medium` | `clamp(10px, 0.8vw, 16px)` | ~15px | Section spacing, panel gaps |
| `--gap-large` | `clamp(12px, 1vw, 20px)` | ~19px | Large section separators |
| Context | Resolution | @1920px |
|---------|-----------|---------|
| Card grid gap | `var(--gap-small)` | ~10px |
| Panel padding | `clamp(8px, 0.6vw, 14px)` | ~12px |
| Section spacing | `var(--gap-large)` | ~19px |

- All spacing uses `clamp()` for viewport responsiveness
- 1920×1080 is the primary target resolution

---

## 4. Glass & Elevation

### 4.1 Glass Morphism (🌸 Sakura Pink — visionOS style light)

| Token | Value | Usage |
|-------|-------|-------|
| `--glass-bg` | `rgba(255,245,240,0.78)` | Default panel (warm pink-white glass) |
| `--glass-bg-alt` | `rgba(245,235,230,0.72)` | Alternative panel (sidebars, warmer) |
| `--glass-bg-hover` | `rgba(255,122,138,0.06)` | Hover highlight |
| `--glass-border` | `rgba(180,100,120,0.15)` | Panel borders (warm pink-brown) |
| `--glass-border-hover` | `rgba(180,100,120,0.28)` | Hover border |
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

### 4.2 Elevation System (🌸 warm shadows)

| Token | Value | Usage |
|-------|-------|-------|
| `--elevation-0` | `none` | Flat elements |
| `--elevation-1` | `0 1px 3px rgba(120,60,60,0.08)` | Cards, subtle depth |
| `--elevation-2` | `0 4px 12px rgba(120,60,60,0.12)` | Hovered elements |
| `--elevation-3` | `0 8px 28px rgba(120,60,60,0.18)` | Dropdowns, toasts |
| `--elevation-4` | `0 16px 48px rgba(120,60,60,0.25)` | Modals, highest layer |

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

### 5.3 Pixel Step Animations (Pixel Candy)

| Token | Value | Usage |
|-------|-------|-------|
| `--pixel-step-2` | `steps(2, end)` | HP change tick, binary switch effects |
| `--pixel-step-3` | `steps(3, end)` | Star rank upgrade animation |
| `--pixel-step-4` | `steps(4, end)` | Shop card appear, settlement flash, gold pop |
| `--pixel-step-8` | `steps(8, end)` | Smoother retro transitions |

**Usage pattern:**
```css
.shop__item {
  animation: springIn 0.35s var(--pixel-step-4) both;
}
```

**原则：** 像素步进仅用于**游戏内数值反馈和装饰性动画**（翻牌、升级、弹数字）。面板出现、拖拽交互、战斗入场等核心交互保持 `var(--spring)` 弹簧曲线。

### 5.4 Transition Patterns

- **Interactive elements:** `0.25s var(--spring)` (hover, active)
- **HP bars:** `0.6s var(--spring)` (smooth health changes)
- **Shield bars:** `0.15s linear` (real-time shield updates)

---

## 6. Borders & Radius

### 6.1 Radius Token System

| Token | Value | Usage |
|-------|-------|-------|
| `--radius-section` | `12px` | Section containers |
| `--radius-panel` | `14px` | Large panels, modals |
| `--radius-card` | `clamp(6px, 0.5vw, 10px)` | Card slots |
| `--radius-pill` | `999px` | HP bars, badges |
| `--radius-btn` | `10px` | Standard buttons (Apple default) |
| `--radius-btn-lg` | `14px` | Large buttons `.ac-btn--lg` |
| `--radius-btn-sm` | `8px` | Small buttons `.ac-btn--small` |

### 6.2 Contextual Radius Map

| Context | Variable | Value | Notes |
|---------|----------|-------|-------|
| Standard buttons | `var(--radius-btn)` | `10px` | Apple default |
| Large buttons | `var(--radius-btn-lg)` | `14px` | `.ac-btn--lg` |
| Small buttons | `var(--radius-btn-sm)` | `8px` | `.ac-btn--small` |
| Tiny buttons | — | `6px` | `.ac-btn--tiny` |
| Input fields | `var(--radius-btn)` | `10px` | Matches button radius |
| HP bars | `var(--radius-pill)` | `999px` | Pill shape |
| Badges | — | `4px` | Small info chips |
| Panels | `var(--radius-panel)` | `14px` | Glass panel containers |
| Sections | `var(--radius-section)` | `12px` | Nested section blocks |
| Card slots | `var(--radius-card)` | clamp | Responsive card corners |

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
  outline: 2px solid var(--color-primary, #ff7a8a);
  outline-offset: 2px;
}
```

- Pink outline for keyboard navigation (PC requirement)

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
- Drag-over targets: pink outline `rgba(255, 122, 138, 0.3)` + pink tint background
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

## 11. Visual Identity — 可爱像素 · 卡牌世界

### 11.1 Theme Concept

The game's visual identity blends **Apple HIG light mode** with **sakura pink warmth + cute pixel-art charm**:

| Element | Inspiration | Implementation |
|---------|------------|---------------|
| Background | Cherry blossom pink `#fdf0f5` | `--color-bg` + subtle warm pink grid overlay |
| Board | Warm pink felt table | `rgba(200, 100, 100, 0.08)` overlay on `.ac-hand-board` |
| Shop | Candy shop window | Subtle `rgba(255, 122, 138, 0.06)` radial gradient |
| VS | Sparkle sign | `--gradient-primary` text + glow |
| Titles | Candy wrapper | `--gradient-primary` text on `.ac-preview__best` |
| Scoreboard | Game score display | Tabular numbers, pink accents, compact rows |
| Cards | Pixel cute bear deck | 33×43 pixel art (`cards_extracted/`), rank glow, pixelated rendering |

### 11.2 Primary Gradient

```css
--gradient-primary: linear-gradient(135deg, #ff7a8a 0%, #d4a0f0 100%);
```

Used on: VS text, best hand preview, premium titles.

Usage pattern:
```css
.element {
  background: var(--gradient-primary);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  filter: drop-shadow(0 0 12px rgba(255, 122, 138, 0.4));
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
| `--color-battle-heal` | `#34d399` | 💚 Healing float text, HP bar mint |
| `--color-battle-shield` | `#60a5fa` | 🔵 Shield float text, shield blue |
| `--color-battle-attack` | `#ff7a8a` | 🔴 Attack float text, damage pink (matches primary) |
| `--color-battle-dot` | `#a78bfa` | 🟣 DoT float text, poison purple |

Hardcoded SCSS equivalents in `AcBattleAnimator.scss` for rgba() interpolation.

---

> **Generated for awesome-design-md compatibility**
> Based on Apple Human Interface Guidelines · AutoChess Poker Mode · Pixel Candy
> Last updated: 2026-07-23

---

## 16. Pixel Accents

### 16.1 Design Principle

Pixel Candy 采用 **"Apple HIG 骨架 + 像素调味"** 策略。核心交互结构保持 visionOS 玻璃态和 Spring 弹簧曲线，仅在以下特定层面加入像素元素：

| 层面 | 策略 | 说明 |
|------|------|------|
| 🅰 字体 | **像素显示字体** | 游戏内大标题/结算用 Press Start 2P（仅≥18px）；数字/标签/小字用 VT323 |
| 🅱 动画 | **选择性步进** | 翻牌/升级/弹数字 4 帧步进；核心交互保持 Spring |
| 🅲 边框 | **像素边缘（规划中）** | 星级徽章阶梯式像素圆角，卡牌双层像素边框 |

### 16.2 像素调味适用范围

| 组件 | 像素字体 | 步进动画 | 备注 |
|------|---------|---------|------|
| AcTopBar HP/金币 | ✅ VT323 | — | 数字改为像素等宽 |
| AcHandPreview 牌型 | ✅ **VT323** | — | 小字号(11-14px)不用 Press Start 2P |
| AcCardSlot 星级 | ✅ **VT323** | ✅ steps(3) | 小字号(7-10px)用 VT323 |
| AcBattleSettlement 胜负 | ✅ **Press Start 2P** (≥22px) | ✅ steps(4) | 大标题保留 |
| AcBattleSettlement 统计 | ✅ VT323 | — | 数值列 |
| AcShopPanel 商品 | ✅ VT323 | ✅ steps(4) | 价格 + 翻牌出现 |
| 按钮/面板/菜单 | ❌ 系统字体 | ❌ Spring | 保持可读性 |
| 中文内容 | ❌ PingFang SC | — | 像素字体不覆盖中文 |

### 16.3 像素字体性能

- 通过 Google Fonts CDN 加载（`index.html` preconnect + preload）
- `font-display: swap` 保证文本在字体加载完成前可读
- 中文回退走系统字体栈（PingFang SC / Microsoft YaHei）
