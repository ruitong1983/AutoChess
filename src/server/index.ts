/**
 * 自走棋扑克模式 — 服务端入口
 *
 * Express + better-sqlite3
 */
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { initSnapshotService, SnapshotService } from './snapshot-service.js';
import authRouter, { authenticateToken } from './auth.js';
import { findEloMatch } from './match-maker.js';
import { resolveMatchBattle } from './battle-resolver.js';
import { evaluateWindows } from './hand-evaluator.js';
import { generateShop, getTodayOptions, generateShopByType, extractCard, fuseCards, recolorCard, repointCard, generateChoiceSlots, executeEvent } from './shop-generator.js';
import { appendLog, logRouter } from './log-service.js';
import { SeededRandom, deriveSeed, CONTEXT_CODES } from './rng.js';
import { serverErrorMessage } from './errors.js';
import { AcPlayerEloDB, AcEloSettlementDB } from './db/ac-db.js';
import type { AcEloSettlementRow } from './db/ac-db.js';
import { computeEloChange, computeGameEloChange, eloToRank, applyTierFloor } from './elo-engine.js';
import type { AcCard, HeroId } from '../types/card.js';
import type { ShopRequestBody, ShopOptionsRequest, ShopOptionsResponse, ShopGenerateRequest, ExtractRequest, FuseRequest, RecolorRequest, RepointRequest, EventChoiceRequest, EventChoiceResponse, EventExecuteRequest } from '../types/protocol.js';

const app = express();
const PORT = Number(process.env.PORT) || 3001;

// CORS 白名单 — 默认本地开发前端；生产通过 CORS_ORIGIN 环境变量配置（逗号分隔多个来源）
const ALLOWED_ORIGINS = (process.env.CORS_ORIGIN || 'http://localhost:3000')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);

app.use(cors({ origin: ALLOWED_ORIGINS }));
app.use(express.json());

// ─── 认证路由 ───────────────────────────────────────

app.use(authRouter);

// ─── 初始化 ─────────────────────────────────────────

initSnapshotService();

// ─── 日志路由 ───────────────────────────────────────

app.use('/api/log', logRouter);

// ─── 健康检查 ───────────────────────────────────────

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'auto-chess-server', timestamp: Date.now() });
});

// ─── 自走棋 API ────────────────────────────────────

/** 战斗结算 */
app.post('/api/auto-chess/battle', (req, res) => {
  try {
    const { playerCards, opponentCards, playerHeroId, opponentHeroId, gameSeed } = req.body as {
      playerCards: (AcCard | null)[];
      opponentCards: (AcCard | null)[];
      playerHeroId?: string;
      opponentHeroId?: string;
      gameSeed?: number;
    };
    if (!Array.isArray(playerCards) || !Array.isArray(opponentCards) || playerCards.length !== 9 || opponentCards.length !== 9) {
      res.status(400).json({ error: '需要双方各 9 张牌' });
      return;
    }
    const battleRng = gameSeed !== undefined
      ? new SeededRandom(deriveSeed(gameSeed, CONTEXT_CODES.BATTLE, 0))
      : undefined;
    const battleResult = resolveMatchBattle(playerCards, opponentCards, {
      playerHeroId: playerHeroId as HeroId,
      opponentHeroId: opponentHeroId as HeroId,
    }, battleRng);
    const playerWindows = evaluateWindows(playerCards);
    const opponentWindows = evaluateWindows(opponentCards);
    res.json({
      battleResult,
      playerWindows: playerWindows.map(w => ({ startIndex: w.startIndex, handType: w.handType, multiplier: w.multiplier })),
      opponentWindows: opponentWindows.map(w => ({ startIndex: w.startIndex, handType: w.handType, multiplier: w.multiplier })),
    });
  } catch (e: unknown) {
    res.status(500).json({ error: serverErrorMessage(e) });
  }
});

/** 匹配对手（支持 ELO 匹配）— 需要登录，playerId 取自身份令牌 */
app.post('/api/auto-chess/match', authenticateToken, (req, res) => {
  try {
    const { day, gameSeed } = req.body as { day: number; gameSeed?: number };
    const playerId = req.user!.userId;
    if (!playerId || !day) {
      res.status(400).json({ error: '需要 playerId 和 day' });
      return;
    }
    const matchRng = gameSeed !== undefined
      ? new SeededRandom(deriveSeed(gameSeed, CONTEXT_CODES.MATCH, day))
      : undefined;

    // ELO 匹配以服务端记录为准，不信任客户端传入值
    const playerElo = AcPlayerEloDB.get(playerId)?.elo ?? 0;
    const result = findEloMatch(playerId, day, playerElo, matchRng);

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
    res.status(500).json({ error: serverErrorMessage(e) });
  }
});

