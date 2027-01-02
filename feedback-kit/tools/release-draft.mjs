#!/usr/bin/env node
/**
 * 把寫好的上版公告存成草稿；加 --publish 就直接發布，效果跟檢視頁按「發布」一樣。
 * 要不要用 --publish 由產品自己的發版流程決定，沒寫的產品一律只存草稿。
 *
 *   node feedback-kit/tools/release-draft.mjs \
 *     --firebase-project <gcp 專案> --project <產品 projectId> --id <版本或 commit> --file <json | -> [--replace <上次存的 json>] [--publish] [--dry-run]
 *   node feedback-kit/tools/release-draft.mjs --firebase-project <gcp 專案> --project <產品 projectId> --last
 *
 * 走 Firestore REST 用的是 IAM 權限，會繞過 Firestore 規則：規則擋的東西這裡要自己擋，
 * 寫入只有兩種：新增一則 release-drafts，或（--publish）新增一則 releases。已經有的都不覆蓋。
 * 唯一的例外是 --replace：草稿跟上次存的檔案一字不差，代表沒有人改過，才可以換掉。流程見 ../docs/releases.md。
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { RELEASE_KINDS, isExample, buildRelease, missingToPublish } from '../src/release-format.js';

const USAGE = '用法：release-draft.mjs --firebase-project <gcp 專案> --project <產品> --id <代號> --file <json 或 -> [--replace <上次存的 json>] [--publish] [--dry-run]；或只給前兩個參數加 --last';

/** 可以直接給人看的錯誤。其他例外的訊息可能夾著 token 或檔案內容，一律不印。 */
class Stop extends Error {}
const stop = (message) => { throw new Stop(message); };

// 代號會拼進 REST 路徑，只收白名單字元
const NAMES = {
  'firebase-project': /^[a-z0-9][a-z0-9.:-]{0,62}$/,
  project: /^[A-Za-z0-9_-]{1,100}$/,
  id: /^[A-Za-z0-9][A-Za-z0-9._+-]{0,127}$/,
};

