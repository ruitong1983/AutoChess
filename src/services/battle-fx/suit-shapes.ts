/**
 * ♟️ BattleFX — 花色专属特效粒子生成（纯函数）
 * 四种花色各一个独一无二的像素形状语言：
 * ♠ 斜线扫切 / ♥ 上升星尘波 / ♦ 六边形框架 / ♣ 重力火星
 */
import { snapToPixel } from './params.js';
import type { ParticleSeed } from './ParticleSystem.js';

/** ♠ 斜线扫切：一行粒子沿 +45°/-45° 方向散开 */
export function slashSeeds(x: number, y: number, color: [number, number, number], n = 12): ParticleSeed[] {
  const angle = (Math.random() > 0.5 ? 1 : -1) * Math.PI / 4;
  const dir = [Math.cos(angle), Math.sin(angle)];
  const seeds: ParticleSeed[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 1) / n;
    seeds.push({
      origin: [snapToPixel(x), snapToPixel(y), 0],
      velocity: [dir[0] * 300 * t, dir[1] * 300 * t, 0],
      color,
      size: snapToPixel(3 + (i % 3)),
      life: 0.3,
      type: 0,
    });
  }
  return seeds;
}

/** ♥ 治疗波：阶梯量化圆环（type=2 环形膨胀，xy 方向 + z 线速度，轻微上漂保持"治愈升起"感） */
export function healWaveSeeds(x: number, y: number, color: [number, number, number], n = 28): ParticleSeed[] {
  const seeds: ParticleSeed[] = [];
  for (let i = 0; i < n; i++) {
    const ang = (Math.PI * 2 * i) / n;
    seeds.push({
      origin: [snapToPixel(x), snapToPixel(y), 0],
      velocity: [Math.cos(ang), Math.sin(ang) + 0.35, 260],   // xy 方向（+上漂），z 线速度
      color,
      size: snapToPixel(2 + (i % 3)),
      life: 0.7,
      type: 2,
    });
  }
  return seeds;
}

/** ♦ 护盾六边形：6 顶点粒子沿径向膨胀（type=2 环形） */
export function hexShieldSeeds(x: number, y: number, color: [number, number, number], n = 6): ParticleSeed[] {
  const seeds: ParticleSeed[] = [];
  for (let i = 0; i < n; i++) {
    const ang = (Math.PI / 3) * i;
    seeds.push({
      origin: [snapToPixel(x), snapToPixel(y), 0],
      velocity: [Math.cos(ang), Math.sin(ang), 240],   // xy 方向，z 线速度
      color,
      size: 4,
      life: 0.4,
      type: 2,
    });
  }
  return seeds;
}

/** ♣ 火焰爆燃：重力火星升腾（type=1） */
export function fireBurstSeeds(x: number, y: number, color: [number, number, number], n = 14): ParticleSeed[] {
  const seeds: ParticleSeed[] = [];
  for (let i = 0; i < n; i++) {
    seeds.push({
      origin: [snapToPixel(x), snapToPixel(y), 0],
      velocity: [(Math.random() - 0.5) * 160, 120 + Math.random() * 160, 0],
      color,
      size: snapToPixel(3 + Math.random() * 3),
      life: 0.6 + Math.random() * 0.4,
      type: 1,
    });
  }
  return seeds;
}
