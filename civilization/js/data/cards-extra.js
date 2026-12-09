// Districts, Governments, Resources, Natural Wonders, City-States, Diplomacy Cards, Victory Cards, Dials

export const TERRAINS = {
  grassland: { id: 'grassland', name: '草原', enName: 'Grassland', difficulty: 1, color: '#6ca149', stroke: '#4c7a30', icon: '🌿' },
  hills:     { id: 'hills',     name: '丘陵', enName: 'Hills',     difficulty: 2, color: '#9f944f', stroke: '#746b32', icon: '⛰' },
  forest:    { id: 'forest',    name: '森林', enName: 'Forest',    difficulty: 3, color: '#2f6c43', stroke: '#1d4a2c', icon: '🌲' },
  desert:    { id: 'desert',    name: '沙漠', enName: 'Desert',    difficulty: 4, color: '#cf9e52', stroke: '#9c7131', icon: '🏜' },
  mountain:  { id: 'mountain',  name: '山脈', enName: 'Mountain',  difficulty: 5, color: '#787d89', stroke: '#4b505c', icon: '🏔' },
  water:     { id: 'water',     name: '水域', enName: 'Water',     difficulty: 1, color: '#245d8f', stroke: '#173f63', icon: '🌊', isWater: true },
};

export const RESOURCES = {
  marble:  { id: 'marble',  name: '大理石', enName: 'Marble',  color: '#e2e8f0', icon: '🏛', wonderType: 'cultural' },
  mercury: { id: 'mercury', name: '水銀',   enName: 'Mercury', color: '#60a5fa', icon: '💧', wonderType: 'scientific' },
  oil:     { id: 'oil',     name: '石油',   enName: 'Oil',     color: '#fb923c', icon: '🛢', wonderType: 'military' },
  diamond: { id: 'diamond', name: '鑽石',   enName: 'Diamond', color: '#facc15', icon: '💎', wonderType: 'economic' },
};

export const NATURAL_WONDERS = [
  { id: 'nw_dead_sea',        name: '死海',     enName: 'The Dead Sea',        resource: 'marble',  icon: '✨' },
  { id: 'nw_galapagos',       name: '加拉巴哥群島', enName: 'Galápagos Islands', resource: 'mercury', icon: '🐢' },
  { id: 'nw_kilimanjaro',     name: '吉力馬札羅山', enName: 'Mount Kilimanjaro', resource: 'oil',     icon: '🌋' },
  { id: 'nw_great_barrier',   name: '大堡礁',   enName: 'Great Barrier Reef',  resource: 'diamond', icon: '🐚' },
  { id: 'nw_yosemite',        name: '優勝美地', enName: 'Yosemite',            resource: 'marble',  icon: '🏞' },
  { id: 'nw_pantanal',        name: '潘塔納爾', enName: 'Pantanal',            resource: 'mercury', icon: '🌿' },
];
export const NATURAL_WONDER_MAP = Object.fromEntries(NATURAL_WONDERS.map(n => [n.id, n]));

