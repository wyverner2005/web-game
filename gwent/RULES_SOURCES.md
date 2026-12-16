# GWENT v3.3.0 官方規則來源與差異裁定紀錄（RULES_SOURCES.md）

> **開發基礎 Commit**：`7198882882ae146da2553dda8677fcf39e8e87f7`（`/gwent/` 原版本 `v3.0.2`）  
> **目標規則版本**：《巫師昆特牌：傳奇之戰》（*Gwent: The Legendary Card Game*）官方第二版說明書（2nd Edition Rulebook）  
> **核對日期**：2026-12-16

---

## 一、採用之官方規則來源清單

| 編號 | 來源名稱 | URL | 版本／日期 | 涵蓋頁碼與用途 |
|---|---|---|---|---|
| S1 | **Gwent: The Legendary Card Game — Official Rulebook (2nd Edition PDF)** | https://cdn.shopify.com/s/files/1/0595/2611/9514/files/Gwent-rulebook-2nd-edition.pdf?v=1778680348 | 2nd Edition（全 28 頁） | 最高基準規則來源：p.2 目錄與 BGG FAQ、p.4 盒裝元件張數（436 張）、p.7 領袖與英雄免疫／布蘭王卡面、p.8 特殊牌／備用牌組／黃金規則、p.10–13 回合流程／啟動領袖／Pass／局末平手先手、p.14–15 計分順序附錄、p.16 組牌與五大陣營特性、p.17 單位能力、p.18 特殊與天氣能力、p.19 玩法模式與進階模式（Advanced Mode）、p.24–27 官方 Solo Challenge 設置／流程／領袖變體／25 位領袖單人效果。 |
| S2 | **No Loading Games — What's New in the 2nd Edition Gwent Rulebook** | https://www.noloadinggames.com/blogs/news/whats-new-2nd-edition-gwent-rulebook | 官方改版勘誤說明 | 確認第二版相較第一版之規則修訂重點（含 Solo 調整、Advanced Mode 正式納入與澄清）。 |
| S3 | **No Loading Games — Queries on Gwent Duel Modes and Booster Pack Update** | https://www.noloadinggames.com/blogs/news/queries-on-gwent-duel-modes-and-booster-pack-update | 官方對決模式說明 | 確認標準對決（Standard）與進階對決（Advanced）之定位差異，明確區隔「玩法模式」與「擴充卡池」。 |
| S4 | **No Loading Games — Queries on Gwent Solo Mode Set Up and Gameplay** | https://www.noloadinggames.com/blogs/news/queries-on-gwent-solo-mode-set-up-and-gameplay | 官方 Solo Q&A（2025/04 舊文） | 輔助核對 Solo 運作邏輯；若與第二版說明書（S1）有出入，**一律以第二版說明書為準**（見下方差異裁定 #2）。 |

---

## 二、逐項規則核對與頁碼對應表

| 規則項目 | 採用來源與頁碼 | 實作位置 |
|---|---|---|
| 實體盒裝總張數（85 尼弗迦德 / 85 北方 / 89 怪物 / 86 松鼠黨 / 91 史凱利傑 = 436 張）與備用牌組分離 | S1 p.4, p.8 | `data/gwent-data.js`, `CARD_AUDIT.md` |
| 英雄牌免疫天氣、號角、士氣、誘餌、灼燒與領袖能力 | S1 p.7, p.17 | `js/engine.js` (`getCardStrengthBreakdown`, `getRevivableUnits`, `findGlobalScorchCandidates`, `findRowScorchCandidates`) |
| 布蘭王（King Bran）惡劣天氣減半取整方式 | S1 p.7（卡面）, p.27（Solo） | `js/engine.js` (`Math.max(1, Math.floor(str / 2))`) |
| 第 1 局平手後第 2 局先手方判定 | S1 p.13 | `js/engine.js` (`resolveRoundEnd`, `startNextRound`) |
| 戰力計分管線順序（背叛者間諜 ×2 → 天氣 → 緊密連結 ×N → 士氣 +1 → 指揮號角 ×2） | S1 p.14–15 | `js/engine.js` (`getCardStrengthBreakdown`) |
| 史凱利傑第 3 局復活 2 張隨機非英雄單位並觸發效果 | S1 p.16 | `js/engine.js` (`startNextRound`), `js/solo-engine.js` (`startNextSoloRound`) |
| 集結／領袖檢索牌庫後重洗牌庫 | S1 p.17, p.26–27 | `js/engine.js`, `js/solo-engine.js` |
| 進階對決模式構築限制（1 領袖、≥22 單位含英雄、特殊＋天氣 ≤5、間諜 ≤2、醫護 ≤2、總基礎戰力 ≤130、排除生成卡） | S1 p.19, S3 | `data/gwent-data.js` (`validateDeck`, `ADVANCED_PREMADE_DECKS`), `js/deck-workshop.js` |
| Solo 開局（不同陣營、完整陣營牌庫預設＋標準組牌變體、玩家排除惡劣天氣保留晴空、對手 5 張覆蓋領袖牌堆） | S1 p.24 | `js/solo-engine.js` (`createSoloMatch`, `buildFullFactionSoloDeck`) |
| Solo 對手翻牌、連續天氣續翻、玩家 Pass 後對手最終回合與連鎖、牌庫耗盡 | S1 p.24–25 | `js/solo-engine.js` (`executeOpponentSoloTurn`, `resolveOpponentSoloCard`) |
| Solo 專用能力（號角最大收益＋近→遠→攻平手序、灼燒僅玩家側、集結只拉首張＋洗牌、間諜翻 2、敏捷自動重排、醫護最大收益、誘餌覆蓋藏牌局末翻開） | S1 p.25 | `js/solo-engine.js` |
| Solo 陣營規則（松鼠黨玩家第 1 局與勝局先攻、北方對手勝局下局首回合翻 2 張） | S1 p.26 | `js/solo-engine.js` (`finishSoloMulligan`, `finalizeSoloRoundSettlement`, `executeOpponentSoloTurn`) |
| Solo 官方領袖變體（僅於局末玩家領先時翻開，完整實作 25 位領袖單人效果） | S1 p.25–27 | `js/solo-engine.js` (`resolveSoloRoundEnd`, `resolveSoloLeaderEffect`) |

