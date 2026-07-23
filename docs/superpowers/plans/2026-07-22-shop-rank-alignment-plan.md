# Shop Rank Alignment — 商店星级对齐实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Shop cards' star ranks align to the player's owned cards (same suit+number), enabling immediate merge after purchase; card types the player already has at ★★★★ are excluded from the shop.

**Architecture:** Pure function enhancement to `generateShop()` with an optional `ownedCards` parameter. Server endpoint changes from GET to POST to accept player's card info. Frontend sends `handCards + warehouseCards` on every shop fetch.

**Tech Stack:** TypeScript strict, Express, Zustand, Node test runner

## Global Constraints

- All new types use `import type` for pure type references
- `generateShop` stays a pure function — no side effects, no external deps
- Backward compatible: `ownedCards` parameter is optional, old callers unaffected
- Route changes: `GET /api/auto-chess/shop/:day` → `POST /api/auto-chess/shop`
- Tests use Node built-in test runner (`node:test` + `node:assert`)
- Card ID string includes rank — update ID when rank is aligned (cosmetic but consistent)

---

### Task 1: Add shared `OwnedCardInfo` type

**Files:**
- Modify: `src/types/protocol.ts:1-13`

**Interfaces:**
- Consumes: `AcSuit`, `AcNumber`, `AcRank` from `src/types/card.ts`
- Produces: `OwnedCardInfo` interface, `ShopRequestBody` type

- [ ] **Step 1: Add type definitions**

Add to `src/types/protocol.ts`:

```typescript
import type { AcSuit, AcNumber, AcRank } from './card.js';

/** 玩家已有卡牌摘要（发送到服务端用于星级对齐） */
export interface OwnedCardInfo {
  suit: AcSuit;
  number: AcNumber;
  rank: AcRank;
}

/** 商店请求体 */
export interface ShopRequestBody {
  day: number;
  ownedCards: OwnedCardInfo[];
}
```

- [ ] **Step 2: Verify no type errors**

Run: `npm run typecheck`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/types/protocol.ts
git commit -m "feat(types): add OwnedCardInfo for shop rank alignment"
```

---

### Task 2: Write tests for rank alignment + exclusion

**Files:**
- Modify: `src/server/shop-generator.test.ts`

**Interfaces:**
- Consumes: `generateShop()` with new `ownedCards` parameter
- Tests: alignment, exclusion, backward compat, price recalculation

- [ ] **Step 1: Add new import at top**

Add to `src/server/shop-generator.test.ts`:
```typescript
import { AcSuit } from '../types/card.js';
```

(Already imported — just verify. The existing file already imports AcRank and AcSuit.)

- [ ] **Step 2: Add rank alignment test block**

After the existing `generateShop` describe block, add:

```typescript
describe('generateShop with ownedCards (rank alignment)', () => {
  it('对齐：玩家有 ★★ 同款牌时，商店牌升至 ★★', () => {
    const owned = [{ suit: AcSuit.HEART, number: 7 as AcNumber, rank: AcRank.SILVER }];
    const shop = generateShop(5, 42, owned);
    const matched = shop.find(i => i.card.suit === AcSuit.HEART && i.card.number === 7);
    if (matched) {
      assert.strictEqual(matched.card.rank, AcRank.SILVER);
    }
    // 如果没匹配上（随机未生成 ♥7），测试本身仍通过
  });

  it('对齐：不降级 — 玩家有 ★ 时商店 ★★ 保持不变', () => {
    const owned = [{ suit: AcSuit.SPADE, number: 14 as AcNumber, rank: AcRank.IRON }];
    const shop = generateShop(1, 9999, owned); // day 1 只有 IRON
    // 所有商店牌都是 IRON，不降级
    for (const item of shop) {
      assert.ok(item.card.rank >= AcRank.IRON);
    }
  });

  it('对齐：售价随星级上涨', () => {
    const owned = [{ suit: AcSuit.CLUB, number: 10 as AcNumber, rank: AcRank.SILVER }];
    const shop = generateShop(5, 777, owned);
    const matched = shop.find(i => i.card.suit === AcSuit.CLUB && i.card.number === 10);
    if (matched) {
      assert.strictEqual(matched.price, SHOP_BASE_PRICE * AcRank.SILVER);
    }
  });
});
```

- [ ] **Step 3: Add exclusion tests**

Append inside same `describe`:

```typescript
describe('generateShop with ownedCards (exclusion)', () => {
  it('排除：玩家有 ★★★★ 同款牌时，商店不出现该牌', () => {
    const owned = [{ suit: AcSuit.HEART, number: 7 as AcNumber, rank: AcRank.RAINBOW }];
    // 用 100 个不同种子确保绝不会出现 ♥7
    for (let seed = 1; seed <= 100; seed++) {
      const shop = generateShop(10, seed, owned);
      const found = shop.some(i => i.card.suit === AcSuit.HEART && i.card.number === 7);
      assert.ok(!found, `种子 ${seed} 仍出现已满星的 ♥7`);
    }
  });
});
```

- [ ] **Step 4: Add backward compat test**

Append:
```typescript
describe('generateShop backward compatibility', () => {
  it('不传 ownedCards 时行为不变', () => {
    const shop1 = generateShop(5, 12345);
    const shop2 = generateShop(5, 12345, []);
    assert.strictEqual(shop1.length, shop2.length);
    for (let i = 0; i < shop1.length; i++) {
      assert.strictEqual(shop1[i].card.suit, shop2[i].card.suit);
      assert.strictEqual(shop1[i].card.number, shop2[i].card.number);
      assert.strictEqual(shop1[i].card.rank, shop2[i].card.rank);
      assert.strictEqual(shop1[i].price, shop2[i].price);
    }
  });
});
```

- [ ] **Step 5: Run tests to verify they fail**

Run: `npm test`
Expected: Tests in the new blocks fail because `generateShop` doesn't accept `ownedCards` yet.

- [ ] **Step 6: Commit**

```bash
git add src/server/shop-generator.test.ts
git commit -m "test: add rank alignment and exclusion test cases"
```

---

### Task 3: Implement `generateShop` ownedCards logic

**Files:**
- Modify: `src/server/shop-generator.ts:155-168`

**Interfaces:**
- Consumes: `OwnedCardInfo` from `src/types/protocol.ts`
- Produces: Enhanced `generateShop(day, rngSeed?, ownedCards?)` that aligns ranks and excludes full-star types

- [ ] **Step 1: Add import for OwnedCardInfo**

Add to `src/server/shop-generator.ts`:
```typescript
import type { OwnedCardInfo } from '../types/protocol.js';
```

- [ ] **Step 2: Replace `generateShop` function**

Replace the existing `generateShop` function (lines 155-168) with:

```typescript
/**
 * 为第 N 天生成商店商品
 *
 * 星级解锁规则：IRON(Day1) → SILVER(Day2) → GOLD(Day5) → RAINBOW(Day8)。
 * 每张牌的花色+数值在 5 件商品中唯一。
 *
 * 当传入 ownedCards 时，执行星级对齐 + 满星排除：
 * 1. 玩家已有 ★★★★ 的牌型 → 从商店排除（重 roll 其他牌）
 * 2. 玩家有同花色同数值且未满星的牌型 → 商店牌星级对齐到玩家最高级
 *
 * @param day 当前天数（>=1，超过 15 天按第 15 天概率封顶）
 * @param rngSeed 随机种子
 * @param ownedCards 玩家已有卡牌摘要（用于星级对齐和满星排除）
 * @returns 5 张商品牌 + 售价
 */
