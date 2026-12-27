/**
 * Firebase（Firestore）接法。
 *
 * 資料位置（見 ../../firestore.rules）：
 *   feedback/{projectId}                 這個產品的設定：擁有者、管理員 email
 *   feedback/{projectId}/items/{id}      一則回饋
 *   feedback/{projectId}/shots/{id}      那則的截圖
 *   feedback/{projectId}/releases/{id}       已發布的上版公告（使用者讀得到）
 *   feedback/{projectId}/release-drafts/{id} 公告草稿（只有管理員讀得到）
 *   feedback/{projectId}/reads/{uid}         這個人看到哪一則公告了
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
  // 公告：Timestamp 一律換成毫秒給外面用；已讀也存同一個毫秒值，比大小才不會差零點幾毫秒
  const ms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : 0);
  const release = (d) => {
    const { publishedAt, updatedAt, ...rest } = d.data();
    return { id: d.id, ...rest, publishedAt: ms(publishedAt), updatedAt: ms(updatedAt) };
  };
  const col = (fb, db, name) => fb.collection(db, 'feedback', projectId, name);
  const releaseRef = (fb, db, name, id) => fb.doc(db, 'feedback', projectId, name, id);
  const pick = ({ title, version, items }) => ({ v: 1, title, version, items });
  /** 讀公告的人：網頁自己的登入身分。剛打開頁面時 Firebase 還在讀登入狀態，先等它。 */
  const reader = async () => {
    const { fb, db, auth } = await boot('feedback-kit');
    await auth.authStateReady?.();
    return { fb, db, uid: (await signedIn(fb, auth)).uid };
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

    // ─── 上版公告：使用者 ───
    /** 最新的 count 則，新的在前 */
    async publishedReleases(count = 20) {
      const { fb, db } = await reader();
      const snap = await fb.getDocs(fb.query(col(fb, db, 'releases'), fb.orderBy('publishedAt', 'desc'), fb.limit(count)));
      return snap.docs.map(release);
    },
    async lastSeen() {
      const { fb, db, uid } = await reader();
      const snap = await fb.getDoc(releaseRef(fb, db, 'reads', uid));
      return snap.exists() ? ms(snap.data().seenAt) : 0;
    },
    async markSeen(at) {
      const { fb, db, uid } = await reader();
      await fb.setDoc(releaseRef(fb, db, 'reads', uid), { seenAt: fb.Timestamp.fromMillis(at) });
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

    // ─── 上版公告：檢視頁 ───
    async listReleases() {
      const { fb, db } = await boot('feedback-dashboard');
      const [drafts, published] = await Promise.all([
        fb.getDocs(fb.query(col(fb, db, 'release-drafts'), fb.orderBy('updatedAt', 'desc'), fb.limit(100))),
        fb.getDocs(fb.query(col(fb, db, 'releases'), fb.orderBy('publishedAt', 'desc'), fb.limit(100))),
      ]);
      return { drafts: drafts.docs.map(release), published: published.docs.map(release) };
    },
    /** 存草稿，回傳 id。id 空的就是新的一則。 */
    async saveDraft(id, data) {
      const { fb, db } = await boot('feedback-dashboard');
      const ref = id ? releaseRef(fb, db, 'release-drafts', id) : fb.doc(col(fb, db, 'release-drafts'));
      await fb.setDoc(ref, { ...pick(data), updatedAt: fb.serverTimestamp() });
      return ref.id;
    },
    async deleteDraft(id) {
      const { fb, db } = await boot('feedback-dashboard');
      await fb.deleteDoc(releaseRef(fb, db, 'release-drafts', id));
    },
    /** 發布：放進使用者讀得到的那一區，同時拿掉草稿。兩件事一起成功或一起失敗。 */
    async publishRelease(id, data) {
      const { fb, db } = await boot('feedback-dashboard');
      const batch = fb.writeBatch(db);
      batch.set(releaseRef(fb, db, 'releases', id),
        { ...pick(data), publishedAt: fb.serverTimestamp(), updatedAt: fb.serverTimestamp() });
      batch.delete(releaseRef(fb, db, 'release-drafts', id));
      await batch.commit();
    },
    /** 改已發布的字。發布時間不動，看過的人不會再亮一次。 */
    async updateRelease(id, data) {
      const { fb, db } = await boot('feedback-dashboard');
      await fb.updateDoc(releaseRef(fb, db, 'releases', id), { ...pick(data), updatedAt: fb.serverTimestamp() });
    },
    /** 收回：使用者看不到，變回草稿。 */
    async unpublishRelease(id, data) {
      const { fb, db } = await boot('feedback-dashboard');
      const batch = fb.writeBatch(db);
      batch.set(releaseRef(fb, db, 'release-drafts', id), { ...pick(data), updatedAt: fb.serverTimestamp() });
      batch.delete(releaseRef(fb, db, 'releases', id));
      await batch.commit();
    },
  };
}
