/**
 * 自走棋扑克模式 — 右键菜单组件
 *
 * PC 特有交互：右键点击卡牌弹出快捷操作。
 */
import type { AcCard } from '../../types/card.js';
import { getCost, AC_NUMBER_NAMES } from '../../types/card.js';
import './AcContextMenu.scss';

export interface AcContextMenuProps {
  x: number;
  y: number;
  card: AcCard;
  isOnBoard: boolean;
  onSell: () => void;
  onMoveToWarehouse?: () => void;
  onClose: () => void;
}

export function AcContextMenu({
  x, y, card, isOnBoard,
  onSell, onMoveToWarehouse, onClose,
}: AcContextMenuProps) {
  const numStr = AC_NUMBER_NAMES[card.number] ?? String(card.number);

  return (
    <>
      {/* 遮罩 */}
      <div
        className="ac-context-overlay"
        onClick={onClose}
        onContextMenu={(e) => { e.preventDefault(); onClose(); }}
      />
      {/* 菜单 */}
      <div className="ac-context-menu" style={{ left: x, top: y }}>
        <div className="ac-context-menu__header">
          {numStr}{card.suit === 'heart' ? '♥' : card.suit === 'diamond' ? '♦' : card.suit === 'spade' ? '♠' : '♣'}
          {' '}({getCost(card.number)}费)
        </div>
        <div className="ac-context-menu__divider" />
        {isOnBoard && onMoveToWarehouse && (
          <button className="ac-context-menu__item" onClick={() => { onMoveToWarehouse(); onClose(); }}>
            ↓ 移入仓库
          </button>
        )}
        <button className="ac-context-menu__item" onClick={() => { onSell(); onClose(); }}>
          💰 出售
        </button>
      </div>
    </>
  );
}
