# 部署與 Firebase 設定說明（DEPLOYMENT — v1.0.1）

本文件提供 **GitHub Pages 靜態部署（待審查通過後交由 Muse 執行）** 與 **Firebase Firestore 安全規則合併** 步驟。

---

## 一、GitHub Pages 部署（Muse 執行）

- **目標 Repository**：`wyverner2005/web-game`
- **目標部署子目錄**：`citadels-duel/`
- **預期公開網址**：`https://wyverner2005.github.io/web-game/citadels-duel/`

### 部署步驟
1. 下載並完整解壓 `citadels-duel-v1.0.1-release.zip`（本檔為完整可部署版本，非差異補丁）。
2. 將解壓後的 `citadels-duel/` 放置於 `web-game` repository 根目錄下（覆蓋或新增 `web-game/citadels-duel/`）。
3. 執行自動化測試與壓力測試確認完整無誤：
   ```bash
   cd citadels-duel
   npm test
   npm run stress
   ```
4. 提交並推送至 GitHub Pages 分支（例如 `main`）：
   ```bash
   git add citadels-duel/
   git commit -m "feat(citadels-duel): deploy Citadels Duel v1.0.1"
   git push origin main
   ```
5. 若 `web-game` 入口首頁有遊戲導覽卡片，請新增「富饒之城：對決 Citadels Duel（非官方桌遊數位版）」指向 `./citadels-duel/`。

---

## 二、Firebase 路徑統一與安全規則合併（重要）

本專案沿用 `web-game` 既有的 Firebase 專案 **`web-app-885cf`**，前端設定檔位於 `firebase-config.mjs`（不含任何 Admin SDK 私鑰）。

- **單人 AI 跨裝置存檔路徑**：`gameAccounts/{uid}/games/citadels-duel`
- **單人戰績紀錄路徑**：`citadelsDuelAccounts/{uid}/results/{matchId}`
- **線上雙人房間（開發中預留，v1.0.1 前端入口已安全停用）**：`citadelsDuelRooms/{roomId}`、`private/{seatUid}`、`mailboxes/{recipientUid}`

> **禁止整份覆蓋線上 `firestore.rules`！** 請務必詳閱並依循同目錄下的 **`FIREBASE_RULES_MERGE.md`** 將專用片段合併進現有共用規則後再部署：
```bash
firebase deploy --only firestore:rules --project web-app-885cf
```

同時確認 Firebase Console → Authentication → Settings → Authorized domains 已包含 `wyverner2005.github.io`。

---

## 三、PWA 版本管理規範
每次更新版本時，須同步遞增以下三處版本常數（`index.html` 不加 `?v=` 查詢參數，統一由 `sw.js` `CACHE_VERSION` 控制原子預快取）：
1. `js/data.js`：`APP_VERSION`（目前 `1.0.1`）
2. `sw.js`：`CACHE_VERSION`（目前 `'citadels-duel-v1.0.1'`）
3. `package.json`：`version`（目前 `"1.0.1"`）
