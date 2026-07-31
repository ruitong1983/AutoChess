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
| 星级 | ★黑铁(×1) → ★★白银(×2) → ★★★黄金(×4) → ★★★★彩虹(×8) |
| 2合1合成 | 2 张同花色同数值 + 金币 → 升星 |
| 费用体系 | 1-5 费，数值决定费用，费用决定稀有度 |
| 对战 | 离线快照 PvP（真人/Bot），战斗独立 100 血量 |
| 胜负 | 胜→下一天，败→扣天数 HP，归零 Game Over |
| 通关 | 存活 10 天 🏆 |
| 每日事件 | 每天 2 次事件（上午🌅/下午🌇），选店型购物（每次 3 张商品）；事件完进入备战夜晚🌙 |
| 复现机制 | 所有随机操作使用 `SeededRandom` + `deriveSeed(gameSeed, ...)`，传同一种子可复现整局 |

## 🚀 开发命令

```bash
npm run dev              # 前端 Vite (端口 3000)
npm run dev:server       # 后端 Express (端口 3001)
npm run dev:all          # 前后端同时启动
npm test                 # 服务端测试（tsx --test，177 个引擎测试）
npm run test:components  # 前端组件测试（vitest + jsdom，26 个基础测试）
npm run test:components:watch  # 组件测试监听模式
npm run test:e2e         # Playwright E2E 测试（13 个，自动启前后端）
npm run typecheck        # TypeScript 类型检查
npm run build            # 构建前端（tsc + vite build）
npm run verify-all       # 完整验证管道（typecheck → build → test → components）
npm run verify-all:e2e   # 含 E2E 的全量验证（提交前推荐）
npm run verify-all:quick # 快速模式（跳过 build）
npm run generate:cards   # 生成 4 星级卡牌变体（Sharp + SVG 边框合成）
npm run generate:cards:samples # 5 张样卡预览模式
```

## 📁 目录结构

```
src/
  types/              # 共享类型（卡片/战斗/快照/协议/认证）
  server/             # 后端引擎（纯函数，零外部依赖）
    auth.ts           # 用户认证路由（bcryptjs + JWT）
    db/ac-db.ts       # SQLite 持久化（含 ac_users 表）
    hand-evaluator.ts # 德州牌型判定
    rng.ts            # 共享确定性随机数生成器（SeededRandom, deriveSeed）
    battle-resolver.ts # 战斗模拟器（可传入 rng 实现复现）
    shop-generator.ts # 商店刷新（含 getTodayOptions 多店型选店）
    bot-generator.ts  # 旧通用 Bot 快照生成（已被真人风格 Bot 取代）
    bot-generator-real.ts # 真人玩家风格 Bot 快照生成（10 组，获胜天 11-15，参考真人阵容）
    match-maker.ts    # 快照匹配（可传入 rng 消除随机性）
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
    ac-battle/        # 战斗加载/动画回放/结算（镜像对撑布局，含风压/Wind-up/星级缩放/花形特效/数字合并/瀑布错帧）
    ac-preview/       # 窗口牌型预览
    ac-header/        # 顶栏
    ac-layout/        # 三栏布局容器
    ac-synergy/       # 流派面板（左栏常驻 + 悬停详情 Tooltip）
    ac-hero/          # 英雄选择界面（CatFaceIcon PNG 素材）
    ac-rank/          # 排行榜弹窗（毛玻璃，ELO 天梯展示）
  hooks/              # 自定义 React Hooks
    useKeyboardShortcuts.ts
    useDragAndDrop.ts
    useGameAction.ts  # 游戏操作防抖（buy/sell/match/battle 等）
    useCardFlyAnimation.ts  # GSAP 卡牌飞行入场/消散动画
    useGoldFloatAnimation.ts  # 金币飘字动画
  services/           # 服务层
    api.ts            # 后端 API 调用封装
    asset-preloader.ts # 卡牌 PNG 预加载（52 张 + 6 张牌背）
    sound/            # 音效系统（Howler.js，41 SFX）
      SoundManager.ts   # 核心单例（init/play/stop/BGM crossfade/音量制/localStorage）
      SoundConfig.ts    # 音效/BGM 类型定义及配置（音量/优先级/路径）
      useSound.ts       # React Hook（useSound 返回 play/playRandom）
      subscribeSound.ts # Zustand store 订阅器（auto-play on error/toast/phase）
  styles/             # 全局样式
    components/       # 局部样式片段（_buttons.scss 等）
    _fly-animations.scss  # 卡牌飞行/金币飘字动画（GSAP 浮动层 + CSS keyframes）
e2e/                  # Playwright E2E 测试
  auth.spec.ts       # 认证流程（注册/登录/路由保护）9 个测试
  game-flow.spec.ts  # 游戏流程（商店→匹配→战斗→存档）4 个测试
  helpers.ts         # 测试工具函数
scripts/              # 工具脚本
  verify-all.mjs     # 全局验证管道（typecheck → build → test → components → e2e）
  generate-ranked-cards.mjs # 4 星级卡牌变体生成（Sharp + SVG 边框合成）
public/assets/images/cards/  # 卡牌 PNG 素材（53 张）
public/assets/images/cards_extracted/  # 像素卡牌 PNG 素材（52 张）
public/assets/images/cards_ranked/  # 4 星级 HD 卡牌变体（208 张）
public/assets/images/cards_extracted_ranked/  # 4 星级像素卡牌变体
public/assets/images/CatFaceIcons/  # 英雄猫脸头像 PNG（43 张）
docs/                 # 设计文档
```

