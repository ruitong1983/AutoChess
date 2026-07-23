# Shop Multi-Type System — 商店多店型系统实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Introduce multiple shop types — every day the player chooses 1 of 2 shop types, each with its own card generation rules (suit/number/rank limitations), refresh once per day max, new preparation phase.

**Design Ref:** `docs/design.md §5.8 商店多店型系统`

**Tech Stack:** TypeScript strict, Express, Zustand, Node test runner (shop-generator), vitest (component)

## Architecture Overview

```
Client                                              Server
──────                                              ──────
POST /api/shop/options (day) ════════════════════►  getTodayOptions(day)  → [string, string]
                                                    (确定性种子 + 昨日排除)

POST /api/shop/generate (day, shopType,            generateShop(day, seed, ownedCards, shopType)
      ownedCards, isRefresh?) ═══════════════════►  按 shopType 过滤 → 返回 5 张
```

**Key new/ modified files:**

| File | Change |
|------|--------|
| `src/server/shop-generator.ts` | Add `SHOP_TYPE_RULES` table, `generateShopByType()`, `getTodayOptions()`, `pickTwo()`, export `SeededRandom` |
| `src/server/index.ts` | New routes: `POST /api/shop/options`, `POST /api/shop/generate` + old shop route removal |
| `src/services/api.ts` | New functions: `fetchShopOptions()`, `fetchShopGenerate()` |
| `src/types/protocol.ts` | New types: `ShopOptionsRequest`, `ShopOptionsResponse`, `ShopGenerateRequest`, `ShopGenerateResponse`, `ShopType` |
| `src/types/store.ts` | Remove: `ShopItem` (moved to shared protocol) |
| `src/stores/useAutoChessStore.ts` | New state: `shopType`, `hasRefreshedToday`; New phase: `'shop-choice' \| 'shop' \| 'preparation'`; New actions: `leaveShop()`, `setShopType()` |
| `src/pages/Game.tsx` | Phase detection overhaul for `shop-choice`/`shop`/`preparation`; new handlers: `handleShopChoice()`, `handleLeaveShop()` |
| `src/components/ac-shop/AcShopPanel.tsx` | Shop-choice mode: show 2 shop option cards; Shop mode: existing items display with refresh + leave button |
| `src/server/shop-generator.test.ts` | Tests for `generateShopByType()`, `getTodayOptions()`, pairing algorithm |
| `docs/DOCUMENT_MAP.md` | Already updated |

## Global Constraints

- `generateShop()` stays a pure function — the shop-type logic is an optional filter layer on top
- `SeededRandom` must be exported from `shop-generator.ts` (used by pairing algorithm in route handler)
- Backward compatible: old `generateShop(day, seed)` still works (no shopType = generic, day-based weights)
- All card generation dials through existing `generateCard()` + `usedKeys` (no duplicate suit+number in the 5 items)
- `hasRefreshedToday` is UX-only; server validates gold (2g cost) as the real enforcement
- Phase `'shop'` already exists in store — repurpose it as "in-shop" state alongside new `shop-choice` and `preparation`
- Route files: `docs/design.md §5.8` is the SSOT

---

### Pre-flight: Type additions

**Files:**
- Modify: `src/types/protocol.ts`
- Modify: `src/types/store.ts`

**Context:** Need shared types for shop-type API, and store reuses some protocol types.

- [ ] **Step 1: Add shared shop types to protocol.ts**

Add types:
```typescript
/** 店类型 ID */
export type ShopType = 'red' | 'black' | 'small' | 'medium' | 'large' | 'silver' | 'gold' | 'rainbow';

/** 商店选项请求 */
export interface ShopOptionsRequest {
  day: number;
}

/** 商店选项响应 */
export interface ShopOptionsResponse {
  options: [ShopType, ShopType];
  day: number;
}

/** 商店生成请求 */
export interface ShopGenerateRequest {
  day: number;
  shopType: ShopType;
  ownedCards: OwnedCardInfo[];
  isRefresh?: boolean;
}
```