// 5 Official Terra Incognita Districts (100% verbatim from TI rulebook p. 9)
export const DISTRICTS = [
  {
    id: 'campus', name: '學院', enName: 'Campus', focusType: 'science', color: '#3b82f6', icon: '🔬',
    desc: '行政區事件時：此格及相鄰己方領土中，每有 1 個山脈或自然奇觀格，在你的科技焦點卡放置 1 個貿易標記。',
  },
  {
    id: 'commercial_hub', name: '商業中心', enName: 'Commercial Hub', focusType: 'economy', color: '#eab308', icon: '🏛️',
    desc: '行政區事件時擇一：(1) 你每有 1 座成熟城市，在任一焦點卡放 1 個貿易標記；或 (2) 此格及相鄰己方領土中每有 1 個沙漠格，在經濟焦點卡放 1 個貿易標記。',
  },
  {
    id: 'encampment', name: '軍營', enName: 'Encampment', focusType: 'military', color: '#ef4444', icon: '🛡️',
    desc: '行政區事件時可擇一或同時執行：(1) 擊敗此格 2 格內 1 個蠻族或敵方軍隊（擊敗蠻族照常得 1 貿易標記）；(2) 強化此格 2 格內 1 個己方控制標記。',
  },
  {
    id: 'industrial_zone', name: '工業區', enName: 'Industrial Zone', focusType: 'industry', color: '#f97316', icon: '⚙️',
    desc: '行政區事件時擇一：(1) 此格及相鄰己方領土中每有 1 個森林格，在工業焦點卡放 1 個貿易標記；或 (2) 棄掉工業卡上 3 個貿易標記，在距己方領土 2 格內合法格免費建城。',
  },
  {
    id: 'theater_square', name: '劇院廣場', enName: 'Theater Square', focusType: 'culture', color: '#a855f7', icon: '🎭',
    desc: '行政區事件時擇一：(1) 在此格 2 格內 1 個合法空格放置 1 個控制標記；或 (2) 在擁有世界奇觀的己方城市 2 格內放置 1 個控制標記。',
  },
];
export const DISTRICT_MAP = Object.fromEntries(DISTRICTS.map(d => [d.id, d]));

// 6 Official Terra Incognita Government Tokens (each +2 slots >> on its matching focus type)
export const GOVERNMENTS = [
  { id: 'monarchy',          name: '君主制',   enName: 'Monarchy',          focusType: 'growth',   arrows: 2, color: '#2fa85f', icon: '👑', desc: '置於成長焦點卡上，結算時視為向右偏移 2 格（>>）。' },
  { id: 'republic',          name: '共和制',   enName: 'Republic',          focusType: 'culture',  arrows: 2, color: '#a855f7', icon: '🏛️', desc: '置於文化焦點卡上，結算時視為向右偏移 2 格（>>）。' },
  { id: 'oligarchy',         name: '寡頭制',   enName: 'Oligarchy',         focusType: 'military', arrows: 2, color: '#ef4444', icon: '⚔️', desc: '置於軍事焦點卡上，結算時視為向右偏移 2 格（>>）。' },
  { id: 'merchant_republic', name: '商業共和', enName: 'Merchant Republic', focusType: 'economy',  arrows: 2, color: '#eab308', icon: '⚖️', desc: '置於經濟焦點卡上，結算時視為向右偏移 2 格（>>）。' },
  { id: 'autocracy',         name: '獨裁制',   enName: 'Autocracy',         focusType: 'industry', arrows: 2, color: '#f97316', icon: '⚒️', desc: '置於工業焦點卡上，結算時視為向右偏移 2 格（>>）。' },
  { id: 'democracy',         name: '民主制',   enName: 'Democracy',         focusType: 'science',  arrows: 2, color: '#3b82f6', icon: '📜', desc: '置於科技焦點卡上，結算時視為向右偏移 2 格（>>）。' },
];
export const GOVERNMENT_MAP = Object.fromEntries(GOVERNMENTS.map(g => [g.id, g]));

