/**
 * ♟️ 自走棋扑克模式 — 战斗结算画面
 *
 * 战斗回放结束后显示，包含胜负公告、战斗统计、每张卡牌表现分析。
 * 替代旧的 AcBattleResult。
 *
 * 🆕 P0 增强：逐卡战斗统计面板（collapsible），让玩家清晰看到每张牌的贡献。
 */
import { useMemo, useEffect, useState, useCallback } from 'react';
import gsap from 'gsap';
import type { BattleEvent } from '../../types/golem.js';
import { AcEffectType } from '../../types/card.js';
import type { AcCard, AcRank } from '../../types/card.js';
import { AC_NUMBER_NAMES } from '../../types/card.js';
import type { HandCard } from '../../types/store.js';
import './AcBattleSettlement.scss';

// ─── Props ─────────────────────────────────────

export interface AcBattleSettlementProps {
  winner: 'player' | 'opponent';
  events: BattleEvent[];
  totalTime: number;
  playerCards: HandCard[];
  /** 对手阵容（用于显示对手方卡牌统计） */
  opponentCards?: AcCard[];
  day: number;
  totalWins: number;
  isVictory: boolean;
  /** ELO 变动（选填，用于结算面板展示） */
  eloChange?: {
    oldElo: number;
    newElo: number;
    change: number;
    tier: string;
    level: number;
  } | null;
  onNextDay: () => void;
  onRestart?: () => void;
}

// ─── 常量 ──────────────────────────────────────

const SUIT_SYMBOL: Record<string, string> = {
  heart: '♥', diamond: '♦', spade: '♠', club: '♣',
};

/** 花色 → CSS 颜色变量 */
const SUIT_COLOR_VAR: Record<string, string> = {
  heart: 'var(--color-heart)',
  diamond: 'var(--color-diamond)',
  spade: 'var(--color-spade)',
  club: 'var(--color-club)',
};


function getStarString(rank: AcRank): string {
  const count = rank >= 8 ? 4 : rank >= 4 ? 3 : rank >= 2 ? 2 : 1;
  return '★'.repeat(count);
}

// ─── 逐卡统计类型 ──────────────────────────────

interface CardCombatRecord {
  cardId: string;
  displayName: string;
  rank: AcRank;
  starStr: string;
  suitColor: string;
  triggers: number;
  damageDealt: number;
  healingDone: number;
  shieldApplied: number;
  dotDamage: number;
  total: number;
}

// ─── 统计计算 ──────────────────────────────────

interface BattleStats {
  playerTriggers: number;
  opponentTriggers: number;
  playerDamage: number;
  opponentDamage: number;
  playerHealing: number;
  playerShield: number;
}

function computeStats(events: BattleEvent[]): BattleStats {
  let playerTriggers = 0;
  let opponentTriggers = 0;
  let playerDamage = 0;
  let opponentDamage = 0;
  let playerHealing = 0;
  let playerShield = 0;

  for (const ev of events) {
    if (ev.effectType === AcEffectType.FATIGUE || ev.effectType === AcEffectType.DOT_TICK) continue;
    if (ev.source === 'player') {
      playerTriggers++;
      if (ev.effectType === AcEffectType.ATTACK) playerDamage += ev.effectValue;
      else if (ev.effectType === AcEffectType.HEAL) playerHealing += ev.effectValue;
      else if (ev.effectType === AcEffectType.SHIELD) playerShield += ev.effectValue;
    } else {
      opponentTriggers++;
      if (ev.effectType === AcEffectType.ATTACK) opponentDamage += ev.effectValue;
    }
  }

  return { playerTriggers, opponentTriggers, playerDamage, opponentDamage, playerHealing, playerShield };
}

/** 从事件列表中提取单卡贡献统计 */
function computePerCardStats(
  events: BattleEvent[],
  cards: AcCard[],
  side: 'player' | 'opponent',
): CardCombatRecord[] {
  if (cards.length === 0) return [];

  const cardMap = new Map<string, AcCard>();
  for (const card of cards) {
    cardMap.set(card.id, card);
  }

  // 累加各卡牌的贡献
  const statsMap = new Map<string, {
    triggers: number; damageDealt: number; healingDone: number; shieldApplied: number; dotDamage: number;
  }>();

  for (const ev of events) {
    if (ev.source !== side || ev.effectType === AcEffectType.FATIGUE) continue;
    if (!cardMap.has(ev.cardId)) continue;

    if (!statsMap.has(ev.cardId)) {
      statsMap.set(ev.cardId, { triggers: 0, damageDealt: 0, healingDone: 0, shieldApplied: 0, dotDamage: 0 });
    }
    const s = statsMap.get(ev.cardId)!;

    // DoT 跳伤不计 trigger，但累加实际伤害
    if (ev.effectType === AcEffectType.DOT_TICK) {
      s.dotDamage += ev.effectValue;
      continue;
    }

    s.triggers++;

    switch (ev.effectType) {
      case AcEffectType.ATTACK: s.damageDealt += ev.effectValue; break;
      case AcEffectType.HEAL:   s.healingDone += ev.effectValue; break;
      case AcEffectType.SHIELD: s.shieldApplied += ev.effectValue; break;
      // DOT 触发事件本身不造成伤害（仅挂叠层），实际伤害由 DOT_TICK 记录
      case AcEffectType.DOT:    break;
    }
  }

  // 组装记录并按总贡献排序
  const records: CardCombatRecord[] = [];
  for (const [cardId, stats] of statsMap) {
    const card = cardMap.get(cardId)!;
    records.push({
      cardId,
      displayName: `${AC_NUMBER_NAMES[card.number]}${SUIT_SYMBOL[card.suit]}`,
      rank: card.rank,
      starStr: getStarString(card.rank),
      suitColor: SUIT_COLOR_VAR[card.suit] ?? '#888',
      ...stats,
      total: stats.damageDealt + stats.healingDone + stats.shieldApplied + stats.dotDamage,
    });
  }

  records.sort((a, b) => b.total - a.total);
  return records;
}

