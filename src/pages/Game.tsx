/**
 * ♟️ 自走棋扑克模式 — 游戏主页面（重构版）
 *
 * 使用拆分的独立组件，三栏 PC 布局，图片卡牌渲染。
 * 游戏引擎层（纯函数）不动，只改表现层。
 */
import { useEffect, useCallback, useState } from 'react';
import gsap from 'gsap';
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
import { useCardFlyAnimation, cleanupAllFlyCards } from '../hooks/useCardFlyAnimation.js';
import { spawnGoldFloat } from '../hooks/useGoldFloatAnimation.js';
import type { OwnedCardInfo, ShopType } from '../types/protocol.js';
import type { AcCard } from '../types/card.js';
import { fetchShopOptions, fetchShopGenerate, fetchExtract, fetchFuse, matchOpponent, runBattle } from '../services/api.js';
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

  // ─── 萃取/融合 状态 ─────────────────────────────
  const [extractResult, setExtractResult] = useState<AcCard[] | null>(null);
  const [fuseResult, setFuseResult] = useState<AcCard[] | null>(null);
  const [isTransforming, setIsTransforming] = useState(false);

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

  // ─── 卡牌飞行入场动画 ──────────────────────────
  const { cleanup: cleanupFly } = useCardFlyAnimation();

  /** 获取卡牌图片 URL */
  const getCardImageUrl = useCallback((card: { suit: string; number: number }): string => {
    const numMap: Record<number, string> = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
    const numStr = numMap[card.number] ?? String(card.number);
    const suitMap: Record<string, string> = { heart: 'hearts', diamond: 'diamonds', spade: 'spades', club: 'clubs' };
    return `/assets/images/cards/${numStr}_${suitMap[card.suit]}.png`;
  }, []);

  /** 带飞行动画的购买 */
  const handleBuyCard = useCallback((itemIdx: number) => {
    const s = getState();
    const shopItem = s.shopItems?.[itemIdx];
    if (!shopItem) return;
    if (s.gold < shopItem.price) return;

    // 1. 捕获商店卡牌位置
    const shopCards = document.querySelectorAll<HTMLElement>('.ac-shop__card');
    const fromEl = shopCards[itemIdx];
    const fromRect = fromEl?.getBoundingClientRect();

    // 2. 执行购买（状态同步更新）
    const success = s.buyCard(itemIdx);
    if (!success) return;

    // 3. 金币飘字（从商店卡牌位置）
    if (fromRect) {
      spawnGoldFloat(fromRect.left, fromRect.top - 10, shopItem.price, 'spend');
    }

    // 4. 浮动卡牌飞向目标
    const imgUrl = getCardImageUrl(shopItem.card);
    requestAnimationFrame(() => {
      // 目标：棋盘或仓库
      const newCardInBoard = document.querySelector<HTMLElement>(
        '.ac-hand-board__grid .ac-card'
      );
      if (newCardInBoard && fromRect) {
        const boardRect = newCardInBoard.getBoundingClientRect();
        flyCardFromTo(fromRect, boardRect, imgUrl);
      } else {
        // 可能进了仓库
        const warehouseCards = document.querySelectorAll<HTMLElement>(
          '.ac-warehouse .ac-card, .ac-warehouse-strip .ac-card'
        );
        const lastCard = warehouseCards[warehouseCards.length - 1];
        if (lastCard && fromRect) {
          const whRect = lastCard.getBoundingClientRect();
          flyCardFromTo(fromRect, whRect, imgUrl);
        }
      }
    });
  }, [store, getCardImageUrl]);

  /** 在 from→to 之间飞行卡牌 */
  const flyCardFromTo = useCallback((
    from: DOMRect,
    to: DOMRect,
    imgUrl: string,
    onLand?: () => void,
  ) => {
    // 创建浮动覆盖层
    const container = document.createElement('div');
    container.className = 'ac-fly-container';
    container.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:300;overflow:hidden;';
    document.body.appendChild(container);

    const el = document.createElement('div');
    el.className = 'ac-fly-card';
    el.innerHTML = `<img src="${imgUrl}" class="ac-fly-card__img" />`;
    el.style.left = `${from.left}px`;
    el.style.top = `${from.top}px`;
    el.style.width = `${from.width}px`;
    el.style.height = `${from.height}px`;
    container.appendChild(el);

    const dx = to.left - from.left;
    const dy = to.top - from.top;
    const arcHeight = -Math.max(40, Math.abs(dy) * 0.5);
    const duration = 0.35 + Math.abs(dx) / 1500;

    const tl = gsap.timeline({
      onComplete: () => {
        container.remove();
        onLand?.();
      },
    });

    tl.to(el, {
      x: dx, y: dy,
      duration,
      ease: 'power2.in',
      onUpdate: function () {
        const p = this.progress();
        const arcY = Math.sin(p * Math.PI) * (-arcHeight);
        const scale = 1 - p * 0.15;
        el.style.transform = `translateY(${arcY}px) scale(${scale})`;
      },
    })
    .to(el, { scale: 1.08, duration: 0.08, ease: 'power2.out' })
    .to(el, { scale: 0.98, duration: 0.06, ease: 'power1.in' })
    .to(el, { scale: 1, duration: 0.08, ease: 'back.out(2)' });
  }, []);

  /** 合成升星动画 */
  const handleMergeWithAnim = useCallback(async () => {
    const s = getState();
    if (s.selectedHandIdx === null) return;
    const card1 = s.handCards[s.selectedHandIdx];
    if (!card1) return;
    const otherIdx = s.handCards.findIndex((c, i) =>
      c && i !== s.selectedHandIdx && c.suit === card1.suit &&
      c.number === card1.number && c.rank === card1.rank
    );
    if (otherIdx === -1) { s.setError('需要两张同花色同数值同星级'); return; }

    // 捕获被合成牌位置
    const slots = document.querySelectorAll<HTMLElement>('.ac-hand-board__grid [data-index] .ac-card');
    const cardEl1 = slots[s.selectedHandIdx];
    const cardEl2 = slots[otherIdx];
    const rect1 = cardEl1?.getBoundingClientRect();
    const rect2 = cardEl2?.getBoundingClientRect();

    // 执行合成
    if (!s.mergeCards(s.selectedHandIdx, otherIdx)) {
      s.setError('合成失败：金币不足或已达最高星');
      return;
    }
    s.setSelectedHandIdx(null);

    // GSAP 升星动画
    requestAnimationFrame(() => {
      const mergedSlot = document.querySelector<HTMLElement>('.ac-hand-board__grid .ac-card');
      if (!mergedSlot) return;

      if (rect1 && rect2) {
        // 被合成卡粒子消散
        [rect1, rect2].forEach(rect => {
          const ghost = document.createElement('div');
          ghost.className = 'ac-fly-card';
          ghost.style.cssText = `
            position:fixed; left:${rect.left}px; top:${rect.top}px;
            width:${rect.width}px; height:${rect.height}px;
            border-radius:10px; pointer-events:none; z-index:300;
            background: var(--color-surface);
            border: 2px solid var(--color-gold);
          `;
          document.body.appendChild(ghost);
          gsap.to(ghost, {
            scale: 1.3, opacity: 0, rotation: 20 + Math.random() * 30,
            duration: 0.35, ease: 'power2.in',
            onComplete: () => ghost.remove(),
          });
        });
      }

      // 合并后卡牌弹入
      gsap.fromTo(mergedSlot,
        { scale: 0.3, opacity: 0, filter: 'brightness(2.5)' },
        {
          scale: 1.15, opacity: 1,
          duration: 0.25, ease: 'back.out(2.5)',
          onComplete: () => {
            gsap.to(mergedSlot, {
              scale: 1, filter: 'brightness(1)',
              duration: 0.15, ease: 'power2.out',
            });
          },
        }
      );

      // 金色辉光爆发
      const goldBurst = document.createElement('div');
      goldBurst.style.cssText = `
        position:fixed; pointer-events:none; z-index:299;
        left:50%; top:50%;
        width:0; height:0;
        box-shadow: 0 0 120px 60px rgba(251, 191, 36, 0.4);
        border-radius:50%;
        transform:translate(-50%,-50%);
      `;
      document.body.appendChild(goldBurst);
      gsap.to(goldBurst, {
        width: 300, height: 300,
        opacity: 0,
        duration: 0.6, ease: 'power2.out',
        onComplete: () => goldBurst.remove(),
      });

      // 金币飘字
      spawnGoldFloat(window.innerWidth / 2, window.innerHeight / 2 - 60, 0, 'earn');
    });
  }, [store, getState, getCardImageUrl]);

  // 阶段切换时清理飞行卡牌
  useEffect(() => {
    return () => { cleanupFly(); cleanupAllFlyCards(); };
  }, [cleanupFly]);

  // battlePhase 改变时清理飞行卡牌
  useEffect(() => {
    cleanupFly();
    cleanupAllFlyCards();
  }, [battlePhase, cleanupFly]);

  // ─── 商店多店型系统 ──────────────────────────────

  const handleFetchShopOptions = useCallback(async (day: number) => {
    try {
      const data = await fetchShopOptions(day);
      getState().setShopOptions(data.options);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '获取商店选项失败';
      getState().setError(msg);
    }
  }, []);

  const handleSelectShop = useCallback(async (type: ShopType) => {
    const s = getState();
    getState().setShopType(type);
    // 服务店（萃取/融合）不需要生成商品牌
    if (type === 'extract' || type === 'fuse') {
      getState().setPhase('shop');
      return;
    }
    try {
      const data = await fetchShopGenerate(s.currentDay, type, getOwnedCards());
      getState().setShopItems(data.items);
      getState().setPhase('shop');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '获取商店失败';
      getState().setError(msg);
    }
  }, []);

  const handleRefreshShop = useCallback(async () => {
    const s = getState();
    if (s.gold < 2) return;
    if (s.hasRefreshedToday || !s.shopType) return;
    getState().setGold(s.gold - 2);
    getState().setHasRefreshedToday(true);
    try {
      const data = await fetchShopGenerate(s.currentDay, s.shopType, getOwnedCards(), true);
      getState().setShopItems(data.items);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '刷新商店失败';
      getState().setError(msg);
    }
  }, []);

  const handleLeaveShop = useCallback(() => {
    setExtractResult(null);
    setFuseResult(null);
    getState().leaveShop();
  }, []);

  // ─── 萃取/融合 操作 ─────────────────────────────

  /** 从手牌或仓库中移除指定 ID 的卡牌（以最新 state 为准） */
  const removeCardById = useCallback((cardId: string) => {
    const s = useAutoChessStore.getState();
    const handIdx = s.handCards.findIndex(c => c?.id === cardId);
    if (handIdx !== -1) {
      const newHand = [...s.handCards];
      newHand[handIdx] = null;
      useAutoChessStore.setState({ handCards: newHand });
      return true;
    }
    const whIdx = s.warehouseCards.findIndex(c => c.id === cardId);
    if (whIdx !== -1) {
      const newWh = s.warehouseCards.filter((_, i) => i !== whIdx);
      useAutoChessStore.setState({ warehouseCards: newWh });
      return true;
    }
    return false;
  }, []);

  /** 将卡牌放入玩家的手牌或仓库 */
  const addCardToPlayer = useCallback((card: AcCard) => {
    const s = useAutoChessStore.getState();
    // 先尝试放入手牌空位
    const emptyHandIdx = s.handCards.findIndex(c => c === null);
    if (emptyHandIdx !== -1) {
      const newHand = [...s.handCards];
      newHand[emptyHandIdx] = card;
      useAutoChessStore.setState({ handCards: newHand });
      return true;
    }
    // 手牌满则放入仓库
    if (s.warehouseCards.length < 5) {
      useAutoChessStore.setState({ warehouseCards: [...s.warehouseCards, card] });
      return true;
    }
    return false;
  }, []);

  /** 萃取操作 */
  const handleExtract = useCallback(async (card: AcCard) => {
    const s = useAutoChessStore.getState();
    setIsTransforming(true);
    try {
      const result = await fetchExtract({ card, ownedCards: getOwnedCards() });
      // 扣除金币
      const fee = card.rank;
      useAutoChessStore.setState({ gold: s.gold - fee });
      // 移除原卡
      removeCardById(card.id);
      // 展示结果
      setExtractResult([result.cardA, result.cardB]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '萃取失败';
      useAutoChessStore.getState().setError(msg);
    } finally {
      setIsTransforming(false);
    }
  }, [removeCardById]);

  /** 融合操作 */
  const handleFuse = useCallback(async (cardA: AcCard, cardB: AcCard) => {
    const s = useAutoChessStore.getState();
    setIsTransforming(true);
    try {
      const result = await fetchFuse({ cardA, cardB, ownedCards: getOwnedCards() });
      // 扣除金币
      const fee = cardA.rank * 2;
      useAutoChessStore.setState({ gold: s.gold - fee });
      // 移除两张原卡
      removeCardById(cardA.id);
      removeCardById(cardB.id);
      // 展示结果
      setFuseResult(result ? [result.card] : null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '融合失败';
      useAutoChessStore.getState().setError(msg);
    } finally {
      setIsTransforming(false);
    }
  }, [removeCardById]);

  /** 领取萃取结果卡 */
  const handleTakeExtractResult = useCallback((idx: number) => {
    if (!extractResult) return;
    const card = extractResult[idx];
    if (addCardToPlayer(card)) {
      setExtractResult(null);
      getState().leaveShop();
    } else {
      getState().setError('没有空位');
    }
  }, [extractResult, addCardToPlayer]);

  /** 领取融合结果卡 */
  const handleTakeFuseResult = useCallback((idx: number) => {
    if (!fuseResult) return;
    const card = fuseResult[idx];
    if (addCardToPlayer(card)) {
      setFuseResult(null);
      getState().leaveShop();
    } else {
      getState().setError('没有空位');
    }
  }, [fuseResult, addCardToPlayer]);

  // ─── 存档检测 ──────────────────────────────────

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
          handleFetchShopOptions(day);
        },
        onCancel: () => {
          setConfirmProps(null);
          getState().resetGame();
          handleFetchShopOptions(1);
        },
      });
    } else {
      handleFetchShopOptions(s.currentDay);
    }
  }, []);

  // 阶段流检测：shop 阶段但无商品时触发 fetch
  useEffect(() => {
    const s = getState();
    if (s.phase === 'shop' && s.shopType !== null && s.shopItems === null) {
      handleSelectShop(s.shopType);
    }
  }, [store.phase, store.shopType]);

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


  /** 出售动画：缩小消散 → 金币飘字 */
  const handleSellWithAnim = useCallback((idx: number, fromWarehouse: boolean) => {
    const s = getState();
    const card = fromWarehouse ? s.warehouseCards[idx] : s.handCards[idx];
    if (!card) return;
    const imgUrl = getCardImageUrl(card);
    const sellPrice = Math.floor((3 * card.rank) / 2);

    // 捕获卡牌 DOM 位置
    const selector = fromWarehouse
      ? `.ac-warehouse .ac-card:nth-child(${idx + 1}), .ac-warehouse-strip .ac-card:nth-child(${idx + 1})`
      : `.ac-hand-board__grid [data-index="${idx}"] .ac-card`;
    const cardEl = document.querySelector<HTMLElement>(selector);
    const rect = cardEl?.getBoundingClientRect();

    // 执行出售（状态同步更新）
    s.sellCard(idx, fromWarehouse);

    // 消散动画
    if (rect) {
      const ghost = document.createElement('div');
      ghost.className = 'ac-fly-card';
      ghost.innerHTML = `<img src="${imgUrl}" class="ac-fly-card__img" />`;
      ghost.style.cssText = `position:fixed; left:${rect.left}px; top:${rect.top}px; width:${rect.width}px; height:${rect.height}px; border-radius:10px; pointer-events:none; z-index:300;`;
      document.body.appendChild(ghost);

      gsap.to(ghost, {
        scale: 0.4, opacity: 0, rotation: -15 + Math.random() * 30, y: -30,
        duration: 0.3, ease: 'power2.in',
        onComplete: () => ghost.remove(),
      });

      spawnGoldFloat(rect.left + rect.width / 2, rect.top, sellPrice, 'earn');
    }
  }, [getCardImageUrl]);

  const handleNextDay = useCallback(async () => {
    if (getState().isVictory) return;
    setBattlePhase('idle');
    setBattleEvents(null);
    setBattleStates([]);
    getState().advanceDay();
    try {
      await handleFetchShopOptions(getState().currentDay);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '获取商店选项失败';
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
  const safeHandleRefresh = useGameAction('refresh', handleRefreshShop);
  const safeHandleNextDay = useGameAction('nextDay', handleNextDay);
  const safeHandleMerge = useGameAction('merge', handleMergeWithAnim);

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
    onMatchOrBattle: store.phase === 'preparation' && battlePhase === 'idle' ? safeHandleStartBattle : undefined,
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
              <div className="ac-phase-wrap" key="phase-loading">
              <AcBattleLoading
                playerName={playerName}
                playerCards={store.handCards}
                playerHp={store.playerHp}
                opponent={store.opponent}
                opponentHp={20}
                maxHp={20}
              />
              </div>
            ) : battlePhase === 'replaying' && store.opponent ? (
              /* ── 战斗回放动画 ────────────────────── */
              <div className="ac-phase-wrap" key="phase-replaying">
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
              </div>
            ) : battlePhase === 'settle' && store.opponent ? (
              /* ── 结算 — 展示对局阵容 ────────────── */
              <div className="ac-phase-wrap" key="phase-settle">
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
              </div>
            ) : (
              <div className="ac-phase-wrap" key="phase-shop">
                <div className="ac-center__shop-layout">
                  {/* ── 上半：商店/仓库 ──────────────────── */}
                  <div className="ac-center__shop-area">
                  {store.phase === 'shop-choice' && !showWarehouse && (
                    <AcShopPanel
                      items={[]}
                      gold={store.gold}
                      shopType={null}
                      shopOptions={store.shopOptions}
                      eventsRemaining={store.eventsRemaining}
                      onSelectShop={handleSelectShop}
                      onBuy={() => {}}
                      onRefresh={() => {}}
                      onLeaveShop={() => {}}
                    />
                  )}
                  {store.phase === 'shop' && !showWarehouse && (
                    <AcShopPanel
                      items={store.shopItems ?? []}
                      gold={store.gold}
                      shopType={store.shopType}
                      shopOptions={null}
                      eventsRemaining={store.eventsRemaining}
                      hasRefreshedToday={store.hasRefreshedToday}
                      onSelectShop={handleSelectShop}
                      onBuy={(i) => handleBuyCard(i)}
                      onRefresh={safeHandleRefresh}
                      onLeaveShop={handleLeaveShop}
                      onSellFromHand={(handIdx) => handleSellWithAnim(handIdx, false)}
                      onSellFromWarehouse={(whIdx) => handleSellWithAnim(whIdx, true)}
                      // 萃取/融合
                      handCards={store.handCards}
                      warehouseCards={store.warehouseCards}
                      onExtract={handleExtract}
                      onFuse={handleFuse}
                      isTransforming={isTransforming}
                      resultCards={extractResult ?? fuseResult ?? undefined}
                      onTakeResult={
                        store.shopType === 'extract' ? handleTakeExtractResult
                        : store.shopType === 'fuse' ? handleTakeFuseResult
                        : undefined
                      }
                    />
                  )}
                  {store.phase === 'preparation' && !showWarehouse && (
                    <AcShopPanel
                      items={store.shopItems ?? []}
                      gold={store.gold}
                      shopType={store.shopType}
                      shopOptions={null}
                      eventsRemaining={store.eventsRemaining}
                      hasRefreshedToday={store.hasRefreshedToday}
                      onSelectShop={handleSelectShop}
                      onBuy={(i) => handleBuyCard(i)}
                      onRefresh={undefined}
                      onLeaveShop={undefined}
                      onMatch={battlePhase === 'idle' ? safeHandleStartBattle : undefined}
                      onSellFromHand={(handIdx) => handleSellWithAnim(handIdx, false)}
                      onSellFromWarehouse={(whIdx) => handleSellWithAnim(whIdx, true)}
                    />
                  )}
                  {(store.phase === 'shop' || store.phase === 'preparation') && showWarehouse && (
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
