# feedback-kit 回饋掛件

掛在任何網頁上的回饋工具，資料存在**你自己選的資料庫**。
使用者按「回饋」→ 點畫面上想說的地方 → 選類型、寫字 → 送出。每一則會帶著：

| 帶什麼 | 細節 | 個資怎麼處理 |
|---|---|---|
| 點的位置 | 元素的 selector、`data-fb-id`、元素上的字、框的位置 | 遮蔽區裡的字換成「［已遮蔽］」；id、`data-*` 值裡夾著病歷號、電話、中文的不拿來當 selector 或錨點 |
| 截圖 | 送出當下看得到的那一塊畫面，長邊最多 1280px、700 KB 內 | 輸入框和 `[data-fb-mask]` 在截圖裡變成灰塊；只在複製的 DOM 上做，真的頁面不動 |
| 裝置與瀏覽器 | 手機／平板／電腦、系統與版本、瀏覽器與版本、LINE/FB 內建瀏覽器、畫面大小、語言、時區 | — |
| 操作步驟 | 最近 30 個點擊、輸入、換頁 | 輸入框只記「有輸入」，不記值 |
| 連線紀錄 | 最近 50 次 fetch/XHR 的方法、網址、狀態碼、耗時 | **不讀請求和回應內容**；網址裡像 id 的段落換成 `:id`，query 只留鍵 |
| 錯誤訊息 | 最近 20 個 JS 錯誤、未處理的 Promise、console.error | 畫面遮蔽區裡出現過的字換成「［已遮蔽］」，4 位以上的數字串、email、長 id 換成 `:id`；物件只留欄位名稱，不留值；前 300 字 |

檢視頁（`dashboard/`）：第一次打開先選資料庫、貼上連線設定（記在瀏覽器裡），登入後看回饋。
列表依狀態、頁面、裝置篩選；點進去看截圖（標出點的位置）、操作步驟、連線紀錄、裝置資訊，
改狀態（新的／處理中／已完成／不處理）、寫處理備註。Firebase 與 Supabase 可以在頁面上建產品、加管理員。

示範頁（假資料、回饋只存在瀏覽器裡）：`demo/`。

## 選一種資料庫

| | 掛件怎麼寫入 | 檢視頁怎麼登入 | 要準備什麼 |
|---|---|---|---|
| **Firebase** | 匿名登入後新增 | Google | 一個 Firebase 專案、部署 `backends/firestore.rules`、開 Anonymous 與 Google 登入 |
| **Supabase** | anon key 打 REST | email 登入連結 | 一個 Supabase 專案、執行 `backends/supabase.sql` |
| **自己的 API** | `POST {url}/items` | 貼後端發的 token | 照 `docs/api.md` 做四個網址，資料庫隨你；範例 `examples/http-server.mjs` |
| 自己寫 | 傳一個有 `add()` 的物件 | — | 介面見 `src/adapters/index.js` |

三種存的都是同一個資料格式，見 `docs/schema.md`。

## 掛上去

```html
<script type="module">
  import { initFeedbackKit } from 'https://prototype-comments.netlify.app/feedback-kit/src/feedback-kit.js';

  initFeedbackKit({
    projectId: 'my-app',
    // 三選一
    store: { type: 'firebase', config: { /* Firebase Console 的 firebaseConfig */ } },
    // store: { type: 'supabase', url: 'https://xxxx.supabase.co', anonKey: '…' },
    // store: { type: 'http', url: 'https://api.example.com/feedback' },
    appVersion: '2026.12.24',
  });
</script>
```

**越早掛越好**：連線紀錄和錯誤是從掛上那一刻開始記的。放在 `<head>` 或 app 一啟動就呼叫。

### 或用 npm 安裝固定版本

上面的網址永遠是最新版。想鎖定版本、自己決定何時更新，就從 GitHub 裝某個版本標籤（標籤列在 repo 的 Tags）：

```bash
npm install github:mpragnarok/prototype-comments#v1.0.0
```

```js
import { initFeedbackKit } from 'prototype-comments/feedback-kit/src/feedback-kit.js';
import { initReleaseNotes } from 'prototype-comments/feedback-kit/src/release-notes.js';
import { initElementMarkup } from 'prototype-comments/src/user-feedback-markup.js';
```

這些是瀏覽器用的 ES module，需要 Vite 之類的打包工具，或自己把檔案複製到網站目錄。
Firebase、Supabase、截圖套件仍在執行時從 CDN 載入，不會一起裝進來。

### 標出要遮的欄位

輸入框、下拉選單、可編輯區塊會自動遮。其他顯示個資的地方加 `data-fb-mask`：

