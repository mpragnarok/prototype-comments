// 掛件整條流程（jsdom）：點元素 → 填寫 → 送出 → 存進 local store，
// 並確認病人資料一個字都沒有出現在送出的內容裡。
// 跑法：JSDOM_DIR=<裝了 jsdom 的資料夾> node test/flow.jsdom.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire((process.env.JSDOM_DIR || process.cwd()) + '/');
const { JSDOM } = require('jsdom');

const dom = new JSDOM(`<!DOCTYPE html><body>
  <button id="reload" data-fb-id="reload-patients">重新載入</button>
  <input id="q" value="林雨晴">
  <table><tbody><tr id="r1"><td data-fb-mask>25-018</td><td data-fb-mask data-testid="name-林雨晴" id="pt-25-018">林雨晴</td><td>女</td><td class="plan">上顎擴張</td></tr></tbody></table>
</body>`, { url: 'https://clinic.example.com/patients/25-018?tab=visits', pretendToBeVisual: true });
const w = dom.window;
for (const k of ['window', 'document', 'location', 'history', 'localStorage', 'navigator', 'Element', 'Node', 'Event',
  'CSS', 'getComputedStyle', 'addEventListener', 'removeEventListener', 'dispatchEvent', 'XMLHttpRequest', 'innerWidth', 'innerHeight']) {
  try { globalThis[k] = typeof w[k] === 'function' && !/^[A-Z]/.test(k) ? w[k].bind(w) : w[k]; }
  catch { Object.defineProperty(globalThis, k, { value: w[k], configurable: true }); }
}
w.fetch = async () => ({ status: 404, ok: false });
const PATIENT_STRINGS = ['林雨晴', '25-018'];

const { initFeedbackKit } = await import('../src/feedback-kit.js');
const { maskClone } = await import('../src/screenshot.js');
const { maskSelector } = await import('../src/capture.js');

const kit = initFeedbackKit({
  projectId: 't', store: { type: 'local' }, appVersion: '1.2.3',
  screenshotLib: 'data:text/javascript,export async function domToCanvas(){throw new Error("no canvas in jsdom")}',
});

// 發生一些事：點按鈕、打 API、改輸入框、丟錯誤
document.getElementById('reload').click();
await w.fetch('/api/patients/25-018?name=林雨晴');
const q = document.getElementById('q');
q.dispatchEvent(new w.Event('change', { bubbles: true }));
w.dispatchEvent(Object.assign(new w.Event('error'), { message: 'TypeError: x is undefined', filename: 'https://clinic.example.com/app/26-001.js', lineno: 9 }));
// 程式把整包病人資料丟進 console、錯誤訊息裡夾著姓名：都不能原樣送出
console.error('save failed', { name: '林雨晴', recordNo: '25-018' });   // 掛件包過的 console.error
w.dispatchEvent(Object.assign(new w.Event('error'), { message: 'Error: 找不到病人 林雨晴', filename: '', lineno: 0 }));
await new Promise(r => setTimeout(r, 10));

// 進回饋模式、點病人姓名那一格
const nameCell = document.querySelector('#r1 td:nth-child(2)');
document.elementFromPoint = () => nameCell;
document.querySelector('.fbk-fab').click();
assert.ok(document.body.classList.contains('fbk-picking'), '按回饋之後要進入點選模式');
document.querySelector('.fbk-shield').dispatchEvent(new w.MouseEvent('click', { bubbles: true, clientX: 40, clientY: 50 }));
assert.ok(document.querySelector('.fbk-sheet').classList.contains('show'), '點下去要開填寫面板');
const where = document.querySelector('.fbk-where').textContent;
assert.ok(where.includes('［已遮蔽］') && !where.includes('林雨晴'), `面板上不能顯示病人姓名：${where}`);

// 送出鈕在沒寫字前不能按
assert.equal(document.querySelector('.fbk-btn.primary').disabled, true);
document.querySelector('.fbk-chip[data-kind="bug"]').click();
const ta = document.getElementById('fbk-body');
ta.value = '這一列點了沒反應';
ta.dispatchEvent(new w.Event('input'));
document.getElementById('fbk-name').value = '測試者';
await new Promise(r => setTimeout(r, 20));   // 讓截圖失敗的路徑跑完
document.querySelector('.fbk-btn.primary').click();
await new Promise(r => setTimeout(r, 50));

const rows = JSON.parse(localStorage.getItem('fbk-demo:t'));
assert.equal(rows.length, 1, '要存進一則');
const item = rows[0];
assert.equal(item.kind, 'bug');
assert.equal(item.body, '這一列點了沒反應');
assert.equal(item.reporter, '測試者');
assert.equal(item.page, '/patients/:id');
assert.equal(item.url, '/patients/:id?tab=…');
assert.equal(item.target.text, '［已遮蔽］');
assert.equal(item.hasShot, false, 'jsdom 拍不了圖，要退回不附截圖而不是送出失敗');
assert.ok(item.trail.some(s => s.type === 'click' && s.target === 'button[reload-patients]'));
assert.ok(item.trail.some(s => s.type === 'input' && !s.text.includes('林')), '輸入框只記有輸入');
assert.ok(item.network.some(n => n.status === 404 && n.url === '/api/patients/:id?name=…'), JSON.stringify(item.network));
assert.ok(item.errors.some(e => e.message.includes('TypeError') && e.where === '/app/:id:9'), JSON.stringify(item.errors));
assert.ok(item.errors.some(e => e.type === 'console' && e.message === 'save failed {name, recordNo}'), JSON.stringify(item.errors));
assert.ok(item.errors.some(e => e.message === 'Error: 找不到病人 ［已遮蔽］'), JSON.stringify(item.errors));
assert.ok(!item.target.selector.includes('25-018') && !(item.target.anchorId || '').includes('25-018'), JSON.stringify(item.target));
assert.equal(item.app.version, '1.2.3');
assert.ok(item.env.ua.length > 0);
const all = JSON.stringify(item);
for (const s of PATIENT_STRINGS) assert.ok(!all.includes(s), `送出的內容裡出現了病人資料「${s}」`);
assert.ok(!document.querySelector('.fbk-sheet').classList.contains('show'), '送出後面板要關掉');

// 截圖的遮蔽：在複製出來的 DOM 上把遮蔽區變灰、內容隱形、輸入框清空
const copy = document.body.cloneNode(true);
const n = maskClone(copy, maskSelector());
assert.ok(n >= 3, `應該遮到 2 格 + 1 個輸入框，實際 ${n}`);
assert.equal(copy.querySelector('#q').getAttribute('value'), '');
assert.match(copy.querySelector('#r1 td').style.color, /transparent/);
assert.equal(copy.querySelector('#r1 td.plan').style.color, '', '沒標遮蔽的格子不動');
assert.equal(document.querySelector('#r1 td').style.color, '', '真的頁面一個像素都不動');

kit.destroy();
assert.equal(document.querySelector('.fbk-fab'), null, 'destroy 要把掛件拿掉');
console.log('flow ok');
