# 富饒之城 Citadels Classic 2000 ＋ The Dark City（v1.0.0）

完整、可獨立運行的《富饒之城》（Citadels Classic 2000 ＋ The Dark City 黑暗城市擴充）繁體中文網頁桌遊。與《富饒之城：對決》（Citadels Duel）完全獨立建置，嚴格遵守 2000 經典版與黑暗城市官方規則，絕不混入 2016 新版角色或規則。

預定 GitHub Pages 部署網址（交由 Muse 部署）：`https://wyverner2005.github.io/web-game/citadels/`

## 核心特色

- **嚴格驗證官方資料**：完整收錄 8 位經典角色 ＋ 10 位黑暗城市角色（共 **18 位角色**），以及 66 張原版建築卡 ＋ 14 張黑暗城市擴充特殊建築卡（共 **80 張建築卡 / 42 種**），全部角色與特殊建築能力皆實際實作。
- **完整 2–8 人規則**：支援 2 人與 3 人雙角色規則、4–8 人選角與公開／秘密移除流程、4 號角色不公開移除、7 人／8 人末位玩家補領暗棄牌、皇帝 2 人局禁用、皇后 5 人以上限定、女巫接管回合、稅務官收稅、外交官換建築、鐘樓提前完城與被毀還原、完城後剩餘角色行動及五色／特殊建築計分。
- **四級公平 AI ＋ Web Worker**：簡單、一般（預設）、困難、大師（Information Set MCTS 不完全資訊前瞻搜尋）。所有 AI 皆嚴格經由 `viewFor(state, pid)` 過濾隱藏資訊，絕不偷看玩家手牌、暗選角色或牌庫順序；透過 `js/ai-worker.js` 於背景運算避免手機卡頓。
- **中古世紀歐洲城市 UI 與 RWD**：深橄欖綠、炭黑、古典金與羊皮紙雙主題（護眼暗色預設），五大建築分類兼具顏色與圖示辨識。支援電腦全螢幕固定四區戰場＋右側即時詳情欄，以及手機直／橫向適配、iOS Safe Area、底部操作列與不遮蔽確認鍵的 Bottom Sheet。
- **行動羅盤與獨立秘密選角介面**：清楚區分必要與可選操作，保留官方自由安排能力／建造順序的彈性；選角介面支援卡圖牆／圖文目錄切換與隨時調用完整圖鑑。
- **Card Codex 與互動規則書**：內建與獨立雙模式 `codex.html` 與 `rules.html`（含繁體中文 SVG 流程與計分圖解）。
- **PWA 與 Firebase 跨裝置同步**：沿用 `web-app-885cf` Firebase 專案與 Google 登入（含 `browserLocalPersistence` 與 iOS PWA Redirect 相容），使用獨立 `CLOUD_GAME_ID = 'citadels-classic'` 與嚴格單調遞增 `revision` 防舊本機資料覆寫；裝置顯示設定獨立存於本機。

## 目錄結構

```text
citadels/
├── index.html            # 主遊戲（首頁、設定、秘密選角、電腦／手機戰場、圖鑑、設定、歷史）
├── rules.html            # 完整互動式繁體中文官方規則書（含 SVG 圖解）
├── codex.html            # 獨立完整卡牌圖鑑（18 角色・80 建築）
├── styles.css            # 中古世紀歐洲城市設計系統與 RWD 樣式
├── manifest.json         # PWA Manifest
├── sw.js                 # Service Worker（版本快取與對局中不強制重載之安全更新）
├── firebase-config.mjs   # 共用 Firebase 公開前端設定（web-app-885cf）
├── cloud-sync.mjs        # Google 登入、防覆寫跨裝置存檔與本機歷史統計
├── firestore.rules       # Firestore 安全規則（含 V2 線上房間 secrets 隔離設計）
├── package.json          # Node ESM 測試指令
├── icons/                # 原創中世紀紋章 PWA 圖示（SVG / 192 / 512 / Maskable）
├── js/
│   ├── data.js           # 18 角色與 80 建築卡官方資料、2–8 人選角規則
│   ├── art-svg.js        # 100% 原創中世紀建築與角色 SVG 插畫引擎
│   ├── engine.js         # 純函數規則引擎、act()、getLegalActions() 與 viewFor() 隔離
│   ├── ai.js             # 四級公平 AI 策略引擎
│   ├── search.js         # 大師級 IS-MCTS 不完全資訊搜尋
│   ├── ai-worker.js      # Web Worker 背景 AI 運算
│   ├── compass.js        # 行動羅盤
│   ├── codex.js          # Card Codex 共用圖鑑模組
│   ├── fx.js             # 可開關特效橫幅與 Web Audio 合成音效
│   └── app.js            # 主應用程式 UI 控制器
└── tests/
    ├── engine.test.mjs   # 官方規則與隱藏資訊隔離單元測試
    └── pressure.mjs      # 2–8 人全自動 AI 公平性與壓力測試
```

## 本機執行與自動化測試

```bash
# 執行規則單元測試（Node.js >= 18）
npm test

# 執行 AI 公平性與多局壓力測試
npm run pressure

# 啟動本機靜態伺服器預覽（請勿直接以 file:// 開啟 ES Module）
python3 -m http.server 8080
# 開啟 http://localhost:8080/index.html
```
