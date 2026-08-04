/**
 * ♟️ 自走棋扑克模式 — 组件画册 / Gallery
 *
 * 展示所有 UI 组件全部状态变体 + 设计 Token 可视化。
 * 路由: /gallery
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { AcCard } from '../types/card.js';
import { AcSuit, AcRank } from '../types/card.js';
import { AcCardSlot } from '../components/ac-card/AcCardSlot.js';
import './gallery.scss';

// ─── 虚拟卡牌数据 ──────────────────────────────────

const MOCK_CARDS: AcCard[] = [
  { id: 'mock-1', suit: AcSuit.HEART, number: 7, rank: AcRank.IRON },
  { id: 'mock-2', suit: AcSuit.SPADE, number: 10, rank: AcRank.SILVER },
  { id: 'mock-3', suit: AcSuit.DIAMOND, number: 13, rank: AcRank.GOLD },
  { id: 'mock-4', suit: AcSuit.CLUB, number: 14, rank: AcRank.RAINBOW },
];

const SUIT_EMOJI: Record<AcSuit, string> = {
  [AcSuit.HEART]: '♥',
  [AcSuit.DIAMOND]: '♦',
  [AcSuit.SPADE]: '♠',
  [AcSuit.CLUB]: '♣',
};

// ─── 颜色令牌清单 ──────────────────────────────────

interface TokenItem { name: string; var: string; desc: string }
interface ColorToken extends TokenItem { category: string }

const COLOR_TOKENS: ColorToken[] = [
  // 品牌色
  { name: 'Primary',       var: '--color-primary',       category: '品牌色', desc: '#ff7a8a — 🎀 珊瑚暖粉' },
  { name: 'Pink Glow',     var: '--color-candy-pink-glow', category: '品牌色', desc: 'rgba(255,122,138,0.35) — 粉色辉光' },
  { name: 'Purple',        var: '--color-secondary',     category: '品牌色', desc: '#c084fc — 💜 柔紫' },
  { name: 'Gold',          var: '--color-gold',          category: '品牌色', desc: '#fbbf24 — ⭐ 星星黄' },
  { name: 'Gold Light',    var: '--color-gold-light',    category: '品牌色', desc: '#fcd34d — 亮星' },
  { name: 'Silver',        var: '--color-silver',        category: '品牌色', desc: '#c0c0c0 — 淡银' },
  // 花色
  { name: 'Heart',         var: '--color-heart',         category: '花色',   desc: '#ff7a8a — ♥ 暖粉' },
  { name: 'Diamond',       var: '--color-diamond',       category: '花色',   desc: '#60a5fa — ♦ 宝石蓝' },
  { name: 'Spade',         var: '--color-spade',         category: '花色',   desc: '#1c1c2a — ♠ 墨黑' },
  { name: 'Club',          var: '--color-club',          category: '花色',   desc: '#34d399 — ♣ 薄荷' },
  // 背景
  { name: 'BG',            var: '--color-bg',            category: '背景',   desc: '#0f0714 — 深紫黑' },
  { name: 'Surface',       var: '--color-surface',       category: '背景',   desc: '#1e1028 — 暗紫面板' },
  { name: 'Felt',          var: '--color-felt',          category: '背景',   desc: '#1a2a3a — 深蓝绿毡' },
  // 文字
  { name: 'Text',          var: '--color-text',          category: '文字',   desc: '#eee6f5 — 薰衣草白' },
  { name: 'Text Dim',      var: '--color-text-dim',      category: '文字',   desc: '#9a8aaa — 淡紫灰' },
  // 语义
  { name: 'Success',       var: '--color-success',       category: '语义色', desc: '#34d399 — ✅ 薄荷' },
  { name: 'Success Deep',  var: '--color-success-deep',  category: '语义色', desc: '#059669 — ✅ 深翡翠（浅底文字）' },
  { name: 'Warning',       var: '--color-warning',       category: '语义色', desc: '#fbbf24 — ⚠️ 暖黄' },
  { name: 'Error',         var: '--color-error',         category: '语义色', desc: '#f87171 — ❌ 柔红' },
  // 战斗
  { name: 'Battle Heal',   var: '--color-battle-heal',   category: '战斗',   desc: '#34d399 — 💚' },
  { name: 'Battle Shield', var: '--color-battle-shield', category: '战斗',   desc: '#60a5fa — 🔵' },
  { name: 'Battle DoT',    var: '--color-battle-dot',    category: '战斗',   desc: '#34d399 — 🟢' },
];

const FONT_TOKENS: TokenItem[] = [
  { name: 'Mini',   var: '--font-mini',   desc: '11-13px' },
  { name: 'Small',  var: '--font-small',  desc: '12-14px' },
  { name: 'Body',   var: '--font-body',   desc: '14-17px' },
  { name: 'Button', var: '--font-button', desc: '13-16px' },
  { name: 'MD',     var: '--font-md',     desc: '15-18px' },
  { name: 'LG',     var: '--font-lg',     desc: '18-24px' },
  { name: 'XL',     var: '--font-xl',     desc: '24-36px' },
];

const ELEVATION_TOKENS: TokenItem[] = [
  { name: 'Elevation 0', var: '--elevation-0', desc: '无阴影' },
  { name: 'Elevation 1', var: '--elevation-1', desc: '浅层 — 轻提示' },
  { name: 'Elevation 2', var: '--elevation-2', desc: '中层 — 面板' },
  { name: 'Elevation 3', var: '--elevation-3', desc: '深层 — 弹窗' },
  { name: 'Elevation 4', var: '--elevation-4', desc: '最深 — 模态' },
];

const RADIUS_TOKENS: TokenItem[] = [
  { name: 'Section',   var: '--radius-section', desc: '区块 12px' },
  { name: 'Panel',     var: '--radius-panel',   desc: '面板 14px' },
  { name: 'Card',      var: '--radius-card',    desc: '卡牌 6-10px' },
  { name: 'Pill',      var: '--radius-pill',    desc: '药丸 999px' },
  { name: 'Btn',       var: '--radius-btn',     desc: '按钮 10px' },
  { name: 'Btn Large', var: '--radius-btn-lg',  desc: '大按钮 14px' },
  { name: 'Btn Small', var: '--radius-btn-sm',  desc: '小按钮 8px' },
];

const CATEGORY_ORDER = ['品牌色', '语义色', '花色', '背景', '文字', '战斗'];

// ─── 组件 ──────────────────────────────────────────

export default function GalleryPage() {
  const [activeTab, setActiveTab] = useState<'tokens' | 'components'>('tokens');

  return (
    <div className="ac-gallery">
      {/* ── Header ───────────────────────────── */}
      <header className="ac-gallery__header">
        <div className="ac-gallery__header-inner">
          <h1 className="ac-gallery__title">♟️ AutoChess 组件画册</h1>
          <p className="ac-gallery__subtitle">设计 Token + UI 组件全集</p>
          <Link to="/game" className="ac-gallery__back-link">← 返回游戏</Link>
        </div>
        <div className="ac-gallery__tabs">
          <button
            className={`ac-gallery__tab ${activeTab === 'tokens' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('tokens')}
          >
            🎨 设计 Token
          </button>
          <button
            className={`ac-gallery__tab ${activeTab === 'components' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('components')}
          >
            🧩 UI 组件
          </button>
        </div>
      </header>

      <div className="ac-gallery__body">
        {activeTab === 'tokens' ? <TokensSection /> : <ComponentsSection />}
      </div>
    </div>
  );
}

