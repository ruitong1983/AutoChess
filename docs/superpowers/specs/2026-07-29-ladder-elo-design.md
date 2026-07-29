# 🏆 天梯排行榜 + ELO 匹配系统设计

> **日期**: 2026-07-29
> **项目**: 自走棋扑克模式
> **状态**: 已批准设计

---

## 1. 概述

为自走棋扑克模式引入完整的段位天梯系统 + ELO 匹配机制，替换当前随机匹配逻辑。

### 核心改动

| 模块 | 改动 |
|------|------|
| `match-maker.ts` | 改为基于 ELO 的天数双重匹配 |
| 数据库 | 新增 `ac_player_elo` 表 |
| `server/index.ts` | 新增排行榜 + ELO 更新 API |
| `useAutoChessStore.ts` | 新增段位/ELO 状态 |
| 前端组件 | 段位展示 + 排行榜弹窗 + ELO 变动反馈 |

---

## 2. 段位体系

### 2.1 段位表

共 **5 大段位 × 5 小段 + 传说**，每小段 100 ELO 分。

| 段位 | 5 | 4 | 3 | 2 | 1 |
|------|---|---|---|---|---|
| 🥉 **青铜** `BRONZE` | 0–99 | 100–199 | 200–299 | 300–399 | 400–499 |
| 🥈 **白银** `SILVER` | 500–599 | 600–699 | 700–799 | 800–899 | 900–999 |
| 🥇 **黄金** `GOLD` | 1000–1099 | 1100–1199 | 1200–1299 | 1300–1399 | 1400–1499 |
| 💎 **钻石** `DIAMOND` | 1500–1599 | 1600–1699 | 1700–1799 | 1800–1899 | 1900–1999 |
| 🏆 **传说** `LEGEND` | 2000+（显示精确 ELO 排名，不设子段位） |

### 2.2 初始值

- **初始 ELO**: 0（青铜 5）
- **最低 ELO**: 0（不跌入负分）
- **Bot 固定 ELO**: 0（青铜 5 基准）

### 2.3 段位保护

升入新段位（如青铜→白银）后，前 3 场即使输掉也不降段（仅扣 ELO 分，段位保护锁在子段 5 不掉回上一大段）。

实际实现：`floor_elo` 字段记录升段时的 ELO，当 `elo < floor_elo` 时显示段位不变。

简化实现（v1 先用简化版）：仅确保扣分后不会从白银 5 降至青铜 1，扣分下限为该大段最低值。

---

## 3. ELO 算法

采用标准国际棋联（FIDE）ELO 公式。

### 3.1 公式

```
期望值:   E_A = 1 / (1 + 10 ^ ((R_B - R_A) / 400))
新积分:   R'_A = R_A + K × (S_A - E_A)
```

| 参数 | 值 | 说明 |
|------|----|------|
| `R_A` | 玩家 A 当前 ELO | |
| `R_B` | 对手 ELO | |
| `S_A` | 1=胜, 0.5=平, 0=负 | 战斗引擎已有平局结果 |
| `K` | 32 | 标准 K 值 |
| 取整 | — | ELO 变化四舍五入到最接近的整数 |

### 3.2 Bot 特殊处理

对战 Bot 时 K 值减半：

```
K_bot = 16
```

Bot 固定 ELO = 0。减少对战 Bot 时的积分波动。

### 3.3 例子

| 场景 | 玩家 ELO | 对手 ELO | 结果 | ELO 变化 |
|------|---------|---------|------|---------|
| 青铜 5 vs 青铜 5 | 50 | 40 | 胜 | +16 |
| 青铜 5 vs 黄金 3 | 50 | 1250 | 胜 | +32（爆冷） |
| 黄金 3 vs 青铜 5 | 1250 | 50 | 负 | -32（翻车） |
| 黄金 3 vs 黄金 3 | 1250 | 1200 | 胜 | +16 |
| 青铜 5 vs Bot | 50 | 0 | 胜 | +7（16 × (1-0.57) → 6.86 → 四舍五入 7） |

---

## 4. ELO 匹配流程

### 4.1 算法 (`match-maker.ts`)

