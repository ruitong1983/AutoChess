/**
 * ♟️ 自走棋扑克模式 — 阶段过渡覆盖层
 *
 * 日历翻页风全屏动画，三个阶段共用此组件。
 * 动画纯 CSS @keyframes，通过 animationend + timeout fallback 回调。
 */
import { useState, useCallback, useRef, useEffect } from 'react';
import './AcPhaseOverlay.scss';

export interface AcPhaseOverlayProps {
  phase: 'morning' | 'afternoon' | 'night';
  day?: number;
  onComplete: () => void;
}

const PHASE_DURATION: Record<'morning' | 'afternoon' | 'night', number> = {
  morning: 3800,   // 3.5s 动画 + 0.3s fade-out
  afternoon: 1800, // 1.5s 动画 + 0.3s fade-out
  night: 2100,     // 1.8s 动画 + 0.3s fade-out
};

export function AcPhaseOverlay({ phase, day, onComplete }: AcPhaseOverlayProps) {
  const [exiting, setExiting] = useState(false);
  const [steady, setSteady] = useState(false);
  const completedRef = useRef(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>();

  // phase 动画结束后自动进入 fade-out → onComplete
  const startExit = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    setExiting(true);
    timeoutRef.current = setTimeout(() => {
      onComplete();
    }, 350); // 0.3s fade-out + 50ms buffer
  }, [onComplete]);

  // 早晨特殊：在 3.0s 时进入 steady 呼吸阶段
  useEffect(() => {
    if (phase === 'morning') {
      const t = setTimeout(() => setSteady(true), 3000);
      return () => clearTimeout(t);
    }
  }, [phase]);

  // animationend 后备：用 setTimeout 兜底
  useEffect(() => {
    const duration = PHASE_DURATION[phase] ?? 3000;
    timeoutRef.current = setTimeout(() => {
      if (!completedRef.current) startExit();
    }, duration);
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [phase, startExit]);

  // 清理 timeout
  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const containerClass = [
    'ac-phase-overlay',
    `ac-phase-overlay--${phase}`,
    exiting ? 'is-exiting' : '',
    steady ? 'is-steady' : '',
  ].filter(Boolean).join(' ');

  return (
    <div
      className={containerClass}
      onAnimationEnd={(e) => {
        // 只有 fade-out 的 animationend 才触发 onComplete
        if (e.animationName === 'overlay-fade-out' && !completedRef.current) {
          completedRef.current = true;
          onComplete();
        }
      }}
    >
      <div className="ac-phase-overlay__bg" />

      {phase === 'morning' && (
        <>
          <div className="ac-phase-overlay--morning__page" />
          <div className="ac-phase-overlay--morning__glow" />
          <div className="ac-phase-overlay--morning__center">
            <div className="ac-phase-overlay--morning__line ac-phase-overlay--morning__line--top" />
            <div className="ac-phase-overlay--morning__day-label">DAY</div>
            <div className="ac-phase-overlay--morning__day-num">{day}</div>
            <div className="ac-phase-overlay--morning__line ac-phase-overlay--morning__line--bottom" />
            <div className="ac-phase-overlay--morning__sub">☀️ 新的一天</div>
          </div>
        </>
      )}

      {phase === 'afternoon' && (
        <>
          <div className="ac-phase-overlay--afternoon__sweep" />
          <div className="ac-phase-overlay--afternoon__ray" />
          <div className="ac-phase-overlay--afternoon__ray ac-phase-overlay--afternoon__ray--2" />
          <div className="ac-phase-overlay--afternoon__center">
            <div className="ac-phase-overlay--afternoon__icon">🌇</div>
            <div className="ac-phase-overlay--afternoon__title">午后</div>
          </div>
        </>
      )}

      {phase === 'night' && (
        <>
          <div className="ac-phase-overlay--night__dusk" />
          <div className="ac-phase-overlay--night__moon">🌙</div>
          <div className="ac-phase-overlay--night__stars">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="ac-phase-overlay--night__star" />
            ))}
          </div>
          <div className="ac-phase-overlay--night__center">
            <div className="ac-phase-overlay--night__icon">🌙</div>
            <div className="ac-phase-overlay--night__title">备战之夜</div>
            <div className="ac-phase-overlay--night__hint">⚔️ 排兵布阵</div>
          </div>
        </>
      )}
    </div>
  );
}