/** 商店（POST：接受玩家卡牌信息用于星级对齐） */
app.post('/api/auto-chess/shop', (req, res) => {
  try {
    const { day, ownedCards, rngSeed } = req.body as ShopRequestBody;
    if (typeof day !== 'number' || day < 1 || day > 15) {
      res.status(400).json({ error: '天数必须在 1-15 范围内' });
      return;
    }
    const shop = generateShop(day, rngSeed ?? Date.now(), ownedCards ?? []);
    res.json({ day, items: shop });
  } catch (e: unknown) {
    res.status(500).json({ error: serverErrorMessage(e) });
  }
});

// ─── 商店多店型系统 API ────────────────────────────

/** 获取今日可选商店选项 */
app.post('/api/shop/options', (req, res) => {
  try {
    const { day, eventIndex, gameSeed } = req.body as ShopOptionsRequest;
    if (typeof day !== 'number' || day < 1) {
      res.status(400).json({ error: '天数必须 >= 1' });
      return;
    }
    const options = getTodayOptions(day, eventIndex ?? 0, gameSeed);
    res.json({ options, day } satisfies ShopOptionsResponse);
  } catch (e: unknown) {
    res.status(500).json({ error: serverErrorMessage(e) });
  }
});

/** 店类型 → 数值（用于种子派生） */
const SHOP_TYPE_SEED: Record<string, number> = {
  red: 11, black: 13, small: 17, medium: 19, large: 23,
  silver: 29, gold: 31, rainbow: 37, extract: 41, fuse: 43,
  even: 47, odd: 53, sale: 59, recolor: 61, repoint: 67,
};

/** 选定店类型后生成商店商品 */
app.post('/api/shop/generate', (req, res) => {
  try {
    const { day, shopType, ownedCards, gameSeed, eventIndex, isRefresh } = req.body as ShopGenerateRequest;
    if (typeof day !== 'number' || day < 1) {
      res.status(400).json({ error: '天数必须 >= 1' });
      return;
    }
    if (!shopType) {
      res.status(400).json({ error: '缺少 shopType' });
      return;
    }
    const seed = gameSeed !== undefined
      ? deriveSeed(gameSeed, CONTEXT_CODES.SHOP_GENERATE, day, eventIndex ?? 0, (SHOP_TYPE_SEED[shopType] ?? 0) + (isRefresh ? 97 : 0))
      : Date.now();
    const items = generateShopByType(day, shopType, ownedCards ?? [], seed);
    res.json({ day, items });
  } catch (e: unknown) {
    res.status(500).json({ error: serverErrorMessage(e) });
  }
});

// ─── 事件池系统 API ──────────────────────────────────

/** 获取事件选择（3 个混合槽位） */
app.post('/api/event/choice', (req, res) => {
  try {
    const { day, eventIndex, gameSeed } = req.body as EventChoiceRequest;
    if (typeof day !== 'number' || day < 1) {
      res.status(400).json({ error: '天数必须 >= 1' });
      return;
    }
    if (typeof eventIndex !== 'number' || eventIndex < 0 || eventIndex > 1) {
      res.status(400).json({ error: 'eventIndex 必须为 0 或 1' });
      return;
    }

    const slots = generateChoiceSlots(day, eventIndex, gameSeed);
    const response: EventChoiceResponse = { day, slots, eventIndex };
    res.json(response);
  } catch (e: unknown) {
    res.status(500).json({ error: serverErrorMessage(e) });
  }
});

/** 执行事件 */
app.post('/api/event/execute', (req, res) => {
  try {
    const { eventType, day, ownedCards, gameSeed } = req.body as EventExecuteRequest;
    if (!eventType) {
      res.status(400).json({ error: '缺少 eventType' });
      return;
    }
    if (typeof day !== 'number' || day < 1) {
      res.status(400).json({ error: '天数必须 >= 1' });
      return;
    }

    const eventHash = [...eventType].reduce((s, c) => s + c.charCodeAt(0), 0);
    const seed = gameSeed !== undefined
      ? deriveSeed(gameSeed, CONTEXT_CODES.SHOP_OPTIONS, day, 0, eventHash)
      : Date.now();
    const rng = new SeededRandom(seed);
    const result = executeEvent(eventType, day, ownedCards ?? [], rng);
    res.json(result);
  } catch (e: unknown) {
    res.status(500).json({ error: serverErrorMessage(e) });
  }
});

