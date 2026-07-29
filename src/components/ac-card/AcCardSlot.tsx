/**
 * 自走棋扑克模式 — 卡牌渲染组件（PC 版）
 *
 * 支持：PNG 图片渲染（回退文本）、hover 放大、选中态、星级光泽、
 * 拖拽、右键详情、窗口高亮。
 */
import { useState, useCallback, useRef, useEffect } from 'react';
import type { AcCard } from '../../types/card.js';
import { AcRank, AC_NUMBER_NAMES, AC_RANK_NAMES } from '../../types/card.js';
import { SoundManager } from '../../services/sound/SoundManager.js';
import { getPixelCardUrl, getHdCardUrl } from '../../services/asset-preloader.js';
import { rankParticleSystem } from '../../services/rank-particle-system.js';
import './AcCardSlot.scss';

// ─── 图片映射 ────────────────────────────────────────

/** 数值 → 文件名中的数字字符串 */
function numToStr(n: number): string {
  const map: Record<number, string> = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
  return map[n] ?? String(n);
}

/** 花色枚举值 → 复数形式文件名片段 */
function suitToPlural(suit: string): string {
  const map: Record<string, string> = {
    heart: 'hearts', diamond: 'diamonds', spade: 'spades', club: 'clubs',
  };
  return map[suit] ?? suit;
}

/**
 * 卡牌图片 URL 状态机：pixel_ranked → pixel → hd → 文本
 *
 * 回退链：
 *   1. 像素卡 + 星级边框（首选）
 *   2. 像素卡 + 无边框（星级边框加载失败时降级）
 *   3. HD 卡 + 无边框（像素卡不可用时降级）
 *   4. 文本渲染（全部失败）
 */
function useCardImageUrl(card: AcCard): {
  cardImageUrl: string | null;
  onImageError: () => void;
  exhausted: boolean;
} {
  const [fallbackLevel, setFallbackLevel] = useState(0);
  // 0 = pixel_ranked, 1 = pixel, 2 = hd
  const numStr = numToStr(card.number);
  const suitStr = suitToPlural(card.suit);

  let cardImageUrl: string | null = null;
  switch (fallbackLevel) {
    case 0:
      cardImageUrl = getPixelCardUrl(numStr, suitStr, card.rank);
      break;
    case 1:
      cardImageUrl = getPixelCardUrl(numStr, suitStr);
      break;
    case 2:
      cardImageUrl = getHdCardUrl(numStr, suitStr);
      break;
  }

  const onImageError = useCallback(() => {
    setFallbackLevel(prev => (prev < 2 ? prev + 1 : prev));
  }, []);

  return { cardImageUrl, onImageError, exhausted: fallbackLevel >= 2 };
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
  [AcRank.IRON]: 'glow-iron ac-card--rank-iron',
  [AcRank.SILVER]: 'glow-silver ac-card--rank-silver',
  [AcRank.GOLD]: 'glow-gold ac-card--rank-gold',
  [AcRank.RAINBOW]: 'glow-rainbow ac-card--rank-rainbow',
};


// ─── Props ────────────────────────────────────────────

export interface AcCardSlotProps {
  card: AcCard;
  onClick?: () => void;
  /** 右键点击（打开卡牌详情） */
  onRightClick?: () => void;
  /** 鼠标悬停进入 */
  onHover?: () => void;
  /** 鼠标悬停离开 */
  onHoverLeave?: () => void;
  onDragStart?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  selected?: boolean;
  size?: 'normal' | 'small' | 'large';
  dataIndex?: number;
  /** 窗口高亮态：该牌在悬停所激活的窗口中 */
  isHighlighted?: boolean;
  /** 窗口暗淡态：该牌不在当前悬停所激活的窗口中 */
  isDimmed?: boolean;
  /** 出售中动画态 */
  selling?: boolean;
  /** 着陆动画态（放上棋盘） */
  landing?: boolean;
  /** 融合材料动画态 */
  fusionMaterial?: boolean;
  /** 融合结果动画态 */
  fusionResult?: boolean;
}

// ─── 组件 ────────────────────────────────────────────

