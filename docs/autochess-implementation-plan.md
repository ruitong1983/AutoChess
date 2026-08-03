# AutoChess 优化实施 — #1 ELO 幂等 + #2 DB 单例

> 项目根目录 `E:\01 Code\AutoChess`。此文件在对话工作区生成，因当前会话无法写入项目目录。
> 在 Cindy 中**新开一个以该目录为工作目录的对话**后，把代码粘贴落地，然后跑 `npm run typecheck` + `npm test`。

涉及 4 个文件：
1. `src/server/db/ac-db.ts` — DB 单例 + 结算登记表
2. `src/server/index.ts` — 两个 ELO 结算接口改幂等
3. `src/services/api.ts` — 请求体加 `gameId`
4. `src/pages/Game.tsx` — 传 `gameId`（= 整局唯一 gameSeed）

---

## 1) src/server/db/ac-db.ts

### 1a. getDb() 改为进程级单例（替换函数）

把：

```ts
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
```

替换为：

```ts
let _db: DatabaseType | null = null;

function getDb(): DatabaseType {
  if (!_db) {
    const dbDir = path.dirname(DB_PATH);
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }
    _db = new Database(DB_PATH);
    _db.pragma('journal_mode = WAL');
    _db.pragma('foreign_keys = ON');
  }
  return _db;
}

/**
 * 显式关闭并重置进程级共享连接（测试/脚本收尾用）。
 * 服务进程常驻运行时无需调用——连接在首次 getDb() 时惰性创建并全程复用，
 * 避免每个 DB 操作都新建/关闭连接（better-sqlite3 同步 API，open/close 会阻塞事件循环）。
 */
export function closeDb(): void {
  if (_db) {
    _db.close();
    _db = null;
  }
}
```

### 1b. 移除所有逐调用 `db.close()`

- 对象方法内的（4 空格缩进，约 24 处）：
  ```
      } finally {
        db.close();
      }
  ```
  → 换成
  ```
      } finally {
        // 共享连接由 closeDb() 统一管理，不再逐调用关闭
      }
  ```
- `initAcTables` 内的（2 空格缩进，1 处）：
  ```
    } finally {
      db.close();
    }
  ```
  → 同样换成上面的注释形式。

### 1c. initAcTables 里新增结算登记表

在 `ac_player_elo` 的索引创建后面追加：

```sql
      CREATE TABLE IF NOT EXISTS ac_elo_settlements (
        game_id    TEXT PRIMARY KEY,
        player_id  TEXT NOT NULL,
        result     TEXT NOT NULL,
        elo_delta  INTEGER NOT NULL DEFAULT 0,
        old_elo    INTEGER NOT NULL DEFAULT 0,
        new_elo    INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER))
      );
      CREATE INDEX IF NOT EXISTS idx_ac_elo_settlements_player ON ac_elo_settlements(player_id, created_at);
```

### 1d. 文件末尾新增 AcEloSettlementDB

```ts
// ─── ELO 结算登记（幂等） ─────────────────────────────

export interface AcEloSettlementRow {
  game_id: string;
  player_id: string;
  result: string;
  elo_delta: number;
  old_elo: number;
  new_elo: number;
  created_at: number;
}

export const AcEloSettlementDB = {
  /** 幂等登记：同 gameId 已存在时返回 applied=false（原子防重） */
  record(row: {
    gameId: string; playerId: string; result: string;
    eloDelta: number; oldElo: number; newElo: number;
  }): { applied: boolean } {
    const db = getDb();
    try {
      const r = db.prepare(`
        INSERT INTO ac_elo_settlements (game_id, player_id, result, elo_delta, old_elo, new_elo)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(game_id) DO NOTHING
      `).run(row.gameId, row.playerId, row.result, row.eloDelta, row.oldElo, row.newElo);
      return { applied: r.changes === 1 };
    } finally {
      // 共享连接由 closeDb() 统一管理，不再逐调用关闭
    }
  },

  get(gameId: string): AcEloSettlementRow | undefined {
    const db = getDb();
    try {
      return db.prepare('SELECT * FROM ac_elo_settlements WHERE game_id = ?').get(gameId) as AcEloSettlementRow | undefined;
    } finally {
      // 共享连接由 closeDb() 统一管理，不再逐调用关闭
    }
  },

  /** 玩家最近一次结算时间（毫秒时间戳，无记录返回 0） */
  lastSettledAt(playerId: string): number {
    const db = getDb();
    try {
      const row = db.prepare(
        'SELECT created_at FROM ac_elo_settlements WHERE player_id = ? ORDER BY created_at DESC LIMIT 1'
      ).get(playerId) as { created_at: number } | undefined;
      return row ? row.created_at * 1000 : 0;
    } finally {
      // 共享连接由 closeDb() 统一管理，不再逐调用关闭
    }
  },
};
```

---

## 2) src/server/index.ts

### 2a. 导入

在 `import { AcPlayerEloDB } from './db/ac-db.js';` 行改为：

```ts
import { AcPlayerEloDB, AcEloSettlementDB } from './db/ac-db.js';
import type { AcEloSettlementRow } from './db/ac-db.js';
```

