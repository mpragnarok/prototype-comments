/**
 * release-notes —— 讓使用者看到「這次更新了什麼」。跟回饋掛件同一個資料庫，各自獨立，可以只掛其中一個。
 *
 *   import { initReleaseNotes } from '.../feedback-kit/src/release-notes.js';
 *   const notes = initReleaseNotes({
 *     projectId: 'my-app',
 *     store: { type: 'firebase', app, sdk },   // 跟回饋掛件一樣的 store
 *     trigger: '#menu-updates',                // 網頁自己選單裡的那個項目
 *   });
 *
 * 有沒看過的公告時，入口旁邊亮一個小圓點。**不會自己跳出來**：使用者可能正在填表單。
 * 點開看過就算已讀，已讀跟著登入帳號存在資料庫，換一台裝置也不會再亮。
 */
import { OWN_ATTR } from './capture.js';
import { createAdapter } from './adapters/index.js';
import { kindLabel, fmtDate } from './release-format.js';

const UNREAD_ATTR = 'data-fbk-release-unread';
const FONT = 'system-ui,-apple-system,"PingFang TC","Noto Sans TC",sans-serif';
/** 一次列幾則。多讀一則，用來知道下面還有沒有更早的。 */
const PAGE = 10;
const CORNERS = ['bottom-left', 'bottom-right', 'top-left', 'top-right'];

/**
 * 圓點用 CSS 畫在 trigger 上，開關在 <html> 的屬性：
 * React 之類的框架重畫選單時會換掉整個元素，直接加在元素上的東西會不見。
 */