- [ ] **Step 2: Ensure `ShopItem` is available to both client and server**

Verify `ShopItem` is importable from `src/types/store.ts` (or move to `protocol.ts`). Current: defined in both `store.ts` and `shop-generator.ts` as a local interface — consolidate to `protocol.ts`.

```typescript
// In src/types/protocol.ts:
export interface ShopItem {
  card: AcCard;
  price: number;
}
```

Remove the duplicate `ShopItem` interface from `shop-generator.ts` and import from `protocol.ts`. Same for `store.ts`.

- [ ] **Step 3: Verify type check**

Run: `npm run typecheck`
Expected: No errors

---

### Task 1: Extend shop-generator with type rules + pairing algorithm

**Files:**
- Modify: `src/server/shop-generator.ts`
- Add: Export `SeededRandom`, `getUnlockedShops()`, `getTodayOptions()`, `pickTwo()`
- Add: `SHOP_TYPE_RULES` table + `generateShopByType()` function

- [ ] **Step 1: Export SeededRandom class**

Change from default to named export:
```typescript
export class SeededRandom { ... }
```

- [ ] **Step 2: Define shop type unlock rules**

```typescript
/** 店类型解锁天数 */
export const SHOP_TYPE_UNLOCK: Record<ShopType, number> = {
  red: 1,
  black: 1,
  small: 1,
  medium: 1,
  large: 1,
  silver: 2,
  gold: 5,
  rainbow: 8,
};
```

- [ ] **Step 3: Implement getUnlockedShops(day)**

```typescript
export function getUnlockedShops(day: number): ShopType[] {
  return (Object.entries(SHOP_TYPE_UNLOCK) as [ShopType, number][])
    .filter(([, unlockDay]) => day >= unlockDay)
    .map(([type]) => type);
}
```

- [ ] **Step 4: Implement pickTwo + getTodayOptions**

```typescript
export function pickTwo<T>(arr: T[], rng: SeededRandom): [T, T] {
  const idx1 = Math.floor(rng.next() * arr.length);
  let idx2 = Math.floor(rng.next() * (arr.length - 1));
  if (idx2 >= idx1) idx2++;
  return [arr[idx1], arr[idx2]];
}

export function getShopOptionsForDay(day: number): [ShopType, ShopType] {
  const unlocked = getUnlockedShops(day);
  const rng = new SeededRandom(day * 7919);
  return pickTwo(unlocked, rng);
}

export function getTodayOptions(day: number): [ShopType, ShopType] {
  if (day <= 1) return getShopOptionsForDay(1);
  const unlocked = getUnlockedShops(day);
  const yesterdayOptions = getShopOptionsForDay(day - 1);
  const available = unlocked.filter(s => !yesterdayOptions.includes(s));
  const rng = new SeededRandom(day * 7919);
  return pickTwo(available, rng);
}
```

- [ ] **Step 5: Define shop type filter rules**

```typescript
export interface ShopTypeRule {
  /** 花色过滤器：返回 true 表示允许该花色 */
  suitFilter?: (suit: AcSuit) => boolean;
  /** 数值范围过滤器 */
  numberRange?: { min: AcNumber; max: AcNumber };
  /** 是否固定星级（不按天数 roll，指定该星级） */
  fixedRank?: AcRank;
  /** 是否执行星级对齐（仅对非固定星级店类型有效） */
  enableAlignment?: boolean;
}

export const SHOP_TYPE_RULES: Record<ShopType, ShopTypeRule> = {
  red:     { suitFilter: s => s === AcSuit.HEART || s === AcSuit.DIAMOND, enableAlignment: true },
  black:   { suitFilter: s => s === AcSuit.SPADE || s === AcSuit.CLUB, enableAlignment: true },
  small:   { numberRange: { min: 2 as AcNumber, max: 6 as AcNumber }, enableAlignment: true },
  medium:  { numberRange: { min: 7 as AcNumber, max: 10 as AcNumber }, enableAlignment: true },
  large:   { numberRange: { min: 11 as AcNumber, max: 14 as AcNumber }, enableAlignment: true },
  silver:  { fixedRank: AcRank.SILVER, enableAlignment: false },
  gold:    { fixedRank: AcRank.GOLD, enableAlignment: false },
  rainbow: { fixedRank: AcRank.RAINBOW, enableAlignment: false },
};
```

