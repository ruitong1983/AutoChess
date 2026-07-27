/**
 * 战斗解析器测试（牌型溢出 + 0.5 衰减）
 *
 * 注意: 滑动窗口系统导致窗口1-4不可避免地形重叠牌型。
 * 每个测试的预期值已手算验证，注释标明每张牌的计算过程。
 */
import { describe, it } from 'node:test';
import assert from 'node:assert';
import { AcSuit, AcRank } from '../types/card.js';
import type { AcCard } from '../types/card.js';
import { evaluateWindows } from './hand-evaluator.js';
import { resolveBattle, calculateGolem, calcStackedMultiplier } from './battle-resolver.js';
import { AcEffectType } from '../types/card.js';
import type { SynergyState } from '../types/synergy.js';

function card(suit: AcSuit, number: number, rank: AcRank = AcRank.IRON): AcCard {
  return { id: `${suit}-${number}`, suit, number: number as any, rank };
}
function h(n: number): AcCard { return card(AcSuit.HEART, n); }
function d(n: number): AcCard { return card(AcSuit.DIAMOND, n); }
function s(n: number): AcCard { return card(AcSuit.SPADE, n); }
function c(n: number): AcCard { return card(AcSuit.CLUB, n); }

// ─── calcStackedMultiplier 直接测试衰减公式 ──────────

describe('calcStackedMultiplier (0.5衰减)', () => {
  it('空列表 → 0', () => assert.strictEqual(calcStackedMultiplier([]), 0));
  it('单倍率 → 全额', () => assert.strictEqual(calcStackedMultiplier([3]), 3));
  it('两倍率: 第2个×0.5', () => assert.strictEqual(calcStackedMultiplier([3, 2]), 4));
  it('三倍率: [4,3,2] → 4+3×0.5+2×0.25=6', () => assert.strictEqual(calcStackedMultiplier([4, 3, 2]), 6));
  it('自动排序: [2,5,3] → [5,3,2] → 5+1.5+0.5=7', () => assert.strictEqual(calcStackedMultiplier([2, 5, 3]), 7));
  it('同值倍率: [2,2] → 2+1=3', () => assert.strictEqual(calcStackedMultiplier([2, 2]), 3));
  it('同值三倍率: [2,2,2] → 2+1+0.5=3.5', () => assert.strictEqual(calcStackedMultiplier([2, 2, 2]), 3.5));
});

// ─── 滑动窗口重叠说明 ──────────────────────────────
// 当窗口0形成低牌型(一对/两对/三条)时, 相邻窗口因包含部分相同牌
// 也可能形成低牌型。这是系统设计, 不是BUG。
//
// 例: 窗口0的两对中的对子在pos1,pos2 → 窗口1也包含这两个位置。
// 所有预期值都包含了这些重叠。

// ─── 一对(adjacent) 溢出测试 ─────────────────────────

