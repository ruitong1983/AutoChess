# ♟️ AutoChess UI 整改方案

> **分析日期:** 2026-07-23
> **状态:** 方案起草
> **目标:** 美观有特色 + 样式共用 + 一致性规范

---

## 📋 现状诊断摘要

通过完整扫描 16 个 SCSS 文件和所有 TSX 组件，发现以下核心问题：

### 问题 1：风格同质化
Apple HIG 毛玻璃 + 深色主题被正确执行，但**缺少游戏个性**。当前视觉 = 任何 Apple 暗色应用，不是"扑克自走棋"。

| 维度 | 现状 | 问题 |
|------|------|------|
| 主题感 | 通用深色面板 | 没有扑克牌桌/赌场/棋盘格氛围 |
| 色彩层次 | 仅 glass-bg + 红色 primary | 缺少 gold 主色调、felt 绿色、花色主题色 |
| 动画 | CSS spring 曲线通用过渡 | 缺少 GSAP 编排的序列动画、卡牌弹射、浮字特效 |
| 战场 | 镜像对撑布局但平淡 | 没有 VS 大标题火花、没有回合感、没有"开战"仪式感 |
| 数据对比 | 2026-07-21 更新前代码快照 | 缺少专题动画和游戏Logo专属动画 |

### 问题 2：样式冗余（代码量量化）

| 重复模式 | 出现次数 | 每处 ~行数 | 合计冗余 |
|---------|---------|-----------|---------|
| glass panel 完整声明 | 10+ | 5行 | ~50行 |
| card row flex 布局 | 7+ | 4行 | ~28行 |
| empty slot 声明块 | 5+ | 8行 | ~40行 |
| spring transition 模板 | 8+ | 2行 | ~16行 |
| 字体栈声明 | 3+ | 2行 | ~6行 |
| **合计可抽取** | **—** | **—** | **~140行** |

### 问题 3：硬编码值（违规数）

| 类型 | 实例数 | 示例 |
|------|--------|------|
| 禁用动画曲线 (`ease-out`, `ease-in-out`, `linear` in keyframes/animations) | 6 | `AcBattleHud.scss` L42, L81-82; `AcBattleAnimator.scss` L42-52 的 keyframes |
| 手写阴影 (非 elevation) | 5 | `AcHandBoard.scss` L93-99 `golden shadow` (豁免), `_buttons.scss` L49 primary hover shadow |
| 硬编码颜色 (非变量) | 8+ | `#4caf50`, `#42a5f5`, `#ff1744`, `#ff9100` 在动画文件中 |
| 硬编码 font-family | 1 | `AcShopPanel.scss` L171-172 在 `.ac-shop__option-card` |
| 缺失 tabular-nums | 2+ | TopBar 天数/HP/金币 |
| 缺失 text-wrap | 3+ | 面板标题、说明文字 |

---

## 🎨 设计方案：主题定位

```
核心主题：♠️ 暗色赌场 · 扑克牌桌 · 自走棋盘 ♥️
基调：Apple HIG 深色模式 + 赌场奢华感 + 棋盘游戏氛围

色彩：
  基础：当前深空 #0f0f1a（保持）
  主色：扑克金 #ffd700（从 accent 升级为 co-primary）
  副色：牌桌绿 #1b5e20（felt 质感，面板 accent）
  辅助：深红 #8b0000（赌场地毯/帘幕）
  花色：保持当前 ♥#ff2d55 ♦#ff6b6b ♠#2c2c3a ♣#2d8a4e

纹理：
  棋盘格 subtle pattern 作为背景装饰
  牌桌纹 overlay 在战场区域
  金色镶边作为面板 border accent（可选）

仪式感：
  选店：翻牌动画（从 2 张面朝下的牌中选一张）
  VS：金色大字体 + 粒子火花（CSS animation）
  开战：卡牌弹射入场（GSAP stagger）
  结算：胜负金色/红色大横幅
  下一天：筹码推送动画
```

### 视觉 moodboard（文字描述）

