/**
 * draw/agent-log — AI 訊息紀錄：框號、紀錄分頁、框旁的話、已處理綠勾、狀態列。
 *
 * consumer 呼叫 api.setAgentLog 之後才長出任何介面；沒呼叫的頁面行為不變。
 * 訊息內容一律用 textContent：AI 的話不能注入原頁。
 *
 * host 由 initDrawLayer 提供 → 這裡不碰它的 state，只吃 render 時傳進來的快照。
 */
import { drawHtmlEl } from './dom.js';

const AGENT_STALE_MS = 10 * 60 * 1000;
const AGENT_STEPS = [
  { s: 'draw', label: '你畫', title: '輪到你：畫標註', path: 'M4 20l4-1 11-11-3-3L5 16z' },
  { s: 'got', label: '收到', title: 'AI 收到了', path: 'M4 13l5 5L20 7' },
  { s: 'work', label: '在改', title: 'AI 正在改', path: 'M12 3a9 9 0 1 0 9 9' },
  { s: 'look', label: '請看', title: '輪到你：改好了，請看', path: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z' },
];
const AGENT_CHAT_PATH = 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z';
const agIcon = (d, size) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

function agEl(tag, cls, text) {
  const node = drawHtmlEl(tag, cls);
  if (text != null) node.textContent = text;
  return node;
}
function agButton(cls, text, onClick) {
  const b = agEl('button', cls, text);
  b.type = 'button';
  b.onclick = onClick;
  return b;
}
const agReadJson = (storage, key, fallback) => {
  try { return JSON.parse(storage.getItem(key)) || fallback; } catch (_) { return fallback; }
};
const agWriteJson = (storage, key, value) => {
  try { storage.setItem(key, JSON.stringify(value)); } catch (_) { /* 配額或隱私模式：只是少了跨重整的記憶 */ }
};

// ── 框號 ──────────────────────────────────────────────────────────────────────
// 新框的號碼寫在物件的 n 上。舊框沒有 n：畫面上補一個，只記在本機對照表，不寫回標註檔。
// high 只增不減，刪掉的號碼不回收。對照表也讓「框已刪除」的訊息還顯示得出原本的號碼。
function createAgentNumbers(storage, projectId) {
  const key = 'pc-draw-n:' + projectId;
  let mem = { high: 0, ids: {} };
  const load = () => (storage ? agReadJson(storage, key, mem) : mem);
  const save = (v) => { mem = v; if (storage) agWriteJson(storage, key, v); };
  return {
    register(objects) {
      const v = load();
      let changed = false;
      const set = (id, n) => { if (v.ids[id] !== n) { v.ids[id] = n; changed = true; } if (n > v.high) { v.high = n; changed = true; } };
      objects.forEach((o) => { if (o.n != null) set(o.id, o.n); });
      objects.forEach((o) => { if (o.n == null && v.ids[o.id] == null) set(o.id, v.high + 1); });
      if (changed) save(v);
    },
    of: (o) => o.n ?? load().ids[o.id],
    ofId: (id) => load().ids[id],
    // 給一個新框。複製出來的框帶著別人的號碼 → 重給。
    assign(obj, objects) {
      this.register(objects);
      if (obj.n != null && !objects.some((o) => o.id !== obj.id && this.of(o) === obj.n)) return;
      const v = load();
      v.high += 1;
      obj.n = v.high;
      v.ids[obj.id] = obj.n;
      save(v);
    },
  };
}

export function createAgentLog({ host, drawer, projectId, storage, openPanel, requestRender }) {
  const numbers = createAgentNumbers(storage, projectId);
  const seenKey = 'pc-agent-seen:' + projectId;
  const st = {
    enabled: false, entries: [], resolved: new Set(), status: null, offline: false, showResolved: false,
    pane: 'ai', pending: 0, glow: new Set(), openedAsks: new Set(), conflicts: new Set(), handlers: {},
    objects: [], noteIds: new Set(),
  };
  let seenMemory = 0;
  const seen = () => Math.max(seenMemory, storage ? Number(storage.getItem(seenKey)) || 0 : 0);
  let ui = null, timer = null, listSig = null;

  const lastSeq = () => st.entries.reduce((m, e) => Math.max(m, e.seq || 0), 0);
  const unread = () => st.entries.filter((e) => (e.seq || 0) > seen()).length;
  const openAsk = () => st.entries.find((e) => e.kind === 'ask' && e.chosen == null);

  function markRead() {
    seenMemory = lastSeq();
    if (storage) { try { storage.setItem(seenKey, String(seenMemory)); } catch (_) { /* 同 agWriteJson */ } }
    renderBadge();
  }

  function build() {
    const strip = agButton('pc-agent-ui pc-agent-strip', null, () => { st.pane = 'ai'; openPanel(true); });
    strip.title = '打開 AI 訊息紀錄';
    strip.setAttribute('aria-label', '打開 AI 訊息紀錄');
    strip.innerHTML = agIcon(AGENT_CHAT_PATH, 20);
    strip.appendChild(agEl('span', 'pc-agent-badge'));

    const tabs = agEl('div', 'pc-agent-ui pc-agent-tabs');
    tabs.setAttribute('role', 'tablist');
    [['ai', 'AI 訊息'], ['mine', '我的標注']].forEach(([pane, label]) => {
      const t = agButton('pc-agent-tab', label, () => { st.pane = pane; renderPane(); });
      t.dataset.pane = pane;
      t.setAttribute('role', 'tab');
      if (pane === 'ai') t.appendChild(agEl('span', 'pc-agent-badge'));
      tabs.appendChild(t);
    });
    const close = agButton('pc-agent-close', '✕', () => openPanel(false));
    close.title = '關閉';
    close.setAttribute('aria-label', '關閉紀錄欄');
    tabs.appendChild(close);

    const list = agEl('div', 'pc-agent-ui pc-agent-list');
    list.addEventListener('mouseenter', markRead);
    drawer.prepend(tabs, list);

    const marks = agEl('div', 'pc-agent-ui pc-agent-marks');
    host.appendChild(marks);

    const status = agEl('div', 'pc-agent-ui pc-agent-status');
    status.setAttribute('role', 'status');
    const chip = agButton('pc-agent-ui pc-agent-resolved-chip', '', () => { st.showResolved = !st.showResolved; renderMarks(); });
    document.body.append(strip, status, chip);
    ui = { strip, tabs, list, marks, status, chip };
    window.addEventListener('storage', onStorage);
    timer = setInterval(renderStatus, 30_000); // 「N 分鐘前」要自己走
  }
  function onStorage(e) { if (e.key === seenKey) renderBadge(); }

  function renderBadge() {
    if (!ui) return;
    const n = unread();
    [ui.strip, ui.tabs].forEach((root) => { root.querySelector('.pc-agent-badge').textContent = n ? String(n) : ''; });
    // 底色跟著已讀走（含另一個分頁讀過的）。只拿掉 class、不重建清單，滑鼠下的按鈕才不會被換掉。
    ui.list.querySelectorAll('.is-unread').forEach((m) => m.classList.toggle('is-unread', Number(m.dataset.seq) > seen()));
  }

  function renderPane() {
    drawer.classList.toggle('pc-agent-pane-ai', st.pane === 'ai');
    drawer.classList.toggle('pc-agent-pane-mine', st.pane === 'mine');
    ui.tabs.querySelectorAll('.pc-agent-tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.pane === st.pane)));
  }

  // ── 紀錄清單 ────────────────────────────────────────────────────────────────
  function chipEl(id, exists) {
    if (st.noteIds.has(id)) return agEl('span', 'pc-agent-chip is-note', '註');
    const obj = exists.get(id);
    const n = obj ? numbers.of(obj) : numbers.ofId(id);
    const chip = agEl('span', 'pc-agent-chip', n != null ? String(n) : '?');
    chip.classList.toggle('is-gone', !obj);
    chip.classList.toggle('is-done', !!obj && st.resolved.has(id));
    if (!obj) chip.title = '這個框已經刪除';
    return chip;
  }
  async function answer(entry, label, buttons) {
    buttons.forEach((b) => { b.disabled = true; });
    try {
      const r = await st.handlers.onAnswer(entry.id, label);
      if (r && r.conflict) { st.conflicts.add(entry.id); listSig = null; renderList(); }
    } catch (_) {
      buttons.forEach((b) => { b.disabled = false; });
      const row = buttons[0].parentNode;
      if (!row.querySelector('.pc-agent-failed')) row.appendChild(agEl('div', 'pc-agent-failed', '沒送出去，再按一次'));
    }
  }
  function askBody(entry) {
    if (entry.chosen != null) return agEl('div', 'pc-agent-answered', `✓ 你選了：${entry.chosen}`);
    if (st.conflicts.has(entry.id)) return agEl('div', 'pc-agent-conflict', '這題已經在別的分頁回答了');
    const row = agEl('div', 'pc-agent-opts');
    const buttons = (entry.options || []).map((label) => agButton('pc-agent-opt', label, () => answer(entry, label, buttons)));
    row.append(...buttons);
    return row;
  }
  function messageEl(entry, exists) {
    const box = agEl('div', 'pc-agent-msg');
    box.classList.toggle('is-ask', entry.kind === 'ask' && entry.chosen == null);
    box.dataset.seq = entry.seq || 0;
    box.classList.toggle('is-unread', (entry.seq || 0) > seen());
    const meta = agEl('div', 'pc-agent-meta');
    (entry.objIds || []).forEach((id) => meta.appendChild(chipEl(id, exists)));
    meta.appendChild(agEl('span', 'pc-agent-time', new Date(entry.at).toLocaleTimeString('zh-TW', { hour12: false })));
    box.append(meta, agEl('div', 'pc-agent-text', entry.message));
    if (entry.kind === 'ask') box.appendChild(askBody(entry));
    box.addEventListener('mouseenter', () => { st.glow = new Set(entry.objIds || []); renderMarks(); });
    box.addEventListener('mouseleave', () => { st.glow = new Set(); renderMarks(); });
    return box;
  }
  function renderList() {
    const exists = new Map(st.objects.map((o) => [o.id, o]));
    // 內容沒變就不重建：整批重畫會讓滑鼠下的按鈕換掉、hover 亮框閃掉。
    const sig = JSON.stringify([st.entries.map((e) => [e.id, e.message, e.chosen, (e.objIds || []).map((id) => [exists.has(id), st.resolved.has(id), st.noteIds.has(id)])]), [...st.conflicts]]);
    if (sig === listSig) return;
    listSig = sig;
    const list = ui.list;
    const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 40;
    list.replaceChildren(...(st.entries.length
      ? st.entries.map((e) => messageEl(e, exists))
      : [agEl('div', 'pc-agent-empty', '還沒有訊息')]));
    if (atBottom) list.scrollTop = list.scrollHeight;
  }

  // ── 畫布上的框號、框旁的話、綠勾 ──────────────────────────────────────────
  let boxes = [];
  const latestFor = (id) => [...st.entries].reverse().find((e) => (e.objIds || []).includes(id));
  function bubbleEl(entry) {
    const b = agEl('div', 'pc-agent-bubble');
    b.classList.toggle('is-ask', entry.kind === 'ask' && entry.chosen == null);
    // 回答過的提問：框旁換成她的答案，不再掛著題目。
    const text = entry.kind === 'ask' && entry.chosen != null ? `✓ 你選了：${entry.chosen}` : entry.message;
    b.appendChild(agEl('div', 'pc-agent-bubble-text', text));
    return b;
  }
  function markEl({ obj, rect, ghost }) {
    const done = st.resolved.has(obj.id);
    const talk = done ? null : latestFor(obj.id);
    if (ghost && !done && !talk) return null; // 送出後收起、AI 也沒提到 → 維持收起
    const n = numbers.of(obj);
    const mark = agEl('div', 'pc-agent-mark');
    mark.dataset.id = obj.id;
    mark.classList.toggle('is-ghost', ghost && !done);
    mark.classList.toggle('is-resolved', done);
    mark.classList.toggle('is-glow', st.glow.has(obj.id));
    mark.style.cssText = `left:${rect.x}px;top:${rect.y}px;` + (done ? '' : `width:${rect.w}px;height:${rect.h}px;`);
    mark.appendChild(agEl('span', 'pc-agent-num', done ? '✓' : String(n)));
    if (done) mark.title = `框 ${n} 已處理`;
    if (talk) {
      const bubble = bubbleEl(talk);
      // 右邊放不下就放到框下方
      bubble.classList.toggle('is-below', rect.x + rect.w + 250 > host.clientWidth);
      mark.appendChild(bubble);
    }
    return mark;
  }
  function renderMarks() {
    if (!ui) return;
    ui.marks.replaceChildren(...boxes.map(markEl).filter(Boolean));
    ui.marks.classList.toggle('show-resolved', st.showResolved);
    const n = st.objects.filter((o) => st.resolved.has(o.id)).length;
    ui.chip.textContent = n ? `✓ 已處理 ${n} 個（點我${st.showResolved ? '隱藏' : '顯示'}）` : '';
  }

  // ── 狀態列 ──────────────────────────────────────────────────────────────────
  // 有沒回答的提問、或她有還沒送出的修改 → 輪到她，不管 server 寫什麼。
  function currentStep() {
    if (openAsk() || st.pending > 0) return 'draw';
    return st.status?.state || 'draw';
  }
  function stepEl(step, i, current, currentIndex) {
    const node = agEl('div', 'pc-agent-step');
    node.dataset.s = step.s;
    node.setAttribute('aria-label', step.title);
    node.innerHTML = agIcon(step.path, 18);
    node.classList.toggle('done', i < currentIndex);
    if (step.s !== current) return node;
    node.classList.add('on');
    node.classList.toggle('you', step.s === 'draw' || step.s === 'look');
    node.appendChild(agEl('span', 'pc-agent-step-label', step.label));
    if (step.s !== 'work' || !st.status?.at) return node;
    const age = Date.now() - st.status.at;
    node.classList.toggle('stale', age > AGENT_STALE_MS);
    node.appendChild(agEl('span', 'pc-agent-step-age', age < 60_000 ? '剛剛' : `${Math.floor(age / 60_000)} 分鐘前`));
    return node;
  }
  function renderStatus() {
    if (!ui) return;
    const current = currentStep();
    const currentIndex = AGENT_STEPS.findIndex((s) => s.s === current);
    ui.status.classList.toggle('is-offline', st.offline);
    ui.status.replaceChildren(...AGENT_STEPS.map((s, i) => stepEl(s, i, current, currentIndex)));
    if (st.offline) ui.status.appendChild(agEl('span', 'pc-agent-offline', '連線中斷'));
  }

  function renderAll() {
    renderPane();
    renderList();
    renderBadge();
    renderStatus();
    renderMarks();
  }

  return {
    get enabled() { return st.enabled; },
    isResolved: (id) => st.enabled && st.resolved.has(id),
    assignNumber(obj, objects) { if (st.enabled) numbers.assign(obj, objects); },
    // initDrawLayer 每次 render 後呼叫：boxes＝目前這頁畫得出位置的物件。
    sync(snapshot) {
      if (!st.enabled) return;
      st.objects = snapshot.objects;
      st.noteIds = new Set(snapshot.noteIds);
      st.pending = snapshot.pending;
      numbers.register(st.objects);
      boxes = snapshot.boxes;
      renderList();
      renderStatus();
      renderMarks();
    },
    setEntries(entries) {
      if (!st.enabled) { st.enabled = true; build(); }
      st.entries = [...(entries || [])].sort((a, b) => (a.seq || 0) - (b.seq || 0));
      // AI 提問就自動打開一次；她關掉之後不再為同一題彈出來。
      const ask = openAsk();
      if (ask && !st.openedAsks.has(ask.id)) { st.openedAsks.add(ask.id); st.pane = 'ai'; openPanel(true); }
      requestRender();
      renderAll();
    },
    setResolved(ids) {
      st.resolved = new Set(ids || []);
      if (!st.enabled) return;
      requestRender();
      renderAll();
    },
    setStatus(status) {
      st.offline = !!status?.offline;
      if (!st.offline) st.status = status || null;
      renderStatus();
    },
    setHandlers(handlers) { st.handlers = handlers || {}; },
    // 工具列的送出鈕要帶她到「我的標注」。
    showPane(pane) { st.pane = pane; if (ui) renderPane(); },
    destroy() {
      if (!ui) return;
      clearInterval(timer);
      window.removeEventListener('storage', onStorage);
      Object.values(ui).forEach((node) => node.remove());
      ui = null;
    },
  };
}
