// 個資遮蔽的漏網之魚（jsdom）：錯誤訊息、console 物件、元素 id 與 data-* 屬性。
// 這幾條在 2026-12-24 掃描時被找出來；修正前每一條都會紅。
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire((process.env.JSDOM_DIR || process.cwd()) + '/');
const { JSDOM } = require('jsdom');

const dom = new JSDOM(`<!DOCTYPE html><body>
  <h1>病人資料</h1>
  <div id="patient-25-018" data-testid="row-林雨晴" data-fb-id="card-25-018">
    <span data-fb-mask>林雨晴</span><span data-fb-mask>25-018</span>
    <button id="save" data-testid="save-btn">儲存</button>
  </div>
  <div data-testid="visit-0912345678"><button>看診紀錄</button></div>
  <input id="phone" value="0912-345-678">
</body>`, { url: 'https://clinic.example.com/app', pretendToBeVisual: true });
const w = dom.window;
for (const k of ['window', 'document', 'location', 'history', 'localStorage', 'navigator', 'Element', 'Node', 'Event',
  'CSS', 'getComputedStyle', 'addEventListener', 'removeEventListener', 'dispatchEvent', 'XMLHttpRequest', 'innerWidth', 'innerHeight']) {
  try { globalThis[k] = typeof w[k] === 'function' && !/^[A-Z]/.test(k) ? w[k].bind(w) : w[k]; }
  catch { Object.defineProperty(globalThis, k, { value: w[k], configurable: true }); }
}
const SECRETS = ['林雨晴', '25-018', '0912345678', '0912-345-678'];
const clean = (label, value) => {
  const s = JSON.stringify(value);
  for (const x of SECRETS) assert.ok(!s.includes(x), `${label} 裡出現了「${x}」：${s}`);
};

const { createErrorLog, maskSelector, shortName, normalizePath } = await import('../src/capture.js');
const { cssSelectorFor } = await import('../src/selector.js');
const { anchorFor } = await import('../src/anchor.js');
const maskSel = maskSelector();

// 1. 錯誤訊息：頁面上被遮的字、病歷號、電話，在錯誤裡也不能出現
const log = createErrorLog({ maskSel });
const realConsole = console.error;
console.error = () => {};   // 不讓測試輸出被洗版
log.start();
console.error('儲存失敗', { name: '林雨晴', recordNo: '25-018' });
console.error(new Error('找不到病人 林雨晴（25-018）'));
w.dispatchEvent(Object.assign(new w.Event('error'), { message: 'TypeError: cannot read 0912345678', filename: 'https://clinic.example.com/app.js', lineno: 3 }));
const rej = new w.Event('unhandledrejection'); rej.reason = { patient: '林雨晴' };
w.dispatchEvent(rej);
log.stop();
console.error = realConsole;
const errs = log.list();
assert.equal(errs.length, 4, JSON.stringify(errs));
clean('錯誤紀錄', errs);
assert.ok(errs[0].message.startsWith('儲存失敗'), '一般的錯誤文字要留著，才看得懂發生什麼事');
assert.ok(errs[2].message.includes('TypeError'), '錯誤種類要留著');

// 2. CSS selector：id／data-* 值裡有病歷號、姓名、電話的不能拿來當捷徑
const save = document.getElementById('save');
const card = document.getElementById('patient-25-018');
const visitBtn = document.querySelector('[data-testid="visit-0912345678"] button');
clean('selector', [cssSelectorFor(save), cssSelectorFor(card), cssSelectorFor(visitBtn), cssSelectorFor(document.getElementById('phone'))]);
assert.equal(cssSelectorFor(save), '#save', '安全的 id 照樣用');
assert.equal(document.querySelector(cssSelectorFor(card)), card, '退回位置路徑也要指得回同一個元素');

// 3. 錨點：data-fb-id／id 有病人資料就不用
clean('anchor', [anchorFor(card), anchorFor(save)]);
assert.equal(anchorFor(save).anchorId, 'save');

// 4. 點擊軌跡的短名字
clean('shortName', [shortName(card), shortName(visitBtn.parentElement), shortName(document.getElementById('phone'))]);
assert.equal(shortName(save), 'button[save-btn]', '安全的 data-testid 照樣用');

// 5. 網址裡夾在字中間的病歷號
assert.equal(normalizePath('/patients/row-25-018/edit'), '/patients/:id/edit');
console.log('privacy ok');
