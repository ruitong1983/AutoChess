# 流派系统 P0 精准修复 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 修复流派系统 12 处 P0 死机制/误导/数值虚标（⑪🧲同频共振 已移除，现存 11 套）。

**Architecture:** 战斗行为改动集中在 `src/server/battle-resolver.ts`（纯函数模拟器），流派面板文案改动集中在 `src/server/synergy-engine.ts`（`SYNERGY_DEFINITIONS` 的 `effectLabel` / `aceBreak.description`）。每处行为改动先用 `node:test` 写失败测试（复用现有 `makeSynergy` / `card` 辅助函数），再实现，最后跑平衡评估脚本 `scripts/evaluate-synergy-strength.ts` 复核强度基线。

**Tech Stack:** TypeScript strict · node:test（tsx runner）· better-sqlite3（评估脚本用）

**Spec:** `docs/superpowers/specs/2026-07-31-synergy-p0-fix-design.md`（已提交 `68dcf55`）

## Global Constraints

- 引擎必须保持**纯函数、零外部依赖**（不可在 battle-resolver 引入副作用/IO）。
- 所有随机操作必须走注入的 `rng: Rng`（测试可注入确定性 rng）。
- 类型安全：禁止 `any`；枚举 switch 必须 `default: assertNever(value)`。
- 保持 11 套流派的 **id、condition、tiers.required、数量断点完全不变**（⑪🧲同频共振 已移除），只允许改 `effectLabel` 文本、`aceBreak.description` 文本、以及战斗引擎中对应效果的**数值/触发逻辑**。
- 中文文案沿用现有术语（治疗/护盾/攻击/DoT/CD/星/链）。
- 每次提交只含当前任务的改动。

---

### Task 1: ②♠ 暗影刺杀 T2 — 攻击概率重置CD

**Files:**
- Modify: `src/server/battle-resolver.ts`（玩家侧死机制替换 + 对手侧补同机制 + 移除 `prevOpponentHp`）
- Modify: `src/server/synergy-engine.ts`（② T2 `effectLabel`）
- Test: `src/server/battle-resolver.test.ts`

**Interfaces:**
- Consumes: 现有 `resolveBattle(playerCards, opponentCards, playerSynergies?, heroContext?, opponentSynergies?, rng?)`、`Rng`（来自 `./rng.js`）、测试辅助 `s()/d()/makeSynergy()`
- Produces: 无新导出。战斗行为：♠ 攻击触发后有概率 `cs.nextTriggerTime = time`（立即再触发）

- [ ] **Step 1: 在测试文件顶部加 rng 注入辅助，并新增失败测试**

`src/server/battle-resolver.test.ts` 顶部 import 后追加：

```ts
import type { Rng } from './rng.js';

/** 构造确定性 rng：random() 恒返回指定值（0 → 所有概率 roll 必中） */
function procRng(value: number): Rng {
  return {
    next: () => value,
    random: () => value,
    shuffle: <T>(arr: readonly T[]): T[] => [...arr],
  };
}
```

在 `describe('流派集成 — 暗影刺杀 ♠', ...)` 块内追加：

```ts
  it('T2 攻击后有概率重置自身CD（连击）', () => {
    // ♠6 solo + T2 激活 + rng 恒 0 → 每次攻击都重置CD
    // 无机制基线：60s/6s ≈ 10 次攻击
    // 有机制：每 0.2s 连击一次，对手 ~9.6s 被击杀，约 19 次攻击
    const p: (AcCard | null)[] = [s(6), null, null, null, null, null, null, null, null];
    const o: (AcCard | null)[] = [d(10), null, null, null, null, null, null, null, null];
    const synergies: SynergyState[] = [makeSynergy('spade-assassin', 2, 6)];
    const result = resolveBattle(p, o, synergies, undefined, undefined, procRng(0));
    const spadeAtks = result.events.filter(e => e.cardId === 'spade-6' && e.effectType === AcEffectType.ATTACK);
    assert.ok(spadeAtks.length > 15, `attack count ${spadeAtks.length} should exceed 15`);
  });
```

- [ ] **Step 2: 运行确认失败**

Run: `npx tsx --test src/server/battle-resolver.test.ts`
Expected: FAIL — `attack count 10 should exceed 15`（当前死机制下 ♠6 约 10 次攻击）

- [ ] **Step 3: 实现战斗逻辑**

`src/server/battle-resolver.ts`：

**(a)** 删除玩家侧行 441 的 `const prevOpponentHp = opponent.hp;`（改后不再使用，否则 noUnusedLocals 报错）。

**(b)** 玩家侧 454-462 死机制块替换为：

