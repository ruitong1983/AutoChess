/**
 * 自走棋扑克模式 — API 服务层
 *
 * PC 版：统一管理所有后端请求，提供类型安全的调用接口。
 * 所有 fetch 调用集中于此，组件只调服务层函数。
 */
import { AC_API_PATHS, AUTH_API_PATHS } from '../types/index.js';
import { useAuthStore } from '../stores/useAuthStore.js';
import type { ShopItem } from '../types/store.js';
import type { AcSnapshot } from '../types/snapshot.js';
import type { BattleResult } from '../types/golem.js';
import type { AcCard, HeroId } from '../types/card.js';
import type { AuthResponse } from '../types/auth.js';
import type { OwnedCardInfo, ShopRequestBody, ShopOptionsRequest, ShopOptionsResponse, ShopGenerateRequest, ShopGenerateResponse, ShopType, ExtractRequest, ExtractResponse, FuseRequest, FuseResponse, RecolorRequest, RecolorResponse, RepointRequest, RepointResponse, SnapshotRequest, EventChoiceResponse, EventExecuteRequest, EventExecuteResponse } from '../types/protocol.js';

// ─── 自定义错误类型 ────────────────────────────────

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// ─── 通用请求封装 ──────────────────────────────────

async function request<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  try {
    // 自动携带登录令牌（受保护路由需要）；认证/公开路由传空头也无害
    const token = useAuthStore.getState().token;
    const res = await fetch(path, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options?.headers ?? {}),
      },
    });

    if (!res.ok) {
      throw new ApiError(
        `请求失败 (${res.status})`,
        res.status,
      );
    }

    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(
      err instanceof Error ? err.message : '网络请求失败',
    );
  }
}

// ─── 商店 ───────────────────────────────────────────

export interface ShopResponse {
  items: ShopItem[];
}

/** 获取商店商品列表（旧接口，保留向后兼容） */
export function fetchShop(day: number, ownedCards: OwnedCardInfo[] = []): Promise<ShopResponse> {
  return request<ShopResponse>(AC_API_PATHS.SHOP, {
    method: 'POST',
    body: JSON.stringify({ day, ownedCards } satisfies ShopRequestBody),
  });
}

// ─── 商店多店型系统 ──────────────────────────────────

/** 获取今日可选商店选项 */
export function fetchShopOptions(day: number, eventIndex = 0, gameSeed?: number): Promise<ShopOptionsResponse> {
  return request<ShopOptionsResponse>(AC_API_PATHS.SHOP_OPTIONS, {
    method: 'POST',
    body: JSON.stringify({ day, eventIndex, ...(gameSeed !== undefined && { gameSeed }) } satisfies ShopOptionsRequest),
  });
}

/** 选定店类型后生成商店商品 */
export function fetchShopGenerate(
  day: number,
  shopType: ShopType,
  ownedCards: OwnedCardInfo[] = [],
  isRefresh?: boolean,
  gameSeed?: number,
  eventIndex?: number,
): Promise<ShopGenerateResponse> {
  return request<ShopGenerateResponse>(AC_API_PATHS.SHOP_GENERATE, {
    method: 'POST',
    body: JSON.stringify({ day, shopType, ownedCards, isRefresh, eventIndex, ...(gameSeed !== undefined && { gameSeed }) } satisfies ShopGenerateRequest),
  });
}

// ─── 萃取/融合 API ──────────────────────────────────

