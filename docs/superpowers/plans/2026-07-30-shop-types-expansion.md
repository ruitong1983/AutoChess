# 商店店型扩展 — 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 新增 5 种店类型（even/odd/sale/recolor/repoint），从 10 种扩展到 15 种

**Architecture:** 纯函数引擎层（shop-generator.ts）新增奇偶过滤/折扣/换色/换点逻辑 → protocol.ts 扩展类型 → Express 路由 → AcShopPanel UI。服务店（recolor/repoint）复用现有萃取/融合的交互模板。

**Tech Stack:** TypeScript strict, Express, React 18

## Global Constraints

- `ShopType` 是联合类型，protocol.ts 和 shop-generator.ts 两处同步更新
- 所有随机操作使用 `SeededRandom` + `deriveSeed` 保持确定性
- 服务店每次进店仅限 1 次操作，不可回退
- `recolor`/`repoint` API 收费校验在服务端路由层处理
- 前端服务店操作界面复制萃取/融合的拖槽模式，不新增独立组件

---

### Task 1: 扩展类型定义 — protocol.ts

**Files:**
- Modify: `src/types/protocol.ts`（ShopType 联合类型 + 新增 request/response 类型）

**Interfaces:**
- Produces: `ShopType` 扩展为包含 `'even' | 'odd' | 'sale' | 'recolor' | 'repoint'`
- Produces: `RecolorRequest` / `RecolorResponse` / `RepointRequest` / `RepointResponse`

- [ ] **Step 1: 修改 ShopType 联合类型**

在 `src/types/protocol.ts` 中修改 `ShopType` 定义：

```typescript
/** 店类型 ID */
export type ShopType = 'red' | 'black' | 'small' | 'medium' | 'large'
  | 'silver' | 'gold' | 'rainbow' | 'extract' | 'fuse'
  | 'even' | 'odd' | 'sale' | 'recolor' | 'repoint';
```

- [ ] **Step 2: 新增 Recolor/Repoint 请求/响应类型**

在 `FuseResponse` 之后追加：

```typescript
/** 换色请求 */
export interface RecolorRequest {
  card: AcCard;
  ownedCards: OwnedCardInfo[];
}

/** 换色响应 */
export interface RecolorResponse {
  card: AcCard;
}

/** 换点请求 */
export interface RepointRequest {
  card: AcCard;
  ownedCards: OwnedCardInfo[];
}

/** 换点响应 */
export interface RepointResponse {
  card: AcCard;
}
```

- [ ] **Step 3: 验证类型编译**

```bash
npm run typecheck
```

预期：新增类型无报错（ShopType 扩展可能在 shop-generator.ts 产生 Switch 穷举检查的临时错误，下一 task 修复）。

- [ ] **Step 4: Commit**

```bash
git add src/types/protocol.ts
git commit -m "feat(shop): add 5 new shop types to ShopType union + recolor/repoint API types"
```

---

### Task 2: 引擎层扩展 — shop-generator.ts（规则表 + 奇偶/折扣生成）

**Files:**
- Modify: `src/server/shop-generator.ts`
- Test: `src/server/shop-generator.test.ts`

**Interfaces:**
- Consumes: `ShopType`（已扩展）, `AcSuit`, `AcNumber`, `AcRank`, `OwnedCardInfo`
- Produces: 更新后的 `SHOP_TYPE_UNLOCK`, `SHOP_TYPE_RULES`, `SHOP_TYPE_HASH`
- Produces: `ShopTypeRule` 新增 `parity?` 和 `priceDiscount?` 字段
- Produces: `recolorCard()` / `repointCard()` 纯函数

- [ ] **Step 1: 扩展 ShopTypeRule 接口**

在 `src/server/shop-generator.ts` 的 `ShopTypeRule` 接口中添加两个可选字段：

```typescript
export interface ShopTypeRule {
  suitFilter?: (suit: AcSuit) => boolean;
  numberRange?: { min: AcNumber; max: AcNumber };
  /** 奇偶过滤器 */
  parity?: 'even' | 'odd';
  fixedRank?: AcRank;
  enableAlignment?: boolean;
  /** 售价减免（折扣店专用） */
  priceDiscount?: number;
}
```

- [ ] **Step 2: 更新 SHOP_TYPE_UNLOCK**

在 `SHOP_TYPE_UNLOCK` 中添加 5 条记录：

```typescript
export const SHOP_TYPE_UNLOCK: Record<ShopType, number> = {
  red: 1, black: 1, small: 1, medium: 1, large: 1,
  silver: 2, gold: 5, rainbow: 8,
  extract: 3, fuse: 2,
  even: 1, odd: 1, sale: 1,        // Day 1 解锁
  recolor: 2, repoint: 2,           // Day 2 解锁
};
```

