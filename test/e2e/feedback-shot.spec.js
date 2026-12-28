// test/e2e/feedback-shot.spec.js — 點下去之後，填寫面板不必等截圖
//
//   node test/e2e/feedback-shot.spec.js
//
// 守的是：面板先畫出來才開始擷取；擷取途中打得了字；分段擷取的截圖和一次做完的一樣、病人資料仍是灰塊；
// 關掉面板就停止擷取；太快按送出會等截圖。用真的瀏覽器和真的 modern-screenshot（從 node_modules 載，不連外）。
import { chromium } from 'playwright';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ROWS = 150;
const PAGE = `<!doctype html><meta charset="utf-8"><style>body{margin:0;font:14px sans-serif}td{padding:6px;border:1px solid #ddd}</style>
<table><tbody>${Array.from({ length: ROWS }, (_, i) => `<tr><td><div><span>第 ${i} 列</span></div></td><td><button><span>打開</span></button></td><td class="name" data-fb-mask>病人${i}</td></tr>`).join('')}</tbody></table>
<script type="module">
import { initFeedbackKit } from '/feedback-kit/src/feedback-kit.js';
import * as lib from '/node_modules/modern-screenshot/dist/index.mjs';
window.log = { calls: [], clones: 0 };
window.whole = false;   // true：拿掉分段，當作比對用的原本做法
const domToCanvas = async (node, o) => {
  log.calls.push(performance.now());
  return lib.domToCanvas(node, { ...o, onCloneEachNode: window.whole ? null : (n) => { log.clones++; return o.onCloneEachNode(n); } });
};
window.kit = initFeedbackKit({ projectId: 't', store: { type: 'local' }, launcher: 'none', screenshotLib: { domToCanvas } });
</script>`;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript' };
const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end(PAGE); }
  const p = path.join(ROOT, decodeURIComponent(url));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
let pass = 0, fail = 0;
async function test(name, fn) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(15000);
  try {
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForFunction(() => window.kit);
    await fn(page); console.log('  ✓', name); pass++;
  } catch (e) { console.error('  ✗', name, '\n     ', e.message); fail++; }
  await page.close();
}
const assert = (cond, msg) => { if (!cond) throw new Error(msg || 'assertion failed'); };

const shotSrc = (page) => page.waitForFunction(() => {
  const img = document.querySelector('.fbk-shot img');
  return !img.hidden && img.src.startsWith('data:image/jpeg') && img.src;
}).then((h) => h.jsonValue());
const slowDown = async (page, rate) => (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate });
const pick = async (page) => { await page.evaluate(() => kit.open()); await page.mouse.click(30, 300); };
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('fbk-demo:t') || '[]'));

await new Promise(r => server.listen(0, r));
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});

await test('面板先畫出來，才開始擷取', async (page) => {
  await page.evaluate(() => {
    new MutationObserver((_, ob) => {
      if (!document.querySelector('.fbk-sheet.show')) return;
      ob.disconnect();
      requestAnimationFrame(() => { log.paint = performance.now(); });   // 面板所在的那一格
    }).observe(document.querySelector('.fbk-sheet'), { attributes: true });
  });
  await pick(page);
  await shotSrc(page);
  const { paint, calls } = await page.evaluate(() => log);
  assert(calls.length === 1 && paint < calls[0], `面板 ${paint}，開始擷取 ${calls}`);
});

await test('擷取途中打得了字', async (page) => {
  await slowDown(page, 4);
  await page.evaluate(() => {
    let last = performance.now(); log.start = last; log.longest = 0;
    setInterval(() => { const now = performance.now(); log.longest = Math.max(log.longest, now - last); last = now; }, 5);
  });
  await pick(page);
  await page.waitForFunction(() => log.clones > 0 && document.activeElement.id === 'fbk-body');
  await page.keyboard.type('abc');
  assert(!await page.isVisible('.fbk-shot img'), '還沒擷取好，不能露出破圖圖示');
  const s = await page.evaluate(() => ({ text: document.getElementById('fbk-body').value, waiting: !document.querySelector('.fbk-shot .wait').hidden }));
  assert(s.text === 'abc' && s.waiting, JSON.stringify(s));
  await shotSrc(page);
  const { longest, total } = await page.evaluate(() => ({ longest: log.longest, total: performance.now() - log.start }));
  assert(longest < total / 3, `最長卡住 ${longest}ms，全程 ${total}ms`);
});