```
玩家 A（ELO=R_A，天数=D）请求匹配:

1. 搜索范围 baseRange = 200
   → 查询 ac_player_elo 中 ELO ∈ [R_A - 200, R_A + 200] 的真人玩家（排除自身）
   → 对每个候选玩家，查询 ac_snapshots 是否有 day = D 的快照
   → 有快照的候选池中，选中 ELO 差距最小的玩家

2. 候选池为空 → 扩至 range = 400 重试

3. 仍为空 → 扩至 range = 800 重试

4. 全部失败 → Bot 兜底（沿用现有 findMatch 的 Bot 逻辑）
```

### 4.2 近期匹配去重

沿用现有 `recentMatches` 机制，防止同一快照被连续匹配。

### 4.3 与现有逻辑的兼容性

- 新流程优先走 ELO + 天数匹配
- 回退时调用现有 Bot 查找逻辑
- `findMatch` 函数签名扩展为 `(playerId, day, rng?, elo?)`
- 不传 ELO 时沿用旧逻辑（向后兼容）

---

## 5. 数据库

### 5.1 新增 `ac_player_elo` 表

```sql
CREATE TABLE IF NOT EXISTS ac_player_elo (
  player_id   TEXT PRIMARY KEY,
  elo         INTEGER NOT NULL DEFAULT 0,
  wins        INTEGER NOT NULL DEFAULT 0,
  losses      INTEGER NOT NULL DEFAULT 0,
  draws       INTEGER NOT NULL DEFAULT 0,
  streak      INTEGER NOT NULL DEFAULT 0,      -- 正=连胜，负=连败
  peak_elo    INTEGER NOT NULL DEFAULT 0,      -- 赛季最高
  created_at  INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER)),
  updated_at  INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER))
);
CREATE INDEX IF NOT EXISTS idx_ac_player_elo_elo ON ac_player_elo(elo DESC);
```

### 5.2 辅助函数

```typescript
interface PlayerRankInfo {
  elo: number;
  tier: RankTier;      // 'BRONZE' | 'SILVER' | 'GOLD' | 'DIAMOND' | 'LEGEND'
  level: number;       // 1-5, 传说=1
  wins: number;
  losses: number;
  draws: number;
  streak: number;
  rank: number | null; // 天梯排名（传说段位显示）
}

type RankTier = 'BRONZE' | 'SILVER' | 'GOLD' | 'DIAMOND' | 'LEGEND';
```

---

## 6. API 设计

### 6.1 ELO 更新（匹配后/结算前）

```
POST /api/rank/update-elo
Request: {
  playerId: string;
  opponentId: string;
  result: 'win' | 'loss' | 'draw';
  isBot: boolean;
}
Response: {
  oldElo: number;
  newElo: number;
  change: number;
  tier: RankTier;
  level: number;
}
```

**调用时机**：战斗结算后、进入下一天前。由前端在 `handleBattleComplete` 中调用。

### 6.2 排行榜

```
GET /api/rank/leaderboard?playerId=xxx
Response: {
  rankings: Array<{
    rank: number;
    playerId: string;
    playerName: string;
    elo: number;
    tier: RankTier;
    level: number;
    wins: number;
    losses: number;
  }>;
  playerRank: { rank: number; elo: number; tier: RankTier; level: number } | null;
  totalPlayers: number;
}
```

默认返回前 100 名 + 当前玩家排名。

### 6.3 玩家天梯统计

```
GET /api/rank/stats/:playerId
Response: {
  elo: number;
  tier: RankTier;
  level: number;
  wins: number;
  losses: number;
  draws: number;
  streak: number;
  peakElo: number;
  rank: number | null;       // 当前排名
  recentResults: Array<{     // 最近 20 场
    result: 'win' | 'loss' | 'draw';
    eloChange: number;
    opponentName: string;
    timestamp: number;
  }>;
}
```

---

## 7. 前端展示

### 7.1 段位转换工具函数

