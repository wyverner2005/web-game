# Release Notes — Civilization: A New Dawn — Terra Incognita (V3.5 完整跨裝置策略版)

## 交付版本總覽

本交付包為 **V3.5.0 完整跨裝置策略版**，以 Google Drive 上最新版 **V3.4 Stage 2**（`civilization-v3.4-stage2.zip`，`1s53TqOVfw4QvVsJT51jATEIQYObDejKF`）為唯一開發基準進行增量升級。

- **100% 保留 V3.4 Stage 1 & Stage 2 所有功能**：階段一 10 項官方規則修正、59 張內嵌原創圖像資產（`js/services/assets-data.js` + `assets/manifest.json`）、威尼斯軍械庫與馬拉卡納體育場互動 UI／AI／略過佇列、18 位領袖 `object-fit`/`object-position` 校準與 `STATE_SCHEMA_VERSION = 3` 存檔相容性。
- **ZIP 目錄層級規範**：壓縮包內僅包含單一層級根目錄 `civilization/`（直接對應 `wyverner2005/web-game/civilization/`），絕不產生重複的 `civilization/civilization/` 巢狀目錄。

---

## V3.4 Stage 2 → V3.5 增量升級與差異對照

| 優先項目 | V3.4 Stage 2 既有基礎 | V3.5 增量新增與修正 |
| --- | --- | --- |
| 1. 戰略地圖與情境動效 | 6 大地形紋理＋SVG 圖案、0 Emoji 純 SVG 棋子、3 圖層模式、連續領土外框 | 修正 `triggerEffect` 全部事件對應（`build_city`/`build_wonder`/`build_district`/`reinforce`/`trade`/`explore`/`expand`/`combat`/`tech`），升級為**雙層光環波紋＋浮動 SVG 情境標籤**並依動畫速度縮放 |
| 2. 電腦大螢幕版與可讀性 | `1920×1080`／`2560×1440`／`4K`、字體全面 `>= 14px`、18 領袖構圖校準 | 頂部新增 `💡` 智慧建議快捷鍵，右側指揮面板整合「智慧戰術顧問」卡片，不遮擋 70% 地圖視野 |
| 3. 手機友善操作（重點補強） | 僅桌機三欄排版、無雙指縮放、無 Bottom Sheet | 新增完整 `<= 1024px` / `<= 640px` 行動排版：**雙指 Pinch-to-Zoom 捏合縮放＋單指平移**（`touch-action: none`）、**底部可下拉收合 Bottom Sheet**（點擊焦點卡／格子自動滑出）、**左滑參戰文明抽屜**、**橫向滑動 6 卡焦點列**、單欄化彈窗，並於開啟 Bottom Sheet／彈窗時自動隱藏浮動雲端徽章避免遮擋文字 |
| 4. 卡牌大圖預覽與左右滑動 | 單擊右側閱讀、雙擊／按鈕開 GWENT 燈箱、鍵盤 `←`/`→` 與 `ESC` | 大圖燈箱新增**觸控左右滑動切卡（Swipe Left / Right）**與**底部圓點分頁指示器**（`.lb-dots`），手機版單欄捲動完整呈現 |
| 5. 官方規則校對（對照 `圖文規則與攻略_v3.html`） | 完整 6 焦點卡、行政區、政體、探索、戰鬥、奇觀、階段一 10 項修正與雙奇觀互動 | ① 修正「外交手腕（Diplomatic）」議程**排除鄂圖曼「易卜拉欣 Ibrahim」**（官方規則明訂非外交卡）；② 補齊官方平手判定鏈：**勝利卡數 → 奇觀數 → 科技轉盤 → 城市數 → 領土格數**；③ 開局新增 BGG／攻略 v3 推薦之 **🌟 VVVV2F 史詩變體**（4 標準卡＋1 雙要塞卡，移除 1-要塞卡）；④ 修正 `T13` 開疆拓土測試 ID 為正確 `'expansionist'` |
| 6. 智慧行動提示與 AI 改善 | 三級 AI + AP 模式 + 資訊隔離 + 雙奇觀 AI 執行 | 新增資訊隔離版 [`getSmartActionAdvice`](../js/engine/ai.js)（前 2 名戰術推薦＋繁中理由＋一鍵選卡）；AI 強化**終局反殺／奪取領先者要塞（Last-Turn Heist）**與**最後一格完成成熟城市**評估權重 |
| 7. Firebase Google 登入與雲端同步 | 串接 `shared/cloud-panel.mjs` 交易式版本檢查、本機備援、Firestore 安全規則 | 更新同步模組快取版本 `?v=civ-v3-5`，修正行動版雲端徽章定位並於開啟抽屜／彈窗時自動避讓 |
| 8. 遊戲音樂、音效與動畫 | 原創交響 BGM + 10 種音效 | 新增專屬 `trade`（金幣和弦）、`reinforce`（盾牌共鳴）、`barbarian`（蠻族號角）音效，支援行動端首次觸控安全解鎖 AudioContext |

---

## 部署注意事項（給 Muse AI）
1. 請將 `civilization-v3.5.zip` 解壓至 `wyverner2005/web-game/` 根目錄（壓縮包內頂層即為 `civilization/`），部署後網址維持 `https://wyverner2005.github.io/web-game/civilization/`。
2. 解壓前請確認不會產生 `civilization/civilization/` 巢狀目錄；本壓縮包僅含 30 個追蹤檔案，59 張內嵌圖片已完整打包於 `civilization/js/services/assets-data.js`。
3. 快取版本號已更新至 `?v=v3-5`（`index.html`），完全相容既有 `STATE_SCHEMA_VERSION = 3` 雲端／本機存檔。
