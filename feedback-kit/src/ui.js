/**
 * ui —— 掛件的畫面：浮動按鈕、標記模式、填寫面板、提示。
 *
 * 只管畫面，不碰資料。所有自己的 DOM 都帶 data-fbk：
 * 截圖、點擊軌跡、錨點比對都靠這個屬性把掛件自己排除掉。
 *
 * 樣式刻意收斂：白底、深藍字、一個主色，不用漸層、不用 emoji。
 */
import { OWN_ATTR } from './capture.js';

const Z = 2147482000;

export function stylesFor(accent = '#2b2d7c') {
  return `
[${OWN_ATTR}],[${OWN_ATTR}] *{box-sizing:border-box}
.fbk-fab{position:fixed;z-index:${Z + 900};min-height:44px;padding:0 18px;border:0;border-radius:22px;
  background:${accent};color:#fff;font:600 14px/1 system-ui,-apple-system,"PingFang TC","Noto Sans TC",sans-serif;
  box-shadow:0 2px 10px rgba(20,22,60,.22);cursor:pointer;opacity:.92}
.fbk-fab:hover{opacity:1}
.fbk-fab:focus-visible,.fbk-btn:focus-visible,.fbk-chip:focus-visible{outline:3px solid ${accent}55;outline-offset:2px}
body.fbk-picking .fbk-fab,body.fbk-picking .fbk-tab,body.fbk-writing .fbk-fab,body.fbk-writing .fbk-tab{display:none}
.fbk-tab{position:fixed;z-index:${Z + 900};writing-mode:vertical-rl;min-width:30px;padding:12px 7px;border:0;
  background:${accent};color:#fff;font:600 13px/1 system-ui,-apple-system,"PingFang TC","Noto Sans TC",sans-serif;letter-spacing:2px;
  box-shadow:0 2px 10px rgba(20,22,60,.18);cursor:pointer;opacity:.8;transform:translate(var(--fbk-tx,0),var(--fbk-ty,0))}
.fbk-tab[data-side=right]{border-radius:10px 0 0 10px;--fbk-tx:45%}
.fbk-tab[data-side=left]{border-radius:0 10px 10px 0;--fbk-tx:-45%}
.fbk-tab[data-open],.fbk-tab:focus-visible{--fbk-tx:0;opacity:1}
@media (hover:hover){.fbk-tab:hover{--fbk-tx:0;opacity:1}}
.fbk-tab:focus-visible{outline:3px solid ${accent}55;outline-offset:2px}
@media (prefers-reduced-motion:no-preference){.fbk-tab{transition:transform .18s,opacity .18s}}
.fbk-shield{position:fixed;inset:0;z-index:${Z};cursor:crosshair;display:none}
body.fbk-picking .fbk-shield{display:block}
.fbk-hover{position:fixed;z-index:${Z + 1};pointer-events:none;border:2px solid ${accent};border-radius:4px;
  background:${accent}12;display:none}
/* left:50% 加 translateX 置中時，沒給寬度的話瀏覽器只肯給它半個畫面寬（從 50% 到右邊），
   手機上字就被擠成一字一行。所以寬度照內容（max-content），最多到畫面寬減 24px；
   還是放不下時按鈕換到第二行，字留在第一行。 */
.fbk-bar{position:fixed;left:50%;top:calc(12px + env(safe-area-inset-top, 0px));transform:translateX(-50%);z-index:${Z + 2};display:none;align-items:center;
  flex-wrap:wrap;justify-content:flex-end;gap:6px 10px;width:max-content;
  max-width:calc(100vw - 24px);padding:8px 8px 8px 16px;border-radius:22px;background:#fff;color:#1d1f3d;
  border:1px solid #dcdce6;box-shadow:0 4px 18px rgba(20,22,60,.16);
  font:500 14px/1.4 system-ui,-apple-system,"PingFang TC","Noto Sans TC",sans-serif}
body.fbk-picking .fbk-bar{display:flex}
.fbk-bar span{flex:1 1 9em;min-width:9em}
.fbk-bar-acts{display:flex;gap:10px}
/* 手機上再改成貼兩邊置中，讓提示列接近全寬；兩顆按鈕包在一起，換行時一起靠右 */
@media(max-width:719px){.fbk-bar{left:12px;right:12px;width:fit-content;margin:0 auto;transform:none;flex-wrap:wrap}
  .fbk-bar span{flex:1 1 auto}.fbk-bar-acts{margin-left:auto}}
.fbk-btn{min-height:36px;padding:0 14px;border-radius:18px;border:1px solid #d4d4df;background:#fff;color:#1d1f3d;
  font-family:inherit;font-size:13.5px;font-weight:600;line-height:1;cursor:pointer;white-space:nowrap}
.fbk-btn.primary{background:${accent};border-color:${accent};color:#fff}
.fbk-btn[disabled]{opacity:.5;cursor:default}
.fbk-sheet{position:fixed;z-index:${Z + 3};inset:0;display:none;align-items:flex-end;justify-content:center;
  background:rgba(20,22,40,.28);font:400 15px/1.55 system-ui,-apple-system,"PingFang TC","Noto Sans TC",sans-serif}
.fbk-sheet.show{display:flex}
@media(min-width:720px){.fbk-sheet{align-items:center}}
.fbk-card{width:100%;max-width:460px;max-height:92vh;overflow:auto;background:#fff;color:#1d1f3d;
  border-radius:16px 16px 0 0;padding:18px 18px 16px;box-shadow:0 -4px 24px rgba(20,22,60,.18)}
@media(min-width:720px){.fbk-card{border-radius:14px}}
.fbk-card h2{margin:0 0 2px;font-size:17px;font-weight:700}
.fbk-where{margin:0 0 12px;color:#6b6c80;font-size:13px;overflow-wrap:anywhere}
.fbk-chips{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}
.fbk-chip{min-height:34px;padding:0 12px;border-radius:17px;border:1px solid #d4d4df;background:#fff;color:#1d1f3d;
  font-family:inherit;font-size:13.5px;font-weight:500;line-height:1;cursor:pointer}
.fbk-chip[aria-pressed="true"]{border-color:${accent};background:${accent}10;color:${accent};font-weight:700}
.fbk-card textarea,.fbk-card input[type=text]{width:100%;padding:10px 12px;border:1px solid #d4d4df;border-radius:10px;
  font:inherit;font-size:16px;color:inherit;background:#fff}
.fbk-card textarea{min-height:110px;resize:vertical}
.fbk-card textarea:focus,.fbk-card input[type=text]:focus{outline:none;border-color:${accent}}
.fbk-label{display:block;margin:10px 0 4px;font-size:12.5px;font-weight:600;color:#6b6c80}
.fbk-shot{margin-top:12px;border:1px solid #e4e4ec;border-radius:10px;padding:8px}
.fbk-shot label{display:flex;gap:8px;align-items:center;font-size:13.5px;cursor:pointer}
.fbk-shot img{display:block;width:100%;margin-top:8px;border-radius:6px;border:1px solid #eee}
.fbk-shot .wait{margin:8px 0 0;color:#8a8b9c;font-size:13px}
.fbk-note{margin:10px 0 0;color:#8a8b9c;font-size:12.5px}
.fbk-note summary{cursor:pointer}
.fbk-note ul{margin:6px 0 0;padding-left:18px}
.fbk-err{margin:10px 0 0;padding:8px 10px;border-radius:8px;background:#fbeaea;color:#a12d2d;font-size:13.5px}
.fbk-row{display:flex;gap:8px;justify-content:flex-end;margin-top:14px}
/* 跟提示列同一個原因：置中的固定元素要自己給寬度，不然手機上只剩半個畫面寬 */
.fbk-toast{position:fixed;left:50%;bottom:var(--fbk-toast-bottom,72px);transform:translateX(-50%);z-index:${Z + 4};padding:10px 16px;border-radius:20px;
  width:max-content;text-align:center;
  background:#1d1f3d;color:#fff;font:500 14px/1.4 system-ui,-apple-system,"PingFang TC",sans-serif;max-width:calc(100vw - 32px)}
@media (prefers-reduced-motion:no-preference){.fbk-hover{transition:all .06s}}
`;
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v);
  }
  node.setAttribute(OWN_ATTR, '');
  for (const c of children) node.append(c);
  return node;
}

