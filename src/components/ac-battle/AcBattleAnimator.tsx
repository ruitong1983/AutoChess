/**
 * ♟️ 自走棋扑克模式 — 战斗动画战场
 *
 * 用 requestAnimationFrame 驱动时间线，展示：
 * - 每张卡牌的 CD 圆环（SVG 圆弧进度）
 * - 卡牌触发时脉冲动画 + 发光
 * - 实时 HP / 护盾条更新
 * - 特效浮字（伤害/治疗/护盾值从卡牌位置飘出）
 * - 投射弹道飞弹（GSAP 抛物线弧线）
 * - 命中爆炸粒子 + 冲击特效
 * - DoT 燃烧环持续动画
 * - 屏幕震动反馈
 *
 * 🎯 打击感强化 2026-07
 * - Hit-Stop 打击停顿（命中时动画时钟冻结 80ms）
 * - 卡牌受击 Squash + Stretch 物理形变
 * - HP 双层残留条（即时跳变 + 延迟收缩）
 * - 伤害数字爆裂弹射
 * - 终结技慢动作 + 卡牌高亮
 * - 大伤害屏幕边缘红框
 */
import { useState, useEffect, useRef, useMemo, useCallback, useLayoutEffect } from 'react';
import gsap from 'gsap';
import type { AcCard } from '../../types/card.js';
import { AcEffectType } from '../../types/card.js';
import type { BattleEvent, StateSnapshot } from '../../types/golem.js';
import type { AcSnapshot } from '../../types/snapshot.js';
import type { HandCard } from '../../types/store.js';
import { getMaxSlots } from '../../stores/useAutoChessStore.js';
import { centerPadSlots } from '../../utils/padSlots.js';
import './AcBattleAnimator.scss';

// ─── 常量 ──────────────────────────────────────────────

const MAX_PARTICLES = 60;
/** Hit-Stop 持续时间（ms） */
const HIT_STOP_DURATION = 100;
/** 大伤害阈值（超过此值触发额外冲击效果） */
const BIG_HIT_THRESHOLD = 80;
/** 终结技慢放速度倍率 */
const KILL_SLOWMO_FACTOR = 0.2;
/** 终结技慢放持续时间（ms） */
const KILL_SLOWMO_DURATION = 600;

// ─── 类型 ──────────────────────────────────────────────

interface FloatEffect {
  id: number;
  slotIdx: number;
  side: 'player' | 'opponent';
  effectType: AcEffectType;
  value: number;
  createdAt: number;
}

/** 投射物配置 */
interface ProjectileConfig {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  effectType: AcEffectType;
  /** 是否是致命一击（命中时对方 HP ≤ 0） */
  isKillShot?: boolean;
  /** 命中回调 */
  onHit: () => void;
}

/** DoT 燃烧环跟踪 */
interface BurnRingEntry {
  cardId: string;
  side: 'player' | 'opponent';
  slotIdx: number;
}

export interface AcBattleAnimatorProps {
  opponent: AcSnapshot;
  playerCards: HandCard[];
  events: BattleEvent[];
  states: StateSnapshot[];
  totalTime: number;
  onComplete: () => void;
  maxHp?: number;
  playerName?: string;
}

// ─── 工具函数 ─────────────────────────────────────────

const SUIT_COLORS: Record<string, string> = {
  HEARTS: '#ff4081',
  DIAMONDS: '#40c4ff',
  SPADES: '#ff5252',
  CLUBS: '#ffab40',
};

const EFFECT_LABELS: Record<AcEffectType, { prefix: string; color: string }> = {
  [AcEffectType.HEAL]: { prefix: '+', color: '#34d399' },    // Pixel Candy 薄荷
  [AcEffectType.SHIELD]: { prefix: '+', color: '#60a5fa' },  // Pixel Candy 蓝盾
  [AcEffectType.ATTACK]: { prefix: '-', color: '#ff7a8a' },  // Pixel Candy 粉攻
  [AcEffectType.DOT]: { prefix: '🔥 ', color: '#a78bfa' },   // Pixel Candy 紫毒
  [AcEffectType.FATIGUE]: { prefix: '💥 ', color: '#f87171' }, // Pixel Candy 柔红
};

const EFFECT_ICONS: Record<AcEffectType, string> = {
  [AcEffectType.HEAL]: '❤️',
  [AcEffectType.SHIELD]: '🛡️',
  [AcEffectType.ATTACK]: '⚔️',
  [AcEffectType.DOT]: '🔥',
  [AcEffectType.FATIGUE]: '💥',
};

function getSuitColor(suit: string): string {
  return SUIT_COLORS[suit] ?? '#888';
}

function formatFloatValue(effectType: AcEffectType, value: number): string {
  const label = EFFECT_LABELS[effectType];
  return `${label.prefix}${value}`;
}

function buildSlotMap(cards: (AcCard | null)[]): Map<string, number> {
  const map = new Map<string, number>();
  cards.forEach((c, i) => {
    if (c) map.set(c.id, i);
  });
  return map;
}

function findStateAtTime(states: StateSnapshot[], time: number): StateSnapshot {
  for (let i = states.length - 1; i >= 0; i--) {
    if (states[i].time <= time) return states[i];
  }
  return states[0];
}

function getCardCenter(
  container: HTMLElement,
  cardsContainer: HTMLElement,
  cardId: string,
): { x: number; y: number } | null {
  const slotEl = cardsContainer.querySelector<HTMLElement>(`[data-card-id="${cardId}"]`);
  if (!slotEl) return null;
  const cardRect = slotEl.getBoundingClientRect();
  const containerRect = container.getBoundingClientRect();
  return {
    x: cardRect.left - containerRect.left + cardRect.width / 2,
    y: cardRect.top - containerRect.top + cardRect.height / 2,
  };
}

