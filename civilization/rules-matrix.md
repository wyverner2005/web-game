# Rules Implementation Matrix — Civilization: A New Dawn — Terra Incognita

本矩陣逐項對應官方規則來源、程式實作函式與自動化測試案例。依專案規範，擴充規則覆蓋本體規則時一律以 Terra Incognita 官方規則書與勘誤為優先。

| 規則分類 | 規則項目 | 官方來源 | 實作模組／函式 | 測試案例 | 狀態 |
| --- | --- | --- | --- | --- | --- |
| **核心焦點列** | TI 延伸焦點列 `1・1・2・3・4・5` 與重置順移 | TI Rulebook p. 8, Unified Rules p. 10 | [`getSlotStrengths`](js/engine/rules.js), [`resetFocusCard`](js/engine/rules.js) | `T02`, `T03` | ✅ 完成 |
| **核心焦點列** | 焦點卡向右偏移結算（政體、喬治亞、泰姬瑪哈陵、馬丘比丘） | TI Rulebook p. 13 | [`getEffectiveSlot`](js/engine/rules.js) | `T03` | ✅ 完成 |
| **核心焦點列** | 貿易標記上限 3 個（城邦標記不佔上限、每回合可重複用 1 次） | Unified Rules p. 25, 30 | [`addTradeToken`](js/engine/rules.js), [`consumeFocusTokens`](js/engine/rules.js) | `T04` | ✅ 完成 |
| **文化行動** | 放置控制標記、地形難度檢核、資源與自然奇觀採集 | Unified Rules p. 14 | [`isLegalControlTokenSpace`](js/engine/rules.js), [`resolveCultureAction`](js/engine/rules.js) | `T05` | ✅ 完成 |
| **文化行動** | 城市成熟判定（含雪梨歌劇院敵方標記計入） | Unified Rules p. 9 | [`isCityMature`](js/engine/rules.js) | `T05` | ✅ 完成 |
| **科技行動** | 科技轉盤 `0→24` 里程碑（`3, 6` Lv II、`10, 14` Lv III、`19, 24` Lv IV）與超過 24 循環至 15 | TI Rulebook p. 3 圖示、Unified Rules p. 24 | [`advanceTechDial`](js/engine/rules.js), [`resolveScienceAction`](js/engine/rules.js), [`applyTechUpgradeChoice`](js/engine/rules.js) | `T04` | ✅ 完成 |
| **工業行動** | 建城規則（禁相鄰城／城邦／堡壘、地形與路徑檢核、取代己方控制標記） | Unified Rules p. 12 | [`isLegalCitySpace`](js/engine/rules.js), [`resolveIndustryCityAction`](js/engine/rules.js) | `T09` | ✅ 完成 |
| **工業行動** | 建造世界奇觀（產能計算、資源 +2、折扣標記 -1、即時建成效果） | TI Rulebook p. 6–7, 14 | [`getLegalWonderOptions`](js/engine/rules.js), [`resolveIndustryWonderAction`](js/engine/rules.js) | `T09`, `T10` | ✅ 完成 |
| **成長行動 (TI)** | 建造 5 大行政區（可取代己方控制標記且為未強化）＋強化控制標記 | TI Rulebook p. 8–9 | [`getLegalDistrictTargets`](js/engine/rules.js), [`resolveGrowthDistrictAction`](js/engine/rules.js), [`resolveGrowthReinforceAction`](js/engine/rules.js) | `T05` | ✅ 完成 |
| **行政區結算 (TI)** | 學院、商業中心、軍營、工業區、劇院廣場（含荷蘭圍海造田） | TI Rulebook p. 9 | [`resolveDistrictEffect`](js/engine/rules.js) | `T05` | ✅ 完成 |
| **經濟與貿易** | 商隊移動、城邦貿易與外交卡、敵城貿易與玩家外交卡 | Unified Rules p. 18–19, 30–31 | [`getLegalCaravanMoves`](js/engine/rules.js), [`resolveCaravanMove`](js/engine/rules.js) | `T09` | ✅ 完成 |
| **未知領域探索 (TI)** | 首都板塊邊緣消耗 1 步探索、接觸 ≥4 格放置、生成圖示與封閉空洞補水域 | TI Rulebook p. 12 | [`canExploreFromHex`](js/engine/rules.js), [`resolveExploreFromHex`](js/engine/rules.js), [`findEnclosedHoles`](js/engine/hex.js) | `T06` | ✅ 完成 |
| **軍隊與戰鬥 (TI)** | 軍隊移動、進入敵格停止交戰、1d6 戰鬥值、平手守方勝、貿易標記 +1 或重擲 | TI Rulebook p. 10–11, 16 | [`getLegalArmyMoves`](js/engine/rules.js), [`computeCombatPreview`](js/engine/rules.js), [`resolveArmyMoveAndCombat`](js/engine/rules.js) | `T07` | ✅ 完成 |
| **堡壘系統 (TI)** | 視同森林（難度 3）、未佔堡壘防禦 +6、佔領建城、堡壘持續性勝利卡 | TI Rulebook p. 8, 11 | [`resolveArmyMoveAndCombat`](js/engine/rules.js), [`updateVictoryTokens`](js/engine/rules.js) | `T07` | ✅ 完成 |
| **政體系統 (TI)** | 6 大政體標記、僅可置於左側兩個「1」槽位焦點卡、結算 +2 槽位 | TI Rulebook p. 13 | [`resolveGovernmentChoice`](js/engine/rules.js) | `T03` | ✅ 完成 |
| **事件轉盤** | TI 6 格事件轉盤（蠻族重生／移動、行政區、政體、奇觀流轉）與本體 8 格轉盤 | TI Rulebook p. 3, 14 | [`endPlayerTurn`](js/engine/rules.js), [`resolveBarbarianMovement`](js/engine/rules.js), [`resolveBarbarianSpawn`](js/engine/rules.js), [`resolveWonderCycle`](js/engine/rules.js) | `T10` | ✅ 完成 |
| **18 大文明與專屬卡** | 本體 8 文明＋TI 10 文明領袖能力與專屬焦點卡（含鄂圖曼易卜拉欣） | Civ Wiki + TI Rulebook | [`js/data/civilizations.js`](js/data/civilizations.js), [`js/data/focus-cards.js`](js/data/focus-cards.js), [`js/engine/rules.js`](js/engine/rules.js) | `T01`, `T03`–`T07` | ✅ 完成 |
| **世界奇觀** | 36 座世界奇觀（TI 移除五角大廈與馬丘比丘）之結構化效果 | Civ Wiki + TI Rulebook p. 2, 7 | [`js/data/wonders.js`](js/data/wonders.js), [`js/engine/rules.js`](js/engine/rules.js) | `T01`, `T02` | ✅ 完成 |
| **勝利與平手判定** | 全部 24 項官方議程、TI 4/5 勝利、本體 3/3 勝利、平手比勝利卡→奇觀→領土 | TI Rulebook p. 8, 16; Base Rulebook | [`evaluateAgendaProgress`](js/engine/rules.js), [`checkEndOfRoundVictory`](js/engine/rules.js) | `T07`, `T09` | ✅ 完成 |
| **AI 與資訊隔離** | 簡單／一般／困難＋自動玩家（AP），嚴格隔離未翻開板塊堆與奇觀牌堆 | Official AP Summary + 專案規範 | [`getVisibleStateForPlayer`](js/engine/rules.js), [`planAITurn`](js/engine/ai.js), [`executeAITurn`](js/engine/ai.js) | `T08`, `T09` | ✅ 完成 |
| **雲端與本機存檔** | 版本化存檔、`@game` 統一 Firebase 同步（revision 交易防覆蓋）、Firestore 安全規則 | `@game` `shared/cloud-core.mjs` | [`js/services/storage.js`](js/services/storage.js), [`js/services/cloud.js`](js/services/cloud.js), [`firestore.rules`](firestore.rules) | `T09` | ✅ 完成 |
