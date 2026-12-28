// node --test：三種接法裡不需要瀏覽器的部分。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from '../examples/http-server.mjs';
import { httpAdapter } from '../src/adapters/http.js';
import { supabaseAdapter, toRow, fromRow } from '../src/adapters/supabase.js';
import { createAdapter } from '../src/adapters/index.js';

const item = (over = {}) => ({ v: 1, projectId: 'demo', kind: 'bug', body: '按了沒反應', reporter: '', page: '/p/:id',
  url: '/p/:id', target: null, env: { device: 'mobile' }, trail: [], network: [], errors: [], app: { kit: '0.2.0' },
  status: 'new', sentAt: 1, openedAt: 0, ...over });

test('自己的 API：照 docs/api.md 的範例伺服器走完送出、列表、截圖、改狀態', async () => {
  const server = createServer({ token: 't0k', projects: ['demo'] });
  await new Promise(r => server.listen(0, r));
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    const widget = httpAdapter({ url, projectId: 'demo' });
    const id = await widget.add(item(), { dataUrl: 'data:image/jpeg;base64,AAAA', w: 1, h: 1 });
    assert.ok(id);
    await assert.rejects(widget.add(item({ projectId: 'other' })), /HTTP 400/, '不認得的產品要被擋');

    const dash = httpAdapter({ url, projectId: 'demo' });
    await assert.rejects(dash.list(), (e) => e.code === 'permission-denied', '沒 token 不能讀');
    await dash.signIn('t0k');
    const rows = await dash.list();
    assert.equal(rows.length, 1);
    assert.equal(rows[0].hasShot, true);
    assert.equal('screenshot' in rows[0], false, '列表不含截圖');
    assert.deepEqual(await dash.shot(id), { img: 'data:image/jpeg;base64,AAAA' });
    await dash.update(id, { status: 'doing', note: '看過了', body: '想偷改內容' });
    const after = (await dash.list())[0];
    assert.equal(after.status, 'doing');
    assert.equal(after.note, '看過了');
    assert.equal(after.body, '按了沒反應', '內容改不動');
    assert.equal(await dash.shot('nope'), null);
  } finally { server.close(); }
});

test('Supabase：掛件用 anon key 打 REST，只要 minimal 回應', async () => {
  const calls = [];
  const a = supabaseAdapter({ url: 'https://abc.supabase.co/', anonKey: 'anon', projectId: 'demo',
    _fetch: async (u, init) => { calls.push([u, init]); return { ok: true, status: 201 }; } });
  assert.deepEqual(a.hosts, ['abc.supabase.co']);
  await a.add(item(), { dataUrl: 'data:image/jpeg;base64,AAAA' });
  const [u, init] = calls[0];
  assert.equal(u, 'https://abc.supabase.co/rest/v1/feedback_items');
  assert.equal(init.headers.Prefer, 'return=minimal');
  assert.equal(init.headers.apikey, 'anon');
  const row = JSON.parse(init.body);
  assert.equal(row.project_id, 'demo');
  assert.equal(row.has_shot, true);
  assert.equal(row.status, 'new');
  assert.equal('note' in row, false, 'anon 不能帶備註');
});

test('Supabase 欄位轉換：列表讀回來的是跟 Firebase 一樣的形狀', () => {
  const back = fromRow({ ...toRow(item(), null), id: 'x', created_at: '2026-12-24T00:00:00Z', note: 'n' });
  assert.equal(back.projectId, 'demo');
  assert.equal(back.hasShot, false);
  assert.equal(back.createdAt, '2026-12-24T00:00:00Z');
  assert.equal('shot' in back, false);
});

test('createAdapter：舊名字 firestore 照樣可用，自己寫的接法原樣傳回', () => {
  const custom = { add: async () => 'x' };
  assert.equal(createAdapter(custom, 'p'), custom);
  assert.throws(() => createAdapter({ type: 'mongo' }, 'p'), /firebase \/ supabase \/ http \/ local/);
  assert.equal(createAdapter({ type: 'firestore', config: { apiKey: 'k', projectId: 'p' } }, 'demo').type, 'firebase');
});

