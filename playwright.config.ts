/**
 * ♟️ AutoChess — Playwright E2E 测试配置
 *
 * 前后端并行启动，测试面向登录 + 游戏全流程。
 */
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1, // 游戏有 Zustand 全局状态，串行执行
  reporter: [
    ['html', { outputFolder: 'dist/e2e-report' }],
    ['list'],
  ],
  use: {
    baseURL: 'http://localhost:3000',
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

  /* 前后端服务并行启动 */
  webServer: [
    {
      command: 'npm run dev',
      url: 'http://localhost:3000',
      reuseExistingServer: !process.env.CI,
      timeout: 30000,
    },
    {
      command: 'npm run dev:server',
      url: 'http://localhost:3001/api/health',
      reuseExistingServer: !process.env.CI,
      timeout: 30000,
      // 独立测试库：隔离 E2E 数据，避免上一轮胜者快照污染本轮匹配池
      env: { ...process.env, DB_PATH: 'data/e2e.db' },
    },
  ],
});
