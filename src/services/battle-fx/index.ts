/**
 * ♟️ BattleFX — 模块入口
 * 单例导出 + __BATTLEFX__ 调试钩子（供 E2E 断言，对齐 tarot 的 __TAROT__）
 */
import { battleFx } from './BattleFxRenderer.js';

export { battleFx, BattleFxRenderer } from './BattleFxRenderer.js';
export { PIXEL_PALETTE, posterize, effectPaletteKey, type PaletteKey } from './palette.js';
export { burstSpec, detectWindowSalvo, domToWorld, snapToPixel, type BurstSpec, type TriggerEntry, type WindowSalvo } from './params.js';
export type { Vec2, FxProjectile, FxBurst, FxFlash, FxRing, FxSalvo, FxShatter, FxBeam, FxNoise } from './types.js';

export const __BATTLEFX__ = {
  get enabled() { return battleFx.enabled; },
  get particleCount() { return battleFx.particleCount; },
  get projectileCount() { return battleFx.projectileCount; },
  get timeScale() { return battleFx.timeScale; },
  get drawCalls() { return battleFx.drawCalls; },
  get activeEffects() { return battleFx.particleCount + battleFx.projectileCount; },
};
