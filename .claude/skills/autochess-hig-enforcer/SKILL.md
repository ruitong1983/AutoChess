---
name: autochess-hig-enforcer
description: AutoChess Apple HIG 设计规范强制检测 Skill — 检查新 UI 组件/修改是否符合项目视觉标准。触发于设计审查、代码审查、新组件创建时。
---

# AutoChess Apple HIG Enforcer

> 项目视觉规范来源：`CLAUDE.md` §设计 Token 引用（AI 读取指令）· `.claude/rules/apple-hig-design.md` · `DESIGN.md` · `src/styles/global.scss`

## 检查清单

每次审查 UI 改动时，逐项核对：

### ✅ 1. 毛玻璃面板

```
□ 所有面板使用 `background: var(--glass-bg)` 或 `var(--glass-bg-alt)`
□ 配套 `backdrop-filter: blur(var(--glass-blur))` + `-webkit-backdrop-filter`
□ 纯色背景仅用于最底层 `--color-bg`
□ 面板有 `border: 1px solid var(--glass-border)`
```

**修复命令：**
```scss
// ❌ 错误
.panel { background: #1a1a2e; }

// ✅ 正确
.panel {
  background: var(--glass-bg);
  backdrop-filter: blur(var(--glass-blur));
  -webkit-backdrop-filter: blur(var(--glass-blur));
  border: 1px solid var(--glass-border);
}
```

### ✅ 2. Spring 动画曲线

```
□ 所有 transition 使用 `var(--spring)` 或 `var(--spring-slow)`
□ 无 `ease` / `ease-in-out` / `linear` 硬编码
□ 出现动画使用 `animation: springIn 0.35s var(--spring)`
```

**修复命令：**
```scss
// ❌ 错误
transition: all 0.2s ease;

// ✅ 正确
transition: all 0.25s var(--spring);
```

### ✅ 3. Elevation 阴影

```
□ 所有阴影使用 `var(--elevation-N)` 变量
□ 无手写 box-shadow 值
□ 层级正确：卡片=e1, 悬停=e2, Toast=e3, 弹窗=e4
```

**修复命令：**
```scss
// ❌ 错误
box-shadow: 0 4px 12px rgba(0,0,0,0.4);

// ✅ 正确
box-shadow: var(--elevation-2);
```

### ✅ 4. 字体栈

```
□ font-family 包含 Apple SF Pro 栈
□ 使用 `--font-*` 变量而非固定 px
□ 所有字号使用 `clamp()` 响应式写法
```

**修复命令：**
```scss
// ❌ 错误
font-family: 'Arial', sans-serif;
font-size: 16px;

// ✅ 正确
font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text',
  'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
font-size: var(--font-body);
```

### ✅ 5. 圆角规范

```
□ 标准按钮/输入框 `border-radius: 10px`
□ 大按钮/主面板 `border-radius: 14px`
□ 小按钮 `border-radius: 8px`
□ 非默认 8px（Apple 风格）
```

### ✅ 6. 卡牌渲染

```
□ 优先使用 PNG 素材: `public/assets/images/cards/{number}_{suit}.png`
□ 图片加载失败自动回退文本渲染
□ 新增卡牌类型时同步更新 `asset-preloader.ts`
□ 星级辉光使用 .glow-* 类名
```

### ✅ 7. 交互态

```
□ hover 态: 放大 + 阴影（PC 标配）
□ focus-visible: gold outline 2px（键盘导航）
□ 禁用态: opacity 35%, cursor not-allowed
□ 拖放目标: gold outline + tint 背景
```

### ✅ 8. 颜色使用

```
□ 主题色用 `--color-*` 变量（从 DESIGN.md §1 取，不猜测）
□ 语义色: 成功=#2e7d32, 警告=#b8860a, 错误=#9a2020
□ 花色: ♥=#c41e3a, ♦=#c8760a, ♠=#1c1c2a, ♣=#2a6e3a
□ 文本色: 主要=#e8e8e8, 辅助=#8899aa
□ 所有颜色值必须以 DESIGN.md token 表为准，禁止 AI 猜测色值
```

