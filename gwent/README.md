# 昆特牌 GWENT（巫師 3 經典實體版網頁遊戲 v1）

純靜態 HTML / CSS / JavaScript 實作的《巫師 3》經典昆特牌網頁版，無須後端與任何 build step，可直接部署至 GitHub Pages 或於本機開啟遊玩。

## 檔案結構

```text
gwent-web/
├── index.html          # 主頁面（開局設定、手機直式優先戰場、大圖檢視、換牌/墓地/規則/結算彈窗）
├── css/
│   └── style.css       # 酒館深木紋與黃銅羊皮紙視覺設計、響應式（手機直式優先＋桌機側邊紀錄欄）
├── data/
│   └── gwent-data.js   # 84 張經典卡資料、四大陣營特性、四副官方預組牌組、繁體中文名稱與能力說明
├── js/
│   ├── engine.js       # 巫師 3 規則核心（戰力計算順序、各類能力、領袖、陣營特性、三戰兩勝結算）
│   ├── ai.js           # 三段難度 AI（簡單／普通／困難），含智慧換牌、行動模擬與 Pass 時機判斷
│   └── ui.js           # 介面渲染、兩段式手牌出牌、目標列/誘餌選取、大圖檢視器與戰況紀錄
└── assets/             # 僅收錄四副預組牌組實際用到的輕量化 WebP 素材（合計約 2.1 MB）
    ├── cards/          # 84 張卡圖（來源為 classic-sm 壓縮轉 WebP）
    ├── icons/          # 43 張陣營盾徽、卡背、勝局寶石、戰列／能力／天氣圖示與天氣覆層
    └── bg/             # 1 張深色酒館木桌背景（table_wood.webp）
```

## 本機開啟與測試

因為資料檔以標準 `<script>` 載入，不依賴 `fetch()`：
1. **最簡單**：直接用瀏覽器雙擊開啟 `index.html` 即可遊玩。
2. **建議以本機靜態伺服器測試**（與 GitHub Pages 環境一致）：
   ```bash
   cd gwent-web
   python3 -m http.server 8000
   ```
   接著於瀏覽器開啟 `http://localhost:8000/`（開發者工具可切換手機直式 `390×844` 檢視）。
3. **部署 GitHub Pages**：直接將整個 `gwent-web/` 資料夾推送至 GitHub Pages 目錄即可使用。
