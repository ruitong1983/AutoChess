/**
 * 自走棋扑克模式 — 商店面板
 *
 * 支持：
 * - 选店模式（shop-choice）：展示 2 个店选项
 * - 购物模式（shop）：展示 5 张商品 + 刷新 + 离开
 * - 萃取模式（shop+extract）：拖1张牌→均分为2张
 * - 融合模式（shop+fuse）：拖2张同花色同星级→合1张
 * - 购买卡牌（点击）
 * - 刷新商店
 * - 从手牌/仓库拖入出售
 * - 商品的 staggered 入场动画
 */
import { useRef, useState, useCallback, useEffect } from 'react';
import type { ShopItem, ShopType, EventChoiceResponse, ChoiceSlot, EventType } from '../../types/protocol.js';
import type { HandCard } from '../../types/store.js';
import type { AcCard, AcRank } from '../../types/card.js';
import { AcCardSlot } from '../ac-card/AcCardSlot.js';
import './AcShopPanel.scss';

// ─── 萃取/融合费用 ──────────────────────────────────

/** 萃取费用：★=1, ★★=2, ★★★=4, ★★★★=8 */
export function calcExtractFee(rank: AcRank): number {
  return rank;
}

/** 融合费用：★=2, ★★=4, ★★★=8, ★★★★=16 */
export function calcFuseFee(rank: AcRank): number {
  return rank * 2;
}

// ─── 店类型展示信息 ──────────────────────────────────

const SHOP_DISPLAY: Record<ShopType, { icon: string; name: string; desc: string }> = {
  red:     { icon: '🔴', name: '红牌店', desc: '仅 ♥♦ 红色花色' },
  black:   { icon: '⚫', name: '黑牌店', desc: '仅 ♠♣ 黑色花色' },
  small:   { icon: '2️⃣', name: '小牌店', desc: '仅 2-6 数值' },
  medium:  { icon: '6️⃣', name: '中牌店', desc: '仅 6-10 数值' },
  large:   { icon: '🔟', name: '大牌店', desc: '仅 10-A 数值' },
  silver:  { icon: '⚪', name: '白银店', desc: '仅 ★★ 白银' },
  gold:    { icon: '🟡', name: '黄金店', desc: '仅 ★★★ 黄金' },
  rainbow: { icon: '🌈', name: '彩虹店', desc: '仅 ★★★★ 彩虹' },
  extract: { icon: '✂️', name: '萃取店', desc: '1 张牌 → 均分 2 张' },
  fuse:    { icon: '🔗', name: '融合店', desc: '2 张同花同星 → 合 1 张' },
  even:    { icon: '4️⃣', name: '偶数店', desc: '仅偶数 2,4,6,8,10,12,14' },
  odd:     { icon: '5️⃣', name: '奇数店', desc: '仅奇数 3,5,7,9,11,13' },
  sale:    { icon: '🏷️', name: '折扣店', desc: '全卡池，每张 -1 金' },
  recolor: { icon: '🎨', name: '换色店', desc: '保持数值 → 随机花色' },
  repoint: { icon: '🔄', name: '换点店', desc: '保持花色 → 随机数值' },
};

// ─── 事件类型展示信息 ────────────────────────────────

const EVENT_DISPLAY: Record<EventType, { icon: string; name: string; desc: string }> = {
  'suit-heart':    { icon: '♥️', name: '红桃赠礼', desc: '随机获得一张 ♥ 牌' },
  'suit-diamond':  { icon: '♦️', name: '方块赠礼', desc: '随机获得一张 ♦ 牌' },
  'suit-spade':    { icon: '♠️', name: '黑桃赠礼', desc: '随机获得一张 ♠ 牌' },
  'suit-club':     { icon: '♣️', name: '梅花赠礼', desc: '随机获得一张 ♣ 牌' },
  'number-small':  { icon: '2️⃣', name: '小牌赠礼', desc: '随机获得一张 2-6 牌' },
  'number-medium': { icon: '6️⃣', name: '中牌赠礼', desc: '随机获得一张 6-10 牌' },
  'number-large':  { icon: '🔟', name: '大牌赠礼', desc: '随机获得一张 10-A 牌' },
  'gold-gift':     { icon: '🪙', name: '金币馈赠', desc: '获得额外金币' },
  'silver-gift':   { icon: '⚪', name: '白银赠礼', desc: '随机获得一张 ★★ 牌' },
  'star-infusion': { icon: '⭐', name: '星级灌注', desc: '手牌随机升 1 星' },
  'hp-gift':       { icon: '💎', name: '筹码馈赠', desc: '恢复 5 HP' },
  'gold-gift-rank': { icon: '🟡', name: '黄金赠礼', desc: '随机获得一张 ★★★ 牌' },
  'rainbow-gift':  { icon: '🌈', name: '彩虹赠礼', desc: '随机获得一张 ★★★★ 牌' },
};

