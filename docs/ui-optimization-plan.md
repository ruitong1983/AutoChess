# 🎨 UI 优化方案：Apple HIG + Casino Luxe

> 基于 `DESIGN.md` 的完整审计，2026-07-23
> 优先级：🔴 必须 → 🟡 建议 → 🟢 锦上添花

---

## 总体发现

| 维度 | 评分 | 说明 |
|------|------|------|
| 结构层（Apple HIG） | 🟢 90% | 毛玻璃/spring/elevation 体系基本完整 |
| 主题层（Casino Luxe） | 🟡 60% | 全局变量已正确，但大量组件仍有旧色残留 |
| 战斗动画 | 🟡 70% | 特效色仍是旧 Apple 亮色，未对齐 Casino Luxe |
| 色值一致性 | 🔴 40% | 约 20+ 处硬编码旧色值未清理 |

---

## 🔴 P0 — 必须修复（色值残留 + 风格冲突）

### P0-1: 旧 Apple Blue 残留

| 位置 | 当前值 | 应替换为 | 原因 |
|------|--------|---------|------|
| `AcHandPreview.scss:89` | `rgba(0, 122, 255, 0.12)` | `rgba(200, 146, 42, 0.12)` | Casino Luxe 无蓝色 accent |
| `AcGameLayout.scss:44` | `rgba(22, 33, 62, 0.85)` | `rgba(18, 10, 10, 0.85)` | 左栏 Firefox fallback 仍是旧蓝 |
| `AcGameLayout.scss:86` | `rgba(22, 33, 62, 0.85)` | `rgba(18, 10, 10, 0.85)` | 右栏 Firefox fallback |
| `AcGameLayout.scss:99` | `rgba(26, 26, 46, 0.92)` | `rgba(30, 12, 12, 0.92)` | 通用区块 Firefox fallback |

### P0-2: 旧 Apple Red (#e94560 / #ff6b81) 残留

| 位置 | 当前值 | 应替换为 |
|------|--------|---------|
| `AcContextMenu.scss:51` | `rgba(233, 69, 96, 0.2)` | `rgba(139, 26, 26, 0.2)` — `--color-crimson` |

### P0-3: 旧 Apple 亮色战斗特效（`AcBattleAnimator.scss`）

这是最大的一块，特效色全部用的是旧版 Apple 亮色系：

| 色值 | 出现次数 | 旧含义 | Casino Luxe 替代 |
|------|---------|--------|-----------------|
| `rgba(255, 23, 68, ...)` | 8 处 | 攻击红（旧 `#ff1744`） | `rgba(196, 30, 58, ...)` — `--color-battle-attack` |
| `rgba(76, 175, 80, ...)` | 3 处 | 治疗绿（旧 `#4caf50`） | `rgba(46, 125, 50, ...)` — `--color-battle-heal` |
| `rgba(255, 145, 0, ...)` | 5 处 | DoT 橙（旧 `#ff9100`） | `rgba(184, 134, 10, ...)` — `--color-battle-dot` |
| `rgba(255, 215, 0, ...)` | 16 处 | 亮金（旧 `#ffd700`） | `rgba(200, 146, 42, ...)` 或 `rgba(219, 176, 66, ...)` |
| `rgba(183, 28, 28, ...)` | 1 处 | Ghost bar 渐变 | `rgba(139, 26, 26, ...)` |
| `rgba(255, 87, 34, ...)` | 1 处 | Ghost bar 渐变 | `rgba(200, 146, 42, ...)` |
| `rgba(255, 0, 0, ...)` | 3 处 | 红色伤害 | `rgba(154, 32, 32, ...)` — `--color-error` |

这些特效色在 `AcBattleAnimator.scss` 中分散在约 40 个选择器里，建议策略性替换：
1. 先用 `rgba(--color-battle-*, alpha)` 的方式**通过 CSS 变量引用**（但 rgba 不支持 CSS 变量插值）
2. 最优方案：**在 global.scss 新增 `--battle-alpha-*` 透明度变量**，或在 Animator.scss 顶部定义一批 `$attack-rgba` SCSS 变量引用 token

