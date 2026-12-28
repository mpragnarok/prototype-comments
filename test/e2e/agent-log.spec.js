// test/e2e/agent-log.spec.js — AI 訊息紀錄：框號、紀錄分頁、框旁的話、已處理綠勾、狀態列
//
//   node test/e2e/agent-log.spec.js
//
// 這些全是「consumer 呼叫 api.setAgentLog 之後才出現」的介面；沒呼叫的 consumer 行為不變（第一條就在守這個）。
import { chromium } from 'playwright';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]);
  if (rel === '/agent-endpoint') {
    req.resume();
    req.on('end', () => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{"ok":true,"listening":true}'); });
    return;
  }
  const p = path.join(ROOT, rel);
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end('nf'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});

let pass = 0, fail = 0;
async function test(name, fn) {
  try { await fn(); console.log('  ✓', name); pass++; }
  catch (e) { console.error('  ✗', name, '\n     ', e.message.split('\n')[0]); fail++; }
}
function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
function eq(a, b, msg) { assert(JSON.stringify(a) === JSON.stringify(b), `${msg}：預期 ${JSON.stringify(b)}，實際 ${JSON.stringify(a)}`); }

async function dragDraw(page, x1, y1, x2, y2) {
  await page.mouse.move(x1, y1); await page.mouse.down();
  await page.mouse.move((x1 + x2) / 2, (y1 + y2) / 2); await page.mouse.move(x2, y2); await page.mouse.up();
}

