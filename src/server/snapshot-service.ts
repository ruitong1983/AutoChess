/**
 * 自走棋扑克模式 — 快照服务
 */
import { AcSnapshotDB, AcBotPlayerDB, initAcTables, AcSaveDB } from './db/ac-db.js';
import { generateBotPool, BOT_NAMES } from './bot-generator.js';
import { generateAllSynergyBots } from './bot-generator-synergy.js';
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
  seedBotPool(10);
  console.log('[ac-snapshot] 快照服务初始化完成');
}

/** 种子 Bot 数据到 DB（每次启动覆盖，确保与最新生成逻辑一致）*/
function seedBotPool(count: number): void {
  // 清除旧 Bot 玩家记录和快照
  const oldBots = AcSnapshotDB.getBotByDay(1);
  if (oldBots.length > 0) {
    AcBotPlayerDB.deleteAll();
    AcSnapshotDB.deleteAllBotSnapshots();
    console.log(`[ac-snapshot] 已清除 ${oldBots.length} 个旧 Bot 快照`);
  }

  // 写入 Bot 玩家记录
  const baseSeed = 100000;
  for (let i = 0; i < count; i++) {
    AcBotPlayerDB.upsert({
      id: `bot_${i}`,
      botName: BOT_NAMES[i % BOT_NAMES.length],
      seed: baseSeed + i * 7777,
    });
  }

  // 生成并写入快照
  const pool = generateBotPool(count);
  const poolRows = pool.map(s => ({
    id: s.id,
    playerId: s.playerId,
    day: s.day,
    handCards: s.handCards,
    warehouseCards: s.warehouseCards,
    heroName: s.heroName,
    isBot: true,
    heroId: s.heroId ?? null,
  }));

  // 生成并写入流派专属 Bot
  const synergyPool = generateAllSynergyBots();
  const synergyRows = synergyPool.map(s => ({
    id: s.id,
    playerId: s.playerId,
    day: s.day,
    handCards: s.handCards,
    warehouseCards: s.warehouseCards,
    heroName: s.heroName,
    isBot: true,
    heroId: s.heroId ?? null,
  }));

  // 写入流派 Bot 玩家记录
  const synergyPlayerIds = new Set(synergyPool.map(s => s.playerId));
  for (const playerId of synergyPlayerIds) {
    const firstSnap = synergyPool.find(s => s.playerId === playerId);
    AcBotPlayerDB.upsert({
      id: playerId,
      botName: firstSnap?.heroName ?? playerId,
      seed: [...playerId].reduce((acc, c) => acc + c.charCodeAt(0), 0),
    });
  }

  AcSnapshotDB.bulkInsert([...poolRows, ...synergyRows]);
  console.log(`[ac-snapshot] 已播种 ${count} 个通用 Bot + ${synergyPool.length} 个流派 Bot 快照`);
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
        heroId: s.heroId ?? null,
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
