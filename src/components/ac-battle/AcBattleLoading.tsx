/**
 * ♟️ 自走棋扑克模式 — 战斗加载 / VS 画面
 *
 * 点击"开战"后显示，左右分栏展示玩家与对手阵容，
 * 中间带 VS 动画和"准备战斗"提示。
 */
import { useMemo } from 'react';
import type { HandCard } from '../../types/store.js';
import type { AcSnapshot } from '../../types/snapshot.js';
import { getMaxSlots } from '../../stores/useAutoChessStore.js';
import { centerPadSlots } from '../../utils/padSlots.js';
import { AcCardSlot } from '../ac-card/AcCardSlot.js';
import './AcBattleLoading.scss';

// ─── Props ─────────────────────────────────────

export interface AcBattleLoadingProps {
  playerName: string;
  playerCards: HandCard[];
  playerHp: number;
  opponent: AcSnapshot;
  opponentHp: number;
  maxHp?: number;
}

// ─── 组件 ─────────────────────────────────────

export function AcBattleLoading({
  playerName,
  playerCards,
  playerHp,
  opponent,
  opponentHp,
  maxHp = 20,
}: AcBattleLoadingProps) {
  const oppMaxSlots = getMaxSlots(opponent.day);
  const opponentCards = useMemo(() => centerPadSlots(opponent.handCards, oppMaxSlots), [opponent.handCards, oppMaxSlots]);
  const playerHpPct = Math.max(0, Math.min(100, (playerHp / maxHp) * 100));
  const oppHpPct = Math.max(0, Math.min(100, (opponentHp / maxHp) * 100));

  return (
    <div className="ac-battle-loading">
      {/* ── 玩家阵营 ────────────────────────────── */}
      <div className="ac-battle-loading__side">
        <div className="ac-battle-loading__hero">
          <span>🟢 {playerName}</span>
        </div>
        <div className="ac-battle-loading__hp-bar">
          <div
            className="ac-battle-loading__hp-fill"
            style={{ '--hp-pct': `${playerHpPct}%` } as React.CSSProperties}
          />
          <span className="ac-battle-loading__hp-text">❤️ {Math.round(playerHp)}/{maxHp}</span>
        </div>
        <div className="ac-battle-loading__grid">
          {playerCards.map((card, i) => (
            card ? (
              <AcCardSlot
                key={`p-${i}`}
                card={card}
                size="small"
              />
            ) : (
              <div key={`p-empty-${i}`} className="ac-battle-loading__empty" />
            )
          ))}
        </div>
      </div>

      {/* ── VS 分隔 ──────────────────────────────── */}
      <div className="ac-battle-loading__center">
        <div className="ac-battle-loading__vs">⚔️ VS</div>
        <div className="ac-battle-loading__subtitle">
          <span className="ac-battle-loading__dot">准</span>
          <span className="ac-battle-loading__dot">备</span>
          <span className="ac-battle-loading__dot">战</span>
          <span className="ac-battle-loading__dot">斗</span>
          <span className="ac-battle-loading__dot">.</span>
          <span className="ac-battle-loading__dot dot-delay-1">.</span>
          <span className="ac-battle-loading__dot dot-delay-2">.</span>
        </div>
      </div>

      {/* ── 对手阵营 ────────────────────────────── */}
      <div className="ac-battle-loading__side">
        <div className="ac-battle-loading__hero">
          <span>🔴 {opponent.heroName}</span>
          {opponent.isBot && <span className="ac-badge">Bot</span>}
        </div>
        <div className="ac-battle-loading__hp-bar">
          <div
            className="ac-battle-loading__hp-fill is-opponent"
            style={{ '--hp-pct': `${oppHpPct}%` } as React.CSSProperties}
          />
          <span className="ac-battle-loading__hp-text">❤️ {Math.round(opponentHp)}/{maxHp}</span>
        </div>
        <div className="ac-battle-loading__grid">
          {opponentCards.map((card, i) => (
            card ? (
              <AcCardSlot
                key={`o-${i}`}
                card={card}
                size="small"
              />
            ) : (
              <div key={`o-empty-${i}`} className="ac-battle-loading__empty" />
            )
          ))}
        </div>
      </div>
    </div>
  );
}
