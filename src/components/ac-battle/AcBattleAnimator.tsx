/**
 * ♟️ 自走棋扑克模式 — 战斗动画战场
 *
 * 用 requestAnimationFrame 驱动时间线，展示：
 * - 每张卡牌的 CD 圆环（SVG 圆弧进度）
 * - 卡牌触发时脉冲动画 + 发光
 * - 实时 HP / 护盾条更新
 * - 特效浮字（伤害/治疗/护盾值从卡牌位置飘出）
 */
import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import type { AcCard } from '../../types/card.js';
import { AcEffectType } from '../../types/card.js';
import type { BattleEvent, StateSnapshot } from '../../types/golem.js';
import type { AcSnapshot } from '../../types/snapshot.js';
import type { HandCard } from '../../types/store.js';
import './AcBattleAnimator.scss';

// ─── 常量 ──────────────────────────────────────────────

/** 重放总时长（毫秒） */
const REPLAY_DURATION_MS = 4000;

// ─── 类型 ──────────────────────────────────────────────

interface FloatEffect {
  id: number;
  /** 浮字所在卡牌 slot 索引（0-8） */
  slotIdx: number;
  /** 浮字所在阵营 */
  side: 'player' | 'opponent';
  effectType: AcEffectType;
  value: number;
  /** 产生时间戳 */
  createdAt: number;
}

export interface AcBattleAnimatorProps {
  opponent: AcSnapshot;
  playerCards: HandCard[];
  events: BattleEvent[];
  states: StateSnapshot[];
  totalTime: number;
  onComplete: () => void;
  maxHp?: number;
}

// ─── 工具函数 ─────────────────────────────────────────

const SUIT_COLORS: Record<string, string> = {
  HEARTS: '#ff4081',
  DIAMONDS: '#40c4ff',
  SPADES: '#ff5252',
  CLUBS: '#ffab40',
};

const EFFECT_LABELS: Record<AcEffectType, { prefix: string; color: string }> = {
  [AcEffectType.HEAL]: { prefix: '+', color: '#4caf50' },
  [AcEffectType.SHIELD]: { prefix: '+', color: '#42a5f5' },
  [AcEffectType.ATTACK]: { prefix: '-', color: '#ff1744' },
  [AcEffectType.DOT]: { prefix: '🔥 ', color: '#ff9100' },
};

const EFFECT_ICONS: Record<AcEffectType, string> = {
  [AcEffectType.HEAL]: '❤️',
  [AcEffectType.SHIELD]: '🛡️',
  [AcEffectType.ATTACK]: '⚔️',
  [AcEffectType.DOT]: '🔥',
};

/** 根据花色取颜色 */
function getSuitColor(suit: string): string {
  return SUIT_COLORS[suit] ?? '#888';
}

/** 格式化浮字文本 */
function formatFloatValue(effectType: AcEffectType, value: number): string {
  const label = EFFECT_LABELS[effectType];
  return `${label.prefix}${value}`;
}

/**
 * 映射 cardId → 棋盘 slot 索引（0-8）
 */
function buildSlotMap(cards: (AcCard | null)[]): Map<string, number> {
  const map = new Map<string, number>();
  cards.forEach((c, i) => {
    if (c) map.set(c.id, i);
  });
  return map;
}

/**
 * 查找 time 对应的状态快照
 */
function findStateAtTime(states: StateSnapshot[], time: number): StateSnapshot {
  for (let i = states.length - 1; i >= 0; i--) {
    if (states[i].time <= time) return states[i];
  }
  return states[0];
}

// ─── 子组件：卡牌 CD 圆环 ─────────────────────────────

function CdRing({ progress, suit, cd }: { progress: number; suit: string; cd: number }) {
  const r = 22;
  const circumference = 2 * Math.PI * r;
  const offset = circumference * (1 - progress);
  const color = getSuitColor(suit);

  return (
    <svg className="ac-animator__cd-ring" viewBox="0 0 54 54" aria-label={`CD ${(cd * (1 - progress)).toFixed(1)}s`}>
      {/* 背景环 */}
      <circle cx="27" cy="27" r={r} fill="none" stroke="rgba(0,0,0,0.25)" strokeWidth="4" />
      {/* 进度环 */}
      <circle
        cx="27" cy="27" r={r}
        fill="none"
        stroke={color}
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        transform="rotate(-90, 27, 27)"
        className="ac-animator__cd-progress"
      />
      {/* CD 数值文字 */}
      {progress < 0.15 && (
        <text x="27" y="28" textAnchor="middle" fill={color} fontSize="11" fontWeight="bold"
          className="ac-animator__cd-text">
          {cd}s
        </text>
      )}
    </svg>
  );
}

