// Single Source of Truth for Citadels Duel (富饒之城：對決)
// Strictly grounded in official Z-Man Games / BGA Citadels Duel 2-player rules.

export const APP_VERSION = '1.0.1';
export const SCHEMA_VERSION = 1;
export const CLOUD_GAME_ID = 'citadels-duel';
export const MAX_SUPPLY_GOLD = 25;
export const MAX_COUNCIL_SEATS = 9;
export const GRID_LIMIT = 4; // Dynamic 4x4 city grid (16 tiles ends the game immediately)

export const DISTRICT_TYPES = {
  noble: {
    id: 'noble',
    zh: '貴族',
    en: 'Noble',
    colorHex: '#d4a338',
    bgHex: '#4f380d',
    borderHex: '#f1c763',
    icon: 'crown',
    synergyChar: 3,
    synergyText: '國王 (3)：每控 1 座貴族街區額外 +1 議會席位'
  },
  religious: {
    id: 'religious',
    zh: '宗教',
    en: 'Religious',
    colorHex: '#3b82c4',
    bgHex: '#122f52',
    borderHex: '#7cc0f7',
    icon: 'chalice',
    synergyChar: 4,
    synergyText: '住持 (4)：每控 1 座宗教街區建造費用 -1（最低 0）'
  },
  commercial: {
    id: 'commercial',
    zh: '商業',
    en: 'Commercial',
    colorHex: '#2f9e66',
    bgHex: '#103b25',
    borderHex: '#6fe0a4',
    icon: 'scales',
    synergyChar: 5,
    synergyText: '商人 (5)：可於最多 2 座己方商業街區各放置 1 枚金幣'
  },
  military: {
    id: 'military',
    zh: '軍事',
    en: 'Military',
    colorHex: '#c4453d',
    bgHex: '#4f1614',
    borderHex: '#f28b82',
    icon: 'sword',
    synergyChar: 8,
    synergyText: '軍閥 (8)：每控 1 座軍事街區奪取敵方街區費用 -1（最低 0）'
  },
  unique: {
    id: 'unique',
    zh: '特殊',
    en: 'Unique',
    colorHex: '#9452c7',
    bgHex: '#35174d',
    borderHex: '#cf9cf7',
    icon: 'star',
    synergyChar: 9,
    synergyText: '紫色獨特建築，各自擁有一次性或常駐能力，亦計入皇后 (9) 顏色種類'
  }
};

