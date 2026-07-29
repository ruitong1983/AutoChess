/**
 * 自走棋扑克模式 — 战场对垒面板
 *
 * 对手手牌在上方，玩家手牌在下方，中间高度对称分割。
 * 适合 battle / result 阶段展示。
 *
 * 🆕 卡背翻转动画：每张卡牌独立 3D 翻转，入场时逐步错落从卡背→正面。
 */
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { AcSnapshot } from '../../types/snapshot.js';
import type { HandCard } from '../../types/store.js';
import type { HeroId } from '../../types/card.js';
import type { AcCard } from '../../types/card.js';
import { HERO_AVATAR_URLS } from '../../config/heroes.js';
import { getMaxSlots } from '../../stores/useAutoChessStore.js';
import { centerPadSlots } from '../../utils/padSlots.js';
import { AcCardSlot } from '../ac-card/AcCardSlot.js';
import type { CardCombatRecord } from '../ac-battle/AcBattleSettlement.js';
import './AcBattleField.scss';

export interface AcBattleFieldProps {
  opponent: AcSnapshot;
  playerCards: HandCard[];
  selectedIdx: number | null;
  onCardClick: (idx: number) => void;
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
  /** 玩家名称（默认"玩家"） */
  playerName?: string;
  /** 玩家所选英雄 ID（用于显示猫脸头像） */
  playerHeroId?: HeroId;
  /** 🆕 卡背模式：显示对战数据明细 */
  showCardBacks?: boolean;
  /** 🆕 玩家方逐卡统计 */
  playerCardStats?: CardCombatRecord[];
  /** 🆕 对手方逐卡统计 */
  opponentCardStats?: CardCombatRecord[];
}

// ─── 子组件：单卡 3D 翻转（入场错落 + toggle 切换）──────

interface FlippableCardSlotProps {
  card: AcCard | null;
  stats: CardCombatRecord | undefined;
  cardIndex: number;
  showCardBacks: boolean;
}

/**
 * 🃏 单卡 3D 翻转容器
 *
 * 入场时每张卡牌独立延时翻转（卡背 → 正面），
 * 之后 `showCardBacks` 切换时平滑翻转到对应面。
 * 错落延时由 cardIndex 控制，形成瀑布式效果。
 */
function FlippableCardSlot({ card, stats, cardIndex, showCardBacks }: FlippableCardSlotProps) {
  const [hasFlipped, setHasFlipped] = useState(false);

  // 入场翻转：每张卡独立延时，从卡背翻到正面
  useEffect(() => {
    const delay = 200 + cardIndex * 80; // 瀑布错帧：每卡 80ms 间隔
    const timer = setTimeout(() => setHasFlipped(true), delay);
    return () => clearTimeout(timer);
  }, [cardIndex]);

  if (!card) return <div className="ac-battlefield__empty" />;

  // show back 当：还没有翻转（入场阶段）或 用户切到了卡背模式
  const actuallyShowBack = !hasFlipped || showCardBacks;

  return (
    <div className={`ac-battlefield__flip-card ${actuallyShowBack ? 'show-back' : ''}`}>
      <div className="ac-battlefield__flip-inner">
        <div className="ac-battlefield__flip-front">
          <AcCardSlot card={card} size="normal" />
        </div>
        <div className="ac-battlefield__flip-back">
          <CardBackWithStats stats={stats} />
        </div>
      </div>
    </div>
  );
}

// ─── 子组件：卡背 + 对战数据明细 ────────────────

function CardBackWithStats({
  stats,
}: {
  stats: CardCombatRecord | undefined;
}) {
  const hasStats = stats && stats.total > 0;

  return (
    <div className="ac-battlefield__card-back">
      {hasStats ? (
        <div className="ac-battlefield__card-stats">
          <div className="ac-battlefield__card-stars">{stats!.starStr}</div>
          <div className="ac-battlefield__card-stats-header">
            <span style={{ color: stats!.suitColor }}>{stats!.displayName}</span>
          </div>
          <div className="ac-battlefield__card-stats-grid">
            {stats!.damageDealt > 0 && (
              <span className="ac-battlefield__card-stat is-damage">
                ⚔️ {stats!.damageDealt}
              </span>
            )}
            {stats!.healingDone > 0 && (
              <span className="ac-battlefield__card-stat is-heal">
                ❤️ {stats!.healingDone}
              </span>
            )}
            {stats!.shieldApplied > 0 && (
              <span className="ac-battlefield__card-stat is-shield">
                🛡️ {stats!.shieldApplied}
              </span>
            )}
            {stats!.dotDamage > 0 && (
              <span className="ac-battlefield__card-stat is-dot">
                💀 {stats!.dotDamage}
              </span>
            )}
          </div>
          <div className="ac-battlefield__card-triggers">X{stats!.triggers}</div>
        </div>
      ) : (
        <div className="ac-battlefield__card-stats ac-battlefield__card-stats--empty">
          <span>—</span>
        </div>
      )}
    </div>
  );
}