// ─── Token 展示区 ──────────────────────────────────

function TokensSection() {
  return (
    <div className="ac-gallery__section">
      {/* 色板 */}
      <section className="ac-gallery__block">
        <h2 className="ac-gallery__block-title">🎨 色板</h2>
        {CATEGORY_ORDER.map(cat => (
          <div key={cat} className="ac-gallery__subgroup">
            <h3 className="ac-gallery__subgroup-title">{cat}</h3>
            <div className="ac-gallery__swatch-grid">
              {COLOR_TOKENS.filter(t => t.category === cat).map(t => (
                <div key={t.name} className="ac-gallery__swatch">
                  <div
                    className="ac-gallery__swatch-box"
                    style={{ background: `var(${t.var})` }}
                  />
                  <div className="ac-gallery__swatch-label">
                    <span className="ac-gallery__swatch-name">{t.name}</span>
                    <span className="ac-gallery__swatch-var">{t.var}</span>
                    <span className="ac-gallery__swatch-desc">{t.desc}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* 渐变 */}
      <section className="ac-gallery__block">
        <h2 className="ac-gallery__block-title">🌈 渐变</h2>
        <div className="ac-gallery__gradient-grid">
          <div className="ac-gallery__gradient-box" style={{ background: 'var(--gradient-gold)' }}>
            <span>--gradient-gold</span>
          </div>
          <div className="ac-gallery__gradient-box" style={{ background: 'var(--gradient-red-gold)' }}>
            <span>--gradient-red-gold</span>
          </div>
        </div>
      </section>

      {/* 字号 */}
      <section className="ac-gallery__block">
        <h2 className="ac-gallery__block-title">🔤 字号</h2>
        <div className="ac-gallery__token-table">
          {FONT_TOKENS.map(t => (
            <div key={t.name} className="ac-gallery__token-row">
              <div className="ac-gallery__token-info">
                <span className="ac-gallery__token-name">{t.name}</span>
                <span className="ac-gallery__token-var">{t.var}</span>
                <span className="ac-gallery__token-desc">{t.desc}</span>
              </div>
              <div className="ac-gallery__token-demo" style={{ fontSize: `var(${t.var})` }}>
                Aa 自走棋 123
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 阴影 */}
      <section className="ac-gallery__block">
        <h2 className="ac-gallery__block-title">👁️ 阴影层级</h2>
        <div className="ac-gallery__elevation-grid">
          {ELEVATION_TOKENS.map(t => (
            <div key={t.name} className="ac-gallery__elevation-card" style={{ boxShadow: `var(${t.var})` }}>
              <span className="ac-gallery__elevation-name">{t.name}</span>
              <span className="ac-gallery__elevation-desc">{t.desc}</span>
            </div>
          ))}
        </div>
      </section>

      {/* 圆角 */}
      <section className="ac-gallery__block">
        <h2 className="ac-gallery__block-title">⭕ 圆角</h2>
        <div className="ac-gallery__radius-grid">
          {RADIUS_TOKENS.map(t => (
            <div key={t.name} className="ac-gallery__radius-card" style={{ borderRadius: `var(${t.var})` }}>
              <span className="ac-gallery__radius-name">{t.name}</span>
              <span className="ac-gallery__radius-var">{t.var}</span>
            </div>
          ))}
        </div>
      </section>

      {/* 间距 */}
      <section className="ac-gallery__block">
        <h2 className="ac-gallery__block-title">📐 间距体系</h2>
        <div className="ac-gallery__gap-grid">
          {[
            { name: 'Tiny', var: '--gap-tiny', desc: '4-8px' },
            { name: 'Small', var: '--gap-small', desc: '6-12px' },
            { name: 'Medium', var: '--gap-medium', desc: '10-16px' },
            { name: 'Large', var: '--gap-large', desc: '12-20px' },
          ].map(t => (
            <div key={t.name} className="ac-gallery__gap-row">
              <span className="ac-gallery__gap-label">{t.name}</span>
              <span className="ac-gallery__gap-var">{t.var} ({t.desc})</span>
              <div className="ac-gallery__gap-demo">
                <span style={{ gap: `var(${t.var})`, display: 'flex' }}>
                  <span className="ac-gallery__gap-block" />
                  <span className="ac-gallery__gap-block" />
                  <span className="ac-gallery__gap-block" />
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

// ─── 组件展示区 ────────────────────────────────────

function ComponentsSection() {
  return (
    <div className="ac-gallery__section">
      {/* 卡牌 */}
      <section className="ac-gallery__block">
        <h2 className="ac-gallery__block-title">🃏 卡牌（AcCardSlot）</h2>
        <div className="ac-gallery__component-row">
          {MOCK_CARDS.map((card, i) => (
            <div key={i} className="ac-gallery__component-item">
              <div className={`glow-${['iron', 'silver', 'gold', 'rainbow'][i]}`} style={{ borderRadius: 10 }}>
                <AcCardSlot card={card} size="normal" />
              </div>
              <span className="ac-gallery__component-label">
                {SUIT_EMOJI[card.suit]}{card.number}
                {' ★'.repeat(card.rank === 8 ? 4 : card.rank === 4 ? 3 : card.rank === 2 ? 2 : 1)}
              </span>
            </div>
          ))}
        </div>
        <div className="ac-gallery__component-row">
          <div className="ac-gallery__component-item">
            <div className="ac-gallery__empty-slot" />
            <span className="ac-gallery__component-label">空牌位</span>
          </div>
          <div className="ac-gallery__component-item">
            <AcCardSlot card={MOCK_CARDS[0]} size="small" />
            <span className="ac-gallery__component-label">Small 尺寸</span>
          </div>
        </div>
      </section>

      {/* 按钮 */}
      <section className="ac-gallery__block">
        <h2 className="ac-gallery__block-title">🔘 按钮（ac-btn）</h2>
        <div className="ac-gallery__component-row">
          <button className="ac-btn ac-btn--primary">主按钮</button>
          <button className="ac-btn ac-btn--secondary">次要按钮</button>
          <button className="ac-btn ac-btn--primary" disabled>禁用</button>
          <button className="ac-btn ac-btn--primary ac-btn--lg">大按钮</button>
          <button className="ac-btn ac-btn--secondary ac-btn--small">小按钮</button>
        </div>
        <div className="ac-gallery__component-row">
          <span className="ac-gallery__label">匹配对手</span>
          <button className="ac-btn ac-btn--primary ac-btn--lg">⚔️ 匹配对手</button>
        </div>
      </section>

      {/* 毛玻璃面板 */}
      <section className="ac-gallery__block">
        <h2 className="ac-gallery__block-title">🪟 毛玻璃面板（glass-panel）</h2>
        <div className="ac-gallery__panel-demo">
          <p>标准毛玻璃面板</p>
          <p className="ac-gallery__panel-hint">background: var(--glass-bg) + backdrop-filter</p>
        </div>
      </section>

      {/* HP 进度条 */}
      <section className="ac-gallery__block">
        <h2 className="ac-gallery__block-title">❤️ HP 进度条</h2>
        <div className="ac-gallery__hps">
          {[
            { pct: 100, label: '100% 满血' },
            { pct: 65, label: '65% 中等' },
            { pct: 30, label: '30% 低血量' },
            { pct: 0, label: '0% 阵亡' },
          ].map(hp => (
            <div key={hp.pct} className="ac-gallery__hp-row">
              <span className="ac-gallery__hp-label">{hp.label}</span>
              <div className="ac-hp-bar" style={{ width: '100%' }}>
                <div className="ac-hp-fill" style={{ width: `${hp.pct}%` }} />
                <span className="ac-hp-text">❤️ {hp.pct}/100</span>
              </div>
            </div>
          ))}
        </div>
        <div className="ac-gallery__hps" style={{ marginTop: 12 }}>
          <div className="ac-gallery__hp-row">
            <span className="ac-gallery__hp-label">+护盾叠加</span>
            <div className="ac-hp-bar" style={{ width: '100%' }}>
              <div className="ac-hp-fill" style={{ width: '70%' }} />
              <div className="ac-shield-fill" style={{ width: '30%' }} />
              <span className="ac-hp-text">❤️ 70/100 🛡️+30</span>
            </div>
          </div>
        </div>
      </section>

      {/* VS 分隔线 */}
      <section className="ac-gallery__block">
        <h2 className="ac-gallery__block-title">⚔️ VS 分隔线</h2>
        <div className="ac-battle-vs">
          <span className="vs-text">⚔️ VS</span>
        </div>
      </section>

      {/* Badge */}
      <section className="ac-gallery__block">
        <h2 className="ac-gallery__block-title">🏷️ 标签徽章</h2>
        <div className="ac-gallery__component-row">
          <span className="ac-badge">Bot</span>
          <span className="ac-badge">★</span>
          <span className="ac-badge">★★★</span>
        </div>
      </section>

      {/* 星级辉光 */}
      <section className="ac-gallery__block">
        <h2 className="ac-gallery__block-title">✨ 星级辉光</h2>
        <div className="ac-gallery__glow-grid">
          {[
            { cls: 'glow-iron', label: '★ 黑铁' },
            { cls: 'glow-silver', label: '★★ 白银' },
            { cls: 'glow-gold', label: '★★★ 黄金' },
            { cls: 'glow-rainbow', label: '★★★★ 彩虹' },
          ].map(g => (
            <div key={g.cls} className={`ac-gallery__glow-demo ${g.cls}`}>
              <span>{g.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Toast */}
      <section className="ac-gallery__block">
        <h2 className="ac-gallery__block-title">💬 Toast 提示</h2>
        <div className="ac-gallery__toast-demos">
          <div className="ac-toast">默认 Toast</div>
          <div className="ac-toast is-success">成功 Toast</div>
        </div>
      </section>
    </div>
  );
}
