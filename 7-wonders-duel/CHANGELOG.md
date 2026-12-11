# 《七大奇蹟：對決》更新紀錄 (CHANGELOG)

## [v3.1.0-master-ai] — 2026-12-11：大師級策略 AI 引擎與 PR #12 整合升級

- **開發基準**：GitHub PR #12（分支 `fix/7wd-render-ai-pwa-20261211`，commit `391b045`）
- **正式部署路徑**：`wyverner2005/web-game` → `7-wonders-duel/`
- **核心原則**：嚴格保留原有手機單欄／電腦三欄版面、卡圖、配色、字體、放大預覽與所有擴充規則，不重新設計 UI。

### 一、AI 難度重新定義與舊存檔相容
- **難度階梯調整**：
  - `easy`（簡單）：維持既有簡單 AI。
  - `normal`（一般，首頁預設）：完整承接 PR #12 (`391b045`) 修正後的原困難 AI（含三步攻防推演、解鎖暴露懲罰、資源壓迫與多步議院規劃）。
  - `master`（大師）：全新高強度策略搜尋引擎，透過 Web Worker 非同步運作。
- **移除「困難」名稱與無縫相容**：
  - 首頁難度選單僅顯示「簡單／一般／大師」，預設為「一般」。
  - `normalizeDifficulty()` 與 `resumeDuel()` 自動將舊存檔與歷史對戰紀錄中的 `hard` 映射至 `normal`，**不清除任何既有本地或雲端存檔**。
  - 同步更新 `duel-cloud.mjs`（`VALID_DIFFICULTIES = new Set(['easy', 'normal', 'master'])`）與 `firestore.rules`（允許 `['easy', 'normal', 'hard', 'master']`），確保新舊戰績皆可寫入與查詢。

### 二、全新大師級 AI 引擎（`master-ai-engine.js` + `master-ai-worker.js`）
- **多步策略搜尋**：
  - 採用偶數深度迭代加深 Alpha-Beta 搜尋（Iterative Deepening + Transposition Table + Move Ordering + Beam Pruning），並針對時代 III 末期（剩餘 ≤ 8 張牌）切換為精確終局搜尋。
  - 完整模擬對手最佳反擊與連動機率（包含額外回合奇蹟、萬神殿 15 位神祇、Agora 政客／陰謀師／陰謀卡與 7 奇蹟搶建）。
  - 針對未結算的軍事／科技／政治壓制邊界加入 Quiescence 威脅延伸，避免水平線效應。
- **牌陣控制與動態四路線**：
  - 評估取牌解鎖結構、奇偶牌序（Parity）與讓牌成本，必要時主動犧牲短期文明分數封鎖關鍵牌。
  - 依實時盤面在 **軍事壓制、科技壓制、政治壓制（Agora）、文明分數** 四種勝利路線間動態切換。
  - 強化資源壟斷、交易成本壓迫、免費連鎖建築與領袖／神祇／議院全擴充連動。
- **非阻塞 Web Worker 與公平性保證**：
  - 透過 `MasterAIWorkerBridge` 在背景執行緒運算，附帶 `aiTurnToken` 防過期取消與 450ms 預算＋逾時備援回退機制，不阻塞主執行緒 UI。
  - 結構化快照函式 `sanitizePublicState()` 在送入搜尋前強制剝除所有蓋牌內容、未公開神祇牌庫順序與對手未公開陰謀卡；引擎無 DOM、無 FX、無 Firebase 存取權限，0 狀態污染。

### 三、PR #12 (`391b045`) 修正完整繼承與 PWA 補強
- **領袖選牌防閃爍**：保留 `leader-thumbnails.webp` 預載、`stage.dataset.leaderSignature` 去重比對、單一防抖 `resize` 監聽，以及 `ArtPack.initDB()` 僅在存在自訂圖卡時重繪。
- **翻牌圖片預載**：保留選秀階段提前預載第一時代公開卡池、各時代 `decode()` 預載且嚴格維持最多 4 張並行（`artWarmActive < 4`），不偷看蓋牌且保留原版比例與翻牌動畫。
- **桌機全螢幕**：保留既有三欄大螢幕版面與頂部 `#btn-fullscreen` 切換，進出全螢幕不影響對局與存檔。
- **PWA 與 iOS 相容補強**：
  - 依據 `duel-app-icon.svg` 產製 `duel-app-icon-180.png`（`apple-touch-icon`）與 `duel-app-icon-512.png`，並補齊 `manifest.webmanifest`。
  - `sw.js` 版本升級為 `7wd-20261211-r2-master`，將 `master-ai-engine.js?v=master-ai-1`、`master-ai-worker.js?v=master-ai-1`、`duel-cloud.mjs?v=sync-fix-2` 與 PNG 圖示納入原子化預快取，且**不呼叫 `skipWaiting()` 強制中斷對局**。
  - `duel-cloud.mjs` 針對 iOS standalone PWA 彈窗受限情境，新增 `signInWithRedirect` 與 `getRedirectResult` 自動降級備援。

