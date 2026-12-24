/**
 * Firebase（Firestore）接法。
 *
 * 資料位置（見 ../../firestore.rules）：
 *   feedback/{projectId}                 這個產品的設定：擁有者、管理員 email
 *   feedback/{projectId}/items/{id}      一則回饋
 *   feedback/{projectId}/shots/{id}      那則的截圖
 *
 * 掛件：匿名登入，只能新增，而且產品要先在檢視頁建立過。
 *       網頁本身已經用 Firebase 登入時，可以改傳 app（網頁自己那個 Firebase app）和 sdk
 *       （網頁打包的 firebase/app、firebase/auth、firebase/firestore），回饋就用那個登入身分寫入，
 *       規則可以只放行網頁自己的使用者，不必開匿名登入。這時絕不會在網頁的 app 上做匿名登入，
 *       沒登入就不送出（code: not-signed-in）。
 * 檢視頁：Google 登入，只有那個產品的管理員讀得到。
 *
 * 用誰的 Firebase 由 config 決定，程式裡不寫死任何一個專案。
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

function appFor(fb, config, name) {
  return fb.getApps().find(a => a.name === name) || fb.initializeApp(config, name);
}

export function firebaseAdapter({ config, firebaseConfig, projectId, _firebase, sdk, app: hostApp }) {
  const cfg = config || firebaseConfig;
  const givenSdk = sdk || _firebase;
  if (hostApp && !givenSdk) throw new Error('feedback-kit: 傳了 app 就要一起傳 sdk（網頁自己打包的 firebase 模組）');
  if (!cfg && !givenSdk) throw new Error('feedback-kit: firebase 需要 config（Firebase 專案設定）');
  if (!projectId) throw new Error('feedback-kit: 需要 projectId');
  let ctx = null;
  const boot = (appName) => {
    ctx = ctx || (async () => {
      const fb = givenSdk || await loadFirebase();
      const app = hostApp || appFor(fb, cfg, `${appName}:${cfg?.projectId || 'x'}:${projectId}`);
      return { fb, db: fb.getFirestore(app), auth: fb.getAuth(app) };
    })().catch((e) => { ctx = null; throw e; });
    return ctx;
  };
  const signedIn = async (fb, auth) => {
    if (auth.currentUser) return auth.currentUser;
    if (hostApp) throw Object.assign(new Error('feedback-kit: 網頁還沒登入，回饋不送出'), { code: 'not-signed-in' });
    return (await fb.signInAnonymously(auth)).user;
  };
  const itemRef = (fb, db, id) => fb.doc(db, 'feedback', projectId, 'items', id);

  return {
    type: 'firebase',
    projectId,

    // ─── 掛件 ───
    async add(item, shot) {
      const { fb, db, auth } = await boot('feedback-kit');
      const user = await signedIn(fb, auth);
      const ref = await fb.addDoc(fb.collection(db, 'feedback', projectId, 'items'), {
        ...item, hasShot: !!shot, authorUid: user.uid, createdAt: fb.serverTimestamp(),
      });
      if (shot) {
        try {
          await fb.setDoc(fb.doc(db, 'feedback', projectId, 'shots', ref.id),
            { img: shot.dataUrl, w: shot.w, h: shot.h, authorUid: user.uid });
        } catch (error) {
          console.warn('[feedback-kit] 截圖沒存成功，回饋文字已送出', error);
        }
      }
      return ref.id;
    },

    // ─── 檢視頁 ───
    signInMode: 'google',
    async signIn() {
      const { fb, auth } = await boot('feedback-dashboard');
      await fb.signInWithPopup(auth, new fb.GoogleAuthProvider());
    },
    async signOut() {
      const { fb, auth } = await boot('feedback-dashboard');
      await fb.signOut(auth);
    },
    /** 回呼收到 { email } 或 null（匿名不算登入） */
    async onUser(cb) {
      const { fb, auth } = await boot('feedback-dashboard');
      return fb.onAuthStateChanged(auth, (u) => cb(u && !u.isAnonymous ? { email: u.email, uid: u.uid } : null));
    },
    /** 讀這個產品的設定。讀不到（不存在或不是管理員）回 null。 */
    async getProject() {
      const { fb, db } = await boot('feedback-dashboard');
      try {
        const snap = await fb.getDoc(fb.doc(db, 'feedback', projectId));
        return snap.exists() ? snap.data() : null;
      } catch (error) {
        if (error?.code === 'permission-denied') return null;
        throw error;
      }
    },
    /** 建立產品，登入的人成為擁有者。已經存在的產品規則會擋下來。 */
    async createProject() {
      const { fb, db, auth } = await boot('feedback-dashboard');
      const u = auth.currentUser;
      const email = (u.email || '').toLowerCase();
      // 第一個建產品的人成為這個 Firebase 的回饋擁有者（見 backends/firestore.feedback.rules）
      // 只存 uid；別人讀不到這份文件，讀不到就代表擁有者是別人
      const ownerRef = fb.doc(db, 'feedback-meta', 'owner');
      const notOwner = () => Object.assign(
        new Error('這個 Firebase 專案的回饋已經由另一個帳號管理，只有那個帳號能建新產品。'), { code: 'not-owner' });
      let owner;
      try { owner = await fb.getDoc(ownerRef); }
      catch (error) { if (error?.code === 'permission-denied') throw notOwner(); throw error; }
      if (!owner.exists()) await fb.setDoc(ownerRef, { uid: u.uid });
      else if (owner.data().uid !== u.uid) throw notOwner();
      await fb.setDoc(fb.doc(db, 'feedback', projectId), {
        ownerUid: u.uid, admins: [email], createdAt: fb.serverTimestamp(),
      });
    },
    async setAdmins(emails) {
      const { fb, db } = await boot('feedback-dashboard');
      const clean = [...new Set(emails.map(e => e.trim().toLowerCase()).filter(Boolean))];
      await fb.updateDoc(fb.doc(db, 'feedback', projectId), { admins: clean });
      return clean;
    },
    async list() {
      const { fb, db } = await boot('feedback-dashboard');
      const q = fb.query(fb.collection(db, 'feedback', projectId, 'items'), fb.orderBy('createdAt', 'desc'), fb.limit(500));
      const snap = await fb.getDocs(q);
      return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    },
    async shot(id) {
      const { fb, db } = await boot('feedback-dashboard');
      const snap = await fb.getDoc(fb.doc(db, 'feedback', projectId, 'shots', id));
      return snap.exists() ? snap.data() : null;
    },
    async update(id, patch) {
      const { fb, db } = await boot('feedback-dashboard');
      await fb.updateDoc(itemRef(fb, db, id), { ...patch, updatedAt: fb.serverTimestamp() });
    },
  };
}
