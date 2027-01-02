// 讓 AI 寫公告的指令：預設只寫草稿、--publish 才發布、不覆蓋別人的字、不該給使用者看的擋下、token 不外露。不連外。
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { main, toDraft, readArgs } from '../tools/release-draft.mjs';
import { firebaseAdapter } from '../src/adapters/firebase.js';
import { EXAMPLES } from '../src/release-format.js';

const TOOL = fileURLToPath(new URL('../tools/release-draft.mjs', import.meta.url));
const TOKEN = 'ya29.SECRET-token-value';
const DOCS = 'projects/my-gcp/databases/(default)/documents';
const HOME = `${DOCS}/feedback/my-app`;
const GOOD = { title: '報表可以列印了', items: [{ kind: 'new', text: '報表頁多了列印按鈕' }, { kind: 'fixed', text: '手機上選日期不會跑出畫面' }] };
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
    // 真的 Firestore 每個寫入回一筆 writeResults
    if (init.method === 'POST') return reply(200, { writeResults: JSON.parse(init.body).writes.map(() => ({})) });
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

test('寫入回了看不出有存到的內容，不能說存好了', async () => {
  const bodies = [[], [{ error: { status: 'INTERNAL' } }], {}, { writeResults: [] }, [{ writeResults: [{}] }], null];
  for (const body of bodies) {
    const store = fakeStore({ override: (_path, init) => (init.method === 'POST' ? reply(200, body) : null) });
    const { output } = await stopped({ store }, /沒有確認存成功/);
    assert.doesNotMatch(output, /草稿存好了/);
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

const MORE = {
  網址: ['lin.ee/x', 'bit.ly/x', 'youtu.be/x', 'vitallink.ca/help', 'example.museum/a', 'app.jubo.health', 'a.b.museum',
    'jubo.health', '10.0.0.12:8080', '10.0.0.12/admin'],
  卡號: ['PSG-5', 'P2-1234', 'PSG 1234', 'PSG1234', 'psg_1234', 'PSG—1234', 'ABC_12', 'abc-123', 'PSG\u200b-1234'],
  'PR 編號': ['PR 123', 'PR123', 'MR !2659', 'pull/123', '# 123', 'merge_requests/12'],
  手機號碼: ['0912.345.678', '(0912)345678', '0912—345—678', '09-1234-5678', '00886912345678', '+886-(0)912-345-678',
    '0912\u200b345\u200b678'],
  身分證字號: ['A-123-456-789', 'A 123456789', 'A1234\u200b56789'],
  'commit 代號': ['v1.2.0-3-g3f508db', 'v1.2.0-3-gdeadbee', 'a1'.repeat(32)],
};

MORE.手機號碼.push('02-12345678/0912345678', '12/0912345678', '1.0912345678', '客服1.0912-345-678', '2026-12-24-0912345678',
  '2026.09.12 0912345678');
MORE.身分證字號.push('A-123456789', 'A123-456-789', 'a123456789', 'A 223456781', 'A123 456 789', 'A 123-456-789', 'A.123456789', 'A123.456.789');

for (const [kind, texts] of Object.entries(MORE)) {
  test(`換個寫法的${kind}一樣擋`, () => {
    for (const text of texts) {
      const input = { title: '修好了', items: [{ kind: 'fixed', text: `看 ${text} 這裡` }] };
      assert.throws(() => toDraft(JSON.stringify(input)), new RegExp(`第 1 件裡有${kind}`), text);
    }
  });
}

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
  const texts = ['2026.12.24 起可以匯出', '最多可以選 1000000 筆', '支援 iPhone 15', '速度快了 1.5 倍', '清單裡的 facebook 圖示換了',
    '版本 1.2.3 上線', '版本 1.2.3.4 上線', '2026.09.12-2026.10.12 開放登記', '可以記錄 COVID-19 疫苗', '匯出改用 UTF-8 和 UTF-16', '通過 ISO-27001 稽核',
    '背景改成 #000000', '主色換成 #2B2D7C', '可以選 GPT-4 模型', '新增 Q4-2026 報表', '多了 A1C-7 欄位', '診斷碼改用 ICD-10',
    '改用 SHA-256 簽章', '升到 v1.2.beta', '下載 report.2026.xlsx', '版本 v2026.12.24.1', '版本 v1.20261224', 'B 100000000 筆都查得到',
    '09.12-2026.10.12 開放登記', '2026/9/12-2026/10/12 開放登記'];
  for (const text of texts) {
    const input = { title: '版本 2.0', version: '2026.12.24', items: [{ kind: 'better', text }] };
    assert.doesNotThrow(() => toDraft(JSON.stringify(input)), text);
  }
});

test('例外的字旁邊有真卡號，照樣擋', () => {
  const mixed = ['UTF-8 匯出 PSG-1234', 'COVID-19-PSG-1234', '#000000 和 #123', 'ISO-27001 PR 12', 'XUTF-8', 'GPT-4 做的 PSG-1234',
    'Q4-2026 的 ABC-12', 'A1C-7 修好 PSG 12', 'ICD-10 與 P2-1234', 'SHA-256 見 3f508db', 'Q4-2026-PSG-1', '2026.12.24 修好 PSG-5'];
  for (const text of mixed) {
    assert.throws(() => toDraft(JSON.stringify({ title: '修好了', items: [{ kind: 'fixed', text }] })), /第 1 件裡有/, text);
  }
});

test('檢視頁的範例原文，存之前就擋', async () => {
  for (const example of EXAMPLES) {
    const { store } = await stopped({ input: { ...GOOD, title: example.title } }, /標題還是.*範例/);
    assert.equal(store.calls.length, 0);
    for (const item of example.items) {
      await stopped({ input: { ...GOOD, items: [GOOD.items[0], item] } }, /第 2 件還是.*範例/);
    }
  }
});

test('文件裡每一條指令照貼都能跑：續行正確、參數收得進去', () => {
  const doc = readFileSync(new URL('../docs/releases.md', import.meta.url), 'utf8');
  const lines = doc.split('\n').map(line => line.trim());
  const commands = lines.flatMap((line, at) => {
    if (!line.startsWith('node ')) return [];
    let command = line;
    for (let next = at + 1; command.endsWith('\\'); next++) command = command.slice(0, -1) + lines[next];
    return [command];
  });
  assert.equal(commands.length, doc.match(/release-draft\.mjs/g).length, '每個提到指令檔的地方都要抽得到');
  for (const command of commands) {
    const [, script, ...args] = command.replace(/<[^>]+>/g, 'x').split(/\s+/);
    assert.match(script, /release-draft\.mjs$/, command);
    assert.doesNotMatch(command, /\\/, `多出來的反斜線：${command}`);
    assert.doesNotThrow(() => readArgs(args), command);
  }
  assert.ok(lines.every((line, at) => !line.startsWith('--') || lines[at - 1].endsWith('\\')), '參數行前面少了續行符號');
});

test('文件裡的範例 JSON 真的存得進去', () => {
  const doc = readFileSync(new URL('../docs/releases.md', import.meta.url), 'utf8');
  const [, json] = doc.split('## 讓 AI 寫草稿')[1].match(/```json\n([\s\S]*?)```/);
  assert.equal(toDraft(json).items.length, 2);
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
    swap('--firebase-project', 'a/b'), ARGS.slice(2), [...ARGS, '--force'], [...ARGS, 'extra']];
  for (const args of bad) {
    const { store } = await stopped({ args }, /不能用的字元|少了|參數看不懂/);
    assert.equal(store.calls.length, 0);
  }
  await stopped({ args: swap('--file', '/no/such/file.json') }, /讀不到/);
});

