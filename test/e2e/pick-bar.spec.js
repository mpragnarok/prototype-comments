// test/e2e/pick-bar.spec.js — 點選模式上方提示列（.fbk-bar）的排版，和填寫面板不被按鈕蓋住
//
//   node test/e2e/pick-bar.spec.js
//   SHOTS=/tmp/shots node test/e2e/pick-bar.spec.js   # 順便截圖
//
// 守的是：手機上提示文字不能被擠成一行一個字；按鈕放不下時兩顆一起換到下一行；電腦版維持置中的單行膠囊。
// 用真的瀏覽器開 feedback-kit/demo/index.html（jsdom 不會排版，量不到）。
import { chromium } from 'playwright';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
let pass = 0, fail = 0;
async function test(name, fn) {
  try { await fn(); console.log('  ✓', name); pass++; }
  catch (e) { console.error('  ✗', name, '\n     ', e.message); fail++; }
}
const assert = (cond, msg) => { if (!cond) throw new Error(msg || 'assertion failed'); };

await new Promise(r => server.listen(0, r));
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});

async function measure(width, height) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
  await page.goto(`http://127.0.0.1:${server.address().port}/feedback-kit/demo/index.html`);
  await page.click('.fbk-fab');
  await page.waitForSelector('.fbk-bar', { state: 'visible' });
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `pick-bar-${width}.png`) });
  const m = await page.evaluate(() => {
    const box = (n) => { const r = n.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom }; };
    const bar = document.querySelector('.fbk-bar');
    const text = bar.querySelector('span');
    const range = document.createRange();
    range.selectNodeContents(text);
    return {
      bar: box(bar), text: box(text), buttons: [...bar.querySelectorAll('button')].map(box),
      lines: new Set([...range.getClientRects()].map(r => Math.round(r.y))).size,
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  });
  await page.close();
  return m;
}

for (const [width, height] of [[320, 568], [360, 740], [390, 844], [430, 932], [600, 800], [719, 800]]) {
  await test(`${width}px：文字一行、按鈕在框內且同一行、框不超出畫面`, async () => {
    const m = await measure(width, height);
    const s = JSON.stringify(m);
    assert(m.lines === 1, `文字變成 ${m.lines} 行：${s}`);
    const [a, b] = m.buttons;
    assert(Math.abs(a.y - b.y) < 1, `兩顆按鈕要一起換行：${s}`);
    assert(a.x >= m.bar.x && b.right <= m.bar.right && b.bottom <= m.bar.bottom, `按鈕超出框：${s}`);
    assert(a.y >= m.text.bottom || a.x >= m.text.right, `按鈕疊到文字：${s}`);
    assert(m.bar.x >= 11.5 && m.bar.right <= width - 11.5, `左右要留 12px：${s}`);
    assert(Math.abs(m.bar.x + m.bar.w / 2 - width / 2) < 1, `要置中：${s}`);
    assert(m.overflow <= 0, '頁面不能多出橫向捲軸');
    if (width <= 390) assert(m.bar.w >= (width - 24) * 0.9, `手機上要接近全寬：${s}`);
  });
}
await test('1280px：電腦版維持置中的單行膠囊', async () => {
  const m = await measure(1280, 800);
  const s = JSON.stringify(m);
  assert(m.lines === 1 && m.bar.h < 60 && m.bar.w < 420, s);
  assert(m.bar.y === 12 && Math.abs(m.bar.x + m.bar.w / 2 - 640) < 1, s);
  assert(m.buttons.every(b => b.x >= m.text.right), s);
});

// 填寫面板打開時，回饋按鈕（和網頁自己放的同層標籤）不能蓋住面板裡的任何按鈕
for (const [width, height] of [[320, 568], [390, 844], [1280, 800]]) {
  await test(`${width}px：填寫面板的按鈕沒有被回饋按鈕蓋住`, async () => {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    await page.goto(`http://127.0.0.1:${server.address().port}/feedback-kit/demo/index.html`);
    await page.click('.fbk-fab');
    await page.click('.fbk-bar button');   // 不指定位置
    await page.fill('#fbk-body', '測試');
    await page.locator('.fbk-btn.primary').scrollIntoViewIfNeeded();
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `sheet-${width}.png`) });
    const covered = await page.evaluate(() => [...document.querySelectorAll('.fbk-row button')].filter((b) => {
      const r = b.getBoundingClientRect();
      return [0.1, 0.5, 0.9].some((fx) => [0.1, 0.5, 0.9].some((fy) => {
        const x = r.left + r.width * fx, y = r.top + r.height * fy;
        // 圓角外側的角落會點到卡片本身，不算被蓋住
        return !document.elementFromPoint(x, y)?.closest('.fbk-sheet');
      }));
    }).map((b) => b.textContent));
    await page.close();
    assert(!covered.length, `被蓋住：${covered.join('、')}`);
  });
}

await browser.close();
server.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