- [ ] **Step 3: 更新 SHOP_TYPE_RULES**

添加 5 条规则配置：

```typescript
export const SHOP_TYPE_RULES: Record<ShopType, ShopTypeRule> = {
  red:     { suitFilter: s => s === AcSuit.HEART || s === AcSuit.DIAMOND, enableAlignment: true },
  black:   { suitFilter: s => s === AcSuit.SPADE || s === AcSuit.CLUB, enableAlignment: true },
  small:   { numberRange: { min: 2 as AcNumber, max: 6 as AcNumber }, enableAlignment: true },
  medium:  { numberRange: { min: 6 as AcNumber, max: 10 as AcNumber }, enableAlignment: true },
  large:   { numberRange: { min: 10 as AcNumber, max: 14 as AcNumber }, enableAlignment: true },
  silver:  { fixedRank: AcRank.SILVER, enableAlignment: false },
  gold:    { fixedRank: AcRank.GOLD, enableAlignment: false },
  rainbow: { fixedRank: AcRank.RAINBOW, enableAlignment: false },
  extract: { enableAlignment: false },
  fuse:    { enableAlignment: false },
  // ── 新增 ──
  even:    { parity: 'even', enableAlignment: true },
  odd:     { parity: 'odd', enableAlignment: true },
  sale:    { enableAlignment: true, priceDiscount: 1 },
  recolor: { enableAlignment: false },
  repoint: { enableAlignment: false },
};
```

- [ ] **Step 4: 更新 SHOP_TYPE_HASH**

```typescript
const SHOP_TYPE_HASH: Record<ShopType, number> = {
  red: 11, black: 13, small: 17, medium: 19, large: 23,
  silver: 29, gold: 31, rainbow: 37, extract: 41, fuse: 43,
  even: 47, odd: 53, sale: 59, recolor: 61, repoint: 67,
};
```

- [ ] **Step 5: 修改 generateCardForType 应用奇偶过滤**

在 `generateCardForType` 函数中，在数值选择后插入奇偶检查逻辑。找到现有的 numberRange 逻辑块，在其后添加：

```typescript
function generateCardForType(...): AcCard {
  for (let attempt = 0; attempt < 52; attempt++) {
    let number: AcNumber;
    if (rule.numberRange) {
      const range = rule.numberRange.max - rule.numberRange.min + 1;
      number = (rule.numberRange.min + Math.floor(rng.next() * range)) as AcNumber;
    } else if (rule.parity) {
      // 奇偶过滤：从符合条件的数值中随机选
      const eligible = ALL_NUMBERS.filter(n => {
        if (rule.parity === 'even') return n % 2 === 0;
        return n % 2 === 1;
      });
      number = eligible[rng.nextInt(0, eligible.length - 1)];
    } else {
      number = ALL_NUMBERS[rng.nextInt(0, ALL_NUMBERS.length - 1)];
    }
    // ... 后续花色选择、去重、星级逻辑不变
  }
}
```

- [ ] **Step 6: 应用折扣店售价减免**

在 `generateShopByType` 函数的循环底部，生成 `ShopItem` 之前插入折扣逻辑。找到生成 price 的代码行：

```typescript
// 在 const price = calcCardPrice(card); 之后添加：
const price = calcCardPrice(card) - (rule.priceDiscount ?? 0);
```

确保 `price` 不会低于 1（防止折扣店出现 0 金卡）：

```typescript
const finalPrice = Math.max(1, price);
```

即最终结果：

```typescript
const price = Math.max(1, calcCardPrice(card) - (rule.priceDiscount ?? 0));
items.push({ card, price });
```

- [ ] **Step 7: 新增 recolorCard() 和 repointCard() 纯函数**

在 `fuseCards()` 函数之后追加：

```typescript
/** 换色：保持数值不变，随机转换花色 */
export function recolorCard(
  card: AcCard,
  rng: SeededRandom,
): AcCard {
  const otherSuits = ALL_SUITS.filter(s => s !== card.suit);
  const newSuit = otherSuits[rng.nextInt(0, otherSuits.length - 1)];
  return {
    id: genId('recolor', newSuit, card.number),
    suit: newSuit,
    number: card.number,
    rank: card.rank,
  };
}

/** 换点：保持花色不变，随机转换数值 */
export function repointCard(
  card: AcCard,
  rng: SeededRandom,
): AcCard {
  const otherNumbers = ALL_NUMBERS.filter(n => n !== card.number);
  const newNumber = otherNumbers[rng.nextInt(0, otherNumbers.length - 1)];
  return {
    id: genId('repoint', card.suit, newNumber),
    suit: card.suit,
    number: newNumber,
    rank: card.rank,
  };
}
```

同时更新文件顶部的 export 列表（已通过命名 export 自动暴露，无需修改导出声明，但需要在测试文件中导入新的函数）。

