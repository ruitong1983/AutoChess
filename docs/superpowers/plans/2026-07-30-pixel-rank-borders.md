# 像素卡牌星级边框 — 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为像素卡牌（`cards_extracted/`）应用纯色硬边缘双层像素边框，替换原有的平滑 SVG 渐变边框

**Architecture:** 修改 `generate-ranked-cards.mjs` 的像素卡组分支，用纯色像素块 SVG 替代 linearGradient SVG 作为边框叠加层；CSS 侧删除像素卡牌与图片边框冲突的 border/outline 规则

**Tech Stack:** Node.js (sharp), SVG, SCSS

## Global Constraints

- 像素卡组尺寸 33×43px，边框必须精确 1px+1px（不对齐时使用整像素 rect 而非 SVG stroke）
- 所有 SVG 必须标记 `shape-rendering="crispEdges"` 防止抗锯齿
- 边框颜色使用 Pixel Candy 色板值（见 DESIGN.md §1）
- HD 卡组（132×172px）保持不变，继续使用原有平滑渐变边框
- CSS 修改仅限于 `.is-pixel` 路径，不影响 HD 卡组

---

### Task 1: 更新生成脚本 — 加入像素边框生成器

**Files:**
- Modify: `scripts/generate-ranked-cards.mjs`（像素卡组分支增加像素 SVG 边框生成函数）

**Interfaces:**
- Consumes: 现有 `CARD_SETS` 配置对象（PIXEL 组的 `width: 33, height: 43` 等）
- Produces: 4 个星级变体 PNG 写入 `cards_extracted_ranked/` 目录

- [ ] **1.1 替换像素卡组的边框生成函数**

在 `scripts/generate-ranked-cards.mjs` 中找到 PIXEL 卡组配置。将 `silverBorderSvg`、`goldBorderSvg`、`purpleBorderSvg` 的调用替换为新的像素边框生成函数。

在文件顶部 `RANKS` 数组附近添加辅助函数：

```js
/** 像素填充 rect 辅助 */
function pixelRect(x, y, w, h, color) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"/>`;
}

/** 颜色调亮 */
function lighten(hex, amount) {
  const r = parseInt(hex.slice(1,3), 16);
  const g = parseInt(hex.slice(3,5), 16);
  const b = parseInt(hex.slice(5,7), 16);
  const nr = Math.min(255, Math.round(r + (255 - r) * amount));
  const ng = Math.min(255, Math.round(g + (255 - g) * amount));
  const nb = Math.min(255, Math.round(b + (255 - b) * amount));
  return '#' +
    nr.toString(16).padStart(2,'0') +
    ng.toString(16).padStart(2,'0') +
    nb.toString(16).padStart(2,'0');
}
```

在 `generateRankVariant` 函数前添加 4 个像素边框 SVG 生成函数：

```js
// ─── 像素卡牌星级边框 SVG 生成器 ────────────────────────
// 所有边框：外 1px + 内 1px 双层纯色像素结构
// 使用 fill rect 而非 SVG stroke 以确保精确 1px 宽度

/** ★ Iron — 银灰双层：外 #607080 + 内 #fff */
function pixelIronSvg(w, h) {
  let px = '';
  const outer = '#607080', inner = '#ffffff';
  // top
  for (let x = 0; x < w; x++) px += pixelRect(x, 0, 1, 1, outer);
  // bottom
  for (let x = 0; x < w; x++) px += pixelRect(x, h-1, 1, 1, outer);
  // left
  for (let y = 1; y < h-1; y++) px += pixelRect(0, y, 1, 1, outer);
  // right
  for (let y = 1; y < h-1; y++) px += pixelRect(w-1, y, 1, 1, outer);
  // inner top
  for (let x = 1; x < w-1; x++) px += pixelRect(x, 1, 1, 1, inner);
  // inner bottom
  for (let x = 1; x < w-1; x++) px += pixelRect(x, h-2, 1, 1, inner);
  // inner left
  for (let y = 2; y < h-2; y++) px += pixelRect(1, y, 1, 1, inner);
  // inner right
  for (let y = 2; y < h-2; y++) px += pixelRect(w-2, y, 1, 1, inner);
  // corners - softened
  const l = lighten(outer, 0.4);
  for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) px += pixelRect(x, y, 1, 1, l);
  for (let x = w-2; x < w; x++) for (let y = 0; y < 2; y++) px += pixelRect(x, y, 1, 1, l);
  for (let x = 0; x < 2; x++) for (let y = h-2; y < h; y++) px += pixelRect(x, y, 1, 1, l);
  for (let x = w-2; x < w; x++) for (let y = h-2; y < h; y++) px += pixelRect(x, y, 1, 1, l);
  return `<svg width="${w}" height="${h}" shape-rendering="crispEdges">${px}</svg>`;
}

