import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AcSuit } from '../types/card.js';
import type { AcCard, AcNumber } from '../types/card.js';
import { AcRank } from '../types/card.js';
import { calculateSynergies, getAllInPerSide } from './synergy-engine.js';

function makeCard(suit: AcSuit, number: AcNumber, rank: AcRank = 1): AcCard {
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
      makeCard(AcSuit.HEART, 7),
      null, null, null, null, null,
    ];
    const result = calculateSynergies(hand);
    const bt = result.find(s => s.id === 'bloodthirst');
    assert.ok(bt);
    assert.equal(bt!.tiers[0].current, 2); // 各2
    assert.equal(bt!.tiers[0].met, true);
    assert.equal(bt!.activeTier, 1);
  });

  it('detects swift-rush with 5 small cards', () => {
    const hand: (AcCard | null)[] = [
      makeCard(AcSuit.SPADE, 2),
      makeCard(AcSuit.HEART, 3),
      makeCard(AcSuit.DIAMOND, 4),
      makeCard(AcSuit.CLUB, 5),
      makeCard(AcSuit.HEART, 2),
      null, null, null, null,
    ];
    const result = calculateSynergies(hand);
    const sr = result.find(s => s.id === 'swift-rush');
    assert.ok(sr);
    assert.equal(sr!.tiers[0].current, 5);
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

  it('synergy state carries no hand rank hook field', () => {
    const hand: (AcCard | null)[] = [
      makeCard(AcSuit.HEART, 2),
      makeCard(AcSuit.HEART, 5),
      null, null, null, null, null, null, null,
    ];
    const result = calculateSynergies(hand);
    const eternal = result.find(s => s.id === 'heart-eternal')!;
    assert.ok(eternal.activeTier >= 1);
    assert.equal('activeHandRankBonuses' in eternal, false, '牌型挂钩字段应已移除');
  });

  it('resonance (同频共振) detects 1 chain from adjacent same-number cards', () => {
    // pos3 and pos4 have same number → 1 chain
    const hand: (AcCard | null)[] = [
      makeCard(AcSuit.HEART, 2),
      makeCard(AcSuit.SPADE, 5),
      makeCard(AcSuit.DIAMOND, 7),
      makeCard(AcSuit.CLUB, 3),
      makeCard(AcSuit.HEART, 3),  // same number as pos3
      null, null, null, null,
    ];
    const result = calculateSynergies(hand);
    const resonance = result.find(s => s.id === 'resonance');
    assert.ok(resonance, 'resonance should be active');
    assert.equal(resonance!.activeTier, 1);
  });

  it('resonance detects 2 chains from two pairs of adjacent same-number', () => {
    const hand: (AcCard | null)[] = [
      makeCard(AcSuit.HEART, 2),
      makeCard(AcSuit.SPADE, 2),  // chain 1: pos0-pos1
      makeCard(AcSuit.DIAMOND, 7),
      makeCard(AcSuit.CLUB, 5),
      makeCard(AcSuit.HEART, 5),  // chain 2: pos3-pos4
      makeCard(AcSuit.SPADE, 8),
      null, null, null,
    ];
    const result = calculateSynergies(hand);
    const resonance = result.find(s => s.id === 'resonance');
    assert.ok(resonance, 'resonance should be active');
    assert.equal(resonance!.activeTier, 2);
  });

  it('all-in detects T1 with ★ Ace anywhere on board', () => {
    // Ace at pos0 (not center), ★ works now!
    const hand: (AcCard | null)[] = [
      makeCard(AcSuit.HEART, 14, AcRank.IRON), // pos0: ★ Ace (not center)
      makeCard(AcSuit.SPADE, 3),
      null, null, null, null, null, null, null,
    ];
    const result = calculateSynergies(hand);
    const allIn = result.find(s => s.id === 'all-in');
    assert.ok(allIn, 'all-in should be active with ★ Ace (T1)');
    assert.equal(allIn!.activeTier, 1);
  });

  it('all-in detects T2 with ★★ Ace', () => {
    const hand: (AcCard | null)[] = [
      null, null, null, null,
      makeCard(AcSuit.HEART, 14, AcRank.SILVER), // center: ★★ Ace
      null, null, null, null,
    ];
    const result = calculateSynergies(hand);
    const allIn = result.find(s => s.id === 'all-in');
    assert.ok(allIn, 'all-in should be active with ★★ Ace');
    assert.equal(allIn!.activeTier, 2);
  });

  it('all-in detects T3 with ★★★ Ace', () => {
    const hand: (AcCard | null)[] = [
      null, null, null, null,
      makeCard(AcSuit.HEART, 14, AcRank.GOLD), // ★★★ Ace
      null, null, null, null,
    ];
    const result = calculateSynergies(hand);
    const allIn = result.find(s => s.id === 'all-in');
    assert.ok(allIn, 'all-in should be active');
    assert.equal(allIn!.activeTier, 3);
  });

  it('all-in T3 with ★★★★ Ace', () => {
    const hand: (AcCard | null)[] = [
      null, null, null, null,
      makeCard(AcSuit.HEART, 14, AcRank.RAINBOW), // ★★★★ Ace
      null, null, null, null,
    ];
    const result = calculateSynergies(hand);
    const allIn = result.find(s => s.id === 'all-in');
    assert.ok(allIn, 'all-in should be active');
    assert.equal(allIn!.activeTier, 3, '★★★★ still T3');
  });

  it('all-in activates with Ace NOT in center', () => {
    // Ace at pos6, not center! Should still activate
    const hand: (AcCard | null)[] = [
      null, null, null, null, null, null,
      makeCard(AcSuit.HEART, 14, AcRank.SILVER), // pos6: ★★ Ace (not center)
      null, null,
    ];
    const result = calculateSynergies(hand);
    const allIn = result.find(s => s.id === 'all-in');
    assert.ok(allIn, 'all-in should be active even when Ace not in center');
    assert.equal(allIn!.activeTier, 2);
  });

  it('all-in returns 0 when no Ace on board', () => {
    const hand: (AcCard | null)[] = [
      makeCard(AcSuit.HEART, 10),
      makeCard(AcSuit.SPADE, 13),
      null, null, null, null, null, null, null,
    ];
    const result = calculateSynergies(hand);
    const allIn = result.find(s => s.id === 'all-in');
    assert.equal(allIn, undefined, 'all-in needs an Ace');
  });

  it('all-in returns 0 when multiple Aces on board', () => {
    const hand: (AcCard | null)[] = [
      makeCard(AcSuit.HEART, 14, AcRank.IRON),
      null, null, null,
      makeCard(AcSuit.SPADE, 14, AcRank.SILVER),
      null, null, null, null,
    ];
    const result = calculateSynergies(hand);
    const allIn = result.find(s => s.id === 'all-in');
    assert.equal(allIn, undefined, 'all-in needs exactly 1 Ace');
  });

  it('getAllInPerSide returns correct per-side counts', () => {
    assert.equal(getAllInPerSide(AcRank.IRON), 1, '★ → 1 per side');
    assert.equal(getAllInPerSide(AcRank.SILVER), 2, '★★ → 2 per side');
    assert.equal(getAllInPerSide(AcRank.GOLD), 3, '★★★ → 3 per side');
    assert.equal(getAllInPerSide(AcRank.RAINBOW), 4, '★★★★ → 4 per side');
  });

  it('single heart does not activate heart-eternal (tier gating)', () => {
    // 只有 1♥ → 不满足 T1（需要 2♥），流派不激活
    const hand: (AcCard | null)[] = [
      makeCard(AcSuit.HEART, 2),
      makeCard(AcSuit.DIAMOND, 5),
      makeCard(AcSuit.SPADE, 5),
      null, null, null, null, null, null,
    ];
    const result = calculateSynergies(hand);
    const eternal = result.find(s => s.id === 'heart-eternal');
    assert.equal(eternal, undefined);
  });
});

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
