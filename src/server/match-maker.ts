/**
 * 自走棋扑克模式 — 匹配器
 *
 * 匹配策略：
 * 1. 优先从天数快照池中选真人快照（排除自己）
 * 2. 真人不够 → Bot 快照兜底
 * 3. 同一玩家不会连续匹配到同一个快照
 */
import { AcSnapshotDB } from './db/ac-db.js';
import type { AcSnapshotRow } from './db/ac-db.js';
import type { AcCard } from '../types/card.js';

// ─── 类型 ────────────────────────────────────────────

export interface MatchOpponent {
  id: string;
  playerId: string;
  heroName: string;
  day: number;
  handCards: AcCard[];
  isBot: boolean;
}

export interface MatchResult {
  opponent: MatchOpponent;
  matched: boolean;
}

/** 近期匹配记录（防止重复匹配同一快照） */
const recentMatches = new Map<string, Set<string>>();

function rowToOpponent(row: AcSnapshotRow): MatchOpponent {
  return {
    id: row.id,
    playerId: row.player_id,
    heroName: row.hero_name,
    day: row.day,
    handCards: JSON.parse(row.hand_cards),
    isBot: row.is_bot === 1,
  };
}

// ─── 匹配逻辑 ───────────────────────────────────────

/**
 * 为玩家匹配第 N 天的对手
 */
export function findMatch(playerId: string, day: number): MatchResult {
  // 1. 获取该天所有真人快照（排除自己）
  const realSnapshots = AcSnapshotDB.getRealByDay(day, playerId);

  // 2. 过滤掉近期匹配过的
  const recent = recentMatches.get(playerId) ?? new Set<string>();
  const availableReal = realSnapshots.filter((s: AcSnapshotRow) => !recent.has(s.id));

  // 3. 如果有真人可用，随机选一个
  if (availableReal.length > 0) {
    const pick = availableReal[Math.floor(Math.random() * availableReal.length)];
    if (recent.size >= 20) {
      const first = recent.values().next().value;
      if (first) recent.delete(first);
    }
    recent.add(pick.id);
    recentMatches.set(playerId, recent);

    return { opponent: rowToOpponent(pick), matched: true };
  }

  // 4. 真人不够 → Bot 兜底
  const botSnapshots = AcSnapshotDB.getBotByDay(day);
  const availableBots = botSnapshots.filter((s: AcSnapshotRow) => !recent.has(s.id));

  if (availableBots.length > 0) {
    const pick = availableBots[Math.floor(Math.random() * availableBots.length)];
    recent.add(pick.id);
    recentMatches.set(playerId, recent);

    return { opponent: rowToOpponent(pick), matched: true };
  }

  return {
    matched: false,
    opponent: { id: '', playerId: '', heroName: '', day: 0, handCards: [], isBot: true },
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
