import { OFFICIAL_FACTIONS, UNIQUE_TECHS } from './official.js?v=ideology-score-1';
// Original game data and procedural SVG artwork for 《星環開拓紀》 (Astral Frontier)

export const SEAT_COLORS = [
  { id: 'cyan', name: '青藍星盟', hex: '#38bdf8', soft: 'rgba(56,189,248,0.18)', border: 'rgba(56,189,248,0.65)' },
  { id: 'amber', name: '琥珀星聯', hex: '#fbbf24', soft: 'rgba(251,191,36,0.18)', border: 'rgba(251,191,36,0.65)' },
  { id: 'rose', name: '緋紅星團', hex: '#fb7185', soft: 'rgba(251,113,133,0.18)', border: 'rgba(251,113,133,0.65)' },
  { id: 'emerald', name: '翠綠議會', hex: '#34d399', soft: 'rgba(52,211,153,0.18)', border: 'rgba(52,211,153,0.65)' },
];

export const AI_DIFFICULTIES = {
  easy: { id: 'easy', name: '新手', desc: '傾向直覺擴張，較少針對對手卡位' },
  standard: { id: 'standard', name: '標準', desc: '均衡發展產能、科技與星球據點，會留意高分目標' },
  expert: { id: 'expert', name: '專家', desc: '精密計算終局分數與陣營協同，積極搶奪對手目標星系' },
};

export const RESOURCE_META = {
  credits:   { label: '金幣', short: '金幣', symbol: '◈', color: '#fbbf24', desc: '主要資金，用於建立據點、升級星港、研發與貿易（上限 15）。' },
  industry:  { label: '產能',   short: '產能', symbol: '⚙', color: '#fb923c', desc: '每輪整備階段產出等量金幣（上限 12）。' },
  research:  { label: '發現',   short: '發現', symbol: '⬡', color: '#38bdf8', desc: '用於研發科技與考古文物。' },
  influence: { label: '影響力', short: '影響', symbol: '✦', color: '#c084fc', desc: '用於外交合約與聲望爭奪。' },
  fleet:     { label: '艦隊',   short: '艦隊', symbol: '▲', color: '#5eead4', desc: '用於探索星系異象，並計入艦隊檢閱（上限 6）。' },
  power:     { label: '軍力',   short: '軍力', symbol: '⛨', color: '#fb7185', desc: '提升艦隊檢閱戰力與戰後留艦上限（上限 10）。' },
  prestige:  { label: '聲望',   short: '聲望', symbol: '★', color: '#fde047', desc: '直接計為終局勝利點（1 點 = 1 分），亦為平手決勝依據。' },
  relics:    { label: '文物',   short: '文物', symbol: '◆', color: '#f472b6', desc: '古代星環遺物，終局每件值 2 分。' },
};

export const PLANET_TYPES = {
  oceanic:  { id: 'oceanic',  name: '海洋', color: '#38bdf8', color2: '#1d4ed8', icon: '💧', badge: '海' },
  verdant:  { id: 'verdant',  name: '溫帶', color: '#34d399', color2: '#15803d', icon: '🌿', badge: '綠' },
  desert:   { id: 'desert',   name: '沙漠', color: '#f59e0b', color2: '#b45309', icon: '☀', badge: '沙' },
  volcanic: { id: 'volcanic', name: '火山', color: '#f87171', color2: '#b91c1c', icon: '🔥', badge: '熔' },
  arctic:   { id: 'arctic',   name: '極地', color: '#e2e8f0', color2: '#64748b', icon: '❄', badge: '冰' },
  barren:   { id: 'barren',   name: '荒蕪', color: '#a78bfa', color2: '#4c1d95', icon: '🪨', badge: '荒' },
};

export const IDEOLOGIES = {
  science:  { id: 'science',  name: '科學', icon: '⬡', color: '#38bdf8', scoringText: '每項已研發科技 +2 分' },
  industry: { id: 'industry', name: '工業', icon: '⚙', color: '#fb923c', scoringText: '每座升級星港 +3 分' },
  explore:  { id: 'explore',  name: '文化', icon: '✦', color: '#5eead4', scoringText: '每件文物 +1 分，且每完成 1 次探索 +1 分' },
  military: { id: 'military', name: '軍事', icon: '⛨', color: '#fb7185', scoringText: '每 2 點軍力 +2 分，且每 2 艘艦隊 +1 分' },
  diplomacy:{ id: 'diplomacy',name: '外交', icon: '★', color: '#fde047', scoringText: '每 3 點聲望額外 +1 分，每 2 點影響力 +1 分' },
};

