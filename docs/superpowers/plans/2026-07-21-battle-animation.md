# 战斗动画画面重构 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将 AcBattleAnimator 从 SVG 圆环 CD 改为大巴扎风格右侧垂直边条 CD，新增飞弹投射系统、英雄 HUD、事件日志。

**Architecture:** 创建 4 个新组件（AcBattleCard / AcBattleHud / AcProjectile / AcEventLog），重构 AcBattleAnimator 引用它们，替换 CdRing 和浮字系统。

**Tech Stack:** React 18 + TypeScript strict + CSS animations (transform/opacity only) + Apple HIG spring curves

## Global Constraints

- 所有新组件放在 `src/components/ac-battle/` 目录
- 尺寸使用 `clamp(MIN, PREFERRED, MAX)`，禁止固定 px
- 动画使用 `var(--spring)` / `var(--spring-bounce)`，禁止 `ease`/`ease-in-out`
- 避免在动画中触发 layout（仅用 transform/opacity 做动画属性）
- CD 进度用 `transform: scaleY()` + `transform-origin: bottom` 而非 `height`
- 毛玻璃：新面板使用 `--glass-bg` + `backdrop-filter: blur(var(--glass-blur))`
- 所有纯类型引用使用 `import type`
- 删除旧组件前确认无引用

---
---

### Task 1: AcBattleCard — 单张战斗卡牌（CD 右侧边条 + 触发动画）

**Files:**
- Create: `src/components/ac-battle/AcBattleCard.tsx`
- Create: `src/components/ac-battle/AcBattleCard.scss`

**Interfaces:**
- Consumes: `AcCard` (from `../../types/card.js`), `AcEffectType` + `getEffectType` (from `../../types/card.js`)
- Produces: `<AcBattleCard card={AcCard | null} cdProgress={number} justTriggered={boolean} />`

**Design:**

每张战斗卡牌由三部分组成：左侧卡牌图片区 + 右侧 CD 垂直边条 + 触发闪烁 overlay

```
┌──────────────────┬──┐
│                  │██│ ← CD 边条 8px 宽
│     ♠A ★★       │██│    自下而上填充
│                  │░░│    效果色
│                  │░░│    
└──────────────────┴──┘
```

- [ ] **Step 1: 创建 AcBattleCard.scss**

```scss
/* ─── 战斗卡牌（CD 右侧边条 + 触发动画）────────── */

.ac-battle-card {
  display: flex;
  flex-direction: row;
  align-items: stretch;
  position: relative;
  width: clamp(64px, 5vw, 90px);
  height: clamp(90px, 7vw, 126px);
  border-radius: 10px;
  overflow: hidden;
  flex-shrink: 0;

  // 触发闪烁
  &.is-triggering {
    .ac-battle-card__image {
      animation: card-trigger-flash 0.25s var(--spring-bounce);
    }
  }

  // 空位
  &.is-empty {
    border: 2px dashed rgba(255, 255, 255, 0.12);
    background: transparent;
  }
}

// 卡牌图片区域
.ac-battle-card__image {
  flex: 1;
  border-radius: 8px 0 0 8px;
  overflow: hidden;
  background: rgba(0, 0, 0, 0.2);
  display: flex;
  align-items: center;
  justify-content: center;

  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    pointer-events: none;
  }
}

// CD 右侧边条容器
.ac-battle-card__cd-bar {
  width: clamp(6px, 0.5vw, 10px);
  border-radius: 0 4px 4px 0;
  background: rgba(255, 255, 255, 0.06);
  position: relative;
  overflow: hidden;
  flex-shrink: 0;

  // 满值脉冲
  &.is-charged {
    animation: cd-bar-pulse 0.5s var(--spring) infinite;
  }
}

// CD 填充（自下而上）
.ac-battle-card__cd-fill {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 100%;
  border-radius: 0 0 4px 0;
  background: var(--cd-color, #888);
  transform: scaleY(var(--cd-progress, 0));
  transform-origin: bottom;
  transition: transform 0.08s linear;
  will-change: transform;
}

// ─── 关键帧 ────────────────────────────────────

@keyframes card-trigger-flash {
  0%   { filter: brightness(1.8); transform: scale(1.05); }
  50%  { filter: brightness(1.3); transform: scale(1.02); }
  100% { filter: brightness(1); transform: scale(1); }
}

@keyframes cd-bar-pulse {
  0%, 100% { opacity: 0.8; }
  50%      { opacity: 1; box-shadow: 0 0 8px var(--cd-color, #888); }
}
```

- [ ] **Step 2: 创建 AcBattleCard.tsx**

