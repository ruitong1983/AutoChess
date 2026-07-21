/**
 * 自走棋扑克模式 — 设置面板
 *
 * PC 专属设置：音效开关、快捷键说明
 */
import { useEffect, useRef } from 'react';
import './AcSettingsPanel.scss';

export interface AcSettingsPanelProps {
  visible: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { key: 'R', desc: '刷新商店' },
  { key: 'Space', desc: '匹配 / 开战' },
  { key: '1-9', desc: '选中对应位置卡牌' },
  { key: 'M', desc: '合成选中牌' },
  { key: 'W', desc: '移入仓库' },
  { key: 'S', desc: '出售选中牌' },
  { key: 'Escape', desc: '取消选中 / 关闭菜单' },
  { key: 'Enter', desc: '进入下一天' },
];

export function AcSettingsPanel({ visible, onClose }: AcSettingsPanelProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!visible) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [visible, onClose]);

  if (!visible) return null;

  return (
    <>
      <div className="ac-settings-overlay" onClick={onClose} />
      <div className="ac-settings" ref={ref}>
        <div className="ac-settings__header">
          <h2>⚙️ 设置</h2>
          <button className="ac-btn ac-btn--small" onClick={onClose}>✕</button>
        </div>

        <div className="ac-settings__section">
          <h3>⌨️ 快捷键</h3>
          <div className="ac-settings__shortcuts">
            {SHORTCUTS.map(s => (
              <div key={s.key} className="ac-settings__shortcut">
                <kbd>{s.key}</kbd>
                <span>{s.desc}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="ac-settings__section">
          <h3>ℹ️ 版本信息</h3>
          <p>自走棋扑克模式 v0.1.0</p>
          <p>PC 版本 — 1920×1080 优化</p>
        </div>
      </div>
    </>
  );
}
