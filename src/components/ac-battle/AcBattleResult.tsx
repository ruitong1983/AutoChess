/**
 * 自走棋扑克模式 — 战斗结果展示
 */
import './AcBattleResult.scss';

export interface AcBattleResultProps {
  winner: 'player' | 'opponent';
  day: number;
  onNextDay: () => void;
  totalTime?: number;
}

export function AcBattleResult({ winner, day, onNextDay, totalTime }: AcBattleResultProps) {
  const isWin = winner === 'player';
  const isFinalDay = day >= 10;

  return (
    <div className={`ac-section ac-battle-result ${isWin ? 'is-win' : 'is-lose'}`}>
      <div className="ac-battle-result__text">
        {isWin ? '🎉 胜利！' : '💀 败北'}
        {totalTime != null && (
          <span className="ac-battle-result__time">战斗时长: {totalTime.toFixed(1)}s</span>
        )}
      </div>
      {isFinalDay && isWin ? (
        <div className="ac-battle-result__final">
          <h2>🏆 通关！</h2>
          <p>恭喜成功存活 10 天</p>
        </div>
      ) : (
        <button
          className="ac-btn ac-btn--primary ac-battle-result__btn"
          onClick={onNextDay}
        >
          第 {day + 1} 天 →
        </button>
      )}
    </div>
  );
}
