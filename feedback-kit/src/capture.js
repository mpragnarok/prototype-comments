/**
 * capture —— 回饋送出時附上的「現場資料」：環境、點擊軌跡、API 紀錄、錯誤。
 *
 * 這裡的每一個函式都要守同一條規矩：**病人資料不能離開這台裝置**。
 * 所以：
 *   - 文字一律先過 safeText()：落在遮蔽區（輸入框、[data-fb-mask]）裡的字換成「［已遮蔽］」。
 *   - 網址一律先過 redactUrl()：拿掉 query 的值與 hash 的內容，路徑裡像 id 的段落換成 :id。
 *     （/patients/26-031 → /patients/:id——病歷號就藏在網址裡，這一步不做等於白遮。）
 *   - API 只記方法、網址、狀態碼、耗時。**請求與回應的內容一律不碰**，連讀都不讀。
 *   - 輸入框只記「有人輸入過」，永遠不記值。
 *
 * 純函式與 recorder 分開寫，前者可以在 node 裡單測（見 test/capture.spec.mjs）。
 */

/** 預設遮蔽範圍。host 可以再加自己的 selector（opts.mask），但拿不掉這些。 */
export const DEFAULT_MASK = [
  'input', 'textarea', 'select',
  '[contenteditable=""]', '[contenteditable="true"]',
  '[data-fb-mask]',
].join(',');

export const MASKED_TEXT = '［已遮蔽］';

/** 本掛件自己的 DOM 都帶 data-fbk；軌跡、錨點、截圖都要排除它。 */
export const OWN_ATTR = 'data-fbk';

export function maskSelector(extra) {
  const list = Array.isArray(extra) ? extra : (extra ? [extra] : []);
  return [DEFAULT_MASK, ...list.filter(Boolean)].join(',');
}

function norm(text) {
  return String(text || '').replace(/[\s\u200b\u200c\ufeff]+/g, ' ').trim();
}

/**
 * 元素上的字，遮掉遮蔽區。
 *
 * 只檢查元素本身不夠：點一整列病人時，被點的是 <tr>，它的 textContent 裡就有姓名。
 * 所以先複製一份、把裡面的遮蔽區換成「［已遮蔽］」再取字。
 */
export function safeText(el, maskSel, limit = 300) {
  if (!el || !el.nodeType) return '';
  if (el.closest && el.closest(maskSel)) return MASKED_TEXT;
  let text;
  if (el.querySelector && el.querySelector(maskSel)) {
    const copy = el.cloneNode(true);
    for (const n of copy.querySelectorAll(maskSel)) n.replaceWith(MASKED_TEXT);
    text = copy.textContent;
  } else {
    text = el.textContent;
  }
  return norm(text).slice(0, limit);
}

/**
 * 頁面上遮蔽區裡現在有哪些字（輸入框的值、[data-fb-mask] 的內容）。
 *
 * 錯誤訊息、點擊軌跡這些「不是從遮蔽區取來的字」，也可能夾著同一個姓名或病歷號——
 * 例如 `throw new Error('找不到病人 林雨晴')`。拿這份清單去比對，出現就換掉。
 */
export function collectMaskedValues(maskSel, doc = typeof document !== 'undefined' ? document : null) {
  const out = new Set();
  if (!doc || !maskSel) return [];
  let nodes = [];
  try { nodes = doc.querySelectorAll(maskSel); } catch { return []; }
  for (const el of nodes) {
    if (el.closest && el.closest(`[${OWN_ATTR}]`)) continue;
    const raw = ('value' in el && typeof el.value === 'string' && el.tagName !== 'BUTTON') ? el.value : el.textContent;
    const text = norm(raw);
    if (text.length >= 2) out.add(text.slice(0, 200));
    for (const part of text.split(/[\s,，、/|]+/)) if (part.length >= 2) out.add(part.slice(0, 200));
    if (out.size > 500) break;
  }
  // 長的先換，免得「林雨晴」先被「雨晴」換掉一半
  return [...out].sort((a, b) => b.length - a.length);
}

/**
 * 不是從畫面上遮蔽過的字（錯誤訊息、元素 id、data-* 值）在送出前都過這一關：
 *   - 頁面遮蔽區裡出現過的字 → 「［已遮蔽］」
 *   - email、uuid、長 id、四個字元以上的數字串（病歷號 25-018、電話、生日 2012/03/14）→ :id
 * 三位數以內的數字留著，HTTP 狀態碼、行號才看得到。
 */
