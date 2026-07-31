# ♟️ 流派系统 v2 实现计划（牌型融合版）

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Base:** feat/shop-rank-alignment 分支
> **Target:** master branch, 创建 feat/synergy-v2 新分支
>
> **⚠️ 变更记录（2026-07-31 · v3）：** 本计划中的「牌型挂钩 / HandRankHook」部分已**实现后移除**——`evaluateHandRankBonuses()`、`activeHandRankBonuses`、`hasHandRankBonus`、`handRankHooks` 已全部删除，流派只保留层阶基础效果。本计划保留作为历史参考。
> **⚠️ 变更记录（2026-07-31 · v4）：** ⑪🧲同频共振（Step 4.1-4.3 共振实现）已整体移除，现存 11 套流派。本计划保留作为历史参考。

**Goal:** Integrate hand rank evaluation into synergy system as "HandRankHooks", remove overflow system, add 2 new position-based synergies, update UI.

**Architecture:** 
- `synergy-engine.ts` gains `evaluateHandRankBonuses()` — calls `evaluateWindows()` internally
- `SynergyState` gains `activeHandRankBonuses: HandRankHook[]`
- `battle-resolver.ts` loses `collectAllMultipliers` / `computeOverflow` / `calcStackedMultiplier` — damage bases on `card.number × card.rank` only plus synergy bonuses
- New synergies: "同频共振" (position adjacency) and "孤注一掷" (center focus)
- UI: SynergyPanel and Tooltip show hand rank hook status per synergy line

---

## Global Constraints

- All synergy calculation must be pure functions
- `evaluateWindows()` stays in `hand-evaluator.ts` but is called from `synergy-engine.ts`, not `battle-resolver.ts`
- `OverflowRule` types stay in `golem.ts` (marked deprecated, not deleted — avoid breaking existing imports)
- `AcHandType` / `HAND_TYPE_MULTIPLIERS` stay in `golem.ts` but UNUSED in battle calculation (only used for hook conditions now)
- Follow naming: camelCase functions, PascalCase types/components
- Apple HIG styling for all new UI
- No new npm dependencies

---

### Phase 1: Type Changes + Battle Engine Cleanup

**Files:**
- Modify: `src/types/synergy.ts`
- Modify: `src/types/golem.ts`
- Modify: `src/server/battle-resolver.ts`
- Modify: `src/server/hand-evaluator.ts`
- Create: `src/server/battle-resolver.test.ts` (updated)

**Goal:** Strip overflow/multiplier logic from battle engine, add HandRankHook type to synergy state.

#### Step 1.1: Add HandRankHook types

In `src/types/synergy.ts`, add:

```typescript
import type { AcHandType } from './golem.js';

/** 牌型挂钩：由窗口牌型触发的流派额外效果 */
export interface HandRankHook {
  handType: AcHandType;
  description: string;
  effectId: string;
  isActive: boolean;
}

// SynergyState 新增字段：
export interface SynergyState {
  // ... 原字段（id, name, icon, conditionLabel, tiers, activeTier, totalStars, hasAceBreak, tags, sortWeight）
  /** 牌型挂钩（v2 新增） */
  activeHandRankBonuses: HandRankHook[];
}
```

Also rename `sortWeight` sort logic:

```typescript
// 排序：激活Tier > 挂钩数 > 完成率
const sortWeight = activeTier * 1000 + activeHandRankBonuses.filter(h => h.isActive).length * 100 + ...
```

- [ ] **Step 1.1: Edit `src/types/synergy.ts`** — add HandRankHook type, add field to SynergyState, update sortWeight comment

#### Step 1.2: Mark overflow as deprecated in golem.ts

- [ ] **Step 1.2: Edit `src/types/golem.ts`** — add JSDoc `@deprecated` to `OverflowRule` and `OverflowRuleType`, remove `overflowRule` from `WindowResult`

#### Step 1.3: Clean battle-resolver.ts

Remove the following functions and their usages:
- `MULTIPLIER_DECAY` constant
- `calcStackedMultiplier()`
- `getWindowBoardPositions()`
- `computeWindowOverflow()`
- `computeAllOverflow()`
- `collectAllMultipliers()`
- `calcEffectValue()`

