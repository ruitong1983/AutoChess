/**
 * 自走棋扑克模式 — 仓库面板
 *
 * 支持：
 * - 从商店拖拽购买（shop-buy → 购买放入仓库）
 * - 从棋盘拖入仓库（text/plain → moveToWarehouse）
 * - 空位独立接收拖入，悬停时高亮反馈
 */
import { useState } from 'react';
import type { AcCard } from '../../types/card.js';
import { AcCardSlot } from '../ac-card/AcCardSlot.js';
import './AcWarehousePanel.scss';

export interface AcWarehousePanelProps {
  cards: AcCard[];
  onCardClick: (idx: number) => void;
  /** 从商店拖入仓库 */
  onShopDrop?: (shopIdx: number) => void;
  /** 从棋盘拖入仓库 */
  onHandDrop?: (handIdx: number) => void;
}

export function AcWarehousePanel({ cards, onCardClick, onShopDrop, onHandDrop }: AcWarehousePanelProps) {
  const [dragOver, setDragOver] = useState(false);
  const [hoveredEmptySlot, setHoveredEmptySlot] = useState<number | null>(null);

  /** 检查拖拽类型是否为有效的仓库落点 */
  const isValidDragType = (types: readonly string[] | DOMStringList): boolean => {
    return Array.from(types).some(t => t === 'shop-buy' || t === 'text/plain');
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (isValidDragType(e.dataTransfer.types)) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      setDragOver(true);
    }
  };

  /** 重设所有拖拽状态 */
  const resetDragState = () => {
    setDragOver(false);
    setHoveredEmptySlot(null);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    // 仅在真正离开仓库区域时重置，避免子元素进出误触
    if (e.currentTarget === e.target) {
      resetDragState();
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    resetDragState();

    // 从商店拖入
    const shopIdx = e.dataTransfer.getData('shop-buy');
    if (shopIdx !== '' && onShopDrop) {
      onShopDrop(parseInt(shopIdx, 10));
      return;
    }

    // 从棋盘拖入
    const handIdx = e.dataTransfer.getData('text/plain');
    if (handIdx !== '' && onHandDrop) {
      onHandDrop(parseInt(handIdx, 10));
    }
  };

  /** 空位拖拽悬停 — 让空位成为独立落点并提供视觉反馈 */
  const handleEmptyDragOver = (e: React.DragEvent) => {
    if (isValidDragType(e.dataTransfer.types)) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      const slot = parseInt((e.currentTarget as HTMLElement).dataset.slot ?? '-1', 10);
      if (slot >= 0) setHoveredEmptySlot(slot);
    }
  };

  const handleEmptyDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    resetDragState();

    // 委托到面板级 drop 逻辑
    const shopIdx = e.dataTransfer.getData('shop-buy');
    if (shopIdx !== '' && onShopDrop) {
      onShopDrop(parseInt(shopIdx, 10));
      return;
    }

    const handIdx = e.dataTransfer.getData('text/plain');
    if (handIdx !== '' && onHandDrop) {
      onHandDrop(parseInt(handIdx, 10));
    }
  };

  /** 仓库卡牌拖拽开始 — 使用 warehouse-move 类型 */
  const handleCardDragStart = (idx: number, e: React.DragEvent) => {
    e.dataTransfer.setData('warehouse-move', String(idx));
    e.dataTransfer.effectAllowed = 'move';
  };

  const emptySlots = 5 - cards.length;

  return (
    <div
      className={`ac-section ac-warehouse ${dragOver ? 'is-drag-over' : ''}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="ac-section__title">📦 仓库 ({cards.length}/5)</div>
      <div className="ac-warehouse__items">
        {cards.map((card, i) => (
          <AcCardSlot
            key={`w-${card.id}-${i}`}
            card={card}
            onClick={() => onCardClick(i)}
            onDragStart={(e) => handleCardDragStart(i, e)}
          />
        ))}
        {Array.from({ length: emptySlots }).map((_, i) => {
          const slotIdx = cards.length + i;
          return (
            <div
              key={`we-${slotIdx}`}
              data-slot={slotIdx}
              className={`ac-warehouse__empty ${hoveredEmptySlot === slotIdx ? 'is-hover' : ''}`}
              onDragOver={handleEmptyDragOver}
              onDragLeave={(e) => {
                e.stopPropagation();
                setHoveredEmptySlot(null);
              }}
              onDrop={handleEmptyDrop}
            />
          );
        })}
      </div>
    </div>
  );
}
