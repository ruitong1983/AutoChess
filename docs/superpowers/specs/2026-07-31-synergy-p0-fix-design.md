# ♟️ 流派系统 P0 精准修复设计

> **日期:** 2026-07-31 | **版本:** v3.1 (P0 fix)
> **状态:** ✅ 已确认
> **范围:** 只修 P0 死机制 / 误导 / 数值虚标（⑪🧲同频共振 于 v4 移除，A3 作废）。
> **后续提案:** P1（⑨快攻自相矛盾 / ⑫孤注不可构筑 / ⑩T3惩罚）与 P2（纯色 T1 差异化、星级饱和曲线、流派克制）另行提案。

---

## 零、背景与检视结论

对 12 套流派逐一核对 `src/server/synergy-engine.ts` 定义、`src/server/battle-resolver.ts` 实现、`src/server/shop-generator.ts` 经济后，P0 级问题分三类：

| 类别 | 说明 | 涉及 |
|------|------|------|
| **死机制** | 层阶/AceBreak 在单英雄战斗中不可能触发，或完全未实现 | ②T2 / ④T2 / ⑪T1 / ⑦Ace / ⑧Ace / ③Ace |
| **误导** | def 面板与代码行为不一致，隐藏机制未标注 | ①③⑤⑥⑦ def 同步 |
| **数值虚标** | 面板数值与代码不符 | ⑩T3 |

关键背景事实：
- 战斗为**单英雄**对决（`HeroBattleState`），击杀=战斗结束（`battle-resolver.ts` `checkDefeat` 立即返回）。
- 共振链要求**相邻同数值**，同数值牌 CD 天然相同（都是 `card.number` 秒）。
- 20 层 DoT 上限（`maxDotStacks = 20`）仅约束 ♣ 牌直接挂的 DoT，黑死病/荆棘/传染不检查该上限。
- 护盾无自然衰减，只随受击减少。

---

## 一、修复清单

### A. 死机制修复（改代码 + 改 def）— 5 处

| # | 位置 | 现状 | 修复为 |
|---|------|------|--------|
| A1 | ②♠ T2 | 击杀刷新CD（单英雄战斗不可能触发） | **攻击有 (30+星)% 概率重置自身CD**（立即再触发） |
| A2 | ④♣ T2 | DoT+0.2%/星（48星仅相对+9.6%，肉眼不可见） | **DoT 持续 +3s**（8s→11s，Ace 仍无限） |
| A3 | ⑪🧲 T1 | 链上共享CD（常规下同数值牌CD天然相同≈空壳） | **恢复 v2 触发强度加成：链上牌触发强度 +2%/星**；保留 CD 平均化 |
| A4 | ⑦♻️ AceBreak | 无任何 `hasAceBreak` 消费点（完全未实现） | **CDR 上限提升至 80%**（60%→80%） |
| A5 | ⑧💀 AceBreak | 无任何 `hasAceBreak` 消费点（完全未实现） | **黑死病 DoT 永续**（`remainingDuration: Infinity`） |

### B. 数值虚标修复 — 1 处

| # | 位置 | 现状 | 修复为 |
|---|------|------|--------|
| B1 | ⑩💥 T3 | 代码 `ev *= 2.0`（双倍），def 写"+200%"（三倍） | **代码改 `ev *= 3.0`** 与 def 对齐 |

### C. AceBreak 实现/文本修复 — 2 处

| # | 位置 | 现状 | 修复为 |
|---|------|------|--------|
| C1 | ③♦ AceBreak | "眩晕攻击者1.5s"未实现；"盾不衰减"是空话 | **实现击破时眩晕攻击者 1.5s**；文本去空话 |
| C2 | ④♣ AceBreak 文本 | "无限叠层"与 20 层上限矛盾 | 改"**传染概率翻倍；自身DoT永续**"（代码已实现） |

### D. def↔实现同步（D2 含代码行为修复，其余仅改文本）— 4 处

| # | 位置 | 现状 | 修复为 |
|---|------|------|--------|
| D1 | ①♥ | 3 层 def 只写"治疗量X%→额外伤害"，漏 3 个隐藏机制 | 补全（见 §D1） |
| D2 | ⑤♠♥ | 防守吸血未写；T3"转ATK"与"转真实伤害"不符 | 补"受击回复5%伤害值"；T3 措辞对齐（**代码 40%→5% 按注释意图修复**） |
| D3 | ⑥♦♣ | T1 缺"持盾"前置条件 | 补"**持盾时**受击挂1层DoT" |
| D4 | ⑦♻️ | T2"每跳+2盾"与实际"转化率+2%/星"不符 | 措辞对齐 |

