# 部署指南（DEPLOYMENT.md）

本交付包為**完整可部署靜態版本**，請由 Muse AI 部署至 GitHub 專案 `wyverner2005/web-game` 的 `7-wonders-duel/` 目錄，對應正式網址為：
`https://wyverner2005.github.io/web-game/7-wonders-duel/`

## 部署前確認
1. 解壓 `7-wonders-duel-grand-tabletop-pwa.zip`，確認包含：
   - `index.html`、`manifest.webmanifest`、`sw.js`、`ASSET_MANIFEST.json`、`card-art.js`
   - `duel-cloud.mjs`、`duel-cloud-config.mjs`、`firestore.rules`
   - `css/tailwind.min.css`、`css/grand-tabletop.css`
   - `js/build-version.js`、`js/image-manager.js`、`js/save-migration.js`、`js/device-settings.js`、`js/card-audit-integrity.js`、`js/inspector-2.js`、`js/pwa-manager.js`
   - `icons/`（192、512、maskable-512、apple-touch-icon）
   - `../7-wonders-duel/art/`（137 檔）、`leaders/`（60 檔）、`../7-wonders-duel/duel-hud-icons.webp`、`../7-wonders-duel/leader-thumbnails.webp`、`../7-wonders-duel/battle-music.mp3`
2. **禁止**覆蓋倉庫內其他遊戲資料夾（例如 `gwent/`）；本 PWA Scope 嚴格限制於 `/web-game/7-wonders-duel/`。
3. **Firebase Security Rules 更新**：本次於 `firestore.rules` 補上 `'master'` 難度允許條件，請同步部署至 Firebase 專案 `web-app-885cf`：
   ```bash
   firebase deploy --only firestore:rules --project web-app-885cf
   ```
4. **上線後必做線上實測**（因 VM 沙盒環境無實體行動裝置且 Chromium 政策限制 localhost HTTP）：
   - 確認 `https://wyverner2005.github.io/web-game/7-wonders-duel/sw.js` 正常註冊且 Scope 為 `/web-game/7-wonders-duel/`。
   - 確認 Cache Storage 建立 `7wd-shell-3.0.0-gt-pwa.1` 與 `7wd-art-v1-e756a25f3c`。
   - 於 iPhone 13 Pro Safari、iOS 主畫面 PWA、Android Chrome/PWA、桌機 Chrome/Edge 驗證 Google 登入、跨裝置續玩、離線對戰與更新提示。
