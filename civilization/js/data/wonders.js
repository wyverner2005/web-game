// All 36 Official World Wonders (24 Base Game + 12 Terra Incognita verified from Rulebook & Wiki)
// Note: In Terra Incognita mode, Pentagon and Machu Picchu are removed per official setup step 5.

export const WONDER_TYPES = {
  cultural:   { id: 'cultural',   name: '文化奇觀', enName: 'Cultural',   color: '#a855f7', focusType: 'culture',  primaryRes: 'marble',  icon: '🎭' },
  economic:   { id: 'economic',   name: '經濟奇觀', enName: 'Economic',   color: '#eab308', focusType: 'economy',  primaryRes: 'diamond', icon: '💰' },
  scientific: { id: 'scientific', name: '科技奇觀', enName: 'Scientific', color: '#3b82f6', focusType: 'science',  primaryRes: 'mercury', icon: '🔭' },
  military:   { id: 'military',   name: '軍事奇觀', enName: 'Military',   color: '#ef4444', focusType: 'military', primaryRes: 'oil',     icon: '🏰' },
};

export const WONDER_ERAS = {
  ancient:  { id: 'ancient',  name: '遠古時代', enName: 'Ancient',  order: 1 },
  medieval: { id: 'medieval', name: '中世紀',   enName: 'Medieval', order: 2 },
  modern:   { id: 'modern',   name: '現代',     enName: 'Modern',   order: 3 },
};

