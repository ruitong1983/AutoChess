---
version: alpha
name: AutoChess — Pixel Candy
description: 扑克自走棋 Apple HIG 风格设计规范 · Pixel Candy 可爱像素配色 · 樱花粉浅色主题

colors:
  # ── 背景 & 表面（🌸 Sakura Pink）──
  bg: "#fdf0f5"
  surface: "rgba(255,245,240,0.85)"
  surface-alt: "rgba(245,235,235,0.80)"
  surface-raised: "#fff8fa"

  # ── 品牌强调色 ──
  primary: "#ff7a8a"
  primary-hover: "#ff95a3"
  secondary: "#d4a0f0"
  secondary-hover: "#e0b8f8"
  accent: "#fbbf24"

  # ── 语义色 ──
  success: "#34d399"
  success-deep: "#059669"
  warning: "#fbbf24"
  error: "#e86868"
  gold: "#fbbf24"
  gold-light: "#fcd34d"
  silver: "#c0c0c0"

  # ── 花色（4 色鲜明）──
  suit-heart: "#ff7a8a"
  suit-diamond: "#60a5fa"
  suit-spade: "#1c1c2a"
  suit-club: "#34d399"

  # ── 文本 ──
  text: "#4a3548"
  text-dim: "#b098a0"

  # ── 毛玻璃 ──
  glass-bg: "rgba(255,245,240,0.78)"
  glass-bg-alt: "rgba(245,235,230,0.72)"
  glass-border: "rgba(180,100,120,0.15)"
  glass-border-hover: "rgba(180,100,120,0.28)"

  # ── 阴影 ──
  elevation-1: "0 1px 3px rgba(120,60,60,0.08)"
  elevation-2: "0 4px 12px rgba(120,60,60,0.12)"
  elevation-3: "0 8px 28px rgba(120,60,60,0.18)"
  elevation-4: "0 16px 48px rgba(120,60,60,0.25)"

  # ── Pixel Candy 额外色 ──
  candy-pink: "#ff7a8a"
  candy-purple: "#d4a0f0"
  candy-yellow: "#fbbf24"
  candy-mint: "#34d399"
  felt: "rgba(200,100,100,0.08)"
  felt-glow: "rgba(200,100,100,0.15)"

  # ── 战斗语义色 ──
  battle-heal: "#34d399"
  battle-shield: "#60a5fa"
  battle-attack: "#ff7a8a"
  battle-dot: "#34d399"

  # ── 星级辉光 ──
  glow-iron: "0 0 6px rgba(150,150,150,0.3)"
  glow-silver: "0 0 8px rgba(192,192,192,0.5)"
  glow-gold: "0 0 12px rgba(251,191,36,0.6)"
  glow-rainbow: "0 0 16px rgba(255,122,138,0.5), 0 0 24px rgba(192,132,252,0.5)"

  # ── 毛玻璃模糊 ──
  glass-blur: "24px"
  glass-blur-heavy: "40px"
  glass-blur-light: "12px"

  # ── 过渡时长 ──
  transition-fast: "0.15s"
  transition-normal: "0.25s"
  transition-slow: "0.35s"

  # ── 渐变 ──
  gradient-primary: "linear-gradient(135deg, #ff7a8a 0%, #d4a0f0 100%)"
  gradient-gold: "linear-gradient(135deg, #fcd34d 0%, #fbbf24 50%, #fcd34d 100%)"

typography:
  # ── 系统字体（SF Pro + 中文回退）──
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', sans-serif"
    fontSize: "clamp(14px, 0.9vw, 17px)"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0.01em"
  body-bold:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', sans-serif"
    fontSize: "clamp(14px, 0.9vw, 17px)"
    fontWeight: 600
    lineHeight: 1.6
    letterSpacing: "0.01em"
  button:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', sans-serif"
    fontSize: "clamp(13px, 0.8vw, 16px)"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "0.02em"
  heading-lg:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', sans-serif"
    fontSize: "clamp(18px, 1.3vw, 24px)"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "0.01em"
  heading-xl:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', sans-serif"
    fontSize: "clamp(24px, 1.8vw, 36px)"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.01em"

  # ── 像素字体（Pixel Candy 调味）──
  pixel-heading:
    fontFamily: "'Press Start 2P', cursive, 'PingFang SC', sans-serif"
    fontSize: "clamp(18px, 1.3vw, 28px)"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "0.04em"
  pixel-mono:
    fontFamily: "'VT323', monospace"
    fontSize: "clamp(14px, 1vw, 20px)"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "0.04em"

  # ── 中等强调（旧 DESIGN.md --font-md）──
  body-medium:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', sans-serif"
    fontSize: "clamp(15px, 1vw, 18px)"
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: "0.01em"

  # ── 辅助 ──
  mini:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', 'PingFang SC', sans-serif"
    fontSize: "clamp(11px, 0.6vw, 13px)"
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: "0.02em"
  small:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', 'PingFang SC', sans-serif"
    fontSize: "clamp(12px, 0.7vw, 14px)"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "0.01em"

