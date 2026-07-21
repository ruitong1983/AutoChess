/**
 * 自走棋扑克模式 — 卡牌渲染组件（PC 版）
 *
 * 支持：PNG 图片渲染（回退文本）、hover 放大、选中态、星级光泽、拖拽、右键菜单
 */
import { useState } from 'react';
import type { AcCard } from '../../types/card.js';
import { AcRank, getCost, AC_NUMBER_NAMES, AC_RANK_NAMES } from '../../types/card.js';
import './AcCardSlot.scss';

// ─── 图片映射 ────────────────────────────────────────

/** 获取卡牌图片文件名（匹配 public/assets/images/cards/ 下的素材） */
function getCardImageName(card: AcCard): string {
  const numMap: Record<number, string> = {
    11: 'J', 12: 'Q', 13: 'K', 14: 'A',
  };
  const numStr = numMap[card.number] ?? String(card.number);
  const suitMap: Record<string, string> = {
    heart: 'hearts', diamond: 'diamonds', spade: 'spades', club: 'clubs',
  };
  return `${numStr}_${suitMap[card.suit]}`;
}

function getCardImageUrl(card: AcCard): string {
  return `/assets/images/cards/${getCardImageName(card)}.png`;
}

// ─── 常量 ────────────────────────────────────────────

const SUIT_SYMBOL: Record<string, string> = {
  heart: '♥', diamond: '♦', spade: '♠', club: '♣',
};

const SUIT_COLOR: Record<string, string> = {
  heart: 'var(--color-heart)',
  diamond: 'var(--color-diamond)',
  spade: 'var(--color-spade)',
  club: 'var(--color-club)',
};

const RANK_CLASS: Record<AcRank, string> = {
  [AcRank.IRON]: 'glow-iron',
  [AcRank.SILVER]: 'glow-silver',
  [AcRank.GOLD]: 'glow-gold',
  [AcRank.RAINBOW]: 'glow-rainbow',
};

// ─── Props ────────────────────────────────────────────

export interface AcCardSlotProps {
  card: AcCard;
  onClick?: () => void;
  onContextMenu?: () => void;
  onDragStart?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  selected?: boolean;
  size?: 'normal' | 'small' | 'large';
  dataIndex?: number;
}

// ─── 组件 ────────────────────────────────────────────

export function AcCardSlot({
  card, onClick, onContextMenu, onDragStart, onDragOver, onDrop,
  selected, size = 'normal', dataIndex,
}: AcCardSlotProps) {
  const [imgLoaded, setImgLoaded] = useState(true);
  const [imgError, setImgError] = useState(false);

  const suitSymbol = SUIT_SYMBOL[card.suit] ?? '?';
  const numStr = AC_NUMBER_NAMES[card.number] ?? String(card.number);
  const color = SUIT_COLOR[card.suit] ?? '#fff';
  const cost = getCost(card.number);
  const starCount = card.rank === 12 ? 4 : card.rank === 6 ? 3 : card.rank === 3 ? 2 : 1;
  const showImg = imgLoaded && !imgError;

  return (
    <div
      className={`ac-card ${RANK_CLASS[card.rank] ?? ''} ${selected ? 'is-selected' : ''} size-${size} cost-${cost}`}
      onClick={onClick}
      onContextMenu={(e) => { e.preventDefault(); onContextMenu?.(); }}
      draggable={!!onDragStart}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      data-index={dataIndex}
      style={{ borderColor: color }}
    >
      {showImg ? (
        <>
          <img
            src={getCardImageUrl(card)}
            alt={`${numStr}${suitSymbol}`}
            className="ac-card__image"
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgError(true)}
            draggable={false}
          />
          <div className="ac-card__rank-overlay">
            <span className="ac-card__cost">[{cost}]</span>
            <span className="ac-card__stars">{'★'.repeat(starCount)}</span>
          </div>
        </>
      ) : (
        <>
          <div className="ac-card__top">
            <span className="ac-card__cost">[{cost}]</span>
            <span className="ac-card__stars">{'★'.repeat(starCount)}</span>
          </div>
          <div className="ac-card__center">
            <div className="ac-card__number" style={{ color }}>{numStr}</div>
            <div className="ac-card__suit" style={{ color }}>{suitSymbol}</div>
          </div>
          <div className="ac-card__bottom">{AC_RANK_NAMES[card.rank]}</div>
        </>
      )}
    </div>
  );
}
