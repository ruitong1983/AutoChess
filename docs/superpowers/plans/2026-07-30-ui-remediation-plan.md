# UI 整改方案 — DESIGN.md 对齐审计

> 对照 `DESIGN.md` 最新规范逐项审计所有 UI 组件，识别偏离并制定修复计划。
> 审计日期：2026-07-30

---

## 优先级定义

| 等级 | 说明 |
|------|------|
| **P0** | 功能缺失 — 规范有但代码中不存在，影响用户体验 |
| **P1** | 严重偏离 — 值与规范不一致，明显可见且影响一致性 |
| **P2** | 中等偏离 — 不一致的最佳实践 / 轻微视觉偏差 |
| **P3** | 低优先 — 装饰性 / 仅影响细节品质 |

---

## ~~1. 🚨 P0 — 布局：右栏缺失~~ ❌ 暂不实施

> **用户决策：** 维持当前双栏布局，右栏待实际项目需求明确时再添加。
>
> `AcHandPreview`（牌型预览）组件已存在，当前未接入主布局。后续如需加入右栏再做。

---

## 3. 🔴 P1 — 缺少 `--color-battle-attack` CSS 变量 ✅

### 修复结果
- `global.scss`: 添加 `--color-battle-attack: #ff7a8a;` 变量
- `AcBattleAnimator.scss` 保留 SCSS 变量 `$cl-attack` 别名（编译时解析，兼容现有用法）

### 改动文件
- `src/styles/global.scss` — +1 行

---

## 4. 🔴 P1 — 全局 `--card-height` 比例错误 ✅

### 修复结果
- `global.scss:125`: `--card-height: calc(var(--card-width) * 43 / 33)`（43:33 ≈ 1.303，匹配像素卡素材）
- 各组件局部覆盖保持不变（向后兼容）

### 改动文件
- `src/styles/global.scss` — 1 行修改

---

## 5. 🔴 P1 — HP 条高度不统一 ✅

### 修复结果
- `game.scss`（战斗加载 VS 画面）: 保留大高度 `clamp(28px, 2vw, 36px)`（含内置 HP 文字）
- `AcBattleField.scss`（结算）: 统一为 `clamp(12px, 0.8vw, 18px)`
- `AcBattleHud.scss`（战斗 HUD）: 统一为 `clamp(12px, 0.8vw, 18px)`（同时 vh → vw）

### 改动文件
3 个文件，~6 行

---

## 6. 🟡 P2 — `--color-text-secondary` 变量不存在 ✅

### 修复结果
- `AcLeaderboard.scss`: 6 处 `var(--color-text-secondary)` → `var(--color-text-dim)`
- `AcBattleAnimator.scss`: 1 处替换
- `AcTopBar.scss`: 1 处替换（额外发现）

所有源码中不存在的 `--color-text-secondary` 已清理。

### 改动文件
3 个文件，~8 行

---

## 7. 🟡 P2 — Battle Loading 装饰动画保留 `ease-in-out` ✅

### 评估结论
战斗加载画面是**电影化场面**（VS 爆裂、火焰、火花），非标准 UI 交互。DESIGN.md 的 `var(--spring)` 规则面向交互动画，不适用此处。

- 循环装饰动画（flame-dance, screen-shake, ember-fall 等）→ 保留 `ease-in-out`
- 刀光斜斩入场动画（`slash-1/2`）→ 替换为 `var(--spring)`（一次性入场动画）

### 改动文件
- `AcBattleLoading.scss` — 2 行（slash 动画替换）

---

## 8. 🟡 P2 — `AcBattleAnimator.scss` 残留 `ease-in-out`

### 评估结论
- `silver-shimmer` 装饰动画保留 `ease-in-out`（无限循环装饰动画的特殊情况）
- `anim-rainbow-shift` 使用 `linear` 合理（色相旋转）
- 不做修改，合理使用

---

## 9. 🟡 P2 — `ac-hp-text` 颜色硬编码白色 ✅

### 修复结果
- `global.scss`: 添加 `--color-hp-text: #fff` 变量
- `game.scss` / `AcBattleField.scss` / `AcBattleHud.scss`: 3 处 `color: #fff` → `var(--color-hp-text)`

### 改动文件
4 个文件，~4 行

---

## 10. 🟢 P3 — Press Start 2P 字号违规（14px）✅

