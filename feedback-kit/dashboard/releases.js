/**
 * 檢視頁的「公告」：寫草稿 → 看預覽 → 發布。
 *
 * 公告要等網站部署上線才發：先發的話，使用者照著公告找，畫面上還沒有那個東西。
 * 所以發布要按兩下，第二下問的就是「上線了嗎」。
 */
import { buildRelease, missingToPublish, itemsToText, fmtDate } from '../src/release-format.js';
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

export const RELEASE_STYLES = `${releaseStyles()}
.fd .rel-edit label{display:block;margin:14px 0 4px;font-size:13px;font-weight:600;color:var(--soft)}
.fd .rel-edit input,.fd .rel-edit textarea{width:100%;font:inherit;font-size:16px;color:var(--ink);background:#fff;border:1px solid var(--line);border-radius:10px;padding:8px 10px}
.fd .rel-edit textarea{min-height:170px;resize:vertical;line-height:1.7}
.fd .rel-edit .hint{margin:4px 0 0;color:var(--soft);font-size:12.5px}
.fd .rel-preview{margin-top:20px;max-width:400px;padding:14px 20px 4px;border:1px solid var(--line);border-radius:12px}
.fd .rel-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:18px}
.fd .rel-ask{margin-top:14px;padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--panel)}
.fd .rel-ask p{margin:0 0 10px}
.fd .rel-ask .rel-actions{margin-top:0}
.fd button.btn.primary{background:var(--accent);border-color:var(--accent);color:#fff}
.fd button.btn[disabled]{opacity:.5;cursor:default}
.fd .rel-msg{min-height:1.5em;margin:10px 0 0;font-size:14px;color:var(--ok)}
.fd .rel-msg.bad{color:var(--bad)}
`;

const why = (e) => (e?.code === 'permission-denied' ? '這個帳號沒有權限，或資料庫規則還沒更新。' : '網路或資料庫出了點問題，內容還在，再試一次。');

