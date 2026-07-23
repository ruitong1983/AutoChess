/**
 * 自走棋扑克模式 — Bazaar 式 CD 战斗模拟器
 *
 * 纯函数。输入双方各 9 张牌 → 时间线战斗模拟 → 胜负结果。
 * CD = 牌面数值(秒)，永久站场，自动触发。
 *
 * 牌型加成系统：
 * - 窗口内：只有关键牌享受窗口倍率（高牌无关键牌）
 * - 溢出：低牌型（一对/两对/三条/顺子/同花）可按不同规则溢出到窗口外
 * - 所有倍率合并列表按 0.5^index 衰减叠加
 */
import type { AcCard } from '../types/card.js';
import { getEffectType, AcEffectType } from '../types/card.js';
import { evaluateWindows } from './hand-evaluator.js';
import type { WindowResult, BattleResult, BattleEvent, HeroBattleState, StateSnapshot } from '../types/golem.js';

// ─── 常量 ────────────────────────────────────────────

const INITIAL_HP = 300;
const BATTLE_TIME_LIMIT = 60; // 60 秒安全上限
const MULTIPLIER_DECAY = 0.5;  // 倍率叠加衰减系数

// ─── 辅助函数 ────────────────────────────────────────

/** 获取窗口对应的 5 个棋盘位置 */
function getWindowBoardPositions(startIndex: number): number[] {
  return [startIndex, startIndex + 1, startIndex + 2, startIndex + 3, startIndex + 4];
}

/** 多倍率叠加：从高到低以 decay 衰减 */
export function calcStackedMultiplier(multipliers: number[]): number {
  if (multipliers.length === 0) return 0;
  const sorted = [...multipliers].sort((a, b) => b - a);
  let total = 0;
  for (let i = 0; i < sorted.length; i++) {
    total += sorted[i] * Math.pow(MULTIPLIER_DECAY, i);
  }
  return total;
}

/** 计算单张牌的效果值（至少 ×1 基线，防止散牌贡献为 0） */
function calcEffectValue(card: AcCard, allMultipliers: number[]): number {
  const totalMult = Math.max(1, calcStackedMultiplier(allMultipliers));
  return card.number * card.rank * totalMult;
}

// ─── 溢出计算 ────────────────────────────────────────

/**
 * 计算一个窗口的溢出目标
 * @returns Map<棋盘位置, 溢出倍率>
 */
function computeWindowOverflow(
  window: WindowResult,
  allCards: (AcCard | null)[],
): Map<number, number> {
  const targets = new Map<number, number>();
  if (!window.overflowRule) return targets;

  const rule = window.overflowRule;
  const windowBoardPositions = new Set(getWindowBoardPositions(window.startIndex));

  for (let pos = 0; pos < 9; pos++) {
    const card = allCards[pos];
    if (!card || windowBoardPositions.has(pos)) continue;

    switch (rule.type) {
      case 'adjacent': {
        const leftEdge = window.startIndex;
        const rightEdge = window.startIndex + 4;
        if (pos === leftEdge - 1 || pos === rightEdge + 1) {
          targets.set(pos, rule.multiplier);
        }
        break;
      }
      case 'even':
        if (card.number % 2 === 0) targets.set(pos, rule.multiplier);
        break;
      case 'odd':
        if (card.number % 2 !== 0) targets.set(pos, rule.multiplier);
        break;
      case 'range':
        if (rule.rangeMin !== undefined && rule.rangeMax !== undefined) {
          if (card.number > rule.rangeMin && card.number < rule.rangeMax) {
            targets.set(pos, rule.multiplier);
          }
        }
        break;
      case 'suit':
        if (rule.suit !== undefined && card.suit === rule.suit) {
          targets.set(pos, rule.multiplier);
        }
        break;
    }
  }

  return targets;
}

/**
 * 计算所有窗口的总溢出
 * @returns Map<棋盘位置, 溢出倍率数组>
 */
function computeAllOverflow(
  windows: WindowResult[],
  allCards: (AcCard | null)[],
): Map<number, number[]> {
  const overflowMap = new Map<number, number[]>();

  for (const w of windows) {
    const result = computeWindowOverflow(w, allCards);
    for (const [pos, mult] of result) {
      const existing = overflowMap.get(pos) ?? [];
      existing.push(mult);
      overflowMap.set(pos, existing);
    }
  }

  return overflowMap;
}

