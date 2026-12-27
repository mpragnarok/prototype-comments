/**
 * 示範用：存在這個瀏覽器的 localStorage。換台裝置就看不到，正式掛上產品**不要**用它。
 */
export function localAdapter({ projectId }) {
  const key = `fbk-demo:${projectId}`;
  const read = () => { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; } };
  const write = (rows) => {
    try { localStorage.setItem(key, JSON.stringify(rows)); return true; } catch { return false; }
  };
  const relKey = `fbk-demo-releases:${projectId}`;
  const readRel = () => {
    const empty = { drafts: [], published: [], seen: 0 };
    try { return { ...empty, ...JSON.parse(localStorage.getItem(relKey) || '{}') }; } catch { return empty; }
  };
  const writeRel = (v) => localStorage.setItem(relKey, JSON.stringify(v));
  return {
    type: 'local',
    projectId,
    key,
    async add(item, shot) {
      const rows = read();
      const id = `demo-${Date.now().toString(36)}`;
      rows.unshift({ id, ...item, hasShot: !!shot, createdAt: Date.now(), shot: shot || null });
      // localStorage 約 5 MB：放不下就丟掉最舊那幾則的截圖，回饋文字留著
      while (!write(rows)) {
        const victim = [...rows].reverse().find(r => r.shot);
        if (!victim) throw new Error('瀏覽器的儲存空間滿了');
        victim.shot = null;
      }
      return id;
    },
    signInMode: 'none',
    async onUser(cb) { cb({ email: '' }); },
    async list() { return read().map(({ shot, ...rest }) => rest); },
    async shot(id) {
      const r = read().find(x => x.id === id);
      return r && r.shot ? { img: r.shot.dataUrl, w: r.shot.w, h: r.shot.h } : null;
    },
    async update(id, patch) {
      const rows = read();
      const row = rows.find(r => r.id === id);
      if (row) { Object.assign(row, patch); write(rows); }
    },
    clear() { try { localStorage.removeItem(key); localStorage.removeItem(relKey); } catch { /* 無 */ } },

    // ─── 上版公告（示範用，行為跟 firebase.js 一樣）───
    async publishedReleases(count = 20) { return readRel().published.slice(0, count); },
    async lastSeen() { return readRel().seen; },
    async markSeen(at) { writeRel({ ...readRel(), seen: at }); },
    async listReleases() { const { drafts, published } = readRel(); return { drafts, published }; },
    async saveDraft(id, data) {
      const s = readRel();
      const rid = id || `rel-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      writeRel({ ...s, drafts: [{ id: rid, ...data, publishedAt: 0, updatedAt: Date.now() }, ...s.drafts.filter(r => r.id !== rid)] });
      return rid;
    },
    async deleteDraft(id) { const s = readRel(); writeRel({ ...s, drafts: s.drafts.filter(r => r.id !== id) }); },
    async publishRelease(id, data) {
      const s = readRel();
      writeRel({ ...s, drafts: s.drafts.filter(r => r.id !== id),
        published: [{ id, ...data, publishedAt: Date.now(), updatedAt: Date.now() }, ...s.published] });
    },
    async updateRelease(id, data) {
      const s = readRel();
      writeRel({ ...s, published: s.published.map(r => (r.id === id ? { ...r, ...data, updatedAt: Date.now() } : r)) });
    },
    async unpublishRelease(id, data) {
      const s = readRel();
      writeRel({ ...s, published: s.published.filter(r => r.id !== id),
        drafts: [{ id, ...data, publishedAt: 0, updatedAt: Date.now() }, ...s.drafts] });
    },
  };
}
