// 讓 AI 寫草稿的指令：只寫草稿、不覆蓋、不該給使用者看的擋下、token 不外露。不連外。
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { main, toDraft } from '../tools/release-draft.mjs';
import { firebaseAdapter } from '../src/adapters/firebase.js';

const TOOL = fileURLToPath(new URL('../tools/release-draft.mjs', import.meta.url));
const TOKEN = 'ya29.SECRET-token-value';
const DOCS = 'projects/my-gcp/databases/(default)/documents';
const HOME = `${DOCS}/feedback/my-app`;
const GOOD = { title: '清單更好找了', items: [{ kind: 'new', text: '可以用日期找' }, { kind: 'fixed', text: '沒填電話也能存檔' }] };
const ARGS = ['--firebase-project', 'my-gcp', '--project', 'my-app', '--id', 'v1.2.0', '--file', '-'];

const reply = (status, body) => new Response(JSON.stringify(body), { status });
const missing = () => reply(404, { error: { status: 'NOT_FOUND' } });

/** 假的 Firestore：docs 是存在的路徑；override 可以讓某個請求出事。 */
function fakeStore({ docs = [HOME], override } = {}) {
  const calls = [];
  const fetch = async (url, init) => {
    const path = url.replace(/^.*?\/v1\//, '');
    calls.push({ url, path, ...init });
    const special = override?.(path, init);
    if (special) return special;
    if (init.method === 'POST') return reply(200, { writeResults: [{}] });
    return docs.includes(path) ? reply(200, { name: path }) : missing();
  };
  return { fetch, calls, writes: () => calls.filter(c => c.method !== 'GET') };
}

async function cli({ input = GOOD, args = ARGS, store = fakeStore(), env = {}, getToken = () => `${TOKEN}\n` } = {}) {
  const out = [];
  const log = (line) => out.push(line);
  const code = await main(args, { env, fetch: store.fetch, getToken, log, logError: log,
    readStdin: () => (typeof input === 'string' ? input : JSON.stringify(input)) });
  const output = out.join('\n');
  assert.ok(!output.includes(TOKEN), 'token 不能出現在輸出裡');
  return { code, output, store };
}

async function stopped(options, message) {
  const r = await cli(options);
  assert.equal(r.code, 1, r.output);
  assert.match(r.output, message);
  return r;
}

function decode(value) {
  if ('stringValue' in value) return value.stringValue;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('arrayValue' in value) return value.arrayValue.values.map(decode);
  return decodeFields(value.mapValue.fields);
}
const decodeFields = (fields) => Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, decode(v)]));

/** 用檢視頁真的接法寫一次、讀一次，跟指令寫的比。 */
function viewer(stored) {
  const written = [];
  const sdk = {
    getFirestore: () => ({}), getAuth: () => ({}), collection: (_db, ...p) => p.join('/'), doc: (_db, ...p) => ({ id: p.at(-1) }),
    query: (col) => col, orderBy: () => null, limit: () => null, serverTimestamp: () => 'now',
    setDoc: async (_ref, data) => { written.push(data); },
    getDocs: async (col) => ({ docs: col.endsWith('release-drafts') ? [{ id: 'v1.2.0', data: () => stored }] : [] }),
  };
  return { adapter: firebaseAdapter({ projectId: 'my-app', app: {}, sdk }), written };
}

test('存成草稿：只寫一次、只寫 release-drafts、不覆蓋、時間用伺服器的', async () => {
  const { code, store, output } = await cli();
  assert.equal(code, 0, output);
  const [commit, ...rest] = store.writes();
  assert.equal(rest.length, 0);
  assert.equal(commit.url, `https://firestore.googleapis.com/v1/${DOCS}:commit`);
  assert.equal(commit.headers.authorization, `Bearer ${TOKEN}`);
  const { writes } = JSON.parse(commit.body);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].update.name, `${HOME}/release-drafts/v1.2.0`);
  assert.deepEqual(writes[0].currentDocument, { exists: false });
  assert.deepEqual(writes[0].updateTransforms, [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }]);
  assert.deepEqual(decodeFields(writes[0].update.fields), { v: 1, version: '', ...GOOD });
  assert.match(output, /使用者還看不到/);
});

test('指令寫進去的草稿，檢視頁讀得出來、欄位跟檢視頁自己存的一樣', async () => {
  const { store } = await cli({ input: { ...GOOD, version: '1.2.0' } });
  const [{ update, updateTransforms }] = JSON.parse(store.writes()[0].body).writes;
  const stored = { ...decodeFields(update.fields), [updateTransforms[0].fieldPath]: { toMillis: () => 1234 } };
  const { adapter, written } = viewer(stored);
  const [draft] = (await adapter.listReleases()).drafts;
  assert.deepEqual(draft, { id: 'v1.2.0', v: 1, title: GOOD.title, version: '1.2.0', items: GOOD.items, publishedAt: 0, updatedAt: 1234 });
  await adapter.saveDraft('v1.2.0', draft);
  assert.deepEqual(Object.keys(stored).sort(), Object.keys(written[0]).sort());
});