rounded:
  section: "12px"
  panel: "14px"
  card: "clamp(6px, 0.5vw, 10px)"
  btn: "10px"
  btn-lg: "14px"
  btn-sm: "8px"
  pill: "9999px"
  input: "10px"

spacing:
  tiny: "clamp(4px, 0.3vw, 8px)"
  small: "clamp(6px, 0.5vw, 12px)"
  medium: "clamp(10px, 0.8vw, 16px)"
  large: "clamp(12px, 1vw, 20px)"
  section: "clamp(16px, 1.5vw, 28px)"

components:
  # ── 毛玻璃面板（核心容器）──
  panel-glass:
    backgroundColor: "{colors.glass-bg}"
    rounded: "{rounded.panel}"
    backdropFilter: "blur(24px)"
    -webkit-backdropFilter: "blur(24px)"
    border: "1px solid {colors.glass-border}"
    boxShadow: "{colors.elevation-2}"

  # ── 标准按钮 ──
  button-default:
    backgroundColor: "{colors.secondary}"
    textColor: "#ffffff"
    rounded: "{rounded.btn}"
    padding: "clamp(8px, 0.6vw, 14px) clamp(16px, 1.2vw, 28px)"
    fontFamily: "-apple-system, 'SF Pro Text', sans-serif"
    fontSize: "clamp(13px, 0.8vw, 16px)"
    fontWeight: 500
    letterSpacing: "0.02em"
    whiteSpace: "nowrap"
    transition: "all 0.25s cubic-bezier(0.32, 0.72, 0, 1)"
  button-default-hover:
    transform: "translateY(-2px)"
    boxShadow: "{colors.elevation-2}"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "#ffffff"
    rounded: "{rounded.btn}"
    padding: "clamp(8px, 0.6vw, 14px) clamp(16px, 1.2vw, 28px)"
    fontWeight: 500
    letterSpacing: "0.02em"
    transition: "all 0.25s cubic-bezier(0.32, 0.72, 0, 1)"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    transform: "translateY(-2px)"
    boxShadow: "0 4px 16px rgba(255,122,138,0.3)"

  # ── 卡牌插槽 ──
  card-slot:
    width: "clamp(90px, 7.2vw, 155px)"
    height: "calc(var(--card-width) * 43 / 33)"
    rounded: "{rounded.card}"
    boxShadow: "{colors.elevation-1}"
    transition: "all 0.35s cubic-bezier(0.32, 0.72, 0, 1)"
    border: "2px solid transparent"
  card-slot-hover:
    transform: "translateY(-6px) scale(1.08)"
    boxShadow: "{colors.elevation-3}, 0 0 20px rgba(255,255,255,0.08)"
  card-slot-selected:
    transform: "translateY(-14px) scale(1.04)"
    borderColor: "{colors.primary}"
    boxShadow: "{colors.elevation-3}, 0 0 40px rgba(139,26,26,0.2), inset 0 0 20px rgba(139,26,26,0.06)"
    outline: "2px solid rgba(255,255,255,0.25)"

  # ── 空位 ──
  slot-empty:
    border: "1px dashed rgba(180,100,120,0.20)"
    rounded: "{rounded.card}"

  # ── 输入框 ──
  input:
    rounded: "{rounded.input}"
    border: "1px solid {colors.glass-border}"
    padding: "clamp(8px, 0.6vw, 14px) clamp(12px, 0.8vw, 16px)"
    transition: "all 0.25s cubic-bezier(0.32, 0.72, 0, 1)"
  input-focus:
    borderColor: "{colors.primary}"
    boxShadow: "0 0 0 3px rgba(233, 69, 96, 0.1)"

  # ── HP 条 ──
  hp-bar:
    height: "clamp(12px, 0.8vw, 18px)"
    rounded: "{rounded.pill}"
    backgroundColor: "rgba(255,255,255,0.15)"
  hp-bar-fill:
    rounded: "{rounded.pill}"
    transition: "width 0.6s cubic-bezier(0.32, 0.72, 0, 1)"
  hp-bar-fill-heal:
    backgroundColor: "{colors.battle-heal}"
  hp-bar-fill-damage:
    backgroundColor: "{colors.battle-attack}"
---

# AutoChess 设计系统

> Poker AutoChess — 扑克自走棋 Apple HIG 风格 · Pixel Candy 可爱像素配色 · 樱花粉浅色主题
>
> Based on Apple Human Interface Guidelines · visionOS Glass aesthetic · Sakura Pink · Pixel Candy
>
> **CSS Variables:** `src/styles/global.scss` · **Design Rules:** `.claude/rules/apple-hig-design.md`
> **Visual Preview:** `design-preview.html` · **Token Map:** 见下方各章节

