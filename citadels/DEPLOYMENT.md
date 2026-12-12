# 部署與 Firebase 設定說明（DEPLOYMENT）

本文件提供 GitHub Pages 靜態部署（交由 Muse 執行）與 Firebase Firestore 安全規則合併步驟。

## 一、GitHub Pages 部署步驟（Muse 執行）

- **目標 Repository**：`wyverner2005/web-game`
- **目標子目錄**：`citadels/`（與 `citadels-duel/` 完全獨立，**切勿修改其他既有遊戲專案**）
- **預定公開網址**：`https://wyverner2005.github.io/web-game/citadels/`

### 操作步驟

1. 解壓 `citadels-classic-v1.zip`，確認內含完整 `citadels/` 目錄內容（`index.html`、`rules.html`、`codex.html`、`styles.css`、`manifest.json`、`sw.js`、`firebase-config.mjs`、`cloud-sync.mjs`、`icons/`、`js/`、`tests/`）。
2. 將該目錄放置於 `wyverner2005/web-game` 根目錄下的 `citadels/`。
3. 執行本機驗證：
   ```bash
   cd citadels
   npm run verify
   ```
4. 提交並推送至 GitHub Pages 分支（如 `main`）：
   ```bash
   git add citadels/
   git commit -m "feat(citadels): deploy Citadels Classic 2000 + Dark City v1.0.0"
   git push origin main
   ```

## 二、Firebase 設定與 Firestore Security Rules

本專案沿用 `wyverner2005/web-game` 既有的 Firebase 專案 `web-app-885cf`（公開設定位於 `firebase-config.mjs`），並使用獨立存檔識別碼 `CLOUD_GAME_ID = 'citadels-classic'`，絕不與其他遊戲存檔衝突。

### 1. 檢查 Authorized Domains
請於 Firebase Console → Authentication → Settings → Authorized domains 確認已列有：
- `wyverner2005.github.io`
- `localhost`

### 2. 合併 Firestore Security Rules（切勿覆蓋既有其他遊戲規則）
將本專案 `firestore.rules` 中的以下區塊**合併**進既有的統一 `firestore.rules` 後再部署：
- `match /gameAccounts/{uid}/games/{gameId}`（單人跨裝置存檔）
- `match /citadelsClassicAccounts/{uid}/results/{resultId}`（對戰歷史紀錄）
- `match /citadelsClassicRooms/{roomId}` 與 `secrets/{playerUid}`（V2 線上多人隱藏資訊隔離預留）

```bash
firebase deploy --only firestore:rules --project web-app-885cf
```

## 三、版本升級與 Service Worker 快取規範

未來發佈更新時，請同步遞增以下三處版本號，避免新舊 JS 混版：
1. `js/data.js` → `APP_VERSION`
2. `sw.js` → `CACHE_VERSION`（例如改為 `citadels-classic-v1.0.1`）
3. `package.json` → `version`
