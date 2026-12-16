# GWENT v3.3.0 部署指南（DEPLOYMENT.md — 供 Muse 部署）

> **目標 Repo**：`https://github.com/wyverner2005/web-game`  
> **正式網址**：`https://wyverner2005.github.io/web-game/gwent/`  
> **目標目錄**：`/gwent/`（**請勿更動** `/gwent-tactics/`、`/santorini/`、`/7-wonders-duel/` 或根目錄其他檔案）  
> **開發基礎 Commit**：`7198882882ae146da2553dda8677fcf39e8e87f7`

---

## 一、交付物清單

本次於 Google Drive `web app / GWENT / v3.3.0-Legendary-Solo-Advanced/` 提供：
1. `gwent-v3.3.0.zip`：完整可部署之 `/gwent/` 目錄內容（解壓後直接對應 repo 內的 `gwent/`）。
2. `CHANGELOG.md`：包含 v3.1.0、v3.2.0、v3.3.0 三階段完整變更紀錄。
3. `CARD_AUDIT.md`：201 筆程式卡牌定義、25 位領袖、436 張實體盒裝對照與卡圖覆蓋表。
4. `RULES_SOURCES.md`：第二版說明書頁碼對照與全部規則差異裁定紀錄。
5. `QA_REPORT.md`：自動化測試、實際瀏覽器測試與尚未驗證項目報告。
6. `DEPLOYMENT.md`：本部署說明。

---

## 二、本次新增與異動檔案總覽（僅限 `/gwent/` 內）

### 新增檔案
- `gwent/js/solo-engine.js` — 官方第二版 Solo Challenge 引擎（p.24–27）。
- `gwent/assets/cards/thumb/skellige_532_arnjolf_the_patricide.webp`（180×259）
- `gwent/assets/cards/full/skellige_532_arnjolf_the_patricide.webp`（308×584）
- `gwent/assets/cards/thumb/skellige_533_harald_an_craite_the_cripple.webp`（180×259）
- `gwent/assets/cards/full/skellige_533_harald_an_craite_the_cripple.webp`（308×584）
- `gwent/assets/cards/thumb/skellige_534_eist_tuirseach.webp`（180×259）
- `gwent/assets/cards/full/skellige_534_eist_tuirseach.webp`（308×584）
- `gwent/tests/rules-v310.test.cjs` — v3.1.0 25 領袖與 10 項高風險互動測試。
- `gwent/tests/advanced-v320.test.cjs` — v3.2.0 進階模式邊界值與 AI 合法性測試。
- `gwent/tests/solo-v330.test.cjs` — v3.3.0 官方單人挑戰全規則測試。
- `gwent/CARD_AUDIT.md`、`gwent/RULES_SOURCES.md`、`gwent/QA_REPORT.md`、`gwent/DEPLOYMENT.md`。

### 修改檔案
- `gwent/index.html` — 玩法模式與卡池分離、進階提示、Solo 設定面板、Solo 戰場狀態列、版本升至 `v3.3.0` 與 `?v=3.3.0`。
- `gwent/data/gwent-data.js` — 補齊史凱利傑 3 位實體領袖（25 位領袖、201 筆定義）、新增 `PLAY_MODES`、`ADVANCED_PREMADE_DECKS`（5 陣營含戰術提示）與第二版 p.19 進階檢核器。
- `gwent/js/engine.js` — 修正布蘭王向下取整、迪門海盜排除自燒、史凱利傑第 3 局醫護復活 bug、第 1 局平手原先手、牌庫檢索重洗、實作阿尼約夫／哈拉德／埃斯特領袖與 Solo 掛鉤。
- `gwent/js/ai.js` — 新增阿尼約夫／哈拉德／埃斯特評估與決策邏輯。
- `gwent/js/deck-workshop.js` — 新增標準／進階規則切換與 6 項即時檢核統計。
- `gwent/js/ui.js` — 玩法模式切換、模式隔離存檔（`gwent_saved_matches_v33`）＋舊存檔備份遷移、Solo 翻牌流程與速度切換、戰績模式標記。
- `gwent/js/card-codex.js` — 完整圖鑑動態顯示 25 位領袖。
- `gwent/css/workshop.css` — 玩法模式卡、進階工坊、Solo 設定與戰場狀態列響應式樣式。
- `gwent/sw.js` — 快取版本升級至 `gwent-v3.3.0-legendary`，加入 `./js/solo-engine.js?v=3.3.0`，維持安全更新流程（不於對戰中強制 `skipWaiting`）。
- `gwent/CHANGELOG.md`、`gwent/tests/rules-v300.test.cjs`。

---

## 三、部署步驟（給 Muse）

```bash
# 1. 拉取最新 main 分支
git checkout main
git pull origin main

# 2. 備份或覆蓋 /gwent/ 目錄（保留 repo 內其他目錄不動！）
# 將 gwent-v3.3.0.zip 解壓覆蓋至 repo 根目錄下的 gwent/
rm -rf gwent
mkdir -p gwent
unzip -q /path/to/gwent-v3.3.0.zip -d gwent

# 3. 確認僅有 gwent/ 有異動（gwent-tactics 等目錄完全未受影響）
git status

# 4. 本機快速執行自動化回歸驗證（不需額外套件，純 Node.js）
cd gwent
node tests/rules-v251.test.cjs && \
node tests/rules-v300.test.cjs && \
node tests/rules-v310.test.cjs && \
node tests/advanced-v320.test.cjs && \
node tests/solo-v330.test.cjs
cd ..

# 5. 提交並推送至 GitHub Pages
git add gwent/
git commit -m "release(gwent): upgrade to v3.3.0 (25 leaders, Advanced Mode, Official Solo Challenge)"
git push origin main
```

---

## 四、上線後驗證清單（GitHub Pages）

1. 開啟 `https://wyverner2005.github.io/web-game/gwent/`，確認頂部顯示 `GWENT v3.3.0`；若為舊 PWA 使用者，確認底部出現非強制性更新提示列，點「保存並更新」後切換至 `v3.3.0`。
2. 切換「史凱利傑」，確認 5 位領袖（含阿尼約夫、殘廢者哈拉德、埃斯特）圖文皆正確顯示。
3. 切換「進階對決」，確認首頁顯示 5 項進階統計與戰術提示，並開啟「牌組工坊」確認超標攔截與草稿儲存正常。
4. 切換「官方單人挑戰」，確認對手陣營不可與我方重複、開啟開戰並確認對手自動翻牌、點擊最新翻牌檢視能力、切換「快速結算」、重整後可從首頁繼續單人挑戰且不覆蓋其他模式存檔。
5. 於 iPhone Safari PWA 實機確認安全區留白、手機圖鑑可關閉返回戰場、以及 Google 登入同步正常。
