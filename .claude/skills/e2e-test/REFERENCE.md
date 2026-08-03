# AutoChess E2E · 参考手册

## 测试清单（13 个）

| 文件 | 用例 | 耗时 |
|------|------|------|
| `e2e/auth.spec.ts` | 注册流程 ×4（正常/密码不一致/空用户名/密码过短） | ~1-8s |
| | 登录流程 ×2（立即登录/错误密码） | ~2s |
| | 路由保护 ×3（未登录重定向/已登录访问login/根跳转） | ~1s |
| `e2e/game-flow.spec.ts` | **完整 10 天流程**（商店→匹配→战斗→结算） | **~4-6m** |
| | 刷新商店消耗金币 | ~8s |
| | 卡牌点击选中与交换 | ~8s |
| | 点击保存按钮→显示通知 | ~7s |

## 隔离机制（重要）

- **`data/e2e.db`**：`playwright.config.ts` 给 server webServer 设 `env: { DB_PATH: 'data/e2e.db' }`，与 dev 库 `data/auto-chess.db` 隔离。
- **`e2e/global-setup.ts`**：每次运行播种真人风格 Bot（`npx tsx scripts/seed-real-bots.ts`）+ 清空非 `real-%` 的快照/ELO/存档。
- **为什么需要**：ELO 只在整局结束结算（`completeGame`，胜 +50~80），上一轮测试的胜者快照会落进新玩家 `[0,200]` 匹配带被匹配到 → 连败出局（曾实测：匹配到上一局 10 连胜对手，Day1-6 全败）。独立库解决。
- **坑**：`reuseExistingServer: true` —— 本地 dev server 若在 3001 运行，Playwright 复用 dev 库，隔离失效。

## 10 天流程用例设计

- 每天：上午店全买 → 部署仓库 → 离开 → 下午店全买 → 部署仓库 → 离开 → 备战 → 匹配 → 战斗 → 结算/出局。
- **不强制胜利**：胜/负/出局（`phase === 'gameover'`）都是合法流程终点，测试只验证闭环不中断（`expect(battles) >= 1` 兜底）。
- 玩家对最弱 Bot（病梅，ELO 150）胜率随商店 RNG 波动：曾 10/10 连胜，也曾 4/8 后出局。这是真实战斗固有，不是回归。
- 匹配按钮 `match-breathe 2.5s infinite` 脉动 → Playwright 稳定性检测永不通过，必须 `click({ force: true })`。

## 关键 helper（`e2e/helpers.ts`）

| 函数 | 作用 |
|------|------|
| `startGameToShop` | 选英雄 → 选普通店 → 进 shop 阶段（新游戏前置流程） |
| `pickRegularShop` | 优先普通店（跳过 萃取/融合/换色/换点 服务店） |
| `buyAllShopCards` | 买光 3 件商品（空槽/买不起自动跳过） |
| `deployWarehouse` | 仓库牌补上棋盘（移不动 no-op） |
| `leaveShopAndWait` | 点离开 → 等 overlay detached |
| `matchAndSettle` | 匹配 → 等 结算**或** gameover（出局无结算面板，不能只等 settle） |
| `waitForDay` | 等 currentDay 到目标天 |

## 排障路径

1. 看 Playwright 摘要（通过/失败/耗时）。
2. 失败用例 → `test-results/<用例>/error-context.md`（页面快照 + 报错）。
3. 必要时 `data/logs/*.jsonl` → `battle:matchFound` / `battle:result` 看对手序列。
4. 分类（见 SKILL.md Step 3）后决定是 修 bug / 改测试 / 停 server 重跑。

## 快捷命令

```bash
npm run test:e2e              # 全量（含 globalSetup 播种）
npx playwright test e2e/auth.spec.ts
npx playwright test e2e/game-flow.spec.ts -g "完整 10 天"
npx playwright test --debug   # 调试模式
```

## 相关文件

```
playwright.config.ts   # webServer + globalSetup + DB_PATH 隔离
e2e/global-setup.ts    # 播种 + 清残留
e2e/helpers.ts         # 全部辅助函数
e2e/auth.spec.ts       # 9 用例
e2e/game-flow.spec.ts  # 4 用例（含 10 天流程）
```
