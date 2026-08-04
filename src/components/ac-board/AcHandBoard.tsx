/**
 * 自走棋扑克模式 — 9 格战场棋盘（固定 9 槽）
 *
 * handCards 为固定 9 元素数组，(AcCard | null)[]，null = 空位。
 *
 * 悬停交互：
 * - 悬停卡牌 → 计算以该牌为中心的 5 张牌窗口
 * - 窗口内 5 张牌高亮，其余暗淡
 * - 窗口上方显示单条拱形指示线 + 牌型/倍率标签
 * - 右键打开卡牌详情面板
 */
import { useState, useRef, useCallback, useMemo } from 'react';
import { evaluateWindows } from '../../server/hand-evaluator.js';
import { HAND_TYPE_NAMES_CN } from '../../types/golem.js';
import type { HandCard } from '../../types/store.js';
import type { WindowResult } from '../../types/golem.js';
import { AcCardSlot } from '../ac-card/AcCardSlot.js';
import './AcHandBoard.scss';

// ─── 常量 ────────────────────────────────────────────────


/** 获取以指定卡牌为中心的窗口索引 */
function getCenteredWindowIndex(cardIdx: number): number {
  return Math.max(0, Math.min(cardIdx - 2, 4));
}

/** 获取窗口对应的 5 个棋盘位置 */
function getWindowPositions(startIndex: number): number[] {
  return [startIndex, startIndex + 1, startIndex + 2, startIndex + 3, startIndex + 4];
}

// ─── Props ────────────────────────────────────────────────

export interface AcHandBoardProps {
  cards: HandCard[];
  selectedIdx: number | null;
  onCardClick: (idx: number) => void;
  /** 右键点击卡牌 → 打开卡牌详情面板 */
  onCardDetail?: (idx: number) => void;
  onCardDragStart?: (idx: number, e: React.DragEvent) => void;
  onCardDragOver?: (e: React.DragEvent) => void;
  onCardDrop?: (targetIdx: number, e: React.DragEvent) => void;
  onShopDrop?: (shopIdx: number, position: number) => void;
  onWarehouseDrop?: (warehouseIdx: number, position: number) => void;
  maxSlots?: number;
}

// ─── 组件 ────────────────────────────────────────────────