**推荐做法** — 在 `AcBattleAnimator.scss` 顶部添加 SCSS 变量映射：
```scss
$attack-color: rgba(196, 30, 58, 1);   // --color-battle-attack
$heal-color: rgba(46, 125, 50, 1);     // --color-battle-heal
$shield-color: rgba(26, 74, 122, 1);   // --color-battle-shield
$dot-color: rgba(184, 134, 10, 1);     // --color-battle-dot
$gold-color: rgba(200, 146, 42, 1);    // --color-gold
$gold-light-color: rgba(219, 176, 66, 1); // --color-gold-light
$error-color: rgba(154, 32, 32, 1);    // --color-error
```
然后所有特效色引用 `rgba($attack-color, 0.5)` 等，实现单点维护。

### P0-4: Card slot 白色背景

| 位置 | 当前值 | 应替换为 |
|------|--------|---------|
| `AcCardSlot.scss:13` | `background: #fff` | `background: var(--color-surface, #1a0e0e)` |

卡牌白色背景在深色主题下太突兀，应为深色面板色。

---

## 🟡 P1 — 建议修复（主题对齐 + 动画规范）

### P1-1: 商店选项紫色调（与 Casino Luxe 冲突）

| 位置 | 当前值 | 建议替换 |
|------|--------|---------|
| `AcShopPanel.scss:251` | `rgba(60, 30, 80, 0.6)`, `rgba(20, 20, 50, 0.8)` | Casino Luxe 酒红/暗金调性：`rgba(139, 26, 26, 0.4)`, `rgba(30, 12, 12, 0.7)` |
| `AcShopPanel.scss:289` | `rgba(40, 40, 70, 0.8)`, `rgba(20, 20, 45, 0.9)` | 同上 |

牌背面当前是**紫色调**（好像魔术/神秘风格），应改为**赌场暗红色调**以匹配 Casino Luxe。

### P1-2: 旧 gold (#ffd700) 在 AcHandPreview 中的残留

| 位置 | 当前值 | 建议替换 |
|------|--------|---------|
| `AcHandPreview.scss:25,54,55,56,99,113` | `rgba(255, 215, 0, ...)` | `rgba(200, 146, 42, ...)` 或使用 `--color-gold-glow` |
| `AcHandPreview.scss:55` | `border-color: rgba(255, 215, 0, 0.2)` | `color-mix(in srgb, var(--color-gold) 20%, transparent)` 或直接写 `rgba(200, 146, 42, 0.2)` |

### P1-3: AcCardDetail 背景未用 glass token

| 位置 | 当前值 | 建议替换 |
|------|--------|---------|
| `AcCardDetail.scss:7` | `background: rgba(22, 26, 38, 0.92)` | `background: var(--glass-bg)` |

### P1-4: 战斗动画中 ease-out/linear 未用 spring

| 位置 | 当前值 | 建议替换 |
|------|--------|---------|
| `AcBattleAnimator.scss:285` | `ease-in-out infinite` | `var(--spring) infinite` |
| `AcBattleAnimator.scss:318` | `linear infinite` | `var(--spring) infinite` |
| `AcBattleAnimator.scss:347` | `ease-out forwards` | `var(--spring) forwards` |
| `AcBattleAnimator.scss:392` | `ease-out forwards` | `var(--spring) forwards` |
| `AcBattleAnimator.scss:454` | `ease-out forwards` | `var(--spring) forwards` |
| `AcBattleAnimator.scss:523` | `linear infinite` | `var(--spring) infinite` |
| `AcBattleAnimator.scss:549` | `ease-out` | `var(--spring)` |
| `AcBattleAnimator.scss:561` | `ease-out` | `var(--spring)` |
| `AcBattleAnimator.scss:582` | `ease-out forwards` | `var(--spring) forwards` |
| `AcBattleAnimator.scss:592` | `ease-out forwards` | `var(--spring) forwards` |
| `AcBattleAnimator.scss:636` | `ease-out forwards` | `var(--spring) forwards` |
| `AcBattleAnimator.scss:662` | `linear infinite` | 这个可保留（hue-rotate 循环适合 linear） |
| `AcBattleHud.scss:78` | `transition: width 0.15s linear` | `transition: width 0.15s var(--spring)` |

