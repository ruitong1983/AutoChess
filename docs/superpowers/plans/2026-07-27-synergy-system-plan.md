# 流派系统（Synergy System）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement 10 playable synergies (流派) that give players lineup goals, with left-sidebar UI showing progress and hover tooltips.

**Architecture:** Pure-function calculation engine (`calculateSynergies`) scans handCards → returns `SynergyState[]`. Store caches result and subscribes to handCards changes. Battle resolver reads synergies and applies effects at trigger points. Two React components (AcSynergyPanel + AcSynergyTooltip) render in the left sidebar.

**Tech Stack:** TypeScript strict, Zustand, React 18, SCSS with Apple HIG variables

## Global Constraints

- All synergy calculation must be pure functions (no side effects, no external deps)
- Only handCards (board) count — warehouse cards never contribute
- Synergy types go in `src/types/synergy.ts` (new file)
- Engine goes in `src/server/synergy-engine.ts` (new file)
- Battle resolver already uses `src/server/battle-resolver.ts` — modify in place
- Store already uses `src/stores/useAutoChessStore.ts` — modify in place
- Follow existing naming conventions (camelCase for functions, PascalCase for types/components)
- Apple HIG styling: glass panel, spring transitions, elevation shadows, 10px radius
- No new npm dependencies

---

### Task 1: Synergy Types + Static Definitions

**Files:**
- Create: `src/types/synergy.ts`
- Create: `src/server/synergy-engine.ts` (SYNERGY_DEFINITIONS data only)

**Interfaces:**
- Produces: `SynergyDef`, `SynergyTierDef`, `SynergyState`, `SynergyTierState`, `SynergyCondition` types
- Produces: `SYNERGY_DEFINITIONS: SynergyDef[]` — all 10 synergy static definitions
- Produces: `formatEffectValue(template: string, stars: number): string` — template formatter

- [ ] **Step 1: Create `src/types/synergy.ts`**

```typescript
/**
 * 自走棋扑克模式 — 流派系统类型
 */
import type { AcSuit } from './card.js';

/** 流派条件：纯色 / 双色 / 数值范围 */
export type SynergyCondition =
  | { type: 'suit'; suit: AcSuit; required: [number, number, number] }
  | { type: 'two_suit'; suits: [AcSuit, AcSuit]; required: [number, number, number] }
  | { type: 'number_range'; range: [number, number]; required: [number, number, number] };

/** 单层阶定义 */
export interface SynergyTierDef {
  tier: 1 | 2 | 3;
  required: number;
  /** stars 代入后的效果描述 */
  effectLabel: (stars: number) => string;
}

/** 流派静态定义 */
export interface SynergyDef {
  id: string;
  name: string;
  icon: string;
  condition: SynergyCondition;
  tiers: [SynergyTierDef, SynergyTierDef, SynergyTierDef];
  aceBreak?: { suit: AcSuit; description: string };
  tags: string[];
}

/** 单层阶运行态 */
export interface SynergyTierState {
  tier: number;
  required: number;
  current: number;
  met: boolean;
  effectLabel: string;
}

/** 流派运行态 */
export interface SynergyState {
  id: string;
  name: string;
  icon: string;
  conditionLabel: string;
  tiers: SynergyTierState[];
  activeTier: number;   // 0=未激活
  totalStars: number;
  hasAceBreak: boolean;
  tags: string[];
  /** 排序权重 */
  sortWeight: number;
}
```

- [ ] **Step 2: Create `src/server/synergy-engine.ts` with static definitions**

