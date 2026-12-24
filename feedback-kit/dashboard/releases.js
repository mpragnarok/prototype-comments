/**
 * 檢視頁的「公告」：寫 → 看到成品 → 發布。
 *
 * 目標是第一次打開的人 3 秒就知道要做什麼，所以：
 *   - 還沒有公告就直接打開空白的那一則，不先看一個空列表。
 *   - 填的地方旁邊（手機在下面）就是使用者會看到的樣子，邊打邊變；還沒打字時先放一則範例。
 *   - 「發布」固定在最上面，不用捲到底找，手機鍵盤也不會蓋住。
 *
 * 公告要等網站部署上線才發：先發的話，使用者照著公告找，畫面上還沒有那個東西。
 * 所以發布要按兩下，第二下問的就是「上線了嗎」。
 */
import { RELEASE_KINDS, LIMITS, buildRelease, missingToPublish, parseItems, fmtDate } from '../src/release-format.js';
import { releaseView, releaseStyles } from '../src/release-notes.js';

function h(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat().filter(c => c != null && c !== false));
  return n;
}

/** 一按就填進去的範例。改過才能發布，見 exampleLeft()。 */
export const EXAMPLES = [
  { label: '新功能', title: '可以匯出成 Excel 了', items: [
    { kind: 'new', text: '清單右上角多了「匯出」按鈕' }, { kind: 'new', text: '可以只匯出選起來的幾筆' }] },
  { label: '變好用', title: '清單更好找了', items: [
    { kind: 'better', text: '搜尋變快，打字就有結果' }, { kind: 'better', text: '最近看過的排在最前面' }] },
  { label: '修好問題', title: '存檔的問題修好了', items: [
    { kind: 'fixed', text: '沒填電話也能存檔' }, { kind: 'fixed', text: '手機上「儲存」不會再被蓋住' }] },
];
/** 還沒打字時，預覽裡先放這一則，讓人知道成品長什麼樣子。只是畫出來，不會存。 */
const GHOST = { title: '清單更好找了', items: [
  { kind: 'new', text: '可以用日期找' }, { kind: 'better', text: '搜尋變快了' }, { kind: 'fixed', text: '沒填電話也能存檔' }] };
const EXAMPLE_TEXTS = new Set(EXAMPLES.flatMap(e => [e.title, ...e.items.map(i => i.text)]));
const isExample = (t) => EXAMPLE_TEXTS.has(String(t || '').trim());

