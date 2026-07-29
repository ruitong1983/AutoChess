/**
 * 自走棋扑克模式 — 数据库持久化
 *
 * SQLite（better-sqlite3 同步 API）。
 * 表前缀 `ac_` 避免命名冲突。
 */
import Database from 'better-sqlite3';
import type { Database as DatabaseType } from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';

// ─── 类型 ────────────────────────────────────────────

export interface AcSnapshotRow {
  id: string;
  player_id: string;
  day: number;
  hand_cards: string;   // JSON
  warehouse: string;    // JSON
  hero_name: string;
  is_bot: number;       // 0/1
  created_at: number;
  hero_id: string | null;
}

export interface AcUserRow {
  id: string;
  username: string;
  password_hash: string;
  created_at: number;
}

export interface AcSaveRow {
  player_id: string;
  current_day: number;
  player_hp: number;
  gold: number;
  hand_cards: string;   // JSON
  warehouse: string;    // JSON
  updated_at: number;
}

export interface AcPlayerEloRow {
  player_id: string;
  elo: number;
  wins: number;
  losses: number;
  draws: number;
  streak: number;
  peak_elo: number;
  created_at: number;
  updated_at: number;
}

// ─── DB 连接 ─────────────────────────────────────────

const DB_PATH = process.env.DB_PATH || path.join(process.cwd(), 'data', 'auto-chess.db');

function getDb(): DatabaseType {
  const dbDir = path.dirname(DB_PATH);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }
  const db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  return db;
}

// ─── 建表 ───────────────────────────────────────────

export function initAcTables(): void {
  const db = getDb();
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS ac_snapshots (
        id          TEXT PRIMARY KEY,
        player_id   TEXT NOT NULL,
        day         INTEGER NOT NULL,
        hand_cards  TEXT NOT NULL,
        warehouse   TEXT NOT NULL DEFAULT '[]',
        hero_name   TEXT NOT NULL DEFAULT '',
        is_bot      INTEGER NOT NULL DEFAULT 0,
        created_at  INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER))
      );
      CREATE INDEX IF NOT EXISTS idx_ac_snapshots_day ON ac_snapshots(day, is_bot);

      CREATE TABLE IF NOT EXISTS ac_users (
        id            TEXT PRIMARY KEY,
        username      TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        created_at    INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER))
      );

      CREATE TABLE IF NOT EXISTS ac_bot_players (
        id          TEXT PRIMARY KEY,
        bot_name    TEXT NOT NULL,
        seed        INTEGER NOT NULL DEFAULT 0,
        is_bot      INTEGER NOT NULL DEFAULT 1,
        created_at  INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER))
      );

      CREATE TABLE IF NOT EXISTS ac_saves (
        player_id   TEXT PRIMARY KEY,
        current_day INTEGER NOT NULL,
        player_hp   INTEGER NOT NULL,
        gold        INTEGER NOT NULL DEFAULT 10,
        hand_cards  TEXT NOT NULL,
        warehouse   TEXT NOT NULL DEFAULT '[]',
        updated_at  INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER))
      );

      CREATE TABLE IF NOT EXISTS ac_player_elo (
        player_id   TEXT PRIMARY KEY,
        elo         INTEGER NOT NULL DEFAULT 0,
        wins        INTEGER NOT NULL DEFAULT 0,
        losses      INTEGER NOT NULL DEFAULT 0,
        draws       INTEGER NOT NULL DEFAULT 0,
        streak      INTEGER NOT NULL DEFAULT 0,
        peak_elo    INTEGER NOT NULL DEFAULT 0,
        created_at  INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER)),
        updated_at  INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER))
      );
      CREATE INDEX IF NOT EXISTS idx_ac_player_elo_elo ON ac_player_elo(elo DESC);
    `);

    // 迁移 v2: 新增 hero_id 列（如果不存在）
    try {
      db.exec('ALTER TABLE ac_snapshots ADD COLUMN hero_id TEXT DEFAULT NULL');
    } catch {
      // 列已存在，忽略
    }
  } finally {
    db.close();
  }
}

// ─── Snapshot CRUD ──────────────────────────────────

export const AcSnapshotDB = {
  upsert(snapshot: {
    id: string; playerId: string; day: number;
    handCards: unknown[]; warehouseCards: unknown[];
    heroName: string; isBot: boolean;
    heroId?: string | null;
  }): void {
    const db = getDb();
    try {
      db.prepare(`
        INSERT INTO ac_snapshots (id, player_id, day, hand_cards, warehouse, hero_name, is_bot, hero_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          hand_cards = excluded.hand_cards,
          warehouse = excluded.warehouse,
          hero_name = excluded.hero_name,
          hero_id = excluded.hero_id,
          created_at = (cast(strftime('%s','now') as integer))
      `).run(
        snapshot.id, snapshot.playerId, snapshot.day,
        JSON.stringify(snapshot.handCards), JSON.stringify(snapshot.warehouseCards),
        snapshot.heroName, snapshot.isBot ? 1 : 0,
        snapshot.heroId ?? null,
      );
    } finally {
      db.close();
    }
  },

  getRealByDay(day: number, excludePlayerId?: string): AcSnapshotRow[] {
    const db = getDb();
    try {
      if (excludePlayerId) {
        return db.prepare(
          'SELECT * FROM ac_snapshots WHERE day = ? AND is_bot = 0 AND player_id != ? ORDER BY created_at DESC'
        ).all(day, excludePlayerId) as AcSnapshotRow[];
      }
      return db.prepare(
        'SELECT * FROM ac_snapshots WHERE day = ? AND is_bot = 0 ORDER BY created_at DESC'
      ).all(day) as AcSnapshotRow[];
    } finally {
      db.close();
    }
  },

  getBotByDay(day: number): AcSnapshotRow[] {
    const db = getDb();
    try {
      return db.prepare(
        'SELECT * FROM ac_snapshots WHERE day = ? AND is_bot = 1'
      ).all(day) as AcSnapshotRow[];
    } finally {
      db.close();
    }
  },

  getAllByDay(day: number): AcSnapshotRow[] {
    const db = getDb();
    try {
      return db.prepare(
        'SELECT * FROM ac_snapshots WHERE day = ? ORDER BY is_bot ASC, created_at DESC'
      ).all(day) as AcSnapshotRow[];
    } finally {
      db.close();
    }
  },

  getPlayerDay(playerId: string, day: number): AcSnapshotRow | undefined {
    const db = getDb();
    try {
      return db.prepare(
        'SELECT * FROM ac_snapshots WHERE player_id = ? AND day = ?'
      ).get(playerId, day) as AcSnapshotRow | undefined;
    } finally {
      db.close();
    }
  },

  deletePlayerSnapshots(playerId: string): void {
    const db = getDb();
    try {
      db.prepare('DELETE FROM ac_snapshots WHERE player_id = ?').run(playerId);
    } finally {
      db.close();
    }
  },

  /** 删除所有 Bot 快照 */
  deleteAllBotSnapshots(): void {
    const db = getDb();
    try {
      db.prepare('DELETE FROM ac_snapshots WHERE is_bot = 1').run();
    } finally {
      db.close();
    }
  },

  bulkInsert(snapshots: Array<{
    id: string; playerId: string; day: number;
    handCards: unknown[]; warehouseCards: unknown[];
    heroName: string; isBot: boolean;
    heroId?: string | null;
  }>): void {
    const db = getDb();
    try {
      const insert = db.prepare(`
        INSERT OR REPLACE INTO ac_snapshots (id, player_id, day, hand_cards, warehouse, hero_name, is_bot, hero_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const tx = db.transaction((rows: typeof snapshots) => {
        for (const s of rows) {
          insert.run(s.id, s.playerId, s.day,
            JSON.stringify(s.handCards), JSON.stringify(s.warehouseCards),
            s.heroName, s.isBot ? 1 : 0,
            s.heroId ?? null);
        }
      });
      tx(snapshots);
    } finally {
      db.close();
    }
  },
};

