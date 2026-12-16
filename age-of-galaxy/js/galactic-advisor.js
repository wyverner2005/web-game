// Galactic Advisor V1.0 — Local strategic analysis engine for Age of Galaxy (銀河開拓史)
// Strictly uses legally visible game state via buildVisibleState(); never modifies game rules or AI behavior.

import { OFFICIAL_FACTIONS, UNIQUE_TECHS } from './official.js?v=v3-2';
import { FACTIONS, PLANET_TYPES, IDEOLOGIES, TRADE_CONTRACTS } from './data.js?v=v3-2';
import { getFactionById, getTechById } from './rules.js?v=v3-10';
import { buildVisibleState, scoreFactionValue } from './ai.js?v=v3-10';
import { getSoloScenarioById } from './solo.js?v=v3-8';

export const ADVISOR_VERSION = '1.1.0';

export const STRATEGIC_ARCHETYPES = {
  tech:      { id: 'tech',      icon: '🔬', name: '科技研發流', short: '科技', color: '#38bdf8' },
  industry:  { id: 'industry',  icon: '⚙️', name: '工業建設流', short: '工業', color: '#fb923c' },
  military:  { id: 'military',  icon: '⚔️', name: '軍事艦隊流', short: '軍事', color: '#fb7185' },
  diplomacy: { id: 'diplomacy', icon: '🤝', name: '外交聲望流', short: '外交', color: '#fde047' },
  culture:   { id: 'culture',   icon: '💎', name: '文化探索流', short: '文化', color: '#c084fc' },
  expansion: { id: 'expansion', icon: '🌍', name: '殖民擴張流', short: '殖民', color: '#34d399' },
  hybrid:    { id: 'hybrid',    icon: '✦',  name: '混合協同流', short: '協同', color: '#818cf8' },
};

// Initial heuristic weights (sum = 1.00). Normal mode proportionally redistributes scenarioFit (5%).
export const BASE_ADVISOR_WEIGHTS = {
  synergy: 0.30,
  endgame: 0.25,
  economy: 0.15,
  mapFit: 0.10,
  techGrowth: 0.10,
  opening: 0.05,
  scenarioFit: 0.05,
};

export function getEffectiveWeights(hasScenario = false) {
  if (hasScenario) return { ...BASE_ADVISOR_WEIGHTS };
  const nonScenarioTotal = 1 - BASE_ADVISOR_WEIGHTS.scenarioFit;
  return {
    synergy: +(BASE_ADVISOR_WEIGHTS.synergy / nonScenarioTotal).toFixed(4),
    endgame: +(BASE_ADVISOR_WEIGHTS.endgame / nonScenarioTotal).toFixed(4),
    economy: +(BASE_ADVISOR_WEIGHTS.economy / nonScenarioTotal).toFixed(4),
    mapFit: +(BASE_ADVISOR_WEIGHTS.mapFit / nonScenarioTotal).toFixed(4),
    techGrowth: +(BASE_ADVISOR_WEIGHTS.techGrowth / nonScenarioTotal).toFixed(4),
    opening: +(BASE_ADVISOR_WEIGHTS.opening / nonScenarioTotal).toFixed(4),
    scenarioFit: 0,
  };
}

const PLANET_ZH = {
  oceanic: '海洋',
  verdant: '溫暖',
  desert: '沙漠',
  volcanic: '火山',
  arctic: '極地',
  barren: '荒蕪',
};

const ALL_FIVE_PLANETS = ['arctic', 'oceanic', 'verdant', 'desert', 'volcanic'];

const UNIQUE_TECHS_BY_FACTION = UNIQUE_TECHS.reduce((acc, t) => {
  (acc[t.factionId] ||= []).push(t.id);
  return acc;
}, {});

const POWER_UNIQUE_TECH_IDS = new Set(
  UNIQUE_TECHS.filter(t => (t.instant?.power || 0) > 0).map(t => t.id)
);

