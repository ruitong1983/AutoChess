---
name: make-interfaces-feel-better
description: Design engineering principles for making interfaces feel polished. **AutoChess 定制版** — 内置项目设计系统 token 约束，所有建议自动对齐可爱像素风 + Apple HIG 风格。Use when building UI components, reviewing frontend code, implementing animations, hover states, shadows, borders, typography, micro-interactions, enter/exit animations, or any visual detail work. Triggers on: UI polish, design details, "make it feel better", "feels off", stagger animations, border radius, optical alignment, font smoothing, tabular numbers, image outlines, box shadows. 中文触发：UI优化、界面细节、视觉打磨、感受更好、看起来不对、圆角、阴影、动画、点击手感、字体、布局、间距、交互细节、微交互动效、视觉对齐。
---

# Details that make interfaces feel better

Great interfaces rarely come from a single thing. It's usually a collection of small details that compound into a great experience. Apply these principles when building or reviewing UI code.

## Quick Reference

| Category | When to Use |
| --- | --- |
| [Typography](typography.md) | Text wrapping, font smoothing, tabular numbers |
| [Surfaces](surfaces.md) | Border radius, optical alignment, shadows, image outlines, hit areas |
| [Animations](animations.md) | Interruptible animations, enter/exit transitions, icon animations, scale on press |
| [Performance](performance.md) | Transition specificity, `will-change` usage |

---

## ⚠️ Step 0: Project Design System Alignment

**Before reviewing any UI code, load the project's design system.** Generic "feel better" suggestions that ignore project tokens will produce conflicts.

### 1. Read Project Sources

- **`DESIGN.md`** — **先读这里！** 设计 token 源代码真相（颜色/字号/间距/阴影/动画全部写死）
- `docs/design.md` — full game design spec, visual language (Apple HIG)
- `src/styles/global.scss` — `:root` CSS variable definitions (ground truth, must match DESIGN.md)
- `src/styles/game.scss` — game-specific layout styles
- `src/styles/components/_buttons.scss` — button component variables
- `.claude/rules/apple-hig-design.md` — Apple HIG design rules enforced for this project
- Compare with this skill's reference files to identify project-specific overrides

### 2. Verify Against Project Constraints

| Check | Project Requirement | If you see this in a suggestion → it's wrong |
|-------|-------------------|---------------------------------------------|
| `font-size` | Must use `--font-*` CSS variable (all `clamp()` based) | Raw `14px` / `16px` → use `var(--font-body)` / `var(--font-button)` |
| Colors | Must use project dark palette (Pixel Candy) | Arbitrary blue/gray → use `var(--color-primary)` (`#ff7a8a` coral pink) |
| Shadows | Must use Apple elevation tokens | `rgba(0,0,0,0.1)` → `var(--elevation-1)` / `var(--elevation-3)` |
| Panel backgrounds | Must use glass with blur | Solid background → use `var(--glass-bg)` + `backdrop-filter: blur(var(--glass-blur))` |
| Animation curve | Must use `var(--spring)` | `ease` / `ease-in-out` → use `var(--spring)` |
| Scale on press | Fixed `scale(0.96)` | Any other scale value → must be exactly `0.96` |
| Button radius | `10px` (Apple HIG, `ac-btn` default) | `8px` → use `10px` |
| Text wrapping | `text-wrap: balance` on headings, `pretty` on body | Missing `text-wrap` → add per project convention |
| Tabular numbers | `font-variant-numeric: tabular-nums` on all dynamic numbers | Missing → add |
| Border radius | `10px` default, `14px` large (`ac-btn--lg`), `8px` small (`ac-btn--small`) | Arbitrary px values → use project conventions |
| Font smoothing | Applied at root (`html`) in `global.scss` | Per-element smoothing → already covered globally |

### 3. Quick Token Reference (AutoChess — Pixel Candy 可爱像素 + Apple HIG)

