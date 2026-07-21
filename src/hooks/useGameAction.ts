/**
 * ♟️ AutoChess — 游戏操作防抖 Hook
 *
 * 防止快速点击导致：
 * 1. API 请求重放（同一请求发两次）
 * 2. Zustand 状态在执行中被并发覆盖
 * 3. 动画/过渡尚未完成时触发新操作
 *
 * 每个操作类型有独立的冷却时间，互不干扰。
 */

import { useCallback, useRef } from 'react';

// ─── 操作类型与冷却时间 ──────────────────────────

export type GameAction =
  | 'buy'        // 购买卡牌
  | 'sell'       // 出售卡牌
  | 'merge'      // 合成卡牌
  | 'refresh'    // 刷新商店
  | 'match'      // 匹配对手
  | 'battle'     // 开战
  | 'nextDay'    // 进入下一天
  | 'save'       // 存档
  ;

const ACTION_COOLDOWN_MS: Record<GameAction, number> = {
  buy: 300,
  sell: 300,
  merge: 500,
  refresh: 800,
  match: 1000,
  battle: 500,
  nextDay: 1000,
  save: 500,
};

// ─── Hook ────────────────────────────────────────

/**
 * 为游戏操作添加防抖，返回包装后的安全函数。
 */
export function useGameAction(
  action: GameAction,
  fn: () => void,
): () => void {
  const busy = useRef(false);

  return useCallback(() => {
    if (busy.current) return;
    busy.current = true;
    try { fn(); } catch { busy.current = false; return; }
    setTimeout(() => { busy.current = false; }, ACTION_COOLDOWN_MS[action]);
  }, [action, fn]);
}