```ts
        // ② ♠ 暗影刺杀 Tier 2: 攻击概率重置自身CD（连击）
        if (isSynergyActive(playerSynergies, 'spade-assassin', 2) && cs.effectType === AcEffectType.ATTACK) {
          const refreshChance = 0.30 + synergyStars(playerSynergies, 'spade-assassin') * 0.01;
          if (_rng.random() < refreshChance) {
            cs.nextTriggerTime = time;
          }
        }
```

**(c)** 对手侧（对手循环内、`cs.nextTriggerTime = time + cs.card.number;` 之后、heavy-strike T3 块之前）新增同机制：

```ts
        // ② ♠ 暗影刺杀 Tier 2: 攻击概率重置自身CD（对手侧）
        if (isSynergyActive(opponentSynergies, 'spade-assassin', 2) && cs.effectType === AcEffectType.ATTACK) {
          const refreshChance = 0.30 + synergyStars(opponentSynergies, 'spade-assassin') * 0.01;
          if (_rng.random() < refreshChance) {
            cs.nextTriggerTime = time;
          }
        }
```

**(d)** `src/server/synergy-engine.ts` ② 暗影刺杀 T2 `effectLabel`：

```ts
      { tier: 2, required: 4, effectLabel: (s) => `攻击 ${30 + s}% 概率重置CD` },
```

- [ ] **Step 4: 运行确认通过**

Run: `npx tsx --test src/server/battle-resolver.test.ts`
Expected: PASS（spade-6 攻击数 > 15）

- [ ] **Step 5: 提交**

```bash
git add src/server/battle-resolver.ts src/server/synergy-engine.ts src/server/battle-resolver.test.ts
git commit -m "fix(synergy): ②♠T2 攻击概率重置CD 替代死机制击杀刷新"
```

---

### Task 2: ④♣ 瘟疫之源 T2 — DoT持续+3s + AceBreak 文案

**Files:**
- Modify: `src/server/battle-resolver.ts`（DOT case：移除 T2 的 0.2%/星，duration 8→11）
- Modify: `src/server/synergy-engine.ts`（④ T2 label + AceBreak description）
- Test: `src/server/battle-resolver.test.ts`

**Interfaces:**
- Consumes: `makeSynergy('plague-source', tier, stars)`、`c()/d()` 辅助
- Produces: 无新导出。行为：♣ 直接 DoT 在 T2 激活时 `remainingDuration` 为 11（Ace 仍 `Infinity`）

- [ ] **Step 1: 新增失败测试**

`src/server/battle-resolver.test.ts` 追加（**v2 修正版**：原版用 ♣10 会因 CD=10 多次触发产生多段 DoT，跳伤事件远超 8/11 预期，数学上不可通过。改用 ♣13 + `e.time <= 25` 时间窗隔离首段 DoT）：

```ts
describe('流派集成 — 瘟疫之源 ♣ T2 DoT持续', () => {
  it('T2 时 DoT 跳伤持续更久（8s→11s）', () => {
    // ♣13(★★★) solo — CD=13s（首触发 t=13，二次触发 t=26，t=25 前只有一段 DoT）
    // 对手 3张♦★★★★ 保持护盾，存活够久
    // e.time <= 25 只统计首段 DoT 跳伤，避免二次触发污染计数
    // 有 T2：duration=11 → 首段跳伤 ≥11 次 (t=14..24)
    // 无 T2：duration=8 → 首段跳伤 ≤8 次 (t=14..21)
    const p: (AcCard | null)[] = [c(13, AcRank.GOLD), null, null, null, null, null, null, null, null];
    const o: (AcCard | null)[] = [
      d(14, AcRank.RAINBOW), d(13, AcRank.RAINBOW), d(12, AcRank.RAINBOW),
      null, null, null, null, null, null,
    ];
    const withT2: SynergyState[] = [makeSynergy('plague-source', 2, 0)];
    const withoutT2: SynergyState[] = [makeSynergy('plague-source', 1, 0)];
    const r1 = resolveBattle(p, o, withT2);
    const r2 = resolveBattle(p, o, withoutT2);
    const ticks1 = r1.events.filter(e => e.effectType === AcEffectType.DOT_TICK && e.source === 'player' && e.time <= 25).length;
    const ticks2 = r2.events.filter(e => e.effectType === AcEffectType.DOT_TICK && e.source === 'player' && e.time <= 25).length;
    assert.ok(ticks1 >= 11, `T2 ticks ${ticks1} should be >= 11`);
    assert.ok(ticks2 <= 8, `no-T2 ticks ${ticks2} should be <= 8`);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx tsx --test src/server/battle-resolver.test.ts`
Expected: FAIL — `T2 ticks 8 should be >= 11`（当前 T2 只加 0.2%/星，duration 仍 8）