describe('一对溢出 (adjacent)', () => {
  it('窗口0一对(8)在pos0,pos2 → 右溢pos5×2 正确生效', () => {
    // 窗口0: [♠8, ♥3, ♦8, ♣5, ♥7] → ONE_PAIR(8) key=pos0,pos2
    // 窗口1: [♥3, ♦8, ♣5, ♥7, ♥2] → HIGH_CARD (3,8,5,7,2全不同)
    const board: (AcCard | null)[] = [
      s(8), h(3), d(8), c(5), h(7),
      h(2), d(9), c(11), s(3),
    ];
    const result = calculateGolem(board);
    // pos0(♠8): w0key×2 → [2]→2 → 8×2=16 ATK
    // pos1(♥3): baseline×1 → 3×1=3 HEAL
    // pos2(♦8): w0key×2 → [2]→2 → 8×2=16 SHIELD
    // pos3(♣5): baseline×1 → 5×1=5 DOT
    // pos4(♥7): baseline×1 → 7×1=7 HEAL
    // pos5(♥2): w0right overflow×2 → [2]→2 → 2×2=4 HEAL
    // pos6(♦9): baseline×1 → 9×1=9 SHIELD
    // pos7(♣11): baseline×1 → 11×1=11 DOT
    // pos8(♠3): baseline×1 → 3×1=3 ATK
    assert.strictEqual(result.attack, 16 + 3);
    assert.strictEqual(result.shield, 16 + 9);
    assert.strictEqual(result.hp, 3 + 7 + 4);
    assert.strictEqual(result.dot, 5 + 11);
  });

  it('边界: 窗口4左溢→pos3', () => {
    // 精心构造: 仅窗口4有一对, 窗口0-3全是HIGH_CARD
    // pos4=♠8, pos8=♦8 → 窗口4 ONE_PAIR(8), key=pos4,pos8
    // left overflow→pos3×2
    const board: (AcCard | null)[] = [
      h(2), d(3), c(11), h(6), s(8),   // pos0-4: 窗口0={2,3,11,6,8}→HIGH_CARD
      h(7), d(9), c(4), d(8),           // pos5-8: 窗口4=[s(8),h(7),d(9),c(4),d(8)]→ONE_PAIR(8)
    ];
    // 验证其他窗口全是HIGH_CARD:
    // w0={2,3,11,6,8}✓ w1={3,11,6,8,7}✓ w2={11,6,8,7,9}✓ w3={6,8,7,9,4}✓
    const result = calculateGolem(board);
    // pos0(♥2): baseline×1 → 2×1=2 HEAL
    // pos1(♦3): baseline×1 → 3×1=3 SHIELD
    // pos2(♣11): baseline×1 → 11×1=11 DOT
    // pos3(♥6): w4 left overflow×2 → 6×2=12 HEAL
    // pos4(♠8): w4key×2 → [2]→2 → 8×2=16 ATK
    // pos5(♥7): baseline×1 → 7×1=7 HEAL
    // pos6(♦9): baseline×1 → 9×1=9 SHIELD
    // pos7(♣4): baseline×1 → 4×1=4 DOT
    // pos8(♦8): w4key×2 → [2]→2 → 8×2=16 SHIELD
    assert.strictEqual(result.attack, 16);
    assert.strictEqual(result.hp, 2 + 12 + 7);
    assert.strictEqual(result.shield, 3 + 9 + 16);
    assert.strictEqual(result.dot, 11 + 4);
  });
});

// ─── 两对(even) 溢出测试 ────────────────────────────

describe('两对溢出 (even)', () => {
  it('两对在pos0-3 → 偶数pos5×3, 同时窗口1产生ONE_PAIR', () => {
    // 窗口0: [♠4, ♥4, ♦6, ♣6, ♥3] → TWO_PAIR(4,6) key=pos0,pos1,pos2,pos3
    //   溢出(even): pos5(♥2)偶数→×3
    // 窗口1: [♥4, ♦6, ♣6, ♥3, ♥2] → ONE_PAIR(6) key=pos2,pos3
    //   溢出(adjacent): left→pos0×2, right→pos6(不存在)
    const board: (AcCard | null)[] = [
      s(4), h(4), d(6), c(6), h(3),
      h(2), null, null, null,
    ];
    const result = calculateGolem(board);
    // pos0(♠4): w0key×3 + w1overflow×2 → [3,2]→4 → 4×4=16 ATK
    // pos1(♥4): w0key×3 → [3]→3 → 4×3=12 HEAL
    // pos2(♦6): w0key×3 + w1key×2 → [3,2]→4 → 6×4=24 SHIELD
    // pos3(♣6): w0key×3 + w1key×2 → [3,2]→4 → 6×4=24 DOT
    // pos4(♥3): baseline×1 → 3×1=3 HEAL
    // pos5(♥2): w0even overflow×3 → [3]→3 → 2×3=6 HEAL
    assert.strictEqual(result.attack, 16);
    assert.strictEqual(result.hp, 12 + 6 + 3);
    assert.strictEqual(result.shield, 24);
    assert.strictEqual(result.dot, 24);
  });
});

// ─── 三条(odd) 溢出测试 ─────────────────────────────

