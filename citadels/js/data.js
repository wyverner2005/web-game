// Citadels Classic 2000 + The Dark City (2004) — Authoritative Game Data
// Clean-room implementation strictly adhering to Classic 2000 & The Dark City rules.
// Zero 2016 New Edition characters or districts are mixed in.

export const APP_VERSION = '1.1.0';
export const SCHEMA_VERSION = 1;
export const CLOUD_GAME_ID = 'citadels-classic';

export const DISTRICT_COLORS = {
  yellow: { id: 'yellow', name: '貴族', en: 'Noble', icon: '👑', badge: '貴', hex: '#d4a644' },
  blue:   { id: 'blue',   name: '宗教', en: 'Religious', icon: '⛪', badge: '宗', hex: '#4b86c8' },
  green:  { id: 'green',  name: '商業', en: 'Commercial', icon: '⚖️', badge: '商', hex: '#3e9c6e' },
  red:    { id: 'red',    name: '軍事', en: 'Military', icon: '⚔️', badge: '軍', hex: '#c74c44' },
  purple: { id: 'purple', name: '特殊', en: 'Special', icon: '✦', badge: '特', hex: '#8f5ec7' }
};

export const COLOR_ORDER = ['yellow', 'blue', 'green', 'red', 'purple'];

// ============================================================================
// 18 Official Characters: 8 Classic (2000) + 10 The Dark City (2004)
// ============================================================================
export const CHARACTERS = [
  // Rank 1
  {
    id: 'assassin', rank: 1, edition: 'classic',
    name: '刺客', en: 'Assassin', color: null, icon: '🗡️',
    summary: '指定一名角色（2–9 號）進行暗殺，目標本輪跳過整個回合。',
    ability: '在回合中指定另一位角色（2–9 號）。若該角色被其他玩家選中，其於本輪被點名時不會現身且跳過整個回合（若目標擁有「醫院」則仍可執行一次資源行動；若國王被暗殺，輪末仍會取得皇冠）。',
    timing: 'optional',
    restrictions: '不可指定刺客自身；只能指定本局啟用池中的 2–9 號角色。',
    relatedRules: '被刺殺的角色不可成為盜賊偷竊目標。若國王或皇帝被刺殺，皇后相鄰時於輪末揭曉後仍可獲得 3 金。',
    triggers: '主動能力，回合內隨時可發動一次。'
  },
  {
    id: 'witch', rank: 1, edition: 'dark_city',
    name: '女巫', en: 'Witch', color: null, icon: '🔮',
    summary: '先執行資源行動，再對一名角色（2–9 號）施咒並暫停回合；目標現身並取資源後由女巫接管其剩餘回合。',
    ability: '女巫必須先執行資源行動（拿 2 金或抽牌），隨後選擇一名其他角色（2–9 號）施咒，女巫回合立即暫停（此時不得建造）。當受咒角色被點名時，該玩家只能執行資源行動，接著由女巫立刻接管該角色的剩餘回合：使用該角色能力（含同色稅收），並以女巫自己的金幣與手牌建造建築入女巫城市。',
    timing: 'mandatory',
    restrictions: '若受咒角色本輪未被任何玩家選中，女巫無法接管回合，本輪失去建造機會。女巫不可對自己施咒。',
    relatedRules: '接管建築師可建最多 3 座；接管國王會讓原國王玩家保有皇冠（依官方規則：皇冠歸原受咒國王，但女巫領黃色收入）；受咒角色不可被盜賊偷竊。',
    triggers: '資源行動後強制施咒並暫停，目標角色資源行動後自動接管。'
  },

  // Rank 2
  {
    id: 'thief', rank: 2, edition: 'classic',
    name: '盜賊', en: 'Thief', color: null, icon: '🗝️',
    summary: '指定一名角色（3–9 號）作為行竊目標，目標現身時偷走其全部金幣。',
    ability: '在回合中指定一名 3–9 號角色。當該角色於本輪被點名現身時，盜賊立即奪取該玩家金庫中的全部金幣（在目標執行任何行動前生效）。',
    timing: 'optional',
    restrictions: '不可指定 1 號角色（刺客／女巫）、已被刺客暗殺的角色，或已被女巫施咒的角色。',
    relatedRules: '若目標無人選取則無效；若目標金庫為 0 仍合法但無收穫。',
    triggers: '主動指定目標；目標角色揭露時自動結算偷竊。'
  },
  {
    id: 'tax_collector', rank: 2, edition: 'dark_city',
    name: '稅務官', en: 'Tax Collector', color: null, icon: '📜',
    summary: '任何其他玩家每建造一座建築後，若仍有金幣須繳納 1 金稅金給稅務官。',
    ability: '本輪中每當其他玩家建造一座建築，只要該玩家建造後手頭至少還有 1 枚金幣，就必須立刻繳納 1 枚金幣至稅務官稅金池（稅務官現身後則直接入帳）。稅務官於自己回合中收取稅金池內累積的全部金幣。',
    timing: 'passive',
    restrictions: '稅務官自身建造不需繳稅；若建造者付完建築費後金庫為 0，則免繳該次稅金。',
    relatedRules: '建築師同回合建 3 座最多繳 3 金；煉金術士先繳稅再於回合結束退還建築費；救濟院於稅務官收稅後才判定是否為 0 金。',
    triggers: '被動持續生效，輪到稅務官時自動領取累積稅金。'
  },

  // Rank 3
  {
    id: 'magician', rank: 3, edition: 'classic',
    name: '魔術師', en: 'Magician', color: null, icon: '✨',
    summary: '可選擇與另一名玩家交換全部手牌，或棄掉任意張手牌並從牌庫重抽等量卡片。',
    ability: '每回合一次（回合內隨時可用），二選一：(1) 指定另一名玩家，將你的全部手牌與對方的全部手牌互換（即使你手牌為 0 亦可）；(2) 將手牌中任意數量的建築卡放回牌庫底，並從牌庫頂抽取相同張數的新卡。',
    timing: 'optional',
    restrictions: '每回合僅能發動上述兩項效果之一，且只能使用一次。',
    relatedRules: '交換手牌不會影響已建造的城市；棄牌重抽不受天文台或圖書館影響。',
    triggers: '主動能力，建造前或建造後皆可發動。'
  },
  {
    id: 'wizard', rank: 3, edition: 'dark_city',
    name: '巫師', en: 'Wizard', color: null, icon: '🧙',
    summary: '檢視一名對手全部手牌並拿走 1 張，可收入手牌或立即支付費用直接建造（不計建造上限且允許同名）。',
    ability: '每回合一次，選擇一名持有手牌的對手，檢視其全部手牌並挑選 1 張拿走。你可以將該卡直接加入手牌，或立刻支付其費用建造於自己城市中——此建造不計入本回合 1 座建築上限，且允許建造與自己城市同名的建築。',
    timing: 'optional',
    restrictions: '僅能選擇手牌數 ≥ 1 的對手。若選擇立即建造，仍須負擔該建築費用（工廠可減免紫色費用）。',
    relatedRules: '與採石場不同，巫師能力直接建造時不受同名建築限制；若本局啟用稅務官，此建造亦會觸發繳稅。',
    triggers: '主動能力，回合內隨時可發動一次。'
  },

  // Rank 4
  {
    id: 'king', rank: 4, edition: 'classic',
    name: '國王', en: 'King', color: 'yellow', icon: '👑',
    summary: '立刻取得皇冠成為下一輪首位選角者，並依城市中每座貴族（黃）建築獲得 1 金。',
    ability: '輪到你時立刻獲得皇冠標記（下輪優先選角）。回合內可依城市中每座貴族（黃色）建築（含魔法學校）從銀行獲得 1 枚金幣。',
    timing: 'flexible',
    restrictions: '選角階段公開移除角色時不可移除 4 號角色（若抽到須放回重抽）。',
    relatedRules: '即使國王被刺殺，輪末仍會接過皇冠；皇冠轉移給不同玩家時會觸發王座廳 +1 金。',
    triggers: '現身即拿皇冠；黃色稅收可於建造前或建造後領取。'
  },
  {
    id: 'emperor', rank: 4, edition: 'dark_city',
    name: '皇帝', en: 'Emperor', color: 'yellow', icon: '🦅',
    summary: '必須將皇冠賜予另一名玩家並向其索取 1 金或 1 張手牌，並依貴族（黃）建築領稅。',
    ability: '輪到你時必須將皇冠交給「另一名」玩家（不可留給自己），受贈者須立刻支付 1 枚金幣或 1 張手牌給皇帝（若兩者皆無則免付）。此外，城市中每座貴族（黃色）建築可領取 1 枚金幣。',
    timing: 'mandatory',
    restrictions: '官方規則禁止在 2 人局使用皇帝。不可將皇冠交給自己。',
    relatedRules: '若皇帝原本就持有皇冠，仍須轉交給其他人；皇冠易主會觸發王座廳 +1 金。',
    triggers: '賜冠為必要行動；黃色稅收可於建造前後領取。'
  },

  // Rank 5
  {
    id: 'bishop', rank: 5, edition: 'classic',
    name: '主教', en: 'Bishop', color: 'blue', icon: '⛪',
    summary: '依城市中每座宗教（藍）建築獲得 1 金，且城市本輪免疫軍閥摧毀與外交官交換。',
    ability: '回合內可依城市中每座宗教（藍色）建築（含魔法學校）獲得 1 枚金幣。只要主教本輪未被刺殺，軍閥不可摧毀你的任何建築，外交官亦不可交換你的任何建築。',
    timing: 'flexible',
    restrictions: '若主教被刺客暗殺，本輪失去城市保護效果。軍械庫自毀能力仍可針對主教城市。',
    relatedRules: '保護效果持續至本輪結束，涵蓋軍閥與外交官。',
    triggers: '保護為被動常駐；藍色稅收可於建造前後領取。'
  },
  {
    id: 'abbot', rank: 5, edition: 'dark_city',
    name: '修道院長', en: 'Abbot', color: 'blue', icon: '🕊️',
    summary: '全場唯一最富有的玩家須贈予你 1 金，並依城市中每座宗教（藍）建築獲得 1 金。',
    ability: '若場上存在唯一一位金幣數嚴格高於其他所有玩家（含你）的「最富有玩家」，該玩家必須交出 1 枚金幣給你。此外，城市中每座宗教（藍色）建築可領取 1 枚金幣。',
    timing: 'flexible',
    restrictions: '若你本人是（或並列）最富有玩家，或有多名對手並列最多金幣，則沒有人需要繳納 1 金。',
    relatedRules: '可在執行資源行動前先判斷或依時機領取（數位版於回合內提供主動按鈕，確保玩家可自行掌握領金與建造順序）。',
    triggers: '主動發動索取最富者 1 金，藍色稅收可於建造前後領取。'
  },

  // Rank 6
  {
    id: 'merchant', rank: 6, edition: 'classic',
    name: '商人', en: 'Merchant', color: 'green', icon: '💰',
    summary: '自動額外獲得 1 枚金幣，並依城市中每座商業（綠）建築獲得 1 金。',
    ability: '執行完資源行動後，自動額外獲得 1 枚金幣。此外，城市中每座商業（綠色）建築（含魔法學校）可領取 1 枚金幣。',
    timing: 'flexible',
    restrictions: '無特殊限制。',
    relatedRules: '即使選擇抽牌作為資源行動，仍可獲得商人的額外 +1 金幣。',
    triggers: '額外 +1 金於資源行動後自動發放；綠色稅收可於建造前後領取。'
  },
  {
    id: 'alchemist', rank: 6, edition: 'dark_city',
    name: '煉金術士', en: 'Alchemist', color: null, icon: '⚗️',
    summary: '回合結束時，從銀行全額退還本回合花費在建造建築上的所有金幣。',
    ability: '本回合建造建築時仍須先擁有足夠金幣支付，但於回合結束時，銀行會全額退還你本回合花費於「建造建築」的所有金幣。',
    timing: 'passive',
    restrictions: '僅退還建築費用；繳給稅務官的稅金或使用鐵匠鋪等其他花費不會退還。',
    relatedRules: '與稅務官互動：建造後先判定是否繳稅，再於回合結束領回建築費。',
    triggers: '回合結束時自動結算退款。'
  },

  // Rank 7
  {
    id: 'architect', rank: 7, edition: 'classic',
    name: '建築師', en: 'Architect', color: null, icon: '📐',
    summary: '自動額外抽 2 張建築卡，且本回合最多可建造 3 座建築。',
    ability: '執行資源行動後，立即額外從建築牌庫抽取 2 張建築卡。本回合建造上限由 1 座提升至 3 座。',
    timing: 'passive',
    restrictions: '除非擁有採石場，否則仍不可建造城市中已有的同名建築。',
    relatedRules: '額外抽 2 張卡不受天文台或圖書館影響；每建 1 座皆須依序判定稅務官收稅。',
    triggers: '資源行動後自動補 2 張牌，建造上限提升至 3。'
  },
  {
    id: 'navigator', rank: 7, edition: 'dark_city',
    name: '航海家', en: 'Navigator', color: null, icon: '🧭',
    summary: '額外獲得 4 枚金幣或抽 4 張建築卡，但本回合不能建造任何建築。',
    ability: '回合中可額外選擇獲得 4 枚金幣，或從建築牌庫額外抽取 4 張建築卡。代價是本回合完全不能建造任何建築。',
    timing: 'optional',
    restrictions: '本回合禁止建造任何建築（包含不能透過其他手段建造）。',
    relatedRules: '適合在資源匱乏或準備下一輪爆發時選用；額外抽 4 張不受天文台／圖書館影響。',
    triggers: '主動二選一能力，回合內發動一次。'
  },

  // Rank 8
  {
    id: 'warlord', rank: 8, edition: 'classic',
    name: '軍閥', en: 'Warlord', color: 'red', icon: '⚔️',
    summary: '依軍事（紅）建築獲得金幣，並可支付（建築費用 − 1）金幣摧毀任一玩家城市中的 1 座建築。',
    ability: '城市中每座軍事（紅色）建築（含魔法學校）可領取 1 枚金幣。回合中可選擇摧毀任一玩家（含自己）城市中的 1 座建築，費用為「目標建築費用 − 1」（1 費建築免費摧毀；目標擁有長城時其他建築 +1 金；經藝術家美化建築 +1 金）。',
    timing: 'flexible',
    restrictions: '不可摧毀：已完城玩家的城市、主教（未被刺殺）的城市、要塞塔（Keep）。',
    relatedRules: '建築被毀時，若其他非軍閥玩家擁有「墓園」，可付 1 金將被毀建築收入手牌。若摧毀鐘樓，完城條件會恢復原狀。',
    triggers: '軍事稅收可於建造前後領取；摧毀建築每回合最多一次。'
  },
  {
    id: 'diplomat', rank: 8, edition: 'dark_city',
    name: '外交官', en: 'Diplomat', color: 'red', icon: '🤝',
    summary: '依軍事（紅）建築獲得金幣，並可將自己 1 座建築與對手 1 座建築交換（若對方較貴須補差價）。',
    ability: '城市中每座軍事（紅色）建築（含魔法學校）可領取 1 枚金幣。每回合一次，可選擇自己城市 1 座建築與另一名玩家城市 1 座建築互換；若對方建築費用較高，須將差額支付給該對手（對方有長城則額外 +1 金；若對方建築較便宜則不找零）。',
    timing: 'flexible',
    restrictions: '不可針對已完城玩家、主教（未被刺殺）的城市或要塞塔；交換後雙方城市皆不可出現非法同名建築（除非該玩家擁有採石場且尚無重複）。',
    relatedRules: '交換進來的建築不會觸發「建造時」效果（如燈塔、鐘樓）；若換走博物館，博物館下方暗牌隨建築一併移轉。',
    triggers: '軍事稅收可於建造前後領取；建築交換每回合最多一次。'
  },

  // Rank 9 (Dark City Expansion)
  {
    id: 'artist', rank: 9, edition: 'dark_city',
    name: '藝術家', en: 'Artist', color: null, icon: '🎨',
    summary: '可為自己城市中最多 2 座建築各支付 1 金進行「美化」，使該建築價值與計分永久 +1。',
    ability: '回合中可挑選自己城市中最多 2 座尚未美化的建築，各從金庫放置 1 枚金幣於其上進行「美化」。每座被美化的建築費用與終局計分皆永久 +1（軍閥摧毀／外交官交換費用亦同步 +1）。',
    timing: 'optional',
    restrictions: '每座建築最多只能美化一次（上限 1 枚美化金幣）；每回合最多美化 2 座。',
    relatedRules: '放置於建築上的美化金幣不計入個人金庫（因此不計入帝國寶庫加分，亦不妨礙救濟院 0 金判定）。',
    triggers: '主動能力，建造前後皆可對已建成建築發動（最多 2 座）。'
  },
  {
    id: 'queen', rank: 9, edition: 'dark_city',
    name: '皇后', en: 'Queen', color: null, icon: '👸',
    summary: '若座位緊鄰 4 號角色（國王／皇帝），立即獲得 3 枚金幣（僅限 5–8 人局）。',
    ability: '若你在座位順序上緊鄰（左手邊或右手邊）本輪持有 4 號角色（國王或皇帝）的玩家，可獲得 3 枚金幣。即使 4 號角色被刺殺，在其身份揭曉後皇后依然獲得 3 金。',
    timing: 'passive',
    restrictions: '官方規定僅能於 5–8 人局使用，4 人以下不可啟用皇后。',
    relatedRules: '環形座位中首位與末位玩家相鄰。若皇后本人被刺殺則無法發動。',
    triggers: '輪到皇后時若條件成立立即發放 3 金（若 4 號被刺殺則於輪末揭曉補發）。'
  }
];

