/**
 * AutoChess — 云端 E2E 测试配置
 *
 * 在阿里云服务器上针对「生产构建 + 隔离测试库」跑完整 E2E 套件，
 * 不污染线上生产数据库（独立 data/e2e.db）。
 *
 * 前置：启动隔离测试实例（在 /var/www/autochess 下）：
 *   后端：PORT=3101 DB_PATH=data/e2e.db NODE_ENV=production JWT_SECRET=testsecret \
 *          node dist/server/server/index.js
 *   前端：node e2e/test-server.cjs dist/client 3101 3100
 *
 * 运行：npx playwright test --config playwright.cloud.config.ts
 */
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1, // 游戏有 Zustand 全局状态，串行执行
  reporter: [
    ['html', { outputFolder: 'dist/e2e-cloud-report' }],
    ['list'],
  ],
  use: {
    baseURL: 'http://localhost:3100',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },

  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1920, height: 1080 },
      },
    },
  ],

  /* 云端测试实例手动启动，无需 webServer 自动拉起 */
});
