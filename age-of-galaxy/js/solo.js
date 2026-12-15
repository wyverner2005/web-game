import {
  SEAT_COLORS,
  FACTIONS,
  TECHS,
  SYSTEM_TEMPLATES,
  TRADE_CONTRACTS,
  ANOMALY_POOL,
  PLANET_TYPES,
  IDEOLOGIES,
  formatBundle,
  formatBundleHtml,
  iconImgHtml,
  planetSvg,
  factionArtHtml,
} from './data.js?v=v3-2';
import { shuffle } from './state.js?v=v3-2';

// Official 5 Solo Scenarios (ICE Makes / BGG Thread #3025697)
export const SOLO_SCENARIOS = [
  {
    id: 'jamaireh_great',
    number: 1,
    name: '賈瑪雷赫大帝',
    en: 'Jamaireh the Great',
    author: 'Alex Chan',
    difficulty: 2,
    rounds: 5,
    mainFactions: ['jamaireh', 'feimur-v5'],
    hand: [],
    opponent: null,
    summary: '操控賈瑪雷赫＋費穆爾 V5，無手牌但擁有荒蕪以外全適應。在 5 紀元內達成 35 分以上，並防範第 2 紀元起的法外之徒襲擊。',
    goalText: '第 5 紀元結束時，總分 ≥ 35 分',
    loseText: '第 5 紀元結束時總分未達 35 分',
    specialHighlights: [
      '全部 5 個星系開局即揭露（S3 起始）；在系統 3/4/5 放滿 2 個方塊可分別解鎖「札哈里昂／切伊奇／奧拉利斯」能力。',
      '每輪生產階段依「星系分數（星球方塊數）」額外領獎：2+（+1產能）、4+（+1產能+1影響）、6+（+1產能+1影響+1文物）、8+（+1產能+1影響+1文物+2聲望）。',
      '戰爭階段改為「法外之徒階段」（第 2 紀元起）：自選失去 1 顆未受保護星球，再依軍力保留戰艦。',
    ],
  },
  {
    id: 'new_home',
    number: 2,
    name: '尋找新家園',
    en: 'A New Home',
    author: 'Alex Chan',
    difficulty: 6,
    rounds: 4,
    mainFactions: ['sojourner'],
    hand: [],
    opponent: { id: 'human', name: '人類追擊艦隊（HUMAN）', art: 'img/factions/human.webp' },
    summary: '扮演星旅者脫離人類聯邦，沿 14 顆星球指定路線一路遷徙至 S3 終點溫暖星球並湊齊 5 件文物，同時躲避人類追擊！',
    goalText: '抵達 S3 終點溫暖星球，且擁有 ≥ 5 件文物',
    loseText: '聲望低於人類、失去全部星球、或在追擊階段被同星人類軍力擊潰、或第 4 紀元結束尚未達標',
    specialHighlights: [
      '開局 8 聲望、與人類共享 S8 首顆星球；無貿易卡、不可貿易與發展，研發 -3 金幣，提名免發展星球且改給 5 聲望。',
      '殖民必須沿路徑前進 1 格並發動「遊牧」移動方塊；另可自由行動：1 影響→+1 聲望且人類侵略 -1；1 發現→推進 1 星球（不拿資源）且人類侵略 +1。',
      '每次行動後為人類擲骰（受侵略等級 1–5 修正），且第 1 紀元起即進入「追擊階段」！',
    ],
  },
  {
    id: 'interstellar_merchant',
    number: 3,
    name: '星際大商人',
    en: 'The Interstellar Merchant',
    author: 'Alex Chan',
    difficulty: 5,
    rounds: 5,
    mainFactions: ['mobesus'],
    hand: ['ghusama', 'zahaleon', 'bjordolf', 'auralis', 'dhafizah', 'rt182'],
    opponent: null,
    summary: '以莫貝蘇斯商會為核心，搭配固定 6 張商業夥伴手牌與 4 條進階「特殊貿易軌道」，在無戰爭的商戰中打造 42 分＋12 金幣帝國！',
    goalText: '第 5 紀元結束時，總分 ≥ 42 分且持有 12 金幣',
    loseText: '第 5 紀元結束時未同時滿足 42 分與 12 金幣',
    specialHighlights: [
      '無戰爭階段！以 4 條「特殊貿易軌道」取代標準貿易卡，下方 3 條同樣接收製造／考古／拾荒轉移方塊並觸發黃金時代永久能力（含 4 聯盟上限、貿易加分、考古 -1 金幣）。',
      '每輪生產階段結束時，可支付「2 × 擁有星球數」金幣，再次領取所有已佔星球的資源獎勵。',
    ],
  },
  {
    id: 'menace_swarm',
    number: 4,
    name: '蟲群威脅',
    en: 'The Menace of the Swarm',
    author: 'Jeffrey CCH',
    difficulty: 7,
    rounds: 5,
    mainFactions: ['human'],
    hand: ['psykrio', 'zephrion', 'tekhlifa', 'auralis', 'celestavis', 'drorda'],
    opponent: { id: 'scythe', name: '鐮刀蟲群（SCYTHE）', art: 'img/factions/scythe.webp' },
    summary: '設計師 Jeffrey CCH 親自打造的最高難度 7 星劇本！人類艦隊迎戰全面入侵的鐮刀蟲群，奪回所有溫暖星球並壓制蟲群進化。',
    goalText: '第 5 紀元結束時，奪回全部溫暖星球，且聲望與戰艦數皆高於蟲群',
    loseText: '第 5 紀元結束時未同時滿足全部條件',
    specialHighlights: [
      '蟲群開局即佔領全部溫暖與沙漠星球、擁有 2 戰艦與 1 進化；你每次行動後為蟲群擲骰，可花 1 影響換 +1 戰艦並將骰面 ±1。',
      '新增自由行動：付 X 戰艦（X＝蟲群軍力）摧毀 1 顆蟲群星球方塊；付 1 戰艦摧毀 2 艘蟲群戰艦（進化 Lv4 後降為 1 艘）。',
    ],
  },
  {
    id: 'the_learner',
    number: 5,
    name: '學習者',
    en: 'The Learner',
    author: 'Alex Chan',
    difficulty: 4,
    rounds: 5,
    mainFactions: ['slasher', 'kratox7'],
    hand: [],
    opponent: { id: 'zephrion', name: '澤弗翁（ZEPHRION）', art: 'img/factions/zephrion.webp' },
    summary: '扮演同化後的裂刃軍＋克拉托克斯 7，使用專屬 12 格科技板與澤弗翁展開科技軍備競賽，善用駭客減費偷學科技！',
    goalText: '第 5 紀元結束時，總分 ≥ 30 分且已研發 ≥ 4 項科技',
    loseText: '第 5 紀元結束時未同時達成 30 分與 4 項科技',
    specialHighlights: [
      '開局 10 聲望、無手牌，啟用劇本專屬 3×4 共 12 項科技板（含終局計分與特殊自由行動）。',
      '澤弗翁每次在你行動後擲骰，會殖民（由你指定星球並扣 1 聲望）或沿紅格研發科技觸發紅格強化；你研發澤弗翁已完成科技可發動駭客 -3 金幣！',
      '若你在戰爭階段成為霸主，額外獲得 +2 發現。',
    ],
  },
];

