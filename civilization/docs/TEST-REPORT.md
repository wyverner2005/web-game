# Test Report — Civilization: A New Dawn — Terra Incognita (V3.6)

- **開發基準**：GitHub `wyverner2005/web-game/civilization/` V3.5（Commit `be184782314b2c8418b1321c704402ee8c51f661`）
- **測試日期**：2026-12-10
- **測試環境**：Node.js v18.20.4 (`node --test`) ＋ Headless Chromium 156 + Selenium WebDriver

## 1. 自動化單元與規則回歸測試（20 / 20 PASS）

所有既有 V3.5 自動化測試均在未刪減任何原有斷言的情況下重新執行並全數通過：

- **`node --test civilization/tests/engine.test.mjs`**：**14 / 14 PASS（0 失敗）**
  - `T01`：全資料完整性（18 文明、36 奇觀、24 標準＋18 專屬焦點卡、5 行政區、6 政體）。
  - `T02`：Terra Incognita 2–5 人建局與本體規則 2–4 人建局。
  - `T03`：焦點列 `1-1-2-3-4-5`、政體 `>>` (+2 槽位)、喬治亞與泰姬瑪哈陵強度修正。
  - `T04`：科技轉盤（0–24、里程碑 3/6/10/14/19/24、超過 24 循環至 15）與升級標記繼承。
  - `T05`：文化擴張、資源獲取、成長行政區建造與荷蘭圍海造田事件。
  - `T06`：動態探索新大陸與封閉空洞自動補水。
  - `T07`：戰鬥結算（要塞奪取、蠻族擊敗＋蘇美史詩任務、平手守方勝、持續性堡壘勝利卡）。
  - `T08`：AI 資訊隔離（不可讀取未翻開 `tileStack` 與 `wonderDecks`）。
  - `T09`：完整多回合模擬（2 人／5 人 TI＋本體＋單人 AP）與長對局存檔往返。
  - `T10`：事件轉盤蠻族移動、重生與奇觀折價／流轉。
  - `T11`：威尼斯軍械庫完整回歸（槽位 5 觸發、槽位 1 重播不雙重重置、略過、AI 與存檔往返）。
  - `T12`：馬拉卡納體育場完整回歸（免費經濟不重置、略過、AI 與雙奇觀連攜佇列）。
  - `T13`：階段一回歸鎖定（`STATE_SCHEMA_VERSION === 3`、59/59 內嵌素材、18 領袖構圖與 10 項官方規則修正）。
  - `T14`：V3.5 規則校對與智慧顧問（`VVVV2F` 史詩變體、外交議程排除鄂圖曼易卜拉欣、官方平手判定鏈、`getSmartActionAdvice` 資訊隔離）。
- **`node --test shared/cloud-core.test.mjs`**：**6 / 6 PASS（0 失敗）**
  - 交易式原子合併寫入、舊裝置無法覆蓋較新雲端進度、離線待同步佇列還原與 compare-and-set、選用雲端時正確捨棄待同步變更、跨遊戲與畸形封包攔截、同裝置回執不誤判衝突。
- **JS 語法檢查（`node --check`）**：`app.js`、`map-renderer.js`、`inspector.js`、`modals.js`、`cloud.js`、`storage.js` 全數 0 錯誤。

## 2. 桌機回歸驗收（3 / 3 PASS）

| 桌機視口 | 驗證項目 | 結果 |
| --- | --- | --- |
| `1366 × 768` | 三欄桌機排版完整、文明羅盤自動隱藏、6 張焦點卡正常、無橫向溢出、Console 0 錯誤 | ✅ PASS |
| `1920 × 1080` | 地圖占主視野（1308px 寬）、右側智慧顧問與指揮面板完整、底部 6 卡清晰、無橫向溢出、Console 0 錯誤（已附截圖 `07-desktop-1920x1080.png`） | ✅ PASS |
| `2560 × 1440` | 高解析縮放正常、無橫向溢出、Console 0 錯誤 | ✅ PASS |

> 註：4K（`3840 × 2160`）樣式斷點維持 V3.5 原 `@media (min-width: 3200px)` 規則未變動；實體 4K 螢幕目視驗收列於待驗收清單。

## 3. Firebase 共用模組影響評估

- 本次 V3.6 **未修改 `shared/` 目錄下任何檔案**（`shared/cloud-core.mjs`、`shared/cloud-panel.mjs`、`shared/cloud-panel.css`、`shared/firebase-game-cloud.mjs` 均維持原樣）。
- 其他共用 `shared/` 的 Web Game 零受影響風險；`shared/cloud-core.test.mjs` 6/6 全數通過。
- 跨裝置實際 Google 登入與雙機同步（電腦↔手機 Safari）需於部署至 `https://wyverner2005.github.io/web-game/civilization/` 後在實機完成線上驗收（詳見 `MOBILE-TEST-REPORT.md`）。
