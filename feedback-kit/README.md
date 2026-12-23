# feedback-kit 回饋掛件

掛在任何網頁上的回饋工具。使用者按「回饋」→ 點畫面上想說的地方 → 選類型、寫字 → 送出。
每一則會帶著：

| 帶什麼 | 細節 | 病人資料怎麼處理 |
|---|---|---|
| 點的位置 | 元素的 selector、`data-fb-id`、元素上的字、框的位置 | 遮蔽區裡的字換成「［已遮蔽］」 |
| 截圖 | 送出當下看得到的那一塊畫面，長邊最多 1280px、700 KB 內 | 輸入框和 `[data-fb-mask]` 在截圖裡變成灰塊；只在複製的 DOM 上做，真的頁面不動 |
| 裝置與瀏覽器 | 手機／平板／電腦、系統與版本、瀏覽器與版本、LINE/FB 內建瀏覽器、畫面大小、語言、時區 | — |
| 操作步驟 | 最近 30 個點擊、輸入、換頁 | 輸入框只記「有輸入」，不記值 |
| 連線紀錄 | 最近 50 次 fetch/XHR 的方法、網址、狀態碼、耗時 | **不讀請求和回應內容**；網址裡像 id 的段落換成 `:id`，query 只留鍵 |
| 錯誤訊息 | 最近 20 個 JS 錯誤、未處理的 Promise、console.error | 只留前 300 字 |

後台檢視頁（`dashboard/`）只有登記過的 Google 帳號看得到：列表依狀態、頁面、裝置篩選，
點進去看截圖（標出點的位置）、操作步驟時間軸、連線紀錄（失敗的標紅）、裝置資訊，
可以改狀態（新的／處理中／已完成／不處理）和寫處理備註。

示範頁（假資料、回饋只存在瀏覽器裡）：`demo/index.html`，部署後在 `/feedback-kit/demo/`。

## 掛到 jenny-ortho 上

```html
<script type="module">
  import { initFeedbackKit } from 'https://prototype-comments.netlify.app/feedback-kit/src/feedback-kit.js';
  initFeedbackKit({
    projectId: 'jenny-ortho',
    store: { type: 'firestore', firebaseConfig: { /* prototype-comments-27106 的設定 */ } },
    appVersion: '2026.12.23',
  });
</script>
```

（網址是放上 Netlify 之後的位置，見下方「要上線還差的步驟」。）

**越早掛越好**：連線紀錄和錯誤是從掛上那一刻開始記的。放在 `<head>` 或 app 一啟動就呼叫。

### 標出病人欄位

輸入框、下拉選單、可編輯區塊會自動遮。其他顯示病人資料的地方要加 `data-fb-mask`：

```html
<td data-fb-mask>{{ patient.name }}</td>
<span data-fb-mask>{{ patient.recordNo }}</span>
<td data-fb-mask>{{ patient.birthday }}</td>
```

也可以不改模板，直接給 selector：`initFeedbackKit({ ..., mask: ['.patient-name', '.record-no'] })`。
加在容器上就整塊遮（例如整張病人資料卡）。**漏標的欄位會照原樣出現在截圖裡**，
上線前用示範頁的方式自己送一則，確認截圖裡該灰的都灰了。

錨點：重要的區塊加 `data-fb-id="語意名稱"`（例如 `patient-list-table`），改版之後回饋還對得回原位。
跟 prototype-comments 的 user-feedback-markup 是同一套屬性。

### 參數

| 參數 | 說明 |
|---|---|
| `projectId` | 必填，一個產品一個 |
| `store` | `{type:'firestore', firebaseConfig}`／`{type:'http', url, headers}`／`{type:'local'}`（只給示範） |
| `mask` | 額外要遮的 selector（只能加，拿不掉預設的） |
| `page` | 歸屬頁面，字串或函式，預設 `location.pathname`（存之前一樣會把 id 換成 `:id`） |
| `appVersion`、`meta` | 哪一版、其他短資訊（只收字串／數字／布林，最多 12 個） |
| `label`、`accent` | 按鈕文字（預設「回饋」）、主色 |
| `screenshot`、`trail`、`network`、`errors` | 傳 `false` 關掉那一項 |
| `ignoreHosts` | 不記哪些主機的連線（Firebase 自己的已預設排除） |
| `onSent(item)` | 送出成功後呼叫 |

回傳 `{ open(), openWithoutTarget(), destroy() }`。

## 資料放哪