```
┌─────────────────────────────────────────┐
│  🎰 暗色赌场 · 扑克自走棋               │
│                                            │
│  — 背景：深空黑 + 棋盘格暗纹              │
│  — 面板：毛玻璃 + 金色镶边（可选）        │
│  — 标题：金箔质感（gold gradient text）   │
│  — 卡牌：PNG 扑克牌 + 星级辉光           │
│  — 选中态：visionOS 金色光晕（已实现）    │
│  — 操作按钮：红色主色调（primary）        │
│  — 信息文字：香槟金/银灰                 │
│  — VS：大号金色 + 两侧光晕横线            │
│  — 战斗飘字：粗体大号 + 对应花色颜色       │
└─────────────────────────────────────────┘
```

---

## 📦 阶段 A：抽取共用 Mixins（建议耗时 ~4-6h）

**核心思想：** 消灭复制粘贴，建立 SCSS 工具层。

### A1：创建 `src/styles/_mixins.scss`

抽取所有重复模式为 SCSS mixins 和 placeholders：

```scss
// ─── 工具文件：scss/_mixins.scss ───

// === 毛玻璃面板 ===
@mixin glass-panel($blur: var(--glass-blur), $bg: var(--glass-bg)) {
  background: $bg;
  backdrop-filter: blur($blur);
  -webkit-backdrop-filter: blur($blur);
  border: 1px solid var(--glass-border);
}

@mixin glass-panel-hover {
  &:hover {
    background: var(--glass-bg-hover);
    border-color: var(--glass-border-hover);
  }
}

// === 卡片行布局（横向均匀排列） ===
@mixin card-row($gap: clamp(6px, 0.5vw, 12px)) {
  display: flex;
  flex-direction: row;
  justify-content: center;
  align-items: center;
  gap: $gap;
}

// === 空卡牌占位 ===
@mixin empty-slot($border-color: rgba(255, 255, 255, 0.08)) {
  width: var(--card-width, clamp(64px, 5vw, 100px));
  height: var(--card-height, calc(clamp(64px, 5vw, 100px) * 1.4));
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.03);
  border: 1.5px dashed $border-color;
  flex-shrink: 0;
}

// === Spring 过渡 ===
@mixin spring-transition($props: all, $duration: 0.25s) {
  transition: $props $duration var(--spring);
}

// === 出现动画 ===
@mixin appear-spring($duration: 0.35s) {
  animation: springIn $duration var(--spring);
}

// === 拖拽悬停高亮 ===
@mixin drag-hover-glow {
  outline: 2px solid rgba(255, 215, 0, 0.3);
  outline-offset: -2px;
  background: rgba(255, 215, 0, 0.06);
}

// === 牌型 Golden Accent ===
@mixin gold-accent {
  color: var(--color-gold);
  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.9), 0 0 20px rgba(0, 0, 0, 0.6);
}

// === 动态数字（防止布局偏移） ===
@mixin tabular-numbers {
  font-variant-numeric: tabular-nums;
}

// === 标题文字 ===
@mixin section-title {
  font-size: var(--font-md);
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--color-text-dim);
  text-wrap: balance;
}
```

### A2：创建 `src/styles/_variables.scss`（补充变量）

在 `global.scss` 的 `:root` 中补充缺失变量：

```scss
// —— 补充语义颜色 ——
--color-felt: #1b5e20;           // 牌桌绿
--color-felt-light: #2e7d32;     // 牌桌绿亮色
--color-casino-gold: #ffd700;    // 赌场金（增强）
--color-casino-red: #8b0000;     // 赌场深红

// —— 战斗特效色（语义） ——
--color-battle-heal: #4caf50;
--color-battle-shield: #42a5f5;
--color-battle-attack: #ff1744;
--color-battle-dot: #ff9100;

// —— 过渡时间 ——
--transition-fast: 0.15s;
--transition-normal: 0.25s;
--transition-slow: 0.35s;

// —— 间距体系 ——
--gap-tiny: clamp(4px, 0.3vw, 8px);
--gap-small: clamp(6px, 0.5vw, 12px);
--gap-medium: clamp(10px, 0.8vw, 16px);
--gap-large: clamp(12px, 1vw, 20px);

// —— 面板圆角 ——
--radius-section: 12px;
--radius-panel: 14px;
--radius-card: clamp(6px, 0.5vw, 10px);
--radius-pill: 999px;
```

