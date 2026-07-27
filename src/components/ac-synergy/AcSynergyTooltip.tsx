import type { SynergyState } from '../../types/synergy.js';
import './AcSynergyTooltip.scss';

interface Props {
  synergy: SynergyState;
  x: number;
  y: number;
}

export function AcSynergyTooltip({ synergy, x, y }: Props) {
  return (
    <div
      className="ac-synergy-tooltip"
      style={{ left: x + 16, top: y - 10 }}
    >
      <div className="ac-synergy-tooltip__header">
        <span className="ac-synergy-tooltip__icon">{synergy.icon}</span>
        <span className="ac-synergy-tooltip__name">{synergy.name}</span>
      </div>

      <div className="ac-synergy-tooltip__condition">
        <span className="ac-synergy-tooltip__label">⌛ 条件：</span>
        {synergy.conditionLabel}
      </div>

      {synergy.activeTier > 0 ? (
        <div className="ac-synergy-tooltip__status is-active">
          已激活 {synergy.activeTier}/{synergy.tiers.length} 层
        </div>
      ) : (
        <div className="ac-synergy-tooltip__status">未激活</div>
      )}

      <div className="ac-synergy-tooltip__tiers">
        {synergy.tiers.map((t, i) => (
          <div
            key={i}
            className={`ac-synergy-tooltip__tier ${
              t.met ? 'is-met' : i === synergy.activeTier ? 'is-next' : 'is-locked'
            }`}
          >
            <span className="ac-synergy-tooltip__tier-icon">
              {t.met ? '✅' : i === synergy.activeTier ? '○' : '·'}
            </span>
            <span className="ac-synergy-tooltip__tier-text">
              {t.effectLabel}
            </span>
            <span className="ac-synergy-tooltip__tier-progress">
              ({t.current}/{t.required})
            </span>
          </div>
        ))}
      </div>

      <div className="ac-synergy-tooltip__stars">
        ⭐ 总星数: {synergy.totalStars}
      </div>

      {synergy.activeHandRankBonuses.length > 0 && (
        <div className="ac-synergy-tooltip__hooks">
          <div className="ac-synergy-tooltip__hooks-title">⚡ 牌型挂钩</div>
          {synergy.activeHandRankBonuses.map((h, i) => (
            <div key={i} className={`ac-synergy-tooltip__hook ${h.isActive ? 'is-active' : ''}`}>
              <span className="ac-synergy-tooltip__hook-icon">{h.isActive ? '✅' : '☐'}</span>
              <span className="ac-synergy-tooltip__hook-text">{h.description}</span>
            </div>
          ))}
        </div>
      )}

      {synergy.hasAceBreak && (
        <div className="ac-synergy-tooltip__ace">
          🃏 {synergy.icon}A 已激活质变效果
        </div>
      )}

      <div className="ac-synergy-tooltip__tags">
        {synergy.tags.map((tag, i) => (
          <span key={i} className="ac-synergy-tooltip__tag">{tag}</span>
        ))}
      </div>
    </div>
  );
}