Firestore（prototype-comments-27106）：

```
feedback/{projectId}/items/{id}   一則回饋（文字、位置、裝置、步驟、連線、錯誤、狀態）
feedback/{projectId}/shots/{id}   那則的截圖（分開存，後台列表不必連圖一起下載）
feedback-admins/{email}           誰能看後台
```

使用者匿名登入，**只能新增、讀不回任何一則**；後台的人用 Google 登入才讀得到。
規則在 repo 根目錄的 `firestore.rules`（feedback-kit 那一段）。

跟 user-feedback-markup 的 `prototype-comments/{projectId}/comments` 分開放：那邊的標記是
「頁面上大家都看得到」的，這邊帶著裝置與操作紀錄，只能你看。

## 要上線還差的步驟

1. 合併進 main，Netlify 部署後掛件在 `/feedback-kit/src/feedback-kit.js`（`_headers` 已補上跨網域 import 需要的 CORS）。
2. 部署規則：`firebase deploy --only firestore:rules`（或 `make deploy-rules`）。
3. Firebase Console → Firestore → 建集合 `feedback-admins`，文件 ID 用你的 Google email。
4. Firebase Console → Authentication：確認 Anonymous 已啟用（user-feedback-markup 已經在用，應該是開的），
   Authorized domains 有產品的網域和放後台的網域。
5. 在 jenny-ortho 標好病人欄位、掛上掛件，自己送一則，到 `dashboard/?project=jenny-ortho` 看。

## 測試

```bash
npm run test:feedbackkit
#  capture.spec.mjs     網址遮蔽、UA 解析
#  flow.jsdom.mjs       點選 → 送出整條流程，送出內容不得含病人資料
#  dashboard.jsdom.mjs  後台列表、篩選、改狀態、回饋裡的 HTML 只當字
```

截圖要在真的瀏覽器裡才拍得出來，jsdom 只測得到「拍不到時照常送出」與遮蔽邏輯。

## 已知限制

- 截圖：`position:fixed` 的頁首捲動後可能不在截圖裡；跨網域且沒開 CORS 的圖片會留白。
- 連線紀錄只記掛上之後的；WebSocket 不記。
- 匿名寫入擋不住有心人灌假回饋，靠規則的欄位與長度限制減量；真的被灌再加 App Check。

## 第二階段

- **畫面重播**：用 rrweb 在記憶體裡保留送出前 30–60 秒的操作畫面，跟截圖同一套遮蔽規則
  （rrweb 的 `maskTextSelector` 指向同一組 selector、`maskAllInputs: true`）。
  資料量比截圖大很多，要分段存成多份文件，或改用 Cloud Storage（要 Blaze 方案）。
- **後台匯出到 Google Sheet**：一鍵把文字欄位（不含截圖）寫進 Google Sheet。
- **使用者看得到自己送過的**：目前送出即消失。

## Flutter 版規劃

同一套資料格式（`feedback/{projectId}/items`），後台不用改，一個後台看網頁和 App 的回饋。

| 網頁版 | Flutter 版做法 |
|---|---|
| 浮動按鈕 + 點選元素 | `Overlay` 上的按鈕；點選模式用全螢幕 `GestureDetector` 取點擊座標，`hitTest` 找到底下的 widget，往上找帶 `FeedbackAnchor(id: 'patient-list')` 的祖先當錨點 |
| `data-fb-mask` | 包一層 `FeedbackMask(child: ...)`；截圖時用它的 `RenderBox` 位置在圖上蓋灰塊 |
| 截圖 | 根節點包 `RepaintBoundary`，`toImage()` 後在 `Canvas` 上畫遮蔽塊，再壓 JPEG |
| 裝置資訊 | `device_info_plus`、`package_info_plus`（App 版本） |
| 操作步驟 | `NavigatorObserver` 記換頁；點擊從點選層的 `Listener` 記 |
| 連線紀錄 | `http` 用自訂 `BaseClient` 包一層、`dio` 用 `Interceptor`；一樣只記方法、網址（遮 id）、狀態碼、耗時 |
| 錯誤 | `FlutterError.onError`、`PlatformDispatcher.instance.onError` |
| 儲存 | `firebase_auth` 匿名登入 + `cloud_firestore`，同一份規則 |

先做截圖、裝置、換頁、錯誤這四樣就夠用；點選元素的錨點在 Flutter 裡要靠開發者自己包 `FeedbackAnchor`，
沒包的話退回只記點擊座標。
