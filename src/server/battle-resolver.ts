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
import type { WindowResult, BattleResult, BattleEvent, HeroBattleState, StateSnapshot, DotStack, HotStack } from '../types/golem.js';
import type { SynergyState } from '../types/synergy.js';

// ─── 常量 ────────────────────────────────────────────

const INITIAL_HP = 300;
const BATTLE_TIME_LIMIT = 60; // 60 秒安全上限
const MULTIPLIER_DECAY = 0.5;  // 倍率叠加衰减系数

// ─── 流派辅助函数 ─────────────────────────────────────

/** 查找流派状态 */
function synergyFrom(synergies: SynergyState[] | undefined, id: string): SynergyState | undefined {
  return synergies?.find(s => s.id === id);
}

/** 检查流派是否至少达到指定阶 */
function isSynergyActive(synergies: SynergyState[] | undefined, id: string, minTier: number = 1): boolean {
  const s = synergyFrom(synergies, id);
  return s !== undefined && s.activeTier >= minTier;
}

/** 获取流派总星数 */
function synergyStars(synergies: SynergyState[] | undefined, id: string): number {
  return synergyFrom(synergies, id)?.totalStars ?? 0;
}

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
  hasTriggered?: boolean; // 用于 💥重击 首轮判定
}

/**
 * 模拟一场战斗
 *
 * @param playerCards 玩家 9 张牌
 * @param opponentCards 对手 9 张牌
 * @param playerSynergies 玩家流派激活状态（可选）
 * @returns 战斗结果
 */
