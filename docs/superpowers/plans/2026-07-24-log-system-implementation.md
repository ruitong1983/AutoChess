# 操作日志系统 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 实现客户端操作日志采集 + 服务端 JSONL 存储 + 调试可视化页面

**Architecture:** 前端 GameLogger 单例在每处用户操作点捕获 before/after 状态快照并 POST 到服务端；服务端 log-service 写入 JSONL 文件并提供查询 API；debug/log-viewer.html 原生页面通过 API 加载日志并可视化展示

**Tech Stack:** TypeScript (strict), Express, JSONL 文件存储, 原生 HTML+JS

## Global Constraints

- 所有日志条目立即上报，不做批量和限流
- 状态快照必须包含手牌/仓库摘要（格式化字符串数组）
- 服务端日志存储在 `data/logs/` 目录
- 调试页面路由为 `/debug/log-viewer`
- 日志 API 路由前缀为 `/api/log/`

---

### Task 1: GameLogger 前端日志服务

**Files:**
- Create: `src/services/GameLogger.ts`

**Interfaces:**
- Consumes: `AutoChessState` from `src/stores/useAutoChessStore.ts`, `AcCard`/`HandCard` from `src/types/`
- Produces: Exported `GameLogger` class with `log()`, `captureState()` methods + exported `gameLogger` singleton instance + exported `formatCard()`/`formatHand()` helpers

- [ ] **Step 1: Write the GameLogger class**

Create `src/services/GameLogger.ts`:

```typescript
/**
 * ♟️ AutoChess — 操作日志记录服务
 *
 * 单例模式。在每次用户操作处调用 gameLogger.log()，自动上报服务端。
 * 日志包含操作前后的状态快照，用于问题定位和调试回放。
 */
import type { AutoChessState } from '../stores/useAutoChessStore.js';
import type { AcCard, HandCard } from '../types/index.js';

// ─── 日志条目类型 ──────────────────────────────────────

export interface StateSnapshot {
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
  handCards: string[];
  warehouseCards: string[];
}

export interface LogEntry {
  id: string;
  timestamp: number;
  sessionId: string;
  day: number;
  phase: string;
  actionType: string;
  description: string;
  payload: Record<string, unknown>;
  stateBefore: StateSnapshot;
  stateAfter: StateSnapshot;
}

// ─── 卡牌格式化 ──────────────────────────────────────

const SUIT_SYMBOLS: Record<string, string> = {
  heart: '♥',
  diamond: '♦',
  spade: '♠',
  club: '♣',
};

const NUMBER_NAMES: Record<number, string> = {
  11: 'J', 12: 'Q', 13: 'K', 14: 'A',
};

/** 格式化单张卡牌: "♥7★" */
export function formatCard(card: AcCard): string {
  const suit = SUIT_SYMBOLS[card.suit] ?? card.suit.slice(0, 1);
  const num = NUMBER_NAMES[card.number] ?? String(card.number);
  const stars = card.rank === 1 ? '★' : card.rank === 2 ? '★★' : card.rank === 4 ? '★★★' : '★★★★';
  return `${suit}${num}${stars}`;
}

/** 格式化手牌数组：非空牌格式化，空位为 "_" */
export function formatHand(cards: HandCard[]): string[] {
  return cards.map(c => c ? formatCard(c) : '_');
}

/** 格式化仓库数组 */
export function formatWarehouse(cards: AcCard[]): string[] {
  return cards.map(c => formatCard(c));
}

// ─── 唯一 ID ──────────────────────────────────────────

let _idCounter = 0;
function genId(): string {
  _idCounter++;
  return `log-${Date.now()}-${_idCounter}`;
}

// ─── 会话 ID ──────────────────────────────────────────

function generateSessionId(): string {
  const now = new Date();
  const date = now.toISOString().slice(0, 10).replace(/-/g, '');
  const rand = Math.random().toString(36).slice(2, 8);
  return `session_${date}_${rand}`;
}

// ─── GameLogger 类 ──────────────────────────────────────

export class GameLogger {
  private sessionId: string;
  private endpoint: string;
  private initialized = false;

  constructor() {
    this.sessionId = generateSessionId();
    this.endpoint = '/api/log/action';
  }

  /** 获取会话 ID（供初始化时记录） */
  getSessionId(): string {
    return this.sessionId;
  }

  /** 捕获当前游戏状态快照 */
  captureState(getState: () => AutoChessState): StateSnapshot {
    const s = getState();
    return {
      day: s.currentDay,
      gold: s.gold,
      playerHp: s.playerHp,
      totalWins: s.totalWins,
      phase: s.phase,
      handCardCount: s.handCards.filter(Boolean).length,
      warehouseCount: s.warehouseCards.length,
      eventsRemaining: s.eventsRemaining,
      hasRefreshedToday: s.hasRefreshedToday,
      shopType: s.shopType,
      error: s.error,
      handCards: formatHand(s.handCards),
      warehouseCards: formatWarehouse(s.warehouseCards),
    };
  }

  /** 记录一个语义操作（立即上报） */
  log(
    actionType: string,
    description: string,
    payload: Record<string, unknown>,
    stateBefore: StateSnapshot,
    stateAfter: StateSnapshot,
  ): void {
    const entry: LogEntry = {
      id: genId(),
      timestamp: Date.now(),
      sessionId: this.sessionId,
      day: stateAfter.day,
      phase: stateAfter.phase,
      actionType,
      description,
      payload,
      stateBefore,
      stateAfter,
    };

    // 静默上报，不因日志失败影响游戏
    fetch(this.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    }).catch(() => {
      // 日志失败不影响游戏
    });
  }
}

// ─── 全局单例 ──────────────────────────────────────────

export const gameLogger = new GameLogger();
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit --pretty`
Expected: 无错误（可能有无关项目预存的类型错误，但不应有 GameLogger 相关错误）

- [ ] **Step 3: Commit**

```bash
git add src/services/GameLogger.ts
git commit -m "feat(log): add GameLogger service with state snapshot capture"
```

---

### Task 2: 服务端日志系统

**Files:**
- Create: `src/server/log-service.ts`
- Modify: `src/server/index.ts` (添加日志路由 + debug 页面路由)

**Interfaces:**
- Consumes: `LogEntry` from GameLogger (通过 HTTP POST JSON body 接收)
- Produces: `POST /api/log/action`, `GET /api/log/sessions`, `GET /api/log/events`, `GET /debug/log-viewer`

- [ ] **Step 1: Create log-service.ts**

