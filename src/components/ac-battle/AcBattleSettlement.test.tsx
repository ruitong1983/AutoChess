/**
 * ♟️ AcBattleSettlement — 胜利纸屑触发测试
 *
 * - 纯函数 fireSettlementConfetti 直接注入假 confetti，断言调用次数与参数
 *   （方形纸屑 + 项目色板 / 胜负分支 / reduced-motion / 通关三连发）。
 * - 组件渲染用 vi.mock('canvas-confetti') 断言胜负分支的真实触发。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';

// 必须在导入组件前 mock（vitest 自动提升），避免真实 canvas-confetti 在 jsdom 里探测 canvas
vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

import confetti from 'canvas-confetti';
import type { Options as ConfettiOptions } from 'canvas-confetti';
import { AcBattleSettlement, fireSettlementConfetti, CONFETTI_COLORS } from './AcBattleSettlement.js';
import type { BattleEvent } from '../../types/golem.js';
import type { HandCard } from '../../types/store.js';

const mockConfetti = confetti as unknown as ReturnType<typeof vi.fn>;

// ─── 纯函数：fireSettlementConfetti ─────────────────

/** 类型安全的调用记录器（替代 vi.fn 的弱类型 calls 推断） */
function makeRecorder() {
  const calls: ConfettiOptions[] = [];
  const fn = (opts: ConfettiOptions) => { calls.push(opts); return null; };
  return { calls, fn };
}

describe('fireSettlementConfetti', () => {
  it('胜 → 调用一次，方形纸屑 + 项目色板', () => {
    const { calls, fn } = makeRecorder();
    fireSettlementConfetti(fn, true, false, false);
    expect(calls).toHaveLength(1);
    expect(calls[0].shapes).toEqual(['square']);
    expect(calls[0].colors).toEqual([...CONFETTI_COLORS]);
  });

  it('败 → 不调用', () => {
    const { calls, fn } = makeRecorder();
    fireSettlementConfetti(fn, false, false, false);
    expect(calls).toHaveLength(0);
  });

  it('reduced-motion → 不调用', () => {
    const { calls, fn } = makeRecorder();
    fireSettlementConfetti(fn, true, false, true);
    expect(calls).toHaveLength(0);
  });

  it('通关（isVictory）→ 3 连发（中央喷泉 + 左右两翼）', () => {
    const { calls, fn } = makeRecorder();
    fireSettlementConfetti(fn, true, true, false);
    expect(calls).toHaveLength(3);
  });
});

// ─── 组件渲染：真实触发分支 ─────────────────────────

describe('AcBattleSettlement 纸屑触发', () => {
  beforeEach(() => {
    mockConfetti.mockClear();
  });

  const baseProps = {
    winner: 'player' as const,
    events: [] as BattleEvent[],
    totalTime: 1,
    playerCards: [] as HandCard[],
    day: 1,
    totalWins: 0,
    isVictory: false,
    onNextDay: () => {},
  };

  it('玩家胜利 → 触发 confetti', () => {
    render(<AcBattleSettlement {...baseProps} />);
    expect(mockConfetti).toHaveBeenCalled();
  });

  it('玩家败北 → 不触发 confetti', () => {
    render(<AcBattleSettlement {...baseProps} winner="opponent" />);
    expect(mockConfetti).not.toHaveBeenCalled();
  });
});