/**
 * 收集一张牌的所有倍率（窗口关键牌倍率 + 溢出倍率）
 */
function collectAllMultipliers(
  cardIndex: number,
  windows: WindowResult[],
  allOverflow: Map<number, number[]>,
): number[] {
  const mults: number[] = [];

  // 1. 窗口关键牌倍率
  for (const w of windows) {
    const windowPositions = getWindowBoardPositions(w.startIndex);
    const posInWindow = windowPositions.indexOf(cardIndex);
    if (posInWindow !== -1 && w.keyCardWindowIndices.includes(posInWindow)) {
      mults.push(w.multiplier);
    }
  }

  // 2. 溢出倍率
  const overflowMults = allOverflow.get(cardIndex);
  if (overflowMults) {
    mults.push(...overflowMults);
  }

  return mults;
}

// ─── 战斗模拟 ────────────────────────────────────────

interface CardState {
  card: AcCard;
  nextTriggerTime: number;
  effectType: AcEffectType;
  baseEffectValue: number;
}

/**
 * 模拟一场战斗
 *
 * @param playerCards 玩家 9 张牌
 * @param opponentCards 对手 9 张牌
 * @returns 战斗结果
 */
export function resolveBattle(
  playerCards: (AcCard | null)[],
  opponentCards: (AcCard | null)[],
): BattleResult {
  // 1. 计算双方窗口牌型倍率
  const playerWindows = evaluateWindows(playerCards);
  const opponentWindows = evaluateWindows(opponentCards);

  // 2. 计算双方溢出目标
  const playerOverflow = computeAllOverflow(playerWindows, playerCards);
  const opponentOverflow = computeAllOverflow(opponentWindows, opponentCards);

  // 3. 初始化卡牌状态（跳过 null 空位）
  const playerCardsState: CardState[] = [];
  for (let i = 0; i < playerCards.length; i++) {
    const c = playerCards[i];
    if (!c) continue;
    const allMults = collectAllMultipliers(i, playerWindows, playerOverflow);
    playerCardsState.push({
      card: c,
      nextTriggerTime: c.number,
      effectType: getEffectType(c.suit),
      baseEffectValue: calcEffectValue(c, allMults),
    });
  }

  const opponentCardsState: CardState[] = [];
  for (let i = 0; i < opponentCards.length; i++) {
    const c = opponentCards[i];
    if (!c) continue;
    const allMults = collectAllMultipliers(i, opponentWindows, opponentOverflow);
    opponentCardsState.push({
      card: c,
      nextTriggerTime: c.number,
      effectType: getEffectType(c.suit),
      baseEffectValue: calcEffectValue(c, allMults),
    });
  }

  // 4. 初始化英雄状态
  const player: HeroBattleState = { hp: INITIAL_HP, shield: 0, dotStack: [] };
  const opponent: HeroBattleState = { hp: INITIAL_HP, shield: 0, dotStack: [] };

  // 5. 战斗模拟
  const events: BattleEvent[] = [];
  const states: StateSnapshot[] = [];
  let time = 0;
  const dt = 0.2; // 模拟精度 0.2s

  // 初始状态快照
  states.push({ time: 0, playerHp: player.hp, opponentHp: opponent.hp, playerShield: player.shield, opponentShield: opponent.shield });

  /** 记录状态快照（仅在值有变化时） */
  function pushState(t: number) {
    const last = states[states.length - 1];
    if (last.playerHp !== player.hp || last.opponentHp !== opponent.hp ||
        last.playerShield !== player.shield || last.opponentShield !== opponent.shield) {
      states.push({ time: t, playerHp: player.hp, opponentHp: opponent.hp, playerShield: player.shield, opponentShield: opponent.shield });
    }
  }

  while (time < BATTLE_TIME_LIMIT) {
    time = Math.round((time + dt) * 10) / 10;

    // 5a. 处理 DoT 每秒伤害
    const prevSecond = Math.floor(time - dt);
    const currentSecond = Math.floor(time);
    if (currentSecond > prevSecond) {
      applyDotTick(opponent, 'player', time, events);
      applyDotTick(player, 'opponent', time, events);
      pushState(time);

      if (checkDefeat(player, opponent, time, events)) {
        states.push({ time, playerHp: player.hp, opponentHp: opponent.hp, playerShield: player.shield, opponentShield: opponent.shield });
        return buildResult(player, opponent, time, events, states);
      }
    }

    // 5b. 处理卡牌 CD 触发
    for (const cs of playerCardsState) {
      if (time >= cs.nextTriggerTime) {
        triggerCard(cs, player, opponent, 'player', time, events);
        cs.nextTriggerTime = time + cs.card.number;
        pushState(time);
        if (checkDefeat(player, opponent, time, events)) {
          states.push({ time, playerHp: player.hp, opponentHp: opponent.hp, playerShield: player.shield, opponentShield: opponent.shield });
          return buildResult(player, opponent, time, events, states);
        }
      }
    }

    for (const cs of opponentCardsState) {
      if (time >= cs.nextTriggerTime) {
        triggerCard(cs, opponent, player, 'opponent', time, events);
        cs.nextTriggerTime = time + cs.card.number;
        pushState(time);
        if (checkDefeat(player, opponent, time, events)) {
          states.push({ time, playerHp: player.hp, opponentHp: opponent.hp, playerShield: player.shield, opponentShield: opponent.shield });
          return buildResult(player, opponent, time, events, states);
        }
      }
    }
  }

  // 超时 → 疲劳阶段：每秒递增伤害，先扣护盾再扣血量
  let fatigueDmg = 5;
  while (player.hp > 0 && opponent.hp > 0) {
    time = Math.round((time + 1) * 10) / 10;

    // 玩家受疲劳伤害（先扣护盾）
    let playerFatigue = fatigueDmg;
    if (player.shield > 0) {
      const absorbed = Math.min(player.shield, playerFatigue);
      player.shield -= absorbed;
      playerFatigue -= absorbed;
    }
    const playerActualDmg = playerFatigue;
    player.hp = Math.max(0, player.hp - playerActualDmg);
    events.push({ time, cardId: 'fatigue', effectType: AcEffectType.FATIGUE, effectValue: playerActualDmg, source: 'player' });

    // 对手受疲劳伤害（先扣护盾）
    let opponentFatigue = fatigueDmg;
    if (opponent.shield > 0) {
      const absorbed = Math.min(opponent.shield, opponentFatigue);
      opponent.shield -= absorbed;
      opponentFatigue -= absorbed;
    }
    const opponentActualDmg = opponentFatigue;
    opponent.hp = Math.max(0, opponent.hp - opponentActualDmg);
    events.push({ time, cardId: 'fatigue', effectType: AcEffectType.FATIGUE, effectValue: opponentActualDmg, source: 'opponent' });

    states.push({ time, playerHp: player.hp, opponentHp: opponent.hp, playerShield: player.shield, opponentShield: opponent.shield });

    fatigueDmg += 5;
  }

  return buildResult(player, opponent, time, events, states);
}