- [ ] **Step 8: 验证类型编译**

```bash
npm run typecheck
```

预期：无类型错误。

- [ ] **Step 9: Commit**

```bash
git add src/server/shop-generator.ts
git commit -m "feat(shop): add even/odd/sale/recolor/repoint shop type rules and engine functions"
```

---

### Task 3: 引擎测试 — shop-generator.test.ts

**Files:**
- Modify: `src/server/shop-generator.test.ts`

**Interfaces:**
- Tests `generateShopByType` for even/odd/sale rules
- Tests `recolorCard()` / `repointCard()` pure functions
- Tests `getUnlockedShops` / `getTodayOptions` for new shop types

- [ ] **Step 1: 更新 import 行**

在文件顶部导入新函数：

```typescript
import { generateShop, calcCardPrice, calcSellPrice, SHOP_BASE_PRICE,
  getTodayOptions, getUnlockedShops, generateShopByType,
  extractCard, fuseCards, recolorCard, repointCard } from './shop-generator.js';
```

- [ ] **Step 2: 新增偶数店测试**

在 `generateShopByType` 的 `describe` 块中追加（红牌店测试之后）：

```typescript
it('偶数店仅出偶数数值 2,4,6,8,10,12,14', () => {
  const shop = generateShopByType(5, 'even', [], 42);
  assert.strictEqual(shop.length, 3);
  for (const item of shop) {
    assert.strictEqual(item.card.number % 2, 0,
      `偶数店不应出现奇数 ${item.card.number}`);
  }
});
```

- [ ] **Step 3: 新增奇数店测试**

```typescript
it('奇数店仅出奇数数值 3,5,7,9,11,13', () => {
  const shop = generateShopByType(5, 'odd', [], 42);
  assert.strictEqual(shop.length, 3);
  for (const item of shop) {
    assert.strictEqual(item.card.number % 2, 1,
      `奇数店不应出现偶数 ${item.card.number}`);
  }
});
```

- [ ] **Step 4: 新增折扣店测试**

```typescript
it('折扣店每张便宜 1 金', () => {
  const shop = generateShopByType(5, 'sale', [], 42);
  assert.strictEqual(shop.length, 3);
  for (const item of shop) {
    const normalPrice = calcCardPrice(item.card);
    assert.strictEqual(item.price, Math.max(1, normalPrice - 1),
      `折扣店价格应为 ${normalPrice - 1}，实际 ${item.price}`);
  }
});

it('折扣店 ★ 黑铁牌售价 2 金（3-1=2）', () => {
  // 用固定种子确保有 IRON 牌
  for (let seed = 1; seed <= 50; seed++) {
    const shop = generateShopByType(1, 'sale', [], seed);
    const ironCards = shop.filter(i => i.card.rank === AcRank.IRON);
    if (ironCards.length > 0) {
      for (const item of ironCards) {
        assert.strictEqual(item.price, 2,
          `折扣 IRON 应为 2g，实际 ${item.price}`);
      }
      break;
    }
  }
});
```

- [ ] **Step 5: 新增换色店测试**

在 `fuseCards` 测试块后追加新的 `describe` 块：

```typescript
describe('recolorCard', () => {
  it('保持数值不变', () => {
    const card = mockCard(AcSuit.HEART, 7, AcRank.SILVER);
    const rng = new SeededRandom(42);
    const result = recolorCard(card, rng);
    assert.strictEqual(result.number, 7);
    assert.strictEqual(result.rank, AcRank.SILVER);
  });

  it('花色变为不同于原花色的另一种', () => {
    // 用 100 个种子验证转出的花色永远不会等于原花色
    for (let seed = 1; seed <= 100; seed++) {
      const card = mockCard(AcSuit.SPADE, 10, AcRank.IRON);
      const rng = new SeededRandom(seed);
      const result = recolorCard(card, rng);
      assert.notStrictEqual(result.suit, AcSuit.SPADE,
        `种子 ${seed}: 花色不应保持 ♠ 不变`);
      assert.ok([AcSuit.HEART, AcSuit.DIAMOND, AcSuit.CLUB].includes(result.suit),
        `种子 ${seed}: 无效花色 ${result.suit}`);
    }
  });

  it('确定种子产生确定结果', () => {
    const card = mockCard(AcSuit.CLUB, 5, AcRank.GOLD);
    const r1 = recolorCard(card, new SeededRandom(12345));
    const r2 = recolorCard(card, new SeededRandom(12345));
    assert.strictEqual(r1.suit, r2.suit);
    assert.strictEqual(r1.number, r2.number);
    assert.strictEqual(r1.rank, r2.rank);
  });
});
```

- [ ] **Step 6: 新增换点店测试**

