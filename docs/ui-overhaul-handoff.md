# ♟️ AutoChess UI 整改 — 交接文档

> **建立:** 2026-07-23
> **完成阶段:** 快速启动包全部完成 + 第二阶段（主题/工具类/GSAP 入场/DESIGN.md）
> **下一阶段:** 剩余视觉主题补完 + GSAP 进阶动画 + 组件画册路由

---

## ✅ 已完成工作

### 快速启动包（2.5h 原定范围 — 全部完成）

| # | 操作 | 状态 |
|---|------|------|
| 1 | 创建 `src/styles/_mixins.scss`（10 个 mixins） | ✅ |
| 2 | 补充 CSS 变量：`--color-battle-*`、`--gap-*`、`--radius-*`、`--gradient-gold` | ✅ |
| 3 | TopBar `@include tabular-numbers` → 全部动态数字 | ✅ |
| 4 | Section 标题 `text-wrap: balance` + `@include section-title` | ✅ |
| 5 | 卡牌图片 `outline: 1px solid rgba(255,255,255,0.08)` | ✅ |
| 6 | VS 分隔线金色渐变 + 大字 36px | ✅ |
| 7 | 替换硬编码战斗色 → `--color-battle-*` 变量（4 个文件） | ✅ |
| 8 | 修复禁用动画曲线 `ease-in-out` → `var(--spring)`（7 处） | ✅ |
| 9 | Mixins 应用到 11 个 SCSS 文件 | ✅ |
| 10 | 棋盘格暗纹背景 | ✅ |
| 11 | 修复硬编码阴影 + `--elevation-2` 补充 | ✅ |

### 第二阶段（主题/工具类/GSAP/文档 — 全部完成）

| # | 操作 | 状态 |
|---|------|------|
| 1 | 棋盘绿色毛毡底纹（`rgba(27,94,32,0.06)` felt） | ✅ |
| 2 | 商店 casino 暗纹 + 标题金色强调 | ✅ |
| 3 | 窗口预览升级为赌场记分牌风格（gold gradient 最佳牌型） | ✅ |
| 4 | 匹配按钮阴影增强 | ✅ |
| 5 | 创建 `src/styles/_utilities.scss`（16 个 ACSS 类） | ✅ |
| 6 | GSAP 卡牌弹射入场（`back.out(1.7)` stagger 0.05s） | ✅ |
| 7 | GSAP VS 缩放入场 | ✅ |
| 8 | 更新 `DESIGN.md` — 新增 5 个章节（Visual Identity/Mixins/Utilities/GSAP/Battle Colors） | ✅ |
| 9 | 更新 `autochess-hig-enforcer` — 新增 4 条规则 | ✅ |

---

## 📊 当前项目状态

### 已验证

```
npm run typecheck    → ✅
npm run build        → ✅ (CSS 39.6KB / JS 123KB w/ GSAP)
npm test             → ✅ 61/61
npm run test:components → ✅ 9/9
禁用动画曲线         → ✅ 0 违规
硬编码战斗色(活跃)    → ✅ 0 违规
```

### 文件结构变化

```
src/styles/
  global.scss              ← 补充了 30+ 变量
  _mixins.scss             ← 新建：10 个 mixins
  _utilities.scss          ← 新建：16 个 ACSS 类
  game.scss                ← 修改：棋盘格 + VS 增强 + casino 暗纹
  components/_buttons.scss ← 修改：primary hover 阴影
  
src/components/
  ac-header/AcTopBar.scss          ← tabular-nums
  ac-layout/AcGameLayout.scss      ← mixin 改造
  ac-board/AcHandBoard.scss        ← 绿色毛毡 + mixin 改造
  ac-shop/AcShopPanel.scss         ← 金色标题 + mixin 改造
  ac-card/AcCardSlot.scss          ← 图片 outline + mixin 改造
  ac-battle/AcBattleAnimator.tsx   ← GSAP 入场
  ac-battle/AcBattleAnimator.scss  ← 变量替换
  ac-battle/AcBattleField.scss     ← mixin 改造
  ac-battle/AcBattleHud.scss       ← 变量替换 + 曲线修复
  ac-battle/AcBattleSettlement.scss ← 变量替换 + mixin
  ac-battle/AcBattleLoading.scss   ← 曲线修复 + 颜色变量
  ac-preview/AcHandPreview.scss    ← 记分牌风格

DESIGN.md                          ← 新增 5 章节
.claude/skills/autochess-hig-enforcer/SKILL.md ← 新增 4 条规则
```

---

## 📋 待办事项（Todo — 下次继续）

### 优先级 P1 — 视觉主题补完

- [ ] **选店翻牌动画**：店选项卡背面朝上 → hover/点击时翻转显示内容（CSS 3D transform + backface-visibility）
- [ ] **战场绿色毛毡**：`AcBattleField` 背景叠加 felt 底纹（对齐棋盘风格）

### 优先级 P2 — GSAP 进阶动画

- [ ] **触发脉冲 timeline**：卡牌触发时 GSAP `.timeline()` 编排放大→弹性恢复→对方 HUD 震动
- [ ] **胜利/失败庆祝**：结束时 GSAP 编排胜利方卡牌上下弹跳庆祝 / 失败方暗淡
- [ ] **`prefers-reduced-motion` 尊重**：GSAP 动画检测 motion preference，禁用时跳过

### 优先级 P3 — 组件画册

- [ ] **`/gallery` 路由**：新建 `Gallery.tsx` + 路由配置，展示所有 UI 组件全部状态变体
- [ ] **配色/字号表**：`DESIGN.md` 中的 token 表可视化展示

### 技术债务

- [ ] **`BattleReplay.scss`**：已废弃但仍有硬编码颜色 — 确认是否可删除
- [ ] **`AcBattleCard.scss`**：检查是否仍被引用，同上
- [ ] **`AcCardDetail.scss`**：硬编码金色 shadow — 确认是否需抽象

---

## 🔗 关键引用

| 项目 | 路径 |
|------|------|
| 整改方案 | `docs/ui-overhaul-plan.md` |
| 设计 Token | `DESIGN.md` |
| Mixins | `src/styles/_mixins.scss` |
| 工具类 | `src/styles/_utilities.scss` |
| 全局变量 | `src/styles/global.scss` |
| HIG 检查器 | `.claude/skills/autochess-hig-enforcer/SKILL.md` |
