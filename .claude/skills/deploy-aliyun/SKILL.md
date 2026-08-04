---
name: deploy-aliyun
description: 自动部署到阿里云 — 本地代码 push → 服务器 pull → 构建 → 重启。用户说 "部署阿里云" / "上线" / "发布" 时触发。支持增量更新和全量清空重部署三种模式。
---

# 部署阿里云 · Skill

## 概述

一键将 AutoChess（自走棋扑克）部署到阿里云服务器 `120.26.77.29`。

**核心原则：每次部署以 `dev` 分支最新版本为准。** 服务器上始终拉取 `origin/dev` HEAD 构建部署，不依赖本地状态或指定 commit。

**前置条件：**
- `deploy/server.env` 中配置了服务器信息（已配好）
- 本地已配置 SSH 免密登录（已配好：`admin@120.26.77.29`）
- GitHub SSH Key 已在服务器上配置（需能访问 `ruitong1983/AutoChess.git`）

**域名说明：** 本项目的线上域名 **`pokercat.cn`**。该域名原先托管 PokerCat 消消乐，现已切换为本自走棋游戏。消消乐代码与数据仍保留在服务器 `/var/www/pokercat/`（未删除，可回滚），但 nginx 已把 pokercat.cn 指向本项目的 `dist/client/`。

**🎯 部署后自动 E2E：** 每次部署（模式 A/B/C）完成后，**自动**在服务器上跑一遍云端 E2E 套件（15 个测试，约 8-10 分钟，隔离 `data/e2e.db` 不污染生产库），见 **Step 6**。E2E 全绿才算部署完成；失败则询问用户是否回滚。

**LLM 配置 / 服务端环境变量：** AutoChess 服务端**不读取 .env 文件**，直接读 `process.env`。生产环境变量（`JWT_SECRET`、`CORS_ORIGIN` 等）放在 systemd 的 `EnvironmentFile=/var/www/autochess/.env.production` 中，服务启动时自动加载。模板 → `deploy/.env.production.example`。修改后 `systemctl restart autochess` 即可生效。

## 触发条件

以下情况**必须**触发此 skill：
- 用户说 "部署阿里云"
- 用户说 "上线" / "发布" / "部署" / "deploy"
- 用户说 "更新线上" / "更新服务器" / "发版"
- 用户说 "推送到服务器"
- 用户说 "清空重部署" / "重新部署"

---

## 部署模式

### 模式 A：增量更新（默认）

适用：日常功能迭代，服务器已有完整环境。

```
本地 git push → 预检 → SSH git pull → npm install → build:server → build → restart autochess → 验证 → E2E 测试
```

### 模式 B：全量清空重部署

适用：用户说 "清空" / "重新部署" / "全部重来"；或服务器环境异常需要重置。

```
停服 → rm -rf 全部代码 → git clone → checkout dev → npm install →
创建 data/ 和 .env.production → build:server → build →
确认 nginx/systemd 配置 → 启动 → 验证 → E2E 测试
```

> ⚠️ 模式 B 会**删除数据库**（`/var/www/autochess/data/`），执行前必须确认用户意图。

### 模式 C：前端增量部署（最快）

适用：**仅修改了前端代码**（UI 调整、文案、页面结构等），后端无变化。

```
本地 npm run build（vite → dist/client）→ tar+scp → 服务器解压 → 验证 → E2E 测试（可选）
```

**优势：**
- 本地构建更快（利用本地机器）
- 跳过服务器端 vite 编译
- **不需要重启 `autochess.service`**，零宕机

> 模式 C 仅改前端，后端未动。E2E 仍按 Step 6 自动执行；若用户追求极致速度，可明确说 "跳过 E2E" 省去约 8 分钟。

---

## 部署流程

### Step 0：确认模式

- 用户说 "清空" / "重新部署" → 模式 B，确认是否保留数据库
- **仅改前端代码**（UI/文案/页面等）→ 模式 C，最快路径
- 其他情况 → 模式 A

