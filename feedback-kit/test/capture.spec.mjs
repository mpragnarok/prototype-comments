// node --test test/  —— capture.js 的純函式。DOM 相關的在示範頁實測。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseUA, normalizePath, redactUrl, isIdSegment, ring, maskSelector, DEFAULT_MASK } from '../src/capture.js';

test('病歷號、數字、uuid、firestore id、中文、email 都換成 :id', () => {
  assert.equal(normalizePath('/patients/26-031/visits'), '/patients/:id/visits');
  assert.equal(normalizePath('/patients/123'), '/patients/:id');
  assert.equal(normalizePath('/p/3f2b8c1e-1a2b-4c3d-8e9f-0a1b2c3d4e5f'), '/p/:id');
  assert.equal(normalizePath('/p/Xk3d9QwPz1Lm8NbV2cR7'), '/p/:id');
  assert.equal(normalizePath('/p/%E7%8E%8B%E5%B0%8F%E6%98%8E'), '/p/:id');
  assert.equal(normalizePath('/u/a@b.com'), '/u/:id');
  assert.equal(normalizePath('/patients/overview'), '/patients/overview');
  assert.equal(normalizePath('/'), '/');
  assert.equal(isIdSegment('calendar'), false);
  assert.equal(isIdSegment('v2'), false);
});

test('網址只留鍵不留值，hash 路由照路徑處理', () => {
  const base = 'https://clinic.example.com/';
  assert.equal(redactUrl('https://api.example.com/patients/26-031?name=王&tab=1#x', base),
    'https://api.example.com/patients/:id?name=…&tab=…#…');
  assert.equal(redactUrl('https://a.example.com/app#/patients/12', base), 'https://a.example.com/app#/patients/:id');
  assert.equal(redactUrl('/api/visits?patient=26-031', base), 'http://x.invalid/api/visits?patient=…'.replace('http://x.invalid', 'https://clinic.example.com'));
});

test('UA 解析：LINE 內建瀏覽器、iPadOS、Android 平板', () => {
  const line = parseUA('Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.3.0');
  assert.equal(line.os, 'iOS'); assert.equal(line.osVersion, '17.4'); assert.equal(line.inApp, 'LINE'); assert.equal(line.device, 'mobile');
  const ipad = parseUA('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15', { maxTouchPoints: 5 });
  assert.equal(ipad.os, 'iPadOS'); assert.equal(ipad.device, 'tablet'); assert.equal(ipad.browser, 'Safari'); assert.equal(ipad.browserVersion, '17');
  const mac = parseUA('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
  assert.equal(mac.os, 'macOS'); assert.equal(mac.browser, 'Chrome'); assert.equal(mac.browserVersion, '131'); assert.equal(mac.device, 'desktop');
  const tab = parseUA('Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
  assert.equal(tab.os, 'Android'); assert.equal(tab.device, 'tablet');
  const edge = parseUA('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0');
  assert.equal(edge.os, 'Windows'); assert.equal(edge.browser, 'Edge');
});

test('環狀緩衝只留最後 N 筆', () => {
  const r = ring(3);
  for (let i = 0; i < 5; i++) r.push(i);
  assert.deepEqual(r.list(), [2, 3, 4]);
});

test('host 加的遮蔽 selector 只能加不能減', () => {
  assert.ok(maskSelector(['.patient-name']).startsWith(DEFAULT_MASK));
  assert.equal(maskSelector(), DEFAULT_MASK);
});
