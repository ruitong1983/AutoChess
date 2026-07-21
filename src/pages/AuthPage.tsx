/**
 * 自走棋扑克模式 — 登录 / 注册页面
 *
 * 双标签切换：登录 / 注册
 * 登录成功自动跳转 /game
 */
import { useState, useCallback, type FormEvent } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../stores/useAuthStore.js';
import { authLogin, authRegister } from '../services/api.js';
import './auth-page.scss';

// ─── 常量 ─────────────────────────────────────────────

type Tab = 'login' | 'register';

// ─── 组件 ─────────────────────────────────────────────

export default function AuthPage() {
  const navigate = useNavigate();
  const location = useLocation();

  // 从 URL 判断默认 tab：/register → 注册，其余 → 登录
  const initialTab: Tab = location.pathname === '/register' ? 'register' : 'login';
  const [tab, setTab] = useState<Tab>(initialTab);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setAuth = useAuthStore((s) => s.setAuth);

  const switchTab = useCallback((t: Tab) => {
    setTab(t);
    setError(null);
    setUsername('');
    setPassword('');
    setConfirmPassword('');
  }, []);

  const handleSubmit = useCallback(async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    // 校验
    const trimmedUser = username.trim();
    if (trimmedUser.length < 2 || trimmedUser.length > 20) {
      setError('用户名长度需 2-20 个字符');
      return;
    }
    if (password.length < 6 || password.length > 64) {
      setError('密码长度需 6-64 个字符');
      return;
    }
    if (tab === 'register' && password !== confirmPassword) {
      setError('两次密码输入不一致');
      return;
    }

    setSubmitting(true);
    try {
      const fn = tab === 'login' ? authLogin : authRegister;
      const authRes = await fn({ username: trimmedUser, password });
      setAuth(authRes.token, authRes.user);
      navigate('/game', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : '网络请求失败');
    } finally {
      setSubmitting(false);
    }
  }, [tab, username, password, confirmPassword, setAuth, navigate]);

  return (
    <div className="auth-page">
      <div className="auth-card">
        {/* 标题 */}
        <h1 className="auth-card__title">♟ 自走棋</h1>
        <p className="auth-card__subtitle">扑克自走棋 — 登录继续你的征程</p>

        {/* 标签切换 */}
        <div className="auth-card__tabs">
          <button
            className={`auth-card__tab ${tab === 'login' ? 'is-active' : ''}`}
            onClick={() => switchTab('login')}
            type="button"
            disabled={submitting}
          >
            登录
          </button>
          <button
            className={`auth-card__tab ${tab === 'register' ? 'is-active' : ''}`}
            onClick={() => switchTab('register')}
            type="button"
            disabled={submitting}
          >
            注册
          </button>
        </div>

        {/* 错误提示 */}
        {error && (
          <div className="auth-card__error">
            {error}
          </div>
        )}

        {/* 表单 */}
        <form className="auth-card__form" onSubmit={handleSubmit}>
          <div className="auth-card__field">
            <label htmlFor="auth-username" className="auth-card__label">用户名</label>
            <input
              id="auth-username"
              className="auth-card__input"
              type="text"
              placeholder="2-20 个字符"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete={tab === 'login' ? 'username' : 'new-username'}
              disabled={submitting}
              autoFocus
            />
          </div>

          <div className="auth-card__field">
            <label htmlFor="auth-password" className="auth-card__label">密码</label>
            <input
              id="auth-password"
              className="auth-card__input"
              type="password"
              placeholder="至少 6 个字符"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
              disabled={submitting}
            />
          </div>

          {tab === 'register' && (
            <div className="auth-card__field">
              <label htmlFor="auth-confirm" className="auth-card__label">确认密码</label>
              <input
                id="auth-confirm"
                className="auth-card__input"
                type="password"
                placeholder="再次输入密码"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                disabled={submitting}
              />
            </div>
          )}

          <button
            className="auth-card__submit"
            type="submit"
            disabled={submitting}
          >
            {submitting ? '处理中…' : tab === 'login' ? '登 录' : '注 册'}
          </button>
        </form>
      </div>
    </div>
  );
}