```scss
// Backgrounds
--color-bg: #0f0714;            // deep purple-black
--color-surface: #1e1028;       // dark purple
--color-surface-alt: #281635;   // medium purple
--color-surface-raised: #382045; // lighter purple

// Glass (visionOS style — all panels must use this)
--glass-bg: rgba(30, 16, 40, 0.72);    // purple tint
--glass-bg-alt: rgba(18, 10, 25, 0.65); // deeper purple
--glass-bg-hover: rgba(255, 255, 255, 0.06);
--glass-border: rgba(255, 122, 138, 0.15);  // pink border
--glass-border-hover: rgba(255, 122, 138, 0.30);
--glass-blur: 24px;
--glass-blur-heavy: 40px;
--glass-blur-light: 12px;       // for subtle panels (board, section)

// Primary palette — coral pink pixel candy
--color-primary: #ff7a8a;       // 🎀 coral pink — main accent
--color-primary-hover: #ff95a3; // lighter hover
--color-secondary: #c084fc;     // 💜 soft purple
--color-secondary-hover: #d8b4fe;

// Semantic colors — bright and playful
--color-success: #34d399;       // ✅ mint green
--color-warning: #fbbf24;       // ⚠️ warm yellow
--color-error:   #f87171;       // ❌ soft red
--color-accent:  #fbbf24;       // 🌟 warm yellow

// Text
--color-text: #eee6f5;          // lavender white
--color-text-dim: #9a8aaa;      // muted purple
--color-gold: #fbbf24;          // ⭐ star yellow
--color-silver: #c0c0c0;        // silver accent

// Pixel Candy extras
--color-candy-pink: #ff7a8a;
--color-candy-pink-hover: #ff95a3;
--color-candy-pink-glow: rgba(255,122,138,0.35);
--color-candy-purple: #c084fc;
--color-candy-yellow: #fbbf24;
--color-candy-mint: #34d399;
--color-felt: #1a2a3a;          // dark teal felt (board)
--color-felt-light: #2d4a5a;
--color-gold-light: #fcd34d;    // bright star

// Elevation shadows (Apple Depth principle)
--elevation-0: none;
--elevation-1: 0 1px 3px rgba(0, 0, 0, 0.3);
--elevation-2: 0 4px 12px rgba(0, 0, 0, 0.4);
--elevation-3: 0 8px 28px rgba(0, 0, 0, 0.5);
--elevation-4: 0 16px 48px rgba(0, 0, 0, 0.6);

// Typography (all font-size uses clamp())
--font-mini: clamp(11px, 0.6vw, 13px);
--font-small: clamp(12px, 0.7vw, 14px);
--font-body: clamp(14px, 0.9vw, 17px);
--font-button: clamp(13px, 0.8vw, 16px);
--font-md: clamp(15px, 1vw, 18px);
--font-lg: clamp(18px, 1.3vw, 24px);
--font-xl: clamp(24px, 1.8vw, 36px);

// Animation (Apple Spring)
--spring: cubic-bezier(0.32, 0.72, 0, 1);
--spring-slow: cubic-bezier(0.34, 0.78, 0, 1);
--spring-bounce: cubic-bezier(0.34, 1.56, 0.64, 1);

// Border radius tokens
--radius-section: 12px;
--radius-panel: 14px;
--radius-card: clamp(6px, 0.5vw, 10px);
--radius-pill: 999px;
--radius-btn: 10px;
--radius-btn-lg: 14px;
--radius-btn-sm: 8px;

// Gap system tokens
--gap-tiny: clamp(4px, 0.3vw, 8px);
--gap-small: clamp(6px, 0.5vw, 12px);
--gap-medium: clamp(10px, 0.8vw, 16px);
--gap-large: clamp(12px, 1vw, 20px);

// Card dimensions (clamp-based)
--card-width: clamp(90px, 7.2vw, 155px);
--card-height: calc(var(--card-width) * 1.4);

// Suit colors — bright and cute
--color-heart: #ff7a8a;         // ♥ warm pink
--color-diamond: #fbbf24;       // ♦ bright yellow
--color-spade: #818cf8;         // ♠ periwinkle blue
--color-club: #34d399;          // ♣ mint green

// Battle semantics
--color-battle-heal: #34d399;
--color-battle-shield: #60a5fa;
--color-battle-dot: #a78bfa;

// Font stack (Apple SF Pro + CJK fallback)
// -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text',
// 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', sans-serif

// Animations available globally
// @keyframes fadeIn — simple opacity
// @keyframes slideUp — translateY(20px) + opacity
// @keyframes pulse — opacity pulse
// @keyframes springIn — scale(0.9→1.03→1) + opacity

// Card rank glow classes (used on .ac-card)
// .glow-iron    { box-shadow: 0 0 6px rgba(150,150,150,0.3) }
// .glow-silver  { box-shadow: 0 0 8px rgba(192,192,192,0.5) }
// .glow-gold    { box-shadow: 0 0 12px rgba(251,191,36,0.6) }
// .glow-rainbow { box-shadow: 0 0 16px rgba(255,122,138,0.5), 0 0 24px rgba(192,132,252,0.5) }
```