// ─── Bot 玩家 CRUD ────────────────────────────────

export interface AcBotPlayerRow {
  id: string;
  bot_name: string;
  seed: number;
  is_bot: number;
  created_at: number;
}

export const AcBotPlayerDB = {
  upsert(player: { id: string; botName: string; seed: number }): void {
    const db = getDb();
    try {
      db.prepare(`
        INSERT INTO ac_bot_players (id, bot_name, seed, is_bot)
        VALUES (?, ?, ?, 1)
        ON CONFLICT(id) DO UPDATE SET
          bot_name = excluded.bot_name,
          seed = excluded.seed
      `).run(player.id, player.botName, player.seed);
    } finally {
      db.close();
    }
  },

  getAll(): AcBotPlayerRow[] {
    const db = getDb();
    try {
      return db.prepare('SELECT * FROM ac_bot_players ORDER BY created_at ASC').all() as AcBotPlayerRow[];
    } finally {
      db.close();
    }
  },

  deleteAll(): void {
    const db = getDb();
    try {
      db.prepare('DELETE FROM ac_bot_players').run();
    } finally {
      db.close();
    }
  },
};

// ─── 存档 CRUD ──────────────────────────────────────

export const AcSaveDB = {
  upsert(save: {
    playerId: string; currentDay: number; playerHp: number;
    gold: number; handCards: unknown[]; warehouseCards: unknown[];
  }): void {
    const db = getDb();
    try {
      db.prepare(`
        INSERT INTO ac_saves (player_id, current_day, player_hp, gold, hand_cards, warehouse, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, (cast(strftime('%s','now') as integer)))
        ON CONFLICT(player_id) DO UPDATE SET
          current_day = excluded.current_day,
          player_hp = excluded.player_hp,
          gold = excluded.gold,
          hand_cards = excluded.hand_cards,
          warehouse = excluded.warehouse,
          updated_at = (cast(strftime('%s','now') as integer))
      `).run(
        save.playerId, save.currentDay, save.playerHp, save.gold,
        JSON.stringify(save.handCards), JSON.stringify(save.warehouseCards),
      );
    } finally {
      db.close();
    }
  },

  get(playerId: string): AcSaveRow | undefined {
    const db = getDb();
    try {
      return db.prepare('SELECT * FROM ac_saves WHERE player_id = ?').get(playerId) as AcSaveRow | undefined;
    } finally {
      db.close();
    }
  },

  delete(playerId: string): void {
    const db = getDb();
    try {
      db.prepare('DELETE FROM ac_saves WHERE player_id = ?').run(playerId);
    } finally {
      db.close();
    }
  },
};