// ─── 子组件：单行卡牌统计条 ───────────────────

function CardStatRow({ record, delay }: { record: CardCombatRecord; delay: number }) {
  const rowRef = useCallback((el: HTMLDivElement | null) => {
    if (el) {
      gsap.fromTo(el,
        { opacity: 0, x: -16 },
        { opacity: 1, x: 0, duration: 0.3, delay: delay * 0.06, ease: 'power2.out' }
      );
    }
  }, [delay]);

  return (
    <div className="ac-settlement__card-row" ref={rowRef} style={{ '--suit-color': record.suitColor } as React.CSSProperties}>
      <span className="ac-settlement__card-name">
        <span className="ac-settlement__card-suit" style={{ color: record.suitColor }}>
          {record.displayName}
        </span>
        <span className="ac-settlement__card-stars">{record.starStr}</span>
        <span className="ac-settlement__card-triggers">{record.triggers}次</span>
      </span>
      <span className="ac-settlement__card-stat is-damage">
        {record.damageDealt > 0 ? record.damageDealt : '-'}
      </span>
      <span className="ac-settlement__card-stat is-heal">
        {record.healingDone > 0 ? record.healingDone : '-'}
      </span>
      <span className="ac-settlement__card-stat is-shield">
        {record.shieldApplied > 0 ? record.shieldApplied : '-'}
      </span>
      <span className="ac-settlement__card-stat is-dot">
        {record.dotDamage > 0 ? record.dotDamage : '-'}
      </span>
      <span className="ac-settlement__card-total">{record.total}</span>
    </div>
  );
}

// ─── 主组件 ─────────────────────────────────────

