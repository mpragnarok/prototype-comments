// 回饋按鈕的位置設定（jsdom）：四個角、側邊中間、收在側邊的小標籤、不放按鈕。
// 跑法：JSDOM_DIR=<裝了 jsdom 的資料夾> node test/placement.jsdom.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire((process.env.JSDOM_DIR || process.cwd()) + '/');
const { JSDOM } = require('jsdom');

const dom = new JSDOM('<!DOCTYPE html><body><button id="app-btn">網頁自己的按鈕</button></body>',
  { url: 'https://clinic.example.com/patients', pretendToBeVisual: true });
const w = dom.window;
for (const k of ['window', 'document', 'location', 'history', 'localStorage', 'navigator', 'Element', 'Node', 'Event',
  'CSS', 'getComputedStyle', 'addEventListener', 'removeEventListener', 'dispatchEvent', 'XMLHttpRequest', 'innerWidth', 'innerHeight']) {
  try { globalThis[k] = typeof w[k] === 'function' && !/^[A-Z]/.test(k) ? w[k].bind(w) : w[k]; }
  catch { Object.defineProperty(globalThis, k, { value: w[k], configurable: true }); }
}
w.fetch = async () => ({ status: 404, ok: false });
const { initFeedbackKit } = await import('../src/feedback-kit.js');
const { resolvePlacement } = await import('../src/ui.js');
const base = { projectId: 't', store: { type: 'local' }, screenshot: false };
const launcher = () => document.querySelector('.fbk-fab,.fbk-tab');
const toastBottom = () => document.documentElement.style.getPropertyValue('--fbk-toast-bottom');
const warn = console.warn; console.warn = () => {};

// 預設：右下角，離邊 14px，跟以前一樣
let kit = initFeedbackKit(base);
let b = launcher();
assert.equal(b.className, 'fbk-fab');
assert.deepEqual([b.style.right, b.style.bottom, b.style.left, b.style.top], ['14px', '14px', 'auto', 'auto']);
assert.equal(toastBottom(), '72px');
kit.destroy();
assert.equal(launcher(), null);
assert.equal(toastBottom(), '', 'destroy 要把提示位置也收掉');

// 左上角，離邊不一樣
kit = initFeedbackKit({ ...base, position: 'top-left', offset: { x: 20, y: 80 } });
b = launcher();
assert.deepEqual([b.style.left, b.style.top, b.style.right, b.style.bottom], ['20px', '80px', 'auto', 'auto']);
assert.equal(toastBottom(), '24px', '按鈕不在下方時，提示不用往上讓');
kit.destroy();

// 左下角：提示跟著按鈕往上讓
kit = initFeedbackKit({ ...base, position: 'bottom-left', offset: 90 });
b = launcher();
assert.deepEqual([b.style.left, b.style.bottom], ['90px', '90px']);
assert.equal(toastBottom(), '148px');
kit.destroy();

// 收在右側中間的小標籤：滑鼠點一下就開始
kit = initFeedbackKit({ ...base, position: 'right', launcher: 'tab' });
b = launcher();
assert.equal(b.className, 'fbk-tab');
assert.equal(b.dataset.side, 'right');
assert.deepEqual([b.style.right, b.style.top], ['0px', '50%']);
assert.equal(b.style.getPropertyValue('--fbk-ty'), '-50%');
b.click();
assert.ok(document.body.classList.contains('fbk-picking'), '滑鼠或鍵盤：點一下就開始');
document.querySelector('.fbk-bar button:last-child').click();   // 取消
assert.ok(!document.body.classList.contains('fbk-picking'));

// 手機：第一下先拉出來，第二下才開始
const tap = () => {
  const down = new w.Event('pointerdown', { bubbles: true }); down.pointerType = 'touch';
  b.dispatchEvent(down); b.click();
};
tap();
assert.ok(b.hasAttribute('data-open'), '手機第一下：拉出來');
assert.ok(!document.body.classList.contains('fbk-picking'), '手機第一下：還沒開始');
tap();
assert.ok(document.body.classList.contains('fbk-picking'), '手機第二下：開始');
assert.ok(!b.hasAttribute('data-open'));
kit.destroy();

// 不放按鈕：網頁自己的按鈕呼叫 open()
kit = initFeedbackKit({ ...base, launcher: 'none' });
b = launcher();
assert.ok(b.hidden, 'launcher: none 不顯示按鈕');
document.getElementById('app-btn').addEventListener('click', () => kit.open());
document.getElementById('app-btn').click();
assert.ok(document.body.classList.contains('fbk-picking'), '網頁自己的按鈕打開回饋');
kit.destroy();

// 給錯的值退回預設，不讓掛件掛掉
const bad = resolvePlacement({ position: 'middle', launcher: 'sidebar', offset: -5 });
assert.equal(bad.position, 'bottom-right');
assert.equal(bad.launcher, 'button');
assert.equal(bad.css.right, '14px');
assert.equal(resolvePlacement({ offset: 99999 }).css.right, '400px', '離邊太遠就限制在 400px');

console.warn = warn;
console.log('placement ok');

// 截圖套件可以直接給模組（網頁自己打包的 modern-screenshot），不必從 CDN 載
{
  const { captureViewport } = await import('../src/screenshot.js');
  let called = false;
  const lib = { domToCanvas: async () => { called = true; throw new Error('jsdom 沒有 canvas'); } };
  await captureViewport({ maskSel: '[data-fb-mask]', lib }).catch(() => {});
  assert.ok(called, '傳模組物件時直接用它，不去 import 網址');
  console.log('screenshot lib object ok');
}

// 手機上「點一下你想回饋的地方」被擠成一字一行（2026-12-26 iPhone 回報）：
// 置中的固定元素要自己給寬度，放不下時按鈕換行
{
  const { stylesFor } = await import('../src/ui.js');
  const css = stylesFor();
  const rule = (sel) => css.match(new RegExp(`\\${sel}\\{([^}]*)\\}`))?.[1] || '';
  const bar = rule('.fbk-bar');
  assert.ok(bar.includes('width:max-content'), '提示列寬度照內容，不被縮成半個畫面');
  assert.ok(bar.includes('flex-wrap:wrap'), '放不下時按鈕換到第二行');
  assert.ok(/min-width:9em/.test(rule('.fbk-bar span')), '字至少留 9 個字寬，不會一字一行');
  assert.ok(rule('.fbk-toast').includes('width:max-content'), '送出提示同樣要給寬度');
  console.log('mobile bar css ok');
}

// 填寫面板開著時，側邊標籤不能蓋在面板上
{
  document.body.innerHTML = '<main>x</main>';
  const kit = initFeedbackKit({ ...base, launcher: 'tab', position: 'right' });
  kit.openWithoutTarget();
  await new Promise((r) => setTimeout(r, 50));
  assert.ok(document.body.classList.contains('fbk-writing'), '面板開著時把按鈕藏起來');
  document.querySelector('.fbk-sheet .fbk-btn:not(.fbk-primary)')?.click();
  await new Promise((r) => setTimeout(r, 20));
  kit.destroy?.();
  assert.ok(!document.body.classList.contains('fbk-writing'), '關掉或拆掉後按鈕回來');
  console.log('sheet hides launcher ok');
}