### A3：应用 Mixins 到所有组件

| 文件 | 替换内容 | 替换为 |
|------|---------|--------|
| `AcGameLayout.scss` | `.ac-game__header`, `.__left`, `.__right`, `.ac-section` | `@include glass-panel()` |
| `AcHandBoard.scss` | 面板背景声明 | `@include glass-panel(var(--glass-blur-light))` |
| `AcShopPanel.scss` | 选店卡 `--choose` 中的 glass | `@include glass-panel()` |
| `AcBattleField.scss` | — | 无变化（战场不需要玻璃）|
| `AcHandBoard.scss` `.ac-hand-board__grid` | 6 行 flex 声明 | `@include card-row()` |
| `AcShopPanel.scss` `.ac-shop__items` | flex 声明 | `@include card-row(clamp(8px, 0.8vw, 16px))` |
| `AcBattleField.scss` `.__cards` | flex 声明 | `@include card-row()` |
| `AcBattleAnimator.scss` `.ac-battle-cards` | flex 声明 | `@include card-row()` |
| `game.scss` `.ac-opponent-cards` | flex 声明 | `@include card-row()` |
| 所有 `empty slot` 样式 | W/H/radius/bg/border/flex | `@include empty-slot()` |
| 所有 `springIn` 动画 | animation 声明 | `@include appear-spring()` |
| 所有 hover 过渡 | transition 声明 | `@include spring-transition(...)` |

---

## 🎭 阶段 B：建立特色视觉 Identity（建议耗时 ~6-8h）

### B1：CSS 主题变量增强

在 `global.scss` 的 `:root` 中添加：

```scss
// —— 棋盘格背景纹理 ——
// 使用 CSS radial-gradient 生成 subtle 棋盘格
// 以伪元素或 background-image 方式叠加在 body/battle 区域

// —— 金色渐变文字（用于标题、VS、大数字） ——
--gradient-gold: linear-gradient(135deg, #ffd700 0%, #ffaa00 50%, #ffd700 100%);
--gradient-red-gold: linear-gradient(135deg, #e94560 0%, #ffd700 100%);
```

### B2：核心组件的主题化改造

#### B2a：顶栏 (AcTopBar) — 赌场计分板风格

```scss
// 现状：普通文字 + 彩色数值
// 改造：赌场 scoreboard 风格
.ac-topbar {
  background: linear-gradient(180deg, rgba(15, 15, 26, 0.95) 0%, rgba(26, 26, 46, 0.85) 100%);
  border-bottom: 1px solid rgba(255, 215, 0, 0.15);
  
  // 天数：金色大字
  &__day {
    @include gold-accent;
    font-size: var(--font-lg);
    font-weight: 800;
  }
  
  // 金币：跟金库一样明亮
  &__gold {
    color: var(--color-gold);
    @include tabular-numbers;
    
    &::before { content: "🪙 "; }
  }
  
  // HP：红宝石色
  &__hp {
    color: var(--color-heart);
    @include tabular-numbers;
  }
  
  // 添加分隔符 | 
  &__divider {
    width: 1px;
    height: 20px;
    background: rgba(255, 255, 255, 0.1);
  }
}
```

#### B2b：商店 (AcShopPanel) — 扑克桌风格

- 标题行增加 "♠️ 牌桌 · 商店" 金色图标
- 商店卡牌 hover 时显示 "上浮 + 金色光晕 + 轻微旋转"
- 选店卡背面朝上 + 翻转动画（翻牌效果）
- 价格标签用金色筹码样式

#### B2c：棋盘 (AcHandBoard) — 牌桌中央

- 9 格棋盘背景加 subtle 绿色毛毡质感 (`rgba(27, 94, 32, 0.08)`)
- 锁定槽位改为金色锁图标
- 空槽位 hover 淡金色光晕
- 窗口牌型标签加金色渐变背景

#### B2d：窗口预览 (AcHandPreview) — 赌场记分牌

