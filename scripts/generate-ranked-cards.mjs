/**
 * ♟️ AutoChess — 星级卡牌变体生成脚本
 *
 * 基于现有 52 张底图，自动合成为 4 个星级的卡面变体。
 * 产出静态 PNG 检入 git，前端按星级加载对应图片。
 *
 * 用法: node scripts/generate-ranked-cards.mjs
 *       node scripts/generate-ranked-cards.mjs --samples  # 只生成 5 张样卡预览
 */

import sharp from 'sharp';
import { readdirSync, existsSync, mkdirSync } from 'fs';
import { join, extname } from 'path';

// ─── 配置 ──────────────────────────────────────────────

const CARD_SETS = [
  {
    name: 'HD',
    srcDir: 'public/assets/images/cards',
    outDir: 'public/assets/images/cards_ranked',
    width: 132,
    height: 172,
    borderWidth: 6,
    borderRadius: 10,
    borderOpacity: 0.95,
    rainbowBorderWidth: 6,
    rainbowBorderOpacity: 1,
    isPixel: false,
  },
  {
    name: 'PIXEL',
    srcDir: 'public/assets/images/cards_extracted',
    outDir: 'public/assets/images/cards_extracted_ranked',
    width: 33,
    height: 43,
    borderWidth: 3,
    borderRadius: 4,
    borderOpacity: 0.95,
    rainbowBorderWidth: 3,
    rainbowBorderOpacity: 1,
    isPixel: true,
  },
];

// 样卡：覆盖不同花色和面值
const SAMPLE_CARDS = [
  'A_spades.png',
  'K_diamonds.png',
  '7_hearts.png',
  '10_clubs.png',
  '2_spades.png',
];

const RANKS = [
  { value: 1, name: 'iron', label: '★' },
  { value: 2, name: 'silver', label: '★★' },
  { value: 4, name: 'gold', label: '★★★' },
  { value: 8, name: 'rainbow', label: '★★★★' },
];

// PNG 压缩选项：palette 量化到 256 色 + zlib 最大压缩
// 132×172 小图量化后 RGB MAE≈1/255（视觉无损），体积约 -67%
const PNG_OPTS = { compressionLevel: 9, palette: true, quality: 90 };

// ─── SVG 边框 / 叠层生成器 ─────────────────────────────

/** 银色边框 SVG（金属冷光） */
function silverBorderSvg(w, h, bw, rx, opacity) {
  return `<svg width="${w}" height="${h}">
    <defs>
      <linearGradient id="silverEdge" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#f0f4f8"/>
        <stop offset="30%" stop-color="#c8d0dc"/>
        <stop offset="70%" stop-color="#a0aab8"/>
        <stop offset="100%" stop-color="#dce0e8"/>
      </linearGradient>
    </defs>
    <rect x="${bw/2}" y="${bw/2}" width="${w-bw}" height="${h-bw}" rx="${rx}"
          fill="none" stroke="url(#silverEdge)" stroke-width="${bw}" opacity="${opacity}"/>
  </svg>`;
}

/** 金色边框 SVG（暖金光泽） */
function goldBorderSvg(w, h, bw, rx, opacity) {
  return `<svg width="${w}" height="${h}">
    <defs>
      <linearGradient id="goldEdge" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#fde68a"/>
        <stop offset="30%" stop-color="#d97706"/>
        <stop offset="70%" stop-color="#b45309"/>
        <stop offset="100%" stop-color="#f59e0b"/>
      </linearGradient>
    </defs>
    <rect x="${bw/2}" y="${bw/2}" width="${w-bw}" height="${h-bw}" rx="${rx}"
          fill="none" stroke="url(#goldEdge)" stroke-width="${bw}" opacity="${opacity}"/>
  </svg>`;
}

