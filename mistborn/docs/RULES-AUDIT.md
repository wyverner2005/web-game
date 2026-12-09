# Mistborn: The Deckbuilding Game — 規則完整性稽核報告 (RULES-AUDIT)

本文件依據 **Brotherwise Games 官方規則書 V1（MistbornRulebook_V1.pdf）**、**官方 FAQ / Errata（2025 年 1 月更新）** 與 **官方 Dominance Track Print-and-Play Pack（2025）** 逐項核對系統實作。

## 一、官方核心規則與 FAQ 裁定核對表

| 規則項目 | 官方依據 | 本作實作狀態 |
| :--- | :--- | :--- |
| 第 1 回合推進訓練軌（由 0 → 1 獲得第 1 次燃燒上限） | Rulebook p.12, FAQ | ✅ 已嚴格實作於 `startPlayerTurn` 與 `allomancy.js` |
| 21 格訓練軌里程碑（燃燒 1→4、解鎖 I/II/III 階、鉵金、持續鉵金） | Rulebook p.12, PnP PDF | ✅ 完整實作；第 20 格解鎖持續鉵金，之後每次訓練（含回合開始）＋1 鉵金（FAQ Errata） |
| 強燃（Flare）可於尚有燃燒次數時隨時使用，次數不限 | Official FAQ | ✅ `canFlareToken` 允許隨時強燃未用且未強燃金屬 |
| 已燃燒金屬當回合不可強燃；強燃後即使同回合刷新亦不可再用 | Official FAQ | ✅ 以 `usedThisTurn` 與 `flared` 雙旗標嚴格隔離 |
| 鉵金（Atium）不可強燃，須消耗一般燃燒次數；替代其他金屬時同時計為鉵金＋該金屬 | Rulebook p.8, FAQ | ✅ `burnAtiumToken` 雙重計入 `burnedMetalCounts` |
| 盟友卡與資金卡不可作為金屬使用、亦不可棄置刷新強燃金屬 | Official FAQ | ✅ `getCardMetalPairing` 回傳空陣列並回報具體原因 |
| 行動牌須先啟動上方主能力，方可投入額外金屬啟動次級 `+金屬` 連鎖 | Rulebook p.10 | ✅ `paySecondaryMetalOnCard` 強制驗證 `primaryActivated` |
| 撫慰（SOOTHE）永非強制，且可從手牌／場上／棄牌堆移除 | Official FAQ | ✅ 選擇視窗一律提供「略過」選項且涵蓋三區 |
| 煽動（RIOT）可免燃燒啟動盟友（含鉵金盟友 Kandra / Inquisitor），每位盟友每回合限煽動 1 次 | Official FAQ | ✅ `activateAlly(..., { isRiot: true })` 完整實作 |
| 守護者（DEFENDER）僅吸收等於其防禦值之傷害，不足擊殺則完全擋下不傷玩家 | Rulebook p.15, FAQ | ✅ `applyIncomingDamageToPlayer` 完整實作 |
| 煙霧人（Smoker）僅減少玩家本體傷害，不減少盟友傷害 | Official FAQ | ✅ 減傷判定排於 Defender 結算之後 |
| 鋼鐵風暴（Maelstrom）次級能力於單人模式擊破場上所有爪牙的全部護盾 | Official FAQ | ✅ `breakAllShields` 完整實作 |
| 市場牌庫耗盡時，將共用移除堆洗牌重組為新市場牌庫 | Official FAQ | ✅ `refillMarketSlot` 完整實作 |
| 單人模式勝負條件：統御主 0 HP 或【最終對決】投入 4 鉵金勝利；玩家 0 HP 或統御主 36 牌庫耗盡失敗 | Rulebook p.20 | ✅ 完成 3 條任務**不直接勝利**，而是徹底阻止敕令回血 |
| 單人任務軌「最高／最低」判定與「首位獎勵」 | Rulebook p.20 | ✅ 單人永享首位獎勵；`isLowestOnMission` / `isHighestOnMission` 嚴格依規則實作 |
| 6 條官方統御軌道（Intro / Standard A / Standard B / Hard A / Hard B / Extreme） | Dominance Track PnP PDF | ✅ 100% 逐列完整實作（含翻面與溢位傷害） |

## 二、卡牌資料核對狀態摘要

完整逐張資料見 [card-verification.json](card-verification.json)：

- **總登錄獨立條目**：114 筆（4 角色＋資金牌＋65 種市場牌［82 張］＋8 任務＋36 統御主挑戰牌）
- **官方規則書 / FAQ / PnP 逐字核對完成**：31 筆（含全部 4 名角色卡、全套起始牌、規則書圖示全揭露之市場牌與任務牌、以及全部 6 條官方統御軌道）
- **社群資料重建（待實體卡面最終校對）**：83 筆（名稱、金屬分類與多數費用已核對 TierMaker 與 Zen Co-op 攻略，部分次級效果與剩餘統御主敕令／爪牙細項列入 `card-verification.json` 之 `pendingPhysicalCardAudit` 清單，並於遊戲內卡牌圖鑑以「社群重建」標籤明確標示，絕不偽裝為官方原文）。