export function resolveBattle(
  playerCards: (AcCard | null)[],
  opponentCards: (AcCard | null)[],
  playerSynergies?: SynergyState[],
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

    // 初始CD
    let nextTriggerTime: number = c.number;

    // ⑨ ⚡ 快攻: CD缩减
    if (isSynergyActive(playerSynergies, 'swift-rush')) {
      const stars = synergyStars(playerSynergies, 'swift-rush');
      let reductionPct: number;
      let penalty = 1;
      if (isSynergyActive(playerSynergies, 'swift-rush', 3)) {
        reductionPct = 0.25 + stars * 0.003;
      } else if (isSynergyActive(playerSynergies, 'swift-rush', 2)) {
        reductionPct = 0.15 + stars * 0.005;
        penalty = 0.9; // 效果-10%
      } else {
        reductionPct = stars * 0.008;
      }
      nextTriggerTime = Math.max(1, Math.round(c.number * (1 - reductionPct * penalty)));
    }

    // ⑩ 💥 重击: 首轮CD缩减
    if (isSynergyActive(playerSynergies, 'heavy-strike')) {
      const stars = synergyStars(playerSynergies, 'heavy-strike');
      let cdReduction: number;
      if (isSynergyActive(playerSynergies, 'heavy-strike', 2)) {
        cdReduction = 0.25 + stars * 0.003;
      } else {
        cdReduction = 0.15 + stars * 0.005;
      }
      nextTriggerTime = Math.max(1, Math.round(nextTriggerTime * (1 - cdReduction)));
    }

    playerCardsState.push({
      card: c,
      nextTriggerTime,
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
  const player: HeroBattleState = { hp: INITIAL_HP, shield: 0, dotStack: [], hotStack: [] };
  const opponent: HeroBattleState = { hp: INITIAL_HP, shield: 0, dotStack: [], hotStack: [] };

  // ⑥ ♦ 不破金盾 Tier 2: 开场护盾
  if (isSynergyActive(playerSynergies, 'diamond-bulwark', 2)) {
    const stars = synergyStars(playerSynergies, 'diamond-bulwark');
    player.shield += 10 + stars * 2;
  }

  // 5. 战斗模拟
  const events: BattleEvent[] = [];
  const states: StateSnapshot[] = [];
  let time = 0;
  const dt = 0.2; // 模拟精度 0.2s

  /** 计算当前 DoT Stack 数据 */
  function getDotStats(dotStack: DotStack[]): { stacks: number; dps: number } {
    let dps = 0;
    for (const dot of dotStack) {
      dps += dot.damagePerSecond;
    }
    return { stacks: dotStack.length, dps };
  }

  /** 计算当前 HoT Stack 数据 */
  function getHotStats(hotStack: HotStack[]): { stacks: number; hps: number } {
    let hps = 0;
    for (const hot of hotStack) {
      hps += hot.healPerSecond;
    }
    return { stacks: hotStack.length, hps };
  }

  /** 构建完整状态快照 */
  function snap(t: number): StateSnapshot {
    const pDot = getDotStats(player.dotStack);
    const oDot = getDotStats(opponent.dotStack);
    const pHot = getHotStats(player.hotStack);
    const oHot = getHotStats(opponent.hotStack);
    return {
      time: t,
      playerHp: player.hp,
      opponentHp: opponent.hp,
      playerShield: player.shield,
      opponentShield: opponent.shield,
      playerDotStacks: pDot.stacks,
      opponentDotStacks: oDot.stacks,
      playerDotDps: pDot.dps,
      opponentDotDps: oDot.dps,
      playerHotStacks: pHot.stacks,
      opponentHotStacks: oHot.stacks,
      playerHotHps: pHot.hps,
      opponentHotHps: oHot.hps,
    };
  }

  // 初始状态快照
  states.push(snap(0));

  /** 记录状态快照（仅在值有变化时） */
  function pushState(t: number) {
    const last = states[states.length - 1];
    const next = snap(t);
    if (last.playerHp !== next.playerHp || last.opponentHp !== next.opponentHp ||
        last.playerShield !== next.playerShield || last.opponentShield !== next.opponentShield ||
        last.playerDotStacks !== next.playerDotStacks || last.opponentDotStacks !== next.opponentDotStacks ||
        last.playerHotStacks !== next.playerHotStacks || last.opponentHotStacks !== next.opponentHotStacks) {
      states.push(next);
    }
  }

  while (time < BATTLE_TIME_LIMIT) {
    time = Math.round((time + dt) * 10) / 10;

    // 5a. 处理每秒持续效果（DoT 伤害 + HoT 治疗）
    const prevSecond = Math.floor(time - dt);
    const currentSecond = Math.floor(time);
    if (currentSecond > prevSecond) {
      // DoT 跳伤（敌方英雄承受）
      applyDotTick(opponent, 'player', time, events, playerSynergies);
      applyDotTick(player, 'opponent', time, events, playerSynergies);
      // HoT 跳治疗（己方英雄受益）
      applyHotTick(player, 'player', time, events, playerSynergies);
      applyHotTick(opponent, 'opponent', time, events, playerSynergies);
      pushState(time);

      // ⑨ ♥ 永恒之心 Tier 3: 每8s群体回复
      if (isSynergyActive(playerSynergies, 'heart-eternal', 3) && Math.floor(time) % 8 === 0 && Math.floor(time) > 0) {
        const healTick = Math.round(3 + synergyStars(playerSynergies, 'heart-eternal') * 0.5);
        player.hp += healTick;
        events.push({ time, cardId: 'synergy-heart-eternal', effectType: AcEffectType.HEAL, effectValue: healTick, source: 'player' });
        pushState(time);
      }

      if (checkDefeat(player, opponent, time, events)) {
        states.push(snap(time));
        return buildResult(player, opponent, time, events, states);
      }
    }

    // 5b. 处理卡牌 CD 触发
    for (const cs of playerCardsState) {
      if (time >= cs.nextTriggerTime) {
        const prevOpponentHp = opponent.hp;
        const wasFirstTrigger = !cs.hasTriggered; // 记录是否首轮（用于重击判定）
        triggerCard(cs, player, opponent, 'player', time, events, playerSynergies);
        cs.nextTriggerTime = time + cs.card.number;

        // ⑧ ♠ 暗影刺杀 Tier 2: 击杀刷新CD — 仅在实际击杀时触发
        if (isSynergyActive(playerSynergies, 'spade-assassin', 2) && cs.effectType === AcEffectType.ATTACK) {
          if (prevOpponentHp > 0 && opponent.hp <= 0) {
            const refreshChance = 0.30 + synergyStars(playerSynergies, 'spade-assassin') * 0.01;
            if (Math.random() < refreshChance) {
              cs.nextTriggerTime = time; // 立即刷新
            }
          }
        }

        // ⑩ 💥 重击 Tier 3: 首轮后CD+15%（不覆盖击杀刷新）
        if (!wasFirstTrigger && isSynergyActive(playerSynergies, 'heavy-strike', 3) && cs.nextTriggerTime !== time) {
          cs.nextTriggerTime = time + Math.round(cs.card.number * 1.15);
        }

        pushState(time);
        if (checkDefeat(player, opponent, time, events)) {
          states.push(snap(time));
          return buildResult(player, opponent, time, events, states);
        }
      }
    }

    for (const cs of opponentCardsState) {
      if (time >= cs.nextTriggerTime) {
        triggerCard(cs, opponent, player, 'opponent', time, events, playerSynergies);
        cs.nextTriggerTime = time + cs.card.number;
        pushState(time);
        if (checkDefeat(player, opponent, time, events)) {
          states.push(snap(time));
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

    states.push(snap(time));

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
  playerSynergies?: SynergyState[],
): void {
  let ev = cs.baseEffectValue;

  // 💥 重击 Tier 2/3: 首轮伤害加成（只在玩家方生效）
  if (source === 'player' && !cs.hasTriggered) {
    if (isSynergyActive(playerSynergies, 'heavy-strike', 3)) {
      ev *= 2;
      cs.hasTriggered = true;
    } else if (isSynergyActive(playerSynergies, 'heavy-strike', 2)) {
      ev *= 1.3;
      cs.hasTriggered = true;
    }
  }

  switch (cs.effectType) {
    case AcEffectType.HEAL: {
      // ① ♥ 永恒之心 Tier 1: 全体治疗加成
      let healBonus = 1;
      if (source === 'player' && isSynergyActive(playerSynergies, 'heart-eternal', 1)) {
        healBonus = 1 + synergyStars(playerSynergies, 'heart-eternal') * 0.03;
      }

      const totalHeal = (cs.card.number === 14 ? ev * 2 : ev) * healBonus; // ♥A 治疗翻倍
      // 50% 即时 + 50% HoT（4 秒衰减）
      const instantHeal = Math.floor(totalHeal * 0.5);
      const hotTotal = totalHeal - instantHeal;
      const hotDps = Math.max(1, Math.round((hotTotal + 6) / 4));

      // 即时治疗
      owner.hp += instantHeal;
      events.push({ time, cardId: cs.card.id, effectType: AcEffectType.HEAL, effectValue: instantHeal, source });

      // ② ♥ 永恒之心 Tier 2: 溢出→护盾
      if (source === 'player' && isSynergyActive(playerSynergies, 'heart-eternal', 2)) {
        const stars = synergyStars(playerSynergies, 'heart-eternal');
        const overflowShield = Math.floor(instantHeal * (stars * 0.02));
        if (overflowShield > 0) {
          owner.shield += overflowShield;
          events.push({ time, cardId: 'synergy-heart-eternal', effectType: AcEffectType.SHIELD, effectValue: overflowShield, source });
        }
      }

      // 挂 HoT 层
      owner.hotStack.push({
        sourceCardId: cs.card.id,
        healPerSecond: hotDps,
        remainingDuration: 4,
      });
      events.push({ time, cardId: cs.card.id, effectType: AcEffectType.HEAL_HOT, effectValue: hotDps, source });
      break;
    }

    case AcEffectType.SHIELD: {
      // ⑤ ♦ 不破金盾 Tier 1: 全体护盾加成
      let shieldBonus = 1;
      if (source === 'player' && isSynergyActive(playerSynergies, 'diamond-bulwark', 1)) {
        shieldBonus = 1 + synergyStars(playerSynergies, 'diamond-bulwark') * 0.03;
      }

      const shieldAmount = Math.round((cs.card.number === 14 ? ev * 2 : ev) * shieldBonus); // ♦A 护盾翻倍
      owner.shield += shieldAmount;
      events.push({ time, cardId: cs.card.id, effectType: AcEffectType.SHIELD, effectValue: shieldAmount, source });
      break;
    }

    case AcEffectType.ATTACK: {
      // ③ ♠ 暗影刺杀 Tier 1: 全体攻击加成
      let atkBonus = 1;
      if (source === 'player' && isSynergyActive(playerSynergies, 'spade-assassin', 1)) {
        atkBonus = 1 + synergyStars(playerSynergies, 'spade-assassin') * 0.03;
      }

      // ④ ♠ 暗影刺杀 Tier 3: 双倍概率
      let dmgMultiplier = 1;
      if (source === 'player' && isSynergyActive(playerSynergies, 'spade-assassin', 3)) {
        const critChance = 0.10 + synergyStars(playerSynergies, 'spade-assassin') * 0.005;
        if (Math.random() < critChance) {
          dmgMultiplier = 2;
        }
      }

      // ♠♣ 黑死病 Tier 3: 每层DoT使攻击+5%
      let dotAtkBonus = 1;
      if (source === 'player' && isSynergyActive(playerSynergies, 'black-death', 3)) {
        dotAtkBonus = 1 + enemy.dotStack.length * 0.05;
      }

      const evAdjusted = Math.round(ev * atkBonus * dmgMultiplier * dotAtkBonus);

      // ♠ 穿透机制:
      //   有盾 → 打盾 full ev + 穿透 50%ev 到血量 (♠A 穿透 100%ev)
      //   无盾 → 双倍伤害 2×ev 到血量
      const shieldBefore = enemy.shield;
      if (enemy.shield > 0) {
        const pierce = cs.card.number === 14 ? evAdjusted : Math.floor(evAdjusted * 0.5);
        enemy.shield = Math.max(0, enemy.shield - evAdjusted);
        enemy.hp = Math.max(0, enemy.hp - pierce);
      } else {
        enemy.hp = Math.max(0, enemy.hp - evAdjusted * 2);
      }
      events.push({ time, cardId: cs.card.id, effectType: AcEffectType.ATTACK, effectValue: evAdjusted, source });

      // ⑤ ♠♥ 嗜血 Tier 1+2: 攻击→治疗转换（分层吸血率叠加）
      if (source === 'player' && isSynergyActive(playerSynergies, 'bloodthirst', 1)) {
        const stars = synergyStars(playerSynergies, 'bloodthirst');
        let lifestealPct = 0.20 + stars * 0.005; // T1: 基础吸血
        if (isSynergyActive(playerSynergies, 'bloodthirst', 2)) {
          lifestealPct += stars * 0.005; // T2: 额外吸血率
        }
        const healAmount = Math.max(1, Math.floor(evAdjusted * lifestealPct));
        owner.hp += healAmount;

        // ♠♥ 嗜血 Tier 3: 溢出治疗 2:1 → 真实伤害 (简化版，无需buff系统)
        if (isSynergyActive(playerSynergies, 'bloodthirst', 3)) {
          const overflow = Math.max(0, owner.hp - INITIAL_HP);
          if (overflow > 0) {
            const trueDmg = Math.floor(overflow / 2);
            owner.hp = INITIAL_HP;
            if (trueDmg > 0) {
              enemy.hp = Math.max(0, enemy.hp - trueDmg);
              events.push({ time, cardId: `synergy-bloodthirst`, effectType: AcEffectType.ATTACK, effectValue: trueDmg, source });
            }
          }
        }

        events.push({ time, cardId: cs.card.id, effectType: AcEffectType.HEAL, effectValue: healAmount, source });
      }

      // ⑧ ♠♣ 黑死病 Tier 1: 攻击刷新DoT持续时间
      if (source === 'player' && isSynergyActive(playerSynergies, 'black-death', 1)) {
        for (const dot of enemy.dotStack) {
          dot.remainingDuration = Math.max(dot.remainingDuration, 8);
        }
      }

      // ⑨ ♠♣ 黑死病 Tier 2: 攻击额外挂1层DoT
      if (source === 'player' && isSynergyActive(playerSynergies, 'black-death', 2)) {
        enemy.dotStack.push({
          sourceCardId: cs.card.id,
          damagePerSecond: Math.round(ev),
          remainingDuration: 8,
        });
      }

      // ♦♣ 荆棘 Tier 1+3: 受击反DoT（玩家作为防守方时）
      if (source === 'opponent' && shieldBefore > 0) {
        if (isSynergyActive(playerSynergies, 'thorn-poison', 1)) {
          let retalDmg = Math.max(1, Math.floor(evAdjusted * 0.15));
          if (isSynergyActive(playerSynergies, 'thorn-poison', 2)) {
            retalDmg = Math.round(retalDmg * (1 + synergyStars(playerSynergies, 'thorn-poison') * 0.01));
          }
          owner.dotStack.push({
            sourceCardId: 'synergy-thorn-poison',
            damagePerSecond: retalDmg,
            remainingDuration: 8,
          });
        }
        // ♦♣ 荆棘 Tier 3: 护盾击破时挂3层DoT
        if (isSynergyActive(playerSynergies, 'thorn-poison', 3) && enemy.shield === 0) {
          const baseDmg = Math.max(1, Math.floor(evAdjusted * 0.15));
          for (let i = 0; i < 3; i++) {
            owner.dotStack.push({
              sourceCardId: 'synergy-thorn-poison-break',
              damagePerSecond: baseDmg,
              remainingDuration: 8,
            });
          }
        }
      }

      // ♥♦ 圣盾 Tier 3: 护盾吸收伤害→回血
      if (source === 'opponent' && shieldBefore > 0 && isSynergyActive(playerSynergies, 'sacred-cycle', 3)) {
        const absorbed = Math.min(shieldBefore, evAdjusted);
        if (absorbed >= 100) {
          const healFromAbsorb = Math.floor(absorbed / 100) * 5;
          enemy.hp += healFromAbsorb;
        }
      }

      // ♦ 不破金盾 Tier 3: 护盾击破反伤
      if (source === 'opponent' && shieldBefore > 0 && enemy.shield === 0 && isSynergyActive(playerSynergies, 'diamond-bulwark', 3)) {
        const stars = synergyStars(playerSynergies, 'diamond-bulwark');
        const counterPct = 0.15 + stars * 0.005;
        const counterDmg = Math.max(1, Math.floor(evAdjusted * counterPct));
        owner.hp = Math.max(0, owner.hp - counterDmg);
        events.push({ time, cardId: 'synergy-diamond-bulwark', effectType: AcEffectType.ATTACK, effectValue: counterDmg, source: 'player' });
      }

      break;
    }

    case AcEffectType.DOT: {
      // ⑦ ♣ 瘟疫之源 Tier 1+2: DoT伤害加成（T2追加额外百分伤害）
      let dotBonus = 1;
      if (source === 'player' && isSynergyActive(playerSynergies, 'plague-source', 1)) {
        dotBonus = 1 + synergyStars(playerSynergies, 'plague-source') * 0.03;
      }
      if (source === 'player' && isSynergyActive(playerSynergies, 'plague-source', 2)) {
        dotBonus += synergyStars(playerSynergies, 'plague-source') * 0.002; // T2: extra +0.2%/star
      }

      const evAdjusted = Math.round(ev * dotBonus);
      const duration = cs.card.number === 14 ? Infinity : 8;
      enemy.dotStack.push({
        sourceCardId: cs.card.id,
        damagePerSecond: evAdjusted,
        remainingDuration: duration,
      });
      events.push({ time, cardId: cs.card.id, effectType: AcEffectType.DOT, effectValue: evAdjusted, source });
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
  playerSynergies?: SynergyState[],
): void {
  let totalDmg = 0;
  const dmgByCard = new Map<string, number>();

  for (const dot of target.dotStack) {
    const tickDmg = Math.max(0, dot.damagePerSecond);
    totalDmg += tickDmg;
    // 有盾时 DoT 衰减翻倍（护盾能量干扰毒素）
    const decay = target.shield > 0 ? 2 : 1;
    dot.damagePerSecond -= decay;
    if (dot.damagePerSecond < 0) dot.damagePerSecond = 0;
    if (dot.remainingDuration !== Infinity) {
      dot.remainingDuration -= 1;
    }

    if (tickDmg > 0) {
      dmgByCard.set(dot.sourceCardId, (dmgByCard.get(dot.sourceCardId) ?? 0) + tickDmg);
    }
  }

  target.dotStack = target.dotStack.filter(d => d.remainingDuration > 0 || d.remainingDuration === Infinity);

  // ♣ 瘟疫之源 Tier 3: 传染（玩家DoT对敌人造成伤害时）
  if (source === 'opponent' && isSynergyActive(playerSynergies, 'plague-source', 3) && totalDmg > 0) {
    const spreadChance = 0.05 + synergyStars(playerSynergies, 'plague-source') * 0.003;
    if (Math.random() < spreadChance) {
      const avgDps = Math.max(1, Math.round(totalDmg / Math.max(1, dmgByCard.size)));
      target.dotStack.push({
        sourceCardId: 'synergy-plague-spread',
        damagePerSecond: avgDps,
        remainingDuration: 8,
      });
      events.push({ time, cardId: 'synergy-plague-spread', effectType: AcEffectType.DOT, effectValue: avgDps, source });
    }
  }

  // ♥♦ 圣盾 Tier 3: 护盾吸收伤害→回血（DoT场景）
  if (source === 'opponent' && totalDmg > 0 && target.shield > 0 && isSynergyActive(playerSynergies, 'sacred-cycle', 3)) {
    const absorbed = Math.min(target.shield, totalDmg);
    if (absorbed >= 100) {
      const healFromAbsorb = Math.floor(absorbed / 100) * 5;
      target.hp += healFromAbsorb;
    }
  }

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

/** HoT 每秒跳治疗 */
function applyHotTick(
  target: HeroBattleState,
  source: 'player' | 'opponent',
  time: number,
  events: BattleEvent[],
  playerSynergies?: SynergyState[],
): void {
  let totalHeal = 0;
  const healByCard = new Map<string, number>();

  for (const hot of target.hotStack) {
    const tickHeal = Math.max(0, hot.healPerSecond);
    totalHeal += tickHeal;
    hot.healPerSecond -= 1;
    if (hot.healPerSecond < 0) hot.healPerSecond = 0;
    hot.remainingDuration -= 1;

    if (tickHeal > 0) {
      healByCard.set(hot.sourceCardId, (healByCard.get(hot.sourceCardId) ?? 0) + tickHeal);
    }
  }

  target.hotStack = target.hotStack.filter(h => h.remainingDuration > 0);

  // ♥♦ 圣盾 Tier 1+2: HoT→护盾转换（玩家HoT回复时）
  if (source === 'player' && isSynergyActive(playerSynergies, 'sacred-cycle', 1) && totalHeal > 0) {
    let conversionRate = 0.20;
    if (isSynergyActive(playerSynergies, 'sacred-cycle', 2)) {
      conversionRate += synergyStars(playerSynergies, 'sacred-cycle') * 0.005;
    }
    const healToShield = Math.floor(totalHeal * conversionRate);
    if (healToShield > 0) {
      target.shield += healToShield;
      events.push({ time, cardId: 'synergy-sacred-cycle', effectType: AcEffectType.SHIELD, effectValue: healToShield, source });
    }
  }

  // 为每个产生治疗的 HoT 源卡牌记录 HOT_TICK 事件
  for (const [cardId, heal] of healByCard) {
    events.push({ time, cardId, effectType: AcEffectType.HOT_TICK, effectValue: heal, source });
  }

  if (totalHeal > 0) {
    target.hp += totalHeal;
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
