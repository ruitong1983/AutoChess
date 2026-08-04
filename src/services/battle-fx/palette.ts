/**
 * ♟️ BattleFX — 像素色板映射 + posterize 量化（纯函数）
 *
 * 色板值来源：
 * - DESIGN.md §1：suit-heart #ff7a8a / suit-diamond #60a5fa / suit-spade #1c1c2a / suit-club #34d399
 * - AcBattleAnimator.tsx EFFECT_LABELS：battle-heal #34d399 / battle-shield #60a5fa /
 *   battle-attack #ff7a8a / battle-dot #a78bfa / fatigue #f87171 / gold #fbbf24
 */
import { AcEffectType } from '../../types/card.js';

export const PIXEL_PALETTE = {
  attack:  [0xff, 0x7a, 0x8a],   // #ff7a8a
  heal:    [0x34, 0xd3, 0x99],   // #34d399
  shield:  [0x60, 0xa5, 0xfa],   // #60a5fa
  dot:     [0xa7, 0x8b, 0xfa],   // #a78bfa
  fatigue: [0xf8, 0x71, 0x71],   // #f87171
  gold:    [0xfb, 0xbf, 0x24],   // #fbbf24
  white:   [0xff, 0xff, 0xff],
  spade:   [0x1c, 0x1c, 0x2a],   // #1c1c2a
} as const;

export type PaletteKey = keyof typeof PIXEL_PALETTE;

/** 穷尽性检查：switch 全部分支覆盖后未达分支时抛错（配合 default 使用） */
function assertNever(value: never): never {
  throw new Error(`Unexpected effectType: ${value}`);
}

export function effectPaletteKey(effectType: AcEffectType): PaletteKey {
  switch (effectType) {
    case AcEffectType.ATTACK: return 'attack';
    case AcEffectType.HEAL: return 'heal';
    case AcEffectType.SHIELD: return 'shield';
    case AcEffectType.DOT: return 'dot';
    case AcEffectType.FATIGUE: return 'fatigue';
    case AcEffectType.DOT_TICK:
    case AcEffectType.HEAL_HOT:
    case AcEffectType.HOT_TICK:
    case AcEffectType.CHARGE:
      return 'white';
    default:
      return assertNever(effectType);
  }
}

/** 将 RGB(0-255) 量化为 N 阶亮度（像素风 posterize） */
export function posterize(
  rgb: readonly [number, number, number],
  steps = 3,
): [number, number, number] {
  const step = 1 / (Math.max(2, Math.floor(steps)) - 1);
  return [
    Math.round(Math.round((rgb[0] / 255) * (steps - 1)) * step * 255),
    Math.round(Math.round((rgb[1] / 255) * (steps - 1)) * step * 255),
    Math.round(Math.round((rgb[2] / 255) * (steps - 1)) * step * 255),
  ];
}
