/**
 * selector —— DOM 元素 → 穩定的 CSS selector。
 * （取自 mpragnarok/prototype-comments 的 src/draw/selectors.js，MIT；只留 cssSelectorFor 需要的部分。）
 *
 * 順序：id → data-fb-id / data-testid 等 → nth-of-type 位置路徑。
 * 每條捷徑都要 querySelector 回到同一個元素才採用——MUI 圖示會自帶重複的
 * data-testid，不驗唯一性的話標記會靜靜錨到別人身上。
 *
 * 值裡夾著病歷號、姓名、電話的 id／data-*（#patient-25-018）也不用：selector 會跟著回饋存上雲端。
 * 那種元素退回 nth-of-type 位置路徑，改版後比較容易對不回去，但不會外洩。
 */
import { isSafeToken } from './capture.js';

export const ANCHOR_DATA_ATTRS = ['data-fb-id', 'data-testid', 'data-test', 'data-cy', 'data-id'];

export function cssEscape(s) {
  if (typeof CSS !== 'undefined' && CSS.escape) return CSS.escape(s);
  return String(s).replace(/[^a-zA-Z0-9_-]/g, '\\$&');
}

function nthOfType(el) {
  const parent = el.parentElement || el.parentNode;
  if (!parent || !parent.children) return null;
  const same = [...parent.children].filter(c => c.tagName === el.tagName);
  if (same.length <= 1) return null;
  return same.indexOf(el) + 1;
}

function resolvesTo(sel, el) {
  const doc = el.ownerDocument;
  if (!doc || !doc.querySelectorAll) return true;
  try {
    const found = doc.querySelectorAll(sel);
    return found.length === 1 && found[0] === el;
  } catch { return false; }
}

export function cssSelectorFor(el, { maskedValues = [] } = {}) {
  if (!el || !el.tagName) return null;
  const ok = (v) => isSafeToken(v, maskedValues);
  if (el.id && ok(el.id)) {
    const byId = '#' + cssEscape(el.id);
    if (resolvesTo(byId, el)) return byId;
  }
  for (const attr of ANCHOR_DATA_ATTRS) {
    const v = el.getAttribute && el.getAttribute(attr);
    if (!v || !ok(v)) continue;
    const byAttr = `[${attr}="${cssEscape(v)}"]`;
    if (resolvesTo(byAttr, el)) return byAttr;
  }
  const parts = [];
  let cur = el;
  while (cur && cur.tagName) {
    const tag = cur.tagName.toLowerCase();
    if (tag === 'html' || tag === 'body') break;
    if (cur.id && ok(cur.id)) {
      const byId = '#' + cssEscape(cur.id);
      if (resolvesTo(byId, cur)) { parts.unshift(byId); break; }
    }
    const hit = cur.getAttribute
      && ANCHOR_DATA_ATTRS.map(a => [a, cur.getAttribute(a)])
        .find(([a, x]) => x && ok(x) && resolvesTo(`[${a}="${cssEscape(x)}"]`, cur));
    if (hit) { parts.unshift(`[${hit[0]}="${cssEscape(hit[1])}"]`); break; }
    const n = nthOfType(cur);
    parts.unshift(n ? `${tag}:nth-of-type(${n})` : tag);
    cur = cur.parentElement || cur.parentNode;
  }
  return parts.length ? parts.join(' > ') : null;
}
