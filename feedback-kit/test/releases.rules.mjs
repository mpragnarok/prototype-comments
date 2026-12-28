// 上版公告：真的規則 + 真的 Firebase 接法，跑在 Firestore 模擬器上。
// 要 Java 和三個套件，所以不在 CI 裡；改了 backends/firestore.feedback.rules 就跑一次：
//   mkdir -p /tmp/fbtools && cd /tmp/fbtools && npm i firebase-tools @firebase/rules-unit-testing firebase
//   cd <repo> && FBTOOLS=/tmp/fbtools /tmp/fbtools/node_modules/.bin/firebase emulators:exec --only firestore --project demo-fbk \
//     "node feedback-kit/test/releases.rules.mjs"
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const require = createRequire(`${process.env.FBTOOLS || process.cwd()}/`);
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const fs = require('firebase/firestore');
const { firebaseAdapter } = await import('../src/adapters/firebase.js');

const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080').split(':');
const PID = 'my-app';
let n = 0;
const ok = (name) => { n++; console.log('  ✓', name); };

for (const file of ['../backends/firestore.rules', '../../firestore.rules']) {
  console.log(file);
  const env = await initializeTestEnvironment({ projectId: 'demo-fbk',
    firestore: { host, port: Number(port), rules: readFileSync(fileURLToPath(new URL(file, import.meta.url)), 'utf8') } });
  await env.clearFirestore();
  const db = (uid, token) => (uid ? env.authenticatedContext(uid, token) : env.unauthenticatedContext()).firestore();
  const ADMIN = { email: 'boss@example.com', email_verified: true };
  const store = (uid, token) => {
    const f = db(uid, token);
    return firebaseAdapter({ projectId: PID, app: {}, sdk: { ...fs, getFirestore: () => f, getAuth: () => ({ currentUser: uid ? { uid } : null }) } });
  };
  await env.withSecurityRulesDisabled(c => fs.setDoc(fs.doc(c.firestore(), 'feedback', PID), { ownerUid: 'boss', admins: [ADMIN.email] }));

  const admin = store('boss', ADMIN);
  const user = store('u1', { email: 'u1@example.com', email_verified: true });
  const other = store('u2', { firebase: { sign_in_provider: 'anonymous' } });
  const data = { v: 1, title: '清單更好找了', version: '', items: [{ kind: 'new', text: '可以選日期' }] };

  // 草稿 → 發布 → 使用者看到 → 已讀
  const id = await admin.saveDraft('', data);
  assert.deepEqual(await user.publishedReleases(), [], '草稿不能出現在使用者那邊');
  await admin.publishRelease(id, data);
  const [rel] = await user.publishedReleases();
  assert.equal(rel.title, data.title);
  assert.ok(rel.publishedAt > 0);
  assert.equal((await admin.listReleases()).drafts.length, 0, '發布後草稿要拿掉');
  ok('草稿看不到，發布後看得到');

  assert.equal(await user.lastSeen(), 0);
  await user.markSeen(rel.publishedAt);
  assert.equal(await user.lastSeen(), rel.publishedAt, '存回來要一模一樣，不然小圓點關不掉');
  assert.equal(await other.lastSeen(), 0, '別人的已讀不受影響');
  ok('已讀跟著帳號，毫秒對得上');

  await admin.updateRelease(id, { ...data, title: '改過的標題' });
  assert.equal((await user.publishedReleases())[0].publishedAt, rel.publishedAt, '改字不能動發布時間');
  await admin.unpublishRelease(id, data);
  assert.deepEqual(await user.publishedReleases(), []);
  assert.equal((await admin.listReleases()).drafts[0].id, id);
  ok('改字、收回');

  await admin.publishRelease(id, data);
  const p = (...x) => ['feedback', PID, ...x];
  const T = fs.serverTimestamp;
  const u = db('u1', { email: 'u1@example.com', email_verified: true });
  const a = db('boss', ADMIN);
  await assertFails(fs.getDocs(fs.collection(db(), ...p('releases'))));
  ok('沒登入讀不到公告');
  await assertFails(fs.getDocs(fs.collection(u, ...p('release-drafts'))));
  await assertFails(fs.setDoc(fs.doc(u, ...p('releases', 'x')), { ...data, publishedAt: T(), updatedAt: T() }));
  await assertFails(fs.updateDoc(fs.doc(u, ...p('releases', id)), { title: '亂改', updatedAt: T() }));
  await assertFails(fs.deleteDoc(fs.doc(u, ...p('releases', id))));
  await assertFails(fs.setDoc(fs.doc(u, ...p('release-drafts', 'x')), { ...data, updatedAt: T() }));
  ok('一般使用者讀不到草稿，也不能寫、改、刪公告');
  const spoof = db('evil', { email: ADMIN.email, email_verified: false });
  await assertFails(fs.setDoc(fs.doc(spoof, ...p('releases', 'x')), { ...data, publishedAt: T(), updatedAt: T() }));
  ok('email 沒驗證過的不算管理員');
  await assertFails(fs.setDoc(fs.doc(a, ...p('releases', 'x')), { ...data, publishedAt: fs.Timestamp.fromMillis(Date.now() + 9e8), updatedAt: T() }));
  await assertFails(fs.updateDoc(fs.doc(a, ...p('releases', id)), { publishedAt: T(), updatedAt: T() }));
  await assertFails(fs.setDoc(fs.doc(a, ...p('releases', 'x')), { ...data, items: [], publishedAt: T(), updatedAt: T() }));
  await assertFails(fs.setDoc(fs.doc(a, ...p('releases', 'x')), { ...data, note: '內部備註', publishedAt: T(), updatedAt: T() }));
  ok('發布時間不能自己填、不能改；空的和多出來的欄位擋下');
  await assertFails(fs.getDoc(fs.doc(u, ...p('reads', 'u2'))));
  await assertFails(fs.setDoc(fs.doc(u, ...p('reads', 'u2')), { seenAt: T() }));
  await assertFails(fs.setDoc(fs.doc(u, ...p('reads', 'u1')), { seenAt: fs.Timestamp.fromMillis(Date.now() + 9e8) }));
  await assertFails(fs.setDoc(fs.doc(u, 'feedback', 'no-such', 'reads', 'u1'), { seenAt: T() }));
  ok('已讀只能讀寫自己的，不能填未來，產品要存在');
  await assertSucceeds(fs.getDocs(fs.collection(db('anon', { firebase: { sign_in_provider: 'anonymous' } }), ...p('releases'))));
  await env.cleanup();
}
console.log(`releases rules ok（${n}）`);
process.exit(0);
