# ♟️ 自走棋扑克模式 — 技术实现文档

> **建立日期:** 2026-07-20 | **最后更新:** 2026-07-20
> **关联设计文档:** [自走棋扑克模式玩法设计](../02-gameplay/auto-chess-mode.md)
> **状态:** 方案阶段，待实现

---

## 一、架构总览

### 1.1 包依赖关系

```
@pokercat/shared (auto-chess 类型)
      ↕
@pokercat/server (快照服务 + 匹配 + 结算)
      ↕
@pokercat/client (页面 + 交互 + 动画)
```

新模式**不共享**消除模式的 Store 或业务逻辑，但在以下基础设施层面复用：
- WebSocket 连接管理（`socket.ts`）
- 认证/玩家系统
- 音效服务（`audio.ts`）
- 埋点 SDK（`track.ts`）
- 通用 UI 组件（弹窗/按钮/进度条等设计系统原语）

### 1.2 目录结构（建议）

```
packages/
├── shared/src/types/
│   └── auto-chess/                  # 共享类型
│       ├── index.ts                 # 统一导出
│       ├── card.ts                  # 自走棋卡牌类型
│       ├── golem.ts                 # 魔像属性
│       ├── snapshot.ts             # 快照数据结构
│       ├── store.ts                 # 商店/经济类型
│       └── protocol.ts             # 新增 MessageType
│
├── server/src/
│   └── auto-chess/                  # 后端服务
│       ├── index.ts                 # 路由注册
│       ├── snapshot-service.ts      # 快照 CRUD
│       ├── match-maker.ts           # 匹配逻辑
│       ├── battle-resolver.ts       # 魔像对撞结算
│       ├── hand-evaluator.ts        # 德州牌型判定
│       ├── bot-generator.ts         # Bot 快照生成
│       └── shop-generator.ts        # 商店刷新逻辑
│
└── client/src/
    ├── pages/
    │   └── auto-chess/              # 自走棋页面
    │       ├── index.tsx            # 主页面
    │       ├── index.config.ts      # 页面配置
    │       └── index.scss           # 样式
    │
    ├── components/
    │   └── AutoChess/               # 自走棋组件
    │       ├── CardHand.tsx         # 手牌栏（8 张）
    │       ├── CardWarehouse.tsx    # 仓库区（5 张）
    │       ├── CardSlot.tsx         # 单卡牌组件
    │       ├── HandEvaluator.tsx    # 牌型实时指示灯
    │       ├── GolemBattle.tsx      # 魔像对撞动画
    │       ├── ShopPanel.tsx        # 商店面板
    │       ├── OpponentPick.tsx     # 选牌面板
    │       └── ResultOverlay.tsx    # 战绩终屏
    │
    ├── stores/
    │   └── useAutoChessStore.ts     # 全局状态
    │
    └── game/
        └── auto-chess-engine.ts     # 客户端结算引擎（纯函数）
```

---

## 二、数据类型（shared 包）

### 2.1 `packages/shared/src/types/auto-chess/card.ts`

```typescript
/** 花色 */
export type AcSuit = 'hearts' | 'diamonds' | 'spades' | 'clubs';

/** 等级 */
export enum AcRank {
  IRON    = 1,    // 黑铁 ×1
  SILVER  = 2,    // 白银 ×2
  GOLD    = 4,    // 黄金 ×4
  RAINBOW = 8,    // 彩虹 ×8
}

/** 自走棋卡牌 */
export interface AcCard {
  id: string;            // 唯一标识（UUID）
  suit: AcSuit;          // 花色
  number: number;        // 牌面数值 2-14（A=14）
  rank: AcRank;          // 等级
  color: 'red' | 'black'; // 颜色（由花色推导）
}
```

### 2.2 `packages/shared/src/types/auto-chess/golem.ts`

```typescript
/** 魔像属性 */
export interface GolemStats {
  hp: number;        // 总血量
  attack: number;    // 总攻击
}

/** 对撞结果 */
export interface BattleResult {
  rounds: BattleRound[];    // 每一轮的数据
  winner: 'player' | 'opponent';  // 胜者
  playerFinalHp: number;    // 玩家魔像最终 HP
  opponentFinalHp: number;  // 对手魔像最终 HP
}

export interface BattleRound {
  playerHpBefore: number;
  opponentHpBefore: number;
  playerAttack: number;
  opponentAttack: number;
  playerHpAfter: number;
  opponentHpAfter: number;
}
```

### 2.3 `packages/shared/src/types/auto-chess/snapshot.ts`

