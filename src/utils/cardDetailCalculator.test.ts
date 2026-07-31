/**
 * cardDetailCalculator 测试 — DoT 总伤下调展示
 */
import { describe, it, expect } from 'vitest';
import { computeCardDetail } from './cardDetailCalculator.js';
import { AcSuit, AcRank, AcEffectType } from '../types/card.js';
import type { AcCard } from '../types/card.js';
import type { SynergyState } from '../types/synergy.js';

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

  it('♣ DoT + 瘟疫之源T1(4★) 展示与引擎一致（round(40×1.12×0.5)=22/s）', () => {
    const cards: (AcCard | null)[] = [
      { id: 'c10', suit: AcSuit.CLUB, number: 10, rank: AcRank.GOLD },
      null, null, null, null, null, null, null, null,
    ];
    const plague: SynergyState[] = [{
      id: 'plague-source', name: '', icon: '', conditionLabel: '',
      tiers: [], activeTier: 1, totalStars: 4, hasAceBreak: false, tags: [], sortWeight: 0,
    }];
    const detail = computeCardDetail(cards, 0, plague);
    expect(detail!.effectType).toBe(AcEffectType.DOT);
    expect(detail!.effectValue).toBe(22);
    expect(detail!.effectBreakdown).toBe('基础20 +流派2');
  });
});

describe('computeCardDetail — 聚能重击首击标注', () => {
  const hsSynergy = (activeTier: number, totalStars: number): SynergyState[] => [{
    id: 'heavy-strike', name: '', icon: '', conditionLabel: '',
    tiers: [], activeTier, totalStars, hasAceBreak: false, tags: [], sortWeight: 0,
  }];

  it('♠10(★★★) + 重击T3 → 首击倍率 ×3', () => {
    const cards: (AcCard | null)[] = [
      { id: 's10', suit: AcSuit.SPADE, number: 10, rank: AcRank.GOLD },
      null, null, null, null, null, null, null, null,
    ];
    const detail = computeCardDetail(cards, 0, hsSynergy(3, 6));
    expect(detail!.heavyStrikeMultiplier).toBe(3);
  });

  it('♠10 + 重击T2 → ×2；重击T1 → ×1.5', () => {
    const cards: (AcCard | null)[] = [
      { id: 's10', suit: AcSuit.SPADE, number: 10, rank: AcRank.GOLD },
      null, null, null, null, null, null, null, null,
    ];
    expect(computeCardDetail(cards, 0, hsSynergy(2, 4))!.heavyStrikeMultiplier).toBe(2);
    expect(computeCardDetail(cards, 0, hsSynergy(1, 2))!.heavyStrikeMultiplier).toBe(1.5);
  });

  it('10-14 牌但无重击 → 无标注', () => {
    const cards: (AcCard | null)[] = [
      { id: 's10', suit: AcSuit.SPADE, number: 10, rank: AcRank.GOLD },
      null, null, null, null, null, null, null, null,
    ];
    expect(computeCardDetail(cards, 0, [])!.heavyStrikeMultiplier).toBeUndefined();
  });

  it('低数值牌(♥7) + 重击T1 → 同样标注 ×1.5（引擎对所有牌首击生效）', () => {
    const cards: (AcCard | null)[] = [
      { id: 'h7', suit: AcSuit.HEART, number: 7, rank: AcRank.GOLD },
      null, null, null, null, null, null, null, null,
    ];
    expect(computeCardDetail(cards, 0, hsSynergy(1, 2))!.heavyStrikeMultiplier).toBe(1.5);
  });

  it('♠A(14) + 重击T3 → 边界牌同样 ×3', () => {
    const cards: (AcCard | null)[] = [
      { id: 'sa', suit: AcSuit.SPADE, number: 14, rank: AcRank.RAINBOW },
      null, null, null, null, null, null, null, null,
    ];
    expect(computeCardDetail(cards, 0, hsSynergy(3, 6))!.heavyStrikeMultiplier).toBe(3);
  });
});