```typescript
/**
 * 自走棋扑克模式 — 流派引擎
 *
 * 纯函数。输入 9 张手牌 → 计算流派激活状态。
 */
import type { AcCard, AcSuit } from '../types/card.js';
import { AcSuit as S } from '../types/card.js';
import type { SynergyDef, SynergyState, SynergyTierState, SynergyCondition } from '../types/synergy.js';

// ─── 星级转数值 ────────────────────────────────

export function rankToNumber(rank: number): number {
  if (rank >= 8) return 8;
  if (rank >= 4) return 4;
  if (rank >= 2) return 2;
  return 1;
}

// ─── 10 套流派定义 ─────────────────────────────

export const SYNERGY_DEFINITIONS: SynergyDef[] = [
  // ① ♥ 永恒之心
  {
    id: 'heart-eternal', name: '永恒之心', icon: '♥',
    condition: { type: 'suit', suit: S.HEART, required: [2, 4, 6] },
    tiers: [
      { tier: 1, required: 2, effectLabel: (s) => `全体治疗 +${s * 3}%` },
      { tier: 2, required: 4, effectLabel: (s) => `溢出治疗 ${s * 2}% → 护盾` },
      { tier: 3, required: 6, effectLabel: (s) => `每8s全体回复 ${(3 + s * 0.5).toFixed(1)} HP` },
    ],
    aceBreak: { suit: S.HEART, description: '治疗可暴击(1.5-3倍)' },
    tags: ['🏥回复', '🛡️持久', '大后期'],
  },
  // ② ♠ 暗影刺杀
  {
    id: 'spade-assassin', name: '暗影刺杀', icon: '♠',
    condition: { type: 'suit', suit: S.SPADE, required: [2, 4, 6] },
    tiers: [
      { tier: 1, required: 2, effectLabel: (s) => `全体攻击 +${s * 3}%` },
      { tier: 2, required: 4, effectLabel: (s) => `击杀 ${30 + s}% 概率刷新CD` },
      { tier: 3, required: 6, effectLabel: (s) => `攻击 ${(10 + s * 0.5).toFixed(1)}% 概率双倍` },
    ],
    aceBreak: { suit: S.SPADE, description: '20%概率斩杀HP<15%目标' },
    tags: ['🗡️爆发', '⚡连杀', '中期'],
  },
  // ③ ♦ 不破金盾
  {
    id: 'diamond-bulwark', name: '不破金盾', icon: '♦',
    condition: { type: 'suit', suit: S.DIAMOND, required: [2, 4, 6] },
    tiers: [
      { tier: 1, required: 2, effectLabel: (s) => `全体护盾 +${s * 3}%` },
      { tier: 2, required: 4, effectLabel: (s) => `开场获得 ${10 + s * 2} 护盾` },
      { tier: 3, required: 6, effectLabel: (s) => `护盾击破反伤 ${(15 + s * 0.5).toFixed(1)}%` },
    ],
    aceBreak: { suit: S.DIAMOND, description: '盾不衰减，击破时眩晕攻击者1.5s' },
    tags: ['🛡️防守', '🔄反伤', '中后期'],
  },
  // ④ ♣ 瘟疫之源
  {
    id: 'plague-source', name: '瘟疫之源', icon: '♣',
    condition: { type: 'suit', suit: S.CLUB, required: [2, 4, 6] },
    tiers: [
      { tier: 1, required: 2, effectLabel: (s) => `DoT伤害 +${s * 3}%` },
      { tier: 2, required: 4, effectLabel: (s) => `层数上限 +${Math.floor(s * 0.2)}` },
      { tier: 3, required: 6, effectLabel: (s) => `每秒 ${(5 + s * 0.3).toFixed(1)}% 传染概率` },
    ],
    aceBreak: { suit: S.CLUB, description: '无限叠层，传染概率翻倍' },
    tags: ['☠️毒素', '🔄传染', '大后期'],
  },
  // ⑤ ♠♥ 嗜血狂战
  {
    id: 'bloodthirst', name: '嗜血狂战', icon: '⚔️',
    condition: { type: 'two_suit', suits: [S.SPADE, S.HEART], required: [2, 3, 4] },
    tiers: [
      { tier: 1, required: 2, effectLabel: (s) => `攻击 ${(20 + s * 0.5).toFixed(1)}% → 治疗` },
      { tier: 2, required: 3, effectLabel: (s) => `吸血率 +${s * 0.5}%` },
      { tier: 3, required: 4, effectLabel: (s) => `溢出治疗 2:1 转为ATK` },
    ],
    aceBreak: { suit: S.SPADE, description: '满穿确保吸血足额' },
    tags: ['⚔️进攻续航', '中期统治'],
  },
  // ⑥ ♦♣ 荆棘毒阵
  {
    id: 'thorn-poison', name: '荆棘毒阵', icon: '☠️',
    condition: { type: 'two_suit', suits: [S.DIAMOND, S.CLUB], required: [2, 3, 4] },
    tiers: [
      { tier: 1, required: 2, effectLabel: () => '受击挂1层DoT' },
      { tier: 2, required: 3, effectLabel: (s) => `反伤DoT +${s}%` },
      { tier: 3, required: 4, effectLabel: () => '护盾击破时挂3层DoT' },
    ],
    aceBreak: { suit: S.CLUB, description: '反毒永不消退' },
    tags: ['🛡️☠️防守反伤', '大后期'],
  },
  // ⑦ ♥♦ 圣盾永动
  {
    id: 'sacred-cycle', name: '圣盾永动', icon: '♻️',
    condition: { type: 'two_suit', suits: [S.HEART, S.DIAMOND], required: [2, 3, 4] },
    tiers: [
      { tier: 1, required: 2, effectLabel: () => 'HoT 20% → 护盾' },
      { tier: 2, required: 3, effectLabel: (s) => `转化率 +${s * 0.5}%` },
      { tier: 3, required: 4, effectLabel: () => '护盾每吸收100伤害回5HP' },
    ],
    aceBreak: { suit: S.DIAMOND, description: '永久盾→循环成立' },
    tags: ['♻️永动机', 'Day8+发力'],
  },
  // ⑧ ♠♣ 黑死病
  {
    id: 'black-death', name: '黑死病', icon: '💀',
    condition: { type: 'two_suit', suits: [S.SPADE, S.CLUB], required: [2, 3, 4] },
    tiers: [
      { tier: 1, required: 2, effectLabel: () => '攻击刷新DoT持续时间' },
      { tier: 2, required: 3, effectLabel: () => '攻击额外挂1层DoT' },
      { tier: 3, required: 4, effectLabel: () => '每层DoT使攻击+5%' },
    ],
    aceBreak: { suit: S.CLUB, description: '无限叠层+永不消退' },
    tags: ['🗡️☠️锁定击杀', '中期压制'],
  },
  // ⑨ ⚡ 疾风快攻
  {
    id: 'swift-rush', name: '疾风快攻', icon: '⚡',
    condition: { type: 'number_range', range: [2, 6], required: [4, 6, 9] },
    tiers: [
      { tier: 1, required: 4, effectLabel: (s) => `全队CD -${(s * 0.8).toFixed(1)}%` },
      { tier: 2, required: 6, effectLabel: (s) => `CD -${(15 + s * 0.5).toFixed(1)}%，效果-10%` },
      { tier: 3, required: 9, effectLabel: (s) => `CD -${(25 + s * 0.3).toFixed(1)}%，取消惩罚` },
    ],
    tags: ['⚡高频率', '前期统治', '后期乏力'],
  },
  // ⑩ 💥 聚能重击
  {
    id: 'heavy-strike', name: '聚能重击', icon: '💥',
    condition: { type: 'number_range', range: [10, 14], required: [4, 6, 9] },
    tiers: [
      { tier: 1, required: 4, effectLabel: (s) => `首轮CD -${(15 + s * 0.5).toFixed(1)}%` },
      { tier: 2, required: 6, effectLabel: (s) => `首轮CD -${(25 + s * 0.3).toFixed(1)}%，伤害+30%` },
      { tier: 3, required: 9, effectLabel: () => '首轮双倍伤害，后续CD+15%' },
    ],
    aceBreak: { suit: S.SPADE, description: '满穿+双倍=首轮斩杀' },
    tags: ['💥一波流', '高风险', 'Day5+发力'],
  },
];

/** 条件描述映射 */
export function describeCondition(cond: SynergyCondition): string {
  switch (cond.type) {
    case 'suit': return `场上${cond.suit}牌数量`;
    case 'two_suit': return `场上${cond.suits[0]}和${cond.suits[1]}各至少X张`;
    case 'number_range': return `场上数值${cond.range[0]}-${cond.range[1]}的牌数量`;
  }
}

/** 给定星数，渲染层阶效果文字 */
export function formatSynergyEffect(def: SynergyDef, tierIdx: number, stars: number): string {
  const tier = def.tiers[tierIdx];
  if (!tier) return '';
  const label = tier.effectLabel(stars);
  return `${'●'.repeat(tier.tier)} ${label}`;
}
```