- [ ] **Step 6: Implement generateShopByType**

```typescript
export function generateShopByType(
  day: number,
  shopType: ShopType,
  ownedCards?: OwnedCardInfo[],
  rngSeed?: number,
): ShopItem[] {
  const seed = rngSeed ?? day * 10000 + 42;
  const rng = new SeededRandom(seed);
  const rule = SHOP_TYPE_RULES[shopType];
  const items: ShopItem[] = [];
  const usedKeys = new Set<string>();

  // 满星排除映射（与现有逻辑一致）
  const excludedTypes = new Set<string>();
  const rankAlignMap = new Map<string, AcRank>();
  if (ownedCards && rule.enableAlignment !== false) {
    for (const c of ownedCards) {
      const key = `${c.suit}-${c.number}`;
      if (c.rank >= AcRank.RAINBOW) excludedTypes.add(key);
      else {
        const current = rankAlignMap.get(key) ?? AcRank.IRON;
        if (c.rank > current) rankAlignMap.set(key, c.rank);
      }
    }
  } else if (ownedCards) {
    // 固定星级店：仅做满星排除，不做对齐
    for (const c of ownedCards) {
      if (c.rank >= AcRank.RAINBOW) excludedTypes.add(`${c.suit}-${c.number}`);
    }
  }

  for (let i = 0; i < 5; i++) {
    let card = generateCardForType(rng, day, usedKeys, rule, excludedTypes);

    // 星级对齐（仅 enableAlignment 店）
    if (ownedCards && rule.enableAlignment !== false) {
      const alignKey = `${card.suit}-${card.number}`;
      const playerRank = rankAlignMap.get(alignKey);
      if (playerRank && playerRank > card.rank) {
        card = { ...card, rank: playerRank, id: card.id.replace(/-[^-]+$/, '-aligned') };
      }
    }

    const price = calcCardPrice(card);
    items.push({ card, price });
  }

  return items;
}
```

- [ ] **Step 7: Implement `generateCardForType` (type-aware card generation)**

```typescript
function generateCardForType(
  rng: SeededRandom,
  day: number,
  usedKeys: Set<string>,
  rule: ShopTypeRule,
  excludedTypes: Set<string>,
): AcCard {
  for (let attempt = 0; attempt < 52; attempt++) {
    // 按规则选择数值
    let number: AcNumber;
    if (rule.numberRange) {
      const range = rule.numberRange.max - rule.numberRange.min + 1;
      number = (rule.numberRange.min + Math.floor(rng.next() * range)) as AcNumber;
    } else {
      number = ALL_NUMBERS[rng.nextInt(0, ALL_NUMBERS.length - 1)];
    }

    // 按规则选择花色
    let suit: AcSuit;
    if (rule.suitFilter) {
      const allowed = ALL_SUITS.filter(rule.suitFilter);
      suit = allowed[rng.nextInt(0, allowed.length - 1)];
    } else {
      suit = ALL_SUITS[rng.nextInt(0, 3)];
    }

    const key = `${suit}-${number}`;
    if (usedKeys.has(key)) continue;
    if (excludedTypes.has(key)) continue;

    // 固定星级 或 按天数 roll
    let rank: AcRank;
    if (rule.fixedRank) {
      rank = rule.fixedRank;
    } else {
      rank = rollRank(day, rng);
    }

    usedKeys.add(key);
    const id = `ac-${suit}-${number}-${rank}-${rng.nextInt(1000, 9999)}`;
    return { id, suit, number, rank };
  }

  // 安全回退
  return { id: `ac-fallback-${rng.nextInt(1000, 9999)}`, suit: AcSuit.SPADE, number: 2 as AcNumber, rank: AcRank.IRON };
}
```