// 45 Official Character Portraits & Factions (40 Base + 5 KS Exclusive)
export const FACTIONS = [
  {
    "id": "zephrion",
    "name": "澤弗翁",
    "en": "Zephrion",
    "ideology": "science",
    "planet": "arctic",
    "promo": false,
    "accent": "#38bdf8",
    "art": "img/factions/zephrion.webp",
    "debut": {
      "fleet": 1,
      "credits": 1
    },
    "support": {
      "research": 1
    },
    "effectTag": "research_skip_prereq",
    "abilityName": "創新精神",
    "trigger": "持續效果 · 每次研發",
    "abilityText": "研發第二階科技時可略過前置科技需求（費用照付）。",
    "flavor": "澤弗翁加入聯盟後，每次研發都可略過科技的前置需求，研發成本照付。"
  },
  {
    "id": "psykrio",
    "name": "靈能星人",
    "en": "Psykrio",
    "ideology": "science",
    "planet": "arctic",
    "promo": false,
    "accent": "#38bdf8",
    "art": "img/factions/psykrio.webp",
    "debut": {
      "fleet": 1,
      "credits": 1
    },
    "support": {
      "research": 1
    },
    "effectTag": "research_discount",
    "abilityName": "超群智識",
    "trigger": "持續效果 · 研發",
    "abilityText": "每次研發科技少付 1 金幣，並額外獲得 +1 聲望。",
    "flavor": "每次研發少付 2 金錢。"
  },
  {
    "id": "ophrellic",
    "name": "奧弗瑞利克",
    "en": "Ophrellic",
    "ideology": "science",
    "planet": "volcanic",
    "promo": false,
    "accent": "#38bdf8",
    "art": "img/factions/ophrellic.webp",
    "debut": {
      "credits": 1
    },
    "support": {
      "research": 1
    },
    "effectTag": "research_discount",
    "abilityName": "遠古傳承",
    "trigger": "持續效果 · 入盟時一次",
    "abilityText": "每次研發科技少付 1 金幣，並額外獲得 +1 聲望。",
    "flavor": "加入聯盟的當下，一次性獲得 2 文物與 1 發現。"
  },
  {
    "id": "human",
    "name": "人類",
    "en": "Human",
    "ideology": "science",
    "planet": "verdant",
    "promo": false,
    "accent": "#38bdf8",
    "art": "img/factions/human.webp",
    "debut": {
      "fleet": 1,
      "credits": 1
    },
    "support": {
      "research": 1
    },
    "effectTag": "trade_prestige",
    "abilityName": "好奇心",
    "trigger": "持續效果 · 每次殖民",
    "abilityText": "每次執行「星際貿易」合約時，額外獲得 +1 聲望。",
    "flavor": "每次殖民時，可額外支付 1 金錢，獲得 1 發現。"
  },
  {
    "id": "legarchaea",
    "name": "雷加爾古族",
    "en": "Legarchaea",
    "ideology": "science",
    "planet": "oceanic",
    "promo": false,
    "accent": "#38bdf8",
    "art": "img/factions/legarchaea.webp",
    "debut": {
      "credits": 2
    },
    "support": {
      "research": 1
    },
    "effectTag": "research_bonus_research",
    "abilityName": "水生作物",
    "trigger": "持續效果 · 每輪生產",
    "abilityText": "每次研發科技後，額外獲得 +1 發現。",
    "flavor": "每輪生產階段結束時，你每有 1 顆海洋球，就獲得 2 金錢。"
  },
  {
    "id": "tekhlifa",
    "name": "特克利法",
    "en": "Tekhlifa",
    "ideology": "science",
    "planet": "desert",
    "promo": false,
    "accent": "#38bdf8",
    "art": "img/factions/tekhlifa.webp",
    "debut": {
      "fleet": 1,
      "credits": 2
    },
    "support": {
      "research": 1
    },
    "effectTag": "research_discount",
    "abilityName": "奈米建造",
    "trigger": "持續效果 · 專屬科技 · 研發後持續",
    "abilityText": "每次研發科技少付 1 金幣，並額外獲得 +1 聲望。",
    "flavor": "完成研發後，每次殖民或發展少付 3 金錢。"
  },
  {
    "id": "inor-xelids",
    "name": "伊諾澤利德",
    "en": "Inor-Xelids",
    "ideology": "science",
    "planet": "oceanic",
    "promo": false,
    "accent": "#38bdf8",
    "art": "img/factions/inor-xelids.webp",
    "debut": {
      "fleet": 1
    },
    "support": {
      "research": 1
    },
    "effectTag": "upgrade_discount",
    "abilityName": "變形戰艦",
    "trigger": "持續效果 · 自由行動",
    "abilityText": "每次「升級星港」少付 1 金幣，並額外獲得 +1 影響力。",
    "flavor": "在自己的行動回合中，每支付 1 發現，可取得 2 艘戰艦。"
  },
  {
    "id": "voicavus",
    "name": "沃伊卡沃斯",
    "en": "Voicavus",
    "ideology": "science",
    "planet": "arctic",
    "promo": false,
    "accent": "#38bdf8",
    "art": "img/factions/voicavus.webp",
    "debut": {
      "fleet": 1,
      "credits": 1
    },
    "support": {
      "research": 1
    },
    "effectTag": "research_bonus_research",
    "abilityName": "合成複製",
    "trigger": "持續效果 · 入盟時一次",
    "abilityText": "每次研發科技後，額外獲得 +1 發現。",
    "flavor": "加入聯盟時，按當下已完成的科技數量結算一次，每項科技獲得 1 生產力。"
  },
  {
    "id": "collective",
    "name": "集體意識",
    "en": "Collective",
    "ideology": "science",
    "planet": "volcanic",
    "promo": true,
    "accent": "#38bdf8",
    "art": "img/factions/collective.webp",
    "debut": {
      "credits": 2
    },
    "support": {
      "research": 1
    },
    "effectTag": "research_discount",
    "abilityName": "集體智慧",
    "trigger": "持續效果 · 每次研發",
    "abilityText": "每次研發科技少付 1 金幣，並額外獲得 +1 聲望。",
    "flavor": "每次研發時，可額外支付 1 影響力，獲得 2 艘戰艦與 1 發現。"
  },
  {
    "id": "auralis",
    "name": "奧拉利斯",
    "en": "Auralis",
    "ideology": "diplomacy",
    "planet": "verdant",
    "promo": false,
    "accent": "#e879f9",
    "art": "img/factions/auralis.webp",
    "debut": {
      "fleet": 1,
      "credits": 3
    },
    "support": {
      "influence": 1
    },
    "effectTag": "prod_influence",
    "abilityName": "高效管理",
    "trigger": "持續效果 · 取得影響力",
    "abilityText": "每輪整備階段額外獲得 +1 影響力。",
    "flavor": "每次取得影響力時，額外獲得 1 金錢。"
  },
  {
    "id": "celestavis",
    "name": "瑟萊斯塔維斯",
    "en": "Celestavis",
    "ideology": "diplomacy",
    "planet": "arctic",
    "promo": false,
    "accent": "#e879f9",
    "art": "img/factions/celestavis.webp",
    "debut": {
      "fleet": 1,
      "credits": 2
    },
    "support": {
      "influence": 1
    },
    "effectTag": "explore_bonus",
    "abilityName": "探險家",
    "trigger": "持續效果 · 探索",
    "abilityText": "每次執行「探索星系」時，額外獲得 +1 金幣與 +1 聲望。",
    "flavor": "每次探索額外獲得 1 發現。"
  },
  {
    "id": "mobesus",
    "name": "莫貝蘇斯",
    "en": "Mobesus",
    "ideology": "diplomacy",
    "planet": "oceanic",
    "promo": false,
    "accent": "#e879f9",
    "art": "img/factions/mobesus.webp",
    "debut": {
      "credits": 5
    },
    "support": {
      "influence": 1
    },
    "effectTag": "trade_prestige",
    "abilityName": "精明商人",
    "trigger": "持續效果 · 貿易",
    "abilityText": "每次執行「星際貿易」合約時，額外獲得 +1 聲望。",
    "flavor": "每次貿易額外獲得 1 金錢。"
  },
  {
    "id": "vlandeur",
    "name": "弗蘭德爾",
    "en": "Vlandeur",
    "ideology": "diplomacy",
    "planet": "desert",
    "promo": false,
    "accent": "#e879f9",
    "art": "img/factions/vlandeur.webp",
    "debut": {
      "credits": 2
    },
    "support": {
      "influence": 1
    },
    "effectTag": "prod_credits",
    "abilityName": "說服力",
    "trigger": "持續效果 · 入盟時一次",
    "abilityText": "每輪整備階段額外獲得 +1 金幣，並將產能上限視為 14。",
    "flavor": "加入聯盟的當下，一次性獲得 2 影響力。"
  },
  {
    "id": "quowen",
    "name": "闊文",
    "en": "Quowen",
    "ideology": "diplomacy",
    "planet": "volcanic",
    "promo": false,
    "accent": "#e879f9",
    "art": "img/factions/quowen.webp",
    "debut": {
      "fleet": 2,
      "credits": 2
    },
    "support": {
      "influence": 1
    },
    "effectTag": "upgrade_prestige",
    "abilityName": "陰謀",
    "trigger": "持續效果 · 入盟時一次",
    "abilityText": "每次「升級星港」時，額外獲得 +1 聲望。",
    "flavor": "加入聯盟的當下，每位手邊有戰艦的對手各失去 1 艘。這個效果只結算一次。"
  },
  {
    "id": "cheiki",
    "name": "切伊奇",
    "en": "Cheiki",
    "ideology": "diplomacy",
    "planet": "verdant",
    "promo": true,
    "accent": "#e879f9",
    "art": "img/factions/cheiki.webp",
    "debut": {
      "credits": 2
    },
    "support": {
      "influence": 1
    },
    "effectTag": "colonize_discount",
    "abilityName": "高生育力",
    "trigger": "持續效果 · 殖民",
    "abilityText": "建立據點時少付 1 金幣（最低為 1 金幣）。",
    "flavor": "每次殖民少付 2 金錢，最低降到 0。"
  },
  {
    "id": "mersoma",
    "name": "梅爾索瑪",
    "en": "Mersoma",
    "ideology": "diplomacy",
    "planet": "oceanic",
    "promo": false,
    "accent": "#e879f9",
    "art": "img/factions/mersoma.webp",
    "debut": {
      "fleet": 2,
      "credits": 1
    },
    "support": {
      "influence": 1
    },
    "effectTag": "research_bonus_research",
    "abilityName": "海洋主宰",
    "trigger": "持續效果 · 取得海洋球",
    "abilityText": "每次研發科技後，額外獲得 +1 發現。",
    "flavor": "每取得 1 顆海洋球，獲得 1 影響力。"
  },
  {
    "id": "drorda",
    "name": "德羅達",
    "en": "Drorda",
    "ideology": "diplomacy",
    "planet": "verdant",
    "promo": false,
    "accent": "#e879f9",
    "art": "img/factions/drorda.webp",
    "debut": {
      "fleet": 2,
      "credits": 2
    },
    "support": {
      "influence": 1
    },
    "effectTag": "war_power",
    "abilityName": "卓越指揮官",
    "trigger": "持續效果 · 入盟時一次",
    "abilityText": "艦隊檢閱視為額外 +1 軍力，且戰後可多保留 1 艘艦隊。",
    "flavor": "加入聯盟的當下，一次性增加 1 軍力。"
  },
  {
    "id": "ikhnopede",
    "name": "伊克諾佩德",
    "en": "Ikhno’pede",
    "ideology": "diplomacy",
    "planet": "desert",
    "promo": false,
    "accent": "#e879f9",
    "art": "img/factions/ikhnopede.webp",
    "debut": {
      "fleet": 3,
      "credits": 2
    },
    "support": {
      "influence": 1
    },
    "effectTag": "research_discount",
    "abilityName": "軍事科學家",
    "trigger": "持續效果 · 每次研發",
    "abilityText": "每次研發科技少付 1 金幣，並額外獲得 +1 聲望。",
    "flavor": "每次研發會增加軍力的科技時，少付 2 金錢。"
  },
  {
    "id": "zahaleon",
    "name": "札哈里昂",
    "en": "Zahaleon",
    "ideology": "industry",
    "planet": "volcanic",
    "promo": false,
    "accent": "#fb923c",
    "art": "img/factions/zahaleon.webp",
    "debut": {
      "fleet": 2,
      "credits": 1
    },
    "support": {
      "credits": 3
    },
    "effectTag": "upgrade_discount",
    "abilityName": "工業家",
    "trigger": "持續效果 · 發展",
    "abilityText": "每次「升級星港」少付 1 金幣，並額外獲得 +1 影響力。",
    "flavor": "每次發展少付 1 金錢。"
  },
  {
    "id": "feimur-v5",
    "name": "費穆爾 V5",
    "en": "Feimur-V5",
    "ideology": "industry",
    "planet": "arctic",
    "promo": false,
    "accent": "#fb923c",
    "art": "img/factions/feimur-v5.webp",
    "debut": {
      "credits": 1
    },
    "support": {
      "credits": 3
    },
    "effectTag": "upgrade_discount",
    "abilityName": "回收程序",
    "trigger": "持續效果 · 損失戰艦",
    "abilityText": "每次「升級星港」少付 1 金幣，並額外獲得 +1 影響力。",
    "flavor": "同時損失 1 艘或更多戰艦時，合計獲得 2 金錢。用戰艦佔領星球不算損失。"
  },
  {
    "id": "mazarfa",
    "name": "馬扎爾法",
    "en": "Mazarfa",
    "ideology": "industry",
    "planet": "desert",
    "promo": false,
    "accent": "#fb923c",
    "art": "img/factions/mazarfa.webp",
    "debut": {
      "credits": 2
    },
    "support": {
      "credits": 3
    },
    "effectTag": "trade_prestige",
    "abilityName": "香料商人",
    "trigger": "持續效果 · 每次貿易",
    "abilityText": "每次執行「星際貿易」合約時，額外獲得 +1 聲望。",
    "flavor": "每次貿易時，你每有 1 顆沙漠星球，就額外獲得 2 金錢。"
  },
  {
    "id": "picocivis",
    "name": "皮科西維斯",
    "en": "Picocivis",
    "ideology": "industry",
    "planet": "verdant",
    "promo": false,
    "accent": "#fb923c",
    "art": "img/factions/picocivis.webp",
    "debut": {
      "credits": 1
    },
    "support": {
      "credits": 3
    },
    "effectTag": "colonize_discount",
    "abilityName": "適應力",
    "trigger": "持續效果 · 入盟後持續",
    "abilityText": "建立據點時少付 1 金幣（最低為 1 金幣）。",
    "flavor": "加入聯盟後，你可用這張牌殖民溫暖、海洋和沙漠星球。"
  },
  {
    "id": "ghusama",
    "name": "古薩瑪",
    "en": "Ghusama",
    "ideology": "industry",
    "planet": "desert",
    "promo": false,
    "accent": "#fb923c",
    "art": "img/factions/ghusama.webp",
    "debut": {
      "fleet": 1,
      "credits": 4
    },
    "support": {
      "credits": 3
    },
    "effectTag": "trade_prestige",
    "abilityName": "沙漠經濟",
    "trigger": "持續效果 · 發展",
    "abilityText": "每次執行「星際貿易」合約時，額外獲得 +1 聲望。",
    "flavor": "發展沙漠星球時少付 3 金錢。"
  },
  {
    "id": "usud",
    "name": "烏蘇德",
    "en": "Us’ud",
    "ideology": "industry",
    "planet": "oceanic",
    "promo": false,
    "accent": "#fb923c",
    "art": "img/factions/usud.webp",
    "debut": {
      "fleet": 2,
      "credits": 1
    },
    "support": {
      "credits": 3
    },
    "effectTag": "research_bonus_research",
    "abilityName": "稀有晶礦開採",
    "trigger": "持續效果 · 發展",
    "abilityText": "每次研發科技後，額外獲得 +1 發現。",
    "flavor": "發展荒蕪星球時，額外獲得 2 生產力。"
  },
  {
    "id": "kratox7",
    "name": "克拉托克斯 7",
    "en": "Kratox’7",
    "ideology": "industry",
    "planet": "volcanic",
    "promo": false,
    "accent": "#fb923c",
    "art": "img/factions/kratox7.webp",
    "debut": {
      "fleet": 1,
      "credits": 1
    },
    "support": {
      "credits": 3
    },
    "effectTag": "research_discount",
    "abilityName": "駭客",
    "trigger": "持續效果 · 研發",
    "abilityText": "每次研發科技少付 1 金幣，並額外獲得 +1 聲望。",
    "flavor": "研發任何對手已完成的同一項科技時，少付 3 金錢。"
  },
  {
    "id": "jamaireh",
    "name": "賈瑪雷赫",
    "en": "Jamaireh",
    "ideology": "industry",
    "planet": "desert",
    "promo": false,
    "accent": "#fb923c",
    "art": "img/factions/jamaireh.webp",
    "debut": {
      "fleet": 2,
      "credits": 3
    },
    "support": {
      "credits": 3
    },
    "effectTag": "research_bonus_research",
    "abilityName": "銀河協定",
    "trigger": "持續效果 · 專屬科技 · 一次性",
    "abilityText": "每次研發科技後，額外獲得 +1 發現。",
    "flavor": "研發完成當下，一次性取得 1 生產力、1 影響力與 1 文物。"
  },
  {
    "id": "guliee",
    "name": "古利伊",
    "en": "Guliee",
    "ideology": "industry",
    "planet": "arctic",
    "promo": true,
    "accent": "#fb923c",
    "art": "img/factions/guliee.webp",
    "debut": {
      "credits": 1
    },
    "support": {
      "credits": 3
    },
    "effectTag": "prod_credits",
    "abilityName": "岩質體",
    "trigger": "持續效果 · 自由行動",
    "abilityText": "每輪整備階段額外獲得 +1 金幣，並將產能上限視為 14。",
    "flavor": "在自己的行動回合中，每支付 1 發現，可取得 2 金錢。"
  },
  {
    "id": "scythe",
    "name": "鐮刀蟲",
    "en": "Scythe",
    "ideology": "military",
    "planet": "desert",
    "promo": false,
    "accent": "#fb7185",
    "art": "img/factions/scythe.webp",
    "debut": {
      "fleet": 4
    },
    "support": {
      "fleet": 1
    },
    "effectTag": "war_power",
    "abilityName": "蟲巢意志",
    "trigger": "持續效果 · 拾荒",
    "abilityText": "艦隊檢閱視為額外 +1 軍力，且戰後可多保留 1 艘艦隊。",
    "flavor": "每次拾荒多拿 1 金錢。基本 1 金錢加上此能力的 1 金錢，合計 2 金錢。"
  },
  {
    "id": "gnox",
    "name": "格諾克斯",
    "en": "Gnox",
    "ideology": "military",
    "planet": "oceanic",
    "promo": false,
    "accent": "#fb7185",
    "art": "img/factions/gnox.webp",
    "debut": {
      "fleet": 2,
      "credits": 1
    },
    "support": {
      "fleet": 1
    },
    "effectTag": "war_power",
    "abilityName": "海盜",
    "trigger": "持續效果 · 自由行動",
    "abilityText": "艦隊檢閱視為額外 +1 軍力，且戰後可多保留 1 艘艦隊。",
    "flavor": "在自己的行動回合中，每支付 1 艘戰艦，可取得 2 金錢。"
  },
  {
    "id": "bjordolf",
    "name": "比約多夫",
    "en": "Bjordolf",
    "ideology": "military",
    "planet": "verdant",
    "promo": false,
    "accent": "#fb7185",
    "art": "img/factions/bjordolf.webp",
    "debut": {
      "fleet": 1,
      "credits": 1
    },
    "support": {
      "fleet": 1
    },
    "effectTag": "prod_fleet",
    "abilityName": "耐用艦體",
    "trigger": "持續效果 · 入盟時一次",
    "abilityText": "每輪整備階段額外獲得 +1 艦隊。",
    "flavor": "加入聯盟的當下，一次性增加 1 軍力。"
  },
  {
    "id": "haiqarim",
    "name": "海卡里姆",
    "en": "Haiqarim",
    "ideology": "military",
    "planet": "volcanic",
    "promo": false,
    "accent": "#fb7185",
    "art": "img/factions/haiqarim.webp",
    "debut": {
      "credits": 3
    },
    "support": {
      "fleet": 1
    },
    "effectTag": "upgrade_prestige",
    "abilityName": "死亡射線",
    "trigger": "持續效果 · 持續",
    "abilityText": "每次「升級星港」時，額外獲得 +1 聲望。",
    "flavor": "軍力隨你當下的文物數量變動。每滿 2 件文物，提供 1 軍力，上限為 3 軍力。"
  },
  {
    "id": "slasher",
    "name": "裂刃軍",
    "en": "Slasher",
    "ideology": "military",
    "planet": "volcanic",
    "promo": false,
    "accent": "#fb7185",
    "art": "img/factions/slasher.webp",
    "debut": {
      "fleet": 2
    },
    "support": {
      "fleet": 1
    },
    "effectTag": "war_power",
    "abilityName": "軍事規程",
    "trigger": "持續效果 · 持續",
    "abilityText": "艦隊檢閱視為額外 +1 軍力，且戰後可多保留 1 艘艦隊。",
    "flavor": "軍力隨你手邊的戰艦數量變動。每滿 2 艘手邊的戰艦，提供 1 軍力。"
  },
  {
    "id": "shrynix",
    "name": "什萊尼克斯",
    "en": "Shrynix",
    "ideology": "military",
    "planet": "arctic",
    "promo": false,
    "accent": "#fb7185",
    "art": "img/factions/shrynix.webp",
    "debut": {
      "fleet": 2,
      "credits": 2
    },
    "support": {
      "fleet": 1
    },
    "effectTag": "research_bonus_research",
    "abilityName": "突襲",
    "trigger": "持續效果 · 入盟時一次",
    "abilityText": "每次研發科技後，額外獲得 +1 發現。",
    "flavor": "加入聯盟的當下，可用 1 艘戰艦佔領 1 顆未受保護的可達星球。這個機會只在入盟時出現。"
  },
  {
    "id": "mutant",
    "name": "變種群",
    "en": "Mutant",
    "ideology": "military",
    "planet": "volcanic",
    "promo": false,
    "accent": "#fb7185",
    "art": "img/factions/mutant.webp",
    "debut": {
      "fleet": 2
    },
    "support": {
      "fleet": 1
    },
    "effectTag": "prod_fleet",
    "abilityName": "基因同化",
    "trigger": "持續效果 · 持續",
    "abilityText": "每輪整備階段額外獲得 +1 艦隊。",
    "flavor": "軍力隨你當下擁有的星球種類變動。每滿 2 種星球類型，提供 1 軍力。"
  },
  {
    "id": "z-qhikeox",
    "name": "齊克伊奧克斯",
    "en": "Z-Qhik’eox",
    "ideology": "military",
    "planet": "arctic",
    "promo": false,
    "accent": "#fb7185",
    "art": "img/factions/z-qhikeox.webp",
    "debut": {
      "fleet": 1,
      "credits": 2
    },
    "support": {
      "fleet": 1
    },
    "effectTag": "research_discount",
    "abilityName": "高度侵略",
    "trigger": "持續效果 · 每輪生產",
    "abilityText": "每次研發科技少付 1 金幣，並額外獲得 +1 聲望。",
    "flavor": "每輪生產階段結束時，讓每位對手各失去 1 艘手邊的戰艦。"
  },
  {
    "id": "yojima",
    "name": "尤吉瑪",
    "en": "Yoji’ma",
    "ideology": "military",
    "planet": "verdant",
    "promo": true,
    "accent": "#fb7185",
    "art": "img/factions/yojima.webp",
    "debut": {
      "fleet": 2,
      "credits": 1
    },
    "support": {
      "fleet": 1
    },
    "effectTag": "colonize_prestige",
    "abilityName": "精銳地面部隊",
    "trigger": "持續效果 · 入盟後持續",
    "abilityText": "每次建立據點時，額外獲得 +1 聲望。",
    "flavor": "加入聯盟後，你的溫暖與沙漠星球持續受到保護。"
  },
  {
    "id": "sojourner",
    "name": "星旅者",
    "en": "Sojourner",
    "ideology": "explore",
    "planet": "verdant",
    "promo": false,
    "accent": "#34d399",
    "art": "img/factions/sojourner.webp",
    "debut": {
      "fleet": 1
    },
    "support": {
      "prestige": 1
    },
    "effectTag": "research_bonus_research",
    "abilityName": "遊牧",
    "trigger": "持續效果 · 每次殖民",
    "abilityText": "每次研發科技後，額外獲得 +1 發現。",
    "flavor": "每次殖民時，可從你一顆僅殖民的星球取下 1 方塊，立刻用它執行一次研發或考古。所選行動的資源成本照付。"
  },
  {
    "id": "dhafizah",
    "name": "達菲札",
    "en": "Dhafizah",
    "ideology": "explore",
    "planet": "desert",
    "promo": false,
    "accent": "#34d399",
    "art": "img/factions/dhafizah.webp",
    "debut": {
      "credits": 1
    },
    "support": {
      "prestige": 1
    },
    "effectTag": "trade_discount",
    "abilityName": "美德",
    "trigger": "持續效果 · 入盟時一次",
    "abilityText": "執行「古星文物考古」少付 1 金幣，並解鎖荒蕪殖民權限。",
    "flavor": "加入聯盟的當下，一次性獲得 1 影響力與 1 聲望。"
  },
  {
    "id": "morosol",
    "name": "莫羅索爾",
    "en": "Morosol",
    "ideology": "explore",
    "planet": "volcanic",
    "promo": false,
    "accent": "#34d399",
    "art": "img/factions/morosol.webp",
    "debut": {
      "credits": 2
    },
    "support": {
      "prestige": 1
    },
    "effectTag": "upgrade_prestige",
    "abilityName": "地熱動力",
    "trigger": "持續效果 · 每輪生產",
    "abilityText": "每次「升級星港」時，額外獲得 +1 聲望。",
    "flavor": "每輪生產階段結束時，你每有 1 顆火山星球，就獲得 1 生產力。"
  },
  {
    "id": "wudu",
    "name": "沃杜",
    "en": "Wudu",
    "ideology": "explore",
    "planet": "verdant",
    "promo": false,
    "accent": "#34d399",
    "art": "img/factions/wudu.webp",
    "debut": {
      "credits": 2
    },
    "support": {
      "prestige": 1
    },
    "effectTag": "colonize_discount",
    "abilityName": "生態學家",
    "trigger": "持續效果 · 每輪生產",
    "abilityText": "建立據點時少付 1 金幣（最低為 1 金幣）。",
    "flavor": "每輪生產階段結束時，你每有 1 顆溫暖星球，就取得 1 發現。"
  },
  {
    "id": "ujamba",
    "name": "烏詹巴",
    "en": "Ujamba",
    "ideology": "explore",
    "planet": "oceanic",
    "promo": false,
    "accent": "#34d399",
    "art": "img/factions/ujamba.webp",
    "debut": {
      "credits": 1
    },
    "support": {
      "prestige": 1
    },
    "effectTag": "trade_prestige",
    "abilityName": "繁榮部落",
    "trigger": "持續效果 · 入盟時一次",
    "abilityText": "每次執行「星際貿易」合約時，額外獲得 +1 聲望。",
    "flavor": "加入聯盟的當下，一次性取得 1 文物與 1 生產力。"
  },
  {
    "id": "ichorpion",
    "name": "伊柯皮恩",
    "en": "Ichorpion",
    "ideology": "explore",
    "planet": "oceanic",
    "promo": false,
    "accent": "#34d399",
    "art": "img/factions/ichorpion.webp",
    "debut": {
      "fleet": 1,
      "credits": 1
    },
    "support": {
      "prestige": 1
    },
    "effectTag": "trade_discount",
    "abilityName": "心靈控制",
    "trigger": "持續效果 · 入盟時一次",
    "abilityText": "執行「古星文物考古」少付 1 金幣，並解鎖荒蕪殖民權限。",
    "flavor": "加入聯盟的當下，你獲得 1 影響力，每位對手各失去 1 影響力。這個效果只結算一次。"
  },
  {
    "id": "rt182",
    "name": "RT-182",
    "en": "Rt182’",
    "ideology": "explore",
    "planet": "arctic",
    "promo": false,
    "accent": "#34d399",
    "art": "img/factions/rt182.webp",
    "debut": {
      "fleet": 2
    },
    "support": {
      "prestige": 1
    },
    "effectTag": "research_discount",
    "abilityName": "極度適應",
    "trigger": "持續效果 · 入盟後持續",
    "abilityText": "每次研發科技少付 1 金幣，並額外獲得 +1 聲望。",
    "flavor": "加入聯盟後，你可用這張牌殖民極地、海洋、溫暖、沙漠與火山星球。"
  },
  {
    "id": "inaam",
    "name": "伊納姆",
    "en": "Inaam",
    "ideology": "explore",
    "planet": "desert",
    "promo": false,
    "accent": "#34d399",
    "art": "img/factions/inaam.webp",
    "debut": {
      "fleet": 1,
      "credits": 2
    },
    "support": {
      "prestige": 1
    },
    "effectTag": "trade_discount",
    "abilityName": "考古學",
    "trigger": "持續效果 · 取得沙漠星球",
    "abilityText": "執行「古星文物考古」少付 1 金幣，並解鎖荒蕪殖民權限。",
    "flavor": "每取得 1 顆沙漠星球，獲得 1 文物。"
  },
  {
    "id": "pholtar",
    "name": "佛爾塔",
    "en": "Pholtar",
    "ideology": "explore",
    "planet": "oceanic",
    "promo": true,
    "accent": "#34d399",
    "art": "img/factions/pholtar.webp",
    "debut": {
      "credits": 1
    },
    "support": {
      "prestige": 1
    },
    "effectTag": "research_discount",
    "abilityName": "分析師",
    "trigger": "持續效果 · 入盟時一次",
    "abilityText": "每次研發科技少付 1 金幣，並額外獲得 +1 聲望。",
    "flavor": "加入聯盟時，按當下的僅殖民星球數量結算一次，每顆獲得 1 金錢與 1 發現。"
  }
];

