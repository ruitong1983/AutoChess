# [已废弃] Casino Luxe 配色方案 — 赌场奢华风视觉改造

> ⛔ **此方案已废弃。** 2026-07-23 已切换为 **Pixel Candy** 可爱像素风主题。
> 详见 `DESIGN.md` 和 `.claude/rules/apple-hig-design.md` 中的 Pixel Candy 色板。
> 保留此文件仅作为历史参考。

> **改造目标**：解决当前 Apple HIG 深色模式配色同质化问题，建立 AutoChess 专属的赌场奢华视觉身份

## 1. 设计原则

| # | 原则 | 说明 |
|---|------|------|
| 1 | **暖底代替冷底** | 背景从冷蓝黑 `#0f0f1a` 改为暖黑 `#0c0808`，整个 UI 基调从"科技感"转向"奢华感" |
| 2 | **三区三色** | 左栏(商店)暖红、中栏(棋盘)绿毛毡、右栏(信息)深蓝，通过半透明底色叠加实现，不破坏玻璃一致性 |
| 3 | **金色节制** | 金色只出现在 VS、星级、结算、牌型判定等关键时刻，日常交互选中/拖拽改用酒红品牌色 |
| 4 | **品牌主色转移** | 亮红 `#e94560` → 深酒红 `#8b1a1a`，更沉稳、更耐久、更赌场 |
| 5 | **毛毡可见** | 棋盘绿色毛毡质感从 `6%` 透明度提升到 `12%`，肉眼可见但不抢眼 |

## 2. 颜色 Token 变更清单

### 2.1 背景 & 表面

| Token | 旧值 | 新值 | 说明 |
|-------|------|------|------|
| `--color-bg` | `#0f0f1a` | `#0c0808` | 暖黑基底 |
| `--color-surface` | `#1a1a2e` | `#1a0e0e` | 深酒红面板 |
| `--color-surface-alt` | `#16213e` | `#120a0a` | 更深变体 |

### 2.2 玻璃体系

| Token | 旧值 | 新值 | 说明 |
|-------|------|------|------|
| `--glass-bg` | `rgba(26,26,46,0.65)` | `rgba(30,12,12,0.68)` | 暖玻璃底色 |
| `--glass-bg-alt` | `rgba(22,33,62,0.55)` | `rgba(18,10,10,0.6)` | 侧栏玻璃 |

### 2.3 品牌色

| Token | 旧值 | 新值 | 说明 |
|-------|------|------|------|
| `--color-primary` | `#e94560` | `#8b1a1a` | 深酒红主色 |
| `--color-primary-hover` | `#ff6b81` | `#a02020` | 主色 hover |
| `--color-secondary` | `#0f3460` | `#120a0a` | 次要底色 |
| `--color-secondary-hover` | `#1a4a8a` | `#1a0e0e` | 次要 hover |

### 2.4 新增颜色 Token

| Token | 色值 | 说明 |
|-------|------|------|
| `--color-crimson` | `#8b1a1a` | 酒红品牌色（主按钮/强调） |
| `--color-crimson-hover` | `#a02020` | 酒红 hover |
| `--color-crimson-glow` | `rgba(139,26,26,0.3)` | 酒红光晕（替代旧金色光晕） |
| `--color-felt` | `#1a5c2a` | 绿色毛毡（棋盘） |
| `--color-felt-light` | `#2d7a3e` | 毛毡亮色 |
| `--color-felt-glow` | `rgba(26,92,42,0.25)` | 毛毡光晕 |
| `--color-gold-strong` | `#c8922a` | 沉稳暗金（节制使用） |
| `--color-gold-light` | `#dbb042` | 亮金色（VS/星级） |
| `--color-gold-glow` | `rgba(200,146,42,0.35)` | 金色光晕 |
| `--color-navy` | `#1a2a4a` | 信息栏深蓝 |
| `--color-navy-light` | `#2a4a7a` | 深蓝亮色 |

### 2.5 金色变体 — 节制使用

`--color-gold` 保留为 `#ffd700` 限制使用，新增暗金通道：

| 场景 | 用什么色 | 辉光 |
|------|---------|------|
| VS ⚔️ | `--color-gold-light` | `drop-shadow(0 0 16px ...)` |
| ★★★ 金星级 | `--color-gold-light` | `0 0 8px rgba(...)` |
| ★★★★ 彩虹级 | 保留现有 | 不变 |
| 牌型判定标题 | `--color-gold-strong` | `drop-shadow` |
| 结算标题 | `--color-gold-light` | 大辉光 |
| **选中卡牌** | ~~金色~~ → `--color-crimson` | 红色光晕 |
| **拖拽悬停** | ~~金色~~ → `--color-crimson` + 白边 | 红色光晕 |
| **价格标签** | `--color-silver`(1-2费) / `--color-gold`(3费+) | 3费以上才加 |
| **星级颜色** | 铁灰/#777 / 银/`--color-silver` / 金/`--color-gold-light` / 彩虹 | 按星级递增 |

### 2.6 花色颜色 — 沉稳化