export const CHAR_BY_ID = Object.fromEntries(CHARACTERS.map(c => [c.id, c]));

// ============================================================================
// 80 Official District Cards: 66 Classic (2000) + 14 The Dark City (2004)
// ============================================================================
export const DISTRICTS = [
  // ---- Noble (Yellow) — 12 cards ----
  {
    id: 'manor', name: '莊園', en: 'Manor', color: 'yellow', cost: 3, vp: 3, copies: 5, edition: 'classic',
    ability: '貴族建築。國王或皇帝計稅時提供 +1 金幣。', restrictions: '無特殊限制。', relatedRules: '計入五色建築加分（黃色）。', triggers: '貴族稅收時觸發。'
  },
  {
    id: 'castle', name: '城堡', en: 'Castle', color: 'yellow', cost: 4, vp: 4, copies: 4, edition: 'classic',
    ability: '貴族建築。國王或皇帝計稅時提供 +1 金幣。', restrictions: '無特殊限制。', relatedRules: '計入五色建築加分（黃色）。', triggers: '貴族稅收時觸發。'
  },
  {
    id: 'palace', name: '宮殿', en: 'Palace', color: 'yellow', cost: 5, vp: 5, copies: 3, edition: 'classic',
    ability: '貴族建築。國王或皇帝計稅時提供 +1 金幣。', restrictions: '無特殊限制。', relatedRules: '高分貴族建築，計入五色加分。', triggers: '貴族稅收時觸發。'
  },

  // ---- Religious (Blue) — 11 cards ----
  {
    id: 'temple', name: '神殿', en: 'Temple', color: 'blue', cost: 1, vp: 1, copies: 3, edition: 'classic',
    ability: '宗教建築。主教或修道院長計稅時提供 +1 金幣。', restrictions: '無特殊限制。', relatedRules: '低費鋪城與五色拼圖良選。', triggers: '宗教稅收時觸發。'
  },
  {
    id: 'church', name: '教堂', en: 'Church', color: 'blue', cost: 2, vp: 2, copies: 3, edition: 'classic',
    ability: '宗教建築。主教或修道院長計稅時提供 +1 金幣。', restrictions: '無特殊限制。', relatedRules: '計入五色建築加分（藍色）。', triggers: '宗教稅收時觸發。'
  },
  {
    id: 'monastery', name: '修道院', en: 'Monastery', color: 'blue', cost: 3, vp: 3, copies: 3, edition: 'classic',
    ability: '宗教建築。主教或修道院長計稅時提供 +1 金幣。', restrictions: '無特殊限制。', relatedRules: '計入五色建築加分（藍色）。', triggers: '宗教稅收時觸發。'
  },
  {
    id: 'cathedral', name: '大教堂', en: 'Cathedral', color: 'blue', cost: 5, vp: 5, copies: 2, edition: 'classic',
    ability: '宗教建築。主教或修道院長計稅時提供 +1 金幣。', restrictions: '無特殊限制。', relatedRules: '高分宗教建築，計入五色加分。', triggers: '宗教稅收時觸發。'
  },

  // ---- Commercial (Green) — 20 cards ----
  {
    id: 'tavern', name: '酒館', en: 'Tavern', color: 'green', cost: 1, vp: 1, copies: 5, edition: 'classic',
    ability: '商業建築。商人計稅時提供 +1 金幣。', restrictions: '無特殊限制。', relatedRules: '1 費建築，軍閥可免費（0 金）摧毀。', triggers: '商業稅收時觸發。'
  },
  {
    id: 'market', name: '市集', en: 'Market', color: 'green', cost: 2, vp: 2, copies: 4, edition: 'classic',
    ability: '商業建築。商人計稅時提供 +1 金幣。', restrictions: '無特殊限制。', relatedRules: '計入五色建築加分（綠色）。', triggers: '商業稅收時觸發。'
  },
  {
    id: 'trading_post', name: '貿易站', en: 'Trading Post', color: 'green', cost: 2, vp: 2, copies: 3, edition: 'classic',
    ability: '商業建築。商人計稅時提供 +1 金幣。', restrictions: '無特殊限制。', relatedRules: '計入五色建築加分（綠色）。', triggers: '商業稅收時觸發。'
  },
  {
    id: 'docks', name: '碼頭', en: 'Docks', color: 'green', cost: 3, vp: 3, copies: 3, edition: 'classic',
    ability: '商業建築。商人計稅時提供 +1 金幣。', restrictions: '無特殊限制。', relatedRules: '計入五色建築加分（綠色）。', triggers: '商業稅收時觸發。'
  },
  {
    id: 'harbor', name: '海港', en: 'Harbor', color: 'green', cost: 4, vp: 4, copies: 3, edition: 'classic',
    ability: '商業建築。商人計稅時提供 +1 金幣。', restrictions: '無特殊限制。', relatedRules: '計入五色建築加分（綠色）。', triggers: '商業稅收時觸發。'
  },
  {
    id: 'town_hall', name: '市政廳', en: 'Town Hall', color: 'green', cost: 5, vp: 5, copies: 2, edition: 'classic',
    ability: '商業建築。商人計稅時提供 +1 金幣。', restrictions: '無特殊限制。', relatedRules: '高分商業建築，計入五色加分。', triggers: '商業稅收時觸發。'
  },

  // ---- Military (Red) — 11 cards ----
  {
    id: 'watchtower', name: '瞭望塔', en: 'Watchtower', color: 'red', cost: 1, vp: 1, copies: 3, edition: 'classic',
    ability: '軍事建築。軍閥或外交官計稅時提供 +1 金幣。', restrictions: '無特殊限制。', relatedRules: '1 費軍事建築，易於早期衝城。', triggers: '軍事稅收時觸發。'
  },
  {
    id: 'prison', name: '監獄', en: 'Prison', color: 'red', cost: 2, vp: 2, copies: 3, edition: 'classic',
    ability: '軍事建築。軍閥或外交官計稅時提供 +1 金幣。', restrictions: '無特殊限制。', relatedRules: '計入五色建築加分（紅色）。', triggers: '軍事稅收時觸發。'
  },
  {
    id: 'battlefield', name: '戰場', en: 'Battlefield', color: 'red', cost: 3, vp: 3, copies: 3, edition: 'classic',
    ability: '軍事建築。軍閥或外交官計稅時提供 +1 金幣。', restrictions: '無特殊限制。', relatedRules: '計入五色建築加分（紅色）。', triggers: '軍事稅收時觸發。'
  },
  {
    id: 'fortress', name: '堡壘', en: 'Fortress', color: 'red', cost: 5, vp: 5, copies: 2, edition: 'classic',
    ability: '軍事建築。軍閥或外交官計稅時提供 +1 金幣。', restrictions: '無特殊限制。', relatedRules: '高分軍事建築，計入五色加分。', triggers: '軍事稅收時觸發。'
  },

  // ---- Classic Special Districts (Purple) — 12 cards (11 types, Keep x2) ----
  {
    id: 'haunted_city', name: '鬼城', en: 'Haunted City', color: 'purple', cost: 2, vp: 2, copies: 1, edition: 'classic',
    ability: '終局計分時，鬼城可視為你選擇的任意 1 種顏色（協助達成五色加分 +3）。但若鬼城是在遊戲最後一輪才建造，此能力無效。',
    restrictions: '僅於終局計分有效，不提供角色同色稅收；最後一輪建造無效。',
    relatedRules: '系統會在終局計分時自動計算最佳補色以最大化分數。',
    triggers: '終局五色加分判定時自動觸發。'
  },
  {
    id: 'keep', name: '要塞塔', en: 'Keep', color: 'purple', cost: 3, vp: 3, copies: 2, edition: 'classic',
    ability: '要塞塔不能被軍閥摧毀，也不能被外交官交換。',
    restrictions: '無法免疫軍械庫的自毀摧毀效果。',
    relatedRules: '原版牌庫共含 2 張要塞塔。',
    triggers: '被動防禦常駐。'
  },
  {
    id: 'laboratory', name: '實驗室', en: 'Laboratory', color: 'purple', cost: 5, vp: 5, copies: 1, edition: 'classic',
    ability: '每回合一次，可從手牌棄置 1 張建築卡（放回牌庫底）並從銀行獲得 1 枚金幣。',
    restrictions: '每回合限用一次；需至少持有 1 張手牌。',
    relatedRules: '可協助消化無用重複牌並加速經濟或清空手牌配合公園。',
    triggers: '回合內主動發動。'
  },
  {
    id: 'smithy', name: '鐵匠鋪', en: 'Smithy', color: 'purple', cost: 5, vp: 5, copies: 1, edition: 'classic',
    ability: '每回合一次，可支付 2 枚金幣從建築牌庫抽取 3 張建築卡。',
    restrictions: '每回合限用一次；需至少持有 2 枚金幣。',
    relatedRules: '此抽牌不受天文台或圖書館影響；費用不會由煉金術士退還。',
    triggers: '回合內主動發動。'
  },
  {
    id: 'observatory', name: '天文台', en: 'Observatory', color: 'purple', cost: 5, vp: 5, copies: 1, edition: 'classic',
    ability: '當你選擇「抽牌」作為資源行動時，改為抽取 3 張牌（保留 1 張，其餘 2 張放回牌庫底）。',
    restrictions: '僅適用於回合的資源抽牌行動，不影響建築師、鐵匠鋪或航海家抽牌。',
    relatedRules: '若同時擁有「圖書館」，抽 3 張牌後可全部保留！',
    triggers: '執行資源抽牌行動時自動觸發。'
  },
  {
    id: 'graveyard', name: '墓園', en: 'Graveyard', color: 'purple', cost: 5, vp: 5, copies: 1, edition: 'classic',
    ability: '當軍閥摧毀場上任一座建築（非墓園自身）時，若你不是軍閥，可支付 1 枚金幣將被摧毀的建築收入手牌。',
    restrictions: '如果你本人就是軍閥，或被摧毀的是墓園自身，則不可發動；需有至少 1 枚金幣。',
    relatedRules: '對軍械庫造成的摧毀不觸發，僅限軍閥能力。',
    triggers: '軍閥摧毀建築瞬間彈出確認／AI 自動評估觸發。'
  },
  {
    id: 'dragon_gate', name: '龍門', en: 'Dragon Gate', color: 'purple', cost: 6, vp: 8, copies: 1, edition: 'classic',
    ability: '建造費用為 6 枚金幣，但在遊戲結束時價值 8 分（額外 +2 分）。',
    restrictions: '軍閥摧毀與外交官交換仍以原費用 6（＋美化）計算。',
    relatedRules: '工廠可使其建造費用降至 5 金，性價比極高。',
    triggers: '終局計分自動以 8 分計算。'
  },
  {
    id: 'university', name: '大學', en: 'University', color: 'purple', cost: 6, vp: 8, copies: 1, edition: 'classic',
    ability: '建造費用為 6 枚金幣，但在遊戲結束時價值 8 分（額外 +2 分）。',
    restrictions: '軍閥摧毀與外交官交換仍以原費用 6（＋美化）計算。',
    relatedRules: '與龍門並列最高基礎分特殊建築。',
    triggers: '終局計分自動以 8 分計算。'
  },
  {
    id: 'library', name: '圖書館', en: 'Library', color: 'purple', cost: 6, vp: 6, copies: 1, edition: 'classic',
    ability: '當你選擇「抽牌」作為資源行動時，保留抽到的全部建築卡（一般為 2 張；搭配天文台則保留全部 3 張）。',
    restrictions: '僅適用於回合資源抽牌行動。',
    relatedRules: '與地圖室或魔術師搭配極具爆發力。',
    triggers: '執行資源抽牌行動時自動觸發。'
  },
  {
    id: 'great_wall', name: '長城', en: 'Great Wall', color: 'purple', cost: 6, vp: 6, copies: 1, edition: 'classic',
    ability: '軍閥摧毀或外交官交換你城市中任何「其他」建築的費用額外 +1 枚金幣。',
    restrictions: '長城本身不受此 +1 金保護。',
    relatedRules: '與藝術家美化效果可疊加。',
    triggers: '軍閥或外交官計算費用時自動套用。'
  },
  {
    id: 'school_of_magic', name: '魔法學校', en: 'School of Magic', color: 'purple', cost: 6, vp: 6, copies: 1, edition: 'classic',
    ability: '計算角色同色建築收益（國王、皇帝、主教、修道院長、商人、軍閥、外交官）時，魔法學校可視為你選擇的任意顏色。',
    restrictions: '僅於計算角色稅收時變色；終局計分時仍為紫色特殊建築。',
    relatedRules: '系統於領取顏色稅收時自動將魔法學校計入 +1 金。',
    triggers: '發動角色同色稅收時自動生效。'
  },

  // ---- The Dark City Expansion Special Districts (Purple) — 14 cards (x1 each) ----
  {
    id: 'lighthouse', name: '燈塔', en: 'Lighthouse', color: 'purple', cost: 3, vp: 3, copies: 1, edition: 'dark_city',
    ability: '當你建造燈塔時，可檢視整個建築牌庫，挑選 1 張建築卡加入手牌，然後重洗建築牌庫。',
    restrictions: '僅在「建造」燈塔當下觸發一次；透過外交官交換取得不觸發。',
    relatedRules: '檢視牌庫時僅展示剩餘牌庫卡片，不會洩漏對手手牌。',
    triggers: '建造完成瞬間觸發選牌。'
  },
  {
    id: 'armory', name: '軍械庫', en: 'Armory', color: 'purple', cost: 3, vp: 3, copies: 1, edition: 'dark_city',
    ability: '在你的回合中，你可以主動摧毀自己城市中的軍械庫，以摧毀另一名玩家城市中的任意 1 座建築。',
    restrictions: '不可針對已完城玩家的城市；可以摧毀主教的城市或要塞塔。',
    relatedRules: '不觸發墓園（墓園僅針對軍閥摧毀）。',
    triggers: '回合內主動發動。'
  },
  {
    id: 'museum', name: '博物館', en: 'Museum', color: 'purple', cost: 4, vp: 4, copies: 1, edition: 'dark_city',
    ability: '每回合一次，可將手牌中 1 張建築卡面朝下藏於博物館下方。遊戲結束時，每張藏牌額外 +1 分。',
    restrictions: '每回合限藏 1 張；若博物館被摧毀，下方藏牌一併棄置。',
    relatedRules: '若外交官將博物館交換至對手城市，下方藏牌會隨博物館一起歸新主人所有。',
    triggers: '回合內主動發動；終局計分自動加總。'
  },
  {
    id: 'imperial_treasury', name: '帝國寶庫', en: 'Imperial Treasury', color: 'purple', cost: 4, vp: 4, copies: 1, edition: 'dark_city',
    ability: '遊戲結束時，你金庫中每擁有 1 枚金幣額外獲得 +1 分。',
    restrictions: '放置於建築上的藝術家美化金幣不計入個人金庫。',
    relatedRules: '搭配航海家或商人可累積高額終局加分。',
    triggers: '終局計分自動結算。'
  },
  {
    id: 'map_room', name: '地圖室', en: 'Map Room', color: 'purple', cost: 5, vp: 5, copies: 1, edition: 'dark_city',
    ability: '遊戲結束時，你手中每持有 1 張建築卡額外獲得 +1 分。',
    restrictions: '僅計算遊戲結束當下的剩餘手牌數。',
    relatedRules: '搭配圖書館、鐵匠鋪或航海家效果極佳。',
    triggers: '終局計分自動結算。'
  },
  {
    id: 'wishing_well', name: '許願井', en: 'Wishing Well', color: 'purple', cost: 5, vp: 5, copies: 1, edition: 'dark_city',
    ability: '遊戲結束時，你城市中每擁有 1 座「其他」紫色特殊建築額外獲得 +1 分。',
    restrictions: '不包含許願井本身。',
    relatedRules: '紫色流派核心計分建築，與工廠絕配。',
    triggers: '終局計分自動結算。'
  },
  {
    id: 'quarry', name: '採石場', en: 'Quarry', color: 'purple', cost: 5, vp: 5, copies: 1, edition: 'dark_city',
    ability: '建造建築時，允許建造與你城市中已存在的同名建築（城市中最多只能擁有一組重複同名建築）。',
    restrictions: '依據黑暗城市官方規則，城市中同一時間最多僅允許存在一對同名建築。',
    relatedRules: '亦影響外交官交換時的同名建築合法性判定。',
    triggers: '建造合法性檢查時自動套用。'
  },
  {
    id: 'poor_house', name: '救濟院', en: 'Poor House', color: 'purple', cost: 5, vp: 5, copies: 1, edition: 'dark_city',
    ability: '若在你的回合結束時金庫為 0 枚金幣，從銀行獲得 1 枚金幣。',
    restrictions: '在稅務官收稅後才結算；建築上的美化金幣不計入個人金庫。',
    relatedRules: '若煉金術士先退還金幣導致金庫 > 0，則救濟院不觸發。',
    triggers: '回合結束時自動判定發放。'
  },
  {
    id: 'bell_tower', name: '鐘樓', en: 'Bell Tower', color: 'purple', cost: 5, vp: 5, copies: 1, edition: 'dark_city',
    ability: '建造鐘樓時，你可以宣告本局改為由第一位建成（原定完城數 − 1，如 7 座）建築的玩家於該輪結束遊戲。若鐘樓之後被摧毀，完城條件恢復原狀。',
    restrictions: '僅於「建造」鐘樓當下決定是否啟動宣告；即使鐘樓正好是第 7 座建築亦可宣告！',
    relatedRules: '宣告生效後若已有玩家達標，於該輪結束時終局；所有在鐘樓生效前尚未完城但達標者皆依順序計算完城加分。',
    triggers: '建造鐘樓當下選擇是否啟動；被摧毀時自動還原門檻。'
  },
  {
    id: 'factory', name: '工廠', en: 'Factory', color: 'purple', cost: 6, vp: 6, copies: 1, edition: 'dark_city',
    ability: '你建造任何「其他」紫色特殊建築的費用減少 1 枚金幣。',
    restrictions: '不影響軍閥摧毀費用、外交官交換差價，亦不減少終局計分。',
    relatedRules: '龍門與大學只需 5 金即可建成且仍值 8 分。',
    triggers: '建造其他紫色建築時自動折抵 1 金。'
  },
  {
    id: 'park', name: '公園', en: 'Park', color: 'purple', cost: 6, vp: 6, copies: 1, edition: 'dark_city',
    ability: '若在你的回合結束時手牌為 0 張，立即從建築牌庫抽取 2 張建築卡。',
    restrictions: '僅於回合結束且手牌完全清空時觸發。',
    relatedRules: '搭配建築師、實驗室或博物館清空手牌相當順手。',
    triggers: '回合結束時自動補牌。'
  },
  {
    id: 'hospital', name: '醫院', en: 'Hospital', color: 'purple', cost: 6, vp: 6, copies: 1, edition: 'dark_city',
    ability: '即使你在本輪遭到刺客暗殺，輪到你時仍可執行一次資源行動（拿 2 金或抽牌），但不可使用角色能力與建造建築。',
    restrictions: '僅對刺客有效（若啟用女巫則依女巫規則進行，醫院不額外觸發）。',
    relatedRules: '讓你被刺殺時仍可保持基本資源成長。',
    triggers: '被刺殺角色輪到順位時觸發受限回合。'
  },
  {
    id: 'throne_room', name: '王座廳', en: 'Throne Room', color: 'purple', cost: 6, vp: 6, copies: 1, edition: 'dark_city',
    ability: '每當皇冠由一名玩家轉移至「另一名」玩家時，你從銀行獲得 1 枚金幣。',
    restrictions: '若原本持有皇冠者再次選國王（皇冠未易主），則不觸發。',
    relatedRules: '在有皇帝的對局中皇冠幾乎每輪易主，王座廳收益驚人。',
    triggers: '皇冠持有者變更時自動發放 1 金。'
  },
  {
    id: 'ballroom', name: '舞廳', en: 'Ballroom', color: 'purple', cost: 6, vp: 6, copies: 1, edition: 'dark_city',
    ability: '當你持有皇冠並點名角色時，其他玩家回應現身前須向你行禮致敬（「感謝閣下」）。本數位版提供即時禮儀互動提示，未致敬者將失去本輪行動（AI 亦有極低機率分心忘記致敬）。',
    restrictions: '僅在舞廳擁有者同時持有皇冠時生效。',
    relatedRules: '原版黑暗城市經典趣味社交建築；為維持流暢體驗，於行動羅盤提供一鍵「行禮致敬」按鈕。',
    triggers: '持冠者擁有舞廳且輪到其他玩家現身時觸發。'
  }
];