## 🧩 组件架构

```
┌─ 路由 ──────────────────────────────────────┐
│  /login → AuthPage（登录/注册双标签）         │
│  /register → AuthPage（默认注册 tab）         │
│  /game → GamePage（受保护，需登录）           │
│  /gallery → GalleryPage（组件画册，公开）     │
│  / → 根据登录态跳转 /game 或 /login          │
└──────────────────────────────────────────────┘

GalleryPage (pages/Gallery.tsx) — 公开路由 /gallery
│
├─ Token 可视化：色板/字号/阴影/圆角/间距
└─ UI 组件展示：卡牌（4 星级）/ 按钮（5 变体）/ HP 条 / VS 线 / Badge / 辉光 / Toast

GamePage (pages/Game.tsx)
│
├─ 初始入口: AcHeroSelect ← 新游戏且未选英雄时全屏展示（CatFaceIcon PNG）
│
├─ useAutoChessStore          ← Zustand 全局状态
├─ useKeyboardShortcuts       ← 键盘快捷键监听
├─ useDragAndDrop             ← HTML5 拖拽换位
├─ useGameAction              ← 操作防抖（防止快速点击/API 重放）
├─ preloadCardImages          ← 初始化时预加载全部卡牌 PNG
│
├─ AcPhaseOverlay             ← 阶段过渡全屏遮罩（日历翻页风，z-index: 100）
│                               早晨 → 下午 → 夜晚 三套 CSS 动画（3.5s/1.5s/1.8s）
│                               data-theme 驱动三阶段配色（暖粉/暖橙/淡紫）
│
└─ AcGameLayout               ← 双栏 CSS Grid 容器
   ├─ [左栏] AcTopBar          ← 顶栏：天数 / HP / 金币 / 胜场
   │         ▸ 头像区          ← 英雄 CatFaceIcon + 名称 + 称号（选中后常驻）
   │         AcSynergyPanel    ← 流派面板
   │         AcWarehousePanel  ← 仓库区（左栏底部常驻，最多 3 张）
   │
   ├─ [中栏] （上）AcShopPanel  ← 事件选择（上午/下午 × 2店型）/ 购物（5张商品）/ 备战（🌙夜晚+匹配按钮）
   │         （下）AcHandBoard  ← 9 格棋盘（固定 9 槽，null=空位）
   │                             手牌数组始终 length 9，每格独立监听拖放
   │                             battle: AcBattleLoading（英雄头像+HP VS 画面）
   │                                   → AcBattleAnimator（CatFaceIcon 头像区）
   │                                   → settle: AcBattleField（静态阵容）
   │                                     ├─ 左栏: 胜负公告 + 战斗概览 + [🔍战斗明细/🔄回放] 按钮
   │                                     └─ 中栏: 点击「战斗明细」卡牌翻转 → 卡背逐卡统计（伤害/治疗/护盾/DoT/X次数）
   │            └─ AcCardSlot ×9  ← 单张卡牌（PNG 图片/文本回退）
   │
   └─ [右栏] AcHandPreview    ← 5 窗口德州牌型判定
             AcBattleResult   ← 胜负结果 + 进入下一天（已废弃，由 Settlement 替代）
             BattleReplay     ← 旧版战斗事件回放（已废弃，由 Animator 替代）
             AcLeaderboard    ← 天梯排行榜弹窗（Top 100，毛玻璃）
             AcSettingsPanel  ← 设置/快捷键说明
```

### 布局策略

```
┌──────────────┬──────────────────────────────────┐
│  左栏 340px   │       中栏 flex: 1               │
│ ──────────── │ ┌── shop-area ────────────────┐ │
│ 📅第X天 🏆    │ │ 🛒 购物 / 🌙 夜晚+⚔️匹配按钮 │ │  ← 匹配按钮在 shop-area
│ 💎HP 🪙金    │ └────────────────────────────┘ │
│ 🐱英雄头像    │ ┌── board-area ──────────────┐ │
│  剑客猫      │ │ [0][1][2][3][4]             │ │  ← 9 格横排单行
│  胜者愈强    │ │ [5][6][7][8]                │ │     flex-direction: row
│ ──────────── │ └────────────────────────────┘ │
│ 流派面板     │                                 │
│ ──────────── │                                 │
│ 📦 仓库(3张)│                                 │
└──────────────┴──────────────────────────────────┘
ShopPanel (含匹配按钮) 在中心栏 shop-area，棋盘在 board-area。
英雄头像区在左栏顶栏下方常驻显示。
```

