# 自己的 API 要實作什麼

用 `store: { type: 'http', url: 'https://api.example.com/feedback' }` 時，掛件和檢視頁會打這四個網址。
資料庫用什麼都可以。資料格式見 [schema.md](schema.md)。可以照著跑的最小範例：`examples/http-server.mjs`。

| 方法與路徑 | 誰呼叫 | 要做的事 |
|---|---|---|
| `POST {url}/items` | 掛件（使用者沒登入） | 收 `{ item, screenshot }`，存起來，回 `201 { id }` |
| `GET {url}/items?projectId=…` | 檢視頁 | 回這個產品的回饋陣列，新的在前，**不含截圖** |
| `GET {url}/items/{id}/screenshot` | 檢視頁 | 回 `{ img: "data:image/jpeg;base64,…" }`，沒有就 `404` |
| `PATCH {url}/items/{id}` | 檢視頁 | 收 `{ status?, note? }`，只准改這兩個欄位，回 `204` |

## 權限

- `POST /items` 是公開的。後端至少要做：`status` 強制 `new`、長度上限（`body` 4000、截圖 1 MB）、
  `projectId` 要是你認得的產品、依 IP 限速。
- 其餘三個要驗 `Authorization: Bearer <token>`。token 怎麼發、對應到哪些產品由你決定；
  檢視頁只是把使用者貼進來的 token 原樣帶上。驗不過回 `401` 或 `403`，檢視頁會顯示「沒有權限」。
- 檢視頁和掛件都從瀏覽器直接呼叫，所以要開 CORS：
  `POST /items` 允許產品的網域；其餘允許檢視頁的網域，並允許 `Authorization` 標頭。

## 不需要的東西

管理員名單、產品建立：這些交給你自己的後端（你本來就有使用者和權限），檢視頁在這種接法下不顯示「管理員」。
