/**
 * ♟️ BattleFX — WebGL 画布宿主组件
 * React 只管理 <canvas> 生命周期；three.js 全部由 BattleFxRenderer 命令式驱动。
 *
 * 降级链（对齐设计文档 §2.4）：
 *  - 系统开启「减少动态效果」(prefers-reduced-motion) → 返回 null，完全不渲染 canvas
 *  - URL 含 ?fxFallback → 返回 null（强制 DOM 特效兜底，验收降级路径）
 *  - jsdom / WebGL 不可用 → battleFx.enabled=false，attach 内 no-op，调用方走 DOM 特效
 */
import { useEffect, useRef, useState } from 'react';
import { battleFx } from './BattleFxRenderer.js';

export function BattleFxCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [reduced] = useState(() => {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
  });
  const [forcedFallback] = useState(() => {
    try { return typeof location !== 'undefined' && location.search.includes('fxFallback'); } catch { return false; }
  });

  useEffect(() => {
    if (reduced || forcedFallback) return;
    const canvas = canvasRef.current;
    const container = canvas?.parentElement ?? null;
    if (!canvas || !container) return;
    battleFx.attach(canvas, container);
    const ro = new ResizeObserver(() => battleFx.setSize(container.clientWidth, container.clientHeight));
    ro.observe(container);
    return () => { ro.disconnect(); battleFx.detach(); };
  }, [reduced, forcedFallback]);

  if (reduced || forcedFallback) return null;
  // 无 scss 规则对应 className（.ac-animator__fx-container 才是容器），全部内联样式，去掉死 className
  return (
    <canvas
      ref={canvasRef}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
    />
  );
}
