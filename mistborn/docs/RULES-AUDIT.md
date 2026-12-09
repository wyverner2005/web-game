# RULES-AUDIT — Mistborn: The Deckbuilding Game V2 官方規則核對紀錄

本文件依據 Brotherwise Games 官方規則書（`MistbornRulebook_V1.pdf`）、官方 PnP 統御軌道（`Dominance-Track-Print-and-Play.pdf`）與官方 FAQ 逐項核對 V1 單人模式與 V2 競爭模式引擎實作。

## 一、競爭模式（2～4 人）核心規則核對

| 規則項目 | 官方規則依據 | V2 實作位置與狀態 | 核對結果 |
|---|---|---|---|
| 起始順位平衡補償 | Rulebook p.6：1～4 號位起始生命 36 / 38 / 40 / 40，4 號位額外獲得 1 枚拳幣 | `js/state.js` `createInitialCompetitiveState()` | ✅ 完全符合 |
| 順時針回合順序與淘汰跳過 | Rulebook p.16：淘汰玩家不再輪到回合，直接跳過 | `js/rules.js` `advanceToNextLivingPlayer()` | ✅ 完全符合 |
| 勝利路線 1：三任務全破 | Rulebook p.17：率先於全部 3 條任務軌道登頂（12/12）立即獲勝 | `js/rules.js` `checkVictoryOrDefeat()` | ✅ 完全符合 |
| 勝利路線 2：最後存活者 | Rulebook p.17：擊敗所有其他玩家成為唯一存活者立即獲勝 | `js/rules.js` `checkVictoryOrDefeat()` | ✅ 完全符合 |
| 勝利路線 3：最終對決 4 鉵金 | Rulebook p.17 & 卡面：於《最終對決》投入 4 枚鉵金立即獲勝 | `js/rules.js` `paySecondaryMetalOnCard()` | ✅ 完全符合 |
| 3～4 人目標指示物起始分配 | Rulebook p.6, p.15：開局置於最後順位玩家（3P→座 2，4P→座 3）；2P 不使用 | `js/state.js` `targetHolderIndex` | ✅ 完全符合 |
| 目標攻擊限制（非持有者） | Rulebook p.15：非持有者對對手造成玩家傷害時，僅可攻擊目標持有者 | `js/rules.js` `getCompetitiveAttackTargets()` | ✅ 完全符合 |
| 目標全體攻擊（持有者） | Rulebook p.15：目標持有者發動攻擊時，對所有其他存活對手各造成全額傷害 | `js/rules.js` `attackCompetitivePlayers()` | ✅ 完全符合 |
| 目標移交條件 | Rulebook p.15：目標持有者生命值因對手攻擊實際減少 ≥1 時，回合結束可選擇移交目標 | `js/rules.js` `endPlayerTurn()` + `pass_target` | ✅ 完全符合 |
| 2 人殘局移除目標 | Rulebook p.16：當存活人數降至 2 人時，立即移除目標指示物 | `js/rules.js` `applyIncomingDamageToPlayer()` | ✅ 完全符合 |
| 盟友攻防與守護者優先 | Rulebook p.15 & FAQ：擊敗非守護者盟友前須先擊敗對手的守護者（DEFENDER）盟友 | `js/rules.js` `canAttackOpponentAlly()` | ✅ 完全符合 |
| 任務軌 Highest / Lowest | Rulebook p.14：位於 0 格不算在軌道上；僅 1 人在軌道上時視為 Highest 而非 Lowest；首位登頂者永久為 Highest | `js/rules.js` `isHighestOnMission()` / `isLowestOnMission()` | ✅ 完全符合 |
| 任務首位檢查點獎勵 | Rulebook p.14：首位抵達檢查點或登頂者同時獲得基礎與首位獎勵，後續玩家僅得基礎獎勵 | `js/rules.js` `spendMissionPoints()` (`firstClaimedBy`) | ✅ 完全符合 |
| 回合外反應：銅雲 CLOUD | Rulebook p.9, p.15：承受傷害時可自手牌棄置減傷（人類彈窗選擇，AI 自動評估） | `js/rules.js` `applyIncomingDamageToPlayer()` | ✅ 完全符合 |
| 回合外反應：感官壓制 SENSE | Rulebook p.9, p.15：競爭模式棄置阻擋對手任務推進；單人模式對統御主無效 | `js/rules.js` `playOffTurnSense()` | ✅ 完全符合 |
| AI 隱藏資訊隔離 | 專案規則要求：AI 不得讀取玩家或他家隱藏手牌與牌庫順序 | `js/ai.js` `buildAiPublicView()` | ✅ 已通過自動化測試驗證 |

## 二、官方單人模式（V1 完整保留核對）

| 規則項目 | 官方規則依據 | V2 狀態 |
|---|---|---|
| 單人勝利條件（不可靠三任務自動勝） | Rulebook p.20：僅擊倒統御主 48 HP 或最終對決 4 鉵金勝出；三任務用於阻止敕令 +10 HP 回血 | ✅ 完整保留驗證 |
| 單人敗北條件 | Rulebook p.20：玩家生命歸零，或 36 張統御主挑戰牌庫抽盡時須抽牌 | ✅ 完整保留驗證 |
| 敕令結算順序 A→B→C→D | Rulebook p.19：統御上升 → 額外效果 → 依未完成任務回血 → 額外結算 | ✅ 完整保留驗證 |
| 6 條官方統御軌道 | PnP Official PDF：Intro / Standard A / B / C / Challenging / Impossible | ✅ 完整保留驗證 |
| 鎔金術狀態機與 FAQ 勘誤 | Burn / Flare / Refresh / 橫置作金屬計入上限 / 訓練軌第 12 格持續鉵金 / 撫慰非強制 / 轉化類能力即時快照 | ✅ 完整保留驗證 |

## 三、待官方補完標記與誠實聲明

1. **卡牌資料庫核對狀態（`docs/card-verification.json`）**：
   - 凡經官方規則書圖示與 FAQ 直接確認之卡牌均標註 `verified_rulebook` / `verified_faq`；部分未收錄於公開規則書截圖中之市場卡／任務卡則誠實標註 `community_reconstructed` 並於圖鑑與檢視面板顯示 `⚠ 社群重建` 標記，未任意編造虛假官方驗證狀態。
2. **合作挑戰模式（迷霧起義 Co-op）**：
   - 依開發規劃列為 V3 範圍，首頁已保留明確入口並誠實標註 `開發中 V3`，按鈕停用不提供假功能。
3. **本機／線上多人**：
   - V2 專注於官方單人＋競爭型 AI 對決（1v1 / 1v2 / 1v3）；本機多人與線上同步留待後續 V3 版本。
