/**
 * 自走棋扑克模式 — 服务端入口
 *
 * Express + better-sqlite3
 */
import express from 'express';
import cors from 'cors';
import { initSnapshotService, SnapshotService } from './snapshot-service.js';
import authRouter from './auth.js';
import { findMatch } from './match-maker.js';
import { resolveBattle } from './battle-resolver.js';
import { evaluateWindows } from './hand-evaluator.js';
import { generateShop } from './shop-generator.js';
import type { AcCard } from '../types/card.js';
import type { ShopRequestBody } from '../types/protocol.js';

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json());

// ─── 认证路由 ───────────────────────────────────────

app.use(authRouter);

// ─── 初始化 ─────────────────────────────────────────

initSnapshotService();

// ─── 健康检查 ───────────────────────────────────────

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'auto-chess-server', timestamp: Date.now() });
});

// ─── 自走棋 API ────────────────────────────────────

/** 战斗结算 */
app.post('/api/auto-chess/battle', (req, res) => {
  try {
    const { playerCards, opponentCards } = req.body as {
      playerCards: (AcCard | null)[];
      opponentCards: (AcCard | null)[];
    };
    if (!Array.isArray(playerCards) || !Array.isArray(opponentCards) || playerCards.length !== 9 || opponentCards.length !== 9) {
      res.status(400).json({ error: '需要双方各 9 张牌' });
      return;
    }
    const battleResult = resolveBattle(playerCards, opponentCards);
    const playerWindows = evaluateWindows(playerCards);
    const opponentWindows = evaluateWindows(opponentCards);
    res.json({
      battleResult,
      playerWindows: playerWindows.map(w => ({ startIndex: w.startIndex, handType: w.handType, multiplier: w.multiplier })),
      opponentWindows: opponentWindows.map(w => ({ startIndex: w.startIndex, handType: w.handType, multiplier: w.multiplier })),
    });
  } catch (e: unknown) {
    res.status(500).json({ error: e instanceof Error ? e.message : String(e) });
  }
});

/** 匹配对手 */
app.post('/api/auto-chess/match', (req, res) => {
  try {
    const { playerId, day } = req.body as { playerId: string; day: number };
    if (!playerId || !day) {
      res.status(400).json({ error: '需要 playerId 和 day' });
      return;
    }
    const result = findMatch(playerId, day);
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
      },
    });
  } catch (e: unknown) {
    res.status(500).json({ error: e instanceof Error ? e.message : String(e) });
  }
});

/** 商店（POST：接受玩家卡牌信息用于星级对齐） */
app.post('/api/auto-chess/shop', (req, res) => {
  try {
    const { day, ownedCards } = req.body as ShopRequestBody;
    if (typeof day !== 'number' || day < 1 || day > 15) {
      res.status(400).json({ error: '天数必须在 1-15 范围内' });
      return;
    }
    const shop = generateShop(day, Date.now(), ownedCards ?? []);
    res.json({ day, items: shop });
  } catch (e: unknown) {
    res.status(500).json({ error: e instanceof Error ? e.message : String(e) });
  }
});

/** 保存快照 */
app.post('/api/auto-chess/snapshot', (req, res) => {
  try {
    const { playerId, playerName, day, handCards, warehouseCards } = req.body as {
      playerId: string; playerName?: string; day: number;
      handCards: AcCard[]; warehouseCards?: AcCard[];
    };
    if (!playerId || !day || !handCards) {
      res.status(400).json({ error: '需要 playerId, day, handCards' });
      return;
    }
    SnapshotService.savePlayerSnapshot(playerId, playerName ?? '玩家', day, handCards, warehouseCards ?? []);
    res.json({ success: true });
  } catch (e: unknown) {
    res.status(500).json({ error: e instanceof Error ? e.message : String(e) });
  }
});

/** 对战池信息 */
app.get('/api/auto-chess/pool/:day', (req, res) => {
  try {
    const day = parseInt(req.params.day, 10);
    const pool = SnapshotService.getOpponentPool(day);
    const realCount = pool.filter(p => !p.isBot).length;
    const botCount = pool.filter(p => p.isBot).length;
    res.json({
      day, total: pool.length, real: realCount, bot: botCount,
      opponents: pool.map(p => ({ id: p.id, heroName: p.heroName, isBot: p.isBot })),
    });
  } catch (e: unknown) {
    res.status(500).json({ error: e instanceof Error ? e.message : String(e) });
  }
});

// ─── 启动 ───────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`♟️ 自走棋扑克服务端运行在 http://localhost:${PORT}`);
  console.log(`📁 数据库路径: ${process.env.DB_PATH || 'data/auto-chess.db'}`);
});
