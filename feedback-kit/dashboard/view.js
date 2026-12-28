/**
 * 回饋檢視頁的畫面。資料從哪來由呼叫端決定（source），這裡只負責畫：
 *
 *   source = {
 *     list(): Promise<Item[]>            // 新的在前
 *     shot(id): Promise<{img,w,h}|null>  // 點進去才載入截圖
 *     update(id, patch): Promise<void>   // 改狀態、寫處理備註
 *   }
 *
 * 所有來自回饋的字一律用 textContent 放進畫面：回饋是匿名寫入的，
 * 有人在留言裡寫 <script> 也只會被當成字。
 */

export const STATUSES = [
  { id: 'new', label: '新的' },
  { id: 'doing', label: '處理中' },
  { id: 'done', label: '已完成' },
  { id: 'wontfix', label: '不處理' },
];
export const KIND_LABEL = { bug: '壞了／不能用', idea: '希望可以這樣', other: '其他想法' };

const pad = (n) => String(n).padStart(2, '0');
function toDate(v) {
  if (!v) return null;
  if (typeof v.toDate === 'function') return v.toDate();
  if (typeof v === 'number' || typeof v === 'string') return new Date(v);
  if (typeof v.seconds === 'number') return new Date(v.seconds * 1000);
  return null;
}
export function fmtTime(v) {
  const d = toDate(v);
  if (!d || Number.isNaN(+d)) return '';
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function ago(t, sentAt) {
  const s = Math.max(0, Math.round((sentAt - t) / 1000));
  if (s < 60) return `送出前 ${s} 秒`;
  const m = Math.round(s / 60);
  return m < 60 ? `送出前 ${m} 分鐘` : `送出前 ${Math.round(m / 60)} 小時`;
}

function h(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) n.append(c);
  return n;
}

export function envLine(env = {}) {
  const os = [env.os, env.osVersion].filter(Boolean).join(' ');
  const br = [env.browser, env.browserVersion].filter(Boolean).join(' ');
  const app = env.inApp ? `（${env.inApp} 內建瀏覽器）` : '';
  const dev = { mobile: '手機', tablet: '平板', desktop: '電腦' }[env.device] || '';
  return [dev, os, br + app].filter(Boolean).join(' · ');
}