// Scenario 5: Special 12-Tech Board (3 columns x 4 rows, Page 7)
export const LEARNER_TECHS = [
  // Left Column (Die 1): col 0, tier 1..4
  {
    id: 'ln_extremely_adaptive', col: 0, tier: 1, advanced: false, prereqs: [],
    name: '極度適應', en: 'Extremely Adaptive', branch: '左欄（骰 1）',
    costCredits: 3, costResearch: 0, altResearch: 1, vp: 0, instant: {},
    trigger: '基礎科技', effectText: '可殖民海洋、溫暖、沙漠與極地星球。',
    redEffect: { fleet: 1 }, redLabel: '澤弗翁 +1 戰艦',
  },
  {
    id: 'ln_living_metal', col: 0, tier: 2, advanced: false, prereqs: ['ln_extremely_adaptive'],
    name: '活性金屬', en: 'Living Metal', branch: '左欄（骰 1）',
    costCredits: 3, costResearch: 0, altResearch: 1, vp: 0, instant: {},
    trigger: '基礎科技', effectText: '每次發展時，每滿 2 項已研發科技少付 1 金錢。',
    redEffect: { fleet: 2 }, redLabel: '澤弗翁 +2 戰艦',
  },
  {
    id: 'ln_neo_construction', col: 0, tier: 3, advanced: true, prereqs: ['ln_living_metal'],
    name: '新式建造', en: 'Neo Construction', branch: '左欄（骰 1）',
    costCredits: 3, costResearch: 1, altResearch: 2, vp: 0, instant: {},
    trigger: '高階科技', effectText: '往後每次發展星球，額外獲得 +3 發現與 +1 生產力。',
    redEffect: {}, redLabel: '紅格無額外效果',
  },
  {
    id: 'ln_planet_complex', col: 0, tier: 4, advanced: true, prereqs: ['ln_neo_construction'],
    name: '行星複合體', en: 'Planet Complex', branch: '左欄（骰 1）',
    costCredits: 3, costResearch: 1, altResearch: 2, vp: 0, instant: { prestige: 2 },
    trigger: '高階科技', effectText: '立即 +2 聲望；終局時每顆荒蕪星球額外 +1 分。',
    redEffect: { fleet: 2 }, redLabel: '澤弗翁 +2 戰艦',
  },
  // Middle Column (Die 2): col 1, tier 1..4
  {
    id: 'ln_recycling_protocols', col: 1, tier: 1, advanced: false, prereqs: [],
    name: '回收程序', en: 'Recycling Protocols', branch: '中欄（骰 2）',
    costCredits: 3, costResearch: 0, altResearch: 1, vp: 0, instant: {},
    trigger: '基礎科技', effectText: '每當你損失戰艦時，獲得 +2 金錢。',
    redEffect: { fleet: 2 }, redLabel: '澤弗翁 +2 戰艦',
  },
  {
    id: 'ln_synthetic_cloning', col: 1, tier: 2, advanced: false, prereqs: ['ln_recycling_protocols'],
    name: '合成複製', en: 'Synthetic Cloning', branch: '中欄（骰 2）',
    costCredits: 3, costResearch: 0, altResearch: 1, vp: 0, instant: {},
    trigger: '基礎科技', effectText: '研發當下，依目前每項已研發科技獲得 +1 生產力。',
    redEffect: {}, redLabel: '紅格無額外效果',
  },
  {
    id: 'ln_mystic_energy', col: 1, tier: 3, advanced: true, prereqs: ['ln_synthetic_cloning'],
    name: '神秘能量', en: 'Mystic Energy', branch: '中欄（骰 2）',
    costCredits: 3, costResearch: 1, altResearch: 2, vp: 0, instant: {},
    trigger: '高階科技', effectText: '自由行動：支付 1 文物，獲得 +1 金錢、+1 發現、+1 聲望。',
    redEffect: { fleet: 2 }, redLabel: '澤弗翁 +2 戰艦',
  },
  {
    id: 'ln_supreme_data', col: 1, tier: 4, advanced: true, prereqs: ['ln_mystic_energy'],
    name: '至高數據', en: 'Supreme-Data', branch: '中欄（骰 2）',
    costCredits: 3, costResearch: 1, altResearch: 2, vp: 0, instant: {},
    trigger: '高階科技', effectText: '終局時，你每項已研發科技額外 +1 分。',
    redEffect: { fleet: 1 }, redLabel: '澤弗翁 +1 戰艦',
  },
  // Right Column (Die 3): col 2, tier 1..4
  {
    id: 'ln_quantum_physics', col: 2, tier: 1, advanced: false, prereqs: [],
    name: '量子物理學', en: 'Quantum Physics', branch: '右欄（骰 3）',
    costCredits: 3, costResearch: 0, altResearch: 1, vp: 0, instant: { research: 3, prestige: 2 },
    trigger: '基礎科技', effectText: '立即獲得 +3 發現與 +2 聲望。',
    redEffect: { power: 1 }, redLabel: '澤弗翁 +1 軍力',
  },
  {
    id: 'ln_ion_cannon', col: 2, tier: 2, advanced: false, prereqs: ['ln_quantum_physics'],
    name: '離子砲', en: 'Ion Cannon', branch: '右欄（骰 3）',
    costCredits: 3, costResearch: 0, altResearch: 1, vp: 0, instant: { power: 2 },
    trigger: '基礎科技', effectText: '立即獲得 +2 軍力。',
    redEffect: { power: 1 }, redLabel: '澤弗翁 +1 軍力',
  },
  {
    id: 'ln_rail_cannon', col: 2, tier: 3, advanced: true, prereqs: ['ln_ion_cannon'],
    name: '磁軌砲', en: 'Rail Cannon', branch: '右欄（骰 3）',
    costCredits: 3, costResearch: 1, altResearch: 2, vp: 0, instant: {},
    trigger: '高階科技', effectText: '自由行動：支付 2 發現，使澤弗翁失去 1 艘戰艦。',
    redEffect: { power: 1 }, redLabel: '澤弗翁 +1 軍力',
  },
  {
    id: 'ln_aggression_protocols', col: 2, tier: 4, advanced: true, prereqs: ['ln_rail_cannon'],
    name: '侵略規程', en: 'Aggression Protocols', branch: '右欄（骰 3）',
    costCredits: 3, costResearch: 1, altResearch: 2, vp: 0, instant: { prestige: 2 },
    trigger: '高階科技', effectText: '立即 +2 聲望；終局時每艘戰艦（手邊＋佔領）額外 +1 分。',
    redEffect: { power: 1 }, redLabel: '澤弗翁 +1 軍力',
  },
];

