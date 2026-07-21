/**
 * 自走棋扑克模式 — Bazaar 式 CD 战斗模拟器
 *
 * 纯函数。输入双方各 9 张牌 → 时间线战斗模拟 → 胜负结果。
 * CD = 牌面数值(秒)，永久站场，自动触发。
 */
import type { AcCard } from '../types/card.js';
import { getCost, getEffectType, AcEffectType } from '../types/card.js';
import { evaluateWindows } from './hand-evaluator.js';
import type { BattleResult, BattleEvent, HeroBattleState, StateSnapshot } from '../types/golem.js';

// ─── 常量 ────────────────────────────────────────────

const INITIAL_HP = 20;
const BATTLE_TIME_LIMIT = 120; // 120 秒安全上限

// ─── 辅助函数 ────────────────────────────────────────

/** 单张牌在一个窗口中的参与范围 */
function getCardWindows(cardIndex: number): number[] {
  const windows: number[] = [];
  for (let w = 0; w <= 4; w++) {
    if (cardIndex >= w && cardIndex <= w + 4) {
      windows.push(w);
    }
  }
  return windows;
}

/** 计算单张牌的效果值 */
function calcEffectValue(card: AcCard, windowMultipliers: number[]): number {
  if (windowMultipliers.length === 0) return 0;
  // 取该牌所在窗口的最大倍率
  const bestMult = Math.max(...windowMultipliers);
  return card.number * card.rank * bestMult;
}

// ─── 战斗模拟 ────────────────────────────────────────

interface CardState {
  card: AcCard;
  nextTriggerTime: number;
  effectType: AcEffectType;
  baseEffectValue: number;
  cost: number;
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

  const playerMultByWindow = playerWindows.map(w => w.multiplier);
  const opponentMultByWindow = opponentWindows.map(w => w.multiplier);

  // 2. 初始化卡牌状态（跳过 null 空位）
  const playerCardsState: CardState[] = [];
  for (let i = 0; i < playerCards.length; i++) {
    const c = playerCards[i];
    if (!c) continue;
    const windows = getCardWindows(i);
    const mults = windows.map(w => playerMultByWindow[w]);
    playerCardsState.push({
      card: c,
      nextTriggerTime: c.number,
      effectType: getEffectType(c.suit),
      baseEffectValue: calcEffectValue(c, mults),
      cost: getCost(c.number),
    });
  }

  const opponentCardsState: CardState[] = [];
  for (let i = 0; i < opponentCards.length; i++) {
    const c = opponentCards[i];
    if (!c) continue;
    const windows = getCardWindows(i);
    const mults = windows.map(w => opponentMultByWindow[w]);
    opponentCardsState.push({
      card: c,
      nextTriggerTime: c.number,
      effectType: getEffectType(c.suit),
      baseEffectValue: calcEffectValue(c, mults),
      cost: getCost(c.number),
    });
  }

  // 3. 初始化英雄状态
  const player: HeroBattleState = { hp: INITIAL_HP, shield: 0, dotStack: [] };
  const opponent: HeroBattleState = { hp: INITIAL_HP, shield: 0, dotStack: [] };

  // 4. 战斗模拟
  const events: BattleEvent[] = [];
  const states: StateSnapshot[] = [];
  let time = 0;
  const dt = 0.1; // 模拟精度 0.1s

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

    // 4a. 处理 DoT 每秒伤害
    const prevSecond = Math.floor(time - dt);
    const currentSecond = Math.floor(time);
    if (currentSecond > prevSecond) {
      // 玩家 DoT 对对手造成伤害
      applyDotTick(opponent, 'player', time, events);
      // 对手 DoT 对玩家造成伤害
      applyDotTick(player, 'opponent', time, events);
      pushState(time);

      // 检查是否战败
      if (checkDefeat(player, opponent, time, events)) {
        states.push({ time, playerHp: player.hp, opponentHp: opponent.hp, playerShield: player.shield, opponentShield: opponent.shield });
        return buildResult(player, opponent, time, events, states);
      }
    }

    // 4b. 处理卡牌 CD 触发
    // 玩家卡牌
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

    // 对手卡牌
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

  // 超时：HP 高者胜
  states.push({ time, playerHp: player.hp, opponentHp: opponent.hp, playerShield: player.shield, opponentShield: opponent.shield });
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
      owner.shield += ev;
      events.push({ time, cardId: cs.card.id, effectType: AcEffectType.SHIELD, effectValue: ev, source });
      break;
    }

    case AcEffectType.ATTACK: {
      let damage = ev;
      // ♠A 破甲 50%
      if (cs.card.number === 14) {
        const pierce = Math.floor(enemy.shield * 0.5);
        damage += pierce;
      }
      // 先扣护盾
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
      // ♣A DoT 无限叠加（无时间限制）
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
  _source: 'player' | 'opponent',
  _time: number,
  _events: BattleEvent[],
): void {
  let totalDmg = 0;
  for (const dot of target.dotStack) {
    totalDmg += dot.damagePerSecond;

    if (dot.remainingDuration !== Infinity) {
      dot.remainingDuration -= 1;
    }
  }

  target.dotStack = target.dotStack.filter(d => d.remainingDuration > 0 || d.remainingDuration === Infinity);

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
    winner = 'player'; // Double KO → 玩家胜
  } else if (opponentDead) {
    winner = 'player';
  } else if (playerDead) {
    winner = 'opponent';
  } else {
    // 超时，HP 高者胜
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
  const multByWindow = windows.map(w => w.multiplier);

  let totalHeal = 0;
  let totalAttack = 0;
  let totalShield = 0;
  let totalDot = 0;

  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    if (!card) continue;
    const cardWindows = getCardWindows(i);
    const mults = cardWindows.map(w => multByWindow[w]);
    const bestMult = mults.length > 0 ? Math.max(...mults) : 0;
    const effectValue = card.number * card.rank * bestMult;

    switch (getEffectType(card.suit)) {
      case AcEffectType.HEAL: totalHeal += effectValue; break;
      case AcEffectType.SHIELD: totalShield += effectValue; break;
      case AcEffectType.ATTACK: totalAttack += effectValue; break;
      case AcEffectType.DOT: totalDot += effectValue; break;
    }
  }

  return { hp: totalHeal, attack: totalAttack, shield: totalShield, dot: totalDot };
}