test('repo 根目錄的 firestore.rules 跟 backends/ 那份同步', () => {
  const here = (p) => fileURLToPath(new URL(p, import.meta.url));
  const block = readFileSync(here('../backends/firestore.feedback.rules'), 'utf8');
  const root = readFileSync(here('../../firestore.rules'), 'utf8');
  const body = block.split('\n').filter(l => l.trim() && !l.trim().startsWith('//'));
  for (const line of body) assert.ok(root.includes(line), `根目錄的規則少了這行：${line.trim()}`);
  const full = readFileSync(here('../backends/firestore.rules'), 'utf8');
  for (const line of body) assert.ok(full.includes(line), `backends/firestore.rules 少了這行：${line.trim()}`);
});

test('擁有者的 email 不會被別人讀到（2026-12-24 掃描找到的漏洞）', () => {
  const here = (p) => fileURLToPath(new URL(p, import.meta.url));
  for (const file of ['../backends/firestore.feedback.rules', '../backends/firestore.rules', '../../firestore.rules']) {
    const rules = readFileSync(here(file), 'utf8');
    const block = rules.slice(rules.indexOf('match /feedback-meta/owner'), rules.indexOf('match /feedback/{projectId} {'));
    assert.ok(block.includes("hasOnly(['uid'])"), `${file}：擁有者文件只能存 uid`);
    assert.ok(!/allow read: if request\.auth != null;/.test(block), `${file}：匿名登入也算 request.auth != null，不能只看這個`);
    assert.ok(block.includes('resource.data.uid == request.auth.uid'), `${file}：只有擁有者本人讀得到`);
  }
  const sql = readFileSync(here('../backends/supabase.sql'), 'utf8');
  const policy = sql.split('\n').find(l => l.startsWith('create policy "read owner"'));
  assert.ok(policy && !/using \(true\)/.test(policy), 'Supabase：feedback_owner 不能讓所有登入者都讀');
  assert.ok(/function feedback_owner_status\(\)/.test(sql) && /revoke execute on function feedback_owner_status\(\) from public, anon/.test(sql));
  const adapter = readFileSync(here('../src/adapters/firebase.js'), 'utf8');
  assert.ok(adapter.includes('setDoc(ownerRef, { uid: u.uid })'), 'Firebase 接法寫入擁有者時只寫 uid');
});

test('Firebase 用網頁自己的 app：沿用網頁的登入身分，絕不在網頁的 app 上匿名登入', async () => {
  const calls = [];
  const hostApp = { name: '[DEFAULT]' };
  const auth = { currentUser: null };
  const sdk = {
    getFirestore: (app) => { calls.push(['getFirestore', app]); return { db: true }; },
    getAuth: (app) => { calls.push(['getAuth', app]); return auth; },
    signInAnonymously: async () => { calls.push(['signInAnonymously']); return { user: { uid: 'anon' } }; },
    collection: (...p) => p.slice(1).join('/'),
    doc: (...p) => p.slice(1).join('/'),
    addDoc: async (path, data) => { calls.push(['addDoc', path, data]); return { id: 'i1' }; },
    setDoc: async (path, data) => { calls.push(['setDoc', path, data]); },
    serverTimestamp: () => 'ts',
    initializeApp: () => { calls.push(['initializeApp']); return {}; },
    getApps: () => [],
  };
  const { firebaseAdapter } = await import('../src/adapters/firebase.js');
  assert.throws(() => firebaseAdapter({ projectId: 'p', app: hostApp }), /sdk/);
  const store = firebaseAdapter({ projectId: 'p', app: hostApp, sdk });

  await assert.rejects(store.add({ body: 'x' }, null), (e) => e.code === 'not-signed-in');
  assert.ok(!calls.some(c => c[0] === 'signInAnonymously'), '網頁沒登入時不送出，也不匿名登入');
  assert.ok(!calls.some(c => c[0] === 'initializeApp'), '不另外建一個 Firebase app');
  assert.equal(calls.find(c => c[0] === 'getAuth')[1], hostApp);

  auth.currentUser = { uid: 'u-google' };
  assert.equal(await store.add({ body: 'x' }, { dataUrl: 'data:', w: 1, h: 1 }), 'i1');
  const added = calls.find(c => c[0] === 'addDoc');
  assert.equal(added[1], 'feedback/p/items');
  assert.equal(added[2].authorUid, 'u-google');
  assert.equal(calls.find(c => c[0] === 'setDoc')[2].authorUid, 'u-google');
});
