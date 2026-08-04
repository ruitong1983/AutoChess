# Performance

Transition specificity and GPU compositing hints.

## Transition Only What Changes

Never use `transition: all` or Tailwind's `transition` shorthand (which maps to `transition-property: all`). Always specify the exact properties that change.

### Why

- `transition: all` forces the browser to watch every property for changes
- Causes unexpected transitions on properties you didn't intend to animate (colors, padding, shadows)
- Prevents browser optimizations

### CSS Example

```css
/* Good — only transition what changes */
.button {
  transition-property: scale, background-color;
  transition-duration: 150ms;
  transition-timing-function: ease-out;
}

/* Bad — transition everything */
.button {
  transition: all 150ms ease-out;
}
```

### Tailwind

```tsx
// Good — explicit properties
<button className="transition-[scale,background-color] duration-150 ease-out">

// Bad — transition all
<button className="transition duration-150 ease-out">
```

### Tailwind `transition-transform` Note

`transition-transform` in Tailwind maps to `transition-property: transform, translate, scale, rotate` — it covers all transform-related properties, not just `transform`. Use this when you're only animating transforms. For multiple non-transform properties, use the bracket syntax: `transition-[scale,opacity,filter]`.

## Use `will-change` Sparingly

`will-change` hints the browser to pre-promote an element to its own GPU compositing layer. Without it, the browser promotes the element only when the animation starts — that one-time layer promotion can cause a micro-stutter on the first frame.

This particularly helps when an element is changing `scale`, `rotation`, or moving around with `transform`. For other properties, it doesn't help much — the browser can't composite them on the GPU anyway.

### Rules

```css
/* Good — specific property that benefits from GPU compositing */
.animated-card {
  will-change: transform;
}

/* Good — multiple compositor-friendly properties */
.animated-card {
  will-change: transform, opacity;
}

/* Bad — never use will-change: all */
.animated-card {
  will-change: all;
}

/* Bad — properties that can't be GPU-composited anyway */
.animated-card {
  will-change: background-color, padding;
}
```

### Useful Properties

| Property | GPU-compositable | Worth using `will-change` |
| --- | --- | --- |
| `transform` | Yes | Yes |
| `opacity` | Yes | Yes |
| `filter` (blur, brightness) | Yes | Yes |
| `clip-path` | Yes | Yes |
| `top`, `left`, `width`, `height` | No | No |
| `background`, `border`, `color` | No | No |

### When to Skip

Modern browsers are already good at optimizing on their own. Only add `will-change` when you notice first-frame stutter — Safari in particular benefits from it. Don't add it preemptively to every animated element; each extra compositing layer costs memory.

## 🎮 AutoChess 项目适配

### Transition 专一性审查

项目当前 `transition-property` 使用良好的组件（仅过渡必需属性）：

| 文件 | transition-property | 评估 |
|------|-------------------|------|
| `_buttons.scss` `.ac-btn` | `background, transform, box-shadow` | ✅ 精确 |
| `AcCardSlot.scss` `.ac-card` | `transform, box-shadow, opacity, border-color` | ✅ 精确 |
| `AcHandBoard.scss` `.ac-hand-board__empty` | `background, border-color, box-shadow, transform` | ✅ 精确 |
| `AcGameLayout.scss` `.ac-section` | `background, border-color, box-shadow` | ✅ 精确 |

**无 `transition: all` 简写。** ✅ 全项目达标。

### will-change 建议

目前项目中**没有**使用 `will-change`。以下动画密集场景可考虑在必要时添加：

| 场景 | 建议 `will-change` | 原因 |
|------|-------------------|------|
| `AcBattleAnimator` CD 圆环 SVG stroke-dashoffset | `will-change: stroke-dashoffset` | 每帧更新，Safari 可能卡顿 |
| `AcBattleAnimator` pulse 脉冲 | `will-change: transform, box-shadow` | 循环 0.6s 动画 |
| `AcBattleAnimator` float 浮字 | `will-change: transform, opacity` | translateY + opacity |

> 注意：仅在观察到首帧卡顿后添加，不应预置。参考 [Use `will-change` Sparingly](#use-will-change-sparingly)。