> **行为变更汇总（非 D2 项）：** A1/A2/A3/A4/A5（新机制 + AceBreak）、B1（×3.0）、C1（眩晕）、D2（40%→5%）。其余为纯文本。变更均需 §三 平衡模拟复核。

---

## 二、实现要点（代码位置与具体改动）

### A1. ②♠ T2 — 攻击概率重置CD

**位置:** `battle-resolver.ts:454-462`（spade-assassin T2 击杀刷新块）

```typescript
// 现状（死机制）
if (isSynergyActive(playerSynergies, 'spade-assassin', 2) && cs.effectType === AcEffectType.ATTACK) {
  if (prevOpponentHp > 0 && opponent.hp <= 0) {
    const refreshChance = 0.30 + synergyStars(playerSynergies, 'spade-assassin') * 0.01;
    if (_rng.random() < refreshChance) {
      cs.nextTriggerTime = time;
    }
  }
}

// 改为：攻击后有概率重置自身CD（立即再触发）
if (isSynergyActive(playerSynergies, 'spade-assassin', 2) && cs.effectType === AcEffectType.ATTACK) {
  const refreshChance = 0.30 + synergyStars(playerSynergies, 'spade-assassin') * 0.01;
  if (_rng.random() < refreshChance) {
    cs.nextTriggerTime = time;
  }
}
```

**注意:** 重置为 `time` 后，本 `for` 循环已越过 `cs`，下一轮 while（time+0.2s）即再触发，等效"连击"。

**def:** `synergy-engine.ts` ② T2 `effectLabel` → `` `攻击 ${(30 + s).toFixed(0)}% 概率重置CD` ``

### A2. ④♣ T2 — DoT持续+3s

**位置:** `battle-resolver.ts:895-917`（DOT case）

```typescript
// 现状
let dotBonus = 1;
if (isSynergyActive(syn, 'plague-source', 1)) {
  dotBonus = 1 + synergyStars(syn, 'plague-source') * 0.03;
}
if (isSynergyActive(syn, 'plague-source', 2)) {
  dotBonus += synergyStars(syn, 'plague-source') * 0.002;  // ← 移除：0.2%/星近乎无效
}
const evAdjusted = Math.round(ev * dotBonus);
const duration = cs.card.number === 14 ? Infinity : 8;

// 改为
let dotBonus = 1;
if (isSynergyActive(syn, 'plague-source', 1)) {
  dotBonus = 1 + synergyStars(syn, 'plague-source') * 0.03;
}
const evAdjusted = Math.round(ev * dotBonus);
const duration = cs.card.number === 14
  ? Infinity
  : 8 + (isSynergyActive(syn, 'plague-source', 2) ? 3 : 0);  // T2: 8s → 11s
```

**def:** ④ T2 `effectLabel` → `'DoT持续 +3s'`

### A3. ⑪🧲 T1 — 恢复触发强度加成 ⛔ 已作废（v4：⑪ 整体移除）

**现状:** `battle-resolver.ts:155-173` 只做链上 CD 平均化（常规下无操作，仅胖橘 ♦CD-20% 等修饰符下跨花色链才有效果）。

**改动:**
1. 保留 CD 平均化块（边缘场景仍有效）。
2. 预计算链上牌标记：在 init 阶段为链上卡牌 `CardState` 增加 `inResonanceChain?: boolean` 字段。**玩家/对手两侧都要标记**（对应 `battle-resolver.ts:155-173` 与 `230-248` 的 CD 平均化块，标记逻辑加在同一处）。
3. `triggerCard` 中，resonance T1 激活且 `cs.inResonanceChain` 时：

```typescript
// triggerCard 开头（ev = cs.baseEffectValue 之后）
if (cs.inResonanceChain && isSynergyActive(syn, 'resonance', 1)) {
  const stars = synergyStars(syn, 'resonance');
  ev = Math.round(ev * (1 + stars * 0.02));
}
```

**def:** ⑪ T1 `effectLabel` → `` `链上牌触发强度 +${s * 2}%` ``