test('dry-run 照樣檢查，但不發任何寫入', async () => {
  const { code, store, output } = await cli({ args: [...ARGS, '--dry-run'] });
  assert.equal(code, 0, output);
  assert.equal(store.writes().length, 0);
  assert.match(output, /什麼都沒寫/);
  await stopped({ args: [...ARGS, '--dry-run'], store: fakeStore({ docs: [] }) }, /找不到這個產品/);
});

test('產品不存在、草稿已存在、已經發布過，都停下不寫', async () => {
  const cases = [
    [[], /找不到這個產品/],
    [[HOME, `${HOME}/release-drafts/v1.2.0`], /可能有人改過/],
    [[HOME, `${HOME}/releases/v1.2.0`], /已經發布過/],
  ];
  for (const [docs, message] of cases) {
    const { store } = await stopped({ store: fakeStore({ docs }) }, message);
    assert.equal(store.writes().length, 0);
  }
});

test('查詢失敗不能當成「不存在」', async () => {
  const broken = [
    [() => reply(403, { error: { status: 'PERMISSION_DENIED' } }), /沒有權限/],
    [() => reply(401, { error: { status: 'UNAUTHENTICATED' } }), /登入過期/],
    [() => reply(500, { error: { status: 'INTERNAL' } }), /HTTP 500/],
    [() => new Response('<html>Not Found</html>', { status: 404 }), /HTTP 404/],
    [() => new Response('<html>login</html>', { status: 200 }), /HTTP 200/],
    [() => { throw new Error(`Bearer ${TOKEN} is an invalid header value`); }, /連不上/],
  ];
  for (const [answer, message] of broken) {
    // 產品查得到，查「有沒有發布過」那一步才壞：壞掉的查詢不能放行
    const store = fakeStore({ override: (path) => (path.includes('/releases/') ? answer() : null) });
    await stopped({ store }, message);
    assert.equal(store.writes().length, 0);
  }
});

test('寫入那一刻才被別人建了，或寫入失敗，都回非 0', async () => {
  const onPost = (status, code) => fakeStore({ override: (_path, init) => (init.method === 'POST' ? reply(status, { error: { status: code } }) : null) });
  await stopped({ store: onPost(409, 'ALREADY_EXISTS') }, /可能有人改過/);
  await stopped({ store: onPost(403, 'PERMISSION_DENIED') }, /沒有確認存成功.*沒有權限/);
});

test('token：環境變數優先；沒有才問 gcloud；拿不到就停，不送任何請求', async () => {
  const fromEnv = await cli({ env: { GOOGLE_ACCESS_TOKEN: TOKEN }, getToken: () => assert.fail('不該叫 gcloud') });
  assert.equal(fromEnv.code, 0, fromEnv.output);
  for (const getToken of [() => '', () => { throw new Error(TOKEN); }, () => `${TOKEN}\n第二行`]) {
    const { store } = await stopped({ getToken }, /拿不到/);
    assert.equal(store.calls.length, 0);
  }
});

