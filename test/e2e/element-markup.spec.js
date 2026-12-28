// test/e2e/element-markup.spec.js — 點選元素標記：輸入、顯示、已處理狀態
//
//   node test/e2e/element-markup.spec.js
//
// 每一條都對應一個「不會報錯、只會靜默做錯」的行為：
//   標記存不下正確的 selector → 換頁後永遠找不到那個元件
//   框畫在錯的位置          → 使用者以為指的是別的東西
//   已處理與待處理長得一樣  → 那個標記在說謊
import { chromium } from 'playwright';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 8147;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]);
  const p = path.join(ROOT, rel);
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});

let pass = 0, fail = 0;
async function test(name, fn) {
  try { await fn(); console.log('  ✓', name); pass++; }
  catch (e) { console.error('  ✗', name, '\n     ', e.message); fail++; }
}
const assert = (cond, msg) => { if (!cond) throw new Error(msg || 'assertion failed'); };

const USER = { uid: 'u1', email: 'mina@e2e.local', displayName: 'Mina', photoURL: '' };

async function fresh(browser, {
  seed = [], user = USER, init = {}, pageFromLocation = false, deferAuth = false,
} = {}) {
  const page = await browser.newPage({ viewport: { width: 900, height: 760 } });
  page.on('pageerror', e => console.log('     [pageerror]', e.message));
  await page.goto(`http://localhost:${PORT}/test/e2e/element-markup.harness.html`);
  await page.waitForFunction(() => window.__emTest && window.__emTest.ready);
  if (pageFromLocation) await page.evaluate(() => { window.__emPageFromLocation = true; });
  await page.evaluate(({ seed, user, init, deferAuth }) => {
    const fb = window.__emTest.createMockFirebase({ user, comments: seed, deferAuth });
    window.__fb = fb;
    return window.__emTest.init(fb, init);
  }, { seed, user, init, deferAuth });
  await page.waitForTimeout(300);
  return page;
}

/** 進標記模式 → 點某元素 → 打字 → 送出 */
async function markOn(page, selector, text) {
  await page.click('.em-fab');
  const box = await page.locator(selector).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(120);
  await page.mouse.click(box.x + box.width * 0.7, box.y + box.height / 2);
  await page.waitForSelector('.em-input.show', { timeout: 3000 });
  await page.fill('.em-input textarea', text);
  await page.click('.em-input .go');
  await page.waitForTimeout(300);
}

const seedMark = (over = {}) => ({
  type: 'positional', screenId: '/wire', selector: '#btn-step', relX: 50, relY: 50,
  body: '這顆按鈕看不懂', authorUid: 'u9', authorName: 'Jenny', resolved: false, parentId: null, ...over,
});

