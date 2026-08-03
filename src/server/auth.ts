/**
 * 自走棋扑克模式 — 用户认证路由
 *
 * bcryptjs 密码哈希 + JWT 无状态令牌
 */
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { AcUserDB } from './db/ac-db.js';
import type { AcUserRow } from './db/ac-db.js';
import { serverErrorMessage } from './errors.js';

// ─── 配置 ─────────────────────────────────────────────

const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  if (IS_PRODUCTION) {
    console.error('❌ [auth] JWT_SECRET 环境变量未设置，生产环境拒绝启动（必须配置强随机密钥）');
    process.exit(1);
  }
  console.warn('⚠️ [auth] JWT_SECRET 未设置，使用开发默认密钥（仅限本地开发，请勿用于生产）');
}

/** 实际用于签名的密钥：生产必须有环境变量，开发回退到固定默认值 */
const JWT_SECRET_KEY: string = JWT_SECRET ?? 'dev-only-insecure-secret';

const JWT_EXPIRES_IN = '7d';
const BCRYPT_ROUNDS = 12;

// ─── 类型 ─────────────────────────────────────────────

interface JwtPayload {
  userId: string;
  username: string;
}

/** Express 类型扩展 — 中间件注入的 user 属性 */
declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

// ─── 中间件 ───────────────────────────────────────────

/** 从 Authorization header 解析 JWT */
export function authenticateToken(req: import('express').Request, res: import('express').Response, next: import('express').NextFunction): void {
  const authHeader = req.headers['authorization'];
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    res.status(401).json({ error: '未提供身份验证令牌' });
    return;
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET_KEY) as JwtPayload;
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ error: '令牌无效或已过期' });
  }
}

// ─── 路由 ─────────────────────────────────────────────

const router = Router();

/** 注册 */
router.post('/api/auth/register', (req, res) => {
  try {
    const { username, password } = req.body as { username: string; password: string };

    // 校验
    if (!username || typeof username !== 'string' || username.trim().length < 2 || username.trim().length > 20) {
      res.status(400).json({ error: '用户名长度需 2-20 个字符' });
      return;
    }
    if (!password || typeof password !== 'string' || password.length < 6 || password.length > 64) {
      res.status(400).json({ error: '密码长度需 6-64 个字符' });
      return;
    }

    const trimmedUsername = username.trim();

    // 检查重复
    const existing = AcUserDB.findByUsername(trimmedUsername);
    if (existing) {
      res.status(409).json({ error: '用户名已被使用' });
      return;
    }

    // 哈希密码
    const passwordHash = bcrypt.hashSync(password, BCRYPT_ROUNDS);
    const userId = crypto.randomUUID();

    AcUserDB.create({ id: userId, username: trimmedUsername, passwordHash });

    // 签发 JWT
    const token = jwt.sign({ userId, username: trimmedUsername } satisfies JwtPayload, JWT_SECRET_KEY, { expiresIn: JWT_EXPIRES_IN });

    res.status(201).json({
      token,
      user: { id: userId, username: trimmedUsername, createdAt: Math.floor(Date.now() / 1000) },
    });
  } catch (e: unknown) {
    res.status(500).json({ error: serverErrorMessage(e) });
  }
});

/** 登录 */
router.post('/api/auth/login', (req, res) => {
  try {
    const { username, password } = req.body as { username: string; password: string };

    if (!username || !password) {
      res.status(400).json({ error: '请输入用户名和密码' });
      return;
    }

    const user: AcUserRow | undefined = AcUserDB.findByUsername(username.trim());
    if (!user) {
      res.status(401).json({ error: '用户名或密码错误' });
      return;
    }

    const valid = bcrypt.compareSync(password, user.password_hash);
    if (!valid) {
      res.status(401).json({ error: '用户名或密码错误' });
      return;
    }

    const token = jwt.sign({ userId: user.id, username: user.username } satisfies JwtPayload, JWT_SECRET_KEY, { expiresIn: JWT_EXPIRES_IN });

    res.json({
      token,
      user: { id: user.id, username: user.username, createdAt: user.created_at },
    });
  } catch (e: unknown) {
    res.status(500).json({ error: serverErrorMessage(e) });
  }
});

/** 验证令牌 — 获取当前用户信息 */
router.get('/api/auth/me', authenticateToken, (req, res) => {
  try {
    const { userId } = req.user!;
    const user = AcUserDB.findById(userId);
    if (!user) {
      res.status(404).json({ error: '用户不存在' });
      return;
    }
    res.json({ id: user.id, username: user.username, createdAt: user.created_at });
  } catch (e: unknown) {
    res.status(500).json({ error: serverErrorMessage(e) });
  }
});

export default router;