### 2b. 在「天梯排行榜 API」区块上方新增常量与辅助函数

```ts
// ─── 天梯排行榜 API ──────────────────────────────────

/** 两次 ELO 结算之间的最小间隔，防脚本连发刷分 */
const ELO_SETTLE_COOLDOWN_MS = 60_000;

/** 幂等重复结算时，用登记表里的首次结果组装响应 */
function settlementResponseFromRow(row: AcEloSettlementRow) {
  const r = eloToRank(row.new_elo);
  return {
    oldElo: row.old_elo, newElo: row.new_elo, change: row.elo_delta,
    tier: r.tier, level: r.level, alreadySettled: true,
  };
}

/** 整局结算入参合理性校验，拒绝伪造的极端值 */
function isValidCompleteGameInput(body: {
  result?: unknown; daysSurvived?: unknown; totalWins?: unknown; finalHp?: unknown;
}): body is { result: 'win' | 'loss'; daysSurvived: number; totalWins: number; finalHp: number } {
  if (body.result !== 'win' && body.result !== 'loss') return false;
  if (typeof body.daysSurvived !== 'number' || !Number.isInteger(body.daysSurvived)
    || body.daysSurvived < 1 || body.daysSurvived > 15) return false;
  if (typeof body.totalWins !== 'number' || !Number.isInteger(body.totalWins)
    || body.totalWins < 0 || body.totalWins > 15) return false;
  if (typeof body.finalHp !== 'number' || !Number.isInteger(body.finalHp)
    || body.finalHp < 0 || body.finalHp > 1000) return false;
  return true;
}
```

### 2c. 重写 `/api/rank/complete-game`（整个 handler）

```ts
app.post('/api/rank/complete-game', authenticateToken, (req, res) => {
  try {
    const playerId = req.user!.userId;
    const body = req.body as Record<string, unknown>;
    const gameId = body.gameId;
    if (typeof gameId !== 'string' || !gameId) {
      res.status(400).json({ error: '需要 gameId（对局唯一标识）' });
      return;
    }
    if (!isValidCompleteGameInput(body)) {
      res.status(400).json({ error: '结算参数不合法' });
      return;
    }
    const { result, daysSurvived, totalWins, finalHp } = body;

    // 幂等：同一 gameId 已结算过 → 直接返回首次结算结果
    const existing = AcEloSettlementDB.get(gameId);
    if (existing) {
      res.json(settlementResponseFromRow(existing));
      return;
    }

    // 冷却：防脚本连发
    const lastSettledAt = AcEloSettlementDB.lastSettledAt(playerId);
    if (lastSettledAt && Date.now() - lastSettledAt < ELO_SETTLE_COOLDOWN_MS) {
      res.status(429).json({ error: '结算过于频繁，请稍后再试' });
      return;
    }

    const playerRow = AcPlayerEloDB.get(playerId);
    const playerElo = playerRow?.elo ?? 0;
    const eloResult = computeGameEloChange(playerElo, result, daysSurvived, totalWins, finalHp);
    const currentTier = eloToRank(playerElo).tier;
    const protectedElo = applyTierFloor(eloResult.newElo, currentTier);
    const wins = (playerRow?.wins ?? 0) + (result === 'win' ? 1 : 0);
    const losses = (playerRow?.losses ?? 0) + (result === 'win' ? 0 : 1);
    const draws = playerRow?.draws ?? 0;
    const oldStreak = playerRow?.streak ?? 0;
    const streak = result === 'win'
      ? (oldStreak >= 0 ? oldStreak + 1 : 1)
      : (oldStreak <= 0 ? oldStreak - 1 : -1);
    const peakElo = Math.max(playerRow?.peak_elo ?? 0, protectedElo);

    // 先登记结算（原子防重），再更新玩家 ELO —— 防并发重复累加
    const recordResult = AcEloSettlementDB.record({
      gameId, playerId, result, eloDelta: eloResult.change,
      oldElo: eloResult.oldElo, newElo: protectedElo,
    });
    if (!recordResult.applied) {
      const dup = AcEloSettlementDB.get(gameId);
      if (dup) {
        res.json(settlementResponseFromRow(dup));
        return;
      }
    }

    AcPlayerEloDB.upsert({
      playerId, elo: protectedElo, wins, losses, draws, streak, peakElo,
    });

    const newRank = eloToRank(protectedElo);
    res.json({
      oldElo: eloResult.oldElo, newElo: protectedElo, change: eloResult.change,
      tier: newRank.tier, level: newRank.level,
    });
  } catch (e: unknown) {
    res.status(500).json({ error: serverErrorMessage(e) });
  }
});
```

### 2d. 重写 `/api/rank/update-elo`（同样加 gameId 幂等 + 冷却，防自战）

