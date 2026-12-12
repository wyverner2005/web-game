# 授權稽核與素材聲明（LICENSES）

## 一、參考開源專案稽核結果（`yulunwang/Citadels`）

依開發規格要求，開工前已完整檢視 `https://github.com/yulunwang/Citadels`：

1. **原始碼授權狀態**：該 Repository **未包含任何開源授權檔案（GitHub API 回傳 `license: null`）**，依著作權法預設為「保留所有權利（All Rights Reserved）」，不可複製、修改或再散佈其程式碼。
2. **版本與規則完整度**：檢視其 `js/data.js` 與說明文件後，確認該專案僅支援 2–7 人，且混入了 **2016 年新版角色與建築**（如 Patrician、Scholar、Seer、Trader、Thieves' Den、Secret Vault、Basilica、Capitol、Ivory Tower），缺少多項 2000＋黑暗城市擴充角色與建築（如女巫、稅務官、皇帝、煉金術士、外交官、藝術家、鐘樓、燈塔、博物館、軍械庫、醫院、王座廳、舞廳等）。
3. **技術決策**：基於授權合規與規則純粹性雙重考量，**本專案未複製或沿用 `yulunwang/Citadels` 任何原始碼**，所有規則引擎（`js/engine.js`）、卡牌資料（`js/data.js`）、四級 AI（`js/ai.js`）、IS-MCTS 搜尋（`js/search.js`）與 UI 皆為 100% 獨立 Clean-Room 實作。

## 二、美術素材、圖示與音效授權

- **原版實體卡圖**：Citadels Classic 2000 與 The Dark City 原版插畫（Julien Delval、Florence Magnin、Jean-Louis Mourier 等）受原作者與發行商（Fantasy Flight Games / Asmodee / MultiSim）版權保護，未開放免費公開網頁再散佈。
- **100% 原創向量美術（`js/art-svg.js`）**：本專案所有 18 位角色紋章卡圖與 42 種建築卡插畫皆以程式化原創 SVG 繪製，無任何版權爭議，且可零延遲離線載入。
- **首頁插畫**（`art/citadel-at-dusk.webp`）為此網站新製作的中古城市場景。
- **原創 PWA 圖示（`icons/`）**：`icon.svg`、`icon-192.png`、`icon-512.png`、`icon-maskable-512.png` 皆為本專案原創生成。
- **原創合成音效（`js/fx.js`）**：採用瀏覽器原生 Web Audio API 即時合成，不含第三方受版權保護之音檔。

## 三、第三方執行期依賴

- **Firebase Web SDK v10.14.1**（由 `https://www.gstatic.com/firebasejs/10.14.1/` 動態載入，Apache-2.0 License）：僅於使用者線上使用 Google 登入與雲端存檔時載入，離線時自動降級至 `localStorage`。

## 四、商標聲明

《Citadels》（富饒之城）與《The Dark City》（黑暗城市）為原設計師 Bruno Faidutti 及相關發行商（MultiSim / Fantasy Flight Games / Asmodee）之作品與商標。本網頁專案僅供個人學習、規則推廣與非商業性質之數位化練習使用。