```typescript
describe('repointCard', () => {
  it('保持花色不变', () => {
    const card = mockCard(AcSuit.HEART, 7, AcRank.SILVER);
    const rng = new SeededRandom(42);
    const result = repointCard(card, rng);
    assert.strictEqual(result.suit, AcSuit.HEART);
    assert.strictEqual(result.rank, AcRank.SILVER);
  });

  it('数值变为不同于原数值的另一个', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const card = mockCard(AcSuit.DIAMOND, 8, AcRank.IRON);
      const rng = new SeededRandom(seed);
      const result = repointCard(card, rng);
      assert.notStrictEqual(result.number, 8,
        `种子 ${seed}: 数值不应保持 8 不变`);
      assert.ok(result.number >= 2 && result.number <= 14,
        `种子 ${seed}: 无效数值 ${result.number}`);
    }
  });

  it('确定种子产生确定结果', () => {
    const card = mockCard(AcSuit.SPADE, 14, AcRank.RAINBOW);
    const r1 = repointCard(card, new SeededRandom(9999));
    const r2 = repointCard(card, new SeededRandom(9999));
    assert.strictEqual(r1.suit, r2.suit);
    assert.strictEqual(r1.number, r2.number);
    assert.strictEqual(r1.rank, r2.rank);
  });
});
```

- [ ] **Step 7: 新增解锁测试**

在已有的 `ShopType unlock for extract/fuse` describe 块中追加：

```typescript
it('even/odd/sale 第 1 天解锁', () => {
  const day1 = getUnlockedShops(1);
  assert.ok(day1.includes('even'), 'Day1 应解锁 even');
  assert.ok(day1.includes('odd'), 'Day1 应解锁 odd');
  assert.ok(day1.includes('sale'), 'Day1 应解锁 sale');
});

it('recolor/repoint 第 2 天解锁', () => {
  const day1 = getUnlockedShops(1);
  assert.ok(!day1.includes('recolor'), 'Day1 不应解锁 recolor');
  assert.ok(!day1.includes('repoint'), 'Day1 不应解锁 repoint');
  const day2 = getUnlockedShops(2);
  assert.ok(day2.includes('recolor'), 'Day2 应解锁 recolor');
  assert.ok(day2.includes('repoint'), 'Day2 应解锁 repoint');
});
```

- [ ] **Step 8: 跑全部测试**

```bash
npm test -- --test-name-pattern="shop-generator"
```

预期：全部通过。

- [ ] **Step 9: Commit**

```bash
git add src/server/shop-generator.test.ts
git commit -m "test(shop): add tests for even/odd/sale/recolor/repoint shop types"
```

---

### Task 4: 服务端路由 — index.ts

**Files:**
- Modify: `src/server/index.ts`

**Interfaces:**
- Consumes: `recolorCard()`, `repointCard()`, `RecolorRequest`, `RepointRequest`
- Produces: `POST /api/shop/recolor` + `POST /api/shop/repoint` 路由

- [ ] **Step 1: 更新 import**

在 import 行中添加 `recolorCard` 和 `repointCard`：

```typescript
import { generateShop, getTodayOptions, generateShopByType,
  extractCard, fuseCards, recolorCard, repointCard } from './shop-generator.js';
```

在类型 import 中添加 `RecolorRequest` 和 `RepointRequest`：

```typescript
import type { ShopRequestBody, ShopOptionsRequest, ShopOptionsResponse,
  ShopGenerateRequest, ExtractRequest, FuseRequest,
  RecolorRequest, RepointRequest } from '../types/protocol.js';
```

- [ ] **Step 2: 更新 SHOP_TYPE_SEED**

添加 5 个新店型的种子：

```typescript
const SHOP_TYPE_SEED: Record<string, number> = {
  red: 11, black: 13, small: 17, medium: 19, large: 23,
  silver: 29, gold: 31, rainbow: 37, extract: 41, fuse: 43,
  even: 47, odd: 53, sale: 59, recolor: 61, repoint: 67,
};
```

- [ ] **Step 3: 添加换色 API 路由**

在融合路由 `app.post('/api/shop/fuse', ...)` 之后追加：

```typescript
/** 换色：保持数值，随机转花色 */
app.post('/api/shop/recolor', (req, res) => {
  try {
    const { card, ownedCards } = req.body as RecolorRequest;
    if (!card || !card.suit || !card.number || !card.rank) {
      res.status(400).json({ error: '缺少卡牌信息' });
      return;
    }
    const rng = new SeededRandom();
    const result = recolorCard(card, rng);
    res.json({ card: result });
  } catch (e: unknown) {
    res.status(500).json({ error: e instanceof Error ? e.message : String(e) });
  }
});
```

- [ ] **Step 4: 添加换点 API 路由**

