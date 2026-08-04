/**
 * ♟️ BattleFX — 命令参数类型
 * 全部为纯数据接口；AcEffectType 来自共享类型 src/types/card.ts
 */
import { AcEffectType } from '../../types/card.js';

export interface Vec2 { x: number; y: number }

export interface FxProjectile {
  from: Vec2;
  to: Vec2;
  effectType: AcEffectType;
  rank: number;
  slotDelay: number;
  isKillShot: boolean;
  onHit: () => void;
}

export interface FxBurst {
  x: number; y: number;
  effectType: AcEffectType;
  count: number;
  critical: boolean;
}

export interface FxFlash {
  x: number; y: number;
  effectType: AcEffectType;
  critical: boolean;
}

export interface FxRing {
  x: number; y: number;
  color: [number, number, number];
  critical: boolean;
}

export interface FxSalvo {
  windowStart: number;
  x: number; y: number;
  side: 'player' | 'opponent';
}

export interface FxShatter {
  x: number; y: number;
  critical: boolean;
}

export interface FxBeam {
  x: number; y: number;
  rainbow: boolean;
}

export interface FxNoise {
  active: boolean;
  tint: [number, number, number];
}
