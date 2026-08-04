/**
 * ♟️ 自走棋扑克模式 — 动画工具函数
 *
 * 公共动画计算，消除代码中重复的抛物线弧等模式。
 */

/**
 * 抛物线弧：计算弹道在 progress 处的垂直偏移
 * @param progress 进度 0→1
 * @param arcHeight 最大弧高（px）
 * @returns 垂直偏移量
 */
export function calcArcY(progress: number, arcHeight: number): number {
  return Math.sin(progress * Math.PI) * (-arcHeight);
}

/**
 * 抛物线缩放：从起点的 1 到终点的 minScale
 * @param progress 进度 0→1
 * @param minScale 终点缩放比例
 * @returns 当前缩放值
 */
export function calcArcScale(progress: number, minScale: number = 0.85): number {
  return 1 - progress * (1 - minScale);
}
