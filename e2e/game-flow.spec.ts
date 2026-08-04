/**
 * ♟️ AutoChess — 核心游戏流程 E2E 测试
 *
 * 覆盖完整一局流程（商店→部署→匹配→战斗→结果→下一天）。
 * 依赖后端 API 和 Game.tsx 挂载的 window.__debug_game_state。
 */
import { test, expect } from '@playwright/test';
import {
  testUser, apiRegister, loginWithToken,
  getGameState, startGameToShop,
  pickRegularShop, buyAllShopCards, leaveShopAndWait,
  deployWarehouse, matchAndSettle, waitForDay,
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
  test('完整 10 天流程：商店→匹配→战斗→结算（胜/负/出局均为合法结局）', async ({ page }) => {
    // 每场战斗回放实时播放（上限 60s），流程最长可达 10+ 分钟
    test.setTimeout(18 * 60_000);

    // 注入 token 直接进入游戏
    await loginWithToken(page, token, { id: '1', username: creds.username });
    await page.goto('/game');

    // 新游戏流程：选英雄(samurai) → 选普通店 → 进入 day1 上午 shop 阶段
    await startGameToShop(page);
    await expect(page.locator('.ac-shop')).toBeVisible({ timeout: 10000 });

    // ─── Day 1 初始断言 ─────────────────────────────
    let state = await getGameState(page);
    expect(state.currentDay).toBe(1);
    expect(state.gold).toBe(30);
    expect(state.phase).toBe('shop');
    // 多店型系统：每次商店 3 件商品
    await expect(page.locator('.ac-shop__item .ac-shop__card')).toHaveCount(3, { timeout: 5000 });

    // ─── 10 天流程主循环 ────────────────────────────
    // 目标：验证「每天 商店→备战→匹配→战斗→结算/出局」闭环不中断。
    // 胜负不由测试控制：玩家可能 通关 / 存活过第 10 天 / 中途出局，
    // 三种都是合法流程终点，只要闭环每一步正确执行即可。
    let battles = 0;     // 完整跑完的对局数
    let ended = false;   // 是否已到终局（通关 / 出局 / 过第 10 天）

    for (let day = 1; day <= 10 && !ended; day++) {
      await test.step(`第 ${day} 天`, async () => {
        // ── 上午商店（day1 已在 shop 阶段；day2+ 处于 shop-choice，先选店）──
        if (day > 1) {
          await pickRegularShop(page);
        }
        await buyAllShopCards(page);
        // 合并消耗牌 / 新天解锁槽位都会腾出空位 → 仓库牌补位上棋盘
        await deployWarehouse(page);

        // ── 下午商店 ─────────────────────────────────
        await leaveShopAndWait(page);   // → 下午 shop-choice
        await pickRegularShop(page);
        await buyAllShopCards(page);
        await deployWarehouse(page);

        // ── 备战：部署仓库 → 匹配战斗 ────────────────
        await leaveShopAndWait(page);   // → preparation（夜晚）
        await deployWarehouse(page);
        await matchAndSettle(page);
        battles++;

        // ── 结果判定（三种合法结局）──────────────────
        state = await getGameState(page);

        // ① 出局：HP 归零，游戏正确进入 gameover（流程合法，不算失败）
        if (state.phase === 'gameover') {
          ended = true;
          return;
        }

        // ② 通关：10 连胜
        if (state.totalWins === 10) {
          await expect(page.locator('.ac-battle-settlement')).toContainText('🏆');
          ended = true;
          return;
        }

        // ③ 正常结算 → 进入下一天
        await page.locator('.ac-battle-settlement__btn').click({ force: true });
        await waitForDay(page, day + 1);
      });
    }

    // ─── 流程验证断言 ────────────────────────────────
    // 核心闭环至少完整跑通 1 场（商店→备战→匹配→结算/出局）；
    // 期间任何阶段切换/按钮/结算若中断，上面的 helper 等待会抛错 → 测试失败
    expect(battles).toBeGreaterThanOrEqual(1);
  });

  test('刷新商店消耗金币', async ({ page }) => {
    await loginWithToken(page, token, { id: '1', username: creds.username });
    await page.goto('/game');
    await startGameToShop(page);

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
    await startGameToShop(page);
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
    await startGameToShop(page);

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
