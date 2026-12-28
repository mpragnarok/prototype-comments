// 留言的讀取規則：真的 firestore.rules，跑在 Firestore 模擬器上。
// 要 Java（firebase-tools 14 可用 Java 21，更新的版本要 25）和三個套件，所以不在 CI 裡；改了 firestore.rules 就跑一次：
//   mkdir -p /tmp/fbtools && cd /tmp/fbtools && npm i firebase-tools@14 @firebase/rules-unit-testing firebase
//   cd <repo> && FBTOOLS=/tmp/fbtools /tmp/fbtools/node_modules/.bin/firebase emulators:exec --only firestore --project demo-pc \
//     "node test/comments-read.rules.mjs"
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(`${process.env.FBTOOLS || process.cwd()}/`);
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const fs = require('firebase/firestore');

const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080').split(':');
const env = await initializeTestEnvironment({
  projectId: 'demo-pc',
  firestore: { host, port: Number(port), rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
});
await env.clearFirestore();

const who = {
  沒登入: env.unauthenticatedContext(),
  匿名: env.authenticatedContext('anon', { firebase: { sign_in_provider: 'anonymous' } }),
  'Email 未驗證': env.authenticatedContext('u0', { email: 'a@example.com', email_verified: false }),
  'Google 登入': env.authenticatedContext('u1', { email: 'b@example.com', email_verified: true }),
};
const allowed = {
  'my-app': ['Google 登入'],
  'jenny-ortho': ['匿名', 'Email 未驗證', 'Google 登入'],
};

for (const [pid, readers] of Object.entries(allowed)) {
  const path = ['prototype-comments', pid, 'comments'];
  await env.withSecurityRulesDisabled((c) => fs.setDoc(fs.doc(c.firestore(), ...path, 'c1'), { screenId: 's1', body: 'x' }));
  for (const [name, ctx] of Object.entries(who)) {
    const db = ctx.firestore();
    const check = readers.includes(name) ? assertSucceeds : assertFails;
    await check(fs.getDoc(fs.doc(db, ...path, 'c1')));
    await check(fs.getDocs(fs.query(fs.collection(db, ...path), fs.where('screenId', '==', 's1'))));
    console.log(`  ✓ ${pid}：${name}${readers.includes(name) ? '讀得到' : '被擋下'}`);
  }
}
await env.cleanup();
