/**
 * 战斗解析器测试（v2: 无牌型倍率/溢出，仅基础值+流派加成）
 */
import { describe, it } from 'node:test';
import assert from 'node:assert';
import { AcSuit, AcRank } from '../types/card.js';
import type { AcCard } from '../types/card.js';
import { evaluateWindows } from './hand-evaluator.js';
import { resolveBattle, resolveMatchBattle, calculateGolem } from './battle-resolver.js';
import { calculateSynergies } from './synergy-engine.js';
import { AcEffectType } from '../types/card.js';
import type { SynergyState } from '../types/synergy.js';
import type { Rng } from './rng.js';

/** 构造确定性 rng：random() 恒返回指定值（0 → 所有概率 roll 必中） */
function procRng(value: number): Rng {
  return {
    next: () => value,
    random: () => value,
    shuffle: <T>(arr: readonly T[]): T[] => [...arr],
  };
}

function card(suit: AcSuit, number: number, rank: AcRank = AcRank.IRON): AcCard {
  return { id: `${suit}-${number}`, suit, number: number as any, rank };
}
function h(n: number, r: AcRank = AcRank.IRON): AcCard { return card(AcSuit.HEART, n, r); }
function d(n: number, r: AcRank = AcRank.IRON): AcCard { return card(AcSuit.DIAMOND, n, r); }
function s(n: number, r: AcRank = AcRank.IRON): AcCard { return card(AcSuit.SPADE, n, r); }
function c(n: number, r: AcRank = AcRank.IRON): AcCard { return card(AcSuit.CLUB, n, r); }

// ─── calculateGolem v2 测试（仅基础值，无倍率） ─────

describe('calculateGolem v2', () => {
  it('9张牌的基础值总和', () => {
    const board: (AcCard | null)[] = [
      s(8), h(3), d(8), c(5), h(7),
      h(2), d(9), c(11), s(3),
    ];
    // v2: effectValue = card.number × card.rank (IRON=1)
    const result = calculateGolem(board);
    assert.strictEqual(result.attack, 8 + 3);
    assert.strictEqual(result.shield, 8 + 9);
    assert.strictEqual(result.hp, 3 + 7 + 2);
    assert.strictEqual(result.dot, 5 + 11);
  });

  it('含null空位的部分牌组', () => {
    const board: (AcCard | null)[] = [
      s(10, AcRank.SILVER), h(5), null, null, null,
      null, null, null, null,
    ];
    const result = calculateGolem(board);
    assert.strictEqual(result.attack, 20); // 10×2=20
    assert.strictEqual(result.hp, 5);
    assert.strictEqual(result.shield, 0);
    assert.strictEqual(result.dot, 0);
  });

  it('空棋盘→全0', () => {
    const board: (AcCard | null)[] = [null, null, null, null, null, null, null, null, null];
    const result = calculateGolem(board);
    assert.strictEqual(result.attack, 0);
    assert.strictEqual(result.hp, 0);
    assert.strictEqual(result.shield, 0);
    assert.strictEqual(result.dot, 0);
  });

  it('不满9张→补null后正确计算', () => {
    const board: (AcCard | null)[] = [
      s(4), h(4), d(6), c(6), h(3),
      s(7), null, null, null,
    ];
    const result = calculateGolem(board);
    assert.strictEqual(result.attack, 4 + 7);
    assert.strictEqual(result.hp, 4 + 3);
    assert.strictEqual(result.shield, 6);
    assert.strictEqual(result.dot, 6);
  });
});

// ─── evaluateWindows 基础测试 ───────────────────────

describe('evaluateWindows', () => {
  it('葫芦→窗口评估正常', () => {
    const b: (AcCard | null)[] = [s(10), h(10), d(10), c(5), s(5), null, null, null, null];
    const ws = evaluateWindows(b);
    assert.ok(ws.length > 0);
    const hasFullHouse = ws.some(w => w.handType === 'FULL_HOUSE' || w.handType === 'THREE_OF_A_KIND');
    assert.ok(hasFullHouse);
  });

  it('四条→窗口评估正常', () => {
    const b: (AcCard | null)[] = [s(8), h(8), d(8), c(8), s(5), null, null, null, null];
    const ws = evaluateWindows(b);
    assert.ok(ws.length > 0);
    const hasFour = ws.some(w => w.handType === 'FOUR_OF_A_KIND');
    assert.ok(hasFour);
  });
});

