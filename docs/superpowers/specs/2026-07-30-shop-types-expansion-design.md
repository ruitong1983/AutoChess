# 商店店型扩展设计方案

> 扑克自走棋 — 新增 5 种店类型（奇偶/折扣/换色/换点）
>
> **日期：** 2026-07-30 | **状态：** 设计确认

## 🎯 目标

当前商店系统有 10 种店类型（8 购物 + 2 服务），覆盖花色/数值/星级三个维度。本次扩展新增 5 种店型，填补奇偶过滤、经济策略、花色/数值定向转化三个空白，使总店数达到 **15 种**（11 购物 + 4 服务）。

## 📐 新增店类型首览

| ID | 名称 | 图标 | 解锁 | 类别 | 规则 |
|----|------|:----:|:----:|:----:|------|
| `even` | 偶数店 | `2️⃣` | Day1 | 🛒 购物 | 数值 2,4,6,8,10,12,14 |
| `odd` | 奇数店 | `3️⃣` | Day1 | 🛒 购物 | 数值 3,5,7,9,11,13 |
| `sale` | 折扣店 | `🏷️` | Day1 | 🛒 购物 | 全卡池不限，每张 -1 金 |
| `recolor` | 换色店 | `🎨` | Day2 | 🔧 服务 | 保持数值，随机转花色 |
| `repoint` | 换点店 | `🔄` | Day2 | 🔧 服务 | 保持花色，随机转数值 |

## 🏪 购物类店详细设计

### 偶数店 (`even`)

| 属性 | 值 |
|------|-----|
| 解锁天数 | Day 1 |
| 数值限定 | 2, 4, 6, 8, 10, 12, 14（共 7 个数值） |
| 花色限定 | 无（全花色） |
| 星级规则 | 按天数概率 + 星级对齐 ✓ |
| 满星排除 | ✓ |
| 售价 | 正常（3g × 星级倍率） |

### 奇数店 (`odd`)

| 属性 | 值 |
|------|-----|
| 解锁天数 | Day 1 |
| 数值限定 | 3, 5, 7, 9, 11, 13（共 6 个数值） |
| 花色限定 | 无（全花色） |
| 星级规则 | 按天数概率 + 星级对齐 ✓ |
| 满星排除 | ✓ |
| 售价 | 正常（3g × 星级倍率） |

> 偶数比奇数多一个数值（14 vs 13），牌池差异极小，无需刻意平衡。

### 折扣店 (`sale`)

| 属性 | 值 |
|------|-----|
| 解锁天数 | Day 1 |
| 数值限定 | 无（全卡池 2-14 等概率） |
| 花色限定 | 无（全花色） |
| 星级规则 | 按天数概率 + 星级对齐 ✓ |
| 满星排除 | ✓ |
| 售价 | **每张 -1 金** |

**售价对照表：**

| 星级 | 正常售价 | 折扣价 |
|:----:|:--------:|:------:|
| ★ 黑铁 | 3g | **2g** |
| ★★ 白银 | 6g | **5g** |
| ★★★ 黄金 | 12g | **11g** |
| ★★★★ 彩虹 | 24g | **23g** |

> 折扣金额固定为 1g（不按倍率缩放），确保低星牌性价比突出，高星牌优惠绝对值和售价相比占比小，不破坏后期经济平衡。

## 🔧 服务类店详细设计

### 换色店 (`recolor`)

| 属性 | 值 |
|------|-----|
| 解锁天数 | Day 2 |
| 类别 | 服务店（非商品销售） |
| 功能 | 保持卡牌**数值不变**，随机转换为另一种花色 |
| 费用 | **2 金** |
| 次数限制 | 进店仅限 **1 次** |
| 不可回退 | ✓ 消耗原卡和金币，放弃结果也不退还 |

**算法：**

```
输入: card = { suit: ♥, number: 7, rank: ★ }
输出: card' = { suit: 随机(♠/♣/♦ 之一, 排除 ♥), number: 7, rank: ★ }
```

- 4 种花色中排除当前花色，剩余 3 种等概率随机
- 星级不变
- 结果卡的 ID 重新生成
- 满星排除不适用（服务店不生成商品）

**交互流程：**

1. 进入换色店，phase 为 `'shop'`
2. 显示 1 个空槽位 + "🎨 换色"按钮
3. 玩家从手牌/仓库拖一张牌到槽位（规则校验：牌是否存在）
4. 点击"换色" → 调用 `POST /api/shop/recolor`
5. 服务端校验：金币 ≥ 2 → 扣除金币 → 执行随机转花色 → 返回结果卡
6. 结果卡展示在商店格中，玩家点击领取（放入手牌/仓库），或放弃离开
7. 取卡或离开后执行 `leaveShop` 逻辑

### 换点店 (`repoint`)

| 属性 | 值 |
|------|-----|
| 解锁天数 | Day 2 |
| 类别 | 服务店（非商品销售） |
| 功能 | 保持卡牌**花色不变**，随机转换为另一个数值 |
| 费用 | **2 金** |
| 次数限制 | 进店仅限 **1 次** |
| 不可回退 | ✓ 消耗原卡和金币，放弃结果也不退还 |

**算法：**

```
输入: card = { suit: ♥, number: 7, rank: ★ }
输出: card' = { suit: ♥, number: 随机(2-14, 排除 7), rank: ★ }
```