```typescript
/** 玩家某天的阵容快照 */
export interface AcSnapshot {
  id: string;                  // 快照唯一 ID
  playerId: string;            // 玩家 ID
  day: number;                 // 第 N 天 (1-10)
  handCards: AcCard[];         // 上阵 8 张牌
  warehouseCards: AcCard[];    // 仓库 5 张牌
  heroName: string;            // 玩家名称（展示用）
  createdAt: number;           // 锁定时间戳
}
```

### 2.4 `packages/shared/src/types/auto-chess/store.ts`

```typescript
/** 商店刷新的单张商品 */
export interface ShopItem {
  card: AcCard;
  price: number;
}

/** 商店状态 */
export interface ShopState {
  items: ShopItem[];     // 5 张在售卡牌
  refreshDay: number;    // 当前刷新的天数
}
```

### 2.5 `packages/shared/src/types/auto-chess/protocol.ts`

```typescript
// 新增 MessageType 枚举值（需注册到 protocol.ts）
export const AUTO_CHESS_MESSAGE_TYPES = [
  'AC_MATCH_REQUEST',       // [C→S] 发起匹配
  'AC_MATCH_RESULT',        // [S→C] 匹配结果（对手信息）
  'AC_BATTLE_START',        // [S→C] 战斗开始（含双方魔像属性）
  'AC_BATTLE_ROUND',        // [S→C] 单轮对撞结果
  'AC_BATTLE_END',          // [S→C] 战斗结束（含胜负+选牌）
  'AC_SELECT_CARD',         // [C→S] 选牌确认
  'AC_SAVE_SNAPSHOT',       // [S→C] 快照保存确认
  'AC_DAILY_START',         // [S→C] 新的一天开始（含商店数据）
] as const;
```

---

## 三、后端服务（server）

### 3.1 `snapshot-service.ts` — 快照服务

管理玩家每天的历史阵容快照：

```typescript
class SnapshotService {
  /** 保存当天快照（玩家进入第 N+1 天时触发）*/
  saveSnapshot(playerId: string, day: number, hand: AcCard[], warehouse: AcCard[]): AcSnapshot;

  /** 获取某天的可用快照池（真人 + Bot）*/
  getSnapshotPool(day: number): AcSnapshot[];

  /** 获取单个快照 */
  getSnapshot(id: string): AcSnapshot | null;

  /** 为冷启动生成预设 Bot 快照 */
  seedBotSnapshots(count: number): void;
}
```

**存储方案：**

- **MVP 方案：** 内存 Map（服务重启后 Bot 填充，真人快照随 DB 持久化）
- **生产方案：** SQLite 表 `ac_snapshots`（见 §六）

### 3.2 `match-maker.ts` — 匹配逻辑

```typescript
class MatchMaker {
  /** 为玩家匹配一个第 N 天的对手 */
  findMatch(playerId: string, day: number): AcSnapshot | null;

  /** 匹配策略 */
  // 1. 优先选真人快照（排除自己）
  // 2. 真人不够 → 选 Bot 快照
  // 3. 保证同一玩家不会连续两次匹配到同一快照
}
```

**匹配流程：**

```
玩家请求匹配 AC_MATCH_REQUEST { day: 3 }
  → matchMaker.findMatch(playerId, 3)
    → 查询第 3 天快照池
    → 真人快照 shuffle → 排除自己
    → 取第一个（若无真人则取 Bot）
    → 返回 AC_MATCH_RESULT { opponent: {...} }
```

### 3.3 `battle-resolver.ts` — 魔像对撞（纯函数）

```typescript
/** 核心结算函数 */
function resolveBattle(
  playerCards: AcCard[],
  opponentCards: AcCard[]
): BattleResult

/** 充能计算：8 张牌 → 魔像属性 */
function calculateGolem(cards: AcCard[]): GolemStats

/** 窗口扫描：8 张牌 → 4 个牌型倍率 */
function evaluateWindows(cards: AcCard[]): WindowResult[]

/** 德州牌型判定：5 张牌 → 牌型 + 倍率 */
function evaluateHand(cards: AcCard[]): HandResult
```

**evaluateHand 牌型判定优先级：**