```tsx
/**
 * ♟️ 自走棋扑克模式 — 战斗卡牌（大巴扎风格 CD 边条）
 *
 * 右侧垂直边条自下而上填充表示 CD 进度。
 * 触发时卡牌闪烁 + 弹跳。
 */
import { useMemo } from 'react';
import type { AcCard } from '../../types/card.js';
import { AcEffectType, getEffectType } from '../../types/card.js';
import './AcBattleCard.scss';

// ─── 效果 → 边条颜色 ─────────────────────────

const EFFECT_CD_COLORS: Record<AcEffectType, string> = {
  [AcEffectType.HEAL]: '#4caf50',
  [AcEffectType.SHIELD]: '#42a5f5',
  [AcEffectType.ATTACK]: '#ef5350',
  [AcEffectType.DOT]: '#ab47bc',
};

// ─── Props ─────────────────────────────────────

export interface AcBattleCardProps {
  card: AcCard | null;
  /** CD 进度 0.0 ~ 1.0 */
  cdProgress: number;
  /** 是否刚触发 */
  justTriggered: boolean;
}

// ─── 工具 ─────────────────────────────────────

function getCardImageUrl(card: AcCard): string {
  const numMap: Record<number, string> = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
  const numStr = numMap[card.number] ?? String(card.number);
  const suitMap: Record<string, string> = { heart: 'hearts', diamond: 'diamonds', spade: 'spades', club: 'clubs' };
  return `/assets/images/cards/${numStr}_${suitMap[card.suit]}.png`;
}

function getEffectColor(card: AcCard): string {
  return EFFECT_CD_COLORS[getEffectType(card.suit)] ?? '#888';
}

// ─── 组件 ─────────────────────────────────────

export function AcBattleCard({ card, cdProgress, justTriggered }: AcBattleCardProps) {
  const clampedProgress = useMemo(() => Math.max(0, Math.min(1, cdProgress)), [cdProgress]);
  const isCharged = clampedProgress >= 0.95;

  if (!card) {
    return <div className="ac-battle-card is-empty" />;
  }

  return (
    <div className={`ac-battle-card ${justTriggered ? 'is-triggering' : ''}`}>
      {/* 卡牌图片区 */}
      <div className="ac-battle-card__image">
        <img
          src={getCardImageUrl(card)}
          alt={`${card.suit} ${card.number}`}
          draggable={false}
        />
      </div>

      {/* CD 右侧边条 */}
      <div className={`ac-battle-card__cd-bar ${isCharged ? 'is-charged' : ''}`}>
        <div
          className="ac-battle-card__cd-fill"
          style={{
            '--cd-progress': clampedProgress,
            '--cd-color': getEffectColor(card),
          } as React.CSSProperties}
        />
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Verify build**

Run: `npx tsc --noEmit`
Expected: No type errors for new files (ignore pre-existing errors)

---

### Task 2: AcBattleHud — 英雄 HUD（HP/护盾/DoT）

**Files:**
- Create: `src/components/ac-battle/AcBattleHud.tsx`
- Create: `src/components/ac-battle/AcBattleHud.scss`

**Interfaces:**
- Consumes: `AcEffectType` (from `../../types/card.js`)
- Produces: `<AcBattleHud side={"player"|"opponent"} hp={number} shield={number} maxHp={number} heroName={string} isBot={boolean} dotDps={number} dotStacks={number} flashEvent={{type: "heal"|"hurt"|"shield", value: number}} | null />`

- [ ] **Step 1: 创建 AcBattleHud.scss**

```scss
/* ─── 英雄 HUD（大巴扎风格紧凑信息栏）────────── */

.ac-hud {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
  padding: clamp(2px, 0.3vh, 6px) clamp(8px, 0.6vw, 14px);
  user-select: none;

  &__top-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-size: clamp(11px, 0.7vw, 13px);
  }

  &__hero {
    display: flex;
    align-items: center;
    gap: 6px;
    font-weight: 600;
    color: var(--color-text, #fff);
  }

  &__status {
    display: flex;
    align-items: center;
    gap: 8px;
    color: rgba(255, 255, 255, 0.7);

    // DoT 显示
    .dot-badge {
      display: flex;
      align-items: center;
      gap: 3px;
      color: #ff9100;
      font-weight: 700;
      animation: dot-burn 1s ease-in-out infinite;

      &.is-new {
        animation: dot-stack-add 0.35s var(--spring-bounce);
      }
    }

    // 护盾显示
    .shield-badge {
      display: flex;
      align-items: center;
      gap: 3px;
      color: #42a5f5;
      font-weight: 600;

      &.is-flash {
        animation: shield-flash 0.3s ease-out;
      }
    }
  }

  // ─── HP 条 ──────────────────────────────
  &__hp-bar {
    position: relative;
    height: clamp(14px, 1.2vh, 20px);
    width: 100%;
    background: rgba(0, 0, 0, 0.4);
    border-radius: 999px;
    overflow: hidden;
  }

  &__hp-fill {
    height: 100%;
    width: var(--hp-pct, 100%);
    border-radius: 999px;
    background: linear-gradient(to right, #e53935 0%, #ffa726 40%, #66bb6a 100%);
    transition: width 0.15s linear;

    // 受伤闪红
    &.is-hurt {
      animation: hp-hurt 0.3s ease-out;
    }
    // 治疗闪绿
    &.is-healed {
      animation: hp-healed 0.3s ease-out;
    }
  }

  &__hp-text {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: clamp(10px, 0.6vw, 12px);
    font-weight: 700;
    color: #fff;
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.7);
  }

  // ─── 浮动数字（飞弹命中弹出）─────────────
  &__float-number {
    position: absolute;
    font-size: clamp(18px, 1.5vw, 28px);
    font-weight: 900;
    pointer-events: none;
    z-index: 10;
    animation: float-number 0.7s var(--spring) forwards;
    text-shadow: 0 2px 8px rgba(0, 0, 0, 0.6);

    &.is-damage {
      color: #ff1744;
    }
    &.is-heal {
      color: #4caf50;
    }
    &.is-shield {
      color: #42a5f5;
    }

    &.from-top { top: -10px; left: 50%; transform: translateX(-50%); }
    &.from-bottom { bottom: -10px; left: 50%; transform: translateX(-50%); }
  }
}

