# 🏆 天梯排行榜 + ELO 匹配 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为自走棋扑克模式引入段位天梯（青铜→传说）和 ELO 匹配机制

**Architecture:**
- 后端：纯函数 ELO 引擎 (`elo-engine.ts`) + DB 层 (`AcPlayerEloDB`) + 修改匹配器 + 新增 API 路由
- 前端：Zustand store 新增 `playerRank` 状态 + 顶栏段位展示 + 排行榜弹窗 + 结算面板 ELO 变动
- 每场战斗结束后即时调整 ELO，下一次匹配立即生效

**Tech Stack:** TypeScript strict, Express, better-sqlite3, Zustand, React 18

## Global Constraints

- ELO 最低 0，不跌入负分
- 初始 ELO = 0（青铜 5）
- K = 32（对战 Bot 时 K = 16）
- ELO 变化四舍五入到最接近的整数
- 匹配范围递进：±200 → ±400 → ±800 → Bot 兜底
- 所有 DB 操作使用 better-sqlite3 同步 API
- 前端新组件必须：毛玻璃背景 + springIn 出现动画 + `var(--spring)` 曲线

---

### Task 1: ELO 引擎纯函数 + 测试

**Files:**
- Create: `src/server/elo-engine.ts`
- Test: `src/server/elo-engine.test.ts`

**Interfaces:**
- Produces: `computeEloChange()`, `eloToRank()`, `eloToDisplay()`, `RankTier`, `RankInfo`, `ElosChangeResult`

- [ ] **Step 1: 创建 elo-engine.ts，实现核心纯函数**

```typescript
// src/server/elo-engine.ts

export type RankTier = 'BRONZE' | 'SILVER' | 'GOLD' | 'DIAMOND' | 'LEGEND';

export const TIER_CONFIG: Record<RankTier, { min: number; levels: number }> = {
  BRONZE:   { min: 0,    levels: 5 },
  SILVER:   { min: 500,  levels: 5 },
  GOLD:     { min: 1000, levels: 5 },
  DIAMOND:  { min: 1500, levels: 5 },
  LEGEND:   { min: 2000, levels: 1 },
};

export const TIER_NAMES: Record<RankTier, string> = {
  BRONZE:   '青铜',
  SILVER:   '白银',
  GOLD:     '黄金',
  DIAMOND:  '钻石',
  LEGEND:   '传说',
};

export interface RankInfo {
  elo: number;
  tier: RankTier;
  level: number;
}

export interface EloChangeResult {
  oldElo: number;
  newElo: number;
  change: number;
}

/**
 * 根据 ELO 计算期望胜率
 * E_A = 1 / (1 + 10^((R_B - R_A) / 400))
 */
export function expectedScore(playerElo: number, opponentElo: number): number {
  return 1 / (1 + Math.pow(10, (opponentElo - playerElo) / 400));
}

/**
 * 计算 ELO 变动
 * R' = R + K × (S - E)
 * K = 32（标准），对战 Bot 时 K = 16
 * result: 1=胜, 0.5=平, 0=负
 * 返回值四舍五入到最接近的整数
 */
export function computeEloChange(
  playerElo: number,
  opponentElo: number,
  result: 'win' | 'loss' | 'draw',
  isBot: boolean = false,
): EloChangeResult {
  const k = isBot ? 16 : 32;
  const s = result === 'win' ? 1 : result === 'draw' ? 0.5 : 0;
  const e = expectedScore(playerElo, opponentElo);
  const change = Math.round(k * (s - e));
  const newElo = Math.max(0, playerElo + change); // 不低于 0
  return { oldElo: playerElo, newElo, change };
}

/**
 * ELO → 段位 + 子段
 * 青铜 5: 0-99, 青铜 4: 100-199, …, 传说: 2000+
 */
export function eloToRank(elo: number): RankInfo {
  if (elo >= TIER_CONFIG.LEGEND.min) {
    return { elo, tier: 'LEGEND', level: 1 };
  }
  for (const tier of ['DIAMOND', 'GOLD', 'SILVER', 'BRONZE'] as RankTier[]) {
    const config = TIER_CONFIG[tier];
    if (elo >= config.min) {
      const offset = elo - config.min;
      const level = Math.max(1, config.levels - Math.floor(offset / 100));
      return { elo, tier, level: Math.min(config.levels, level) };
    }
  }
  return { elo, tier: 'BRONZE', level: 5 };
}

/**
 * 段位显示文本
 * e.g. "黄金 3", "传说", "青铜 5"
 */
export function eloToDisplay(rank: RankInfo): string {
  const name = TIER_NAMES[rank.tier];
  if (rank.tier === 'LEGEND') return name;
  return `${name} ${rank.level}`;
}
```

- [ ] **Step 2: 创建测试文件 elo-engine.test.ts**

