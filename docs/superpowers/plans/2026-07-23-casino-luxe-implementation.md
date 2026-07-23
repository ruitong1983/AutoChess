# [已废弃] Casino Luxe 配色方案 — 实施计划

> ⛔ **此方案已废弃。** 2026-07-23 已切换为 **Pixel Candy** 可爱像素风主题。
> 保留此文件仅作为历史参考。

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将 AutoChess 配色从 Apple HIG 通用深色模式改造为赌场奢华风（深酒红 + 祖母绿毛毡 + 克制金色）

**Architecture:** 纯 CSS 改造，不改逻辑。核心改动在 `src/styles/global.scss` 的 CSS 变量，各组件 SCSS 文件中的硬编码颜色同步更新。新增 `--color-crimson` / `--color-felt` / `--color-gold-strong` 等 Token，旧 Token 值替换。两处 TS 硬编码颜色同步更新（AcBattleAnimator.tsx / 已有的 ShopType 类型错误顺手修复）。

**Tech Stack:** SCSS / CSS Variables / TypeScript

**Review fix adoption:**
- A1: Primary hover → `#c0392b` (instead of spec's `#a02020`)
- A2: `--color-secondary: #2a1a1a` (instead of spec's `#120a0a`)
- A3: `--color-error: #9a2020` (instead of spec's `#8b1a1a` — differ from primary)
- B1: Selected card → crimson glow + `border: 2px solid rgba(255,255,255,0.25)` for contrast
- B2: 1-2 cost labels → `--color-text-dim` (keep silver for ★★ star rank)
- D2: Fix ShopType missing extract/fuse

---
### Task 1: 更新 CSS 变量（global.scss + DESIGN.md）

**Files:**
- Modify: `src/styles/global.scss:42-96`
- Modify: `DESIGN.md:28-78`

**Interfaces:**
- Consumes: 无（这是第一个任务）
- Produces: 新的 CSS 变量体系，后续任务依赖

**变更内容：**

- [ ] **Step 1: 更新 global.scss 颜色变量**

修改 `src/styles/global.scss` 中 `:root { ... }` 块的全部颜色变量：

```scss
// 替换 :root 块内第 42-96 行

/* ─── 赌场奢华风配色（Casino Luxe）─────────── */
--color-bg:            #0c0808;    /* 暖黑基底（原 #0f0f1a） */
--color-surface:       #1a0e0e;    /* 深酒红面板（原 #1a1a2e） */
--color-surface-alt:   #120a0a;    /* 更深变体（原 #16213e） */
--color-primary:       #8b1a1a;    /* 深酒红主色（原 #e94560） */
--color-primary-hover: #c0392b;    /* 主色 hover（原 #ff6b81） */
--color-secondary:     #2a1a1a;    /* 次要背景（原 #0f3460） */
--color-secondary-hover: #3a2020;  /* 次要 hover（原 #1a4a8a） */
--color-text:          #e8e8e8;    /* 不变 */
--color-text-dim:      #8899aa;    /* 不变 */
--color-gold:          #c8922a;    /* 沉稳暗金（原 #ffd700） */
--color-silver:        #9a9a9a;    /* 淡银（原 #c0c0c0） */

/* ─── 语义色（降低饱和度，和品牌统一）───────── */
--color-success: #2e7d32;    /* 深绿（原 #34c759） */
--color-warning: #b8860a;    /* 暗金橙（原 #ff9f0a） */
--color-error:   #9a2020;    /* 深红（原 #ff453a，略亮于 primary 以区分） */
--color-accent:  #c8922a;    /* 暗金高亮（原 #007aff） */

/* ─── 花色颜色（沉稳化）──────────────────── */
--color-heart:   #c41e3a;    /* 深红丝绒（原 #ff2d55） */
--color-diamond: #c8760a;    /* 琥珀金（原 #ff6b6b） */
--color-spade:   #1c1c2a;    /* 黑檀木（原 #2c2c3a） */
--color-club:    #2a6e3a;    /* 墨绿筹码（原 #2d8a4e） */

/* ─── 新增 Casino Luxe Token ─────────────── */
--color-crimson:       #8b1a1a;    /* 酒红品牌色 */
--color-crimson-hover: #c0392b;    /* 酒红 hover */
--color-crimson-glow:  rgba(139,26,26,0.35); /* 酒红光晕 */
--color-felt:          #1a5c2a;    /* 绿色毛毡 */
--color-felt-light:    #2d7a3e;    /* 毛毡亮色 */
--color-felt-glow:     rgba(26,92,42,0.25);  /* 毛毡光晕 */
--color-gold-strong:   #c8922a;    /* 沉稳暗金 */
--color-gold-light:    #dbb042;    /* 亮金（VS/星级） */
--color-gold-glow:     rgba(200,146,42,0.35); /* 金色光晕 */
--color-navy:          #1a2a4a;    /* 信息栏深蓝 */
--color-navy-light:    #2a4a7a;    /* 深蓝亮色 */

/* ─── 战斗特效色（沉稳化）────────────────── */
--color-battle-heal:   #2e7d32;    /* 治疗深绿（原 #4caf50） */
--color-battle-shield: #1a4a7a;    /* 护盾深蓝（原 #42a5f5） */
--color-battle-attack: #c41e3a;    /* 攻击深红（原 #ff1744） */
--color-battle-dot:    #b8860a;    /* DoT 暗金（原 #ff9100） */

/* ─── 金色渐变（调整色值）────────────────── */
--gradient-gold: linear-gradient(135deg, #dbb042 0%, #c8922a 50%, #dbb042 100%);
--gradient-red-gold: linear-gradient(135deg, #8b1a1a 0%, #c8922a 100%);
```

保留 `--color-gold: #c8922a`（旧 `#ffd700` 停用，但保留此变量名以兼容已有引用），所有显式 `#ffd700` 的地方按纪律改成对应新色。

- [ ] **Step 2: 同步 DESIGN.md 颜色 Token 表**

修改 `DESIGN.md` 的 §1 Colors 全部 Token 值匹配上述新值。删除旧 Apple HIG 描述（"Apple Green"/"Apple Orange"/"Apple Red"）。

- [ ] **Step 3: 运行 typecheck 确认无错误**

```bash
npm run typecheck
```
Expected: PASS。仅 CSS 变量名不变、值变，不应产生 TS 错误。

- [ ] **Step 4: Commit**

```bash
git add src/styles/global.scss DESIGN.md
git commit -m "feat(theme): update CSS variables for Casino Luxe color scheme"
```

---

### Task 2: 更新布局底色 + 顶栏（AcGameLayout + game.scss + AcTopBar）

**Files:**
- Modify: `src/components/ac-layout/AcGameLayout.scss:38-48`（左栏 tint）
- Modify: `src/components/ac-layout/AcGameLayout.scss:72-79`（右栏 tint）
- Modify: `src/components/ac-layout/AcGameLayout.scss:24-30`（顶栏）
- Modify: `src/styles/game.scss:80-85`（HP 条渐变色）
- Modify: `src/components/ac-header/AcTopBar.scss`（顶栏颜色）

- [ ] **Step 1: 左栏 — 叠加暖红径向渐变**

`AcGameLayout.scss` 中 `.ac-game__left` 添加背景叠加：

```scss
.ac-game__left {
  // ... 保留原有 glass-panel + border-right
  background-image: radial-gradient(
    ellipse at 40% 30%,
    rgba(139, 26, 26, 0.08) 0%,
    transparent 70%
  );
}
```

- [ ] **Step 2: 右栏 — 叠加深蓝径向渐变**

`AcGameLayout.scss` 中 `.ac-game__right` 添加背景叠加：

```scss
.ac-game__right {
  // ... 保留原有 glass-panel + border-left
  background-image: radial-gradient(
    ellipse at 60% 30%,
    rgba(20, 40, 80, 0.08) 0%,
    transparent 70%
  );
}
```

- [ ] **Step 3: 顶栏 — 酒红实心底 + 暗金底边**

`AcGameLayout.scss` 中 `.ac-game__header` 替换为：

```scss
.ac-game__header {
  grid-column: 1 / -1;
  padding: clamp(8px, 0.6vw, 14px) clamp(12px, 1vw, 24px);
  background: #120808;  // 深酒红实心
  // 移除旧 glass-panel mixin
  border-bottom: 1px solid rgba(200, 146, 42, 0.2);  // 暗金底边
  display: flex;
  align-items: center;
  gap: 16px;
  z-index: 10;
}
```

- [ ] **Step 4: 更新 HP 条渐变色**

`game.scss` 中 `.ac-hp-fill` 的渐变从亮色改为沉稳色：

```scss
.ac-hp-fill {
  background: linear-gradient(90deg, #9a2020, var(--color-warning) 50%, var(--color-success));
}
```

- [ ] **Step 5: 更新 AcTopBar.scss 颜色**

确认 `AcTopBar.scss` 中引用的 `--color-heart`（HP）和 `--color-gold`（金币/胜场）自动继承新值。不需要额外改动。

- [ ] **Step 6: Commit**

```bash
git add src/components/ac-layout/AcGameLayout.scss src/styles/game.scss
git commit -m "feat(theme): update layout tints and top bar for Casino Luxe"
```

---

### Task 3: 更新棋盘毛毡 + 仓库（AcHandBoard + AcWarehousePanel）

**Files:**
- Modify: `src/components/ac-board/AcHandBoard.scss:5-14`（绿色毛毡增强）
- Modify: `src/components/ac-board/AcHandBoard.scss:77-83`（拖拽悬停 gold→crimson）
- Modify: `src/components/ac-warehouse/AcWarehousePanel.scss:31`（gold→crimson）

- [ ] **Step 1: 增强棋盘绿色毛毡质感**

`AcHandBoard.scss` 将原来的绿色叠加从 6% 提升到 12%：

```scss
.ac-hand-board {
  width: 100%;
  @include glass-panel(var(--glass-blur-light));
  border-radius: var(--radius-panel);
  padding: clamp(12px, 1vw, 20px);
  @include spring-transition((background, border-color));
  // 增强绿色毛毡质感（6%→12%）
  background-image:
    linear-gradient(135deg, rgba(26, 92, 42, 0.12) 0%, transparent 50%),
    radial-gradient(ellipse at center, rgba(26, 92, 42, 0.08) 0%, transparent 70%);
}
```

- [ ] **Step 2: 棋盘拖拽悬停 gold→crimson**

`AcHandBoard.scss` 中的 `.ac-hand-board__empty.is-hover`：

```scss
&.is-hover {
  background: rgba(139, 26, 26, 0.12);     // crimson 替代 gold
  border-color: var(--color-crimson);
  box-shadow: 0 0 16px 2px rgba(139, 26, 26, 0.25),
              inset 0 0 20px rgba(139, 26, 26, 0.06);
  transform: scale(1.03);
}
```

- [ ] **Step 3: 仓库拖拽悬停 gold→crimson**

`AcWarehousePanel.scss` 中找到 `--color-gold` 引用，改为 `--color-crimson`：

```scss
// 拖拽悬停
.is-drag-over {
  // drag-hover-glow mixin 用的是 rgba(255,215,0,...) gold
  // 替换为 crimson
  outline: 2px solid rgba(139, 26, 26, 0.3);
  outline-offset: -2px;
  background: rgba(139, 26, 26, 0.06);
}
```

- [ ] **Step 4: Commit**

```bash
git add src/components/ac-board/AcHandBoard.scss src/components/ac-warehouse/AcWarehousePanel.scss
git commit -m "feat(theme): enhance board felt and replace gold with crimson for drag states"
```

---

### Task 4: 更新商店颜色 + 按钮（AcShopPanel + _buttons.scss）

**Files:**
- Modify: `src/components/ac-shop/AcShopPanel.scss:96-97`（hover 阴影色）
- Modify: `src/components/ac-shop/AcShopPanel.scss:164-167`（匹配按钮阴影）
- Modify: `src/components/ac-shop/AcShopPanel.scss`（其余 `e94560` 引用）
- Modify: `src/styles/components/_buttons.scss`

- [ ] **Step 1: 更新商店卡牌 hover 阴影色**

`AcShopPanel.scss` 中：

```scss
.ac-shop__card {
  &:hover {
    transform: translateY(-6px);
    box-shadow: var(--elevation-3), 0 0 20px rgba(139, 26, 26, 0.15);
    // 旧值 rgba(233, 69, 96, 0.12)
  }
}
```

- [ ] **Step 2: 更新匹配按钮阴影**

```scss
.ac-shop__prep-actions {
  .ac-btn--primary {
    box-shadow: 0 4px 20px rgba(139, 26, 26, 0.3);
    // 旧值 rgba(233, 69, 96, 0.25)
    &:hover {
      box-shadow: 0 6px 28px rgba(139, 26, 26, 0.4), var(--elevation-2);
    }
  }
}
```

- [ ] **Step 3: 更新其他 `e94560` / `ff6b81` 引用**

搜索 `AcShopPanel.scss` 中所有 `#e94560` / `#ff6b81` 引用，统一替换为 `--color-crimson` / `--color-crimson-hover` / `var(--color-crimson)`。

- [ ] **Step 4: 更新按钮色**

读取 `_buttons.scss`，将所有 `.ac-btn--primary` 的 `background: var(--color-primary)` 保留（已自动指向新色），hover 用 `--color-crimson-hover`。

```scss
// 如需要硬编码 hover 则改为：
&:hover {
  background: var(--color-crimson-hover);
}
```

- [ ] **Step 5: Commit**

```bash
git add src/components/ac-shop/AcShopPanel.scss src/styles/components/_buttons.scss
git commit -m "feat(theme): update shop and button colors to Casino Luxe crimson"
```

---

### Task 5: 更新卡牌视觉（AcCardSlot + AcCardDetail）

**Files:**
- Modify: `src/components/ac-card/AcCardSlot.scss:37-43`（选中态 gold→crimson + 白边）
- Modify: `src/components/ac-card/AcCardSlot.scss:62-67`（窗口高亮 gold→crimson）
- Modify: `src/components/ac-card/AcCardSlot.scss:104`（星级 gold→gold-light）
- Modify: `src/components/ac-card/AcCardDetail.scss`（花色/特效色）

- [ ] **Step 1: 选中态 gold→crimson + 白色边框补偿**

`AcCardSlot.scss` 中 `.ac-card.is-selected`：

```scss
&.is-selected {
  transform: translateY(-14px) scale(1.04);
  border-color: var(--color-crimson) !important;
  // 加白边补偿视觉强度
  box-shadow: var(--elevation-3),
              0 0 40px rgba(139, 26, 26, 0.2),
              inset 0 0 20px rgba(139, 26, 26, 0.06);
  outline: 2px solid rgba(255, 255, 255, 0.25);
  outline-offset: 1px;
}
```

- [ ] **Step 2: 窗口高亮 gold→crimson**

```scss
&.is-window-highlight {
  box-shadow: 0 0 20px rgba(139, 26, 26, 0.3), inset 0 0 15px rgba(139, 26, 26, 0.08);
  border-color: var(--color-crimson) !important;
}
```

- [ ] **Step 3: 更新星级颜色**

`AcCardSlot.scss` 中 `.ac-card__stars`：
```scss
// 行 104: 保留 color: var(--color-gold); 因为 --color-gold 现在是沉稳暗金
// 行 124: 同上，保留
```
（如果原来显式写了 `#ffd700` 则改为 `var(--color-gold-light, #dbb042)`）

- [ ] **Step 4: 更新 AcCardDetail.scss**

修改花色颜色：

```scss
// 行 40-43
&.suit-heart { color: #c41e3a; }     // 原 #ff3b30
&.suit-diamond { color: #c8760a; }   // 原 #ff3b30
&.suit-spade { color: #1c1c2a; }     // 原 #333
&.suit-club { color: #2a6e3a; }      // 原 #333
```

修改特效色：

```scss
// 行 76-94
&.effect-heal {
  color: #2e7d32;
  background: rgba(46, 125, 50, 0.12);
}
&.effect-shield {
  color: #1a4a7a;
  background: rgba(26, 74, 122, 0.12);
}
&.effect-attack {
  color: #9a2020;
  background: rgba(154, 32, 32, 0.12);
}
&.effect-dot {
  color: #b8860a;
  background: rgba(184, 134, 10, 0.12);
}
```

修改公式结果色（行 191-194）：
```scss
&.effect-heal { color: #2e7d32; }
&.effect-shield { color: #1a4a7a; }
&.effect-attack { color: #9a2020; }
&.effect-dot { color: #b8860a; }
```

修改窗口居中 gold→crimson（行 141-144）：
```scss
&.is-centered {
  background: rgba(139, 26, 26, 0.12);
  border: 1px solid rgba(139, 26, 26, 0.25);
  box-shadow: 0 0 8px rgba(139, 26, 26, 0.1);
}
```

- [ ] **Step 5: Commit**

```bash
git add src/components/ac-card/AcCardSlot.scss src/components/ac-card/AcCardDetail.scss
git commit -m "feat(theme): update card visuals — crimson selection, updated suit/effect colors"
```

---

### Task 6: 更新战斗组件（AcBattleAnimator tsx/scss + AcBattleLoading + AcBattleField）

**Files:**
- Modify: `src/components/ac-battle/AcBattleAnimator.tsx:96-101`（硬编码特效色）
- Modify: `src/components/ac-battle/AcBattleAnimator.scss:713`（`#ffd700` → gold-light）
- Modify: `src/components/ac-battle/AcBattleLoading.scss:138`（`--color-gold` 引用）
- Modify: `src/components/ac-battle/AcBattleField.scss:121`（`--color-gold` 引用）

- [ ] **Step 1: 更新 AcBattleAnimator.tsx 硬编码颜色**

```typescript
// 行 96-101
const EFFECT_LABELS: Record<AcEffectType, { prefix: string; color: string }> = {
  [AcEffectType.HEAL]: { prefix: '+', color: '#2e7d32' },   // 原 #4caf50
  [AcEffectType.SHIELD]: { prefix: '+', color: '#1a4a7a' }, // 原 #42a5f5
  [AcEffectType.ATTACK]: { prefix: '-', color: '#c41e3a' }, // 原 #ff1744
  [AcEffectType.DOT]: { prefix: '🔥 ', color: '#b8860a' },  // 原 #ff9100
  [AcEffectType.FATIGUE]: { prefix: '💥 ', color: '#c41e3a' }, // 原 #ff1744
};
```

- [ ] **Step 2: 更新 BattleAnimator.scss 中 `#ffd700`**

搜索并替换 `#ffd700` 为 `var(--color-gold-light, #dbb042)`（保持与 css 变量一致）：

```scss
// 行 713 附近
color: var(--color-gold-light, #dbb042);
```

- [ ] **Step 3: 确认 BattleLoading.scss + BattleField.scss**

这两个文件引用的是 `var(--color-gold, ...)`，会自动继承新值 `#c8922a`。保留不变。

- [ ] **Step 4: Commit**

```bash
git add src/components/ac-battle/AcBattleAnimator.tsx src/components/ac-battle/AcBattleAnimator.scss
git commit -m "feat(theme): update battle component colors to Casino Luxe palette"
```

---

### Task 7: 更新预览 + 工具类（AcHandPreview + _utilities.scss + warehouse）

**Files:**
- Modify: `src/components/ac-preview/AcHandPreview.scss:109`（gold gradient）
- Modify: `src/styles/_utilities.scss`（`.text-gold` 等颜色类）
- Modify: `src/styles/_mixins.scss`（`gold-accent` mixin 是否需要调整）

- [ ] **Step 1: 更新牌型预览金色引用**

`AcHandPreview.scss` 中的 `--gradient-gold` 和 `--color-gold` 引用保留——CSS 变量值已自动更新。

- [ ] **Step 2: 检查 _utilities.scss 工具类**

搜索 `.text-gold` 等颜色工具类，确认它们引用的是 CSS 变量而非硬编码色值。若引用变量则无需修改。

- [ ] **Step 3: 检查 _mixins.scss 的 `gold-accent` mixin**

确认 `gold-accent` mixin 引用的是 `var(--color-gold)`，则自动继承新值。

- [ ] **Step 4: Commit**

```bash
git add src/components/ac-preview/AcHandPreview.scss
git commit -m "chore(theme): verify utility classes inherit new color variables"
```

---

### Task 8: 更新展示页 + 设计规则文档（Gallery.tsx + design-preview.html + .claude/rules）

**Files:**
- Modify: `src/pages/Gallery.tsx:35-58`（color token 描述更新）
- Modify: `design-preview.html`（全部色值更新 + 新增 token 展示）
- Modify: `.claude/rules/apple-hig-design.md`（补充 Casino Luxe 规则章节）

- [ ] **Step 1: 更新 Gallery.tsx 颜色目录**

```typescript
const COLOR_TOKENS: ColorToken[] = [
  // 品牌色
  { name: 'Primary',       var: '--color-primary',       category: '品牌色', desc: '#8b1a1a — 深酒红主色' },
  { name: 'Crimson Glow',  var: '--color-crimson-glow',  category: '品牌色', desc: 'rgba(139,26,26,0.35) — 酒红光晕' },
  { name: 'Secondary',     var: '--color-secondary',     category: '品牌色', desc: '#2a1a1a' },
  { name: 'Gold (Strong)', var: '--color-gold-strong',   category: '品牌色', desc: '#c8922a — 沉稳暗金' },
  { name: 'Gold (Light)',  var: '--color-gold-light',    category: '品牌色', desc: '#dbb042 — 亮金' },
  { name: 'Silver',        var: '--color-silver',        category: '品牌色', desc: '#9a9a9a — 淡银' },
  // 花色
  { name: 'Heart',         var: '--color-heart',         category: '花色',   desc: '#c41e3a — 深红丝绒' },
  { name: 'Diamond',       var: '--color-diamond',       category: '花色',   desc: '#c8760a — 琥珀金' },
  { name: 'Spade',         var: '--color-spade',         category: '花色',   desc: '#1c1c2a — 黑檀木' },
  { name: 'Club',          var: '--color-club',          category: '花色',   desc: '#2a6e3a — 墨绿筹码' },
  // 背景
  { name: 'BG',            var: '--color-bg',            category: '背景',   desc: '#0c0808 — 暖黑' },
  { name: 'Surface',       var: '--color-surface',       category: '背景',   desc: '#1a0e0e — 深酒红面板' },
  { name: 'Felt',          var: '--color-felt',          category: '背景',   desc: '#1a5c2a — 绿色毛毡' },
  // 文字
  { name: 'Text',          var: '--color-text',          category: '文字',   desc: '#e8e8e8' },
  { name: 'Text Dim',      var: '--color-text-dim',      category: '文字',   desc: '#8899aa' },
  // 语义
  { name: 'Success',       var: '--color-success',       category: '语义色', desc: '#2e7d32 — 深绿' },
  { name: 'Warning',       var: '--color-warning',       category: '语义色', desc: '#b8860a — 暗金橙' },
  { name: 'Error',         var: '--color-error',         category: '语义色', desc: '#9a2020 — 深红' },
  // 战斗
  { name: 'Battle Heal',   var: '--color-battle-heal',   category: '战斗',   desc: '#2e7d32' },
  { name: 'Battle Shield', var: '--color-battle-shield', category: '战斗',   desc: '#1a4a7a' },
  { name: 'Battle Attack', var: '--color-battle-attack', category: '战斗',   desc: '#c41e3a' },
  { name: 'Battle DoT',    var: '--color-battle-dot',    category: '战斗',   desc: '#b8860a' },
];
```

- [ ] **Step 2: 更新 design-preview.html**

同步 CSS 变量（`:root` 块中）、色板 swatch、语义色展示段中的全部色值。新增 casino luxe tokens 的 swatch 卡片。新增绿色毛毡色板展示区域。

具体改动：替换 `:root{}` 中所有色值（~15 个变量），更新 `.swatch-card` 和 `.semantic-seg` 中的色值和标签文本。

- [ ] **Step 3: 更新 .claude/rules/apple-hig-design.md**

在 §7（Apple HIG 规则）后新增一条：

```markdown
### 8. 赌场奢华风（Casino Luxe）颜色补充规则

| # | 规则 | 说明 |
|---|------|------|
| 1 | 品牌色用深酒红 `--color-crimson` (#8b1a1a) 而非亮红 | 主按钮、强调色、选中态 |
| 2 | 棋盘用绿色毛毡质感 `--color-felt` (#1a5c2a) | 通过 12% 透明度叠加层实现 |
| 3 | 金色节制使用：仅 VS/星级/结算/牌型判定 用 gold-light | 日常交互（选中/拖拽）改用 crimson |
| 4 | 三栏用不同底色透光区分 | 左暖红/中绿毛毡/右深蓝 |
| 5 | 顶栏不用毛玻璃，用实心深酒红 + 暗金底边 | 强化顶部视觉锚点 |
```

- [ ] **Step 4: Commit**

```bash
git add src/pages/Gallery.tsx design-preview.html .claude/rules/apple-hig-design.md
git commit -m "docs(theme): sync showroom and design rules with Casino Luxe palette"
```

---

### Task 9: 修复 ShopType TypeScript 错误

**Files:**
- Modify: `src/components/ac-shop/AcShopPanel.tsx:19`

**Context:** 控制台现有报错 `Type '{ ... }' is missing the following properties from type 'Record<ShopType, ...>': extract, fuse`。ShopType union 包含了 `'extract'` 和 `'fuse'` 但常量映射表缺少这两个键。

- [ ] **Step 1: 定位并修复缺失类型成员**

读取 `src/types/golem.ts`（或 ShopType 定义处）确认 `ShopType` union 包含哪些成员：

```bash
grep -n "ShopType" src/types/*.ts
```

在 `AcShopPanel.tsx` 的映射表对象中添加缺少的 `extract` 和 `fuse` 条目：

```typescript
// 在 SHOP_OPTIONS 或等效的 Record<ShopType, {icon, name, desc}> 中添加：
extract: { icon: '💎', name: '萃取', desc: '将卡牌能力萃取为强化宝石' },
fuse:   { icon: '⚗️', name: '融合', desc: '融合三张同花牌获得更高阶卡牌' },
```

（图标和描述文本可能需要从实际功能确认。若不确定，使用占位图标并标记 TODO。）

- [ ] **Step 2: 运行 typecheck 验证**

```bash
npm run typecheck
```
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add src/components/ac-shop/AcShopPanel.tsx
git commit -m "fix: add missing ShopType entries (extract, fuse) to resolve type error"
```

---

### Task 10: 验证 + 最终提交

- [ ] **Step 1: 运行完整 typecheck**

```bash
npm run typecheck
```
Expected: PASS（纯 CSS 变更 + 一个 TS 类型补全）

- [ ] **Step 2: 运行 build**

```bash
npm run build
```
Expected: PASS

- [ ] **Step 3: 启动 dev 并视觉核验**

```bash
npm run dev:all
```

在浏览器检查：
1. 背景变暖黑而非蓝黑
2. 左栏有暖红 tint，右栏有深蓝 tint
3. 棋盘有可见绿色毛毡质感
4. 选中卡牌 → crimson 光晕 + 白边，不再是金色
5. 顶栏深酒红实心 + 暗金底边
6. HP 条渐变沉稳
7. 卡牌花色颜色已变深
8. 战斗特效颜色已变深
9. 金色只在 VS/星级/结算标题出现

- [ ] **Step 4: 最终提交**

```bash
git add -A  # 确认无遗漏
git commit -m "feat(theme): Casino Luxe color scheme — full implementation

- Deep wine (#8b1a1a) brand color replacing bright red (#e94560)
- Warm dark background (#0c0808) replacing cold blue-black
- Green felt board (12% opacity) for poker table feel
- Gold restrained to VS/stars/rankings only
- Interaction states use crimson glow instead of gold
- Three-panel tinting (warm red / felt green / navy blue)
- Fixed ShopType type error (missing extract/fuse)

Co-Authored-By: Claude <noreply@anthropic.com>"
```

- [ ] **Step 5: 运行 verify-all:quick 做最终验证**

```bash
npm run verify-all:quick
```
Expected: PASS
