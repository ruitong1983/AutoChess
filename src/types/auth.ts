/**
 * 自走棋扑克模式 — 用户认证类型
 */

/** 用户信息 */
export interface AcUser {
  id: string;
  username: string;
  createdAt: number;
}

/** 注册请求体 */
export interface RegisterRequest {
  username: string;
  password: string;
}

/** 登录请求体 */
export interface LoginRequest {
  username: string;
  password: string;
}

/** 认证响应（登录/注册成功） */
export interface AuthResponse {
  token: string;
  user: AcUser;
}

/** 认证 API 路径 */
export const AUTH_API_PATHS = {
  REGISTER: '/api/auth/register',
  LOGIN: '/api/auth/login',
  ME: '/api/auth/me',
} as const;