function styles(accent, trigger) {
  return `
${trigger ? `html[${UNREAD_ATTR}] :is(${trigger})::after{content:"";content:"" / "有新內容";display:inline-block;flex:none;width:8px;height:8px;
  margin-left:6px;border-radius:50%;background:#c8323a;vertical-align:middle}` : ''}
.fbr-btn{position:fixed;z-index:2147482890;min-height:44px;padding:0 18px;border:1px solid #dcdce6;border-radius:22px;background:#fff;
  color:#1d1f3d;font:600 14px/1 ${FONT};box-shadow:0 2px 10px rgba(20,22,60,.12);cursor:pointer}
html[${UNREAD_ATTR}] .fbr-btn::after{content:"";content:"" / "有新內容";display:inline-block;width:8px;height:8px;margin-left:8px;
  border-radius:50%;background:#c8323a;vertical-align:middle}
.fbr-panel{position:fixed;inset:0 0 0 auto;width:100%;max-width:400px;height:100%;max-height:none;margin:0;padding:0;border:0;
  background:#fff;color:#1d1f3d;font:400 15px/1.6 ${FONT};box-shadow:-4px 0 24px rgba(20,22,60,.14);overflow:auto;overscroll-behavior:contain}
.fbr-panel::backdrop{background:rgba(20,22,40,.28)}
.fbr-panel *{box-sizing:border-box}
@media(max-width:560px){.fbr-panel{inset:auto 0 0 0;max-width:none;height:auto;max-height:85vh;border-radius:16px 16px 0 0}}
.fbr-head{position:sticky;top:0;z-index:1;display:flex;align-items:center;justify-content:space-between;padding:14px 12px 10px 20px;background:#fff}
.fbr-head h2{margin:0;font-size:18px;font-weight:700;line-height:1.4}
.fbr-x{min-width:44px;min-height:44px;padding:0 10px;border:0;border-radius:22px;background:none;color:#6b6c80;font:500 14px/1 ${FONT};cursor:pointer}
.fbr-x:hover{color:#1d1f3d}
.fbr-x:focus-visible,.fbr-btn:focus-visible,.fbr-rel summary:focus-visible,.fbr-retry:focus-visible{outline:3px solid ${accent}55;outline-offset:1px}
.fbr-body{padding:0 20px 24px}
.fbr-rel+.fbr-rel,.fbr-rel+.fbr-foot{border-top:1px solid #ececf2}
.fbr-rel summary{display:flex;gap:10px;align-items:center;min-height:44px;padding:12px 0;cursor:pointer;list-style:none}
.fbr-rel summary::-webkit-details-marker{display:none}
.fbr-rel summary::after{content:"";flex:none;width:7px;height:7px;margin:0 4px 0 auto;border:solid #8a8b9c;border-width:0 2px 2px 0;transform:rotate(45deg)}
.fbr-rel[open] summary::after{transform:rotate(-135deg)}
.fbr-date{display:flex;gap:8px;align-items:center;color:#6b6c80;font-size:13px}
.fbr-new{padding:0 7px;border-radius:9px;background:#c8323a;color:#fff;font-size:12px;font-weight:600;line-height:18px}
.fbr-title{display:block;margin-top:2px;font-size:16px;font-weight:600;line-height:1.45;overflow-wrap:anywhere}
.fbr-rel ul{list-style:none;margin:0;padding:0 0 12px}
.fbr-rel li{display:grid;grid-template-columns:auto minmax(0,1fr);gap:10px;align-items:start;padding:5px 0;overflow-wrap:anywhere}
.fbr-kind{padding:0 8px;border-radius:6px;background:${accent}14;color:${accent};font-size:13px;font-weight:600;line-height:24px}
.fbr-kind[data-kind=better]{background:#f0f0f3;color:#55566a}
.fbr-kind[data-kind=fixed]{background:#e5f3ec;color:#1b6b43}
.fbr-msg{margin:0;padding:12px 0;color:#6b6c80}
.fbr-retry{min-height:40px;padding:0 16px;border:1px solid #d4d4df;border-radius:20px;background:#fff;color:#1d1f3d;font:600 14px/1 ${FONT};cursor:pointer}
.fbr-retry:disabled{color:#6b6c80;cursor:default}
.fbr-foot{padding:16px 0 4px;text-align:center}
.fbr-foot .fbr-msg{padding:0 0 10px}
`;
}

function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else n.setAttribute(k, v);
  }
  n.setAttribute(OWN_ATTR, '');   // 回饋掛件的截圖和操作步驟靠這個把自己人排除
  n.append(...kids.filter(Boolean));
  return n;
}

/**
 * 一則公告的畫面：一行日期、一行標題，點了才展開內容。檢視頁的預覽也用這個（傳 open），
 * 寫的人看到的就是使用者會看到的。文字一律當純文字。
 * version 不顯示：產品常拿日期當版本，會變成同一個日期寫兩次。
 */
export function releaseView(rel, { isNew = false, open = false } = {}) {
  const view = el('details', { class: 'fbr-rel' },
    el('summary', {}, el('span', {},
      el('span', { class: 'fbr-date' }, el('span', { text: fmtDate(rel.publishedAt) }), isNew ? el('span', { class: 'fbr-new', text: '新' }) : null),
      el('span', { class: 'fbr-title', text: rel.title || '' }))),
    el('ul', {}, ...(rel.items || []).map(it => el('li', {},
      el('span', { class: 'fbr-kind', 'data-kind': it.kind, text: kindLabel(it.kind) }), el('span', { text: it.text })))));
  view.open = open;
  return view;
}
export const releaseStyles = (accent = '#2b2d7c', trigger = '') => styles(accent, trigger);

export function initReleaseNotes(opts = {}) {
  if (!opts.projectId) throw new Error('initReleaseNotes: 需要 projectId');
  const store = createAdapter(opts.store, opts.projectId);
  if (typeof store.publishedReleases !== 'function') throw new Error('initReleaseNotes: 公告目前只支援 firebase，或自己寫的接法（見 docs/releases.md）');
  if (opts.trigger) document.querySelector(opts.trigger);   // selector 寫錯就在這裡丟錯，不要默默沒反應
  const label = opts.label || '更新';

  const style = document.createElement('style');
  style.setAttribute(OWN_ATTR, '');
  style.textContent = styles(opts.accent || '#2b2d7c', opts.trigger);
  document.head.append(style);

  const closeBtn = el('button', { class: 'fbr-x', type: 'button', text: '關閉' });
  const body = el('div', { class: 'fbr-body' });
  const panel = el('dialog', { class: 'fbr-panel', 'aria-label': label },
    el('div', { class: 'fbr-head' }, el('h2', { text: label }), closeBtn), body);
  document.body.append(panel);

  let button = null;
  if (!opts.trigger && opts.launcher !== 'none') {
    const pos = CORNERS.includes(opts.position) ? opts.position : 'bottom-left';
    button = el('button', { class: 'fbr-btn', type: 'button', text: label });
    for (const side of pos.split('-')) button.style[side] = '14px';
    document.body.append(button);
  }

  /**
   * shown：列到第幾則；openAt：開著的那則的發布時間；mark：這次打開之前看到哪裡，比它新的標「新」；
   * more：最下面那顆的狀態（'' | 'loading' | 'failed'）。
   */
  const state = { status: 'loading', releases: [], seen: 0, dead: false, job: null, shown: PAGE, openAt: null, mark: null, more: '' };
  const latest = () => state.releases[0]?.publishedAt || 0;
  const unread = () => state.status === 'ready' && latest() > state.seen;

  function paintDot() {
    document.documentElement.toggleAttribute(UNREAD_ATTR, unread());
    opts.onChange?.({ unread: unread(), latest: state.releases[0] || null });
  }

  const message = (text) => el('p', { class: 'fbr-msg', text });
  function action(text, run) {
    const b = el('button', { class: 'fbr-retry', type: 'button', text });
    b.addEventListener('click', run);
    return b;
  }

  function row(r) {
    const view = releaseView(r, { isNew: r.publishedAt > state.mark, open: r.publishedAt === state.openAt });
    const summary = view.querySelector('summary');
    summary.addEventListener('click', () => {
      // 這時 view 還沒切換。先收起別則；收起的在上面時整列會往上跑，把位置補回來，點的標題才不會跑出畫面
      const top = summary.getBoundingClientRect().top;
      for (const other of body.querySelectorAll('.fbr-rel[open]')) if (other !== view) other.open = false;
      panel.scrollTop += summary.getBoundingClientRect().top - top;
      state.openAt = view.open ? null : r.publishedAt;
    });
    return view;
  }

  function foot() {
    if (state.more === 'failed') return el('div', { class: 'fbr-foot' }, message('現在讀不到更早的公告。'), action('再試一次', showMore));
    if (state.releases.length > state.shown) {
      const b = action(state.more ? '載入中…' : '看更早的公告', showMore);
      b.disabled = !!state.more;
      return el('div', { class: 'fbr-foot' }, b);
    }
    return state.shown > PAGE ? el('div', { class: 'fbr-foot' }, message('已經是最早的公告')) : null;
  }

  function paintBody() {
    if (state.status === 'loading') return body.replaceChildren(message('載入中…'));
    if (state.status === 'failed') return body.replaceChildren(message('現在讀不到更新內容。'), action('再試一次', () => { refresh(); }));
    if (!state.releases.length) return body.replaceChildren(message('還沒有更新公告。'));
    const top = panel.scrollTop;
    body.replaceChildren(...[...state.releases.slice(0, state.shown).map(row), foot()].filter(Boolean));
    panel.scrollTop = top;
  }

  /** 面板開著、內容也讀到了，才算看過。 */
  function showAndMark() {
    paintBody();
    if (!unread()) return;
    state.seen = latest();
    paintDot();
    // 存不進去就下次再亮一次，不打擾使用者
    store.markSeen(state.seen).catch((e) => console.warn('[release-notes] 已讀沒存成功', e?.code || e?.name || 'error'));
  }

  /** 讀 count 則；中途又有人叫讀（重新打開、refresh），舊的那次結果就不用了。 */
  function load(count, done, failed) {
    const job = Promise.all([store.publishedReleases(count), store.lastSeen()]).then(([releases, seen]) => {
      if (state.dead || state.job !== job) return;
      Object.assign(state, { status: 'ready', more: '', releases, seen: Math.max(seen || 0, state.seen) });
      done();
    }, (e) => {
      if (state.dead || state.job !== job) return;
      console.warn('[release-notes] 讀不到公告', e?.code || e?.name || 'error');
      failed();
    });
    state.job = job;
    return job;
  }

  function refresh() {
    Object.assign(state, { status: 'loading', more: '' });
    if (panel.open) paintBody();
    const settle = () => {
      paintDot();
      if (!panel.open) return;
      if (state.status === 'ready') state.mark ??= state.seen;
      showAndMark();
    };
    return load(state.shown + 1, settle, () => { state.status = 'failed'; settle(); });
  }

  /**
   * 從最新的重新讀到更後面，不從上次停的地方接：發布時間換成毫秒會少掉零頭，接著讀可能漏掉一則；
   * 中途有人發布或收回，也不會重複或漏列。
   */
  function showMore() {
    if (state.more === 'loading') return;
    state.more = 'loading';
    paintBody();
    const from = state.shown;
    load(from + PAGE + 1, () => {
      state.shown = from + PAGE;
      showAndMark();
      // 原本那顆按鈕不見了，鍵盤和讀屏的位置移到新的第一則
      body.querySelectorAll('.fbr-rel summary')[from]?.focus({ preventScroll: true });
    }, () => { state.more = 'failed'; paintBody(); });
  }

  /** 每次打開都重讀，從頭開始：頁面開著不動的時候可能又發布了新的。 */
  function open() {
    if (state.dead || panel.open) return;
    Object.assign(state, { shown: PAGE, openAt: null, mark: null });
    panel.showModal();
    panel.scrollTop = 0;
    refresh();
  }
  const close = () => { if (panel.open) panel.close(); };

  const onClick = (e) => {
    if (!opts.trigger || !e.target?.closest?.(opts.trigger)) return;
    e.preventDefault();
    open();
  };
  document.addEventListener('click', onClick);
  button?.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  // 點到面板外面（dialog 的遮罩）就關
  panel.addEventListener('click', (e) => {
    if (e.target !== panel) return;
    const r = panel.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
  });

  refresh();
  return {
    open, close, refresh,
    get unread() { return unread(); },
    destroy() {
      state.dead = true;
      document.removeEventListener('click', onClick);
      for (const n of [style, panel, button]) n?.remove();
      document.documentElement.removeAttribute(UNREAD_ATTR);
    },
  };
}
