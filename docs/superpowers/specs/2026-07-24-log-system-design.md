# ♟️ AutoChess 操作日志系统设计

> 设计日期：2026-07-24
> 状态：定稿

## 一、需求概述

记录玩家每步操作，用于问题定位和调试。

| 维度 | 决策 |
|------|------|
| 日志存储 | 服务端 (Express + JSONL 文件) |
| 日志粒度 | 详细级 — 每次操作带 before/after 状态快照 |
| 调试页面 | Express 自带路由 `/debug/log-viewer` |

## 二、整体架构

```
┌──────────────┐    POST /api/log/action     ┌─────────────────────┐
│  前端 Game.tsx │  ──────────────────────────→  │  Express 服务端      │
│              │    { actionType, payload,    │                     │
│  GameLogger   │      stateBefore,            │  fs.append → JSONL  │
│  (单例)       │      stateAfter, ... }       │  /data/logs/         │
└──────────────┘                               └──────────┬──────────┘
                                                           │
                                                           │ GET /api/log/sessions
                                                           │ GET /api/log/events
                                                           ▼
┌──────────────────────────────────────────────────────────┐
│              /debug/log-viewer (Express 静态)              │
│    ┌──────────────────────────────────────────────┐      │
│    │  会话选择 │ 时间线 │ 过滤器 │ 状态对比面板    │      │
│    └──────────────────────────────────────────────┘      │
└──────────────────────────────────────────────────────────┘
```

## 三、新增文件

| 文件 | 说明 |
|------|------|
| `src/services/GameLogger.ts` | 前端日志单例 |
| `src/server/log-service.ts` | 服务端日志管理 |
| `debug/log-viewer.html` | 独立调试页面 (原生 JS) |

### 修改文件

| 文件 | 改动 |
|------|------|
| `src/server/index.ts` | 添加日志路由 + 调试页面路由 |
| `src/pages/Game.tsx` | ~25 处 handler 嵌入 log |
| `src/hooks/useDragAndDrop.ts` | dragStart/drop 嵌入 log |
| `src/stores/useAutoChessStore.ts` | 4 个 store action 嵌入 log |

## 四、日志数据格式

### 日志条目 (JSONL 每行一个)

```typescript
interface LogEntry {
  id: string;                      // 唯一 ID
  timestamp: number;               // Date.now()
  sessionId: string;               // 会话标识
  day: number;                     // 当前天数
  phase: string;                   // 游戏阶段
  actionType: string;              // 语义操作类型
  description: string;             // 人类可读描述
  payload: Record<string, unknown>;
  stateBefore: StateSnapshot;
  stateAfter: StateSnapshot;
}

interface StateSnapshot {
  day: number;
  gold: number;
  playerHp: number;
  totalWins: number;
  phase: string;
  handCardCount: number;
  warehouseCount: number;
  eventsRemaining: number;
  hasRefreshedToday: boolean;
  shopType: string | null;
  error: string | null;
  handCards: string[];       // 手牌摘要 ["♥7★", "♠Q★★"]
  warehouseCards: string[];  // 仓库摘要
}
```

### 操作类型分类

| 类别 | 操作类型 | 说明 |
|------|----------|------|
| 🎮 游戏 | `game:init`, `game:reset`, `game:advanceDay`, `game:gameOver`, `game:fetchOptions` | 生命周期 |
| 🛒 选店 | `shop:selectType`, `shop:leave` | 店类型选择 |
| 💰 购物 | `shop:buy`, `shop:buyAndAutoMerge`, `shop:refresh`, `shop:sell`, `shop:buyToPosition`, `shop:buyToWarehouse` | 商店操作 |
| 🃏 卡牌 | `card:select`, `card:deselect`, `card:swap`, `card:merge`, `card:moveToWarehouse`, `card:moveToHand`, `card:moveFromWarehouseToPosition` | 牌面操作 |
| 🔧 工坊 | `shop:extract`, `shop:fuse`, `shop:takeResult` | 萃取/融合 |
| ⚔️ 战斗 | `battle:matchStart`, `battle:matchFound`, `battle:result` | 战斗流程 |
| 🖱️ 界面 | `ui:dragStart`, `ui:dragDrop`, `ui:shortcut` | UI 交互 |
| ❌ 错误 | `error:api` | 错误记录 |
| 📡 服务端 | `server:shopGenerate`, `server:extract`, `server:fuse`, `server:match`, `server:battle`, `server:error` | API 层日志 |

## 五、前端 GameLogger 设计

```typescript
// src/services/GameLogger.ts

export class GameLogger {
  private sessionId: string;
  private logEndpoint: string;

  constructor();

  /** 记录一个语义操作 */
  log(
    actionType: string,
    description: string,
    payload: Record<string, unknown>,
    stateBefore: StateSnapshot,
    stateAfter: StateSnapshot,
  ): void;

  /** 捕获当前游戏状态快照 */
  captureState(getState: () => AutoChessState): StateSnapshot;

  /** 卡牌格式化工具 */
  static formatCard(card: AcCard): string;
  static formatHand(cards: HandCard[]): string[];
}
```

**核心模式**：每条日志立即 POST 到 `/api/log/action`，无批量和限流。

## 六、服务端日志设计

### 存储

```
data/logs/
  session_{日期}_{随机6位}.jsonl
```

- 每次写入 `fs.appendFileSync`，保证单条记录的立即持久化
- JSONL 格式（每行一个 JSON），方便 tail/grep 等工具处理
- 暂不做轮转或大小限制

### API