describe('三条溢出 (odd)', () => {
  it('三条在pos0-2 → 奇数pos5×4, 窗口1产生ONE_PAIR', () => {
    // 窗口0: [♠7, ♥7, ♦7, ♣5, ♥3] → THREE_OF_A_KIND(7) key=pos0,pos1,pos2
    //   溢出(odd): pos5(♥9奇数)→×4
    // 窗口1: [♥7, ♦7, ♣5, ♥3, ♥9] → ONE_PAIR(7) key=pos1,pos2
    //   溢出(adjacent): left→pos0×2, right→pos6(不存在)
    const board: (AcCard | null)[] = [
      s(7), h(7), d(7), c(5), h(3),
      h(9), null, null, null,
    ];
    const result = calculateGolem(board);
    // pos0(♠7): w0key×4 + w1overflow×2 → [4,2]→4+1=5 → 7×5=35 ATK
    // pos1(♥7): w0key×4 + w1key×2 → [4,2]→5 → 7×5=35 HEAL
    // pos2(♦7): w0key×4 + w1key×2 → [4,2]→5 → 7×5=35 SHIELD
    // pos3(♣5): baseline×1 → 5×1=5 DOT
    // pos4(♥3): baseline×1 → 3×1=3 HEAL
    // pos5(♥9): w0 odd overflow×4 → [4]→4 → 9×4=36 HEAL
    assert.strictEqual(result.attack, 35);
    assert.strictEqual(result.hp, 35 + 36 + 3);
    assert.strictEqual(result.shield, 35);
    assert.strictEqual(result.dot, 5);
  });
});

// ─── 顺子(range) 溢出测试 ───────────────────────────

describe('顺子溢出 (range)', () => {
  it('顺子10-14 → 区间(10,14)内的其他牌×5, 窗口1形成ONE_PAIR', () => {
    // 窗口0: [♠10, ♥11, ♦12, ♣13, ♠14] → STRAIGHT(10-14)
    //   区间(10,14): 11,12,13在范围内
    //   溢出: pos5(♥11)在(10,14)内→×5
    // 窗口1: [♥11, ♦12, ♣13, ♠14, ♥11] → ONE_PAIR(11) key=pos1(idx0),pos5(idx4)
    const board: (AcCard | null)[] = [
      s(10), h(11), d(12), c(13), s(14),
      h(11), null, null, null,
    ];
    const result = calculateGolem(board);
    // pos1(♥11): w0key×5 + w1key×2 → [5,2]→5+1=6 → 11×6=66 HEAL
    // pos5(♥11): w0range overflow×5 + w1key×2 → [5,2]→6 → 11×6=66 HEAL
    // pos0(♠10): w0key×5 + w1overflow→pos0×2 → [5,2]→6 → 10×6=60 ATK
    // pos4(♠14): w0key×5 → [5]→5 → 14×5=70 ATK
    assert.strictEqual(result.hp, 66 + 66);
    assert.strictEqual(result.attack, 60 + 70);
  });
});

// ─── 同花(suit) 溢出测试 ───────────────────────────

describe('同花溢出 (suit)', () => {
  it('同花♠ → 同花色其他牌×6, 窗口1也形成同花', () => {
    // 窗口0: [♠14, ♠10, ♠7, ♠5, ♠2] → FLUSH(♠)
    //   溢出: pos5(♠4)同花色→×6
    // 窗口1: [♠10, ♠7, ♠5, ♠2, ♠4] → FLUSH(♠)
    //   溢出: pos0(♠14)不在窗口1→同花色×6
    const board: (AcCard | null)[] = [
      s(14), s(10), s(7), s(5), s(2),
      s(4), null, null, null,
    ];
    const result = calculateGolem(board);
    // pos0(♠14): w0key×6 + w1overflow×6 → [6,6]→6+3=9 → 14×9=126 ATK
    // pos1(♠10): w0key×6 + w1key×6 → [6,6]→9 → 10×9=90 ATK
    // pos2(♠7):  w0key×6 + w1key×6 → [6,6]→9 → 7×9=63 ATK
    // pos3(♠5):  w0key×6 + w1key×6 → [6,6]→9 → 5×9=45 ATK
    // pos4(♠2):  w0key×6 + w1key×6 → [6,6]→9 → 2×9=18 ATK
    // pos5(♠4):  w0overflow×6 + w1key×6 → [6,6]→9 → 4×9=36 ATK
    assert.strictEqual(result.attack, 126 + 90 + 63 + 45 + 18 + 36);
  });
});

// ─── 无溢出测试 ─────────────────────────────────────

describe('高强度牌型无溢出', () => {
  it('葫芦 → overflowRule 均为 null', () => {
    const b: (AcCard | null)[] = [s(10), h(10), d(10), c(5), s(5), null, null, null, null];
    const ws = evaluateWindows(b);
    for (const w of ws) {
      if (w.handType !== 'HIGH_CARD') assert.strictEqual(w.overflowRule, null);
    }
  });

  it('四条 → overflowRule 均为 null', () => {
    const b: (AcCard | null)[] = [s(8), h(8), d(8), c(8), s(5), null, null, null, null];
    const ws = evaluateWindows(b);
    for (const w of ws) {
      if (w.handType !== 'HIGH_CARD') assert.strictEqual(w.overflowRule, null);
    }
  });
});