- [ ] **Step 8: Remove duplicate ShopItem from shop-generator.ts**

Change `interface ShopItem` to `import type { ShopItem } from '../types/protocol.js'`.

- [ ] **Step 9: Run tests**

Run: `npm test`
Expected: Existing shop-generator tests pass (backward compatible)

- [ ] **Step 10: Commit**

```bash
git add src/server/shop-generator.ts src/types/protocol.ts
git commit -m "feat(engine): shop type rules, pairing algorithm, type-aware card generation"
```

---

### Task 2: Write tests for shop type system

**Files:**
- Modify: `src/server/shop-generator.test.ts`

- [ ] **Step 1: Test getTodayOptions pairing algorithm**

```typescript
describe('getTodayOptions', () => {
  it('Day 1 返回 2 种 Day1 解锁的店型', () => {
    const options = getTodayOptions(1);
    assert.strictEqual(options.length, 2);
    const unlocked = getUnlockedShops(1);
    for (const opt of options) {
      assert.ok(unlocked.includes(opt), `${opt} 应在 Day1 解锁`);
    }
  });

  it('今天不出现昨天已出现的店型', () => {
    for (let day = 2; day <= 10; day++) {
      const today = getTodayOptions(day);
      const yesterday = getTodayOptions(day - 1);
      for (const y of yesterday) {
        assert.ok(!today.includes(y), `Day ${day} 不应出现昨日的 ${y}`);
      }
    }
  });
});
```

- [ ] **Step 2: Test generateShopByType for each shop type**

```typescript
describe('generateShopByType', () => {
  it('红牌店仅出 ♥♦ 花色', () => {
    const shop = generateShopByType(5, 'red', [], 42);
    for (const item of shop) {
      assert.ok(item.card.suit === 'heart' || item.card.suit === 'diamond',
        `红牌店不应出现 ${item.card.suit}`);
    }
  });

  it('小牌店仅出 2-6', () => {
    const shop = generateShopByType(5, 'small', [], 42);
    for (const item of shop) {
      assert.ok(item.card.number >= 2 && item.card.number <= 6,
        `小牌店不应出现 ${item.card.number}`);
    }
  });

  // 每种店类型一个测试 case
  // 黑牌店 → 仅 ♠♣
  // 中牌店 → 7-10
  // 大牌店 → 11-14
  // 白银店 → 仅 ★★
  // 黄金店 → 仅 ★★★
  // 彩虹店 → 仅 ★★★★

  it('彩虹店仅出 ★★★★', () => {
    const shop = generateShopByType(10, 'rainbow', [], 42);
    for (const item of shop) {
      assert.strictEqual(item.card.rank, AcRank.RAINBOW,
        `彩虹店不应出现 ${item.card.rank}`);
    }
  });
});
```

- [ ] **Step 3: Test alignment + exclusion within type constraints**

```typescript
describe('generateShopByType alignment', () => {
  it('红牌店+星级对齐：玩家有 ♥7★★ 时商店 ♥7 升到 ★★', () => {
    const owned: OwnedCardInfo[] = [
      { suit: AcSuit.HEART, number: 7 as AcNumber, rank: AcRank.SILVER },
    ];
    const shop = generateShopByType(5, 'red', owned, 42);
    const matched = shop.find(i => i.card.suit === 'heart' && i.card.number === 7);
    if (matched) {
      assert.strictEqual(matched.card.rank, AcRank.SILVER);
    }
  });

  it('白银店+满星排除：玩家有 ★★★★ 同款时不出', () => {
    const owned: OwnedCardInfo[] = [
      { suit: AcSuit.SPADE, number: 10 as AcNumber, rank: AcRank.RAINBOW },
    ];
    for (let seed = 1; seed <= 100; seed++) {
      const shop = generateShopByType(10, 'silver', owned, seed);
      const found = shop.some(i => i.card.suit === 'spade' && i.card.number === 10);
      assert.ok(!found, `seed ${seed}: 白银店不应出现已满星的 ♠10`);
    }
  });
});
```

