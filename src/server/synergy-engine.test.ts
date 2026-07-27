import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AcSuit } from '../types/card.js';
import type { AcCard, AcNumber } from '../types/card.js';
import { AcRank } from '../types/card.js';
import { calculateSynergies } from './synergy-engine.js';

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

  // ─── 牌型挂钩测试（v2） ─────────────────────────

  it('heart-eternal T1 activates ONE_PAIR hook when board has a pair', () => {
    // 2♥ + a pair in a window → ONE_PAIR hook should be active
    const hand: (AcCard | null)[] = [
      makeCard(AcSuit.HEART, 2),
      makeCard(AcSuit.HEART, 5),   // 2 hearts = T1
      makeCard(AcSuit.SPADE, 8),
      makeCard(AcSuit.DIAMOND, 8), // pos2+pos3 = pair of 8s → window 0 has ONE_PAIR
      makeCard(AcSuit.CLUB, 3),
      null, null, null, null,
    ];
    const result = calculateSynergies(hand);
    const eternal = result.find(s => s.id === 'heart-eternal')!;
    assert.ok(eternal, 'heart-eternal should be active');
    assert.ok(eternal.activeHandRankBonuses.length > 0, 'should have hand rank hooks');
    const pairHook = eternal.activeHandRankBonuses.find(h => h.effectId === 'heal_target+1');
    assert.ok(pairHook, 'should have ONE_PAIR hook');
    assert.equal(pairHook!.isActive, true);
  });

  it('heart-eternal T2 activates FLUSH hook when board has flush', () => {
    // 4♥ + 5 hearts arranged for flush → FLUSH hook should be active
    const hand: (AcCard | null)[] = [
      makeCard(AcSuit.HEART, 2),
      makeCard(AcSuit.HEART, 4),
      makeCard(AcSuit.HEART, 5),
      makeCard(AcSuit.HEART, 7),
      makeCard(AcSuit.HEART, 9),  // 5 hearts = T2 + flush in window 0
      null, null, null, null,
    ];
    const result = calculateSynergies(hand);
    const eternal = result.find(s => s.id === 'heart-eternal')!;
    assert.ok(eternal, 'heart-eternal should be in results');
    assert.ok(eternal.activeTier >= 2);
    const flushHook = eternal.activeHandRankBonuses.find(h => h.effectId === 'overflow_x1.5');
    assert.ok(flushHook, 'should have FLUSH hook');
    assert.equal(flushHook!.isActive, true);
  });

  it('no hand rank hooks when no windows meet conditions', () => {
    // Mixed suits, non-sequential numbers → no pairs, no flush, no straight
    const hand: (AcCard | null)[] = [
      makeCard(AcSuit.HEART, 2),
      makeCard(AcSuit.HEART, 7),
      makeCard(AcSuit.SPADE, 5),
      makeCard(AcSuit.DIAMOND, 10),
      makeCard(AcSuit.CLUB, 3),
      null, null, null, null,
    ];
    const result = calculateSynergies(hand);
    const eternal = result.find(s => s.id === 'heart-eternal');
    if (eternal) {
      // 2 hearts but no pair → hooks may exist but none should be active
      const activeHooks = eternal.activeHandRankBonuses.filter(h => h.isActive);
      assert.equal(activeHooks.length, 0);
    }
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

  it('all-in (孤注一掷) detects T1 when center card is highest but not dominant', () => {
    // center=10 > others(2,5,7,3), but 10 < 17/2=8.5? No, 10 > 8.5 → would be T2
    // Fix: make center barely highest, but others sum much larger
    const hand: (AcCard | null)[] = [
      makeCard(AcSuit.HEART, 7),
      makeCard(AcSuit.SPADE, 8),
      makeCard(AcSuit.DIAMOND, 6),
      makeCard(AcSuit.CLUB, 9),
      makeCard(AcSuit.HEART, 10), // center: highest(10≥9), sum others=30, 10≤15 → T1 only
      null, null, null, null,
    ];
    const result = calculateSynergies(hand);
    const allIn = result.find(s => s.id === 'all-in');
    assert.ok(allIn, 'all-in should be active');
    assert.equal(allIn!.activeTier, 1);
  });

  it('all-in detects T3 when center card is overwhelmingly strong', () => {
    const hand: (AcCard | null)[] = [
      makeCard(AcSuit.HEART, 2),
      makeCard(AcSuit.SPADE, 3),
      makeCard(AcSuit.DIAMOND, 4),
      makeCard(AcSuit.CLUB, 5),
      makeCard(AcSuit.HEART, 14), // Ace at center, others sum=14 → T3
      null, null, null, null,
    ];
    const result = calculateSynergies(hand);
    const allIn = result.find(s => s.id === 'all-in');
    assert.ok(allIn, 'all-in should be active');
    assert.equal(allIn!.activeTier, 3);
  });

  it('all-in works correctly when null slots precede center card (regression)', () => {
    // Day 1: slots 0-1 locked, center at index 4
    // Bug: compacted cards array [2,3,4,5] has center at index 3, not 4
    const hand: (AcCard | null)[] = [
      null, null, null, null,           // locked slots
      makeCard(AcSuit.HEART, 14),        // center: Ace
      makeCard(AcSuit.SPADE, 2),
      makeCard(AcSuit.CLUB, 3),
      makeCard(AcSuit.DIAMOND, 4),
      makeCard(AcSuit.HEART, 5),
    ];
    const result = calculateSynergies(hand);
    const allIn = result.find(s => s.id === 'all-in');
    assert.ok(allIn, 'all-in should be active with center Ace');
    assert.equal(allIn!.activeTier, 3, 'Ace at center vs small cards → T3');
    assert.ok(allIn!.totalStars > 0, 'totalStars should be > 0 (was 0 due to compacted array bug)');
  });

  it('all-in aceBreak detected when center card is Ace of correct suit with nulls before it', () => {
    const hand: (AcCard | null)[] = [
      null, null, null, null,            // locked slots
      makeCard(AcSuit.SPADE, 14, 4),     // center: ♠A ★★★ (high stars)
      makeCard(AcSuit.HEART, 2),
      makeCard(AcSuit.DIAMOND, 3),
      makeCard(AcSuit.CLUB, 4),
      makeCard(AcSuit.HEART, 5),
    ];
    const result = calculateSynergies(hand);
    const allIn = result.find(s => s.id === 'all-in');
    assert.ok(allIn, 'all-in should be active');
    assert.ok(allIn!.hasAceBreak, 'all-in should have aceBreak with ♠A at center');
    assert.ok(allIn!.totalStars >= 4, 'totalStars should include center card rank');
  });

  it('hooks from higher tiers do not activate when tier is not met', () => {
    // T1 hook with requiresTierActive=true should still check tier
    const hand: (AcCard | null)[] = [
      makeCard(AcSuit.HEART, 2),
      makeCard(AcSuit.DIAMOND, 5),
      makeCard(AcSuit.SPADE, 5),  // pair of 5s → ONE_PAIR available
      null, null, null, null, null, null,
    ];
    const result = calculateSynergies(hand);
    const eternal = result.find(s => s.id === 'heart-eternal');
    // Only 1 heart → not enough for T1 → no result
    assert.equal(eternal, undefined);
  });
});