### 4. Cross-Reference Mistakes

| Generic Suggestion | → Project-Aware Fix |
|-------------------|-------------------|
| "Replace border with `box-shadow: 0 0 0 1px rgba(0,0,0,0.1)`" | → use Apple elevation `var(--elevation-2)` or glass border `var(--glass-border)` |
| "Add blue accent color for buttons" | → use `var(--color-primary)` (`#ff7a8a` coral pink) instead |
| "Set background to white" | → use `var(--glass-bg)` with `backdrop-filter: blur(var(--glass-blur))` |
| "Use border-radius: 8px" | → use `10px` (Apple HIG standard for `ac-btn`) |
| "Use transition: all 0.2s ease" | → use specific properties + `var(--spring)` timing |
| "Add light theme colors" | → project is dark-theme only, no light mode |

### 5. 🔍 AutoChess 代码审查发现（基于 `2026-07-21` 代码库审计）

以下为实际扫描项目组件 SCSS / TSX 后发现的典型问题，供审阅时对照：

| # | 文件 | 问题 | 违反原理 | 建议修复 |
|---|------|------|---------|---------|
| 1 | `AcTopBar.tsx` L17-25 | 天数/HP/金币动态数字无 `tabular-nums` | Typography: Tabular Numbers | 数字变化时布局偏移，加 `font-variant-numeric: tabular-nums` |
| 2 | `AcBattleAnimator.scss` L43-46 | `anim-card-pulse` 使用 `ease-out` | Animation Curve | 应改用 `var(--spring)` 保持全项目一致 |
| 3 | `AcBattleAnimator.scss` L48-52 | `anim-float-up` 使用 `ease-out` | Animation Curve | 应改用 `var(--spring)` 或 `var(--spring-slow)` |
| 4 | `AcBattleSettlement.scss` L20 .ac-battle-settlement `border-radius: 16px` + inner `.ac-battle-settlement__stats` `border-radius: 12px`，padding `clamp(20px, 2vw, 36px)` | Surfaces: Concentric Border Radius | `16 ≠ 12 + 20+`，外层应更大或内层调小；建议外层 `32px` 内层 `12px`（需配合 padding 调整）|
| 5 | `AcCardSlot.scss` L70-74 `.ac-card__image` 无 outline | Surfaces: Image Outlines | 暗色主题加 `outline: 1px solid rgba(255, 255, 255, 0.08)` + `outline-offset: -1px` |
| 6 | `_buttons.scss` `.ac-btn` 无 `:active { scale: 0.96 }` | Animations: Scale on Press | 给按钮添加按下缩放手感：`&:active { transform: scale(0.96); }`（现有 `translateY(0)` 应保留或合并）|
| 7 | `AcBattleAnimator.tsx` 全组件无 split/stagger | Animations: Split and Stagger | 对手/玩家阵营入口过渡可拆分为两个 stagger chunks，添加 `loading-slide-in` 式的分时出现 |
| 8 | 全局 | 所有标题/说明文字未使用 `text-wrap` | Typography: Text Wrapping | 面板标题加 `text-wrap: balance`，说明文字加 `text-wrap: pretty` |

> ⚠️ 以上发现仅为适配技能所用**示例**，实际审阅时应基于当时代码库的最新状态重新扫描。

