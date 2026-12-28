/**
 * user-feedback-markup —— 點選頁面元素留下標記，標記留在元素上，處理完會變樣。
 *
 * 一行掛上任何頁面：
 *   import { initElementMarkup } from 'https://prototype-comments.netlify.app/src/user-feedback-markup.js';
 *   initElementMarkup({ projectId: 'my-app', page: () => location.pathname });
 *
 * 身分有三種（`auth`），差別在「uid 從哪來」：
 *   'anonymous'（預設）每台裝置一組匿名 uid，名字自己填。換裝置就編不動舊標記。
 *   'google'          這支 script 自己跑 OAuth。in-app WebView 裡會被 Google 擋。
 *   'host'            沿用頁面**已經登入**的 Firebase 使用者，自己絕不發起登入。
 *                     給本來就有登入閘的站用；uid 穩定，換裝置照樣編得動、刪得掉。
 *                     必須一起傳頁面自己的 `firebaseConfig`（見 appNameFor 的說明）。
 *
 * 舊路徑 `element-markup.js` 仍可用（一行 re-export），但新的掛法請用這個檔名——
 * 它與同資料夾的 `user-feedback.js` 是同一家族，看得出屬於哪個 skill。
 *
 * 與同 repo 另外兩支的分工：
 *   user-feedback.js  免登入、可貼圖，但**送出即消失**——連留言的人自己都讀不回來。
 *   pc.js（index.js） 同事設計審查：點座標放 pin、討論串、reactions、決策紀錄。
 *   本檔             產品的真實使用者：點**元素**標記，框留在那個元素上，
 *                    看得到別人標過什麼，處理完的框會變成綠色虛線。
 *
 * 為什麼不是改上面兩支的其中一支：
 *   - 免登入那條路的安全前提正是「只能寫不能讀」（見 firestore.rules 的三層防線）。
 *     要顯示別人的標記就必須能 read，那條前提就沒了——所以它保持原樣，兩條路並存。
 *   - pc.js 是三個 consumer 靠著的合約，且它的心智模型是「座標上的 pin」，
 *     與「框住一個元件」不同。硬塞會讓兩邊都變形。
 *
 * 資料落在 `prototype-comments/{projectId}/comments`，與 pc.js 同一個 collection：
 * user-feedback 的 bridge 已經在讀它，不必為這支再寫一條收件通道。
 */
import { cssSelectorFor } from './draw/selectors.js';
import { anchorFor, elementTextFor, resolveAnchor } from './anchor.js';
import { mountChrome, openInput, renderMarks, highlightMark, placeBox, toast,
  showMarkPopover, hideMarkPopover, positionPopover, showInitFailure } from './markup-ui.js';

const FB = 'https://www.gstatic.com/firebasejs/10.12.2';

/** 示範用預設值——自架一定要傳自己的 firebaseConfig，否則標記會落在別人家。 */
const DEMO_CONFIG = {
  apiKey: 'AIzaSyCsJ8HK2Wo7FJSTxwdCk3cdnOBXThpTUPo',
  authDomain: 'prototype-comments-27106.firebaseapp.com',
  projectId: 'prototype-comments-27106',
  storageBucket: 'prototype-comments-27106.firebasestorage.app',
  messagingSenderId: '1010970126486',
  appId: '1:1010970126486:web:9d1e055488207759aebab7',
};

async function loadFirebase() {
  const [app, store, auth] = await Promise.all([
    import(`${FB}/firebase-app.js`),
    import(`${FB}/firebase-firestore.js`),
    import(`${FB}/firebase-auth.js`),
  ]);
  return { ...app, ...store, ...auth };
}

/** app 名字帶 projectId：同頁掛多份、各指不同專案時不會互相沿用第一份的設定。 */
function appFor(fb, config, name) {
  const existing = fb.getApps().find(a => a.name === name);
  return existing || fb.initializeApp(config, name);
}

/**
 * 這份標記要用哪個 Firebase app 名字。
 *
 * 預設帶 projectId，理由見 appFor。`auth: 'host'` 是唯一的例外，而那個例外
 * 正是它能沿用頁面身分的**全部機制**：Firebase 把登入狀態存進 IndexedDB，
 * 鍵是 `firebase:authUser:{apiKey}:{app 名字}`。這支 script 從 CDN 載自己那份
 * SDK，與頁面自己打包的那份是兩個互不相識的實例——app／auth／db 物件不能互相
 * 傳遞（跨實例的 component 沒註冊過，會直接 throw）。兩邊唯一共用得到的東西
 * 就是那把鍵，所以**名字一樣**才讀得到同一個已登入的使用者。
 *
 * 也因此 host 模式必須傳與頁面相同的 `firebaseConfig`——apiKey 是那把鍵的另一半。
 */
function appNameFor(opts, mode) {
  if (opts.appName) return opts.appName;
  return mode === 'host' ? '[DEFAULT]' : `element-markup:${opts.projectId}`;
}

/** `page` 可以給字串或函式——函式在每次求值當下才呼叫（SPA／deck 這種網址不變的頁面要用）。 */
function resolvePage(page) {
  if (typeof page === 'function') {
    try { return String(page() || '') || location.pathname; }
    catch { return location.pathname; }
  }
  return page || location.pathname;
}

/**
 * 點擊處底下的 app 元素。工具自己的 DOM 一律標了 `data-em`，據此排除——
 * 不排除的話會標到自己的按鈕，而且完全不會報錯。
 */
