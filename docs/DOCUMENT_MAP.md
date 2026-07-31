# 文档依赖映射 — 代码 → 文档对照表

> **用途：** 每次代码变更后，对照此表检查受影响文档是否需要同步更新。
> **原则：** 改代码前先查此表，改完代码后逐项同步。
> **建立日期：** 2026-07-22 | **最后更新：** 2026-07-31（⑪同频共振移除→11 套流派；真实战斗双流派生效修复）

---

## 使用说明

1. 找到你改动的代码文件所在分类
2. 查看"影响文档"列，逐项对照是否需要更新
3. 如果新增了代码文件但表中没有映射，**必须加一行到此表**

---

## 零、共享类型 (`src/types/`)

### `src/types/card.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md §一 卡牌系统`** | AcSuit/AcNumber/AcRank/AcCard/AcEffectType | 花色/数值/星级/效果类型变更时**必须同步** |
| **`docs/design.md §二 流派系统（v3）`** | 流派条件类型（suit/two_suit/number_range/center_card） | 花色/数值类型变更时同步 |

### `src/types/synergy.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md §八 流派系统（v2）`** | SynergyDef/SynergyState/11 流派定义 | 流派条件/层级/AceBreak 变更时**必须同步** |
| `docs/superpowers/specs/*-synergy-system-design-v2.md` | v2 流派系统 SSOT | 流派效果公式/条件变更时**必须同步** |

### `src/types/golem.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md §二 阵型与窗口牌型`** | AcHandType/倍率/溢出规则 | 牌型枚举/倍率/溢出 type 变更时**必须同步** |
| **`docs/design.md §三 战斗系统`** | BattleEvent/HeroBattleState/BattleResult | 战斗事件/结算类型变更时同步 |

### `src/types/snapshot.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md §六 离线快照与匹配`** | AcSnapshot 接口 | 快照结构变更时**必须同步** |

### `src/types/store.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md §九 客户端页面布局`** | AcGameState/ShopItem/SaveData | 游戏状态结构变更时**必须同步** |

### `src/types/protocol.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md §五 经济与商店`** | ShopRequestBody/OwnedCardInfo | API 请求体变更时同步 |
| `docs/design.md §六七` | 协议路由（匹配/快照/存档） | API 路径变更时同步 |

### `src/types/auth.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md §七 用户系统`** | AcUser/AuthResponse/AUTH_API_PATHS | 用户模型/认证流程变更时**必须同步** |

### `src/types/index.ts`

无直接影响（barrel re-export）。

---

## 一、后端引擎 (`src/server/`)

### `src/server/hand-evaluator.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md §二 阵型与窗口牌型`** | evaluateWindows()/牌型判定/倍率/关键牌 | 判定逻辑/倍率值/溢出规则变更时**必须同步** |
| `docs/superpowers/specs/` | 相关设计规格 | 窗口算法影响规格实现时同步 |

### `src/server/synergy-engine.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md §八 流派系统（v2）`** | calculateSynergies()/11 流派定义 | 流派条件/层级阈值变更时**必须同步** |
| `docs/superpowers/specs/*-synergy-system-design-v2.md` | v2 流派系统 SSOT | 流派计算公式/AceBreak 逻辑变更时同步 |
| `docs/superpowers/plans/*-synergy-system-plan-v2.md` | v2 实施计划 | 实施完成后更新计划状态 |

### `src/server/battle-resolver.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md §三 战斗系统`** | resolveBattle()/CD 循环/效果触发/DoT/护盾 | 战斗规则/衰减系数/结算流程变更时**必须同步** |
| **`docs/design.md §八 流派系统（v2）`** | 11 流派在 triggerCard 中的基础效果实现/AceBreak | 流派效果/AceBreak 实现变更时**必须同步** |
| `docs/superpowers/specs/*-battle-animation-design.md` | 战斗视觉规格 | 战斗时间线/事件结构影响动画规格时同步 |
| **`docs/design.md §八 对战结算`** | resolveMatchBattle() 匹配战斗入口（服务端计算双方流派） | 对战流派生效逻辑变更时**必须同步** |

