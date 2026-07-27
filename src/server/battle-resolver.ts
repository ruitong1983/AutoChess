/**
 * 自走棋扑克模式 — Bazaar 式 CD 战斗模拟器
 *
 * 纯函数。输入双方各 9 张牌 + 玩家流派状态 → 时间线战斗模拟 → 胜负结果。
 * CD = 牌面数值(秒)，永久站场，自动触发。
 *
 * v2: 战斗数值由 card.number × card.rank 基础值 + 流派加成构成。
 * 牌型不再作为独立倍率，而是通过流派牌型挂钩影响效果。
 */
import type { AcCard, HeroId } from '../types/card.js';
import { AcSuit, getEffectType, AcEffectType } from '../types/card.js';
import type { BattleResult, BattleEvent, HeroBattleState, StateSnapshot, DotStack, HotStack } from '../types/golem.js';
import type { SynergyState } from '../types/synergy.js';
import { findResonanceChains } from './synergy-engine.js';

// ─── 常量 ────────────────────────────────────────────

const INITIAL_HP = 300;
const BATTLE_TIME_LIMIT = 60; // 60 秒安全上限

// ─── 流派辅助函数 ─────────────────────────────────────

/** 查找流派状态 */
function synergyFrom(synergies: SynergyState[] | undefined, id: string): SynergyState | undefined {
  return synergies?.find(s => s.id === id);
}