Change `CardState`:
```typescript
interface CardState {
  card: AcCard;
  nextTriggerTime: number;
  effectType: AcEffectType;
  baseEffectValue: number; // was: calculated with multipliers, now: card.number × card.rank
  hasTriggered?: boolean;
}
```

Change `resolveBattle` signature (keep `playerSynergies` param, remove window/overflow logic inside):

```typescript
export function resolveBattle(
  playerCards: (AcCard | null)[],
  opponentCards: (AcCard | null)[],
  playerSynergies?: SynergyState[],
): BattleResult {
  // 不再调用 evaluateWindows / computeAllOverflow / collectAllMultipliers
  // 卡牌初始化时 baseEffectValue = card.number × card.rank (不再乘牌型倍率)
  
  // 流派效果和牌型挂钩从 playerSynergies 读取
  // 对手侧用基础值计算（不受玩家流派影响）
}
```

- [ ] **Step 1.3: Edit `src/server/battle-resolver.ts`** — remove overflow/multiplier functions, simplify CardState, update resolveBattle

#### Step 1.4: Verify typecheck

```bash
npm run typecheck
```

Expected: Type errors only in synergy-engine (which we're about to update) and test files.

- [ ] **Step 1.4: Run typecheck and fix any unexpected errors**

---

### Phase 2: Synergy Engine v2 — Hand Rank Integration

**Files:**
- Modify: `src/server/synergy-engine.ts`
- Modify: `src/server/synergy-engine.test.ts`

**Goal:** Engine now evaluates windows internally and attaches hand rank hooks to each synergy state.

#### Step 2.1: Add HandRankHook definitions to SYNERGY_DEFINITIONS

Extend `SynergyTierDef` with handRankHooks:

```typescript
interface SynergyTierDef {
  tier: 1 | 2 | 3;
  required: number;
  effectLabel: (stars: number) => string;
  /** v2: 牌型挂钩定义 */
  handRankHooks?: Array<{
    handType: AcHandType;
    effectId: string;
    description: (stars: number) => string;
    /** 仅当该 tier 激活时是否检查挂钩（tier未激活时挂钩不生效） */
    requiresTierActive: boolean; // true: 挂钩只在 tier 激活后检查
  }>;
}
```

Add hooks to all 10 synergy definitions. Example for 永恒之心:

```typescript
{
  id: 'heart-eternal', name: '永恒之心', icon: '♥',
  condition: { type: 'suit', suit: S.HEART, required: [2, 4, 6] },
  tiers: [
    { 
      tier: 1, required: 2, 
      effectLabel: (s) => `治疗 +${s * 3}%`,
      handRankHooks: [
        { handType: AcHandType.ONE_PAIR, effectId: 'heal_target+1', 
          description: () => `治疗目标 +1`, requiresTierActive: true },
      ],
    },
    { 
      tier: 2, required: 4,
      effectLabel: (s) => `溢出 ${s * 2}% → 护盾`,
      handRankHooks: [
        { handType: AcHandType.FLUSH, effectId: 'overflow_x1.5',
          description: () => `转化率 ×1.5`, requiresTierActive: true },
      ],
    },
    { 
      tier: 3, required: 6,
      effectLabel: (s) => `每8s回复 ${(3 + s * 0.5).toFixed(1)} HP`,
      handRankHooks: [
        { handType: AcHandType.STRAIGHT_FLUSH, effectId: 'tick_interval_6s',
          description: () => `间隔降至6s`, requiresTierActive: true },
        { handType: AcHandType.ROYAL_FLUSH, effectId: 'clean_dot_on_tick',
          description: () => `回复清DoT`, requiresTierActive: true },
      ],
    },
  ],
  aceBreak: { suit: S.HEART, description: '治疗可暴击(1.5-3倍)' },
  tags: ['🏥回复', '🛡️持久', '大后期'],
},
```

- [ ] **Step 2.1: Edit `src/server/synergy-engine.ts`** — add handRankHooks to all 10 synergy definitions, extend SynergyTierDef

#### Step 2.2: Add evaluateHandRankBonuses function

```typescript
import { evaluateWindows } from './hand-evaluator.js';
import type { WindowResult } from '../types/golem.js';
import { AcHandType } from '../types/golem.js';

function evaluateHandRankBonuses(
  def: SynergyDef,
  activeTier: number,
  windows: WindowResult[],
  cards: AcCard[],
): HandRankHook[] {
  const hooks: HandRankHook[] = [];
  if (cards.length === 0) return hooks;

  // 收集所有窗口中出现的牌型
  const handTypesInWindows = new Set<AcHandType>();
  for (const w of windows) {
    handTypesInWindows.add(w.handType);
  }

  // 遍历所有 tier 的挂钩
  for (const tierDef of def.tiers) {
    if (!tierDef.handRankHooks) continue;
    
    for (const hookDef of tierDef.handRankHooks) {
      const shouldCheck = hookDef.requiresTierActive ? activeTier >= tierDef.tier : true;
      const isActive = shouldCheck && handTypesInWindows.has(hookDef.handType);
      
      hooks.push({
        handType: hookDef.handType,
        description: hookDef.description(totalStars),
        effectId: hookDef.effectId,
        isActive,
      });
    }
  }

  return hooks;
}
```

- [ ] **Step 2.2: Edit `src/server/synergy-engine.ts`** — add evaluateHandRankBonuses, import evaluateWindows, update calculateSynergies to call it

#### Step 2.3: Update calculateSynergies to pass hand rank info

Modify `calculateSynergies`:

```typescript
export function calculateSynergies(handCards: (AcCard | null)[]): SynergyState[] {
  const cards = handCards.filter((c): c is AcCard => c !== null);
  if (cards.length === 0) return [];

  // 计算窗口牌型（所有流派共享一组窗口结果）
  const windows = evaluateWindows(handCards);
  const result: SynergyState[] = [];

  for (const def of SYNERGY_DEFINITIONS) {
    // ... 现有计数逻辑（不变）...
    
    // 牌型挂钩评估
    const activeHandRankBonuses = evaluateHandRankBonuses(
      def, activeTier, windows, matchingCards
    );

    // 更新排序权重
    const bonusCount = activeHandRankBonuses.filter(h => h.isActive).length;
    const sortWeight = activeTier * 1000 + bonusCount * 100 + Math.round(completionRate * 100);

    result.push({
      // ... 现有字段 ...
      activeHandRankBonuses,
      sortWeight, // 更新
    });
  }
  return result;
}
```

- [ ] **Step 2.3: Edit `src/server/synergy-engine.ts`** — update calculateSynergies to integrate window evaluation and hand rank bonuses

#### Step 2.4: Update test file

- [ ] **Step 2.4: Edit `src/server/synergy-engine.test.ts`** — add tests for hand rank bonus detection:

```typescript
it('heart-eternal T2 activates FLUSH hook when board has flush', () => {
  // 5 hearts arranged to create a flush window
  const hand: (AcCard | null)[] = [
    makeCard(AcSuit.HEART, 2),
    makeCard(AcSuit.HEART, 4),
    makeCard(AcSuit.HEART, 5),
    makeCard(AcSuit.HEART, 7),
    makeCard(AcSuit.HEART, 9),
    makeCard(AcSuit.HEART, 10),
    null, null, null,
  ];
  const result = calculateSynergies(hand);
  const eternal = result.find(s => s.id === 'heart-eternal')!;
  const flushHooks = eternal.activeHandRankBonuses.filter(
    h => h.handType === AcHandType.FLUSH
  );
  assert.ok(flushHooks.length > 0);
  assert.ok(flushHooks[0].isActive);
});

it('no hand rank hooks when no windows meet conditions', () => {
  // Mixed suits → no flush
  // Non-sequential numbers → no straight
  const hand: (AcCard | null)[] = [
    makeCard(AcSuit.HEART, 2),
    makeCard(AcSuit.SPADE, 7),
    makeCard(AcSuit.DIAMOND, 5),
    makeCard(AcSuit.CLUB, 10),
    makeCard(AcSuit.HEART, 3),
    null, null, null, null,
  ];
  const result = calculateSynergies(hand);
  const eternal = result.find(s => s.id === 'heart-eternal');
  // 2 hearts → T1 active
  if (eternal) {
    const pairHooks = eternal.activeHandRankBonuses.filter(
      h => h.handType === AcHandType.ONE_PAIR
    );
    // Should NOT have ONE_PAIR since this board has no pair
    assert.equal(pairHooks.length, 0);
  }
});
```

#### Step 2.5: Verify

```bash
npm run typecheck
npx tsx --test src/server/synergy-engine.test.ts
```

- [ ] **Step 2.5: Run typecheck + engine tests**

---

### Phase 3: Battle Resolver — Use Synergy HandRankHooks

**Files:**
- Modify: `src/server/battle-resolver.ts`
- Modify: `src/server/battle-resolver.test.ts`

**Goal:** Remove all window/overflow logic from battle engine, replace with synergy-based hand rank hook lookups in triggerCard.

#### Step 3.1: Clean resolveBattle entry

```typescript
export function resolveBattle(
  playerCards: (AcCard | null)[],
  opponentCards: (AcCard | null)[],
  playerSynergies?: SynergyState[],
): BattleResult {
  // 不再调用 evaluateWindows / computeAllOverflow
  
  const playerCardsState: CardState[] = [];
  for (let i = 0; i < playerCards.length; i++) {
    const c = playerCards[i];
    if (!c) continue;
    
    // 基础效果值 = 牌面数值 × 星级(不再乘牌型倍率)
    const baseEffectValue = c.number * c.rank;
    
    let nextTriggerTime: number = c.number;
    
    // ⚡ 疾风快攻 CD缩减（同现逻辑）
    if (isSynergyActive(playerSynergies, 'swift-rush')) { /* ... */ }
    // 💥 聚能重击 首轮CD缩减（同现逻辑）
    if (isSynergyActive(playerSynergies, 'heavy-strike')) { /* ... */ }
    
    playerCardsState.push({
      card: c,
      nextTriggerTime,
      effectType: getEffectType(c.suit),
      baseEffectValue,
      hasTriggered: false,
    });
  }
  
  // 对手同样简化
  // ...
}
```

- [ ] **Step 3.1: Edit `src/server/battle-resolver.ts`** — clean resolveBattle entry, remove window/overflow calls, simplify CardState init

#### Step 3.2: Update triggerCard to read hand rank bonuses

Add helper to check hand rank hook activation:

```typescript
function hasHandRankBonus(synergies: SynergyState[] | undefined, synergyId: string, effectId: string): boolean {
  if (!synergies) return false;
  const synergy = synergies.find(s => s.id === synergyId);
  if (!synergy) return false;
  return synergy.activeHandRankBonuses.some(h => h.effectId === effectId && h.isActive);
}
```

In triggerCard, replace old multiplier-based bonus with synergy handRankHook checks:

```typescript
// ♥ 永恒之心 triggerCard 中：
case AcEffectType.HEAL: {
  // 基础加成（同现）
  let healBonus = 1;
  if (isSynergyActive(playerSynergies, 'heart-eternal', 1)) {
    healBonus = 1 + synergyStars(playerSynergies, 'heart-eternal') * 0.03;
  }
  
  const totalHeal = baseEv * healBonus;
  
  // 牌型挂钩：有对子→治疗目标+1
  if (hasHandRankBonus(playerSynergies, 'heart-eternal', 'heal_target+1')) {
    // 额外治疗一个随机受伤友方（或者直接*1.2）
    owner.hp += Math.floor(totalHeal * 0.2);
  }
  
  // ...
}
```

- [ ] **Step 3.2: Edit `src/server/battle-resolver.ts`** — add hasHandRankBonus helper, update triggerCard to use hand rank hook checks for all relevant synergies

#### Step 3.3: Update battle resolver tests

- [ ] **Step 3.3: Edit `src/server/battle-resolver.test.ts`** — update tests for new calculation:
  - Remove tests that check specific multiplier values from old system
  - Add tests verifying hand rank hooks are applied (e.g., 6♠ with flush window → check for double damage events)
  - Add test for 同频共振 chain calculation
  - Add test for 孤注一掷 center card condition

#### Step 3.4: Verify

```bash
npm run typecheck
npm test
```

- [ ] **Step 3.4: Run all tests**

---

### Phase 4: Phase 4: New Synergies Implementation

**Files:**
- Modify: `src/server/synergy-engine.ts` (add ⑪⑫ definitions)
- Modify: `src/types/synergy.ts` (if new types needed)
- Modify: `src/server/battle-resolver.ts` (add ⑪⑫ battle effects)

#### Step 4.1: Add Resonance (同频共振) synergy

Add to `SYNERGY_DEFINITIONS`:

```typescript
{
  id: 'resonance', name: '同频共振', icon: '🧲',
  condition: { type: 'resonance_chain', required: [1, 2, 3] }, // 新条件类型
  tiers: [
    { tier: 1, required: 1, effectLabel: (s) => `共享CD，强度+${(s * 2).toFixed(0)}%` },
    { tier: 2, required: 2, effectLabel: (s) => `${(20 + s).toFixed(0)}% 跨链触发` },
    { tier: 3, required: 3, effectLabel: () => `全场共振(衰减30%)` },
  ],
  tags: ['🧲链接', '🔄共振', '反直觉'],
},
```

Add `resonance_chain` condition type to `SynergyCondition`:

```typescript
export type SynergyCondition =
  | { type: 'suit'; suit: AcSuit; required: [number, number, number] }
  | { type: 'two_suit'; suits: [AcSuit, AcSuit]; required: [number, number, number] }
  | { type: 'number_range'; range: [number, number]; required: [number, number, number] }
  | { type: 'resonance_chain'; required: [number, number, number] };
```

Add `findResonanceChains()` and `countResonanceChains()` to engine.

Add hand rank hooks for resonance (same as design).

- [ ] **Step 4.1: Edit `src/server/synergy-engine.ts`** — add resonance chain condition type, findResonanceChains(), resonance synergy definition

#### Step 4.2: Add All-In (孤注一掷) synergy

Add to `SYNERGY_DEFINITIONS`:

```typescript
{
  id: 'all-in', name: '孤注一掷', icon: '🎯',
  condition: { type: 'center_card', required: [1, 2, 3] }, // 新条件类型
  tiers: [
    { tier: 1, required: 1, effectLabel: (s) => `中心CD-15%，效果+${(s * 10).toFixed(0)}%` },
    { tier: 2, required: 2, effectLabel: () => `中心触发2次，邻牌CD+10%` },
    { tier: 3, required: 3, effectLabel: () => `中心Boss化(×3、无敌2s)` },
  ],
  aceBreak: { suit: AcSuit.SPADE, description: '满穿+斩杀线20%' },
  tags: ['🎯聚焦', '💥高风险', '🃏养C位'],
},
```

Add `center_card` condition type:

```typescript
| { type: 'center_card'; required: [number, number, number] };
```

Add `checkAllInCondition()` function.

- [ ] **Step 4.2: Edit `src/server/synergy-engine.ts`** — add center_card condition type, checkAllInCondition(), all-in synergy definition

#### Step 4.3: Add resonance battle effects

In `battle-resolver.ts`:

```typescript
// 在卡牌初始化后
// 🧲 同频共振 T1: 共享CD
if (isSynergyActive(playerSynergies, 'resonance', 1)) {
  const chains = findResonanceChains(playerCards); // 引擎已计算
  for (const chain of chains) {
    const chainCards = chain.indices
      .map(i => playerCardsState.find(cs => cs.card.id === handCards[i]?.id))
      .filter(Boolean);
    if (chainCards.length >= 2) {
      const avgCd = chainCards.reduce((s, c) => s + c!.nextTriggerTime, 0) / chainCards.length;
      chainCards.forEach(c => { if (c) c.nextTriggerTime = avgCd; });
    }
  }
}
```

- [ ] **Step 4.3: Edit `src/server/battle-resolver.ts`** — add resonance effects in battle loop

#### Step 4.4: Add all-in battle effects

- [ ] **Step 4.4: Edit `src/server/battle-resolver.ts`** — add all-in effects: center card CD reduction, double trigger, boss mode

#### Step 4.5: Add engine tests for new synergies

- [ ] **Step 4.5: Edit `src/server/synergy-engine.test.ts`** — add tests:
  - 相邻同数字 → 检测到 1 条链
  - 相邻三对同数字 → 3 链
  - 中心牌最高 → T1
  - 中心牌远超其他 → T3

#### Step 4.6: Run all tests

```bash
npm run typecheck
npm test
```

- [ ] **Step 4.6: Run all tests**

---

### Phase 5: UI Updates

**Files:**
- Modify: `src/components/ac-synergy/AcSynergyPanel.tsx`
- Modify: `src/components/ac-synergy/AcSynergyPanel.scss`
- Modify: `src/components/ac-synergy/AcSynergyTooltip.tsx`
- Modify: `src/components/ac-synergy/AcSynergyTooltip.scss`

#### Step 5.1: Show hand rank hooks in synergy rows

In `AcSynergyPanel.tsx`, add after each synergy row's name and bars:

```tsx
{s.activeHandRankBonuses.length > 0 && (
  <div className="ac-synergy__hooks">
    {s.activeHandRankBonuses.map((h, i) => (
      <span key={i} className={`ac-synergy__hook ${h.isActive ? 'is-active' : ''}`}>
        {h.isActive ? '✓' : '☐'} {h.handType}
      </span>
    ))}
  </div>
)}
```

Style:

```scss
&__hooks {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 6px;
  margin-top: 2px;
  padding-left: calc(clamp(18px, 1.2vw, 24px) + clamp(4px, 0.3vw, 8px)); // 对齐 icon
}

&__hook {
  font-size: var(--font-xs);
  color: rgba(255, 255, 255, 0.3);
  transition: color 0.2s var(--spring);
  
  &.is-active {
    color: var(--color-gold);
  }
}
```

- [ ] **Step 5.1: Edit `AcSynergyPanel.tsx` + `AcSynergyPanel.scss`** — add hand rank hook display

#### Step 5.2: Show hand rank hooks in tooltip

In `AcSynergyTooltip.tsx`, after each tier row, add its hooks:

```tsx
{s.tiers.map((t, i) => (
  <div key={i} className={`...`}>
    {/* 现有 tier 行 */}
    {t.effectLabel}
    
    {/* 牌型挂钩 */}
    {synergy.activeHandRankBonuses
      .filter(h => /* which tier this hook belongs to */)
      .map(h => (
        <div className={`ac-synergy-tooltip__hook ${h.isActive ? 'is-active' : ''}`}>
          📍 {h.description}
        </div>
      ))
    }
  </div>
))}
```

- [ ] **Step 5.2: Edit `AcSynergyTooltip.tsx` + `AcSynergyTooltip.scss`** — add hand rank hook display in tooltip

#### Step 5.3: Full verify

```bash
npm run typecheck
npm run build
npm test
npm run test:components
```

- [ ] **Step 5.3: Full verify pipeline**

---

### Phase 6: Card Detail Panel Redesign

**Files:**
- Rewrite: `src/utils/cardDetailCalculator.ts`
- Rewrite: `src/components/ac-card/AcCardDetail.tsx`
- Rewrite: `src/components/ac-card/AcCardDetail.scss`
- Modify: `src/pages/Game.tsx`

**Goal:** Replace old hand-rank-multiplier card detail with synergy-contribution + position-info panel.

#### Step 6.1: Update CardBattleDetail types

Remove:
- `centeredWindowIndex`
- `windows: CardWindowParticipation[]`
- `stackedMultiplier`
- `CardWindowParticipation` interface
- Overflow-related types

Add:
- `synergyContributions: CardSynergyContribution[]`
- `positionInfo: CardPositionInfo | null`
- `effectBreakdown: string`

```typescript
interface CardSynergyContribution {
  synergyId: string;
  synergyName: string;
  synergyIcon: string;
  conditionLabel: string;
  current: number;
  required: number;
  activeTier: number;
  totalStars: number;
  contributes: boolean;
  activeHooks: string[];
}

interface CardPositionInfo {
  resonanceChain: { chainId: number; indices: number[]; number: number } | null;
  allInTier: number;
  isAllInCenter: boolean;
}

export interface CardBattleDetail {
  card: AcCard;
  cardIndex: number;
  effectType: AcEffectType;
  cd: number;
  baseValue: number;
  effectValue: number;
  effectBreakdown: string;
  synergyContributions: CardSynergyContribution[];
  positionInfo: CardPositionInfo | null;
}
```

- [ ] **Step 6.1: Edit `src/utils/cardDetailCalculator.ts`** — update types

#### Step 6.2: Rewrite computeCardDetail

New signature:
```typescript
export function computeCardDetail(
  cards: (AcCard | null)[],
  cardIndex: number,
  activeSynergies: SynergyState[],
): CardBattleDetail | null
```

Logic:
1. Basic card info (card, index, effectType, cd, baseValue)
2. Filter synergies this card contributes to
3. Compute position info (resonance chain, all-in)
4. Compute synergy bonus = sum of all applicable synergy bonuses
5. effectValue = baseValue + synergyBonus
6. Build effectBreakdown string

Remove all `evaluateWindows`, `computeOverflow`, `collectAllMultipliers` calls.

- [ ] **Step 6.2: Edit `src/utils/cardDetailCalculator.ts`** — rewrite computeCardDetail

#### Step 6.3: Rewrite AcCardDetail component

New layout:
```
┌─ AcCardDetail ──────────────────────────┐
│  Section 1: IDENTITY + BIG VALUE + CD    │
│  Section 2: SYNERGY CONTRIBUTION         │
│  Section 3: POSITION INFO                │
│  Section 4: EFFECT BREAKDOWN             │
└──────────────────────────────────────────┘
```

Show synergy contributions as compact rows with progress + active hooks.
Show position info only when relevant.
Replace formula-based stats with simple breakdown line.

- [ ] **Step 6.3: Edit `src/components/ac-card/AcCardDetail.tsx`** — new layout

#### Step 6.4: Update component styles

Replace window/stat sections with new synergy/position sections.
Keep Apple HIG styling (glass, spring animation, elevation shadow).
Add compact progress bar style for synergy rows.

- [ ] **Step 6.4: Edit `src/components/ac-card/AcCardDetail.scss`** — new styles

#### Step 6.5: Update Game.tsx

```typescript
// Before
const detail = computeCardDetail(s.handCards, idx);

// After (pass activeSynergies)
const detail = computeCardDetail(s.handCards, idx, s.activeSynergies);
```

- [ ] **Step 6.5: Edit `src/pages/Game.tsx`** — pass activeSynergies to computeCardDetail

#### Step 6.6: Verify

```bash
npm run typecheck
npm run build
```

- [ ] **Step 6.6: Run typecheck + build**

---

### Phase 7: Cleanup & Polish

#### Step 6.1: Remove deprecated code

- [ ] **Step 6.1:** Search for any remaining usages of `calcStackedMultiplier`, `collectAllMultipliers`, `MULTIPLIER_DECAY` — remove if found

#### Step 6.2: Remove overflow rule from hand-evaluator.ts

- [ ] **Step 6.2:** In `hand-evaluator.ts`, remove `getOverflowRule()` function and its usages in `evaluateHand()`. Remove `HAND_TYPE_MULTIPLIERS` usage from overflow (not from the file — keep multiplier values but remove overflow-related code).

#### Step 6.3: Update design documents

- [ ] **Step 6.3:** Update `docs/design.md` to reflect:
  - Hand rank no longer independent multiplier
  - Overflow system removed
  - 12 synergies (10 original + 2 new)
  - Hand rank bonuses integrated into synergies

#### Step 6.4: Update memory

- [ ] **Step 6.4:** Update memory for synergy v2 changes

---

## Migration Path (No Breaking Changes)

| 步骤 | 影响 | 兼容性 |
|------|------|--------|
| Phase 1: 类型 + 引擎清理 | `battle-resolver.ts` 内部重构 | 外部调用 `resolveBattle` 签名不变 |
| Phase 2: 引擎更新 | `calculateSynergies` 返回含 `activeHandRankBonuses` | ✅ 新增字段，旧store忽略即可 |
| Phase 3: 战斗读取挂钩 | `triggerCard` 读取新字段 | ✅ 空值安全（`undefined` → 无挂钩） |
| Phase 4: 新流派 | 新增引擎逻辑 | ✅ 旧存档不触发新流派条件 |
| Phase 5: UI | 新增挂钩显示 | ✅ 旧 synergyState 无 hooks → 不渲染 |

整个流程可以在一个分支上完成，无需破坏性变更。

---

## 测试覆盖要求

| 模块 | 测试 | 数量 |
|------|------|------|
| synergy-engine | 10 既有流派挂钩检测 | 至少 1/流派 = 10 |
| synergy-engine | 2 新流派条件 | 4 |
| synergy-engine | 边界：全null、无窗口挂钩 | 2 |
| battle-resolver | 挂钩在战斗中的效果 | 4 |
| battle-resolver | 新流派战斗效果 | 4 |
| UI | 渲染/空状态（手动+组件测试） | 2 |