```typescript
/**
 * ♟️ AutoChess — 服务端日志管理
 *
 * 客户端上报的日志写入 JSONL 文件，提供查询 API。
 * 日志文件存储在 data/logs/ 目录，按会话分文件。
 */
import fs from 'fs';
import path from 'path';
import type { Request, Response } from 'express';

// ─── 日志条目类型（与服务端接收的一致）───────────────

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
  handCards: string[];
  warehouseCards: string[];
}

interface LogEntry {
  id: string;
  timestamp: number;
  sessionId: string;
  day: number;
  phase: string;
  actionType: string;
  description: string;
  payload: Record<string, unknown>;
  stateBefore: StateSnapshot;
  stateAfter: StateSnapshot;
}

// ─── 常量 ──────────────────────────────────────────────

const LOG_DIR = path.resolve('data/logs');

/** 确保日志目录存在 */
function ensureLogDir(): void {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

/** 获取会话对应的文件路径 */
function getSessionFile(sessionId: string): string {
  return path.join(LOG_DIR, `${sessionId}.jsonl`);
}

// ─── 写入日志 ──────────────────────────────────────────

/** 写入一条日志到对应的会话文件 */
export function appendLog(entry: LogEntry): void {
  ensureLogDir();
  const filePath = getSessionFile(entry.sessionId);
  try {
    fs.appendFileSync(filePath, JSON.stringify(entry) + '\n');
  } catch (err) {
    console.error('[LogService] 写入日志失败:', err);
  }
}

// ─── 查询日志 ──────────────────────────────────────────

/** 列出所有会话 */
export function listSessions(): Array<{
  sessionId: string;
  startTime: number;
  endTime: number;
  eventCount: number;
  days: number[];
  phases: string[];
}> {
  ensureLogDir();
  const files = fs.readdirSync(LOG_DIR).filter(f => f.endsWith('.jsonl'));

  return files.map(file => {
    const sessionId = file.replace('.jsonl', '');
    const filePath = path.join(LOG_DIR, file);
    const content = fs.readFileSync(filePath, 'utf-8').trim();
    const lines = content ? content.split('\n') : [];
    const events: LogEntry[] = lines.map(l => JSON.parse(l));

    const days = [...new Set(events.map(e => e.day))].sort((a, b) => a - b);
    const phases = [...new Set(events.map(e => e.phase))];

    return {
      sessionId,
      startTime: events[0]?.timestamp ?? 0,
      endTime: events[events.length - 1]?.timestamp ?? 0,
      eventCount: events.length,
      days,
      phases,
    };
  }).sort((a, b) => b.startTime - a.startTime);
}

/** 查询某会话的日志事件（支持分页和过滤器） */
export function queryEvents(
  sessionId: string,
  options: { offset?: number; limit?: number; filter?: string } = {},
): { events: LogEntry[]; total: number } {
  ensureLogDir();
  const filePath = getSessionFile(sessionId);
  if (!fs.existsSync(filePath)) {
    return { events: [], total: 0 };
  }

  const content = fs.readFileSync(filePath, 'utf-8').trim();
  if (!content) return { events: [], total: 0 };

  const allLines = content.split('\n');
  let parsed: LogEntry[] = [];

  for (const line of allLines) {
    try {
      parsed.push(JSON.parse(line));
    } catch {
      continue; // 跳过损坏行
    }
  }

  // 应用过滤器
  if (options.filter) {
    const filterLower = options.filter.toLowerCase();
    // 支持通配符: shop:* 匹配所有 shop: 开头
    const wildcardMatch = filterLower.endsWith(':*');
    const prefix = wildcardMatch ? filterLower.slice(0, -2) : null;

    if (prefix) {
      parsed = parsed.filter(e => e.actionType.toLowerCase().startsWith(prefix));
    } else {
      parsed = parsed.filter(e =>
        e.actionType.toLowerCase().includes(filterLower) ||
        e.description.toLowerCase().includes(filterLower)
      );
    }
  }

  const total = parsed.length;
  const offset = options.offset ?? 0;
  const limit = options.limit ?? 500;
  const events = parsed.slice(offset, offset + limit);

  return { events, total };
}

// ─── Express 路由 ──────────────────────────────────────

import express from 'express';

export const logRouter = express.Router();

/** POST /api/log/action — 客户端上报日志 */
logRouter.post('/action', (req: Request, res: Response) => {
  const entry = req.body as LogEntry;
  if (!entry || !entry.sessionId || !entry.actionType) {
    res.status(400).json({ error: '缺少必要字段' });
    return;
  }
  appendLog(entry);
  res.json({ success: true });
});

/** GET /api/log/sessions — 列出所有会话 */
logRouter.get('/sessions', (_req: Request, res: Response) => {
  const sessions = listSessions();
  res.json({ sessions });
});

/** GET /api/log/events — 查询某会话事件 */
logRouter.get('/events', (req: Request, res: Response) => {
  const sessionId = req.query.session as string;
  if (!sessionId) {
    res.status(400).json({ error: '缺少 session 参数' });
    return;
  }
  const offset = parseInt(req.query.offset as string, 10) || 0;
  const limit = parseInt(req.query.limit as string, 10) || 500;
  const filter = req.query.filter as string | undefined;

  const result = queryEvents(sessionId, { offset, limit, filter });
  res.json(result);
});
```

- [ ] **Step 2: Register log routes in index.ts**

修改 `src/server/index.ts`，在 `initSnapshotService()` 之后添加：

```typescript
// 日志路由
import { logRouter } from './log-service.js';
app.use('/api/log', logRouter);
```

然后在文件末尾 `app.listen` 之前添加调试页面路由：

```typescript
// ─── 调试日志可视化页面 ──────────────────────────────

import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
app.get('/debug/log-viewer', (_req, res) => {
  res.sendFile(path.resolve(__dirname, '../../debug/log-viewer.html'));
});

// 同时提供日志查询 API
app.get('/api/log/sessions', (_req, res) => {
  // 转发到 logRouter，但 mount 已在上面完成，这里不再需要
  // 如果上面的 app.use('/api/log', logRouter) 已注册，GET /api/log/sessions 自动生效
});
```

注意：由于 `app.use('/api/log', logRouter)` 已经注册了所有日志路由，`/api/log/sessions` 和 `/api/log/events` 以及 `POST /api/log/action` 都自动生效。调试页面只需 serve 静态文件。

- [ ] **Step 3: Verify TypeScript compiles**

Run: `npx tsc --noEmit --pretty`
Expected: 无新增错误

- [ ] **Step 4: Commit**

```bash
git add src/server/log-service.ts src/server/index.ts
git commit -m "feat(log): add server-side log service with JSONL storage + API routes"
```

---

### Task 3: 前端埋点 — Game.tsx（约 25 处）

**Files:**
- Modify: `src/pages/Game.tsx`

**Interfaces:**
- Consumes: `gameLogger` singleton + `formatCard`/`formatHand` from `src/services/GameLogger.ts`

**注意**：每次 `logger.log()` 必须在状态变更前后各调一次 `gameLogger.captureState(getState)`。

- [ ] **Step 1: 在文件顶部导入 gameLogger**

在 `Game.tsx` 的 import 区域添加：

```typescript
import { gameLogger, formatCard, formatHand, formatWarehouse } from '../services/GameLogger.js';
```

- [ ] **Step 2: 初始化日志（在 useEffect 预加载初始状态后）**

找到初始化 useEffect（约第 120 行），在 `preloadCardImages()` 和 `SoundManager.init()` 后面添加：

```typescript
// 记录游戏初始化（在 confirm 弹窗逻辑之前）
// hasSave 检测在另一个 useEffect（约第 810 行）
```

实际上 init 日志放在存档检测的 useEffect 里更合适（约第 810 行），在确认弹窗显示之前记录：

```typescript
// 在 handleFetchShopOptions(day) 或 handleFetchShopOptions(s.currentDay) 之前
const initBefore = gameLogger.captureState(getState);
// ... 原有的 confirm 逻辑 ...
// 如果无存档，立即记录 init
if (!s.hasSave) {
  gameLogger.log('game:init', '新游戏开始', { hasSave: false }, initBefore, gameLogger.captureState(getState));
}
```

修改后的代码（约第 810-832 行）：

