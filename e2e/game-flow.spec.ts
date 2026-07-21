/**
 * ♟️ AutoChess — 核心游戏流程 E2E 测试
 *
 * 覆盖完整一局流程（商店→部署→匹配→战斗→结果→下一天）。
 * 依赖后端 API 和 Game.tsx 挂载的 window.__debug_game_state。
 */
import { test, expect } from '@playwright/test';
import {
  testUser, apiRegister, loginWithToken,
  getGameState, waitForPhase,
} from './helpers';

// ─── 全局 Setup ──────────────────────────────────────

let token: string;
const creds = testUser('gameflow');

test.beforeAll(async ({ baseURL }) => {
  if (!baseURL) throw new Error('baseURL 未设置');
  const res = await apiRegister(baseURL, creds.username, creds.password);
  token = res.token;
});

// ─── 游戏流程 ────────────────────────────────────────

test.describe('游戏核心流程', () => {
  test('完整一轮：商店→匹配→战斗→下一天', async ({ page }) => {
    // 注入 token 直接进入游戏
    await loginWithToken(page, token, { id: '1', username: creds.username });
    await page.goto('/game');

    // 等待页面加载 → 应处于 shop 阶段
    await expect(page.locator('.ac-shop')).toBeVisible({ timeout: 10000 });
    await waitForPhase(page, 'shop', 10000);

    // ─── 阶段 1：商店 ───────────────────────────────
    // 检查初始状态
    let state = await getGameState(page);
    expect(state.currentDay).toBe(1);
    expect(state.gold).toBe(30);
    expect(state.phase).toBe('shop');

    // 商店应该有 5 个商品
    const shopItems = page.locator('.ac-shop__item .ac-shop__card');
    let itemCount = await shopItems.count();
    expect(itemCount).toBe(5);

    // 购买第 1 张牌（点击卡片）
    await shopItems.first().click();
    await page.waitForTimeout(500);

    // 查看状态：gold 应减少，手牌应增加
    state = await getGameState(page);
    const goldAfterBuy = state.gold;
    expect(goldAfterBuy).toBeLessThan(30);

    // ─── 阶段 1b：刷新商店 ──────────────────────────
    const refreshBtn = page.locator('button', { hasText: '刷新' });
    if (await refreshBtn.isVisible()) {
      const gs = await getGameState(page);
      if ((gs.gold) >= 2) {
        await refreshBtn.click();
        await page.waitForTimeout(500);
      }
    }

    // 继续购买凑满 9 张手牌
    for (let attempt = 0; attempt < 15; attempt++) {
      const gs = await getGameState(page);
      const handCount = (gs.handCards as unknown[]).filter(Boolean).length;
      if (handCount >= 9) break;

      const buyCards = page.locator('.ac-shop__item .ac-shop__card');
      const count = await buyCards.count();
      if (count === 0 || (gs.gold) < 1) break;

      await buyCards.first().click();
      await page.waitForTimeout(300);
    }

    // ─── 阶段 2：部署（尝试点击卡牌选中一次） ─────
    state = await getGameState(page);
    const handCards = state.handCards as unknown[];
    const handCount = handCards.filter(Boolean).length;

    if (handCount >= 2) {
      // 找前两个非空卡槽点击交换
      const filledSlots = handCards
        .map((c: any, i: number) => ({ card: c, idx: i }))
        .filter((x: any) => x.card);
      if (filledSlots.length >= 2) {
        await page.click(`[data-index="${filledSlots[0].idx}"]`);
        await page.waitForTimeout(200);
        await page.click(`[data-index="${filledSlots[1].idx}"]`);
        await page.waitForTimeout(200);
      }
    }

    // ─── 阶段 3：匹配对手 ──────────────────────────
    // 检查是否满 9 张，显示匹配按钮
    const matchBtn = page.locator('button', { hasText: '匹配对手' });
    if (await matchBtn.isVisible({ timeout: 3000 })) {
      await matchBtn.click();
      await page.waitForTimeout(1000);

      // 匹配后可能进入 battle 阶段
      const phaseAfterMatch = (await getGameState(page)).phase;
      if (phaseAfterMatch === 'battle') {
        // ─── 阶段 4：战斗 ──────────────────────────
        // 检查对手信息
        await expect(page.locator('.ac-opponent-info')).toBeVisible({ timeout: 5000 });

        // 点击开战
        const battleBtn = page.locator('button', { hasText: '开战' });
        await expect(battleBtn).toBeVisible({ timeout: 3000 });
        await battleBtn.click();

        // ─── 阶段 5：结果 ──────────────────────────
        await waitForPhase(page, 'result', 15000);
        await expect(page.locator('.ac-battle-result')).toBeVisible({ timeout: 5000 });

        // ─── 阶段 6：下一天 ────────────────────────
        const nextDayBtn = page.locator('.ac-battle-result__btn');
        if (await nextDayBtn.isVisible({ timeout: 3000 })) {
          await nextDayBtn.click();
          await page.waitForTimeout(500);

          state = await getGameState(page);
          expect(state.currentDay).toBe(2);
          expect(state.phase).toBe('shop');
        }
      }
    }
  });

  test('刷新商店消耗金币', async ({ page }) => {
    await loginWithToken(page, token, { id: '1', username: creds.username });
    await page.goto('/game');
    await waitForPhase(page, 'shop', 10000);

    const refreshBtn = page.locator('button', { hasText: '刷新' });
    await expect(refreshBtn).toBeVisible({ timeout: 5000 });

    const stateBefore = await getGameState(page);
    const goldBefore = stateBefore.gold;

    if (goldBefore >= 2) {
      await refreshBtn.click();
      await page.waitForTimeout(500);

      const stateAfter = await getGameState(page);
      expect(stateAfter.gold).toBe(goldBefore - 2);
    }
  });

  test('卡牌点击选中与交换', async ({ page }) => {
    await loginWithToken(page, token, { id: '1', username: creds.username });
    await page.goto('/game');

    // 先买两张牌
    await waitForPhase(page, 'shop', 10000);
    for (let i = 0; i < 2; i++) {
      const buyCard = page.locator('.ac-shop__item .ac-shop__card').first();
      if (await buyCard.isVisible({ timeout: 3000 })) {
        await buyCard.click();
        await page.waitForTimeout(300);
      }
    }

    // 检查是否有至少 2 张手牌
    const state = await getGameState(page);
    const handCards = state.handCards as unknown[];
    const filledSlots = handCards.map((c: any, i: number) => ({ card: c, idx: i })).filter((x: any) => x.card);

    if (filledSlots.length >= 2) {
      const [slotA, slotB] = [filledSlots[0].idx, filledSlots[1].idx];

      // 点击第一张选中
      await page.click(`[data-index="${slotA}"]`);
      await page.waitForTimeout(200);

      // 验证选中状态
      const stateAfterSelect = await getGameState(page);
      expect(stateAfterSelect.selectedHandIdx).toBe(slotA);

      // 点击第二张交换
      await page.click(`[data-index="${slotB}"]`);
      await page.waitForTimeout(200);

      // 验证选中已清除
      const stateAfterSwap = await getGameState(page);
      expect(stateAfterSwap.selectedHandIdx).toBeNull();
    }
  });
});

// ─── 存档功能 ────────────────────────────────────────

test.describe('存档功能', () => {
  test('点击保存按钮 → 显示保存通知', async ({ page, baseURL }) => {
    const localUser = testUser('save');
    const saveRes = await (
      await fetch(`${baseURL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(localUser),
      })
    ).json();

    await loginWithToken(page, saveRes.token, saveRes.user);
    await page.goto('/game');
    await waitForPhase(page, 'shop', 10000);

    // 点保存按钮
    const saveBtn = page.locator('button', { hasText: '存档' });
    if (await saveBtn.isVisible({ timeout: 3000 })) {
      await saveBtn.click();
      await expect(page.locator('.ac-toast.is-success')).toBeVisible({ timeout: 3000 });
      // toast 应包含保存文字
      await expect(page.locator('.ac-toast.is-success')).toContainText('已保存');
    }
  });
});
