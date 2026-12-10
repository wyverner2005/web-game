# Muse AI 部署指令（MUSE_DEPLOY_PROMPT.md）

請將以下指令直接交給 **Muse AI** 執行正式部署與線上驗收：

---

```text
請幫我部署「七大奇蹟：對決（7 Wonders Duel）v3.0.0-gt-pwa.1 — Grand Tabletop, PWA, Cost Audit & P0 Image Performance Fix」至 GitHub 專案 wyverner2005/web-game 的 7-wonders-duel/ 目錄。

1. 來源交付包：
   請從 Google Drive「七大奇蹟：對決 / Grand-Tabletop-PWA-v3.0.0」資料夾下載完整可部署壓縮檔：
   7-wonders-duel-grand-tabletop-pwa.zip

2. 部署範圍與安全限制：
   - 僅更新 wyverner2005/web-game 倉庫中的 7-wonders-duel/ 目錄（基準 commit: c8c8bac837a5260e4aa6e680d7f2d4aa5b59f0cb）。
   - 絕對不可修改或刪除倉庫內其他遊戲目錄（如 gwent/）。
   - 請確認以下新檔與更新檔皆已正確提交：
     index.html, manifest.webmanifest, sw.js, ASSET_MANIFEST.json, card-art.js,
     duel-cloud.mjs, duel-cloud-config.mjs, firestore.rules,
     css/tailwind.min.css, css/grand-tabletop.css,
     js/build-version.js, js/image-manager.js, js/save-migration.js,
     js/device-settings.js, js/card-audit-integrity.js, js/inspector-2.js, js/pwa-manager.js,
     icons/*.png, art/*, leaders/*, tests/*.mjs, 以及所有 *.md 報告。
   - 若有 Firebase CLI 權限，請同步將 7-wonders-duel/firestore.rules 部署至專案 web-app-885cf（已補上 'master' AI 難度權限）。

3. Commit 訊息建議：
   feat(7-wonders-duel): v3.0.0-gt-pwa.1 Grand Tabletop, PWA, cost audit & P0 image performance fix

4. 部署完成後線上驗收清單（請逐項回報結果）：
   - 開啟 https://wyverner2005.github.io/web-game/7-wonders-duel/
   - 確認 DevTools Application -> Service Workers 已註冊，Scope 嚴格為 /web-game/7-wonders-duel/
   - 確認 Cache Storage 建立 7wd-shell-3.0.0-gt-pwa.1 與 7wd-art-v1-e756a25f3c
   - 確認 Network 無 cdn.tailwindcss.com、無 jszip.min.js（未匯入 ZIP 時）、無破圖
   - 驗證冷快取與暖快取戰場載入時間、離線單人 AI 對戰、Card Codex 201 張圖卡、設定「圖片與離線資源」面板
   - 驗證 Google 登入（含 iOS PWA / popup 受限時 redirect 流程）與跨裝置雲端同步狀態顯示
```
