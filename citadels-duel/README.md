# 富饒之城：對決（Citadels Duel）非官方桌遊數位版 v1.0.1

《富饒之城：對決》（Citadels Duel，2026 獨立雙人版本）**非官方桌遊數位版**，提供完整的 **單人四級公平 AI** 與 **本機雙人對戰（含暗牌交接幕）**，支援 Google 跨裝置單人存檔同步、PWA 離線遊玩、Card Codex 卡牌圖鑑、行動羅盤與獨立規則指南。

> **線上雙人狀態（v1.0.1）**：因本作含大量跨玩家隱藏資訊（角色暗選、交換、刺殺、偷竊），為確保對手絕無法透過瀏覽器工具窺視暗牌，線上雙人入口於 `v1.0.1` 暫時停用並標示開發中，待後續部署權威後端（Cloud Functions）後開放。

> **預定 GitHub Pages 網址**：`https://wyverner2005.github.io/web-game/citadels-duel/`

## 本機執行與驗證

```bash
# 1. 單元、規則、動態城市邊界、同步競態與安全性測試（11 項）
npm test

# 2. 500 場固定種子四級 AI 交叉對戰壓力測試
npm run stress

# 3. 本機靜態伺服器預覽
python3 -m http.server 8080
```

## 文件索引
- `CHANGELOG.md`：v1.0.0 → v1.0.1 完整修正紀錄
- `DEPLOYMENT.md`：GitHub Pages 部署與 PWA 版本管理規範
- `FIREBASE_RULES_MERGE.md`：共用 `web-app-885cf` Firebase 專案之安全規則合併片段與驗收步驟
- `QA_REPORT.md`：自動化測試、500 場 AI 壓力測試結果與待實機驗收清單
- `RULES_AND_ASSETS.md`：2026 正式雙人規則參考來源與全原創本地化素材授權說明