// City-States (Base + Terra Incognita)
export const CITY_STATES = [
  { id: 'cs_palenque',     name: '帕倫克',   enName: 'Palenque',     focusType: 'science',  frame: 'star',    desc: '結算焦點卡時，你可將資源標記（不含自然奇觀）視為貿易標記花費。', effect: { spendResourceAsTrade: true } },
  { id: 'cs_akkad',        name: '阿卡德',   enName: 'Akkad',        focusType: 'military', frame: 'star',    desc: '你的軍隊可穿過敵方控制標記格（但若停留在該格仍須交戰）。', effect: { passEnemyControl: true } },
  { id: 'cs_antananarivo', name: '安塔那那利佛', enName: 'Antananarivo', focusType: 'culture', frame: 'star', desc: '你可將安塔那那利佛視為己方城市在其格子建造世界奇觀（受你控制）。', effect: { buildWonderOnCS: true } },
  { id: 'cs_kabul',        name: '喀布爾',   enName: 'Kabul',        focusType: 'military', frame: 'circle',  desc: '你作為進攻方進行戰鬥時，戰鬥力 +1（對蠻族 +2）。', effect: { attackBonus: 1, vsBarbBonus: 1 } },
  { id: 'cs_geneva',       name: '日內瓦',   enName: 'Geneva',       focusType: 'science',  frame: 'circle',  desc: '結算科技焦點卡時，若你本回合未發動攻擊，科技轉盤額外前進 1 格。', effect: { peacefulScienceBonus: 1 } },
  { id: 'cs_zanzibar',     name: '尚吉巴',   enName: 'Zanzibar',     focusType: 'economy',  frame: 'circle',  desc: '每當你結算經濟焦點卡完成貿易時，額外在經濟卡放 1 個貿易標記。', effect: { bonusEconomyTrade: 1 } },
  { id: 'cs_kumasi',       name: '庫馬西',   enName: 'Kumasi',       focusType: 'culture',  frame: 'diamond', desc: '結算文化焦點卡時，可於草原或丘陵額外放置 1 個控制標記。', effect: { extraCultureLowTerrain: 1 } },
  { id: 'cs_brussels',     name: '布魯塞爾', enName: 'Brussels',     focusType: 'industry', frame: 'diamond', desc: '建造世界奇觀時，你的產能額外 +1。', effect: { wonderProdBonus: 1 } },
  { id: 'cs_carthage',     name: '迦太基',   enName: 'Carthage',     focusType: 'economy',  frame: 'diamond', desc: '移動商隊時，每支商隊移動距離額外 +1。', effect: { caravanMoveBonus: 1 } },
  { id: 'cs_kandy',        name: '康提',     enName: 'Kandy',        focusType: 'culture',  frame: 'circle',  desc: '每當你探索放置新地圖板塊時，在任一焦點卡放置 1 個貿易標記。', effect: { tradeOnExplore: 1 } },
];
export const CITY_STATE_MAP = Object.fromEntries(CITY_STATES.map(cs => [cs.id, cs]));

// Player Diplomacy Cards (Base + TI; Open Borders removed in TI per rulebook p. 2)
export const PLAYER_DIPLOMACY_CARDS = [
  { id: 'dip_joint_war',          name: '聯合戰爭',     enName: 'Joint War',           desc: '攻擊非此卡所屬玩家的目標時，你的戰鬥力 +2。', effect: { attackOtherBonus: 2 } },
  { id: 'dip_non_aggression',     name: '互不侵犯條約', enName: 'Non-Aggression Pact', desc: '面對其他玩家攻擊時，你的防守戰鬥力 +2（若攻擊此卡所屬玩家則須歸還）。', effect: { defenseOtherBonus: 2 } },
  { id: 'dip_research_agreement', name: '研究協定',     enName: 'Research Agreement',  desc: '你結算科技焦點卡時，科技轉盤額外前進 1 格。', effect: { scienceBonus: 1 } },
  { id: 'dip_trade_pact',         name: '貿易協定',     enName: 'Trade Pact',          desc: '你的商隊抵達此卡所屬玩家城市時，額外獲得 1 個貿易標記。', effect: { tradeOwnerBonus: 1 } },
  { id: 'dip_cultural_exchange',  name: '文化交流',     enName: 'Cultural Exchange',   desc: '結算文化卡時，每回合一次若放置標記鄰近此玩家領土，在文化卡放 1 個貿易標記。', effect: { cultureAdjacentTrade: 1 } },
];
export const DIPLOMACY_MAP = Object.fromEntries(PLAYER_DIPLOMACY_CARDS.map(d => [d.id, d]));

export const IBRAHIM_CARD = {
  id: 'dip_ibrahim', name: '易卜拉欣', enName: 'Ibrahim', special: true,
  desc: '【鄂圖曼專屬外交卡】當持有者將商隊移動至鄂圖曼城市時，持有者與鄂圖曼各在自己 1 張焦點卡放置 1 個貿易標記；但鄂圖曼對持有者戰鬥力 +2。',
};

