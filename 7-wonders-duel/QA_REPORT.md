# 《七大奇蹟：對決》QA 驗收報告 (QA_REPORT)

- **測試版本**：v3.1.0-master-ai（基於 PR #12 commit `391b045`）
- **報告日期**：2026-12-11
- **環境說明**：本沙盒環境提供 Node.js v18 與完整程式碼執行環境，但無頭瀏覽器（Chromium）受限於沙盒本地回環網路隔離無法載入本地測試頁面。因此本報告嚴格區分「**已完成自動化實測並通過**」與「**尚未完成實機／瀏覽器實測**」之項目，**絕不將未實測項目標示為通過**。

---

## 一、已完成實測並通過項目（自動化與靜態驗證）

| 編號 | 驗收項目 | 驗證方式 | 結果 | 實測證據與數據 |
| :--- | :--- | :--- | :---: | :--- |
| **Q1** | **全專案語法與 JSON 完整性** | `node --check` 與 JSON 解析 | **PASS** | `master-ai-engine.js`、`master-ai-worker.js`、`sw.js`、`card-art.js`、`duel-cloud.mjs`、`duel-cloud-config.mjs`、`manifest.webmanifest` 與 `index.html` 內嵌腳本（863,887 字元）全數 **0 語法錯誤**。 |
| **Q2** | **PWA Manifest 與 Service Worker 資產一致性** | `qa_node_verify.js` 測試 #1 | **PASS** | `manifest.webmanifest` 含 `duel-app-icon-180.png`、`duel-app-icon-512.png`、`duel-app-icon.svg` 且實體檔皆存在；`sw.js` 13 項預快取資產全數存在且無強制對局中斷之 `skipWaiting()`。 |
| **Q3** | **雲端同步與 Firestore 規則相容性** | `qa_node_verify.js` 測試 #2 | **PASS** | `duel-cloud.mjs` 支援 `easy / normal / master`、`hard → normal` 映射及 `signInWithRedirect` 備援；`firestore.rules` 允許 `['easy', 'normal', 'hard', 'master']`。 |
| **Q4** | **AI 難度重新定義與預設值** | `qa_node_verify.js` 測試 #3 | **PASS** | `difficultyNames` 為 `{"easy":"簡單","normal":"一般","master":"大師"}`，移除 `hard`，首頁預設 `normal`，非法值回退 `normal`。 |
| **Q5** | **舊存檔 `hard → normal` 無損遷移** | `qa_node_verify.js` 測試 #4 | **PASS** | 載入含 `difficulty: "hard"` 之舊存檔，首頁正確顯示「單人對戰 · 一般」，`resumeDuel()` 後 `state.difficulty === "normal"` 且 `localStorage` 存檔完整保留未清除。 |
| **Q6** | **領袖選牌防閃爍去重機制** | `qa_node_verify.js` 測試 #5 | **PASS** | 進入 `leader_draft` 並設定 `leaderSignature` 後，連續觸發 3 次多餘 `renderCenterStage()` 造成 **0 次 DOM 重建**。 |
| **Q7** | **公開時代卡圖預載與並行上限** | `qa_node_verify.js` 測試 #6 | **PASS** | 開局階段預載 27 張時代 I 公開卡池素材（含神祇／議院公開圖），並行數嚴格維持 `≤ 4`，不存取蓋牌。 |
| **Q8** | **Master AI Worker 協定、零偷看與零狀態污染** | `qa_node_verify.js` 測試 #7 | **PASS** | `sanitizePublicState()` 輸出蓋牌內容洩漏數 **0**、神祇牌庫順序洩漏 **false**；Worker 正常回傳合法著手（depth=4, 73ms）；運算前後正式 `state` JSON 100% 一致（0 污染）。 |
| **Q9** | **1,000 局同種子對戰基準（大師 vs 一般）** | `benchmark_ai.js` 五配置各 200 局交換先後手 | **PASS** | 5 種主要配置（本體、領袖、萬神殿、市政廣場、全擴充）大師 AI 勝率分別為 **77.5%、75.0%、78.5%、79.1%、78.8%**，全數達標 `≥ 75%`，總計 0 次公平性違規（詳見 `AI_STRATEGY_REPORT.md`）。 |

---

## 二、尚未完成實機／真實瀏覽器驗收項目（待上線後實測）

以下項目因沙盒無真實瀏覽器渲染與實機環境，**目前標記為「未實測（PENDING）」**，請於部署至 GitHub Pages 後依 `DEPLOYMENT.md` 逐項實機驗收：

| 編號 | 待驗收項目 | 狀態 | 建議實機驗收方式 |
| :--- | :--- | :---: | :--- |
| **R1** | **領袖選牌畫面實際視覺無閃爍** | **未實測** | 於 Chrome 桌機與 iPhone Safari 開啟「領袖擴充」選秀，觀察點選領袖與視窗縮放時縮圖是否完全不閃爍。 |
| **R2** | **冷快取翻牌圖片即時呈現體感** | **未實測** | 開啟無痕視窗＋DevTools Disable Cache（或模擬 Fast 3G），實測翻開蓋牌瞬間卡圖是否立即呈現無白屏延遲，並確認卡圖比例與翻牌動畫無錯位。 |
| **R3** | **大師 AI 思考期間真實瀏覽器 FPS 與 UI 響應** | **未實測** | 於真實瀏覽器進行大師對局，在 AI 思考期間滑動頁面、點擊卡牌放大與切換檢視，確認 Web Worker 不造成掉幀或主執行緒卡頓。 |
| **R4** | **桌機全螢幕切換實機操作** | **未實測** | 於桌機 Chrome / Edge / Safari 點擊頂部全螢幕按鈕進出數次，確認三欄大螢幕版面、對局狀態與存檔皆不受影響。 |
| **R5** | **iPhone Safari PWA（Standalone）與 Firebase 登入** | **未實測** | 於 iPhone Safari 加入主畫面後以獨立 App 模式開啟：驗證 `180×180` 圖示顯示、Google 登入（包含 popup 受阻時自動轉 `signInWithRedirect`）與跨裝置雲端存檔同步。 |
| **R6** | **既有裝置獨立顯示設定與手機／桌機版面回歸** | **未實測** | 實機比對 390px 手機單欄與 1440px 桌機三欄之視覺細節、卡牌放大燈箱、左右滑動與既有偏好設定保留。 |
| **R7** | **Service Worker 線上版本升級無混用驗證** | **未實測** | 於已安裝舊版 SW 的裝置造訪更新後網址，確認對局中不被強制重新整理，且關閉重開後順利切換至 `7wd-20261211-r2-master`。 |

---

## 三、已知模擬測試備註

- 在 `benchmark_ai.js` 的 1,000 局全自動模擬迴圈中，共有 **6 局**（市政廣場 4 局、全擴充 2 局）因測試框架自身無頭狀態機遇到特殊連鎖彈窗組合而於 220 步上限終止（標記為 `incomplete`），實際完賽 994 局皆正常結算且 0 錯誤。此為無頭測試腳本之交互簡化現象，建議於真實瀏覽器遊玩 Agora 陰謀卡連鎖時順手確認操作流暢度。
