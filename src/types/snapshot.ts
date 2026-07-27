/**
 * 自走棋扑克模式 — 快照类型
 */
import type { AcCard, HeroId } from './card.js';

/** 玩家某天的阵容快照 */
export interface AcSnapshot {
  /** 快照唯一 ID */
  id: string;
  /** 玩家 ID */
  playerId: string;
  /** 第 N 天 (1-10) */
  day: number;
  /** 上阵 9 张牌 */
  handCards: AcCard[];
  /** 仓库牌 (最多 5 张) */
  warehouseCards: AcCard[];
  /** 玩家昵称（展示用）*/
  heroName: string;
  /** 是否是 Bot */
  isBot: boolean;
  /** 创建时间戳 */
  createdAt: number;
  /** 玩家所选英雄（用于战斗时应用英雄被动） */
  heroId?: HeroId;
}
