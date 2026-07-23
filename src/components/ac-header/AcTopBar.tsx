/**
 * 自走棋扑克模式 — 顶栏（天数 / HP / 金币 / 操作）
 */
import './AcTopBar.scss';

export interface AcTopBarProps {
  day: number;
  hp: number;
  gold: number;
  totalWins: number;
}

export function AcTopBar({ day, hp, gold, totalWins }: AcTopBarProps) {
  return (
    <>
      <span className="ac-topbar__item">
        📅 第 <strong>{day}</strong> 天
      </span>
      <span className="ac-topbar__item ac-topbar__wins">
        🏆 <strong>{totalWins}</strong>/10 胜
      </span>
      <span className="ac-topbar__item ac-topbar__hp">
        ❤️ <strong>{hp}</strong>
      </span>
      <span className="ac-topbar__item ac-topbar__gold">
        🪙 <strong key={`gold-${gold}`}>{gold}</strong>
      </span>
      <div className="ac-topbar__spacer" />
    </>
  );
}
