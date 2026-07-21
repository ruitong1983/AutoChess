/**
 * 自走棋扑克模式 — 战斗事件回放动画
 *
 * 使用后端返回的 BattleEvent[] 数组，用 requestAnimationFrame
 * 驱动时间线回放，5 秒内播完整场战斗。
 */
import { useState, useEffect, useRef } from 'react';
import type { BattleEvent } from '../../types/golem.js';
import './BattleReplay.scss';

export interface BattleReplayProps {
  events: BattleEvent[];
  totalTime: number;
  onComplete: () => void;
}

export function BattleReplay({ events, totalTime, onComplete }: BattleReplayProps) {
  const [currentTime, setCurrentTime] = useState(0);
  const [displayEvents, setDisplayEvents] = useState<BattleEvent[]>([]);
  const [finished, setFinished] = useState(false);
  const animRef = useRef<number | null>(null);
  const startRef = useRef<number | null>(null);
  const DURATION_MS = 4000;

  useEffect(() => {
    startRef.current = null;
    setFinished(false);
    const sorted = [...events].sort((a, b) => a.time - b.time);

    const animate = (ts: number) => {
      if (startRef.current === null) startRef.current = ts;
      const elapsed = ts - startRef.current;
      const progress = Math.min(elapsed / DURATION_MS, 1);
      const simTime = progress * totalTime;

      setCurrentTime(simTime);
      setDisplayEvents(sorted.filter(e => e.time <= simTime));

      if (progress < 1) {
        animRef.current = requestAnimationFrame(animate);
      } else {
        setFinished(true);
        onComplete();
      }
    };

    animRef.current = requestAnimationFrame(animate);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [events, totalTime, onComplete]);

  // 汇总统计数据
  const playerEvents = displayEvents.filter(e => e.source === 'player');
  const opponentEvents = displayEvents.filter(e => e.source === 'opponent');

  return (
    <div className="ac-replay">
      <div className="ac-replay__header">
        <span className="ac-replay__time">
          ⏱ {currentTime.toFixed(1)}s / {totalTime.toFixed(1)}s
        </span>
        {finished && <span className="ac-replay__done">✅ 战斗结束</span>}
      </div>

      <div className="ac-replay__summary">
        <div className="ac-replay__stat">
          <span className="ac-replay__stat-label">我方触发</span>
          <span className="ac-replay__stat-value">{playerEvents.length}</span>
        </div>
        <div className="ac-replay__stat">
          <span className="ac-replay__stat-label">敌方触发</span>
          <span className="ac-replay__stat-value">{opponentEvents.length}</span>
        </div>
      </div>

      <div className="ac-replay__log">
        {displayEvents.slice(-15).map((ev, i) => (
          <div key={i} className={`ac-replay__event type-${ev.effectType}`}>
            <span className="ac-replay__event-time">[{ev.time.toFixed(1)}s]</span>
            <span className="ac-replay__event-source">
              {ev.source === 'player' ? '🟢' : '🔴'}
            </span>
            <span className="ac-replay__event-effect">{ev.effectType}</span>
            <span className="ac-replay__event-value">{ev.effectValue}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
