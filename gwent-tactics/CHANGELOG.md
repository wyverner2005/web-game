# CHANGELOG — GWENT：雙排戰術 (GWENT Tactics v1.0.0)

## [1.0.0] - 2026-12-16

### 全新獨立專案定位
- 建立完全獨立的雙排單人策略卡牌 Web Game（`gwent-tactics/`），**不修改既有 `/web-game/gwent/`**。
- 全原創世界觀與卡牌素材（108 張原創單位／特殊卡、12 位原創領袖、6 種先攻戰術物、6 套預組牌組、離線 SVG 程序化美術生成器）。

### 核心遊戲機制
- **雙排戰場架構**：雙方各設「近戰排 (Melee)」與「遠程排 (Ranged)」，支援排位限定能力與「列陣 (Formation)」雙向切換。
- **相鄰位置操作**：打出單位時可於戰場排位任一位置（「＋」插槽）精準部署，支援相鄰增益、順劈波及與孤立判定。
- **完整狀態與事件驅動引擎 (`events.js` + `engine.js`)**：支援護甲、護盾、活力、流血、中毒（2 層即殺）、鎖定、面紗、衛士、堅韌、註定、吞噬、遺願、墓場復活與雙排天氣災害。
- **三級 AI 與戰略顧問 (`ai.js`)**：支援「簡單 / 一般 / 困難」三級 AI，並提供可自由開關的「精簡戰略顧問」。
- **牌組工坊、圖鑑、牌組研究與戰後復盤**：包含資源點上限驗證、金銅張數限制、Provision 曲線與 R1 上手率分析、逐回合戰後復盤，以及「沙盒練習」額外模式。

### 通用規格與存檔隔離
- PWA Standalone (`manifest.webmanifest` + `sw.js`)、桌機全螢幕、手機直向／橫向 RWD 適配。
- 所有 `localStorage` 鍵名使用 `gt2r_` 前綴，Service Worker 快取使用 `gt2r-` 前綴，Firebase Firestore 路徑使用 `duelAccounts/{uid}/state/gwent-tactics-2row`，與舊版 `/web-game/gwent/` 存檔 100% 隔離。
- 頂部工具列內建返回「天空之外 (`https://wyverner2005.github.io/beyond-the-sky/`)」入口連結。