### ✅ 9. 响应式

```
□ 所有尺寸用 `clamp(MIN, PREFERRED, MAX)`
□ 无固定 px 宽高
□ 无 `safe-area` / `touch-min` / `env()` 移动端样式
□ 字号基准 1920×1080
```

### ✅ 10. GSAP 动画规范（如使用）

```
□ unmount 时 `gsap.killTweensOf(el)` 清理
□ 多步骤用 `.timeline()` 编排
□ 只动 transform 和 opacity（GPU 加速）
□ 尊重 prefers-reduced-motion
```

### ✅ 11. Mixins 体系

```
□ 面板使用 `@include glass-panel()` 而非裸声明
□ 卡牌行使用 `@include card-row()` 禁用手写 flex 布局
□ 空 slot 使用 `@include empty-slot()` 禁用重复 W/H/radius
□ 过渡使用 `@include spring-transition()` 禁用裸 transition
□ 出现动画使用 `@include appear-spring()` 替代 `animation: springIn`
□ 动态数字使用 `@include tabular-numbers`
```

### ✅ 12. 全局工具类

```
□ 简单 text/flex 样式优先用 ACSS 类（.text-gold/.flex-center 等）
□ 禁止在 TSX 内联重复 style={{ color: '...', display: 'flex' }}
```

### ✅ 13. 战斗色变量

```
□ 战斗飘字/浮条使用 `--color-battle-*` 变量
□ 禁止硬编码 `#4caf50` / `#42a5f5` / `#ff1744` / `#ff9100`
```

### ✅ 14. Visual Theming

```
□ 棋盘需有绿色毛毡底纹
□ VS 分隔线使用金色渐变文字
□ 最佳牌型使用 gold gradient 强调
```

## 快速自检命令

```bash
# 检查是否使用了禁用的 CSS 曲线
grep -rn "ease-in-out\|ease-out\|ease-in\b\|linear\b" src/ --include="*.scss" | grep -v "transition:" | grep -v "var(--spring)"

# 检查是否有纯色背景（排除 --color-bg 和渐变）
grep -rn "background:\s*#[0-9a-fA-F]\{6\}" src/ --include="*.scss" | grep -v "var(--"

# 检查是否有手写 shadow
grep -rn "box-shadow:\s*[0-9]" src/ --include="*.scss" | grep -v "var(--elevation"

# 检查是否用固定 px 字号
grep -rn "font-size:\s*[0-9]*px" src/ --include="*.scss" | grep -v "clamp"
```

## 权重与例外

| 规则 | 权重 | 可豁免条件 |
|------|------|-----------|
| ① 毛玻璃面板 | 🔴 强制 | 背景层 `--color-bg` |
| ② Spring 曲线 | 🔴 强制 | — |
| ③ Elevation | 🔴 强制 | — |
| ④ 字体栈 | 🟡 推荐 | 等宽字体（code）可例外 |
| ⑤ 圆角 | 🟡 推荐 | 极小元素（badge 等） |
| ⑥ 卡牌渲染 | 🔴 强制 | — |
| ⑦ 交互态 | 🟡 推荐 | 仅在非交互元素 |
| ⑧ 颜色变量 | 🔴 强制 | rgba 微调可例外 |
| ⑨ 响应式 | 🟡 推荐 | 极小边距元素 |
| ⑩ GSAP 清理 | 🔴 强制 | 使用 CSS 动画时免检 |

## 开发流程集成

```
        代码修改
           │
           ▼
    ┌─ autochess-hig-enforcer ─┐
    │ ① 逐项检查 10 条规则      │
    │ ② 输出违规清单            │
    │ ③ 自动修复建议            │
    └──────────────────────────┘
           │
           ▼
    ┌─ 修复违规 ──┬─ 确认/豁免 ─┐
    │            │             │
    ▼            ▼             ▼
  提交代码    记录豁免    展开审查
```

> 引用：`DESIGN.md`（Token 源代码真相）· `CLAUDE.md` §设计 Token 引用（AI 读取指令）· `.claude/rules/apple-hig-design.md`（编码约束）· `design-preview.html`（可视化验证）
