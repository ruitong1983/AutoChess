/**
 * 自走棋扑克模式 — 经济与游戏状态类型
 */
import type { AcCard } from './card.js';
import type { BattleResult } from './golem.js';
import type { AcSnapshot } from './snapshot.js';

/** 商店商品 */
export interface ShopItem {
  card: AcCard;
  price: number;
}

/** 游戏进度状态 */
export interface AcGameProgress {
  currentDay: number;
  playerHp: number;
  gold: number;
  isAlive: boolean;
}

/** 自走棋卡牌（含空位）—— 固定 9 槽，null 表示空位 */
export type HandCard = AcCard | null;

/** 完整的客户端游戏状态 */
export interface AcGameState {
  progress: AcGameProgress;
  handCards: HandCard[];       // 固定 length 9，null = 空位
  warehouseCards: AcCard[];
  shopItems: ShopItem[] | null;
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
  handCards: HandCard[];  // 固定 9 槽（null 保留位置信息）
  warehouseCards: AcCard[];
}
