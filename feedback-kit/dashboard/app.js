/**
 * 回饋檢視頁的流程：選資料庫 → 登入 → （沒有產品就建立）→ 看回饋、管管理員。
 *
 * 不寫死任何一家資料庫：第一次打開先選接哪一種、填連線設定，這個瀏覽器會記住。
 * 資料是從瀏覽器直接連你自己的資料庫，不經過任何第三方。
 * 網址可以帶 ?project=產品代號 預先填好產品。
 */
import { STYLES, renderDashboard } from './view.js';
import { RELEASE_STYLES, renderReleases } from './releases.js';
import { createAdapter } from '../src/adapters/index.js';

const SETTINGS_KEY = 'fbk-dashboard:settings';

export const TYPES = [
  ['firebase', 'Firebase'],
  ['supabase', 'Supabase'],
  ['http', '自己的 API'],
];
const typeLabel = (t) => TYPES.find(x => x[0] === t)?.[1] || t;

function h(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k === 'value') n.value = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) n.append(c);
  return n;
}

/**
 * Firebase Console 給的是一段 JS（const firebaseConfig = { apiKey: "…", … }），不是 JSON。
 * 兩種都收：先試 JSON，不行就抓 key: "value"。
 */
export function parseFirebaseConfig(text) {
  try { const j = JSON.parse(text); if (j && j.apiKey && j.projectId) return j; } catch { /* 不是 JSON */ }
  const out = {};
  for (const m of String(text).matchAll(/([A-Za-z]+)\s*:\s*["'`]([^"'`]+)["'`]/g)) out[m[1]] = m[2];
  return out.apiKey && out.projectId ? out : null;
}

/** 檢查設定表單，回傳 { settings } 或 { error }。 */
export function readSetup({ projectId, type, firebaseText, sbUrl, sbKey, apiUrl }) {
  const pid = String(projectId || '').trim();
  if (!/^[A-Za-z0-9_-]{1,60}$/.test(pid)) return { error: '產品代號只能用英文、數字、- 和 _。' };
  if (type === 'firebase') {
    const config = parseFirebaseConfig(firebaseText || '');
    if (!config) return { error: '看不懂這段設定，至少要有 apiKey 和 projectId。' };
    return { settings: { type, projectId: pid, config } };
  }
  if (type === 'supabase') {
    const url = String(sbUrl || '').trim();
    const anonKey = String(sbKey || '').trim();
    if (!/^https:\/\//.test(url) || !anonKey) return { error: '要填 Supabase 網址（https 開頭）和 anon key。' };
    return { settings: { type, projectId: pid, url, anonKey } };
  }
  if (type === 'http') {
    const url = String(apiUrl || '').trim();
    if (!/^https?:\/\//.test(url)) return { error: 'API 網址要是 http 或 https 開頭。' };
    return { settings: { type, projectId: pid, url } };
  }
  return { error: '先選一種資料庫。' };
}

export function boot(app, { adapterFactory = createAdapter, storage = globalThis.localStorage, search = location.search } = {}) {
  document.head.append(Object.assign(document.createElement('style'), { textContent: STYLES + RELEASE_STYLES }));
  const loadSettings = () => { try { return JSON.parse(storage.getItem(SETTINGS_KEY) || 'null'); } catch { return null; } };
  const saveSettings = (s) => { try { storage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* 私密模式：這次有效就好 */ } };

  function setupScreen(prev, message) {
    const params = new URLSearchParams(search);
    const project = h('input', { id: 's-project', value: prev?.projectId || params.get('project') || '', placeholder: '例如 my-clinic', autocomplete: 'off' });
    const type = h('select', { id: 's-type' }, ...TYPES.map(([v, l]) => h('option', { value: v, text: l })));
    type.value = prev?.type || 'firebase';
    const fbConfig = h('textarea', { id: 's-fb', placeholder: 'const firebaseConfig = {\n  apiKey: "…",\n  authDomain: "…",\n  projectId: "…",\n  …\n};' });
    fbConfig.value = prev?.config ? JSON.stringify(prev.config, null, 2) : '';
    const sbUrl = h('input', { id: 's-sburl', value: prev?.type === 'supabase' ? prev.url : '', placeholder: 'https://xxxx.supabase.co' });
    const sbKey = h('input', { id: 's-sbkey', value: prev?.anonKey || '', placeholder: 'anon public key' });
    const apiUrl = h('input', { id: 's-api', value: prev?.type === 'http' ? prev.url : '', placeholder: 'https://api.example.com/feedback' });
    const groups = {
      firebase: h('div', {}, h('label', { for: 's-fb', text: 'Firebase 專案設定' }), fbConfig,
        h('p', { class: 'hint', text: 'Firebase Console → 專案設定 → 你的應用程式，整段貼上就好。規則在 feedback-kit/backends/firestore.rules。' })),
      supabase: h('div', {}, h('label', { for: 's-sburl', text: 'Supabase 網址' }), sbUrl,
        h('label', { for: 's-sbkey', text: 'anon key' }), sbKey,
        h('p', { class: 'hint', text: '建表與權限設定在 feedback-kit/backends/supabase.sql。' })),
      http: h('div', {}, h('label', { for: 's-api', text: 'API 網址' }), apiUrl,
        h('p', { class: 'hint', text: '要實作的四個網址見 feedback-kit/docs/api.md。登入用的 token 下一步再填。' })),
    };
    const err = h('p', { class: 'err', hidden: !message, text: message || '' });
    const showGroup = () => { for (const [k, g] of Object.entries(groups)) g.hidden = k !== type.value; };
    type.addEventListener('change', showGroup);
    showGroup();
    const save = h('button', { class: 'btn primary', type: 'button', id: 's-save', text: '連線', onclick: () => {
      const r = readSetup({ projectId: project.value, type: type.value, firebaseText: fbConfig.value,
        sbUrl: sbUrl.value, sbKey: sbKey.value, apiUrl: apiUrl.value });
      if (r.error) { err.hidden = false; err.textContent = r.error; return; }
      saveSettings(r.settings);
      connect(r.settings);
    } });
    app.replaceChildren(h('div', { class: 'gate' },
      h('h1', { text: '回饋檢視' }),
      h('p', { text: '先告訴我回饋存在哪裡。設定只存在這個瀏覽器，回饋本身在你的資料庫。' }),
      h('label', { for: 's-project', text: '產品代號（掛件的 projectId）' }), project,
      h('label', { for: 's-type', text: '資料庫' }), type,
      ...Object.values(groups), err, h('div', { class: 'row' }, save)));
  }

  function signInScreen(adapter, settings, message) {
    const err = h('p', { class: 'err', hidden: !message, text: message || '' });
    const ok = h('p', { class: 'ok', hidden: true });
    let body;
    if (adapter.signInMode === 'google') {
      const btn = h('button', { class: 'btn primary', type: 'button', id: 'signin', text: '用 Google 登入', onclick: async () => {
        btn.disabled = true;
        try { await adapter.signIn(); }
        catch (e) { err.hidden = false; err.textContent = `登入沒有完成：${e.code || e.message}`; btn.disabled = false; }
      } });
      body = [btn];
    } else if (adapter.signInMode === 'email-link') {
      const email = h('input', { type: 'email', id: 'signin-email', placeholder: 'you@example.com', autocomplete: 'email' });
      const btn = h('button', { class: 'btn primary', type: 'button', id: 'signin', text: '寄登入連結', onclick: async () => {
        btn.disabled = true;
        try { await adapter.signIn(email.value.trim()); ok.hidden = false; ok.textContent = '寄出了，到信箱點連結就會回到這裡。'; }
        catch (e) { err.hidden = false; err.textContent = `沒寄出去：${e.message}`; btn.disabled = false; }
      } });
      body = [h('label', { for: 'signin-email', text: 'Email' }), email, h('div', { class: 'row' }, btn)];
    } else {
      // token 刻意不存：留在記憶體，關掉分頁就沒了
      const token = h('input', { type: 'password', id: 'signin-token', placeholder: '你的後端發的 token', autocomplete: 'off' });
      const btn = h('button', { class: 'btn primary', type: 'button', id: 'signin', text: '登入', onclick: async () => {
        await adapter.signIn(token.value.trim());
        openDashboard(adapter, settings, { email: '' });
      } });
      body = [h('label', { for: 'signin-token', text: 'Token' }), token,
        h('p', { class: 'hint', text: 'Token 只留在這個分頁，關掉就要重填。' }), h('div', { class: 'row' }, btn)];
    }
    app.replaceChildren(h('div', { class: 'gate' },
      h('h1', { text: '回饋檢視' }),
      h('p', { text: `${settings.projectId} · ${typeLabel(settings.type)}` }),
      ...body, ok, err,
      h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', text: '換連線設定', onclick: () => setupScreen(settings) }))));
  }

  function noProjectScreen(adapter, settings, user) {
    const err = h('p', { class: 'err', hidden: true });
    const create = h('button', { class: 'btn primary', type: 'button', id: 'create-project', text: '建立這個產品', onclick: async () => {
      create.disabled = true;
      try { await adapter.createProject(); await openDashboard(adapter, settings, user); }
      catch (e) {
        err.hidden = false;
        err.textContent = e.code === 'not-owner' ? e.message
          : e.code === 'permission-denied' || /permission|denied|duplicate|violates/i.test(e.message || '')
          ? '這個產品已經有人建立了，請擁有者把你的 email 加成管理員。'
          : `建立失敗：${e.message}`;
        create.disabled = false;
      }
    } });
    app.replaceChildren(h('div', { class: 'gate' },
      h('h1', { text: `還看不到「${settings.projectId}」` }),
      h('p', { text: '可能是這個產品還沒建立，或你的帳號不是它的管理員。' }),
      h('p', { text: `還沒建立的話，按下面的按鈕，你（${user.email}）就會成為擁有者。建立之後掛件才收得進回饋。` }),
      h('div', { class: 'row' }, create,
        h('button', { class: 'btn', type: 'button', text: '換連線設定', onclick: () => setupScreen(settings) }),
        h('button', { class: 'btn', type: 'button', text: '登出', onclick: () => adapter.signOut() })),
      err));
  }

  function adminsPanel(adapter, project) {
    const panel = h('div', { class: 'admins' });
    let admins = [...(project.admins || [])];
    const msg = h('p', { class: 'err', hidden: true });
    async function save(next) {
      msg.hidden = true;
      try { admins = await adapter.setAdmins(next); draw(); }
      catch { msg.hidden = false; msg.textContent = '改不了：只有擁有者能改管理員名單。'; }
    }
    function draw() {
      const input = h('input', { type: 'email', id: 'admin-email', placeholder: '加一位管理員的登入 email' });
      panel.replaceChildren(
        h('strong', { text: '管理員' }),
        h('p', { class: 'hint', text: '這些帳號看得到這個產品的所有回饋。只有擁有者能改這份名單。' }),
        h('ul', {}, ...admins.map(e => h('li', {}, h('span', { text: e }),
          admins.length > 1 ? h('button', { type: 'button', text: '移除', onclick: () => save(admins.filter(x => x !== e)) }) : null))),
        h('form', { onsubmit: (ev) => { ev.preventDefault(); if (input.value.trim()) save([...admins, input.value]); } },
          input, h('button', { class: 'btn', type: 'submit', text: '加入' })),
        msg);
    }
    draw();
    return panel;
  }

  async function openDashboard(adapter, settings, user) {
    let project = null;
    if (adapter.getProject) {
      project = await adapter.getProject().catch(() => null);
      if (!project) return noProjectScreen(adapter, settings, user);
    }
    const panel = project && adapter.setAdmins ? adminsPanel(adapter, project) : null;
    const top = h('div', { class: 'top' },
      h('span', { class: 'who', text: user.email ? `已登入：${user.email}` : '' }),
      panel ? h('button', { type: 'button', id: 'toggle-admins', text: '管理員', onclick: () => panel.classList.toggle('show') }) : null,
      h('button', { type: 'button', text: '換連線設定', onclick: () => setupScreen(settings) }),
      adapter.signInMode !== 'none' ? h('button', { type: 'button', text: '登出', onclick: async () => {
        await adapter.signOut();
        if (adapter.signInMode === 'token') signInScreen(adapter, settings);
      } }) : null);
    const root = h('div');
    const subtitle = `${settings.projectId} · ${typeLabel(settings.type)}`;
    // 公告切過去才載入，之後只是藏起來：寫到一半切回來，字還在
    const releases = adapter.listReleases ? h('div', { hidden: true }) : null;
    if (releases) {
      let started = false;
      const show = (which) => {
        root.hidden = which !== 'feedback';
        releases.hidden = which !== 'releases';
        for (const b of views.children) b.setAttribute('aria-pressed', String(b.dataset.view === which));
        if (which === 'releases' && !started) { started = true; renderReleases(releases, adapter, { subtitle }); }
      };
      const views = h('div', { class: 'views', role: 'group', 'aria-label': '要看哪一種' },
        ...[['feedback', '回饋'], ['releases', '公告']].map(([v, label]) =>
          h('button', { type: 'button', 'data-view': v, text: label, 'aria-pressed': String(v === 'feedback'), onclick: () => show(v) })));
      top.prepend(views);
    }
    app.replaceChildren(top, ...(panel ? [panel] : []), root, ...(releases ? [releases] : []));
    renderDashboard(root, adapter, { title: '回饋', subtitle });
  }

  async function connect(settings) {
    let adapter;
    try { adapter = adapterFactory(settings, settings.projectId); }
    catch (e) { return setupScreen(settings, e.message); }
    app.replaceChildren(h('div', { class: 'gate' }, h('h1', { text: '回饋檢視' }), h('p', { text: '連線中…' })));
    try {
      await adapter.onUser((user) => (user ? openDashboard(adapter, settings, user) : signInScreen(adapter, settings)));
    } catch (e) {
      setupScreen(settings, `連不上：${e.message}`);
    }
  }

  const saved = loadSettings();
  if (saved) connect(saved); else setupScreen(null);
  return { setupScreen, connect };
}

const el = typeof document !== 'undefined' && document.getElementById('app');
if (el && !el.dataset.noBoot) boot(el);
