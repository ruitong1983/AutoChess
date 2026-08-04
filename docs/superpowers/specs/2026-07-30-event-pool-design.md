# 事件池系统设计方案

> 扑克自走棋 — 事件池与商店池混合刷新
>
> **日期：** 2026-07-30 | **状态：** 设计确认

## 🎯 目标

每次事件（上午/下午）展示 3 个混排选项（商店 + 事件），取代当前 2 个商店选项的固定模式。玩家可以从商店购物或选择事件获得小补充（卡牌/金币/HP/升星）。

## 📐 阶段流程变化

### 当前流程

```
上午 shop-choice [2 个商店] → 购物 → 下午 shop-choice [2 个商店] → 购物 → 备战
```

### 新流程

```
上午 选事件 [第1位:商店 / 第2位:随机 / 第3位:事件] 
  → 选商店 → 进店购物 → 离开
  → 选事件 → 立即执行事件效果
  → 消耗一次事件次数
下午 同上（第二次事件）
  → 备战
```

### 3 选项槽位规则

| 槽位 | 内容 | 规则 |
|:----:|:----:|:------|
| 第 1 位 | 🏪 商店 | **必定**是一个店类型（从已解锁店型中选） |
| 第 2 位 | 🏪/🎲 随机 | 50% 商店 / 50% 事件（从剩余池中选） |
| 第 3 位 | 🎲 事件 | **必定**是一个事件（从已解锁事件池中按权重选） |

玩家每次**三选一**，选完后消费一次事件次数：
- 选商店 → 进入购物阶段（同现有流程）
- 选事件 → 立即执行效果 → 自动进入下一事件/备战

## 🎲 事件池

### 13 种事件一览

| # | ID | 名称 | 图标 | 效果 | 解锁天数 | 权重 |
|:-:|-----|------|:----:|------|:--------:|:----:|
| 1 | `suit-heart` | ♥ 红桃赠礼 | ♥ | 给一张 ♥ 随机牌 | Day 1 | 20 |
| 2 | `suit-diamond` | ♦ 方块赠礼 | ♦ | 给一张 ♦ 随机牌 | Day 1 | 20 |
| 3 | `suit-spade` | ♠ 黑桃赠礼 | ♠ | 给一张 ♠ 随机牌 | Day 1 | 20 |
| 4 | `suit-club` | ♣ 梅花赠礼 | ♣ | 给一张 ♣ 随机牌 | Day 1 | 20 |
| 5 | `number-small` | 2️⃣ 小牌赠礼 | 2️⃣ | 给一张 2-6 随机牌 | Day 1 | 20 |
| 6 | `number-medium` | 6️⃣ 中牌赠礼 | 6️⃣ | 给一张 6-10 随机牌 | Day 1 | 20 |
| 7 | `number-large` | 🔟 大牌赠礼 | 🔟 | 给一张 10-14 随机牌 | Day 1 | 15 |
| 8 | `gold-gift` | 🪙 金币馈赠 | 🪙 | 获得 3/6/9 金 | Day 1 | 15 |
| 9 | `silver-gift` | ⚪ 白银赠礼 | ⚪ | 给一张 ★★ 随机牌 | Day 2 | 15 |
| 10 | `star-infusion` | ⭐ 星级灌注 | ⭐ | 手牌随机一张升 1 星 | Day 2 | 8 |
| 11 | `hp-gift` | 💎 筹码馈赠 | 💎 | 恢复 5 HP | Day 4 | 8 |
| 12 | `gold-gift-rank` | 🟡 黄金赠礼 | 🟡 | 给一张 ★★★ 随机牌 | Day 5 | 8 |
| 13 | `rainbow-gift` | 🌈 彩虹赠礼 | 🌈 | 给一张 ★★★★ 随机牌 | Day 8 | 4 |

### 权重分层

| 层级 | 权重 | 包含事件 | 出场率 |
|:----:|:----:|---------|:------:|
| 常见 | 20 | 4 花色赠礼 + 小牌/中牌赠礼 (×6) | 每个 ~15% |
| 中等 | 15 | 大牌赠礼 + 金币馈赠 + 白银赠礼 (×3) | 每个 ~11% |
| 稀有 | 8 | 星级灌注 + 筹码馈赠 + 黄金赠礼 (×3) | 每个 ~6% |
| 极稀 | 4 | 彩虹赠礼 (×1) | ~3% |

### 解锁时间线

```
Day 1: 4花色 + 3数值 + 金币馈赠           ← 8 种
Day 2: ↑ + 白银赠礼 + 星级灌注            ← 10 种
Day 4: ↑ + 筹码馈赠                       ← 11 种
Day 5: ↑ + 黄金赠礼                       ← 12 种
Day 8: ↑ + 彩虹赠礼                       ← 13 种
```

## 🎯 事件详细效果

### 花色赠礼 / 数值赠礼 / 星级赠礼