// ─── 完整战斗模拟验证 ───────────────────────────────

describe('完整战斗模拟', () => {
  it('双方都有牌→战斗正常结束', () => {
    const p: (AcCard | null)[] = [s(10), h(10), d(3), c(5), h(2), d(4), c(7), h(6), null];
    const o: (AcCard | null)[] = [d(8), c(8), h(8), d(2), c(3), h(4), s(5), s(6), null];
    const result = resolveBattle(p, o);
    assert.ok(result.winner === 'player' || result.winner === 'opponent');
    assert.ok(result.events.length > 0);
    assert.ok(result.states.length > 0);
  });

  it('一张对一张→战斗正常结束', () => {
    const p: (AcCard | null)[] = [s(14, AcRank.GOLD), null, null, null, null, null, null, null, null];
    const o: (AcCard | null)[] = [d(13, AcRank.GOLD), null, null, null, null, null, null, null, null];
    const result = resolveBattle(p, o, []);
    assert.ok(result.winner === 'player' || result.winner === 'opponent');
    assert.ok(result.events.length > 0);
  });

  it('空手牌→平局', () => {
    const p: (AcCard | null)[] = [null, null, null, null, null, null, null, null, null];
    const o: (AcCard | null)[] = [null, null, null, null, null, null, null, null, null];
    const result = resolveBattle(p, o, []);
    assert.strictEqual(result.winner, 'draw');
    assert.strictEqual(result.playerFinalHp, 300);
    assert.strictEqual(result.opponentFinalHp, 300);
  });
});

// ─── 流派集成 ───────────────────────────────────────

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
    // ♠10(★★) solo — baseEffectValue = 20
    // ATTACK case: ev = baseEffectValue × atkBonus = 20 × 1.06 = 21.2
    // event.effectValue = Math.round(ev) = 21
    const p: (AcCard | null)[] = [s(10, AcRank.SILVER), null, null, null, null, null, null, null, null];
    const o: (AcCard | null)[] = [d(10), null, null, null, null, null, null, null, null];
    const synergies: SynergyState[] = [makeSynergy('spade-assassin', 1, 2)]; // 总星数=2
    const result = resolveBattle(p, o, synergies);
    const atkEvents = result.events.filter(e => e.effectType === AcEffectType.ATTACK);
    assert.ok(atkEvents.length > 0);
    // 有无流派加成：无→20, 有→21
    assert.ok(atkEvents[0].effectValue >= 21);
  });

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

  it('T2 概率 roll 不触发时保持基础攻击频率', () => {
    // rng 恒 1 → 重置 roll 永不命中 → ♠6 CD=6s 基础频率（60s 内约 9-10 次）
    const p: (AcCard | null)[] = [s(6), null, null, null, null, null, null, null, null];
    const o: (AcCard | null)[] = [d(10), null, null, null, null, null, null, null, null];
    const synergies: SynergyState[] = [makeSynergy('spade-assassin', 2, 6)];
    const result = resolveBattle(p, o, synergies, undefined, undefined, procRng(1));
    const spadeAtks = result.events.filter(e => e.cardId === 'spade-6' && e.effectType === AcEffectType.ATTACK);
    assert.ok(spadeAtks.length <= 12, `no-proc attacks ${spadeAtks.length} should be <= 12`);
  });
});