export const STYLES = `
.fd{--ink:#1d1f3d;--soft:#6b6c80;--line:#e4e4ec;--bg:#fff;--panel:#f7f7fa;--accent:#2b2d7c;--bad:#b4232a;--ok:#1b7a4b;
  color:var(--ink);background:var(--bg);font:15px/1.55 system-ui,-apple-system,"PingFang TC","Noto Sans TC",sans-serif;min-height:100vh}
.fd *{box-sizing:border-box;min-width:0}
.fd header{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;padding:16px 20px;border-bottom:1px solid var(--line)}
.fd header h1{margin:0;font-size:20px;font-weight:700}
.fd header .sub{color:var(--soft);font-size:13.5px}
.fd .bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:12px 20px;border-bottom:1px solid var(--line)}
.fd .tabs{display:flex;gap:4px;flex-wrap:wrap}
.fd .tab{min-height:36px;padding:0 12px;border:1px solid var(--line);border-radius:18px;background:#fff;color:var(--ink);font:inherit;font-size:14px;cursor:pointer}
.fd .tab[aria-pressed=true]{border-color:var(--accent);color:var(--accent);font-weight:700;background:#2b2d7c0d}
.fd select,.fd input[type=search],.fd textarea{font:inherit;font-size:16px;color:var(--ink);background:#fff;border:1px solid var(--line);border-radius:10px;padding:7px 10px}
.fd input[type=search]{flex:1;min-width:160px}
.fd .wrap{display:grid;grid-template-columns:minmax(0,380px) minmax(0,1fr);min-height:calc(100vh - 140px)}
@media(max-width:860px){.fd .wrap{grid-template-columns:minmax(0,1fr)}.fd .wrap.detail-open .list{display:none}.fd .wrap:not(.detail-open) .detail{display:none}}
.fd .list{border-right:1px solid var(--line);overflow:auto;max-height:calc(100vh - 140px)}
@media(max-width:860px){.fd .list{max-height:none;border-right:0}}
.fd .row{display:block;width:100%;text-align:left;padding:12px 20px;border:0;border-bottom:1px solid var(--line);background:#fff;font:inherit;color:inherit;cursor:pointer}
.fd .row:hover{background:var(--panel)}
.fd .row[aria-current=true]{background:#2b2d7c0d;box-shadow:inset 3px 0 0 var(--accent)}
.fd .row .top{display:flex;gap:8px;align-items:center;font-size:12.5px;color:var(--soft)}
.fd .row .body{margin-top:3px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.fd .pill{display:inline-block;padding:1px 8px;border-radius:10px;font-size:12px;font-weight:600;background:var(--panel);color:var(--soft)}
.fd .pill.bug{background:#fbeaea;color:var(--bad)}
.fd .pill.idea{background:#2b2d7c12;color:var(--accent)}
.fd .pill.st-done{background:#e5f3ec;color:var(--ok)}
.fd .pill.st-doing{background:#fff4df;color:#8a5a00}
.fd .dot{width:7px;height:7px;border-radius:50%;background:var(--bad);display:inline-block}
.fd .detail{padding:20px;overflow:auto;max-height:calc(100vh - 140px)}
@media(max-width:860px){.fd .detail{max-height:none}}
.fd .back{display:none}
@media(max-width:860px){.fd .back{display:inline-flex}}
.fd h2{margin:0 0 6px;font-size:22px;line-height:1.3;font-weight:700;white-space:pre-wrap;overflow-wrap:anywhere}
.fd h3{margin:24px 0 8px;font-size:14px;font-weight:700;color:var(--soft)}
.fd .meta{color:var(--soft);font-size:13.5px}
.fd .status{display:flex;flex-wrap:wrap;gap:6px;margin:14px 0 6px}
.fd .shotwrap{position:relative;display:inline-block;max-width:100%;border:1px solid var(--line);border-radius:10px;overflow:hidden;background:var(--panel)}
.fd .shotwrap img{display:block;max-width:100%;height:auto}
.fd .shotwrap .rect{position:absolute;border:2px solid #e0115f;border-radius:3px;pointer-events:none}
.fd .shotwrap .pin{position:absolute;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;background:#e0115f;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35)}
.fd .empty{padding:40px 20px;color:var(--soft);text-align:center}
.fd table{width:100%;border-collapse:collapse;font-size:13.5px}
.fd th,.fd td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--line);vertical-align:top}
.fd th{color:var(--soft);font-weight:600}
.fd td.url{font-family:ui-monospace,Menlo,monospace;font-size:12.5px;overflow-wrap:anywhere}
.fd tr.fail td{color:var(--bad)}
.fd .scroll{overflow-x:auto}
.fd ol.trail{margin:0;padding:0;list-style:none;border-left:2px solid var(--line)}
.fd ol.trail li{position:relative;padding:4px 0 8px 14px;font-size:13.5px}
.fd ol.trail li::before{content:"";position:absolute;left:-5px;top:10px;width:8px;height:8px;border-radius:50%;background:#c9c9d6}
.fd ol.trail li.nav::before{background:var(--accent)}
.fd ol.trail .when{color:var(--soft);font-size:12px}
.fd ol.trail code{font-size:12.5px;overflow-wrap:anywhere}
.fd dl.env{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:4px 14px;margin:0;font-size:13.5px}
.fd dl.env dt{color:var(--soft)}
.fd dl.env dd{margin:0;overflow-wrap:anywhere}
.fd .errs li{color:var(--bad);font-size:13.5px;overflow-wrap:anywhere}
.fd .note-saved{color:var(--ok);font-size:12.5px;margin-left:8px}
.fd button.btn{min-height:36px;padding:0 14px;border-radius:18px;border:1px solid var(--line);background:#fff;color:var(--ink);font:inherit;font-size:14px;cursor:pointer}
.fd button:focus-visible,.fd select:focus-visible,.fd input:focus-visible,.fd textarea:focus-visible{outline:3px solid #2b2d7c44;outline-offset:1px}
`;