```html
<td data-fb-mask>{{ patient.name }}</td>
<span data-fb-mask>{{ patient.recordNo }}</span>
```

也可以不改模板，直接給 selector：`initFeedbackKit({ ..., mask: ['.patient-name', '.record-no'] })`。
加在容器上就整塊遮。**漏標的欄位會照原樣出現在截圖裡**，上線前自己送一則，確認截圖裡該灰的都灰了。

錨點：重要的區塊加 `data-fb-id="語意名稱"`，改版之後回饋還對得回原位（跟 user-feedback-markup 同一套）。

### 按鈕放哪裡

預設是右下角的浮動按鈕。會擋到網頁自己的按鈕時，三種改法：

```js
// 換個角落、離邊遠一點（例如讓開網頁底部的工具列）
initFeedbackKit({ ..., position: 'bottom-left', offset: { x: 16, y: 88 } });

// 收在側邊：平常只露出一小截標籤，滑鼠移過去或手機點一下才拉出來，再點一下開始回饋
initFeedbackKit({ ..., launcher: 'tab', position: 'right' });

// 不放按鈕，從網頁自己的選單或側欄打開
const kit = initFeedbackKit({ ..., launcher: 'none' });
document.querySelector('#menu-feedback').addEventListener('click', () => kit.open());
```

`position` 可以是 `bottom-right`（預設）、`bottom-left`、`top-right`、`top-left`，或 `right`、`left`（那一側的正中間）。
`offset` 是離邊幾 px，數字或 `{ x, y }`。「收到了」的提示會跟著往上讓開下方的按鈕。

### 網頁本身已經用 Firebase 登入

把網頁自己的 Firebase app 和打包好的 SDK 交給掛件，回饋就用同一個登入身分寫入，
規則可以只放行網頁的使用者，不必在專案裡開匿名登入：

```js
import { getApp } from 'firebase/app';
const sdk = { ...(await import('firebase/app')), ...(await import('firebase/auth')), ...(await import('firebase/firestore')) };
initFeedbackKit({ ..., store: { type: 'firebase', app: getApp(), sdk } });
```

這時掛件不會在網頁的 app 上做匿名登入；使用者還沒登入就不送出，面板上會請他先登入。
`items` 的寫入規則照樣要求 `authorUid == request.auth.uid`，可以再加上網頁自己的白名單判斷。

### 參數

| 參數 | 說明 |
|---|---|
| `projectId` | 必填，一個產品一個，英數、`-`、`_` |
| `store` | `{type:'firebase', config}` 或 `{type:'firebase', app, sdk}`（沿用網頁的登入）／`{type:'supabase', url, anonKey}`／`{type:'http', url, headers}`／`{type:'local'}`（只給示範）／自己的接法物件 |
| `mask` | 額外要遮的 selector（只能加，拿不掉預設的） |
| `page` | 歸屬頁面，字串或函式，預設 `location.pathname`（存之前一樣會把 id 換成 `:id`） |
| `appVersion`、`meta` | 哪一版、其他短資訊（只收字串／數字／布林，最多 12 個） |
| `label`、`accent` | 按鈕文字（預設「回饋」）、主色 |
| `position`、`offset`、`launcher` | 按鈕位置、離邊距離、`button`／`tab`／`none`，見上面「按鈕放哪裡」 |
| `screenshot`、`trail`、`network`、`errors` | 傳 `false` 關掉那一項 |
| `screenshotLib` | 截圖套件，預設從 jsdelivr 載 modern-screenshot 4.7.0；可傳網址，或網頁自己打包的模組（`await import('modern-screenshot')`），CSP 就不必開 jsdelivr |
| `ignoreHosts` | 不記哪些主機的連線（資料庫自己的連線已自動排除） |
| `onSent(item)` | 送出成功後呼叫 |

回傳 `{ open(), openWithoutTarget(), destroy() }`。

## 上版公告

讓使用者看到「這次更新了什麼」。跟回饋掛件用同一個資料庫和檢視頁，但各自獨立，可以只掛其中一個。
有沒看過的公告時，選單裡的「更新」旁邊亮一個小圓點，不會自己跳出來。目前只支援 Firebase。

```js
import { initReleaseNotes } from 'https://prototype-comments.netlify.app/feedback-kit/src/release-notes.js';

initReleaseNotes({
  projectId: 'my-app',
  store: { type: 'firebase', app, sdk },   // 跟回饋掛件一樣
  trigger: '#menu-updates',                // 你選單裡的「更新」
});
```

