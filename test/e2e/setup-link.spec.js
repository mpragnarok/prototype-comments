// test/e2e/setup-link.spec.js — 帶到手機：QR code 截圖解碼、手機帶入設定、換設定前先問
//
//   node test/e2e/setup-link.spec.js
//
// 開真的檢視頁（feedback-kit/dashboard/）。Firebase SDK 換成假的，不連外。
import { chromium } from 'playwright';
import jsqrModule from 'jsqr';
import { PNG } from 'pngjs';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const jsQR = jsqrModule.default || jsqrModule;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 8157;
const MIME = { '.html': 'text/html', '.js': 'text/javascript' };
const requested = [];
const server = http.createServer((req, res) => {
  requested.push(req.url);
  let p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (p.endsWith(path.sep)) p += 'index.html';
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

// 假的 Firebase SDK：window.fbUser 是登入的人
const SDK = {
  'firebase-app.js': 'const apps = []; export const getApps = () => apps; export const initializeApp = (config, name) => { const a = { config, name }; apps.push(a); window.fbConfig = config; return a; };',
  'firebase-auth.js': 'export const getAuth = () => ({}); export const onAuthStateChanged = (a, cb) => cb(window.fbUser || null);',
  'firebase-firestore.js': `export const getFirestore = () => ({}); export const doc = () => ({}); export const collection = () => ({}); export const query = () => ({}); export const orderBy = () => ({}); export const limit = () => ({});
    export const getDoc = async () => ({ exists: () => true, data: () => ({ admins: ['me@example.com'] }) }); export const getDocs = async () => ({ docs: [] });`,
};
const PAGE = `http://localhost:${PORT}/feedback-kit/dashboard/`;
const KEY = 'fbk-dashboard:settings';
const settings = { type: 'firebase', projectId: 'my-clinic', config: {
  apiKey: 'AIzaSyEXAMPLE-EXAMPLE-EXAMPLE-EXAMPLE-00', authDomain: 'my-clinic-demo-12345.firebaseapp.com', projectId: 'my-clinic-demo-12345',
  storageBucket: 'my-clinic-demo-12345.appspot.com', messagingSenderId: '123456789012', appId: '1:123456789012:web:0123456789abcdef012345' } };
const other = { type: 'http', projectId: 'other-app', url: 'https://api.example.com/fb' };
const linkOf = (v) => `${PAGE}#setup=${Buffer.from(JSON.stringify(v)).toString('base64url')}`;

await new Promise(r => server.listen(PORT, r));
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const errors = [];
const external = [];
/** 一台新的裝置：saved 是它已經存的設定，user 是已經登入的人 */
async function device({ phone = true, saved, user } = {}) {
  const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 664 } : { width: 1100, height: 760 }, permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.route(u => u.hostname !== 'localhost', (route) => {
    const file = SDK[route.request().url().split('/').pop()];
    if (file) return route.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: file });
    external.push(route.request().url());
    return route.abort();
  });
  await ctx.addInitScript(([k, s, u]) => { if (s && !localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(s)); window.fbUser = u; }, [KEY, saved, user]);
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(e.message));
  return page;
}
const stored = (page) => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);

