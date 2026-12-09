// Focus Cards Data — All 6 Types x Levels I-IV + 18 Unique Leader Focus Cards
// Structured mechanical properties drive the rules engine directly (never text-only!)

export const FOCUS_TYPES = {
  growth:   { id: 'growth',   name: '成長', enName: 'Growth',   color: '#2fa85f', bg: '#133122', icon: '🌱', tradeEffect: '強化 1 個控制標記', tiOnly: true },
  culture:  { id: 'culture',  name: '文化', enName: 'Culture',  color: '#a855f7', bg: '#28153d', icon: '🎭', tradeEffect: '額外放置 1 個控制標記' },
  science:  { id: 'science',  name: '科技', enName: 'Science',  color: '#3b82f6', bg: '#132645', icon: '⚗️', tradeEffect: '科技轉盤額外前進 1 格' },
  economy:  { id: 'economy',  name: '經濟', enName: 'Economy',  color: '#eab308', bg: '#382a0e', icon: '⚖️', tradeEffect: '每支商隊移動距離 +1' },
  industry: { id: 'industry', name: '工業', enName: 'Industry', color: '#f97316', bg: '#3a1f10', icon: '⚒️', tradeEffect: '建造奇觀時產能 +1' },
  military: { id: 'military', name: '軍事', enName: 'Military', color: '#ef4444', bg: '#3c1414', icon: '⚔️', tradeEffect: '戰鬥力 +1 或重擲戰鬥骰' },
};

export const FOCUS_TYPE_ORDER_TI = ['growth', 'culture', 'science', 'economy', 'industry', 'military'];
export const FOCUS_TYPE_ORDER_BASE = ['culture', 'science', 'economy', 'industry', 'military'];