export const KINDS = [
  { id: 'bug', label: '有東西壞了或不能用' },
  { id: 'idea', label: '我希望可以這樣' },
  { id: 'other', label: '其他想法' },
];

export const POSITIONS = ['bottom-right', 'bottom-left', 'top-right', 'top-left', 'right', 'left'];
export const LAUNCHERS = ['button', 'tab', 'none'];

/**
 * 回饋按鈕放哪裡。
 *   position：bottom-right（預設）、bottom-left、top-right、top-left，或 right／left（那一側的正中間）
 *   offset：離邊多少 px，數字或 { x, y }，預設 14
 *   launcher：button（浮動按鈕，預設）、tab（收在側邊的小標籤，按了才拉出來）、
 *             none（不放按鈕，由網頁自己的按鈕或選單呼叫 kit.open()）
 * 給錯的值退回預設，不讓整個掛件掛掉。
 */
export function resolvePlacement({ position, offset, launcher } = {}) {
  const pos = POSITIONS.includes(position) ? position : 'bottom-right';
  const kind = LAUNCHERS.includes(launcher) ? launcher : 'button';
  if (position != null && pos !== position) console.warn(`[feedback-kit] position 只能是 ${POSITIONS.join('、')}，先用 bottom-right`);
  if (launcher != null && kind !== launcher) console.warn(`[feedback-kit] launcher 只能是 ${LAUNCHERS.join('、')}，先用 button`);
  const num = (v, d) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.min(Number(v), 400) : d);
  const x = num(typeof offset === 'object' && offset ? offset.x : offset, kind === 'tab' ? 0 : 14);
  const y = num(typeof offset === 'object' && offset ? offset.y : offset, 14);
  const side = pos.endsWith('left') ? 'left' : 'right';
  const vert = pos.startsWith('top') ? 'top' : pos.startsWith('bottom') ? 'bottom' : 'middle';
  const css = { top: 'auto', bottom: 'auto', left: 'auto', right: 'auto' };
  css[side] = `${kind === 'tab' ? 0 : x}px`;
  if (vert === 'middle') css.top = '50%';
  else css[vert] = `${y}px`;
  // 提示訊息在畫面下方正中間；按鈕在下方時往上讓開，不然手機上會疊在一起
  const toastBottom = kind === 'button' && vert === 'bottom' ? y + 58 : 24;
  return { position: pos, launcher: kind, side, vert, css, toastBottom };
}