// ─── 战斗子函数 ────────────────────────────────────

/** 触发一张牌的效果 */
function triggerCard(
  cs: CardState,
  owner: HeroBattleState,
  enemy: HeroBattleState,
  source: 'player' | 'opponent',
  time: number,
  events: BattleEvent[],
): void {
  const ev = cs.baseEffectValue;

  switch (cs.effectType) {
    case AcEffectType.HEAL: {
      const healAmount = cs.card.number === 14 ? ev * 2 : ev; // ♥A 治疗翻倍
      owner.hp += healAmount;
      events.push({ time, cardId: cs.card.id, effectType: AcEffectType.HEAL, effectValue: healAmount, source });
      break;
    }

    case AcEffectType.SHIELD: {
      const shieldAmount = cs.card.number === 14 ? ev * 2 : ev; // ♦A 护盾翻倍
      owner.shield += shieldAmount;
      events.push({ time, cardId: cs.card.id, effectType: AcEffectType.SHIELD, effectValue: shieldAmount, source });
      break;
    }

    case AcEffectType.ATTACK: {
      let damage = ev;
      // ♠A 破甲 50%
      if (cs.card.number === 14) {
        const pierce = Math.floor(enemy.shield * 0.5);
        damage += pierce;
      }
      if (enemy.shield > 0) {
        const shieldAbsorb = Math.min(enemy.shield, damage);
        enemy.shield -= shieldAbsorb;
        damage -= shieldAbsorb;
      }
      enemy.hp = Math.max(0, enemy.hp - damage);
      events.push({ time, cardId: cs.card.id, effectType: AcEffectType.ATTACK, effectValue: ev, source });
      break;
    }

    case AcEffectType.DOT: {
      const duration = cs.card.number === 14 ? Infinity : 8;
      enemy.dotStack.push({
        sourceCardId: cs.card.id,
        damagePerSecond: ev,
        remainingDuration: duration,
      });
      events.push({ time, cardId: cs.card.id, effectType: AcEffectType.DOT, effectValue: ev, source });
      break;
    }
  }
}