function pickTarget(shield, clientX, clientY) {
  shield.style.pointerEvents = 'none';
  const node = document.elementFromPoint(clientX, clientY);
  shield.style.pointerEvents = '';
  if (!node || node === document.body || node === document.documentElement) return null;
  if (node.closest('[data-em]')) return null;
  return node;
}

/**
 * SPA 換頁：`popstate` 只在上一頁／下一頁時發，站內用 `pushState` 導航**不會**發——
 * 於是標記層還停在前一頁的資料上，而且完全不報錯。這裡補一個自訂事件補上那個缺口。
 *
 * 攔截寫成「可重入 + 合作式」：
 *   - 只 patch 一次（旗標記在 history 物件上），同頁掛多份元件不會疊上好幾層。
 *   - 呼叫的是**當下**那支函式，不是原生的——別的函式庫若也 patch 過，它的行為照樣跑到，
 *     我們只在它之後補發事件，不搶不蓋。
 *   - patch 不解除：解除等於把後來疊上去的別人那層一起砍掉。它只多發一個事件，留著無害。
 *   - **patch 不了就跳過那一支**：host 頁面凍結 history（`Object.freeze`）、或把某一支設成
 *     不可寫，都是合法的做法，而那時賦值在 strict mode 會丟錯。讓錯誤往上冒等於整個回饋
 *     功能走 `showInitFailure()` 陣亡——為了少一個 SPA 導航觸發點賠掉全部功能不成比例。
 *   - 旗標在**任何一支包成功**時就要設起來：只包到 pushState 卻沒設旗標的話，下次 init
 *     會把 pushState 再包一層，一次導航發兩個事件。
 */
const LOCATION_EVENT = 'em:locationchange';
const PATCH_FLAG = '__emLocationPatched';

function patchHistory() {
  const history = window.history;
  if (!history || history[PATCH_FLAG]) return;
  let patched = 0;
  for (const name of ['pushState', 'replaceState']) {
    const previous = history[name];
    if (typeof previous !== 'function') continue;
    const wrapper = function patchedHistoryMethod(...args) {
      const result = previous.apply(this, args);
      // 事件一定在原函式之後才發：處理端會去讀 location，早發就讀到舊網址。
      window.dispatchEvent(new Event(LOCATION_EVENT));
      return result;
    };
    // 兩種失敗都要接住：strict mode 會丟錯，非 strict 的宿主則可能靜靜不生效——
    // 所以賦值後回頭確認真的換上去了，沒換上去就當這一支沒包到。
    try {
      history[name] = wrapper;
      if (history[name] === wrapper) patched++;
    } catch { /* 這一支包不了，其餘照常 */ }
  }
  if (!patched) return;   // 一支都沒包到 → 不設旗標，之後的 init 還有機會再試
  try { Object.defineProperty(history, PATCH_FLAG, { value: true }); }
  catch {
    try { history[PATCH_FLAG] = true; }
    catch { /* 旗標也寫不進去；能包的都包過了，重複 init 頂多多發一個事件，不致命 */ }
  }
}

export async function initElementMarkup(opts = {}) {
  try {
    return await start(opts);
  } catch (error) {
    // 掛不起來時在畫面上說一句。只印 console 的話，手機上的使用者看到的是
    // 「回饋按鈕不見了」而沒有任何線索——連要回報什麼都不知道。
    console.error('[element-markup] 初始化失敗', error);
    showInitFailure(error?.message ? String(error.message).slice(0, 160) : String(error).slice(0, 160));
    return { setMarking() {}, destroy() { document.querySelector('.em-fail')?.remove(); } };
  }
}

