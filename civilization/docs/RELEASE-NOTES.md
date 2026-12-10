# Release Notes — Civilization: A New Dawn — Terra Incognita (V3.6 Mobile Civilization)

## 交付版本總覽

本交付包為 **V3.6.0 Mobile Civilization（手機操作革命版）**，以 GitHub Pages 現有 **V3.5 完整跨裝置策略版**（`wyverner2005/web-game/civilization/`，Commit `be184782314b2c8418b1321c704402ee8c51f661`）為唯一開發基準進行增量升級，絕不回退至 Drive V3.4 Stage 2。

- **100% 完整保留既有核心系統**：官方 Terra Incognita + 本體規則引擎、59 張內嵌原創圖像素材（`js/services/assets-data.js`）、18 位領袖與構圖校準、三級策略 AI、原創交響音樂與音效、Firebase 跨裝置同步（`CLOUD_GAME_ID = 'civilization-a-new-dawn'`）以及 `STATE_SCHEMA_VERSION = 3` 存檔相容性。
- **零改動共用雲端模組**：`shared/cloud-panel.mjs`、`shared/cloud-core.mjs` 與 `shared/firebase-game-cloud.mjs` 維持原狀，確保對其他 Web Game 零影響；本版透過 `civilization/js/services/cloud.js` 的 MutationObserver 監聽將同步狀態無縫整合至手機頂部狀態列。
- **ZIP 目錄結構規範**：`civilization-v3.6.zip` 根目錄為單一層級 `civilization/`，無重複巢狀目錄。

## V3.5 → V3.6 增量升級亮點（Phase A + Phase D + Phase E）

| 項目 | V3.5 既有基礎 | V3.6 增量革新 |
| --- | --- | --- |
| 1. 三段式 Bottom Sheet（P0） | 固定 `min(74vh, 620px)` 單段開關＋阻塞式遮罩 | 改以 `sheetSnapState`（`collapsed` / `half` / `expanded`）管理；支援手指拖曳吸附與快捷切換；**收合與半開狀態不顯示遮罩，背景地圖全程可拖曳、縮放與點選**；收合絕不取消當前行動與已選目標 |
| 2. 六張焦點卡同時顯示（P0） | 手機單張寬 148px，390px 僅可見約 2.5 張 | 預設改為**六張焦點卡同時總覽（`compact` 模式）**，依實際焦點列動態排序顯示 `1, 1, 2, 3, 4, 5` 強度（含政體與效果修正）、類型圖示、繁中名稱、等級 `I–IV` 與貿易標記；就地更新 DOM 搭配 **FLIP 平滑位移轉場**，支援長按開大圖燈箱，並保留 V3.5 橫向大卡（`wide` 模式）可切換記憶 |
| 3. 地圖優先智慧行動流程（P0） | 需反覆在面板與地圖間切換確認 | 選卡半開檢視能力 → 選擇行動模式自動收合 → 焦點列上方出現**情境式固定行動確認列（`#action-confirm-bar`）**，顯示多選計數、軍隊／商隊步數與路徑、交戰勝率、取消（僅限未提交行動）／重選／確認／完成重置；點擊不合法格顯示具體原因提示 |
| 4. 文明行動羅盤（P1） | 手機頂部按鈕過多、容易換行壓縮地圖 | 新增古代航海星盤風格**文明行動羅盤**（9 大功能 SVG 九宮格＋存檔／焦點列模式／首頁快捷列），操作後自動關閉；手機頂部精簡為單列（回合、領袖、事件盤、勝利進度、整合雲端同步狀態） |
| 5. 手機橫向戰略模式（P1） | 僅 1024px / 640px 斷點，橫向仍沿用高面板 | 新增專屬 **Landscape Strategy Mode**（40px 單列頂欄、右側可收合面板、底部精簡六卡、地圖保留 68–75% 區域）；直向↔橫向旋轉完整保留地圖中心視角、縮放、選卡、目標、步數與奇觀追加狀態 |
| 6. 手機地圖手勢精修（P1） | 基本單指平移與雙指縮放 | 強化雙指中心點同步平移＋捏合縮放、2 指→1 指無縫接續防誤點、`requestAnimationFrame` 合併更新（零 SVG 重建）、長按檢視六角格、雙擊定位、`pointercancel`/`lostpointercapture` 容錯，以及 640px 以下可點擊展開的互動式小地圖 |
| 7. iOS Safari 與手機可讀性（P0） | 基本響應式與 `viewport-fit=cover` | 全面導入 `100dvh` 搭配 `100vh` 回退與 `safe-area-inset-*`、重要按鈕 `>= 44×44px`、卡牌能力 18–20px、支援 `prefers-reduced-motion`；手機首頁改為專屬單欄布局，主要按鈕與雲端入口置頂、次要功能可收合 |

## 給 Muse AI 的部署指令

1. 請保留現有 `civilization/` V3.5 備份（Git Commit `be184782314b2c8418b1321c704402ee8c51f661` 以便隨時回復）。
2. 將 `civilization-v3.6.zip` 解壓至 `wyverner2005/web-game/` 根目錄（壓縮包頂層即為 `civilization/`，請確認不可產生 `civilization/civilization/` 巢狀目錄）。
3. 本版未修改 `shared/` 下任何 Firebase 共用模組，無需動到其他遊戲檔案。
4. 確認 `civilization/index.html` 資源版本參數為 `?v=v3-6` 後推送至 GitHub Pages（`https://wyverner2005.github.io/web-game/civilization/`）。
5. 部署完成後，請直接檢查實際 GitHub Pages 線上網址（含強制重新整理 `?v=v3-6`）確認無 404、Console 零錯誤且 Firebase Google 登入與跨裝置存檔正常運作。