const LAST = ['--firebase-project', 'my-gcp', '--project', 'my-app', '--last'];
const onQuery = (answer, docs) => fakeStore({ docs, override: (path) => (path.endsWith(':runQuery') ? answer() : null) });
const RELEASE = { name: `${HOME}/releases/v1.1.0`, fields: { title: { stringValue: '上一版\n第二行' }, version: { stringValue: '1.1.0' },
  publishedAt: { timestampValue: '2026-12-01T02:03:04Z' } } };

test('--last 印出最近發布的那則，只讀不寫', async () => {
  const store = onQuery(() => reply(200, [{ document: RELEASE, readTime: 'x' }]));
  const { code, output } = await cli({ args: LAST, store });
  assert.equal(code, 0, output);
  assert.deepEqual(JSON.parse(output), { id: 'v1.1.0', version: '1.1.0', title: '上一版\n第二行', publishedAt: '2026-12-01T02:03:04Z' });
  const [, query] = store.calls;
  assert.equal(query.url, `https://firestore.googleapis.com/v1/${HOME}:runQuery`);
  assert.deepEqual(JSON.parse(query.body).structuredQuery, { from: [{ collectionId: 'releases' }],
    orderBy: [{ field: { fieldPath: 'publishedAt' }, direction: 'DESCENDING' }], limit: 1 });
  assert.ok(store.calls.every(c => !c.path.endsWith(':commit')));
});

