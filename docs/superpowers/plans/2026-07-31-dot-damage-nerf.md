# DoT 每层总伤下调 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将 ♣ DoT 每秒跳伤与黑死病 T2 挂毒同步减半（×0.5），使单层 DoT 生命周期总伤从 ~8×ev 降到 ~3×ev，流派数值全部保持原状。

**Architecture:** 改动集中在两处引擎公式 + 一处展示计算。引擎 `battle-resolver.ts` 在 ♣ 触发（DOT case）和黑死病 T2 攻击挂毒处把 `damagePerSecond` 减半；`cardDetailCalculator.ts` 把详情面板展示的 DoT 效果值同样 ×0.5 保持与引擎一致。瘟疫传染（T3）按已有层 avgDps 传染，自动继承减半，无需改动。前端战斗回放/结算读引擎事件值，自动跟随。

**Tech Stack:** TypeScript strict · Node 内置 test runner（tsx `--test`）· Vitest + jsdom

## Global Constraints

- 流派（瘟疫之源 T1/T2/T3、黑死病、荆棘）数值**一律不动**
- ♣ Ace（number 14）无限持续**保持**，仅每秒伤害减半
- 战斗引擎为纯函数，零外部依赖；改动不得引入副作用
- DoT 减半统一用 `Math.max(1, Math.round(ev * 0.5))` 公式（保底 1，防低值归零）
- 测试风格：服务端 `battle-resolver.test.ts` 用 Node test runner + `assert`；前端 utils 用 Vitest + `expect`

---

### Task 1: 引擎 DoT 每秒伤害减半（红-绿）

**Files:**
- Modify: `src/server/battle-resolver.ts:859`（♣ 基础 DoT evAdjusted）
- Modify: `src/server/battle-resolver.ts:780`（黑死病 T2 挂毒）
- Test: `src/server/battle-resolver.test.ts`（文件末尾追加 2 个 describe）

**Interfaces:**
- Consumes: 现有 `c(n, rank)` / `s(n, rank)` / `d(n, rank)` 测试 helper、`makeSynergy(id, tier, stars, ace?)`、`resolveBattle`、`AcEffectType`、`AcRank`
- Produces: 引擎 DoT 行为变更（`DOT` 事件 effectValue、`DOT_TICK` 跳伤均减半）——Task 3 验证的基础

- [ ] **Step 1: 写两个失败的回归测试**（追加到 `src/server/battle-resolver.test.ts` 末尾）

```ts
// ─── DoT 总伤下调 (2026-07-31) ───────────────────────────

describe('DoT 总伤下调 — ♣ 基础每秒伤害减半', () => {
  it('♣10(★★★) 触发 DoT 每秒伤害 = ev×0.5（40 → 20/s）', () => {
    // ♣10(★★★) solo — baseEffectValue = 10×4 = 40
    // 减半后首层 DoT damagePerSecond = max(1, round(40×0.5)) = 20
    // 对手 9×♦2(★★★★) 持续护盾，保证存活到首层跳伤
    const p: (AcCard | null)[] = [c(10, AcRank.GOLD), null, null, null, null, null, null, null, null];
    const o: (AcCard | null)[] = [
      d(2, AcRank.RAINBOW), d(2, AcRank.RAINBOW), d(2, AcRank.RAINBOW),
      d(2, AcRank.RAINBOW), d(2, AcRank.RAINBOW), d(2, AcRank.RAINBOW),
      d(2, AcRank.RAINBOW), d(2, AcRank.RAINBOW), d(2, AcRank.RAINBOW),
    ];
    const result = resolveBattle(p, o);
    const dotEvents = result.events.filter(e => e.effectType === AcEffectType.DOT);
    assert.ok(dotEvents.length > 0, '应至少触发 1 次 DoT');
    assert.strictEqual(dotEvents[0].effectValue, 20, `DoT 每秒伤害应为 ev×0.5=20，实际 ${dotEvents[0].effectValue}`);
  });
});

describe('DoT 总伤下调 — 黑死病 T2 挂毒同步减半', () => {
  it('♠14(★★★★) 黑死病 T2 挂毒每秒伤害 = ev×0.5（112 → 56/s）', () => {
    // ♠14(★★★★) CD=14 首攻 t=14，黑死病 T2 挂 1 层 DoT
    // ev = 14×8 = 112 → 挂毒 dps = max(1, round(112×0.5)) = 56
    // 对手 9×♦2(★★★★) 持续护盾，保证存活到首段跳伤
    const p: (AcCard | null)[] = [s(14, AcRank.RAINBOW), null, null, null, null, null, null, null, null];
    const o: (AcCard | null)[] = [
      d(2, AcRank.RAINBOW), d(2, AcRank.RAINBOW), d(2, AcRank.RAINBOW),
      d(2, AcRank.RAINBOW), d(2, AcRank.RAINBOW), d(2, AcRank.RAINBOW),
      d(2, AcRank.RAINBOW), d(2, AcRank.RAINBOW), d(2, AcRank.RAINBOW),
    ];
    const synergies: SynergyState[] = [makeSynergy('black-death', 2, 4)];
    const result = resolveBattle(p, o, synergies);
    const firstTick = result.events.find(e => e.effectType === AcEffectType.DOT_TICK && e.source === 'player');
    assert.ok(firstTick, '黑死病 T2 应产生 DoT 跳伤');
    assert.strictEqual(firstTick.effectValue, 56, `挂毒每秒伤害应为 ev×0.5=56，实际 ${firstTick.effectValue}`);
  });
});
```

