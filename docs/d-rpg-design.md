---
version: alpha
name: Disney Pixel RPG
description: 迪士尼像素 RPG 官网 — 16-bit 像素怀旧风，青色品牌主调，白底色彩块拼接设计

colors:
  # ── 品牌核心色（青色系）──
  brand-primary: "#1fc7d6"
  brand-secondary: "#46b2d0"
  brand-tertiary: "#4eaa95"
  brand-dark: "#333333"

  # ── 6 大色块（系统/角色区块主色）──
  block-pink: "#f985d2"
  block-yellow: "#f5d10e"
  block-red: "#f2493f"
  block-blue: "#6fcbf5"
  block-green: "#5fe14a"
  block-teal: "#1fc7d6"

  # ── 色块衍生的浅色变体（背景/悬停）──
  block-pink-light: "#ff8fd9"
  block-yellow-light: "#fff500"
  block-red-light: "#ff3a2e"
  block-blue-light: "#a0e2ff"
  block-green-light: "#6eee59"
  block-teal-light: "#a1ebfc"

  # ── 角色卡片背景色（浅色各色块）──
  card-bg-pink: "#ffe3f2"
  card-bg-yellow: "#fcffdf"
  card-bg-red: "#ffdcdc"
  card-bg-blue: "#e2f6ff"
  card-bg-green: "#d7ffd0"
  card-bg-teal: "#c6fffa"
  card-bg-purple: "#f2e9ff"
  card-bg-gray: "#cee1e6"

  # ── 阴影色（像素硬阴影专用）──
  shadow-light-teal: "#dffff5"
  shadow-gray-teal: "#cee1e6"
  shadow-black: "rgba(0, 0, 0, 0.18)"

  # ── 界面表面色（白底为主）──
  surface-page: "#ffffff"
  surface-card: "#ffffff"
  surface-overlay: "rgba(255, 255, 255, 0.9)"
  surface-glass: "rgba(255, 255, 255, 0.94)"

  # ── 导航色（青色品牌色）──
  nav-bg: "#1fc7d6"
  nav-text: "#ffffff"
  nav-current: "#1fc7d6"
  nav-current-bg: "#ffffff"

  # ── 文本色阶 ──
  text-primary: "#333333"
  text-secondary: "#666666"
  text-on-brand: "#ffffff"
  text-muted: "rgba(51, 51, 51, 0.2)"

  # ── 装饰色 ──
  border-light: "rgba(255, 255, 255, 0.5)"
  deco-teal: "#1fc7d6"
  deco-teal-light: "#46b2d0"
  deco-teal-dark: "#4eaa95"

  # ── 渐变定义 ──
  gradient-release: "linear-gradient(180deg, #2fcdc9 50%, #3bb2af 50%)"
  gradient-rainbow: "linear-gradient(90deg, #ffdcdc -1.15%, #fcffdf 25.75%, #e8fffb 53%, #f2e9ff 81.56%, #ffe3f2 105.05%)"

  # ── 语义色（SNS/动作）──
  facebook-blue: "#1434a6"
  instagram-start: "#ff543e"
  instagram-end: "#c837ab"
  x-gray: "#464646"

typography:
  # ── 像素显示字体（品牌核心）──
  display-hero:
    fontFamily: "'Pixelify Sans', sans-serif"
    fontSize: "10rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "0.04em"
  display-title:
    fontFamily: "'Pixelify Sans', sans-serif"
    fontSize: "clamp(5rem, 6.7567567568vw, 10rem)"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "0.04em"
  display-subtitle:
    fontFamily: "'Pixelify Sans', sans-serif"
    fontSize: "4rem"
    fontWeight: 700
    lineHeight: 1.6
    letterSpacing: "0"

  # ── 系统正文（多语言）──
  heading-lg:
    fontFamily: "'Noto Sans TC', 'Noto Sans', 'Noto Sans JP', 'Noto Sans KR', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "5.4rem"
    fontWeight: 700
    lineHeight: 1.9
    letterSpacing: "0.04em"
  heading-md:
    fontFamily: "'Noto Sans TC', 'Noto Sans', 'Noto Sans JP', 'Noto Sans KR', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "4.8rem"
    fontWeight: 700
    lineHeight: 1.85
    letterSpacing: "0.04em"
  body-lg:
    fontFamily: "'Noto Sans TC', 'Noto Sans', 'Noto Sans JP', 'Noto Sans KR', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "1.6rem"
    fontWeight: 900
    lineHeight: 1.8
    letterSpacing: "0.04em"
  body-md:
    fontFamily: "'Noto Sans TC', 'Noto Sans', 'Noto Sans JP', 'Noto Sans KR', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "1.4rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0.02em"
  body-sm:
    fontFamily: "'Noto Sans TC', 'Noto Sans', 'Noto Sans JP', 'Noto Sans KR', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "1.2rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0.01em"

  # ── 像素导航 ──
  nav-link:
    fontFamily: "'Pixelify Sans', sans-serif"
    fontSize: "clamp(3.4rem, 5rem, 5rem)"
    fontWeight: 700
    lineHeight: 1.6
    letterSpacing: "0.06em"

  # ── 等宽数字 ──
  pixel-mono:
    fontFamily: "monospace, monospace"
    fontSize: "1.4rem"
    fontWeight: 400
    lineHeight: 1.4

