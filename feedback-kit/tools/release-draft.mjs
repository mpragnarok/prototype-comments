#!/usr/bin/env node
/**
 * 把寫好的上版公告存成草稿。發布一律由產品管理員在檢視頁自己按。
 *
 *   node feedback-kit/tools/release-draft.mjs \
 *     --firebase-project <gcp 專案> --project <產品 projectId> --id <版本或 commit> --file <json | -> [--dry-run]
 *
 * 走 Firestore REST 用的是 IAM 權限，會繞過 Firestore 規則：規則擋的東西這裡要自己擋，
 * 而且整支程式只准寫 release-drafts。流程見 ../docs/releases.md。
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { RELEASE_KINDS, buildRelease, missingToPublish } from '../src/release-format.js';

const USAGE = '用法：release-draft.mjs --firebase-project <gcp 專案> --project <產品> --id <代號> --file <json 或 -> [--dry-run]';

/** 可以直接給人看的錯誤。其他例外的訊息可能夾著 token 或檔案內容，一律不印。 */
class Stop extends Error {}
const stop = (message) => { throw new Stop(message); };

// 代號會拼進 REST 路徑，只收白名單字元
const NAMES = {
  'firebase-project': /^[a-z0-9][a-z0-9.:-]{0,62}$/,
  project: /^[A-Za-z0-9_-]{1,100}$/,
  id: /^[A-Za-z0-9][A-Za-z0-9._+-]{0,127}$/,
};

function readArgs(argv) {
  const string = { type: 'string' };
  let values;
  try {
    ({ values } = parseArgs({ args: argv, options: {
      'firebase-project': string, project: string, id: string, file: string, 'dry-run': { type: 'boolean' } } }));
  } catch { stop(`參數看不懂。${USAGE}`); }
  for (const key of [...Object.keys(NAMES), 'file']) if (!values[key]) stop(`少了 --${key}。${USAGE}`);
  for (const [key, ok] of Object.entries(NAMES)) if (!ok.test(values[key])) stop(`--${key} 有不能用的字元（例如 /、空白）或太長。`);
  return values;
}

// ─── 內容檢查 ───

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const onlyKeys = (v, keys) => Object.keys(v).every(k => keys.includes(k));
const oneLine = (v) => typeof v === 'string' && !/[\r\n\u2028\u2029]/.test(v);

function checkShape(input) {
  if (!isObject(input) || !onlyKeys(input, ['title', 'version', 'items'])) stop('JSON 只能有 title、version、items 這三個欄位。');
  if (!oneLine(input.title)) stop('title 要是一行文字。');
  if (input.version !== undefined && !oneLine(input.version)) stop('version 要是一行文字，沒有就不要給。');
  if (!Array.isArray(input.items)) stop('items 要是陣列。');
  input.items.forEach((it, i) => {
    const at = `第 ${i + 1} 件`;
    if (!isObject(it) || !onlyKeys(it, ['kind', 'text'])) stop(`${at}只能有 kind、text 兩個欄位。`);
    if (!RELEASE_KINDS.some(k => k.id === it.kind)) stop(`${at}的 kind 只能是 new、better、fixed。`);
    if (!oneLine(it.text) || !it.text.trim()) stop(`${at}的 text 要是一行、不能空白。`);
  });
}