- [ ] **Step 4: Run tests**

Run: `npm test`
Expected: All shop-generator tests pass

- [ ] **Step 5: Commit**

```bash
git add src/server/shop-generator.test.ts
git commit -m "test: add shop type system tests — pairing, generation, alignment"
```

---

### Task 3: Add server routes for shop options + generate

**Files:**
- Modify: `src/server/index.ts`

**Context:** Replace the old `POST /api/auto-chess/shop` with two new endpoints:
- `POST /api/shop/options` — returns today's 2 shop type options
- `POST /api/shop/generate` — generates 5 cards for the chosen shop type

- [ ] **Step 1: Add imports**

```typescript
import type { ShopOptionsRequest, ShopOptionsResponse, ShopGenerateRequest, ShopItem } from '../types/protocol.js';
import { getTodayOptions, generateShopByType } from './shop-generator.js';
```

- [ ] **Step 2: Add /api/shop/options route**

```typescript
/** 获取今日可选商店 */
app.post('/api/shop/options', (req, res) => {
  try {
    const { day } = req.body as ShopOptionsRequest;
    if (typeof day !== 'number' || day < 1) {
      res.status(400).json({ error: '天数必须 >= 1' });
      return;
    }
    const options = getTodayOptions(day);
    res.json({ options, day } satisfies ShopOptionsResponse);
  } catch (e: unknown) {
    res.status(500).json({ error: e instanceof Error ? e.message : String(e) });
  }
});
```

- [ ] **Step 3: Add /api/shop/generate route**

```typescript
/** 选定店类型后生成商店商品 */
app.post('/api/shop/generate', (req, res) => {
  try {
    const { day, shopType, ownedCards, isRefresh } = req.body as ShopGenerateRequest;
    if (typeof day !== 'number' || day < 1) {
      res.status(400).json({ error: '天数必须 >= 1' });
      return;
    }
    if (!shopType) {
      res.status(400).json({ error: '缺少 shopType' });
      return;
    }
    const items = generateShopByType(day, shopType, ownedCards ?? [], Date.now());
    res.json({ day, items });
  } catch (e: unknown) {
    res.status(500).json({ error: e instanceof Error ? e.message : String(e) });
  }
});
```

- [ ] **Step 4: Remove or comment out the old shop route**

Keep the old route commented with a deprecation note, or simply remove if no other callers exist.

- [ ] **Step 5: Verify type check**

Run: `npm run typecheck`
Expected: No errors

- [ ] **Step 6: Commit**

```bash
git add src/server/index.ts
git commit -m "feat(server): add shop/options and shop/generate endpoints"
```

---

### Task 4: Update frontend API service

**Files:**
- Modify: `src/services/api.ts`

- [ ] **Step 1: Add new API functions**

```typescript
/** 获取今日可选商店选项 */
export function fetchShopOptions(day: number): Promise<ShopOptionsResponse> {
  return request<ShopOptionsResponse>('/api/shop/options', {
    method: 'POST',
    body: JSON.stringify({ day } satisfies ShopOptionsRequest),
  });
}

/** 选定店类型后生成商店商品 */
export function fetchShopGenerate(
  day: number,
  shopType: ShopType,
  ownedCards: OwnedCardInfo[] = [],
  isRefresh?: boolean,
): Promise<ShopGenerateResponse> {
  return request<ShopGenerateResponse>('/api/shop/generate', {
    method: 'POST',
    body: JSON.stringify({ day, shopType, ownedCards, isRefresh } satisfies ShopGenerateRequest),
  });
}
```

- [ ] **Step 2: Remove or deprecate old `fetchShop` function**

Replace with a wrapper or remove.

