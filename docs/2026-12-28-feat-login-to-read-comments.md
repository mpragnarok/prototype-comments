# feat：登入才能讀留言

- 日期：2026-12-28（Mina 核准，選「Google 登入才能讀」）
- 計畫：`docs/previews/2026-12-28-feat-login-to-read-comments.html`
- 檔案：`firestore.rules`、`src/user-feedback-markup.js`

## 行為

| 身分 | 一般專案 | `jenny-ortho` |
|---|---|---|
| 沒登入 | 讀不到 | 讀不到 |
| 匿名身分 | 讀不到（改動前讀得到） | 讀得到（不變） |
| Email 已驗證的 Google 帳號 | 讀得到 | 讀得到 |

寫入規則沒有改。匿名仍能送出元素標記，只是在一般專案看不到已經標過的框。

`user-feedback-markup.js`：

- 沒登入被規則擋下時，不跳「暫時讀不到…」，畫面上不留標記。已登入卻讀不到，照舊要說。
- 換了身分就重新訂閱。被擋掉的訂閱不會自己恢復，不重訂的話，登入後要重新整理才看得到標記。

`pc.js` 的畫面在 PR 92 處理。

## 上線

合併不會更新線上規則，要在本機跑 `make deploy-rules`。部署前先更新 prototype-skills 的
`05-comment-report.js`，舊版免登入讀取，規則收緊後會失敗。

## 驗收

- `npm run test:e2e:markup`：沒登入不跳錯誤、登入後重讀、登出收掉。
- `node test/comments-read.rules.mjs`（要 Firestore 模擬器，跑法寫在檔頭）：上表每一格。
