// 公告的格式：純文字 ↔ items、長度檢查；沒有公告的接法要講清楚。
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseItems, itemsToText, buildRelease, missingToPublish } from '../src/release-format.js';
import { createAdapter } from '../src/adapters/index.js';

test('一行一件事：認得種類、拿掉清單符號、空行跳過', () => {
  assert.deepEqual(parseItems('新增：可以選日期\n\n- 修好: 沒填電話也能存\n2. 改進：顏色\n按鈕變大\n1.5 倍大的字'), [
    { kind: 'new', text: '可以選日期' }, { kind: 'fixed', text: '沒填電話也能存' }, { kind: 'better', text: '顏色' },
    { kind: 'better', text: '按鈕變大' }, { kind: 'better', text: '1.5 倍大的字' }]);
  assert.deepEqual(parseItems('新增：\n   '), []);
});
test('存進去再打開編輯，字不變', () => {
  const items = parseItems('新增：A\n改進：B：C\n修好：D');
  assert.deepEqual(parseItems(itemsToText(items)), items);
});
test('太長會說哪裡太長，不偷偷截斷', () => {
  assert.match(buildRelease({ title: 'x'.repeat(81), text: 'a' }).error, /標題/);
  assert.match(buildRelease({ title: 't', text: `a\n${'b'.repeat(201)}` }).error, /第 2 件/);
  assert.match(buildRelease({ title: 't', text: 'a\n'.repeat(21) }).error, /21/);
});
test('草稿可以空著，發布不行', () => {
  const { data } = buildRelease({ title: '', text: '' });
  assert.match(missingToPublish(data), /標題/);
  assert.match(missingToPublish({ ...data, title: 't' }), /至少一件/);
  assert.equal(missingToPublish(buildRelease({ title: 't', text: 'a' }).data), '');
});
test('Supabase 和自己的 API 還沒有公告，檢視頁靠這個決定要不要顯示', () => {
  for (const s of [{ type: 'supabase', url: 'https://x.supabase.co', anonKey: 'k' }, { type: 'http', url: 'https://x' }]) {
    assert.equal(createAdapter(s, 'p').listReleases, undefined);
  }
  assert.equal(typeof createAdapter({ type: 'firebase', config: { apiKey: 'k', projectId: 'p' } }, 'p').listReleases, 'function');
});