- [ ] **Step 3: Update AC_API_PATHS (if using a path constant)**

Add new paths or use inline strings (preferred for clarity).

- [ ] **Step 4: Verify type check**

Run: `npm run typecheck`
Expected: No errors

- [ ] **Step 5: Commit**

```bash
git add src/services/api.ts
git commit -m "feat(api): add fetchShopOptions and fetchShopGenerate functions"
```

---

### Task 5: Extend Zustand store with new state + actions

**Files:**
- Modify: `src/stores/useAutoChessStore.ts`

- [ ] **Step 1: Add new state fields**

```typescript
export interface AutoChessState {
  // ... existing fields ...

  /** 当前店类型，null=未选店（shop-choice 阶段） */
  shopType: ShopType | null;
  /** 今天是否已使用刷新机会 */
  hasRefreshedToday: boolean;

  // ... existing actions ...
  setShopType: (type: ShopType | null) => void;
  setHasRefreshedToday: (val: boolean) => void;
  /** 离开商店 → 进入备战状态 */
  leaveShop: () => void;
}
```

```typescript
// INITIAL_STATE additions
shopType: null as ShopType | null,
hasRefreshedToday: false,
```

- [ ] **Step 2: Implement new actions**

```typescript
setShopType: (type) => set({ shopType: type }),
setHasRefreshedToday: (val) => set({ hasRefreshedToday: val }),

leaveShop: () => {
  set({ phase: 'preparation' as AutoChessState['phase'] });
},
```

- [ ] **Step 3: Update advanceDay to reset shop state**

```typescript
advanceDay: () => {
  const { currentDay, gold } = get();
  const nextDay = currentDay + 1;
  set({
    currentDay: nextDay,
    gold: gold + 10,
    phase: 'shop-choice' as AutoChessState['phase'],
    shopType: null,
    hasRefreshedToday: false,
    shopItems: null,
    opponent: null,
    battleWinner: null,
    battleRounds: 0,
    battlePlayerHp: 300,
    battleOpponentHp: 300,
  });
},
```

- [ ] **Step 4: Update saveToLocal + loadFromLocal**

Save new fields:
```typescript
saveToLocal: () => {
  const { currentDay, playerHp, gold, isAlive, totalWins, handCards, warehouseCards, shopType, hasRefreshedToday } = get();
  const data = { currentDay, playerHp, gold, isAlive, totalWins, handCards, warehouseCards, shopType, hasRefreshedToday };
  localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  set({ hasSave: true });
},
```

Load: Reset `shopType=null, hasRefreshedToday=false, phase='shop-choice'`.

```typescript
// In loadFromLocal, after existing loading logic:
set({
  // ... existing loaded fields ...
  shopType: null,
  hasRefreshedToday: false,
  phase: 'shop-choice',
});
```

- [ ] **Step 5: Update phase type to include new values**

```typescript
phase: 'shop-choice' | 'shop' | 'preparation' | 'gameover';
```

- [ ] **Step 6: Verify type check**

Run: `npm run typecheck`
Expected: No errors

- [ ] **Step 7: Commit**

```bash
git add src/stores/useAutoChessStore.ts
git commit -m "feat(store): add shopType, hasRefreshedToday, shop-choice/preparation phases"
```

---

### Task 6: Update Game.tsx phase flow

**Files:**
- Modify: `src/pages/Game.tsx`

- [ ] **Step 1: Refactor phase detection useEffect**

Current: `if (phase === 'shop' && !shopItems) -> fetchShop(day)`
Change to: `if (phase === 'shop-choice' && shopType === null) -> fetchShopOptions(day)`
And: `if (phase === 'shop' && shopType && !shopItems) -> fetchShopGenerate(day, shopType, ownedCards)`

