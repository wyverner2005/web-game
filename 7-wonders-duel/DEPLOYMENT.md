# 《七大奇蹟：對決》部署指南 (DEPLOYMENT)

本指南適用於將 **v3.1.0 大師級 AI 升級版** 部署至 GitHub Pages（`wyverner2005/web-game/7-wonders-duel/`）並同步更新 Firebase Firestore 安全規則。

## 一、部署前確認事項

1. **基準來源**：本版本已完整整合 GitHub PR #12（commit `391b045`）之所有修正，**可直接覆蓋 `7-wonders-duel/` 目錄**，不需另外手動套用 PR #12。
2. **必備檔案確認**（壓縮包內 `7-wonders-duel/` 目錄皆已齊全）：
   - 核心程式：`index.html`、`master-ai-engine.js`、`master-ai-worker.js`、`card-art.js`、`duel-cloud.mjs`、`duel-cloud-config.mjs`
   - PWA 與快取：`manifest.webmanifest`、`sw.js`、`duel-app-icon.svg`、`duel-app-icon-180.png`、`duel-app-icon-512.png`
   - 雲端規則：`firestore.rules`
   - 素材與音效：`art/`、`leaders/`、`duel-hud-icons.webp`、`leader-thumbnails.webp`、`battle-music.mp3`
   - 文件：`CHANGELOG.md`、`DEPLOYMENT.md`、`QA_REPORT.md`、`AI_STRATEGY_REPORT.md`

## 二、GitHub Pages 部署步驟

```bash
# 1. 進入專案根目錄並確認分支狀態（建議從 main 或最新合併分支出發）
cd /path/to/web-game
git status
git pull origin main

# 2. 解壓縮並覆蓋 7-wonders-duel/ 目錄
unzip -o 7-wonders-duel-master-ai-upgrade.zip -d .

# 3. 靜態語法檢查（確保部署零語法錯誤）
node --check 7-wonders-duel/master-ai-engine.js
node --check 7-wonders-duel/master-ai-worker.js
node --check 7-wonders-duel/sw.js
node --check 7-wonders-duel/card-art.js
node --check 7-wonders-duel/duel-cloud.mjs

# 4. 提交並推送至 GitHub
git add 7-wonders-duel/
git commit -m "feat(7wd): upgrade Master AI engine with Web Worker, redefine difficulty tiers, and finalize PR #12 PWA/render fixes"
git push origin main
```

等待 GitHub Pages 自動建置完成（通常 1–2 分鐘），網址為：`https://wyverner2005.github.io/web-game/7-wonders-duel/`。

## 三、Firebase Firestore Rules 部署（必做）

本次新增 `master` 難度，若未同步部署新版 `firestore.rules`，玩家在**大師難度**完賽後的雲端戰績寫入將因舊版規則僅允許 `['easy', 'normal', 'hard']` 而被拒絕。

```bash
# 在具備 Firebase CLI 與目標專案權限的環境中執行
cd /path/to/web-game/7-wonders-duel
firebase deploy --only firestore:rules
```

> **規則相容說明**：新版 `firestore.rules` 同時允許 `['easy', 'normal', 'hard', 'master']`，不影響既有歷史戰績讀取與舊版客戶端過渡。

## 四、上線後快取與實機驗證清單

1. **Service Worker 原子更新**：
   - 開啟 `https://wyverner2005.github.io/web-game/7-wonders-duel/` 後，DevTools → Application → Service Workers 應見到新版 `7wd-20261211-r2-master` 進入 `waiting`（不中斷進行中的對局），待所有分頁關閉重開後自動接管。
   - 若要於測試裝置立即切換，可在 DevTools 手動點選 `skipWaiting` 或重新開啟無痕視窗。
2. **舊存檔驗證**：
   - 若裝置原有 `hard` 難度未完成對局，首頁應顯示「單人對戰 · 一般」且可順利續戰，存檔不會遺失。
3. **大師 AI 與 Web Worker 驗證**：
   - 開啟一局「大師」難度，確認 Network 分頁載入 `master-ai-worker.js?v=master-ai-1` 與 `master-ai-engine.js?v=master-ai-1`（HTTP 200），且 AI 思考時介面按鈕、捲動與卡牌放大保持流暢不卡頓。
4. **桌機全螢幕與 iPhone PWA 實機檢查**：
   - 桌機點擊頂部「全螢幕」切換，確認進出不影響對局狀態與三欄版面。
   - iPhone Safari 點擊「加入主畫面」，確認主畫面圖示正確顯示 `duel-app-icon-180.png`，並在 standalone 模式測試 Google 登入（含 redirect 備援）與跨裝置存檔同步。

## 五、快速回滾方案

若上線後發現嚴重問題，可使用 Git 直接還原：

```bash
git revert HEAD
git push origin main
```

（`firestore.rules` 維持允許 `['easy', 'normal', 'hard', 'master']` 向下相容，回滾前端時無需回滾規則。）