export const RELEASE_STYLES = `${releaseStyles()}
.fd [hidden]{display:none!important}
.fd button.btn.primary{background:var(--accent);border-color:var(--accent);color:#fff;font-weight:600}
.fd button.btn[disabled]{opacity:.5;cursor:default}
.fd.rel-open #rel-new{background:#fff;border-color:var(--line);color:var(--ink)}
.fd .rel-wrap{min-height:calc(100vh - 90px)}
.fd .rel-wrap .list,.fd .rel-wrap .detail{max-height:calc(100vh - 90px)}
.fd .rel-wrap .detail{padding:0}
.fd .rel-bar{position:sticky;top:0;z-index:2;background:#fff;border-bottom:1px solid var(--line)}
.fd .rel-actions{display:flex;gap:8px;align-items:center;padding:10px 20px}
.fd .rel-actions .rel-state{margin-right:auto;color:var(--soft);font-size:13.5px}
.fd .rel-actions .btn{min-height:40px;border-radius:20px;white-space:nowrap}
.fd .rel-actions .btn.primary{padding:0 22px;font-size:15px}
.fd .rel-quiet{min-height:40px;padding:0 8px;border:0;background:none;color:var(--soft);font:inherit;font-size:14px;cursor:pointer;white-space:nowrap}
.fd .rel-quiet:hover{color:var(--ink)}
.fd .rel-back{display:none}
.fd .rel-ask{padding:12px 20px 14px;border-top:1px solid var(--line);background:var(--panel)}
.fd .rel-ask p{margin:0 0 10px;font-weight:600}
.fd .rel-ask div{display:flex;gap:8px;flex-wrap:wrap}
.fd .rel-ask .btn{min-height:42px;border-radius:21px}
.fd .rel-msg{margin:0;padding:0 20px 10px;font-size:14px;color:var(--ok)}
.fd .rel-msg:empty{display:none}
.fd .rel-msg.bad{color:var(--bad);font-weight:600}
.fd .rel-cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,360px);gap:32px;padding:20px;max-width:1000px}
.fd .rel-cols h2{margin:0 0 12px;font-size:18px}
.fd .rel-form input,.fd .rel-form select{font:inherit;font-size:16px;color:var(--ink);background:#fff;border:1px solid #d4d4df;border-radius:10px;min-height:44px}
.fd .rel-form input{width:100%;padding:8px 12px}
.fd .rel-form input::placeholder{color:#9b9cab}
.fd .rel-form [data-example]{color:var(--soft);background:#fffaf0;border-color:#ecd9b0}
.fd #rel-title{font-size:18px;font-weight:600}
.fd #rel-title::placeholder{font-weight:400}
.fd .rel-items{list-style:none;margin:10px 0 0;padding:0}
.fd .rel-items li{display:grid;grid-template-columns:78px minmax(0,1fr) auto;gap:6px;align-items:center;margin-bottom:8px}
.fd .rel-items select{width:100%;padding:0 6px;font-size:15px;font-weight:600}
.fd .rel-del{width:36px;height:44px;padding:0;border:0;background:none;color:#8a8b9c;font-size:20px;line-height:1;cursor:pointer}
.fd .rel-del:hover{color:var(--bad)}
.fd .rel-items li:only-child{grid-template-columns:78px minmax(0,1fr)}
.fd .rel-items li:only-child .rel-del{display:none}
.fd .rel-add{min-height:40px;padding:0 4px;border:0;background:none;color:var(--accent);font:inherit;font-weight:600;cursor:pointer}
.fd .rel-samples{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:12px;color:var(--soft);font-size:14px}
.fd .rel-samples .btn{min-height:36px;padding:0 12px}
.fd .rel-more{margin-top:14px;color:var(--soft);font-size:14px}
.fd .rel-more summary{min-height:32px;cursor:pointer}
.fd .rel-look{border:1px solid var(--line);border-radius:16px;padding:14px 20px 4px;box-shadow:0 4px 18px rgba(20,22,60,.07)}
.fd .rel-look .fbr-rel{padding:0 0 12px}
.fd .rel-look.ghost .fbr-rel{opacity:.45}
.fd .rel-cap{display:flex;gap:8px;align-items:center;margin:0 0 8px;color:var(--soft);font-size:14px;font-weight:600}
.fd .rel-cap .pill{font-weight:600;background:#fff4df;color:#8a5a00}
.fd .rel-start{padding:48px 20px;text-align:center}
.fd .rel-start p{margin:0 0 16px;color:var(--soft)}
@media(max-width:1180px){.fd .rel-cols{grid-template-columns:minmax(0,1fr);gap:20px;max-width:620px}}
@media(max-width:860px){
  .fd.rel-open>header{display:none}
  .fd .rel-wrap .list,.fd .rel-wrap .detail{max-height:none;overflow:visible}
  .fd .rel-back{display:inline-block;margin-left:-8px}
  .fd .rel-actions{padding:8px 16px;gap:4px}
  .fd .rel-actions .rel-state{display:none}
  .fd .rel-back{margin-right:auto}
  .fd .rel-cols{padding:16px;gap:18px}
  .fd .rel-ask,.fd .rel-msg{padding-left:16px;padding-right:16px}
}
`;

const why = (e) => (e?.code === 'permission-denied' ? '這個帳號沒有權限，或資料庫規則還沒更新。' : '網路或資料庫出了點問題，內容還在，再試一次。');