// Scenario 3: 4 Special Trade Tracks (Page 4)
export const MERCHANT_TRADES = [
  {
    id: 'mt_relics',
    name: '古星文物專賣線（上排）',
    transferKey: null,
    abilityId: null,
    abilityLabel: '無黃金時代額外能力（高分文物變現）',
    slots: [
      { cost: { relics: 2 }, gain: { prestige: 2 } },
      { cost: { relics: 3 }, gain: { prestige: 5 } },
      { cost: { relics: 4 }, gain: { prestige: 8 } },
      { cost: { relics: 5 }, gain: { prestige: 12 } },
    ],
  },
  {
    id: 'mt_cruisers',
    name: '艦隊護航商路（左下 · 接製造）',
    transferKey: 'manufacture',
    abilityId: 'trade_prestige_rider',
    abilityLabel: '黃金時代解鎖：每次貿易可另付 1 發現或 1 產能換 +1 聲望',
    slots: [
      { cost: { fleet: 2 }, gain: { research: 3 } },
      { cost: { fleet: 3 }, gain: { research: 1, prestige: 2 } },
      { cost: { fleet: 4 }, gain: { research: 1, prestige: 4 } },
    ],
  },
  {
    id: 'mt_influence',
    name: '議會特許商路（中下 · 接考古）',
    transferKey: 'retrieve',
    abilityId: 'four_main_factions',
    abilityLabel: '黃金時代解鎖：聯盟派系上限提升至 4 張',
    slots: [
      { cost: { influence: 2 }, gain: { prestige: 2 } },
      { cost: { influence: 3 }, gain: { prestige: 4 } },
      { cost: { influence: 4 }, gain: { prestige: 6 } },
    ],
  },
  {
    id: 'mt_discovery',
    name: '深空情報商路（右下 · 接拾荒）',
    transferKey: 'supply',
    abilityId: 'retrieve_minus_1',
    abilityLabel: '黃金時代解鎖：每次考古每件少付 1 金錢',
    slots: [
      { cost: { research: 2 }, gain: { prestige: 1 } },
      { cost: { research: 3 }, gain: { relics: 1, prestige: 2 } },
      { cost: { research: 4 }, gain: { relics: 1, prestige: 4 } },
    ],
  },
];

// Scenario 2: Directed 14-planet migration path across S8(0) -> S1(1) -> S6(2) -> S3(3)
export const NEW_HOME_PATH_SPEC = [
  { sysCode: 'S8', type: 'verdant' },
  { sysCode: 'S8', type: 'oceanic' },
  { sysCode: 'S8', type: 'barren' },
  { sysCode: 'S1', type: 'verdant' },
  { sysCode: 'S1', type: 'barren' },
  { sysCode: 'S1', type: 'arctic' },
  { sysCode: 'S1', type: 'oceanic' },
  { sysCode: 'S1', type: 'volcanic' },
  { sysCode: 'S1', type: 'desert' },
  { sysCode: 'S6', type: 'arctic' },
  { sysCode: 'S6', type: 'barren' },
  { sysCode: 'S3', type: 'desert' },
  { sysCode: 'S3', type: 'volcanic' },
  { sysCode: 'S3', type: 'verdant' }, // Destination!
];

export function getSoloScenarioById(id) {
  return SOLO_SCENARIOS.find(s => s.id === id) || null;
}

export function getLearnerTechById(id) {
  return LEARNER_TECHS.find(t => t.id === id) || null;
}

export function getActiveTechList(state) {
  if (state?.soloScenario?.id === 'the_learner') return LEARNER_TECHS;
  return TECHS;
}

