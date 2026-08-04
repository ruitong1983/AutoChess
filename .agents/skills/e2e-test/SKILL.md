---
name: e2e-test
description: 运行并分析 AutoChess 的 Playwright E2E 测试（13 用例，含 10 天真实战斗流程），分阶段执行预检→运行→分析→汇报，分类失败（合法出局/隔离失效/流程回归/适配滞后）并输出结构化结果。Use when 用户说「e2e测试」「端到端测试」「跑E2E」「playwright测试」「E2E失败」「测试挂了」「跑一遍测试」「验证测试」「测试结果」等。
---

# AutoChess E2E 测试 · Skill

> 🎯 一条命令跑完整套 E2E（13 用例，5-7 分钟），中间按阶段推进，结束时结构化汇报。

## 触发条件

用户说以下关键词时**必须**触发：
- "e2e测试" / "端到端测试" / "跑E2E" / "playwright测试"
- "测试失败" / "测试挂了" / "E2E挂了" / "测试没过"
- "跑一遍测试" / "验证测试" / "测试结果"

## 核心流程

```
用户触发
    │
    ├─ 1️⃣ 预检：端口 3000/3001 + e2e.db 隔离环境
    ├─ 2️⃣ 运行：全量 / 指定文件 / 指定用例（后台跑）
    ├─ 3️⃣ 分析：读结果 → 失败分类
    └─ 4️⃣ 汇报：结构化表格 + 修复建议
```

**关键原则：** 用 Bash `run_in_background: true` 跑套件（含 ~5 分钟的 10 天流程用例），不阻塞会话。

---

## Step 1 — 预检

1. 检查 3001 是否被 dev server 占用：
   ```bash
   netstat -ano | grep -E ":3001 +.*LISTENING"
   ```
   - **在跑** → ⚠️ 警告：Playwright `reuseExistingServer` 会复用 dev 库，绕过 `data/e2e.db` 隔离 → 10 天流程可能因匹配池污染连败。建议停 dev server 后重跑，或接受并注明。
   - **没跑** → ✅ 隔离生效，测试用独立的 `data/e2e.db`。
2. `data/e2e.db` 无需手动准备 —— `e2e/global-setup.ts` 每次自动播种 Bot + 清空测试残留。

---

## Step 2 — 运行

选择范围（默认全量）：

| 需求 | 命令 |
|------|------|
| 全量（13 用例） | `npm run test:e2e` |
| 单个文件 | `npx playwright test e2e/game-flow.spec.ts` |
| 单个用例 | `npx playwright test e2e/game-flow.spec.ts -g "完整 10 天"` |

- 用 `run_in_background: true`。若命令带 `2>&1 | tail -N` 会**缓冲输出**，完成时一次性读取结果文件；想实时看进度就别加管道。
- 失败会留 `test-results/`（截图 + `error-context.md`），客户端操作日志在 `data/logs/*.jsonl`。

---

## Step 3 — 分析

读 Playwright 摘要；对每个失败读 `test-results/<用例>/error-context.md` 分类：

| 分类 | 特征 | 处理 |
|------|------|------|
| 🟢 合法出局 | 「完整 10 天流程」用例 `phase === 'gameover'` | 非回归，真实战斗 RNG 的正常结局 |
| 🟡 隔离失效 | 本地 dev server 在 3001 运行 | 停 server 重跑 |
| 🔴 流程回归 | helper 等待超时（阶段切换/按钮/结算断链） | 真 bug，按错误信息定位 |
| 🔵 适配滞后 | 游戏功能改动后测试选择器/流程没跟上 | 更新测试 |

必要时读 `data/logs/*.jsonl` 的 `battle:matchFound` / `battle:result` 序列，判断是否匹配到了异常对手（跨库污染）。

---

## Step 4 — 汇报

固定输出格式：

```
## ✅/❌ E2E 测试结果

| # | 用例 | 结果 | 耗时 | 分类 |
|---|------|------|------|------|
| 1 | 注册流程·正常注册 | ✓ | 7.8s | — |
| … | | | | |

**汇总：** N 通过 / M 失败 · 总耗时 Xm
**失败说明：** （逐条：分类 + 根因 + 修复方向）
```

---

## 已知注意事项

1. 10 天流程用例 ~4-6 分钟（战斗回放 1s=1s，上限 60s/场，见 [REFERENCE.md](REFERENCE.md)）。
2. 匹配按钮有 `match-breathe` 无限脉动动画 → 必须 `force` 点击（已在 helper 处理，勿改回普通 click）。
3. 隔离只在「无 dev server 在跑」时生效；CI 环境天然隔离。
4. `__debug_game_state` 只在 DEV 挂载；store 无 `battle`/`result` 阶段。
