# 事件池系统实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 实现事件池系统，每次事件展示 3 个混排选项（商店+事件），玩家三选一

**Architecture:** 在现有商店系统基础上新增事件池。服务端纯函数扩展 `shop-generator.ts` 加入事件常量/权重/roll 函数；新增 API 端点 `/api/event/choice` 和 `/api/event/execute`；客户端新增 `eventChoice` 状态替代 `shopOptions`；UI 改造选店面板展示 3 混排选项。

**Tech Stack:** TypeScript strict, Express, Zustand, React

## Global Constraints

- 所有随机操作使用 SeededRandom + deriveSeed 实现复现
- 事件类型定义使用 discriminated union ChoiceSlot
- 纯函数无副作用，零外部依赖
- 满星排除 + 星级对齐规则复用商店现有逻辑
- 所有 API 调用经 useGameAction 防抖

---

## 文件结构

| 文件 | 角色 | 改动类型 |
|------|------|---------|
| `src/types/protocol.ts` | EventType 联合类型、ChoiceSlot、请求/响应类型 | 修改 |
| `src/server/shop-generator.ts` | 事件池常量（EVENT_UNLOCK/EVENT_WEIGHTS/EVENT_DISPLAY）+ rollEvent + generateChoiceSlots + executeEvent | 修改 |
| `src/server/index.ts` | /api/event/choice + /api/event/execute 路由 | 修改 |
| `src/server/shop-generator.test.ts` | 事件池单元测试 | 修改 |
| `src/services/api.ts` | fetchEventChoice + executeEvent | 修改 |
| `src/stores/useAutoChessStore.ts` | eventChoice 状态 + executeEvent action + consumeEvent action | 修改 |
| `src/components/ac-shop/AcShopPanel.tsx` | 选店模式改为 3 混排选项 + 事件结果展示 | 修改 |
| `src/components/ac-shop/AcShopPanel.scss` | 事件卡片样式 | 修改 |
| `src/pages/Game.tsx` | 接入事件流程 | 修改 |

---

### Task 1: 类型定义

**Files:**
- Modify: `src/types/protocol.ts:1-134` (追加在文件末尾)

**Interfaces:**
- Consumes: 现有 `AcCard`、`AcSuit`、`AcNumber`、`AcRank`、`OwnedCardInfo`
- Produces: `EventType`、`ChoiceSlot`、`EventChoiceResponse`、`EventExecuteRequest`、`EventExecuteResponse`

- [ ] **Step 1: 在 protocol.ts 末尾追加事件类型定义**

```typescript
// ─── 事件池系统 ────────────────────────────────────

/** 事件类型 ID */
export type EventType =
  | 'suit-heart' | 'suit-diamond' | 'suit-spade' | 'suit-club'
  | 'number-small' | 'number-medium' | 'number-large'
  | 'gold-gift' | 'hp-gift' | 'star-infusion'
  | 'silver-gift' | 'gold-gift-rank' | 'rainbow-gift';

/** 选择槽位 — 可以是商店或事件 */
export type ChoiceSlot =
  | { kind: 'shop'; shopType: ShopType }
  | { kind: 'event'; eventType: EventType };

/** 事件选择请求 */
export interface EventChoiceRequest {
  day: number;
  eventIndex: number;
  gameSeed?: number;
}

/** 事件选择响应 — 3 槽位 */
export interface EventChoiceResponse {
  day: number;
  slots: [ChoiceSlot, ChoiceSlot, ChoiceSlot];
  eventIndex: number;
}

/** 事件执行请求 */
export interface EventExecuteRequest {
  eventType: EventType;
  day: number;
  ownedCards: OwnedCardInfo[];
  gameSeed?: number;
}

/** 事件执行响应 */
export interface EventExecuteResponse {
  /** 卡牌事件 → 生成的卡牌 */
  card?: AcCard;
  /** 金币事件 → 获得金额 */
  goldAmount?: number;
  /** HP 事件 → 恢复量 */
  hpAmount?: number;
  /** 升星事件 → 被升星牌的 id 和新 rank */
  infusedCardId?: string;
  infusedNewRank?: AcRank;
  /** 展示消息 */
  message: string;
}
```

- [ ] **Step 2: 验证类型编译**

Run: `npx tsc --noEmit src/types/protocol.ts`
Expected: 编译通过无错误

- [ ] **Step 3: Commit**

```bash
git add src/types/protocol.ts
git commit -m "feat(types): add EventType, ChoiceSlot, event API types"
```

---

### Task 2: 服务端事件池纯函数

**Files:**
- Modify: `src/server/shop-generator.ts` (追加事件池常量、roll 函数、choice 生成函数、execute 函数)

**Interfaces:**
- Consumes: `EventType`、`ChoiceSlot`、`EventChoiceResponse`、`EventExecuteRequest`、`EventExecuteResponse` (from protocol.ts), `SeededRandom`、`deriveSeed`、`CONTEXT_CODES` (from rng.ts), `generateCardForType` (in same file)
- Produces: `EVENT_UNLOCK`、`EVENT_WEIGHTS`、`EVENT_DISPLAY`、`getUnlockedEvents()`、`rollEvent()`、`generateChoiceSlots()`、`executeEvent()`

- [ ] **Step 0: 在 shop-generator.ts 的 import 行追加事件类型**

```typescript
// 在现有 import 中追加：
import type { ..., EventType, EventExecuteResponse, ChoiceSlot } from '../types/protocol.js';
```

- [ ] **Step 1: 在 shop-generator.ts 的 SHOP_TYPE_HASH 之后追加事件池常量**