```typescript
useEffect(() => {
  const s = getState();
  const initBefore = gameLogger.captureState(getState);
  if (s.hasSave) {
    const day = s.currentDay;
    // ... 原有 confirm 逻辑不变 ...
    gameLogger.log('game:init', `发现存档，第 ${day} 天`, { hasSave: true, day },
      initBefore, gameLogger.captureState(getState));
  } else {
    gameLogger.log('game:init', '新游戏开始', { hasSave: false },
      initBefore, gameLogger.captureState(getState));
    handleFetchShopOptions(s.currentDay);
  }
}, []);
```

- [ ] **Step 3: handleFetchShopOptions — game:fetchOptions**

在函数体开头和成功/失败分支埋点（约第 626 行）：

```typescript
const handleFetchShopOptions = useCallback(async (day: number, eventIndex: number = 0) => {
  const fetchBefore = gameLogger.captureState(getState);
  try {
    const data = await fetchShopOptions(day, eventIndex);
    getState().setShopOptions(data.options);
    gameLogger.log('game:fetchOptions', `获取第${day}天商店选项`, { day, eventIndex, options: data.options },
      fetchBefore, gameLogger.captureState(getState));
  } catch (err) {
    const msg = err instanceof Error ? err.message : '获取商店选项失败';
    getState().setError(msg);
    gameLogger.log('error:api', `获取商店选项失败: ${msg}`, { day, error: msg },
      fetchBefore, gameLogger.captureState(getState));
  }
}, []);
```

- [ ] **Step 4: handleSelectShop — shop:selectType**

```typescript
const handleSelectShop = useCallback(async (type: ShopType) => {
  const selectBefore = gameLogger.captureState(getState);
  const s = getState();
  SoundManager.play('shop.select');
  const track = resolvePhaseBGM('shop-choice', s.eventsRemaining);
  if (track) SoundManager.playBGM(track);
  getState().setShopType(type);
  if (type === 'extract' || type === 'fuse') {
    getState().setPhase('shop');
    gameLogger.log('shop:selectType', `选择 ${type} 店（服务店）`, { shopType: type },
      selectBefore, gameLogger.captureState(getState));
    return;
  }
  try {
    const data = await fetchShopGenerate(s.currentDay, type, getOwnedCards());
    getState().setShopItems(data.items);
    getState().setPhase('shop');
    gameLogger.log('shop:selectType', `选择 ${type} 店，生成商品`, { shopType: type, items: data.items.map(i => formatCard(i.card)) },
      selectBefore, gameLogger.captureState(getState));
  } catch (err) {
    const msg = err instanceof Error ? err.message : '获取商店失败';
    getState().setError(msg);
    gameLogger.log('error:api', `选择商店失败: ${msg}`, { shopType: type, error: msg },
      selectBefore, gameLogger.captureState(getState));
  }
}, []);
```

- [ ] **Step 5: handleRefreshShop — shop:refresh**

```typescript
const handleRefreshShop = useCallback(async () => {
  const refreshBefore = gameLogger.captureState(getState);
  const s = getState();
  if (s.gold < 2) return;
  if (s.hasRefreshedToday || !s.shopType) return;
  SoundManager.play('shop.refresh');
  getState().setGold(s.gold - 2);
  getState().setHasRefreshedToday(true);
  try {
    const data = await fetchShopGenerate(s.currentDay, s.shopType, getOwnedCards(), true);
    getState().setShopItems(data.items);
    gameLogger.log('shop:refresh', '刷新商店', { goldCost: 2, newItems: data.items.map(i => formatCard(i.card)) },
      refreshBefore, gameLogger.captureState(getState));
  } catch (err) {
    const msg = err instanceof Error ? err.message : '刷新商店失败';
    getState().setError(msg);
    gameLogger.log('error:api', `刷新商店失败: ${msg}`, { error: msg },
      refreshBefore, gameLogger.captureState(getState));
  }
}, []);
```

- [ ] **Step 6: handleLeaveShop — shop:leave**

```typescript
const handleLeaveShop = useCallback(() => {
  const leaveBefore = gameLogger.captureState(getState);
  SoundManager.play('shop.leave');
  setExtractResult(null);
  setFuseResult(null);
  const s = getState();
  const nextPhase = s.eventsRemaining - 1 <= 0 ? 'preparation' : 'shop-choice';
  const nextEventsRemaining = s.eventsRemaining - 1;
  s.leaveShop();
  if (nextPhase === 'preparation') {
    SoundManager.stopBGM();
  } else {
    const nextEventIndex = 2 - nextEventsRemaining;
    handleFetchShopOptions(s.currentDay, nextEventIndex);
  }
  gameLogger.log('shop:leave', '离开商店', { nextPhase, eventsRemaining: nextEventsRemaining },
    leaveBefore, gameLogger.captureState(getState));
}, [handleFetchShopOptions]);
```

- [ ] **Step 7: handleBuyCard（普通购买）— shop:buy**

在 `handleBuyCard` 中，找到普通购买的分支（约第 416 行，`if (mergeIdx === -1)` 之后）：

```typescript
// ── 普通购买（无合成）─────────────────────────
const buyBefore = gameLogger.captureState(getState);
SoundManager.play('shop.buy');

// 预先确定目标位置（在状态更新前记录 first empty slot）
const maxSlots = getMaxSlots(s.currentDay);
const targetEmptyIdx = findOpenSlot(s.handCards, maxSlots);
const goesToWarehouse = targetEmptyIdx === -1;

const success = s.buyCard(itemIdx);
if (!success) return;

gameLogger.log('shop:buy', `购买 ${formatCard(shopItem.card)} 花费${shopItem.price}`,
  { itemIdx, card: formatCard(shopItem.card), price: shopItem.price, destination: goesToWarehouse ? 'warehouse' : `hand[${targetEmptyIdx}]` },
  buyBefore, gameLogger.captureState(getState));

// 金币飘字 ...
```

- [ ] **Step 8: handleBuyCard（自动合成）— shop:buyAndAutoMerge**

在自动合成分支（约第 359 行开始），找到 `const result = s.buyAndAutoMerge(itemIdx)` 之前：

```typescript
// ★ 触发自动合成升级流程
const mergeBuyBefore = gameLogger.captureState(getState);
SoundManager.play('shop.buy');
// ... 捕获位置 ...
const result = s.buyAndAutoMerge(itemIdx);
if (!result.success || !result.merged || !result.mergedCard) {
  if (result.success) {
    gameLogger.log('shop:buy', `购买 ${formatCard(shopItem.card)}（合成回退到普通购买）`,
      { itemIdx, card: formatCard(shopItem.card), price: shopItem.price, mergedAttempted: true, mergedFailed: true },
      mergeBuyBefore, gameLogger.captureState(getState));
  }
  // 回退逻辑 ...
  return;
}

gameLogger.log('shop:buyAndAutoMerge', `购买 ${formatCard(shopItem.card)} 触发自动合成 → ${formatCard(result.mergedCard)}`,
  { itemIdx, card: formatCard(shopItem.card), price: shopItem.price, matchIdx: result.mergeSourceIdx, newRank: result.mergedCard.rank },
  mergeBuyBefore, gameLogger.captureState(getState));
```

- [ ] **Step 9: handleMergeWithAnim — card:merge**

找到约第 509 行的 `handleMergeWithAnim`：

