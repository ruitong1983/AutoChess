# ⚔️ 自走棋扑克模式 — 战斗动画画面设计

> **建立日期:** 2026-07-21
> **最后更新:** 2026-07-23
> **状态:** 已实现（含打击感增强 Phase 2 + 研究驱动 Phase 3 + StS/Hearthstone 分析驱动 Phase 4）
> **设计灵感:** 大巴扎（The Bazaar）CD 进度条 + 背包乱斗（Backpack Battles）特效 + 格斗游戏 Hit-Stop + 杀戮尖塔（Slay the Spire）打击手感 + 炉石战棋错帧方案
> **前置依赖:** 现有 `AcBattleAnimator` 组件（CD 进度条/浮字/HP条）经历多次改造

---

## 一、设计概述

### 1.1 设计目标

在现有 `AcBattleAnimator` 基础上，将战斗画面升级为**大巴扎风格的 CD 进度展示 + 背包乱斗风格特效**，将 CD 展示方式从 SVG 圆环改为自下而上填充的**水位进度条**。

### 1.2 核心变更

| 变更项 | 当前实现 | 新设计 |
|--------|---------|--------|
| CD 展示 | SVG 圆环（CdRing 组件） | CSS scaleY 自下而上水位条（`--cd-progress` 驱动），填充体半透明 + 水体波纹 + 水面涟漪 |
| 触发反馈 | 脉冲环 + 浮动文字 | 卡牌闪烁 + 飞弹穿越 + 命中特效 |
| 英雄 HUD | 简单 HP 条 + 护盾数字 | HP/护盾/DoT 一体化展示（大巴扎风格） |
| 事件展示 | 单独 BattleReplay 组件 | 紧凑底部日志条 |
| 速度控制 | 有（移除） | 无，固定播放节奏 |

### 1.3 布局结构

```
┌──────────────────────────────────────────────────────┐
│                    ⚔️ 战斗回放                        │
├──────────────────────────────────────────────────────┤
│  [对手 HUD: 英雄名 / HP条+盾 / DoT状态]              │
│  [对手卡牌区: 3×3 网格, 每卡右侧带 CD 边条]         │
│                                                      │
│  ═══════════════ 飞弹投射区 ═══════════════          │
│          🗡️──→    ←──❤️    🔥──→                    │
│                      ⏱ 23/45s                        │
│  ════════════════════════════════════════════         │
│                                                      │
│  [玩家卡牌区: 3×3 网格, 每卡右侧带 CD 边条]         │
│  [玩家 HUD: HP条+盾 / 英雄名]                        │
│                                                      │
│  ⏱ 23/45s （文字仅显示时间）                         │
├──────────────────────────────────────────────────────┤
│  📜 [12.3s] ♠A 攻击 -24HP                           │
└──────────────────────────────────────────────────────┘
```

---

## 二、CD 进度系统（大巴扎风格）

### 2.1 右侧垂直边条设计

大巴扎的 CD 进度展示是**干净、不遮挡物品图案**的。为实现同样效果，CD 条放在**卡牌槽右侧**，作为独立的垂直窄条：

```
卡牌槽 (含 CD 边条):
┌──────────────┬──┐
│              │██│ ← CD 边条 (8px宽)
│    ♠A ★★    │██│    自下而上填充
│              │░░│    效果色
│              │░░│    
└──────────────┴──┘
```

**核心要点：**

| 属性 | 值 |
|------|-----|
| **位置** | 卡牌槽右侧，独立于卡牌图片区域 |
| **方向** | 自下而上填充 |
| **宽度** | `clamp(6px, 0.5vw, 10px)` — 窄条，不抢眼 |
| **圆角** | 右边缘 `border-radius: 3px` |
| **颜色** | 按效果类型（见 2.2） |
| **填充实现** | 外层容器 `flex-col`，内层填充分段从底部升起 |

**为什么不用覆盖层？** 大巴扎从不遮挡物品图案本身。右侧边条方案：
- ✅ 卡牌 PNG 完整可见，不受干扰
- ✅ CD 进度一目了然（垂直高度 = 剩余 CD 比例）
- ✅ 和卡牌槽绑定，位置固定，玩家形成肌肉记忆
- ✅ 空位（null）不显示边条

### 2.2 颜色映射

| 效果类型 | 边条颜色 | 满值光晕 |
|---------|---------|---------|
| ♥ 治疗 | `#4caf50` 绿 | 卡牌槽右侧绿色外发光 |
| ♦ 护盾 | `#42a5f5` 蓝 | 卡牌槽右侧蓝色外发光 |
| ♠ 攻击 | `#ef5350` 红 | 卡牌槽右侧红色外发光 |
| ♣ DoT | `#34d399` 绿 | 卡牌槽右侧绿色外发光（Pixel Candy ♣ 中毒绿） |

### 2.3 状态转换

```
[填充中] 每帧更新 fillHeight = (currentTime - lastTriggerTime) / cardCD × 100%
     │
     ├─ fillHeight ≥ 90% → 边条开始脉冲发光 (box-shadow)
     │                     卡牌边框轻微发光
     │
     ├─ fillHeight = 100% → TRIGGER!
     │   ├─ 卡牌图片白光闪烁 (brightness 1.8 → 1, 0.25s)
     │   ├─ 卡牌缩放弹跳 (scale 1.05 → 1, spring-bounce)
     │   ├─ CD 边条瞬间归零 (从底部重新填充)
     │   ├─ 生成飞弹对象（见第三章）
     │   └─ [继续填充中]
     │
     └─ [填充中]
```