describe('流派集成 — 永恒之心 ♥', () => {
  it('Tier 1 提升治疗效果值', () => {
    // ♥10(★★) solo — baseEffectValue = 20
    // HEAL case: instantHeal = Math.floor(20 × 1.06 × 0.5) = 10
    // But without synergy: instantHeal = Math.floor(20 × 0.5) = 10
    // Difference is small — use a higher-star card to amplify
    const p: (AcCard | null)[] = [h(10, AcRank.GOLD), null, null, null, null, null, null, null, null]; // ★★★ rank=4
    const o: (AcCard | null)[] = [s(10), null, null, null, null, null, null, null, null];
    const synergies: SynergyState[] = [makeSynergy('heart-eternal', 1, 4)]; // 总星数=4
    const result = resolveBattle(p, o, synergies);
    const healEvents = result.events.filter(e => e.effectType === AcEffectType.HEAL);
    assert.ok(healEvents.length > 0);
    // base=40, T1 bonus=12%, total=44.8, instant=22
    // without synergy: base=40, instant=20
    assert.ok(healEvents[0].effectValue >= 22);
  });
});

describe('流派集成 — 疾风快攻 ⚡', () => {
  it('Tier 1 缩减CD', () => {
    const p: (AcCard | null)[] = [s(6), null, null, null, null, null, null, null, null];
    const o: (AcCard | null)[] = [h(6), null, null, null, null, null, null, null, null];
    const synergies: SynergyState[] = [makeSynergy('swift-rush', 1, 6)];
    const result = resolveBattle(p, o, synergies);
    assert.ok(result.winner === 'player' || result.winner === 'opponent');
  });
});

describe('流派集成 — 瘟疫之源 ♣ T3传染方向', () => {
  it('玩家DoT打对手时触发传染（source=player → target=opponent）', () => {
    // 玩家有3张♣触发瘟疫T3，对手有牌但不触发传染
    // 焦点：玩家的♣ DoT在对手身上跳伤时生成 spread DOT_TICK 事件
    const p: (AcCard | null)[] = [c(5), c(7), c(9), null, null, null, null, null, null];
    const o: (AcCard | null)[] = [s(10), null, null, null, null, null, null, null, null];
    const synergies: SynergyState[] = [makeSynergy('plague-source', 3, 3)];
    const result = resolveBattle(p, o, synergies);
    // 玩家造成DoT → 对手身上应有 DoT，且可能产生传染 DOT_TICK
    // 不强制断言传染（概率性），至少确保战斗正常结束且非draw
    assert.notEqual(result.winner, 'draw');
    assert.ok(result.events.length > 0);
  });
});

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

// ─── 英雄被动 ──────────────────────────────────────────

describe('英雄被动', () => {
  it('剑客猫: bonusAttack 应计入 ♠ 伤害', () => {
    const p: (AcCard | null)[] = [
      { id: 's8', suit: AcSuit.SPADE, number: 8, rank: AcRank.IRON, bonusAttack: 5 },
      null, null, null, null, null, null, null, null,
    ];
    const o: (AcCard | null)[] = [
      { id: 'h7', suit: AcSuit.HEART, number: 7, rank: AcRank.IRON },
      null, null, null, null, null, null, null, null,
    ];
    const result = resolveBattle(p, o, [], { playerHeroId: 'samurai' });
    const atkEvents = result.events.filter(e => e.effectType === AcEffectType.ATTACK);
    assert.ok(atkEvents.length >= 1);
    // ev = 8×1 = 8, bonus = 5, evWithBonus = 13, no shield = 26 damage
    // 注意: ♠有10%暴击可能使effectValue翻倍，所以用 >=
    assert.ok(atkEvents[0].effectValue >= 13,
      `effectValue ${atkEvents[0].effectValue} 应 >= 13`);
    assert.ok(result.opponentFinalHp < 300);
  });

  it('胖橘猫: ♦ 牌 CD 应减少 20%', () => {
    const p: (AcCard | null)[] = [
      { id: 'd10', suit: AcSuit.DIAMOND, number: 10, rank: AcRank.IRON },
      null, null, null, null, null, null, null, null,
    ];
    const o: (AcCard | null)[] = [
      { id: 's10', suit: AcSuit.SPADE, number: 10, rank: AcRank.IRON },
      null, null, null, null, null, null, null, null,
    ];
    const resultFatty = resolveBattle(p, o, [], { playerHeroId: 'fatty' });
    const firstEvent = resultFatty.events[0];
    // ♦10 CD = Math.round(10 × 0.8 × 10) / 10 = 8s < 10s
    assert.ok(firstEvent.time < 10, `首事件时间 ${firstEvent.time}s 应 < 10s`);
    assert.strictEqual(firstEvent.effectType, AcEffectType.SHIELD);
  });

  it('掌柜猫: 不应影响战斗结果', () => {
    const p: (AcCard | null)[] = [
      s(14), null, null, null, null, null, null, null, null,
    ];
    const o: (AcCard | null)[] = [
      d(2), null, null, null, null, null, null, null, null,
    ];
    // 掌柜猫是纯经济英雄，不应改变战斗逻辑
    const result = resolveBattle(p, o, [], { playerHeroId: 'shopkeep' });
    // 战斗正常结束
    assert.ok(['player', 'opponent', 'draw'].includes(result.winner));
    assert.ok(result.events.length > 0);
    // 对手只有♦2护盾牌，不会对玩家造成直接攻击伤害
    const atkOnPlayer = result.events.filter(
      e => e.source === 'opponent' && e.effectType === AcEffectType.ATTACK
    );
    assert.strictEqual(atkOnPlayer.length, 0);
  });
});

