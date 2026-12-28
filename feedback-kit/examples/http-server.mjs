// 自己的 API 的最小範例：node examples/http-server.mjs [port]
// 資料放在記憶體裡（重開就沒了），只用來看介面長什麼樣子、跑測試。正式用請換成你的資料庫。
//
//   FBK_TOKEN=secret FBK_PROJECTS=my-app node examples/http-server.mjs 8787
import http from 'node:http';
import { randomUUID } from 'node:crypto';

export function createServer({ token = 'dev-token', projects = ['demo'] } = {}) {
  const items = new Map();          // id -> item（不含截圖）
  const shots = new Map();          // id -> dataUrl
  const cors = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
  };
  const send = (res, code, body) => {
    res.writeHead(code, { ...cors, ...(body ? { 'Content-Type': 'application/json' } : {}) });
    res.end(body ? JSON.stringify(body) : undefined);
  };
  const readJson = (req, limit = 1_500_000) => new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(new Error('too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString() || '{}')); } catch (e) { reject(e); } });
  });
  const authed = (req) => req.headers.authorization === `Bearer ${token}`;

  return http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x');
    const parts = u.pathname.split('/').filter(Boolean);   // ['items', id?, 'screenshot'?]
    if (req.method === 'OPTIONS') return send(res, 204);
    if (parts[0] !== 'items') return send(res, 404, { error: 'not found' });
    try {
      if (req.method === 'POST' && parts.length === 1) {
        const { item, screenshot } = await readJson(req);
        if (!item || !projects.includes(item.projectId)) return send(res, 400, { error: 'unknown project' });
        if (typeof item.body !== 'string' || !item.body.length || item.body.length > 4000) return send(res, 400, { error: 'body' });
        if (screenshot && (typeof screenshot !== 'string' || screenshot.length > 1_000_000)) return send(res, 400, { error: 'screenshot' });
        const id = randomUUID();
        items.set(id, { ...item, id, status: 'new', note: '', hasShot: !!screenshot, createdAt: new Date().toISOString() });
        if (screenshot) shots.set(id, screenshot);
        return send(res, 201, { id });
      }
      if (!authed(req)) return send(res, 401, { error: 'unauthorized' });
      if (req.method === 'GET' && parts.length === 1) {
        const pid = u.searchParams.get('projectId');
        const list = [...items.values()].filter(i => i.projectId === pid).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
        return send(res, 200, list);
      }
      const it = items.get(parts[1]);
      if (!it) return send(res, 404, { error: 'not found' });
      if (req.method === 'GET' && parts[2] === 'screenshot') {
        return shots.has(it.id) ? send(res, 200, { img: shots.get(it.id) }) : send(res, 404, { error: 'no screenshot' });
      }
      if (req.method === 'PATCH' && parts.length === 2) {
        const patch = await readJson(req, 20_000);
        if ('status' in patch) {
          if (!['new', 'doing', 'done', 'wontfix'].includes(patch.status)) return send(res, 400, { error: 'status' });
          it.status = patch.status;
        }
        if ('note' in patch) it.note = String(patch.note).slice(0, 4000);
        return send(res, 204);
      }
      return send(res, 405, { error: 'method' });
    } catch (e) {
      return send(res, 400, { error: String(e.message || e) });
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.argv[2] || 8787);
  const projects = (process.env.FBK_PROJECTS || 'demo').split(',');
  createServer({ token: process.env.FBK_TOKEN || 'dev-token', projects }).listen(port, () => {
    console.log(`feedback API on http://localhost:${port}/items  (projects: ${projects.join(', ')})`);
  });
}