### Step 1：读取配置

从 `deploy/server.env` 读取：`SERVER_HOST`、`SERVER_USER`、`SERVER_PATH`、`DOMAIN`。

```bash
cat deploy/server.env
# SERVER_HOST=120.26.77.29
# SERVER_USER=admin
# SERVER_PATH=/var/www/autochess
# DOMAIN=pokercat.cn
```

### Step 2：确保 dev 远端最新

部署以 `origin/dev` 为准，因此本地未提交的修改必须先推送到 dev：

```bash
# 检查本地状态
git status

# 如有未提交修改，先 add + commit
git add -A
git commit -m "chore: deploy $(date +%Y%m%d-%H%M)"

# 推送到 GitHub
git push origin dev
```

如果本地无修改且已与远端同步，跳过此步。目标：**`origin/dev` HEAD 即为要部署的版本**。

### Step 2.5：基础设施预检

> ⚠️ **部署前先做基础设施预检**：检查服务器基本通路、端口占用和 nginx 配置完整性，避免部署后发现 IP 访问不通等问题。

```bash
# 1. SSH 连通性
ssh admin@120.26.77.29 "echo 'SSH OK'"

# 2. 服务端健康检查（若当前正在跑）
curl -s -o /dev/null -w 'health: %{http_code}\n' http://120.26.77.29/api/health
# → 200（{"status":"ok","service":"auto-chess-server"}）

# 3. 端口 3001 占用检查（确认没有其它服务占用）
ssh admin@120.26.77.29 "sudo lsof -i :3001 || echo 'port 3001 free'"

# 4. systemd 服务状态（旧消消乐服务是否还在跑）
ssh admin@120.26.77.29 "sudo systemctl list-units --type=service --all | grep -E 'pokercat|autochess'"

# 5. nginx 站点配置完整性
ssh admin@120.26.77.29 "
  echo '=== pokercat (域名站点) ==='
  grep -E 'server_name|root' /etc/nginx/sites-enabled/pokercat | head -5
  echo '=== pokercat-default (IP直连) ==='
  grep -E 'default_server|root' /etc/nginx/sites-enabled/pokercat-default | head -5
  echo '=== nginx 语法检查 ==='
  sudo nginx -t 2>&1 | head -3
"

# 6. 域名 HTTPS
curl -sk -o /dev/null -w 'HTTPS: %{http_code}\n' https://pokercat.cn/
# → 200
```

**预检全部通过后再继续部署。** 任何一项失败 → 先修基础设施再部署。

**🔴 首次切换提醒（pokercat.cn 从消消乐切到自走棋）：** 如果服务器上 `pokercat.service` 仍在运行（占用 3001 端口），且 `/etc/nginx/sites-enabled/pokercat` 的 `root` 仍指向 `/var/www/pokercat`，则本次部署为**首次切换**，必须执行：
1. 停用旧后端：`sudo systemctl stop pokercat && sudo systemctl disable pokercat`
2. 安装本项目的 systemd 与 nginx 配置（见 Step 3/Step 4）
3. 消消乐文件与 DB **保留**在 `/var/www/pokercat/` 不动，可随时回滚

### Step 3：服务器操作

#### 模式 A — 增量更新

```bash
ssh admin@120.26.77.29
cd /var/www/autochess
git fetch origin dev
git reset --hard origin/dev            # 强制对齐 origin/dev，避免本地脏状态
npm install                              # 仅在依赖变更时需要
npm run build:server                     # tsc → dist/server/server/index.js
npm run build                            # tsc + vite → dist/client/（index.html + assets/，content hash）

# 生产必需环境变量确认（缺失则服务拒绝启动）
grep -q JWT_SECRET /var/www/autochess/.env.production || echo "❌ 缺 JWT_SECRET，先创建 .env.production"

sudo systemctl restart autochess
```

#### 模式 B — 全量清空重部署

