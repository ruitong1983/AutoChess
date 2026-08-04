/**
 * ♟️ AutoChess — 服务端日志管理
 *
 * 客户端上报的日志写入 JSONL 文件，提供查询 API。
 * 日志文件存储在 data/logs/ 目录，按会话分文件。
 */
import fs from 'fs';
import path from 'path';
import type { Request, Response } from 'express';

// ─── 日志条目类型（与服务端接收的一致）───────────────

interface StateSnapshot {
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

interface LogEntry {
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

// ─── 常量 ──────────────────────────────────────────────

const LOG_DIR = path.resolve('data/logs');

/** 确保日志目录存在 */
function ensureLogDir(): void {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

/** 获取会话对应的文件路径 */
function getSessionFile(sessionId: string): string {
  return path.join(LOG_DIR, `${sessionId}.jsonl`);
}

// ─── 写入日志 ──────────────────────────────────────────

/** 写入一条日志到对应的会话文件 */
export function appendLog(entry: LogEntry): void {
  ensureLogDir();
  const filePath = getSessionFile(entry.sessionId);
  try {
    fs.appendFileSync(filePath, JSON.stringify(entry) + '\n');
  } catch (err) {
    console.error('[LogService] 写入日志失败:', err);
  }
}

// ─── 查询日志 ──────────────────────────────────────────

/** 列出所有会话 */
export function listSessions(): Array<{
  sessionId: string;
  startTime: number;
  endTime: number;
  eventCount: number;
  days: number[];
  phases: string[];
}> {
  ensureLogDir();
  const files = fs.readdirSync(LOG_DIR).filter(f => f.endsWith('.jsonl'));

  return files.map(file => {
    const sessionId = file.replace('.jsonl', '');
    const filePath = path.join(LOG_DIR, file);
    const content = fs.readFileSync(filePath, 'utf-8').trim();
    const lines = content ? content.split('\n') : [];
    const events: LogEntry[] = lines.map(l => JSON.parse(l));

    const days = [...new Set(events.map(e => e.day))].sort((a, b) => a - b);
    const phases = [...new Set(events.map(e => e.phase))];

    return {
      sessionId,
      startTime: events[0]?.timestamp ?? 0,
      endTime: events[events.length - 1]?.timestamp ?? 0,
      eventCount: events.length,
      days,
      phases,
    };
  }).sort((a, b) => b.startTime - a.startTime);
}

/** 查询某会话的日志事件（支持分页和过滤器） */
export function queryEvents(
  sessionId: string,
  options: { offset?: number; limit?: number; filter?: string } = {},
): { events: LogEntry[]; total: number } {
  ensureLogDir();
  const filePath = getSessionFile(sessionId);
  if (!fs.existsSync(filePath)) {
    return { events: [], total: 0 };
  }

  const content = fs.readFileSync(filePath, 'utf-8').trim();
  if (!content) return { events: [], total: 0 };

  const allLines = content.split('\n');
  let parsed: LogEntry[] = [];

  for (const line of allLines) {
    try {
      parsed.push(JSON.parse(line));
    } catch {
      continue; // 跳过损坏行
    }
  }

  // 应用过滤器
  if (options.filter) {
    const filterLower = options.filter.toLowerCase();
    // 支持通配符: shop:* 匹配所有 shop: 开头
    const wildcardMatch = filterLower.endsWith(':*');
    const prefix = wildcardMatch ? filterLower.slice(0, -2) : null;

    if (prefix) {
      parsed = parsed.filter(e => e.actionType.toLowerCase().startsWith(prefix));
    } else {
      parsed = parsed.filter(e =>
        e.actionType.toLowerCase().includes(filterLower) ||
        e.description.toLowerCase().includes(filterLower)
      );
    }
  }

  const total = parsed.length;
  const offset = options.offset ?? 0;
  const limit = options.limit ?? 500;
  const events = parsed.slice(offset, offset + limit);

  return { events, total };
}

// ─── Express 路由 ──────────────────────────────────────

import express from 'express';

export const logRouter = express.Router();

/** POST /api/log/action — 客户端上报日志 */
logRouter.post('/action', (req: Request, res: Response) => {
  const entry = req.body as LogEntry;
  if (!entry || !entry.sessionId || !entry.actionType) {
    res.status(400).json({ error: '缺少必要字段' });
    return;
  }
  appendLog(entry);
  res.json({ success: true });
});

/** GET /api/log/sessions — 列出所有会话 */
logRouter.get('/sessions', (_req: Request, res: Response) => {
  const sessions = listSessions();
  res.json({ sessions });
});

/** GET /api/log/events — 查询某会话事件 */
logRouter.get('/events', (req: Request, res: Response) => {
  const sessionId = req.query.session as string;
  if (!sessionId) {
    res.status(400).json({ error: '缺少 session 参数' });
    return;
  }
  const offset = parseInt(req.query.offset as string, 10) || 0;
  const limit = parseInt(req.query.limit as string, 10) || 500;
  const filter = req.query.filter as string | undefined;

  const result = queryEvents(sessionId, { offset, limit, filter });
  res.json(result);
});
