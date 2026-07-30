/**
 * 自走棋扑克模式 — API 协议类型
 */
import type { AcCard, AcSuit, AcNumber, AcRank, HeroId } from './card.js';

/** 玩家已有卡牌摘要（发送到服务端用于星级对齐） */
export interface OwnedCardInfo {
  suit: AcSuit;
  number: AcNumber;
  rank: AcRank;
}

/** 商店商品 */
export interface ShopItem {
  card: AcCard;
  price: number;
}

// ─── 商店多店型系统 ──────────────────────────────────

/** 店类型 ID */
export type ShopType = 'red' | 'black' | 'small' | 'medium' | 'large'
  | 'silver' | 'gold' | 'rainbow' | 'extract' | 'fuse'
  | 'even' | 'odd' | 'sale' | 'recolor' | 'repoint';

/** 商店选项请求 */
export interface ShopOptionsRequest {
  day: number;
  eventIndex?: number;
  gameSeed?: number;
}

/** 商店选项响应 */
export interface ShopOptionsResponse {
  options: [ShopType, ShopType];
  day: number;
}

/** 商店生成请求 */
export interface ShopGenerateRequest {
  day: number;
  shopType: ShopType;
  ownedCards: OwnedCardInfo[];
  isRefresh?: boolean;
  gameSeed?: number;
  eventIndex?: number;
}

/** 商店生成响应 */
export interface ShopGenerateResponse {
  day: number;
  items: ShopItem[];
}

// ─── 萃取/融合 API ──────────────────────────────────

/** 萃取请求 */
export interface ExtractRequest {
  card: AcCard;
  ownedCards: OwnedCardInfo[];
}

/** 萃取响应 */
export interface ExtractResponse {
  cardA: AcCard;
  cardB: AcCard;
}

/** 融合请求 */
export interface FuseRequest {
  cardA: AcCard;
  cardB: AcCard;
  ownedCards: OwnedCardInfo[];
}

/** 融合响应 */
export interface FuseResponse {
  card: AcCard;
}

/** 换色请求 */
export interface RecolorRequest {
  card: AcCard;
  ownedCards: OwnedCardInfo[];
}

/** 换色响应 */
export interface RecolorResponse {
  card: AcCard;
}

/** 换点请求 */
export interface RepointRequest {
  card: AcCard;
  ownedCards: OwnedCardInfo[];
}

/** 换点响应 */
export interface RepointResponse {
  card: AcCard;
}

/** 快照保存请求 */
export interface SnapshotRequest {
  playerId: string;
  playerName?: string;
  day: number;
  handCards: AcCard[];
  warehouseCards?: AcCard[];
  heroId?: HeroId;
}

/** 商店请求体（旧，保留向后兼容） */
export interface ShopRequestBody {
  day: number;
  ownedCards: OwnedCardInfo[];
  rngSeed?: number;
}

// ─── 事件池系统 ────────────────────────────────────

/** 事件类型 ID */
export type EventType =
  | 'suit-heart' | 'suit-diamond' | 'suit-spade' | 'suit-club'
  | 'number-small' | 'number-medium' | 'number-large'
  | 'gold-gift' | 'hp-gift' | 'star-infusion'
  | 'silver-gift' | 'gold-gift-rank' | 'rainbow-gift';

/** 选择槽位 — 可以是商店或事件 */
export type ChoiceSlot =
  | { kind: 'shop'; shopType: ShopType }
  | { kind: 'event'; eventType: EventType };

/** 事件选择请求 */
export interface EventChoiceRequest {
  day: number;
  eventIndex: number;
  gameSeed?: number;
}

/** 事件选择响应 — 3 槽位 */
export interface EventChoiceResponse {
  day: number;
  slots: [ChoiceSlot, ChoiceSlot, ChoiceSlot];
  eventIndex: number;
}

/** 事件执行请求 */
export interface EventExecuteRequest {
  eventType: EventType;
  day: number;
  ownedCards: OwnedCardInfo[];
  gameSeed?: number;
}

/** 事件执行响应 */
export interface EventExecuteResponse {
  /** 卡牌事件 → 生成的卡牌 */
  card?: AcCard;
  /** 金币事件 → 获得金额 */
  goldAmount?: number;
  /** HP 事件 → 恢复量 */
  hpAmount?: number;
  /** 升星事件 → 被升星牌的 id 和新 rank */
  infusedCardId?: string;
  infusedNewRank?: AcRank;
  /** 展示消息 */
  message: string;
}

/** 自走棋消息类型 */
export const AC_API_PATHS = {
  SHOP: '/api/auto-chess/shop',
  SHOP_OPTIONS: '/api/shop/options',
  SHOP_GENERATE: '/api/shop/generate',
  MATCH: '/api/auto-chess/match',
  BATTLE: '/api/auto-chess/battle',
  SNAPSHOT: '/api/auto-chess/snapshot',
  POOL: '/api/auto-chess/pool',
  SAVE: '/api/save',
  RANK_UPDATE_ELO: '/api/rank/update-elo',
  RANK_LEADERBOARD: '/api/rank/leaderboard',
  RANK_STATS: '/api/rank/stats',
} as const;