|花色|旧值|新值|联想|
|----|----|----|----|
| `--color-heart` | `#ff2d55` | `#c41e3a` | 深红丝绒 |
| `--color-diamond` | `#ff6b6b` | `#c8760a` | 琥珀金 |
| `--color-spade` | `#2c2c3a` | `#1c1c2a` | 黑檀木 |
| `--color-club` | `#2d8a4e` | `#2a6e3a` | 墨绿筹码 |

### 2.7 语义色 — 降低饱和度

| Token | 旧值 | 新值 | 说明 |
|-------|------|------|------|
| `--color-success` | `#34c759` | `#2e7d32` | 深绿，非 Apple 亮绿 |
| `--color-warning` | `#ff9f0a` | `#b8860a` | 暗金橙 |
| `--color-error` | `#ff453a` | `#8b1a1a` | 与酒红主色统一 |
| `--color-accent` | `#007aff` | `--color-gold-strong` | 链接高亮用暗金 |

### 2.8 战斗语义色

| Token | 旧值 | 新值 | 说明 |
|-------|------|------|------|
| `--color-battle-heal` | `#4caf50` | `#2e7d32` | 治疗深绿 |
| `--color-battle-shield` | `#42a5f5` | `#1a4a7a` | 护盾深蓝 |
| `--color-battle-attack` | `#ff1744` | `#c41e3a` | 攻击深红 |
| `--color-battle-dot` | `#ff9100` | `#b8860a` | DoT 暗金 |

## 3. 三栏分区染色方案

### 3.1 染色逻辑

三个栏位保留统一的暖玻璃基底，通过 **CS 叠加层（background-image 径向渐变）** 实现分区色感：

```
左栏（商店）   中栏（棋盘）     右栏（信息）
rgba(139,26,   棋盘: rgba(26,   rgba(20,40,
26, 0.08)      92, 42, 0.12)   80, 0.08)
径向渐变       绿色毛毡质感     径向渐变
```

### 3.2 实现方式

- **左栏** (`.ac-game__left`)：基底 glass-bg-alt + `radial-gradient(rgba(139,26,26,0.08))`
- **中栏棋盘** (`.ac-hand-board`)：二层叠加：`linear-gradient(135deg, rgba(26,92,42,0.12))` + `radial-gradient(rgba(26,92,42,0.08))`，取代原 0.06 透明度的毛毡
- **右栏** (`.ac-game__right`)：基底 glass-bg-alt + `radial-gradient(rgba(20,40,80,0.08))`
- **顶栏** (`.ac-game__header`)：实心深酒红 `#120808` + 暗金底边 `rgba(200,146,42,0.2)`

## 4. 金色使用纪律

```
金牌等级            使用规则
★★★★ 彩虹    → 保留现有彩色辉光，不做改变
★★★ 金       → --color-gold-light + 辉光
★★ 银        → --color-silver
★ 铁         → #777

交互场景            替代方案
选中卡牌   → --color-crimson 红色光晕 + 白色边框
拖拽悬停   → --color-crimson 红色光晕 + 白色虚线框
价格标签   → 银(1-2费) / --color-gold(3费+) / --color-gold-light(5费)
星级标签   → 按等级使用对应颜色
```

## 5. 影响文件清单

| 文件 | 改动内容 |
|------|---------|
| `src/styles/global.scss` | 更新全部 CSS 变量（~30 个 Token 变更） |
| `DESIGN.md` | 同步 Token 表 §1 Colors + §11 Visual Identity |
| `src/styles/game.scss` | 更新 HP 条渐变色、棋盘毛毡、背景叠加 |
| `src/components/ac-layout/AcGameLayout.scss` | 左栏暖红、右栏深蓝径向渐变叠加 |
| `src/components/ac-board/AcHandBoard.scss` | 增强绿色毛毡质感（6%→12%） |
| `src/components/ac-shop/AcShopPanel.scss` | 商店按钮阴影色从 `rgba(233,69,96,...)` → `rgba(139,26,26,...)` |
| `src/components/ac-header/AcTopBar.scss` | 酒红实心底 + 暗金底边 |
| `src/components/ac-card/AcCardSlot.scss` | 选中态金色→酒红，星级色更新 |
| `.claude/rules/apple-hig-design.md` | 补充 Casino Luxe 设计规则章节 |
| `design-preview.html` | 同步新色板 |

## 6. 视觉质量验收标准

| 检查项 | 通过条件 |
|--------|---------|
| 整体色温 | 从冷蓝黑变为暖深色，不刺眼不偏紫 |
| 绿色毛毡可见 | 棋盘区有明显绿色透光感，而非只有灰色玻璃 |
| 三栏区别 | 左/中/右背景色肉眼可区分 |
| 金色节制 | 选中卡牌/拖拽不再用金色，改为酒红 |
| 卡牌花色 | 新花色颜色不刺眼，和整体调性融合 |
| HP 条 | 渐变从酒红-暗金-深绿而非亮红亮绿 |
| 按钮 | 主按钮深酒红，hover 上浮效果正常 |
| 可读性 | 所有文字在暗色背景上清晰可读 |