- [ ] **Step 2: 运行确认两个测试失败**

Run: `npm test`
Expected: 新增 2 个测试 FAIL —— `assert.strictEqual` 显示实际值为 40 / 112（未减半）

- [ ] **Step 3: 实现减半**

`src/server/battle-resolver.ts:859`（♣ 基础 DoT case 内）：
```ts
      const evAdjusted = Math.max(1, Math.round(ev * dotBonus * 0.5));
```

`src/server/battle-resolver.ts:780`（黑死病 T2 挂毒）：
```ts
          damagePerSecond: Math.max(1, Math.round(ev * 0.5)),
```

- [ ] **Step 4: 运行确认全部通过**

Run: `npm test`
Expected: 177 个引擎测试全部 PASS（含新增 2 个）；原有 DoT 相关测试（T2 持续 / T3 传染 / AceBreak 永续）按 tick 计数断言，时长未变，不受影响

- [ ] **Step 5: Commit**

```bash
git add src/server/battle-resolver.ts src/server/battle-resolver.test.ts
git commit -m "fix(balance): ♣ DoT 每秒伤害减半 + 黑死病T2挂毒同步（总伤 ~8ev→~3ev）"
```

---

### Task 2: 详情面板 DoT 展示同步（cardDetailCalculator）

**Files:**
- Create: `src/utils/cardDetailCalculator.test.ts`
- Modify: `src/utils/cardDetailCalculator.ts:131-156`

**Interfaces:**
- Consumes: `computeCardDetail(cards, index, activeSynergies)` 现有签名、`AcEffectType`、`AcSuit`、`AcRank`
- Produces: DoT 卡的 `effectValue`/`effectBreakdown` 展示为减半值（与引擎一致）；非 DoT 卡展示不变

- [ ] **Step 1: 写失败测试**

Create `src/utils/cardDetailCalculator.test.ts`（对照 `src/components/ac-card/AcCardSlot.test.tsx` 的显式 vitest import 风格）：