// ─── 卡牌输入校验 ────────────────────────────────────
const VALID_SUITS = new Set<string>(['heart', 'diamond', 'spade', 'club']);
const VALID_RANKS = new Set<number>([1, 2, 4, 8]);

/** 服务端校验卡牌字段（花色/点数/星级），拒绝伪造值 */
function isValidCard(card: unknown): boolean {
  if (!card || typeof card !== 'object') return false;
  const c = card as { suit?: unknown; number?: unknown; rank?: unknown };
  const suit = c.suit; const num = c.number; const rank = c.rank;
  if (typeof suit !== 'string' || !VALID_SUITS.has(suit)) return false;
  if (typeof num !== 'number' || !Number.isInteger(num) || num < 2 || num > 14) return false;
  if (typeof rank !== 'number' || !VALID_RANKS.has(rank)) return false;
  return true;
}

/** 萃取：1 张牌 → 2 张 */
app.post('/api/shop/extract', (req, res) => {
  try {
    const { card, ownedCards } = req.body as ExtractRequest;
    if (!isValidCard(card)) {
      res.status(400).json({ error: '卡牌字段无效（suit/number/rank 非法）' });
      return;
    }
    if (card.number <= 3) {
      res.status(400).json({ error: '点数 2/3 不可萃取' });
      return;
    }
    const result = extractCard(card, ownedCards ?? []);
    res.json(result);
  } catch (e: unknown) {
    res.status(500).json({ error: serverErrorMessage(e) });
  }
});

/** 融合：2 张同花色同星级 → 1 张 */
app.post('/api/shop/fuse', (req, res) => {
  try {
    const { cardA, cardB, ownedCards } = req.body as FuseRequest;
    if (!isValidCard(cardA) || !isValidCard(cardB)) {
      res.status(400).json({ error: '卡牌字段无效（suit/number/rank 非法）' });
      return;
    }
    if (cardA.suit !== cardB.suit) {
      res.status(400).json({ error: '融合需要同花色' });
      return;
    }
    if (cardA.rank !== cardB.rank) {
      res.status(400).json({ error: '融合需要同星级' });
      return;
    }
    const sum = cardA.number + cardB.number;
    if (sum > 14) {
      res.status(400).json({ error: '点数之和超过 14，无法融合' });
      return;
    }
    const result = fuseCards(cardA, cardB, ownedCards ?? []);
    res.json(result);
  } catch (e: unknown) {
    res.status(500).json({ error: serverErrorMessage(e) });
  }
});

/** 换色：保持数值，随机转花色 */
app.post('/api/shop/recolor', (req, res) => {
  try {
    const { card } = req.body as RecolorRequest;
    if (!isValidCard(card)) {
      res.status(400).json({ error: '卡牌字段无效（suit/number/rank 非法）' });
      return;
    }
    const rng = new SeededRandom(Date.now());
    const result = recolorCard(card, rng);
    res.json({ card: result });
  } catch (e: unknown) {
    res.status(500).json({ error: serverErrorMessage(e) });
  }
});

/** 换点：保持花色，随机转数值 */
app.post('/api/shop/repoint', (req, res) => {
  try {
    const { card } = req.body as RepointRequest;
    if (!isValidCard(card)) {
      res.status(400).json({ error: '卡牌字段无效（suit/number/rank 非法）' });
      return;
    }
    const rng = new SeededRandom(Date.now());
    const result = repointCard(card, rng);
    res.json({ card: result });
  } catch (e: unknown) {
    res.status(500).json({ error: serverErrorMessage(e) });
  }
});

/** 保存快照 — 需要登录，playerId 取自身份令牌 */
app.post('/api/auto-chess/snapshot', authenticateToken, (req, res) => {
  try {
    const playerId = req.user!.userId;
    const { playerName, day, handCards, warehouseCards, heroId } = req.body as {
      playerName?: string; day: number;
      handCards: AcCard[]; warehouseCards?: AcCard[];
      heroId?: HeroId;
    };
    if (!day || !handCards) {
      res.status(400).json({ error: '需要 day, handCards' });
      return;
    }
    SnapshotService.savePlayerSnapshot(playerId, playerName ?? '玩家', day, handCards, warehouseCards ?? [], heroId);
    res.json({ success: true });
  } catch (e: unknown) {
    res.status(500).json({ error: serverErrorMessage(e) });
  }
});