// Hand-verified structured strategic profiles for ALL 45 official factions (40 base + 5 promo).
// Every ability name, trigger, cost, and effect strictly matches official.js & rules.js.
export const FACTION_PROFILES = {
  // === SCIENCE (9) ===
  zephrion: {
    tags: ['tech_skip_prereq', 'unique_tech_1', 'research_gen', 'prestige_gen', 'tech_core'],
    produces: ['research', 'prestige'],
    consumes: ['credits'],
    planetFocus: [],
    adaptPlanets: ['arctic'],
    joinTiming: 'early',
    chiefBias: 9,
    orderReason: '「創新精神」早期即可略過高階科技前置，且「量子物理學」可盡早補充 3 發現與 2 聲望',
    archetypeAffinities: { tech: 96, industry: 38, military: 32, diplomacy: 45, culture: 52, expansion: 34 },
    ratings: { tech: 95, economy: 55, military: 38, colonize: 42, endgame: 76, opening: 70, flexibility: 82 },
    shortRole: '跳前置科技核心',
    keyAbilitySummary: '創新精神：研發略過前置（成本照付）；量子物理學（專屬科技）：立即 +3 發現、+2 聲望',
    weaknessNote: '略過前置仍須付全額研發成本，缺乏經濟或減費支援時容易缺金錢',
  },
  psykrio: {
    tags: ['tech_discount', 'unique_tech_1', 'power_gen', 'fleet_retention', 'tech_core'],
    produces: ['power'],
    consumes: ['research'],
    planetFocus: [],
    adaptPlanets: ['arctic'],
    joinTiming: 'early',
    chiefBias: 12,
    orderReason: '「超群智識」讓每次研發少付 2 金錢，越早入盟累積省金越多',
    archetypeAffinities: { tech: 98, industry: 50, military: 66, diplomacy: 40, culture: 55, expansion: 42 },
    ratings: { tech: 96, economy: 78, military: 68, colonize: 44, endgame: 82, opening: 78, flexibility: 88 },
    shortRole: '研發減費＋護盾留艦',
    keyAbilitySummary: '超群智識：每次研發少付 2 金錢；能量護盾（專屬科技）：永久 +1 軍力且戰後額外保留最多 2 戰艦',
    weaknessNote: '本身不直接產發現或影響力，需要搭配發現來源來發揮多次研發優勢',
  },
  ophrellic: {
    tags: ['join_once', 'relic_gen', 'research_gen', 'influence_gen', 'adv_tech_trigger'],
    produces: ['relics', 'research', 'influence'],
    consumes: ['credits'],
    planetFocus: [],
    adaptPlanets: ['volcanic'],
    joinTiming: 'early',
    chiefBias: 4,
    orderReason: '入盟即得 2 文物與 1 發現，且須在研發高階科技前入盟以觸發「心靈感應」',
    archetypeAffinities: { tech: 84, industry: 32, military: 25, diplomacy: 64, culture: 86, expansion: 30 },
    ratings: { tech: 80, economy: 45, military: 22, colonize: 36, endgame: 78, opening: 58, flexibility: 70 },
    shortRole: '文物起手＋高科產影響',
    keyAbilitySummary: '遠古傳承（入盟一次）：+2 文物、+1 發現；心靈感應：每完成 1 項高階科技 +1 影響力',
    weaknessNote: '無登場金錢與戰艦，R1 若單靠自身作為首席，開局現金與艦隊偏緊',
  },
  human: {
    tags: ['colonize_trigger', 'research_gen', 'trade_boost', 'influence_gen', 'prestige_gen'],
    produces: ['research', 'influence', 'prestige'],
    consumes: ['credits'],
    planetFocus: [],
    adaptPlanets: ['verdant'],
    joinTiming: 'early',
    chiefBias: 7,
    orderReason: '「好奇心」在前期殖民即可用 1 金錢換發現，越早入盟滾動效益越大',
    archetypeAffinities: { tech: 72, industry: 42, military: 32, diplomacy: 78, culture: 58, expansion: 74 },
    ratings: { tech: 72, economy: 60, military: 35, colonize: 72, endgame: 68, opening: 70, flexibility: 86 },
    shortRole: '殖民換發現＋貿易外交',
    keyAbilitySummary: '好奇心：殖民時另付 1 金錢 +1 發現；外交手腕：貿易時另付 2 金錢選 +1 影響力或 +1 聲望',
    weaknessNote: '兩項能力皆須額外支付金錢，若聯盟缺乏現金或減費支援容易資金吃緊',
  },
  legarchaea: {
    tags: ['prod_credits', 'planet_oceanic', 'unique_tech_1', 'power_gen', 'protection'],
    produces: ['credits', 'power'],
    consumes: [],
    planetFocus: ['oceanic'],
    adaptPlanets: ['oceanic'],
    joinTiming: 'early',
    chiefBias: 6,
    orderReason: '早期殖民海洋星球即可透過「水生作物」每輪穩定領金錢',
    archetypeAffinities: { tech: 68, industry: 66, military: 54, diplomacy: 48, culture: 44, expansion: 68 },
    ratings: { tech: 66, economy: 78, military: 56, colonize: 64, endgame: 66, opening: 66, flexibility: 64 },
    shortRole: '海洋經濟＋水穹護盾',
    keyAbilitySummary: '水生作物：每輪生產每顆海洋星球 +2 金錢；水穹護盾（專屬科技）：永久 +1 軍力並保護海洋與極地星球',
    weaknessNote: '高度依賴星圖上的海洋星球數量，若揭露星系缺少海洋球則經濟收益下滑',
  },
  tekhlifa: {
    tags: ['unique_tech_2', 'colonize_discount', 'develop_discount', 'industry_gen', 'prestige_gen', 'tech_core'],
    produces: ['industry', 'prestige'],
    consumes: ['credits', 'research', 'ap_heavy'],
    planetFocus: [],
    adaptPlanets: ['desert'],
    joinTiming: 'early',
    chiefBias: 8,
    orderReason: '擁有 2 項強力專屬高階科技，提早入盟可搶先研發「奈米建造」大幅壓低殖民與發展成本',
    archetypeAffinities: { tech: 90, industry: 88, military: 35, diplomacy: 44, culture: 40, expansion: 84 },
    ratings: { tech: 88, economy: 86, military: 36, colonize: 82, endgame: 84, opening: 72, flexibility: 78 },
    shortRole: '雙專屬科技減費引擎',
    keyAbilitySummary: '奈米建造（專屬科技）：殖民或發展少付 3 金錢；暗物質動力（專屬科技）：立即 +2 生產力、+2 聲望',
    weaknessNote: '兩項能力皆綁定專屬高階科技，前期需投入 2 次研發行動與發現資源才能啟動',
  },
  'inor-xelids': {
    tags: ['free_exchange', 'research_spend', 'fleet_gen', 'develop_discount', 'tech_scaling'],
    produces: ['fleet'],
    consumes: ['research'],
    planetFocus: [],
    adaptPlanets: ['oceanic'],
    joinTiming: 'mid',
    chiefBias: -3,
    orderReason: '「變形戰艦」需發現驅動、「活性金屬」依已完成科技減費，第 2 順位招募銜接更順',
    archetypeAffinities: { tech: 74, industry: 72, military: 76, diplomacy: 30, culture: 42, expansion: 46 },
    ratings: { tech: 70, economy: 62, military: 76, colonize: 46, endgame: 66, opening: 50, flexibility: 70 },
    shortRole: '發現轉戰艦＋科技減發展',
    keyAbilitySummary: '變形戰艦（自由行動）：付 1 發現得 2 戰艦；活性金屬：發展時每滿 2 科技少付 1 金錢',
    weaknessNote: '登場僅 1 戰艦、無金錢，缺乏發現產出時難以發揮「變形戰艦」爆發力',
  },
  voicavus: {
    tags: ['join_once', 'late_join_scaling', 'industry_gen', 'unique_tech_1', 'relic_gen', 'explore_boost'],
    produces: ['industry', 'relics'],
    consumes: ['credits', 'research', 'fleet'],
    planetFocus: [],
    adaptPlanets: ['arctic'],
    joinTiming: 'late',
    chiefBias: -18,
    orderReason: '「合成複製」依入盟時已完成科技數加生產力；作為首席只得 0 產能，強烈建議第 2–3 順位入盟',
    archetypeAffinities: { tech: 80, industry: 74, military: 30, diplomacy: 36, culture: 84, expansion: 42 },
    ratings: { tech: 78, economy: 72, military: 32, colonize: 42, endgame: 78, opening: 46, flexibility: 66 },
    shortRole: '後手科技轉產能＋專屬探索',
    keyAbilitySummary: '合成複製（入盟一次）：每項已完成科技 +1 生產力；深空望遠鏡（專屬科技）：+2 文物並放 2 枚專屬探索標記',
    weaknessNote: '不適合擔任首席（會浪費「合成複製」），且探索 2 枚專屬標記需具備軍力 ≥ 1 與戰艦',
  },
  collective: {
    tags: ['tech_trigger', 'influence_spend', 'fleet_gen', 'research_gen', 'unique_tech_1', 'planet_diversity', 'prestige_gen'],
    produces: ['fleet', 'research', 'prestige'],
    consumes: ['influence', 'credits'],
    planetFocus: [],
    adaptPlanets: ['volcanic'],
    joinTiming: 'mid',
    chiefBias: -2,
    orderReason: '「集體智慧」需影響力配合每次研發，「異星生物學」待星球種類豐富後研發收益更高',
    archetypeAffinities: { tech: 86, industry: 40, military: 68, diplomacy: 52, culture: 52, expansion: 74 },
    ratings: { tech: 84, economy: 56, military: 68, colonize: 66, endgame: 76, opening: 58, flexibility: 72 },
    shortRole: '研發爆艦＋多星種聲望',
    keyAbilitySummary: '集體智慧：每次研發可另付 1 影響力得 2 戰艦與 1 發現；異星生物學（專屬科技）：每種星球類型 +1 聲望',
    weaknessNote: '無穩定影響力來源時「集體智慧」難以常態觸發，且「異星生物學」要求多樣星球適應',
  },

  // === DIPLOMACY (9) ===
  auralis: {
    tags: ['influence_trigger', 'credit_gen', 'nominate_boost', 'diplomacy_core'],
    produces: ['credits'],
    consumes: ['influence'],
    planetFocus: [],
    adaptPlanets: ['verdant'],
    joinTiming: 'early',
    chiefBias: 10,
    orderReason: '登場給 3 金錢 1 戰艦，且先入盟可讓後續入盟給影響力的夥伴立刻觸發「高效管理」+1 金錢',
    archetypeAffinities: { tech: 42, industry: 52, military: 32, diplomacy: 96, culture: 44, expansion: 54 },
    ratings: { tech: 44, economy: 80, military: 36, colonize: 54, endgame: 74, opening: 84, flexibility: 82 },
    shortRole: '影響變現＋低費提名',
    keyAbilitySummary: '高效管理：每次取得影響力額外 +1 金錢；領袖魅力：每次提名少付 1 影響力（降至 2）',
    weaknessNote: '本身不直接產出影響力，且提名仍須先擁有至少 1 顆已發展星球（星港）',
  },
  celestavis: {
    tags: ['explore_boost', 'research_gen', 'nominate_boost', 'tech_scaling', 'prestige_gen'],
    produces: ['research', 'prestige'],
    consumes: ['fleet', 'influence'],
    planetFocus: [],
    adaptPlanets: ['arctic'],
    joinTiming: 'early',
    chiefBias: 4,
    orderReason: '早期探索即可額外累積發現，搭配星港與科技後透過「博學」提名放大聲望',
    archetypeAffinities: { tech: 78, industry: 38, military: 36, diplomacy: 82, culture: 78, expansion: 44 },
    ratings: { tech: 78, economy: 52, military: 38, colonize: 44, endgame: 72, opening: 68, flexibility: 72 },
    shortRole: '探索產發現＋科技提名',
    keyAbilitySummary: '探險家：每次探索額外 +1 發現；博學：每次提名時每滿 2 項科技額外 +1 聲望',
    weaknessNote: '探索異象需軍力 ≥ 1，若聯盟缺少軍力來源會延遲「探險家」啟動時機',
  },
  mobesus: {
    tags: ['trade_boost', 'credit_gen', 'free_exchange', 'relic_spend', 'economy_core'],
    produces: ['credits'],
    consumes: ['influence', 'relics'],
    planetFocus: [],
    adaptPlanets: ['oceanic'],
    joinTiming: 'early',
    chiefBias: 12,
    orderReason: '登場直接提供 5 金錢（全陣營最高起始現金），擔任首席可大幅加速 R1 節奏',
    archetypeAffinities: { tech: 48, industry: 66, military: 34, diplomacy: 82, culture: 46, expansion: 62 },
    ratings: { tech: 48, economy: 92, military: 30, colonize: 58, endgame: 66, opening: 94, flexibility: 82 },
    shortRole: '高金起手＋貿易商會',
    keyAbilitySummary: '精明商人：每次貿易額外 +1 金錢；務實交易（自由行動）：付 1 文物得 5 金錢',
    weaknessNote: '本身缺乏直接得分機制，且「務實交易」消耗文物會與文化流終局計分競爭',
  },
  vlandeur: {
    tags: ['join_once', 'influence_gen', 'prod_prestige', 'relic_payoff', 'prestige_gen'],
    produces: ['influence', 'prestige'],
    consumes: [],
    planetFocus: [],
    adaptPlanets: ['desert'],
    joinTiming: 'early',
    chiefBias: 5,
    orderReason: '入盟即給 2 影響力助開局貿易或提名，早早入盟也讓「收藏家」在各輪生產結算文物聲望',
    archetypeAffinities: { tech: 36, industry: 36, military: 24, diplomacy: 84, culture: 86, expansion: 40 },
    ratings: { tech: 38, economy: 56, military: 22, colonize: 44, endgame: 78, opening: 68, flexibility: 72 },
    shortRole: '入盟影響＋文物產聲望',
    keyAbilitySummary: '說服力（入盟一次）：+2 影響力；收藏家：每輪生產每滿 3 件文物 +1 聲望',
    weaknessNote: '若聯盟沒有穩定的文物產出來源，「收藏家」較難在前期達標 3 文物門檻',
  },
  quowen: {
    tags: ['join_once', 'disruption', 'nominate_boost', 'credit_spend', 'diplomacy_core'],
    produces: [],
    consumes: ['credits'],
    planetFocus: [],
    adaptPlanets: ['volcanic'],
    joinTiming: 'mid',
    chiefBias: -8,
    orderReason: '「陰謀」在對手已有手邊戰艦後招募才能發揮削艦價值，建議第 2–3 順位入盟',
    archetypeAffinities: { tech: 34, industry: 58, military: 54, diplomacy: 84, culture: 32, expansion: 44 },
    ratings: { tech: 34, economy: 62, military: 58, colonize: 44, endgame: 72, opening: 64, flexibility: 66 },
    shortRole: '削弱敵艦＋金錢賄賂提名',
    keyAbilitySummary: '陰謀（入盟一次）：每位有戰艦的對手各失 1 艘；賄賂：提名可改付 5 金錢替代影響力',
    weaknessNote: '「賄賂」仍需先建星港且每次耗 5 金錢，缺乏經濟引擎時難以連續提名',
  },
  cheiki: {
    tags: ['colonize_discount', 'free_exchange', 'credit_spend', 'influence_gen', 'prestige_gen', 'expansion_core'],
    produces: ['influence', 'prestige'],
    consumes: ['credits'],
    planetFocus: [],
    adaptPlanets: ['verdant'],
    joinTiming: 'early',
    chiefBias: 10,
    orderReason: '「高生育力」讓前期殖民幾乎免費（-2 金錢最低至 0），早入盟即可快速鋪開星球',
    archetypeAffinities: { tech: 44, industry: 66, military: 30, diplomacy: 86, culture: 52, expansion: 96 },
    ratings: { tech: 46, economy: 84, military: 28, colonize: 95, endgame: 82, opening: 84, flexibility: 86 },
    shortRole: '低費廣鋪＋金錢轉聲望',
    keyAbilitySummary: '高生育力：每次殖民少付 2 金錢（最低 0）；慷慨捐助（自由行動）：付 5 金錢得 1 影響力與 1 聲望',
    weaknessNote: '本身無軍事能力，快速擴張後若艦隊不足，外圍未保護據點易成戰爭目標',
  },
  mersoma: {
    tags: ['planet_oceanic', 'planet_verdant', 'influence_gen', 'unique_tech_1', 'prestige_gen'],
    produces: ['influence', 'prestige'],
    consumes: ['credits', 'research'],
    planetFocus: ['oceanic', 'verdant'],
    adaptPlanets: ['oceanic'],
    joinTiming: 'early',
    chiefBias: 5,
    orderReason: '在殖民海洋星球前先入盟才能觸發「海洋主宰」+1 影響力，「海洋生態學」留待中後期收割聲望',
    archetypeAffinities: { tech: 56, industry: 42, military: 44, diplomacy: 82, culture: 46, expansion: 84 },
    ratings: { tech: 58, economy: 58, military: 46, colonize: 80, endgame: 76, opening: 70, flexibility: 62 },
    shortRole: '海洋產影響＋生態爆聲望',
    keyAbilitySummary: '海洋主宰：每取得 1 顆海洋星球 +1 影響力；海洋生態學（專屬科技）：海洋＋溫暖星球每顆 +1 聲望',
    weaknessNote: '高度依賴星圖中的海洋與溫暖星球密度，且需有溫暖適應或棄牌支援才好衝高專屬科技得分',
  },
  drorda: {
    tags: ['join_once', 'power_gen', 'war_skip_payoff', 'credit_gen', 'prestige_gen'],
    produces: ['power', 'credits', 'prestige'],
    consumes: [],
    planetFocus: [],
    adaptPlanets: ['verdant'],
    joinTiming: 'early',
    chiefBias: 11,
    orderReason: '登場 2 戰艦 2 金錢外加「卓越指揮官」永久 +1 軍力，R1 即可探索異象並卡住戰爭優勢',
    archetypeAffinities: { tech: 40, industry: 46, military: 76, diplomacy: 82, culture: 58, expansion: 50 },
    ratings: { tech: 42, economy: 72, military: 80, colonize: 52, endgame: 72, opening: 90, flexibility: 84 },
    shortRole: '開局軍力＋和平霸主收益',
    keyAbilitySummary: '卓越指揮官（入盟一次）：永久 +1 軍力；正義：戰爭霸主放棄佔領時額外 +2 金錢、+1 聲望',
    weaknessNote: '「正義」鼓勵放棄佔領星球，與軍事意識形態或「格諾克斯」等佔領型能力存在路線分歧',
  },
  ikhnopede: {
    tags: ['tech_discount_power', 'nominate_boost', 'industry_spend', 'fleet_gen', 'prestige_gen'],
    produces: ['fleet', 'prestige'],
    consumes: ['influence', 'industry'],
    planetFocus: [],
    adaptPlanets: ['desert'],
    joinTiming: 'early',
    chiefBias: 7,
    orderReason: '登場 3 戰艦 2 金錢相當厚實，早期研發雷射／電漿／軍力專屬科技皆可享 -2 金錢折扣',
    archetypeAffinities: { tech: 68, industry: 50, military: 84, diplomacy: 82, culture: 36, expansion: 44 },
    ratings: { tech: 68, economy: 64, military: 84, colonize: 46, endgame: 74, opening: 84, flexibility: 74 },
    shortRole: '軍科減費＋提名補艦',
    keyAbilitySummary: '軍事科學家：研發加軍力科技少付 2 金錢；政治攻勢：提名時另付 1 生產力得 3 戰艦與 1 聲望',
    weaknessNote: '「政治攻勢」會消耗寶貴生產力，需搭配產能來源並建立星港才好發動',
  },

  // === INDUSTRY (9) ===
  zahaleon: {
    tags: ['develop_discount', 'prod_fleet', 'starport_scaling', 'industry_core'],
    produces: ['fleet'],
    consumes: ['credits'],
    planetFocus: [],
    adaptPlanets: ['volcanic'],
    joinTiming: 'early',
    chiefBias: 8,
    orderReason: '「工業家」發展減費與「戰艦製造商」星港產艦越早成型，滾雪球效益越顯著',
    archetypeAffinities: { tech: 38, industry: 96, military: 80, diplomacy: 44, culture: 34, expansion: 64 },
    ratings: { tech: 40, economy: 80, military: 78, colonize: 62, endgame: 82, opening: 74, flexibility: 82 },
    shortRole: '星港減費＋每輪產戰艦',
    keyAbilitySummary: '工業家：每次發展少付 1 金錢；戰艦製造商：每輪生產每顆已發展星球 +1 戰艦',
    weaknessNote: '需要盡快升級星港才能啟動產艦循環，且星港若無保護容易遭戰爭霸主盯上',
  },
  'feimur-v5': {
    tags: ['fleet_loss_trigger', 'credit_gen', 'develop_discount', 'industry_spend', 'industry_core'],
    produces: ['credits'],
    consumes: ['industry'],
    planetFocus: [],
    adaptPlanets: ['arctic'],
    joinTiming: 'mid',
    chiefBias: -5,
    orderReason: '登場僅 1 金錢；建議第 2 順位入盟，待累積產能或艦隊循環後發動「快速建設」與「回收程序」',
    archetypeAffinities: { tech: 36, industry: 92, military: 64, diplomacy: 40, culture: 36, expansion: 62 },
    ratings: { tech: 38, economy: 82, military: 60, colonize: 60, endgame: 76, opening: 46, flexibility: 76 },
    shortRole: '產能直建星港＋損艦回收',
    keyAbilitySummary: '回收程序：同時損失 ≥1 戰艦合計 +2 金錢（佔領不算）；快速建設：發展可改付 2 生產力替代金錢',
    weaknessNote: '開局現金偏低，且過度消耗生產力發展星港可能壓縮後續紀元的金錢產出',
  },
  mazarfa: {
    tags: ['trade_boost', 'planet_desert', 'credit_gen', 'free_exchange', 'industry_spend'],
    produces: ['credits'],
    consumes: ['influence', 'industry'],
    planetFocus: ['desert'],
    adaptPlanets: ['desert'],
    joinTiming: 'mid',
    chiefBias: -1,
    orderReason: '需先鋪設沙漠星球與取得影響力後，「香料商人」貿易補金才最具爆發力',
    archetypeAffinities: { tech: 40, industry: 72, military: 32, diplomacy: 74, culture: 42, expansion: 62 },
    ratings: { tech: 40, economy: 84, military: 30, colonize: 58, endgame: 64, opening: 60, flexibility: 62 },
    shortRole: '沙漠貿易金庫＋產能變現',
    keyAbilitySummary: '香料商人：每次貿易每顆沙漠星球額外 +2 金錢；機械師（自由行動）：付 1 生產力得 1 金錢',
    weaknessNote: '若星圖缺少沙漠星球或聯盟缺乏影響力執行貿易，核心經濟能力難以發揮',
  },
  picocivis: {
    tags: ['multi_planet_adapt', 'develop_trigger', 'research_spend', 'industry_gen', 'relic_gen', 'expansion_core'],
    produces: ['industry', 'relics'],
    consumes: ['research'],
    planetFocus: ['verdant', 'oceanic', 'desert'],
    adaptPlanets: ['verdant', 'oceanic', 'desert'],
    joinTiming: 'early',
    chiefBias: 9,
    orderReason: '「適應力」單卡覆蓋溫暖、海洋、沙漠三色星球，開局入盟立刻大幅拓寬可選目標',
    archetypeAffinities: { tech: 48, industry: 88, military: 30, diplomacy: 42, culture: 74, expansion: 92 },
    ratings: { tech: 50, economy: 72, military: 28, colonize: 92, endgame: 80, opening: 74, flexibility: 92 },
    shortRole: '三色適應＋發展換產能文物',
    keyAbilitySummary: '適應力：可殖民溫暖、海洋、沙漠星球；地下殖民地：發展時另付 1 發現得 1 生產力與 1 文物',
    weaknessNote: '登場僅 1 金錢，且「地下殖民地」需搭配發現來源與降費手段才能頻繁觸發',
  },
  ghusama: {
    tags: ['planet_desert', 'develop_discount', 'trade_boost', 'credit_spend', 'relic_gen'],
    produces: ['relics'],
    consumes: ['credits', 'influence'],
    planetFocus: ['desert'],
    adaptPlanets: ['desert'],
    joinTiming: 'early',
    chiefBias: 9,
    orderReason: '登場 4 金錢 1 戰艦開局流暢，可早早搶占沙漠星球以低費 4 金錢發展星港',
    archetypeAffinities: { tech: 38, industry: 84, military: 36, diplomacy: 68, culture: 80, expansion: 68 },
    ratings: { tech: 38, economy: 84, military: 38, colonize: 68, endgame: 76, opening: 86, flexibility: 72 },
    shortRole: '沙漠低費星港＋黑市文物',
    keyAbilitySummary: '沙漠經濟：發展沙漠星球少付 3 金錢；黑市：每次貿易可另付 2 金錢得 1 文物',
    weaknessNote: '「沙漠經濟」受限於星圖沙漠星球數量，「黑市」則同時需要影響力與現金支撐',
  },
  usud: {
    tags: ['barren_synergy', 'develop_trigger', 'industry_gen', 'unique_tech_1', 'power_gen'],
    produces: ['industry', 'power'],
    consumes: ['credits', 'research'],
    planetFocus: ['barren'],
    adaptPlanets: ['oceanic'],
    joinTiming: 'mid',
    chiefBias: 1,
    orderReason: '「稀有晶礦開採」需先研發「行星改造」並發展荒蕪星球，搭配「離子砲」+2 軍力屬中盤發力型',
    archetypeAffinities: { tech: 62, industry: 84, military: 76, diplomacy: 32, culture: 36, expansion: 64 },
    ratings: { tech: 62, economy: 72, military: 76, colonize: 60, endgame: 72, opening: 64, flexibility: 66 },
    shortRole: '荒蕪星港爆產能＋離子砲',
    keyAbilitySummary: '稀有晶礦開採：發展荒蕪星球額外 +2 生產力；離子砲（專屬科技）：永久 +2 軍力',
    weaknessNote: '開採荒蕪星球必須先研發「行星改造」，若星圖缺乏荒蕪星則產能成長受限',
  },
  kratox7: {
    tags: ['tech_discount_rival', 'unique_tech_1', 'develop_trigger', 'industry_gen', 'fleet_gen', 'industry_core'],
    produces: ['industry', 'fleet'],
    consumes: ['credits', 'research'],
    planetFocus: [],
    adaptPlanets: ['volcanic'],
    joinTiming: 'mid',
    chiefBias: -5,
    orderReason: '「駭客」需等對手先完成科技才能少付 3 金錢，且「人工智慧中樞」須在大量發展前研發完成',
    archetypeAffinities: { tech: 78, industry: 94, military: 74, diplomacy: 36, culture: 34, expansion: 60 },
    ratings: { tech: 76, economy: 80, military: 74, colonize: 58, endgame: 82, opening: 54, flexibility: 76 },
    shortRole: '駭客偷科＋AI中樞產艦',
    keyAbilitySummary: '駭客：研發對手已完成科技少付 3 金錢；人工智慧中樞（專屬科技）：發展額外 +1 生產力、+2 戰艦',
    weaknessNote: '「駭客」在無人搶先研發時無法省金（2 人局對手科技較少時觸發機會偏低）',
  },
  jamaireh: {
    tags: ['unique_tech_2', 'industry_gen', 'influence_gen', 'relic_gen', 'endgame_planet_vp', 'industry_core'],
    produces: ['industry', 'influence', 'relics'],
    consumes: ['credits', 'research', 'ap_heavy'],
    planetFocus: [],
    adaptPlanets: ['desert'],
    joinTiming: 'early',
    chiefBias: 7,
    orderReason: '登場 2 戰艦 3 金錢起手佳，且需安排 2 次研發行動依序完成「銀河協定」與「銀河網絡」',
    archetypeAffinities: { tech: 78, industry: 94, military: 40, diplomacy: 56, culture: 58, expansion: 92 },
    ratings: { tech: 78, economy: 74, military: 42, colonize: 86, endgame: 96, opening: 78, flexibility: 76 },
    shortRole: '銀河網絡終局雙倍星球分',
    keyAbilitySummary: '銀河協定（專屬科技）：+1 產能、+1 影響、+1 文物；銀河網絡（前置協定）：終局據點 +1 分、星港 +2 分',
    weaknessNote: '「銀河網絡」需先完成「銀河協定」（除非搭配澤弗翁跳前置），兩次高階研發消耗較大',
  },
  guliee: {
    tags: ['free_exchange', 'research_spend', 'credit_gen', 'prod_research', 'research_gen', 'industry_core'],
    produces: ['research', 'credits'],
    consumes: ['research'],
    planetFocus: [],
    adaptPlanets: ['arctic'],
    joinTiming: 'early',
    chiefBias: 8,
    orderReason: '開局即有 3 生產力，「地核採掘」從 R1 生產就能穩定每輪 +1 發現，越早入盟累積越多',
    archetypeAffinities: { tech: 84, industry: 84, military: 32, diplomacy: 40, culture: 64, expansion: 48 },
    ratings: { tech: 84, economy: 82, military: 30, colonize: 48, endgame: 72, opening: 74, flexibility: 86 },
    shortRole: '產能轉發現＋發現換金錢',
    keyAbilitySummary: '岩質體（自由行動）：付 1 發現得 2 金錢；地核採掘：每輪生產每滿 3 生產力 +1 發現',
    weaknessNote: '登場僅 1 金錢，且若過度用「岩質體」換金錢會延緩科技研發節奏',
  },

  // === MILITARY (9) ===
  scythe: {
    tags: ['supply_boost', 'credit_gen', 'free_exchange', 'fleet_spend', 'fleet_loss_trigger', 'conquer_enable', 'military_core'],
    produces: ['credits'],
    consumes: ['fleet'],
    planetFocus: [],
    adaptPlanets: ['desert'],
    joinTiming: 'early',
    chiefBias: 7,
    orderReason: '登場直接給 4 戰艦（全陣營最高起始艦隊），可壓制戰爭或隨時發動「群湧」佔領星球',
    archetypeAffinities: { tech: 26, industry: 40, military: 96, diplomacy: 28, culture: 34, expansion: 72 },
    ratings: { tech: 26, economy: 56, military: 95, colonize: 70, endgame: 76, opening: 82, flexibility: 64 },
    shortRole: '四艦開局＋群湧強佔星球',
    keyAbilitySummary: '蟲巢意志：拾荒改得 2 金錢；群湧（自由行動）：付 2 戰艦並用第 3 艘佔領未保護可達星球，+1 金錢',
    weaknessNote: '「群湧」每次消耗 3 戰艦，若無穩定產艦夥伴配合會很快耗乾艦隊並失去戰爭霸主',
  },
  gnox: {
    tags: ['free_exchange', 'fleet_spend', 'fleet_loss_trigger', 'credit_gen', 'conquer_payoff', 'military_core'],
    produces: ['credits'],
    consumes: ['fleet'],
    planetFocus: [],
    adaptPlanets: ['oceanic'],
    joinTiming: 'mid',
    chiefBias: 2,
    orderReason: '需搭配戰艦產出或佔領手段（戰爭霸主／群湧／突襲）才能最大化「海盜」與「熟練掠奪」現金流',
    archetypeAffinities: { tech: 32, industry: 56, military: 90, diplomacy: 36, culture: 34, expansion: 60 },
    ratings: { tech: 32, economy: 78, military: 86, colonize: 58, endgame: 70, opening: 66, flexibility: 68 },
    shortRole: '戰艦變現＋佔領掠奪金錢',
    keyAbilitySummary: '海盜（自由行動）：付 1 戰艦得 2 金錢；熟練掠奪：用戰艦佔領星球時 +3 金錢',
    weaknessNote: '缺乏穩定戰艦補給或戰爭優勢時，「熟練掠奪」不易觸發且賣艦會削弱軍力競爭',
  },
  bjordolf: {
    tags: ['join_once', 'power_gen', 'prod_industry', 'industry_gen', 'fleet_scaling', 'military_core'],
    produces: ['power', 'industry'],
    consumes: [],
    planetFocus: [],
    adaptPlanets: ['verdant'],
    joinTiming: 'early',
    chiefBias: 8,
    orderReason: '入盟即永久 +1 軍力（立即解鎖探索），並從 R1–R2 生產起透過持艦數累積永久生產力',
    archetypeAffinities: { tech: 36, industry: 82, military: 86, diplomacy: 36, culture: 44, expansion: 54 },
    ratings: { tech: 38, economy: 78, military: 84, colonize: 54, endgame: 74, opening: 76, flexibility: 82 },
    shortRole: '開局軍力＋持艦轉產能',
    keyAbilitySummary: '耐用艦體（入盟一次）：永久 +1 軍力；軍備生產：每輪生產手邊每滿 2 戰艦 +1 生產力',
    weaknessNote: '若戰後留艦不足或艦隊常低於 2 艘，「軍備生產」的產能滾動效果會大幅減弱',
  },
  haiqarim: {
    tags: ['power_gen', 'relic_payoff', 'planet_volcanic', 'develop_trigger', 'fleet_gen', 'relic_gen'],
    produces: ['power', 'fleet', 'relics'],
    consumes: ['credits'],
    planetFocus: ['volcanic'],
    adaptPlanets: ['volcanic'],
    joinTiming: 'mid',
    chiefBias: 3,
    orderReason: '登場 3 金錢不錯，在發展火山星球與累積文物後，「遠古信標」與「死亡射線」雙線發力',
    archetypeAffinities: { tech: 38, industry: 66, military: 84, diplomacy: 34, culture: 80, expansion: 54 },
    ratings: { tech: 38, economy: 62, military: 82, colonize: 54, endgame: 76, opening: 68, flexibility: 66 },
    shortRole: '文物轉軍力＋火山星港獎勵',
    keyAbilitySummary: '死亡射線：每滿 2 件文物 +1 軍力（上限 +3）；遠古信標：發展火山星球額外 +1 戰艦、+1 文物',
    weaknessNote: '若星圖缺少火山星球且聯盟缺乏文物來源，軍力與資源產出均容易落後',
  },
  slasher: {
    tags: ['power_gen', 'fleet_scaling', 'free_exchange', 'industry_spend', 'fleet_gen', 'military_core'],
    produces: ['power', 'fleet'],
    consumes: ['industry'],
    planetFocus: [],
    adaptPlanets: ['volcanic'],
    joinTiming: 'early',
    chiefBias: 5,
    orderReason: '登場 2 戰艦即刻透過「軍事規程」提供 +1 軍力，且「基地矩陣」隨時可將多餘產能轉戰艦',
    archetypeAffinities: { tech: 32, industry: 66, military: 96, diplomacy: 30, culture: 36, expansion: 46 },
    ratings: { tech: 32, economy: 58, military: 94, colonize: 46, endgame: 74, opening: 74, flexibility: 72 },
    shortRole: '持艦加軍力＋產能轉戰艦',
    keyAbilitySummary: '軍事規程：手邊每滿 2 戰艦 +1 軍力；基地矩陣（自由行動）：付 1 生產力得 1 戰艦',
    weaknessNote: '登場無金錢，且前期用「基地矩陣」過度消耗生產力會拖慢中期金錢經濟',
  },
  shrynix: {
    tags: ['join_once', 'conquer_enable', 'unique_tech_1', 'power_gen', 'disruption', 'military_core'],
    produces: ['power'],
    consumes: ['credits', 'research', 'fleet'],
    planetFocus: [],
    adaptPlanets: ['arctic'],
    joinTiming: 'flex',
    chiefBias: 4,
    orderReason: '登場 2 戰艦 2 金錢，首席可 R1 突襲空星，或第 2 順位等對手殖民後發動「突襲」強奪星球',
    archetypeAffinities: { tech: 56, industry: 38, military: 94, diplomacy: 32, culture: 38, expansion: 68 },
    ratings: { tech: 56, economy: 56, military: 92, colonize: 64, endgame: 76, opening: 78, flexibility: 74 },
    shortRole: '入盟突襲佔星＋隱形削艦',
    keyAbilitySummary: '突襲（入盟一次）：用 1 戰艦佔領 1 顆未保護可達星球；隱形戰艦（專屬科技）：永久 +1 軍力且對手各失最多 2 戰艦',
    weaknessNote: '「突襲」與「隱形戰艦」皆為一次性爆發，缺乏後續經濟或產艦引擎時續航較弱',
  },
  mutant: {
    tags: ['power_gen', 'planet_diversity', 'prod_fleet', 'prod_research', 'industry_zero_cond'],
    produces: ['power', 'fleet', 'research'],
    consumes: [],
    planetFocus: [],
    adaptPlanets: ['volcanic'],
    joinTiming: 'mid',
    chiefBias: -4,
    orderReason: '開局預設 3 生產力無法立即觸發「突變」，需搭配能消耗生產力的夥伴（費穆爾 V5／裂刃軍／馬扎爾法）或靠多星種撐軍力',
    archetypeAffinities: { tech: 52, industry: 22, military: 84, diplomacy: 28, culture: 42, expansion: 70 },
    ratings: { tech: 52, economy: 42, military: 82, colonize: 66, endgame: 66, opening: 54, flexibility: 52 },
    shortRole: '多星種軍力＋零產能爆發',
    keyAbilitySummary: '基因同化：每滿 2 種星球類型 +1 軍力；突變：每輪生產結束時若生產力為 0，得 2 戰艦與 1 發現',
    weaknessNote: '「突變」要求生產力為 0，與堆疊生產力的工業流衝突，且無消耗產能手段時難以觸發',
  },
  'z-qhikeox': {
    tags: ['prod_disruption', 'disruption', 'unique_tech_1', 'power_gen', 'fleet_discount', 'military_core'],
    produces: ['power'],
    consumes: ['credits', 'research'],
    planetFocus: [],
    adaptPlanets: ['arctic'],
    joinTiming: 'early',
    chiefBias: 7,
    orderReason: '「高度侵略」每輪生產自動讓每位對手失 1 艦，越早入盟壓制越強，「生物船塢」更直接 +3 軍力',
    archetypeAffinities: { tech: 60, industry: 46, military: 98, diplomacy: 32, culture: 32, expansion: 44 },
    ratings: { tech: 60, economy: 64, military: 96, colonize: 44, endgame: 78, opening: 76, flexibility: 72 },
    shortRole: '每輪削敵艦＋生物船塢 +3 軍力',
    keyAbilitySummary: '高度侵略：每輪生產每位對手失 1 戰艦；生物船塢（專屬科技）：永久 +3 軍力，且造艦每艘少付 1 金錢',
    weaknessNote: '若遇對手使用「費穆爾 V5」反而會送對手回收金錢，且本身缺乏直接殖民／星港得分加速',
  },
  yojima: {
    tags: ['protection', 'planet_verdant', 'planet_desert', 'colonize_trigger', 'fleet_spend', 'fleet_loss_trigger', 'relic_gen', 'prestige_gen'],
    produces: ['relics', 'prestige'],
    consumes: ['fleet'],
    planetFocus: ['verdant', 'desert'],
    adaptPlanets: ['verdant'],
    joinTiming: 'early',
    chiefBias: 6,
    orderReason: '開局即保護溫暖與沙漠星球，且每次殖民可將 2 戰艦轉為 1 文物與 1 聲望（合計 2+ 分）',
    archetypeAffinities: { tech: 32, industry: 50, military: 76, diplomacy: 52, culture: 82, expansion: 84 },
    ratings: { tech: 34, economy: 58, military: 74, colonize: 82, endgame: 82, opening: 74, flexibility: 76 },
    shortRole: '溫暖沙漠護盾＋殖民換分',
    keyAbilitySummary: '精銳地面部隊：溫暖與沙漠星球持續受保護；戰士傳統：殖民時可另付 2 戰艦得 1 文物與 1 聲望',
    weaknessNote: '頻繁發動「戰士傳統」會快速耗損戰艦，需要產艦夥伴支撐才能同時保住戰爭地位',
  },

  // === CULTURE / EXPLORE (9) ===
  sojourner: {
    tags: ['colonize_trigger', 'ap_cheat', 'explore_boost', 'credit_gen', 'culture_core'],
    produces: ['credits'],
    consumes: ['fleet', 'credits', 'research'],
    planetFocus: [],
    adaptPlanets: ['verdant'],
    joinTiming: 'early',
    chiefBias: 5,
    orderReason: '「遊牧」可藉殖民順帶免費執行研發或考古節省行動點，「流浪者」探索 +3 金錢補經濟',
    archetypeAffinities: { tech: 78, industry: 34, military: 32, diplomacy: 40, culture: 94, expansion: 72 },
    ratings: { tech: 78, economy: 70, military: 34, colonize: 68, endgame: 76, opening: 64, flexibility: 76 },
    shortRole: '遊牧省行動點＋探索賺金',
    keyAbilitySummary: '遊牧：殖民時可收回另一顆僅殖民星方塊，立即研發或考古（成本照付）；流浪者：探索額外 +3 金錢',
    weaknessNote: '「遊牧」會退回已殖民星球方塊且成本照付，而「流浪者」需軍力 ≥ 1 才能開始探索',
  },
  dhafizah: {
    tags: ['join_once', 'influence_gen', 'prestige_gen', 'retrieve_discount', 'relic_gen', 'culture_core'],
    produces: ['influence', 'prestige', 'relics'],
    consumes: ['credits', 'research'],
    planetFocus: [],
    adaptPlanets: ['desert'],
    joinTiming: 'mid',
    chiefBias: 1,
    orderReason: '入盟即送 1 影響與 1 聲望，搭配發現來源後透過「歷史學家」以每件 2 金錢高效率考古文物',
    archetypeAffinities: { tech: 46, industry: 38, military: 24, diplomacy: 68, culture: 94, expansion: 42 },
    ratings: { tech: 46, economy: 66, military: 22, colonize: 44, endgame: 80, opening: 60, flexibility: 70 },
    shortRole: '低費考古文物＋雙重入盟獎',
    keyAbilitySummary: '美德（入盟一次）：+1 影響力、+1 聲望；歷史學家：考古每取得 1 件文物少付 1 金錢（降至 2 金）',
    weaknessNote: '登場僅 1 金錢且本身不產發現，需搭配發現產出來源才能連續考古',
  },
  morosol: {
    tags: ['prod_industry', 'planet_volcanic', 'planet_desert', 'develop_trigger', 'industry_gen', 'research_gen'],
    produces: ['industry', 'research'],
    consumes: ['credits'],
    planetFocus: ['volcanic', 'desert'],
    adaptPlanets: ['volcanic'],
    joinTiming: 'early',
    chiefBias: 6,
    orderReason: '早期殖民並發展火山／沙漠星球可讓「地熱動力」與「深層地核開採」雙重拉高產能與發現',
    archetypeAffinities: { tech: 68, industry: 92, military: 34, diplomacy: 36, culture: 58, expansion: 68 },
    ratings: { tech: 66, economy: 84, military: 32, colonize: 64, endgame: 74, opening: 66, flexibility: 68 },
    shortRole: '火山產能引擎＋發展產發現',
    keyAbilitySummary: '地熱動力：每輪生產每顆火山星球 +1 生產力；深層地核開採：發展火山或沙漠星球額外 +1 生產力、+1 發現',
    weaknessNote: '高度依賴星圖上的火山與沙漠星球分佈，且屬於文化意識形態但本身不直接產文物',
  },
  wudu: {
    tags: ['prod_research', 'planet_verdant', 'research_gen', 'colonize_trigger', 'relic_gen', 'culture_core'],
    produces: ['research', 'relics'],
    consumes: ['credits'],
    planetFocus: ['verdant'],
    adaptPlanets: ['verdant'],
    joinTiming: 'early',
    chiefBias: 8,
    orderReason: '「守成」在同星系連鋪星球即可白拿文物，早入盟搭配溫暖星球每輪穩定產發現',
    archetypeAffinities: { tech: 80, industry: 44, military: 28, diplomacy: 42, culture: 94, expansion: 84 },
    ratings: { tech: 80, economy: 62, military: 26, colonize: 80, endgame: 84, opening: 74, flexibility: 80 },
    shortRole: '同星系拿文物＋溫暖產發現',
    keyAbilitySummary: '生態學家：每輪生產每顆溫暖星球 +1 發現；守成：在已有己方星球的星系再殖民時，+1 文物',
    weaknessNote: '要頻繁觸發「守成」需要多星球適應能力覆蓋同一星系內不同種類的星球',
  },
  ujamba: {
    tags: ['join_once', 'relic_gen', 'industry_gen', 'trade_boost', 'research_spend', 'industry_spend', 'prestige_gen'],
    produces: ['relics', 'industry', 'prestige'],
    consumes: ['influence', 'research', 'industry'],
    planetFocus: [],
    adaptPlanets: ['oceanic'],
    joinTiming: 'early',
    chiefBias: 7,
    orderReason: '入盟即得 1 生產力（R1 起直接 4 產能！）與 1 文物，早入盟經濟收益累積最多',
    archetypeAffinities: { tech: 42, industry: 66, military: 26, diplomacy: 78, culture: 76, expansion: 46 },
    ratings: { tech: 44, economy: 78, military: 26, colonize: 48, endgame: 76, opening: 80, flexibility: 76 },
    shortRole: '起手四產能＋貿易換聲望',
    keyAbilitySummary: '繁榮部落（入盟一次）：+1 文物、+1 生產力；工藝：每次貿易可另付 1 發現或 1 生產力得 1 聲望',
    weaknessNote: '「工藝」需透過貿易合約觸發，若聯盟缺乏影響力則較難多次將資源轉換成聲望',
  },
  ichorpion: {
    tags: ['join_once', 'influence_gen', 'disruption', 'free_exchange', 'research_spend', 'relic_gen', 'culture_core'],
    produces: ['influence', 'relics'],
    consumes: ['research'],
    planetFocus: [],
    adaptPlanets: ['oceanic'],
    joinTiming: 'mid',
    chiefBias: -6,
    orderReason: '「心靈控制」在對手累積影響力後入盟才具干擾力，且「心靈共振」需先建立發現產出',
    archetypeAffinities: { tech: 64, industry: 34, military: 32, diplomacy: 64, culture: 94, expansion: 38 },
    ratings: { tech: 62, economy: 56, military: 32, colonize: 40, endgame: 82, opening: 56, flexibility: 70 },
    shortRole: '削敵影響＋發現直轉文物',
    keyAbilitySummary: '心靈控制（入盟一次）：我方 +1 影響力、對手各 -1 影響力；心靈共振（自由行動）：付 2 發現得 1 文物',
    weaknessNote: '本身不產發現，若缺乏穩定發現產出引擎則「心靈共振」難以轉出大量文物',
  },
  rt182: {
    tags: ['multi_planet_adapt', 'unique_tech_1', 'relic_gen', 'explore_boost', 'research_gen', 'expansion_core', 'culture_core'],
    produces: ['relics', 'research'],
    consumes: ['credits', 'fleet'],
    planetFocus: ALL_FIVE_PLANETS,
    adaptPlanets: ALL_FIVE_PLANETS,
    joinTiming: 'early',
    chiefBias: 11,
    orderReason: '「極度適應」單張即可殖民全部 5 種普通星球並附帶 2 戰艦，擔任首席能徹底解放殖民路線',
    archetypeAffinities: { tech: 66, industry: 54, military: 44, diplomacy: 44, culture: 94, expansion: 98 },
    ratings: { tech: 66, economy: 62, military: 46, colonize: 98, endgame: 84, opening: 86, flexibility: 96 },
    shortRole: '全五星適應＋探索文物核心',
    keyAbilitySummary: '極度適應：可殖民全 5 種普通星球；次空間感測器（專屬科技）：+1 文物，往後每次探索再 +1 文物、+1 發現',
    weaknessNote: '登場無金錢，且要啟動「次空間感測器」探索收割需先確保軍力 ≥ 1',
  },
  inaam: {
    tags: ['planet_desert', 'relic_gen', 'retrieve_trigger', 'credit_spend', 'influence_gen', 'culture_core'],
    produces: ['relics', 'influence'],
    consumes: ['credits', 'research'],
    planetFocus: ['desert'],
    adaptPlanets: ['desert'],
    joinTiming: 'early',
    chiefBias: 5,
    orderReason: '在殖民或佔領沙漠星球前先入盟可白拿文物，「狂熱」再把考古轉化成 2 影響力銜接外交',
    archetypeAffinities: { tech: 46, industry: 40, military: 36, diplomacy: 78, culture: 90, expansion: 68 },
    ratings: { tech: 46, economy: 62, military: 38, colonize: 66, endgame: 80, opening: 72, flexibility: 70 },
    shortRole: '沙漠拿文物＋考古轉影響',
    keyAbilitySummary: '考古學：每取得 1 顆沙漠星球 +1 文物；狂熱：每次考古可另付 3 金錢得 2 影響力',
    weaknessNote: '沙漠星球稀少時文物產出下降，且「狂熱」需額外 3 金錢（單次考古總耗 6 金錢）負擔較重',
  },
  pholtar: {
    tags: ['join_once', 'late_join_scaling', 'outpost_scaling', 'credit_gen', 'research_gen', 'unique_tech_1', 'influence_spend', 'prestige_gen'],
    produces: ['credits', 'research', 'prestige'],
    consumes: ['influence'],
    planetFocus: [],
    adaptPlanets: ['oceanic'],
    joinTiming: 'late',
    chiefBias: -18,
    orderReason: '「分析師」依入盟時僅殖民星球數給金錢與發現；若當首席收益為 0，強烈建議鋪完 2–4 顆據點後第 2–3 順位招募',
    archetypeAffinities: { tech: 62, industry: 46, military: 24, diplomacy: 90, culture: 72, expansion: 76 },
    ratings: { tech: 62, economy: 72, military: 22, colonize: 72, endgame: 88, opening: 42, flexibility: 72 },
    shortRole: '後手據點爆資源＋影響換聲望',
    keyAbilitySummary: '分析師（入盟一次）：每顆僅殖民星球 +1 金錢、+1 發現；靈能連結（專屬科技）：+3 聲望並可將影響力 1:1 轉聲望',
    weaknessNote: '不可擔任首席（會浪費「分析師」），且「靈能連結」需累積大量影響力才能爆發高分',
  },
};

