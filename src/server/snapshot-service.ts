/**
 * 自走棋扑克模式 — 快照服务
 */
import { AcSnapshotDB, initAcTables, AcSaveDB } from './db/ac-db.js';
import { generateBotPool } from './bot-generator.js';
import type { AcCard } from '../types/card.js';

// ─── 类型 ────────────────────────────────────────────

export interface AcSnapshotData {
  id: string;
  playerId: string;
  day: number;
  handCards: AcCard[];
  warehouseCards: AcCard[];
  heroName: string;
  isBot: boolean;
  createdAt: number;
}

// ─── 初始化 ─────────────────────────────────────────

/** 初始化 DB 表 + 种子 Bot 池 */
export function initSnapshotService(): void {
  initAcTables();
  seedBotPool(10);
  console.log('[ac-snapshot] 快照服务初始化完成');
}

/** 种子 Bot 数据到 DB */
function seedBotPool(count: number): void {
  const existing = AcSnapshotDB.getBotByDay(1);
  if (existing.length >= count) {
    console.log(`[ac-snapshot] Bot 池已存在 ${existing.length} 个，跳过播种`);
    return;
  }
  const pool = generateBotPool(count);
  const rows = pool.map(s => ({
    id: s.id,
    playerId: s.playerId,
    day: s.day,
    handCards: s.handCards,
    warehouseCards: s.warehouseCards,
    heroName: s.heroName,
    isBot: true,
  }));
  AcSnapshotDB.bulkInsert(rows);
  console.log(`[ac-snapshot] 已播种 ${rows.length} 个 Bot 快照`);
}

// ─── 服务方法 ───────────────────────────────────────

export const SnapshotService = {
  savePlayerSnapshot(
    playerId: string,
    playerName: string,
    day: number,
    handCards: AcCard[],
    warehouseCards: AcCard[],
  ): void {
    if (day < 1 || day > 10) return;
    AcSnapshotDB.upsert({
      id: `${playerId}-day-${day}`,
      playerId,
      day,
      handCards,
      warehouseCards,
      heroName: playerName,
      isBot: false,
    });
    console.log(`[ac-snapshot] 玩家 ${playerName} 第 ${day} 天快照已保存`);
  },

  getOpponentPool(day: number, excludePlayerId?: string): AcSnapshotData[] {
    const real = AcSnapshotDB.getRealByDay(day, excludePlayerId);
    const bots = AcSnapshotDB.getBotByDay(day);
    const all = [...real, ...bots];
    return all.map(row => ({
      id: row.id,
      playerId: row.player_id,
      day: row.day,
      handCards: JSON.parse(row.hand_cards),
      warehouseCards: JSON.parse(row.warehouse),
      heroName: row.hero_name,
      isBot: row.is_bot === 1,
      createdAt: row.created_at,
    }));
  },

  refreshBotPool(count: number = 10): void {
    AcSnapshotDB.bulkInsert(
      generateBotPool(count).map(s => ({
        id: s.id,
        playerId: s.playerId,
        day: s.day,
        handCards: s.handCards,
        warehouseCards: s.warehouseCards,
        heroName: s.heroName,
        isBot: true,
      }))
    );
    console.log(`[ac-snapshot] Bot 池已刷新，${count * 10} 个快照`);
  },

  saveGame(playerId: string, data: {
    currentDay: number;
    playerHp: number;
    gold: number;
    handCards: AcCard[];
    warehouseCards: AcCard[];
  }): void {
    AcSaveDB.upsert({ playerId, ...data });
  },

  loadGame(playerId: string) {
    return AcSaveDB.get(playerId);
  },
};
