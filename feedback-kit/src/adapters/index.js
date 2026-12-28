/**
 * 回饋存去哪：掛件與檢視頁都只認這個介面，不認任何一家資料庫。
 *
 * 每一種接法回傳同一個形狀（缺的方法代表那種接法不支援）：
 *   type, projectId, hosts?          哪一種、哪個產品、它會連的主機（掛件的連線紀錄會排除這些）
 *   add(item, shot) → id             掛件送出
 *   signInMode                       'google' | 'email-link' | 'token' | 'none'（檢視頁怎麼登入）
 *   signIn(arg?) / signOut()
 *   onUser(cb)                       cb({ email } | null)
 *   getProject() → { admins } | null 產品設定；不支援管理員的接法沒有這個方法
 *   createProject() / setAdmins([email])
 *   list() → Item[]                  新的在前，不含截圖
 *   shot(id) → { img } | null
 *   update(id, { status?, note? })
 *
 * 上版公告另外一組（目前 firebase 與 local 有）：使用者 publishedReleases(最多幾則) / lastSeen() / markSeen(ms)，
 * 檢視頁 listReleases() / saveDraft / deleteDraft / publishRelease / updateRelease / unpublishRelease。
 * 沒有這一組的接法，檢視頁不顯示「公告」。說明見 ../../docs/releases.md。
 *
 * 資料格式見 ../../docs/schema.md。要接其他資料庫：照這個形狀自己寫一個物件，
 * 直接傳進 initFeedbackKit({ store: yourAdapter })。
 */
import { firebaseAdapter } from './firebase.js';
import { supabaseAdapter } from './supabase.js';
import { httpAdapter } from './http.js';
import { localAdapter } from './local.js';

export { firebaseAdapter, supabaseAdapter, httpAdapter, localAdapter };

export const ADAPTER_TYPES = ['firebase', 'supabase', 'http', 'local'];

export function createAdapter(spec, projectId) {
  const s = spec || {};
  if (typeof s.add === 'function' || typeof s.publishedReleases === 'function') return s;          // 自己寫的接法
  const args = { ...s, projectId: s.projectId || projectId };
  switch (s.type) {
    case 'firebase':
    case 'firestore': return firebaseAdapter(args);   // firestore 是舊名字
    case 'supabase': return supabaseAdapter(args);
    case 'http': return httpAdapter(args);
    case 'local': return localAdapter(args);
    default: throw new Error('feedback-kit: store.type 要是 firebase / supabase / http / local 其中一種');
  }
}