export const DIST_BY_ID = Object.fromEntries(DISTRICTS.map(d => [d.id, d]));

export const PRESET_MODES = {
  classic: {
    id: 'classic',
    name: '經典原版（Classic 2000）',
    desc: '8 位經典角色（刺客～軍閥）＋ 66 張原版建築卡，最純粹的 2000 經典體驗。',
    useDarkCityDistricts: false,
    characters: ['assassin', 'thief', 'magician', 'king', 'bishop', 'merchant', 'architect', 'warlord']
  },
  dark_city: {
    id: 'dark_city',
    name: '經典版＋黑暗城市（推薦預設）',
    desc: '收錄 80 張全建築卡（66 原版＋14 黑暗城市）並混搭經典與擴充精選角色（含第 9 位角色），策略深度最豐富。',
    useDarkCityDistricts: true,
    characters: ['assassin', 'tax_collector', 'wizard', 'king', 'bishop', 'alchemist', 'architect', 'diplomat', 'artist']
  },
  dark_city_full: {
    id: 'dark_city_full',
    name: '黑暗城市全擴充角色',
    desc: '全數啟用黑暗城市擴充角色（女巫、稅務官、巫師、皇帝、修道院長、煉金術士、航海家、外交官、藝術家／皇后）＋ 80 張建築卡。',
    useDarkCityDistricts: true,
    characters: ['witch', 'tax_collector', 'wizard', 'emperor', 'abbot', 'alchemist', 'navigator', 'diplomat', 'artist']
  }
};