---

## 三、舊版程式／部落格／第二版說明書之差異裁定紀錄

### 差異 #1：布蘭王（King Bran）惡劣天氣減半取整方式
- **舊版程式（v3.0.2）**：使用 `Math.ceil(str / 2)`（向上取整，例如 5 → 3、7 → 4）。
- **官方第二版來源**：
  - S1 p.7 卡面原文：*"Friendly Units only lose half their Strength in bad weather conditions. (Rounded down)"*
  - S1 p.27 Solo 原文：*"Skellige Units only lose half their Strength from weather card effects (rounded down)."*
- **採用裁定**：改採 `Math.max(1, Math.floor(str / 2))`（5 → 2、7 → 3、3 → 1、6 → 3、1 → 1、0 → 0）。
- **採用理由**：第二版說明書 p.7 與 p.27 均明確記載 `rounded down`，且與《巫師 3》原版規則一致（奇數戰力減半向下取整；戰力 ≥ 1 之單位受天氣不會低於 1）。

### 差異 #2：艾瑞汀「死亡使者」與「世界毀滅者」在 Solo 模式的互換
- **舊文章（S4，2025/04 部落格）**：記載 `Destroyer of Worlds` 為抽牌庫頂打出、`Bringer of Death` 為從墓地選出最強卡打出。
- **官方第二版說明書（S1 p.26）**：明確互換為：
  - **`Eredin: Bringer of Death`（382）**：從怪物牌庫頂抽 1 張牌並立即打出。
  - **`Eredin: Destroyer of Worlds`（381）**：檢索怪物墓地找出能給予對手最大優勢的非英雄卡並立即打出且觸發效果。
- **採用裁定**：嚴格採用 **第二版說明書 p.26**。
- **採用理由**：依專案規則「舊文章、卡面與第二版說明書有差異時，依第二版及官方勘誤核對」。

### 差異 #3：第 1 局平手後的第 2 局先手方
- **舊版程式（v3.0.2）**：平手一律取 `state.lastPassedSide` 作為下一局先手。
- **官方第二版說明書（S1 p.13）**：*"If the first round ends in a draw, the player who started the first round restarts the new round."*
- **採用裁定**：第 1 局平手時，第 2 局由原第 1 局先手方（`state.firstStarter`）重新先攻。

### 差異 #4：迪門家族海盜（Clan Dimun Pirate, #524）進場全域灼燒
- **舊版程式（v3.0.2）**：先將海盜放入遠程列再執行全域灼燒，導致場上無 > 6 戰力單位時海盜誤燒自己。
- **採用裁定**：傳入 `{ excludeUid: card.uid }` 排除海盜自身；Solo 模式下依 S1 p.25 僅灼燒玩家側（`onlySide: "player"`）。

### 差異 #5：史凱利傑第 3 局復活醫護連鎖（Birna Bran, #509）
- **舊版程式（v3.0.2）**：`deployUnitToBoard` 在 `_autoResolveMedic: true` 分支誤寫死 `state.players.ai.grave` 與 `"ai"`，導致玩家第 3 局復活碧兒娜時誤拉 AI 墓地到 AI 場上；且復活迴圈未重算墓地池。
- **採用裁定**：修正為使用 `actingSide` 並於 2 次復活迴圈中動態重新取得 `getRevivableUnits(state, side)`。

### 差異 #6：艾瑞汀「死亡使者」與恩希爾「無情者」墓地回收範圍
- **核對結果**：依 S1 p.7 英雄免疫規則，兩者均**不可選取英雄牌**，且不可選取備用生成卡（`Bovine Defense Force`）；變身後的狂熊（`Transformed Vildkaarl` / `Transformed Young Vildkaarl`）維持狂熊身分置於墓地，**可被回收／復活**。在對決模式中延續《巫師 3》與既定測試規範，限定選取墓地中的非英雄單位卡（`getRevivableUnits`），排除特殊牌與天氣牌。

### 差異 #7：傑洛特／希里集結蘿蔔（#8, #3 → #214）
- **差異說明**：實體第二版中傑洛特與希里為 15 戰力純英雄牌（無集結），而 v3.0.2 既有資料庫保留《巫師 3》次世代／社群版本之傑洛特／希里集結蘿蔔（#214）聯動。
- **採用裁定**：為維持既有 v2.5.1 / v3.0.0 回歸測試相容性，保留該聯動，並於 `CARD_AUDIT.md` 與本文件透明標記差異。
