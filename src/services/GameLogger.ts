/**
 * ♟️ AutoChess — 操作日志记录服务
 *
 * 单例模式。在每次用户操作处调用 gameLogger.log()，自动上报服务端。
 * 日志包含操作前后的状态快照，用于问题定位和调试回放。
 */
import type { AutoChessState } from '../stores/useAutoChessStore.js';
import type { AcCard, HandCard } from '../types/index.js';

// ─── 日志条目类型 ──────────────────────────────────────

export interface StateSnapshot {
  day: number;
  gold: number;
  playerHp: number;
  totalWins: number;
  phase: string;
  handCardCount: number;
  warehouseCount: number;
  eventsRemaining: number;
  hasRefreshedToday: boolean;
  shopType: string | null;
  error: string | null;
  handCards: string[];
  warehouseCards: string[];
}

export interface LogEntry {
  id: string;
  timestamp: number;
  sessionId: string;
  day: number;
  phase: string;
  actionType: string;
  description: string;
  payload: Record<string, unknown>;
  stateBefore: StateSnapshot;
  stateAfter: StateSnapshot;
}

// ─── 卡牌格式化 ──────────────────────────────────────

const SUIT_SYMBOLS: Record<string, string> = {
  heart: '♥',
  diamond: '♦',
  spade: '♠',
  club: '♣',
};

const NUMBER_NAMES: Record<number, string> = {
  11: 'J', 12: 'Q', 13: 'K', 14: 'A',
};

/** 格式化单张卡牌: "♥7★" */
export function formatCard(card: AcCard): string {
  const suit = SUIT_SYMBOLS[card.suit] ?? card.suit.slice(0, 1);
  const num = NUMBER_NAMES[card.number] ?? String(card.number);
  const stars = card.rank === 1 ? '★' : card.rank === 2 ? '★★' : card.rank === 4 ? '★★★' : '★★★★';
  return `${suit}${num}${stars}`;
}

/** 格式化手牌数组：非空牌格式化，空位为 "_" */
export function formatHand(cards: HandCard[]): string[] {
  return cards.map(c => c ? formatCard(c) : '_');
}

/** 格式化仓库数组 */
export function formatWarehouse(cards: AcCard[]): string[] {
  return cards.map(c => formatCard(c));
}

// ─── 唯一 ID ──────────────────────────────────────────

let _idCounter = 0;
function genId(): string {
  _idCounter++;
  return `log-${Date.now()}-${_idCounter}`;
}

// ─── 会话 ID ──────────────────────────────────────────

function generateSessionId(): string {
  const now = new Date();
  const date = now.toISOString().slice(0, 10).replace(/-/g, '');
  const rand = Math.random().toString(36).slice(2, 8);
  return `session_${date}_${rand}`;
}

// ─── GameLogger 类 ──────────────────────────────────────

export class GameLogger {
  private sessionId: string;
  private endpoint: string;

  constructor() {
    this.sessionId = generateSessionId();
    this.endpoint = '/api/log/action';
  }

  /** 获取会话 ID（供初始化时记录） */
  getSessionId(): string {
    return this.sessionId;
  }

  /** 捕获当前游戏状态快照 */
  captureState(getState: () => AutoChessState): StateSnapshot {
    const s = getState();
    return {
      day: s.currentDay,
      gold: s.gold,
      playerHp: s.playerHp,
      totalWins: s.totalWins,
      phase: s.phase,
      handCardCount: s.handCards.filter(Boolean).length,
      warehouseCount: s.warehouseCards.length,
      eventsRemaining: s.eventsRemaining,
      hasRefreshedToday: s.hasRefreshedToday,
      shopType: s.shopType,
      error: s.error,
      handCards: formatHand(s.handCards),
      warehouseCards: formatWarehouse(s.warehouseCards),
    };
  }

  /** 记录一个语义操作（立即上报） */
  log(
    actionType: string,
    description: string,
    payload: Record<string, unknown>,
    stateBefore: StateSnapshot,
    stateAfter: StateSnapshot,
  ): void {
    const entry: LogEntry = {
      id: genId(),
      timestamp: Date.now(),
      sessionId: this.sessionId,
      day: stateAfter.day,
      phase: stateAfter.phase,
      actionType,
      description,
      payload,
      stateBefore,
      stateAfter,
    };

    // 静默上报，不因日志失败影响游戏
    fetch(this.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    }).catch(() => {
      // 日志失败不影响游戏
    });
  }
}

// ─── 全局单例 ──────────────────────────────────────────

export const gameLogger = new GameLogger();