```typescript
useEffect(() => {
  const s = getState();
  if (s.phase === 'shop-choice' && s.shopType === null) {
    // 首次进入或读档：获取店选项
    handleFetchShopOptions(s.currentDay);
  } else if (s.phase === 'shop' && s.shopType !== null && s.shopItems === null) {
    // 选店后首次获取商品
    handleFetchShopGenerate(s.currentDay, s.shopType);
  }
}, [phase, shopType, shopItems]);
```

- [ ] **Step 2: Add new handlers**

```typescript
const handleFetchShopOptions = useCallback(async (day: number) => {
  try {
    const data = await fetchShopOptions(day);
    // 先设置两个选项（shopItems 暂存选项，复用商店面板展示空间）
    // 或者引入新的 shopOptions 状态
    // 方案：新增 shopOptions: [string, string] | null 到 store
    setShopOptions(data.options);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '获取商店选项失败';
    setError(msg);
  }
}, []);

const handleSelectShop = useCallback(async (type: ShopType) => {
  const s = getState();
  setShopType(type);
  try {
    const data = await fetchShopGenerate(s.currentDay, type, getOwnedCards());
    setShopItems(data.items);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '获取商店失败';
    setError(msg);
  }
}, []);

const handleRefreshShop = useCallback(async () => {
  const s = getState();
  if (s.gold < 2) return;
  if (s.hasRefreshedToday) return;
  if (!s.shopType) return;

  set(state => ({ gold: state.gold - 2, hasRefreshedToday: true }));
  try {
    const data = await fetchShopGenerate(s.currentDay, s.shopType, getOwnedCards(), true);
    setShopItems(data.items);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '刷新商店失败';
    setError(msg);
  }
}, []);

const handleLeaveShop = useCallback(() => {
  leaveShop(); // set phase = 'preparation'
}, []);
```

- [ ] **Step 3: Update handleNextDay**

Change to set `phase: 'shop-choice'` and call `fetchShopOptions` instead of `fetchShop`.

- [ ] **Step 4: Wire handlers to components**

Pass new handlers to `AcShopPanel`:
```tsx
<AcShopPanel
  items={shopItems}
  gold={gold}
  shopType={shopType}
  shopOptions={shopOptions}
  hasRefreshedToday={hasRefreshedToday}
  onSelectShop={handleSelectShop}
  onBuy={handleBuy}
  onRefresh={handleRefreshShop}
  onLeaveShop={handleLeaveShop}
  onSellFromHand={handleSellFromHand}
  onSellFromWarehouse={handleSellFromWarehouse}
/>
```

- [ ] **Step 5: Verify type check**

Run: `npm run typecheck`
Expected: No errors

- [ ] **Step 6: Commit**

```bash
git add src/pages/Game.tsx
git commit -m "feat(game): shop-choice/preparation phase flow with shop type handlers"
```

---

### Task 7: Update AcShopPanel component with choose-shop mode

**Files:**
- Modify: `src/components/ac-shop/AcShopPanel.tsx`
- Modify: `src/components/ac-shop/AcShopPanel.scss`

- [ ] **Step 1: Add shop-choice mode UI**

When `shopType === null` and `shopOptions` are available, show two "shop card" options:

```typescript
export interface AcShopPanelProps {
  /** 商店商品列表（购物模式） */
  items: (ShopItem | null)[] | null;
  /** 今日商店选项（选店模式） */
  shopOptions: [string, string] | null;
  /** 当前店类型（null=未选店） */
  shopType: string | null;
  gold: number;
  /** 今天是否已刷新 */
  hasRefreshedToday: boolean;
  /** 选店 */
  onSelectShop: (type: string) => void;
  onBuy: (idx: number) => void;
  onRefresh: () => void;
  /** 离开商店 */
  onLeaveShop: () => void;
  onSellFromHand?: (handIdx: number) => void;
  onSellFromWarehouse?: (warehouseIdx: number) => void;
}
```