寫公告在檢視頁的「公告」。怎麼寫、權限、參數、限制見 [docs/releases.md](docs/releases.md)，示範頁 `demo/releases.html`。
也可以[讓 AI 寫草稿](docs/releases.md#讓-ai-寫草稿)，人看過再發布。

## 第一次設定（Firebase）

1. 建一個 Firebase 專案（或用現有的），Authentication 開 **Anonymous** 和 **Google**，
   Authorized domains 加上產品的網域與檢視頁的網域。
2. 部署規則：只拿來收回饋的專案直接部署 `backends/firestore.rules`；已經有規則的，把
   `backends/firestore.feedback.rules` 那一段貼進去再部署。
3. 打開檢視頁，貼上 firebaseConfig、填產品代號，用 Google 登入，按「建立這個產品」。
   **第一個建產品的人會成為這個 Firebase 的擁有者**，之後只有他能建新產品——所以部署完規則就去建，
   免得別人拿你公開的 apiKey 在你的專案裡建產品。
4. 要讓別人也看得到：檢視頁右上「管理員」加他的 Google email。
5. 產品頁面掛上掛件。產品沒建立之前，掛件送出會被規則擋下來。

Supabase 一樣：執行 `backends/supabase.sql`、在 Authentication → URL Configuration 把檢視頁網址加進
Redirect URLs，然後到檢視頁建產品。

### 換到手機或另一台裝置

連線設定存在各個瀏覽器裡。不用重貼：在已經設定好的檢視頁按「帶到手機」，用手機掃 QR code 或打開複製的連結，
設定就會帶入，只剩登入。那台裝置已經有另一組設定時會先問要不要換；「自己的 API」要貼 token，一律先問。

連結把設定放在網址的 `#` 後面，不會送到伺服器，打開後就從網址列拿掉。裡面只有公開的識別碼，不含 token；
Supabase 的 service_role／secret key，或夾帶帳密、參數的 API 網址，不會產生連結。
拿到連結的人一樣要用管理員帳號登入才看得到回饋，所以規則一定要部署。

## 部署檢視頁（Cloudflare Pages）

檢視頁是靜態檔案，放在獨立的網域，大家共用一個；用的人不必在自己的網站加頁面。

1. Cloudflare → Workers & Pages → 建立 → Pages → 連到這個 GitHub repo。
2. 正式分支 `main`，建置指令留空，輸出目錄 `feedback-kit`。
3. Custom domains 加上檢視頁的網址（例如 `feedback.example.com`）。打開網址會直接轉到 `/dashboard/`（`_redirects`）。
4. 同一個網址也能當掛件的 CDN：`https://feedback.example.com/src/feedback-kit.js`（`_headers` 已開 CORS）。

**用的人要把檢視頁的網址加進自己後端的白名單**，否則登入或連線會被擋：

| 接法 | 要加在哪 |
|---|---|
| Firebase | Authentication → Settings → Authorized domains |
| Supabase | Authentication → URL Configuration → Redirect URLs（填完整網址，例如 `https://feedback.example.com/dashboard/`） |
| 自己的 API | CORS 允許檢視頁的網域，並允許 `Authorization` 標頭 |

`_redirects` 與 `_headers` 只給 Cloudflare Pages 用；Netlify 只讀 repo 根目錄的那兩份，不受影響。

## 權限（Firebase 與 Supabase 相同）

| 誰 | 能做什麼 |
|---|---|
| 使用者（沒登入） | 只能新增形狀正確的回饋，產品要先存在；讀不回任何一則，連自己的都不行 |
| 擁有者 | 第一個建產品的人；只有他能建新產品 |
| 產品擁有者 | 改那個產品的管理員名單 |
| 產品管理員 | 讀回饋、改處理狀態與備註；回饋內容改不動 |

## 測試

```bash
npm run test:feedbackkit
#  capture.spec.mjs     網址遮蔽、UA 解析
#  adapters.spec.mjs    自己的 API（跑範例伺服器）、Supabase 請求格式、規則檔同步、沿用網頁的 Firebase 登入
#  flow.jsdom.mjs       點選 → 送出整條流程，送出內容不得含病人資料
#  privacy.jsdom.mjs    錯誤訊息、console 物件、元素 id／data-* 不得帶出病人資料
#  placement.jsdom.mjs  按鈕位置、側邊小標籤（手機第一下拉出來）、不放按鈕改由網頁呼叫 open()
#  dashboard.jsdom.mjs  列表、篩選、改狀態、回饋裡的 HTML 只當字
#  app.jsdom.mjs        檢視頁：設定 → 登入 → 建產品 → 加管理員
#  setup-link.spec.mjs  帶到手機：設定和連結互轉、密鑰不放進連結
#  releases.spec.mjs    公告：文字格式、長度檢查
#  release-draft.spec.mjs  寫公告的指令：預設只寫草稿、--publish 才發布、--replace 只換沒人改過的草稿、敏感內容擋下（假伺服器，不連外）
npm run test:e2e:releases
#  上版公告整條流程，真的瀏覽器
npm run test:e2e:setuplink
#  帶到手機：QR code 截圖解碼、手機帶入設定、換設定前先問
npm run test:e2e:feedbackshot
#  截圖：面板先出現、擷取途中能打字、分段擷取和一次做完一樣、病人資料是灰塊
```

截圖要在真的瀏覽器裡才拍得出來，jsdom 只測得到「拍不到時照常送出」與遮蔽邏輯。
Firestore 規則與 Supabase SQL 沒有自動測試，部署後用匿名與非管理員帳號各試一次讀取，確認被擋。

## 已知限制

- 截圖：`position:fixed` 的頁首捲動後可能不在截圖裡；跨網域且沒開 CORS 的圖片會留白。
- 截圖在填寫面板出現後分段擷取，內容多或裝置慢時要幾秒。太快按送出最多等 10 秒，等不到就不附圖。
  擷取途中頁面內容剛好更新，截圖可能混到新舊內容。
- 分段靠 modern-screenshot 4.7.0 的 `onCloneEachNode` 和它的隱藏框架，升級套件要重跑 `test:e2e:feedbackshot`。
- 連線紀錄只記掛上之後的；WebSocket 不記。
- 遮蔽是比對畫面上遮蔽區的字加上數字規則：不在遮蔽區、也不像數字的姓名（例如 API 回傳、但畫面沒顯示的名字）
  出現在錯誤訊息裡時擋不住。病人資料請盡量不要寫進錯誤訊息。
- 匿名寫入擋不住有心人灌假回饋，靠欄位與長度限制減量；真的被灌再加 Firebase App Check 或 API 限速。
- 檢視頁的連線設定存在瀏覽器（apiKey、anon key 本來就是公開的識別碼）；自己的 API 的 token 不存，關掉分頁要重填。

## 第二階段

- **畫面重播**：用 rrweb 在記憶體裡保留送出前 30–60 秒的操作畫面，跟截圖同一套遮蔽規則
  （`maskTextSelector` 指向同一組 selector、`maskAllInputs: true`）。資料量大，要分段存。
- **匯出到 Google Sheet**：一鍵把文字欄位（不含截圖）寫進試算表。
- **獨立 repo、版本號發布**：例如 `feedback-kit@1.0.0`，別人掛固定版本，改版不影響他們。
- **產品層的預設設定**：遮哪些欄位、允許哪些網域掛掛件，放在產品設定裡由掛件讀取。

## Flutter 版規劃

同一個資料格式、同一套接法（Firebase／Supabase／自己的 API），檢視頁不用改，一個檢視頁看網頁和 App 的回饋。

| 網頁版 | Flutter 版做法 |
|---|---|
| 浮動按鈕 + 點選元素 | `Overlay` 上的按鈕；點選模式用全螢幕 `GestureDetector` 取點擊座標，`hitTest` 找到底下的 widget，往上找帶 `FeedbackAnchor(id: 'patient-list')` 的祖先當錨點 |
| `data-fb-mask` | 包一層 `FeedbackMask(child: ...)`；截圖時用它的 `RenderBox` 位置在圖上蓋灰塊 |
| 截圖 | 根節點包 `RepaintBoundary`，`toImage()` 後在 `Canvas` 上畫遮蔽塊，再壓 JPEG |
| 裝置資訊 | `device_info_plus`、`package_info_plus`（App 版本） |
| 操作步驟 | `NavigatorObserver` 記換頁；點擊從點選層的 `Listener` 記 |
| 連線紀錄 | `http` 用自訂 `BaseClient` 包一層、`dio` 用 `Interceptor`；一樣只記方法、網址（遮 id）、狀態碼、耗時 |
| 錯誤 | `FlutterError.onError`、`PlatformDispatcher.instance.onError` |
| 儲存 | 跟網頁版同一個介面：`FeedbackStore` 抽象類別，內建 Firebase（`cloud_firestore`）、Supabase（`supabase_flutter`）、HTTP |

先做截圖、裝置、換頁、錯誤這四樣就夠用；點選元素的錨點在 Flutter 裡要靠開發者自己包 `FeedbackAnchor`，
沒包的話退回只記點擊座標。