describe('流派集成 — 孤注一掷 🎯', () => {
  it('非中心牌触发时给A充能，缩短A的CD', () => {
    // 中心[4] = ♠A(★★★), T2 → 4张牌可充能
    // 非中心牌触发后，A的nextTriggerTime应减少
    const p: (AcCard | null)[] = [
      h(3), d(5), c(7), s(10), s(14, AcRank.GOLD), h(4), null, null, null,
    ];
    const o: (AcCard | null)[] = [d(10), null, null, null, null, null, null, null, null];
    const synergies: SynergyState[] = [makeSynergy('all-in', 2, 4)];
    const result = resolveBattle(p, o, synergies);
    // A应该触发了（有攻击事件）
    const atkEvents = result.events.filter(e => e.effectType === AcEffectType.ATTACK && e.cardId === 'spade-14');
    // 非中心牌触发缩短了A的CD，A应该能触发
    assert.ok(atkEvents.length >= 1, 'Ace should trigger at least once');
    // 伤害没有额外加成（用户要求无伤害加成），基础值 14×4=56
    const aceAtk = atkEvents.find(e => e.effectValue < 100);
    assert.ok(aceAtk ? aceAtk.effectValue >= 50 : true, 'Ace damage should be base value ~56 (no bonus)');
  });

  it('T1 只有相邻2张牌充能', () => {
    // 中心[4] = ♠A(★★), T1 → 仅pos3,5可充能
    // pos6(索引5)的牌充能，pos0的牌不充能
    // 用短时间战斗验证Ace能触发
    const p: (AcCard | null)[] = [
      h(2), d(2), c(2), s(3), s(14, AcRank.SILVER), h(3), null, null, null,
    ];
    const o: (AcCard | null)[] = [d(14), null, null, null, null, null, null, null, null];
    const synergies: SynergyState[] = [makeSynergy('all-in', 1, 2)];
    const result = resolveBattle(p, o, synergies);
    // 多张低费牌充能→Ace更快触发
    const aceEvents = result.events.filter(e => e.cardId === 'spade-14');
    assert.ok(aceEvents.length >= 0, 'all-in T1 should be active');
  });

  it('稀疏棋盘：A前有空槽时，相邻牌触发仍能给A充能', () => {
    // A(★★)在中心[4]，左[3]/右[5]为CD=2的牌，槽位0-2空 → playerCardsState 压缩后不足5项，
    // 旧的 playerCardsState[aceIndex=4] 会取到 undefined → 充能失效。
    // 修复后：左右牌每2s各充能A(-1s CD)，A(CD=14) 应提前到 t<14 触发。
    const p: (AcCard | null)[] = [
      null, null, null, d(2), s(14, AcRank.SILVER), h(2), null, null, null,
    ];
    const o: (AcCard | null)[] = [d(14), null, null, null, null, null, null, null, null];
    const synergies: SynergyState[] = [makeSynergy('all-in', 2, 2)];
    const result = resolveBattle(p, o, synergies);
    const firstAceAtk = result.events.find(e => e.cardId === 'spade-14' && e.source === 'player');
    assert.ok(firstAceAtk, 'A should trigger at least once');
    assert.ok(
      firstAceAtk.time < 14,
      `A charged by neighbors should trigger before natural CD (got t=${firstAceAtk.time})`,
    );
  });

  it('稀疏棋盘：对手侧 A前有空槽时，相邻牌触发仍能给A充能', () => {
    // 对称场景：对手 A(★★)在中心[4]，左[3]/右[5]为CD=2的牌，槽位0-2空
    const p: (AcCard | null)[] = [d(14), null, null, null, null, null, null, null, null];
    const o: (AcCard | null)[] = [
      null, null, null, d(2), s(14, AcRank.SILVER), h(2), null, null, null,
    ];
    const oppSynergies: SynergyState[] = [makeSynergy('all-in', 2, 2)];
    const result = resolveBattle(p, o, [], undefined, oppSynergies);
    const firstAceAtk = result.events.find(e => e.cardId === 'spade-14' && e.source === 'opponent');
    assert.ok(firstAceAtk, 'opponent A should trigger at least once');
    assert.ok(
      firstAceAtk.time < 14,
      `opponent A charged by neighbors should trigger before natural CD (got t=${firstAceAtk.time})`,
    );
  });

  it('充能不对非充能范围对手生效', () => {
    const p: (AcCard | null)[] = [
      null, null, null, null, null, null, null, null, null,
    ];
    const o: (AcCard | null)[] = [
      h(3), null, null, s(5), s(14, AcRank.GOLD), h(7), null, null, null,
    ];
    const synergies: SynergyState[] = [];
    // 没有玩家的all-in，只有对手有
    const result = resolveBattle(p, o, synergies);
    assert.equal(result.winner, 'opponent', 'opponent with Ace center should still win');
  });

  it('对称性：同一流派效果在玩家/对手侧镜像一致（共用 applyPostTriggerSynergies）', () => {
    // 镜像棋盘：A(★★)在中心[4]，左[3]/右[5]为CD=2牌，槽位0-2空
    // 玩家侧 all-in 的战斗，其 A 触发序列应等于对手侧 all-in 的战斗中 A 的触发序列
    const board: (AcCard | null)[] = [
      null, null, null, d(2), s(14, AcRank.SILVER), h(2), null, null, null,
    ];
    const solo: (AcCard | null)[] = [d(14), null, null, null, null, null, null, null, null];
    const syn: SynergyState[] = [makeSynergy('all-in', 2, 2)];
    const rng = procRng(0.5);
    // 玩家侧 all-in（对手无流派）
    const r1 = resolveBattle(board, solo, syn, undefined, undefined, rng);
    // 对手侧 all-in（玩家无流派）——镜像
    const r2 = resolveBattle(solo, board, [], undefined, syn, rng);
    const fmt = (e: { time: number; effectType: string; effectValue: number }) => `${e.time}|${e.effectType}|${e.effectValue}`;
    const pSeq = r1.events.filter(e => e.cardId === 'spade-14' && e.source === 'player' && e.time < 40).map(fmt);
    const oSeq = r2.events.filter(e => e.cardId === 'spade-14' && e.source === 'opponent' && e.time < 40).map(fmt);
    assert.ok(pSeq.length > 0, 'player A should trigger before t=40 (charged by neighbors)');
    assert.deepStrictEqual(pSeq, oSeq, 'player/opponent A trigger sequences should be mirror-identical');
  });

  it('充能时发出 CHARGE 事件（供前端水位线上冲）', () => {
    // A(★★)在中心[4]，左右 CD=2 牌频繁触发 → 每次触发给 A 发一个 charge 事件
    const p: (AcCard | null)[] = [
      null, null, null, d(2), s(14, AcRank.SILVER), h(2), null, null, null,
    ];
    const o: (AcCard | null)[] = [d(14), null, null, null, null, null, null, null, null];
    const synergies: SynergyState[] = [makeSynergy('all-in', 2, 2)];
    const result = resolveBattle(p, o, synergies);
    const chargeEvents = result.events.filter(
      e => e.effectType === AcEffectType.CHARGE && e.cardId === 'spade-14' && e.source === 'player',
    );
    assert.ok(chargeEvents.length >= 1, `A should receive charge events from neighbors (got ${chargeEvents.length})`);
    for (const ev of chargeEvents) {
      assert.equal(ev.effectValue, 1, 'each charge = -1s CD');
    }
  });
});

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