/** DoT 每秒跳伤害 */
function applyDotTick(
  target: HeroBattleState,
  source: 'player' | 'opponent',
  time: number,
  events: BattleEvent[],
): void {
  let totalDmg = 0;
  const dmgByCard = new Map<string, number>();

  for (const dot of target.dotStack) {
    const tickDmg = Math.max(0, dot.damagePerSecond);
    totalDmg += tickDmg;
    dot.damagePerSecond -= 1;
    if (dot.damagePerSecond < 0) dot.damagePerSecond = 0;
    if (dot.remainingDuration !== Infinity) {
      dot.remainingDuration -= 1;
    }

    if (tickDmg > 0) {
      dmgByCard.set(dot.sourceCardId, (dmgByCard.get(dot.sourceCardId) ?? 0) + tickDmg);
    }
  }

  target.dotStack = target.dotStack.filter(d => d.remainingDuration > 0 || d.remainingDuration === Infinity);

  // 为每个产生伤害的 DoT 源卡牌记录 DOT_TICK 事件
  for (const [cardId, dmg] of dmgByCard) {
    events.push({ time, cardId, effectType: AcEffectType.DOT_TICK, effectValue: dmg, source });
  }

  if (totalDmg > 0) {
    if (target.shield > 0) {
      const shieldAbsorb = Math.min(target.shield, totalDmg);
      target.shield -= shieldAbsorb;
      totalDmg -= shieldAbsorb;
    }
    target.hp = Math.max(0, target.hp - totalDmg);
  }
}

/** 检查是否有人战败 */
function checkDefeat(
  player: HeroBattleState,
  opponent: HeroBattleState,
  _time: number,
  _events: BattleEvent[],
): boolean {
  return player.hp <= 0 || opponent.hp <= 0;
}

/** 构建战斗结果 */
function buildResult(
  player: HeroBattleState,
  opponent: HeroBattleState,
  time: number,
  events: BattleEvent[],
  states: StateSnapshot[],
): BattleResult {
  const playerDead = player.hp <= 0;
  const opponentDead = opponent.hp <= 0;

  let winner: 'player' | 'opponent';
  if (opponentDead && playerDead) {
    winner = 'player';
  } else if (opponentDead) {
    winner = 'player';
  } else if (playerDead) {
    winner = 'opponent';
  } else {
    winner = player.hp >= opponent.hp ? 'player' : 'opponent';
  }

  return {
    winner,
    playerFinalHp: Math.max(0, player.hp),
    opponentFinalHp: Math.max(0, opponent.hp),
    totalTime: time,
    events,
    states,
  };
}

// ─── 预览函数（客户端用）───────────────────────────

/**
 * 预计算魔像属性（客户端展示用）
 * 将每个效果类型的总值汇总展示
 */
export function calculateGolem(cards: (AcCard | null)[]): { hp: number; attack: number; shield: number; dot: number } {
  if (cards.length !== 9) return { hp: 0, attack: 0, shield: 0, dot: 0 };

  const windows = evaluateWindows(cards);
  const overflow = computeAllOverflow(windows, cards);

  let totalHeal = 0;
  let totalAttack = 0;
  let totalShield = 0;
  let totalDot = 0;

  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    if (!card) continue;
    const allMults = collectAllMultipliers(i, windows, overflow);
    const totalMult = Math.max(1, calcStackedMultiplier(allMults));
    const effectValue = card.number * card.rank * totalMult;

    switch (getEffectType(card.suit)) {
      case AcEffectType.HEAL: totalHeal += effectValue; break;
      case AcEffectType.SHIELD: totalShield += effectValue; break;
      case AcEffectType.ATTACK: totalAttack += effectValue; break;
      case AcEffectType.DOT: totalDot += effectValue; break;
      case AcEffectType.FATIGUE: break; // 由超时触发，非卡牌效果
    }
  }

  return { hp: totalHeal, attack: totalAttack, shield: totalShield, dot: totalDot };
}
