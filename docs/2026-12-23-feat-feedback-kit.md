# feat: feedback-kit 回饋掛件

日期：2026-12-23　狀態：實作中（PR）

## 需求

讓產品的真實使用者（第一個是 jenny-ortho）切到回饋模式，點頁面上想說的地方留言，
回饋存到雲端，並自動附上現場資料：裝置與瀏覽器、點擊軌跡、截圖、API 狀態與錯誤。
另有一頁後台檢視所有回饋。之後要能做成 Flutter 套件。

## 決定

| 題目 | 決定 | 理由 |
|---|---|---|
| 程式放哪 | 新資料夾 `feedback-kit/`，不改 `src/` 既有三支 | pc.js 與 user-feedback-markup 是 consumer 靠著的合約；錨點邏輯複製一份（`anchor.js`、`selector.js`），屬性 `data-fb-id` 共用 |
| 截圖遮蔽 | **只遮病人欄位**：輸入框、下拉、可編輯區、`[data-fb-mask]`、host 給的 selector（2026-12-23 定案） | 截圖讀得懂，病人資料不上雲端 |
| API 紀錄 | 只記方法、網址、狀態碼、耗時；不讀 body；網址 id 段落 → `:id`、query 只留鍵 | 臨床系統的 payload 幾乎都含病人資料 |
| 儲存 | 不綁資料庫：掛件與檢視頁只認 `src/adapters/` 的介面，內建 Firebase、Supabase、自己的 API（2026-12-24 定案） | 別人用自己的資料庫，不用借這個 Firebase |
| 誰看得到 | 每個產品自己的管理員名單（`feedback/{projectId}`、`feedback_projects`），在檢視頁建產品、加管理員；第一個建產品的人成為擁有者，只有他能建新產品 | 不必進 Console 建文件；公開 apiKey 也不會被別人拿去建產品 |
| 檢視頁 | 不寫死連線設定，打開時選資料庫、貼設定，存在瀏覽器 | 一個檢視頁大家共用，資料直接從瀏覽器連各自的資料庫 |
| 畫面重播 | 第二階段（rrweb） | 資料量大，要分段存或上 Cloud Storage |

## 行為與邊界

見 `feedback-kit/README.md`（參數、資料格式、已知限制、Flutter 規劃）。

## 驗收

- `npm run test:feedbackkit` 全綠（含「送出內容不得含病人資料」）。
- 真的瀏覽器上送一則：截圖裡病人欄位是灰塊、點的位置標對、後台看得到。
- 部署 rules 後，匿名讀 `feedback/*` 被拒，登記帳號讀得到。