```typescript
const handleMergeWithAnim = useCallback(async () => {
  const mergeBefore = gameLogger.captureState(getState);
  const s = getState();
  if (s.selectedHandIdx === null) return;
  const card1 = s.handCards[s.selectedHandIdx];
  if (!card1) return;
  const otherIdx = s.handCards.findIndex((c, i) =>
    c && i !== s.selectedHandIdx && c.suit === card1.suit &&
    c.number === card1.number && c.rank === card1.rank
  );
  if (otherIdx === -1) { s.setError('需要两张同花色同数值同星级'); return; }

  const logCard1 = formatCard(card1);
  const card2 = s.handCards[otherIdx]!;
  const logCard2 = formatCard(card2);
  const oldRank = card1.rank;
  const newRank = oldRank === 1 ? 2 : (oldRank === 2 ? 4 : 8);

  // 合成音效
  SoundManager.play('card.merge');

  if (!s.mergeCards(s.selectedHandIdx, otherIdx)) {
    s.setError('合成失败：金币不足或已达最高星');
    return;
  }
  s.setSelectedHandIdx(null);

  gameLogger.log('card:merge', `${logCard1} + ${logCard2} → ${formatCard({ ...card1, rank: newRank as any })}`,
    { idx1: s.selectedHandIdx, idx2: otherIdx, card1: logCard1, card2: logCard2, oldRank, newRank },
    mergeBefore, gameLogger.captureState(getState));

  // 音效 + 动画 ...
}, [store, getState, getCardImageUrl]);
```

注意：`s.selectedHandIdx` 在 `mergeBefore` 捕获之后会被 `s.mergeCards()` 修改，但 `mergeBefore` 记录的是操作前的状态（包含 `selectedHandIdx`），这是正确行为。

- [ ] **Step 10: handleExtract / handleFuse — shop:extract / shop:fuse**

```typescript
// handleExtract（约第 738 行）
const handleExtract = useCallback(async (card: AcCard) => {
  const extractBefore = gameLogger.captureState(getState);
  const s = getState();
  setIsTransforming(true);
  SoundManager.play('shop.extract');
  try {
    const result = await fetchExtract({ card, ownedCards: getOwnedCards() });
    const fee = card.rank;
    useAutoChessStore.setState({ gold: s.gold - fee });
    removeCardById(card.id);
    setExtractResult([result.cardA, result.cardB]);
    gameLogger.log('shop:extract', `萃取 ${formatCard(card)} → ${formatCard(result.cardA)} + ${formatCard(result.cardB)}`,
      { originalCard: formatCard(card), resultCards: [formatCard(result.cardA), formatCard(result.cardB)], fee },
      extractBefore, gameLogger.captureState(getState));
  } catch (err) {
    const msg = err instanceof Error ? err.message : '萃取失败';
    useAutoChessStore.getState().setError(msg);
    gameLogger.log('error:api', `萃取失败: ${msg}`, { error: msg, card: formatCard(card) },
      extractBefore, gameLogger.captureState(getState));
  } finally {
    setIsTransforming(false);
  }
}, [removeCardById]);

// handleFuse（约第 760 行）
const handleFuse = useCallback(async (cardA: AcCard, cardB: AcCard) => {
  const fuseBefore = gameLogger.captureState(getState);
  const s = getState();
  setIsTransforming(true);
  SoundManager.play('shop.fuse');
  try {
    const result = await fetchFuse({ cardA, cardB, ownedCards: getOwnedCards() });
    const fee = cardA.rank * 2;
    useAutoChessStore.setState({ gold: s.gold - fee });
    removeCardById(cardA.id);
    removeCardById(cardB.id);
    setFuseResult(result ? [result.card] : null);
    if (result) {
      gameLogger.log('shop:fuse', `融合 ${formatCard(cardA)} + ${formatCard(cardB)} → ${formatCard(result.card)}`,
        { cardA: formatCard(cardA), cardB: formatCard(cardB), resultCard: formatCard(result.card), fee },
        fuseBefore, gameLogger.captureState(getState));
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : '融合失败';
    useAutoChessStore.getState().setError(msg);
    gameLogger.log('error:api', `融合失败: ${msg}`, { error: msg, cardA: formatCard(cardA), cardB: formatCard(cardB) },
      fuseBefore, gameLogger.captureState(getState));
  } finally {
    setIsTransforming(false);
  }
}, [removeCardById]);
```

- [ ] **Step 11: handleTakeExtractResult / handleTakeFuseResult — shop:takeResult**

```typescript
const handleTakeExtractResult = useCallback((idx: number) => {
  const takeBefore = gameLogger.captureState(getState);
  if (!extractResult) return;
  const card = extractResult[idx];
  if (addCardToPlayer(card)) {
    SoundManager.play('shop.resultClaim');
    setExtractResult(null);
    getState().leaveShop();
    gameLogger.log('shop:takeResult', '领取萃取结果', { type: 'extract', idx, card: formatCard(card) },
      takeBefore, gameLogger.captureState(getState));
  } else {
    getState().setError('没有空位');
  }
}, [extractResult, addCardToPlayer]);

const handleTakeFuseResult = useCallback((idx: number) => {
  const takeBefore = gameLogger.captureState(getState);
  if (!fuseResult) return;
  const card = fuseResult[idx];
  if (addCardToPlayer(card)) {
    SoundManager.play('shop.resultClaim');
    setFuseResult(null);
    getState().leaveShop();
    gameLogger.log('shop:takeResult', '领取融合结果', { type: 'fuse', idx, card: formatCard(card) },
      takeBefore, gameLogger.captureState(getState));
  } else {
    getState().setError('没有空位');
  }
}, [fuseResult, addCardToPlayer]);
```

- [ ] **Step 12: handleStartBattle — battle:matchStart / battle:matchFound / battle:result**

```typescript
const handleStartBattle = useCallback(async () => {
  // 清理上一次战斗的回放状态
  setBattleEvents(null);
  setBattleStates([]);
  setBattlePhase('loading');
  SoundManager.crossfadeBGM('battle');
  SoundManager.play('battle.start');

  const battleBefore = gameLogger.captureState(getState);
  gameLogger.log('battle:matchStart', '开始匹配对手', {}, battleBefore, battleBefore);

  const loadingStart = Date.now();

  try {
    // 第一步：匹配对手
    const matchData = await matchOpponent({
      playerId: 'p_' + Date.now(),
      day: getState().currentDay,
    });
    getState().setOpponent(matchData.opponent);

    const matchAfter = gameLogger.captureState(getState);
    gameLogger.log('battle:matchFound', `匹配到对手 ${matchData.opponent.heroName}（第${matchData.opponent.day}天）`,
      { opponent: { heroName: matchData.opponent.heroName, day: matchData.opponent.day, isBot: matchData.opponent.isBot } },
      battleBefore, matchAfter);

    // 第二步：立即开战
    const handCards = getState().handCards;
    const oppMaxSlots = getMaxSlots(matchData.opponent.day);
    const opponentCards = centerPadSlots(matchData.opponent.handCards, oppMaxSlots);
    const data = await runBattle({
      playerCards: handCards,
      opponentCards,
    });
    getState().setBattleResult(
      data.battleResult.winner,
      data.battleResult.totalTime,
      data.battleResult.playerFinalHp,
      data.battleResult.opponentFinalHp,
    );

    const battleResultAfter = gameLogger.captureState(getState);
    gameLogger.log('battle:result',
      `${data.battleResult.winner === 'player' ? '🎉胜利' : '💀败北'} ${data.battleResult.totalTime.toFixed(1)}s`,
      { winner: data.battleResult.winner, totalTime: data.battleResult.totalTime,
        playerFinalHp: data.battleResult.playerFinalHp, opponentFinalHp: data.battleResult.opponentFinalHp },
      matchAfter, battleResultAfter);

    // ... 原有的胜负逻辑（incrementWins / playerHp 扣血 / gameOver）...
    if (data.battleResult.winner === 'player') {
      getState().incrementWins();
      SoundManager.play('battle.victory');
      if (getState().totalWins >= 10) {
        useAutoChessStore.setState({ isVictory: true });
      }
    } else {
      const newHp = getState().playerHp - getState().currentDay;
      if (newHp <= 0) {
        SoundManager.play('phase.gameOver');
        getState().setPhase('gameover'); setBattlePhase('idle');
        gameLogger.log('game:gameOver', '游戏结束，HP归零', { day: getState().currentDay, totalWins: getState().totalWins },
          battleResultAfter, gameLogger.captureState(getState));
        return;
      }
      SoundManager.play('battle.defeat');
      useAutoChessStore.setState({ playerHp: newHp });
    }
    // ... 设置回放状态 ...
  } catch (err) {
    const msg = err instanceof Error ? err.message : '匹配/战斗失败';
    getState().setError(msg);
    setBattlePhase('idle');
    gameLogger.log('error:api', `匹配/战斗失败: ${msg}`, { error: msg },
      battleBefore, gameLogger.captureState(getState));
  }
}, []);
```