```typescript
// ─── 事件池系统 ────────────────────────────────────

/** 事件类型解锁天数 */
export const EVENT_UNLOCK: Record<EventType, number> = {
  'suit-heart': 1, 'suit-diamond': 1, 'suit-spade': 1, 'suit-club': 1,
  'number-small': 1, 'number-medium': 1, 'number-large': 1,
  'gold-gift': 1, 'silver-gift': 2, 'star-infusion': 2,
  'hp-gift': 4, 'gold-gift-rank': 5, 'rainbow-gift': 8,
};

/** 事件类型权重（常见→极稀） */
export const EVENT_WEIGHTS: Record<EventType, number> = {
  'suit-heart': 20, 'suit-diamond': 20, 'suit-spade': 20, 'suit-club': 20,
  'number-small': 20, 'number-medium': 20, 'number-large': 15,
  'gold-gift': 15, 'silver-gift': 15, 'star-infusion': 8,
  'hp-gift': 8, 'gold-gift-rank': 8, 'rainbow-gift': 4,
};

/** 事件类型哈希值（用于种子派生） */
const EVENT_TYPE_HASH: Record<EventType, number> = {
  'suit-heart': 101, 'suit-diamond': 103, 'suit-spade': 107, 'suit-club': 109,
  'number-small': 113, 'number-medium': 127, 'number-large': 131,
  'gold-gift': 137, 'silver-gift': 139, 'star-infusion': 149,
  'hp-gift': 151, 'gold-gift-rank': 157, 'rainbow-gift': 163,
};

export const EVENT_DISPLAY: Record<EventType, { icon: string; name: string; desc: string }> = {
  'suit-heart':    { icon: '♥️', name: '红桃赠礼', desc: '随机获得一张 ♥ 牌' },
  'suit-diamond':  { icon: '♦️', name: '方块赠礼', desc: '随机获得一张 ♦ 牌' },
  'suit-spade':    { icon: '♠️', name: '黑桃赠礼', desc: '随机获得一张 ♠ 牌' },
  'suit-club':     { icon: '♣️', name: '梅花赠礼', desc: '随机获得一张 ♣ 牌' },
  'number-small':  { icon: '2️⃣', name: '小牌赠礼', desc: '随机获得一张 2-6 牌' },
  'number-medium': { icon: '6️⃣', name: '中牌赠礼', desc: '随机获得一张 6-10 牌' },
  'number-large':  { icon: '🔟', name: '大牌赠礼', desc: '随机获得一张 10-A 牌' },
  'gold-gift':     { icon: '🪙', name: '金币馈赠', desc: '获得额外金币' },
  'silver-gift':   { icon: '⚪', name: '白银赠礼', desc: '随机获得一张 ★★ 牌' },
  'star-infusion': { icon: '⭐', name: '星级灌注', desc: '手牌随机升 1 星' },
  'hp-gift':       { icon: '💎', name: '筹码馈赠', desc: '恢复 5 HP' },
  'gold-gift-rank': { icon: '🟡', name: '黄金赠礼', desc: '随机获得一张 ★★★ 牌' },
  'rainbow-gift':  { icon: '🌈', name: '彩虹赠礼', desc: '随机获得一张 ★★★★ 牌' },
};
```

- [ ] **Step 2: 在 shop-generator.ts 中追加 getUnlockedEvents 和 rollEvent 函数**

```typescript
/** 获取当前天数已解锁的事件类型列表 */
export function getUnlockedEvents(day: number): EventType[] {
  return (Object.entries(EVENT_UNLOCK) as [EventType, number][])
    .filter(([, unlockDay]) => day >= unlockDay)
    .map(([type]) => type);
}

/** 从事件池中按权重 roll 一个事件 */
export function rollEvent(day: number, rng: SeededRandom): EventType {
  const unlocked = getUnlockedEvents(day);
  const totalWeight = unlocked.reduce((sum, t) => sum + EVENT_WEIGHTS[t], 0);
  let roll = rng.next() * totalWeight;
  for (const eventType of unlocked) {
    roll -= EVENT_WEIGHTS[eventType];
    if (roll <= 0) return eventType;
  }
  return unlocked[unlocked.length - 1];
}
```

- [ ] **Step 3: 追加 generateChoiceSlots 函数**

```typescript
/** 从已解锁店型中选一个（排除指定店型） */
function pickOneShop(unlocked: ShopType[], exclude: ShopType | null, rng: SeededRandom): ShopType {
  const pool = exclude ? unlocked.filter(s => s !== exclude) : unlocked;
  return pool[rng.nextInt(0, pool.length - 1)];
}

/** 从已解锁事件中选一个（排除指定事件类型） */
function pickOneEvent(day: number, exclude: EventType | null, rng: SeededRandom): EventType {
  const unlocked = getUnlockedEvents(day);
  const pool = exclude ? unlocked.filter(e => e !== exclude) : unlocked;
  const totalWeight = pool.reduce((sum, t) => sum + EVENT_WEIGHTS[t], 0);
  let roll = rng.next() * totalWeight;
  for (const eventType of pool) {
    roll -= EVENT_WEIGHTS[eventType];
    if (roll <= 0) return eventType;
  }
  return pool[pool.length - 1];
}

/**
 * 生成今日事件选择的 3 个槽位
 * 第 1 位：必定商店
 * 第 3 位：必定事件
 * 第 2 位：50% 商店 / 50% 事件
 */
export function generateChoiceSlots(
  day: number,
  eventIndex: number,
  gameSeed?: number,
): [ChoiceSlot, ChoiceSlot, ChoiceSlot] {
  const seed = gameSeed !== undefined
    ? deriveSeed(gameSeed, CONTEXT_CODES.SHOP_OPTIONS, day, eventIndex)
    : day * 7919 + eventIndex * 13 + 200000; // +200k 避免与 shop-options 种子冲突
  const rng = new SeededRandom(seed);

  const unlockedShops = getUnlockedShops(day);

  // 第 1 位：商店
  const shop1 = pickOneShop(unlockedShops, null, rng);
  const slot1: ChoiceSlot = { kind: 'shop', shopType: shop1 };

  // 第 3 位：事件
  const event3 = rollEvent(day, rng);
  const slot3: ChoiceSlot = { kind: 'event', eventType: event3 };

  // 第 2 位：50% 商店 / 50% 事件
  const isShop = rng.next() < 0.5;
  const slot2: ChoiceSlot = isShop
    ? { kind: 'shop', shopType: pickOneShop(unlockedShops, shop1, rng) }
    : { kind: 'event', eventType: pickOneEvent(day, event3, rng) };

  return [slot1, slot2, slot3];
}
```

