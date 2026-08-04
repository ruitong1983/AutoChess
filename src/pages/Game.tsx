/**
 * ♟️ 自走棋扑克模式 — 游戏主页面（重构版）
 *
 * 使用拆分的独立组件，三栏 PC 布局，图片卡牌渲染。
 * 游戏引擎层（纯函数）不动，只改表现层。
 */
import { useEffect, useCallback, useState, useMemo, useRef } from 'react';
import gsap from 'gsap';
import type { BattleEvent, StateSnapshot } from '../types/golem.js';
import { useAutoChessStore, getMaxSlots, findOpenSlot } from '../stores/useAutoChessStore.js';
import { useAuthStore } from '../stores/useAuthStore.js';
import { AcGameLayout } from '../components/ac-layout/AcGameLayout.js';
import { AcTopBar } from '../components/ac-header/AcTopBar.js';
import { AcHandBoard } from '../components/ac-board/AcHandBoard.js';
import { AcShopPanel } from '../components/ac-shop/AcShopPanel.js';
import { AcBattleLoading } from '../components/ac-battle/AcBattleLoading.js';
import { AcBattleSettlement, computePerCardStats } from '../components/ac-battle/AcBattleSettlement.js';
import { AcBattleAnimator } from '../components/ac-battle/AcBattleAnimator.js';
import { AcBattleField } from '../components/ac-battle/AcBattleField.js';
import { AcSynergyPanel } from '../components/ac-synergy/AcSynergyPanel.js';
import { AcWarehousePanel } from '../components/ac-warehouse/AcWarehousePanel.js';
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
import { SoundManager } from '../services/sound/SoundManager.js';
import { resolvePhaseBGM } from '../services/sound/SoundConfig.js';
import { subscribeToStoreSounds } from '../services/sound/subscribeSound.js';
import { useCardFlyAnimation, cleanupAllFlyCards } from '../hooks/useCardFlyAnimation.js';
import { spawnGoldFloat } from '../hooks/useGoldFloatAnimation.js';
import type { EventType, EventExecuteResponse, OwnedCardInfo, ShopType } from '../types/protocol.js';
import type { AcCard } from '../types/card.js';
import { AcRank } from '../types/card.js';
import { AcPhaseOverlay } from '../components/ac-phase/AcPhaseOverlay.js';
import { fetchShopOptions, fetchShopGenerate, fetchExtract, fetchFuse, recolorCard, repointCard, matchOpponent, runBattle, saveSnapshot, completeGame, fetchRankStats, fetchEventChoice, fetchExecuteEvent } from '../services/api.js';
import { gameLogger, formatCard } from '../services/GameLogger.js';
import { centerPadSlots } from '../utils/padSlots.js';
import { calcArcY, calcArcScale } from '../utils/animation.js';
import { AcHeroSelect } from '../components/ac-hero/AcHeroSelect.js';
import { AcLeaderboard } from '../components/ac-rank/AcLeaderboard.js';
import { HEROES } from '../config/heroes.js';
import '../styles/game.scss';