```typescript
enum HandType {
  HIGH_CARD,        // 高牌 ×1
  ONE_PAIR,         // 一对 ×2
  TWO_PAIR,         // 两对 ×3
  THREE_OF_A_KIND,  // 三条 ×4
  STRAIGHT,         // 顺子 ×5
  FLUSH,            // 同花 ×6
  FULL_HOUSE,       // 葫芦 ×8
  FOUR_OF_A_KIND,   // 四条 ×10
  STRAIGHT_FLUSH,   // 同花顺 ×15
  ROYAL_FLUSH,      // 皇家同花顺 ×20
}
```

**判定建议实现顺序（从高到低，找到即返回）：**
1. `isRoyalFlush()` — 同花 + A-K-Q-J-10
2. `isStraightFlush()` — 同花 + 顺子
3. `isFourOfAKind()` — 四张同数值
4. `isFullHouse()` — 三条 + 一对
5. `isFlush()` — 五张同花色
6. `isStraight()` — 连续数值（A 作 1 或 14）
7. `isThreeOfAKind()` — 三张同数值
8. `isTwoPair()` — 两对
9. `isOnePair()` — 一对
10. 否则 → HIGH_CARD

### 3.4 `shop-generator.ts` — 商店刷新

```typescript
function generateShop(day: number): ShopItem[] {
  // 根据天数取稀有度权重表（见设计文档 §6.4）
  // 生成 5 张牌
  // 计算每张牌的价格
  // 返回 ShopItem[]
}
```

**牌面数值分布：** 在 2-14 之间均匀随机（A=14, K=13, Q=12, J=11, 10-2 字面值）。

### 3.5 `bot-generator.ts` — Bot 快照生成

```typescript
function generateBotSnapshots(count: number): AcSnapshot[] {
  // 为每个 Bot 生成完整的 10 天数据
  // 每张 Bot 卡牌使用「种子随机」确保确定性
  // Bot 命名使用真实感名称池
  // Bot 的牌组进化模拟「贪心策略」——优先拿高数值牌
}
```

Bot 生成策略：
- 第 1 天：纯随机发 8 张
- 第 N 天：Bot 有 `(N-1) × 0.6` 张牌是通过"胜利"获得的（模拟 60% 胜率）
- Bot 的商店购买：每次购买最高数值/最合适等级的牌
- Bot 的摆阵策略：简化的贪心——按数值降序排列

### 3.6 后端路由注册（`server/src/index.ts`）

HTTP 路由（用于快照/商店数据——可选方案，也可走 WS）：

```typescript
// 匹配与战斗（走 WS 消息）
// AC_MATCH_REQUEST → AC_MATCH_RESULT → AC_BATTLE_END

// 快照查询（HTTP）
GET  /api/auto-chess/snapshot/:id   // 获取指定快照
POST /api/auto-chess/snapshot       // 保存快照

// 商店（HTTP）
GET  /api/auto-chess/shop/:day      // 获取当天商店数据

// 进度存档（HTTP）
POST /api/auto-chess/save           // 保存当前进度
GET  /api/auto-chess/save           // 读取存档
DELETE /api/auto-chess/save         // 删除存档
```

---

## 四、客户端（client）

### 4.1 页面结构 (`pages/auto-chess/index.tsx`)

```
┌──────────────────────────────────┐
│  第 3/10 天  │  血量: ❤️ 14     │  ← 顶栏（天/血量/金币）
│  金币: 🪙 25 │  仓库: 3/5       │
├──────────────────────────────────┤
│ ┌──────────────────────────────┐ │
│ │ 商店面板（每日第一次进入时） │ │  ← ShopPanel
│ │ 5 张商品牌 + 售价 + 购买按钮 │ │
│ └──────────────────────────────┘ │
├──────────────────────────────────┤
│ ┌──────────────────────────────┐ │
│ │ 窗口 1: 一对 │ 2: 两对 │ ... │ │  ← HandEvaluator
│ ├──────────────────────────────┤ │
│ │ [♥5] [♠K] [♦3] [♣8] [♠A]  │ │  ← CardHand（8 张上阵牌）
│ │ [♥J] [♠7] [♦9]             │ │     可拖动交换位置
│ ├──────────────────────────────┤ │
│ │ 仓库: [♣2] [♥4] [♠Q]       │ │  ← CardWarehouse（5 张）
│ └──────────────────────────────┘ │
├──────────────────────────────────┤
│   [🔄 匹配]                      │  ← 匹配按钮
└──────────────────────────────────┘
```

### 4.2 状态管理 (`stores/useAutoChessStore.ts`)

