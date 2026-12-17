# GWENT v3.3.1 品質驗證報告（QA_REPORT.md）

> **驗證版本**：`v3.3.1`（開發基準 commit `f7d94a8671dea51eafa39274257b3c4569297af9`，保留史凱利傑紫色戰船盾徽）  
> **驗證日期**：2026-12-16  
> **本機測試伺服器**：`http://127.0.0.1:8766/gwent/`

---

## 一、自動化測試（Automated Node Tests）

以下所有自動化測試皆於交付前在 Linux VM（Node.js v22.23.5）實際執行並全數通過：

| 測試項目 | 指令 | 結果 | 驗證覆蓋內容 |
|---|---|---|---|
| 全專案 JS 語法檢查 | `for f in sw.js data/gwent-data.js js/*.js; do node --check "$f"; done` | **PASS** | 全站 13 支核心腳本（含新 `js/image-loader.js`）與 `sw.js` 零語法錯誤 |
| **v3.3.1 卡池稽核、圖片穩定性與版本一致性** | `node tests/image-stability-v331.test.cjs` | **PASS (10/10)** | 201 筆定義／25 領袖／4 衍生卡／9 組異圖 0 重複；保留 `skellige_seafarer_shield.svg`；201×2 張縮圖與大圖（84×2 Base64＋117×2 RIFF/WEBP 磁碟檔）＋陣營盾徽／卡背／全圖示 0 缺檔、0 大小寫不符；`GwentImage.resolve()` 優先內嵌；自動重試 2 次→縮圖降級→SVG 備援狀態機與診斷紀錄；全站 0 殘留未解析 `src`、手牌／戰場 0 `loading="lazy"`；HTML／Codex／Manifest／SW 版本統一 `v3.3.1` 且 SW `install` 不強制 `skipWaiting()` |
| v3.0 血與酒／石之心規則回歸 | `node tests/rules-v300.test.cjs` | **PASS** | 狂戰士＋蘑菇先後順序、爾米亞、凱瑞絲集結、坎比召喚海姆達爾、史凱利傑第 3 局復活、史凱利傑風暴、恩希爾白色火焰／入侵者、法蘭西絲卡雛菊、艾瑞汀背叛者、迪門家族海盜 |
| v3.1 25 位領袖與 10 項高風險互動 | `node tests/rules-v310.test.cjs` | **PASS** | 25 位領袖（5 陣營×5）、阿尼約夫／殘廢者哈拉德／埃斯特、布蘭王向下取整、迪門海盜不自燒、史凱利傑第 3 局復活醫護連鎖、第 1 局平手先手、計分順序、誘餌坎比 |
| v3.2 官方進階模式邊界值 | `node tests/advanced-v320.test.cjs` | **PASS** | 五陣營進階預組皆合法且附戰術提示；單位 21/22、特殊＋天氣 5/6、間諜 2/3、醫護 2/3、總基礎戰力 130/131 邊界值、生成卡排除、AI 進階合規 |
| v3.3 官方 Solo Challenge 全規則 | `node tests/solo-v330.test.cjs` | **PASS** | 異陣營強制、玩家自動排除惡劣天氣保留晴空、完整／標準組牌變體、連續天氣續翻、間諜／集結／灼燒／敏捷／誘餌零洩露、最終回合、25 位領袖 Solo 效果、牌庫耗盡與中途存檔還原 |
| 500 場確定性 AI 壓測 | `node tests/ai-sim-v300.test.cjs` | **PASS** | 500/500 完賽、0 非法行動、0 死鎖、0 例外（平均 2.71 局／場，平均決策 1.72ms） |

---

## 二、實際瀏覽器全面驗收（Live Browser Verification — 10 大卡圖介面）

於內建 Chromium 瀏覽器實測 `http://127.0.0.1:8766/gwent/`（桌機 `1440×900` 與手機直式 `390×844`）：

