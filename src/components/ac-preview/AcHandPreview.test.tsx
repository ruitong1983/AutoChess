/**
 * AcHandPreview 组件测试
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AcHandPreview } from './AcHandPreview.js';
import { AcSuit, AcRank } from '../../types/card.js';
import type { AcCard } from '../../types/card.js';

vi.mock('./AcHandPreview.scss', () => ({}));

/** 生成 9 张测试牌 */
function createTestCards(): AcCard[] {
  const suits = [AcSuit.HEART, AcSuit.DIAMOND, AcSuit.SPADE, AcSuit.CLUB];
  const cards: AcCard[] = [];
  for (let i = 0; i < 9; i++) {
    cards.push({
      id: `test-${i}`,
      suit: suits[i % 4],
      number: (i + 2) as 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14,
      rank: AcRank.IRON,
    });
  }
  return cards;
}

describe('AcHandPreview', () => {
  it('shows hint when cards length is not 9', () => {
    render(<AcHandPreview cards={[]} />);
    expect(screen.getByText(/至少需要 5 张牌/)).toBeTruthy();
  });

  it('renders 5 window results for 9 cards', () => {
    const cards = createTestCards();
    const { container } = render(<AcHandPreview cards={cards} />);
    const windows = container.querySelectorAll('.ac-preview__window');
    expect(windows.length).toBe(5);
  });

  it('shows best window', () => {
    const cards = createTestCards();
    render(<AcHandPreview cards={cards} />);
    expect(screen.getByText(/最佳/)).toBeTruthy();
  });
});