- [ ] **Step 4: 追加 executeEvent 函数**

```typescript
/**
 * 执行事件并返回结果
 *
 * 花色/数值/星级赠礼 → 生成卡牌
 * 金币馈赠 → 获得金币
 * 筹码馈赠 → 恢复 HP
 * 星级灌注 → 手牌随机升星
 */
export function executeEvent(
  eventType: EventType,
  day: number,
  ownedCards: OwnedCardInfo[],
  rng: SeededRandom,
): EventExecuteResponse {
  switch (eventType) {
    case 'suit-heart':
    case 'suit-diamond':
    case 'suit-spade':
    case 'suit-club': {
      const suitMap: Record<string, AcSuit> = {
        'suit-heart': AcSuit.HEART, 'suit-diamond': AcSuit.DIAMOND,
        'suit-spade': AcSuit.SPADE, 'suit-club': AcSuit.CLUB,
      };
      const suit = suitMap[eventType];
      const rule: ShopTypeRule = { suitFilter: s => s === suit, enableAlignment: true };
      const card = generateEventCard(rule, day, ownedCards, rng);
      return { card, message: `获得 ${suitToIcon(suit)} ${card.number}` };
    }

    case 'number-small': {
      const rule: ShopTypeRule = { numberRange: { min: 2 as AcNumber, max: 6 as AcNumber }, enableAlignment: true };
      const card = generateEventCard(rule, day, ownedCards, rng);
      return { card, message: `获得 ${card.number} 点牌` };
    }
    case 'number-medium': {
      const rule: ShopTypeRule = { numberRange: { min: 6 as AcNumber, max: 10 as AcNumber }, enableAlignment: true };
      const card = generateEventCard(rule, day, ownedCards, rng);
      return { card, message: `获得 ${card.number} 点牌` };
    }
    case 'number-large': {
      const rule: ShopTypeRule = { numberRange: { min: 10 as AcNumber, max: 14 as AcNumber }, enableAlignment: true };
      const card = generateEventCard(rule, day, ownedCards, rng);
      return { card, message: `获得 ${card.number} 点牌` };
    }

    case 'silver-gift': {
      const rule: ShopTypeRule = { fixedRank: AcRank.SILVER, enableAlignment: false };
      const card = generateEventCard(rule, day, ownedCards, rng);
      return { card, message: `获得 ★★ 牌` };
    }
    case 'gold-gift-rank': {
      const rule: ShopTypeRule = { fixedRank: AcRank.GOLD, enableAlignment: false };
      const card = generateEventCard(rule, day, ownedCards, rng);
      return { card, message: `获得 ★★★ 牌` };
    }
    case 'rainbow-gift': {
      const rule: ShopTypeRule = { fixedRank: AcRank.RAINBOW, enableAlignment: false };
      const card = generateEventCard(rule, day, ownedCards, rng);
      return { card, message: `获得 ★★★★ 牌` };
    }

    case 'gold-gift': {
      const amount = day <= 3 ? 3 : day <= 7 ? 6 : 9;
      return { goldAmount: amount, message: `获得 ${amount} 金币` };
    }

    case 'hp-gift':
      return { hpAmount: 5, message: '恢复 5 HP' };

    case 'star-infusion': {
      // 由调用方执行升星（服务端无法访问手牌）
      return { message: '手牌随机升 1 星' };
    }
  }
}

/** 花色转图标 */
function suitToIcon(suit: AcSuit): string {
  switch (suit) {
    case AcSuit.HEART: return '♥';
    case AcSuit.DIAMOND: return '♦';
    case AcSuit.SPADE: return '♠';
    case AcSuit.CLUB: return '♣';
  }
}

/**
 * 为事件生成一张随机牌
 * 使用 generateCardForType 的底层逻辑，传入选定的 ShopTypeRule 和 ownedCards
 */
function generateEventCard(
  rule: ShopTypeRule,
  day: number,
  ownedCards: OwnedCardInfo[],
  rng: SeededRandom,
): AcCard {
  const usedKeys = new Set<string>();
  const excludedTypes = new Set<string>();
  const rankAlignMap = new Map<string, AcRank>();

  // 满星排除 + 星级对齐同 generateShopByType 逻辑
  for (const c of ownedCards) {
    const key = `${c.suit}-${c.number}`;
    if (c.rank >= AcRank.RAINBOW) {
      excludedTypes.add(key);
    } else if (rule.enableAlignment !== false) {
      const current = rankAlignMap.get(key) ?? AcRank.IRON;
      if (c.rank > current) rankAlignMap.set(key, c.rank);
    }
  }

  let card = generateCardForType(rng, day, usedKeys, rule, excludedTypes);

  // 星级对齐
  if (rule.enableAlignment !== false) {
    const alignKey = `${card.suit}-${card.number}`;
    const playerRank = rankAlignMap.get(alignKey);
    if (playerRank && playerRank > card.rank) {
      card = { ...card, rank: playerRank, id: card.id.replace(/-[^-]+$/, '-aligned') };
    }
  }

  return card;
}
```

- [ ] **Step 5: 验证函数签名正确性**

Run: `npx tsc --noEmit src/server/shop-generator.ts`
Expected: 编译通过无错误