// 9 Original Tech Cards (3 branches x 3 tiers)
// One authoritative description for thumbnails, full cards and the engine.
for (const f of FACTIONS) {
 const official=OFFICIAL_FACTIONS.find(o=>o.id===f.id);
 f.abilities=official.abilities.map(([name,timing,effect])=>[name,timing+(timing.startsWith('專屬科技')?'（須另花 1 AP 研發）':''),effect]); f.abilityName=f.abilities[0][0]; f.trigger=f.abilities[0][1]; f.abilityText=official.abilities[0][2]; f.flavor=official.abilities.map(a=>a.join('：')).join('；');
 if(f.id==='ophrellic')f.debut={};
 f.effectTag='official:'+f.id;
}

export const TECHS = [
  // Column 1: 殖民工程 (左排：底→中→頂)
  {
    id: 'terraforming',
    name: '行星改造',
    branch: '殖民工程',
    tier: 1,
    prereq: null,
    prereqs: [],
    costCredits: 3,
    costResearch: 0,
    altResearch: 1,
    vp: 1,
    instant: { industry: 1 },
    trigger: '基礎科技 · 開局可研發',
    effectText: '即時 +1 產能。解鎖「荒蕪」星球殖民權限。',
  },
  {
    id: 'orbital_engineering',
    name: '高階工業',
    branch: '殖民工程',
    tier: 2,
    prereq: 'terraforming',
    prereqs: ['terraforming'],
    costCredits: 3,
    costResearch: 0,
    altResearch: 1,
    vp: 2,
    instant: { industry: 1 },
    trigger: '中排科技 · 前置：行星改造',
    effectText: '即時 +1 產能。發展星球（升級星港）時少付 2 金幣。',
  },
  {
    id: 'aegis_citadel',
    name: '行星護盾',
    branch: '殖民工程',
    tier: 3,
    prereq: 'orbital_engineering',
    prereqs: ['orbital_engineering', 'deep_scanner'],
    costCredits: 3,
    costResearch: 1,
    altResearch: 2,
    vp: 3,
    instant: { prestige: 1 },
    trigger: '高階科技 · 前置：高階工業 或 深空掃描',
    effectText: '即時 +1 聲望。保護你的已發展星球（星港）不被戰爭霸主佔領！',
  },
  // Column 2: 航行探索 (中排：底→中→頂)
  {
    id: 'warp_drive',
    name: '曲速引擎',
    branch: '航行探索',
    tier: 1,
    prereq: null,
    prereqs: [],
    costCredits: 3,
    costResearch: 0,
    altResearch: 1,
    vp: 1,
    instant: { fleet: 1 },
    trigger: '基礎科技 · 開局可研發',
    effectText: '即時 +1 艦隊。可提前抵達星際艦隊前方 +1 個已揭露星系。',
  },
  {
    id: 'deep_scanner',
    name: '深空掃描',
    branch: '航行探索',
    tier: 2,
    prereq: 'warp_drive',
    prereqs: ['warp_drive'],
    costCredits: 3,
    costResearch: 0,
    altResearch: 1,
    vp: 2,
    instant: { research: 1 },
    trigger: '中排科技 · 前置：曲速引擎',
    effectText: '即時 +1 發現。往後每次執行「探索」額外獲得 +1 發現。',
  },
  {
    id: 'quantum_archive',
    name: '異星學',
    branch: '航行探索',
    tier: 3,
    prereq: 'deep_scanner',
    prereqs: ['orbital_engineering', 'deep_scanner', 'galactic_charter'],
    costCredits: 3,
    costResearch: 1,
    altResearch: 2,
    vp: 3,
    instant: { prestige: 1, influence: 2, relics: 1 },
    trigger: '高階科技 · 前置：高階工業／深空掃描／電漿武器 任一',
    effectText: '即時獲得 +1 聲望、+2 影響力、+1 文物（中排任一科技即可解鎖）。',
  },
  // Column 3: 星際軍工 (右排：底→中→頂)
  {
    id: 'ion_cannons',
    name: '雷射武器',
    branch: '星際軍工',
    tier: 1,
    prereq: null,
    prereqs: [],
    costCredits: 3,
    costResearch: 0,
    altResearch: 1,
    vp: 1,
    instant: { power: 1 },
    trigger: '基礎科技 · 開局可研發',
    effectText: '即時 +1 軍力，提高戰爭階段戰力與戰後留艦上限。',
  },
  {
    id: 'galactic_charter',
    name: '電漿武器',
    branch: '星際軍工',
    tier: 2,
    prereq: 'ion_cannons',
    prereqs: ['ion_cannons'],
    costCredits: 3,
    costResearch: 0,
    altResearch: 1,
    vp: 2,
    instant: { industry: 1, power: 1 },
    trigger: '中排科技 · 前置：雷射武器',
    effectText: '即時 +1 產能、+1 軍力。執行貿易合約時額外獲得 +1 金幣。',
  },
  {
    id: 'dyson_ring',
    name: '反物質導彈',
    branch: '星際軍工',
    tier: 3,
    prereq: 'galactic_charter',
    prereqs: ['deep_scanner', 'galactic_charter'],
    costCredits: 3,
    costResearch: 1,
    altResearch: 2,
    vp: 3,
    instant: { power: 2, prestige: 1 },
    trigger: '高階科技 · 前置：深空掃描 或 電漿武器',
    effectText: '即時獲得 +2 軍力、+1 聲望，強化戰爭霸主爭奪力！',
  },
];

