/**
 * 自走棋扑克模式 — 左栏仓库区（紧凑版，最大 3 张）
 *
 * 常驻左栏底部，替代原仓库切换按钮。
 * 支持：
 * - 从手牌拖入（text/plain）
 * - 从商店拖入购买（shop-buy）
 * - 拖出到手牌区（warehouse-move）
 * - 点击移至手牌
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

  const MAX_SLOTS = 3;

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
    if (e.currentTarget === e.target) {
      resetDragState();
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    resetDragState();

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

  /** 空位拖拽悬停 */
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

  /** 仓库卡牌拖拽开始 */
  const handleCardDragStart = (idx: number, e: React.DragEvent) => {
    e.dataTransfer.setData('warehouse-move', String(idx));
    e.dataTransfer.effectAllowed = 'move';
  };

  const emptySlots = MAX_SLOTS - cards.length;

  return (
    <div
      className={`ac-warehouse-zone ${dragOver ? 'is-drag-over' : ''}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="ac-section__title ac-warehouse-zone__title">📦 仓库 ({cards.length}/{MAX_SLOTS})</div>
      <div className="ac-warehouse-zone__items">
        {cards.map((card, i) => (
          <AcCardSlot
            key={`wz-${card.id}-${i}`}
            card={card}
            onClick={() => onCardClick(i)}
            onDragStart={(e) => handleCardDragStart(i, e)}
          />
        ))}
        {Array.from({ length: emptySlots }).map((_, i) => {
          const slotIdx = cards.length + i;
          return (
            <div
              key={`wze-${slotIdx}`}
              data-slot={slotIdx}
              className={`ac-warehouse-zone__empty ${hoveredEmptySlot === slotIdx ? 'is-hover' : ''}`}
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
