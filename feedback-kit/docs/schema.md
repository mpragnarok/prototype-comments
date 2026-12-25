# 回饋的資料格式

不管存在哪一種資料庫，一則回饋（Item）都是這個形狀。掛件送出的、檢視頁讀的都是它。
Firebase 原樣存；Supabase 欄位轉成 snake_case（見 `backends/supabase.sql`）；自己的 API 原樣收發 JSON。

| 欄位 | 型別 | 說明 |
|---|---|---|
| `id` | string | 資料庫給的 id（掛件送出時沒有） |
| `v` | number | 格式版本，目前 `1` |
| `projectId` | string | 哪個產品，英數、`-`、`_`，60 字內 |
| `kind` | `'bug' \| 'idea' \| 'other'` | 有東西壞了／我希望可以這樣／其他想法 |
| `body` | string | 使用者寫的內容，1–4000 字 |
| `reporter` | string | 使用者自己填的名字，可空，40 字內 |
| `page` | string | 頁面路徑，id 段落已換成 `:id`，例如 `/patients/:id` |
| `url` | string | 完整網址，id 換成 `:id`、query 只留鍵：`/patients/:id?tab=…` |
| `target` | object \| null | 點的位置；`null` 表示沒指定 |
| `target.selector` | string | CSS selector；夾著病人資料的 id／`data-*` 不用，退回位置路徑 |
| `target.anchorId` / `anchorAttr` | string \| null | `data-fb-id` 或 `id` 錨點 |
| `target.text` | string | 元素上的字，遮蔽區換成「［已遮蔽］」，300 字內 |
| `target.tag` | string | 元素標籤 |
| `target.rect` | `{x,y,w,h}` | 元素在畫面上的位置（CSS px，相對 viewport） |
| `target.click` | `{x,y}` | 點下去的位置 |
| `target.viewport` | `{w,h}` | 當時的畫面大小，用來把框和點畫在截圖上 |
| `env` | object | 裝置與瀏覽器，見下 |
| `trail` | Step[] | 最近 30 步操作，舊的在前 |
| `network` | Request[] | 最近 50 次連線，舊的在前 |
| `errors` | ErrorEntry[] | 最近 20 個錯誤 |
| `app` | object | `version`（host 給的版本）、`kit`（掛件版本），加 host 給的短 meta |
| `status` | `'new' \| 'doing' \| 'done' \| 'wontfix'` | 送出時一定是 `new`，之後只有管理員能改 |
| `note` | string | 管理員的處理備註 |
| `hasShot` | boolean | 有沒有附截圖 |
| `sentAt` / `openedAt` | number | 送出、開始填寫的時間（毫秒） |
| `createdAt` | 時間 | 資料庫寫入的時間 |

上版公告是另外的資料，見 [releases.md](releases.md)。

截圖分開存（`shots`／`shot` 欄位／`GET …/screenshot`）：`data:image/jpeg;base64,…`，1 MB 內。

**env**：`device`（`mobile`/`tablet`/`desktop`）、`os`、`osVersion`、`browser`、`browserVersion`、
`inApp`（`LINE`/`Facebook`/`Instagram`/空）、`viewport {w,h}`、`screen {w,h}`、`dpr`、`lang`、`tz`、
`online`、`touch`、`colorScheme`、`referrerHost`、`url`、`ua`（400 字內）。

**Step**：`{ t, type: 'click'|'input'|'nav', target, text }`。`input` 的 `text` 永遠是「（有輸入，內容不記錄）」。

**Request**：`{ t, kind: 'fetch'|'xhr', method, url, status, ok, ms, error? }`。不含任何請求或回應內容。

**ErrorEntry**：`{ t, type: 'error'|'rejection'|'console', message, where }`，`message` 300 字內，已遮蔽（遮蔽區的字 →「［已遮蔽］」，4 位以上數字串、email、長 id → `:id`，物件只留欄位名稱）。

`t` 都是毫秒時間戳。