- [ ] **Step 6: Commit**

```bash
git add src/server/shop-generator.ts
git commit -m "feat(server): add event pool constants, rollEvent, generateChoiceSlots, executeEvent"
```

---

### Task 3: 服务端 API 路由

**Files:**
- Modify: `src/server/index.ts`

**Interfaces:**
- Consumes: `generateChoiceSlots()`、`executeEvent()`、`rollEvent()` (from shop-generator.ts)
- Produces: `POST /api/event/choice`、`POST /api/event/execute`

- [ ] **Step 1: 在 server/index.ts 文件头追加 import**

```typescript
import type { EventType, EventChoiceRequest, EventChoiceResponse, EventExecuteRequest, EventExecuteResponse, ChoiceSlot } from '../types/protocol.js';
import { generateChoiceSlots, executeEvent } from './shop-generator.js';
import { SeededRandom, deriveSeed, CONTEXT_CODES } from './rng.js';
```

（注意：SeededRandom/deriveSeed/CONTEXT_CODES 在 rng.ts 中导出，检查后只追加缺失项）

- [ ] **Step 2: 在 /api/shop/generate 路由之后追加事件路由**

```typescript
// ─── 事件池系统 API ──────────────────────────────────

/** 获取事件选择（3 个混合槽位） */
app.post('/api/event/choice', (req, res) => {
  try {
    const { day, eventIndex, gameSeed } = req.body as EventChoiceRequest;
    if (typeof day !== 'number' || day < 1) {
      res.status(400).json({ error: '天数必须 >= 1' });
      return;
    }
    if (typeof eventIndex !== 'number' || eventIndex < 0 || eventIndex > 1) {
      res.status(400).json({ error: 'eventIndex 必须为 0 或 1' });
      return;
    }

    const slots = generateChoiceSlots(day, eventIndex, gameSeed);
    const response: EventChoiceResponse = { day, slots, eventIndex };
    res.json(response);
  } catch (e: unknown) {
    res.status(500).json({ error: e instanceof Error ? e.message : String(e) });
  }
});

/** 执行事件 */
app.post('/api/event/execute', (req, res) => {
  try {
    const { eventType, day, ownedCards, gameSeed } = req.body as EventExecuteRequest;
    if (!eventType) {
      res.status(400).json({ error: '缺少 eventType' });
      return;
    }
    if (typeof day !== 'number' || day < 1) {
      res.status(400).json({ error: '天数必须 >= 1' });
      return;
    }

    const seed = gameSeed !== undefined
      ? deriveSeed(gameSeed, CONTEXT_CODES.SHOP_OPTIONS, day, eventType as string)
      : Date.now();
    const rng = new SeededRandom(seed);
    const result = executeEvent(eventType, day, ownedCards ?? [], rng);
    res.json(result);
  } catch (e: unknown) {
    res.status(500).json({ error: e instanceof Error ? e.message : String(e) });
  }
});
```

- [ ] **Step 3: 验证路由编译**

Run: `npx tsc --noEmit src/server/index.ts`
Expected: 编译通过

- [ ] **Step 4: Commit**

```bash
git add src/server/index.ts
git commit -m "feat(server): add /api/event/choice and /api/event/execute endpoints"
```

---

### Task 4: 客户端 API 封装

**Files:**
- Modify: `src/services/api.ts`

**Interfaces:**
- Consumes: `EventChoiceResponse`、`EventExecuteRequest`、`EventExecuteResponse`
- Produces: `fetchEventChoice()`、`executeEvent()`

- [ ] **Step 1: 在 api.ts import 行追加事件类型**

```typescript
import type { ..., EventChoiceResponse, EventExecuteRequest, EventExecuteResponse } from '../types/protocol.js';
```

- [ ] **Step 2: 在 recolorCard/repointCard 之后追加事件 API**

```typescript
// ─── 事件池系统 API ──────────────────────────────────

/** 获取事件选择（3 个混合槽位） */
export function fetchEventChoice(day: number, eventIndex: number, gameSeed?: number): Promise<EventChoiceResponse> {
  return request<EventChoiceResponse>('/api/event/choice', {
    method: 'POST',
    body: JSON.stringify({ day, eventIndex, ...(gameSeed !== undefined && { gameSeed }) }),
  });
}

/** 执行事件 */
export function fetchExecuteEvent(data: EventExecuteRequest): Promise<EventExecuteResponse> {
  return request<EventExecuteResponse>('/api/event/execute', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}
```

- [ ] **Step 3: Commit**

```bash
git add src/services/api.ts
git commit -m "feat(api): add fetchEventChoice and fetchExecuteEvent"
```

---

### Task 5: Zustand Store 状态扩展

**Files:**
- Modify: `src/stores/useAutoChessStore.ts`

**Interfaces:**
- Consumes: `EventChoiceResponse`、`EventExecuteResponse`、`EventType`、`ChoiceSlot`
- Produces: `eventChoice` state, `setEventChoice()`, `consumeEvent()`, `executeEventAction()`

- [ ] **Step 1: 在 store 的 import 行追加事件类型**

```typescript
import type { ..., EventChoiceResponse, ChoiceSlot, EventType } from '../types/index.js';
```

- [ ] **Step 2: 在 AutoChessState 接口中追加字段**

在 `shopOptions: [ShopType, ShopType] | null;` 之后追加：
```typescript
  /** 事件选择（3 个混合槽位） */
  eventChoice: EventChoiceResponse | null;
```

- [ ] **Step 3: 在 initialState 中追加默认值**

```typescript
  eventChoice: null as EventChoiceResponse | null,
```

- [ ] **Step 4: 追加 setEventChoice 和 setPlayerHp action（在 setShopOptions 旁边）**

在 `setShopOptions` action 附近追加：
```typescript
  setEventChoice: (choice) => set({ eventChoice: choice }),
  setPlayerHp: (hp) => set({ playerHp: hp }),
```