// 5 Official-Style Influence Trade Cards (3 active per match; filling slots triggers Golden Age)
const commonNames = {terraforming:'行星改造',orbital_engineering:'高階工程學',aegis_citadel:'行星護盾',warp_drive:'曲速引擎',deep_scanner:'超空間掃描器',quantum_archive:'異星學',ion_cannons:'雷射武器',galactic_charter:'電漿武器',dyson_ring:'反物質導彈'};
const commonEffects = {terraforming:'立即 +1 生產力；可殖民荒蕪星球。',orbital_engineering:'立即 +1 生產力；每次發展少付 2 金錢。',aegis_citadel:'立即 +1 聲望；已發展星球受到保護。',warp_drive:'可抵達星際艦隊右方 1 張星系卡；沒有立即戰艦獎勵。',deep_scanner:'立即 +1 發現；每次探索額外 +1 發現。',quantum_archive:'立即 +1 聲望，另選 2 影響力或 1 文物。',ion_cannons:'立即 +1 軍力。',galactic_charter:'立即 +1 生產力、+1 軍力。',dyson_ring:'立即 +2 軍力。'};
const commonInstant={terraforming:{industry:1},orbital_engineering:{industry:1},aegis_citadel:{prestige:1},warp_drive:{},deep_scanner:{research:1},quantum_archive:{prestige:1},ion_cannons:{power:1},galactic_charter:{industry:1,power:1},dyson_ring:{power:2}};
for(const t of TECHS){t.name=commonNames[t.id];t.advanced=t.tier===3;t.vp=0;t.costCredits=3;t.costResearch=t.advanced?1:0;t.altResearch=t.advanced?2:1;t.instant=commonInstant[t.id];t.effectText=commonEffects[t.id];t.trigger=t.advanced?'高階科技':'基礎科技';}
TECHS.find(t=>t.id==='quantum_archive').prereqs=['orbital_engineering','deep_scanner','galactic_charter'];
TECHS.find(t=>t.id==='dyson_ring').prereqs=['deep_scanner','galactic_charter'];
TECHS.push(...UNIQUE_TECHS);
Object.assign(IDEOLOGIES.science,{scoringText:'每項已研發高階科技 +1 分'});
Object.assign(IDEOLOGIES.industry,{scoringText:'每顆已發展星球 +1 分'});
Object.assign(IDEOLOGIES.explore,{scoringText:'每 2 件文物 +1 分'});
Object.assign(IDEOLOGIES.military,{scoringText:'每顆已佔領星球 +1 分'});
Object.assign(IDEOLOGIES.diplomacy,{scoringText:'每 4 聲望 +1 分'});
RESOURCE_META.credits.desc='殖民、發展、研發等使用的金錢，上限 12。';
RESOURCE_META.fleet.desc='手邊最多 5 艘；用於探索與戰爭，已佔領星球上的戰艦不占手邊上限。';
RESOURCE_META.power.desc='戰爭平手比較與戰後留艦上限，最高 12。';
RESOURCE_META.relics.desc='每件文物終局 1 分。';