- [ ] **Step 3: 实现**

`src/server/battle-resolver.ts` DOT case（现 895-917）中：

```ts
      // ⑦ ♣ 瘟疫之源 Tier 1: DoT伤害加成 (双流派支持)
      let dotBonus = 1;
      if (isSynergyActive(syn, 'plague-source', 1)) {
        dotBonus = 1 + synergyStars(syn, 'plague-source') * 0.03;
      }

      const evAdjusted = Math.round(ev * dotBonus);
      // ④♣ T2: DoT持续+3s（8s→11s），Ace 仍无限
      const duration = cs.card.number === 14
        ? Infinity
        : 8 + (isSynergyActive(syn, 'plague-source', 2) ? 3 : 0);
      const maxDotStacks = 20;
```

（即：删除原 `if (isSynergyActive(syn,'plague-source',2)) { dotBonus += stars*0.002; }`，原 `const duration = ...` 替换为上面三行。）

`src/server/synergy-engine.ts` ④ 瘟疫之源：

```ts
      { tier: 2, required: 4, effectLabel: (_s) => `DoT持续 +3s` },
```

```ts
    aceBreak: { suit: S.CLUB, description: '传染概率翻倍；自身DoT永续' },
```

- [ ] **Step 4: 运行确认通过**

Run: `npx tsx --test src/server/battle-resolver.test.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/server/battle-resolver.ts src/server/synergy-engine.ts src/server/battle-resolver.test.ts
git commit -m "fix(synergy): ④♣T2 DoT持续+3s 替代无效的0.2%/星；AceBreak文案诚实化"
```

---

### Task 3: ⑪🧲 同频共振 T1 — 恢复触发强度加成 ⛔ 已作废（v4：⑪ 整体移除）

**Files:**
- Modify: `src/server/battle-resolver.ts`（`CardState` 加字段、玩家/对手 init 标记、`triggerCard` 加成）
- Modify: `src/server/synergy-engine.ts`（⑪ T1 label）
- Test: `src/server/battle-resolver.test.ts`

**Interfaces:**
- Consumes: `findResonanceChains`（已导出）、`synergyStars`
- Produces: `CardState.inResonanceChain?: boolean`（模块内字段，供 `triggerCard` 读取）

- [ ] **Step 1: 新增失败测试**

`src/server/battle-resolver.test.ts` 追加：

```ts
describe('流派集成 — 同频共振 🧲 T1 触发强度', () => {
  it('T1 链上牌触发强度 +2%/星', () => {
    // 相邻两张 ♠5(★★★) → 链，总星数=8 → 强度 ×(1+8×0.02)=×1.16
    // ♠5★★★ base=20 → ev = round(20×1.16) = 23
    const p: (AcCard | null)[] = [
      s(5, AcRank.GOLD), s(5, AcRank.GOLD), null, null, null, null, null, null, null,
    ];
    const o: (AcCard | null)[] = [d(10), null, null, null, null, null, null, null, null];
    const synergies: SynergyState[] = [makeSynergy('resonance', 1, 8)];
    const result = resolveBattle(p, o, synergies);
    const atkEvents = result.events.filter(e => e.effectType === AcEffectType.ATTACK);
    assert.ok(atkEvents.length > 0);
    // 无加成：20；加成后：round(20×1.16)=23
    assert.strictEqual(atkEvents[0].effectValue, 23);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx tsx --test src/server/battle-resolver.test.ts`
Expected: FAIL — `Expected 20`（当前 T1 只有空壳共享CD，无强度加成）

- [ ] **Step 3: 实现**

`src/server/battle-resolver.ts`：

**(a)** `CardState` 接口（现 64-72）加字段：

```ts
interface CardState {
  card: AcCard;
  nextTriggerTime: number;
  effectType: AcEffectType;
  baseEffectValue: number;
  hasTriggered?: boolean;
  hasAcePierce?: boolean;
  /** ⑪🧲 同频共振: 是否在共振链上（T1 触发强度加成） */
  inResonanceChain?: boolean;
}
```

**(b)** 玩家侧 resonance T1 块（现 155-173）——在 `if (cs)` 分支加标记：

```ts
        const cs = playerCardsState.find(c => c.card.id === card.id);
        if (cs) {
          cs.inResonanceChain = true; // 标记链上牌
          chainCards.push(cs);
        }
```

**(c)** 对手侧 resonance T1 块（现 230-248）同样加标记：

```ts
        const cs = opponentCardsState.find(c => c.card.id === card.id);
        if (cs) {
          cs.inResonanceChain = true; // 标记链上牌
          chainCards.push(cs);
        }
```

**(d)** `triggerCard` 内、`const syn = ...` 之后、heavy-strike 块之前加加成：