export const AI_DIFFICULTIES = {
  easy:   { id: 'easy',   name: '簡單', desc: '執行合法行動與基礎資源管理，適合熟悉規則的新手。' },
  normal: { id: 'normal', name: '一般', desc: '均衡評估金幣、手牌、角色能力、建造收益與五色得分（推薦）。' },
  hard:   { id: 'hard',   name: '困難', desc: '加入對手角色推測、城市威脅評估、精準暗殺／偷竊與完城競速。' },
  master: { id: 'master', name: '大師', desc: '採用不完全資訊蒙地卡羅樹搜尋（IS-MCTS），抽樣推測隱藏角色與多步前瞻。' }
};

export const AI_PLAYER_NAMES = [
  '艾琳女爵', '洛倫佐公爵', '賽巴斯汀男爵', '伊莎貝拉伯爵',
  '奧古斯特騎士', '薇薇安執政官', '馬可大商人'
];

export const SEAT_ACCENTS = [
  '#d8ae58', '#5aa0d6', '#56b382', '#d6685e', '#a97ce0', '#e089ad', '#6dc2c2', '#d99052'
];

// Official 2-8 Player Draft Configuration
export function getDraftRules(playerCount, useRank9) {
  const n = Math.max(2, Math.min(8, Number(playerCount) || 5));
  const deckSize = useRank9 ? 9 : 8;

  if (n === 2) {
    // 2P official dual-character mode (8 chars standard):
    // 1 face-down discard initially; P1 picks 1; P2 picks 1 + discards 1 face-down;
    // P1 picks 1 + discards 1 face-down; P2 picks 1 + discards remaining face-down.
    return {
      playerCount: 2, deckSize, dualChar: true,
      faceUpCount: 0, faceDownInit: 1, lastGetsFaceDown: false,
      discardBetweenPicks: true
    };
  }
  if (n === 3) {
    // 3P official dual-character mode: 1 face-down discard, 3 players pick 2 rounds = 6 cards, rest face-down
    return {
      playerCount: 3, deckSize, dualChar: true,
      faceUpCount: 0, faceDownInit: 1, lastGetsFaceDown: false,
      discardBetweenPicks: false
    };
  }
  // 4-8 players: 1 character each
  if (deckSize === 8) {
    if (n === 4) return { playerCount: 4, deckSize: 8, dualChar: false, faceUpCount: 2, faceDownInit: 1, lastGetsFaceDown: false, discardBetweenPicks: false };
    if (n === 5) return { playerCount: 5, deckSize: 8, dualChar: false, faceUpCount: 1, faceDownInit: 1, lastGetsFaceDown: false, discardBetweenPicks: false };
    if (n === 6) return { playerCount: 6, deckSize: 8, dualChar: false, faceUpCount: 0, faceDownInit: 1, lastGetsFaceDown: false, discardBetweenPicks: false };
    // 7P with 8 chars: 7th player receives remaining 1 + initial face-down card, chooses 1, discards 1
    return { playerCount: 7, deckSize: 8, dualChar: false, faceUpCount: 0, faceDownInit: 1, lastGetsFaceDown: true, discardBetweenPicks: false };
  } else {
    // 9 characters
    if (n === 4) return { playerCount: 4, deckSize: 9, dualChar: false, faceUpCount: 3, faceDownInit: 1, lastGetsFaceDown: false, discardBetweenPicks: false };
    if (n === 5) return { playerCount: 5, deckSize: 9, dualChar: false, faceUpCount: 2, faceDownInit: 1, lastGetsFaceDown: false, discardBetweenPicks: false };
    if (n === 6) return { playerCount: 6, deckSize: 9, dualChar: false, faceUpCount: 1, faceDownInit: 1, lastGetsFaceDown: false, discardBetweenPicks: false };
    if (n === 7) return { playerCount: 7, deckSize: 9, dualChar: false, faceUpCount: 0, faceDownInit: 1, lastGetsFaceDown: false, discardBetweenPicks: false };
    // 8P with 9 chars: 8th player receives remaining 1 + initial face-down card, chooses 1, discards 1
    return { playerCount: 8, deckSize: 9, dualChar: false, faceUpCount: 0, faceDownInit: 1, lastGetsFaceDown: true, discardBetweenPicks: false };
  }
}