test('--last：沒發布過就明講', async () => {
  const { code, output } = await cli({ args: LAST, store: onQuery(() => reply(200, [{ readTime: 'x' }])) });
  assert.equal(code, 0, output);
  assert.match(output, /還沒有發布過/);
});

test('--last：查不到不能講成沒有', async () => {
  const broken = [
    [() => reply(403, [{ error: { status: 'PERMISSION_DENIED' } }]), /沒有權限/],
    [() => reply(400, [{ error: { status: 'FAILED_PRECONDITION' } }]), /FAILED_PRECONDITION/],
    [() => reply(200, []), /查詢失敗/],
    [() => reply(200, {}), /查詢失敗/],
    [() => reply(200, [{ error: { status: 'INTERNAL' } }]), /查詢失敗/],
    [() => reply(200, [{ readTime: 'x' }, { error: { status: 'INTERNAL' } }]), /查詢失敗/],
    [() => reply(200, [{ document: RELEASE }, { error: { status: 'INTERNAL' } }]), /查詢失敗/],
    [() => reply(200, [{ readTime: 'x' }, null]), /查詢失敗/],
    [() => new Response('<html></html>', { status: 200 }), /查詢失敗/],
    [() => reply(200, [{ document: { name: RELEASE.name, fields: {} } }]), /資料不完整/],
  ];
  for (const [answer, message] of broken) {
    const r = await stopped({ args: LAST, store: onQuery(answer) }, message);
    assert.doesNotMatch(r.output, /還沒有發布過/);
  }
  await stopped({ args: LAST, store: onQuery(() => reply(200, [{ readTime: 'x' }]), []) }, /找不到這個產品/);
  await stopped({ args: [...LAST, '--id', 'v1'] }, /--last 只能配/);
  await stopped({ args: [...LAST, '--dry-run'] }, /--last 只能配/);
});

test('伺服器回的代碼只印認得的', async () => {
  const store = fakeStore({ override: () => reply(500, { error: { status: 'SOMETHING_PRIVATE' } }) });
  const { output } = await stopped({ store }, /代碼 未知/);
  assert.doesNotMatch(output, /SOMETHING/);
});

test('每個請求都不跟轉址、都有 30 秒逾時', async (t) => {
  const timeout = t.mock.method(AbortSignal, 'timeout');
  const { code, store, output } = await cli();
  assert.equal(code, 0, output);
  assert.equal(timeout.mock.callCount(), store.calls.length);
  assert.ok(timeout.mock.calls.every(c => c.arguments[0] === 30000));
  assert.ok(store.calls.every(c => c.redirect === 'error' && c.signal instanceof AbortSignal));
});

test('沒預期到的錯誤，不印原本的訊息', async () => {
  const errors = [];
  const code = await main([...ARGS, '--dry-run'], { env: {}, fetch: fakeStore().fetch, getToken: () => TOKEN,
    readStdin: () => JSON.stringify(GOOD), log: () => { throw new Error('PRIVATE detail'); }, logError: (line) => errors.push(line) });
  assert.equal(code, 1);
  assert.deepEqual(errors, ['出了沒預期到的錯誤，什麼都沒確認存下。']);
});

