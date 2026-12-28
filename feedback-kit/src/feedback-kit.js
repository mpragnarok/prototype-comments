/**
 * feedback-kit —— 可以掛在任何網頁上的回饋掛件。
 *
 *   import { initFeedbackKit } from '.../feedback-kit/src/feedback-kit.js';
 *   initFeedbackKit({
 *     projectId: 'jenny-ortho',
 *     store: { type: 'firebase', config: { ... } },   // 或 supabase / http / 自己寫的接法
 *     mask: ['.patient-name'],          // 選填：除了輸入框和 [data-fb-mask] 之外再遮哪些
 *     appVersion: '2026.12.23',         // 選填：哪一版出的問題
 *   });
 *
 * 使用者按「回饋」→ 點頁面上想說的地方 → 選類型、寫字 → 送出。
 * 送出的那一則會帶著：點的元素、遮蔽過的截圖、裝置與瀏覽器、最近的操作步驟、
 * 最近的 API 狀態與錯誤訊息。全部在送出前就在這台裝置上遮好了，見 capture.js 開頭。
 *
 * **越早掛越好**：API 紀錄與錯誤是從掛上的那一刻開始記的，
 * 晚掛就只看得到掛上之後發生的事。
 *
 * 錨點邏輯（data-fb-id → id → 文字 → 位置路徑）沿用 prototype-comments 的 user-feedback-markup，
 * 所以兩邊的 data-fb-id 是同一套。
 */
import { anchorFor } from './anchor.js';
import { cssSelectorFor } from './selector.js';
import { maskSelector, safeText, normalizePath, redactUrl, collectEnv, collectMaskedValues, scrubText,
  createTrail, createNetworkLog, createErrorLog, OWN_ATTR, DEFAULT_IGNORE_HOSTS } from './capture.js';
import { captureViewport } from './screenshot.js';
import { createAdapter } from './adapters/index.js';
import { mountUI } from './ui.js';

export const VERSION = '0.1.0';

const LOCATION_EVENT = 'fbk:locationchange';
const PATCH_FLAG = '__fbkLocationPatched';
const SHOT_WAIT_MS = 10_000;   // 送出時最多等截圖多久

/** SPA 用 pushState 換頁不會發 popstate；補一個事件，軌跡才記得到換頁。只 patch 一次、不解除。 */
function patchHistory() {
  const h = window.history;
  if (!h || h[PATCH_FLAG]) return;
  let patched = 0;
  for (const name of ['pushState', 'replaceState']) {
    const previous = h[name];
    if (typeof previous !== 'function') continue;
    const wrapper = function (...args) {
      const result = previous.apply(this, args);
      window.dispatchEvent(new Event(LOCATION_EVENT));
      return result;
    };
    try { h[name] = wrapper; if (h[name] === wrapper) patched++; } catch { /* 宿主凍結了 history */ }
  }
  if (patched) { try { Object.defineProperty(h, PATCH_FLAG, { value: true }); } catch { /* 無妨 */ } }
}

function resolvePage(page) {
  if (typeof page === 'function') {
    try { return String(page() || '') || location.pathname; } catch { return location.pathname; }
  }
  return page || location.pathname;
}

/** host 給的 meta 只收短的字串／數字／布林，避免有人把整個使用者物件丟進來。 */
function cleanMeta(meta) {
  const out = {};
  if (!meta || typeof meta !== 'object') return out;
  for (const [k, v] of Object.entries(meta).slice(0, 12)) {
    if (['string', 'number', 'boolean'].includes(typeof v)) out[String(k).slice(0, 40)] = typeof v === 'string' ? v.slice(0, 120) : v;
  }
  return out;
}

function pickTarget(shield, x, y) {
  shield.style.pointerEvents = 'none';
  const node = document.elementFromPoint(x, y);
  shield.style.pointerEvents = '';
  if (!node || node === document.body || node === document.documentElement) return null;
  if (node.closest(`[${OWN_ATTR}]`)) return null;
  return node;
}

