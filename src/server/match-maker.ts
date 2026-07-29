/**
 * 自走棋扑克模式 — 匹配器
 *
 * 匹配策略：
 * 1. 优先从天数快照池中选真人快照（排除自己）
 * 2. 真人不够 → Bot 快照兜底
 * 3. 同一玩家不会连续匹配到同一个快照
 *
 * ⚠️ 线程安全：本模块使用 better-sqlite3（同步 API），
 * findMatch 内无异步操作，在单一事件循环 tick 内完成，
 * 因此无需锁机制。若未来引入异步 DB 访问，需添加锁保护。
 */
import { AcSnapshotDB } from './db/ac-db.js';
import type { AcSnapshotRow } from './db/ac-db.js';
import type { AcCard, HeroId } from '../types/card.js';
import { SeededRandom, type Rng } from './rng.js';
import { AcPlayerEloDB } from './db/ac-db.js';

// ─── 类型 ────────────────────────────────────────────

export interface MatchOpponent {
  id: string;
  playerId: string;
  heroName: string;
  day: number;
  handCards: AcCard[];
  isBot: boolean;
  heroId?: HeroId;
}

export interface MatchResult {
  opponent: MatchOpponent;
  matched: boolean;
}

/** 近期匹配记录（防止重复匹配同一快照） */
const recentMatches = new Map<string, Set<string>>();
const MAX_RECENT_MATCHES = 20;

/**
 * 安全地将数据库行转为对手对象
 * JSON.parse 可能因数据损坏抛出异常
 */
function rowToOpponent(row: AcSnapshotRow): MatchOpponent | null {
  try {
    const handCards = JSON.parse(row.hand_cards) as AcCard[];
    if (!Array.isArray(handCards)) return null;
    return {
      id: row.id,
      playerId: row.player_id,
      heroName: row.hero_name,
      day: row.day,
      handCards,
      isBot: row.is_bot === 1,
      heroId: row.hero_id as HeroId,
    };
  } catch {
    return null;
  }
}

/**
 * 维护近期匹配记录（LRU 风格，上限 MAX_RECENT_MATCHES）
 */
function addRecentMatch(playerId: string, snapshotId: string): void {
  let recent = recentMatches.get(playerId);
  if (!recent) {
    recent = new Set<string>();
    recentMatches.set(playerId, recent);
  }
  if (recent.size >= MAX_RECENT_MATCHES) {
    const first = recent.values().next().value;
    if (first) recent.delete(first);
  }
  recent.add(snapshotId);
}

// ─── 匹配逻辑 ───────────────────────────────────────

/**
 * 为玩家匹配第 N 天的对手
 * 同步函数，整个匹配过程在一个事件循环 tick 内完成
 */
export function findMatch(
  playerId: string,
  day: number,
  rng?: Rng,
): MatchResult {
  const _rng: Rng = rng ?? new SeededRandom(Date.now());
  // 1. 获取该天所有真人快照（排除自己）
  const realSnapshots = AcSnapshotDB.getRealByDay(day, playerId);

  // 2. 过滤掉近期匹配过的
  const recent = recentMatches.get(playerId);
  const availableReal = realSnapshots.filter((s: AcSnapshotRow) =>
    !recent?.has(s.id)
  );

  // 3. 如果有真人可用，随机选一个（跳过数据损坏的行）
  // 打乱数组顺序以实现随机性，然后依次尝试解析
  const shuffled = _rng.shuffle(availableReal);
  for (const pick of shuffled) {
    const opponent = rowToOpponent(pick);
    if (opponent) {
      addRecentMatch(playerId, pick.id);
      return { opponent, matched: true };
    }
  }

  // 4. 真人不够 → Bot 兜底（同样跳过损坏行）
  const botSnapshots = AcSnapshotDB.getBotByDay(day);
  const availableBots = botSnapshots.filter((s: AcSnapshotRow) =>
    !recent?.has(s.id)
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

/**
 * 清除玩家匹配历史
 */
export function clearMatchHistory(playerId?: string): void {
  if (playerId) {
    recentMatches.delete(playerId);
  } else {
    recentMatches.clear();
  }
}
