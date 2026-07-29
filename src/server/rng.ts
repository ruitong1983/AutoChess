/**
 * 自走棋扑克模式 — 共享确定性随机数生成器
 *
 * Park-Miller LCG（线性同余生成器）。
 * 本模块提供统一的 SeededRandom 类，替代散落各处的重复实现，
 * 让整个游戏可通过一个 masterSeed 复现。
 */

// ─── RNG 接口 ──────────────────────────────────────────

export interface Rng {
  next(): number;
  random(): number;
  shuffle<T>(arr: readonly T[]): T[];
}

// ─── Park-Miller LCG ──────────────────────────────────

export class SeededRandom implements Rng {
  private seed: number;

  constructor(seed: number) {
    this.seed = seed % 2147483647;
    if (this.seed <= 0) this.seed += 2147483646;
  }

  /** 返回 [0, 1) 之间的伪随机浮点数 */
  next(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return (this.seed - 1) / 2147483646;
  }

  /** 返回 [min, max] 之间的伪随机整数 */
  nextInt(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  /** 从数组中随机选一个元素 */
  pick<T>(arr: readonly T[]): T {
    return arr[this.nextInt(0, arr.length - 1)];
  }

  /** Fisher-Yates 洗牌，返回新数组 */
  shuffle<T>(arr: readonly T[]): T[] {
    const result = [...arr];
    for (let i = result.length - 1; i > 0; i--) {
      const j = this.nextInt(0, i);
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  /** next() 的别名，更语义化 */
  random(): number {
    return this.next();
  }
}

// ─── 子种子推导 ───────────────────────────────────────

/**
 * 各操作类型的上下文码（质数，减少碰撞）
 */
export const CONTEXT_CODES = {
  SHOP_OPTIONS: 1,
  SHOP_GENERATE: 2,
  SHOP_REFRESH: 3,
  MATCH: 4,
  BATTLE: 5,
} as const;

/**
 * 从全局游戏种子推导出某个子操作的确定性种子
 *
 * @param gameSeed  全局游戏种子（整局不变）
 * @param context   操作类型上下文码
 * @param day       当前天数（用于日相关的操作）
 * @param eventIndex 事件序号（0=上午, 1=下午）
 * @returns 子种子（正整数，适合 new SeededRandom(subSeed)）
 */
export function deriveSeed(
  gameSeed: number,
  context: number,
  day: number = 0,
  eventIndex: number = 0,
  subSeed: number = 0,
): number {
  return ((gameSeed + context * 7919 + day * 13 + eventIndex + subSeed) >>> 0) % 2147483646 + 1;
}