```typescript
interface AutoChessState {
  // 游戏进度
  currentDay: number;
  playerHp: number;
  gold: number;
  isAlive: boolean;

  // 牌组
  handCards: AcCard[];         // 上阵 8 张
  warehouseCards: AcCard[];    // 仓库 5 张

  // 商店
  shopItems: ShopItem[] | null;

  // 匹配
  opponent: AcSnapshot | null;
  battleResult: BattleResult | null;

  // 存档
  hasSave: boolean;

  // 行动
  setDay: (day: number) => void;
  setHandCards: (cards: AcCard[]) => void;
  setWarehouse: (cards: AcCard[]) => void;
  swapCards: (idx1: number, idx2: number) => void;
  moveToWarehouse: (handIdx: number) => void;
  moveToHand: (warehouseIdx: number) => void;
  setShopItems: (items: ShopItem[]) => void;
  buyCard: (itemIdx: number) => boolean;
  sellCard: (isWarehouse: boolean, idx: number) => void;
  discardCard: (isWarehouse: boolean, idx: number) => void;
  requestMatch: () => void;
  selectOpponentCard: (idx: number) => void;
  startNewDay: () => void;

  // 存档
  saveGame: () => void;
  loadGame: () => boolean;
  resetGame: () => void;
}
```

### 4.3 组件职责

| 组件 | 职责 | 状态覆盖 |
|------|------|---------|
| `CardHand` | 8 张上阵牌渲染，支持拖动交换 | 空手牌占位符、交换高亮 |
| `CardWarehouse` | 5 张仓库牌渲染，支持调入手牌 | 空仓库占位符 |
| `CardSlot` | 单张卡牌（花色/数值/等级边框） | 可交互/已选中/不可用 |
| `HandEvaluator` | 显示 4 个窗口的牌型名 | 无牌时显示 "--" |
| `GolemBattle` | 魔像对撞 HP 条动画 | 加载中/轮次播放/完成 |
| `ShopPanel` | 商店购买/出售界面 | 加载中/已售罄/金币不足 |
| `OpponentPick` | 对方牌组选牌界面 | 加载中/已选/容量满提示 |
| `ResultOverlay` | 终局战绩展示 | GameOver/通关 |

### 4.4 `game/auto-chess-engine.ts`（客户端纯函数）

客户端侧保留**结算预览**功能的纯函数实现，与服务端 `battle-resolver.ts` 逻辑一致：

```typescript
/** 预览魔像属性（客户端摆牌时实时计算）*/
export function previewGolem(cards: AcCard[]): GolemStats;

/** 预览窗口牌型（用于 UI 展示）*/
export function previewWindows(cards: AcCard[]): WindowResult[];

/** 预览对撞结果（客户端预演）*/
export function previewBattle(myCards: AcCard[], oppCards: AcCard[]): BattleResult;
```

> **注意：** 客户端预览结果仅用于展示，**最终结算以服务端为准**。

---

## 五、网络协议（WS 消息流）

### 5.1 单天对战消息序列

```
[Client]                       [Server]
   │                              │
   │── AC_MATCH_REQUEST {day} ──→ │ 发起匹配
   │                              │ → matchMaker.findMatch()
   │← AC_MATCH_RESULT {opponent} ─│ 返回对手信息
   │                              │
   │  (玩家确认对手)               │
   │                              │
   │← AC_DAILY_START {shop,day} ──│ 可选：商店数据随新一天下发
   │                              │
   │── AC_BATTLE_START {confirm}→ │ 玩家确认开战
   │                              │ → battleResolver.resolve()
   │← AC_BATTLE_END {result} ────│ 返回完整对战结果
   │                              │
   │  胜：展示对方牌组            │
   │── AC_SELECT_CARD {idx} ────→│ 选牌
   │                              │ → 合并检测/分配
   │← AC_SAVE_SNAPSHOT {status} ─│ 快照保存确认
   │                              │
   │  Game Over? → 战绩页         │
   │  进入下一天                  │
```

### 5.2 消息 payload 定义

```typescript
// AC_MATCH_REQUEST
{ day: number }

// AC_MATCH_RESULT
{
  opponent: {
    id: string;
    heroName: string;
    day: number;
    handCards: AcCard[];    // 仅展示花色和数值（不暴露等级？）
  }
}

// AC_BATTLE_END
{
  result: BattleResult;
  opponentCards: AcCard[];  // 完整牌组，供胜者选牌
}

// AC_SELECT_CARD
{ cardIndex: number }       // 在对手牌组中的索引

// AC_DAILY_START
{
  day: number;
  gold: number;
  playerHp: number;
  shop: ShopItem[];
}
```

---

## 六、数据库设计

