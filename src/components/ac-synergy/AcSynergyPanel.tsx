import { useState, useRef, useCallback, useEffect } from 'react';
import type { SynergyState } from '../../types/synergy.js';
import { AcSynergyTooltip } from './AcSynergyTooltip.js';
import './AcSynergyPanel.scss';

interface Props {
  synergies: SynergyState[];
}

export function AcSynergyPanel({ synergies }: Props) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const timerRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    return () => clearTimeout(timerRef.current);
  }, []);

  const handleMouseEnter = useCallback((e: React.MouseEvent) => {
    const id = (e.currentTarget as HTMLElement).dataset.id;
    if (!id) return;
    setMousePos({ x: e.clientX, y: e.clientY });
    timerRef.current = setTimeout(() => {
      setHoveredId(id);
    }, 300);
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    setMousePos({ x: e.clientX, y: e.clientY });
  }, []);

  const handleMouseLeave = useCallback(() => {
    clearTimeout(timerRef.current);
    setHoveredId(null);
  }, []);

  if (synergies.length === 0) {
    return (
      <div className="ac-synergy">
        <div className="ac-synergy__title">🎯 流派激活</div>
        <div className="ac-synergy__empty">继续买牌，开始你的阵容</div>
      </div>
    );
  }

  return (
    <div className="ac-synergy">
      <div className="ac-synergy__title">🎯 流派激活</div>
      <div className="ac-synergy__list">
        {synergies.map(s => (
          <div
            key={s.id}
            data-id={s.id}
            className={`ac-synergy__row ${s.activeTier >= s.tiers.length ? 'is-active' : ''}`}
            onMouseEnter={handleMouseEnter}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
          >
            <span className="ac-synergy__icon">{s.icon}</span>
            <span className="ac-synergy__name">{s.name}</span>
            <span className="ac-synergy__bars">
              {s.tiers.map((t, i) => (
                <span
                  key={i}
                  className={`ac-synergy__bar ${t.met ? 'is-met' : ''}`}
                >
                  ●
                </span>
              ))}
              <span className="ac-synergy__count">
                {s.tiers.length > 0 && `${s.tiers[0].current}/${s.tiers[s.tiers.length - 1].required}`}
              </span>
            </span>
            {s.activeTier > 0 && <span className="ac-synergy__check">✅</span>}
            {s.activeHandRankBonuses.length > 0 && (
              <div className="ac-synergy__hooks">
                {s.activeHandRankBonuses.map((h, i) => (
                  <span key={i} className={`ac-synergy__hook ${h.isActive ? 'is-active' : ''}`}>
                    {h.isActive ? '✓' : '☐'} {h.handType}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {hoveredId && (() => {
        const synergy = synergies.find(s => s.id === hoveredId);
        return synergy ? (
          <AcSynergyTooltip synergy={synergy} x={mousePos.x} y={mousePos.y} />
        ) : null;
      })()}
    </div>
  );
}