- [ ] **Step 5: 修改 consumeEvent（替换 leaveShop 中的事件消耗逻辑）**

将 `leaveShop` 修改为 `consumeEvent`（或保留 leaveShop 并新增 consumeEvent）：

在 `leaveShop` 之后追加：
```typescript
  /**
   * 消费一次事件次数（选事件或离开商店后调用）
   * 与 leaveShop 的区别：不重置 shopType/shopItems
   */
  consumeEvent: () => {
    const { eventsRemaining } = get();
    const next = eventsRemaining - 1;
    if (next > 0) {
      set({
        phase: 'shop-choice' as AutoChessState['phase'],
        eventChoice: null,
        eventsRemaining: next,
        hasRefreshedToday: false,
      });
    } else {
      set({
        phase: 'preparation' as AutoChessState['phase'],
        eventsRemaining: 0,
        eventChoice: null,
      });
    }
  },
```

- [ ] **Step 6: 修改 advanceDay 重置 eventChoice**

在 `advanceDay` 中找到重置 `shopOptions: null` 的位置，追加 `eventChoice: null`：
```typescript
      eventChoice: null,
```

- [ ] **Step 7: 验证 store 编译**

Run: `npx tsc --noEmit src/stores/useAutoChessStore.ts`
Expected: 编译通过

- [ ] **Step 8: Commit**

```bash
git add src/stores/useAutoChessStore.ts
git commit -m "feat(store): add eventChoice state, consumeEvent action"
```

---

### Task 6: UI — 选事件面板

**Files:**
- Modify: `src/components/ac-shop/AcShopPanel.tsx`
- Modify: `src/components/ac-shop/AcShopPanel.scss`

**Interfaces:**
- Consumes: `EventChoiceResponse`、`ChoiceSlot`、`EventType`
- Produces: 改造后的 shop-choice 渲染改为 3 混排选项

- [ ] **Step 1: 在 import 中追加事件类型**

```typescript
import type { ..., EventChoiceResponse, ChoiceSlot, EventType } from '../../types/protocol.js';
```

- [ ] **Step 2: 定义 EVENT_DISPLAY 常量（手牌 SHOP_DISPLAY 模式）**

在 `SHOP_DISPLAY` 之后追加：
```typescript
const EVENT_DISPLAY: Record<EventType, { icon: string; name: string; desc: string }> = {
  'suit-heart':    { icon: '♥️', name: '红桃赠礼', desc: '随机获得一张 ♥ 牌' },
  'suit-diamond':  { icon: '♦️', name: '方块赠礼', desc: '随机获得一张 ♦ 牌' },
  'suit-spade':    { icon: '♠️', name: '黑桃赠礼', desc: '随机获得一张 ♠ 牌' },
  'suit-club':     { icon: '♣️', name: '梅花赠礼', desc: '随机获得一张 ♣ 牌' },
  'number-small':  { icon: '2️⃣', name: '小牌赠礼', desc: '随机获得一张 2-6 牌' },
  'number-medium': { icon: '6️⃣', name: '中牌赠礼', desc: '随机获得一张 6-10 牌' },
  'number-large':  { icon: '🔟', name: '大牌赠礼', desc: '随机获得一张 10-A 牌' },
  'gold-gift':     { icon: '🪙', name: '金币馈赠', desc: '获得额外金币' },
  'silver-gift':   { icon: '⚪', name: '白银赠礼', desc: '随机获得一张 ★★ 牌' },
  'star-infusion': { icon: '⭐', name: '星级灌注', desc: '手牌随机升 1 星' },
  'hp-gift':       { icon: '💎', name: '筹码馈赠', desc: '恢复 5 HP' },
  'gold-gift-rank': { icon: '🟡', name: '黄金赠礼', desc: '随机获得一张 ★★★ 牌' },
  'rainbow-gift':  { icon: '🌈', name: '彩虹赠礼', desc: '随机获得一张 ★★★★ 牌' },
};
```

- [ ] **Step 3: 在 Props 中追加 eventChoice**

```typescript
  /** 事件选择数据（3 混排选项模式） */
  eventChoice?: EventChoiceResponse | null;
```

- [ ] **Step 4: 改造选店模式渲染（在现有 !shopType && (shopOptions || eventChoice) 分支中增加 3 混排逻辑）**

找到 `// ── 选店模式（翻牌动画）` 附近的判断逻辑，改为：