> **🎯 充能联动（2026-07-31）：** ⑫孤注一掷的充能会让 A 的 CD 提前。引擎在每次充能时发 `AcEffectType.CHARGE` 事件，动画器按 `(currentTime + chargeOffset) % cardCD` 累计偏移驱动水位线——每次充能瞬间水位线上冲 `1/cardCD`，且触发脉冲/蓄力也按偏移时钟对齐（A 真实提前开大）。

### 2.4 技术实现

```scss
// 卡牌槽容器 (flex row)
.ac-battle-card {
  display: flex;
  flex-direction: row;
  align-items: stretch;
  position: relative;
  width: clamp(64px, 5vw, 90px);
  height: clamp(90px, 7vw, 126px);
}

// 卡牌图片区域
.ac-battle-card__image {
  flex: 1;
  border-radius: 8px 0 0 8px;
  overflow: hidden;
  
  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
}

// CD 边条
.ac-battle-card__cd-bar {
  width: clamp(6px, 0.5vw, 10px);
  border-radius: 0 4px 4px 0;
  background: rgba(255, 255, 255, 0.08); // 底色（空载态）
  position: relative;
  overflow: hidden;
}

// CD 填充（从底部升起）
.ac-battle-card__cd-fill {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: var(--cd-fill, 0%); // 0% → 100%
  background: var(--cd-color);
  border-radius: 0 0 4px 0;
  transition: height 0.08s linear; // rAF 更新
}

// 满值脉冲
.ac-battle-card__cd-bar.is-charged .ac-battle-card__cd-fill {
  box-shadow: 0 0 8px var(--cd-color);
}

.ac-battle-card__cd-bar.is-charged {
  animation: cd-bar-pulse 0.5s var(--spring) infinite;
}

@keyframes cd-bar-pulse {
  0%, 100% { opacity: 0.8; }
  50%      { opacity: 1; box-shadow: 0 0 12px var(--cd-color); }
}

// 触发动画
.ac-battle-card.is-triggering .ac-battle-card__image {
  animation: card-flash 0.25s var(--spring-bounce);
}

@keyframes card-flash {
  0%   { filter: brightness(1.8); transform: scale(1.05); }
  50%  { filter: brightness(1.3); transform: scale(1.02); }
  100% { filter: brightness(1); transform: scale(1); }
}
```

---

## 三、飞弹投射系统（背包乱斗风格）

### 3.1 系统架构

在战斗区中间设立一个**绝对定位的投射层**，当卡牌触发时动态创建飞弹 DOM 元素，从卡牌位置飞向目标。

```
┌──── 敌方英雄 HUD ────┐
│   ← 🗡️  ← 🔥        │  ← 飞弹到达 → HP变化 + 闪红
├───────────────────────┤
│  [对手卡牌 3×3]       │
│   触发 ♠A → 🗡️       │  ← 飞弹从卡牌右侧发出
├───────────────────────┤
│    ✦ 投射区 ✦        │
│   🗡️────→  🔥───→   │  ← 快速直线飞行 (0.25s)
├───────────────────────┤
│  [玩家卡牌 3×3]       │
│   触发 ♥5 → ❤️        │
├───────────────────────┤
│   玩家英雄 HUD         │
│   ← ❤️               │  ← 飞弹到达 → HP增加 + 闪绿
└───────────────────────┘
```

### 3.2 飞弹类型（大巴扎风格 — 干净快速）

| 效果 | 视觉元素 | 大小 | 飞行时间 | 终点特效 |
|------|---------|------|---------|---------|
| ♠ **攻击** | 🗡️ 剑形 emoji | 20px | 0.25s | HP 条闪红 + `-24` 红字弹出 |
| ♥ **治疗** | ❤️ 绿光球 | 18px | 0.25s | HP 条闪绿 + `+6` 绿字弹出 |
| ♦ **护盾** | 🛡️ 蓝盾形 | 18px | 0.25s | 护盾数值 +1 闪烁 |
| ♣ **DoT** | ☠️ 毒团 | 18px | 0.25s | ☠️ 图标 + `-{DPS}` 提示 |

**大巴扎风格要点：**
- 飞弹小、快、不遮挡战场
- 只用 emoji/SVG 图标，不做复杂粒子
- 飞行时间短（0.25s），节奏紧凑
- 命中后数字弹出即消失（不残留）

### 3.3 飞弹生命周期

```
1. 卡牌 CD = 100% → 生成飞弹对象
2. 计算飞弹起点（卡牌槽中心坐标）和终点（目标 HP 条区域中心）
3. 创建飞弹 DOM 元素（position: fixed, z-index: 100）
4. 使用 CSS transform 动画沿路径飞行
5. 到达终点 (onAnimationEnd)：
   ♠ → HP 条闪红 0.3s + 伤害数字从 HP 条弹出
   ♥ → HP 条闪绿 0.3s + 治疗数字从 HP 条弹出
   ♦ → 护盾数字闪烁 + 蓝光
   ♣ → DoT 图标弹跳放大 → 层数+1
6. 移除飞弹 DOM 元素
```

### 3.4 弹道实现

