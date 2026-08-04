/**
 * ♟️ 自走棋扑克模式 — 战斗动画战场
 *
 * 用 requestAnimationFrame 驱动时间线，展示：
 * - 每张卡牌的 CD 进度条（自下而上水位）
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
 * - HP 双层残留条（即时跳变 + 延迟收缩）
 * - 伤害数字爆裂弹射
 * - 终结技慢动作 + 卡牌高亮
 * - 大伤害屏幕边缘红框
 *
 * 🆕 研究驱动改进 2026-07-23
 * - ⚡ Wind-up 蓄力前摇：CD 满前卡牌脉冲发光（星级越高蓄力越早越强）
 * - ⭐ 星级差异化：脉冲/弹丸/粒子/面板风压随星级缩放（★~★★★★）
 * - ♠♥♦♣ 花色差异化命中：扫切线/上升星尘/六边形碎裂/火星升腾
 * - 🔢 伤害数字合并：同卡 0.4s 内同类连续伤害聚为大字炸出
 * - ⏱ 瀑布错帧：slot × 8ms 延迟，同时触发不扎堆
 * - 📊 战后逐卡统计面板（见 AcBattleSettlement）
 *
 * 🆕 打击感增强 2026-07-24（三层设计）
 * - Layer 1: 命中特效 ×3 放大（flash 180px / starburst 150px / slash 200px / fire 160px）
 * - Layer 1: 时间递进（flash→T+0ms, starburst→T+15ms, 粒子→T+50ms）
 * - Layer 1: 粒子散落范围扩大 3 倍（60-180px）
 * - Layer 2: 英雄面板受击闪烁（红色/金色覆盖层 `is-hit`/`is-hit-critical`）
 * - Layer 2: 方向性面板位移（攻击来源方向 → 面板 Y 轴弹性位移）
 * - Layer 2: HP overshoot 过冲（大伤害时先超过最终值再回弹）
 * - Layer 3: 方向性冲击覆盖层（linear-gradient 按攻击方向从上/下闪光）
 * - Layer 3: 冲击环（膨胀环形 shockwave，ATTACK/DOT 专属）
 * - Layer 3: 致命一击 letterbox（上下 8% 黑边电影感收缩）
 */
import { useState, useEffect, useRef, useMemo, useCallback, useLayoutEffect } from 'react';
import gsap from 'gsap';
import type { AcCard } from '../../types/card.js';
import { AcEffectType } from '../../types/card.js';
import type { HeroId } from '../../types/card.js';
import { HERO_AVATAR_URLS } from '../../config/heroes.js';
import type { BattleEvent, StateSnapshot } from '../../types/golem.js';
import type { AcSnapshot } from '../../types/snapshot.js';
import type { HandCard } from '../../types/store.js';
import { getMaxSlots } from '../../stores/useAutoChessStore.js';
import { centerPadSlots } from '../../utils/padSlots.js';
import { calcArcY } from '../../utils/animation.js';
import { SoundManager } from '../../services/sound/SoundManager.js';
import { battleFx, PIXEL_PALETTE, effectPaletteKey, posterize } from '../../services/battle-fx/index.js';
import { BattleFxCanvas } from '../../services/battle-fx/BattleFxCanvas.js';
import { detectWindowSalvo, type TriggerEntry } from '../../services/battle-fx/params.js';
import { getPixelCardUrl, getHdCardUrl } from '../../services/asset-preloader.js';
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

// ─── Wind-up 前摇配置 ────────────────────────────────
// P1: 攻击前摇 + 星级视觉差异化
// - Wind-up 允许高星卡蓄力更久（阈值更低），释放时脉冲更强
// - 投射物尺寸/粒子数量随星级缩放

/** 根据星级获取前摇开始阈值（CD 进度百分比，越低开始越早） */
export function getWindUpThreshold(rank: number): number {
  if (rank >= 8) return 0.72;  // ★★★★ 彩虹: 最后 28% CD 开始蓄力
  if (rank >= 4) return 0.80;  // ★★★ 黄金: 最后 20% CD 开始蓄力
  if (rank >= 2) return 0.86;  // ★★ 白银: 最后 14% CD 开始蓄力
  return 0.90;                  // ★ 黑铁: 最后 10% CD 开始蓄力
}

/** 根据星级获取脉冲峰值缩放 */
export function getPulseScale(rank: number): number {
  return 1.08 + (rank / 8) * 0.18; // ★: 1.10 → ★★★★: 1.26
}

/** 根据星级获取投射物尺寸缩放 */
export function getProjectileScale(rank: number): number {
  return 1 + (rank / 8) * 0.6; // ★: 1.075× → ★★★★: 1.6×
}

/** 🆕 伤害数字合并的 batch key（移到组件外避免每次渲染重建） */
export type BatchKey = `${string}|${number}|${string}`;
export function getBatchKey(slotIdx: number, side: string, eType: string): BatchKey {
  return `${side}|${slotIdx}|${eType}`;
}

// ─── 错帧常量 ──────────────────────────────────────────
// 🎯 P1 方案 B: 攻击/DoT 用 40ms，治疗/护盾用 8ms
const STAGGER_ATTACK = 0.040;
const STAGGER_SUPPORT = 0.008;

/** 是否为伤害类效果（攻击/DoT） */
function isDamageType(effectType: AcEffectType): boolean {
  return effectType === AcEffectType.ATTACK || effectType === AcEffectType.DOT;
}

/** 根据效果类型获取 slot 错帧延迟 */
function getStaggerForEffect(effectType: AcEffectType): number {
  return isDamageType(effectType) ? STAGGER_ATTACK : STAGGER_SUPPORT;
}

/** 根据花色获取 slot 错帧延迟（用于触发脉冲） */
function isAttackSuit(suit: string): boolean {
  return suit === 'spade' || suit === 'club';
}

function getStaggerForSuit(suit: string): number {
  return isAttackSuit(suit) ? STAGGER_ATTACK : STAGGER_SUPPORT;
}

/** 🆕 是否为有益效果（治疗/护盾/HoT — 从头像左侧往左飘） */
function isPositiveEffect(effectType: AcEffectType): boolean {
  return effectType === AcEffectType.HEAL ||
    effectType === AcEffectType.SHIELD ||
    effectType === AcEffectType.HOT_TICK;
}

// ─── 类型 ──────────────────────────────────────────────

/** 🆕 头像区浮动数字（替代旧卡牌浮字 + HP 条跳伤） */
interface HeroFloat {
  id: number;
  targetSide: 'player' | 'opponent';
  effectType: AcEffectType;
  value: number;
  isBatched?: boolean;
  shielded?: boolean;
  isCritical?: boolean;
  // 🎲 随机飘散参数（生成时一次确定，CSS animation 通过 custom props 消费）
  floatX: number;   // 水平漂移终点 (px)  — 有益负数(左) / 有害正数(右)
  floatY: number;   // 垂直漂移终点 (px)  — 始终负值(向上飘)
  floatRot: number; // 终点旋转 (deg)
  delay: number;    // 微延迟 (s)
  duration: number; // 动画时长 (s)
}

/** 投射物配置 */
interface ProjectileConfig {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  effectType: AcEffectType;
  /** 卡牌星级（用于尺寸缩放） */
  rank: number;
  /** 🆕 slot 微偏移延迟（秒），用于错帧瀑布式呈现 */
  slotDelay?: number;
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
  /** 玩家所选英雄 ID（用于显示猫脸头像） */
  playerHeroId?: HeroId;
}

// ─── 工具函数 ─────────────────────────────────────────

const EFFECT_LABELS: Record<AcEffectType, { prefix: string; color: string }> = {
  [AcEffectType.HEAL]: { prefix: '+', color: '#34d399' },    // Pixel Candy 薄荷
  [AcEffectType.SHIELD]: { prefix: '+', color: '#60a5fa' },  // Pixel Candy 蓝盾
  [AcEffectType.ATTACK]: { prefix: '-', color: '#ff7a8a' },  // Pixel Candy 粉攻
  [AcEffectType.DOT]: { prefix: '🔥 ', color: '#a78bfa' },   // Pixel Candy 紫毒
  [AcEffectType.DOT_TICK]: { prefix: '', color: '' },         // 不显示动画
  [AcEffectType.HEAL_HOT]: { prefix: '', color: '' },          // 不显示动画
  [AcEffectType.HOT_TICK]: { prefix: '', color: '' },          // 不显示动画
  [AcEffectType.FATIGUE]: { prefix: '💥 ', color: '#f87171' }, // Pixel Candy 柔红
  [AcEffectType.CHARGE]: { prefix: '', color: '' },            // 🎯 充能（驱动水位线，不显示浮字）
};