- [ ] **Step 13: handleCardClick — card:select / card:deselect / card:swap**

```typescript
const handleCardClick = useCallback((idx: number) => {
  const clickBefore = gameLogger.captureState(getState);
  const s = getState();
  if (s.selectedHandIdx === null) {
    SoundManager.play('card.select');
    s.setSelectedHandIdx(idx);
    gameLogger.log('card:select', `选中 ${idx + 1} 号位：${formatCard(s.handCards[idx]!)}`,
      { idx }, clickBefore, gameLogger.captureState(getState));
  } else if (s.selectedHandIdx === idx) {
    SoundManager.play('card.deselect');
    s.setSelectedHandIdx(null);
    gameLogger.log('card:deselect', `取消选中 ${idx + 1} 号位`,
      { idx }, clickBefore, gameLogger.captureState(getState));
  } else {
    SoundManager.play('card.swap');
    s.swapHandCards(s.selectedHandIdx, idx);
    s.setSelectedHandIdx(null);
    gameLogger.log('card:swap', `${s.selectedHandIdx + 1} ↔ ${idx + 1} 号位互换`,
      { idx1: s.selectedHandIdx, idx2: idx }, clickBefore, gameLogger.captureState(getState));
  }
}, []);
```

注意：上面 `s.selectedHandIdx` 在 swap 日志里被使用了两次 — 第一次是旧的选中索引（在 `s.setSelectedHandIdx(null)` 之前），第二次是 `idx`。由于 `s.selectedHandIdx` 已经捕获在 `clickBefore` 的快照中，实际日志 payload 应直接使用捕获前的值：

```typescript
// 正确写法（避免引用被修改后的值）：
const prevSelected = s.selectedHandIdx;
// ... 其余逻辑 ...
if (prevSelected !== null && prevSelected !== idx) {
  gameLogger.log('card:swap', `${prevSelected + 1} ↔ ${idx + 1} 号位互换`,
    { idx1: prevSelected, idx2: idx }, clickBefore, gameLogger.captureState(getState));
}
```

- [ ] **Step 14: handleSellWithAnim — shop:sell**

```typescript
const handleSellWithAnim = useCallback((idx: number, fromWarehouse: boolean) => {
  const sellBefore = gameLogger.captureState(getState);
  const s = getState();
  const card = fromWarehouse ? s.warehouseCards[idx] : s.handCards[idx];
  if (!card) return;
  const imgUrl = getCardImageUrl(card);
  const sellPrice = Math.floor((3 * card.rank) / 2);

  // 执行出售
  s.sellCard(idx, fromWarehouse);
  SoundManager.play('shop.sell');

  gameLogger.log('shop:sell', `出售 ${formatCard(card)} 获得 ${sellPrice}金`,
    { idx, fromWarehouse, card: formatCard(card), sellPrice },
    sellBefore, gameLogger.captureState(getState));

  // 消散动画 ...
}, [getCardImageUrl]);
```

- [ ] **Step 15: handleNextDay — game:advanceDay**

```typescript
const handleNextDay = useCallback(async () => {
  if (getState().isVictory) return;
  const nextDayBefore = gameLogger.captureState(getState);
  setBattlePhase('idle');
  setBattleEvents(null);
  setBattleStates([]);
  SoundManager.play('phase.dayAdvance');
  SoundManager.playBGM('shop_am');
  const fromDay = getState().currentDay;
  getState().advanceDay();
  const afterAdvance = gameLogger.captureState(getState);
  gameLogger.log('game:advanceDay', `进入第 ${getState().currentDay} 天`,
    { fromDay, toDay: getState().currentDay, newGold: getState().gold },
    nextDayBefore, afterAdvance);
  try {
    await handleFetchShopOptions(getState().currentDay);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '获取商店选项失败';
    getState().setError(msg);
  }
}, []);
```

- [ ] **Step 16: moveToWarehouse — card:moveToWarehouse**

```typescript
const moveToWarehouse = useCallback(() => {
  const mwBefore = gameLogger.captureState(getState);
  const s = getState();
  if (s.selectedHandIdx !== null) {
    const idx = s.selectedHandIdx;
    const card = s.handCards[idx];
    s.moveToWarehouse(s.selectedHandIdx);
    s.setSelectedHandIdx(null);
    if (card) {
      gameLogger.log('card:moveToWarehouse', `${formatCard(card)} 移入仓库`,
        { handIdx: idx, card: formatCard(card) },
        mwBefore, gameLogger.captureState(getState));
    }
  }
}, []);
```

- [ ] **Step 17: 快捷键映射 — ui:shortcut**

在每个快捷键 handler 中添加日志（可选的简化方案：只在快捷键回调中添加一条统一的 `ui:shortcut` 日志）：

在 `useKeyboardShortcuts` 的 `onMerge`/`onMoveToWarehouse` 等回调中不需要再加日志，因为这些回调本身就是上述 handler 的映射（已经埋点）。

可以忽略快捷键的单独日志，避免冗余。

- [ ] **Step 18: 验证 TypeScript 编译**

Run: `npx tsc --noEmit --pretty`
Expected: 无新增编译错误

- [ ] **Step 19: Commit**

```bash
git add src/pages/Game.tsx
git commit -m "feat(log): add logging calls to all game action handlers in Game.tsx"
```

---

### Task 4: 前端埋点 — Store + Hooks

**Files:**
- Modify: `src/stores/useAutoChessStore.ts`
- Modify: `src/hooks/useDragAndDrop.ts`

- [ ] **Step 1: 在 useAutoChessStore.ts 中为 4 个 store action 加日志**

在 `src/stores/useAutoChessStore.ts` 文件顶部导入：

```typescript
import { gameLogger, formatCard } from '../services/GameLogger.js';
```

在每个需要埋点的 action 中加日志：

**(a) buyCardToWarehouse（约第 285 行）：**

```typescript
buyCardToWarehouse: (itemIdx) => {
  const state = get();
  const logBefore = gameLogger.captureState(get);
  const { shopItems, gold, warehouseCards } = state;
  if (!shopItems) return false;
  const item = shopItems[itemIdx];
  if (!item) return false;
  if (gold < item.price) return false;
  if (warehouseCards.length >= 5) return false;

  set({
    gold: gold - item.price,
    warehouseCards: [...warehouseCards, item.card],
    shopItems: shopItems.map((item, i) => i === itemIdx ? null : item),
  });

  gameLogger.log(
    'shop:buyToWarehouse',
    `拖拽购买 ${formatCard(item.card)} → 仓库`,
    { itemIdx, card: formatCard(item.card), price: item.price },
    logBefore,
    gameLogger.captureState(get),
  );
  return true;
},
```

