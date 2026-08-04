// 临时验证脚本 v2：透明画布 + Timer 弃用警告 + 交互 + 中央列像素检查
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { mkdirSync } from 'fs';

const ERRORS = [];
const WARNS = [];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

page.on('console', (msg) => {
  if (msg.type() === 'error') ERRORS.push('console: ' + msg.text().slice(0, 200));
  if (msg.type() === 'warning' && /Clock|deprecated/i.test(msg.text())) WARNS.push(msg.text().slice(0, 120));
});
page.on('pageerror', (e) => ERRORS.push('pageerror: ' + String(e).slice(0, 200)));

mkdirSync('dist/tarot-shot', { recursive: true });
await page.goto('http://localhost:3000/tarot.html', { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);

// 1) 渲染状态
const state = await page.evaluate(() => window.__TAROT__ && window.__TAROT__.count());
const size = await page.evaluate(() => window.__TAROT__ && window.__TAROT__.size());
console.log('卡牌数:', state, '画布尺寸:', JSON.stringify(size));

// 2) 交互：翻面 + 洗牌
const canvasBox = await page.locator('#cardCanvas').boundingBox();
await page.mouse.click(canvasBox.x + canvasBox.width / 2, canvasBox.y + canvasBox.height / 8);
await page.waitForTimeout(900);
await page.keyboard.press('2');
await page.waitForTimeout(900);
const s2 = await page.evaluate(() => window.__TAROT__.cardState());
console.log('翻面 target:', s2.map(s => s.target === 0 ? 'front' : 'back'));
await page.click('#reshuffle');
await page.waitForTimeout(600);

// 3) 截图并分析中央列像素（无背景图 → 暗底透出 + 卡牌亮稿混合，验证卡牌真实渲染）
await page.mouse.click(canvasBox.x + canvasBox.width / 2, canvasBox.y + canvasBox.height / 8);
await page.keyboard.press('3');
await page.waitForTimeout(1200);
await page.screenshot({ path: 'dist/tarot-shot/tarot.png' });
const img = sharp('dist/tarot-shot/tarot.png');
const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
// 中央 120px 宽列统计（canvas 在页面正中）：均值 + 方差
let r = 0, g = 0, b = 0, n = 0, sumL = 0, sumL2 = 0;
for (let y = 0; y < info.height; y += 4) {
  for (let x = info.width / 2 - 60; x < info.width / 2 + 60; x += 4) {
    const i = (y * info.width + x) * 3;
    r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
    const l = (data[i] + data[i + 1] + data[i + 2]) / 3;
    sumL += l; sumL2 += l * l;
  }
}
const meanL = sumL / n;
const sd = Math.sqrt(sumL2 / n - meanL * meanL);
console.log('中央列平均 RGB:', (r / n).toFixed(0), (g / n).toFixed(0), (b / n).toFixed(0), '亮度', meanL.toFixed(0), '标准差', sd.toFixed(0));
console.log(sd > 8 ? '✓ 中央列明暗多样（卡牌真实渲染）' : '✗ 中央列疑似纯色（渲染未生效）');

// 4) 汇总
console.log(WARNS.length ? '✗ 弃用警告:\n' + WARNS.join('\n') : '✓ 无 Clock/Timer 弃用警告');
console.log(ERRORS.length ? ('✗ 错误 ' + ERRORS.length + ' 条:\n' + ERRORS.join('\n')) : '✓ Console 无错误');
await browser.close();
process.exit(ERRORS.length || WARNS.length ? 1 : 0);
