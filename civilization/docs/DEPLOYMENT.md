# DEPLOYMENT — Civilization: A New Dawn V3.7.0

本指南供部署人員或 **Muse AI** 將 V3.7.0 安全部署至 GitHub Pages（`https://wyverner2005.github.io/web-game/civilization/`）。

## 1. 部署前安全檢查
1. **確認使用者已明確授權部署**：請勿在未經確認下直接覆蓋線上正式站。
2. **確認目標目錄**：僅更新 `web-game/civilization/` 目錄內的檔案，**切勿修改**上層的 `web-game/shared/cloud-panel.mjs` 或其他遊戲資料夾（如 `gwent/`）。
3. **備份現有版本**：部署前先確認 git 工作樹乾淨，並為目前線上的 V3.6.1 建立備份標籤（如 `git tag backup-civ-v3-6-1`）。

## 2. 檔案解壓與覆蓋步驟
1. 從 Google Drive `V3.7` 資料夾取得 `civilization-v3.7-complete.zip`。
2. 解壓至本機 `web-game/civilization/`（確保 `index.html`、`manifest.webmanifest`、`sw.js`、`styles.css`、`icons/`、`js/`、`assets/` 位於 `web-game/civilization/` 根目錄下）。
3. 確認以下 V3.7 新增檔案皆已就位：
   - `manifest.webmanifest`
   - `sw.js`
   - `js/version.js`（版本應為 `3.7.0` / `v3-7-0`）
   - `js/services/pwa.js`
   - `icons/icon-192.png`
   - `icons/icon-512.png`
   - `icons/icon-maskable-512.png`
   - `icons/apple-touch-icon.png`
   - `docs/CHANGELOG.md`、`docs/DEPLOYMENT.md`、`docs/QA-REPORT.md`、`docs/VERSION.md`

## 3. GitHub Pages 路徑與 PWA 驗證要點
- `manifest.webmanifest` 使用相對路徑 `start_url: "./index.html"` 與 `scope: "./"`，可正確運作於 `https://wyverner2005.github.io/web-game/civilization/` 子目錄下，無須修改絕對路徑。
- `sw.js` 註冊範圍為 `./`，快取前綴為 `civ-new-dawn-v3-7-0-*`；部署上線後，舊版快取將於 `activate` 階段自動清除，且不會影響 `web-game/` 下其他遊戲。
- `index.html` 參照 `../shared/cloud-panel.mjs`（實際模組於 `js/services/storage.js` 參照 `../../../shared/cloud-panel.mjs`），請確認上層 `shared/cloud-panel.mjs` 檔案仍存在於 repo 中。

## 4. 上線後實機驗收清單
部署至 GitHub Pages 後，建議依序於實機確認：
1. **版本顯示**：首頁與設定視窗顯示 `V3.7.0 (v3-7-0)`，且瀏覽器 DevTools → Application → Service Workers 顯示 `sw.js` 啟動成功。
2. **PWA 安裝**：
   - Android Chrome：網址列或設定面板可觸發「安裝應用程式」，獨立開啟無網址列。
   - iPhone Safari：點「分享 → 加入主畫面」後開啟，底部按鈕未被 Home Indicator 遮擋。
3. **Firebase 雲端登入與跨裝置同步**：
   - 於一般瀏覽器與 PWA 獨立模式各測試一次 Google 登入。
   - 確認雲端存檔同步正常，且裝置 A 調整字體／領土透明度後，裝置 B 的顯示設定不會被覆蓋。
4. **桌機全螢幕與大螢幕**：於 Chrome／Edge 測試 1080p／1440p／4K，按右上角「全螢幕」與 `Esc` 確認地圖視角與對局狀態保留。

## 5. 回滾方式（Rollback）
若上線後發現嚴重問題，可立即透過 git 回滾至備份標籤：
```bash
git checkout backup-civ-v3-6-1 -- civilization/
git commit -m "Rollback Civilization to V3.6.1"
git push origin main
```
並通知測試端清除站點 Service Worker 快取。