const PUBLISH = [...ARGS, '--publish'];
const RELEASE_PATH = 'feedback/my-app/releases/v1.2.0';
const DRAFT_PATH = 'feedback/my-app/release-drafts/v1.2.0';

/** 照檢視頁按「發布」的順序跑一次真的接法（先存草稿、再發布），回傳資料庫最後的樣子。 */
async function viewerPublish(data) {
  const docs = new Map();
  const path = (...parts) => parts.join('/');
  const set = (ref, value) => docs.set(ref.path, value);
  const sdk = {
    getFirestore: () => ({}), getAuth: () => ({}), serverTimestamp: () => 'now',
    doc: (_db, ...p) => ({ path: path(...p), id: p.at(-1) }),
    setDoc: async (ref, value) => set(ref, value),
    writeBatch: () => {
      const todo = [];
      return { set: (ref, value) => todo.push(() => set(ref, value)), delete: (ref) => todo.push(() => docs.delete(ref.path)),
        commit: async () => todo.forEach(run => run()) };
    },
  };
  const adapter = firebaseAdapter({ projectId: 'my-app', app: {}, sdk });
  await adapter.saveDraft('v1.2.0', data);
  await adapter.publishRelease('v1.2.0', data);
  return docs;
}

/** 指令送出的那一批寫入套到空的資料庫上。 */
function applied(writes) {
  const docs = new Map();
  const short = (name) => name.replace(`${DOCS}/`, '');
  for (const w of writes) {
    if (w.delete) docs.delete(short(w.delete));
    else docs.set(short(w.update.name), { ...decodeFields(w.update.fields),
      ...Object.fromEntries(w.updateTransforms.map(t => [t.fieldPath, 'now'])) });
  }
  return docs;
}

test('--publish：一批寫完，結果跟檢視頁按「發布」一樣', async () => {
  const input = { ...GOOD, version: '1.2.0' };
  const { code, store, output } = await cli({ input, args: PUBLISH });
  assert.equal(code, 0, output);
  assert.match(output, /發布了/);
  const [commit, ...rest] = store.writes();
  assert.equal(rest.length, 0);
  const { writes } = JSON.parse(commit.body);
  assert.deepEqual(applied(writes), await viewerPublish({ v: 1, ...input }));
  assert.deepEqual([...applied(writes).keys()], [RELEASE_PATH]);
  assert.deepEqual(writes[0].updateTransforms.map(t => t.setToServerValue), ['REQUEST_TIME', 'REQUEST_TIME']);
  // 兩個寫入都要求「本來沒有」：不覆蓋已發布的，也不刪掉剛剛才出現的草稿
  assert.deepEqual(writes.map(w => w.currentDocument), [{ exists: false }, { exists: false }]);
  assert.equal(writes[1].delete, `${DOCS}/${DRAFT_PATH}`);
});

test('--publish：同代號已經發布或有草稿，拒絕、不寫任何東西', async () => {
  const cases = [[`${DOCS}/${RELEASE_PATH}`, /已經發布過/], [`${DOCS}/${DRAFT_PATH}`, /可能有人改過/]];
  for (const [doc, message] of cases) {
    const { store } = await stopped({ args: PUBLISH, store: fakeStore({ docs: [HOME, doc] }) }, message);
    assert.equal(store.writes().length, 0);
  }
});

test('--publish：寫入那一刻才被別人建了，或看不出有寫到，都不能說發布了', async () => {
  const onPost = (status, body) => fakeStore({ override: (_path, init) => (init.method === 'POST' ? reply(status, body) : null) });
  const cases = [
    [409, { error: { status: 'ALREADY_EXISTS' } }, /剛剛已經有了/],
    [403, { error: { status: 'PERMISSION_DENIED' } }, /沒有確認發布成功.*沒有權限/],
    [200, {}, /沒有確認發布成功/],
    [200, { writeResults: [{}] }, /沒有確認發布成功/],
  ];
  for (const [status, body, message] of cases) {
    const { output } = await stopped({ args: PUBLISH, store: onPost(status, body) }, message);
    assert.doesNotMatch(output, /發布了，/);
  }
});