```scss
// 飞弹容器
.ac-projectile {
  position: fixed;
  z-index: 100;
  pointer-events: none;
  font-size: clamp(16px, 1.5vw, 24px);
  animation: projectile-fly 0.25s var(--spring) forwards;
}

@keyframes projectile-fly {
  0%   { transform: translate(0, 0) scale(1); opacity: 1; }
  80%  { transform: translate(var(--dx), var(--dy)) scale(1.1); opacity: 1; }
  100% { transform: translate(var(--dx), var(--dy)) scale(0.5); opacity: 0; }
}
```

`--dx` 和 `--dy` 由 JS 在创建飞弹时动态计算（终点位置 - 起点位置）。

### 3.5 多飞弹处理

同一帧多张卡牌同时触发时：
- 每张卡的飞弹独立创建
- **非同时发出**，按事件在 `BattleEvent[]` 中的顺序依次发出，间隔 50ms
- 最多同时存在 4 个飞弹（超出排队等待上一个移除）

---

## 四、英雄 HUD（大巴扎风格）

### 4.1 设计原则

大巴扎的 HUD 特点是：**紧凑、信息明确、不喧宾夺主**。所有状态集成在一条窄栏中。

### 4.2 对手 HUD（卡牌区域上方）

```
┌──────────────────────────────────────────────────┐
│ 🔴 草丛伦  🤖Bot      🔥×2 -8/s      🛡️ 6     │
│ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓░░░░░░░  ❤️ 14/20                │
└──────────────────────────────────────────────────┘
```

布局：`[英雄名 标签] ...[护盾值] [DoT状态]` 第二行 `[HP条]`
- 所有信息集成在一条窄栏（高度 `clamp(40px, 4vh, 56px)`）
- HP 条占主要宽度
- 状态信息在右侧紧凑排列

### 4.3 玩家 HUD（卡牌区域下方）

```
┌──────────────────────────────────────────────────┐
│ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓░░░░░  ❤️ 18/20  🛡️ 3     │
│ 🟢 PlayerName                                    │
└──────────────────────────────────────────────────┘
```

### 4.4 HP 条规范

| 状态 | 颜色 | 范围 | 触发条件 |
|------|------|------|---------|
| 健康 | 绿 | HP > 60% | 默认 |
| 警告 | 黄 → 橙渐变 | HP 30-60% | 低于 60% |
| 危险 | 橙 → 红渐变 | HP < 30% | 低于 30% |
| 受伤反馈 | 整条闪红 0.3s | — | 受到 ♠ 伤害时 |
| 治疗反馈 | 整条闪绿 0.3s | — | 受到 ♥ 治疗时 |
| 护盾减少 | 护盾段闪烁 | — | 护盾被消耗时 |

```scss
// HP 条渐变（三段式）
.ac-hud__hp-fill {
  background: linear-gradient(
    to right,
    #e53935 0%,    // 红色（低HP区）
    #ffa726 50%,   // 橙色（中HP区）
    #66bb6a 100%   // 绿色（高HP区）
  );
  width: var(--hp-pct);
  transition: width 0.15s linear;
}

// 受伤闪红
.ac-hud__hp-fill.is-hurt {
  animation: hp-hurt 0.3s ease-out;
}

@keyframes hp-hurt {
  0%, 100% { filter: brightness(1); }
  50%      { filter: brightness(1.6) saturate(2); }
}
```

### 4.5 DoT 展示

```
☠️ -8
```
- 一行紧凑显示在 HP 条右侧（盾之后）
- 图标闪烁动画（毒系绿色 `#34d399`）
- 无 DoT 时不显示此区域
- 每秒跳伤 `☠️ {伤害值}` 从头像区右侧向右飘散（`.ac-hero-float.is-negative`），面板同时轻闪
- 卡牌槽显示持续旋转薄荷绿燃烧环（`.ac-burn-ring`）

---

## 五、计时

### 5.1 播放时长缩放

无速度控制，固定播放节奏：

| 实际战斗时长 | 播放时长 | 说明 |
|-------------|---------|------|
| 0 - 15s | 3 - 8s | 短战斗，接近实时 |
| 15 - 60s | 8 - 12s | 中等长度 |
| 60 - 120s | 12 - 15s | 长战斗，压缩到上限 |

缩放公式：`playDuration = Math.min(15, 3 + totalTime * 0.15)`

### 5.2 时间显示

右上角简约文字显示：
```
⏱ 23/45s
```
- 仅显示文本，无需进度条或控件
- 字体 `font-variant-numeric: tabular-nums`（等宽数字）

---

## 六、事件日志

### 6.1 设计定位

大巴扎风格的日志 — **极简、低干扰**。仅作为辅助信息，不是视觉焦点。

```
📜 [12.3s] ♠A★★ 攻击 -24HP
📜 [13.0s] ♥5★  治疗 +6HP
📜 [13.5s] ♣10★  DoT 叠层 🔥×3
```

### 6.2 规范

| 属性 | 值 |
|------|-----|
| 显示条数 | 最近 3 条 |
| 高度 | `clamp(48px, 4vh, 60px)` — 一条窄栏 |
| 滚动方式 | 新条目从下方推入，旧条目上方淡出 |
| 颜色 | 按效果类型着色 |
| 动画 | 新条目标题 `opacity 0.3s var(--spring)` |
| 背景 | `background: transparent` — 纯文字，无面板 |

---

## 七、组件架构

