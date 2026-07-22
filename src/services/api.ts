/**
 * 自走棋扑克模式 — API 服务层
 *
 * PC 版：统一管理所有后端请求，提供类型安全的调用接口。
 * 所有 fetch 调用集中于此，组件只调服务层函数。
 */
import { AC_API_PATHS, AUTH_API_PATHS } from '../types/index.js';
import type { ShopItem } from '../types/store.js';
import type { AcSnapshot } from '../types/snapshot.js';
import type { BattleResult } from '../types/golem.js';
import type { AcCard } from '../types/card.js';
import type { AuthResponse } from '../types/auth.js';
import type { OwnedCardInfo, ShopRequestBody } from '../types/protocol.js';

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
    const res = await fetch(path, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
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

/** 获取商店商品列表 */
export function fetchShop(day: number, ownedCards: OwnedCardInfo[] = []): Promise<ShopResponse> {
  return request<ShopResponse>(AC_API_PATHS.SHOP, {
    method: 'POST',
    body: JSON.stringify({ day, ownedCards } satisfies ShopRequestBody),
  });
}

// ─── 匹配 ───────────────────────────────────────────

export interface MatchRequest {
  playerId: string;
  day: number;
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