export default function GamePage() {
  // 精准订阅：每个字段独立 selector，避免任意 store 变更都触发整棵页面树重渲染
  const phase = useAutoChessStore(s => s.phase);
  const eventsRemaining = useAutoChessStore(s => s.eventsRemaining);
  const heroId = useAutoChessStore(s => s.heroId);
  const hasSave = useAutoChessStore(s => s.hasSave);
  const handCards = useAutoChessStore(s => s.handCards);
  const opponent = useAutoChessStore(s => s.opponent);
  const shopType = useAutoChessStore(s => s.shopType);
  const selectedHandIdx = useAutoChessStore(s => s.selectedHandIdx);
  const battleWinner = useAutoChessStore(s => s.battleWinner);
  const isVictory = useAutoChessStore(s => s.isVictory);
  const currentDay = useAutoChessStore(s => s.currentDay);
  const toast = useAutoChessStore(s => s.toast);
  const battlePlayerHp = useAutoChessStore(s => s.battlePlayerHp);
  const battleOpponentHp = useAutoChessStore(s => s.battleOpponentHp);
  const totalWins = useAutoChessStore(s => s.totalWins);
  const playerRank = useAutoChessStore(s => s.playerRank);
  const gold = useAutoChessStore(s => s.gold);
  const playerHp = useAutoChessStore(s => s.playerHp);
  const activeSynergies = useAutoChessStore(s => s.activeSynergies);
  const warehouseCards = useAutoChessStore(s => s.warehouseCards);
  const shopItems = useAutoChessStore(s => s.shopItems);
  const shopOptions = useAutoChessStore(s => s.shopOptions);
  const eventChoice = useAutoChessStore(s => s.eventChoice);
  const error = useAutoChessStore(s => s.error);
  const loading = useAutoChessStore(s => s.loading);
  const hasRefreshedToday = useAutoChessStore(s => s.hasRefreshedToday);
  const getState = useAutoChessStore.getState;
  const authUser = useAuthStore(s => s.user);
  const playerName = authUser?.username ?? '玩家';
  const pid = authUser?.id ?? authUser?.username ?? 'anonymous';

  // 加载玩家天梯信息
  useEffect(() => {
    fetchRankStats(pid)
      .then(stats => {
        getState().setPlayerRank({
          oldElo: stats.elo,
          newElo: stats.elo,
          change: 0,
          tier: stats.tier,
          level: stats.level,
        });
      })
      .catch(() => {
        // 首次游玩，还没有 ELO 记录，忽略
      });
  }, []);

  // ─── 战斗回放状态 ──────────────────────────────
  const [battleEvents, setBattleEvents] = useState<BattleEvent[] | null>(null);
  const [battleStates, setBattleStates] = useState<StateSnapshot[]>([]);
  const [totalBattleTime, setTotalBattleTime] = useState(0);

  // ─── 战斗 UI 阶段 ─────────────────────────────
  const [battlePhase, setBattlePhase] = useState<'idle' | 'loading' | 'replaying' | 'settle'>('idle');

  // ─── 阶段过渡动画状态 ─────────────────────────
  const [phaseOverlay, setPhaseOverlay] = useState<{
    phase: 'morning' | 'afternoon' | 'night';
    day?: number;
  } | null>(null);
  const isTransitioningRef = useRef(false);
  const initOverlayShownRef = useRef(false);

  // ─── 战斗回放重播键（force remount AcBattleAnimator）───
  const [replayKey, setReplayKey] = useState(0);

  // ─── 卡背展示模式（点击"战斗明细"后切换）───────────
  const [showCardBacks, setShowCardBacks] = useState(false);

  // ─── 萃取/融合 状态 ─────────────────────────────
  const [extractResult, setExtractResult] = useState<AcCard[] | null>(null);
  const [fuseResult, setFuseResult] = useState<AcCard[] | null>(null);
  const [recolorResult, setRecolorResult] = useState<AcCard[] | null>(null);
  const [repointResult, setRepointResult] = useState<AcCard[] | null>(null);
  const [isTransforming, setIsTransforming] = useState(false);

  // ─── 事件结果（暂存，待玩家领取）────────────────
  const [eventResult, setEventResult] = useState<(EventExecuteResponse & {
    /** 星级灌注预计算的目标牌 */
    infusedPreviewCard?: AcCard;
    /** 目标牌在 handCards 中的索引 */
    infusedCardIdx?: number;
  }) | null>(null);
  const [eventRewardClaimed, setEventRewardClaimed] = useState(false);

  // ─── 仓库操作 ──────────────────────────────────────

  // ─── 排行榜弹窗状态 ────────────────────────────
  const [showLeaderboard, setShowLeaderboard] = useState(false);

  /** 仓库卡牌点击 → 移至手牌第一个空位 */
  const handleWarehouseCardClick = useCallback((idx: number) => {
    getState().moveToHand(idx);
  }, []);

  /** 仓库从商店拖入购买 */
  const handleWarehouseShopDrop = useCallback((shopIdx: number) => {
    getState().buyCardToWarehouse(shopIdx);
  }, []);

  /** 仓库从手牌拖入 */
  const handleWarehouseHandDrop = useCallback((handIdx: number) => {
    getState().moveToWarehouse(handIdx);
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
    // DEV 或 VITE_E2E 构建（云端生产构建 E2E 用）时挂载调试钩子
    if (import.meta.env.DEV || import.meta.env.VITE_E2E) {
      (window as any).__debug_game_state = () => useAutoChessStore.getState();
    }
    return () => { delete (window as any).__debug_game_state; };
  }, []);

  // ─── 预加载卡牌素材 + 初始化音效系统 ──────────
  useEffect(() => {
    preloadCardImages().catch(() => {
      // 静默失败：不影响游戏，卡牌渲染会回退到文本
    });
    SoundManager.init();
    // 根据当前阶段播放对应 BGM，而不是硬编码 menu
    const initialPhase = useAutoChessStore.getState().phase;
    const initialRemaining = useAutoChessStore.getState().eventsRemaining;
    const initialTrack = resolvePhaseBGM(initialPhase, initialRemaining) ?? 'shop_am';
    SoundManager.playBGM(initialTrack);

    return () => {
      SoundManager.destroy();
    };
  }, []);

  // ─── 同步 data-theme 到 .ac-game ──────────────
  useEffect(() => {
    const gameEl = document.querySelector('.ac-game');
    if (!gameEl) return;

    let theme = 'morning'; // default
    if (phase === 'preparation' || battlePhase !== 'idle') {
      theme = 'night';
    } else if (phase === 'shop-choice' || phase === 'shop') {
      if (eventsRemaining === 1) theme = 'afternoon';
      else theme = 'morning';
    }
    gameEl.setAttribute('data-theme', theme);
  }, [phase, eventsRemaining, battlePhase]);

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
  const getCardImageUrl = useCallback((card: { suit: string; number: number }, rank?: number): string => {
    const numMap: Record<number, string> = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
    const numStr = numMap[card.number] ?? String(card.number);
    const suitMap: Record<string, string> = { heart: 'hearts', diamond: 'diamonds', spade: 'spades', club: 'clubs' };
    const base = rank ? '/assets/images/cards_extracted_ranked' : '/assets/images/cards_extracted';
    const suffix = rank ? `_r${rank}` : '';
    return `${base}/${numStr}_${suitMap[card.suit]}${suffix}.png`;
  }, []);

  /**
   * 合成升级动画（商店购买触发自动合成）
   *
   * 6 阶段 GSAP Timeline：
   * ① 卡牌从商店飞向棋盘落点
   * ② 两张卡牌辉光唤醒
   * ③ 双卡汇聚 + 金色爆裂
   * ④ 全屏闪白 + 粒子飞散
   * ⑤ 新卡弹入 + "★升级" 文字弹出
   * ⑥ 光晕渐隐
   */
  const playBuyMergeAnimation = useCallback((
    fromRect: DOMRect,
    matchRect: DOMRect,
    mergedRect: DOMRect,
    imgUrl: string,
    mergedImgUrl: string,
    mergedRank: number,
    onComplete?: () => void,
  ) => {
    // 中心汇聚点（两张旧卡的中点）
    const cx = (matchRect.left + matchRect.width / 2 + mergedRect.left + mergedRect.width / 2) / 2;
    const cy = (matchRect.top + matchRect.height / 2 + mergedRect.top + mergedRect.height / 2) / 2;

    // 商店到棋盘落点的位移
    const dx = mergedRect.left - fromRect.left;
    const dy = mergedRect.top - fromRect.top;
    const arcHeight = -Math.max(60, Math.abs(dy) * 0.6 + Math.abs(dx) * 0.15);
    const flyDuration = 0.35 + Math.abs(dx) / 1500;

    const container = document.createElement('div');
    container.className = 'ac-fly-container';
    container.style.zIndex = '310';
    document.body.appendChild(container);

    // ── ① 飞行卡牌 ──────────────────────────────
    const flyEl = document.createElement('div');
    flyEl.className = 'ac-fly-card';
    flyEl.innerHTML = `<img src="${imgUrl}" class="ac-fly-card__img" />`;
    flyEl.style.cssText = `position:absolute; left:${fromRect.left}px; top:${fromRect.top}px; width:${fromRect.width}px; height:${fromRect.height}px; border-radius:10px; overflow:hidden; box-shadow:0 0 24px 8px rgba(255,215,0,0.3); will-change:transform,opacity;`;
    container.appendChild(flyEl);

    // 汇聚重影卡（两张旧卡位置的鬼影）
    const ghostA = document.createElement('div');
    ghostA.className = 'ac-fly-card';
    ghostA.innerHTML = `<img src="${imgUrl}" class="ac-fly-card__img" />`;
    ghostA.style.cssText = `position:absolute; left:${matchRect.left}px; top:${matchRect.top}px; width:${matchRect.width}px; height:${matchRect.height}px; border-radius:10px; overflow:hidden; box-shadow:0 0 20px 6px rgba(255,215,0,0.5); will-change:transform,opacity; opacity:0;`;
    container.appendChild(ghostA);

    const ghostB = document.createElement('div');
    ghostB.className = 'ac-fly-card';
    ghostB.innerHTML = `<img src="${imgUrl}" class="ac-fly-card__img" />`;
    ghostB.style.cssText = `position:absolute; left:${mergedRect.left}px; top:${mergedRect.top}px; width:${mergedRect.width}px; height:${mergedRect.height}px; border-radius:10px; overflow:hidden; box-shadow:0 0 20px 6px rgba(255,215,0,0.5); will-change:transform,opacity; opacity:0;`;
    container.appendChild(ghostB);

    // ── 粒子系统（金色散射）─────────────────
    const particleCount = 12; // 少一点，更快
    const particles: HTMLDivElement[] = [];
    for (let i = 0; i < particleCount; i++) {
      const p = document.createElement('div');
      p.className = 'ac-merge-particle';
      const size = 4 + Math.random() * 6;
      const hue = 40 + Math.random() * 20;
      p.style.cssText = `left:${cx}px; top:${cy}px; width:${size}px; height:${size}px; background:hsl(${hue},100%,60%); opacity:0;`;
      container.appendChild(p);
      particles.push(p);
    }

    // ── 屏幕闪白 ─────────────────────────────
    const flash = document.createElement('div');
    flash.className = 'ac-merge-screen-flash';
    document.body.appendChild(flash);

    // ── 升级文字 ─────────────────────────────
    const starText = document.createElement('div');
    starText.className = 'ac-merge-star-text';
    const rankEmoji = ['', '★', '★★', '★★★', '★★★★'][mergedRank === 1 ? 0 : mergedRank === 2 ? 1 : mergedRank === 4 ? 2 : 3];
    starText.textContent = `${rankEmoji} 升级！`;
    starText.style.opacity = '0';
    container.appendChild(starText);

    // ── 新卡弹入元素（从汇聚中心爆出）─────
    // 初始定位在汇聚中心 C，动画从中心滑到最终位置 mergedRect
    const revealCard = document.createElement('div');
    revealCard.className = 'ac-fly-card';
    revealCard.innerHTML = `<img src="${mergedImgUrl}" class="ac-fly-card__img" />`;
    const rFinalX = mergedRect.left - cx;
    const rFinalY = mergedRect.top - cy;
    revealCard.style.cssText = `position:absolute; left:${cx}px; top:${cy}px; width:${mergedRect.width}px; height:${mergedRect.height}px; border-radius:10px; overflow:hidden; box-shadow:0 0 30px 10px rgba(255,215,0,0.4); will-change:transform,opacity;`;
    container.appendChild(revealCard);

    // 创建 GSAP Timeline
    const tl = gsap.timeline({
      onComplete: () => {
        container.remove();
        flash.remove();
        onComplete?.();
      },
    });

    // Phase ①: 飞行（0-380ms）— 加速飞入
    tl.to(flyEl, {
      x: dx, y: dy,
      duration: Math.min(flyDuration, 0.38),
      ease: 'power2.in',
      onUpdate: function () {
        const p = this.progress();
        const arcY = calcArcY(p, arcHeight);
        const scale = calcArcScale(p, 0.88);
        flyEl.style.transform = `translateY(${arcY}px) scale(${scale})`;
      },
    });

    // Phase ②: 过渡汇聚（250-450ms）— 飞卡渐隐的同时 ghost 显现并开始汇聚，无停顿
    const c1x = cx - (matchRect.left + matchRect.width / 2);
    const c1y = cy - (matchRect.top + matchRect.height / 2);
    const c2x = cx - (mergedRect.left + mergedRect.width / 2);
    const c2y = cy - (mergedRect.top + mergedRect.height / 2);

    tl.to(flyEl, { opacity: 0, duration: 0.06, ease: 'power2.out' }, '-=0.04');
    tl.to([ghostA, ghostB], {
      opacity: 1,
      duration: 0.08,
      ease: 'power2.out',
    }, '-=0.04');
    // 紧跟着汇聚 — 无间隔
    tl.to([ghostA, ghostB], {
      x: (i: number) => i === 0 ? c1x : c2x,
      y: (i: number) => i === 0 ? c1y : c2y,
      scale: 0.1,
      opacity: 0.3,
      duration: 0.25,
      ease: 'power3.in',
    });

    // Phase ③: 新卡从中心爆出 + 粒子散开 + 闪白（450-700ms）— 并行爆发
    // 从汇聚中心 C 滑到最终位置 mergedRect，结束在 scale 1.0 无跳变
    tl.fromTo(revealCard,
      { scale: 0.08, opacity: 0, x: 0, y: 0, rotation: -10 },
      {
        scale: 1.0, opacity: 1, x: rFinalX, y: rFinalY, rotation: 0,
        duration: 0.38,
        ease: 'elastic.out(1, 0.35)',
      },
    );
    tl.to(flash, { opacity: 0, duration: 0.2, ease: 'power2.out' }, '-=0.15');
    // 升级文字随新卡一起出现
    tl.to(starText, { opacity: 1, duration: 0.08, ease: 'power2.out' }, '-=0.15');
    // 粒子 — 全部并行爆发，不延长 timeline
    particles.forEach((p, i) => {
      const angle = (i / particleCount) * Math.PI * 2;
      const dist = 50 + Math.random() * 90;
      const px = Math.cos(angle) * dist;
      const py = Math.sin(angle) * dist;
      tl.to(p, {
        x: px, y: py,
        opacity: 0,
        scale: 0,
        duration: 0.35 + Math.random() * 0.1,
        ease: 'power2.out',
      }, 0.1); // 所有粒子同时从 0.1s 开始，不链式延长
    });

  }, []);

  /** 带飞行动画的购买（含自动合成检测） */
  const handleBuyCard = useCallback((itemIdx: number) => {
    const s = getState();
    const shopItem = s.shopItems?.[itemIdx];
    if (!shopItem) return;
    if (s.gold < shopItem.price) {
      SoundManager.play('shop.cannotAfford');
      return;
    }

    // 捕获商店卡牌位置
    const shopCards = document.querySelectorAll<HTMLElement>('.ac-shop__card');
    const fromEl = shopCards[itemIdx];
    const fromRect = fromEl?.getBoundingClientRect();

    // 0. 检测自动合成：检查是否已有同花色同数值同星级的卡牌（手牌或仓库）
    const newCard = shopItem.card;
    let mergeIdx = s.handCards.findIndex(c =>
      c !== null
      && c.suit === newCard.suit
      && c.number === newCard.number
      && c.rank === newCard.rank
      && c.rank < 8 // 彩虹不可再升
    );
    let mergeFromWarehouse = false;
    let mergeWarehouseIdx = -1;
    if (mergeIdx === -1) {
      mergeWarehouseIdx = s.warehouseCards.findIndex(c =>
        c.suit === newCard.suit
        && c.number === newCard.number
        && c.rank === newCard.rank
        && c.rank < 8
      );
      if (mergeWarehouseIdx !== -1) {
        mergeFromWarehouse = true;
      }
    }

    if (mergeIdx !== -1 || mergeFromWarehouse) {
      // ★ 触发自动合成升级流程
      const mergeBuyBefore = gameLogger.captureState(getState);
      SoundManager.play('shop.buy');

      // 捕获匹配卡牌位置
      let matchRect: DOMRect | undefined;
      if (mergeFromWarehouse) {
        const whCards = document.querySelectorAll<HTMLElement>('.ac-warehouse-zone .ac-card');
        const whSlot = whCards[mergeWarehouseIdx] as HTMLElement | undefined;
        matchRect = whSlot?.getBoundingClientRect();
      } else {
        const slots = document.querySelectorAll<HTMLElement>('.ac-hand-board__grid [data-index]');
        matchRect = (slots[mergeIdx] as HTMLElement | undefined)?.getBoundingClientRect();
      }

      // 执行购买并自动合成
      const result = s.buyAndAutoMerge(itemIdx);
      if (!result.success || !result.merged || !result.mergedCard) {
        // 合成失败，回退到普通飞行
        if (result.success) {
          gameLogger.log('shop:buy', `购买 ${formatCard(shopItem.card)}（合成回退到普通购买）`,
            { itemIdx, card: formatCard(shopItem.card), price: shopItem.price, mergedAttempted: true, mergedFailed: true },
            mergeBuyBefore, gameLogger.captureState(getState));
        }
        if (result.success && fromRect) {
          const imgUrl = getCardImageUrl(shopItem.card);
          requestAnimationFrame(() => {
            const acEl = document.querySelector<HTMLElement>('.ac-hand-board__grid .ac-card');
            if (acEl && fromRect) {
              flyCardFromTo(fromRect, acEl.getBoundingClientRect(), imgUrl);
            }
          });
        }
        return;
      }

      SoundManager.play('card.merge');
      SoundManager.play('card.upgrade');

      gameLogger.log('shop:buyAndAutoMerge', `购买 ${formatCard(shopItem.card)} 触发自动合成 → ${formatCard(result.mergedCard)}`,
        { itemIdx, card: formatCard(shopItem.card), price: shopItem.price, matchIdx: result.mergeSourceIdx, mergeFromWarehouse: result.mergeFromWarehouse, mergeSourceWarehouseIdx: result.mergeSourceWarehouseIdx, newRank: result.mergedCard.rank },
        mergeBuyBefore, gameLogger.captureState(getState));

      // 找到最终合成牌位置
      requestAnimationFrame(() => {
        let mergedRect: DOMRect | undefined;
        if (result.mergedToWarehouse) {
          const whCards = document.querySelectorAll<HTMLElement>('.ac-warehouse-zone .ac-card');
          const whSlot = whCards[result.mergedWarehouseIdx!] as HTMLElement | undefined;
          mergedRect = whSlot?.getBoundingClientRect();
        } else {
          const mergedSlots = document.querySelectorAll<HTMLElement>('.ac-hand-board__grid [data-index]');
          const mergedSlotEl = mergedSlots[result.mergedIdx!] as HTMLElement | undefined;
          mergedRect = mergedSlotEl?.getBoundingClientRect();
        }

        if (fromRect && matchRect && mergedRect) {
          const imgUrl = getCardImageUrl(shopItem.card);
          const mergedImgUrl = getCardImageUrl(result.mergedCard!, result.mergedCard!.rank);
          playBuyMergeAnimation(fromRect, matchRect, mergedRect, imgUrl, mergedImgUrl, result.mergedCard!.rank);
        } else if (fromRect) {
          // 兜底：动画查询失败时至少播放普通飞入
          const acEl = document.querySelector<HTMLElement>('.ac-hand-board__grid .ac-card') ?? document.querySelector<HTMLElement>('.ac-warehouse-zone .ac-card');
          if (acEl) {
            flyCardFromTo(fromRect, acEl.getBoundingClientRect(), getCardImageUrl(shopItem.card));
          }
        }
      });

      // 金币飘字
      if (fromRect) {
        spawnGoldFloat(fromRect.left, fromRect.top - 10, shopItem.price, 'spend');
      }
      return;
    }

    // ── 普通购买（无合成）─────────────────────────
    const buyBefore = gameLogger.captureState(getState);
    SoundManager.play('shop.buy');

    // 预先确定目标位置（在状态更新前记录 first empty slot）
    const maxSlots = getMaxSlots(s.currentDay);
    const targetEmptyIdx = findOpenSlot(s.handCards, maxSlots);
    const goesToWarehouse = targetEmptyIdx === -1;

    const success = s.buyCard(itemIdx);
    if (!success) return;

    gameLogger.log('shop:buy', `购买 ${formatCard(shopItem.card)} 花费${shopItem.price}`,
      { itemIdx, card: formatCard(shopItem.card), price: shopItem.price, destination: goesToWarehouse ? 'warehouse' : `hand[${targetEmptyIdx}]` },
      buyBefore, gameLogger.captureState(getState));

    // 金币飘字
    if (fromRect) {
      spawnGoldFloat(fromRect.left, fromRect.top - 10, shopItem.price, 'spend');
    }

    // 浮动卡牌飞向目标
    const imgUrl = getCardImageUrl(shopItem.card);
    requestAnimationFrame(() => {
      if (goesToWarehouse && fromRect) {
        // 目标：仓库的最后一张卡牌
        const warehouseCards = document.querySelectorAll<HTMLElement>(
          '.ac-warehouse-zone .ac-card'
        );
        const lastCard = warehouseCards[warehouseCards.length - 1];
        if (lastCard) {
          const whRect = lastCard.getBoundingClientRect();
          flyCardFromTo(fromRect, whRect, imgUrl);
        }
      } else if (fromRect) {
        // 目标：手牌中指定位置的卡牌
        const targetSlot = document.querySelector<HTMLElement>(
          `.ac-hand-board__grid [data-index="${targetEmptyIdx}"] .ac-card`
        );
        if (targetSlot) {
          const boardRect = targetSlot.getBoundingClientRect();
          flyCardFromTo(fromRect, boardRect, imgUrl);
        }
      }
    });
  }, [getCardImageUrl, playBuyMergeAnimation]);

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
        const arcY = calcArcY(p, arcHeight);
        const scale = calcArcScale(p, 0.85);
        el.style.transform = `translateY(${arcY}px) scale(${scale})`;
      },
    })
    .to(el, { scale: 1.08, duration: 0.08, ease: 'power2.out' })
    .to(el, { scale: 0.98, duration: 0.06, ease: 'power1.in' })
    .to(el, { scale: 1, duration: 0.08, ease: 'back.out(2)' });
  }, []);

  /** 合成升星动画 */
  const handleMergeWithAnim = useCallback(async () => {
    const mergeBefore = gameLogger.captureState(getState);
    const s = getState();
    if (s.selectedHandIdx === null) return;
    const card1 = s.handCards[s.selectedHandIdx];
    if (!card1) return;
    const otherIdx = s.handCards.findIndex((c, i) =>
      c && i !== s.selectedHandIdx && c.suit === card1.suit &&
      c.number === card1.number && c.rank === card1.rank
    );
    if (otherIdx === -1) { s.setError('需要两张同花色同数值同星级'); return; }

    const logCard1 = formatCard(card1);
    const card2 = s.handCards[otherIdx]!;
    const logCard2 = formatCard(card2);
    const oldRank = card1.rank;
    const newRank = oldRank === 1 ? 2 : (oldRank === 2 ? 4 : 8);

    // 捕获被合成牌位置
    const slots = document.querySelectorAll<HTMLElement>('.ac-hand-board__grid [data-index] .ac-card');
    const cardEl1 = slots[s.selectedHandIdx];
    const cardEl2 = slots[otherIdx];
    const rect1 = cardEl1?.getBoundingClientRect();
    const rect2 = cardEl2?.getBoundingClientRect();

    // 合成音效
    SoundManager.play('card.merge');

    // 执行合成
    if (!s.mergeCards(s.selectedHandIdx, otherIdx)) {
      s.setError('合成失败：金币不足或已达最高星');
      return;
    }
    s.setSelectedHandIdx(null);

    gameLogger.log('card:merge', `${logCard1} + ${logCard2} → ${formatCard({ ...card1, rank: newRank as any })}`,
      { idx1: s.selectedHandIdx, idx2: otherIdx, card1: logCard1, card2: logCard2, oldRank, newRank },
      mergeBefore, gameLogger.captureState(getState));

    // 升星音效
    SoundManager.play('card.upgrade');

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
  }, [getState, getCardImageUrl]);

  // 阶段切换时清理飞行卡牌
  useEffect(() => {
    return () => { cleanupFly(); cleanupAllFlyCards(); };
  }, [cleanupFly]);

  // ─── 自动音效订阅（状态变化 → 音效）─────────
  useEffect(() => {
    const unsub = subscribeToStoreSounds(
      () => useAutoChessStore.getState(),
      useAutoChessStore.subscribe,
    );
    return unsub;
  }, []);

  // battlePhase 改变时清理飞行卡牌
  useEffect(() => {
    cleanupFly();
    cleanupAllFlyCards();
  }, [battlePhase, cleanupFly]);

  // ─── 商店多店型系统 ──────────────────────────────

  const handleFetchShopOptions = useCallback(async (day: number, eventIndex: number = 0) => {
    const fetchBefore = gameLogger.captureState(getState);
    try {
      const data = await fetchShopOptions(day, eventIndex, getState().gameSeed);
      getState().setShopOptions(data.options);
      gameLogger.log('game:fetchOptions', `获取第${day}天商店选项`, { day, eventIndex, options: data.options },
        fetchBefore, gameLogger.captureState(getState));
    } catch (err) {
      const msg = err instanceof Error ? err.message : '获取商店选项失败';
      getState().setError(msg);
      gameLogger.log('error:api', `获取商店选项失败: ${msg}`, { day, error: msg },
        fetchBefore, gameLogger.captureState(getState));
    }
  }, []);

  /** 获取事件选择（3 个混合槽位） */
  const handleFetchEventChoice = useCallback(async (day: number, eventIndex: number) => {
    const fetchBefore = gameLogger.captureState(getState);
    const { gameSeed, setError } = getState();
    setError(null);
    try {
      const data = await fetchEventChoice(day, eventIndex, gameSeed);
      getState().setEventChoice(data);
    } catch (e) {
      const msg = e instanceof Error ? e.message : '获取事件选择失败';
      setError(msg);
      gameLogger.log('event:choice-error', msg, { day, eventIndex },
        fetchBefore, gameLogger.captureState(getState));
    }
  }, []);

  /** 重试获取商店选项（从 loading 卡死中恢复） */
  const handleRetryShopOptions = useCallback(() => {
    getState().setError(null);
    handleFetchShopOptions(getState().currentDay);
  }, [handleFetchShopOptions]);

  const handleSelectShop = useCallback(async (type: ShopType) => {
    const selectBefore = gameLogger.captureState(getState);
    const s = getState();
    SoundManager.play('shop.select');
    const track = resolvePhaseBGM('shop-choice', s.eventsRemaining);
    if (track) SoundManager.playBGM(track);
    getState().setShopType(type);
    // 服务店（萃取/融合）不需要生成商品牌
    if (type === 'extract' || type === 'fuse' || type === 'recolor' || type === 'repoint') {
      getState().setPhase('shop');
      gameLogger.log('shop:selectType', `选择 ${type} 店（服务店）`, { shopType: type },
        selectBefore, gameLogger.captureState(getState));
      return;
    }
    try {
      // eventsRemaining=2 → eventIndex=0(上午), eventsRemaining=1 → eventIndex=1(下午)
      const eventIndex = 2 - s.eventsRemaining;
      const data = await fetchShopGenerate(s.currentDay, type, getOwnedCards(), undefined, getState().gameSeed, eventIndex);
      getState().setShopItems(data.items);
      getState().setPhase('shop');
      gameLogger.log('shop:selectType', `选择 ${type} 店，生成商品`, { shopType: type, items: data.items.map(i => formatCard(i.card)) },
        selectBefore, gameLogger.captureState(getState));
    } catch (err) {
      const msg = err instanceof Error ? err.message : '获取商店失败';
      getState().setError(msg);
      gameLogger.log('error:api', `选择商店失败: ${msg}`, { shopType: type, error: msg },
        selectBefore, gameLogger.captureState(getState));
    }
  }, []);

  /** 选择一个事件 → 暂存结果，待玩家领取 */
  const handleSelectEvent = useCallback(async (eventType: EventType) => {
    const eventBefore = gameLogger.captureState(getState);
    const s = getState();
    const ownedCards = getOwnedCards();

    try {
      const result = await fetchExecuteEvent({
        eventType,
        day: s.currentDay,
        ownedCards,
        gameSeed: s.gameSeed,
      });

      // 暂存事件结果 → 由玩家手动领取（参考商店萃取结果 UI）
      // 星级灌注预计算升星目标牌（server 不处理选牌）
      if (eventType === 'star-infusion' || (result.message.includes('升星') && !result.infusedCardId)) {
        const { handCards } = getState();
        const upgradable = handCards
          .map((c, i) => ({ card: c, idx: i }))
          .filter((e): e is { card: NonNullable<typeof e.card>; idx: number } =>
            e.card !== null && e.card.rank < AcRank.RAINBOW
          );
        if (upgradable.length > 0) {
          const pick = upgradable[Math.floor(Math.random() * upgradable.length)];
          const enhanced = result as unknown as EventExecuteResponse & { infusedPreviewCard?: AcCard; infusedCardIdx?: number };
          enhanced.infusedCardId = pick.card.id;
          enhanced.infusedNewRank = pick.card.rank + 1 as AcRank;
          enhanced.infusedPreviewCard = pick.card;
          enhanced.infusedCardIdx = pick.idx;
          enhanced.message = `⭐ ${pick.card.number}${pick.card.suit} 升星！`;
        }
      }

      setEventResult(result);
      setEventRewardClaimed(false);

      gameLogger.log('event:execute', `事件 "${result.message}" 待领取`,
        { eventType, result }, eventBefore, gameLogger.captureState(getState));
    } catch (e) {
      const msg = e instanceof Error ? e.message : '执行事件失败';
      s.setError(msg);
      gameLogger.log('event:execute-error', msg, { eventType },
        eventBefore, gameLogger.captureState(getState));
    }
  }, []);

  /** ⭐ 升星粒子爆发 + 文字动画（参考合成动画效果） */
  const playInfusionAnimation = useCallback((cardIdx: number, newRank: number) => {
    const slotEl = document.querySelector<HTMLElement>(
      `.ac-hand-board__grid [data-index="${cardIdx}"] .ac-card`
    );
    if (!slotEl) return;
    const rect = slotEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    const container = document.createElement('div');
    container.className = 'ac-fly-container';
    container.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:310;overflow:hidden;';
    document.body.appendChild(container);

    // 闪白
    const flash = document.createElement('div');
    flash.className = 'ac-merge-screen-flash';
    document.body.appendChild(flash);

    // 金色粒子
    for (let i = 0; i < 10; i++) {
      const p = document.createElement('div');
      p.className = 'ac-merge-particle';
      const size = 3 + Math.random() * 6;
      p.style.cssText = `left:${cx}px; top:${cy}px; width:${size}px; height:${size}px; background:hsl(${40 + Math.random() * 20},100%,60%); opacity:0;`;
      container.appendChild(p);
    }

    // 升星文字
    const starText = document.createElement('div');
    starText.className = 'ac-merge-star-text';
    const rankStars = newRank >= 8 ? '★★★★' : newRank >= 4 ? '★★★' : newRank >= 2 ? '★★' : '★';
    starText.textContent = `⭐ ${rankStars} 升星！`;
    starText.style.cssText = `position:fixed;left:${cx}px;top:${cy}px;transform:translate(-50%,-50%);font-size:clamp(1.5rem,2.5vw,2.5rem);color:#fbbf24;text-shadow:0 0 20px rgba(251,191,36,0.6),0 0 40px rgba(251,191,36,0.3);opacity:0;z-index:311;pointer-events:none;font-family:var(--font-pixel-heading);`;
    document.body.appendChild(starText);

    SoundManager.play('card.upgrade');

    const tl = gsap.timeline({
      onComplete: () => { container.remove(); flash.remove(); starText.remove(); },
    });
    tl.to(flash, { opacity: 0.25, duration: 0.08 })
      .to(flash, { opacity: 0, duration: 0.15 })
      .to(starText, { opacity: 1, scale: 1.3, duration: 0.15, ease: 'back.out(2)' })
      .to(starText, { opacity: 0, y: -40, duration: 0.4, delay: 0.5 });
    // 粒子散布（与文字同步）
    document.querySelectorAll('.ac-merge-particle').forEach(p => {
      gsap.to(p, {
        x: (Math.random() - 0.5) * 120,
        y: (Math.random() - 0.5) * 120,
        opacity: 1, scale: 1.5, duration: 0.2, ease: 'power2.out',
      });
      gsap.to(p, { opacity: 0, duration: 0.3, delay: 0.3 });
    });
  }, []);

  /** 领取事件奖励（卡牌/金币/HP/升星） */
  const handleClaimEventReward = useCallback(() => {
    if (!eventResult || eventRewardClaimed) return;
    const { card, goldAmount, hpAmount, infusedCardId, infusedNewRank, infusedPreviewCard, infusedCardIdx } = eventResult;
    const s = getState();

    if (card && !infusedPreviewCard) {
      // 普通卡牌礼物（非升星预览牌）— 使用自动合成
      const result = s.addCardAndAutoMerge(card);
      if (!result.success) {
        return;
      }
    }

    if (goldAmount) {
      s.setGold(s.gold + goldAmount);
    }

    if (hpAmount) {
      s.setPlayerHp(Math.min(300, s.playerHp + hpAmount));
    }

    if (infusedCardId && infusedNewRank && infusedPreviewCard && infusedCardIdx !== undefined) {
      // 星级灌注：用预计算的目标，播升星动画
      const newHand = [...s.handCards];
      newHand[infusedCardIdx] = {
        ...infusedPreviewCard,
        rank: infusedNewRank as AcRank,
        id: `${infusedPreviewCard.id}-infused`,
      };
      s.setHandCards(newHand);
      SoundManager.play('shop.resultClaim');
      // 升星动画
      playInfusionAnimation(infusedCardIdx, infusedNewRank);
    }

    SoundManager.play('shop.resultClaim');
    setEventRewardClaimed(true);
  }, [eventResult, eventRewardClaimed, playInfusionAnimation]);

  /** 离开事件结果 → 未领取奖励自动领取 + 消耗事件次数 + 过渡动画 */
  const handleEventResultLeave = useCallback(() => {
    if (!eventResult) return;
    const s = getState();

    // 如果还没领取，自动领取奖励
    if (!eventRewardClaimed) {
      handleClaimEventReward();
    }

    setEventResult(null);
    setEventRewardClaimed(false);

    // 消耗事件次数
    s.consumeEvent();

    // 播过渡动画
    const afterState = getState();
    if (afterState.phase === 'shop-choice') {
      SoundManager.playBGM('shop_pm');
      setPhaseOverlay({ phase: 'afternoon' });
    } else {
      SoundManager.stopBGM();
      afterState.saveToServer().catch(() => {});
      setPhaseOverlay({ phase: 'night' });
    }
  }, [eventResult, eventRewardClaimed, handleClaimEventReward]);

  const handleRefreshShop = useCallback(async () => {
    const refreshBefore = gameLogger.captureState(getState);
    const s = getState();
    if (s.gold < 2) return;
    if (s.hasRefreshedToday || !s.shopType) return;
    SoundManager.play('shop.refresh');
    getState().setGold(s.gold - 2);
    getState().setHasRefreshedToday(true);
    try {
      const eventIndex = 2 - s.eventsRemaining;
      const data = await fetchShopGenerate(s.currentDay, s.shopType, getOwnedCards(), true, s.gameSeed, eventIndex);
      getState().setShopItems(data.items);
      gameLogger.log('shop:refresh', '刷新商店', { goldCost: 2, newItems: data.items.map(i => formatCard(i.card)) },
        refreshBefore, gameLogger.captureState(getState));
    } catch (err) {
      const msg = err instanceof Error ? err.message : '刷新商店失败';
      getState().setError(msg);
      gameLogger.log('error:api', `刷新商店失败: ${msg}`, { error: msg },
        refreshBefore, gameLogger.captureState(getState));
    }
  }, []);

  const handleLeaveShop = useCallback(() => {
    const leaveBefore = gameLogger.captureState(getState);
    SoundManager.play('shop.leave');
    setExtractResult(null);
    setFuseResult(null);
    setRecolorResult(null);
    setRepointResult(null);
    const s = getState();
    const nextPhase = s.eventsRemaining - 1 <= 0 ? 'preparation' : 'shop-choice';
    const nextEventsRemaining = s.eventsRemaining - 1;
    s.leaveShop();

    if (nextPhase === 'preparation') {
      // 夜晚：停止 BGM，显示夜晚动画（动画结束后再无操作）
      SoundManager.stopBGM();
      s.saveToServer().catch(() => {});
      setPhaseOverlay({ phase: 'night' });
    } else {
      // 下午：开始 crossfade BGM，显示下午动画
      // 开始时切 BGM，让 1.5s crossfade 与动画同步
      SoundManager.playBGM('shop_pm');
      setPhaseOverlay({ phase: 'afternoon' });
    }
    gameLogger.log('shop:leave', '离开商店', { nextPhase, eventsRemaining: nextEventsRemaining },
      leaveBefore, gameLogger.captureState(getState));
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
    // 先尝试放入手牌空位（使用 findOpenSlot 确保不放入锁定槽位）
    const maxSlots = getMaxSlots(s.currentDay);
    const emptyHandIdx = findOpenSlot(s.handCards, maxSlots);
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
    const extractBefore = gameLogger.captureState(getState);
    setIsTransforming(true);
    SoundManager.play('shop.extract');
    try {
      const result = await fetchExtract({ card, ownedCards: getOwnedCards() });
      // 使用 API 返回后的最新快照扣金，避免异步间隙内 gold 变更导致覆盖
      const currentGold = useAutoChessStore.getState().gold;
      const fee = card.rank;
      useAutoChessStore.setState({ gold: currentGold - fee });
      // 使用最新快照查找卡牌位置
      removeCardById(card.id);
      // 展示结果
      setExtractResult([result.cardA, result.cardB]);
      gameLogger.log('shop:extract', `萃取 ${formatCard(card)} → ${formatCard(result.cardA)} + ${formatCard(result.cardB)}`,
        { originalCard: formatCard(card), resultCards: [formatCard(result.cardA), formatCard(result.cardB)], fee },
        extractBefore, gameLogger.captureState(getState));
    } catch (err) {
      const msg = err instanceof Error ? err.message : '萃取失败';
      useAutoChessStore.getState().setError(msg);
      gameLogger.log('error:api', `萃取失败: ${msg}`, { error: msg, card: formatCard(card) },
        extractBefore, gameLogger.captureState(getState));
    } finally {
      setIsTransforming(false);
    }
  }, [removeCardById]);

  /** 融合操作 */
  const handleFuse = useCallback(async (cardA: AcCard, cardB: AcCard) => {
    const fuseBefore = gameLogger.captureState(getState);
    setIsTransforming(true);
    SoundManager.play('shop.fuse');
    try {
      const result = await fetchFuse({ cardA, cardB, ownedCards: getOwnedCards() });
      // 使用 API 返回后的最新快照
      const currentGold = useAutoChessStore.getState().gold;
      const fee = cardA.rank * 2;
      useAutoChessStore.setState({ gold: currentGold - fee });
      // 使用最新快照查找卡牌位置
      removeCardById(cardA.id);
      removeCardById(cardB.id);
      // 展示结果
      setFuseResult(result ? [result.card] : null);
      if (result) {
        gameLogger.log('shop:fuse', `融合 ${formatCard(cardA)} + ${formatCard(cardB)} → ${formatCard(result.card)}`,
          { cardA: formatCard(cardA), cardB: formatCard(cardB), resultCard: formatCard(result.card), fee },
          fuseBefore, gameLogger.captureState(getState));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '融合失败';
      useAutoChessStore.getState().setError(msg);
      gameLogger.log('error:api', `融合失败: ${msg}`, { error: msg, cardA: formatCard(cardA), cardB: formatCard(cardB) },
        fuseBefore, gameLogger.captureState(getState));
    } finally {
      setIsTransforming(false);
    }
  }, [removeCardById]);

  /** 领取萃取结果卡 */
  const handleTakeExtractResult = useCallback((idx: number) => {
    const takeBefore = gameLogger.captureState(getState);
    if (!extractResult) return;
    const card = extractResult[idx];
    if (addCardToPlayer(card)) {
      SoundManager.play('shop.resultClaim');
      setExtractResult(null);
      // 领取结果等同离店：走 handleLeaveShop 触发下午/夜晚过渡动画 + 拉取下一事件选择
      // （直接调用 store.leaveShop 会遗留旧 eventChoice，卡在无离开按钮的选择界面）
      handleLeaveShop();
      gameLogger.log('shop:takeResult', '领取萃取结果', { type: 'extract', idx, card: formatCard(card) },
        takeBefore, gameLogger.captureState(getState));
    } else {
      getState().setError('没有空位');
    }
  }, [extractResult, addCardToPlayer, handleLeaveShop]);

  /** 领取融合结果卡 */
  const handleTakeFuseResult = useCallback((idx: number) => {
    const takeBefore = gameLogger.captureState(getState);
    if (!fuseResult) return;
    const card = fuseResult[idx];
    if (addCardToPlayer(card)) {
      SoundManager.play('shop.resultClaim');
      setFuseResult(null);
      // 领取结果等同离店：走 handleLeaveShop 触发下午/夜晚过渡动画 + 拉取下一事件选择
      handleLeaveShop();
      gameLogger.log('shop:takeResult', '领取融合结果', { type: 'fuse', idx, card: formatCard(card) },
        takeBefore, gameLogger.captureState(getState));
    } else {
      getState().setError('没有空位');
    }
  }, [fuseResult, addCardToPlayer, handleLeaveShop]);

  /** 换色操作 */
  const handleRecolor = useCallback(async (card: AcCard) => {
    const recolorBefore = gameLogger.captureState(getState);
    setIsTransforming(true);
    try {
      const result = await recolorCard({ card, ownedCards: getOwnedCards() });
      const currentGold = useAutoChessStore.getState().gold;
      useAutoChessStore.setState({ gold: currentGold - 2 });
      removeCardById(card.id);
      setRecolorResult(result ? [result.card] : null);
      if (result) {
        gameLogger.log('shop:recolor', `换色 ${formatCard(card)} → ${formatCard(result.card)}`,
          { originalCard: formatCard(card), resultCard: formatCard(result.card), fee: 2 },
          recolorBefore, gameLogger.captureState(getState));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '换色失败';
      useAutoChessStore.getState().setError(msg);
      gameLogger.log('error:api', `换色失败: ${msg}`, { error: msg, card: formatCard(card) },
        recolorBefore, gameLogger.captureState(getState));
    } finally {
      setIsTransforming(false);
    }
  }, [removeCardById]);

  /** 换点操作 */
  const handleRepoint = useCallback(async (card: AcCard) => {
    const repointBefore = gameLogger.captureState(getState);
    setIsTransforming(true);
    try {
      const result = await repointCard({ card, ownedCards: getOwnedCards() });
      const currentGold = useAutoChessStore.getState().gold;
      useAutoChessStore.setState({ gold: currentGold - 2 });
      removeCardById(card.id);
      setRepointResult(result ? [result.card] : null);
      if (result) {
        gameLogger.log('shop:repoint', `换点 ${formatCard(card)} → ${formatCard(result.card)}`,
          { originalCard: formatCard(card), resultCard: formatCard(result.card), fee: 2 },
          repointBefore, gameLogger.captureState(getState));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '换点失败';
      useAutoChessStore.getState().setError(msg);
      gameLogger.log('error:api', `换点失败: ${msg}`, { error: msg, card: formatCard(card) },
        repointBefore, gameLogger.captureState(getState));
    } finally {
      setIsTransforming(false);
    }
  }, [removeCardById]);

  /** 领取换色结果卡 */
  const handleTakeRecolorResult = useCallback((idx: number) => {
    const takeBefore = gameLogger.captureState(getState);
    if (!recolorResult) return;
    const card = recolorResult[idx];
    if (addCardToPlayer(card)) {
      SoundManager.play('shop.resultClaim');
      setRecolorResult(null);
      // 领取结果等同离店：走 handleLeaveShop 触发下午/夜晚过渡动画 + 拉取下一事件选择
      handleLeaveShop();
      gameLogger.log('shop:takeResult', '领取换色结果', { type: 'recolor', idx, card: formatCard(card) },
        takeBefore, gameLogger.captureState(getState));
    } else {
      getState().setError('没有空位');
    }
  }, [recolorResult, addCardToPlayer, handleLeaveShop]);

  /** 领取换点结果卡 */
  const handleTakeRepointResult = useCallback((idx: number) => {
    const takeBefore = gameLogger.captureState(getState);
    if (!repointResult) return;
    const card = repointResult[idx];
    if (addCardToPlayer(card)) {
      SoundManager.play('shop.resultClaim');
      setRepointResult(null);
      // 领取结果等同离店：走 handleLeaveShop 触发下午/夜晚过渡动画 + 拉取下一事件选择
      handleLeaveShop();
      gameLogger.log('shop:takeResult', '领取换点结果', { type: 'repoint', idx, card: formatCard(card) },
        takeBefore, gameLogger.captureState(getState));
    } else {
      getState().setError('没有空位');
    }
  }, [repointResult, addCardToPlayer, handleLeaveShop]);

  // ─── 存档检测 ──────────────────────────────────

  useEffect(() => {
    const s = getState();
    const initBefore = gameLogger.captureState(getState);
    if (s.hasSave) {
      const day = s.currentDay;
      setConfirmProps({
        title: '📂 发现存档',
        message: `有存档（第 ${day} 天），是否继续？`,
        confirmText: '继续',
        cancelText: '重新开始',
        onConfirm: () => {
          setConfirmProps(null);
          initOverlayShownRef.current = true;
          setPhaseOverlay({ phase: 'morning', day });
        },
        onCancel: () => {
          setConfirmProps(null);
          getState().resetGame();
          initOverlayShownRef.current = true;
          setPhaseOverlay({ phase: 'morning', day: 1 });
        },
      });
      gameLogger.log('game:init', `发现存档，第 ${day} 天`, { hasSave: true, day },
        initBefore, gameLogger.captureState(getState));
    } else {
      gameLogger.log('game:init', '新游戏开始', { hasSave: false },
        initBefore, gameLogger.captureState(getState));
      // 如果英雄已选好，直接播早晨动画（结束后 onComplete 调 handleFetchEventChoice）
      if (s.heroId) {
        initOverlayShownRef.current = true;
        setPhaseOverlay({ phase: 'morning', day: s.currentDay });
      }
      // 否则等 heroId change watcher 触发
    }
  }, []);

  // 英雄选择完成后触发 Day 1 早晨过渡动画
  useEffect(() => {
    if (heroId && !hasSave && !initOverlayShownRef.current) {
      initOverlayShownRef.current = true;
      setPhaseOverlay({ phase: 'morning', day: 1 });
    }
  }, [heroId, hasSave]);

  // 阶段流检测：shop 阶段但无商品时触发 fetch
  useEffect(() => {
    const s = getState();
    if (s.phase === 'shop' && s.shopType !== null && s.shopItems === null) {
      handleSelectShop(s.shopType);
    }
  }, [phase, shopType]);

  const handleStartBattle = useCallback(async () => {
    if (isTransitioningRef.current) return;
    // 清理上一次战斗的回放状态
    setBattleEvents(null);
    setBattleStates([]);
    setBattlePhase('loading');
    SoundManager.crossfadeBGM('battle');
    SoundManager.play('battle.start');

    const battleBefore = gameLogger.captureState(getState);
    gameLogger.log('battle:matchStart', '开始匹配对手', {}, battleBefore, battleBefore);

    const loadingStart = Date.now();

    try {
      // 第一步：匹配对手
      const gs = getState();
      const matchData = await matchOpponent({
        playerId: pid,
        day: gs.currentDay,
        gameSeed: gs.gameSeed,
        elo: gs.playerRank?.newElo ?? undefined,
      });
      getState().setOpponent(matchData.opponent);

      const matchAfter = gameLogger.captureState(getState);
      gameLogger.log('battle:matchFound', `匹配到对手 ${matchData.opponent.heroName}（第${matchData.opponent.day}天）`,
        { opponent: { heroName: matchData.opponent.heroName, day: matchData.opponent.day, isBot: matchData.opponent.isBot } },
        battleBefore, matchAfter);

      // 保存快照：匹配成功后记录玩家当前阵容（不阻塞战斗）
      saveSnapshot({
        playerId: pid,
        playerName: playerName,
        day: gs.currentDay,
        handCards: gs.handCards.filter((c): c is AcCard => c !== null),
        warehouseCards: gs.warehouseCards,
        heroId: gs.heroId,
      }).catch(err => {
        gameLogger.log('error:snapshot', `快照保存失败: ${err instanceof Error ? err.message : String(err)}`, {}, matchAfter, gameLogger.captureState(getState));
      });

      // 第二步：立即开战（居中补齐对手手牌到 9 槽，与棋盘解锁布局一致）
      const handCards = gs.handCards;
      const oppMaxSlots = getMaxSlots(matchData.opponent.day);
      const opponentCards = centerPadSlots(matchData.opponent.handCards, oppMaxSlots);
      const data = await runBattle({
        playerCards: handCards,
        opponentCards,
        playerHeroId: gs.heroId,
        opponentHeroId: matchData.opponent.heroId,
        gameSeed: gs.gameSeed,
      });
      getState().setBattleResult(
        data.battleResult.winner,
        data.battleResult.totalTime,
        data.battleResult.playerFinalHp,
        data.battleResult.opponentFinalHp,
      );

      const battleResultAfter = gameLogger.captureState(getState);
      gameLogger.log('battle:result',
        `${data.battleResult.winner === 'player' ? '🎉胜利' : '💀败北'} ${data.battleResult.totalTime.toFixed(1)}s`,
        { winner: data.battleResult.winner, totalTime: data.battleResult.totalTime,
          playerFinalHp: data.battleResult.playerFinalHp, opponentFinalHp: data.battleResult.opponentFinalHp },
        matchAfter, battleResultAfter);

      if (data.battleResult.winner === 'player') {
        getState().incrementWins();
        SoundManager.play('battle.victory');
        // 剑客猫: 胜场累积 bonusAttack
        if (getState().heroId === 'samurai') {
          getState().applySamuraiBattleBonus();
        }
        // 累计 10 胜 → 通关（战斗回放照常播放，结算时展示通关画面）
        if (getState().totalWins >= 10) {
          useAutoChessStore.setState({ isVictory: true });
          // 整局通关结算 ELO（异步，不影响战斗回放流程）
          completeGame({
            playerId: pid,
            gameId: String(getState().gameSeed),
            result: 'win',
            daysSurvived: getState().currentDay,
            totalWins: getState().totalWins,
            finalHp: getState().playerHp,
          }).then(r => getState().setPlayerRank(r)).catch(() => {});
        }
      } else {
        const newHp = getState().playerHp - getState().currentDay;
        if (newHp <= 0) {
          SoundManager.play('phase.gameOver');
          getState().setPhase('gameover'); setBattlePhase('idle');
          // 整局出局结算 ELO（异步）
          completeGame({
            playerId: pid,
            gameId: String(getState().gameSeed),
            result: 'loss',
            daysSurvived: getState().currentDay,
            totalWins: getState().totalWins,
            finalHp: 0,
          }).then(r => getState().setPlayerRank(r)).catch(() => {});
          gameLogger.log('game:gameOver', '游戏结束，HP归零', { day: getState().currentDay, totalWins: getState().totalWins },
            battleResultAfter, gameLogger.captureState(getState));
          return;
        }
        SoundManager.play('battle.defeat');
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
      gameLogger.log('error:api', `匹配/战斗失败: ${msg}`, { error: msg },
        battleBefore, gameLogger.captureState(getState));
    }
  }, []);

  /** 战斗回放结束 → 显示结算画面 */
  const handleReplayComplete = useCallback(() => {
    setBattlePhase('settle');
  }, []);

  /** 🔄 重新播放战斗动画 */
  const handleReplay = useCallback(() => {
    setShowCardBacks(false);
    setReplayKey(k => k + 1);
    setBattlePhase('replaying');
  }, []);

  /** 📊 计算双方逐卡统计（用于卡背展示） */
  const playerNonEmptyCards = useMemo(
    () => handCards.filter((c): c is AcCard => c !== null),
    [handCards],
  );
  const oppNonEmptyCards = useMemo(
    () => opponent ? opponent.handCards.filter((c): c is AcCard => c !== null) : [],
    [opponent],
  );
  const playerCardStats = useMemo(
    () => battleEvents ? computePerCardStats(battleEvents, playerNonEmptyCards, 'player') : [],
    [battleEvents, playerNonEmptyCards],
  );
  const oppCardStats = useMemo(
    () => battleEvents ? computePerCardStats(battleEvents, oppNonEmptyCards, 'opponent') : [],
    [battleEvents, oppNonEmptyCards],
  );

  // ─── 游戏操作 ─────────────────────────────────────

  const handleCardClick = useCallback((idx: number) => {
    const clickBefore = gameLogger.captureState(getState);
    const s = getState();
    const prevSelected = s.selectedHandIdx;
    if (prevSelected === null) {
      SoundManager.play('card.select');
      s.setSelectedHandIdx(idx);
      gameLogger.log('card:select', `选中 ${idx + 1} 号位：${formatCard(s.handCards[idx]!)}`,
        { idx }, clickBefore, gameLogger.captureState(getState));
    } else if (prevSelected === idx) {
      SoundManager.play('card.deselect');
      s.setSelectedHandIdx(null);
      gameLogger.log('card:deselect', `取消选中 ${idx + 1} 号位`,
        { idx }, clickBefore, gameLogger.captureState(getState));
    } else {
      SoundManager.play('card.swap');
      s.swapHandCards(prevSelected, idx);
      s.setSelectedHandIdx(null);
      gameLogger.log('card:swap', `${prevSelected + 1} ↔ ${idx + 1} 号位互换`,
        { idx1: prevSelected, idx2: idx }, clickBefore, gameLogger.captureState(getState));
    }
  }, []);


  /** 出售动画：缩小消散 → 金币飘字 */
  const handleSellWithAnim = useCallback((idx: number, fromWarehouse: boolean) => {
    const sellBefore = gameLogger.captureState(getState);
    const s = getState();
    const card = fromWarehouse ? s.warehouseCards[idx] : s.handCards[idx];
    if (!card) return;
    const imgUrl = getCardImageUrl(card);
    const sellPrice = Math.floor((3 * card.rank) / 2);

    // 捕获卡牌 DOM 位置
    const selector = fromWarehouse
      ? `.ac-warehouse-zone .ac-card:nth-child(${idx + 1})`
      : `.ac-hand-board__grid [data-index="${idx}"] .ac-card`;
    const cardEl = document.querySelector<HTMLElement>(selector);
    const rect = cardEl?.getBoundingClientRect();

    // 执行出售（状态同步更新）
    s.sellCard(idx, fromWarehouse);
    SoundManager.play('shop.sell');

    gameLogger.log('shop:sell', `出售 ${formatCard(card)} 获得 ${sellPrice}金`,
      { idx, fromWarehouse, card: formatCard(card), sellPrice },
      sellBefore, gameLogger.captureState(getState));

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
    if (isTransitioningRef.current) return;
    isTransitioningRef.current = true;

    const nextDayBefore = gameLogger.captureState(getState);
    setBattlePhase('idle');
    setBattleEvents(null);
    setBattleStates([]);
    SoundManager.play('phase.dayAdvance');
    SoundManager.playBGM('shop_am');
    const fromDay = getState().currentDay;
    getState().advanceDay();
    const afterAdvance = gameLogger.captureState(getState);
    gameLogger.log('game:advanceDay', `进入第 ${getState().currentDay} 天`,
      { fromDay, toDay: getState().currentDay, newGold: getState().gold },
      nextDayBefore, afterAdvance);

    // 新一天自动存档
    getState().saveToServer().catch(() => {});

    // 显示早晨过渡动画（3.5s），结束后获取事件选择
    setPhaseOverlay({ phase: 'morning', day: getState().currentDay });
    // 注意：handleFetchEventChoice 在 overlay onComplete 中调用
  }, []);

  const moveToWarehouse = useCallback(() => {
    const mwBefore = gameLogger.captureState(getState);
    const s = getState();
    if (s.selectedHandIdx !== null) {
      const idx = s.selectedHandIdx;
      const card = s.handCards[idx];
      s.moveToWarehouse(s.selectedHandIdx);
      s.setSelectedHandIdx(null);
      if (card) {
        gameLogger.log('card:moveToWarehouse', `${formatCard(card)} 移入仓库`,
          { handIdx: idx, card: formatCard(card) },
          mwBefore, gameLogger.captureState(getState));
      }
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

  // 页面可见性变化音效
  useEffect(() => {
    if (pageVisible) {
      SoundManager.play('ui.resume');
    } else {
      SoundManager.play('ui.pause');
    }
  }, [pageVisible]);

  // ─── 卡牌详情（右键打开） ─────────────────────────

  const handleCardDetail = useCallback((idx: number) => {
    const s = getState();
    const card = s.handCards[idx];
    if (!card) return;
    const detail = computeCardDetail(s.handCards, idx, s.activeSynergies);
    if (!detail) return;
    const rect = document.querySelector(`[data-index="${idx}"]`)?.getBoundingClientRect();
    const x = rect ? rect.right + 8 : 200;
    const y = rect ? Math.max(10, rect.top - 20) : 200;
    setCardDetail({ detail, x, y });
  }, []);

  // ─── 键盘快捷键 ───────────────────────────────────

  useKeyboardShortcuts({
    onRefresh: !phaseOverlay && phase === 'shop' && battlePhase === 'idle' ? safeHandleRefresh : undefined,
    onMatchOrBattle: !phaseOverlay && phase === 'preparation' && battlePhase === 'idle' ? safeHandleStartBattle : undefined,
    onMerge: !phaseOverlay && selectedHandIdx !== null ? safeHandleMerge : undefined,
    onMoveToWarehouse: !phaseOverlay && selectedHandIdx !== null ? moveToWarehouse : undefined,
    onNextDay: !phaseOverlay && battleWinner && !isVictory && battlePhase !== 'replaying' ? safeHandleNextDay : undefined,
    onSelectCard: !phaseOverlay ? (idx) => {
      if (idx >= 0 && idx < getMaxSlots(currentDay) && handCards[idx] !== null) handleCardClick(idx);
    } : undefined,
    onEscape: !phaseOverlay ? () => {
      getState().setSelectedHandIdx(null);
      setCardDetail(null);
    } : undefined,
  });

  // ─── Toast 自动消失 ────────────────────────────
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => getState().setToast(null), 2500);
    return () => clearTimeout(id);
  }, [toast]);

  // ─── 渲染 ─────────────────────────────────────────

  // 新游戏且未选英雄 → 选英雄界面
  if (!hasSave && !heroId) {
    return <AcHeroSelect />;
  }

  return (
    <>
      <AcGameLayout
        leftPanel={
          battlePhase === 'settle' && battleWinner ? (
            <div className="ac-left__settle">
              {/* 🔍 战斗明细 / 🔄 回放 按钮 */}
              <div className="ac-left__settle-actions">
                <button
                  className={`ac-btn ac-btn--primary ac-btn--md ${showCardBacks ? 'is-active' : ''}`}
                  onClick={() => setShowCardBacks(v => !v)}
                  title="点击翻转卡牌查看对战数据明细"
                >
                  {showCardBacks ? '♠️ 卡牌正面' : '🔍 战斗明细'}
                </button>
                <button
                  className="ac-btn ac-btn--secondary ac-btn--md"
                  onClick={handleReplay}
                  title="重新播放战斗动画"
                >
                  🔄 回放
                </button>
              </div>
              <AcBattleSettlement
                winner={(battleWinner ?? 'player') as 'player' | 'opponent'}
                events={battleEvents ?? []}
                totalTime={totalBattleTime}
                playerCards={handCards}
                opponentCards={opponent?.handCards}
                day={currentDay}
                totalWins={totalWins}
                isVictory={isVictory}
                eloChange={playerRank}
                onNextDay={safeHandleNextDay}
                onRestart={() => getState().resetGame()}
              />
            </div>
          ) : (
            <div className="ac-left__inner">
              <div className="ac-left__topbar">
                <AcTopBar
                  day={currentDay}
                  hp={playerHp}
                  gold={gold}
                  totalWins={totalWins}
                  playerRank={playerRank ? {
                    elo: playerRank.newElo,
                    tier: playerRank.tier,
                    level: playerRank.level,
                  } : null}
                  onOpenLeaderboard={() => setShowLeaderboard(true)}
                />
              </div>

              {/* 英雄头像区（与战斗回放面板位置一致） */}
              {heroId && (
                <div className="ac-left__hero">
                  <img
                    className="ac-left__hero-icon"
                    src={HEROES[heroId].imageUrl}
                    alt={HEROES[heroId].name}
                    draggable={false}
                    onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                  />
                  <div className="ac-left__hero-info">
                    <span className="ac-left__hero-name">{HEROES[heroId].name}</span>
                    <span className="ac-left__hero-title">{HEROES[heroId].title}</span>
                  </div>
                </div>
              )}

              {/* 流派面板 */}
              {battlePhase !== 'settle' && (
                <AcSynergyPanel synergies={activeSynergies} />
              )}

              <div className="ac-left__spacer" />
              <AcWarehousePanel
                cards={warehouseCards}
                onCardClick={handleWarehouseCardClick}
                onShopDrop={handleWarehouseShopDrop}
                onHandDrop={handleWarehouseHandDrop}
              />
            </div>
          )
        }
        centerPanel={
          <>
            {/* ── VS 加载画面 ────────────────────────── */}
            {battlePhase === 'loading' && opponent ? (
              <div className="ac-phase-wrap" key="phase-loading">
              <AcBattleLoading
                playerName={playerName}
                opponent={opponent}
                playerHeroId={heroId}
              />
              </div>
            ) : battlePhase === 'replaying' && opponent ? (
              /* ── 战斗回放动画 ────────────────────── */
              <div className="ac-phase-wrap" key={`phase-replaying-${replayKey}`}>
              <AcBattleAnimator
                opponent={opponent}
                playerCards={handCards}
                events={battleEvents!}
                states={battleStates}
                totalTime={totalBattleTime}
                maxHp={300}
                playerName={playerName}
                playerHeroId={heroId}
                onComplete={handleReplayComplete}
              />
              </div>
            ) : battlePhase === 'settle' && opponent ? (
              /* ── 结算 — 展示对局阵容 ────────────── */
              <div className="ac-phase-wrap" key="phase-settle">
              <AcBattleField
                opponent={opponent}
                playerCards={handCards}
                selectedIdx={null}
                onCardClick={() => {}}
                playerHp={battlePlayerHp}
                opponentHp={battleOpponentHp}
                maxHp={300}
                playerName={playerName}
                playerHeroId={heroId}
                showCardBacks={showCardBacks}
                playerCardStats={playerCardStats}
                opponentCardStats={oppCardStats}
              />
              </div>
            ) : (
              <div className="ac-phase-wrap" key="phase-shop">
                <div className="ac-center__shop-layout">
                  {/* ── 上半：商店/仓库 ──────────────────── */}
                  <div className="ac-center__shop-area">
                  {/* ── 事件结果展示（奖励可点击领取，只留离开按钮）── */}
                  {eventResult && (() => {
                    const hasTangible = !!(eventResult.card || eventResult.goldAmount || eventResult.hpAmount || eventResult.infusedPreviewCard);
                    return (
                    <div className="ac-section ac-shop">
                      <div className="ac-shop__title-row">
                        <strong className="ac-shop__title-text">
                          ✨ 事件结果
                        </strong>
                        <span className="ac-shop__hint" style={{ marginLeft: 8, flex: 1 }}>{eventResult.message}</span>
                        <div className="ac-shop__spacer" />
                        <button className="ac-btn ac-btn--secondary" onClick={handleEventResultLeave}>
                          🚪 离开
                        </button>
                      </div>

                      <div className="ac-shop__event-result">
                        {/* 卡牌奖励（点击领取） */}
                        {eventResult.card && !eventResult.infusedPreviewCard && (
                          <div className={`ac-shop__item ${eventRewardClaimed ? 'is-claimed' : ''}`} onClick={!eventRewardClaimed ? handleClaimEventReward : undefined}>
                            <div className="ac-shop__card ac-shop__card--result">
                              {eventRewardClaimed ? (
                                <div className="ac-shop__card ac-shop__card--empty" style={{ width: 'var(--card-width)', height: 'var(--card-height)' }} />
                              ) : (
                                <AcCardSlot card={eventResult.card} />
                              )}
                            </div>
                            <span className="ac-shop__price">{eventRewardClaimed ? '已领取' : '🎁 点击领取'}</span>
                          </div>
                        )}

                        {/* 金币奖励（点击领取；领取后消失，不占空位） */}
                        {eventResult.goldAmount && !eventRewardClaimed && (
                          <div className="ac-shop__item" onClick={handleClaimEventReward} style={{ cursor: 'pointer' }}>
                            <div className="ac-shop__event-icon">🪙</div>
                            <span className="ac-shop__event-value">+{eventResult.goldAmount}</span>
                            <span className="ac-shop__price">点击领取</span>
                          </div>
                        )}

                        {/* HP 恢复（点击领取；领取后消失，不占空位） */}
                        {eventResult.hpAmount && !eventRewardClaimed && (
                          <div className="ac-shop__item" onClick={handleClaimEventReward} style={{ cursor: 'pointer' }}>
                            <div className="ac-shop__event-icon">💎</div>
                            <span className="ac-shop__event-value">+{eventResult.hpAmount}</span>
                            <span className="ac-shop__price">点击领取</span>
                          </div>
                        )}

                        {/* ⭐ 星级灌注：不展示目标牌，点击后随机选一张升星（领取后消失） */}
                        {eventResult.infusedPreviewCard && !eventRewardClaimed && (
                          <div className="ac-shop__item" onClick={handleClaimEventReward} style={{ cursor: 'pointer' }}>
                            <div className="ac-shop__event-icon">⭐</div>
                            <span className="ac-shop__event-value">随机升星</span>
                            <span className="ac-shop__price">点击升星</span>
                          </div>
                        )}
                      </div>

                      {/* 无实物奖励 → 不展示奖励区，仅提示 */}
                      {!hasTangible && (
                        <div className="ac-shop__event-result" style={{ justifyContent: 'center', padding: 'clamp(16px, 2vw, 32px)' }}>
                          <span className="ac-shop__price" style={{ fontSize: 'var(--font-body)' }}>点击「离开」继续</span>
                        </div>
                      )}
                    </div>
                    );
                  })()}
                  {!eventResult && phase === 'shop-choice' && (
                    <AcShopPanel
                      items={[]}
                      gold={gold}
                      shopType={null}
                      shopOptions={shopOptions}
                      eventChoice={eventChoice}
                      shopError={error}
                      eventsRemaining={eventsRemaining}
                      onSelectShop={handleSelectShop}
                      onSelectEvent={handleSelectEvent}
                      onBuy={() => {}}
                      onRefresh={() => {}}
                      onLeaveShop={() => {}}
                      onRetryOptions={handleRetryShopOptions}
                    />
                  )}
                  {phase === 'shop' && (
                    <AcShopPanel
                      items={shopItems ?? []}
                      gold={gold}
                      shopType={shopType}
                      shopOptions={null}
                      eventsRemaining={eventsRemaining}
                      hasRefreshedToday={hasRefreshedToday}
                      onSelectShop={handleSelectShop}
                      onBuy={(i) => handleBuyCard(i)}
                      onRefresh={safeHandleRefresh}
                      onLeaveShop={handleLeaveShop}
                      onSellFromHand={(handIdx) => handleSellWithAnim(handIdx, false)}
                      onSellFromWarehouse={(whIdx) => handleSellWithAnim(whIdx, true)}
                      // 萃取/融合/换色/换点
                      handCards={handCards}
                      warehouseCards={warehouseCards}
                      onExtract={handleExtract}
                      onFuse={handleFuse}
                      onRecolor={handleRecolor}
                      onRepoint={handleRepoint}
                      isTransforming={isTransforming}
                      resultCards={extractResult ?? fuseResult ?? recolorResult ?? repointResult ?? undefined}
                      onTakeResult={
                        shopType === 'extract' ? handleTakeExtractResult
                        : shopType === 'fuse' ? handleTakeFuseResult
                        : shopType === 'recolor' ? handleTakeRecolorResult
                        : shopType === 'repoint' ? handleTakeRepointResult
                        : undefined
                      }
                    />
                  )}
                  {phase === 'preparation' && (
                    <AcShopPanel
                      items={shopItems ?? []}
                      gold={gold}
                      shopType={shopType}
                      shopOptions={null}
                      eventsRemaining={eventsRemaining}
                      hasRefreshedToday={hasRefreshedToday}
                      onSelectShop={handleSelectShop}
                      onBuy={(i) => handleBuyCard(i)}
                      onRefresh={undefined}
                      onLeaveShop={undefined}
                      onMatch={battlePhase === 'idle' ? safeHandleStartBattle : undefined}
                      onSellFromHand={(handIdx) => handleSellWithAnim(handIdx, false)}
                      onSellFromWarehouse={(whIdx) => handleSellWithAnim(whIdx, true)}
                    />
                  )}

                </div>

                <div className="ac-center__board-area">
                  <AcHandBoard
                    cards={handCards}
                    selectedIdx={selectedHandIdx}
                    maxSlots={getMaxSlots(currentDay)}
                    onCardClick={handleCardClick}
                    onCardDetail={handleCardDetail}
                    onCardDragStart={handleDragStart}
                    onCardDragOver={handleDragOver}
                    onCardDrop={handleDrop}
                    onShopDrop={(shopIdx, pos) => getState().buyCardToPosition(shopIdx, pos)}
                    onWarehouseDrop={(whIdx, pos) => getState().moveFromWarehouseToPosition(whIdx, pos)}
                  />

                  </div>
                </div>
              </div>
            )}
          </>
        }
      />

      {/* ── 阶段过渡动画覆盖层 ──────────────────── */}
      {phaseOverlay && (
        <AcPhaseOverlay
          phase={phaseOverlay.phase}
          day={phaseOverlay.day}
          onComplete={() => {
            const phase = phaseOverlay.phase;
            setPhaseOverlay(null);
            isTransitioningRef.current = false;

            // 根据动画类型执行后续逻辑
            if (phase === 'morning') {
              // 早晨：获取事件选择
              const s = getState();
              handleFetchEventChoice(s.currentDay, 0);
            } else if (phase === 'afternoon') {
              // 下午：获取下一事件选择
              const s = getState();
              const nextEventIndex = 2 - s.eventsRemaining;
              handleFetchEventChoice(s.currentDay, nextEventIndex);
            }
            // 夜晚：无需额外操作，已在 preparation
          }}
        />
      )}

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
      {error && (
        <div className="ac-toast" onClick={() => getState().setError(null)}>{error}</div>
      )}

      {/* 成功 Toast 通知 */}
      {toast && (
        <div className="ac-toast is-success" onClick={() => getState().setToast(null)}>
          {toast}
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="ac-loading">⏳</div>
      )}

      {/* 失焦暂停提示 */}
      {!pageVisible && (
        <div className="ac-pause-overlay">
          <span className="ac-pause-overlay__text">⏸ 已暂停</span>
        </div>
      )}

      {/* 排行榜弹窗 */}
      {showLeaderboard && (
        <AcLeaderboard
          playerId={pid}
          onClose={() => setShowLeaderboard(false)}
        />
      )}
    </>
  );
}
