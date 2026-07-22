# 商店星级对齐方案

> 扑克自走棋 — 商店卡牌星级对齐玩家已有卡牌

## 🎯 目标

商店出售或刷新卡牌前，扫描玩家拥有的卡牌（棋盘区 + 仓库区），实现两条规则：

1. **星级对齐**：商店牌如果与玩家已有牌同花色同数值，星级升到玩家该牌型的最高星级，售价随之上涨
2. **满星排除**：玩家已有 ★★★★ 彩虹的牌型，商店不再出售该牌，自动换一张不同的牌

方便玩家购买后直接触发合成。

## 📐 算法

### 输入

- `day`: 当前天数
- `rngSeed`: 随机种子
- `ownedCards`: 玩家拥有的卡牌摘要 `{suit, number, rank}[]`（棋盘 + 仓库，去重取最高星级）

### 处理流程

```
ownedCards 遍历
  ├─ rank ≥ 8 (★★★★) → 加入 排除集 excludedTypes
  └─ rank < 8  → 加入 对齐映射 rankAlignMap ← 取最高值

5 轮生成:
  1. generateCard() → {suit, number, rank}
  2. {suit-number} ∈ excludedTypes? → 重 roll（最多 52 次）
  3. {suit-number} ∈ rankAlignMap? → rank = rankAlignMap 值，price 重算
  4. 加入 ShopItem[]
```

### 输出

`ShopItem[]` — 与现有接口一致，但 rank/price 已调整

### 边界处理

| 情况 | 行为 |
|------|------|
| 玩家无匹配牌型 | 不变，保留生成时的星级 |
| 商店牌星级已 ≥ 对齐值 | 不变（不降级） |
| 对齐后到达 ★★★（rank=4） | 正常，购买后可合成至 ★★★★（排除只在生成前检查） |
| 重 roll 超过 52 次后仍冲突 | 安全回退，返回最后生成的牌 |
| 玩家手牌或仓库为 null/空 | 无对齐，无排除，原样返回 |

## 📡 接口变更

### 请求

```typescript
// POST /api/auto-chess/shop
// Content-Type: application/json

{
  "day": 5,
  "ownedCards": [
    { "suit": "heart", "number": 7, "rank": 2 },
    { "suit": "spade", "number": 14, "rank": 8 }
  ]
}
```

### 响应

不变（与现有 `ShopResponse` 一致）：

```typescript
{
  "items": ShopItem[]  // 5 件商品，rank/price 已调整
}
```

## 📁 改动清单

| # | 文件 | 改动 |
|---|------|------|
| 1 | `src/server/shop-generator.ts` | `generateShop()` 增加 `ownedCards` 参数，实现排除 + 对齐逻辑 |
| 2 | `src/server/index.ts` | 商店路由 `GET /:day` → `POST /`，从 body 读取 `ownedCards` |
| 3 | `src/services/api.ts` | `fetchShop()` 改为 POST，传 `{ day, ownedCards }` |
| 4 | `src/pages/Game.tsx` | 三处调用 `fetchShop` 处传入手牌+仓库卡牌摘要 |
| 5 | `src/server/shop-generator.test.ts` | 新增「满星排除」「星级对齐」测试用例 |

不涉及改动的文件：`AcShopPanel.tsx`、`useAutoChessStore.ts`、`AcCardSlot.tsx`、`AcCardDetail.tsx`。

## 🔒 不变的部分

- 商店数据结构 `ShopItem` 不变
- 前端渲染逻辑不变（`AcShopPanel` 照常渲染 `items`）
- 购买流程不变（`buyCard` 依然从 `shopItems` 取卡）
- 合成逻辑不变（`mergeCards` 依然要求同花色同数值同星级）
- `generateShop` 向后兼容（不传 `ownedCards` 时行为不变）