### `src/server/shop-generator.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md §五 经济与商店`** | generateShop()/星级概率/星级对齐/排除逻辑 | 刷新逻辑/概率表/定价变更时**必须同步** |
| **`docs/design.md §五 经济与商店 §5.8`** | 多店型系统（店类型生成/配对算法） | 店类型ID/生成规则/配对逻辑变更时**必须同步** |
| **`docs/superpowers/specs/*-shop-rank-alignment-design.md`** | 商店星级对齐 SSOT | 对齐算法变更时**必须同步** |

### `src/server/bot-generator.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md §六 离线快照与匹配`** | generateBotSnapshots() | Bot 生成规则/量级变更时同步 |

### `src/server/match-maker.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md §六 离线快照与匹配`** | findMatch() | 匹配策略/Bot 兜底逻辑变更时同步 |

### `src/server/snapshot-service.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md §六 离线快照与匹配`** | 快照 CRUD/存档管理 | 快照生命周期/存档格式变更时同步 |

### `src/server/auth.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md §七 用户系统`** | 认证路由/注册登录/密码哈希/JWT | 认证方式/加密策略/令牌格式变更时**必须同步** |

### `src/server/db/ac-db.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md §七 用户系统`** | ac_users 表/CRUD | 表结构/查询接口变更时**必须同步** |

### `src/server/index.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `docs/design.md §十二 工程基础设施` | 服务入口/CORS/中间件 | 启动配置/端口/中间件变更时同步 |

### 服务端测试文件 (`*.test.ts`)

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| 无直接影响 | 测试文件不产生业务文档影响 | — |

---

## 二、客户端组件 (`src/components/`)

### `ac-battle/`（战斗动画系列组件）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md §九 客户端页面布局`** | 战斗 UI 组件树 | 组件结构/Props 变更时同步 |
| **`docs/superpowers/specs/*-battle-animation-design.md`** | 战斗视觉设计 SSOT | CD 动画/弹道/布局变更时**必须同步** |

### `ac-board/AcHandBoard.tsx`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md §一 卡牌系统`** | 9 槽棋盘/渐进解锁/居中补齐 | 手牌容量/解锁规则变更时**必须同步** |
| `docs/design.md §九 客户端页面布局` | 棋盘交互 | 拖拽/悬停行为变更时同步 |

### `ac-card/AcCardSlot.tsx` + `AcCardDetail.tsx`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `docs/design.md §九 客户端页面布局` | 卡牌渲染(PNG+文本回退) | 渲染方式/交互变更时同步 |
| `docs/design.md §十三 术语表` | 卡牌 UI 术语 | 新交互术语需同步术语表 |

### `ac-shop/AcShopPanel.tsx`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `docs/design.md §五 经济与商店` | 商店 UI/购买交互 | 5 格展示/购买流程变更时同步 |
| `docs/design.md §五 经济与商店 §5.8` | 多店型选店 UI（二选一店卡） | 选店交互/店卡展示/刷新按钮变更时同步 |
| `docs/design.md §九 客户端页面布局` | 左栏布局 | 商店面板在布局中的位置/尺寸变更时同步 |

### `ac-warehouse/AcWarehousePanel.tsx`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `docs/design.md §一 卡牌系统` — §1.7 手牌容量 | 仓库 3 张上限 | 仓库容量/交互变更时同步 |

### `ac-preview/AcHandPreview.tsx`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `docs/design.md §二 阵型与窗口牌型` | 5 窗口牌型预览 | 预览展示/窗口索引变更时同步 |

### `ac-header/AcTopBar.tsx`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `docs/design.md §九 客户端页面布局` | 顶栏：天数/筹码/金币/全屏/存档 | 顶栏元素/操作变更时同步 |

### `ac-layout/AcGameLayout.tsx`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md §十一 PC 端布局规范`** | 三栏 CSS Grid 布局 | 布局比例/断点/尺寸变更时**必须同步** |