---

## Core Principles

### 1. Concentric Border Radius

Outer radius = inner radius + padding. Mismatched radii on nested elements is the most common thing that makes interfaces feel off.

### 2. Optical Over Geometric Alignment

When geometric centering looks off, align optically. Buttons with icons, play triangles, and asymmetric icons all need manual adjustment.

### 3. Shadows Over Borders

Layer multiple transparent `box-shadow` values for natural depth. Shadows adapt to any background; solid borders don't.

### 4. Interruptible Animations

Use CSS transitions for interactive state changes — they can be interrupted mid-animation. Reserve keyframes for staged sequences that run once.

### 5. Split and Stagger Enter Animations

Don't animate a single container. Break content into semantic chunks and stagger each with ~100ms delay.

### 6. Subtle Exit Animations

Use a small fixed `translateY` instead of full height. Exits should be softer than enters.

### 7. Contextual Icon Animations

Animate icons with `opacity`, `scale`, and `blur` instead of toggling visibility. Use exactly these values: scale from `0.25` to `1`, opacity from `0` to `1`, blur from `4px` to `0px`. If the project has `motion` or `framer-motion` in `package.json`, use `transition: { type: "spring", duration: 0.3, bounce: 0 }` — bounce must always be `0`. If no motion library is installed, keep both icons in the DOM (one absolute-positioned) and cross-fade with CSS transitions using `cubic-bezier(0.2, 0, 0, 1)` — this gives both enter and exit animations without any dependency.

### 8. Font Smoothing

Apply `-webkit-font-smoothing: antialiased` to the root layout on macOS for crisper text.

### 9. Tabular Numbers

Use `font-variant-numeric: tabular-nums` for any dynamically updating numbers to prevent layout shift.

### 10. Text Wrapping

Use `text-wrap: balance` on headings. Use `text-wrap: pretty` for body text to avoid orphans.

### 11. Image Outlines

Add a subtle `1px` outline with low opacity to images for consistent depth. The color must be pure black in light mode (`rgba(0, 0, 0, 0.1)`) and pure white in dark mode (`rgba(255, 255, 255, 0.1)`) — never a near-black like slate, zinc, or any tinted neutral. A tinted outline picks up the surface color underneath it and reads as dirt on the image edge.

### 12. Scale on Press

A subtle `scale(0.96)` on click gives buttons tactile feedback. Always use `0.96`. Never use a value smaller than `0.95` — anything below feels exaggerated. Add a `static` prop to disable it when motion would be distracting.

### 13. Skip Animation on Page Load

Use `initial={false}` on `AnimatePresence` to prevent enter animations on first render. Verify it doesn't break intentional entrance animations.

### 14. Never Use `transition: all`

Always specify exact properties: `transition-property: scale, opacity`. Tailwind's `transition-transform` covers `transform, translate, scale, rotate`.

### 15. Use `will-change` Sparingly

Only for `transform`, `opacity`, `filter` — properties the GPU can composite. Never use `will-change: all`. Only add when you notice first-frame stutter.

### 16. Minimum Hit Area

Interactive elements need at least 40×40px hit area. Extend with a pseudo-element if the visible element is smaller. Never let hit areas of two elements overlap.

## Common Mistakes

| Mistake | Fix |
| --- | --- |
| Same border radius on parent and child | Calculate `outerRadius = innerRadius + padding` |
| Icons look off-center | Adjust optically with padding or fix SVG directly |
| Hard borders between sections | Use layered `box-shadow` with transparency |
| Jarring enter/exit animations | Split, stagger, and keep exits subtle |
| Numbers cause layout shift | Apply `tabular-nums` on all dynamic game counters（day, HP, gold, price, CD）|
| Heavy text on macOS | Apply `antialiased` to root (already done in `global.scss`) |
| Animation plays on page load | Add `initial={false}` to `AnimatePresence` |
| `transition: all` on elements | Specify exact properties |
| First-frame animation stutter | Add `will-change: transform` (sparingly) |
| Tiny hit areas on small controls | Extend with pseudo-element to 40×40px |
| Keyframes use `ease-out` instead of `var(--spring)` | Battle animator pulse/float animations should use Spring curve |
| `ac-btn` missing scale on press | Add `&:active { scale: 0.96 }` |
| Card image missing subtle outline | Add outline for dark mode `rgba(255,255,255,0.08)` |