// ─── 槽位条目 ──────────────────────────────────────

interface SlotEntry {
  card: AcCard;
  source: 'hand' | 'warehouse';
  index: number;
}

// ─── Props 类型 ──────────────────────────────────────

export interface AcShopPanelProps {
  /** 商店商品列表（购物模式） */
  items: (ShopItem | null)[];
  gold: number;
  /** 当前店类型（null=未选店，选店模式） */
  shopType: ShopType | null;
  /** 今日商店选项（选店模式展示用） */
  shopOptions: [ShopType, ShopType] | null;
  /** 事件选择数据（3 混排选项模式） */
  eventChoice?: EventChoiceResponse | null;
  /** 选店模式加载出错时的错误信息 */
  shopError?: string | null;
  /** 重试加载商店选项 */
  onRetryOptions?: () => void;
  /** 今天是否已刷新 */
  hasRefreshedToday?: boolean;
  /** 今日剩余事件次数 */
  eventsRemaining?: number;

  // ── 选店/选事件 ──
  onSelectShop?: (type: ShopType) => void;
  /** 选择事件 */
  onSelectEvent?: (eventType: EventType) => void;

  // ── 购买/刷新/离开 ──
  onBuy: (idx: number) => void;
  onRefresh?: () => void;
  onLeaveShop?: () => void;

  // ── 备战匹配 ──
  onMatch?: () => void;

  // ── 出售 ──
  onSellFromHand?: (handIdx: number) => void;
  onSellFromWarehouse?: (warehouseIdx: number) => void;

  // ── 萃取/融合 ──
  /** 手牌列表（萃取/融合选牌用，仅在提取/融合店时需要） */
  handCards?: HandCard[];
  /** 仓库列表 */
  warehouseCards?: AcCard[];
  /** 执行萃取 */
  onExtract?: (card: AcCard) => void;
  /** 执行融合 */
  onFuse?: (cardA: AcCard, cardB: AcCard) => void;
  /** 执行换色 */
  onRecolor?: (card: AcCard) => void;
  /** 执行换点 */
  onRepoint?: (card: AcCard) => void;
  /** 操作进行中（API 调用 + 动画） */
  isTransforming?: boolean;
  /** 萃取/融合结果卡（操作完成后填充，用于展示） */
  resultCards?: AcCard[];
  /** 点击结果卡拿走 */
  onTakeResult?: (idx: number) => void;
}

// ─── 组件 ────────────────────────────────────────────