### 四、修改與新增檔案清單
- **新增**：`master-ai-engine.js`、`master-ai-worker.js`、`duel-app-icon-180.png`、`duel-app-icon-512.png`、`DEPLOYMENT.md`、`QA_REPORT.md`、`AI_STRATEGY_REPORT.md`
- **修改**：`index.html`、`duel-cloud.mjs`、`firestore.rules`、`manifest.webmanifest`、`sw.js`、`CHANGELOG.md`

---

# 《七大奇蹟：對決》P0 圖卡與版面回歸修復 CHANGELOG

- **目標專案**：`wyverner2005/web-game` → `7-wonders-duel/`
- **線上基準 commit**：`0c3f7f2` (`fix(7wd): correct Agora decree cost rule and upgrade AI difficulty across all expansions`)
- **修復日期**：2026-12-10
- **本次範圍**：僅修復 P0 圖卡映射、資源載入、快取版本與桌機／手機版面回歸，**未更動任何遊戲規則、AI 難度、擴充混搭邏輯、雲端同步、音效與戰績紀錄**。

## 一、問題根因與版本差異對照

| 異常項目 | 正常版本（修復前基準） | 異常版本（回歸來源 commit） | 問題根因 |
| :--- | :--- | :--- | :--- |
| **16 張 Agora 陰謀卡顯示為卡背** | `eef44d8` 之前 `CONSPIRACIES` 使用 `conspiracy_coup`、`conspiracy_extortion`、`conspiracy_espionage`、`conspiracy_sabotage`，可對應 `card-art.js` | `eef44d8`（Agora v2）起至 `0c3f7f2` | `eef44d8` 將陰謀卡擴充為官方 16 張並將 ID 全面改為 `consp_*`，但未同步更新 `card-art.js`，導致 `ArtPack.get(card.id)` 全數回傳 `null`、退回顯示 `art/senator_back.webp`（卡背），卡圖設定統計亦僅辨識 `178/194`。 |
| **大螢幕模式戰場金字塔圖卡過度縮小** | `12ea5eb` 前 `#conflict-and-progress` 高度較低，桌機牌陣圖卡較大 | `12ea5eb` / `b5e2d1b` 新增軍事軌分數月桂葉列後至 `0c3f7f2` | 新增軍事分數標記列使 `#conflict-and-progress` 高度增加約 35px，而 `renderCenterStage()` 在 `.wide-tabletop` 模式下將整個金字塔硬壓縮進剩餘視窗高度且下限僅 `38px`，導致 1440×900 桌機時代 I/II 圖卡縮小至 `43–45×62–64px`（甚至比手機版還小）、時代 III 縮至 `38×55px`。 |
| **大螢幕左側萬神殿神明圖卡過扁** | 手機／全覽模式維持 `2/3` 比例 | `.wide-tabletop` 側欄樣式 | `.wide-tabletop .pantheon-slot .inspect-card img` 設為 `height: clamp(24px, 4.5dvh, 47px)`，在 900px 螢幕僅約 40px 高，神明原圖難以辨識。 |
| **手機版（390px）頂部導覽列徽章重疊** | 寬螢幕無重疊 | 窄螢幕手機（`≤420px`） | `<header>` 標題列缺少 `min-w-0 overflow-hidden`，右側按鈕群較寬，導致「時代 I」徽章與「🖥️ 大螢幕」按鈕輕微重疊。 |
| **Console `favicon.ico` 404** | 無內嵌 favicon | 線上 GitHub Pages 子目錄 | 請求根目錄 `/favicon.ico` 回傳 404。 |

## 二、本次修改檔案與變更內容

### 1. `7-wonders-duel/card-art.js`
- 補齊全部 **16 張官方 Agora v2 陰謀卡（`consp_*`）** 的映射表，全部直接對應既有的 4 張官方陰謀卡素材，全專案 `ALL_CARDS_FOR_ART` 內建圖卡配對率恢復為 `194 / 194`（100%）。

### 2. `7-wonders-duel/index.html`
- 更新 `card-art.js?v=static-cards-4`，提高大螢幕金字塔下限（時代 I/II `64px`、時代 III `56px`），調整萬神殿側欄神明圖卡高度與手機頂部導覽列防重疊，並加入內嵌 SVG Favicon。