function buildSystemFromTemplate(tpl, idx, count, anomDeck, anomState, randomPlanetPool, randState) {
  const activeAnomSpots = (tpl.anomalySpots || []).filter(sp => count >= (sp.minPlayers || 1));
  const anomalies = activeAnomSpots.map((sp, a) => {
    const pick = anomDeck[anomState.cursor % anomDeck.length];
    anomState.cursor++;
    return {
      id: `${tpl.id}_an_${a}`,
      x: sp.x,
      y: sp.y,
      claimedBy: null,
      revealedName: null,
      revealedLabel: null,
      _hidden: { name: pick.name, reward: { ...pick.reward }, label: pick.label },
    };
  });
  const activePlanets = tpl.planets
    .filter(pl => count >= (pl.minPlayers || 1))
    .map((pl, pIdx) => {
      const actualType = pl.type === 'random'
        ? randomPlanetPool[randState.cursor++ % randomPlanetPool.length]
        : pl.type;
      return {
        id: `${tpl.id}_pl_${pIdx}`,
        type: actualType,
        x: pl.x,
        y: pl.y,
        isRandomToken: pl.type === 'random',
        reward: { ...pl.reward },
        label: pl.label,
        owner: null,
        level: 0,
      };
    });
  return {
    index: idx,
    id: tpl.id,
    code: tpl.code,
    name: tpl.name,
    nebula: tpl.nebula,
    revealed: true, // All 5 solo scenarios reveal all systems at start!
    planets: activePlanets,
    anomalies,
  };
}

function pickSystemsByCodes(codeList) {
  const byCode = new Map(SYSTEM_TEMPLATES.map(t => [t.code, t]));
  const used = new Set(codeList.filter(c => c !== '?'));
  const pool = shuffle(SYSTEM_TEMPLATES.filter(t => !used.has(t.code)));
  let poolIdx = 0;
  return codeList.map(c => (c === '?' ? pool[poolIdx++] : byCode.get(c)));
}

const TRADE_CODE_MAP = {
  T1: 'lore_exchange',
  T2: 'galactic_finance',
  T3: 'arms_market',
  T4: 'industrial_grant',
  T5: 'relic_auction',
};