export function AcHandBoard({
  cards, selectedIdx, onCardClick, onCardDetail,
  onCardDragStart, onCardDragOver, onCardDrop, onShopDrop, onWarehouseDrop,
  maxSlots = 9,
}: AcHandBoardProps) {
  // ── 悬停状态 ──────────────────────────────────────
  const [hoveredCardIdx, setHoveredCardIdx] = useState<number | null>(null);

  // ── 牌型标签位置（悬停时按需计算，位于窗口中心牌上方）──
  const [labelPos, setLabelPos] = useState<{ left: number; top: number } | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  // ── 网格拖拽 ──────────────────────────────────────
  const [gridDragOver, setGridDragOver] = useState(false);
  const [hoveredEmptySlot, setHoveredEmptySlot] = useState<number | null>(null);

  const nonNullCount = cards.filter(Boolean).length;

  // ── 窗口评估 ──────────────────────────────────────
  const windowResults = useMemo(() => evaluateWindows(cards), [cards]);

  // ── 当前悬停牌位对应的居中窗口 ────────────────────
  const centeredWindow = useMemo<WindowResult | null>(() => {
    if (hoveredCardIdx === null) return null;
    const winIdx = getCenteredWindowIndex(hoveredCardIdx);
    return windowResults[winIdx] ?? null;
  }, [hoveredCardIdx, windowResults]);

  // ── 高亮牌位集合（窗口内的 5 张牌） ────────────────
  const highlightedPositions = useMemo(() => {
    if (!centeredWindow) return new Set<number>();
    return new Set(getWindowPositions(centeredWindow.startIndex));
  }, [centeredWindow]);

  // ── 按需测量窗口中心牌的位置（用于显示牌型标签）───
  const measureLabelPos = useCallback((cardIdx: number) => {
    if (!gridRef.current) return null;
    const winIdx = getCenteredWindowIndex(cardIdx);
    const centerIdx = winIdx + 2;  // 窗口中间牌 (0-4 → pos 2)
    const slots = gridRef.current.querySelectorAll<HTMLElement>('[data-index]');
    if (slots.length < 9) return null;

    const centerEl = slots[centerIdx];
    if (!centerEl) return null;

    const gridRect = gridRef.current.getBoundingClientRect();
    const centerRect = centerEl.getBoundingClientRect();

    return {
      left: centerRect.left - gridRect.left + centerRect.width / 2,
      top: centerRect.top - gridRect.top,
    };
  }, []);

  // ── 悬停处理 ──────────────────────────────────────
  const handleHover = useCallback((cardIdx: number) => {
    setHoveredCardIdx(cardIdx);
    const pos = measureLabelPos(cardIdx);
    setLabelPos(pos);
  }, [measureLabelPos]);

  const handleHoverLeave = useCallback(() => {
    setHoveredCardIdx(null);
    setLabelPos(null);
  }, []);

  // ── 拖拽处理 ──────────────────────────────────────

  const handleGridDragOver = useCallback((e: React.DragEvent) => {
    const types = e.dataTransfer.types;
    const typeList = types ? Array.from(types) : [];
    if (typeList.some(t => t === 'shop-buy' || t === 'warehouse-move')) {
      setGridDragOver(true);
    }
  }, []);

  const handleGridDragLeave = useCallback(() => {
    setGridDragOver(false);
    setHoveredEmptySlot(null);
  }, []);

  const hasValidDragType = useCallback((types: readonly string[] | DOMStringList): boolean => {
    const list = types ? Array.from(types) : [];
    return list.some(t => t === 'shop-buy' || t === 'warehouse-move' || t === 'text/plain');
  }, []);

  const handleSlotDragOver = useCallback((e: React.DragEvent) => {
    if (hasValidDragType(e.dataTransfer.types)) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      return;
    }
    onCardDragOver?.(e);
  }, [hasValidDragType, onCardDragOver]);

  const handleSlotDrop = useCallback((idx: number, e: React.DragEvent) => {
    const shopIdx = e.dataTransfer.getData('shop-buy');
    if (shopIdx !== '' && onShopDrop) {
      e.preventDefault();
      onShopDrop(parseInt(shopIdx, 10), idx);
      return;
    }
    const whIdx = e.dataTransfer.getData('warehouse-move');
    if (whIdx !== '' && onWarehouseDrop) {
      e.preventDefault();
      onWarehouseDrop(parseInt(whIdx, 10), idx);
      return;
    }
    onCardDrop?.(idx, e);
  }, [onShopDrop, onWarehouseDrop, onCardDrop]);

  const handleEmptyDragOver = useCallback((e: React.DragEvent) => {
    if (hasValidDragType(e.dataTransfer.types)) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      const slot = parseInt((e.currentTarget as HTMLElement).dataset.slot ?? '-1', 10);
      if (slot >= 0) setHoveredEmptySlot(slot);
    }
  }, [hasValidDragType]);

  const handleEmptyDrop = useCallback((idx: number, e: React.DragEvent) => {
    setHoveredEmptySlot(null);
    const shopIdx = e.dataTransfer.getData('shop-buy');
    if (shopIdx !== '' && onShopDrop) {
      e.preventDefault();
      onShopDrop(parseInt(shopIdx, 10), idx);
      return;
    }
    const whIdx = e.dataTransfer.getData('warehouse-move');
    if (whIdx !== '' && onWarehouseDrop) {
      e.preventDefault();
      onWarehouseDrop(parseInt(whIdx, 10), idx);
      return;
    }
    // 棋盘内卡牌→空位拖拽
    onCardDrop?.(idx, e);
  }, [onShopDrop, onWarehouseDrop, onCardDrop]);

  // ── 渲染 ─────────────────────────────────────────

  const containerClass = `ac-hand-board ${gridDragOver ? 'is-drag-over' : ''} ${hoveredCardIdx !== null ? 'is-hover-active' : ''}`;
  const slotsUnlocked = maxSlots < 9;
  const titleText = slotsUnlocked
    ? `🃏 手牌 (${nonNullCount}/${maxSlots}) — 第 ${maxSlots === 5 ? '1' : '2'} 天限定`
    : `🃏 手牌 (${nonNullCount}/9)`;

  const lockedCount = 9 - maxSlots;
  const lockedEachSide = lockedCount / 2;

  return (
    <div className={containerClass}>
      <div className="ac-section__title">{titleText}</div>

      <div className="ac-hand-board__board-wrapper">
        {/* ── 牌型标签（悬停时显示在窗口中心牌上方） ── */}
        {labelPos && centeredWindow && (
          <div
            className="ac-hand-board__type-label"
            style={{
              left: labelPos.left,
              top: labelPos.top - 36,
            }}
          >
            {HAND_TYPE_NAMES_CN[centeredWindow.handType]} ×{centeredWindow.multiplier}
          </div>
        )}

        {/* ── 牌位网格 ─────────────────────────────── */}
        <div
          className="ac-hand-board__grid"
          ref={gridRef}
          onDragOver={handleGridDragOver}
          onDragLeave={handleGridDragLeave}
        >
          {Array.from({ length: 9 }).map((_, i) => {
            const isLocked = i < lockedEachSide || i >= 9 - lockedEachSide;
            const card = cards[i];
            const isHighlighted = highlightedPositions.has(i);
            const isDimmed = hoveredCardIdx !== null && !highlightedPositions.has(i);

            // ── 锁定槽位 ──
            if (isLocked) {
              const unlockDay = maxSlots >= 7 ? 3 : 2;
              return (
                <div
                  key={`locked-${i}`}
                  className="ac-hand-board__locked"
                  data-index={i}
                  title={`${i + 1} 号位将在第 ${unlockDay} 天解锁`}
                >
                  <span className="ac-hand-board__locked-icon">🔒</span>
                </div>
              );
            }

            // ── 有牌牌位 ──
            if (card !== null) {
              return (
                <AcCardSlot
                  key={`slot-${i}`}
                  card={card}
                  selected={selectedIdx === i}
                  onClick={() => onCardClick(i)}
                  onRightClick={() => onCardDetail?.(i)}
                  onHover={() => handleHover(i)}
                  onHoverLeave={handleHoverLeave}
                  onDragStart={onCardDragStart ? (e) => onCardDragStart(i, e) : undefined}
                  onDragOver={handleSlotDragOver}
                  onDrop={(e) => handleSlotDrop(i, e)}
                  size="normal"
                  dataIndex={i}
                  isHighlighted={isHighlighted}
                  isDimmed={isDimmed}
                />
              );
            }

            // ── 空牌位 ──
            return (
              <div
                key={`empty-${i}`}
                data-index={i}
                data-slot={i}
                className={`ac-hand-board__empty ${hoveredEmptySlot === i ? 'is-hover' : ''} ${isDimmed ? 'is-window-dim' : ''}`}
                onDragOver={handleEmptyDragOver}
                onDragLeave={() => setHoveredEmptySlot(null)}
                onDrop={(e) => handleEmptyDrop(i, e)}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