// Solo Scenario evaluation profiles (Official 5 solo scenarios in solo.js)
export const SOLO_SCENARIO_ADVISOR_META = {
  jamaireh_great: {
    id: 'jamaireh_great',
    name: '賈瑪雷赫大帝',
    hasSelectableDraft: false,
    fixedAlliance: ['jamaireh', 'feimur-v5'],
    reliableNumericComboScore: false,
    limitationNotice: '本劇本採用固定開局陣營（賈瑪雷赫＋費穆爾 V5）且無手牌抽換，並依星系方塊數解鎖額外能力（S3 札哈里昂／S4 切伊奇／S5 奧拉利斯）與第 2 紀元起的法外之徒襲擊，因此不提供一般 7 張選牌的精確組合分數，僅提供針對劇本規則的開局戰略指引。',
    goalSummary: '第 5 紀元結束總分 ≥ 35 分；全星系開局揭露、無手牌、擁有荒蕪以外全適應；第 2 紀元起須應對法外之徒奪星。',
    r1ToR5Plan: [
      'R1–R2：善用費穆爾 V5「快速建設」與全適應迅速在 S3 堆出 ≥2 方塊解鎖「札哈里昂」，同時維持艦隊 ≥ 星球數避免被法外之徒白奪星港。',
      'R2–R3：研發「銀河協定」與「行星護盾／高階工程學」，在生產階段搶先跨越星系分數 4+／6+ 門檻領取免費產能、影響與文物。',
      'R4–R5：完成「銀河網絡」使終局據點 +1 分、星港 +2 分翻倍，並在 S4/S5 補齊方塊解鎖「切伊奇／奧拉利斯」衝刺 35+ 分。',
    ],
  },
  new_home: {
    id: 'new_home',
    name: '尋找新家園',
    hasSelectableDraft: false,
    fixedAlliance: ['sojourner'],
    reliableNumericComboScore: false,
    limitationNotice: '本劇本固定扮演「星旅者」（無手牌、不可貿易與發展、4 紀元限時遷徙），且每次行動後人類追擊艦隊皆會依侵略等級擲骰，隨機波動極高。顧問無法對此劇本給出可靠的組合適配度分數，改以劇本生存與達標重點說明。',
    goalSummary: '4 紀元內沿 14 站路徑抵達 S3 終點溫暖星球並持有 ≥ 5 件文物，同時聲望不可低於人類且不可在同星被擊潰。',
    r1ToR5Plan: [
      'R1：研發減 3 金錢（基礎科技 0 金錢！），優先拿「曲速引擎」拉開航程與「超空間掃描器」；善用「遊牧」移動方塊並補考古。',
      'R2：用星旅者「流浪者」探索賺 3 金錢，並用「1 影響 → +1 聲望且人類侵略 -1」壓制追擊速度，避免聲望落後。',
      'R3–R4：控制「1 發現推進 1 站」的時機衝刺 14 站路徑，同時藉考古與星系獎勵湊滿 5 件文物，確保抵達 S3 終點當下即刻勝出。',
    ],
  },
  interstellar_merchant: {
    id: 'interstellar_merchant',
    name: '星際大商人',
    hasSelectableDraft: true,
    fixedChief: 'mobesus',
    fixedHand: ['ghusama', 'zahaleon', 'bjordolf', 'auralis', 'dhafizah', 'rt182'],
    reliableNumericComboScore: true,
    limitationNotice: '本劇本首席固定為「莫貝蘇斯」，從固定 6 張商業夥伴手牌中挑選入盟對象（填滿「議會特許商路」觸發黃金時代後聯盟上限可升至 4 張），且完全沒有戰爭階段。以下評分已納入「無戰爭、4 條特殊貿易軌道、商會生產重領、終局 ≥ 42 分且保留 12 金幣」調整，但黃金時代解鎖時序仍視實際行動順序而定。',
    goalSummary: '第 5 紀元結束總分 ≥ 42 分且持有 12 金幣；無戰爭階段，改以 4 條特殊貿易軌道衝刺黃金時代與高分。',
    r1ToR5Plan: [
      'R1–R2：莫貝蘇斯 5 金起手，優先搶占高報酬星球並招募第 2 陣營（如 RT-182 全適應或奧拉利斯影響變現），啟動「商會生產（付 2×星球數金幣重領資源）」。',
      'R2–R3：集中推動「議會特許商路」解鎖 4 聯盟上限與額外 AP，或推「深空情報商路」讓考古減費配達菲札連挖文物。',
      'R4–R5：把文物投入「古星文物專賣線」換取高倍聲望（4–5 件換 8–12 聲望），同時預留最後一輪現金／務實交易確保終局精準滿 12 金幣與 ≥ 42 分。',
    ],
  },
  menace_swarm: {
    id: 'menace_swarm',
    name: '蟲群威脅',
    hasSelectableDraft: true,
    fixedChief: 'human',
    fixedHand: ['psykrio', 'zephrion', 'tekhlifa', 'auralis', 'celestavis', 'drorda'],
    reliableNumericComboScore: true,
    limitationNotice: '本劇本首席固定為「人類」，從固定 6 張手牌中規劃 2 名盟友對抗高難度鐮刀蟲群。因每行動後蟲群會擲骰進化／增艦／反撲溫暖星球，局勢受骰運影響顯著，評分反映「應對蟲群機制的策略適配度」而非保證通關率。',
    goalSummary: '第 5 紀元結束時奪回全部溫暖星球，且我方聲望與戰艦數皆嚴格高於鐮刀蟲群。',
    r1ToR5Plan: [
      'R1–R2：優先保留影響力（每次蟲群擲骰可花 1 影響換 +1 戰艦並改骰 ±1，防止骰出 5/6 進化或 1 重佔溫暖星！），配合人類「外交手腕」與奧拉利斯補資源。',
      'R2–R3：藉靈能星人「超群智識＋能量護盾（戰後多留 2 艦）」或德羅達「卓越指揮官」建立艦隊與軍力優勢，盡早用 1 艦換 2 蟲群艦壓制蟲群規模。',
      'R4–R5：在蟲群進化偏低時集中戰艦清空溫暖星球蟲群方塊並立即重新殖民，最終回合確保聲望與手邊戰艦雙雙高於蟲群。',
    ],
  },
  the_learner: {
    id: 'the_learner',
    name: '學習者',
    hasSelectableDraft: false,
    fixedAlliance: ['slasher', 'kratox7'],
    reliableNumericComboScore: false,
    limitationNotice: '本劇本固定扮演「裂刃軍＋克拉托克斯 7」（無手牌、改用專屬 12 格科技板），澤弗翁每回合依骰面殖民或研發紅格科技並獲得強化，無法套用一般 7 張手牌組合分數，改提供專屬 12 格科技與對抗澤弗翁的戰術建議。',
    goalSummary: '第 5 紀元結束時總分 ≥ 30 分且已研發 ≥ 4 項專屬科技；戰爭霸主每輪額外 +2 發現。',
    r1ToR5Plan: [
      'R1–R2：刻意跟隨澤弗翁已研發的紅格科技觸發「駭客（-3 金錢免費研發！）」，並利用裂刃軍「基地矩陣」保住戰爭霸主每輪多拿 +2 發現。',
      'R2–R3：優先補齊左欄「極度適應」解決星球殖民瓶頸，或直衝右欄「量子物理學（+3 發現 +2 聲望）」與「離子砲（+2 軍力）」。',
      'R4–R5：視版面衝刺第 4 階終局計分科技（「至高數據」每科技 +1 分／「侵略規程」每戰艦 +1 分／「行星複合體」每荒蕪星 +1 分）穩拿 30+ 分與 ≥ 4 科技。',
    ],
  },
};