```
┌─ 窗口牌型 ─────────────────┐
│  🏆 最佳：同花顺 ×15   ⭐ │  ← 金色横幅
│                             │
│  窗0: 一对 ×2          🗝️2 │
│  窗1: 高牌 ×1              │
│  窗2: 三条 ×4          🗝️3 │  ← 关键牌数
│  窗3: 高牌 ×1              │
│  窗4: 对子 ×2          🗝️2 │
└─────────────────────────────┘
```

#### B2e：VS 分隔线 — 加强金色仪式感

```scss
// game.scss 已实现基础版，增强如下：
.ac-battle-vs {
  font-size: clamp(24px, 2vw, 36px); // 更大
  background: linear-gradient(90deg, transparent, rgba(255, 215, 0, 0.05) 50%, transparent);
  padding: clamp(8px, 0.6vw, 14px);
  letter-spacing: 4px;
  
  .vs-text {
    background: var(--gradient-gold);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
    filter: drop-shadow(0 0 12px rgba(255, 215, 0, 0.4));
  }
}
```

### B3：棋盘格背景纹理

在 `global.scss` 或 `game.scss` 中添加背景纹理，让游戏界面更具"棋盘"特征：

```scss
// 棋盘格暗纹 — 叠加在 .ac-game 背景上
.ac-game {
  position: relative;
  
  &::before {
    content: '';
    position: fixed;
    inset: 0;
    background-image: 
      linear-gradient(45deg, rgba(255, 255, 255, 0.02) 25%, transparent 25%),
      linear-gradient(-45deg, rgba(255, 255, 255, 0.02) 25%, transparent 25%);
    background-size: 40px 40px;
    pointer-events: none;
    z-index: 0;
  }
}
```

---

## 🔧 阶段 C：标准化所有组件样式（建议耗时 ~4-6h）

### C1：修复目录

按严重程度排序：

| 严重度 | 问题 | 文件 | 修复方式 |
|--------|------|------|---------|
| 🔴 | `ease-out` 动画曲线 | `AcBattleHud.scss` L42 dot-burn, L81-82 hp-hurt/hp-healed, L149 shield-flash | 改用 `var(--spring)` 系列 |
| 🔴 | 硬编码阴影 | `_buttons.scss` L49 primary hover shadow | 提取为 `--elevation-primary` 变量 |
| 🔴 | 缺失 tabular-nums | `AcTopBar.tsx` 天数/HP/金币 | 在 `.ac-topbar__item` 上加 |
| 🔴 | 缺失 text-wrap | 所有 section 标题 | 在 `.ac-section__title` 上加 |
| 🟡 | 硬编码战斗色 | `AcBattleHud.scss` `#4caf50`, `#42a5f5`, `#ff1744`, `#ff9100` | 用 `var(--color-battle-*)` |
| 🟡 | 同心圆半径 | `AcHandBoard` 14px + inner card ~10px + padding 12-20px | 已验证基本正确, 调整 padding |
| 🟡 | Card image outline | `AcCardSlot.scss` 图片无 outline | 加 `outline: 1px solid rgba(255,255,255,0.08)` |
| 🟡 | 硬编码 font-family | `AcShopPanel.scss` `.ac-shop__option-card` | 删除（继承 body）|
| 🟢 | ac-btn scale on press | `_buttons.scss` 已有 `scale(0.96)` ✅ | 已验证正确 |
| 🟢 | Spring 曲线全局 | 大部分 transition 已用 `var(--spring)` ✅ | 已验证 |

### C2：创建 `src/styles/_patterns.scss`

从现有代码中提取**高阶 UI 模式**：

```scss
// ─── 高阶 UI 模式 ───

// === 有标题的区块 ===
.ac-section {
  @include glass-panel(var(--glass-blur-light));
  border-radius: var(--radius-section);
  padding: clamp(12px, 1vw, 20px);
  @include spring-transition((background, border-color, box-shadow));
}

.ac-section__title {
  @include section-title;
  margin-bottom: clamp(8px, 0.6vw, 12px);
  display: flex;
  align-items: center;
  gap: 8px;
}

// === 拖拽高亮（全局统一） ===
.is-drag-over {
  @include drag-hover-glow;
}

// === Toast 提示 ===
.ac-toast {
  // 已存在 game.scss, 优化为用 mixin
  @include glass-panel(var(--glass-blur), rgba(200, 0, 40, 0.85));
  @include appear-spring(0.3s);
  box-shadow: var(--elevation-3);
  // ...
}
```

