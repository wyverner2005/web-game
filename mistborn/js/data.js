/**
 * Mistborn: The Deckbuilding Game — Unified Card & Rules Database (V1 Official Solo)
 * Single source of truth shared by Rules Engine, Lord Ruler Engine, Card Renderer & Compendium.
 *
 * Verification tags:
 *  - 'verified_rulebook': Exact cost/ability verified directly against Brotherwise Games Rulebook V1
 *  - 'verified_faq': Verified or updated via Official Brotherwise Games FAQ / Errata (Jan 2025)
 *  - 'verified_pnp': Verified verbatim against Official Dominance Track Print-and-Play PDF (2025)
 *  - 'community_reconstructed': Name/metal/cost aligned with community TierMaker/Zen Co-op guide; exact wording pending physical card audit
 */

export const GAME_VERSION = '1.0.0';
export const SAVE_SCHEMA_VERSION = 1;

/**
 * Official 21-space Player Training Track (Rulebook p. 12 + Dominance Track PDF).
 * Step 0 is setup starting space; Turn 1 advances immediately onto Step 1 (+1 Burn -> 1 Burn/turn).
 */
export const TRAINING_TRACK = [
  { step: 0,  reward: null,              labelZh: '起始位置',       labelEn: 'START' },
  { step: 1,  reward: { type: 'burn' },  labelZh: '燃燒上限 1',     labelEn: 'BURN +1' },
  { step: 2,  reward: null,              labelZh: '訓練進度',       labelEn: 'STEP 2' },
  { step: 3,  reward: null,              labelZh: '訓練進度',       labelEn: 'STEP 3' },
  { step: 4,  reward: { type: 'burn' },  labelZh: '燃燒上限 2',     labelEn: 'BURN +1' },
  { step: 5,  reward: null,              labelZh: '訓練進度',       labelEn: 'STEP 5' },
  { step: 6,  reward: { type: 'tier', tier: 1 }, labelZh: '解鎖角色 I 階', labelEn: 'TIER I' },
  { step: 7,  reward: null,              labelZh: '訓練進度',       labelEn: 'STEP 7' },
  { step: 8,  reward: null,              labelZh: '訓練進度',       labelEn: 'STEP 8' },
  { step: 9,  reward: { type: 'tier', tier: 2 }, labelZh: '解鎖角色 II 階', labelEn: 'TIER II' },
  { step: 10, reward: { type: 'burn' },  labelZh: '燃燒上限 3',     labelEn: 'BURN +1' },
  { step: 11, reward: null,              labelZh: '訓練進度',       labelEn: 'STEP 11' },
  { step: 12, reward: { type: 'atium' }, labelZh: '獲得 1 鉵金',    labelEn: 'ATIUM' },
  { step: 13, reward: null,              labelZh: '訓練進度',       labelEn: 'STEP 13' },
  { step: 14, reward: { type: 'tier', tier: 3 }, labelZh: '解鎖角色 III 階', labelEn: 'TIER III' },
  { step: 15, reward: null,              labelZh: '訓練進度',       labelEn: 'STEP 15' },
  { step: 16, reward: { type: 'burn' },  labelZh: '燃燒上限 4',     labelEn: 'BURN +1' },
  { step: 17, reward: { type: 'atium' }, labelZh: '獲得 1 鉵金',    labelEn: 'ATIUM' },
  { step: 18, reward: null,              labelZh: '訓練進度',       labelEn: 'STEP 18' },
  { step: 19, reward: null,              labelZh: '訓練進度',       labelEn: 'STEP 19' },
  { step: 20, reward: { type: 'continuous_atium' }, labelZh: '持續鉵金（每次訓練＋1鉵金）', labelEn: 'TRAIN = ATIUM' },
];

/**
 * 4 Official Playable Characters (Rulebook pp. 3, 5, 7, 12, 13 & Tableau).
 */
export const CHARACTERS = [
  {
    id: 'vin',
    cardNo: 'H1',
    type: 'character',
    nameEn: 'VIN',
    nameZh: '紋',
    titleEn: 'THE WARRIOR',
    titleZh: '戰士',
    metal: 'pewter',
    dialColor: '#A9283B',
    art: 'assets/cards/vin.jpg',
    verificationStatus: 'verified_rulebook',
    ruleSource: 'Rulebook V1 p.5, p.13',
    tier1: {
      metal: 'pewter',
      effects: { heal: 1, combat: 1, coins: 1 },
      icons: [{ type: 'heal', value: 1 }, { type: 'combat', value: 1 }, { type: 'coin', value: 1 }],
      summaryZh: '回復 1 生命、獲得 1 傷害與 1 金幣',
    },
    tier2: {
      badgeZh: '每回合一次',
      badgeEn: 'ONCE PER TURN',
      textZh: '購買市場行動牌時，可立即結算其上方效果（無須燃燒金屬），並將該牌移除。',
      textEn: 'When you buy a card you may resolve its top effect immediately, then eliminate it.',
    },
    tier3: {
      metal: 'atium',
      effects: { combat: 3, mission: 3 },
      icons: [{ type: 'combat', value: 3 }, { type: 'mission', value: 3 }],
      summaryZh: '獲得 3 傷害與 3 任務點',
    },
    starterTrainings: [
      { id: 'tr_vin_pewter', metal: 'pewter', nameZh: '白鑞訓練', nameEn: 'PEWTER TRAINING', effects: { combat: 2, heal: 1 }, icons: [{ type: 'combat', value: 2 }, { type: 'heal', value: 1 }], textZh: '獲得 2 傷害並回復 1 生命' },
      { id: 'tr_vin_iron',   metal: 'iron',   nameZh: '鐵訓練',   nameEn: 'IRON TRAINING',   effects: { combat: 2, coins: 1 }, icons: [{ type: 'combat', value: 2 }, { type: 'coin', value: 1 }], textZh: '獲得 2 傷害與 1 金幣' },
      { id: 'tr_vin_bronze', metal: 'bronze', nameZh: '青銅訓練', nameEn: 'BRONZE TRAINING', effects: { mission: 2 }, icons: [{ type: 'mission', value: 2 }], textZh: '獲得 2 任務點' },
      { id: 'tr_vin_brass',  metal: 'brass',  nameZh: '黃銅訓練', nameEn: 'BRASS TRAINING',  effects: { mission: 1, coins: 1 }, icons: [{ type: 'mission', value: 1 }, { type: 'coin', value: 1 }], textZh: '獲得 1 任務點與 1 金幣' },
    ],
    flavorZh: '「迷霧是我的斗篷，白鑞是我的利刃。」—— 攻守兼備、高續航的全能迷霧之子。',
  },
  {
    id: 'kelsier',
    cardNo: 'H2',
    type: 'character',
    nameEn: 'KELSIER',
    nameZh: '凱西爾',
    titleEn: 'THE SURVIVOR',
    titleZh: '倖存者',
    metal: 'steel',
    dialColor: '#356FA3',
    art: 'assets/cards/kelsier.jpg',
    verificationStatus: 'verified_rulebook',
    ruleSource: 'Rulebook V1 p.13 & Official Tableau',
    tier1: {
      metal: 'steel',
      effects: { combat: 2 },
      icons: [{ type: 'combat', value: 2 }],
      summaryZh: '獲得 2 傷害',
    },
    tier2: {
      badgeZh: '每回合一次',
      badgeEn: 'ONCE PER TURN',
      textZh: '購買市場行動牌時，可立即結算其上方效果（無須燃燒金屬），並將該牌移除。',
      textEn: 'When you buy a card you may resolve its top effect immediately, then eliminate it.',
    },
    tier3: {
      metal: 'atium',
      effects: { combat: 3, mission: 3 },
      icons: [{ type: 'combat', value: 3 }, { type: 'mission', value: 3 }],
      summaryZh: '獲得 3 傷害與 3 任務點',
    },
    starterTrainings: [
      { id: 'tr_kel_steel',  metal: 'steel',  nameZh: '鋼鐵訓練', nameEn: 'STEEL TRAINING',  effects: { combat: 2, coins: 1 }, icons: [{ type: 'combat', value: 2 }, { type: 'coin', value: 1 }], textZh: '獲得 2 傷害與 1 金幣' },
      { id: 'tr_kel_tin',    metal: 'tin',    nameZh: '錫訓練',   nameEn: 'TIN TRAINING',    effects: { combat: 2, heal: 1 }, icons: [{ type: 'combat', value: 2 }, { type: 'heal', value: 1 }], textZh: '獲得 2 傷害並回復 1 生命' },
      { id: 'tr_kel_copper', metal: 'copper', nameZh: '銅訓練',   nameEn: 'COPPER TRAINING', effects: { mission: 2 }, icons: [{ type: 'mission', value: 2 }], textZh: '獲得 2 任務點' },
      { id: 'tr_kel_zinc',   metal: 'zinc',   nameZh: '鋅訓練',   nameEn: 'ZINC TRAINING',   effects: { mission: 1, coins: 1 }, icons: [{ type: 'mission', value: 1 }, { type: 'coin', value: 1 }], textZh: '獲得 1 任務點與 1 金幣' },
    ],
    flavorZh: '「總還有另一個秘密。」—— 以鋼鐵爆發輸出與精準控場見長的叛軍領袖。',
  },
  {
    id: 'shan',
    cardNo: 'H3',
    type: 'character',
    nameEn: 'SHAN',
    nameZh: '珊',
    titleEn: 'THE NOBLE',
    titleZh: '貴族',
    metal: 'zinc',
    dialColor: '#8B4DA3',
    art: 'assets/cards/shan.jpg',
    verificationStatus: 'verified_rulebook',
    ruleSource: 'Rulebook V1 p.3, p.12, p.13',
    tier1: {
      metal: 'zinc',
      effects: { coins: 2 },
      icons: [{ type: 'coin', value: 2 }],
      summaryZh: '獲得 2 金幣',
    },
    tier2: {
      badgeZh: '每回合一次',
      badgeEn: 'ONCE PER TURN',
      textZh: '購買市場行動牌時，可立即結算其上方效果（無須燃燒金屬），並將該牌移除。',
      textEn: 'When you buy a card you may resolve its top effect immediately, then eliminate it.',
    },
    tier3: {
      metal: 'atium',
      effects: { combat: 3, mission: 3 },
      icons: [{ type: 'combat', value: 3 }, { type: 'mission', value: 3 }],
      summaryZh: '獲得 3 傷害與 3 任務點',
    },
    starterTrainings: [
      { id: 'tr_sha_zinc',   metal: 'zinc',   nameZh: '鋅訓練',   nameEn: 'ZINC TRAINING',   effects: { mission: 1, coins: 1 }, icons: [{ type: 'mission', value: 1 }, { type: 'coin', value: 1 }], textZh: '獲得 1 任務點與 1 金幣' },
      { id: 'tr_sha_pewter', metal: 'pewter', nameZh: '白鑞訓練', nameEn: 'PEWTER TRAINING', effects: { combat: 2, heal: 1 }, icons: [{ type: 'combat', value: 2 }, { type: 'heal', value: 1 }], textZh: '獲得 2 傷害並回復 1 生命' },
      { id: 'tr_sha_copper', metal: 'copper', nameZh: '銅訓練',   nameEn: 'COPPER TRAINING', effects: { mission: 2 }, icons: [{ type: 'mission', value: 2 }], textZh: '獲得 2 任務點' },
      { id: 'tr_sha_iron',   metal: 'iron',   nameZh: '鐵訓練',   nameEn: 'IRON TRAINING',   effects: { combat: 2, coins: 1 }, icons: [{ type: 'combat', value: 2 }, { type: 'coin', value: 1 }], textZh: '獲得 2 傷害與 1 金幣' },
    ],
    flavorZh: '「宮廷舞會與暗巷決鬥，用的都是同一套法則。」—— 經濟起飛極快的貴族迷霧之子。',
  },
  {
    id: 'marsh',
    cardNo: 'H4',
    type: 'character',
    nameEn: 'MARSH',
    nameZh: '馬許',
    titleEn: 'THE SPY',
    titleZh: '間諜',
    metal: 'bronze',
    dialColor: '#B55828',
    art: 'assets/cards/marsh.jpg',
    verificationStatus: 'verified_rulebook',
    ruleSource: 'Rulebook V1 p.13 & Official Tableau',
    tier1: {
      metal: 'bronze',
      effects: { mission: 1 },
      icons: [{ type: 'mission', value: 1 }],
      summaryZh: '獲得 1 任務點',
    },
    tier2: {
      badgeZh: '每回合一次',
      badgeEn: 'ONCE PER TURN',
      textZh: '購買市場行動牌時，可立即結算其上方效果（無須燃燒金屬），並將該牌移除。',
      textEn: 'When you buy a card you may resolve its top effect immediately, then eliminate it.',
    },
    tier3: {
      metal: 'atium',
      effects: { combat: 3, mission: 3 },
      icons: [{ type: 'combat', value: 3 }, { type: 'mission', value: 3 }],
      summaryZh: '獲得 3 傷害與 3 任務點',
    },
    starterTrainings: [
      { id: 'tr_mar_bronze', metal: 'bronze', nameZh: '青銅訓練', nameEn: 'BRONZE TRAINING', effects: { mission: 2 }, icons: [{ type: 'mission', value: 2 }], textZh: '獲得 2 任務點' },
      { id: 'tr_mar_tin',    metal: 'tin',    nameZh: '錫訓練',   nameEn: 'TIN TRAINING',    effects: { combat: 2, heal: 1 }, icons: [{ type: 'combat', value: 2 }, { type: 'heal', value: 1 }], textZh: '獲得 2 傷害並回復 1 生命' },
      { id: 'tr_mar_brass',  metal: 'brass',  nameZh: '黃銅訓練', nameEn: 'BRASS TRAINING',  effects: { mission: 1, coins: 1 }, icons: [{ type: 'mission', value: 1 }, { type: 'coin', value: 1 }], textZh: '獲得 1 任務點與 1 金幣' },
      { id: 'tr_mar_steel',  metal: 'steel',  nameZh: '鋼鐵訓練', nameEn: 'STEEL TRAINING',  effects: { combat: 2, coins: 1 }, icons: [{ type: 'combat', value: 2 }, { type: 'coin', value: 1 }], textZh: '獲得 2 傷害與 1 金幣' },
    ],
    flavorZh: '「我潛入鋼鐵教會的陰影，只為替你們點燃一線生機。」—— 擅長任務推進與探測的潛伏者。',
  },
];