function clamp(v, lo = 0, hi = 100) {
  return Math.max(lo, Math.min(hi, Math.round(v)));
}

function getProfile(fid) {
  return FACTION_PROFILES[fid] || null;
}

function getFactionName(fid) {
  return getFactionById(fid)?.name || fid;
}

/**
 * Extract strictly legal visible context from state (uses buildVisibleState from ai.js).
 * NEVER inspects hidden opponent hands, unrevealed systems, or hidden anomaly payloads.
 */
export function buildAdvisorContext(state, playerIdx = 0) {
  const vis = buildVisibleState(state, playerIdx);
  const me = vis.players[playerIdx] || vis.players[0];
  const revealedSystems = vis.systems.filter(s => s.revealed);

  const openPlanetCounts = { oceanic: 0, verdant: 0, desert: 0, volcanic: 0, arctic: 0, barren: 0 };
  let openAnomalies = 0;
  let multiPlanetSystems = 0;
  let totalOpenPlanets = 0;

  for (const sys of revealedSystems) {
    const openPls = sys.planets.filter(pl => pl.owner === null && pl.conqueredBy == null);
    if (openPls.length >= 2) multiPlanetSystems++;
    for (const pl of openPls) {
      if (pl.type in openPlanetCounts) openPlanetCounts[pl.type]++;
      totalOpenPlanets++;
    }
    openAnomalies += sys.anomalies.filter(a => a.claimedBy === null).length;
  }

  const soloId = state?.soloScenario?.id || null;
  const soloMeta = soloId ? SOLO_SCENARIO_ADVISOR_META[soloId] || null : null;
  const soloDef = soloId ? getSoloScenarioById(soloId) : null;

  return {
    vis,
    me,
    playerCount: vis.players.length,
    round: vis.round,
    totalRounds: vis.totalRounds,
    revealedSystemCount: revealedSystems.length,
    openPlanetCounts,
    totalOpenPlanets,
    openAnomalies,
    multiPlanetSystems,
    activeContracts: [...(vis.activeContracts || [])],
    soloId,
    soloMeta,
    soloDef,
  };
}

/**
 * Generate all C(n, 3) unordered combinations of distinct items.
 */
export function generateTriples(ids) {
  const unique = [...new Set(ids)];
  const out = [];
  for (let i = 0; i < unique.length - 2; i++) {
    for (let j = i + 1; j < unique.length - 1; j++) {
      for (let k = j + 1; k < unique.length; k++) {
        out.push([unique[i], unique[j], unique[k]]);
      }
    }
  }
  return out;
}

/**
 * Generate all 6 permutations of a 3-element tuple [a, b, c].
 */
export function generatePermutations3([a, b, c]) {
  return [
    [a, b, c],
    [a, c, b],
    [b, a, c],
    [b, c, a],
    [c, a, b],
    [c, b, a],
  ];
}

function sumDebut(ids) {
  const total = { credits: 0, fleet: 0, industry: 0, research: 0, influence: 0, power: 0, prestige: 0, relics: 0 };
  for (const fid of ids) {
    const f = getFactionById(fid);
    if (!f) continue;
    for (const [k, v] of Object.entries(f.debut || {})) {
      if (k in total) total[k] += v;
    }
    // Account for guaranteed join-once immediate bonuses from official.js / rules.js
    if (fid === 'ophrellic') { total.relics += 2; total.research += 1; }
    if (fid === 'vlandeur') { total.influence += 2; }
    if (fid === 'drorda') { total.power += 1; }
    if (fid === 'bjordolf') { total.power += 1; }
    if (fid === 'dhafizah') { total.influence += 1; total.prestige += 1; }
    if (fid === 'ujamba') { total.relics += 1; total.industry += 1; }
    if (fid === 'ichorpion') { total.influence += 1; }
  }
  return total;
}

function getCoveredPlanets(ids) {
  const set = new Set();
  for (const fid of ids) {
    const p = getProfile(fid);
    if (p) p.adaptPlanets.forEach(pt => set.add(pt));
  }
  return set;
}

function getMajorityIdeologyForTriple(ids) {
  const counts = {};
  for (const fid of ids) {
    const ideo = getFactionById(fid)?.ideology;
    if (ideo) counts[ideo] = (counts[ideo] || 0) + 1;
  }
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  if (entries.length && entries[0][1] >= 2) {
    return { major: entries[0][0], count: entries[0][1], isSplit: false };
  }
  return { major: null, count: 1, isSplit: true };
}

/**
 * Evaluate synergy, anti-synergy, resource loops, and bottlenecks for an unordered triple.
 */
