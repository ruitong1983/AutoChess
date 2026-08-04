/**
 * 自走棋扑克模式 — 设置面板
 *
 * PC 专属设置：音效开关、快捷键说明
 */
import { useEffect, useRef, useState, useCallback } from 'react';
import { SoundManager } from '../../services/sound/SoundManager.js';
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
  const [sfxVol, setSfxVol] = useState(SoundManager.getSFXVolume());
  const [bgmVol, setBgmVol] = useState(SoundManager.getBGMVolume());
  const [muted, setMuted] = useState(SoundManager.isMutedAll());
  const [isClosing, setIsClosing] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** 播放出场动画后真正关闭 */
  const handleClose = useCallback(() => {
    if (isClosing) return;
    setIsClosing(true);
    closeTimerRef.current = setTimeout(() => {
      setIsClosing(false);
      onClose();
    }, 200);
  }, [isClosing, onClose]);

  useEffect(() => {
    if (!visible) return;
    // 同步最新值
    setSfxVol(SoundManager.getSFXVolume());
    setBgmVol(SoundManager.getBGMVolume());
    setMuted(SoundManager.isMutedAll());
    setIsClosing(false);
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handler);
    return () => {
      window.removeEventListener('keydown', handler);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, [visible, handleClose]);

  const handleSfxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = parseFloat(e.target.value);
    setSfxVol(v);
    SoundManager.setSFXVolume(v);
  };

  const handleBgmChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = parseFloat(e.target.value);
    setBgmVol(v);
    SoundManager.setBGMVolume(v);
  };

  const toggleMute = () => {
    if (muted) {
      SoundManager.unmuteAll();
      setMuted(false);
    } else {
      SoundManager.muteAll();
      setMuted(true);
    }
  };

  if (!visible) return null;

  return (
    <>
      <div className={`ac-settings-overlay ${isClosing ? 'is-closing' : ''}`} onClick={handleClose} />
      <div className={`ac-settings ${isClosing ? 'is-closing' : ''}`} ref={ref}>
        <div className="ac-settings__header">
          <h2>⚙️ 设置</h2>
          <button className="ac-btn ac-btn--small" onClick={handleClose}>✕</button>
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
          <h3>🔈 音效设置</h3>
          <div className="ac-settings__volume">
            <label>SFX 音量</label>
            <input
              type="range"
              min="0" max="1" step="0.05"
              value={sfxVol}
              onChange={handleSfxChange}
              className="ac-settings__slider"
            />
            <span className="ac-settings__vol-val">{Math.round(sfxVol * 100)}%</span>
          </div>
          <div className="ac-settings__volume">
            <label>BGM 音量</label>
            <input
              type="range"
              min="0" max="1" step="0.05"
              value={bgmVol}
              onChange={handleBgmChange}
              className="ac-settings__slider"
            />
            <span className="ac-settings__vol-val">{Math.round(bgmVol * 100)}%</span>
          </div>
          <button className="ac-btn ac-btn--small" onClick={toggleMute} style={{ marginTop: 8 }}>
            {muted ? '🔇 已静音' : '🔊 静音'}
          </button>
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
