/**
 * 連線設定 ↔ 連結：電腦上設定好，手機打開連結就帶入。
 *
 * 設定放在網址的 # 後面（#setup=…），瀏覽器不會把這一段送到伺服器。
 * 只帶白名單裡的公開識別碼；token、service_role key 這類真正的密鑰一律不放。
 */
const PREFIX = '#setup=';
const FIREBASE_KEYS = ['apiKey', 'authDomain', 'projectId', 'appId'];   // 檢視頁只用到登入和 Firestore，這四個就夠

const toBase64Url = (text) => btoa(String.fromCharCode(...new TextEncoder().encode(text)))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromBase64Url = (s) => new TextDecoder('utf-8', { fatal: true })
  .decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));

/** 只留連線要用的欄位，而且一定是字串。 */
function pick(s) {
  const strings = (from, keys) => Object.fromEntries(keys.filter(k => typeof from?.[k] === 'string').map(k => [k, from[k]]));
  const base = strings(s, ['type', 'projectId']);
  if (base.type === 'firebase') return { ...base, config: strings(s.config, FIREBASE_KEYS) };
  if (base.type === 'supabase') return { ...base, ...strings(s, ['url', 'anonKey']) };
  return { ...base, ...strings(s, ['url']) };
}

export const sameSettings = (a, b) => JSON.stringify(pick(a)) === JSON.stringify(pick(b));

/** Supabase 的 service_role／secret key 能繞過所有權限，不能放進連結。 */
function isSecretKey(key) {
  if (/^sb_secret_/.test(key)) return true;
  try { return JSON.parse(fromBase64Url(key.split('.')[1])).role === 'service_role'; } catch { return false; }
}

/** 不適合放進連結的原因；沒問題回傳空字串。 */
function problem(s) {
  if (s.type === 'supabase' && isSecretKey(s.anonKey || '')) return '這把 Supabase key 是密鑰，不能放進連結。請改用 anon key。';
  if (s.type !== 'firebase') {
    let u;
    try { u = new URL(s.url); } catch { return '網址的格式不對。'; }
    if (u.username || u.password || u.search || u.hash) return '網址裡夾帶了帳密或參數，可能是密鑰，不能放進連結。';
  }
  return '';
}

/** 做出連結，回傳 { url } 或 { error }。 */
export function makeSetupLink(settings, href) {
  const s = pick(settings);
  const error = problem(s);
  if (error) return { error };
  const page = new URL(href);
  return { url: page.origin + page.pathname + PREFIX + toBase64Url(JSON.stringify(s)) };
}

export const hasSetupLink = (href) => new URL(href).hash.startsWith(PREFIX);

/** 讀連結，回傳 { settings } 或 { error }。內容是別人給的，欄位對不對還要再過一次設定表單的檢查。 */
export function readSetupLink(href) {
  const broken = { error: '這個連結不完整或壞掉了，請回電腦重新產生一次。' };
  let raw;
  try { raw = JSON.parse(fromBase64Url(new URL(href).hash.slice(PREFIX.length))); } catch { return broken; }
  if (!raw || typeof raw !== 'object') return broken;
  const settings = pick(raw);
  const error = problem(settings);
  return error ? { error } : { settings };
}

/** 這組設定會連到哪裡，給人看的。authDomain 不是預設網域時一起寫出來，登入視窗會開在那裡。 */
export function targetOf(s) {
  if (s.type === 'firebase') {
    const { projectId, authDomain } = s.config || {};
    const usual = !authDomain || [`${projectId}.firebaseapp.com`, `${projectId}.web.app`].includes(authDomain);
    return usual ? projectId || '' : `${projectId}（登入網域 ${authDomain}）`;
  }
  try { return new URL(s.url).host; } catch { return s.url || ''; }
}

/** QR code 的 SVG，在這個瀏覽器裡產生，不呼叫外部服務。 */
export async function qrSvg(text) {
  const { qrcode } = await import('./vendor/qrcode.js');
  const qr = qrcode(0, 'L');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${n + 8} ${n + 8}`);
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', '連線設定的 QR code');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', d);
  svg.append(path);
  return svg;
}