export function buildDistrictDeck(useDarkCityDistricts = true) {
  const deck = [];
  let seq = 1;
  for (const d of DISTRICTS) {
    if (!useDarkCityDistricts && d.edition !== 'classic') continue;
    for (let i = 0; i < d.copies; i++) {
      deck.push({
        uid: `d${seq++}`,
        id: d.id,
        name: d.name,
        en: d.en,
        color: d.color,
        cost: d.cost,
        vp: d.vp,
        edition: d.edition
      });
    }
  }
  return deck;
}

export function normalizeCharacterSet(charIds, playerCount) {
  const byRank = new Map();
  for (const cid of charIds) {
    const ch = CHAR_BY_ID[cid];
    if (!ch) continue;
    byRank.set(ch.rank, ch.id);
  }
  // Ensure ranks 1..8 always exist
  const defaults = ['assassin', 'thief', 'magician', 'king', 'bishop', 'merchant', 'architect', 'warlord'];
  for (let r = 1; r <= 8; r++) {
    if (!byRank.has(r)) byRank.set(r, defaults[r - 1]);
  }
  // Official restriction: Emperor cannot be used in 2-player games
  if (playerCount === 2 && byRank.get(4) === 'emperor') {
    byRank.set(4, 'king');
  }
  // Official restriction: 8 players MUST use a rank 9 character
  if (playerCount === 8 && !byRank.has(9)) {
    byRank.set(9, 'artist');
  }
  // Official restriction: Queen cannot be used with fewer than 5 players
  if (playerCount < 5 && byRank.get(9) === 'queen') {
    byRank.set(9, 'artist');
  }
  // 2P standard uses 8 characters
  if (playerCount === 2 && byRank.has(9)) {
    byRank.delete(9);
  }
  const result = [];
  for (let r = 1; r <= 9; r++) {
    if (byRank.has(r)) result.push(byRank.get(r));
  }
  return result;
}
