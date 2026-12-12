# 品質驗收測試報告（QA_REPORT）

- **專案名稱**：富饒之城 Citadels Classic 2000 ＋ The Dark City
- **版本號**：`v1.0.0`
- **測試日期**：2026-12-12
- **自動化測試環境**：Node.js v18.20.4（Linux 沙盒環境）

## 一、自動化驗證結果（已執行並通過）

| 編號 | 驗收項目 | 驗證方式與範圍 | 狀態 |
| :---: | :--- | :--- | :---: |
| 01 | 全專案 ES Module 語法與 JSON 檢查 | `node --check` 驗證全部 `js/*.js`、`cloud-sync.mjs`、`firebase-config.mjs`、`sw.js`、`manifest.json` | **PASS** |
| 02 | 官方卡牌數量核對 | 驗證 8 經典 ＋ 10 黑暗城市 = 18 角色；66 原版 ＋ 14 黑暗城市 = 80 建築卡 | **PASS** |
| 03 | 2–8 人合法配置與選角流程 | 2P/3P 雙角色流程、4–8P 公開／暗棄數量、4 號不公開移除、皇帝 2P 禁用、皇后 <5P 禁用、8P 強制第 9 角色 | **PASS** |
| 04 | 經典版 8 位角色能力 | 刺客、盜賊、魔術師、國王、主教、商人、建築師、軍閥核心與邊界能力測試 | **PASS** |
| 05 | 黑暗城市 10 位擴充角色能力 | 女巫接管回合、稅務官收稅、巫師偷看並直接建同名、皇帝賜冠、修道院長、煉金術士退款、航海家、外交官換建築、藝術家美化、皇后鄰座 +3 金 | **PASS** |
| 06 | 特殊建築能力與計分 | 天文台＋圖書館抽 3 全留、工廠減費、墓園回收、長城加費、鐘樓提前完城與摧毀還原、鬼城五色判定、博物館、帝國寶庫、許願井、救濟院、醫院、王座廳 | **PASS** |
| 07 | AI 隱藏資訊隔離（`viewFor()`） | 單元測試與壓力測試每步強制檢查 `seed`、`deck`、對手 `hand` 與未揭露 `chosenChars` 皆為隱藏 | **PASS** |
| 08 | AI 全自動對戰壓力與防卡死測試 | `tests/pressure.mjs` 連續完成 60 場完整對局（涵蓋 2–8 人、3 種預設、簡單／一般／困難／大師 IS-MCTS），零非法動作、零死鎖、零無限迴圈 | **PASS** |
| 09 | PWA 快取清單與規則書錨點一致性 | 驗證 `sw.js` `PRECACHE_URLS`、`manifest.json` 圖示與 `compass.js` 所有 `rules.html#...` 錨點 100% 存在 | **PASS** |
| 10 | 安全性與私密憑證掃描 | 確認零 Firebase Admin SDK 私鑰或敏感憑證外洩 | **PASS** |

## 二、待部署後實機人工驗收項目（PENDING — 尚未執行）

下列項目受限於無頭沙盒環境（無實體手機瀏覽器、無正式 HTTPS 網域與實際 Google OAuth 流程），**尚未於實機執行，明確標示為 PENDING**，請於 Muse 完成 GitHub Pages 部署後進行最終驗收：

| 項目 | 實機驗收重點 | 目前狀態 |
| :--- | :--- | :---: |
| 電腦全螢幕與大螢幕佈局 | Chrome / Edge / Safari 進入 Fullscreen API、四區固定配置、右側詳情欄與縮放設定 | **PENDING** |
| 手機直向與橫向介面 | iPhone / Android 實機確認無水平溢出、手牌左右滑動、Bottom Sheet 不遮蔽底部確認按鈕 | **PENDING** |
| iOS Safari & PWA Standalone | 加入主畫面後 Safe Area 顯示、離線啟動、Google 登入 Redirect 回傳不立即登出 | **PENDING** |
| Firebase 跨裝置存檔與衝突保護 | 電腦與手機切換登入同一 Google 帳號，確認 `revision` 防舊本機資料覆寫雲端 | **PENDING** |
| Service Worker 更新一致性 | 遞增 `CACHE_VERSION` 後確認對局中不強制重載、更新後無新舊 JS 混版 | **PENDING** |
| 線上多人模式（V2） | 預留於 V2 開發，目前僅完成 `firestore.rules` 隱藏資訊隔離層規劃 | **V2 規劃中** |
