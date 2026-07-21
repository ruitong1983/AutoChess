/**
 * 自走棋扑克模式 — 战场对垒面板
 *
 * 对手手牌在上方，玩家手牌在下方，中间高度对称分割。
 * 适合 battle / result 阶段展示。
 */
import type { ReactNode } from 'react';
import type { AcCard } from '../../types/card.js';
import type { AcSnapshot } from '../../types/snapshot.js';
import type { HandCard } from '../../types/store.js';
import { AcCardSlot } from '../ac-card/AcCardSlot.js';
import { AcHandBoard } from '../ac-board/AcHandBoard.js';
import './AcBattleField.scss';

export interface AcBattleFieldProps {
  opponent: AcSnapshot;
  playerCards: HandCard[];
  selectedIdx: number | null;
  onCardClick: (idx: number) => void;
  onCardContextMenu?: (idx: number) => void;
  onCardDragStart?: (idx: number, e: React.DragEvent) => void;
  onCardDragOver?: (e: React.DragEvent) => void;
  onCardDrop?: (targetIdx: number, e: React.DragEvent) => void;
  onShopDrop?: (shopIdx: number, position: number) => void;
  onWarehouseDrop?: (whIdx: number, position: number) => void;
  /** 在 VS 分隔区与底部插入的额外内容（匹配/开战/结果按钮等） */
  children?: ReactNode;
  /** 双方 HP 展示（进度条用） */
  playerHp?: number;
  opponentHp?: number;
  maxHp?: number;
}

/**
 * 将 AcCard[] 补齐为固定 9 槽 (AcCard | null)[]
 * 不满 9 张时右侧留空
 */
function padHand(cards: AcCard[]): (AcCard | null)[] {
  const result: (AcCard | null)[] = [];
  for (let i = 0; i < 9; i++) {
    result.push(cards[i] ?? null);
  }
  return result;
}

export function AcBattleField({
  opponent,
  playerCards,
  selectedIdx,
  onCardClick,
  onCardContextMenu,
  onCardDragStart,
  onCardDragOver,
  onCardDrop,
  onShopDrop,
  onWarehouseDrop,
  children,
  playerHp,
  opponentHp,
  maxHp: maxHpProp,
}: AcBattleFieldProps) {
  const opponentCards = padHand(opponent.handCards);
  const maxHp = maxHpProp ?? 20;
  const oppPct = opponentHp != null ? Math.max(0, Math.min(100, (opponentHp / maxHp) * 100)) : 100;
  const playerPct = playerHp != null ? Math.max(0, Math.min(100, (playerHp / maxHp) * 100)) : 100;

  return (
    <div className="ac-battlefield">
      {/* ── 对手区域 ────────────────────────────── */}
      <div className="ac-battlefield__side ac-battlefield__side--opponent">
        <div className="ac-battlefield__side-header">
          <span className="ac-battlefield__hero-name">🔴 {opponent.heroName}</span>
          {opponent.isBot && <span className="ac-badge">Bot</span>}
        </div>
        {opponentHp != null && (
          <div className="ac-battlefield__hp-bar">
            <div
              className="ac-battlefield__hp-fill"
              style={{ '--hp-pct': `${oppPct}%` } as React.CSSProperties}
            />
            <span className="ac-battlefield__hp-text">❤️ {opponentHp}/{maxHp}</span>
          </div>
        )}
        <div className="ac-battlefield__cards">
          {opponentCards.map((card, i) =>
            card !== null ? (
              <AcCardSlot
                key={`opponent-${i}`}
                card={card}
                size="normal"
              />
            ) : (
              <div key={`opponent-empty-${i}`} className="ac-battlefield__empty" />
            )
          )}
        </div>
      </div>

      {/* ── VS 分隔区 ────────────────────────────── */}
      <div className="ac-battlefield__divider">
        <span className="ac-battlefield__vs">⚔️ VS</span>
      </div>

      {/* ── 玩家区域 ────────────────────────────── */}
      <div className="ac-battlefield__side ac-battlefield__side--player">
        <AcHandBoard
          cards={playerCards}
          selectedIdx={selectedIdx}
          onCardClick={onCardClick}
          onCardContextMenu={onCardContextMenu}
          onCardDragStart={onCardDragStart}
          onCardDragOver={onCardDragOver}
          onCardDrop={onCardDrop}
          onShopDrop={onShopDrop}
          onWarehouseDrop={onWarehouseDrop}
        />
        {playerHp != null && (
          <div className="ac-battlefield__hp-bar">
            <div
              className="ac-battlefield__hp-fill"
              style={{ '--hp-pct': `${playerPct}%` } as React.CSSProperties}
            />
            <span className="ac-battlefield__hp-text">❤️ {playerHp}/{maxHp}</span>
          </div>
        )}
      </div>

      {/* ── 底部操作区 ──────────────────────────── */}
      {children && (
        <div className="ac-battlefield__actions">
          {children}
        </div>
      )}
    </div>
  );
}
