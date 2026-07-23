/**
 * ♟️ 自走棋扑克模式 — 金币飘字动画工具
 *
 * 在任意位置创建"+🪙X"或"-🪙X"飘字，自动向上飘散并移除。
 */
let _goldFloatId = 0;

/**
 * 在指定屏幕坐标位置创建金币飘字
 * @param x 屏幕 X 坐标 (px)
 * @param y 屏幕 Y 坐标 (px)
 * @param amount 金币数量
 * @param type 'earn' | 'spend'
 */
export function spawnGoldFloat(
  x: number,
  y: number,
  amount: number,
  type: 'earn' | 'spend',
): void {
  _goldFloatId++;
  const el = document.createElement('div');
  el.className = `ac-gold-float is-${type}`;
  el.textContent = type === 'earn' ? `+🪙${amount}` : `-🪙${amount}`;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  document.body.appendChild(el);

  // CSS animation 结束后自动移除
  el.addEventListener('animationend', () => {
    if (el.parentNode) el.remove();
  });

  // 兜底清理
  setTimeout(() => {
    if (el.parentNode) el.remove();
  }, 1500);
}

/**
 * 清空所有金币飘字
 */
export function cleanupAllGoldFloats(): void {
  document.querySelectorAll('.ac-gold-float').forEach(el => {
    if (el.parentNode) el.remove();
  });
}
