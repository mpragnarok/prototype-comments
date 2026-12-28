/**
 * screenshot —— 使用者點下去那一刻的畫面，病人資料先遮掉才拍。
 *
 * 用 modern-screenshot（DOM → SVG foreignObject → canvas），在瀏覽器裡就地完成，
 * 不會有任何畫面離開這台裝置——直到使用者按下送出，而那時遮蔽已經做完了。
 *
 * 遮蔽是在**複製出來的那份 DOM** 上做的（onCloneNode），真的頁面一個像素都不動，
 * 所以使用者不會看到畫面閃一下變灰。
 *
 * 已知限制（寫在這裡，免得以為是 bug）：
 *   - position:fixed 的東西會畫在頁面最上方而不是捲動後的位置，所以捲下去之後
 *     截圖裡可能少了固定的頁首。內容區是對的。
 *   - 跨網域、沒開 CORS 的圖片畫不出來，會留白。
 *   - 頁面內部自己捲動的區塊（overflow:auto 的表格）照它目前的捲動位置畫。
 */
import { OWN_ATTR } from './capture.js';

const LIB = 'https://cdn.jsdelivr.net/npm/modern-screenshot@4.7.0/+esm';
const MAX_BYTES = 700_000;          // dataURL 進 Firestore 單文件 1 MiB 之內
const QUALITY_STEPS = [0.72, 0.55, 0.4];
const MAX_WIDTH = 1280;             // 存檔的寬度上限（px），手機截圖本來就比這窄

let libPromise = null;
/**
 * lib 可以是網址（預設從 jsdelivr 載），也可以是網頁自己打包好的 modern-screenshot 模組
 * （有 domToCanvas 的物件）。網頁的 CSP 不想多開一個 CDN 時用後者。
 */
function loadLib(lib) {
  if (lib && typeof lib === 'object' && typeof lib.domToCanvas === 'function') return Promise.resolve(lib);
  libPromise = libPromise || import(/* @vite-ignore */ lib);
  return libPromise;
}

/** 在複製出來的 DOM 上遮蔽：底色換成灰塊，字與子元素隱形，輸入框清空。 */
export function maskClone(root, maskSel) {
  const targets = [];
  if (root.matches && root.matches(maskSel)) targets.push(root);
  if (root.querySelectorAll) targets.push(...root.querySelectorAll(maskSel));
  for (const el of targets) {
    if (!el.style) continue;
    el.style.setProperty('background', '#d9d9de', 'important');
    el.style.setProperty('color', 'transparent', 'important');
    el.style.setProperty('-webkit-text-fill-color', 'transparent', 'important');
    el.style.setProperty('text-shadow', 'none', 'important');
    el.style.setProperty('border-radius', '4px', 'important');
    if ('value' in el || el.hasAttribute('value')) el.setAttribute('value', '');
    if (el.tagName === 'TEXTAREA') el.textContent = '';
    if (el.hasAttribute('placeholder')) el.setAttribute('placeholder', '');
    for (const child of el.querySelectorAll('*')) {
      child.style && child.style.setProperty('visibility', 'hidden', 'important');
    }
  }
  return targets.length;
}

function bytesOfDataUrl(url) {
  const i = url.indexOf(',');
  return Math.floor((url.length - i - 1) * 3 / 4);
}

function encode(canvas) {
  let source = canvas;
  for (let shrink = 0; shrink < 4; shrink++) {
    for (const q of QUALITY_STEPS) {
      const url = source.toDataURL('image/jpeg', q);
      if (bytesOfDataUrl(url) <= MAX_BYTES) return { dataUrl: url, w: source.width, h: source.height };
    }
    const next = document.createElement('canvas');
    next.width = Math.round(source.width * 0.75);
    next.height = Math.round(source.height * 0.75);
    next.getContext('2d').drawImage(source, 0, 0, next.width, next.height);
    source = next;
  }
  return null;   // 縮到這樣還超過，寧可不附也不要寫入時才失敗
}

