/**
 * 自走棋扑克模式 — 键盘快捷键钩子
 *
 * PC 快捷键设计：
 *   R       → 刷新商店
 *   Space   → 匹配 / 开战
 *   1-9     → 选中对应位置的卡牌
 *   M       → 合成选中牌
 *   W       → 移入选中的牌到仓库
 *   S       → 出售选中牌
 *   Escape  → 取消选中
 *   Enter   → 进入下一天
 */
import { useEffect, useCallback, useRef } from 'react';

export interface KeyboardShortcutMap {
  onRefresh?: () => void;
  onMatchOrBattle?: () => void;
  onMerge?: () => void;
  onMoveToWarehouse?: () => void;
  onSell?: () => void;
  onNextDay?: () => void;
  onSelectCard?: (idx: number) => void;
  onEscape?: () => void;
}

export function useKeyboardShortcuts(shortcuts: KeyboardShortcutMap) {
  // 用 ref 保持最新回调引用，避免频繁 rebind
  const ref = useRef(shortcuts);
  ref.current = shortcuts;

  const onKeyDown = useCallback((e: KeyboardEvent) => {
    // 输入框中不处理快捷键
    if ((e.target as HTMLElement).tagName === 'INPUT' ||
        (e.target as HTMLElement).tagName === 'TEXTAREA') return;

    const s = ref.current;
    const key = e.key.toLowerCase();

    switch (key) {
      case 'r':
        e.preventDefault();
        s.onRefresh?.();
        break;
      case ' ':
        e.preventDefault();
        s.onMatchOrBattle?.();
        break;
      case 'm':
        e.preventDefault();
        s.onMerge?.();
        break;
      case 'w':
        e.preventDefault();
        s.onMoveToWarehouse?.();
        break;
      case 's':
        e.preventDefault();
        s.onSell?.();
        break;
      case 'enter':
        e.preventDefault();
        s.onNextDay?.();
        break;
      case 'escape':
        e.preventDefault();
        s.onEscape?.();
        break;
      default:
        // 1-9 选中卡牌
        if (key >= '1' && key <= '9') {
          e.preventDefault();
          s.onSelectCard?.(parseInt(key, 10) - 1);
        }
        break;
    }
  }, []);

  useEffect(() => {
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onKeyDown]);
}