### 6.1 `ac_snapshots` 表

```sql
CREATE TABLE IF NOT EXISTS ac_snapshots (
  id          TEXT PRIMARY KEY,
  player_id   TEXT NOT NULL,
  day         INTEGER NOT NULL CHECK(day BETWEEN 1 AND 10),
  hand_cards  TEXT NOT NULL,      -- JSON: AcCard[]
  warehouse   TEXT NOT NULL,      -- JSON: AcCard[]
  hero_name   TEXT NOT NULL DEFAULT '',
  is_bot      INTEGER NOT NULL DEFAULT 0,  -- 1 = Bot 快照
  created_at  INTEGER NOT NULL DEFAULT (unixepoch),
  UNIQUE(player_id, day)          -- 每个玩家每天只有一个快照
);
CREATE INDEX idx_snapshots_day ON ac_snapshots(day, is_bot);
```

### 6.2 `ac_saves` 表（存档）

```sql
CREATE TABLE IF NOT EXISTS ac_saves (
  player_id   TEXT PRIMARY KEY,
  current_day INTEGER NOT NULL,
  player_hp   INTEGER NOT NULL,
  gold        INTEGER NOT NULL,
  hand_cards  TEXT NOT NULL,      -- JSON: AcCard[]
  warehouse   TEXT NOT NULL,      -- JSON: AcCard[]
  updated_at  INTEGER NOT NULL DEFAULT (unixepoch)
);
```

---

## 七、测试策略

### 7.1 关键测试模块

| 模块 | 测试重点 | 建议方法 |
|------|---------|---------|
| `hand-evaluator.ts` | 10 种牌型判定正确性、A 的双重值、所有边界组合 | 逐牌型枚举测试用例 |
| `battle-resolver.ts` | 充能公式、多窗口叠加、双杀判定、轮次循环 | 纯函数测试，输入→输出 |
| `shop-generator.ts` | 各天数稀有度权重符合预期分布 | 概率统计测试（N=10000）|
| `match-maker.ts` | 真人优先、排除自己、Bot 兜底 | 模拟快照池 |
| `merge-card.ts` | 同花色同数值合并、容量满拒绝 | 边界测试 |

### 7.2 测试用例示例（hand-evaluator）

```typescript
describe('evaluateHand', () => {
  test('皇家同花顺', () => {
    const cards = [
      { suit: 'spades', number: 14 }, // A
      { suit: 'spades', number: 13 }, // K
      { suit: 'spades', number: 12 }, // Q
      { suit: 'spades', number: 11 }, // J
      { suit: 'spades', number: 10 },
    ];
    expect(evaluateHand(cards).type).toBe(HandType.ROYAL_FLUSH);
    expect(evaluateHand(cards).multiplier).toBe(20);
  });

  test('小顺子 A-2-3-4-5', () => {
    const cards = [
      { suit: 'spades', number: 14 }, // A
      { suit: 'hearts', number: 2 },
      { suit: 'diamonds', number: 3 },
      { suit: 'clubs', number: 4 },
      { suit: 'spades', number: 5 },
    ];
    expect(evaluateHand(cards).type).toBe(HandType.STRAIGHT);
  });

  test('高牌（无任何牌型）', () => {
    // ... 确保不误判
  });
});
```

---

## 八、分阶段实施建议

### Phase 1 —— MVP 核心循环

```
目标: 可玩的单人核心循环（纯 Bot 对手）
文件:
  - shared: card.ts, golem.ts, hand-evaluator.ts (纯类型)
  - server: hand-evaluator.ts, battle-resolver.ts, bot-generator.ts
  - client: CardHand, CardWarehouse, HandEvaluator, GolemBattle
  - store: useAutoChessStore（核心字段）
```

**验收标准：** 玩家可完成 10 天（vs Bot），经历完整的商店→摆牌→匹配→结算→选牌循环。无排行榜。

### Phase 2 —— 异步 PvP 快照

```
目标: 引入真实玩家快照匹配
文件:
  - server: snapshot-service.ts, match-maker.ts
  - shared: snapshot.ts, protocol.ts
  - db: ac_snapshots 表
  - client: OpponentPick, ShopPanel
```

**验收标准：** 快照可保存/匹配/查询，Bot 兜底正常。

### Phase 3 —— 完结体验

```
目标: 战绩页 + iOS/Android 适配 + i18n
文件:
  - client: ResultOverlay
  - i18n: zh-CN.json, en.json
```

**验收标准：** 全流程完整，中英文翻译覆盖。
