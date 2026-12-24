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
const hasDot = () => page.evaluate(() => {
  const s = getComputedStyle(document.querySelector('#menu-updates'), '::after');
  return s.content !== 'none' && s.width === '8px';
});
const published = () => page.locator('.list .pill.st-done');
const item = (n) => page.locator('.rel-items input').nth(n);
const fillIn = async (title, ...items) => {
  await page.fill('#rel-title', title);
  for (let i = 0; i < items.length; i++) {
    if (i >= await page.locator('.rel-items li').count()) await page.click('#rel-add');
    await item(i).fill(items[i]);
  }
};
const publish = async () => { await page.click('#rel-publish'); await page.click('#rel-yes'); await page.waitForSelector('#rel-unpublish'); };
const user = () => page.click('#tab-user');
const writer = () => page.click('#tab-write');

await page.goto(`${URL_}#user`);
await test('還沒有公告：沒有小圓點，點開說還沒有', async () => {
  await page.waitForTimeout(100);
  assert(!(await hasDot()), '不該有小圓點');
  await page.click('#menu-updates');
  await page.waitForSelector('.fbr-panel[open] .fbr-msg:has-text("還沒有更新公告")');
  await page.click('.fbr-x');
});
await test('手機第一眼：直接能寫、發布鍵和成品都在同一個畫面，成品標著範例', async () => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto(URL_);
  await page.reload();
  await page.waitForSelector('#rel-title');
  for (const sel of ['#rel-title', '#rel-publish', '.rel-samples', '.rel-look h3']) {
    const r = await page.locator(sel).boundingBox();
    assert(r && r.y >= 0 && r.y + r.height <= 664, `${sel} 要不用捲就看得到：${JSON.stringify(r)}`);
  }
  assert(await page.locator('.rel-look.ghost').count() === 1);
  assert(await page.locator('.rel-cap .pill').isVisible(), '要標明是範例');
  assert(await page.inputValue('#rel-title') === '', '畫出來的範例不能真的填進去');
  await page.click('#rel-publish');
  assert((await page.textContent('.rel-msg')).includes('標題'), '空白不能發布');
  assert(!(await page.locator('#rel-yes').isVisible()));
});
await test('套用範例：填好看成品，但沒改過不能發布，改一半也不行', async () => {
  await page.click('.rel-samples button:has-text("變好用")');
  assert(await page.inputValue('#rel-title') === '清單更好找了');
  assert((await page.textContent('.rel-look')).includes('搜尋變快'));
  await page.click('#rel-publish');
  assert((await page.textContent('.rel-msg')).includes('範例'));
  assert(!(await page.locator('#rel-yes').isVisible()), '不能走到確認那一步');
  await page.fill('#rel-title', '自己的標題');
  assert(!(await page.locator('.rel-samples').isVisible()), '有自己的字之後，範例不能再蓋掉它');
  await item(0).fill('自己的內容');
  await page.click('#rel-publish');
  assert((await page.textContent('.rel-msg')).includes('範例'), '第二格還是範例');
  assert(await item(1).evaluate(n => n === document.activeElement), '游標要到還沒改的那一格');
  await item(1).fill('');
  assert(!(await page.locator('.rel-cap .pill').isVisible()), '都改完就不再標範例');
  await page.click('.rel-back');
  assert((await page.textContent('.rel-ask')).includes('還沒存'));
  await page.click('#rel-yes');
  await page.setViewportSize({ width: 1100, height: 760 });
  await page.reload();
});
await test('一格一件事：Enter 開下一格，貼好幾行會拆開並選好種類，空格按倒退鍵拿掉', async () => {
  await item(0).fill('A');
  await item(0).press('Enter');
  assert(await page.locator('.rel-items li').count() === 2);
  await item(1).press('Backspace');
  assert(await page.locator('.rel-items li').count() === 1);
  await item(0).fill('');
  await item(0).evaluate((n) => {
    const d = new DataTransfer();
    d.setData('text', '新增：可以選日期\n- 修好：不會卡住');
    n.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true }));
  });
  const rows = await page.locator('.rel-items li').evaluateAll(ls => ls.map(l => [l.querySelector('select').value, l.querySelector('input').value]));
  assert(JSON.stringify(rows) === '[["new","可以選日期"],["fixed","不會卡住"]]', JSON.stringify(rows));
});
await test('草稿存得住，使用者看不到', async () => {
  await page.click('#rel-save');
  await page.waitForSelector('.rel-msg:has-text("草稿存好了")');
  await user();
  await page.waitForTimeout(100);
  assert(!(await hasDot()), '草稿不該讓使用者看到小圓點');
  await writer();
});
await test('發布要按兩下，第一下只問上線了沒', async () => {
  await fillIn('列表可以排序了', '點欄位名稱就能換順序', '<img src=x onerror=window.__xss=1>');
  assert((await page.textContent('.rel-look')).includes('點欄位名稱'), '邊打邊看到成品');
  await page.click('#rel-publish');
  assert((await page.textContent('.rel-ask')).includes('上線了嗎'));
  assert(await published().count() === 0, '還沒確認不能發布');
  await page.click('#rel-yes');
  await page.waitForSelector('#rel-unpublish');
  assert((await page.textContent('.rel-msg')).includes('發布了'));
  assert(await published().count() === 1);
  assert(await page.locator('.list .pill.st-doing').count() === 0, '草稿要拿掉');
});
await test('使用者：亮小圓點、不自己跳出來，點開看到，看過就熄', async () => {
  await user();
  await page.waitForSelector('html[data-fbk-release-unread]');
  assert(await hasDot());
  assert(!(await page.locator('.fbr-panel[open]').count()), '不能自己打開');
  await page.click('#menu-updates');
  await page.waitForSelector('.fbr-panel[open] .fbr-rel');
  assert(await page.locator('.fbr-new').count() === 1, '沒看過的標「新」');
  assert(!(await page.evaluate(() => window.__xss)), 'HTML 要當純文字');
  await page.waitForTimeout(150);
  assert(!(await hasDot()), '看過就要熄掉');
  await page.keyboard.press('Escape');
  assert(!(await page.locator('.fbr-panel[open]').count()), 'Esc 關得掉');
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
  await writer();
  await page.click('.list .row');
  assert(await page.locator('.btn#rel-save').isDisabled(), '沒改過就沒東西好存');
  assert(!(await page.locator('.rel-samples').isVisible()), '已發布的不能一按就變範例');
  await page.fill('#rel-title', '改過的標題');
  await page.click('#rel-new');
  assert((await page.textContent('.rel-ask')).includes('還沒存'));
  await page.click('#rel-no');
  assert(await page.inputValue('#rel-title') === '改過的標題');
  await page.click('#rel-save');
  await page.waitForSelector('.rel-msg:has-text("改好了")');
  await user();
  await page.waitForTimeout(150);
  assert(!(await hasDot()), '改字不該再打擾一次');
});
await test('再發一則：又亮；最新的整則打開，舊的收成一行；收回就不見', async () => {
  await writer();
  await page.click('#rel-new');
  await fillIn('第二則', '小問題');
  await publish();
  await user();
  await page.waitForSelector('html[data-fbk-release-unread]');
  await page.click('#menu-updates');
  assert(await page.locator('.fbr-panel .fbr-rel').count() === 1);
  assert((await page.textContent('.fbr-panel .fbr-rel')).includes('第二則'));
  const old = page.locator('.fbr-panel .fbr-old');
  assert(await old.count() === 1 && !(await old.locator('li').first().isVisible()), '舊的先收起來');
  await old.locator('summary').click();
  assert(await old.locator('li').first().isVisible(), '點了就打開');
  await page.click('.fbr-x');
  await writer();
  await page.click('#rel-unpublish');
  await page.click('#rel-yes');
  await page.waitForSelector('#rel-publish');
  assert(await published().count() === 1);
  await page.click('#rel-delete');
  await page.click('#rel-yes');
  await page.waitForFunction(() => document.querySelectorAll('.list .row').length === 1);
});
await test('手機寬度：面板從下面出來，兩邊都不會左右捲', async () => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto(`${URL_}#user`);
  await page.reload();
  await page.click('#menu-updates');
  await page.waitForSelector('.fbr-panel[open] .fbr-rel');
  const r = await page.locator('.fbr-panel').boundingBox();
  assert(Math.round(r.width) === 390 && Math.round(r.y + r.height) === 664, JSON.stringify(r));
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  assert(await fits(), '不能左右捲');
  await page.click('.fbr-x');
  await writer();
  await page.click('.list .row');
  assert(await fits(), '編輯頁不能左右捲');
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
  await fillIn('寫到一半', 'A');
  await page.click('[data-view=feedback]');
  await page.click('[data-view=releases]');
  assert(await page.inputValue('#rel-title') === '寫到一半');
  await publish();
  await start(false);
  await page.waitForSelector('h1:has-text("回饋")');
  assert(await page.locator('[data-view]').count() === 0);
});
await test('整段流程沒有 JS 錯誤', async () => assert(!errors.length, errors.join(' | ')));

await browser.close();
server.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
