/**
 * 自走棋扑克模式 — 确认弹窗（PC 版）
 *
 * 替代 window.confirm / alert，与游戏暗色主题风格一致。
 */
import { useEffect, useRef, useState, useCallback } from 'react';
import { SoundManager } from '../../services/sound/SoundManager.js';
import './AcConfirmModal.scss';

export interface AcConfirmModalProps {
  /** 弹窗标题 */
  title: string;
  /** 弹窗正文 */
  message: string;
  /** 确认按钮文字 */
  confirmText?: string;
  /** 取消按钮文字（不传则只显示确认按钮） */
  cancelText?: string;
  /** 确认回调 */
  onConfirm: () => void;
  /** 取消回调 */
  onCancel?: () => void;
  /** 是否显示 */
  visible: boolean;
}

export function AcConfirmModal({
  title,
  message,
  confirmText = '确认',
  cancelText,
  onConfirm,
  onCancel,
  visible,
}: AcConfirmModalProps) {
  const confirmRef = useRef<HTMLButtonElement>(null);
  const [isClosing, setIsClosing] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const animateAndClose = useCallback((cb: () => void) => {
    if (isClosing) return;
    setIsClosing(true);
    closeTimerRef.current = setTimeout(() => {
      setIsClosing(false);
      cb();
    }, 200);
  }, [isClosing]);

  const handleConfirm = useCallback(() => {
    SoundManager.play('ui.click');
    animateAndClose(onConfirm);
  }, [animateAndClose, onConfirm]);

  const handleCancel = useCallback(() => {
    SoundManager.play('ui.click');
    animateAndClose(() => onCancel?.());
  }, [animateAndClose, onCancel]);

  // 自动聚焦确认按钮 + 面板音效
  useEffect(() => {
    if (visible) {
      SoundManager.play('ui.panelOpen');
      setIsClosing(false);
      // 延迟确保渲染完成
      requestAnimationFrame(() => confirmRef.current?.focus());
    }
  }, [visible]);

  // 键盘支持：Enter 确认, Escape 取消
  useEffect(() => {
    if (!visible) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleCancel();
      }
    };
    window.addEventListener('keydown', handler);
    return () => {
      window.removeEventListener('keydown', handler);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, [visible, handleCancel]);

  if (!visible) return null;

  return (
    <>
      <div className={`ac-confirm-overlay ${isClosing ? 'is-closing' : ''}`} onClick={handleCancel} />
      <div
        className={`ac-confirm ${isClosing ? 'is-closing' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ac-confirm-title"
      >
        <h2 id="ac-confirm-title" className="ac-confirm__title">{title}</h2>
        <p className="ac-confirm__message">{message}</p>
        <div className="ac-confirm__actions">
          {cancelText && (
            <button
              className="ac-btn"
              onClick={handleCancel}
            >
              {cancelText}
            </button>
          )}
          <button
            ref={confirmRef}
            className="ac-btn ac-btn--primary"
            onClick={handleConfirm}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </>
  );
}
