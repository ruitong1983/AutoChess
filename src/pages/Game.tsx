/**
 * ♟️ 自走棋扑克模式 — 游戏主页面（重构版）
 *
 * 使用拆分的独立组件，三栏 PC 布局，图片卡牌渲染。
 * 游戏引擎层（纯函数）不动，只改表现层。
 */
import { useEffect, useCallback, useState } from 'react';
import type { BattleEvent, StateSnapshot } from '../types/golem.js';
import { useAutoChessStore, getMaxSlots } from '../stores/useAutoChessStore.js';
import { useAuthStore } from '../stores/useAuthStore.js';
import { AcGameLayout } from '../components/ac-layout/AcGameLayout.js';
import { AcTopBar } from '../components/ac-header/AcTopBar.js';
import { AcHandBoard } from '../components/ac-board/AcHandBoard.js';
import { AcShopPanel } from '../components/ac-shop/AcShopPanel.js';
import { AcBattleLoading } from '../components/ac-battle/AcBattleLoading.js';
import { AcBattleSettlement } from '../components/ac-battle/AcBattleSettlement.js';
import { AcBattleAnimator } from '../components/ac-battle/AcBattleAnimator.js';
import { AcBattleField } from '../components/ac-battle/AcBattleField.js';
import { AcCardSlot } from '../components/ac-card/AcCardSlot.js';
import { AcConfirmModal } from '../components/ac-card/AcConfirmModal.js';
import { AcCardDetail } from '../components/ac-card/AcCardDetail.js';
import { computeCardDetail } from '../utils/cardDetailCalculator.js';
import type { CardBattleDetail } from '../utils/cardDetailCalculator.js';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts.js';
import { useDragAndDrop } from '../hooks/useDragAndDrop.js';
import { useVisibility } from '../hooks/useVisibility.js';
import { useGameAction } from '../hooks/useGameAction.js';
import { preloadCardImages } from '../services/asset-preloader.js';
import type { OwnedCardInfo } from '../types/protocol.js';
import { fetchShop, matchOpponent, runBattle } from '../services/api.js';
import { centerPadSlots } from '../utils/padSlots.js';
import '../styles/game.scss';