```ts
  // ⑪ 🧲 同频共振 T1: 链上牌触发强度 +2%/星
  if (cs.inResonanceChain && isSynergyActive(syn, 'resonance', 1)) {
    const stars = synergyStars(syn, 'resonance');
    ev = Math.round(ev * (1 + stars * 0.02));
  }
```

`src/server/synergy-engine.ts` ⑪ 同频共振 T1 `effectLabel`：

```ts
      { tier: 1, required: 1, effectLabel: (s) => `链上牌触发强度 +${s * 2}%` },
```

- [ ] **Step 4: 运行确认通过**

Run: `npx tsx --test src/server/battle-resolver.test.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/server/battle-resolver.ts src/server/synergy-engine.ts src/server/battle-resolver.test.ts
git commit -m "fix(synergy): ⑪🧲T1 恢复触发强度+2%/星 替代空壳共享CD"
```

---

### Task 4: ⑦♻️ 圣盾永动 AceBreak — CDR上限 80% + T2 措辞

**Files:**
- Modify: `src/server/battle-resolver.ts`（`applySacredCDR` cap 分支）
- Modify: `src/server/synergy-engine.ts`（⑦ T2 label + AceBreak description）
- Test: `src/server/battle-resolver.test.ts`

**Interfaces:**
- Consumes: `hasAceBreak(synergies, 'sacred-cycle')`（模块内已有）、`makeSynergy('sacred-cycle', 3, stars, hasAceBreak)`
- Produces: 无新导出。行为：AceBreak 时 CDR cap = 80（原 T3 cap 60）

- [ ] **Step 1: 新增失败测试**

`src/server/battle-resolver.test.ts` 追加：

```ts
describe('流派集成 — 圣盾永动 ♻️ AceBreak CDR上限', () => {
  it('AceBreak 使 CDR 上限提升（更多触发次数）', () => {
    // 5张 ♦★★★★ → 开场即大额护盾，CDR 快速到上限
    // AceBreak(cap 80) vs 无(cap 60)：Ace 侧卡牌触发显著更多
    const p: (AcCard | null)[] = [
      d(6, AcRank.RAINBOW), d(7, AcRank.RAINBOW), d(8, AcRank.RAINBOW),
      d(9, AcRank.RAINBOW), d(10, AcRank.RAINBOW),
      null, null, null, null,
    ];
    const o: (AcCard | null)[] = [s(2), null, null, null, null, null, null, null, null];
    const withAce: SynergyState[] = [makeSynergy('sacred-cycle', 3, 40, true)];
    const withoutAce: SynergyState[] = [makeSynergy('sacred-cycle', 3, 40)];
    const r1 = resolveBattle(p, o, withAce);
    const r2 = resolveBattle(p, o, withoutAce);
    const shield1 = r1.events.filter(e => e.effectType === AcEffectType.SHIELD && e.source === 'player').length;
    const shield2 = r2.events.filter(e => e.effectType === AcEffectType.SHIELD && e.source === 'player').length;
    assert.ok(shield1 > shield2, `AceBreak shield triggers ${shield1} should exceed no-ace ${shield2}`);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx tsx --test src/server/battle-resolver.test.ts`
Expected: FAIL — `AceBreak shield triggers N should exceed no-ace N`（修复前 hasAceBreak 无消费点，两侧结果相同）

- [ ] **Step 3: 实现**

`src/server/battle-resolver.ts` `applySacredCDR`（现 1052-1072）cap 分支：

```ts
  let cap: number;
  if (hasAceBreak(synergies, 'sacred-cycle')) cap = 80;
  else if (isSynergyActive(synergies, 'sacred-cycle', 3)) cap = 60;
  else if (isSynergyActive(synergies, 'sacred-cycle', 2)) cap = 40;
  else cap = 20;
```

`src/server/synergy-engine.ts` ⑦ 圣盾永动：

```ts
      { tier: 2, required: 3, effectLabel: (s) => `转化率+${(s * 2).toFixed(0)}%；每10盾 CD-1%(上限40%)` },
```

```ts
    aceBreak: { suit: S.DIAMOND, description: 'CDR上限提升至80%' },
```

- [ ] **Step 4: 运行确认通过**

Run: `npx tsx --test src/server/battle-resolver.test.ts`
Expected: PASS（shield1 > shield2）

- [ ] **Step 5: 提交**

```bash
git add src/server/battle-resolver.ts src/server/synergy-engine.ts src/server/battle-resolver.test.ts
git commit -m "fix(synergy): ⑦♻️AceBreak CDR上限80%（原死Ace）；T2措辞对齐转化率"
```

---

### Task 5: ⑧💀 黑死病 AceBreak — DoT 永续