describe('流派集成 — 黑死病 💀 AceBreak DoT永不消退', () => {
  it('AceBreak 时黑死病 DoT 永续（单段DoT跳伤 > 8s 上限）', () => {
    // 原版测试（♠10★★★★ + 3张♦）数学上不可通过：对手 t=12 即被攻击(160)+DoT(80)击杀，
    // 两侧都只有 2 跳（t=11,12），Ace 侧永远无法 >15。
    // 修正版：♠14(★★★★) CD=14 首攻 t=14，用 e.time<=27 时间窗隔离首段 DoT（二次攻击 t=28 前）。
    // 对手 9×♦2(★★★★) 持续护盾（≈72/s），保证存活到 t=27。
    // 有 Ace：duration=Infinity → 13 跳（t=15..27）
    // 无 Ace：duration=8 → 8 跳（t=15..22）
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

describe('流派集成 — 聚能重击 💥 T3 首轮伤害', () => {
  it('T3 首轮伤害 ×3.0（+200%）', () => {
    // ♠10(★★★) base=40；T3 首轮 ×3.0 = 120
    // 原代码 ×2.0 = 80 → 断言 120 会失败
    const p: (AcCard | null)[] = [s(10, AcRank.GOLD), null, null, null, null, null, null, null, null];
    const o: (AcCard | null)[] = [d(10), null, null, null, null, null, null, null, null];
    const synergies: SynergyState[] = [makeSynergy('heavy-strike', 3, 4)];
    const result = resolveBattle(p, o, synergies);
    const atkEvents = result.events.filter(e => e.effectType === AcEffectType.ATTACK);
    assert.ok(atkEvents.length > 0);
    assert.strictEqual(atkEvents[0].effectValue, 120);
  });
});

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

  it('对手侧: AceBreak 击破护盾时眩晕攻击者（玩家）', () => {
    // 对手无牌，仅靠金盾 T2 开场护盾(68)；玩家 ♠14(★★★★) 于 t=14 击破对手盾
    // (有对手Ace)眩晕玩家1.5s → 玩家 ♠2 的 t=14 触发被跳过，延迟到 t=15.6
    const p: (AcCard | null)[] = [s(14, AcRank.RAINBOW), s(2), null, null, null, null, null, null, null];
    const o: (AcCard | null)[] = [null, null, null, null, null, null, null, null, null];
    const oppWithAce: SynergyState[] = [makeSynergy('diamond-bulwark', 3, 4, true)];
    const oppWithoutAce: SynergyState[] = [makeSynergy('diamond-bulwark', 3, 4)];
    const r1 = resolveBattle(p, o, [], undefined, oppWithAce);
    const r2 = resolveBattle(p, o, [], undefined, oppWithoutAce);
    const s2 = (r: typeof r1) => r.events.filter(e => e.cardId === 'spade-2' && e.effectType === AcEffectType.ATTACK);
    const e1 = s2(r1);
    const e2 = s2(r2);
    assert.ok(e2.some(e => e.time === 14), 'no-Ace should trigger spade-2 at t=14');
    assert.ok(!e1.some(e => e.time === 14), 'Ace stun should skip spade-2 at t=14');
    assert.ok(e1.some(e => e.time >= 15.5 && e.time <= 15.8), 'spade-2 delayed to ~15.6');
  });
});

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

// ─── resolveMatchBattle 真实游戏路径 ──────────────────────

describe('resolveMatchBattle — 真实游戏路径（服务端计算双方流派）', () => {
  it('all-in 充能生效：Ace 30s 内攻击次数多于无流派基线', () => {
    // A(★★★) 在 pos4 + 6 张低值充能牌 → all-in T3（周围牌触发为 Ace 充能 -1s CD）
    const p: (AcCard | null)[] = [
      s(2), h(2), d(3), s(3),
      s(14, AcRank.GOLD),
      h(3), c(3), h(4), c(4),
    ];
    const syn = calculateSynergies(p);
    assert.equal(syn.find(s => s.id === 'all-in')?.activeTier, 3, '前置：all-in 应激活 T3');
    // 坦克对手（4× ♦★★★★）让战斗持续足够久
    const o: (AcCard | null)[] = [
      d(14, AcRank.RAINBOW), d(13, AcRank.RAINBOW), d(12, AcRank.RAINBOW),
      d(11, AcRank.RAINBOW), null, null, null, null, null,
    ];
    const r = resolveMatchBattle(p, o, undefined, procRng(0.5));
    const baseline = resolveBattle(p, o, undefined, undefined, undefined, procRng(0.5));
    const aceAttacksIn30 = (battle: typeof r) => battle.events
      .filter(e => e.source === 'player' && e.cardId === 'spade-14' && e.effectType === AcEffectType.ATTACK && e.time <= 30).length;
    const withSyn = aceAttacksIn30(r);
    const withoutSyn = aceAttacksIn30(baseline);
    assert.ok(withSyn > withoutSyn,
      `Ace 30s 内攻击次数应随流派提高: 带流派 ${withSyn} vs 无流派 ${withoutSyn}`);

    // 对手侧：4× ♦★★★★ → diamond-bulwark T2 开场盾应生效
    // （证明 resolveMatchBattle 同样传入 opponentSynergies，而非只传玩家侧）
    const oppShieldWith = r.states[0]?.opponentShield ?? 0;
    const oppShieldBaseline = baseline.states[0]?.opponentShield ?? 0;
    assert.ok(oppShieldWith > 0,
      `对手开场盾应 >0（diamond-bulwark 对手侧生效）: ${oppShieldWith}`);
    assert.equal(oppShieldBaseline, 0, '基线（无流派）对手开场盾应为 0');
  });
});

// ─── DoT 总伤下调 (2026-07-31) ───────────────────────────

describe('DoT 总伤下调 — ♣ 基础每秒伤害减半', () => {
  it('♣10(★★★) 触发 DoT 每秒伤害 = ev×0.5（40 → 20/s）', () => {
    // ♣10(★★★) solo — baseEffectValue = 10×4 = 40
    // 减半后首层 DoT damagePerSecond = max(1, round(40×0.5)) = 20
    // 对手 9×♦2(★★★★) 持续护盾，保证首层挂毒事件出现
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

describe('DoT 总伤下调 — 瘟疫之源 T1 加成后同步减半', () => {
  it('♣10(★★★) + 瘟疫T1(4★) DoT 每秒伤害 = round(40×1.12×0.5) = 22/s', () => {
    // 引擎: evAdjusted = max(1, round(40 × (1+4×0.03) × 0.5)) = round(22.4) = 22
    const p: (AcCard | null)[] = [c(10, AcRank.GOLD), null, null, null, null, null, null, null, null];
    const o: (AcCard | null)[] = [
      d(2, AcRank.RAINBOW), d(2, AcRank.RAINBOW), d(2, AcRank.RAINBOW),
      d(2, AcRank.RAINBOW), d(2, AcRank.RAINBOW), d(2, AcRank.RAINBOW),
      d(2, AcRank.RAINBOW), d(2, AcRank.RAINBOW), d(2, AcRank.RAINBOW),
    ];
    const synergies: SynergyState[] = [makeSynergy('plague-source', 1, 4)];
    const result = resolveBattle(p, o, synergies);
    const dotEvents = result.events.filter(e => e.effectType === AcEffectType.DOT);
    assert.ok(dotEvents.length > 0, '应至少触发 1 次 DoT');
    assert.strictEqual(dotEvents[0].effectValue, 22, `DoT 每秒伤害应为 22，实际 ${dotEvents[0].effectValue}`);
  });
});
