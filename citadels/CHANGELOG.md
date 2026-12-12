# 更新日誌（CHANGELOG）

本專案採用語意化版本控制（Semantic Versioning）。

## [1.0.1] - 2026-12-12

- 重整首頁、開局設定、戰場與圖鑑，加入新繪城景與羊皮紙卡框。
- 選角可先查看能力，再按卡片上的按鈕選擇或移除角色。
- 本機多人續玩會辨識當前席位並顯示交接畫面。返回首頁時暫停 AI。
- 補齊三張 PWA 圖示與城景離線快取，首次安裝可直接啟用。

## [1.0.0] - 2026-12-12

### 新增（Added）
- **100% 獨立重寫規則引擎（`js/engine.js`, `js/data.js`）**：因參考專案 `yulunwang/Citadels` 未附開源授權且混入 2016 新版規則，本專案完全自行實作 Classic 2000 ＋ The Dark City 規則引擎。完整收錄 18 位角色（8 經典 ＋ 10 黑暗城市）與 80 張建築卡（66 原版 ＋ 14 黑暗城市），並通過 `viewFor()` 嚴格隔離隱藏資訊。
- **完整 2–8 人規則**：支援 2 人／3 人雙角色流程、4–8 人選角與公開／暗棄規則、4 號角色不公開移除、7 人／8 人末位玩家補抽暗棄牌、女巫接管回合、稅務官收稅、外交官換建築、皇后鄰座與 5 人限制、鐘樓提前完城與摧毀還原、醫院受限行動、王座廳、舞廳禮儀與完整終局計分及平手判定。
- **四級公平 AI 與 Web Worker（`js/ai.js`, `js/search.js`, `js/ai-worker.js`）**：提供簡單、一般、困難、大師（IS-MCTS 不完全資訊抽樣與前瞻搜尋），所有難度皆僅接收 `viewFor()` 視角。
- **中古世紀歐洲城市 2D 介面（`index.html`, `styles.css`, `js/art-svg.js`, `js/app.js`）**：深橄欖綠／炭黑／古典金／羊皮紙雙主題、全原創 SVG 卡面與主視覺、電腦全螢幕固定四區戰場與右側即時詳情欄、手機直／橫向適配與 Bottom Sheet、獨立秘密選角介面、行動羅盤（`js/compass.js`）、本機多人暗牌交接遮罩。
- **完整 Card Codex 與互動規則書（`codex.html`, `rules.html`, `js/codex.js`）**：支援卡圖牆／圖文目錄切換、搜尋篩選排序、燈箱放大與左右滑動，以及繁體中文 SVG 流程／計分圖解。
- **PWA 與 Firebase 雲端同步（`manifest.json`, `sw.js`, `firebase-config.mjs`, `cloud-sync.mjs`, `firestore.rules`）**：沿用 `web-app-885cf` Firebase 專案（獨立 `CLOUD_GAME_ID = 'citadels-classic'`），解決 iOS PWA 登入與舊本機存檔覆寫問題，對局中不強制更新快取。
- **自動化測試套件（`tests/engine.test.mjs`, `tests/pressure.mjs`）**：涵蓋全角色、特殊建築、2–8 人配置、隱藏資訊隔離與多局 AI 壓力測試。