/** ★★ Silver — 蓝色双层：外 #6b8fdf + 内 #e8f0ff */
function pixelSilverSvg(w, h) {
  let px = '';
  const outer = '#6b8fdf', inner = '#e8f0ff';
  for (let x = 0; x < w; x++) { px += pixelRect(x, 0, 1, 1, outer); px += pixelRect(x, h-1, 1, 1, outer); }
  for (let y = 1; y < h-1; y++) { px += pixelRect(0, y, 1, 1, outer); px += pixelRect(w-1, y, 1, 1, outer); }
  for (let x = 1; x < w-1; x++) { px += pixelRect(x, 1, 1, 1, inner); px += pixelRect(x, h-2, 1, 1, inner); }
  for (let y = 2; y < h-2; y++) { px += pixelRect(1, y, 1, 1, inner); px += pixelRect(w-2, y, 1, 1, inner); }
  const l = lighten(outer, 0.5);
  for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) px += pixelRect(x, y, 1, 1, l);
  for (let x = w-2; x < w; x++) for (let y = 0; y < 2; y++) px += pixelRect(x, y, 1, 1, l);
  for (let x = 0; x < 2; x++) for (let y = h-2; y < h; y++) px += pixelRect(x, y, 1, 1, l);
  for (let x = w-2; x < w; x++) for (let y = h-2; y < h; y++) px += pixelRect(x, y, 1, 1, l);
  return `<svg width="${w}" height="${h}" shape-rendering="crispEdges">${px}</svg>`;
}

/** ★★★ Gold — 金色双层：外 #fbbf24 + 内 #fde68a */
function pixelGoldSvg(w, h) {
  let px = '';
  const outer = '#fbbf24', inner = '#fde68a';
  for (let x = 0; x < w; x++) { px += pixelRect(x, 0, 1, 1, outer); px += pixelRect(x, h-1, 1, 1, outer); }
  for (let y = 1; y < h-1; y++) { px += pixelRect(0, y, 1, 1, outer); px += pixelRect(w-1, y, 1, 1, outer); }
  for (let x = 1; x < w-1; x++) { px += pixelRect(x, 1, 1, 1, inner); px += pixelRect(x, h-2, 1, 1, inner); }
  for (let y = 2; y < h-2; y++) { px += pixelRect(1, y, 1, 1, inner); px += pixelRect(w-2, y, 1, 1, inner); }
  const l = lighten(outer, 0.5);
  for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) px += pixelRect(x, y, 1, 1, l);
  for (let x = w-2; x < w; x++) for (let y = 0; y < 2; y++) px += pixelRect(x, y, 1, 1, l);
  for (let x = 0; x < 2; x++) for (let y = h-2; y < h; y++) px += pixelRect(x, y, 1, 1, l);
  for (let x = w-2; x < w; x++) for (let y = h-2; y < h; y++) px += pixelRect(x, y, 1, 1, l);
  return `<svg width="${w}" height="${h}" shape-rendering="crispEdges">${px}</svg>`;
}