- 数值 2-14 共 13 个值中排除当前值，剩余 12 个等概率随机
- 不受"全局 A 限 1 张"约束——换点店绕过此限制（否则后排 A 无法被换点）
- 星级不变
- 结果卡 ID 重新生成

> **为何不受「全局 A 限 1 张」约束？** 换点店消耗的是玩家自己的卡，新数值对应的是"空位"。若玩家已有 ♥A，其 ♥K 尝试换点到 A 不会受全局限制，因为这并非从商店购买 A。此规则与萃取/融合一致（服务店操作不触发购买限制）。

**交互流程：** 与换色店一致，仅按钮文本和 API 端点不同。

## 🎲 各店型解锁池与选择概率

### 解锁时间线

```
Day 1: red, black, small, medium, large, even, odd, sale          ← 8 种
Day 2: ↑ + silver, fuse, recolor, repoint                         ← 12 种
Day 3: ↑ + extract                                                ← 13 种
Day 5: ↑ + gold                                                   ← 14 种
Day 8: ↑ + rainbow                                                ← 15 种
```

### 选店算法（不变）

`getTodayOptions` 自动将新店纳入已解锁池，Day 2+ 排除昨日出现的店型避免重复。无需改动配对算法本身。

Day 1 有 8 种可选 → `C(8,2) = 28` 种配对组合，随天数增加复杂度上升，策略多样性提升。

## 📝 技术改动

### 改动文件清单

| # | 文件 | 改动 |
|---|------|------|
| 1 | `src/types/protocol.ts` | `ShopType` 扩展 |
| 2 | `src/server/shop-generator.ts` | `SHOP_TYPE_UNLOCK` + `SHOP_TYPE_RULES` + `SHOP_TYPE_HASH` 各 +5 |
| 3 | `src/server/shop-generator.ts` | `ShopTypeRule` 增加 `parity?` 和 `priceDiscount?` 字段 |
| 4 | `src/server/shop-generator.ts` | 新增 `recolorCard()` 和 `repointCard()` 纯函数 |
| 5 | `src/server/shop-generator.test.ts` | 新增偶数/奇数/折扣/换色/换点测试用例 |
| 6 | `src/server/index.ts` | 新增 `POST /api/shop/recolor` 和 `POST /api/shop/repoint` 路由 |
| 7 | `src/types/protocol.ts` | 新增 `RecolorRequest` / `RecolorResponse` / `RepointRequest` / `RepointResponse` 类型 |
| 8 | `src/components/ac-shop/AcShopPanel.tsx` | 换色/换点操作界面（复用萃取/融合的拖槽模式） |
| 9 | `docs/design.md` | 补充 §5.8.3 店型表 + §5.8.11 换色/换点店说明 |

### `ShopTypeRule` 扩展

```typescript
export interface ShopTypeRule {
  /** 花色过滤器 */
  suitFilter?: (suit: AcSuit) => boolean;
  /** 数值范围过滤器 */
  numberRange?: { min: AcNumber; max: AcNumber };
  /** 奇偶过滤器 */
  parity?: 'even' | 'odd';
  /** 是否固定星级 */
  fixedRank?: AcRank;
  /** 是否执行星级对齐 */
  enableAlignment?: boolean;
  /** 售价减免（折扣店专用） */
  priceDiscount?: number;
}
```

### 规则配置（新增）

```typescript
even:   { parity: 'even', enableAlignment: true },
odd:    { parity: 'odd', enableAlignment: true },
sale:   { enableAlignment: true, priceDiscount: 1 },
recolor: { enableAlignment: false },
repoint: { enableAlignment: false },
```

### API 端点（新增 2 个）

| 方法 | 路径 | 请求 | 响应 |
|:----:|:----:|:----:|:----:|
| POST | `/api/shop/recolor` | `{ card, ownedCards }` | `{ card: AcCard }` |
| POST | `/api/shop/repoint` | `{ card, ownedCards }` | `{ card: AcCard }` |

### 纯函数设计

```typescript
/** 换色：保持数值，随机转换花色 */
export function recolorCard(
  card: AcCard,
  rng: SeededRandom,
): AcCard {
  const currentSuit = card.suit;
  const otherSuits = ALL_SUITS.filter(s => s !== currentSuit);
  const newSuit = otherSuits[rng.nextInt(0, otherSuits.length - 1)];
  return {
    id: genId('recolor', newSuit, card.number),
    suit: newSuit,
    number: card.number,
    rank: card.rank,
  };
}

/** 换点：保持花色，随机转换数值 */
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

## ⚖️ 平衡性考量

| 店型 | 平衡性说明 |
|------|-----------|
| 偶数店 / 奇数店 | 牌池约全卡池一半，和红/黑店（半花色）等价，不造成优势 |
| 折扣店 | 每张 -1g，10 天最多省 6g（每天遇到 + 3张全买），相当于多 0.6 天收入，有限经济优势 |
| 换色店 | 特定阵容（如需要同花色触发流派）的定向调整工具，2g 成本抑制滥用 |
| 换点店 | 数值调整工具，2g 成本 + 随机性抑制滥用 |

## 🔒 不变的部分

- 已有 10 种店型的规则完全不改
- 选店配对算法（`getTodayOptions`、`pickTwo`）不变
- 星级对齐 / 满星排除逻辑不变
- 服务店基础交互模式（拖牌→确认→领取）不变
- 经济体系基础值（基准价 3g / 每日收入 10g / 刷新费 2g）不变