```typescript
  // ── 选店/选事件模式（3 个混排选项）───────────────
  if (!shopType && (shopOptions || eventChoice)) {
    // 如果 eventChoice 存在 → 展示 3 混排；否则回退展示 2 商店（向后兼容）
    const slots: (ChoiceSlot | ShopType)[] = eventChoice
      ? eventChoice.slots
      : shopOptions!;

    return (
      <div className="ac-section ac-shop ac-shop--choose">
        <div className="ac-shop__title-row">
          <strong className="ac-shop__title-text">
            {eventsRemaining === 2 ? '🌅 上午选择' : '🌇 下午选择'}
            {eventsRemaining !== undefined && (
              <span className="ac-shop__event-count">（{eventsRemaining}/2）</span>
            )}
          </strong>
        </div>
        <div className={`ac-shop__options ${eventChoice ? 'ac-shop__options--triple' : ''}`}>
          {slots.map((slot, i) => {
            // 3 混排模式
            if (eventChoice && (slot as ChoiceSlot).kind) {
              const cs = slot as ChoiceSlot;
              const isShop = cs.kind === 'shop';
              const isSelected = selectedShop === `slot-${i}`;
              const shopInfo = isShop
                ? SHOP_DISPLAY[cs.shopType] || { icon: '🃏', name: cs.shopType, desc: '' }
                : null;
              const eventInfo = !isShop
                ? EVENT_DISPLAY[cs.eventType] || { icon: '🎲', name: cs.eventType, desc: '' }
                : null;

              return (
                <button
                  key={`slot-${i}`}
                  className={`ac-shop__option-card${isSelected ? ' is-confirmed' : ''} ${isShop ? 'ac-shop__option-card--shop' : 'ac-shop__option-card--event'}`}
                  onClick={() => {
                    if (selectedShop) return;
                    setSelectedShop(`slot-${i}`);
                    setTimeout(() => {
                      if (isShop) {
                        onSelectShop?.(cs.shopType);
                      } else {
                        onSelectEvent?.(cs.eventType);
                      }
                    }, 300);
                  }}
                >
                  <div className="ac-shop__option-content">
                    <span className="ac-shop__option-icon">{isShop ? shopInfo!.icon : eventInfo!.icon}</span>
                    <span className="ac-shop__option-name">{isShop ? shopInfo!.name : eventInfo!.name}</span>
                    <span className="ac-shop__option-desc">{isShop ? shopInfo!.desc : eventInfo!.desc}</span>
                    <span className="ac-shop__option-badge">
                      {i === 0 ? '🛒' : i === 2 ? '🎲' : cs.kind === 'shop' ? '🛒' : '🎲'}
                    </span>
                  </div>
                </button>
              );
            }

            // 回退：2 商店模式（旧版）
            const type = slot as ShopType;
            const info = SHOP_DISPLAY[type] || { icon: '🃏', name: type, desc: '' };
            const isSelected = selectedShop === type;
            return (
              <button
                key={type}
                className={`ac-shop__option-card${isSelected ? ' is-confirmed' : ''}`}
                onClick={() => {
                  if (selectedShop) return;
                  setSelectedShop(type);
                  setTimeout(() => onSelectShop?.(type), 300);
                }}
              >
                <div className="ac-shop__option-content">
                  <span className="ac-shop__option-icon">{info.icon}</span>
                  <span className="ac-shop__option-name">{info.name}</span>
                  <span className="ac-shop__option-desc">{info.desc}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }
```

- [ ] **Step 5: 在 Props 接口中追加 onSelectEvent**

```typescript
  /** 选择事件 */
  onSelectEvent?: (eventType: EventType) => void;
```

- [ ] **Step 6: 在 AcShopPanel.scss 中追加样式**

```scss
/* 三选项布局 */
.ac-shop__options--triple {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--gap-md);
}

/* 事件卡样式 */
.ac-shop__option-card--event {
  border-color: rgba(100, 200, 255, 0.3);
  background: linear-gradient(135deg, rgba(100, 200, 255, 0.08), rgba(150, 100, 255, 0.08));

  &:hover {
    border-color: rgba(100, 200, 255, 0.6);
    box-shadow: 0 0 20px rgba(100, 200, 255, 0.2);
  }
}

/* 商店卡样式（微调以区别于事件） */
.ac-shop__option-card--shop {
  border-color: rgba(255, 200, 100, 0.3);
  background: linear-gradient(135deg, rgba(255, 200, 100, 0.08), rgba(255, 150, 100, 0.08));

  &:hover {
    border-color: rgba(255, 200, 100, 0.6);
    box-shadow: 0 0 20px rgba(255, 200, 100, 0.2);
  }
}

/* 槽位标签 */
.ac-shop__option-badge {
  position: absolute;
  top: 6px;
  right: 6px;
  font-size: 12px;
  opacity: 0.6;
}
```

- [ ] **Step 7: Commit**

```bash
git add src/components/ac-shop/AcShopPanel.tsx src/components/ac-shop/AcShopPanel.scss
git commit -m "feat(ui): add event choice display with 3 mixed slots"
```

---

### Task 7: Game.tsx 接入事件流程

**Files:**
- Modify: `src/pages/Game.tsx`

**Interfaces:**
- Consumes: `fetchEventChoice`、`fetchExecuteEvent`、`consumeEvent`、`setEventChoice`、`EventType`
- Produces: 完整的事件选择→执行→过渡流程

- [ ] **Step 1: 在 import 中追加事件相关**

```typescript
import type { EventType } from '../types/protocol.js';
import { fetchEventChoice, fetchExecuteEvent } from '../services/api.js';
```

- [ ] **Step 2: 新增 handleFetchEventChoice 回调（替代 handleFetchShopOptions 的调用方）**

在 `handleFetchShopOptions` 附近新增：
```typescript
  /** 获取事件选择（3 个混合槽位） */
  const handleFetchEventChoice = useCallback(async (day: number, eventIndex: number) => {
    const { gameSeed, setError } = getState();
    setError(null);
    try {
      const data = await fetchEventChoice(day, eventIndex, gameSeed);
      getState().setEventChoice(data);
    } catch (e) {
      const msg = e instanceof Error ? e.message : '获取事件选择失败';
      setError(msg);
      gameLogger.log('event:choice-error', msg, { day, eventIndex });
    }
  }, []);
```

- [ ] **Step 3: 新增 handleSelectEvent 回调**