/** 红紫色传说边框 */
function purpleBorderSvg(w, h, bw, rx, opacity) {
  return `<svg width="${w}" height="${h}">
    <defs>
      <linearGradient id="purpleEdge" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#f472b6"/>
        <stop offset="30%" stop-color="#ec4899"/>
        <stop offset="60%" stop-color="#db2777"/>
        <stop offset="100%" stop-color="#be185d"/>
      </linearGradient>
    </defs>
    <rect x="${bw/2}" y="${bw/2}" width="${w-bw}" height="${h-bw}" rx="${rx}"
          fill="none" stroke="url(#purpleEdge)" stroke-width="${bw}" opacity="${opacity}"/>
  </svg>`;
}

// ─── 像素边框辅助函数 ───────────────────────────────────────

/**
 * 生成单个像素 rect 元素（fill rect 而非 SVG stroke）
 */
function pixelRect(x, y, w, h, color) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"/>`;
}

/**
 * 将 hex 颜色向白色方向混入 factor（0-1）
 */
function lighten(hex, factor) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const lr = Math.round(r + (255 - r) * factor);
  const lg = Math.round(g + (255 - g) * factor);
  const lb = Math.round(b + (255 - b) * factor);
  return `#${lr.toString(16).padStart(2, '0')}${lg.toString(16).padStart(2, '0')}${lb.toString(16).padStart(2, '0')}`;
}

// ─── 像素边框 SVG 生成器 ────────────────────────────────────

/** ★ Iron 像素边框 — 灰蓝外框 + 白色内框 */
function pixelIronSvg(w, h) {
  const outer = '#607080', inner = '#ffffff';
  let s = '';
  s += pixelRect(0, 0, w, 1, outer) + pixelRect(0, h - 1, w, 1, outer);
  s += pixelRect(0, 1, 1, h - 2, outer) + pixelRect(w - 1, 1, 1, h - 2, outer);
  s += pixelRect(1, 1, w - 2, 1, inner) + pixelRect(1, h - 2, w - 2, 1, inner);
  s += pixelRect(1, 2, 1, h - 4, inner) + pixelRect(w - 2, 2, 1, h - 4, inner);
  // corners - softened
  const l = lighten(outer, 0.4);
  for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) s += pixelRect(x, y, 1, 1, l);
  for (let x = w-2; x < w; x++) for (let y = 0; y < 2; y++) s += pixelRect(x, y, 1, 1, l);
  for (let x = 0; x < 2; x++) for (let y = h-2; y < h; y++) s += pixelRect(x, y, 1, 1, l);
  for (let x = w-2; x < w; x++) for (let y = h-2; y < h; y++) s += pixelRect(x, y, 1, 1, l);
  return `<svg width="${w}" height="${h}" shape-rendering="crispEdges">${s}</svg>`;
}

/** ★★ Silver 像素边框 — 蓝外框 + 浅蓝内框 */
function pixelSilverSvg(w, h) {
  const outer = '#6b8fdf', inner = '#e8f0ff';
  let s = '';
  s += pixelRect(0, 0, w, 1, outer) + pixelRect(0, h - 1, w, 1, outer);
  s += pixelRect(0, 1, 1, h - 2, outer) + pixelRect(w - 1, 1, 1, h - 2, outer);
  s += pixelRect(1, 1, w - 2, 1, inner) + pixelRect(1, h - 2, w - 2, 1, inner);
  s += pixelRect(1, 2, 1, h - 4, inner) + pixelRect(w - 2, 2, 1, h - 4, inner);
  // corners - softened
  const l = lighten(outer, 0.4);
  for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) s += pixelRect(x, y, 1, 1, l);
  for (let x = w-2; x < w; x++) for (let y = 0; y < 2; y++) s += pixelRect(x, y, 1, 1, l);
  for (let x = 0; x < 2; x++) for (let y = h-2; y < h; y++) s += pixelRect(x, y, 1, 1, l);
  for (let x = w-2; x < w; x++) for (let y = h-2; y < h; y++) s += pixelRect(x, y, 1, 1, l);
  return `<svg width="${w}" height="${h}" shape-rendering="crispEdges">${s}</svg>`;
}