---

## 1. 视觉主题与氛围

### 1.1 设计哲学

| 维度 | 定位 |
|------|------|
| **风格** | Apple HIG 浅色毛玻璃 + Pixel Candy 可爱像素调味 |
| **氛围** | 温暖、甜美、精致——樱花粉 `#fdf0f5` 为基底，珊瑚粉强调色 |
| **密度** | 舒适留白，三栏宽屏布局（1920×1080+ 目标），信息层级清晰 |
| **目标人群** | PC 扑克/自走棋玩家 + 像素风格爱好者 |

### 1.2 核心视觉语言

> **"Apple HIG 骨架 + Pixel Candy 像素调味"** —— 核心交互保持 visionOS 玻璃态和 Spring 弹簧曲线，仅在游戏内标题 / 星级 / 数值反馈层面加入像素元素。

| 层面 | 策略 | 说明 |
|------|------|------|
| 🅰 骨架 | **Apple HIG 浅色毛玻璃** | 面板半透明 `rgba(255,245,240,0.78)` + `blur(24px)` |
| 🅱 色彩 | **樱花粉基底** | `#fdf0f5` 页面背景，珊瑚粉 `#ff7a8a` 强调 |
| 🅲 像素调味 | **选择性使用** | 游戏大标题/结算用 Press Start 2P（≥18px）；数字用 VT323 |
| 🅳 动画 | **Spring 主 + Steps 次** | 交互用 `var(--spring)`，翻牌/升级用 `steps(4)` |
| 🅴 布局 | **PC 优先三栏** | 左 340px + 中 flex:1 + 右 300px，水平充分利用 |

### 1.3 页面架构

```
┌──────────────┬──────────────────────────────────┐
│  左栏 340px   │        中栏 flex: 1              │
│ ──────────── │ ┌── shop-area ────────────────┐ │
│ 📅第X天 🏆    │ │ 🛒 购物 / 🌙 夜晚+⚔️匹配按钮 │ │
│ 💎HP 🪙金    │ └────────────────────────────┘ │
│ ──────────── │ ┌── board-area ──────────────┐ │
│ 🐱英雄头像    │ │ [0][1][2][3][4]             │ │
│ ──────────── │ │ [5][6][7][8]                │ │
│ 流派面板      │ └────────────────────────────┘ │
│ ──────────── │                                 │
│ [仓库切换]    │        右栏 (HP/牌型预览)        │
└──────────────┴──────────────────────────────────┘
```

设计原则：
- **目标分辨率 1920×1080+**，16:9 适配，兼容 1440p/4K
- **水平三栏布局** 充分利用宽屏空间
- **卡牌尺寸 `clamp(90px, 7.2vw, 155px)`** 基于视口比例
- **禁用 safe-area / touch-min / 移动端 viewport** — PC only

---

## 2. 色彩系统

### 2.1 背景 & 表面（🌸 Sakura Pink）

| Token | 色值 | 用途 |
|-------|------|------|
| `bg` | `#fdf0f5` | 🏠 页面背景 — 樱花粉底色 |
| `surface` | `rgba(255,245,240,0.85)` | 🪟 标准面板 — 暖粉白半透明 |
| `surface-alt` | `rgba(245,235,235,0.80)` | 🔲 侧栏/变体面板 |
| `surface-raised` | `#fff8fa` | ⬆️ 悬浮层 — 近乎白色 |

### 2.2 品牌 & 强调色

| Token | 色值 | 用途 |
|-------|------|------|
| `primary` | `#ff7a8a` | 🎀 珊瑚粉 — 主按钮、选中态、强调 |
| `primary-hover` | `#ff95a3` | 主色 hover |
| `secondary` | `#d4a0f0` | 💜 柔薰衣草 — 次要按钮 |
| `secondary-hover` | `#e0b8f8` | 次要 hover |
| `accent` | `#fbbf24` | ⭐ 暖黄 — 链接、高亮、金色点缀 |

### 2.3 语义色

| Token | 色值 | 用途 |
|-------|------|------|
| `success` | `#34d399` | ✅ 薄荷绿 — 成功/治疗 |
| `success-deep` | `#059669` | ✅ 深翡翠绿 — 浅底上成功/治疗文字（结算面板） |
| `warning` | `#fbbf24` | ⚠️ 暖黄 — 警告 |
| `error` | `#e86868` | ❌ 暖红 — 错误/伤害（浅底适配） |
| `gold` | `#fbbf24` | 🌟 金色点缀 / VS / 结算 |
| `silver` | `#c0c0c0` | 🔘 银色 rank/次要 |

### 2.4 花色（4 色鲜明）