export const TRADE_CONTRACTS = [
  {
    id: 'lore_exchange',
    name: '星際知識交流',
    cost: { influence: 1 },
    gain: { research: 2 },
    trigger: '主要行動 · 填滿觸發黃金時代',
    desc: '支付 1 影響力，換取 +2 發現（可用於研發科技或考古）。',
  },
  {
    id: 'galactic_finance',
    name: '銀河商會融資',
    cost: { influence: 1 },
    gain: { credits: 3 },
    trigger: '主要行動 · 填滿觸發黃金時代',
    desc: '支付 1 影響力，獲得 +3 金幣以支援殖民或發展星港。',
  },
  {
    id: 'arms_market',
    name: '星塢軍備貿易',
    cost: { influence: 1 },
    gain: { fleet: 1, power: 1 },
    trigger: '主要行動 · 填滿觸發黃金時代',
    desc: '支付 1 影響力，獲得 +1 艦隊與 +1 軍力。',
  },
  {
    id: 'industrial_grant',
    name: '開拓局產能補助',
    cost: { influence: 1, credits: 1 },
    gain: { industry: 2 },
    trigger: '主要行動 · 填滿觸發黃金時代',
    desc: '支付 1 影響力與 1 金幣，提升 +2 產能。',
  },
  {
    id: 'relic_auction',
    name: '古星文物拍賣',
    cost: { influence: 2 },
    gain: { relics: 1, prestige: 1 },
    trigger: '主要行動 · 填滿觸發黃金時代',
    desc: '支付 2 影響力，購得 +1 文物（終局 2 分）與 +1 聲望。',
  },
];