export const WORLD_WONDERS = [
  // ================= CULTURAL (9) =================
  {
    id: 'stonehenge', name: '巨石陣', enName: 'Stonehenge', type: 'cultural', era: 'ancient', cost: 7,
    resources: ['marble', 'mercury'], set: 'base',
    desc: '當你在丘陵格放置控制標記後，你可在與該格相鄰的其他丘陵格再免費放置控制標記（可連鎖觸發）。',
    effect: { trigger: 'onPlaceControlOnHill', chainHills: true },
  },
  {
    id: 'hanging_gardens', name: '空中花園', enName: 'Hanging Gardens', type: 'cultural', era: 'ancient', cost: 8,
    resources: ['marble', 'diamond'], set: 'base',
    desc: '回合開始時，你可在與己方城市相鄰、地形難度 4 以下的空格免費放置 1 個控制標記。',
    effect: { trigger: 'startOfTurn', freeControlMaxDiff: 4 },
  },
  {
    id: 'colosseum', name: '羅馬競技場', enName: 'Colosseum', type: 'cultural', era: 'ancient', cost: 9,
    resources: ['marble', 'oil'], set: 'terra-incognita',
    desc: '回合開始時，你可免費強化 1 個與己方城市相鄰的控制標記。',
    effect: { trigger: 'startOfTurn', freeReinforceAdjacentCity: 1 },
  },
  {
    id: 'forbidden_city', name: '紫禁城', enName: 'Forbidden City', type: 'cultural', era: 'medieval', cost: 9,
    resources: ['marble', 'oil'], set: 'base',
    desc: '回合開始時，你可摧毀 1 個與己方領土相鄰的敵方控制標記（不可指定含軍隊格）。',
    effect: { trigger: 'startOfTurn', destroyAdjacentRivalToken: 1 },
  },
  {
    id: 'chichen_itza', name: '奇琴伊察', enName: 'Chichen Itza', type: 'cultural', era: 'medieval', cost: 10,
    resources: ['marble', 'mercury'], set: 'base',
    desc: '放置控制標記時，你可將其放置在場上任意空的森林格，不須與己方城市相鄰。',
    effect: { trigger: 'passive', placeControlAnyForest: true },
  },
  {
    id: 'taj_mahal', name: '泰姬瑪哈陵', enName: 'Taj Mahal', type: 'cultural', era: 'medieval', cost: 9,
    resources: ['marble', 'diamond'], set: 'terra-incognita',
    desc: '結算任一焦點卡時，你每控制 1 座與該卡同類型的世界奇觀，該卡便視為向右偏移 1 格結算。',
    effect: { trigger: 'slotModifier', shiftPerMatchingWonder: 1 },
  },
  {
    id: 'sydney_opera_house', name: '雪梨歌劇院', enName: 'Sydney Opera House', type: 'cultural', era: 'modern', cost: 10,
    resources: ['marble', 'diamond'], set: 'base',
    desc: '相鄰的敵方控制標記也計入你城市的成熟條件。',
    effect: { trigger: 'passive', rivalTokensCountForMaturity: true },
  },
  {
    id: 'cristo_redentor', name: '救世基督像', enName: 'Cristo Redentor', type: 'cultural', era: 'modern', cost: 11,
    resources: ['marble', 'mercury'], set: 'terra-incognita',
    desc: '建造或奪取此奇觀時，選擇距此奇觀 3 格內 1 座無軍隊駐守的敵方非首都城市，替換為你的城市。',
    effect: { trigger: 'onBuildOrCapture', convertRivalCityRange: 3 },
  },
  {
    id: 'eiffel_tower', name: '艾菲爾鐵塔', enName: 'Eiffel Tower', type: 'cultural', era: 'modern', cost: 12,
    resources: ['marble', 'oil'], set: 'base',
    desc: '回合開始時，選擇同一名對手的 2 個控制標記，將其中 1 個替換為你的未強化控制標記。',
    effect: { trigger: 'startOfTurn', convertRivalTokenFromPair: true },
  },

  // ================= ECONOMIC (9) =================
  {
    id: 'colossus', name: '羅德島太陽神巨像', enName: 'Colossus', type: 'economic', era: 'ancient', cost: 7,
    resources: ['diamond', 'oil'], set: 'base',
    desc: '結算經濟焦點卡時，你的商隊合計可額外移動 6 格。',
    effect: { trigger: 'passive', extraCaravanMove: 3 },
  },
  {
    id: 'great_lighthouse', name: '亞歷山大燈塔', enName: 'Great Lighthouse', type: 'economic', era: 'ancient', cost: 8,
    resources: ['diamond', 'mercury'], set: 'base',
    desc: '建造城市時，地圖邊緣的所有合法格皆視為在距己方領土 2 格內。',
    effect: { trigger: 'passive', buildCityOnMapEdge: true },
  },
  {
    id: 'apadana', name: '阿帕達納宮', enName: 'Apadana', type: 'economic', era: 'ancient', cost: 8,
    resources: ['diamond', 'marble'], set: 'terra-incognita',
    desc: '建造或奪取此奇觀時，從地圖邊緣免費探索放置 1 塊新板塊，並在新板塊的 1 個空格放置己方控制標記。',
    effect: { trigger: 'onBuildOrCapture', freeExploreAndClaim: true },
  },
  {
    id: 'great_zimbabwe', name: '大辛巴威', enName: 'Great Zimbabwe', type: 'economic', era: 'medieval', cost: 9,
    resources: ['diamond', 'oil'], set: 'base',
    desc: '貿易標記可額外儲存在此奇觀上（上限 4 個），並於回合開始時自由分配至焦點列各卡。',
    effect: { trigger: 'passive', tradeVaultCap: 4 },
  },
  {
    id: 'kilwa_kisiwani', name: '基爾瓦基西瓦尼', enName: 'Kilwa Kisiwani', type: 'economic', era: 'medieval', cost: 9,
    resources: ['diamond', 'marble'], set: 'terra-incognita',
    desc: '每當你將商隊移動至城邦時，在焦點列任一張卡額外放置 1 個貿易標記。',
    effect: { trigger: 'onTradeCityState', extraTradeToken: 1 },
  },
  {
    id: 'machu_picchu', name: '馬丘比丘', enName: 'Machu Picchu', type: 'economic', era: 'medieval', cost: 10,
    resources: ['diamond', 'mercury'], set: 'base', removedInTI: true,
    desc: '【僅本體】結算第 1 或第 2 槽位的焦點卡時，視為向右偏移 2 格結算。',
    effect: { trigger: 'slotModifier', boostLowSlotsBy: 2 },
  },
  {
    id: 'big_ben', name: '大笨鐘', enName: 'Big Ben', type: 'economic', era: 'modern', cost: 10,
    resources: ['diamond', 'mercury'], set: 'base',
    desc: '攻擊或防守時，防守格每相鄰 1 支你的商隊，你的戰鬥力 +2。',
    effect: { trigger: 'combat', bonusPerAdjacentCaravan: 2 },
  },
  {
    id: 'estadio_do_maracana', name: '馬拉卡納體育場', enName: 'Estádio do Maracanã', type: 'economic', era: 'modern', cost: 10,
    resources: ['diamond', 'marble'], set: 'base',
    desc: '結算非經濟焦點卡後，你可免費立即以當前槽位結算一次經濟焦點卡（不重置）。',
    effect: { trigger: 'afterNonEconomy', freeEconomyAction: true },
  },
  {
    id: 'orszaghaz', name: '匈牙利國會大廈', enName: 'Országház', type: 'economic', era: 'modern', cost: 11,
    resources: ['diamond', 'oil'], set: 'terra-incognita',
    desc: '將商隊移動至未征服城邦後，你可選擇不經戰鬥直接征服該城邦。',
    effect: { trigger: 'onTradeCityState', peacefulConquerCityState: true },
  },

  // ================= SCIENTIFIC (9) =================
  {
    id: 'oracle', name: '神諭所', enName: 'Oracle', type: 'scientific', era: 'ancient', cost: 8,
    resources: ['mercury', 'marble'], set: 'base',
    desc: '回合開始時，你可交換焦點列中相鄰的 2 張焦點卡。',
    effect: { trigger: 'startOfTurn', swapAdjacentFocus: true },
  },
  {
    id: 'great_library', name: '大圖書館', enName: 'Great Library', type: 'scientific', era: 'ancient', cost: 8,
    resources: ['mercury', 'diamond'], set: 'terra-incognita',
    desc: '商隊抵達其他玩家城市時，你可選擇複製該玩家一張較高等級的同類型焦點卡來升級自己的卡片。',
    effect: { trigger: 'onTradeRival', copyHigherFocusCard: true },
  },
  {
    id: 'pyramids', name: '大金字塔', enName: 'Pyramids', type: 'scientific', era: 'ancient', cost: 9,
    resources: ['mercury', 'oil'], set: 'base',
    desc: '建造此奇觀時，將焦點列中最多 3 張等級 I 焦點卡升級為同類型的等級 II 焦點卡。',
    effect: { trigger: 'onBuild', upgradeLv1ToLv2: 3 },
  },
  {
    id: 'porcelain_tower', name: '大報恩寺琉璃塔', enName: 'Porcelain Tower', type: 'scientific', era: 'medieval', cost: 9,
    resources: ['mercury', 'diamond'], set: 'base',
    desc: '建造此奇觀時，將焦點列中最多 2 張焦點卡升級為同類型高 1 級的焦點卡。',
    effect: { trigger: 'onBuild', upgradeAnyByOne: 2 },
  },
  {
    id: 'university_of_sankore', name: '桑科雷大學', enName: 'University of Sankore', type: 'scientific', era: 'medieval', cost: 9,
    resources: ['mercury', 'oil'], set: 'terra-incognita',
    desc: '回合結束時，若本回合你升級了至少 1 張焦點卡，你可交換焦點列中任意 2 張非科技焦點卡。',
    effect: { trigger: 'endOfTurn', swapNonScienceAfterUpgrade: true },
  },
  {
    id: 'potala_palace', name: '布達拉宮', enName: 'Potala Palace', type: 'scientific', era: 'medieval', cost: 10,
    resources: ['mercury', 'marble'], set: 'base',
    desc: '你可同時持有每位對手最多 4 張外交卡；建造此奇觀時立即從對手處拿取最多 3 張外交卡。',
    effect: { trigger: 'onBuild', allowMultiDiplomacy: 4, stealDiplomacyOnBuild: 3 },
  },
  {
    id: 'oxford_university', name: '牛津大學', enName: 'Oxford University', type: 'scientific', era: 'modern', cost: 10,
    resources: ['mercury', 'marble'], set: 'base',
    desc: '升級焦點卡時，你可額外獲得 1 點科技轉盤推進，且可跨類別靈活升級。',
    effect: { trigger: 'passive', oxfordBonus: true },
  },
  {
    id: 'amundsen_scott', name: '阿蒙森-史考特科考站', enName: 'Amundsen-Scott Research Station', type: 'scientific', era: 'modern', cost: 10,
    resources: ['mercury', 'diamond'], set: 'terra-incognita',
    desc: '建造此奇觀時，在地圖邊緣任一合法格免費建造 1 座城市並將此奇觀置於其中，隨後在相鄰格放置最多 2 個控制標記。',
    effect: { trigger: 'onBuild', buildEdgeCityWithTokens: 2 },
  },
  {
    id: 'kremlin', name: '克里姆林宮', enName: 'Kremlin', type: 'scientific', era: 'modern', cost: 11,
    resources: ['mercury', 'oil'], set: 'base',
    desc: '攻擊敵方格時，若你場上的強化控制標記數量多於防守方，你的戰鬥力 +4。',
    effect: { trigger: 'combat', attackBonusIfMoreReinforced: 4 },
  },

  // ================= MILITARY (9) =================
  {
    id: 'petra', name: '佩特拉古城', enName: 'Petra', type: 'military', era: 'ancient', cost: 7,
    resources: ['oil', 'diamond'], set: 'base',
    desc: '防守時戰鬥力 +2；蠻族無法進入包含你城市或強化控制標記的格子。',
    effect: { trigger: 'combat', defenseBonus: 2, barbBlockCitiesAndReinforced: true },
  },
  {
    id: 'jebel_barkal', name: '博爾戈爾山', enName: 'Jebel Barkal', type: 'military', era: 'ancient', cost: 7,
    resources: ['oil', 'mercury'], set: 'terra-incognita',
    desc: '攻擊或防守時，你可花費資源標記（不含自然奇觀），每花費 1 個使戰鬥力 +2。',
    effect: { trigger: 'combat', spendResourceForCombat: 2 },
  },
  {
    id: 'terracotta_army', name: '兵馬俑', enName: 'Terracotta Army', type: 'military', era: 'ancient', cost: 8,
    resources: ['oil', 'marble'], set: 'base',
    desc: '攻擊時你的戰鬥力 +2。',
    effect: { trigger: 'combat', attackBonus: 2 },
  },
  {
    id: 'huey_teocalli', name: '休伊神廟', enName: 'Huey Teocalli', type: 'military', era: 'medieval', cost: 9,
    resources: ['oil', 'mercury'], set: 'terra-incognita',
    desc: '防守時，防守格每相鄰 1 個水域格，你的戰鬥力 +1。',
    effect: { trigger: 'combat', defensePerAdjacentWater: 1 },
  },
  {
    id: 'alhambra', name: '阿爾罕布拉宮', enName: 'Alhambra', type: 'military', era: 'medieval', cost: 10,
    resources: ['oil', 'marble'], set: 'base',
    desc: '攻擊或防守時你的戰鬥力 +2。',
    effect: { trigger: 'combat', attackBonus: 2, defenseBonus: 2 },
  },
  {
    id: 'venetian_arsenal', name: '威尼斯軍械庫', enName: 'Venetian Arsenal', type: 'military', era: 'medieval', cost: 10,
    resources: ['oil', 'diamond'], set: 'base',
    desc: '當你在第 5 槽位結算一張焦點卡時，可將該卡再視為第 1 槽位結算一次。',
    effect: { trigger: 'afterSlot5', replayAtSlot1: true },
  },
  {
    id: 'ruhr_valley', name: '魯爾山谷', enName: 'Ruhr Valley', type: 'military', era: 'modern', cost: 11,
    resources: ['oil', 'mercury'], set: 'base',
    desc: '防守時你的戰鬥力 +5。',
    effect: { trigger: 'combat', defenseBonus: 5 },
  },
  {
    id: 'pentagon', name: '五角大廈', enName: 'Pentagon', type: 'military', era: 'modern', cost: 12,
    resources: ['oil', 'diamond'], set: 'base', removedInTI: true,
    desc: '【僅本體】攻擊時戰鬥力 +2，攻擊射程大幅延伸。',
    effect: { trigger: 'combat', attackBonus: 2, unlimitedRange: true },
  },
  {
    id: 'statue_of_liberty', name: '自由女神像', enName: 'Statue of Liberty', type: 'military', era: 'modern', cost: 12,
    resources: ['oil', 'marble'], set: 'terra-incognita',
    desc: '當你以己方城市替換敵方城市時，同時將該城相鄰的敵方控制標記全部替換為己方未強化控制標記。',
    effect: { trigger: 'onCaptureCity', convertAdjacentTokens: true },
  },
];

export const WONDER_MAP = Object.fromEntries(WORLD_WONDERS.map(w => [w.id, w]));
