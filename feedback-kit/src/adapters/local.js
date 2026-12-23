/**
 * 示範用：存在這個瀏覽器的 localStorage。換台裝置就看不到，正式掛上產品**不要**用它。
 */
export function localAdapter({ projectId }) {
  const key = `fbk-demo:${projectId}`;
  const read = () => { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; } };
  const write = (rows) => {
    try { localStorage.setItem(key, JSON.stringify(rows)); return true; } catch { return false; }
  };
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
    clear() { try { localStorage.removeItem(key); } catch { /* 無 */ } },
  };
}