// ─── 多窗口倍率叠加测试 ─────────────────────────────

describe('多窗口倍率叠加', () => {
  it('pos5同时: w0右溢×2 + w1关键牌×2 → 合并衰减', () => {
    // pos5(♥8)在窗口0外(接收右溢), 在窗口1内(关键牌)
    const board: (AcCard | null)[] = [
      s(8), h(3), d(8), c(5), h(7),
      h(8), null, null, null,
    ];
    // 窗口0=[♠8,♥3,♦8,♣5,♥7]→ONE_PAIR(8) key=pos0,pos2, overflow-right→pos5×2
    // 窗口1=[♥3,♦8,♣5,♥7,♥8]→ONE_PAIR(8) key=pos2(idx1),pos5(idx4)
    const result = calculateGolem(board);
    // pos0(♠8): w0key×2 + w1overflow-left×2 → [2,2]→3 → 8×3=24 ATK
    // pos1(♥3): baseline×1 → 3×1=3 HEAL
    // pos2(♦8): w0key×2 + w1key×2 → [2,2]→3 → 8×3=24 SHIELD
    // pos3(♣5): baseline×1 → 5×1=5 DOT
    // pos4(♥7): baseline×1 → 7×1=7 HEAL
    // pos5(♥8): w1key×2 + w0overflow×2 → [2,2]→3 → 8×3=24 HEAL
    assert.strictEqual(result.attack, 24);
    assert.strictEqual(result.shield, 24);
    assert.strictEqual(result.hp, 24 + 3 + 7);
    assert.strictEqual(result.dot, 5);
  });
});

// ─── 完整战斗模拟验证 ───────────────────────────────

describe('完整战斗模拟', () => {
  it('双方都有牌型 → 战斗正常结束', () => {
    const p: (AcCard | null)[] = [s(10), h(10), d(3), c(5), h(2), d(4), c(7), h(6), null];
    const o: (AcCard | null)[] = [d(8), c(8), h(8), d(2), c(3), h(4), s(5), s(6), null];
    const result = resolveBattle(p, o);
    assert.ok(result.winner === 'player' || result.winner === 'opponent');
    assert.ok(result.totalTime > 0);
    assert.ok(result.events.length > 0);
  });
});

// ─── ♠ 穿透攻击测试 ──────────────────────────────

describe('♠ 穿透攻击', () => {
  it('无盾 → 双倍伤害 (2×ev)', () => {
    // ♠8 单卡 vs 空阵
    // ev = 8×1×1=8, 无盾 → 2×8=16 直伤
    const player: (AcCard | null)[] = [s(8), null, null, null, null, null, null, null, null];
    const opponent: (AcCard | null)[] = [null, null, null, null, null, null, null, null, null];
    const result = resolveBattle(player, opponent);

    // ♠8 triggers at t=8
    const attackEvent = result.events.find(e => e.effectType === AcEffectType.ATTACK);
    assert.ok(attackEvent, 'should have ATTACK event');
    assert.strictEqual(attackEvent!.effectValue, 8, 'event effectValue = ev');
    assert.strictEqual(attackEvent!.source, 'player', 'source is player');

    // State after trigger: HP -= 16
    const stateAfter = result.states.find(s => s.time === 8);
    assert.ok(stateAfter, 'should have state at t=8');
    assert.strictEqual(stateAfter!.opponentHp, 300 - 16, 'opponent HP -16 (双倍)');
    assert.strictEqual(stateAfter!.opponentShield, 0, 'no shield');
  });

  it('有盾 → 打盾 ev + 穿透 50%ev 到血量', () => {
    // ♠8 vs ♦2: ♦2 在 t=2,4,6 累计 6 盾
    // t=8: ♠8 触发, ev=8, 盾=6
    //   → 盾 -= 8(6→0), HP -= floor(8×0.5)=4
    const player: (AcCard | null)[] = [s(8), null, null, null, null, null, null, null, null];
    const opponent: (AcCard | null)[] = [d(2), null, null, null, null, null, null, null, null];
    const result = resolveBattle(player, opponent);

    const attackEvent = result.events.find(e => e.effectType === AcEffectType.ATTACK);
    assert.ok(attackEvent);
    assert.strictEqual(attackEvent!.effectValue, 8);

    // Find state after ♠8 trigger but before ♦2 re-shield (same tick)
    const stateAfter = result.states.find(s => s.time === 8);
    assert.ok(stateAfter, 'should have state at t=8 after ♠ attack');
    assert.strictEqual(stateAfter!.opponentHp, 300 - 4, '穿透 4 HP damage');
    assert.strictEqual(stateAfter!.opponentShield, 0, 'shield depleted');
  });

  it('♠A 满穿 100%', () => {
    // ♠A(14) vs ♦2: ♦2 在 t=2,4,6,8,10,12 累计 12 盾
    // t=14: ♠A 触发, ev=14, 盾=12
    //   → 盾 -= 14(12→0), HP -= 14 (♠A: pierce=ev=14, 不是 7)
    const player: (AcCard | null)[] = [s(14), null, null, null, null, null, null, null, null];
    const opponent: (AcCard | null)[] = [d(2), null, null, null, null, null, null, null, null];
    const result = resolveBattle(player, opponent);

    const attackEvent = result.events.find(e => e.effectType === AcEffectType.ATTACK);
    assert.ok(attackEvent);
    assert.strictEqual(attackEvent!.effectValue, 14);

    const stateAfter = result.states.find(s => s.time === 14);
    assert.ok(stateAfter, 'should have state at t=14 after ♠A attack');
    assert.strictEqual(stateAfter!.opponentHp, 300 - 14, '满穿 14 HP damage');
    assert.strictEqual(stateAfter!.opponentShield, 0, 'shield depleted');
  });
});