```bash
# 1. 停服 + 清空（会删除 /var/www/autochess/data/ 数据库！）
ssh admin@120.26.77.29
sudo systemctl stop autochess
sudo rm -rf /var/www/autochess/*

# 2. 重新 clone
sudo mkdir -p /var/www/autochess && sudo chown admin:admin /var/www/autochess
cd /var/www/autochess
git clone git@github.com:ruitong1983/AutoChess.git .
git checkout dev

# 3. 安装依赖
npm install

# 4. 创建必要目录和配置
mkdir -p data logs
# 从模板创建生产环境变量文件，填入真实 JWT_SECRET（强随机）
cp deploy/.env.production.example .env.production
chmod 600 .env.production
vim .env.production

# 5. 构建
npm run build:server
npm run build

# 6. 确认 nginx 配置（见 Step 4）
# 7. 确认 systemd 配置（见 Step 4）
# 8. 启动
sudo systemctl enable --now autochess
```

> **JWT_SECRET 生成：** `openssl rand -base64 48`（或 `node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"`）。缺失时 auth.ts 在生产环境会 `process.exit(1)` 拒绝启动。

#### 模式 C — 前端增量部署

```bash
# Step 1: 本地构建前端（vite → dist/client/）
npm run build

# Step 2: 打包 dist/client → scp 到服务器 → 解压（先清空旧内容再解压，防止残留）
cd dist/client
ssh admin@120.26.77.29 "rm -rf /var/www/autochess/dist/client/*"
tar czf /tmp/autochess-client.tar.gz .
scp /tmp/autochess-client.tar.gz admin@120.26.77.29:/tmp/
ssh admin@120.26.77.29 "cd /var/www/autochess/dist/client && tar xzf /tmp/autochess-client.tar.gz && rm /tmp/autochess-client.tar.gz"
rm /tmp/autochess-client.tar.gz

# Step 3: 验证（不需要 restart）
curl -s -o /dev/null -w '%{http_code}' https://pokercat.cn/   # 200
curl -s -o /dev/null -w '%{http_code}' https://pokercat.cn/assets/nonexistent.js  # 404（防 HTML 冒充 JS）
```

### Step 4：确认 nginx 和 systemd 配置

#### nginx（两个 server block 都是必需的）

**Nginx 配置关键点：** SPA 路由前必须添加静态文件 404 保护，防止缺失 JS/CSS 文件被 index.html 冒充（浏览器解析 HTML 为 JS 报 SyntaxError → 白屏）。

**`/etc/nginx/sites-enabled/pokercat`** — 域名访问（pokercat.cn）：

```nginx
# HTTP 80（Certbot 管理，仅做 HTTPS 重定向）
server {
    listen 80;
    server_name pokercat.cn www.pokercat.cn;
    return 301 https://$host$request_uri;
}

# HTTPS 443
server {
    listen 443 ssl;
    server_name pokercat.cn www.pokercat.cn;

    ssl_certificate /etc/letsencrypt/live/pokercat.cn/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/pokercat.cn/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    root /var/www/autochess/dist/client;

    # 后端 API（含 /api/health）— AutoChess 无 WebSocket，无需 /ws 代理
    location /api/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }

    # 调试日志页面（可选 auth_basic 保护）
    location /debug/ {
        # auth_basic "AutoChess Debug";
        # auth_basic_user_file /etc/nginx/.htpasswd;
        proxy_pass http://127.0.0.1:3001;
    }

    # ⚠️ 以下顺序不可调换：静态文件 404 保护必须在 SPA 路由之前

    # 静态资源（带 content hash，改变即换名，可放心长缓存 1 年）
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff2|ttf|eot|mp3|wav|webp)$ {
        expires 1y;
        add_header Cache-Control "public, immutable, max-age=31536000";
        try_files $uri =404;
    }

    # 前端 SPA 路由（最后兜底）— HTML 不缓存，确保每次请求最新 JS/CSS 引用
    location / {
        try_files $uri /index.html;
        add_header Cache-Control "no-cache, no-store, must-revalidate";
        add_header Pragma "no-cache";
        expires -1;
    }
}
```