// 8 Exact Star System Templates (1-to-1 faithful to physical S1-S8 cards in fronts.jpeg)
export const SYSTEM_TEMPLATES = [
  {
    id: 'sys_s1', code: 'S1', name: '星系 S1',
    nebula: 'radial-gradient(circle at 48% 50%, rgba(124,58,178,0.42), transparent 65%)',
    planets: [
      { type: 'barren',   x: 50, y: 12, minPlayers: 1, reward: { research: 2 }, label: '+2發現' },
      { type: 'arctic',   x: 78, y: 28, minPlayers: 1, reward: { research: 1 }, label: '+1發現' },
      { type: 'oceanic',  x: 80, y: 50, minPlayers: 1, reward: { influence: 1 }, label: '+1影響' },
      { type: 'volcanic', x: 76, y: 72, minPlayers: 1, reward: { industry: 1 }, label: '+1產能' },
      { type: 'desert',   x: 50, y: 88, minPlayers: 1, reward: { industry: 1 }, label: '+1產能' },
      { type: 'verdant',  x: 20, y: 50, minPlayers: 1, reward: { influence: 2 }, label: '+2影響' },
    ],
    anomalySpots: [],
  },
  {
    id: 'sys_s2', code: 'S2', name: '星系 S2',
    nebula: 'radial-gradient(circle at 52% 48%, rgba(126,34,206,0.42), transparent 65%)',
    planets: [
      { type: 'volcanic', x: 50, y: 12, minPlayers: 1, reward: { industry: 2 }, label: '+2產能' },
      { type: 'desert',   x: 76, y: 28, minPlayers: 1, reward: { influence: 1 }, label: '+1影響' },
      { type: 'barren',   x: 80, y: 50, minPlayers: 1, reward: { industry: 1, research: 1 }, label: '+1產能 +1發現' },
      { type: 'oceanic',  x: 24, y: 72, minPlayers: 1, reward: { relics: 1 }, label: '+1文物' },
      { type: 'random',   x: 24, y: 28, minPlayers: 4, reward: { prestige: 1 }, label: '+1聲望' },
    ],
    anomalySpots: [
      { x: 50, y: 88, minPlayers: 4 },
    ],
  },
  {
    id: 'sys_s3', code: 'S3', name: '星系 S3',
    nebula: 'radial-gradient(circle at 46% 52%, rgba(147,51,234,0.4), transparent 65%)',
    planets: [
      { type: 'verdant',  x: 50, y: 12, minPlayers: 1, reward: { research: 1 }, label: '+1發現' },
      { type: 'desert',   x: 24, y: 72, minPlayers: 1, reward: { influence: 1, industry: 1 }, label: '+1影響 +1產能' },
      { type: 'volcanic', x: 50, y: 88, minPlayers: 1, reward: { industry: 1 }, label: '+1產能' },
      { type: 'random',   x: 20, y: 50, minPlayers: 4, reward: { prestige: 1 }, label: '+1聲望' },
    ],
    anomalySpots: [
      { x: 76, y: 72, minPlayers: 3 },
    ],
  },
  {
    id: 'sys_s4', code: 'S4', name: '星系 S4',
    nebula: 'radial-gradient(circle at 50% 50%, rgba(109,40,217,0.42), transparent 65%)',
    planets: [
      { type: 'volcanic', x: 80, y: 50, minPlayers: 1, reward: { industry: 1 }, label: '+1產能' },
      { type: 'barren',   x: 50, y: 88, minPlayers: 1, reward: { industry: 1, research: 1 }, label: '+1產能 +1發現' },
      { type: 'random',   x: 20, y: 50, minPlayers: 3, reward: { prestige: 1 }, label: '+1聲望' },
    ],
    anomalySpots: [
      { x: 50, y: 12, minPlayers: 1 },
    ],
  },
  {
    id: 'sys_s5', code: 'S5', name: '星系 S5',
    nebula: 'radial-gradient(circle at 50% 50%, rgba(134,25,143,0.42), transparent 65%)',
    planets: [
      { type: 'verdant',  x: 50, y: 12, minPlayers: 1, reward: { influence: 1 }, label: '+1影響' },
      { type: 'oceanic',  x: 24, y: 28, minPlayers: 1, reward: { influence: 1, research: 1 }, label: '+1影響 +1發現' },
      { type: 'arctic',   x: 76, y: 72, minPlayers: 1, reward: { research: 1 }, label: '+1發現' },
      { type: 'random',   x: 50, y: 88, minPlayers: 3, reward: { prestige: 1 }, label: '+1聲望' },
    ],
    anomalySpots: [
      { x: 24, y: 72, minPlayers: 3 },
    ],
  },
  {
    id: 'sys_s6', code: 'S6', name: '星系 S6',
    nebula: 'radial-gradient(circle at 50% 50%, rgba(126,34,206,0.42), transparent 65%)',
    planets: [
      { type: 'barren',   x: 20, y: 50, minPlayers: 1, reward: { industry: 2 }, label: '+2產能' },
      { type: 'arctic',   x: 24, y: 72, minPlayers: 1, reward: { research: 2 }, label: '+2發現' },
      { type: 'random',   x: 50, y: 88, minPlayers: 4, reward: { prestige: 1 }, label: '+1聲望' },
    ],
    anomalySpots: [
      { x: 76, y: 28, minPlayers: 1 },
      { x: 80, y: 50, minPlayers: 1 },
    ],
  },
  {
    id: 'sys_s7', code: 'S7', name: '星系 S7',
    nebula: 'radial-gradient(circle at 50% 50%, rgba(107,33,168,0.42), transparent 65%)',
    planets: [
      { type: 'arctic',   x: 24, y: 28, minPlayers: 1, reward: { research: 1 }, label: '+1發現' },
      { type: 'desert',   x: 76, y: 72, minPlayers: 1, reward: { relics: 1 }, label: '+1文物' },
      { type: 'random',   x: 80, y: 50, minPlayers: 3, reward: { prestige: 1 }, label: '+1聲望' },
    ],
    anomalySpots: [
      { x: 50, y: 12, minPlayers: 1 },
      { x: 20, y: 50, minPlayers: 4 },
    ],
  },
  {
    id: 'sys_s8', code: 'S8', name: '星系 S8',
    nebula: 'radial-gradient(circle at 50% 50%, rgba(124,58,178,0.42), transparent 65%)',
    planets: [
      { type: 'oceanic',  x: 24, y: 28, minPlayers: 1, reward: { influence: 1 }, label: '+1影響' },
      { type: 'barren',   x: 76, y: 28, minPlayers: 1, reward: { industry: 1, research: 1 }, label: '+1產能 +1發現' },
      { type: 'verdant',  x: 20, y: 50, minPlayers: 1, reward: { relics: 1 }, label: '+1文物' },
      { type: 'random',   x: 26, y: 73, minPlayers: 4, reward: { prestige: 1 }, label: '+1聲望' },
    ],
    anomalySpots: [
      { x: 50, y: 88, minPlayers: 1 },
    ],
  },
];

// Hidden Anomaly Pool (revealed only when explored!)
export const ANOMALY_POOL = [
  { id: 'an_relic',    name: '古星方尖碑',   reward: { relics: 1, prestige: 1 }, label: '+1文物 +1聲望' },
  { id: 'an_cache',    name: '失落貨櫃船',   reward: { credits: 4 },             label: '+4金幣' },
  { id: 'an_pulsar',   name: '脈衝星數據',   reward: { research: 3 },            label: '+3發現' },
  { id: 'an_beacon',   name: '星環外交信標', reward: { influence: 2, prestige: 1 }, label: '+2影響 +1聲望' },
  { id: 'an_dock',     name: '自動修復船塢', reward: { fleet: 2, power: 1 },     label: '+2艦隊 +1軍力' },
  { id: 'an_ore',      name: '超導小行星帶', reward: { industry: 2 },            label: '+2產能' },
  { id: 'an_vault',    name: '星辰密庫',     reward: { relics: 1, credits: 2 },  label: '+1文物 +2金幣' },
  { id: 'an_archive',  name: '前紀元星圖',   reward: { research: 2, prestige: 2 }, label: '+2發現 +2聲望' },
  { id: 'an_relay',    name: '躍遷中繼站',   reward: { credits: 2, fleet: 1, research: 1 }, label: '+2金幣 +1艦隊 +1發現' },
  { id: 'an_sanctum',  name: '靜謐聖所',     reward: { prestige: 3 },            label: '+3聲望' },
];



export const COVER_HERO_PATH = 'img/cover-hero.webp';