/** ★★★★ Rainbow — 逐段彩条 */
function pixelRainbowSvg(w, h) {
  const COLORS = ['#ff7a8a','#fbbf24','#34d399','#818cf8','#c084fc'];
  const LIGHT = COLORS.map(c => lighten(c, 0.5));
  const SEG = 6;
  let px = '';
  for (let x = 0; x < w; x++) {
    const ci = Math.floor(x / SEG) % COLORS.length;
    px += pixelRect(x, 0, 1, 1, COLORS[ci]);
    px += pixelRect(x, h-1, 1, 1, COLORS[ci]);
  }
  for (let y = 1; y < h-1; y++) {
    const ci = Math.floor(y / SEG) % COLORS.length;
    px += pixelRect(0, y, 1, 1, COLORS[ci]);
    px += pixelRect(w-1, y, 1, 1, COLORS[ci]);
  }
  for (let x = 1; x < w-1; x++) {
    const ci = Math.floor(x / SEG) % COLORS.length;
    px += pixelRect(x, 1, 1, 1, LIGHT[ci]);
    px += pixelRect(x, h-2, 1, 1, LIGHT[ci]);
  }
  for (let y = 2; y < h-2; y++) {
    const ci = Math.floor(y / SEG) % COLORS.length;
    px += pixelRect(1, y, 1, 1, LIGHT[ci]);
    px += pixelRect(w-2, y, 1, 1, LIGHT[ci]);
  }
  // corners softened
  const t = c => lighten(c, 0.6);
  for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) px += pixelRect(x, y, 1, 1, t(COLORS[0]));
  for (let x = w-2; x < w; x++) for (let y = 0; y < 2; y++) px += pixelRect(x, y, 1, 1, t(COLORS[Math.floor((w-1)/SEG) % COLORS.length]));
  for (let x = 0; x < 2; x++) for (let y = h-2; y < h; y++) px += pixelRect(x, y, 1, 1, t(COLORS[Math.floor((h-2)/SEG) % COLORS.length]));
  for (let x = w-2; x < w; x++) for (let y = h-2; y < h; y++) px += pixelRect(x, y, 1, 1, t(COLORS[Math.floor((h-2)/SEG) % COLORS.length]));
  return `<svg width="${w}" height="${h}" shape-rendering="crispEdges">${px}</svg>`;
}
```

- [ ] **1.2 修改 `generateRankVariant` 的像素卡组分支**

找到 `processCardSet` 或 `generateRankVariant` 函数中的 `if (cfg.isPixel)` 分支（或 switch-case 中的 rank 处理），将像素卡组的星级边框生成改为调用上述函数：

```js
// 在 generateRankVariant 函数内，处理像素卡组时：
if (cfg.isPixel) {
  if (rank === 1) {
    // ★ Iron — 银灰双层边框（不再是直接复制）
    const svgBuf = Buffer.from(pixelIronSvg(w, h));
    pipeline = pipeline.composite([{ input: svgBuf, top: 0, left: 0 }]);
  } else if (rank === 2) {
    const svgBuf = Buffer.from(pixelSilverSvg(w, h));
    pipeline = pipeline.composite([{ input: svgBuf, top: 0, left: 0 }]);
  } else if (rank === 4) {
    const svgBuf = Buffer.from(pixelGoldSvg(w, h));
    pipeline = pipeline.composite([{ input: svgBuf, top: 0, left: 0 }]);
  } else if (rank === 8) {
    const svgBuf = Buffer.from(pixelRainbowSvg(w, h));
    pipeline = pipeline.composite([{ input: svgBuf, top: 0, left: 0 }]);
  }
} else {
  // HD 卡组保持原有逻辑不变
  // ... existing switch(rank) { ... }
}
```

注意：需要确定 `generateRankVariant` 中何时用新逻辑、何时用旧逻辑。检查函数签名的 `cfg` 参数，应该已经有 `cfg.isPixel` 字段（在 `CARD_SETS` 中定义）。如果是这样，根据 `isPixel` 分支。

- [ ] **1.3 运行生成脚本验证**

```bash
npm run generate:cards
```

预期输出：
- PIXEL 组：52 张卡 × 4 星级 = 208 张，每张显示对应的星级标签
- HD 组：52 张卡 × 4 星级 = 208 张，保持原有渐变边框

- [ ] **1.4 验证生成的像素边框**

```bash
node -e "
const sharp = require('sharp');
async function check() {
  for (const rank of ['r1', 'r2', 'r4', 'r8']) {
    const f = 'public/assets/images/cards_extracted_ranked/A_spades_' + rank + '.png';
    const meta = await sharp(f).metadata();
    const rgba = await sharp(f).raw().toBuffer();
    const w=33, h=43;
    // 检测顶部边框厚度
    let topB = 0;
    const orig = (await sharp('public/assets/images/cards_extracted/A_spades.png').raw().toBuffer());
    for (let y = 0; y < 4; y++) {
      const i = y*33*4 + 16*4;
      const oi = y*33*4 + 16*4;
      if (rgba[i] !== orig[oi] || rgba[i+1] !== orig[oi+1] || rgba[i+2] !== orig[oi+2]) topB++;
      else break;
    }
    console.log(rank + ': top=' + topB + 'px  ' + meta.width + 'x' + meta.height);
  }
}
check().catch(e => console.error(e));
"
```

预期结果：`r1: top=2px  r2: top=2px  r4: top=2px  r8: top=2px`

- [ ] **1.5 Commit**

```bash
git add scripts/generate-ranked-cards.mjs public/assets/images/cards_extracted_ranked/
git commit -m "feat(card): pixel-art rank borders for extracted cards

