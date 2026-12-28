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
  for (const sel of ['#rel-title', '#rel-publish', '.rel-samples', '.rel-look .fbr-title']) {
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
await test('再發一則：又亮；兩則都只列標題，點了才看內容；收回就不見', async () => {
  await writer();
  await page.click('#rel-new');
  await fillIn('第二則', '小問題');
  await publish();
  await user();
  await page.waitForSelector('html[data-fbk-release-unread]');
  await page.click('#menu-updates');
  await page.waitForSelector('.fbr-panel .fbr-rel');
  const rows = page.locator('.fbr-panel .fbr-rel');
  assert(JSON.stringify(await rows.locator('.fbr-title').allTextContents()) === '["第二則","改過的標題"]');
  assert(await page.locator('.fbr-panel li:visible').count() === 0, '最新一則也先收著');
  assert(await page.locator('.fbr-new').count() === 1 && await rows.first().locator('.fbr-new').count() === 1, '只有沒看過的標「新」');
  await rows.first().locator('summary').click();
  assert((await page.locator('.fbr-panel li:visible').allTextContents()).join().includes('小問題'), '點了就打開');
  await rows.nth(1).locator('summary').click();
  assert(!(await rows.first().locator('li').first().isVisible()) && await rows.nth(1).locator('li').first().isVisible(), '一次只開一則');
  assert(await rows.nth(1).locator('ul').evaluate(n => getComputedStyle(n).listStyleType) === 'none', '不要多出黑點');
  await rows.nth(1).locator('summary').click();
  assert(await page.locator('.fbr-panel li:visible').count() === 0, '再點一次收起');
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

// ─── 很多則、重讀、讀不到：用假的接法控制資料 ───
/** 開一份只有面板的頁面。window.src 可以從測試裡改：rows、down（讀不到）、slow（毫秒） */
async function mount(count, seen = Infinity) {
  await page.goto(URL_);
  await page.evaluate(async ([count, seen]) => {
    const { initReleaseNotes } = await import('/feedback-kit/src/release-notes.js');
    const row = (n) => ({ id: `r${n}`, title: `第 ${n} 則`, version: 'v9', items: [{ kind: 'new', text: `內容 ${n}` }], publishedAt: n * 864e5 });
    window.row = row;
    window.src = { rows: Array.from({ length: count }, (_, i) => row(count - i)), down: false, slow: 0, marked: [], calls: 0 };
    window.kit?.destroy();
    window.kit = initReleaseNotes({ projectId: 'b', store: {
      publishedReleases: async (n) => {
        src.calls++;
        await new Promise(r => setTimeout(r, src.slow));
        if (src.down) throw Object.assign(new Error('x'), { code: 'unavailable' });
        return src.rows.slice(0, n);
      },
      lastSeen: async () => (seen === null ? 9e15 : seen), markSeen: async (at) => { src.marked.push(at); },
    } });
    await new Promise(r => setTimeout(r, 30));
  }, [count, seen === Infinity ? null : seen]);
}
const panel = () => page.locator('.fbr-panel[open]');
const titles = () => panel().locator('.fbr-title').allTextContents();
const openKit = async () => { await page.click('.fbr-btn'); await page.waitForFunction(() => !document.querySelector('.fbr-panel[open]')?.textContent.includes('載入中')); };
const more = () => panel().locator('.fbr-foot button');
const waitTitles = (n) => page.waitForFunction((n) => document.querySelectorAll('.fbr-panel[open] .fbr-title').length === n, n);

await test('剛好 10 則：全部列出，沒有「看更早的公告」', async () => {
  await mount(10);
  await openKit();
  assert((await titles()).length === 10);
  assert(await panel().locator('.fbr-foot').count() === 0);
  assert(!(await panel().textContent()).includes('v9'), '只顯示發布日期，不顯示版本');
});
await test('25 則：一次多 10 則，直到最早一則；畫面停在原位，打開的那則還開著', async () => {
  await mount(25);
  await openKit();
  assert((await titles()).length === 10 && await more().textContent() === '看更早的公告');
  await panel().locator('summary').nth(8).click();
  await page.evaluate(() => { src.slow = 150; });
  await more().scrollIntoViewIfNeeded();
  const top = await panel().evaluate(n => n.scrollTop);
  await more().click();
  assert(await more().isDisabled() && await more().textContent() === '載入中…', '載入中不能重複按');
  assert((await titles()).length === 10, '上面的照樣看得到');
  await waitTitles(20);
  assert(Math.abs(await panel().evaluate(n => n.scrollTop) - top) <= 1, '畫面不能跳');
  assert(await panel().locator('details[open]').count() === 1 && await panel().locator('details').nth(8).evaluate(n => n.open));
  await more().click();
  await waitTitles(25);
  const all = await titles();
  assert(new Set(all).size === 25 && all[0] === '第 25 則' && all[24] === '第 1 則', '不重複、不漏列');
  assert(await more().count() === 0 && (await panel().locator('.fbr-foot').textContent()) === '已經是最早的公告');
  await panel().locator('.fbr-x').click();
  await openKit();
  assert((await titles()).length === 10 && await panel().locator('details[open]').count() === 0, '重新打開從頭開始');
});
await test('更早的讀不到：說明原因，列出來的還在；再試一次就接上', async () => {
  await mount(11);
  await openKit();
  await page.evaluate(() => { src.down = true; });
  await more().click();
  await page.waitForSelector('.fbr-panel[open] .fbr-foot:has-text("現在讀不到更早的公告。")');
  assert((await titles()).length === 10);
  await page.evaluate(() => { src.down = false; });
  assert(await more().textContent() === '再試一次');
  await more().click();
  await waitTitles(11);
  assert((await panel().textContent()).includes('已經是最早的公告'));
});
await test('每次打開都重讀：開著頁面時才發布的也看得到，並標「新」', async () => {
  await mount(1, 864e5);
  await page.evaluate(() => { src.rows.unshift(row(2)); });
  await openKit();
  assert(JSON.stringify(await titles()) === '["第 2 則","第 1 則"]');
  assert(await panel().locator('.fbr-new').count() === 1);
  assert(JSON.stringify(await page.evaluate(() => src.marked)) === `[${2 * 864e5}]`);
});
await test('查看更早的之後，「新」還留著', async () => {
  await mount(12, 11 * 864e5);
  await openKit();
  await more().click();
  await waitTitles(12);
  assert(await panel().locator('.fbr-new').count() === 1);
});
await test('關掉上面那則長的，點的標題不會跑出畫面', async () => {
  await mount(10);
  await page.evaluate(() => { src.rows[0].items = Array.from({ length: 20 }, (_, i) => ({ kind: 'new', text: `很長 ${i}` })); });
  await openKit();
  await panel().locator('summary').nth(0).click();
  const target = panel().locator('summary').nth(1);
  await target.scrollIntoViewIfNeeded();
  const y = (await target.boundingBox()).y;
  await target.click();
  const after = (await target.boundingBox()).y;
  const head = await panel().locator('.fbr-head').boundingBox();
  assert(after >= head.y + head.height - 1 && after <= y + 1, `${y} → ${after}`);
});
await test('往下捲時，標題列蓋得住下面的箭頭', async () => {
  await mount(10);
  await openKit();
  assert(await panel().locator('.fbr-head').evaluate(n => getComputedStyle(n).zIndex) === '1');
});
await test('讀不到時不亮、不弄壞網頁，點開說明原因，可以再試', async () => {
  await mount(0);
  await page.evaluate(() => { src.down = true; });
  await openKit();
  await page.waitForSelector('.fbr-panel[open]:has-text("現在讀不到更新內容。")');
  assert(!(await page.evaluate(() => kit.unread)));
  await page.evaluate(() => { src.down = false; });
  await page.click('.fbr-panel[open] .fbr-retry');
  await page.waitForSelector('.fbr-panel[open]:has-text("還沒有更新公告")');
  await page.evaluate(() => kit.destroy());
  assert(await page.locator('.fbr-btn').count() === 0);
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