export const PLANET_IMG_PATHS = {
  verdant:  'img/planets/verdant.png',
  oceanic:  'img/planets/oceanic.png',
  arctic:   'img/planets/arctic.png',
  desert:   'img/planets/desert.png',
  volcanic: 'img/planets/volcanic.png',
  barren:   'img/planets/barren.png',
};

export const IDEOLOGY_IMG_PATHS = {
  military:  'img/ideologies/military.png',
  explore:   'img/ideologies/explore.png',
  industry:  'img/ideologies/industry.png',
  diplomacy: 'img/ideologies/diplomacy.png',
  science:   'img/ideologies/science.png',
};

export function ideologyImgHtml(ideoId, size = 18) {
  const src = IDEOLOGY_IMG_PATHS[ideoId];
  const meta = IDEOLOGIES[ideoId];
  if (!src) return meta ? meta.icon : '✦';
  return `<img src="${src}" alt="${meta ? meta.name : ideoId}" width="${size}" height="${size}" class="inline-block align-middle rounded-full shrink-0" style="width:${size}px;height:${size}px;object-fit:contain;" />`;
}

export const ICON_PATHS = {
  credits:   'img/icons/credits.png',
  research:  'img/icons/research.png',
  influence: 'img/icons/influence.png',
  industry:  'img/icons/industry.png',
  fleet:     'img/icons/fleet.png',
  power:     'img/icons/power.png',
  prestige:  'img/icons/prestige.png',
  relics:    'img/icons/relics.png',
  tech:      'img/icons/tech.png',
  adv_tech:  'img/icons/adv_tech.png',
};

export function iconImgHtml(key, size = 16, alt = '') {
  if (key === 'ap') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 20 20" class="inline-block align-middle shrink-0" aria-hidden="true"><rect x="2" y="2" width="16" height="16" rx="3.5" fill="#cbd5e1" stroke="#334155" stroke-width="1.8"/><rect x="5" y="5" width="10" height="10" rx="1.5" fill="#f8fafc" opacity="0.65"/></svg>`;
  }
  const src = ICON_PATHS[key];
  if (!src) return '';
  return `<img src="${src}" alt="${alt || key}" width="${size}" height="${size}" class="inline-block align-middle shrink-0" style="width:${size}px;height:${size}px;object-fit:contain;" />`;
}

export function formatBundleHtml(obj) {
  if (!obj) return '無';
  const parts = [];
  for (const [k, v] of Object.entries(obj)) {
    if (!v) continue;
    const m = RESOURCE_META[k];
    if (m) {
      parts.push(`<span class="inline-flex items-center gap-0.5 whitespace-nowrap">${iconImgHtml(k, 14, m.short)}<strong>${v}</strong><span>${m.short}</span></span>`);
    }
  }
  return parts.length ? parts.join(' ') : '無';
}


export function annotateIconsHtml(text) {
  if (!text) return '';
  let html = String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const map = {
    '金幣': () => iconImgHtml('credits', 14, '金幣'),
    '產能': () => iconImgHtml('industry', 14, '產能'),
    '生產力': () => iconImgHtml('industry', 14, '生產力'),
    '發現': () => iconImgHtml('research', 14, '發現'),
    '影響力': () => iconImgHtml('influence', 14, '影響力'),
    '影響': () => iconImgHtml('influence', 14, '影響'),
    '艦隊': () => iconImgHtml('fleet', 14, '艦隊'),
    '戰艦': () => iconImgHtml('fleet', 14, '戰艦'),
    '軍力': () => iconImgHtml('power', 14, '軍力'),
    '聲望': () => iconImgHtml('prestige', 14, '聲望'),
    '文物': () => iconImgHtml('relics', 14, '文物'),
    '行動點': () => iconImgHtml('ap', 14, '行動點'),
    '科技': () => iconImgHtml('tech', 14, '科技'),
    '探索': () => `<span class="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-indigo-900 text-amber-300 text-[10px] font-black align-middle" aria-hidden="true">✦</span>`,
  };
  const pattern = /(金幣|產能|生產力|發現|影響力|影響|艦隊|戰艦|軍力|聲望|文物|行動點|科技|探索)/g;
  return html.replace(pattern, (m) => `<span class="inline-flex items-center gap-0.5 align-baseline whitespace-nowrap">${map[m]()}${m}</span>`);
}

export function formatBundle(obj) {
  if (!obj) return '無';
  const parts = [];
  for (const [k, v] of Object.entries(obj)) {
    if (!v) continue;
    const m = RESOURCE_META[k];
    if (m) parts.push(`${m.symbol}${v} ${m.short}`);
  }
  return parts.length ? parts.join('、') : '無';
}

// Original Procedural SVG Art Helpers
export function planetSvg(typeId, size = 34) {
  const p = PLANET_TYPES[typeId] || PLANET_TYPES.oceanic;
  const src = PLANET_IMG_PATHS[typeId] || PLANET_IMG_PATHS.oceanic;
  return `<img src="${src}" alt="${p.name}" width="${size}" height="${size}" class="rounded-full shrink-0 drop-shadow-[0_3px_6px_rgba(0,0,0,0.7)]" style="width:${size}px;height:${size}px;object-fit:contain;" />`;
}

export function systemBackSvg() {
  return `<svg viewBox="0 0 180 260" class="w-full h-full object-cover" aria-hidden="true">
    <defs>
      <radialGradient id="sb_neb1" cx="42%" cy="54%" r="58%">
        <stop offset="0%" stop-color="#c06c84" stop-opacity="0.45"/>
        <stop offset="48%" stop-color="#4c2a6a" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="#070a16" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="sb_neb2" cx="76%" cy="22%" r="42%">
        <stop offset="0%" stop-color="#8b5cf6" stop-opacity="0.32"/>
        <stop offset="100%" stop-color="#070a16" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="sb_chev" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#cbd5e1" stop-opacity="0.30"/>
        <stop offset="55%" stop-color="#94a3b8" stop-opacity="0.22"/>
        <stop offset="100%" stop-color="#64748b" stop-opacity="0.28"/>
      </linearGradient>
    </defs>
    <rect x="0" y="0" width="180" height="260" rx="12" fill="#090c18"/>
    <rect x="0" y="0" width="180" height="260" rx="12" fill="url(#sb_neb1)"/>
    <rect x="0" y="0" width="180" height="260" rx="12" fill="url(#sb_neb2)"/>
    <!-- Fine cosmic starfield -->
    <circle cx="24" cy="34" r="1.2" fill="#ffffff" opacity="0.8"/>
    <circle cx="148" cy="42" r="1.4" fill="#fde68a" opacity="0.75"/>
    <circle cx="54" cy="86" r="1.1" fill="#e9d5ff" opacity="0.75"/>
    <circle cx="122" cy="112" r="1.6" fill="#ffffff" opacity="0.85"/>
    <circle cx="32" cy="176" r="1.3" fill="#93c5fd" opacity="0.7"/>
    <circle cx="150" cy="198" r="1.2" fill="#f9a8d4" opacity="0.75"/>
    <circle cx="88" cy="228" r="1.4" fill="#ffffff" opacity="0.7"/>
    <circle cx="64" cy="144" r="1.8" fill="#fef08a" opacity="0.65"/>
    <!-- Official-style translucent forward frontier chevron -->
    <polygon points="40,26 78,26 146,130 78,234 40,234 108,130" fill="url(#sb_chev)" stroke="rgba(226,232,240,0.18)" stroke-width="1"/>
  </svg>`;
}

export function anomalyStarSvg(claimed = false, size = 32) {
  const fill = claimed ? '#94a3b8' : '#f8fafc';
  const stroke = claimed ? '#475569' : '#c4b5fd';
  return `<svg width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true">
    <defs>
      <filter id="an_glow" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="1.6" result="blur"/>
        <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    </defs>
    <polygon points="20,2 23.5,15.5 38,20 23.5,24.5 20,38 16.5,24.5 2,20 16.5,15.5"
      fill="${fill}" stroke="${stroke}" stroke-width="1" ${claimed ? '' : 'filter="url(#an_glow)"'}/>
    <polygon points="20,10 22,18 30,20 22,22 20,30 18,22 10,20 18,18" fill="#ffffff" opacity="0.9"/>
  </svg>`;
}