/** 保存游戏进度 — 需要登录，playerId 取自身份令牌 */
app.post('/api/save', authenticateToken, (req, res) => {
  try {
    const playerId = req.user!.userId;
    const { currentDay, playerHp, gold, handCards, warehouseCards } = req.body as {
      currentDay: number; playerHp: number; gold: number;
      handCards: AcCard[]; warehouseCards: AcCard[];
    };
    if (!currentDay) {
      res.status(400).json({ error: '需要 currentDay' });
      return;
    }
    SnapshotService.saveGame(playerId, { currentDay, playerHp, gold, handCards, warehouseCards });
    res.json({ success: true });
  } catch (e: unknown) {
    res.status(500).json({ error: serverErrorMessage(e) });
  }
});

/** 读取游戏进度 — 需要登录，只能读取本人存档 */
app.get('/api/load/:playerId', authenticateToken, (req, res) => {
  try {
    const playerId = req.user!.userId;
    if (req.params.playerId !== playerId) {
      res.status(403).json({ error: '无权读取他人存档' });
      return;
    }
    const save = SnapshotService.loadGame(playerId);
    if (!save) {
      res.status(404).json({ error: '没有存档' });
      return;
    }
    res.json({
      currentDay: save.current_day,
      playerHp: save.player_hp,
      gold: save.gold,
      handCards: JSON.parse(save.hand_cards),
      warehouseCards: JSON.parse(save.warehouse),
    });
  } catch (e: unknown) {
    res.status(500).json({ error: serverErrorMessage(e) });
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
    res.status(500).json({ error: serverErrorMessage(e) });
  }
});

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

/** 更新 ELO（战斗结算后调用）— 需要登录，playerId 取自身份令牌 */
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

/** 整局结算（通关或出局时调用，替换 per-battle update-elo）— 需要登录 */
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
        playerName: row.username ?? row.player_id,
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
    res.status(500).json({ error: serverErrorMessage(e) });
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
    res.status(500).json({ error: serverErrorMessage(e) });
  }
});

// ─── 调试日志可视化页面 ──────────────────────────────

const __dirname = path.dirname(fileURLToPath(import.meta.url));
app.get('/debug/log-viewer', (_req, res) => {
  res.sendFile(path.resolve(__dirname, '../../debug/log-viewer.html'));
});

// ─── API 请求日志中间件（服务端自动记录）─────────

/** 敏感字段名（大小写不敏感），日志落盘前替换为占位符 */
const SENSITIVE_KEYS = new Set([
  'password', 'passwordhash', 'passwd', 'token', 'accesstoken',
  'jwt', 'authorization', 'secret', 'cookie',
]);

/** 递归脱敏：替换敏感字段值，避免明文凭据落盘 */
function redactSensitive(value: unknown, depth = 0): unknown {
  if (depth > 6) return '[深度截断]';
  if (Array.isArray(value)) return value.map(v => redactSensitive(v, depth + 1));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = SENSITIVE_KEYS.has(k.toLowerCase()) ? '[REDACTED]' : redactSensitive(v, depth + 1);
    }
    return out;
  }
  return value;
}

/** 为指定路由组添加请求日志 */
function logApiRequests(routerPath: string): void {
  app.use(routerPath, (req, res, next) => {
    const start = Date.now();
    const originalJson = res.json.bind(res);
    res.json = function (body: unknown) {
      const duration = Date.now() - start;
      const isAuthPath = req.path.startsWith('/api/auth');
      const logEntry = {
        id: `srv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
        sessionId: (req.headers['x-log-session'] as string) || 'server',
        day: typeof req.body?.day === 'number' ? req.body.day : 0,
        phase: 'api',
        actionType: `server:${req.method.toLowerCase()}:${req.path.replace(/^\/api\//, '')}`,
        description: `${req.method} ${req.path} (${res.statusCode} ${duration}ms)`,
        payload: {
          method: req.method,
          path: req.path,
          statusCode: res.statusCode,
          duration,
          // 认证路由不落盘请求/响应体（含密码/令牌）；其它路由脱敏后落盘
          ...(isAuthPath
            ? { redacted: true, reason: 'auth-route-body-excluded' }
            : {
                requestBody: redactSensitive(req.body),
                responseBody: redactSensitive(body),
              }),
        },
        stateBefore: {},
        stateAfter: {},
      };
      // 异步写入，不阻塞响应
      setImmediate(() => appendLog(logEntry as any));
      return originalJson(body);
    };
    next();
  });
}

// 为所有 /api/ 路由添加日志
logApiRequests('/api');

// ─── 启动 ───────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`♟️ 自走棋扑克服务端运行在 http://localhost:${PORT}`);
  console.log(`📁 数据库路径: ${process.env.DB_PATH || 'data/auto-chess.db'}`);
});
