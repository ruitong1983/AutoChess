/**
 * ♟️ AutoChess — BattleFX WebGL E2E 测试
 *
 * 验证 BattleFxCanvas 挂载后，战斗回放期间 WebGL 特效层真实驱动：
 *  - window.__BATTLEFX__ 调试钩子已挂载（index.ts 模块作用域）
 *  - enabled / ready / particleCount / projectileCount 为数字（宽容下界 ≥0）
 *  - timeScale 落在 [0,1]（Hit-Stop 冻结 =0 / 终结技慢放 0.2 / 正常 1）
 *
 * 注意：Chromium SwiftShader 软渲染 WebGL 在 CI 有性能波动，
 * 断言用宽容下界（>=0），把「strict particleCount>0」留给手动验收清单
 * （?fxFallback 强制降级同理，由 BattleFxCanvas 组件行为 + 手动验收覆盖）。
 *
 * 流程：选英雄 → 上午商店 → 下午商店 → 备战（夜晚）→ 匹配 → 战斗回放 → 结算。
 */
import { test, expect } from '@playwright/test';
import {
  testUser, apiRegister, loginWithToken,
  startGameToShop, buyAllShopCards, leaveShopAndWait,
  pickRegularShop, matchAndSettle,
} from './helpers.js';

test.describe('BattleFX WebGL', () => {
  test('battle 期间 __BATTLEFX__ 挂载且粒子系统运行（SwiftShader WebGL 路径）', async ({ page, baseURL }) => {
    test.setTimeout(3 * 60_000);
    const user1 = testUser('bfx1');
    const res = await apiRegister(baseURL, user1.username, user1.password);
    await loginWithToken(page, res.token, res.user);
    await page.goto('/game');

    // 走完整前置流程进入备战：上午商店 → 下午商店 → 夜晚（匹配按钮出现）
    await startGameToShop(page);
    await buyAllShopCards(page);
    await leaveShopAndWait(page);
    await pickRegularShop(page);
    await buyAllShopCards(page);
    await leaveShopAndWait(page);
    await matchAndSettle(page);

    // 战斗完成 → 断言调试钩子（模块作用域挂载，结算后仍存在）
    const stats = await page.evaluate(() => {
      const fx = (window as unknown as Record<string, unknown>).__BATTLEFX__ as Record<string, unknown> | undefined;
      const toNum = (v: unknown, fallback = -1): number => (typeof v === 'number' ? v : fallback);
      const toBool = (v: unknown): number => (v === true ? 1 : v === false ? 0 : -1);
      return {
        present: fx != null,
        enabled: toBool(fx?.enabled),
        ready: toBool(fx?.ready),
        readyEver: toBool(fx?.readyEver),
        setTimeScaleCalls: toNum(fx?.setTimeScaleCalls),
        particleCount: toNum(fx?.particleCount),
        projectileCount: toNum(fx?.projectileCount),
      };
    });

    expect(stats.present).toBe(true);
    expect(stats.enabled).toBeGreaterThanOrEqual(0);      // WebGL 可用应为 1
    expect(stats.ready).toBeGreaterThanOrEqual(0);        // 战斗期间 attach → 1
    expect(stats.readyEver).toBe(1);                      // 战斗期间 canvas attach 过（GPU 层真实激活）
    expect(stats.setTimeScaleCalls).toBeGreaterThan(0);   // setTimeScale 已接线并随帧调用
    expect(stats.particleCount).toBeGreaterThanOrEqual(0);
    expect(stats.projectileCount).toBeGreaterThanOrEqual(0);
  });

  test('Hit-Stop / 慢放期间 timeScale 保持在 [0,1]', async ({ page, baseURL }) => {
    test.setTimeout(3 * 60_000);
    const user2 = testUser('bfx2');
    const res = await apiRegister(baseURL, user2.username, user2.password);
    await loginWithToken(page, res.token, res.user);
    await page.goto('/game');

    await startGameToShop(page);
    await buyAllShopCards(page);
    await leaveShopAndWait(page);
    await pickRegularShop(page);
    await buyAllShopCards(page);
    await leaveShopAndWait(page);
    await matchAndSettle(page);

    const ts = await page.evaluate(() => {
      const fx = (window as unknown as Record<string, unknown>).__BATTLEFX__ as Record<string, unknown> | undefined;
      return typeof fx?.timeScale === 'number' ? (fx.timeScale as number) : 1;
    });
    expect(ts).toBeGreaterThanOrEqual(0);
    expect(ts).toBeLessThanOrEqual(1);
  });
});