export function AcCardSlot({
  card, onClick, onRightClick, onHover, onHoverLeave,
  onDragStart, onDragOver, onDrop,
  selected, size = 'normal', dataIndex,
  isHighlighted, isDimmed,
  selling, landing, fusionMaterial, fusionResult,
}: AcCardSlotProps) {
  const [imgLoaded, setImgLoaded] = useState(true);
  const { cardImageUrl, onImageError, exhausted } = useCardImageUrl(card);

  const suitSymbol = SUIT_SYMBOL[card.suit] ?? '?';
  const numStr = AC_NUMBER_NAMES[card.number] ?? String(card.number);
  const color = SUIT_COLOR[card.suit] ?? '#fff';
  const starCount = card.rank >= 8 ? 4 : card.rank >= 4 ? 3 : card.rank >= 2 ? 2 : 1;
  const isRainbow = card.rank >= AcRank.RAINBOW;
  const showImg = imgLoaded && !exhausted;
  const cardRef = useRef<HTMLDivElement>(null);

  // ── 星级粒子效果 ─────────────────────────────────────
  useEffect(() => {
    const el = cardRef.current;
    if (!el || !card) return;

    rankParticleSystem.createParticles(el, card.rank);
    return () => { rankParticleSystem.destroyParticles(el); };
  }, [card.rank]);

  // ── 图片加载失败 → 按状态机降级（ranked→unranked→HD→文本）──
  const handleImgLoad = useCallback(() => setImgLoaded(true), []);
  const handleImgError = useCallback(() => {
    onImageError();
  }, [onImageError]);

  // ── 右键处理 ─────────────────────────────────────────
  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onRightClick?.();
  }, [onRightClick]);

  // ── 悬停处理 ─────────────────────────────────────────
  const handleMouseEnter = useCallback(() => {
    onHover?.();
    SoundManager.play('card.hover');
  }, [onHover]);

  const handleMouseLeave = useCallback(() => {
    onHoverLeave?.();
  }, [onHoverLeave]);

  // ── 合成 className ───────────────────────────────────
  const classParts = [
    'ac-card',
    RANK_CLASS[card.rank] ?? '',
    selected ? 'is-selected' : '',
    isHighlighted ? 'is-window-highlight' : '',
    isDimmed ? 'is-window-dim' : '',
    selling ? 'is-selling' : '',
    landing ? 'is-landing' : '',
    fusionMaterial ? 'is-fusion-material' : '',
    fusionResult ? 'is-fusion-result' : '',
    `size-${size}`,
    cardImageUrl?.includes('cards_extracted') ? 'is-pixel' : '',
  ];
  const className = classParts.filter(Boolean).join(' ');

  return (
    <div
      ref={cardRef}
      className={className}
      onClick={onClick}
      onContextMenu={handleContextMenu}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      draggable={!!onDragStart}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      data-index={dataIndex}
    >
      {showImg && cardImageUrl ? (
        <>
          <img
            src={cardImageUrl}
            alt={`${numStr}${suitSymbol}`}
            className="ac-card__image"
            onLoad={handleImgLoad}
            onError={handleImgError}
            draggable={false}
          />
          <div className={`ac-card__rank-badge rank-${card.rank}`}>
            <span className={`ac-card__rank-badge-stars${isRainbow ? ' is-rainbow' : ''}`}>{'★'.repeat(starCount)}</span>
            <span className={`ac-card__rank-badge-label${isRainbow ? ' is-rainbow' : ''}`}>{AC_RANK_NAMES[card.rank]}</span>
          </div>
        </>
      ) : (
        <>
          <div className={`ac-card__rank-badge rank-${card.rank}`}>
            <span className={`ac-card__rank-badge-stars${isRainbow ? ' is-rainbow' : ''}`}>{'★'.repeat(starCount)}</span>
            <span className={`ac-card__rank-badge-label${isRainbow ? ' is-rainbow' : ''}`}>{AC_RANK_NAMES[card.rank]}</span>
          </div>
          <div className="ac-card__center">
            <div className="ac-card__number" style={{ color }}>{numStr}</div>
            <div className="ac-card__suit" style={{ color }}>{suitSymbol}</div>
          </div>
        </>
      )}
      {/* 镜面光效果 — 卡牌牌面斜向高光反射 */}
      <div className={`ac-card__shine shine-${card.rank}`} />
    </div>
  );
}