export function mountUI({ label, accent, placement: placementOpts }) {
  const placement = resolvePlacement(placementOpts);
  const style = el('style', { text: stylesFor(accent) });
  const fab = el('button', {
    class: placement.launcher === 'tab' ? 'fbk-tab' : 'fbk-fab', type: 'button', text: label, 'aria-label': '給這個系統回饋',
    ...(placement.launcher === 'tab' ? { 'data-side': placement.side } : {}),
  });
  Object.assign(fab.style, placement.css);
  if (placement.vert === 'middle') fab.style.setProperty('--fbk-ty', '-50%');
  if (placement.launcher === 'button' && placement.vert === 'middle') fab.style.transform = 'translateY(-50%)';
  if (placement.launcher === 'none') fab.hidden = true;
  const shield = el('div', { class: 'fbk-shield' });
  const hover = el('div', { class: 'fbk-hover' });
  const noTarget = el('button', { class: 'fbk-btn', type: 'button', text: '不指定位置' });
  const cancelPick = el('button', { class: 'fbk-btn', type: 'button', text: '取消' });
  const bar = el('div', { class: 'fbk-bar', role: 'status' },
    el('span', { text: '點一下你想回饋的地方' }), el('div', { class: 'fbk-bar-acts' }, noTarget, cancelPick));

  const where = el('p', { class: 'fbk-where' });
  const chips = el('div', { class: 'fbk-chips', role: 'group', 'aria-label': '回饋類型' });
  for (const k of KINDS) {
    chips.append(el('button', { class: 'fbk-chip', type: 'button', 'data-kind': k.id, 'aria-pressed': 'false', text: k.label }));
  }
  const ta = el('textarea', { id: 'fbk-body', placeholder: '發生了什麼事，或你希望它怎麼樣？想到什麼都可以寫', maxlength: '4000' });
  const name = el('input', { id: 'fbk-name', type: 'text', placeholder: '可以不填', maxlength: '40', autocomplete: 'name' });
  const shotToggle = el('input', { type: 'checkbox', id: 'fbk-shot-on' });
  shotToggle.checked = true;
  const shotImg = el('img', { alt: '要一起送出的畫面' });
  const shotWait = el('p', { class: 'wait', text: '正在擷取畫面…' });
  const shotBox = el('div', { class: 'fbk-shot' },
    el('label', {}, shotToggle, el('span', { text: '附上這張畫面（病人資料已遮成灰塊）' })), shotWait, shotImg);
  const what = el('details', { class: 'fbk-note' },
    el('summary', { text: '還會一起送出：裝置與瀏覽器、最近的操作步驟、最近的連線狀態' }),
    el('ul', {},
      el('li', { text: '裝置、系統、瀏覽器版本、螢幕大小' }),
      el('li', { text: '最近 30 個點擊與換頁（輸入框只記有輸入，不記內容）' }),
      el('li', { text: '最近 50 次連線的網址、成功或失敗、花多久（不含傳送的資料）' }),
      el('li', { text: '畫面上出現過的錯誤訊息' })));
  const send = el('button', { class: 'fbk-btn primary', type: 'button', text: '送出' });
  const cancel = el('button', { class: 'fbk-btn', type: 'button', text: '取消' });
  const err = el('p', { class: 'fbk-err', role: 'alert' });
  err.hidden = true;
  const card = el('div', { class: 'fbk-card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'fbk-title' },
    el('h2', { id: 'fbk-title', text: '給這裡回饋' }), where, chips,
    ta,
    el('label', { class: 'fbk-label', for: 'fbk-name', text: '你的名字' }), name,
    shotBox, what, err, el('div', { class: 'fbk-row' }, cancel, send));
  const sheet = el('div', { class: 'fbk-sheet' }, card);

  document.head.append(style);
  document.documentElement.style.setProperty('--fbk-toast-bottom', `${placement.toastBottom}px`);
  document.body.append(shield, hover, bar, sheet, fab);

  let toastTimer = null;
  function toast(text) {
    document.querySelector('.fbk-toast')?.remove();
    const t = el('div', { class: 'fbk-toast', role: 'status', text });
    document.body.append(t);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.remove(), 3200);
  }

  function placeHover(node) {
    if (!node) { hover.style.display = 'none'; return; }
    const r = node.getBoundingClientRect();
    Object.assign(hover.style, { display: 'block', left: `${r.left - 2}px`, top: `${r.top - 2}px`,
      width: `${r.width + 4}px`, height: `${r.height + 4}px` });
  }

  function selectedKind() {
    return chips.querySelector('[aria-pressed="true"]')?.dataset.kind || '';
  }
  chips.addEventListener('click', (e) => {
    const chip = e.target.closest('.fbk-chip');
    if (!chip) return;
    const on = chip.getAttribute('aria-pressed') !== 'true';
    for (const c of chips.children) c.setAttribute('aria-pressed', 'false');
    chip.setAttribute('aria-pressed', String(on));
  });

  function setShot(state) {
    // state: 'off' | 'wait' | { dataUrl } | null（失敗）
    if (state === 'off') { shotBox.hidden = true; return; }
    shotBox.hidden = false;
    shotWait.hidden = state !== 'wait';
    shotImg.hidden = !(state && state.dataUrl);
    if (state && state.dataUrl) shotImg.src = state.dataUrl;
    if (state === null) { shotWait.hidden = false; shotWait.textContent = '這次擷取不到畫面，文字回饋照常送出。'; shotToggle.checked = false; }
    else shotWait.textContent = '正在擷取畫面…';
  }

  function openSheet({ whereText, savedName }) {
    where.textContent = whereText;
    ta.value = '';
    name.value = savedName || '';
    err.hidden = true;
    send.disabled = true;
    shotToggle.checked = true;
    for (const c of chips.children) c.setAttribute('aria-pressed', 'false');
    sheet.classList.add('show');
    // 面板開著時把按鈕藏起來：側邊標籤的層級比面板高，手機上會蓋住輸入框
    document.body.classList.add('fbk-writing');
    setTimeout(() => ta.focus(), 30);
  }
  function closeSheet() { sheet.classList.remove('show'); document.body.classList.remove('fbk-writing'); }
  ta.addEventListener('input', () => { send.disabled = !ta.value.trim(); });

  return {
    fab, placement, shield, hover, bar, noTarget, cancelPick, sheet, ta, name, shotToggle, send, cancel, err,
    toast, placeHover, selectedKind, setShot, openSheet, closeSheet,
    destroy() {
      for (const n of [style, fab, shield, hover, bar, sheet]) n.remove();
      document.body.classList.remove('fbk-writing');
      document.querySelector('.fbk-toast')?.remove();
      document.documentElement.style.removeProperty('--fbk-toast-bottom');
    },
  };
}
