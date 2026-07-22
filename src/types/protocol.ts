/**
 * 自走棋扑克模式 — API 协议类型
 */
import type { AcSuit, AcNumber, AcRank } from './card.js';

/** 玩家已有卡牌摘要（发送到服务端用于星级对齐） */
export interface OwnedCardInfo {
  suit: AcSuit;
  number: AcNumber;
  rank: AcRank;
}

/** 商店请求体 */
export interface ShopRequestBody {
  day: number;
  ownedCards: OwnedCardInfo[];
}

/** 自走棋消息类型 */
export const AC_API_PATHS = {
  SHOP: '/api/auto-chess/shop',
  MATCH: '/api/auto-chess/match',
  BATTLE: '/api/auto-chess/battle',
  SNAPSHOT: '/api/auto-chess/snapshot',
  POOL: '/api/auto-chess/pool',
  SAVE: '/api/auto-chess/save',
} as const;
