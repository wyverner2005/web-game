# GWENT v3.3.1 部署指南（DEPLOYMENT.md — 供 Muse 部署）

> **目標 Repo**：`https://github.com/wyverner2005/web-game`  
> **正式網址**：`https://wyverner2005.github.io/web-game/gwent/`  
> **目標目錄**：`/gwent/`（**請勿更動** `/gwent-tactics/`、`/santorini/`、`/7-wonders-duel/` 或根目錄其他檔案）  
> **開發基礎 Commit**：`f7d94a8671dea51eafa39274257b3c4569297af9`（完整保留史凱利傑紫色戰船盾徽 `assets/factions/skellige_seafarer_shield.svg`）

---

## 一、交付物清單

本次於 Google Drive `web app / GWENT / v3.3.1-CardPool-ImageStability/` 提供：
1. `gwent-v3.3.1.zip`：完整可部署之 `/gwent/` 目錄內容（解壓後直接對應 repo 內的 `gwent/`，已包含 `assets/factions/skellige_seafarer_shield.svg` 與全數 234 張外置 WebP、3MB `js/assets-data.js` 與新模組 `js/image-loader.js`）。
2. `CARD_POOL_AUDIT_v3.3.1.md`：卡池完整度與 430 vs 436 張數差異核對報告。
3. `IMAGE_STABILITY_REPORT_v3.3.1.md`：圖片載入完整度、7 大空白根因修正與 10 大介面實測報告。
4. `QA_REPORT.md`：自動化測試（5 套＋500 場模擬）、10 大介面真實瀏覽器驗收與未驗證項目報告。
5. `CHANGELOG.md`：包含 v3.3.1 與先前版本之完整變更日誌。
6. `DEPLOYMENT.md`：本部署說明。

---

## 二、本次新增與異動檔案總覽（僅限 `/gwent/` 內）

### 新增檔案
- `gwent/js/image-loader.js` — 統一圖片解析（內嵌 Base64 優先）、自動重試 2 次、大圖降級縮圖、陣營紋章 SVG 終極備援、限流預載、可視區暖載與失敗診斷紀錄。
- `gwent/tests/image-stability-v331.test.cjs` — v3.3.1 卡池稽核、456 筆資源完整性、重試／降級狀態機與版本一致性自動化測試。
- `gwent/CARD_POOL_AUDIT_v3.3.1.md`、`gwent/IMAGE_STABILITY_REPORT_v3.3.1.md`。

### 修改檔案
- `gwent/index.html` — 載入 `js/image-loader.js?v=3.3.1`，統一全站樣式／腳本與介面版本標示為 `v3.3.1`，完整保留 `assets/factions/skellige_seafarer_shield.svg`。
- `gwent/sw.js` — 升級為雙版本快取（`gwent-core-v3.3.1` + `gwent-img-v3.3.1`），外置卡圖與陣營圖採 Cache-First 與正規化鍵、只快取 `HTTP 200` 合法圖片、自動清除舊版快取、維持不於對戰中強制更新。
- `gwent/js/ui.js` — 全面改用 `GwentImage`（`setImgSrc` 冪等更新 HUD、`cardImgAttrs` 消除手牌／戰場 `loading="lazy"` 與經典卡 404 競態、開局空閒預暖牌庫與衍生卡縮圖）。
- `gwent/js/card-codex.js` — 修正圖鑑標題 `GWENT 3.0` → `GWENT v3.3.1 完整卡牌圖鑑`，清單／卡圖牆前 18 張可視區優先載入＋`IntersectionObserver` 暖載，大圖預覽與檢視器全面啟用縮圖即時佔位與失敗降級＋相鄰預載。
- `gwent/js/deck-workshop.js`、`gwent/js/mobile-ui.js`、`gwent/js/quick-info.js`、`gwent/js/effects.js` — 統一導入 `GwentImage` 解析與容錯。
- `gwent/data/gwent-data.js` — 統一 `APP_VERSION = "3.3.1"`、`RULESET_VERSION = "3.3.1-legendary"`（保留 201 筆卡池定義與 `skellige_seafarer_shield.svg` 不變）。
- `gwent/manifest.webmanifest` — 統一 PWA 名稱與版本為 `GWENT v3.3.1`。
- `gwent/CARD_AUDIT.md`、`gwent/CHANGELOG.md`、`gwent/QA_REPORT.md`、`gwent/DEPLOYMENT.md`。

---

## 三、部署步驟（給 Muse）

```bash
# 1. 拉取最新 main 分支（確認以 f7d94a8 或更新為基礎）
git checkout main
git pull origin main

# 2. 僅更新 /gwent/ 目錄（保留 /gwent-tactics/、/santorini/、/7-wonders-duel/ 不動！）
rm -rf gwent
unzip -q gwent-v3.3.1.zip -d .

# 3. 驗證檔案完整性與自動化測試
ls -la gwent/assets/factions/skellige_seafarer_shield.svg gwent/js/image-loader.js
node gwent/tests/image-stability-v331.test.cjs
node gwent/tests/rules-v310.test.cjs
node gwent/tests/advanced-v320.test.cjs
node gwent/tests/solo-v330.test.cjs

# 4. 確認 git diff 僅限 gwent/ 且未覆蓋其他目錄
git status -s

# 5. 提交並推送到 main
git add gwent/
git commit -m "fix(gwent): v3.3.1 card pool audit, unified image stability & PWA cache hardening"
git push origin main
```

---

## 四、上線後快速抽檢項目（`https://wyverner2005.github.io/web-game/gwent/`）

1. 首頁頂列顯示 `GWENT v3.3.1`、副標顯示 `LEGENDARY EDITION · v3.3.1`，史凱利傑維持紫色戰船盾徽。
2. 開啟完整卡牌圖鑑確認標題顯示 **`GWENT v3.3.1 完整卡牌圖鑑`**，切換「卡圖牆」捲動到底確認 201/201 張圖正常顯示，點開經典卡與外置卡大圖皆正常放大。
3. 於開發者工具 Console 執行 `window.GwentImage.auditDom()` 與 `window.GwentImage.getFailures()` 確認 `broken === 0` 且無未恢復失敗。
4. 檢查 DevTools → Application → Service Workers 與 Cache Storage 確認更新為 `gwent-core-v3.3.1` 與 `gwent-img-v3.3.1`（舊版快取已自動清理），且不於對戰中強制重新載入。
5. 於實機 iPhone Safari / PWA 確認安全區、離線快取顯示與 Firebase 登入同步正常。
