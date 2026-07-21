/**
 * 自走棋扑克模式 — 商店面板
 *
 * 支持：
 * - 购买卡牌（按钮点击）
 * - 刷新商店
 * - 从手牌/仓库拖入出售（text/plain → sellCard, warehouse-move → sellCard）
 */
import { useState } from 'react';
import type { ShopItem } from '../../types/store.js';
import { AcCardSlot } from '../ac-card/AcCardSlot.js';
import './AcShopPanel.scss';

export interface AcShopPanelProps {
  items: ShopItem[];
  gold: number;
  onBuy: (idx: number) => void;
  onRefresh: () => void;
  /** 从手牌拖入出售 */
  onSellFromHand?: (handIdx: number) => void;
  /** 从仓库拖入出售 */
  onSellFromWarehouse?: (warehouseIdx: number) => void;
}

export function AcShopPanel({ items, gold, onBuy, onRefresh, onSellFromHand, onSellFromWarehouse }: AcShopPanelProps) {
  const [dragOver, setDragOver] = useState(false);

  /** 拖拽开始 — 将商店索引通过 MIME 类型 shop-buy 传递 */
  const handleDragStart = (idx: number, e: React.DragEvent) => {
    e.dataTransfer.setData('shop-buy', String(idx));
    e.dataTransfer.effectAllowed = 'move';
  };

  /** 检查拖拽类型：手牌(text/plain) 或 仓库(warehouse-move) 拖入出售 */
  const isValidSellDrag = (types: readonly string[] | DOMStringList): boolean => {
    return Array.from(types).some(t => t === 'text/plain' || t === 'warehouse-move');
  };

  const handleDragOver = (e: React.DragEvent) => {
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

    // 从手牌拖入（text/plain 携带手牌索引）
    const handIdx = e.dataTransfer.getData('text/plain');
    if (handIdx !== '' && onSellFromHand) {
      onSellFromHand(parseInt(handIdx, 10));
      return;
    }

    // 从仓库拖入（warehouse-move 携带仓库索引）
    const whIdx = e.dataTransfer.getData('warehouse-move');
    if (whIdx !== '' && onSellFromWarehouse) {
      onSellFromWarehouse(parseInt(whIdx, 10));
    }
  };

  return (
    <div
      className={`ac-section ac-shop ${dragOver ? 'is-drag-over' : ''}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="ac-section__title">
        <strong>🛒 商店</strong>
        <span className="ac-shop__hint" style={{ fontSize: 'clamp(10px, 0.5vw, 12px)', color: 'rgba(255,255,255,0.4)', marginLeft: '6px' }}>
          拖牌出售
        </span>
        <span className="ac-shop__gold">🪙 {gold}</span>
        <button className="ac-btn ac-btn--small" onClick={onRefresh} style={{ marginLeft: 'auto' }}>
          🔄 刷新 (2金)
        </button>
      </div>
      <div className="ac-shop__items">
        {Array.from({ length: 5 }).map((_, i) => {
          const item = items && i < items.length ? items[i] : null;
          return (
            <div key={`shop-${i}`} className="ac-shop__item">
              {item ? (
                <div
                  className="ac-shop__card"
                  draggable
                  onDragStart={(e) => handleDragStart(i, e)}
                  onClick={() => gold >= item.price && onBuy(i)}
                >
                  <AcCardSlot card={item.card} />
                </div>
              ) : (
                <div className="ac-shop__card ac-shop__card--empty" />
              )}
              <span className="ac-shop__price">{item ? `🪙${item.price}` : ' '}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