**`/etc/nginx/sites-enabled/pokercat-default`** — IP 直连访问（同 root + /api/ 代理 + 404 保护）：

```nginx
server {
    listen 80 default_server;
    server_name _;

    root /var/www/autochess/dist/client;

    location /api/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_set_header Host $host;
    }

    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff2|ttf|eot|mp3|wav|webp)$ {
        expires 1y;
        add_header Cache-Control "public, immutable, max-age=31536000";
        try_files $uri =404;
    }

    location / {
        try_files $uri /index.html;
        add_header Cache-Control "no-cache, no-store, must-revalidate";
        add_header Pragma "no-cache";
        expires -1;
    }
}
```

> 完整模板在仓库 `deploy/autochess-nginx.conf` 和 `deploy/autochess-nginx-default.conf`，可直接 scp 使用。

> **⚠️ 修改 nginx 配置的安全操作：**
> 1. **不要用 heredoc 直接写入**（`$host`、`$uri`、`$remote_addr` 等变量会被 bash 展开成空字符串，破坏配置文件）
> 2. ✅ **正确做法：** 本地写 `deploy/autochess-nginx.conf` → `scp` 到服务器 `/tmp/` → `sudo cp /tmp/autochess-nginx.conf /etc/nginx/sites-enabled/pokercat`
> 3. 必须执行：`sudo nginx -t && sudo systemctl reload nginx`

#### systemd

`/etc/systemd/system/autochess.service`（模板在 `deploy/autochess.service`）：

```ini
[Unit]
Description=AutoChess Game Server
After=network.target

[Service]
Type=simple
User=admin
WorkingDirectory=/var/www/autochess
Environment=NODE_ENV=production
EnvironmentFile=/var/www/autochess/.env.production
ExecStart=/usr/bin/node dist/server/server/index.js
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

`.env.production` 内容（`chmod 600`，不入库）：

```bash
# /var/www/autochess/.env.production
JWT_SECRET=<openssl rand -base64 48 生成的强随机密钥>
CORS_ORIGIN=https://pokercat.cn
# PORT 缺省 3001，无需设置
# DB_PATH 缺省 data/auto-chess.db（相对 WorkingDirectory），无需设置
```

### Step 5：验证（增强版）

```bash
# 1. 服务状态
sudo systemctl status autochess --no-pager | head -8   # → active (running)

# 2. 健康检查（IP + 域名）
curl -s http://120.26.77.29/api/health                # → {"status":"ok","service":"auto-chess-server",...}
curl -sk https://pokercat.cn/api/health                # → 同上

# 3. 前端访问（IP + 域名）
curl -s -o /dev/null -w '%{http_code}\n' http://120.26.77.29/    # → 200
curl -sk -o /dev/null -w '%{http_code}\n' https://pokercat.cn/   # → 200

# 4. 缺失静态资源 404 保护（🔴 重要！防止 nginx 用 HTML 冒充 JS 导致白屏）
curl -s -o /dev/null -w '%{http_code}\n' https://pokercat.cn/assets/nonexistent.js   # → 404
curl -s -o /dev/null -w '%{http_code}\n' http://120.26.77.29/assets/nonexistent.js   # → 404

# 5. 前端 HTML 带 content hash 的 JS（正常打开不白屏）
curl -sk https://pokercat.cn/ | grep -o 'src="[^"]*\.js"' | head -5   # → 应看到 main-xxxx.js 等带 hash 文件

# 6. API 链路：注册 → 登录 → 商店 → 排行榜
curl -sk -X POST https://pokercat.cn/api/auth/register -H 'Content-Type: application/json' \
  -d '{"username":"deploy_test_'$(date +%s)'","password":"test123456"}'