```typescript
/** 换点：保持花色，随机转数值 */
app.post('/api/shop/repoint', (req, res) => {
  try {
    const { card, ownedCards } = req.body as RepointRequest;
    if (!card || !card.suit || !card.number || !card.rank) {
      res.status(400).json({ error: '缺少卡牌信息' });
      return;
    }
    const rng = new SeededRandom();
    const result = repointCard(card, rng);
    res.json({ card: result });
  } catch (e: unknown) {
    res.status(500).json({ error: e instanceof Error ? e.message : String(e) });
  }
});
```

- [ ] **Step 5: 验证编译 + 启动测试**

```bash
npm run typecheck
```

- [ ] **Step 6: Commit**

```bash
git add src/server/index.ts
git commit -m "feat(server): add POST /api/shop/recolor and /api/shop/repoint routes"
```

---

### Task 5: 前端 API 层 — api.ts

**Files:**
- Modify: `src/services/api.ts`

**Interfaces:**
- Consumes: `RecolorRequest`, `RepointRequest`, `AcCard`, `OwnedCardInfo`
- Produces: `recolorCard()` / `repointCard()` API 调用函数（返回 `RecolorResponse` / `RepointResponse`）

- [ ] **Step 1: 查看当前 API 层 extract/fuse 调用模式**

```bash
grep -n "extract\|fuse\|fetchExtract\|fetchFuse" src/services/api.ts
```

参考现有模式，在 extract/fuse 的 API 调用旁追加以下函数：

```typescript
/** 换色 API */
export async function recolorCard(card: AcCard, ownedCards: OwnedCardInfo[]): Promise<RecolorResponse> {
  const res = await fetch(`${API_BASE}/shop/recolor`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ card, ownedCards }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || '换色失败');
  }
  return res.json();
}

/** 换点 API */
export async function repointCard(card: AcCard, ownedCards: OwnedCardInfo[]): Promise<RepointResponse> {
  const res = await fetch(`${API_BASE}/shop/repoint`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ card, ownedCards }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || '换点失败');
  }
  return res.json();
}
```

- [ ] **Step 2: 提交**

```bash
git add src/services/api.ts
git commit -m "feat(api): add recolorCard and repointCard API calls"
```

---

### Task 6: 前端 UI — AcShopPanel.tsx

**Files:**
- Modify: `src/components/ac-shop/AcShopPanel.tsx`

**Interfaces:**
- Consumes: `shopType === 'recolor'` / `'repoint'` 渲染服务操作界面
- Uses: `onRecolor(card)` / `onRepoint(card)` 回调

- [ ] **Step 1: 添加商店信息配置**

在 `SHOP_INFO` 中添加 5 条新店的信息：

```typescript
const SHOP_INFO: Record<ShopType, { icon: string; name: string; desc: string }> = {
  // ... 原有项
  even:    { icon: '2️⃣', name: '偶数店', desc: '仅偶数 2,4,6,8,10,12,14' },
  odd:     { icon: '3️⃣', name: '奇数店', desc: '仅奇数 3,5,7,9,11,13' },
  sale:    { icon: '🏷️', name: '折扣店', desc: '全卡池，每张 -1 金' },
  recolor: { icon: '🎨', name: '换色店', desc: '保持数值，随机转花色' },
  repoint: { icon: '🔄', name: '换点店', desc: '保持花色，随机转数值' },
};
```

- [ ] **Step 2: 添加换色/换点内部状态**

在现有的 `extractSlot` / `fuseSlots` state 旁添加：

```typescript
/** 换色槽位 */
const [recolorSlot, setRecolorSlot] = useState<SlotEntry | null>(null);
/** 换点槽位 */
const [repointSlot, setRepointSlot] = useState<SlotEntry | null>(null);
```

- [ ] **Step 3: 添加 Props 回调类型**

在 `AcShopPanelProps` 接口中添加 `onRecolor` 和 `onRepoint` 回调：

```typescript
export interface AcShopPanelProps {
  // ... 原有 props
  onRecolor?: (card: AcCard) => void;
  onRepoint?: (card: AcCard) => void;
  // 注意：复用 onExtract / onFuse 已有的 isTransforming 状态
}
```

- [ ] **Step 4: 添加验证逻辑**

在 `canExtract` / `canFuse` 验证旁添加：

```typescript
const canRecolor = recolorSlot !== null
  && gold >= 2   // 换色费 2 金
  && !isTransforming;

const canRepoint = repointSlot !== null
  && gold >= 2   // 换点费 2 金
  && !isTransforming;

const recolorDisabledReason = recolorSlot
  ? gold < 2
    ? '金币不足（需 2 金）'
    : ''
  : '请拖入卡牌';

const repointDisabledReason = repointSlot
  ? gold < 2
    ? '金币不足（需 2 金）'
    : ''
  : '请拖入卡牌';
```

- [ ] **Step 5: 添加拖放处理**