| 花色 | Token | 色值 | 渲染 |
|------|-------|------|------|
| ♥ Heart | `suit-heart` | `#ff7a8a` | 珊瑚粉 |
| ♦ Diamond | `suit-diamond` | `#60a5fa` | 宝石蓝 |
| ♠ Spade | `suit-spade` | `#1c1c2a` | 墨黑 |
| ♣ Club | `suit-club` | `#34d399` | 薄荷绿 |

### 2.5 文本色阶

| Token | 色值 | 用途 |
|-------|------|------|
| `text` | `#4a3548` | 📝 主文字 — 深暖紫灰 |
| `text-dim` | `#b098a0` | 🔇 次要文字 — 暖灰 |

### 2.6 战斗语义色

| Token | 色值 | 用途 |
|-------|------|------|
| `battle-heal` | `#34d399` | 💚 治疗飘字 / HP 恢复 |
| `battle-shield` | `#60a5fa` | 🔵 护盾飘字 / 盾条 |
| `battle-attack` | `#ff7a8a` | 🔴 攻击飘字 / 伤害 |
| `battle-dot` | `#34d399` | 🟢 DoT 飘字 / 中毒 |

### 2.7 星级辉光

| 星级 | 辉光效果 |
|------|---------|
| ★ Iron | `0 0 6px rgba(150,150,150,0.3)` |
| ★★ Silver | `0 0 8px rgba(192,192,192,0.5)` |
| ★★★ Gold | `0 0 12px rgba(251,191,36,0.6)` |
| ★★★★ Rainbow | `0 0 16px rgba(255,122,138,0.5), 0 0 24px rgba(192,132,252,0.5)` |

### 2.8 色彩使用原则

- **樱花粉 `bg` 是页面基底**，所有面板在其上半透明叠加
- **珊瑚粉 `primary` 用于主要交互**（按钮/选中/拖拽高亮）
- **金色 `gold` 节制使用** — 仅 VS / 星级 / 结算 / 牌型判定
- **三栏用不同底色透光区分** — 左紫/中蓝绿/右深紫
- **顶栏不用毛玻璃**，用暖粉实心底 `rgba(245,235,230,0.82)`
- **花色颜色鲜明化**，♥#ff7a8a / ♦#fbbf24 / ♠#818cf8 / ♣#34d399

---

## 3. 排版体系

### 3.1 字体栈

```css
font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text',
  'Segoe UI', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', sans-serif;
```

- System-native 字体栈，Apple SF Pro 优先
- 中文回退：PingFang SC / Microsoft YaHei / Noto Sans SC

### 3.2 完整字号层级

| Token | 字体 | 字号 | 字重 | 行高 | 用途 |
|-------|------|------|------|------|------|
| `heading-xl` | SF Pro | `clamp(24px, 1.8vw, 36px)` | 700 | 1.2 | Hero / 大数字 |
| `heading-lg` | SF Pro | `clamp(18px, 1.3vw, 24px)` | 700 | 1.3 | 区块标题 |
| `body-medium` | SF Pro | `clamp(15px, 1vw, 18px)` | 500 | 1.5 | 中等强调 |
| `body` | SF Pro | `clamp(14px, 0.9vw, 17px)` | 400 | 1.6 | 正文 |
| `body-bold` | SF Pro | `clamp(14px, 0.9vw, 17px)` | 600 | 1.6 | 强调正文 |
| `button` | SF Pro | `clamp(13px, 0.8vw, 16px)` | 500 | 1 | 按钮 |
| `small` | SF Pro | `clamp(12px, 0.7vw, 14px)` | 400 | 1.4 | 提示/次要 |
| `mini` | SF Pro | `clamp(11px, 0.6vw, 13px)` | 400 | 1.3 | 标签/badge |

### 3.3 像素字体（Pixel Candy）

| Token | 字体 | 字号限制 | 用途 |
|-------|------|---------|------|
| `pixel-heading` | `'Press Start 2P', cursive` | **≥18px** | 胜负标题、牌型、星级 |
| `pixel-mono` | `'VT323', monospace` | 任意 | HP/金币/统计数字 |

**使用规则：**
- Press Start 2P — 仅显示用途（"胜利！"、"败北"、牌型名称）
- VT323 — 数字专用（HP/金币/统计/战斗时长）
- 中文内容、按钮文字、面板标题 **不应用像素字体**
- 通过 Google Fonts CDN 加载

### 3.4 字重

| 值 | 用途 |
|----|------|
| 400 | 正文 |
| 500 | 按钮、中等强调 |
| 600 | 强调文本、标签 |
| 700 | 标题、HP 数字、金币 |

---

## 4. 布局与间距

### 4.1 网格体系

```
CSS Grid 三栏: grid-template-columns: 340px 1fr 300px
或双栏:        grid-template-columns: 340px 1fr
```

### 4.2 卡牌尺寸

