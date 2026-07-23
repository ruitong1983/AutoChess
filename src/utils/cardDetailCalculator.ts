/**
 * ♟️ 自走棋扑克模式 — 单牌战斗数值明细计算
 *
 * 纯函数。给定 9 槽手牌 + 指定索引，计算该牌在全部 5 个窗口中的
 * 参与情况（关键牌/溢出）、倍率叠加（衰减）、最终效果值等。
 * 客户端展示用，逻辑与 battle-resolver.ts 保持一致。
 */
import type { AcCard } from '../types/card.js';
import { getEffectType, AcEffectType } from '../types/card.js';
import { evaluateWindows } from '../server/hand-evaluator.js';
import type { WindowResult, OverflowRule } from '../types/golem.js';
import { HAND_TYPE_NAMES_CN } from '../types/golem.js';

// ─── 衰减系数（与 battle-resolver.ts 同值）────────────

const MULTIPLIER_DECAY = 0.5;

/** 多倍率从高到低按 0.5^index 衰减叠加 */
function calcStackedMultiplier(multipliers: number[]): number {
  if (multipliers.length === 0) return 0;
  const sorted = [...multipliers].sort((a, b) => b - a);
  let total = 0;
  for (let i = 0; i < sorted.length; i++) {
    total += sorted[i] * Math.pow(MULTIPLIER_DECAY, i);
  }
  return total;
}

// ─── 窗口溢出（与 battle-resolver.ts 同逻辑）─────────

function getWindowBoardPositions(startIndex: number): number[] {
  return [startIndex, startIndex + 1, startIndex + 2, startIndex + 3, startIndex + 4];
}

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

function collectAllMultipliers(
  cardIndex: number,
  windows: WindowResult[],
  allOverflow: Map<number, number[]>,
): number[] {
  const mults: number[] = [];
  for (const w of windows) {
    const windowPositions = getWindowBoardPositions(w.startIndex);
    const posInWindow = windowPositions.indexOf(cardIndex);
    if (posInWindow !== -1 && w.keyCardWindowIndices.includes(posInWindow)) {
      mults.push(w.multiplier);
    }
  }
  const overflowMults = allOverflow.get(cardIndex);
  if (overflowMults) {
    mults.push(...overflowMults);
  }
  return mults;
}

// ─── 公开类型 ──────────────────────────────────────────

/** 单张卡牌在一个窗口中的参与情况 */
export interface CardWindowParticipation {
  windowIndex: number;
  handTypeName: string;
  multiplier: number;
  /** 是否为该窗口的关键牌 */
  isKeyCard: boolean;
  /** 是否为窗口外溢出的目标 */
  isOverflow: boolean;
  overflowRule: OverflowRule | null;
}

/** 单张卡牌战斗数值明细 */
export interface CardBattleDetail {
  card: AcCard;
  /** 卡牌在棋盘中的索引（0-8） */
  cardIndex: number;
  /** 以该卡牌为中心的窗口索引 */
  centeredWindowIndex: number;
  /** 参与的所有窗口（含溢出） */
  windows: CardWindowParticipation[];
  /** 倍率叠加后的总倍率 */
  stackedMultiplier: number;
  /** 基础值 = 牌面数值 × 星级 */
  baseValue: number;
  /** 效果值 = 基础值 × 总倍率 */
  effectValue: number;
  effectType: AcEffectType;
  /** CD（秒）= 牌面数值 */
  cd: number;
}

// ─── 公开 API ──────────────────────────────────────────

/**
 * 计算单张卡牌的战斗明细
 * @param cards 9 槽手牌数组（含 null）
 * @param cardIndex 要计算的卡牌索引（0-8）
 * @returns 明细对象，null 表示该位无牌
 */
export function computeCardDetail(
  cards: (AcCard | null)[],
  cardIndex: number,
): CardBattleDetail | null {
  const card = cards[cardIndex];
  if (!card) return null;

  // 补齐到 9 槽（兼容旧数据）
  const padded = [...cards];
  while (padded.length < 9) padded.push(null);
  const allCards = padded.slice(0, 9);

  const windows = evaluateWindows(allCards);
  const overflow = computeAllOverflow(windows, allCards);

  // ── 参与窗口（牌在窗口内） ──
  const participation: CardWindowParticipation[] = [];

  for (const w of windows) {
    const windowPositions = getWindowBoardPositions(w.startIndex);
    const posInWindow = windowPositions.indexOf(cardIndex);

    if (posInWindow !== -1) {
      participation.push({
        windowIndex: w.startIndex,
        handTypeName: HAND_TYPE_NAMES_CN[w.handType],
        multiplier: w.multiplier,
        isKeyCard: w.keyCardWindowIndices.includes(posInWindow),
        isOverflow: false,
        overflowRule: w.overflowRule,
      });
    }
  }

  // ── 溢出贡献（牌在窗口外但受溢出影响） ──
  const overflowMults = overflow.get(cardIndex);
  if (overflowMults && overflowMults.length > 0) {
    for (const w of windows) {
      const result = computeWindowOverflow(w, allCards);
      if (result.has(cardIndex)) {
        participation.push({
          windowIndex: w.startIndex,
          handTypeName: HAND_TYPE_NAMES_CN[w.handType],
          multiplier: result.get(cardIndex)!,
          isKeyCard: false,
          isOverflow: true,
          overflowRule: w.overflowRule,
        });
      }
    }
  }

  // 按窗口索引排序
  participation.sort((a, b) => a.windowIndex - b.windowIndex);

  // ── 倍率叠加 ──
  const allMults = collectAllMultipliers(cardIndex, windows, overflow);
  const stackedMult = calcStackedMultiplier(allMults);
  const baseValue = card.number * card.rank;

  return {
    card,
    cardIndex,
    centeredWindowIndex: Math.max(0, Math.min(cardIndex - 2, 4)),
    windows: participation,
    stackedMultiplier: stackedMult,
    baseValue,
    effectValue: baseValue * stackedMult,
    effectType: getEffectType(card.suit),
    cd: card.number,
  };
}