```typescript
// server 和前端共享的纯函数
function eloToRank(elo: number): { tier: RankTier; level: number } {
  if (elo >= 2000) return { tier: 'LEGEND', level: 1 };
  if (elo >= 1500) return { tier: 'DIAMOND', level: Math.min(5, 5 - Math.floor((elo - 1500) / 100)) };
  if (elo >= 1000) return { tier: 'GOLD', level: Math.min(5, 5 - Math.floor((elo - 1000) / 100)) };
  if (elo >= 500) return { tier: 'SILVER', level: Math.min(5, 5 - Math.floor((elo - 500) / 100)) };
  return { tier: 'BRONZE', level: Math.min(5, 5 - Math.floor(elo / 100)) };
}
```

### 7.2 顶栏段位展示（AcTopBar）

```
[🏆 黄金 3  +1250] [💎钻石 5 +1520] [❤️ HP 20] [🪙 50G]
```

缩略版：只显示段位图标 + 子段 + ELO。

### 7.3 结算面板 ELO 变动（AcBattleSettlement）

```
🎉 胜利！       💀 败北
ELO +16        ELO -12
🏆 黄金 3 → 3  🏆 黄金 3 → 黄金 2
```

用绿色/红色醒目显示变动。

### 7.4 排行榜弹窗（新组件 `AcLeaderboard`）

- 弹窗覆盖，`springIn` 动画
- 表格：排名 | 玩家 | 段位 | ELO | 胜/负 | 连胜
- 当前玩家行高亮
- 关闭按钮 / Escape

### 7.5 Store 新增状态

```typescript
// 新增到 AutoChessState
playerRank: {
  elo: number;
  tier: RankTier;
  level: number;
  wins: number;
  losses: number;
  streak: number;
  rank: number | null;
} | null;
```

---

## 8. 实现计划

### Phase 1 — 后端核心 (4 files)

| # | 文件 | 改动 |
|---|------|------|
| 1 | `src/server/db/ac-db.ts` | 新增 `AcPlayerEloDB`（CRUD + 批量查询） |
| 2 | `src/server/match-maker.ts` | 新增 `eloFindMatch()`，修改 `findMatch` 增加 ELO 参数 |
| 3 | `src/server/elo-engine.ts` | 新文件：`computeElo()`, `eloToRank()`, `computeEloChange()` |
| 4 | `src/server/index.ts` | 新增 `/api/rank/*` 路由 |

### Phase 2 — 前端 (5 files)

| # | 文件 | 改动 |
|---|------|------|
| 5 | `src/services/api.ts` | 新增 `updateElo()`, `fetchLeaderboard()`, `fetchRankStats()` |
| 6 | `src/stores/useAutoChessStore.ts` | 新增 `playerRank` 状态 |
| 7 | `src/components/ac-header/AcTopBar.tsx` | 新增段位展示 |
| 8 | `src/components/ac-rank/AcLeaderboard.tsx` | 新组件：排行榜弹窗 |
| 9 | `src/pages/Game.tsx` | 战斗结算后调用 `updateElo`，展示 ELO 变动 |

### Phase 3 — 整合与测试

| # | 文件 | 改动 |
|---|------|------|
| 10 | `src/components/ac-battle/AcBattleSettlement.tsx` | 展示 ELO 变动 |
| 11 | 测试 | ELO 算法测试 + 匹配测试 |

---

## 9. 非功能性考量

### 安全性
- ELO 更新必须验证 `playerId` 与当前登录用户一致（通过 JWT）
- 防刷分限制：同一玩家每日最多 50 场（防脚本）

### 种子兼容
- ELO 匹配不使用 `SeededRandom`（匹配过程不引入随机性）
- 但 Bot 快照的选取仍使用原有种子逻辑，确保可复现

### 性能
- `ac_player_elo.elo DESC` 索引确保排行榜查询快速
- 匹配查询两次 DB（先查 ELO 范围，再查快照），均为索引查询，QPS 可承受
- 使用 better-sqlite3 同步 API，单 tick 内完成

---

## 10. 未来扩展（v2 可能）

- 赛季制（每月重置，保留历史记录）
- 段位奖励（赛季结算发放）
- 匹配保护（连续匹配同一对手的间隔限制）
- 观战/回放排行榜前列的比赛