在 `handleExtractSlotDrop` / `handleFuseSlotDrop` 旁添加：

```typescript
const handleRecolorSlotDrop = (e: React.DragEvent) => {
  e.preventDefault();
  const data = e.dataTransfer.getData('text/plain');
  if (!data) return;
  try {
    const parsed = JSON.parse(data) as SlotEntry;
    // 换色店只需 1 张牌
    setRecolorSlot(parsed);
  } catch { /* ignore */ }
};

const handleRepointSlotDrop = (e: React.DragEvent) => {
  e.preventDefault();
  const data = e.dataTransfer.getData('text/plain');
  if (!data) return;
  try {
    const parsed = JSON.parse(data) as SlotEntry;
    setRepointSlot(parsed);
  } catch { /* ignore */ }
};

const handleClearRecolorSlot = () => setRecolorSlot(null);
const handleClearRepointSlot = () => setRepointSlot(null);
```

- [ ] **Step 6: 添加执行函数**

```typescript
const handleDoRecolor = () => {
  if (!canRecolor || !recolorSlot || !onRecolor) return;
  onRecolor(recolorSlot.card);
};

const handleDoRepoint = () => {
  if (!canRepoint || !repointSlot || !onRepoint) return;
  onRepoint(repointSlot.card);
};
```

- [ ] **Step 7: 添加换色操作界面渲染**

在 `extract` 操作界面渲染块（`if (shopType === 'extract' && !resultCards)`）之后、`fuse` 渲染块之前插入：