export function createSoloScenarioState(scenarioId, playerName = '指揮官一號') {
  const sc = getSoloScenarioById(scenarioId);
  if (!sc) throw new Error(`Unknown solo scenario: ${scenarioId}`);

  const pColor = SEAT_COLORS[0];
  const oppColor = SEAT_COLORS[1];
  const anomDeck = shuffle([...ANOMALY_POOL, ...ANOMALY_POOL]);
  const anomState = { cursor: 0 };
  const randomPlanetPool = shuffle(['verdant', 'oceanic', 'arctic', 'desert', 'volcanic']);
  const randState = { cursor: 0 };

  // Systems per scenario (all 2-player layout, all systems revealed!)
  const sysCodesMap = {
    jamaireh_great: ['S3', '?', '?', '?', '?'],
    new_home: ['S8', 'S1', 'S6', 'S3'],
    interstellar_merchant: ['?', '?', '?', '?', '?'],
    menace_swarm: ['S1', 'S3', 'S7', 'S8', 'S5'],
    the_learner: ['S1', '?', '?', '?', '?'],
  };
  const chosenTemplates = pickSystemsByCodes(sysCodesMap[sc.id]);
  const systems = chosenTemplates.map((tpl, idx) =>
    buildSystemFromTemplate(tpl, idx, 2, anomDeck, anomState, randomPlanetPool, randState)
  );

  // Trade contracts per scenario
  const tradeCodesMap = {
    jamaireh_great: ['T5', 'T1', 'T3'],
    new_home: [],
    interstellar_merchant: [],
    menace_swarm: ['T1', 'T3', 'T4'],
    the_learner: ['T2', 'T4', 'T3'],
  };
  const activeContracts = (tradeCodesMap[sc.id] || []).map(c => TRADE_CODE_MAP[c]);
  const tradeSlots = activeContracts.map((id, idx) => ({
    id,
    slotIndex: idx,
    capacity: 3, // 2-player capacity
    cubes: [],
    isInfinite: false,
  }));

  const congressSlots = [
    { index: 0, reward: 4, minPlayers: 4, owner: null },
    { index: 1, reward: 4, minPlayers: 1, owner: null },
    { index: 2, reward: 3, minPlayers: 1, owner: null },
    { index: 3, reward: 3, minPlayers: 1, owner: null },
    { index: 4, reward: 3, minPlayers: 3, owner: null },
  ];

  // Player starts with 0 credits, 3 industry + Debut bonuses of starting Main Factions
  const humanPlayer = {
    seat: 0,
    name: (playerName || '').trim() || '指揮官一號',
    isAI: false,
    difficulty: 'standard',
    colorId: pColor.id,
    colorHex: pColor.hex,
    colorSoft: pColor.soft,
    colorBorder: pColor.border,
    credits: 0,
    industry: 3,
    research: 0,
    influence: 0,
    fleet: 0,
    power: 0,
    basePower: 0,
    prestige: sc.id === 'new_home' ? 8 : sc.id === 'the_learner' ? 10 : 0,
    prestigeStamp: 2,
    relics: 0,
    ap: 0,
    bonusApNextRound: 0,
    hand: [...sc.hand],
    alliance: [...sc.mainFactions],
    customIdeology: null,
    techs: [],
    exploredCount: 0,
    freeCardUsedThisTurn: false,
    mulliganDone: true,
    draftDone: true,
  };

  // Apply debut bonuses for starting main factions
  for (const fid of sc.mainFactions) {
    const f = FACTIONS.find(x => x.id === fid);
    if (f?.debut) {
      for (const [k, v] of Object.entries(f.debut)) {
        if (k === 'power') {
          humanPlayer.basePower = Math.min(12, humanPlayer.basePower + v);
          humanPlayer.power = humanPlayer.basePower;
        } else {
          const cap = { credits: 12, industry: 12, fleet: 5 }[k] ?? Infinity;
          humanPlayer[k] = Math.min(cap, (humanPlayer[k] || 0) + v);
        }
      }
    }
  }

  // Build scenario-specific runtime state
  const soloState = {
    id: sc.id,
    number: sc.number,
    name: sc.name,
    en: sc.en,
    difficulty: sc.difficulty,
    outcome: null, // { won: boolean, reason: string, checks: [...] }
    lastDieRoll: null,
    bot: null,
    // Scenario 1: system bonus factions under Systems index 2, 3, 4 (3rd, 4th, 5th)
    systemBonusFactions: sc.id === 'jamaireh_great'
      ? { 2: 'zahaleon', 3: 'cheiki', 4: 'auralis' }
      : null,
    unlockedSystemFactions: [],
    // Scenario 2: directed planet path
    path: null,
    playerPathIdx: 0,
    botPathIdx: 0,
    // Scenario 3: 4 special trades
    merchantTrades: sc.id === 'interstellar_merchant'
      ? MERCHANT_TRADES.map(mt => ({
          ...mt,
          filled: 0,
          cubes: [], // 'player' | 'transfer' | 'closed'
          completed: false,
        }))
      : null,
    merchantUnlocked: [],
    merchantHarvestOfferedRound: 0,
    // Scenario 4: Swarm evolution
    // Scenario 5: Zephrion red-slot techs
    zephrionTechs: sc.id === 'the_learner' ? [] : null,
  };

  if (sc.id === 'new_home') {
    const path = [];
    for (const step of NEW_HOME_PATH_SPEC) {
      const sIdx = systems.findIndex(s => s.code === step.sysCode);
      const pIdx = systems[sIdx].planets.findIndex(pl => pl.type === step.type);
      path.push({ sysIdx: sIdx, planetIdx: pIdx, sysCode: step.sysCode, type: step.type });
    }
    soloState.path = path;
    soloState.playerPathIdx = 0;
    soloState.botPathIdx = 0;
    // Start planet shared by player & Human
    const startNode = path[0];
    systems[startNode.sysIdx].planets[startNode.planetIdx].owner = 0;
    systems[startNode.sysIdx].planets[startNode.planetIdx].level = 1;
    systems[startNode.sysIdx].planets[startNode.planetIdx].sharedWithBot = true;
    soloState.bot = {
      id: 'human',
      name: '人類追擊艦隊',
      art: 'img/factions/human.webp',
      fleet: 1,
      power: 0,
      prestige: 2,
      aggressive: 3, // 1..5
      maxFleet: 9,
      colorHex: oppColor.hex,
    };
  } else if (sc.id === 'menace_swarm') {
    // Scythe starts with all Verdant and Desert planets colonized!
    for (const sys of systems) {
      for (const pl of sys.planets) {
        if (pl.type === 'verdant' || pl.type === 'desert') {
          pl.owner = -1; // -1 represents Solo Bot (Scythe / Outlaw / Zephrion)
          pl.level = 1;
          pl.botTag = 'scythe';
        }
      }
    }
    soloState.bot = {
      id: 'scythe',
      name: '鐮刀蟲群',
      art: 'img/factions/scythe.webp',
      fleet: 2,
      power: 1, // Lv1 Evolution = +1 Strength
      prestige: 0,
      evolution: 1, // 1..5+
      maxFleet: 9,
      colorHex: oppColor.hex,
    };
  } else if (sc.id === 'the_learner') {
    soloState.bot = {
      id: 'zephrion',
      name: '澤弗翁',
      art: 'img/factions/zephrion.webp',
      fleet: 1,
      power: 0,
      prestige: 0,
      maxFleet: 9,
      colorHex: oppColor.hex,
    };
  }

  const state = {
    version: 1,
    rulesRevision: 3,
    matchId: `solo_${sc.id}_${Date.now().toString(36)}`,
    round: 1,
    totalRounds: sc.rounds,
    phase: 'production', // Solo scenarios skip draft and go straight to Round 1 Production!
    fleetPos: 0,
    turnOrder: [0],
    activeTurnPos: 0,
    activePlayerIdx: 0,
    pendingHandoffPlayerIdx: null,
    lastHumanViewerIdx: 0,
    activeContracts,
    tradeSlots,
    congressSlots,
    factionDeck: [],
    discardPile: [],
    pendingTransferCubes: { manufacture: [], retrieve: [], supply: [] },
    systems,
    players: [humanPlayer],
    soloScenario: soloState,
    log: [
      {
        id: 1,
        round: 1,
        actor: `劇本 ${sc.number}`,
        colorHex: '#f5c563',
        text: `開始單人劇本「${sc.name}（${sc.en}）」，目標：${sc.goalText}。`,
      },
    ],
    nextLogId: 2,
    winnerSummary: null,
  };

  return state;
}

// Helper: does player have unlocked system faction in Scenario 1?
export function getSoloExtraFactions(state, playerIdx) {
  const solo = state?.soloScenario;
  if (!solo || playerIdx !== 0 || solo.id !== 'jamaireh_great' || !solo.systemBonusFactions) return [];
  const unlocked = [];
  for (const [sysIdxStr, fid] of Object.entries(solo.systemBonusFactions)) {
    const sys = state.systems[Number(sysIdxStr)];
    if (!sys) continue;
    const cubes = sys.planets.reduce((sum, pl) => sum + (pl.owner === 0 ? (pl.level || 0) : 0), 0);
    if (cubes >= 2) unlocked.push(fid);
  }
  solo.unlockedSystemFactions = unlocked;
  return unlocked;
}

export function getScytheStrength(bot) {
  if (!bot) return 0;
  const lv = bot.evolution || 1;
  if (lv <= 1) return 1;
  if (lv === 2) return 2;
  return 4; // Lv 3+ gives +2 more => total 4
}