export const STANDARD_FOCUS_CARDS = [
  // ================= GROWTH (Terra Incognita) =================
  {
    id: 'growth_1_irrigation', type: 'growth', level: 1, name: '灌溉', enName: 'Irrigation', verified: 'verbatim-ti-rulebook',
    desc: '在與己方城市相鄰、地形難度不超過此槽位的格子上建造 1 座行政區；或者強化最多等同此槽位數字的己方控制標記。',
    effect: { districtRange: 1, districtBonusReinforce: 0, reinforceBonus: 0, triggerDistrictOnBuild: false },
  },
  {
    id: 'growth_2_feudalism', type: 'growth', level: 2, name: '封建制度', enName: 'Feudalism', verified: 'structured-ti-progression',
    desc: '在與己方城市相鄰、符合地形難度的格子上建造 1 座行政區，並免費強化 1 個控制標記；或強化最多（槽位數字 +1）個控制標記。',
    effect: { districtRange: 1, districtBonusReinforce: 1, reinforceBonus: 1, triggerDistrictOnBuild: false },
  },
  {
    id: 'growth_3_sanitation', type: 'growth', level: 3, name: '公共衛生', enName: 'Sanitation', verified: 'structured-ti-progression',
    desc: '在距己方城市 2 格內、符合地形難度的格子上建造 1 座行政區，並免費強化 2 個控制標記；或強化最多（槽位數字 +2）個控制標記。',
    effect: { districtRange: 2, districtBonusReinforce: 2, reinforceBonus: 2, triggerDistrictOnBuild: false },
  },
  {
    id: 'growth_4_conservation', type: 'growth', level: 4, name: '生態保護', enName: 'Conservation', verified: 'structured-ti-progression',
    desc: '在距己方城市 2 格內、符合地形難度的格子上建造 1 座行政區並立刻觸發其效果；或強化最多（槽位數字 +3）個控制標記。',
    effect: { districtRange: 2, districtBonusReinforce: 1, reinforceBonus: 3, triggerDistrictOnBuild: true },
  },

  // ================= CULTURE =================
  {
    id: 'culture_1_early_empire', type: 'culture', level: 1, name: '早期帝國', enName: 'Early Empire', verified: 'verbatim-ti-rulebook',
    desc: '在與己方城市相鄰、地形難度不超過此槽位的格子上放置 2 個控制標記。',
    effect: { tokens: 2, adjacentToAnyFriendly: false, convertRivalToken: 0, bonusAtSlot5: null },
  },
  {
    id: 'culture_2_drama_poetry', type: 'culture', level: 2, name: '戲劇與詩歌', enName: 'Drama and Poetry', verified: 'structured-ti-progression',
    desc: '在與己方城市相鄰、符合地形難度的格子上放置 2 個控制標記；若於第 3 槽位以上結算，可於相鄰己方領土多放 1 個控制標記。',
    effect: { tokens: 2, bonusTokenMinSlot: 3, adjacentToAnyFriendly: false, convertRivalToken: 0 },
  },
  {
    id: 'culture_3_civil_service', type: 'culture', level: 3, name: '行政部門', enName: 'Civil Service', verified: 'structured-ti-progression',
    desc: '在與己方任一領土格相鄰、符合地形難度的格子上放置 3 個控制標記。',
    effect: { tokens: 3, adjacentToAnyFriendly: true, convertRivalToken: 0 },
  },
  {
    id: 'culture_4_mass_media', type: 'culture', level: 4, name: '大眾傳媒', enName: 'Mass Media', verified: 'structured-ti-progression',
    desc: '在與己方任一領土格相鄰、符合地形難度的格子上放置 3 個控制標記；之後可將相鄰己方領土的 1 個敵方控制標記替換為己方未強化標記。',
    effect: { tokens: 3, adjacentToAnyFriendly: true, convertRivalToken: 1 },
  },

  // ================= SCIENCE =================
  {
    id: 'science_1_astrology', type: 'science', level: 1, name: '占星術', enName: 'Astrology', verified: 'verbatim-ti-rulebook',
    desc: '將你的科技轉盤順時針推進等同此槽位數字的格數。',
    effect: { bonusSteps: 0, bonusTradeOnResolve: 0, slot5DestroyRival: false },
  },
  {
    id: 'science_2_mathematics', type: 'science', level: 2, name: '數學', enName: 'Mathematics', verified: 'structured-ti-progression',
    desc: '將你的科技轉盤推進（槽位數字 +1）格。',
    effect: { bonusSteps: 1, bonusTradeOnResolve: 0 },
  },
  {
    id: 'science_3_scientific_theory', type: 'science', level: 3, name: '科學理論', enName: 'Scientific Theory', verified: 'structured-ti-progression',
    desc: '將你的科技轉盤推進（槽位數字 +1）格，並在你任一張焦點卡上放置 1 個貿易標記。',
    effect: { bonusSteps: 1, bonusTradeOnResolve: 1 },
  },
  {
    id: 'science_4_nuclear_program', type: 'science', level: 4, name: '核子計畫', enName: 'Nuclear Program', verified: 'structured-ti-progression',
    desc: '將你的科技轉盤推進（槽位數字 +2）格；若於第 5 槽位結算，可摧毀距己方領土 3 格內 1 個沒有軍隊駐守的敵方控制標記並放置 1 個貿易標記。',
    effect: { bonusSteps: 2, bonusTradeOnResolve: 1, slot5DestroyRival: true },
  },

  // ================= ECONOMY =================
  {
    id: 'economy_1_foreign_trade', type: 'economy', level: 1, name: '對外貿易', enName: 'Foreign Trade', verified: 'verbatim-ti-rulebook',
    desc: '【1 商隊】將你的每支商隊最多移動 3 格，僅能進入難度不超過此槽位的地形。抵達城邦或敵城可獲得貿易標記與外交卡。',
    effect: { caravans: 1, moveRange: 3, canCrossWater: false, freeFollowupSlot1: false },
  },
  {
    id: 'economy_2_mercantilism', type: 'economy', level: 2, name: '重商主義', enName: 'Mercantilism', verified: 'structured-ti-progression',
    desc: '【2 商隊】將你的每支商隊最多移動 4 格，可進入難度不超過此槽位的地形。若於第 3 槽位以上結算，可穿越水域。',
    effect: { caravans: 2, moveRange: 4, canCrossWaterMinSlot: 3, canCrossWater: false },
  },
  {
    id: 'economy_3_steam_power', type: 'economy', level: 3, name: '蒸汽動力', enName: 'Steam Power', verified: 'structured-ti-progression',
    desc: '【2 商隊】將你的每支商隊最多移動 6 格，可進入難度不超過此槽位的地形以及水域。',
    effect: { caravans: 2, moveRange: 6, canCrossWater: true },
  },
  {
    id: 'economy_4_capitalism', type: 'economy', level: 4, name: '資本主義', enName: 'Capitalism', verified: 'verbatim-ti-rulebook',
    desc: '【2 商隊】將每支商隊最多移動 6 格（可過水）。每回合一次，重置此卡後選擇焦點列另一張卡，視為位於最左側第 1 槽位結算但不重置。',
    effect: { caravans: 2, moveRange: 6, canCrossWater: true, freeFollowupSlot1: true },
  },

  // ================= INDUSTRY =================
  {
    id: 'industry_1_pottery', type: 'industry', level: 1, name: '製陶術', enName: 'Pottery', verified: 'verbatim-ti-rulebook',
    desc: '建造 1 座世界奇觀（基礎產能等同槽位數字）；或者在距己方領土 2 格內符合地形難度的合法格建造 1 座城市。',
    effect: { wonderProdBonus: 0, cityRange: 2, cityCountWater: false, cityFreeToken: 0 },
  },
  {
    id: 'industry_2_apprenticeship', type: 'industry', level: 2, name: '學徒制', enName: 'Apprenticeship', verified: 'structured-ti-progression',
    desc: '建造 1 座世界奇觀（基礎產能為槽位數字 +1）；或在距己方領土 3 格內符合地形難度的合法格建造 1 座城市。',
    effect: { wonderProdBonus: 1, cityRange: 3, cityCountWater: false, cityFreeToken: 0 },
  },
  {
    id: 'industry_3_mass_production', type: 'industry', level: 3, name: '大規模生產', enName: 'Mass Production', verified: 'structured-ti-progression',
    desc: '建造 1 座世界奇觀（基礎產能為槽位數字 +2）；或在距己方領土 4 格內（可跨越水域計算）建造 1 座城市。',
    effect: { wonderProdBonus: 2, cityRange: 4, cityCountWater: true, cityFreeToken: 0 },
  },
  {
    id: 'industry_4_urbanization', type: 'industry', level: 4, name: '都市化', enName: 'Urbanization', verified: 'structured-ti-progression',
    desc: '建造 1 座世界奇觀（基礎產能為槽位數字 +3）；或在距己方領土 5 格內（可跨水計算）建造 1 座城市，並立即於其相鄰放置 1 個控制標記。',
    effect: { wonderProdBonus: 3, cityRange: 5, cityCountWater: true, cityFreeToken: 1 },
  },

  // ================= MILITARY (Terra Incognita Army System) =================
  {
    id: 'military_1_masonry', type: 'military', level: 1, name: '砌磚術', enName: 'Masonry', verified: 'verbatim-ti-rulebook',
    desc: '【1 軍隊】移動你的軍隊最多 3 格（限此槽位地形或更低）。戰鬥力等同此槽位數字。進入含蠻族、城邦、未佔堡壘或敵方棋子格時立即交戰。',
    effect: { armies: 1, moveRange: 3, combatBonus: 0, vsBarbBonus: 0, canCrossWater: false, ignoreTerrain: false, baseAttackCount: 1, baseAttackRange: 2 },
  },
  {
    id: 'military_2_iron_working', type: 'military', level: 2, name: '鑄鐵術', enName: 'Iron Working', verified: 'verbatim-ti-rulebook',
    desc: '【2 軍隊】每支軍隊最多移動 4 格（限此槽位地形或更低）。戰鬥力等同此槽位數字；攻擊蠻族時戰鬥力額外 +2。',
    effect: { armies: 2, moveRange: 4, combatBonus: 0, vsBarbBonus: 2, canCrossWater: false, ignoreTerrain: false, baseAttackCount: 2, baseAttackRange: 2 },
  },
  {
    id: 'military_3_gunpowder', type: 'military', level: 3, name: '火藥', enName: 'Gunpowder', verified: 'structured-ti-progression',
    desc: '【2 軍隊】每支軍隊最多移動 5 格（限此槽位地形或更低，並可進入水域）。戰鬥力為槽位數字 +1。',
    effect: { armies: 2, moveRange: 5, combatBonus: 1, vsBarbBonus: 0, canCrossWater: true, ignoreTerrain: false, baseAttackCount: 2, baseAttackRange: 3 },
  },
  {
    id: 'military_4_flight', type: 'military', level: 4, name: '飛行', enName: 'Flight', verified: 'structured-ti-progression',
    desc: '【2 軍隊】每支軍隊最多移動 6 格，無視地形難度且可穿越水域。戰鬥力為槽位數字 +2。',
    effect: { armies: 2, moveRange: 6, combatBonus: 2, vsBarbBonus: 0, canCrossWater: true, ignoreTerrain: true, baseAttackCount: 3, baseAttackRange: 4 },
  },
];