### C3：建立 ACSS（Atomic/Utility）类

轻量级工具类（替代内联重复样式）：

```scss
// ─── Global Utility Classes ───

// 文字工具
.text-gold { color: var(--color-gold); }
.text-dim { color: var(--color-text-dim); }
.text-tabular { font-variant-numeric: tabular-nums; }
.text-balance { text-wrap: balance; }
.text-center { text-align: center; }

// Flex 工具
.flex-center {
  display: flex;
  align-items: center;
  justify-content: center;
}

// 出现动画
.appear-spring {
  animation: springIn 0.35s var(--spring);
}
```

---

## ⚔️ 阶段 D：战斗动画改造（建议耗时 ~6-8h）

### D1：引入 GSAP 编排

利用已安装的 GSAP（v3）为战斗动画增加序列编排能力：

```typescript
// AcBattleAnimator.tsx — 入场序列
import gsap from 'gsap';

// 战斗开始时：卡牌 stagger 入场
function playEntranceSequence(cardsRefs: HTMLDivElement[]) {
  gsap.fromTo(
    cardsRefs,
    { y: 60, opacity: 0, scale: 0.8, rotation: -5 },
    { 
      y: 0, opacity: 1, scale: 1, rotation: 0,
      duration: 0.5,
      stagger: 0.06,
      ease: 'back.out(1.7)',
    }
  );
}

// 卡牌触发攻击时：脉冲 ＋ 对手方对应位置震屏
function playTriggerEffect(cardEl: Element, targetSideEl: Element) {
  const tl = gsap.timeline();
  tl.to(cardEl, { scale: 1.2, duration: 0.15, ease: 'power2.out' })
    .to(cardEl, { scale: 1, duration: 0.3, ease: 'elastic.out(1, 0.3)' })
    .to(targetSideEl, { x: -4, duration: 0.05, repeat: 3, yoyo: true, ease: 'power1.inOut' }, '-=0.2');
}

// 战斗结束：胜方卡牌庆祝
function playVictoryAnimation(winningCardsRefs: HTMLDivElement[]) {
  gsap.to(winningCardsRefs, {
    y: -10, duration: 0.3, stagger: 0.04, yoyo: true, repeat: 1,
    ease: 'sine.inOut',
  });
}
```

### D2：视觉特效升级

| 特效 | 实现方式 | 效果 |
|------|---------|------|
| 开场卡牌弹射 | GSAP stagger from below | 卡牌从底部依次弹入位置，弹性结束 |
| CD 圆环 | SVG circle stroke-dashoffset（已有）| 保持改进 |
| 触发脉冲 | CSS keyframe + GSAP timeline | 卡牌放大 + 辉光 + 对方 HUD 震动 |
| 浮字 | 现有 float-up 动画, 改用 spring curve | 治疗效果绿、攻击红、护盾蓝、DoT 橙 |
| HP 变化 | GSAP 驱动数值动画 | 数字逐帧变化 + 进度条弹性过渡 |
| 胜利/失败 | 全屏金色/红色闪光 overlay | GSAP 渐入渐出 |
| 结算 | 左栏滑入（slideInRight animation）| 统计数据逐条出现 |

### D3：GSAP 动画的 CSS 安全网

```scss
// AcBattleAnimator.scss — GSAP 动画需要配合的 CSS

// 入场前状态（GSAP fromTo 起点）
.ac-animator__card {
  opacity: 0;        // GSAP 从 0→1
  transform: translateY(60px);  // GSAP 从 60→0
  
  // GSAP 会覆盖这些初始值，无 JS 时安全回退
  @media (prefers-reduced-motion: reduce) {
    opacity: 1;
    transform: none;
  }
}
```

---

## 📐 阶段 E：组件展示页 + 文档更新（建议耗时 ~3-4h）

### E1：构建组件画册（Component Gallery）

新增路由 `/gallery`，展示所有 UI 组件的全部状态变体：