```tsx
// ── 换色 操作界面 ──────────────────────────────
if (shopType === 'recolor' && !resultCards) {
  return (
    <div className={`ac-section ac-shop ac-shop--operation ${isTransforming ? 'is-transforming' : ''}`}>
      {/* 标题栏 */}
      <div className="ac-shop__op-header">
        <AcCardSlot card={null} size="small" />
        <div className="ac-shop__op-title">
          <h3>🎨 换色店</h3>
          <p className="ac-shop__op-desc">放入一张牌，保持数值不变，随机转换花色</p>
        </div>
      </div>

      {/* 换色槽位 */}
      <div className="ac-shop__op-slots">
        <div
          className={`ac-shop__op-slot ${recolorSlot ? 'is-filled' : ''}`}
          onDragOver={handleSlotDragOver}
          onDrop={handleRecolorSlotDrop}
          onClick={recolorSlot ? handleClearRecolorSlot : undefined}
          title={recolorSlot ? '点击取消' : '拖入卡牌'}
        >
          {recolorSlot ? (
            <div className="ac-shop__op-slot-card">
              <AcCardSlot card={recolorSlot.card} />
              <span className="ac-shop__op-slot-remove" onClick={handleClearRecolorSlot}>✕</span>
            </div>
          ) : (
            <div className="ac-shop__op-slot-empty">拖入卡牌</div>
          )}
        </div>
      </div>

      {/* 操作按钮 */}
      <div className="ac-shop__op-actions">
        {recolorSlot && (
          <div className="ac-shop__op-fee">
            费用：🪙2
          </div>
        )}
        <button
          className="ac-btn"
          disabled={!canRecolor}
          onClick={handleDoRecolor}
        >
          {isTransforming ? '✨ 换色中...' : '🎨 换色'}
        </button>
        {!canRecolor && recolorSlot && recolorDisabledReason && (
          <div className="ac-shop__op-reason">{recolorDisabledReason}</div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 8: 添加换点操作界面渲染**

在 `recolor` 渲染块后、`fuse` 渲染块前插入：

```tsx
// ── 换点 操作界面 ──────────────────────────────
if (shopType === 'repoint' && !resultCards) {
  return (
    <div className={`ac-section ac-shop ac-shop--operation ${isTransforming ? 'is-transforming' : ''}`}>
      {/* 标题栏 */}
      <div className="ac-shop__op-header">
        <AcCardSlot card={null} size="small" />
        <div className="ac-shop__op-title">
          <h3>🔄 换点店</h3>
          <p className="ac-shop__op-desc">放入一张牌，保持花色不变，随机转换数值</p>
        </div>
      </div>

      {/* 换点槽位 */}
      <div className="ac-shop__op-slots">
        <div
          className={`ac-shop__op-slot ${repointSlot ? 'is-filled' : ''}`}
          onDragOver={handleSlotDragOver}
          onDrop={handleRepointSlotDrop}
          onClick={repointSlot ? handleClearRepointSlot : undefined}
          title={repointSlot ? '点击取消' : '拖入卡牌'}
        >
          {repointSlot ? (
            <div className="ac-shop__op-slot-card">
              <AcCardSlot card={repointSlot.card} />
              <span className="ac-shop__op-slot-remove" onClick={handleClearRepointSlot}>✕</span>
            </div>
          ) : (
            <div className="ac-shop__op-slot-empty">拖入卡牌</div>
          )}
        </div>
      </div>

      {/* 操作按钮 */}
      <div className="ac-shop__op-actions">
        {repointSlot && (
          <div className="ac-shop__op-fee">
            费用：🪙2
          </div>
        )}
        <button
          className="ac-btn"
          disabled={!canRepoint}
          onClick={handleDoRepoint}
        >
          {isTransforming ? '✨ 换点中...' : '🔄 换点'}
        </button>
        {!canRepoint && repointSlot && repointDisabledReason && (
          <div className="ac-shop__op-reason">{repointDisabledReason}</div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 9: 查看 Game.tsx 中 AcShopPanel 使用模式**

```bash
grep -n "AcShopPanel\|onExtract\|onFuse\|onTakeResult\|extractResult\|fuseResult\|isTransforming" src/pages/Game.tsx
```

观察已有的 extract/fuse 绑定模式：
- Game.tsx 中有 `extractResult` / `fuseResult` 状态、`isTransforming` 状态
- `removeCardById(cardId)` 用于从手牌或仓库移除卡牌
- `addCardToPlayer(card)` 用于将结果卡放入手牌/仓库
- `getOwnedCards()` 用于构建 OwnedCardInfo[]
- 服务店操作直接用 `useCallback` 而不是 `useGameAction`

- [ ] **Step 10: 在 Game.tsx 中新增 recolor/repoint 状态和处理器**

在 `fuseResult` 状态旁添加：

```typescript
// ─── 换色/换点 状态 ────────────────────────────
const [recolorResult, setRecolorResult] = useState<AcCard[] | null>(null);
const [repointResult, setRepointResult] = useState<AcCard[] | null>(null);
```

在 `removeCardById` 附近添加换色/换点处理器（参考 `handleExtract` 模式）：

```typescript
/** 换色操作 */
const handleRecolor = useCallback(async (card: AcCard) => {
  const recolorBefore = gameLogger.captureState(getState);
  setIsTransforming(true);
  try {
    const result = await recolorCard({ card, ownedCards: getOwnedCards() });
    const currentGold = useAutoChessStore.getState().gold;
    useAutoChessStore.setState({ gold: currentGold - 2 }); // 换色费 2g
    removeCardById(card.id);
    setRecolorResult(result ? [result.card] : null);
    if (result) {
      gameLogger.log('shop:recolor', `换色 ${formatCard(card)} → ${formatCard(result.card)}`,
        { originalCard: formatCard(card), resultCard: formatCard(result.card), fee: 2 },
        recolorBefore, gameLogger.captureState(getState));
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : '换色失败';
    useAutoChessStore.getState().setError(msg);
    gameLogger.log('error:api', `换色失败: ${msg}`, { error: msg, card: formatCard(card) },
      recolorBefore, gameLogger.captureState(getState));
  } finally {
    setIsTransforming(false);
  }
}, [removeCardById]);

/** 换点操作 */
const handleRepoint = useCallback(async (card: AcCard) => {
  const repointBefore = gameLogger.captureState(getState);
  setIsTransforming(true);
  try {
    const result = await repointCard({ card, ownedCards: getOwnedCards() });
    const currentGold = useAutoChessStore.getState().gold;
    useAutoChessStore.setState({ gold: currentGold - 2 }); // 换点费 2g
    removeCardById(card.id);
    setRepointResult(result ? [result.card] : null);
    if (result) {
      gameLogger.log('shop:repoint', `换点 ${formatCard(card)} → ${formatCard(result.card)}`,
        { originalCard: formatCard(card), resultCard: formatCard(result.card), fee: 2 },
        repointBefore, gameLogger.captureState(getState));
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : '换点失败';
    useAutoChessStore.getState().setError(msg);
    gameLogger.log('error:api', `换点失败: ${msg}`, { error: msg, card: formatCard(card) },
      repointBefore, gameLogger.captureState(getState));
  } finally {
    setIsTransforming(false);
  }
}, [removeCardById]);

/** 领取换色结果卡 */
const handleTakeRecolorResult = useCallback((idx: number) => {
  if (!recolorResult) return;
  const card = recolorResult[idx];
  if (addCardToPlayer(card)) {
    setRecolorResult(null);
  } else {
    useAutoChessStore.getState().setError('没有空位');
  }
}, [recolorResult, addCardToPlayer]);

/** 领取换点结果卡 */
const handleTakeRepointResult = useCallback((idx: number) => {
  if (!repointResult) return;
  const card = repointResult[idx];
  if (addCardToPlayer(card)) {
    setRepointResult(null);
  } else {
    useAutoChessStore.getState().setError('没有空位');
  }
}, [repointResult, addCardToPlayer]);
```

在 `handleLeaveShop` 的 reset 中补充：

```typescript
const handleLeaveShop = useCallback(() => {
  // ...
  setExtractResult(null);
  setFuseResult(null);
  setRecolorResult(null);  // 新增
  setRepointResult(null);  // 新增
  // ...
}, [...]);
```

在 AcShopPanel 的 `resultCards` 逻辑中合并换色/换点结果：

```typescript
// 计算当前显示的结果 cards
const currentResultCards = extractResult ?? fuseResult ?? recolorResult ?? repointResult ?? undefined;

// 计算 onTakeResult 回调
const currentOnTakeResult = store.shopType === 'extract' ? handleTakeExtractResult
  : store.shopType === 'fuse' ? handleTakeFuseResult
  : store.shopType === 'recolor' ? handleTakeRecolorResult
  : store.shopType === 'repoint' ? handleTakeRepointResult
  : undefined;
```

添加到 AcShopPanel props 中：

```typescript
<AcShopPanel
  // ... 原有 props
  onRecolor={handleRecolor}
  onRepoint={handleRepoint}
  isTransforming={isTransforming}
  resultCards={currentResultCards}
  onTakeResult={currentOnTakeResult}
/>
```

- [ ] **Step 11: 验证编译**

```bash
npm run typecheck
```

- [ ] **Step 12: Commit**

```bash
git add src/components/ac-shop/AcShopPanel.tsx src/pages/Game.tsx src/services/api.ts
git commit -m "feat(ui): add recolor/repoint service shop UI with drag-drop interaction"
```

---

### Task 7: 文档同步 — design.md

**Files:**
- Modify: `docs/design.md`

- [ ] **Step 1: 更新 §5.8.3 店类型一览表**

在现有店类型表中新增 5 行：

```
| `even` | `2️⃣` | 偶数店 | 无 | 2,4,6,8,10,12,14 | 按天数+对齐 | Day1 | 购物类 |
| `odd` | `3️⃣` | 奇数店 | 无 | 3,5,7,9,11,13 | 按天数+对齐 | Day1 | 购物类 |
| `sale` | `🏷️` | 折扣店 | 无 | 无 | 按天数+对齐，**每张-1金** | Day1 | 购物类 |
| `recolor` | `🎨` | 换色店 | — | — | 服务（不售商品） | Day2 | 服务类 |
| `repoint` | `🔄` | 换点店 | — | — | 服务（不售商品） | Day2 | 服务类 |
```

- [ ] **Step 2: 更新 §5.8.4 配对算法中的 ShopType 定义**

```typescript
type ShopType = 'red' | 'black' | 'small' | 'medium' | 'large'
  | 'silver' | 'gold' | 'rainbow' | 'extract' | 'fuse'
  | 'even' | 'odd' | 'sale' | 'recolor' | 'repoint';
```

- [ ] **Step 3: 更新 §5.8.4 的解锁表**

```typescript
const SHOP_TYPE_UNLOCK: Record<ShopType, number> = {
  red: 1, black: 1, small: 1, medium: 1, large: 1,
  silver: 2, gold: 5, rainbow: 8, extract: 3, fuse: 2,
  even: 1, odd: 1, sale: 1, recolor: 2, repoint: 2,
};
```

- [ ] **Step 4: 新增 §5.8.11 换色/换点店说明**

参考 spec 文档中的 `🔧 服务类店详细设计` 部分，在 §5.8.10（如已有）之后追加 §5.8.11。

- [ ] **Step 5: 同步 §5.8.7 API 表**

在现有 API 表中追加：

```
| POST | `/api/shop/recolor` | `{ card, ownedCards }` | `{ card }` | 换色 | 2 |
| POST | `/api/shop/repoint` | `{ card, ownedCards }` | `{ card }` | 换点 | 2 |
```

- [ ] **Step 6: Commit**

```bash
git add docs/design.md
git commit -m "docs: update shop types table and add recolor/repoint section in design.md"
```

---

### Task 8: 全量验证

**Files:** 无

- [ ] **Step 1: 运行完整验证管道**

```bash
npm run verify-all:quick
```

预期：typecheck + test + components 全部通过。

- [ ] **Step 2: 最终集成测试启动**

```bash
npm run dev:all
```

手动快速验证：
1. 进入 Day 1 商店，观察选店选项中是否出现 `even`/`odd`/`sale`
2. 进入偶数店，确认只出偶数牌
3. 进入折扣店，确认价格比正常少 1g
4. 在 Day 2+ 观察选店中是否出现 `recolor`/`repoint`
5. 进入换色店，拖一张牌验证换色
6. 进入换点店，拖一张牌验证换点

- [ ] **Step 3: 最终 Commit（如有修复）**

```bash
git commit -m "chore: final adjustments after integration verification"
```
