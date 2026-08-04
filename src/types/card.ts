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
  SILVER = 2,     // ★★ 白银 ×2
  GOLD = 4,       // ★★★ 黄金 ×4
  RAINBOW = 8,    // ★★★★ 彩虹 ×8
}

/** 英雄 ID（猫猫英雄提供的全局被动） */
export type HeroId = 'samurai' | 'fatty' | 'shopkeep' | null;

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
  /** 剑客猫：每胜一场累积的额外攻击值 */
  bonusAttack?: number;
}

/** 花色对应的战斗属性 */
export enum AcEffectType {
  HEAL = 'heal',        // ♥ 治疗
  SHIELD = 'shield',    // ♦ 护盾
  ATTACK = 'attack',    // ♠ 攻击
  DOT = 'dot',          // ♣ DoT 触发（挂叠层）
  DOT_TICK = 'dot_tick',// ♣ DoT 逐秒跳伤（由 applyDotTick 产生，不计入 trigger 次数）
  HEAL_HOT = 'heal_hot',// ♥ HoT 缓回触发（挂 HotStack）
  HOT_TICK = 'hot_tick',// ♥ HoT 逐秒回血（由 applyHotTick 产生，不计入 trigger 次数）
  FATIGUE = 'fatigue',  // ⏰ 超时疲劳（真实伤害，每秒递增）
  CHARGE = 'charge',    // 🎯 孤注一掷: 附近牌触发给A充能（-1s CD，动画用）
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

/** 牌面显示名 */
export const AC_NUMBER_NAMES: Record<AcNumber, string> = {
  2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8',
  9: '9', 10: '10', 11: 'J', 12: 'Q', 13: 'K', 14: 'A',
};

/** 合成合成费（已取消收费，全部免费） */
export const MERGE_COST: Record<AcRank, number> = {
  [AcRank.IRON]: 0,
  [AcRank.SILVER]: 0,
  [AcRank.GOLD]: 0,
  [AcRank.RAINBOW]: 0,
};