export default function GamePage() {
  const store = useAutoChessStore();
  const getState = useAutoChessStore.getState;
  const authUser = useAuthStore(s => s.user);
  const playerName = authUser?.username ?? '玩家';

  // ─── 战斗回放状态 ──────────────────────────────
  const [battleEvents, setBattleEvents] = useState<BattleEvent[] | null>(null);
  const [battleStates, setBattleStates] = useState<StateSnapshot[]>([]);
  const [totalBattleTime, setTotalBattleTime] = useState(0);

  // ─── 战斗 UI 阶段 ─────────────────────────────
  const [battlePhase, setBattlePhase] = useState<'idle' | 'loading' | 'replaying' | 'settle'>('idle');

  // ─── 商店/仓库视图切换 ────────────────────────────
  const [showWarehouse, setShowWarehouse] = useState(false);

  // ─── 仓库拖拽状态（手牌→仓库）────────────────────
  const [warehouseDragOver, setWarehouseDragOver] = useState(false);

  /** 仓库容器拖拽悬停 — 允许手牌拖入 */
  const handleWarehouseDragOver = useCallback((e: React.DragEvent) => {
    const types = e.dataTransfer.types;
    if (types && Array.from(types).includes('text/plain')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      setWarehouseDragOver(true);
    }
  }, []);

  const handleWarehouseDragLeave = useCallback((e: React.DragEvent) => {
    if (e.currentTarget === e.target) {
      setWarehouseDragOver(false);
    }
  }, []);

  /** 仓库容器丢弃 — 从手牌拖入仓库 */
  const handleWarehouseDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setWarehouseDragOver(false);
    const handIdx = e.dataTransfer.getData('text/plain');
    if (handIdx !== '') {
      getState().moveToWarehouse(parseInt(handIdx, 10));
    }
  }, []);

  /** 仓库卡牌拖拽开始 — 拖入手牌区 */
  const handleWarehouseCardDragStart = useCallback((idx: number, e: React.DragEvent) => {
    e.dataTransfer.setData('warehouse-move', String(idx));
    e.dataTransfer.effectAllowed = 'move';
  }, []);

  // ─── 卡牌详情弹出面板状态 ──────────────────────────
  const [cardDetail, setCardDetail] = useState<{
    detail: CardBattleDetail;
    x: number; y: number;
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

  /** 构建玩家已有卡牌摘要（棋盘 + 仓库） */
  function getOwnedCards(): OwnedCardInfo[] {
    const s = useAutoChessStore.getState();
    const cards: OwnedCardInfo[] = [];
    for (const c of s.handCards) {
      if (c) cards.push(c); // AcCard 满足 OwnedCardInfo 结构
    }
    for (const c of s.warehouseCards) {
      cards.push(c);
    }
    return cards;
  }

  const handleFetchShop = useCallback(async (day: number) => {
    try {
      const data = await fetchShop(day, getOwnedCards());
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

  const handleStartBattle = useCallback(async () => {
    // 清理上一次战斗的回放状态
    setBattleEvents(null);
    setBattleStates([]);
    setBattlePhase('loading');

    const loadingStart = Date.now();

    try {
      // 第一步：匹配对手
      const matchData = await matchOpponent({
        playerId: 'p_' + Date.now(),
        day: getState().currentDay,
      });
      getState().setOpponent(matchData.opponent);

      // 第二步：立即开战（居中补齐对手手牌到 9 槽，与棋盘解锁布局一致）
      const handCards = getState().handCards;
      const oppMaxSlots = getMaxSlots(matchData.opponent.day);
      const opponentCards = centerPadSlots(matchData.opponent.handCards, oppMaxSlots);
      const data = await runBattle({
        playerCards: handCards,
        opponentCards,
      });
      getState().setBattleResult(
        data.battleResult.winner,
        data.battleResult.totalTime,
        data.battleResult.playerFinalHp,
        data.battleResult.opponentFinalHp,
      );
      if (data.battleResult.winner === 'player') {
        getState().incrementWins();
        // 累计 10 胜 → 通关（战斗回放照常播放，结算时展示通关画面）
        if (getState().totalWins >= 10) {
          useAutoChessStore.setState({ isVictory: true });
        }
      } else {
        const newHp = getState().playerHp - getState().currentDay;
        if (newHp <= 0) { getState().setPhase('gameover'); setBattlePhase('idle'); return; }
        useAutoChessStore.setState({ playerHp: newHp });
      }
      setBattleEvents(data.battleResult.events);
      setBattleStates(data.battleResult.states);
      setTotalBattleTime(data.battleResult.totalTime);

      // 最少显示 1.5s 加载画面
      const elapsed = Date.now() - loadingStart;
      const remaining = Math.max(0, 1500 - elapsed);
      if (remaining > 0) {
        await new Promise(r => setTimeout(r, remaining));
      }
      setBattlePhase('replaying');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '匹配/战斗失败';
      getState().setError(msg);
      setBattlePhase('idle');
    }
  }, []);

  /** 战斗回放结束 → 显示结算画面 */
  const handleReplayComplete = useCallback(() => {
    setBattlePhase('settle');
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
      const data = await fetchShop(s.currentDay, getOwnedCards());
      getState().setShopItems(data.items);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '刷新商店失败';
      getState().setError(msg);
    }
  }, []);

  const handleNextDay = useCallback(async () => {
    if (getState().isVictory) return;
    setBattlePhase('idle');
    setBattleEvents(null);
    setBattleStates([]);
    getState().advanceDay();
    try {
      const data = await fetchShop(getState().currentDay, getOwnedCards());
      getState().setShopItems(data.items);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '获取商店失败';
      getState().setError(msg);
    }
  }, []);

  const moveToWarehouse = useCallback(() => {
    const s = getState();
    if (s.selectedHandIdx !== null) {
      s.moveToWarehouse(s.selectedHandIdx);
      s.setSelectedHandIdx(null);
    }
  }, []);

  // ─── 防抖包装（防止快速点击/快捷键连发）─────────
  const safeHandleStartBattle = useGameAction('match', handleStartBattle);
  const safeHandleRefresh = useGameAction('refresh', handleRefresh);
  const safeHandleNextDay = useGameAction('nextDay', handleNextDay);
  const safeHandleMerge = useGameAction('merge', handleMerge);

  // ─── 拖拽 ─────────────────────────────────────────

  const swapCards = useCallback((idx1: number, idx2: number) => {
    getState().swapHandCards(idx1, idx2);
  }, []);

  const { handleDragStart, handleDragOver, handleDrop } = useDragAndDrop(swapCards);

  // ─── 页面可见性 ─────────────────────────────────
  const pageVisible = useVisibility();

  // ─── 卡牌详情（右键打开） ─────────────────────────

  const handleCardDetail = useCallback((idx: number) => {
    const s = getState();
    const card = s.handCards[idx];
    if (!card) return;
    const detail = computeCardDetail(s.handCards, idx);
    if (!detail) return;
    const rect = document.querySelector(`[data-index="${idx}"]`)?.getBoundingClientRect();
    const x = rect ? rect.right + 8 : 200;
    const y = rect ? Math.max(10, rect.top - 20) : 200;
    setCardDetail({ detail, x, y });
  }, []);

  // ─── 键盘快捷键 ───────────────────────────────────

  useKeyboardShortcuts({
    onRefresh: store.phase === 'shop' && battlePhase === 'idle' ? safeHandleRefresh : undefined,
    onMatchOrBattle: store.phase === 'shop' && battlePhase === 'idle' ? safeHandleStartBattle : undefined,
    onMerge: store.selectedHandIdx !== null ? safeHandleMerge : undefined,
    onMoveToWarehouse: store.selectedHandIdx !== null ? moveToWarehouse : undefined,
    onNextDay: store.battleWinner && !store.isVictory && battlePhase !== 'replaying' ? safeHandleNextDay : undefined,
    onSelectCard: (idx) => {
      if (idx >= 0 && idx < getMaxSlots(store.currentDay) && store.handCards[idx] !== null) handleCardClick(idx);
    },
    onEscape: () => {
      getState().setSelectedHandIdx(null);
      setCardDetail(null);
    },
  });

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
            totalWins={store.totalWins}
            showMatch={store.phase === 'shop' && battlePhase === 'idle'}
            onMatch={safeHandleStartBattle}
          />
        }
        leftPanel={
          battlePhase === 'settle' && store.battleWinner ? (
            <AcBattleSettlement
              winner={store.battleWinner}
              events={battleEvents ?? []}
              totalTime={store.battleRounds}
              playerCards={store.handCards}
              day={store.currentDay}
              totalWins={store.totalWins}
              isVictory={store.isVictory}
              onNextDay={safeHandleNextDay}
            />
          ) : (
            <div className="ac-left__inner">
              <div className="ac-left__spacer" />
              <button
                className={`ac-btn ac-btn--primary ac-btn--lg ${showWarehouse ? 'is-active' : ''}`}
                onClick={() => setShowWarehouse(v => !v)}
                style={{ width: '100%' }}
              >
                📦 {showWarehouse ? '商店' : '仓库'}
              </button>
            </div>
          )
        }
        centerPanel={
          <>
            {/* ── VS 加载画面 ────────────────────────── */}
            {battlePhase === 'loading' && store.opponent ? (
              <AcBattleLoading
                playerName={playerName}
                playerCards={store.handCards}
                playerHp={store.playerHp}
                opponent={store.opponent}
                opponentHp={20}
                maxHp={20}
              />
            ) : battlePhase === 'replaying' && store.opponent ? (
              /* ── 战斗回放动画 ────────────────────── */
              <AcBattleAnimator
                opponent={store.opponent}
                playerCards={store.handCards}
                events={battleEvents!}
                states={battleStates}
                totalTime={totalBattleTime}
                maxHp={300}
                playerName={playerName}
                onComplete={handleReplayComplete}
              />
            ) : battlePhase === 'settle' && store.opponent ? (
              /* ── 结算 — 展示对局阵容 ────────────── */
              <AcBattleField
                opponent={store.opponent}
                playerCards={store.handCards}
                selectedIdx={null}
                onCardClick={() => {}}
                playerHp={store.battlePlayerHp}
                opponentHp={store.battleOpponentHp}
                maxHp={300}
                playerName={playerName}
              />
            ) : (
              <div className="ac-center__shop-layout">
                {/* ── 上半：商店/仓库 ──────────────────── */}
                <div className="ac-center__shop-area">
                  {store.phase === 'shop' && !showWarehouse && store.shopItems && (
                    <AcShopPanel
                      items={store.shopItems}
                      gold={store.gold}
                      onBuy={(i) => store.buyCard(i)}
                      onRefresh={safeHandleRefresh}
                      onSellFromHand={(handIdx) => store.sellCard(handIdx, false)}
                      onSellFromWarehouse={(whIdx) => store.sellCard(whIdx, true)}
                    />
                  )}
                  {store.phase === 'shop' && showWarehouse && (
                    <div
                      className={`ac-section ac-warehouse-strip ${warehouseDragOver ? 'is-drag-over' : ''}`}
                      onDragOver={handleWarehouseDragOver}
                      onDragLeave={handleWarehouseDragLeave}
                      onDrop={handleWarehouseDrop}
                    >
                      <div className="ac-section__title">
                        📦 仓库 ({store.warehouseCards.length}/5)
                        <span style={{ flex: 1 }} />
                        <span className="ac-btn ac-btn--small" style={{ opacity: 0, pointerEvents: 'none' }}> </span>
                      </div>
                      <div className="ac-shop__items">
                        {store.warehouseCards.map((card, i) => (
                          <div key={`ws-${card.id}-${i}`} className="ac-shop__item">
                            <div className="ac-shop__card" onClick={() => store.moveToHand(i)}>
                              <AcCardSlot
                                card={card}
                                onDragStart={(e) => handleWarehouseCardDragStart(i, e)}
                              />
                            </div>
                            <span className="ac-shop__price">&nbsp;</span>
                          </div>
                        ))}
                        {Array.from({ length: 5 - store.warehouseCards.length }).map((_, i) => (
                          <div key={`we-${i}`} className="ac-shop__item">
                            <div className="ac-shop__card ac-shop__card--empty" />
                            <span className="ac-shop__price">&nbsp;</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* ── 下半：9 格棋盘 ───────────────────── */}
                <div className="ac-center__board-area">
                  <AcHandBoard
                    cards={store.handCards}
                    selectedIdx={store.selectedHandIdx}
                    maxSlots={getMaxSlots(store.currentDay)}
                    onCardClick={handleCardClick}
                    onCardDetail={handleCardDetail}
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
                </div>
              </div>
            )}
          </>
        }
      />

      {/* 卡牌详情面板（右键打开） */}
      {cardDetail && (
        <AcCardDetail
          detail={cardDetail.detail}
          x={cardDetail.x}
          y={cardDetail.y}
          onClose={() => setCardDetail(null)}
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
