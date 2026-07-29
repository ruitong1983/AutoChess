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
import { readdirSync, existsSync, mkdirSync, copyFileSync } from 'fs';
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
  if (existsSync(outPath)) {
    return;
  }

  if (rank === 1) {
    // ★ Iron: 直接复制原图
    copyFileSync(srcPath, outPath);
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

  await pipeline.png().toFile(outPath);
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
