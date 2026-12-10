# Changelog

## [3.0.0-gt-pwa.1] - 2026-12-10 — Grand Tabletop, PWA, Cost Audit & P0 Image Performance Fix

### Added
- **Unified `ImageManager` (`js/image-manager.js`)**: 整合記憶體快取、Cache Storage、IndexedDB 輕量鍵值索引（`getAllKeys()`）與按需 Blob 載入、受 DOM 保護的 LRU Blob URL 池（上限 60，絕不釋放畫面使用中 URL）、in-flight 去重、網路感測併發佇列、下一時代背景預載與相鄰卡牌預載。
- **Dual-Cache Service Worker (`sw.js`) & `ASSET_MANIFEST.json`**: 分離 `7wd-shell-3.0.0-gt-pwa.1` 與永久素材快取 `7wd-art-v1-e756a25f3c`（203 個素材 SHA-256 雜湊），僅更新 HTML／規則時不重新下載圖片；嚴格限縮於 `/web-game/7-wonders-duel/` Scope。
- **設定「圖片與離線資源」面板**：顯示快取狀態、已快取圖卡數、占用空間、自訂 IDB 數、活躍 Blob URL 數，提供下載完整離線圖卡包（含進度條）、修復缺少圖片、清除官方素材快取（不刪自訂圖卡與存檔）、匯出匿名效能診斷報告。
- **Grand Tabletop 大螢幕與裝置獨立設定 (`css/grand-tabletop.css`, `js/device-settings.js`)**: 解除 1640px 與 104px 卡寬限制，適配 1080p / 2K / 4K；獨立 Fullscreen API 按鈕與 ESC 同步；本機獨立字體、縮放、卡寬、側欄寬度與收合設定。
- **Card Inspector 2.0 (`js/inspector-2.js`)**: 桌機右側大圖、中文效果、統一費用明細與直接建造／棄牌／奇蹟操作；手機左右滑動 Bottom Sheet 2.0 與大圖燈箱；預設關閉的 Rules Debug Mode 與匿名 Bug Report 匯出。
- **Card Codex 完整卡牌圖鑑與執行期錯誤追蹤 (`js/card-audit-integrity.js`)**: 支援離線檢視全部 201 張卡牌與分類篩選。
- **非破壞性存檔遷移 (`js/save-migration.js`)**: 依 card ID 校正舊存檔靜態定義並保留動態狀態（含 Euclid 科技符號、Theano 固定領袖費用、已建奇蹟、阿斯塔蒂保護金），遷移前自動備份。
- **自動化測試套件 (`tests/`)**: `check-images.mjs`、`audit-cards.mjs`、`test-rules-cost.mjs`、`test-migration.mjs`。

### Changed
- **增量渲染重構 (`index.html`)**: `renderCenterStage()` 改以穩定 `slot.uid` 原地協調 DOM，未變更卡牌不重建 `<img>`；`renderCityView()` 加入狀態簽章快取與事件委派；`renderAll()` 僅渲染當前可見的城市面板，隱藏面板切換顯示時再渲染。
- **首頁載入最佳化**: 移除 `cdn.tailwindcss.com` 改用本機預編譯 `css/tailwind.min.css`（27 KB）；移除啟動時 `jszip` CDN 載入（改為匯入 ZIP 時動態載入）；移除 `../7-wonders-duel/art/sprites.png`（318 KB）強制首屏 preload；移除 `duel-cloud.mjs` 強制 `modulepreload`。
- **Firebase 同步 (`duel-cloud.mjs`, `firestore.rules`)**: 新增五種明確同步狀態（已同步／同步中／離線／同步失敗／存檔衝突）、popup 受限自動改用 `signInWithRedirect`；修正 `firestore.rules` 允許 `'master'` AI 難度寫入對戰紀錄。