export function renderReleases(root, source, { subtitle = '' } = {}) {
  root.classList.add('fd');
  // editing：{ id, status: 'draft' | 'published' }；id 空的是還沒存過的新草稿
  const state = { drafts: [], published: [], editing: null, saved: '', busy: false };

  const list = h('div', { class: 'list' });
  const detail = h('div', { class: 'detail' });
  const wrap = h('div', { class: 'wrap rel-wrap' }, list, detail);
  root.replaceChildren(
    h('header', {}, h('div', {}, h('h1', { text: '公告' }), h('span', { class: 'sub', text: subtitle })),
      h('button', { class: 'btn primary', type: 'button', id: 'rel-new', text: '寫公告', onclick: () => leave(() => edit(null)) })),
    wrap);

  // ─── 表單 ───
  const title = h('input', { id: 'rel-title', type: 'text', 'aria-label': '標題', placeholder: '標題，一句話說重點', autocomplete: 'off', oninput: changed });
  const items = h('ul', { class: 'rel-items' });
  const version = h('input', { id: 'rel-version', type: 'text', 'aria-label': '版本號', placeholder: '例如 2026.12.24', autocomplete: 'off', oninput: changed });
  const more = h('details', { class: 'rel-more' }, h('summary', { text: '加上版本號' }), version);
  const samples = h('div', { class: 'rel-samples' }, h('span', { text: '套用範例' }),
    ...EXAMPLES.map(ex => h('button', { class: 'btn', type: 'button', text: ex.label, onclick: () => {
      fill(ex);   // 不跳去游標：手機鍵盤一彈出來就蓋住下面的成品了
      changed();
    } })));
  const look = h('div', { class: 'rel-look' });
  const lookTag = h('span', { class: 'pill', text: '範例' });
  const bar = h('div', { class: 'rel-actions' });
  const ask = h('div', { class: 'rel-ask', role: 'group' });
  const msg = h('p', { class: 'rel-msg', role: 'status' });

  /** 一格一件事。貼好幾行進來會照行拆開，Enter 開下一格。 */
  function row({ kind = 'new', text = '' } = {}) {
    const input = h('input', { type: 'text', 'aria-label': '更新內容', placeholder: '例如：可以用日期找', autocomplete: 'off', oninput: changed,
      onkeydown: (e) => {
        if (e.isComposing) return;   // 注音、拼音選字的 Enter 不算
        if (e.key === 'Enter') { e.preventDefault(); addRow({ kind: pick.value }, li).focus(); }
        if (e.key === 'Backspace' && !input.value && items.children.length > 1) {
          e.preventDefault();
          const near = li.previousElementSibling || li.nextElementSibling;
          li.remove();
          near.querySelector('input').focus();
          changed();
        }
      },
      onpaste: (e) => {
        const pasted = e.clipboardData?.getData('text') || '';
        if (!/\n/.test(pasted.trim())) return;
        e.preventDefault();
        let at = li;
        for (const it of parseItems(pasted, pick.value)) at = addRow(it, at).closest('li');
        if (!input.value.trim()) li.remove();
        changed();
      } });
    input.value = text;
    const pick = h('select', { 'aria-label': '種類', onchange: changed }, ...RELEASE_KINDS.map(k => h('option', { value: k.id, text: k.label })));
    pick.value = kind;
    const li = h('li', {}, pick, input,
      h('button', { class: 'rel-del', type: 'button', 'aria-label': '拿掉這一件', text: '×', onclick: () => { li.remove(); changed(); } }));
    return li;
  }
  function addRow(it, after) {
    const li = row(it);
    if (after) after.after(li); else items.append(li);
    return li.querySelector('input');
  }
  const rowsNow = () => [...items.children].map(li => ({ kind: li.querySelector('select').value, text: li.querySelector('input').value }));
  const values = () => ({ title: title.value, version: version.value, items: rowsNow() });
  const form = () => buildRelease(values());
  const snapshot = () => JSON.stringify([title.value, version.value, rowsNow().filter(it => it.text.trim())]);
  const dirty = () => !!state.editing && snapshot() !== state.saved;
  const say = (t, bad = false) => { msg.textContent = t; msg.classList.toggle('bad', bad); };
  const fields = () => [title, ...items.querySelectorAll('input')];
  /** 還沒改過的範例。有一格就不能發布：範例是編的，使用者會當真。 */
  const exampleLeft = () => fields().find(f => isExample(f.value));

  function fill(rel) {
    title.value = rel?.title || '';
    version.value = rel?.version || '';
    more.open = !!version.value;
    items.replaceChildren();
    for (const it of rel?.items?.length ? rel.items : [{}]) addRow(it);
  }

  const current = () => {
    const e = state.editing;
    return e && (e.status === 'draft' ? state.drafts : state.published).find(r => r.id === e.id);
  };

  function paintLook() {
    const { data } = form();
    const blank = !fields().some(f => f.value.trim());
    // 套範例只在空白、或整則都還是範例的時候出現，不會蓋掉自己寫的字
    samples.hidden = state.editing?.status !== 'draft' || !fields().every(f => !f.value.trim() || isExample(f.value));
    for (const f of fields()) f.toggleAttribute('data-example', isExample(f.value));
    look.classList.toggle('ghost', blank);
    lookTag.hidden = !blank && !exampleLeft();
    if (!data) return;   // 太長：留著上一個預覽，存的時候會說哪裡太長
    look.replaceChildren(releaseView({ ...(blank ? GHOST : { ...data, title: data.title || '（標題）' }),
      version: data.version, publishedAt: current()?.publishedAt || Date.now() }));
  }
  function changed() { say(''); closeAsk(); paintLook(); paintBar(); }

  // ─── 動作 ───
  function closeAsk() { ask.hidden = true; ask.replaceChildren(); }
  /** 會影響使用者或救不回來的動作，先在畫面上問一句。 */
  function confirm(question, yes, run) {
    say('');
    ask.hidden = false;
    ask.replaceChildren(h('p', { text: question }), h('div', {},
      h('button', { class: 'btn primary', type: 'button', id: 'rel-yes', text: yes, onclick: () => { closeAsk(); run(); } }),
      h('button', { class: 'btn', type: 'button', id: 'rel-no', text: '先不要', onclick: closeAsk })));
    ask.querySelector('#rel-yes').focus();
  }

  /** 沒存的字不能因為點了別的就不見。整則都還是範例的不算，丟掉不可惜。 */
  function leave(go) {
    const own = fields().some(f => f.value.trim() && !isExample(f.value));
    if (!dirty() || (!state.editing.id && !own)) return go();
    confirm('還沒存，要放棄這些修改嗎？', '放棄修改', go);
  }

  /** 按鈕共用：做的時候鎖住，失敗時字留在畫面上。 */
  async function act(run, done) {
    if (state.busy) return;
    state.busy = true;
    for (const b of bar.querySelectorAll('button')) b.disabled = true;
    try {
      await run();
      await load();
      say(done);
    } catch (e) {
      console.error('[releases]', e?.code || e?.name || 'error');
      say(`沒有完成：${why(e)}`, true);
    } finally {
      state.busy = false;
      paintBar();
    }
  }

  function valid(forPublish) {
    const { data, error } = form();
    let problem = error || (forPublish ? missingToPublish(data) : '');
    let where = !data?.title ? title : items.querySelector('input');
    if (!problem && forPublish && exampleLeft()) {
      problem = '這裡還是範例，改成你的內容再發布。';
      where = exampleLeft();
    }
    if (!problem) return data;
    closeAsk();
    say(problem, true);
    if (forPublish) { where.focus(); where.select(); }
    return null;
  }

  async function saveDraft(data) {
    const id = await source.saveDraft(state.editing.id, data);
    state.editing = { id, status: 'draft' };
    state.saved = snapshot();
    return id;
  }
  function publish() {
    const data = valid(true);
    if (data) confirm('新版上線了嗎？發布後使用者馬上看得到。', '上線了，發布', () => act(async () => {
      // 先存草稿再發布：發布那一步失敗，字也還在
      const id = await saveDraft(data);
      await source.publishRelease(id, data);
      state.editing = { id, status: 'published' };
    }, '發布了，使用者看得到了。'));
  }
  const remove = () => confirm('刪掉就找不回來了，確定嗎？', '刪掉', () => act(async () => {
    await source.deleteDraft(state.editing.id);
    edit(undefined);
  }, ''));
  const save = () => { const data = valid(false); if (data) act(() => saveDraft(data), '草稿存好了，使用者還看不到。'); };
  const update = () => {
    const data = valid(true);
    if (data) act(async () => { await source.updateRelease(state.editing.id, data); state.saved = snapshot(); }, '改好了，使用者下次打開就是新的字。');
  };
  function unpublish() {
    const data = valid(false);
    if (data) confirm('收回後使用者就看不到了，會變回草稿。', '收回', () => act(async () => {
      const { id } = state.editing;
      await source.unpublishRelease(id, data);
      state.editing = { id, status: 'draft' };
      state.saved = snapshot();
    }, '收回了，現在是草稿。'));
  }

  function paintBar() {
    if (!state.editing || state.busy) return;
    const isDraft = state.editing.status === 'draft';
    const quiet = (id, text, onclick) => h('button', { class: 'rel-quiet', type: 'button', id, text, onclick });
    const main = (id, text, onclick, disabled) => h('button', { class: 'btn primary', type: 'button', id, text, onclick, disabled });
    bar.replaceChildren(
      h('button', { class: 'rel-quiet rel-back', type: 'button', text: '‹ 返回', onclick: () => leave(() => edit(undefined)) }),
      h('span', { class: 'rel-state', text: isDraft ? '草稿，使用者還看不到' : '已發布' }),
      ...(isDraft ? [
        state.editing.id ? quiet('rel-delete', '刪掉', remove) : '',
        quiet('rel-save', '存草稿', save),
        main('rel-publish', '發布', publish),
      ] : [
        quiet('rel-unpublish', '收回', unpublish),
        main('rel-save', '存修改', update, !dirty()),
      ]));
  }

  /** rel：要編輯的那一則；null 是新草稿；undefined 是都不選。 */
  function edit(rel) {
    closeAsk();
    say('');
    const open = rel !== undefined;
    wrap.classList.toggle('detail-open', open);
    root.classList.toggle('rel-open', open);
    if (!open) {
      state.editing = null;
      detail.replaceChildren(h('p', { class: 'empty', text: '選一則來看，或按「寫公告」' }));
      return drawList();
    }
    state.editing = { id: rel?.id || '', status: rel?.publishedAt ? 'published' : 'draft' };
    fill(rel);
    state.saved = snapshot();
    detail.replaceChildren(
      h('div', { class: 'rel-bar' }, bar, ask, msg),
      h('div', { class: 'rel-cols' },
        h('div', { class: 'rel-form' }, h('h2', { text: '這次更新了什麼？' }), title, items,
          h('button', { class: 'rel-add', type: 'button', id: 'rel-add', text: '＋ 再加一件', onclick: () => {
            if (items.children.length >= LIMITS.items) return say(`一則公告最多 ${LIMITS.items} 件事。`, true);
            addRow({ kind: rowsNow().at(-1)?.kind }).focus();
            changed();
          } }), samples, more),
        h('div', {}, h('p', { class: 'rel-cap' }, '使用者會看到', lookTag), look)));
    detail.scrollTop = 0;
    paintLook();
    paintBar();
    drawList();
  }

  function drawList() {
    const line = (r) => h('button', { class: 'row', type: 'button',
      'aria-current': String(state.editing?.id === r.id), onclick: () => { if (state.editing?.id !== r.id) leave(() => edit(r)); } },
    h('div', { class: 'top' },
      h('span', { class: `pill ${r.publishedAt ? 'st-done' : 'st-doing'}`, text: r.publishedAt ? '已發布' : '草稿' }),
      h('span', { text: [fmtDate(r.publishedAt || r.updatedAt), r.version].filter(Boolean).join(' · ') })),
    h('div', { class: 'body', text: r.title || '（還沒寫標題）' }));
    const all = [...state.drafts, ...state.published];
    list.replaceChildren(...(all.length ? all.map(line) : [h('div', { class: 'rel-start' },
      h('p', { text: '還沒有公告' }),
      state.editing ? null : h('button', { class: 'btn primary', type: 'button', text: '寫第一則', onclick: () => edit(null) }))]));
  }

  async function load() {
    const { drafts, published } = await source.listReleases();
    Object.assign(state, { drafts, published });
    drawList();
  }

  edit(undefined);
  list.replaceChildren(h('p', { class: 'empty', text: '載入中…' }));
  load().then(() => {
    if (!state.editing && !state.drafts.length && !state.published.length) edit(null);
  }).catch((e) => {
    console.error('[releases]', e?.code || e?.name || 'error');
    list.replaceChildren(h('p', { class: 'empty', text: `讀不到公告：${why(e)}` }));
  });
  globalThis.addEventListener?.('beforeunload', (e) => { if (root.isConnected && dirty()) e.preventDefault(); });
  return { dirty };
}