### 修复结果
- `AcTopBar.scss`: `.ac-topbar__rank-text` 字体从 `var(--font-pixel-heading)`（Press Start 2P）改为 `var(--font-pixel-mono)`（VT323），14px 可用

### 改动文件
1 个文件，1 行

---

## 11. 🟢 P3 — 棋盘背景为蓝绿色调（偏离粉色主题）✅

### 修复结果
- `AcHandBoard.scss`: 深蓝绿 `rgba(26, 42, 58, ...)` 背景替换为 `var(--color-felt)` / `var(--color-felt-glow)` 暖粉毛毡

### 改动文件
1 个文件，2 行

---

## 12. 🟢 P3 — 结算面板 `background` 使用 `rgba(0,0,0,0.2)` 硬编码 ✅

### 修复结果
- `AcBattleSettlement.scss`: `background: rgba(0,0,0,0.2)` → `var(--glass-bg)`，消除硬编码回退值

### 改动文件
1 个文件，~3 行

---

## 13. 🟢 P3 — 英雄选择页遮罩使用深色背景

### 保留
`AcHeroSelect.scss` 全屏遮罩 `rgba(15, 7, 20, 0.92)` 是全屏覆盖层，与面板毛玻璃不同场景，保留纯色合理。

---

## 14. 🟢 P3 — CardDetail 使用硬编码回退值 ✅

### 修复结果
- `AcCardDetail.scss`: 清理全部 8 处 `var(--xxx, #fallback)` 回退值，包括 glass-bg/glass-border/elevation/spring/语义色等

### 改动文件
1 个文件，~36 行清理

---

## ~~15. 🟢 P3 — AcLeaderboard 文字阴影~~ 暂缓

### 现状
- 排行榜标题使用 `var(--font-pixel-heading)` 第 33 行：`font-size: 18px` — 满足 ≥18px 要求 ✓
- 但缺少像素字体在浅色背景上的文字阴影，可读性可能受影响

### 修复方案
- 可选：添加 `text-shadow` 提升可读性

### 工作量估计
- ~2 行

---

## 优先级分布汇总（更新）

| 优先级 | 数量 | 项目 |
|--------|------|------|
| **P0** | — | 右栏相关项已暂缓 ❌ |
| **P1** | 3 | battle-attack 变量缺失、card-height 全局错误、HP 条不统一 |
| **P2** | 4 | text-secondary 变量不存在、ease-in-out 违规（2处）、hp-text 颜色硬编码 |
| **P3** | 5 | 像素字体字号、棋盘色调、结算背景、英雄选择遮罩、CardDetail 硬编码 |

---

## 实施状态总览

| 优先级 | 计划 | 已完成 | 暂缓/保留 |
|--------|------|--------|-----------|
| **P1** | 3 | 3 ✅ | 0 |
| **P2** | 4 | 3 ✅ + 1 评估保留 | 0 |
| **P3** | 5 | 4 ✅ + 1 保留 + 1 暂缓 | 1 |

## 改动文件清单

| 文件 | 修改内容 |
|------|---------|
| `src/styles/global.scss` | +`--color-battle-attack`, +`--color-hp-text`, 修正 `--card-height` 比例 |
| `src/styles/game.scss` | HP 文字色 `#fff` → `var(--color-hp-text)`, HP 条高度调整 |
| `src/components/ac-battle/AcBattleField.scss` | HP 条高度统一, HP 文字色统一 |
| `src/components/ac-battle/AcBattleHud.scss` | HP 条高度统一(vh→vw), HP 文字色统一 |
| `src/components/ac-battle/AcBattleLoading.scss` | slash 动画 `ease-in-out` → `var(--spring)` |
| `src/components/ac-battle/AcBattleSettlement.scss` | 统计面板背景 → 毛玻璃 |
| `src/components/ac-board/AcHandBoard.scss` | 棋盘背景蓝绿 → 暖粉毛毡 |
| `src/components/ac-card/AcCardDetail.scss` | 清理全部硬编码回退值 |
| `src/components/ac-header/AcTopBar.scss` | rank-text VT323 修正, `--color-text-secondary` 替换 |
| `src/components/ac-rank/AcLeaderboard.scss` | `--color-text-secondary` → `--color-text-dim` ×6 |
| `src/components/ac-battle/AcBattleAnimator.scss` | `--color-text-secondary` → `--color-text-dim` |