/** ★★★ Gold 像素边框 — 金外框 + 浅金内框 */
function pixelGoldSvg(w, h) {
  const outer = '#fbbf24', inner = '#fde68a';
  let s = '';
  s += pixelRect(0, 0, w, 1, outer) + pixelRect(0, h - 1, w, 1, outer);
  s += pixelRect(0, 1, 1, h - 2, outer) + pixelRect(w - 1, 1, 1, h - 2, outer);
  s += pixelRect(1, 1, w - 2, 1, inner) + pixelRect(1, h - 2, w - 2, 1, inner);
  s += pixelRect(1, 2, 1, h - 4, inner) + pixelRect(w - 2, 2, 1, h - 4, inner);
  // corners - softened
  const l = lighten(outer, 0.4);
  for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) s += pixelRect(x, y, 1, 1, l);
  for (let x = w-2; x < w; x++) for (let y = 0; y < 2; y++) s += pixelRect(x, y, 1, 1, l);
  for (let x = 0; x < 2; x++) for (let y = h-2; y < h; y++) s += pixelRect(x, y, 1, 1, l);
  for (let x = w-2; x < w; x++) for (let y = h-2; y < h; y++) s += pixelRect(x, y, 1, 1, l);
  return `<svg width="${w}" height="${h}" shape-rendering="crispEdges">${s}</svg>`;
}

/** ★★★★ Rainbow 像素边框 — 5 色分段外框 + 半亮内框 */
function pixelRainbowSvg(w, h) {
  const C = ['#ff7a8a', '#fbbf24', '#34d399', '#818cf8', '#c084fc'];
  const SEG = 6;
  let s = '';
  for (let x = 0; x < w; x++) {
    const c = C[Math.floor(x / SEG) % C.length];
    s += pixelRect(x, 0, 1, 1, c) + pixelRect(x, h - 1, 1, 1, c);
  }
  for (let y = 1; y < h - 1; y++) {
    const c = C[Math.floor(y / SEG) % C.length];
    s += pixelRect(0, y, 1, 1, c) + pixelRect(w - 1, y, 1, 1, c);
  }
  for (let x = 1; x < w - 1; x++) {
    const c = C[Math.floor(x / SEG) % C.length];
    s += pixelRect(x, 1, 1, 1, lighten(c, 0.5)) + pixelRect(x, h - 2, 1, 1, lighten(c, 0.5));
  }
  for (let y = 2; y < h - 2; y++) {
    const c = C[Math.floor(y / SEG) % C.length];
    s += pixelRect(1, y, 1, 1, lighten(c, 0.5)) + pixelRect(w - 2, y, 1, 1, lighten(c, 0.5));
  }
  // corners - softened with adjacent segment color
  const t = c => lighten(c, 0.6);
  for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) s += pixelRect(x, y, 1, 1, t(C[0]));
  for (let x = w-2; x < w; x++) for (let y = 0; y < 2; y++) s += pixelRect(x, y, 1, 1, t(C[Math.floor((w-1)/SEG) % C.length]));
  for (let x = 0; x < 2; x++) for (let y = h-2; y < h; y++) s += pixelRect(x, y, 1, 1, t(C[Math.floor((h-2)/SEG) % C.length]));
  for (let x = w-2; x < w; x++) for (let y = h-2; y < h; y++) s += pixelRect(x, y, 1, 1, t(C[Math.floor((h-2)/SEG) % C.length]));
  return `<svg width="${w}" height="${h}" shape-rendering="crispEdges">${s}</svg>`;
}

// ─── 生成逻辑 ──────────────────────────────────────────

/**
 * 对一张原始卡牌生成指定星级的变体
 */