### 7.1 组件树

```
AcBattleAnimator (重构)
├─ .ac-animator__container (毛玻璃)
│
├─ AcBattleHUD (复用, 对手/玩家各一)
│   └─ HpBar, ShieldBadge, DotBadge
│
├─ AcBattleCardGrid (3×3 网格)
│   └─ AcBattleCard ×9
│       ├─ CardImage (卡牌 PNG)
│       ├─ CdBar (右侧垂直边条)
│       └─ TriggerFlash (触发时闪烁)
│
├─ AcProjectileLayer (绝对定位投射层)
│   └─ AcProjectile ×N (飞弹元素)
│
└─ AcEventLog (底部事件日志)
```

### 7.2 组件变化

| 文件 | 操作 | 说明 |
|------|------|------|
| `AcBattleAnimator.tsx` | **重写** | 核心改造：CD 环→边条，整合所有子组件 |
| `AcBattleAnimator.scss` | **重写** | 新样式体系 |
| `AcBattleHud.tsx` | **新建** | 英雄 HUD（HP/护盾/DoT） |
| `AcBattleHud.scss` | **新建** | HUD 样式 |
| `AcBattleCard.tsx` | **新建** | 单张战斗卡牌（CD 边条 + 触发动画） |
| `AcBattleCard.scss` | **新建** | 卡牌样式 |
| `AcProjectile.tsx` | **新建** | 飞弹组件 |
| `AcProjectile.scss` | **新建** | 飞弹动画 |
| `AcEventLog.tsx` | **新建** | 事件日志 |
| `AcEventLog.scss` | **新建** | 日志样式 |
| `BattleReplay.tsx` | **删除** | 功能合并到新组件 |
| `BattleReplay.scss` | **删除** | 不再需要 |

---

## 八、大巴扎关键参考点

### 8.1 大巴扎 CD 展示要点

1. **不遮挡物品** — 进度指示在物品边框/边缘，不在图案上方
2. **颜色区分** — 不同稀有度/类型有颜色暗示
3. **触发瞬间** — 物品闪烁发光，然后快速重置
4. **干净背景** — 深色半透明底板，突出物品本身

### 8.2 大巴扎战斗节奏

1. **快速紧凑** — 单次战斗通常在 10-30 秒内结束
2. **同时触发** — 多物品同时激活很常见
3. **效果立现** — 伤害/治疗数字弹出后快速消失
4. **无多余 UI** — 战斗中极少文字提示，全靠视觉反馈

### 8.3 适配到本项目的差异

| 大巴扎 | 本项目 | 原因 |
|--------|--------|------|
| 物品横排 1 行 | 卡牌 3×3 网格 | 9 张牌需更多空间 |
| 物品有稀有度边框 | 卡牌有星级和花色 | 扑克牌特色 |
| 无英雄血量概念 | 英雄 20HP + 护盾 | 游戏有英雄本体 |
| 物品直接攻击对方物品 | ♠♥♦♣ 四种效果各不同 | 花色体系决定 |

---

## 九、Apple HIG 合规检查

| 检查项 | 状态 | 说明 |
|--------|------|------|
| 毛玻璃背景 | ✅ | 战斗容器使用 `--glass-bg` |
| `var(--spring)` 动画 | ✅ | 飞弹/闪烁/浮字均使用 spring |
| 无纯色面板 | ✅ | 所有面板半透明 + blur |
| `var(--elevation-N)` 阴影 | ✅ | 卡牌触发时使用 elevation-3 |
| 10px 圆角 | ✅ | 卡牌槽使用 10px 圆角 |
| SF Pro 字体 | ✅ | 继承全局字体栈 |
| `springIn` 入场动画 | ✅ | 战斗页面出现时使用 |

---

## 十、实现顺序

| 阶段 | 内容 | 预计文件数 |
|------|------|-----------|
| **Phase 1** | 重构 AcBattleAnimator 框架，拆分子组件结构 | 4 文件 |
| **Phase 2** | 实现 CD 右侧边条（替换 SVG 圆环） | 2 文件 |
| **Phase 3** | 实现飞弹投射系统 | 2 文件 |
| **Phase 4** | 英雄 HUD（HP/护盾/DoT 一体化） | 2 文件 |
| **Phase 5** | 事件日志 + 时间显示 | 2 文件 |
| **Phase 6** | 删除旧组件（BattleReplay），整体调优 | 3 文件 |

---

## 十一、🎯 打击感增强（Phase 2 — 2026-07-23 实现）

### 11.1 设计目标

在 Phase 1（CD 圆环 + 浮字 + HP 条）基础上增强**打击感（Hit Feel）**，让每次攻击/治疗/护盾/DoT 都有清晰的物理反馈。

**核心原则：** 参考格斗游戏 Hit-Stop + 动作游戏 Squash & Stretch + 传统自走棋伤害残留，三者结合。

### 11.2 打击链总览

```
卡牌 CD = 100% → 卡牌脉冲放大（已有）
  → 投射物飞弹 → 命中 → ⏸️ Hit-Stop 停钟！
  → 冲击覆盖层闪光 → 目标卡牌 Squash
  → HP 即时跳变 + Ghost 残留条收缩
  → 伤害数字爆裂弹射 → 粒子喷射
  → 屏幕震动 → [若致命一击] 慢动作 + 金色横幅
```

### 11.3 Hit-Stop 打击停顿

