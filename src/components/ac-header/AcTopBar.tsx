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
}

export function AcTopBar({ day, hp, gold, totalWins }: AcTopBarProps) {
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
      <span className="ac-topbar__item ac-topbar__gold">
        🪙 <strong key={`gold-${gold}`}>{gold}</strong>
      </span>
      <div className="ac-topbar__spacer" />
    </>
  );
}