export function renderDashboard(root, source, { title = '回饋', subtitle = '' } = {}) {
  root.classList.add('fd');
  const state = { items: [], filter: 'open', page: '', device: '', q: '', current: null };

  const sub = h('span', { class: 'sub', text: subtitle });
  const count = h('span', { class: 'sub' });
  const tabs = h('div', { class: 'tabs', role: 'group', 'aria-label': '狀態' });
  const TAB_DEFS = [['open', '待處理'], ['new', '新的'], ['doing', '處理中'], ['done', '已完成'], ['all', '全部']];
  for (const [id, label] of TAB_DEFS) {
    tabs.append(h('button', { class: 'tab', type: 'button', 'data-f': id, text: label,
      onclick: () => { state.filter = id; draw(); } }));
  }
  const pageSel = h('select', { 'aria-label': '頁面', onchange: (e) => { state.page = e.target.value; draw(); } });
  const devSel = h('select', { 'aria-label': '裝置', onchange: (e) => { state.device = e.target.value; draw(); } },
    h('option', { value: '', text: '所有裝置' }), h('option', { value: 'mobile', text: '手機' }),
    h('option', { value: 'tablet', text: '平板' }), h('option', { value: 'desktop', text: '電腦' }));
  const search = h('input', { type: 'search', placeholder: '搜尋回饋內容', 'aria-label': '搜尋',
    oninput: (e) => { state.q = e.target.value.trim(); draw(); } });
  const reload = h('button', { class: 'btn', type: 'button', text: '重新整理', onclick: () => load() });
  const list = h('div', { class: 'list' });
  const detail = h('div', { class: 'detail' });
  const wrap = h('div', { class: 'wrap' }, list, detail);
  root.replaceChildren(
    h('header', {}, h('div', {}, h('h1', { text: title }), sub), h('div', {}, count, ' ', reload)),
    h('div', { class: 'bar' }, tabs, pageSel, devSel, search),
    wrap);

  function visible() {
    return state.items.filter((it) => {
      const st = it.status || 'new';
      if (state.filter === 'open' && (st === 'done' || st === 'wontfix')) return false;
      if (!['open', 'all'].includes(state.filter) && st !== state.filter) return false;
      if (state.page && it.page !== state.page) return false;
      if (state.device && it.env?.device !== state.device) return false;
      if (state.q) {
        const hay = `${it.body || ''} ${it.reporter || ''} ${it.target?.text || ''} ${it.note || ''}`.toLowerCase();
        if (!hay.includes(state.q.toLowerCase())) return false;
      }
      return true;
    });
  }

  function drawFilters() {
    for (const b of tabs.children) b.setAttribute('aria-pressed', String(b.dataset.f === state.filter));
    const pages = [...new Set(state.items.map(it => it.page).filter(Boolean))].sort();
    const keep = state.page;
    pageSel.replaceChildren(h('option', { value: '', text: '所有頁面' }), ...pages.map(p => h('option', { value: p, text: p })));
    pageSel.value = pages.includes(keep) ? keep : '';
    state.page = pageSel.value;
  }

  function draw() {
    drawFilters();
    const rows = visible();
    const open = state.items.filter(it => !['done', 'wontfix'].includes(it.status || 'new')).length;
    count.textContent = `${open} 則待處理，共 ${state.items.length} 則`;
    if (!rows.length) {
      list.replaceChildren(h('p', { class: 'empty', text: state.items.length ? '沒有符合條件的回饋' : '還沒有回饋' }));
    } else {
      list.replaceChildren(...rows.map((it) => {
        const failed = (it.network || []).some(n => !n.ok) || (it.errors || []).length > 0;
        const st = STATUSES.find(s => s.id === (it.status || 'new'));
        return h('button', { class: 'row', type: 'button', 'aria-current': String(state.current === it.id),
          onclick: () => select(it.id) },
          h('div', { class: 'top' },
            h('span', { class: `pill ${it.kind || 'other'}`, text: KIND_LABEL[it.kind] || '其他想法' }),
            st.id !== 'new' ? h('span', { class: `pill st-${st.id}`, text: st.label }) : null,
            failed ? h('span', { class: 'dot', title: '有連線失敗或錯誤訊息' }) : null,
            h('span', { text: fmtTime(it.createdAt) }),
            h('span', { text: it.page || '' })),
          h('div', { class: 'body', text: it.body || '' }));
      }));
    }
    if (state.current && !state.items.some(it => it.id === state.current)) state.current = null;
    if (!state.current) {
      wrap.classList.remove('detail-open');
      detail.replaceChildren(h('p', { class: 'empty', text: rows.length ? '選一則回饋來看詳細內容' : '' }));
    }
  }

  async function select(id) {
    state.current = id;
    draw();
    const it = state.items.find(x => x.id === id);
    if (!it) return;
    wrap.classList.add('detail-open');
    detail.replaceChildren(...detailView(it));
    detail.scrollTop = 0;
    if (it.hasShot) {
      const slot = detail.querySelector('[data-slot=shot]');
      try {
        const shot = await source.shot(id);
        if (state.current !== id) return;
        slot.replaceChildren(shot ? shotView(shot, it) : h('p', { class: 'meta', text: '截圖沒有存成功。' }));
      } catch (error) {
        slot.replaceChildren(h('p', { class: 'meta', text: '截圖載入失敗，重新整理再試一次。' }));
      }
    }
  }

  function shotView(shot, it) {
    const box = h('div', { class: 'shotwrap' }, h('img', { src: shot.img, alt: '使用者送出時的畫面（病人資料已遮蔽）' }));
    const t = it.target;
    if (t && t.viewport && t.viewport.w) {
      const pct = (v, total) => `${(v / total) * 100}%`;
      if (t.rect) {
        box.append(h('div', { class: 'rect', style:
          `left:${pct(t.rect.x, t.viewport.w)};top:${pct(t.rect.y, t.viewport.h)};width:${pct(t.rect.w, t.viewport.w)};height:${pct(t.rect.h, t.viewport.h)}` }));
      }
      if (t.click) box.append(h('div', { class: 'pin', style: `left:${pct(t.click.x, t.viewport.w)};top:${pct(t.click.y, t.viewport.h)}` }));
    }
    return box;
  }

  function detailView(it) {
    const sentAt = it.sentAt || toDate(it.createdAt)?.getTime() || Date.now();
    const statusBox = h('div', { class: 'status', role: 'group', 'aria-label': '處理狀態' });
    for (const s of STATUSES) {
      statusBox.append(h('button', { class: 'tab', type: 'button', text: s.label,
        'aria-pressed': String((it.status || 'new') === s.id),
        onclick: async () => {
          await source.update(it.id, { status: s.id });
          it.status = s.id;
          select(it.id);
        } }));
    }
    const saved = h('span', { class: 'note-saved' });
    const note = h('textarea', { rows: '2', style: 'width:100%', placeholder: '處理備註（只有你看得到）',
      onchange: async (e) => {
        await source.update(it.id, { note: e.target.value });
        it.note = e.target.value;
        saved.textContent = '已存';
      } });
    note.value = it.note || '';

    const net = it.network || [];
    const failed = net.filter(n => !n.ok);
    const errs = it.errors || [];
    const env = it.env || {};
    const t = it.target;

    return [
      h('button', { class: 'btn back', type: 'button', text: '← 回到列表',
        onclick: () => { state.current = null; draw(); } }),
      h('div', { class: 'top meta' },
        h('span', { class: `pill ${it.kind || 'other'}`, text: KIND_LABEL[it.kind] || '其他想法' }), ' ',
        `${fmtTime(it.createdAt)} · ${it.reporter || '未署名'} · ${it.page || ''}`),
      h('h2', { text: it.body || '' }),
      t ? h('p', { class: 'meta', text: `點的位置：${t.text ? `「${t.text.slice(0, 80)}」` : t.tag || ''}` }) : h('p', { class: 'meta', text: '沒有指定位置' }),
      statusBox, note, saved,
      it.hasShot ? h('div', {}, h('h3', { text: '當時的畫面' }), h('div', { 'data-slot': 'shot' }, h('p', { class: 'meta', text: '載入中…' }))) : null,
      h('h3', { text: `操作步驟（最近 ${(it.trail || []).length} 步）` }),
      (it.trail || []).length
        ? h('ol', { class: 'trail' }, ...(it.trail || []).map(s => h('li', { class: s.type },
          h('div', { class: 'when', text: `${ago(s.t, sentAt)} · ${{ click: '點擊', nav: '換頁', input: '輸入' }[s.type] || s.type}` }),
          h('code', { text: s.target || '' }), s.text ? ` ${s.text}` : '')))
        : h('p', { class: 'meta', text: '沒有紀錄' }),
      h('h3', { text: `連線紀錄（${net.length} 筆${failed.length ? `，${failed.length} 筆失敗` : ''}）` }),
      net.length ? h('div', { class: 'scroll' }, h('table', {},
        h('thead', {}, h('tr', {}, h('th', { text: '時間' }), h('th', { text: '方法' }), h('th', { text: '網址' }), h('th', { text: '狀態' }), h('th', { text: '耗時' }))),
        h('tbody', {}, ...net.slice().reverse().map(n => h('tr', { class: n.ok ? '' : 'fail' },
          h('td', { text: ago(n.t, sentAt) }), h('td', { text: n.method }), h('td', { class: 'url', text: n.url }),
          h('td', { text: n.status ? String(n.status) : (n.error || '失敗') }), h('td', { text: `${n.ms} ms` }))))))
        : h('p', { class: 'meta', text: '沒有紀錄' }),
      errs.length ? h('div', {}, h('h3', { text: `錯誤訊息（${errs.length}）` }),
        h('ul', { class: 'errs' }, ...errs.map(e => h('li', { text: `${ago(e.t, sentAt)}：${e.message}${e.where ? `（${e.where}）` : ''}` })))) : null,
      h('h3', { text: '裝置與瀏覽器' }),
      h('dl', { class: 'env' },
        ...[['裝置', envLine(env)], ['畫面', env.viewport ? `${env.viewport.w}×${env.viewport.h}（螢幕 ${env.screen?.w}×${env.screen?.h}，${env.dpr}x）` : ''],
          ['語言／時區', [env.lang, env.tz].filter(Boolean).join(' · ')], ['網址', it.url || env.url],
          ['網路', env.online === false ? '離線' : '連線中'], ['版本', [it.app?.version, it.app?.kit && `掛件 ${it.app.kit}`].filter(Boolean).join(' · ')],
          ['UA', env.ua]].filter(([, v]) => v).flatMap(([k, v]) => [h('dt', { text: k }), h('dd', { text: v })])),
    ];
  }

  async function load() {
    list.replaceChildren(h('p', { class: 'empty', text: '載入中…' }));
    try {
      state.items = await source.list();
      draw();
      if (state.current) select(state.current);
    } catch (error) {
      console.error(error);
      list.replaceChildren(h('p', { class: 'empty', text: error?.code === 'permission-denied'
        ? '這個帳號沒有權限看回饋。' : '讀不到回饋，重新整理再試一次。' }));
    }
  }

  load();
  return { reload: load };
}