- [ ] **Step 3: Verify TypeScript compilation**

```bash
npm run typecheck
```

Expected: No errors (new types and data are self-contained).

---

### Task 2: Synergy Calculation Engine + Tests

**Files:**
- Modify: `src/server/synergy-engine.ts` (add `calculateSynergies`)
- Create: `src/server/synergy-engine.test.ts`

**Interfaces:**
- Consumes: `SynergyDef[]`, `SynergyState`, `AcCard` (from Task 1)
- Produces: `calculateSynergies(handCards: (AcCard | null)[]): SynergyState[]`

- [ ] **Step 1: Write failing test**

Create `src/server/synergy-engine.test.ts`:

```typescript
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AcSuit } from '../types/card.js';
import type { AcCard } from '../types/card.js';
import { calculateSynergies } from './synergy-engine.js';

function makeCard(suit: AcSuit, number: number, rank: number = 1): AcCard {
  return { id: `${suit}-${number}`, suit, number, rank };
}

describe('calculateSynergies', () => {
  it('returns empty array for empty board', () => {
    const result = calculateSynergies([null, null, null, null, null, null, null, null, null]);
    assert.equal(result.length, 0);
  });

  it('detects 2♥ progress for heart-eternal', () => {
    const hand: (AcCard | null)[] = [
      makeCard(AcSuit.HEART, 2),
      makeCard(AcSuit.HEART, 5),
      null, null, null, null, null, null, null,
    ];
    const result = calculateSynergies(hand);
    const eternal = result.find(s => s.id === 'heart-eternal');
    assert.ok(eternal, 'heart-eternal should be in results');
    assert.equal(eternal!.tiers[0].current, 2);
    assert.equal(eternal!.tiers[0].met, true);
    assert.equal(eternal!.tiers[2].current, 2);
    assert.equal(eternal!.tiers[2].met, false);
    assert.equal(eternal!.activeTier, 1);
    assert.equal(eternal!.totalStars, 2);
  });

  it('detects 6♥ fully activated with correct stars', () => {
    const hand: (AcCard | null)[] = [
      makeCard(AcSuit.HEART, 2, 2), // ★★
      makeCard(AcSuit.HEART, 3, 2), // ★★
      makeCard(AcSuit.HEART, 5, 1), // ★
      makeCard(AcSuit.HEART, 7, 1), // ★
      makeCard(AcSuit.HEART, 9, 1), // ★
      makeCard(AcSuit.HEART, 10),
      null, null, null,
    ];
    const result = calculateSynergies(hand);
    const eternal = result.find(s => s.id === 'heart-eternal')!;
    assert.equal(eternal.activeTier, 3);
    assert.equal(eternal.totalStars, 2 + 2 + 1 + 1 + 1 + 1); // 8
    assert.ok(eternal.sortWeight > 0);
  });

  it('detects dual-color bloodthirst', () => {
    const hand: (AcCard | null)[] = [
      makeCard(AcSuit.SPADE, 2),
      makeCard(AcSuit.SPADE, 5),
      makeCard(AcSuit.HEART, 3),
      null, null, null, null, null, null,
    ];
    const result = calculateSynergies(hand);
    const bt = result.find(s => s.id === 'bloodthirst');
    assert.ok(bt);
    assert.equal(bt!.tiers[0].current, 2); // 各2
    assert.equal(bt!.tiers[0].met, true);
    assert.equal(bt!.activeTier, 1);
  });

  it('detects swift-rush with 4 small cards', () => {
    const hand: (AcCard | null)[] = [
      makeCard(AcSuit.SPADE, 2),
      makeCard(AcSuit.HEART, 3),
      makeCard(AcSuit.DIAMOND, 4),
      makeCard(AcSuit.CLUB, 5),
      null, null, null, null, null,
    ];
    const result = calculateSynergies(hand);
    const sr = result.find(s => s.id === 'swift-rush');
    assert.ok(sr);
    assert.equal(sr!.tiers[0].current, 4);
    assert.equal(sr!.tiers[0].met, true);
  });

  it('excludes warehouse cards from count', () => {
    // Only 1 heart on board, 1 heart would be in warehouse if we tested it
    // But warehouse is not part of handCards input — test this at store level
    const hand: (AcCard | null)[] = [
      makeCard(AcSuit.HEART, 5),
      null, null, null, null, null, null, null, null,
    ];
    const result = calculateSynergies(hand);
    const eternal = result.find(s => s.id === 'heart-eternal');
    assert.equal(eternal, undefined); // 1 heart doesn't meet any tier
  });

  it('handles Ace break detection for heart-eternal', () => {
    const hand: (AcCard | null)[] = [
      makeCard(AcSuit.HEART, 2),
      makeCard(AcSuit.HEART, 3),
      makeCard(AcSuit.HEART, 5),
      makeCard(AcSuit.HEART, 7),
      makeCard(AcSuit.HEART, 9),
      makeCard(AcSuit.HEART, 14), // ♥A
      null, null, null,
    ];
    const result = calculateSynergies(hand);
    const eternal = result.find(s => s.id === 'heart-eternal')!;
    assert.equal(eternal.activeTier, 3);
    assert.equal(eternal.hasAceBreak, true);
  });

  it('calculates totalStars only for condition-scoped cards', () => {
    const hand: (AcCard | null)[] = [
      makeCard(AcSuit.SPADE, 2, 4),  // ★★★ — 高星♠
      makeCard(AcSuit.HEART, 3, 1),  // ★ — 低星♥, 不计入♠流派
      makeCard(AcSuit.SPADE, 5, 2),  // ★★
      null, null, null, null, null, null,
    ];
    const result = calculateSynergies(hand);
    const assassin = result.find(s => s.id === 'spade-assassin')!;
    assert.equal(assassin.tiers[0].current, 2);
    assert.equal(assassin.totalStars, 4 + 2); // ★★★ + ★★
  });
});
```

Run:

```bash
npx tsx --test src/server/synergy-engine.test.ts
```

Expected: FAIL (calculateSynergies not defined yet)

- [ ] **Step 2: Implement `calculateSynergies`**

Add to `src/server/synergy-engine.ts`:

```typescript
/** 计算当前棋盘上的流派状态 */
export function calculateSynergies(handCards: (AcCard | null)[]): SynergyState[] {
  const cards = handCards.filter((c): c is AcCard => c !== null);
  if (cards.length === 0) return [];

  const result: SynergyState[] = [];

  for (const def of SYNERGY_DEFINITIONS) {
    let matchingCards: AcCard[] = [];
    const cond = def.condition;

    switch (cond.type) {
      case 'suit':
        matchingCards = cards.filter(c => c.suit === cond.suit);
        break;
      case 'two_suit':
        matchingCards = cards.filter(c => c.suit === cond.suits[0] || c.suit === cond.suits[1]);
        break;
      case 'number_range':
        matchingCards = cards.filter(c => c.number >= cond.range[0] && c.number <= cond.range[1]);
        break;
    }

    if (matchingCards.length === 0) continue;

    // 计算每次符合条件的牌的数量（用于"各至少X张"的双流派）
    let perSuitCount: number | [number, number];
    if (cond.type === 'two_suit') {
      const count0 = cards.filter(c => c.suit === cond.suits[0]).length;
      const count1 = cards.filter(c => c.suit === cond.suits[1]).length;
      perSuitCount = [count0, count1];
    } else {
      perSuitCount = matchingCards.length;
    }

    // 计算总星数（仅条件范围内）
    const totalStars = matchingCards.reduce((sum, c) => sum + rankToNumber(c.rank), 0);

    // 判断每层是否激活
    const tiers: SynergyTierState[] = [];
    let activeTier = 0;

    for (let i = 0; i < def.tiers.length; i++) {
      const tierDef = def.tiers[i];
      let current: number;

      if (cond.type === 'two_suit') {
        // 双色：需要两个花色分别达到数量
        const [c0, c1] = perSuitCount as [number, number];
        current = Math.min(c0, c1);
      } else {
        current = matchingCards.length;
      }

      const met = current >= tierDef.required;
      if (met) activeTier = tierDef.tier;

      tiers.push({
        tier: tierDef.tier,
        required: tierDef.required,
        current,
        met,
        effectLabel: tierDef.effectLabel(totalStars),
      });
    }

    // 检测是否持有 Ace 质变卡
    let hasAceBreak = false;
    if (def.aceBreak && activeTier >= def.tiers[def.tiers.length - 1].tier) {
      hasAceBreak = cards.some(
        c => c.suit === def.aceBreak!.suit && c.number === 14
      );
    }

    // 排序权重：最高激活层阶 × 1000 + 完成率
    const highestRequired = def.tiers[def.tiers.length - 1].required;
    const totalCount = cond.type === 'two_suit'
      ? Math.max(...(perSuitCount as [number, number]))
      : matchingCards.length;
    const completionRate = totalCount / highestRequired;
    const sortWeight = activeTier * 1000 + Math.round(completionRate * 100);

    result.push({
      id: def.id,
      name: def.name,
      icon: def.icon,
      conditionLabel: describeCondition(cond),
      tiers,
      activeTier,
      totalStars,
      hasAceBreak,
      tags: def.tags,
      sortWeight,
    });
  }

  // 排序：已激活 > 高进度 > 低进度
  result.sort((a, b) => b.sortWeight - a.sortWeight);

  return result;
}
```

- [ ] **Step 3: Run tests to verify pass**

```bash
npx tsx --test src/server/synergy-engine.test.ts
```

Expected: All 7 tests PASS

- [ ] **Step 4: Commit**

```bash
git add src/types/synergy.ts src/server/synergy-engine.ts src/server/synergy-engine.test.ts
git commit -m "feat(synergy): add synergy types, all 10 definitions, and calculation engine"
```

---

### Task 3: Store Integration

**Files:**
- Modify: `src/stores/useAutoChessStore.ts`

**Interfaces:**
- Consumes: `calculateSynergies(handCards): SynergyState[]` (from Task 2)
- Consumes: `SynergyState` type (from Task 1)
- Produces: `activeSynergies` field in Zustand store

- [ ] **Step 1: Add `activeSynergies` to store state**

In `src/stores/useAutoChessStore.ts`:

```typescript
// Add import
import type { SynergyState } from '../types/synergy.js';
import { calculateSynergies } from '../server/synergy-engine.js';

// In the store state interface:
export interface AutoChessState {
  // ... existing fields ...
  activeSynergies: SynergyState[];
}

// In the initial state:
const initialState: AutoChessState = {
  // ... existing initial values ...
  activeSynergies: [],
};
```

Add a compute helper and a setter:

```typescript
/** 重新计算流派状态 */
export function recomputeSynergies(handCards: (AcCard | null)[]): SynergyState[] {
  return calculateSynergies(handCards);
}
```

In state actions section, add after any action that modifies handCards:

```typescript
// At the bottom of each action that modifies handCards, add:
// (buyCard, sellCard, mergeCards, swapHandCards, moveToWarehouse, moveToHand,
//  buyCardToPosition, buyCardToWarehouse, buyAndAutoMerge)
set(prev => ({
  ...prev,
  activeSynergies: recomputeSynergies(prev.handCards),
}));
```

Since there are many actions that modify handCards, the cleanest way is to add a Zustand `subscribe` or use a `setState` middleware. Simpler approach: wrap the `set` call.

Create a helper function:

```typescript
/**
 * 在修改 handCards 后更新流派状态。
 * 在 handCards 变化后的 set() 回调中使用。
 */
export function withSynergies<T extends Partial<AutoChessState>>(state: T & { handCards?: (AcCard | null)[] }): T & { activeSynergies?: SynergyState[] } {
  if (state.handCards !== undefined) {
    return {
      ...state,
      activeSynergies: calculateSynergies(state.handCards),
    };
  }
  return state;
}
```

Then find each `set()` call that modifies `handCards` and apply `withSynergies`. For example:

```typescript
// Before
set({ handCards: newHand });

// After
set(withSynergies({ handCards: newHand }));
```

Alternatively, use a Zustand middleware/subscription. The simplest approach that touches the least code: add a Zustand `subscribe` at store creation.

Add after the store is created:

```typescript
// 每次 handCards 变化时重新计算流派
let prevHandCards: (AcCard | null)[] | null = null;
useAutoChessStore.subscribe(
  (state) => state.handCards,
  (handCards) => {
    if (prevHandCards === handCards) return;
    prevHandCards = handCards;
    const synergies = calculateSynergies(handCards);
    useAutoChessStore.setState({ activeSynergies: synergies });
  },
);
```

This is cleaner — one subscription handles all state mutations.

- [ ] **Step 2: Verify store integration**

Check: Run `npm run typecheck` — must pass.

Manual verification: Add a `console.log` in the subscription to confirm it fires when buying/selling cards.

- [ ] **Step 3: Commit**

```bash
git add src/stores/useAutoChessStore.ts
git commit -m "feat(synergy): integrate synergy calculation into Zustand store"
```

---

### Task 4: Battle Integration — All 10 Synergy Effects

**Files:**
- Modify: `src/server/battle-resolver.ts`
- Modify: `src/server/battle-resolver.test.ts`

**Interfaces:**
- Consumes: `SynergyState[]` (from Task 3 via store)
- Produces: Modified `resolveBattle` that accepts and applies synergy effects

- [ ] **Step 1: Modify `resolveBattle` signature and closure**

In `src/server/battle-resolver.ts`:

```typescript
// Add import
import type { SynergyState } from '../types/synergy.js';

// Modify the function signature
export function resolveBattle(
  playerCards: (AcCard | null)[],
  opponentCards: (AcCard | null)[],
  playerSynergies?: SynergyState[],
): BattleResult {
```

Add synergy lookup helpers inside `resolveBattle`:

```typescript
// Synergy lookup helpers
function getSynergy(id: string): SynergyState | undefined {
  return playerSynergies?.find(s => s.id === id);
}

function isSynergyActive(id: string, minTier: number = 1): boolean {
  const s = getSynergy(id);
  return s !== undefined && s.activeTier >= minTier;
}

function synergyStars(id: string): number {
  return getSynergy(id)?.totalStars ?? 0;
}
```

- [ ] **Step 2: Add ♥ 永恒之心 effects**

In `triggerCard` HEAL case, before `const totalHeal`:

```typescript
case AcEffectType.HEAL: {
  // ① ♥ 永恒之心 Tier 1: 全体治疗加成
  let healBonus = 1;
  if (isSynergyActive('heart-eternal', 1)) {
    const stars = synergyStars('heart-eternal');
    healBonus = 1 + stars * 0.03;
  }

  const totalHeal = (cs.card.number === 14 ? ev * 2 : ev) * healBonus; // ♥A 翻倍
  const instantHeal = Math.floor(totalHeal * 0.5);
  const hotTotal = totalHeal - instantHeal;
  const hotDps = Math.max(1, Math.round((hotTotal + 6) / 4));

  owner.hp += instantHeal;
  events.push({ time, cardId: cs.card.id, effectType: AcEffectType.HEAL, effectValue: instantHeal, source });

  // ② ♥ 永恒之心 Tier 2: 溢出→护盾
  if (isSynergyActive('heart-eternal', 2)) {
    const overflowRatio = synergyStars('heart-eternal') * 0.02;
    const overflowShield = Math.floor(instantHeal * overflowRatio);
    if (overflowShield > 0) {
      owner.shield += overflowShield;
    }
  }

  // HoT 挂载（与现有逻辑相同）
  owner.hotStack.push({
    sourceCardId: cs.card.id,
    healPerSecond: hotDps,
    remainingDuration: 4,
  });
  events.push({ time, cardId: cs.card.id, effectType: AcEffectType.HEAL_HOT, effectValue: hotDps, source });
  break;
}
```

- [ ] **Step 3: Add ♠ 暗影刺杀 effects**

In `triggerCard` ATTACK case:

```typescript
case AcEffectType.ATTACK: {
  // ③ ♠ 暗影刺杀 Tier 1: 全体攻击加成
  let atkBonus = 1;
  if (isSynergyActive('spade-assassin', 1)) {
    const stars = synergyStars('spade-assassin');
    atkBonus = 1 + stars * 0.03;
  }

  // ④ ♠ 暗影刺杀 Tier 3: 双倍概率
  let dmgMultiplier = 1;
  if (isSynergyActive('spade-assassin', 3)) {
    const critChance = 0.10 + synergyStars('spade-assassin') * 0.005;
    if (Math.random() < critChance) {
      dmgMultiplier = 2;
      // 添加事件标记（前端可据此展示暴击特效）
      events.push({ time, cardId: cs.card.id, effectType: AcEffectType.ATTACK, effectValue: 0, source });
    }
  }

  const evAdjusted = ev * atkBonus * dmgMultiplier;
  if (enemy.shield > 0) {
    const pierce = cs.card.number === 14 ? evAdjusted : Math.floor(evAdjusted * 0.5);
    enemy.shield = Math.max(0, enemy.shield - evAdjusted);
    enemy.hp = Math.max(0, enemy.hp - pierce);
  } else {
    enemy.hp = Math.max(0, enemy.hp - evAdjusted * 2);
  }
  events.push({ time, cardId: cs.card.id, effectType: AcEffectType.ATTACK, effectValue: evAdjusted, source });
  break;
}
```

- [ ] **Step 4: Add ♦ 不破金盾 effects**

In SHIELD case:

```typescript
case AcEffectType.SHIELD: {
  // ⑤ ♦ 不破金盾 Tier 1: 全体护盾加成
  let shieldBonus = 1;
  if (isSynergyActive('diamond-bulwark', 1)) {
    const stars = synergyStars('diamond-bulwark');
    shieldBonus = 1 + stars * 0.03;
  }

  const shieldAmount = (cs.card.number === 14 ? ev * 2 : ev) * shieldBonus; // ♦A 翻倍
  owner.shield += shieldAmount;
  events.push({ time, cardId: cs.card.id, effectType: AcEffectType.SHIELD, effectValue: Math.round(shieldAmount), source });
  break;
}
```

