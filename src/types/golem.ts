/**
 * 自走棋扑克模式 — 战斗与牌型类型
 */

// ─── 德州牌型 ──────────────────────────────────

/** 德州牌型枚举（按强度升序） */
export enum AcHandType {
  HIGH_CARD = 'HIGH_CARD',
  ONE_PAIR = 'ONE_PAIR',
  TWO_PAIR = 'TWO_PAIR',
  THREE_OF_A_KIND = 'THREE_OF_A_KIND',
  STRAIGHT = 'STRAIGHT',
  FLUSH = 'FLUSH',
  FULL_HOUSE = 'FULL_HOUSE',
  FOUR_OF_A_KIND = 'FOUR_OF_A_KIND',
  STRAIGHT_FLUSH = 'STRAIGHT_FLUSH',
  ROYAL_FLUSH = 'ROYAL_FLUSH',
}

/** 牌型倍率表 */
export const HAND_TYPE_MULTIPLIERS: Record<AcHandType, number> = {
  [AcHandType.HIGH_CARD]: 1,
  [AcHandType.ONE_PAIR]: 2,
  [AcHandType.TWO_PAIR]: 3,
  [AcHandType.THREE_OF_A_KIND]: 4,
  [AcHandType.STRAIGHT]: 5,
  [AcHandType.FLUSH]: 6,
  [AcHandType.FULL_HOUSE]: 8,
  [AcHandType.FOUR_OF_A_KIND]: 10,
  [AcHandType.STRAIGHT_FLUSH]: 15,
  [AcHandType.ROYAL_FLUSH]: 20,
};

/** 牌型中文名 */
export const HAND_TYPE_NAMES_CN: Record<AcHandType, string> = {
  [AcHandType.HIGH_CARD]: '高牌',
  [AcHandType.ONE_PAIR]: '一对',
  [AcHandType.TWO_PAIR]: '两对',
  [AcHandType.THREE_OF_A_KIND]: '三条',
  [AcHandType.STRAIGHT]: '顺子',
  [AcHandType.FLUSH]: '同花',
  [AcHandType.FULL_HOUSE]: '葫芦',
  [AcHandType.FOUR_OF_A_KIND]: '四条',
  [AcHandType.STRAIGHT_FLUSH]: '同花顺',
  [AcHandType.ROYAL_FLUSH]: '皇家同花顺',
};

/** @deprecated v2: 溢出系统已移除，由各流派内建牌型挂钩替代 */
export type OverflowRuleType = 'adjacent' | 'even' | 'odd' | 'range' | 'suit';

/** @deprecated v2: 溢出系统已移除 */
export interface OverflowRule {
  type: OverflowRuleType;
  multiplier: number;
  /** 顺子区间最小值 (exclusive) */
  rangeMin?: number;
  /** 顺子区间最大值 (exclusive) */
  rangeMax?: number;
  /** 同花 */
  suit?: import('./card.js').AcSuit;
}

/** 窗口结算结果 */
export interface WindowResult {
  startIndex: number;
  handType: AcHandType;
  multiplier: number;
  cards: import('./card.js').AcCard[];
  /** 窗口内关键牌在该窗口中的偏移索引（0-4） */
  keyCardWindowIndices: number[];
}

// ─── 战斗状态 ──────────────────────────────────

/** 卡牌战斗属性计算中间结果 */
export interface CardBattleStats {
  /** 效果值 = 牌面数值 × 星级倍率 × 窗口倍率 */
  effectValue: number;
  /** 效果类型 */
  effectType: import('./card.js').AcEffectType;
  /** CD（秒）= 牌面数值 */
  cooldown: number;
}

/** 英雄战斗状态 */
export interface HeroBattleState {
  hp: number;
  shield: number;
  dotStack: DotStack[];
  hotStack: HotStack[];
  /** 无敌截止时间（战斗时间），仅玩家端生效 */
  invincibleUntil?: number;
  /** 眩晕截止时间 — 此时间内该方所有卡牌不可触发 */
  stunUntil?: number;
}

/** 单层 DoT */
export interface DotStack {
  sourceCardId: string;
  damagePerSecond: number;
  remainingDuration: number;
}

/** 单层 HoT（治疗缓回） */
export interface HotStack {
  sourceCardId: string;
  healPerSecond: number;
  remainingDuration: number;
}

/** 单次触发事件 */
export interface BattleEvent {
  time: number;
  cardId: string;
  effectType: import('./card.js').AcEffectType;
  effectValue: number;
  source: 'player' | 'opponent';
}

/** 战斗状态快照（用于前端 HP/护盾/中毒/治疗缓回 动画） */
export interface StateSnapshot {
  time: number;
  playerHp: number;
  opponentHp: number;
  playerShield: number;
  opponentShield: number;
  /** 玩家当前中毒层数 */
  playerDotStacks: number;
  /** 对手当前中毒层数 */
  opponentDotStacks: number;
  /** 玩家中毒总 DPS */
  playerDotDps: number;
  /** 对手中毒总 DPS */
  opponentDotDps: number;
  /** 玩家 HoT 层数 */
  playerHotStacks: number;
  /** 对手 HoT 层数 */
  opponentHotStacks: number;
  /** 玩家 HoT 总 HPS */
  playerHotHps: number;
  /** 对手 HoT 总 HPS */
  opponentHotHps: number;
}

/** 战斗结果 */
export interface BattleResult {
  winner: 'player' | 'opponent' | 'draw';
  playerFinalHp: number;
  opponentFinalHp: number;
  totalTime: number;
  events: BattleEvent[];
  states: StateSnapshot[];
}

/** 窗口预览结果（客户端展示用） */
export interface WindowPreview {
  startIndex: number;
  handType: AcHandType;
  name: string;
  multiplier: number;
}

/** 魔像对撞结果（旧版保留，后续删除）*/
export interface GolemStats {
  hp: number;
  attack: number;
}

/** 对撞单轮（旧版保留，后续删除）*/
export interface BattleRound {
  playerHpBefore: number;
  playerAttack: number;
  opponentHpBefore: number;
  opponentAttack: number;
  playerHpAfter: number;
  opponentHpAfter: number;
}