const EFFECT_ICONS: Record<AcEffectType, string> = {
  [AcEffectType.HEAL]: '❤️',
  [AcEffectType.SHIELD]: '🛡️',
  [AcEffectType.ATTACK]: '⚔️',
  [AcEffectType.DOT]: '🔥',
  [AcEffectType.DOT_TICK]: '',
  [AcEffectType.HEAL_HOT]: '',
  [AcEffectType.HOT_TICK]: '',
  [AcEffectType.FATIGUE]: '💥',
  [AcEffectType.CHARGE]: '⚡',
};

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

/**
 * 🎯 获取英雄面板中心位置（头像区/名字区）
 * 用于 ATTACK/DOT 投射物落点 — 攻击打的是"英雄"，不是卡牌
 */
function getHeroPanelCenter(
  container: HTMLElement,
  panel: HTMLElement | null,
): { x: number; y: number } | null {
  if (!panel) return null;
  const heroArea = panel.querySelector<HTMLElement>('.ac-battle-panel__hero');
  const target = heroArea ?? panel;
  const rect = target.getBoundingClientRect();
  const containerRect = container.getBoundingClientRect();
  return {
    x: rect.left - containerRect.left + rect.width / 2,
    y: rect.top - containerRect.top + rect.height / 2,
  };
}

// ─── 子组件：卡牌 CD 进度条（自下而上水位）─────────────

function CdProgressBar({ progress, cd, side, rank }: { progress: number; cd: number; side: 'player' | 'opponent'; rank: number }) {
  /* 星级水位线类型 */
  const rankTier =
    rank >= 8 ? 'rainbow' :
    rank >= 4 ? 'gold' :
    rank >= 2 ? 'silver' :
    'black';

  return (
    <div
      className={`ac-animator__cd-bar side-${side} ac-animator__cd-bar--${rankTier}`}
      style={{ '--cd-progress': progress } as React.CSSProperties}
      aria-label={`CD ${(cd * (1 - progress)).toFixed(1)}s`}
    >
      <div className="ac-animator__cd-bar-fill" />
      {/* 水位接近底部/顶部时才显示秒数，避免填充物遮挡 */}
      {progress < 0.15 && (
        <span className="ac-animator__cd-bar-text">{cd}s</span>
      )}
    </div>
  );
}

// ─── 子组件：单张卡牌动画槽 ──────────────────────────

const SUIT_SYMBOL: Record<string, string> = {
  heart: '♥', diamond: '♦', spade: '♠', club: '♣',
};

const SUIT_COLOR: Record<string, string> = {
  heart: '#ff7a8a', diamond: '#60a5fa', spade: '#1c1c2a', club: '#34d399',
};

/** 数值 → 文件名中的数字字符串 */
function numToStr(n: number): string {
  const map: Record<number, string> = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
  return map[n] ?? String(n);
}

/** 花色枚举值 → 复数形式文件名片段 */
function suitToPlural(suit: string): string {
  const map: Record<string, string> = {
    heart: 'hearts', diamond: 'diamonds', spade: 'spades', club: 'clubs',
  };
  return map[suit] ?? suit;
}

/**
 * 🖼️ 卡牌图片 URL 状态机（与 AcCardSlot 保持同一素材链）
 *
 * 战斗回放必须使用与全游戏统一的"像素卡"素材：
 *   0 = 像素卡 + 星级边框（首选）
 *   1 = 像素卡 + 无边框（星级边框加载失败时降级）
 *   2 = HD 卡 + 无边框（像素卡不可用时降级）
 *   3 = 文本渲染（全部失败，由组件 showCardImg 控制）
 */
export function getAnimatedCardImageUrl(card: AcCard, fallbackLevel: number): string {
  const numStr = numToStr(card.number);
  const suitStr = suitToPlural(card.suit);
  switch (fallbackLevel) {
    case 0:
      return getPixelCardUrl(numStr, suitStr, card.rank);
    case 1:
      return getPixelCardUrl(numStr, suitStr);
    default:
      return getHdCardUrl(numStr, suitStr);
  }
}