// ─── ♣ DoT 衰减测试 ──────────────────────────────

describe('♣ DoT 衰减', () => {
  it('无盾 → 每秒衰减 -1', () => {
    // ♣8 vs 空阵: DoT 8 跳, 每跳 dps-1
    // 第一轮 (t=9..16): [8,7,6,5,4,3,2,1]
    const player: (AcCard | null)[] = [c(8), null, null, null, null, null, null, null, null];
    const opponent: (AcCard | null)[] = [null, null, null, null, null, null, null, null, null];
    const result = resolveBattle(player, opponent);

    // 只取第一轮 DoT (t<17, 第二次触发在 t=16 后)
    const dotTicks = result.events.filter(e => e.effectType === AcEffectType.DOT_TICK && e.time < 17);
    assert.strictEqual(dotTicks.length, 8, 'first stack: 8 ticks');
    for (let i = 0; i < dotTicks.length; i++) {
      assert.strictEqual(dotTicks[i].effectValue, 8 - i, `tick ${i + 1} = ${8 - i}`);
    }
  });

  it('有盾 → 每秒衰减 -2（有盾时）', () => {
    // ♣8 vs ♦2: 护盾消耗/重建 → 衰减在 -2/-1 间交替
    // 实际 FP 精度导致首跳在 t=8.2
    // DOT_TICK values: [8, 6, 5, 4, 2, 1] — 比无盾少 2 次有效跳
    const player: (AcCard | null)[] = [c(8), null, null, null, null, null, null, null, null];
    const opponent: (AcCard | null)[] = [d(2), null, null, null, null, null, null, null, null];
    const result = resolveBattle(player, opponent);

    const dotTicks = result.events.filter(e => e.effectType === AcEffectType.DOT_TICK && e.time < 17);
    const expected = [8, 6, 5, 4, 2, 1];
    assert.strictEqual(dotTicks.length, expected.length, `${expected.length} positive ticks with shield`);
    for (let i = 0; i < dotTicks.length; i++) {
      assert.strictEqual(dotTicks[i].effectValue, expected[i], `tick ${i + 1} = ${expected[i]}`);
    }
  });
});

// ─── 流派集成测试 ─────────────────────────────────

/** 构造测试用流派状态 */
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

describe('流派集成 — 暗影刺杀 ♠', () => {
  it('Tier 1 提升攻击效果值', () => {
    // ♠10(★★) solo — 无窗口加成
    // baseEffectValue = 10 × 2 × 1 = 20
    // synergy: 总星3 → 加成 1 + 3×0.03 = 1.09
    // evAdjusted = round(20 × 1.09) = round(21.8) = 22
    const player: (AcCard | null)[] = [card(AcSuit.SPADE, 10, AcRank.SILVER), null, null, null, null, null, null, null, null];
    const opponent: (AcCard | null)[] = Array(9).fill(null);
    const synergies: SynergyState[] = [makeSynergy('spade-assassin', 1, 3)];

    const result = resolveBattle(player, opponent, synergies);
    // Card ID format: lowercase suit name + '-' + number, e.g. 'spade-10'
    const attackEvent = result.events.find(e => e.effectType === AcEffectType.ATTACK && e.cardId === 'spade-10');
    assert.ok(attackEvent, 'should have ATTACK event for spade-10');
    assert.strictEqual(attackEvent!.effectValue, 22, 'evAdjusted = 20 × 1.09 = 22');
  });
});