这些是战斗中的闪现/命中/爆炸动画，`ease-out` 的"突然出现然后减速"效果 vs spring 的"回弹"效果各有适用场景。建议：
- **瞬间特效**（hit-flash, impact-flash, screen-shake）→ `ease-out` 可保留（需要突兀感）
- **持续性动画**（dot-flicker, glow-pulse, star-burst）→ 改用 `var(--spring)`

### P1-5: HP ghost bar 硬编码色值

| 位置 | 当前值 | 建议替换 |
|------|--------|---------|
| `AcBattleAnimator.scss:611` | `rgba(183, 28, 28, ...)`, `rgba(255, 87, 34, ...)` | `--color-battle-attack` 或 `--color-error` 的变体 |
| `AcBattleField.scss:69` | `#ef5350` | `var(--color-error)` 或 `var(--color-battle-attack)` |

---

## 🟢 P2 — 锦上添花（视觉增强）

### P2-1: 棋盘增加毛毡质感

当前棋盘只有简单的绿色调渐变（`AcHandBoard.scss:12`），可以增强为:
```scss
background-image: 
  repeating-linear-gradient(...),  // 毛毡织物纹理
  radial-gradient(...);             // 原有 vignette
```

### P2-2: 金色渐变统一使用 token

`AcBattleAnimator.scss` 中的 VS/Kill Banner 金色高亮应统一使用 `--gradient-gold` 和 `--color-gold-glow`：
```scss
// 当前（硬编码）
text-shadow: 0 0 20px rgba(255, 215, 0, 0.6);
// 建议
text-shadow: 0 0 20px var(--color-gold-glow);
```

### P2-3: 右键菜单（AcContextMenu）风格升级

当前菜单项 hover 色是旧亮红，应改为 `--color-crimson-glow`。已计划但未实现。

### P2-4: 商店牌背图案升级

当前牌背是简单的斜条纹，可改为赌场风格金线密码花纹。

### P2-5: 顶栏毛玻璃

`AcTopBar.scss` 当前顶栏是纯色实心 `#120808`，可改为轻毛玻璃：
```scss
background: rgba(18, 8, 8, 0.85);
backdrop-filter: blur(12px);
```
保持深酒红本色但增加毛玻璃通透感。

---

## 📊 工作量估算

| 优先级 | 项数 | 文件数 | 预估时间 |
|--------|------|--------|---------|
| 🔴 P0 | 4 类 | ~6 文件 | 2-3 小时 |
| 🟡 P1 | 5 项 | ~5 文件 | 2-3 小时 |
| 🟢 P2 | 5 项 | ~5 文件 | 1-2 小时 |
| **合计** | **14 项** | **~10 文件** | **5-8 小时** |

---

## 🎯 推荐执行顺序

```
Phase 1（P0）: 色值残留清理
  1. AcGameLayout.scss Firefox fallback 蓝→暖红
  2. AcContextMenu.scss 旧红→酒红
  3. AcCardSlot.scss 白→深色
  4. AcHandPreview.scss 蓝/亮金→暗金

Phase 2（P0）: 战斗特效色值更新
  1. AcBattleAnimator.scss 全局替换旧 rgba → Casino Luxe rgba
  2. 添加 SCSS 变量映射表

Phase 3（P1）: 主题对齐 + 动画规范
  1. AcShopPanel.scss 紫→酒红
  2. AcCardDetail.scss glass token
  3. 动画曲线 spring 化（选择性）

Phase 4（P2）: 视觉增强
  1. 顶栏毛玻璃
  2. 棋盘毛毡质感
  3. 金色渐变 token 统一
```

---

> **核心原则:** 先清理硬编码旧值（P0），再统一 token 引用（P1），最后做视觉增强（P2）。
> 完成后再跑一遍 `autochess-hig-enforcer` 验证通过率。