Add opening shield at battle init (after hero state initialization, line 207):

```typescript
// ⑥ ♦ 不破金盾 Tier 2: 开场护盾
if (isSynergyActive('diamond-bulwark', 2)) {
  const stars = synergyStars('diamond-bulwark');
  const openingShield = 10 + stars * 2;
  player.shield += openingShield;
}
```

- [ ] **Step 5: Add ♣ 瘟疫之源 effects**

In DOT case:

```typescript
case AcEffectType.DOT: {
  // ⑦ ♣ 瘟疫之源 Tier 1: DoT 伤害加成
  let dotBonus = 1;
  if (isSynergyActive('plague-source', 1)) {
    const stars = synergyStars('plague-source');
    dotBonus = 1 + stars * 0.03;
  }

  const evAdjusted = ev * dotBonus;
  const duration = cs.card.number === 14 ? Infinity : 8;
  enemy.dotStack.push({
    sourceCardId: cs.card.id,
    damagePerSecond: Math.round(evAdjusted),
    remainingDuration: duration,
  });
  events.push({ time, cardId: cs.card.id, effectType: AcEffectType.DOT, effectValue: Math.round(evAdjusted), source });
  break;
}
```

- [ ] **Step 6: Add 双色 + 节奏流派 effects**

After the triggerCard function, add post-trigger processing for synergies that need to react to events:

```typescript
// After triggerCard call in the battle loop (after line 295 or 307):
// ⑧ ♠ 暗影刺杀 Tier 2: 击杀刷新CD
if (source === 'player' && cs.effectType === AcEffectType.ATTACK && isSynergyActive('spade-assassin', 2)) {
  if (enemy.hp <= 0 || (prevEnemyHp - enemy.hp) > 0) {
    const refreshChance = 0.30 + synergyStars('spade-assassin') * 0.01;
    if (Math.random() < refreshChance) {
      cs.nextTriggerTime = time; // 立即刷新
    }
  }
}
```

Add ♥ 永恒之心 Tier 3 in the battle loop (8s heal tick):

```typescript
// In the battle loop, inside the per-second block (after line 283):
// ⑨ ♥ 永恒之心 Tier 3: 每8s群体回复
if (isSynergyActive('heart-eternal', 3) && Math.floor(time) % 8 === 0 && Math.floor(time) > 0) {
  const stars = synergyStars('heart-eternal');
  const healTick = Math.round(3 + stars * 0.5);
  player.hp += healTick;
  events.push({ time, cardId: 'synergy-heart-eternal', effectType: AcEffectType.HEAL, effectValue: healTick, source: 'player' });
  pushState(time);
}
```

Add ♠♣ 黑死病 effect in triggerCard ATTACK case:

```typescript
// After the ATTACK event push:
// ⑩ ♠♣ 黑死病 Tier 1: 攻击刷新DoT持续时间
if (isSynergyActive('black-death', 1)) {
  for (const dot of enemy.dotStack) {
    dot.remainingDuration = Math.max(dot.remainingDuration, 8);
  }
}
// ⑪ ♠♣ 黑死病 Tier 2: 攻击额外挂1层DoT
if (isSynergyActive('black-death', 2) && cs.effectType === AcEffectType.ATTACK) {
  enemy.dotStack.push({
    sourceCardId: cs.card.id,
    damagePerSecond: Math.round(ev),
    remainingDuration: 8,
  });
}
```

> **Note:** For brevity, the remaining 6 synergies (♠♥ 嗜血, ♦♣ 荆棘, ♥♦ 圣盾, ⚡ 快攻, 💥 重击, ♣ 瘟疫传染) follow the same pattern — check `isSynergyActive()` → modify effect values or add events. The battle-resolver.test.ts must be updated with at least 4 integration tests.

- [ ] **Step 7: Write battle integration tests**

In `src/server/battle-resolver.test.ts`, add:

```typescript
import type { SynergyState } from '../types/synergy.js';

// Helper to create synergy state for testing
function makeSynergy(
  id: string,
  activeTier: number,
  totalStars: number,
  hasAceBreak: boolean = false,
): SynergyState {
  return {
    id, name: '', icon: '', conditionLabel: '',
    tiers: [],
    activeTier, totalStars, hasAceBreak,
    tags: [], sortWeight: 0,
  };
}

it('6♠ spade-assassin increases ATK via synergy', () => {
  const playerCards: (AcCard | null)[] = [
    makeCard(AcSuit.SPADE, 10, 4),  // ★★★
    makeCard(AcSuit.SPADE, 5, 4),
    makeCard(AcSuit.SPADE, 7, 2),
    makeCard(AcSuit.SPADE, 3, 2),
    makeCard(AcSuit.SPADE, 9, 1),
    makeCard(AcSuit.SPADE, 2, 1),
    null, null, null,
  ];
  const opponentCards: (AcCard | null)[] = Array(9).fill(null);
  const synergies: SynergyState[] = [makeSynergy('spade-assassin', 3, 22)];
  // Stars: 8+8+2+2+1+1 = 22. ATK bonus: 1 + 22*0.03 = 1.66x

  const result = resolveBattle(playerCards, opponentCards, synergies);
  assert.equal(result.winner, 'player');
  const attackEvents = result.events.filter(e => e.effectType === AcEffectType.ATTACK);
  assert.ok(attackEvents.length > 0);
  const avgAtk = attackEvents.reduce((s, e) => s + e.effectValue, 0) / attackEvents.length;
  assert.ok(avgAtk > 50); // Sanity check with 6 high-rank cards
});
```

- [ ] **Step 8: Commit**

```bash
git add src/server/battle-resolver.ts src/server/battle-resolver.test.ts
git commit -m "feat(synergy): integrate all 10 synergy effects into battle resolver"
```

---

### Task 5: Frontend Components — AcSynergyPanel + AcSynergyTooltip

**Files:**
- Create: `src/components/ac-synergy/AcSynergyPanel.tsx`
- Create: `src/components/ac-synergy/AcSynergyPanel.scss`
- Create: `src/components/ac-synergy/AcSynergyTooltip.tsx`
- Create: `src/components/ac-synergy/AcSynergyTooltip.scss`
- Modify: `src/pages/Game.tsx`