export function initFeedbackKit(opts = {}) {
  if (!opts.projectId) throw new Error('initFeedbackKit: projectId is required');
  const maskSel = maskSelector(opts.mask);
  const page = () => resolvePage(opts.page);
  const store = createAdapter(opts.store, opts.projectId);

  // 記錄器一掛上就開始跑——回饋要的是「出事之前」那一段
  const trail = opts.trail === false ? null : createTrail({ maskSel, page });
  const network = opts.network === false ? null
    : createNetworkLog({ ignoreHosts: [...DEFAULT_IGNORE_HOSTS, ...(store.hosts || []), ...(opts.ignoreHosts || [])] });
  const errors = opts.errors === false ? null : createErrorLog({ maskSel });
  patchHistory();
  trail?.start(); network?.start(); errors?.start();

  const ui = mountUI({
    label: opts.label || '回饋', accent: opts.accent,
    placement: { position: opts.position, offset: opts.offset, launcher: opts.launcher },
  });
  const NAME_KEY = `fbk-name:${opts.projectId}`;
  const savedName = () => { try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; } };
  const rememberName = (v) => { try { localStorage.setItem(NAME_KEY, v); } catch { /* 私密模式 */ } };

  const state = { picking: false, pending: null, shot: undefined, shotJob: null, shotAbort: null, sending: false };

  function setPicking(on) {
    state.picking = on;
    document.body.classList.toggle('fbk-picking', on);
    if (!on) ui.placeHover(null);
  }

  function startShot() {
    if (opts.screenshot === false) { ui.setShot('off'); state.shot = null; return; }
    state.shot = undefined;
    ui.setShot('wait');
    const abort = state.shotAbort = new AbortController();
    const job = captureViewport({ maskSel, lib: opts.screenshotLib, signal: abort.signal }).then((shot) => {
      if (state.shotJob !== job) return;   // 使用者已經關掉、又開了另一則
      state.shot = shot;
      ui.setShot(shot);
    });
    state.shotJob = job;
  }

  function openFor(node, clientX, clientY) {
    const viewport = { w: window.innerWidth, h: window.innerHeight };
    let target = null;
    let whereText = '整個頁面';
    if (node) {
      const r = node.getBoundingClientRect();
      const masked = collectMaskedValues(maskSel);
      const text = scrubText(safeText(node, maskSel, 300), masked);
      target = {
        selector: cssSelectorFor(node, { maskedValues: masked }),
        ...anchorFor(node, { maskedValues: masked }),
        text,
        tag: node.tagName.toLowerCase(),
        rect: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) },
        click: { x: Math.round(clientX), y: Math.round(clientY) },
        viewport,
      };
      whereText = text ? `你點的是：「${text.slice(0, 60)}${text.length > 60 ? '…' : ''}」` : '你點的地方已記下';
    }
    state.pending = { target, page: page(), at: Date.now() };
    setPicking(false);
    if (node) ui.placeHover(node);   // 截圖時這個框會被排除，但讓使用者知道選中了哪裡
    ui.openSheet({ whereText, savedName: savedName() });
    startShot();
  }

  /** 等截圖好；最多等 SHOT_WAIT_MS，使用者關掉面板就立刻不等。 */
  function waitForShot() {
    const { shotJob, shotAbort } = state;
    let timer;
    return Promise.race([
      shotJob,
      new Promise((r) => { timer = setTimeout(r, SHOT_WAIT_MS); }),
      new Promise((r) => shotAbort.signal.addEventListener('abort', r, { once: true })),
    ]).finally(() => clearTimeout(timer));
  }

  function close() {
    ui.closeSheet();
    ui.placeHover(null);
    state.pending = null;
    state.shotJob = null;
    state.shotAbort?.abort();
    state.shotAbort = null;
  }

  // 側邊小標籤：滑鼠移過去、鍵盤選到就會拉出來，點一下直接開始。
  // 手機沒有「移過去」，第一下先拉出來讓人看清楚是什麼，第二下才開始；放著 4 秒自己收回去。
  let lastPointer = '';
  let tabTimer = null;
  ui.fab.addEventListener('pointerdown', (e) => { lastPointer = e.pointerType || ''; });
  ui.fab.addEventListener('click', () => {
    const tucked = ui.placement.launcher === 'tab' && !ui.fab.hasAttribute('data-open');
    if (tucked && lastPointer === 'touch') {
      ui.fab.setAttribute('data-open', '');
      clearTimeout(tabTimer);
      tabTimer = setTimeout(() => ui.fab.removeAttribute('data-open'), 4000);
      return;
    }
    clearTimeout(tabTimer);
    ui.fab.removeAttribute('data-open');
    setPicking(true);
  });
  ui.cancelPick.addEventListener('click', () => setPicking(false));
  ui.noTarget.addEventListener('click', () => openFor(null, 0, 0));
  ui.shield.addEventListener('pointermove', (e) => ui.placeHover(pickTarget(ui.shield, e.clientX, e.clientY)));
  ui.shield.addEventListener('click', (e) => {
    const node = pickTarget(ui.shield, e.clientX, e.clientY);
    if (node) openFor(node, e.clientX, e.clientY);
  });
  const onKey = (e) => {
    if (e.key !== 'Escape') return;
    if (state.picking) setPicking(false);
    else if (state.pending) close();
  };
  document.addEventListener('keydown', onKey);
  ui.cancel.addEventListener('click', close);
  ui.sheet.addEventListener('click', (e) => { if (e.target === ui.sheet) close(); });

  ui.send.addEventListener('click', async () => {
    const body = ui.ta.value.trim();
    if (!body || !state.pending || state.sending) return;
    const pending = state.pending;
    state.sending = true;
    ui.send.disabled = true;
    ui.err.hidden = true;
    const reporter = ui.name.value.trim();
    rememberName(reporter);
    try {
      // 使用者打字通常比截圖久；萬一還沒好就等一下，等不到就不附
      if (ui.shotToggle.checked && state.shot === undefined && state.shotJob) {
        ui.setSendWaiting(true);
        await waitForShot();
        if (state.pending !== pending) return;   // 等的時候使用者按了取消
        ui.setSendWaiting(false);
      }
      const shot = ui.shotToggle.checked && state.shot ? state.shot : null;
      // 送出前再用畫面上現在的遮蔽區比對一次：記錄當下沒遮到的，這裡補上
      const masked = collectMaskedValues(maskSel);
      const scrubbed = (list, keys) => list.map((x) => {
        const y = { ...x };
        for (const k of keys) if (typeof y[k] === 'string') y[k] = scrubText(y[k], masked);
        return y;
      });
      const item = {
        v: 1,
        projectId: opts.projectId,
        page: normalizePath(state.pending.page),
        url: redactUrl(location.href),
        kind: ui.selectedKind() || 'other',
        body: body.slice(0, 4000),
        reporter: reporter.slice(0, 40),
        target: state.pending.target,
        env: collectEnv(window),
        trail: trail ? scrubbed(trail.list(), ['target', 'text']) : [],
        network: network ? network.list() : [],
        errors: errors ? scrubbed(errors.list(), ['message']) : [],
        app: { version: String(opts.appVersion || '').slice(0, 40), kit: VERSION, ...cleanMeta(opts.meta) },
        status: 'new',
        sentAt: Date.now(),
        openedAt: state.pending.at,
      };
      await store.add(item, shot);
      close();
      ui.toast('收到了，謝謝你的回饋');
      opts.onSent?.(item);
    } catch (error) {
      console.warn('[feedback-kit] 送出失敗', error?.code || error?.name || 'error');
      ui.err.textContent = error?.code === 'not-signed-in'
        ? '要先登入這個系統才能送出回饋。內容還在，登入後再按一次送出。'
        : '沒有送出去，網路或伺服器出了點問題。內容還在，再按一次送出試試。';
      ui.err.hidden = false;
      ui.send.disabled = false;
    } finally {
      ui.setSendWaiting(false);
      state.sending = false;
    }
  });

  return {
    open: () => setPicking(true),
    openWithoutTarget: () => openFor(null, 0, 0),
    destroy() {
      trail?.stop(); network?.stop(); errors?.stop();
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('fbk-picking');
      clearTimeout(tabTimer);
      state.shotAbort?.abort();
      ui.destroy();
    },
    _debug: { trail, network, errors, store },
  };
}