给牌类事件，生成的牌遵循以下规则：
- **花色/数值过滤**：同商店店型规则，限制花色或数值范围
- **星级概率**：按天数权重 roll 星级（同 `rollRank` 函数）
- **满星排除**：玩家已有 ★★★★ 的牌型不出现在赠礼中
- **星级对齐**：玩家有同花色同数值的已有牌 → 对齐到已有星级
- **重复排除**：同一次事件中不生成重复牌（同花色同数值）
- **放入规则**：自动放入手牌空位 → 仓库 → 如果都满了则无法领取（罕见场景，可提示）

### 金币馈赠

| 阶段 | 天数 | 金币量 |
|:----:|:----:|:------:|
| 前期 | Day 1–3 | **3 金** |
| 中期 | Day 4–7 | **6 金** |
| 后期 | Day 8+ | **9 金** |

直接加到玩家余额，触发金币飘字动画。

### 筹码馈赠

固定恢复 **5 HP**，不超过最大 HP（300）。

### 星级灌注

从手牌中**随机选择一张**（排除已满星牌）升 1 星：
- ★ → ★★
- ★★ → ★★★
- ★★★ → ★★★★
- ★★★★ → 已满星，不参与随机选择

如果没有可升星的牌 → 事件无效（消耗事件次数但不产生效果，极罕见）。

## 🏗️ 技术架构

### 类型定义

```typescript
// src/types/protocol.ts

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

/** 事件选择响应 */
export interface EventChoiceResponse {
  day: number;
  slots: [ChoiceSlot, ChoiceSlot, ChoiceSlot];
  eventIndex: number;
}

/** 事件执行请求 */
export interface EventExecuteRequest {
  eventType: EventType;
  day: number;
  gameSeed?: number;
  ownedCards: OwnedCardInfo[];
}

/** 事件执行响应 */
export interface EventExecuteResponse {
  /** 给牌类事件 → 返回生成的牌 */
  card?: AcCard;
  /** 金币馈赠 → 返回获得的金币 */
  goldAmount?: number;
  /** 筹码馈赠 → 返回恢复后的 HP */
  hpRestored?: number;
  /** 星级灌注 → 返回被升星的牌 */
  infusedCard?: AcCard & { newRank: AcRank };
}
```

### 事件显示信息

```typescript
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

### 解锁 & 权重配置

```typescript
export const EVENT_UNLOCK: Record<EventType, number> = {
  'suit-heart': 1, 'suit-diamond': 1, 'suit-spade': 1, 'suit-club': 1,
  'number-small': 1, 'number-medium': 1, 'number-large': 1,
  'gold-gift': 1, 'silver-gift': 2, 'star-infusion': 2,
  'hp-gift': 4, 'gold-gift-rank': 5, 'rainbow-gift': 8,
};

