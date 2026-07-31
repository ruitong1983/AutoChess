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
 * 雪崩混合：将任意整数的差异扩散到整个位域。
 *
 * 为什么需要：Park-Miller LCG 对相邻种子的首个输出几乎相同 ——
 * 种子相差 Δ 时首个 next() 差值仅为 Δ×16807/2147483647（Δ=1 时约 7.8e-6）。
 * 若种子仅差 1，则 `Math.floor(first * poolSize)` 对任意小池都选出同一个索引，
 * 导致依赖首次抽样的选择（如 generateChoiceSlots 的 slot1 商店、getTodayOptions 首个选店）
 * 在上/下午之间几乎必然相同 —— 表现为“上午下午连续出现相同的店”。
 * 因此所有种子来源（含无 gameSeed 的兜底公式）都必须先做雪崩混合。
 */
export function avalanche(n: number): number {
  let h = n >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * 从全局游戏种子推导出某个子操作的确定性种子
 *
 * 使用 MurmurHash3 风格块混合：每个分量先乘以一个独立的常数乘子
 * 再折入（xor + 乘法），末位雪崩 `h ^= h >>> 15`。
 * - 任一分量的最小变化（eventIndex 0→1、day 1→2、subSeed +1）都会扩散到整个位域，
 *   保证 LCG 首输出在相邻上下文间充分分离；
 * - 每个分量使用不同的乘子，因此即使多个分量同时发生相同的位移（如 gameSeed+k、context-k）
 *   也不会相互抵消。
 *
 * @param gameSeed  全局游戏种子（整局不变）
 * @param context   操作类型上下文码
 * @param day       当前天数（用于日相关的操作）
 * @param eventIndex 事件序号（0=上午, 1=下午）
 * @param subSeed   子种子（细粒度区分，如店类型哈希）
 * @returns 子种子（正整数，适合 new SeededRandom(subSeed)）
 */
export function deriveSeed(
  gameSeed: number,
  context: number,
  day: number = 0,
  eventIndex: number = 0,
  subSeed: number = 0,
): number {
  let h = 0x811c9dc5 ^ Math.imul(gameSeed >>> 0, 0x85ebca6b);
  h = Math.imul(h, 0xc2b2ae35);
  h ^= Math.imul(context, 0x27d4eb2f);
  h = Math.imul(h, 0x165667b1);
  h ^= Math.imul(day, 0x9e3779b1);
  h = Math.imul(h, 0x85ebca77);
  h ^= Math.imul(eventIndex, 0xc2b2ae3d);
  h = Math.imul(h, 0x27d4eb2f);
  h ^= Math.imul(subSeed, 0x165667b1);
  h = Math.imul(h, 0x9e3779b9);
  h ^= h >>> 15;
  return (h >>> 0) % 2147483646 + 1;
}