| Token | CSS | @1920px |
|-------|-----|---------|
| 卡牌宽 | `clamp(90px, 7.2vw, 155px)` | ~138px |
| 卡牌高 | `calc(var(--card-width) * 43 / 33)` | ~180px |

### 4.3 间距体系

| Token | CSS | @1920px | 用途 |
|-------|-----|---------|------|
| `tiny` | `clamp(4px, 0.3vw, 8px)` | ~6px | 微间距、badge |
| `small` | `clamp(6px, 0.5vw, 12px)` | ~10px | 卡牌网格间隙 |
| `medium` | `clamp(10px, 0.8vw, 16px)` | ~15px | 面板间距 |
| `large` | `clamp(12px, 1vw, 20px)` | ~19px | 大区块分隔 |
| `section` | `clamp(16px, 1.5vw, 28px)` | ~29px | 区域内边距 |

### 4.4 游戏板布局（9 格）

```
           布局:
     [0]     [1]     [2]
     [3]     [4]     [5]
     [6]     [7]     [8]

  Fixed 9-slot array, null = empty.
  CSS: flex row, center-aligned, gap var(--gap-small).
```

### 4.5 战斗镜像布局

```
     ┌─── Opponent (above VS) ───┐
     │ [card] × 9                 │
     └────────────────────────────┘

              ⚔️ VS ⚔️

     ┌─── Player (below VS) ─────┐
     │ [card] × 9                 │
     └────────────────────────────┘

  HP bars on outer sides.
  Wind-up / hit / stagger per slot.
```

### 4.6 留白原则

- 所有尺寸使用 `clamp(MIN, PREFERRED, MAX)`，禁止固定 px
- 1920×1080 是主目标分辨率
- 禁用 safe-area / touch-min / env() 等移动端样式

---

## 5. 深度与层级

### 5.1 毛玻璃系统（🌸 Sakura Pink）

| Token | 值 | 用途 |
|-------|-----|------|
| `glass-bg` | `rgba(255,245,240,0.78)` | 默认面板（暖粉白） |
| `glass-bg-alt` | `rgba(245,235,230,0.72)` | 侧栏变体 |
| `glass-border` | `rgba(180,100,120,0.15)` | 面板边框 |
| `glass-border-hover` | `rgba(180,100,120,0.28)` | 悬停边框 |
| `glass-blur` | `24px` | 标准模糊 |
| `glass-blur-heavy` | `40px` | 弹窗模糊 |

**使用模式：**
```css
.panel {
  background: var(--glass-bg);
  backdrop-filter: blur(var(--glass-blur));
  border: 1px solid var(--glass-border);
}
```

### 5.2 Elevation 阴影体系

| Token | 值 | 用途 |
|-------|-----|------|
| `elevation-1` | `0 1px 3px rgba(120,60,60,0.08)` | 卡片、浅层 |
| `elevation-2` | `0 4px 12px rgba(120,60,60,0.12)` | 悬停元素 |
| `elevation-3` | `0 8px 28px rgba(120,60,60,0.18)` | 下拉、toast |
| `elevation-4` | `0 16px 48px rgba(120,60,60,0.25)` | 弹窗最高层 |

遵循 Apple HIG Depth 原则：越高元素阴影越深。

### 5.3 层次结构

```
z-index 体系:
  Base (1):     页面背景
  Surface (10):  面板、卡牌
  Hover (20):    悬停提升
  Overlay (50):  遮罩
  Modal (100):   弹窗
  Toast (200):   提示消息
```

---

## 6. 组件样式

### 6.1 毛玻璃面板（核心容器）

```
┌──────────────────────────┐
│                          │
│   任意内容                │  background: glass-bg
│                          │  backdrop-filter: blur(24px)
│                          │  border: 1px glass-border
│                          │  border-radius: 14px
└──────────────────────────┘
```

### 6.2 按钮系统

| 变体 | 类名 | 背景 | 文字 | 圆角 |
|------|------|------|------|------|
| 默认 | `.ac-btn` | `secondary (#d4a0f0)` | 白色 | 10px |
| 主要 | `.ac-btn--primary` | `primary (#ff7a8a)` | 白色 | 10px |
| 小号 | `.ac-btn--small` | 同上 | 同上 | 8px |
| 大号 | `.ac-btn--lg` | 同上 | 同上 | 14px |

| 状态 | 变换 | 阴影 |
|------|------|------|
| 默认 | — | 无 |
| Hover | `translateY(-2px)` | elevation-2 |
| Active | `scale(0.96)` | elevation-1 |
| Disabled | — | 35% 不透明度 |

过渡：`0.25s cubic-bezier(0.32, 0.72, 0, 1)`

### 6.3 卡牌插槽

