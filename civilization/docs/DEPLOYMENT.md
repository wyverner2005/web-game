# Civilopedia 2.0 部署與驗收指南（DEPLOYMENT.md）

## 1. 部署目標路徑（不另建重複網站）
- **GitHub Repository**：`wyverner2005/web-game`
- **目標目錄**：`civilization/`
- **正式網址**：
  - 遊戲首頁：`https://wyverner2005.github.io/web-game/civilization/`
  - 文明百科與規則書：`https://wyverner2005.github.io/web-game/civilization/rules.html`

## 2. 本次 Civilopedia 2.0 新增與變更檔案清單
僅更新規則頁與新增 Civilopedia 專屬模組，**完全未更動 V3.6.1 遊戲引擎（`js/engine/*`）、遊戲 UI（`js/ui/app.js`, `inspector.js` 等）、Firebase 雲端存檔（`js/services/cloud.js`）與 `index.html`**，確保零破壞風險：

- **更新**：
  - `rules.html`（全面升級為 Civilopedia 2.0 互動文明百科）
  - `docs/CHANGELOG.md`（新增 Civilopedia 2.0 版本紀錄）
- **新增**：
  - `css/civilopedia.css`（桌機三欄／全螢幕／手機單欄、羊皮紙古金與深色護眼樣式）
  - `js/data/civilopedia-data.js`（共用規則資料層，直接匯入 `js/data/*.js` 與 `js/services/assets.js`，零重複資料庫）
  - `js/ui/civilopedia-svg.js`（六大行動繁體中文六角地圖與轉盤 SVG 視覺圖解）
  - `js/ui/civilopedia.js`（本體／TI 切換、GWENT 風格完整卡牌百科、燈箱滑動、隔離規則實驗室與深層連結路由）
  - `docs/RULES_AUDIT.md`（P0 官方規則 12 大項目校對與引擎差異報告）
  - `docs/QA_REPORT.md`（自動化與功能驗收測試報告）
  - `docs/DEPLOYMENT.md`（本部署指南）

## 3. 部署步驟（供 Muse 執行）
1. 下載 Google Drive `22-文明帝國：新黎明＋未知領域 (Terra Incognita) / Civilopedia 2.x / civilization-civilopedia-2.0.zip`。
2. 備份目前 `web-game/civilization/`（確保 V3.6.1 正在進行之 P0 修正不遺失）。
3. 解壓覆蓋至 `web-game/civilization/`（或僅同步上述新增／更新檔案）。
4. 本機啟動靜態伺服器（如 `npx serve` 或 `python3 -m http.server`）驗證：
   - `index.html` 正常載入、Firebase 登入與存檔正常、點擊「圖文規則書」可進入 `rules.html`。
   - `rules.html` 無 Console Error、無破圖、本體／TI 切換、六大行動 SVG、GWENT 卡牌百科搜尋／放大／左右滑動、互動規則實驗室與深層連結（如 `rules.html#industry-build-city`、`rules.html#codex/leader_rome`）皆正常。
   - 手機版（390×844）與桌機大螢幕（1440+）及全螢幕閱讀模式皆無水平捲動破版。
5. 確認無誤後 `git add civilization/`、`git commit -m "feat(civilization): upgrade rules.html to Civilopedia 2.0"` 並 `git push origin main`。

## 4. 快取與版本管理
- 所有 Civilopedia 2.0 專屬資源皆已加上 `?v=cp2-0-0` 版本參數，既有的 V3.6.1 遊戲模組維持 `?v=v3-6-1-rc2`，不會在玩家對戰中強制重新載入。
- Civilopedia 2.0 僅使用獨立 `localStorage` 鍵值（`civ2_cp_*`），與正式遊戲存檔及 Firebase Firestore 完全隔離。

## 5. 後續階段路線圖
- **Civilopedia 2.1**：遊戲內情境式規則助手（ⓘ 入口整合進 Inspector）、非法操作 ✓/✗ 原因明細、遊戲內深層連結跳轉與行政區／事件視覺化。
- **Civilopedia 2.2**：12 個完整互動規則實驗室、8 章節新手劇本教學與正式遊戲下回合行政區收益預測。
