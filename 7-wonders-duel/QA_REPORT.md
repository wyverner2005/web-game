# 《七大奇蹟：對決》v3.2.0 QA 驗收報告 (QA_REPORT)

- **測試版本**：v3.2.0-pantheon-agora-ui（基準：`origin/main` `b88f88b`）
- **測試日期**：2026-12-11
- **環境備註**：本沙盒已完成完整 Node.js 語法、DOM 渲染、邏輯相容與資產一致性自動化測試（6/6 PASS）；因沙盒無頭瀏覽器受限於本地回環網路隔離，所有真實瀏覽器／實機項目均誠實標記為 `PENDING`，請於部署後在 Chrome 桌機與手機實機確認。

## 一、自動化實測結果（6/6 PASS）

| 編號 | 驗收項目 | 結果 | 實測證據 |
| :--- | :--- | :--- | :--- |
| Q1 | 全專案 JS/MJS/SW 語法與 Manifest JSON | PASS | 6 支 JS/MJS 檔案 + `index.html` 內嵌腳本（868,826 字元）0 語法錯誤，`manifest.webmanifest` 合法。 |
| Q2 | PWA Service Worker 資產完整性與防中斷更新 | PASS | `VERSION = '7wd-20261211-r4-pantheon-agora-ui'`，19/19 項預快取本機檔案（含補齊之 `duel-app-icon-180.png`、`duel-app-icon-512.png` 與 7 支 `assets/ui/*.svg`）全數存在；保留 `cache:'reload'` 且無 `skipWaiting()`。 |
| Q3 | Design Tokens、五大神系配色與零閃爍動畫 | PASS | 30 項規格色票與 `<symbol>` 圖騰全數到位，萬神殿與元老院 CSS 含 0 個持續閃爍或 `@keyframes` 動畫。 |
| Q4 | 萬神殿渲染狀態、蓋牌防洩露與費用函式一致性 | PASS | 時代 I 0 筆神祇身分／能力洩露、五大神系含「美索不達米亞」與空位完整渲染；價格直接呼叫 `getPantheonSlotCost()`，折扣正確標記 `.is-discounted`；時代 II 正確區分 `is-available` 與 `is-unavailable`＋「不足」非色彩標記。 |
| Q5 | 元老院渲染、方塊折疊與提比略動態勝利警示 | PASS | 四角結構獨立呈現控制徽章與金色政令鎖；4 枚影響力自動折疊為 `×4`；提比略持有時動態顯示 `4/5 院` 並觸發「差 1 院政治勝利」靜態警示。 |
| Q6 | 最新 `main` 同步保留（`75ba223`、`b88f88b`、Master AI v3.1.0） | PASS | 確認無 `pointer: fine` 限制、「⛶ 全螢幕」位於 `🔊` 與 `🌓` 之間、含「⤢ 退出全螢幕」與 F11 提示、保留 `master-ai-engine.js` / `master-ai-worker.js`。 |

## 二、待部署後實機瀏覽器驗收項目（PENDING）

| 編號 | 待驗收項目 | 狀態 | 驗收重點 |
| :--- | :--- | :--- | :--- |
| R1 | 電腦版 Chrome 全螢幕按鈕顯示與切換 | PENDING | 驗證「⛶ 全螢幕」按鈕明確顯示於頂部工具列、點擊可正常進出全螢幕並切換為「⤢ 退出全螢幕」。 |
| R2 | 深色／羊皮紙模式實機視覺對比 | PENDING | 切換 `🌓` 確認萬神殿與元老院於雙模式下皆清晰無字色衝突。 |
| R3 | 手機版（390px）零橫向捲動與觸控熱區 | PENDING | 實機檢查萬神殿／元老院彈窗無水平捲動、「美索不達米亞」無截斷、點擊檢視神祇與政令順暢。 |
| R4 | 正式站點 PWA 快取升級與冷快取無閃爍 | PENDING | 確認舊版 SW 不中斷對局、重開分頁升級至 `7wd-20261211-r4-pantheon-agora-ui` 且無 404。 |