export const EVENT_WEIGHTS: Record<EventType, number> = {
  'suit-heart': 20, 'suit-diamond': 20, 'suit-spade': 20, 'suit-club': 20,
  'number-small': 20, 'number-medium': 20, 'number-large': 15,
  'gold-gift': 15, 'silver-gift': 15, 'star-infusion': 8,
  'hp-gift': 8, 'gold-gift-rank': 8, 'rainbow-gift': 4,
};
```

### 算法

#### 生成 3 选项

```typescript
function generateChoiceSlots(
  day: number,
  eventIndex: number,
  gameSeed?: number,
): [ChoiceSlot, ChoiceSlot, ChoiceSlot] {
  const rng = createRng(deriveSeed(gameSeed, 'event-choice', day, eventIndex));

  // 第1位：必定商店
  const unlockedShops = getUnlockedShops(day);
  const shopSlot1: ChoiceSlot = {
    kind: 'shop',
    shopType: pickWeighted(unlockedShops, SHOP_TYPE_WEIGHTS, rng),
  };

  // 第3位：必定事件
  const unlockedEvents = getUnlockedEvents(day);
  const eventSlot3: ChoiceSlot = {
    kind: 'event',
    eventType: rollEvent(unlockedEvents, rng),
  };

  // 第2位：50% 商店 / 50% 事件
  const isShop = rng.next() < 0.5;
  const slot2: ChoiceSlot = isShop
    ? { kind: 'shop', shopType: pickDifferentShop(unlockedShops, shopSlot1.shopType, rng) }
    : { kind: 'event', eventType: rollDifferentEvent(unlockedEvents, eventSlot3.eventType, rng) };

  return [shopSlot1, slot2, eventSlot3];
}
```

#### 概率排除

- 商店第 2 位排除第 1 位已选的店型
- 事件第 2 位排除第 3 位已选的事件类型
- 排除前一天已出现的店型（沿用现有 `getTodayOptions` 逻辑）

#### 事件执行

```typescript
function executeEvent(
  eventType: EventType,
  day: number,
  ownedCards: OwnedCardInfo[],
  rng: SeededRandom,
): EventExecuteResult {
  switch (eventType) {
    case 'suit-heart':
    case 'suit-diamond':
    case 'suit-spade':
    case 'suit-club': {
      const suit = suitFromEvent(eventType);
      const card = generateCardForSuit(suit, day, ownedCards, rng);
      return { kind: 'card', card };
    }

    case 'number-small':
    case 'number-medium':
    case 'number-large': {
      const range = rangeFromEvent(eventType);
      const card = generateCardForRange(range, day, ownedCards, rng);
      return { kind: 'card', card };
    }

    case 'silver-gift':
      return { kind: 'card', card: generateCardWithRank(AcRank.SILVER, day, rng) };
    case 'gold-gift-rank':
      return { kind: 'card', card: generateCardWithRank(AcRank.GOLD, day, rng) };
    case 'rainbow-gift':
      return { kind: 'card', card: generateCardWithRank(AcRank.RAINBOW, day, rng) };

    case 'gold-gift': {
      const amount = day <= 3 ? 3 : day <= 7 ? 6 : 9;
      return { kind: 'gold', amount };
    }

    case 'hp-gift':
      return { kind: 'hp', amount: 5 };

    case 'star-infusion': {
      const result = infuseRandomCard(handCards, rng);
      return { kind: 'infuse', card: result };
    }
  }
}
```

## 🖥️ UI 改动

### 选事件界面（替换选店界面）

3 个选项横向排列，分别用不同视觉风格区分商店和事件。

```
┌────────────────────────────────────────────────────┐
│  🌅 上午选择（1/2）                                  │
│                                                     │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐          │
│  │  🏪       │  │  🎲      │  │  ♥️       │          │
│  │  红牌店   │  │  金币馈赠│  │  红桃赠礼│          │
│  │  仅♥♦    │  │  +3 🪙   │  │  随机♥牌 │          │
│  │           │  │           │  │           │          │
│  └──────────┘  └──────────┘  └──────────┘          │
│  第1位·商店    第2位·事件    第3位·事件              │
└────────────────────────────────────────────────────┘
```

- 商店卡片：沿用现有店类型展示（图标 + 名称 + 描述）
- 事件卡片：同样风格的卡片（图标 + 名称 + 简短的数值预览）
- 点击后执行对应逻辑（进店 / 执行事件）

### 事件执行反馈

- 给牌事件：弹出获得的卡牌（可复用现有结果展示模式），点击"领取"放入手牌
- 金币事件：金币飘字动画 + Toast
- HP事件：HP 恢复动画 + Toast
- 星级灌注：Toast 显示哪张牌升星了

## 📝 改动文件清单

| # | 文件 | 改动内容 |
|---|------|---------|
| 1 | `src/types/protocol.ts` | 新增 `EventType`、`ChoiceSlot`、`EventChoiceResponse`、`EventExecuteRequest/Response` |
| 2 | `src/server/shop-generator.ts` | 新增事件池常量、`rollEvent()`、`generateChoiceSlots()`、事件执行函数 |
| 3 | `src/server/index.ts` | 新增 `GET /api/event/choice` + `POST /api/event/execute` 路由 |
| 4 | `src/server/shop-generator.test.ts` | 新增事件池测试（选事件 / 执行事件 / 权重 / 解锁天数） |
| 5 | `src/services/api.ts` | 新增 `fetchEventChoice()` + `executeEvent()` 封装 |
| 6 | `src/stores/useAutoChessStore.ts` | 新增事件相关 state + actions（`eventChoice`, executeEvent 等） |
| 7 | `src/components/ac-shop/AcShopPanel.tsx` | 改造选店模式为 3 混排选项 |
| 8 | `src/components/ac-shop/AcShopPanel.scss` | 新增事件卡片样式 |
| 9 | `src/pages/Game.tsx` | 接入事件流程（fetch 选项 → 执行 → 过渡） |
| 10 | `docs/design.md` | 补充 §5.8 事件池章节 |

## 🔒 不变的部分

- 商店 15 种店型完全不变
- 选店算法（`getTodayOptions`、`pickTwo`）仍然用于生成第 1 位的商店选项
- 购物阶段（`shop`）的购买/刷新/离开流程不变
- 服务店（萃取/融合/换色/换点）操作流程不变
- 备战阶段（`preparation`）流程不变
- 经济体系（基准价 3g / 每日收入 10g / 刷新费 2g）不变

## ⚖️ 平衡性考量

| 事件 | 平衡说明 |
|------|---------|
| 花色/数值赠礼 | 给牌相当于省 3g（买牌钱），但不如自己选牌灵活，收益适中 |
| 金币馈赠 | 3/6/9 金约等于 1-3 次刷新金币或半张牌，不打破经济体系 |
| 白银/黄金/彩虹赠礼 | 给高星牌价值高但受天数解锁和低权重制约 |
| 星级灌注 | 省去合成所需 2 张同牌，价值约 6-24g，但纯随机不可控 |
| 筹码馈赠 | 5 HP 约等于输一场扣血量的 1/4 到 1/2，有限恢复 |
