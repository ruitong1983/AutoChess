/**
 * 自走棋扑克模式 — 确认弹窗（PC 版）
 *
 * 替代 window.confirm / alert，与游戏暗色主题风格一致。
 */
import { useEffect, useRef } from 'react';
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

  // 自动聚焦确认按钮
  useEffect(() => {
    if (visible) {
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
        onCancel?.();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [visible, onCancel]);

  if (!visible) return null;

  return (
    <>
      <div className="ac-confirm-overlay" onClick={onCancel} />
      <div
        className="ac-confirm"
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
              onClick={onCancel}
            >
              {cancelText}
            </button>
          )}
          <button
            ref={confirmRef}
            className="ac-btn ac-btn--primary"
            onClick={onConfirm}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </>
  );
}