async function generateRankVariant(srcPath, outPath, rank, cfg) {
  const {
    width: w, height: h, borderRadius: br,
    borderWidth: bw, borderOpacity: bOpacity,
    rainbowBorderWidth: rbw, rainbowBorderOpacity: rOpacity,
  } = cfg;

  // 增量生成：已存在的文件跳过（仅输出目录无变化时）
  // 传 --force 强制全部重新生成（修改压缩参数后需要）
  if (existsSync(outPath) && !process.argv.includes('--force')) {
    return;
  }

  // 像素卡组：所有星级使用像素边框 SVG（含 ★ Iron）
  if (cfg.isPixel) {
    const SVG_FN = { 1: pixelIronSvg, 2: pixelSilverSvg, 4: pixelGoldSvg, 8: pixelRainbowSvg };
    const svg = SVG_FN[rank](w, h);
    await sharp(srcPath)
      .composite([{ input: Buffer.from(svg), top: 0, left: 0 }])
      .png(PNG_OPTS)
      .toFile(outPath);
    const rankLabel = RANKS.find(r => r.value === rank)?.label ?? '';
    console.log(`  ${rankLabel.padEnd(4)} → ${outPath}`);
    return;
  }

  // ★ HD Iron: 原图直接作为无边框变体（量化压缩输出，与其它星级同规格）
  if (rank === 1) {
    await sharp(srcPath).png(PNG_OPTS).toFile(outPath);
    console.log(`  ★ Iron          → ${outPath}`);
    return;
  }

  let pipeline = sharp(srcPath);

  // 根据星级叠加效果
  switch (rank) {
    case 2: { // ★★ Silver — 仅叠加银色边框，不改表面
      const borderBuf = Buffer.from(silverBorderSvg(w, h, bw, br, bOpacity));
      pipeline = pipeline.composite([{ input: borderBuf, top: 0, left: 0 }]);
      break;
    }
    case 4: { // ★★★ Gold — 仅叠加金色边框，不改表面
      const borderBuf = Buffer.from(goldBorderSvg(w, h, bw, br, bOpacity));
      pipeline = pipeline.composite([{ input: borderBuf, top: 0, left: 0 }]);
      break;
    }
    case 8: { // ★★★★ Rainbow — 亮紫色粗边框（不加叠层，避免覆盖边框）
      const borderBuf = Buffer.from(purpleBorderSvg(w, h, rbw, br, rOpacity));
      pipeline = pipeline.composite([{ input: borderBuf, top: 0, left: 0 }]);
      break;
    }
  }

  await pipeline.png(PNG_OPTS).toFile(outPath);
  const rankLabel = RANKS.find(r => r.value === rank)?.label ?? '';
  console.log(`  ${rankLabel.padEnd(4)} → ${outPath}`);
}

/**
 * 处理整个卡牌目录
 */
async function processCardSet(cfg, samplesOnly) {
  const { name, srcDir, outDir } = cfg;

  console.log(`\n╌╌╌╌╌ [${name}] ${samplesOnly ? 'SAMPLE MODE (5 cards)' : 'FULL GEN'} ╌╌╌╌╌\n`);

  // 收集输入文件
  let files = readdirSync(srcDir).filter(f => f.endsWith('.png') && !f.startsWith('Card_back'));
  if (samplesOnly) {
    files = files.filter(f => SAMPLE_CARDS.includes(f));
  }

  // 确保输出目录存在
  if (!existsSync(outDir)) {
    mkdirSync(outDir, { recursive: true });
  }

  for (const file of files) {
    const srcPath = join(srcDir, file);
    const baseName = file.replace(extname(file), '');

    for (const rank of RANKS) {
      const outPath = join(outDir, `${baseName}_r${rank.value}.png`);
      await generateRankVariant(srcPath, outPath, rank.value, cfg);
    }
  }

  console.log(`\n✅ ${name}: ${files.length} cards × ${RANKS.length} ranks = ${files.length * RANKS.length} files`);
}

// ─── 主入口 ────────────────────────────────────────────

async function main() {
  const samplesOnly = process.argv.includes('--samples');

  console.log('♟️ AutoChess — Ranked Card Generator');
  console.log(samplesOnly ? '🔎 SAMPLE MODE (5 preview cards)' : '⚡ FULL GENERATION');
  console.log('═══════════════════════════════════════\n');

  for (const cfg of CARD_SETS) {
    await processCardSet(cfg, samplesOnly);
  }

  console.log('\n✨ Done!');
}

main().catch(err => {
  console.error('❌ Error:', err);
  process.exit(1);
});