rounded:
  none: "0px"
  sm: "4px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  xxl: "20px"
  full: "50%"

spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  xxl: "48px"
  xxxl: "64px"
  section: "clamp(80px, 13vw, 160px)"

components:
  # ── 按钮（App Store 风格）──
  button-appstore:
    backgroundColor: "{colors.brand-primary}"
    textColor: "{colors.text-on-brand}"
    rounded: "{rounded.md}"
    fontFamily: "'Noto Sans TC', sans-serif"
    fontSize: "1.4rem"
    fontWeight: 700

  # ── 像素硬阴影卡片（核心组件）──
  card-pixel:
    backgroundColor: "{colors.surface-card}"
    rounded: "{rounded.sm}"
    padding: "{spacing.lg}"
    border: "3px solid {colors.brand-dark}"
    boxShadow: "7px 7px 0 0 {colors.shadow-light-teal}"
  card-pixel-hover:
    boxShadow: "7px 7px 0 0 {colors.shadow-light-teal}, 0 4px 8px 0 rgba(0,0,0,.18)"

  # ── 字符网格卡片 ──
  card-character:
    backgroundColor: "{colors.surface-card}"
    rounded: "{rounded.sm}"
    padding: "{spacing.sm}"
    border: "3px solid {colors.brand-dark}"
    boxShadow: "4px 4px 0 0 {colors.shadow-gray-teal}"
    transition: "box-shadow 0.3s"

  # ── 导航链接 ──
  nav-link:
    fontFamily: "'Pixelify Sans', sans-serif"
    fontSize: "3.4rem"
    fontWeight: 700
    lineHeight: 1.6
    letterSpacing: "0.06em"
    color: "{colors.nav-text}"

  # ── 系统标题 ──
  title-section:
    fontFamily: "'Pixelify Sans', sans-serif"
    fontSize: "10rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "0.04em"
    textTransform: "none"
  title-deco-corner:
    backgroundColor: "{colors.brand-primary}"
    width: "36px"
    height: "36px"

  # ── 区块色块面板 ──
  panel-block:
    backgroundColor: "rgba(255, 255, 255, 0.94)"
    rounded: "{rounded.none}"
    padding: "{spacing.xxl}"
    border: "none"

  # ── 发布横幅 ──
  banner-release:
    background: "{colors.gradient-release}"
    rounded: "{rounded.sm}"
    padding: "0.47vw 1.04vw 0.52vw 1.15vw"
---

# Disney Pixel RPG — 迪士尼像素 RPG 设计系统