export function AcBattleField({
  opponent,
  playerCards,
  children,
  playerHp,
  opponentHp,
  maxHp: maxHpProp,
  playerName = '玩家',
  playerHeroId,
  showCardBacks = false,
  playerCardStats = [],
  opponentCardStats = [],
}: AcBattleFieldProps) {
  const oppMaxSlots = getMaxSlots(opponent.day);
  const opponentCards = centerPadSlots(opponent.handCards, oppMaxSlots);
  const maxHp = maxHpProp ?? 20;
  const oppPct = opponentHp != null ? Math.max(0, Math.min(100, (opponentHp / maxHp) * 100)) : 100;
  const playerPct = playerHp != null ? Math.max(0, Math.min(100, (playerHp / maxHp) * 100)) : 100;

  return (
    <div className="ac-battlefield">
      {/* ── 对手区域 ────────────────────────────── */}
      <div className="ac-battlefield__side ac-battlefield__side--opponent">
        <div className="ac-battlefield__side-header">
          {opponent.heroId && HERO_AVATAR_URLS[opponent.heroId] ? (
            <img className="ac-battlefield__hero-icon" src={HERO_AVATAR_URLS[opponent.heroId]} alt={opponent.heroName} draggable={false} onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }} />
          ) : <span>🔴</span>}
          <span className="ac-battlefield__hero-name">{opponent.heroName}</span>
          {opponent.isBot && <span className="ac-badge">Bot</span>}
        </div>
        {opponentHp != null && (
          <div className="ac-battlefield__hp-bar">
            <div
              className="ac-battlefield__hp-fill"
              style={{ '--hp-pct': `${oppPct}%` } as React.CSSProperties}
            />
            <span className="ac-battlefield__hp-text">❤️ {Math.round(opponentHp)}/{maxHp}</span>
          </div>
        )}
        <div className="ac-battlefield__cards">
          {opponentCards.map((card, i) =>
            card !== null ? (
              <FlippableCardSlot
                key={`opp-${i}`}
                card={card}
                stats={opponentCardStats.find(s => s.cardId === card.id)}
                cardIndex={i}
                showCardBacks={showCardBacks}
              />
            ) : (
              <div key={`opp-empty-${i}`} className="ac-battlefield__empty" />
            )
          )}
        </div>
      </div>

      {/* ── VS 分隔区 ────────────────────────────── */}
      <div className="ac-battlefield__divider">
        <span className="ac-battlefield__vs">⚔️ VS</span>
      </div>

      {/* ── 玩家区域（镜像对撑 — 顺序与对手颠倒）─────────── */}
      <div className="ac-battlefield__side ac-battlefield__side--player">
        <div className="ac-battlefield__cards">
          {playerCards.map((card, i) =>
            card !== null ? (
              <FlippableCardSlot
                key={`player-${i}`}
                card={card}
                stats={playerCardStats.find(s => s.cardId === card.id)}
                cardIndex={i + oppMaxSlots} // 玩家卡牌错帧紧随对手
                showCardBacks={showCardBacks}
              />
            ) : (
              <div key={`player-empty-${i}`} className="ac-battlefield__empty" />
            )
          )}
        </div>
        {playerHp != null && (
          <div className="ac-battlefield__hp-bar">
            <div
              className="ac-battlefield__hp-fill"
              style={{ '--hp-pct': `${playerPct}%` } as React.CSSProperties}
            />
            <span className="ac-battlefield__hp-text">❤️ {Math.round(playerHp)}/{maxHp}</span>
          </div>
        )}
        <div className="ac-battlefield__side-header">
          {playerHeroId && HERO_AVATAR_URLS[playerHeroId] ? (
            <img className="ac-battlefield__hero-icon" src={HERO_AVATAR_URLS[playerHeroId]} alt={playerName} draggable={false} onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }} />
          ) : <span>🟢</span>}
          <span className="ac-battlefield__hero-name">{playerName}</span>
        </div>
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