describe('流派集成 — 不破金盾 ♦', () => {
  it('Tier 2 开场护盾', () => {
    const player: (AcCard | null)[] = [d(2), d(3), null, null, null, null, null, null, null];
    const opponent: (AcCard | null)[] = Array(9).fill(null);
    const synergies: SynergyState[] = [makeSynergy('diamond-bulwark', 2, 3)];

    const result = resolveBattle(player, opponent, synergies);
    assert.strictEqual(result.states[0].playerShield, 10 + 3 * 2, 'opening shield = 10 + 3 × 2 = 16');
  });

  it('Tier 1 提升护盾效果值', () => {
    // ♦5(★) solo: baseEffectValue = 5 × 1 × 1 = 5
    // synergy: 总星1 → shieldBonus = 1 + 1×0.03 = 1.03
    // shieldAmount = round(5 × 1.03) = round(5.15) = 5
    const player: (AcCard | null)[] = [d(5), null, null, null, null, null, null, null, null];
    const opponent: (AcCard | null)[] = [null, null, null, null, null, null, null, null, null];
    const synergies: SynergyState[] = [makeSynergy('diamond-bulwark', 1, 1)];

    const result = resolveBattle(player, opponent, synergies);
    const shieldEvent = result.events.find(e => e.effectType === AcEffectType.SHIELD && e.cardId === 'diamond-5');
    assert.ok(shieldEvent, 'should have SHIELD event for diamond-5');
    assert.strictEqual(shieldEvent!.effectValue, 5, 'shieldAmount = round(5 × 1.03) = 5');
  });
});

describe('流派集成 — 永恒之心 ♥', () => {
  it('Tier 3 每8s群体回复', () => {
    // 6 hearts with no opponent → battle times out at 60s
    // At t=8 the first synergy tick fires
    // synergy: totalStars=10 → healTick = round(3 + 10×0.5) = 8
    const player: (AcCard | null)[] = [
      h(2), h(3), h(4), h(5), h(6), h(7),
      null, null, null,
    ];
    const opponent: (AcCard | null)[] = Array(9).fill(null);
    const synergies: SynergyState[] = [makeSynergy('heart-eternal', 3, 10)];

    const result = resolveBattle(player, opponent, synergies);
    // Filter for HEAL type events from the synergy (not SHIELD from t2 overflow)
    const synergyHealEvents = result.events.filter(
      e => e.cardId === 'synergy-heart-eternal' && e.effectType === AcEffectType.HEAL
    );
    assert.ok(synergyHealEvents.length >= 1, 'should have at least 1 heart-eternal heal tick');
    assert.strictEqual(synergyHealEvents[0].effectValue, 8, 'healTick = round(3 + 10 × 0.5) = 8');
  });
});

describe('流派集成 — 嗜血狂战 ♠♥', () => {
  it('Tier 1 攻击转化为治疗', () => {
    // ♠10(★): ev = 10×1×1 = 10
    // ♥2(★)
    // synergy: totalStars=2 → lifesteal = 20% + 2×0.5% = 21%
    // heal = floor(10 × 0.21) = 2
    const player: (AcCard | null)[] = [
      s(10), h(2),
      null, null, null, null, null, null, null,
    ];
    const opponent: (AcCard | null)[] = Array(9).fill(null);
    const synergies: SynergyState[] = [makeSynergy('bloodthirst', 1, 2)];

    const result = resolveBattle(player, opponent, synergies);
    // Lifesteal heal event has cardId matching the attack card (lowercase)
    const playerHealEvents = result.events.filter(e => e.effectType === AcEffectType.HEAL && e.source === 'player');
    const lifestealHeal = playerHealEvents.find(e => e.cardId === 'spade-10');
    assert.ok(lifestealHeal, 'should have lifesteal heal event from spade-10');
    assert.strictEqual(lifestealHeal!.effectValue, 2, 'lifesteal heals floor(10 × 0.21) = 2');
  });
});