> 本文档为 Disney Pixel RPG 官方网站（d-rpg.com/zh-tw/）的设计规范，遵循 awesome-design-md 格式规范。
>
> **色值声明：** 以下所有色值均通过解析官网 CSS（style.css?hash=5307997, 271KB）直接提取，为真实官方值。
> 游戏由 **GungHo Online Entertainment** 开发，**迪士尼**授权。
>
> **参考格式:** [awesome-design-md](https://github.com/VoltAgent/awesome-design-md)

---

## 1. 视觉主题与氛围

### 1.1 设计哲学

| 维度 | 定位 |
|------|------|
| **风格** | 16-bit 像素怀旧 + 白底色彩块拼接 + 硬阴影像素感 |
| **氛围** | 明亮、活泼、嘉年华式——大量色彩块在白色画布上跳跃 |
| **密度** | 大面积留白，区块化布局，每区一种主色调 |
| **目标人群** | 迪士尼粉丝 + 像素/RPG 怀旧玩家 + 休闲手游用户 |

### 1.2 核心视觉语言

> **"白色画布上的像素嘉年华"** —— 全白背景（`#ffffff`）上使用 6 种高饱和色块（粉/黄/红/蓝/绿/青）作为功能区块主题色，角色以白底黑框+硬阴影卡片展示，整体呈现像素时代的网页设计感。

关键特征：

- **白底 (`#fff`)** + 重复纹理背景图 (`bg_ptn.png`)
- **青色 (`#1fc7d6`)** 作为品牌锚色：导航栏、装饰角、标题高亮
- **像素硬阴影** (`7px 7px 0 0 #dffff5`) 取代 CSS 模糊阴影
- **6 色块系统** 区分不同功能区域和角色
- **右上滑出导航** 全青色面板 + Pixelify Sans 字体
- **SVG 像素装饰角** 点缀在标题和卡片四角
- **Hero 白底 swiper** 带 clip-path 阶梯形底边

### 1.3 页面结构

```
┌─────────────────────────────────────────────────┐
│ 右上角 hamburger → 青色全屏侧滑菜单               │
├─────────────────────────────────────────────────┤
│                                                 │
│  HERO: 纯白 swiper 区域 (clip-path 阶梯底边)      │
│  像素角色幻灯片 + 底部青色发布横幅                 │
│                                                 │
├─────────────────────────────────────────────────┤
│  MOVIE: 视频区域                                 │
├─────────────────────────────────────────────────┤
│  ABOUT: 标语(像素硬阴影框) + 8 角色网格            │
├─────────────────────────────────────────────────┤
│  STORY: 故事文本 + 场景图                         │
├─────────────────────────────────────────────────┤
│  SYSTEM: 3 系统介绍 (白底区块, 青色标题条)          │
├─────────────────────────────────────────────────┤
│  SPEC: 游戏规格信息                               │
├─────────────────────────────────────────────────┤
│  SNS: 社交链接 (Facebook/Instagram/X)             │
├─────────────────────────────────────────────────┤
│  FOOTER: 像素字体分享文字 + 版权信息               │
└─────────────────────────────────────────────────┘
```

---

## 2. 色彩系统

### 2.1 品牌核心色（青色系）

| Token | 色值 | 用途 |
|-------|------|------|
| `brand-primary` | `#1fc7d6` | 🌀 品牌主色 — 导航栏、装饰角、标题点缀 |
| `brand-secondary` | `#46b2d0` | 🔷 辅色 — 标题文字交替色、系统标题条 |
| `brand-tertiary` | `#4eaa95` | 🟩 深色变体 — 标题文字交替色 |
| `brand-dark` | `#333333` | ⬛ 文字、边框、卡片描边 |

### 2.2 6 大区块色块系统

网站使用了 6 种高饱和色彩作为不同角色/功能区块的身份色：

| 色块 | 主色 | 浅色变体 | 用途 |
|------|------|----------|------|
| 粉红 | `#f985d2` | `#ff8fd9`, `#ffe3f2` | 角色卡片 / 系统区块 |
| 黄色 | `#f5d10e` | `#fff500`, `#fcffdf` | 角色卡片 / 系统区块 |
| 红色 | `#f2493f` | `#ff3a2e`, `#ffdcdc` | 角色卡片 / 系统区块 |
| 淡蓝 | `#6fcbf5` | `#a0e2ff`, `#e2f6ff` | 角色卡片 / 系统区块 |
| 绿色 | `#5fe14a` | `#6eee59`, `#d7ffd0` | 角色卡片 / 系统区块 |
| 青色 | `#1fc7d6` | `#a1ebfc`, `#c6fffa` | 品牌/角色卡片/系统区块 |

### 2.3 页面表面色

| Token | 色值 | 用途 |
|-------|------|------|
| `surface-page` | `#ffffff` | 页面背景 + 重复纹理 `bg_ptn.png` |
| `surface-card` | `#ffffff` | 卡片/角色网格背景 |
| `surface-overlay` | `rgba(255, 255, 255, 0.9)` | 遮罩层 |
| `nav-bg` | `#1fc7d6` | 侧滑导航面板纯色背景 |

### 2.4 文本色

| Token | 色值 | 用途 |
|-------|------|------|
| `text-primary` | `#333333` | 正文主色 |
| `text-on-brand` | `#ffffff` | 青色背景上的文字 |
| `nav-text` | `#ffffff` | 导航链接文字 |

### 2.5 标题文字交替色（Pixelify Sans 彩虹）

在 `.sw-Title` 和 `.share-Text` 中，文字 span 按 4n 循环上色：

```
4n-1, 4n-3  →  #1fc7d6  (青色)
4n-2        →  #46b2d0  (浅青)
4n          →  #4eaa95  (深青)
```

### 2.6 阴影专用色

| Token | 色值 | 用途 |
|-------|------|------|
| `shadow-light-teal` | `#dffff5` | 像素硬阴影（浅青） |
| `shadow-gray-teal` | `#cee1e6` | 像素硬阴影（灰青） |
| `shadow-black` | `rgba(0,0,0,0.18)` | 下拉阴影 |

---

## 3. 排版体系

### 3.1 字体族策略

| 角色 | 字体 | 字重 | 应用场景 |
|------|------|------|---------|
| 🎮 **像素显示** | `'Pixelify Sans', sans-serif` | 700 | 导航、章节大标题、分享文字、关键展示 |
| 🏷️ **标签文字** | `'Onest', sans-serif` | 800 | 语言切换按钮 |
| 🌏 **系统正文** | `'Noto Sans TC', 'Noto Sans', 'Noto Sans JP', 'Noto Sans KR', 'Helvetica Neue', Arial, sans-serif` | 400–900 | 正文、说明、多语言回退 |
| 🔢 **等宽** | `monospace, monospace` | 400 | 数字（极少用） |

### 3.2 完整字号层级

| Token | 字体 | 字号 | 行高 | 字距 | 用途 |
|-------|------|------|------|------|------|
| `display-hero` | Pixelify Sans | `10rem` | 1.1 | `.04em` | 章节大标题（桌面） |
| `display-title` | Pixelify Sans | `clamp(5rem, 6.76vw, 10rem)` | 1.1 | `.04em` | 响应式章节标题 |
| `display-subtitle` | Pixelify Sans | `4rem` | 1.6 | `0` | 分享/底部文字 |
| `heading-lg` | Noto Sans | `5.4rem` | 1.9 | `.04em` | 大号标语 |
| `heading-md` | Noto Sans | `4.8rem` | 1.85 | `.04em` | 标语小号版 |
| `body-lg` | Noto Sans | `1.6rem` | 1.8 | `.04em` | 主要说明文字, weight 900 |
| `body-md` | Noto Sans | `1.4rem` | 1.6 | `.02em` | 正文 |
| `body-sm` | Noto Sans | `1.2rem` | 1.6 | `.01em` | 小字/注释 |
| `nav-link` | Pixelify Sans | `clamp(3.4rem, 5rem, 5rem)` | 1.6 | `.06em` | 导航项 |

### 3.3 字体加载策略

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>

<!-- Pixelify Sans — 像素显示字体 (weight 700) -->
<link href="https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@700&display=swap" rel="stylesheet">

<!-- Onest — 标签/按钮字体 (weight 800) -->
<link href="https://fonts.googleapis.com/css2?family=Onest:wght@800&display=swap" rel="stylesheet">

<!-- Noto Sans — 多语言正文 -->
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@100..900&family=Noto+Sans:wght@100..900&display=swap" rel="stylesheet">
```

### 3.4 排版规则

- **Pixelify Sans 是唯一像素字体**，非 Press Start 2P 或 VT323
- **章节标题字号极大**（`10rem`/160px），靠角落两个青色方块装饰
- **导航链接字距 0.06em** 增强像素感
- **正文 weight 900**（ExtraBold）在说明文字中反复使用，非常粗重
- **行高 1.8–1.9** 保证粗体长文本的可读性
- **Noto Sans 支持中日韩多语言**，body 按语言切换 `body.zh-tw` / `body.ko` / `body.ja`

---

## 4. 布局原则

### 4.1 页面架构

```
桌面端 (≥1025px):
┌───────────────────────────────────────────┐
│                   右上 hamburger           │
│                                           │
│   HERO (swiper 幻灯片, 白底, clip-path)     │
│   └── 发布横幅 (青色渐变 #2fcdc9→#3bb2af)  │
│                                           │
│   MOVIE (背景色块 + 视频)                   │
│                                           │
│   ABOUT                                    │
│   ├── 标语 (硬阴影像素框)                   │
│   └── 8 角色网格 (4×2)                     │
│                                           │
│   STORY (故事文本 + 场景图)                 │
│                                           │
│   SYSTEM (3 系统, 交错布局)                 │
│   左图右文 ↔ 右图左文                      │
│                                           │
│   SPEC (规格表)                            │
│                                           │
│   SNS (社交链接)                           │
│                                           │
│   FOOTER                                  │
│   └── Pixelify Sans 分享文字 + 版权         │
└───────────────────────────────────────────┘
```

### 4.2 内容宽度

| 断点 | 内容宽 | 设备 |
|------|--------|------|
| 桌面 ≥1481px | `1200px` | 宽屏 |
| 桌面 1025–1480px | `81.08vw` | 笔记本 |
| 移动端 ≤1024px | `89.58vw` | 平板/手机 |

### 4.3 响应式断点

| 断点 | 值 | 策略 |
|------|------|------|
| 桌面大 | `≥1480px` | 1200px 固定宽，大字号 |
| 桌面 | `1025–1479px` | vw 相对单位缩放 |
| 移动端 | `≤1024px` | vw 缩放 + 堆叠布局 |

> 注意：网站使用精确的 vw 单位进行等比缩放（`0.2702702703vw` 等高精度值），文字和间距在不同分辨率下精确按比例缩放。

### 4.4 留白策略

- **白色背景本身就是留白**，区块之间通过大 margin（`13vw+`）自然分隔
- 标题上下有充足呼吸空间（`padding: 80px 0` 级）
- 内容区域边距使用 `clamp` 或 vw 单位保证一致性
- 禁用紧贴边界的文字，所有容器保持内边距

---

## 5. 深度与层级

### 5.1 像素硬阴影系统（核心视觉特征）

该网站最独特的设计语言：**用硬偏移纯色阴影替代 CSS 模糊阴影**，模拟 16-bit 时代的像素投影。

| 层级 | 值 | 用途 |
|------|-----|------|
| 1 — 像素偏移 | `7px 7px 0 0 #dffff5` | 标语/高亮卡片，浅青色硬阴影 |
| 2 — 像素偏移 | `4px 4px 0 #cee1e6` | 角色卡片，灰色青色硬阴影 |
| 3 — 内阴影 | `6px 6px 8px 0 rgba(0,0,0,.06) inset` | 凹陷感 |
| 4 — 下拉阴影 | `0 4px 8px 0 rgba(0,0,0,.18)` | 浮动元素 |

### 5.2 毛玻璃系统

本网站**不使用**毛玻璃效果，而是使用纯白/纯色背景 + 半透明覆盖层。唯一接近的是系统区块的 `rgba(255,255,255,0.94)` 白底。

### 5.3 层次结构

| z-index | 元素 |
|---------|------|
| 1 | `.index-Hero` |
| 2 | 英雄装饰元素（左右浮动角色） |
| 3 | 发布横幅（`.hero-Release`） |
| 10+ | 内容区块 |

---

## 6. 组件样式

### 6.1 导航栏（侧滑菜单）

| 属性 | 值 |
|------|------|
| 背景 | `#1fc7d6`（满屏青色） |
| 位置 | 固定右侧，`transform: translateX(100%)` 隐藏 |
| 出现过渡 | `transform .3s` |
| 顶部/底部装饰线 | 虚线点状白色线 `linear-gradient(to right, #fff 4px, transparent 4px) repeat-x` |
| 菜单项 | Pixelify Sans, 700, `.06em` 字距, 白色 |
| 当前页 | 白色下划线动画（`scaleX(0)→1`） |

导航布局：
```
┌───────────────────────────┐
│  ✕  hamburger (青色底)    │
│                           │
│  TOP                      │  Pixelify Sans, white
│  MOVIE                    │  字距 .06em
│  ABOUT                    │  line-height 1.6
│  STORY                    │
│  SYSTEM                   │
│                           │
│  ─── SNS ───              │
│  [X] [Instagram] [FB]     │  SVG 白色图标
│                           │
│  LANGUAGE ▼               │
│  日本語 / English / ...    │  Onest 800
│                           │
│  上下白色虚线装饰线         │
└───────────────────────────┘
```

### 6.2 章节标题（`.sw-Title`）

| 属性 | 值 |
|------|-----|
| 字体 | `'Pixelify Sans', sans-serif`, 700 |
| 字号 | `10rem`（桌面）/ `6.76vw`（响应式） |
| 行高 | `1.1` |
| 字距 | `.04em` |
| 间距 | 标题左右各 `42px` 留白 |
| 装饰 | 左上 + 右下各一个青色 SVG 方块 |

装饰方块规格：
- 左上角：SVG 像素风格 L 形图标, `#1fc7d6`, `36px × 36px`
- 右下角：SVG 像素风格倒 L 形图标, `#1fc7d6`, `36px × 36px`

标题文字按 4n 循环上色（青色系渐变），制造像素彩虹感。

### 6.3 角色卡片网格

8 个角色展示在 4×2 网格中，每张卡片为：

```
┌──────────────────┐
│                  │
│   像素角色 SVG    │  白底 + 深色边框 (3px #333)
│   或 sprite      │  硬阴影 4px 4px 0 #cee1e6
│                  │
├──────────────────┤
│   角色名称        │  Noto Sans, 粗体
│   所属世界标签     │
└──────────────────┘
```

每张卡片有不同的浅色背景表示角色属性（`#ffe3f2`, `#fcffdf`, `#ffdcdc` 等）。

### 6.4 标语高亮框（像素框）

在 ABOUT 区域的关键标语使用装饰框突出：

| 属性 | 值 |
|------|-----|
| 背景 | `#ffffff` |
| 边框 | `3px solid #333333` |
| 硬阴影 | `7px 7px 0 0 #dffff5` |
| 圆角 | `4px` |
| 四角 | SVG 像素角装饰（深色裁剪图形） |

### 6.5 发布横幅

位于 Hero 下方，用于显示「预注册」或发布信息：

| 属性 | 值 |
|------|-----|
| 背景 | `linear-gradient(180deg, #2fcdc9 50%, #3bb2af 50%)` — 青色渐变 |
| 圆角 | 4px |
| 内边距 | `0.47vw 1.04vw 0.52vw 1.15vw` |
| 文字 | 白色 |

### 6.6 Hero 区域

| 元素 | 规格 |
|------|------|
| 背景 | `#ffffff`（纯白） |
| 内容 | Swiper 幻灯片（像素角色场景图） |
| 底边 | `clip-path` 阶梯状切割（多边形渐变） |
| 装饰 | 左右两侧浮动像素角色（绝对定位 PNG） |
| 阴影 | `drop-shadow(0 3.9vw 13vw rgba(0,0,0,.08))` |

### 6.7 SNS 链接

| 平台 | 背景 | 规格 |
|------|------|------|
| X (Twitter) | SVG 白图标 + 灰色边框 | svg viewBox 0 0 42 42 |
| Instagram | SVG 白图标 + 粉色边框 | gradient: 24deg #ff543e→#c837ab |
| Facebook | SVG 白图标 + 紫色边框 | 纯色 `#1434a6` |

### 6.8 语言切换器

| 属性 | 值 |
|------|-----|
| 按钮文字 | Onest, 800, `.06em` 字距, 白色 |
| 地球图标 | SVG mask, 白色 |
| 下拉箭头 | SVG mask, 白色, 旋转动画 |
| 语言选项 | 青色底 `#1fc7d6`, 白色文字, `rgba(255,255,255,.5)` 边框 |
| 当前语言 | 白底 `#fff`, 青色文字 `#1fc7d6` |
| 支持语种 | 日本語/English/Français/Italiano/Deutsch/Español/中文(繁体字)/한국어 |

---

## 7. 动画与过渡

### 7.1 过渡曲线

| 场景 | 属性 | 时长 | 曲线 |
|------|------|------|------|
| 导航打开 | `transform` | `.3s` | 默认 |
| 导航链接 hover | `transform`(下划线扩展) | `.3s` | 默认 |
| 语言切换器 hover | `background`, `border-color`, `color` | `.3s` | 默认 |

### 7.2 关键帧动画

CSS 中定义的关键动画效果：

```css
/* 导航链接悬停下划线扩展 */
.navigation-Item a::after {
  transform: translate(100%, -50%) scaleX(0);
  transform-origin: top left;
  transition: transform .3s;
}
.navigation-Item a:hover::after {
  transform: translate(100%, -50%) scaleX(1);
}

/* 语言切换箭头旋转 */
.language-Heading::after {
  transition: transform .3s;
}
.language.open .language-Heading::after {
  transform: rotate(180deg);
}
```

### 7.3 动画原则

- **简洁为主**，没有复杂 GSAP 式编排动画
- **交互反馈在 0.3s 内**（导航/链接 hover）
- **文字分裂动画**（`.js-Split`）靠 JS 实现字符分割 + 逐个淡入
- **Swiper 幻灯片** 用于 Hero 区域的角色轮播
- **滚动触发动画**（`.js-Scroll`、`.js-Parallax_Target`）— 视差滚动效果
- 禁用过度动画，内容呈现优先

---

## 8. 宜与忌

### ✅ 宜

| # | 规则 |
|---|------|
| 1 | **白底为主 (`#ffffff`)** — 让像素角色和色块成为视觉焦点 |
| 2 | **青色 (`#1fc7d6`) 作为品牌锚色** — 统一导航、装饰、标题点缀 |
| 3 | **像素硬阴影 (`7px 7px 0 0`) 替代模糊阴影** — 强化 16-bit 像素感 |
| 4 | **使用 6 色块系统区分功能** — 每区块/角色一个鲜明颜色 |
| 5 | **Pixelify Sans 作为唯一像素字体** — 导航、标题、品牌文字统一 |
| 6 | **标题四角青色方块装饰** — 章节标题的独特点缀 |
| 7 | **标题文字 4n 循环青色系上色** — 微妙的像素彩虹效果 |
| 8 | **导航全青面板 + 白色虚线装饰线** — 强烈的品牌色冲击 |
| 9 | **SVG 像素风格图标** — 保持像素主题一致性 |
| 10 | **多语言支持 Noto Sans** — 中日韩繁体字回退良好 |

### ❌ 忌

| # | 规则 |
|---|------|
| 1 | **不要使用模糊毛玻璃效果** — 本设计是纯色/纯白 + 像素硬阴影 |
| 2 | **不要在青色背景上使用青色文字** — 青色底只放白色文字 |
| 3 | **不要使用 Press Start 2P 或其他像素字体** — 只用 Pixelify Sans |
| 4 | **不要在角色卡片上使用大圆角** — 卡片 4px 圆角保持像素锐利感 |
| 5 | **不要使用深色背景** — 这是白底设计，非深色主题 |
| 6 | **不要在白色背景上使用白色阴影** — 阴影用 `#dffff5` 或 `#cee1e6` |
| 7 | **不要让导航项超过 5 个** — TOP/MOVIE/ABOUT/STORY/SYSTEM |
| 8 | **不要过度动画** — 设计以静态内容展示为主，动画是点缀 |
| 9 | **不要混用 CSS 模糊阴影和像素硬阴影** — 选择一种体系 |
| 10 | **不要在角色卡上叠加复杂花哨的背景** — 纯色背景 + 像素角色已足够 |

---

## 9. 响应式行为

### 9.1 断点体系

| 断点 | 宽度 | 策略 |
|------|------|------|
| 移动端 | `< 1025px` | vw 缩放 + 堆叠 + 小字号 |
| 桌面中 | `1025–1480px` | vw 相对单位 |
| 桌面宽 | `≥ 1481px` | 1200px 固定宽 + 固定字号 |

### 9.2 布局迁移

| 区域 | 移动端 ≤1024px | 桌面 1025–1480px | 桌面宽 ≥1481px |
|------|---------------|-----------------|----------------|
| Hero swiper | 全宽 + 阶梯底边 | vw 缩放 | 1200px 居中 |
| 角色网格 | 2 列 | 4 列 | 4 列 |
| 系统介绍 | 堆叠 | 交错双列（左图右文/右图左文） | 同上 + 1200px 居中 |
| 导航 | 全屏侧滑（移动端大字 5rem） | 全屏侧滑（3.4rem） | 全屏侧滑 |
| 发布横幅 | 相对定位流式 | 绝对定位底部 | 绝对定位 |

### 9.3 单位策略

网站大量使用**高精度 vw 单位**实现等比缩放：

```css
/* 桌面中断点 (1025-1480px): vw 精确缩放 */
font-size: 6.7567567568vw;
padding: 0.2702702703vw;
box-shadow: 0.472972973vw 0.472972973vw 0 0 #dffff5;

/* 移动端 (≤1024px): 大 vw 值 */
padding: 1.0416666667vw;
box-shadow: 0.9114583333vw 0.9114583333vw 0 0 #dffff5;
```

### 9.4 触摸优化

- 导航项大字号（`5rem` 移动端），手指点击无障碍
- Hamburger 菜单按钮尺寸充足
- 语言切换下拉交互

### 9.5 图片响应

| 场景 | 策略 |
|------|------|
| 角色像素 sprite | `background-image` + SVG + `contain` |
| 装饰元素 | 独立 PNG + `background-size: contain` |
| Hero 幻灯片 | Swiper + `img` 自适应 |

---

## 10. Agent Prompt Guide

### 10.1 颜色快速参考

```
品牌色:      #1fc7d6 (青色) · #46b2d0 · #4eaa95
页面背景:    #ffffff (白底) + bg_ptn.png 重复纹理
6 色块:      #f985d2 · #f5d10e · #f2493f · #6fcbf5 · #5fe14a · #1fc7d6
阴影:        7px 7px 0 0 #dffff5 (像素硬阴影)
文字:        #333333
导航:        青色底 #1fc7d6 + 白色文字
标题装饰:    36px 青色 SVG 方块在四角
像素字体:    'Pixelify Sans', sans-serif (weight 700)
标题字号:    10rem (桌面) / 6.76vw (响应)
导航字号:    3.4rem–5rem
正文:        'Noto Sans TC', sans-serif (1.6rem, 900 weight, 1.8 line-height)
卡片边框:    3px solid #333 + 4px 4px 0 #cee1e6 硬阴影
```

### 10.2 即用提示词

> **设计一个章节标题（Disney Pixel RPG 风格）：**
>
> 1. 使用 Pixelify Sans, weight 700, 字号 `10rem`, 字距 `.04em`
> 2. 标题左右留白 `42px`
> 3. 左上角和右下角各加一个 36px 青色 `#1fc7d6` 方块装饰（SVG mask）
> 4. 标题文字按 4n 循环：`4n-1/4n-3→#1fc7d6`, `4n-2→#46b2d0`, `4n→#4eaa95`

> **设计一个角色展示卡片：**
>
> 1. 白色背景 `#ffffff`
> 2. 边框 `3px solid #333333`，圆角 `4px`
> 3. 硬阴影 `4px 4px 0 0 #cee1e6`
> 4. 可选浅色背景（`#ffe3f2`, `#fcffdf` 等色块变体）
> 5. 角色像素图居中
> 6. 底部角色名称用 Noto Sans TC

> **设计导航侧滑面板：**
>
> 1. 固定右侧，满屏青色 `#1fc7d6` 背景
> 2. 顶部和底部白色虚线装饰线（`linear-gradient` 点线）
> 3. 导航项：Pixelify Sans, 700, `.06em` 字距, 白色
> 4. 当前页下划线悬浮动画
> 5. 底部 SNS 白色 SVG 图标 + 语言切换器

---

> **生成说明：** 本文档参考 [awesome-design-md](https://github.com/VoltAgent/awesome-design-md) 格式规范编写。
> **色值来源：** 所有色值通过 curl 下载官网 CSS（271KB, `style.css?hash=5307997`）并逐行提取，为真实官方值。
> **字体信息：** 通过 HTML `<link>` 标签提取 Google Fonts 加载字体。
> **官方网站：** [https://d-rpg.com/zh-tw/](https://d-rpg.com/zh-tw/)
> **开发团队：** GungHo Online Entertainment
> **更新日期：** 2026-07-30