### A4. ⑦♻️ AceBreak — CDR上限 80%

**位置:** `battle-resolver.ts:1052-1072`（`applySacredCDR`）

```typescript
// 现状
let cap: number;
if (isSynergyActive(synergies, 'sacred-cycle', 3)) cap = 60;
else if (isSynergyActive(synergies, 'sacred-cycle', 2)) cap = 40;
else cap = 20;

// 改为：AceBreak 时上限 80%
let cap: number;
if (hasAceBreak(synergies, 'sacred-cycle')) cap = 80;
else if (isSynergyActive(synergies, 'sacred-cycle', 3)) cap = 60;
else if (isSynergyActive(synergies, 'sacred-cycle', 2)) cap = 40;
else cap = 20;
```

**def:** `synergy-engine.ts` ⑦ `aceBreak.description` → `'CDR上限提升至80%'`

### A5. ⑧💀 AceBreak — 黑死病 DoT 永续

**位置:** `battle-resolver.ts:839-846`（black-death T2 挂 DoT）

```typescript
// 现状
if (isSynergyActive(syn, 'black-death', 2)) {
  enemy.dotStack.push({
    sourceCardId: cs.card.id,
    damagePerSecond: Math.round(ev),
    remainingDuration: 8,
  });
}

// 改为
if (isSynergyActive(syn, 'black-death', 2)) {
  enemy.dotStack.push({
    sourceCardId: cs.card.id,
    damagePerSecond: Math.round(ev),
    remainingDuration: hasAceBreak(syn, 'black-death') ? Infinity : 8,
  });
}
```

**def:** ⑧ `aceBreak.description` → `'DoT永不消退'`（去掉"无限叠层"）

### B1. ⑩💥 T3 — 首轮伤害 ×3.0

**位置:** `battle-resolver.ts:641-653`（heavy-strike 首轮加成）

```typescript
// 现状
if (isSynergyActive(syn, 'heavy-strike', 3)) {
  ev *= 2.0; // 双倍
  ...
// 改为
if (isSynergyActive(syn, 'heavy-strike', 3)) {
  ev *= 3.0; // +200%（三倍），与 def 对齐
  ...
```

### C1. ③♦ AceBreak — 击破眩晕 1.5s

**位置:** `battle-resolver.ts:883-890`（diamond-bulwark T3 击破反伤块）

```typescript
// 现状：仅反伤
if (source === 'opponent' && shieldBefore > 0 && enemy.shield === 0 && isSynergyActive(playerSynergies, 'diamond-bulwark', 3)) {
  const stars = synergyStars(playerSynergies, 'diamond-bulwark');
  const counterPct = 0.30 + stars * 0.015;
  const counterDmg = Math.max(1, Math.floor(evAdjusted * counterPct));
  owner.hp = Math.max(0, owner.hp - counterDmg);
  events.push({ ... });
}

// 改为：追加眩晕攻击者（enemy）1.5s
if (source === 'opponent' && shieldBefore > 0 && enemy.shield === 0 && isSynergyActive(playerSynergies, 'diamond-bulwark', 3)) {
  const stars = synergyStars(playerSynergies, 'diamond-bulwark');
  const counterPct = 0.30 + stars * 0.015;
  const counterDmg = Math.max(1, Math.floor(evAdjusted * counterPct));
  owner.hp = Math.max(0, owner.hp - counterDmg);
  events.push({ ... });
  if (hasAceBreak(playerSynergies, 'diamond-bulwark')) {
    enemy.stunUntil = time + 1.5;
    events.push({ time, cardId: 'ace-stun', effectType: AcEffectType.ATTACK, effectValue: 0, source: 'player' });
  }
}
```

> 眩晕在战斗中已有基础设施：`HeroBattleState.stunUntil` + 主循环 `battle-resolver.ts:435-439` 的眩晕检查与跳过。玩家/对手两侧击破块都要处理（对手侧同理，加 `opponentSynergies` 检查）。

**def:** ③ `aceBreak.description` → `'护盾击破时眩晕攻击者1.5s'`（去掉"盾不衰减"空话）

### C2. ④♣ AceBreak 文本

**def:** ④ `aceBreak.description` → `'传染概率翻倍；自身DoT永续'`（代码已实现，仅改文本）