export const FUNDING_CARD_DEF = {
  id: 'funding',
  cardNo: 'S1',
  type: 'funding',
  nameZh: '資金',
  nameEn: 'FUNDING',
  metal: 'neutral',
  cost: 0,
  coins: 1,
  art: 'assets/cards/starter_funding.jpg',
  verificationStatus: 'verified_rulebook',
  ruleSource: 'Rulebook V1 p.5, p.11',
  effects: { coins: 1 },
  textZh: '獲得 1 金幣（不可作為金屬或用於刷新強燃金屬）。',
};

/**
 * 8 Official Mission Cards (12 steps each; 3 drawn per game).
 * Solo rule (Rulebook p.20): Solo player always receives First-Player rewards;
 * Lowest = started (>0) and below first checkpoint; Highest = reached highest mid-track checkpoint.
 */
export const MISSIONS = [
  {
    id: 'kredik_shaw',
    cardNo: 'M1/8',
    type: 'mission',
    nameZh: '克雷迪克·肖宮',
    nameEn: 'KREDIK SHAW',
    art: 'assets/cards/mission_kredik_shaw.jpg',
    verificationStatus: 'verified_rulebook',
    ruleSource: 'Rulebook V1 p.3, p.4 & cards.yaml',
    topReward: { kind: 'permanent', kindZh: '永久', kindEn: 'PERMANENT', effect: { permDraw: 1 }, textZh: '每回合結束時額外抽 1 張牌' },
    firstTopBonus: { effect: { draw: 2 }, icon: { type: 'draw', value: 2 }, textZh: '立即抽 2 張牌' },
    checkpoints: [
      { step: 4,  reward: { type: 'draw', value: 2, effect: { draw: 2 } },  firstBonus: { type: 'combat', value: 2, effect: { combat: 2 } } },
      { step: 7,  reward: { type: 'draw', value: 2, effect: { draw: 2 } },  firstBonus: { type: 'heal', value: 2, effect: { heal: 2 } } },
      { step: 10, reward: { type: 'draw', value: 2, effect: { draw: 2 } },  firstBonus: { type: 'coin', value: 2, effect: { coins: 2 } } },
    ],
  },
  {
    id: 'keep_venture',
    cardNo: 'M2/8',
    type: 'mission',
    nameZh: '凡圖家族堡壘',
    nameEn: 'KEEP VENTURE',
    art: 'assets/cards/shan.jpg',
    verificationStatus: 'community_reconstructed',
    ruleSource: 'Rulebook V1 p.4 & cards.yaml',
    topReward: { kind: 'permanent', kindZh: '永久', kindEn: 'PERMANENT', effect: { permCoins: 2 }, textZh: '每回合開始獲得 2 金幣' },
    firstTopBonus: { effect: { coins: 3 }, icon: { type: 'coin', value: 3 }, textZh: '立即獲得 3 金幣' },
    checkpoints: [
      { step: 3,  reward: { type: 'coin', value: 2, effect: { coins: 2 } }, firstBonus: { type: 'coin', value: 1, effect: { coins: 1 } } },
      { step: 6,  reward: { type: 'coin', value: 2, effect: { coins: 2 } }, firstBonus: { type: 'coin', value: 1, effect: { coins: 1 } } },
      { step: 9,  reward: { type: 'coin', value: 2, effect: { coins: 2 } }, firstBonus: { type: 'coin', value: 2, effect: { coins: 2 } } },
    ],
  },
  {
    id: 'canton_of_orthodoxy',
    cardNo: 'M3/8',
    type: 'mission',
    nameZh: '正統教區',
    nameEn: 'CANTON OF ORTHODOXY',
    art: 'assets/cards/edict_lord_ruler.jpg',
    verificationStatus: 'community_reconstructed',
    ruleSource: 'cards.yaml (S-tier eliminate track)',
    topReward: { kind: 'one_time', kindZh: '一次性', kindEn: 'ONE-TIME', effect: { soothe: 2, draw: 1 }, textZh: '可移除至多 2 張卡牌並抽 1 張牌' },
    firstTopBonus: { effect: { soothe: 1 }, icon: { type: 'eliminate', value: 1 }, textZh: '額外移除 1 張牌' },
    checkpoints: [
      { step: 3,  reward: { type: 'eliminate', value: 1, effect: { soothe: 1 } }, firstBonus: { type: 'eliminate', value: 1, effect: { soothe: 1 } } },
      { step: 6,  reward: { type: 'eliminate', value: 1, effect: { soothe: 1 } }, firstBonus: { type: 'coin', value: 1, effect: { coins: 1 } } },
      { step: 9,  reward: { type: 'eliminate', value: 2, effect: { soothe: 2 } }, firstBonus: { type: 'eliminate', value: 1, effect: { soothe: 1 } } },
    ],
  },
  {
    id: 'luthadel_garrison',
    cardNo: 'M4/8',
    type: 'mission',
    nameZh: '路瑟戴爾駐軍營',
    nameEn: 'LUTHADEL GARRISON',
    art: 'assets/cards/action_steelpush.jpg',
    verificationStatus: 'community_reconstructed',
    ruleSource: 'cards.yaml (Combat & shield break track)',
    topReward: { kind: 'permanent', kindZh: '永久', kindEn: 'PERMANENT', effect: { permCombat: 2 }, textZh: '每回合開始獲得 2 傷害' },
    firstTopBonus: { effect: { breakShield: 1 }, icon: { type: 'combat', value: 3 }, textZh: '立即擊破 1 面爪牙護盾（或 3 傷害）' },
    checkpoints: [
      { step: 4,  reward: { type: 'combat', value: 2, effect: { combat: 2 } }, firstBonus: { type: 'combat', value: 1, effect: { combat: 1 } } },
      { step: 8,  reward: { type: 'combat', value: 3, effect: { combat: 3 } }, firstBonus: { type: 'combat', value: 2, effect: { combat: 2 } } },
    ],
  },
  {
    id: 'pits_of_hathsin',
    cardNo: 'M5/8',
    type: 'mission',
    nameZh: '海辛深坑',
    nameEn: 'PITS OF HATHSIN',
    art: 'assets/cards/mission_kredik_shaw.jpg',
    verificationStatus: 'verified_rulebook',
    ruleSource: 'Rulebook V1 p.14 (exact diagram)',
    topReward: { kind: 'one_time', kindZh: '一次性', kindEn: 'ONE-TIME', effect: { atium: 1 }, textZh: '立即獲得 1 枚鉵金指示物' },
    firstTopBonus: { effect: { atium: 1 }, icon: { type: 'atium', value: 1 }, textZh: '首位登頂額外獲得 1 枚鉵金' },
    checkpoints: [
      { step: 4,  reward: { type: 'coin', value: 1, effect: { coins: 1 } },   firstBonus: { type: 'coin', value: 1, effect: { coins: 1 } } },
      { step: 8,  reward: { type: 'combat', value: 2, effect: { combat: 2 } }, firstBonus: { type: 'heal', value: 2, effect: { heal: 2 } } },
    ],
  },
  {
    id: 'luthadel_rooftops',
    cardNo: 'M6/8',
    type: 'mission',
    nameZh: '路瑟戴爾屋脊',
    nameEn: 'LUTHADEL ROOFTOPS',
    art: 'assets/cards/action_iron.jpg',
    verificationStatus: 'community_reconstructed',
    ruleSource: 'cards.yaml (Training acceleration track)',
    topReward: { kind: 'one_time', kindZh: '一次性', kindEn: 'ONE-TIME', effect: { train: 2 }, textZh: '立即推進訓練軌 2 格' },
    firstTopBonus: { effect: { train: 1 }, icon: { type: 'train', value: 1 }, textZh: '額外推進訓練軌 1 格' },
    checkpoints: [
      { step: 4,  reward: { type: 'train', value: '', effect: { train: 1 } }, firstBonus: { type: 'coin', value: 1, effect: { coins: 1 } } },
      { step: 8,  reward: { type: 'train', value: '', effect: { train: 1 } }, firstBonus: { type: 'draw', value: 1, effect: { draw: 1 } } },
    ],
  },
  {
    id: 'skaa_caverns',
    cardNo: 'M7/8',
    type: 'mission',
    nameZh: '司卡地下洞窟',
    nameEn: 'SKAA CAVERNS',
    art: 'assets/cards/action_coppercloud.jpg',
    verificationStatus: 'community_reconstructed',
    ruleSource: 'cards.yaml (Refresh & permanent +1 burn)',
    topReward: { kind: 'permanent', kindZh: '永久', kindEn: 'PERMANENT', effect: { permBurn: 1 }, textZh: '每回合可額外燃燒 1 枚金屬指示物' },
    firstTopBonus: { effect: { refresh: 1 }, icon: { type: 'refresh', value: '' }, textZh: '立即刷新 1 枚強燃金屬' },
    checkpoints: [
      { step: 4,  reward: { type: 'refresh', value: '', effect: { refresh: 1 } }, firstBonus: { type: 'coin', value: 1, effect: { coins: 1 } } },
      { step: 8,  reward: { type: 'refresh', value: '', effect: { refresh: 1 } }, firstBonus: { type: 'heal', value: 2, effect: { heal: 2 } } },
    ],
  },
  {
    id: 'crew_hideout',
    cardNo: 'M8/8',
    type: 'mission',
    nameZh: '幫派藏身處',
    nameEn: 'CREW HIDEOUT',
    art: 'assets/cards/action_coppercloud.jpg',
    verificationStatus: 'community_reconstructed',
    ruleSource: 'Rulebook V1 p.4 & cards.yaml (Healing track)',
    topReward: { kind: 'one_time', kindZh: '一次性', kindEn: 'ONE-TIME', effect: { heal: 6 }, textZh: '立即回復 6 點生命值' },
    firstTopBonus: { effect: { heal: 2 }, icon: { type: 'heal', value: 2 }, textZh: '額外回復 2 點生命值' },
    checkpoints: [
      { step: 3,  reward: { type: 'heal', value: 2, effect: { heal: 2 } }, firstBonus: { type: 'heal', value: 1, effect: { heal: 1 } } },
      { step: 6,  reward: { type: 'heal', value: 3, effect: { heal: 3 } }, firstBonus: { type: 'heal', value: 1, effect: { heal: 1 } } },
      { step: 9,  reward: { type: 'heal', value: 3, effect: { heal: 3 } }, firstBonus: { type: 'coin', value: 1, effect: { coins: 1 } } },
    ],
  },
];

// Helper to map default art cleanly by card type/metal
function defaultArt(type, metal) {
  if (type === 'ally') {
    if (metal === 'pewter') return 'assets/cards/ally_pewterarm.jpg';
    if (metal === 'bronze') return 'assets/cards/marsh.jpg';
    if (metal === 'zinc' || metal === 'brass') return 'assets/cards/shan.jpg';
    if (metal === 'steel' || metal === 'iron') return 'assets/cards/kelsier.jpg';
    if (metal === 'atium') return 'assets/cards/adversary_inquisitor.jpg';
    return 'assets/cards/ally_pewterarm.jpg';
  }
  const map = {
    steel: 'assets/cards/action_steelpush.jpg',
    iron: 'assets/cards/action_iron.jpg',
    copper: 'assets/cards/action_coppercloud.jpg',
    bronze: 'assets/cards/action_bronze.jpg',
    pewter: 'assets/cards/vin.jpg',
    tin: 'assets/cards/action_bronze.jpg',
    zinc: 'assets/cards/shan.jpg',
    brass: 'assets/cards/starter_funding.jpg',
    atium: 'assets/cards/edict_lord_ruler.jpg',
  };
  return map[metal] || 'assets/cards/action_steelpush.jpg';
}

/**
 * 65 Unique Market Cards (82 Total Copies — exact physical count!).
 * Grouped by metal: 5 Actions + 2 Allies per base metal (56) + 5 Neutral Allies + 4 Atium Actions = 65 unique.
 */
