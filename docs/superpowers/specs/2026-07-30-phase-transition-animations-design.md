# 🌅🌇🌙 阶段过渡动画系统设计

> 日期：2026-07-30
> 状态：设计稿 v1
> 关联：日历翻页风加载动画 + 金线扫光商店刷新 + 三阶段页面配色

---

## 1. 概述

为游戏三个阶段（早晨/下午/夜晚）增加统一风格的 CSS 过渡动画，以及对应的页面配色方案。三个动画保持「日历翻页/时光流转」的视觉语言，内容/配色各有特色。

### 核心原则

| 原则 | 说明 |
|------|------|
| 样式一致 | 三个动画同属一套「时光过渡」视觉语言，使用相同的基础结构 |
| 各自特色 | 每阶段内容、元素、配色方案不同，让玩家直观感受时间推进 |
| 轻重有别 | 早晨 3.5s（重仪式）> 夜晚 1.8s > 下午 1.5s（轻过渡） |
| 轻量实现 | 纯 CSS keyframes 动画，不引入 GSAP（减少运行时依赖） |

---

## 2. 阶段流转时序

```
[Settlement] → [玩家点击"进入下一天"]
  → 🌅 早晨动画 (3.5s) → shop-choice (2事件) → shop → [离开商店]
    → 🌇 下午动画 (1.5s) → shop-choice (1事件) → shop → [离开商店]
      → 🌙 夜晚动画 (1.8s) → preparation (备战) → [匹配]
        → BattleLoading → BattleReplay → BattleSettlement
```

三个动画插入点均在 `Game.tsx`：

| 动画 | 触发函数 | 插入位置 |
|------|---------|---------|
| 🌅 早晨 | `handleNextDay` | `advanceDay()` 之后，`handleFetchEventChoice()` 之前 |
| 🌇 下午 | `handleLeaveShop` | 转入 `shop-choice` 且 `eventsRemaining === 1` 时，`handleFetchEventChoice()` 之前 |
| 🌙 夜晚 | `handleLeaveShop` | 转入 `preparation` 时 |

---

## 3. 组件架构

### 3.1 `AcPhaseOverlay` — 新建组件

一个通用的全屏过渡遮罩组件，通过 props 控制显示内容和配色。

```
AcPhaseOverlay
├── props
│   ├── visible: boolean                  // 控制显隐
│   ├── phase: 'morning' | 'afternoon' | 'night'
│   ├── day?: number                      // 仅在 morning 时传入
│   └── onComplete: () => void            // 动画结束回调
├── 渲染
│   ├── 背景覆盖层 (全屏 fixed, z-index: 100)
│   │   └── 动态 class: .ac-phase-overlay--{morning|afternoon|night}
│   ├── 各阶段的装饰元素 (CSS only)
│   │   ├── morning: 翻页层、金色光芒、大字、装饰线
│   │   ├── afternoon: 斜扫光、阳光、标题
│   │   └── night: 暮色层、月亮、星点、标题
│   └── 动画结束后回调 onComplete
└── 动画全部使用 CSS @keyframes，通过 animation-delay 编排时序
```

### 3.2 与 Game.tsx 的集成

```tsx
// Game.tsx 新增状态
const [phaseOverlay, setPhaseOverlay] = useState<{
  phase: 'morning' | 'afternoon' | 'night';
  day?: number;
} | null>(null);

// 插入 handleNextDay
const handleNextDay = useCallback(async () => {
  // ... 现有代码: setBattlePhase, clear state, play sound ...
  getState().advanceDay();
  
  // 显示早晨过渡动画
  setPhaseOverlay({ phase: 'morning', day: getState().currentDay });
  // onComplete 回调中才获取事件选择
}, []);

// 修改 handleLeaveShop
const handleLeaveShop = useCallback(() => {
  // ... 现有代码 ...
  const nextPhase = s.eventsRemaining - 1 <= 0 ? 'preparation' : 'shop-choice';
  const nextEventsRemaining = s.eventsRemaining - 1;
  s.leaveShop();
  
  if (nextPhase === 'preparation') {
    SoundManager.stopBGM();
    s.saveToServer().catch(() => {});
    // 显示夜晚过渡动画
    setPhaseOverlay({ phase: 'night' });
    // onComplete 回调后才完成 transition（无需 fetch）
  } else {
    // 显示下午过渡动画
    setPhaseOverlay({ phase: 'afternoon' });
    // onComplete 回调中才 handleFetchEventChoice
  }
}, [handleFetchEventChoice]);

// 渲染
{phaseOverlay && (
  <AcPhaseOverlay
    phase={phaseOverlay.phase}
    day={phaseOverlay.day}
    onComplete={() => {
      setPhaseOverlay(null);
      // 恢复原有逻辑...
    }}
  />
)}
```