export function getBotOwnedPlanetsCount(state) {
  let cnt = 0;
  for (const sys of state.systems) {
    for (const pl of sys.planets) {
      if (pl.owner === -1) cnt++;
    }
  }
  return cnt;
}

export function evaluateSoloOutcome(state, isFinal = false) {
  const solo = state?.soloScenario;
  if (!solo) return null;
  const p = state.players[0];
  const bot = solo.bot;

  if (solo.id === 'jamaireh_great') {
    if (!isFinal) return null;
    const vp = state.winnerSummary?.[0]?.total ?? 0;
    const won = vp >= 35;
    return {
      won,
      reason: won ? `總分 ${vp} 分（達成 ≥ 35 分）！你無愧於「賈瑪雷赫大帝」之名！` : `總分 ${vp} 分，未達 35 分目標。`,
      checks: [{ label: '終局總分 ≥ 35 分', ok: won, detail: `${vp} / 35 分` }],
    };
  }

  if (solo.id === 'new_home') {
    const dest = solo.path[solo.path.length - 1];
    const destPl = state.systems[dest.sysIdx].planets[dest.planetIdx];
    const reachedDest = destPl.owner === 0;
    const hasRelics = p.relics >= 5;
    const controlsAny = state.systems.some(s => s.planets.some(pl => pl.owner === 0));
    const prestigeOk = p.prestige >= bot.prestige;

    if (reachedDest && hasRelics && prestigeOk && controlsAny) {
      return {
        won: true,
        reason: '你成功抵達 S3 終點溫暖星球並帶回 5 件以上古星文物，成功建立新家園！',
        checks: [
          { label: '抵達 S3 終點溫暖星球', ok: true, detail: '已抵達' },
          { label: '擁有 ≥ 5 件文物', ok: true, detail: `${p.relics} / 5` },
          { label: '聲望不低於人類', ok: true, detail: `${p.prestige} vs ${bot.prestige}` },
        ],
      };
    }
    if (!prestigeOk) {
      return {
        won: false,
        reason: `我方聲望（${p.prestige}）低於人類（${bot.prestige}），追隨者失去信心而潰散！`,
        checks: [{ label: '聲望不低於人類', ok: false, detail: `${p.prestige} < ${bot.prestige}` }],
      };
    }
    if (!controlsAny) {
      return {
        won: false,
        reason: '你已失去全部星球，艦隊無家可歸！',
        checks: [{ label: '保有至少 1 顆星球', ok: false, detail: '0 顆' }],
      };
    }
    if (isFinal) {
      return {
        won: false,
        reason: '第 4 紀元結束，仍未同時抵達 S3 終點星球並集滿 5 件文物。',
        checks: [
          { label: '抵達 S3 終點溫暖星球', ok: reachedDest, detail: reachedDest ? '已抵達' : `進度 ${solo.playerPathIdx + 1}/${solo.path.length}` },
          { label: '擁有 ≥ 5 件文物', ok: hasRelics, detail: `${p.relics} / 5` },
        ],
      };
    }
    return null;
  }

  if (solo.id === 'interstellar_merchant') {
    if (!isFinal) return null;
    const vp = state.winnerSummary?.[0]?.total ?? 0;
    const vpOk = vp >= 42;
    const crOk = p.credits >= 12;
    const won = vpOk && crOk;
    return {
      won,
      reason: won ? `總分 ${vp} 分且滿載 12 金幣！莫貝蘇斯商會稱霸銀河！` : `未同時達成 42 分（目前 ${vp}）與 12 金幣（目前 ${p.credits}）。`,
      checks: [
        { label: '終局總分 ≥ 42 分', ok: vpOk, detail: `${vp} / 42 分` },
        { label: '終局持有 12 金幣', ok: crOk, detail: `${p.credits} / 12 金幣` },
      ],
    };
  }

  if (solo.id === 'menace_swarm') {
    if (!isFinal) return null;
    const allVerdant = state.systems.flatMap(s => s.planets).filter(pl => pl.type === 'verdant');
    const ownedVerdant = allVerdant.filter(pl => pl.owner === 0 || pl.conqueredBy === 0);
    const verdantOk = ownedVerdant.length === allVerdant.length;
    const prestigeOk = p.prestige > bot.prestige;
    const fleetOk = p.fleet > bot.fleet;
    const won = verdantOk && prestigeOk && fleetOk;
    return {
      won,
      reason: won ? '人類成功奪回所有溫暖家園並在聲望與艦隊全面壓制鐮刀蟲群！' : '第 5 紀元結束，尚未完全擊退蟲群威脅。',
      checks: [
        { label: '佔領全部溫暖星球', ok: verdantOk, detail: `${ownedVerdant.length} / ${allVerdant.length}` },
        { label: '聲望高於蟲群', ok: prestigeOk, detail: `${p.prestige} vs ${bot.prestige}` },
        { label: '戰艦數高於蟲群', ok: fleetOk, detail: `${p.fleet} vs ${bot.fleet}` },
      ],
    };
  }

  if (solo.id === 'the_learner') {
    if (!isFinal) return null;
    const vp = state.winnerSummary?.[0]?.total ?? 0;
    const vpOk = vp >= 30;
    const techOk = p.techs.length >= 4;
    const won = vpOk && techOk;
    return {
      won,
      reason: won ? `總分 ${vp} 分且完成 ${p.techs.length} 項科技！你已超越澤弗翁！` : `未同時達成 30 分（目前 ${vp}）與 4 項科技（目前 ${p.techs.length}）。`,
      checks: [
        { label: '終局總分 ≥ 30 分', ok: vpOk, detail: `${vp} / 30 分` },
        { label: '已研發科技 ≥ 4 項', ok: techOk, detail: `${p.techs.length} / 4 項` },
      ],
    };
  }

  return null;
}