for (const y of [0, 2500]) {
  await test(`捲到 ${y}：和一次做完的截圖一樣、途中捲動不影響、病人資料是灰塊`, async (page) => {
    const run = async (whole) => {
      await page.evaluate(([w, top]) => { window.whole = w; scrollTo(0, top); }, [whole, y]);
      await page.evaluate(() => { document.querySelector('.fbk-shot img').src = ''; log.clones = 0; kit.openWithoutTarget(); });
      if (!whole) {
        await page.waitForFunction(() => log.clones > 0);
        await page.evaluate(() => scrollBy(0, 400));
      }
      const src = await shotSrc(page);
      await page.keyboard.press('Escape');
      return src;
    };
    const before = await run(true);
    const after = await run(false);
    assert(await page.evaluate(() => log.clones) > ROWS, '這次應該走分段');
    assert(before === after, '截圖不一樣');
    const colors = await page.evaluate(async ([src, top]) => {
      scrollTo(0, top);
      const img = new Image(); img.src = src; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const cells = [...document.querySelectorAll('.name')].map(n => n.getBoundingClientRect()).filter(r => r.top > 0 && r.bottom < innerHeight);
      return cells.map(r => { const d = g.getImageData(r.left + 5, r.top + 5, r.width - 10, r.height - 10).data;
        let min = 255, max = 0; for (let i = 0; i < d.length; i += 4) { min = Math.min(min, d[i]); max = Math.max(max, d[i]); } return [min, max]; });
    }, [after, y]);
    assert(colors.length > 5 && colors.every(([a, b]) => a > 205 && b < 230), `遮蔽區不是整塊灰：${JSON.stringify(colors)}`);
  });
}

await test('關掉面板就停止擷取，也不留下隱藏框架', async (page) => {
  await slowDown(page, 4);
  await pick(page);
  await page.waitForFunction(() => log.clones > 0);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('iframe'));
  const n = await page.evaluate(() => log.clones);
  await page.waitForTimeout(300);
  assert(n < ROWS * 8 && await page.evaluate(() => log.clones) === n, '關掉之後還在複製');
  await slowDown(page, 1);
  await pick(page);
  await shotSrc(page);   // 再開一則要照常拍得到
});

await test('太快按送出：按鈕說明正在附上畫面，截圖有送出去', async (page) => {
  await slowDown(page, 4);
  await pick(page);
  await page.fill('#fbk-body', '測試');
  await page.click('.fbk-btn.primary');
  assert(await page.textContent('.fbk-btn.primary') === '正在附上畫面…');
  await slowDown(page, 1);
  await page.waitForSelector('.fbk-toast');
  const rows = await saved(page);
  assert(rows.length === 1 && rows[0].hasShot, JSON.stringify(rows.map(r => r.hasShot)));
  assert(await page.textContent('.fbk-btn.primary') === '送出');
});

await test('等截圖時按取消：不送出，下一則照常', async (page) => {
  await slowDown(page, 4);
  await pick(page);
  await page.fill('#fbk-body', '不要送');
  await page.click('.fbk-btn.primary');
  await page.keyboard.press('Escape');
  await slowDown(page, 1);
  await pick(page);
  await page.fill('#fbk-body', '要送');
  await page.click('.fbk-btn.primary');
  await page.waitForSelector('.fbk-toast');
  const rows = await saved(page);
  assert(rows.length === 1 && rows[0].body === '要送', JSON.stringify(rows.map(r => r.body)));
});

await browser.close();
server.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