```ts
app.post('/api/rank/update-elo', authenticateToken, (req, res) => {
  try {
    const playerId = req.user!.userId;
    const body = req.body as {
      gameId?: unknown; opponentId: string; result: 'win' | 'loss' | 'draw'; isBot: boolean;
    };
    const gameId = body.gameId;
    if (typeof gameId !== 'string' || !gameId) {
      res.status(400).json({ error: '需要 gameId（对局唯一标识）' });
      return;
    }
    if (!body.result || !['win', 'loss', 'draw'].includes(body.result)) {
      res.status(400).json({ error: '需要有效的 result' });
      return;
    }
    if (body.opponentId && body.opponentId === playerId) {
      res.status(400).json({ error: '不能与自己对战结算' });
      return;
    }

    const existing = AcEloSettlementDB.get(gameId);
    if (existing) {
      res.json(settlementResponseFromRow(existing));
      return;
    }
    const lastSettledAt = AcEloSettlementDB.lastSettledAt(playerId);
    if (lastSettledAt && Date.now() - lastSettledAt < ELO_SETTLE_COOLDOWN_MS) {
      res.status(429).json({ error: '结算过于频繁，请稍后再试' });
      return;
    }

    const playerRow = AcPlayerEloDB.get(playerId);
    const opponentRow = body.opponentId ? AcPlayerEloDB.get(body.opponentId) : null;
    const playerElo = playerRow?.elo ?? 0;
    const opponentElo = body.isBot ? 0 : (opponentRow?.elo ?? 0);
    const eloResult = computeEloChange(playerElo, opponentElo, body.result, body.isBot);
    const currentTier = eloToRank(playerElo).tier;
    const protectedElo = applyTierFloor(eloResult.newElo, currentTier);
    const wins = (playerRow?.wins ?? 0) + (body.result === 'win' ? 1 : 0);
    const losses = (playerRow?.losses ?? 0) + (body.result === 'loss' ? 1 : 0);
    const draws = (playerRow?.draws ?? 0) + (body.result === 'draw' ? 1 : 0);
    const oldStreak = playerRow?.streak ?? 0;
    const streak = body.result === 'win'
      ? (oldStreak >= 0 ? oldStreak + 1 : 1)
      : body.result === 'loss'
        ? (oldStreak <= 0 ? oldStreak - 1 : -1)
        : 0;
    const peakElo = Math.max(playerRow?.peak_elo ?? 0, protectedElo);

    const recordResult = AcEloSettlementDB.record({
      gameId, playerId, result: body.result, eloDelta: eloResult.change,
      oldElo: eloResult.oldElo, newElo: protectedElo,
    });
    if (!recordResult.applied) {
      const dup = AcEloSettlementDB.get(gameId);
      if (dup) {
        res.json(settlementResponseFromRow(dup));
        return;
      }
    }

    AcPlayerEloDB.upsert({
      playerId, elo: protectedElo, wins, losses, draws, streak, peakElo,
    });

    const newRank = eloToRank(protectedElo);
    res.json({
      oldElo: eloResult.oldElo, newElo: protectedElo, change: eloResult.change,
      tier: newRank.tier, level: newRank.level,
    });
  } catch (e: unknown) {
    res.status(500).json({ error: serverErrorMessage(e) });
  }
});
```

---

## 3) src/services/api.ts

### 3a. CompleteGameRequest 加 gameId

```ts
export interface CompleteGameRequest {
  playerId: string;
  gameId: string;
  result: 'win' | 'loss';
  daysSurvived: number;
  totalWins: number;
  finalHp: number;
}
```

### 3b. completeGame 请求体带 gameId（现有 body 已传整个 data，无需额外改）

`request` 内部 `JSON.stringify(data)` 会带上新字段，无需改函数体。

---

## 4) src/pages/Game.tsx

两处 `completeGame({...})`（约 L1386 通关、L1400 出局）各加一行 `gameId`：

```ts
completeGame({
  playerId: pid,
  gameId: String(getState().gameSeed),
  result: 'win',
  daysSurvived: getState().currentDay,
  totalWins: getState().totalWins,
  finalHp: getState().playerHp,
})
```

```ts
completeGame({
  playerId: pid,
  gameId: String(getState().gameSeed),
  result: 'loss',
  daysSurvived: getState().currentDay,
  totalWins: getState().totalWins,
  finalHp: 0,
})
```

---

## 验证

```bash
cd "E:/01 Code/AutoChess"
npm run typecheck        # 前端 + 服务端类型检查
npm test                 # 服务端引擎测试（纯函数测试已 mock DB，不受单例影响）
npm run test:components  # 组件测试
# 可选：npm run verify-all:quick
```

预期：typecheck 通过；现有 177 个引擎测试 + 26 个组件测试无回归。`match-maker.test.ts` 已 mock `AcSnapshotDB` 方法，不依赖真实连接，单例化不破坏它。

---

## 说明（诚实边界）

- **gameId 幂等**彻底堵死「同一局反复 POST 刷分」。
- **冷却 + 入参校验**把「新开一局立刻伪造胜利」的刷分速率压到 1 次/分钟、每次至多 +80。
- 由于对战结算本身是客户端驱动的（服务端只提供纯函数），**服务端无法验证一局是否真的完整打过**——彻底堵死需要服务端下发不可伪造的 gameId 并跟踪整局进度（`POST /api/game/start` 发会话 + 服务端记录每日对局），是更大的架构改动，不在本次范围。