export const CHARACTERS = [
  {
    id: 1,
    key: 'assassin',
    zh: '刺客',
    en: 'Assassin',
    color: 'neutral',
    accent: '#8a3a43',
    summary: '指定 1 名角色，若對手持有則立即棄置並跳過其本回合行動。',
    ability: '點名 1 位其他角色（2～9 號）。若對手手牌中持有該角色，對手須立即將其翻開棄置，本回合該角色完全無法發動能力。',
    ruleTag: '單步干擾 · 暗殺',
    tips: '觀察你在輪抽第 1 步傳給對手的 2 張牌（對手至少保留了其中 1 張！），是精準命中的核心關鍵。'
  },
  {
    id: 2,
    key: 'thief',
    zh: '盜賊',
    en: 'Thief',
    color: 'neutral',
    accent: '#596173',
    summary: '指定 1 名角色，若對手持有則偷取最多 3 金（個人公庫／未受保護街區）。',
    ability: '點名 1 位角色（3～9 號）。若對手手牌中持有該角色，你立即從對手的個人金幣與／或場上未受保護的街區（含雙方街區上未受衛隊或象牙塔保護者）合計偷取最多 3 枚金幣至你的個人公庫。',
    ruleTag: '情報推演 · 掠奪',
    tips: '即使對手手頭金幣不多，也能從未受國王衛隊保護的高金幣街區直接偷走金幣（直接削弱對手終局分數！）。'
  },
  {
    id: 3,
    key: 'king',
    zh: '國王',
    en: 'King',
    color: 'noble',
    accent: '#d4a338',
    summary: '獲得 1 + 己方貴族街區數的議會席位；移動國王衛隊並可放 1 金於該街區。',
    ability: '可依序執行兩項能力：① 獲得 1 席議會席位，外加每控制 1 座貴族（黃）街區再 +1 席。② 將國王衛隊移至場上任一街區（保護該格與正交相鄰格）；若確實移動了衛隊，可選擇從公庫在該街區上放置 1 枚金幣。',
    ruleTag: '議會主導 · 衛隊防護',
    tips: '國王是議會與防禦的雙核心：移動衛隊保護你的高價／多金街區，同時賺取擴張階段的先手優勢。'
  },
  {
    id: 4,
    key: 'abbot',
    zh: '住持',
    en: 'Abbot',
    color: 'religious',
    accent: '#3b82c4',
    summary: '金幣少於對手時對手給 1 金；建造 1 街區且每座宗教街區減費 1 金。',
    ability: '可依序執行兩項能力：① 若你的個人金幣數嚴格少於對手，對手必須從其個人公庫給你 1 枚金幣。② 建造 1 座街區，你每控制 1 座宗教（藍）街區，建造費用 -1（最低降至 0）。',
    ruleTag: '追趕經濟 · 折扣建造',
    tips: '控制 2～3 座宗教街區後，住持能近乎免費建出 3～4 費大建築，順帶觸發同色相鄰金幣獎勵。'
  },
  {
    id: 5,
    key: 'merchant',
    zh: '商人',
    en: 'Merchant',
    color: 'commercial',
    accent: '#2f9e66',
    summary: '從公庫獲得 3 金，並在最多 2 座己方商業街區上各放 1 金。',
    ability: '可依序執行兩項能力：① 從公庫獲得 3 枚金幣至個人公庫。② 從公庫拿取金幣，在最多 2 座你控制的商業（綠）街區上各放置 1 枚金幣（街區上的金幣終局直接計分）。',
    ruleTag: '金幣爆發 · 鋪金得分',
    tips: '單靠商人就能一回合產出高達 5 枚金幣（3 現金 + 2 分數金），但請注意別讓高金幣商業街區暴露在盜賊或軍閥射程內！'
  },
  {
    id: 6,
    key: 'architect',
    zh: '建築師',
    en: 'Architect',
    color: 'neutral',
    accent: '#9c7853',
    summary: '建造最多 2 座街區，其中 1 座享有 1 金幣折扣（最低降至 0）。',
    ability: '你可從中央建築列或自己的特殊街區立架建造最多 2 座街區，其中 1 座（由你選擇第 1 或第 2 座）費用 -1（最低降至 0）。若第 1 座建造後城市已達 16 格，遊戲立即結束。',
    ruleTag: '雙重擴張 · 搶尾刀',
    tips: '在城市接近 14～15 格時，建築師能一口氣填滿 4×4 城市並直接關門計分，令對手後段角色（外交官／軍閥／皇后）來不及出手！'
  },
  {
    id: 7,
    key: 'diplomat',
    zh: '外交官',
    en: 'Diplomat',
    color: 'neutral',
    accent: '#4e8a87',
    summary: '二選一：花費等於街區價值的議會席位奪取敵方未保護街區，或獲得 2 席議會。',
    ability: '二選一：① 選擇對手 1 座未受保護（不在國王衛隊範圍且非象牙塔）的街區，翻轉等於該街區「價值（印刷費用 + 其上金幣數）」數量的己方議會席位給對手，將該街區翻面歸你控制（其上金幣保留）。② 獲得 2 席議會席位。',
    ruleTag: '席位換地 · 政治翻盤',
    tips: '奪取敵方 1 座價值 4 的街區相當於一來一往 8 分差距！即使沒合適目標，拿 2 席議會也能搶下擴張階段主導權。'
  },
  {
    id: 8,
    key: 'warlord',
    zh: '軍閥',
    en: 'Warlord',
    color: 'military',
    accent: '#c4453d',
    summary: '二選一：付費奪取敵方未保護街區（每座軍事街區 -1 金），或移動國王衛隊。',
    ability: '二選一：① 選擇對手 1 座未受保護的街區，支付等於其「價值（印刷費用 + 其上金幣數）」的金幣（你每控制 1 座軍事紅街區可減免 1 金，最低降至 0），將其翻面歸你控制（其上金幣保留）。② 將國王衛隊移至場上任一街區。',
    ruleTag: '武力奪城 · 衛隊調度',
    tips: '軍事街區疊起來後，軍閥能以極低代價搶下對手滿載金幣的高價建築；也能靠移動衛隊拆掉對手的防護網。'
  },
  {
    id: 9,
    key: 'queen',
    zh: '皇后',
    en: 'Queen',
    color: 'neutral',
    accent: '#a84e82',
    summary: '你每控制 1 種不同顏色的街區，獲得 1 席議會席位（最多 5 席）。',
    ability: '結算你目前控制的街區顏色種類（貴族、宗教、商業、軍事、特殊，共 5 種），每擁有 1 種即獲得 1 席議會席位。若控制魔法學院，可補齊你尚未擁有的任一顏色。',
    ruleTag: '議會逆轉 · 壓軸結算',
    tips: '皇后是 9 號壓軸角色，緊接在擴張階段之前發動！一舉翻轉 3～5 席議會往往能直接奪走擴張階段的「+3 金且建造」特權。'
  }
];