| 属性 | 值 |
|------|-----|
| **机制** | RAF 循环 `pauseTotalRef` 累加暂停 ms，`simTime` 冻结不推进 |
| **普通攻击** | 100ms |
| **大伤害 (≥80)** | 120ms |
| **致命一击** | 160ms |
| **视觉覆盖** | `.ac-impact-flash` 全屏径向渐变，受击方红色调，攻击方白色调 |

### 11.4 投射物抛物线

GSAP `timeline.onUpdate` 实时计算弧线：

```ts
const arc = Math.sin(p * Math.PI) * (-arcHeight);
el.style.transform = `translateY(${arc}px) rotate(${rot}deg) scale(${scale})`;
```

| 效果 | 造型 | 自转 | 命中终点特效 |
|------|------|------|-------------|
| ATTACK | 菱形刀光 `clip-path` | 0.5 圈 | 💥 黑色面板爆发 + 方向性位移 |
| HEAL | 光球 + `::after` 彗尾 | 1 圈 | ❤️ 红色面板治愈 + 位移 |
| SHIELD | 六边形 `clip-path` + 内嵌白六边 | 0.8 圈 | 🛡️ 蓝色面板护盾 |
| DOT | 火焰弹 `blur(0.5px)` + 闪烁 | 1.5 圈 | ☠️ 绿色面板毒爆发 + 方向性位移 |
| FATIGUE | 闪电箭 `clip-path` 锯齿 | 0.2 圈 | 🌀 疲劳伤害浮字 |

### 11.5 命中粒子 + 爆炸

三阶段命中反馈：

1. **白色闪光** — `ac-hit-flash` 圆形径向渐变
2. **花色 Emoji 星爆** — `ac-hit-starburst` 从五角星形 clip-path 改为花色 Emoji：♠💥 ♥❤️ ♦🛡️ ♣☠️，随机延迟 8-36ms、偏移 ±12px、缩放 0.85-1.15、旋转 ±15°
3. **类型专属** — slash/heal-wave/shield-ring/fire-burst
4. **粒子群** — 沿圆周飞散，GSAP `power2.out` 缓出

粒子数量上限 60，按效果类型区分造型（攻击菱形、治疗圆点、护盾方块、DoT 火星）。

### 11.6 卡牌受击 Squash

GSAP 三阶段形变模拟物理受击：

```
Phase 1 (0.08s): scaleX: 1.2  scaleY: 0.8   ← 压扁
Phase 2 (0.1s):  scaleX: 1.05 scaleY: 0.95  ← 反弹过冲
Phase 3 (0.25s): elastic.out(1, 0.3)         ← 弹性归位
```

同时亮度脉冲：`brightness(1) → 1.8 → 1`

### 11.7 HP Ghost 残留条

双层 HP 条设计：

| 层 | 行为 | 视觉 |
|----|------|------|
| 即时层 `.ac-hp-fill` | 伤害/治疗瞬间跳变 | 绿→黄→红渐变（已有） |
| Ghost 层 `.ac-hp-ghost` | 伤害后 0.5s 缓慢收缩追赶 | 暗红渐变 `rgba(183,28,28,0.8)` |

实现：GSAP `tween` 跟踪 `ghostPlayerRef.current`，`onUpdate` 中 `setGhostPlayerHp()` 触发 React 重渲染。治疗效果时 ghost 立即跟随。

### 11.8 终结技慢动作 + 金色横幅

当攻击/DoT 使对方 HP ≤ 0：

1. **慢动作降速** — `slowMoRef.factor = 0.2`，只推进正常 20% 的时间
2. **金色横幅** — "⚡ 致命一击!" 弹入，`animation: banner-glow 0.8s` 辉光呼吸
3. **赢家辉光** — 胜方卡牌 `brightness(1.3) + drop-shadow(0 0 16px gold)`
4. **输家下坠** — 败方 `opacity: 0.3 + grayscale(0.8) + translateY(20px)` stagger 0.05s

### 11.9 大伤害增强

当单次伤害 ≥ 80 时所有特效升级：

| 维度 | 普通 | 大伤害 | 致命一击 |
|------|------|--------|---------|
| Hit-Stop | 100ms | 120ms | 160ms |
| 粒子数量 | 8-10 | 16-20 | 20+ |
| 粒子距离 | 25-45px | 40-70px | 40-70px |
| 屏幕震动 | repeat 5 | repeat 10 | repeat 10 |
| 飞行速度 | 0.3-0.4s | — | 0.6s |
| 数字尺寸 | 正常 2x | 3x + 金色边框 | 3x + 金色边框 |
| 边缘红框 | 无 | `box-shadow` 0.5s | `box-shadow` 0.5s |

### 11.10 DoT 燃烧环

被施加 DoT 的卡牌显示持续旋转燃烧环：

```scss
.ac-burn-ring {
  border: 2px solid rgba(255, 145, 0, 0.3);
  animation: anim-burn-ring-spin 3s linear infinite;
  &::after { border: 1px dashed rgba(255, 145, 0, 0.15); }
}
```

通过 `BurnRingEntry[]` 状态追踪 + `Set<cardId>` 去重，首次 DoT 触发时添加，后续不再重复添加。

### 11.11 屏幕边缘红框

大伤害时战斗容器添加 `.ac-edge-danger` 类：