function analyzeTripleSynergy(ids, ctx, handIds = []) {
  const has = id => ids.includes(id);
  const profiles = ids.map(id => ({ id, f: getFactionById(id), p: getProfile(id) })).filter(x => x.f && x.p);
  const tagCount = tag => profiles.filter(x => x.p.tags.includes(tag)).length;
  const withTag = tag => profiles.filter(x => x.p.tags.includes(tag));
  const producesCount = res => profiles.filter(x => x.p.produces.includes(res)).length;
  const consumesCount = res => profiles.filter(x => x.p.consumes.includes(res)).length;

  let synergyScore = 44; // Neutral baseline before concrete synergies/conflicts
  const reasons = [];
  const weaknesses = [];
  const scoringSources = [];
  const matchedPairs = [];

  const addSynergy = (pts, text, pair = null) => {
    synergyScore += pts;
    if (text && !reasons.includes(text)) reasons.push(text);
    if (pair) matchedPairs.push({ pair, pts, text });
  };
  const addWeakness = (penalty, text) => {
    synergyScore -= penalty;
    if (text && !weaknesses.includes(text)) weaknesses.push(text);
  };

  // --- 1. Signature Mechanism & Cross-Faction Synergies ---

  // Zephrion + Jamaireh: Innovative skips Galactic Protocol prerequisite for Galactic Network (or speeds dual unique techs)
  if (has('zephrion') && has('jamaireh')) {
    addSynergy(16, '澤弗翁「創新精神」可直接略過前置研發「銀河網絡」，並以「量子物理學」提供發現燃料加速賈瑪雷赫終局雙倍星球計分', ['zephrion', 'jamaireh']);
  }

  // Psykrio / Zephrion / Kratox7 + multi-unique-tech or tech-scaling partners
  const techEnablers = profiles.filter(x => ['psykrio', 'zephrion', 'kratox7'].includes(x.id));
  const uniqueTechUsers = profiles.filter(x => (UNIQUE_TECHS_BY_FACTION[x.id] || []).length > 0 && !['psykrio', 'zephrion'].includes(x.id));
  const techScalers = profiles.filter(x => ['ophrellic', 'voicavus', 'celestavis', 'inor-xelids', 'collective'].includes(x.id));

  if (has('psykrio') && (uniqueTechUsers.length > 0 || techScalers.length > 0 || has('zephrion'))) {
    const partner = uniqueTechUsers[0] || techScalers[0] || profiles.find(x => x.id === 'zephrion');
    if (partner && partner.id !== 'psykrio') {
      addSynergy(12, `靈能星人「超群智識」研發少付 2 金錢，大幅降低${partner.f.name}啟動專屬科技與科技連動的現金門檻`, ['psykrio', partner.id]);
    }
  }
  if (has('zephrion') && !has('jamaireh') && (has('tekhlifa') || has('ophrellic') || has('voicavus') || has('celestavis') || has('collective'))) {
    const partner = profiles.find(x => ['tekhlifa', 'ophrellic', 'voicavus', 'celestavis', 'collective'].includes(x.id));
    addSynergy(10, `澤弗翁略過前置與「量子物理學」+3 發現，能快速推高高階科技數並觸發${partner.f.name}的科技聯動`, ['zephrion', partner.id]);
  }
  if (has('ophrellic')) {
    const uniqueCount = ids.reduce((s, id) => s + (UNIQUE_TECHS_BY_FACTION[id] || []).length, 0);
    if (uniqueCount >= 2 || has('psykrio') || has('zephrion')) {
      addSynergy(9, `奧弗瑞利克「心靈感應」於每次完成高階／專屬科技時回饋 +1 影響力，與陣容內 ${uniqueCount} 項專屬科技及高科路線形成正循環`);
    }
  }

  // Ikhnopede Military Scientist (-2 credits on power-granting techs) + power unique techs
  if (has('ikhnopede')) {
    const powerTechFactions = profiles.filter(x => (UNIQUE_TECHS_BY_FACTION[x.id] || []).some(tid => POWER_UNIQUE_TECH_IDS.has(tid)));
    if (powerTechFactions.length > 0) {
      addSynergy(10, `伊克諾佩德「軍事科學家」研發加軍力科技少付 2 金錢，直接減免${powerTechFactions.map(x => x.f.name).join('、')}專屬軍力科技費用`, ['ikhnopede', powerTechFactions[0].id]);
    }
  }

  // Auralis Efficient Administration (+1 credit whenever gaining influence) + Influence generators
  if (has('auralis')) {
    const infProducers = profiles.filter(x => x.id !== 'auralis' && x.p.produces.includes('influence'));
    if (infProducers.length > 0) {
      addSynergy(10 + Math.min(4, (infProducers.length - 1) * 3), `奧拉利斯「高效管理」配合${infProducers.map(x => x.f.name).join('、')}的影響力產出，每次進帳影響力皆額外回饋 +1 金錢並壓低提名門檻`, ['auralis', infProducers[0].id]);
    }
  }

  // Pholtar Psionic Connection (1:1 influence -> prestige) + Influence generators
  if (has('pholtar')) {
    const infProducers = profiles.filter(x => x.id !== 'pholtar' && (x.p.produces.includes('influence') || x.id === 'auralis'));
    if (infProducers.length > 0) {
      addSynergy(12, `佛爾塔「靈能連結」可將${infProducers.map(x => x.f.name).join('、')}累積的影響力 1:1 轉化為大量終局聲望`, ['pholtar', infProducers[0].id]);
    }
    const wideBuilders = profiles.filter(x => x.id !== 'pholtar' && (x.p.tags.includes('colonize_discount') || x.p.tags.includes('multi_planet_adapt') || x.id === 'wudu'));
    if (wideBuilders.length > 0) {
      addSynergy(10, `${wideBuilders[0].f.name}前期廣鋪僅殖民據點後再招募佛爾塔，「分析師」可一次性爆發大量金錢與發現`, [wideBuilders[0].id, 'pholtar']);
    }
  }

  // Feimur-V5 Recycling Protocols (+2 credits on fleet loss) + Fleet-spending allies
  if (has('feimur-v5')) {
    const fleetLosers = profiles.filter(x => x.id !== 'feimur-v5' && (x.p.tags.includes('fleet_loss_trigger') || x.p.tags.includes('explore_boost')));
    if (fleetLosers.length > 0) {
      addSynergy(12, `費穆爾 V5「回收程序」在${fleetLosers.map(x => x.f.name).join('、')}消耗戰艦時額外回收 +2 金錢（如海盜／群湧／探索），大幅提升現金轉換效率`, ['feimur-v5', fleetLosers[0].id]);
    }
    const indGens = profiles.filter(x => x.id !== 'feimur-v5' && x.p.produces.includes('industry'));
    if (indGens.length > 0) {
      addSynergy(10, `${indGens.map(x => x.f.name).join('、')}穩定拉高生產力，讓費穆爾 V5「快速建設」能改付 2 生產力無痛升級星港`, ['feimur-v5', indGens[0].id]);
    }
  }

  // Power >= 1 enablers + Explore specialists (official rule: Explore requires power >= 1!)
  const explorers = profiles.filter(x => x.p.tags.includes('explore_boost'));
  const powerProviders = profiles.filter(x => x.p.tags.includes('power_gen'));
  if (explorers.length > 0 && powerProviders.length > 0) {
    const ep = explorers[0];
    const pp = powerProviders.find(x => x.id !== ep.id) || powerProviders[0];
    if (pp && pp.id !== ep.id) {
      addSynergy(11, `${pp.f.name}提供軍力來源，直接解鎖探索異象所需的軍力 ≥ 1 門檻，讓${ep.f.name}提早啟動探索收益`, [pp.id, ep.id]);
    }
  } else if (explorers.length > 0 && powerProviders.length === 0) {
    addWeakness(6, `${explorers.map(x => x.f.name).join('、')}仰賴探索異象，但聯盟開局缺乏軍力來源（探索需軍力 ≥ 1），須先研發「雷射武器」或軍事貿易補軍力`);
  }

  // Research Producer -> Research Consumer loops
  const resProducers = profiles.filter(x => x.p.produces.includes('research'));
  const resConsumers = profiles.filter(x => x.p.consumes.includes('research') || x.p.tags.includes('research_spend'));
  if (resProducers.length > 0 && resConsumers.length > 0) {
    const prod = resProducers[0];
    const cons = resConsumers.find(x => x.id !== prod.id);
    if (cons) {
      const bonus = (cons.id === 'ichorpion' || cons.id === 'inor-xelids' || cons.id === 'dhafizah' || cons.id === 'picocivis') ? 11 : 8;
      addSynergy(bonus, `${prod.f.name}穩定提供發現資源，直接供給${cons.f.name}進行${cons.id === 'ichorpion' ? '「心靈共振」轉文物' : cons.id === 'inor-xelids' ? '「變形戰艦」爆戰艦' : cons.id === 'dhafizah' ? '低費考古文物' : cons.id === 'picocivis' ? '「地下殖民地」發展加產能與文物' : '高效科技與考古轉換'}`, [prod.id, cons.id]);
    }
  }

  // Fleet Producer <-> Fleet Consumer / Scaler loops
  const fleetGens = profiles.filter(x => x.p.produces.includes('fleet') || x.id === 'scythe');
  const fleetUsers = profiles.filter(x => x.p.tags.includes('fleet_spend') || x.p.tags.includes('fleet_scaling') || x.p.tags.includes('fleet_retention'));
  if (fleetGens.length > 0 && fleetUsers.length > 0) {
    const gen = fleetGens[0];
    const usr = fleetUsers.find(x => x.id !== gen.id);
    if (usr) {
      addSynergy(11, `${gen.f.name}補充戰艦供給，與${usr.f.name}的${usr.id === 'bjordolf' ? '「軍備生產」持艦轉產能' : usr.id === 'slasher' ? '「軍事規程」持艦加軍力' : usr.id === 'yojima' ? '「戰士傳統」換文物與聲望' : usr.id === 'gnox' ? '「海盜」變現與戰場壓制' : usr.id === 'psykrio' ? '「能量護盾」戰後保留戰艦' : '高頻艦隊行動'}形成良性循環`, [gen.id, usr.id]);
    }
  }

  // Bjordolf + Slasher classic Industry <-> Fleet loop
  if (has('bjordolf') && has('slasher')) {
    addSynergy(8, '比約多夫「軍備生產」持艦產產能、裂刃軍「基地矩陣」產能轉戰艦並觸發「軍事規程」加軍力，構成軍工永動循環', ['bjordolf', 'slasher']);
  }

  // Conquer enablers (Scythe / Shrynix) + Gnox (Expert Raider +3 credits on conquer)
  if (has('gnox') && (has('scythe') || has('shrynix'))) {
    const partner = has('scythe') ? '鐮刀蟲「群湧」' : '什萊尼克斯「突襲」';
    addSynergy(11, `${partner}主動用戰艦佔領星球時，可直接觸發格諾克斯「熟練掠奪」額外賺取 +3 金錢`, ['gnox', has('scythe') ? 'scythe' : 'shrynix']);
  }

  // Relic Producers + Relic Payoffs (Vlandeur Collector / Haiqarim Death Ray)
  const relicProducers = profiles.filter(x => x.p.produces.includes('relics'));
  if (has('vlandeur') && relicProducers.length > 0) {
    addSynergy(11, `${relicProducers.map(x => x.f.name).join('、')}提供文物產出，加速弗蘭德爾「收藏家」在每輪生產階段穩定結算額外聲望`, ['vlandeur', relicProducers[0].id]);
  }
  if (has('haiqarim') && relicProducers.some(x => x.id !== 'haiqarim')) {
    const rp = relicProducers.find(x => x.id !== 'haiqarim');
    addSynergy(10, `${rp.f.name}加速文物累積，使海卡里姆「死亡射線」快速疊高軍力（最高 +3）並兼顧文化得分`, ['haiqarim', rp.id]);
  }

  // Industry Producers + Guliee / Slasher / Mazarfa / Ikhnopede
  const indProducers = profiles.filter(x => x.p.produces.includes('industry'));
  if (has('guliee') && indProducers.length > 0) {
    addSynergy(9, `${indProducers.map(x => x.f.name).join('、')}拉高生產力，讓古利伊「地核採掘」每輪每滿 3 產能自動產出更多發現`, ['guliee', indProducers[0].id]);
  }

  // Wide colonization + Planet-count / Starport-count / Diversity payoffs
  const wideEnablers = profiles.filter(x => x.p.tags.includes('colonize_discount') || x.p.tags.includes('multi_planet_adapt'));
  if (has('jamaireh') && (wideEnablers.length > 0 || tagCount('develop_discount') > 0)) {
    const p = wideEnablers[0] || withTag('develop_discount')[0];
    if (p && p.id !== 'jamaireh') {
      addSynergy(12, `${p.f.name}降低殖民或發展門檻，大幅放大賈瑪雷赫「銀河網絡」終局據點 +1 分、星港 +2 分的倍數收益`, ['jamaireh', p.id]);
    }
  }
  if (has('wudu') && (has('rt182') || has('picocivis') || has('cheiki'))) {
    const partner = profiles.find(x => ['rt182', 'picocivis', 'cheiki'].includes(x.id));
    addSynergy(10, `${partner.f.name}提供寬廣適應或低費殖民，讓沃杜極易在同星系連續殖民觸發「守成」免費領取文物`, ['wudu', partner.id]);
  }
  if (has('collective') && (has('rt182') || has('picocivis') || getCoveredPlanets(ids).size >= 3)) {
    addSynergy(8, '聯盟覆蓋多類星球，讓集體意識「異星生物學」研發完成時能一次收割高額聲望');
  }
  if (has('sojourner') && (has('cheiki') || has('rt182') || has('picocivis') || has('dhafizah') || has('psykrio'))) {
    const partner = profiles.find(x => ['cheiki', 'rt182', 'picocivis', 'dhafizah', 'psykrio'].includes(x.id));
    addSynergy(10, `星旅者「遊牧」配合${partner.f.name}，能以極低成本連續殖民並無痛轉出額外研發／考古行動點`, ['sojourner', partner.id]);
  }

  // Develop Discount + Develop Triggers (Kratox7 AI Complex / Morosol / Picocivis / Haiqarim / Zahaleon)
  const devDiscounts = profiles.filter(x => x.p.tags.includes('develop_discount'));
  const devTriggers = profiles.filter(x => x.p.tags.includes('develop_trigger') || x.id === 'zahaleon');
  if (devDiscounts.length > 0 && devTriggers.length > 0) {
    const d1 = devDiscounts[0];
    const d2 = devTriggers.find(x => x.id !== d1.id);
    if (d2) {
      addSynergy(9, `${d1.f.name}壓低發展星港成本，配合${d2.f.name}的星港觸發獎勵快速滾起工業經濟`, [d1.id, d2.id]);
    }
  }

  // Trade + Influence engine
  const tradeBoosters = profiles.filter(x => x.p.tags.includes('trade_boost'));
  const infSources = profiles.filter(x => x.p.produces.includes('influence'));
  if (tradeBoosters.length > 0 && infSources.length > 0) {
    const tb = tradeBoosters[0];
    const inf = infSources.find(x => x.id !== tb.id);
    if (inf) {
      addSynergy(8, `${inf.f.name}穩定供應影響力，支撐${tb.f.name}高頻執行貿易合約並推動黃金時代`, [inf.id, tb.id]);
    }
  }

  // Mutant special synergy vs conflict
  if (has('mutant')) {
    const indDrainers = profiles.filter(x => x.id !== 'mutant' && ['feimur-v5', 'slasher', 'mazarfa', 'ikhnopede'].includes(x.id));
    const indStackers = profiles.filter(x => x.id !== 'mutant' && ['morosol', 'bjordolf', 'ujamba', 'tekhlifa', 'kratox7', 'usud', 'voicavus'].includes(x.id));
    if (indDrainers.length > 0) {
      addSynergy(10, `${indDrainers[0].f.name}可主動消耗生產力至 0，協助變種群每輪生產穩定觸發「突變」+2 戰艦與 +1 發現`, ['mutant', indDrainers[0].id]);
    } else if (indStackers.length > 0) {
      addWeakness(12, `變種群「突變」要求生產力為 0，與${indStackers.map(x => x.f.name).join('、')}拉高生產力的核心路線直接衝突`);
    } else {
      addWeakness(5, '變種群「突變」需將生產力降至 0 才觸發，本組缺少消耗產能的手段，較難穩定啟用');
    }
  }

  // Drorda Justice vs Conquer / Military conflict
  if (has('drorda') && (has('gnox') || has('scythe'))) {
    const partner = has('gnox') ? '格諾克斯「熟練掠奪」' : '鐮刀蟲「群湧」';
    addWeakness(9, `德羅達「正義」獎勵霸主放棄佔領星球，與${partner}鼓勵主動佔領星球的打法方向互相牽制`);
  }

  // Mobesus relic-burn vs relic-hoarding tension (mild note)
  if (has('mobesus') && (has('vlandeur') || has('haiqarim'))) {
    addWeakness(4, '莫貝蘇斯「務實交易」會消耗文物換金錢，使用時須留意勿削弱文物保留門檻');
  }

  // --- 2. Planet Adaptation Overlap vs Diversity ---
  const coveredPlanets = getCoveredPlanets(ids);
  const rawPlanets = profiles.map(x => x.f.planet);
  const uniqueRawPlanets = new Set(rawPlanets).size;
  if (coveredPlanets.size >= 4) {
    addSynergy(8, `聯盟覆蓋 ${coveredPlanets.size} 種星球適應，殖民彈性極高且幾乎無須棄手牌補適應`);
  } else if (coveredPlanets.size === 3) {
    addSynergy(5, `三張陣營涵蓋 ${[...coveredPlanets].map(p => PLANET_ZH[p]).join('、')}三種不同星球，適應互補無浪費`);
  } else if (coveredPlanets.size === 1) {
    const onlyPt = PLANET_ZH[[...coveredPlanets][0]];
    addWeakness(12, `三張陣營全部只適應「${onlyPt}」星球，適應嚴重重疊，其他星球須仰賴棄手牌或行星改造`);
  } else if (coveredPlanets.size === 2 && uniqueRawPlanets === 2) {
    addWeakness(4, `聯盟僅覆蓋 ${[...coveredPlanets].map(p => PLANET_ZH[p]).join('、')}兩類星球，部分星系須保留其他色手牌作一次性適應`);
  }

  // --- 3. Ideology Coherence & Remaining Hand Designate Check ---
  const ideoInfo = getMajorityIdeologyForTriple(ids);
  const remainingHand = handIds.filter(id => !ids.includes(id));
  if (!ideoInfo.isSplit) {
    const ideoObj = IDEOLOGIES[ideoInfo.major];
    addSynergy(6, `自然形成「${ideoObj.name}」多數意識形態（${ideoInfo.count}/3），免棄手牌即可鎖定終局計分（${ideoObj.scoringText}）`);
  } else {
    const handIdeos = new Set(remainingHand.map(id => getFactionById(id)?.ideology).filter(Boolean));
    if (handIdeos.size > 0) {
      addWeakness(5, '三張陣營分屬三種不同意識形態，須保留 1 張同流派手牌執行「指定終局意識形態」，否則終局無意識形態加分');
    } else {
      addWeakness(8, '三張陣營分屬三種不同意識形態，若無手牌可指定理念將錯失終局意識形態分數');
    }
  }

  // --- 4. Unique Tech AP Overload / Cash Bottleneck Check ---
  const totalUniqueTechs = ids.reduce((s, id) => s + (UNIQUE_TECHS_BY_FACTION[id] || []).length, 0);
  if (totalUniqueTechs >= 3 && !has('psykrio') && !has('zephrion') && resProducers.length === 0) {
    addWeakness(8, `陣容含 ${totalUniqueTechs} 項專屬高階科技但缺乏研發減費或穩定發現產出，5 紀元內難以全數研完`);
  }

  const debutSum = sumDebut(ids);
  if (debutSum.credits <= 2 && tagCount('credit_gen') === 0 && tagCount('colonize_discount') === 0 && tagCount('tech_discount') === 0) {
    addWeakness(7, `三張陣營合計登場金錢僅 ${debutSum.credits} 金且缺乏減費手段，R1–R2 容易出現資金瓶頸`);
  }
  if (consumesCount('credits') >= 2 && producesCount('credits') === 0 && tagCount('colonize_discount') === 0 && tagCount('develop_discount') === 0 && tagCount('tech_discount') === 0) {
    addWeakness(6, '多位陣營能力皆須額外支付金錢，建議前期優先拉高產能或善用貿易／支援卡補資金');
  }

  // If no special synergy fired yet, still explain concrete functional complementarity
  if (reasons.length === 0) {
    reasons.push(`${profiles.map(x => `${x.f.name}（${x.p.shortRole}）`).join('＋')}分工互補，兼顧開局資源與中後期得分`);
  }

  // --- 5. Primary Scoring Sources (strictly grounded in official rules.js computeScoring) ---
  if (has('jamaireh')) scoringSources.push('賈瑪雷赫「銀河網絡」終局雙倍星球計分（據點 +1、星港 +2）');
  if (ideoInfo.major === 'science' || (ideoInfo.isSplit && totalUniqueTechs >= 2)) {
    scoringSources.push('科學意識形態（每項高階／專屬科技 +1 分）與科技即時聲望');
  }
  if (ideoInfo.major === 'industry' || tagCount('develop_discount') > 0 || has('zahaleon')) {
    scoringSources.push('升級星港（每座基礎 2 分，工業理念再 +1 分）與星港發展即時 +1 聲望');
  }
  if (ideoInfo.major === 'explore' || relicProducers.length >= 1) {
    scoringSources.push('文物累積（每件基礎 1 分，文化理念每 2 件再 +1 分）');
  }
  if (ideoInfo.major === 'military' || tagCount('conquer_enable') > 0) {
    scoringSources.push('戰爭霸主／主動佔領星球（軍事理念每顆佔領星 +1 分）');
  }
  if (ideoInfo.major === 'diplomacy' || tagCount('nominate_boost') > 0 || has('pholtar') || has('vlandeur') || has('cheiki')) {
    scoringSources.push('銀河議會提名與能力聲望（每點聲望 1 分，外交理念每 4 聲望再 +1 分）');
  }
  if (scoringSources.length === 0) {
    scoringSources.push('穩定殖民據點（1 分）升級星港（2 分）並配合議會提名累積聲望');
  }

  // Ensure at least one honest bottleneck/watchout is shown
  if (weaknesses.length === 0) {
    const lowMil = profiles.every(x => x.p.ratings.military < 55);
    const lowTech = profiles.every(x => x.p.ratings.tech < 55);
    if (lowMil && ctx.soloId !== 'interstellar_merchant') {
      weaknesses.push('整體軍事壓制力偏溫和，第 2 紀元起須留意保持艦隊數 ≥ 星球數或研發「行星護盾」防禦戰爭佔領');
    } else if (lowTech) {
      weaknesses.push('科技推進速度偏中庸，建議視星圖適時研發「曲速引擎」或「高階工程學」補強節奏');
    } else {
      weaknesses.push(profiles[0].p.weaknessNote);
    }
  }

  return {
    synergyScore: clamp(synergyScore, 20, 100),
    reasons: reasons.slice(0, 4),
    weaknesses: weaknesses.slice(0, 3),
    scoringSources: scoringSources.slice(0, 3),
    coveredPlanets,
    ideoInfo,
    debutSum,
    totalUniqueTechs,
    matchedPairs,
  };
}