export function renderReleases(root, source, { subtitle = '' } = {}) {
  root.classList.add('fd');
  // editing：{ id, status: 'draft' | 'published' }；id 空的是還沒存過的新草稿
  const state = { drafts: [], published: [], editing: null, saved: '', busy: false };

  const list = h('div', { class: 'list' });
  const detail = h('div', { class: 'detail' });
  const wrap = h('div', { class: 'wrap' }, list, detail);
  root.replaceChildren(
    h('header', {}, h('div', {}, h('h1', { text: '公告' }), h('span', { class: 'sub', text: subtitle })),
      h('button', { class: 'btn primary', type: 'button', id: 'rel-new', text: '寫一則新的', onclick: () => leave(() => edit(null)) })),
    wrap);

  const title = h('input', { id: 'rel-title', type: 'text', placeholder: '例如：清單更好找了' });
  const version = h('input', { id: 'rel-version', type: 'text', placeholder: '可以不填，例如 2026.12.24' });
  const text = h('textarea', { id: 'rel-text', placeholder: '新增：清單可以選日期\n改進：匯出變快了，不用等\n修好：沒填電話也能存檔' });
  const preview = h('div', { class: 'rel-preview', 'aria-label': '預覽' });
  const ask = h('div', { class: 'rel-ask', role: 'group' });
  const actions = h('div', { class: 'rel-actions' });
  const msg = h('p', { class: 'rel-msg', role: 'status' });
  const snapshot = () => JSON.stringify([title.value, version.value, text.value]);
  const dirty = () => !!state.editing && snapshot() !== state.saved;
  const say = (t, bad = false) => { msg.textContent = t; msg.classList.toggle('bad', bad); };
  const form = () => buildRelease({ title: title.value, version: version.value, text: text.value });

  function paintPreview() {
    const { data } = form();
    if (!data) return;   // 太長：留著上一個預覽，存的時候會說哪裡太長
    preview.replaceChildren(releaseView({ ...data, title: data.title || '（還沒寫標題）',
      publishedAt: current()?.publishedAt || Date.now() }));
  }
  for (const f of [title, version, text]) f.addEventListener('input', () => { say(''); closeAsk(); paintPreview(); });

  const current = () => {
    const e = state.editing;
    return e && (e.status === 'draft' ? state.drafts : state.published).find(r => r.id === e.id);
  };

  function closeAsk() { ask.hidden = true; ask.replaceChildren(); }
  /** 會影響使用者或救不回來的動作，先在畫面上問一句。 */
  function confirm(question, yes, run) {
    ask.hidden = false;
    ask.replaceChildren(h('p', { text: question }), h('div', { class: 'rel-actions' },
      h('button', { class: 'btn primary', type: 'button', id: 'rel-yes', text: yes, onclick: () => { closeAsk(); run(); } }),
      h('button', { class: 'btn', type: 'button', text: '先不要', onclick: closeAsk })));
    ask.querySelector('#rel-yes').focus();
  }

  /** 沒存的字不能因為點了別的就不見。 */
  function leave(go) {
    if (!dirty()) return go();
    confirm('這一則有還沒存的修改，要放棄嗎？', '放棄修改', go);
    ask.scrollIntoView?.({ block: 'nearest' });
  }

  /** 按鈕共用：做的時候鎖住，失敗時字留在畫面上。 */
  async function act(run, done) {
    if (state.busy) return;
    state.busy = true;
    for (const b of actions.querySelectorAll('button')) b.disabled = true;
    try {
      await run();
      await load();
      say(done);
    } catch (e) {
      console.error('[releases]', e?.code || e?.name || 'error');
      say(`沒有完成：${why(e)}`, true);
    } finally {
      state.busy = false;
      paintActions();
    }
  }

  function valid(forPublish) {
    const { data, error } = form();
    const problem = error || (forPublish ? missingToPublish(data) : '');
    if (problem) { say(problem, true); return null; }
    return data;
  }

  async function saveDraft(data) {
    const id = await source.saveDraft(state.editing.id, data);
    state.editing = { id, status: 'draft' };
    state.saved = snapshot();
    return id;
  }

  function paintActions() {
    if (!state.editing) return;
    const isDraft = state.editing.status === 'draft';
    const btn = (id, label, onclick, primary) => h('button', { class: `btn${primary ? ' primary' : ''}`, type: 'button', id, text: label, onclick });
    actions.replaceChildren(...(isDraft ? [
      btn('rel-publish', '發布', () => {
        const data = valid(true);
        if (data) confirm('新版已經部署上線了嗎？發布後，使用者就會看到這一則。', '已經上線，發布', () => act(async () => {
          // 先存草稿再發布：發布那一步失敗，字也還在
          const id = await saveDraft(data);
          await source.publishRelease(id, data);
          state.editing = { id, status: 'published' };
        }, '發布了。'));
      }, true),
      btn('rel-save', '存草稿', () => { const data = valid(false); if (data) act(() => saveDraft(data), '草稿存好了。'); }),
      state.editing.id ? btn('rel-delete', '刪掉草稿', () => confirm('刪掉就找不回來了，確定嗎？', '刪掉', () => act(async () => {
        await source.deleteDraft(state.editing.id);
        edit(undefined);
      }, ''))) : null,
    ] : [
      btn('rel-save', '存修改', () => {
        const data = valid(true);
        if (data) act(async () => { await source.updateRelease(state.editing.id, data); state.saved = snapshot(); }, '改好了，使用者下次打開就是新的字。');
      }, true),
      btn('rel-unpublish', '收回', () => {
        const data = valid(false);
        if (data) confirm('收回後使用者就看不到了，會變回草稿。之後再發布，大家的小圓點會再亮一次。', '收回', () => act(async () => {
          const { id } = state.editing;
          await source.unpublishRelease(id, data);
          state.editing = { id, status: 'draft' };
          state.saved = snapshot();
        }, '收回了，現在是草稿。'));
      }),
    ]).filter(Boolean));
  }

  /** rel：要編輯的那一則；null 是新草稿；undefined 是都不選。 */
  function edit(rel) {
    closeAsk();
    say('');
    if (rel === undefined) {
      state.editing = null;
      wrap.classList.remove('detail-open');
      detail.replaceChildren(h('p', { class: 'empty', text: '選一則來看，或寫一則新的' }));
      return drawList();
    }
    state.editing = { id: rel?.id || '', status: rel?.publishedAt ? 'published' : 'draft' };
    title.value = rel?.title || '';
    version.value = rel?.version || '';
    text.value = itemsToText(rel?.items);
    state.saved = snapshot();
    detail.replaceChildren(
      h('button', { class: 'btn back', type: 'button', text: '← 回到列表', onclick: () => leave(() => edit(undefined)) }),
      h('div', { class: 'rel-edit' },
        h('label', { for: 'rel-title', text: '標題' }), title,
        h('label', { for: 'rel-text', text: '更新了什麼' }), text,
        h('p', { class: 'hint', text: '一行一件事，開頭寫「新增：」「改進：」或「修好：」。用使用者看得懂的話，不要寫到客戶或病人的資料。' }),
        h('label', { for: 'rel-version', text: '版本' }), version),
      h('h3', { text: '使用者會看到' }), preview, actions, ask, msg);
    wrap.classList.add('detail-open');
    detail.scrollTop = 0;
    paintPreview();
    paintActions();
    drawList();
  }

  function drawList() {
    const row = (r) => h('button', { class: 'row', type: 'button',
      'aria-current': String(state.editing?.id === r.id), onclick: () => { if (state.editing?.id !== r.id) leave(() => edit(r)); } },
    h('div', { class: 'top' },
      h('span', { class: `pill ${r.publishedAt ? 'st-done' : 'st-doing'}`, text: r.publishedAt ? '已發布' : '草稿' }),
      h('span', { text: [fmtDate(r.publishedAt || r.updatedAt), r.version].filter(Boolean).join(' · ') })),
    h('div', { class: 'body', text: r.title || '（還沒寫標題）' }));
    const all = [...state.drafts, ...state.published];
    list.replaceChildren(...(all.length ? all.map(row) : [h('p', { class: 'empty', text: '還沒有公告' })]));
  }

  async function load() {
    const { drafts, published } = await source.listReleases();
    Object.assign(state, { drafts, published });
    drawList();
  }

  edit(undefined);
  list.replaceChildren(h('p', { class: 'empty', text: '載入中…' }));
  load().catch((e) => {
    console.error('[releases]', e?.code || e?.name || 'error');
    list.replaceChildren(h('p', { class: 'empty', text: `讀不到公告：${why(e)}` }));
  });
  globalThis.addEventListener?.('beforeunload', (e) => { if (root.isConnected && dirty()) e.preventDefault(); });
  return { dirty };
}