export function officialLogoSvg(compact = false) {
  if (compact) {
    return `<svg viewBox="0 0 250 42" class="h-6 sm:h-8 w-auto shrink-0" aria-label="Age of Galaxy｜銀河開拓史">
      <defs>
        <linearGradient id="og_gold_sm" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fff2d2"/>
          <stop offset="38%" stop-color="#dfa864"/>
          <stop offset="72%" stop-color="#9e642a"/>
          <stop offset="100%" stop-color="#f3cb88"/>
        </linearGradient>
      </defs>
      <rect x="4" y="3.5" width="76" height="2.4" rx="1.2" fill="url(#og_gold_sm)"/>
      <rect x="86" y="3.5" width="16" height="2.4" rx="1.2" fill="url(#og_gold_sm)"/>
      <rect x="148" y="3.5" width="96" height="2.4" rx="1.2" fill="url(#og_gold_sm)"/>
      <text x="125" y="28.5" text-anchor="middle" font-family="'Orbitron','Noto Sans TC',sans-serif" font-weight="900" font-size="21" letter-spacing="3.5" fill="url(#og_gold_sm)" stroke="#231407" stroke-width="1" paint-order="stroke">銀河開拓史</text>
      <rect x="4" y="36" width="122" height="2.2" rx="1.1" fill="url(#og_gold_sm)"/>
      <circle cx="133" cy="37.1" r="2" fill="#f5d08a"/>
      <text x="195" y="39.5" text-anchor="middle" font-family="'Orbitron',sans-serif" font-weight="800" font-size="8.2" letter-spacing="1.6" fill="#e6bc7a">AGE OF GALAXY</text>
    </svg>`;
  }
  return `<svg viewBox="0 0 600 108" class="w-full max-w-[490px] h-auto mx-auto" aria-label="Age of Galaxy｜銀河開拓史">
    <defs>
      <linearGradient id="og_gold_lg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fff4d6"/>
        <stop offset="32%" stop-color="#e3ad68"/>
        <stop offset="68%" stop-color="#9a6026"/>
        <stop offset="100%" stop-color="#f6d292"/>
      </linearGradient>
      <filter id="og_shadow" x="-10%" y="-15%" width="120%" height="140%">
        <feDropShadow dx="0" dy="3" stdDeviation="3.2" flood-color="#040712" flood-opacity="0.95"/>
      </filter>
    </defs>
    <g filter="url(#og_shadow)">
      <rect x="24" y="8" width="182" height="4" rx="2" fill="url(#og_gold_lg)"/>
      <rect x="216" y="8" width="28" height="4" rx="2" fill="url(#og_gold_lg)"/>
      <rect x="366" y="8" width="210" height="4" rx="2" fill="url(#og_gold_lg)"/>
      <text x="300" y="54" text-anchor="middle" font-family="'Orbitron',sans-serif" font-weight="900" font-size="40" letter-spacing="7" fill="url(#og_gold_lg)" stroke="#1e1105" stroke-width="2" paint-order="stroke">AGE OF GALAXY</text>
      <rect x="24" y="66" width="214" height="3.6" rx="1.8" fill="url(#og_gold_lg)"/>
      <circle cx="250" cy="67.8" r="3.4" fill="#fde6b4"/>
      <text x="415" y="94" text-anchor="middle" font-family="'Noto Sans TC',sans-serif" font-weight="900" font-size="25" letter-spacing="8" fill="url(#og_gold_lg)" stroke="#1e1105" stroke-width="1.2" paint-order="stroke">銀河開拓史</text>
    </g>
  </svg>`;
}

export function factionArtHtml(faction, sizePx = 54) {
  if (faction && faction.art) {
    const h = Math.round(sizePx * 1.25);
    return `<div class="faction-card-thumb" style="width:${sizePx}px;height:${h}px;border-color:${faction.accent || '#d49a55'}">
      <img src="${faction.art}" alt="${faction.name}" loading="eager" decoding="async" />
      ${faction.promo ? '<span class="faction-promo-pip">KS</span>' : ''}
    </div>`;
  }
  return factionEmblemSvg(faction, sizePx);
}

export function factionEmblemSvg(faction, size = 48) {
  const color = faction.accent || '#60a5fa';
  const ideo = IDEOLOGIES[faction.ideology];
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" class="shrink-0" aria-hidden="true">
    <defs>
      <linearGradient id="fe_${faction.id}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${color}" stop-opacity="0.9"/>
        <stop offset="100%" stop-color="#0f172a"/>
      </linearGradient>
    </defs>
    <polygon points="32,4 58,18 58,46 32,60 6,46 6,18" fill="url(#fe_${faction.id})" stroke="${color}" stroke-width="2"/>
    <polygon points="32,12 50,22 50,42 32,52 14,42 14,22" fill="rgba(7,11,26,0.68)" stroke="rgba(255,255,255,0.25)" stroke-width="1"/>
    <text x="32" y="39" text-anchor="middle" fill="#ffffff" font-size="22" font-weight="800">${ideo ? ideo.icon : '✦'}</text>
  </svg>`;
}

export const SYSTEM_COORDS = {"sys_orion": {"p": [[26, 23], [74, 27], [28, 76]], "a": [[74, 74]]}, "sys_cygnus": {"p": [[28, 24], [73, 30], [72, 76]], "a": [[27, 73]]}, "sys_lyra": {"p": [[26, 22], [74, 24], [27, 75]], "a": [[75, 58], [62, 82]]}, "sys_draco": {"p": [[28, 25], [73, 24], [72, 76]], "a": [[26, 74]]}, "sys_vela": {"p": [[26, 22], [74, 26], [28, 76]], "a": [[76, 62], [58, 82]]}, "sys_carina": {"p": [[27, 25], [74, 28], [28, 76]], "a": [[74, 75]]}, "sys_perseus": {"p": [[26, 22], [74, 26], [27, 76]], "a": [[75, 58], [60, 82]]}, "sys_aquila": {"p": [[28, 24], [73, 25], [72, 76]], "a": [[26, 74]]}};

export function renderOfficialFactionCardHtml(faction) {
  const ideo = IDEOLOGIES[faction.ideology] || IDEOLOGIES.science;
  const pt = PLANET_TYPES[faction.planet] || PLANET_TYPES.oceanic;
  const debutEntries = Object.entries(faction.debut || {}).filter(([, v]) => v > 0);
  const supEntries = Object.entries(faction.support || {}).filter(([, v]) => v > 0);
  const bottomBg = `radial-gradient(ellipse at 75% 20%, ${pt.color}99 0%, transparent 62%), linear-gradient(135deg, ${pt.color2} 0%, #0d162d 55%, ${pt.color}88 100%)`;

  return `
    <div class="aog-fcard" style="border-color:${faction.accent || '#d4a85c'};--rail-accent:${ideo.color}">
      <div class="aog-fcard-top">
        <div class="aog-fcard-rail">
          <div class="aog-ideo-medallion" title="${ideo.name}">
            ${ideologyImgHtml(faction.ideology, 38)}
          </div>
          ${debutEntries.map(([k, v]) => `
            <div class="aog-debut-badge" title="登場獎勵：${v} ${RESOURCE_META[k]?.short || k}">
              ${iconImgHtml(k, 32, RESOURCE_META[k]?.short || k)}
              <span class="aog-debut-num">${v}</span>
            </div>
          `).join('')}
          ${faction.promo ? '<span class="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9px] font-black mt-auto shadow">KS限定</span>' : ''}
        </div>
        <div class="aog-fcard-art">
          <img src="${faction.art}" alt="${faction.name}" />
          <div class="aog-fcard-name">
            <div class="text-lg font-black tracking-wide leading-tight">${faction.name}</div>
            <div class="flex items-center gap-1.5 mt-0.5">
              <span class="text-[11px] font-bold text-amber-200/95">${faction.en}</span>
              <span class="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-900/85 border border-white/20 text-cyan-200 font-bold">${ideo.name}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="aog-fcard-steel">
        <div class="aog-steel-row">
          <span class="aog-steel-tag">${faction.abilityName}<small class="block text-[10px] mt-1">${faction.trigger}</small></span>
          <span class="font-bold text-slate-900">${annotateIconsHtml(faction.abilityText)}</span>
        </div>
        <div class="aog-steel-divider"></div>
        <div class="aog-steel-row">
          <span class="aog-steel-tag" style="background:linear-gradient(180deg,#1d4ed8,#1e3a8a)">${faction.abilities?.[1]?.[0] || '能力'}</span>
          <span class="font-bold text-slate-800">${annotateIconsHtml((faction.abilities?.[1]?.[1] || '') + '：' + (faction.abilities?.[1]?.[2] || ''))}</span>
        </div>
      </div>

      <div class="aog-fcard-bottom" style="background:${bottomBg}">
        <svg viewBox="0 0 300 60" preserveAspectRatio="none" class="absolute inset-0 w-full h-full opacity-35 pointer-events-none" aria-hidden="true">
          <path d="M0 60 L0 38 Q48 16 96 34 T192 28 T300 22 L300 60 Z" fill="#050814"/>
        </svg>
        <div class="flex items-center gap-2.5 z-10">
          ${planetSvg(faction.planet, 46)}
          <div class="aog-support-slab">
            <span class="text-[10px] text-slate-600 font-extrabold">支援</span>
            ${supEntries.map(([k, v]) => `<span class="inline-flex items-center gap-0.5">${iconImgHtml(k, 18, k)}<strong>${v}</strong></span>`).join('')}
          </div>
        </div>
        <span class="px-2.5 py-1 rounded-full bg-slate-950/80 text-white text-[10.5px] font-extrabold z-10 border border-white/30 shadow">
          適應：${pt.name}
        </span>
      </div>
    </div>
  `;
}
