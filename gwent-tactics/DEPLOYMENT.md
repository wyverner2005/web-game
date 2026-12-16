# DEPLOYMENT — GWENT：雙排戰術 (v1.0.0) 部署指南（供 Muse 使用）

## 1. GitHub Pages 部署路徑（完全獨立）
- **目標倉庫**：`wyverner2005.github.io`
- **目標資料夾**：`/web-game/gwent-tactics/`（**請勿更動既有的 `/web-game/gwent/`**）
- **上線網址**：`https://wyverner2005.github.io/web-game/gwent-tactics/`

## 2. 檔案結構確認
將 `gwent-tactics-v1.0.0.zip` 解壓至 `/web-game/gwent-tactics/`，確保根目錄包含：
- `index.html`
- `manifest.webmanifest`
- `sw.js`
- `css/`（6 個樣式檔）
- `data/cards-data.js`
- `js/`（11 個模組檔）
- `icons/`（`icon-192.png`、`icon-512.png`、`apple-touch-icon.png`）

## 3. 與「天空之外 (`beyond-the-sky`)」建立雙向連結
- **遊戲內連結「天空之外」**：已內建於 `index.html` 頂部工具列（`<a href="https://wyverner2005.github.io/beyond-the-sky/">天空之外</a>`）。
- **「天空之外」連結本遊戲**：請 Muse 在 `beyond-the-sky` 倉庫的 `data/links.json` 中，`items` 陣列（`category: "webgame"`）加入以下條目：

```json
{
  "id": "gwent-tactics",
  "category": "webgame",
  "group": "原創策略卡牌",
  "title": "GWENT：雙排戰術",
  "summary": "原創雙排單人策略卡牌遊戲（六大陣營、相鄰連動、狀態引擎、三級 AI、戰略顧問與戰後復盤）。",
  "url": "https://wyverner2005.github.io/web-game/gwent-tactics/",
  "badge": "NEW"
}
```

## 4. 存檔與快取隔離驗證
- Service Worker scope 限定於 `./`（即 `/web-game/gwent-tactics/`），快取名稱為 `gt2r-v1.0.0`。
- 本機存檔鍵名皆以 `gt2r_` 開頭，不會覆寫舊版 `gwent_` 資料。
- Firebase Firestore 文件路徑為 `duelAccounts/{uid}/state/gwent-tactics-2row`（專案 `web-app-885cf`）。