**(b) buyCardToPosition（约第 302 行）：**

```typescript
buyCardToPosition: (itemIdx, handPosition) => {
  const state = get();
  const logBefore = gameLogger.captureState(get);
  const { shopItems, gold, handCards, warehouseCards, currentDay } = state;
  // ... 原有校验逻辑不变 ...
  // 在 set 调用之后加日志
  // 注意：需要提取 card 和 price 在校验之后
  const shopItem = shopItems[itemIdx];
  if (!shopItem) return false;
  const card = shopItem.card;
  const price = shopItem.price;
  // ... 原有逻辑直到 set ...
  set({ /* ... */ });
  gameLogger.log(
    'shop:buyToPosition',
    `拖拽购买 ${formatCard(card)} → 棋盘 ${handPosition} 号位`,
    { itemIdx, position: handPosition, card: formatCard(card), price },
    logBefore,
    gameLogger.captureState(get),
  );
  return true;
},
```

**(c) moveToHand（约第 204 行）：**

```typescript
moveToHand: (warehouseIdx) => {
  const { handCards, warehouseCards, currentDay } = get();
  const logBefore = gameLogger.captureState(get);
  const card = warehouseCards[warehouseIdx];
  if (!card) return;
  // ... 原有逻辑 ...
  set({ /* ... */ });
  gameLogger.log(
    'card:moveToHand',
    `仓库 ${formatCard(card)} → 手牌`,
    { warehouseIdx, card: formatCard(card) },
    logBefore,
    gameLogger.captureState(get),
  );
},
```

**(d) moveFromWarehouseToPosition（约第 220 行）：**

```typescript
moveFromWarehouseToPosition: (warehouseIdx, handPosition) => {
  const { handCards, warehouseCards, currentDay } = get();
  const logBefore = gameLogger.captureState(get);
  const card = warehouseCards[warehouseIdx];
  if (!card) return;
  // ... 原有逻辑 ...
  set({ /* ... */ });
  gameLogger.log(
    'card:moveFromWarehouseToPosition',
    `仓库拖入棋盘 ${handPosition} 号位：${formatCard(card)}`,
    { warehouseIdx, position: handPosition, card: formatCard(card) },
    logBefore,
    gameLogger.captureState(get),
  );
},
```

**(e) resetGame（约第 177 行）：**

```typescript
resetGame: () => {
  const logBefore = gameLogger.captureState(get);
  localStorage.removeItem(SAVE_KEY);
  set({ ...INITIAL_STATE, handCards: Array(9).fill(null) as HandCard[] });
  gameLogger.log(
    'game:reset',
    '重置游戏',
    { lastDay: logBefore.day },
    logBefore,
    gameLogger.captureState(get),
  );
},
```

- [ ] **Step 2: 在 useDragAndDrop.ts 中加日志**

修改 `src/hooks/useDragAndDrop.ts`：

```typescript
import { gameLogger } from '../services/GameLogger.js';

// handleDragStart（约第 17 行）
const handleDragStart = useCallback((idx: number, e: React.DragEvent) => {
  e.dataTransfer.setData('text/plain', String(idx));
  e.dataTransfer.effectAllowed = 'move';
  SoundManager.play('card.pickup');
  gameLogger.log('ui:dragStart', `开始拖拽 ${idx + 1} 号位`, { sourceIdx: idx },
    // 对于无状态快照的 UI 操作，使用空快照
    {} as any, {} as any);
}, []);
```

**注意**：对于纯 UI 操作（拖拽相关的日志），可以不传真实的状态快照（或者传 `{} as any`），因为拖拽本身不改变游戏状态，改变的是 `dragStart` → `drop` 之间的中间状态，最终 swap 会在 `card:swap` 日志中完整记录。

或者更好的方式：在 `handleDrop` 中记录拖拽操作信息。

```typescript
const handleDrop = useCallback((targetIdx: number, e: React.DragEvent) => {
  e.preventDefault();
  const sourceIdx = parseInt(e.dataTransfer.getData('text/plain'), 10);
  if (!isNaN(sourceIdx) && sourceIdx !== targetIdx) {
    SoundManager.play('card.swap');
    gameLogger.log('ui:dragDrop', `拖拽 ${sourceIdx + 1} → ${targetIdx + 1} 号位`,
      { sourceIdx, targetIdx }, {} as any, {} as any);
    onSwap(sourceIdx, targetIdx);
  } else {
    SoundManager.play('card.place');
  }
}, [onSwap]);
```

- [ ] **Step 3: 验证 TypeScript 编译**

Run: `npx tsc --noEmit --pretty`
Expected: 无新增编译错误

- [ ] **Step 4: Commit**

```bash
git add src/stores/useAutoChessStore.ts src/hooks/useDragAndDrop.ts
git commit -m "feat(log): add logging calls to store actions and drag-drop hooks"
```

---

### Task 5: 调试可视化页面

**Files:**
- Create: `debug/log-viewer.html`

- [ ] **Step 1: 创建 debug/log-viewer.html**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>AutoChess 操作日志调试器</title>
<style>
/* ── 全局样式 ──────────────────────────────── */
:root {
  --bg: #1a1a2e;
  --surface: #16213e;
  --surface2: #1f2a4a;
  --border: #2a3a5a;
  --text: #e0e0e0;
  --text-dim: #888;
  --accent: #ff7a8a;
  --gold: #fbbf24;
  --green: #34d399;
  --blue: #60a5fa;
  --red: #e86868;
  --purple: #a78bfa;
  --font-mono: 'Cascadia Code', 'Fira Code', monospace;
}
* { margin: 0; padding: 0; box-sizing: border-box; }
body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  background: var(--bg); color: var(--text);
  min-height: 100vh;
}
h1 { font-size: 20px; padding: 12px 16px; background: var(--surface); border-bottom: 1px solid var(--border); }
h1 small { font-size: 12px; color: var(--text-dim); font-weight: normal; }