const DIGIT_RUN_RE_ONE = /\d[\d\-/.:]{2,}\d|\d{4,}/;
const EMAIL_RE = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const UUID_RE = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
// 不用 lookbehind：iOS Safari 16.4 以前不支援，整支掛件會在解析時就壞掉
const LONG_ID_RE = /(^|[^A-Za-z0-9_-])([A-Za-z0-9_-]{16,})/g;
const DIGIT_RUN_RE = /\d[\d\-/.:]{2,}\d|\d{4,}/g;

export function scrubText(text, maskedValues = []) {
  let s = String(text == null ? '' : text);
  for (const v of maskedValues) if (v && s.includes(v)) s = s.split(v).join(MASKED_TEXT);
  return s
    .replace(EMAIL_RE, ':id')
    .replace(UUID_RE, ':id')
    .replace(LONG_ID_RE, (m, pre, tok) => (/\d/.test(tok) && /[A-Za-z]/.test(tok) ? `${pre}:id` : m))
    // 版本號、時間（1.2.3、12:30）多半無害，但病歷號和日期長得一樣，分不出來就一起換掉
    .replace(DIGIT_RUN_RE, ':id');
}

/** 這個 id／data-* 值能不能原樣送出去：沒有非 ASCII 字、沒有像 id 的數字串、不含遮蔽區的字。 */
export function isSafeToken(value, maskedValues = []) {
  const v = String(value || '');
  if (!v) return false;
  if (/[^\x00-\x7f]/.test(v)) return false;
  if (scrubText(v, maskedValues) !== v) return false;
  return true;
}

/**
 * 路徑裡「看起來像某一筆資料的 id」的段落 → :id。
 *
 * 判準刻意寬：寧可把 /reports/2024 也換掉，也不要漏掉一個病歷號。
 * 回饋的人想知道的是「哪一頁」，不是「哪一位病人」。
 */
export function isIdSegment(seg) {
  if (!seg) return false;
  let s = seg;
  try { s = decodeURIComponent(seg); } catch { /* 壞掉的 escape 就照原樣判斷 */ }
  if (/^[\d._~-]+$/.test(s) && /\d/.test(s)) return true;                       // 123、26-031、2024.05
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) return true;   // uuid
  if (/^[0-9a-f]{12,}$/i.test(s) && /\d/.test(s)) return true;                    // mongo / hex id
  if (/^[A-Za-z0-9_-]{16,}$/.test(s) && /\d/.test(s) && /[A-Za-z]/.test(s)) return true;   // firestore 自動 id
  if (/[@\s]/.test(s)) return true;                                               // email、姓名
  if (DIGIT_RUN_RE_ONE.test(s)) return true;                                     // row-25-018、p0912345678
  if (/[^\x00-\x7f]/.test(s)) return true;                                        // 中文段落多半是姓名
  return false;
}

export function normalizePath(path) {
  return String(path || '/')
    .split('/')
    .map(seg => (isIdSegment(seg) ? ':id' : seg))
    .join('/') || '/';
}

/** query 只留鍵、不留值：「?tab=…&patient=…」看得出用了哪些參數，但看不到是哪位病人。 */
function redactQuery(search) {
  if (!search || search === '?') return '';
  const keys = [];
  for (const part of search.replace(/^\?/, '').split('&')) {
    const key = part.split('=')[0];
    if (key && !keys.includes(key)) keys.push(key);
  }
  return keys.length ? '?' + keys.map(k => `${k}=…`).join('&') : '';
}

/** hash 路由（#/patients/12）照路徑一樣處理；其他 hash（#section）只留「有」。 */
function redactHash(hash) {
  if (!hash || hash === '#') return '';
  if (hash.startsWith('#/')) return '#' + normalizePath(hash.slice(1).split('?')[0]);
  return '#…';
}