# 取返回的 token 调 shop / leaderboard
curl -sk https://pokercat.cn/api/rank/leaderboard | head -c 200

# 7. nginx error.log 无新错误
sudo tail -5 /var/log/nginx/error.log
```

**验证通过标准：**
- [ ] 健康检查 HTTP + HTTPS 均返回 `{"status":"ok","service":"auto-chess-server"}`
- [ ] 前端 IP 直连 HTTP 200 + 域名 HTTPS 200
- [ ] **缺失静态资源返回 404**（不返回 200 HTML）
- [ ] systemd `autochess` 状态 `active (running)`
- [ ] nginx -t 语法检查通过
- [ ] 注册 / 登录 / 商店 / 排行榜 API 链路正常
- [ ] nginx error.log 无新错误

### Step 6：云端 E2E 测试（部署后自动执行）

**Step 5 验证通过后，必须自动在服务器上跑一遍云端 E2E 套件**（针对生产构建 + 隔离 `data/e2e.db`），确认部署未破坏游戏核心流程。约 8-10 分钟。

**跳过条件：** 仅当用户明确说 "跳过 E2E" / "快速部署" 时跳过（不推荐，日常部署应保留）。

```bash
# 在服务器上执行
cd /var/www/autochess

# 1. 构建 E2E 测试客户端（VITE_E2E=true 暴露调试钩子，其余与生产一致）
VITE_E2E=true npx vite build --outDir dist/client-e2e

# 2. 启动隔离后端（e2e.db，端口 3101）— SSH 后台启动必须 < /dev/null 脱离，否则连接挂住
setsid nohup env PORT=3101 DB_PATH=data/e2e.db NODE_ENV=production JWT_SECRET=testsecret \
  node dist/server/server/index.js > logs/e2e-backend.log 2>&1 < /dev/null &

# 3. 启动前端（静态 + /api 代理到 3101，端口 3100）
setsid nohup node e2e/test-server.cjs dist/client-e2e 3101 3100 > logs/e2e-frontend.log 2>&1 < /dev/null &

# 4. 跑完整套件（15 个测试，串行，约 8 分钟）
npx playwright test --config playwright.cloud.config.ts

