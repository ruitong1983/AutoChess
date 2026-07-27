/**
 * 自走棋扑克模式 — 流派系统类型
 */
import type { AcSuit } from './card.js';
import type { AcHandType } from './golem.js';

/** 流派条件：纯色 / 双色 / 数值范围 / 位置 */
export type SynergyCondition =
  | { type: 'suit'; suit: AcSuit; required: [number, number, number] }
  | { type: 'two_suit'; suits: [AcSuit, AcSuit]; required: [number, number, number] }
  | { type: 'number_range'; range: [number, number]; required: [number, number, number] }
  | { type: 'resonance_chain'; required: [number, number, number] }
  | { type: 'center_card'; required: [number, number, number] };

/** 牌型挂钩定义 */
export interface HandRankHookDef {
  handType: AcHandType;
  effectId: string;
  description: (stars: number) => string;
  /** 仅当该 tier 激活时是否检查挂钩 */
  requiresTierActive: boolean;
}

/** 牌型挂钩运行态 */
export interface HandRankHook {
  handType: AcHandType;
  description: string;
  effectId: string;
  isActive: boolean;
}

/** 单层阶定义 */
export interface SynergyTierDef {
  tier: 1 | 2 | 3;
  required: number;
  /** stars 代入后的效果描述 */
  effectLabel: (stars: number) => string;
  /** v2: 牌型挂钩 */
  handRankHooks?: HandRankHookDef[];
}

/** 流派静态定义 */
export interface SynergyDef {
  id: string;
  name: string;
  icon: string;
  condition: SynergyCondition;
  tiers: [SynergyTierDef, SynergyTierDef, SynergyTierDef];
  aceBreak?: { suit: AcSuit; description: string };
  tags: string[];
}

/** 单层阶运行态 */
export interface SynergyTierState {
  tier: number;
  required: number;
  current: number;
  met: boolean;
  effectLabel: string;
}

/** 流派运行态 */
export interface SynergyState {
  id: string;
  name: string;
  icon: string;
  conditionLabel: string;
  tiers: SynergyTierState[];
  activeTier: number;   // 0=未激活
  totalStars: number;
  hasAceBreak: boolean;
  tags: string[];
  /** v2: 牌型挂钩激活列表 */
  activeHandRankBonuses: HandRankHook[];
  /** 排序权重 */
  sortWeight: number;
}