// ─── ELO CRUD ─────────────────────────────────────────

export const AcPlayerEloDB = {
  /** 创建或更新 ELO 记录 */
  upsert(row: {
    playerId: string; elo: number;
    wins: number; losses: number; draws: number;
    streak: number; peakElo: number;
  }): void {
    const db = getDb();
    try {
      db.prepare(`
        INSERT INTO ac_player_elo (player_id, elo, wins, losses, draws, streak, peak_elo, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, (cast(strftime('%s','now') as integer)))
        ON CONFLICT(player_id) DO UPDATE SET
          elo = excluded.elo,
          wins = excluded.wins,
          losses = excluded.losses,
          draws = excluded.draws,
          streak = excluded.streak,
          peak_elo = excluded.peak_elo,
          updated_at = (cast(strftime('%s','now') as integer))
      `).run(row.playerId, row.elo, row.wins, row.losses, row.draws, row.streak, row.peakElo);
    } finally {
      db.close();
    }
  },

  /** 获取单个玩家的 ELO 记录 */
  get(playerId: string): AcPlayerEloRow | undefined {
    const db = getDb();
    try {
      return db.prepare('SELECT * FROM ac_player_elo WHERE player_id = ?').get(playerId) as AcPlayerEloRow | undefined;
    } finally {
      db.close();
    }
  },

  /** 查询 ELO 范围内的玩家（用于匹配） */
  getByEloRange(minElo: number, maxElo: number, excludePlayerId?: string): AcPlayerEloRow[] {
    const db = getDb();
    try {
      if (excludePlayerId) {
        return db.prepare(
          'SELECT * FROM ac_player_elo WHERE elo >= ? AND elo <= ? AND player_id != ? ORDER BY elo ASC'
        ).all(minElo, maxElo, excludePlayerId) as AcPlayerEloRow[];
      }
      return db.prepare(
        'SELECT * FROM ac_player_elo WHERE elo >= ? AND elo <= ? ORDER BY elo ASC'
      ).all(minElo, maxElo) as AcPlayerEloRow[];
    } finally {
      db.close();
    }
  },

  /** 排行榜 Top N（含用户名） */
  getTopPlayers(limit: number = 100): (AcPlayerEloRow & { username: string | null })[] {
    const db = getDb();
    try {
      return db.prepare(`
        SELECT e.*, u.username
        FROM ac_player_elo e
        LEFT JOIN ac_users u ON e.player_id = u.id
        ORDER BY e.elo DESC
        LIMIT ?
      `).all(limit) as (AcPlayerEloRow & { username: string | null })[];
    } finally {
      db.close();
    }
  },

  /** 获取玩家排名位置（按 ELO 降序） */
  getPlayerRank(playerId: string): number | null {
    const db = getDb();
    try {
      const row = db.prepare(
        'SELECT COUNT(*) as rank FROM ac_player_elo WHERE elo > (SELECT elo FROM ac_player_elo WHERE player_id = ?)'
      ).get(playerId) as { rank: number } | undefined;
      return row ? row.rank + 1 : null;
    } finally {
      db.close();
    }
  },

  /** 总玩家人数 */
  getPlayerCount(): number {
    const db = getDb();
    try {
      const row = db.prepare('SELECT COUNT(*) as count FROM ac_player_elo').get() as { count: number };
      return row.count;
    } finally {
      db.close();
    }
  },
};

// ─── 用户 CRUD ───────────────────────────────────────

export const AcUserDB = {
  create(user: { id: string; username: string; passwordHash: string }): void {
    const db = getDb();
    try {
      db.prepare(
        'INSERT INTO ac_users (id, username, password_hash) VALUES (?, ?, ?)'
      ).run(user.id, user.username, user.passwordHash);
    } finally {
      db.close();
    }
  },

  findByUsername(username: string): AcUserRow | undefined {
    const db = getDb();
    try {
      return db.prepare(
        'SELECT * FROM ac_users WHERE username = ?'
      ).get(username) as AcUserRow | undefined;
    } finally {
      db.close();
    }
  },

  findById(id: string): AcUserRow | undefined {
    const db = getDb();
    try {
      return db.prepare(
        'SELECT * FROM ac_users WHERE id = ?'
      ).get(id) as AcUserRow | undefined;
    } finally {
      db.close();
    }
  },
};