// ================= 18 UNIQUE LEADER FOCUS CARDS (100% Verified from Wiki + TI Rulebook) =================
export const UNIQUE_FOCUS_CARDS = [
  {
    id: 'unique_america_radio', civId: 'america', type: 'culture', level: 4, name: '廣播電台', enName: 'Radio', unique: true, verified: 'verbatim-wiki',
    desc: '【美國專屬】放置 3 個控制標記（相鄰己方城市）。若於第 5 槽位結算，選擇距己方領土 4 格內 1 座無軍隊駐守的敵方非首都城市，替換為己方城市！',
    effect: { tokens: 3, adjacentToAnyFriendly: false, radioFlipCityAtSlot5: true },
  },
  {
    id: 'unique_aztec_mysticism', civId: 'aztec', type: 'growth', level: 1, name: '神秘主義', enName: 'Mysticism', unique: true, verified: 'verbatim-wiki',
    desc: '【阿茲特克專屬】建造 1 座行政區；若取代了自己原有的控制標記，可將該控制標記改放至該行政區相鄰的合法格。或強化最多等同槽位數字的控制標記。',
    effect: { districtRange: 1, relocateReplacedToken: true, reinforceBonus: 0 },
  },
  {
    id: 'unique_china_writing', civId: 'china', type: 'science', level: 1, name: '寫作', enName: 'Writing', unique: true, verified: 'verbatim-ti-rulebook',
    desc: '【中國專屬】將科技轉盤推進等同槽位數字的格數；之後若你控制至少 1 座世界奇觀，科技轉盤額外推進 1 格。',
    effect: { bonusSteps: 0, bonusStepIfWonder: 1 },
  },
  {
    id: 'unique_egypt_wheel', civId: 'egypt', type: 'economy', level: 1, name: '車輪', enName: 'Wheel', unique: true, verified: 'verbatim-wiki',
    desc: '【埃及專屬｜1 商隊】每支商隊最多移動 4 格（符合地形難度）。當商隊抵達城邦或敵城時，額外自供應區獲得 1 個任選資源標記。',
    effect: { caravans: 1, moveRange: 4, canCrossWater: false, bonusResourceOnTrade: true },
  },
  {
    id: 'unique_england_natural_history', civId: 'england', type: 'science', level: 3, name: '自然歷史', enName: 'Natural History', unique: true, verified: 'verbatim-wiki',
    desc: '【英格蘭專屬】將科技轉盤推進等同槽位數字，再加上你所擁有不同種類資源數（含自然奇觀資源）的額外格數。',
    effect: { bonusSteps: 0, bonusPerResourceType: true },
  },
  {
    id: 'unique_france_humanism', civId: 'france', type: 'culture', level: 3, name: '人文主義', enName: 'Humanism', unique: true, verified: 'verbatim-wiki',
    desc: '【法國專屬】在與己方領土相鄰格放置 2 個控制標記；之後你每有 1 座成熟城市，便可在焦點列任一張卡上放置 1 個貿易標記。',
    effect: { tokens: 2, adjacentToAnyFriendly: true, tradePerMatureCity: true },
  },
  {
    id: 'unique_georgia_siege_tactics', civId: 'georgia', type: 'military', level: 3, name: '圍城戰術', enName: 'Siege Tactics', unique: true, verified: 'verbatim-wiki',
    desc: '【喬治亞專屬｜2 軍隊】每支軍隊最多移動 5 格（可過水）。本回合你的攻擊中，敵方每個強化控制標記提供的防禦加值降低 1 點。',
    effect: { armies: 2, moveRange: 5, canCrossWater: true, combatBonus: 0, reduceEnemyReinforcedBy: 1 },
  },
  {
    id: 'unique_japan_industrialization', civId: 'japan', type: 'industry', level: 3, name: '工業化', enName: 'Industrialization', unique: true, verified: 'verbatim-wiki',
    desc: '【日本專屬】建造 1 座奇觀（產能為槽位數字 + 場上己方行政區數）；或在距己方領土 4 格內（可跨水計算）建造 1 座城市。',
    effect: { wonderProdBonus: 0, wonderProdPerDistrict: 1, cityRange: 4, cityCountWater: true },
  },
  {
    id: 'unique_inca_state_workforce', civId: 'inca', type: 'culture', level: 2, name: '國家勞動力', enName: 'State Workforce', unique: true, verified: 'verbatim-wiki',
    desc: '【印加專屬】在與己方城市相鄰格放置 2 個控制標記；若於第 5 槽位結算，額外在與己方領土相鄰的 1 個山脈格放置 1 個控制標記。',
    effect: { tokens: 2, adjacentToAnyFriendly: false, bonusMountainAtSlot5: true },
  },
  {
    id: 'unique_indonesia_shipbuilding', civId: 'indonesia', type: 'economy', level: 2, name: '造船術', enName: 'Shipbuilding', unique: true, verified: 'verbatim-wiki',
    desc: '【印尼專屬｜2 商隊】每支商隊最多移動 4 格（可進入水域）。商隊探索新板塊前，可於相鄰放置水域標記並額外獲得 1 步移動。',
    effect: { caravans: 2, moveRange: 4, canCrossWater: true, bonusExploreMove: 1 },
  },
  {
    id: 'unique_netherlands_cartography', civId: 'netherlands', type: 'economy', level: 3, name: '製圖學', enName: 'Cartography', unique: true, verified: 'verbatim-wiki',
    desc: '【荷蘭專屬｜2 商隊】每支商隊最多移動 6 格（可過水）。每回合一次，商隊抵達距你首都 8 格以上的敵城時，可在該城 2 格內免費建 1 座城市。',
    effect: { caravans: 2, moveRange: 6, canCrossWater: true, buildCityNearFarRival: true },
  },
  {
    id: 'unique_nubia_construction', civId: 'nubia', type: 'industry', level: 2, name: '建築學', enName: 'Construction', unique: true, verified: 'verbatim-wiki',
    desc: '【努比亞專屬】建造 1 座奇觀（基礎產能為槽位數字），你花費的每份符合資源額外再提供 +1 產能（總計每份 +3 產能）！',
    effect: { wonderProdBonus: 0, extraProdPerResource: 1, cityRange: 2 },
  },
  {
    id: 'unique_ottoman_banking', civId: 'ottoman', type: 'economy', level: 3, name: '銀行業', enName: 'Banking', unique: true, verified: 'verbatim-wiki',
    desc: '【鄂圖曼專屬｜2 商隊】每支商隊最多移動 6 格（可過水）。商隊抵達持有「易卜拉欣」玩家的首都後，自供應區獲得 1 個任選資源。',
    effect: { caravans: 2, moveRange: 6, canCrossWater: true, resourceOnIbrahimCapital: true },
  },
  {
    id: 'unique_poland_astronomy', civId: 'poland', type: 'science', level: 2, name: '天文學', enName: 'Astronomy', unique: true, verified: 'verbatim-wiki',
    desc: '【波蘭專屬】檢視板塊堆底最多 2 塊地圖板塊並可從首都板塊邊緣免費探索放置 1 塊；之後科技轉盤推進等同槽位數字的格數。',
    effect: { bonusSteps: 0, freeExploreFromCapitalTile: true },
  },
  {
    id: 'unique_rome_military_engineering', civId: 'rome', type: 'growth', level: 2, name: '軍事工程', enName: 'Military Engineering', unique: true, verified: 'verbatim-wiki',
    desc: '【羅馬專屬】建造 1 座行政區；之後將軍事卡上待命軍隊部署至己方城市，並免費強化與己方軍隊同格或相鄰的所有己方控制標記！',
    effect: { districtRange: 1, deployArmiesAndReinforceNearArmies: true, reinforceBonus: 1 },
  },
  {
    id: 'unique_scythia_horseback_riding', civId: 'scythia', type: 'military', level: 1, name: '騎術', enName: 'Horseback Riding', unique: true, verified: 'verbatim-wiki',
    desc: '【斯基泰專屬｜1 軍隊】移動你的軍隊最多 6 格（限此槽位地形或更低）。戰鬥力等同此槽位數字。',
    effect: { armies: 1, moveRange: 6, combatBonus: 0, vsBarbBonus: 0, canCrossWater: false, baseAttackCount: 1, baseAttackRange: 3 },
  },
  {
    id: 'unique_sumeria_craftsmanship', civId: 'sumeria', type: 'industry', level: 1, name: '技藝', enName: 'Craftsmanship', unique: true, verified: 'verbatim-wiki',
    desc: '【蘇美專屬】建造 1 座奇觀（基礎產能等同槽位數字）並使科技轉盤前進 1 格；或在距己方領土 2 格內建造 1 座城市。',
    effect: { wonderProdBonus: 0, techOnWonder: 1, cityRange: 2 },
  },
  {
    id: 'unique_zulu_scorched_earth', civId: 'zulu', type: 'military', level: 2, name: '焦土戰術', enName: 'Scorched Earth', unique: true, verified: 'verbatim-ti-rulebook',
    desc: '【祖魯專屬｜2 軍隊】每支軍隊最多移動 4 格。每回合一次，擊敗敵方控制標記後可選擇直接移除而非替換，讓該軍隊立刻再次移動並攻擊！',
    effect: { armies: 2, moveRange: 4, combatBonus: 0, scorchedEarthDoubleMove: true },
  },
];

