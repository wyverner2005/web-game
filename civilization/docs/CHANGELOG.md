# Changelog — Civilization: A New Dawn — Terra Incognita

## [V3.6.0] — 2026-12-10 — Mobile Civilization（手機操作革命版）

### 新增（Added）
- **三段式 Bottom Sheet（`sheetSnapState`）**：支援 `collapsed`（約 8–12%）、`half`（約 25–35%）與 `expanded`（約 65–85%）三段高度，支援手指拖曳速度吸附與快捷段位按鈕；收合與半開狀態不啟用阻塞式遮罩，背景地圖保持完整互動。
- **六張焦點卡同時總覽（`focusBarMode: 'compact'`）**：手機預設單畫面同時呈現全部 6 張焦點卡（依實際焦點列動態排序），支援長按 460ms 開啟 GWENT 大圖燈箱、FLIP 平滑滑動重排動畫，並於設定與羅盤中提供切換回 V3.5 橫向大卡（`wide` 模式）並持久化記憶。
- **情境式固定行動確認列（`#action-confirm-bar`）**：位於焦點列上方，即時顯示焦點卡強度、領土多選計數、軍隊／商隊剩餘未動單位與路徑步數、交戰預估勝率、取消（僅限未結算目標選取）／重選／確認／完成重置操作。
- **文明行動羅盤（`#civ-compass-fab` / `#civ-compass-overlay`）**：古代航海星盤金色線條＋深藍玻璃風格，整合 9 項核心次要功能（參戰文明、科技發展、世界奇觀、外交關係、勝利議程、戰況紀錄、戰術顧問、規則速查、設定存檔）與快速存檔／模式切換／回首頁入口。
- **手機橫向戰略模式（Landscape Strategy Mode）**：針對 `max-width: 1024px` 且 `orientation: landscape` 與短視窗高度提供 40px 單列頂欄、右側可收合面板、底部六卡總覽與 68–75% 寬廣地圖區。
- **手機可展開小地圖**：640px 以下改為可點擊展開的浮動互動小地圖，點擊區域可直接平移主地圖視角。
- **手機頂部整合式雲端同步狀態（`#mobile-cloud-pill`）**：透過 `cloud.js` 的 `watchCloudStatus()` 即時同步顯示 Firebase 狀態並點擊開啟雲端面板，手機遊戲中隱藏原浮動徽章避免遮擋地圖。

### 改善（Changed）
- **地圖手勢引擎（`js/ui/map-renderer.js`）**：新增雙指中心點同步平移、2 指轉 1 指無縫鏡頭接續、`requestAnimationFrame` 合併更新（平移／縮放不重建 SVG）、長按檢視六角格（`onHexLongPress`）、觸控雙擊定位、手勢結束後 180ms 防誤選保護、`pointercancel`/`lostpointercapture`/`blur` 狀態清理，以及螢幕旋轉時 `preserveCenterOnResize()` 保留世界中心點。
- **不合法目標提示（`js/ui/app.js` / `js/ui/inspector.js`）**：商隊與軍隊點擊不合法格時明確顯示地形難度、渡海科技、蠻族阻擋或步數上限原因；無合法格時卡片仍可完整檢視能力與原因。
- **iOS Safari 與手機首頁（`styles.css` / `js/ui/modals.js`）**：套用 `100dvh` 搭配 `100vh` 回退與 `safe-area-inset-*`、支援 `prefers-reduced-motion`；手機首頁改為單欄布局，將「開始新遊戲／繼續遊戲」與雲端登入置於首屏，次要選單可收合展開。

### 保留與相容性（Preserved）
- 完整保留 V3.5 官方規則引擎、59 張內嵌素材、18 位領袖、智慧戰術顧問、奇觀追加行動、`STATE_SCHEMA_VERSION = 3` 存檔相容性與 `shared/` 共用 Firebase 模組（零改動）。

---

## [V3.5.0] — Commit `be18478`
- 初版跨裝置策略版：雙指縮放、單段 Bottom Sheet、卡牌燈箱滑動、智慧戰術顧問、VVVV2F 史詩變體、外交議程排除易卜拉欣與官方平手判定鏈。