```typescript
// src/server/elo-engine.test.ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeEloChange,
  eloToRank,
  expectedScore,
} from './elo-engine.js';

void describe('expectedScore', () => {
  void it('同分时期望值 0.5', () => {
    const e = expectedScore(1000, 1000);
    assert.equal(e, 0.5);
  });
  void it('高 400 分时期望约 0.91', () => {
    const e = expectedScore(1400, 1000);
    assert(Math.abs(e - 0.909) < 0.01);
  });
});

void describe('computeEloChange', () => {
  void it('同分对战，胜者 +16', () => {
    const result = computeEloChange(1000, 1000, 'win');
    assert.equal(result.change, 16);
    assert.equal(result.newElo, 1016);
  });
  void it('同分对战，负者 -16', () => {
    const result = computeEloChange(1000, 1000, 'loss');
    assert.equal(result.change, -16);
    assert.equal(result.newElo, 984);
  });
  void it('同分对战，平局 ±0', () => {
    const result = computeEloChange(1000, 1000, 'draw');
    assert.equal(result.change, 0);
  });
  void it('低分胜高分得更多分', () => {
    const lowWin = computeEloChange(500, 1000, 'win');
    const highWin = computeEloChange(1000, 500, 'win');
    assert(lowWin.change > highWin.change);
  });
  void it('Bot 对战 K=16', () => {
    const result = computeEloChange(100, 0, 'win', true);
    // 期望 +7（见设计文档）
    assert.equal(result.change, 7);
    assert.equal(result.newElo, 107);
  });
  void it('Bot 对战负者扣分较少', () => {
    const result = computeEloChange(100, 0, 'loss', true);
    assert.equal(result.change, -9);
  });
  void it('不会低于 0', () => {
    const result = computeEloChange(5, 1000, 'loss');
    assert.equal(result.newElo, 0);
    assert(result.change <= 0);
  });
});

void describe('eloToRank', () => {
  void it('0 → 青铜 5', () => {
    const r = eloToRank(0);
    assert.equal(r.tier, 'BRONZE');
    assert.equal(r.level, 5);
  });
  void it('50 → 青铜 5', () => {
    const r = eloToRank(50);
    assert.equal(r.tier, 'BRONZE');
    assert.equal(r.level, 5);
  });
  void it('100 → 青铜 4', () => {
    const r = eloToRank(100);
    assert.equal(r.tier, 'BRONZE');
    assert.equal(r.level, 4);
  });
  void it('499 → 青铜 1', () => {
    const r = eloToRank(499);
    assert.equal(r.tier, 'BRONZE');
    assert.equal(r.level, 1);
  });
  void it('500 → 白银 5', () => {
    const r = eloToRank(500);
    assert.equal(r.tier, 'SILVER');
    assert.equal(r.level, 5);
  });
  void it('1250 → 黄金 3', () => {
    const r = eloToRank(1250);
    assert.equal(r.tier, 'GOLD');
    assert.equal(r.level, 3);
  });
  void it('2000 → 传说', () => {
    const r = eloToRank(2000);
    assert.equal(r.tier, 'LEGEND');
    assert.equal(r.level, 1);
  });
  void it('2500 → 传说', () => {
    const r = eloToRank(2500);
    assert.equal(r.tier, 'LEGEND');
    assert.equal(r.level, 1);
  });
});
```

- [ ] **Step 3: 运行测试验证通过**

Run: `npx tsx --test src/server/elo-engine.test.ts`
Expected: 所有 test 通过

- [ ] **Step 4: Commit**

```bash
git add src/server/elo-engine.ts src/server/elo-engine.test.ts
git commit -m "feat(rank): add ELO engine with computeEloChange and eloToRank"
```

---

### Task 2: 数据库层 — AcPlayerEloDB

**Files:**
- Modify: `src/server/db/ac-db.ts`

**Interfaces:**
- Consumes: `RankTier` from Task 1
- Produces: `AcPlayerEloDB` with CRUD + range query + leaderboard

- [ ] **Step 1: 在 ac-db.ts 中添加 ac_player_elo 表和 CRUD**

在文件顶部 `AcSnapshotRow` 附近添加类型定义：

```typescript
// ─── ELO 类型 ──────────────────────────────────────────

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
```

在 `initAcTables()` 中 `ac_saves` 表创建后添加：

