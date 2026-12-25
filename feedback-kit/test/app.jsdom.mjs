// 檢視頁流程（jsdom）：選資料庫 → 登入 → 沒有產品就建立 → 看回饋、加管理員。
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire((process.env.JSDOM_DIR || process.cwd()) + '/');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!DOCTYPE html><div id="app" data-no-boot="1"></div>', { url: 'https://x.example.com/dashboard/?project=my-app' });
for (const k of ['window', 'document', 'location', 'localStorage', 'Event', 'URLSearchParams']) globalThis[k] = dom.window[k];

const { boot, parseFirebaseConfig, readSetup } = await import('../dashboard/app.js');
const tick = () => new Promise(r => setTimeout(r, 15));

// Firebase Console 貼過來的 JS 片段
const pasted = `const firebaseConfig = {\n  apiKey: "AIza-x",\n  authDomain: "a.firebaseapp.com",\n  projectId: "proj-1",\n  appId: "1:2:web:3"\n};`;
assert.deepEqual(parseFirebaseConfig(pasted), { apiKey: 'AIza-x', authDomain: 'a.firebaseapp.com', projectId: 'proj-1', appId: '1:2:web:3' });
assert.equal(parseFirebaseConfig('隨便打的'), null);
assert.match(readSetup({ projectId: 'my app', type: 'firebase', firebaseText: pasted }).error, /產品代號/);
assert.match(readSetup({ projectId: 'a', type: 'supabase', sbUrl: 'http://x', sbKey: 'k' }).error, /https/);
assert.deepEqual(readSetup({ projectId: 'a', type: 'http', apiUrl: 'https://api.x/fb' }).settings, { type: 'http', projectId: 'a', url: 'https://api.x/fb' });

// 假的接法：記錄被呼叫了什麼
const log = [];
let userCb = null;
let project = null;
const fake = {
  type: 'firebase', signInMode: 'google',
  async onUser(cb) { userCb = cb; cb(null); },
  async signIn() { log.push('signIn'); userCb({ email: 'owner@example.com' }); },
  async signOut() { log.push('signOut'); userCb(null); },
  async getProject() { return project; },
  async createProject() { log.push('create'); project = { admins: ['owner@example.com'] }; },
  async setAdmins(list) { log.push(['admins', list]); return list.map(e => e.trim().toLowerCase()); },
  async list() { return [{ id: '1', kind: 'idea', body: '希望可以依年份分類', page: '/patients', createdAt: Date.now(), env: {}, trail: [], network: [], errors: [] }]; },
  async shot() { return null; },
  async update() {},
};
const app = document.getElementById('app');
let factoryArgs = null;
boot(app, { adapterFactory: (s) => { factoryArgs = s; return fake; }, storage: localStorage, search: location.search });

// 1. 第一次打開：設定畫面，產品代號從網址帶入
assert.equal(app.querySelector('#s-project').value, 'my-app');
app.querySelector('#s-fb').value = pasted;
app.querySelector('#s-save').click();
await tick();
assert.equal(factoryArgs.config.projectId, 'proj-1');
assert.equal(JSON.parse(localStorage.getItem('fbk-dashboard:settings')).projectId, 'my-app', '設定要記住');

// 2. 沒登入 → Google 登入鈕
assert.ok(app.querySelector('#signin').textContent.includes('Google'));
app.querySelector('#signin').click();
await tick();

// 3. 產品還不存在 → 建立
assert.ok(app.textContent.includes('還看不到「my-app」'));
app.querySelector('#create-project').click();
await tick(); await tick();
assert.ok(log.includes('create'));
assert.ok(app.querySelector('.row .body').textContent.includes('依年份分類'), '建好就看得到回饋');

// 4. 管理員：加一位
app.querySelector('#toggle-admins').click();
app.querySelector('#admin-email').value = ' Sister@Example.com ';
app.querySelector('.admins form').dispatchEvent(new dom.window.Event('submit', { cancelable: true }));
await tick();
assert.deepEqual(log.at(-1), ['admins', ['owner@example.com', 'Sister@Example.com']]);
assert.ok(app.querySelector('.admins').textContent.includes('sister@example.com'));

// 5. 重開頁面：直接用記住的設定連線
const app2 = document.createElement('div');
document.body.append(app2);
factoryArgs = null;
boot(app2, { adapterFactory: (s) => { factoryArgs = s; return { ...fake, async onUser(cb) { cb({ email: 'owner@example.com' }); } }; }, storage: localStorage, search: '' });
await tick(); await tick();
assert.equal(factoryArgs.projectId, 'my-app');
assert.ok(app2.querySelector('.row'), '記住設定的話直接進列表');
console.log('app ok');