export function AcShopPanel({
  items, gold, shopType, shopOptions, eventChoice, hasRefreshedToday, eventsRemaining,
  shopError, onRetryOptions,
  onSelectShop, onSelectEvent, onBuy, onRefresh, onLeaveShop, onMatch,
  onSellFromHand, onSellFromWarehouse,
  handCards, warehouseCards, onExtract, onFuse, onRecolor, onRepoint,
  isTransforming, resultCards, onTakeResult,
}: AcShopPanelProps) {
  const [dragOver, setDragOver] = useState(false);
  // 选店模式：点击确认动画
  const [selectedShop, setSelectedShop] = useState<string | null>(null);

  // ── 萃取/融合内部状态 ─────────────────────────
  /** 萃取槽位 */
  const [extractSlot, setExtractSlot] = useState<SlotEntry | null>(null);
  /** 融合双槽位 */
  const [fuseSlots, setFuseSlots] = useState<[SlotEntry | null, SlotEntry | null]>([null, null]);
  /** 换色槽位 */
  const [recolorSlot, setRecolorSlot] = useState<SlotEntry | null>(null);
  /** 换点槽位 */
  const [repointSlot, setRepointSlot] = useState<SlotEntry | null>(null);

  // 在组件卸载或结果出现时重置槽位
  const prevShopType = useRef(shopType);
  if (prevShopType.current !== shopType) {
    prevShopType.current = shopType;
    setExtractSlot(null);
    setFuseSlots([null, null]);
    setRecolorSlot(null);
    setRepointSlot(null);
  }

  // ── 验证萃取条件 ───────────────────────────────
  const freeSlots = handCards
    ? (9 - handCards.filter(Boolean).length) + (warehouseCards ? 5 - warehouseCards.length : 0)
    : 0;

  const canExtract = extractSlot !== null
    && extractSlot.card.number > 3
    && gold >= calcExtractFee(extractSlot.card.rank)
    && freeSlots >= 1
    && !isTransforming;

  const extractDisabledReason = extractSlot
    ? extractSlot.card.number <= 3
      ? '点数 2/3 不可萃取'
      : gold < calcExtractFee(extractSlot.card.rank)
        ? `金币不足（需 ${calcExtractFee(extractSlot.card.rank)}）`
        : freeSlots < 1
          ? '没有空位'
          : ''
    : '请拖入卡牌';

  // ── 验证融合条件 ───────────────────────────────
  const [slotA, slotB] = fuseSlots;
  const fuseSameSuit = slotA && slotB && slotA.card.suit === slotB.card.suit;
  const fuseSameRank = slotA && slotB && slotA.card.rank === slotB.card.rank;
  const fuseSum = slotA && slotB ? slotA.card.number + slotB.card.number : 0;
  const fuseSumOk = fuseSum <= 14;
  const fuseFee = slotA ? calcFuseFee(slotA.card.rank) : 0;

  const canFuse = slotA !== null
    && slotB !== null
    && fuseSameSuit
    && fuseSameRank
    && fuseSumOk
    && gold >= fuseFee
    && freeSlots >= 1
    && !isTransforming;

  // ── 验证换色条件 ───────────────────────────────
  const canRecolor = recolorSlot !== null
    && gold >= 2
    && !isTransforming;

  const recolorDisabledReason = recolorSlot
    ? gold < 2
      ? '金币不足（需 2 金）'
      : ''
    : '请拖入卡牌';

  // ── 验证换点条件 ───────────────────────────────
  const canRepoint = repointSlot !== null
    && gold >= 2
    && !isTransforming;

  const repointDisabledReason = repointSlot
    ? gold < 2
      ? '金币不足（需 2 金）'
      : ''
    : '请拖入卡牌';

  // ── 商店刷新翻牌动画相位 ──────────────────────
  const [refreshPhase, setRefreshPhase] = useState<'idle' | 'exiting' | 'sweeping' | 'entering'>('idle');
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRefreshRef = useRef(false); // 标记本次 item 变化来自刷新按钮

  // 组件卸载时清理刷新定时器
  useEffect(() => {
    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, []);

  // ── 跟踪 items 变化 → 触发 staggered 重播 ────
  const prevItemsKey = useRef('');
  const [animVersion, setAnimVersion] = useState(0);
  const currentKey = items.map(c => c?.card?.id ?? '').join(',');
  if (currentKey !== prevItemsKey.current) {
    prevItemsKey.current = currentKey;
    setAnimVersion(v => v + 1);
    // 仅当本次变化来自刷新按钮时才播进入动画
    if (pendingRefreshRef.current) {
      pendingRefreshRef.current = false;
      setRefreshPhase('exiting');
      // 0.15s 翻出 → 0.35s 扫光 → staggered 翻入
      setTimeout(() => setRefreshPhase('sweeping'), 150);
      setTimeout(() => {
        setRefreshPhase('entering');
        setTimeout(() => setRefreshPhase('idle'), 400);
      }, 500); // 150 + 350
    }
  }

  // ── 拖拽开始：商店商品 ────────────────────────
  const handleDragStart = (idx: number, e: React.DragEvent) => {
    e.dataTransfer.setData('shop-buy', String(idx));
    e.dataTransfer.effectAllowed = 'move';
  };

  /** 检查拖拽类型：手牌(text/plain) 或 仓库(warehouse-move) */
  const isValidSellDrag = (types: readonly string[] | DOMStringList): boolean => {
    return Array.from(types).some(t => t === 'text/plain' || t === 'warehouse-move');
  };

  // ── 查看卡牌数据 ──────────────────────────────
  const lookupCard = useCallback((_types: readonly string[] | DOMStringList, data: DataTransfer): SlotEntry | null => {
    const handIdx = data.getData('text/plain');
    if (handIdx !== '' && handCards) {
      const card = handCards[parseInt(handIdx, 10)];
      if (card) return { card, source: 'hand' as const, index: parseInt(handIdx, 10) };
    }
    const whIdx = data.getData('warehouse-move');
    if (whIdx !== '' && warehouseCards) {
      const card = warehouseCards[parseInt(whIdx, 10)];
      if (card) return { card, source: 'warehouse' as const, index: parseInt(whIdx, 10) };
    }
    return null;
  }, [handCards, warehouseCards]);

  // ── 出售区拖拽 ────────────────────────────────
  const handleSellDragOver = (e: React.DragEvent) => {
    if (isValidSellDrag(e.dataTransfer.types)) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      setDragOver(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget === e.target) {
      setDragOver(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);

    const handIdx = e.dataTransfer.getData('text/plain');
    if (handIdx !== '' && onSellFromHand) {
      onSellFromHand(parseInt(handIdx, 10));
      return;
    }

    const whIdx = e.dataTransfer.getData('warehouse-move');
    if (whIdx !== '' && onSellFromWarehouse) {
      onSellFromWarehouse(parseInt(whIdx, 10));
    }
  };

  // ── 萃取/融合槽位拖拽 ─────────────────────────
  const handleSlotDragOver = (e: React.DragEvent) => {
    if (isValidSellDrag(e.dataTransfer.types)) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
    }
  };

  const handleExtractSlotDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const entry = lookupCard(e.dataTransfer.types, e.dataTransfer);
    if (!entry) return;
    setExtractSlot(prev => prev?.card.id === entry.card.id ? prev : entry);
  };

  const handleFuseSlotDrop = (slotIdx: number) => (e: React.DragEvent) => {
    e.preventDefault();
    const entry = lookupCard(e.dataTransfer.types, e.dataTransfer);
    if (!entry) return;
    setFuseSlots(prev => {
      const next: [SlotEntry | null, SlotEntry | null] = [...prev];
      // 如果该槽位已有同张卡，跳过
      if (next[slotIdx]?.card.id === entry.card.id) return prev;
      // 如果另一槽位已有同张卡，跳过（防同一张卡放入两个槽）
      const otherIdx = slotIdx === 0 ? 1 : 0;
      if (next[otherIdx]?.card.id === entry.card.id) return prev;
      next[slotIdx] = entry;
      return next;
    });
  };

  /** 点击清空槽位 */
  const handleClearSlot = (slotIdx: number) => {
    setFuseSlots(prev => {
      const next: [SlotEntry | null, SlotEntry | null] = [...prev];
      next[slotIdx] = null;
      return next;
    });
  };

  const handleClearExtractSlot = () => setExtractSlot(null);

  const handleRecolorSlotDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const entry = lookupCard(e.dataTransfer.types, e.dataTransfer);
    if (!entry) return;
    setRecolorSlot(prev => prev?.card.id === entry.card.id ? prev : entry);
  };

  const handleRepointSlotDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const entry = lookupCard(e.dataTransfer.types, e.dataTransfer);
    if (!entry) return;
    setRepointSlot(prev => prev?.card.id === entry.card.id ? prev : entry);
  };

  const handleClearRecolorSlot = () => setRecolorSlot(null);
  const handleClearRepointSlot = () => setRepointSlot(null);

  // ── 执行操作 ──────────────────────────────────
  const handleDoExtract = () => {
    if (!canExtract || !extractSlot || !onExtract) return;
    onExtract(extractSlot.card);
  };

  const handleDoFuse = () => {
    if (!canFuse || !slotA || !slotB || !onFuse) return;
    onFuse(slotA.card, slotB.card);
  };

  const handleDoRecolor = () => {
    if (!canRecolor || !recolorSlot || !onRecolor) return;
    onRecolor(recolorSlot.card);
  };

  const handleDoRepoint = () => {
    if (!canRepoint || !repointSlot || !onRepoint) return;
    onRepoint(repointSlot.card);
  };

  // ── 选店模式 · 加载中 ──────────────────────────
  // 注意：备战阶段（onMatch 存在）时，shopType/shopOptions/eventChoice 均为空，
  // 但不应显示加载状态，应由后续的备战 UI 处理
  if (!shopType && !shopOptions && !eventChoice && !onMatch) {
    return (
      <div className="ac-section ac-shop ac-shop--choose">
        <div className="ac-shop__title-row">
          <strong className="ac-shop__title-text">
            🌅 加载中...
          </strong>
        </div>
        <div className="ac-shop__loading">
          {shopError ? (
            <>
              <span className="ac-shop__loading-error">⚠️ {shopError}</span>
              {onRetryOptions && (
                <button className="ac-btn ac-btn--primary" onClick={onRetryOptions}>
                  🔄 重新连接
                </button>
              )}
            </>
          ) : (
            <>
              <span className="ac-shop__loading-spinner" />
              <span>正在准备商店...</span>
            </>
          )}
        </div>
      </div>
    );
  }

  // ── 选店/选事件模式（翻牌动画）─────────────────────
  if (!shopType && (shopOptions || eventChoice)) {
    // 如果 eventChoice 存在 → 展示 3 混排；否则回退展示 2 商店（向后兼容）
    const slots: (ChoiceSlot | ShopType)[] = eventChoice
      ? eventChoice.slots
      : shopOptions!;

    return (
      <div className="ac-section ac-shop ac-shop--choose">
        <div className="ac-shop__title-row">
          <strong className="ac-shop__title-text">
            {eventsRemaining === 2 ? '🌅 上午选择' : '🌇 下午选择'}
            {eventsRemaining !== undefined && (
              <span className="ac-shop__event-count">（{eventsRemaining}/2）</span>
            )}
          </strong>
        </div>
        <div className={`ac-shop__options ${eventChoice ? 'ac-shop__options--triple' : ''}`}>
          {slots.map((slot, i) => {
            // 3 混排模式
            if (eventChoice && (slot as ChoiceSlot).kind) {
              const cs = slot as ChoiceSlot;
              const isShop = cs.kind === 'shop';
              const isSelected = selectedShop === `slot-${i}`;
              const shopInfo = isShop
                ? SHOP_DISPLAY[cs.shopType] || { icon: '🃏', name: cs.shopType, desc: '' }
                : null;
              const eventInfo = !isShop
                ? EVENT_DISPLAY[cs.eventType] || { icon: '🎲', name: cs.eventType, desc: '' }
                : null;

              return (
                <button
                  key={`slot-${i}`}
                  className={`ac-shop__option-card${isSelected ? ' is-confirmed' : ''} ${isShop ? 'ac-shop__option-card--shop' : 'ac-shop__option-card--event'}`}
                  onClick={() => {
                    if (selectedShop) return;
                    setSelectedShop(`slot-${i}`);
                    setTimeout(() => {
                      if (isShop) {
                        onSelectShop?.(cs.shopType);
                      } else {
                        onSelectEvent?.(cs.eventType);
                      }
                    }, 300);
                  }}
                >
                  <div className="ac-shop__option-content">
                    <span className="ac-shop__option-icon">{isShop ? shopInfo!.icon : eventInfo!.icon}</span>
                    <span className="ac-shop__option-name">{isShop ? shopInfo!.name : eventInfo!.name}</span>
                    <span className="ac-shop__option-desc">{isShop ? shopInfo!.desc : eventInfo!.desc}</span>
                    <span className="ac-shop__option-badge">
                      {i === 0 ? '🛒' : i === 2 ? '🎲' : cs.kind === 'shop' ? '🛒' : '🎲'}
                    </span>
                  </div>
                </button>
              );
            }

            // 回退：2 商店模式（旧版）
            const type = slot as ShopType;
            const info = SHOP_DISPLAY[type] || { icon: '🃏', name: type, desc: '' };
            const isSelected = selectedShop === type;
            return (
              <button
                key={type}
                className={`ac-shop__option-card${isSelected ? ' is-confirmed' : ''}`}
                onClick={() => {
                  if (selectedShop) return;
                  setSelectedShop(type);
                  setTimeout(() => onSelectShop?.(type), 300);
                }}
              >
                <div className="ac-shop__option-content">
                  <span className="ac-shop__option-icon">{info.icon}</span>
                  <span className="ac-shop__option-name">{info.name}</span>
                  <span className="ac-shop__option-desc">{info.desc}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // ── 萃取 操作界面（结果展示之前） ──────────────
  if (shopType === 'extract' && !resultCards) {
    return (
      <div className={`ac-section ac-shop ac-shop--operation ${isTransforming ? 'is-transforming' : ''}`}>
        {/* 标题栏 */}
        <div className="ac-shop__title-row">
          <strong className="ac-shop__title-text">
            ✂️ 萃取店
          </strong>
          {onLeaveShop && (
            <button className="ac-btn ac-btn--secondary" onClick={onLeaveShop} style={{ marginLeft: 'auto' }}>
              🚪 离开
            </button>
          )}
        </div>

        {/* 操作说明 */}
        <div className="ac-shop__op-hint">
          从手牌或仓库拖入一张卡牌
        </div>

        {/* 萃取槽位 */}
        <div className="ac-shop__op-slots">
          <div
            className={`ac-shop__op-slot ${extractSlot ? 'is-filled' : ''}`}
            onDragOver={handleSlotDragOver}
            onDrop={handleExtractSlotDrop}
            onClick={extractSlot ? handleClearExtractSlot : undefined}
            title={extractSlot ? '点击取消' : '拖入卡牌'}
          >
            {extractSlot ? (
              <div className="ac-shop__op-slot-card">
                <AcCardSlot card={extractSlot.card} />
                <span className="ac-shop__op-slot-remove" onClick={handleClearExtractSlot}>✕</span>
              </div>
            ) : (
              <span className="ac-shop__op-slot-empty">📥 拖入</span>
            )}
          </div>
        </div>

        {/* 操作按钮 */}
        <div className="ac-shop__op-actions">
          {extractSlot && (
            <div className="ac-shop__op-fee">
              费用：🪙{calcExtractFee(extractSlot.card.rank)}
            </div>
          )}
          <button
            className="ac-btn ac-btn--primary"
            disabled={!canExtract}
            onClick={handleDoExtract}
          >
            {isTransforming ? '✨ 萃取中...' : '✂️ 萃取'}
          </button>
          {!canExtract && extractSlot && extractDisabledReason && (
            <div className="ac-shop__op-reason">{extractDisabledReason}</div>
          )}
        </div>

        {/* 拖拽出售提示 */}
        {onSellFromHand && (
          <div
            className={`ac-shop__sell-zone ${dragOver ? 'is-drag-over' : ''}`}
            onDragOver={handleSellDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {dragOver ? '📥 松开出售' : '📤 拖牌到此处出售'}
          </div>
        )}
      </div>
    );
  }

  // ── 换色 操作界面（结果展示之前） ──────────────
  if (shopType === 'recolor' && !resultCards) {
    return (
      <div className={`ac-section ac-shop ac-shop--operation ${isTransforming ? 'is-transforming' : ''}`}>
        {/* 标题栏 */}
        <div className="ac-shop__title-row">
          <strong className="ac-shop__title-text">
            🎨 换色店
          </strong>
          {onLeaveShop && (
            <button className="ac-btn ac-btn--secondary" onClick={onLeaveShop} style={{ marginLeft: 'auto' }}>
              🚪 离开
            </button>
          )}
        </div>

        {/* 操作说明 */}
        <div className="ac-shop__op-hint">
          从手牌或仓库拖入一张卡牌（保持数值，随机转换花色）
        </div>

        {/* 换色槽位 */}
        <div className="ac-shop__op-slots">
          <div
            className={`ac-shop__op-slot ${recolorSlot ? 'is-filled' : ''}`}
            onDragOver={handleSlotDragOver}
            onDrop={handleRecolorSlotDrop}
            onClick={recolorSlot ? handleClearRecolorSlot : undefined}
            title={recolorSlot ? '点击取消' : '拖入卡牌'}
          >
            {recolorSlot ? (
              <div className="ac-shop__op-slot-card">
                <AcCardSlot card={recolorSlot.card} />
                <span className="ac-shop__op-slot-remove" onClick={handleClearRecolorSlot}>✕</span>
              </div>
            ) : (
              <span className="ac-shop__op-slot-empty">📥 拖入</span>
            )}
          </div>
        </div>

        {/* 操作按钮 */}
        <div className="ac-shop__op-actions">
          {recolorSlot && (
            <div className="ac-shop__op-fee">
              费用：🪙2
            </div>
          )}
          <button
            className="ac-btn ac-btn--primary"
            disabled={!canRecolor}
            onClick={handleDoRecolor}
          >
            {isTransforming ? '✨ 换色中...' : '🎨 换色'}
          </button>
          {!canRecolor && recolorSlot && recolorDisabledReason && (
            <div className="ac-shop__op-reason">{recolorDisabledReason}</div>
          )}
        </div>

        {/* 拖拽出售提示 */}
        {onSellFromHand && (
          <div
            className={`ac-shop__sell-zone ${dragOver ? 'is-drag-over' : ''}`}
            onDragOver={handleSellDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {dragOver ? '📥 松开出售' : '📤 拖牌到此处出售'}
          </div>
        )}
      </div>
    );
  }

  // ── 换点 操作界面（结果展示之前） ──────────────
  if (shopType === 'repoint' && !resultCards) {
    return (
      <div className={`ac-section ac-shop ac-shop--operation ${isTransforming ? 'is-transforming' : ''}`}>
        {/* 标题栏 */}
        <div className="ac-shop__title-row">
          <strong className="ac-shop__title-text">
            🔢 换点店
          </strong>
          {onLeaveShop && (
            <button className="ac-btn ac-btn--secondary" onClick={onLeaveShop} style={{ marginLeft: 'auto' }}>
              🚪 离开
            </button>
          )}
        </div>

        {/* 操作说明 */}
        <div className="ac-shop__op-hint">
          从手牌或仓库拖入一张卡牌（保持花色，随机转换数值）
        </div>

        {/* 换点槽位 */}
        <div className="ac-shop__op-slots">
          <div
            className={`ac-shop__op-slot ${repointSlot ? 'is-filled' : ''}`}
            onDragOver={handleSlotDragOver}
            onDrop={handleRepointSlotDrop}
            onClick={repointSlot ? handleClearRepointSlot : undefined}
            title={repointSlot ? '点击取消' : '拖入卡牌'}
          >
            {repointSlot ? (
              <div className="ac-shop__op-slot-card">
                <AcCardSlot card={repointSlot.card} />
                <span className="ac-shop__op-slot-remove" onClick={handleClearRepointSlot}>✕</span>
              </div>
            ) : (
              <span className="ac-shop__op-slot-empty">📥 拖入</span>
            )}
          </div>
        </div>

        {/* 操作按钮 */}
        <div className="ac-shop__op-actions">
          {repointSlot && (
            <div className="ac-shop__op-fee">
              费用：🪙2
            </div>
          )}
          <button
            className="ac-btn ac-btn--primary"
            disabled={!canRepoint}
            onClick={handleDoRepoint}
          >
            {isTransforming ? '✨ 换点中...' : '🔄 换点'}
          </button>
          {!canRepoint && repointSlot && repointDisabledReason && (
            <div className="ac-shop__op-reason">{repointDisabledReason}</div>
          )}
        </div>

        {/* 拖拽出售提示 */}
        {onSellFromHand && (
          <div
            className={`ac-shop__sell-zone ${dragOver ? 'is-drag-over' : ''}`}
            onDragOver={handleSellDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {dragOver ? '📥 松开出售' : '📤 拖牌到此处出售'}
          </div>
        )}
      </div>
    );
  }

  // ── 融合 操作界面（结果展示之前） ──────────────
  if (shopType === 'fuse' && !resultCards) {
    return (
      <div className={`ac-section ac-shop ac-shop--operation ${isTransforming ? 'is-transforming' : ''}`}>
        {/* 标题栏 */}
        <div className="ac-shop__title-row">
          <strong className="ac-shop__title-text">
            🔗 融合店
          </strong>
          {onLeaveShop && (
            <button className="ac-btn ac-btn--secondary" onClick={onLeaveShop} style={{ marginLeft: 'auto' }}>
              🚪 离开
            </button>
          )}
        </div>

        {/* 操作说明 */}
        <div className="ac-shop__op-hint">
          拖入两张<strong>同花色 · 同星级</strong>卡牌
        </div>

        {/* 融合双槽位 */}
        <div className="ac-shop__op-slots ac-shop__op-slots--double">
          {[0, 1].map((slotIdx) => {
            const slotCard = fuseSlots[slotIdx];
            return (
              <div
                key={slotIdx}
                className={`ac-shop__op-slot ${slotCard ? 'is-filled' : ''}`}
                onDragOver={handleSlotDragOver}
                onDrop={handleFuseSlotDrop(slotIdx)}
              >
                {slotCard ? (
                  <div className="ac-shop__op-slot-card">
                    <AcCardSlot card={slotCard.card} />
                    <span
                      className="ac-shop__op-slot-remove"
                      onClick={() => handleClearSlot(slotIdx)}
                    >✕</span>
                  </div>
                ) : (
                  <span className="ac-shop__op-slot-empty">📥 {slotIdx + 1}</span>
                )}
              </div>
            );
          })}
        </div>

        {/* 条件提示 */}
        {slotA && slotB && !fuseSameSuit && (
          <div className="ac-shop__op-reason">❌ 花色不同</div>
        )}
        {slotA && slotB && fuseSameSuit && !fuseSameRank && (
          <div className="ac-shop__op-reason">❌ 星级不同</div>
        )}
        {slotA && slotB && fuseSameSuit && fuseSameRank && !fuseSumOk && (
          <div className="ac-shop__op-reason">❌ 点数之和 {fuseSum} 超过 14</div>
        )}

        {/* 操作按钮 */}
        <div className="ac-shop__op-actions">
          {slotA && (
            <div className="ac-shop__op-fee">
              费用：🪙{calcFuseFee(slotA.card.rank)}
              {slotB && fuseSameSuit && fuseSameRank && fuseSumOk && (
                <span className="ac-shop__op-preview">
                  → {slotA.card.number} + {slotB.card.number} = {fuseSum}
                </span>
              )}
            </div>
          )}
          <button
            className="ac-btn ac-btn--primary"
            disabled={!canFuse}
            onClick={handleDoFuse}
          >
            {isTransforming ? '✨ 融合中...' : '🔗 融合'}
          </button>
        </div>

        {/* 拖拽出售提示 */}
        {onSellFromHand && (
          <div
            className={`ac-shop__sell-zone ${dragOver ? 'is-drag-over' : ''}`}
            onDragOver={handleSellDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {dragOver ? '📥 松开出售' : '📤 拖牌到此处出售'}
          </div>
        )}
      </div>
    );
  }

  // ── 结果展示模式（萃取/融合完成后展示结果卡） ──
  if (resultCards && resultCards.length > 0 && onTakeResult) {
    const resultTitle = shopType === 'extract' ? '✂️ 萃取结果'
      : shopType === 'recolor' ? '🎨 换色结果'
      : shopType === 'repoint' ? '🔄 换点结果'
      : '🔗 融合结果';
    return (
      <div className={`ac-section ac-shop ${dragOver ? 'is-drag-over' : ''}`}>
        <div className="ac-shop__title-row">
          <strong className="ac-shop__title-text">
            {resultTitle}
          </strong>
          <span className="ac-shop__hint">点击卡牌领取（免费）</span>
          <div className="ac-shop__spacer" />
          {onLeaveShop && (
            <button className="ac-btn ac-btn--secondary" onClick={onLeaveShop}>
              🚪 离开
            </button>
          )}
        </div>

        <div className="ac-shop__items">
          {resultCards.map((card, i) => (
            <div
              key={`result-${i}`}
              className="ac-shop__item"
              style={{ animationDelay: `${i * 100 + 300}ms` }}
            >
              <div
                className="ac-shop__card ac-shop__card--result"
                onClick={() => onTakeResult(i)}
              >
                <AcCardSlot card={card} />
              </div>
              <span className="ac-shop__price">免费</span>
            </div>
          ))}
        </div>

        {onSellFromHand && (
          <div
            className={`ac-shop__sell-zone ${dragOver ? 'is-drag-over' : ''}`}
            onDragOver={handleSellDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {dragOver ? '📥 松开出售' : '📤 拖牌到此处出售'}
          </div>
        )}
      </div>
    );
  }

  // ── 购物模式 / 夜晚备战 ──────────────────────────
  return (
    <div
      className={`ac-section ac-shop ${dragOver ? 'is-drag-over' : ''}`}
      onDragOver={handleSellDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* ── 标题栏 ────────────────────────────────── */}
      <div className="ac-shop__title-row">
        <strong className="ac-shop__title-text">
          {onMatch ? '🌙 夜晚' : shopType ? SHOP_DISPLAY[shopType]?.name ?? '🛒 商店' : '🛒 商店'}
        </strong>
        {!onMatch && <span className="ac-shop__hint">拖牌出售</span>}
        <div className="ac-shop__spacer" />
        {onRefresh && shopType && (
          <button
            className="ac-btn ac-btn--primary"
            onClick={() => {
              if (!onRefresh || hasRefreshedToday || gold < 2) return;
              // 先播退出动画，再刷新
              setRefreshPhase('exiting');
              pendingRefreshRef.current = true;
              if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
              refreshTimerRef.current = setTimeout(() => {
                onRefresh();
              }, 250);
            }}
            disabled={hasRefreshedToday || gold < 2 || refreshPhase !== 'idle'}
          >
            🔄 {hasRefreshedToday ? '已刷新' : '刷新 (2金)'}
          </button>
        )}
        {onLeaveShop && shopType && (
          <button className="ac-btn ac-btn--secondary" onClick={onLeaveShop} style={{ marginLeft: 8 }}>
            🚪 离开
          </button>
        )}
      </div>

      {/* ── 商品列表（购物模式；夜晚备战时不展示）── */}
      {!onMatch && (
        <div className="ac-shop__items">
          {refreshPhase === 'sweeping' && <div className="ac-shop__sweep" />}
          {Array.from({ length: 3 }).map((_, i) => {
            const item = items && i < items.length ? items[i] : null;
            const canAfford = item ? gold >= item.price : false;
            const itemPhase = refreshPhase === 'exiting' || refreshPhase === 'sweeping' ? 'is-exiting'
              : refreshPhase === 'entering' ? 'is-entering'
              : '';

            return (
              <div
                key={`shop-${animVersion}-${i}`}
                className={`ac-shop__item ${itemPhase}`.trim()}
                style={{ animationDelay: `${i * 60}ms` }}
              >
                {item ? (
                  <div
                    className="ac-shop__card"
                    draggable
                    onDragStart={(e) => handleDragStart(i, e)}
                    onClick={() => canAfford && onBuy(i)}
                    style={{ opacity: canAfford ? 1 : 0.5 }}
                  >
                    <AcCardSlot card={item.card} />
                  </div>
                ) : (
                  <div className="ac-shop__card ac-shop__card--empty" />
                )}
                <span className="ac-shop__price">
                  {item ? `🪙${item.price}` : ' '}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* ── 拖拽出售提示 / 备战匹配 ────────────────── */}
      {onMatch ? (
        <div className="ac-shop__prep-actions">
          <button className="ac-btn ac-btn--primary ac-btn--lg" onClick={onMatch}>
            ⚔️ 匹配对手
          </button>
        </div>
      ) : (
        <div className="ac-shop__sell-zone">
          {dragOver ? '📥 松开出售' : '📤 拖牌到此处出售'}
        </div>
      )}
    </div>
  );
}