function getHpBarCenter(
  container: HTMLElement,
  panel: HTMLElement | null,
): { x: number; y: number } | null {
  if (!panel) return null;
  const hpBar = panel.querySelector<HTMLElement>('.ac-hud__hp-bar, .ac-hp-bar');
  if (!hpBar) return null;
  const barRect = hpBar.getBoundingClientRect();
  const containerRect = container.getBoundingClientRect();
  return {
    x: barRect.left - containerRect.left + barRect.width / 2,
    y: barRect.top - containerRect.top + barRect.height / 2,
  };
}

// ─── 子组件：卡牌 CD 圆环 ─────────────────────────────

function CdRing({ progress, suit, cd }: { progress: number; suit: string; cd: number }) {
  const r = 22;
  const circumference = 2 * Math.PI * r;
  const offset = circumference * (1 - progress);
  const color = getSuitColor(suit);

  return (
    <svg className="ac-animator__cd-ring" viewBox="0 0 54 54" aria-label={`CD ${(cd * (1 - progress)).toFixed(1)}s`}>
      <circle cx="27" cy="27" r={r} fill="none" stroke="rgba(0,0,0,0.25)" strokeWidth="4" />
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
  hasBurnRing,
  onFloatDone,
}: {
  card: AcCard | null;
  currentTime: number;
  floatEffects: FloatEffect[];
  hasBurnRing: boolean;
  onFloatDone: (id: number) => void;
}) {
  const imgPath = useMemo(() => card ? getCardImageUrl(card) : '', [card]);
  const cdProgress = card ? (currentTime % card.number) / card.number : 0;

  return (
    <div className="ac-animator__slot" data-card-id={card?.id ?? ''}>
      {card ? (
        <>
          {hasBurnRing && <div className="ac-burn-ring" />}
          <img
            className="ac-animator__card-img"
            src={imgPath}
            alt={`${card.suit} ${card.number}`}
            draggable={false}
            loading="lazy"
          />
          {/* 星级辉光提示 */}
          {card.rank >= 4 && <div className="ac-animator__rank-glow" />}
          {card.rank >= 8 && <div className="ac-animator__rank-glow ac-animator__rank-glow--rainbow" />}

          <CdRing progress={cdProgress} suit={card.suit} cd={card.number} />
          {floatEffects.map(fl => (
            <div
              key={fl.id}
              className={`ac-animator__float type-${fl.effectType} ${Math.abs(fl.value) >= BIG_HIT_THRESHOLD ? 'is-critical' : ''}`}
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

// ─── 特效系统函数 ────────────────────────────────────

let _projectileIdSeq = 0;

function fireProjectile(
  container: HTMLElement,
  config: ProjectileConfig,
): number {
  const id = ++_projectileIdSeq;
  const el = document.createElement('div');
  el.className = `ac-projectile type-${config.effectType}${config.isKillShot ? ' is-kill-shot' : ''}`;
  el.style.left = `${config.fromX}px`;
  el.style.top = `${config.fromY}px`;
  el.style.setProperty('--proj-color', EFFECT_LABELS[config.effectType]?.color ?? '#fff');
  container.appendChild(el);

  const dx = config.toX - config.fromX;
  const dy = config.toY - config.fromY;
  const arcHeight = -Math.max(60, Math.abs(dy) * 0.6);

  // 致命一击飞行更慢（慢动作感）
  const duration = config.isKillShot ? 0.6 : 0.3 + Math.random() * 0.1;

  const rotations: Record<string, number> = {
    [AcEffectType.ATTACK]: 0.5,
    [AcEffectType.HEAL]: 1,
    [AcEffectType.SHIELD]: 0.8,
    [AcEffectType.DOT]: 1.5,
    [AcEffectType.FATIGUE]: 0.2,
  };
  const totalRotation = rotations[config.effectType] ?? 1;

  const tl = gsap.timeline({
    onComplete: () => {
      el.remove();
      config.onHit();
    },
  });

  // 飞行
  tl.to(el, {
    x: dx,
    y: dy,
    duration,
    ease: 'power2.in',
    onUpdate: function () {
      const p = this.progress();
      const arc = Math.sin(p * Math.PI) * (-arcHeight);
      const rot = p * 360 * totalRotation;
      const scale = 1 - p * 0.3;
      el.style.transform = `translateY(${arc}px) rotate(${rot}deg) scale(${scale})`;
    },
  });

  // 末端缩小
  tl.to(el, {
    opacity: 0.4,
    duration: 0.05,
    ease: 'power2.out',
  }, `-=${0.05}`);

  // 兜底清理
  setTimeout(() => {
    if (el.parentNode) el.remove();
  }, 2000);

  return id;
}

function spawnParticles(
  container: HTMLElement,
  x: number,
  y: number,
  effectType: AcEffectType,
  count = 8,
  isCritical = false,
): void {
  const color = EFFECT_LABELS[effectType]?.color ?? '#fff';
  const actualCount = isCritical ? Math.min(count * 2, MAX_PARTICLES) : Math.min(count, Math.floor(MAX_PARTICLES / 3));

  for (let i = 0; i < actualCount; i++) {
    const particle = document.createElement('div');
    particle.className = `ac-particle type-${effectType}${isCritical ? ' is-critical' : ''}`;
    particle.style.left = `${x}px`;
    particle.style.top = `${y}px`;
    particle.style.setProperty('--p-color', color);
    container.appendChild(particle);

    const angle = (2 * Math.PI / actualCount) * i + (Math.random() - 0.5) * 0.5;
    const distance = isCritical ? 40 + Math.random() * 70 : 25 + Math.random() * 45;
    const size = isCritical ? 4 + Math.random() * 6 : 3 + Math.random() * 4;
    particle.style.width = `${size}px`;
    particle.style.height = `${size}px`;

    gsap.to(particle, {
      x: Math.cos(angle) * distance,
      y: Math.sin(angle) * distance - 10,
      opacity: 0,
      scale: 0,
      duration: isCritical ? 0.5 + Math.random() * 0.3 : 0.35 + Math.random() * 0.25,
      ease: 'power2.out',
      delay: Math.random() * 0.05,
      onComplete: () => {
        if (particle.parentNode) particle.remove();
      },
    });
  }

  setTimeout(() => {
    const leftovers = container.querySelectorAll('.ac-particle');
    leftovers.forEach(p => {
      if (p.parentNode === container) p.remove();
    });
  }, 2000);
}

function spawnHitEffect(
  container: HTMLElement,
  x: number,
  y: number,
  effectType: AcEffectType,
  isCritical = false,
): void {
  // 闪光（致命一击更大更亮）
  const flash = document.createElement('div');
  flash.className = `ac-hit-flash${isCritical ? ' is-critical' : ''}`;
  flash.style.left = `${x}px`;
  flash.style.top = `${y}px`;
  container.appendChild(flash);
  setTimeout(() => { if (flash.parentNode) flash.remove(); }, isCritical ? 700 : 500);

  // 星爆
  const color = EFFECT_LABELS[effectType]?.color ?? '#fff';
  const star = document.createElement('div');
  star.className = `ac-hit-starburst${isCritical ? ' is-critical' : ''}`;
  star.style.left = `${x}px`;
  star.style.top = `${y}px`;
  star.style.setProperty('--burst-color', color);
  container.appendChild(star);
  setTimeout(() => { if (star.parentNode) star.remove(); }, isCritical ? 900 : 600);

  // 类型专属特效
  let hitEl: HTMLElement | null = null;
  switch (effectType) {
    case AcEffectType.ATTACK:
      hitEl = document.createElement('div');
      hitEl.className = `ac-hit-slash${isCritical ? ' is-critical' : ''}`;
      hitEl.style.left = `${x}px`;
      hitEl.style.top = `${y}px`;
      break;
    case AcEffectType.HEAL:
      hitEl = document.createElement('div');
      hitEl.className = 'ac-hit-heal-wave';
      hitEl.style.left = `${x}px`;
      hitEl.style.top = `${y}px`;
      break;
    case AcEffectType.SHIELD:
      hitEl = document.createElement('div');
      hitEl.className = 'ac-hit-shield';
      hitEl.style.left = `${x}px`;
      hitEl.style.top = `${y}px`;
      break;
    case AcEffectType.DOT:
      hitEl = document.createElement('div');
      hitEl.className = 'ac-hit-fire';
      hitEl.style.left = `${x}px`;
      hitEl.style.top = `${y}px`;
      break;
  }
  if (hitEl) {
    container.appendChild(hitEl);
    setTimeout(() => { if (hitEl!.parentNode) hitEl!.remove(); }, isCritical ? 900 : 600);
  }
}

function screenShake(element: HTMLElement, intensity = 5, isCritical = false): void {
  const repeats = isCritical ? 10 : 5;
  const duration = isCritical ? 0.04 : 0.03;
  gsap.fromTo(element,
    { x: 0 },
    {
      x: intensity,
      duration,
      repeat: repeats,
      yoyo: true,
      ease: 'power1.inOut',
      clearProps: 'x',
    }
  );
}

/**
 * 🎯 卡牌受击形变 — Squash + Stretch
 * 让卡牌像有物理质量一样被击中后压缩、弹回
 */
function squashCard(cardsContainer: HTMLElement, cardId: string, isCritical = false): void {
  const slot = cardsContainer.querySelector<HTMLElement>(`[data-card-id="${cardId}"]`);
  if (!slot) return;

  // 杀死正在进行的动画
  gsap.killTweensOf(slot, 'scaleX,scaleY,filter');

  const squashDuration = isCritical ? 0.06 : 0.08;
  const recoverDuration = isCritical ? 0.5 : 0.35;

  // Phase 1: 瞬间压扁 (squash)
  gsap.set(slot, { transformOrigin: 'center center' });
  gsap.to(slot, {
    scaleX: 1.2,
    scaleY: 0.8,
    duration: squashDuration,
    ease: 'power2.in',
    onComplete: () => {
      // Phase 2: 弹性恢复 + 略微过冲
      gsap.to(slot, {
        scaleX: 1.05,
        scaleY: 0.95,
        duration: recoverDuration * 0.3,
        ease: 'power2.out',
        onComplete: () => {
          gsap.to(slot, {
            scaleX: 1,
            scaleY: 1,
            duration: recoverDuration * 0.7,
            ease: 'elastic.out(1, 0.3)',
          });
        },
      });
    },
  });

  // 受击同时脉冲红色
  gsap.fromTo(slot, {
    filter: 'brightness(1)',
  }, {
    filter: 'brightness(1.8) saturate(1.5)',
    duration: 0.05,
    ease: 'none',
    onComplete: () => {
      gsap.to(slot, {
        filter: 'brightness(1) saturate(1)',
        duration: 0.25,
        ease: 'power2.out',
      });
    },
  });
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
  playerName = '玩家',
}: AcBattleAnimatorProps) {
  // ─── 时间驱动 ──────────────────────────────────
  const [currentTime, setCurrentTime] = useState(0);
  const animRef = useRef<number>(0);
  const startRef = useRef<number>(0);
  /** 🎯 Hit-Stop: 累计暂停时间（ms） */
  const pauseTotalRef = useRef(0);
  /** 🎯 Hit-Stop: 当前正在进行的暂停量（ms） */
  const pendingHitStopRef = useRef(0);
  /** 🎯 终结技慢放状态 */
  const slowMoRef = useRef<{ remaining: number; factor: number } | null>(null);
  /** 🎯 强制渲染 tick（hit-stop 时仍触发渲染） */
  const [tick, setTick] = useState(0);

  // ─── 浮字集合 ──────────────────────────────────
  const [floats, setFloats] = useState<FloatEffect[]>([]);
  const floatIdRef = useRef(0);
  const processedRef = useRef(new Set<number>());

  // ─── GSAP refs ─────────────────────────────────
  const playerCardsRef = useRef<HTMLDivElement>(null);
  const opponentCardsRef = useRef<HTMLDivElement>(null);
  const oppPanelRef = useRef<HTMLDivElement>(null);
  const playerPanelRef = useRef<HTMLDivElement>(null);
  const vsRef = useRef<HTMLDivElement>(null);
  const fxContainerRef = useRef<HTMLDivElement>(null);
  const battleContainerRef = useRef<HTMLDivElement>(null);
  const hasAnimatedRef = useRef(false);

  // ─── 🎯 冲击覆盖层（Hit-Stop 时闪白/红）───────────
  const [impactFlash, setImpactFlash] = useState<{
    visible: boolean;
    isCritical: boolean;
    side: 'player' | 'opponent';
  }>({ visible: false, isCritical: false, side: 'opponent' });
  const impactFlashTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ─── 🎯 屏幕边缘红框（大伤害）────────────────────
  const [screenEdgeDanger, setScreenEdgeDanger] = useState(false);
  const screenEdgeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ─── DoT 燃烧环跟踪 ────────────────────────────
  const [burnRings, setBurnRings] = useState<BurnRingEntry[]>([]);
  const burnRingSetRef = useRef(new Set<string>());

  // ─── prefers-reduced-motion ────────────────────
  const prefersReducedMotion = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    prefersReducedMotion.current = mq.matches;
    const handler = (e: MediaQueryListEvent) => { prefersReducedMotion.current = e.matches; };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // ─── 触发脉冲跟踪 ────────────────────────────
  const lastTriggerCycles = useRef(new Map<string, number>());

  // ─── 疲劳状态 ──────────────────────────────────
  const [isFatigue, setIsFatigue] = useState(false);
  const [fatigueFloats, setFatigueFloats] = useState<{ id: number; value: number }[]>([]);

  // ─── 🎯 HP 残留跟踪 ──────────────────────────
  // ghost HP：大伤害时缓慢收缩，制造"伤害残留感"
  const [ghostPlayerHp, setGhostPlayerHp] = useState(maxHp);
  const [ghostOpponentHp, setGhostOpponentHp] = useState(maxHp);
  const ghostPlayerRef = useRef(maxHp);
  const ghostOpponentRef = useRef(maxHp);
  const prevRealPlayerHp = useRef(maxHp);
  const prevRealOpponentHp = useRef(maxHp);
  const ghostTweenRef = useRef<gsap.core.Tween | null>(null);

  // ─── 🎯 终结技状态 ──────────────────────────
  const [killShotActive, setKillShotActive] = useState(false);
  const [killShotWinner, setKillShotWinner] = useState<'player' | 'opponent'>('player');

  // ─── 居中补齐 9 槽 ────────────────────────────
  const oppMaxSlots = getMaxSlots(opponent.day);
  const opponentCards = useMemo(
    () => centerPadSlots(opponent.handCards, oppMaxSlots),
    [opponent.handCards, oppMaxSlots],
  );

  // ─── 卡牌位置映射 ───────────────────────────
  const playerSlotMap = useMemo(() => buildSlotMap(playerCards), [playerCards]);
  const opponentSlotMap = useMemo(() => buildSlotMap(opponentCards), [opponentCards]);

  // ─── GSAP 入场序列（卡牌弹射入场）────────────────
  useLayoutEffect(() => {
    if (hasAnimatedRef.current) return;
    hasAnimatedRef.current = true;

    if (opponentCardsRef.current) {
      const oppCards = opponentCardsRef.current.querySelectorAll<HTMLDivElement>('.ac-animator__slot');
      if (oppCards.length) {
        gsap.fromTo(oppCards,
          { y: -60, opacity: 0, scale: 0.85 },
          { y: 0, opacity: 1, scale: 1, duration: 0.5, stagger: 0.05, ease: 'back.out(1.7)', clearProps: 'transform' }
        );
      }
    }

    if (playerCardsRef.current) {
      const playerSlots = playerCardsRef.current.querySelectorAll<HTMLDivElement>('.ac-animator__slot');
      if (playerSlots.length) {
        gsap.fromTo(playerSlots,
          { y: 60, opacity: 0, scale: 0.85 },
          { y: 0, opacity: 1, scale: 1, duration: 0.5, stagger: 0.05, ease: 'back.out(1.7)', clearProps: 'transform' }
        );
      }
    }

    if (vsRef.current) {
      gsap.fromTo(vsRef.current,
        { scale: 0.5, opacity: 0 },
        { scale: 1, opacity: 1, duration: 0.4, ease: 'back.out(2)', delay: 0.3 }
      );
    }
  }, []);

  // ─── 触发脉冲动画 ─────────────────────────────
  useEffect(() => {
    if (currentTime < 0.5 || prefersReducedMotion.current) return;

    const fireTrigger = (
      card: AcCard,
      containerRef: React.RefObject<HTMLDivElement | null>,
      side: 'player' | 'opponent',
    ) => {
      const cdProgress = (currentTime % card.number) / card.number;
      if (cdProgress >= 0.05) return;

      const cycle = Math.floor(currentTime / card.number);
      const lastCycle = lastTriggerCycles.current.get(card.id) ?? -1;
      if (cycle <= lastCycle) return;
      lastTriggerCycles.current.set(card.id, cycle);

      const slotEl = containerRef.current?.querySelector<HTMLElement>(`[data-card-id="${card.id}"]`);
      if (!slotEl) return;

      const tl = gsap.timeline();

      tl.to(slotEl, {
        scale: 1.15,
        duration: 0.1,
        ease: 'power2.out',
        boxShadow: '0 0 20px rgba(255,255,255,0.3)',
      })
      .to(slotEl, {
        scale: 1,
        boxShadow: 'none',
        duration: 0.5,
        ease: 'elastic.out(1, 0.4)',
      });

      // 对方触发卡牌时抖动对应的对方面板（双向）
      const shakenPanel = side === 'player' ? oppPanelRef.current : playerPanelRef.current;
      if (shakenPanel) {
        tl.to(shakenPanel, { x: 5, duration: 0.035 }, '-=0.35')
        .to(shakenPanel, { x: -5, duration: 0.035 })
        .to(shakenPanel, { x: 4, duration: 0.035 })
        .to(shakenPanel, { x: -4, duration: 0.035 })
        .to(shakenPanel, { x: 3, duration: 0.035 })
        .to(shakenPanel, { x: -3, duration: 0.035 })
        .to(shakenPanel, { x: 0, duration: 0.035 });
      }
    };

    playerCards.forEach(card => { if (card) fireTrigger(card, playerCardsRef, 'player'); });
    opponentCards.forEach(card => { if (card) fireTrigger(card, opponentCardsRef, 'opponent'); });
  }, [currentTime, playerCards, opponentCards]);

  // ─── 胜利/失败庆祝动画 ─────────────────────────
  const celebrationPlayedRef = useRef(false);

  useEffect(() => {
    if (currentTime < totalTime || celebrationPlayedRef.current) return;
    if (prefersReducedMotion.current) return;
    celebrationPlayedRef.current = true;

    const finalState = states[states.length - 1];
    const playerWon = finalState.opponentHp <= 0 || finalState.playerHp > finalState.opponentHp;

    const playerSlots = playerCardsRef.current?.querySelectorAll<HTMLElement>('.ac-animator__slot');
    const oppSlots = opponentCardsRef.current?.querySelectorAll<HTMLElement>('.ac-animator__slot');

    if (playerWon) {
      // 胜利：卡牌弹跳庆祝
      if (playerSlots) {
        gsap.fromTo(playerSlots,
          { y: 0 },
          { y: -18, duration: 0.25, stagger: 0.06, ease: 'power2.out', yoyo: true, repeat: 2, clearProps: 'transform' }
        );
      }
      // 赢家辉光
      if (playerCardsRef.current) {
        gsap.to(playerCardsRef.current, {
          filter: 'brightness(1.1) drop-shadow(0 0 12px rgba(255,215,0,0.4))',
          duration: 0.5,
        });
      }
      // 输家暗淡
      if (oppSlots) {
        gsap.to(oppSlots, {
          opacity: 0.4,
          filter: 'grayscale(0.6) brightness(0.6)',
          duration: 0.4,
          stagger: 0.04,
          ease: 'power2.out',
        });
      }
    } else {
      if (playerSlots) {
        gsap.to(playerSlots, {
          opacity: 0.35,
          filter: 'grayscale(0.7) brightness(0.5)',
          duration: 0.5,
          stagger: 0.04,
          ease: 'power2.out',
        });
      }
      if (oppSlots) {
        gsap.fromTo(oppSlots,
          { filter: 'brightness(1)' },
          { filter: 'brightness(1.25)', duration: 0.2, stagger: 0.03, yoyo: true, repeat: 1, ease: 'power2.out' }
        );
      }
    }
  }, [currentTime, totalTime, states, playerCards, opponentCards]);

  // ─── 🎯 动画循环（带 Hit-Stop + Slow-Mo 支持）────
  useEffect(() => {
    startRef.current = 0;
    pauseTotalRef.current = 0;
    pendingHitStopRef.current = 0;
    slowMoRef.current = null;
    processedRef.current.clear();

    const animate = (ts: number) => {
      if (startRef.current === 0) startRef.current = ts;

      let rawElapsed = ts - startRef.current;

      // 处理 Hit-Stop：将 hit-stop 时间计入暂停
      if (pendingHitStopRef.current > 0) {
        const consumeMs = Math.min(16, pendingHitStopRef.current);
        pendingHitStopRef.current -= consumeMs;
        pauseTotalRef.current += consumeMs;
      }

      // 处理终结技慢动作
      if (slowMoRef.current) {
        slowMoRef.current.remaining -= 16;
        if (slowMoRef.current.remaining <= 0) {
          slowMoRef.current = null;
        } else {
          // 慢放：给 pause 添加额外时间，使 simTime 推进变慢
          const slowExtra = 16 * (1 - slowMoRef.current.factor);
          pauseTotalRef.current += slowExtra;
        }
      }

      const adjustedElapsed = rawElapsed - pauseTotalRef.current;
      const simTime = Math.min(Math.max(0, adjustedElapsed) / 1000, totalTime);
      setCurrentTime(simTime);
      setTick(t => t + 1); // 强制渲染（用于 hit-stop 时的覆盖层动画）

      if (simTime < totalTime) {
        animRef.current = requestAnimationFrame(animate);
      } else {
        setCurrentTime(totalTime);
        setTimeout(() => onComplete(), 300);
      }
    };

    animRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animRef.current);
    // 排除 tick — tick 只用于强制渲染，不是依赖
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalTime, onComplete]);

  // ─── 🎯 触发 Hit-Stop ───────────────────────
  const triggerHitStop = useCallback((durationMs = HIT_STOP_DURATION, isCritical = false, hitSide: 'player' | 'opponent' = 'opponent') => {
    if (prefersReducedMotion.current) return;

    pendingHitStopRef.current = Math.max(pendingHitStopRef.current, durationMs);

    // 冲击覆盖层
    if (impactFlashTimeoutRef.current) clearTimeout(impactFlashTimeoutRef.current);
    setImpactFlash({ visible: true, isCritical, side: hitSide });
    impactFlashTimeoutRef.current = setTimeout(() => {
      setImpactFlash({ visible: false, isCritical: false, side: 'opponent' });
    }, durationMs);
  }, []);

  // ─── 🎯 屏幕边缘红框 ─────────────────────────
  const triggerScreenEdgeDanger = useCallback(() => {
    if (prefersReducedMotion.current) return;
    if (screenEdgeTimeoutRef.current) clearTimeout(screenEdgeTimeoutRef.current);
    setScreenEdgeDanger(true);
    screenEdgeTimeoutRef.current = setTimeout(() => {
      setScreenEdgeDanger(false);
    }, 400);
  }, []);

  // ─── 当前状态 ──────────────────────────────────
  const state = useMemo(() => findStateAtTime(states, currentTime), [states, currentTime]);

  // ─── HP / 护盾百分比 ──────────────────────────
  const playerHpPct = Math.max(0, Math.min(100, (state.playerHp / maxHp) * 100));
  const opponentHpPct = Math.max(0, Math.min(100, (state.opponentHp / maxHp) * 100));
  const playerShieldPct = Math.max(0, Math.min(100, (state.playerShield / maxHp) * 100));
  const opponentShieldPct = Math.max(0, Math.min(100, (state.opponentShield / maxHp) * 100));
  const ghostPlayerPct = Math.max(0, Math.min(100, (ghostPlayerHp / maxHp) * 100));
  const ghostOpponentPct = Math.max(0, Math.min(100, (ghostOpponentHp / maxHp) * 100));

  // ─── 🎯 Ghost HP 动画 ─────────────────────────
  // 当 real HP 下降时，ghost HP 缓慢收缩追赶上（残留感）
  useEffect(() => {
    const realPlayerHp = state.playerHp;
    const realOpponentHp = state.opponentHp;

    // 玩家 HP
    if (realPlayerHp < prevRealPlayerHp.current) {
      // 受到伤害：ghost 延迟追赶上
      ghostTweenRef.current?.kill();
      const startVal = ghostPlayerRef.current;
      const endVal = realPlayerHp;
      const obj = { val: startVal };
      ghostTweenRef.current = gsap.to(obj, {
        val: endVal,
        duration: 0.5,
        ease: 'power2.out',
        onUpdate: () => {
          ghostPlayerRef.current = obj.val;
          setGhostPlayerHp(obj.val);
        },
      });
    } else if (realPlayerHp > prevRealPlayerHp.current) {
      // 治疗：ghost 立即跟上
      ghostPlayerRef.current = realPlayerHp;
      setGhostPlayerHp(realPlayerHp);
    }
    prevRealPlayerHp.current = realPlayerHp;

    // 对手 HP
    if (realOpponentHp < prevRealOpponentHp.current) {
      ghostTweenRef.current?.kill();
      const startVal = ghostOpponentRef.current;
      const endVal = realOpponentHp;
      const obj = { val: startVal };
      ghostTweenRef.current = gsap.to(obj, {
        val: endVal,
        duration: 0.5,
        ease: 'power2.out',
        onUpdate: () => {
          ghostOpponentRef.current = obj.val;
          setGhostOpponentHp(obj.val);
        },
      });
    } else if (realOpponentHp > prevRealOpponentHp.current) {
      ghostOpponentRef.current = realOpponentHp;
      setGhostOpponentHp(realOpponentHp);
    }
    prevRealOpponentHp.current = realOpponentHp;
  }, [state.playerHp, state.opponentHp]);

  // ─── 按时间线处理事件 ─────────────────────────
  useEffect(() => {
    const fxContainer = fxContainerRef.current;
    const battleContainer = battleContainerRef.current;

    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (ev.time <= currentTime && !processedRef.current.has(i)) {
        processedRef.current.add(i);

        // ── 疲劳事件 ──────────────────────────
        if (ev.cardId === 'fatigue') {
          if (!isFatigue) setIsFatigue(true);
          const id = ++floatIdRef.current;
          setFatigueFloats(prev => [...prev, { id, value: ev.effectValue }]);

          if (fxContainer && !prefersReducedMotion.current) {
            const containerRect = fxContainer.getBoundingClientRect();
            const fireFatigue = () => {
              const fromX = Math.random() * containerRect.width;
              const fromY = -20;
              const toX = containerRect.width / 2 + (Math.random() - 0.5) * 100;
              const toY = containerRect.height / 2;
              fireProjectile(fxContainer, {
                fromX, fromY, toX, toY,
                effectType: AcEffectType.FATIGUE,
                onHit: () => {
                  spawnParticles(fxContainer, toX, toY, AcEffectType.FATIGUE, 6);
                },
              });
            };
            fireFatigue();
            setTimeout(fireFatigue, 200);
          }
          continue;
        }

        // 确定卡牌 slot 索引
        let slotIdx: number | undefined;
        const sourceSide = ev.source;
        if (sourceSide === 'player') {
          slotIdx = playerSlotMap.get(ev.cardId);
        } else {
          slotIdx = opponentSlotMap.get(ev.cardId);
        }
        if (slotIdx == null) continue;

        // 判断是否大伤害
        const isBigHit = Math.abs(ev.effectValue) >= BIG_HIT_THRESHOLD;

        // 判断是否是致命一击（造成的伤害使对方 HP ≤ 0）
        const isKillShot = (() => {
          if (ev.effectType !== AcEffectType.ATTACK && ev.effectType !== AcEffectType.DOT) return false;
          const targetHp = sourceSide === 'player' ? state.opponentHp : state.playerHp;
          return targetHp <= 0;
        })();

        // --- 浮字 ---
        const id = ++floatIdRef.current;
        setFloats(prev => [...prev, {
          id, slotIdx, side: sourceSide,
          effectType: ev.effectType,
          value: ev.effectValue,
          createdAt: currentTime,
        }]);

        // --- 特效系统（非 reduced-motion） ---
        if (fxContainer && !prefersReducedMotion.current) {
          const sourceCardsEl = sourceSide === 'player' ? playerCardsRef.current : opponentCardsRef.current;
          const targetCardsEl = sourceSide === 'player' ? opponentCardsRef.current : playerCardsRef.current;

          const sourcePos = sourceCardsEl && fxContainer
            ? getCardCenter(fxContainer, sourceCardsEl, ev.cardId)
            : null;

          let targetType: 'enemy' | 'self' | null = null;
          switch (ev.effectType) {
            case AcEffectType.ATTACK:
            case AcEffectType.DOT:
              targetType = 'enemy';
              break;
            case AcEffectType.HEAL:
            case AcEffectType.SHIELD:
              targetType = 'self';
              break;
          }

          if (sourcePos && targetType) {
            let targetPos: { x: number; y: number } | null = null;

            if (targetType === 'enemy' && targetCardsEl) {
              const firstTarget = targetCardsEl.querySelector<HTMLElement>('.ac-animator__slot .ac-animator__card-img');
              if (firstTarget) {
                const targetSlot = firstTarget.closest<HTMLElement>('.ac-animator__slot');
                if (targetSlot) {
                  const tRect = targetSlot.getBoundingClientRect();
                  const cRect = fxContainer.getBoundingClientRect();
                  targetPos = {
                    x: tRect.left - cRect.left + tRect.width / 2,
                    y: tRect.top - cRect.top + tRect.height / 3,
                  };
                }
              }
            } else if (targetType === 'self' && fxContainer) {
              const hpPos = getHpBarCenter(fxContainer, sourceSide === 'player' ? battleContainer : oppPanelRef.current);
              if (hpPos) targetPos = hpPos;
            }

            if (targetPos) {
              // 发射投射物
              fireProjectile(fxContainer, {
                fromX: sourcePos.x,
                fromY: sourcePos.y,
                toX: targetPos.x,
                toY: targetPos.y,
                effectType: ev.effectType,
                isKillShot,
                onHit: () => {
                  // 🎯 Hit-Stop（攻击/DoT 命中时停顿）
                  if (ev.effectType === AcEffectType.ATTACK || ev.effectType === AcEffectType.DOT) {
                    triggerHitStop(isKillShot ? 160 : isBigHit ? 120 : HIT_STOP_DURATION, isKillShot || isBigHit, sourceSide === 'player' ? 'opponent' : 'player');
                  }

                  // 🎯 屏幕边缘红框（大伤害攻击）
                  if (isBigHit && ev.effectType === AcEffectType.ATTACK) {
                    triggerScreenEdgeDanger();
                  }

                  // 命中爆炸
                  spawnHitEffect(fxContainer, targetPos!.x, targetPos!.y, ev.effectType, isKillShot || isBigHit);

                  // 粒子
                  const particleCount =
                    isKillShot ? 20 :
                    ev.effectType === AcEffectType.ATTACK ? 10 :
                    ev.effectType === AcEffectType.DOT ? 8 :
                    ev.effectType === AcEffectType.SHIELD ? 6 : 4;
                  spawnParticles(fxContainer, targetPos!.x, targetPos!.y, ev.effectType, particleCount, isKillShot || isBigHit);

                  // 屏幕震动
                  if ((ev.effectType === AcEffectType.ATTACK || ev.effectType === AcEffectType.DOT) && battleContainer) {
                    screenShake(battleContainer, isKillShot ? 8 : 4, isKillShot || isBigHit);
                  }

                  // 🎯 卡牌受击形变 (Squash)
                  if ((ev.effectType === AcEffectType.ATTACK || ev.effectType === AcEffectType.DOT) && targetCardsEl) {
                    const targetSideCards = sourceSide === 'player' ? opponentCards : playerCards;
                    for (const tc of targetSideCards) {
                      if (tc) {
                        squashCard(targetCardsEl, tc.id, isKillShot || isBigHit);
                        break;
                      }
                    }
                  }

                  // 🎯 终结技特效
                  if (isKillShot) {
                    setKillShotActive(true);
                    setKillShotWinner(sourceSide);

                    // 慢动作
                    slowMoRef.current = { remaining: KILL_SLOWMO_DURATION, factor: KILL_SLOWMO_FACTOR };

                    // 胜利方卡牌高亮
                    const winnerCardsEl = sourceSide === 'player' ? playerCardsRef.current : opponentCardsRef.current;
                    if (winnerCardsEl) {
                      gsap.to(winnerCardsEl.querySelectorAll('.ac-animator__slot'), {
                        filter: 'brightness(1.3) drop-shadow(0 0 16px rgba(255,215,0,0.6))',
                        duration: 0.3,
                        ease: 'power2.out',
                      });
                    }

                    // 输家暗淡 + 下坠
                    const loserCardsEl = sourceSide === 'player' ? opponentCardsRef.current : playerCardsRef.current;
                    if (loserCardsEl) {
                      gsap.to(loserCardsEl.querySelectorAll('.ac-animator__slot'), {
                        opacity: 0.3,
                        filter: 'grayscale(0.8) brightness(0.4)',
                        y: 20,
                        duration: 0.6,
                        stagger: 0.05,
                        ease: 'power2.in',
                      });
                    }
                  }
                },
              });
            }
          }

          // 攻击震动对手面板
          if (ev.effectType === AcEffectType.ATTACK && oppPanelRef.current) {
            screenShake(oppPanelRef.current, isKillShot ? 6 : 3, !!isKillShot);
          }

          // 🎯 治疗/护盾效果不用 squah，改用"充盈"动画
          if ((ev.effectType === AcEffectType.HEAL || ev.effectType === AcEffectType.SHIELD) && sourceCardsEl) {
            const sourceSlot = sourceCardsEl.querySelector<HTMLElement>(`[data-card-id="${ev.cardId}"]`);
            if (sourceSlot) {
              gsap.fromTo(sourceSlot,
                { boxShadow: '0 0 0px rgba(255,255,255,0)' },
                {
                  boxShadow: `0 0 ${isBigHit ? 30 : 18}px ${EFFECT_LABELS[ev.effectType]?.color}40`,
                  duration: 0.3,
                  ease: 'power2.out',
                  onComplete: () => {
                    gsap.to(sourceSlot, {
                      boxShadow: 'none',
                      duration: 0.5,
                      ease: 'power2.out',
                    });
                  },
                }
              );
            }
          }
        }

        // --- DoT 燃烧环管理 ---
        if (ev.effectType === AcEffectType.DOT && !burnRingSetRef.current.has(ev.cardId)) {
          burnRingSetRef.current.add(ev.cardId);
          setBurnRings(prev => [...prev, { cardId: ev.cardId, side: sourceSide, slotIdx }]);
        }
      }
    }
  }, [currentTime, events, playerSlotMap, opponentSlotMap, isFatigue, playerCards, opponentCards,
      state.playerHp, state.opponentHp, triggerHitStop, triggerScreenEdgeDanger]);

  // ─── 浮字过期清理 ──────────────────────────────
  const handleFloatDone = useCallback((id: number) => {
    setFloats(prev => prev.filter(f => f.id !== id));
  }, []);

  const handleFatigueFloatDone = useCallback((id: number) => {
    setFatigueFloats(prev => prev.filter(f => f.id !== id));
  }, []);

  const slotHasBurnRing = useCallback((side: 'player' | 'opponent', slotIdx: number): boolean => {
    return burnRings.some(br => br.side === side && br.slotIdx === slotIdx);
  }, [burnRings]);

  // ─── 获取某槽的浮字 ──────────────────────────
  const getFloatsForSlot = useCallback(
    (side: 'player' | 'opponent', slotIdx: number) =>
      floats.filter(f => f.side === side && f.slotIdx === slotIdx),
    [floats],
  );

  // ─── 渲染 ──────────────────────────────────────
  return (
    <div
      className={`ac-center__shop-layout ac-center__shop-layout--battle${screenEdgeDanger ? ' ac-edge-danger' : ''}${killShotActive ? ' ac-kill-shot' : ''}`}
      ref={battleContainerRef}
    >
      {/* 🎯 冲击覆盖层（Hit-Stop 时闪烁） */}
      {impactFlash.visible && (
        <div
          className={`ac-impact-flash ${impactFlash.isCritical ? 'is-critical' : ''} side-${impactFlash.side}`}
          onAnimationEnd={() => {
            // 由 CSS animation 完成后自动消除
          }}
        />
      )}

      {/* 🎯 终结技横幅 */}
      {killShotActive && (
        <div className="ac-kill-shot-banner">
          <div className="ac-kill-shot-banner__text" key={tick}>
            {killShotWinner === 'player' ? '⚡ 致命一击!' : '💀 被击杀!'}
          </div>
        </div>
      )}

      {/* 特效叠加层 */}
      <div className="ac-animator__fx-container" ref={fxContainerRef} />

      {/* ── 对手阵营 ───────────────────────── */}
      <div className="ac-center__shop-area">
        <div className="ac-battle-panel" ref={oppPanelRef}>
          <div className="ac-battle-panel__hero">
            <span>🔴 {opponent.heroName}</span>
            {opponent.isBot && <span className="ac-badge">Bot</span>}
          </div>
          <div className="ac-hp-bar">
            {/* 🎯 Ghost 残留条（伤害后缓慢收缩） */}
            <div className="ac-hp-ghost" style={{ width: `${ghostOpponentPct}%` }} />
            <div className="ac-hp-fill" style={{ width: `${opponentHpPct}%` }} />
            <div className="ac-shield-fill" style={{ width: `${opponentShieldPct}%` }} />
            <span className="ac-hp-text">
              ❤️ {Math.round(Math.max(0, state.opponentHp))}/{maxHp}
              {state.opponentShield > 0 && (
                <span className="ac-hp-shield"> 🛡️+{state.opponentShield}</span>
              )}
            </span>
          </div>
          <div className="ac-battle-cards" ref={opponentCardsRef}>
            {opponentCards.map((card, i) => (
              <AnimatedCardSlot
                key={`opp-${i}`}
                card={card}
                currentTime={currentTime}
                floatEffects={getFloatsForSlot('opponent', i)}
                hasBurnRing={slotHasBurnRing('opponent', i)}
                onFloatDone={handleFloatDone}
              />
            ))}
          </div>
        </div>
      </div>

      {/* ── VS 分隔 ───────────────────────────── */}
      <div className="ac-battle-vs" ref={vsRef}>
        {isFatigue && <div className="ac-animator__fatigue-overlay" />}
        <span className="vs-text">⚔️ VS</span>
        {isFatigue && <span className="ac-animator__fatigue-label">⏰ 疲劳模式</span>}
        <span className="ac-animator__time">⏱ {(currentTime).toFixed(1)}s / {totalTime.toFixed(1)}s</span>
        {fatigueFloats.map(f => (
          <div
            key={f.id}
            className="ac-animator__fatigue-float"
            onAnimationEnd={() => handleFatigueFloatDone(f.id)}
          >
            💥 FATIGUE -{f.value}
          </div>
        ))}
      </div>

      {/* ── 玩家阵营 ──────────────────────────── */}
      <div className="ac-center__board-area">
        <div className="ac-battle-panel" ref={playerPanelRef}>
          <div className="ac-battle-cards" ref={playerCardsRef}>
            {playerCards.map((card, i) => (
              <AnimatedCardSlot
                key={`player-${i}`}
                card={card}
                currentTime={currentTime}
                floatEffects={getFloatsForSlot('player', i)}
                hasBurnRing={slotHasBurnRing('player', i)}
                onFloatDone={handleFloatDone}
              />
            ))}
          </div>
          <div className="ac-hp-bar">
            {/* 🎯 Ghost 残留条 */}
            <div className="ac-hp-ghost" style={{ width: `${ghostPlayerPct}%` }} />
            <div className="ac-hp-fill" style={{ width: `${playerHpPct}%` }} />
            <div className="ac-shield-fill" style={{ width: `${playerShieldPct}%` }} />
            <span className="ac-hp-text">
              ❤️ {Math.round(Math.max(0, state.playerHp))}/{maxHp}
              {state.playerShield > 0 && (
                <span className="ac-hp-shield"> 🛡️+{state.playerShield}</span>
              )}
            </span>
          </div>
          <div className="ac-battle-panel__hero">
            <span>🟢 {playerName}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