# 5. 清理（按端口精确停，勿 pgrep 全名匹配 —— 会误杀 3001 线上 autochess）
sudo lsof -i :3101 -t | xargs -r kill     # 停测试后端（3101）
sudo lsof -i :3100 -t | xargs -r kill     # 停测试前端（3100）
rm -f data/e2e.db data/e2e.db-shm data/e2e.db-wal logs/e2e-*.log
rm -rf test-results dist/e2e-cloud-report
```

**通过标准：** **15/15 全绿**（auth 9 + battle-fx 2 + game-flow 4，含完整 10 天流程）。

**E2E 失败处理：**
- ✅ **全绿** → 部署完成，告知用户
- ❌ **失败** → 说明失败项与原因，**主动询问用户**是否回滚或排查（不建议静默回滚）。多数失败是测试 flaky 或环境问题，先看失败快照 `test-results/`、`logs/e2e-backend.log`、`logs/e2e-frontend.log` 再判断；确为代码回归则按「回滚」章节处理

> 🔴 **背景：** `__debug_game_state` 钩子由 `DEV || VITE_E2E` 门控（`src/pages/Game.tsx`），普通生产构建会 tree-shake 掉 → E2E 必须用 `VITE_E2E=true` 构建的客户端。详见下文「云端 E2E 测试」章节。

---

## 已知问题 & 规避

| 问题 | 原因 | 规避 |
|------|------|------|
| **缺失 JS/CSS 被 index.html 冒充导致白屏** 🔴 | nginx `try_files $uri /index.html` 对所有 URI 生效。构建后文件 hash 变化，浏览器缓存旧引用 → nginx 找不到文件 → 返回 index.html → 解析 HTML 为 JS → SyntaxError | ① nginx 增加 `location ~* \.(js\|css\|...)\$ { try_files \$uri =404; }` ② 验证缺失静态资源返回 404 |
| **部署后浏览器看不到改动** 🔴 | `location /` 未设 no-cache 头，index.html 被缓存，引用旧 JS | `location /` 加 `Cache-Control: no-cache, no-store, must-revalidate` |
| **服务启动失败：ERR_MODULE_NOT_FOUND** | Node ESM 下 import 相对路径缺 `.js` 扩展名 | 代码用 `from './foo.js'` 写法（本项目已遵循）；构建后 `npm run build:server` 可提前暴露 |
| **服务启动即退出：JWT_SECRET 未设置** 🔴 | `src/server/auth.ts` 在生产环境检测到 `JWT_SECRET` 为空会 `process.exit(1)` | 部署前确认 `/var/www/autochess/.env.production` 含 JWT_SECRET；重启前 `grep -q JWT_SECRET` 检查 |
| **端口 3001 被占用** 🔴 | 旧消消乐 `pokercat.service` 或其它进程占用 3001 | 预检 `sudo lsof -i :3001`；首次切换先 `systemctl stop pokercat && systemctl disable pokercat` |
| **IP 访问 404** | `pokercat-default` 配置 root 指向错误目录或被域名配置覆盖 | 预检确认 `default_server` + root 指向 `dist/client` |
| **better-sqlite3 原生模块** | 服务器上 `npm install` 时会自动编译，需 node-gyp 工具链 | 首次部署前确认服务器已有编译工具链（PokerCat 部署时已验证过） |
| **`rsync` 在 Windows 上不可用** | Windows 无内置 rsync | 用 `tar + scp` 替代（模式 C 已内置） |
| **登录显示网络超时 / 认证失败** | JWT_SECRET 变更后旧 token 失效；或服务未起来 | 重启后重新登录；先查 `/api/health` 确认服务在线 |

---

## 故障排查：部署后「页面白屏 / 点击无反应」

```bash
# Step 1: 确认 nginx 静态文件 404 保护生效
curl -s -o /dev/null -w '%{http_code}\n' https://pokercat.cn/assets/nonexistent.js
# → 应返回 404。若返回 200(HTML)，则 nginx 配置缺少静态文件保护

# Step 2: 确认 index.html 引用的 JS/CSS 全部存在
curl -sk https://pokercat.cn/ | grep -oE '(src|href)="[^"]*\.(js|css)"' | while read a; do
  f=$(echo "$a" | grep -oE '/[^"]*\.(js|css)')
  code=$(curl -sk -o /dev/null -w '%{http_code}' "https://pokercat.cn$f")
  echo "$f → $code"
done
# 所有资源应返回 200（JS/CSS），不应有 200(HTML)

# Step 3: 确认后端服务在线（API 白屏常因后端挂了）
curl -s https://pokercat.cn/api/health
sudo systemctl status autochess --no-pager | head -5

# Step 4: 验证 index.html 缓存头
curl -sk -I https://pokercat.cn/ | grep -i cache-control
# → 应输出 Cache-Control: no-cache, no-store, must-revalidate

# Step 5: 浏览器 Ctrl+F5 强刷一次（若之前缓存过旧页面）
```

---

## 回滚

> 消消乐旧服务 `pokercat.service` 和 `/var/www/pokercat/` 文件在首次切换时**保留未删**，可随时切回。

```bash
# 切回消消乐（恢复 pokercat.cn 为消消乐）
ssh admin@120.26.77.29
sudo systemctl stop autochess && sudo systemctl disable autochess
sudo systemctl enable --now pokercat        # 消消乐后端回到 3001

