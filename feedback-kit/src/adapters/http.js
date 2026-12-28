/**
 * 自己的 API 接法：資料庫用什麼都可以，只要照 ../../docs/api.md 實作這四個網址。
 *
 *   POST  {url}/items                    掛件送出一則 { item, screenshot }，回 { id }
 *   GET   {url}/items?projectId=…        檢視頁列表（不含截圖），回 Item[]
 *   GET   {url}/items/{id}/screenshot    回 { img } 或 404
 *   PATCH {url}/items/{id}               改 { status?, note? }
 *
 * 掛件那支是公開的（使用者沒有登入）；其餘三支要驗檢視頁帶來的 Bearer token，
 * 怎麼發 token、怎麼驗由你的後端決定。
 */
export function httpAdapter({ url, headers = {}, token = '', projectId, _fetch }) {
  if (!url) throw new Error('feedback-kit: http 需要 url');
  const base = url.replace(/\/+$/, '');
  const doFetch = (...a) => (_fetch || fetch)(...a);
  let bearer = token;
  const authed = () => ({ ...headers, ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) });
  async function call(path, init = {}) {
    const res = await doFetch(`${base}${path}`, init);
    if (res.status === 401 || res.status === 403) {
      throw Object.assign(new Error(`HTTP ${res.status}`), { code: 'permission-denied' });
    }
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.status === 204 ? null : res.json().catch(() => null);
  }
  let hosts = [];
  try { hosts = [new URL(base, typeof location !== 'undefined' ? location.href : undefined).host]; } catch { /* 相對網址 */ }

  return {
    type: 'http',
    projectId,
    hosts,

    async add(item, shot) {
      const data = await call('/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ item: { ...item, hasShot: !!shot, createdAt: new Date().toISOString() },
          screenshot: shot ? shot.dataUrl : '' }),
      });
      return (data && data.id) || '';
    },

    signInMode: 'token',
    async signIn(t) { bearer = t; },
    async signOut() { bearer = ''; },
    async onUser(cb) { cb(bearer ? { email: '' } : null); },
    async list() {
      const data = await call(`/items?projectId=${encodeURIComponent(projectId || '')}`, { headers: authed() });
      return Array.isArray(data) ? data : [];
    },
    async shot(id) {
      return call(`/items/${encodeURIComponent(id)}/screenshot`, { headers: authed() });
    },
    async update(id, patch) {
      const body = {};
      if ('status' in patch) body.status = patch.status;
      if ('note' in patch) body.note = patch.note;
      await call(`/items/${encodeURIComponent(id)}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json', ...authed() }, body: JSON.stringify(body),
      });
    },
  };
}
