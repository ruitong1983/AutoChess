/**
 * ♟️ BattleFX — spawn 参数生成 + K1 窗口齐射检测（纯函数）
 */
import { AcEffectType } from '../../types/card.js';
import { PIXEL_PALETTE, effectPaletteKey, posterize, type PaletteKey } from './palette.js';

export interface BurstSpec {
  color: [number, number, number];
  count: number;
  speed: number;   // px/s
  size: number;    // CSS px（snap 后整数）
  life: number;    // s
  gravity: boolean;
}

const MAX_BURST = 800;

export function burstSpec(effectType: AcEffectType, count: number, critical: boolean): BurstSpec {
  const key: PaletteKey = effectPaletteKey(effectType);
  const color = posterize(PIXEL_PALETTE[key], 4);
  const mult = critical ? 2 : 1;
  const capped = Math.min(count * mult, MAX_BURST);
  switch (effectType) {
    case AcEffectType.ATTACK:
      return { color, count: capped, speed: 260, size: critical ? 6 : 4, life: 0.5, gravity: false };
    case AcEffectType.DOT:
      return { color, count: capped, speed: 160, size: critical ? 5 : 3, life: 0.8, gravity: true };
    case AcEffectType.SHIELD:
      return { color, count: capped, speed: 200, size: critical ? 5 : 3, life: 0.5, gravity: false };
    case AcEffectType.HEAL:
      return { color, count: capped, speed: 90, size: critical ? 4 : 3, life: 0.9, gravity: false };
    case AcEffectType.FATIGUE:
      return { color, count: capped, speed: 220, size: 4, life: 0.6, gravity: true };
    default:
      return { color, count: capped, speed: 160, size: 3, life: 0.5, gravity: false };
  }
}

// ─── K1 窗口齐射检测 ─────────────────────────────────────
// 9 格棋盘滑窗：窗口 i 覆盖槽位 [i, i+4]，i ∈ [0, slotCount-5]

export interface TriggerEntry {
  time: number;
  slotIdx: number;
  side: 'player' | 'opponent';
}

export interface WindowSalvo {
  windowStart: number;
  time: number;
  side: 'player' | 'opponent';
}

export function detectWindowSalvo(
  triggers: TriggerEntry[],
  slotCount: number,
  windowMs = 300,
  minCount = 3,
): WindowSalvo | null {
  const windowCount = Math.max(0, slotCount - 4);
  if (windowCount === 0 || triggers.length < minCount) return null;

  for (let w = 0; w < windowCount; w++) {
    const inWindow = triggers
      .filter(t => t.slotIdx >= w && t.slotIdx <= w + 4)
      .sort((a, b) => a.time - b.time);

    // 按槽位去重：同一张卡（同 slotIdx）只保留最早一次触发（inWindow 已按 time 升序）
    const seen = new Set<number>();
    const distinct = inWindow.filter(t => {
      if (seen.has(t.slotIdx)) return false;
      seen.add(t.slotIdx);
      return true;
    });

    // 同一窗口内找最早连续 minCount 个【不同卡】触发（时间跨度 ≤ windowMs）
    // `+ 1e-9` 容差：吸收 1.3 - 1.0 = 0.30000000000000004 这类浮点噪声，保证 ≤ 含边界语义
    const spanLimit = windowMs / 1000 + 1e-9;
    for (let i = 0; i + minCount - 1 < distinct.length; i++) {
      const first = distinct[i];
      const last = distinct[i + minCount - 1];
      if (last.time - first.time <= spanLimit) {
        return { windowStart: w, time: last.time, side: first.side };
      }
    }
  }
  return null;
}

// ─── 坐标工具 ────────────────────────────────────────────

/** DOM 容器坐标（左上原点，CSS px）→ 世界坐标（中心原点，y 向上） */
export function domToWorld(x: number, y: number, w: number, h: number): { x: number; y: number } {
  return { x: snapToPixel(x - w / 2), y: snapToPixel(-(y - h / 2)) };
}

/** snap 到整数 CSS px（像素铁律，杜绝半像素；`+ 0` 归一化 -0 → +0） */
export function snapToPixel(n: number): number {
  return Math.round(n) + 0;
}
