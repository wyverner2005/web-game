# GWENT v2.1 — Classic Battlefield 經典戰場重構

純靜態 HTML / CSS / JavaScript 實作的《巫師 3》經典昆特牌網頁版，保留 100% 原版經典規則、官方 84 張卡牌素材、四大陣營、三段難度 AI、無副作用戰力預測與 Firebase 跨裝置設定同步，無須任何建置步驟即可直接部署於 GitHub Pages。

## v2.1 Classic Battlefield 核心升級

- **桌機經典戰場全面放大（12% / 80% / 8%）**：移除永久右側詳情／紀錄固定欄，改採《巫師 3》原版三區比例——左側玩家資訊／領袖／生命寶石／結束出牌（約 12%）、中央連續深棕木質六大戰列與全寬底部手牌（約 80%）、右側雙方牌庫／墓地／AI 最新出牌與可收合戰況抽屜（約 8%），並支援瀏覽器一鍵全螢幕（`⛶ 全螢幕`）。
- **動態戰列卡牌高度與放大手牌**：移除桌機戰場卡牌固定 `max-height: 112px` 限制，隨戰列高度與同列卡牌數自動調整尺寸與密度；`1920×1080` 下底部手牌高度達 ~197px，10 張初始手牌完整並列呈現，支援內嵌依戰力／戰列／能力排序與全部手牌展開。
- **全站共用 Card Quick Info 快速介紹（`js/quick-info.js`）**：深棕木質標題＋淺色羊皮紙內容＋暗紅關鍵字，覆蓋全部 10 大卡牌入口；滑鼠移入純檢視、點擊固定／切換、單一浮動框、自動避讓不遮擋選中卡牌與合法戰列，即時顯示能力生效狀態與戰力預測。
- **桌機近全螢幕橫向大圖檢視（85–95% 寬度）**：三區橫向配置（左高清卡圖輪播 340–430px｜中羊皮紙詳細資訊與戰力預覽｜右獨立關鍵字說明框），關閉後完整還原捲動位置、手牌捲動與選牌狀態。
- **桌機 5×2 開局換牌**：1300–1600px 大螢幕專用 5×2 換牌網格搭配右側固定羊皮紙詳情與操作鎖防連點；手機維持 3 欄直覺換牌。
- **效能與互動防誤觸強化**：滑鼠懸停手牌零 `renderAllRows()` 重建、換牌選取局部更新不閃爍、場上卡牌檢視與出牌點擊嚴格分離（除誘餌目標鎖定外）、新增非阻塞獵魔士狼頭回合切換橫幅。

## 專案檔案結構

```text
gwent/
├── index.html          # 主頁面（首頁、v2.1 經典三區戰場、抽屜、5×2 換牌與橫向大圖彈窗）
├── CHANGELOG.md        # v2.1 / v2.0 完整更新紀錄
├── README.md           # 專案說明與部署指南
├── css/
│   ├── style.css       # 主樣式與響應式佈局（桌機經典 12/80/8 戰場＋手機單屏）
│   └── effects.css     # 戰場特效、目標呼吸框、動態天氣與狼頭回合切換橫幅
├── data/
│   └── gwent-data.js   # 84 張經典卡資料、四大陣營特性與官方預組牌組
└── js/
    ├── assets-data.js  # 官方卡圖（thumb/full）與圖示、桌布內嵌資源庫
    ├── events.js       # 統一事件匯流排（GwentEvents）
    ├── engine.js       # 巫師 3 規則引擎、事件發送與純函式戰力預測（GwentEngine）
    ├── ai.js           # 三段難度 AI 決策模組（GwentAI）
    ├── audio.js        # Web Audio API 原創中古奇幻配樂與音效（GwentAudio）
    ├── effects.js      # 事件驅動戰場特效、狼頭回合橫幅與輕量 Canvas 天氣（GwentEffects）
    ├── quick-info.js   # 全站共用羊皮紙卡牌快速介紹元件（GwentQuickInfo）
    └── ui.js           # 介面控制、拖曳出牌、全螢幕、戰況抽屜、自動存檔與 Firebase 同步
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

1. 將 `gwent/` 目錄完整更新至 `wyverner2005/web-game` 的 `main` 分支。
2. 於 GitHub Repository Settings → Pages 確認 Source 指向 `main` 分支根目錄（`/`）。
3. 等待約 1–2 分鐘 GitHub Pages 建置完成後，開啟 `https://wyverner2005.github.io/web-game/gwent/?v=2.1.0`（加上 `?v=2.1.0` 強制刷新瀏覽器快取）。