# 还原 nginx 配置（首次切换时已备份到 /tmp/pokercat-nginx.*.bak 和 /tmp/pokercat-default-nginx.*.bak）
sudo cp /tmp/pokercat-nginx.*.bak /etc/nginx/sites-enabled/pokercat
sudo cp /tmp/pokercat-default-nginx.*.bak /etc/nginx/sites-enabled/pokercat-default
sudo nginx -t && sudo systemctl reload nginx
```

```bash
# 自走棋版本回滚到上一个 commit
ssh admin@120.26.77.29
cd /var/www/autochess
git log --oneline -10
git checkout <上一版本commit>
npm run build:server && npm run build
sudo systemctl restart autochess
```

---

## 部署后确认清单

- [ ] 前端可正常打开（`http://120.26.77.29` / `https://pokercat.cn`）→ 自走棋界面
- [ ] `/api/health` 返回 `{"status":"ok","service":"auto-chess-server"}`
- [ ] **缺失静态资源返回 404**（`curl ~ /assets/nonexistent.js`）
- [ ] **index.html 引用带 content hash 的 JS**（`curl -sk https://pokercat.cn/ | grep -o 'src="[^"]*\.js"'`）
- [ ] systemd `autochess` 状态 `active (running)`
- [ ] 注册 / 登录 / 商店 / 排行榜 API 链路正常
- [ ] `.env.production` 含 JWT_SECRET（非空），权限 600
- [ ] 消消乐 `pokercat.service` 已停用（如为首次切换）
- [ ] **云端 E2E 15/15 通过**（或用户明确跳过）

---

## 云端 E2E 测试（参考实现 —— Step 6 的详细说明）

> 部署流程的 **Step 6** 会自动执行本节命令。本节为原理与手动复跑参考。

在服务器上针对**生产构建 + 隔离测试库**（`data/e2e.db`）跑完整 E2E 套件，**不污染线上生产库**。

**背景：** `__debug_game_state` 钩子（Playwright 读 phase 用）由 `import.meta.env.DEV || import.meta.env.VITE_E2E` 门控（见 `src/pages/Game.tsx`）。普通生产构建不暴露，因此 E2E 客户端需用 `VITE_E2E=true` 构建一份。

```bash
ssh admin@120.26.77.29
cd /var/www/autochess

# 1. 构建 E2E 测试客户端（VITE_E2E=true 暴露调试钩子，其余与生产一致）
VITE_E2E=true npx vite build --outDir dist/client-e2e

# 2. 启动隔离后端（e2e.db，端口 3101）
#    注意：nohup 后台启动需 < /dev/null 完全脱离，否则 SSH 会话挂住
setsid nohup env PORT=3101 DB_PATH=data/e2e.db NODE_ENV=production JWT_SECRET=testsecret \
  node dist/server/server/index.js > logs/e2e-backend.log 2>&1 < /dev/null &

# 3. 启动前端（静态 + /api 代理到 3101，端口 3100）
setsid nohup node e2e/test-server.cjs dist/client-e2e 3101 3100 > logs/e2e-frontend.log 2>&1 < /dev/null &

# 4. 跑完整套件（15 个测试，串行，约 8 分钟）
npx playwright test --config playwright.cloud.config.ts

# 5. 清理（按测试端口精确停，勿用 pgrep 全名匹配 —— 会误杀 3001 线上 autochess）
sudo lsof -i :3101 -t | xargs -r kill     # 停测试后端（3101）
sudo lsof -i :3100 -t | xargs -r kill     # 停测试前端（3100）
rm -f data/e2e.db data/e2e.db-shm data/e2e.db-wal logs/e2e-*.log
rm -rf test-results dist/e2e-cloud-report
```

**验证通过标准：** 15 个测试全绿（auth 9 + battle-fx 2 + game-flow 4，含完整 10 天流程）。
**已知坑：** ① 生产构建会 tree-shake 掉 `__debug_game_state`（`if (DEV)` 被剔除）→ 必须用 `VITE_E2E=true` 的 e2e 构建；② SSH 后台启动进程必须 `< /dev/null` 脱离，否则连接挂住。
