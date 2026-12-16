# Age of Galaxy｜銀河開拓史— 繁體中文銀河探索策略 Web App

一款專為手機直向、平板橫向與桌面大螢幕打造的純前端靜態網頁策略遊戲，支援 **2–4 人自訂對局**（任意組合真人同機輪流與多難度 AI），可直接部署於 GitHub Pages。

## 專案模組架構

```text
astral-frontier/
├── index.html       # 主頁面與雙版面頂部工具列
├── styles.css       # 深靛宇宙風格、星雲背景、金屬字標與精簡／三欄響應式樣式
├── js/
│   ├── data.js      # 12 原創陣營、8 原創星系、9 科技、5 貿易合約、異象池與向量 SVG 美術
│   ├── state.js     # 2–4 座位自訂對局初始化與 localStorage 本機存檔／續玩
│   ├── rules.js     # 純規則引擎、費用與前置判定、不可用原因、星域推進、艦隊檢閱與終局計分
│   ├── ai.js        # 僅依可見盤面決策之 AI（新手／標準／專家三段難度與對手威脅評估）
│   ├── audio.js     # Web Audio API 合成科幻音效與靜音控制
│   ├── ui.js        # 設定頁、星系航路圖、點卡預覽確認彈窗、同機交接畫面與圖鑑教學
│   └── main.js      # 主控制器、AI 順位排程、Escape 快捷鍵與版面偏好保存
├── ASSETS.md        # 素材來源與原創授權清單
└── README.md        # 專案說明與 GitHub Pages 部署步驟
```

## GitHub Pages 部署說明

1. 將整個 `astral-frontier/` 資料夾內的檔案推送至 GitHub 儲存庫（例如 `main` 分支根目錄或 `docs/` 資料夾）。
2. 前往 GitHub 儲存庫的 **Settings → Pages**。
3. 在 **Build and deployment → Source** 選擇 **Deploy from a branch**，指定分支（如 `main`）與目錄（`/` 或 `/docs`），點擊 **Save**。
4. 等待約 1–2 分鐘後即可透過 `https://<你的帳號>.github.io/<儲存庫名稱>/` 直接遊玩，無須任何後端伺服器或建置步驟。

## 本機開發預覽

因使用標準 ES Modules（`<script type="module">`），請以任意靜態伺服器啟動：

```bash
python3 -m http.server 8080
# 開啟 http://localhost:8080/
```

## v3.10 — 敵方事件透明度（2026-12-16）

- 突襲、群湧及霸主佔領記錄發動者、星系／星球、戰艦成本及原持有者損失。
- 陰謀、心靈控制、隱形戰艦、高度侵略等敵方造成的實際資源損失新增獨立紀錄；單人劇本的重要損失亦有通知。
- 真人受到損失時顯示可確認的簡短通知；AI 暫停，確認後依原本的待決流程繼續。
- 地圖佔領外框依實際玩家顏色，顯示 AI 座位編號而非截斷姓名。
- 保留原佔領規則與存檔格式，不回填舊版缺漏事件；更新資源版本至 v3-10。

驗收：新增 `tests/enemy-impact.test.mjs`，涵蓋 R1 突襲、群湧成本、保護判定、事件持久化、不必要的通知抑制；擴充 modal-navigation 測試，驗證玩家顏色、AI 編號及通知確認不破壞招募視窗。
