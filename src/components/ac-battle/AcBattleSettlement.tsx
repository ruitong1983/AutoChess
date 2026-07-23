/**
 * ♟️ 自走棋扑克模式 — 战斗结算画面
 *
 * 战斗回放结束后显示，包含胜负公告、战斗统计、下一步按钮。
 * 替代旧的 AcBattleResult。
 */
import { useMemo, useEffect, useState } from 'react';
import gsap from 'gsap';
import type { BattleEvent } from '../../types/golem.js';
import { AcEffectType } from '../../types/card.js';
import type { HandCard } from '../../types/store.js';
import './AcBattleSettlement.scss';

// ─── Props ─────────────────────────────────────

export interface AcBattleSettlementProps {
  winner: 'player' | 'opponent';
  events: BattleEvent[];
  totalTime: number;
  playerCards: HandCard[];
  day: number;
  totalWins: number;
  isVictory: boolean;
  onNextDay: () => void;
}

// ─── 统计类型 ──────────────────────────────────

interface BattleStats {
  playerTriggers: number;
  opponentTriggers: number;
  playerDamage: number;
  opponentDamage: number;
  playerHealing: number;
  playerShield: number;
}

// ─── 统计计算 ──────────────────────────────────

function computeStats(events: BattleEvent[]): BattleStats {
  let playerTriggers = 0;
  let opponentTriggers = 0;
  let playerDamage = 0;
  let opponentDamage = 0;
  let playerHealing = 0;
  let playerShield = 0;

  for (const ev of events) {
      if (ev.effectType === AcEffectType.FATIGUE) continue;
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

// ─── 组件 ─────────────────────────────────────

export function AcBattleSettlement({
  winner,
  events,
  totalTime,
  day,
  totalWins,
  isVictory,
  onNextDay,
}: AcBattleSettlementProps) {
  const isWin = winner === 'player';
  const rawStats = useMemo(() => computeStats(events), [events]);

  // ─── GSAP 数字滚动 ────────────────────────────────
  const [displayStats, setDisplayStats] = useState({
    playerTriggers: 0, opponentTriggers: 0,
    playerDamage: 0, opponentDamage: 0,
    playerHealing: 0, playerShield: 0,
  });

  useEffect(() => {
    const obj = {
      pt: 0, ot: 0, pd: 0, od: 0, ph: 0, ps: 0,
    };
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
  }, [rawStats]);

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
      </div>

      {/* ── 战斗统计 ────────────────────────────── */}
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
