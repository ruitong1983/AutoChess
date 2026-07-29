/**
 * 自走棋扑克模式 — 顶栏（天数 / 筹码 / 金币 / 胜场）
 */
import { useRef } from 'react';
import './AcTopBar.scss';

export interface AcTopBarProps {
  day: number;
  hp: number;
  gold: number;
  totalWins: number;
  playerRank?: { tier: string; level: number; elo: number } | null;
  onOpenLeaderboard?: () => void;
}

function getTierIcon(tier: string): string {
  const icons: Record<string, string> = {
    BRONZE: '🥉', SILVER: '🥈', GOLD: '🥇', DIAMOND: '💎', LEGEND: '🏆',
  };
  return icons[tier] ?? '🏅';
}

function getTierName(tier: string): string {
  const names: Record<string, string> = {
    BRONZE: '青铜', SILVER: '白银', GOLD: '黄金', DIAMOND: '钻石', LEGEND: '传说',
  };
  return names[tier] ?? tier;
}

export function AcTopBar({ day, hp, gold, totalWins, playerRank, onOpenLeaderboard }: AcTopBarProps) {
  const prevDay = useRef(day);
  const prevHp = useRef(hp);
  const dayChanged = day !== prevDay.current;
  const hpDropped = hp < prevHp.current;

  if (dayChanged) prevDay.current = day;
  if (hpDropped) prevHp.current = hp;

  return (
    <>
      <span className="ac-topbar__item">
        📅 第 <strong
          key={`day-${day}`}
          className={dayChanged ? 'is-day-advancing' : ''}
        >{day}</strong> 天
      </span>
      <span className="ac-topbar__item ac-topbar__wins">
        🏆 <strong>{totalWins}</strong>/10 胜
      </span>
      <span className="ac-topbar__item ac-topbar__hp">
        💎 <strong
          key={`hp-${hp}`}
          className={hpDropped ? 'is-hp-damaged' : ''}
        >{hp}</strong>
      </span>
      {playerRank && (
        <div className="ac-topbar__rank" onClick={onOpenLeaderboard} title="点击查看排行榜">
          <span className="ac-topbar__rank-icon">{getTierIcon(playerRank.tier)}</span>
          <span className="ac-topbar__rank-text">
            {playerRank.tier === 'LEGEND' ? '传说' : `${getTierName(playerRank.tier)} ${playerRank.level}`}
          </span>
          <span className="ac-topbar__rank-elo">{playerRank.elo}</span>
        </div>
      )}
      <span className="ac-topbar__item ac-topbar__gold">
        🪙 <strong key={`gold-${gold}`}>{gold}</strong>
      </span>
      <div className="ac-topbar__spacer" />
    </>
  );
}