```scss
@keyframes anim-edge-danger {
  20%  { box-shadow: inset 0 0 80px 20px rgba(255,0,0,0.25); }
  100% { box-shadow: inset 0 0 0px rgba(255,0,0,0); }
}
```

400ms 后自动清除，`screenEdgeTimeoutRef` 管理。

### 11.12 高星级辉光

战斗中加入卡牌星级视觉效果：

| 星级 | rank | 效果 |
|------|------|------|
| ★ 黑铁 | 1 | 无 |
| ★★ 白银 | 2 | 无 |
| ★★★ 黄金 | 4 | 金色渐变轮廓 + `anim-glow-pulse` |
| ★★★★ 彩虹 | 8 | 彩虹渐变 + `anim-rainbow-shift` 色相循环 |

### 11.13 技术架构

所有特效通过以下机制协同：

1. **特效容器** — `.ac-animator__fx-container` 绝对定位覆盖全战场，`z-index: 15`，所有投射物/粒子/命中特效在此创建
2. **RAF 时间线** — `currentTime` 驱动一切，Hit-Stop 通过 `pauseTotalRef` 冻结 `simTime`
3. **GSAP 动效** — 投射物飞行/粒子喷射/卡牌形变均由 GSAP 驱动，独立于 React 渲染循环
4. **React 状态** — 浮字/燃烧环/冲击覆盖层/终结技横幅等通过 `useState` 管理，`useRef` 跟踪防重复
5. **CSS 关键帧** — 燃烧环旋转/冲击覆盖层淡出/数字爆裂等由纯 CSS 驱动，零 JS 开销
6. **性能控制** — `prefersReducedMotion` 检测跳过所有 GSAP 动画，`MAX_PARTICLES = 60` 粒子上限，`setTimeout` 兜底清理 DOM

### 11.14 与原有系统的兼容

| 原有功能 | 兼容性 |
|---------|--------|
| CD 水位进度条 (CdProgressBar) | ⛔ 已替换 CdRing |
| 浮字 (FloatEffect → 🆕 HeroFloat) | ✅ 已迁移到头像区，大伤害 `.is-critical`，合并 `.is-batched` |
| HP 条 | ✅ 保留，新增 Ghost 层（可选样式） |
| 卡牌脉冲 | ✅ 保留，Hit-Stop 期间自然暂停 |
| 屏幕震动 | ✅ 保留，大伤害时增强 |
| 胜利/失败庆祝 | ✅ 保留，终结技优先触发 |

### 11.15 🎯 面板花色受击闪烁（2026-07-24 增加花色区分）

英雄面板受击反馈从统一的红色改为按花色区分，所有四种效果类型（ATTACK/DOT/HEAL/SHIELD）均触发面板闪烁：

| 花色 | CSS class | 面板辉光 | Emoji 星爆 | 全屏冲击色 | 面板位移 |
|------|----------|---------|-----------|-----------|---------|
| ♠ ATTACK | `is-hit-attack` | ⬛ 黑色 `rgba(#000,0.35)` | 💥 | ⬛ 黑色渐变 | ✅ 方向性 8-14px |
| ♣ DOT | `is-hit-dot` | 🟢 毒绿 `rgba($cl-dot,0.35)` | ☠️ | 🟢 绿色渐变 | ✅ 方向性 8-14px |
| ♥ HEAL | `is-hit-heal` | 🔴 红色 `rgba($cl-attack,0.35)` | ❤️ | —（不触发 hit-stop） | ❌ |
| ♦ SHIELD | `is-hit-shield` | 🔵 蓝色 `rgba($cl-shield,0.35)` | 🛡️ | —（不触发 hit-stop） | ❌ |

**实现方式：**
- 面板通过 JS classList 添加 `is-hit-attack`/`is-hit-dot`/`is-hit-heal`/`is-hit-shield`
- 致命一击时额外加 `is-hit-critical`（金色辉光覆盖）
- CSS `@mixin panel-hit-variant($color)` 生成各花色 `::before` 伪元素
- 面板中心同时弹出花色 Emoji，由 `spawnHitEffect` 的 `ac-hit-starburst` 统一处理（随机延迟/偏移/缩放/旋转）
- HEAL/SHIELD 之前无面板反馈，现在也有了对应花色闪烁（无位移、无 hit-stop）

### 11.16 🆕 疲劳倒计时（2026-07-24）

进入疲劳模式前 5 秒在 VS 区域显示倒计时警告：

```
战斗时间 ≈ 55s → VS 区域出现倒计时:
  ┌─────────────┐
  │      5      │  ← 像素数字脉冲 + 红色辉光
  │  疲劳倒计时  │
  └─────────────┘

  每秒递减: 5 → 4 → 3 → 2 → 1

  time = 60s → 倒计时消失 → 疲劳模式开始
  ⏰ 疲劳模式 + 红色覆盖层 + 🌀 -5 伤害
```

**实现方式：**
- `fatigueStartTime` — 扫描 events 找到第一个 `cardId === 'fatigue' && effectValue > 0` 的事件时间
- `timeToFatigue = fatigueStartTime - currentTime` — 动画时间线的实时差值
- `showFatigueCountdown = timeToFatigue > 0 && timeToFatigue <= 5` — 5 秒内显示
- 使用 `Math.ceil(timeToFatigue)` 取整显示剩余秒数
- CSS `.ac-fatigue-countdown` 脉冲动画 + 像素数字字体
- 纯前端实现，不修改战斗服务端