/* ── 顶部控制栏 ────────────────────────────── */
.toolbar {
  display: flex; gap: 8px; align-items: center;
  padding: 8px 16px; background: var(--surface); border-bottom: 1px solid var(--border);
  flex-wrap: wrap;
}
.toolbar select, .toolbar input, .toolbar button {
  background: var(--surface2); color: var(--text);
  border: 1px solid var(--border); border-radius: 6px;
  padding: 6px 10px; font-size: 13px;
}
.toolbar select { min-width: 200px; }
.toolbar input { min-width: 160px; flex: 1; }
.toolbar button {
  cursor: pointer; transition: background 0.2s;
}
.toolbar button:hover { background: var(--accent); color: #fff; }
.toolbar .badge {
  background: var(--surface2); color: var(--text-dim);
  padding: 2px 8px; border-radius: 4px; font-size: 12px;
}

/* ── 主布局 ────────────────────────────────── */
.main {
  display: flex; height: calc(100vh - 100px);
}
.timeline-panel {
  flex: 1; overflow-y: auto; border-right: 1px solid var(--border);
}
.detail-panel {
  width: 420px; overflow-y: auto; padding: 12px;
  background: var(--surface);
}

/* ── 时间线 ────────────────────────────────── */
.day-group {}
.day-header {
  padding: 6px 16px; background: var(--surface2);
  font-size: 13px; font-weight: 600; color: var(--gold);
  position: sticky; top: 0; z-index: 1;
}
.log-item {
  display: flex; gap: 8px; padding: 6px 16px 6px 12px;
  border-left: 3px solid transparent; cursor: pointer;
  transition: background 0.15s; font-size: 13px;
  align-items: flex-start;
}
.log-item:hover { background: var(--surface2); }
.log-item.is-selected {
  background: rgba(255, 122, 138, 0.1); border-left-color: var(--accent);
}
.log-item__time {
  color: var(--text-dim); font-family: var(--font-mono); font-size: 11px;
  white-space: nowrap; min-width: 65px; padding-top: 1px;
}
.log-item__type {
  font-family: var(--font-mono); font-size: 11px;
  padding: 1px 5px; border-radius: 3px; white-space: nowrap;
  min-width: 90px; text-align: center;
}
.log-item__desc { flex: 1; word-break: break-all; }

/* 操作类型颜色 */
.type-game { color: var(--gold); }
.type-shop { color: var(--green); }
.type-card { color: var(--blue); }
.type-battle { color: var(--red); }
.type-error { color: var(--red); }
.type-ui { color: var(--purple); }

.log-item.type-game .log-item__type { background: rgba(251, 191, 36, 0.15); color: var(--gold); }
.log-item.type-shop .log-item__type { background: rgba(52, 211, 153, 0.15); color: var(--green); }
.log-item.type-card .log-item__type { background: rgba(96, 165, 250, 0.15); color: var(--blue); }
.log-item.type-battle .log-item__type { background: rgba(232, 104, 104, 0.15); color: var(--red); }
.log-item.type-error .log-item__type { background: rgba(232, 104, 104, 0.25); color: var(--red); }
.log-item.type-ui .log-item__type { background: rgba(167, 139, 250, 0.15); color: var(--purple); }

/* ── 详情面板 ──────────────────────────────── */
.detail-header { font-size: 15px; font-weight: 600; margin-bottom: 8px; }
.detail-time { color: var(--text-dim); font-size: 12px; margin-bottom: 12px; }
.detail-section { margin-bottom: 12px; }
.detail-section h3 {
  font-size: 12px; text-transform: uppercase; color: var(--text-dim);
  margin-bottom: 4px; letter-spacing: 0.5px;
}
.detail-grid {
  display: grid; grid-template-columns: 1fr 1fr; gap: 8px;
}
.detail-grid .col {
  background: var(--surface2); border-radius: 6px; padding: 8px;
  font-size: 12px;
}
.detail-grid .col h4 { font-size: 11px; color: var(--text-dim); margin-bottom: 4px; }
.detail-grid .col .stat { display: flex; justify-content: space-between; padding: 1px 0; }
.detail-grid .col .hand-cards { display: flex; flex-wrap: wrap; gap: 2px; margin-top: 4px; }
.detail-grid .col .hand-cards span {
  background: var(--bg); padding: 1px 4px; border-radius: 3px;
  font-family: var(--font-mono); font-size: 11px;
}
.detail-payload {
  background: var(--surface2); border-radius: 6px; padding: 8px;
  font-family: var(--font-mono); font-size: 11px;
  white-space: pre-wrap; word-break: break-all;
}
.empty-state {
  display: flex; align-items: center; justify-content: center;
  height: 100%; color: var(--text-dim); font-size: 14px;
}
.loading-state {
  display: flex; align-items: center; justify-content: center;
  height: 100%; color: var(--text-dim);
}
</style>
</head>
<body>
<h1>🔍 AutoChess 操作日志调试器 <small id="header-info"></small></h1>

<div class="toolbar">
  <select id="session-select"><option value="">— 加载中 —</option></select>
  <select id="filter-select">
    <option value="">全部操作</option>
    <option value="game:*">🎮 游戏</option>
    <option value="shop:*">💰 商店</option>
    <option value="card:*">🃏 卡牌</option>
    <option value="battle:*">⚔️ 战斗</option>
    <option value="error:*">❌ 错误</option>
    <option value="ui:*">🖱️ 界面</option>
  </select>
  <input type="text" id="search-input" placeholder="搜索描述文字..." />
  <button id="refresh-btn">🔄 刷新</button>
  <span class="badge" id="event-count-badge">0 条</span>
</div>

<div class="main">
  <div class="timeline-panel" id="timeline"></div>
  <div class="detail-panel" id="detail">
    <div class="empty-state">← 点击左侧事件查看详情</div>
  </div>
</div>

<script>
// ─── 状态 ──────────────────────────────────────
let currentSession = '';
let allEvents = [];
let currentSelection = null;

// ─── DOM 引用 ──────────────────────────────────
const sessionSelect = document.getElementById('session-select');
const filterSelect = document.getElementById('filter-select');
const searchInput = document.getElementById('search-input');
const refreshBtn = document.getElementById('refresh-btn');
const timeline = document.getElementById('timeline');
const detail = document.getElementById('detail');
const headerInfo = document.getElementById('header-info');
const eventCountBadge = document.getElementById('event-count-badge');

// ─── 工具函数 ──────────────────────────────────
function formatTime(ts) {
  const d = new Date(ts);
  return d.toTimeString().slice(0, 8) + '.' + String(d.getMilliseconds()).padStart(3, '0');
}

function getActionCat(type) {
  const cat = type.split(':')[0];
  const map = { game: 'game', shop: 'shop', card: 'card', battle: 'battle', error: 'error', ui: 'ui' };
  return map[cat] || 'ui';
}

function shortType(type) {
  return type.length > 18 ? type.slice(0, 16) + '…' : type;
}

function matchesFilter(event, filter) {
  if (!filter) return true;
  if (filter.endsWith(':*')) {
    const prefix = filter.slice(0, -2);
    return event.actionType.startsWith(prefix);
  }
  return event.actionType.includes(filter) || event.description.includes(filter);
}

function matchesSearch(event, query) {
  if (!query) return true;
  const q = query.toLowerCase();
  return event.description.toLowerCase().includes(q) ||
         event.actionType.toLowerCase().includes(q) ||
         JSON.stringify(event.payload).toLowerCase().includes(q);
}

// ─── 加载会话列表 ──────────────────────────────
async function loadSessions() {
  try {
    const res = await fetch('/api/log/sessions');
    const data = await res.json();
    sessionSelect.innerHTML = '';
    if (!data.sessions || data.sessions.length === 0) {
      sessionSelect.innerHTML = '<option value="">— 暂无日志 —</option>';
      return;
    }
    for (const s of data.sessions) {
      const opt = document.createElement('option');
      opt.value = s.sessionId;
      const start = new Date(s.startTime);
      const timeStr = start.toLocaleString('zh-CN');
      opt.textContent = `${s.sessionId} — ${timeStr} (${s.eventCount}条, Day ${s.days[0]}-${s.days[s.days.length-1]})`;
      sessionSelect.appendChild(opt);
    }
    // 自动选择第一个
    if (data.sessions.length > 0) {
      sessionSelect.value = data.sessions[0].sessionId;
      await loadEvents();
    }
  } catch (err) {
    sessionSelect.innerHTML = '<option value="">— 加载失败 —</option>';
  }
}

// ─── 加载事件 ──────────────────────────────────
async function loadEvents() {
  const sessionId = sessionSelect.value;
  if (!sessionId) return;

  currentSession = sessionId;
  const filter = filterSelect.value;
  const query = searchInput.value.trim();
  const params = new URLSearchParams({ session: sessionId, limit: '2000' });
  if (filter) params.set('filter', filter);

  try {
    const res = await fetch(`/api/log/events?${params}`);
    const data = await res.json();
    allEvents = data.events || [];

    // 客户端二次搜索
    if (query) {
      allEvents = allEvents.filter(e => matchesSearch(e, query));
    }

    eventCountBadge.textContent = `${allEvents.length} 条`;
    renderTimeline();
  } catch (err) {
    timeline.innerHTML = '<div class="loading-state">❌ 加载失败</div>';
  }
}

// ─── 渲染时间线 ────────────────────────────────
function renderTimeline() {
  if (allEvents.length === 0) {
    timeline.innerHTML = '<div class="empty-state">无匹配事件</div>';
    return;
  }

  // 按 Day 分组
  const groups = {};
  for (const ev of allEvents) {
    const day = ev.day;
    if (!groups[day]) groups[day] = [];
    groups[day].push(ev);
  }

  let html = '';
  const days = Object.keys(groups).sort((a, b) => a - b);
  for (const day of days) {
    html += `<div class="day-group"><div class="day-header">📅 第 ${day} 天</div>`;
    for (const ev of groups[day]) {
      const cat = getActionCat(ev.actionType);
      const sel = currentSelection === ev.id ? ' is-selected' : '';
      const typeLabel = shortType(ev.actionType);
      html += `<div class="log-item type-${cat}${sel}" data-id="${ev.id}" onclick="selectEvent('${ev.id}')">
        <span class="log-item__time">${formatTime(ev.timestamp)}</span>
        <span class="log-item__type">${typeLabel}</span>
        <span class="log-item__desc">${escapeHtml(ev.description)}</span>
      </div>`;
    }
    html += '</div>';
  }

  timeline.innerHTML = html;
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ─── 选中事件 ──────────────────────────────────
function selectEvent(id) {
  currentSelection = id;
  const ev = allEvents.find(e => e.id === id);
  if (!ev) return;

  // 高亮更新
  document.querySelectorAll('.log-item').forEach(el => el.classList.remove('is-selected'));
  const el = document.querySelector(`.log-item[data-id="${id}"]`);
  if (el) el.classList.add('is-selected');

  const before = ev.stateBefore;
  const after = ev.stateAfter;

  detail.innerHTML = `
    <div class="detail-header">${ev.actionType}</div>
    <div class="detail-time">${formatTime(ev.timestamp)} · ${ev.description}</div>

    <div class="detail-section">
      <h3>📊 状态对比</h3>
      <div class="detail-grid">
        <div class="col">
          <h4>▶ Before</h4>
          <div class="stat"><span>金币</span><span>🪙${before.gold}</span></div>
          <div class="stat"><span>HP</span><span>❤️${before.playerHp}</span></div>
          <div class="stat"><span>胜场</span><span>🏆${before.totalWins}</span></div>
          <div class="stat"><span>阶段</span><span>${before.phase}</span></div>
          <div class="stat"><span>剩余事件</span><span>${before.eventsRemaining}</span></div>
          ${before.handCards ? `
          <div class="hand-cards">${before.handCards.map(c => c === '_' ? '<span style="opacity:0.3">_</span>' : `<span>${c}</span>`).join('')}</div>
          ` : ''}
          ${before.warehouseCards && before.warehouseCards.length ? `
          <div style="margin-top:4px;color:var(--text-dim);font-size:11px">📦 ${before.warehouseCards.join(', ') || '(空)'}</div>
          ` : ''}
        </div>
        <div class="col">
          <h4>◀ After</h4>
          <div class="stat"><span>金币</span><span>🪙${after.gold}</span></div>
          <div class="stat"><span>HP</span><span>❤️${after.playerHp}</span></div>
          <div class="stat"><span>胜场</span><span>🏆${after.totalWins}</span></div>
          <div class="stat"><span>阶段</span><span>${after.phase}</span></div>
          <div class="stat"><span>剩余事件</span><span>${after.eventsRemaining}</span></div>
          ${after.handCards ? `
          <div class="hand-cards">${after.handCards.map(c => c === '_' ? '<span style="opacity:0.3">_</span>' : `<span>${c}</span>`).join('')}</div>
          ` : ''}
          ${after.warehouseCards && after.warehouseCards.length ? `
          <div style="margin-top:4px;color:var(--text-dim);font-size:11px">📦 ${after.warehouseCards.join(', ') || '(空)'}</div>
          ` : ''}
        </div>
      </div>
    </div>

    <div class="detail-section">
      <h3>📦 Payload</h3>
      <pre class="detail-payload">${escapeHtml(JSON.stringify(ev.payload, null, 2))}</pre>
    </div>
  `;
}

// ─── 事件绑定 ──────────────────────────────────
sessionSelect.addEventListener('change', loadEvents);
filterSelect.addEventListener('change', loadEvents);
searchInput.addEventListener('input', () => {
  clearTimeout(window._searchTimer);
  window._searchTimer = setTimeout(loadEvents, 300);
});
refreshBtn.addEventListener('click', loadSessions);

// ─── 初始化 ────────────────────────────────────
loadSessions();
</script>
</body>
</html>
```

- [ ] **Step 2: 验证页面可访问**

启动服务端后访问 `http://localhost:3001/debug/log-viewer`
Expected: 页面加载，显示「— 暂无日志 —」

- [ ] **Step 3: Commit**

```bash
git add debug/log-viewer.html
git commit -m "feat(log): add debug log viewer at /debug/log-viewer"
```

---

### Task 6: 服务端 API 请求自动日志

**Files:**
- Modify: `src/server/index.ts`

**说明：** 这个任务是可选的增强。在 Express 中给所有游戏 API 路由组添加中间件，自动记录请求/响应。

- [ ] **Step 1: 添加 API 请求日志中间件**

在 `src/server/index.ts` 中，在路由注册之后、`app.listen` 之前添加：

```typescript
// ─── API 请求日志中间件（服务端自动记录）─────────

import { appendLog } from './log-service.js';

/** 为指定路由组添加请求日志 */
function logApiRequests(routerPath: string): void {
  app.use(routerPath, (req, res, next) => {
    const start = Date.now();
    const originalJson = res.json.bind(res);
    res.json = function (body: unknown) {
      const duration = Date.now() - start;
      const logEntry = {
        id: `srv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
        sessionId: (req.headers['x-log-session'] as string) || 'server',
        day: req.body?.day ?? 0,
        phase: 'api',
        actionType: `server:${req.method.toLowerCase()}:${req.path.replace(/^\/api\//, '')}`,
        description: `${req.method} ${req.path} (${res.statusCode} ${duration}ms)`,
        payload: {
          method: req.method,
          path: req.path,
          statusCode: res.statusCode,
          duration,
          requestBody: req.body,
          responseBody: body,
        },
        stateBefore: {},
        stateAfter: {},
      };
      // 异步写入，不阻塞响应
      setImmediate(() => appendLog(logEntry as any));
      return originalJson(body);
    };
    next();
  });
}

// 为所有 /api/ 路由添加日志
logApiRequests('/api');
```

- [ ] **Step 2: 验证 TypeScript 编译**

Run: `npx tsc --noEmit --pretty`
Expected: 无新增错误

- [ ] **Step 3: Commit**

```bash
git add src/server/index.ts
git commit -m "feat(log): add server-side API request logging middleware"
```