export const STARTING_DISTRICTS = [
  { id: 'start_noble', category: 'starting', type: 'noble', cost: 1, zh: '起始貴族宅邸', en: 'Starting Manor', desc: '起始街區（貴族）。開局自黑袋隨機抽 2 張並排於中央，雙方各控 1 座。' },
  { id: 'start_religious', category: 'starting', type: 'religious', cost: 1, zh: '起始禮拜堂', en: 'Starting Chapel', desc: '起始街區（宗教）。開局自黑袋隨機抽 2 張並排於中央，雙方各控 1 座。' },
  { id: 'start_commercial', category: 'starting', type: 'commercial', cost: 1, zh: '起始市集廣場', en: 'Starting Market Square', desc: '起始街區（商業）。開局自黑袋隨機抽 2 張並排於中央，雙方各控 1 座。' },
  { id: 'start_military', category: 'starting', type: 'military', cost: 1, zh: '起始哨塔', en: 'Starting Outpost', desc: '起始街區（軍事）。開局自黑袋隨機抽 2 張並排於中央，雙方各控 1 座。' }
];

export const BASIC_DISTRICTS = [
  // Noble (4 tiles: cost 1, 2, 3, 4)
  { id: 'noble_1', category: 'basic', type: 'noble', cost: 1, zh: '鄉紳莊園', en: 'Estate', desc: '一般貴族街區（1 金）。與其他貴族街區正交相鄰建造時獲得同色建造獎勵金。' },
  { id: 'noble_2', category: 'basic', type: 'noble', cost: 2, zh: '領主府邸', en: 'Manor', desc: '一般貴族街區（2 金）。計入國王 (3) 的議會席位加成。' },
  { id: 'noble_3', category: 'basic', type: 'noble', cost: 3, zh: '古堡要塞', en: 'Castle', desc: '一般貴族街區（3 金）。高分貴族核心建築，計入國王 (3) 加成。' },
  { id: 'noble_4', category: 'basic', type: 'noble', cost: 4, zh: '皇室宮殿', en: 'Palace', desc: '一般貴族街區（4 金）。頂級高分貴族建築，相鄰可使雕像 (Statue) 免費建造。' },
  // Religious (4 tiles: cost 1, 2, 3, 4)
  { id: 'rel_1', category: 'basic', type: 'religious', cost: 1, zh: '聖祠', en: 'Shrine', desc: '一般宗教街區（1 金）。計入住持 (4) 的建造折扣。' },
  { id: 'rel_2', category: 'basic', type: 'religious', cost: 2, zh: '教堂', en: 'Church', desc: '一般宗教街區（2 金）。計入住持 (4) 的建造折扣。' },
  { id: 'rel_3', category: 'basic', type: 'religious', cost: 3, zh: '修道院', en: 'Monastery', desc: '一般宗教街區（3 金）。高分宗教建築，大幅強化住持 (4) 折扣。' },
  { id: 'rel_4', category: 'basic', type: 'religious', cost: 4, zh: '大教堂', en: 'Cathedral', desc: '一般宗教街區（4 金）。頂級宗教地標，相鄰可使雕像 (Statue) 免費建造。' },
  // Commercial (4 tiles: cost 1, 2, 3, 4)
  { id: 'com_1', category: 'basic', type: 'commercial', cost: 1, zh: '貿易小棧', en: 'Trading Post', desc: '一般商業街區（1 金）。商人 (5) 可於其上放置分數金幣。' },
  { id: 'com_2', category: 'basic', type: 'commercial', cost: 2, zh: '繁華市場', en: 'Market', desc: '一般商業街區（2 金）。商人 (5) 可於其上放置分數金幣。' },
  { id: 'com_3', category: 'basic', type: 'commercial', cost: 3, zh: '商貿港口', en: 'Harbor', desc: '一般商業街區（3 金）。高分商業樞紐，適合搭配商人 (5) 累積金幣。' },
  { id: 'com_4', category: 'basic', type: 'commercial', cost: 4, zh: '市政廳', en: 'Town Hall', desc: '一般商業街區（4 金）。頂級商業地標，相鄰可使雕像 (Statue) 免費建造。' },
  // Military (4 tiles: cost 1, 2, 3, 4)
  { id: 'mil_1', category: 'basic', type: 'military', cost: 1, zh: '瞭望塔', en: 'Watchtower', desc: '一般軍事街區（1 金）。計入軍閥 (8) 奪取街區時的費用減免。' },
  { id: 'mil_2', category: 'basic', type: 'military', cost: 2, zh: '監獄', en: 'Prison', desc: '一般軍事街區（2 金）。計入軍閥 (8) 奪取街區時的費用減免。' },
  { id: 'mil_3', category: 'basic', type: 'military', cost: 3, zh: '軍營', en: 'Barracks', desc: '一般軍事街區（3 金）。高分軍事建築，強化軍閥 (8) 壓制力。' },
  { id: 'mil_4', category: 'basic', type: 'military', cost: 4, zh: '堅固堡壘', en: 'Fortress', desc: '一般軍事街區（4 金）。頂級軍事要塞，相鄰可使雕像 (Statue) 免費建造。' }
];

