/**
 * Supabase 接法。建表與權限見 ../../backends/supabase.sql。
 *
 * 掛件：用 anon key 直接打 REST 新增一列（不載入 SDK，省流量）。
 *       anon 只能新增、讀不回任何一列，而且產品要先在 feedback_projects 裡。
 * 檢視頁：用 Supabase 的 email 登入連結（magic link），只有那個產品的管理員讀得到。
 *
 * 截圖跟回饋放同一列的 shot 欄位；列表查詢不選這一欄，所以不會連圖一起下載。
 */
const SDK = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm';

/** 檢視頁用的欄位：camelCase（畫面）⇄ snake_case（資料庫） */
const COLUMNS = {
  id: 'id', projectId: 'project_id', createdAt: 'created_at', status: 'status', note: 'note',
  kind: 'kind', body: 'body', reporter: 'reporter', page: 'page', url: 'url', target: 'target',
  env: 'env', trail: 'trail', network: 'network', errors: 'errors', app: 'app',
  sentAt: 'sent_at', openedAt: 'opened_at', hasShot: 'has_shot',
};
const LIST_SELECT = Object.values(COLUMNS).join(',');

export function toRow(item, shot) {
  return {
    project_id: item.projectId, kind: item.kind, body: item.body, reporter: item.reporter,
    page: item.page, url: item.url, target: item.target, env: item.env, trail: item.trail,
    network: item.network, errors: item.errors, app: item.app, status: 'new',
    sent_at: item.sentAt, opened_at: item.openedAt, has_shot: !!shot, shot: shot ? shot.dataUrl : null,
  };
}

export function fromRow(row) {
  const out = {};
  for (const [camel, snake] of Object.entries(COLUMNS)) if (snake in row) out[camel] = row[snake];
  return out;
}

export function supabaseAdapter({ url, anonKey, projectId, table = 'feedback_items', _fetch }) {
  if (!url || !anonKey) throw new Error('feedback-kit: supabase 需要 url 與 anonKey');
  if (!projectId) throw new Error('feedback-kit: 需要 projectId');
  const base = url.replace(/\/+$/, '');
  const doFetch = (...a) => (_fetch || fetch)(...a);
  let client = null;
  const sdk = async () => {
    if (!client) {
      const { createClient } = await import(/* @vite-ignore */ SDK);
      client = createClient(base, anonKey);
    }
    return client;
  };
  const check = ({ data, error }) => { if (error) throw Object.assign(new Error(error.message), { code: error.code }); return data; };

  return {
    type: 'supabase',
    projectId,
    hosts: [new URL(base).host],

    // ─── 掛件 ───
    async add(item, shot) {
      const res = await doFetch(`${base}/rest/v1/${table}`, {
        method: 'POST',
        headers: {
          apikey: anonKey, Authorization: `Bearer ${anonKey}`,
          'Content-Type': 'application/json',
          // anon 沒有 select 權限，要 representation 會被拒，所以只要 minimal
          Prefer: 'return=minimal',
        },
        body: JSON.stringify(toRow(item, shot)),
      });
      if (!res.ok) throw new Error(`Supabase ${res.status}`);
      return '';
    },

    // ─── 檢視頁 ───
    signInMode: 'email-link',
    async signIn(email) {
      const sb = await sdk();
      check(await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.href.split('#')[0] } }));
    },
    async signOut() { const sb = await sdk(); await sb.auth.signOut(); },
    async onUser(cb) {
      const sb = await sdk();
      const { data } = await sb.auth.getSession();
      cb(data.session ? { email: data.session.user.email, uid: data.session.user.id } : null);
      sb.auth.onAuthStateChange((_e, session) => cb(session ? { email: session.user.email, uid: session.user.id } : null));
    },
    async getProject() {
      const sb = await sdk();
      const rows = check(await sb.from('feedback_projects').select('owner_email,admins').eq('project_id', projectId));
      return rows && rows[0] ? { ownerEmail: rows[0].owner_email, admins: rows[0].admins || [] } : null;
    },
    async createProject() {
      const sb = await sdk();
      const { data } = await sb.auth.getUser();
      const email = (data.user?.email || '').toLowerCase();
      // 第一個建產品的人成為擁有者（見 backends/supabase.sql 的 feedback_owner）
      // 擁有者的 email 只有本人讀得到；用 feedback_owner_status() 問「沒人／是你／是別人」
      const status = check(await sb.rpc('feedback_owner_status'));
      if (status === 'none') check(await sb.from('feedback_owner').insert({ id: 1, email }));
      else if (status !== 'you') {
        throw Object.assign(new Error('這個 Supabase 的回饋已經由另一個帳號管理，只有那個帳號能建新產品。'), { code: 'not-owner' });
      }
      check(await sb.from('feedback_projects').insert({ project_id: projectId, owner_email: email, admins: [email] }));
    },
    async setAdmins(emails) {
      const sb = await sdk();
      const clean = [...new Set(emails.map(e => e.trim().toLowerCase()).filter(Boolean))];
      check(await sb.from('feedback_projects').update({ admins: clean }).eq('project_id', projectId));
      return clean;
    },
    async list() {
      const sb = await sdk();
      const rows = check(await sb.from(table).select(LIST_SELECT).eq('project_id', projectId)
        .order('created_at', { ascending: false }).limit(500));
      return rows.map(fromRow);
    },
    async shot(id) {
      const sb = await sdk();
      const rows = check(await sb.from(table).select('shot').eq('id', id));
      return rows[0] && rows[0].shot ? { img: rows[0].shot } : null;
    },
    async update(id, patch) {
      const sb = await sdk();
      const row = {};
      if ('status' in patch) row.status = patch.status;
      if ('note' in patch) row.note = patch.note;
      check(await sb.from(table).update(row).eq('id', id));
    },
  };
}
