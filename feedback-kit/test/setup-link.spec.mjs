// 帶到手機：設定 ↔ 連結
import test from 'node:test';
import assert from 'node:assert/strict';
import { hasSetupLink, makeSetupLink, readSetupLink, sameSettings, targetOf } from '../dashboard/setup-link.js';

const PAGE = 'https://fb.example.com/dashboard/?project=old#x';
const config = { apiKey: 'AIza-x', authDomain: 'proj-1.firebaseapp.com', projectId: 'proj-1', appId: '1:2:web:3' };
const firebase = { type: 'firebase', projectId: 'my-app', config };
const payload = (url) => Buffer.from(url.split('#setup=')[1], 'base64url').toString();
const linkOf = (value) => `https://fb.example.com/dashboard/#setup=${Buffer.from(JSON.stringify(value)).toString('base64url')}`;
const jwt = (role) => `h.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.s`;

test('三種資料庫來回都一樣，設定只在 # 後面', () => {
  for (const s of [firebase, { type: 'supabase', projectId: 'a', url: 'https://x.supabase.co', anonKey: jwt('anon') }, { type: 'http', projectId: 'a', url: 'https://api.x/fb' }]) {
    const { url } = makeSetupLink(s, PAGE);
    assert.ok(url.startsWith('https://fb.example.com/dashboard/#setup='));
    assert.ok(hasSetupLink(url));
    assert.deepEqual(readSetupLink(url).settings, s);
  }
  assert.equal(hasSetupLink('https://fb.example.com/dashboard/#access_token=x'), false);
});

test('白名單以外的欄位不放進連結，讀進來也丟掉', () => {
  const extra = { ...firebase, token: 'SECRET', config: { ...config, private_key: 'SECRET' } };
  assert.ok(!payload(makeSetupLink(extra, PAGE).url).includes('SECRET'));
  assert.deepEqual(readSetupLink(linkOf(extra)).settings, firebase);
});

test('密鑰不能放進連結，別人做的連結夾帶也不收', () => {
  const bad = [
    { type: 'supabase', projectId: 'a', url: 'https://x.supabase.co', anonKey: jwt('service_role') },
    { type: 'supabase', projectId: 'a', url: 'https://x.supabase.co', anonKey: 'sb_secret_abc' },
    { type: 'http', projectId: 'a', url: 'https://user:pw@api.x/fb' },
    { type: 'http', projectId: 'a', url: 'https://api.x/fb?key=1' },
  ];
  for (const s of bad) {
    assert.match(makeSetupLink(s, PAGE).error, /不能放進連結/);
    assert.ok(readSetupLink(linkOf(s)).error);
  }
});

test('壞掉的連結說得出原因，不會丟例外', () => {
  for (const bad of ['', '%%%', 'abc', Buffer.from('null').toString('base64url'), Buffer.from('"x"').toString('base64url')]) {
    assert.match(readSetupLink(`https://x/#setup=${bad}`).error, /不完整/);
  }
});

test('說得出連到哪裡；登入網域不是預設的就寫出來', () => {
  assert.equal(targetOf(firebase), 'proj-1');
  assert.match(targetOf({ ...firebase, config: { ...config, authDomain: 'evil.example' } }), /evil\.example/);
  assert.equal(targetOf({ type: 'http', url: 'https://api.x/fb' }), 'api.x');
});

test('比較設定時不管用不到的欄位和欄位順序', () => {
  const { apiKey, ...rest } = config;
  assert.ok(sameSettings(firebase, { ...firebase, config: { ...rest, storageBucket: 'b', apiKey } }));
  assert.ok(!sameSettings(firebase, { ...firebase, projectId: 'other' }));
});
