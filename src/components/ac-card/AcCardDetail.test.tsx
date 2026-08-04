/**
 * AcCardDetail 组件测试 — 聚能重击首击标注
 *
 * 注：SoundManager.play 未初始化时安全返回 null，jsdom 中不发声。
 */
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AcCardDetail } from './AcCardDetail.js';
import { AcSuit, AcRank, AcEffectType } from '../../types/card.js';
import type { CardBattleDetail } from '../../utils/cardDetailCalculator.js';

const baseDetail: CardBattleDetail = {
  card: { id: 's10', suit: AcSuit.SPADE, number: 10, rank: AcRank.GOLD },
  cardIndex: 0,
  effectType: AcEffectType.ATTACK,
  effectValue: 40,
  baseValue: 40,
  effectBreakdown: '基础40',
  cd: 10,
  synergyContributions: [],
  positionInfo: null,
};

function renderDetail(detail: CardBattleDetail) {
  return render(<AcCardDetail detail={detail} x={100} y={100} onClose={() => {}} />);
}

describe('AcCardDetail — 聚能重击首击标注', () => {
  it('有 heavyStrikeMultiplier → 显示首击倍率', () => {
    renderDetail({ ...baseDetail, heavyStrikeMultiplier: 3 });
    expect(screen.getByText(/首击 ×3/)).toBeTruthy();
  });

  it('无 heavyStrikeMultiplier → 不显示标注', () => {
    renderDetail(baseDetail);
    expect(screen.queryByText(/首击/)).toBeNull();
  });
});