---

## 4. 三个动画的详细序列

### 4.1 🌅 早晨 — 「Day X 日历翻开」（3.5s）

**配色**：暖粉金（当前樱花粉主题）

| # | 阶段 | CSS 类 | 时间 | 描述 |
|---|------|--------|------|------|
| ① | 翻页 | `.phase-morning__page` | 0→0.8s | 页面从右向左翻卷覆盖全屏，暖粉磨砂半透纹理，transform: rotateY + translateX |
| ② | 金光 | `.phase-morning__glow` | 0.6→1.5s | 金色径向渐变从中心扩散，opacity 0→0.6→0 |
| ③ | Day 文字 | `.phase-morning__day` | 1.0→1.6s | 像素字体 `Day` 步进浮现，三步进属性 `var(--pixel-step-3)` |
| ④ | 数字 | `.phase-morning__num` | 1.6→2.2s | 数字 `7` 从右弹入放大 + 辉光脉冲 |
| ⑤ | 金线 | `.phase-morning__line` | 2.2→2.6s | 上下装饰线从中央向两侧展开 |
| ⑥ | 副标题 | `.phase-morning__sub` | 2.4→3.0s | `「☀️ 新的一天」` spring 弹入 |
| ⑦ | 稳住 | — | 3.0→3.5s | 全画面稳住，让玩家看清日期 |
| ⑧ | 淡出 | `.phase-morning__out` | 3.5→3.8s | fade-out + scale(0.95)，触发 onComplete |

**关键帧示意**：

```scss
@keyframes morning-page-turn {
  0%   { transform: translateX(0) scaleX(1); }
  40%  { transform: translateX(-15%) scaleX(0.95); }
  100% { transform: translateX(-100%) scaleX(0.9); opacity: 0; }
}

@keyframes morning-day-pop {
  0%   { transform: scale(0.6); opacity: 0; filter: blur(4px); }
  50%  { transform: scale(1.15); opacity: 1; filter: blur(0); }
  100% { transform: scale(1); opacity: 1; filter: blur(0); }
}

@keyframes morning-num-enter {
  0%   { transform: translateX(40px) scale(0.3) rotate(-10deg); opacity: 0; }
  60%  { transform: translateX(-5px) scale(1.2) rotate(3deg); opacity: 1; }
  100% { transform: translateX(0) scale(1) rotate(0deg); opacity: 1; }
}
```

### 4.2 🌇 下午 — 「午后时光」（1.5s）

**配色**：暖橙调

| # | 阶段 | CSS 类 | 时间 | 描述 |
|---|------|--------|------|------|
| ① | 斜光 | `.phase-afternoon__sweep` | 0→0.4s | 暖橙 `#f97316` 斜光从左到右扫过，快速浸入淡出 |
| ② | 标题 | `.phase-afternoon__title` | 0.3→1.0s | `「🌇 午后」` 像素字从下弹入，橙色辉光 |
| ③ | 斜阳线 | `.phase-afternoon__ray` | 0.8→1.3s | 金色渐变的斜线从右上到左下划过 |
| ④ | 淡出 | `.phase-afternoon__out` | 1.3→1.5s | fade-out + 触发 onComplete |

### 4.3 🌙 夜晚 — 「备战之夜」（1.8s）

**配色**：淡紫调