## ⌨️ 快捷键参考

| 快捷键 | 功能 | 适用阶段 |
|--------|------|---------|
| `R` | 刷新商店 | shop |
| `Space` | 匹配对手 | preparation |
| `1`-`9` | 选中对应位置卡牌 | 任意 |
| `M` | 手动合成选中牌（购买时自动合成） | 已选中卡牌 |
| `W` | 将选中牌移入仓库 | 已选中卡牌 |
| `S` | 出售选中牌 | 已选中卡牌 |
| `Escape` | 取消选中 / 关闭菜单 | 任意 |
| `Enter` | 进入下一天 | settle / victory |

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
| 像素步进 | `--pixel-step-*` | `--pixel-step-4: steps(4,end)`（翻牌/升级） |
| 像素字体 | `--font-pixel-*` | `--font-pixel-heading` (Press Start 2P), `--font-pixel-mono` (VT323) |
| 语义色 | `--color-*` | `--color-primary`, `--color-gold` |

### 开发时必须遵循
1. **背景面板一律用毛玻璃** — `background: var(--glass-bg)` + `backdrop-filter: blur(var(--glass-blur))`
2. **动画曲线用 `var(--spring)`** — 禁止使用 `ease`/`ease-in-out`，一律用 Apple spring
3. **出现动画用 `springIn`** — 新的面板/弹窗出现时使用 `animation: springIn 0.35s var(--spring)`
4. **阴影用 elevation 变量** — 禁止手写 shadow，用 `var(--elevation-N)` 四级体系
5. **字体用 SF Pro 栈** — `-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text'`
6. **输入框圆角 10px** — Apple 风格大圆角，不同于默认 8px
7. **禁用纯色填充** — 面板背景必须半透明 + blur，纯色仅用于背景层 `--color-bg`

### ❗ Pixel Candy 像素调味例外（覆盖上述规则）
- 规则 2 例外：**游戏内数值反馈**（翻牌/星级升级/弹数字）可使用 `var(--pixel-step-*)` 步进函数代替 `var(--spring)`
- 规则 5 例外：**游戏内标题和数字**（胜负公告/牌型名称/星级/HP/金币/统计值）可使用 `var(--font-pixel-heading)` 或 `var(--font-pixel-mono)` 代替系统字体
- 中文/按钮/面板标题/说明文字 **必须保持系统字体**，不应用像素字体

### 新组件模板
```tsx
// 新的面板/弹窗组件必须：
// 1. 外层容器: background + blur + border-radius
// 2. 出现动画: springIn
// 3. 内部元素过渡: var(--spring)
```

### 设计 Token 引用
> 项目完整设计 Token 表见 **[`DESIGN.md`](./DESIGN.md)**（awesome-design-md 格式——色板/字号/间距/阴影/动画全部写死为具体 hex/px 值）。
> 可视化色板预览见 **[`design-preview.html`](./design-preview.html)**（浏览器打开即可查看所有设计 Token 的实际渲染效果）。
> 设计规则见 `.claude/rules/apple-hig-design.md`（AI 编码约束）。
>
> **🔴 AI 读取指令（必读）：** 在创建新组件或修改 UI 样式前，必须先读取 `DESIGN.md` 中的设计 Token。
>   - 颜色 → 取 `DESIGN.md §1` 的 hex 值，不要猜测
>   - 字号 → 用 `§2` 的 `--font-*` 变量体系（含 `§2.3` 像素字体 Token）
>   - 毛玻璃 / elevation / 动画曲线 → 从 `§4-§5` 取现成 token（像素调味用 `§5.3` 步进变量）
>   - 按钮 → 用 `§8` 的 `ac-btn` 体系，不自创新按钮样式
>   - 间距 → 用 `§3` 的 `--gap-*` / `--radius-*` 体系
>   - 像素调味 → 阅读 `§16 Pixel Accents` 判断是否及如何使用像素元素
>
> **修改规范：** 改 token 时：`DESIGN.md` → `global.scss` → `design-preview.html` 三步顺序执行。`DESIGN.md` 是 Token 的源代码真相，global.scss 是编译后的 CSS 变量，两者必须保持同步。
>
> **💡 人类使用指引：** 给 AI 下 UI 指令时加上 **"按 DESIGN.md"** 即可触发 token 驱动流程。
>   - 示例："按 DESIGN.md 做一个商店面板" → AI 自动读 §1 取色、§4 取毛玻璃、§3 取间距
>   - 示例："按 DESIGN.md 改这个按钮，用金色强调" → AI 从 §1 取 `--color-gold: #c8922a`
>   - 优先用 DESIGN.md 的 token 名（如 `--color-gold`）而非自然语言描述色值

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
