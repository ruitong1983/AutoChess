/**
 * AcCardSlot 组件测试
 *
 * 注意：组件的初始状态是图片模式 (imgLoaded=true)。
 * 在 jsdom 环境中图片不会实际加载，所以始终显示 <img> 标签。
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AcCardSlot } from './AcCardSlot.js';
import { AcSuit, AcRank } from '../../types/card.js';
import type { AcCard } from '../../types/card.js';

describe('AcCardSlot', () => {
  const baseCard: AcCard = {
    id: 'test-spade-a',
    suit: AcSuit.SPADE,
    number: 14 as const,
    rank: AcRank.GOLD,
  };

  it('renders card image with correct alt text', () => {
    render(<AcCardSlot card={baseCard} />);
    const img = screen.getByRole('img');
    expect(img).toBeTruthy();
    expect(img.getAttribute('src')).toBe('/assets/images/cards/A_spades.png');
    expect(img.getAttribute('alt')).toBe('A♠');
  });

  it('shows rank stars overlay in image mode', () => {
    const { container } = render(<AcCardSlot card={baseCard} />);
    const stars = container.querySelector('.ac-card__stars');
    expect(stars?.textContent).toBe('★★★');
  });

  it('shows cost overlay in image mode', () => {
    const { container } = render(<AcCardSlot card={baseCard} />);
    const cost = container.querySelector('.ac-card__cost');
    expect(cost?.textContent).toBe('[5]');
  });

  it('applies selected class when selected', () => {
    const { container } = render(<AcCardSlot card={baseCard} selected />);
    expect((container.firstElementChild as HTMLElement)?.className?.includes('is-selected')).toBe(true);
  });

  it('renders correct star count for IRON rank', () => {
    const card: AcCard = { ...baseCard, rank: AcRank.IRON };
    const { container } = render(<AcCardSlot card={card} />);
    const stars = container.querySelector('.ac-card__stars');
    expect(stars?.textContent).toBe('★');
  });

  it('renders correct star count for RAINBOW rank', () => {
    const card: AcCard = { ...baseCard, rank: AcRank.RAINBOW };
    const { container } = render(<AcCardSlot card={card} />);
    const stars = container.querySelector('.ac-card__stars');
    expect(stars?.textContent).toBe('★★★★');
  });

  it('handles click event', () => {
    const onClick = vi.fn();
    const { container } = render(<AcCardSlot card={baseCard} onClick={onClick} />);
    container.firstElementChild?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