在 `handleSelectShop` 附近新增：
```typescript
  /** 选择一个事件 */
  const handleSelectEvent = useCallback(async (eventType: EventType) => {
    const s = getState();
    const ownedCards = getOwnedCards();

    try {
      const result = await fetchExecuteEvent({
        eventType,
        day: s.currentDay,
        ownedCards,
        gameSeed: s.gameSeed,
      });

      // 应用事件结果
      if (result.card) {
        // 给牌类事件：将牌加入手牌/仓库
        const { handCards, warehouseCards } = s;
        const emptyHandIdx = handCards.findIndex(c => c === null);
        if (emptyHandIdx !== -1) {
          const newHand = [...handCards];
          newHand[emptyHandIdx] = result.card;
          s.setHandCards(newHand);
        } else if (warehouseCards.length < 5) {
          // 使用内部状态更新仓库
          useAutoChessStore.setState({ warehouseCards: [...warehouseCards, result.card] });
        } else {
          s.setError('没有空位放置卡牌');
          return;
        }
      }

      if (result.goldAmount) {
        s.setGold(s.gold + result.goldAmount);
      }

      if (result.hpAmount) {
        s.setPlayerHp(Math.min(300, s.playerHp + result.hpAmount));
      }

      if (result.infusedCardId && result.infusedNewRank) {
        // 星级灌注：在手牌中随机选一张可升级的牌
        const { handCards } = getState();
        const upgradable = handCards
          .map((c, i) => ({ card: c, idx: i }))
          .filter((e): e is { card: NonNullable<typeof e.card>; idx: number } =>
            e.card !== null && e.card.rank < AcRank.RAINBOW
          );
        if (upgradable.length > 0) {
          const pick = upgradable[Math.floor(Math.random() * upgradable.length)];
          const newHand = [...handCards];
          newHand[pick.idx] = {
            ...pick.card,
            rank: pick.card.rank + 1 as AcRank,
            id: `${pick.card.id}-infused`,
          };
          s.setHandCards(newHand);
          result.message = `${pick.card.number} 升星！`;
        }
      }

      // Toast 提示
      s.setToast(`✨ ${result.message}`);

      // 消耗事件次数
      s.consumeEvent();

      // 若还有剩余事件 → 自动获取下一轮选择
      const afterState = getState();
      if (afterState.phase === 'shop-choice') {
        const nextEventIndex = 2 - afterState.eventsRemaining;
        handleFetchEventChoice(afterState.currentDay, nextEventIndex);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : '执行事件失败';
      s.setError(msg);
      gameLogger.log('event:execute-error', msg, { eventType });
    }
  }, [handleFetchEventChoice]);
```

- [ ] **Step 4: 在 advanceDay 和 leaveShop 调用位置替换 shop-options 为 event-choice**

在 advanceDay 之后的初始加载逻辑中，将 `handleFetchShopOptions` 替换为 `handleFetchEventChoice`：

找到 `handleLeaveShop` 中的：
```typescript
const nextEventIndex = 2 - nextEventsRemaining;
handleFetchShopOptions(s.currentDay, nextEventIndex);
```
改为：
```typescript
const nextEventIndex = 2 - nextEventsRemaining;
handleFetchEventChoice(s.currentDay, nextEventIndex);
```

- [ ] **Step 5: 在 AcShopPanel 传入新增的 props**

在 Game.tsx 中找到 AcShopPanel 在 shop-choice 阶段的渲染位置，追加 eventChoice 和 onSelectEvent：

当前：
```tsx
<AcShopPanel
  items={[]}
  gold={store.gold}
  shopType={null}
  shopOptions={store.shopOptions}
  ...
  onSelectShop={handleSelectShop}
  ...
/>
```

改为：
```tsx
<AcShopPanel
  items={[]}
  gold={store.gold}
  shopType={null}
  shopOptions={store.shopOptions}
  eventChoice={store.eventChoice}
  ...
  onSelectShop={handleSelectShop}
  onSelectEvent={handleSelectEvent}
  ...
/>
```

- [ ] **Step 6: 验证编译**

Run: `npx tsc --noEmit src/pages/Game.tsx`
Expected: 编译通过

- [ ] **Step 7: Commit**

```bash
git add src/pages/Game.tsx
git commit -m "feat(game): integrate event choice and execution flow"
```

---

### Task 8: 服务端事件池测试

**Files:**
- Modify: `src/server/shop-generator.test.ts`

- [ ] **Step 1: 追加事件池测试**

