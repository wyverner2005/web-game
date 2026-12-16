# QA_REPORT — GWENT：雙排戰術 (v1.0.0) 自動化測試報告

- **測試日期**：2026-12-16
- **測試環境**：Node.js v20+ 無頭執行環境 + 靜態語法檢查
- **整體結論**：**PASS（全部通過，0 錯誤）**

## 1. JavaScript 語法檢查 (`node --check`)
- `data/cards-data.js`：PASS
- `js/assets-data.js`：PASS
- `js/events.js`：PASS
- `js/engine.js`：PASS
- `js/ai.js`：PASS
- `js/audio.js`：PASS
- `js/effects.js`：PASS
- `js/quick-info.js`：PASS
- `js/card-codex.js`：PASS
- `js/deck-workshop.js`：PASS
- `js/ui.js`：PASS
- `js/mobile-ui.js`：PASS
- `sw.js`：PASS

## 2. 卡牌資料庫與預組牌組驗證
- 原創陣營總數：6 大陣營（PASS）
- 原創領袖總數：12 位（每陣營 2 位，PASS）
- 先攻戰術物總數：6 種（PASS）
- 可收集原創卡牌總數：108 張（6 陣營各 15 張 + 中立 18 張，PASS）
- 預組牌組資源點與張數檢查：
  - `ironbound`：25 張，151 / 165 資源點（PASS）
  - `shadow`：25 張，151 / 165 資源點（PASS）
  - `verdant`：25 張，148 / 166 資源點（PASS）
  - `abyssal`：25 張，152 / 165 資源點（PASS）
  - `frostcrown`：25 張，153 / 165 資源點（PASS）
  - `astral`：25 張，148 / 164 資源點（PASS）

## 3. 核心機制與三級 AI 完整模擬測試
- **列陣 (Formation) 與相鄰插槽部署**：近戰排正確觸發 +1 戰力與狂熱（PASS）
- **衛士 (Defender) 目標鎖定限制**：有衛士在排時 `getValidTargets` 僅回傳衛士 UID（PASS）
- **中毒 (Poison) 二層即殺**：第 1 層保留、第 2 層立即摧毀單位（PASS）
- **護盾 (Shield) 抵擋傷害**：10 點傷害被護盾完整吸收並移除護盾（PASS）
- **戰局序列化 (`exportState` / `importState`)**：完整匯出與還原（PASS）
- **三戰兩勝制六陣營對戰與三級 AI (`easy` / `normal` / `hard`)**：6 場交叉模擬與 3 難度對戰全數順利進入 `matchEnd`（PASS）