**Files:**
- Modify: `src/server/battle-resolver.ts`（black-death T2 DoT duration）
- Modify: `src/server/synergy-engine.ts`（⑧ AceBreak description）
- Test: `src/server/battle-resolver.test.ts`

**Interfaces:**
- Consumes: `hasAceBreak(syn, 'black-death')`
- Produces: 无新导出。行为：AceBreak 时黑死病 T2 挂的 DoT `remainingDuration: Infinity`

- [ ] **Step 1: 新增失败测试**

`src/server/battle-resolver.test.ts` 追加（**v2 修正版**：原版用 ♠10★★★★ + 3张♦★★★★ 数学上不可通过 —— 对手 t=12 即被攻击(160，无盾双倍)+DoT(80) 击杀，两侧都只有 2 跳，Ace 侧永远无法 >15。改用 ♠14★★★★（CD=14 首攻 t=14）+ `e.time <= 27` 时间窗隔离首段 DoT（二次攻击 t=28 前），对手 9×♦2★★★★ 持续护盾保证存活到 t=27。有 Ace：Infinity → 13 跳；无 Ace：8s → 8 跳）：

```ts
describe('流派集成 — 黑死病 💀 AceBreak DoT永不消退', () => {
  it('AceBreak 时黑死病 DoT 永续（单段DoT跳伤 > 8s 上限）', () => {
    const p: (AcCard | null)[] = [s(14, AcRank.RAINBOW), null, null, null, null, null, null, null, null];
    const o: (AcCard | null)[] = [
      d(2, AcRank.RAINBOW), d(2, AcRank.RAINBOW), d(2, AcRank.RAINBOW),
      d(2, AcRank.RAINBOW), d(2, AcRank.RAINBOW), d(2, AcRank.RAINBOW),
      d(2, AcRank.RAINBOW), d(2, AcRank.RAINBOW), d(2, AcRank.RAINBOW),
    ];
    const withAce: SynergyState[] = [makeSynergy('black-death', 2, 4, true)];
    const withoutAce: SynergyState[] = [makeSynergy('black-death', 2, 4)];
    const r1 = resolveBattle(p, o, withAce);
    const r2 = resolveBattle(p, o, withoutAce);
    const ticks1 = r1.events.filter(e => e.effectType === AcEffectType.DOT_TICK && e.source === 'player' && e.time <= 27).length;
    const ticks2 = r2.events.filter(e => e.effectType === AcEffectType.DOT_TICK && e.source === 'player' && e.time <= 27).length;
    assert.ok(ticks1 >= 11, `Ace ticks ${ticks1} should be >= 11`);
    assert.ok(ticks2 <= 8, `no-Ace ticks ${ticks2} should be <= 8`);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx tsx --test src/server/battle-resolver.test.ts`
Expected: FAIL — `Ace ticks 8 should be >= 11`（修复前 AceBreak 无消费点，duration 恒 8）

- [ ] **Step 3: 实现**

`src/server/battle-resolver.ts` black-death T2 挂 DoT 块（现 839-846）：

```ts
      // ⑧ ♠♣ 黑死病 Tier 2: 攻击额外挂1层DoT (双流派支持)
      if (isSynergyActive(syn, 'black-death', 2)) {
        enemy.dotStack.push({
          sourceCardId: cs.card.id,
          damagePerSecond: Math.round(ev),
          // ⑧ AceBreak: DoT 永续
          remainingDuration: hasAceBreak(syn, 'black-death') ? Infinity : 8,
        });
      }
```

`src/server/synergy-engine.ts` ⑧ 黑死病：

```ts
    aceBreak: { suit: S.CLUB, description: 'DoT永不消退' },
```

- [ ] **Step 4: 运行确认通过**

Run: `npx tsx --test src/server/battle-resolver.test.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/server/battle-resolver.ts src/server/synergy-engine.ts src/server/battle-resolver.test.ts
git commit -m "fix(synergy): ⑧💀AceBreak DoT永续（原死Ace）；文本去无限叠层"
```

---

### Task 6: ⑩💥 聚能重击 T3 — 首轮伤害 ×3.0

**Files:**
- Modify: `src/server/battle-resolver.ts`（heavy-strike T3 首轮 `ev *= 3.0`）
- Test: `src/server/battle-resolver.test.ts`

**Interfaces:**
- Consumes: `makeSynergy('heavy-strike', 3, stars)`
- Produces: 无新导出。行为：T3 首轮伤害 ×3.0（与 def"+200%" 对齐）

- [ ] **Step 1: 新增失败测试**

`src/server/battle-resolver.test.ts` 追加：