const SLICE_MS = 12;                // 連續做這麼久就讓瀏覽器回應一次
const SANDBOX = 'iframe[id^="__SANDBOX__"]';   // modern-screenshot 自己放的隱藏框架

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

/** 等畫面真的畫出來一次。分頁在背景時 requestAnimationFrame 不會跑，所以另設上限。 */
function afterPaint() {
  return Promise.race([new Promise((r) => window.requestAnimationFrame(() => setTimeout(r, 0))), tick(200)]);
}

const abortError = () => Object.assign(new Error('capture aborted'), { name: 'AbortError' });

/**
 * 把「複製整頁 DOM」切成小段，中間讓瀏覽器畫畫面、收打字。
 *
 * 套件會等 onCloneEachNode，所以在那裡停下來就好。但套件比對預設樣式用的隱藏框架，
 * 第一次停下來時才開始載入，載入途中 body 是空的，套件會直接丟錯；所以要等它載入完才繼續。
 */
function createSlicer(signal) {
  const existing = new Set(document.querySelectorAll(SANDBOX));
  let sandbox = null;
  let last = performance.now();
  return {
    async step() {
      if (signal?.aborted) throw abortError();
      // 第一個節點複製完、還沒停下來之前就認出自己的框架，才不會認到下一次擷取的
      sandbox = sandbox || [...document.querySelectorAll(SANDBOX)].find((f) => !existing.has(f)) || null;
      if (performance.now() - last < SLICE_MS) return;
      await tick();
      for (let i = 0; i < 200 && sandbox?.isConnected; i++) {
        const doc = sandbox.contentDocument;
        if (doc?.body && doc.readyState === 'complete') break;
        await tick(5);
      }
      if (signal?.aborted) throw abortError();
      last = performance.now();
    },
    /** 套件只在成功時收掉框架，中途停止或失敗要自己收。 */
    cleanup() { sandbox?.remove(); },
  };
}

/**
 * 拍目前看得到的那一塊（viewport），回傳 { dataUrl, w, h } 或 null。
 * 失敗一律回 null 並印一行 console：截圖是加分項，不能讓它擋住回饋送出。
 * 先等畫面更新一次才開始，填寫面板不必等截圖；signal 中止時停下來並回 null。
 */
export async function captureViewport({ maskSel, lib = LIB, signal } = {}) {
  // 大小和捲動位置在一開始就記下：擷取途中手機鍵盤跳出來，頁面可能會被捲動
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const { scrollX, scrollY } = window;
  let slicer = null;
  try {
    await afterPaint();
    if (signal?.aborted) return null;
    const { domToCanvas } = await loadLib(lib);
    if (signal?.aborted) return null;
    slicer = createSlicer(signal);
    const scale = Math.min(window.devicePixelRatio || 1, 2, MAX_WIDTH / vw);
    const full = await domToCanvas(document.documentElement, {
      scale,
      backgroundColor: getComputedStyle(document.body).backgroundColor || '#ffffff',
      timeout: 4000,
      filter: (node) => !(node.nodeType === 1 && node.hasAttribute && node.hasAttribute(OWN_ATTR)),
      onCloneEachNode: () => slicer.step(),
      onCloneNode: (clone) => { maskClone(clone, maskSel); },
    });
    if (signal?.aborted) return null;
    const out = document.createElement('canvas');
    out.width = Math.round(vw * scale);
    out.height = Math.round(vh * scale);
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(full, Math.round(scrollX * scale), Math.round(scrollY * scale),
      out.width, out.height, 0, 0, out.width, out.height);
    return encode(out);
  } catch (error) {
    if (!signal?.aborted) console.warn('[feedback-kit] 截圖失敗，回饋照常送出（不附截圖）', error);
    return null;
  } finally {
    slicer?.cleanup();
  }
}