/** 执行萃取操作 */
export function fetchExtract(data: ExtractRequest): Promise<ExtractResponse> {
  return request<ExtractResponse>('/api/shop/extract', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

/** 执行融合操作 */
export function fetchFuse(data: FuseRequest): Promise<FuseResponse> {
  return request<FuseResponse>('/api/shop/fuse', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

/** 换色 API */
export function recolorCard(data: RecolorRequest): Promise<RecolorResponse> {
  return request<RecolorResponse>('/api/shop/recolor', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

/** 换点 API */
export function repointCard(data: RepointRequest): Promise<RepointResponse> {
  return request<RepointResponse>('/api/shop/repoint', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

// ─── 事件池系统 API ──────────────────────────────────

/** 获取事件选择（3 个混合槽位） */
export function fetchEventChoice(day: number, eventIndex: number, gameSeed?: number): Promise<EventChoiceResponse> {
  return request<EventChoiceResponse>('/api/event/choice', {
    method: 'POST',
    body: JSON.stringify({ day, eventIndex, ...(gameSeed !== undefined && { gameSeed }) }),
  });
}

/** 执行事件 */
export function fetchExecuteEvent(data: EventExecuteRequest): Promise<EventExecuteResponse> {
  return request<EventExecuteResponse>('/api/event/execute', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

// ─── 匹配 ───────────────────────────────────────────

export interface MatchRequest {
  playerId: string;
  day: number;
  gameSeed?: number;
  elo?: number;
}

export interface MatchResponse {
  opponent: AcSnapshot;
}

/** 匹配对手 */
export function matchOpponent(data: MatchRequest): Promise<MatchResponse> {
  return request<MatchResponse>(AC_API_PATHS.MATCH, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

// ─── 战斗 ───────────────────────────────────────────

export interface BattleRequest {
  playerCards: (AcCard | null)[];
  opponentCards: (AcCard | null)[];
  playerHeroId?: HeroId;
  opponentHeroId?: HeroId;
  gameSeed?: number;
}

export interface BattleResponse {
  battleResult: BattleResult;
}

/** 执行战斗模拟 */
export function runBattle(data: BattleRequest): Promise<BattleResponse> {
  return request<BattleResponse>(AC_API_PATHS.BATTLE, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

// ─── 认证 ───────────────────────────────────────────

export interface AuthRequest {
  username: string;
  password: string;
}

/** 用户注册 */
export function authRegister(data: AuthRequest): Promise<AuthResponse> {
  return request<AuthResponse>(AUTH_API_PATHS.REGISTER, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

/** 用户登录 */
export function authLogin(data: AuthRequest): Promise<AuthResponse> {
  return request<AuthResponse>(AUTH_API_PATHS.LOGIN, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

/** 获取当前用户信息（验证令牌） */
export function authMe(token: string): Promise<{ id: string; username: string; createdAt: number }> {
  return request('/api/auth/me', {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
  });
}

// ─── 存档 ───────────────────────────────────────────

export interface SaveGameRequest {
  playerId: string;
  currentDay: number;
  playerHp: number;
  gold: number;
  handCards: (AcCard | null)[];
  warehouseCards: AcCard[];
}

/** 保存游戏进度到服务端 */
export function saveGame(data: SaveGameRequest): Promise<{ success: boolean }> {
  return request<{ success: boolean }>('/api/save', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export interface LoadGameResponse {
  currentDay: number;
  playerHp: number;
  gold: number;
  handCards: (AcCard | null)[];
  warehouseCards: AcCard[];
}

/** 从服务端读取游戏进度 */
export function loadGame(playerId: string): Promise<LoadGameResponse> {
  return request<LoadGameResponse>(`/api/load/${playerId}`, {
    method: 'GET',
  });
}

// ─── 快照 ───────────────────────────────────────────

/** 保存玩家阵容快照（匹配后调用） */
export function saveSnapshot(data: SnapshotRequest): Promise<{ success: boolean }> {
  return request<{ success: boolean }>(AC_API_PATHS.SNAPSHOT, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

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

/** 更新 ELO（每日战斗按场结算，已废弃 → 改用 completeGame） */
export function updateElo(data: UpdateEloRequest): Promise<UpdateEloResponse> {
  return request<UpdateEloResponse>('/api/rank/update-elo', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

/** 整局结算 ELO 变更请求 */
export interface CompleteGameRequest {
  playerId: string;
  gameId: string;
  result: 'win' | 'loss';
  daysSurvived: number;
  totalWins: number;
  finalHp: number;
}

/** 整局结算 ELO 变更响应 */
export type CompleteGameResponse = UpdateEloResponse;

/** 整局结算（通关或出局时调用，替换每天 per-battle update） */
export function completeGame(data: CompleteGameRequest): Promise<CompleteGameResponse> {
  return request<CompleteGameResponse>('/api/rank/complete-game', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export interface LeaderboardEntry {
  rank: number;
  playerId: string;
  playerName: string;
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
