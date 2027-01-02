# 上版公告

## 流程

1. 網站部署上線。
2. 檢視頁 →「公告」→「寫公告」。寫一句標題，一格寫一件事，選「新增」「改進」或「修好」。旁邊（手機在下面）就是使用者會看到的樣子。
3. 按「發布」，它會問新版上線了沒，確認之後使用者就看得到。還沒要發就「存草稿」，草稿只有產品管理員看得到。

不知道怎麼寫就按「套用範例」再改。範例的字沒改完不能發布，免得把編的內容發出去。
從別的地方貼好幾行進來會自動拆成一格一格，行首寫「新增：」「改進：」「修好：」會自己選好種類。

使用者打開時只列標題和發布日期（最新一則也收著），沒看過的標「新」；點標題展開內容，一次開一則。
一次列 10 則，按「看更早的公告」可以一直看到最早一則。所以**標題要一看就知道主題**，細節寫在內容。
`version` 不顯示給使用者，只留在資料裡，給 `--last` 找起點用。

**先部署、後發布。** 合併不等於上線，先發的話，使用者照著公告找，畫面上還沒有那個東西。

發布後改錯字按「存修改」，看過的人不會再亮一次。按「收回」會變回草稿，再發布時大家的小圓點會再亮。

內容不要直接貼 PR 標題：使用者看不懂，也可能帶到客戶或病人的資料。

## 讓 AI 寫草稿

AI 看這次改了什麼，寫成公告存成**草稿**，發布由人在檢視頁按。這是預設。

1. 部署成功。還沒上線不要寫。
2. 先查最近一則已發布的公告（唯讀），從那裡算起到這次部署：

   ```bash
   node feedback-kit/tools/release-draft.mjs --firebase-project <gcp 專案> --project <產品代號> --last
   ```

   它印出代號、版本、標題、發布時間。代號看得出是版本或 commit 就從那裡比。
   人在檢視頁手寫的公告，代號是隨機的：改用版本和發布時間推，推不出來就問人。
   沒發布過任何公告它會明講；查詢失敗會停下，不等於沒有。
3. 只留使用者感覺得到的。重構、測試、相依套件這類純內部改動不寫；整批都是內部改動就不寫公告。
4. 寫成 JSON：

   ```json
   { "title": "報表可以直接列印了", "version": "2026.12.24",
     "items": [{ "kind": "new", "text": "報表頁多了「列印」按鈕" }, { "kind": "fixed", "text": "手機上選日期不會跑出畫面" }] }
   ```

5. 先試跑。會做所有檢查、查產品和代號，但不寫任何東西：

   ```bash
   node feedback-kit/tools/release-draft.mjs --firebase-project <gcp 專案> --project <產品代號> \
     --id <版本或 commit> --file release.json --dry-run
   ```

6. 拿掉 `--dry-run` 存成草稿（`--file -` 從 stdin 讀）。
7. 產品管理員到檢視頁「公告」看過、改字、按「發布」。

`--id` 用穩定的代號（版本號或 commit），同一版重跑不會多出一份。
同代號已經有草稿或已經發布，指令會停下，不覆蓋。查詢失敗（權限、網路）也會停下。

### 換掉自己存的草稿（`--replace`）

存了草稿才發現要改字時用。`--replace` 給**上次存的那個 JSON 檔**，所以每次存過的檔案要留著，新的字另存一個檔：

```bash
node feedback-kit/tools/release-draft.mjs --firebase-project <gcp 專案> --project <產品代號> \
  --id <版本或 commit> --file release-2.json --replace release.json
```

- 線上的草稿跟那個檔案一字不差，代表沒有人改過，才會換掉。加 `--publish` 就直接發布新的字，舊草稿一起拿掉。
- 有人在檢視頁改過任何一個字，就停下、不寫。這時到檢視頁改，不要照著線上的字做一個檔案來通過比對。
- 已經發布的公告不能用指令改，到檢視頁改。
- 產品規定要先檢查才能發布的，換過字要重新檢查。

### 直接發布（`--publish`）

產品管理員決定不再每次自己按的產品才用。結果跟檢視頁按「發布」一樣：使用者馬上看得到，同代號不留草稿。