// Victory Cards — Base (5) + Terra Incognita (6 standard + 2 fort)
export const VICTORY_CARDS = [
  // === FORT VICTORY CARDS (Always included in standard Terra Incognita!) ===
  {
    id: 'vc_fortified', set: 'terra-incognita', isFort: true, continuous: true,
    agendas: [
      { id: 'fortified', name: '要塞守衛', enName: 'Fortified', target: 1, icon: '🏰', desc: '持續控制至少 1 座堡壘（失去堡壘時須移回控制標記）。' },
    ],
  },
  {
    id: 'vc_expeditionary', set: 'terra-incognita', isFort: true, continuous: true,
    agendas: [
      { id: 'expeditionary', name: '遠征先鋒', enName: 'Expeditionary', target: 2, icon: '🚩', desc: '持續控制至少 2 座堡壘（失去堡壘時須移回控制標記）。' },
    ],
  },

  // === TERRA INCOGNITA STANDARD VICTORY CARDS (6) ===
  {
    id: 'vc_ti_defensive_devastating', set: 'terra-incognita',
    agendas: [
      { id: 'defensive',   name: '固若金湯', enName: 'Defensive',   target: 15, icon: '🛡️', desc: '場上擁有至少 15 個強化控制標記。' },
      { id: 'devastating', name: '毀滅打擊', enName: 'Devastating', target: 16, icon: '💥', desc: '作為進攻方以總戰鬥力 16 以上贏得 1 次戰鬥。' },
    ],
  },
  {
    id: 'vc_ti_diplomatic_hoarder', set: 'terra-incognita',
    agendas: [
      { id: 'diplomatic', name: '外交手腕', enName: 'Diplomatic', target: 4, icon: '🤝', desc: '持有來自 4 個不同玩家或城邦的外交卡。' },
      { id: 'hoarder',    name: '資源大亨', enName: 'Hoarder',    target: 5, icon: '💎', desc: '同時擁有 5 個資源標記與／或自然奇觀標記。' },
    ],
  },
  {
    id: 'vc_ti_expansionist_prolific', set: 'terra-incognita',
    agendas: [
      { id: 'expansionist', name: '開疆拓土', enName: 'Expansionist', target: 6, icon: '🗺️', desc: '在 6 塊不同的地圖板塊上擁有城市（每座堡壘視同獨立板塊）。' },
      { id: 'prolific',     name: '多產巨匠', enName: 'Prolific',     target: 2, icon: '🏛️', desc: '控制 2 座同時代的世界奇觀。' },
    ],
  },
  {
    id: 'vc_ti_industrious_progressive', set: 'terra-incognita',
    agendas: [
      { id: 'industrious', name: '工業巨擘', enName: 'Industrious', target: 5, icon: '⚙️', desc: '場上擁有全部 5 座行政區。' },
      { id: 'progressive', name: '時代先驅', enName: 'Progressive', target: 3, icon: '⏳', desc: '控制遠古、中世紀、現代各至少 1 座世界奇觀。' },
    ],
  },
  {
    id: 'vc_ti_provincial_diversified', set: 'terra-incognita',
    agendas: [
      { id: 'provincial',  name: '行省總督', enName: 'Provincial',  target: 4, icon: '🌾', desc: '在 4 塊不同的地圖板塊上各擁有至少 1 座成熟城市（堡壘視同獨立板塊）。' },
      { id: 'diversified', name: '博學奇觀', enName: 'Diversified', target: 3, icon: '🌟', desc: '控制 3 種不同類型的世界奇觀。' },
    ],
  },
  {
    id: 'vc_ti_technophile_scholarly', set: 'terra-incognita',
    agendas: [
      { id: 'technophile_ti', name: '科技狂熱', enName: 'Technophile', target: 3, icon: '⚗️', desc: '焦點列中擁有 3 張等級 IV 的焦點卡。' },
      { id: 'scholarly',      name: '學者風範', enName: 'Scholarly',   target: 2, icon: '🔭', desc: '控制 2 座科技類世界奇觀。' },
    ],
  },

  // === BASE GAME VICTORY CARDS (5; Technophile/Scholarly base replaced in TI) ===
  {
    id: 'vc_base_civilized_money', set: 'base',
    agendas: [
      { id: 'civilized',     name: '高度文明', enName: 'Civilized',     target: 8, icon: '🏙️', desc: '地圖上擁有全部 8 座己方城市。' },
      { id: 'money_grubber', name: '黃金帝國', enName: 'Money Grubber', target: 2, icon: '💰', desc: '控制 2 座經濟類世界奇觀。' },
    ],
  },
  {
    id: 'vc_base_warmonger_paranoid', set: 'base',
    agendas: [
      { id: 'warmonger', name: '戰爭狂人', enName: 'Warmonger', target: 2, icon: '🔥', desc: '擊敗 1 座敵方首都，或控制 2 個已征服城邦。' },
      { id: 'paranoid',  name: '軍備至上', enName: 'Paranoid',  target: 2, icon: '🏰', desc: '控制 2 座軍事類世界奇觀。' },
    ],
  },
  {
    id: 'vc_base_explorer_aesthetic', set: 'base',
    agendas: [
      { id: 'explorer',  name: '大航海家', enName: 'Explorer',  target: 15, icon: '🧭', desc: '控制 15 個與水域或地圖邊緣相鄰的領土格。' },
      { id: 'aesthetic', name: '藝術殿堂', enName: 'Aesthetic', target: 2,  icon: '🎭', desc: '控制 2 座文化類世界奇觀。' },
    ],
  },
  {
    id: 'vc_base_populous_preservationist', set: 'base',
    agendas: [
      { id: 'populous',        name: '人丁興旺', enName: 'Populous',        target: 5, icon: '👥', desc: '控制 5 座成熟城市。' },
      { id: 'preservationist', name: '自然守護', enName: 'Preservationist', target: 2, icon: '🏞️', desc: '控制 2 個自然奇觀標記。' },
    ],
  },
  {
    id: 'vc_base_technophile_scholarly', set: 'base', removedInTI: true,
    agendas: [
      { id: 'technophile_base', name: '科技顛峰', enName: 'Technophile', target: 24, icon: '⚗️', desc: '科技轉盤到達 24 格。' },
      { id: 'scholarly',        name: '學者風範', enName: 'Scholarly',   target: 2,  icon: '🔭', desc: '控制 2 座科技類世界奇觀。' },
    ],
  },
];
export const VICTORY_CARD_MAP = Object.fromEntries(VICTORY_CARDS.map(v => [v.id, v]));