/**
 * Evaluate a specific recruitment order [chief, second, third] (one of 210 orders).
 * Returns orderScore (0..100) and openingScore (0..100) plus specific order rationale.
 */
function evaluateOrder(order, ctx) {
  const [cId, sId, tId] = order;
  const cP = getProfile(cId);
  const sP = getProfile(sId);
  const tP = getProfile(tId);
  const cF = getFactionById(cId);
  if (!cP || !sP || !tP || !cF) return { orderScore: 50, openingScore: 50, orderNote: '' };

  let score = 62 + cP.chiefBias * 1.45;
  let opening = cP.ratings.opening * 0.65 + (sP.ratings.opening * 0.22 + tP.ratings.opening * 0.13);
  const notes = [];

  // Chief opening debut credits + fleet + power + visible map match
  const cDebutCredits = cF.debut?.credits || 0;
  const cDebutFleet = cF.debut?.fleet || 0;
  score += cDebutCredits * 1.4 + cDebutFleet * 1.1;
  opening += cDebutCredits * 2.5 + cDebutFleet * 1.8;

  // Immediate R1 planet match on revealed systems for Chief!
  const chiefOpenMatches = cP.adaptPlanets.reduce((sum, pt) => sum + (ctx.openPlanetCounts[pt] || 0), 0);
  if (chiefOpenMatches >= 2) {
    score += 6;
    opening += 7;
  } else if (chiefOpenMatches === 1) {
    score += 3;
    opening += 3;
  } else if (ctx.totalOpenPlanets > 0) {
    score -= 4;
    opening -= 4;
  }

  // Exact engine-verified order rules:
  // 1) Voicavus / Pholtar MUST NOT be Chief if avoidable (join-once scales off techs / outposts!)
  if (cId === 'voicavus') {
    score -= 22;
    opening -= 16;
  } else if (tId === 'voicavus') {
    score += 7;
    notes.push('沃伊卡沃斯放第 3 順位，先研發科技再入盟可最大化「合成複製」產能');
  } else if (sId === 'voicavus') {
    score += 4;
  }

  if (cId === 'pholtar') {
    score -= 22;
    opening -= 18;
  } else if (tId === 'pholtar') {
    score += 8;
    notes.push('佛爾塔放第 3 順位，先廣鋪僅殖民據點再入盟可最大化「分析師」金錢與發現');
  } else if (sId === 'pholtar') {
    score += 4;
  }

  // 2) Auralis BEFORE join-once influence granters (Vlandeur / Dhafizah / Ichorpion) triggers +1 credit immediately (rules.js L82)!
  const joinInfFactions = new Set(['vlandeur', 'dhafizah', 'ichorpion']);
  if (cId === 'auralis' && (joinInfFactions.has(sId) || joinInfFactions.has(tId))) {
    score += 8;
    const targetName = getFactionName(joinInfFactions.has(sId) ? sId : tId);
    notes.push(`奧拉利斯先作首席，後續招募${targetName}時入盟影響力可立刻觸發「高效管理」+1 金錢`);
  } else if (sId === 'auralis' && joinInfFactions.has(tId)) {
    score += 5;
  }

  // 3) Quowen & Ichorpion disrupt opponents' fleet / influence better as 2nd or 3rd
  if (cId === 'quowen') score -= 7;
  if (cId === 'ichorpion') score -= 5;
  if (cId === 'kratox7') score -= 5;

  // 4) Early discount / adaptation engines excel as Chief or 2nd
  if (['psykrio', 'cheiki', 'rt182', 'picocivis', 'mobesus', 'drorda', 'guliee', 'ujamba'].includes(cId)) {
    score += 5;
  }
  if (['psykrio', 'cheiki', 'rt182', 'zahaleon', 'zephrion'].includes(sId)) {
    score += 3;
  }

  // 5) Power provider before or alongside explorer
  if (cP.tags.includes('power_gen') && (sP.tags.includes('explore_boost') || tP.tags.includes('explore_boost'))) {
    score += 5;
    opening += 5;
  }

  // 6) Ophrellic should enter BEFORE unique-tech-heavy 3rd faction if possible
  if (cId === 'ophrellic' && (sP.tags.includes('unique_tech_2') || tP.tags.includes('unique_tech_2'))) {
    score += 3;
  }

  // 7) Colonizers before Wudu / Pholtar / Jamaireh
  if (['cheiki', 'rt182', 'picocivis'].includes(cId) && (sId === 'wudu' || tId === 'pholtar' || sId === 'jamaireh')) {
    score += 4;
  }

  return {
    orderScore: clamp(score, 10, 100),
    openingScore: clamp(opening, 15, 100),
    orderNote: notes[0] || cP.orderReason,
  };
}

/**
 * Evaluate scenario-specific fit (0..100) for the 5 official solo scenarios.
 */
function evaluateScenarioFit(ids, bestOrder, ctx) {
  if (!ctx.soloId) return 70;
  const profiles = ids.map(id => getProfile(id)).filter(Boolean);
  const has = id => ids.includes(id);
  let sc = 55;

  if (ctx.soloId === 'interstellar_merchant') {
    // No war phase! Goal: >= 42 VP + 12 Credits, 4 special trade tracks, Merchant Harvest
    if (has('mobesus')) sc += 10;
    if (has('rt182')) sc += 16;     // Full 5-planet adapt boosts Merchant Harvest & exploration!
    if (has('auralis')) sc += 14;   // Influence -> credits + cheap nominate!
    if (has('dhafizah')) sc += 13;  // Cheap retrieve feeds Relic Trade Track (5 relics -> 12 prestige)!
    if (has('ghusama')) sc += 10;   // Black Market + cheap desert starport + 4 debut credits!
    if (has('zahaleon')) sc += 9;   // Starports generate fleet to feed Cruiser Trade Track!
    if (has('bjordolf')) sc += 4;   // Power has no war value here, though fleet->industry helps
    for (const p of profiles) {
      if (p.tags.includes('credit_gen') || p.tags.includes('trade_boost') || p.tags.includes('relic_gen')) sc += 4;
      if (p.tags.includes('disruption') || p.tags.includes('prod_disruption')) sc -= 12; // No opponent to disrupt
      if (p.tags.includes('conquer_enable') || p.tags.includes('war_skip_payoff')) sc -= 10;
    }
  } else if (ctx.soloId === 'menace_swarm') {
    // Goal: Retake ALL Verdant planets + Prestige > Scythe + Fleet > Scythe
    if (has('human')) sc += 8;
    if (has('psykrio')) sc += 16;   // Cheap techs + Energy Shields (+1 power, keep +2 fleet after war!)
    if (has('auralis')) sc += 14;   // Influence -> credits + cheap nominate, pairs with Human Diplomacy & die mod!
    if (has('drorda')) sc += 14;    // +1 permanent power + 2 fleet + Justice prestige!
    if (has('tekhlifa')) sc += 11;  // Nanoconstruct (-3 colonize/develop) + Dark Matter (+2 ind, +2 prestige)
    if (has('zephrion')) sc += 9;   // Quantum Physics (+3 research, +2 prestige) + skip prereqs
    if (has('celestavis')) sc += 7; // Explore + Scholar nominate prestige
    for (const p of profiles) {
      if (p.produces.includes('fleet') || p.tags.includes('fleet_retention') || p.tags.includes('power_gen')) sc += 5;
      if (p.produces.includes('influence') || p.produces.includes('prestige')) sc += 4;
      if (p.adaptPlanets.includes('verdant')) sc += 4;
    }
  } else if (ctx.soloId === 'jamaireh_great') {
    // Goal: >= 35 VP, Outlaw loses 1 unprotected planet R2+, full adapt
    for (const p of profiles) {
      if (p.tags.includes('protection') || p.tags.includes('fleet_gen') || p.tags.includes('endgame_planet_vp')) sc += 8;
      if (p.tags.includes('develop_discount')) sc += 6;
    }
  } else if (ctx.soloId === 'new_home') {
    // Goal: 14-planet path + >= 5 relics, no trade/develop, research -3 credits
    for (const p of profiles) {
      if (p.produces.includes('relics') || p.produces.includes('influence') || p.produces.includes('research')) sc += 8;
      if (p.tags.includes('trade_boost') || p.tags.includes('develop_discount') || p.tags.includes('develop_trigger')) sc -= 12;
    }
  } else if (ctx.soloId === 'the_learner') {
    // Goal: >= 30 VP + >= 4 techs on 12-tech board
    for (const p of profiles) {
      if (p.tags.includes('tech_discount') || p.tags.includes('tech_discount_rival') || p.tags.includes('tech_skip_prereq')) sc += 10;
      if (p.produces.includes('research') || p.produces.includes('fleet')) sc += 5;
    }
  }

  return clamp(sc, 20, 100);
}

/**
 * Determine the best-fitting Strategic Archetype for a 3-faction alliance.
 */
function classifyArchetype(ids, syn) {
  const keys = ['tech', 'industry', 'military', 'diplomacy', 'culture', 'expansion'];
  const totals = { tech: 0, industry: 0, military: 0, diplomacy: 0, culture: 0, expansion: 0 };

  for (const fid of ids) {
    const p = getProfile(fid);
    if (!p) continue;
    for (const k of keys) totals[k] += p.archetypeAffinities[k] || 0;
  }

  // Majority ideology gently reinforces its matching archetype
  const ideoToArch = { science: 'tech', industry: 'industry', military: 'military', diplomacy: 'diplomacy', explore: 'culture' };
  if (syn.ideoInfo.major && ideoToArch[syn.ideoInfo.major]) {
    totals[ideoToArch[syn.ideoInfo.major]] += 28;
  }

  // Explicit combo boosts
  if (ids.includes('jamaireh') && (ids.includes('cheiki') || ids.includes('rt182') || ids.includes('picocivis'))) {
    totals.expansion += 24;
  }
  if (syn.coveredPlanets.size >= 4 && ids.some(id => ['cheiki', 'rt182', 'picocivis', 'wudu', 'mersoma'].includes(id))) {
    totals.expansion += 16;
  }

  const sorted = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  const [topKey, topVal] = sorted[0];
  const [, secondVal] = sorted[1];

  // Classify as Hybrid Synergy when top 2 axes are tightly balanced AND 3 distinct ideologies or cross-engine synergy dominates
  if (topVal - secondVal <= 12 && (syn.ideoInfo.isSplit || topVal < 225) && syn.synergyScore >= 62) {
    return { archetype: STRATEGIC_ARCHETYPES.hybrid, primaryAxis: topKey, secondaryAxis: sorted[1][0], axisTotals: totals };
  }
  return { archetype: STRATEGIC_ARCHETYPES[topKey], primaryAxis: topKey, secondaryAxis: sorted[1][0], axisTotals: totals };
}

/**
 * Build concise, accurate R1–R5 development guidance for an evaluated combo.
 */
function buildRoadmap(bestOrder, archInfo, syn, ctx) {
  const [cId, sId, tId] = bestOrder;
  const cName = getFactionName(cId);
  const sName = getFactionName(sId);
  const tName = getFactionName(tId);
  const cP = getProfile(cId);
  const sP = getProfile(sId);
  const tP = getProfile(tId);

  const uniqueNames = bestOrder
    .flatMap(fid => (UNIQUE_TECHS_BY_FACTION[fid] || []).map(tid => getTechById(tid)?.name))
    .filter(Boolean);

  const r12 = `R1–R2：以「${cName}」作首席起手，優先招募「${sName}」成型雙核心${
    cP.tags.includes('colonize_discount') || cP.tags.includes('multi_planet_adapt')
      ? '，趁低費搶占高獎勵星球'
      : cP.tags.includes('tech_discount') || cP.tags.includes('tech_skip_prereq')
        ? '，提早研發關鍵基礎／專屬科技'
        : '，穩健拉起經濟與首座星港'
  }。`;

  let r34 = `R3–R4：適時招募「${tName}」補齊聯盟`;
  if (tId === 'voicavus') {
    r34 = `R3–R4：先完成 2–3 項科技再招募「${tName}」觸發「合成複製」暴漲產能`;
  } else if (tId === 'pholtar') {
    r34 = `R3–R4：累積 2–4 顆僅殖民據點後招募「${tName}」領取「分析師」大量資源，並儲備影響力`;
  } else if (uniqueNames.length > 0) {
    r34 += `，集中資源完成專屬科技「${uniqueNames.slice(0, 2).join('／')}」`;
  } else if (archInfo.archetype.id === 'military') {
    r34 += '，維持艦隊與軍力優勢搶奪戰爭霸主並保護我方星港';
  } else if (archInfo.archetype.id === 'diplomacy') {
    r34 += '，建立星港後積極搶佔銀河議會高分席位並推動貿易黃金時代';
  } else if (archInfo.archetype.id === 'culture') {
    r34 += '，確保軍力 ≥ 1 掃蕩星系異象並透過考古／能力累積文物';
  } else {
    r34 += '，衝刺主力得分引擎並留意艦隊防禦';
  }
  r34 += '。';

  let r5 = 'R5：';
  if (ctx.soloId === 'interstellar_merchant') {
    r5 += '透過古星文物專賣線衝高聲望，結算前精準保留 12 金幣以同時達標 42 分與滿金條件。';
  } else if (ctx.soloId === 'menace_swarm') {
    r5 += '清空殘餘溫暖星球蟲群並重新殖民，確保終局聲望與手邊戰艦皆壓過鐮刀蟲群。';
  } else if (bestOrder.includes('jamaireh')) {
    r5 += '確保「銀河網絡」研發完成並多升級星港，放大終局星球雙倍加分。';
  } else if (bestOrder.includes('pholtar')) {
    r5 += '把握終局前研發「靈能連結」將所有剩餘影響力 1:1 轉換成聲望衝刺排名。';
  } else if (syn.ideoInfo.isSplit) {
    r5 += '別忘記打出 1 張手牌「指定終局意識形態」鎖定最高加成路線，並收割剩餘議會／文物分數。';
  } else {
    const ideoObj = IDEOLOGIES[syn.ideoInfo.major];
    r5 += `圍繞「${ideoObj.name}」意識形態（${ideoObj.scoringText}）衝刺終局爆發，最後回合把餘款轉為文物或聲望。`;
  }

  return `${r12} ${r34} ${r5}`;
}

/**
 * Build ultra-concise V1.1 strategic summary strings (10-20s scan layer) without touching scoring math.
 */
function shortenSentence(text, maxLen = 28) {
  const clean = String(text || '').replace(/（[^）]{12,}）/g, '').replace(/\s+/g, ' ').trim();
  const firstClause = clean.split(/[；。]/)[0].trim();
  if (firstClause.length <= maxLen) return firstClause;
  const sub = firstClause.split('，');
  if (sub[0].length >= 12 && sub[0].length <= maxLen) return sub[0];
  return firstClause.slice(0, maxLen - 1) + '…';
}

