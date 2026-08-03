/**
 * ♟️ AutoChess — 认证流程 E2E 测试
 *
 * 覆盖：注册、登录、登出、表单校验、受保护路由跳转。
 */
import { test, expect } from '@playwright/test';
import { testUser, registerViaUI, loginViaUI, startGameToShop } from './helpers';

// ─── 注册 ─────────────────────────────────────────────

test.describe('注册流程', () => {
  test('正常注册新用户 → 跳转到游戏页', async ({ page }) => {
    const user = testUser('reg');
    await registerViaUI(page, user.username, user.password);
    // 登录成功后应在游戏页
    await expect(page).toHaveURL(/\/game/);
    // 新游戏流程：选英雄 → 选商店 → 进入 shop 阶段，商店面板加载
    await startGameToShop(page);
    await expect(page.locator('.ac-shop')).toBeVisible({ timeout: 10000 });
  });

  test('注册时两次密码不一致 → 显示错误提示', async ({ page }) => {
    const user = testUser('pw');
    await page.goto('/register');
    await page.waitForSelector('.auth-card__form');

    await page.fill('#auth-username', user.username);
    await page.fill('#auth-password', 'pass123456');
    await page.fill('#auth-confirm', 'pass789012');
    await page.click('.auth-card__submit');

    await expect(page.locator('.auth-card__error')).toContainText('两次密码输入不一致');
    // 应停留在注册页
    await expect(page).toHaveURL(/\/register/);
  });

  test('注册时用户名为空 → 显示校验提示', async ({ page }) => {
    await page.goto('/register');
    await page.fill('#auth-password', 'longenough');
    await page.fill('#auth-confirm', 'longenough');
    await page.click('.auth-card__submit');

    await expect(page.locator('.auth-card__error')).toContainText('用户名长度需 2-20 个字符');
  });

  test('注册时密码过短 → 显示校验提示', async ({ page }) => {
    await page.goto('/register');
    await page.fill('#auth-username', 'testuser');
    await page.fill('#auth-password', '123');
    await page.fill('#auth-confirm', '123');
    await page.click('.auth-card__submit');

    await expect(page.locator('.auth-card__error')).toContainText('密码长度需 6-64 个字符');
  });
});

// ─── 登录 ─────────────────────────────────────────────

test.describe('登录流程', () => {
  test('注册后立即登录 → 成功进入游戏', async ({ page, baseURL }) => {
    const user = testUser('login');
    // 先注册（API 直调快）
    const res = await (
      await fetch(`${baseURL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(user),
      })
    ).json();

    expect(res.token).toBeDefined();
    expect(res.user).toBeDefined();

    // 再通过 UI 登录
    await loginViaUI(page, user.username, user.password);
    await expect(page).toHaveURL(/\/game/);
  });

  test('登录时错误密码 → 显示错误提示', async ({ page, baseURL }) => {
    const user = testUser('wrong');
    // 先注册
    await (
      await fetch(`${baseURL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(user),
      })
    ).json();

    await page.goto('/login');
    await page.fill('#auth-username', user.username);
    await page.fill('#auth-password', 'wrongpassword');
    await page.click('.auth-card__submit');

    await expect(page.locator('.auth-card__error')).toBeVisible({ timeout: 5000 });
    // 应停留在登录页
    await expect(page).toHaveURL(/\/login/);
  });
});

// ─── 路由保护 ─────────────────────────────────────────

test.describe('路由保护', () => {
  test('未登录访问 /game → 重定向到 /login', async ({ page }) => {
    // 清除 localStorage
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.goto('/game');
    await expect(page).toHaveURL(/\/login/, { timeout: 10000 });
    // 登录页面应可见
    await expect(page.locator('.auth-card')).toBeVisible();
  });

  test('已登录访问 /login → 显示登录页面（/login 不自动重定向）', async ({ page, baseURL }) => {
    const user = testUser('redir');
    // 注册并注入 token
    const res = await (
      await fetch(`${baseURL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(user),
      })
    ).json();

    // 先在一个空白页注入 token
    await page.goto('/');
    await page.evaluate(
      ({ t, u }) => {
        localStorage.setItem('auto-chess-auth-token', t);
        localStorage.setItem('auto-chess-auth-user', JSON.stringify(u));
      },
      { t: res.token, u: res.user },
    );

    // 访问 /login → 应该显示登录页（不自动跳转）
    await page.goto('/login');
    await expect(page.locator('.auth-card')).toBeVisible({ timeout: 5000 });
    await expect(page).toHaveURL(/\/login/, { timeout: 5000 });
  });

  test('已登录直接访问 / → 跳转到 /game', async ({ page, baseURL }) => {
    const user = testUser('root');
    const res = await (
      await fetch(`${baseURL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(user),
      })
    ).json();

    // 在空白页注入 token
    await page.goto('/login');
    await page.evaluate(
      ({ t, u }) => {
        localStorage.setItem('auto-chess-auth-token', t);
        localStorage.setItem('auto-chess-auth-user', JSON.stringify(u));
      },
      { t: res.token, u: res.user },
    );

    // 访问根页面 → 应跳转到 /game
    await page.goto('/');
    // waitForFunction 更可靠（SPA 导航）
    await page.waitForFunction(() => window.location.pathname.startsWith('/game'), { timeout: 10000 });
  });
});