| # | 阶段 | CSS 类 | 时间 | 描述 |
|---|------|--------|------|------|
| ① | 暮色 | `.phase-night__dusk` | 0→0.5s | 淡紫色从天顶向下覆盖，暖色消退，opacity 渐变 |
| ② | 月亮 | `.phase-night__moon` | 0.3→0.8s | 左上角🌙淡入，银色 `#c0c0c0` 辉光脉冲 |
| ③ | 标题 | `.phase-night__title` | 0.5→1.2s | `「🌙 备战之夜」` 像素字弹入，淡紫 `#a78bfa` |
| ④ | 星点 | `.phase-night__stars` | 0.6→1.5s | 背景随机位置 6-8 个星点闪烁（CSS animation-delay 分散） |
| ⑤ | 提示 | `.phase-night__hint` | 1.0→1.5s | `「⚔️ 排兵布阵」` spring 弹入 |
| ⑥ | 淡出 | `.phase-night__out` | 1.5→1.8s | fade-out + 触发 onComplete |

---

## 5. 三阶段页面配色

### 5.1 data-theme 驱动

在 `.ac-game` 容器上加 `data-theme` 属性，由 `Game.tsx` 根据 `store.phase` 和 `eventsRemaining` 自动设置：

| 阶段 | 条件 | data-theme |
|------|------|-----------|
| 早晨 | `phase === 'shop-choice' && eventsRemaining === 2` | `morning`（默认） |
| 下午 | `phase === 'shop-choice' && eventsRemaining === 1` | `afternoon` |
| 下午 | `phase === 'shop' && eventsRemaining === 1` | `afternoon` |
| 夜晚 | `phase === 'preparation'` | `night` |
| 夜晚 | `battlePhase !== 'idle'`（战斗/回放/结算） | `night` |

### 5.2 CSS 变量覆盖

```scss
// ════════════════════════════════════════════
//  🌅 早晨 — 春樱粉（默认，保持不变）
// ════════════════════════════════════════════
// [data-theme="morning"] 使用当前的默认值，无需额外覆盖

// ════════════════════════════════════════════
//  🌇 下午 — 暖橙调
// ════════════════════════════════════════════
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

// ════════════════════════════════════════════
//  🌙 夜晚 — 淡紫调（非深色，保持亮度）
// ════════════════════════════════════════════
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

### 5.3 顶栏颜色联动

顶栏 `.ac-topbar` 的强调色和装饰根据主题变化：

```scss
[data-theme="afternoon"] .ac-topbar {
  // 顶栏底边变为暖橙色
  border-bottom-color: #f97316;
  // day/gold 数字保持金色不变
}