// Official Tech Dial Milestones (verified directly from component-list-03.png!)
export const TECH_DIAL_MAX = 24;
export const TECH_DIAL_LOOP_TO = 15;
export const TECH_DIAL_MILESTONES = {
  3:  2, // Level II
  6:  2, // Level II
  10: 3, // Level III
  14: 3, // Level III
  19: 4, // Level IV
  24: 4, // Level IV
};

// Official Terra Incognita 6-Wedge Event Dial (verified directly from component-list-03.png!)
export const EVENT_DIAL_TI = [
  { index: 0, events: ['barbarian_spawn', 'wonder_cycle'], label: '蠻族重生＋奇觀流轉', icon: '🪖🔺', desc: '已擊敗的蠻族於原字母格重生；隨後各奇觀牌堆頂端獲得 1 個折扣標記（第 2 個時汰換新奇觀）。' },
  { index: 1, events: ['barbarian_move'],                  label: '蠻族移動',         icon: '⚔️',   desc: '擲 1 顆方向骰，地圖上所有蠻族朝該方向移動 1 格並劫掠路徑目標。' },
  { index: 2, events: ['districts'],                       label: '行政區結算',       icon: '⚙️',   desc: '從起始玩家起順時針結算各自場上所有行政區的專屬效果。' },
  { index: 3, events: ['government', 'wonder_cycle'],      label: '政體更迭＋奇觀流轉', icon: '🏛️🔺', desc: '每位玩家可選擇 1 張位於第 1 槽位的焦點卡切換對應政體；隨後執行奇觀流轉。' },
  { index: 4, events: ['barbarian_move'],                  label: '蠻族移動',         icon: '⚔️',   desc: '擲 1 顆方向骰，地圖上所有蠻族朝該方向移動 1 格。' },
  { index: 5, events: ['districts'],                       label: '行政區結算',       icon: '⚙️',   desc: '從起始玩家起順時針結算各自場上所有行政區的專屬效果。' },
];