```bash
node feedback-kit/tools/release-draft.mjs --firebase-project <gcp 專案> --project <產品代號> \
  --id <版本或 commit> --file release.json --publish
```

下面那些自動檢查擋不到人名和病歷內容，也不知道寫的東西有沒有上線。用 `--publish` 之前，
產品的發版流程要先交給**沒寫過這份公告的人或 agent** 看過，沒過就只存草稿。
同代號已經發布過或有草稿，一樣停下不寫（草稿是自己存的，見上面的 `--replace`）。發錯了到檢視頁改字或收回。

存之前會**盡量擋、不保證**擋住這些，發布前仍要人看：email、台灣手機號、身分證字號、卡號、PR／MR 號、
網址、commit 代號。檢視頁的範例原文也會擋。
已知擋不到的：**人名、公司名、病歷內容**；全是數字的短 commit 代號；`PSG` 以外用空白或沒分隔的卡號（`ABC 123`）。
AI 不能寫這些。`COVID-19`、`UTF-8`、`UTF-16`、`ISO-27001`、`GPT-4`、`SHA-256`、`ICD-10`、`A1C-7`、`Q4-2026`、
`#000000` 這類色碼可以寫。

### 權限

執行的人要先 `gcloud auth login`（或給 `GOOGLE_ACCESS_TOKEN`），那個 Google 帳號要能寫該專案的 Firestore，
例如有 `roles/datastore.user`。
這種寫法走 IAM，**不經過 Firestore 規則**，不受檢視頁的管理員名單限制。
拿得到這個權限的人（和 AI）本來就能直接改資料庫，指令不加 `--publish` 就只寫草稿、不覆蓋別人改過的字，是指令自己守的，不是權限擋的。

### 貼進產品的 CLAUDE.md 或發版 skill

把 `<…>` 換成這個產品的值：

```markdown
## 上版公告草稿
部署成功後，寫一份給使用者看的公告草稿：
1. 先找起點：
   node <prototype-comments 的路徑>/feedback-kit/tools/release-draft.mjs \
     --firebase-project <gcp 專案> --project <產品代號> --last
   看印出的代號到這次部署之間的 commit 和 diff。代號不是看得出的版本或 commit（隨機字串），
   就用版本和發布時間推；推不出來問使用者。查詢失敗就停下回報，不要當成沒發布過。
2. 只寫使用者感覺得到的改動，用他們畫面上的詞，一件一句。全是內部改動就不寫，回報「這次沒有要公告的」。
3. 不寫人名、客戶名、病人資料、卡號、PR 號、網址、commit 代號。不要直接貼 commit 或 PR 標題。
4. JSON：{ "title", "version", "items": [{ "kind": "new"|"better"|"fixed", "text" }] }，
   標題 80 字內、版本 40 字內、最多 20 件、每件 200 字內。
5. 先照下面跑一次試跑，通過再拿掉 --dry-run：
   node <prototype-comments 的路徑>/feedback-kit/tools/release-draft.mjs \
     --firebase-project <gcp 專案> --project <產品代號> --id <版本號> --file - --dry-run
6. 指令停下來就照它說的回報，不要換 --id 繞過，也不要用其他方式寫資料庫。
   自己存的草稿要改字：新的字另存一個檔，加 --replace <上次存的 JSON>。它說有人改過就停下回報。
7. 不要發布。告訴使用者：草稿在檢視頁「公告」，看過再按發布。
```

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

自己寫的接法要有 `publishedReleases(最多幾則)`（新的在前，`publishedAt` 是毫秒；不理會參數、全部回傳也可以，但自己固定截在幾則的話，使用者就看不到更早的）、`lastSeen()`、`markSeen(毫秒)`；
檢視頁另外要 `listReleases()`、`saveDraft`、`deleteDraft`、`publishRelease`、`updateRelease`、`unpublishRelease`，參考 `src/adapters/local.js`。

## 還沒做

- 「你回報的這件改好了」：回饋送出後本人讀不回來，要另外寫一份只有本人讀得到的回覆。
- Supabase、自己的 API、Flutter 版。
- 開著不動的分頁，小圓點不會自己亮，重新整理或呼叫 `refresh()` 才會。點開「更新」時會重讀，內容一定是最新的。
