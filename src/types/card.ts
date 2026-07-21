/**
 * 自走棋扑克模式 — 卡牌类型
 */

/** 花色 */
export enum AcSuit {
  HEART = 'heart',      // ♥ 红色 → 治疗
  DIAMOND = 'diamond',  // ♦ 红色 → 护盾
  SPADE = 'spade',      // ♠ 黑色 → 攻击
  CLUB = 'club',        // ♣ 黑色 → DoT
}

/** 牌面数值 (2-14, 11=J, 12=Q, 13=K, 14=A) */
export type AcNumber = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

/** 星级倍率 */
export enum AcRank {
  IRON = 1,       // ★ 黑铁 ×1
  SILVER = 3,     // ★★ 白银 ×3
  GOLD = 6,       // ★★★ 黄金 ×6
  RAINBOW = 12,   // ★★★★ 彩虹 ×12
}

/** 费用等级（由数值决定）*/
export type AcCost = 1 | 2 | 3 | 4 | 5;

/** 自走棋卡牌 */
export interface AcCard {
  /** 唯一标识 */
  id: string;
  /** 花色 */
  suit: AcSuit;
  /** 牌面数值 */
  number: AcNumber;
  /** 星级 */
  rank: AcRank;
}

/** 从数值推导费用 */
export function getCost(number: AcNumber): AcCost {
  if (number >= 2 && number <= 4) return 1;
  if (number >= 5 && number <= 7) return 2;
  if (number >= 8 && number <= 10) return 3;
  if (number >= 11 && number <= 13) return 4;
  return 5; // 14 (A)
}

/** 花色对应的战斗属性 */
export enum AcEffectType {
  HEAL = 'heal',        // ♥ 治疗
  SHIELD = 'shield',    // ♦ 护盾
  ATTACK = 'attack',    // ♠ 攻击
  DOT = 'dot',          // ♣ DoT
}

/** 从花色推导效果类型 */
export function getEffectType(suit: AcSuit): AcEffectType {
  switch (suit) {
    case AcSuit.HEART: return AcEffectType.HEAL;
    case AcSuit.DIAMOND: return AcEffectType.SHIELD;
    case AcSuit.SPADE: return AcEffectType.ATTACK;
    case AcSuit.CLUB: return AcEffectType.DOT;
  }
}

/** 从花色推导是否红色 */
export function isRedSuit(suit: AcSuit): boolean {
  return suit === AcSuit.HEART || suit === AcSuit.DIAMOND;
}

/** 从花色推导是否黑色 */
export function isBlackSuit(suit: AcSuit): boolean {
  return suit === AcSuit.SPADE || suit === AcSuit.CLUB;
}

/** 等级名称映射 */
export const AC_RANK_NAMES: Record<AcRank, string> = {
  [AcRank.IRON]: '黑铁',
  [AcRank.SILVER]: '白银',
  [AcRank.GOLD]: '黄金',
  [AcRank.RAINBOW]: '彩虹',
};

/** 等级英文名称映射 */
export const AC_RANK_NAMES_EN: Record<AcRank, string> = {
  [AcRank.IRON]: 'Iron',
  [AcRank.SILVER]: 'Silver',
  [AcRank.GOLD]: 'Gold',
  [AcRank.RAINBOW]: 'Rainbow',
};

/** 费用名称 */
export const AC_COST_NAMES: Record<AcCost, string> = {
  1: '1费',
  2: '2费',
  3: '3费',
  4: '4费',
  5: '5费',
};

/** 牌面显示名 */
export const AC_NUMBER_NAMES: Record<AcNumber, string> = {
  2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8',
  9: '9', 10: '10', 11: 'J', 12: 'Q', 13: 'K', 14: 'A',
};

/** 获取数值范围的费用映射 */
export const COST_RANGES: Record<AcCost, AcNumber[]> = {
  1: [2, 3, 4],
  2: [5, 6, 7],
  3: [8, 9, 10],
  4: [11, 12, 13],
  5: [14],
};

/** 合成合成费 */
export const MERGE_COST: Record<AcRank, number> = {
  [AcRank.IRON]: 0,     // 不需要合成
  [AcRank.SILVER]: 2,   // ★→★★
  [AcRank.GOLD]: 4,     // ★★→★★★
  [AcRank.RAINBOW]: 8,  // ★★★→★★★★
};