// Official Base Game 8-Wedge Event Dial
export const EVENT_DIAL_BASE = [
  { index: 0, events: ['barbarian_spawn'], label: '蠻族重生',   icon: '🪖', desc: '已擊敗的蠻族於原字母格重生。' },
  { index: 1, events: ['barbarian_move'],  label: '蠻族移動',   icon: '⚔️', desc: '所有蠻族依方向骰移動 1 格。' },
  { index: 2, events: ['trade'],           label: '成熟城貿易', icon: '💰', desc: '每位玩家依成熟城市數量獲得對應個數貿易標記。' },
  { index: 3, events: ['barbarian_move'],  label: '蠻族移動',   icon: '⚔️', desc: '所有蠻族依方向骰移動 1 格。' },
  { index: 4, events: ['trade'],           label: '成熟城貿易', icon: '💰', desc: '每位玩家依成熟城市數量獲得對應個數貿易標記。' },
  { index: 5, events: ['barbarian_move'],  label: '蠻族移動',   icon: '⚔️', desc: '所有蠻族依方向骰移動 1 格。' },
  { index: 6, events: ['trade'],           label: '成熟城貿易', icon: '💰', desc: '每位玩家依成熟城市數量獲得對應個數貿易標記。' },
  { index: 7, events: ['barbarian_move'],  label: '蠻族移動',   icon: '⚔️', desc: '所有蠻族依方向骰移動 1 格。' },
];

// Solo Challenge Presets (inspired by Official Automated Player + Historical Scenarios)
export const SOLO_CHALLENGES = [
  {
    id: 'solo_ap_standard',
    name: '自動帝國：經典單人挑戰',
    enName: 'Automated Civilization — Standard',
    desc: '對抗官方風格「自動玩家（AP）」：AI 固定為起始玩家並優先推進高槽位焦點卡，搭配完整 Terra Incognita 探索與堡壘規則。',
    difficulty: 'normal',
    aiCount: 1,
    ruleset: 'terra-incognita',
    apMode: true,
    playerCiv: null,
  },
  {
    id: 'solo_ap_emperor',
    name: '自動帝國：皇帝難度（1v2）',
    enName: 'Emperor Gauntlet (1 vs 2)',
    desc: '同時面對兩位高智慧對手（秦始皇與恰卡），在五張勝利卡的激烈競爭中奪取四項議程勝利。',
    difficulty: 'hard',
    aiCount: 2,
    ruleset: 'terra-incognita',
    apMode: true,
    fixedOpponents: ['china', 'zulu'],
  },
  {
    id: 'solo_world_wonder_race',
    name: '奇觀黃金時代（和平探索）',
    enName: 'Golden Age of Wonders (Peaceful)',
    desc: '和平模式（不含堡壘勝利卡，完成 3 張勝利議程即勝），與埃及、法國、努比亞競逐世界奇觀與行政區建設。',
    difficulty: 'normal',
    aiCount: 3,
    ruleset: 'terra-incognita',
    peaceful: true,
    fixedOpponents: ['egypt', 'france', 'nubia'],
  },
  {
    id: 'solo_five_empires',
    name: '五帝爭霸：史詩大世界',
    enName: 'Clash of Five Empires',
    desc: 'Terra Incognita 完整 5 人局！4 塊核心板塊、5 座堡壘、4 名強大 AI 對手，體驗最完整的帝國史詩。',
    difficulty: 'hard',
    aiCount: 4,
    ruleset: 'terra-incognita',
    apMode: false,
  },
];
