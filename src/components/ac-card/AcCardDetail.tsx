/**
 * ♟️ 自走棋扑克模式 — 卡牌详情弹出面板
 *
 * 右键卡牌时弹出，展示：
 * - 卡牌身份（花色 / 数值 / 星级 / 费用 / CD）
 * - 参与窗口（哪个窗口、牌型、倍率、是否关键牌 / 溢出）
 * - 战斗数值（基础值、倍率叠加过程、最终效果值）
 *
 * 点击面板外 / Esc 关闭。
 */
import { useEffect, useRef } from 'react';
import type { CardBattleDetail } from '../../utils/cardDetailCalculator.js';
import { AC_NUMBER_NAMES, AC_RANK_NAMES } from '../../types/card.js';
import { SoundManager } from '../../services/sound/SoundManager.js';
import './AcCardDetail.scss';

// ─── 常量 ────────────────────────────────────────────────

const SUIT_SYMBOL: Record<string, string> = {
  heart: '♥', diamond: '♦', spade: '♠', club: '♣',
};

const EFFECT_LABEL: Record<string, { icon: string; name: string }> = {
  heal: { icon: '💚', name: '治疗' },
  shield: { icon: '💠', name: '护盾' },
  attack: { icon: '⚔️', name: '攻击' },
  dot: { icon: '☠️', name: 'DoT' },
};

// ─── Props ────────────────────────────────────────────────

export interface AcCardDetailProps {
  detail: CardBattleDetail;
  /** 面板左上角屏幕坐标 */
  x: number;
  y: number;
  onClose: () => void;
}

// ─── 组件 ────────────────────────────────────────────────

export function AcCardDetail({ detail, x, y, onClose }: AcCardDetailProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  // 面板打开音效
  useEffect(() => {
    SoundManager.play('ui.panelOpen');
    return () => { SoundManager.play('ui.panelClose'); };
  }, []);

  // 点击面板外 / Esc 关闭
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    // 延迟绑定以避开触发右键的点击事件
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

  const { card, windows, centeredWindowIndex, stackedMultiplier, baseValue, effectValue, effectType, cd } = detail;
  const suitSymbol = SUIT_SYMBOL[card.suit] ?? '?';
  const numStr = AC_NUMBER_NAMES[card.number] ?? String(card.number);
  const starCount = card.rank >= 8 ? 4 : card.rank >= 4 ? 3 : card.rank >= 2 ? 2 : 1;
  const starStr = '★'.repeat(starCount);
  const effectInfo = EFFECT_LABEL[effectType] ?? { icon: '❓', name: effectType };

  // 面板定位：保持在视口内
  const panelLeft = Math.min(x, Math.max(10, window.innerWidth - 340));
  const panelTop = Math.min(y, Math.max(10, window.innerHeight - 360));

  return (
    <div
      className="ac-card-detail"
      ref={panelRef}
      style={{ left: panelLeft, top: panelTop }}
    >
      {/* ── 卡牌身份 + 最终数值 ─────────────────────── */}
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

      {/* ── 5 窗口牌型（横向一行，中心牌所属高亮） ── */}
      <div className="ac-card-detail__section">
        <div className="ac-card-detail__section-title">🃏 窗口牌型</div>
        <div className="ac-card-detail__windows">
          {[0, 1, 2, 3, 4].map(winIdx => {
            const w = windows.find(p => p.windowIndex === winIdx);
            if (!w) return null;
            const isCentered = winIdx === centeredWindowIndex;
            return (
              <div
                key={winIdx}
                className={`ac-card-detail__window ${isCentered ? 'is-centered' : ''}`}
              >
                <span className="ac-card-detail__window-type">{w.handTypeName}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── 战斗数值 ────────────────────────────────── */}
      <div className="ac-card-detail__section">
        <div className="ac-card-detail__section-title">📊 战斗数值</div>
        <div className="ac-card-detail__stats">
          {/* 核心公式：基础值 × 倍率 = 效果 */}
          <div className="ac-card-detail__formula">
            <span className="ac-card-detail__formula-base">{baseValue}</span>
            <span className="ac-card-detail__formula-op">×</span>
            <span className="ac-card-detail__formula-mult">{stackedMultiplier.toFixed(1)}</span>
            <span className="ac-card-detail__formula-op">=</span>
            <span className={`ac-card-detail__formula-result effect-${effectType}`}>
              {Math.round(effectValue)}
            </span>
          </div>
          {/* CD */}
          <div className="ac-card-detail__stats-meta">
            <span className="ac-card-detail__cd">CD {cd}s</span>
          </div>
        </div>
      </div>
    </div>
  );
}