(async () => {
  await new Promise(r => server.listen(PORT, r));
  const browser = await chromium.launch();
  console.log('e2e (element-markup):');

  await test('點選元素 → 存下 selector 與元件內相對位置', async () => {
    const page = await fresh(browser);
    await markOn(page, '#size-014', '這個尺寸想用按鈕選');
    const doc = await page.evaluate(() => window.__fb.__docs().find(d => d.body === '這個尺寸想用按鈕選'));
    await page.close();
    assert(doc, '沒存進去');
    assert(doc.selector === '#size-014', `selector 應為 #size-014，實際 ${JSON.stringify(doc.selector)}`);
    assert(doc.relX > 50 && doc.relX < 100, `點右側，relX 應 50~100，實際 ${doc.relX}`);
    assert(doc.screenId === '/wire', 'screenId 要用 page() 求值');
    assert(doc.resolved === false, '新標記不該是已處理');
  });

  await test('新標記帶 filedAt:null——bridge 的 IS_NULL 才查得到', async () => {
    const page = await fresh(browser);
    await markOn(page, '#btn-step', '要進待辦');
    const doc = await page.evaluate(() => window.__fb.__docs().find(d => d.body === '要進待辦'));
    await page.close();
    assert('filedAt' in doc, 'Firestore 的 IS_NULL 不匹配「欄位不存在」，必須明寫');
    assert(doc.filedAt === null, `filedAt 應為 null，實際 ${JSON.stringify(doc.filedAt)}`);
  });

  await test('框畫在那個元素身上，不是畫在別處', async () => {
    const page = await fresh(browser, { seed: [seedMark()] });
    await page.waitForSelector('.em-box', { timeout: 3000 });
    const { box, target } = await page.evaluate(() => {
      const b = document.querySelector('.em-box').getBoundingClientRect();
      const t = document.getElementById('btn-step').getBoundingClientRect();
      return { box: { x: b.x, y: b.y, w: b.width }, target: { x: t.x, y: t.y, w: t.width } };
    });
    await page.close();
    assert(Math.abs(box.x - target.x) < 6, `框的 x 應貼著元素（${target.x}），實際 ${box.x}`);
    assert(Math.abs(box.y - target.y) < 6, `框的 y 應貼著元素（${target.y}），實際 ${box.y}`);
    assert(Math.abs(box.w - target.w) < 10, '框的寬度應與元素相當');
  });

  await test('標籤帶編號與標記的人', async () => {
    const page = await fresh(browser, { seed: [seedMark()] });
    await page.waitForSelector('.em-tag');
    const text = await page.locator('.em-tag').first().textContent();
    await page.close();
    assert(/1/.test(text) && /Jenny/.test(text), `標籤應含編號與人名，實際「${text}」`);
  });

  await test('已處理與待處理在畫面上長得不一樣', async () => {
    const page = await fresh(browser, {
      seed: [seedMark({ id: 'a' }), seedMark({ id: 'b', selector: '#size-014', resolved: true, resolvedBy: 'Mina' })],
    });
    await page.waitForSelector('.em-box');
    const s = await page.evaluate(() => {
      const boxes = [...document.querySelectorAll('.em-box')];
      const done = boxes.find(b => b.classList.contains('done'));
      const open = boxes.find(b => !b.classList.contains('done'));
      const cs = el => getComputedStyle(el);
      return {
        total: boxes.length,
        doneStyle: done && cs(done).borderStyle,
        openStyle: open && cs(open).borderStyle,
        sameColor: done && open && cs(done).borderColor === cs(open).borderColor,
        doneTag: done && done.querySelector('.em-tag').textContent,
      };
    });
    await page.close();
    assert(s.total === 2, `應有 2 個框，實際 ${s.total}`);
    assert(s.doneStyle === 'dashed' && s.openStyle === 'solid', `已處理應為虛線、待處理實線，實際 ${s.doneStyle}/${s.openStyle}`);
    assert(!s.sameColor, '兩種狀態的框顏色不該一樣');
    assert(/✓/.test(s.doneTag), `已處理的標籤要有 ✓，實際「${s.doneTag}」`);
  });

  await test('標注紀錄面板列出全部，並標明狀態', async () => {
    const page = await fresh(browser, {
      seed: [seedMark({ id: 'a' }), seedMark({ id: 'b', selector: '#size-014', resolved: true, resolvedBy: 'Mina' })],
    });
    await page.click('.em-tab');
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => ({
      open: document.querySelector('.em-drawer').classList.contains('open'),
      rows: document.querySelectorAll('.em-row').length,
      count: document.querySelector('.em-hd .n').textContent,
      states: [...document.querySelectorAll('.em-row .state')].map(s => s.textContent.trim()),
    }));
    await page.close();
    assert(r.open && r.rows === 2 && r.count === '2', `面板應開啟且有 2 列，實際 ${JSON.stringify(r)}`);
    assert(r.states.some(s => /待處理/.test(s)) && r.states.some(s => /已處理/.test(s)), `狀態文字不對：${r.states}`);
  });

  // 這條特意測**具名**模式（auth:'google'）：署名要是真的 Google 名字。
  // 匿名模式的對應行為另有一條測試。
  await test('具名模式按「標成已處理」→ 框變樣、記下是誰、且不碰 filedAt', async () => {
    const page = await fresh(browser, { seed: [seedMark({ id: 'a', filedAt: null })], init: { auth: 'google' } });
    await page.click('.em-tab');
    await page.waitForSelector('.em-row .toggle');
    await page.click('.em-row .toggle');
    await page.waitForTimeout(350);
    const r = await page.evaluate(() => ({
      done: document.querySelectorAll('.em-box.done').length,
      doc: window.__fb.__docs().find(d => d.id === 'a') || window.__fb.__docs()[0],
    }));
    await page.close();
    assert(r.done === 1, '框應變成已處理樣式');
    assert(r.doc.resolved === true, 'resolved 應為 true');
    assert(r.doc.resolvedBy === 'Mina', '應記下是誰處理的');
    assert(r.doc.filedAt === null, 'filedAt 是 bridge 的記帳，人按「已處理」不該動它');
  });

  await test('selector 失效的標記不畫，並在面板明說有幾則沒畫出來', async () => {
    const page = await fresh(browser, { seed: [seedMark({ id: 'x', selector: '#long-gone' })] });
    await page.click('.em-tab');
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => ({
      boxes: document.querySelectorAll('.em-box').length,
      rows: document.querySelectorAll('.em-row').length,
      note: document.querySelector('.em-note')?.textContent || '',
    }));
    await page.close();
    assert(r.boxes === 0, `失效的 selector 不該畫框，實際畫了 ${r.boxes}`);
    assert(r.rows === 0, '畫不出來的也不該列在面板——點了跳不過去，列著只會讓人以為漏看了什麼');
    assert(/找不到位置/.test(r.note), `面板要說明有幾則被省略，實際「${r.note}」`);
  });

  await test('工具自己的 UI 不會被當成可標記的元素', async () => {
    const page = await fresh(browser);
    await page.click('.em-fab');
    const tab = await page.locator('.em-tab').boundingBox();
    await page.mouse.move(tab.x + tab.width / 2, tab.y + tab.height / 2);
    await page.waitForTimeout(150);
    const hoverShown = await page.evaluate(() => getComputedStyle(document.querySelector('.em-hover')).display);
    await page.close();
    assert(hoverShown === 'none', '滑到工具列上不該出現選取框');
  });

  // MUI 的每個圖示都自帶 data-testid（ReplayIcon、AddIcon…），同一頁常有好幾個。
  // 一看到 data-* 就採用的話，標記會錨到「第一個同名的」——也就是別人身上，而且不會報錯。
  await test('重複的 data-testid 不採用，退回位置路徑指到正確那一個', async () => {
    const page = await fresh(browser);
    await markOn(page, '#dup-b span[data-testid="ReplayIcon"]', '這顆的圖示怪怪的');
    const doc = await page.evaluate(() => window.__fb.__docs().find(d => d.body === '這顆的圖示怪怪的'));
    const resolved = await page.evaluate((sel) => {
      const found = document.querySelectorAll(sel);
      return { count: found.length, insideB: found.length === 1 && !!found[0].closest('#dup-b') };
    }, doc.selector);
    await page.close();
    assert(doc.selector !== '[data-testid="ReplayIcon"]',
      `重複的 testid 不該被當錨點，實際存了 ${doc.selector}`);
    assert(resolved.count === 1, `selector 應唯一命中，實際命中 ${resolved.count} 個`);
    assert(resolved.insideB, 'selector 應指回 dup-b 裡那顆，而不是 dup-a');
  });

  await test('唯一的 data-testid 仍優先採用（那是最耐改版的錨點）', async () => {
    const page = await fresh(browser);
    await markOn(page, '[data-testid="unique-btn"]', '這顆按鈕文案要改');
    const doc = await page.evaluate(() => window.__fb.__docs().find(d => d.body === '這顆按鈕文案要改'));
    await page.close();
    assert(doc.selector === '[data-testid="unique-btn"]',
      `唯一的 testid 應直接當錨點，實際 ${doc.selector}`);
  });

  // 匿名是**預設**：連結常常是從 LINE 點開的，而 Google 封鎖 in-app WebView 的 OAuth
  // （signInWithRedirect 也一樣擋）。要求登入等於那些人永遠留不了言。
  await test('預設匿名：不跳登入也標得了，名字留空就是未署名', async () => {
    const page = await fresh(browser, { user: null });
    await markOn(page, '#btn-step', '沒登入也要能講');
    const doc = await page.evaluate(() => window.__fb.__docs().find(d => d.body === '沒登入也要能講'));
    await page.close();
    assert(doc, '匿名應該也存得進去');
    assert(doc.authorName === '未署名', `名字留空應為「未署名」，實際 ${JSON.stringify(doc.authorName)}`);
    assert(doc.authorUid && doc.authorUid.startsWith('anon-'), '應該是匿名 uid');
    assert(doc.selector === '#btn-step', '錨定行為與具名版一致');
  });

  await test('匿名填了名字就記住，下一則自動帶入', async () => {
    const page = await fresh(browser, { user: null });
    await page.click('.em-fab');
    let box = await page.locator('#btn-step').boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForSelector('.em-input.show');
    await page.fill('.em-name', 'Jenny');
    await page.fill('.em-input textarea', '第一則');
    await page.click('.em-input .go');
    await page.waitForTimeout(300);

    await page.click('.em-fab');
    box = await page.locator('#size-014').boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForSelector('.em-input.show');
    const prefilled = await page.inputValue('.em-name');
    await page.fill('.em-input textarea', '第二則');
    await page.click('.em-input .go');
    await page.waitForTimeout(300);

    const docs = await page.evaluate(() => window.__fb.__docs().filter(d => /第[一二]則/.test(d.body)));
    await page.close();
    assert(prefilled === 'Jenny', `第二則應自動帶入名字，實際「${prefilled}」`);
    assert(docs.length === 2 && docs.every(d => d.authorName === 'Jenny'), '兩則都該是 Jenny');
  });

  await test('匿名也能把標記標成已處理（收回饋的人常常也在 LINE 裡看）', async () => {
    const page = await fresh(browser, { user: null, seed: [seedMark({ id: 'a' })] });
    await page.click('.em-tab');
    await page.waitForSelector('.em-row .toggle');
    await page.click('.em-row .toggle');
    await page.waitForTimeout(400);
    const r = await page.evaluate(() => ({
      done: document.querySelectorAll('.em-box.done').length,
      doc: window.__fb.__docs().find(d => d.id === 'a') || window.__fb.__docs()[0],
    }));
    await page.close();
    assert(r.done === 1, '框要變成已處理樣式');
    assert(r.doc.resolved === true, 'resolved 應為 true');
  });

  await test('匿名版的顯示與具名版完全一樣（框、標籤、面板、狀態）', async () => {
    const page = await fresh(browser, {
      user: null,
      seed: [seedMark({ id: 'a' }), seedMark({ id: 'b', selector: '#size-014', resolved: true, resolvedBy: '未署名' })],
    });
    await page.click('.em-tab');
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => ({
      boxes: document.querySelectorAll('.em-box').length,
      done: document.querySelectorAll('.em-box.done').length,
      tags: document.querySelectorAll('.em-tag').length,
      rows: document.querySelectorAll('.em-row').length,
      drawerOpen: document.querySelector('.em-drawer').classList.contains('open'),
    }));
    await page.close();
    assert(r.boxes === 2 && r.done === 1, `框與狀態應與具名版一致，實際 ${JSON.stringify(r)}`);
    assert(r.tags === 2 && r.rows === 2 && r.drawerOpen, `標籤與紀錄面板應照常，實際 ${JSON.stringify(r)}`);
  });

  // 留言的人事後想改字、想撤回，是很正常的事。
  await test('自己標的可以改內容', async () => {
    const page = await fresh(browser, { user: null });
    await markOn(page, '#btn-step', '原本寫的');
    await page.click('.em-tab');
    await page.waitForSelector('.em-acts .edit');
    await page.click('.em-acts .edit');
    await page.waitForSelector('.em-edit');
    await page.fill('.em-edit', '改過之後的內容');
    await page.click('.em-acts .go');
    await page.waitForTimeout(400);
    const r = await page.evaluate(() => ({
      doc: window.__fb.__docs().find(d => /改過之後/.test(d.body || '')),
      rowText: document.querySelector('.em-row .body')?.textContent,
      stillEditing: !!document.querySelector('.em-edit'),
    }));
    await page.close();
    assert(r.doc, '內容應該被改掉');
    assert(r.rowText === '改過之後的內容', `列表要跟著更新，實際「${r.rowText}」`);
    assert(!r.stillEditing, '存完要收起編輯框');
  });

  await test('編輯按取消不動任何資料', async () => {
    const page = await fresh(browser, { user: null });
    await markOn(page, '#btn-step', '不要動我');
    await page.click('.em-tab');
    await page.click('.em-acts .edit');
    await page.fill('.em-edit', '亂改的');
    await page.click('.edit-cancel');
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => ({
      doc: window.__fb.__docs().find(d => d.body === '不要動我'),
      editing: !!document.querySelector('.em-edit'),
    }));
    await page.close();
    assert(r.doc, '取消不該改到資料');
    assert(!r.editing, '取消要收起編輯框');
  });

  await test('刪除要二次確認，確認後才真的消失', async () => {
    const page = await fresh(browser, { user: null });
    await markOn(page, '#btn-step', '待會要刪掉');
    await page.click('.em-tab');
    await page.waitForSelector('.em-acts .del');
    await page.click('.em-acts .del');                 // 第一下只是問
    await page.waitForTimeout(250);
    const asked = await page.evaluate(() => ({
      ask: !!document.querySelector('.em-ask'),
      stillThere: window.__fb.__docs().some(d => d.body === '待會要刪掉'),
    }));
    await page.click('.del-yes');                      // 第二下才刪
    await page.waitForTimeout(500);
    const after = await page.evaluate(() => ({
      docs: window.__fb.__docs().filter(d => d.body === '待會要刪掉').length,
      boxes: document.querySelectorAll('.em-box').length,
      rows: document.querySelectorAll('.em-row').length,
    }));
    await page.close();
    assert(asked.ask && asked.stillThere, '第一下只該問，不該刪');
    assert(after.docs === 0, '確認後資料要真的沒了');
    assert(after.boxes === 0 && after.rows === 0, '框與列表要跟著消失');
  });

  await test('刪除的確認可以取消', async () => {
    const page = await fresh(browser, { user: null });
    await markOn(page, '#btn-step', '別刪我');
    await page.click('.em-tab');
    await page.click('.em-acts .del');
    await page.waitForSelector('.em-ask');
    await page.click('.del-no');
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => ({
      docs: window.__fb.__docs().filter(d => d.body === '別刪我').length,
      ask: !!document.querySelector('.em-ask'),
    }));
    await page.close();
    assert(r.docs === 1, '取消不該刪掉');
    assert(!r.ask, '取消後要回到原本的按鈕');
  });

  // 界線：別人的標記連按鈕都不該出現（rules 也會擋，前端只是不顯示做不到的事）
  await test('別人的標記不出現編輯與刪除', async () => {
    const page = await fresh(browser, { user: null, seed: [seedMark({ id: 'other', authorUid: 'someone-else' })] });
    await page.click('.em-tab');
    await page.waitForSelector('.em-row');
    const r = await page.evaluate(() => ({
      edit: document.querySelectorAll('.em-acts .edit').length,
      del: document.querySelectorAll('.em-acts .del').length,
      toggle: document.querySelectorAll('.em-acts .toggle').length,
    }));
    await page.close();
    assert(r.edit === 0 && r.del === 0, '別人的標記不該有編輯／刪除');
    assert(r.toggle === 1, '但「標成已處理」仍要能按——收回饋的人得標得動別人的留言');
  });

  // 點頁面上的標記，使用者指的就是那一則——當場給他看，不要丟進清單裡自己找。
  await test('點頁面上的標記 → 就地跳出那則留言（不是開側邊面板）', async () => {
    const page = await fresh(browser, { user: null, seed: [seedMark({ id: 'a' })] });
    await page.waitForSelector('.em-tag');
    await page.click('.em-tag');
    await page.waitForSelector('.em-pop.show', { timeout: 3000 });
    const r = await page.evaluate(() => {
      const pop = document.querySelector('.em-pop');
      const rect = pop.getBoundingClientRect();
      return {
        body: pop.querySelector('.body')?.textContent,
        who: pop.querySelector('.top span:nth-child(2)')?.textContent,
        state: pop.querySelector('.state')?.textContent,
        drawerOpen: document.querySelector('.em-drawer').classList.contains('open'),
        inViewport: rect.left >= 0 && rect.top >= 0
          && rect.right <= innerWidth + 1 && rect.bottom <= innerHeight + 1,
        hasToggle: !!pop.querySelector('.toggle'),
      };
    });
    await page.close();
    assert(r.body === '這顆按鈕看不懂', `內容不對：「${r.body}」`);
    assert(/Jenny/.test(r.who), `應顯示標記的人，實際「${r.who}」`);
    assert(/待處理/.test(r.state), `應顯示狀態，實際「${r.state}」`);
    assert(!r.drawerOpen, '不該連帶把側邊面板打開——那正是要取代的行為');
    assert(r.inViewport, '視窗不能跑出畫面外');
    assert(r.hasToggle, '在這裡就要能標成已處理');
  });

  await test('留言視窗裡就能標成已處理、也能刪自己的', async () => {
    const page = await fresh(browser, { user: null });
    await markOn(page, '#btn-step', '就地操作測試');
    await page.click('.em-tag');
    await page.waitForSelector('.em-pop.show');
    const own = await page.evaluate(() => ({
      edit: !!document.querySelector('.em-pop .edit'),
      del: !!document.querySelector('.em-pop .del'),
    }));
    await page.click('.em-pop .toggle');
    await page.waitForTimeout(400);
    const done = await page.evaluate(() => document.querySelectorAll('.em-box.done').length);
    await page.close();
    assert(own.edit && own.del, '自己的標記在視窗裡也要能編輯與刪除');
    assert(done === 1, '在視窗裡按「標成已處理」框要跟著變');
  });

  // 一捲動就關看似省事，但手機的慣性捲動會在點下去的當下就把它關掉——
  // 線上實測就是這樣：標記在畫面外，點擊前的自動捲動先把視窗關了。
  await test('捲動不會關掉留言視窗，它跟著那個框走', async () => {
    const page = await fresh(browser, { user: null, seed: [seedMark({ id: 'a' })] });
    await page.waitForSelector('.em-tag');
    await page.click('.em-tag');
    await page.waitForSelector('.em-pop.show');
    const before = await page.evaluate(() => {
      const pop = document.querySelector('.em-pop').getBoundingClientRect();
      const box = document.querySelector('.em-box').getBoundingClientRect();
      return { gapY: Math.round(pop.top - box.top), gapX: Math.round(pop.left - box.left) };
    });
    await page.evaluate(() => window.scrollBy(0, 120));
    await page.waitForTimeout(400);
    const after = await page.evaluate(() => {
      const el = document.querySelector('.em-pop');
      if (!el.classList.contains('show')) return { closed: true };
      const pop = el.getBoundingClientRect();
      const box = document.querySelector('.em-box').getBoundingClientRect();
      return { closed: false, gapY: Math.round(pop.top - box.top), gapX: Math.round(pop.left - box.left) };
    });
    await page.close();
    assert(!after.closed, '捲動不該關掉視窗');
    assert(Math.abs(after.gapY - before.gapY) <= 2 && Math.abs(after.gapX - before.gapX) <= 2,
      `視窗要跟著框走，捲動前後的相對位置應不變（before ${JSON.stringify(before)} after ${JSON.stringify(after)}）`);
  });

  // 捲動的不是整個網頁、而是頁面裡的一格（投影片 deck、側邊欄、modal 都是這樣）時，
  // scroll 事件不會冒泡到 window。只在 window 上聽的話，內容跑了、框還停在原地——
  // 2026-09-25 秋冬星空 deck 實測：內容上移 480px，框一動不動。
  await test('頁面裡某一格在捲（不是整頁）時，框也要跟著內容走', async () => {
    const page = await fresh(browser, { user: null });
    await page.evaluate(() => {
      const wrap = document.createElement('div');
      wrap.id = 'nested-scroller';
      wrap.style.cssText = 'height:220px;overflow:auto;border:1px solid #ccc';
      wrap.innerHTML = '<div style="height:60px"></div>'
        + '<button class="app" id="nested-target">捲動區裡的按鈕</button>'
        + '<div style="height:800px"></div>';
      document.body.prepend(wrap);
    });
    await markOn(page, '#nested-target', '捲動區裡的標記');
    await page.click('.em-fab').catch(() => {});
    await page.waitForTimeout(200);
    const gap = () => page.evaluate(() => {
      const box = document.querySelector('.em-box').getBoundingClientRect();
      const el = document.querySelector('#nested-target').getBoundingClientRect();
      return Math.round(box.top - el.top);
    });
    const before = await gap();
    await page.evaluate(() => { document.getElementById('nested-scroller').scrollTop = 120; });
    await page.waitForTimeout(400);
    const after = await gap();
    await page.close();
    assert(Math.abs(after - before) <= 2,
      `框要跟著捲動區裡的內容走，框與目標的垂直距離應不變（捲前 ${before}px，捲後 ${after}px）`);
  });

  // capture 聽捲動會連工具自己的 UI 一起收到。若那也觸發整份重畫，清單會被重建，
  // 使用者正在編輯的那一列連同打到一半的字與焦點一起消失——不會報錯，只是字不見了。
  const ownMarks = (n) => Array.from({ length: n }, (_, i) => seedMark({
    id: `own-${i}`, body: `第 ${i} 則`, authorUid: USER.uid, authorName: 'Mina',
  }));
  const editState = (page) => page.evaluate(() => {
    const ta = document.querySelector('.em-edit');
    return { editing: !!ta, value: ta?.value, focused: !!ta && document.activeElement === ta };
  });

  await test('編輯到一半捲動紀錄清單 → 打到一半的字與焦點都還在', async () => {
    const page = await fresh(browser, { seed: ownMarks(30), init: { auth: 'google' } });
    await page.click('.em-tab');
    await page.locator('.em-row .em-acts .edit').first().click();
    await page.waitForSelector('.em-edit');
    await page.fill('.em-edit', '打到一半的修改');
    const b = await page.locator('.em-list').boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    for (let i = 0; i < 3; i++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(60); }
    await page.waitForTimeout(300);
    const r = { ...(await editState(page)),
      scrollTop: await page.evaluate(() => document.querySelector('.em-list').scrollTop) };
    await page.close();
    assert(r.scrollTop > 0, `清單要真的有捲動到，這條才有測到東西（scrollTop ${r.scrollTop}）`);
    assert(r.editing && r.value === '打到一半的修改', `捲清單不該把編輯框清掉，實際 ${JSON.stringify(r)}`);
    assert(r.focused, `捲清單不該把焦點弄丟，實際 ${JSON.stringify(r)}`);
  });

  await test('編輯框裡打字打到它自己捲動 → 內容與焦點都還在', async () => {
    const page = await fresh(browser, { seed: ownMarks(3), init: { auth: 'google' } });
    await page.click('.em-tab');
    await page.locator('.em-row .em-acts .edit').first().click();
    await page.waitForSelector('.em-edit');
    await page.focus('.em-edit');
    await page.keyboard.type('一行\n'.repeat(15), { delay: 5 });
    await page.waitForTimeout(300);
    const r = { ...(await editState(page)),
      scrollTop: await page.evaluate(() => document.querySelector('.em-edit')?.scrollTop ?? -1) };
    await page.close();
    assert(r.editing && r.value?.startsWith('第 0 則一行'), `打字途中編輯框不該被重建，實際 ${JSON.stringify(r)}`);
    assert(r.scrollTop > 0, `編輯框要真的捲動過，這條才有測到東西（scrollTop ${r.scrollTop}）`);
    assert(r.focused, `打字途中焦點不該跑掉，實際 ${JSON.stringify(r)}`);
  });

  // 巢狀捲動的事件一幀可以來好幾個（不同捲動區各一個）。每個都整份重畫的話，
  // 清單重建＋每則 getBoundingClientRect 強制排版，一幀做好幾遍。
  await test('巢狀捲動連捲 60 次：不整份重畫，框的重新定位一幀最多一次', async () => {
    const page = await fresh(browser, { user: null });
    await page.evaluate(() => {
      const make = (id, inner) => {
        const wrap = document.createElement('div');
        wrap.id = id;
        wrap.style.cssText = 'height:160px;overflow:auto;border:1px solid #ccc';
        wrap.innerHTML = `<div style="height:40px"></div>${inner}<div style="height:2000px"></div>`;
        document.body.prepend(wrap);
      };
      make('other-scroller', '<p>另一格</p>');
      make('nested-scroller', '<button class="app" id="nested-target">捲動區裡的按鈕</button>');
    });
    await markOn(page, '#nested-target', '捲動區裡的標記');
    await page.click('.em-fab').catch(() => {});
    await page.waitForTimeout(200);
    const r = await page.evaluate(async () => {
      const nested = document.getElementById('nested-scroller');
      const other = document.getElementById('other-scroller');
      const target = document.getElementById('nested-target');
      let renders = 0, listRebuilds = 0, boxStyleWrites = 0, scrollEvents = 0, frames = 0, measures = 0;
      // 數被標記那個元素被量了幾次（getBoundingClientRect 會強制排版），代表排版成本
      const realRect = Element.prototype.getBoundingClientRect;
      Element.prototype.getBoundingClientRect = function () { if (this === target) measures++; return realRect.call(this); };
      const mo = new MutationObserver((recs) => {
        for (const rec of recs) {
          if (rec.type === 'attributes' && rec.target.classList?.contains('em-box')) boxStyleWrites++;
          for (const n of rec.removedNodes) {
            if (n.nodeType !== 1) continue;
            if (n.classList.contains('em-box')) renders++;
            if (rec.target.classList?.contains('em-list')) listRebuilds++;
          }
        }
      });
      mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
      const count = () => { scrollEvents++; };
      addEventListener('scroll', count, { capture: true, passive: true });
      const frame = () => new Promise(res => requestAnimationFrame(() => { frames++; res(); }));
      const gap = () => Math.round(document.querySelector('.em-box').getBoundingClientRect().top
        - target.getBoundingClientRect().top);
      const gapBefore = gap();
      measures = 0;
      for (let i = 1; i <= 60; i++) {
        nested.scrollTop = i * 3;
        other.scrollTop = i * 3;
        await frame();
      }
      await frame(); await frame();
      await new Promise(res => setTimeout(res, 50));
      mo.disconnect();
      Element.prototype.getBoundingClientRect = realRect;
      removeEventListener('scroll', count, { capture: true });
      // 值沒變的 style 寫入不產生紀錄，所以這是「框真的被挪動」的次數
      return { renders, listRebuilds, boxStyleWrites, measures, scrollEvents, frames,
        gapBefore, gapAfter: gap() };
    });
    await page.close();
    console.log('     ', JSON.stringify(r));
    assert(r.scrollEvents >= 100, `要真的有一幀多個捲動事件，這條才有測到節流（實際 ${r.scrollEvents}）`);
    assert(r.renders === 0 && r.listRebuilds === 0, `捲動只該挪框，不該整份重畫或重建清單，實際 ${JSON.stringify(r)}`);
    assert(r.boxStyleWrites <= r.frames, `框的重新定位一幀最多一次，實際 ${r.boxStyleWrites} 次／${r.frames} 幀`);
    // 每次挪框量兩次：placeBox 一次、對齊簽章一次。沒節流時是「每個捲動事件」各兩次以上
    assert(r.measures <= 2 * r.frames, `排版量測應受每幀節流限制，實際量了 ${r.measures} 次／${r.frames} 幀`);
    assert(Math.abs(r.gapAfter - r.gapBefore) <= 2, `框仍要跟著內容走，實際 ${JSON.stringify(r)}`);
  });

  // 捲動時只挪框，前提是「有哪幾則畫得出來」沒變。頁面自己的捲動處理若順手讓被標記的
  // 元素出現（捲到才展開），那則要補畫上去；不然它永遠沒有框，抽屜還說它「在看不到的地方」。
  const revealOnScroll = async (page) => {
    const r = await page.evaluate(() => ({
      boxes: [...document.querySelectorAll('.em-box')].map(b => b.dataset.markId).sort(),
      lateVisible: document.getElementById('late').getClientRects().length > 0,
      hiddenNote: [...document.querySelectorAll('.em-note')].some(n => /看不到的地方/.test(n.textContent)),
    }));
    return r;
  };
  const lateMarks = [seedMark({ id: 'v' }), seedMark({ id: 'late', selector: '#late', body: '捲到才出現的' })];

  await test('頁面裡一格捲動時讓被標記的元素出現 → 那則要補畫框', async () => {
    const page = await fresh(browser, { user: null, seed: lateMarks });
    await page.evaluate(() => {
      const w = document.createElement('div');
      w.id = 'reveal-scroller';
      w.style.cssText = 'height:200px;overflow:auto';
      w.innerHTML = '<div style="height:40px"></div><button id="late" hidden>捲到才出現</button><div style="height:900px"></div>';
      document.body.prepend(w);
      w.addEventListener('scroll', () => { if (w.scrollTop > 30) document.getElementById('late').hidden = false; });
    });
    await page.waitForTimeout(400);
    const before = await revealOnScroll(page);
    await page.evaluate(() => { document.getElementById('reveal-scroller').scrollTop = 50; });
    await page.waitForTimeout(600);
    const after = await revealOnScroll(page);
    await page.close();
    assert(!before.lateVisible && before.boxes.join() === 'v', `前置：一開始只該有 1 個框，實際 ${JSON.stringify(before)}`);
    assert(after.lateVisible, '前置：捲動後元素要真的出現，這條才有測到東西');
    assert(after.boxes.join() === 'late,v', `出現的那則要補畫框，實際 ${JSON.stringify(after)}`);
    assert(!after.hiddenNote, `已經畫出來了，抽屜不該再說它在看不到的地方，實際 ${JSON.stringify(after)}`);
  });

  await test('整頁捲動時讓被標記的元素出現 → 那則要補畫框', async () => {
    const page = await fresh(browser, { user: null, seed: lateMarks });
    await page.evaluate(() => {
      const b = document.createElement('button');
      b.id = 'late'; b.hidden = true; b.textContent = '捲到才出現';
      document.querySelector('main').append(b);
      const pad = document.createElement('div');
      pad.style.height = '2000px';
      document.body.append(pad);
      addEventListener('scroll', () => { if (scrollY > 30) document.getElementById('late').hidden = false; });
    });
    await page.waitForTimeout(400);
    const before = await revealOnScroll(page);
    await page.evaluate(() => { window.scrollTo(0, 50); });
    await page.waitForTimeout(600);
    const after = await revealOnScroll(page);
    await page.close();
    assert(!before.lateVisible && before.boxes.join() === 'v', `前置：一開始只該有 1 個框，實際 ${JSON.stringify(before)}`);
    assert(after.lateVisible, '前置：捲動後元素要真的出現，這條才有測到東西');
    assert(after.boxes.join() === 'late,v', `出現的那則要補畫框，實際 ${JSON.stringify(after)}`);
    assert(!after.hiddenNote, `已經畫出來了，抽屜不該再說它在看不到的地方，實際 ${JSON.stringify(after)}`);
  });

  await test('視窗顯示中的那則被刪掉 → 視窗收起來', async () => {
    const page = await fresh(browser, { user: null });
    await markOn(page, '#btn-step', '刪掉之後視窗要消失');
    await page.click('.em-tag');
    await page.waitForSelector('.em-pop.show');
    await page.click('.em-pop .del');
    await page.click('.del-yes');
    await page.waitForTimeout(500);
    const shown = await page.evaluate(() => document.querySelector('.em-pop').classList.contains('show'));
    await page.close();
    assert(!shown, '那則都刪了，視窗不該還停在畫面上說著不存在的東西');
  });

  await test('點視窗以外的地方就收起來', async () => {
    const page = await fresh(browser, { user: null, seed: [seedMark({ id: 'a' })] });
    await page.waitForSelector('.em-tag');
    await page.click('.em-tag');
    await page.waitForSelector('.em-pop.show');
    await page.mouse.click(20, 400);              // 點頁面空白處
    await page.waitForTimeout(300);
    const shown = await page.evaluate(() => document.querySelector('.em-pop').classList.contains('show'));
    await page.close();
    assert(!shown, '點別處應該收起來');
  });

  // 先前具名模式的按鈕跟匿名版一樣寫「給回饋」，「按下去會跳登入」只寫在 title 裡——
  // 手機上看不到 tooltip，使用者的感受就是「沒有看到 Google 登入」。
  await test('具名模式未登入時，按鈕自己說得出來要登入', async () => {
    const page = await fresh(browser, { user: null, init: { auth: 'google' } });
    const before = await page.evaluate(() => document.querySelector('.em-fab').textContent);
    assert(/登入/.test(before), `未登入時按鈕要寫明要登入，實際「${before}」`);

    await page.evaluate(() => window.__fb.__setUser({ uid: 'u1', email: 'm@t.local', displayName: 'Mina' }));
    await page.waitForTimeout(300);
    const after = await page.evaluate(() => ({
      text: document.querySelector('.em-fab').textContent,
      title: document.querySelector('.em-fab').title,
      toast: document.querySelector('.em-toast')?.textContent,
    }));
    await page.close();
    assert(!/登入/.test(after.text), `登入後就不該再寫要登入，實際「${after.text}」`);
    assert(/Mina/.test(after.title), `登入後要看得出是誰，實際「${after.title}」`);
    assert(after.toast && /Mina/.test(after.toast), `登入成功要說一聲，實際「${after.toast}」`);
  });

  await test('匿名模式的按鈕不提登入（因為根本不需要）', async () => {
    const page = await fresh(browser, { user: null });
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => ({
      text: document.querySelector('.em-fab').textContent,
      title: document.querySelector('.em-fab').title,
    }));
    await page.close();
    assert(!/登入/.test(r.text), `匿名模式不該提登入，實際「${r.text}」`);
    assert(/不需要登入/.test(r.title), `提示要說明不必登入，實際「${r.title}」`);
  });

  // 使用者回報「有個標記一直讓螢幕變小」：抽屜用 transform 推到畫面外，
  // 但仍佔著水平捲動空間，於是手機把整頁縮小以容納那 310px。
  // 這條在手機尺寸下驗「工具不准把頁面撐寬」。
  await test('手機尺寸下，標記工具不會把頁面撐寬', async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true });
    await page.goto(`http://localhost:${PORT}/test/e2e/element-markup.harness.html`);
    await page.waitForFunction(() => window.__emTest && window.__emTest.ready);
    const baseline = await page.evaluate(() => document.documentElement.scrollWidth);
    await page.evaluate(() => {
      const fb = window.__emTest.createMockFirebase({ user: null, comments: [] });
      window.__fb = fb;
      return window.__emTest.init(fb);
    });
    await page.waitForTimeout(500);
    const closed = await page.evaluate(() => document.documentElement.scrollWidth);

    await page.click('.em-tab');                       // 打開抽屜
    await page.waitForTimeout(400);
    const opened = await page.evaluate(() => document.documentElement.scrollWidth);
    await page.close();

    assert(closed <= baseline + 1,
      `掛上工具後頁面就被撐寬了：掛之前 ${baseline}px → 掛之後 ${closed}px`);
    assert(opened <= baseline + 1,
      `抽屜打開時把頁面撐寬了：${baseline}px → ${opened}px（抽屜寬 310px，正好是被撐出來的量）`);
  });

  await test('留言視窗不會把頁面撐寬（手機尺寸）', async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true });
    await page.goto(`http://localhost:${PORT}/test/e2e/element-markup.harness.html`);
    await page.waitForFunction(() => window.__emTest && window.__emTest.ready);
    const baseline = await page.evaluate(() => document.documentElement.scrollWidth);
    await page.evaluate((seed) => {
      const fb = window.__emTest.createMockFirebase({ user: null, comments: [seed] });
      window.__fb = fb;
      return window.__emTest.init(fb);
    }, seedMark({ id: 'a' }));
    await page.waitForSelector('.em-tag', { timeout: 4000 });
    await page.click('.em-tag');
    await page.waitForSelector('.em-pop.show');
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    const popRight = await page.evaluate(() =>
      Math.round(document.querySelector('.em-pop').getBoundingClientRect().right));
    await page.close();
    assert(w <= baseline + 1, `留言視窗把頁面撐寬了：${baseline}px → ${w}px`);
    assert(popRight <= 390 + 1, `留言視窗跑出畫面右邊：right=${popRight}`);
  });

  // 使用者回報「登入版完全沒動靜」：手機瀏覽器把 signInWithPopup 當彈出廣告擋掉，
  // 而且擋掉時未必丟得出錯誤，所以畫面上什麼都不會發生。
  await test('手機走整頁跳轉登入，不用會被擋掉的彈窗', async () => {
    const page = await browser.newPage({
      viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
    });
    await page.goto(`http://localhost:${PORT}/test/e2e/element-markup.harness.html`);
    await page.waitForFunction(() => window.__emTest && window.__emTest.ready);
    await page.evaluate(() => {
      const fb = window.__emTest.createMockFirebase({ user: null, comments: [] });
      window.__fb = fb;
      // authDomain 設成同源：跨網域的情況另有一條測試（那種組合本來就不該跳轉）
      return window.__emTest.init(fb, { auth: 'google', firebaseConfig: { authDomain: location.hostname, projectId: 'x' } });
    });
    await page.waitForTimeout(300);
    await page.click('.em-fab');
    await page.waitForTimeout(500);
    const calls = await page.evaluate(() => window.__fb.__authCalls());
    await page.close();
    assert(calls.redirect === 1, `手機應走 redirect，實際 redirect=${calls.redirect} popup=${calls.popup}`);
    assert(calls.popup === 0, '手機不該用 popup——會被擋掉而且沒有錯誤訊息');
  });

  await test('桌機用彈窗；彈窗被擋時退回整頁跳轉', async () => {
    const page = await fresh(browser, { user: null, init: { auth: 'google' } });
    await page.click('.em-fab');
    await page.waitForTimeout(400);
    const normal = await page.evaluate(() => window.__fb.__authCalls());
    assert(normal.popup === 1 && normal.redirect === 0, `桌機該用彈窗，實際 ${JSON.stringify(normal)}`);

    // 讓彈窗失敗，看有沒有退回 redirect
    const page2 = await fresh(browser, { user: null, init: { auth: 'google' } });
    await page2.evaluate(() => {
      const fb = window.__fb;
      fb.signInWithPopup = async () => { const e = new Error('blocked'); e.code = 'auth/popup-blocked'; throw e; };
    });
    await page2.click('.em-fab');
    await page2.waitForTimeout(500);
    const fallback = await page2.evaluate(() => window.__fb.__authCalls());
    await page.close(); await page2.close();
    assert(fallback.redirect === 1, `彈窗被擋時要退回整頁跳轉，實際 ${JSON.stringify(fallback)}`);
  });

  // 使用者回報「Google 登入後沒辦法出現回饋按鈕」：按下去時按鈕被設成 disabled，
  // 若跳轉沒真的發生（被擋、失敗、環境不支援），那行「解除 disabled」永遠不會執行，
  // 按鈕就卡在灰色不能按——看起來像按鈕壞了，畫面上卻沒有任何原因。
  await test('登入沒成功時，按鈕不會卡在不能按的狀態', async () => {
    const page = await fresh(browser, { user: null, init: { auth: 'google' } });
    await page.evaluate(() => {
      window.__fb.signInWithPopup = async () => { const e = new Error('boom'); e.code = 'auth/internal-error'; throw e; };
      window.__fb.signInWithRedirect = async () => { throw new Error('redirect 也失敗'); };
    });
    await page.click('.em-fab');
    await page.waitForTimeout(600);
    const r = await page.evaluate(() => ({
      disabled: document.querySelector('.em-fab').disabled,
      marking: document.body.classList.contains('em-marking'),
    }));
    await page.close();
    assert(!r.disabled, '登入失敗後按鈕必須能再按——卡在 disabled 等於按鈕壞了');
    assert(!r.marking, '沒登入成功就不該進標記模式');
  });

  await test('掛不起來時畫面上要說一句，而不是靜靜消失', async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 780 } });
    await page.goto(`http://localhost:${PORT}/test/e2e/element-markup.harness.html`);
    await page.waitForFunction(() => window.__emTest && window.__emTest.ready);
    await page.evaluate(() => window.__emTest.init(null, { projectId: '' }));  // 缺 projectId → 一定失敗
    await page.waitForTimeout(400);
    const r = await page.evaluate(() => ({
      fail: !!document.querySelector('.em-fail'),
      text: document.querySelector('.em-fail')?.textContent || '',
    }));
    await page.close();
    assert(r.fail, '初始化失敗時畫面上要看得到，不能只印 console');
    assert(/projectId/.test(r.text), `訊息要說得出原因，實際「${r.text}」`);
  });

  // Firebase 官方已知限制：authDomain 與 app 不同源時，擋跨站儲存的瀏覽器
  // （Safari 16.1+／Chrome 115+）會把使用者導回但沒登入，而且沒有任何錯誤。
  // 症狀是「登入兩次還是沒登入」。明知會失敗就不要讓人白跳一趟。
  await test('手機＋跨網域 authDomain：不跳轉，直接說明並指回匿名模式', async () => {
    const page = await browser.newPage({
      viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
    });
    await page.goto(`http://localhost:${PORT}/test/e2e/element-markup.harness.html`);
    await page.waitForFunction(() => window.__emTest && window.__emTest.ready);
    await page.evaluate(() => {
      const fb = window.__emTest.createMockFirebase({ user: null, comments: [] });
      window.__fb = fb;
      return window.__emTest.init(fb, {
        auth: 'google',
        firebaseConfig: { authDomain: 'someone-else.firebaseapp.com', projectId: 'x' },
      });
    });
    await page.waitForTimeout(300);
    await page.click('.em-fab');
    await page.waitForTimeout(600);
    const r = await page.evaluate(() => ({
      calls: window.__fb.__authCalls(),
      toast: document.querySelector('.em-toast')?.textContent || '',
      disabled: document.querySelector('.em-fab').disabled,
    }));
    await page.close();
    assert(r.calls.redirect === 0, `明知會失敗就不該跳轉，實際 redirect=${r.calls.redirect}`);
    assert(/登不進去|不需登入/.test(r.toast), `要說明為什麼，實際「${r.toast}」`);
    assert(!r.disabled, '按鈕不能卡在不可按');
  });

  await test('同源 authDomain 時照常跳轉登入', async () => {
    const page = await browser.newPage({
      viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
    });
    await page.goto(`http://localhost:${PORT}/test/e2e/element-markup.harness.html`);
    await page.waitForFunction(() => window.__emTest && window.__emTest.ready);
    await page.evaluate(() => {
      const fb = window.__emTest.createMockFirebase({ user: null, comments: [] });
      window.__fb = fb;
      return window.__emTest.init(fb, {
        auth: 'google',
        firebaseConfig: { authDomain: location.hostname, projectId: 'x' },
      });
    });
    await page.waitForTimeout(300);
    await page.click('.em-fab');
    await page.waitForTimeout(600);
    const calls = await page.evaluate(() => window.__fb.__authCalls());
    await page.close();
    assert(calls.redirect === 1, `同源時該正常跳轉，實際 ${JSON.stringify(calls)}`);
  });

  // CDN 是公開的：改檔名不能弄壞已經照舊網址掛上去的頁面。
  await test('舊路徑 element-markup.js 仍然可用（相容轉接沒斷）', async () => {
    const page = await browser.newPage({ viewport: { width: 900, height: 760 } });
    await page.goto(`http://localhost:${PORT}/test/e2e/element-markup.harness.html`);
    const r = await page.evaluate(async () => {
      const oldPath = await import('/src/element-markup.js');
      const newPath = await import('/src/user-feedback-markup.js');
      return {
        oldHasInit: typeof oldPath.initElementMarkup === 'function',
        sameFunction: oldPath.initElementMarkup === newPath.initElementMarkup,
      };
    });
    await page.close();
    assert(r.oldHasInit, '舊路徑仍要 export 得出 initElementMarkup');
    assert(r.sameFunction, '舊路徑該轉接到同一個實作，不是複製一份');
  });

  await test('回覆／子留言不會被畫成獨立的框', async () => {
    const page = await fresh(browser, {
      seed: [seedMark({ id: 'a' }), seedMark({ id: 'r', parentId: 'a', body: '我也覺得' })],
    });
    await page.waitForSelector('.em-box');
    const n = await page.evaluate(() => document.querySelectorAll('.em-box').length);
    await page.close();
    assert(n === 1, `有 parentId 的是討論串回覆，不該自成一個框，實際 ${n}`);
  });

  // ── 版面變動時的重新定位 ─────────────────────────────────────────────────────
  // 標記框是絕對座標，元素一移動它就指著別的東西，而且不會報錯。以下四條各守一個缺口。

  await test('頁面抖動（狂改 class/style）一次都不重畫——重繪風暴守門', async () => {
    const page = await fresh(browser, { seed: [seedMark()] });
    await page.waitForSelector('.em-box', { timeout: 3000 });
    const renders = await page.evaluate(async () => {
      // 數「重畫了幾次」：render() 會先移除所有 .em-box 再重建，數移除次數就是重畫次數。
      let count = 0;
      const mo = new MutationObserver((recs) => {
        for (const r of recs) for (const n of r.removedNodes) {
          if (n.nodeType === 1 && n.classList && n.classList.contains('em-box')) count++;
        }
      });
      mo.observe(document.body, { childList: true });
      const target = document.getElementById('title');
      for (let i = 0; i < 120; i++) {
        target.classList.toggle('jitter');            // 不存在的 class：不改版面，只製造 mutation
        target.style.color = i % 2 ? 'red' : 'blue';  // 顏色不影響任何元素的矩形
      }
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      await new Promise(r => setTimeout(r, 300));
      mo.disconnect();
      return count;
    });
    await page.close();
    assert(renders === 0, `位置沒變就不該重畫，實際重畫 ${renders} 次（沒有這道閘門會變成正回饋重繪風暴）`);
  });

  await test('元素被推走 → 框跟著移動到新位置', async () => {
    const page = await fresh(browser, { seed: [seedMark()] });
    await page.waitForSelector('.em-box', { timeout: 3000 });
    const r = await page.evaluate(async () => {
      const before = document.querySelector('.em-box').getBoundingClientRect().top;
      const spacer = document.createElement('div');
      spacer.style.height = '200px';
      document.querySelector('main').prepend(spacer);   // 在被標記元素上方插入一段
      await new Promise(res => setTimeout(res, 400));
      return {
        before,
        boxTop: document.querySelector('.em-box').getBoundingClientRect().top,
        targetTop: document.getElementById('btn-step').getBoundingClientRect().top,
      };
    });
    await page.close();
    assert(r.boxTop - r.before > 150, `插入 200px 後框應往下移，實際從 ${r.before} 到 ${r.boxTop}`);
    assert(Math.abs(r.boxTop - r.targetTop) < 6,
      `框要重新貼上元素（元素在 ${r.targetTop}），實際 ${r.boxTop}`);
  });

  await test('切到別的分頁 → 藏起來那一區的框收掉，不留 4px 紅點', async () => {
    const page = await fresh(browser, {
      seed: [seedMark({ id: 'a' }), seedMark({ id: 'b', selector: '#size-014' })],
    });
    await page.waitForSelector('.em-box', { timeout: 3000 });
    const r = await page.evaluate(async () => {
      const before = document.querySelectorAll('.em-box').length;
      document.getElementById('btn-step').closest('.card').style.display = 'none';
      await new Promise(res => setTimeout(res, 400));
      const boxes = [...document.querySelectorAll('.em-box')];
      return { before, after: boxes.length, ids: boxes.map(b => b.dataset.markId) };
    });
    await page.close();
    assert(r.before === 2, `先要有兩個框，實際 ${r.before}`);
    assert(r.after === 1 && r.ids[0] === 'b',
      `藏起來的那則不該再畫框（0×0 會變成左上角的紅點），實際剩 ${JSON.stringify(r.ids)}`);
  });

  /** pushState/replaceState 都不發 popstate，沒攔截就等於「換頁了但標記層不知道」。 */
  const routeSeed = [
    seedMark({ id: 'a', screenId: '/page-a', selector: '#btn-step', body: 'A 頁的標記' }),
    seedMark({ id: 'b', screenId: '/page-b', selector: '#size-014', body: 'B 頁的標記' }),
  ];
  const boxIds = (page) => page.evaluate(() =>
    [...document.querySelectorAll('.em-box')].map(b => b.dataset.markId));

  await test('pushState 換頁 → 標記層換成新頁的資料（舊頁的消失）', async () => {
    const page = await fresh(browser, { seed: routeSeed, pageFromLocation: true });
    await page.evaluate(() => history.pushState({}, '', '/page-a'));
    await page.waitForTimeout(300);
    const onA = await boxIds(page);
    await page.evaluate(() => history.pushState({}, '', '/page-b'));
    await page.waitForTimeout(300);
    const onB = await boxIds(page);
    await page.close();
    assert(onA.length === 1 && onA[0] === 'a', `/page-a 應只剩 A 的框，實際 ${JSON.stringify(onA)}`);
    assert(onB.length === 1 && onB[0] === 'b', `/page-b 應換成 B 的框，實際 ${JSON.stringify(onB)}`);
  });

  await test('replaceState 換頁 → 標記層一樣要跟著換', async () => {
    const page = await fresh(browser, { seed: routeSeed, pageFromLocation: true });
    await page.evaluate(() => history.replaceState({}, '', '/page-a'));
    await page.waitForTimeout(300);
    const onA = await boxIds(page);
    await page.evaluate(() => history.replaceState({}, '', '/page-b'));
    await page.waitForTimeout(300);
    const onB = await boxIds(page);
    await page.close();
    assert(onA.length === 1 && onA[0] === 'a', `/page-a 應只剩 A 的框，實際 ${JSON.stringify(onA)}`);
    assert(onB.length === 1 && onB[0] === 'b', `/page-b 應換成 B 的框，實際 ${JSON.stringify(onB)}`);
  });

  await test('history 攔截只裝一次，且原本的 pushState 行為照樣跑到', async () => {
    const page = await fresh(browser, { seed: [], pageFromLocation: true });
    const r = await page.evaluate(async () => {
      let events = 0;
      addEventListener('em:locationchange', () => { events++; });
      // 再掛一份元件：可重入的話不該疊出第二層 patch（一次 pushState 只發一個事件）
      await window.__emTest.init(window.__fb, { projectId: 'e2e-2' });
      history.pushState({}, '', '/patch-check');
      return { events, url: location.pathname };
    });
    await page.close();
    assert(r.url === '/patch-check', `原生行為要保留（網址該真的變），實際 ${r.url}`);
    assert(r.events === 1, `一次 pushState 只該發一個事件（重複 patch 會變 ${r.events} 個）`);
  });

  // class 一改只發**一次** mutation。若那個 class 觸發的是 300～500ms 的 CSS transition，
  // 只在下一幀量一次的話，框會定格在動畫剛開始的地方——元素繼續走到最終位置，
  // 而之後沒有任何觸發點會再修正它。使用者看到的是「框停在半路上」，沒有任何錯誤。
  await test('CSS transition 推移元素 → 動畫結束後框仍貼齊（不是定格在動畫初段）', async () => {
    const page = await fresh(browser, { seed: [seedMark()] });
    await page.waitForSelector('.em-box', { timeout: 3000 });
    const r = await page.evaluate(async () => {
      const spacer = document.createElement('div');
      spacer.style.cssText = 'height:0;transition:height .4s linear';
      document.querySelector('main').prepend(spacer);
      await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));
      const settled = document.querySelector('.em-box').getBoundingClientRect().top;
      spacer.style.height = '200px';                     // 400ms 的 transition 開始
      await new Promise(res => setTimeout(res, 900));    // 動畫早就結束了
      return {
        settled,
        boxTop: document.querySelector('.em-box').getBoundingClientRect().top,
        targetTop: document.getElementById('btn-step').getBoundingClientRect().top,
      };
    });
    await page.close();
    assert(r.targetTop - r.settled > 150, `前提檢查：元素應真的被推下 200px，實際 ${r.targetTop - r.settled}`);
    assert(Math.abs(r.boxTop - r.targetTop) < 6,
      `動畫結束後框要對齊最終位置（元素在 ${r.targetTop}），實際 ${r.boxTop}`
      + `（差 ${Math.round(r.boxTop - r.targetTop)}px＝定格在動畫初段）`);
  });

  /**
   * host 頁面把 history 凍住（或把 replaceState 設成不可寫）是合法的做法。
   * 那時我們只是少一個 SPA 導航的觸發點——不該讓整個回饋功能陣亡。
   */
  const initWithHistoryGuard = async (freezeScript, seed = []) => {
    const page = await browser.newPage({ viewport: { width: 900, height: 760 } });
    page.on('pageerror', e => console.log('     [pageerror]', e.message));
    await page.goto(`http://localhost:${PORT}/test/e2e/element-markup.harness.html`);
    await page.waitForFunction(() => window.__emTest && window.__emTest.ready);
    await page.evaluate(freezeScript);
    await page.evaluate((seed) => {
      const fb = window.__emTest.createMockFirebase({ user: null, comments: seed });
      window.__fb = fb;
      return window.__emTest.init(fb);
    }, seed);
    await page.waitForTimeout(400);
    return page;
  };

  await test('history 被凍結時元件照常掛起來（少一個觸發點 ≠ 整個功能不見）', async () => {
    const page = await initWithHistoryGuard(() => { Object.freeze(window.history); }, [seedMark()]);
    const r = await page.evaluate(() => ({
      fail: document.querySelector('.em-fail')?.textContent || '',
      fab: !!document.querySelector('.em-fab'),
      boxes: document.querySelectorAll('.em-box').length,
    }));
    await page.close();
    assert(!r.fail, `不該走初始化失敗，實際顯示「${r.fail}」`);
    assert(r.fab, '浮動按鈕要在');
    assert(r.boxes === 1, `標記照樣要畫出來，實際 ${r.boxes} 個框`);
  });

  await test('只有 replaceState 不可寫：pushState 照樣攔得到，且重複 init 不會包兩層', async () => {
    const page = await initWithHistoryGuard(() => {
      Object.defineProperty(window.history, 'replaceState', {
        value: window.history.replaceState, writable: false, configurable: true,
      });
    });
    const r = await page.evaluate(async () => {
      let events = 0;
      addEventListener('em:locationchange', () => { events++; });
      await window.__emTest.init(window.__fb, { projectId: 'e2e-2' });   // 第二份元件
      history.pushState({}, '', '/frozen-check');
      return {
        events, url: location.pathname,
        fail: document.querySelector('.em-fail')?.textContent || '',
      };
    });
    await page.close();
    assert(!r.fail, `replaceState patch 不了不該讓元件掛掉，實際「${r.fail}」`);
    assert(r.url === '/frozen-check', `原生 pushState 行為要保留，實際 ${r.url}`);
    assert(r.events === 1,
      `一次導航只該發一個事件（第一次 patch 沒設旗標的話 pushState 會被包第二層 → ${r.events} 個）`);
  });

  // 「畫不出來」有兩種原因，講成同一句會誣賴到好好的元件身上：
  // 切到別的分頁時，另一個分頁的標記是**看不到**，不是元件被改掉了。
  await test('看不到的區塊與已經改掉的元件，說法不一樣', async () => {
    const page = await fresh(browser, {
      seed: [
        seedMark({ id: 'shown', selector: '#size-014' }),
        seedMark({ id: 'hidden', selector: '#btn-step' }),
        seedMark({ id: 'gone', selector: '#long-gone' }),
      ],
    });
    await page.waitForSelector('.em-box', { timeout: 3000 });
    await page.click('.em-tab');
    const notes = await page.evaluate(async () => {
      document.getElementById('btn-step').closest('.card').style.display = 'none';
      await new Promise(res => setTimeout(res, 400));
      return {
        texts: [...document.querySelectorAll('.em-note')].map(n => n.textContent),
        boxes: document.querySelectorAll('.em-box').length,
      };
    });
    await page.close();
    assert(notes.boxes === 1, `只有一則畫得出來，實際 ${notes.boxes}`);
    const hiddenNote = notes.texts.find(t => /看不到/.test(t));
    const goneNote = notes.texts.find(t => /改掉/.test(t));
    assert(hiddenNote, `藏起來的那則要說「在目前看不到的區塊裡」，實際 ${JSON.stringify(notes.texts)}`);
    assert(goneNote, `找不到的那則要維持「已經改掉的元件」說法，實際 ${JSON.stringify(notes.texts)}`);
    assert(hiddenNote !== goneNote,
      '兩種狀態不能共用同一句話——藏起來的元件好好的，講成「已經改掉」是誣賴');
    assert(/1/.test(hiddenNote) && /1/.test(goneNote), `兩句各自要報自己的則數：${JSON.stringify(notes.texts)}`);
  });

  await test('兩種都是 0 時，一句補充說明都不顯示', async () => {
    const page = await fresh(browser, { seed: [seedMark()] });
    await page.waitForSelector('.em-box', { timeout: 3000 });
    await page.click('.em-tab');
    await page.waitForTimeout(300);
    const notes = await page.evaluate(() =>
      [...document.querySelectorAll('.em-note')].map(n => n.textContent));
    await page.close();
    assert(notes.length === 0, `全部畫得出來時不該有任何補充說明，實際 ${JSON.stringify(notes)}`);
  });

  // ── auth: 'host'（沿用頁面已經登入的人）─────────────────────────────────
  // 這一組驗的是三件會靜默做錯的事：偷偷退回匿名登入（uid 從此不穩定）、
  // 把還在還原中的身分判成沒登入、以及 app 名字沒對上（那是共用 session 的唯一機制）。
  const HOST_USER = { uid: 'g-jenny-uid', email: 'jenny@clinic.local', displayName: 'Jenny' };

  await test('host 模式：用頁面已登入的身分標記，且完全不自己發起登入', async () => {
    const page = await fresh(browser, { user: HOST_USER, init: { auth: 'host' } });
    await markOn(page, '#size-014', '沿用登入身分留的');
    const r = await page.evaluate(() => ({
      doc: window.__fb.__docs().find(d => d.body === '沿用登入身分留的'),
      calls: window.__fb.__authCalls(),
    }));
    await page.close();
    assert(r.doc, '沒存進去');
    assert(r.doc.authorUid === 'g-jenny-uid', `authorUid 應是頁面使用者，實際 ${r.doc.authorUid}`);
    assert(r.doc.authorName === 'Jenny', `authorName 應取自頁面使用者，實際 ${r.doc.authorName}`);
    assert(r.calls.anon === 0 && r.calls.popup === 0 && r.calls.redirect === 0,
      `host 模式不該發起任何登入，實際 ${JSON.stringify(r.calls)}`);
  });

  await test('host 模式的 app 名字沿用頁面的（session 就是靠這個共用的）', async () => {
    const page = await fresh(browser, { user: HOST_USER, init: { auth: 'host' } });
    const names = await page.evaluate(() => window.__fb.__state.apps.map(a => a.name));
    await page.close();
    assert(names.includes('[DEFAULT]'),
      `host 模式要用頁面的預設 app 名字才讀得到同一份登入狀態，實際 ${JSON.stringify(names)}`);
  });

  await test('預設（匿名）仍用自己的具名 app，不去碰頁面的預設 app', async () => {
    const page = await fresh(browser, { user: null });
    await page.waitForTimeout(200);
    const names = await page.evaluate(() => window.__fb.__state.apps.map(a => a.name));
    await page.close();
    assert(names.includes('element-markup:e2e') && !names.includes('[DEFAULT]'),
      `既有掛法的 app 名字不該被改動，實際 ${JSON.stringify(names)}`);
  });

  await test('host 模式頁面沒人登入：不進標記模式，並說清楚要先登入', async () => {
    const page = await fresh(browser, { user: null, init: { auth: 'host' } });
    await page.click('.em-fab');
    await page.waitForTimeout(400);
    const r = await page.evaluate(() => ({
      marking: document.body.classList.contains('em-marking'),
      toast: document.querySelector('.em-toast')?.textContent || '',
      calls: window.__fb.__authCalls(),
    }));
    await page.close();
    assert(!r.marking, '沒登入不該進入標記模式（點下去會存不進 authorUid）');
    assert(/登入/.test(r.toast), `要說明為什麼不能標，實際「${r.toast}」`);
    assert(r.calls.anon === 0 && r.calls.popup === 0 && r.calls.redirect === 0,
      `不該退回自己登入，實際 ${JSON.stringify(r.calls)}`);
  });

  await test('host 模式：身分晚一步還原（IndexedDB 是非同步的）也要標得成', async () => {
    // deferAuth：模擬「還原還沒完成」的空窗，第一次 auth 回呼要等 __setUser 才發生
    const page = await fresh(browser, { user: null, deferAuth: true, init: { auth: 'host' } });
    // 按鈕先按下去，登入狀態才落地——真實情況就是這個順序（頁面剛載入就按）
    const clicked = page.click('.em-fab');
    await page.waitForTimeout(100);
    await page.evaluate((u) => window.__fb.__setUser(u), HOST_USER);
    await clicked;
    await page.waitForTimeout(300);
    const marking = await page.evaluate(() => document.body.classList.contains('em-marking'));
    await page.close();
    assert(marking, '身分還原後應該要能進標記模式（等不到就會誤判成沒登入）');
  });

  // ── 失敗要看得見（讀取／改狀態）────────────────────────────────────────────
  //
  // 這三條守的是同一件事：後端拒絕時，畫面上要有一句人看得懂的話。
  // 讀取失敗尤其危險——讀不到的畫面跟「還沒標過」一模一樣，靜默的話使用者
  // 會以為自己沒留成，然後重標一次、或反覆問「有沒有人看到」。

  await test('讀不到標記時，畫面上要說話（不能只寫 console）', async () => {
    const page = await fresh(browser, { seed: [seedMark({ id: 'a' })] });
    const fired = await page.evaluate(() => window.__fb.__failReads());
    await page.waitForTimeout(300);
    const toast = await page.evaluate(() => document.querySelector('.em-toast')?.textContent || '');
    await page.close();
    assert(fired === 1, `onSnapshot 沒有收下錯誤回呼（觸發到 ${fired} 個訂閱），讀取失敗會整個靜默`);
    assert(toast !== '', '讀取失敗時畫面上完全沒有提示——使用者只會以為自己沒留成');
    // 「暫時讀不到你之前留的標記，重新整理看看。」——要說出讀不到，也要給下一步
    assert(/讀不到/.test(toast), `提示要說出「讀不到」，實際「${toast}」`);
    assert(/重新整理/.test(toast), `提示要給下一步（重新整理），實際「${toast}」`);
    // 給人看的話裡不能出現技術名詞：印 Firestore／rules／permission-denied
    // 對非工程師等於另一種形式的靜默。
    assert(!/Firestore|rules|permission|denied|Error/i.test(toast),
      `提示不該有技術錯誤訊息，實際「${toast}」`);
  });

  await test('讀取一直失敗時只說一次，換頁不會一直跳同一句', async () => {
    const page = await fresh(browser, { seed: [seedMark({ id: 'a' })] });
    await page.evaluate(() => window.__fb.__failReads());
    await page.waitForTimeout(200);
    await page.evaluate(() => { document.querySelectorAll('.em-toast').forEach((t) => { t.remove(); }); });
    await page.evaluate(() => window.__fb.__failReads());   // 第二次失敗
    await page.waitForTimeout(200);
    const again = await page.evaluate(() => document.querySelectorAll('.em-toast').length);
    await page.close();
    assert(again === 0, '同一段持續性的失敗只該說一次，跟著人一直跳就變成噪音');
  });

  await test('沒登入被規則擋下：不跳錯誤；登入後自動重讀，登出就收掉', async () => {
    const page = await fresh(browser, { user: null, init: { auth: 'google' }, seed: [seedMark({ id: 'a' })] });
    const read = () => page.evaluate(() => ({
      boxes: document.querySelectorAll('.em-box').length,
      toast: document.querySelector('.em-toast')?.textContent || '',
      subs: window.__fb.__state.snapListeners.size,
    }));
    // 真 SDK 被擋下後，那個訂閱就死了，之後不會再推資料。
    const deny = () => page.evaluate(() => {
      const fired = window.__fb.__failReads();
      window.__fb.__state.snapListeners.clear();
      return fired;
    });
    assert(await deny() === 1, '要有收下錯誤回呼的訂閱');
    await page.waitForTimeout(200);
    const out = await read();
    await page.evaluate((u) => window.__fb.__setUser(u), USER);
    await page.waitForTimeout(200);
    const signedIn = await read();
    await page.evaluate(() => { document.querySelectorAll('.em-toast').forEach((t) => { t.remove(); }); });
    await page.evaluate(() => window.__fb.__setUser(null));
    await deny();
    await page.waitForTimeout(200);
    const signedOut = await read();
    await page.close();
    assert(out.boxes === 0 && out.toast === '', `沒登入時應空白且不報錯：${JSON.stringify(out)}`);
    assert(signedIn.boxes === 1 && signedIn.subs === 1, `登入後要重讀：${JSON.stringify(signedIn)}`);
    assert(signedOut.boxes === 0 && signedOut.toast === '', `登出後要收掉：${JSON.stringify(signedOut)}`);
  });

  await test('「標成已處理」寫不進去時，畫面上要說話（不能按了沒反應）', async () => {
    const page = await fresh(browser, { seed: [seedMark({ id: 'a' })], init: { auth: 'google' } });
    await page.evaluate(() => window.__fb.__failWrites());
    await page.click('.em-tab');
    await page.waitForSelector('.em-row .toggle');
    // 具名模式登入時自己會跳一句「已登入：…」，先清掉，免得驗到的是那一句
    await page.evaluate(() => { document.querySelectorAll('.em-toast').forEach((t) => { t.remove(); }); });
    await page.click('.em-row .toggle');
    await page.waitForTimeout(350);
    const r = await page.evaluate(() => ({
      toast: document.querySelector('.em-toast')?.textContent || '',
      done: document.querySelectorAll('.em-box.done').length,
      resolved: window.__fb.__docs().find(d => d.id === 'a')?.resolved,
    }));
    await page.close();
    assert(r.toast !== '', '寫不進去時畫面上沒有任何提示——使用者只會覺得按了沒反應而一直按');
    assert(/改不動/.test(r.toast), `用字要跟編輯失敗一致（改不動），實際「${r.toast}」`);
    assert(r.done === 0 && r.resolved === false, '寫失敗時不該假裝已處理——那個框會說謊');
  });

  await browser.close();
  server.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