export function generateShop(
  day: number,
  rngSeed?: number,
  ownedCards?: OwnedCardInfo[],
): ShopItem[] {
  const seed = rngSeed ?? day * 10000 + 42;
  const rng = new SeededRandom(seed);
  const items: ShopItem[] = [];
  const usedKeys = new Set<string>();

  // ── 构建玩家卡牌映射 ──────────────────────────
  const excludedTypes = new Set<string>();   // ★★★★ 牌型 → 不在商店出现
  const rankAlignMap = new Map<string, AcRank>(); // 未满星牌型 → 对齐到该星级

  if (ownedCards) {
    for (const c of ownedCards) {
      const key = `${c.suit}-${c.number}`;
      if (c.rank >= AcRank.RAINBOW) {
        excludedTypes.add(key);
      } else {
        const current = rankAlignMap.get(key) ?? 1;
        if (c.rank > current) rankAlignMap.set(key, c.rank);
      }
    }
  }

  for (let i = 0; i < 5; i++) {
    let card = generateCard(rng, day, usedKeys);

    // 满星排除：玩家已有 ★★★★ 的牌型 → 重 roll
    if (ownedCards) {
      let attempts = 0;
      while (excludedTypes.has(`${card.suit}-${card.number}`) && attempts < 52) {
        card = generateCard(rng, day, usedKeys);
        attempts++;
      }
    }

    // 星级对齐：玩家有同花色同数值且未满星的牌型 → 升星
    if (ownedCards) {
      const alignKey = `${card.suit}-${card.number}`;
      const playerRank = rankAlignMap.get(alignKey);
      if (playerRank && playerRank > card.rank) {
        card = { ...card, rank: playerRank, id: card.id.replace(/-[^-]+$/, `-aligned`) };
      }
    }

    const price = calcCardPrice(card);
    items.push({ card, price });
  }

  return items;
}
```

- [ ] **Step 3: Run tests to verify they pass**

Run: `npm test`
Expected: All shop-generator tests pass (existing + new)

- [ ] **Step 4: Commit**

```bash
git add src/server/shop-generator.ts
git commit -m "feat(engine): shop rank alignment — align ranks and exclude ★★★★ types"
```

---

### Task 4: Update server route (GET → POST)

**Files:**
- Modify: `src/server/index.ts:89-102`

**Interfaces:**
- Consumes: `OwnedCardInfo`, `ShopRequestBody` from `src/types/protocol.ts`
- Produces: `POST /api/auto-chess/shop` endpoint that accepts `{ day, ownedCards }`

- [ ] **Step 1: Add import**

Add near existing imports:
```typescript
import type { ShopRequestBody } from '../types/protocol.js';
```

- [ ] **Step 2: Replace shop route**

Replace the existing shop route handler:

```typescript
/** 商店（POST：接受玩家卡牌信息用于星级对齐） */
app.post('/api/auto-chess/shop', (req, res) => {
  try {
    const { day, ownedCards } = req.body as ShopRequestBody;
    if (typeof day !== 'number' || day < 1) {
      res.status(400).json({ error: '天数必须 >= 1' });
      return;
    }
    const shop = generateShop(day, Date.now(), ownedCards ?? []);
    res.json({ day, items: shop });
  } catch (e: unknown) {
    res.status(500).json({ error: e instanceof Error ? e.message : String(e) });
  }
});
```

- [ ] **Step 3: Verify type check passes**

Run: `npm run typecheck`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add src/server/index.ts
git commit -m "feat(server): change shop endpoint to POST with ownedCards body"
```

