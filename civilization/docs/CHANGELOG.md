# CHANGELOG — Civilization: A New Dawn (Terra Incognita)

## V3.7.0 (`v3-7-0`) — Strategic Clarity & Cross-Device Experience (2026-12-10)

本次更新以 **UI/UX 戰略清晰度、手機手勢與探索操作、PWA 獨立應用程式支援、電腦全螢幕／大螢幕三欄體驗與裝置獨立顯示設定** 為核心，完整保留 V3.6.1 既有的規則引擎、AI 邏輯與 Firebase 雲端存檔架構。

### P0-1：首都與領土視覺辨識（Civilization VI 戰略視圖風格）
- **首都與城市層級區分**（`js/ui/map-tokens.js`, `js/ui/map-renderer.js`）：
  - 首都升級為大型金色皇冠、飄揚文明旗幟、高對比雙層外框，底部附雙層標籤（金色「首都」徽章＋文明名稱）。
  - 普通城市改採較小尺寸城堡圖示與簡潔底座，與首都一眼區分。
  - 縮放補償機制：地圖縮小時，首都與關鍵標籤維持最低可讀尺寸。
  - 新增快捷定位鍵：`H`／`Home` 定位我方首都、`F`／`0` 檢視全圖。
- **領土與色弱友善呈現**：
  - 預設採「地形＋領土混合模式」，領土填色透明度預設提升至 `30%`（可於本機顯示設定在 `15%–45%` 間自由調整）。
  - 同一文明相連領土改為**連續雙層外邊框**（深色外描邊＋文明亮色內框），消除相鄰格間多餘粗線。
  - 強化控制標記改為紋章盾牌造型，並為五位玩家配置專屬幾何圖形標記（菱形／星形／三角形／方形／圓環）與高對比斜紋圖樣，不單靠顏色區分。
  - 合法行動目標採綠色虛線＋勾選徽章＋微弱脈衝；敵方攻擊目標採獨立紅橘色警示準星與外框，避免與一般領土混淆。
- **嚴格圖層優先順序**：地形 → 領土填色 → 領土邊界 → 合法目標 → 城市與單位 → 首都與重要標籤 → 選取與特效。

### P0-2：文明行動羅盤 3.0（Action Guidance UI）
- 沿用 `js/ui/action-vm.js` 與 `js/engine/rules.js` 單一狀態來源，新增 `buildActionGuidance()`、`getFocusCardQuickSummary()` 與 `getContextualActionRule()`。
- **固定下一步提示列**：桌機與手機皆常駐顯示 `步驟 1/4（選行動）→ 2/4（選目標）→ 3/4（確認）→ 4/4（完成）` 與具體中文引導（涵蓋文化、工業、經濟、軍事、科技、成長與剩餘未完成效果）。
- 行動卡直接顯示強度、核心能力與合法目標數量；不可執行時說明原因。
- 檢視面板（`js/ui/inspector.js`）依目前所選行動顯示可收合的對應規則速查。
- 保留基本版（Base）與擴充版（Terra Incognita）實際規則差異，並防止尚有未完成必要效果時提前結束回合。

### P0-3：手機地圖手勢與探索板塊互動
- 保留手機版「最大化地圖＋底部行動塢＋三段式 Bottom Sheet（收合／半開／全開）」架構。
- 精修 Pointer Events：明確區分 `tap`、`pan`、`pinch`、`long press`；新增雙指縮放結束後 `220ms` 防誤觸緩衝；妥善處理 `pointercancel` 與 `lostpointercapture`；確保觸控按鈕達 `>= 44×44 CSS px`。
- **手機探索新板塊**：改為「點擊合法邊疆 → 半透明 12 格板塊預覽 → 左右旋轉 → 確認放置／取消重選」，與桌機共用 `findValidTilePlacements`、`getExplorePlacementPreview` 與 `placeTileOnMap`。
- 修正窄螢幕地圖專注模式下退出按鈕與模式切換列重疊問題，完整支援直向與橫向配置。

### P0-4：PWA 獨立應用程式
- 新增 `manifest.webmanifest`（名稱 `Civilization — A New Dawn`、`display: standalone`、`scope: "./"`、`start_url: "./index.html"`）與四組應用程式圖示（192×192、512×512、Maskable 512×512、Apple Touch Icon 180×180）。
- 新增 `sw.js`（版本化分層快取 `civ-new-dawn-v3-7-0-core` / `civ-new-dawn-v3-7-0-assets`）：
  - HTML／JS／CSS 採 Network-First，避免更新後新舊混版。
  - 嚴格放行所有 Firebase Auth、Firestore、Google Identity 與跨網域請求（絕不攔截快取）。
  - 偵測到新版時顯示非侵入式更新橫幅，於玩家確認並完成本機存檔後才安全切換，絕不在對局中強制重載。
- 新增 `js/services/pwa.js` 管理 Android 安裝提示、iOS Safari「加入主畫面」操作指引與 `safe-area-inset`／`100dvh` 適配。

### P0-5：電腦全螢幕、大螢幕三欄與裝置獨立顯示設定
- 右上角新增「全螢幕」按鈕，整合 Fullscreen API、`fullscreenchange` 同步、`Esc`／`Shift+F` 快捷鍵與瀏覽器不支援時的沉浸式地圖專注備援，切換過程保留地圖視角與對局狀態。
- 優化 1080p（含 32 吋閱讀舒適度）、1440p、4K 與超寬螢幕三欄配置：左側文明與勝利目標即時追蹤、中央最大化戰略地圖、右側統帥面板／戰況時間軸／戰略顧問、下方六張可直接閱讀摘要的行動卡。
- **裝置獨立顯示設定**（僅存於各裝置 `localStorage`，絕不透過 Firebase 覆蓋其他裝置）：UI 字體大小、預設地圖縮放、卡牌尺寸、側欄寬度、標記大小、領土透明度、高對比／色弱輔助模式、動畫與特效開關。

### P1 & P2：策略資訊強化與智慧戰略顧問
- **P1**：左側欄新增「勝利目標即時追蹤」、戰況時間軸新增 `📍` 一鍵定位事件座標、卡牌圖鑑（Card Codex）開啟與瀏覽不干擾目前對局狀態。
- **P2**：新增可隨時開關的「智慧戰略顧問」（`getStrategicInsights()`），嚴格透過 `getVisibleStateForPlayer()` 僅使用玩家依法可見的公開資訊，提供接近達成勝利條件、潛在威脅與奇觀／擴張建議，絕不讀取敵方隱藏資訊或自動代操。

### Firebase 與存檔保護
- 維持 `CLOUD_GAME_ID = 'civilization-a-new-dawn'` 與 `../../../shared/cloud-panel.mjs` 整合。
- 存檔新增 `savedAt` 時間戳與離線本機優先寫入保護，並與雲端同步分離 `PREFS_KEY`，避免本機顯示設定污染跨裝置存檔或舊存檔誤覆蓋較新雲端存檔。
