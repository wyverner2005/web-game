# Civilization: A New Dawn — Terra Incognita（桌機版數位桌遊）

依 `@game` 標準開發的純前端桌機版策略桌遊（HTML / CSS / 原生 ES Modules JavaScript），完整整合《文明帝國：新曙光》本體與 **Terra Incognita** 擴充規則，支援 GitHub Pages 靜態部署與 Firebase 雲端存檔同步。

## 建議部署路徑

`https://wyverner2005.github.io/web-game/civilization-a-new-dawn/`

## 核心特色

- **桌機戰略介面（Civ VI × Age of Galaxy × GWENT）**：中央 SVG 六角格世界地圖佔約 70% 視窗，支援拖曳平移、滑鼠滾輪縮放、雙擊城市定位與即時點擊小地圖；底部固定顯示 6 張焦點卡（`1・1・2・3・4・5`）；右側提供即時能力檢視、戰鬥勝率預覽、GWENT 風格大圖燈箱與 I→IV 科技升級比較。
- **完整 Terra Incognita 規則引擎**：18 大文明領袖能力與專屬焦點卡、6 大焦點行動、36 座世界奇觀、5 大行政區、6 大政體、動態 12 格模組化探索地圖、堡壘與持續性勝利卡、城邦與外交卡（含易卜拉欣）、6 格事件轉盤與蠻族 AI、24 項勝利議程與完整平手判定。
- **三級策略 AI ＋ 單人挑戰（AP 模式）**：支援簡單／一般／困難與 1～4 名 AI（2～5 人局），嚴格隔離未翻開板塊與奇觀牌堆，與人類玩家共用同一套合法判定與結算引擎，支援動畫加速與一鍵跳過。
- **原創古文明交響 BGM 與互動音效**：純 Web Audio API 即時合成，無版權疑慮，支援獨立調整音樂／音效音量。
- **Firebase 雲端存檔與本機備援**：整合 `../shared/cloud-panel.mjs` 帳號隔離交易式存檔機制，並附更新版 [`firestore.rules`](./firestore.rules)（部署雲端同步前請將規則發布至 Firebase 專案）。

## 檔案結構

```text
civilization-a-new-dawn/
├── index.html
├── styles.css
├── firestore.rules
├── rules-matrix.md
├── README.md
├── docs/
│   ├── CARD-VERIFICATION.md
│   ├── RELEASE-NOTES.md
│   └── TEST-REPORT.md
├── js/
│   ├── main.js
│   ├── data/          # 18 文明、焦點卡、36 奇觀、行政區／政體／勝利卡、21 雙面地圖板塊
│   ├── engine/        # 六角格幾何與尋路、狀態初始化、規則引擎、三級 AI
│   ├── services/      # 版本化本機存檔、Firebase 雲端橋接、Web Audio 交響與音效
│   └── ui/            # SVG 世界地圖、GWENT 檢視與燈箱、首頁／百科／設定／彈窗、主控制器
└── tests/
    └── engine.test.mjs
```

## 本機執行與自動化測試

```bash
# 執行全部規則、AI、探索、戰鬥與長對局存檔測試（Node.js 22+）
node --test tests/engine.test.mjs

# 啟動靜態伺服器（請在 web-game 根目錄啟動以載入 ../shared/cloud-panel.mjs）
python3 -m http.server 8080
# 開啟 http://localhost:8080/civilization-a-new-dawn/
```
