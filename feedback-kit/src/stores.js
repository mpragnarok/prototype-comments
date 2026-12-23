/**
 * stores —— 回饋寫去哪。每一種都回傳同一個形狀：
 *   { name, add(item, shot) → Promise<id> }
 *
 *   firestore  免後端。匿名登入，**只能寫不能讀**；只有後台登入的你讀得到（見 firestore.rules）。
 *   http       已經有自己的 API 就用這個：一個 POST，內容是 { item, screenshot }。
 *   local      只給示範頁用：存在這個瀏覽器的 localStorage，換台裝置就看不到。
 *              正式掛上產品**不要**用它。
 *
 * 截圖和回饋分兩份文件存：截圖動輒幾百 KB，後台列表一次讀幾百則時不該連圖一起下載。
 */

export const FIREBASE_VERSION = '12.13.0';
const FB = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}`;

export async function loadFirebase() {
  const [app, store, auth] = await Promise.all([
    import(`${FB}/firebase-app.js`),
    import(`${FB}/firebase-firestore.js`),
    import(`${FB}/firebase-auth.js`),
  ]);
  return { ...app, ...store, ...auth };
}

export function firebaseApp(fb, config, name) {
  return fb.getApps().find(a => a.name === name) || fb.initializeApp(config, name);
}

export function firestoreStore({ firebaseConfig, projectId, _firebase }) {
  if (!firebaseConfig && !_firebase) throw new Error('feedback-kit: store.type=firestore 需要 firebaseConfig');
  let ready = null;
  async function init() {
    const fb = _firebase || await loadFirebase();
    const app = firebaseApp(fb, firebaseConfig, `feedback-kit:${projectId}`);
    const db = fb.getFirestore(app);
    const auth = fb.getAuth(app);
    const user = auth.currentUser || (await fb.signInAnonymously(auth)).user;
    return { fb, db, user };
  }
  return {
    name: 'firestore',
    async add(item, shot) {
      ready = ready || init().catch((e) => { ready = null; throw e; });
      const { fb, db, user } = await ready;
      const ref = await fb.addDoc(fb.collection(db, 'feedback', projectId, 'items'), {
        ...item,
        hasShot: !!shot,
        authorUid: user.uid,
        createdAt: fb.serverTimestamp(),
      });
      if (shot) {
        try {
          await fb.setDoc(fb.doc(db, 'feedback', projectId, 'shots', ref.id), {
            img: shot.dataUrl, w: shot.w, h: shot.h, authorUid: user.uid,
          });
        } catch (error) {
          // 回饋本身已經存好了；截圖沒存到不該讓使用者以為整則失敗
          console.warn('[feedback-kit] 截圖沒存成功，回饋文字已送出', error);
        }
      }
      return ref.id;
    },
  };
}

export function httpStore({ url, headers = {} }) {
  if (!url) throw new Error('feedback-kit: store.type=http 需要 url');
  return {
    name: 'http',
    async add(item, shot) {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ item: { ...item, hasShot: !!shot, createdAt: new Date().toISOString() },
          screenshot: shot ? shot.dataUrl : '' }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json().catch(() => ({}));
      return data.id || '';
    },
  };
}

/** 示範用。key 帶 projectId，同一個瀏覽器裡不同示範互不干擾。 */
export function localStore({ projectId }) {
  const key = `fbk-demo:${projectId}`;
  const read = () => { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; } };
  const write = (rows) => {
    try { localStorage.setItem(key, JSON.stringify(rows)); return true; } catch { return false; }
  };
  return {
    name: 'local',
    key,
    async add(item, shot) {
      const rows = read();
      const id = `demo-${Date.now().toString(36)}`;
      const row = { id, ...item, hasShot: !!shot, createdAt: Date.now(), shot: shot || null };
      rows.unshift(row);
      // localStorage 約 5 MB：放不下就丟掉最舊那幾則的截圖，回饋文字留著
      while (!write(rows)) {
        const victim = [...rows].reverse().find(r => r.shot);
        if (!victim) throw new Error('瀏覽器的儲存空間滿了');
        victim.shot = null;
      }
      return id;
    },
    list: read,
    update(id, patch) {
      const rows = read();
      const row = rows.find(r => r.id === id);
      if (row) { Object.assign(row, patch); write(rows); }
    },
    clear() { try { localStorage.removeItem(key); } catch { /* 無 */ } },
  };
}

export function createStore(spec, projectId) {
  const s = spec || {};
  if (s.add) return s;   // 自己傳一個 { add } 進來也行
  if (s.type === 'firestore') return firestoreStore({ ...s, projectId });
  if (s.type === 'http') return httpStore(s);
  if (s.type === 'local') return localStore({ projectId });
  throw new Error('feedback-kit: 要指定 store（firestore / http / local）');
}
