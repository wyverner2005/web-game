# Civilopedia 2.0 品質驗收與自動化測試報告（QA_REPORT.md）

- **測試日期**：2026-12-11
- **測試版本**：Civilopedia 2.0（立基於 Game Engine V3.6.1 `v3-6-1-rc2`, base `451b4ec`）
- **測試環境**：Node.js v18.20.4 / Python 3.11.2 / 靜態資源與 ESM 模組自動化斷言

---

## 一、自動化測試總覽

| 測試類別 | 測試項目 | 結果 | 備註 |
|---|---|---|---|
| **既有引擎回歸** | `tests/engine.test.mjs`（T1–T14 共 14 項） | ✅ **14 / 14 PASS** | 零失敗，V3.6.1 核心引擎與 P0 修正完全零受影響 |
| **ESM 語法檢查** | `civilopedia-data.js`、`civilopedia-svg.js`、`civilopedia.js` | ✅ **3 / 3 PASS** | `node --check` ESM 模式全部通過，無語法錯誤 |
| **單一資料來源與數量驗證** | 八大入口 (8)、十二大核心規則 (12)、六大行動 (6)、全百科 158 筆 | ✅ **PASS** | 24 普通行動卡、18 領袖、18 專屬卡、36 奇觀、16 城邦與外交、5 行政區、6 政體、13 勝利卡、22 地形資源與標記 |
| **圖資零破圖驗證** | `ASSET_PATHS` 全 59 份內嵌 WebP（領袖×18、橫幅×18、行動×6、徽章×6、奇觀×4、地形×6、封面×1） | ✅ **59 / 59 PASS** | 全部解析為有效 `data:image/webp;base64,...`，零重複下載、零破圖 |
| **SVG 圖解驗證** | 六大行動繁體中文六角地圖與轉盤 SVG | ✅ **6 / 6 PASS** | Science、Culture、Economy、Industry、Military、Growth 皆含合法 `<svg>` 結構 |
| **深層連結錨點驗證** | 16 組主要與進階規則錨點（含 `#industry-build-city`, `#military-combat`, `#growth-district`, `#government`, `#exploration`, `#victory`） | ✅ **16 / 16 PASS** | 零缺漏，並支援 `#codex/<itemId>` 單卡直連 |
| **檔案影響範圍隔離** | `diff -rq repo/civilization build/civilization` | ✅ **PASS** | 僅新增/更新 `rules.html`、`css/civilopedia.css`、`js/data/civilopedia-data.js`、`js/ui/civilopedia*.js` 與 `docs/*`；`index.html`、`js/engine/*`、`js/services/cloud.js`、`js/ui/app.js` 100% 未改動 |
| **Firebase 隔離檢查** | 確認 Civilopedia 2.0 僅讀寫獨立 `localStorage` (`civ2_cp_*`) | ✅ **PASS** | 零匯入 `cloud.js`、零寫入正式對戰存檔 |

---

## 二、功能驗收檢核對照

- [x] **本體／Terra Incognita 切換**：預設顯示完整擴充版，可即時切換至本體模式，同步更新規則條文、事件轉盤（TI 6 格／Base 8 格）與行動列模擬器（6 格／5 格）。
- [x] **六大行動十段完整圖文教學**：每項行動皆含 10 大單元、Lv.I–IV 進化對照表（連結至百科詳情）與繁體中文六角地圖／轉盤 SVG 圖解。
- [x] **GWENT 風格完整卡牌百科**：支援中／英文即時搜尋、分類／科技等級／擴充篩選、分頁載入（每頁 24 筆避免首頁卡頓）、點擊即顯示右側詳情（手機於上方展開）、科技升級前後比較、領袖↔專屬卡雙向跳轉，以及大圖燈箱與手機左右滑動切換。
- [x] **戰力試算器校準**：依官方 TI p. 16 規則計算 36 種 `1d6 vs 1d6` 結果（平手守方勝），精準對應引擎公式。
- [x] **既有功能完整保留**：開局檢核清單（自動存檔）、老手策略防雷折疊、官方參考資源與雙向返回遊戲入口（`./index.html`）皆完整保留。

---

## 三、部署前人工實機確認清單（供 Muse 上線前勾選）
1. 於桌機（1440px+）測試三欄模式與「全螢幕閱讀」切換，以及羊皮紙亮色／深色護眼切換。
2. 於手機（iPhone 390×844）測試單欄排版、目錄抽屜展開收合、卡牌燈箱左右滑動手勢。
3. 於正式環境確認 `index.html` ↔ `rules.html` 雙向連結、Firebase 登入／存檔正常且瀏覽器 Console 零紅字錯誤。
