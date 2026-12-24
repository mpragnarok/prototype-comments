/**
 * 一則上版公告的格式。使用者看的面板、檢視頁、資料庫接法都用這一份，不各寫各的。
 *
 *   { v: 1, title, version, items: [{ kind: 'new' | 'better' | 'fixed', text }] }
 *
 * 檢視頁一件事一格。從別的地方貼好幾行進來，會照行拆開；
 * 開頭寫著「新增：」「改進：」「修好：」的，會自己選好種類。
 */
export const RELEASE_KINDS = [
  { id: 'new', label: '新增' },
  { id: 'better', label: '改進' },
  { id: 'fixed', label: '修好' },
];
export const LIMITS = { title: 80, version: 40, items: 20, text: 200 };

const LABEL = Object.fromEntries(RELEASE_KINDS.map(k => [k.id, k.label]));
export const kindLabel = (id) => LABEL[id] || LABEL.better;

/** 好幾行文字 → items。開頭的「- 」「1. 」會拿掉；沒寫種類的用 fallback。 */
export function parseItems(text, fallback = 'better') {
  return String(text || '').split('\n').map((line) => {
    const s = line.trim().replace(/^(?:[-*•・]\s*|\d{1,2}[.、)]\s+)/, '');
    const m = s.match(/^(新增|改進|修好)\s*[:：]\s*(.*)$/);
    const kind = m ? RELEASE_KINDS.find(k => k.label === m[1]).id : fallback;
    return { kind, text: (m ? m[2] : s).trim() };
  }).filter(it => it.text);
}

/** 表單內容 → 能存的公告。太長不偷偷截斷，回 error 讓寫的人自己改。 */
export function buildRelease({ title, version, items }) {
  const data = { v: 1, title: String(title || '').trim(), version: String(version || '').trim(),
    items: (items || []).flatMap(it => parseItems(it.text, it.kind)) };
  if (data.title.length > LIMITS.title) return { error: `標題太長，最多 ${LIMITS.title} 個字。` };
  if (data.version.length > LIMITS.version) return { error: `版本太長，最多 ${LIMITS.version} 個字。` };
  if (data.items.length > LIMITS.items) return { error: `一則公告最多 ${LIMITS.items} 件事，現在有 ${data.items.length} 件。` };
  const long = data.items.findIndex(it => it.text.length > LIMITS.text);
  if (long >= 0) return { error: `第 ${long + 1} 件事太長，最多 ${LIMITS.text} 個字。` };
  return { data };
}

/** 發布前多檢查兩樣：草稿可以空著，給使用者看的不行。 */
export function missingToPublish(data) {
  if (!data.title) return '先寫一句標題。';
  if (!data.items.length) return '至少寫一件更新。';
  return '';
}

export function fmtDate(ms) {
  const d = new Date(ms);
  return Number.isNaN(+d) || !ms ? '' : `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
}