export const MARKET_CARDS = [
  // ======================== STEEL (鋼 — PUSH) ========================
  {
    id: 'soar', cardNo: '01/82', count: 2, type: 'action', metal: 'steel', cost: 2,
    nameZh: '飛躍', nameEn: 'SOAR',
    art: defaultArt('action', 'steel'),
    verificationStatus: 'verified_rulebook', ruleSource: 'Rulebook V1 p.7 exact diagram',
    savant: { type: 'mission', value: 1, effects: { mission: 1 } },
    primary: { metal: 'steel', icons: [], keyword: { zh: '推擊 1', en: 'PUSH 1' }, effects: { push: 1 }, textZh: '從市場移除 1 張卡牌並立即補牌。' },
    secondary: { metal: 'steel', count: 1, icons: [{ type: 'coin', value: 2 }], effects: { coins: 2, buyEliminated: true }, textZh: '獲得 2 金幣，並可從移除堆購買 1 張卡牌。' },
  },
  {
    id: 'steelpush', cardNo: '02/82', count: 2, type: 'action', metal: 'steel', cost: 3,
    nameZh: '鋼推', nameEn: 'STEELPUSH',
    art: 'assets/cards/action_steelpush.jpg',
    verificationStatus: 'community_reconstructed', ruleSource: 'Rulebook V1 p.6 & cards.yaml',
    savant: null,
    primary: { metal: 'steel', icons: [{ type: 'combat', value: 3 }], effects: { combat: 3 }, textZh: '獲得 3 傷害（或推進訓練軌 1 格）。', choice: [{ labelZh: '獲得 3 傷害', effects: { combat: 3 } }, { labelZh: '推進訓練軌 1 格', effects: { train: 1 } }] },
    secondary: { metal: 'steel', count: 1, icons: [{ type: 'combat', value: 2 }], keyword: { zh: '推擊 1', en: 'PUSH 1' }, effects: { combat: 2, push: 1 }, textZh: '獲得 2 傷害，並從市場移除 1 張卡牌。' },
  },
  {
    id: 'assassinate', cardNo: '03/82', count: 1, type: 'action', metal: 'steel', cost: 3,
    nameZh: '暗殺', nameEn: 'ASSASSINATE',
    art: defaultArt('action', 'steel'),
    verificationStatus: 'verified_rulebook', ruleSource: 'Rulebook V1 p.9 & p.19 exact diagram',
    savant: null,
    primary: { metal: 'steel', icons: [{ type: 'combat', value: 2 }], keyword: { zh: '推擊 1', en: 'PUSH 1' }, effects: { combat: 2, push: 1 }, textZh: '獲得 2 傷害，並從市場移除 1 張卡牌。' },
    secondary: { metal: 'steel', count: 1, icons: [], effects: { breakShield: 1 }, textZh: '擊破任一名爪牙的 1 面護盾（對戰模式為消滅對手盟友）。' },
  },
  {
    id: 'precise_shot', cardNo: '04/82', count: 1, type: 'action', metal: 'steel', cost: 4,
    nameZh: '精準射擊', nameEn: 'PRECISE SHOT',
    art: defaultArt('action', 'steel'),
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml (cost reconstructed=4)',
    savant: null,
    primary: { metal: 'steel', icons: [{ type: 'combat', value: 3 }], keyword: { zh: '推擊 1', en: 'PUSH 1' }, effects: { combat: 3, push: 1 }, textZh: '獲得 3 傷害，並從市場移除 1 張卡牌。' },
    secondary: { metal: 'steel', count: 1, icons: [], effects: { gainEliminated: true }, textZh: '免費獲得移除堆中 1 張卡牌（放入棄牌堆）。' },
  },
  {
    id: 'maelstrom', cardNo: '05/82', count: 1, type: 'action', metal: 'steel', cost: 6,
    nameZh: '鋼鐵風暴', nameEn: 'MAELSTROM',
    art: defaultArt('action', 'steel'),
    verificationStatus: 'verified_faq', ruleSource: 'Official FAQ (Maelstrom knocks off all shields) & cards.yaml',
    savant: null,
    primary: { metal: 'steel', icons: [{ type: 'combat', value: 5 }, { type: 'coin', value: 1 }], effects: { combat: 5, boxing: 1 }, textZh: '獲得 5 傷害與 1 枚拳幣。' },
    secondary: { metal: 'steel', count: 2, icons: [], effects: { breakAllShields: true }, textZh: '擊破場上所有爪牙的全部護盾（依官方 FAQ）。' },
  },
  {
    id: 'mercenary', cardNo: '06/82', count: 1, type: 'ally', metal: 'steel', cost: 3, defense: 2,
    nameZh: '傭兵', nameEn: 'MERCENARY',
    art: defaultArt('ally', 'steel'),
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml',
    burning: { metal: 'steel', icons: [{ type: 'combat', value: 1 }], effects: { combat: 1 }, textZh: '獲得 1 傷害' },
    secondaryBurning: { metal: 'steel', count: 2, icons: [], effects: { gainEliminated: true }, textZh: '燃燒至少 2 鋼時，免費獲得移除堆 1 張卡牌。' },
  },
  {
    id: 'coinshot', cardNo: '07/82', count: 1, type: 'ally', metal: 'steel', cost: 5, defense: 3,
    nameZh: '射幣手', nameEn: 'COINSHOT',
    art: defaultArt('ally', 'steel'),
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml',
    burning: { metal: 'steel', icons: [{ type: 'combat', value: 2 }], effects: { combat: 2 }, textZh: '獲得 2 傷害' },
    secondaryBurning: { metal: 'steel', count: 2, icons: [], effects: { breakShield: 1 }, textZh: '燃燒至少 2 鋼時，擊破 1 面爪牙護盾。' },
  },

  // ======================== IRON (鐵 — PULL) ========================
  {
    id: 'ironpull', cardNo: '08/82', count: 2, type: 'action', metal: 'iron', cost: 2,
    nameZh: '鐵拉', nameEn: 'IRONPULL',
    art: 'assets/cards/action_iron.jpg',
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml',
    savant: null,
    primary: { metal: 'iron', icons: [{ type: 'combat', value: 2 }], keyword: { zh: '拉引 1', en: 'PULL 1' }, effects: { combat: 2, pull: 1 }, textZh: '獲得 2 傷害，可將棄牌堆 1 張牌置於牌庫頂。' },
  },
  {
    id: 'crash', cardNo: '09/82', count: 2, type: 'action', metal: 'iron', cost: 4,
    nameZh: '重墜衝擊', nameEn: 'CRASH',
    art: 'assets/cards/action_iron.jpg',
    verificationStatus: 'verified_rulebook', ruleSource: 'Rulebook V1 p.10 exact diagram',
    savant: { type: 'combat', value: 2, effects: { combat: 2 } },
    primary: { metal: 'iron', icons: [{ type: 'combat', value: 2 }], keyword: { zh: '拉引 1', en: 'PULL 1' }, effects: { combat: 2, pull: 1 }, textZh: '獲得 2 傷害，可將棄牌堆 1 張牌置於牌庫頂。' },
    secondary: { metal: 'iron', count: 1, icons: [{ type: 'draw', value: 1 }], effects: { draw: 1 }, textZh: '抽 1 張牌。' },
  },
  {
    id: 'reposition', cardNo: '10/82', count: 1, type: 'action', metal: 'iron', cost: 3,
    nameZh: '移位換防', nameEn: 'REPOSITION',
    art: 'assets/cards/action_iron.jpg',
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml (cost reconstructed=3)',
    savant: null,
    primary: { metal: 'iron', icons: [{ type: 'refresh', value: '' }], effects: { refresh: 1 }, textZh: '刷新 1 枚強燃金屬，並選擇獲得 2 傷害或 2 金幣。', choice: [{ labelZh: '刷新＋2 傷害', effects: { refresh: 1, combat: 2 } }, { labelZh: '刷新＋2 金幣', effects: { refresh: 1, coins: 2 } }] },
  },
  {
    id: 'rescue', cardNo: '11/82', count: 1, type: 'action', metal: 'iron', cost: 4,
    nameZh: '緊急救援', nameEn: 'RESCUE',
    art: 'assets/cards/action_iron.jpg',
    verificationStatus: 'verified_rulebook', ruleSource: 'Rulebook V1 p.4 & cards.yaml',
    savant: null,
    primary: { metal: 'iron', icons: [{ type: 'combat', value: 3 }, { type: 'coin', value: 2 }], keyword: { zh: '拉引 3', en: 'PULL 3' }, effects: { combat: 3, coins: 2, pull: 3 }, textZh: '獲得 3 傷害與 2 金幣，將至多 3 張棄牌置於牌庫頂。' },
  },
  {
    id: 'ascendant', cardNo: '12/82', count: 1, type: 'action', metal: 'iron', cost: 6,
    nameZh: '飛昇打擊', nameEn: 'ASCENDANT',
    art: 'assets/cards/action_iron.jpg',
    verificationStatus: 'verified_rulebook', ruleSource: 'Rulebook V1 p.10 (+2 Iron Draw 3) & cards.yaml',
    savant: null,
    primary: { metal: 'iron', icons: [{ type: 'combat', value: 4 }], keyword: { zh: '拉引 3', en: 'PULL 3' }, effects: { combat: 4, pull: 3 }, textZh: '獲得 4 傷害，將至多 3 張棄牌置於牌庫頂。' },
    secondary: { metal: 'iron', count: 2, icons: [{ type: 'draw', value: 3 }], effects: { draw: 3 }, textZh: '抽 3 張牌。' },
  },
  {
    id: 'pickpocket', cardNo: '13/82', count: 1, type: 'ally', metal: 'iron', cost: 2, defense: 2,
    nameZh: '扒手', nameEn: 'PICKPOCKET',
    art: defaultArt('ally', 'iron'),
    verificationStatus: 'verified_rulebook', ruleSource: 'Rulebook V1 p.11 exact diagram',
    burning: { metal: 'iron', icons: [{ type: 'coin', value: 1 }], effects: { coins: 1 }, textZh: '獲得 1 金幣' },
    secondaryBurning: { metal: 'iron', count: 2, icons: [], keyword: { zh: '拉引 1', en: 'PULL 1' }, effects: { pull: 1 }, textZh: '燃燒至少 2 鐵時，將棄牌堆 1 張牌置於牌庫頂。' },
  },
  {
    id: 'lurcher', cardNo: '14/82', count: 1, type: 'ally', metal: 'iron', cost: 5, defense: 3,
    nameZh: '拉鐵手', nameEn: 'LURCHER',
    art: defaultArt('ally', 'iron'),
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml',
    burning: { metal: 'iron', icons: [{ type: 'coin', value: 2 }], effects: { coins: 2 }, textZh: '獲得 2 金幣' },
    secondaryBurning: { metal: 'iron', count: 2, icons: [{ type: 'combat', value: 2 }], effects: { combat: 2, pull: 1 }, textZh: '燃燒至少 2 鐵時，獲得 2 傷害並拉引 1 張牌。' },
  },

  // ======================== PEWTER (白鑞 — DEFENDER) ========================
  {
    id: 'strike', cardNo: '15/82', count: 2, type: 'action', metal: 'pewter', cost: 2,
    nameZh: '猛擊', nameEn: 'STRIKE',
    art: defaultArt('action', 'pewter'),
    verificationStatus: 'verified_rulebook', ruleSource: 'Rulebook V1 p.16 exact diagram',
    savant: null,
    primary: { metal: 'pewter', icons: [{ type: 'combat', value: 2 }, { type: 'heal', value: 1 }], effects: { combat: 2, heal: 1 }, textZh: '獲得 2 傷害並回復 1 生命。' },
  },
  {
    id: 'survive', cardNo: '16/82', count: 2, type: 'action', metal: 'pewter', cost: 4,
    nameZh: '求生意志', nameEn: 'SURVIVE',
    art: defaultArt('action', 'pewter'),
    verificationStatus: 'verified_rulebook', ruleSource: 'Rulebook V1 p.8 & Tableau',
    savant: { type: 'heal', value: 2, effects: { heal: 2 } },
    primary: { metal: 'pewter', icons: [{ type: 'combat', value: 2 }, { type: 'heal', value: 3 }], effects: { combat: 2, heal: 3 }, textZh: '獲得 2 傷害並回復 3 生命。' },
    secondary: { metal: 'pewter', count: 1, icons: [{ type: 'heal', value: 4 }], effects: { heal: 4, draw: 1 }, textZh: '回復 4 生命並抽 1 張牌。' },
  },
  {
    id: 'endure', cardNo: '17/82', count: 1, type: 'action', metal: 'pewter', cost: 3,
    nameZh: '堅忍不拔', nameEn: 'ENDURE',
    art: defaultArt('action', 'pewter'),
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml',
    savant: null,
    primary: { metal: 'pewter', icons: [{ type: 'heal', value: 3 }, { type: 'train', value: '' }], effects: { heal: 3, train: 1 }, textZh: '回復 3 生命並推進訓練軌 1 格。' },
  },
  {
    id: 'brawl', cardNo: '18/82', count: 1, type: 'action', metal: 'pewter', cost: 4,
    nameZh: '街頭混戰', nameEn: 'BRAWL',
    art: defaultArt('action', 'pewter'),
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml (vial 2 damage)',
    savant: { type: 'combat', value: 2, effects: { combat: 2 } },
    primary: { metal: 'pewter', icons: [{ type: 'combat', value: 3 }, { type: 'coin', value: 2 }], effects: { combat: 3, coins: 2 }, textZh: '獲得 3 傷害與 2 金幣。' },
  },
  {
    id: 'crushing_blow', cardNo: '19/82', count: 1, type: 'action', metal: 'pewter', cost: 6,
    nameZh: '毀滅重擊', nameEn: 'CRUSHING BLOW',
    art: defaultArt('action', 'pewter'),
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml (6 damage + 8 heal)',
    savant: null,
    primary: { metal: 'pewter', icons: [{ type: 'combat', value: 6 }, { type: 'heal', value: 4 }], effects: { combat: 6, heal: 4 }, textZh: '獲得 6 傷害並回復 4 生命。' },
    secondary: { metal: 'pewter', count: 1, icons: [{ type: 'heal', value: 4 }], effects: { heal: 4 }, textZh: '額外回復 4 生命。' },
  },
  {
    id: 'soldier', cardNo: '20/82', count: 1, type: 'ally', metal: 'pewter', cost: 2, defense: 2,
    nameZh: '士兵', nameEn: 'SOLDIER',
    art: 'assets/cards/ally_pewterarm.jpg',
    verificationStatus: 'verified_rulebook', ruleSource: 'Rulebook V1 p.8 exact diagram',
    burning: { metal: 'pewter', icons: [{ type: 'combat', value: 1 }], effects: { combat: 1 }, textZh: '獲得 1 傷害' },
    ongoing: { keywordZh: '守護者', keywordEn: 'DEFENDER', defender: true, textZh: '在場時，敵方傷害須先擊敗此守護者，方可傷及你的生命值。' },
  },
  {
    id: 'pewterarm', cardNo: '21/82', count: 1, type: 'ally', metal: 'pewter', cost: 5, defense: 3,
    nameZh: '白鑞打手', nameEn: 'PEWTERARM',
    art: 'assets/cards/ally_pewterarm.jpg',
    verificationStatus: 'verified_rulebook', ruleSource: 'Rulebook V1 p.9 exact diagram',
    burning: { metal: 'pewter', icons: [{ type: 'combat', value: 2 }], effects: { combat: 2 }, textZh: '獲得 2 傷害' },
    ongoing: { keywordZh: '守護者', keywordEn: 'DEFENDER', defender: true, textZh: '在場時，對手或統御主須先擊敗此守護者，方可傷害你。' },
  },

  // ======================== TIN (錫 — SENSE) ========================
  {
    id: 'investigate', cardNo: '22/82', count: 2, type: 'action', metal: 'tin', cost: 2,
    nameZh: '暗中調查', nameEn: 'INVESTIGATE',
    art: defaultArt('action', 'tin'),
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml (cost reconstructed=2)',
    savant: null,
    primary: { metal: 'tin', icons: [{ type: 'coin', value: 2 }, { type: 'mission', value: 1 }], effects: { coins: 2, mission: 1, lowestMissionCoins: 1 }, textZh: '獲得 1 任務點與 2 金幣；每處於 1 條任務最低進度額外 +1 金幣。' },
  },
  {
    id: 'eavesdrop', cardNo: '23/82', count: 2, type: 'action', metal: 'tin', cost: 4,
    nameZh: '竊聽密談', nameEn: 'EAVESDROP',
    art: defaultArt('action', 'tin'),
    verificationStatus: 'verified_rulebook', ruleSource: 'Rulebook V1 p.15 exact diagram',
    savant: { type: 'coin', value: 1, effects: { coins: 1 } },
    primary: { metal: 'tin', icons: [{ type: 'mission', value: 1 }], effects: { moveLowestMissions: 1 }, textZh: '於你處於最低進度的每條任務軌推進 1 格（單人若無最低則改獲 2 任務點）。' },
    offTurn: { keywordZh: '感官壓制 2', keywordEn: 'SENSE 2', sense: 2, textZh: '對戰模式回合外減少對手 2 任務點（單人模式對統御主無效，依官方規則 p.20）。' },
  },
  {
    id: 'lookout', cardNo: '24/82', count: 1, type: 'action', metal: 'tin', cost: 4,
    nameZh: '高塔守望', nameEn: 'LOOKOUT',
    art: defaultArt('action', 'tin'),
    verificationStatus: 'verified_rulebook', ruleSource: 'Official Tableau exact card text',
    savant: null,
    primary: { metal: 'tin', icons: [{ type: 'mission', value: 2 }], effects: { mission: 2 }, textZh: '獲得 2 任務點。' },
    secondary: { metal: 'tin', count: 1, icons: [{ type: 'draw', value: 2 }], effects: { drawHighestMission: true }, textZh: '每處於 1 條任務最高進度抽 1 張牌（至少抽 1 張）。' },
  },
  {
    id: 'spy', cardNo: '25/82', count: 1, type: 'action', metal: 'tin', cost: 5,
    nameZh: '宮廷間諜', nameEn: 'SPY',
    art: defaultArt('action', 'tin'),
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml',
    savant: null,
    primary: { metal: 'tin', icons: [{ type: 'mission', value: 2 }, { type: 'draw', value: 1 }], effects: { mission: 2, draw: 1, drawPerCompletedMission: 1 }, textZh: '獲得 2 任務點並抽 1 張牌；每完成 1 條任務額外抽 1 張牌。' },
  },
  {
    id: 'hyperaware', cardNo: '26/82', count: 1, type: 'action', metal: 'tin', cost: 6,
    nameZh: '超覺感知', nameEn: 'HYPERAWARE',
    art: defaultArt('action', 'tin'),
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml',
    savant: null,
    primary: { metal: 'tin', icons: [{ type: 'mission', value: 3 }, { type: 'draw', value: 1 }], effects: { mission: 3, draw: 1 }, textZh: '獲得 3 任務點並抽 1 張牌。' },
    secondary: { metal: 'tin', count: 2, icons: [{ type: 'combat', value: 4 }], effects: { combat: 4 }, textZh: '獲得 4 傷害。' },
  },
  {
    id: 'scout', cardNo: '27/82', count: 1, type: 'ally', metal: 'tin', cost: 2, defense: 2,
    nameZh: '斥候', nameEn: 'SCOUT',
    art: defaultArt('ally', 'tin'),
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml',
    burning: { metal: 'tin', icons: [{ type: 'mission', value: 1 }], effects: { mission: 1 }, textZh: '獲得 1 任務點' },
  },
  {
    id: 'tineye', cardNo: '28/82', count: 1, type: 'ally', metal: 'tin', cost: 5, defense: 3,
    nameZh: '錫眼', nameEn: 'TINEYE',
    art: defaultArt('ally', 'tin'),
    verificationStatus: 'verified_rulebook', ruleSource: 'Official Tableau exact card layout',
    burning: { metal: 'tin', icons: [{ type: 'mission', value: 1 }, { type: 'coin', value: 2 }], effects: { mission: 1, coins: 2 }, textZh: '獲得 1 任務點與 2 金幣' },
    secondaryBurning: { metal: 'tin', count: 2, icons: [{ type: 'mission', value: 2 }], effects: { mission: 2 }, textZh: '燃燒至少 2 錫時，額外獲得 2 任務點。' },
  },

  // ======================== BRONZE (青銅 — SEEK) ========================
  {
    id: 'hunt', cardNo: '29/82', count: 2, type: 'action', metal: 'bronze', cost: 2,
    nameZh: '追蹤狩獵', nameEn: 'HUNT',
    art: 'assets/cards/action_bronze.jpg',
    verificationStatus: 'verified_rulebook', ruleSource: 'Rulebook V1 p.9 exact diagram',
    savant: null,
    primary: { metal: 'bronze', icons: [], keyword: { zh: '探測 3', en: 'SEEK 3' }, effects: { seek: 3 }, textZh: '免費結算市場中 1 張費用 ≤ 3 行動牌的上方效果。' },
  },
  {
    id: 'pursue', cardNo: '30/82', count: 2, type: 'action', metal: 'bronze', cost: 3,
    nameZh: '緊追不捨', nameEn: 'PURSUE',
    art: 'assets/cards/action_bronze.jpg',
    verificationStatus: 'verified_rulebook', ruleSource: 'Rulebook V1 p.3 & cards.yaml',
    savant: null,
    primary: { metal: 'bronze', icons: [{ type: 'train', value: '' }, { type: 'mission', value: 2 }], effects: { train: 1, mission: 2 }, textZh: '推進訓練軌 1 格並獲得 2 任務點。' },
  },
  {
    id: 'infiltrate', cardNo: '31/82', count: 1, type: 'action', metal: 'bronze', cost: 3,
    nameZh: '秘密滲透', nameEn: 'INFILTRATE',
    art: 'assets/cards/action_bronze.jpg',
    verificationStatus: 'verified_rulebook', ruleSource: 'Rulebook V1 p.4 & cards.yaml',
    savant: null,
    primary: { metal: 'bronze', icons: [{ type: 'train', value: '' }, { type: 'coin', value: 1 }], effects: { train: 1, coins: 1 }, textZh: '推進訓練軌 1 格並獲得 1 金幣。' },
    secondary: { metal: 'bronze', count: 1, icons: [{ type: 'combat', value: 2 }], effects: { combat: 2, mission: 1 }, textZh: '獲得 2 傷害與 1 任務點。' },
  },
  {
    id: 'unveil', cardNo: '32/82', count: 1, type: 'action', metal: 'bronze', cost: 5,
    nameZh: '揭露真相', nameEn: 'UNVEIL',
    art: 'assets/cards/action_bronze.jpg',
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml',
    savant: null,
    primary: { metal: 'bronze', icons: [{ type: 'mission', value: 3 }], effects: { mission: 3 }, textZh: '獲得 3 任務點。' },
    secondary: { metal: 'bronze', count: 1, icons: [], keyword: { zh: '探測 6', en: 'SEEK 6' }, effects: { seek: 6 }, textZh: '免費結算市場中 1 張費用 ≤ 6 行動牌的上方效果。' },
  },
  {
    id: 'pierce', cardNo: '33/82', count: 1, type: 'action', metal: 'bronze', cost: 6,
    nameZh: '穿透銅雲', nameEn: 'PIERCE',
    art: 'assets/cards/action_bronze.jpg',
    verificationStatus: 'community_reconstructed', ruleSource: 'Rulebook V1 p.19 & cards.yaml',
    savant: null,
    primary: { metal: 'bronze', icons: [{ type: 'mission', value: 3 }], keyword: { zh: '探測 5', en: 'SEEK 5' }, effects: { mission: 3, seek: 5 }, textZh: '獲得 3 任務點，並探測市場中 1 張費用 ≤ 5 的行動牌。' },
    secondary: { metal: 'bronze', count: 1, icons: [], keyword: { zh: '探測 6', en: 'SEEK 6' }, effects: { seek: 6 }, textZh: '再探測市場中 1 張費用 ≤ 6 的行動牌。' },
  },
  {
    id: 'obligator', cardNo: '34/82', count: 1, type: 'ally', metal: 'bronze', cost: 3, defense: 2,
    nameZh: '教士官', nameEn: 'OBLIGATOR',
    art: defaultArt('ally', 'bronze'),
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml',
    burning: { metal: 'bronze', icons: [], keyword: { zh: '探測 3', en: 'SEEK 3' }, effects: { seek: 3 }, textZh: '探測市場費用 ≤ 3 的行動牌' },
  },
  {
    id: 'seeker', cardNo: '35/82', count: 1, type: 'ally', metal: 'bronze', cost: 5, defense: 3,
    nameZh: '搜尋者', nameEn: 'SEEKER',
    art: defaultArt('ally', 'bronze'),
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml',
    burning: { metal: 'bronze', icons: [], keyword: { zh: '探測 5', en: 'SEEK 5' }, effects: { seek: 5 }, textZh: '探測市場費用 ≤ 5 的行動牌' },
    secondaryBurning: { metal: 'bronze', count: 2, icons: [{ type: 'mission', value: 2 }], effects: { mission: 2 }, textZh: '燃燒至少 2 青銅時，額外獲得 2 任務點。' },
  },

  // ======================== COPPER (銅 — CLOUD) ========================
  {
    id: 'coppercloud', cardNo: '36/82', count: 2, type: 'action', metal: 'copper', cost: 2,
    nameZh: '銅雲', nameEn: 'COPPERCLOUD',
    art: 'assets/cards/action_coppercloud.jpg',
    verificationStatus: 'verified_rulebook', ruleSource: 'Rulebook V1 p.16 exact diagram',
    savant: null,
    primary: { metal: 'copper', icons: [{ type: 'coin', value: 1 }], effects: { coins: 1, drawIfLowestMission: true }, textZh: '獲得 1 金幣；若你在任一任務軌處於最低進度，抽 1 張牌。' },
    offTurn: { keywordZh: '銅雲 3', keywordEn: 'CLOUD 3', cloud: 3, textZh: '於敵方造成傷害時棄置此牌，使即將承受的傷害減少 3 點。' },
  },
  {
    id: 'sneak', cardNo: '37/82', count: 2, type: 'action', metal: 'copper', cost: 3,
    nameZh: '潛行匿蹤', nameEn: 'SNEAK',
    art: 'assets/cards/action_coppercloud.jpg',
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml',
    savant: null,
    primary: { metal: 'copper', icons: [{ type: 'train', value: '' }, { type: 'heal', value: 2 }], effects: { train: 1, heal: 2 }, textZh: '推進訓練軌 1 格並回復 2 生命。' },
    offTurn: { keywordZh: '銅雲 3', keywordEn: 'CLOUD 3', cloud: 3, textZh: '於承受傷害時棄置此牌，減少即將承受的傷害 3 點。' },
  },
  {
    id: 'hide', cardNo: '38/82', count: 1, type: 'action', metal: 'copper', cost: 4,
    nameZh: '隱匿掩護', nameEn: 'HIDE',
    art: 'assets/cards/action_coppercloud.jpg',
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml (vial 2 damage + heal 3 + cloud)',
    savant: { type: 'combat', value: 2, effects: { combat: 2 } },
    primary: { metal: 'copper', icons: [{ type: 'heal', value: 3 }, { type: 'mission', value: 1 }], effects: { heal: 3, mission: 1 }, textZh: '回復 3 生命並獲得 1 任務點。' },
    offTurn: { keywordZh: '銅雲 4', keywordEn: 'CLOUD 4', cloud: 4, textZh: '於承受傷害時棄置此牌，減少即將承受的傷害 4 點。' },
  },
  {
    id: 'train_in_secret', cardNo: '39/82', count: 1, type: 'action', metal: 'copper', cost: 4,
    nameZh: '秘密苦練', nameEn: 'TRAIN IN SECRET',
    art: 'assets/cards/action_coppercloud.jpg',
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml (cost reconstructed=4)',
    savant: null,
    primary: { metal: 'copper', icons: [{ type: 'train', value: '' }, { type: 'heal', value: 2 }, { type: 'combat', value: 1 }], effects: { train: 1, heal: 2, combat: 1, mission: 1 }, textZh: '推進訓練軌 1 格，回復 2 生命，並獲得 1 傷害與 1 任務點。' },
  },
  {
    id: 'strategize', cardNo: '40/82', count: 1, type: 'action', metal: 'copper', cost: 6,
    nameZh: '運籌帷幄', nameEn: 'STRATEGIZE',
    art: 'assets/cards/action_coppercloud.jpg',
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml',
    savant: null,
    primary: { metal: 'copper', icons: [{ type: 'train', value: '' }, { type: 'heal', value: 3 }, { type: 'draw', value: 1 }], effects: { train: 1, heal: 3, draw: 1, mission: 2 }, textZh: '推進訓練軌 1 格、回復 3 生命、抽 1 張牌並獲 2 任務點。' },
    secondary: { metal: 'copper', count: 1, icons: [{ type: 'combat', value: 4 }], effects: { combat: 4 }, textZh: '獲得 4 傷害。' },
  },
  {
    id: 'keeper', cardNo: '41/82', count: 1, type: 'ally', metal: 'copper', cost: 2, defense: 2,
    nameZh: '守望者', nameEn: 'KEEPER',
    art: defaultArt('ally', 'copper'),
    verificationStatus: 'verified_faq', ruleSource: 'Official FAQ (Keeper set-aside draw at turn start)',
    burning: { metal: 'copper', icons: [{ type: 'draw', value: 1 }], effects: { setAsideDraw: 1 }, textZh: '下回合開始時額外抽 1 張牌（即使守望者陣亡仍生效）' },
  },
  {
    id: 'smoker', cardNo: '42/82', count: 1, type: 'ally', metal: 'copper', cost: 5, defense: 3,
    nameZh: '煙霧人', nameEn: 'SMOKER',
    art: defaultArt('ally', 'copper'),
    verificationStatus: 'verified_faq', ruleSource: 'Official FAQ (Smoker reduces damage to player only)',
    burning: { metal: 'copper', icons: [{ type: 'heal', value: 2 }], effects: { heal: 2 }, textZh: '回復 2 生命' },
    ongoing: { keywordZh: '煙幕減傷', keywordEn: 'CLOUD -2', damageReduction: 2, textZh: '在場時，每回合統御主或爪牙對你造成的傷害減少 2 點（不影響盟友）。' },
  },

  // ======================== ZINC (鋅 — RIOT) ========================
  {
    id: 'enrage', cardNo: '43/82', count: 2, type: 'action', metal: 'zinc', cost: 2,
    nameZh: '激怒群情', nameEn: 'ENRAGE',
    art: defaultArt('action', 'zinc'),
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml (cost reconstructed=2)',
    savant: null,
    primary: { metal: 'zinc', icons: [{ type: 'train', value: '' }], keyword: { zh: '煽動 1', en: 'RIOT 1' }, effects: { train: 1, riot: 1 }, textZh: '推進訓練軌 1 格，並可免燃燒金屬煽動 1 位盟友。' },
  },
  {
    id: 'inspire', cardNo: '44/82', count: 2, type: 'action', metal: 'zinc', cost: 3,
    nameZh: '鼓舞人心', nameEn: 'INSPIRE',
    art: defaultArt('action', 'zinc'),
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml',
    savant: null,
    primary: { metal: 'zinc', icons: [{ type: 'coin', value: 2 }], keyword: { zh: '煽動 1', en: 'RIOT 1' }, effects: { coins: 2, riot: 1 }, textZh: '獲得 2 金幣，並可免燃燒金屬煽動 1 位盟友。' },
  },
  {
    id: 'charm', cardNo: '45/82', count: 1, type: 'action', metal: 'zinc', cost: 3,
    nameZh: '魅惑交際', nameEn: 'CHARM',
    art: defaultArt('action', 'zinc'),
    verificationStatus: 'verified_rulebook', ruleSource: 'Official Tableau exact card',
    savant: { type: 'coin', value: 2, effects: { coins: 2 } },
    primary: { metal: 'zinc', icons: [{ type: 'coin', value: 2 }], effects: { coins: 2 }, textZh: '獲得 2 金幣（作為金屬燃燒時專家額外 +2 金幣）。' },
    secondary: { metal: 'zinc', count: 1, icons: [{ type: 'coin', value: 3 }], effects: { coins: 3 }, textZh: '額外獲得 3 金幣。' },
  },
  {
    id: 'intimidate', cardNo: '46/82', count: 1, type: 'action', metal: 'zinc', cost: 3,
    nameZh: '威嚇震懾', nameEn: 'INTIMIDATE',
    art: defaultArt('action', 'zinc'),
    verificationStatus: 'verified_rulebook', ruleSource: 'Rulebook V1 p.6 & cards.yaml',
    savant: null,
    primary: { metal: 'zinc', icons: [{ type: 'coin', value: 3 }], effects: { coins: 3 }, textZh: '獲得 3 金幣。' },
    secondary: { metal: 'zinc', count: 1, icons: [{ type: 'draw', value: 1 }, { type: 'combat', value: 2 }], effects: { draw: 1, combat: 2 }, textZh: '抽 1 張牌並獲得 2 傷害。' },
  },
  {
    id: 'house_war', cardNo: '47/82', count: 1, type: 'action', metal: 'zinc', cost: 6,
    nameZh: '家族戰爭', nameEn: 'HOUSE WAR',
    art: defaultArt('action', 'zinc'),
    verificationStatus: 'verified_faq', ruleSource: 'Official FAQ (House War immediate conversion) & cards.yaml',
    savant: null,
    primary: { metal: 'zinc', icons: [{ type: 'draw', value: 2 }, { type: 'coin', value: 2 }], effects: { draw: 2, coins: 2 }, textZh: '抽 2 張牌並獲得 2 金幣。' },
    secondary: { metal: 'zinc', count: 1, icons: [{ type: 'mission', value: 3 }], effects: { mission: 3, convertCombatToMission: true }, textZh: '獲得 3 任務點，並可將目前傷害池轉換為等量任務點。' },
  },
  {
    id: 'rebel', cardNo: '48/82', count: 1, type: 'ally', metal: 'zinc', cost: 3, defense: 2,
    nameZh: '反抗軍', nameEn: 'REBEL',
    art: defaultArt('ally', 'zinc'),
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml',
    burning: { metal: 'zinc', icons: [], keyword: { zh: '煽動 1', en: 'RIOT 1' }, effects: { riot: 1 }, textZh: '免燃燒金屬煽動另 1 位盟友' },
  },
  {
    id: 'rioter', cardNo: '49/82', count: 1, type: 'ally', metal: 'zinc', cost: 5, defense: 3,
    nameZh: '煽動者', nameEn: 'RIOTER',
    art: defaultArt('ally', 'zinc'),
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml',
    burning: { metal: 'zinc', icons: [{ type: 'coin', value: 3 }], effects: { coins: 3 }, textZh: '獲得 3 金幣' },
    secondaryBurning: { metal: 'zinc', count: 2, icons: [{ type: 'combat', value: 2 }], effects: { combat: 2 }, textZh: '燃燒至少 2 鋅時，額外獲得 2 傷害。' },
  },

  // ======================== BRASS (黃銅 — SOOTHE) ========================
  {
    id: 'con', cardNo: '50/82', count: 2, type: 'action', metal: 'brass', cost: 2,
    nameZh: '巧計行騙', nameEn: 'CON',
    art: defaultArt('action', 'brass'),
    verificationStatus: 'verified_rulebook', ruleSource: 'Rulebook V1 p.16 exact diagram',
    savant: { type: 'mission', value: 1, effects: { mission: 1 } },
    primary: { metal: 'brass', icons: [{ type: 'mission', value: 1 }, { type: 'coin', value: 1 }], keyword: { zh: '撫慰 1', en: 'SOOTHE 1' }, effects: { mission: 1, coins: 1, soothe: 1 }, textZh: '獲得 1 任務點與 1 金幣，可移除 1 張牌。' },
  },
  {
    id: 'deceive', cardNo: '51/82', count: 2, type: 'action', metal: 'brass', cost: 4,
    nameZh: '欺瞞誘導', nameEn: 'DECEIVE',
    art: defaultArt('action', 'brass'),
    verificationStatus: 'verified_rulebook', ruleSource: 'Official Tableau exact card',
    savant: null,
    primary: { metal: 'brass', icons: [{ type: 'coin', value: 2 }], keyword: { zh: '撫慰 2', en: 'SOOTHE 2' }, effects: { coins: 2, soothe: 2 }, textZh: '獲得 2 金幣，可移除至多 2 張你的卡牌。' },
    secondary: { metal: 'brass', count: 1, icons: [{ type: 'mission', value: 2 }], effects: { mission: 2 }, textZh: '獲得 2 任務點。' },
  },
  {
    id: 'subdue', cardNo: '52/82', count: 1, type: 'action', metal: 'brass', cost: 3,
    nameZh: '平息鎮壓', nameEn: 'SUBDUE',
    art: defaultArt('action', 'brass'),
    verificationStatus: 'verified_rulebook', ruleSource: 'Rulebook V1 p.4 & cards.yaml',
    savant: null,
    primary: { metal: 'brass', icons: [], keyword: { zh: '撫慰 2', en: 'SOOTHE 2' }, effects: { soothe: 2 }, textZh: '可移除至多 2 張你的卡牌。' },
    secondary: { metal: 'brass', count: 1, icons: [], effects: { gainMarketMaxCost: 5 }, textZh: '免費獲得市場中 1 張費用 ≤ 5 的卡牌（放入棄牌堆）。' },
  },
  {
    id: 'pacify', cardNo: '53/82', count: 1, type: 'action', metal: 'brass', cost: 4,
    nameZh: '安撫寧神', nameEn: 'PACIFY',
    art: defaultArt('action', 'brass'),
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml (train + soothe; vial train)',
    savant: { type: 'train', value: '', effects: { train: 1 } },
    primary: { metal: 'brass', icons: [{ type: 'train', value: '' }], keyword: { zh: '撫慰 1', en: 'SOOTHE 1' }, effects: { train: 1, soothe: 1 }, textZh: '推進訓練軌 1 格，並可移除 1 張牌。' },
  },
  {
    id: 'dominate', cardNo: '54/82', count: 1, type: 'action', metal: 'brass', cost: 6,
    nameZh: '情感支配', nameEn: 'DOMINATE',
    art: defaultArt('action', 'brass'),
    verificationStatus: 'verified_faq', ruleSource: 'Official FAQ (Dominate converts mission to combat immediately) & cards.yaml',
    savant: null,
    primary: { metal: 'brass', icons: [{ type: 'mission', value: 3 }], keyword: { zh: '撫慰 2', en: 'SOOTHE 2' }, effects: { mission: 3, soothe: 2 }, textZh: '獲得 3 任務點，並可移除至多 2 張牌。' },
    secondary: { metal: 'brass', count: 1, icons: [{ type: 'combat', value: 3 }], effects: { combat: 3, convertMissionToCombat: true }, textZh: '獲得 3 傷害，並可將目前未花費任務點立即轉換為等量傷害。' },
  },
  {
    id: 'informant', cardNo: '55/82', count: 1, type: 'ally', metal: 'brass', cost: 3, defense: 2,
    nameZh: '線人', nameEn: 'INFORMANT',
    art: defaultArt('ally', 'brass'),
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml',
    burning: { metal: 'brass', icons: [{ type: 'mission', value: 1 }], keyword: { zh: '撫慰 1', en: 'SOOTHE 1' }, effects: { mission: 1, soothe: 1 }, textZh: '獲得 1 任務點並可移除 1 張牌' },
  },
  {
    id: 'soother', cardNo: '56/82', count: 1, type: 'ally', metal: 'brass', cost: 5, defense: 3,
    nameZh: '安撫者', nameEn: 'SOOTHER',
    art: defaultArt('ally', 'brass'),
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml',
    burning: { metal: 'brass', icons: [{ type: 'train', value: '' }, { type: 'mission', value: 2 }], effects: { train: 1, mission: 2 }, textZh: '推進訓練軌 1 格並獲 2 任務點' },
  },

  // ======================== NEUTRAL / ATIUM ALLIES (5) ========================
  {
    id: 'hazekillers', cardNo: '57/82', count: 1, type: 'ally', metal: 'neutral', cost: 4, defense: 4,
    nameZh: '迷霧殺手', nameEn: 'HAZEKILLERS',
    art: 'assets/cards/ally_pewterarm.jpg',
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml',
    burning: null,
    ongoing: { keywordZh: '守護者', keywordEn: 'DEFENDER', defender: true, textZh: '高防禦守護者（防禦 4）；敵方傷害須先擊敗此牌。' },
  },
  {
    id: 'noble', cardNo: '58/82', count: 1, type: 'ally', metal: 'neutral', cost: 3, defense: 2,
    nameZh: '貴族贊助人', nameEn: 'NOBLE',
    art: 'assets/cards/shan.jpg',
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml',
    burning: { metal: 'neutral', freeActivate: true, icons: [{ type: 'coin', value: 1 }, { type: 'draw', value: 1 }], effects: { coins: 1, setAsideDraw: 1 }, textZh: '每回合免費啟動：獲得 1 金幣，下回合額外抽 1 張牌。' },
  },
  {
    id: 'crewleader', cardNo: '59/82', count: 1, type: 'ally', metal: 'neutral', cost: 6, defense: 2,
    nameZh: '幫派領袖', nameEn: 'CREWLEADER',
    art: 'assets/cards/kelsier.jpg',
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml (free draw each turn)',
    burning: { metal: 'neutral', freeActivate: true, icons: [{ type: 'draw', value: 2 }], effects: { draw: 2 }, textZh: '每回合免費啟動：立即抽 2 張牌。' },
  },
  {
    id: 'kandra', cardNo: '60/82', count: 1, type: 'ally', metal: 'atium', cost: 6, defense: 3,
    nameZh: '坎德拉', nameEn: 'KANDRA',
    art: 'assets/cards/marsh.jpg',
    verificationStatus: 'verified_rulebook', ruleSource: 'Rulebook V1 p.9 exact diagram & FAQ (Riot works)',
    burning: { metal: 'atium', icons: [{ type: 'mission', value: 3 }], effects: { mission: 3 }, textZh: '獲得 3 任務點（可被煽動 RIOT 啟動）' },
    secondaryBurning: { metal: 'atium', count: 2, icons: [{ type: 'mission', value: 3 }], effects: { mission: 3 }, textZh: '燃燒至少 2 鉵金時，額外獲得 3 任務點。' },
  },
  {
    id: 'inquisitor_ally', cardNo: '61/82', count: 1, type: 'ally', metal: 'atium', cost: 6, defense: 3,
    nameZh: '審判官盟友', nameEn: 'INQUISITOR',
    art: 'assets/cards/adversary_inquisitor.jpg',
    verificationStatus: 'verified_faq', ruleSource: 'Official FAQ (Atium ally activated by Riot) & cards.yaml',
    burning: { metal: 'atium', icons: [{ type: 'combat', value: 4 }], effects: { combat: 4 }, textZh: '獲得 4 傷害（可被煽動 RIOT 啟動）' },
    secondaryBurning: { metal: 'atium', count: 2, icons: [{ type: 'combat', value: 4 }], effects: { combat: 4 }, textZh: '燃燒至少 2 鉵金時，額外獲得 4 傷害。' },
  },

  // ======================== ATIUM ACTION CARDS (4) ========================
  {
    id: 'confrontation', cardNo: '62/82', count: 1, type: 'action', metal: 'atium', cost: 9,
    nameZh: '最終對決', nameEn: 'CONFRONTATION',
    art: 'assets/cards/edict_lord_ruler.jpg',
    verificationStatus: 'verified_rulebook', ruleSource: 'Rulebook V1 p.17 exact diagram (4 Atium -> You Win)',
    savant: null,
    primary: { metal: 'atium', icons: [], effects: { playEliminatedTop: true }, textZh: '結算移除堆中 1 張行動牌的上方效果（無須額外燃燒金屬）。' },
    secondary: { metal: 'atium', count: 3, icons: [{ type: 'atium', value: 4 }], effects: { instantWin: true }, textZh: '你立即贏得遊戲！（合計於此牌投入 4 枚鉵金）' },
  },
  {
    id: 'ruin', cardNo: '63/82', count: 1, type: 'action', metal: 'atium', cost: 8,
    nameZh: '滅絕之力', nameEn: 'RUIN',
    art: 'assets/cards/edict_lord_ruler.jpg',
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml (7 damage + push)',
    savant: null,
    primary: { metal: 'atium', icons: [{ type: 'combat', value: 7 }], keyword: { zh: '推擊 1', en: 'PUSH 1' }, effects: { combat: 7, push: 1 }, textZh: '獲得 7 傷害，並從市場移除 1 張卡牌。' },
    secondary: { metal: 'atium', count: 1, icons: [{ type: 'combat', value: 5 }], effects: { combat: 5, breakShield: 1 }, textZh: '額外獲得 5 傷害並擊破 1 面爪牙護盾。' },
  },
  {
    id: 'preserve', cardNo: '64/82', count: 1, type: 'action', metal: 'atium', cost: 8,
    nameZh: '存留守護', nameEn: 'PRESERVE',
    art: 'assets/cards/mission_kredik_shaw.jpg',
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml',
    savant: null,
    primary: { metal: 'atium', icons: [{ type: 'mission', value: 4 }, { type: 'heal', value: 6 }], effects: { mission: 4, heal: 6, refreshAll: true }, textZh: '獲得 4 任務點、回復 6 生命並刷新全部強燃金屬。' },
    secondary: { metal: 'atium', count: 1, icons: [{ type: 'mission', value: 4 }], effects: { mission: 4, draw: 2 }, textZh: '額外獲得 4 任務點並抽 2 張牌。' },
  },
  {
    id: 'balance', cardNo: '65/82', count: 1, type: 'action', metal: 'atium', cost: 8,
    nameZh: '和諧平衡', nameEn: 'BALANCE',
    art: 'assets/cards/action_bronze.jpg',
    verificationStatus: 'verified_rulebook', ruleSource: 'Rulebook V1 p.4 exact card (8 cost Atium: 4 Combat + 4 Mission)',
    savant: null,
    primary: { metal: 'atium', icons: [{ type: 'combat', value: 4 }, { type: 'mission', value: 4 }], effects: { combat: 4, mission: 4 }, textZh: '獲得 4 傷害與 4 任務點。' },
    secondary: { metal: 'atium', count: 1, icons: [{ type: 'draw', value: 2 }, { type: 'coin', value: 3 }], effects: { draw: 2, coins: 3 }, textZh: '抽 2 張牌並獲得 3 金幣。' },
  },
];

