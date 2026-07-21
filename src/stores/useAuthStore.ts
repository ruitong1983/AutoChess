/**
 * 自走棋扑克模式 — 用户认证状态
 *
 * Zustand store：管理登录/注册/登出，持久化 JWT 到 localStorage。
 * token/user 在 store 创建时从 localStorage 初始化，避免首次渲染时闪跳。
 */
import { create } from 'zustand';
import type { AcUser } from '../types/index.js';

// ─── 常量 ─────────────────────────────────────────────

const TOKEN_KEY = 'auto-chess-auth-token';
const USER_KEY = 'auto-chess-auth-user';

// ─── 初始化函数（在模块作用域执行一次）─────────────────

function loadInitialSession(): { token: string | null; user: AcUser | null } {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const userStr = localStorage.getItem(USER_KEY);
    if (token && userStr) {
      const user = JSON.parse(userStr) as AcUser;
      return { token, user };
    }
  } catch {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }
  return { token: null, user: null };
}

const initial = loadInitialSession();

// ─── 状态类型 ─────────────────────────────────────────

export interface AuthState {
  user: AcUser | null;
  token: string | null;
  loading: boolean;
  error: string | null;

  setAuth: (token: string, user: AcUser) => void;
  logout: () => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearError: () => void;
}

// ─── Store ────────────────────────────────────────────

export const useAuthStore = create<AuthState>((set) => ({
  user: initial.user,
  token: initial.token,
  loading: false,
  error: null,

  setAuth: (token: string, user: AcUser) => {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    set({ token, user, error: null });
  },

  logout: () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    set({ token: null, user: null, error: null });
  },

  setLoading: (loading: boolean) => set({ loading }),
  setError: (error: string | null) => set({ error }),
  clearError: () => set({ error: null }),
}));
