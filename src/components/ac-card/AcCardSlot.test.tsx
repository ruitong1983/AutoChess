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
    expect(img.getAttribute('src')).toBe('/assets/images/cards_extracted_ranked/A_spades_r4.png');
    expect(img.getAttribute('alt')).toBe('A♠');
  });

  it('applies rank CSS class for GOLD rank', () => {
    const { container } = render(<AcCardSlot card={baseCard} />);
    const el = container.firstElementChild as HTMLElement;
    expect(el.className).toContain('ac-card--rank-gold');
    expect(el.className).toContain('glow-gold');
  });

  it('applies selected class when selected', () => {
    const { container } = render(<AcCardSlot card={baseCard} selected />);
    expect((container.firstElementChild as HTMLElement)?.className?.includes('is-selected')).toBe(true);
  });

  it('applies rank CSS class for IRON rank', () => {
    const card: AcCard = { ...baseCard, rank: AcRank.IRON };
    const { container } = render(<AcCardSlot card={card} />);
    const el = container.firstElementChild as HTMLElement;
    expect(el.className).toContain('ac-card--rank-iron');
    expect(el.className).toContain('glow-iron');
  });

  it('applies rank CSS class for RAINBOW rank', () => {
    const card: AcCard = { ...baseCard, rank: AcRank.RAINBOW };
    const { container } = render(<AcCardSlot card={card} />);
    const el = container.firstElementChild as HTMLElement;
    expect(el.className).toContain('ac-card--rank-rainbow');
    expect(el.className).toContain('glow-rainbow');
  });

  it('handles click event', () => {
    const onClick = vi.fn();
    const { container } = render(<AcCardSlot card={baseCard} onClick={onClick} />);
    container.firstElementChild?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