```typescript
// ─── 事件池系统测试 ──────────────────────────────────

import type { EventType, ChoiceSlot } from '../types/protocol.js';
import {
  getUnlockedEvents, EVENT_UNLOCK, EVENT_WEIGHTS,
  generateChoiceSlots, executeEvent,
} from './shop-generator.js';
import { SeededRandom } from './rng.js';

// ── 解锁天数测试 ──

describe('Event Pool - Unlock', () => {
  test('Day 1 has 8 event types unlocked', () => {
    const events = getUnlockedEvents(1);
    // suit-heart, suit-diamond, suit-spade, suit-club,
    // number-small, number-medium, number-large, gold-gift = 8
    expect(events.length).toBe(8);
    expect(events).toContain('suit-heart');
    expect(events).toContain('gold-gift');
    expect(events).not.toContain('silver-gift');
    expect(events).not.toContain('hp-gift');
  });

  test('Day 2 unlocks silver-gift and star-infusion (10 total)', () => {
    const events = getUnlockedEvents(2);
    expect(events.length).toBe(10);
    expect(events).toContain('silver-gift');
    expect(events).toContain('star-infusion');
  });

  test('Day 4 unlocks hp-gift (11 total)', () => {
    const events = getUnlockedEvents(4);
    expect(events).toContain('hp-gift');
    expect(events.length).toBe(11);
  });

  test('Day 5 unlocks gold-gift-rank (12 total)', () => {
    const events = getUnlockedEvents(5);
    expect(events).toContain('gold-gift-rank');
    expect(events.length).toBe(12);
  });

  test('Day 8 unlocks rainbow-gift (13 total)', () => {
    const events = getUnlockedEvents(8);
    expect(events).toContain('rainbow-gift');
    expect(events.length).toBe(13);
  });
});

// ── 权重测试 ──

describe('Event Pool - Weights', () => {
  test('rollEvent returns only unlocked event types', () => {
    const rng = new SeededRandom(42);
    for (let i = 0; i < 50; i++) {
      const event = rollEvent(1, rng);
      expect(getUnlockedEvents(1)).toContain(event);
    }
  });

  test('rollEvent on Day 8 can return rainbow-gift', () => {
    const rng = new SeededRandom(42);
    const results = new Set<EventType>();
    for (let i = 0; i < 100; i++) {
      results.add(rollEvent(8, rng));
    }
    expect(results.has('rainbow-gift')).toBe(true);
  });
});

// ── 3 选项生成测试 ──

describe('Event Pool - Choice Slots', () => {
  test('generateChoiceSlots returns 3 slots', () => {
    const slots = generateChoiceSlots(1, 0, 12345);
    expect(slots.length).toBe(3);
  });

  test('Slot 1 is always a shop', () => {
    const slots = generateChoiceSlots(1, 0, 12345);
    expect(slots[0].kind).toBe('shop');
  });

  test('Slot 3 is always an event', () => {
    const slots = generateChoiceSlots(1, 0, 12345);
    expect(slots[2].kind).toBe('event');
  });

  test('Slot 2 can be either shop or event', () => {
    // Run multiple times to verify both possibilities
    const kinds = new Set<string>();
    for (let seed = 0; seed < 50; seed++) {
      const slots = generateChoiceSlots(1, 0, seed);
      kinds.add(slots[1].kind);
    }
    expect(kinds.has('shop')).toBe(true);
    expect(kinds.has('event')).toBe(true);
  });

  test('Same seed produces same result (deterministic)', () => {
    const slots1 = generateChoiceSlots(1, 0, 12345);
    const slots2 = generateChoiceSlots(1, 0, 12345);
    expect(slots1[0]).toEqual(slots2[0]);
    expect(slots1[1]).toEqual(slots2[1]);
    expect(slots1[2]).toEqual(slots2[2]);
  });

  test('Different eventIndex produces different slots', () => {
    const slots1 = generateChoiceSlots(1, 0, 12345);
    const slots2 = generateChoiceSlots(1, 1, 12345);
    // At least one slot should differ
    const same = JSON.stringify(slots1) === JSON.stringify(slots2);
    // Very unlikely to be identical with different seeds
    expect(same).not.toBe(true);
  });
});

// ── 事件执行测试 ──

describe('Event Pool - Execute', () => {
  test('gold-gift returns correct amount for Day 1-3', () => {
    const rng = new SeededRandom(42);
    const result = executeEvent('gold-gift', 1, [], rng);
    expect(result.goldAmount).toBe(3);
  });

  test('gold-gift returns 6 for Day 4-7', () => {
    const rng = new SeededRandom(42);
    const result = executeEvent('gold-gift', 5, [], rng);
    expect(result.goldAmount).toBe(6);
  });

  test('gold-gift returns 9 for Day 8+', () => {
    const rng = new SeededRandom(42);
    const result = executeEvent('gold-gift', 8, [], rng);
    expect(result.goldAmount).toBe(9);
  });

  test('hp-gift returns 5 HP', () => {
    const rng = new SeededRandom(42);
    const result = executeEvent('hp-gift', 5, [], rng);
    expect(result.hpAmount).toBe(5);
  });

  test('suit-heart generates a heart card', () => {
    const rng = new SeededRandom(42);
    const result = executeEvent('suit-heart', 3, [], rng);
    expect(result.card).toBeDefined();
    expect(result.card!.suit).toBe(AcSuit.HEART);
  });

  test('number-small generates a 2-6 card', () => {
    const rng = new SeededRandom(42);
    const result = executeEvent('number-small', 3, [], rng);
    expect(result.card).toBeDefined();
    expect(result.card!.number).toBeGreaterThanOrEqual(2);
    expect(result.card!.number).toBeLessThanOrEqual(6);
  });

  test('silver-gift generates a ★★ card', () => {
    const rng = new SeededRandom(42);
    const result = executeEvent('silver-gift', 3, [], rng);
    expect(result.card).toBeDefined();
    expect(result.card!.rank).toBe(AcRank.SILVER);
  });

  test('rainbow-gift generates a ★★★★ card', () => {
    const rng = new SeededRandom(42);
    const result = executeEvent('rainbow-gift', 8, [], rng);
    expect(result.card).toBeDefined();
    expect(result.card!.rank).toBe(AcRank.RAINBOW);
  });

  test('card event excludes max-rank owned cards', () => {
    const rng = new SeededRandom(42);
    const owned = [
      { suit: AcSuit.HEART, number: 7 as AcNumber, rank: AcRank.RAINBOW },
    ];
    const result = executeEvent('suit-heart', 5, owned, rng);
    expect(result.card).toBeDefined();
    // Should not generate ♥7 since it's max rank
    expect(result.card!.suit !== AcSuit.HEART || result.card!.number !== 7).toBe(true);
  });

  test('star-infusion returns message only (no card/gold/hp)', () => {
    const rng = new SeededRandom(42);
    const result = executeEvent('star-infusion', 5, [], rng);
    expect(result.message).toBeDefined();
    expect(result.card).toBeUndefined();
    expect(result.goldAmount).toBeUndefined();
    expect(result.hpAmount).toBeUndefined();
  });
});
```

注意：需要先在文件顶部 import 事件相关类型和函数。确认 `rollEvent` 是否已导出——需要在 `shop-generator.ts` 中确保 `rollEvent`、`getUnlockedEvents` 被 export。

- [ ] **Step 2: 运行测试**

Run: `npm test`
Expected: 事件池测试全部通过

- [ ] **Step 3: Commit**

```bash
git add src/server/shop-generator.test.ts
git commit -m "test: add event pool unit tests"
```

---

## 自检完成后的收尾

全部 8 个任务完成后，检查：

1. `npm run typecheck` — 全项目类型检查通过
2. `npm run test` — 事件池测试 + 原有引擎测试全部通过
3. `npm run dev:all` — 手动验证事件选择/执行/过渡流程