### Fixed
- 確認木材／石料／黏土儲備原始成本皆為 3 金，並於自動化測試驗證商業減免、貿易優惠、商業稅收政令不互相混淆。
- 修正舊存檔遷移時覆寫 Theano 動態領袖費用的邊界問題。
- 修正 Card Codex 網格在 flex 彈窗中列高塌陷的問題。

---

# 《七大奇蹟：對決》P0 圖卡與版面回歸修復 CHANGELOG

- **目標專案**：`wyverner2005/web-game` → `7-wonders-duel/`
- **線上基準 commit**：`0c3f7f2` (`fix(7wd): correct Agora decree cost rule and upgrade AI difficulty across all expansions`)
- **修復日期**：2026-12-10
- **本次範圍**：僅修復 P0 圖卡映射、資源載入、快取版本與桌機／手機版面回歸，**未更動任何遊戲規則、AI 難度、擴充混搭邏輯、雲端同步、音效與戰績紀錄**。

---

## 一、問題根因與版本差異對照

| 異常項目 | 正常版本（修復前基準） | 異常版本（回歸來源 commit） | 問題根因 |
| :--- | :--- | :--- | :--- |
| **16 張 Agora 陰謀卡顯示為卡背** | `eef44d8` 之前 `CONSPIRACIES` 使用 `conspiracy_coup`、`conspiracy_extortion`、`conspiracy_espionage`、`conspiracy_sabotage`，可對應 `card-art.js` | `eef44d8`（Agora v2）起至 `0c3f7f2` | `eef44d8` 將陰謀卡擴充為官方 16 張並將 ID 全面改為 `consp_*`，但未同步更新 `card-art.js`，導致 `ArtPack.get(card.id)` 全數回傳 `null`、退回顯示 `../7-wonders-duel/art/senator_back.webp`（卡背），卡圖設定統計亦僅辨識 `178/194`。 |
| **大螢幕模式戰場金字塔圖卡過度縮小** | `12ea5eb` 前 `#conflict-and-progress` 高度較低，桌機牌陣圖卡較大 | `12ea5eb` / `b5e2d1b` 新增軍事軌分數月桂葉列後至 `0c3f7f2` | 新增軍事分數標記列使 `#conflict-and-progress` 高度增加約 35px，而 `renderCenterStage()` 在 `.wide-tabletop` 模式下將整個金字塔硬壓縮進剩餘視窗高度且下限僅 `38px`，導致 1440×900 桌機時代 I/II 圖卡縮小至 `43–45×62–64px`（甚至比手機版還小）、時代 III 縮至 `38×55px`。 |
| **大螢幕左側萬神殿神明圖卡過扁** | 手機／全覽模式維持 `2/3` 比例 | `.wide-tabletop` 側欄樣式 | `.wide-tabletop .pantheon-slot .inspect-card img` 設為 `height: clamp(24px, 4.5dvh, 47px)`，在 900px 螢幕僅約 40px 高，神明原圖難以辨識。 |
| **手機版（390px）頂部導覽列徽章重疊** | 寬螢幕無重疊 | 窄螢幕手機（`≤420px`） | `<header>` 標題列缺少 `min-w-0 overflow-hidden`，右側按鈕群較寬，導致「時代 I」徽章與「🖥️ 大螢幕」按鈕輕微重疊。 |
| **Console `favicon.ico` 404** | 無內嵌 favicon | 線上 GitHub Pages 子目錄 | 請求根目錄 `/favicon.ico` 回傳 404。 |

---

## 二、本次修改檔案與變更內容

### 1. `7-wonders-duel/card-art.js`
- 補齊全部 **16 張官方 Agora v2 陰謀卡（`consp_*`）** 的映射表，全部直接對應既有的 4 張官方陰謀卡素材（`../7-wonders-duel/art/conspiracy_coup.webp`、`../7-wonders-duel/art/conspiracy_extortion.webp`、`../7-wonders-duel/art/conspiracy_espionage.webp`、`../7-wonders-duel/art/conspiracy_sabotage.webp`），完全沿用原素材、不重新生成圖片，並保留舊 key 與 `conspiracy_back` 相容。
- 全專案 `ALL_CARDS_FOR_ART` 內建圖卡配對率由 **`178 / 194` 恢復為 `194 / 194`（100%）**，無痕模式免匯入 ZIP、不依賴 `localStorage` 即可完整載入。

