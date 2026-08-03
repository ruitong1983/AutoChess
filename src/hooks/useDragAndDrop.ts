/**
 * 自走棋扑克模式 — 拖拽排序钩子
 *
 * 使用 HTML5 Drag & Drop API 实现卡牌拖拽换位。
 * PC 端主要交互方式。
 */
import { useCallback } from 'react';
import { SoundManager } from '../services/sound/SoundManager.js';
import { gameLogger } from '../services/GameLogger.js';
import { useAutoChessStore } from '../stores/useAutoChessStore.js';

export interface DragCallbacks {
  handleDragStart: (idx: number, e: React.DragEvent) => void;
  handleDragOver: (e: React.DragEvent) => void;
  handleDrop: (targetIdx: number, e: React.DragEvent) => void;
}

export function useDragAndDrop(onSwap: (idx1: number, idx2: number) => void): DragCallbacks {
  /** 记录前后状态快照（拖拽不改游戏状态，前后相同） */
  const capture = useCallback(() => gameLogger.captureState(useAutoChessStore.getState), []);

  const handleDragStart = useCallback((idx: number, e: React.DragEvent) => {
    e.dataTransfer.setData('text/plain', String(idx));
    e.dataTransfer.effectAllowed = 'move';
    SoundManager.play('card.pickup');
    gameLogger.log('ui:dragStart', `开始拖拽 ${idx + 1} 号位`, { sourceIdx: idx },
      capture(), capture());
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
      gameLogger.log('ui:dragDrop', `拖拽 ${sourceIdx + 1} → ${targetIdx + 1} 号位`,
        { sourceIdx, targetIdx }, capture(), capture());
      onSwap(sourceIdx, targetIdx);
    } else {
      SoundManager.play('card.place');
    }
  }, [onSwap]);

  return { handleDragStart, handleDragOver, handleDrop };
}