export function readArgs(argv) {
  const string = { type: 'string' };
  let values;
  try {
    ({ values } = parseArgs({ args: argv, options: {
      'firebase-project': string, project: string, id: string, file: string, replace: string,
      publish: { type: 'boolean' }, 'dry-run': { type: 'boolean' }, last: { type: 'boolean' } } }));
  } catch { stop(`參數看不懂。${USAGE}`); }
  const saveOnly = ['id', 'file', 'replace', 'publish', 'dry-run'];
  if (values.last && saveOnly.some(k => values[k] !== undefined)) stop(`--last 只能配 --firebase-project 和 --project。${USAGE}`);
  const needed = values.last ? ['firebase-project', 'project'] : [...Object.keys(NAMES), 'file'];
  for (const key of needed) if (!values[key]) stop(`少了 --${key}。${USAGE}`);
  for (const [key, ok] of Object.entries(NAMES)) if (needed.includes(key) && !ok.test(values[key])) stop(`--${key} 有不能用的字元（例如 /、空白）或太長。`);
  if (values.replace === '-' || values.replace === '') stop('--replace 要給檔案，不能從 stdin 讀。');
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

/** 身分證的檢查碼。 */
function validId(letter, digits) {
  const code = 'ABCDEFGHJKLMNPQRSTUVXYWZIO'.indexOf(letter.toUpperCase()) + 10;
  const sum = [...digits.slice(0, 8)].reduce((total, d, i) => total + d * (8 - i), Math.floor(code / 10) + (code % 10) * 9);
  return (sum + Number(digits[8])) % 10 === 0;
}

/** 分隔號放在別的位置時，跟「B 100000000 筆」、版本號長得一樣，靠檢查碼分。 */
function separatedId(text) {
  return [...text.matchAll(/(?<![a-z0-9])([a-z])[\s.-]*([1289](?:[\s.-]?\d){8})(?!\d)/gi)]
    .some(([, letter, digits]) => validId(letter, digits.replace(/\D/g, '')));
}

// 使用者看得到公告，這些不該出現。盡量擋、不保證：人名認不出來，靠發布前的人看。順序有意義：email 也長得像網址。
const SENSITIVE = [
  ['email', [/[\w.+-]+@[\w-]+(\.[\w-]+)+/]],
  ['網址', [
    /[a-z][a-z0-9+.-]*:\/\/|www\.|localhost/i,
    /(?<![\w.-])([a-z0-9-]+\.)+[a-z]{2,}\//i,          // 任何「網域/路徑」
    /(?<![\w.-])([a-z0-9-]+\.)+[a-z0-9-]*[a-z][a-z0-9-]*\.[a-z]{2,}(?![\w-])/i,  // 三段以上；中間那段全是數字的是版本或檔名
    /(?<![\w-])[\w-]+\.(com|net|org|io|app|tw|dev|tech|ai|co|me|info|health|ca|ee|ly|be|gl|gg|cc|page|site|xyz)(?![\w-])/i,
    /(?<![\d.])(\d{1,3}\.){3}\d{1,3}(:\d|\/)/,          // IP 加埠號或路徑；沒有的話分不出是版本號
  ]],
  ['手機號碼', [/(?<!\d)((\+|00)?886[\s.()-]*0?|\(?0)[\s.()-]*9([\s.()-]*\d){8}(?!\d)/]],
  ['身分證字號', [
    /(?<![a-z0-9])[a-z](-?[1289]\d{8}|-?[1289]\d{2}-\d{3}-\d{3})(?!\d)/i,   // 連著寫或固定位置的橫線，不看檢查碼
    { test: separatedId },
  ]],
  ['卡號', [
    /(?<![a-z0-9])psg[\s_-]*\d+/i,                       // 空白或沒分隔只認 PSG，不然 iPhone 15 也會中
    /(?<![A-Za-z0-9])[A-Z][A-Z0-9]{1,9}[_-]\d+(?![A-Za-z0-9])/,
    /(?<![a-z0-9])[a-z]{2,10}[_-]\d{2,6}(?![a-z0-9])/i,
  ]],
  ['PR 編號', [/#\s*\d+/, /(?<![a-z0-9])(pr|mr)\s*[#!]?\s*\d+/i, /(pull|merge_requests)\/\d+/i]],
  // 全是數字的短 sha 不擋：分不出來是不是一般數字
  ['commit 代號', [
    /(?<![a-z0-9])(?=[a-f]*\d)(?=\d*[a-f])[0-9a-f]{7,64}(?![a-z0-9])/i,
    /-g[0-9a-f]{7,40}(?![a-z0-9])/i,                     // git describe
  ]],
];

/** 長得像卡號、PR 號但不是的。只拿掉這幾樣再比對，旁邊的真卡號照樣抓。 */
const ALLOWED = /(?<![a-z0-9_-])(covid-19|utf-8|utf-16|iso-27001|gpt-4|sha-256|icd-10|a1c-7|q[1-4]-20\d\d)(?![a-z0-9_-])|#[0-9a-f]{6}(?![a-z0-9])/gi;

/** 完整的日期先拿掉，2026.09.12-2026.10.12 才不會被看成手機號碼。 */
const DATE = /(?<!\d)20\d\d([./-])(0?[1-9]|1[0-2])\1(0?[1-9]|[12]\d|3[01])(?!\d)/g;

/** 全形轉半形、拿掉零寬字元、各種長橫線當一般橫線，免得換個寫法就溜過去。 */
const plain = (text) => text.normalize('NFKC').replace(/\p{Cf}/gu, '').replace(/[\p{Pd}\u2212]/gu, '-').replace(ALLOWED, ' ').replace(DATE, ' ');

function checkSensitive({ title, version, items }) {
  const places = [['標題', title], ['版本號', version], ...items.map((it, i) => [`第 ${i + 1} 件`, it.text])];
  for (const [where, text] of places) {
    const seen = plain(text);
    const hit = SENSITIVE.find(([, patterns]) => patterns.some(p => p.test(seen)));
    if (hit) stop(`${where}裡有${hit[0]}，這不該給使用者看到，改掉再存。`);
  }
}

/** 檢視頁不讓範例原文發布，這裡存之前就擋。 */
function checkExample({ title, items }) {
  if (isExample(title)) stop('標題還是檢視頁的範例原文，換成這次真的改了什麼。');
  const at = items.findIndex(it => isExample(it.text));
  if (at >= 0) stop(`第 ${at + 1} 件還是檢視頁的範例原文，換成這次真的改了什麼。`);
}

/** 檔案內容 → 公告的格式，跟存進資料庫的一樣。 */
function parseRelease(raw) {
  let input;
  try { input = JSON.parse(raw.replace(/^\uFEFF/, '')); } catch { stop('內容不是合法的 JSON。'); }
  checkShape(input);
  const { data, error } = buildRelease(input);
  if (error) stop(error);
  // 只寫「修好：」這種的，整理完會變空的被丟掉；不能默默少一件
  if (data.items.length !== input.items.length) stop('有一件只寫了種類、沒有內容。');
  return data;
}

/** 檔案內容 → 要存的公告。格式和長度上限跟檢視頁用同一份。 */
export function toDraft(raw) {
  const data = parseRelease(raw);
  const missing = missingToPublish(data);
  if (missing) stop(missing);
  checkSensitive(data);
  checkExample(data);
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

// 伺服器給的字只印認得的，其他一律「未知」
const ERROR_CODES = ['CANCELLED', 'INVALID_ARGUMENT', 'DEADLINE_EXCEEDED', 'NOT_FOUND', 'ALREADY_EXISTS', 'PERMISSION_DENIED',
  'UNAUTHENTICATED', 'RESOURCE_EXHAUSTED', 'FAILED_PRECONDITION', 'ABORTED', 'OUT_OF_RANGE', 'UNIMPLEMENTED', 'INTERNAL',
  'UNAVAILABLE', 'DATA_LOSS'];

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
      const reported = (Array.isArray(json) ? json[0] : json)?.error?.status;
      const code = ERROR_CODES.includes(reported) ? reported : '未知';
      return { status: res.status, ok: res.ok && !!json && typeof json === 'object', code, json };
    } catch { return stop('連不上 Firestore（網路問題或逾時）。沒辦法確認狀態，先停下。'); }
  };
  return { root, call };
}

function explain({ status, code }) {
  if (status === 401) return '登入過期或權杖無效，重新跑 gcloud auth login。';
  if (status === 403) return '這個 Google 帳號沒有權限讀寫這個專案的 Firestore。';
  return `Firestore 回了看不懂的結果（HTTP ${status}，代碼 ${code}）。`;
}

/** 有 → 那份文件，確定沒有 → null；其他情況（權限、網路、怪回應）一律停下，不能當成沒有。 */
async function find(db, path) {
  const res = await db.call(`${db.root}/${path}`);
  if (res.ok && !Array.isArray(res.json)) return res.json;
  if (res.status === 404 && res.code === 'NOT_FOUND') return null;
  return stop(`查詢失敗：${explain(res)}`);
}

const DRAFT_EXISTS = '同一個代號的草稿已經存在，可能有人改過，不覆蓋。到檢視頁看那一份。';
const DRAFT_EDITED = '草稿跟 --replace 的檔案不一樣，可能有人改過，不覆蓋。到檢視頁看那一份。';

/** 回產品的路徑。先確認產品在，打錯代號才不會變成「沒有公告」。 */
async function productHome(db, product) {
  const home = `feedback/${product}`;
  if (!await find(db, home)) stop('找不到這個產品。確認 --project 和 --firebase-project，或先到檢視頁建立產品。');
  return home;
}

/** 最近一則已發布的公告；確定沒有回 null。 */
async function lastRelease(db, product) {
  const home = await productHome(db, product);
  const res = await db.call(`${db.root}/${home}:runQuery`, { structuredQuery: {
    from: [{ collectionId: 'releases' }], orderBy: [{ field: { fieldPath: 'publishedAt' }, direction: 'DESCENDING' }], limit: 1 } });
  if (!res.ok || !Array.isArray(res.json) || res.json.some(row => !row || row.error)) stop(`查詢失敗：${explain(res)}`);
  const doc = res.json.find(row => row.document)?.document;
  // 沒有公告時 Firestore 回只帶 readTime 的一列；別的形狀都不能當成沒有
  if (!doc && !res.json.some(row => row.readTime)) stop(`查詢失敗：${explain(res)}`);
  if (!doc) return null;
  const { title, version, publishedAt } = doc.fields || {};
  if (!doc.name || !publishedAt?.timestampValue) stop('最近一則公告的資料不完整，到檢視頁看一下。');
  return { id: doc.name.split('/').pop(), version: version?.stringValue || '', title: title?.stringValue || '',
    publishedAt: publishedAt.timestampValue };
}

/**
 * 確認這個代號可以寫，回傳草稿要符合的條件：本來沒有，或（--replace）還是剛剛看到的那一版。
 * previous 是上次存的內容；線上的草稿差一個字就當成有人改過。
 */
async function checkTarget(db, product, id, previous) {
  const home = await productHome(db, product);
  const enc = encodeURIComponent(id);
  if (await find(db, `${home}/releases/${enc}`)) stop('這個代號的公告已經發布過了，要改字請到檢視頁改。');
  const draft = await find(db, `${home}/release-drafts/${enc}`);
  if (!previous) return draft ? stop(DRAFT_EXISTS) : { exists: false };
  if (!draft) stop('這個代號沒有草稿可以換。拿掉 --replace 再跑。');
  const { updatedAt: _time, ...fields } = draft.fields || {};
  if (!isDeepStrictEqual(fields, releaseFields(previous))) stop(DRAFT_EDITED);
  if (typeof draft.updateTime !== 'string') stop('草稿的資料不完整，到檢視頁看一下。');
  return { updateTime: draft.updateTime };
}

const str = (stringValue) => ({ stringValue });
const itemValue = ({ kind, text }) => ({ mapValue: { fields: { kind: str(kind), text: str(text) } } });

const releaseFields = ({ v, title, version, items }) => ({ v: { integerValue: String(v) }, title: str(title),
  version: str(version), items: { arrayValue: { values: items.map(itemValue) } } });

/** 預設只新增：同一個路徑已經有東西就整批失敗。stamps 是由伺服器填時間的欄位。 */
const writeDoc = (name, data, stamps, currentDocument = { exists: false }) => ({
  update: { name, fields: releaseFields(data) },
  updateTransforms: stamps.map(fieldPath => ({ fieldPath, setToServerValue: 'REQUEST_TIME' })),
  currentDocument,
});

// 條件不符時 Firestore 回的代碼：已經有了、換過版本、被刪了。後兩種只有要求「還是那一版」時才是這個意思
const conflicts = (writes) => (writes.some(w => w.currentDocument.updateTime)
  ? ['ALREADY_EXISTS', 'FAILED_PRECONDITION', 'NOT_FOUND'] : ['ALREADY_EXISTS']);

/** 整批一起成功或一起失敗。看不出有寫到就停，不能說做完了。 */
async function commit(db, writes, { taken, unsure }) {
  const res = await db.call(`${db.root}:commit`, { writes });
  if (res.ok && res.json.writeResults?.length === writes.length) return;
  if (conflicts(writes).includes(res.code)) stop(taken);
  stop(`${unsure}：${explain(res)}到檢視頁看一下再決定要不要重跑。`);
}

const MOVED = '剛剛這份草稿或公告有人動過，沒有寫入、也沒有覆蓋。到檢視頁看那一份。';

const saveDraft = (db, product, id, data, current) => commit(db,
  [writeDoc(`${db.root}/feedback/${product}/release-drafts/${id}`, data, ['updatedAt'], current)],
  { taken: current.updateTime ? MOVED : DRAFT_EXISTS, unsure: '草稿沒有確認存成功' });

const PUBLISH_TAKEN = '同一個代號的公告或草稿剛剛已經有了，沒有發布、也沒有覆蓋。到檢視頁看那一份。';

/**
 * 跟檢視頁按「發布」的結果一樣（src/adapters/firebase.js 的 publishRelease）：releases 多一則、同代號沒有草稿。
 * 刪草稿也帶條件（本來就沒有，或還是剛剛看到的那一版）：查完之後才有人動過草稿，整批失敗，不能把人家的字刪掉。
 */
function publishNew(db, product, id, data, current) {
  const home = `${db.root}/feedback/${product}`;
  return commit(db, [
    writeDoc(`${home}/releases/${id}`, data, ['publishedAt', 'updatedAt']),
    { delete: `${home}/release-drafts/${id}`, currentDocument: current },
  ], { taken: current.updateTime ? MOVED : PUBLISH_TAKEN, unsure: '沒有確認發布成功' });
}

// ─── 指令 ───

function readInput(file, readStdin) {
  try { return file === '-' ? readStdin() : readFileSync(file, 'utf8'); }
  catch { return stop('讀不到 --file 指的內容。'); }
}

/** 上次存的內容。只拿來比對，所以不做敏感內容檢查。 */
function readPrevious(file) {
  let raw;
  try { raw = readFileSync(file, 'utf8'); } catch { stop('讀不到 --replace 指的檔案。'); }
  try { return parseRelease(raw); } catch (error) {
    throw error instanceof Stop ? new Stop(`--replace 的檔案有問題：${error.message}`) : error;
  }
}

async function showLast(db, product, log) {
  const last = await lastRelease(db, product);
  log(last ? JSON.stringify(last, null, 2) : '這個產品還沒有發布過公告。');
}

async function save(db, args, { data, previous }, log) {
  const current = await checkTarget(db, args.project, args.id, previous);
  if (args['dry-run']) {
    log(JSON.stringify(data, null, 2));
    return log(`試跑通過，什麼都沒寫。拿掉 --dry-run 就會${args.publish ? '直接發布，使用者馬上看得到' : previous ? '換掉原本的草稿' : '存成草稿'}。`);
  }
  if (args.publish) {
    await publishNew(db, args.project, args.id, data, current);
    return log('發布了，使用者看得到了。要改字或收回，到檢視頁「公告」。');
  }
  await saveDraft(db, args.project, args.id, data, current);
  log(`草稿${previous ? '換' : '存'}好了，使用者還看不到。請產品管理員到檢視頁「公告」看過再按發布。`);
}

async function run(argv, { env, fetch, getToken, readStdin, log }) {
  const args = readArgs(argv);
  const input = args.last ? null : { data: toDraft(readInput(args.file, readStdin)), previous: args.replace && readPrevious(args.replace) };
  if (env.FIRESTORE_EMULATOR_HOST) log('注意：設了 FIRESTORE_EMULATOR_HOST，這次對的是模擬器。');
  const db = firestore({ gcp: args['firebase-project'], env, fetch, getToken });
  if (args.last) return showLast(db, args.project, log);
  return save(db, args, input, log);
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