function buildConciseComboSummary(bestOrder, archInfo, syn, bestOrderEval, ctx) {
  const [cId, sId, tId] = bestOrder;
  const cName = getFactionName(cId);
  const sName = getFactionName(sId);
  const tName = getFactionName(tId);
  const cP = getProfile(cId);
  const sP = getProfile(sId);
  const tP = getProfile(tId);
  const has = id => bestOrder.includes(id);
  const uniqueNames = bestOrder
    .flatMap(fid => (UNIQUE_TECHS_BY_FACTION[fid] || []).map(tid => getTechById(tid)?.name))
    .filter(Boolean);

  // 1) Core Strategy (one sentence, 20-40 chars)
  let coreStrategy = '';
  if (ctx.soloId === 'interstellar_merchant') {
    coreStrategy = `以${cName}串聯${sName}與${tName}衝刺特殊貿易與文物，達標 42 分並保留 12 金幣。`;
  } else if (ctx.soloId === 'menace_swarm') {
    coreStrategy = `結合${sName}與${tName}壓制蟲群進化並保艦控骰，穩步奪回全部溫暖星球。`;
  } else if (has('zephrion') && has('jamaireh')) {
    coreStrategy = '略過前置直衝銀河網絡，放大星球據點與星港終局雙倍分數。';
  } else if (archInfo.archetype.id === 'tech') {
    coreStrategy = `以${cName}起手降低研發門檻，快速取得高階與專屬科技收益。`;
  } else if (archInfo.archetype.id === 'industry') {
    coreStrategy = `以${cName}建立經濟並壓低發展成本，靠升級星港滾出終局分差。`;
  } else if (archInfo.archetype.id === 'military') {
    coreStrategy = `以${cName}建立早期艦隊與軍力壓制，搶奪戰爭霸主與佔領收益。`;
  } else if (archInfo.archetype.id === 'diplomacy') {
    coreStrategy = `串聯影響力、貿易與低費議會提名，穩定堆高聲望與外交加分。`;
  } else if (archInfo.archetype.id === 'culture') {
    coreStrategy = `高效率累積文物並啟動探索收益，衝刺文物與文化意識形態高分。`;
  } else if (archInfo.archetype.id === 'expansion') {
    coreStrategy = `憑寬廣星球適應與低費殖民快速鋪場，放大星系資源與星球計分。`;
  } else {
    coreStrategy = `以${cName}帶動前期節奏，搭配${sName}與${tName}形成跨路線協同得分。`;
  }

  // 2) Role Positions (6-12 chars each)
  const slotLabels = ['首席', '第二招募', '第三招募'];
  const rolePositions = bestOrder.map((fid, idx) => ({
    factionId: fid,
    name: getFactionName(fid),
    slotLabel: slotLabels[idx],
    role: getProfile(fid)?.shortRole || '',
  }));

  // 3) Concise Synergy Reasons (max 3 bullets, 15-30 chars each)
  const conciseReasons = [];
  const pushReason = (txt) => {
    const t = shortenSentence(txt, 30);
    if (t && !conciseReasons.includes(t) && conciseReasons.length < 3) conciseReasons.push(t);
  };
  for (const r of syn.reasons) {
    if (conciseReasons.length >= 3) break;
    // Compress verbose patterns into punchy 15-30 char tactical bullets
    if (r.includes('略過前置研發「銀河網絡」')) pushReason('澤弗翁跳前置直研銀河網絡，終局星球分翻倍');
    else if (r.includes('超群智識') && r.includes('研發少付')) pushReason('靈能星人研發減 2 金，大幅加速專屬科技成型');
    else if (r.includes('心靈感應')) pushReason('完成高階／專屬科技同步回饋影響力形成循環');
    else if (r.includes('軍事科學家')) pushReason('伊克諾佩德減免軍力專屬科技 2 金研發費');
    else if (r.includes('高效管理')) pushReason('每次進帳影響力皆額外回饋 +1 金錢並降提名費');
    else if (r.includes('靈能連結')) pushReason('佛爾塔終局可將累積影響力 1:1 轉成大量聲望');
    else if (r.includes('分析師')) pushReason('先廣鋪據點再招募佛爾塔，一次爆發金錢與發現');
    else if (r.includes('回收程序')) pushReason('消耗戰艦時觸發費穆爾 V5 回收，每輪多補現金');
    else if (r.includes('快速建設')) pushReason('高產能直轉費穆爾 V5 2 產能星港，省下大量金錢');
    else if (r.includes('解鎖探索異象所需的軍力')) pushReason('具備軍力 ≥ 1 來源，提早解鎖星系異象探索收益');
    else if (r.includes('軍工永動循環')) pushReason('比約多夫持艦產產能、裂刃軍產能轉艦形成循環');
    else if (r.includes('熟練掠奪')) pushReason('主動佔領星球觸發格諾克斯掠奪，每次 +3 金錢');
    else if (r.includes('收藏家')) pushReason('穩定文物產出加速弗蘭德爾每輪生產結算聲望');
    else if (r.includes('死亡射線')) pushReason('累積文物同步推高海卡里姆軍力，攻守兼備');
    else if (r.includes('地核採掘')) pushReason('拉高產能放大古利伊每輪自動發現產出');
    else if (r.includes('守成')) pushReason('多星適應助沃杜同星系連鋪，免費收割文物');
    else if (r.includes('遊牧')) pushReason('低費殖民觸發星旅者遊牧，省行動點免費研發／考古');
    else if (r.includes('自然形成')) {
      const ideoObj = IDEOLOGIES[syn.ideoInfo.major];
      pushReason(`自然鎖定「${ideoObj?.name || ''}」多數理念（${ideoObj?.scoringText || ''}）`);
    } else if (r.includes('覆蓋') && r.includes('星球適應')) {
      pushReason(`覆蓋 ${syn.coveredPlanets.size} 種星球適應，殖民彈性高少棄牌`);
    } else if (r.includes('涵蓋') && r.includes('三種不同星球')) {
      pushReason('三色星球適應完全互補，開局殖民目標充足');
    } else {
      pushReason(r);
    }
  }
  if (conciseReasons.length === 0) {
    pushReason(`${cName}與${sName}分工明確，兼顧前期經濟與終局得分`);
  }

  // 4) Scoring Tags (max 3 short tags, e.g. 科技｜文物｜科學理念)
  const scoringTags = [];
  const addTag = (tag) => { if (tag && !scoringTags.includes(tag) && scoringTags.length < 3) scoringTags.push(tag); };
  if (has('jamaireh')) addTag('銀河網絡');
  if (syn.ideoInfo.major === 'science' || syn.totalUniqueTechs >= 2) addTag('高階科技');
  if (syn.ideoInfo.major === 'industry' || bestOrder.some(id => getProfile(id)?.tags.includes('develop_discount')) || has('zahaleon')) addTag('星港升級');
  if (syn.ideoInfo.major === 'explore' || bestOrder.some(id => getProfile(id)?.produces.includes('relics'))) addTag('古星文物');
  if (syn.ideoInfo.major === 'military' || bestOrder.some(id => getProfile(id)?.tags.includes('conquer_enable'))) addTag('戰爭佔領');
  if (syn.ideoInfo.major === 'diplomacy' || bestOrder.some(id => getProfile(id)?.tags.includes('nominate_boost')) || has('pholtar') || has('vlandeur') || has('cheiki')) addTag('議會聲望');
  if (syn.ideoInfo.major) addTag(`${IDEOLOGIES[syn.ideoInfo.major].name}理念`);
  if (scoringTags.length < 2) addTag('星球據點');
  if (scoringTags.length < 3) addTag('聲望累積');

  // 5) Concise Weaknesses (1-2 short bullets)
  const conciseWeaknesses = [];
  const pushWeak = (txt) => {
    const t = shortenSentence(txt, 28);
    if (t && !conciseWeaknesses.includes(t) && conciseWeaknesses.length < 2) conciseWeaknesses.push(t);
  };
  for (const w of syn.weaknesses) {
    if (conciseWeaknesses.length >= 2) break;
    if (w.includes('軍力 ≥ 1')) pushWeak('開局無軍力來源，探索前須先補軍力科技或貿易');
    else if (w.includes('適應嚴重重疊')) pushWeak('星球適應重複，殖民彈性不足須靠棄牌補色');
    else if (w.includes('僅覆蓋') && w.includes('兩類星球')) pushWeak('星球適應僅涵蓋兩類，須留異色手牌作備用');
    else if (w.includes('三種不同意識形態')) pushWeak('三色理念分散，終局前須留 1 張手牌指定理念');
    else if (w.includes('變種群') && w.includes('衝突')) pushWeak('變種群零產能條件與堆疊產能路線互相衝突');
    else if (w.includes('德羅達') && w.includes('放棄佔領')) pushWeak('德羅達和平收益與主動佔領路線存在牽制');
    else if (w.includes('專屬高階科技') && w.includes('難以全數')) pushWeak('專屬科技偏多且缺減費，須取捨研發順序');
    else if (w.includes('合計登場金錢')) pushWeak('開局現金偏緊，R1 須優先控管資金與產能');
    else if (w.includes('軍事壓制力偏溫和')) pushWeak('軍事壓制偏溫和，R2 起須保持艦隊防禦星港');
    else pushWeak(w);
  }

  // 6) R1-R5 Concise Timeline (one short action line per round)
  const r1 = cP.tags.includes('colonize_discount') || cP.tags.includes('multi_planet_adapt')
    ? `${cName}首席起手，搶占高報酬星球`
    : cP.tags.includes('tech_discount') || cP.tags.includes('tech_skip_prereq')
      ? `${cName}首席起手，建立經濟並啟動研發`
      : `${cName}首席起手，穩健建立經濟與據點`;

  const r2 = `招募${sName}，${
    sP.tags.includes('tech_discount') || sP.tags.includes('tech_skip_prereq') || archInfo.archetype.id === 'tech'
      ? '啟動研發協同循環'
      : sP.tags.includes('develop_discount') || archInfo.archetype.id === 'industry'
        ? '升級首座星港拉高產能'
        : archInfo.archetype.id === 'military'
          ? '補強艦隊搶佔戰爭優勢'
          : archInfo.archetype.id === 'diplomacy'
            ? '推進貿易與議會影響力'
            : archInfo.archetype.id === 'culture'
              ? '啟動探索與文物累積'
              : '擴大雙核心資源節奏'
  }`;

  const r3 = tId === 'voicavus'
    ? `先完成 2–3 項科技再招募${tName}爆產能`
    : tId === 'pholtar'
      ? `鋪滿 2–4 顆據點後招募${tName}領爆發資源`
      : uniqueNames.length > 0
        ? `招募${tName}，研發專屬「${uniqueNames[0]}」`
        : `招募${tName}成型三陣營並推進核心分數`;

  const r4 = uniqueNames.length >= 2
    ? `補齊「${uniqueNames[1]}」並擴大星港／文物優勢`
    : archInfo.archetype.id === 'military'
      ? '壓制戰爭霸主並保護主力星球'
      : archInfo.archetype.id === 'diplomacy'
        ? '搶佔高分議會席位與黃金時代'
        : archInfo.archetype.id === 'culture'
          ? '掃蕩星系異象並透過考古堆高文物'
          : archInfo.archetype.id === 'industry'
            ? '密集升級星港並留意行星護盾防禦'
            : '擴張主力得分引擎並防範對手搶位';

  let r5 = '最大化終局意識形態與聲望分數';
  if (ctx.soloId === 'interstellar_merchant') r5 = '衝刺文物高分線並精準留滿 12 金幣';
  else if (ctx.soloId === 'menace_swarm') r5 = '奪回全部溫暖星並確保聲望、戰艦壓過蟲群';
  else if (has('jamaireh')) r5 = '確保完成銀河網絡，星港雙倍衝刺終局';
  else if (has('pholtar')) r5 = '完成靈能連結將剩餘影響 1:1 轉聲望';
  else if (syn.ideoInfo.isSplit) r5 = '打出 1 張手牌指定終局理念並收割餘分';
  else r5 = `圍繞${IDEOLOGIES[syn.ideoInfo.major].name}理念衝刺，餘款轉文物／聲望`;

  const timeline = [
    { round: 'R1', text: r1 },
    { round: 'R2', text: r2 },
    { round: 'R3', text: r3 },
    { round: 'R4', text: r4 },
    { round: 'R5', text: r5 },
  ];

  return {
    coreStrategy,
    rolePositions,
    conciseReasons,
    scoringTags,
    conciseWeaknesses,
    timeline,
  };
}

/**
 * Evaluate a single 3-faction combination across all 6 recruitment orders (or locked chief orders in solo).
 */
export function evaluateCombination(ids, ctx, handIds = [], options = {}) {
  const lockedChief = options.lockedChief || null;
  const syn = analyzeTripleSynergy(ids, ctx, handIds);
  const profiles = ids.map(id => getProfile(id)).filter(Boolean);
  const factions = ids.map(id => getFactionById(id)).filter(Boolean);

  // Evaluate legal permutations (6 for normal draft; 2 when chief is locked in Solo 3/4)
  const allPerms = generatePermutations3(ids);
  const legalPerms = lockedChief ? allPerms.filter(p => p[0] === lockedChief) : allPerms;

  let bestOrder = legalPerms[0];
  let bestOrderEval = { orderScore: -Infinity, openingScore: 50, orderNote: '' };
  for (const perm of legalPerms) {
    const ev = evaluateOrder(perm, ctx);
    if (ev.orderScore > bestOrderEval.orderScore) {
      bestOrderEval = ev;
      bestOrder = perm;
    }
  }

  // Reuse existing ai.js scoreFactionValue() as a calibrated baseline reference
  const aiIndividualAvg = ids.reduce((sum, fid) => sum + scoreFactionValue(ctx.vis, ctx.me, fid, 'expert'), 0) / ids.length;
  const aiNorm = clamp(42 + aiIndividualAvg * 3.1, 30, 95);

  // 1. Synergy (30%) — combines triple synergy engine + order optimization quality
  const synergyDim = clamp(syn.synergyScore * 0.78 + bestOrderEval.orderScore * 0.22, 20, 100);

  // 2. Endgame VP Potential (25%)
  const avgEndgame = profiles.reduce((s, p) => s + p.ratings.endgame, 0) / profiles.length;
  let endgameBonus = 0;
  if (!syn.ideoInfo.isSplit) endgameBonus += 5;
  if (ids.includes('jamaireh')) endgameBonus += 8;
  if (ids.includes('pholtar') && bestOrder[0] !== 'pholtar') endgameBonus += 6;
  if (syn.synergyScore >= 72) endgameBonus += 5;
  const endgameDim = clamp(avgEndgame * 0.85 + aiNorm * 0.15 + endgameBonus, 25, 100);

  // 3. Economy & Resource Efficiency (15%)
  const avgEcon = profiles.reduce((s, p) => s + p.ratings.economy, 0) / profiles.length;
  const debutCashBonus = Math.min(10, syn.debutSum.credits * 1.15);
  const discountCount = profiles.filter(p =>
    p.tags.includes('colonize_discount') || p.tags.includes('develop_discount') || p.tags.includes('tech_discount') || p.tags.includes('retrieve_discount')
  ).length;
  const economyDim = clamp(avgEcon * 0.78 + debutCashBonus + discountCount * 4.5 + (syn.debutSum.industry * 5), 25, 100);

  // 4. Planet & Map Adaptation (10%) — uses ONLY revealed systems!
  let matchedOpenPlanets = 0;
  for (const pt of syn.coveredPlanets) {
    matchedOpenPlanets += ctx.openPlanetCounts[pt] || 0;
  }
  const coverageRatio = ctx.totalOpenPlanets > 0 ? matchedOpenPlanets / ctx.totalOpenPlanets : syn.coveredPlanets.size / 5;
  let planetFocusBonus = 0;
  for (const p of profiles) {
    for (const focusPt of p.planetFocus) {
      if (focusPt !== 'barren') {
        const cnt = ctx.openPlanetCounts[focusPt] || 0;
        if (cnt >= 2) planetFocusBonus += 4;
        else if (cnt === 1) planetFocusBonus += 2;
        else if (ctx.totalOpenPlanets > 0 && p.planetFocus.length <= 2) planetFocusBonus -= 3;
      } else if ((ctx.openPlanetCounts.barren || 0) >= 1) {
        planetFocusBonus += 3;
      }
    }
  }
  if (ctx.openAnomalies >= 2 && profiles.some(p => p.tags.includes('explore_boost'))) {
    planetFocusBonus += 5;
  }
  const diversityBase = syn.coveredPlanets.size >= 5 ? 92 : syn.coveredPlanets.size === 4 ? 84 : syn.coveredPlanets.size === 3 ? 74 : syn.coveredPlanets.size === 2 ? 56 : 32;
  const mapFitDim = clamp(diversityBase * 0.58 + (coverageRatio * 100) * 0.42 + planetFocusBonus, 20, 100);

  // 5. Tech & Growth Potential (10%)
  const avgTech = profiles.reduce((s, p) => s + p.ratings.tech, 0) / profiles.length;
  const techBonus = Math.min(12, syn.totalUniqueTechs * 4) + (profiles.some(p => p.tags.includes('tech_discount') || p.tags.includes('tech_skip_prereq')) ? 7 : 0);
  const techGrowthDim = clamp(avgTech * 0.82 + techBonus + (profiles.some(p => p.produces.includes('research')) ? 5 : 0), 20, 100);

  // 6. Opening Efficiency (5%)
  const openingDim = clamp(bestOrderEval.openingScore * 0.78 + aiNorm * 0.22, 20, 100);

  // 7. Scenario & Mode Fit (5% in solo; redistributed in normal mode)
  const scenarioFitDim = evaluateScenarioFit(ids, bestOrder, ctx);

  const weights = getEffectiveWeights(Boolean(ctx.soloId));
  const compositeRaw =
    synergyDim * weights.synergy +
    endgameDim * weights.endgame +
    economyDim * weights.economy +
    mapFitDim * weights.mapFit +
    techGrowthDim * weights.techGrowth +
    openingDim * weights.opening +
    scenarioFitDim * weights.scenarioFit;

  const compositeScore = clamp(compositeRaw, 25, 98);
  const archInfo = classifyArchetype(ids, syn);

  // 5 UI horizontal bars: 科技、經濟、軍事、協同、殖民
  const avgMil = profiles.reduce((s, p) => s + p.ratings.military, 0) / profiles.length;
  const milBonus = (syn.debutSum.fleet >= 4 ? 7 : 0) + (syn.debutSum.power >= 1 ? 8 : 0) + (profiles.some(p => p.tags.includes('power_gen')) ? 6 : 0);
  const militaryBar = clamp(avgMil * 0.85 + milBonus, 15, 100);

  const avgCol = profiles.reduce((s, p) => s + p.ratings.colonize, 0) / profiles.length;
  const colonizeBar = clamp(avgCol * 0.55 + mapFitDim * 0.45, 20, 100);

  const bars = {
    tech: techGrowthDim,
    economy: economyDim,
    military: militaryBar,
    synergy: synergyDim,
    colonize: colonizeBar,
  };

  const roadmap = buildRoadmap(bestOrder, archInfo, syn, ctx);
  const concise = buildConciseComboSummary(bestOrder, archInfo, syn, bestOrderEval, ctx);

  // Append recruitment order rationale if it adds clear tactical clarity
  const finalReasons = [...syn.reasons];
  if (bestOrderEval.orderNote && !finalReasons.some(r => r.includes(bestOrderEval.orderNote.slice(0, 8)))) {
    finalReasons.push(`招募順序建議：${bestOrderEval.orderNote}`);
  }

  return {
    ids: [...bestOrder], // Ordered: [chief, second, third]
    chiefId: bestOrder[0],
    secondId: bestOrder[1],
    thirdId: bestOrder[2],
    factions: bestOrder.map(id => getFactionById(id)),
    archetype: archInfo.archetype,
    compositeScore,
    scoreLabel: '策略適配度',
    dimensions: {
      synergy: synergyDim,
      endgame: endgameDim,
      economy: economyDim,
      mapFit: mapFitDim,
      techGrowth: techGrowthDim,
      opening: openingDim,
      scenarioFit: scenarioFitDim,
    },
    bars,
    // Concise V1.1 presentation layer (default UI)
    coreStrategy: concise.coreStrategy,
    rolePositions: concise.rolePositions,
    conciseReasons: concise.conciseReasons,
    scoringTags: concise.scoringTags,
    conciseWeaknesses: concise.conciseWeaknesses,
    timeline: concise.timeline,
    // Full detailed analysis (expandable on demand)
    reasons: finalReasons.slice(0, 4),
    scoringSources: syn.scoringSources,
    weaknesses: syn.weaknesses,
    roadmap,
    orderNote: bestOrderEval.orderNote,
    coveredPlanets: [...syn.coveredPlanets],
    majorityIdeology: syn.ideoInfo.major,
    permutationsEvaluated: legalPerms.length,
    weightsUsed: weights,
  };
}