```ts
describe('流派集成 — 聚能重击 💥 T3 首轮伤害', () => {
  it('T3 首轮伤害 ×3.0（+200%）', () => {
    // ♠10(★★★) base=40；T3 首轮 ×3.0 = 120
    // 当前代码 ×2.0 = 80 → 断言 120 会失败
    const p: (AcCard | null)[] = [s(10, AcRank.GOLD), null, null, null, null, null, null, null, null];
    const o: (AcCard | null)[] = [d(10), null, null, null, null, null, null, null, null];
    const synergies: SynergyState[] = [makeSynergy('heavy-strike', 3, 4)];
    const result = resolveBattle(p, o, synergies);
    const atkEvents = result.events.filter(e => e.effectType === AcEffectType.ATTACK);
    assert.ok(atkEvents.length > 0);
    assert.strictEqual(atkEvents[0].effectValue, 120);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx tsx --test src/server/battle-resolver.test.ts`
Expected: FAIL — `Expected 80`（当前代码 ×2.0）

- [ ] **Step 3: 实现**

`src/server/battle-resolver.ts` heavy-strike 首轮块（现 641-653）：

```ts
    if (isSynergyActive(syn, 'heavy-strike', 3)) {
      ev *= 3.0; // +200%（三倍），与 def 对齐
      cs.hasTriggered = true;
```

- [ ] **Step 4: 运行确认通过**

Run: `npx tsx --test src/server/battle-resolver.test.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/server/battle-resolver.ts src/server/battle-resolver.test.ts
git commit -m "fix(synergy): ⑩💥T3 首轮伤害×3.0 对齐面板+200%（原×2.0虚标）"
```

---

### Task 7: ③♦ 不破金盾 AceBreak — 击破眩晕攻击者 1.5s

**Files:**
- Modify: `src/server/battle-resolver.ts`（diamond-bulwark T3 击破块追加眩晕）
- Modify: `src/server/synergy-engine.ts`（③ AceBreak description 去空话）
- Test: `src/server/battle-resolver.test.ts`

**Interfaces:**
- Consumes: `hasAceBreak(playerSynergies, 'diamond-bulwark')`、`HeroBattleState.stunUntil`（战斗主循环已有眩晕基建）
- Produces: 无新导出。行为：玩家护盾被击破且持有 AceBreak 时，攻击者（`owner`）眩晕 1.5s

- [ ] **Step 1: 新增失败测试**

`src/server/battle-resolver.test.ts` 追加（**v2 修正版**：原版玩家用 d(10,GOLD) 会因 T1/T2 同时激活得到开场盾 68 + 加成盾 59 = 127，s(14) 只削 72 破不了盾，眩晕永不触发。改用空棋盘，仅靠 T2 开场盾 68 被 72 击破）：

```ts
describe('流派集成 — 不破金盾 ♦ AceBreak 眩晕', () => {
  it('AceBreak 击破护盾时眩晕攻击者（延迟其下次触发）', () => {
    // 玩家无牌，仅靠金盾 T2 开场护盾(40+4*7=68)；♠2 每2s削1盾，t=14 时剩 62
    // 对手 ♠14(★★★★) 击破护盾(t=14, 削72盾) → 反伤 + (有Ace)眩晕攻击者1.5s
    // 数组顺序关键：♠14 在 ♠2 之前，破盾瞬间在 ♠2 被检查前眩晕
    // 无 Ace：♠2 在 t=14 正常触发
    // 有 Ace：破盾瞬间眩晕攻击者1.5s → ♠2 的 t=14 触发被跳过，延迟到 t=15.6
    const p: (AcCard | null)[] = [null, null, null, null, null, null, null, null, null];
    const o: (AcCard | null)[] = [s(14, AcRank.RAINBOW), s(2), null, null, null, null, null, null, null];
    const withAce: SynergyState[] = [makeSynergy('diamond-bulwark', 3, 4, true)];
    const withoutAce: SynergyState[] = [makeSynergy('diamond-bulwark', 3, 4)];
    const r1 = resolveBattle(p, o, withAce);
    const r2 = resolveBattle(p, o, withoutAce);
    const s2 = (r: typeof r1) => r.events.filter(e => e.cardId === 'spade-2' && e.effectType === AcEffectType.ATTACK);
    const e1 = s2(r1);
    const e2 = s2(r2);
    assert.ok(e2.some(e => e.time === 14), 'no-Ace should trigger spade-2 at t=14');
    assert.ok(!e1.some(e => e.time === 14), 'Ace stun should skip spade-2 at t=14');
    assert.ok(e1.some(e => e.time >= 15.5 && e.time <= 15.8), 'spade-2 delayed to ~15.6');
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx tsx --test src/server/battle-resolver.test.ts`
Expected: FAIL — `Ace stun should skip spade-2 at t=14`（修复前无眩晕，♠2 仍 t=14 触发）

