/**
 * ♟️ 自走棋扑克模式 — 卡牌飞行入场动画 Hook
 *
 * 购买卡牌时从商店位置飞向棋盘/仓库落点。
 * 使用 GSAP 抛物线弧 + 落点弹性 bounce + 金币飘字。
 */
import { useEffect, useRef, useCallback } from 'react';
import gsap from 'gsap';
import { calcArcY, calcArcScale } from '../utils/animation.js';

/** 获取一个 DOM 元素的屏幕坐标矩形 */
function getRect(selector: string): DOMRect | null {
  const el = document.querySelector(selector);
  return el?.getBoundingClientRect() ?? null;
}

/** 创建一个浮动卡牌元素并返回它 */
function createFloatingCard(
  container: HTMLElement,
  fromRect: DOMRect,
  imgSrc?: string,
  cardText?: string,
): HTMLElement {
  const el = document.createElement('div');
  el.className = 'ac-fly-card';

  if (imgSrc) {
    const img = document.createElement('img');
    img.src = imgSrc;
    img.className = 'ac-fly-card__img';
    el.appendChild(img);
  } else if (cardText) {
    el.textContent = cardText;
    el.className = 'ac-fly-card ac-fly-card--text';
  }

  el.style.left = `${fromRect.left}px`;
  el.style.top = `${fromRect.top}px`;
  el.style.width = `${fromRect.width}px`;
  el.style.height = `${fromRect.height}px`;
  container.appendChild(el);
  return el;
}

/** 移除所有飞行中的浮动卡牌 */
function cleanupFloatingCards(container: HTMLElement) {
  const cards = container.querySelectorAll('.ac-fly-card');
  cards.forEach(c => {
    gsap.killTweensOf(c);
    if (c.parentNode) c.remove();
  });
}

/**
 * useCardFlyAnimation
 *
 * 返回两个函数：
 * - `flyCard(fromSelector, toSelector, options?)`：
 *   从源选择器位置飞到目标选择器位置
 * - `cleanup()`：清理所有浮动卡牌
 */
export function useCardFlyAnimation() {
  const containerRef = useRef<HTMLElement | null>(null);

  const getContainer = useCallback((): HTMLElement => {
    if (!containerRef.current) {
      containerRef.current = document.createElement('div');
      containerRef.current.className = 'ac-fly-container';
      containerRef.current.style.cssText =
        'position:fixed;inset:0;pointer-events:none;z-index:300;overflow:hidden;';
      document.body.appendChild(containerRef.current);
    }
    return containerRef.current;
  }, []);

  // 组件卸载时移除浮动层容器，避免 DOM 泄漏
  useEffect(() => () => {
    if (containerRef.current) {
      containerRef.current.remove();
      containerRef.current = null;
    }
  }, []);

  const flyCard = useCallback((
    fromSelector: string,
    toSelector: string,
    options?: { imgSrc?: string; cardText?: string; onLand?: () => void },
  ) => {
    const container = getContainer();
    const fromRect = getRect(fromSelector);
    const toRect = getRect(toSelector);
    if (!fromRect || !toRect) {
      options?.onLand?.();
      return;
    }

    const cardEl = createFloatingCard(container, fromRect, options?.imgSrc, options?.cardText);

    // 飞行抛物线 + 落点弹性
    const dx = toRect.left - fromRect.left;
    const dy = toRect.top - fromRect.top;
    const arcHeight = -Math.max(40, Math.abs(dy) * 0.5);
    const duration = 0.35 + Math.abs(dx) / 1500;

    const tl = gsap.timeline({
      onComplete: () => {
        if (cardEl.parentNode) cardEl.remove();
        options?.onLand?.();
      },
    });

    // Phase 1: 抛物线飞行
    tl.to(cardEl, {
      x: dx,
      y: dy,
      duration,
      ease: 'power2.in',
      onUpdate: function () {
        const p = this.progress();
        const arcY = calcArcY(p, arcHeight);
        const scale = calcArcScale(p, 0.85);
        cardEl.style.transform = `translateY(${arcY}px) scale(${scale})`;
      },
    });

    // Phase 2: 落地点弹性 bounce
    tl.to(cardEl, {
      scale: 1.08,
      duration: 0.08,
      ease: 'power2.out',
    });
    tl.to(cardEl, {
      scale: 0.98,
      duration: 0.06,
      ease: 'power1.in',
    });
    tl.to(cardEl, {
      scale: 1,
      duration: 0.08,
      ease: 'back.out(2)',
    });
  }, [getContainer]);

  const cleanup = useCallback(() => {
    if (containerRef.current) {
      cleanupFloatingCards(containerRef.current);
    }
  }, []);

  return { flyCard, cleanup };
}

/** 全局清理（在 unmount 或阶段切换时调用） */
export function cleanupAllFlyCards() {
  const containers = document.querySelectorAll('.ac-fly-container');
  containers.forEach(c => {
    cleanupFloatingCards(c as HTMLElement);
    if (c.parentNode) c.remove();
  });
}
