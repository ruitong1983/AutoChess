/**
 * 自走棋扑克模式 — 快照服务
 */
import { AcSnapshotDB, initAcTables, AcSaveDB, AcPlayerEloDB } from './db/ac-db.js';
import { generateRealBots, generateRealBotElo } from './bot-generator-real.js';
import type { AcCard, HeroId } from '../types/card.js';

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
  heroId?: HeroId;
}

// ─── 初始化 ─────────────────────────────────────────

/** 初始化 DB 表 + 种子 Bot 池 */
export function initSnapshotService(): void {
  initAcTables();
  seedBotPool();
  console.log('[ac-snapshot] 快照服务初始化完成');
}

/** 种子 Bot 数据到 DB（每次启动覆盖，确保与最新生成逻辑一致）*/
function seedBotPool(): void {
  // 清除旧 Bot 玩家记录和快照
  const oldBots = AcSnapshotDB.getBotByDay(1);
  if (oldBots.length > 0) {
    AcSnapshotDB.deleteAllBotSnapshots();
    console.log(`[ac-snapshot] 已清除 ${oldBots.length} 个旧 Bot 快照`);
  }

  // 生成真人玩家风格 Bot（10 组：获胜天 11-15 × 2 变体）
  const realPool = generateRealBots();
  const realRows = realPool.map(s => ({
    id: s.id,
    playerId: s.playerId,
    day: s.day,
    handCards: s.handCards,
    warehouseCards: s.warehouseCards,
    heroName: s.heroName,
    isBot: false, // 伪装真人：is_bot=0，走真人快照池匹配
    heroId: s.heroId ?? null,
  }));

  // 写入 ELO 记录（伪装真人，供 ELO 匹配命中）
  const eloRows = generateRealBotElo();
  for (const row of eloRows) {
    AcPlayerEloDB.upsert(row);
  }

  AcSnapshotDB.bulkInsert(realRows);
  console.log(`[ac-snapshot] 已播种 ${eloRows.length} 个真人风格 Bot（${realRows.length} 个快照，is_bot=0 + ELO 记录）`);
}

// ─── 服务方法 ───────────────────────────────────────

export const SnapshotService = {
  savePlayerSnapshot(
    playerId: string,
    playerName: string,
    day: number,
    handCards: AcCard[],
    warehouseCards: AcCard[],
    heroId?: HeroId,
  ): void {
    if (day < 1) return;
    AcSnapshotDB.upsert({
      id: `${playerId}-day-${day}`,
      playerId,
      day,
      handCards,
      warehouseCards,
      heroName: playerName,
      isBot: false,
      heroId: heroId ?? null,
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
      heroId: row.hero_id as HeroId,
    }));
  },

  refreshBotPool(): void {
    const realPool = generateRealBots();
    AcSnapshotDB.bulkInsert(
      realPool.map(s => ({
        id: s.id,
        playerId: s.playerId,
        day: s.day,
        handCards: s.handCards,
        warehouseCards: s.warehouseCards,
        heroName: s.heroName,
        isBot: false, // 伪装真人
        heroId: s.heroId ?? null,
      }))
    );
    console.log(`[ac-snapshot] Bot 池已刷新，${realPool.length} 个真人风格快照`);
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