- [ ] **Step 3: 实现**

`src/server/battle-resolver.ts` diamond-bulwark T3 击破块（现 883-890）——在 `events.push(...)` 后追加眩晕：

```ts
        events.push({ time, cardId: 'synergy-diamond-bulwark', effectType: AcEffectType.ATTACK, effectValue: counterDmg, source: 'player' });
        // ③♦ AceBreak: 击破时眩晕攻击者1.5s
        if (hasAceBreak(playerSynergies, 'diamond-bulwark')) {
          owner.stunUntil = time + 1.5;
          events.push({ time, cardId: 'ace-stun', effectType: AcEffectType.ATTACK, effectValue: 0, source: 'player' });
        }
```

`src/server/synergy-engine.ts` ③ 不破金盾：

```ts
    aceBreak: { suit: S.DIAMOND, description: '护盾击破时眩晕攻击者1.5s' },
```

- [ ] **Step 4: 运行确认通过**

Run: `npx tsx --test src/server/battle-resolver.test.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/server/battle-resolver.ts src/server/synergy-engine.ts src/server/battle-resolver.test.ts
git commit -m "fix(synergy): ③♦AceBreak 实现击破眩晕1.5s；文本去盾不衰减空话"
```

---

### Task 8: ⑤♠♥ 嗜血狂战 — 防守吸血 40%→5%（注释意图）+ 文案

**Files:**
- Modify: `src/server/battle-resolver.ts`（防守吸血 `× 0.40` → `× 0.05`）
- Modify: `src/server/synergy-engine.ts`（⑤ T1/T3 label）
- Test: `src/server/battle-resolver.test.ts`

**Interfaces:**
- Consumes: `makeSynergy('bloodthirst', 1, stars)`
- Produces: 无新导出。行为：防守方受击回复 5% 伤害值（原 40%，注释写 5% 是设计意图）

- [ ] **Step 1: 新增失败测试**

`src/server/battle-resolver.test.ts` 追加：

```ts
describe('流派集成 — 嗜血狂战 ♠♥ 防守吸血', () => {
  it('受击回复 5% 伤害值（修复 40% bug）', () => {
    // 玩家嗜血 T1，无攻击牌；对手 ♠14(★★★) 攻击 56
    // 防守吸血 = floor(56 × 0.05) = 2（原 40% → floor(22.4) = 22）
    const p: (AcCard | null)[] = [d(10), null, null, null, null, null, null, null, null];
    const o: (AcCard | null)[] = [s(14, AcRank.GOLD), null, null, null, null, null, null, null, null];
    const synergies: SynergyState[] = [makeSynergy('bloodthirst', 1, 4)];
    const result = resolveBattle(p, o, synergies);
    const defendHeal = result.events.filter(e => e.cardId === 'synergy-bloodthirst-defend' && e.effectType === AcEffectType.HEAL);
    assert.ok(defendHeal.length > 0, 'should have defend heal events');
    assert.strictEqual(defendHeal[0].effectValue, 2);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx tsx --test src/server/battle-resolver.test.ts`
Expected: FAIL — `Expected 22`（当前 40% → 22）

- [ ] **Step 3: 实现**

`src/server/battle-resolver.ts` 防守吸血块（现 787-791）：

```ts
      // ⚔️ 嗜血狂战: 受击回血 — 防守方有嗜血时每次被攻击回复 5% 伤害值
      if (isSynergyActive(defenderSyn, 'bloodthirst', 1)) {
        const reactiveHeal = Math.max(1, Math.floor(evAdjusted * 0.05));
        enemy.hp = Math.min(INITIAL_HP, enemy.hp + reactiveHeal);
        events.push({ time, cardId: `synergy-bloodthirst-defend`, effectType: AcEffectType.HEAL, effectValue: reactiveHeal, source });
      }
```

`src/server/synergy-engine.ts` ⑤ 嗜血狂战：

```ts
      { tier: 1, required: 2, effectLabel: (s) => `攻击 ${(50 + s * 3).toFixed(1)}% → 治疗；受击回复5%伤害值` },
```

```ts
      { tier: 3, required: 4, effectLabel: () => '溢出治疗 1:1 转为真实伤害' },
```

- [ ] **Step 4: 运行确认通过**

Run: `npx tsx --test src/server/battle-resolver.test.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/server/battle-resolver.ts src/server/synergy-engine.ts src/server/battle-resolver.test.ts
git commit -m "fix(synergy): ⑤♠♥防守吸血40%→5%修复bug；T1/T3文案补全"
```

---

### Task 9: def 文案同步 — ①♥ 三层补全 + ⑥♦♣ 持盾条件