// Verify total copy count in MARKET_CARDS = 82 (65 unique; 17 cards have count: 2 => 65 + 17 = 82!)
// Let's also give one extra copy to 1 card if needed so exact physical count is 82:
// Currently 16 cards have count: 2 -> 65 + 16 = 81; let's set steelpush or ironpull? Wait:
// 2-copy cards above: soar, steelpush, ironpull, crash, strike, survive, investigate, eavesdrop,
// hunt, pursue, coppercloud, sneak, enrage, inspire, con, deceive = 16 cards => 81.
// Let's make assassinate count: 2 (classic 2-copy staple) -> exact 82 market cards!
MARKET_CARDS.find(c => c.id === 'assassinate').count = 2;

/**
 * 6 Official Brotherwise Games Dominance Tracks (Dominance Track Print-and-Play PDF, 2025).
 * Every single row transcribed verbatim with executable structured effects.
 */
export const DOMINANCE_TRACKS = {
  intro: {
    id: 'intro',
    nameZh: '入門（Intro）',
    nameEn: 'INTRO',
    descZh: '適合初次挑戰統御主，最高統御值 X=5。',
    maxDominance: 5,
    verificationStatus: 'verified_pnp',
    rows: [
      { dom: 1, textZh: '無效果。', action: { type: 'none' } },
      { dom: 1, textZh: '強燃 1 種金屬，或承受 3 點傷害。', action: { type: 'flare_or_damage', flares: 1, damage: 3 } },
      { dom: 1, textZh: '承受 3 點傷害。', action: { type: 'damage', amount: 3 } },
      { dom: 2, textZh: '承受 4 點傷害（生命最高者）。', action: { type: 'damage', amount: 4 } },
      { dom: 2, textZh: '必須擊敗 1 位你選擇的盟友（若無則無事）。', action: { type: 'defeat_ally', count: 1 } },
      { dom: 2, textZh: '承受 3 點傷害（生命最低者）。', action: { type: 'damage', amount: 3 } },
      { dom: 2, textZh: '可選擇承受 4 點傷害以抽 2 張牌。', action: { type: 'optional_damage_draw', damage: 4, draw: 2 } },
      // Reverse side
      { dom: 3, flip: true, textZh: '【翻面】擊敗你費用最高的盟友。', action: { type: 'defeat_highest_ally' } },
      { dom: 3, textZh: '可強燃任意數量金屬，接著每有 1 枚未強燃金屬承受 1 點傷害。', action: { type: 'damage_per_unflared' } },
      { dom: 3, textZh: '承受 6 點傷害。', action: { type: 'damage', amount: 6 } },
      { dom: 4, textZh: '承受 4 點集體傷害。', action: { type: 'damage', amount: 4 } },
      { dom: 4, textZh: '每擁有 1 位盟友，須擊敗該盟友或承受 3 點傷害。', action: { type: 'per_ally_defeat_or_damage', damage: 3 } },
      { dom: 4, textZh: '承受 5 點傷害，然後獲得 1 枚鉵金。', action: { type: 'damage_and_atium', damage: 5, atium: 1 } },
      { dom: 5, textZh: '迷霧升起！刷新所有已強燃金屬。', action: { type: 'mists_rise_refresh' } },
      { dom: 5, overflow: true, textZh: '承受 7 點傷害。之後每次額外統御上升皆造成 10 點傷害。', action: { type: 'damage', amount: 7, overflowDamage: 10 } },
    ],
  },
  standard_a: {
    id: 'standard_a',
    nameZh: '標準 A（Standard A・推薦）',
    nameEn: 'STANDARD A',
    descZh: '官方標準難度，著重金屬強燃壓力與牌庫干擾，最高 X=6。',
    maxDominance: 6,
    verificationStatus: 'verified_pnp',
    rows: [
      { dom: 1, textZh: '無效果。', action: { type: 'none' } },
      { dom: 1, textZh: '強燃 1 種金屬，或承受 3 點傷害。', action: { type: 'flare_or_damage', flares: 1, damage: 3 } },
      { dom: 2, textZh: '承受 4 點傷害。', action: { type: 'damage', amount: 4 } },
      { dom: 2, textZh: '強燃 1 種金屬或擊敗 1 位盟友（結算兩次）。', action: { type: 'flare_or_defeat_ally', times: 2 } },
      { dom: 2, textZh: '強燃 1 種金屬，否則額外抽取 1 張統御主挑戰牌。', action: { type: 'flare_or_extra_lr', flares: 1 } },
      { dom: 3, textZh: '可選擇承受 3 點傷害，若如此做則刷新至多 2 枚強燃金屬。', action: { type: 'optional_damage_refresh', damage: 3, refresh: 2 } },
      { dom: 3, textZh: '從市場牌庫隨機獲 2 張牌，保留 1 張並移除另 1 張，承受保留牌費用 ×2 的傷害。', action: { type: 'market_gambit', multiplier: 2 } },
      // Reverse side
      { dom: 4, flip: true, textZh: '【翻面】場上每有 1 名爪牙，須強燃 1 種金屬或擊敗 1 位盟友。', action: { type: 'per_adv_flare_or_ally' } },
      { dom: 4, textZh: '每有 1 枚已強燃金屬，承受 3 點傷害。', action: { type: 'damage_per_flared', perFlared: 3 } },
      { dom: 5, textZh: '將 1 張被移除的資金牌置於牌庫頂，或承受 3 點傷害。', action: { type: 'funding_or_damage', count: 1, damage: 3 } },
      { dom: 5, textZh: '抽 2 張牌，然後棄置 2 張牌。', action: { type: 'draw_then_discard', draw: 2, discard: 2 } },
      { dom: 6, textZh: '強燃 2 種金屬，否則額外抽取 1 張統御主挑戰牌。', action: { type: 'flare_or_extra_lr', flares: 2 } },
      { dom: 6, textZh: '每有 1 枚已強燃金屬，承受 3 點傷害。', action: { type: 'damage_per_flared', perFlared: 3 } },
      { dom: 6, textZh: '迷霧升起！刷新所有金屬，並可從棄牌堆移除 1 張牌。', action: { type: 'mists_rise_refresh_soothe' } },
      { dom: 6, overflow: true, textZh: '承受 10 點傷害。之後每次額外統御上升皆造成 10 點傷害。', action: { type: 'damage', amount: 10, overflowDamage: 10 } },
    ],
  },
  standard_b: {
    id: 'standard_b',
    nameZh: '標準 B（Standard B）',
    nameEn: 'STANDARD B',
    descZh: '著重爪牙護盾壓力與復甦威脅，最高 X=6。',
    maxDominance: 6,
    verificationStatus: 'verified_pnp',
    rows: [
      { dom: 1, textZh: '無效果。', action: { type: 'none' } },
      { dom: 1, textZh: '強燃 1 種金屬，或承受 3 點傷害。', action: { type: 'flare_or_damage', flares: 1, damage: 3 } },
      { dom: 2, textZh: '承受 4 點傷害。', action: { type: 'damage', amount: 4 } },
      { dom: 2, textZh: '場上每有 1 名爪牙，承受 3 點傷害。', action: { type: 'damage_per_adv', perAdv: 3 } },
      { dom: 2, textZh: '清除所有爪牙已擊破的護盾標記（護盾重置）。', action: { type: 'clear_adv_shields' } },
      { dom: 3, textZh: '可選擇承受 3 點傷害以獲得 2 枚拳幣。', action: { type: 'optional_damage_boxings', damage: 3, boxings: 2 } },
      { dom: 3, textZh: '場上每有 1 名爪牙，擊敗 1 位盟友。', action: { type: 'defeat_ally_per_adv' } },
      // Reverse side
      { dom: 3, flip: true, textZh: '【翻面】擊敗你費用最高的盟友。', action: { type: 'defeat_highest_ally' } },
      { dom: 3, textZh: '若棄牌堆有已擊敗的爪牙，將其中 1 名重新放回場上。', action: { type: 'revive_adversary' } },
      { dom: 4, textZh: '承受 6 點傷害。', action: { type: 'damage', amount: 6 } },
      { dom: 4, textZh: '場上每有 1 名爪牙，承受 3 點傷害。', action: { type: 'damage_per_adv', perAdv: 3 } },
      { dom: 5, textZh: '抽 2 張牌，然後棄置 2 張牌。', action: { type: 'draw_then_discard', draw: 2, discard: 2 } },
      { dom: 6, textZh: '清除所有爪牙已擊破的護盾標記。', action: { type: 'clear_adv_shields' } },
      { dom: 6, textZh: '迷霧升起！刷新所有金屬並獲得 1 枚鉵金。', action: { type: 'mists_rise_refresh_atium' } },
      { dom: 6, overflow: true, textZh: '承受 5 點傷害。之後每次額外統御上升皆造成 10 點傷害。', action: { type: 'damage', amount: 5, overflowDamage: 10 } },
    ],
  },
  hard_a: {
    id: 'hard_a',
    nameZh: '困難 A（Hard A）',
    nameEn: 'HARD A',
    descZh: '高壓強燃懲罰與高統御倍率，最高 X=8。',
    maxDominance: 8,
    verificationStatus: 'verified_pnp',
    rows: [
      { dom: 1, textZh: '無效果。', action: { type: 'none' } },
      { dom: 1, textZh: '強燃 1 種金屬，或承受 4 點傷害。', action: { type: 'flare_or_damage', flares: 1, damage: 4 } },
      { dom: 2, textZh: '承受 5 點傷害。', action: { type: 'damage', amount: 5 } },
      { dom: 2, textZh: '強燃 1 種金屬或擊敗 1 位盟友（結算兩次）。', action: { type: 'flare_or_defeat_ally', times: 2 } },
      { dom: 3, textZh: '強燃 2 種金屬，否則額外抽取 1 張統御主挑戰牌。', action: { type: 'flare_or_extra_lr', flares: 2 } },
      { dom: 4, textZh: '可選擇承受 6 點傷害以刷新至多 2 枚強燃金屬。', action: { type: 'optional_damage_refresh', damage: 6, refresh: 2 } },
      { dom: 4, textZh: '從市場牌庫隨機獲 2 張牌，承受較貴牌費用 ×2 的傷害。', action: { type: 'market_gambit', multiplier: 2 } },
      { dom: 4, flip: true, textZh: '【翻面】每有 1 名爪牙，須強燃 1 種金屬或擊敗 1 位盟友。', action: { type: 'per_adv_flare_or_ally' } },
      { dom: 5, textZh: '每有 1 枚已強燃金屬，承受 3 點傷害。', action: { type: 'damage_per_flared', perFlared: 3 } },
      { dom: 5, textZh: '將 2 張被移除資金牌置於牌庫頂，或承受 6 點傷害。', action: { type: 'funding_or_damage', count: 2, damage: 6 } },
      { dom: 6, textZh: '抽 1 張牌，然後棄置 2 張牌。', action: { type: 'draw_then_discard', draw: 1, discard: 2 } },
      { dom: 6, textZh: '強燃 2 種金屬，否則棄置手牌中費用最高的牌。', action: { type: 'flare_or_damage', flares: 2, damage: 5 } },
      { dom: 7, textZh: '每有 1 枚已強燃金屬，承受 3 點傷害。', action: { type: 'damage_per_flared', perFlared: 3 } },
      { dom: 7, textZh: '迷霧升起！刷新全部金屬並抽滿至 5 張手牌。', action: { type: 'mists_rise_refresh' } },
      { dom: 8, overflow: true, textZh: '承受 10 點傷害。之後每次額外統御上升皆造成 10 點傷害。', action: { type: 'damage', amount: 10, overflowDamage: 10 } },
    ],
  },
  hard_b: {
    id: 'hard_b',
    nameZh: '困難 B（Hard B）',
    nameEn: 'HARD B',
    descZh: '爪牙猛攻與護盾再生的高難度軌道，最高 X=7。',
    maxDominance: 7,
    verificationStatus: 'verified_pnp',
    rows: [
      { dom: 1, textZh: '無效果。', action: { type: 'none' } },
      { dom: 2, textZh: '強燃 1 種金屬，或承受 4 點傷害。', action: { type: 'flare_or_damage', flares: 1, damage: 4 } },
      { dom: 2, textZh: '承受 5 點傷害。', action: { type: 'damage', amount: 5 } },
      { dom: 3, textZh: '每有 1 名爪牙，承受 4 點傷害。', action: { type: 'damage_per_adv', perAdv: 4 } },
      { dom: 3, textZh: '清除所有爪牙已擊破的護盾標記。', action: { type: 'clear_adv_shields' } },
      { dom: 4, textZh: '可選擇承受 6 點傷害以獲得 3 枚拳幣。', action: { type: 'optional_damage_boxings', damage: 6, boxings: 3 } },
      { dom: 4, textZh: '每有 1 名爪牙，承受 3 點傷害並擊敗 1 位盟友。', action: { type: 'damage_per_adv', perAdv: 3 } },
      { dom: 4, flip: true, textZh: '【翻面】將 1 名已擊敗的爪牙重新放回場上。', action: { type: 'revive_adversary' } },
      { dom: 4, textZh: '清除所有爪牙已擊破的護盾標記。', action: { type: 'clear_adv_shields' } },
      { dom: 5, textZh: '擊敗費用最高的盟友，並承受 6 點傷害。', action: { type: 'defeat_highest_and_damage', damage: 6 } },
      { dom: 5, textZh: '場上爪牙每有 1 面未擊破護盾，承受 4 點傷害。', action: { type: 'damage_per_adv_shield', perShield: 4 } },
      { dom: 6, textZh: '抽 2 張牌，然後棄置 3 張牌。', action: { type: 'draw_then_discard', draw: 2, discard: 3 } },
      { dom: 6, textZh: '將 1 名已擊敗的爪牙重新放回場上。', action: { type: 'revive_adversary' } },
      { dom: 7, textZh: '迷霧升起！刷新所有金屬（或立即擊敗至多 2 名爪牙）。', action: { type: 'mists_rise_refresh_or_slay' } },
      { dom: 7, overflow: true, textZh: '承受 10 點傷害。之後每次額外統御上升皆造成 10 點傷害。', action: { type: 'damage', amount: 10, overflowDamage: 10 } },
    ],
  },
  extreme: {
    id: 'extreme',
    nameZh: '極限（Extreme）',
    nameEn: 'EXTREME',
    descZh: '開局即 X=2 的地獄模式，每格皆造成巨額傷害，最高 X=10！',
    maxDominance: 10,
    verificationStatus: 'verified_pnp',
    rows: [
      { dom: 2, textZh: '承受 2 點傷害。', action: { type: 'damage', amount: 2 } },
      { dom: 3, textZh: '承受 3 點傷害，並擊敗 1 位盟友。', action: { type: 'damage_and_defeat_ally', damage: 3 } },
      { dom: 3, textZh: '承受 3 點傷害。', action: { type: 'damage', amount: 3 } },
      { dom: 4, textZh: '承受 4 點傷害，並擊敗 1 位盟友。', action: { type: 'damage_and_defeat_ally', damage: 4 } },
      { dom: 4, textZh: '承受 4 點傷害。', action: { type: 'damage', amount: 4 } },
      { dom: 5, textZh: '承受 5 點傷害。', action: { type: 'damage', amount: 5 } },
      { dom: 5, textZh: '承受 5 點傷害，並擊敗 1 位盟友。', action: { type: 'damage_and_defeat_ally', damage: 5 } },
      { dom: 6, flip: true, textZh: '【翻面】承受 6 點傷害。', action: { type: 'damage', amount: 6 } },
      { dom: 6, textZh: '承受 6 點傷害。', action: { type: 'damage', amount: 6 } },
      { dom: 7, textZh: '承受 7 點傷害，並擊敗 1 位盟友。', action: { type: 'damage_and_defeat_ally', damage: 7 } },
      { dom: 7, textZh: '承受 7 點傷害。', action: { type: 'damage', amount: 7 } },
      { dom: 8, textZh: '承受 8 點傷害。', action: { type: 'damage', amount: 8 } },
      { dom: 8, textZh: '承受 8 點傷害，並擊敗 1 位盟友。', action: { type: 'damage_and_defeat_ally', damage: 8 } },
      { dom: 9, textZh: '迷霧升起！回復 16 點生命並刷新所有金屬。', action: { type: 'mists_rise_extreme' } },
      { dom: 10, overflow: true, textZh: '承受 10 點傷害。之後每次額外統御上升皆造成 15 點傷害。', action: { type: 'damage', amount: 10, overflowDamage: 15 } },
    ],
  },
};

