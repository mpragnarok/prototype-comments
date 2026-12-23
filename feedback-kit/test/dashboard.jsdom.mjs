// 回饋檢視頁（jsdom）：列表、篩選、詳細內容、改狀態，以及回饋裡的 HTML 只會被當成字。
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire((process.env.JSDOM_DIR || process.cwd()) + '/');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!DOCTYPE html><div id="root"></div>', { url: 'https://x.example.com/dashboard/' });
globalThis.window = dom.window; globalThis.document = dom.window.document;

const { renderDashboard } = await import('../dashboard/view.js');
const now = Date.now();
const items = [
  { id: 'a', kind: 'bug', body: '<img src=x onerror=alert(1)>按了沒反應', page: '/patients/:id', status: 'new', createdAt: now, sentAt: now,
    reporter: '測試者', env: { device: 'mobile', os: 'iOS', osVersion: '17.4', browser: 'Safari', inApp: 'LINE', viewport: { w: 390, h: 844 }, screen: { w: 390, h: 844 }, dpr: 3 },
    target: { text: '［已遮蔽］', tag: 'td', rect: { x: 10, y: 20, w: 100, h: 30 }, click: { x: 40, y: 30 }, viewport: { w: 390, h: 844 } },
    trail: [{ t: now - 5000, type: 'click', target: 'button[reload-patients]', text: '重新載入' }],
    network: [{ t: now - 4000, method: 'GET', url: '/api/patients/:id', status: 500, ok: false, ms: 120 }],
    errors: [{ t: now - 3000, type: 'error', message: 'TypeError', where: '' }], hasShot: true },
  { id: 'b', kind: 'idea', body: '希望可以依年份分類', page: '/patients', status: 'done', createdAt: now - 1000, env: { device: 'desktop' }, trail: [], network: [], errors: [] },
];
const updates = [];
const source = {
  list: async () => items.map(x => ({ ...x })),
  shot: async () => ({ img: 'data:image/jpeg;base64,AAAA', w: 390, h: 844 }),
  update: async (id, patch) => { updates.push([id, patch]); },
};
const root = document.getElementById('root');
renderDashboard(root, source, { title: '回饋' });
await new Promise(r => setTimeout(r, 10));

const rows = root.querySelectorAll('.row');
assert.equal(rows.length, 1, '預設只看待處理，已完成的那則不在');
assert.equal(root.querySelector('img[src="x"]'), null, '回饋裡的 HTML 不能變成元素');
assert.ok(rows[0].textContent.includes('<img src=x'), '原字要照樣看得到');
root.querySelector('.tab[data-f="all"]').click();
assert.equal(root.querySelectorAll('.row').length, 2);
rows[0].click();
await new Promise(r => setTimeout(r, 0));
root.querySelector('.row').click();
await new Promise(r => setTimeout(r, 20));
const detail = root.querySelector('.detail');
assert.ok(detail.textContent.includes('手機 · iOS 17.4 · Safari（LINE 內建瀏覽器）'), detail.textContent.slice(0, 400));
assert.ok(detail.querySelector('tr.fail'), '失敗的連線要標出來');
assert.ok(detail.querySelector('.shotwrap .pin'), '截圖上要有點的位置');
assert.ok(detail.textContent.includes('送出前 5 秒'));
const doing = [...detail.querySelectorAll('.status .tab')].find(b => b.textContent === '處理中');
doing.click();
await new Promise(r => setTimeout(r, 20));
assert.deepEqual(updates[0], ['a', { status: 'doing' }]);
console.log('dashboard ok');