[data-theme="night"] .ac-topbar {
  border-bottom-color: #a78bfa;
  // day 数字改为淡紫色
  .ac-topbar__day strong { color: #a78bfa; }
}
```

---

## 6. 战斗组件对齐夜晚主题

### 6.1 涉及的组件

| 组件 | 文件 | 修改内容 |
|------|------|---------|
| AcBattleLoading | `AcBattleLoading.scss` | 背景面板 `.ac-battle-loading__side` 使用 `var(--glass-bg)` 跟随主题，不硬编码 |
| AcBattleAnimator | `AcBattleAnimator.scss` | `.ac-battle-panel` 使用 `var(--glass-bg)` 跟随主题 |
| AcBattleField | `AcBattleField.scss` | 使用 `var(--glass-bg)` 跟随主题 |
| AcBattleSettlement | `AcBattleSettlement.scss` | 使用 `var(--glass-bg)` 跟随主题 |
| AcBattleHud | `AcBattleHud.scss` | 使用 `var(--glass-bg)` 跟随主题 |

### 6.2 修改方式

所有战斗组件的 `.scss` 文件中，将硬编码的背景色值替换为 CSS 变量引用：

```scss
// 修改前
.ac-battle-panel {
  background: rgba(255, 245, 240, 0.78);
  backdrop-filter: blur(var(--glass-blur));
}

// 修改后 — 跟随 data-theme 全局变量
.ac-battle-panel {
  background: var(--glass-bg);
  backdrop-filter: blur(var(--glass-blur));
}
```

战斗中的核心视觉特效（刀光、火花、VS 金色、花色命中特效、浮字颜色）保留原有颜色，只改变背景面板和文字色。

---

## 7. 商店刷新金线扫光

### 7.1 现有翻牌动画升级

在 `AcShopPanel` 的 `refreshPhase` 逻辑中增加三状态序列：

```
旧卡翻出 (0.15s) → 金线扫光 (0.25s) → 新卡翻开 (0.15s) staggered
```

### 7.2 金线扫光动画

```scss
@keyframes gold-sweep {
  0%   { transform: translateX(-100%) skewX(-20deg); opacity: 0; }
  20%  { opacity: 0.8; }
  80%  { opacity: 0.4; }
  100% { transform: translateX(200%) skewX(-20deg); opacity: 0; }
}

.ac-shop__sweep {
  position: absolute;
  top: 0;
  left: 0;
  width: 60%;
  height: 100%;
  background: linear-gradient(
    90deg,
    transparent 0%,
    rgba(251, 191, 36, 0.15) 30%,
    rgba(251, 191, 36, 0.3) 50%,
    rgba(251, 191, 36, 0.15) 70%,
    transparent 100%
  );
  pointer-events: none;
  animation: gold-sweep 0.35s var(--spring) forwards;
}
```

### 7.3 主题联动

| 主题 | 扫光色 | 变量 |
|------|--------|------|
| 早晨 | 金色 `#fbbf24` | `var(--color-gold)` |
| 下午 | 暖橙 `#f97316` | — |
| 夜晚 | 淡紫 `#a78bfa` | — |

在 `.ac-shop` 上通过 `data-theme` 继承，扫光颜色使用 CSS 变量控制：

```scss
.ac-shop__sweep {
  background: linear-gradient(90deg,
    transparent,
    var(--sweep-color, rgba(251, 191, 36, 0.3)) 50%,
    transparent
  );
}

[data-theme="afternoon"] { --sweep-color: rgba(249, 115, 22, 0.3); }
[data-theme="night"] { --sweep-color: rgba(167, 139, 250, 0.3); }
```

---

## 8. 实施计划

### 8.1 文件清单

| # | 文件 | 操作 | 说明 |
|---|------|------|------|
| 1 | `src/components/ac-phase/AcPhaseOverlay.tsx` | **新建** | 过渡动画组件 |
| 2 | `src/components/ac-phase/AcPhaseOverlay.scss` | **新建** | 三个动画的 CSS keyframes |
| 3 | `src/components/ac-phase/index.ts` | **新建** | 导出 |
| 4 | `src/styles/game.scss` | **修改** | 添加 `[data-theme]` 变量覆盖 |
| 5 | `src/pages/Game.tsx` | **修改** | 集成 AcPhaseOverlay + 管理 data-theme |
| 6 | `src/components/ac-header/AcTopBar.scss` | **修改** | 添加主题联动 |
| 7 | `src/components/ac-shop/AcShopPanel.tsx` | **修改** | 增强刷新动画（扫光） |
| 8 | `src/components/ac-shop/AcShopPanel.scss` | **修改** | 添加扫光关键帧 |
| 9 | `src/components/ac-battle/AcBattleLoading.scss` | **修改** | 使用 `var(--glass-bg)` 替代硬编码 |
| 10 | `src/components/ac-battle/AcBattleAnimator.scss` | **修改** | 同上 |
| 11 | `src/components/ac-battle/AcBattleField.scss` | **修改** | 同上 |
| 12 | `src/components/ac-battle/AcBattleSettlement.scss` | **修改** | 同上 |
| 13 | `src/components/ac-battle/AcBattleHud.scss` | **修改** | 同上 |
| 14 | `docs/superpowers/plans/2026-07-30-phase-transition-implementation.md` | **新建** | 实施计划 |

### 8.2 优先级

| 优先级 | 内容 | 预估工时 |
|--------|------|---------|
| P0 | AcPhaseOverlay 组件 + 三个动画 | 半天 |
| P0 | Game.tsx 集成 + onComplete 回调链 | 半天 |
| P0 | data-theme 三阶段配色 + 战斗面板对齐 | 半天 |
| P1 | 商店刷新扫光增强 | 2h |
| P1 | 顶栏颜色联动 | 1h |

---

## 9. 自审清单

- [x] 无 TBD/占位符：所有动画时序、颜色值、命名均已明确
- [x] 内部一致：三个动画使用相同的组件结构，配色方案与 data-theme 联动
- [x] 范围可控：增加一个新组件 + 修改现有组件的 CSS，无架构变更
- [x] 无歧义：每个动画的起始条件、时长、阶段都有明确的定义
- [x] 战斗组件仅改背景色引用，不改核心特效颜色
