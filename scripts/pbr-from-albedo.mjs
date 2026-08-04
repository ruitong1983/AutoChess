// pbr-from-albedo.mjs — 从一张 albedo 派生 PBR 四贴图（颜色/法线/高度/粗糙度）
// 用法: node scripts/pbr-from-albedo.mjs <input1.png> [input2.png ...]
// 输出: 与输入同目录下 {name}_albedo.png / _normal.png / _height.png / _roughness.png
//
// 原理:
//   颜色图  = 原图（sRGB 保留，引擎侧解码到线性）
//   高度图  = 线性亮度 + 高频细节增强
//   法线图  = 高度场的 Sobel 梯度（切线空间，Y 朝上）
//   粗糙度  = 局部对比度（细节多→粗糙，光滑→镜面）
//
// 依赖: sharp (项目已安装)

import sharp from 'sharp';
import { mkdirSync } from 'fs';
import { dirname, join, basename } from 'path';

// ---------- 基础工具 ----------
const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

/** 2D 卷积（edge 边界复制） */
function conv2d(a, w, h, k) {
  const kh = k.length, kw = k[0].length;
  const ph = kh >> 1, pw = kw >> 1;
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let i = 0; i < kh; i++) {
        const vy = y + i - ph;
        const yy = vy < 0 ? 0 : vy >= h ? h - 1 : vy;
        for (let j = 0; j < kw; j++) {
          const vx = x + j - pw;
          const xx = vx < 0 ? 0 : vx >= w ? w - 1 : vx;
          s += k[i][j] * a[yy * w + xx];
        }
      }
      out[y * w + x] = s;
    }
  }
  return out;
}

function boxBlur(a, w, h, size) {
  const k = Array.from({ length: size }, () => new Array(size).fill(1 / (size * size)));
  return conv2d(a, w, h, k);
}

// ---------- 主流程 ----------
async function generatePbr(input) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const N = W * H;

  console.log(`\n▶ ${basename(input)}  ${W}×${H}`);

  // 1. 颜色图：alpha 合成到白底（sRGB 8-bit 原样保留）
  const albedo = Buffer.alloc(N * 3);
  const lumLin = new Float32Array(N); // 线性亮度（做高度/粗糙度用）
  for (let i = 0; i < N; i++) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2], a = data[i * 4 + 3] / 255;
    // 透明区域 → 白
    const rw = r * a + 255 * (1 - a), gw = g * a + 255 * (1 - a), bw = b * a + 255 * (1 - a);
    albedo[i * 3] = Math.round(rw);
    albedo[i * 3 + 1] = Math.round(gw);
    albedo[i * 3 + 2] = Math.round(bw);
    lumLin[i] = 0.2126 * lin(rw / 255) + 0.7152 * lin(gw / 255) + 0.0722 * lin(bw / 255);
  }

  // 2. 高度图：亮度 + 高频细节增强（STRENGTH 控制起伏强度）
  const STRENGTH = 2.0;
  const smooth = boxBlur(lumLin, W, H, 5);
  const height = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    height[i] = Math.min(1, Math.max(0, lumLin[i] + STRENGTH * (lumLin[i] - smooth[i])));
  }

  // 3. 法线图：高度场先平滑再 Sobel 梯度，梯度乘 NORMAL_STRENGTH 削弱扰动。
  //    扁平矢量美术的亮度梯度≈颜色边缘，若强度过大会把每条色块边界变成陡崖，
  //    打光后出现素描式的硬边明暗。压强度 + 预平滑即可避免。
  const NORMAL_STRENGTH = 0.5;
  const Kx = [[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]];
  const Ky = [[-1, -2, -1], [0, 0, 0], [1, 2, 1]];
  const hs = boxBlur(height, W, H, 3); // 预平滑，去单像素边缘噪声
  const gx = conv2d(hs, W, H, Kx);
  const gy = conv2d(hs, W, H, Ky);
  const normal = Buffer.alloc(N * 3);
  for (let i = 0; i < N; i++) {
    let nx = -gx[i] * NORMAL_STRENGTH, ny = -gy[i] * NORMAL_STRENGTH, nz = 1.0;
    const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
    nx = nx / len; ny = ny / len; nz = nz / len;
    normal[i * 3] = Math.round((nx * 0.5 + 0.5) * 255);
    normal[i * 3 + 1] = Math.round((ny * 0.5 + 0.5) * 255);
    normal[i * 3 + 2] = Math.round((nz * 0.5 + 0.5) * 255);
  }

  // 4. 粗糙度：局部对比度（9×9 窗口内亮度标准差）
  const mean = boxBlur(lumLin, W, H, 9);
  const sq = new Float32Array(N);
  for (let i = 0; i < N; i++) sq[i] = lumLin[i] * lumLin[i];
  const meanSq = boxBlur(sq, W, H, 9);
  const rough = Buffer.alloc(N);
  for (let i = 0; i < N; i++) {
    const v = Math.max(0, meanSq[i] - mean[i] * mean[i]);
    const std = Math.sqrt(v);
    rough[i] = Math.round(Math.min(1, Math.max(0.03, std * 4.0)) * 255);
  }

  // 5. 高度 16-bit（0..65535）
  const height16 = Buffer.alloc(N * 2);
  for (let i = 0; i < N; i++) height16.writeUInt16LE(Math.round(height[i] * 65535), i * 2);

  // 6. 输出
  const outDir = join(dirname(input), 'pbr');
  mkdirSync(outDir, { recursive: true });
  const name = basename(input, '.png');
  const rgb = (buf) => sharp(buf, { raw: { width: W, height: H, channels: 3 } }).png();
  const gray = (buf) => sharp(buf, { raw: { width: W, height: H, channels: 1 } }).png();

  await rgb(albedo).toFile(join(outDir, `${name}_albedo.png`));
  await rgb(normal).toFile(join(outDir, `${name}_normal.png`));
  await gray(rough).toFile(join(outDir, `${name}_roughness.png`));
  await sharp(height16, { raw: { width: W, height: H, channels: 1, depth: 'ushort' } })
    .png().toFile(join(outDir, `${name}_height.png`));

  console.log(`  ✓ ${name}_albedo.png / _normal.png / _height.png / _roughness.png → ${outDir}`);
}

const inputs = process.argv.slice(2);
if (!inputs.length) {
  console.error('用法: node scripts/pbr-from-albedo.mjs <input.png> [input2.png ...]');
  process.exit(1);
}
for (const f of inputs) await generatePbr(f);