export const UNIQUE_DISTRICTS = [
  {
    id: 'armory',
    category: 'unique',
    type: 'unique',
    cost: 3,
    timing: 'onBuild',
    zh: '軍械庫',
    en: 'Armory',
    desc: '建造完成後，你可以將國王衛隊移動至此街區上。',
    shortDesc: '建造時：可移動國王衛隊至此格'
  },
  {
    id: 'capitol',
    category: 'unique',
    type: 'unique',
    cost: 4,
    timing: 'onBuild',
    zh: '國會大廈',
    en: 'Capitol',
    desc: '建造完成後，你立即獲得 2 席議會席位（翻轉 2 枚對手席位為己色）。',
    shortDesc: '建造時：立即獲得 2 席議會'
  },
  {
    id: 'imperial_treasury',
    category: 'unique',
    type: 'unique',
    cost: 4,
    timing: 'onBuild',
    zh: '帝國金庫',
    en: 'Imperial Treasury',
    desc: '建造完成後，從公庫額外放置 2 枚金幣於此街區上（直接計分且提升奪取價值）。',
    shortDesc: '建造時：此格額外放 2 金'
  },
  {
    id: 'ivory_tower',
    category: 'unique',
    type: 'unique',
    cost: 3,
    timing: 'passive',
    zh: '象牙塔',
    en: 'Ivory Tower',
    desc: '常駐：盜賊 (2)、外交官 (7) 與軍閥 (8) 永遠無法選擇此街區作為目標。',
    shortDesc: '常駐：免疫盜賊／外交官／軍閥'
  },
  {
    id: 'library',
    category: 'unique',
    type: 'unique',
    cost: 3,
    timing: 'passive',
    zh: '圖書館',
    en: 'Library',
    desc: '常駐：每當你建造街區觸發同色相鄰建造獎勵時，每個同色鄰格改為放置 2 枚金幣（而非 1 枚）。',
    shortDesc: '常駐：同色相鄰建造獎勵翻倍（每鄰 +2 金）'
  },
  {
    id: 'public_house',
    category: 'unique',
    type: 'unique',
    cost: 2,
    timing: 'onBuild',
    zh: '酒館',
    en: 'Public House',
    desc: '建造完成後，每位個人公庫少於 3 枚金幣的玩家（含自己與對手）從公庫獲得 2 枚金幣。',
    shortDesc: '建造時：金幣＜3 的玩家各 +2 金'
  },
  {
    id: 'school_of_magic',
    category: 'unique',
    type: 'unique',
    cost: 3,
    timing: 'passive',
    zh: '魔法學院',
    en: 'School of Magic',
    desc: '常駐：結算角色能力（國王、住持、商人、軍閥、皇后）時，此街區視為你選擇的任一種顏色。',
    shortDesc: '常駐：結算角色能力時視為任意顏色'
  },
  {
    id: 'statue',
    category: 'unique',
    type: 'unique',
    cost: 3,
    timing: 'buildCost',
    zh: '雕像',
    en: 'Statue',
    desc: '建造條件：若你將此街區建造在與「你控制的 4 費街區」正交相鄰的位置，建造費用變為 0 金幣！',
    shortDesc: '鄰接己方 4 費街區時免費建造（0 金）'
  },
  {
    id: 'thieves_den',
    category: 'unique',
    type: 'unique',
    cost: 3,
    timing: 'onBuild',
    zh: '盜賊巢穴',
    en: "Thieves' Den",
    desc: '建造完成後，選擇場上 1 座未受保護的街區，將其上所有金幣拿回你的個人公庫。',
    shortDesc: '建造時：拿取 1 座未保護街區上所有金幣'
  },
  {
    id: 'wishing_well',
    category: 'unique',
    type: 'unique',
    cost: 3,
    timing: 'onBuild',
    zh: '許願井',
    en: 'Wishing Well',
    desc: '建造完成後，你可從個人公庫退回 1 枚金幣至公庫，立即再建造 1 座街區（須正常支付該街區費用）。',
    shortDesc: '建造時：可付 1 金立即再建 1 座街區'
  }
];