export const ALL_FOCUS_CARDS = [...STANDARD_FOCUS_CARDS, ...UNIQUE_FOCUS_CARDS];
export const FOCUS_CARD_MAP = Object.fromEntries(ALL_FOCUS_CARDS.map(c => [c.id, c]));

export function getStartingCardId(type, civId, ruleset) {
  if (ruleset === 'terra-incognita') {
    const uniqueLv1 = UNIQUE_FOCUS_CARDS.find(c => c.civId === civId && c.type === type && c.level === 1);
    if (uniqueLv1) return uniqueLv1.id;
  }
  const std = STANDARD_FOCUS_CARDS.find(c => c.type === type && c.level === 1);
  return std.id;
}

export function getAvailableUpgradeCards(level, civId, ruleset, currentFocusRow, hasOxford = false) {
  const std = STANDARD_FOCUS_CARDS.filter(c => {
    if (c.level !== level) return false;
    if (ruleset === 'base' && c.type === 'growth') return false;
    return true;
  });
  const unique = ruleset === 'terra-incognita'
    ? UNIQUE_FOCUS_CARDS.filter(c => c.civId === civId && c.level === level)
    : [];
  const pool = [...unique, ...std];
  const ownedIds = new Set(currentFocusRow.map(slot => slot.cardId));
  return pool.filter(c => !ownedIds.has(c.id));
}
