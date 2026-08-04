/**
 * ♟️ 自走棋扑克模式 — 战斗结算画面
 *
 * 战斗回放结束后显示，包含胜负公告、战斗统计、每张卡牌表现分析。
 * 替代旧的 AcBattleResult。
 *
 * 🆕 P0 增强：逐卡战斗统计面板（collapsible），让玩家清晰看到每张牌的贡献。
 */
import { useMemo, useEffect, useState } from 'react';
import gsap from 'gsap';
import confetti from 'canvas-confetti';
import type { Options as ConfettiOptions } from 'canvas-confetti';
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

export interface CardCombatRecord {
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
    if (ev.effectType === AcEffectType.FATIGUE || ev.effectType === AcEffectType.DOT_TICK || ev.effectType === AcEffectType.CHARGE) continue;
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
export function computePerCardStats(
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
    if (ev.source !== side || ev.effectType === AcEffectType.FATIGUE || ev.effectType === AcEffectType.CHARGE) continue;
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

// 🗑️ 已移除：逐卡详细统计已迁移到卡背展示，见 AcBattleField CardBackWithStats

// ─── 胜利纸屑（canvas-confetti）───────────────────────

/** 庆祝色板 — 对齐 DESIGN.md §1 语义色（硬边方形纸屑，符合像素铁律） */
export const CONFETTI_COLORS: readonly string[] = [
  '#ff7a8a', // candy-pink 珊瑚粉
  '#fbbf24', // gold 暖黄
  '#34d399', // mint 薄荷绿
  '#60a5fa', // diamond 宝石蓝
  '#a78bfa', // dot 星紫
  '#ffffff',
];

type ConfettiFn = (opts: ConfettiOptions) => Promise<undefined> | null;

function baseConfettiOptions(): ConfettiOptions {
  return {
    shapes: ['square'],
    scalar: 0.9,
    ticks: 180,
    disableForReducedMotion: true,
    zIndex: 2000,
    colors: [...CONFETTI_COLORS],
  };
}

/**
 * 结算胜利纸屑：胜利 1 发中央喷泉；通关 3 连发（中央 + 左右两翼）。
 * 未胜利或 reduced-motion 时 no-op。纯函数便于单测。
 */
export function fireSettlementConfetti(
  confettiFn: ConfettiFn,
  isWin: boolean,
  isVictory: boolean,
  reducedMotion: boolean,
): void {
  if (!isWin || reducedMotion) return;
  confettiFn({
    ...baseConfettiOptions(),
    particleCount: isVictory ? 90 : 60,
    spread: 75,
    startVelocity: 42,
    origin: { x: 0.5, y: 0.55 },
  });
  if (isVictory) {
    confettiFn({ ...baseConfettiOptions(), particleCount: 40, angle: 60, spread: 55, origin: { x: 0.08, y: 0.72 } });
    confettiFn({ ...baseConfettiOptions(), particleCount: 40, angle: 120, spread: 55, origin: { x: 0.92, y: 0.72 } });
  }
}

// ─── 主组件 ─────────────────────────────────────

export function AcBattleSettlement({
  winner,
  events,
  totalTime,
  day,
  totalWins,
  isVictory,
  eloChange,
  onNextDay,
  onRestart,
}: AcBattleSettlementProps) {
  const isWin = winner === 'player';
  const rawStats = useMemo(() => computeStats(events), [events]);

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

  // ─── 胜利纸屑（reduced-motion 门控）──────────────────
  useEffect(() => {
    let reduced = false;
    try {
      reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      reduced = false; // jsdom / 不支持 matchMedia 的环境安全降级
    }
    fireSettlementConfetti(confetti, isWin, isVictory, reduced);
  }, [isWin, isVictory]);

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
