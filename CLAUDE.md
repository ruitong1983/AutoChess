# ♟️ AutoChess — 自走棋扑克模式

> **独立 Web 项目** | React 18 + TypeScript strict + Vite | Express + better-sqlite3

## 🃏 项目概览

扑克自走棋：9 张牌排阵，Bazaar 式 CD 自动战斗，离线快照 PvP，撑过 10 天即胜利。

| 层 | 技术 | 目录 |
|---|------|------|
| **前端** | React 18 + Zustand + Vite | `src/pages/`, `src/components/`, `src/stores/` |
| **后端** | Express + better-sqlite3 | `src/server/` |
| **共享类型** | TypeScript strict | `src/types/` |
| **游戏引擎** | 纯函数，零运行时依赖 | `src/server/` (evaluator/battle) |

## 🖥️ PC 优先设计原则

| 原则 | 说明 |
|------|------|
| 目标分辨率 | **1920×1080+**，适配 16:9，兼容 1440p/4K |
| 交互方式 | 鼠标拖拽 + 键盘快捷键为主，触控兼容（非优先）|
| 布局策略 | **水平三栏布局**，充分利用宽屏空间 |
| 卡牌尺寸 | 基于视口比例 `clamp()`，最小 64×90px |
| 禁用项 | 不再使用 safe-area / touch-min / 移动端 viewport |
| 素材使用 | 必须使用 `public/assets/images/cards/*.png` 卡牌图片 |

## 🎯 核心设计

| 概念 | 规则 |
|------|------|
| 场上牌数 | **9 张**，永久站场，CD 满自动触发 |
| 5 个窗口 | 5 张牌一组滑窗，德州牌型判定 × 倍率 |
| 4 花色 | ♥治疗 ♦护盾 ♠攻击 ♣DoT |
| CD | 牌面数值(秒) → 2s(A)~14s(A) |
| 星级 | ★黑铁(×1) → ★★白银(×3) → ★★★黄金(×6) → ★★★★彩虹(×12) |
| 2合1合成 | 2 张同花色同数值 + 金币 → 升星 |
| 费用体系 | 1-5 费，数值决定费用，费用决定稀有度 |
| 对战 | 离线快照 PvP（真人/Bot），战斗独立 20HP |
| 胜负 | 胜→下一天，败→扣天数 HP，归零 Game Over |
| 通关 | 存活 10 天 🏆 |

## 🚀 开发命令

```bash
npm run dev              # 前端 Vite (端口 3000)
npm run dev:server       # 后端 Express (端口 3001)
npm run dev:all          # 前后端同时启动
npm test                 # 服务端测试（tsx --test，20 个引擎测试）
npm run test:components  # 前端组件测试（vitest + jsdom，10 个基础测试）
npm run test:components:watch  # 组件测试监听模式
npm run test:e2e         # Playwright E2E 测试（13 个，自动启前后端）
npm run typecheck        # TypeScript 类型检查
npm run build            # 构建前端（tsc + vite build）
npm run verify-all       # 完整验证管道（typecheck → build → test → components）
npm run verify-all:e2e   # 含 E2E 的全量验证（提交前推荐）
npm run verify-all:quick # 快速模式（跳过 build）
```

## 📁 目录结构

