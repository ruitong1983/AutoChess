/**
 * 自走棋扑克模式 — API 协议类型
 */

/** 自走棋消息类型 */
export const AC_API_PATHS = {
  SHOP: '/api/auto-chess/shop',
  MATCH: '/api/auto-chess/match',
  BATTLE: '/api/auto-chess/battle',
  SNAPSHOT: '/api/auto-chess/snapshot',
  POOL: '/api/auto-chess/pool',
  SAVE: '/api/auto-chess/save',
} as const;
