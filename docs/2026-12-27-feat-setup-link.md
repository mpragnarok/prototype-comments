# feat: 用連結或 QR code 把連線設定帶到手機（feedback-kit）

日期：2026-12-27　狀態：實作中（PR）　計畫：`docs/previews/2026-12-27-feat-setup-link.html`（Mina 2026-12-27 同意）

## 需求

檢視頁的連線設定存在各個瀏覽器，換一台裝置就要重貼一次。電腦上設定一次，手機打開連結或掃 QR code 就帶入，只剩登入。

## 決定

| 題目 | 決定 | 理由 |
|---|---|---|
| 設定放哪 | 連結的 `#setup=` 後面 | 不需要伺服器；`#` 後面不會送出去 |
| 帶哪些 | 白名單欄位；Firebase 只有 apiKey、authDomain、projectId、appId | 都是公開識別碼，也讓 QR code 小一點 |
| 密鑰 | 看起來像密鑰就不產生連結 | 連結會被轉傳 |
| 第一次打開 | 直接到登入，畫面寫出連到哪裡 | 掃完只剩登入 |
| 已有另一組設定 | 先問，不直接蓋掉 | 避免誤換 |
| 自己的 API | 一律先問 | 下一步要貼 token，假連結會騙走它 |
| QR code | 在瀏覽器裡產生，按下按鈕才載入 | 設定不經過外部服務 |

## 驗收

`npm run test:feedbackkit`、`npm run test:e2e:setuplink` 全綠；合併前用實體手機掃一次。