★ Iron: gray layered (#607080 + #fff)
★★ Silver: blue layered (#6b8fdf + #e8f0ff)
★★★ Gold: gold layered (#fbbf24 + #fde68a)
★★★★ Rainbow: 6px segmented colors

Replace smooth SVG gradients with hard-edge pixel blocks
using shape-rendering=\"crispEdges\"

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 2: CSS 调整 — 消除像素卡牌的叠加边框冲突

**Files:**
- Modify: `src/components/ac-card/AcCardSlot.scss`

**Interfaces:**
- Consumes: `.ac-card.is-pixel` class（组件已通过 `cardImageUrl?.includes('cards_extracted')` 自动添加）
- Produces: 避免像素卡牌的 CSS 边框与图片内边框叠加

- [ ] **2.1 分析当前 CSS 中与图片边框冲突的规则**

读取 `src/components/ac-card/AcCardSlot.scss`，找到以下冲突规则：

```scss
// 这些 rules 给卡牌添加 CSS border，与图片内边框叠加：
.ac-card--rank-iron { border-color: ...; }
.ac-card--rank-silver { border: 2px solid ...; }
.ac-card--rank-gold { border-color: ...; }
.ac-card--rank-rainbow { border-color: ...; }
.ac-card { border: 2px solid transparent; }
.ac-card__image { outline: 1px solid rgba(255,255,255,0.08); }
```

- [ ] **2.2 为像素卡牌禁用冲突边框**

在 `.ac-card.is-pixel` 路径下覆盖这些规则：

```scss
/* 像素卡牌：边框由图片内部提供，CSS 不叠加 */
.ac-card.is-pixel {
  border: none !important;
  outline: none !important;
  box-shadow: none !important;

  // 保留 hover/selected 的交互辉光，去掉实质边框
  &.is-selected {
    transform: translateY(-14px) scale(1.04);
    box-shadow: var(--elevation-3), 0 0 40px rgba(139, 26, 26, 0.2);
    outline: none;
  }

  &:hover {
    transform: translateY(-6px) scale(1.08);
    box-shadow: var(--elevation-3), 0 0 20px rgba(255, 255, 255, 0.08);
  }

  .ac-card__image {
    outline: none;  // 去掉图片的 1px 白边，避免与边框冲突
  }
}
```

注意：要放在文件最后以确保优先级覆盖。

- [ ] **2.3 验证 CSS 效果**

```bash
npm run dev
```

手动检查浏览器中：
- 像素卡牌（`is-pixel`）显示正确，边框不叠加
- HD 卡牌（无 `is-pixel`）保持原有 CSS 边框效果
- hover/selected 态交互正常

- [ ] **2.4 Commit**

```bash
git add src/components/ac-card/AcCardSlot.scss
git commit -m "fix(card): remove CSS border overlay for pixel card images

Pixel cards now have borders baked into the image,
so CSS borders would double up. Disable them under .is-pixel.

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Task 3: 清理预览文件

**Files:**
- Delete: `public/pixel-border-preview.html`
- Delete: `public/assets/images/cards_extracted_ranked_preview/` (entire directory)
- Delete: `scripts/preview-pixel-borders*.mjs` (multiple preview scripts)

- [ ] **3.1 删除预览文件**

```bash
rm -rf public/pixel-border-preview.html
rm -rf public/assets/images/cards_extracted_ranked_preview/
rm -f scripts/preview-pixel-borders*.mjs
```

- [ ] **3.2 Commit**

```bash
git add -A
git commit -m "chore: remove pixel border preview files

Co-Authored-By: Claude <noreply@anthropic.com>"
```
