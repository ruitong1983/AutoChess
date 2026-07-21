/**
 * ♟️ AutoChess — Playwright E2E 测试辅助工具
 *
 * 提供登录/注册辅助、状态读取、等待等公用函数。
 */
import { type Page } from '@playwright/test';

/** 游戏状态快照类型（匹配 __debug_game_state 返回的 AutoChessState 子集）*/
export interface GameStateSnapshot {
  currentDay: number;
  playerHp: number;
  gold: number;
  phase: string;
  handCards: (unknown | null)[];
  selectedHandIdx: number | null;
  [key: string]: unknown;
}

/** 生成唯一测试用户名（确保 2-20 字符） */
export function testUser(tag: string) {
  const ts = Date.now().toString(36).slice(-6);
  // test + tag(≤6) + ts = max ~15 字符
  const safeTag = tag.replace(/[^a-z0-9]/g, '').slice(0, 6);
  const username = `t${safeTag}${ts}`;
  return {
    username,
    password: 'testpass123',
  };
}

/** 注册新用户（API 直调，不需要页面） */
export async function apiRegister(
  baseURL: string,
  username: string,
  password: string,
): Promise<{ token: string; user: { id: string; username: string } }> {
  const res = await fetch(`${baseURL.replace(/\/+$/, '')}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`注册失败 (${res.status}): ${text}`);
  }
  return res.json();
}

/** 登录用户（API 直调） */
export async function apiLogin(
  baseURL: string,
  username: string,
  password: string,
): Promise<{ token: string; user: { id: string; username: string } }> {
  const res = await fetch(`${baseURL.replace(/\/+$/, '')}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`登录失败 (${res.status}): ${text}`);
  }
  return res.json();
}

/** 通过页面 UI 注册并登录（测试登录表单） */
export async function registerViaUI(page: Page, username: string, password: string) {
  await page.goto('/register');
  await page.waitForSelector('.auth-card__form', { timeout: 10000 });

  // 填写表单
  await page.fill('#auth-username', username);
  await page.fill('#auth-password', password);
  await page.fill('#auth-confirm', password);

  // 提交
  await page.click('.auth-card__submit');

  // 等待跳转到游戏页（React Router SPA 导航）
  await page.waitForFunction(() => window.location.pathname.startsWith('/game'), { timeout: 15000 });
}

/** 通过页面 UI 登录 */
export async function loginViaUI(page: Page, username: string, password: string) {
  await page.goto('/login');
  await page.waitForSelector('.auth-card__form', { timeout: 10000 });

  await page.fill('#auth-username', username);
  await page.fill('#auth-password', password);
  await page.click('.auth-card__submit');

  await page.waitForFunction(() => window.location.pathname.startsWith('/game'), { timeout: 15000 });
}

/** 用 token 注入 localStorage 后直接访问 /game */
export async function loginWithToken(page: Page, token: string, user: { id: string; username: string }) {
  await page.goto('/');
  await page.evaluate(
    ({ t, u }) => {
      localStorage.setItem('auto-chess-auth-token', t);
      localStorage.setItem('auto-chess-auth-user', JSON.stringify(u));
    },
    { t: token, u: user },
  );
}

/** 读取游戏状态（依赖 Game.tsx 挂载的 window.__debug_game_state） */
export async function getGameState(page: Page): Promise<GameStateSnapshot> {
  return page.evaluate(() => {
    const fn = (window as unknown as Record<string, unknown>).__debug_game_state as (() => Record<string, unknown>) | undefined;
    if (!fn) throw new Error('__debug_game_state 未挂载（不在游戏页面？）');
    return fn() as GameStateSnapshot;
  });
}

/** 等待游戏阶段切换 */
export async function waitForPhase(page: Page, phase: string, timeout = 15000) {
  await page.waitForFunction(
    (p: string) => {
      const fn = (window as unknown as Record<string, unknown>).__debug_game_state as (() => Record<string, unknown>) | undefined;
      return fn && fn().phase === p;
    },
    phase,
    { timeout },
  );
}