export function AcBattleSettlement({
  winner,
  events,
  totalTime,
  playerCards,
  opponentCards,
  day,
  totalWins,
  isVictory,
  eloChange,
  onNextDay,
  onRestart,
}: AcBattleSettlementProps) {
  const isWin = winner === 'player';
  const rawStats = useMemo(() => computeStats(events), [events]);

  // ─── 展开/收起逐卡统计 ────────
  const [showDetails, setShowDetails] = useState(true);

  // ─── 逐卡统计 ─────────────────
  const playerNonEmpty = useMemo(() => playerCards.filter((c): c is AcCard => c !== null), [playerCards]);
  const playerRecords = useMemo(() => computePerCardStats(events, playerNonEmpty, 'player'), [events, playerNonEmpty]);
  const oppNonEmpty = useMemo(() => opponentCards ? opponentCards.filter((c): c is AcCard => c !== null) : [], [opponentCards]);
  const oppRecords = useMemo(
    () => computePerCardStats(events, oppNonEmpty, 'opponent'),
    [events, oppNonEmpty],
  );

  // ─── GSAP 数字滚动 ────────────
  const [displayStats, setDisplayStats] = useState({
    playerTriggers: 0, opponentTriggers: 0,
    playerDamage: 0, opponentDamage: 0,
    playerHealing: 0, playerShield: 0,
  });

  useEffect(() => {
    const obj = {
      pt: 0, ot: 0, pd: 0, od: 0, ph: 0, ps: 0,
    };
    const ctx = gsap.context(() => {
      gsap.to(obj, {
        pt: rawStats.playerTriggers,
        ot: rawStats.opponentTriggers,
        pd: rawStats.playerDamage,
        od: rawStats.opponentDamage,
        ph: rawStats.playerHealing,
        ps: rawStats.playerShield,
        duration: 0.8,
        ease: 'power2.out',
        delay: 0.15,
        onUpdate: () => {
          setDisplayStats({
            playerTriggers: Math.round(obj.pt),
            opponentTriggers: Math.round(obj.ot),
            playerDamage: Math.round(obj.pd),
            opponentDamage: Math.round(obj.od),
            playerHealing: Math.round(obj.ph),
            playerShield: Math.round(obj.ps),
          });
        },
      });
    });
    return () => {
      ctx.revert();
    };
  }, [rawStats]);

  const hasDetailData = playerRecords.length > 0 || oppRecords.length > 0;

  return (
    <div className={`ac-battle-settlement ${isWin ? 'is-win' : 'is-lose'}`}>
      {/* ── 胜负公告 ────────────────────────────── */}
      <div className="ac-battle-settlement__header">
        <div className="ac-battle-settlement__result">
          {isWin ? '🎉 胜利！' : '💀 败北'}
        </div>
        <div className="ac-battle-settlement__time">
          战斗时长: {totalTime.toFixed(1)}s
        </div>

        {/* ── ELO 变动 ────────────────────────────── */}
        {eloChange && (
          <div className={`ac-settlement__elo ${eloChange.change >= 0 ? 'is-up' : 'is-down'}`}>
            <span className="ac-settlement__elo-label">
              {eloChange.change >= 0 ? '▲' : '▼'}
            </span>
            <span className="ac-settlement__elo-value">
              {eloChange.change >= 0 ? '+' : ''}{eloChange.change}
            </span>
            <span className="ac-settlement__elo-detail">
              {eloChange.oldElo} → {eloChange.newElo}
            </span>
          </div>
        )}
      </div>

      {/* ── 战斗统计概览 ────────────────────────── */}
      <div className="ac-battle-settlement__stats">
        <div className="ac-battle-settlement__stat-row">
          <span className="ac-battle-settlement__stat-label">我方触发</span>
          <span className="ac-battle-settlement__stat-value">{displayStats.playerTriggers} 次</span>
        </div>
        <div className="ac-battle-settlement__stat-row">
          <span className="ac-battle-settlement__stat-label">敌方触发</span>
          <span className="ac-battle-settlement__stat-value">{displayStats.opponentTriggers} 次</span>
        </div>
        <div className="ac-battle-settlement__divider" />
        <div className="ac-battle-settlement__stat-row">
          <span className="ac-battle-settlement__stat-label">⚔️ 造成伤害</span>
          <span className="ac-battle-settlement__stat-value is-damage">{Math.round(displayStats.playerDamage)}</span>
        </div>
        <div className="ac-battle-settlement__stat-row">
          <span className="ac-battle-settlement__stat-label">💥 受到伤害</span>
          <span className="ac-battle-settlement__stat-value is-damage">{Math.round(displayStats.opponentDamage)}</span>
        </div>
        <div className="ac-battle-settlement__stat-row">
          <span className="ac-battle-settlement__stat-label">❤️ 治疗量</span>
          <span className="ac-battle-settlement__stat-value is-heal">{Math.round(displayStats.playerHealing)}</span>
        </div>
        <div className="ac-battle-settlement__stat-row">
          <span className="ac-battle-settlement__stat-label">🛡️ 护盾值</span>
          <span className="ac-battle-settlement__stat-value is-shield">{Math.round(displayStats.playerShield)}</span>
        </div>
      </div>

      {/* ── 📊 逐卡统计面板（collapsible）──────── */}
      {hasDetailData && (
        <div className="ac-settlement__card-stats">
          <button
            className="ac-settlement__card-toggle"
            onClick={() => setShowDetails(v => !v)}
          >
            📊 卡牌表现
            <span className="ac-settlement__toggle-arrow">{showDetails ? '▼' : '▶'}</span>
          </button>

          {showDetails && (
            <div className="ac-settlement__card-body">
              {/* 表头 */}
              <div className="ac-settlement__card-header">
                <span className="ac-settlement__card-name">卡牌</span>
                <span className="ac-settlement__card-stat ac-settlement__card-stat--header" title="⚔️ 伤害">⚔️</span>
                <span className="ac-settlement__card-stat ac-settlement__card-stat--header" title="❤️ 治疗">❤️</span>
                <span className="ac-settlement__card-stat ac-settlement__card-stat--header" title="🛡️ 护盾">🛡️</span>
                <span className="ac-settlement__card-stat ac-settlement__card-stat--header" title="🔥 DoT">🔥</span>
                <span className="ac-settlement__card-total">合计</span>
              </div>

              {/* 玩家方 */}
              {playerRecords.length > 0 && (
                <>
                  <div className="ac-settlement__card-side-label">🟢 我方</div>
                  {playerRecords.map((r, i) => (
                    <CardStatRow key={r.cardId} record={r} delay={i} />
                  ))}
                </>
              )}

              {/* 对手方 */}
              {oppRecords.length > 0 && (
                <>
                  <div className="ac-settlement__card-side-label">🔴 敌方</div>
                  {oppRecords.map((r, i) => (
                    <CardStatRow key={r.cardId} record={r} delay={i} />
                  ))}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── 通关 / 下一天 ────────────────────────── */}
      {isVictory && isWin ? (
        <div className="ac-battle-settlement__final">
          <h2>🏆 通关！</h2>
          <p>累计 {totalWins} 胜！你在第 {day} 天完成了挑战</p>
          {onRestart && (
            <button
              className="ac-btn ac-btn--primary ac-btn--lg ac-battle-settlement__btn"
              onClick={onRestart}
            >
              继续 →
            </button>
          )}
        </div>
      ) : (
        <button
          className="ac-btn ac-btn--primary ac-btn--lg ac-battle-settlement__btn"
          onClick={onNextDay}
        >
          第 {day + 1} 天 →
        </button>
      )}
    </div>
  );
}
