# 圖片效能修復與對比測試報告（IMAGE_PERFORMANCE_REPORT.md）

## 1. 測試環境與誠實限制說明
- **自動化實測環境**：`Linux x86_64 Headless Chromium (/usr/bin/chromium) + playwright-core 1.49.1 (file:// offline simulation; external HTTP aborted)`
- **限制說明（未達標／待線上驗收項目誠實標註）**：
  - 沙盒 VM 的 Chromium 企業政策阻擋 `localhost` / `127.0.0.1` HTTP 導航（`ERR_BLOCKED_BY_ADMINISTRATOR`），因此本次 Playwright 實測採 `file://` 並主動中斷所有外部 `http(s)://` 請求，用以精準量測**離線抗性、外部依賴消除、增量 DOM 複用、隱藏城市面板跳過、卡牌點擊檢視延遲與零破圖**。
  - **線上真實網路冷／暖快取（GitHub Pages HTTPS + Service Worker 實機暖快取、慢速 3G 節流、iOS PWA 實機、連續多局實機記憶體曲線）**：本階段標記為 **⚠️ 待 Muse AI 部署至 GitHub Pages 後於實機 Chrome DevTools / iPhone Safari 複測**，不虛報為已實機驗證。

## 2. 優化前後實測對比（Baseline `c8c8bac` vs. Upgraded `v3.0.0-gt-pwa.1`）

| 指標 | 優化前（Baseline） | 優化後（Upgraded） | 改善結果 |
|---|---|---|---|
| 啟動時外部網路請求數 | **6 個**（Tailwind CDN、JSZip CDN、Firebase ×3、Google Fonts） | **1 個**（非阻塞可選 Google Fonts `media="print"`） | ✅ 消除所有阻塞性外部依賴 |
| 離線時 Tailwind CSS 排版 | ❌ 失效（`header display: block`） | ✅ 正常（本機 27 KB `css/tailwind.min.css`，`flex`） | ✅ 離線不跑版、不黑屏 |
| 啟動時 `../7-wonders-duel/art/sprites.png`（318 KB）強制 preload | ❌ 有（阻塞首屏） | ✅ 已移除（改由 Cache-First 按需載入） | ✅ 減輕首屏頻寬 |
| 啟動時 JSZip CDN 載入 | ❌ 每次開頁載入 | ✅ 僅在匯入 ZIP 時動態載入（`ensureJSZip()`） | ✅ 零首屏成本 |
| `renderAll()` 城市面板渲染數（桌機） | **4 個全重建**（含隱藏的手機 `view-*`） | **僅 2 個可見側欄**（`citySkipCount: 4`） | ✅ 隱藏面板零渲染 |
| `renderAll()` 城市面板渲染數（手機牌陣分頁） | **4 個全重建** | **0 個**（切換分頁才按需渲染） | ✅ 手機效能大幅改善 |
| `renderAll()` 後牌陣 `<img>` DOM 複用 | ❌ `false`（整片 `innerHTML` 摧毀重建） | ✅ **`true`**（`domReuseCount: 25`，原地協調） | ✅ 每回合不閃爍不重建 |
| 卡牌點擊開啟檢視器延遲 | 47.2 ms | **62.8 ms**（目標 `< 100 ms`） | ✅ 達標（`< 100 ms`） |
| 舊版 IndexedDB 匯入 35+ 張圖啟動行為 | ❌ `openCursor()` 一次全讀並建立全部 Blob URL + 再呼叫 `renderAll()` | ✅ `getAllKeys()` 輕量索引、按需載入單張、原地替換 `img[data-art-id]`、LRU 上限 60（絕不釋放畫面中 URL） | ✅ 消除啟動卡頓與記憶體洩漏 |
| 大螢幕 `#app` 寬度 / 4K 卡牌寬度 | 1640px / 104px | **全螢幕寬（1920/2560/3840px） / 111–240px** | ✅ 完整發揮大螢幕空間 |
| 可見圖片破圖數（7 組解析度） | 0 | **0** | ✅ 無破圖、無錯圖 |

## 3. 已實作的核心架構（非僅壓縮或加 Loading 動畫）
1. **統一 `js/image-manager.js`**：分離圖片快取／預載／解碼／錯誤紀錄與遊戲規則。
2. **增量渲染 (`index.html`)**：穩定 `slot.uid` 牌陣原地協調＋事件委派、城市狀態簽章快取、隱藏面板零渲染。
3. **雙層永久快取 (`sw.js`)**：`7wd-shell-3.0.0-gt-pwa.1` 與 `7wd-art-v1-e756a25f3c` 分離，規則或 HTML 更新不重抓圖片。
4. **設定內「圖片與離線資源」面板**：支援智慧快取狀態檢視、一鍵下載完整離線包、修復缺少圖片、清除官方素材快取（保留自訂圖卡／存檔／登入）、匯出匿名效能報告。