```ts
/**
 * cardDetailCalculator 测试 — DoT 总伤下调展示
 */
import { describe, it, expect } from 'vitest';
import { computeCardDetail } from './cardDetailCalculator.js';
import { AcSuit, AcRank, AcEffectType } from '../types/card.js';
import type { AcCard } from '../types/card.js';

describe('computeCardDetail — DoT 展示', () => {
  it('♣ DoT 效果值展示为 ev×0.5（40 → 20/s）', () => {
    const cards: (AcCard | null)[] = [
      { id: 'c10', suit: AcSuit.CLUB, number: 10, rank: AcRank.GOLD },
      null, null, null, null, null, null, null, null,
    ];
    const detail = computeCardDetail(cards, 0, []);
    expect(detail).not.toBeNull();
    expect(detail!.effectType).toBe(AcEffectType.DOT);
    expect(detail!.effectValue).toBe(20);
    expect(detail!.effectBreakdown).toBe('基础20');
  });

  it('♥ 治疗效果值不受影响（仍为 40）', () => {
    const cards: (AcCard | null)[] = [
      { id: 'h10', suit: AcSuit.HEART, number: 10, rank: AcRank.GOLD },
      null, null, null, null, null, null, null, null,
    ];
    const detail = computeCardDetail(cards, 0, []);
    expect(detail!.effectType).toBe(AcEffectType.HEAL);
    expect(detail!.effectValue).toBe(40);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run src/utils/cardDetailCalculator.test.ts`
Expected: 第一个用例 FAIL（`effectValue` 实际 40，期望 20）；第二个 PASS

- [ ] **Step 3: 实现展示减半**

`src/utils/cardDetailCalculator.ts`，将末尾「效果值计算」尾部（现 L151-156）替换为：

```ts
  const bonus = effectValue - baseValue;
  // ♣ DoT: 引擎每秒跳伤为效果值 × 0.5（2026-07-31 总伤下调），展示同步
  const isDot = effectType === AcEffectType.DOT;
  const displayValue = isDot ? Math.max(1, Math.round(effectValue * 0.5)) : effectValue;
  const displayBase = isDot ? Math.max(1, Math.round(baseValue * 0.5)) : baseValue;
  const displayBonus = isDot ? Math.round(bonus * 0.5) : bonus;
  const effectBreakdown = displayBonus > 0
    ? `基础${displayBase} +流派${displayBonus}`
    : `基础${displayBase}`;

  return {
    card,
    cardIndex,
    effectType,
    effectValue: displayValue,
    baseValue,
    effectBreakdown,
    cd,
    synergyContributions,
    positionInfo,
  };
```

> 注：返回的 `baseValue` 保持原始语义（number × rank），仅展示串与 `effectValue` 减半；`AcCardDetail.tsx` 不消费 `baseValue`，安全。

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run src/utils/cardDetailCalculator.test.ts`
Expected: 2 个用例全部 PASS

- [ ] **Step 5: Commit**

```bash
git add src/utils/cardDetailCalculator.ts src/utils/cardDetailCalculator.test.ts
git commit -m "feat(ui): 卡牌详情 DoT 效果值展示与引擎减半对齐（×0.5）"
```

---

### Task 3: 文档同步 + 全量验证

**Files:**
- Modify: `docs/design.md:234`（§3.3 效果数值表 ♣ 行）
- Modify: `docs/design.md:244`（§3.4 DoT 机制跳伤描述）

**Interfaces:**
- Consumes: Task 1 引擎改动 + Task 2 展示改动
- Produces: 文档与实现一致；全量验证通过

- [ ] **Step 1: 更新 §3.3 公式**

`docs/design.md:234` 改为：
```md
| ♣ CD 满 | 对方英雄叠 1 层 DoT | `max(1, round(牌面数值 × 星级倍率 × (1+流派加成%) × 0.5))` /层/秒 |
```

- [ ] **Step 2: 更新 §3.4 跳伤描述**

`docs/design.md:244` 改为：
```md
- 每层每秒跳一次伤害，伤害 = 该牌的 ♣ 效果值 × 0.5（2026-07-31 总伤下调）
```

- [ ] **Step 3: 全量验证**

Run: `npm run verify-all:quick`
Expected: typecheck → test（177 含新增 2）→ components 全部 PASS

- [ ] **Step 4: Commit**

```bash
git add docs/design.md
git commit -m "docs: DoT 每层总伤减半公式同步（§3.3/§3.4）"
```

- [ ] **Step 5（可选）: 平衡评估记录**

Run: `npx tsx scripts/seed-synergy-bots.ts && npx tsx scripts/evaluate-synergy-strength.ts`
Purpose: 观察瘟疫流派位置变化（预期下沉），仅记录不作本次通过标准。如瘟疫沉底，另开议题单独平衡。