test('--publish 配 --dry-run 只檢查；敏感內容照擋；--last 不能配', async () => {
  const dry = await cli({ args: [...PUBLISH, '--dry-run'] });
  assert.equal(dry.code, 0, dry.output);
  assert.match(dry.output, /什麼都沒寫.*直接發布/);
  assert.equal(dry.store.writes().length, 0);
  const input = { title: '修好了', items: [{ kind: 'fixed', text: '修好 PSG-1234' }] };
  const { store } = await stopped({ args: PUBLISH, input }, /第 1 件裡有卡號/);
  assert.equal(store.calls.length, 0);
  await stopped({ args: ['--firebase-project', 'my-gcp', '--project', 'my-app', '--last', '--publish'] }, /--last 只能配/);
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
      res.writeHead(found ? 200 : 404).end(JSON.stringify(found ? { writeResults: [{}] } : { error: { status: 'NOT_FOUND' } }));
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

// ─── --replace：只換自己上次存的那份草稿 ───

const SAVED_AT = '2027-01-02T02:34:56.123456Z';
const NEW_TEXT = { title: '報表可以列印了', items: [{ kind: 'new', text: '醫師可以列印報表' }] };
const replacing = (t, old = GOOD) => {
  const dir = mkdtempSync(join(tmpdir(), 'release-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const file = join(dir, 'old.json');
  writeFileSync(file, typeof old === 'string' ? old : JSON.stringify(old));
  return [...ARGS, '--replace', file];
};
/** 線上草稿的樣子。用指令真的送出的欄位，不另外手寫一份。 */
async function savedDraft(data = GOOD) {
  const { store } = await cli({ input: data });
  const { fields } = JSON.parse(store.writes()[0].body).writes[0].update;
  return { name: `${DOCS}/${DRAFT_PATH}`, updateTime: SAVED_AT, fields: { ...fields, updatedAt: { timestampValue: SAVED_AT } } };
}
const withDraft = (draft, onPost) => fakeStore({ override: (path, init) => {
  if (init.method === 'POST') return onPost?.() ?? null;
  return path === `${DOCS}/${DRAFT_PATH}` ? reply(200, draft) : null;
} });

test('--replace：草稿跟上次存的一樣就換掉，而且只在這段時間沒人動過才寫得進去', async (t) => {
  const { code, store, output } = await cli({ input: NEW_TEXT, args: replacing(t), store: withDraft(await savedDraft()) });
  assert.equal(code, 0, output);
  const { writes } = JSON.parse(store.writes()[0].body);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].update.name, `${DOCS}/${DRAFT_PATH}`);
  assert.deepEqual(writes[0].currentDocument, { updateTime: SAVED_AT });
  assert.deepEqual(decodeFields(writes[0].update.fields), { v: 1, version: '', ...NEW_TEXT });
  assert.match(output, /草稿換好了.*使用者還看不到/);
});

test('--replace --publish：發布新的字、拿掉舊草稿，一批寫完', async (t) => {
  const args = [...replacing(t), '--publish'];
  const { code, store, output } = await cli({ input: NEW_TEXT, args, store: withDraft(await savedDraft()) });
  assert.equal(code, 0, output);
  assert.match(output, /發布了/);
  assert.equal(store.writes().length, 1);
  const { writes } = JSON.parse(store.writes()[0].body);
  assert.deepEqual(applied(writes), await viewerPublish({ v: 1, version: '', ...NEW_TEXT }));
  assert.deepEqual(writes.map(w => w.currentDocument), [{ exists: false }, { updateTime: SAVED_AT }]);
});

test('--replace：草稿被人改過任何一處，停下不寫、不回印草稿內容', async (t) => {
  const edits = [
    { ...GOOD, title: '報表能列印了' }, { ...GOOD, version: '1.2.0' }, { ...GOOD, items: [GOOD.items[0]] },
    { ...GOOD, items: [...GOOD.items].reverse() }, { ...GOOD, items: [{ ...GOOD.items[0], kind: 'better' }, GOOD.items[1]] },
    { ...GOOD, items: [GOOD.items[0], { kind: 'fixed', text: '人改過的字' }] },
  ];
  for (const edited of edits) {
    for (const extra of [[], ['--publish'], ['--dry-run']]) {
      const draft = await savedDraft(edited);
      const { store, output } = await stopped({ input: NEW_TEXT, args: [...replacing(t), ...extra], store: withDraft(draft) }, /有人改過/);
      assert.equal(store.writes().length, 0);
      assert.doesNotMatch(output, /人改過的字/);
    }
  }
});

test('--replace：草稿讀起來怪怪的，當成有人改過或查詢失敗，都不寫', async (t) => {
  const draft = await savedDraft();
  const odd = [
    [{ ...draft, fields: { ...draft.fields, note: { stringValue: 'x' } } }, /有人改過/],
    [{ ...draft, fields: { ...draft.fields, items: { arrayValue: {} } } }, /有人改過/],
    [{ name: draft.name, updateTime: SAVED_AT }, /有人改過/],
    [{ ...draft, updateTime: undefined }, /資料不完整/],
  ];
  for (const [doc, message] of odd) {
    const { store } = await stopped({ input: NEW_TEXT, args: replacing(t), store: withDraft(doc) }, message);
    assert.equal(store.writes().length, 0);
  }
});

test('--replace：查完到寫入之間有人改了、刪了或先發布了，不能說做好了', async (t) => {
  const draft = await savedDraft();
  for (const [status, code] of [[400, 'FAILED_PRECONDITION'], [404, 'NOT_FOUND'], [409, 'ALREADY_EXISTS']]) {
    for (const extra of [[], ['--publish']]) {
      const store = withDraft(draft, () => reply(status, { error: { status: code } }));
      const { output } = await stopped({ input: NEW_TEXT, args: [...replacing(t), ...extra], store }, /剛剛.*有人動過/);
      assert.doesNotMatch(output, /換好了|發布了，/);
    }
  }
});

test('--replace：沒有草稿、已經發布過，都停下；已發布的永遠不能用指令改', async (t) => {
  const cases = [[[HOME], /沒有草稿可以換/], [[HOME, `${DOCS}/${RELEASE_PATH}`], /已經發布過/]];
  for (const [docs, message] of cases) {
    const { store } = await stopped({ input: NEW_TEXT, args: [...replacing(t), '--publish'], store: fakeStore({ docs }) }, message);
    assert.equal(store.writes().length, 0);
  }
});

test('--replace：試跑不寫；新的字照樣檢查；舊檔讀不到或格式不對就停', async (t) => {
  const draft = await savedDraft();
  const dry = await cli({ input: NEW_TEXT, args: [...replacing(t), '--dry-run'], store: withDraft(draft) });
  assert.equal(dry.code, 0, dry.output);
  assert.equal(dry.store.writes().length, 0);
  assert.match(dry.output, /什麼都沒寫.*換掉原本的草稿/);
  const secret = { title: '修好了', items: [{ kind: 'fixed', text: '修好 PSG-1234' }] };
  const bad = [
    [{ input: secret, args: replacing(t) }, /第 1 件裡有卡號/],
    [{ args: [...ARGS, '--replace', '/no/such/old.json'] }, /讀不到 --replace/],
    [{ args: [...ARGS, '--replace', '-'] }, /--replace 要給檔案/],
    [{ args: replacing(t, '{not json') }, /--replace 的檔案.*JSON/],
    [{ args: ['--firebase-project', 'my-gcp', '--project', 'my-app', '--last', '--replace', 'x'] }, /--last 只能配/],
  ];
  for (const [options, message] of bad) {
    const { store } = await stopped(options, message);
    assert.equal(store.calls.length, 0);
  }
});
