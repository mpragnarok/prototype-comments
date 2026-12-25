// 公告的格式：純文字 ↔ items、長度檢查；沒有公告的接法要講清楚。
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseItems, buildRelease, missingToPublish } from '../src/release-format.js';
import { createAdapter } from '../src/adapters/index.js';
import { EXAMPLES } from '../dashboard/releases.js';

test('一行一件事：認得種類、拿掉清單符號、空行跳過', () => {
  assert.deepEqual(parseItems('新增：可以選日期\n\n- 修好: 沒填電話也能存\n2. 改進：顏色\n按鈕變大\n1.5 倍大的字'), [
    { kind: 'new', text: '可以選日期' }, { kind: 'fixed', text: '沒填電話也能存' }, { kind: 'better', text: '顏色' },
    { kind: 'better', text: '按鈕變大' }, { kind: 'better', text: '1.5 倍大的字' }]);
  assert.deepEqual(parseItems('新增：\n   '), []);
});
test('沒寫種類的跟著原本那一格', () => {
  assert.deepEqual(parseItems('A\n修好：B', 'new'), [{ kind: 'new', text: 'A' }, { kind: 'fixed', text: 'B' }]);
});
const it = (text, kind = 'new') => ({ kind, text });
test('空的格子不算；格子裡自己打了「修好：」就照那個種類', () => {
  assert.deepEqual(buildRelease({ title: ' t ', items: [it('a'), it('  '), it('修好：b')] }).data,
    { v: 1, title: 't', version: '', items: [it('a'), it('b', 'fixed')] });
});
test('太長會說哪裡太長，不偷偷截斷', () => {
  assert.match(buildRelease({ title: 'x'.repeat(81), items: [it('a')] }).error, /標題/);
  assert.match(buildRelease({ title: 't', items: [it('a'), it('b'.repeat(201))] }).error, /第 2 件/);
  assert.match(buildRelease({ title: 't', items: Array(21).fill(it('a')) }).error, /21/);
});
test('草稿可以空著，發布不行', () => {
  const { data } = buildRelease({ title: '', items: [it('')] });
  assert.match(missingToPublish(data), /標題/);
  assert.match(missingToPublish({ ...data, title: 't' }), /至少/);
  assert.equal(missingToPublish(buildRelease({ title: 't', items: [it('a')] }).data), '');
});
test('範例本身是合格的公告', () => {
  for (const e of EXAMPLES) {
    const { data, error } = buildRelease(e);
    assert.equal(error, undefined);
    assert.equal(missingToPublish(data), '');
    assert.deepEqual(data.items, e.items, '存進去再打開，字和種類都不變');
  }
});
test('Supabase 和自己的 API 還沒有公告，檢視頁靠這個決定要不要顯示', () => {
  for (const s of [{ type: 'supabase', url: 'https://x.supabase.co', anonKey: 'k' }, { type: 'http', url: 'https://x' }]) {
    assert.equal(createAdapter(s, 'p').listReleases, undefined);
  }
  assert.equal(typeof createAdapter({ type: 'firebase', config: { apiKey: 'k', projectId: 'p' } }, 'p').listReleases, 'function');
});