let link;
await test('電腦：按「帶到手機」，QR code 截圖解得開，和複製的連結一樣', async () => {
  const page = await device({ phone: false, saved: settings, user: { email: 'me@example.com', uid: 'u' } });
  await page.goto(PAGE);
  await page.click('.top [data-phone]');
  await page.waitForSelector('dialog[open] .qr svg');
  const png = PNG.sync.read(await page.locator('.qr svg').screenshot());
  link = jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data;
  assert(link?.startsWith(`${PAGE}#setup=`), `解出來的是 ${link}`);
  await page.click('#phone-copy');
  await page.waitForSelector('dialog .ok:has-text("複製好了")');
  assert(await page.evaluate(() => navigator.clipboard.readText()) === link, '複製的要一樣');
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/1-desktop.png` });
  await page.click('dialog button:has-text("關閉")');
  await page.waitForSelector('dialog', { state: 'detached' });   // close 事件晚一拍才來
});
await test('手機第一次打開：直接到登入，寫出連到哪裡，網址列不留設定', async () => {
  const page = await device();
  await page.goto(link);
  await page.waitForSelector('#signin:has-text("Google")');
  assert((await page.textContent('.gate')).includes('連到：my-clinic-demo-12345'));
  assert(page.url() === PAGE, page.url());
  assert((await page.evaluate(() => window.fbConfig)).apiKey === settings.config.apiKey);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/2-phone.png` });
  await page.reload();
  await page.waitForSelector('#signin');
  assert((await stored(page)).projectId === 'my-clinic', '重開還記得');
});
await test('手機已有另一組：先問；維持原本的就不變，換了才存', async () => {
  const page = await device({ saved: other });
  await page.goto(link);
  await page.waitForSelector('h1:has-text("要換成這組設定嗎")');
  assert((await stored(page)).projectId === 'other-app', '還沒按之前不能動');
  const text = await page.textContent('.gate');
  assert(text.includes('api.example.com') && text.includes('my-clinic-demo-12345'), text);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/3-replace.png` });
  await page.click('#link-keep');
  await page.waitForSelector('#signin-token');
  assert((await stored(page)).projectId === 'other-app');
  // 頁面已經開著，同一個分頁再打開連結
  await page.goto(link);
  await page.click('#link-use');
  await page.waitForSelector('#signin:has-text("Google")');
  assert((await stored(page)).projectId === 'my-clinic');
});
await test('同一組設定再掃一次：不多問，原本存的不變', async () => {
  const page = await device({ saved: settings });
  await page.goto(link);
  await page.waitForSelector('#signin');
  assert((await stored(page)).config.storageBucket, '不能被連結裡精簡過的版本蓋掉');
});
await test('自己的 API：第一次也先問，不要用就回設定畫面', async () => {
  const page = await device();
  await page.goto(linkOf(other));
  await page.waitForSelector('h1:has-text("要用這組設定嗎")');
  assert((await page.textContent('.gate')).includes('api.example.com'));
  await page.click('#link-keep');
  await page.waitForSelector('#s-save');
  assert(await stored(page) === null);
});
await test('壞掉或不完整的連結：說原因，已存的設定不變', async () => {
  for (const [bad, why] of [[`${link.slice(0, -40)}`, '不完整'], [linkOf({ ...settings, projectId: 'a b' }), '產品代號'], [linkOf({ type: 'x', projectId: 'a' }), '']]) {
    const page = await device({ saved: other });
    await page.goto(bad);
    await page.waitForSelector('#s-save');
    const err = await page.textContent('.err');
    assert(err?.includes(why), err);
    assert((await stored(page)).projectId === 'other-app');
  }
});
await test('密鑰不產生連結；手機寬度的視窗不會超出畫面', async () => {
  const page = await device({ saved: { type: 'http', projectId: 'a', url: 'https://api.example.com/fb?key=abc' } });
  await page.goto(PAGE);
  await page.click('[data-phone]');
  await page.waitForSelector('dialog .err:has-text("不能放進連結")');
  assert(await page.locator('dialog .qr').count() === 0);
  const small = await device({ saved: settings });
  await small.setViewportSize({ width: 320, height: 568 });
  await small.goto(PAGE);
  await small.click('[data-phone]');
  await small.waitForSelector('dialog svg');
  const r = await small.locator('dialog').boundingBox();
  assert(r.x >= 0 && r.x + r.width <= 320 && r.y >= 0 && r.y + r.height <= 568, JSON.stringify(r));
});
await test('設定沒有送到伺服器或外部服務，沒有 JS 錯誤', async () => {
  assert(!requested.some(u => u.includes('setup=')), requested.join(' '));
  assert(!external.length, external.join(' '));
  assert(!errors.length, errors.join(' | '));
});

await browser.close();
server.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