/**
 * Select Top 3 diverse, high-quality recommendations from all evaluated combinations.
 * Maximizes archetype & roster differentiation WITHOUT forcing weak/unreasonable combos.
 */
function selectTopRecommendations(evaluated, count = 3) {
  if (!evaluated.length) return [];
  const sorted = [...evaluated].sort((a, b) => b.compositeScore - a.compositeScore || b.dimensions.synergy - a.dimensions.synergy);
  const picks = [sorted[0]];

  while (picks.length < count && picks.length < sorted.length) {
    const usedArch = new Set(picks.map(p => p.archetype.id));
    const bestRemaining = sorted.find(c => !picks.includes(c));
    if (!bestRemaining) break;

    let chosen = null;
    let bestAdjusted = -Infinity;

    for (const cand of sorted) {
      if (picks.includes(cand)) continue;
      // Never force an unreasonable combo (must stay within 10 pts of bestRemaining and >= 54)
      if (cand.compositeScore < 54 || bestRemaining.compositeScore - cand.compositeScore > 10) continue;

      const maxOverlap = Math.max(...picks.map(p => cand.ids.filter(id => p.ids.includes(id)).length));
      // Avoid merely rearranging or repeating almost identical roles unless no better alternative exists
      let diversityAdj = 0;
      if (!usedArch.has(cand.archetype.id)) diversityAdj += 5.5;
      if (maxOverlap === 0) diversityAdj += 3.5;
      else if (maxOverlap === 1) diversityAdj += 2.0;
      else if (maxOverlap >= 2) diversityAdj -= 2.5;

      const adjusted = cand.compositeScore + diversityAdj;
      if (adjusted > bestAdjusted) {
        bestAdjusted = adjusted;
        chosen = cand;
      }
    }

    picks.push(chosen || bestRemaining);
  }

  return picks
    .sort((a, b) => b.compositeScore - a.compositeScore || b.dimensions.synergy - a.dimensions.synergy)
    .map((combo, idx) => ({ ...combo, rank: idx + 1 }));
}

/**
 * Step 1/2: Analyze opening hand for Mulligan (keep vs up to 3 discards, never forcing 3).
 */
function analyzeMulligan(handIds, evaluatedCombos, top3, ctx) {
  const topPool = evaluatedCombos.slice(0, Math.min(8, evaluatedCombos.length));
  const top3Ids = new Set(top3.flatMap(c => c.ids));
  const bestComboIds = new Set(top3[0]?.ids || []);

  // Count planet frequency across hand to detect low-value planet duplicates
  const handPlanetCounts = {};
  for (const fid of handIds) {
    const pt = getFactionById(fid)?.planet;
    if (pt) handPlanetCounts[pt] = (handPlanetCounts[pt] || 0) + 1;
  }

  const cardReports = handIds.map(fid => {
    const f = getFactionById(fid);
    const p = getProfile(fid);
    const aiVal = scoreFactionValue(ctx.vis, ctx.me, fid, 'expert');

    // Best combo score containing this faction & frequency in Top 8 combos
    const containing = evaluatedCombos.filter(c => c.ids.includes(fid));
    const peakCombo = containing.length ? Math.max(...containing.map(c => c.compositeScore)) : 50;
    const avgTop3Containing = containing.slice(0, 3).reduce((s, c) => s + c.compositeScore, 0) / Math.max(1, Math.min(3, containing.length));
    const topFreq = topPool.filter(c => c.ids.includes(fid)).length;

    const mapMatches = p ? p.adaptPlanets.reduce((s, pt) => s + (ctx.openPlanetCounts[pt] || 0), 0) : 0;
    const isRank1Core = bestComboIds.has(fid);
    const isTop3Core = top3Ids.has(fid);
    const isDuplicatePlanet = (handPlanetCounts[f?.planet] || 0) >= 3 && !(p?.tags.includes('multi_planet_adapt'));

    // Keep priority score (0..100)
    let keepScore =
      peakCombo * 0.48 +
      avgTop3Containing * 0.22 +
      Math.min(18, topFreq * 2.8) +
      Math.min(12, aiVal * 1.1) +
      Math.min(6, mapMatches * 2.2) +
      (isRank1Core ? 7 : isTop3Core ? 3 : 0) -
      (isDuplicatePlanet ? 5 : 0);

    keepScore = clamp(keepScore, 15, 100);

    return {
      factionId: fid,
      faction: f,
      profile: p,
      keepScore,
      peakCombo,
      topFreq,
      isRank1Core,
      isTop3Core,
      mapMatches,
      isDuplicatePlanet,
      aiVal: +aiVal.toFixed(2),
    };
  });

  // Determine keep / optional / discard (0..3 discards, never forcing 3 if hand is cohesive!)
  const sortedByKeepDesc = [...cardReports].sort((a, b) => b.keepScore - a.keepScore);
  const topScore = sortedByKeepDesc[0]?.keepScore || 75;
  const rank1Cutoff = top3[0]?.compositeScore || 72;

  const discardCandidates = [...cardReports]
    .filter(c => !c.isRank1Core) // Never suggest discarding a card from the #1 recommended alliance!
    .sort((a, b) => a.keepScore - b.keepScore);

  const recommendedDiscardIds = [];
  for (const cand of discardCandidates) {
    if (recommendedDiscardIds.length >= 3) break;
    // Only recommend discarding if clearly weaker than hand core or low combo participation
    const gapFromBest = rank1Cutoff - cand.peakCombo;
    const clearlyWeak =
      (cand.keepScore < 64 && cand.topFreq <= 2) ||
      (gapFromBest >= 7 && !cand.isTop3Core) ||
      (cand.keepScore < topScore - 16 && cand.topFreq <= 1) ||
      (cand.isDuplicatePlanet && !cand.isTop3Core && cand.keepScore < 72);

    if (clearlyWeak) {
      recommendedDiscardIds.push(cand.factionId);
    }
  }

  const cards = cardReports
    .map(c => {
      let status = 'optional';
      let statusLabel = '備選';
      let reason = '';
      let shortReason = '';

      if (recommendedDiscardIds.includes(c.factionId)) {
        status = 'discard';
        statusLabel = '建議棄換';
        if (c.isDuplicatePlanet) {
          reason = `與手牌中其他「${PLANET_ZH[c.faction.planet]}」陣營適應重疊，且與主力陣容協同偏弱，換牌有機會補齊關鍵拼圖`;
          shortReason = `與手牌${PLANET_ZH[c.faction.planet]}適應重疊，建議換牌`;
        } else if (c.topFreq === 0) {
          reason = `未進入目前前 8 組高協同聯盟（${c.profile.weaknessNote}），重抽期望值較高`;
          shortReason = `與主力陣容協同低，重抽期望更高`;
        } else {
          reason = `與現有手牌主力流派連動偏低（${c.profile.shortRole}），建議棄換尋找更契合的輔助或得分核心`;
          shortReason = `與主力流派連動弱（${c.profile.shortRole}）`;
        }
      } else if (c.isRank1Core || c.keepScore >= 76) {
        status = 'keep';
        statusLabel = '建議保留';
        reason = c.isRank1Core
          ? `首選推薦陣容核心之一（${c.profile.shortRole}）：${c.profile.keyAbilitySummary}`
          : `高協同多路線骨幹（${c.profile.shortRole}），可靈活銜接多組推薦聯盟`;
        shortReason = c.isRank1Core
          ? `首選核心：${c.profile.shortRole}`
          : `多路線骨幹：${c.profile.shortRole}`;
      } else {
        status = 'optional';
        statusLabel = '備選';
        reason = `${c.profile.shortRole}；即使不入盟也可留作免費戰術支援（${formatSupportPlain(c.faction.support)}）或${PLANET_ZH[c.faction.planet]}適應備牌`;
        shortReason = `${c.profile.shortRole}，可作支援或${PLANET_ZH[c.faction.planet]}備牌`;
      }

      return {
        factionId: c.factionId,
        name: c.faction.name,
        en: c.faction.en,
        art: c.faction.art,
        ideology: c.faction.ideology,
        planet: c.faction.planet,
        status,
        statusLabel,
        keepScore: c.keepScore,
        shortRole: c.profile.shortRole,
        shortReason,
        reason,
      };
    })
    .sort((a, b) => {
      const order = { keep: 0, optional: 1, discard: 2 };
      return order[a.status] - order[b.status] || b.keepScore - a.keepScore;
    });

  // Identify suitable strategic archetypes for this 7-card hand
  const suitableArchetypes = [];
  const seenArch = new Set();
  for (const combo of top3) {
    if (!seenArch.has(combo.archetype.id)) {
      seenArch.add(combo.archetype.id);
      suitableArchetypes.push({
        ...combo.archetype,
        score: combo.compositeScore,
        sampleNames: combo.factions.map(f => f.name).join('＋'),
      });
    }
  }

  // Highlight top potential synergy pairs/triples worth preserving
  const potentialSynergies = top3.slice(0, 2).map(combo => ({
    factions: combo.factions.map(f => f.name),
    factionIds: combo.ids,
    archetypeName: `${combo.archetype.icon} ${combo.archetype.name}`,
    summary: combo.reasons[0] || '',
    score: combo.compositeScore,
  }));

  const summary = recommendedDiscardIds.length === 0
    ? '目前七張手牌結構紮實且核心協同明確，建議直接全數保留，無須勉強棄換。'
    : `建議優先保留核心骨架，可考慮棄換 ${recommendedDiscardIds.length} 張低協同角色（最多 3 張，不強制棄滿）以強化聯盟深度。`;

  return {
    keepIds: cards.filter(c => c.status === 'keep').map(c => c.factionId),
    optionalIds: cards.filter(c => c.status === 'optional').map(c => c.factionId),
    discardIds: recommendedDiscardIds,
    cards,
    suitableArchetypes,
    potentialSynergies,
    summary,
  };
}

function formatSupportPlain(support) {
  if (!support) return '無';
  const labels = { credits: '金錢', research: '發現', influence: '影響力', fleet: '戰艦', prestige: '聲望' };
  return Object.entries(support)
    .filter(([, v]) => v > 0)
    .map(([k, v]) => `+${v} ${labels[k] || k}`)
    .join('、');
}

/**
 * Main entry point: Analyze the current player's opening hand (or Solo Scenario setup).
 *
 * - Normal mode (7-card hand, Step 1 Mulligan or Step 2 Chief selection):
 *   Evaluates all C(7,3) = 35 unique 3-faction combinations & all 210 recruitment orders.
 * - Solo Scenarios 3 & 4 (fixed chief + 6 hand cards):
 *   Evaluates all C(6,2) = 15 three-faction combinations with fixed chief & 30 legal orders.
 * - Solo Scenarios 1, 2, 5 (fixed alliance, 0 hand cards):
 *   Returns honest scenario guidance & explicit evaluation limitation notice (no fabricated 7-card score).
 */
export function analyzeOpeningHand(state, playerIdx = 0, options = {}) {
  const ctx = buildAdvisorContext(state, playerIdx);
  const me = ctx.me;
  const handIds = Array.isArray(options.handOverride)
    ? options.handOverride.filter(id => Boolean(getFactionById(id)))
    : [...(me?.hand || [])];

  // Handle Solo Scenarios with fixed rosters (Scenarios 1, 2, 5)
  if (ctx.soloMeta && !ctx.soloMeta.hasSelectableDraft && !options.handOverride) {
    const fixedIds = [...(me?.alliance || ctx.soloMeta.fixedAlliance || [])];
    return {
      version: ADVISOR_VERSION,
      mode: 'solo_fixed',
      step: 'solo_briefing',
      soloScenario: {
        id: ctx.soloMeta.id,
        name: ctx.soloMeta.name,
        goalSummary: ctx.soloMeta.goalSummary,
        limitationNotice: ctx.soloMeta.limitationNotice,
        r1ToR5Plan: ctx.soloMeta.r1ToR5Plan,
      },
      canScoreCombos: false,
      handIds: [],
      fixedAlliance: fixedIds.map(id => ({
        faction: getFactionById(id),
        profile: getProfile(id),
      })).filter(x => x.faction),
      totalCombinationsEvaluated: 0,
      totalPermutationsEvaluated: 0,
      mulligan: null,
      recommendations: [],
      weightsUsed: getEffectiveWeights(true),
      mapSnapshot: {
        revealedSystemCount: ctx.revealedSystemCount,
        openPlanetCounts: ctx.openPlanetCounts,
        openAnomalies: ctx.openAnomalies,
      },
    };
  }

  // Handle Solo Scenarios 3 & 4 (fixed Chief + 6 hand cards)
  if (ctx.soloMeta && ctx.soloMeta.hasSelectableDraft && !options.handOverride && me?.alliance?.length >= 1) {
    const fixedChief = me.alliance[0];
    const pool = handIds.filter(id => id !== fixedChief);
    const triples = [];
    for (let i = 0; i < pool.length - 1; i++) {
      for (let j = i + 1; j < pool.length; j++) {
        triples.push([fixedChief, pool[i], pool[j]]);
      }
    }
    const evaluated = triples
      .map(t => evaluateCombination(t, ctx, [fixedChief, ...pool], { lockedChief: fixedChief }))
      .sort((a, b) => b.compositeScore - a.compositeScore);
    const totalPerms = evaluated.reduce((s, c) => s + c.permutationsEvaluated, 0);
    const top3 = selectTopRecommendations(evaluated, 3);

    return {
      version: ADVISOR_VERSION,
      mode: 'solo_draft',
      step: 'alliance',
      soloScenario: {
        id: ctx.soloMeta.id,
        name: ctx.soloMeta.name,
        goalSummary: ctx.soloMeta.goalSummary,
        limitationNotice: ctx.soloMeta.limitationNotice,
        r1ToR5Plan: ctx.soloMeta.r1ToR5Plan,
      },
      canScoreCombos: true,
      fixedChiefId: fixedChief,
      handIds: [fixedChief, ...pool],
      totalCombinationsEvaluated: evaluated.length,
      totalPermutationsEvaluated: totalPerms,
      mulligan: null,
      recommendations: top3,
      allCombinations: evaluated,
      weightsUsed: getEffectiveWeights(true),
      mapSnapshot: {
        revealedSystemCount: ctx.revealedSystemCount,
        openPlanetCounts: ctx.openPlanetCounts,
        openAnomalies: ctx.openAnomalies,
      },
    };
  }

  // Standard 7-card (or >=3-card) opening draft analysis
  const uniqueHand = [...new Set(handIds)].filter(id => Boolean(getFactionById(id)));
  const triples = generateTriples(uniqueHand);
  const evaluated = triples
    .map(t => evaluateCombination(t, ctx, uniqueHand))
    .sort((a, b) => b.compositeScore - a.compositeScore || b.dimensions.synergy - a.dimensions.synergy);
  const totalPerms = evaluated.reduce((s, c) => s + c.permutationsEvaluated, 0);
  const top3 = selectTopRecommendations(evaluated, 3);

  const isMulliganStep = state?.phase === 'draft' && !state?.players?.[playerIdx]?.mulliganDone;
  const mulligan = analyzeMulligan(uniqueHand, evaluated, top3, ctx);

  return {
    version: ADVISOR_VERSION,
    mode: ctx.soloId ? 'solo_custom_hand' : 'normal',
    step: isMulliganStep ? 'mulligan' : 'chief',
    soloScenario: ctx.soloMeta
      ? {
          id: ctx.soloMeta.id,
          name: ctx.soloMeta.name,
          goalSummary: ctx.soloMeta.goalSummary,
          limitationNotice: ctx.soloMeta.limitationNotice,
          r1ToR5Plan: ctx.soloMeta.r1ToR5Plan,
        }
      : null,
    canScoreCombos: evaluated.length > 0,
    handIds: uniqueHand,
    totalCombinationsEvaluated: evaluated.length,
    totalPermutationsEvaluated: totalPerms,
    mulligan,
    recommendations: top3,
    allCombinations: evaluated,
    weightsUsed: getEffectiveWeights(Boolean(ctx.soloId)),
    mapSnapshot: {
      revealedSystemCount: ctx.revealedSystemCount,
      openPlanetCounts: ctx.openPlanetCounts,
      openAnomalies: ctx.openAnomalies,
    },
  };
}

/**
 * Integrity helper: verify every faction in OFFICIAL_FACTIONS (all 45) has a structured profile.
 */
export function verifyAllFactionProfiles() {
  const missing = OFFICIAL_FACTIONS.filter(f => !FACTION_PROFILES[f.id]).map(f => f.id);
  const extra = Object.keys(FACTION_PROFILES).filter(id => !OFFICIAL_FACTIONS.some(f => f.id === id));
  return {
    totalOfficial: OFFICIAL_FACTIONS.length,
    totalProfiles: Object.keys(FACTION_PROFILES).length,
    missing,
    extra,
    ok: missing.length === 0 && extra.length === 0 && OFFICIAL_FACTIONS.length === 45,
  };
}
