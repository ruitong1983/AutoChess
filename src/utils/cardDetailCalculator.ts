/**
 * ♟️ 自走棋扑克模式 — 卡牌详情计算（v2: 流派+位置版）
 *
 * 纯函数。给定 9 槽手牌 + 指定索引 + 流派状态，
 * 计算该牌的流派贡献、位置信息、最终效果值。
 */
import type { AcCard } from '../types/card.js';
import { getEffectType, AcEffectType } from '../types/card.js';
import type { SynergyState } from '../types/synergy.js';
import { findResonanceChains, checkAllInCondition } from '../server/synergy-engine.js';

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
  activeHooks: string[];
}

/** 棋盘位置信息 */
export interface CardPositionInfo {
  index: number;
  /** 是否在共振链中 */
  resonanceChain: { chainId: number; indices: number[]; number: number } | null;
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
  const chains = findResonanceChains(cards);
  const chainMatch = chains.find(ch => ch.indices.includes(cardIndex));
  const allInTier = checkAllInCondition(cards);
  const isAllInCenter = cardIndex === 4 && allInTier > 0;

  // 流派贡献
  const synergyContributions: CardSynergyContribution[] = [];

  for (const s of activeSynergies) {
    // 检查此牌是否计入该流派（结构化匹配 SynergyState 的 conditionLabel）
    let contributes = false;
    const suit = card.suit;
    const number = card.number;

    if (s.id === 'resonance') {
      contributes = chainMatch !== null;
    } else if (s.id === 'all-in') {
      contributes = isAllInCenter;
    } else if (s.conditionLabel.includes('各至少')) {
      // 双色流派：检查花色是否匹配
      contributes = s.conditionLabel.includes(suit);
    } else if (s.conditionLabel.includes('数值')) {
      // 数值流派：从 synergy id 反推范围（也可从 tiers 推断）
      if (s.id === 'swift-rush') contributes = number >= 2 && number <= 6;
      else if (s.id === 'heavy-strike') contributes = number >= 10 && number <= 14;
    } else if (s.id === 'heart-eternal' || s.id === 'spade-assassin' ||
               s.id === 'diamond-bulwark' || s.id === 'plague-source') {
      // 纯色流派：conditionLabel 含花色 emoji
      contributes = s.conditionLabel.includes(suit);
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
        activeHooks: s.activeHandRankBonuses
          .filter(h => h.isActive)
          .map(h => h.description),
      });
    }
  }

  // 位置信息
  let positionInfo: CardPositionInfo | null = null;
  if (chainMatch || isAllInCenter) {
    positionInfo = {
      index: cardIndex,
      resonanceChain: chainMatch
        ? { chainId: chainMatch.number, indices: chainMatch.indices, number: chainMatch.number }
        : null,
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
  const effectBreakdown = bonus > 0
    ? `基础${baseValue} +流派${bonus}`
    : `基础${baseValue}`;

  return {
    card,
    cardIndex,
    effectType,
    effectValue,
    baseValue,
    effectBreakdown,
    cd,
    synergyContributions,
    positionInfo,
  };
}