**Files:**
- Modify: `src/server/synergy-engine.ts`（① 三层 label、⑥ T1 label）
- Test: `src/server/synergy-engine.test.ts`

**Interfaces:**
- Consumes: `calculateSynergies`、`makeCard(suit, number, rank)`
- Produces: 无行为变化，仅 `effectLabel` 文本

- [ ] **Step 1: 新增失败测试（旧文案不含新文本）**

`src/server/synergy-engine.test.ts` 追加：

```ts
describe('calculateSynergies — def 标签同步', () => {
  it('heart-eternal T1 标签含治疗量加成', () => {
    const hand: (AcCard | null)[] = [
      makeCard(AcSuit.HEART, 2), makeCard(AcSuit.HEART, 5),
      null, null, null, null, null, null, null,
    ];
    const result = calculateSynergies(hand);
    const eternal = result.find(s => s.id === 'heart-eternal')!;
    // 2星 × 6% = 12%
    assert.ok(eternal.tiers[0].effectLabel.includes('治疗量+12%'));
  });

  it('thorn-poison T1 标签含持盾条件', () => {
    const hand: (AcCard | null)[] = [
      makeCard(AcSuit.DIAMOND, 2), makeCard(AcSuit.DIAMOND, 3),
      makeCard(AcSuit.CLUB, 2), makeCard(AcSuit.CLUB, 3),
      null, null, null, null, null,
    ];
    const result = calculateSynergies(hand);
    const tp = result.find(s => s.id === 'thorn-poison')!;
    assert.ok(tp.tiers[0].effectLabel.includes('持盾时'));
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx tsx --test src/server/synergy-engine.test.ts`
Expected: FAIL — 两个断言均找不到目标子串

- [ ] **Step 3: 实现**

`src/server/synergy-engine.ts` ① 永恒之心三层：

```ts
    tiers: [
      { tier: 1, required: 2, effectLabel: (s) => `治疗量+${(s * 6).toFixed(0)}%；20%治疗量→额外伤害` },
      { tier: 2, required: 4, effectLabel: (s) => `治疗量+${(s * 6).toFixed(0)}%；35%治疗量→额外伤害；溢出治疗→护盾` },
      { tier: 3, required: 6, effectLabel: (s) => `治疗量+${(s * 6).toFixed(0)}%；50%治疗量→额外伤害；每4s回复` },
    ],
```

⑥ 荆棘毒阵 T1：

```ts
      { tier: 1, required: 2, effectLabel: () => '持盾时受击挂1层DoT' },
```

- [ ] **Step 4: 运行确认通过**

Run: `npx tsx --test src/server/synergy-engine.test.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/server/synergy-engine.ts src/server/synergy-engine.test.ts
git commit -m "docs(synergy): ①♥三层补全隐藏机制；⑥♦♣T1补持盾条件"
```

---

### Task 10: 全量验证 + 平衡评估

**Files:**
- 无改动（只运行验证）

- [ ] **Step 1: 全量引擎测试**

Run: `npm test`
Expected: 全部 PASS（含新增用例；原 122 个引擎测试无回归）

- [ ] **Step 2: 类型检查**

Run: `npm run typecheck`
Expected: 无错误

- [ ] **Step 3: 快速验证管道（typecheck → test → components）**

Run: `npm run verify-all:quick`
Expected: 全部通过

- [ ] **Step 4: 平衡强度评估（58,860 场模拟）**

Run: `npx tsx scripts/evaluate-synergy-strength.ts`
Expected: 正常跑完并输出各流派胜率表。重点核对 ②♠ / ⑩💥 / ⑤♠♥ 胜率未出现异常偏离（相对改动前的基线）。

- [ ] **Step 5: 若平衡评估显示异常，记录并在下一条消息报告，不静默调整**

**Interfaces:**
- Consumes: `scripts/evaluate-synergy-strength.ts`（读 SQLite 快照 → `calculateSynergies` + `resolveBattle`）
- Produces: 评估报告（胜率表）

---

## Self-Review（写完后人工核对）

- **Spec 覆盖：** A1→Task1、A2+C2→Task2、A3→Task3、A4+D4→Task4、A5→Task5、B1→Task6、C1→Task7、D2→Task8、D1+D3→Task9、验证→Task10。无遗漏。
- **占位符扫描：** 无 TBD/TODO；所有代码步骤含完整代码块。
- **类型一致：** `inResonanceChain` 在 Task3 的 `CardState` 定义并仅在 Task3 内使用；`hasAceBreak`/`isSynergyActive`/`synergyStars` 均为模块内既有函数；测试均复用既有 `makeSynergy`/`card` 辅助。跨任务引用的 `makeSynergy(id, tier, stars, hasAceBreak)` 签名与现有测试文件一致。