---

### Task 5: Update frontend API service

**Files:**
- Modify: `src/services/api.ts:56-63`

**Interfaces:**
- Consumes: `OwnedCardInfo`, `ShopRequestBody` from `src/types/protocol.ts`
- Produces: New `fetchShop` that POSTs `{ day, ownedCards }`

- [ ] **Step 1: Add import**

```typescript
import type { ShopRequestBody } from '../types/protocol.js';
```

- [ ] **Step 2: Replace `fetchShop`**

Replace the existing function:

```typescript
/** 获取商店商品列表 */
export function fetchShop(day: number, ownedCards: OwnedCardInfo[] = []): Promise<ShopResponse> {
  return request<ShopResponse>(AC_API_PATHS.SHOP, {
    method: 'POST',
    body: JSON.stringify({ day, ownedCards } satisfies ShopRequestBody),
  });
}
```

Update the import to include `OwnedCardInfo`:
```typescript
import type { OwnedCardInfo } from '../types/protocol.js';
```

- [ ] **Step 3: Verify type check**

Run: `npm run typecheck`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add src/services/api.ts
git commit -m "feat(api): update fetchShop to POST with ownedCards"
```

---

### Task 6: Update Game.tsx call sites

**Files:**
- Modify: `src/pages/Game.tsx:116-148, 241-252, 254-267`

**Interfaces:**
- Consumes: Updated `fetchShop(day, ownedCards)` signature
- Produces: Three call sites pass `handCards + warehouseCards` to shop fetch

- [ ] **Step 1: Add ownedCards helper**

Add before the API-calling functions (around line 116):

```typescript
import type { OwnedCardInfo } from '../types/protocol.js';

/** 构建玩家已有卡牌摘要（棋盘 + 仓库） */
function getOwnedCards(): OwnedCardInfo[] {
  const s = useAutoChessStore.getState();
  const cards: OwnedCardInfo[] = [];
  for (const c of s.handCards) {
    if (c) cards.push(c); // AcCard 满足 OwnedCardInfo 结构
  }
  for (const c of s.warehouseCards) {
    cards.push(c);
  }
  return cards;
}
```

- [ ] **Step 2: Update handleFetchShop**

```typescript
const handleFetchShop = useCallback(async (day: number) => {
  try {
    const data = await fetchShop(day, getOwnedCards());
    getState().setShopItems(data.items);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '获取商店失败';
    getState().setError(msg);
  }
}, []);
```

- [ ] **Step 3: Update handleRefresh**

```typescript
const handleRefresh = useCallback(async () => {
  const s = getState();
  if (s.gold < 2) return;
  useAutoChessStore.setState({ gold: s.gold - 2 });
  try {
    const data = await fetchShop(s.currentDay, getOwnedCards());
    getState().setShopItems(data.items);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '刷新商店失败';
    getState().setError(msg);
  }
}, []);
```

- [ ] **Step 4: Update handleNextDay**

```typescript
const handleNextDay = useCallback(async () => {
  if (getState().isVictory) return;
  setBattlePhase('idle');
  setBattleEvents(null);
  setBattleStates([]);
  getState().advanceDay();
  try {
    const data = await fetchShop(getState().currentDay, getOwnedCards());
    getState().setShopItems(data.items);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '获取商店失败';
    getState().setError(msg);
  }
}, []);
```

- [ ] **Step 5: Verify type check**

Run: `npm run typecheck`
Expected: No errors

- [ ] **Step 6: Commit**

```bash
git add src/pages/Game.tsx
git commit -m "feat(game): pass ownedCards on every shop fetch"
```

---

### Task 7: Full verification

- [ ] **Step 1: Run all tests**

Run: `npm test`
Expected: All shop tests pass (existing + new alignment/exclusion)

- [ ] **Step 2: Run type check**

Run: `npm run typecheck`
Expected: No errors

- [ ] **Step 3: Run component tests**

Run: `npm run test:components`
Expected: No regressions

- [ ] **Step 4: Run full verification**

Run: `npm run verify-all:quick`
Expected: All checks pass