### 2. `7-wonders-duel/index.html`
- **快取版本更新**：`<script src="card-art.js?v=static-cards-3">` 更新為 `card-art.js?v=static-cards-4`，避免瀏覽器與 GitHub Pages 沿用舊版映射快取。
- **大螢幕金字塔圖卡下限保護**：`renderCenterStage()` 在 `.wide-tabletop` 模式下將 `maxCardW` 合理下限提高至時代 I/II `64px`、時代 III `56px`（1440×900 桌機由 `43–45px` 恢復為 `64×92px`，面積放大約 2.2 倍，且維持水平寬度限制與全 5 排完整可視）。
- **視窗縮放即時重算**：加入 `requestAnimationFrame` 防抖 `resize` 監聽，確保切換視窗大小與螢幕旋轉時金字塔比例自動重新計算。
- **萬神殿側欄神明圖卡高度**：`.wide-tabletop .pantheon-slot .inspect-card img` 由 `clamp(24px, 4.5dvh, 47px)` 調整為 `clamp(46px, 7.2dvh, 72px)`。
- **手機版頂部導覽列防重疊**：補上 `min-w-0 overflow-hidden` 並新增 `@media (max-width: 430px)` 緊湊按鈕間距，消除 390px 窄螢幕「時代 I」徽章與「大螢幕」按鈕重疊。
- **內嵌 SVG Favicon**：新增 `data:image/svg+xml` 7D 徽章，消除 `favicon.ico` 404 Console 錯誤。

---

## 三、無痕瀏覽器驗收結果

- **靜態素材完整性**：`../7-wonders-duel/art/` 137 檔 + `leaders/` 60 檔 + `../7-wonders-duel/duel-hud-icons.webp` + `../7-wonders-duel/leader-thumbnails.webp` 共 199 個圖檔，PIL 完整性檢驗 0 損毀，GitHub Pages 實測全數 HTTP 200（0 筆 404）。
- **無痕模式（`localStorage.length === 0`，未匯入任何 ZIP）**：
  - `ALL_CARDS_FOR_ART` 辨識率：`194 / 194`（0 缺漏）
  - 16 張 Agora 陰謀卡卡背回退數：`0`（全數正確顯示官方陰謀圖卡）
  - 桌機版（1440×900）：時代 I 戰場圖卡 `64×92px`、0 破圖、0 橫向溢出、萬神殿神明與陰謀卡放大預覽正常、Console SEVERE 錯誤 `0` 筆。
  - 手機版（390×844）：時代 I 戰場圖卡 `46×66px`、0 破圖、0 橫向溢出（`scrollWidth === 390`）、頂部導覽列無重疊、卡牌點擊動作面板與原圖放大燈箱分離運作正常、Console SEVERE 錯誤 `0` 筆。

---

## 四、交給 Muse 的部署指引

1. 解壓 `7-wonders-duel-p0-art-fix.zip`。
2. 直接將 `7-wonders-duel/index.html` 與 `7-wonders-duel/card-art.js`（或整個 `7-wonders-duel/` 目錄）覆蓋至 `wyverner2005/web-game` 的 `7-wonders-duel/`；亦可直接使用壓縮包內的 `p0-art-fix.patch` 執行 `git apply p0-art-fix.patch`。
3. 執行語法驗證後提交推送：
   ```bash
   git add 7-wonders-duel/index.html 7-wonders-duel/card-art.js 7-wonders-duel/CHANGELOG.md
   git commit -m "fix(7wd): restore Agora conspiracy art mapping, desktop pyramid card size, and mobile header layout"
   git push
   ```