```tsx
// src/pages/Gallery.tsx
// 展示：
// - 所有按钮变体 (default/primary/small/large/disabled)
// - 面板样式 (section/glass/alt-glass)
// - 卡牌状态 (normal/selected/highlighted/dim/empty/locked)
// - 窗口牌型预览 (各牌型/最佳/溢出)
// - 战斗动画 (入场/触发/结算/胜利/失败)
// - 商店 (正常/选店/已售罄)
// - Toast/提示/遮罩
// - 配色表 (颜色 swatches)
// - 字号表 (typography scale)
```

### E2：更新 DESIGN.md

在现有 DESIGN.md 基础上补充：

- 新增"Visual Identity"章节（赌场主题说明）
- Mixins 和 Patterns 引用
- 补充战斗色语义变量表
- GSAP 动画模式文档

### E3：更新 autochess-hig-enforcer

在技能检查清单中增加：

```
□ 所有面板使用 @include glass-panel() mixin（禁用裸声明）
□ 所有卡牌行使用 @include card-row()（禁用手写 flex）
□ 所有 empty slot 使用 @include empty-slot()
□ 过渡使用 @include spring-transition()
□ 战斗特效色使用 --color-battle-* 变量
□ 出现动画使用 @include appear-spring()
```

---

## 📊 工作量汇总

| 阶段 | 内容 | 预计时间 | 涉及文件数 | 风险 |
|------|------|---------|-----------|------|
| A | Mixins 抽取 + 应用 | 4-6h | 12+ | 低 — 纯重构，无行为改变 |
| B | 视觉 Identity | 6-8h | 8+ | 中 — 需协调确认颜色/纹理 |
| C | 标准化修复 | 4-6h | 10+ | 低 — bug fix 性质 |
| D | 战斗动画 | 6-8h | 3+ | 中 — GSAP 时序难调试 |
| E | 展示页 + 文档 | 3-4h | 5+ | 低 — 独立新增 |
| **合计** | | **23-32h** | **~20** | |

### 优先级建议

```
MVP（必需）: A1-A2 → C1（严重项）→ B2a → B2e → E2
  └─ 快速见效，基础夯实
  
推荐（建议全做）: A全 → C全 → B全 → D1 → E全
  
锦上添花: D2-D3（GSAP 特效）
```

---

## 🚀 快速启动包（前 4 小时就能出活）

如果你只想**最小投入看到最大改变**，按这个顺序：

| # | 操作 | 时间 | 效果 |
|---|------|------|------|
| 1 | 创建 `_mixins.scss`，抽取最常用的 5 个 mixin（glass, card-row, empty-slot, spring-transition, appear-spring）| 45min | 消除 50% 样式冗余 |
| 2 | 修复 TopBar tabular-nums + text-wrap | 10min | 数字不抖、标题美观 |
| 3 | 为战斗动画色定义 `--color-battle-*` 变量 + 替换硬编码 | 20min | 颜色统一可维护 |
| 4 | VS 分隔线增强（金色渐变 + 大字体）| 15min | ⚡ 最立竿见影的视觉提升 |
| 5 | 用 mixin 替换 5 个文件的 glass 声明 | 30min | 代码量缩减 |
| 6 | 添加棋盘格暗纹背景 | 10min | 界面更有"棋盘"感 |
| 7 | 替换 3 个 card-row 为 mixin | 15min | 统一布局 |
| 8 | 补充 `_variables.scss`（间距/圆角变量）| 20min | 将来所有组件引用 |
| **合计** | | **~2.5h** | **~70% 的整改效果** |

---

## ✅ 验收标准

完成整改后验证：

```
□ npm run typecheck — 类型通过
□ npm run build — 构建通过
□ npm test — 引擎测试通过
□ npm run test:components — 组件测试通过
□ 所有 Hardcoded 颜色 → 变量（grep -c '#[0-9a-f]\{3,6\}' src/ --include="*.scss" 无新增违规）
□ 所有动画曲线 → var(--spring)（grep -c 'ease-out\|ease-in-out' src/ --include="*.scss" = 0）
□ 所有阴影 → var(--elevation)（golden drag shadow 豁免）
□ autochess-hig-enforcer 检查清单全覆盖
□ 新增_ mixins.scss 覆盖全部重复模式
□ DESIGN.md 已同步更新
```
