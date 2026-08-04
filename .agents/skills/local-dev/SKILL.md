---
name: local-dev
description: 本地调试 — 一键启动前后端服务（自动后台运行），打开浏览器查看最新状态。用户说 "本地调试" / "本地测试" / "启动服务" / "开始调试" / "本次测试" 时触发。
---

# 本地调试 · Skill

> 🎯 一键启动 AutoChess 本地开发环境。**全部在 Claude Code 后台运行，用户无需开第二个终端。**

## 触发条件

用户说以下关键词时**必须**触发此 skill：
- "本地调试" / "本地测试" / "调试"
- "启动服务" / "开始调试" / "run dev"
- "本地测试" / "本地跑起来"
- "检查服务" / "重启服务"
- 任何涉及在本地查看运行状态的请求

## 核心流程

```
用户触发
    │
    ├─ 1️⃣ 检查后端 (port 3001)
    │   ├─ 已在运行？→ ✅ 跳过
    │   └─ 未运行 → run_in_background 启动
    │
    ├─ 2️⃣ 检查前端 (port 3000)
    │   ├─ 已在运行？→ ✅ 跳过
    │   └─ 未运行 → run_in_background 启动
    │
    ├─ 3️⃣ 等待就绪（后端 6s / 前端 10s）
    │
    └─ 4️⃣ 打开浏览器 → 报告状态
```

**关键原则：** 使用 Bash `run_in_background: true` 启动服务，用户**不需要**手动管理终端窗口。

---

## Step 1 — 检查后端 (port 3001)

```bash
netstat -ano | grep -E ":3001 +.*LISTENING"
```

### 后端判定

| 状态 | 操作 |
|------|------|
| 端口 3001 在监听，且能 curl 通 `http://localhost:3001/api/health` | ✅ 正常，跳过 |
| 端口 3001 在监听但进程异常 | ❌ 杀掉重启：`taskkill //F //PID <pid>` → 重新启动 |
| 端口 3001 不在监听 | ❌ 直接启动 |

### 启动后端

```bash
cd "E:/01 Code/AutoChess"
npm run dev:server
```
✅ 使用 `run_in_background: true` 启动，等待 6 秒后验证输出是否包含 `自走棋扑克服务端运行在`。

---

## Step 2 — 检查前端

```bash
netstat -ano | grep -E ":3000 +.*LISTENING"
```

### 前端判定

| 状态 | 操作 |
|------|------|
| 能 curl 通 `http://localhost:3000`，返回 200 | ✅ 正常 |
| 有 Vite 进程但编译失败（日志包含 `ERROR`） | ❌ 杀掉重启 |
| 无前端进程 | ❌ 启动 |
| 端口变了（非 3000） | 🔍 扫描新端口确认 |

### 启动前端

```bash
cd "E:/01 Code/AutoChess"
npm run dev
```
✅ 使用 `run_in_background: true` 启动，等待约 10 秒后验证编译结果。

---

## Step 3 — 打开浏览器

```bash
start http://localhost:3000
```

---

## 完整执行逻辑

当用户触发此 skill 时，按以下步骤自动执行：

1. `netstat` 查 3001 端口 → 后端状态
2. `netstat` 查 3000 端口 → 前端状态
3. **如果需要启动后端** → 用 `run_in_background: true` 启动 `npm run dev:server`，等待 6 秒验证
4. **如果需要启动前端** → 用 `run_in_background: true` 启动 `npm run dev`，等待 10 秒验证
5. 确认前后端都正常 → `start http://localhost:3000`
6. 向用户报告最终状态（✓/✗ + 端口号）

---

## 已知注意事项

1. **`http_proxy` 环境变量**：Windows 上配置了代理环境变量，curl 时必须用 `--noproxy '*'` 绕过。
2. **端口占用**：如果 3000/3001 被占，检查是哪个进程占用，杀掉或换端口。
3. **`taskkill` 语法**：Windows Git Bash 下使用 `//F //PID` 风格（双斜杠）。
4. **Vite 启动快**：首次启动约 3-5 秒，比 webpack 快得多。
5. **两个服务都在后台**：用户不需要开第二个终端。
