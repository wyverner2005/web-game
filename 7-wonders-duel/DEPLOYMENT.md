# 《七大奇蹟：對決》v3.2.0 部署指南 (DEPLOYMENT)

- **目標專案**：`wyverner2005/web-game` → `7-wonders-duel/`
- **整合基準**：`origin/main` commit `b88f88b`（已完整整合 PR #12、Master AI v3.1.0、`75ba223` 桌機全螢幕按鈕修正、`b88f88b` SW `cache:'reload'`）
- **最新 PWA 快取版本**：`7wd-20261211-r4-pantheon-agora-ui`

## 一、部署步驟（GitHub Pages）

```bash
cd /path/to/web-game
git checkout main
git pull origin main

# 解壓完整部署包覆蓋 7-wonders-duel/
unzip -o 7-wonders-duel-v3.2-pantheon-agora-ui.zip -d .

# 靜態語法與素材完整性檢查
node --check 7-wonders-duel/sw.js
node --check 7-wonders-duel/card-art.js
node --check 7-wonders-duel/master-ai-engine.js
node --check 7-wonders-duel/master-ai-worker.js
node --check 7-wonders-duel/duel-cloud.mjs

git add 7-wonders-duel/
git commit -m "feat(7wd): beautify Pantheon & Agora UI with 5-pantheon SVG card backs and sync fullscreen/PWA v3.2"
git push origin main
```

## 二、Firebase Firestore Rules 確認

若先前 v3.1.0 尚未部署過 `firestore.rules`，請同步執行：
```bash
cd /path/to/web-game/7-wonders-duel
firebase deploy --only firestore:rules
```

## 三、上線後必做實機驗收清單

1. **電腦版 Chrome 全螢幕按鈕實測**：
   - 開啟 `https://wyverner2005.github.io/web-game/7-wonders-duel/`（建議先無痕或關閉重開分頁讓 `7wd-20261211-r4-pantheon-agora-ui` 接管）。
   - 確認頂部工具列在 `🔊` 與 `🌓` 之間明確顯示「⛶ 全螢幕」文字按鈕。
   - 點擊進出全螢幕，確認文字切換為「⤢ 退出全螢幕」且不影響對局狀態與三欄版面。
2. **萬神殿與元老院視覺檢核**：
   - 時代 I 確認五大神系卡背一眼辨識、「美索不達米亞」無截斷、空位顯示神殿柱紋理與編號。
   - 時代 II 確認可召喚金框高光、不可召喚降亮並顯示「不足」、折扣價格金色強調。
   - 元老院確認青綠／珊瑚紅控制方、右上金色鎖頭互不遮擋、方塊 `≥4` 自動顯示 `×N`，並檢核深色與羊皮紙模式。
3. **手機版 (390px) 與 PWA**：
   - 確認無橫向捲動、萬神殿／元老院彈窗點擊順暢、DevTools Application → Service Workers 顯示 `7wd-20261211-r4-pantheon-agora-ui` 且所有 `assets/ui/*.svg` 與 PNG 圖示 HTTP 200。