```
src/
  types/              # 共享类型（卡片/战斗/快照/协议/认证）
  server/             # 后端引擎（纯函数，零外部依赖）
    auth.ts           # 用户认证路由（bcryptjs + JWT）
    db/ac-db.ts       # SQLite 持久化（含 ac_users 表）
    hand-evaluator.ts # 德州牌型判定
    battle-resolver.ts # 战斗模拟器
    shop-generator.ts # 商店刷新
    bot-generator.ts  # Bot 快照生成
    match-maker.ts    # 快照匹配
    snapshot-service.ts # 快照管理
  stores/             # Zustand 状态管理
    useAuthStore.ts   # 认证状态（token 持久化 localStorage）
  pages/              # 页面组件
    AuthPage.tsx      # 登录/注册双标签页面
    auth-page.scss    # 登录页深色主题样式
  components/         # UI 组件（PC 优先，按业务拆分子目录）
    ac-card/          # 卡牌渲染（PNG 图片 + 文本回退）
    ac-board/         # 9 格棋盘（固定 9 槽，每格独立处理拖放）
    ac-shop/          # 商店面板
    ac-warehouse/     # 仓库面板
    ac-battle/        # 战斗结果 & 事件回放
    ac-preview/       # 窗口牌型预览
    ac-header/        # 顶栏
    ac-layout/        # 三栏布局容器
    ac-settings/      # 设置面板
  hooks/              # 自定义 React Hooks
    useKeyboardShortcuts.ts
    useDragAndDrop.ts
    useGameAction.ts  # 游戏操作防抖（buy/sell/match/battle 等）
  services/           # 服务层
    api.ts            # 后端 API 调用封装
    asset-preloader.ts # 卡牌 PNG 预加载（52 张 + 6 张牌背）
  styles/             # 全局样式
    components/       # 局部样式片段（_buttons.scss 等）
e2e/                  # Playwright E2E 测试
  auth.spec.ts       # 认证流程（注册/登录/路由保护）9 个测试
  game-flow.spec.ts  # 游戏流程（商店→匹配→战斗→存档）4 个测试
  helpers.ts         # 测试工具函数
scripts/              # 工具脚本
  verify-all.mjs     # 全局验证管道（typecheck → build → test → components → e2e）
public/assets/images/cards/  # 卡牌 PNG 素材（53 张）
docs/                 # 设计文档
```

## 🧩 组件架构

```
┌─ 路由 ──────────────────────────────────────┐
│  /login → AuthPage（登录/注册双标签）         │
│  /register → AuthPage（默认注册 tab）         │
│  /game → GamePage（受保护，需登录）           │
│  / → 根据登录态跳转 /game 或 /login          │
└──────────────────────────────────────────────┘

GamePage (pages/Game.tsx)
│
├─ useAutoChessStore          ← Zustand 全局状态
├─ useKeyboardShortcuts       ← 键盘快捷键监听
├─ useDragAndDrop             ← HTML5 拖拽换位
├─ useGameAction              ← 操作防抖（防止快速点击/API 重放）
├─ preloadCardImages          ← 初始化时预加载全部卡牌 PNG
│
└─ AcGameLayout               ← 三栏 CSS Grid 容器
   ├─ AcTopBar                ← 顶栏：天数 / HP / 金币 / 全屏 / 存档
   │
   ├─ [左栏] AcShopPanel      ← 商店（5 张商品 + 购买/刷新）
   │         AcWarehousePanel ← 仓库（最多 5 张后备牌）
   │
   ├─ [中栏] AcHandBoard      ← 9 格棋盘（固定 9 槽，null=空位）
   │                             手牌数组始终 length 9，每格独立监听拖放
   │            └─ AcCardSlot ×9  ← 单张卡牌（PNG 图片/文本回退）
   │
   └─ [右栏] AcHandPreview    ← 5 窗口德州牌型判定
             AcBattleResult   ← 胜负结果 + 进入下一天
             BattleReplay     ← 战斗事件动画回放（4s 播放）
             AcSettingsPanel  ← 设置/快捷键说明
```

### 布局策略

```
┌──────────┬──────────────────────────┬──────────┐
│  左栏     │       中栏 (棋盘)        │  右栏     │
│ 280px    │       flex: 1           │ 300px    │
│          │   ┌──────────────┐      │          │
│ 🛒商店    │   │ [0] [1] [2]  │      │ 📊牌型   │
│ 仓库      │   │ [3] [4] [5]  │      │ ⚔️对手   │
│          │   │ [6] [7] [8]  │      │ 🏆结果   │
│          │   └──────────────┘      │          │
└──────────┴──────────────────────────┴──────────┘
```

## ⌨️ 快捷键参考

| 快捷键 | 功能 | 适用阶段 |
|--------|------|---------|
| `R` | 刷新商店 | shop |
| `Space` | 匹配对手 / 开战 | deploy / battle |
| `1`-`9` | 选中对应位置卡牌 | 任意 |
| `M` | 合成选中的两张牌 | 已选中卡牌 |
| `W` | 将选中牌移入仓库 | 已选中卡牌 |
| `S` | 出售选中牌 | 已选中卡牌 |
| `Escape` | 取消选中 / 关闭菜单 | 任意 |
| `Enter` | 进入下一天 | result |

## 📐 工程红线

### 类型安全
- `any` → 用 `unknown` + 类型守卫
- 枚举 switch → 必须 `default: assertNever(value)`
- `import type` 分离纯类型引用
- 游戏引擎纯函数 → 无副作用，零外部依赖

