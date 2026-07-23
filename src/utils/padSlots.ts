/**
 * ♟️ 自走棋扑克模式 — 棋盘居中补齐工具
 *
 * 快照 handCards 存储为扁平数组（仅实际卡牌，无 null），
 * 展示/战斗前必须居中补齐到 9 槽，与棋盘渐进解锁布局一致：
 *   第 1 天 (maxSlots=5):   [空][空] 🃏🃏🃏🃏🃏 [空][空]
 *   第 2 天 (maxSlots=7):   [空] 🃏🃏🃏🃏🃏🃏🃏 [空]
 *   第 3 天+ (maxSlots=9):  🃏🃏🃏🃏🃏🃏🃏🃏🃏
 */

/**
 * 将扁平卡牌数组居中补齐为固定 9 槽
 * @param cards 扁平数组（元素数量 ≤ maxSlots）
 * @param maxSlots 当天可用的槽位数（5/7/9）
 * @returns 长度 9 的数组，锁定位为 null
 */
export function centerPadSlots<T>(cards: readonly T[], maxSlots: number): (T | null)[] {
  const lockedEachSide = (9 - maxSlots) / 2;
  const result: (T | null)[] = [];
  for (let i = 0; i < 9; i++) {
    if (i < lockedEachSide || i >= 9 - lockedEachSide) {
      result.push(null);
    } else {
      result.push(cards[i - lockedEachSide] ?? null);
    }
  }
  return result;
}
