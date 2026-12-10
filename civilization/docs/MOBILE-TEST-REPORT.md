# Mobile Test Report — Civilization: A New Dawn — Terra Incognita (V3.6)

> **重要標示**：本報告嚴格區分「**模擬手機視口自動化測試（Chromium Mobile Emulation）**」與「**實體手機實機驗收（Physical iPhone Safari / Android Chrome）**」。所有無法在沙盒中直接操作實體手機的項目，皆明確標示為「⏳ 尚待實機驗收」，絕不將模擬器結果宣稱為實機通過。

## 1. 模擬手機視口端到端測試結果（13 / 13 PASS）

測試環境：Headless Chromium 156 Mobile Emulation（`touch: true`、`pixelRatio: 2.0`、iOS Safari UA）。

| 測試編號 | 裝置與視口 | 實測流程與斷言內容 | 結果 | 截圖 |
| --- | --- | --- | --- | --- |
| `M01` | iPhone 13 Pro 直向 (`390×844`) | 手機首頁單欄排版、「開始新遊戲／繼續遊戲」與雲端區塊於首屏可見、次要功能預設收合、無橫向溢出 | ✅ PASS | `01-mobile-portrait-home.png` |
| `M02` | iPhone 13 Pro 直向 (`390×844`) | 6 張焦點卡同時顯示於畫面內（免左右滑動）、單列精簡頂部狀態列（50px）、雲端狀態整合於頂列 | ✅ PASS | `02-mobile-portrait-map-6cards.png` |
| `M03` | iPhone 13 Pro 直向 (`390×844`) | 點擊文化焦點卡 → 三段式 Bottom Sheet 開啟至 `half`（270px）、**無阻塞式遮罩**、地圖保持可操作、焦點卡金色選中框 | ✅ PASS | `03-mobile-portrait-sheet-half.png` |
| `M04` | iPhone 13 Pro 直向 (`390×844`) | 切換 `expanded`（658px＋顯示遮罩）→ 切換 `collapsed`（移除遮罩）後，已選焦點卡與行動確認列完整保留不取消 | ✅ PASS | — |
| `M05` | iPhone 13 Pro 直向 (`390×844`) | 地圖優先多選合法領土格 → 面板維持收合不遮地圖、固定行動確認列即時更新選取數並啟用「確認擴張」 | ✅ PASS | `04-mobile-portrait-action-bar.png` |
| `M06` | 手機橫向戰略模式 (`844×390`) | 直向選取目標中途旋轉至橫向：頂部 40px 單列、地圖置中並維持 68%+ 主區域、6 張焦點卡可見、**已選卡與已選領土完整保留** | ✅ PASS | `06-mobile-landscape-strategy.png` |
| `M07` | iPhone 13 Pro 直向 (`390×844`) | 旋回直向並確認執行文化擴張 → 文化卡動態移至第 1 槽位、AI 自動完成回合並推進至第 2 回合 | ✅ PASS | — |
| `M08` | iPhone 13 Pro 直向 (`390×844`) | 開啟文明行動羅盤（9 項 SVG 功能完整呈現）、點擊「勝利議程」後羅盤自動關閉並開啟對應視窗 | ✅ PASS | `05-mobile-portrait-compass.png` |
| `M09` | iPhone 13 Pro 直向 (`390×844`) | 開啟 GWENT 卡牌大圖燈箱（6 顆分頁圓點與切卡）、取消未提交行動還原確認列、點擊展開手機版互動小地圖 | ✅ PASS | — |
| `M10` | iPhone 13 Pro 直向 (`390×844`) | 全程操作無任何應用程式 Console Error | ✅ PASS | — |
| `M11a` | 小尺寸手機 (`360×640`) | 6 張焦點卡同時可見、零橫向溢出、0 Console 錯誤 | ✅ PASS | — |
| `M11b` | 大尺寸手機 (`430×932`) | 6 張焦點卡同時可見、零橫向溢出、0 Console 錯誤 | ✅ PASS | — |
| `M11c` | 平板 (`768×1024`) | 6 張焦點卡同時可見、零橫向溢出、0 Console 錯誤 | ✅ PASS | — |

## 2. 實體裝置與線上環境待驗收清單（⏳ 尚待實機驗收）

部署至 `https://wyverner2005.github.io/web-game/civilization/` 後，需於實機確認以下項目：

1. **⏳ 實體 iPhone 13 Pro（iOS Safari）觸控手感與 Safe Area**：
   - 驗證實際上下滑動網址列收合時 `100dvh` 無畫面跳動，且 Home Indicator 不遮擋底部 6 張焦點卡。
   - 驗證雙指捏合縮放＋雙指同步平移、2 指放開成 1 指的連續鏡頭手感、長按卡牌開燈箱與長按地圖格檢視。
   - 驗證三段式 Bottom Sheet 手指拖曳速度吸附與內部捲動手勢分離。
2. **⏳ 實體 Android Chrome**：
   - 驗證 360px–430px 螢幕下字體大小、觸控精準度與橫向戰略模式。
3. **⏳ Firebase 線上跨裝置實機同步（Phase D 9 項情境）**：
   - 電腦 Google 登入開局並進行數回合 → 手機 Safari 同帳號登入載入最新進度 → 手機操作並儲存 → 電腦接續。
   - 測試雙機同時開啟產生版本衝突時之「使用雲端進度 / 保留此裝置進度」抉擇。
   - 測試飛航模式離線操作後恢復連線自動重試同步。
   - 測試 Safari 重新整理與完全關閉重開後的 Google 登入持久性。

## 3. 已知限制與後續版本規劃

- **本機離線開啟限制**：若直接以 `file://` 開啟而非部署於 `wyverner2005/web-game`，瀏覽器無法載入外部 Firebase SDK，系統會自動降級為「本機自動＋手動存檔模式」（屬預期安全降級行為）。
- **Phase B（V3.7 Immersive Civilization）與 Phase C（V3.8 Strategic Intelligence）**：依本次增量交付規劃，V3.6 優先確保手機操作革命與核心穩定性；智慧戰略地圖縮放分層、獨立城市管理面板（六角成熟度圖示）、文明競爭比較面板、科技發展路線圖、四種策略偏好進階戰術顧問與 AI 行動摘要鏡頭跟隨，將於 V3.6 線上實機驗收通過後依序於 V3.7 與 V3.8 增量推進。
