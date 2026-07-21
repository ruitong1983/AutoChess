/**
 * ♟️ 自走棋扑克模式 — 战斗卡牌（大巴扎风格 CD 边条）
 *
 * 右侧垂直边条自下而上填充表示 CD 进度。
 * 触发时卡牌闪烁 + 弹跳。
 *
 * data-card-id 和 ref 转发供 projectile 系统（Task 3）定位目标。
 */
import React, { forwardRef, useMemo } from 'react';
import type { AcCard } from '../../types/card.js';
import { AcEffectType, getEffectType } from '../../types/card.js';
import './AcBattleCard.scss';

// ─── 效果 → 边条颜色 ─────────────────────────

const EFFECT_CD_COLORS: Record<AcEffectType, string> = {
  [AcEffectType.HEAL]: '#4caf50',
  [AcEffectType.SHIELD]: '#42a5f5',
  [AcEffectType.ATTACK]: '#ef5350',
  [AcEffectType.DOT]: '#ab47bc',
};

// ─── Props ─────────────────────────────────────

export interface AcBattleCardProps {
  card: AcCard | null;
  /** CD 进度 0.0 ~ 1.0 */
  cdProgress: number;
  /** 是否刚触发 */
  justTriggered: boolean;
}

// ─── 工具 ─────────────────────────────────────

function getCardImageUrl(card: AcCard): string {
  const numMap: Record<number, string> = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
  const numStr = numMap[card.number] ?? String(card.number);
  const suitMap: Record<string, string> = { heart: 'hearts', diamond: 'diamonds', spade: 'spades', club: 'clubs' };
  return `/assets/images/cards/${numStr}_${suitMap[card.suit]}.png`;
}

function getEffectColor(card: AcCard): string {
  return EFFECT_CD_COLORS[getEffectType(card.suit)] ?? '#888';
}

// ─── 组件 ─────────────────────────────────────

export const AcBattleCard = forwardRef<HTMLDivElement, AcBattleCardProps>(
  function AcBattleCard({ card, cdProgress, justTriggered }, ref) {
    const clampedProgress = useMemo(() => Math.max(0, Math.min(1, cdProgress)), [cdProgress]);
    const isCharged = clampedProgress >= 0.95;

    if (!card) {
      return <div className="ac-battle-card is-empty" />;
    }

    return (
      <div
        ref={ref}
        className={`ac-battle-card ${justTriggered ? 'is-triggering' : ''}`}
        data-card-id={card.id}
      >
        {/* 卡牌图片区 */}
        <div className="ac-battle-card__image">
          <img
            src={getCardImageUrl(card)}
            alt={`${card.suit} ${card.number}`}
            draggable={false}
          />
        </div>

        {/* CD 右侧边条 */}
        <div className={`ac-battle-card__cd-bar ${isCharged ? 'is-charged' : ''}`}>
          <div
            className="ac-battle-card__cd-fill"
            style={{
              '--cd-progress': clampedProgress,
              '--cd-color': getEffectColor(card),
            } as React.CSSProperties}
          />
        </div>
      </div>
    );
  }
);