### `ac-synergy/AcSynergyPanel.tsx` + `AcSynergyTooltip.tsx`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md §八 流派系统（v2）`** | 左栏流派面板/悬停详情 Tooltip | 流派显示/排序/交互变更时**必须同步** |
| `docs/superpowers/specs/*-synergy-system-design-v2.md §5` | 流派 UI 规格 | 面板布局/颜色/图标变更时同步 |

### `ac-settings/AcSettingsPanel.tsx`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `CLAUDE.md §快捷键参考` | 快捷键说明面板 | 快捷键增删改时同步 |

---

## 三、状态管理 (`src/stores/`)

### `src/stores/useAutoChessStore.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md §九 客户端页面布局`** | 游戏状态/phase 定义/action/nextRank() | state/action 变更时**必须同步** |
| **`docs/design.md §五 经济与商店 §5.8.2/5.8.6`** | 多店型 phase 状态机 / shopType/hasRefreshedToday | 阶段/字段变更时**必须同步** |
| `docs/design.md §十三 术语表` | §13.3 游戏阶段 + §13.4 游戏数据字段 | 新增字段/阶段时同步术语表 |

### `src/stores/useAuthStore.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md §七 用户系统`** | 认证状态/token 持久化 | store 接口/action 变更时**必须同步** |

---

## 四、自定义 Hooks (`src/hooks/`)

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `CLAUDE.md §快捷键参考` + `§操作安全` | useKeyboardShortcuts/useGameAction | 快捷键/防抖冷却时间变更时同步 |

---

## 五、服务层 (`src/services/`)

### `src/services/api.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `docs/design.md §七 用户系统` ± 对应功能章节 | API 调用封装 | 新增/修改 API 端点时同步 |
| **`docs/design.md §五 经济与商店 §5.8.7`** | 新增 shop/options + shop/generate API | shopType 参数/路径变更时同步 |

### `src/services/asset-preloader.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `CLAUDE.md §素材管理` | 预加载清单 | 新增/删除卡牌类型时同步 |

---

## 六、页面 (`src/pages/`)

### `src/pages/Game.tsx`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md §九 客户端页面布局`** | 主游戏页面/阶段流转 | 页面结构/阶段流转变更时**必须同步** |
| **`docs/design.md §五 经济与商店 §5.8`** | 商店选店/购物/备战阶段流转逻辑 | 阶段检测/shopType 判断变更时**必须同步** |

### `src/pages/AuthPage.tsx`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md §七 用户系统`** | 登录/注册双标签页 | 表单字段/交互/校验变更时**必须同步** |

### `src/App.tsx`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md §七 用户系统`** | 路由定义/受保护路由 | 路由路径/保护逻辑变更时**必须同步** |

---

## 七、工具函数 (`src/utils/`)

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `docs/design.md §一 卡牌系统` — §1.7 居中补齐 | padSlots 工具函数 | 补齐逻辑变更时同步 |
| `docs/design.md §二 阵型与窗口牌型` + §三 战斗系统 | cardDetailCalculator | 倍率衰减/窗口计算逻辑与 battle-resolver 保持一致 |
| `docs/design.md §九 客户端页面布局` + 动画设计 | animation.ts（calcArcY/calcArcScale） | 抛物线弧计算变更时同步 |

---

## 八、全局样式 (`src/styles/`)

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md §十一 PC 端布局规范`** | CSS 变量/毛玻璃/阴影/动画/字体 | Apple HIG 变量变更时**必须同步** |
| `.claude/rules/apple-hig-design.md` | Apple HIG 实现约束 | 变量名/默认值变更时同步 |

---

## 九、Superpowers 设计规格 (`docs/superpowers/`)

| 文件 | 对应代码 | 同步要点 |
|------|---------|---------|
| `specs/*-battle-animation-design.md` | `src/components/ac-battle/` | 视觉规格 → 实现 → 归档到 `design.md §九` |
| `specs/*-shop-rank-alignment-design.md` | `src/server/shop-generator.ts` | 算法规格 → 实现 → 归档到 `design.md §五` |
| `plans/*.md` | 对应实现文件 | 计划仅实施期使用，完成后可归档 |
