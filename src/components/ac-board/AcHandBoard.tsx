/**
 * 自走棋扑克模式 — 9 格战场棋盘（固定 9 槽）
 *
 * handCards 为固定 9 元素数组，(AcCard | null)[]，null = 空位。
 * 每个槽位独立处理商店拖入落点。
 */
import { useState, useCallback } from 'react';
import type { HandCard } from '../../types/store.js';
import { AcCardSlot } from '../ac-card/AcCardSlot.js';
import './AcHandBoard.scss';

export interface AcHandBoardProps {
  cards: HandCard[];       // 固定 length 9，null = 空位
  selectedIdx: number | null;
  onCardClick: (idx: number) => void;
  onCardContextMenu?: (idx: number) => void;
  /** 拖拽回调（由 useDragAndDrop hook 提供） */
  onCardDragStart?: (idx: number, e: React.DragEvent) => void;
  onCardDragOver?: (e: React.DragEvent) => void;
  onCardDrop?: (targetIdx: number, e: React.DragEvent) => void;
  /** 从商店拖入战场（shopIdx, 目标位置 0-8） */
  onShopDrop?: (shopIdx: number, position: number) => void;
  /** 从仓库拖入战场（warehouseIdx, 目标位置 0-8） */
  onWarehouseDrop?: (warehouseIdx: number, position: number) => void;
}

export function AcHandBoard({
  cards, selectedIdx, onCardClick, onCardContextMenu,
  onCardDragStart, onCardDragOver, onCardDrop, onShopDrop, onWarehouseDrop,
}: AcHandBoardProps) {
  const [gridDragOver, setGridDragOver] = useState(false);
  const [hoveredEmptySlot, setHoveredEmptySlot] = useState<number | null>(null);

  const nonNullCount = cards.filter(Boolean).length;

  // ── 网格级视觉反馈（仅 UI，不作 drop target）────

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

  // ── 每个牌位的拖放处理 ───────────────────────────

  /** 检查拖拽数据类型是否有效 */
  const hasValidDragType = useCallback((types: readonly string[] | DOMStringList): boolean => {
    const list = types ? Array.from(types) : [];
    return list.some(t => t === 'shop-buy' || t === 'warehouse-move' || t === 'text/plain');
  }, []);

  /** 已占用牌位：兼容棋盘内交换（text/plain）、商店拖入（shop-buy）、仓库拖入（warehouse-move） */
  const handleSlotDragOver = useCallback((e: React.DragEvent) => {
    if (hasValidDragType(e.dataTransfer.types)) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      return;
    }
    onCardDragOver?.(e);
  }, [hasValidDragType, onCardDragOver]);

  const handleSlotDrop = useCallback((idx: number, e: React.DragEvent) => {
    // 商店拖入
    const shopIdx = e.dataTransfer.getData('shop-buy');
    if (shopIdx !== '' && onShopDrop) {
      e.preventDefault();
      onShopDrop(parseInt(shopIdx, 10), idx);
      return;
    }
    // 仓库拖入
    const whIdx = e.dataTransfer.getData('warehouse-move');
    if (whIdx !== '' && onWarehouseDrop) {
      e.preventDefault();
      onWarehouseDrop(parseInt(whIdx, 10), idx);
      return;
    }
    // 棋盘内交换
    onCardDrop?.(idx, e);
  }, [onShopDrop, onWarehouseDrop, onCardDrop]);

  /** 空牌位：接收商店拖入、仓库拖入 */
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
    // 商店拖入
    const shopIdx = e.dataTransfer.getData('shop-buy');
    if (shopIdx !== '' && onShopDrop) {
      e.preventDefault();
      onShopDrop(parseInt(shopIdx, 10), idx);
      return;
    }
    // 仓库拖入
    const whIdx = e.dataTransfer.getData('warehouse-move');
    if (whIdx !== '' && onWarehouseDrop) {
      e.preventDefault();
      onWarehouseDrop(parseInt(whIdx, 10), idx);
    }
  }, [onShopDrop, onWarehouseDrop]);

  // ── 渲染 ─────────────────────────────────────────

  const containerClass = `ac-hand-board ${gridDragOver ? 'is-drag-over' : ''}`;

  return (
    <div className={containerClass}>
      <div className="ac-section__title">战场 ({nonNullCount}/9)</div>
      <div
        className="ac-hand-board__grid"
        onDragOver={handleGridDragOver}
        onDragLeave={handleGridDragLeave}
      >
        {Array.from({ length: 9 }).map((_, i) => {
          const card = cards[i];
          return card !== null ? (
            <AcCardSlot
              key={`slot-${i}`}
              card={card}
              selected={selectedIdx === i}
              onClick={() => onCardClick(i)}
              onContextMenu={() => onCardContextMenu?.(i)}
              onDragStart={onCardDragStart ? (e) => onCardDragStart(i, e) : undefined}
              onDragOver={handleSlotDragOver}
              onDrop={(e) => handleSlotDrop(i, e)}
              size="normal"
              dataIndex={i}
            />
          ) : (
            <div
              key={`empty-${i}`}
              data-slot={i}
              className={`ac-hand-board__empty ${hoveredEmptySlot === i ? 'is-hover' : ''}`}
              onDragOver={handleEmptyDragOver}
              onDragLeave={() => setHoveredEmptySlot(null)}
              onDrop={(e) => handleEmptyDrop(i, e)}
            />
          );
        })}
      </div>
    </div>
  );
}