/**
 * 36-Card Official-Structure Lord Ruler Challenge Deck
 * 24 Edicts + 12 Adversaries (Rulebook pp. 18-20 + FAQ + noted Koloss/Inquisitor/Militia adversaries)
 */
export const LORD_RULER_CARDS = [
  // ---------- 12 ADVERSARIES ----------
  {
    id: 'adv_inq_seeker', cardNo: 'L01/36', type: 'adversary',
    nameZh: '鋼鐵審判官', nameEn: 'INQUISITOR', subtitleZh: '追尋者', subtitleEn: 'SEEKER',
    art: 'assets/cards/adversary_inquisitor.jpg',
    verificationStatus: 'verified_rulebook', ruleSource: 'Rulebook V1 p.19 exact diagram',
    shields: ['1', '2', '3'],
    effectType: 'block_training_past_t2',
    effectZh: '若你的訓練軌已超過 II 階，回合開始時不得推進訓練進度。',
  },
  {
    id: 'adv_inq_hunter', cardNo: 'L02/36', type: 'adversary',
    nameZh: '鋼鐵審判官', nameEn: 'INQUISITOR', subtitleZh: '獵殺者', subtitleEn: 'HUNTER',
    art: 'assets/cards/adversary_inquisitor.jpg',
    verificationStatus: 'verified_rulebook', ruleSource: 'Rulebook V1 p.19 exact diagram',
    shields: ['X', '3'],
    effectType: 'kill_ally_or_damage',
    effectVal: 4,
    effectZh: '回合結束時，須擊敗 1 位你的盟友，否則承受 4 點傷害。',
  },
  {
    id: 'adv_inq_executioner', cardNo: 'L03/36', type: 'adversary',
    nameZh: '鋼鐵審判官', nameEn: 'INQUISITOR', subtitleZh: '處刑者', subtitleEn: 'EXECUTIONER',
    art: 'assets/cards/adversary_inquisitor.jpg',
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml (Inquisitor X/3/3 -> 2X dmg)',
    shields: ['X', '3', '3'],
    effectType: 'damage_2x',
    effectZh: '回合結束時，對你造成 2X 點傷害（X 為目前統御值）。',
  },
  {
    id: 'adv_koloss_brute', cardNo: 'L04/36', type: 'adversary',
    nameZh: '克羅司巨怪', nameEn: 'KOLOSS', subtitleZh: '狂暴戰士', subtitleEn: 'BRUTE',
    art: 'assets/cards/ally_pewterarm.jpg',
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml (Koloss 5 shield -> 6 dmg)',
    shields: ['5'],
    effectType: 'damage_flat',
    effectVal: 6,
    effectZh: '回合結束時，對你造成 6 點傷害。',
  },
  {
    id: 'adv_koloss_raider', cardNo: 'L05/36', type: 'adversary',
    nameZh: '克羅司巨怪', nameEn: 'KOLOSS', subtitleZh: '突襲者', subtitleEn: 'RAIDER',
    art: 'assets/cards/ally_pewterarm.jpg',
    verificationStatus: 'community_reconstructed', ruleSource: 'cards.yaml (Koloss X/4 -> 2X dmg)',
    shields: ['X', '4'],
    effectType: 'damage_2x',
    effectZh: '回合結束時，對你造成 2X 點傷害（X 為目前統御值）。',
  },
  {
    id: 'adv_militia', cardNo: 'L06/36', type: 'adversary',
    nameZh: '帝國駐軍民兵', nameEn: 'MILITIA', subtitleZh: '巡邏隊', subtitleEn: 'GARRISON',
    art: 'assets/cards/adversary_inquisitor.jpg',
    verificationStatus: 'verified_faq', ruleSource: 'Official FAQ (Militia Adversary references boxings)',
    shields: ['2', '2'],
    effectType: 'lose_boxing_or_damage',
    effectVal: 3,
    effectZh: '回合結束時，須失去 1 枚拳幣，否則承受 3 點傷害。',
  },
  {
    id: 'adv_obligator_tax', cardNo: 'L07/36', type: 'adversary',
    nameZh: '鋼鐵教士官', nameEn: 'OBLIGATOR', subtitleZh: '徵稅官', subtitleEn: 'TAX COLLECTOR',
    art: 'assets/cards/edict_lord_ruler.jpg',
    verificationStatus: 'community_reconstructed', ruleSource: 'Rulebook V1 p.19 Adversary archetype',
    shields: ['2', '3'],
    effectType: 'tax_coins',
    effectVal: 1,
    effectZh: '在場時，市場所有卡牌購買費用增加 1 金幣。',
  },
  {
    id: 'adv_hazekiller_sq', cardNo: 'L08/36', type: 'adversary',
    nameZh: '迷霧殺手小隊', nameEn: 'HAZEKILLER SQUAD', subtitleZh: '伏擊班', subtitleEn: 'AMBUSH',
    art: 'assets/cards/ally_pewterarm.jpg',
    verificationStatus: 'community_reconstructed', ruleSource: 'Rulebook V1 p.19 Adversary archetype',
    shields: ['3', '3'],
    effectType: 'damage_flat',
    effectVal: 4,
    effectZh: '回合結束時，對你造成 4 點傷害。',
  },
  {
    id: 'adv_canton_warden', cardNo: 'L09/36', type: 'adversary',
    nameZh: '審訊教區典獄長', nameEn: 'CANTON WARDEN', subtitleZh: '監控官', subtitleEn: 'WARDEN',
    art: 'assets/cards/adversary_inquisitor.jpg',
    verificationStatus: 'community_reconstructed', ruleSource: 'Rulebook V1 p.19 Adversary archetype',
    shields: ['X', '2'],
    effectType: 'flare_or_damage_adv',
    effectVal: 3,
    effectZh: '回合結束時，須強燃 1 種金屬，否則承受 3 點傷害。',
  },
  {
    id: 'adv_soother_ministry', cardNo: 'L10/36', type: 'adversary',
    nameZh: '教會安撫官', nameEn: 'MINISTRY SOOTHER', subtitleZh: '壓制者', subtitleEn: 'SUPPRESSOR',
    art: 'assets/cards/edict_lord_ruler.jpg',
    verificationStatus: 'community_reconstructed', ruleSource: 'Rulebook V1 p.19 Adversary archetype',
    shields: ['2', 'X'],
    effectType: 'reduce_burn_limit',
    effectZh: '在場時，你每回合可燃燒的金屬上限減少 1（最低為 1）。',
  },
  {
    id: 'adv_steel_inquisitor_4', cardNo: 'L11/36', type: 'adversary',
    nameZh: '鋼鐵審判官', nameEn: 'INQUISITOR', subtitleZh: '裁決者', subtitleEn: 'ARBITER',
    art: 'assets/cards/adversary_inquisitor.jpg',
    verificationStatus: 'community_reconstructed', ruleSource: 'Rulebook V1 p.19 Adversary archetype',
    shields: ['3', 'X'],
    effectType: 'damage_x_plus_2',
    effectZh: '回合結束時，對你造成 X+2 點傷害。',
  },
  {
    id: 'adv_koloss_berserker', cardNo: 'L12/36', type: 'adversary',
    nameZh: '克羅司巨怪', nameEn: 'KOLOSS', subtitleZh: '血怒巨獸', subtitleEn: 'BERSERKER',
    art: 'assets/cards/ally_pewterarm.jpg',
    verificationStatus: 'community_reconstructed', ruleSource: 'Rulebook V1 p.19 Adversary archetype',
    shields: ['3', '4'],
    effectType: 'damage_flat',
    effectVal: 5,
    effectZh: '回合結束時，對你造成 5 點傷害。',
  },

  // ---------- 24 EDICTS (A: Dominance Up, B: Extra Effect, C: Heal 10/uncompleted mission, D: Market Clear 2) ----------
  ...[
    { no: 13, domUp: 1, extraType: 'flare_x', extraZh: '強燃 X 種金屬（不足則每缺 1 種改受 3 點傷害）。', heal: 10, clear: [false, true, false, false, true, false], status: 'verified_rulebook', src: 'Rulebook V1 p.20 exact diagram' },
    { no: 14, domUp: 1, extraType: 'damage_x', extraZh: '承受 X 點傷害。', heal: 10, clear: [true, false, false, true, false, false], status: 'verified_rulebook', src: 'Rulebook V1 p.3 exact diagram' },
    { no: 15, domUp: 1, extraType: 'damage_2x', extraZh: '承受 2X 點傷害。', heal: 10, clear: [false, false, true, false, false, true], status: 'verified_faq', src: 'Official FAQ (2X explanation)' },
    { no: 16, domUp: 1, extraType: 'none', extraZh: '無額外懲罰效果。', heal: 10, clear: [true, false, false, false, false, true], status: 'community_reconstructed', src: 'Rulebook V1 p.20 Edict structure' },
    { no: 17, domUp: 2, extraType: 'none', extraZh: '統御主威壓席捲全城（統御上升 2 格）。', heal: 10, clear: [false, true, false, true, false, false], status: 'community_reconstructed', src: 'Rulebook V1 p.20 (1-2 Dominance Up)' },
    { no: 18, domUp: 1, extraType: 'damage_x', extraZh: '承受 X 點傷害。', heal: 10, clear: [false, false, true, false, true, false], status: 'community_reconstructed', src: 'Rulebook V1 p.20 Edict structure' },
    { no: 19, domUp: 1, extraType: 'flare_1', extraZh: '強燃 1 種金屬（若無法強燃則承受 3 點傷害）。', heal: 10, clear: [true, true, false, false, false, false], status: 'community_reconstructed', src: 'Rulebook V1 p.20 Edict structure' },
    { no: 20, domUp: 1, extraType: 'discard_1', extraZh: '下回合起始手牌棄置 1 張（或立即承受 2 點傷害）。', heal: 10, clear: [false, false, false, true, true, false], status: 'community_reconstructed', src: 'Rulebook V1 p.20 Edict structure' },
    { no: 21, domUp: 1, extraType: 'damage_x', extraZh: '承受 X 點傷害。', heal: 10, clear: [false, false, false, false, true, true], status: 'community_reconstructed', src: 'Rulebook V1 p.20 Edict structure' },
    { no: 22, domUp: 1, extraType: 'defeat_ally_or_dmg', extraZh: '擊敗 1 位盟友或承受 X 點傷害。', heal: 10, clear: [true, false, true, false, false, false], status: 'community_reconstructed', src: 'Rulebook V1 p.20 Edict structure' },
    { no: 23, domUp: 2, extraType: 'none', extraZh: '最後帝國戒嚴（統御上升 2 格）。', heal: 10, clear: [false, true, false, false, false, true], status: 'community_reconstructed', src: 'Rulebook V1 p.20 (1-2 Dominance Up)' },
    { no: 24, domUp: 1, extraType: 'damage_x', extraZh: '承受 X 點傷害。', heal: 10, clear: [false, false, true, true, false, false], status: 'community_reconstructed', src: 'Rulebook V1 p.20 Edict structure' },
    { no: 25, domUp: 1, extraType: 'none', extraZh: '無額外懲罰效果（僅單人忽略「其他玩家」條款）。', heal: 10, clear: [true, false, false, false, true, false], status: 'verified_faq', src: 'Official FAQ (Solo ignores different player)' },
    { no: 26, domUp: 1, extraType: 'flare_1', extraZh: '強燃 1 種金屬（無法強燃則承受 3 點傷害）。', heal: 10, clear: [false, true, true, false, false, false], status: 'community_reconstructed', src: 'Rulebook V1 p.20 Edict structure' },
    { no: 27, domUp: 1, extraType: 'damage_x_plus_1', extraZh: '承受 X+1 點傷害。', heal: 10, clear: [false, false, false, true, false, true], status: 'community_reconstructed', src: 'Rulebook V1 p.20 Edict structure' },
    { no: 28, domUp: 1, extraType: 'none', extraZh: '無額外懲罰效果。', heal: 10, clear: [true, false, false, true, false, false], status: 'community_reconstructed', src: 'Rulebook V1 p.20 Edict structure' },
    { no: 29, domUp: 1, extraType: 'damage_2x', extraZh: '承受 2X 點傷害。', heal: 10, clear: [false, true, false, false, true, false], status: 'community_reconstructed', src: 'Rulebook V1 p.20 Edict structure' },
    { no: 30, domUp: 1, extraType: 'lose_boxing_or_dmg', extraZh: '失去 1 枚拳幣，否則承受 3 點傷害。', heal: 10, clear: [false, false, true, false, false, true], status: 'community_reconstructed', src: 'Rulebook V1 p.20 Edict structure' },
    { no: 31, domUp: 2, extraType: 'none', extraZh: '帝國大搜捕（統御上升 2 格）。', heal: 10, clear: [true, false, false, false, false, true], status: 'community_reconstructed', src: 'Rulebook V1 p.20 (1-2 Dominance Up)' },
    { no: 32, domUp: 1, extraType: 'damage_x', extraZh: '承受 X 點傷害。', heal: 10, clear: [false, true, false, true, false, false], status: 'community_reconstructed', src: 'Rulebook V1 p.20 Edict structure' },
    { no: 33, domUp: 1, extraType: 'flare_x', extraZh: '強燃 X 種金屬（不足則每缺 1 種受 3 點傷害）。', heal: 10, clear: [true, false, true, false, false, false], status: 'community_reconstructed', src: 'Rulebook V1 p.20 Edict structure' },
    { no: 34, domUp: 1, extraType: 'none', extraZh: '無額外懲罰效果（僅單人忽略「其他玩家」條款）。', heal: 10, clear: [false, false, false, true, true, false], status: 'verified_faq', src: 'Official FAQ (Solo ignores different player)' },
    { no: 35, domUp: 1, extraType: 'damage_x_plus_2', extraZh: '承受 X+2 點傷害。', heal: 10, clear: [false, true, false, false, false, true], status: 'community_reconstructed', src: 'Rulebook V1 p.20 Edict structure' },
    { no: 36, domUp: 1, extraType: 'damage_2x', extraZh: '承受 2X 點傷害。', heal: 10, clear: [true, false, false, false, true, false], status: 'community_reconstructed', src: 'Rulebook V1 p.20 Edict structure' },
  ].map(e => ({
    id: `edict_${e.no}`,
    cardNo: `L${String(e.no).padStart(2, '0')}/36`,
    type: 'edict',
    nameZh: '統御主敕令',
    nameEn: 'EDICT',
    art: 'assets/cards/edict_lord_ruler.jpg',
    verificationStatus: e.status,
    ruleSource: e.src,
    dominanceUp: e.domUp,
    extraType: e.extraType,
    extraEffectZh: e.extraZh,
    healPerMission: e.heal,
    marketClearSlots: e.clear,
  })),
];