export function redactUrl(raw, base) {
  let u;
  try { u = new URL(raw, base || (typeof location !== 'undefined' ? location.href : 'http://x.invalid/')); }
  catch { return String(raw || '').split(/[?#]/)[0].slice(0, 200); }
  const sameOrigin = typeof location !== 'undefined' && u.origin === location.origin;
  const origin = sameOrigin ? '' : u.origin;
  return (origin + normalizePath(u.pathname) + redactQuery(u.search) + redactHash(u.hash)).slice(0, 300);
}

// ─── 環境 ────────────────────────────────────────────────────────────────

function ver(match, i = 1) {
  return match ? match[i].replace(/_/g, '.') : '';
}

/**
 * UA → 系統、瀏覽器、內建瀏覽器。
 *
 * 內建瀏覽器（LINE、FB、IG）要獨立標出來：回饋連結最常從 LINE 點開，
 * 而那些 WebView 的行為和真的 Safari／Chrome 不一樣，很多「按了沒反應」只在那裡發生。
 */
export function parseUA(ua = '', { maxTouchPoints = 0 } = {}) {
  const r = { os: '', osVersion: '', browser: '', browserVersion: '', inApp: '', device: 'desktop' };
  let m;
  if ((m = ua.match(/(?:iPhone|iPad|iPod).*? OS (\d+[_\d]*)/))) { r.os = 'iOS'; r.osVersion = ver(m); }
  else if ((m = ua.match(/Android (\d+(?:\.\d+)*)/))) { r.os = 'Android'; r.osVersion = m[1]; }
  else if ((m = ua.match(/Windows NT (\d+\.\d+)/))) { r.os = 'Windows'; r.osVersion = m[1] === '10.0' ? '10/11' : m[1]; }
  else if (/CrOS/.test(ua)) r.os = 'ChromeOS';
  else if ((m = ua.match(/Mac OS X (\d+[_\d]*)/))) {
    // iPadOS 13+ 預設送桌機版 UA，只能靠觸控點數認出來
    if (maxTouchPoints > 1) { r.os = 'iPadOS'; r.device = 'tablet'; }
    else { r.os = 'macOS'; r.osVersion = ver(m); }
  }
  else if (/Linux/.test(ua)) r.os = 'Linux';

  if (/\bLine\//i.test(ua)) r.inApp = 'LINE';
  else if (/FBAN|FBAV|FB_IAB/.test(ua)) r.inApp = 'Facebook';
  else if (/Instagram/.test(ua)) r.inApp = 'Instagram';

  if ((m = ua.match(/Edg(?:A|iOS)?\/(\d+[\d.]*)/))) { r.browser = 'Edge'; r.browserVersion = m[1]; }
  else if ((m = ua.match(/OPR\/(\d+[\d.]*)/))) { r.browser = 'Opera'; r.browserVersion = m[1]; }
  else if ((m = ua.match(/SamsungBrowser\/(\d+[\d.]*)/))) { r.browser = 'Samsung Internet'; r.browserVersion = m[1]; }
  else if ((m = ua.match(/CriOS\/(\d+[\d.]*)/))) { r.browser = 'Chrome'; r.browserVersion = m[1]; }
  else if ((m = ua.match(/FxiOS\/(\d+[\d.]*)/))) { r.browser = 'Firefox'; r.browserVersion = m[1]; }
  else if ((m = ua.match(/Firefox\/(\d+[\d.]*)/))) { r.browser = 'Firefox'; r.browserVersion = m[1]; }
  else if ((m = ua.match(/Chrome\/(\d+[\d.]*)/))) { r.browser = 'Chrome'; r.browserVersion = m[1]; }
  else if ((m = ua.match(/Version\/(\d+[\d.]*).*Safari/))) { r.browser = 'Safari'; r.browserVersion = m[1]; }
  else if (/Safari/.test(ua)) r.browser = 'Safari';
  // 主版本就夠判斷了，完整版號只是雜訊
  r.browserVersion = r.browserVersion.split('.')[0];

  if (/iPad/.test(ua) || (r.os === 'Android' && !/Mobile/.test(ua))) r.device = 'tablet';
  else if (/Mobi|iPhone|iPod|Android/.test(ua)) r.device = 'mobile';
  return r;
}

export function collectEnv(win = window) {
  const nav = win.navigator || {};
  const ua = nav.userAgent || '';
  const parsed = parseUA(ua, { maxTouchPoints: nav.maxTouchPoints || 0 });
  let tz = '';
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { /* 舊瀏覽器 */ }
  let referrerHost = '';
  try { referrerHost = win.document.referrer ? new URL(win.document.referrer).host : ''; } catch { /* 無 */ }
  const dark = !!(win.matchMedia && win.matchMedia('(prefers-color-scheme: dark)').matches);
  return {
    ...parsed,
    ua: ua.slice(0, 400),
    viewport: { w: win.innerWidth, h: win.innerHeight },
    screen: { w: win.screen?.width || 0, h: win.screen?.height || 0 },
    dpr: win.devicePixelRatio || 1,
    lang: nav.language || '',
    tz,
    online: nav.onLine !== false,
    touch: (nav.maxTouchPoints || 0) > 0,
    colorScheme: dark ? 'dark' : 'light',
    referrerHost,
    url: redactUrl(win.location.href),
  };
}

// ─── 環狀緩衝 ─────────────────────────────────────────────────────────────

export function ring(limit) {
  const items = [];
  return {
    push(x) { items.push(x); if (items.length > limit) items.splice(0, items.length - limit); },
    list() { return items.slice(); },
    clear() { items.length = 0; },
  };
}

// ─── 點擊軌跡 ─────────────────────────────────────────────────────────────

const INTERACTIVE = 'a,button,input,select,textarea,label,summary,[role="button"],[role="tab"],[role="link"],[role="menuitem"],[data-fb-id],[data-testid]';

/** 一個元素的短名字：給人看的，不是給程式還原用的。 */
export function shortName(el, maskedValues = []) {
  if (!el || !el.tagName) return '';
  const tag = el.tagName.toLowerCase();
  const attr = el.getAttribute('data-fb-id') || el.getAttribute('data-testid');
  // 值裡夾著病歷號或姓名（row-25-018）就不用——寧可只記標籤名
  if (attr && isSafeToken(attr, maskedValues)) return `${tag}[${attr}]`;
  if (el.id && isSafeToken(el.id, maskedValues)) return `${tag}#${el.id}`;
  const role = el.getAttribute('role');
  return role ? `${tag}[role=${role}]` : tag;
}

export function createTrail({ limit = 30, maskSel, page = () => location.pathname } = {}) {
  const buf = ring(limit);
  const ownDom = (el) => el && el.closest && el.closest(`[${OWN_ATTR}]`);
  let lastPath = null;

  const onClick = (e) => {
    const raw = e.target instanceof Element ? e.target : null;
    if (!raw || ownDom(raw)) return;
    const el = raw.closest(INTERACTIVE) || raw;
    const masked = collectMaskedValues(maskSel);
    buf.push({ t: Date.now(), type: 'click', target: shortName(el, masked), text: scrubText(safeText(el, maskSel, 40), masked) });
  };
  // 只記「有人改過這一格」，值永遠不記——輸入框就是病人資料最多的地方。
  const onChange = (e) => {
    const el = e.target instanceof Element ? e.target : null;
    if (!el || ownDom(el)) return;
    buf.push({ t: Date.now(), type: 'input', target: shortName(el, collectMaskedValues(maskSel)), text: '（有輸入，內容不記錄）' });
  };
  const onNav = () => {
    const path = normalizePath(page());
    if (path === lastPath) return;
    lastPath = path;
    buf.push({ t: Date.now(), type: 'nav', target: path, text: '' });
  };

  return {
    start() {
      onNav();
      document.addEventListener('click', onClick, true);
      document.addEventListener('change', onChange, true);
      addEventListener('popstate', onNav);
      addEventListener('hashchange', onNav);
      addEventListener('fbk:locationchange', onNav);
    },
    stop() {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('change', onChange, true);
      removeEventListener('popstate', onNav);
      removeEventListener('hashchange', onNav);
      removeEventListener('fbk:locationchange', onNav);
    },
    push: (x) => buf.push(x),
    list: () => buf.list(),
  };
}

// ─── API 紀錄 ────────────────────────────────────────────────────────────

/**
 * 預設不記的主機：Firebase 自己的連線（本掛件寫回饋時也會打）。
 * 不排除的話，「送出回饋」這個動作本身會把 API 紀錄塞滿。
 */
export const DEFAULT_IGNORE_HOSTS = [
  'firestore.googleapis.com', 'identitytoolkit.googleapis.com', 'securetoken.googleapis.com',
  'firebaseinstallations.googleapis.com', 'www.gstatic.com', 'cdn.jsdelivr.net',
];

function hostOf(url) {
  try { return new URL(url, location.href).host; } catch { return ''; }
}

export function createNetworkLog({ limit = 50, ignoreHosts = DEFAULT_IGNORE_HOSTS } = {}) {
  const buf = ring(limit);
  const skip = (url) => ignoreHosts.includes(hostOf(url));
  let origFetch = null;
  let wrappedFetch = null;
  let origOpen = null;
  let origSend = null;

  function record(entry) { buf.push(entry); }

  return {
    start() {
      if (typeof window.fetch === 'function' && !origFetch) {
        origFetch = window.fetch;
        wrappedFetch = function fbkFetch(input, init) {
          const url = typeof input === 'string' ? input : (input && (input.url || String(input)));
          const method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
          const t = Date.now();
          const p = origFetch.apply(this, arguments);
          if (skip(url)) return p;
          // 只看 response 的狀態碼，絕不讀 body（clone().text() 都不做）
          p.then(
            (res) => record({ t, kind: 'fetch', method, url: redactUrl(url), status: res.status, ok: res.ok, ms: Date.now() - t }),
            (err) => record({ t, kind: 'fetch', method, url: redactUrl(url), status: 0, ok: false, ms: Date.now() - t,
              error: String(err && err.name || 'Error').slice(0, 60) }),
          );
          return p;
        };
        try { window.fetch = wrappedFetch; } catch { origFetch = null; }
      }
      const XHR = window.XMLHttpRequest;
      if (XHR && !origOpen) {
        origOpen = XHR.prototype.open;
        origSend = XHR.prototype.send;
        XHR.prototype.open = function (method, url) {
          this.__fbk = { method: String(method || 'GET').toUpperCase(), url: String(url) };
          return origOpen.apply(this, arguments);
        };
        XHR.prototype.send = function () {
          const meta = this.__fbk;
          if (meta && !skip(meta.url)) {
            const t = Date.now();
            this.addEventListener('loadend', () => {
              record({ t, kind: 'xhr', method: meta.method, url: redactUrl(meta.url), status: this.status,
                ok: this.status >= 200 && this.status < 400, ms: Date.now() - t,
                ...(this.status === 0 ? { error: 'NetworkError' } : {}) });
            });
          }
          return origSend.apply(this, arguments);
        };
      }
    },
    stop() {
      // 只有在還是我們那一層時才還原——後來疊上去的別人那層不能一起砍掉
      if (origFetch && window.fetch === wrappedFetch) window.fetch = origFetch;
      origFetch = null;
      const XHR = window.XMLHttpRequest;
      if (XHR && origOpen) { XHR.prototype.open = origOpen; XHR.prototype.send = origSend; }
      origOpen = origSend = null;
    },
    list: () => buf.list(),
  };
}

// ─── 錯誤 ────────────────────────────────────────────────────────────────

/**
 * console.error 的參數、Promise 的 reason 常常是整包資料（病人物件、API 回應）。
 * 物件只留「是什麼形狀」，不留值：{name, recordNo} 看得出是哪一種資料，卻看不到是誰。
 */
function describe(x) {
  if (x instanceof Error || (x && typeof x === 'object' && 'message' in x && 'name' in x)) {
    return `${x.name || 'Error'}: ${x.message}`;
  }
  if (typeof x === 'string') return x;
  if (x == null || typeof x === 'number' || typeof x === 'boolean') return String(x);
  if (Array.isArray(x)) return `[Array(${x.length})]`;
  if (typeof x === 'object') {
    let keys = [];
    try { keys = Object.keys(x).slice(0, 8).filter(k => isSafeToken(k)); } catch { /* proxy 之類 */ }
    return keys.length ? `{${keys.join(', ')}}` : '[Object]';
  }
  return `[${typeof x}]`;
}

export function createErrorLog({ limit = 20, maskSel = DEFAULT_MASK } = {}) {
  const buf = ring(limit);
  let origConsoleError = null;
  // 記下來的當下就遮：等到送出時，畫面上可能已經換成別的病人了
  const push = (type, message, where = '') => buf.push({
    t: Date.now(), type,
    message: scrubText(String(message || ''), collectMaskedValues(maskSel)).slice(0, 300),
    where: where.slice(0, 200),
  });
  const onError = (e) => push('error', e.message || describe(e.error),
    e.filename ? `${redactUrl(e.filename)}:${e.lineno || 0}` : '');
  const onRejection = (e) => push('rejection', describe(e.reason));
  return {
    start() {
      addEventListener('error', onError);
      addEventListener('unhandledrejection', onRejection);
      if (!origConsoleError && typeof console !== 'undefined') {
        origConsoleError = console.error;
        console.error = function (...args) {
          // 本掛件自己的錯誤不記進使用者的回饋裡
          if (!String(args[0] || '').startsWith('[feedback-kit]')) push('console', args.map(describe).join(' '));
          return origConsoleError.apply(this, args);
        };
      }
    },
    stop() {
      removeEventListener('error', onError);
      removeEventListener('unhandledrejection', onRejection);
      if (origConsoleError) { console.error = origConsoleError; origConsoleError = null; }
    },
    list: () => buf.list(),
  };
}