// Render the Solo Scenario live tracker panel for in-game HUD
export function renderSoloScenarioPanelHtml(state, isActiveHuman) {
  const solo = state?.soloScenario;
  if (!solo) return '';
  const p = state.players[0];
  const bot = solo.bot;
  const sc = getSoloScenarioById(solo.id);

  let statusHtml = '';
  let extraButtonsHtml = '';

  if (solo.id === 'jamaireh_great') {
    const galaxyVp = state.systems.flatMap(s => s.planets).reduce((acc, pl) => acc + (pl.owner === 0 ? pl.level : 0), 0);
    const unlocked = getSoloExtraFactions(state, 0);
    const namesMap = { zahaleon: '系統3→札哈里昂', cheiki: '系統4→切伊奇', auralis: '系統5→奧拉利斯' };
    statusHtml = `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
        <div class="rounded-lg bg-slate-950/75 border border-slate-700/70 p-2">
          <div class="font-bold text-amber-300 mb-1">星系分數生產獎勵（目前 ${galaxyVp} 分）</div>
          <div class="text-[11px] text-slate-300">2+：+1產能 ｜ 4+：+1產能+1影響 ｜ 6+：+1產能+1影響+1文物 ｜ 8+：再 +2聲望</div>
        </div>
        <div class="rounded-lg bg-slate-950/75 border border-slate-700/70 p-2">
          <div class="font-bold text-cyan-300 mb-1">星系解鎖派系（單星系 ≥2 方塊）</div>
          <div class="flex flex-wrap gap-1">${Object.entries(namesMap).map(([fid, lbl]) => {
            const on = unlocked.includes(fid);
            return `<span class="px-1.5 py-0.5 rounded text-[10.5px] font-bold ${on ? 'bg-emerald-500/25 border border-emerald-400 text-emerald-200' : 'bg-slate-900 border border-slate-700 text-slate-400'}">${on ? '✓ ' : ''}${lbl}</span>`;
          }).join('')}</div>
        </div>
      </div>
    `;
  } else if (solo.id === 'new_home') {
    const aggMod = bot.aggressive - 3;
    const modStr = aggMod > 0 ? `+${aggMod}` : `${aggMod}`;
    const nextIdx = solo.playerPathIdx + 1;
    const nextNode = solo.path[nextIdx];
    statusHtml = `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
        <div class="rounded-lg bg-slate-950/80 border border-rose-500/50 p-2 flex items-center gap-2.5">
          <img src="${bot.art}" alt="Human" class="w-11 h-11 rounded-lg object-cover border border-rose-400/60 shrink-0"/>
          <div class="min-w-0 flex-1">
            <div class="font-black text-rose-200">${bot.name}</div>
            <div class="text-[11px] text-slate-200 mt-0.5">戰艦 <strong>${bot.fleet}</strong>/9 · 聲望 <strong>${bot.prestige}</strong> · 侵略等級 <strong>${bot.aggressive}/5</strong>（骰 ${modStr}）</div>
            <div class="text-[10.5px] text-slate-400">位置：第 ${solo.botPathIdx + 1}/${solo.path.length} 站${solo.playerPathIdx === solo.botPathIdx ? ' <span class="text-rose-300 font-black">⚠ 與我方同星！</span>' : ''}</div>
          </div>
        </div>
        <div class="rounded-lg bg-slate-950/80 border border-cyan-500/50 p-2">
          <div class="font-black text-cyan-200">遷徙進度：第 ${solo.playerPathIdx + 1}/${solo.path.length} 站 · 文物 ${p.relics}/5</div>
          <div class="text-[11px] text-slate-300 mt-0.5">${nextNode ? `下一站：${nextNode.sysCode} ${PLANET_TYPES[nextNode.type].name}` : '🎉 已抵達終點 S3 溫暖星球！'}</div>
          ${solo.lastDieRoll ? `<div class="text-[10.5px] text-amber-200 mt-1">上次追擊骰：${solo.lastDieRoll}</div>` : ''}
        </div>
      </div>
    `;
    if (isActiveHuman && state.phase === 'action' && (!state.pendingChoice || state.pendingChoice.type === 'afterAction')) {
      const canCalm = p.influence >= 1;
      const canDash = p.research >= 1 && !!nextNode && nextNode.sysIdx <= state.fleetPos + (p.techs.includes('warp_drive') ? 1 : 0);
      extraButtonsHtml = `
        <div class="flex flex-wrap gap-1.5 mt-2">
          <button type="button" data-solo-action="new_home_calm" ${canCalm ? '' : 'disabled'} class="btn-secondary rounded-lg px-2.5 py-1.5 text-xs">⚡ 1影響 → +1聲望、人類侵略-1</button>
          <button type="button" data-solo-action="new_home_dash" ${canDash ? '' : 'disabled'} class="btn-cyan rounded-lg px-2.5 py-1.5 text-xs">⚡ 1發現 → 推進下一星（不拿資源）、人類侵略+1</button>
        </div>
      `;
    }
  } else if (solo.id === 'interstellar_merchant') {
    const canActTrade = isActiveHuman && state.phase === 'action' && !state.pendingChoice && p.ap > 0;
    statusHtml = `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
        ${solo.merchantTrades.map((mt, idx) => {
          const nextSlot = !mt.completed ? mt.slots[mt.filled] : null;
          const canAffordSlot = nextSlot && Object.entries(nextSlot.cost).every(([k, v]) => (p[k] || 0) >= v);
          return `
            <div class="rounded-lg bg-slate-950/80 border ${mt.completed ? 'border-emerald-400/70' : 'border-amber-400/45'} p-2">
              <div class="flex items-center justify-between gap-1">
                <strong class="text-amber-200 text-[11.5px]">${mt.name}</strong>
                <span class="text-[10px] font-bold ${mt.completed ? 'text-emerald-300' : 'text-slate-300'}">${mt.completed ? '✨ 已黃金時代' : `格 ${mt.filled}/${mt.slots.length}`}</span>
              </div>
              <div class="flex flex-wrap gap-1 mt-1">
                ${mt.slots.map((sl, si) => `
                  <span class="px-1.5 py-0.5 rounded text-[10px] border ${si < mt.filled ? 'bg-amber-400/25 border-amber-400 text-amber-100' : si === mt.filled && !mt.completed ? 'bg-cyan-950 border-cyan-400 text-cyan-100 font-bold' : 'bg-slate-900 border-slate-700 text-slate-400'}">
                    ${formatBundle(sl.cost)}→${formatBundle(sl.gain)}
                  </span>
                `).join('')}
              </div>
              <div class="text-[10.5px] text-slate-300 mt-1">${mt.abilityLabel}</div>
              ${!mt.completed && nextSlot ? `<button type="button" data-solo-trade="${idx}" ${canActTrade && canAffordSlot ? '' : 'disabled'} class="btn-primary rounded-lg px-2.5 py-1 text-[11px] mt-1.5 w-full">執行此軌道（付 ${formatBundle(nextSlot.cost)} → 得 ${formatBundle(nextSlot.gain)}）</button>` : ''}
            </div>
          `;
        }).join('')}
      </div>
    `;
  } else if (solo.id === 'menace_swarm') {
    const str = getScytheStrength(bot);
    const botPlanets = getBotOwnedPlanetsCount(state);
    const allVerdant = state.systems.flatMap(s => s.planets).filter(pl => pl.type === 'verdant');
    const ownedVerdant = allVerdant.filter(pl => pl.owner === 0 || pl.conqueredBy === 0).length;
    const destroyShipQty = bot.evolution >= 4 ? 1 : 2;
    statusHtml = `
      <div class="rounded-lg bg-slate-950/80 border border-rose-500/60 p-2 flex flex-wrap items-center gap-2.5 text-xs">
        <img src="${bot.art}" alt="Scythe" class="w-12 h-12 rounded-lg object-cover border border-rose-400/70 shrink-0"/>
        <div class="min-w-0 flex-1">
          <div class="font-black text-rose-200">${bot.name} · 進化 Lv.${bot.evolution}（軍力 ${str}）</div>
          <div class="text-[11px] text-slate-200 mt-0.5">戰艦 <strong>${bot.fleet}</strong>/9 · 聲望 <strong>${bot.prestige}</strong> · 佔領星球 <strong>${botPlanets}</strong> 顆</div>
          <div class="text-[11px] text-emerald-300 mt-0.5">我方溫暖星球：${ownedVerdant}/${allVerdant.length} 顆 ${solo.lastDieRoll ? `· 上次蟲群骰：${solo.lastDieRoll}` : ''}</div>
        </div>
      </div>
    `;
    if (isActiveHuman && state.phase === 'action' && (!state.pendingChoice || state.pendingChoice.type === 'afterAction')) {
      const canDestroyCube = p.fleet >= 2 * str && botPlanets > 0;
      const canDestroyShip = p.fleet >= 1 && bot.fleet > 0;
      extraButtonsHtml = `
        <div class="flex flex-wrap gap-1.5 mt-2">
          <button type="button" data-solo-action="swarm_clear_planet" ${canDestroyCube ? '' : 'disabled'} class="btn-secondary rounded-lg px-2.5 py-1.5 text-xs">⚡ 付 ${2 * str} 戰艦 → 摧毀 1 顆蟲群星球方塊</button>
          <button type="button" data-solo-action="swarm_destroy_ships" ${canDestroyShip ? '' : 'disabled'} class="btn-cyan rounded-lg px-2.5 py-1.5 text-xs">⚡ 付 1 戰艦 → 摧毀 ${destroyShipQty} 艘蟲群戰艦</button>
        </div>
      `;
    }
  } else if (solo.id === 'the_learner') {
    const zCount = (solo.zephrionTechs || []).length;
    statusHtml = `
      <div class="rounded-lg bg-slate-950/80 border border-sky-500/60 p-2 flex flex-wrap items-center gap-2.5 text-xs">
        <img src="${bot.art}" alt="Zephrion" class="w-12 h-12 rounded-lg object-cover border border-sky-400/70 shrink-0"/>
        <div class="min-w-0 flex-1">
          <div class="font-black text-sky-200">${bot.name} · 已研發紅格科技 ${zCount}/12</div>
          <div class="text-[11px] text-slate-200 mt-0.5">戰艦 <strong>${bot.fleet}</strong>/9 · 軍力 <strong>${bot.power}</strong> · 我方科技 <strong>${p.techs.length}/4</strong></div>
          ${solo.lastDieRoll ? `<div class="text-[10.5px] text-amber-200 mt-0.5">上次澤弗翁骰：${solo.lastDieRoll}</div>` : ''}
        </div>
      </div>
    `;
  }

  return `
    <section id="solo-scenario-panel" class="panel-elevated rounded-xl p-2.5 border-amber-400/60">
      <div class="flex flex-wrap items-center justify-between gap-1.5 mb-2">
        <div class="flex items-center gap-1.5">
          <span class="px-2 py-0.5 rounded bg-amber-400/25 border border-amber-400/60 text-amber-200 text-[11px] font-black">單人劇本 ${solo.number}</span>
          <strong class="text-sm text-white">${solo.name}</strong>
          <span class="text-[11px] text-slate-400 hidden sm:inline">(${solo.en})</span>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="text-[11px] font-bold text-cyan-200">目標：${sc ? sc.goalText : ''}</span>
          <button type="button" id="btn-open-solo-advisor" class="btn-advisor-chip rounded-lg px-2 py-1 text-[11px] font-bold shrink-0">✧ 劇本顧問</button>
        </div>
      </div>
      ${statusHtml}
      ${extraButtonsHtml}
    </section>
  `;
}
