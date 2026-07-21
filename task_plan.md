# Feature: 用户登录 & 注册系统

## 影响范围
- [x] 类型定义 — 新增 `src/types/auth.ts`（用户/令牌/请求/响应类型）
- [x] 后端 — 新增 `src/server/auth.ts`（注册/登录/验证路由 + `ac_users` 表）
- [x] 前端 — 新增登录注册页面 + AuthStore + 受保护路由
- [x] 依赖 — 新增 `bcryptjs` + `jsonwebtoken` + `@types/bcryptjs` + `@types/jsonwebtoken`

## 设计概要

```
┌─────────────┐     ┌──────────────────┐     ┌──────────┐
│  LoginPage   │────▶│   App.tsx 路由    │────▶│ GamePage │
│  /login      │     │  / → 登录检查     │     │  /game   │
│  /register   │     │  /login → 登录页   │     └──────────┘
└─────────────┘     │  /register → 注册  │
                    │  /game → 游戏（需   │
                    │   token 验证）      │
                    └──────────────────┘
```

**认证方案：** bcryptjs 密码哈希 + JWT（无状态令牌，存 localStorage）

## 实现步骤

### 1. 安装依赖
```bash
npm install bcryptjs jsonwebtoken
npm install -D @types/bcryptjs @types/jsonwebtoken
```

### 2. 类型定义（`src/types/auth.ts`）
- `AcUser` — 用户信息（id, username, createdAt）
- `LoginRequest` / `RegisterRequest` — 请求体
- `AuthResponse` — 登录/注册成功响应（token + user）
- `AuthApiPaths` — 认证 API 路径常量

### 3. 后端：数据库（`src/server/db/ac-db.ts`）
- `ac_users` 表：`id TEXT PK, username TEXT UNIQUE, password_hash TEXT, created_at INTEGER`
- `AcUserDB` CRUD：`create(user)`, `findByUsername(username)`, `findById(id)`

### 4. 后端：认证路由（`src/server/auth.ts`）
- `POST /api/auth/register` — 注册（校验用户名/密码 → 哈希 → 写库 → 返回 JWT）
- `POST /api/auth/login` — 登录（查用户 → 校验密码 → 返回 JWT）
- `GET /api/auth/me` — 验证令牌 / 获取当前用户（中间件解析 JWT）
- JWT 中间件 `authenticateToken` 用于需要登录的 API

### 5. 后端：集成到入口（`src/server/index.ts`）
- 导入并挂载 auth 路由
- `initAcTables()` 中确保 `ac_users` 表创建

### 6. 前端：AuthStore（`src/stores/useAuthStore.ts`）
- Zustand store 管理登录态
- 字段：`user`, `token`, `loading`, `error`
- 操作：`login()`, `register()`, `logout()`, `loadSession()`（从 localStorage 恢复）
- 持久化 token 到 localStorage

### 7. 前端：AuthPage 组件（`src/pages/AuthPage.tsx`）
- 登录/注册双标签页切换
- 表单：用户名输入 + 密码输入 + 确认密码（仅注册）
- 提交按钮 + loading 态 + 错误提示
- 深色主题，与游戏风格统一
- 登录成功后自动跳转 `/game`

### 8. 前端：AuthPage 样式（`src/pages/auth-page.scss`）
- PC 优先，垂直居中卡片布局
- 标签 navigator + 表单元素
- hover 态、focus-visible 态

### 9. 前端：`App.tsx` 路由重构
- `/login` → AuthPage（默认 tab=登录）
- `/register` → AuthPage（默认 tab=注册）
- `/game` → GamePage（受保护，无 token 重定向到 `/login`）
- `/` → 重定向到 `/game`（有 token）或 `/login`（无 token）

### 10. 前端：API 服务层扩展（`src/services/api.ts`）
- `authLogin(data)` → POST `/api/auth/login`
- `authRegister(data)` → POST `/api/auth/register`
- `authMe()` → GET `/api/auth/me`（带 Authorization header）

### 11. 存档绑定（`src/stores/useAutoChessStore.ts`）
- 保存/加载时附带当前用户 token
- 加载存档按 playerId 关联

## 验证方式
- [ ] `npm run typecheck` 类型检查通过
- [ ] `npm run build` 前端构建通过
- [ ] 手动测试：注册 → 登录 → 进入游戏 → 刷新保持登录

## 文档影响识别
- `docs/design.md` — 新增"用户系统"章节