### D1. ①♥ — 3 层补全

**位置:** `synergy-engine.ts` ① 三层 `effectLabel`（`s` = 总星数）：

| Tier | 现文本 | 新文本 |
|------|--------|--------|
| T1 | `治疗量 20% → 额外伤害` | `` `治疗量+${(s * 6).toFixed(0)}%；20%治疗量→额外伤害` `` |
| T2 | `治疗量 35% → 额外伤害` | `` `治疗量+${(s * 6).toFixed(0)}%；35%治疗量→额外伤害；溢出治疗→护盾` `` |
| T3 | `治疗量 50% → 额外伤害` | `` `治疗量+${(s * 6).toFixed(0)}%；50%治疗量→额外伤害；每4s回复` `` |

> 对应实现：T1 `healBonus = 1 + stars*0.06`（line 659-660）、转化 20/35/50%（line 701-707）、T2 溢出转盾（line 683-690）、T3 每4s回复（line 408-415）。

### D2. ⑤♠♥ — 补防守吸血 + T3 措辞

**代码（行为修复，唯一的行为变更）:** `battle-resolver.ts:788` `× 0.40` → `× 0.05`（注释意图 5%）。

**def:** ⑤ 各层补全：

| Tier | 现文本 | 新文本 |
|------|--------|--------|
| T1 | `` `攻击 ${(50 + s * 3).toFixed(1)}% → 治疗` `` | `` `攻击 ${(50 + s * 3).toFixed(1)}% → 治疗；受击回复5%伤害值` `` |
| T2 | `` `吸血率 +${(s * 4).toFixed(1)}%` `` | 不变 |
| T3 | `溢出治疗 1:1 转为ATK` | `溢出治疗 1:1 转为真实伤害` |

### D3. ⑥♦♣ — T1 补"持盾时"

**def:** ⑥ T1 `effectLabel` → `'持盾时受击挂1层DoT'`

> 对应实现：`battle-resolver.ts:849` `if (source === 'opponent' && shieldBefore > 0)`，防守方有盾才会反伤。

### D4. ⑦♻️ — T2 措辞对齐

**def:** ⑦ T2 `effectLabel` → `` `转化率+${(s * 2).toFixed(0)}%；每10盾CD-1%(上限40%)` ``

> 对应实现：`battle-resolver.ts:1030-1033` `conversionRate += stars*0.02`。

---

## 三、测试与验证

### 3.1 新增/更新测试

| 文件 | 用例 |
|------|------|
| `battle-resolver.test.ts` | A1：♠阵容攻击触发后概率重置自身CD（用注入 rng 验证确定性分支） |
| `battle-resolver.test.ts` | A2：♣ T2 时 DoT `remainingDuration` 为 11 |
| `battle-resolver.test.ts` | A3：resonance T1 链上牌触发强度 ×(1+stars×0.02) |
| `battle-resolver.test.ts` | A4：sacred-cycle AceBreak 时 CDR cap 为 80 |
| `battle-resolver.test.ts` | A5：black-death AceBreak 时 DoT 永续 |
| `battle-resolver.test.ts` | B1：heavy-strike T3 首轮伤害 ×3.0 |
| `battle-resolver.test.ts` | C1：diamond AceBreak 击破时 enemy.stunUntil 设置 |
| `synergy-engine.test.ts` | A1/A2/A3/D1-D4：更新 effectLabel 文本断言（如 D 项改动影响） |

### 3.2 验证管道

```bash
npm test                                    # 122 个引擎测试 + 新增
npm run typecheck                           # 类型检查
npm run verify-all:quick                    # typecheck → test → components（跳过 build）
npx tsx scripts/evaluate-synergy-strength.ts  # 58,860 场平衡模拟，复核强度基线
```

### 3.3 平衡风险提示

| 改动 | 风险 | 缓解 |
|------|------|------|
| A1（②T2 攻击重置） | 高星时 (30+星)% 概率连击，可能过强 | 评估脚本复核；连击仍有 roll 链上限约束 |
| B1（⑩T3 ×3.0） | 三倍首轮 + 后续CD惩罚，可能改变胜率 | 评估脚本复核 ⑩ 胜率变化 |
| D2（⑤防守吸血 40%→5%） | 大砍嗜血生存，胜率下降 | 评估脚本复核；若过低单独提案数值 |
