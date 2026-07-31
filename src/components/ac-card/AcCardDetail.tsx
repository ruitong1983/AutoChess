/**
 * ♟️ 自走棋扑克模式 — 卡牌详情弹出面板（v2）
 *
 * 右键卡牌时弹出，展示：
 * - 卡牌身份（花色 / 数值 / 星级 / 费用 / CD）
 * - 流派贡献（该牌计入哪些流派、进度、激活层阶）
 * - 位置信息（孤注一掷 C位加成）
 * - 效果值断
 */
import { useEffect, useRef } from 'react';
import type { CardBattleDetail } from '../../utils/cardDetailCalculator.js';
import { AC_NUMBER_NAMES, AC_RANK_NAMES } from '../../types/card.js';
import { SoundManager } from '../../services/sound/SoundManager.js';
import './AcCardDetail.scss';

const SUIT_SYMBOL: Record<string, string> = {
  heart: '♥', diamond: '♦', spade: '♠', club: '♣',
};

const EFFECT_LABEL: Record<string, { icon: string; name: string }> = {
  heal: { icon: '💚', name: '治疗' },
  shield: { icon: '💠', name: '护盾' },
  attack: { icon: '⚔️', name: '攻击' },
  dot: { icon: '☠️', name: 'DoT' },
};

export interface AcCardDetailProps {
  detail: CardBattleDetail;
  x: number;
  y: number;
  onClose: () => void;
}

export function AcCardDetail({ detail, x, y, onClose }: AcCardDetailProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    SoundManager.play('ui.panelOpen');
    return () => { SoundManager.play('ui.panelClose'); };
  }, []);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const timer = setTimeout(() => {
      document.addEventListener('mousedown', handleClick);
      document.addEventListener('keydown', handleEscape);
    }, 0);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [onClose]);

  const { card, cardIndex, effectType, effectValue, effectBreakdown, cd, synergyContributions, positionInfo, heavyStrikeMultiplier } = detail;
  const suitSymbol = SUIT_SYMBOL[card.suit] ?? '?';
  const numStr = AC_NUMBER_NAMES[card.number] ?? String(card.number);
  const starCount = card.rank >= 8 ? 4 : card.rank >= 4 ? 3 : card.rank >= 2 ? 2 : 1;
  const starStr = '★'.repeat(starCount);
  const effectInfo = EFFECT_LABEL[effectType] ?? { icon: '❓', name: effectType };

  const panelLeft = Math.min(x, Math.max(10, window.innerWidth - 340));
  const panelTop = Math.min(y, Math.max(10, window.innerHeight - 500));

  return (
    <div
      className="ac-card-detail"
      ref={panelRef}
      style={{ left: panelLeft, top: panelTop }}
    >
      {/* 卡牌身份 + 效果值 + CD */}
      <div className="ac-card-detail__header">
        <div className="ac-card-detail__identity">
          <span className={`ac-card-detail__suit suit-${card.suit}`}>{suitSymbol}</span>
          <span className="ac-card-detail__number">{numStr}</span>
          <span className="ac-card-detail__rank">{AC_RANK_NAMES[card.rank]}</span>
          <span className="ac-card-detail__stars">{starStr}</span>
        </div>
        <div className="ac-card-detail__final">
          <span className={`ac-card-detail__effect-value effect-${effectType}`}>
            {effectInfo.icon} {Math.round(effectValue)} {effectInfo.name}
          </span>
          <span className="ac-card-detail__cd">CD {cd}s</span>
        </div>
      </div>

      {/* 流派贡献 */}
      <div className="ac-card-detail__section">
        <div className="ac-card-detail__section-title">🎯 流派贡献</div>
        {synergyContributions.length === 0 ? (
          <div className="ac-card-detail__empty">此牌未计入任何流派</div>
        ) : (
          <div className="ac-card-detail__synergies">
            {synergyContributions.map(s => (
              <div key={s.synergyId} className="ac-card-detail__synergy">
                <span className="ac-card-detail__synergy-header">
                  <span className="ac-card-detail__synergy-icon">{s.synergyIcon}</span>
                  <span className="ac-card-detail__synergy-name">{s.synergyName}</span>
                  <span className="ac-card-detail__synergy-tier">
                    第{s.activeTier}层{s.activeTier > 0 ? ' ✅' : ''}
                  </span>
                </span>
                <span className="ac-card-detail__synergy-progress">
                  {s.current}/{s.required} ⭐{s.totalStars}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 位置信息 */}
      {positionInfo && (
        <div className="ac-card-detail__section">
          <div className="ac-card-detail__section-title">📍 棋盘 [{cardIndex}]</div>
          <div className="ac-card-detail__position">
            {positionInfo.isAllInCenter && (
              <div className="ac-card-detail__position-item">
                🎯 孤注一掷 T{positionInfo.allInTier}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 效果值摘要 */}
      <div className="ac-card-detail__section">
        <div className="ac-card-detail__section-title">📊 效果摘要</div>
        <div className="ac-card-detail__summary">
          <span className="ac-card-detail__summary-text">{effectBreakdown}</span>
          <span className={`ac-card-detail__summary-result effect-${effectType}`}>
            = {effectInfo.icon} {Math.round(effectValue)}
          </span>
        </div>
        {heavyStrikeMultiplier !== undefined && (
          <div className="ac-card-detail__first-hit">
            💥 聚能重击 首击 ×{heavyStrikeMultiplier}
          </div>
        )}
      </div>
    </div>
  );
}