// ─── 关键帧 ────────────────────────────────────

@keyframes hp-hurt {
  0%, 100% { filter: brightness(1); }
  50% { filter: brightness(1.6) saturate(2); }
}

@keyframes hp-healed {
  0%, 100% { filter: brightness(1); }
  50% { filter: brightness(1.3) hue-rotate(60deg); }
}

@keyframes dot-burn {
  0%, 100% { opacity: 0.7; }
  50% { opacity: 1; }
}

@keyframes dot-stack-add {
  0% { transform: scale(1); }
  50% { transform: scale(1.5); }
  100% { transform: scale(1); }
}

@keyframes shield-flash {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

@keyframes float-number {
  0% { opacity: 1; transform: translateX(-50%) translateY(0) scale(1); }
  60% { opacity: 1; transform: translateX(-50%) translateY(-20px) scale(1.2); }
  100% { opacity: 0; transform: translateX(-50%) translateY(-45px) scale(0.8); }
}
```

- [ ] **Step 2: 创建 AcBattleHud.tsx**

```tsx
/**
 * ♟️ 自走棋扑克模式 — 英雄 HUD
 *
 * 紧凑信息栏：HP 渐变条 + 护盾值 + DoT 状态。
 * 收到攻击/治疗时闪烁 + 浮动数字。
 */
import { useMemo, useState, useEffect, useRef, useCallback } from 'react';
import type { AcEffectType } from '../../types/card.js';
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
        <div className={`ac-hud__hp-fill ${hpFlash === 'hurt' ? 'is-hurt' : ''} ${hpFlash === 'heal' ? 'is-healed' : ''}`} style={{ '--hp-pct': `${hpPct}%` } as React.CSSProperties} />
        <span className="ac-hud__hp-text">❤️ {Math.max(0, hp)}/{maxHp}</span>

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
```

- [ ] **Step 3: Verify build**

Run: `npx tsc --noEmit`
Expected: No type errors

---

### Task 3: AcProjectile — 飞弹投射系统

**Files:**
- Create: `src/components/ac-battle/AcProjectile.tsx`
- Create: `src/components/ac-battle/AcProjectile.scss`

**Interfaces:**
- Consumes: `BattleEvent` (from `../../types/golem.js`), `AcEffectType` (from `../../types/card.js`)
- Produces: `<AcProjectileLayer events={BattleEvent[]} currentTime={number} playerCardRefs={React.RefObject[]} opponentCardRefs={React.RefObject[]} playerHudRef={React.RefObject} opponentHudRef={React.RefObject} onProjectileHit={(event, effectType) => void} />`

- [ ] **Step 1: 创建 AcProjectile.scss**

```scss
/* ─── 飞弹投射层 ────────────────────────────── */

.ac-projectile-layer {
  position: absolute;
  inset: 0;
  z-index: 50;
  pointer-events: none;
  overflow: visible;
}

.ac-projectile {
  position: fixed;
  z-index: 100;
  pointer-events: none;
  font-size: clamp(16px, 1.5vw, 24px);
  filter: drop-shadow(0 0 6px currentColor);
  animation: projectile-fly 0.25s var(--spring) forwards;

  &.type-heal { color: #4caf50; }
  &.type-shield { color: #42a5f5; }
  &.type-attack { color: #ef5350; }
  &.type-dot { color: #ab47bc; }
}

@keyframes projectile-fly {
  0% {
    transform: translate(0, 0) scale(1);
    opacity: 1;
  }
  85% {
    opacity: 1;
  }
  100% {
    transform: translate(var(--dx), var(--dy)) scale(0.3);
    opacity: 0;
  }
}
```

- [ ] **Step 2: 创建 AcProjectile.tsx**

```tsx
/**
 * ♟️ 自走棋扑克模式 — 飞弹投射系统
 *
 * 当卡牌触发时，从卡牌位置飞出一个 icon 到目标英雄 HUD。
 * 使用 position:fixed + CSS transform 实现 GPU 加速弹道。
 */
import { useState, useRef, useEffect, useCallback } from 'react';
import type { BattleEvent } from '../../types/golem.js';
import { AcEffectType } from '../../types/card.js';
import './AcProjectile.scss';

// ─── 类型 ─────────────────────────────────────

export interface ProjectileData {
  id: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  effectType: AcEffectType;
  value: number;
  side: 'player' | 'opponent';
}

export interface AcProjectileLayerProps {
  /** 新触发的战斗事件（未被消费过的） */
  pendingEvents: BattleEvent[];
  /** 玩家 9 个卡牌槽的 DOM ref */
  playerCardRefs: React.RefObject<HTMLDivElement>[];
  /** 对手 9 个卡牌槽的 DOM ref */
  opponentCardRefs: React.RefObject<HTMLDivElement>[];
  /** 玩家 HUD 区域的 DOM ref（飞弹目标） */
  playerHudRef: React.RefObject<HTMLDivElement>;
  /** 对手 HUD 区域的 DOM ref（飞弹目标） */
  opponentHudRef: React.RefObject<HTMLDivElement>;
  /** 飞弹命中回调 */
  onHit: (event: ProjectileData) => void;
  /** 事件已消费回调 */
  onEventsConsumed: () => void;
}

// ─── 飞弹图标映射 ───────────────────────────

const PROJECTILE_ICONS: Record<AcEffectType, string> = {
  [AcEffectType.HEAL]: '❤️',
  [AcEffectType.SHIELD]: '🛡️',
  [AcEffectType.ATTACK]: '🗡️',
  [AcEffectType.DOT]: '🔥',
};

// ─── 构建 cardId → slot 索引映射 ───────────

function buildSlotMap(
  refs: React.RefObject<HTMLDivElement>[],
): Map<string, number> {
  // 由外部调用者管理映射，这里只通过 cardId 查找
  return new Map();
}

// ─── 子组件：单个飞弹 ─────────────────────────

function ProjectileItem({ data, onDone }: { data: ProjectileData; onDone: (id: number) => void }) {
  const dx = data.endX - data.startX;
  const dy = data.endY - data.startY;

  const getIcon = () => {
    switch (data.effectType) {
      case AcEffectType.ATTACK: return '🗡️';
      case AcEffectType.HEAL: return '❤️';
      case AcEffectType.SHIELD: return '🛡️';
      case AcEffectType.DOT: return '🔥';
    }
  };

  return (
    <div
      className={`ac-projectile type-${data.effectType}`}
      style={{
        left: data.startX,
        top: data.startY,
        '--dx': `${dx}px`,
        '--dy': `${dy}px`,
        transform: 'translate(-50%, -50%)',
      } as React.CSSProperties}
      onAnimationEnd={() => onDone(data.id)}
    >
      {getIcon()}
    </div>
  );
}

// ─── 主组件：飞弹投射层 ───────────────────────

export function AcProjectileLayer({
  pendingEvents,
  playerCardRefs,
  opponentCardRefs,
  playerHudRef,
  opponentHudRef,
  onHit,
  onEventsConsumed,
}: AcProjectileLayerProps) {
  const [projectiles, setProjectiles] = useState<ProjectileData[]>([]);
  const queueRef = useRef<BattleEvent[]>([]);
  const processingRef = useRef(false);

  // ─── 将 cardId 映射到 slot DOM 位置 ────
  const getCardCenter = useCallback((
    side: 'player' | 'opponent',
    cardId: string,
  ): { x: number; y: number } | null => {
    const refs = side === 'player' ? playerCardRefs : opponentCardRefs;
    for (const ref of refs) {
      const el = ref.current;
      if (el) {
        // 查找 cardId 匹配的子元素 data 属性
        const cardEl = el.querySelector(`[data-card-id="${cardId}"]`);
        if (cardEl) {
          const rect = cardEl.getBoundingClientRect();
          return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
        }
      }
    }
    return null;
  }, [playerCardRefs, opponentCardRefs]);

  // ─── 获取 HUD 目标位置 ─────────────────
  const getHudCenter = useCallback((side: 'player' | 'opponent'): { x: number; y: number } => {
    const ref = side === 'player' ? playerHudRef : opponentHudRef;
    const el = ref.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    }
    // 回退：屏幕中间
    return { x: window.innerWidth / 2, y: side === 'opponent' ? window.innerHeight * 0.2 : window.innerHeight * 0.8 };
  }, [playerHudRef, opponentHudRef]);

  // ─── 消费事件 → 生成飞弹 ──────────────
  useEffect(() => {
    if (pendingEvents.length === 0) return;

    for (const ev of pendingEvents) {
      const targetSide = ev.source === 'player'
        ? (ev.effectType === AcEffectType.HEAL || ev.effectType === AcEffectType.SHIELD ? 'player' : 'opponent')
        : (ev.effectType === AcEffectType.HEAL || ev.effectType === AcEffectType.SHIELD ? 'opponent' : 'player');

      const fromRefs = ev.source === 'player' ? playerCardRefs : opponentCardRefs;
      const sourcePos = getCardCenter(ev.source, ev.cardId);
      if (!sourcePos) continue;

      const targetPos = getHudCenter(targetSide);

      const proj: ProjectileData = {
        id: Date.now() + Math.random(),
        startX: sourcePos.x,
        startY: sourcePos.y,
        endX: targetPos.x,
        endY: targetPos.y,
        effectType: ev.effectType,
        value: ev.effectValue,
        side: ev.source,
      };

      setProjectiles(prev => [...prev, proj]);
    }

    onEventsConsumed();
  }, [pendingEvents, playerCardRefs, opponentCardRefs, playerHudRef, opponentHudRef, getCardCenter, getHudCenter, onEventsConsumed]);

  // ─── 飞弹完成 → 触发命中回调 + 移除 ───
  const handleProjectileDone = useCallback((id: number) => {
    const proj = projectiles.find(p => p.id === id);
    if (proj) {
      onHit(proj);
    }
    setProjectiles(prev => prev.filter(p => p.id !== id));
  }, [projectiles, onHit]);

  return (
    <div className="ac-projectile-layer">
      {projectiles.map(p => (
        <ProjectileItem key={p.id} data={p} onDone={handleProjectileDone} />
      ))}
    </div>
  );
}
```

- [ ] **Step 3: Verify build**

Run: `npx tsc --noEmit`
Expected: No type errors

---

### Task 4: AcEventLog — 事件日志

**Files:**
- Create: `src/components/ac-battle/AcEventLog.tsx`
- Create: `src/components/ac-battle/AcEventLog.scss`

**Interfaces:**
- Consumes: `BattleEvent` (from `../../types/golem.js`), `AcEffectType` (from `../../types/card.js`)
- Produces: `<AcEventLog events={BattleEvent[]} currentTime={number} />`

- [ ] **Step 1: 创建 AcEventLog.scss**

```scss
/* ─── 事件日志（极简文字条）────────────────── */

.ac-event-log {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  width: 100%;
  min-height: clamp(28px, 2.5vh, 40px);
  padding: 0 clamp(8px, 0.6vw, 14px);
  overflow: hidden;
  user-select: none;

  &__entry {
    font-size: clamp(10px, 0.6vw, 12px);
    font-variant-numeric: tabular-nums;
    line-height: 1.4;
    animation: log-entry 0.3s var(--spring) forwards;
    text-shadow: 0 1px 4px rgba(0, 0, 0, 0.5);

    .log-time {
      color: rgba(255, 255, 255, 0.4);
      margin-right: 6px;
    }

    .log-icon { margin-right: 3px; }

    &.type-heal .log-text { color: #4caf50; }
    &.type-shield .log-text { color: #42a5f5; }
    &.type-attack .log-text { color: #ff8a80; }
    &.type-dot .log-text { color: #ff9100; }
  }

  &__empty {
    font-size: clamp(10px, 0.6vw, 12px);
    color: rgba(255, 255, 255, 0.25);
    font-style: italic;
  }
}

@keyframes log-entry {
  0% { opacity: 0; transform: translateY(8px); }
  100% { opacity: 1; transform: translateY(0); }
}
```

- [ ] **Step 2: 创建 AcEventLog.tsx**

```tsx
/**
 * ♟️ 自走棋扑克模式 — 事件日志
 *
 * 紧凑文字条，显示最近 3 条战斗事件。
 */
import { useMemo } from 'react';
import type { BattleEvent } from '../../types/golem.js';
import { AcEffectType } from '../../types/card.js';
import './AcEventLog.scss';

export interface AcEventLogProps {
  events: BattleEvent[];
  currentTime: number;
}

const EFFECT_ICONS: Record<AcEffectType, string> = {
  [AcEffectType.HEAL]: '❤️',
  [AcEffectType.SHIELD]: '🛡️',
  [AcEffectType.ATTACK]: '🗡️',
  [AcEffectType.DOT]: '🔥',
};

function formatEventText(ev: BattleEvent): string {
  const icon = EFFECT_ICONS[ev.effectType] ?? '?';
  switch (ev.effectType) {
    case AcEffectType.HEAL:
      return `${icon} +${ev.effectValue}HP`;
    case AcEffectType.SHIELD:
      return `${icon} +${ev.effectValue}盾`;
    case AcEffectType.ATTACK:
      return `${icon} -${ev.effectValue}HP`;
    case AcEffectType.DOT:
      return `${icon} DoT ${ev.effectValue}`;
    default:
      return `${icon} ${ev.effectValue}`;
  }
}

export function AcEventLog({ events, currentTime }: AcEventLogProps) {
  // 只显示最近 3 条
  const visibleEvents = useMemo(() => {
    const filtered = events.filter(e => e.time <= currentTime);
    return filtered.slice(-3);
  }, [events, currentTime]);

  if (visibleEvents.length === 0) {
    return (
      <div className="ac-event-log">
        <span className="ac-event-log__empty">⚔️ 战斗进行中...</span>
      </div>
    );
  }

  return (
    <div className="ac-event-log">
      {visibleEvents.map((ev, i) => (
        <div key={`${ev.time}-${i}`} className={`ac-event-log__entry type-${ev.effectType}`}>
          <span className="log-time">[{ev.time.toFixed(1)}s]</span>
          <span className="log-text">{formatEventText(ev)}</span>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 3: Verify build**

Run: `npx tsc --noEmit`
Expected: No type errors

---

### Task 5: 重构 AcBattleAnimator — 集成所有新组件

**Files:**
- Modify: `src/components/ac-battle/AcBattleAnimator.tsx` (全面重写)
- Modify: `src/components/ac-battle/AcBattleAnimator.scss` (全面重写)

**Interfaces:**
- Consumes: All new components from Tasks 1-4 + existing types
- Produces: `<AcBattleAnimator opponent={AcSnapshot} playerCards={HandCard[]} events={BattleEvent[]} states={StateSnapshot[]} totalTime={number} onComplete={() => void} maxHp={number} />` (same props interface as current, backward compatible)

- [ ] **Step 1: 重写 AcBattleAnimator.scss**

```scss
/**
 * ♟️ 自走棋扑克模式 — 战斗动画战场样式（大巴扎风格）
 *
 * 毛玻璃容器 + 3×3 网格布局 + CD 边条 + 投射层 + 事件日志
 */

.ac-animator {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  animation: springIn 0.35s var(--spring);
  user-select: none;

  // ─── 战场毛玻璃容器 ─────────────────────
  &__battlefield {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    background: var(--glass-bg);
    backdrop-filter: blur(var(--glass-blur));
    -webkit-backdrop-filter: blur(var(--glass-blur));
    border: 1px solid var(--glass-border);
    border-radius: 12px;
    padding: clamp(8px, 1vh, 16px);
    position: relative;
    overflow: hidden;
    min-height: 0;
  }

  // ─── 阵营各半区 ───────────────────────
  &__side {
    display: flex;
    flex-direction: column;
    gap: clamp(4px, 0.5vh, 8px);

    &--opponent {
      // 对手在上半区
    }
    &--player {
      // 玩家在下半区
    }
  }

  // ─── 3×3 卡牌网格 ─────────────────────
  &__grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: clamp(4px, 0.4vw, 10px);
    justify-items: center;
    align-items: center;
  }

  // ─── VS 分隔区（含时间 + 投射层定位锚点）───
  &__divider {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: clamp(2px, 0.3vh, 6px) 0;

    // 左右横线
    &::before, &::after {
      content: '';
      flex: 1;
      height: 1px;
      background: linear-gradient(
        to right,
        transparent,
        rgba(255, 215, 0, 0.25) 30%,
        rgba(255, 215, 0, 0.25) 70%,
        transparent
      );
    }
  }

  &__vs-text {
    font-size: clamp(14px, 0.9vw, 18px);
    font-weight: 700;
    color: var(--color-gold, #ffd700);
    padding: 0 clamp(12px, 1vw, 20px);
    text-shadow: 0 0 12px rgba(255, 215, 0, 0.3);
    letter-spacing: 2px;
  }

  &__time {
    font-size: clamp(10px, 0.6vw, 12px);
    color: rgba(255, 255, 255, 0.4);
    font-variant-numeric: tabular-nums;
    margin-left: 8px;
  }

  // ─── 底部日志区 ───────────────────────
  &__log {
    border-top: 1px solid var(--glass-border, rgba(255,255,255,0.06));
    margin-top: clamp(4px, 0.3vh, 8px);
    padding-top: clamp(2px, 0.2vh, 4px);
  }
}
```

- [ ] **Step 2: 重写 AcBattleAnimator.tsx**

```tsx
/**
 * ♟️ 自走棋扑克模式 — 战斗动画（大巴扎风格 CD + 飞弹）
 *
 * 整合子组件：
 * - AcBattleHud: 英雄 HP/护盾/DoT
 * - AcBattleCard: 3×3 网格，右侧 CD 边条
 * - AcProjectileLayer: 飞弹穿越
 * - AcEventLog: 底部事件日志
 *
 * 保持与 Game.tsx 相同的 props 接口。
 */
import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import type { AcCard } from '../../types/card.js';
import { AcEffectType, getEffectType } from '../../types/card.js';
import type { BattleEvent, StateSnapshot } from '../../types/golem.js';
import type { AcSnapshot } from '../../types/snapshot.js';
import type { HandCard } from '../../types/store.js';
import { AcBattleCard } from './AcBattleCard.js';
import { AcBattleHud } from './AcBattleHud.js';
import { AcProjectileLayer, type ProjectileData } from './AcProjectile.js';
import { AcEventLog } from './AcEventLog.js';
import './AcBattleAnimator.scss';

// ─── 类型 ─────────────────────────────────────

interface HudFlashEvent {
  type: 'heal' | 'hurt' | 'shield';
  value: number;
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

// ─── 常量 ─────────────────────────────────────

const MAX_PLAY_DURATION_S = 15;
const MIN_PLAY_DURATION_S = 3;

/** 计算战斗动画播放时长 */
function calcPlayDuration(totalTime: number): number {
  return Math.min(MAX_PLAY_DURATION_S, MIN_PLAY_DURATION_S + totalTime * 0.15);
}

// ─── 工具 ─────────────────────────────────────

function buildSlotMap(cards: (AcCard | null)[]): Map<string, number> {
  const map = new Map<string, number>();
  cards.forEach((c, i) => {
    if (c) map.set(c.id, i);
  });
  return map;
}

// ─── 主组件 ───────────────────────────────────

export function AcBattleAnimator({
  opponent,
  playerCards,
  events,
  states,
  totalTime,
  onComplete,
  maxHp = 20,
}: AcBattleAnimatorProps) {
  // ─── 时间驱动 ──────────────────────────
  const [currentTime, setCurrentTime] = useState(0);
  const animRef = useRef<number>(0);
  const startRef = useRef<number>(0);
  const playDurationRef = useRef(calcPlayDuration(totalTime));

  // ─── HUD 闪烁事件 ──────────────────────
  const [hudFlash, setHudFlash] = useState<{ side: 'player' | 'opponent'; event: HudFlashEvent } | null>(null);

  // ─── 飞弹待消费事件 ────────────────────
  const [pendingProjectiles, setPendingProjectiles] = useState<BattleEvent[]>([]);

  // ─── 卡牌 slot 映射 ────────────────────
  const playerSlotMap = useMemo(() => buildSlotMap(playerCards), [playerCards]);
  const opponentSlotMap = useMemo(() => buildSlotMap(opponent.handCards), [opponent.handCards]);

  // ─── refs ──────────────────────────────
  const playerCardRefs = useRef<HTMLDivElement[]>(Array(9).fill(null).map(() => ({ current: null }))).current;
  const opponentCardRefs = useRef<HTMLDivElement[]>(Array(9).fill(null).map(() => ({ current: null }))).current;
  const playerHudRef = useRef<HTMLDivElement>(null);
  const opponentHudRef = useRef<HTMLDivElement>(null);
  const processedRef = useRef(new Set<number>());

  // ─── 补齐 9 槽 ────────────────────────
  const opponentCards: (AcCard | null)[] = useMemo(() => {
    const arr: (AcCard | null)[] = [];
    for (let i = 0; i < 9; i++) arr.push(opponent.handCards[i] ?? null);
    return arr;
  }, [opponent.handCards]);

  // ─── 动画循环 ──────────────────────────
  useEffect(() => {
    startRef.current = 0;
    processedRef.current.clear();
    setCurrentTime(0);
    playDurationRef.current = calcPlayDuration(totalTime);

    const animate = (ts: number) => {
      if (startRef.current === 0) startRef.current = ts;
      const elapsed = (ts - startRef.current) / 1000;
      const progress = Math.min(elapsed / playDurationRef.current, 1);
      const simTime = progress * totalTime;
      setCurrentTime(simTime);

      if (progress < 1) {
        animRef.current = requestAnimationFrame(animate);
      } else {
        setCurrentTime(totalTime);
        // 短暂延迟后触发完成回调
        setTimeout(() => onComplete(), 500);
      }
    };

    animRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animRef.current);
  }, [totalTime, onComplete]);

  // ─── 事件处理 → 触发飞弹 ──────────────
  useEffect(() => {
    const newPending: BattleEvent[] = [];

    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (ev.time <= currentTime && !processedRef.current.has(i)) {
        processedRef.current.add(i);
        newPending.push(ev);
      }
    }

    if (newPending.length > 0) {
      setPendingProjectiles(newPending);
    }
  }, [currentTime, events]);

  // ─── 飞弹命中 → 触发 HUD 闪烁 ─────────
  const handleProjectileHit = useCallback((proj: ProjectileData) => {
    const isHealOrShield = proj.effectType === AcEffectType.HEAL || proj.effectType === AcEffectType.SHIELD;
    const side: 'player' | 'opponent' = proj.side === 'player'
      ? (isHealOrShield ? 'player' : 'opponent')
      : (isHealOrShield ? 'opponent' : 'player');

    let flashType: 'heal' | 'hurt' | 'shield';
    if (proj.effectType === AcEffectType.HEAL) flashType = 'heal';
    else if (proj.effectType === AcEffectType.SHIELD) flashType = 'shield';
    else flashType = 'hurt';

    setHudFlash({ side, event: { type: flashType, value: proj.value } });
  }, []);

  // ─── 飞弹消费完成回调 ─────────────────
  const handleProjectilesConsumed = useCallback(() => {
    setPendingProjectiles([]);
  }, []);

  // ─── HUD 闪烁消费回调 ─────────────────
  const handleHudFlashConsumed = useCallback(() => {
    setHudFlash(null);
  }, []);

  // ─── 赫德闪烁 → 下发给具体 HUD ─────────
  const playerFlash = useMemo(() =>
    hudFlash?.side === 'player' ? hudFlash.event : null,
    [hudFlash],
  );
  const opponentFlash = useMemo(() =>
    hudFlash?.side === 'opponent' ? hudFlash.event : null,
    [hudFlash],
  );

  // ─── 当前快照状态 ─────────────────────
  const state = useMemo(() => {
    for (let i = states.length - 1; i >= 0; i--) {
      if (states[i].time <= currentTime) return states[i];
    }
    return states[0];
  }, [states, currentTime]);

  // ─── 计算 DoT 汇总 ────────────────────
  const opponentDot = useMemo(() => {
    let stacks = 0;
    let dps = 0;
    for (const ev of events) {
      if (ev.effectType === AcEffectType.DOT && ev.source === 'player' && ev.time <= currentTime) {
        stacks++;
        dps += ev.effectValue;
      }
    }
    return { stacks, dps };
  }, [events, currentTime]);

  const playerDot = useMemo(() => {
    let stacks = 0;
    let dps = 0;
    for (const ev of events) {
      if (ev.effectType === AcEffectType.DOT && ev.source === 'opponent' && ev.time <= currentTime) {
        stacks++;
        dps += ev.effectValue;
      }
    }
    return { stacks, dps };
  }, [events, currentTime]);

  // ─── 渲染 ──────────────────────────────

  return (
    <div className="ac-animator">
      <div className="ac-animator__battlefield">
        {/* ── 对手阵营 ──────────────────────── */}
        <div className="ac-animator__side ac-animator__side--opponent">
          <div ref={opponentHudRef}>
            <AcBattleHud
              side="opponent"
              hp={state.opponentHp}
              shield={state.opponentShield}
              maxHp={maxHp}
              heroName={opponent.heroName}
              isBot={opponent.isBot}
              dotDps={opponentDot.dps}
              dotStacks={opponentDot.stacks}
              flashEvent={opponentFlash}
              onFlashConsumed={handleHudFlashConsumed}
            />
          </div>
          <div className="ac-animator__grid">
            {opponentCards.map((card, i) => {
              const cdProgress = card ? (currentTime % card.number) / card.number : 0;
              const justTriggered = card && cdProgress < 0.05 && currentTime > 0.3;
              return (
                <div key={`opp-${i}`} ref={opponentCardRefs[i] as React.Ref<HTMLDivElement>}>
                  <AcBattleCard
                    card={card}
                    cdProgress={cdProgress}
                    justTriggered={justTriggered}
                  />
                  {/* 隐藏的 cardId data 属性供飞弹定位 */}
                  {card && <div style={{ display: 'none' }} data-card-id={card.id} />}
                </div>
              );
            })}
          </div>
        </div>

        {/* ── VS 分隔 ────────────────────────── */}
        <div className="ac-animator__divider">
          <span className="ac-animator__vs-text">⚔️ VS</span>
          <span className="ac-animator__time">
            ⏱ {currentTime.toFixed(1)}/{totalTime.toFixed(1)}s
          </span>
        </div>

        {/* ── 飞弹层 ──────────────────────────── */}
        <AcProjectileLayer
          pendingEvents={pendingProjectiles}
          playerCardRefs={playerCardRefs}
          opponentCardRefs={opponentCardRefs}
          playerHudRef={playerHudRef}
          opponentHudRef={opponentHudRef}
          onHit={handleProjectileHit}
          onEventsConsumed={handleProjectilesConsumed}
        />

        {/* ── 玩家阵营 ──────────────────────── */}
        <div className="ac-animator__side ac-animator__side--player">
          <div className="ac-animator__grid">
            {playerCards.map((card, i) => {
              const cdProgress = card ? (currentTime % card.number) / card.number : 0;
              const justTriggered = card && cdProgress < 0.05 && currentTime > 0.3;
              return (
                <div key={`player-${i}`} ref={playerCardRefs[i] as React.Ref<HTMLDivElement>}>
                  <AcBattleCard
                    card={card}
                    cdProgress={cdProgress}
                    justTriggered={justTriggered}
                  />
                  {card && <div style={{ display: 'none' }} data-card-id={card.id} />}
                </div>
              );
            })}
          </div>
          <div ref={playerHudRef}>
            <AcBattleHud
              side="player"
              hp={state.playerHp}
              shield={state.playerShield}
              maxHp={maxHp}
              heroName="你的阵容"
              isBot={false}
              dotDps={playerDot.dps}
              dotStacks={playerDot.stacks}
              flashEvent={playerFlash}
              onFlashConsumed={handleHudFlashConsumed}
            />
          </div>
        </div>
      </div>

      {/* ── 事件日志 ──────────────────────────── */}
      <div className="ac-animator__log">
        <AcEventLog events={events} currentTime={currentTime} />
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Verify build**

Run: `npx tsc --noEmit`
Expected: No type errors (any pre-existing errors unrelated to these files)

- [ ] **Step 4: Run existing tests to verify no regressions**

Run: `npm test`
Expected: Existing 20 engine tests pass

---

### Task 6: 清理旧组件

**Files:**
- Delete: `src/components/ac-battle/BattleReplay.tsx`
- Delete: `src/components/ac-battle/BattleReplay.scss`
- Verify: No remaining references to deleted components

- [ ] **Step 1: 检查 BattleReplay 是否被引用**

Run: `grep -r "BattleReplay" src/ --include="*.tsx" --include="*.ts" --include="*.js"`
Expected: Only `BattleReplay.tsx` and `BattleReplay.scss` self-reference (no imports from other files)

- [ ] **Step 2: 删除旧文件**

```bash
rm src/components/ac-battle/BattleReplay.tsx src/components/ac-battle/BattleReplay.scss
```

- [ ] **Step 3: Verify build after deletion**

Run: `npx tsc --noEmit`
Expected: No errors related to BattleReplay

- [ ] **Step 4: Run full test suite**

Run: `npm run verify-all:quick`
Expected: All checks pass

---
