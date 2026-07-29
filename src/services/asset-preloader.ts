/**
 * ♟️ AutoChess — 素材预加载
 *
 * 在游戏初始化时预加载所有卡牌 PNG 到浏览器缓存，
 * 避免购买/刷新/合成时的图片闪烁和加载延迟。
 *
 * 设计原则：
 * - 软失败：加载失败的图片不影响游戏（回退文本渲染）
 * - 批量加载：并行请求所有图片
 * - 进度追踪：可选回调通知加载进度
 */

// ─── 卡牌文件命名映射 ─────────────────────────────

const NUM_KEYS = [
  '2', '3', '4', '5', '6', '7', '8', '9', '10',
  'J', 'Q', 'K', 'A',
] as const;

const SUIT_KEYS = ['clubs', 'diamonds', 'hearts', 'spades'] as const;

const BACK_IMAGES = [
  'Card_back_01', 'Card_back_02', 'Card_back_03',
  'Card_back_04', 'Card_back_05', 'Card_back_06',
] as const;

// ─── 路径生成（模块级常量，只计算一次）────────────

const BASE_HD = '/assets/images/cards';
const BASE_PIXEL = '/assets/images/cards_extracted';
const BASE_HD_RANKED = '/assets/images/cards_ranked';
const BASE_PIXEL_RANKED = '/assets/images/cards_extracted_ranked';

// HD 卡牌路径（52 张 + 6 张牌背）
const ALL_CARD_PATHS: string[] = [];
for (const num of NUM_KEYS) {
  for (const suit of SUIT_KEYS) {
    ALL_CARD_PATHS.push(`${BASE_HD}/${num}_${suit}.png`);
  }
}
for (const back of BACK_IMAGES) {
  ALL_CARD_PATHS.push(`${BASE_HD}/${back}.png`);
}

// 像素卡牌路径（52 张，没有牌背）
const PIXEL_CARD_PATHS: string[] = [];
for (const num of NUM_KEYS) {
  for (const suit of SUIT_KEYS) {
    PIXEL_CARD_PATHS.push(`${BASE_PIXEL}/${num}_${suit}.png`);
  }
}

// HD 星级变体路径（Silver/Gold/Rainbow 共 3 套 × 52 张，Iron 复用原图）
const HD_RANKED_PATHS: string[] = [];
for (const num of NUM_KEYS) {
  for (const suit of SUIT_KEYS) {
    for (const rank of [2, 4, 8] as const) {
      HD_RANKED_PATHS.push(`${BASE_HD_RANKED}/${num}_${suit}_r${rank}.png`);
    }
  }
}

// 像素星级变体路径
const PIXEL_RANKED_PATHS: string[] = [];
for (const num of NUM_KEYS) {
  for (const suit of SUIT_KEYS) {
    for (const rank of [2, 4, 8] as const) {
      PIXEL_RANKED_PATHS.push(`${BASE_PIXEL_RANKED}/${num}_${suit}_r${rank}.png`);
    }
  }
}

/** 全部卡牌路径（HD + 像素 + 星级变体） */
const ALL_IMAGE_PATHS = [...ALL_CARD_PATHS, ...PIXEL_CARD_PATHS, ...HD_RANKED_PATHS, ...PIXEL_RANKED_PATHS];

// ─── 预加载（HD + 像素两套资源）───────────────────

/**
 * 预加载所有卡牌图片到浏览器缓存。
 * 软失败：加载失败不影响游戏（AcCardSlot 回退文本渲染）。
 */
export function preloadCardImages(): Promise<void> {
  const loadOne = (src: string): Promise<void> => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = () => resolve();
    img.src = src;
  });

  // 浏览器通常限制 ~6 并发连接，分批加载避免抢占关键请求带宽
  const BATCH_SIZE = 6;
  const batches: Promise<void>[] = [];
  for (let i = 0; i < ALL_IMAGE_PATHS.length; i += BATCH_SIZE) {
    const batch = ALL_IMAGE_PATHS.slice(i, i + BATCH_SIZE);
    batches.push(Promise.all(batch.map(loadOne)).then(() => {}));
  }
  return Promise.all(batches).then(() => {});
}

/** 获取预加载的图片总数（HD + 像素 + 星级变体） */
export function getCardImageCount(): number {
  return ALL_IMAGE_PATHS.length;
}

/** 获取像素卡牌 URL（rank 可选，指定则返回星级变体） */
export function getPixelCardUrl(num: string, suit: string, rank?: number): string {
  const base = rank ? BASE_PIXEL_RANKED : BASE_PIXEL;
  const suffix = rank ? `_r${rank}` : '';
  return `${base}/${num}_${suit}${suffix}.png`;
}

/** 获取 HD 卡牌 URL（rank 可选，指定则返回星级变体） */
export function getHdCardUrl(num: string, suit: string, rank?: number): string {
  const base = rank ? BASE_HD_RANKED : BASE_HD;
  const suffix = rank ? `_r${rank}` : '';
  return `${base}/${num}_${suit}${suffix}.png`;
}