async function start(opts) {
  if (!opts.projectId) throw new Error('initElementMarkup: projectId is required');
  const fb = opts._firebase || await loadFirebase();
  const config = opts.firebaseConfig || DEMO_CONFIG;
  if (!opts.firebaseConfig && !opts._firebase) {
    console.warn('[element-markup] 沒有傳 firebaseConfig，標記會寫進共用示範專案，你的 bridge 讀不到。');
  }

  // 'anonymous'（預設）｜'google'（自己跑 OAuth）｜'host'（沿用頁面已登入的人）
  const mode = opts.auth || 'anonymous';
  /*
   * host 模式配上示範專案的 config 是一個「不會報錯、只會靜靜錯掉」的組合：
   * 共用的 session 鍵是 apiKey + app 名字，apiKey 不是頁面那把就永遠讀不到那個
   * 已登入的人，畫面上只會出現一句「請先登入這個網站」——而他就是登入的。
   * 這裡直接擋下來，讓掛的人當場知道少傳了什麼。
   */
  if (mode === 'host' && !opts.firebaseConfig && !opts._firebase) {
    throw new Error('initElementMarkup: auth:\'host\' 必須傳頁面自己的 firebaseConfig');
  }
  const app = appFor(fb, config, appNameFor(opts, mode));
  const db = fb.getFirestore(app);
  const auth = fb.getAuth(app);
  const col = fb.collection(db, 'prototype-comments', opts.projectId, 'comments');
  // 與 store.js 同一種寫法（完整路徑而非 col+id）：mock 與真 SDK 都認這個形狀。
  const docRef = (id) => fb.doc(db, 'prototype-comments', opts.projectId, 'comments', id);

  const state = { marking: false, user: null, marks: [], pending: null, unsub: null };
  const page = () => resolvePage(opts.page);

  const ui = mountChrome({
    label: opts.label || '給回饋',
    // 登入擋在「進入標記模式」這一刻，不是「點下某個元素」的那一刻——
    // 後者會讓使用者每點一個元件就被彈窗打斷一次，而且是在他已經想好要說什麼之後。
    onToggleMark: async () => {
      if (state.marking) return setMarking(false);
      ui.fab.disabled = true;
      try {
        const user = await ensureUser();   // 匿名時使用者無感，只是換一個 uid
        if (user) setMarking(true);
      } finally {
        // 一定要解除。走 redirect 時頁面會跳走所以無所謂，但**跳轉沒真的發生**
        // （被擋、失敗、或環境不支援）時，少了這行按鈕就永遠卡在灰色不能按——
        // 使用者看到的是「按鈕不見了／按不動」，而畫面上沒有任何原因。
        ui.fab.disabled = false;
      }
    },
    onOpenDrawer: (id) => openDrawer(id),
  });

  /**
   * 一開始捲頁就把浮動鈕縮成小圓鈕。
   *
   * 捲頁＝正在讀內容，而這顆鈕就停在右下角——在 390×844 的手機上，它蓋掉的常常正好是
   * 「代價：…」那一句。載入時仍是完整標籤（要看得到它是什麼），使用者一動它才讓位；
   * 進標記模式時 CSS 會把它拉回全尺寸，所以「正在標記」依然一眼看得出來。
   */
  window.addEventListener('scroll', () => { ui.fab.dataset.compact = 'true'; }, { passive: true, once: true });

  // ── 身分 ────────────────────────────────────────────────────────────────────
  // 預設**匿名**：signInAnonymously 只是跟 Firebase 換一個 uid，不走 OAuth，
  // 所以在 LINE／FB 的內建瀏覽器裡也能用——Google 封鎖 in-app WebView 的 OAuth，
  // 那是它的政策，換 signInWithRedirect 也一樣被擋。收回饋的人用哪個瀏覽器不是
  // 我們能選的，能選的是不要求登入。
  //
  // 想具名的人可以自己在輸入卡填名字（記在這台裝置上，下次自動帶）。
  // 需要「保證是本人」的場合才傳 auth:'google'。
  /**
   * 登入失敗的原因要說出來。吞掉的下場是使用者每點一次就跳一次彈窗、
   * 每次都失敗，而畫面上完全看不出為什麼——實際踩過一次，症狀是
   * 「我都沒辦法使用」，真因是網域沒加進 Firebase 的授權清單。
   */
  const SIGN_IN_ERRORS = {
    'auth/unauthorized-domain':
      `這個網域（${location.hostname}）沒有加進 Firebase 的授權清單，登入不會成功。`
      + '要掛這頁的人到 Firebase Console → Authentication → Settings → Authorized domains 加進去。',
    'auth/popup-blocked': '瀏覽器擋掉了登入彈窗，允許彈出視窗後再試一次。',
    'auth/popup-closed-by-user': '登入視窗被關掉了，再按一次。',
    'auth/cancelled-popup-request': '',   // 連按兩次造成，不必吵使用者
  };

  /**
   * `auth: 'host'`——身分完全由頁面決定，這支 script **絕不主動發起登入**。
   *
   * 給的是本來就有登入閘的站（例如診所自己的病歷系統）：使用者早就用 Google
   * 登入過了，再彈一次 OAuth 只是多一次打斷，而且那一次很可能失敗（跨站
   * 儲存、in-app WebView），結果是「明明已經登入卻留不了言」。
   *
   * 這也是唯一能給出**穩定 uid** 的模式：匿名 uid 是「每個瀏覽器 × 每個專案」
   * 各生一組，換一台裝置就編不動自己先前的標記。沿用頁面的 Google 身分之後，
   * 編輯／刪除（rules 比對 authorUid）在任何裝置上都成立。
   */
  const hostSession = mode === 'host';
  const anonymous = mode === 'anonymous';
  const HOST_SIGN_IN_HINT = '請先登入這個網站，再回來留回饋。';

  /**
   * 手機一律走 redirect，不用 popup。
   *
   * `signInWithPopup` 在手機瀏覽器常被當成彈出廣告直接擋掉，而且擋掉時
   * 未必丟得出錯誤——使用者的感受是「按了完全沒動靜」，實際踩過一次。
   * redirect 是整頁跳走再回來，沒有彈窗可擋。
   */
  const isMobile = () => /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  const REDIRECT_FALLBACK = ['auth/popup-blocked', 'auth/popup-closed-by-user',
    'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'];

  /**
   * 跨網域的 authDomain ＋ 擋第三方儲存的瀏覽器 = redirect 登入必定失敗。
   *
   * Firebase 官方已知限制（2024-06-24 起）：SDK 靠一個連到 authDomain 的跨站 iframe
   * 完成 redirect 流程，而 Safari 16.1+／Chrome 115+／Firefox 109+ 擋掉跨站儲存後，
   * 使用者會被導回、卻**沒有登入**——而且不會有任何錯誤。症狀是「登入兩次還是沒登入」。
   * https://firebase.google.com/docs/auth/web/redirect-best-practices
   *
   * 官方解法是讓 authDomain 與 app 同源（自訂網域或反向代理）。在那之前，明知會
   * 失敗就不要讓使用者白跳一趟 Google——直接說清楚，並指回不受影響的匿名模式。
   */
  const crossSiteAuth = () => {
    const domain = (config.authDomain || '').toLowerCase();
    return !!domain && domain !== location.hostname.toLowerCase();
  };

  async function signInWithGoogle() {
    const provider = new fb.GoogleAuthProvider();
    if (isMobile()) {
      if (crossSiteAuth()) {
        toast('這個瀏覽器擋跨站儲存，Google 登入會跳回來但登不進去（Firebase 已知限制）。'
          + '改用不需登入的模式即可，功能完全一樣。');
        console.warn('[element-markup] authDomain（' + config.authDomain + '）與本站不同源，'
          + '行動瀏覽器上的 signInWithRedirect 無法完成。'
          + '見 https://firebase.google.com/docs/auth/web/redirect-best-practices');
        return null;
      }
      await fb.signInWithRedirect(auth, provider);   // 頁面會離開，這裡不會回來
      return null;
    }
    try {
      return (await fb.signInWithPopup(auth, provider)).user;
    } catch (error) {
      if (!REDIRECT_FALLBACK.includes(error?.code)) throw error;
      // 桌機也可能擋彈窗（擴充功能、嚴格設定）→ 退回 redirect，而不是放著不管
      console.warn('[element-markup] 彈窗被擋，改用整頁跳轉登入', error.code);
      await fb.signInWithRedirect(auth, provider);
      return null;
    }
  }

  /**
   * host 模式要等第一次 auth 狀態落地，才知道這頁「到底有沒有人登入」。
   *
   * 從 IndexedDB 還原身分是非同步的：不等就會在剛載入的頁面上把已經登入的人
   * 判成沒登入，而他看到的只有一句「請先登入這個網站」——他明明就登入了。
   * 逾時是防呆，讓按鈕不會因為 auth 永遠不落地而卡住不能按。
   */
  let settleAuth;
  const authSettled = new Promise((resolve) => { settleAuth = resolve; });
  const AUTH_SETTLE_MS = 8000;

  async function hostUser() {
    if (state.user) return state.user;
    await Promise.race([authSettled, new Promise(r => setTimeout(r, AUTH_SETTLE_MS))]);
    if (!state.user) toast(HOST_SIGN_IN_HINT);
    return state.user;
  }

  async function ensureUser() {
    if (state.user) return state.user;
    if (hostSession) return hostUser();
    try {
      if (anonymous) return (await fb.signInAnonymously(auth)).user;
      return await signInWithGoogle();
    } catch (error) {
      const known = SIGN_IN_ERRORS[error?.code];
      if (known) toast(known);
      else if (known !== '') toast(anonymous ? '連不上伺服器，等一下再試。' : '登入沒有完成，再試一次。');
      console.error('[element-markup] 取得身分失敗', error?.code || error);
      return null;
    }
  }

  // 名字記在這台裝置上：不強迫留名，但留過一次就不必每則重打。
  const NAME_KEY = `em-name:${opts.projectId}`;
  const savedName = () => { try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; } };
  const rememberName = (name) => { try { localStorage.setItem(NAME_KEY, name); } catch { /* 私密模式 */ } };

  /**
   * 按鈕文字要自己說清楚會發生什麼事。
   *
   * 先前具名模式的按鈕跟匿名版一樣寫「給回饋」，「按下去會跳登入」只寫在 title 裡——
   * 手機上看不到 tooltip，所以使用者的感受是「沒有看到 Google 登入」。
   * 畫面上看不出來的狀態，等於不存在。
   */
  function fabTitle() {
    if (anonymous) return '不需要登入，直接點頁面上的元件留言';
    if (state.user) return `以 ${state.user.displayName || state.user.email} 的身分標記`;
    // host 模式不會自己彈登入，所以要說的是「去登入這個網站」而不是「我會請你登入」
    return hostSession ? HOST_SIGN_IN_HINT : '會先請你用 Google 登入';
  }

  function refreshFab() {
    if (state.marking) { ui.fab.textContent = '✕ 結束標記'; return; }
    const needsSignIn = mode === 'google' && !state.user;
    ui.fab.textContent = needsSignIn ? '🔒 用 Google 登入給回饋' : (opts.label || '給回饋');
    ui.fab.title = fabTitle();
  }

  let announcedUser = null;
  // 從 Google 跳轉回來時把結果收下。不處理的話 onAuthStateChanged 仍會拿到 user，
  // 但錯誤（例如網域沒授權）會靜靜消失，使用者只看到「跳出去又跳回來，還是沒登入」。
  // 只有自己跑 OAuth 的模式需要收跳轉結果。host 模式的跳轉是頁面自己發起的，
  // 由頁面自己收——這裡再收一次會把它的結果吃掉。
  if (mode === 'google') {
    fb.getRedirectResult(auth).catch((error) => {
      const known = SIGN_IN_ERRORS[error?.code];
      toast(known || '登入沒有完成，再試一次。');
      console.error('[element-markup] 跳轉登入失敗', error?.code || error);
    });
  }

  // 目前這次訂閱是用誰的身分讀的。undefined＝還沒訂閱過，null＝沒登入。
  let subscribedAs;

  fb.onAuthStateChanged(auth, (user) => {
    state.user = user;
    settleAuth();
    refreshFab();
    // 具名模式登入成功要說一聲：不然使用者不確定「剛剛那個彈窗到底成功了沒」。
    // host 模式不說：登入不是這支 script 做的，跳一句「已登入」只會讓人以為
    // 剛剛按的按鈕做了什麼——他早就登入了。
    if (mode === 'google' && user && user.uid !== announcedUser) {
      announcedUser = user.uid;
      toast(`已登入：${user.displayName || user.email}`);
    }
    // 規則要登入才能讀時，登入前的訂閱已經被擋掉、不會自己恢復，換了身分要重讀一次
    if (subscribedAs !== undefined && subscribedAs !== (user?.uid ?? null)) subscribe();
    // 拿到 uid 之後才知道哪些是「自己的」，要重畫才會長出編輯／刪除
    if (state.marks.length) render();
  });

  // ── 資料 ────────────────────────────────────────────────────────────────────
  /*
   * 讀不到的時候要在**畫面上**說，而且只說一次。
   *
   * 只寫 console 的後果不是「少了什麼」，是「我標過的框都不見了」——讀不到的畫面
   * 跟「還沒標過」長得一模一樣，所以使用者會合理地以為自己根本沒留成，然後重標
   * 一次、或者反覆問「有沒有人看到」。送出失敗早就有畫面提示，讀取失敗沒有，
   * 是漏掉的那半邊。
   *
   * 只說一次：換頁（onRoute）會重新訂閱，rules 沒開 read 這種持續性的失敗每換
   * 一頁就再跳一次，同一句話跟著人跑反而變成噪音。收到任何一次成功的快照就把
   * 旗標放掉——下一次再壞，那是新的一次，該說。
   */
  let readFailureAnnounced = false;

  function subscribe() {
    state.unsub?.();
    subscribedAs = state.user?.uid ?? null;
    const q = fb.query(col, fb.where('screenId', '==', page()));
    state.unsub = fb.onSnapshot(q, (snap) => {
      readFailureAnnounced = false;
      state.marks = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .filter(m => m.selector && !m.parentId)
        .sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0));
      render();
    }, (error) => {
      // 沒登入被規則擋下是正常的，不是壞掉：不跳錯誤，只把畫面上的標記收掉，登入後會重讀。
      if (error?.code === 'permission-denied' && !state.user) {
        state.marks = [];
        render();
        return;
      }
      // 靜默失敗＝「我標了但沒人收到」，所以一定要吭聲。
      console.error('[element-markup] 讀取標記失敗（多半是 Firestore rules 沒開 read）', error);
      if (readFailureAnnounced) return;
      readFailureAnnounced = true;
      /*
       * 給人看的話：不提 Firestore、不提 rules、不把 error 印出來。讀的人可能是
       * 醫師或設計師，技術錯誤訊息對他們只是另一種形式的靜默。要讓他知道的只有
       * 兩件事：不是你沒留成、以及接下來可以做什麼。
       */
      toast('暫時讀不到你之前留的標記，重新整理看看。');
    });
  }

  async function save(body) {
    const { selector, anchorId, anchorAttr, elementText, relX, relY } = state.pending;
    // 匿名：名字用填的，留空就是「未署名」——不假裝知道你是誰。
    const typed = anonymous ? ui.nameInput.value.trim() : '';
    if (anonymous) rememberName(typed);
    const authorName = anonymous
      ? (typed || '未署名')
      : (state.user.displayName || state.user.email);
    await fb.addDoc(col, {
      type: 'positional',
      screenId: page(),
      selector, relX, relY,
      /*
       * 三個都寫進去，而且 anchorId 沒有時明寫 null（不是省略）——
       * Firestore 查不到「欄位不存在」，省略等於之後想撈「哪些沒有穩定錨點」時撈不到。
       * elementText 一律要有：它是頁面改版後唯一能重新比對的線索，成本近乎零。
       */
      anchorId: anchorId || null,
      anchorAttr: anchorAttr || null,
      elementText,
      body: body.slice(0, 2000),
      authorUid: state.user.uid,
      authorName,
      authorPhoto: state.user.photoURL || '',
      resolved: false,
      filedAt: null,          // bridge 靠這個欄位認「還沒收進待辦」，見 user-feedback skill
      createdAt: fb.serverTimestamp(),
    });
  }

  /** 只有自己標的才給改／刪——rules 也是這樣擋的，前端只是不要顯示做不到的按鈕。 */
  const isMine = (mark) => !!state.user && mark.authorUid === state.user.uid;

  async function editMark(mark, body) {
    try {
      await fb.updateDoc(docRef(mark.id), { body: body.slice(0, 2000), editedAt: fb.serverTimestamp() });
    } catch (error) {
      console.error('[element-markup] 改不動', error);
      toast('改不動，重新整理後再試一次。');
    }
  }

  async function deleteMark(mark) {
    try {
      await fb.deleteDoc(docRef(mark.id));
      toast('已刪除');
    } catch (error) {
      console.error('[element-markup] 刪不掉', error);
      toast('刪不掉——只有自己標的才能刪。');
    }
  }

  /**
   * 已處理與否。刻意**不碰 filedAt**：那是 bridge 的記帳（收進待辦了沒），
   * 這裡改的是人的判斷（真的處理完了沒）。混在一起的話，使用者一標記、
   * bridge 一撈走，框就變綠說「已處理」——那個框會說謊。
   */
  async function toggleResolved(mark) {
    const user = await ensureUser().catch(() => null);
    if (!user) return;
    const next = !mark.resolved;
    const by = anonymous ? (savedName() || '未署名') : (user.displayName || user.email);
    try {
      await fb.updateDoc(docRef(mark.id), next
        ? { resolved: true, resolvedBy: by, resolvedByUid: user.uid, resolvedAt: fb.serverTimestamp() }
        : { resolved: false, resolvedBy: '', resolvedByUid: '', resolvedAt: null });
    } catch (error) {
      // 沒接住的話：框的顏色不變、console 以外沒有任何線索，使用者只會覺得
      // 「按了沒反應」而一直按。用字跟改不動／刪不掉同一套，不另立一種說法。
      console.error('[element-markup] 已處理狀態改不動', error);
      toast('改不動，重新整理後再試一次。');
    }
  }

  // ── 標記模式 ────────────────────────────────────────────────────────────────
  function setMarking(next) {
    state.marking = next;
    document.body.classList.toggle('em-marking', next);
    ui.fab.dataset.active = String(next);
    refreshFab();
    if (!next) { ui.hover.style.display = 'none'; ui.input.classList.remove('show'); state.pending = null; }
  }

  ui.shield.addEventListener('pointermove', (e) => {
    const node = pickTarget(ui.shield, e.clientX, e.clientY);
    if (!node) { ui.hover.style.display = 'none'; return; }
    ui.hover.style.display = 'block';
    placeBox(ui.hover, node);
  });

  ui.shield.addEventListener('click', async (e) => {
    const node = pickTarget(ui.shield, e.clientX, e.clientY);
    if (!node) return;
    const user = state.user || await ensureUser();   // 一般走不到這裡：進標記模式時已經登入過
    if (!user) return setMarking(false);
    const rect = node.getBoundingClientRect();
    state.pending = {
      selector: cssSelectorFor(node),
      // 穩定 id 與文字都在這裡一起擷取：頁面改版之後，這兩個是唯一還對得上的東西
      ...anchorFor(node),
      elementText: elementTextFor(node),
      relX: rect.width ? +(((e.clientX - rect.left) / rect.width) * 100).toFixed(2) : 50,
      relY: rect.height ? +(((e.clientY - rect.top) / rect.height) * 100).toFixed(2) : 50,
    };
    openInput(ui, { x: e.clientX, y: e.clientY, selector: state.pending.selector, node, user,
      anonymous, savedName: savedName() });
  });

  ui.ta.addEventListener('input', () => { ui.send.disabled = !ui.ta.value.trim(); });
  ui.cancel.onclick = () => { ui.input.classList.remove('show'); state.pending = null; };
  ui.send.onclick = async () => {
    const body = ui.ta.value.trim();
    if (!body || !state.pending) return;
    ui.send.disabled = true;
    try {
      await save(body);
      ui.input.classList.remove('show');
      state.pending = null;
      setMarking(false);
      toast('已送出，謝謝你的回饋');
      opts.onSent?.();
    } catch (error) {
      console.error('[element-markup] 送出失敗', error);
      ui.send.disabled = false;
      ui.input.querySelector('.em-err')?.remove();
      const err = document.createElement('p');
      err.className = 'em-err';
      err.textContent = '送出失敗，再按一次試試。';
      ui.input.append(err);
    }
  };

  // ── 顯示 ────────────────────────────────────────────────────────────────────
  function openDrawer(id) {
    ui.drawer.classList.add('open');
    if (id == null) return;
    const row = ui.list.querySelector(`[data-mark-id="${CSS.escape(String(id))}"]`);
    if (row) { row.scrollIntoView({ block: 'center' }); highlightMark(id); }
  }

  // 點頁面上的標記 → 就地跳出那一則，而不是把人丟進右側清單裡自己找。
  function popoverFor(id, at) {
    const index = state.marks.findIndex(m => m.id === id);
    if (index < 0) return;
    highlightMark(id);
    showMarkPopover(ui, state.marks[index], index, handlers(), at);
  }

  const handlers = () => ({
    isMine,
    onEdit: (m, body) => void editMark(m, body),
    onDelete: (m) => void deleteMark(m),
    onToggle: (m) => void toggleResolved(m),
    onFocus: (m) => {
      // 跟畫框走同一條解析（穩定 id → 文字 → 位置路徑），否則點列表跳到的位置
      // 會跟畫面上的框不是同一個地方
      const { node } = resolveAnchor(m);
      node?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      highlightMark(m.id);
    },
    onFocusId: popoverFor,
  });

  /**
   * 「已經畫出來的框，位置還對嗎」的簽章。
   *
   * 只看**被標記的那些元素**在文件座標上的矩形（外加「這則現在錨不到任何元素」這個狀態），
   * 不看頁面其它任何東西。這是整個閘門的關鍵：在正常頁面上，畫框不會改變被標記元素的矩形
   * （`.em-box` 是 absolute，脫離文件流），所以「重畫」不會讓簽章變動——沒有這個性質，
   * observer 觸發 render、render 又觸發 observer，就是無限重繪風暴。
   *
   * 這是「正常頁面上成立」，不是結構上不可能：host 頁面若寫了指名我們 class 的選擇器
   * （例如 `body:has(.em-box) #target { … }`），插入框確實會改變目標的矩形，那時
   * 簽章會在「有框／沒框」之間來回而重繪不會停。刻意不為此加防禦——要踩到得由 host
   * 自己寫 CSS 指名我們的內部 class，發生機率極低，而防禦碼的代價是常駐的。
   * 真的遇到時症狀會很明顯（那一頁持續重繪），從這段註解回推得到原因。
   *
   * 用文件座標（加上捲動位移）而不是視窗座標：純捲動不該讓簽章變，捲動本來就有自己那條線。
   *
   * 每則都要 querySelector ＋ getBoundingClientRect（強制 layout），所以沒有標記時
   * 直接回空字串——多數頁面多數時候就是這個狀態，不必為了「沒有東西」去量頁面。
   */
  function anchorSignature() {
    if (!state.marks.length) return '';
    const parts = [];
    for (const mark of state.marks) {
      const { node } = resolveAnchor(mark);
      if (!node) { parts.push(`${mark.id}:none`); continue; }
      const r = node.getBoundingClientRect();
      parts.push(`${mark.id}:${Math.round(r.left + window.scrollX)},${Math.round(r.top + window.scrollY)}`
        + `,${Math.round(r.width)},${Math.round(r.height)}`);
    }
    return parts.join('|');
  }

  let lastSignature = '';

  /**
   * 每則標記此刻是哪一種：畫得出來（drawn）／元素在但看不到（hidden）／找不到元素（gone）。
   * 框、清單與底下那兩句補充說明都由這個決定，所以它一變就必須整份重畫。
   * lastDrawKey 記的是上次 render() 當下的樣子，捲動時拿來判斷「只挪框」還成不成立。
   */
  const drawStates = () => state.marks.map((mark) => {
    const { node } = resolveAnchor(mark);
    if (!node) return { mark, node, kind: 'gone' };
    return { mark, node, kind: node.getClientRects().length ? 'drawn' : 'hidden' };
  });
  const drawKey = (states) => states.map(s => `${s.mark.id}:${s.kind}`).join('|');
  let lastDrawKey = '';

  function render() {
    renderMarks(ui, state.marks, handlers());
    lastDrawKey = drawKey(drawStates());
    // 視窗顯示的那則若已經不在了（自己刪掉、或別人刪的），就收起來——
    // 不然它會停在畫面上說著一則不存在的留言。檢查放在這裡而不是捲動事件裡，
    // 因為刪除走的是 snapshot 更新，不是捲動。
    const shownId = ui.pop.dataset.markId;
    if (shownId && !state.marks.some(m => String(m.id) === shownId)) hideMarkPopover(ui);
    // 畫完就把簽章對齊現況：少了這行，第一次 DOM 抖動會因為「簽章還沒初始化」白重畫一次。
    lastSignature = anchorSignature();
  }

  // 改變視窗：重畫框，並讓留言視窗重新對準它那個框
  // （視窗是 fixed 的——absolute 會把頁面撐寬，見 positionPopover 的說明）。
  const reflow = () => { render(); positionPopover(ui); };
  addEventListener('resize', reflow);

  /**
   * 捲動通常只讓框的「位置」過期，這時只挪框，不走 render()——render() 會重建右側清單，
   * 使用者正在編輯的那一列會連同打到一半的字與焦點一起被換掉。
   *
   * 但頁面自己的捲動處理可能順手讓某個被標記的元素出現或消失（捲到才展開、捲到才載入）。
   * 那時「有哪幾則畫得出來」變了，只挪框會漏畫新出現的那則；而且挪完若照樣對齊簽章，
   * MutationObserver 那條會以為位置沒變而跳過，那則就永遠沒有框。所以先比對 drawKey，
   * 有任何一則的狀態變了就整份重畫（render 會自己對齊簽章與 drawKey）。
   * 狀態沒變才只挪框，這時框與現況一致，才可以把簽章對齊（否則巢狀捲動改了元素的文件
   * 座標，下一次無關的 DOM 變動會被當成位置變了而整份重畫）。
   */
  const repositionBoxes = () => {
    const states = drawStates();
    if (drawKey(states) !== lastDrawKey) return reflow();
    const boxes = new Map([...document.querySelectorAll('.em-box')].map(b => [b.dataset.markId, b]));
    for (const { mark, node, kind } of states) {
      if (kind !== 'drawn') continue;
      const box = boxes.get(String(mark.id));
      if (!box) return reflow();   // 狀態說該有框卻沒有：DOM 被外力動過，不猜，整份重畫
      placeBox(box, node);
    }
    positionPopover(ui);
    lastSignature = anchorSignature();
  };
  // capture：頁面裡任何一格在捲都要聽到。scroll 事件不會冒泡，只在 window 上聽的話，
  // 投影片 deck、側邊欄、modal 這種「頁面裡一格在捲」的情況，內容跑了框還停在原地。
  // 代價是也會收到工具自己 UI 的捲動（紀錄清單、編輯框），那些跟框的位置無關，略過——
  // 與 MutationObserver、animationend 用同一條判準（工具的 DOM 一律帶 data-em）。
  // 不同捲動區一幀可以各來一個事件，用 requestAnimationFrame 收成一幀最多挪一次。
  let scrollRaf = null;
  const onScroll = (e) => {
    if (e.target instanceof Element && e.target.closest('[data-em]')) return;   // target 是 document 時照常處理
    if (scrollRaf !== null) return;
    scrollRaf = requestAnimationFrame(() => { scrollRaf = null; repositionBoxes(); });
  };
  addEventListener('scroll', onScroll, { passive: true, capture: true });
  // 點到 popover 以外的地方就收起來——包含頁面本身與別的標記
  const onDocClick = (e) => {
    if (!ui.pop.classList.contains('show')) return;
    if (ui.pop.contains(e.target)) return;
    hideMarkPopover(ui);
  };
  const onEsc = (e) => { if (e.key === 'Escape') hideMarkPopover(ui); };
  document.addEventListener('click', onDocClick, true);
  document.addEventListener('keydown', onEsc);
  // SPA 換頁：網址變了就換一批標記（screenId 是以 page() 求值的）
  const onRoute = () => subscribe();
  addEventListener('hashchange', onRoute);
  addEventListener('popstate', onRoute);
  // pushState/replaceState 不發 popstate，所以自己補一支（見檔案上方 patchHistory）
  patchHistory();
  addEventListener(LOCATION_EVENT, onRoute);

  /**
   * 頁面內容變動 → 重新定位（沒有換網址的情況）。
   *
   * 展開一段文字、切換分頁、載入圖片……都會把已標記的元素推到別的位置，而標記框是絕對座標，
   * 不會自己跟上：使用者看到的是「框指著隔壁那個東西」，沒有任何錯誤訊息。
   *
   * 三層閘門，缺一就會變成重繪風暴（refresh 改 DOM → observer 再觸發 → 無限循環）：
   *   1. 自己造成的變動直接略過（工具的 DOM 一律有 `data-em`）。
   *   2. 每幀最多排一次（requestAnimationFrame 節流）；沒有任何標記時連排都不排。
   *   3. rAF 內比對錨點簽章，位置沒變就不重畫——這層才是真正止血的，因為第 1 層擋不掉
   *      「頁面自己的 hover / 動畫」這種與標記無關的變動。
   * 簽章真的變了之後還有第 4 層「沉澱期」，見下方 settleStep——那層處理的是
   * 「一次 mutation、卻要花 400ms 才走到定位」的 CSS transition。
   */
  const isSelfMutation = (m) => {
    if (m.target instanceof Element && m.target.closest('[data-em]')) return true;
    const touched = [...m.addedNodes, ...m.removedNodes];
    return touched.length > 0 && touched.every(n => n instanceof Element && n.hasAttribute('data-em'));
  };

  /**
   * 第 4 層：位置**變過之後**的沉澱期。
   *
   * class 一改只發一次 mutation，但版面不會在那一幀就定下來——展開／切分頁多半是
   * 300～500ms 的 CSS transition。只在下一幀量一次的話，框會定格在動畫剛開始的位置，
   * 元素繼續走到終點，而之後沒有任何觸發點會再修正它（transition 期間不發 mutation）。
   *
   * 所以簽章一旦真的變動，就進入沉澱期：每幀重量一次，變了就重畫，直到連續
   * SETTLE_STABLE_FRAMES 幀不變、或超過 SETTLE_MAX_MS 為止。
   *
   * 這不會破壞防重繪風暴的性質：
   *   - 沉澱期**只在簽章真的變過**之後才開始，頁面自己的 hover／顏色動畫進不來
   *     （它們不改被標記元素的矩形，簽章不動）。
   *   - 期間仍是每幀最多量一次、仍然簽章比對過才重畫。
   *   - 有時間上限，就算頁面在跑無止盡的動畫也會自己停，不會變成常駐的每幀重繪。
   */
  const SETTLE_STABLE_FRAMES = 3;
  const SETTLE_MAX_MS = 1000;
  let settleRaf = null;
  let settleUntil = 0;
  let stableFrames = 0;

  const settleStep = () => {
    settleRaf = requestAnimationFrame(() => {
      settleRaf = null;
      if (anchorSignature() === lastSignature) stableFrames++;
      else { stableFrames = 0; reflow(); }   // reflow → render 會把 lastSignature 對齊現況
      if (stableFrames >= SETTLE_STABLE_FRAMES || performance.now() > settleUntil) return;
      settleStep();
    });
  };
  const startSettle = () => {
    settleUntil = performance.now() + SETTLE_MAX_MS;   // 又動了就把期限往後推
    stableFrames = 0;
    if (settleRaf === null) settleStep();
  };

  let reflowRaf = null;
  const scheduleReflow = () => {
    if (reflowRaf !== null || settleRaf !== null) return;   // 沉澱期本身就在每幀重量了
    if (!state.marks.length) return;                       // 沒有標記就沒有東西要對齊
    reflowRaf = requestAnimationFrame(() => {
      reflowRaf = null;
      if (anchorSignature() === lastSignature) return;
      reflow();
      startSettle();
    });
  };
  const onMutate = (records) => {
    if (records.every(isSelfMutation)) return;
    scheduleReflow();
  };
  /**
   * transition／animation 結束時再補一次。
   *
   * 兩者互補：沉澱期接得住比 1 秒短的、以及被中途取代而根本不發 transitionend 的動畫；
   * 這一支接得住比 1 秒長的。走 capture 是因為 animationend 不保證冒泡到 document。
   */
  const onAnimationEnd = (e) => {
    if (e.target instanceof Element && e.target.closest('[data-em]')) return;   // 我們自己的動畫
    scheduleReflow();
  };
  document.addEventListener('transitionend', onAnimationEnd, true);
  document.addEventListener('animationend', onAnimationEnd, true);

  let observer = null;
  try {
    observer = new MutationObserver(onMutate);
    observer.observe(document.body, {
      attributes: true,
      // 只盯這三個屬性：顯示／隱藏與版面幾乎都是走它們。盯全部屬性等於每個 aria-*、
      // data-* 更新都要進一次閘門，成本大而多出來的命中近乎零。
      attributeFilter: ['class', 'style', 'hidden'],
      // childList 也要：「在被標記元素上方插入一段」是插節點，不是改屬性。
      childList: true,
      subtree: true,
    });
  } catch { /* 環境沒有 MutationObserver → 至少 resize/scroll/route 那幾條還在 */ }

  refreshFab();
  subscribe();

  return {
    setMarking,
    destroy: () => {
      state.unsub?.();
      removeEventListener('resize', reflow);
      removeEventListener('scroll', onScroll, { capture: true });  // 要跟 add 的 capture 一致才拆得掉
      document.removeEventListener('click', onDocClick, true);
      document.removeEventListener('keydown', onEsc);
      removeEventListener('hashchange', onRoute);
      removeEventListener('popstate', onRoute);
      removeEventListener(LOCATION_EVENT, onRoute);
      document.removeEventListener('transitionend', onAnimationEnd, true);
      document.removeEventListener('animationend', onAnimationEnd, true);
      observer?.disconnect();
      if (reflowRaf !== null) cancelAnimationFrame(reflowRaf);
      if (settleRaf !== null) cancelAnimationFrame(settleRaf);
      if (scrollRaf !== null) cancelAnimationFrame(scrollRaf);
      document.querySelectorAll('.em-box').forEach(n => n.remove());
      document.body.classList.remove('em-marking');
      ui.destroy();
    },
  };
}