| 属性 | 值 |
|------|-----|
| 宽 | `clamp(90px, 7.2vw, 155px)` |
| 高 | `calc(var(--card-width) * 43 / 33)`（匹配像素卡 43:33 素材）|
| 圆角 | `clamp(6px, 0.5vw, 10px)` |
| 阴影 | elevation-1 |
| Hover | `translateY(-6px) scale(1.08)` + elevation-3 + 白色辉光 |
| 选中 | `translateY(-14px) scale(1.04)` + crimson 阴影 + 白色轮廓 |
| 空位 | `1px dashed rgba(180,100,120,0.20)` |
| 过渡 | `0.35s var(--spring)` |

卡牌渲染顺序：
1. PNG 素材（`public/assets/images/cards/{number}_{suit}.png`）
2. 加载失败 → 文字回退（数字 + 花色符号）

> **像素卡边框特殊规则：** `.is-pixel` 模式下，卡牌图片本身已含 2px 边框，
> CSS 的 `border`/`outline` 全部移除（`border: none !important`），
> 仅保留 `transform` 上浮和 `box-shadow` 辉光效果。
> 选中态和 hover 态均不依赖边框颜色，改用阴影差异。

### 6.4 星级边框系统

| 星级 | 辉光 | 边框 | 粒子效果 |
|------|------|------|---------|
| ★ | `glow-iron` | 1px solid rgba(150,150,150,0.3) | 无 |
| ★★ | `glow-silver` | 1px solid rgba(200,200,200,0.5) | 光扫 0.8s |
| ★★★ | `glow-gold` | 2px solid rgba(251,191,36,0.5) | 7 金色粒子 |
| ★★★★ | `glow-rainbow` | conic-gradient 动画 | 14 彩色粒子 + 光谱扫描 |

边框使用 CSS `@property --angle` + `conic-gradient` 实现彩虹旋转。

### 6.5 输入框

| 状态 | 边框 | 阴影 |
|------|------|------|
| 默认 | 1px solid glass-border | 无 |
| Focus | `1px solid primary (#ff7a8a)` | `0 0 0 3px rgba(233,69,96,0.1)` |

圆角 10px，Apple 风格大圆角。

### 6.6 HP 条

HP 条填充分为两色：攻击伤害用 `primary` (`#ff7a8a`) / 治疗恢复用 `success` (mint)

- 高度：`clamp(12px, 0.8vw, 18px)`
- 圆角：pill (9999px)
- 颜色：恢复 `success` (mint) / 伤害 `primary` (coral)
- 过渡：`width 0.6s var(--spring)`
- 条形动画：`0.15s linear` 实时护盾更新

### 6.7 交互状态

| 交互 | 效果 |
|------|------|
| Focus-visible | 2px solid `primary`, offset 2px |
| Hover（所有可交互元素必须支持） | `translateY(-2px)` + 阴影加深 |
| Active | `scale(0.96)` |
| 拖拽目标 | 珊瑚粉 outline `rgba(255,122,138,0.3)` + tint |
| 拖拽源 | 不透明度 0.5 |

### 6.8 滚动条（Apple 细条）

```css
::-webkit-scrollbar { width: 6px; height: 6px; }
::-webkit-scrollbar-thumb { background: rgba(120,60,60,0.15); border-radius: 3px; }
```

---

## 7. 动画与过渡

### 7.1 弹簧曲线

| Token | 值 | 用途 |
|-------|-----|------|
| `--spring` | `cubic-bezier(0.32, 0.72, 0, 1)` | 所有标准交互过渡 |
| `--spring-slow` | `cubic-bezier(0.34, 0.78, 0, 1)` | 较慢、更从容 |
| `--spring-bounce` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | 弹跳、俏皮 |

**禁止**使用 `ease` / `ease-in-out` / `linear` 作动画曲线。

### 7.2 关键帧动画

| 名称 | 效果 | 时长 |
|------|------|------|
| `springIn` | 出现 `scale(0.9→1.03→1)` | 0.35s |
| `fadeIn` | 淡入 | 0.3s |
| `slideUp` | 上移 + 淡入 | 0.35s |
| `pulse` | 呼吸脉动 | 2s infinite |

### 7.3 像素步进动画（Pixel Candy）

| Token | 值 | 用途 |
|-------|-----|------|
| `--pixel-step-2` | `steps(2, end)` | HP 跳动 |
| `--pixel-step-3` | `steps(3, end)` | 星级升级 |
| `--pixel-step-4` | `steps(4, end)` | 翻牌/结算/金币弹出 |
| `--pixel-step-8` | `steps(8, end)` | 较平滑的复古过渡 |

### 7.4 GSAP 动画（战斗系统）