test('對模擬器時不送真的 token', async () => {
  const env = { FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080', GOOGLE_ACCESS_TOKEN: TOKEN };
  const { code, store, output } = await cli({ env });
  assert.equal(code, 0, output);
  assert.ok(store.calls.every(c => c.url.startsWith('http://127.0.0.1:8080/v1/') && c.headers.authorization === 'Bearer owner'));
});

const SECRETS = [
  ['email', '有問題寄 someone@example.com'],
  ['email', '有問題寄 someone＠example.com'],
  ['手機號碼', '打 0912345678 找我們'],
  ['手機號碼', '打 0912-345-678 找我們'],
  ['手機號碼', '打 +886 912 345 678 找我們'],
  ['身分證字號', '修好 A123456789 查不到'],
  ['卡號', '修好 PSG-1234 的問題'],
  ['PR 編號', '修好 #123 的問題'],
  ['網址', '說明在 https://example.com/a'],
  ['網址', '說明在 help.example.com'],
  ['commit 代號', '修好 3f508db 帶來的問題'],
  ['commit 代號', '修好 660e62bd1f0a9c3e 帶來的問題'],
];

test('不該給使用者看的內容擋下：說第幾件、哪一類，不回印內容', async () => {
  for (const [kind, text] of SECRETS) {
    const input = { ...GOOD, items: [GOOD.items[0], { kind: 'fixed', text }] };
    const { output, store } = await stopped({ input }, new RegExp(`第 2 件裡有${kind}`));
    assert.equal(store.calls.length, 0, '連查詢都不用發');
    for (const piece of text.split(' ').filter(p => /[0-9a-z]{3}/i.test(p))) assert.ok(!output.includes(piece), piece);
  }
});

test('標題和版本號也檢查', async () => {
  await stopped({ input: { ...GOOD, title: '修好 PSG-1234' } }, /標題裡有卡號/);
  await stopped({ input: { ...GOOD, version: '3f508db' } }, /版本號裡有commit 代號/);
});

test('一般的句子不會被誤擋', () => {
  const texts = ['2026.12.24 起可以匯出', '最多可以選 1000000 筆', '支援 iPhone 15', '速度快了 1.5 倍', '清單裡的 facebook 圖示換了'];
  assert.equal(toDraft(JSON.stringify({ title: '版本 2.0', version: '2026.12.24', items: texts.map(text => ({ kind: 'better', text })) })).items.length, 5);
});

test('格式不對就停，跟資料庫規則和檢視頁的限制一樣', async () => {
  const item = GOOD.items[0];
  const bad = [
    ['{not json', /JSON/],
    [[GOOD], /三個欄位/],
    [{ ...GOOD, publishedAt: 1 }, /三個欄位/],
    [{ ...GOOD, v: 1 }, /三個欄位/],
    [{ items: [item] }, /title/],
    [{ ...GOOD, title: '  ' }, /標題/],
    [{ ...GOOD, title: '字'.repeat(81) }, /標題太長/],
    [{ ...GOOD, version: 3 }, /version/],
    [{ ...GOOD, version: '1'.repeat(41) }, /版本太長/],
    [{ ...GOOD, items: [] }, /至少/],
    [{ ...GOOD, items: Array(21).fill(item) }, /最多 20/],
    [{ ...GOOD, items: [{ ...item, note: 'x' }] }, /第 1 件只能有/],
    [{ ...GOOD, items: [{ kind: 'removed', text: 'x' }] }, /kind/],
    [{ ...GOOD, items: [{ kind: 'new', text: ' ' }] }, /不能空白/],
    [{ ...GOOD, items: [{ kind: 'new', text: '甲\n乙' }] }, /一行/],
    [{ ...GOOD, items: [{ kind: 'new', text: '修好：' }] }, /沒有內容/],
    [{ ...GOOD, items: [{ kind: 'new', text: '字'.repeat(201) }] }, /第 1 件事太長/],
  ];
  for (const [input, message] of bad) {
    const { store } = await stopped({ input }, message);
    assert.equal(store.calls.length, 0);
  }
});

test('剛好在上限的內容可以存', async () => {
  const input = { title: '字'.repeat(80), version: '版'.repeat(40), items: Array(20).fill({ kind: 'new', text: '字'.repeat(200) }) };
  const { code, output } = await cli({ input });
  assert.equal(code, 0, output);
});

test('代號不能含斜線或跳出路徑，參數打錯也停', async () => {
  const swap = (flag, value) => ARGS.map((a, i) => (ARGS[i - 1] === flag ? value : a));
  const bad = [swap('--id', 'a/b'), swap('--id', '..'), swap('--id', 'a b'), swap('--project', 'x/releases/y'),
    swap('--firebase-project', 'a/b'), ARGS.slice(2), [...ARGS, '--publish'], [...ARGS, 'extra']];
  for (const args of bad) {
    const { store } = await stopped({ args }, /不能用的字元|少了|參數看不懂/);
    assert.equal(store.calls.length, 0);
  }
  await stopped({ args: swap('--file', '/no/such/file.json') }, /讀不到/);
});

/** 真的用指令跑一次，對本機的假伺服器。 */
function spawnTool(args, host, input) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [TOOL, ...args], { env: { ...process.env, FIRESTORE_EMULATOR_HOST: host } });
    let output = '';
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (d) => { output += d; });
    child.on('close', (code) => resolve({ code, output }));
    child.stdin.end(input);
  });
}

test('直接執行指令：從 stdin 讀、存成功回 0，再跑一次因為草稿在了回非 0', async (t) => {
  const docs = new Set([`/v1/${HOME}`]);
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', () => {
      if (req.method === 'POST') docs.add(`/v1/${JSON.parse(body).writes[0].update.name}`);
      const found = req.method === 'POST' || docs.has(req.url);
      res.writeHead(found ? 200 : 404).end(JSON.stringify(found ? {} : { error: { status: 'NOT_FOUND' } }));
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const host = `127.0.0.1:${server.address().port}`;
  const first = await spawnTool(ARGS, host, JSON.stringify(GOOD));
  assert.equal(first.code, 0, first.output);
  assert.ok(docs.has(`/v1/${HOME}/release-drafts/v1.2.0`));
  const second = await spawnTool(ARGS, host, JSON.stringify(GOOD));
  assert.equal(second.code, 1);
  assert.match(second.output, /可能有人改過/);
});
