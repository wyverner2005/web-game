# PWA 與 Firebase 驗收報告（PWA_FIREBASE_REPORT.md）

## 1. PWA 架構檢查（靜態與程式驗證 ✅）
- `manifest.webmanifest`：`display: "standalone"`、`scope: "./"`、`start_url: "./"`，附 192×192、512×512、maskable 512×512 與 Apple Touch Icon（180×180）。
- `sw.js`：嚴格限縮於 `self.registration.scope`（`/web-game/7-wonders-duel/`），雙層快取（`7wd-shell-3.0.0-gt-pwa.1`、`7wd-art-v1-e756a25f3c`），安全更新不中斷對局。
- iOS / Android 樣式：已處理 `viewport-fit=cover`、`safe-area-inset-*`、`100dvh`、無障礙縮放與手動加入主畫面教學。
- 離線單人 AI：已於 Headless Chromium 中斷所有外部 HTTP 請求實測通過（本機 27 KB Tailwind CSS + 全套離線圖卡正常遊玩，0 破圖）。

## 2. Firebase 雲端同步與安全規則檢查
- 保留既有 `duel-cloud.mjs` 專案（`web-app-885cf`）與 Firestore 路徑（`duelAccounts/{uid}/state/checkpoint`、`duelAccounts/{uid}/results/{matchId}`），維持 `onSnapshot`、`revision`、`runTransaction`、pending queue 與衝突處理完全相容。
- 新增五種清楚同步狀態：`已同步`、`同步中`、`離線`、`同步失敗`、`存檔衝突`。
- 新增 popup 受限降級流程（偵測 `auth/popup-blocked`、`auth/operation-not-supported-in-this-environment` 或 iOS Standalone PWA 時自動改用 `signInWithRedirect` 並於啟動時處理 `getRedirectResult`）。
- **修復發現的規則缺陷**：原本 `firestore.rules` 僅允許 `difficulty in ['easy', 'normal', 'hard']`，導致「大師（`master`）」對局無法寫入雲端對戰紀錄；本次已於 `firestore.rules` 補上 `'master'`。

## 3. 實體裝置與線上環境驗收狀態（誠實標記）
| 項目 | 狀態 | 說明 |
|---|---|---|
| 桌機 Headless Chromium（1920/2560/3840、離線渲染、DOM 複用、0 破圖） | ✅ 已驗證 | 見 `QA_REPORT.md` 與 `screenshots/` |
| 桌機 Chrome / Edge 實體瀏覽器＋全螢幕 API＋HTTPS SW 註冊 | ⚠️ 未驗證（待部署後線上實測） | VM 沙盒無法對外部 GitHub Pages 實機操作 |
| iPhone 13 Pro Safari / iOS 主畫面 PWA / Google Redirect 返回 App | ⚠️ 未驗證（無實體 iOS 裝置） | 已實作 `signInWithRedirect` 與 safe-area，需實機驗收 |
| Android Chrome / PWA（直向與橫向） | ⚠️ 未驗證（無實體 Android 裝置） | 視窗 RWD 已於模擬器截圖驗證 |
| iPad 實體平板（直向與橫向） | ⚠️ 未驗證（無實體 iPad） | 768×1024 與 1024×768 視窗版面已截圖驗證 |
| 同帳號跨裝置續玩、雙裝置同時修改衝突、不同帳號隔離 | ⚠️ 未驗證（需真實 Google 帳號於線上實測） | 程式碼與 `firestore.rules` 已完成靜態稽核 |