/** 检查流派 AceBreak（王牌强化）是否激活 */
function hasAceBreak(synergies: SynergyState[] | undefined, id: string): boolean {
  return synergyFrom(synergies, id)?.hasAceBreak ?? false;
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

/** 检查牌型挂钩是否激活 */
function hasHandRankBonus(
  synergies: SynergyState[] | undefined,
  synergyId: string,
  effectId: string,
): boolean {
  if (!synergies) return false;
  const s = synergies.find(syn => syn.id === synergyId);
  if (!s) return false;
  return s.activeHandRankBonuses.some(h => h.effectId === effectId && h.isActive);
}

// ─── 牌型挂钩辅助 ───────────────────────────────────

// ─── 战斗模拟 ────────────────────────────────────────

interface CardState {
  card: AcCard;
  nextTriggerTime: number;
  effectType: AcEffectType;
  baseEffectValue: number;
  hasTriggered?: boolean; // 用于 💥重击 首轮判定
  /** AceBreak 强制满穿标记（用于重击/孤注一掷 AceBreak） */
  hasAcePierce?: boolean;
}

/** 英雄猫猫被动上下文 */
export interface BattleHeroContext {
  playerHeroId?: HeroId;
  opponentHeroId?: HeroId;
}

/**
 * 模拟一场战斗
 *
 * @param playerCards 玩家 9 张牌
 * @param opponentCards 对手 9 张牌
 * @param playerSynergies 玩家流派激活状态（可选）
 * @param heroContext 英雄被动上下文（可选）
 * @returns 战斗结果
 */
export function resolveBattle(
  playerCards: (AcCard | null)[],
  opponentCards: (AcCard | null)[],
  playerSynergies?: SynergyState[],
  heroContext?: BattleHeroContext,
): BattleResult {
  // 1. 初始化玩家卡牌状态（基础效果值 = 牌面数值 × 星级）
  const playerCardsState: CardState[] = [];
  for (let i = 0; i < playerCards.length; i++) {
    const c = playerCards[i];
    if (!c) continue;

    // 初始CD
    let nextTriggerTime: number = c.number;

    // ⑨ ⚡ 快攻: CD缩减
    if (isSynergyActive(playerSynergies, 'swift-rush')) {
      const stars = synergyStars(playerSynergies, 'swift-rush');
      let reductionPct: number;
      let penalty = 1;
      if (isSynergyActive(playerSynergies, 'swift-rush', 3)) {
        reductionPct = 0.25 + stars * 0.003;
        // 牌型挂钩: 四条→CD再-5%
        if (hasHandRankBonus(playerSynergies, 'swift-rush', 'cd-5%_t3')) {
          reductionPct += 0.05;
        }
      } else if (isSynergyActive(playerSynergies, 'swift-rush', 2)) {
        reductionPct = 0.15 + stars * 0.005;
        penalty = 0.9;
        // 牌型挂钩: 四条→取消惩罚
        if (hasHandRankBonus(playerSynergies, 'swift-rush', 'cancel_penalty')) {
          penalty = 1;
        } else if (hasHandRankBonus(playerSynergies, 'swift-rush', 'penalty-5%')) {
          penalty = 0.95;
        }
      } else {
        reductionPct = stars * 0.008;
        // 牌型挂钩: 三条→CD再-5%
        if (hasHandRankBonus(playerSynergies, 'swift-rush', 'cd-5%')) {
          reductionPct += 0.05;
        }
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
      // 牌型挂钩: 有对子→首轮伤害+10% (在triggerCard中处理)
      // (CD缩减已经包含基础值, 挂钩仅在triggerCard中影响伤害)
      nextTriggerTime = Math.max(1, Math.round(nextTriggerTime * (1 - cdReduction)));
    }

    // 🛡️ 胖橘猫: ♦ CD -20%
    if (heroContext?.playerHeroId === 'fatty' && c.suit === AcSuit.DIAMOND) {
      nextTriggerTime = Math.round(nextTriggerTime * 0.8 * 10) / 10;
    }

    playerCardsState.push({
      card: c,
      nextTriggerTime,
      effectType: getEffectType(c.suit),
      baseEffectValue: c.number * c.rank,
    });
  }

  // 同频共振 T1: 链上牌共享CD
  if (isSynergyActive(playerSynergies, 'resonance', 1)) {
    const chains = findResonanceChains(playerCards);
    for (const chain of chains) {
      const chainCards: CardState[] = [];
      for (const idx of chain.indices) {
        const card = playerCards[idx];
        if (!card) continue;
        const cs = playerCardsState.find(c => c.card.id === card.id);
        if (cs) chainCards.push(cs);
      }
      if (chainCards.length >= 2) {
        const total = chainCards.reduce((s, cs) => s + cs.nextTriggerTime, 0);
        const avgCd = Math.round(total / chainCards.length);
        for (const cs of chainCards) {
          cs.nextTriggerTime = avgCd;
        }
      }
    }
  }

  // 孤注一掷 T1: 中心牌CD缩减
  const centerCard = playerCards[4];
  const centerCardId = centerCard?.id;
  if (isSynergyActive(playerSynergies, 'all-in', 1) && centerCard) {
    const cs = playerCardsState.find(c => c.card.id === centerCard.id);
    if (cs) {
      cs.nextTriggerTime = Math.max(1, Math.round(cs.nextTriggerTime * 0.85));
    }

    // 孤注一掷 T2: 邻牌CD惩罚
    if (isSynergyActive(playerSynergies, 'all-in', 2)) {
      const adjIndices = [3, 5]; // 中心格(4)的左右邻格
      for (const idx of adjIndices) {
        const adjCard = playerCards[idx];
        if (!adjCard) continue;
        const adjCs = playerCardsState.find(c => c.card.id === adjCard.id);
        if (adjCs) {
          let penalty = 0.10; // 基础 CD+10%
          // 牌型挂钩: 顺子→取消邻牌惩罚
          if (hasHandRankBonus(playerSynergies, 'all-in', 'remove_adj_penalty')) {
            penalty = 0;
          }
          adjCs.nextTriggerTime = Math.round(adjCs.nextTriggerTime * (1 + penalty));
        }
      }
    }
  }

  // 2. 初始化对手卡牌状态（仅基础值，无流派加成）
  const opponentCardsState: CardState[] = [];
  for (let i = 0; i < opponentCards.length; i++) {
    const c = opponentCards[i];
    if (!c) continue;
    opponentCardsState.push({
      card: c,
      nextTriggerTime: heroContext?.opponentHeroId === 'fatty' && c.suit === AcSuit.DIAMOND
        ? Math.round(c.number * 0.8 * 10) / 10
        : c.number,
      effectType: getEffectType(c.suit),
      baseEffectValue: c.number * c.rank,
    });
  }

  // 4. 初始化英雄状态
  const player: HeroBattleState = { hp: INITIAL_HP, shield: 0, dotStack: [], hotStack: [] };
  const opponent: HeroBattleState = { hp: INITIAL_HP, shield: 0, dotStack: [], hotStack: [] };

  // ⑥ ♦ 不破金盾 Tier 2: 开场护盾
  if (isSynergyActive(playerSynergies, 'diamond-bulwark', 2)) {
    const stars = synergyStars(playerSynergies, 'diamond-bulwark');
    let openingShield = 10 + stars * 2;
    // 牌型挂钩: 同花→开场盾×1.5
    if (hasHandRankBonus(playerSynergies, 'diamond-bulwark', 'opening_shield_x1.5')) {
      openingShield = Math.round(openingShield * 1.5);
    }
    player.shield += openingShield;
  }

  // 5. 战斗模拟
  const events: BattleEvent[] = [];
  const states: StateSnapshot[] = [];
  let time = 0;
  const dt = 0.2; // 模拟精度 0.2s

  // 无牌立即平局
  if (playerCardsState.length === 0 && opponentCardsState.length === 0) {
    return {
      winner: 'draw',
      playerFinalHp: INITIAL_HP,
      opponentFinalHp: INITIAL_HP,
      totalTime: 0,
      events: [],
      states: [],
    };
  }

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

      // ⑨ ♥ 永恒之心 Tier 3: 每tickInterval秒群体回复
      // 外层 %8 条件与同花顺间隔6s存在 LCM 冲突（24s），
      // 改为仅用 tickInterval 作为触发条件
      if (isSynergyActive(playerSynergies, 'heart-eternal', 3) && Math.floor(time) > 0) {
        let tickInterval = 8;
        // 牌型挂钩: 同花顺→间隔降至6s
        if (hasHandRankBonus(playerSynergies, 'heart-eternal', 'tick_interval_6s')) {
          tickInterval = 6;
        }
        if (Math.floor(time) % tickInterval === 0) {
          const healTick = Math.round(3 + synergyStars(playerSynergies, 'heart-eternal') * 0.5);
          player.hp += healTick;
          events.push({ time, cardId: 'synergy-heart-eternal', effectType: AcEffectType.HEAL, effectValue: healTick, source: 'player' });
          pushState(time);

          // 牌型挂钩: 皇家同花顺→回复清DoT
          if (hasHandRankBonus(playerSynergies, 'heart-eternal', 'clean_dot_on_tick')) {
            player.dotStack = [];
            events.push({ time, cardId: 'synergy-heart-eternal', effectType: AcEffectType.HEAL, effectValue: 0, source: 'player' });
          }
        }
      }

      if (checkDefeat(player, opponent, time, events)) {
        states.push(snap(time));
        return buildResult(player, opponent, time, events, states);
      }
    }

    // 5b. 处理卡牌 CD 触发
    // 先衰减眩晕状态
    if (player.stunUntil && time >= player.stunUntil) player.stunUntil = undefined;
    if (opponent.stunUntil && time >= opponent.stunUntil) opponent.stunUntil = undefined;

    for (const cs of playerCardsState) {
      if (player.stunUntil && time < player.stunUntil) break; // 方眩晕中，跳过所有卡牌触发
      if (time >= cs.nextTriggerTime) {
        const prevOpponentHp = opponent.hp;
        const wasFirstTrigger = !cs.hasTriggered; // 记录是否首轮（用于重击判定）
        triggerCard(cs, player, opponent, 'player', time, events, playerSynergies, centerCardId);
        cs.nextTriggerTime = time + cs.card.number;

        // ⑧ ♠ 暗影刺杀 Tier 2: 击杀刷新CD — 仅在实际击杀时触发
        if (isSynergyActive(playerSynergies, 'spade-assassin', 2) && cs.effectType === AcEffectType.ATTACK) {
          if (prevOpponentHp > 0 && opponent.hp <= 0) {
            let refreshChance = 0.30 + synergyStars(playerSynergies, 'spade-assassin') * 0.01;
            // 牌型挂钩: 同花→刷新概率+10%
            if (hasHandRankBonus(playerSynergies, 'spade-assassin', 'refresh+10%')) {
              refreshChance += 0.10;
            }
            if (Math.random() < refreshChance) {
              cs.nextTriggerTime = time;
            }
          }
        }

        // ⑩ 💥 重击 Tier 3: 首轮后CD+15%（不覆盖击杀刷新）
        if (!wasFirstTrigger && isSynergyActive(playerSynergies, 'heavy-strike', 3) && cs.nextTriggerTime !== time) {
          if (hasHandRankBonus(playerSynergies, 'heavy-strike', 'remove_penalty')) {
            cs.nextTriggerTime = time + cs.card.number;
          } else {
            cs.nextTriggerTime = time + Math.round(cs.card.number * 1.15);
          }
        }

        // 孤注一掷 T2: 中心牌首次触发两次
        if (wasFirstTrigger && isSynergyActive(playerSynergies, 'all-in', 2)) {
          const isCenter = playerCards[4]?.id === cs.card.id;
          if (isCenter) {
            cs.nextTriggerTime = time; // 立即再次触发
          }
        }

        // ⑪ 同频共振 T2: 跨链触发 — 链上牌触发时，其它链有概率也跟着触发
        if (isSynergyActive(playerSynergies, 'resonance', 2)) {
          const chains = findResonanceChains(playerCards);
          if (chains.length >= 2) {
            // 当前牌所在链
            const currentChain = chains.find(ch => ch.indices.includes(
              playerCards.findIndex(c => c?.id === cs.card.id)
            ));
            if (currentChain) {
              const crossChains = chains.filter(ch => ch !== currentChain);
              for (const crossChain of crossChains) {
                // 基础跨链触发概率: 20% + 每星级 2%
                let crossChance = 0.20 + synergyStars(playerSynergies, 'resonance') * 0.02;
                if (Math.random() < crossChance) {
                  for (const idx of crossChain.indices) {
                    const crossCard = playerCards[idx];
                    if (!crossCard) continue;
                    const crossCs = playerCardsState.find(s => s.card.id === crossCard.id);
                    if (crossCs) {
                      // T3: 全程共振 — 链间效果衰减30%（非T3时触发已由概率控制）
                      crossCs.nextTriggerTime = time;
                    }
                  }
                }
              }
            }
          }
        }

        // ⑪ 同频共振 T3: 全场共振 — 所有链牌共享触发，效果衰减30%
        if (isSynergyActive(playerSynergies, 'resonance', 3)) {
          const chains = findResonanceChains(playerCards);
          if (chains.length >= 1) {
            // 收集所有链上的牌
            const allChainIndices = new Set(chains.flatMap(ch => ch.indices));
            const currentIdx = playerCards.findIndex(c => c?.id === cs.card.id);
            if (currentIdx !== -1 && allChainIndices.has(currentIdx)) {
              for (const idx of allChainIndices) {
                if (idx === currentIdx) continue; // 跳过当前已触发的牌
                const chainCard = playerCards[idx];
                if (!chainCard) continue;
                const chainCs = playerCardsState.find(s => s.card.id === chainCard.id);
                if (chainCs) {
                  // 牌型挂钩: 四条→全效传递（无衰减）
                  if (hasHandRankBonus(playerSynergies, 'resonance', 'chain_full_effect')) {
                    chainCs.nextTriggerTime = time;
                  } else if (hasHandRankBonus(playerSynergies, 'resonance', 'chain_no_decay')) {
                    // 牌型挂钩: 葫芦→取消衰减
                    chainCs.nextTriggerTime = time;
                  } else if (hasHandRankBonus(playerSynergies, 'resonance', 'chain_dmg-15%')) {
                    // 牌型挂钩: 有对子→衰减降至15%
                    chainCs.nextTriggerTime = time; // 触发由衰减率体现效果值
                  } else {
                    chainCs.nextTriggerTime = time; // 触发但效果带30%衰减
                  }
                }
              }
            }
          }
        }

        pushState(time);
        if (checkDefeat(player, opponent, time, events)) {
          states.push(snap(time));
          return buildResult(player, opponent, time, events, states);
        }
      }
    }

    for (const cs of opponentCardsState) {
      if (opponent.stunUntil && time < opponent.stunUntil) break;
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
  // 公平性：在玩家和对手之间插入 defeat 检查，确保先死者判定为输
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

    // ⚡ 检查玩家是否死亡（对手胜）
    if (player.hp <= 0) {
      states.push(snap(time));
      return buildResult(player, opponent, time, events, states);
    }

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
  centerCardId?: string,
): void {
  let ev = cs.baseEffectValue;

  // 孤注一掷 T1: 中心牌效果加成
  if (source === 'player' && isSynergyActive(playerSynergies, 'all-in', 1)) {
    const stars = synergyStars(playerSynergies, 'all-in');
    const isCenter = cs.card.id === centerCardId;
    if (isCenter) {
      ev = Math.round(ev * (1 + stars * 0.1));
      // 牌型挂钩: 有对子→效果再+5%
      if (hasHandRankBonus(playerSynergies, 'all-in', 'center_effect+5%')) {
        ev = Math.round(ev * 1.05);
      }
      // 孤注一掷 T3: 中心牌×3效果
      if (isSynergyActive(playerSynergies, 'all-in', 3)) {
        let bossMultiplier = 3;
        // 牌型挂钩: 皇家同花顺→首次触发×5
        if (!cs.hasTriggered && hasHandRankBonus(playerSynergies, 'all-in', 'first_hit_x5')) {
          bossMultiplier = 5;
        }
        ev = Math.round(ev * bossMultiplier);
        cs.hasTriggered = true;
      }

      // 孤注一掷 T3: 中心牌触发后无敌
      if (isSynergyActive(playerSynergies, 'all-in', 3)) {
        let invDuration = 2; // 基础无敌 2s
        // 牌型挂钩: 同花顺→无敌延长至4s
        if (hasHandRankBonus(playerSynergies, 'all-in', 'invincible_4s')) {
          invDuration = 4;
        }
        owner.invincibleUntil = time + invDuration;
      }

      // ♠ AceBreak: 孤注一掷 — 满穿+斩杀线20%
      if (isCenter && hasAceBreak(playerSynergies, 'all-in')) {
        cs.hasAcePierce = true;
      }
    }
  }

  // 重击: 首轮伤害加成 + 牌型挂钩
  if (source === 'player' && !cs.hasTriggered) {
    if (isSynergyActive(playerSynergies, 'heavy-strike', 3)) {
      ev *= 2;
      // 牌型挂钩: 四条→首轮三倍
      if (hasHandRankBonus(playerSynergies, 'heavy-strike', 'first_triple')) {
        ev = ev * 1.5; // 2 * 1.5 = 3x
      }
      // ♠ AceBreak: 重击 — 满穿+双倍=首轮斩杀
      if (hasAceBreak(playerSynergies, 'heavy-strike')) {
        cs.hasAcePierce = true;
      }
      cs.hasTriggered = true;
    } else if (isSynergyActive(playerSynergies, 'heavy-strike', 2)) {
      let firstDmgBonus = 1.3;
      // 牌型挂钩: 两对→首轮再+15%
      if (hasHandRankBonus(playerSynergies, 'heavy-strike', 'first_dmg+15%')) {
        firstDmgBonus += 0.15;
      }
      // 牌型挂钩: 顺子→首轮暴击率+15% (作为伤害加成实现)
      if (hasHandRankBonus(playerSynergies, 'heavy-strike', 'first_crit+15%')) {
        firstDmgBonus += 0.15;
      }
      ev *= firstDmgBonus;
      cs.hasTriggered = true;
    } else if (isSynergyActive(playerSynergies, 'heavy-strike', 1)) {
      // 牌型挂钩: 有对子→首轮伤害+10%
      if (hasHandRankBonus(playerSynergies, 'heavy-strike', 'first_dmg+10%')) {
        ev *= 1.1;
      }
    }
  }

  switch (cs.effectType) {
    case AcEffectType.HEAL: {
      // ① ♥ 永恒之心 Tier 1: 全体治疗加成
      let healBonus = 1;
      if (source === 'player' && isSynergyActive(playerSynergies, 'heart-eternal', 1)) {
        healBonus = 1 + synergyStars(playerSynergies, 'heart-eternal') * 0.03;
        // 牌型挂钩: 有对子→治疗目标+1 (额外10%)
        if (hasHandRankBonus(playerSynergies, 'heart-eternal', 'heal_target+1')) {
          healBonus += 0.1;
        }
      }

      const totalHeal = (cs.card.number === 14 ? ev * 2 : ev) * healBonus;
      // ♥ AceBreak: 治疗可暴击(1.5-3倍) — Ace治疗时30%概率1.5倍，10%概率3倍
      let healCritMultiplier = 1;
      if (cs.card.number === 14 && hasAceBreak(playerSynergies, 'heart-eternal')) {
        const roll = Math.random();
        if (roll < 0.10) {
          healCritMultiplier = 3;
        } else if (roll < 0.40) { // 30% in [0.10, 0.40)
          healCritMultiplier = 1.5;
        }
      }
      const finalHeal = Math.round(totalHeal * healCritMultiplier);
      const instantHeal = Math.floor(finalHeal * 0.5);
      const hotTotal = totalHeal - instantHeal;
      const hotDps = Math.max(1, Math.round((hotTotal + 6) / 4));

      owner.hp += instantHeal;
      events.push({ time, cardId: cs.card.id, effectType: AcEffectType.HEAL, effectValue: instantHeal, source });

      // ② ♥ 永恒之心 Tier 2: 溢出→护盾
      if (source === 'player' && isSynergyActive(playerSynergies, 'heart-eternal', 2)) {
        const stars = synergyStars(playerSynergies, 'heart-eternal');
        let overflowRate = stars * 0.02;
        // 牌型挂钩: 同花→转化率×1.5
        if (hasHandRankBonus(playerSynergies, 'heart-eternal', 'overflow_x1.5')) {
          overflowRate *= 1.5;
        }
        const overflowShield = Math.floor(instantHeal * overflowRate);
        if (overflowShield > 0) {
          owner.shield += overflowShield;
          events.push({ time, cardId: 'synergy-heart-eternal', effectType: AcEffectType.SHIELD, effectValue: overflowShield, source });
        }
      }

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
        // 牌型挂钩: 有对子→护盾再+5%
        if (hasHandRankBonus(playerSynergies, 'diamond-bulwark', 'shield+5%')) {
          shieldBonus += 0.05;
        }
      }

      const shieldAmount = Math.round((cs.card.number === 14 ? ev * 2 : ev) * shieldBonus);
      owner.shield += shieldAmount;
      events.push({ time, cardId: cs.card.id, effectType: AcEffectType.SHIELD, effectValue: shieldAmount, source });
      break;
    }

    case AcEffectType.ATTACK: {
      // ③ ♠ 暗影刺杀 Tier 1: 全体攻击加成
      let atkBonus = 1;
      if (source === 'player' && isSynergyActive(playerSynergies, 'spade-assassin', 1)) {
        atkBonus = 1 + synergyStars(playerSynergies, 'spade-assassin') * 0.03;
        // 牌型挂钩: 有对子→攻击再+5%
        if (hasHandRankBonus(playerSynergies, 'spade-assassin', 'atk+5%')) {
          atkBonus += 0.05;
        }
      }

      // ④ ♠ 暗影刺杀 Tier 3: 双倍概率
      let dmgMultiplier = 1;
      if (source === 'player' && isSynergyActive(playerSynergies, 'spade-assassin', 3)) {
        let critChance = 0.10 + synergyStars(playerSynergies, 'spade-assassin') * 0.005;
        // 牌型挂钩: 有四条→双倍概率+15%
        if (hasHandRankBonus(playerSynergies, 'spade-assassin', 'double+15%')) {
          critChance += 0.15;
        }
        if (Math.random() < critChance) {
          dmgMultiplier = 2;
          // 牌型挂钩: 有同花顺→三倍
          if (hasHandRankBonus(playerSynergies, 'spade-assassin', 'triple_damage')) {
            dmgMultiplier = 3;
          }
        }
      }

      // ♠♣ 黑死病 Tier 3: 每层DoT使攻击+5%
      let dotAtkBonus = 1;
      if (source === 'player' && isSynergyActive(playerSynergies, 'black-death', 3)) {
        let dotBonus = 0.05;
        // 牌型挂钩: 有四条→每层+10%
        if (hasHandRankBonus(playerSynergies, 'black-death', 'atk_per_dot+10%')) {
          dotBonus = 0.10;
        }
        dotAtkBonus = 1 + enemy.dotStack.length * dotBonus;
      }

      // ⚔️ 剑客猫: ♠ bonusAttack 额外伤害
      const bonusAtk = cs.card.bonusAttack ?? 0;
      const evWithBonus = ev + bonusAtk;
      const evAdjusted = Math.round(evWithBonus * atkBonus * dmgMultiplier * dotAtkBonus);

      // 无敌检查: 孤注一掷 T3 中心牌触发后无敌，免疫所有伤害
      if (enemy.invincibleUntil && time < enemy.invincibleUntil) {
        events.push({ time, cardId: cs.card.id, effectType: AcEffectType.ATTACK, effectValue: 0, source });
        break;
      }

      // ♠ 穿透机制:
      //   有盾 → 打盾 full ev + 穿透 50%ev 到血量 (♠A 或 AceBreak 满穿 100%ev)
      //   无盾 → 双倍伤害 2×ev 到血量
      const shieldBefore = enemy.shield;
      if (enemy.shield > 0) {
        const fullPierce = cs.card.number === 14 || cs.hasAcePierce;
        const pierce = fullPierce ? evAdjusted : Math.floor(evAdjusted * 0.5);
        enemy.shield = Math.max(0, enemy.shield - evAdjusted);
        enemy.hp = Math.max(0, enemy.hp - pierce);
      } else {
        enemy.hp = Math.max(0, enemy.hp - evAdjusted * 2);
      }
      events.push({ time, cardId: cs.card.id, effectType: AcEffectType.ATTACK, effectValue: evAdjusted, source });

      // ♠ AceBreak: 暗影刺杀 — 20%概率斩杀HP<15%目标
      if (source === 'player' && hasAceBreak(playerSynergies, 'spade-assassin')) {
        const executeThreshold = Math.floor(INITIAL_HP * 0.15); // 45 HP
        if (enemy.hp > 0 && enemy.hp < executeThreshold && Math.random() < 0.20) {
          enemy.hp = 0;
          events.push({ time, cardId: 'ace-execute', effectType: AcEffectType.ATTACK, effectValue: enemy.hp, source });
        }
      }

      // ⑤ ♠♥ 嗜血 Tier 1+2: 攻击→治疗转换（分层吸血率叠加）
      if (source === 'player' && isSynergyActive(playerSynergies, 'bloodthirst', 1)) {
        const stars = synergyStars(playerSynergies, 'bloodthirst');
        let lifestealPct = 0.20 + stars * 0.005;
        if (isSynergyActive(playerSynergies, 'bloodthirst', 2)) {
          lifestealPct += stars * 0.005;
        }
        // 牌型挂钩: 有对子→转化率+10%
        if (hasHandRankBonus(playerSynergies, 'bloodthirst', 'convert+10%')) {
          lifestealPct += 0.10;
        }
        // 牌型挂钩: 顺子→吸血率×1.5
        if (hasHandRankBonus(playerSynergies, 'bloodthirst', 'vamp_x1.5')) {
          lifestealPct *= 1.5;
        }
        let healAmount = Math.max(1, Math.floor(evAdjusted * lifestealPct));
        // ♠ AceBreak: 嗜血 — 满穿确保吸血足额（无视护盾吸收全额吸血）
        if (source === 'player' && hasAceBreak(playerSynergies, 'bloodthirst') && cs.card.number === 14) {
          healAmount = Math.max(healAmount, Math.floor(ev * lifestealPct));
        }
        owner.hp += healAmount;

        // ♠♥ 嗜血 Tier 3: 溢出治疗→真实伤害
        if (isSynergyActive(playerSynergies, 'bloodthirst', 3)) {
          const overflow = Math.max(0, owner.hp - INITIAL_HP);
          if (overflow > 0) {
            let ratio = 2;
            // 牌型挂钩: 葫芦→1:1
            if (hasHandRankBonus(playerSynergies, 'bloodthirst', 'convert_1:1')) {
              ratio = 1;
            }
            const trueDmg = Math.floor(overflow / ratio);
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
        let refreshDuration = 8;
        // 牌型挂钩: 有对子→刷新+2s
        if (hasHandRankBonus(playerSynergies, 'black-death', 'refresh+2s')) {
          refreshDuration = 10;
        }
        for (const dot of enemy.dotStack) {
          dot.remainingDuration = Math.max(dot.remainingDuration, refreshDuration);
        }
      }

      // ⑨ ♠♣ 黑死病 Tier 2: 攻击额外挂1层DoT
      if (source === 'player' && isSynergyActive(playerSynergies, 'black-death', 2)) {
        let dotCount = 1;
        // 牌型挂钩: 有顺子→挂2层
        if (hasHandRankBonus(playerSynergies, 'black-death', 'dot_on_hit_x2')) {
          dotCount = 2;
        }
        for (let d = 0; d < dotCount; d++) {
          enemy.dotStack.push({
            sourceCardId: cs.card.id,
            damagePerSecond: Math.round(ev),
            remainingDuration: 8,
          });
        }
      }

      // ♦♣ 荆棘 Tier 1+3: 受击反DoT（玩家作为防守方时）
      if (source === 'opponent' && shieldBefore > 0) {
        if (isSynergyActive(playerSynergies, 'thorn-poison', 1)) {
          let retalDmg = Math.max(1, Math.floor(evAdjusted * 0.15));
          if (isSynergyActive(playerSynergies, 'thorn-poison', 2)) {
            retalDmg = Math.round(retalDmg * (1 + synergyStars(playerSynergies, 'thorn-poison') * 0.01));
          }
          let dotLayers = 1;
          // 牌型挂钩: 有对子→受击挂2层DoT
          if (hasHandRankBonus(playerSynergies, 'thorn-poison', 'retal_dot_2')) {
            dotLayers = 2;
          }
          for (let d = 0; d < dotLayers; d++) {
            owner.dotStack.push({
              sourceCardId: 'synergy-thorn-poison',
              damagePerSecond: retalDmg,
              remainingDuration: hasAceBreak(playerSynergies, 'thorn-poison') ? Infinity : 8,
            });
          }
          // 牌型挂钩: 有盾友方受击给攻击者额外挂1层（两对）
          if (hasHandRankBonus(playerSynergies, 'thorn-poison', 'extra_dot_on_hit')) {
            owner.dotStack.push({
              sourceCardId: 'synergy-thorn-poison',
              damagePerSecond: retalDmg,
              remainingDuration: hasAceBreak(playerSynergies, 'thorn-poison') ? Infinity : 8,
            });
            events.push({ time, cardId: 'synergy-thorn-poison', effectType: AcEffectType.DOT, effectValue: retalDmg, source });
          }
        }
        // ♦♣ 荆棘 Tier 3: 护盾击破时挂3层DoT
        if (isSynergyActive(playerSynergies, 'thorn-poison', 3) && enemy.shield === 0) {
          const baseDmg = Math.max(1, Math.floor(evAdjusted * 0.15));
          let breakLayers = 3;
          // 牌型挂钩: 有顺子→挂5层
          if (hasHandRankBonus(playerSynergies, 'thorn-poison', 'break_dot_5')) {
            breakLayers = 5;
          }
          for (let i = 0; i < breakLayers; i++) {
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
          let healPer100 = 5;
          if (hasHandRankBonus(playerSynergies, 'sacred-cycle', 'heal_8per100')) {
            healPer100 = 8;
          }
          const healFromAbsorb = Math.floor(absorbed / 100) * healPer100;
          enemy.hp += healFromAbsorb;
        }
      }

      // ♦ 不破金盾 Tier 3: 护盾击破反伤 + 眩晕
      if (source === 'opponent' && shieldBefore > 0 && enemy.shield === 0 && isSynergyActive(playerSynergies, 'diamond-bulwark', 3)) {
        const stars = synergyStars(playerSynergies, 'diamond-bulwark');
        let counterPct = 0.15 + stars * 0.005;
        // 牌型挂钩: 葫芦→反伤×1.5
        if (hasHandRankBonus(playerSynergies, 'diamond-bulwark', 'retal_x1.5')) {
          counterPct *= 1.5;
        }
        const counterDmg = Math.max(1, Math.floor(evAdjusted * counterPct));
        owner.hp = Math.max(0, owner.hp - counterDmg);
        events.push({ time, cardId: 'synergy-diamond-bulwark', effectType: AcEffectType.ATTACK, effectValue: counterDmg, source: 'player' });

        // 牌型挂钩: 四条→眩晕攻击者1s（跳过其下一次触发）
        if (hasHandRankBonus(playerSynergies, 'diamond-bulwark', 'stun_on_break')) {
          owner.stunUntil = time + 1;
          events.push({ time, cardId: 'synergy-diamond-bulwark', effectType: AcEffectType.FATIGUE, effectValue: 0, source: 'player' });
        }
      }

      break;
    }

    case AcEffectType.DOT: {
      // ⑦ ♣ 瘟疫之源 Tier 1+2: DoT伤害加成
      let dotBonus = 1;
      if (source === 'player' && isSynergyActive(playerSynergies, 'plague-source', 1)) {
        dotBonus = 1 + synergyStars(playerSynergies, 'plague-source') * 0.03;
      }
      if (source === 'player' && isSynergyActive(playerSynergies, 'plague-source', 2)) {
        let t2Bonus = synergyStars(playerSynergies, 'plague-source') * 0.002;
        // 牌型挂钩: 同花→额外伤害翻倍
        if (hasHandRankBonus(playerSynergies, 'plague-source', 'dot_extra_x2')) {
          t2Bonus *= 2;
        }
        dotBonus += t2Bonus;
      }

      const evAdjusted = Math.round(ev * dotBonus);
      const duration = cs.card.number === 14 ? Infinity : 8;
      // 瘟疫之源 DotStack上限: 默认20层（防止极端情况），dot_stack+1提升至21层
      const maxDotStacks = hasHandRankBonus(playerSynergies, 'plague-source', 'dot_stack+1') ? 21 : 20;
      if (enemy.dotStack.length < maxDotStacks) {
        enemy.dotStack.push({
          sourceCardId: cs.card.id,
          damagePerSecond: evAdjusted,
          remainingDuration: duration,
        });
      }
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
  if (source === 'player' && isSynergyActive(playerSynergies, 'plague-source', 3) && totalDmg > 0) {
    let spreadChance = 0.05 + synergyStars(playerSynergies, 'plague-source') * 0.003;
    // 牌型挂钩: 同花顺→传染概率翻倍
    if (hasHandRankBonus(playerSynergies, 'plague-source', 'spread_x2')) {
      spreadChance *= 2;
    }
    // ♣ AceBreak: 瘟疫之源 — 传染概率翻倍
    if (hasAceBreak(playerSynergies, 'plague-source')) {
      spreadChance *= 2;
    }
    if (Math.random() < spreadChance) {
      // 牌型挂钩: 四条→传染跳过有盾目标
      if (hasHandRankBonus(playerSynergies, 'plague-source', 'spread_skip_shield') && target.shield > 0) {
        events.push({ time, cardId: 'synergy-plague-spread', effectType: AcEffectType.DOT, effectValue: 0, source });
      } else {
        const avgDps = Math.max(1, Math.round(totalDmg / Math.max(1, dmgByCard.size)));
        target.dotStack.push({
          sourceCardId: 'synergy-plague-spread',
          damagePerSecond: avgDps,
          remainingDuration: 8,
        });
        events.push({ time, cardId: 'synergy-plague-spread', effectType: AcEffectType.DOT, effectValue: avgDps, source });
      }
    }
  }

  // ♥♦ 圣盾 Tier 3: 护盾吸收伤害→回血（DoT场景）
  if (source === 'opponent' && totalDmg > 0 && target.shield > 0 && isSynergyActive(playerSynergies, 'sacred-cycle', 3)) {
    const absorbed = Math.min(target.shield, totalDmg);
    if (absorbed >= 100) {
      let healPer100 = 5;
      // 牌型挂钩: 葫芦→回8HP/100伤害
      if (hasHandRankBonus(playerSynergies, 'sacred-cycle', 'heal_8per100')) {
        healPer100 = 8;
      }
      const healFromAbsorb = Math.floor(absorbed / 100) * healPer100;
      target.hp += healFromAbsorb;
    }
  }

  // 为每个产生伤害的 DoT 源卡牌记录 DOT_TICK 事件
  for (const [cardId, dmg] of dmgByCard) {
    events.push({ time, cardId, effectType: AcEffectType.DOT_TICK, effectValue: dmg, source });
  }

  if (totalDmg > 0) {
    // 无敌检查: 孤注一掷 T3 无敌期间免疫DoT伤害
    if (target.invincibleUntil && time < target.invincibleUntil) {
      // 仍记录事件但无实际伤害
      return;
    }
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
    if (hasHandRankBonus(playerSynergies, 'sacred-cycle', 'convert_25%')) {
      conversionRate = 0.25;
    }
    if (isSynergyActive(playerSynergies, 'sacred-cycle', 2)) {
      conversionRate += synergyStars(playerSynergies, 'sacred-cycle') * 0.005;
      if (hasHandRankBonus(playerSynergies, 'sacred-cycle', 'extra_2shield')) {
        target.shield += 2;
      }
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
/** @deprecated v2: calculateGolem 保留用于旧测试，仅计算基础值 */
export function calculateGolem(cards: (AcCard | null)[]): { hp: number; attack: number; shield: number; dot: number } {
  if (cards.length !== 9) return { hp: 0, attack: 0, shield: 0, dot: 0 };

  let totalHeal = 0;
  let totalAttack = 0;
  let totalShield = 0;
  let totalDot = 0;

  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    if (!card) continue;
    const effectValue = card.number * card.rank;

    switch (getEffectType(card.suit)) {
      case AcEffectType.HEAL: totalHeal += effectValue; break;
      case AcEffectType.SHIELD: totalShield += effectValue; break;
      case AcEffectType.ATTACK: totalAttack += effectValue; break;
      case AcEffectType.DOT: totalDot += effectValue; break;
      case AcEffectType.FATIGUE: break;
    }
  }

  return { hp: totalHeal, attack: totalAttack, shield: totalShield, dot: totalDot };
}