// 使用者看得到公告，這些不該出現。人名認不出來，靠發布前的人看。順序有意義：email 也長得像網址。
const SENSITIVE = [
  ['email', /[\w.+-]+@[\w-]+(\.[\w-]+)+/],
  ['網址', /[a-z][a-z0-9+.-]*:\/\/|www\.|localhost|(?<![\w-])[\w-]+(\.[\w-]+)*\.(com|net|org|io|app|tw|dev|tech|ai|co|me|info)(?![\w-])/i],
  ['手機號碼', /(?<!\d)(\+?886[-\s]?\(?0?\)?|0)9\d{2}[-\s]?\d{3}[-\s]?\d{3}(?!\d)/],
  ['身分證字號', /(?<![a-z0-9])[a-z][1289]\d{8}(?!\d)/i],
  ['卡號', /(?<![a-z0-9])[a-z]{2,10}-\d{2,6}(?![a-z0-9])/i],
  ['PR 編號', /#\d+/],
  ['commit 代號', /(?<![a-z0-9])(?=[a-f]*\d)(?=\d*[a-f])[0-9a-f]{7,40}(?![a-z0-9])/i],
];

function checkSensitive({ title, version, items }) {
  const places = [['標題', title], ['版本號', version], ...items.map((it, i) => [`第 ${i + 1} 件`, it.text])];
  for (const [where, text] of places) {
    const plain = text.normalize('NFKC');   // 全形的＠、＃、數字也要抓到
    const hit = SENSITIVE.find(([, pattern]) => pattern.test(plain));
    if (hit) stop(`${where}裡有${hit[0]}，這不該給使用者看到，改掉再存。`);
  }
}

/** 檔案內容 → 要存的公告。格式和長度上限跟檢視頁用同一份。 */
export function toDraft(raw) {
  let input;
  try { input = JSON.parse(raw.replace(/^\uFEFF/, '')); } catch { stop('內容不是合法的 JSON。'); }
  checkShape(input);
  const { data, error } = buildRelease(input);
  if (error) stop(error);
  // 只寫「修好：」這種的，整理完會變空的被丟掉；不能默默少一件
  if (data.items.length !== input.items.length) stop('有一件只寫了種類、沒有內容。');
  const missing = missingToPublish(data);
  if (missing) stop(missing);
  checkSensitive(data);
  return data;
}

// ─── Firestore REST ───

function gcloudToken() {
  return execFileSync('gcloud', ['auth', 'print-access-token'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
}

function readToken(env, getToken) {
  // 模擬器認 owner；真的 token 絕不送到環境變數指定的主機
  if (env.FIRESTORE_EMULATOR_HOST) return 'owner';
  let token = '';
  try { token = String(env.GOOGLE_ACCESS_TOKEN || getToken()).trim(); } catch { /* 下面統一說明 */ }
  if (!/^[\x21-\x7e]+$/.test(token)) stop('拿不到 Google 的存取權杖。先跑 gcloud auth login，或設 GOOGLE_ACCESS_TOKEN。');
  return token;
}

function firestore({ gcp, env, fetch, getToken }) {
  const emulator = env.FIRESTORE_EMULATOR_HOST;
  const base = emulator ? `http://${emulator}/v1` : 'https://firestore.googleapis.com/v1';
  const root = `projects/${gcp}/databases/(default)/documents`;
  const token = readToken(env, getToken);
  const call = async (url, body) => {
    try {
      const res = await fetch(`${base}/${url}`, {
        method: body ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(30000),
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: body && JSON.stringify(body),
      });
      const json = await res.json().catch(() => null);
      return { status: res.status, ok: res.ok && isObject(json), code: String(json?.error?.status || '').replace(/[^A-Z_]/g, '') };
    } catch { return stop('連不上 Firestore（網路問題或逾時）。沒辦法確認狀態，先停下。'); }
  };
  return { root, call };
}

function explain({ status, code }) {
  if (status === 401) return '登入過期或權杖無效，重新跑 gcloud auth login。';
  if (status === 403) return '這個 Google 帳號沒有權限讀寫這個專案的 Firestore。';
  return `Firestore 回了看不懂的結果（HTTP ${status} ${code}）。`;
}

/** 有 → true，確定沒有 → false；其他情況（權限、網路、怪回應）一律停下，不能當成沒有。 */
async function exists(db, path) {
  const res = await db.call(`${db.root}/${path}`);
  if (res.ok) return true;
  if (res.status === 404 && res.code === 'NOT_FOUND') return false;
  return stop(`查詢失敗：${explain(res)}`);
}

const DRAFT_EXISTS = '同一個代號的草稿已經存在，可能有人改過，不覆蓋。到檢視頁看那一份。';

async function checkTarget(db, product, id) {
  const home = `feedback/${product}`;
  const enc = encodeURIComponent(id);
  if (!await exists(db, home)) stop('找不到這個產品。確認 --project 和 --firebase-project，或先到檢視頁建立產品。');
  if (await exists(db, `${home}/releases/${enc}`)) stop('這個代號的公告已經發布過了，要改字請到檢視頁改。');
  if (await exists(db, `${home}/release-drafts/${enc}`)) stop(DRAFT_EXISTS);
}

const str = (stringValue) => ({ stringValue });
const itemValue = ({ kind, text }) => ({ mapValue: { fields: { kind: str(kind), text: str(text) } } });

/** 整支程式唯一的寫入。路徑固定在 release-drafts。 */
async function createDraft(db, product, id, { v, title, version, items }) {
  const name = `${db.root}/feedback/${product}/release-drafts/${id}`;
  const fields = { v: { integerValue: String(v) }, title: str(title), version: str(version),
    items: { arrayValue: { values: items.map(itemValue) } } };
  const res = await db.call(`${db.root}:commit`, { writes: [{
    update: { name, fields },
    updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
    currentDocument: { exists: false },
  }] });
  if (res.ok) return;
  if (res.code === 'ALREADY_EXISTS') stop(DRAFT_EXISTS);
  stop(`草稿沒有確認存成功：${explain(res)}到檢視頁看一下再決定要不要重跑。`);
}

// ─── 指令 ───

function readInput(file, readStdin) {
  try { return file === '-' ? readStdin() : readFileSync(file, 'utf8'); }
  catch { return stop('讀不到 --file 指的內容。'); }
}

async function run(argv, { env, fetch, getToken, readStdin, log }) {
  const args = readArgs(argv);
  const data = toDraft(readInput(args.file, readStdin));
  if (env.FIRESTORE_EMULATOR_HOST) log('注意：設了 FIRESTORE_EMULATOR_HOST，這次對的是模擬器。');
  const db = firestore({ gcp: args['firebase-project'], env, fetch, getToken });
  await checkTarget(db, args.project, args.id);
  if (args['dry-run']) {
    log(JSON.stringify(data, null, 2));
    return log('試跑通過，什麼都沒寫。拿掉 --dry-run 就會存成草稿。');
  }
  await createDraft(db, args.project, args.id, data);
  log('草稿存好了，使用者還看不到。請產品管理員到檢視頁「公告」看過再按發布。');
}

/** 回傳結束代碼。deps 讓測試換掉網路、gcloud 和輸出。 */
export async function main(argv, deps = {}) {
  const { env = process.env, fetch = globalThis.fetch, getToken = gcloudToken,
    readStdin = () => readFileSync(0, 'utf8'), log = console.log, logError = console.error } = deps;
  try {
    await run(argv, { env, fetch, getToken, readStdin, log });
    return 0;
  } catch (error) {
    logError(error instanceof Stop ? error.message : '出了沒預期到的錯誤，什麼都沒確認存下。');
    return 1;
  }
}

const direct = process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
if (direct) process.exitCode = await main(process.argv.slice(2));
