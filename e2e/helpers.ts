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

/** 选择英雄（新游戏强制流程）：等待选英雄界面并点击第一个英雄 */
export async function selectHero(page: Page) {
  await page.waitForSelector('.ac-hero-select', { timeout: 15000 });
  // 3 个英雄卡，取第一个（Playwright strict 模式需要 .first()）
  await page.locator('.ac-hero-select__card').first().click();
}

/**
 * 选择一家「普通商店」（卖卡，非 萃取/融合/换色/换点 服务店）。
 * 服务店没有商品可买，10 天流程优先普通店才能积累战斗力。
 * 等待 shop-choice 选项加载 → 点选 → 进入 shop 阶段。
 */
export async function pickRegularShop(page: Page, timeout = 20000) {
  await page.waitForSelector('.ac-shop__option-card--shop', { timeout });
  const shops = page.locator('.ac-shop__option-card--shop');
  const count = await shops.count();
  for (let i = 0; i < count; i++) {
    const name = await shops.nth(i).locator('.ac-shop__option-name').textContent();
    if (name && !/萃取|融合|换色|换点/.test(name)) {
      await shops.nth(i).click();
      await waitForPhase(page, 'shop', 10000);
      return;
    }
  }
  // 极端情况：两个选项都是服务店 → 点第一个兜底
  await shops.first().click();
  await waitForPhase(page, 'shop', 10000);
}

/**
 * 新游戏进入商店阶段（适配 英雄选择 + 多店型 流程）。
 *
 * 新用户（无存档/无英雄）进入 /game 后会：
 *   1. 停在 AcHeroSelect（选英雄）
 *   2. 早晨过渡动画结束后加载 3 混排选择（2 商店 + 1 事件）
 *   3. 玩家选商店后才进入 shop 阶段
 *
 * 旧测试直接等 shop 阶段会超时，此函数走完整前置流程。
 */
export async function startGameToShop(page: Page, timeout = 20000) {
  await selectHero(page);
  // 选完英雄 → 早晨动画（3.5s）→ 事件/店选择加载完成（优先普通店）
  await pickRegularShop(page, timeout);
}

// ─── 10 天核心流程辅助 ────────────────────────────────

/** 购买商店里全部可买商品（每次商店 3 件，空槽自动跳过） */
export async function buyAllShopCards(page: Page) {
  for (let i = 0; i < 3; i++) {
    const card = page.locator('.ac-shop__item').nth(i).locator('.ac-shop__card:not(.ac-shop__card--empty)');
    if (await card.count()) {
      await card.click();
      await page.waitForTimeout(400); // 自动合成动画 + 防抖
    }
  }
}

/** 点击「离开」离店 → 等待 上午/下午/夜晚 过渡 overlay 消失 */
export async function leaveShopAndWait(page: Page) {
  await page.locator('button', { hasText: '离开' }).click();
  await page.waitForSelector('.ac-phase-overlay', { state: 'detached', timeout: 15000 });
}

/** 把仓库里的牌全部部署上棋盘（移不动的 no-op，安全） */
export async function deployWarehouse(page: Page) {
  const count = await page.locator('.ac-warehouse-zone__items .ac-card').count();
  for (let i = 0; i < count; i++) {
    await page.locator('.ac-warehouse-zone__items .ac-card').nth(0).click({ force: true });
    await page.waitForTimeout(150);
  }
}

/**
 * 匹配对手 → 等待「结算面板」或「玩家出局」出现（回放实时播放 ≤60s）。
 *
 * 注意：玩家 HP 归零出局时（gameover）不会渲染结算面板（battlePhase 直接回 idle），
 * 所以不能只等 settle —— 否则出局时会空等 90s。这里等两者其一，出局交给调用方判错。
 */
export async function matchAndSettle(page: Page) {
  const matchBtn = page.locator('button', { hasText: '匹配对手' });
  await matchBtn.waitFor({ state: 'visible', timeout: 5000 });
  // 匹配按钮有 match-breathe 无限脉动动画 → force 点击
  await matchBtn.click({ force: true });
  await page.waitForFunction(
    () => {
      const el = document.querySelector('.ac-battle-settlement');
      const fn = (window as unknown as Record<string, unknown>).__debug_game_state as (() => Record<string, unknown>) | undefined;
      return !!el || (fn && fn().phase === 'gameover');
    },
    { timeout: 90_000 },
  );
}

/** 等待 currentDay 到达目标天 */
export async function waitForDay(page: Page, day: number, timeout = 20000) {
  await page.waitForFunction(
    (d: number) => {
      const fn = (window as unknown as Record<string, unknown>).__debug_game_state as (() => Record<string, unknown>) | undefined;
      return fn && fn().currentDay === d;
    },
    day,
    { timeout },
  );
}