export const GAME_COMPONENTS = [
  {
    id: 'comp_council',
    category: 'component',
    zh: '議會盤與 9 枚雙面席位',
    en: 'Council Board & 9 Double-Sided Seats',
    desc: '中央配置 9 枚黑白雙面玫瑰代幣。開局 4 黑 4 白，第 9 枚擲出決定（5 席方開局拿 2 金，4 席方拿 4 金）。每回合擴張階段，席位較多者（≥5 席）獲得 3 金並可建 1 區；終局每 2 席得 1 分。'
  },
  {
    id: 'comp_guard',
    category: 'component',
    zh: '國王衛隊棋子',
    en: "King's Guard Miniature",
    desc: '開局置於議會盤中央。國王 (3)、軍閥 (8) 或軍械庫可將其移至城市任一街區。衛隊所在格與正交相鄰（上下左右，不含斜角）的所有街區均受保護，免疫盜賊、外交官、軍閥與盜賊巢穴。'
  },
  {
    id: 'comp_gold',
    category: 'component',
    zh: '25 枚有限金幣公庫',
    en: '25 Gold Coins (Limited Supply)',
    desc: '全場僅有 25 枚金幣。所有獲得與街區鋪金皆取自公庫；若公庫耗盡則無法再領取金幣。街區上的金幣於終局每枚值 1 分，同時會提高外交官與軍閥奪取該街區的「價值（印刷費用 + 街區金幣）」。'
  },
  {
    id: 'comp_stands',
    category: 'component',
    zh: '秘密特殊街區立架',
    en: '2 Unique District Stands',
    desc: '開局雙方各從紫袋秘密抽 3 張特殊街區並選 2 張置於己方立架（對手不可見）。每次建造時可選擇從中央 4 疊一般建築頂牌，或從己方立架建造特殊街區（建完不補抽）。'
  },
  {
    id: 'comp_grid',
    category: 'component',
    zh: '4×4 動態共享城市',
    en: 'Shared 4×4 Dynamic City Grid',
    desc: '所有新街區必須正交相鄰既有街區，且整座城市外接範圍不得超過 4 欄 × 4 列。建造時若正交相鄰同色街區（不論誰控制），每個同色鄰格觸發 +1 金幣置於新街區上。第 16 塊落定即刻終局！'
  }
];

export const ALL_DISTRICTS = [...STARTING_DISTRICTS, ...BASIC_DISTRICTS, ...UNIQUE_DISTRICTS];
export const DISTRICT_BY_ID = Object.fromEntries(ALL_DISTRICTS.map(d => [d.id, d]));
export const CHAR_BY_ID = Object.fromEntries(CHARACTERS.map(c => [c.id, c]));

export const DIFFICULTIES = [
  { id: 'easy', zh: '簡單', desc: '基礎合法操作與資源管理，適合熟悉規則與輪抽節奏。' },
  { id: 'normal', zh: '一般', desc: '考量角色搭配、建造效益、同色獎勵與議會控制（預設難度）。' },
  { id: 'hard', zh: '困難', desc: '推演對手輪抽手牌、強化區域控制、衛隊佈防與精準阻斷。' },
  { id: 'master', zh: '大師', desc: '資訊集蒙地卡羅樹搜尋（ISMCTS）結合隱藏資訊貝氏推演與終局最佳化。' }
];