---

## 十二、Phase 3: 研究驱动反馈增强（2026-07-23）

> 基于大巴扎/背包乱斗/自走棋行业研究，实施的 6 项反馈改进。

### 12.1 改进清单

| P | 改进 | 核心改动 | 文件 |
|---|------|---------|------|
| P0 | 战后逐卡统计面板 | `computePerCardStats()` + collapsible 面板显示每卡⚔❤🛡🔥 | `AcBattleSettlement.tsx` |
| P1 | Wind-up 蓄力前摇 | CSS class `.is-winding-up` 脉冲辉光，`getWindUpThreshold()` 按星级变化 | `AcBattleAnimator.tsx` |
| P1 | 星级视觉差异化 | `getPulseScale()`/`getProjectileScale()` 按星级缩放弹丸/粒子/风压 | `AcBattleAnimator.tsx` |
| P2 | 花色差异化命中 | ♠扫切线/♥星尘/♦六边形碎片/♣火星升腾，形状全不同 | `AcBattleAnimator.tsx` + `.scss` |
| P2 | 伤害数字合并 | `batchMapRef` 跟踪 0.4s 窗口，累加值输出 `.ac-hero-float.is-batched` 放大效果 | `AcBattleAnimator.tsx` |
| P3 | 瀑布式错帧 | `slotIdx × stagger` GSAP delay，攻击/DoT 40ms，治疗/护盾 8ms，fireTrigger + fireProjectile 同步 | `AcBattleAnimator.tsx` |

### 12.2 星级缩放系数

| 星级 | Wind-up 阈值 | 脉冲峰值 | 弹丸尺寸 | 粒子系数 | 面板风压 |
|------|-------------|---------|---------|---------|---------|
| ★ 黑铁 | 90% CD | 1.10× | 1.075× | 1.05× | 3.5px |
| ★★ 白银 | 86% CD | 1.13× | 1.15× | 1.10× | 4.5px |
| ★★★ 黄金 | 80% CD | 1.17× | 1.30× | 1.20× | 5.5px |
| ★★★★ 彩虹 | 72% CD | 1.26× | 1.60× | 1.40× | 7.0px |

### 12.3 四色命中效果对比

| 花色 | 基础效果 | 独有增强 | 形状标识 | 面板冲击色 | 星爆 Emoji |
|------|---------|---------|---------|-----------|-----------|
| ♠ ATTACK | 菱形溅射环 | 方向性扫切线（±45° 随机） | 线/角 | ⬛ 黑色 | 💥 |
| ♥ HEAL | 波形扩散 | 6 颗星尘光点飘升 | 点/飘升 | 🔴 红色 | ❤️ |
| ♦ SHIELD | ~~圆形环~~ → 六边形屏障展开 | 4 片六角碎片飞散 | 几何/碎片 | 🔵 蓝色 | 🛡️ |
| ♣ DOT | 火焰爆燃 | 5 颗火星升腾飘散 | 火点/升腾 | 🟢 毒绿 | ☠️ |

### 12.4 设计要点

1. **Wind-up**：蓄力动画是 CSS 驱动（`drop-shadow` + `brightness`），释放动画是 GSAP 驱动（scale 脉冲 + elastic 回弹）。两者分离，互不干扰。
2. **星级差异化**：所有系数均为连续的线性函数 `f(rank) = base + (rank / 8) * range`，便于平衡调整。
3. **数字合并**：修改 `BATCH_WINDOW = 0.4` 可控制合并灵敏度。`batchMapRef` 在 simTime 过期，自然消除无需手动清理。
4. **错帧方案 B**：攻击/DoT 类用 40ms/slot，治疗/护盾类用 8ms/slot。方案 B 在保留辅助效果紧凑性的同时，给伤害类更多视觉间隔。延迟仅作用于视觉呈现（GSAP timeline delay），不影响游戏逻辑时间线。
5. **无障碍**：所有动画受 `prefers-reduced-motion` 媒体查询控制。

---

## 十三、🎯 StS 打击手感增强（Phase 4 — 2026-07-23）

> 基于杀戮尖塔（Slay the Spire）/ 炉石战棋（Hearthstone Battlegrounds）战斗动画研究，实施的 5 项 P0/P1 手感优化。

### 13.1 设计目标

在 Phase 2（打击感）+ Phase 3（研究驱动）基础上进一步优化**攻击方向感**、**护盾存在感**和**触发仪式感**：

| 来源 | 借鉴点 | 本项目的适配 |
|------|--------|------------|
| **StS 卡牌触发的物理运动** | 卡牌从手牌飞出到桌中 | CD 满时卡牌**跃起冲锋**（y:-12）再弹性归位 |
| **StS 伤害数字的径向冲击波** | 数字弹出时带微型扩散圆环 | 浮字 `::after` 径向渐变圆环 0.3s |
| **StS 受击方向性** | 攻击方向决定受击方偏移方向 | 方向性 squash（上下布局/来自上方→向下歪）|
| **炉石战棋错帧方案** | 重要 vs 次要动画不同延迟 | 攻 40ms / 辅 8ms 分离错帧 |
| **Hearthstone 护盾格挡反馈** | 护盾受击时闪烁 + 数字变色 | 护盾条 `brightness(2.2)` 脉冲 + 浮字变蓝色系 |

