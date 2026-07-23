/**
 * 自走棋扑克模式 — 拖拽排序钩子
 *
 * 使用 HTML5 Drag & Drop API 实现卡牌拖拽换位。
 * PC 端主要交互方式。
 */
import { useCallback } from 'react';
import { SoundManager } from '../services/sound/SoundManager.js';

export interface DragCallbacks {
  handleDragStart: (idx: number, e: React.DragEvent) => void;
  handleDragOver: (e: React.DragEvent) => void;
  handleDrop: (targetIdx: number, e: React.DragEvent) => void;
}

export function useDragAndDrop(onSwap: (idx1: number, idx2: number) => void): DragCallbacks {
  const handleDragStart = useCallback((idx: number, e: React.DragEvent) => {
    e.dataTransfer.setData('text/plain', String(idx));
    e.dataTransfer.effectAllowed = 'move';
    SoundManager.play('card.pickup');
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }, []);

  const handleDrop = useCallback((targetIdx: number, e: React.DragEvent) => {
    e.preventDefault();
    const sourceIdx = parseInt(e.dataTransfer.getData('text/plain'), 10);
    if (!isNaN(sourceIdx) && sourceIdx !== targetIdx) {
      SoundManager.play('card.swap');
      onSwap(sourceIdx, targetIdx);
    } else {
      SoundManager.play('card.place');
    }
  }, [onSwap]);

  return { handleDragStart, handleDragOver, handleDrop };
}