### 操作安全
- 所有 API 调用操作（匹配/战斗/刷新/下一天）必须经 `useGameAction` 防抖
- 防抖冷却时间：buy/sell 300ms, refresh 800ms, match 1000ms, battle 500ms, nextDay 1000ms

### 素材管理
- 新增卡牌类型时同步更新 `asset-preloader.ts` 的预加载清单
- 卡牌 PNG 放在 `public/assets/images/cards/`，文件名格式 `{数字}_{花色}.png`
- 图片加载失败自动回退文本渲染，不阻塞游戏

## 🎨 CSS / 布局规范（PC 优先）

> 🍎 本项目的视觉语言已升级为 **Apple HIG 风格**，详见下方 §Apple HIG 设计规范 + `.claude/rules/apple-hig-design.md`

- 所有尺寸使用 `clamp(MIN, PREFERRED, MAX)`，禁止固定 px 宽高
- 布局使用 CSS Grid 三栏，禁止纵向 flexbox 堆叠
- 组件样式文件独立（每个组件配 `.scss`），禁止全局样式污染
- 卡牌渲染优先使用 PNG 素材（`public/assets/images/cards/*.png`），文本渲染作为回退
- 按钮/交互元素必须支持 hover 态（放大 + 阴影），PC 用户标配
- 禁用 `safe-area` / `touch-min` / `env()` 等移动端专属样式
- 字号基准 1920×1080，使用 `var(--font-*)` 变量，不写死 px

## 🍎 Apple HIG 设计规范（已集成）

本项目应用了 Apple Human Interface Guidelines 风格的视觉语言。

### CSS 变量体系
| 分类 | 变量前缀 | 示例 |
|------|---------|------|
| 毛玻璃 | `--glass-*` | `--glass-bg`, `--glass-blur: 24px` |
| 阴影层级 | `--elevation-*` | `--elevation-1` 到 `--elevation-4` |
| Spring 动画 | `--spring` | `cubic-bezier(0.32, 0.72, 0, 1)` |
| 语义色 | `--color-*` | `--color-primary`, `--color-gold` |

### 开发时必须遵循
1. **背景面板一律用毛玻璃** — `background: var(--glass-bg)` + `backdrop-filter: blur(var(--glass-blur))`
2. **动画曲线用 `var(--spring)`** — 禁止使用 `ease`/`ease-in-out`，一律用 Apple spring
3. **出现动画用 `springIn`** — 新的面板/弹窗出现时使用 `animation: springIn 0.35s var(--spring)`
4. **阴影用 elevation 变量** — 禁止手写 shadow，用 `var(--elevation-N)` 四级体系
5. **字体用 SF Pro 栈** — `-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text'`
6. **输入框圆角 10px** — Apple 风格大圆角，不同于默认 8px
7. **禁用纯色填充** — 面板背景必须半透明 + blur，纯色仅用于背景层 `--color-bg`

### 新组件模板
```tsx
// 新的面板/弹窗组件必须：
// 1. 外层容器: background + blur + border-radius
// 2. 出现动画: springIn
// 3. 内部元素过渡: var(--spring)
```

## 📋 领域规则

详细设计见 `docs/design.md`

## 🤖 自定义 Skills

| Skill | 用途 | 来源 |
|-------|------|------|
| `/local-dev` | 一键启动前后端开发环境 | PokerCat → 适配 |
| `/implement-feature` | 契约式 5 阶段管道：需求契约→方案契约→实现契约→验证契约→审查契约，逐关 Gate 校验 | PokerCat → 适配 |
| `/review-plan` | 方案审阅（含 PC 优先/引擎/组件检查） | PokerCat → 适配 |
| `/tdd` | TDD 红-绿-重构循环 | PokerCat → 适配 |
| `/update-docs` | 设计变更时的文档同步 | PokerCat → 适配 |
| `/diagnose` | Bug 诊断 6 阶段流程 | PokerCat → 原样 |
| `/caveman` | 压缩沟通模式（省 token） | PokerCat → 原样 |
| `/handoff` | 会话交接文档 | PokerCat → 原样 |
| `/neat-freak` | 知识库洁癖整理 | PokerCat → 原样 |
| `/upload-code` | git add . → verify-all:e2e → commit → push（自动先验证） | PokerCat → 适配 |