```typescript
db.exec(`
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
```

在 `AcSaveDB` 后添加：

```typescript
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

  /** 排行榜 Top N */
  getTopPlayers(limit: number = 100): AcPlayerEloRow[] {
    const db = getDb();
    try {
      return db.prepare('SELECT * FROM ac_player_elo ORDER BY elo DESC LIMIT ?').all(limit) as AcPlayerEloRow[];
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
```

- [ ] **Step 2: 确保测试通过**

Run: `npm run typecheck`
Expected: 无类型错误

- [ ] **Step 3: Commit**

```bash
git add src/server/db/ac-db.ts
git commit -m "feat(rank): add ac_player_elo table and AcPlayerEloDB CRUD"
```

---

### Task 3: ELO 匹配器

**Files:**
- Modify: `src/server/match-maker.ts`

**Interfaces:**
- Consumes: `AcPlayerEloDB` from Task 2, `computeEloChange`, `eloToRank` from Task 1
- Produces: `findEloMatch()` — ELO 优先匹配函数

- [ ] **Step 1: 修改 match-maker.ts，增加 ELO 匹配逻辑**

在文件顶部的 import 后（`import { SeededRandom, type Rng } from './rng.js';` 之后）添加：

```typescript
import { AcPlayerEloDB } from './db/ac-db.js';
```

在文件末尾 `clearMatchHistory` 之前添加：

```typescript
// ─── ELO 匹配 ────────────────────────────────────────

/**
 * ELO 范围递进配置
 */
const ELO_RANGES = [200, 400, 800];

/**
 * 基于 ELO 的匹配算法：
 * 1. 在 ELO 范围内查找真人玩家（排除自己）
 * 2. 检查候选玩家是否有当前天数的快照
 * 3. 有快照的玩家中选 ELO 最接近的
 * 4. 没有 → 扩大范围重试
 * 5. 全部失败 → Bot 兜底
 */
export function findEloMatch(
  playerId: string,
  day: number,
  playerElo: number,
  rng?: Rng,
): MatchResult {
  const _rng: Rng = rng ?? new SeededRandom(Date.now());

  for (const range of ELO_RANGES) {
    const candidates = AcPlayerEloDB.getByEloRange(
      Math.max(0, playerElo - range),
      playerElo + range,
      playerId,
    );

    if (candidates.length === 0) continue;

    // 按 ELO 差距排序（绝对值）
    const sorted = candidates
      .map(c => ({ row: c, diff: Math.abs(c.elo - playerElo) }))
      .sort((a, b) => a.diff - b.diff);

    // 检查是否有当天的快照
    const recent = recentMatches.get(playerId);
    for (const { row } of sorted) {
      const snapshot = AcSnapshotDB.getPlayerDay(row.player_id, day);
      if (!snapshot) continue;
      if (recent?.has(snapshot.id)) continue;
      const opponent = rowToOpponent(snapshot);
      if (!opponent) continue;
      addRecentMatch(playerId, snapshot.id);
      return { opponent, matched: true };
    }
  }

  // 全部失败 → Bot 兜底
  const botSnapshots = AcSnapshotDB.getBotByDay(day);
  const availableBots = botSnapshots.filter((s: AcSnapshotRow) =>
    !recentMatches.get(playerId)?.has(s.id)
  );
  if (availableBots.length > 0) {
    const shuffled = _rng.shuffle(availableBots);
    for (const pick of shuffled) {
      const opponent = rowToOpponent(pick);
      if (opponent) {
        addRecentMatch(playerId, pick.id);
        return { opponent, matched: true };
      }
    }
  }

  return {
    matched: false,
    opponent: { id: '', playerId: '', heroName: '', day: 0, handCards: [], isBot: true, heroId: null },
  };
}
```

- [ ] **Step 2: 编译检查**

Run: `npm run typecheck`
Expected: 无类型错误

- [ ] **Step 3: Commit**

```bash
git add src/server/match-maker.ts
git commit -m "feat(rank): add ELO-based matchmaking findEloMatch"
```

---

### Task 4: 排行榜 API 路由

**Files:**
- Modify: `src/server/index.ts`

**Interfaces:**
- Consumes: `AcPlayerEloDB` from Task 2, `computeEloChange`, `eloToRank` from Task 1
- Produces: `POST /api/rank/update-elo`, `GET /api/rank/leaderboard`, `GET /api/rank/stats/:playerId`

- [ ] **Step 1: 在 index.ts 中添加 Import**

在 `import { SeededRandom, deriveSeed, CONTEXT_CODES } from './rng.js';` 后添加：

```typescript
import { AcPlayerEloDB } from './db/ac-db.js';
import { computeEloChange, eloToRank, eloToDisplay } from './elo-engine.js';
```

- [ ] **Step 2: 在 `app.get('/api/auto-chess/pool/:day', ...)` 路由前添加排行榜 API**

```typescript
// ─── 天梯排行榜 API ──────────────────────────────────

/** 更新 ELO（战斗结算后调用） */
app.post('/api/rank/update-elo', (req, res) => {
  try {
    const { playerId, opponentId, result, isBot } = req.body as {
      playerId: string; opponentId: string;
      result: 'win' | 'loss' | 'draw'; isBot: boolean;
    };
    if (!playerId || !result) {
      res.status(400).json({ error: '需要 playerId 和 result' });
      return;
    }

    // 获取双方 ELO
    const playerRow = AcPlayerEloDB.get(playerId);
    const opponentRow = opponentId ? AcPlayerEloDB.get(opponentId) : null;
    const playerElo = playerRow?.elo ?? 0;
    const opponentElo = isBot ? 0 : (opponentRow?.elo ?? 0);

    // 计算 ELO 变动
    const eloResult = computeEloChange(playerElo, opponentElo, result, isBot);

    // 更新统计
    const wins = (playerRow?.wins ?? 0) + (result === 'win' ? 1 : 0);
    const losses = (playerRow?.losses ?? 0) + (result === 'loss' ? 1 : 0);
    const draws = (playerRow?.draws ?? 0) + (result === 'draw' ? 1 : 0);
    const oldStreak = playerRow?.streak ?? 0;
    const streak = result === 'win'
      ? (oldStreak >= 0 ? oldStreak + 1 : 1)
      : result === 'loss'
        ? (oldStreak <= 0 ? oldStreak - 1 : -1)
        : 0;
    const peakElo = Math.max(playerRow?.peak_elo ?? 0, eloResult.newElo);

    AcPlayerEloDB.upsert({
      playerId, elo: eloResult.newElo,
      wins, losses, draws, streak, peakElo,
    });

    // 返回变动信息
    const newRank = eloToRank(eloResult.newElo);
    res.json({
      oldElo: eloResult.oldElo,
      newElo: eloResult.newElo,
      change: eloResult.change,
      tier: newRank.tier,
      level: newRank.level,
    });
  } catch (e: unknown) {
    res.status(500).json({ error: e instanceof Error ? e.message : String(e) });
  }
});

/** 获取排行榜（前 100 名 + 当前玩家排名） */
app.get('/api/rank/leaderboard', (req, res) => {
  try {
    const playerId = req.query.playerId as string | undefined;
    const topPlayers = AcPlayerEloDB.getTopPlayers(100);
    const totalPlayers = AcPlayerEloDB.getPlayerCount();
    let playerRank: { rank: number; elo: number; tier: string; level: number } | null = null;

    if (playerId) {
      const rank = AcPlayerEloDB.getPlayerRank(playerId);
      const row = AcPlayerEloDB.get(playerId);
      if (row && rank !== null) {
        const r = eloToRank(row.elo);
        playerRank = { rank, elo: row.elo, tier: r.tier, level: r.level };
      }
    }

    const rankings = topPlayers.map((row, i) => {
      const r = eloToRank(row.elo);
      return {
        rank: i + 1,
        playerId: row.player_id,
        elo: row.elo,
        tier: r.tier,
        level: r.level,
        wins: row.wins,
        losses: row.losses,
        streak: row.streak,
      };
    });

    res.json({ rankings, playerRank, totalPlayers });
  } catch (e: unknown) {
    res.status(500).json({ error: e instanceof Error ? e.message : String(e) });
  }
});

/** 获取单个玩家天梯统计 */
app.get('/api/rank/stats/:playerId', (req, res) => {
  try {
    const { playerId } = req.params;
    const row = AcPlayerEloDB.get(playerId);
    if (!row) {
      res.status(404).json({ error: '未找到该玩家的天梯数据' });
      return;
    }
    const rank = AcPlayerEloDB.getPlayerRank(playerId);
    const r = eloToRank(row.elo);
    res.json({
      elo: row.elo,
      tier: r.tier,
      level: r.level,
      wins: row.wins,
      losses: row.losses,
      draws: row.draws,
      streak: row.streak,
      peakElo: row.peak_elo,
      rank,
    });
  } catch (e: unknown) {
    res.status(500).json({ error: e instanceof Error ? e.message : String(e) });
  }
});
```

- [ ] **Step 3: 编译检查**

Run: `npm run typecheck`
Expected: 无类型错误

- [ ] **Step 4: Commit**

```bash
git add src/server/index.ts
git commit -m "feat(rank): add rank API routes (update-elo, leaderboard, stats)"
```

---

### Task 5: 前端 API 层

**Files:**
- Modify: `src/services/api.ts`

**Interfaces:**
- Consumes: 确认后端 API 路径一致
- Produces: `updateElo()`, `fetchLeaderboard()`, `fetchRankStats()`

- [ ] **Step 1: 在 api.ts 末尾添加天梯 API 调用**

```typescript
// ─── 天梯排行榜 API ──────────────────────────────────

export interface UpdateEloRequest {
  playerId: string;
  opponentId: string;
  result: 'win' | 'loss' | 'draw';
  isBot: boolean;
}

export interface UpdateEloResponse {
  oldElo: number;
  newElo: number;
  change: number;
  tier: string;
  level: number;
}

/** 更新 ELO */
export function updateElo(data: UpdateEloRequest): Promise<UpdateEloResponse> {
  return request<UpdateEloResponse>('/api/rank/update-elo', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export interface LeaderboardEntry {
  rank: number;
  playerId: string;
  elo: number;
  tier: string;
  level: number;
  wins: number;
  losses: number;
  streak: number;
}

export interface LeaderboardResponse {
  rankings: LeaderboardEntry[];
  playerRank: { rank: number; elo: number; tier: string; level: number } | null;
  totalPlayers: number;
}

/** 获取排行榜 */
export function fetchLeaderboard(playerId?: string): Promise<LeaderboardResponse> {
  const params = playerId ? `?playerId=${encodeURIComponent(playerId)}` : '';
  return request<LeaderboardResponse>(`/api/rank/leaderboard${params}`, {
    method: 'GET',
  });
}

export interface RankStatsResponse {
  elo: number;
  tier: string;
  level: number;
  wins: number;
  losses: number;
  draws: number;
  streak: number;
  peakElo: number;
  rank: number | null;
}

/** 获取玩家天梯统计 */
export function fetchRankStats(playerId: string): Promise<RankStatsResponse> {
  return request<RankStatsResponse>(`/api/rank/stats/${encodeURIComponent(playerId)}`, {
    method: 'GET',
  });
}
```

- [ ] **Step 2: 编译检查**

Run: `npm run typecheck`
Expected: 无类型错误

- [ ] **Step 3: Commit**

```bash
git add src/services/api.ts
git commit -m "feat(rank): add frontend API layer for leaderboard and ELO"
```

---

### Task 6: Store + 顶栏段位展示

**Files:**
- Modify: `src/stores/useAutoChessStore.ts`
- Modify: `src/components/ac-header/AcTopBar.tsx`
- Modify: `src/components/ac-header/AcTopBar.scss`（如果存在）

**Interfaces:**
- Consumes: `UpdateEloResponse` from Task 5

- [ ] **Step 1: 在 useAutoChessStore 中添加 playerRank 状态和 action**

在 `import type { HeroId } from '../types/card.js';` 后添加：

```typescript
import type { UpdateEloResponse } from '../services/api.js';
```

在 `AutoChessState` 接口中添加：

```typescript
playerRank: UpdateEloResponse | null;
```

在 action 声明中添加：

```typescript
setPlayerRank: (rank: UpdateEloResponse | null) => void;
```

在 `INITIAL_STATE` 中添加：

```typescript
playerRank: null as UpdateEloResponse | null,
```

在 `useAutoChessStore = create<AutoChessState>((set, get) => ({` 中添加：

```typescript
setPlayerRank: (rank) => set({ playerRank: rank }),
```

在 `advanceDay` 的 set 调用中也添加保留 playerRank：

```diff
 set({
   currentDay: nextDay,
   gold: gold + 10,
   phase: 'shop-choice' as AutoChessState['phase'],
   eventsRemaining: 2,
   shopItems: null,
   shopType: null,
   hasRefreshedToday: false,
   shopOptions: null,
   opponent: null,
   battleWinner: null,
   battleRounds: 0,
   battlePlayerHp: 300,
   battleOpponentHp: 300,
+  // playerRank 保留不变
 });
```

在 `resetGame` 的 set 中确保重置 playerRank：

```diff
 set({ ...INITIAL_STATE, handCards: Array(9).fill(null) as HandCard[], gameSeed: (Date.now() >>> 0) });
```

- [ ] **Step 2: 修改 AcTopBar 展示段位**

```tsx
// 在 AcTopBar 中添加 rank 属性
interface AcTopBarProps {
  day: number;
  hp: number;
  gold: number;
  totalWins: number;
  playerRank?: { tier: string; level: number; elo: number } | null;
  onOpenLeaderboard?: () => void;
}
```

在 `AcTopBar.tsx` 中 JSX 添加段位展示（在 HP 和金币之间）：

```tsx
{playerRank && (
  <div className="ac-topbar__rank" onClick={onOpenLeaderboard} title="点击查看排行榜">
    <span className="ac-topbar__rank-icon">{getTierIcon(playerRank.tier)}</span>
    <span className="ac-topbar__rank-text">
      {playerRank.tier === 'LEGEND' ? '传说' : `${getTierName(playerRank.tier)} ${playerRank.level}`}
    </span>
    <span className="ac-topbar__rank-elo">{playerRank.elo}</span>
  </div>
)}
```

添加辅助函数：

```typescript
function getTierIcon(tier: string): string {
  const icons: Record<string, string> = {
    BRONZE: '🥉', SILVER: '🥈', GOLD: '🥇', DIAMOND: '💎', LEGEND: '🏆',
  };
  return icons[tier] ?? '🏅';
}

function getTierName(tier: string): string {
  const names: Record<string, string> = {
    BRONZE: '青铜', SILVER: '白银', GOLD: '黄金', DIAMOND: '钻石', LEGEND: '传说',
  };
  return names[tier] ?? tier;
}
```

添加 SCSS 样式：

```scss
.ac-topbar__rank {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
  background: var(--glass-bg);
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.2s var(--spring);

  &:hover {
    transform: scale(1.05);
    box-shadow: var(--elevation-2);
  }
}

.ac-topbar__rank-icon {
  font-size: 20px;
}

.ac-topbar__rank-text {
  font-family: var(--font-pixel-heading);
  font-size: 14px;
  color: var(--color-gold);
  white-space: nowrap;
}

.ac-topbar__rank-elo {
  font-family: var(--font-pixel-mono);
  font-size: 12px;
  color: var(--color-text-secondary);
}
```

- [ ] **Step 3: 编译检查**

Run: `npm run typecheck`
Expected: 无类型错误

- [ ] **Step 4: Commit**

```bash
git add src/stores/useAutoChessStore.ts src/components/ac-header/AcTopBar.tsx src/components/ac-header/AcTopBar.scss
git commit -m "feat(rank): add playerRank store state and topbar rank display"
```

---

### Task 7: 排行榜弹窗组件 AcLeaderboard

**Files:**
- Create: `src/components/ac-rank/AcLeaderboard.tsx`
- Create: `src/components/ac-rank/AcLeaderboard.scss`

- [ ] **Step 1: 创建 AcLeaderboard.tsx**

```tsx
/**
 * 🏆 天梯排行榜弹窗
 *
 * 显示前 100 名玩家的段位和 ELO 积分。
 * Apple HIG 毛玻璃弹窗，springIn 动画。
 */
import { useEffect, useState } from 'react';
import { fetchLeaderboard, type LeaderboardEntry } from '../../services/api.js';
import './AcLeaderboard.scss';

interface AcLeaderboardProps {
  playerId?: string;
  onClose: () => void;
}

export function AcLeaderboard({ playerId, onClose }: AcLeaderboardProps) {
  const [rankings, setRankings] = useState<LeaderboardEntry[]>([]);
  const [playerRank, setPlayerRank] = useState<{ rank: number; elo: number; tier: string; level: number } | null>(null);
  const [totalPlayers, setTotalPlayers] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadLeaderboard();
  }, []);

  // Escape 关闭
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  async function loadLeaderboard() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchLeaderboard(playerId);
      setRankings(data.rankings);
      setPlayerRank(data.playerRank);
      setTotalPlayers(data.totalPlayers);
    } catch {
      setError('加载排行榜失败');
    } finally {
      setLoading(false);
    }
  }

  function getTierIcon(tier: string): string {
    const icons: Record<string, string> = {
      BRONZE: '🥉', SILVER: '🥈', GOLD: '🥇', DIAMOND: '💎', LEGEND: '🏆',
    };
    return icons[tier] ?? '🏅';
  }

  function getTierDisplay(tier: string, level: number): string {
    const names: Record<string, string> = {
      BRONZE: '青铜', SILVER: '白银', GOLD: '黄金', DIAMOND: '钻石', LEGEND: '传说',
    };
    if (tier === 'LEGEND') return names.LEGEND;
    return `${names[tier]} ${level}`;
  }

  function formatStreak(streak: number): string {
    if (streak >= 3) return `🔥${streak}`;
    if (streak <= -3) return `❄️${Math.abs(streak)}`;
    return '-';
  }

  return (
    <div className="ac-leaderboard-overlay" onClick={onClose}>
      <div className="ac-leaderboard" onClick={(e) => e.stopPropagation()}>
        <div className="ac-leaderboard__header">
          <h2 className="ac-leaderboard__title">🏆 天梯排行榜</h2>
          <span className="ac-leaderboard__total">共 {totalPlayers} 名玩家</span>
          <button className="ac-leaderboard__close" onClick={onClose}>✕</button>
        </div>

        {loading && <div className="ac-leaderboard__loading">加载中...</div>}

        {error && (
          <div className="ac-leaderboard__error">
            <p>{error}</p>
            <button className="ac-btn" onClick={loadLeaderboard}>重试</button>
          </div>
        )}

        {!loading && !error && (
          <>
            {playerRank && (
              <div className="ac-leaderboard__myrank">
                <span className="ac-leaderboard__myrank-label">我的排名</span>
                <span className="ac-leaderboard__myrank-number">#{playerRank.rank}</span>
                <span className="ac-leaderboard__myrank-tier">{getTierIcon(playerRank.tier)} {getTierDisplay(playerRank.tier, playerRank.level)}</span>
                <span className="ac-leaderboard__myrank-elo">{playerRank.elo} 分</span>
              </div>
            )}

            <div className="ac-leaderboard__list">
              <div className="ac-leaderboard__row ac-leaderboard__row--header">
                <span className="ac-leaderboard__col-rank">#</span>
                <span className="ac-leaderboard__col-player">玩家</span>
                <span className="ac-leaderboard__col-tier">段位</span>
                <span className="ac-leaderboard__col-elo">ELO</span>
                <span className="ac-leaderboard__col-stats">胜/负</span>
                <span className="ac-leaderboard__col-streak">连胜</span>
              </div>
              {rankings.map((entry) => (
                <div
                  key={entry.playerId}
                  className={`ac-leaderboard__row ${entry.playerId === playerId ? 'is-me' : ''} ${entry.rank <= 3 ? 'is-top' : ''}`}
                >
                  <span className="ac-leaderboard__col-rank">{entry.rank <= 3 ? ['🥇', '🥈', '🥉'][entry.rank - 1] : `#${entry.rank}`}</span>
                  <span className="ac-leaderboard__col-player">{entry.playerId.replace(/^bot_/, '🤖 ').replace(/_/, ' ')}</span>
                  <span className="ac-leaderboard__col-tier">{getTierIcon(entry.tier)} {getTierDisplay(entry.tier, entry.level)}</span>
                  <span className="ac-leaderboard__col-elo">{entry.elo}</span>
                  <span className="ac-leaderboard__col-stats">{entry.wins}/{entry.losses}</span>
                  <span className="ac-leaderboard__col-streak">{formatStreak(entry.streak)}</span>
                </div>
              ))}
              {rankings.length === 0 && (
                <div className="ac-leaderboard__empty">暂无排名数据</div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: 创建 AcLeaderboard.scss**

```scss
.ac-leaderboard-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 500;
}

.ac-leaderboard {
  width: min(900px, 90vw);
  max-height: min(700px, 85vh);
  background: var(--glass-bg);
  backdrop-filter: blur(var(--glass-blur));
  -webkit-backdrop-filter: blur(var(--glass-blur));
  border: 1px solid var(--glass-border);
  border-radius: 16px;
  display: flex;
  flex-direction: column;
  animation: springIn 0.35s var(--spring);
  overflow: hidden;

  &__header {
    display: flex;
    align-items: center;
    padding: 16px 20px;
    border-bottom: 1px solid var(--glass-border);
    flex-shrink: 0;
  }

  &__title {
    font-family: var(--font-pixel-heading);
    font-size: 18px;
    margin: 0;
    flex: 1;
  }

  &__total {
    font-size: 13px;
    color: var(--color-text-secondary);
    margin-right: 16px;
  }

  &__close {
    width: 32px;
    height: 32px;
    border: none;
    background: rgba(0, 0, 0, 0.1);
    border-radius: 50%;
    cursor: pointer;
    font-size: 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.2s var(--spring);

    &:hover {
      background: rgba(0, 0, 0, 0.2);
      transform: scale(1.1);
    }
  }

  &__loading,
  &__error {
    padding: 40px;
    text-align: center;
    color: var(--color-text-secondary);
  }

  &__myrank {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 20px;
    margin: 8px 12px;
    background: linear-gradient(135deg, rgba(251, 191, 36, 0.1), rgba(251, 191, 36, 0.05));
    border: 1px solid rgba(251, 191, 36, 0.3);
    border-radius: 10px;

    &-label {
      font-size: 12px;
      color: var(--color-text-secondary);
    }

    &-number {
      font-family: var(--font-pixel-heading);
      font-size: 18px;
      color: var(--color-gold);
      min-width: 40px;
    }

    &-tier {
      font-size: 14px;
      flex: 1;
    }

    &-elo {
      font-family: var(--font-pixel-mono);
      font-size: 14px;
      color: var(--color-gold);
    }
  }

  &__list {
    flex: 1;
    overflow-y: auto;
    padding: 0 12px 12px;
  }

  &__row {
    display: grid;
    grid-template-columns: 50px 1fr 120px 80px 80px 60px;
    align-items: center;
    padding: 8px 12px;
    border-radius: 8px;
    font-size: 13px;
    transition: background 0.15s var(--spring);

    &:hover {
      background: rgba(255, 255, 255, 0.1);
    }

    &--header {
      font-size: 11px;
      font-weight: 600;
      color: var(--color-text-secondary);
      text-transform: uppercase;
      letter-spacing: 0.5px;
      padding-top: 12px;
      padding-bottom: 8px;

      &:hover {
        background: transparent;
      }
    }

    &.is-me {
      background: rgba(251, 191, 36, 0.08);
      border: 1px solid rgba(251, 191, 36, 0.2);
    }

    &.is-top {
      font-weight: 600;
    }
  }

  &__col-rank {
    text-align: center;
    font-family: var(--font-pixel-mono);
  }

  &__col-player {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__col-tier {
    text-align: center;
    font-size: 12px;
  }

  &__col-elo {
    text-align: right;
    font-family: var(--font-pixel-mono);
  }

  &__col-stats {
    text-align: center;
    color: var(--color-text-secondary);
  }

  &__col-streak {
    text-align: center;
  }

  &__empty {
    text-align: center;
    padding: 40px;
    color: var(--color-text-secondary);
  }
}
```

- [ ] **Step 3: 编译检查**

Run: `npm run typecheck`
Expected: 无类型错误

- [ ] **Step 4: Commit**

```bash
git add src/components/ac-rank/AcLeaderboard.tsx src/components/ac-rank/AcLeaderboard.scss
git commit -m "feat(rank): add AcLeaderboard modal component"
```

---

### Task 8: 战斗结算 ELO 集成 + 排行榜入口

**Files:**
- Modify: `src/pages/Game.tsx`
- Modify: `src/components/ac-battle/AcBattleSettlement.tsx`

- [ ] **Step 1: 在 Game.tsx 中集成 ELO 更新和排行榜入口**

在 `Game.tsx` 顶部 import 中添加：

```typescript
import { updateElo, fetchRankStats } from '../services/api.js';
import { AcLeaderboard } from '../components/ac-rank/AcLeaderboard.js';
```

在 GamePage 函数组件中添加状态：

```typescript
const [showLeaderboard, setShowLeaderboard] = useState(false);
```

在获取玩家 ID 的 `const pid = ...` 附近，添加 ELO 初始加载：

```typescript
// 加载玩家天梯信息
const pid = authUser?.id ?? authUser?.username ?? 'anonymous';
useEffect(() => {
  fetchRankStats(pid)
    .then(stats => {
      getState().setPlayerRank({
        oldElo: stats.elo,
        newElo: stats.elo,
        change: 0,
        tier: stats.tier,
        level: stats.level,
      });
    })
    .catch(() => {
      // 首次游玩，还没有 ELO 记录，忽略
    });
}, []);
```

在 `handleStartBattle` 的 `setBattlePhase('replaying')` 之前，战斗结果已经知道后，添加 ELO 更新：

```typescript
// 战斗结算后更新 ELO
const isBot = matchData.opponent.isBot ?? false;
try {
  const eloResult = await updateElo({
    playerId: pid,
    opponentId: matchData.opponent.playerId ?? '',
    result: data.battleResult.winner === 'player' ? 'win'
      : data.battleResult.winner === 'draw' ? 'draw' : 'loss',
    isBot,
  });
  getState().setPlayerRank(eloResult);
} catch {
  // ELO 更新失败不影响游戏流程
  console.warn('[elo] update failed');
}
```

在 `handleNextDay` 中，清空或刷新 ELO 状态（其实不需要，保留即可）。

在 `AcTopBar` 的 props 中传入 playerRank 和 leaderboard 打开函数：

```tsx
<AcTopBar
  day={store.currentDay}
  hp={store.playerHp}
  gold={store.gold}
  totalWins={store.totalWins}
  playerRank={store.playerRank}
  onOpenLeaderboard={() => setShowLeaderboard(true)}
/>
```

在 Game.tsx 的 JSX 末尾（`</>` 之前）添加排行榜弹窗：

```tsx
{showLeaderboard && (
  <AcLeaderboard
    playerId={pid}
    onClose={() => setShowLeaderboard(false)}
  />
)}
```

- [ ] **Step 2: 在 AcBattleSettlement 中展示 ELO 变动**

在 `AcBattleSettlement.tsx` 中添加 props：

```typescript
export interface AcBattleSettlementProps {
  // ... 现有 props
  eloChange?: {
    oldElo: number;
    newElo: number;
    change: number;
    tier: string;
    level: number;
  } | null;
}
```

在结算面板中合适位置添加 ELO 变动显示（比如胜负公告下方）：

```tsx
{eloChange && (
  <div className={`ac-settlement__elo ${eloChange.change >= 0 ? 'is-up' : 'is-down'}`}>
    <span className="ac-settlement__elo-label">
      {eloChange.change >= 0 ? '▲' : '▼'}
    </span>
    <span className="ac-settlement__elo-value">
      {eloChange.change >= 0 ? '+' : ''}{eloChange.change}
    </span>
    <span className="ac-settlement__elo-detail">
      {eloChange.oldElo} → {eloChange.newElo}
    </span>
  </div>
)}
```

对应的 SCSS 样式：

```scss
.ac-settlement__elo {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  border-radius: 10px;
  font-family: var(--font-pixel-mono);
  font-size: 16px;

  &.is-up {
    color: var(--color-success);
    background: rgba(52, 211, 153, 0.1);
  }

  &.is-down {
    color: var(--color-error);
    background: rgba(232, 104, 104, 0.1);
  }
}
```

在 `Game.tsx` 中渲染 `AcBattleSettlement` 时传入 `eloChange`：

```tsx
<AcBattleSettlement
  winner={...}
  ...
  eloChange={store.playerRank}
/>
```

- [ ] **Step 3: 编译检查**

Run: `npm run typecheck`
Expected: 无类型错误

- [ ] **Step 4: Commit**

```bash
git add src/pages/Game.tsx src/components/ac-battle/AcBattleSettlement.tsx
git commit -m "feat(rank): integrate ELO update into battle flow and leaderboard button"
```

---

### Task 9: 匹配器切换 — 战斗 API 使用 ELO 匹配

**Files:**
- Modify: `src/server/index.ts`
- Modify: `src/pages/Game.tsx`

- [ ] **Step 1: 将战斗 API 从 findMatch 切换到 findEloMatch**

在 `src/server/index.ts` 的 `/api/auto-chess/match` 路由中：

```typescript
/** 匹配对手（支持 ELO 匹配） */
app.post('/api/auto-chess/match', (req, res) => {
  try {
    const { playerId, day, gameSeed, elo } = req.body as { playerId: string; day: number; gameSeed?: number; elo?: number };
    if (!playerId || !day) {
      res.status(400).json({ error: '需要 playerId 和 day' });
      return;
    }
    const matchRng = gameSeed !== undefined
      ? new SeededRandom(deriveSeed(gameSeed, CONTEXT_CODES.MATCH, day))
      : undefined;

    // 有 ELO 用 ELO 匹配，否则用旧匹配（向后兼容）
    const result = typeof elo === 'number'
      ? findEloMatch(playerId, day, elo, matchRng)
      : findMatch(playerId, day, matchRng);

    if (!result.matched) {
      res.status(404).json({ error: '暂无可用对手' });
      return;
    }
    res.json({
      opponent: {
        id: result.opponent.id,
        heroName: result.opponent.heroName,
        day: result.opponent.day,
        handCards: result.opponent.handCards,
        isBot: result.opponent.isBot,
        heroId: result.opponent.heroId,
        playerId: result.opponent.playerId,
      },
    });
  } catch (e: unknown) {
    res.status(500).json({ error: e instanceof Error ? e.message : String(e) });
  }
});
```

注意：需要将 `MatchOpponent` 返回的 `playerId` 透传到前端（以便 ELO 更新时知道对手 ID）。当前接口返回值没有 `playerId`，需要加入。

确保 `src/server/index.ts` 中已 import `findEloMatch`：

```typescript
import { findMatch, findEloMatch } from './match-maker.js';
```

- [ ] **Step 2: 更新 MatchOpponent 和 MatchResponse 类型**

`src/server/match-maker.ts` 中 `MatchOpponent` 已有 `playerId` 字段。
`src/types/snapshot.ts` 的 `AcSnapshot` 已有 `playerId: string` 字段。无需额外修改。

- [ ] **Step 3: 修改前端发送匹配请求时带上 ELO**

在 `Game.tsx` 的 `handleStartBattle` 中的 `matchOpponent` 调用添加 `elo` 参数：

```typescript
const matchData = await matchOpponent({
  playerId: pid,
  day: gs.currentDay,
  gameSeed: gs.gameSeed,
  elo: gs.playerRank?.newElo ?? undefined,
});
```

修改 `api.ts` 的 `MatchRequest` 接口：

```typescript
export interface MatchRequest {
  playerId: string;
  day: number;
  gameSeed?: number;
  elo?: number;
}
```

- [ ] **Step 4: 编译检查 + 端到端走查**

Run: `npm run typecheck`
Expected: 无类型错误

- [ ] **Step 5: Commit**

```bash
git add src/server/index.ts src/server/match-maker.ts src/services/api.ts src/pages/Game.tsx
git commit -m "feat(rank): switch match API to use ELO-based matching"
```

---

## Self-Review

完成后对照 spec 逐项检查，确认：
- [ ] 所有 5 个段位 + 5 子段映射正确
- [ ] ELO 算法符合 FIDE 标准
- [ ] 匹配流程：ELO 范围递进 ±200 → ±400 → ±800 → Bot
- [ ] 每场战斗后即时更新 ELO
- [ ] K=32（真人）/K=16（Bot）
- [ ] ELO 最低 0
- [ ] 排行榜 API 返回前 100 名 + 当前玩家排名
- [ ] 前端展示：顶栏段位、排行榜弹窗、结算 ELO 变动
