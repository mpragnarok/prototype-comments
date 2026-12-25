# 上版公告

## 流程

1. 網站部署上線。
2. 檢視頁 →「公告」→「寫公告」。寫一句標題，一格寫一件事，選「新增」「改進」或「修好」。旁邊（手機在下面）就是使用者會看到的樣子。
3. 按「發布」，它會問新版上線了沒，確認之後使用者就看得到。還沒要發就「存草稿」，草稿只有產品管理員看得到。

不知道怎麼寫就按「套用範例」再改。範例的字沒改完不能發布，免得把編的內容發出去。
從別的地方貼好幾行進來會自動拆成一格一格，行首寫「新增：」「改進：」「修好：」會自己選好種類。

使用者打開時，最新和沒看過的整則顯示，舊的收成一行，點了才展開。

**先部署、後發布。** 合併不等於上線，先發的話，使用者照著公告找，畫面上還沒有那個東西。

發布後改錯字按「存修改」，看過的人不會再亮一次。按「收回」會變回草稿，再發布時大家的小圓點會再亮。

內容不要直接貼 PR 標題：使用者看不懂，也可能帶到客戶或病人的資料。

## 掛上去

```js
const notes = initReleaseNotes({ projectId, store, trigger: '#menu-updates' });
```

| 參數 | 說明 |
|---|---|
| `projectId`、`store` | 跟回饋掛件一樣。目前 `store` 只能是 firebase、local（示範），或自己寫的接法 |
| `trigger` | 你選單裡那個項目的 selector。點它會打開公告，有新的就在它旁邊亮小圓點；框架重畫選單也沒關係 |
| `launcher`、`position` | 沒給 `trigger` 時會放一顆「更新」按鈕，預設 `bottom-left`，可用四個角；`launcher: 'none'` 不放，自己呼叫 `open()` |
| `label`、`accent` | 面板標題與按鈕的字（預設「更新」）、種類文字的顏色 |
| `onChange({ unread, latest })` | 想自己畫提示時用 |

回傳 `{ open(), close(), refresh(), destroy(), unread }`。

網頁自己有 Firebase 登入的話，登入之後再呼叫，用 `{ type: 'firebase', app, sdk }`（見 README「網頁本身已經用 Firebase 登入」）。
沒有登入的網站傳 `config`，會用匿名登入：已讀只認這個瀏覽器，換一台裝置會再亮一次，而且每個打開頁面的人都會多一個匿名帳號。

## 資料與權限（Firestore）

| 位置 | 內容 | 誰讀 | 誰寫 |
|---|---|---|---|
| `feedback/{產品}/releases/{id}` | `v`、`title`（80 字內）、`version`（40 字內）、`items`（20 件內，`{ kind: 'new'\|'better'\|'fixed', text }`）、`publishedAt`、`updatedAt` | 登入的人，**包括匿名登入** | 產品管理員 |
| `feedback/{產品}/release-drafts/{id}` | 同上，沒有 `publishedAt` | 產品管理員 | 產品管理員 |
| `feedback/{產品}/reads/{uid}` | `seenAt`：看到哪一則的發布時間 | 本人 | 本人 |

- 專案有開匿名登入時，拿到你公開設定的人都讀得到已發布的公告。只想給自家使用者看，把 `releases` 的 `request.auth != null` 換成你的白名單判斷。
- 規則在 `backends/firestore.feedback.rules` 最下面。**已經部署過舊規則的要再部署一次**，不然檢視頁的「公告」會說沒有權限。
- 改規則後跑 `test/releases.rules.mjs`（要模擬器，跑法寫在檔頭）。

自己寫的接法要有 `publishedReleases()`（新的在前，`publishedAt` 是毫秒）、`lastSeen()`、`markSeen(毫秒)`；
檢視頁另外要 `listReleases()`、`saveDraft`、`deleteDraft`、`publishRelease`、`updateRelease`、`unpublishRelease`，參考 `src/adapters/local.js`。

## 還沒做

- 「你回報的這件改好了」：回饋送出後本人讀不回來，要另外寫一份只有本人讀得到的回覆。
- Supabase、自己的 API、Flutter 版。
- 開著不動的分頁不會自己去問有沒有新公告，重新整理或呼叫 `refresh()` 才會。
