/**
 * ♟️ 自走棋扑克模式 — 游戏主页面（重构版）
 *
 * 使用拆分的独立组件，三栏 PC 布局，图片卡牌渲染。
 * 游戏引擎层（纯函数）不动，只改表现层。
 */
import { useEffect, useCallback, useState } from 'react';
import type { AcCard } from '../types/card.js';
import type { BattleEvent, StateSnapshot } from '../types/golem.js';
import { useAutoChessStore } from '../stores/useAutoChessStore.js';
import { AcGameLayout } from '../components/ac-layout/AcGameLayout.js';
import { AcTopBar } from '../components/ac-header/AcTopBar.js';
import { AcHandBoard } from '../components/ac-board/AcHandBoard.js';
import { AcShopPanel } from '../components/ac-shop/AcShopPanel.js';
import { AcWarehousePanel } from '../components/ac-warehouse/AcWarehousePanel.js';
import { AcBattleField } from '../components/ac-battle/AcBattleField.js';
import { AcBattleResult } from '../components/ac-battle/AcBattleResult.js';
import { AcBattleAnimator } from '../components/ac-battle/AcBattleAnimator.js';
import { AcHandPreview } from '../components/ac-preview/AcHandPreview.js';
import { AcContextMenu } from '../components/ac-card/AcContextMenu.js';
import { AcConfirmModal } from '../components/ac-card/AcConfirmModal.js';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts.js';
import { useDragAndDrop } from '../hooks/useDragAndDrop.js';
import { useVisibility } from '../hooks/useVisibility.js';
import { useGameAction } from '../hooks/useGameAction.js';
import { preloadCardImages } from '../services/asset-preloader.js';
import { fetchShop, matchOpponent, runBattle } from '../services/api.js';
import '../styles/game.scss';

