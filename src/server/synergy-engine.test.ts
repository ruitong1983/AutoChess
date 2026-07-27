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
});
