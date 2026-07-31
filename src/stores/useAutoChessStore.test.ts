/**
 * 自走棋扑克模式 — Zustand 状态管理测试
 *
 * 重点覆盖商店多店型系统的阶段转换语义：
 * - leaveShop 与 consumeEvent 对称：都清除旧 eventChoice，避免过渡动画后残留旧选项
 *   （回归：服务店领取结果卡后卡在无离开按钮的旧选择界面）
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { useAutoChessStore } from './useAutoChessStore.js';
import type { EventChoiceResponse } from '../types/protocol.js';

/** 构造一份事件选择响应（用于模拟进入商店期间 store 中残留的旧选项） */
function makeChoice(eventIndex: number): EventChoiceResponse {
  return {
    day: 1,
    eventIndex,
    slots: [
      { kind: 'shop', shopType: 'recolor' },
      { kind: 'shop', shopType: 'red' },
      { kind: 'event', eventType: 'gold-gift' },
    ],
  };
}

describe('useAutoChessStore — leaveShop', () => {
  beforeEach(() => {
    // 重置商店多店型相关字段（避免 resetGame 触碰 localStorage，jsdom 环境不可用）
    useAutoChessStore.setState({
      eventsRemaining: 2,
      phase: 'shop-choice',
      shopType: null,
      shopItems: null,
      eventChoice: null,
      hasRefreshedToday: false,
    });
  });

  it('clears eventChoice when returning to shop-choice（与 consumeEvent 对称）', () => {
    const s = useAutoChessStore.getState();

    // 模拟：进入换色店（服务店）期间 eventChoice 仍保留在 store 中
    s.setEventChoice(makeChoice(0));
    s.setShopType('recolor');
    s.setPhase('shop');

    // 早上进店（eventsRemaining=2），领取结果卡 → 离店
    s.leaveShop();

    const after = useAutoChessStore.getState();
    expect(after.phase).toBe('shop-choice');
    expect(after.eventsRemaining).toBe(1);
    expect(after.shopType).toBeNull();
    expect(after.shopItems).toBeNull();
    // 关键断言：旧事件选择必须被清除，避免下午选择界面残留早上选项
    expect(after.eventChoice).toBeNull();
  });

  it('clears shopType/shopItems/eventChoice when all events are consumed → preparation', () => {
    const s = useAutoChessStore.getState();

    s.setEventChoice(makeChoice(1));
    s.setShopType('repoint');
    s.setPhase('shop');
    // 下午（eventsRemaining=1）：消耗最后一个事件后进入夜晚备战
    useAutoChessStore.setState({ eventsRemaining: 1 });

    s.leaveShop();

    const after = useAutoChessStore.getState();
    expect(after.phase).toBe('preparation');
    expect(after.eventsRemaining).toBe(0);
    // 关键断言：服务店状态必须清空，否则夜晚备战界面会错误渲染服务店操作视图（无离开/匹配按钮死锁）
    expect(after.shopType).toBeNull();
    expect(after.shopItems).toBeNull();
    expect(after.eventChoice).toBeNull();
  });

  it('consumeEvent clears shopType/shopItems/eventChoice entering preparation', () => {
    const s = useAutoChessStore.getState();

    s.setEventChoice(makeChoice(1));
    s.setShopType('recolor');
    s.setShopItems([]);
    // 下午（eventsRemaining=1）：选完事件离开 → 夜晚备战
    useAutoChessStore.setState({ eventsRemaining: 1 });

    s.consumeEvent();

    const after = useAutoChessStore.getState();
    expect(after.phase).toBe('preparation');
    expect(after.eventsRemaining).toBe(0);
    expect(after.shopType).toBeNull();
    expect(after.shopItems).toBeNull();
    expect(after.eventChoice).toBeNull();
  });
});
