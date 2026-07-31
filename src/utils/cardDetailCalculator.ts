/**
 * ♟️ 自走棋扑克模式 — 卡牌详情计算（v2: 流派+位置版）
 *
 * 纯函数。给定 9 槽手牌 + 指定索引 + 流派状态，
 * 计算该牌的流派贡献、位置信息、最终效果值。
 */
import type { AcCard } from '../types/card.js';
import { AcSuit, getEffectType, AcEffectType } from '../types/card.js';
import type { SynergyState } from '../types/synergy.js';
import { checkAllInCondition } from '../server/synergy-engine.js';

// ─── 公开类型 ──────────────────────────────────────────

/** 单张牌在某流派中的贡献信息 */
export interface CardSynergyContribution {
  synergyId: string;
  synergyName: string;
  synergyIcon: string;
  conditionLabel: string;
  current: number;
  required: number;
  activeTier: number;
  totalStars: number;
  contributes: boolean;
}

/** 棋盘位置信息 */
export interface CardPositionInfo {
  index: number;
  /** 孤注一掷等级 */
  allInTier: number;
  isAllInCenter: boolean;
}

/** 单张卡牌战斗数值明细（v2） */
export interface CardBattleDetail {
  card: AcCard;
  cardIndex: number;
  effectType: AcEffectType;
  effectValue: number;
  baseValue: number;
  effectBreakdown: string;
  cd: number;
  synergyContributions: CardSynergyContribution[];
  positionInfo: CardPositionInfo | null;
  /** 💥 聚能重击首击倍率（仅首轮触发放大，非稳态效果值），未激活时为 undefined */
  heavyStrikeMultiplier?: number;
}

// ─── 公开 API ──────────────────────────────────────────

/**
 * 计算单张卡牌的战斗明细（v2）
 * @param cards 9 槽手牌数组
 * @param cardIndex 要计算的卡牌索引
 * @param activeSynergies 当前激活流派状态
 */
export function computeCardDetail(
  cards: (AcCard | null)[],
  cardIndex: number,
  activeSynergies: SynergyState[],
): CardBattleDetail | null {
  const card = cards[cardIndex];
  if (!card) return null;

  const baseValue = card.number * card.rank;
  const effectType = getEffectType(card.suit);
  const cd = card.number;

  // 预计算位置信息（缓存，避免在循环中重复调用）
  const allInTier = checkAllInCondition(cards);
  const isAllInCenter = card.number === 14 && allInTier > 0;

  // 流派贡献
  const synergyContributions: CardSynergyContribution[] = [];

  for (const s of activeSynergies) {
    // 检查此牌是否计入该流派（使用 ID 结构化匹配，不依赖中文文本）
    let contributes = false;
    const suit = card.suit;
    const number = card.number;

    if (s.id === 'all-in') {
      contributes = isAllInCenter;
    } else if (s.id === 'swift-rush') {
      contributes = number >= 2 && number <= 6;
    } else if (s.id === 'heavy-strike') {
      contributes = number >= 10 && number <= 14;
    } else if (s.id === 'bloodthirst') {
      contributes = suit === AcSuit.SPADE || suit === AcSuit.HEART;
    } else if (s.id === 'thorn-poison') {
      contributes = suit === AcSuit.DIAMOND || suit === AcSuit.CLUB;
    } else if (s.id === 'sacred-cycle') {
      contributes = suit === AcSuit.HEART || suit === AcSuit.DIAMOND;
    } else if (s.id === 'black-death') {
      contributes = suit === AcSuit.SPADE || suit === AcSuit.CLUB;
    } else if (s.id === 'heart-eternal') {
      contributes = suit === AcSuit.HEART;
    } else if (s.id === 'spade-assassin') {
      contributes = suit === AcSuit.SPADE;
    } else if (s.id === 'diamond-bulwark') {
      contributes = suit === AcSuit.DIAMOND;
    } else if (s.id === 'plague-source') {
      contributes = suit === AcSuit.CLUB;
    }

    if (contributes) {
      const lastTier = s.tiers[s.tiers.length - 1];
      synergyContributions.push({
        synergyId: s.id,
        synergyName: s.name,
        synergyIcon: s.icon,
        conditionLabel: s.conditionLabel,
        current: lastTier?.current ?? 0,
        required: lastTier?.required ?? 0,
        activeTier: s.activeTier,
        totalStars: s.totalStars,
        contributes: true,
      });
    }
  }

  // 位置信息
  let positionInfo: CardPositionInfo | null = null;
  if (isAllInCenter) {
    positionInfo = {
      index: cardIndex,
      allInTier,
      isAllInCenter,
    };
  }

  // 效果值计算（基础值 + 流派加成）
  let effectValue = baseValue;

  // 简单流派加成估算
  for (const s of activeSynergies) {
    if (s.id === 'heart-eternal' && s.activeTier >= 1) {
      effectValue += Math.round(baseValue * (s.totalStars * 0.03));
    }
    if (s.id === 'spade-assassin' && s.activeTier >= 1) {
      effectValue += Math.round(baseValue * (s.totalStars * 0.03));
    }
    if (s.id === 'diamond-bulwark' && s.activeTier >= 1) {
      effectValue += Math.round(baseValue * (s.totalStars * 0.03));
    }
    if (s.id === 'plague-source' && s.activeTier >= 1) {
      effectValue += Math.round(baseValue * (s.totalStars * 0.03));
    }
    if (s.id === 'all-in' && s.activeTier >= 1 && cardIndex === 4) {
      effectValue += Math.round(baseValue * (s.totalStars * 0.1));
    }
  }

  const bonus = effectValue - baseValue;
  const isDot = effectType === AcEffectType.DOT;
  let displayValue = effectValue;
  let displayBase = baseValue;
  let displayBonus = bonus;
  if (isDot) {
    // ♣ DoT: 引擎按 连续值单次取整（round(ev × (1+瘟疫stars×0.03) × 0.5)），
    // 展示用同一公式，避免「逐项取整后减半」的 ±1 偏差
    let dotPct = 1;
    for (const s of activeSynergies) {
      if (s.id === 'plague-source' && s.activeTier >= 1) dotPct += s.totalStars * 0.03;
    }
    displayBase = Math.max(1, Math.round(baseValue * 0.5));
    displayValue = Math.max(1, Math.round(baseValue * dotPct * 0.5));
    displayBonus = displayValue - displayBase;
  }
  const effectBreakdown = displayBonus > 0
    ? `基础${displayBase} +流派${displayBonus}`
    : `基础${displayBase}`;

  // 💥 聚能重击: 首轮触发放大（10-14 号牌，T1 ×1.5 / T2 ×2.0 / T3 ×3.0，对齐引擎 triggerCard）
  let heavyStrikeMultiplier: number | undefined;
  if (card.number >= 10 && card.number <= 14) {
    const hs = activeSynergies.find(s => s.id === 'heavy-strike');
    if (hs && hs.activeTier >= 1) {
      heavyStrikeMultiplier = hs.activeTier >= 3 ? 3 : hs.activeTier >= 2 ? 2 : 1.5;
    }
  }

  return {
    card,
    cardIndex,
    effectType,
    effectValue: displayValue,
    baseValue,
    effectBreakdown,
    cd,
    synergyContributions,
    positionInfo,
    heavyStrikeMultiplier,
  };
}
