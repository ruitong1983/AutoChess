/**
 * 自走棋扑克模式 — 经济与游戏状态类型
 */
import type { AcCard } from './card.js';
import type { BattleResult } from './golem.js';
import type { AcSnapshot } from './snapshot.js';
import type { ShopItem, ShopType } from './protocol.js';
export type { ShopItem };

/** 游戏进度状态 */
export interface AcGameProgress {
  currentDay: number;
  playerHp: number;
  gold: number;
  isAlive: boolean;
  totalWins: number;
}

/** 自走棋卡牌（含空位）—— 固定 9 槽，null 表示空位 */
export type HandCard = AcCard | null;

/** 完整的客户端游戏状态 */
export interface AcGameState {
  progress: AcGameProgress;
  handCards: HandCard[];       // 固定 length 9，null = 空位
  warehouseCards: AcCard[];
  /** 商店商品列表（5 个固定位，售出后置 null 保留占位） */
  shopItems: (ShopItem | null)[] | null;
  opponent: AcSnapshot | null;
  battleResult: BattleResult | null;
  hasSave: boolean;
}

/** 存档数据 */
export interface SaveData {
  currentDay: number;
  playerHp: number;
  gold: number;
  isAlive: boolean;
  totalWins: number;
  handCards: HandCard[];  // 固定 9 槽（null 保留位置信息）
  warehouseCards: AcCard[];
  /** 当前店类型（多店型系统）可选，兼容旧存档 */
  shopType?: ShopType | null;
  /** 今天是否已刷新（多店型系统）可选，兼容旧存档 */
  hasRefreshedToday?: boolean;
}