| 动画 | 触发 | 详情 |
|------|------|------|
| 卡牌入场交错 | mount | 对手 `y:-60→0` stagger 0.05s；我方 `y:60→0` stagger 0.05s |
| VS 文字 | mount | `scale:0.5→1` delay 0.3s |
| 攻击前摇蓄力 | 攻击 | 星级缩放发光 |
| 命中特效 | 命中 | 花色差异化（♥星尘/♦六边形/♠扫切/♣火星）|
| 伤害数字合并 | 0.4s 窗口 | 同卡同类伤害合并为大字 |
| 瀑布错帧 | slot × 8ms | 各槽位战斗节奏微偏移 |
| 购买合成 | 购买 | 6 阶段 GSAP 飞入→辉光→爆裂→粒子→弹入→光晕 |

### 7.5 过渡原则

- 交互元素：`0.25s var(--spring)`
- HP 条：`0.6s var(--spring)`
- 像素步进仅用于游戏内数值反馈和装饰动画
- 面板出现、拖拽交互、战斗入场保持 `var(--spring)` 弹簧曲线

---

## 8. 宜与忌

### ✅ 宜

| # | 规则 |
|---|------|
| 1 | **所有面板必须用毛玻璃** — `glass-bg` + `blur(24px)`，不纯色填充 |
| 2 | **所有动画用 Apple Spring** — `var(--spring)`，不用 ease |
| 3 | **弹窗出现用 `springIn`** — `0.35s var(--spring)` |
| 4 | **阴影用 elevation 体系** — 禁止手写 shadow 值 |
| 5 | **字体栈用 SF Pro 优先** — 中文回退 PingFang SC |
| 6 | **按钮用 10px 圆角** — Apple 风格，大按钮 14px |
| 7 | **输入框 focus 用珊瑚粉光晕** — `0 0 0 3px rgba(233,69,96,0.1)` |
| 8 | **PNG 素材优先** — `cards/{number}_{suit}.png`，文字回退 |
| 9 | **所有尺寸用 `clamp()`** — 禁止固定 px 宽高 |
| 10 | **PC hover 态必须存在** — `scale(1.05)` + 阴影加深 |

### ❌ 忌

| # | 规则 |
|---|------|
| 1 | **不要用纯色填充面板** — 顶栏 `bg` 实心底例外 |
| 2 | **不要用 ease / ease-in-out** — 一律用 `var(--spring)` |
| 3 | **不要手写 shadow** — 用 elevation-1 到 elevation-4 |
| 4 | **不要用 8px 按钮圆角** — 用 10px（Apple 风格）|
| 5 | **不要在正文/中文用像素字体** — 仅限游戏内标题和数字 |
| 6 | **像素字体不覆盖中文** — 中文始终回退系统字体 |
| 7 | **大段正文不要用像素字体** — 可读性灾难 |
| 8 | **不要混用毛玻璃和纯色风格** — 保持一致性 |
| 9 | **卡牌容器比例保持 43:33（1.303）** — 匹配像素卡素材 |
| 10 | **不要忘记 preload 卡牌 PNG** — `asset-preloader.ts` 同步更新 |

---

## 9. 响应式行为

### 9.1 断点体系

本项目的目标分辨率是 **1920×1080+**，PC 优先设计，非传统响应式。

| 场景 | 说明 |
|------|------|
| 目标 | 1920×1080（100%），兼容 1440p / 4K |
| 策略 | 所有尺寸 `clamp()` 基于视口宽度 |
| 禁项 | safe-area / touch-min / 移动端 viewport |

### 9.2 字号缩放

| Token | @1080p (100%) | @1440p | @4K |
|-------|---------------|--------|-----|
| `heading-xl` | 35px | 26px | — |
| `heading-lg` | 25px | 19px | — |
| `body` | 17px | 13px | — |
| `card-width` | 138px | 104px | — |

### 9.3 布局适配

```
三栏:           左 340px | 中 flex:1 | 右 300px
极窄 (<1400px):  左 280px | 中 flex:1 | 右 240px (clamp 收缩)
```

---

## 10. Agent Prompt Guide

### 10.1 颜色快速参考

```
背景:        #fdf0f5 (樱花粉) · glass: rgba(255,245,240,0.78) + blur(24px)
品牌:        #ff7a8a (珊瑚粉) · #d4a0f0 (薰衣草) · #fbbf24 (暖金)
文本:        #4a3548 (深暖紫灰) · dim: #b098a0
花色:        ♥#ff7a8a · ♦#fbbf24 · ♠#818cf8 · ♣#34d399
战斗:        heal #34d399 · shield #60a5fa · attack #ff7a8a · dot #a78bfa
成功/警告/错误: #34d399 / #fbbf24 / #e86868
阴影:        elevation-1~4 (暖棕 rgba(120,60,60) 系列)
```

### 10.2 字体快速参考

```
系统字体:    -apple-system, 'SF Pro Display', 'SF Pro Text', 'PingFang SC'
像素标题:    'Press Start 2P', cursive (≥18px, 仅游戏内标题/星级/结算)
像素数字:    'VT323', monospace (HP/金币/统计数值)
```

### 10.3 即用提示词

