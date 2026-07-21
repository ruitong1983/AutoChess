/**
 * 自走棋扑克模式 — 窗口牌型预览（右栏展示）
 *
 * 在客户端调用纯函数 evaluateWindows，展示 5 个窗口的牌型判定。
 */
import { evaluateWindows } from '../../server/hand-evaluator.js';
import { HAND_TYPE_NAMES_CN } from '../../types/golem.js';
import type { AcCard } from '../../types/card.js';
import './AcHandPreview.scss';

export interface AcHandPreviewProps {
  cards: AcCard[];
}

export function AcHandPreview({ cards }: AcHandPreviewProps) {
  if (cards.length < 5) {
    return (
      <div className="ac-section ac-preview">
        <div className="ac-section__title">📊 窗口牌型</div>
        <p className="ac-preview__hint">至少需要 5 张牌才能形成窗口（当前 {cards.length}）</p>
      </div>
    );
  }

  const results = evaluateWindows(cards);
  const bestWindow = results.reduce((best, cur) =>
    cur.multiplier > best.multiplier ? cur : best
  );

  return (
    <div className="ac-section ac-preview">
      <div className="ac-section__title">📊 窗口牌型</div>
      <div className="ac-preview__windows">
        {results.map((w, i) => (
          <div
            key={i}
            className={`ac-preview__window ${w === bestWindow ? 'is-best' : ''}`}
          >
            <span className="ac-preview__window-num">窗{i + 1}</span>
            <span className="ac-preview__window-type">{HAND_TYPE_NAMES_CN[w.handType]}</span>
            <span className="ac-preview__window-mult">×{w.multiplier}</span>
          </div>
        ))}
      </div>
      <div className="ac-preview__best">
        最佳: {HAND_TYPE_NAMES_CN[bestWindow.handType]} ×{bestWindow.multiplier}
      </div>
    </div>
  );
}
