# VERSION — Civilization: A New Dawn

- **版本號（SemVer）**：`3.7.0`
- **版本代號**：`V3.7 Strategic Clarity`
- **快取／標籤識別**：`v3-7-0`
- **發佈日期**：`2026-12-10`
- **基準版本**：`V3.6.1`
- **App 名稱（PWA）**：`Civilization — A New Dawn`

## 已知問題與待辦／未完成項目（Known Issues & Follow-ups）
1. **實體裝置與 HTTPS 線上驗收尚未執行**：iOS Safari PWA 獨立模式安全區、Android Chrome 安裝與離線啟動、真實 Google OAuth／Firestore `onSnapshot` 跨裝置衝突測試，以及 1440p／4K／32 吋 1080p 實體螢幕閱讀體驗，均於 `QA-REPORT.md` 標記為 `Not Tested`，須於 GitHub Pages 部署後補測。
2. **桌機 1440p／4K 與超寬螢幕微調空間**：已於 `styles.css` 加入對應媒體查詢與可調側欄寬度、字體與卡牌尺寸設定，若於 32 吋 1080p 實體螢幕體驗後希望進一步微調預設比例，可直接在遊戲內「設定 → 顯示設定」即時調整（本機儲存），或於 V3.7.1 微調預設常數。
3. **本機 `file://` 開啟無法註冊 Service Worker**：PWA Service Worker 與 `manifest.webmanifest` 依瀏覽器安全規範，僅於 `https://`（如 GitHub Pages）或 `http://localhost` 環境啟用；本機直接點開 `index.html` 時將自動略過 SW 註冊而不報錯。
4. **Firebase 雲端模組依賴上層共用路徑**：本遊戲透過 `../../../shared/cloud-panel.mjs` 載入共用雲端面板，獨立解壓於非 `web-game/civilization/` 結構時將自動退回純本機存檔模式（畫面顯示「本機模式」）。