### 13.2 P0 优化清单

| P | 优化 | 核心改动 | 文件 |
|---|------|---------|------|
| P0 | **触发冲锋动画** | GSAP timeline：`y: -12` + `scale: pulseScale` → 弹性归位，取代原地 scale 脉冲 | `AcBattleAnimator.tsx:815-830` |
| P0 | **护盾吸收反馈** | 护盾条 `brightness(2.2)` 脉冲 50ms + 头像区浮字 `.ac-hero-float.is-shielded` 蓝色系 + 🛡️ 图标 | `AcBattleAnimator.tsx` + `.scss` |

### 13.3 P1 优化清单

| P | 优化 | 核心改动 | 文件 |
|---|------|---------|------|
| P1 | **错帧方案 B** | `getStaggerForSuit()` / `getStaggerForEffect()`: 攻击/DoT 40ms, 治疗/护盾 8ms | `AcBattleAnimator.tsx` |
| P1 | **方向性受击形变** | `squashCard()` 新增 `fromAbove` 参数：对手攻击→卡牌向下歪，玩家攻击→卡牌向上歪 | `AcBattleAnimator.tsx` |
| P1 | **浮字冲击波** | 🆕 已迁移为头像区浮动 `.ac-hero-float`，冲击波圆环随旧系统移除 | `AcBattleAnimator.scss` |

### 13.4 触发冲锋规格

```
┌────────────────────────────────────────────┐
│  CD 满 → 卡牌触发脉冲                       │
│                                            │
│  Phase 1 (0.1s, power2.out):              │
│    y: -12          ← 跃起 12px            │
│    scale: 1.10×★    ← 星级缩放            │
│    boxShadow: 辉光   ← 星级辉光半径          │
│                                            │
│  Phase 2 (0.5s, elastic.out):              │
│    y: 0             ← 回弹归位              │
│    scale: 1                                │
│    boxShadow: none                          │
└────────────────────────────────────────────┘
```

- 取代原方案：原地 `scale: pulseScale` → `scale: 1`（无位移）
- 星级越高跃起辉光越强（`glowSize = 12 + rank/8 × 30`）
- 兼容 Wind-up 蓄力、slot 错帧、面版震动

### 13.5 护盾吸收反馈规格

```
命中判定：
  事件类型为 ATTACK 或 DOT
  AND 目标方 shield > 0
  → 触发护盾吸收反馈

视觉反馈链：
  1. 护盾条 (`.ac-shield-fill`) brightness(2.2) saturate(1.8) 50ms → 0.25s 渐变恢复
  2. 伤害浮字添加 `.is-shielded` class
     → --float-color 覆盖为护盾蓝色 (#60a5fa)
     → `::before` 添加 🛡️ 图标
     → filter: saturate(0.6) 降低饱和度，表示"伤害被格挡"
```

### 13.6 方向性受击规格

```
布局：对手在上 → 玩家在下

攻击来源 → 受击方向:
  对手 (上方) 攻击玩家卡牌 → 玩家卡牌向下位移 (+y, dir=1)
  玩家 (下方) 攻击对手卡牌 → 对手卡牌向上位移 (-y, dir=-1)

形变序列 (与原有 squash 一致，增加 x 位移):
  Phase 1 (0.08s): x: dir×8, scaleX: 1.2, scaleY: 0.8
  Phase 2 (0.1s):  x: 0, scaleX: 1.05, scaleY: 0.95
  Phase 3 (0.25s): elastic.out(1, 0.3) — 全归位
```

### 13.7 错帧方案 B 规格

| 效果类型 | 每 slot 延迟 | 9 slot 总跨度 |
|---------|-------------|--------------|
| ♠ ATTACK | 40ms | 320ms (≈5帧) |
| ♣ DOT | 40ms | 320ms |
| ♥ HEAL | 8ms | 64ms (≈1帧) |
| ♦ SHIELD | 8ms | 64ms |

### 13.8 🆕 头像区浮字飘散规格（替代旧卡牌浮字）

```scss
// 所有浮字从头像区向左/向右飘散，随机路径
@keyframes hero-float-left {
  0%   { opacity: 1; transform: translateY(-50%) translateX(0) scale(1) rotate(0deg); }
  100% { opacity: 0; transform: translateY(-50%) translateX(var(--float-x, -50px)) translateY(var(--float-y, -20px)) scale(0.5) rotate(var(--float-rot, -10deg)); }
}

@keyframes hero-float-right {
  0%   { opacity: 1; transform: translateY(-50%) translateX(0) scale(1) rotate(0deg); }
  100% { opacity: 0; transform: translateY(-50%) translateX(var(--float-x, 50px)) translateY(var(--float-y, -20px)) scale(0.5) rotate(var(--float-rot, 10deg)); }
}

// 有益（左飘）vs 有害（右飘）
.ac-hero-float {
  &.is-positive { left: -4px; animation: hero-float-left ...; }
  &.is-negative { right: -4px; animation: hero-float-right ...; }
}
```

- 旧 `ac-animator__float`（卡牌上方显示数值）已移除
- 旧 `ac-hp-dot-tick` / `ac-hp-hot-tick`（HP 条位置浮动）已移除
- 旧 `ac-animator__fatigue-float`（VS 区疲劳数字）已移除
- 卡牌保留：CD 进度条、Wind-up 脉冲、星级辉光、DoT 燃烧环