// ─── 子组件：单张卡牌动画槽 ──────────────────────────

function getCardImageUrl(card: AcCard): string {
  const numMap: Record<number, string> = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
  const numStr = numMap[card.number] ?? String(card.number);
  const suitMap: Record<string, string> = { heart: 'hearts', diamond: 'diamonds', spade: 'spades', club: 'clubs' };
  return `/assets/images/cards/${numStr}_${suitMap[card.suit]}.png`;
}

function AnimatedCardSlot({
  card,
  currentTime,
  floatEffects,
  onFloatDone,
}: {
  card: AcCard | null;
  currentTime: number;
  /** 属于此槽的浮字 */
  floatEffects: FloatEffect[];
  onFloatDone: (id: number) => void;
}) {
  const imgPath = useMemo(() => card ? getCardImageUrl(card) : '', [card]);

  // CD 进度
  const cdProgress = card ? (currentTime % card.number) / card.number : 0;

  // 是否刚触发（进度接近 0 且非第一帧）
  const justTriggered = card && cdProgress < 0.05 && currentTime > 0.5;

  return (
    <div className={`ac-animator__slot ${justTriggered ? 'is-triggered' : ''}`}>
      {card ? (
        <>
          {/* 卡牌图片 */}
          <img
            className="ac-animator__card-img"
            src={imgPath}
            alt={`${card.suit} ${card.number}`}
            draggable={false}
            loading="lazy"
          />
          {/* CD 圆环 */}
          <CdRing progress={cdProgress} suit={card.suit} cd={card.number} />
          {/* 触发脉冲 */}
          {justTriggered && <div className="ac-animator__pulse-ring" />}
          {/* 浮字 */}
          {floatEffects.map(fl => (
            <div
              key={fl.id}
              className={`ac-animator__float type-${fl.effectType}`}
              style={{ '--float-color': EFFECT_LABELS[fl.effectType]?.color } as React.CSSProperties}
              onAnimationEnd={() => onFloatDone(fl.id)}
            >
              <span className="ac-animator__float-icon">{EFFECT_ICONS[fl.effectType]}</span>
              <span className="ac-animator__float-value">{formatFloatValue(fl.effectType, fl.value)}</span>
            </div>
          ))}
        </>
      ) : (
        <div className="ac-animator__empty-slot" />
      )}
    </div>
  );
}

// ─── 主组件 ────────────────────────────────────────────