function AnimatedCardSlot({
  card,
  currentTime,
  hasBurnRing,
  side,
  chargeOffset = 0,
}: {
  card: AcCard | null;
  currentTime: number;
  hasBurnRing: boolean;
  side: 'player' | 'opponent';
  /** 🎯 孤注一掷: A 累计充能偏移量（s），使水位线提前上冲 */
  chargeOffset?: number;
}) {
  // 🖼️ 图片加载状态机: 0=pixel_ranked → 1=pixel → 2=hd → 3=fallback_text
  //    素材链与 AcCardSlot 对齐：像素卡优先，HD 仅作降级
  const [imgFallback, setImgFallback] = useState(0);
  const cardImgSrc = card ? getAnimatedCardImageUrl(card, imgFallback) : '';
  const showCardImg = imgFallback < 3;

  // 🎯 孤注一掷: 充能偏移使水位线提前上冲（(t+offset)%n 在 charge 瞬间跳升 1/n）
  const cdProgress = card ? ((currentTime + chargeOffset) % card.number) / card.number : 0;

  // 🆕 Wind-up: CD 即将转满时进入蓄力状态
  const windUpThreshold = card ? getWindUpThreshold(card.rank) : 1;
  const isWindingUp = card !== null && cdProgress >= windUpThreshold && cdProgress < 0.98;

  // 🆕 Wind-up 花色颜色（使蓄力辉光匹配卡牌花色）
  const suitColorVar = card
    ? `var(--color-${card.suit === 'diamond' ? 'diamond' : card.suit === 'heart' ? 'heart' : card.suit === 'spade' ? 'spade' : 'club'})`
    : '#fff';

  return (
    <div
      className={`ac-animator__slot${isWindingUp ? ' is-winding-up' : ''}${cardImgSrc.includes('cards_extracted') ? ' is-pixel' : ''}`}
      data-card-id={card?.id ?? ''}
      data-rank={card?.rank ?? 1}
      style={card ? { '--suit-color': suitColorVar } as React.CSSProperties : undefined}
    >
      {card ? (
        <>
          {hasBurnRing && <div className="ac-burn-ring" />}
          {!showCardImg ? (
            <div className="ac-animator__card-fallback" style={{ '--suit-color': SUIT_COLOR[card.suit] ?? '#888' } as React.CSSProperties}>
              <span className="ac-animator__card-fallback-suit">{SUIT_SYMBOL[card.suit] ?? '?'}</span>
              <span className="ac-animator__card-fallback-num">{String(card.number)}</span>
            </div>
          ) : (
          <img
            className="ac-animator__card-img"
            src={cardImgSrc}
            alt={`${card.suit} ${card.number}`}
            draggable={false}
            onLoad={() => { /* 图片加载成功，保持当前 fallback 层级 */ }}
            onError={() => setImgFallback(prev => prev < 3 ? prev + 1 : prev)}
          />
          )}
          {/* 星级辉光 — 全星级按强度区分 */}
          <div className={`ac-animator__rank-glow${card.rank >= 8 ? ' ac-animator__rank-glow--rainbow' : card.rank >= 4 ? ' ac-animator__rank-glow--gold' : card.rank >= 2 ? ' ac-animator__rank-glow--silver' : ''}`} />

          <CdProgressBar progress={cdProgress} cd={card.number} side={side} rank={card.rank} />
          {/* 镜面光效果 */}
          <div className={`ac-animator__shine shine-${card.rank}`} />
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

  // 🆕 星级尺寸缩放（由 GSAP onUpdate 处理 scale）
  const rankScale = getProjectileScale(config.rank) * (config.isKillShot ? 1.3 : 1);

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
    delay: config.slotDelay ?? 0, // 🆕 slot 瀑布式错帧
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
      const arc = calcArcY(p, arcHeight);
      const rot = p * 360 * totalRotation;
      const scale = rankScale * (1 - p * 0.3);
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
    const distance = isCritical ? 100 + Math.random() * 80 : 60 + Math.random() * 80;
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

/**
 * 🎯 星爆 → 花色 Emoji（♠💥 ♥❤️ ♦🛡️ ♣☠️），随机时间/位置/旋转
 * 独立函数：GPU 路径（battleFx.ready）与 DOM 兜底路径共用 —— starburst emoji 始终留 DOM
 */
function spawnStarburst(
  container: HTMLElement,
  x: number,
  y: number,
  effectType: AcEffectType,
  isCritical = false,
): void {
  const STAR_EMOJI: Partial<Record<AcEffectType, string>> = {
    [AcEffectType.ATTACK]: '💥',
    [AcEffectType.HEAL]: '❤️',
    [AcEffectType.SHIELD]: '🛡️',
    [AcEffectType.DOT]: '☠️',
  };
  const starEmoji = STAR_EMOJI[effectType];
  if (starEmoji) {
    const randDelay = 8 + Math.random() * 28;         // 8~36ms
    const offsetX = (Math.random() - 0.5) * 24;        // ±12px
    const offsetY = (Math.random() - 0.5) * 16;        // ±8px
    const randScale = 0.85 + Math.random() * 0.3;      // 0.85~1.15
    const randRotate = (Math.random() - 0.5) * 30;     // ±15deg
    setTimeout(() => {
      const star = document.createElement('div');
      star.className = `ac-hit-starburst${isCritical ? ' is-critical' : ''}`;
      star.textContent = starEmoji;
      star.style.left = `${x + offsetX}px`;
      star.style.top = `${y + offsetY}px`;
      star.style.setProperty('--emoji-scale', String(randScale));
      star.style.setProperty('--emoji-rotate', `${randRotate}deg`);
      container.appendChild(star);
      setTimeout(() => { if (star.parentNode) star.remove(); }, isCritical ? 900 : 600);
    }, randDelay);
  }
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

  // 🎯 星爆 → 花色 Emoji（独立函数 spawnStarburst，GPU/DOM 路径共用）
  spawnStarburst(container, x, y, effectType, isCritical);

  // 类型专属特效（P2 强化：每个花色有独一无二的形状标识）
  let hitEl: HTMLElement | null = null;

  switch (effectType) {
    case AcEffectType.ATTACK: {
      // ♠ 攻击 — 斜线斩击（菱形环 + 扫切线）
      hitEl = document.createElement('div');
      hitEl.className = `ac-hit-slash${isCritical ? ' is-critical' : ''}`;
      hitEl.style.left = `${x}px`;
      hitEl.style.top = `${y}px`;

      // 额外斩击线 — 方向性扫切，视觉独特于其他三色
      const trail = document.createElement('div');
      trail.className = `ac-slash-trail${isCritical ? ' is-critical' : ''}`;
      trail.style.left = `${x}px`;
      trail.style.top = `${y}px`;
      trail.style.setProperty('--trail-rotation', `${Math.random() > 0.5 ? 50 : -40}deg`);
      container.appendChild(trail);
      setTimeout(() => { if (trail.parentNode) trail.remove(); }, isCritical ? 600 : 400);
      break;
    }

    case AcEffectType.HEAL: {
      // ♥ 治疗 — 波形扩散 + 上升星尘（6 颗光点飘升）
      hitEl = document.createElement('div');
      hitEl.className = 'ac-hit-heal-wave';
      hitEl.style.left = `${x}px`;
      hitEl.style.top = `${y}px`;

      // 额外星尘粒子（光点飘升）
      for (let s = 0; s < 6; s++) {
        const spark = document.createElement('div');
        spark.className = `ac-heal-sparkle${isCritical ? ' is-critical' : ''}`;
        spark.style.left = `${x + (Math.random() - 0.5) * 44}px`;
        spark.style.top = `${y}px`;
        spark.style.animationDelay = `${0.05 + s * 0.07}s`;
        spark.style.setProperty('--spark-offset', `${(Math.random() - 0.5) * 30}px`);
        container.appendChild(spark);
        setTimeout(() => { if (spark.parentNode) spark.remove(); }, 1200);
      }
      break;
    }

    case AcEffectType.SHIELD: {
      // ♦ 护盾 — 六边形屏障展开 + 碎裂
      hitEl = document.createElement('div');
      hitEl.className = `ac-hit-shield${isCritical ? ' is-critical' : ''}`;
      hitEl.style.left = `${x}px`;
      hitEl.style.top = `${y}px`;

      // 六边形碎块（4 片飞散）
      for (let f = 0; f < 4; f++) {
        const frag = document.createElement('div');
        frag.className = 'ac-shield-fragment';
        const angle = (Math.PI / 2) * f + Math.random() * 0.5;
        frag.style.left = `${x}px`;
        frag.style.top = `${y}px`;
        frag.style.setProperty('--frag-x', `${Math.cos(angle) * (30 + Math.random() * 20)}px`);
        frag.style.setProperty('--frag-y', `${Math.sin(angle) * (30 + Math.random() * 20)}px`);
        frag.style.animationDelay = `${0.15 + f * 0.04}s`;
        container.appendChild(frag);
        setTimeout(() => { if (frag.parentNode) frag.remove(); }, 1000);
      }
      break;
    }

    case AcEffectType.DOT: {
      // ♣ DoT — 火焰爆燃 + 火星升腾（4 颗火星飘散）
      hitEl = document.createElement('div');
      hitEl.className = `ac-hit-fire${isCritical ? ' is-critical' : ''}`;
      hitEl.style.left = `${x}px`;
      hitEl.style.top = `${y}px`;

      // 火星升腾
      for (let e = 0; e < 5; e++) {
        const ember = document.createElement('div');
        ember.className = 'ac-dot-ember';
        ember.style.left = `${x + (Math.random() - 0.5) * 30}px`;
        ember.style.top = `${y}px`;
        ember.style.animationDelay = `${0.1 + e * 0.06}s`;
        ember.style.setProperty('--ember-drift', `${(Math.random() - 0.5) * 40}px`);
        container.appendChild(ember);
        setTimeout(() => { if (ember.parentNode) ember.remove(); }, 1000);
      }
      break;
    }
  }

  // 🎯 冲击环（仅有害类型 ATTACK/DOT）
  if (effectType === AcEffectType.ATTACK || effectType === AcEffectType.DOT) {
    const ringColor = EFFECT_LABELS[effectType]?.color ?? '#fff';
    const ring = document.createElement('div');
    ring.className = `ac-impact-ring${isCritical ? ' is-critical' : ''}`;
    ring.style.left = `${x}px`;
    ring.style.top = `${y}px`;
    ring.style.setProperty('--ring-color', ringColor);
    container.appendChild(ring);
    setTimeout(() => { if (ring.parentNode) ring.remove(); }, 400);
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

/** 🎥 致命一击 letterbox 效果 */
function showLetterbox(container: HTMLElement): void {
  const viewH = window.innerHeight;
  const barH = viewH * 0.08;

  const topBar = document.createElement('div');
  topBar.className = 'ac-letterbox-top';
  topBar.style.height = '0px';
  container.appendChild(topBar);

  const bottomBar = document.createElement('div');
  bottomBar.className = 'ac-letterbox-bottom';
  bottomBar.style.height = '0px';
  container.appendChild(bottomBar);

  gsap.to(topBar, { height: barH, duration: 0.3, ease: 'power2.out' });
  gsap.to(bottomBar, { height: barH, duration: 0.3, ease: 'power2.out' });

  setTimeout(() => {
    gsap.to(topBar, { height: 0, duration: 1, ease: 'power2.in', onComplete: () => topBar.remove() });
    gsap.to(bottomBar, { height: 0, duration: 1, ease: 'power2.in', onComplete: () => bottomBar.remove() });
  }, 800);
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
  playerHeroId,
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

  // ─── 🆕 头像区浮动数字集合（替代旧卡牌浮字 + HP 条跳伤）───
  const [heroFloats, setHeroFloats] = useState<HeroFloat[]>([]);
  const floatIdRef = useRef(0);
  const processedRef = useRef(new Set<number>());
  /** 🎯 孤注一掷: A 累计充能偏移量（每 charge 事件 +1s → 水位线上冲/提前触发） */
  const chargeOffsetsRef = useRef(new Map<string, number>());

  // ─── GSAP refs ─────────────────────────────────
  const playerCardsRef = useRef<HTMLDivElement>(null);
  const opponentCardsRef = useRef<HTMLDivElement>(null);
  const oppPanelRef = useRef<HTMLDivElement>(null);
  const playerPanelRef = useRef<HTMLDivElement>(null);
  const vsRef = useRef<HTMLDivElement>(null);
  const fxContainerRef = useRef<HTMLDivElement>(null);
  const battleContainerRef = useRef<HTMLDivElement>(null);
  const hasAnimatedRef = useRef(false);

  // 🆕 伤害数字合并跟踪（同一卡牌 0.4s 内同类型伤害累加）
  const BATCH_WINDOW = 0.4;
  interface BatchEntry { floatId: number; accumulated: number; expireTime: number; }
  const batchMapRef = useRef(new Map<BatchKey, BatchEntry>());

  // ─── 🎯 冲击覆盖层（Hit-Stop 时闪白/红）───────────
  const [impactFlash, setImpactFlash] = useState<{
    visible: boolean;
    isCritical: boolean;
    side: 'player' | 'opponent';
    effectType: AcEffectType | null;
  }>({ visible: false, isCritical: false, side: 'opponent', effectType: null });
  const impactFlashTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ─── 🎯 屏幕边缘红框（大伤害）────────────────────
  const [screenEdgeDanger, setScreenEdgeDanger] = useState(false);
  const screenEdgeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ─── DoT 燃烧环跟踪 ────────────────────────────
  const [burnRings, setBurnRings] = useState<BurnRingEntry[]>([]);
  const burnRingSetRef = useRef(new Set<string>());

  // 🆕 生成头像区浮动数字（含随机飘散参数）
  const createHeroFloat = useCallback((p: {
    targetSide: 'player' | 'opponent';
    effectType: AcEffectType;
    value: number;
    isBatched?: boolean;
    shielded?: boolean;
    isCritical?: boolean;
  }): HeroFloat => {
    const isPos = isPositiveEffect(p.effectType);
    const baseDrift = 40 + Math.random() * 50;
    return {
      id: ++floatIdRef.current,
      targetSide: p.targetSide,
      effectType: p.effectType,
      value: p.value,
      isBatched: p.isBatched,
      shielded: p.shielded,
      isCritical: p.isCritical,
      floatX: isPos ? -baseDrift : baseDrift,
      floatY: -(10 + Math.random() * 30),
      floatRot: (Math.random() - 0.5) * 30,
      delay: Math.random() * 0.08,
      duration: 0.9 + Math.random() * 0.4,
    };
  }, []);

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

  // ─── K1：窗口齐射触发日志 + 防重放 ──────────────
  // 只记 ATTACK/DOT/HEAL/SHIELD 四类触发；主事件循环已用 processedRef 去重 → 每事件只推一次
  const triggerLogRef = useRef<TriggerEntry[]>([]);
  const lastSalvoRef = useRef<string | null>(null);

  // ─── 疲劳状态 ──────────────────────────────────
  const [isFatigue, setIsFatigue] = useState(false);

  // 🆕 疲劳倒计时：找到第一个实际疲劳伤害事件的时间
  const fatigueStartTime = useMemo(() => {
    for (const ev of events) {
      if (ev.cardId === 'fatigue' && ev.effectValue > 0) {
        return ev.time;
      }
    }
    return Infinity;
  }, [events]);
  const timeToFatigue = fatigueStartTime - currentTime;
  const showFatigueCountdown = timeToFatigue > 0 && timeToFatigue <= 5;

  // 🆕 K4 疲劳噪点+暗角：isFatigue 变化时切换全屏噪声 quad（GPU ready 前 noise() 为 no-op）
  useEffect(() => {
    if (prefersReducedMotion.current) return;
    battleFx.noise({ active: isFatigue, tint: [200, 60, 60] });
  }, [isFatigue]);

  // ─── 🎯 HP 残留跟踪 ──────────────────────────
  // ghost HP：大伤害时缓慢收缩，制造"伤害残留感"
  const [ghostPlayerHp, setGhostPlayerHp] = useState(maxHp);
  const [ghostOpponentHp, setGhostOpponentHp] = useState(maxHp);
  const ghostPlayerRef = useRef(maxHp);
  const ghostOpponentRef = useRef(maxHp);
  const prevRealPlayerHp = useRef(maxHp);
  const prevRealOpponentHp = useRef(maxHp);
  const ghostTweenRef = useRef<gsap.core.Tween | null>(null);
  /** 🎯 HP overshoot 进行中标记 — 防止 ghost useEffect 与 overshoot tween 冲突 */
  const isOvershootingRef = useRef(false);

  // ─── 🎯 终结技状态 ──────────────────────────
  const [killShotActive, setKillShotActive] = useState(false);
  const [killShotWinner, setKillShotWinner] = useState<'player' | 'opponent'>('player');
  /** 终结技序号：每次触发 +1，用作横幅 key 重播动画（替代原每帧 tick 强制渲染） */
  const [killShotSeq, setKillShotSeq] = useState(0);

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

    // 卡牌已直接渲染在自然位置（无 GSAP 入场偏移），
    // CD 触发动画会接管后续 scale/y 变换，不与入场残留样式冲突

    if (vsRef.current) {
      gsap.fromTo(vsRef.current,
        { scale: 0.5, opacity: 0 },
        { scale: 1, opacity: 1, duration: 0.4, ease: 'back.out(2)', delay: 0.3 }
      );
    }

    // 战斗开场音效
    SoundManager.play('battle.start');
  }, []);

  // ─── 触发脉冲动画 ─────────────────────────────
  useEffect(() => {
    if (currentTime < 0.5 || prefersReducedMotion.current) return;

    const fireTrigger = (
      card: AcCard,
      containerRef: React.RefObject<HTMLDivElement | null>,
      side: 'player' | 'opponent',
      slotIdx: number, // 🆕 用于瀑布式错帧
    ) => {
      // 🎯 孤注一掷: 充能偏移使水位线提前上冲；脉冲也按偏移后的时钟对齐，
      //   保证 A 的冲锋动画在真实提前时刻发生（与水位线公式一致）
      const shifted = currentTime + (chargeOffsetsRef.current.get(`${side}:${card.id}`) ?? 0);
      const cdProgress = (shifted % card.number) / card.number;
      if (cdProgress >= 0.05) return;

      const cycle = Math.floor(shifted / card.number);
      // key 用 `side:cardId` —— 双方可能持同 id 牌（如都买 ♠A），裸 id 会跨侧吞掉触发脉冲
      const cycleKey = `${side}:${card.id}`;
      const lastCycle = lastTriggerCycles.current.get(cycleKey) ?? -1;
      if (cycle <= lastCycle) return;
      lastTriggerCycles.current.set(cycleKey, cycle);

      const slotEl = containerRef.current?.querySelector<HTMLElement>(`[data-card-id="${card.id}"]`);
      if (!slotEl) return;

      // 🆕 K5 ★★★★ 彩虹光谱柱：彩虹卡触发时在卡列中心扫过（GPU ready 才触发）
      if (card.rank >= 8 && battleFx.ready && fxContainerRef.current) {
        const r = slotEl.getBoundingClientRect();
        const cRect = fxContainerRef.current.getBoundingClientRect();
        battleFx.beam({ x: r.left - cRect.left + r.width / 2, y: r.top - cRect.top + r.height / 2, rainbow: true });
      }

      // 🆕 释放时移除 wind-up class
      slotEl.classList.remove('is-winding-up');

      // 🆕 星级差异化脉冲
      const pulseScale = getPulseScale(card.rank);
      const rankFactor = card.rank / 8;
      const glowSize = 12 + rankFactor * 30;     // ★:~15px → ★★★★:42px
      const panelShakeIntensity = 3 + rankFactor * 4; // ★:3.5 → ★★★★:7

      // CD 满提示音（极短滴声）
      SoundManager.play('battle.cdReady', { volume: 0.2 });

      // 触发音效：花色标识 + 通用触发脉冲
      const suitSfx = card.suit === 'spade' ? 'battle.attack'
        : card.suit === 'heart' ? 'battle.heal'
        : card.suit === 'diamond' ? 'battle.shield'
        : card.suit === 'club' ? 'battle.dot'
        : undefined;
      if (suitSfx) {
        SoundManager.play(suitSfx, { volume: 0.25 });
      }
      SoundManager.play('battle.cardTrigger', { volume: 0.2 });

      // 🎯 错帧方案 B: 攻击/DoT 40ms, 治疗/护盾 8ms
      const staggerDelay = slotIdx * getStaggerForSuit(card.suit);
      const tl = gsap.timeline({ delay: staggerDelay });

      // 🎯 触发冲锋：跃起攻击（y:-12）→ 弹性归位，取代原地 scale 脉冲
      tl.set(slotEl, { transformOrigin: 'center center' })
      .to(slotEl, {
        y: -12,
        scale: pulseScale,
        duration: 0.1,
        ease: 'power2.out',
        boxShadow: `0 0 ${glowSize}px rgba(255,255,255,0.45)`,
      })
      .to(slotEl, {
        y: 0,
        scale: 1,
        boxShadow: 'none',
        duration: 0.5,
        ease: 'elastic.out(1, 0.4)',
      });

      // 星级越高对方面板抖得越厉害
      const shakenPanel = side === 'player' ? oppPanelRef.current : playerPanelRef.current;
      if (shakenPanel) {
        const shakeSeq: { x: number; d: number }[] = [
          { x: panelShakeIntensity, d: 0.035 },
          { x: -panelShakeIntensity, d: 0.035 },
          { x: panelShakeIntensity * 0.8, d: 0.035 },
          { x: -panelShakeIntensity * 0.7, d: 0.035 },
          { x: panelShakeIntensity * 0.5, d: 0.035 },
          { x: 0, d: 0.035 },
        ];
        shakeSeq.forEach((s, i) => {
          tl.to(shakenPanel, { x: s.x, duration: s.d }, i === 0 ? '-=0.35' : undefined);
        });
      }

    };

    playerCards.forEach((card, idx) => { if (card) fireTrigger(card, playerCardsRef, 'player', idx); });
    opponentCards.forEach((card, idx) => { if (card) fireTrigger(card, opponentCardsRef, 'opponent', idx); });
  }, [currentTime, playerCards, opponentCards]);

  // ─── 胜利/失败庆祝动画 ─────────────────────────
  const celebrationPlayedRef = useRef(false);

  useEffect(() => {
    if (currentTime < totalTime || celebrationPlayedRef.current) return;
    if (prefersReducedMotion.current) return;
    celebrationPlayedRef.current = true;

    const finalState = states[states.length - 1];
    const playerWon = finalState.opponentHp <= 0 || finalState.playerHp > finalState.opponentHp;

    // 胜负音效
    SoundManager.play(playerWon ? 'battle.victory' : 'battle.defeat');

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

      // 🎯 BattleFX 时间同步：Hit-Stop 冻结 → 0；终结技慢放 → factor；否则 1
      battleFx.setTimeScale(pendingHitStopRef.current > 0 ? 0 : (slowMoRef.current?.factor ?? 1));

      const adjustedElapsed = rawElapsed - pauseTotalRef.current;
      const simTime = Math.min(Math.max(0, adjustedElapsed) / 1000, totalTime);
      setCurrentTime(simTime);

      if (simTime < totalTime) {
        animRef.current = requestAnimationFrame(animate);
      } else {
        setCurrentTime(totalTime);
        setTimeout(() => onComplete(), 300);
      }
    };

    animRef.current = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(animRef.current);
      // 清理所有 GSAP 动画，防止卸载后 onUpdate 回调 React state setter
      if (battleContainerRef.current) {
        gsap.killTweensOf(battleContainerRef.current.querySelectorAll('*'));
      }
    };
    // 动画循环通过 refs 读取最新值，无需全部列入依赖
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalTime, onComplete]);

  // ─── 🎯 触发 Hit-Stop ───────────────────────
  const triggerHitStop = useCallback((durationMs = HIT_STOP_DURATION, isCritical = false, hitSide: 'player' | 'opponent' = 'opponent', effectType: AcEffectType = AcEffectType.ATTACK) => {
    if (prefersReducedMotion.current) return;

    pendingHitStopRef.current = Math.max(pendingHitStopRef.current, durationMs);

    // 冲击覆盖层
    if (impactFlashTimeoutRef.current) clearTimeout(impactFlashTimeoutRef.current);
    setImpactFlash({ visible: true, isCritical, side: hitSide, effectType });
    impactFlashTimeoutRef.current = setTimeout(() => {
      setImpactFlash({ visible: false, isCritical: false, side: 'opponent', effectType: null });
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
      if (!isOvershootingRef.current) {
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
      }
    } else if (realPlayerHp > prevRealPlayerHp.current) {
      // 治疗：ghost 立即跟上
      ghostPlayerRef.current = realPlayerHp;
      setGhostPlayerHp(realPlayerHp);
    }
    prevRealPlayerHp.current = realPlayerHp;

    // 对手 HP
    if (realOpponentHp < prevRealOpponentHp.current) {
      if (!isOvershootingRef.current) {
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
      }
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
          if (!isFatigue) {
            setIsFatigue(true);
            SoundManager.play('battle.fatigue');
          }
          // 🆕 疲劳伤害数字 → 双方头像区浮字（有害→向右飘）
          setHeroFloats(prev => [...prev,
            createHeroFloat({ targetSide: 'player', effectType: AcEffectType.FATIGUE, value: ev.effectValue }),
            createHeroFloat({ targetSide: 'opponent', effectType: AcEffectType.FATIGUE, value: ev.effectValue }),
          ]);

          if (fxContainer && !prefersReducedMotion.current) {
            const containerRect = fxContainer.getBoundingClientRect();
            const fireFatigue = () => {
              const fromX = Math.random() * containerRect.width;
              const fromY = -20;
              const toX = containerRect.width / 2 + (Math.random() - 0.5) * 100;
              const toY = containerRect.height / 2;
              const handleHit = () => {
                spawnParticles(fxContainer, toX, toY, AcEffectType.FATIGUE, 6);
              };
              if (battleFx.ready) {
                battleFx.projectile({
                  from: { x: fromX, y: fromY },
                  to: { x: toX, y: toY },
                  effectType: AcEffectType.FATIGUE,
                  rank: 1,
                  slotDelay: 0,
                  isKillShot: false,
                  onHit: handleHit,
                });
              } else {
                fireProjectile(fxContainer, {
                  fromX, fromY, toX, toY,
                  effectType: AcEffectType.FATIGUE,
                  rank: 1,
                  onHit: handleHit,
                });
              }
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

        // K1 触发日志（已由 processedRef 去重）
        if ([AcEffectType.ATTACK, AcEffectType.DOT, AcEffectType.HEAL, AcEffectType.SHIELD].includes(ev.effectType)) {
          triggerLogRef.current.push({ time: ev.time, slotIdx, side: ev.source });
        }

        // 🎯 孤注一掷充能：A 的 CD 偏移 +1s → 水位线上冲（当前循环提前触发）
        //   key 用 `side:cardId` —— 双方可能持有同 id 的 A（如都是 spade-14），裸 id 会跨侧串扰
        if (ev.effectType === AcEffectType.CHARGE) {
          const key = `${sourceSide}:${ev.cardId}`;
          const prev = chargeOffsetsRef.current.get(key) ?? 0;
          chargeOffsetsRef.current.set(key, prev + (ev.effectValue || 1));

          // ⚡ 槽位充能闪光（使上冲一目了然）
          const cardsEl = sourceSide === 'player' ? playerCardsRef.current : opponentCardsRef.current;
          const chargedSlot = cardsEl?.querySelector<HTMLElement>(`[data-card-id="${ev.cardId}"]`);
          chargedSlot?.classList.add('is-charge-flash');
          setTimeout(() => chargedSlot?.classList.remove('is-charge-flash'), 500);

          continue;
        }

        // 🆕 DOT_TICK — 中毒跳伤：头像区有害浮字 + 轻面板闪烁
        if (ev.effectType === AcEffectType.DOT_TICK) {
          const targetSide = sourceSide === 'player' ? 'opponent' : 'player';
          setHeroFloats(prev => [...prev,
            createHeroFloat({ targetSide, effectType: AcEffectType.DOT_TICK, value: ev.effectValue }),
          ]);

          // 轻面板闪烁（中毒跳伤 — 比直接攻击轻）
          const hitPanel = sourceSide === 'player' ? oppPanelRef.current : playerPanelRef.current;
          if (hitPanel && !prefersReducedMotion.current) {
            hitPanel.classList.add('is-dot-tick');
            setTimeout(() => { hitPanel.classList.remove('is-dot-tick'); }, 300);
          }

          continue;
        }

        // 🆕 HOT_TICK — 缓回跳治疗：头像区有益浮字 + 绿色面板脉冲
        if (ev.effectType === AcEffectType.HOT_TICK) {
          const healSide = sourceSide; // 治疗作用于己方
          setHeroFloats(prev => [...prev,
            createHeroFloat({ targetSide: healSide, effectType: AcEffectType.HOT_TICK, value: ev.effectValue }),
          ]);

          // 轻面板闪烁（绿色治疗脉冲）
          const healPanel = sourceSide === 'player' ? playerPanelRef.current : oppPanelRef.current;
          if (healPanel && !prefersReducedMotion.current) {
            healPanel.classList.add('is-hot-tick');
            setTimeout(() => { healPanel.classList.remove('is-hot-tick'); }, 300);
          }

          continue;
        }

        // 判断是否大伤害
        const isBigHit = Math.abs(ev.effectValue) >= BIG_HIT_THRESHOLD;

        // 判断是否是致命一击（造成的伤害使对方 HP ≤ 0）
        const isKillShot = (() => {
          if (ev.effectType !== AcEffectType.ATTACK && ev.effectType !== AcEffectType.DOT) return false;
          const targetHp = sourceSide === 'player' ? state.opponentHp : state.playerHp;
          return targetHp <= 0;
        })();

        // 🛡️ 检测目标是否有护盾（伤害类命中时护盾闪烁、数字变色）
        const hasTargetShield = isDamageType(ev.effectType)
          ? (sourceSide === 'player' ? state.opponentShield : state.playerShield) > 0
          : false;

        // 🆕 伤害数字合并（同一卡牌 0.4s 内同类型累加）→ 头像区浮字
        const batchKey = getBatchKey(slotIdx, sourceSide, ev.effectType);
        const existingBatch = batchMapRef.current.get(batchKey);
        const currentSimTime = currentTime;
        // 确定浮字目标方：攻击/DoT → 对方；治疗/护盾 → 己方
        const targetSide = isDamageType(ev.effectType)
          ? (sourceSide === 'player' ? 'opponent' : 'player')
          : sourceSide;

        if (existingBatch && currentSimTime < existingBatch.expireTime) {
          // 累加到已有的浮字中
          existingBatch.accumulated += ev.effectValue;
          existingBatch.expireTime = currentSimTime + BATCH_WINDOW;

          setHeroFloats(prev => prev.map(f =>
            f.id === existingBatch!.floatId
              ? { ...f, value: existingBatch!.accumulated, isBatched: true, shielded: hasTargetShield }
              : f
          ));
        } else {
          // 创建新浮字（头像区）
          const id = ++floatIdRef.current;
          batchMapRef.current.set(batchKey, {
            floatId: id,
            accumulated: ev.effectValue,
            expireTime: currentSimTime + BATCH_WINDOW,
          });
          setHeroFloats(prev => [...prev,
            createHeroFloat({
              targetSide,
              effectType: ev.effectType,
              value: ev.effectValue,
              shielded: hasTargetShield,
              isCritical: isBigHit || isKillShot,
            }),
          ]);
        }

        // --- 特效系统（非 reduced-motion） ---
        if (fxContainer && !prefersReducedMotion.current) {
          const sourceCardsEl = sourceSide === 'player' ? playerCardsRef.current : opponentCardsRef.current;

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

            if (targetType === 'enemy') {
              // 🎯 ATTACK/DOT → 飞到对手英雄面板（头像区/名字区）
              // 攻击打的是"英雄"，不是卡牌
              const enemyPanel = sourceSide === 'player' ? oppPanelRef.current : playerPanelRef.current;
              const heroPos = getHeroPanelCenter(fxContainer, enemyPanel);
              if (heroPos) targetPos = heroPos;
            } else if (targetType === 'self' && fxContainer) {
              const hpBarPanel = sourceSide === 'player' ? playerPanelRef.current : oppPanelRef.current;
              const hpPos = getHpBarCenter(fxContainer, hpBarPanel);
              if (hpPos) targetPos = hpPos;
            }

            if (targetPos) {
              // 🆕 获取触发卡牌的星级（用于尺寸缩放）
              const sourceCardRank = (() => {
                const sourceArr = sourceSide === 'player' ? playerCards : opponentCards;
                const found = sourceArr.find(c => c && c.id === ev.cardId);
                return found?.rank ?? 1;
              })();

              // 发射投射物
              const handleHit = () => {
                  // 🎯 命中音效
                  if (isKillShot) {
                    SoundManager.play('battle.killShot');
                  } else if (isBigHit) {
                    SoundManager.play('battle.bigHit');
                  } else if (isDamageType(ev.effectType)) {
                    SoundManager.playRandom(['battle.hit', 'battle.hit', 'battle.hit', 'battle.bigHit'], { rate: { min: 0.9, max: 1.1 } });
                  }

                  // 🎯 治疗/护盾命中音效
                  if (ev.effectType === AcEffectType.HEAL) {
                    SoundManager.play('battle.heal', { volume: 0.3 });
                  }
                  if (ev.effectType === AcEffectType.SHIELD) {
                    SoundManager.play('battle.shield', { volume: 0.3 });
                  }

                  // 🎯 Hit-Stop（攻击/DoT 命中时停顿）
                  if (isDamageType(ev.effectType)) {
                    triggerHitStop(isKillShot ? 160 : isBigHit ? 120 : HIT_STOP_DURATION, isKillShot || isBigHit, sourceSide === 'player' ? 'opponent' : 'player', ev.effectType);
                  }

                  // 🎯 屏幕边缘红框（大伤害攻击）
                  if (isBigHit && ev.effectType === AcEffectType.ATTACK) {
                    triggerScreenEdgeDanger();
                  }

                  // 🛡️ 护盾吸收反馈 — 护盾条脉冲闪烁（让玩家看到盾在起作用）
                  if (hasTargetShield && isDamageType(ev.effectType)) {
                    const shieldBarEl = (sourceSide === 'player' ? oppPanelRef : playerPanelRef).current
                      ?.querySelector<HTMLElement>('.ac-shield-fill');
                    if (shieldBarEl) {
                      gsap.fromTo(shieldBarEl,
                        { filter: 'brightness(1) saturate(1)' },
                        {
                          filter: 'brightness(2.2) saturate(1.8)',
                          duration: 0.05,
                          ease: 'none',
                          onComplete: () => {
                            gsap.to(shieldBarEl, {
                              filter: 'brightness(1) saturate(1)',
                              duration: 0.25,
                              ease: 'power2.out',
                            });
                          },
                        }
                      );
                    }
                  }

                  // 🆕 粒子（数量按星级缩放）
                  const rankMult = 1 + (sourceCardRank / 8) * 0.4; // 1.05×~1.4×
                  const particleCount = Math.round(rankMult * (
                    isKillShot ? 20 :
                    ev.effectType === AcEffectType.ATTACK ? 10 :
                    ev.effectType === AcEffectType.DOT ? 8 :
                    ev.effectType === AcEffectType.SHIELD ? 6 : 4
                  ));

                  // 命中爆炸 + 粒子（GPU 就绪走 WebGL burst/flash/ring + 花色专属，否则降级 DOM）
                  if (battleFx.ready) {
                    battleFx.flash({ x: targetPos!.x, y: targetPos!.y, effectType: ev.effectType, critical: isKillShot || isBigHit });
                    if (ev.effectType === AcEffectType.ATTACK || ev.effectType === AcEffectType.DOT) {
                      battleFx.ring({ x: targetPos!.x, y: targetPos!.y, color: posterize(PIXEL_PALETTE[effectPaletteKey(ev.effectType)], 4), critical: isKillShot || isBigHit });
                    }
                    battleFx.burst({ x: targetPos!.x, y: targetPos!.y, effectType: ev.effectType, count: particleCount, critical: isKillShot || isBigHit });
                    // 🎯 花色专属形状（GPU 路径）：扫切/治疗波/六边形/火焰
                    const suitColor = (() => {
                      const c = EFFECT_LABELS[ev.effectType].color;
                      return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)] as [number, number, number];
                    })();
                    switch (ev.effectType) {
                      case AcEffectType.ATTACK: battleFx.slash({ x: targetPos!.x, y: targetPos!.y, color: suitColor, critical: isKillShot || isBigHit }); break;
                      case AcEffectType.HEAL:   battleFx.healWave({ x: targetPos!.x, y: targetPos!.y, color: suitColor, critical: isKillShot || isBigHit }); break;
                      case AcEffectType.SHIELD: battleFx.hexShield({ x: targetPos!.x, y: targetPos!.y, color: suitColor, critical: isKillShot || isBigHit }); break;
                      case AcEffectType.DOT:    battleFx.fireBurst({ x: targetPos!.x, y: targetPos!.y, color: suitColor, critical: isKillShot || isBigHit }); break;
                      default: break;
                    }
                    // 🎯 starburst emoji 始终留 DOM（GPU 路径同样渲染）
                    spawnStarburst(fxContainer, targetPos!.x, targetPos!.y, ev.effectType, isKillShot || isBigHit);
                  } else {
                    spawnHitEffect(fxContainer, targetPos!.x, targetPos!.y, ev.effectType, isKillShot || isBigHit);
                    spawnParticles(fxContainer, targetPos!.x, targetPos!.y, ev.effectType, particleCount, isKillShot || isBigHit);
                  }

                  // 屏幕震动（全局）
                  if (isDamageType(ev.effectType) && battleContainer) {
                    screenShake(battleContainer, isKillShot ? 8 : 4, isKillShot || isBigHit);
                  }

                  // 🎯 面板受击反馈 — 花色区分（ATTACK💥/DOT💀/HEAL❤️/SHIELD🛡️）
                  {
                    const impactedPanel = isDamageType(ev.effectType)
                      ? (sourceSide === 'player' ? oppPanelRef.current : playerPanelRef.current)
                      : (sourceSide === 'player' ? playerPanelRef.current : oppPanelRef.current);
                    if (impactedPanel) {
                      impactedPanel.classList.remove('is-hit-attack', 'is-hit-dot', 'is-hit-heal', 'is-hit-shield', 'is-hit-critical');
                      const suitHitClass = ev.effectType === AcEffectType.ATTACK ? 'is-hit-attack'
                        : ev.effectType === AcEffectType.DOT ? 'is-hit-dot'
                        : ev.effectType === AcEffectType.HEAL ? 'is-hit-heal'
                        : ev.effectType === AcEffectType.SHIELD ? 'is-hit-shield'
                        : '';
                      if (suitHitClass) {
                        impactedPanel.classList.add(suitHitClass);
                        if (isBigHit || isKillShot) impactedPanel.classList.add('is-hit-critical');
                        setTimeout(() => impactedPanel.classList.remove(suitHitClass, 'is-hit-critical'), 400);
                      }

                    }
                  }

                  // 🎯 方向性面板位移（仅有害类型）
                  if (isDamageType(ev.effectType)) {
                    const attackedPanel = sourceSide === 'player' ? oppPanelRef.current : playerPanelRef.current;
                    if (attackedPanel) {
                      const attackDir = sourceSide === 'player' ? 1 : -1;
                      const shiftPx = isKillShot ? 14 : isBigHit ? 10 : 8;
                      gsap.killTweensOf(attackedPanel, 'y');
                      gsap.fromTo(attackedPanel,
                        { y: 0 },
                        {
                          y: attackDir * shiftPx,
                          duration: 0.1,
                          ease: 'power2.in',
                          onComplete: () => {
                            gsap.to(attackedPanel, {
                              y: 0,
                              duration: 0.4,
                              ease: 'elastic.out(1, 0.3)',
                            });
                          },
                        }
                      );
                    }
                  }

                  // 🎯 HP overshoot: 大伤害时幽灵条先超过最终值再回弹
                  if (isBigHit && isDamageType(ev.effectType)) {
                    const isEnemySide = sourceSide === 'player';
                    const ghostRef = isEnemySide ? ghostOpponentRef : ghostPlayerRef;
                    const setGhost = isEnemySide ? setGhostOpponentHp : setGhostPlayerHp;
                    const finalHp = isEnemySide ? state.opponentHp : state.playerHp;
                    if (finalHp > 0) {
                      const overshootAmt = Math.max(1, Math.abs(ev.effectValue) * 0.1);
                      const overTarget = Math.max(0, finalHp - overshootAmt);
                      const proxy = { val: ghostRef.current };
                      gsap.killTweensOf(proxy);
                      isOvershootingRef.current = true;
                      gsap.to(proxy, {
                        val: overTarget,
                        duration: 0.1,
                        ease: 'power2.out',
                        onUpdate: () => {
                          ghostRef.current = proxy.val;
                          setGhost(proxy.val);
                        },
                        onComplete: () => {
                          isOvershootingRef.current = false;
                          // overshoot 完成后从过冲值平滑过渡到真实值
                          const recovery = { val: proxy.val };
                          gsap.to(recovery, {
                            val: finalHp,
                            duration: 0.35,
                            ease: 'power2.out',
                            onUpdate: () => {
                              ghostRef.current = recovery.val;
                              setGhost(recovery.val);
                            },
                          });
                        },
                      });
                    }
                  }

                  // 🎯 终结技特效
                  if (isKillShot) {
                    // 🎥 致命一击 letterbox
                    if (battleContainer) {
                      showLetterbox(battleContainer);
                    }

                    setKillShotActive(true);
                    setKillShotWinner(sourceSide);
                    setKillShotSeq(seq => seq + 1);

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

                    // 🆕 K3 致命一击：输家英雄面板黑色像素碎裂（GPU ready 才触发）
                    if (battleFx.ready && fxContainer) {
                      const loserPanel = sourceSide === 'player' ? oppPanelRef.current : playerPanelRef.current;
                      const hero = loserPanel?.querySelector<HTMLElement>('.ac-battle-panel__hero');
                      const target = hero ?? loserPanel;
                      if (target) {
                        const r = target.getBoundingClientRect();
                        const cRect = fxContainer.getBoundingClientRect();
                        battleFx.shatter({ x: r.left - cRect.left + r.width / 2, y: r.top - cRect.top + r.height / 2, critical: true });
                      }
                    }
                  }
                };
              if (battleFx.ready) {
                battleFx.projectile({
                  from: { x: sourcePos.x, y: sourcePos.y },
                  to: { x: targetPos.x, y: targetPos.y },
                  effectType: ev.effectType,
                  rank: sourceCardRank,
                  slotDelay: (slotIdx ?? 0) * getStaggerForEffect(ev.effectType),
                  isKillShot,
                  onHit: handleHit,
                });
              } else {
                fireProjectile(fxContainer, {
                  fromX: sourcePos.x,
                  fromY: sourcePos.y,
                  toX: targetPos.x,
                  toY: targetPos.y,
                  effectType: ev.effectType,
                  rank: sourceCardRank,
                  slotDelay: (slotIdx ?? 0) * getStaggerForEffect(ev.effectType), // 🎯 错帧方案 B
                  isKillShot,
                  onHit: handleHit,
                });
              }
            }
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
          // fx 烧环（GPU 就绪且找到卡位坐标；DOM .ac-burn-ring 仍为主层，GPU 环为增强层）
          if (battleFx.ready && fxContainer) {
            const slotEl = (sourceSide === 'player' ? playerCardsRef.current : opponentCardsRef.current)
              ?.querySelector<HTMLElement>(`[data-card-id="${ev.cardId}"]`);
            if (slotEl) {
              const r = slotEl.getBoundingClientRect();
              const cRect = fxContainer.getBoundingClientRect();
              const cx = r.left - cRect.left + r.width / 2;
              const cy = r.top - cRect.top + r.height / 2;
              battleFx.ring({ x: cx, y: cy, color: [0xa7, 0x8b, 0xfa], critical: false });
            }
          }
        }
      }
    }

    // K1 检测：每 tick 一次，同窗口只触发一次（cosmetic；Task 9 验收同窗口防重放）
    // 按阵营分别检测（各跑一次 + side 过滤）：避免 player+opponent 触发拼出错误阵营的齐射
    const cutoff = currentTime - 3;
    const recent = triggerLogRef.current.filter(t => t.time >= cutoff);
    for (const side of ['player', 'opponent'] as const) {
      const sideRecent = recent.filter(t => t.side === side);
      const salvo = detectWindowSalvo(sideRecent, getMaxSlots(opponent.day));
      const salvoKey = salvo ? `${side}:${salvo.windowStart}` : null;
      if (salvo && salvoKey !== lastSalvoRef.current && battleFx.ready && fxContainerRef.current) {
        lastSalvoRef.current = salvoKey;
        const rect = fxContainerRef.current.getBoundingClientRect();   // 只在命中时读 rect，避免每 tick 强制布局
        // 按阵营定位：用对应卡片行元素的实际位置，避免 opponent 齐射落在玩家半场
        const cardsRowEl = side === 'player' ? playerCardsRef.current : opponentCardsRef.current;
        let cy = rect.height / 2;
        let cx = ((salvo.windowStart + 2) / getMaxSlots(opponent.day)) * rect.width;
        if (cardsRowEl) {
          const rowRect = cardsRowEl.getBoundingClientRect();
          cx = rowRect.left - rect.left + ((salvo.windowStart + 2) / getMaxSlots(opponent.day)) * rowRect.width;
          cy = rowRect.top - rect.top + rowRect.height / 2;
        }
        battleFx.salvo({ windowStart: salvo.windowStart, x: cx, y: cy, side });
      }
    }
  }, [currentTime, events, playerSlotMap, opponentSlotMap, isFatigue, playerCards, opponentCards,
      state.playerHp, state.opponentHp, triggerHitStop, triggerScreenEdgeDanger]);

  // ─── 🆕 头像区浮字过期清理 ─────────────────────────
  const handleHeroFloatDone = useCallback((id: number) => {
    setHeroFloats(prev => prev.filter(f => f.id !== id));
  }, []);

  const slotHasBurnRing = useCallback((side: 'player' | 'opponent', slotIdx: number): boolean => {
    return burnRings.some(br => br.side === side && br.slotIdx === slotIdx);
  }, [burnRings]);

  // ─── 渲染 ──────────────────────────────────────
  return (
    <div
      className={`ac-center__shop-layout ac-center__shop-layout--battle${screenEdgeDanger ? ' ac-edge-danger' : ''}${killShotActive ? ' ac-kill-shot' : ''}`}
      ref={battleContainerRef}
    >
      {/* 🎯 冲击覆盖层（Hit-Stop 时闪烁，花色颜色） */}
      {impactFlash.visible && (
        <div
          className={`ac-impact-flash ${impactFlash.isCritical ? 'is-critical' : ''} side-${impactFlash.side} type-${impactFlash.effectType ?? 'ATTACK'}`}
          onAnimationEnd={() => {
            // 由 CSS animation 完成后自动消除
          }}
        />
      )}

      {/* 🎯 终结技横幅 */}
      {killShotActive && (
        <div className="ac-kill-shot-banner">
          <div className="ac-kill-shot-banner__text" key={killShotSeq}>
            {killShotWinner === 'player' ? '⚡ 致命一击!' : '💀 被击杀!'}
          </div>
        </div>
      )}

      {/* 特效叠加层（BattleFxCanvas 透明 WebGL 画布；reduced-motion/fxFallback 时内部返回 null） */}
      <div className="ac-animator__fx-container" ref={fxContainerRef}>
        <BattleFxCanvas />
      </div>

      {/* ── 对手阵营 ───────────────────────── */}
      <div className="ac-center__shop-area">
        <div className="ac-battle-panel" ref={oppPanelRef}>
          <div className="ac-battle-panel__hero">
            {opponent.heroId && HERO_AVATAR_URLS[opponent.heroId] ? (
              <img className="ac-battle-panel__hero-icon" src={HERO_AVATAR_URLS[opponent.heroId]} alt={opponent.heroName} draggable={false} onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }} />
            ) : <span>🔴</span>}
            <span>{opponent.heroName}</span>
            {opponent.isBot && <span className="ac-badge">Bot</span>}
            {/* 🆕 头像区浮动数字 — 对手方 */}
            {heroFloats.filter(f => f.targetSide === 'opponent').map(f => (
              <div
                key={f.id}
                className={`ac-hero-float ${isPositiveEffect(f.effectType) ? 'is-positive' : 'is-negative'}${f.isCritical ? ' is-critical' : ''}${f.isBatched ? ' is-batched' : ''}${f.shielded ? ' is-shielded' : ''}`}
                style={{
                  '--float-x': `${f.floatX}px`,
                  '--float-y': `${f.floatY}px`,
                  '--float-rot': `${f.floatRot}deg`,
                  '--float-delay': `${f.delay}s`,
                  '--float-duration': `${f.duration}s`,
                } as React.CSSProperties}
                onAnimationEnd={() => handleHeroFloatDone(f.id)}
              >
                <span className="ac-hero-float__icon">{EFFECT_ICONS[f.effectType]}</span>
                <span className="ac-hero-float__value">{formatFloatValue(f.effectType, f.value)}</span>
              </div>
            ))}
          </div>
          <div className="ac-hp-bar">
            {/* 🎯 Ghost 残留条（伤害后缓慢收缩） */}
            <div className="ac-hp-ghost" style={{ width: `${ghostOpponentPct}%` }} />
            <div
              className={`ac-hp-fill${(state.opponentDotStacks ?? 0) > 0 ? ' is-dot' : ''}${(state.opponentHotStacks ?? 0) > 0 ? ' is-hot' : ''}`}
              style={{ width: `${opponentHpPct}%` }}
            />
            <div className="ac-shield-fill" style={{ width: `${opponentShieldPct}%` }} />
            <span className="ac-hp-text">
              {(state.opponentHotStacks ?? 0) > 0 && (state.opponentHotHps ?? 0) > 0 && (
                <span className="ac-hot-badge">💚 +{state.opponentHotHps ?? 0}</span>
              )}
              ❤️ {Math.round(Math.max(0, state.opponentHp))}
              {state.opponentShield > 0 && (
                <span className="ac-hp-shield"> 🛡️ {state.opponentShield}</span>
              )}
              {(state.opponentDotStacks ?? 0) > 0 && (
                <span className="ac-dot-badge">☠️ -{state.opponentDotDps ?? 0}</span>
              )}
            </span>
            {/* 🆕 DOT_TICK / HOT_TICK 已迁移到头像区 */}
          </div>
          <div className="ac-battle-cards" ref={opponentCardsRef}>
            {opponentCards.map((card, i) => (
              <AnimatedCardSlot
                key={`opp-${i}`}
                card={card}
                currentTime={currentTime}
                hasBurnRing={slotHasBurnRing('opponent', i)}
                chargeOffset={card ? (chargeOffsetsRef.current.get(`opponent:${card.id}`) ?? 0) : 0}
                side="opponent"
              />
            ))}
          </div>
        </div>
      </div>

      {/* ── VS 分隔 ───────────────────────────── */}
      <div className="ac-battle-vs" ref={vsRef}>
        {isFatigue && <div className="ac-animator__fatigue-overlay" />}
        <span className="vs-text">⚔️ VS</span>
        {/* 🆕 疲劳倒计时 */}
        {showFatigueCountdown && !isFatigue && (
          <div className="ac-fatigue-countdown" key={Math.floor(timeToFatigue * 10)}>
            <span className="ac-fatigue-countdown__num">{Math.ceil(timeToFatigue)}</span>
            <span className="ac-fatigue-countdown__label">疲劳倒计时</span>
          </div>
        )}
        {isFatigue && <span className="ac-animator__fatigue-label">⏰ 疲劳模式</span>}
        {/* 🆕 疲劳数字已迁移到双方头像区 */}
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
                hasBurnRing={slotHasBurnRing('player', i)}
                chargeOffset={card ? (chargeOffsetsRef.current.get(`player:${card.id}`) ?? 0) : 0}
                side="player"
              />
            ))}
          </div>
          <div className="ac-hp-bar">
            {/* 🎯 Ghost 残留条 */}
            <div className="ac-hp-ghost" style={{ width: `${ghostPlayerPct}%` }} />
            <div
              className={`ac-hp-fill${(state.playerDotStacks ?? 0) > 0 ? ' is-dot' : ''}${(state.playerHotStacks ?? 0) > 0 ? ' is-hot' : ''}`}
              style={{ width: `${playerHpPct}%` }}
            />
            <div className="ac-shield-fill" style={{ width: `${playerShieldPct}%` }} />
            <span className="ac-hp-text">
              {(state.playerHotStacks ?? 0) > 0 && (
                <span className="ac-hot-badge">💚 +{state.playerHotHps ?? 0}</span>
              )}
              ❤️ {Math.round(Math.max(0, state.playerHp))}
              {state.playerShield > 0 && (
                <span className="ac-hp-shield"> 🛡️ {state.playerShield}</span>
              )}
              {(state.playerDotStacks ?? 0) > 0 && (
                <span className="ac-dot-badge">☠️ -{state.playerDotDps ?? 0}</span>
              )}
            </span>
            {/* 🆕 DOT_TICK / HOT_TICK 已迁移到头像区 */}
            {/* 🆕 头像区浮动数字 — 玩家方 */}
            <div className="ac-battle-panel__hero">
              {playerHeroId && HERO_AVATAR_URLS[playerHeroId] ? (
                <img className="ac-battle-panel__hero-icon" src={HERO_AVATAR_URLS[playerHeroId]} alt={playerName} draggable={false} onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }} />
              ) : <span>🟢</span>}
              <span>{playerName}</span>
              {heroFloats.filter(f => f.targetSide === 'player').map(f => (
                <div
                  key={f.id}
                  className={`ac-hero-float ${isPositiveEffect(f.effectType) ? 'is-positive' : 'is-negative'}${f.isCritical ? ' is-critical' : ''}${f.isBatched ? ' is-batched' : ''}${f.shielded ? ' is-shielded' : ''}`}
                  style={{
                    '--float-x': `${f.floatX}px`,
                    '--float-y': `${f.floatY}px`,
                    '--float-rot': `${f.floatRot}deg`,
                    '--float-delay': `${f.delay}s`,
                    '--float-duration': `${f.duration}s`,
                  } as React.CSSProperties}
                  onAnimationEnd={() => handleHeroFloatDone(f.id)}
                >
                  <span className="ac-hero-float__icon">{EFFECT_ICONS[f.effectType]}</span>
                  <span className="ac-hero-float__value">{formatFloatValue(f.effectType, f.value)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
