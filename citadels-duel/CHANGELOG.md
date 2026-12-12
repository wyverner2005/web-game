# 更新日誌（CHANGELOG）

## [1.0.1] - 2026-12-12（部署前審查修正版）

### P0 核心修正
- **P0-01 線上房間建立 TypeError 修正**（`js/engine.js`、`cloud-sync.mjs`）：新增獨立 `sanitizePublicState()`（並為 `sanitizeStateForPlayer()` 加上非 0/1 安全防護），取代原先傳入 `-1` 導致存取 `players[2]` 崩潰的缺陷；新增房間序列化與公開狀態隔離單元測試。
- **P0-02 線上雙人安全評估與入口停用**（`js/app.js`、`styles.css`）：因靜態 GitHub Pages 尚未部署可信任之權威 Cloud Functions 後端，無法在純前端安全結算跨玩家暗牌能力（刺殺、偷竊、輪抽交換），故依原則暫時停用線上雙人入口並標示「開發中・待權威後端上線」，保留完整可玩的單人四級 AI 與本機雙人對戰。
- **P0-03 Firebase 路徑與安全規則統一**（`DEPLOYMENT.md`、`FIREBASE_RULES_MERGE.md`、`firestore.rules`、`cloud-sync.mjs`）：全面統一為 `gameAccounts/{uid}/games/citadels-duel`、`citadelsDuelAccounts/{uid}/results/{matchId}`、`citadelsDuelRooms/{roomId}` 與 `private/{seatUid}`，並新增專用安全合併指引 `FIREBASE_RULES_MERGE.md`，確保不影響既有其他 `web-game` 遊戲。
- **P0-04 跨裝置同步競態修正**（`cloud-sync.mjs`、`js/app.js`）：加入「首次雲端讀取完成門檻（`initialCloudReadDone`）」、嚴格 `baseRevision` CAS 檢查（含 `baseRevision === 0` 防覆寫）、FIFO 序列化寫入佇列、跨裝置版本衝突選擇對話框（顯示本機／雲端時間與進度），以及登出／切換帳號／返回首頁之完整監聽解除。
- **P0-05 動態城市邊界修正**（`js/engine.js`、`js/app.js`、`styles.css`）：以 `computeCityDisplayGrid()` 取代固定 4×4 視窗 `buildVisual4x4Grid()`；建造預覽時自動擴展網格涵蓋 100% 合法座標（例如 3 格寬時同時顯示兩側共 5 欄），建成後自動收束置中並遵守最大 4×4 規則，支援縮放與一鍵置中。

### P1 介面與體驗優化
- **P1-01 手機版閱讀與觸控**（`styles.css`、`js/app.js`）：街區名稱提升至 `13–14px`、行動提示提升至 `15–16px`、主要按鈕觸控區 `≥ 44×44px`、加入城市縮放與置中控制、強化 iOS Safe Area 與底部操作欄不遮擋。
- **P1-02 角色與街區美術升級**（`js/art-svg.js`、`styles.css`）：角色 SVG 加入中世紀半身肖像輪廓與編號徽章、議會加上立體皇家議事廳外框、當前角色改採金色行動徽章、已完成角色降亮並標示 `✓`、合法建造格採金色虛線淡光、衛隊保護採半透明金盾光環（移除一般行動狀態之大面積紅框）。
- **P1-03 Card Codex 與行動羅盤**（`js/app.js`）：點選角色順序條或己方角色卡即可單點查看完整能力，無需多層點擊。
- **P1-04 PWA 快取與離線啟動統一**（`index.html`、`sw.js`、`js/data.js`）：移除 `index.html` 中與 SW 不一致的 `?v=` 查詢參數、統一 `CACHE_VERSION = 'citadels-duel-v1.0.1'`、將 Google Fonts 改為非阻斷載入以加速離線啟動、相容遷移 v1.0.0 舊本機存檔。
- **P1-05 首頁、存檔隔離與退訂**（`js/app.js`、`cloud-sync.mjs`）：返回首頁確實解除房間監聽與 AI 計時器；單人 AI 與本機雙人改採獨立本機存檔鍵，首頁分別提供對應模式續玩入口。

### P2 規則與 AI 驗證
- **P2-01 / P2-02**：全面支援固定種子亂數（`createSeededRng`）、新增全部 9 角色與全部 10 獨特街區獨立單元測試、完成 **500 場四級 AI 交叉對戰壓力測試（0 錯誤、0 死循環、0 資源異常）**，並於主執行緒加入 `requestAnimationFrame` 讓步避免大師 AI 阻塞手機 UI。
- **P2-03**：全站標題與說明改為「非官方桌遊數位版」，避免誤認為出版社官方授權。

## [1.0.0] - 2026-12-12
- 初版完成規則引擎、四級 AI、桌機／手機戰場、Card Codex、行動羅盤、獨立規則書與 PWA 架構。