| # | 驗收項目 | 視口 | 結果 | 實測證據 |
|---|---|---|---|---|
| 0 | 版本標示與既有核心功能保留 | 桌機＋手機 | **PASS** | 頁籤標題、頂列 `GWENT v3.3.1`、主視覺 `LEGENDARY EDITION · v3.3.1` 一致；桌機 `#btn-fullscreen` 全螢幕按鈕與 `#btn-beyond-sky`「天空之外」連結存在；`assets/factions/skellige_seafarer_shield.svg` 完整保留顯示 |
| 1 | 首頁領袖選擇 | 桌機 1440×900 | **PASS** | 史凱利傑紫盾與 5 位史凱利傑領袖（含阿尼約夫、殘廢者哈拉德、埃斯特）5/5 `gw-img-loaded`；切換北方領域 5/5 領袖 `gw-img-loaded`，0 fallback |
| 2 | 牌組工坊 | 桌機 1440×900 | **PASS** | 工坊內 73/73 張卡池、領袖與牌組縮圖 `gw-img-loaded`，0 未載入、0 fallback |
| 3 | 完整卡牌圖鑑（清單＋預覽） | 桌機＋手機 | **PASS** | 標題正確顯示 **`GWENT v3.3.1 完整卡牌圖鑑`**（已修正舊版 `GWENT 3.0`）；清單 370/370 圖資＋右側預覽圖皆 `gw-img-loaded` |
| 4 | 卡圖牆（Grid 模式） | 桌機 1440×900 | **PASS** | 捲動瀏覽全表 **201 / 201** 張縮圖 `gw-img-loaded`，0 未載入、0 fallback |
| 5 | 開局棄牌（Mulligan） | 桌機 1440×900 | **PASS** | 開戰後開局換牌介面 10/10 張手牌縮圖 `gw-img-loaded`，完成換牌流暢進入戰場 |
| 6 | 手牌（Hand） | 桌機 1440×900 | **PASS** | 10/10 `.hand-card-img` 皆 `loading="eager"`（0 個 `loading="lazy"`）且 `gw-img-loaded` |
| 7 | 雙方戰場（Battlefield） | 桌機 1440×900 | **PASS** | 打出輕型長船（集結×3）與對手史坦尼斯王子（間諜）、剛特＋黑暗×3；雙方戰場 8/8 `.board-card-img` 皆 `loading="eager"` 且 `gw-img-loaded`，雙方領袖／盾徽／卡背皆正常顯示 |
| 8 | 墓地（牌堆與墓地圖鑑） | 桌機 1440×900 | **PASS** | 第 1 局結束後雙方墓地頂牌縮圖載入正常；開啟「我方墓地」圖鑑 12/12 圖資 `gw-img-loaded` |
| 9 | 卡牌放大檢視（`.codex-viewer-img`） | 桌機＋手機 | **PASS** | 實測內嵌經典卡（弗爾泰斯特・攻城大師）與外置 WebP 卡（阿尼約夫・弒父者、維瑟米爾）大圖皆成功渲染（桌機 `358×516`、手機 `246×356`）且 `gw-img-loaded` |
| 10 | 變身與召喚生成卡 | 桌機 1440×900 | **PASS** | 實測 `514 變身狂熊戰士`、`516 變身年輕狂熊`、`500 海姆達爾`、`21 牛魔王護衛隊` 之縮圖與大圖皆 `gw-img-loaded` |
| 11 | 手機直式操作與圖鑑關閉 | 手機 390×844 | **PASS** | 首頁 17/17 可見圖＋3/3 史凱利傑紫盾皆 `gw-img-loaded`；開啟完整圖鑑→點開大圖檢視→關閉大圖→關閉圖鑑返回首頁全程順暢；頁面累計 410 張 `gw-img-loaded`、0 張 `gw-img-fallback` |
| 12 | **HTTP 伺服器請求完整性與錯誤率** | 桌機＋手機 | **PASS** | 本機伺服器 log 實測全程 **190 / 190 筆 HTTP 200 OK**（**0 筆 404／5xx**）、**0 Console Errors**、**0 Page Errors** |

---

## 三、尚未驗證項目（環境限制無法於此遠端 VM 實測）

以下項目受限於遠端 Linux 沙盒與瀏覽器測試介面限制，需於部署至 GitHub Pages 後由實機抽測確認：

1. **實機 iPhone Safari 與 iPhone PWA 獨立模式**：包含加入主畫面後之安全區顯示、直橫向旋轉重排、從背景切回前景自動復原停滯圖片，以及自 `gwent-v3.3.0-legendary-shield2` 升級至 `gwent-core-v3.3.1`＋`gwent-img-v3.3.1` 時「不於對戰中強制更新、顯示更新提示條」之實機流程。
2. **PWA 實際斷網離線模式**：因遠端沙盒內建 `webview_browser` 不支援 `page.evaluate()` 與離線網路模擬（Offline Emulation），Service Worker 註冊狀態與斷網後由 `gwent-img-v3.3.1` 讀取快取之實機行為已透過程式碼與自動化靜態稽核確認，尚未於真機斷網實測。
3. **真實 Google OAuth 登入與 Firebase Firestore 雲端同步**：本環境無個人 Google 登入憑證；已確認 Firebase 設定與同步掛鉤完整保留未被更動。
4. **既有本機 Playwright 腳本（`tests/battlefield-v251.test.cjs` 等）**：本 VM 未全域安裝 npm `playwright` 套件（`MODULE_NOT_FOUND`）；對應視覺與操作均已透過內建 Chromium 瀏覽器子代理逐項實測完成。