export function AcBattleAnimator({
  opponent,
  playerCards,
  events,
  states,
  totalTime,
  onComplete,
  maxHp = 20,
}: AcBattleAnimatorProps) {
  // ─── 时间驱动 ──────────────────────────────────
  const [currentTime, setCurrentTime] = useState(0);
  const animRef = useRef<number>(0);
  const startRef = useRef<number>(0);

  // ─── 浮字集合 ──────────────────────────────────
  const [floats, setFloats] = useState<FloatEffect[]>([]);
  const floatIdRef = useRef(0);
  const processedRef = useRef(new Set<number>());

  // ─── 卡牌位置映射 ──────────────────────────────
  const playerSlotMap = useMemo(() => buildSlotMap(playerCards), [playerCards]);
  const opponentSlotMap = useMemo(() => buildSlotMap(opponent.handCards), [opponent.handCards]);

  // ─── 动画循环 ──────────────────────────────────
  useEffect(() => {
    startRef.current = 0;
    processedRef.current.clear();

    const animate = (ts: number) => {
      if (startRef.current === 0) startRef.current = ts;
      const elapsed = ts - startRef.current;
      const progress = Math.min(elapsed / REPLAY_DURATION_MS, 1);
      const simTime = progress * totalTime;
      setCurrentTime(simTime);

      if (progress < 1) {
        animRef.current = requestAnimationFrame(animate);
      } else {
        setCurrentTime(totalTime);
        // 短暂延迟后触发完成回调（让最后的状态更新渲染）
        setTimeout(() => onComplete(), 300);
      }
    };

    animRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animRef.current);
  }, [totalTime, onComplete]);

  // ─── 按时间线处理事件 → 生成浮字 ──────────────
  useEffect(() => {
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (ev.time <= currentTime && !processedRef.current.has(i)) {
        processedRef.current.add(i);

        // 确定卡牌位置
        const slotIdx = ev.source === 'player'
          ? playerSlotMap.get(ev.cardId)
          : opponentSlotMap.get(ev.cardId);
        if (slotIdx == null) continue;

        const id = ++floatIdRef.current;
        setFloats(prev => [...prev, {
          id,
          slotIdx,
          side: ev.source,
          effectType: ev.effectType,
          value: ev.effectValue,
          createdAt: currentTime,
        }]);
      }
    }
  }, [currentTime, events, playerSlotMap, opponentSlotMap]);

  // ─── 浮字过期清理 ──────────────────────────────
  const handleFloatDone = useCallback((id: number) => {
    setFloats(prev => prev.filter(f => f.id !== id));
  }, []);

  // ─── 当前状态 ──────────────────────────────────
  const state = useMemo(() => findStateAtTime(states, currentTime), [states, currentTime]);

  // ─── HP / 护盾百分比 ──────────────────────────
  const playerHpPct = Math.max(0, Math.min(100, (state.playerHp / maxHp) * 100));
  const opponentHpPct = Math.max(0, Math.min(100, (state.opponentHp / maxHp) * 100));
  const playerShieldPct = Math.max(0, Math.min(100, (state.playerShield / maxHp) * 100));
  const opponentShieldPct = Math.max(0, Math.min(100, (state.opponentShield / maxHp) * 100));

  // ─── 补齐 9 槽 ────────────────────────────────
  const opponentCards: (AcCard | null)[] = useMemo(() => {
    const arr: (AcCard | null)[] = [];
    for (let i = 0; i < 9; i++) arr.push(opponent.handCards[i] ?? null);
    return arr;
  }, [opponent.handCards]);

  // ─── 获取某槽的浮字 ──────────────────────────
  const getFloatsForSlot = useCallback(
    (side: 'player' | 'opponent', slotIdx: number) =>
      floats.filter(f => f.side === side && f.slotIdx === slotIdx),
    [floats],
  );

  // ─── 渲染 ──────────────────────────────────────
  return (
    <div className="ac-animator">
      {/* ── 对手阵营 ──────────────────────────────── */}
      <div className="ac-animator__side ac-animator__side--opponent">
        <div className="ac-animator__header">
          <span className="ac-animator__hero">🔴 {opponent.heroName}</span>
          {opponent.isBot && <span className="ac-badge">Bot</span>}
        </div>
        <div className="ac-animator__stats">
          <div className="ac-animator__hp-bar">
            <div className="ac-animator__hp-fill" style={{ width: `${opponentHpPct}%` }} />
            <div className="ac-animator__shield-fill" style={{ width: `${opponentShieldPct}%` }} />
            <span className="ac-animator__hp-text">❤️ {Math.max(0, state.opponentHp)}/{maxHp}</span>
          </div>
          {state.opponentShield > 0 && (
            <span className="ac-animator__shield-text">🛡️ {state.opponentShield}</span>
          )}
        </div>
        <div className="ac-animator__grid">
          {opponentCards.map((card, i) => (
            <AnimatedCardSlot
              key={`opp-${i}`}
              card={card}
              currentTime={currentTime}
              floatEffects={getFloatsForSlot('opponent', i)}
              onFloatDone={handleFloatDone}
            />
          ))}
        </div>
      </div>

      {/* ── VS 分隔 ────────────────────────────────── */}
      <div className="ac-animator__vs">
        <span className="ac-animator__vs-text">⚔️ VS</span>
        <span className="ac-animator__time">⏱ {(currentTime).toFixed(1)}s / {totalTime.toFixed(1)}s</span>
      </div>

      {/* ── 玩家阵营 ──────────────────────────────── */}
      <div className="ac-animator__side ac-animator__side--player">
        <div className="ac-animator__grid">
          {playerCards.map((card, i) => (
            <AnimatedCardSlot
              key={`player-${i}`}
              card={card}
              currentTime={currentTime}
              floatEffects={getFloatsForSlot('player', i)}
              onFloatDone={handleFloatDone}
            />
          ))}
        </div>
        <div className="ac-animator__stats">
          <div className="ac-animator__hp-bar">
            <div className="ac-animator__hp-fill" style={{ width: `${playerHpPct}%` }} />
            <div className="ac-animator__shield-fill" style={{ width: `${playerShieldPct}%` }} />
            <span className="ac-animator__hp-text">❤️ {Math.max(0, state.playerHp)}/{maxHp}</span>
          </div>
          {state.playerShield > 0 && (
            <span className="ac-animator__shield-text">🛡️ {state.playerShield}</span>
          )}
        </div>
      </div>
    </div>
  );
}
