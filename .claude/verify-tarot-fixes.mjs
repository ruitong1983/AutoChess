// 回归验证：v4 优化项（卡背 uniform 同步 + 降级路径 + 无过曝）
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const ERRORS = [];
page.on('pageerror', e => ERRORS.push(String(e).slice(0,150)));
page.on('console', m => { if (m.type()==='error') ERRORS.push(m.text().slice(0,150)); });
await page.goto('http://localhost:3000/tarot.html', { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);

const canvasBox = await page.locator('#cardCanvas').boundingBox();

// 1) 卡背 uniform 同步（悬停视口内可见的第一张卡，初始为背面）
const hoverY = canvasBox.y + canvasBox.height / 2 - 600;
await page.mouse.move(canvasBox.x + canvasBox.width / 2 + 70, hoverY);
await page.waitForTimeout(700);
const info = await page.evaluate(() => {
  const u = window.__TAROT__.uniforms();
  const hover = window.__TAROT__.hover();
  return { hover, t: u[hover] };
});
const t = info.t;
const okUniforms = t && t.hover === 1 && t.backHover === 1
  && Math.abs(t.mouseUV[0] - (1 - t.backMouseUV[0])) < 0.01
  && t.frontFlip === 1 && t.backFlip === -1;
console.log(okUniforms ? '✓ 卡背 uniform 同步（光源+位移+UV镜像+uFlip）' : '✗ 卡背 uniform 异常: ' + JSON.stringify(info));

// 2) 过曝检测（悬停卡片正面）
await page.mouse.click(canvasBox.x + canvasBox.width / 2, hoverY);
await page.waitForTimeout(1000);
await page.mouse.move(canvasBox.x + canvasBox.width / 2, hoverY + 80);
await page.waitForTimeout(600);
await page.screenshot({ path: '.claude/tmp_hover.png' });
const img = await sharp('.claude/tmp_hover.png').raw().toBuffer({ resolveWithObject: true });
const { data } = img;
let cardN = 0, cardBlow = 0;
for (let y = hoverY - 100; y < hoverY + 100; y += 2) for (let x = 640 - 110; x < 640 + 110; x += 2){
  const i = (y * 1280 + x) * 3;
  cardN++;
  if (Math.max(data[i], data[i+1], data[i+2]) > 235) cardBlow++;
}
const blowPct = cardBlow / cardN * 100;
console.log(blowPct < 1 ? `✓ 卡片区域过亮占比 ${blowPct.toFixed(2)}%（克制）` : `✗ 过亮占比 ${blowPct.toFixed(2)}%`);

// 3) 降级路径
const page2 = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page2.goto('http://localhost:3000/tarot.html?fallback', { waitUntil: 'networkidle' });
await page2.waitForTimeout(1200);
const fb = await page2.evaluate(() => ({ fallback: !!window.__tarotFallback, count: window.__TAROT__?.count() }));
console.log(fb.fallback === true && fb.count === 4 ? '✓ 降级路径正常' : '✗ 降级异常: ' + JSON.stringify(fb));

const ok = okUniforms && blowPct < 1 && fb.fallback === true && fb.count === 4 && !ERRORS.length;
console.log(ERRORS.length ? '✗ 控制台错误:\n' + ERRORS.slice(0,5).join('\n') : '✓ 无控制台错误');
console.log(ok ? '\n✅ 全部通过' : '\n❌ 存在失败项');
await browser.close();
process.exit(ok ? 0 : 1);
