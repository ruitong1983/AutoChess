/**
 * 自走棋扑克模式 — 页面可见性钩子（PC 版）
 *
 * 用于 Alt+Tab 时暂停游戏动画/音效。
 */
import { useState, useEffect } from 'react';

/** 返回当前页面是否可见 */
export function useVisibility(): boolean {
  const [visible, setVisible] = useState(() => document.visibilityState === 'visible');

  useEffect(() => {
    const handler = () => setVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', handler);
    return () => document.removeEventListener('visibilitychange', handler);
  }, []);

  return visible;
}