## Review Output Format

Always present changes as a markdown table with **Before** and **After** columns. Include every change you made — not just a subset. Never list findings as separate "Before:" / "After:" lines outside of a table. Group changes by principle using a heading above each table, and keep each row focused on a single diff so the reader can scan the whole list quickly.

### Example (AutoChess 项目文件)

#### Concentric border radius
| Before | After |
| --- | --- |
| `AcBattleSettlement.scss`: `border-radius: 16px` + inner stats `12px` (padding `20px+` ≠ concentric) | Outer `32px`, inner `12px` with `20px` padding; or inner `16px` with `16px` padding |
| `AcBattleLoading.scss`: `border-radius: 14px` on side + inner grid no radius | Add `border-radius: 8px` on grid, or redesign outer/inner to satisfy concentric rule |

#### Tabular numbers
| Before | After |
| --- | --- |
| `AcTopBar.tsx`: `<span>第 <strong>{day}</strong>/10 天</span>` — 天数数字无 `tabular-nums` | 加 `font-variant-numeric: tabular-nums` 到 `.ac-topbar__item` |
| `AcTopBar.tsx`: ❤️ `<strong>{hp}</strong>` — HP 数字无 `tabular-nums` | 加 `tabular-nums` 到 `.ac-topbar__hp` |

#### Scale on press
| Before | After |
| --- | --- |
| `_buttons.scss`: `.ac-btn` 无 active 缩放 | 加 `&:active { scale: 0.96; }` (与现有 `translateY(0)` 共存) |
| `AcCardSlot.tsx`: 卡牌无按下反馈 | 加 `&:active { scale: 0.96; }` (仅对可点击/可拖拽卡牌) |

Rows should cite the specific file and the specific property that changed when it isn't obvious from the snippet. If a principle was reviewed but nothing needed to change, omit that table entirely — empty tables add noise.

## Review Checklist

- [ ] **Design System Aligned** — All suggestions match project CSS tokens (colors, shadows, fonts, radii, spacing); no raw px font-size or off-palette colors
- [ ] Nested rounded elements use concentric border radius
- [ ] Icons are optically centered, not just geometrically
- [ ] Shadows used instead of borders where appropriate
- [ ] Enter animations are split and staggered
- [ ] Exit animations are subtle
- [ ] Dynamic numbers use tabular-nums
- [ ] Font smoothing is applied
- [ ] Headings use text-wrap: balance
- [ ] Images have subtle outlines
- [ ] Buttons use scale on press where appropriate
- [ ] AnimatePresence uses `initial={false}` for default-state elements
- [ ] No `transition: all` — only specific properties
- [ ] `will-change` only on transform/opacity/filter, never `all`
- [ ] Interactive elements have at least 40×40px hit area

#### AutoChess 专项检查
- [ ] **Battle animator keyframes** use `var(--spring)` / `var(--spring-slow)` not `ease-out`
- [ ] **TopBar 动态数字**（day, hp, gold）使用 `tabular-nums`
- [ ] **ac-btn** 有 `:active { scale: 0.96 }` 按下反馈
- [ ] **卡牌图片** 暗色主题有 `outline: 1px solid rgba(255,255,255,0.08)`
- [ ] **Settlement/Loading 面板** 同心圆半径公式正确
- [ ] **所有 .ac-btn 过渡属性** 明确指定（无 `transition: all` 简写）
- [ ] **Spring 动画曲线** 全项目统一，无遗漏的 `ease`/`ease-in-out`

## Reference Files

- [typography.md](typography.md) — Text wrapping, font smoothing, tabular numbers
- [surfaces.md](surfaces.md) — Border radius, optical alignment, shadows, image outlines
- [animations.md](animations.md) — Interruptible animations, enter/exit transitions, icon animations, scale on press
- [performance.md](performance.md) — Transition specificity, `will-change` usage
