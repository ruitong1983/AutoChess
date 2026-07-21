/**
 * 自走棋扑克模式 — 顶栏（天数 / HP / 金币 / 操作）
 */
import './AcTopBar.scss';

export interface AcTopBarProps {
  day: number;
  hp: number;
  gold: number;
  onSave: () => void;
  onFullscreen?: () => void;
}

export function AcTopBar({ day, hp, gold, onSave, onFullscreen }: AcTopBarProps) {
  return (
    <>
      <span className="ac-topbar__item">
        📅 第 <strong>{day}</strong>/10 天
      </span>
      <span className="ac-topbar__item ac-topbar__hp">
        ❤️ <strong>{hp}</strong>
      </span>
      <span className="ac-topbar__item ac-topbar__gold">
        🪙 <strong>{gold}</strong>
      </span>
      <div className="ac-topbar__spacer" />
      {onFullscreen && (
        <button className="ac-btn ac-btn--small" onClick={onFullscreen}>⛶ 全屏</button>
      )}
      <button className="ac-btn ac-btn--small" onClick={onSave}>💾 存档</button>
    </>
  );
}