> **创建一个毛玻璃面板（AutoChess 风格）：**
>
> 1. 使用 `background: var(--glass-bg)` + `backdrop-filter: blur(var(--glass-blur))`
> 2. 边框 `1px solid var(--glass-border)`，圆角 `var(--radius-panel)` 14px
> 3. 出现动画 `animation: springIn 0.35s var(--spring)`
> 4. 阴影 `var(--elevation-2)`

> **创建一个游戏卡牌组件：**
>
> 1. 容器宽 `var(--card-width)`，高 `calc(var(--card-width) * 43 / 33)`
> 2. 圆角 `var(--radius-card)`，背景加载卡牌 PNG
> 3. 星级辉光根据 rank 应用 `glow-iron/silver/gold/rainbow`
> 4. Hover 态 `transform: scale(1.05)` + `elevation-2`
> 5. 数字用 VT323，星级图标用 Press Start 2P

> **创建一个 CTA 按钮：**
>
> 1. 使用 `.ac-btn--primary`，背景 `var(--color-primary)` `#ff7a8a`
> 2. 文字白色，圆角 `var(--radius-btn)` 10px
> 3. Hover: `translateY(-2px)` + `var(--elevation-2)` 阴影
> 4. Active: `scale(0.96)`
> 5. 过渡 `0.25s var(--spring)`

---

## 附录 A: SCSS Mixin 系统

位于 `src/styles/_mixins.scss`，所有组件 SCSS 通过 `@use '../../styles/mixins' as *;` 导入。

| Mixin | 参数 | 效果 | 使用者 |
|-------|------|------|--------|
| `glass-panel($blur, $bg)` | blur (默认 --glass-blur), bg | 完整毛玻璃声明 | Header, sidebar, sections, cards |
| `card-row($gap)` | gap (默认 clamp) | 水平 flex 卡牌布局 | Board, shop, battlefield |
| `empty-slot($border-color)` | border-color | 虚线空位 | Board, shop, battlefield |
| `spring-transition($properties, $duration)` | properties, duration (默认 0.25s) | Apple spring 过渡 | 所有交互元素 |
| `appear-spring($duration)` | duration (默认 0.35s) | springIn 动画 | 面板、按钮、项目 |
| `drag-hover-glow` | — | 珊瑚粉 outline + tint | Board, warehouse, shop |
| `gold-accent` | — | 金色 + 深阴影 | 牌型标签、标题 |
| `tabular-numbers` | — | tabular-nums | 所有动态数字 |
| `section-title` | — | 标准区块标题 | Shop title |

## 附录 B: ACSS 工具类

位于 `src/styles/_utilities.scss`，直接在 TSX className 中使用。

| 类名 | 效果 |
|------|------|
| `.text-gold` | 金色文字 |
| `.text-dim` | 灰色次要文字 |
| `.text-tabular` | 等宽数字 |
| `.text-balance` | 平衡换行 |
| `.flex-center` | flex + center |
| `.flex-between` | flex + space-between |
| `.appear-spring` | 弹簧入场动画 |
| `.truncate` | 省略号溢出 |

## 附录 C: 战斗花色语义

| 花色 | 命中特效 | 飘字颜色 |
|------|---------|---------|
| ♥ Heart | 星尘粒子 (pink) | `battle-heal` #34d399 |
| ♦ Diamond | 六边形碎片 (gold) | `battle-shield` #60a5fa |
| ♠ Spade | 扫切线 (purple-blue) | `battle-attack` #ff7a8a |
| ♣ Club | 火星爆发 (green) | `battle-dot` #34d399 |

## 附录 D: 像素调味对照表

| 组件 | 像素字体 | 步进动画 | 说明 |
|------|---------|---------|------|
| AcTopBar HP/金币 | ✅ VT323 | — | 数字用像素等宽 |
| AcHandPreview 牌型 | ✅ VT323 | — | 小字号不上 Press Start 2P |
| AcCardSlot 星级 | ✅ VT323 | ✅ steps(3) | 小字号用 VT323 |
| AcBattleSettlement | ✅ Press Start 2P (≥22px) | ✅ steps(4) | 大标题保留 |
| AcShopPanel 商品 | ✅ VT323 | ✅ steps(4) | 价格 + 翻牌 |
| 按钮/面板/菜单 | ❌ 系统字体 | ❌ Spring | 保持可读性 |
| 中文内容 | ❌ PingFang SC | — | 像素字体不覆盖中文 |

---

> **格式参考：** [awesome-design-md](https://github.com/VoltAgent/awesome-design-md)  
> **基于：** Apple Human Interface Guidelines · AutoChess Poker Mode · Pixel Candy  
> **CSS 变量源：** `src/styles/global.scss` · **设计规则：** `.claude/rules/apple-hig-design.md`  
> **最后更新：** 2026-07-30