export default function GamePage() {
  const store = useAutoChessStore();
  const getState = useAutoChessStore.getState;

  // ─── 战斗回放状态 ──────────────────────────────
  const [battleEvents, setBattleEvents] = useState<BattleEvent[] | null>(null);
  const [battleStates, setBattleStates] = useState<StateSnapshot[]>([]);
  const [totalBattleTime, setTotalBattleTime] = useState(0);

  // ─── 右键菜单状态 ────────────────────────────────
  const [ctxMenu, setCtxMenu] = useState<{
    x: number; y: number;
    cardIdx: number; isOnBoard: boolean;
  } | null>(null);

  // ─── 确认弹窗状态 ────────────────────────────────
  const [confirmProps, setConfirmProps] = useState<{
    title: string; message: string;
    confirmText?: string; cancelText?: string;
    onConfirm: () => void; onCancel?: () => void;
  } | null>(null);

  // ─── 开发模式调试钩子（供 Playwright E2E 测试使用）───
  useEffect(() => {
    if (import.meta.env.DEV) {
      (window as any).__debug_game_state = () => useAutoChessStore.getState();
    }
    return () => { delete (window as any).__debug_game_state; };
  }, []);

  // ─── 预加载卡牌素材 ─────────────────────────────
  useEffect(() => {
    preloadCardImages().catch(() => {
      // 静默失败：不影响游戏，卡牌渲染会回退到文本
    });
  }, []);

  // ─── 初始化 ─────────────────────────────────────

  // API 调用（通过 services/api.ts 类型安全调用）──
  const handleFetchShop = useCallback(async (day: number) => {
    try {
      const data = await fetchShop(day);
      getState().setShopItems(data.items);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '获取商店失败';
      getState().setError(msg);
    }
  }, []);

  useEffect(() => {
    const s = getState();
    if (s.hasSave) {
      const day = s.currentDay;
      setConfirmProps({
        title: '📂 发现存档',
        message: `有存档（第 ${day} 天），是否继续？`,
        confirmText: '继续',
        cancelText: '重新开始',
        onConfirm: () => {
          setConfirmProps(null);
          handleFetchShop(day);
        },
        onCancel: () => {
          setConfirmProps(null);
          getState().resetGame();
          handleFetchShop(1);
        },
      });
    } else {
      handleFetchShop(s.currentDay);
    }
  }, []);

  const handleMatch = useCallback(async () => {
    // 清理上一次战斗的回放状态
    setBattleEvents(null);
    setBattleStates([]);
    getState().setLoading(true);
    try {
      const data = await matchOpponent({
        playerId: 'p_' + Date.now(),
        day: getState().currentDay,
      });
      getState().setOpponent(data.opponent);
      getState().setPhase('battle');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '匹配失败';
      getState().setError(msg);
    } finally {
      getState().setLoading(false);
    }
  }, []);

  const handleBattle = useCallback(async () => {
    const s = getState();
    if (!s.opponent) return;
    s.setLoading(true);
    try {
      const handCards = s.handCards; // 9 槽数组，含 null（空位），直接传给服务端
      const data = await runBattle({
        playerCards: handCards,
        opponentCards: s.opponent.handCards,
      });
      // 先保存结果数据（HP 扣除等逻辑照常）
      s.setBattleResult(
        data.battleResult.winner,
        data.battleResult.totalTime,
        data.battleResult.playerFinalHp,
        data.battleResult.opponentFinalHp,
      );
      if (data.battleResult.winner === 'opponent') {
        const newHp = s.playerHp - s.currentDay;
        if (newHp <= 0) { s.setPhase('gameover'); return; }
        useAutoChessStore.setState({ playerHp: newHp });
      }
      // 播放战斗回放动画（不立即进入 result）
      setBattleEvents(data.battleResult.events);
      setBattleStates(data.battleResult.states);
      setTotalBattleTime(data.battleResult.totalTime);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '战斗失败';
      s.setError(msg);
    } finally {
      s.setLoading(false);
    }
  }, []);

  /** 战斗回放结束 → 清理回放状态 → 显示结果 */
  const handleReplayComplete = useCallback(() => {
    setBattleEvents(null);
    setBattleStates([]);
    getState().setPhase('result');
  }, []);

  // ─── 游戏操作 ─────────────────────────────────────

  const handleCardClick = useCallback((idx: number) => {
    const s = getState();
    if (s.selectedHandIdx === null) {
      s.setSelectedHandIdx(idx);
    } else if (s.selectedHandIdx === idx) {
      s.setSelectedHandIdx(null);
    } else {
      s.swapHandCards(s.selectedHandIdx, idx);
      s.setSelectedHandIdx(null);
    }
  }, []);

  const handleMerge = useCallback(() => {
    const s = getState();
    if (s.selectedHandIdx === null) return;
    const card1 = s.handCards[s.selectedHandIdx];
    if (!card1) return;
    const otherIdx = s.handCards.findIndex((c, i) =>
      c && i !== s.selectedHandIdx && c.suit === card1.suit && c.number === card1.number && c.rank === card1.rank
    );
    if (otherIdx === -1) { s.setError('需要两张同花色同数值同星级'); return; }
    if (!s.mergeCards(s.selectedHandIdx, otherIdx)) s.setError('合成失败：金币不足或已达最高星');
    s.setSelectedHandIdx(null);
  }, []);

  const handleRefresh = useCallback(async () => {
    const s = getState();
    if (s.gold < 2) return;
    useAutoChessStore.setState({ gold: s.gold - 2 });
    try {
      const data = await fetchShop(s.currentDay);
      getState().setShopItems(data.items);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '刷新商店失败';
      getState().setError(msg);
    }
  }, []);

  const handleNextDay = useCallback(async () => {
    setBattleEvents(null);
    setBattleStates([]);
    getState().advanceDay();
    try {
      const data = await fetchShop(getState().currentDay);
      getState().setShopItems(data.items);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '获取商店失败';
      getState().setError(msg);
    }
  }, []);

  const handleSave = useCallback(() => {
    getState().saveToLocal();
    getState().setToast('💾 已保存');
  }, []);

  const moveToWarehouse = useCallback(() => {
    const s = getState();
    if (s.selectedHandIdx !== null) {
      s.moveToWarehouse(s.selectedHandIdx);
      s.setSelectedHandIdx(null);
    }
  }, []);

  // ─── 防抖包装（防止快速点击/快捷键连发）─────────
  const safeHandleMatch = useGameAction('match', handleMatch);
  const safeHandleBattle = useGameAction('battle', handleBattle);
  const safeHandleRefresh = useGameAction('refresh', handleRefresh);
  const safeHandleNextDay = useGameAction('nextDay', handleNextDay);
  const safeHandleSave = useGameAction('save', handleSave);
  const safeHandleMerge = useGameAction('merge', handleMerge);

  // ─── 拖拽 ─────────────────────────────────────────

  const swapCards = useCallback((idx1: number, idx2: number) => {
    getState().swapHandCards(idx1, idx2);
  }, []);

  const { handleDragStart, handleDragOver, handleDrop } = useDragAndDrop(swapCards);

  // ─── 页面可见性 ─────────────────────────────────
  const pageVisible = useVisibility();

  // ─── 右键菜单 ─────────────────────────────────────

  const handleCardCtx = useCallback((idx: number) => {
    const s = getState();
    const card = s.handCards[idx];
    if (!card) return;
    const rect = document.querySelector(`[data-index="${idx}"]`)?.getBoundingClientRect();
    const MENU_W = 160, MENU_H = 120;
    const x = rect ? Math.min(rect.right, window.innerWidth - MENU_W) : 200;
    const y = rect
      ? (rect.bottom + MENU_H > window.innerHeight
        ? Math.max(10, rect.top - MENU_H)
        : rect.bottom)
      : 200;
    setCtxMenu({ x, y, cardIdx: idx, isOnBoard: true });
    s.setSelectedHandIdx(idx);
  }, []);

  const handleCtxSell = useCallback(() => {
    if (!ctxMenu) return;
    getState().sellCard(ctxMenu.cardIdx, false);
    getState().setSelectedHandIdx(null);
    setCtxMenu(null);
  }, [ctxMenu]);

  const handleCtxToWarehouse = useCallback(() => {
    if (!ctxMenu) return;
    getState().moveToWarehouse(ctxMenu.cardIdx);
    getState().setSelectedHandIdx(null);
    setCtxMenu(null);
  }, [ctxMenu]);

  // ─── 键盘快捷键 ───────────────────────────────────

  useKeyboardShortcuts({
    onRefresh: store.phase === 'shop' ? safeHandleRefresh : undefined,
    onMatchOrBattle:
      store.phase === 'shop' ? safeHandleMatch
      : store.phase === 'battle' ? safeHandleBattle
      : undefined,
    onMerge: store.selectedHandIdx !== null ? safeHandleMerge : undefined,
    onMoveToWarehouse: store.selectedHandIdx !== null ? moveToWarehouse : undefined,
    onNextDay: store.battleWinner ? safeHandleNextDay : undefined,
    onSelectCard: (idx) => {
      if (idx >= 0 && idx < 9 && store.handCards[idx] !== null) handleCardClick(idx);
    },
    onEscape: () => {
      getState().setSelectedHandIdx(null);
      setCtxMenu(null);
    },
  });

  // ─── 全屏 ─────────────────────────────────────────

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  // ─── Toast 自动消失 ────────────────────────────
  useEffect(() => {
    if (!store.toast) return;
    const id = setTimeout(() => getState().setToast(null), 2500);
    return () => clearTimeout(id);
  }, [store.toast]);

  // ─── 渲染 ─────────────────────────────────────────

  return (
    <>
      <AcGameLayout
        topBar={
          <AcTopBar
            day={store.currentDay}
            hp={store.playerHp}
            gold={store.gold}
            onSave={safeHandleSave}
            onFullscreen={toggleFullscreen}
          />
        }
        leftPanel={
          <>
            {store.phase === 'shop' && store.shopItems && (
              <AcShopPanel
                items={store.shopItems}
                gold={store.gold}
                onBuy={(i) => store.buyCard(i)}
                onRefresh={safeHandleRefresh}
                onSellFromHand={(handIdx) => store.sellCard(handIdx, false)}
                onSellFromWarehouse={(whIdx) => store.sellCard(whIdx, true)}
              />
            )}
            <AcWarehousePanel
              cards={store.warehouseCards}
              onCardClick={(i) => store.moveToHand(i)}
              onShopDrop={(shopIdx) => store.buyCardToWarehouse(shopIdx)}
              onHandDrop={(handIdx) => store.moveToWarehouse(handIdx)}
            />
          </>
        }
        centerPanel={
          <>
            {/* ── 战斗回放动画（替换整个战场区域） */}
            {battleEvents && store.phase === 'battle' && store.opponent ? (
              <AcBattleAnimator
                opponent={store.opponent}
                playerCards={store.handCards}
                events={battleEvents}
                states={battleStates}
                totalTime={totalBattleTime}
                maxHp={20}
                onComplete={handleReplayComplete}
              />
            ) : (store.phase === 'battle' || store.phase === 'result') && store.opponent ? (
              <AcBattleField
                opponent={store.opponent}
                playerCards={store.handCards}
                selectedIdx={store.selectedHandIdx}
                onCardClick={handleCardClick}
                onCardContextMenu={(idx) => handleCardCtx(idx)}
                onCardDragStart={handleDragStart}
                onCardDragOver={handleDragOver}
                onCardDrop={handleDrop}
                onShopDrop={(shopIdx, pos) => store.buyCardToPosition(shopIdx, pos)}
                onWarehouseDrop={(whIdx, pos) => store.moveFromWarehouseToPosition(whIdx, pos)}
                playerHp={store.battlePlayerHp}
                opponentHp={store.battleOpponentHp}
                maxHp={20}
              >
                {/* 战斗阶段：开战按钮 */}
                {store.phase === 'battle' && (
                  <button
                    className="ac-btn ac-btn--primary ac-btn--lg"
                    onClick={safeHandleBattle}
                    disabled={store.loading}
                  >
                    ⚔️ 开战！
                  </button>
                )}

                {/* 结果阶段：战斗结果 + 下一天 */}
                {store.phase === 'result' && store.battleWinner && (
                  <AcBattleResult
                    winner={store.battleWinner}
                    day={store.currentDay}
                    totalTime={store.battleRounds}
                    onNextDay={safeHandleNextDay}
                  />
                )}
              </AcBattleField>
            ) : (
              <>
                {/* ── 商店阶段：手牌 + 操作栏 ─────────────── */}
                <AcHandBoard
                  cards={store.handCards}
                  selectedIdx={store.selectedHandIdx}
                  onCardClick={handleCardClick}
                  onCardContextMenu={(idx) => handleCardCtx(idx)}
                  onCardDragStart={handleDragStart}
                  onCardDragOver={handleDragOver}
                  onCardDrop={handleDrop}
                  onShopDrop={(shopIdx, pos) => store.buyCardToPosition(shopIdx, pos)}
                  onWarehouseDrop={(whIdx, pos) => store.moveFromWarehouseToPosition(whIdx, pos)}
                />

                {/* 选中卡牌后的操作栏 */}
                {store.selectedHandIdx !== null && (
                  <div className="ac-card-actions">
                    <button className="ac-btn" onClick={moveToWarehouse}>↓ 放下牌</button>
                    <button className="ac-btn" onClick={safeHandleMerge}>✨ 合成</button>
                  </div>
                )}

                {/* 商店阶段：匹配对手 */}
                {store.phase === 'shop' && (
                  <div className="ac-phase-transition">
                    <button
                      className="ac-btn ac-btn--primary ac-btn--lg"
                      onClick={safeHandleMatch}
                      disabled={store.loading}
                    >
                      🔍 匹配对手
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        }
        rightPanel={
          <>
            {/* 窗口牌型预览 */}
            {store.handCards.some(Boolean) && (
              <AcHandPreview cards={store.handCards.filter(Boolean) as AcCard[]} />
            )}


            {/* Game Over */}
            {store.phase === 'gameover' && (
              <div className="ac-section ac-gameover-content">
                <h2>💀 游戏结束</h2>
                <p>存活 {store.currentDay} 天</p>
                <button
                  className="ac-btn ac-btn--primary"
                  onClick={() => {
                    localStorage.removeItem('ac_save_data');
                    window.location.reload();
                  }}
                >
                  🔄 重新开始
                </button>
              </div>
            )}
          </>
        }
      />

      {/* 右键菜单 */}
      {ctxMenu && (
        <AcContextMenu
          x={ctxMenu.x}
          y={ctxMenu.y}
          card={store.handCards[ctxMenu.cardIdx]!}
          isOnBoard={ctxMenu.isOnBoard}
          onSell={handleCtxSell}
          onMoveToWarehouse={handleCtxToWarehouse}
          onClose={() => setCtxMenu(null)}
        />
      )}

      {/* 确认弹窗 */}
      {confirmProps && (
        <AcConfirmModal
          title={confirmProps.title}
          message={confirmProps.message}
          confirmText={confirmProps.confirmText}
          cancelText={confirmProps.cancelText}
          onConfirm={confirmProps.onConfirm}
          onCancel={confirmProps.onCancel}
          visible
        />
      )}

      {/* 错误 Toast 提示 */}
      {store.error && (
        <div className="ac-toast" onClick={() => getState().setError(null)}>{store.error}</div>
      )}

      {/* 成功 Toast 通知 */}
      {store.toast && (
        <div className="ac-toast is-success" onClick={() => getState().setToast(null)}>
          {store.toast}
        </div>
      )}

      {/* Loading */}
      {store.loading && (
        <div className="ac-loading">⏳</div>
      )}

      {/* 失焦暂停提示 */}
      {!pageVisible && (
        <div className="ac-pause-overlay">
          <span className="ac-pause-overlay__text">⏸ 已暂停</span>
        </div>
      )}
    </>
  );
}