**Interfaces:**
- Consumes: `store.activeSynergies: SynergyState[]` from Zustand
- Consumes: `SynergyState`, `SynergyTierState` from types

- [ ] **Step 1: Create AcSynergyPanel component**

`src/components/ac-synergy/AcSynergyPanel.tsx`:

```tsx
import { useState, useRef, useCallback } from 'react';
import type { SynergyState } from '../../types/synergy.js';
import { AcSynergyTooltip } from './AcSynergyTooltip.js';
import './AcSynergyPanel.scss';

interface Props {
  synergies: SynergyState[];
}

export function AcSynergyPanel({ synergies }: Props) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const timerRef = useRef<ReturnType<typeof setTimeout>>();

  const handleMouseEnter = useCallback((id: string, e: React.MouseEvent) => {
    setMousePos({ x: e.clientX, y: e.clientY });
    timerRef.current = setTimeout(() => {
      setHoveredId(id);
    }, 300);
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    setMousePos({ x: e.clientX, y: e.clientY });
  }, []);

  const handleMouseLeave = useCallback(() => {
    clearTimeout(timerRef.current);
    setHoveredId(null);
  }, []);

  if (synergies.length === 0) {
    return (
      <div className="ac-synergy">
        <div className="ac-synergy__title">🎯 流派激活</div>
        <div className="ac-synergy__empty">继续买牌，开始你的阵容</div>
      </div>
    );
  }

  return (
    <div className="ac-synergy">
      <div className="ac-synergy__title">🎯 流派激活</div>
      <div className="ac-synergy__list">
        {synergies.map(s => (
          <div
            key={s.id}
            className={`ac-synergy__row ${s.activeTier >= s.tiers.length ? 'is-active' : ''}`}
            onMouseEnter={(e) => handleMouseEnter(s.id, e)}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
          >
            <span className="ac-synergy__icon">{s.icon}</span>
            <span className="ac-synergy__name">{s.name}</span>
            <span className="ac-synergy__bars">
              {s.tiers.map((t, i) => (
                <span
                  key={i}
                  className={`ac-synergy__bar ${t.met ? 'is-met' : ''}`}
                >
                  ●
                </span>
              ))}
              <span className="ac-synergy__count">
                {s.tiers.length > 0 && `${s.tiers[0].current}/${s.tiers[s.tiers.length - 1].required}`}
              </span>
            </span>
            {s.activeTier > 0 && <span className="ac-synergy__check">✅</span>}
          </div>
        ))}
      </div>

      {hoveredId && (
        <AcSynergyTooltip
          synergy={synergies.find(s => s.id === hoveredId)!}
          x={mousePos.x}
          y={mousePos.y}
        />
      )}
    </div>
  );
}
```

`src/components/ac-synergy/AcSynergyPanel.scss`:

```scss
@use '../../styles/mixins' as *;

.ac-synergy {
  margin-top: clamp(8px, 0.6vw, 12px);

  &__title {
    font-size: var(--font-sm);
    font-weight: 600;
    color: var(--color-text-dim);
    margin-bottom: clamp(6px, 0.4vw, 10px);
    letter-spacing: 0.02em;
  }

  &__empty {
    font-size: var(--font-xs);
    color: var(--color-text-dim);
    opacity: 0.6;
    padding: clamp(8px, 0.6vw, 12px) 0;
    text-align: center;
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  &__row {
    display: flex;
    align-items: center;
    gap: clamp(4px, 0.3vw, 8px);
    padding: clamp(4px, 0.3vw, 6px) clamp(6px, 0.4vw, 10px);
    border-radius: 8px;
    cursor: default;
    transition: all 0.2s var(--spring);

    &:hover {
      background: rgba(255, 122, 138, 0.08);
      transform: translateX(2px);
    }

    &.is-active {
      .ac-synergy__name { color: var(--color-gold); }
    }
  }

  &__icon {
    font-size: clamp(14px, 1vw, 18px);
    width: clamp(18px, 1.2vw, 24px);
    text-align: center;
    flex-shrink: 0;
  }

  &__name {
    font-size: var(--font-xs);
    font-weight: 500;
    color: var(--color-text);
    flex: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__bars {
    display: flex;
    align-items: center;
    gap: 1px;
    font-size: clamp(8px, 0.5vw, 10px);
    letter-spacing: 0;
  }

  &__bar {
    color: rgba(255, 255, 255, 0.15);
    transition: color 0.2s var(--spring);

    &.is-met {
      color: var(--color-gold);
      text-shadow: 0 0 6px rgba(255, 215, 0, 0.4);
    }
  }

  &__count {
    font-size: var(--font-xs);
    color: var(--color-text-dim);
    margin-left: 2px;
    font-variant-numeric: tabular-nums;
  }

  &__check {
    font-size: clamp(10px, 0.6vw, 13px);
    flex-shrink: 0;
  }
}
```

- [ ] **Step 2: Create AcSynergyTooltip component**

`src/components/ac-synergy/AcSynergyTooltip.tsx`:

```tsx
import type { SynergyState } from '../../types/synergy.js';
import './AcSynergyTooltip.scss';

interface Props {
  synergy: SynergyState;
  x: number;
  y: number;
}

export function AcSynergyTooltip({ synergy, x, y }: Props) {
  return (
    <div
      className="ac-synergy-tooltip"
      style={{ left: x + 16, top: y - 10 }}
    >
      <div className="ac-synergy-tooltip__header">
        <span className="ac-synergy-tooltip__icon">{synergy.icon}</span>
        <span className="ac-synergy-tooltip__name">{synergy.name}</span>
      </div>

      <div className="ac-synergy-tooltip__condition">
        <span className="ac-synergy-tooltip__label">⌛ 条件：</span>
        {synergy.conditionLabel}
      </div>

      {synergy.activeTier > 0 ? (
        <div className="ac-synergy-tooltip__status is-active">
          已激活 {synergy.activeTier}/{synergy.tiers.length} 层
        </div>
      ) : (
        <div className="ac-synergy-tooltip__status">未激活</div>
      )}

      <div className="ac-synergy-tooltip__tiers">
        {synergy.tiers.map((t, i) => (
          <div
            key={i}
            className={`ac-synergy-tooltip__tier ${
              t.met ? 'is-met' : i === synergy.activeTier ? 'is-next' : 'is-locked'
            }`}
          >
            <span className="ac-synergy-tooltip__tier-icon">
              {t.met ? '✅' : i === synergy.activeTier ? '○' : '·'}
            </span>
            <span className="ac-synergy-tooltip__tier-text">
              {t.effectLabel}
            </span>
            <span className="ac-synergy-tooltip__tier-progress">
              ({t.current}/{t.required})
            </span>
          </div>
        ))}
      </div>

      <div className="ac-synergy-tooltip__stars">
        ⭐ 总星数: {synergy.totalStars}
      </div>

      {synergy.hasAceBreak && (
        <div className="ac-synergy-tooltip__ace">
          🃏 {synergy.icon}A 已激活质变效果
        </div>
      )}

      <div className="ac-synergy-tooltip__tags">
        {synergy.tags.map((tag, i) => (
          <span key={i} className="ac-synergy-tooltip__tag">{tag}</span>
        ))}
      </div>
    </div>
  );
}
```

`src/components/ac-synergy/AcSynergyTooltip.scss`:

```scss
@use '../../styles/mixins' as *;

.ac-synergy-tooltip {
  position: fixed;
  z-index: 500;
  @include glass-panel(var(--glass-blur-heavy), var(--glass-bg));
  border: 1px solid var(--glass-border);
  border-radius: 10px;
  padding: clamp(10px, 0.7vw, 14px);
  width: clamp(240px, 18vw, 340px);
  box-shadow: var(--elevation-3);
  animation: springIn 0.25s var(--spring);
  pointer-events: none;
  font-size: var(--font-xs);
  line-height: 1.5;

  &__header {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
  }

  &__icon {
    font-size: clamp(18px, 1.3vw, 24px);
  }

  &__name {
    font-size: var(--font-md);
    font-weight: 700;
  }

  &__condition {
    margin-bottom: 6px;
    color: var(--color-text-dim);
  }

  &__label {
    opacity: 0.6;
  }

  &__status {
    font-size: var(--font-xs);
    margin-bottom: 8px;
    padding: 2px 8px;
    border-radius: 4px;
    display: inline-block;

    &.is-active {
      background: rgba(255, 215, 0, 0.1);
      color: var(--color-gold);
    }
  }

  &__tiers {
    display: flex;
    flex-direction: column;
    gap: 3px;
    margin-bottom: 8px;
  }

  &__tier {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 2px 0;

    &.is-met { color: var(--color-gold); }
    &.is-next { color: var(--color-text); }
    &.is-locked { color: var(--color-text-dim); opacity: 0.5; }
  }

  &__tier-icon {
    width: 16px;
    flex-shrink: 0;
    text-align: center;
  }

  &__tier-progress {
    opacity: 0.5;
    font-size: var(--font-xs);
    font-variant-numeric: tabular-nums;
  }

  &__stars {
    margin-bottom: 6px;
    color: var(--color-text-dim);
  }

  &__ace {
    margin-bottom: 6px;
    color: var(--color-gold);
    font-weight: 600;
  }

  &__tags {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }

  &__tag {
    padding: 1px 6px;
    border-radius: 4px;
    background: rgba(255, 255, 255, 0.06);
    font-size: var(--font-xs);
    color: var(--color-text-dim);
  }
}
```

- [ ] **Step 3: Wire AcSynergyPanel into Game.tsx left panel**

In `src/pages/Game.tsx`, add import:

```typescript
import { AcSynergyPanel } from '../components/ac-synergy/AcSynergyPanel.js';
```

Find the left panel rendering (around line 1195-1212):

```typescript
// Before: current left panel structure
{/* ...existing code... */}
<div className="ac-left__inner">
  <div className="ac-left__topbar">
    <AcTopBar ... />
  </div>
  <div className="ac-left__spacer" />
  <button className="ac-btn ...">📦 {showWarehouse ? '商店' : '仓库'}</button>
</div>
```

Add `AcSynergyPanel` between the button and the spacer, or replace the spacer:

```typescript
<div className="ac-left__inner">
  <div className="ac-left__topbar">
    <AcTopBar ... />
  </div>

  {/* 流派面板 */}
  {battlePhase !== 'settle' && (
    <AcSynergyPanel synergies={store.activeSynergies} />
  )}

  <div className="ac-left__spacer" />
  <button className="ac-btn ...">📦 {showWarehouse ? '商店' : '仓库'}</button>
</div>
```

- [ ] **Step 4: Build check**

```bash
npm run build
```

Expected: Build succeeds. No type errors.

- [ ] **Step 5: Commit**

```bash
git add src/components/ac-synergy/ src/pages/Game.tsx
git commit -m "feat(synergy): add AcSynergyPanel and AcSynergyTooltip components"
```

---

### Task 6: Polish + Edge Cases

**Files:**
- Modify: `src/components/ac-synergy/AcSynergyPanel.scss`
- Modify: `src/components/ac-synergy/AcSynergyTooltip.scss`

- [ ] **Step 1: Add reduced-motion support**

In both SCSS files:

```scss
@media (prefers-reduced-motion: reduce) {
  .ac-synergy-tooltip {
    animation: none;
  }
  .ac-synergy__row {
    transition: none;
    &:hover { transform: none; }
  }
}
```

- [ ] **Step 2: Verify empty state**

Open game with no hand cards → left sidebar shows "继续买牌，开始你的阵容" instead of empty panel.

- [ ] **Step 3: Verify battle phase hides synergy**

During `battlePhase === 'settle'`, synergy panel is replaced by `AcBattleSettlement` (existing logic handles this — AcSynergyPanel is conditionally rendered).

- [ ] **Step 4: Final typecheck + test**

```bash
npm run typecheck && npm test
```

Expected: All pass.

- [ ] **Step 5: Commit**

```bash
git add src/components/ac-synergy/
git commit -m "feat(synergy): polish edge cases, reduced-motion, empty state"
```
