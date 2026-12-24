// test/e2e/release-notes.spec.js — 上版公告：寫草稿、發布、小圓點、已讀、不打斷表單
//
//   node test/e2e/release-notes.spec.js
//
// 用真的瀏覽器開 feedback-kit/demo/releases.html（資料存在瀏覽器裡，行為跟 Firebase 接法一樣）。
import { chromium } from 'playwright';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 8153;
const SHOTS = process.env.SHOTS;   // 給了資料夾就順便截圖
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
const URL_ = `http://localhost:${PORT}/feedback-kit/demo/releases.html`;

await new Promise(r => server.listen(PORT, r));
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const page = await browser.newPage({ viewport: { width: 1100, height: 760 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errors.push(m.text()); });
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`) }); };
const hasDot = () => page.evaluate(() => {
  const s = getComputedStyle(document.querySelector('#menu-updates'), '::after');
  return s.content !== 'none' && s.width === '8px';
});
const published = () => page.locator('.list .pill.st-done');
const compose = async (title, text) => {
  await page.click('#rel-new');
  await page.fill('#rel-title', title);
  await page.fill('#rel-text', text);
};
const publish = async () => { await page.click('#rel-publish'); await page.click('#rel-yes'); await page.waitForSelector('#rel-unpublish'); };

await page.goto(URL_);
await test('還沒有公告：沒有小圓點，點開說還沒有', async () => {
  await page.waitForTimeout(100);
  assert(!(await hasDot()), '不該有小圓點');
  await page.click('#menu-updates');
  await page.waitForSelector('.fbr-panel[open] .fbr-msg:has-text("還沒有更新公告")');
  await page.click('.fbr-x');
});
await test('缺標題不能發布；草稿存得住，使用者看不到', async () => {
  await page.goto(`${URL_}#write`);
  await compose('', '新增：可以選日期');
  await page.click('#rel-publish');
  assert((await page.textContent('.rel-msg')).includes('先寫標題'));
  await page.fill('#rel-title', '清單更好找了');
  await page.click('#rel-save');
  await page.waitForSelector('.rel-msg:has-text("草稿存好了")');
  await page.click('#nav-product');
  await page.waitForTimeout(100);
  assert(!(await hasDot()), '草稿不該讓使用者看到小圓點');
});
await test('發布要按兩下，第一下只問上線了沒', async () => {
  await page.click('#nav-write');
  await page.fill('#rel-text', '新增：清單可以選日期\n改進：匯出變快了，不用等\n修好：沒填電話也能存檔\n<img src=x onerror=window.__xss=1>');
  await shot('write');
  await page.click('#rel-publish');
  assert((await page.textContent('.rel-ask')).includes('部署上線'));
  assert(await published().count() === 0, '還沒確認不能發布');
  await page.click('#rel-yes');
  await page.waitForSelector('#rel-unpublish');
  assert(await published().count() === 1);
  assert(await page.locator('.list .pill.st-doing').count() === 0, '草稿要拿掉');
});
await test('使用者：亮小圓點、不自己跳出來、表單打到一半的字還在', async () => {
  await page.click('#nav-product');
  await page.waitForSelector('html[data-fbk-release-unread]');
  assert(await hasDot());
  await page.fill('#memo', '打到一半');
  assert(!(await page.locator('.fbr-panel[open]').count()), '不能自己打開');
  await shot('dot');
  await page.click('#menu-updates');
  await page.waitForSelector('.fbr-panel[open] .fbr-rel');
  assert(await page.locator('.fbr-new').count() === 1, '沒看過的標「新」');
  assert(!(await page.evaluate(() => window.__xss)), 'HTML 要當純文字');
  await page.waitForTimeout(150);
  await shot('panel');
  assert(!(await hasDot()), '看過就要熄掉');
  await page.keyboard.press('Escape');
  assert(!(await page.locator('.fbr-panel[open]').count()), 'Esc 關得掉');
  assert(await page.inputValue('#memo') === '打到一半');
});
await test('重新整理後不再亮；選單被框架重畫也照樣能用', async () => {
  await page.reload();
  await page.waitForTimeout(150);
  assert(!(await hasDot()));
  await page.evaluate(() => { const b = document.querySelector('#menu-updates'); b.replaceWith(b.cloneNode(true)); });
  await page.click('#menu-updates');
  await page.waitForSelector('.fbr-panel[open] .fbr-rel');
  assert(await page.locator('.fbr-new').count() === 0);
  await page.mouse.click(100, 400);
  assert(!(await page.locator('.fbr-panel[open]').count()), '點外面關得掉');
});
await test('改已發布的字不會再亮；沒存的修改換一則會先問', async () => {
  await page.click('#nav-write');
  await page.click('.list .row');
  await page.fill('#rel-title', '改過的標題');
  await page.click('#rel-new');
  assert((await page.textContent('.rel-ask')).includes('還沒存'));
  await page.click('.rel-ask button:has-text("先不要")');
  assert(await page.inputValue('#rel-title') === '改過的標題');
  await page.click('#rel-save');
  await page.waitForSelector('.rel-msg:has-text("改好了")');
  await page.click('#nav-product');
  await page.waitForTimeout(150);
  assert(!(await hasDot()), '改字不該再打擾一次');
});
await test('再發一則：又亮，只有新的那則標「新」；收回就不見', async () => {
  await page.click('#nav-write');
  await compose('第二則', '修好：小問題');
  await publish();
  await page.click('#nav-product');
  await page.waitForSelector('html[data-fbk-release-unread]');
  await page.click('#menu-updates');
  assert(await page.locator('.fbr-panel .fbr-rel').count() === 2);
  assert(await page.locator('.fbr-new').count() === 1);
  assert((await page.locator('.fbr-panel .fbr-rel').first().textContent()).includes('第二則'), '新的在前');
  await page.click('.fbr-x');
  await page.click('#nav-write');
  await page.click('#rel-unpublish');
  await page.click('#rel-yes');
  await page.waitForSelector('#rel-publish');
  assert(await published().count() === 1);
  await page.click('#rel-delete');
  await page.click('#rel-yes');
  await page.waitForFunction(() => document.querySelectorAll('.list .row').length === 1);
});
await test('手機寬度：從下面出來，不會左右捲', async () => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(URL_);
  await page.reload();
  await page.click('#menu-updates');
  await page.waitForSelector('.fbr-panel[open] .fbr-rel');
  const r = await page.locator('.fbr-panel').boundingBox();
  assert(Math.round(r.width) === 390 && Math.round(r.y + r.height) === 800, JSON.stringify(r));
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '不能左右捲');
  await page.waitForTimeout(100);
  await shot('panel-mobile');
  await page.click('.fbr-x');
  await page.click('#nav-write');
  await page.click('.list .row');
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '編輯頁不能左右捲');
  await shot('write-mobile');
});
await test('讀不到時不亮、不弄壞網頁，點開可以再試', async () => {
  await page.goto(URL_);
  const text = await page.evaluate(async () => {
    const { initReleaseNotes } = await import('/feedback-kit/src/release-notes.js');
    let down = true;
    const boom = async () => { if (down) throw Object.assign(new Error('x'), { code: 'unavailable' }); return []; };
    const n = initReleaseNotes({ projectId: 'b', store: { publishedReleases: boom, lastSeen: async () => 0, markSeen: async () => {} } });
    await new Promise(r => setTimeout(r, 50));
    const unread = n.unread;
    document.querySelector('.fbr-btn').click();
    await new Promise(r => setTimeout(r, 50));
    const panel = document.querySelectorAll('.fbr-panel')[1];
    const failed = panel.textContent;
    down = false;
    panel.querySelector('.fbr-retry').click();
    await new Promise(r => setTimeout(r, 50));
    const after = panel.textContent;
    n.destroy();
    return { unread, failed, after, left: document.querySelectorAll('.fbr-btn').length };
  });
  assert(text.unread === false && text.failed.includes('讀不到') && text.after.includes('還沒有更新公告') && text.left === 0, JSON.stringify(text));
});
await test('檢視頁：回饋和公告切來切去，寫到一半的字還在；不支援的資料庫不顯示公告', async () => {
  await page.setViewportSize({ width: 1100, height: 760 });
  await page.goto(`http://localhost:${PORT}/feedback-kit/dashboard/index.html`);
  await page.waitForSelector('#s-save');
  const start = (withReleases) => page.evaluate(async (withReleases) => {
    const { boot } = await import('/feedback-kit/dashboard/app.js');
    const { localAdapter } = await import('/feedback-kit/src/adapters/local.js');
    const a = localAdapter({ projectId: 'dash' });
    if (!withReleases) delete a.listReleases;
    boot(document.getElementById('app'), { adapterFactory: () => a, search: '',
      storage: { getItem: () => '{"type":"firebase","projectId":"dash"}', setItem() {} } });
  }, withReleases);
  await start(true);
  await page.click('[data-view=releases]');
  assert(!(await page.locator('h1:has-text("回饋")').isVisible()), '一次只看一種');
  await compose('寫到一半', '新增：A');
  await page.click('[data-view=feedback]');
  await page.click('[data-view=releases]');
  assert(await page.inputValue('#rel-title') === '寫到一半');
  await publish();
  await shot('dashboard');
  await start(false);
  await page.waitForSelector('h1:has-text("回饋")');
  assert(await page.locator('[data-view]').count() === 0);
});
await test('整段流程沒有 JS 錯誤', async () => assert(!errors.length, errors.join(' | ')));

await browser.close();
server.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
