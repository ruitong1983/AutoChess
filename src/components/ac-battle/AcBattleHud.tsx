/**
 * ♟️ 自走棋扑克模式 — 英雄 HUD
 *
 * 紧凑信息栏：HP 渐变条 + 护盾值 + DoT 状态。
 * 收到攻击/治疗时闪烁 + 浮动数字。
 */
import React, { useMemo, useState, useEffect, useRef, useCallback } from 'react';
import './AcBattleHud.scss';

// ─── 类型 ─────────────────────────────────────

interface HudFlash {
  id: number;
  type: 'heal' | 'hurt' | 'shield';
  value: number;
}

export interface AcBattleHudProps {
  side: 'player' | 'opponent';
  hp: number;
  shield: number;
  maxHp: number;
  heroName: string;
  isBot: boolean;
  dotDps: number;
  dotStacks: number;
  /** 外部触发的闪烁事件 */
  flashEvent: { type: 'heal' | 'hurt' | 'shield'; value: number } | null;
  /** 闪烁事件消费回调 */
  onFlashConsumed?: () => void;
}

// ─── 组件 ─────────────────────────────────────

export function AcBattleHud({
  side,
  hp,
  shield,
  maxHp,
  heroName,
  isBot,
  dotDps,
  dotStacks,
  flashEvent,
  onFlashConsumed,
}: AcBattleHudProps) {
  const hpPct = useMemo(() => Math.max(0, Math.min(100, (hp / maxHp) * 100)), [hp, maxHp]);
  const [hpFlash, setHpFlash] = useState<'hurt' | 'heal' | null>(null);
  const [shieldFlash, setShieldFlash] = useState(false);
  const [floatNums, setFloatNums] = useState<HudFlash[]>([]);
  const floatIdRef = useRef(0);
  const [dotNew, setDotNew] = useState(false);
  const prevDotRef = useRef(dotStacks);

  // ─── 处理外部闪烁事件 ──────────────────
  useEffect(() => {
    if (!flashEvent) return;
    const id = ++floatIdRef.current;

    if (flashEvent.type === 'hurt') {
      setHpFlash('hurt');
      setFloatNums(prev => [...prev, { id, type: 'hurt', value: flashEvent.value }]);
      setTimeout(() => setHpFlash(null), 300);
    } else if (flashEvent.type === 'heal') {
      setHpFlash('heal');
      setFloatNums(prev => [...prev, { id, type: 'heal', value: flashEvent.value }]);
      setTimeout(() => setHpFlash(null), 300);
    } else if (flashEvent.type === 'shield') {
      setShieldFlash(true);
      setFloatNums(prev => [...prev, { id, type: 'shield', value: flashEvent.value }]);
      setTimeout(() => setShieldFlash(false), 300);
    }

    onFlashConsumed?.();
  }, [flashEvent, onFlashConsumed]);

  // ─── DoT 新增弹跳 ────────────────────
  useEffect(() => {
    if (dotStacks > prevDotRef.current) {
      setDotNew(true);
      const t = setTimeout(() => setDotNew(false), 400);
      prevDotRef.current = dotStacks;
      return () => clearTimeout(t);
    }
    prevDotRef.current = dotStacks;
  }, [dotStacks]);

  // ─── 浮动数字自动移除 ─────────────────
  const handleFloatEnd = useCallback((id: number) => {
    setFloatNums(prev => prev.filter(f => f.id !== id));
  }, []);

  return (
    <div className="ac-hud">
      <div className="ac-hud__top-row">
        <div className="ac-hud__hero">
          <span>{side === 'player' ? '🟢' : '🔴'}</span>
          <span>{heroName}</span>
          {isBot && <span className="ac-badge" style={{ fontSize: '0.7em' }}>Bot</span>}
        </div>
        <div className="ac-hud__status">
          {dotStacks > 0 && (
            <span className={`dot-badge ${dotNew ? 'is-new' : ''}`}>
              🔥×{dotStacks} {dotDps > 0 && `-${dotDps}/s`}
            </span>
          )}
          {shield > 0 && (
            <span className={`shield-badge ${shieldFlash ? 'is-flash' : ''}`}>
              🛡️ {shield}
            </span>
          )}
        </div>
      </div>

      <div className="ac-hud__hp-bar">
        <div
          className={`ac-hud__hp-fill ${hpFlash === 'hurt' ? 'is-hurt' : ''} ${hpFlash === 'heal' ? 'is-healed' : ''} ${dotStacks > 0 ? 'is-dot' : ''}`}
          style={{ '--hp-pct': `${hpPct}%` } as React.CSSProperties}
        />
        <span className="ac-hud__hp-text">❤️ {Math.round(Math.max(0, hp))}/{maxHp}</span>

        {/* 浮动数字 */}
        {floatNums.map(fn => (
          <div
            key={fn.id}
            className={`ac-hud__float-number is-${fn.type} ${side === 'opponent' ? 'from-top' : 'from-bottom'}`}
            onAnimationEnd={() => handleFloatEnd(fn.id)}
          >
            {fn.type === 'heal' ? `+${fn.value}` : fn.type === 'shield' ? `+${fn.value}` : `-${fn.value}`}
          </div>
        ))}
      </div>
    </div>
  );
}
