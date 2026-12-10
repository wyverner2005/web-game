# 綜合 QA 驗收報告（QA_REPORT.md）

執行日期：2026-12-10 ｜ 建置版本：`3.0.0-gt-pwa.1` ｜ 基準 Commit：`c8c8bac`

## 1. 自動化測試總表

| 測試套件 | 通過 / 總數 | 狀態 |
|---|---|---|
| JS/MJS 與 `index.html` 內嵌腳本語法檢查 | 12 / 12 | ✅ 通過 |
| `tests/check-images.mjs`（圖卡映射、大小寫、SHA-256 雜湊、CDN 清除） | 100%（203/203 素材） | ✅ 通過 |
| `tests/audit-cards.mjs`（213 實體／194 圖卡資料稽核） | 35 / 35 | ✅ 通過 |
| `tests/test-rules-cost.mjs`（`computeBuildCost()` 與核心／擴充規則回歸） | 18 / 18 | ✅ 通過 |
| `tests/test-migration.mjs`（舊存檔 v1→v2 非破壞性遷移＋備份） | 13 / 13 | ✅ 通過 |

## 2. 多解析度 Playwright 截圖與視覺驗證

| 截圖檔名 | 解析度 | 版面模式 | 牌陣卡寬 | 可見圖片（破圖數） | JS 錯誤數 | 結果 |
|---|---|---|---|---|---|---|
| `desktop-1920x1080.png` | 1920×1080 | 三欄 Grand Tabletop | 111 px | 39（破圖 0） | 0 | ✅ 通過 |
| `desktop-2560x1440.png` | 2560×1440 | 三欄 Grand Tabletop | 183 px | 39（破圖 0） | 0 | ✅ 通過 |
| `desktop-3840x2160.png` | 3840×2160 | 三欄 Grand Tabletop | 240 px | 39（破圖 0） | 0 | ✅ 通過 |
| `mobile-390x844-portrait.png` | 390×844 | 單欄行動版 | 46 px | 35（破圖 0） | 0 | ✅ 通過 |
| `mobile-844x390-landscape.png` | 844×390 | 單欄行動版 | 76 px | 30（破圖 0） | 0 | ✅ 通過 |
| `ipad-768x1024-portrait.png` | 768×1024 | 單欄行動版 | 73 px | 30（破圖 0） | 0 | ✅ 通過 |
| `ipad-1024x768-landscape.png` | 1024×768 | 三欄 Grand Tabletop | 74 px | 39（破圖 0） | 0 | ✅ 通過 |
| `codex-1920x1080.png` | 1920×1080 | Card Codex 圖鑑（201 張） | — | 0 破圖 | 0 | ✅ 通過 |
| `offline-resources-panel.png` | 1920×1080 | 圖片與離線資源設定面板 | — | 0 破圖 | 0 | ✅ 通過 |

## 3. 實測中發現並已修復的問題
1. **`firestore.rules` 漏列 `'master'` 難度**：已補齊，避免大師難度雲端寫入被拒。
2. **`index.html` 內嵌樣式 `max-width: 1640px !important` 覆蓋大螢幕寬度**：已修正為 `min(100vw, 3840px)`，2K/4K 卡寬順利擴展至 183px / 240px。
3. **`js/inspector-2.js` 顯示 `[object Object]`**：`cardExplanation()` 回傳陣列結構，已修正為正確中文效果文字。
4. **`js/save-migration.js` 遷移時覆寫 Theano 動態領袖費用**：自動化測試攔截後已立即修復。
5. **Card Codex 網格在 flex 彈窗中高度塌陷**：目視截圖發現後已於 `css/grand-tabletop.css` 修正並重新截圖驗證。

## 4. 已知限制與未驗證實體環境（誠實標註）
- **實體 iPhone 13 Pro Safari / iOS PWA、Android Chrome/PWA、實體 iPad、實體桌機 Chrome/Edge 線上 HTTPS Service Worker 與真實 Google 帳號跨裝置同步**：於 VM 沙盒無法取得實體硬體與真實登入憑證，標記為 **⚠️ 未驗證（待 Muse AI 部署後進行實機驗收）**。