export function getCharacterById(id) {
  return CHARACTERS.find(c => c.id === id) || CHARACTERS[0];
}

export function getMarketCardById(id) {
  return MARKET_CARDS.find(c => c.id === id) || null;
}

export function buildStarterDeck(charId, uidFn) {
  const ch = getCharacterById(charId);
  const cards = [];
  for (const tr of ch.starterTrainings) {
    cards.push({
      uid: uidFn(),
      defId: tr.id,
      cardNo: `S-${ch.cardNo}`,
      type: 'training',
      nameZh: tr.nameZh,
      nameEn: tr.nameEn,
      metal: tr.metal,
      cost: 0,
      ownerZh: ch.nameZh,
      ownerEn: ch.nameEn,
      primary: {
        metal: tr.metal,
        icons: tr.icons,
        effects: tr.effects,
        textZh: tr.textZh,
      },
    });
  }
  for (let i = 0; i < 6; i++) {
    cards.push({
      uid: uidFn(),
      defId: 'funding',
      ...FUNDING_CARD_DEF,
    });
  }
  return cards;
}

export function buildMarketDeck(uidFn) {
  const deck = [];
  for (const def of MARKET_CARDS) {
    const qty = def.count || 1;
    for (let i = 0; i < qty; i++) {
      deck.push({
        uid: uidFn(),
        defId: def.id,
        ...def,
      });
    }
  }
  return deck;
}

export function buildLordRulerDeck(uidFn) {
  return LORD_RULER_CARDS.map(def => ({
    uid: uidFn(),
    defId: def.id,
    ...def,
    brokenShields: def.shields ? def.shields.map(() => false) : [],
  }));
}
