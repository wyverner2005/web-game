# GWENT v2.0 — 戰場重生 Battlefield Reborn

純靜態 HTML / CSS / JavaScript 實作的《巫師 3》經典昆特牌網頁版升級版本，保留 100% 原版規則、官方 84 張卡牌素材、四大陣營、三段難度 AI 與 Firebase 跨裝置設定同步，無須任何建置步驟即可直接部署於 GitHub Pages。

## v2.0 核心升級亮點

- **中古奇幻視覺升級**：以 `#171610` 深木質戰場、`#302A20` 皮革次背景、`#B49A62` 古銅金邊框、`#E4D4AF` 羊皮紙文字、`#657C69` 增益與 `#94504A` 減益重塑視覺層次。
- **直覺出牌與即時目標引導**：選取任何手牌立即顯示能力摘要、戰力預覽與合法戰列／目標的金色呼吸邊框（不合法目標降暗）；支援直接點擊戰列或單位完成出牌，桌機亦支援滑鼠拖曳出牌。
- **無副作用即時戰力預測**：直接複用 `GwentEngine` 計算規則於隔離模擬複本，準確預覽緊密連結、士氣提升、指揮號角、灼燒摧毀名單、天氣／晴天、敏捷選列、誘餌回收、醫護復活與領袖能力，絕不修改實戰狀態或洩露未知牌庫內容。
- **雙平台獨立響應式介面**：
  - **手機版（`< 1024px`）**：單屏直覺戰場＋固定三鍵底部操作列（`領袖能力 ｜ 當前主要操作 ｜ 結束出牌`），支援安全區域、44px 觸控區與直向／橫向流暢捲動。
  - **桌機版（`>= 1024px`，支援 `1920×1080`）**：獨立三欄佈局（左：雙方戰況與控制、中：主戰場與手牌、右：即時卡牌詳情／戰力預測＋AI 最新行動與戰況時間軸）。
- **統一卡牌檢視系統與全部手牌展開**：統一全遊戲 8 大入口大圖輪播（支援滑動、鍵盤左右鍵與情境按鈕），並新增「展開全部手牌」（依戰力／戰列／能力排序）。
- **事件驅動戰場特效與原創中古奇幻音訊**：新增 `events.js`、`effects.js`、`effects.css`、`audio.js`，提供 11 種能力特效、低耗能 CSS＋Canvas 動態天氣、Web Audio 原創酒館／戰鬥／決勝局配樂與 20+ 音效，以及完整速度／品質／音量設定面板（相容 `prefers-reduced-motion`）。
- **自動存檔續戰與防誤觸換牌／Pass**：重整頁面後可於首頁一鍵「繼續未完成對戰」；開局換牌先檢視再確認；Pass 彈窗完整呈現比分差、手牌數與對手狀態。

## 專案檔案結構

```text
gwent/
├── index.html          # 主頁面（首頁、三欄桌機／手機戰場、各式彈窗與特效圖層）
├── CHANGELOG.md        # v2.0 完整更新紀錄
├── README.md           # 專案說明與部署指南
├── css/
│   ├── style.css       # 主樣式與響應式佈局（手機單屏＋桌機三欄）
│   └── effects.css     # 戰場特效、目標呼吸框、動態天氣與橫幅動畫
├── data/
│   └── gwent-data.js   # 84 張經典卡資料、四大陣營特性與官方預組牌組
└── js/
    ├── assets-data.js  # 官方卡圖（thumb/full）與圖示、桌布內嵌資源庫
    ├── events.js       # 統一事件匯流排（GwentEvents）
    ├── engine.js       # 巫師 3 規則引擎、事件發送與純函式戰力預測（GwentEngine）
    ├── ai.js           # 三段難度 AI 決策模組（GwentAI）
    ├── audio.js        # Web Audio API 原創中古奇幻配樂與音效（GwentAudio）
    ├── effects.js      # 事件驅動戰場特效與輕量 Canvas 天氣系統（GwentEffects）
    └── ui.js           # 介面控制、拖曳出牌、自動存檔與 Firebase 同步
```

## 本機執行與自動化測試

```bash
# 啟動本機靜態伺服器
python3 -m http.server 8000
# 瀏覽器開啟 http://localhost:8000/gwent/

# 執行核心規則與預測自動化測試（Node.js 22+）
node --test tests/gwent-v2.test.mjs
```

## GitHub Pages 部署方式

1. 將 `gwent/` 目錄完整推送或合併至 `wyverner2005/web-game` 的 `main` 分支。
2. 於 GitHub Repository Settings → Pages 確認 Source 指向 `main` 分支根目錄（`/`）。
3. 等待約 1–2 分鐘 GitHub Pages 自動建置完成後，開啟 `https://wyverner2005.github.io/web-game/gwent/?v=2.0.0`（加上 `?v=2.0.0` 強制刷新瀏覽器快取）。
