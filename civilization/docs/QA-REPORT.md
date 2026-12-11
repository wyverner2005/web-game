# QA REPORT — Civilization: A New Dawn V3.7.0

- **測試日期**：2026-12-10
- **版本編號**：`V3.7.0`（Tag: `v3-7-0`）
- **測試原則**：僅依據本次環境實際執行之自動化測試與無頭 Chromium 視覺／互動驗證結果填寫；**凡未於實體裝置或真實線上環境驗證之項目，一律誠實標記為 `Not Tested`**，絕不宣稱全部通過。

---

## 1. 自動化單元與整合測試（Node.js v18.20.4）

執行指令：`node tests/engine.test.mjs`  
結果：**15 / 15 PASS（0 FAIL）**

| 編號 | 測試項目 | 狀態 | 備註 |
| :--- | :--- | :--- | :--- |
| T01–T14 | 既有 V3.6.1 規則引擎核心回歸測試（地圖生成、六大焦點行動、文化擴張、建城／奇觀、商隊、軍事戰鬥、科技升級、AI 回合、基本版與 TI 擴充規則） | **PASS** | 全數通過，未破壞既有規則引擎 |
| T15-1 | Action Compass 3.0 六大焦點卡引導與合法目標統計（TI 擴充與基本版） | **PASS** | 驗證 `buildActionGuidance()` 與 `getFocusCardQuickSummary()` |
| T15-2 | 探索板塊預覽 `getExplorePlacementPreview()` 座標展開與旋轉索引 | **PASS** | 驗證 12 格預覽座標與 `explorePlacementIndex` 切換 |
| T15-3 | 智慧戰略顧問 `getStrategicInsights()` 僅讀公開資訊 | **PASS** | 驗證透過 `getVisibleStateForPlayer()` 產出建議 |
| T15-4 | 裝置獨立顯示設定 `PREFS_KEY` 與雲端存檔隔離 | **PASS** | 驗證顯示偏好不寫入雲端同步存檔結構 |
| T15-5 | PWA `manifest.webmanifest` 與 `sw.js` 靜態結構檢查 | **PASS** | 驗證版本化快取與 Firebase 請求繞過規則 |
| Syntax | 全數 JS 模組 `node --check` 語法檢查 | **PASS** | 零語法錯誤 |

---

## 2. 無頭 Chromium 實機渲染與互動驗證（1920×1080 / 390×844 / 844×390）

執行方式：無頭 Chromium（CDP）載入 V3.7.0 並實際啟動新局、切換全螢幕／專注模式、點選文化焦點卡與縮放定位，全程監測 Console Error 與 Runtime Exception。

| 驗證項目 | 狀態 | 實測觀察與截圖證據 |
| :--- | :--- | :--- |
| 主控台零錯誤啟動與進入對局 | **PASS** | `FINAL ERRORS: []`，無未捕捉例外 |
| P0-1 首都皇冠、旗幟、雙層標籤與色弱幾何徽章 | **PASS** | 詳見 `01-desktop-1080p-strategic.png`、`02-desktop-fullscreen-action.png` |
| P0-1 混合模式 30% 領土填色與連續雙層外框 | **PASS** | 地形細節清晰可讀，相連領土邊界連續無內格粗框 |
| P0-1 文化行動綠色虛線＋勾選合法目標標示 | **PASS** | `02-desktop-fullscreen-action.png` 清楚顯示 6 處合法目標 |
| P0-2 文明行動羅盤 3.0 步驟條與文字引導 | **PASS** | 步驟 1/4 → 步驟 2/4 同步更新，下方確認列連動正常 |
| P0-5 桌機 1080p 三欄配置、勝利目標追蹤與戰略顧問 | **PASS** | `01-desktop-1080p-strategic.png` 版面均衡、無遮擋 |
| P0-5 地圖專注／全螢幕備援切換與視角保留 | **PASS** | `02-desktop-fullscreen-action.png` 正常切換並保留操作狀態 |
| P0-3 手機直向（390×844）與橫向（844×390）配置 | **PASS** | `03-mobile-portrait.png`、`04-mobile-landscape.png` 驗證無重疊（已於驗收中發現並修正專注模式退出鈕在 390px 寬度下之重疊問題） |

---

## 3. 未實測項目清單（Not Tested — 需部署至 HTTPS 後於實體裝置驗收）

下列項目受限於本機無頭沙盒環境（無法執行真實 HTTPS Service Worker 註冊、實體觸控手勢、實體 OS PWA 安裝與真實 Google OAuth 登入），**一律標記為 `Not Tested`**：

| 項目分類 | 具體待驗收項目 | 狀態 | 說明 |
| :--- | :--- | :--- | :--- |
| PWA 安裝與離線 | Android Chrome `beforeinstallprompt` 安裝與離線重啟 | **Not Tested** | 需於 HTTPS（GitHub Pages）與 Android 實體機測試 |
| PWA 安裝與安全區 | iOS Safari「加入主畫面」獨立模式與 `safe-area-inset-top/bottom` 實機檢視 | **Not Tested** | 需於實體 iPhone 測試劉海／動態島與底部 Home Bar |
| PWA 版本熱更新 | 線上由 V3.7.0 升版至下一版時之更新橫幅與存檔後安全重載流程 | **Not Tested** | 需實際變更 `sw.js` 版本於線上觸發 `updatefound` |
| 觸控手勢實機手感 | 實機單指拖曳、雙指縮放錨點、長按檢視與探索板塊旋轉觸感 | **Not Tested** | 程式碼已實作防誤觸與 `pointercancel` 處理，需實機確認流暢度 |
| 桌機原生全螢幕與高解析度 | 實體 32 吋 1080p、2560×1440、3840×2160、超寬螢幕與 Chrome／Edge 原生 Fullscreen API | **Not Tested** | 無頭環境僅能驗證 1080p 畫面與沉浸式專注備援 |
| Firebase Auth & Firestore | Google 登入（一般瀏覽器與 iOS/Android PWA 獨立模式）、`onSnapshot` 即時同步、離線恢復衝突比對、跨裝置顯示設定獨立性 | **Not Tested** | 沙盒未連入真實 Firebase 專案；已靜態檢核 `sw.js` 繞過規則與 `storage.js` 隔離邏輯 |

---

## 4. PWA 與 Firebase 靜態檢核紀錄
- `sw.js` 已明確排除所有非同源請求，以及路徑／主機含 `firebase`、`firestore`、`googleapis.com`、`gstatic.com`、`identitytoolkit`、`securetoken`、`accounts.google.com`、`__/auth/` 之請求，確保不干擾 OAuth 與即時監聽。
- `js/services/storage.js` 僅同步遊戲進度（`SAVE_KEY`）與歷史戰績（`HISTORY_KEY`）；所有 V3.7 顯示設定皆存於 `PREFS_KEY` 本機 `localStorage`，不寫入雲端文件。
- 離線狀態下 `saveGame()` 先寫入本機並附帶 `savedAt` 時間戳，恢復連線後由共用雲端模組依版本／時間戳比對，避免舊本機存檔覆蓋較新雲端存檔。