(async () => {
  await new Promise(r => server.listen(0, r));
  const URL_ = `http://localhost:${server.address().port}/test/e2e/draw-layer-harness.html`;
  const browser = await chromium.launch();
  const errors = [];

  // 每條測試一個乾淨的 context（localStorage 不互相污染）。
  async function fresh(fn, { enable = true, width = 1000 } = {}) {
    const ctx = await browser.newContext({ viewport: { width, height: 700 } });
    // 送出時的整頁截圖會從 CDN 抓 html2canvas，機器忙或網路慢就超過等待時間。這支測的不是截圖，換成立即完成的假貨。
    // REAL_H2C=slow 可重現原本的逾時（讓 CDN 晚 5 秒回）。
    if (process.env.REAL_H2C === 'slow') await ctx.route(/html2canvas/, (r) => setTimeout(() => r.abort().catch(() => {}), 5000));
    else await ctx.addInitScript(() => { window.html2canvas = async () => ({ toDataURL: () => 'data:image/png;base64,AA==' }); });
    const page = await ctx.newPage();
    page.setDefaultTimeout(3000);
    page.on('pageerror', e => errors.push(e.message));
    const boot = async () => {
      await page.goto(URL_);
      await page.waitForFunction(() => window.__drawTest && window.__drawTest.ready);
      await page.evaluate((on) => {
        const api = window.__drawTest.init({ mode: 'draw', projectId: 'agentlog', exportEndpoint: '/agent-endpoint' });
        window.__api = api;
        window.__answers = [];
        if (!on) return;
        api.setAgentLogHandlers({ onAnswer: async (id, label) => { window.__answers.push([id, label]); } });
        api.setAgentLog([]);
      }, enable);
    };
    await boot();
    try { await fn(page, boot); } finally { await ctx.close(); }
  }
  const rect = async (page, x, y, w = 90, h = 60) => {
    await page.evaluate(() => window.__api.setTool('rect'));
    await dragDraw(page, x, y, x + w, y + h);
    return page.evaluate(() => window.__api.getObjects().at(-1));
  };
  const openPanelForToolbar = async (page) => {
    await page.click('.pc-draw-send');
    await page.waitForSelector('.pc-draw-toolbar.pc-draw-beside-record');
    await page.waitForTimeout(300); // 抽屜滑入的過場
  };
  const log = (page, list) => page.evaluate((l) => window.__api.setAgentLog(l), list);
  const msg = (seq, extra = {}) => ({ id: `r${seq}`, seq, kind: 'reply', message: `訊息 ${seq}`, at: Date.now(), ...extra });
  const numbers = (page) => page.$$eval('.pc-agent-mark .pc-agent-num', els => els.map(e => e.textContent).sort());
  const count = (page, sel) => page.$$eval(sel, els => els.length);
  const badge = (page) => page.$eval('.pc-agent-strip .pc-agent-badge', e => e.textContent);
  const step = (page) => page.$$eval('.pc-agent-step.on', els => els.map(e => e.dataset.s));
  const openAi = async (page) => {
    if (!(await count(page, '.pc-draw-rec-drawer.open'))) await page.click('.pc-agent-strip');
    await page.click('.pc-agent-tab[data-pane="ai"]');
  };

  console.log('agent-log e2e:');

  await test('沒呼叫 setAgentLog 的頁面不長出任何新介面，畫出來的框也沒有號碼欄位', async () => {
    await fresh(async (page) => {
      const o = await rect(page, 100, 100);
      eq(o.n ?? null, null, '框號');
      eq(await count(page, '.pc-agent-ui'), 0, '新介面元素數');
    }, { enable: false });
  });

  await test('每個框有號碼；刪掉的號碼不回收，重新整理後也不回收', async () => {
    await fresh(async (page, boot) => {
      await rect(page, 100, 100);
      const second = await rect(page, 250, 100);
      eq(await numbers(page), ['1', '2'], '畫面上的號碼');
      eq(second.n, 2, '存在物件上的號碼');
      await page.evaluate((id) => { window.__api.setTool('select'); window.__api.select(id); window.__api.deleteSelected(); }, second.id);
      await boot();
      eq(await numbers(page), ['1'], '重新整理後');
      const third = await rect(page, 250, 100);
      eq(third.n, 3, '刪掉的 2 不回收');
      assert(third.id !== second.id, '刪掉的框 id 也不能被新框撿走，不然舊訊息會掛到新框上');
    });
  });

  await test('舊框沒有號碼：畫面上補一個，但不寫回存檔', async () => {
    await fresh(async (page, boot) => {
      await page.evaluate(() => {
        localStorage.setItem('pc-draw-local:agentlog', JSON.stringify({
          objects: [{ id: 'd1', tool: 'rect', geom: { x: 10, y: 10, w: 10, h: 8 }, style: { color: '#E5484D', strokeWidth: 2 } }],
        }));
      });
      await boot();
      eq(await numbers(page), ['1'], '舊框補號');
      const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('pc-draw-local:agentlog')).objects[0]);
      eq(stored.n ?? null, null, '存檔裡的號碼');
    });
  });

  await test('連續 25 則訊息全部留在紀錄欄，未讀數 25；滑鼠移到紀錄上才歸零，重新整理後不再算未讀', async () => {
    await fresh(async (page, boot) => {
      const list = Array.from({ length: 25 }, (_, i) => msg(i + 1));
      await log(page, list);
      eq(await badge(page), '25', '收合細條的未讀數');
      await openAi(page);
      eq(await count(page, '.pc-agent-msg'), 25, '紀錄則數');
      await page.hover('.pc-agent-list');
      eq(await badge(page), '', '看過之後');
      await boot();
      await log(page, list);
      eq(await badge(page), '', '重新整理後');
    });
  });

  await test('講某個框的話貼在那個框旁、紀錄前面掛框號；沒指定框的只進紀錄欄；框已刪除框號變灰', async () => {
    await fresh(async (page) => {
      const o = await rect(page, 100, 100);
      const gone = await rect(page, 250, 100);
      await log(page, [msg(1, { objIds: [o.id] }), msg(2), msg(3, { objIds: [gone.id] })]);
      await page.evaluate((id) => { window.__api.setTool('select'); window.__api.select(id); window.__api.deleteSelected(); }, gone.id);
      eq(await page.$$eval('.pc-agent-bubble', els => els.map(e => e.textContent)), ['訊息 1'], '框旁的話');
      await openAi(page);
      eq(await page.$$eval('.pc-agent-msg', els => els.map(e => [...e.querySelectorAll('.pc-agent-chip')].map(c => c.textContent + (c.classList.contains('is-gone') ? ' gone' : '')))),
        [['1'], [], ['2 gone']], '紀錄前的框號');
    });
  });

  await test('滑過紀錄裡的訊息，那個框會亮；移開就熄', async () => {
    await fresh(async (page) => {
      const o = await rect(page, 100, 100);
      await log(page, [msg(1, { objIds: [o.id] })]);
      await openAi(page);
      await page.hover('.pc-agent-msg');
      eq(await count(page, `.pc-agent-mark.is-glow[data-id="${o.id}"]`), 1, '亮起');
      await page.mouse.move(30, 600);
      eq(await count(page, '.pc-agent-mark.is-glow'), 0, '熄掉');
    });
  });

  await test('送出後收起的框，有 AI 的話時仍看得到框與號碼', async () => {
    await fresh(async (page) => {
      const o = await rect(page, 100, 100);
      await page.click('.pc-agent-strip');
      await page.click('.pc-agent-tab[data-pane="mine"]');
      await page.click('.pc-draw-rec-send-btn');
      await page.waitForFunction(() => !document.querySelector('#pc-draw rect:not([data-handle])'));
      await log(page, [msg(1, { objIds: [o.id] })]);
      eq(await count(page, `.pc-agent-mark.is-ghost[data-id="${o.id}"]`), 1, '替身框');
      eq(await count(page, '.pc-agent-bubble'), 1, '框旁的話');
    });
  });

  await test('AI 提問時紀錄欄自動打開；點選項回報答案；回答後題目還在、下面多一行你選了什麼', async () => {
    await fresh(async (page) => {
      const o = await rect(page, 100, 100);
      const ask = { id: 'a1', seq: 1, kind: 'ask', objIds: [o.id], message: '按鈕顏色要哪個？', options: ['藍色', '綠色'], chosen: null, at: Date.now() };
      await log(page, [ask]);
      eq(await count(page, '.pc-draw-rec-drawer.open'), 1, '自動打開');
      await page.click('.pc-agent-opt:has-text("藍色")');
      eq(await page.evaluate(() => window.__answers), [['a1', '藍色']], '回報的答案');
      await log(page, [{ ...ask, chosen: '藍色' }]);
      eq(await count(page, '.pc-agent-opt'), 0, '選項收掉');
      eq(await page.$eval('.pc-agent-msg .pc-agent-answered', e => e.textContent), '✓ 你選了：藍色', '答案行');
      assert((await page.$eval('.pc-agent-msg', e => e.textContent)).includes('按鈕顏色要哪個？'), '題目還在');
      eq(await page.$eval('.pc-agent-bubble', e => e.textContent), '✓ 你選了：藍色', '框旁不再掛著已回答的題目');
    });
  });

  await test('另一個分頁先回答了：這頁顯示已被回答，不假裝送成功', async () => {
    await fresh(async (page) => {
      await page.evaluate(() => window.__api.setAgentLogHandlers({ onAnswer: async () => ({ conflict: true }) }));
      await log(page, [{ id: 'a1', seq: 1, kind: 'ask', message: 'q', options: ['A'], chosen: null, at: Date.now() }]);
      await page.click('.pc-agent-opt');
      await page.waitForSelector('.pc-agent-conflict');
    });
  });

  await test('框改好了收成綠勾（預設藏起來），右上點一下才顯示；取消標記就回到原樣', async () => {
    await fresh(async (page) => {
      const o = await rect(page, 100, 100);
      await log(page, [msg(1, { objIds: [o.id] })]);
      await page.evaluate((id) => window.__api.setResolved([id]), o.id);
      eq(await count(page, `#pc-draw [data-id="${o.id}"]`), 0, '畫布上的原框');
      eq(await count(page, '.pc-agent-bubble'), 0, '框旁的話收掉');
      assert(!(await page.isVisible('.pc-agent-mark.is-resolved')), '綠勾預設藏起來');
      assert((await page.$eval('.pc-agent-resolved-chip', e => e.textContent)).includes('已處理 1 個'), '計數');
      await page.click('.pc-agent-resolved-chip');
      assert(await page.isVisible('.pc-agent-mark.is-resolved'), '點了之後看得到綠勾');
      await page.evaluate(() => window.__api.setResolved([]));
      eq(await count(page, `#pc-draw [data-id="${o.id}"]`), 1, '原框回來');
      eq(await count(page, '.pc-agent-mark.is-resolved'), 0, '綠勾拿掉');
    });
  });

  await test('狀態列一次只亮一格：照伺服器狀態；有沒回答的提問或沒送出的修改就亮「你畫」', async () => {
    await fresh(async (page) => {
      const set = (s) => page.evaluate((v) => window.__api.setAgentStatus(v), s);
      for (const s of ['got', 'work', 'look']) {
        await set({ state: s, at: Date.now() });
        eq(await step(page), [s], `伺服器寫 ${s}`);
      }
      await log(page, [{ id: 'a1', seq: 1, kind: 'ask', message: 'q', options: ['A'], chosen: null, at: Date.now() }]);
      eq(await step(page), ['draw'], '有提問');
      await log(page, []);
      await set({ state: 'work', at: Date.now() });
      await rect(page, 100, 100);
      eq(await step(page), ['draw'], '有沒送出的修改');
    });
  });

  await test('「在改」顯示幾分鐘前，超過 10 分鐘變灰；斷線顯示連線中斷且紀錄不清掉', async () => {
    await fresh(async (page) => {
      await log(page, [msg(1)]);
      await page.evaluate(() => window.__api.setAgentStatus({ state: 'work', at: Date.now() - 3 * 60000 }));
      assert((await page.$eval('.pc-agent-step.on', e => e.textContent)).includes('3 分鐘前'), '3 分鐘前');
      eq(await count(page, '.pc-agent-step.on.stale'), 0, '3 分鐘不算舊');
      await page.evaluate(() => window.__api.setAgentStatus({ state: 'work', at: Date.now() - 11 * 60000 }));
      eq(await count(page, '.pc-agent-step.on.stale'), 1, '超過 10 分鐘');
      await page.evaluate(() => window.__api.setAgentStatus({ offline: true }));
      assert((await page.$eval('.pc-agent-status', e => e.textContent)).includes('連線中斷'), '連線中斷');
      eq(await count(page, '.pc-agent-msg'), 1, '紀錄保留');
    });
  });

  await test('長訊息：紀錄欄顯示全文，框旁最多 3 行', async () => {
    await fresh(async (page) => {
      const o = await rect(page, 100, 100);
      const long = '很長的一段話。'.repeat(80);
      await log(page, [msg(1, { objIds: [o.id], message: long })]);
      await openAi(page);
      eq(await page.$eval('.pc-agent-msg .pc-agent-text', e => e.textContent), long, '全文');
      const lines = await page.$eval('.pc-agent-bubble', e => Math.round(e.firstElementChild.clientHeight / parseFloat(getComputedStyle(e.firstElementChild).lineHeight)));
      assert(lines <= 3, `框旁 ${lines} 行`);
    });
  });

  await test('按工具列的送出鈕，打開的是「我的標注」分頁（送出鈕在那裡）', async () => {
    await fresh(async (page) => {
      await rect(page, 100, 100);
      await page.click('.pc-draw-send');
      assert(await page.isVisible('.pc-draw-rec-send-btn'), '看得到送出鈕');
      eq(await page.getAttribute('.pc-agent-tab[data-pane="mine"]', 'aria-selected'), 'true', '分頁');
    });
  });

  await test('註記卡按 ⌘Enter 送出也算送過：狀態列不再一直亮「你畫」', async () => {
    await fresh(async (page) => {
      await rect(page, 100, 100);
      await page.evaluate(() => window.__api.setAgentStatus({ state: 'got', at: Date.now() }));
      eq(await step(page), ['draw'], '還沒送');
      await page.keyboard.press('c');
      await page.mouse.click(500, 300);
      await page.fill('.pc-note-card textarea', '改這裡');
      await page.press('.pc-note-card textarea', 'Meta+Enter');
      await page.waitForSelector('.pc-agent-step.on[data-s="got"]');
    });
  });

  await test('頁面頂端中間的標題點得到（狀態列不攔點擊）', async () => {
    await fresh(async (page) => {
      await page.evaluate(() => {
        window.__api.setMode('off');
        const h = document.createElement('h1');
        h.id = 'top-title';
        h.textContent = '頂端標題頂端標題頂端標題頂端標題';
        h.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:64px;margin:0;text-align:center';
        h.onclick = () => { window.__clicks = (window.__clicks || 0) + 1; };
        document.body.appendChild(h);
      });
      const points = await page.$$eval('.pc-agent-status, .pc-agent-step', els => els.map((e) => {
        const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2];
      }));
      for (const [x, y] of points) await page.mouse.click(x, y);
      eq(await page.evaluate(() => window.__clicks || 0), points.length, '每一下都落在標題上');
    });
  });

  await test('看過之後藍底就消失，另一個分頁也一樣', async () => {
    await fresh(async (page) => {
      const other = await page.context().newPage();
      await other.goto(URL_);
      await other.waitForFunction(() => window.__drawTest && window.__drawTest.ready);
      await other.evaluate(() => { window.__api = window.__drawTest.init({ mode: 'draw', projectId: 'agentlog' }); window.__api.setAgentLog([]); });
      const list = [msg(1), msg(2)];
      await log(page, list);
      await log(other, list);
      eq(await count(other, '.pc-agent-msg.is-unread'), 2, '另一頁原本未讀');
      await openAi(page);
      await page.hover('.pc-agent-msg');
      eq(await count(page, '.pc-agent-msg.is-unread'), 0, '這一頁');
      await other.waitForFunction(() => !document.querySelector('.pc-agent-msg.is-unread'));
    });
  });

  await test('寬 1200 的視窗打開紀錄欄，下面的工具列仍是一排', async () => {
    await fresh(async (page) => {
      await openPanelForToolbar(page);
      const tops = await page.$$eval('.pc-draw-toolbar .pc-draw-tool', els => [...new Set(els.filter((e) => e.offsetParent).map((e) => Math.round(e.getBoundingClientRect().top)))]);
      eq(tops.length, 1, `按鈕分成幾排（top=${tops}）`);
    }, { width: 1200 });
  });

  await test('送給 AI 的截圖不含新介面', async () => {
    await fresh(async (page) => {
      const o = await rect(page, 100, 100);
      await log(page, [msg(1, { objIds: [o.id] })]);
      const excluded = await page.evaluate(() => ['.pc-agent-marks', '.pc-agent-status', '.pc-agent-strip']
        .map(s => window.__api.isExcludedFromCapture(document.querySelector(s))));
      eq(excluded, [true, true, true], '排除');
    });
  });

  eq(errors, [], 'page errors');
  console.log(`\n${fail === 0 ? '✅' : '❌'} agent-log: ${pass} passed, ${fail} failed`);
  await browser.close();
  server.close();
  process.exit(fail === 0 ? 0 : 1);
})();