| 方法 | 路由 | 功能 |
|------|------|------|
| POST | `/api/log/action` | 客户端上报一条日志 |
| GET | `/api/log/sessions` | 列出所有日志会话 |
| GET | `/api/log/events?session=X&offset=0&limit=500&filter=shop:buy` | 获取某会话的日志事件 |
| GET | `/debug/log-viewer` | 调试可视化页面 |

### 服务端中间件自动记录 API 请求

在 Express 中给游戏 API 路由组添加中间件，自动记录：
- 请求体
- 响应体或错误
- 处理耗时

存入与客户端同样的 JSONL 文件，`sessionId` 由客户端请求头 `X-Log-Session` 传递。

## 七、调试可视化页面

路由 `/debug/log-viewer` 返回一个自包含的 HTML 页面（非 React，原生 JS + CSS）。

### 布局

```
┌─────────────────────────────────────────────────────────────┐
│  会话选择 [▼ 列表]  |  过滤器 [▼ 类型]  |  搜索 [___]      │
├─────────────────────────────────────────────────────────────┤
│  ┌─ 时间线 ─────────────────────────────────────────────┐   │
│  │  Day 1                                               │   │
│  │    [shop:selectType   14:30:01] 选择→红牌店           │   │
│  │    [shop:buy          14:30:05] 购买 ♥7★             │   │
│  │    [card:merge        14:30:12] 合成 ♥7★+♥7★→♥7★★  │   │
│  │    [battle:result     14:31:02] 胜利 8.4s            │   │
│  │  Day 2                                               │   │
│  │    [shop:refresh      14:32:15] 刷新 -2金            │   │
│  │    ...                                               │   │
│  └──────────────────────────────────────────────────────┘   │
├─ 选中事件详情 ──────────────────────────────────────────────┤
│  操作: shop:buyAndAutoMerge                                  │
│  描述: 购买 ♥7★ 触发了自动合成 → ♥7★★                      │
│  ┌─ Before ───────────┐  ┌─ After ────────────┐            │
│  │ 金币: 27            │  │ 金币: 24            │            │
│  │ 手牌: ♥7★ ♠Q★     │  │ 手牌: ♥7★★ ♠Q★   │            │
│  │ 仓库: (空)          │  │ 仓库: (空)          │            │
│  └─────────────────────┘  └────────────────────┘            │
│  Payload: { itemIdx: 2, price: 6, merged: true }            │
└─────────────────────────────────────────────────────────────┘
```

### 功能

- **会话选择**：列出所有会话（ID / 时间 / 操作数 / 天数范围）
- **过滤器**：按操作类型前缀过滤，支持 `shop:*` / `card:*` / `battle:*` / `error:*`
- **时间线**：按 Day 分组，每条日志显示时间、操作类型、描述
- **详情面板**：点击日志展示 before/after 状态对比 + payload JSON
- **搜索**：全文搜索 description 和 payload

## 八、埋点清单

### Game.tsx (~25 处)

| Handler | actionType | payload |
|---------|-----------|---------|
| handleFetchShopOptions | `game:fetchOptions` | `{ day, eventIndex }` |
| handleSelectShop | `shop:selectType` | `{ shopType }` |
| handleBuyCard (普通) | `shop:buy` | `{ itemIdx, card, price }` |
| handleBuyCard (自动合成) | `shop:buyAndAutoMerge` | `{ itemIdx, card, price, merged: true, newRank }` |
| handleRefreshShop | `shop:refresh` | `{ goldCost: 2 }` |
| handleLeaveShop | `shop:leave` | `{ goToPhase }` |
| handleExtract | `shop:extract` | `{ originalCard, resultCards }` |
| handleFuse | `shop:fuse` | `{ cardA, cardB, result }` |
| handleTakeExtractResult | `shop:takeResult` | `{ type: 'extract', idx }` |
| handleTakeFuseResult | `shop:takeResult` | `{ type: 'fuse', idx }` |
| handleStartBattle (before) | `battle:matchStart` | `{}` |
| handleStartBattle (matched) | `battle:matchFound` | `{ opponent }` |
| handleStartBattle (result) | `battle:result` | `{ winner, totalTime, playerFinalHp, opponentFinalHp }` |
| handleCardClick (select) | `card:select` | `{ idx }` |
| handleCardClick (deselect) | `card:deselect` | `{ idx }` |
| handleCardClick (swap) | `card:swap` | `{ idx1, idx2 }` |
| handleSellWithAnim | `shop:sell` | `{ idx, fromWarehouse, sellPrice }` |
| handleNextDay | `game:advanceDay` | `{ fromDay, toDay, newGold }` |
| moveToWarehouse | `card:moveToWarehouse` | `{ handIdx }` |
| handleMergeWithAnim | `card:merge` | `{ idx1, idx2, card1, card2, result }` |
| 初始化完成 | `game:init` | `{ hasSave, day }` |
| gameOver | `game:gameOver` | `{ day, totalWins }` |

### useDragAndDrop.ts (2 处)

| Handler | actionType | payload |
|---------|-----------|---------|
| handleDragStart | `ui:dragStart` | `{ sourceIdx }` |
| handleDrop | `ui:dragDrop` | `{ sourceIdx, targetIdx }` |

### useAutoChessStore.ts (4 处)

| Action | actionType | payload |
|--------|-----------|---------|
| buyCardToWarehouse | `shop:buyToWarehouse` | `{ itemIdx, card, price }` |
| buyCardToPosition | `shop:buyToPosition` | `{ itemIdx, position, card, price }` |
| moveToHand | `card:moveToHand` | `{ warehouseIdx, card }` |
| moveFromWarehouseToPosition | `card:moveFromWarehouseToPosition` | `{ warehouseIdx, position, card }` |
| resetGame | `game:reset` | `{}` |