```tsx
// Render logic:
if (!shopType && shopOptions) {
  // ── 选店模式 ──
  return (
    <div className="ac-section ac-shop ac-shop--choose">
      <div className="ac-shop__title-row">
        <strong className="ac-shop__title-text">🛒 选择商店</strong>
      </div>
      <div className="ac-shop__options">
        {shopOptions.map((type) => {
          const info = SHOP_DISPLAY[type] || { icon: '🃏', name: type, desc: '' };
          return (
            <button
              key={type}
              className="ac-shop__option-card"
              onClick={() => onSelectShop(type)}
            >
              <span className="ac-shop__option-icon">{info.icon}</span>
              <span className="ac-shop__option-name">{info.name}</span>
              <span className="ac-shop__option-desc">{info.desc}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Add shop display info constant**

```typescript
const SHOP_DISPLAY: Record<string, { icon: string; name: string; desc: string }> = {
  red:     { icon: '🔴', name: '红牌店', desc: '仅 ♥♦ 红色花色' },
  black:   { icon: '⚫', name: '黑牌店', desc: '仅 ♠♣ 黑色花色' },
  small:   { icon: '2️⃣', name: '小牌店', desc: '仅 2-6 数值' },
  medium:  { icon: '7️⃣', name: '中牌店', desc: '仅 7-10 数值' },
  large:   { icon: '🔟', name: '大牌店', desc: '仅 JQKA 数值' },
  silver:  { icon: '⚪', name: '白银店', desc: '仅 ★★ 白银' },
  gold:    { icon: '🟡', name: '黄金店', desc: '仅 ★★★ 黄金' },
  rainbow: { icon: '🌈', name: '彩虹店', desc: '仅 ★★★★ 彩虹' },
};
```

- [ ] **Step 3: Add "leave shop" button in shop mode**

Add a "离开商店" button next to the refresh button when `shopType !== null`.

```tsx
<button className="ac-btn ac-btn--secondary" onClick={onLeaveShop}>
  🚪 离开商店
</button>
```

- [ ] **Step 4: Disable refresh button when hasRefreshedToday is true**

```tsx
<button
  className="ac-btn ac-btn--primary"
  onClick={onRefresh}
  disabled={hasRefreshedToday || gold < 2}
>
  🔄 {hasRefreshedToday ? '已刷新' : '刷新 (2金)'}
</button>
```

- [ ] **Step 5: Style the shop option cards**

Add `AcShopPanel.scss` styles for the option cards (毛玻璃 + springIn animation + hover effect):

```scss
.ac-shop__options {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
}

.ac-shop__option-card {
  background: var(--glass-bg);
  backdrop-filter: blur(var(--glass-blur));
  border: 1px solid var(--glass-border);
  border-radius: 14px;
  padding: 16px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  transition: all 0.35s var(--spring);
  animation: springIn 0.35s var(--spring);
  font-family: var(--font-family, -apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif);

  &:hover {
    transform: scale(1.03);
    box-shadow: var(--elevation-3);
    border-color: var(--glass-border-hover);
  }
}
```

- [ ] **Step 6: Verify component tests**

Run: `npm run test:components`
Expected: No regressions

- [ ] **Step 7: Commit**

```bash
git add src/components/ac-shop/
git commit -m "feat(ui): shop-choice mode with option cards, leave shop button, refresh limit"
```

---

### Task 8: Full verification

- [ ] **Step 1: Run all engine tests**

Run: `npm test`
Expected: All shop-generator + hand-evaluator tests pass

- [ ] **Step 2: Run type check**

Run: `npm run typecheck`
Expected: No errors

- [ ] **Step 3: Run component tests**

Run: `npm run test:components`
Expected: No regressions

- [ ] **Step 4: Run full verification**

Run: `npm run verify-all:quick`
Expected: All checks pass

- [ ] **Step 5: Run E2E tests**

Run: `npm run test:e2e`
Expected: Existing E2E tests pass (game-flow may need updates for new shop flow — update E2E selectors if needed)

- [ ] **Step 6: Final commit**

```bash
git add -A
git commit -m "feat: shop multi-type system — choose shop type, type-specific generation, refresh limit, preparation phase"
```
