/* GWENT v3.3.1 Legendary Edition — Single Source of Truth Card & Faction Database */
window.GWENT_DATA = (function () {
  const SCHEMA_VERSION = 3;
  const APP_VERSION = "3.3.1";
  const RULESET_VERSION = "3.3.1-legendary";

  const PLAY_MODES = {
    "standard": {
      "id": "standard",
      "nameZh": "標準對決",
      "shortZh": "標準",
      "nameEn": "Standard Duel",
      "badgeZh": "標準 AI 對決",
      "descZh": "標準構築規則：單位 ≥ 22、特殊與天氣 ≤ 10、1 位領袖，無總戰力或能力張數上限。",
      "limits": { minUnits: 22, maxSpecials: 10, maxSpies: Infinity, maxMedics: Infinity, maxStrength: Infinity }
    },
    "advanced": {
      "id": "advanced",
      "nameZh": "進階對決",
      "shortZh": "進階",
      "nameEn": "Advanced Mode",
      "badgeZh": "官方進階規則",
      "descZh": "第二版說明書 p.19 平衡賽制：單位 ≥ 22、特殊＋天氣 ≤ 5、間諜 ≤ 2、醫護 ≤ 2、單位總基礎戰力 ≤ 130。",
      "limits": { minUnits: 22, maxSpecials: 5, maxSpies: 2, maxMedics: 2, maxStrength: 130 }
    },
    "solo": {
      "id": "solo",
      "nameZh": "官方單人挑戰",
      "shortZh": "單人挑戰",
      "nameEn": "Solo Challenge",
      "badgeZh": "第二版 Solo 規則",
      "descZh": "第二版說明書 p.24–27 單人規則：對抗自動翻牌陣營牌庫，玩家排除惡劣天氣，支援獨立領袖變體開關。",
      "limits": { minUnits: 22, maxSpecials: 10, maxSpies: Infinity, maxMedics: Infinity, maxStrength: Infinity }
    }
  };

  const ROWS = {
  "close": {
    "id": "close",
    "nameZh": "近戰列",
    "shortZh": "近戰",
    "icon": "assets/icons/card_row_close.webp"
  },
  "ranged": {
    "id": "ranged",
    "nameZh": "遠程列",
    "shortZh": "遠程",
    "icon": "assets/icons/card_row_ranged.webp"
  },
  "siege": {
    "id": "siege",
    "nameZh": "攻城列",
    "shortZh": "攻城",
    "icon": "assets/icons/card_row_siege.webp"
  },
  "agile": {
    "id": "agile",
    "nameZh": "敏捷（近戰／遠程）",
    "shortZh": "敏捷",
    "icon": "assets/icons/card_row_agile.webp"
  },
  "special": {
    "id": "special",
    "nameZh": "特殊牌",
    "shortZh": "特殊",
    "icon": "assets/icons/card_special_horn.webp"
  },
  "weather": {
    "id": "weather",
    "nameZh": "天氣牌",
    "shortZh": "天氣",
    "icon": "assets/icons/card_weather_clear.webp"
  },
  "leader": {
    "id": "leader",
    "nameZh": "領袖牌",
    "shortZh": "領袖",
    "icon": "assets/icons/icon_leader_active.webp"
  }
};

  const EXPANSIONS = {
    base: { id: "base", nameZh: "狂獵本體", nameEn: "Wild Hunt" },
    hos: { id: "hos", nameZh: "石之心", nameEn: "Hearts of Stone" },
    baw: { id: "baw", nameZh: "血與酒", nameEn: "Blood and Wine" }
  };

  const CONTENT_SETS = {
  "classic": {
    "id": "classic",
    "nameZh": "狂獵本體卡池",
    "shortZh": "狂獵本體",
    "expansions": [
      "base"
    ],
    "factions": [
      "realms",
      "nilfgaard",
      "monsters",
      "scoiatael"
    ],
    "descZh": "純粹原版《巫師 3：狂獵》四大陣營、16 位領袖與本體卡牌池。"
  },
  "hos": {
    "id": "hos",
    "nameZh": "石之心卡池",
    "shortZh": "本體＋石之心",
    "expansions": [
      "base",
      "hos"
    ],
    "factions": [
      "realms",
      "nilfgaard",
      "monsters",
      "scoiatael"
    ],
    "descZh": "包含狂獵本體＋石之心擴充（20 位領袖、歐吉爾德、剛特・歐迪姆、巨蟾王子、席魯、乳牛）。"
  },
  "complete": {
    "id": "complete",
    "nameZh": "完全版卡池",
    "shortZh": "完全版（含雙擴充）",
    "expansions": [
      "base",
      "hos",
      "baw"
    ],
    "factions": [
      "realms",
      "nilfgaard",
      "monsters",
      "scoiatael",
      "skellige"
    ],
    "descZh": "收錄狂獵本體＋石之心＋血與酒五大陣營（含史凱利傑完整 5 位領袖，共 25 位領袖、狂戰士變身與海姆達爾）。"
  }
};

  const ABILITIES = {
  "hero": {
    "id": "hero",
    "nameZh": "英雄",
    "shortZh": "英雄",
    "icon": "assets/icons/power_hero.webp",
    "descZh": "免疫所有天氣、指揮號角、士氣提升、誘餌與灼燒效果。",
    "symbol": "★"
  },
  "spy": {
    "id": "spy",
    "nameZh": "間諜",
    "shortZh": "間諜",
    "icon": "assets/icons/card_ability_spy.webp",
    "descZh": "部署至對手對應戰列（對手獲得其戰力），但你立即從牌庫抽 2 張牌。",
    "symbol": "👁"
  },
  "medic": {
    "id": "medic",
    "nameZh": "醫護",
    "shortZh": "醫護",
    "icon": "assets/icons/card_ability_medic.webp",
    "descZh": "進場時從己方墓地選擇 1 張非英雄單位牌復活上陣。",
    "symbol": "✚"
  },
  "muster": {
    "id": "muster",
    "nameZh": "集結",
    "shortZh": "集結",
    "icon": "assets/icons/card_ability_muster.webp",
    "descZh": "進場時自動從己方牌庫與手牌召喚所有同群組單位直接上陣。",
    "symbol": "⚑"
  },
  "bond": {
    "id": "bond",
    "nameZh": "緊密連結",
    "shortZh": "連結",
    "icon": "assets/icons/card_ability_bond.webp",
    "descZh": "同列有多張相同連結群組單位時，每張戰力乘以同列張數。",
    "symbol": "⛓"
  },
  "morale": {
    "id": "morale",
    "nameZh": "士氣提升",
    "shortZh": "士氣",
    "icon": "assets/icons/card_ability_morale.webp",
    "descZh": "為同列其他所有非英雄單位 +1 戰力（不含自身）。",
    "symbol": "☀"
  },
  "scorch": {
    "id": "scorch",
    "nameZh": "灼燒",
    "shortZh": "灼燒",
    "icon": "assets/icons/card_ability_scorch.webp",
    "descZh": "摧毀雙方場上戰力最高的所有非英雄單位（可能傷及己方）。",
    "symbol": "🔥"
  },
  "scorch_c": {
    "id": "scorch_c",
    "nameZh": "近戰灼燒",
    "shortZh": "近灼",
    "icon": "assets/icons/card_ability_scorch.webp",
    "descZh": "若對手近戰列總戰力 ≥ 10，摧毀對手近戰列最強的非英雄單位。",
    "symbol": "🔥"
  },
  "scorch_r": {
    "id": "scorch_r",
    "nameZh": "遠程灼燒",
    "shortZh": "遠灼",
    "icon": "assets/icons/card_ability_scorch.webp",
    "descZh": "若對手遠程列總戰力 ≥ 10，摧毀對手遠程列最強的非英雄單位。",
    "symbol": "🔥"
  },
  "scorch_s": {
    "id": "scorch_s",
    "nameZh": "攻城灼燒",
    "shortZh": "攻灼",
    "icon": "assets/icons/card_ability_scorch.webp",
    "descZh": "若對手攻城列總戰力 ≥ 10，摧毀對手攻城列最強的非英雄單位。",
    "symbol": "🔥"
  },
  "decoy": {
    "id": "decoy",
    "nameZh": "誘餌",
    "shortZh": "誘餌",
    "icon": "assets/icons/card_ability_decoy.webp",
    "descZh": "與場上一張我方非英雄單位交換，將該單位收回手牌並留下 0 戰力誘餌。",
    "symbol": "🎭"
  },
  "horn": {
    "id": "horn",
    "nameZh": "指揮號角",
    "shortZh": "號角",
    "icon": "assets/icons/card_ability_horn.webp",
    "descZh": "使所選我方戰列所有非英雄單位戰力加倍（每列最多生效一次）。",
    "symbol": "📯"
  },
  "unit_horn": {
    "id": "unit_horn",
    "nameZh": "戰列號角",
    "shortZh": "號角",
    "icon": "assets/icons/card_ability_horn.webp",
    "descZh": "在場時使同列其他非英雄單位戰力加倍（與指揮號角不疊加）。",
    "symbol": "📯"
  },
  "agile": {
    "id": "agile",
    "nameZh": "敏捷",
    "shortZh": "敏捷",
    "icon": "assets/icons/card_ability_agile.webp",
    "descZh": "出牌時可自由選擇部署至近戰列或遠程列。",
    "symbol": "⇄"
  },
  "avenger": {
    "id": "avenger",
    "nameZh": "召喚復仇者",
    "shortZh": "召喚",
    "icon": "assets/icons/card_ability_avenger.webp",
    "descZh": "離場進入墓地或回合結束離場時，召喚專屬強力單位上陣。",
    "symbol": "⚡"
  },
  "berserker": {
    "id": "berserker",
    "nameZh": "狂戰士",
    "shortZh": "狂戰",
    "icon": "assets/icons/card_ability_berserker.webp",
    "descZh": "當同列存在「特殊蘑菇」或「爾米亞」效果時，立即變身為高戰力狂熊。",
    "symbol": "🐻"
  },
  "mardroeme": {
    "id": "mardroeme",
    "nameZh": "特殊蘑菇",
    "shortZh": "蘑菇",
    "icon": "assets/icons/card_ability_mardroeme.webp",
    "descZh": "部署於我方戰列或隨爾米亞生效，立即觸發同列所有狂戰士變身。",
    "symbol": "🍄"
  },
  "frost": {
    "id": "frost",
    "nameZh": "刺骨冰霜",
    "shortZh": "冰霜",
    "icon": "assets/icons/card_ability_frost.webp",
    "descZh": "將雙方近戰列所有非英雄單位基礎戰力降至 1。",
    "symbol": "❄"
  },
  "fog": {
    "id": "fog",
    "nameZh": "蔽日濃霧",
    "shortZh": "濃霧",
    "icon": "assets/icons/card_ability_fog.webp",
    "descZh": "將雙方遠程列所有非英雄單位基礎戰力降至 1。",
    "symbol": "☁"
  },
  "rain": {
    "id": "rain",
    "nameZh": "傾盆大雨",
    "shortZh": "暴雨",
    "icon": "assets/icons/card_ability_rain.webp",
    "descZh": "將雙方攻城列所有非英雄單位基礎戰力降至 1。",
    "symbol": "🌧"
  },
  "skellige_storm": {
    "id": "skellige_storm",
    "nameZh": "史凱利傑風暴",
    "shortZh": "風暴",
    "icon": "assets/icons/card_ability_storm.webp",
    "descZh": "同時將雙方遠程列與攻城列非英雄單位基礎戰力降至 1，可被晴空萬里清除。",
    "symbol": "⛈"
  },
  "clear": {
    "id": "clear",
    "nameZh": "晴空萬里",
    "shortZh": "晴天",
    "icon": "assets/icons/card_ability_clear.webp",
    "descZh": "移除場上所有惡劣天氣效果（包含冰霜、濃霧、暴雨與史凱利傑風暴）。",
    "symbol": "☀"
  },
  "foltest_king": {
    "id": "foltest_king",
    "nameZh": "領袖：招喚濃霧",
    "shortZh": "領袖",
    "icon": "assets/icons/card_ability_leader.webp",
    "descZh": "從牌庫找出一張蔽日濃霧並立即打出。",
    "symbol": "👑"
  },
  "foltest_lord": {
    "id": "foltest_lord",
    "nameZh": "領袖：晴空萬里",
    "shortZh": "領袖",
    "icon": "assets/icons/card_ability_leader.webp",
    "descZh": "清除場上所有天氣效果。",
    "symbol": "👑"
  },
  "foltest_siegemaster": {
    "id": "foltest_siegemaster",
    "nameZh": "領袖：攻城號角",
    "shortZh": "領袖",
    "icon": "assets/icons/card_ability_horn.webp",
    "descZh": "使我方攻城列所有非英雄單位戰力加倍。",
    "symbol": "👑"
  },
  "foltest_steelforged": {
    "id": "foltest_steelforged",
    "nameZh": "領袖：攻城灼燒",
    "shortZh": "領袖",
    "icon": "assets/icons/card_ability_leader.webp",
    "descZh": "若對手攻城列總戰力 ≥ 10，摧毀對手攻城列最強非英雄單位。",
    "symbol": "👑"
  },
  "foltest_medell": {
    "id": "foltest_medell",
    "nameZh": "領袖：遠程灼燒",
    "shortZh": "領袖",
    "icon": "assets/icons/card_ability_leader.webp",
    "descZh": "若對手遠程列總戰力 ≥ 10，摧毀對手遠程列最強非英雄單位。",
    "symbol": "👑"
  },
  "emhyr_majesty": {
    "id": "emhyr_majesty",
    "nameZh": "領袖：招喚暴雨",
    "shortZh": "領袖",
    "icon": "assets/icons/card_ability_leader.webp",
    "descZh": "從牌庫找出一張傾盆大雨並立即打出。",
    "symbol": "👑"
  },
  "emhyr_emperor": {
    "id": "emhyr_emperor",
    "nameZh": "領袖：窺視手牌",
    "shortZh": "領袖",
    "icon": "assets/icons/card_ability_leader.webp",
    "descZh": "檢視對手手牌中隨機 3 張卡牌。",
    "symbol": "👑"
  },
  "emhyr_white_flame": {
    "id": "emhyr_white_flame",
    "nameZh": "領袖：封鎖領袖",
    "shortZh": "領袖",
    "icon": "assets/icons/card_ability_leader.webp",
    "descZh": "被動：使對手的領袖能力整場對決失效。",
    "symbol": "👑"
  },
  "emhyr_relentless": {
    "id": "emhyr_relentless",
    "nameZh": "領袖：奪取墓地",
    "shortZh": "領袖",
    "icon": "assets/icons/card_ability_medic.webp",
    "descZh": "從對手墓地抽取 1 張非英雄單位加入己方手牌。",
    "symbol": "👑"
  },
  "emhyr_invader": {
    "id": "emhyr_invader",
    "nameZh": "領袖：隨機復活",
    "shortZh": "領袖",
    "icon": "assets/icons/card_ability_leader.webp",
    "descZh": "被動：雙方醫護能力改為隨機復活合法墓地單位。",
    "symbol": "👑"
  },
  "eredin_king": {
    "id": "eredin_king",
    "nameZh": "領袖：招喚天氣",
    "shortZh": "領袖",
    "icon": "assets/icons/card_ability_leader.webp",
    "descZh": "從牌庫中任選一張天氣牌並立即打出。",
    "symbol": "👑"
  },
  "eredin_commander": {
    "id": "eredin_commander",
    "nameZh": "領袖：近戰號角",
    "shortZh": "領袖",
    "icon": "assets/icons/card_ability_horn.webp",
    "descZh": "使我方近戰列所有非英雄單位戰力加倍。",
    "symbol": "👑"
  },
  "eredin_destroyer": {
    "id": "eredin_destroyer",
    "nameZh": "領袖：棄二抽一",
    "shortZh": "領袖",
    "icon": "assets/icons/card_ability_leader.webp",
    "descZh": "從手牌棄 2 張牌並從牌庫任選 1 張牌加入手牌。",
    "symbol": "👑"
  },
  "eredin_bringer": {
    "id": "eredin_bringer",
    "nameZh": "領袖：回收墓地",
    "shortZh": "領袖",
    "icon": "assets/icons/card_ability_leader.webp",
    "descZh": "從己方墓地將 1 張非英雄單位收回手牌。",
    "symbol": "👑"
  },
  "eredin_treacherous": {
    "id": "eredin_treacherous",
    "nameZh": "領袖：間諜加倍",
    "shortZh": "領袖",
    "icon": "assets/icons/card_ability_leader.webp",
    "descZh": "被動：雙方所有非英雄間諜基礎戰力加倍。",
    "symbol": "👑"
  },
  "francesca_pureblood": {
    "id": "francesca_pureblood",
    "nameZh": "領袖：招喚冰霜",
    "shortZh": "領袖",
    "icon": "assets/icons/card_ability_leader.webp",
    "descZh": "從牌庫找出一張刺骨冰霜並立即打出。",
    "symbol": "👑"
  },
  "francesca_daisy": {
    "id": "francesca_daisy",
    "nameZh": "領袖：額外起手",
    "shortZh": "領袖",
    "icon": "assets/icons/card_ability_leader.webp",
    "descZh": "被動：開局額外多抽 1 張手牌（共 11 張）。",
    "symbol": "👑"
  },
  "francesca_beautiful": {
    "id": "francesca_beautiful",
    "nameZh": "領袖：遠程號角",
    "shortZh": "領袖",
    "icon": "assets/icons/card_ability_leader.webp",
    "descZh": "使我方遠程列所有非英雄單位戰力加倍。",
    "symbol": "👑"
  },
  "francesca_queen": {
    "id": "francesca_queen",
    "nameZh": "領袖：近戰灼燒",
    "shortZh": "領袖",
    "icon": "assets/icons/card_ability_leader.webp",
    "descZh": "若對手近戰列總戰力 ≥ 10，摧毀對手近戰列最強非英雄單位。",
    "symbol": "👑"
  },
  "francesca_hope": {
    "id": "francesca_hope",
    "nameZh": "領袖：敏捷重排",
    "shortZh": "領袖",
    "icon": "assets/icons/card_ability_agile.webp",
    "descZh": "將我方所有敏捷單位移動至可獲得最高戰力的戰列。",
    "symbol": "👑"
  },
  "skellige_bran": {
    "id": "skellige_bran",
    "nameZh": "領袖：風暴抗性",
    "shortZh": "領袖",
    "icon": "assets/icons/card_ability_leader.webp",
    "descZh": "被動：己方非英雄單位在惡劣天氣中僅損失一半戰力（向下取整，最低保留 1）。",
    "symbol": "👑"
  },
  "skellige_crach": {
    "id": "skellige_crach",
    "nameZh": "領袖：墓地重洗",
    "shortZh": "領袖",
    "icon": "assets/icons/card_ability_leader.webp",
    "descZh": "將雙方墓地中所有卡牌洗回各自的牌庫。",
    "symbol": "👑"
  },
  "skellige_arnjolf": {
    "id": "skellige_arnjolf",
    "nameZh": "領袖：同袍呼喚",
    "shortZh": "領袖",
    "icon": "assets/icons/card_ability_bond.webp",
    "descZh": "選擇 1 張我方場上具有「緊密連結」的單位，從牌庫中尋找 1 張同名卡立即打出，然後重洗牌庫。",
    "symbol": "👑"
  },
  "skellige_harald": {
    "id": "skellige_harald",
    "nameZh": "領袖：蘑菇儀式",
    "shortZh": "領袖",
    "icon": "assets/icons/card_ability_mardroeme.webp",
    "descZh": "從牌庫中尋找 1 張「特殊蘑菇」立即打出至我方合法戰列，然後重洗牌庫。",
    "symbol": "👑"
  },
  "skellige_eist": {
    "id": "skellige_eist",
    "nameZh": "領袖：喚風海王",
    "shortZh": "領袖",
    "icon": "assets/icons/card_ability_storm.webp",
    "descZh": "從牌庫中尋找 1 張「史凱利傑風暴」立即打出，然後重洗牌庫。",
    "symbol": "👑"
  }
};

  const FACTIONS = {
  "realms": {
    "id": "realms",
    "nameZh": "北方領域",
    "nameEn": "Northern Realms",
    "color": "#3b76b8",
    "shield": "assets/icons/deck_shield_realms.webp",
    "cardBack": "assets/icons/deck_back_realms.webp",
    "perkTitleZh": "勝局補牌",
    "perkDescZh": "每贏得一局，立即從牌庫額外抽 1 張牌。",
    "styleDescZh": "擅長攻城火力、緊密連結爆點與多名低戰力間諜搶牌差。",
    "leaderId": 24,
    "leaderIds": [
      321,
      322,
      24,
      323,
      324
    ]
  },
  "nilfgaard": {
    "id": "nilfgaard",
    "nameZh": "尼弗迦德帝國",
    "nameEn": "Nilfgaardian Empire",
    "color": "#d4af37",
    "shield": "assets/icons/deck_shield_nilfgaard.webp",
    "cardBack": "assets/icons/deck_back_nilfgaard.webp",
    "perkTitleZh": "平局制勝",
    "perkDescZh": "任何以平手收場的回合皆判我方獲勝（對手同為尼弗迦德時抵銷）。",
    "styleDescZh": "擁有大量間諜、醫護與高基礎戰力精銳，控制與資源續航極強。",
    "leaderId": 59,
    "leaderIds": [
      348,
      349,
      350,
      59,
      351
    ]
  },
  "monsters": {
    "id": "monsters",
    "nameZh": "怪物",
    "nameEn": "Monsters",
    "color": "#b84034",
    "shield": "assets/icons/deck_shield_monsters.webp",
    "cardBack": "assets/icons/deck_back_monsters.webp",
    "perkTitleZh": "殘兵續戰",
    "perkDescZh": "每局結束後，隨機保留我方場上 1 張非英雄單位留在戰場進入下一局。",
    "styleDescZh": "以大量集結群體瞬間鋪場壓迫對手，擅長近戰爆發。",
    "leaderId": 93,
    "leaderIds": [
      380,
      93,
      381,
      382,
      383
    ]
  },
  "scoiatael": {
    "id": "scoiatael",
    "nameZh": "松鼠黨",
    "nameEn": "Scoia'tael",
    "color": "#4c8f56",
    "shield": "assets/icons/deck_shield_scoiatael.webp",
    "cardBack": "assets/icons/deck_back_scoiatael.webp",
    "perkTitleZh": "先攻主導",
    "perkDescZh": "對局開始時由我方決定哪一方先手（對手同為松鼠黨時擲幣決定）。",
    "styleDescZh": "主打敏捷靈活換列、多段醫護、士氣提升與多樣灼燒反制。",
    "leaderId": 143,
    "leaderIds": [
      406,
      407,
      408,
      409,
      143
    ]
  },
  "skellige": {
    "id": "skellige",
    "nameZh": "史凱利傑",
    "nameEn": "Skellige",
    "color": "#7b4fb8",
    "shield": "assets/factions/skellige_seafarer_shield.svg",
    "cardBack": "assets/factions/skellige_back.webp",
    "perkTitleZh": "決勝局復甦",
    "perkDescZh": "第 3 局開始時，從己方墓地隨機復活 2 張非英雄單位牌直接回到戰場。",
    "styleDescZh": "狂戰士變身、緊密連結戰艦、坎比召喚海姆達爾與第 3 局強勢反攻。",
    "leaderId": 530,
    "leaderIds": [
      530,
      531,
      532,
      533,
      534
    ],
    "expansion": "baw"
  }
};

  const CARDS = {
  "0": {
    "id": 0,
    "nameZh": "神秘精靈",
    "nameEn": "Mysterious Elf",
    "deck": "neutral",
    "type": "unit",
    "row": "close",
    "strength": 0,
    "hero": true,
    "abilities": [
      "spy"
    ],
    "img": "assets/cards/thumb/neutral_mysterious_elf.webp",
    "noteZh": "0 戰力英雄間諜，送給對手完全不加分卻能白抽 2 張牌，且無法被對手誘餌回收。",
    "imgThumb": "assets/cards/thumb/neutral_mysterious_elf.webp",
    "imgFull": "assets/cards/full/neutral_mysterious_elf.webp",
    "faction": "neutral",
    "expansion": "base",
    "basePower": 0,
    "allowedRows": [
      "close"
    ],
    "isHero": true,
    "abilityDescription": "0 戰力英雄間諜，送給對手完全不加分卻能白抽 2 張牌，且無法被對手誘餌回收。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/neutral_mysterious_elf.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "searchAlias": "Avallac'h 阿瓦拉克"
  },
  "1": {
    "id": 1,
    "nameZh": "誘餌",
    "nameEn": "Decoy",
    "deck": "special",
    "type": "special",
    "row": "special",
    "strength": 0,
    "hero": false,
    "abilities": [
      "decoy"
    ],
    "img": "assets/cards/thumb/special_decoy.webp",
    "noteZh": "可收回對手打過來的間諜、重複利用醫護或灼燒單位，也能在對手即將讓局時拖回合。",
    "imgThumb": "assets/cards/thumb/special_decoy.webp",
    "imgFull": "assets/cards/full/special_decoy.webp",
    "faction": "neutral",
    "expansion": "base",
    "basePower": 0,
    "allowedRows": [],
    "isHero": false,
    "abilityDescription": "可收回對手打過來的間諜、重複利用醫護或灼燒單位，也能在對手即將讓局時拖回合。",
    "maxCopies": 3,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/special_decoy.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "2": {
    "id": 2,
    "nameZh": "刺骨冰霜",
    "nameEn": "Biting Frost",
    "deck": "weather",
    "type": "weather",
    "row": "weather",
    "strength": 0,
    "hero": false,
    "abilities": [
      "frost"
    ],
    "weatherType": "frost",
    "img": "assets/cards/thumb/weather_frost.webp",
    "imgThumb": "assets/cards/thumb/weather_frost.webp",
    "imgFull": "assets/cards/full/weather_frost.webp",
    "faction": "neutral",
    "expansion": "base",
    "basePower": 0,
    "allowedRows": [],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 3,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/weather_frost.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "3": {
    "id": 3,
    "nameZh": "希里",
    "nameEn": "Cirilla Fiona Elen Riannon",
    "deck": "neutral",
    "type": "unit",
    "row": "close",
    "strength": 15,
    "hero": true,
    "abilities": [
      "muster"
    ],
    "musterTarget": "roach",
    "img": "assets/cards/thumb/neutral_ciri.webp",
    "noteZh": "15 戰力強力英雄；若牌庫或手牌中有「蘿蔔」，會一併集結上場。",
    "imgThumb": "assets/cards/thumb/neutral_ciri.webp",
    "imgFull": "assets/cards/full/neutral_ciri.webp",
    "faction": "neutral",
    "expansion": "base",
    "basePower": 15,
    "allowedRows": [
      "close"
    ],
    "isHero": true,
    "abilityDescription": "15 戰力強力英雄；若牌庫或手牌中有「蘿蔔」，會一併集結上場。",
    "maxCopies": 1,
    "summonGroup": "roach",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/neutral_ciri.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "4": {
    "id": 4,
    "nameZh": "晴空萬里",
    "nameEn": "Clear Weather",
    "deck": "weather",
    "type": "weather",
    "row": "weather",
    "strength": 0,
    "hero": false,
    "abilities": [
      "clear"
    ],
    "weatherType": "clear",
    "img": "assets/cards/thumb/weather_clear.webp",
    "imgThumb": "assets/cards/thumb/weather_clear.webp",
    "imgFull": "assets/cards/full/weather_clear.webp",
    "faction": "neutral",
    "expansion": "base",
    "basePower": 0,
    "allowedRows": [],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 3,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/weather_clear.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "5": {
    "id": 5,
    "nameZh": "指揮號角",
    "nameEn": "Commander's Horn",
    "deck": "special",
    "type": "special",
    "row": "special",
    "strength": 0,
    "hero": false,
    "abilities": [
      "horn"
    ],
    "img": "assets/cards/thumb/special_horn.webp",
    "imgThumb": "assets/cards/thumb/special_horn.webp",
    "imgFull": "assets/cards/full/special_horn.webp",
    "faction": "neutral",
    "expansion": "base",
    "basePower": 0,
    "allowedRows": [],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 3,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/special_horn.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "6": {
    "id": 6,
    "nameZh": "丹德里恩",
    "nameEn": "Dandelion",
    "deck": "neutral",
    "type": "unit",
    "row": "close",
    "strength": 2,
    "hero": false,
    "abilities": [
      "unit_horn"
    ],
    "img": "assets/cards/thumb/neutral_dandelion.webp",
    "imgThumb": "assets/cards/thumb/neutral_dandelion.webp",
    "imgFull": "assets/cards/full/neutral_dandelion.webp",
    "faction": "neutral",
    "expansion": "base",
    "basePower": 2,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/neutral_dandelion.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "8": {
    "id": 8,
    "nameZh": "利維亞的傑洛特",
    "nameEn": "Geralt of Rivia",
    "deck": "neutral",
    "type": "unit",
    "row": "close",
    "strength": 15,
    "hero": true,
    "abilities": [
      "muster"
    ],
    "musterTarget": "roach",
    "img": "assets/cards/thumb/neutral_geralt.webp",
    "noteZh": "15 戰力強力英雄；若牌庫或手牌中有「蘿蔔」，會一併集結上場。",
    "imgThumb": "assets/cards/thumb/neutral_geralt.webp",
    "imgFull": "assets/cards/full/neutral_geralt.webp",
    "faction": "neutral",
    "expansion": "base",
    "basePower": 15,
    "allowedRows": [
      "close"
    ],
    "isHero": true,
    "abilityDescription": "15 戰力強力英雄；若牌庫或手牌中有「蘿蔔」，會一併集結上場。",
    "maxCopies": 1,
    "summonGroup": "roach",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/neutral_geralt.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "9": {
    "id": 9,
    "nameZh": "蔽日濃霧",
    "nameEn": "Impenetrable Fog",
    "deck": "weather",
    "type": "weather",
    "row": "weather",
    "strength": 0,
    "hero": false,
    "abilities": [
      "fog"
    ],
    "weatherType": "fog",
    "img": "assets/cards/thumb/weather_fog.webp",
    "imgThumb": "assets/cards/thumb/weather_fog.webp",
    "imgFull": "assets/cards/full/weather_fog.webp",
    "faction": "neutral",
    "expansion": "base",
    "basePower": 0,
    "allowedRows": [],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 3,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/weather_fog.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "10": {
    "id": 10,
    "nameZh": "灼燒",
    "nameEn": "Scorch",
    "deck": "special",
    "type": "special",
    "row": "special",
    "strength": 0,
    "hero": false,
    "abilities": [
      "scorch"
    ],
    "img": "assets/cards/thumb/special_scorch.webp",
    "noteZh": "注意：會同時計算我方單位！若我方非英雄單位是全場最高，也會一併被燒毀。",
    "imgThumb": "assets/cards/thumb/special_scorch.webp",
    "imgFull": "assets/cards/full/special_scorch.webp",
    "faction": "neutral",
    "expansion": "base",
    "basePower": 0,
    "allowedRows": [],
    "isHero": false,
    "abilityDescription": "注意：會同時計算我方單位！若我方非英雄單位是全場最高，也會一併被燒毀。",
    "maxCopies": 3,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/special_scorch.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "11": {
    "id": 11,
    "nameZh": "傾盆大雨",
    "nameEn": "Torrential Rain",
    "deck": "weather",
    "type": "weather",
    "row": "weather",
    "strength": 0,
    "hero": false,
    "abilities": [
      "rain"
    ],
    "weatherType": "rain",
    "img": "assets/cards/thumb/weather_rain.webp",
    "imgThumb": "assets/cards/thumb/weather_rain.webp",
    "imgFull": "assets/cards/full/weather_rain.webp",
    "faction": "neutral",
    "expansion": "base",
    "basePower": 0,
    "allowedRows": [],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 3,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/weather_rain.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "12": {
    "id": 12,
    "nameZh": "特莉絲・梅莉葛德",
    "nameEn": "Triss Merigold",
    "deck": "neutral",
    "type": "unit",
    "row": "close",
    "strength": 7,
    "hero": true,
    "abilities": [],
    "img": "assets/cards/thumb/neutral_triss.webp",
    "imgThumb": "assets/cards/thumb/neutral_triss.webp",
    "imgFull": "assets/cards/full/neutral_triss.webp",
    "faction": "neutral",
    "expansion": "base",
    "basePower": 7,
    "allowedRows": [
      "close"
    ],
    "isHero": true,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/neutral_triss.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "14": {
    "id": 14,
    "nameZh": "維倫特瑞坦梅斯",
    "nameEn": "Villentretenmerth",
    "deck": "neutral",
    "type": "unit",
    "row": "close",
    "strength": 7,
    "hero": false,
    "abilities": [
      "scorch_c"
    ],
    "img": "assets/cards/thumb/neutral_villen.webp",
    "imgThumb": "assets/cards/thumb/neutral_villen.webp",
    "imgFull": "assets/cards/full/neutral_villen.webp",
    "faction": "neutral",
    "expansion": "base",
    "basePower": 7,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/neutral_villen.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "15": {
    "id": 15,
    "nameZh": "溫格堡的葉奈法",
    "nameEn": "Yennefer of Vengerberg",
    "deck": "neutral",
    "type": "unit",
    "row": "ranged",
    "strength": 7,
    "hero": true,
    "abilities": [
      "medic"
    ],
    "img": "assets/cards/thumb/neutral_yennefer.webp",
    "imgThumb": "assets/cards/thumb/neutral_yennefer.webp",
    "imgFull": "assets/cards/full/neutral_yennefer.webp",
    "faction": "neutral",
    "expansion": "base",
    "basePower": 7,
    "allowedRows": [
      "ranged"
    ],
    "isHero": true,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/neutral_yennefer.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "17": {
    "id": 17,
    "nameZh": "歐吉爾德・伊佛瑞克",
    "nameEn": "Olgierd von Everec",
    "deck": "neutral",
    "type": "unit",
    "row": "agile",
    "strength": 6,
    "hero": false,
    "abilities": [
      "morale",
      "agile"
    ],
    "img": "assets/cards/thumb/neutral_olgierd.webp",
    "imgThumb": "assets/cards/thumb/neutral_olgierd.webp",
    "imgFull": "assets/cards/full/neutral_olgierd.webp",
    "faction": "neutral",
    "expansion": "hos",
    "basePower": 6,
    "allowedRows": [
      "close",
      "ranged"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/neutral_olgierd.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "18": {
    "id": 18,
    "nameZh": "剛特・歐迪姆",
    "nameEn": "Gaunter O'Dimm",
    "deck": "neutral",
    "type": "unit",
    "row": "siege",
    "strength": 2,
    "hero": false,
    "abilities": [
      "muster"
    ],
    "musterTarget": "gaunter_darkness",
    "img": "assets/cards/thumb/neutral_gaunter_odimm.webp",
    "noteZh": "打出時召喚牌庫與手牌中所有「剛特・歐迪姆：黑暗」至遠程列。",
    "imgThumb": "assets/cards/thumb/neutral_gaunter_odimm.webp",
    "imgFull": "assets/cards/full/neutral_gaunter_odimm.webp",
    "faction": "neutral",
    "expansion": "hos",
    "basePower": 2,
    "allowedRows": [
      "siege"
    ],
    "isHero": false,
    "abilityDescription": "打出時召喚牌庫與手牌中所有「剛特・歐迪姆：黑暗」至遠程列。",
    "maxCopies": 1,
    "summonGroup": "gaunter_darkness",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/neutral_gaunter_odimm.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "19": {
    "id": 19,
    "nameZh": "剛特・歐迪姆：黑暗",
    "nameEn": "Gaunter O'Dimm - Darkness",
    "deck": "neutral",
    "type": "unit",
    "row": "ranged",
    "strength": 4,
    "hero": false,
    "abilities": [
      "muster"
    ],
    "musterTag": "gaunter_darkness",
    "musterTarget": "gaunter_darkness",
    "img": "assets/cards/thumb/neutral_gaunter_odimm_darkness.webp",
    "noteZh": "打出時召喚牌庫與手牌中其他所有「剛特・歐迪姆：黑暗」（不會反召本體）。",
    "imgThumb": "assets/cards/thumb/neutral_gaunter_odimm_darkness.webp",
    "imgFull": "assets/cards/full/neutral_gaunter_odimm_darkness.webp",
    "faction": "neutral",
    "expansion": "hos",
    "basePower": 4,
    "allowedRows": [
      "ranged"
    ],
    "isHero": false,
    "abilityDescription": "打出時召喚牌庫與手牌中其他所有「剛特・歐迪姆：黑暗」（不會反召本體）。",
    "maxCopies": 3,
    "summonGroup": "gaunter_darkness",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/neutral_gaunter_odimm_darkness.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "20": {
    "id": 20,
    "nameZh": "乳牛",
    "nameEn": "Cow",
    "deck": "neutral",
    "type": "unit",
    "row": "ranged",
    "strength": 0,
    "hero": false,
    "abilities": [
      "avenger"
    ],
    "img": "assets/cards/thumb/neutral_cow.webp",
    "imgThumb": "assets/cards/thumb/neutral_cow.webp",
    "imgFull": "assets/cards/full/neutral_cow.webp",
    "faction": "neutral",
    "expansion": "hos",
    "basePower": 0,
    "allowedRows": [
      "ranged"
    ],
    "isHero": false,
    "abilityDescription": "0 戰力單位；當乳牛離開戰場（被摧毀或回合結束）時，召喚 8 戰力近戰單位「牛魔王護衛隊」。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": 21,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/neutral_cow.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "noteZh": "0 戰力單位；當乳牛離開戰場（被摧毀或回合結束）時，召喚 8 戰力近戰單位「牛魔王護衛隊」。"
  },
  "21": {
    "id": 21,
    "nameZh": "牛魔王護衛隊",
    "nameEn": "Bovine Defense Force",
    "deck": "neutral",
    "type": "unit",
    "row": "close",
    "strength": 8,
    "hero": false,
    "abilities": [],
    "isToken": true,
    "img": "assets/cards/thumb/neutral_chort.webp",
    "noteZh": "由「乳牛」復仇者能力召喚的 8 戰力衍生物；離開戰場時會直接消散，不會進入墓地或被誘餌回收。",
    "imgThumb": "assets/cards/thumb/neutral_chort.webp",
    "imgFull": "assets/cards/full/neutral_chort.webp",
    "faction": "neutral",
    "expansion": "hos",
    "basePower": 8,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "由「乳牛」復仇者能力召喚的 8 戰力衍生物；離開戰場時會直接消散，不會進入墓地或被誘餌回收。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "imagePath": "assets/cards/full/neutral_chort.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "24": {
    "id": 24,
    "nameZh": "弗爾泰斯特・攻城大師",
    "nameEn": "Foltest - The Siegemaster",
    "deck": "realms",
    "type": "leader",
    "row": "leader",
    "strength": 0,
    "hero": false,
    "abilities": [
      "foltest_siegemaster"
    ],
    "img": "assets/cards/thumb/realms_foltest_copper.webp",
    "imgThumb": "assets/cards/thumb/realms_foltest_copper.webp",
    "imgFull": "assets/cards/full/realms_foltest_copper.webp",
    "faction": "realms",
    "expansion": "base",
    "basePower": 0,
    "allowedRows": [],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": false,
    "imagePath": "assets/cards/full/realms_foltest_copper.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "27": {
    "id": 27,
    "nameZh": "弩砲",
    "nameEn": "Ballista",
    "deck": "realms",
    "type": "unit",
    "row": "siege",
    "strength": 6,
    "hero": false,
    "abilities": [],
    "img": "assets/cards/thumb/realms_ballista.webp",
    "imgThumb": "assets/cards/thumb/realms_ballista.webp",
    "imgFull": "assets/cards/full/realms_ballista.webp",
    "faction": "realms",
    "expansion": "base",
    "basePower": 6,
    "allowedRows": [
      "siege"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 2,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/realms_ballista.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "28": {
    "id": 28,
    "nameZh": "藍衣鐵衛突擊隊",
    "nameEn": "Blue Stripes Commando",
    "deck": "realms",
    "type": "unit",
    "row": "close",
    "strength": 4,
    "hero": false,
    "abilities": [
      "bond"
    ],
    "bondGroup": "blue_stripes",
    "img": "assets/cards/thumb/realms_blue_stripes.webp",
    "imgThumb": "assets/cards/thumb/realms_blue_stripes.webp",
    "imgFull": "assets/cards/full/realms_blue_stripes.webp",
    "faction": "realms",
    "expansion": "base",
    "basePower": 4,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 3,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/realms_blue_stripes.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "29": {
    "id": 29,
    "nameZh": "投石車",
    "nameEn": "Catapult",
    "deck": "realms",
    "type": "unit",
    "row": "siege",
    "strength": 8,
    "hero": false,
    "abilities": [
      "bond"
    ],
    "bondGroup": "catapult",
    "img": "assets/cards/thumb/realms_catapult_1.webp",
    "imgThumb": "assets/cards/thumb/realms_catapult_1.webp",
    "imgFull": "assets/cards/full/realms_catapult_1.webp",
    "faction": "realms",
    "expansion": "base",
    "basePower": 8,
    "allowedRows": [
      "siege"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 2,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/realms_catapult_1.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "30": {
    "id": 30,
    "nameZh": "克林弗德獵龍人",
    "nameEn": "Crinfrid Reavers Dragon Hunter",
    "deck": "realms",
    "type": "unit",
    "row": "ranged",
    "strength": 5,
    "hero": false,
    "abilities": [
      "bond"
    ],
    "bondGroup": "crinfrid",
    "img": "assets/cards/thumb/realms_crinfrid.webp",
    "imgThumb": "assets/cards/thumb/realms_crinfrid.webp",
    "imgFull": "assets/cards/full/realms_crinfrid.webp",
    "faction": "realms",
    "expansion": "base",
    "basePower": 5,
    "allowedRows": [
      "ranged"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 3,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/realms_crinfrid.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "32": {
    "id": 32,
    "nameZh": "褐旗軍醫官",
    "nameEn": "Dun Banner Medic",
    "deck": "realms",
    "type": "unit",
    "row": "siege",
    "strength": 5,
    "hero": false,
    "abilities": [
      "medic"
    ],
    "img": "assets/cards/thumb/realms_banner_nurse.webp",
    "imgThumb": "assets/cards/thumb/realms_banner_nurse.webp",
    "imgFull": "assets/cards/full/realms_banner_nurse.webp",
    "faction": "realms",
    "expansion": "base",
    "basePower": 5,
    "allowedRows": [
      "siege"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/realms_banner_nurse.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "33": {
    "id": 33,
    "nameZh": "伊斯特拉德・蒂森",
    "nameEn": "Esterad Thyssen",
    "deck": "realms",
    "type": "unit",
    "row": "close",
    "strength": 10,
    "hero": true,
    "abilities": [],
    "img": "assets/cards/thumb/realms_esterad.webp",
    "imgThumb": "assets/cards/thumb/realms_esterad.webp",
    "imgFull": "assets/cards/full/realms_esterad.webp",
    "faction": "realms",
    "expansion": "base",
    "basePower": 10,
    "allowedRows": [
      "close"
    ],
    "isHero": true,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/realms_esterad.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "34": {
    "id": 34,
    "nameZh": "約翰・納塔利斯",
    "nameEn": "John Natalis",
    "deck": "realms",
    "type": "unit",
    "row": "close",
    "strength": 10,
    "hero": true,
    "abilities": [],
    "img": "assets/cards/thumb/realms_natalis.webp",
    "imgThumb": "assets/cards/thumb/realms_natalis.webp",
    "imgFull": "assets/cards/full/realms_natalis.webp",
    "faction": "realms",
    "expansion": "base",
    "basePower": 10,
    "allowedRows": [
      "close"
    ],
    "isHero": true,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/realms_natalis.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "39": {
    "id": 39,
    "nameZh": "菲麗芭・艾哈特",
    "nameEn": "Philippa Eilhart",
    "deck": "realms",
    "type": "unit",
    "row": "ranged",
    "strength": 10,
    "hero": true,
    "abilities": [],
    "img": "assets/cards/thumb/realms_philippa.webp",
    "imgThumb": "assets/cards/thumb/realms_philippa.webp",
    "imgFull": "assets/cards/full/realms_philippa.webp",
    "faction": "realms",
    "expansion": "base",
    "basePower": 10,
    "allowedRows": [
      "ranged"
    ],
    "isHero": true,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/realms_philippa.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "41": {
    "id": 41,
    "nameZh": "史坦尼斯王子",
    "nameEn": "Prince Stennis",
    "deck": "realms",
    "type": "unit",
    "row": "close",
    "strength": 5,
    "hero": false,
    "abilities": [
      "spy"
    ],
    "img": "assets/cards/thumb/realms_stennis.webp",
    "imgThumb": "assets/cards/thumb/realms_stennis.webp",
    "imgFull": "assets/cards/full/realms_stennis.webp",
    "faction": "realms",
    "expansion": "base",
    "basePower": 5,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/realms_stennis.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "45": {
    "id": 45,
    "nameZh": "攻城塔",
    "nameEn": "Siege Tower",
    "deck": "realms",
    "type": "unit",
    "row": "siege",
    "strength": 6,
    "hero": false,
    "abilities": [],
    "img": "assets/cards/thumb/realms_siege_tower.webp",
    "imgThumb": "assets/cards/thumb/realms_siege_tower.webp",
    "imgFull": "assets/cards/full/realms_siege_tower.webp",
    "faction": "realms",
    "expansion": "base",
    "basePower": 6,
    "allowedRows": [
      "siege"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/realms_siege_tower.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "47": {
    "id": 47,
    "nameZh": "西吉斯蒙德・迪科斯徹",
    "nameEn": "Sigismund Dijkstra",
    "deck": "realms",
    "type": "unit",
    "row": "close",
    "strength": 4,
    "hero": false,
    "abilities": [
      "spy"
    ],
    "img": "assets/cards/thumb/realms_dijkstra.webp",
    "imgThumb": "assets/cards/thumb/realms_dijkstra.webp",
    "imgFull": "assets/cards/full/realms_dijkstra.webp",
    "faction": "realms",
    "expansion": "base",
    "basePower": 4,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/realms_dijkstra.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "49": {
    "id": 49,
    "nameZh": "薩勒",
    "nameEn": "Thaler",
    "deck": "realms",
    "type": "unit",
    "row": "siege",
    "strength": 1,
    "hero": false,
    "abilities": [
      "spy"
    ],
    "img": "assets/cards/thumb/realms_thaler.webp",
    "imgThumb": "assets/cards/thumb/realms_thaler.webp",
    "imgFull": "assets/cards/full/realms_thaler.webp",
    "faction": "realms",
    "expansion": "base",
    "basePower": 1,
    "allowedRows": [
      "siege"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/realms_thaler.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "51": {
    "id": 51,
    "nameZh": "弗農・羅契",
    "nameEn": "Vernon Roche",
    "deck": "realms",
    "type": "unit",
    "row": "close",
    "strength": 10,
    "hero": true,
    "abilities": [],
    "img": "assets/cards/thumb/realms_vernon.webp",
    "imgThumb": "assets/cards/thumb/realms_vernon.webp",
    "imgFull": "assets/cards/full/realms_vernon.webp",
    "faction": "realms",
    "expansion": "base",
    "basePower": 10,
    "allowedRows": [
      "close"
    ],
    "isHero": true,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/realms_vernon.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "54": {
    "id": 54,
    "nameZh": "巨型投石機",
    "nameEn": "Trebuchet",
    "deck": "realms",
    "type": "unit",
    "row": "siege",
    "strength": 6,
    "hero": false,
    "abilities": [],
    "img": "assets/cards/thumb/realms_trebuchet.webp",
    "imgThumb": "assets/cards/thumb/realms_trebuchet.webp",
    "imgFull": "assets/cards/full/realms_trebuchet.webp",
    "faction": "realms",
    "expansion": "base",
    "basePower": 6,
    "allowedRows": [
      "siege"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/realms_trebuchet.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "variantGroup": "trebuchet",
    "variantGroupMax": 2
  },
  "55": {
    "id": 55,
    "nameZh": "巨型投石機",
    "nameEn": "Trebuchet",
    "deck": "realms",
    "type": "unit",
    "row": "siege",
    "strength": 6,
    "hero": false,
    "abilities": [],
    "img": "assets/cards/thumb/realms_trebuchet_1.webp",
    "imgThumb": "assets/cards/thumb/realms_trebuchet_1.webp",
    "imgFull": "assets/cards/full/realms_trebuchet_1.webp",
    "faction": "realms",
    "expansion": "base",
    "basePower": 6,
    "allowedRows": [
      "siege"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/realms_trebuchet_1.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "variantGroup": "trebuchet",
    "variantGroupMax": 2
  },
  "59": {
    "id": 59,
    "nameZh": "恩希爾・無情者",
    "nameEn": "Emhyr var Emreis - The Relentless",
    "deck": "nilfgaard",
    "type": "leader",
    "row": "leader",
    "strength": 0,
    "hero": false,
    "abilities": [
      "emhyr_relentless"
    ],
    "img": "assets/cards/thumb/nilfgaard_emhyr_gold.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_emhyr_gold.webp",
    "imgFull": "assets/cards/full/nilfgaard_emhyr_gold.webp",
    "faction": "nilfgaard",
    "expansion": "base",
    "basePower": 0,
    "allowedRows": [],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": false,
    "imagePath": "assets/cards/full/nilfgaard_emhyr_gold.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "63": {
    "id": 63,
    "nameZh": "黑步兵弓箭手",
    "nameEn": "Black Infantry Archer",
    "deck": "nilfgaard",
    "type": "unit",
    "row": "ranged",
    "strength": 10,
    "hero": false,
    "abilities": [],
    "img": "assets/cards/thumb/nilfgaard_black_archer.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_black_archer.webp",
    "imgFull": "assets/cards/full/nilfgaard_black_archer.webp",
    "faction": "nilfgaard",
    "expansion": "base",
    "basePower": 10,
    "allowedRows": [
      "ranged"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/nilfgaard_black_archer.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "variantGroup": "black_infantry_archer",
    "variantGroupMax": 2
  },
  "64": {
    "id": 64,
    "nameZh": "黑步兵弓箭手",
    "nameEn": "Black Infantry Archer",
    "deck": "nilfgaard",
    "type": "unit",
    "row": "ranged",
    "strength": 10,
    "hero": false,
    "abilities": [],
    "img": "assets/cards/thumb/nilfgaard_black_archer_1.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_black_archer_1.webp",
    "imgFull": "assets/cards/full/nilfgaard_black_archer_1.webp",
    "faction": "nilfgaard",
    "expansion": "base",
    "basePower": 10,
    "allowedRows": [
      "ranged"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/nilfgaard_black_archer_1.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "variantGroup": "black_infantry_archer",
    "variantGroupMax": 2
  },
  "67": {
    "id": 67,
    "nameZh": "艾托利亞輔助弓手",
    "nameEn": "Etolian Auxiliary Archers",
    "deck": "nilfgaard",
    "type": "unit",
    "row": "ranged",
    "strength": 1,
    "hero": false,
    "abilities": [
      "medic"
    ],
    "img": "assets/cards/thumb/nilfgaard_archer_support.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_archer_support.webp",
    "imgFull": "assets/cards/full/nilfgaard_archer_support.webp",
    "faction": "nilfgaard",
    "expansion": "base",
    "basePower": 1,
    "allowedRows": [
      "ranged"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/nilfgaard_archer_support.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "variantGroup": "etolian_auxiliary_archers",
    "variantGroupMax": 2
  },
  "68": {
    "id": 68,
    "nameZh": "艾托利亞輔助弓手",
    "nameEn": "Etolian Auxiliary Archers",
    "deck": "nilfgaard",
    "type": "unit",
    "row": "ranged",
    "strength": 1,
    "hero": false,
    "abilities": [
      "medic"
    ],
    "img": "assets/cards/thumb/nilfgaard_archer_support_1.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_archer_support_1.webp",
    "imgFull": "assets/cards/full/nilfgaard_archer_support_1.webp",
    "faction": "nilfgaard",
    "expansion": "base",
    "basePower": 1,
    "allowedRows": [
      "ranged"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/nilfgaard_archer_support_1.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "variantGroup": "etolian_auxiliary_archers",
    "variantGroupMax": 2
  },
  "70": {
    "id": 70,
    "nameZh": "重型瑟瑞卡尼亞火蠍弩",
    "nameEn": "Heavy Zerrikanian Fire Scorpion",
    "deck": "nilfgaard",
    "type": "unit",
    "row": "siege",
    "strength": 10,
    "hero": false,
    "abilities": [],
    "img": "assets/cards/thumb/nilfgaard_heavy_zerri.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_heavy_zerri.webp",
    "imgFull": "assets/cards/full/nilfgaard_heavy_zerri.webp",
    "faction": "nilfgaard",
    "expansion": "base",
    "basePower": 10,
    "allowedRows": [
      "siege"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/nilfgaard_heavy_zerri.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "71": {
    "id": 71,
    "nameZh": "帝國旅衛隊",
    "nameEn": "Impera Brigade Guard",
    "deck": "nilfgaard",
    "type": "unit",
    "row": "close",
    "strength": 3,
    "hero": false,
    "abilities": [
      "bond"
    ],
    "bondGroup": "impera_brigade",
    "img": "assets/cards/thumb/nilfgaard_imperal_brigade.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_imperal_brigade.webp",
    "imgFull": "assets/cards/full/nilfgaard_imperal_brigade.webp",
    "faction": "nilfgaard",
    "expansion": "base",
    "basePower": 3,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 4,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/nilfgaard_imperal_brigade.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "73": {
    "id": 73,
    "nameZh": "門諾・寇赫倫",
    "nameEn": "Menno Coehoorn",
    "deck": "nilfgaard",
    "type": "unit",
    "row": "close",
    "strength": 10,
    "hero": true,
    "abilities": [
      "medic"
    ],
    "img": "assets/cards/thumb/nilfgaard_menno.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_menno.webp",
    "imgFull": "assets/cards/full/nilfgaard_menno.webp",
    "faction": "nilfgaard",
    "expansion": "base",
    "basePower": 10,
    "allowedRows": [
      "close"
    ],
    "isHero": true,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/nilfgaard_menno.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "75": {
    "id": 75,
    "nameZh": "莫爾凡・符里斯",
    "nameEn": "Morvran Voorhis",
    "deck": "nilfgaard",
    "type": "unit",
    "row": "siege",
    "strength": 10,
    "hero": true,
    "abilities": [],
    "img": "assets/cards/thumb/nilfgaard_moorvran.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_moorvran.webp",
    "imgFull": "assets/cards/full/nilfgaard_moorvran.webp",
    "faction": "nilfgaard",
    "expansion": "base",
    "basePower": 10,
    "allowedRows": [
      "siege"
    ],
    "isHero": true,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/nilfgaard_moorvran.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "81": {
    "id": 81,
    "nameZh": "希拉德・費茲－奧斯特倫",
    "nameEn": "Shilard Fitz-Oesterlen",
    "deck": "nilfgaard",
    "type": "unit",
    "row": "close",
    "strength": 7,
    "hero": false,
    "abilities": [
      "spy"
    ],
    "img": "assets/cards/thumb/nilfgaard_shilard.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_shilard.webp",
    "imgFull": "assets/cards/full/nilfgaard_shilard.webp",
    "faction": "nilfgaard",
    "expansion": "base",
    "basePower": 7,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/nilfgaard_shilard.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "83": {
    "id": 83,
    "nameZh": "攻城技師",
    "nameEn": "Siege Technician",
    "deck": "nilfgaard",
    "type": "unit",
    "row": "siege",
    "strength": 0,
    "hero": false,
    "abilities": [
      "medic"
    ],
    "img": "assets/cards/thumb/nilfgaard_siege_support.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_siege_support.webp",
    "imgFull": "assets/cards/full/nilfgaard_siege_support.webp",
    "faction": "nilfgaard",
    "expansion": "base",
    "basePower": 0,
    "allowedRows": [
      "siege"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/nilfgaard_siege_support.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "84": {
    "id": 84,
    "nameZh": "史蒂芬・史凱倫",
    "nameEn": "Stefan Skellen",
    "deck": "nilfgaard",
    "type": "unit",
    "row": "close",
    "strength": 9,
    "hero": false,
    "abilities": [
      "spy"
    ],
    "img": "assets/cards/thumb/nilfgaard_stefan.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_stefan.webp",
    "imgFull": "assets/cards/full/nilfgaard_stefan.webp",
    "faction": "nilfgaard",
    "expansion": "base",
    "basePower": 9,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/nilfgaard_stefan.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "88": {
    "id": 88,
    "nameZh": "瓦提爾・德・李道克斯",
    "nameEn": "Vattier de Rideaux",
    "deck": "nilfgaard",
    "type": "unit",
    "row": "close",
    "strength": 4,
    "hero": false,
    "abilities": [
      "spy"
    ],
    "img": "assets/cards/thumb/nilfgaard_vattier.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_vattier.webp",
    "imgFull": "assets/cards/full/nilfgaard_vattier.webp",
    "faction": "nilfgaard",
    "expansion": "base",
    "basePower": 4,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/nilfgaard_vattier.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "90": {
    "id": 90,
    "nameZh": "年輕特使",
    "nameEn": "Young Emissary",
    "deck": "nilfgaard",
    "type": "unit",
    "row": "close",
    "strength": 5,
    "hero": false,
    "abilities": [
      "bond"
    ],
    "bondGroup": "young_emissary",
    "img": "assets/cards/thumb/nilfgaard_young_emissary.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_young_emissary.webp",
    "imgFull": "assets/cards/full/nilfgaard_young_emissary.webp",
    "faction": "nilfgaard",
    "expansion": "base",
    "basePower": 5,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/nilfgaard_young_emissary.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "variantGroup": "young_emissary",
    "variantGroupMax": 2
  },
  "91": {
    "id": 91,
    "nameZh": "年輕特使",
    "nameEn": "Young Emissary",
    "deck": "nilfgaard",
    "type": "unit",
    "row": "close",
    "strength": 5,
    "hero": false,
    "abilities": [
      "bond"
    ],
    "bondGroup": "young_emissary",
    "img": "assets/cards/thumb/nilfgaard_young_emissary_1.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_young_emissary_1.webp",
    "imgFull": "assets/cards/full/nilfgaard_young_emissary_1.webp",
    "faction": "nilfgaard",
    "expansion": "base",
    "basePower": 5,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/nilfgaard_young_emissary_1.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "variantGroup": "young_emissary",
    "variantGroupMax": 2
  },
  "93": {
    "id": 93,
    "nameZh": "艾瑞汀・狂獵指揮官",
    "nameEn": "Eredin - Commander of the Red Riders",
    "deck": "monsters",
    "type": "leader",
    "row": "leader",
    "strength": 0,
    "hero": false,
    "abilities": [
      "eredin_commander"
    ],
    "img": "assets/cards/thumb/monsters_eredin_silver.webp",
    "imgThumb": "assets/cards/thumb/monsters_eredin_silver.webp",
    "imgFull": "assets/cards/full/monsters_eredin_silver.webp",
    "faction": "monsters",
    "expansion": "base",
    "basePower": 0,
    "allowedRows": [],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": false,
    "imagePath": "assets/cards/full/monsters_eredin_silver.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "98": {
    "id": 98,
    "nameZh": "蟹蜘蛛",
    "nameEn": "Arachas",
    "deck": "monsters",
    "type": "unit",
    "row": "close",
    "strength": 4,
    "hero": false,
    "abilities": [
      "muster"
    ],
    "musterTag": "arachas",
    "musterTarget": "arachas",
    "img": "assets/cards/thumb/monsters_arachas.webp",
    "imgThumb": "assets/cards/thumb/monsters_arachas.webp",
    "imgFull": "assets/cards/full/monsters_arachas.webp",
    "faction": "monsters",
    "expansion": "base",
    "basePower": 4,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": "arachas",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/monsters_arachas.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "variantGroup": "arachas",
    "variantGroupMax": 3
  },
  "99": {
    "id": 99,
    "nameZh": "蟹蜘蛛",
    "nameEn": "Arachas",
    "deck": "monsters",
    "type": "unit",
    "row": "close",
    "strength": 4,
    "hero": false,
    "abilities": [
      "muster"
    ],
    "musterTag": "arachas",
    "musterTarget": "arachas",
    "img": "assets/cards/thumb/monsters_arachas_1.webp",
    "imgThumb": "assets/cards/thumb/monsters_arachas_1.webp",
    "imgFull": "assets/cards/full/monsters_arachas_1.webp",
    "faction": "monsters",
    "expansion": "base",
    "basePower": 4,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": "arachas",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/monsters_arachas_1.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "variantGroup": "arachas",
    "variantGroupMax": 3
  },
  "100": {
    "id": 100,
    "nameZh": "蟹蜘蛛",
    "nameEn": "Arachas",
    "deck": "monsters",
    "type": "unit",
    "row": "close",
    "strength": 4,
    "hero": false,
    "abilities": [
      "muster"
    ],
    "musterTag": "arachas",
    "musterTarget": "arachas",
    "img": "assets/cards/thumb/monsters_arachas_2.webp",
    "imgThumb": "assets/cards/thumb/monsters_arachas_2.webp",
    "imgFull": "assets/cards/full/monsters_arachas_2.webp",
    "faction": "monsters",
    "expansion": "base",
    "basePower": 4,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": "arachas",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/monsters_arachas_2.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "variantGroup": "arachas",
    "variantGroupMax": 3
  },
  "101": {
    "id": 101,
    "nameZh": "蟹蜘蛛巨獸",
    "nameEn": "Arachas - Behemoth",
    "deck": "monsters",
    "type": "unit",
    "row": "siege",
    "strength": 6,
    "hero": false,
    "abilities": [
      "muster"
    ],
    "musterTarget": "arachas",
    "img": "assets/cards/thumb/monsters_arachas_behemoth.webp",
    "noteZh": "打出時召喚牌庫與手牌中所有「蟹蜘蛛」至近戰列。",
    "imgThumb": "assets/cards/thumb/monsters_arachas_behemoth.webp",
    "imgFull": "assets/cards/full/monsters_arachas_behemoth.webp",
    "faction": "monsters",
    "expansion": "base",
    "basePower": 6,
    "allowedRows": [
      "siege"
    ],
    "isHero": false,
    "abilityDescription": "打出時召喚牌庫與手牌中所有「蟹蜘蛛」至近戰列。",
    "maxCopies": 1,
    "summonGroup": "arachas",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/monsters_arachas_behemoth.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "102": {
    "id": 102,
    "nameZh": "屍嬰",
    "nameEn": "Botchling",
    "deck": "monsters",
    "type": "unit",
    "row": "close",
    "strength": 4,
    "hero": false,
    "abilities": [],
    "img": "assets/cards/thumb/monsters_poroniec.webp",
    "imgThumb": "assets/cards/thumb/monsters_poroniec.webp",
    "imgFull": "assets/cards/full/monsters_poroniec.webp",
    "faction": "monsters",
    "expansion": "base",
    "basePower": 4,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/monsters_poroniec.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "105": {
    "id": 105,
    "nameZh": "老巫嫗：煮婆",
    "nameEn": "Crone - Brewess",
    "deck": "monsters",
    "type": "unit",
    "row": "close",
    "strength": 6,
    "hero": false,
    "abilities": [
      "muster"
    ],
    "musterTag": "crone",
    "musterTarget": "crone",
    "img": "assets/cards/thumb/monsters_witch_velen.webp",
    "imgThumb": "assets/cards/thumb/monsters_witch_velen.webp",
    "imgFull": "assets/cards/full/monsters_witch_velen.webp",
    "faction": "monsters",
    "expansion": "base",
    "basePower": 6,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": "crone",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/monsters_witch_velen.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "106": {
    "id": 106,
    "nameZh": "老巫嫗：織婆",
    "nameEn": "Crone - Weavess",
    "deck": "monsters",
    "type": "unit",
    "row": "close",
    "strength": 6,
    "hero": false,
    "abilities": [
      "muster"
    ],
    "musterTag": "crone",
    "musterTarget": "crone",
    "img": "assets/cards/thumb/monsters_witch_velen_1.webp",
    "imgThumb": "assets/cards/thumb/monsters_witch_velen_1.webp",
    "imgFull": "assets/cards/full/monsters_witch_velen_1.webp",
    "faction": "monsters",
    "expansion": "base",
    "basePower": 6,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": "crone",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/monsters_witch_velen_1.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "107": {
    "id": 107,
    "nameZh": "老巫嫗：呢喃婆",
    "nameEn": "Crone - Whispess",
    "deck": "monsters",
    "type": "unit",
    "row": "close",
    "strength": 6,
    "hero": false,
    "abilities": [
      "muster"
    ],
    "musterTag": "crone",
    "musterTarget": "crone",
    "img": "assets/cards/thumb/monsters_witch_velen_2.webp",
    "imgThumb": "assets/cards/thumb/monsters_witch_velen_2.webp",
    "imgFull": "assets/cards/full/monsters_witch_velen_2.webp",
    "faction": "monsters",
    "expansion": "base",
    "basePower": 6,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": "crone",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/monsters_witch_velen_2.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "124": {
    "id": 124,
    "nameZh": "伊勒瑞斯",
    "nameEn": "Imlerith",
    "deck": "monsters",
    "type": "unit",
    "row": "close",
    "strength": 10,
    "hero": true,
    "abilities": [],
    "img": "assets/cards/thumb/monsters_imlerith.webp",
    "imgThumb": "assets/cards/thumb/monsters_imlerith.webp",
    "imgFull": "assets/cards/full/monsters_imlerith.webp",
    "faction": "monsters",
    "expansion": "base",
    "basePower": 10,
    "allowedRows": [
      "close"
    ],
    "isHero": true,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/monsters_imlerith.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "125": {
    "id": 125,
    "nameZh": "巨章魚怪",
    "nameEn": "Kayran",
    "deck": "monsters",
    "type": "unit",
    "row": "agile",
    "strength": 8,
    "hero": true,
    "abilities": [
      "morale",
      "agile"
    ],
    "img": "assets/cards/thumb/monsters_kayran.webp",
    "imgThumb": "assets/cards/thumb/monsters_kayran.webp",
    "imgFull": "assets/cards/full/monsters_kayran.webp",
    "faction": "monsters",
    "expansion": "base",
    "basePower": 8,
    "allowedRows": [
      "close",
      "ranged"
    ],
    "isHero": true,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/monsters_kayran.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "127": {
    "id": 127,
    "nameZh": "孽鬼",
    "nameEn": "Nekker",
    "deck": "monsters",
    "type": "unit",
    "row": "close",
    "strength": 2,
    "hero": false,
    "abilities": [
      "muster"
    ],
    "musterTag": "nekker",
    "musterTarget": "nekker",
    "img": "assets/cards/thumb/monsters_nekker.webp",
    "imgThumb": "assets/cards/thumb/monsters_nekker.webp",
    "imgFull": "assets/cards/full/monsters_nekker.webp",
    "faction": "monsters",
    "expansion": "base",
    "basePower": 2,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": "nekker",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/monsters_nekker.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "variantGroup": "nekker",
    "variantGroupMax": 3
  },
  "128": {
    "id": 128,
    "nameZh": "孽鬼",
    "nameEn": "Nekker",
    "deck": "monsters",
    "type": "unit",
    "row": "close",
    "strength": 2,
    "hero": false,
    "abilities": [
      "muster"
    ],
    "musterTag": "nekker",
    "musterTarget": "nekker",
    "img": "assets/cards/thumb/monsters_nekker_1.webp",
    "imgThumb": "assets/cards/thumb/monsters_nekker_1.webp",
    "imgFull": "assets/cards/full/monsters_nekker_1.webp",
    "faction": "monsters",
    "expansion": "base",
    "basePower": 2,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": "nekker",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/monsters_nekker_1.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "variantGroup": "nekker",
    "variantGroupMax": 3
  },
  "129": {
    "id": 129,
    "nameZh": "孽鬼",
    "nameEn": "Nekker",
    "deck": "monsters",
    "type": "unit",
    "row": "close",
    "strength": 2,
    "hero": false,
    "abilities": [
      "muster"
    ],
    "musterTag": "nekker",
    "musterTarget": "nekker",
    "img": "assets/cards/thumb/monsters_nekker_2.webp",
    "imgThumb": "assets/cards/thumb/monsters_nekker_2.webp",
    "imgFull": "assets/cards/full/monsters_nekker_2.webp",
    "faction": "monsters",
    "expansion": "base",
    "basePower": 2,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": "nekker",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/monsters_nekker_2.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "variantGroup": "nekker",
    "variantGroupMax": 3
  },
  "131": {
    "id": 131,
    "nameZh": "吸血鬼：布魯克薩",
    "nameEn": "Vampire - Bruxa",
    "deck": "monsters",
    "type": "unit",
    "row": "close",
    "strength": 4,
    "hero": false,
    "abilities": [
      "muster"
    ],
    "musterTag": "vampire",
    "musterTarget": "vampire",
    "img": "assets/cards/thumb/monsters_bruxa.webp",
    "imgThumb": "assets/cards/thumb/monsters_bruxa.webp",
    "imgFull": "assets/cards/full/monsters_bruxa.webp",
    "faction": "monsters",
    "expansion": "base",
    "basePower": 4,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": "vampire",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/monsters_bruxa.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "132": {
    "id": 132,
    "nameZh": "吸血鬼：血魔",
    "nameEn": "Vampire - Ekimmara",
    "deck": "monsters",
    "type": "unit",
    "row": "close",
    "strength": 4,
    "hero": false,
    "abilities": [
      "muster"
    ],
    "musterTag": "vampire",
    "musterTarget": "vampire",
    "img": "assets/cards/thumb/monsters_ekkima.webp",
    "imgThumb": "assets/cards/thumb/monsters_ekkima.webp",
    "imgFull": "assets/cards/full/monsters_ekkima.webp",
    "faction": "monsters",
    "expansion": "base",
    "basePower": 4,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": "vampire",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/monsters_ekkima.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "133": {
    "id": 133,
    "nameZh": "吸血鬼：蝠翼魔",
    "nameEn": "Vampire - Fleder",
    "deck": "monsters",
    "type": "unit",
    "row": "close",
    "strength": 4,
    "hero": false,
    "abilities": [
      "muster"
    ],
    "musterTag": "vampire",
    "musterTarget": "vampire",
    "img": "assets/cards/thumb/monsters_fleder.webp",
    "imgThumb": "assets/cards/thumb/monsters_fleder.webp",
    "imgFull": "assets/cards/full/monsters_fleder.webp",
    "faction": "monsters",
    "expansion": "base",
    "basePower": 4,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": "vampire",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/monsters_fleder.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "134": {
    "id": 134,
    "nameZh": "吸血鬼：加爾凱因",
    "nameEn": "Vampire - Garkain",
    "deck": "monsters",
    "type": "unit",
    "row": "close",
    "strength": 4,
    "hero": false,
    "abilities": [
      "muster"
    ],
    "musterTag": "vampire",
    "musterTarget": "vampire",
    "img": "assets/cards/thumb/monsters_garkain.webp",
    "imgThumb": "assets/cards/thumb/monsters_garkain.webp",
    "imgFull": "assets/cards/full/monsters_garkain.webp",
    "faction": "monsters",
    "expansion": "base",
    "basePower": 4,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": "vampire",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/monsters_garkain.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "135": {
    "id": 135,
    "nameZh": "吸血鬼：卡塔坎",
    "nameEn": "Vampire - Katakan",
    "deck": "monsters",
    "type": "unit",
    "row": "close",
    "strength": 5,
    "hero": false,
    "abilities": [
      "muster"
    ],
    "musterTag": "vampire",
    "musterTarget": "vampire",
    "img": "assets/cards/thumb/monsters_katakan.webp",
    "imgThumb": "assets/cards/thumb/monsters_katakan.webp",
    "imgFull": "assets/cards/full/monsters_katakan.webp",
    "faction": "monsters",
    "expansion": "base",
    "basePower": 5,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": "vampire",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/monsters_katakan.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "138": {
    "id": 138,
    "nameZh": "巨蟾王子",
    "nameEn": "Toad",
    "deck": "monsters",
    "type": "unit",
    "row": "ranged",
    "strength": 7,
    "hero": false,
    "abilities": [
      "scorch_r"
    ],
    "img": "assets/cards/thumb/monsters_toad.webp",
    "imgThumb": "assets/cards/thumb/monsters_toad.webp",
    "imgFull": "assets/cards/full/monsters_toad.webp",
    "faction": "monsters",
    "expansion": "hos",
    "basePower": 7,
    "allowedRows": [
      "ranged"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/monsters_toad.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "143": {
    "id": 143,
    "nameZh": "法蘭西絲卡・艾恩・希迪的希望",
    "nameEn": "Francesca Findabair - Hope of the Aen Seidhe",
    "deck": "scoiatael",
    "type": "leader",
    "row": "leader",
    "strength": 0,
    "hero": false,
    "abilities": [
      "francesca_hope"
    ],
    "img": "assets/cards/thumb/scoiatael_francesca_hope_of_the_aen_seidhe.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_francesca_hope_of_the_aen_seidhe.webp",
    "imgFull": "assets/cards/full/scoiatael_francesca_hope_of_the_aen_seidhe.webp",
    "faction": "scoiatael",
    "expansion": "hos",
    "basePower": 0,
    "allowedRows": [],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": false,
    "imagePath": "assets/cards/full/scoiatael_francesca_hope_of_the_aen_seidhe.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "148": {
    "id": 148,
    "nameZh": "多爾・布雷坦納斥候",
    "nameEn": "Dol Blathanna Scout",
    "deck": "scoiatael",
    "type": "unit",
    "row": "agile",
    "strength": 6,
    "hero": false,
    "abilities": [
      "agile"
    ],
    "img": "assets/cards/thumb/scoiatael_dol_infantry.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_dol_infantry.webp",
    "imgFull": "assets/cards/full/scoiatael_dol_infantry.webp",
    "faction": "scoiatael",
    "expansion": "base",
    "basePower": 6,
    "allowedRows": [
      "close",
      "ranged"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/scoiatael_dol_infantry.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "variantGroup": "dol_blathanna_scout",
    "variantGroupMax": 3
  },
  "149": {
    "id": 149,
    "nameZh": "多爾・布雷坦納斥候",
    "nameEn": "Dol Blathanna Scout",
    "deck": "scoiatael",
    "type": "unit",
    "row": "agile",
    "strength": 6,
    "hero": false,
    "abilities": [
      "agile"
    ],
    "img": "assets/cards/thumb/scoiatael_dol_infantry_1.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_dol_infantry_1.webp",
    "imgFull": "assets/cards/full/scoiatael_dol_infantry_1.webp",
    "faction": "scoiatael",
    "expansion": "base",
    "basePower": 6,
    "allowedRows": [
      "close",
      "ranged"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/scoiatael_dol_infantry_1.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "variantGroup": "dol_blathanna_scout",
    "variantGroupMax": 3
  },
  "150": {
    "id": 150,
    "nameZh": "多爾・布雷坦納斥候",
    "nameEn": "Dol Blathanna Scout",
    "deck": "scoiatael",
    "type": "unit",
    "row": "agile",
    "strength": 6,
    "hero": false,
    "abilities": [
      "agile"
    ],
    "img": "assets/cards/thumb/scoiatael_dol_infantry_2.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_dol_infantry_2.webp",
    "imgFull": "assets/cards/full/scoiatael_dol_infantry_2.webp",
    "faction": "scoiatael",
    "expansion": "base",
    "basePower": 6,
    "allowedRows": [
      "close",
      "ranged"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/scoiatael_dol_infantry_2.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "variantGroup": "dol_blathanna_scout",
    "variantGroupMax": 3
  },
  "158": {
    "id": 158,
    "nameZh": "菲拉凡德雷",
    "nameEn": "Filavandrel aen Fidhail",
    "deck": "scoiatael",
    "type": "unit",
    "row": "agile",
    "strength": 6,
    "hero": false,
    "abilities": [
      "agile"
    ],
    "img": "assets/cards/thumb/scoiatael_filavandrel.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_filavandrel.webp",
    "imgFull": "assets/cards/full/scoiatael_filavandrel.webp",
    "faction": "scoiatael",
    "expansion": "base",
    "basePower": 6,
    "allowedRows": [
      "close",
      "ranged"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/scoiatael_filavandrel.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "159": {
    "id": 159,
    "nameZh": "哈維卡治療師",
    "nameEn": "Havekar Healer",
    "deck": "scoiatael",
    "type": "unit",
    "row": "ranged",
    "strength": 0,
    "hero": false,
    "abilities": [
      "medic"
    ],
    "img": "assets/cards/thumb/scoiatael_havekar_nurse.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_havekar_nurse.webp",
    "imgFull": "assets/cards/full/scoiatael_havekar_nurse.webp",
    "faction": "scoiatael",
    "expansion": "base",
    "basePower": 0,
    "allowedRows": [
      "ranged"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 2,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/scoiatael_havekar_nurse.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "variantGroup": "havekar_healer",
    "variantGroupMax": 3
  },
  "160": {
    "id": 160,
    "nameZh": "哈維卡治療師",
    "nameEn": "Havekar Healer",
    "deck": "scoiatael",
    "type": "unit",
    "row": "ranged",
    "strength": 0,
    "hero": false,
    "abilities": [
      "medic"
    ],
    "img": "assets/cards/thumb/scoiatael_havekar_nurse_1.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_havekar_nurse_1.webp",
    "imgFull": "assets/cards/full/scoiatael_havekar_nurse_1.webp",
    "faction": "scoiatael",
    "expansion": "base",
    "basePower": 0,
    "allowedRows": [
      "ranged"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/scoiatael_havekar_nurse_1.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "variantGroup": "havekar_healer",
    "variantGroupMax": 3
  },
  "162": {
    "id": 162,
    "nameZh": "哈維卡走私者",
    "nameEn": "Havekar Smuggler",
    "deck": "scoiatael",
    "type": "unit",
    "row": "close",
    "strength": 5,
    "hero": false,
    "abilities": [
      "muster"
    ],
    "musterTag": "havekar_smuggler",
    "musterTarget": "havekar_smuggler",
    "img": "assets/cards/thumb/scoiatael_havekar_support.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_havekar_support.webp",
    "imgFull": "assets/cards/full/scoiatael_havekar_support.webp",
    "faction": "scoiatael",
    "expansion": "base",
    "basePower": 5,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": "havekar_smuggler",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/scoiatael_havekar_support.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "variantGroup": "havekar_smuggler",
    "variantGroupMax": 3
  },
  "163": {
    "id": 163,
    "nameZh": "哈維卡走私者",
    "nameEn": "Havekar Smuggler",
    "deck": "scoiatael",
    "type": "unit",
    "row": "close",
    "strength": 5,
    "hero": false,
    "abilities": [
      "muster"
    ],
    "musterTag": "havekar_smuggler",
    "musterTarget": "havekar_smuggler",
    "img": "assets/cards/thumb/scoiatael_havekar_support_1.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_havekar_support_1.webp",
    "imgFull": "assets/cards/full/scoiatael_havekar_support_1.webp",
    "faction": "scoiatael",
    "expansion": "base",
    "basePower": 5,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": "havekar_smuggler",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/scoiatael_havekar_support_1.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "variantGroup": "havekar_smuggler",
    "variantGroupMax": 3
  },
  "164": {
    "id": 164,
    "nameZh": "哈維卡走私者",
    "nameEn": "Havekar Smuggler",
    "deck": "scoiatael",
    "type": "unit",
    "row": "close",
    "strength": 5,
    "hero": false,
    "abilities": [
      "muster"
    ],
    "musterTag": "havekar_smuggler",
    "musterTarget": "havekar_smuggler",
    "img": "assets/cards/thumb/scoiatael_havekar_support_2.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_havekar_support_2.webp",
    "imgFull": "assets/cards/full/scoiatael_havekar_support_2.webp",
    "faction": "scoiatael",
    "expansion": "base",
    "basePower": 5,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": "havekar_smuggler",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/scoiatael_havekar_support_2.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "variantGroup": "havekar_smuggler",
    "variantGroupMax": 3
  },
  "167": {
    "id": 167,
    "nameZh": "伊森格林",
    "nameEn": "Isengrim Faoiltiarna",
    "deck": "scoiatael",
    "type": "unit",
    "row": "close",
    "strength": 10,
    "hero": true,
    "abilities": [
      "morale"
    ],
    "img": "assets/cards/thumb/scoiatael_isengrim.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_isengrim.webp",
    "imgFull": "assets/cards/full/scoiatael_isengrim.webp",
    "faction": "scoiatael",
    "expansion": "base",
    "basePower": 10,
    "allowedRows": [
      "close"
    ],
    "isHero": true,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/scoiatael_isengrim.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "173": {
    "id": 173,
    "nameZh": "米爾瓦",
    "nameEn": "Milva",
    "deck": "scoiatael",
    "type": "unit",
    "row": "ranged",
    "strength": 10,
    "hero": false,
    "abilities": [
      "morale"
    ],
    "img": "assets/cards/thumb/scoiatael_milva.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_milva.webp",
    "imgFull": "assets/cards/full/scoiatael_milva.webp",
    "faction": "scoiatael",
    "expansion": "base",
    "basePower": 10,
    "allowedRows": [
      "ranged"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/scoiatael_milva.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "213": {
    "id": 213,
    "nameZh": "席魯",
    "nameEn": "Schirru",
    "deck": "scoiatael",
    "type": "unit",
    "row": "siege",
    "strength": 8,
    "hero": false,
    "abilities": [
      "scorch_s"
    ],
    "img": "assets/cards/thumb/scoiatael_schirru.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_schirru.webp",
    "imgFull": "assets/cards/full/scoiatael_schirru.webp",
    "faction": "scoiatael",
    "expansion": "hos",
    "basePower": 8,
    "allowedRows": [
      "siege"
    ],
    "isHero": false,
    "abilityDescription": "",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/scoiatael_schirru.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "214": {
    "id": 214,
    "nameZh": "蘿蔔",
    "nameEn": "Roach",
    "deck": "neutral",
    "type": "unit",
    "row": "close",
    "strength": 3,
    "hero": false,
    "abilities": [],
    "musterTag": "roach",
    "img": "assets/cards/thumb/neutral_roach.webp",
    "noteZh": "當打出「傑洛特」或「希里」時，會自動從牌庫或手牌集結到近戰列。",
    "imgThumb": "assets/cards/thumb/neutral_roach.webp",
    "imgFull": "assets/cards/full/neutral_roach.webp",
    "faction": "neutral",
    "expansion": "base",
    "basePower": 3,
    "allowedRows": [
      "close"
    ],
    "isHero": false,
    "abilityDescription": "當打出「傑洛特」或「希里」時，會自動從牌庫或手牌集結到近戰列。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "imagePath": "assets/cards/full/neutral_roach.webp",
    "artSource": "v2.5.4-existing",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "301": {
    "id": 301,
    "nameZh": "維瑟米爾",
    "nameEn": "Vesemir",
    "faction": "neutral",
    "deck": "neutral",
    "expansion": "base",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 6,
    "basePower": 6,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "凱爾莫罕最年長的狩魔獵人導師，穩定可靠的 6 戰力近戰中立單位。",
    "abilityDescription": "凱爾莫罕最年長的狩魔獵人導師，穩定可靠的 6 戰力近戰中立單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/neutral_301_vesemir.webp",
    "imgThumb": "assets/cards/thumb/neutral_301_vesemir.webp",
    "imgFull": "assets/cards/full/neutral_301_vesemir.webp",
    "imagePath": "assets/cards/full/neutral_301_vesemir.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "302": {
    "id": 302,
    "nameZh": "卓爾坦・齊瓦",
    "nameEn": "Zoltan Chivay",
    "faction": "neutral",
    "deck": "neutral",
    "expansion": "base",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 5,
    "basePower": 5,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "傑洛特忠實的矮人戰友，5 戰力中立近戰單位。",
    "abilityDescription": "傑洛特忠實的矮人戰友，5 戰力中立近戰單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/neutral_302_zoltan_chivay.webp",
    "imgThumb": "assets/cards/thumb/neutral_302_zoltan_chivay.webp",
    "imgFull": "assets/cards/full/neutral_302_zoltan_chivay.webp",
    "imagePath": "assets/cards/full/neutral_302_zoltan_chivay.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "303": {
    "id": 303,
    "nameZh": "艾米爾・雷吉斯",
    "nameEn": "Emiel Regis Rohellec Terzieff",
    "faction": "neutral",
    "deck": "neutral",
    "expansion": "base",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 5,
    "basePower": 5,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "博學而優雅的高等吸血鬼，5 戰力中立近戰單位。",
    "abilityDescription": "博學而優雅的高等吸血鬼，5 戰力中立近戰單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/neutral_303_emiel_regis_rohellec_terzieff.webp",
    "imgThumb": "assets/cards/thumb/neutral_303_emiel_regis_rohellec_terzieff.webp",
    "imgFull": "assets/cards/full/neutral_303_emiel_regis_rohellec_terzieff.webp",
    "imagePath": "assets/cards/full/neutral_303_emiel_regis_rohellec_terzieff.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "304": {
    "id": 304,
    "nameZh": "史凱利傑風暴",
    "nameEn": "Skellige Storm",
    "faction": "neutral",
    "deck": "weather",
    "expansion": "baw",
    "type": "weather",
    "row": "weather",
    "allowedRows": [],
    "strength": 0,
    "basePower": 0,
    "hero": false,
    "isHero": false,
    "abilities": [
      "skellige_storm"
    ],
    "noteZh": "血與酒擴充天氣牌：同時將雙方「遠程列」與「攻城列」所有非英雄單位基礎戰力降至 1，可被晴空萬里清除。",
    "abilityDescription": "血與酒擴充天氣牌：同時將雙方「遠程列」與「攻城列」所有非英雄單位基礎戰力降至 1，可被晴空萬里清除。",
    "maxCopies": 3,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/neutral_304_skellige_storm.webp",
    "imgThumb": "assets/cards/thumb/neutral_304_skellige_storm.webp",
    "imgFull": "assets/cards/full/neutral_304_skellige_storm.webp",
    "imagePath": "assets/cards/full/neutral_304_skellige_storm.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "weatherType": "storm"
  },
  "310": {
    "id": 310,
    "nameZh": "薇絲",
    "nameEn": "Ves",
    "faction": "realms",
    "deck": "realms",
    "expansion": "base",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 5,
    "basePower": 5,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "藍衣鐵衛副指揮官，5 戰力近戰單位。",
    "abilityDescription": "藍衣鐵衛副指揮官，5 戰力近戰單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/realms_310_ves.webp",
    "imgThumb": "assets/cards/thumb/realms_310_ves.webp",
    "imgFull": "assets/cards/full/realms_310_ves.webp",
    "imagePath": "assets/cards/full/realms_310_ves.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "311": {
    "id": 311,
    "nameZh": "齊格菲・德內斯勒",
    "nameEn": "Siegfried of Denesle",
    "faction": "realms",
    "deck": "realms",
    "expansion": "base",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 5,
    "basePower": 5,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "烈焰薔薇騎士團騎士，5 戰力近戰單位。",
    "abilityDescription": "烈焰薔薇騎士團騎士，5 戰力近戰單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/realms_311_siegfried_of_denesle.webp",
    "imgThumb": "assets/cards/thumb/realms_311_siegfried_of_denesle.webp",
    "imgFull": "assets/cards/full/realms_311_siegfried_of_denesle.webp",
    "imagePath": "assets/cards/full/realms_311_siegfried_of_denesle.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "312": {
    "id": 312,
    "nameZh": "亞爾潘・齊格林",
    "nameEn": "Yarpen Zigrin",
    "faction": "realms",
    "deck": "realms",
    "expansion": "base",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 2,
    "basePower": 2,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "矮人傭兵隊長，2 戰力近戰單位。",
    "abilityDescription": "矮人傭兵隊長，2 戰力近戰單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/realms_312_yarpen_zigrin.webp",
    "imgThumb": "assets/cards/thumb/realms_312_yarpen_zigrin.webp",
    "imgFull": "assets/cards/full/realms_312_yarpen_zigrin.webp",
    "imagePath": "assets/cards/full/realms_312_yarpen_zigrin.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "313": {
    "id": 313,
    "nameZh": "凱拉・梅茲",
    "nameEn": "Keira Metz",
    "faction": "realms",
    "deck": "realms",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 5,
    "basePower": 5,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "女術士集會所成員，5 戰力遠程單位。",
    "abilityDescription": "女術士集會所成員，5 戰力遠程單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/realms_313_keira_metz.webp",
    "imgThumb": "assets/cards/thumb/realms_313_keira_metz.webp",
    "imgFull": "assets/cards/full/realms_313_keira_metz.webp",
    "imagePath": "assets/cards/full/realms_313_keira_metz.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "314": {
    "id": 314,
    "nameZh": "席兒・德・坦沙維爾",
    "nameEn": "Síle de Tansarville",
    "faction": "realms",
    "deck": "realms",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 5,
    "basePower": 5,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "科維爾女術士，5 戰力遠程單位。",
    "abilityDescription": "科維爾女術士，5 戰力遠程單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/realms_314_síle_de_tansarville.webp",
    "imgThumb": "assets/cards/thumb/realms_314_síle_de_tansarville.webp",
    "imgFull": "assets/cards/full/realms_314_síle_de_tansarville.webp",
    "imagePath": "assets/cards/full/realms_314_síle_de_tansarville.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "315": {
    "id": 315,
    "nameZh": "薩賓娜・葛里維希格",
    "nameEn": "Sabrina Glevissig",
    "faction": "realms",
    "deck": "realms",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 4,
    "basePower": 4,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "科德溫女術士，4 戰力遠程單位。",
    "abilityDescription": "科德溫女術士，4 戰力遠程單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/realms_315_sabrina_glevissig.webp",
    "imgThumb": "assets/cards/thumb/realms_315_sabrina_glevissig.webp",
    "imgFull": "assets/cards/full/realms_315_sabrina_glevissig.webp",
    "imagePath": "assets/cards/full/realms_315_sabrina_glevissig.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "316": {
    "id": 316,
    "nameZh": "謝爾頓・斯卡格斯",
    "nameEn": "Sheldon Skaggs",
    "faction": "realms",
    "deck": "realms",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 4,
    "basePower": 4,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "矮人老兵，4 戰力遠程單位。",
    "abilityDescription": "矮人老兵，4 戰力遠程單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/realms_316_sheldon_skaggs.webp",
    "imgThumb": "assets/cards/thumb/realms_316_sheldon_skaggs.webp",
    "imgFull": "assets/cards/full/realms_316_sheldon_skaggs.webp",
    "imagePath": "assets/cards/full/realms_316_sheldon_skaggs.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "317": {
    "id": 317,
    "nameZh": "戴斯摩",
    "nameEn": "Dethmold",
    "faction": "realms",
    "deck": "realms",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 6,
    "basePower": 6,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "科德溫宮廷法師，6 戰力遠程單位。",
    "abilityDescription": "科德溫宮廷法師，6 戰力遠程單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/realms_317_dethmold.webp",
    "imgThumb": "assets/cards/thumb/realms_317_dethmold.webp",
    "imgFull": "assets/cards/full/realms_317_dethmold.webp",
    "imagePath": "assets/cards/full/realms_317_dethmold.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "318": {
    "id": 318,
    "nameZh": "可憐的步兵",
    "nameEn": "Poor Fucking Infantry",
    "faction": "realms",
    "deck": "realms",
    "expansion": "base",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 1,
    "basePower": 1,
    "hero": false,
    "isHero": false,
    "abilities": [
      "bond"
    ],
    "noteZh": "緊密連結：最多可編入 4 張，同列多張在場時戰力倍增。",
    "abilityDescription": "緊密連結：最多可編入 4 張，同列多張在場時戰力倍增。",
    "maxCopies": 4,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/realms_318_poor_fucking_infantry.webp",
    "imgThumb": "assets/cards/thumb/realms_318_poor_fucking_infantry.webp",
    "imgFull": "assets/cards/full/realms_318_poor_fucking_infantry.webp",
    "imagePath": "assets/cards/full/realms_318_poor_fucking_infantry.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "bondGroup": "poor_infantry"
  },
  "319": {
    "id": 319,
    "nameZh": "瑞達尼亞步兵",
    "nameEn": "Redanian Foot Soldier",
    "faction": "realms",
    "deck": "realms",
    "expansion": "base",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 1,
    "basePower": 1,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "瑞達尼亞常備步兵，1 戰力近戰單位（最多 2 張）。",
    "abilityDescription": "瑞達尼亞常備步兵，1 戰力近戰單位（最多 2 張）。",
    "maxCopies": 2,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/realms_319_redanian_foot_soldier.webp",
    "imgThumb": "assets/cards/thumb/realms_319_redanian_foot_soldier.webp",
    "imgFull": "assets/cards/full/realms_319_redanian_foot_soldier.webp",
    "imagePath": "assets/cards/full/realms_319_redanian_foot_soldier.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "320": {
    "id": 320,
    "nameZh": "科德溫攻城專家",
    "nameEn": "Kaedweni Siege Expert",
    "faction": "realms",
    "deck": "realms",
    "expansion": "base",
    "type": "unit",
    "row": "siege",
    "allowedRows": [
      "siege"
    ],
    "strength": 1,
    "basePower": 1,
    "hero": false,
    "isHero": false,
    "abilities": [
      "morale"
    ],
    "noteZh": "士氣提升：為同列其他所有攻城單位 +1 戰力（最多 3 張）。",
    "abilityDescription": "士氣提升：為同列其他所有攻城單位 +1 戰力（最多 3 張）。",
    "maxCopies": 3,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/realms_320_kaedweni_siege_expert.webp",
    "imgThumb": "assets/cards/thumb/realms_320_kaedweni_siege_expert.webp",
    "imgFull": "assets/cards/full/realms_320_kaedweni_siege_expert.webp",
    "imagePath": "assets/cards/full/realms_320_kaedweni_siege_expert.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "321": {
    "id": 321,
    "nameZh": "弗爾泰斯特・泰莫利亞國王",
    "nameEn": "Foltest: King of Temeria",
    "faction": "realms",
    "deck": "realms",
    "expansion": "base",
    "type": "leader",
    "row": "leader",
    "allowedRows": [],
    "strength": 0,
    "basePower": 0,
    "hero": false,
    "isHero": false,
    "abilities": [
      "foltest_king"
    ],
    "noteZh": "主動領袖：從你的牌庫中找出一張「蔽日濃霧」並立即打出。",
    "abilityDescription": "主動領袖：從你的牌庫中找出一張「蔽日濃霧」並立即打出。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": false,
    "img": "assets/cards/thumb/realms_321_foltest__king_of_temeria.webp",
    "imgThumb": "assets/cards/thumb/realms_321_foltest__king_of_temeria.webp",
    "imgFull": "assets/cards/full/realms_321_foltest__king_of_temeria.webp",
    "imagePath": "assets/cards/full/realms_321_foltest__king_of_temeria.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "leaderAbility": "pickFog",
    "isPassive": false
  },
  "322": {
    "id": 322,
    "nameZh": "弗爾泰斯特・北方領袖",
    "nameEn": "Foltest: Lord Commander of the North",
    "faction": "realms",
    "deck": "realms",
    "expansion": "base",
    "type": "leader",
    "row": "leader",
    "allowedRows": [],
    "strength": 0,
    "basePower": 0,
    "hero": false,
    "isHero": false,
    "abilities": [
      "foltest_lord"
    ],
    "noteZh": "主動領袖：立即清除場上所有惡劣天氣效果（等同晴空萬里）。",
    "abilityDescription": "主動領袖：立即清除場上所有惡劣天氣效果（等同晴空萬里）。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": false,
    "img": "assets/cards/thumb/realms_322_foltest__lord_commander_of_the_north.webp",
    "imgThumb": "assets/cards/thumb/realms_322_foltest__lord_commander_of_the_north.webp",
    "imgFull": "assets/cards/full/realms_322_foltest__lord_commander_of_the_north.webp",
    "imagePath": "assets/cards/full/realms_322_foltest__lord_commander_of_the_north.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "leaderAbility": "clearWeather",
    "isPassive": false
  },
  "323": {
    "id": 323,
    "nameZh": "弗爾泰斯特・鋼鐵鍛造",
    "nameEn": "Foltest: The Steel-Forged",
    "faction": "realms",
    "deck": "realms",
    "expansion": "base",
    "type": "leader",
    "row": "leader",
    "allowedRows": [],
    "strength": 0,
    "basePower": 0,
    "hero": false,
    "isHero": false,
    "abilities": [
      "foltest_steelforged"
    ],
    "noteZh": "主動領袖：若對手攻城列總戰力 ≥ 10，摧毀對手攻城列最強的非英雄單位。",
    "abilityDescription": "主動領袖：若對手攻城列總戰力 ≥ 10，摧毀對手攻城列最強的非英雄單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": false,
    "img": "assets/cards/thumb/realms_323_foltest__the_steel_forged.webp",
    "imgThumb": "assets/cards/thumb/realms_323_foltest__the_steel_forged.webp",
    "imgFull": "assets/cards/full/realms_323_foltest__the_steel_forged.webp",
    "imagePath": "assets/cards/full/realms_323_foltest__the_steel_forged.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "leaderAbility": "siegeScorch",
    "isPassive": false
  },
  "324": {
    "id": 324,
    "nameZh": "弗爾泰斯特・梅德爾之子",
    "nameEn": "Foltest: Son of Medell",
    "faction": "realms",
    "deck": "realms",
    "expansion": "hos",
    "type": "leader",
    "row": "leader",
    "allowedRows": [],
    "strength": 0,
    "basePower": 0,
    "hero": false,
    "isHero": false,
    "abilities": [
      "foltest_medell"
    ],
    "noteZh": "主動領袖（石之心）：若對手遠程列總戰力 ≥ 10，摧毀對手遠程列最強的非英雄單位。",
    "abilityDescription": "主動領袖（石之心）：若對手遠程列總戰力 ≥ 10，摧毀對手遠程列最強的非英雄單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": false,
    "img": "assets/cards/thumb/realms_324_foltest__son_of_medell.webp",
    "imgThumb": "assets/cards/thumb/realms_324_foltest__son_of_medell.webp",
    "imgFull": "assets/cards/full/realms_324_foltest__son_of_medell.webp",
    "imagePath": "assets/cards/full/realms_324_foltest__son_of_medell.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "leaderAbility": "rangedScorch",
    "isPassive": false
  },
  "330": {
    "id": 330,
    "nameZh": "古雷特的雷索",
    "nameEn": "Letho of Gulet",
    "faction": "nilfgaard",
    "deck": "nilfgaard",
    "expansion": "base",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 10,
    "basePower": 10,
    "hero": true,
    "isHero": true,
    "abilities": [],
    "noteZh": "蝮蛇學派弑君者，10 戰力近戰英雄，免疫天氣與灼燒。",
    "abilityDescription": "蝮蛇學派弑君者，10 戰力近戰英雄，免疫天氣與灼燒。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/nilfgaard_330_letho_of_gulet.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_330_letho_of_gulet.webp",
    "imgFull": "assets/cards/full/nilfgaard_330_letho_of_gulet.webp",
    "imagePath": "assets/cards/full/nilfgaard_330_letho_of_gulet.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "331": {
    "id": 331,
    "nameZh": "提博爾・艾格布拉赫特",
    "nameEn": "Tibor Eggebracht",
    "faction": "nilfgaard",
    "deck": "nilfgaard",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 10,
    "basePower": 10,
    "hero": true,
    "isHero": true,
    "abilities": [],
    "noteZh": "阿爾巴師團名將，10 戰力遠程英雄。",
    "abilityDescription": "阿爾巴師團名將，10 戰力遠程英雄。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/nilfgaard_331_tibor_eggebracht.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_331_tibor_eggebracht.webp",
    "imgFull": "assets/cards/full/nilfgaard_331_tibor_eggebracht.webp",
    "imagePath": "assets/cards/full/nilfgaard_331_tibor_eggebracht.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "332": {
    "id": 332,
    "nameZh": "阿爾布里希",
    "nameEn": "Albrich",
    "faction": "nilfgaard",
    "deck": "nilfgaard",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 2,
    "basePower": 2,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "帝國法師，2 戰力遠程單位。",
    "abilityDescription": "帝國法師，2 戰力遠程單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/nilfgaard_332_albrich.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_332_albrich.webp",
    "imgFull": "assets/cards/full/nilfgaard_332_albrich.webp",
    "imagePath": "assets/cards/full/nilfgaard_332_albrich.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "333": {
    "id": 333,
    "nameZh": "阿希蕾・阿納興",
    "nameEn": "Assire var Anahid",
    "faction": "nilfgaard",
    "deck": "nilfgaard",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 6,
    "basePower": 6,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "尼弗迦德女術士，6 戰力遠程單位。",
    "abilityDescription": "尼弗迦德女術士，6 戰力遠程單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/nilfgaard_333_assire_var_anahid.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_333_assire_var_anahid.webp",
    "imgFull": "assets/cards/full/nilfgaard_333_assire_var_anahid.webp",
    "imagePath": "assets/cards/full/nilfgaard_333_assire_var_anahid.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "334": {
    "id": 334,
    "nameZh": "辛西亞",
    "nameEn": "Cynthia",
    "faction": "nilfgaard",
    "deck": "nilfgaard",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 4,
    "basePower": 4,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "帝國女術士學徒，4 戰力遠程單位。",
    "abilityDescription": "帝國女術士學徒，4 戰力遠程單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/nilfgaard_334_cynthia.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_334_cynthia.webp",
    "imgFull": "assets/cards/full/nilfgaard_334_cynthia.webp",
    "imagePath": "assets/cards/full/nilfgaard_334_cynthia.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "335": {
    "id": 335,
    "nameZh": "芙琳吉拉・薇歌",
    "nameEn": "Fringilla Vigo",
    "faction": "nilfgaard",
    "deck": "nilfgaard",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 6,
    "basePower": 6,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "陶森特與帝國名門女術士，6 戰力遠程單位。",
    "abilityDescription": "陶森特與帝國名門女術士，6 戰力遠程單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/nilfgaard_335_fringilla_vigo.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_335_fringilla_vigo.webp",
    "imgFull": "assets/cards/full/nilfgaard_335_fringilla_vigo.webp",
    "imagePath": "assets/cards/full/nilfgaard_335_fringilla_vigo.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "336": {
    "id": 336,
    "nameZh": "莫特森",
    "nameEn": "Morteisen",
    "faction": "nilfgaard",
    "deck": "nilfgaard",
    "expansion": "base",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 3,
    "basePower": 3,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "帝國騎兵軍官，3 戰力近戰單位。",
    "abilityDescription": "帝國騎兵軍官，3 戰力近戰單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/nilfgaard_336_morteisen.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_336_morteisen.webp",
    "imgFull": "assets/cards/full/nilfgaard_336_morteisen.webp",
    "imagePath": "assets/cards/full/nilfgaard_336_morteisen.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "337": {
    "id": 337,
    "nameZh": "雷恩法恩",
    "nameEn": "Rainfarn",
    "faction": "nilfgaard",
    "deck": "nilfgaard",
    "expansion": "base",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 4,
    "basePower": 4,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "阿特雷騎士，4 戰力近戰單位。",
    "abilityDescription": "阿特雷騎士，4 戰力近戰單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/nilfgaard_337_rainfarn.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_337_rainfarn.webp",
    "imgFull": "assets/cards/full/nilfgaard_337_rainfarn.webp",
    "imagePath": "assets/cards/full/nilfgaard_337_rainfarn.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "338": {
    "id": 338,
    "nameZh": "雷努阿德・馬特森",
    "nameEn": "Renuald aep Matsen",
    "faction": "nilfgaard",
    "deck": "nilfgaard",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 5,
    "basePower": 5,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "帝國軍官，5 戰力遠程單位。",
    "abilityDescription": "帝國軍官，5 戰力遠程單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/nilfgaard_338_renuald_aep_matsen.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_338_renuald_aep_matsen.webp",
    "imgFull": "assets/cards/full/nilfgaard_338_renuald_aep_matsen.webp",
    "imagePath": "assets/cards/full/nilfgaard_338_renuald_aep_matsen.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "339": {
    "id": 339,
    "nameZh": "腐爛投石機",
    "nameEn": "Rotten Mangonel",
    "faction": "nilfgaard",
    "deck": "nilfgaard",
    "expansion": "base",
    "type": "unit",
    "row": "siege",
    "allowedRows": [
      "siege"
    ],
    "strength": 3,
    "basePower": 3,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "攻城投石器，3 戰力攻城單位。",
    "abilityDescription": "攻城投石器，3 戰力攻城單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/nilfgaard_339_rotten_mangonel.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_339_rotten_mangonel.webp",
    "imgFull": "assets/cards/full/nilfgaard_339_rotten_mangonel.webp",
    "imagePath": "assets/cards/full/nilfgaard_339_rotten_mangonel.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "340": {
    "id": 340,
    "nameZh": "斯維爾斯",
    "nameEn": "Sweers",
    "faction": "nilfgaard",
    "deck": "nilfgaard",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 2,
    "basePower": 2,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "帝國審訊官，2 戰力遠程單位。",
    "abilityDescription": "帝國審訊官，2 戰力遠程單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/nilfgaard_340_sweers.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_340_sweers.webp",
    "imgFull": "assets/cards/full/nilfgaard_340_sweers.webp",
    "imagePath": "assets/cards/full/nilfgaard_340_sweers.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "341": {
    "id": 341,
    "nameZh": "范赫瑪",
    "nameEn": "Vanhemar",
    "faction": "nilfgaard",
    "deck": "nilfgaard",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 4,
    "basePower": 4,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "帝國戰鬥法師，4 戰力遠程單位。",
    "abilityDescription": "帝國戰鬥法師，4 戰力遠程單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/nilfgaard_341_vanhemar.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_341_vanhemar.webp",
    "imgFull": "assets/cards/full/nilfgaard_341_vanhemar.webp",
    "imagePath": "assets/cards/full/nilfgaard_341_vanhemar.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "342": {
    "id": 342,
    "nameZh": "弗里姆德",
    "nameEn": "Vreemde",
    "faction": "nilfgaard",
    "deck": "nilfgaard",
    "expansion": "base",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 2,
    "basePower": 2,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "帝國前線指揮官，2 戰力近戰單位。",
    "abilityDescription": "帝國前線指揮官，2 戰力近戰單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/nilfgaard_342_vreemde.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_342_vreemde.webp",
    "imgFull": "assets/cards/full/nilfgaard_342_vreemde.webp",
    "imagePath": "assets/cards/full/nilfgaard_342_vreemde.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "343": {
    "id": 343,
    "nameZh": "卡希爾",
    "nameEn": "Cahir Mawr Dyffryn aep Ceallach",
    "faction": "nilfgaard",
    "deck": "nilfgaard",
    "expansion": "base",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 6,
    "basePower": 6,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "黑翼頭盔騎士，6 戰力近戰單位。",
    "abilityDescription": "黑翼頭盔騎士，6 戰力近戰單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/nilfgaard_343_cahir_mawr_dyffryn_aep_ceallach.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_343_cahir_mawr_dyffryn_aep_ceallach.webp",
    "imgFull": "assets/cards/full/nilfgaard_343_cahir_mawr_dyffryn_aep_ceallach.webp",
    "imagePath": "assets/cards/full/nilfgaard_343_cahir_mawr_dyffryn_aep_ceallach.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "344": {
    "id": 344,
    "nameZh": "普特卡默",
    "nameEn": "Puttkammer",
    "faction": "nilfgaard",
    "deck": "nilfgaard",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 3,
    "basePower": 3,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "帝國弩手軍官，3 戰力遠程單位。",
    "abilityDescription": "帝國弩手軍官，3 戰力遠程單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/nilfgaard_344_puttkammer.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_344_puttkammer.webp",
    "imgFull": "assets/cards/full/nilfgaard_344_puttkammer.webp",
    "imagePath": "assets/cards/full/nilfgaard_344_puttkammer.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "345": {
    "id": 345,
    "nameZh": "瑟瑞卡尼亞火蠍弩",
    "nameEn": "Zerrikanian Fire Scorpion",
    "faction": "nilfgaard",
    "deck": "nilfgaard",
    "expansion": "base",
    "type": "unit",
    "row": "siege",
    "allowedRows": [
      "siege"
    ],
    "strength": 5,
    "basePower": 5,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "帝國火蠍攻城弩，5 戰力攻城單位。",
    "abilityDescription": "帝國火蠍攻城弩，5 戰力攻城單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/nilfgaard_345_zerrikanian_fire_scorpion.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_345_zerrikanian_fire_scorpion.webp",
    "imgFull": "assets/cards/full/nilfgaard_345_zerrikanian_fire_scorpion.webp",
    "imagePath": "assets/cards/full/nilfgaard_345_zerrikanian_fire_scorpion.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "346": {
    "id": 346,
    "nameZh": "那烏西卡騎兵旅",
    "nameEn": "Nausicaa Cavalry Rider",
    "faction": "nilfgaard",
    "deck": "nilfgaard",
    "expansion": "base",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 2,
    "basePower": 2,
    "hero": false,
    "isHero": false,
    "abilities": [
      "bond"
    ],
    "noteZh": "緊密連結：最多可編入 3 張，同列集結時戰力倍增。",
    "abilityDescription": "緊密連結：最多可編入 3 張，同列集結時戰力倍增。",
    "maxCopies": 3,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/nilfgaard_346_nausicaa_cavalry_rider.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_346_nausicaa_cavalry_rider.webp",
    "imgFull": "assets/cards/full/nilfgaard_346_nausicaa_cavalry_rider.webp",
    "imagePath": "assets/cards/full/nilfgaard_346_nausicaa_cavalry_rider.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "bondGroup": "nausicaa_cavalry"
  },
  "347": {
    "id": 347,
    "nameZh": "攻城工程師",
    "nameEn": "Siege Engineer",
    "faction": "nilfgaard",
    "deck": "nilfgaard",
    "expansion": "base",
    "type": "unit",
    "row": "siege",
    "allowedRows": [
      "siege"
    ],
    "strength": 6,
    "basePower": 6,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "尼弗迦德攻城軍工，6 戰力攻城單位。",
    "abilityDescription": "尼弗迦德攻城軍工，6 戰力攻城單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/nilfgaard_347_siege_engineer.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_347_siege_engineer.webp",
    "imgFull": "assets/cards/full/nilfgaard_347_siege_engineer.webp",
    "imagePath": "assets/cards/full/nilfgaard_347_siege_engineer.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "348": {
    "id": 348,
    "nameZh": "恩希爾・帝國陛下",
    "nameEn": "Emhyr var Emreis: His Imperial Majesty",
    "faction": "nilfgaard",
    "deck": "nilfgaard",
    "expansion": "base",
    "type": "leader",
    "row": "leader",
    "allowedRows": [],
    "strength": 0,
    "basePower": 0,
    "hero": false,
    "isHero": false,
    "abilities": [
      "emhyr_majesty"
    ],
    "noteZh": "主動領袖：從你的牌庫中找出一張「傾盆大雨」並立即打出。",
    "abilityDescription": "主動領袖：從你的牌庫中找出一張「傾盆大雨」並立即打出。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": false,
    "img": "assets/cards/thumb/nilfgaard_348_emhyr_var_emreis__his_imperial_majes.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_348_emhyr_var_emreis__his_imperial_majes.webp",
    "imgFull": "assets/cards/full/nilfgaard_348_emhyr_var_emreis__his_imperial_majes.webp",
    "imagePath": "assets/cards/full/nilfgaard_348_emhyr_var_emreis__his_imperial_majes.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "leaderAbility": "pickRain",
    "isPassive": false
  },
  "349": {
    "id": 349,
    "nameZh": "恩希爾・尼弗迦德皇帝",
    "nameEn": "Emhyr var Emreis: Emperor of Nilfgaard",
    "faction": "nilfgaard",
    "deck": "nilfgaard",
    "expansion": "base",
    "type": "leader",
    "row": "leader",
    "allowedRows": [],
    "strength": 0,
    "basePower": 0,
    "hero": false,
    "isHero": false,
    "abilities": [
      "emhyr_emperor"
    ],
    "noteZh": "主動領袖：檢視對手手牌中隨機 3 張卡牌。",
    "abilityDescription": "主動領袖：檢視對手手牌中隨機 3 張卡牌。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": false,
    "img": "assets/cards/thumb/nilfgaard_349_emhyr_var_emreis__emperor_of_nilfgaa.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_349_emhyr_var_emreis__emperor_of_nilfgaa.webp",
    "imgFull": "assets/cards/full/nilfgaard_349_emhyr_var_emreis__emperor_of_nilfgaa.webp",
    "imagePath": "assets/cards/full/nilfgaard_349_emhyr_var_emreis__emperor_of_nilfgaa.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "leaderAbility": "view3",
    "isPassive": false
  },
  "350": {
    "id": 350,
    "nameZh": "恩希爾・白色火焰",
    "nameEn": "Emhyr var Emreis: The White Flame",
    "faction": "nilfgaard",
    "deck": "nilfgaard",
    "expansion": "base",
    "type": "leader",
    "row": "leader",
    "allowedRows": [],
    "strength": 0,
    "basePower": 0,
    "hero": false,
    "isHero": false,
    "abilities": [
      "emhyr_white_flame"
    ],
    "noteZh": "被動領袖：整場對決中使對手的領袖能力失效（包含主動與被動領袖）。",
    "abilityDescription": "被動領袖：整場對決中使對手的領袖能力失效（包含主動與被動領袖）。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": false,
    "img": "assets/cards/thumb/nilfgaard_350_emhyr_var_emreis__the_white_flame.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_350_emhyr_var_emreis__the_white_flame.webp",
    "imgFull": "assets/cards/full/nilfgaard_350_emhyr_var_emreis__the_white_flame.webp",
    "imagePath": "assets/cards/full/nilfgaard_350_emhyr_var_emreis__the_white_flame.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "leaderAbility": "counterLeader",
    "isPassive": true
  },
  "351": {
    "id": 351,
    "nameZh": "恩希爾・北方入侵者",
    "nameEn": "Emhyr var Emreis: Invader of the North",
    "faction": "nilfgaard",
    "deck": "nilfgaard",
    "expansion": "hos",
    "type": "leader",
    "row": "leader",
    "allowedRows": [],
    "strength": 0,
    "basePower": 0,
    "hero": false,
    "isHero": false,
    "abilities": [
      "emhyr_invader"
    ],
    "noteZh": "被動領袖（石之心）：雙方所有醫護復活能力改為隨機從墓地復活一個合法單位。",
    "abilityDescription": "被動領袖（石之心）：雙方所有醫護復活能力改為隨機從墓地復活一個合法單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": false,
    "img": "assets/cards/thumb/nilfgaard_351_emhyr_var_emreis__invader_of_the_nor.webp",
    "imgThumb": "assets/cards/thumb/nilfgaard_351_emhyr_var_emreis__invader_of_the_nor.webp",
    "imgFull": "assets/cards/full/nilfgaard_351_emhyr_var_emreis__invader_of_the_nor.webp",
    "imagePath": "assets/cards/full/nilfgaard_351_emhyr_var_emreis__invader_of_the_nor.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "leaderAbility": "randomRestore",
    "isPassive": true
  },
  "360": {
    "id": 360,
    "nameZh": "戰靈",
    "nameEn": "Draug",
    "faction": "monsters",
    "deck": "monsters",
    "expansion": "base",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 10,
    "basePower": 10,
    "hero": true,
    "isHero": true,
    "abilities": [],
    "noteZh": "戰場怨靈匯聚而成的鐵甲巨魔，10 戰力近戰英雄。",
    "abilityDescription": "戰場怨靈匯聚而成的鐵甲巨魔，10 戰力近戰英雄。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/monsters_360_draug.webp",
    "imgThumb": "assets/cards/thumb/monsters_360_draug.webp",
    "imgFull": "assets/cards/full/monsters_360_draug.webp",
    "imagePath": "assets/cards/full/monsters_360_draug.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "361": {
    "id": 361,
    "nameZh": "鹿首精",
    "nameEn": "Leshen",
    "faction": "monsters",
    "deck": "monsters",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 10,
    "basePower": 10,
    "hero": true,
    "isHero": true,
    "abilities": [],
    "noteZh": "古老森林守護魔物，10 戰力遠程英雄。",
    "abilityDescription": "古老森林守護魔物，10 戰力遠程英雄。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/monsters_361_leshen.webp",
    "imgThumb": "assets/cards/thumb/monsters_361_leshen.webp",
    "imgFull": "assets/cards/full/monsters_361_leshen.webp",
    "imagePath": "assets/cards/full/monsters_361_leshen.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "362": {
    "id": 362,
    "nameZh": "叉尾龍",
    "nameEn": "Forktail",
    "faction": "monsters",
    "deck": "monsters",
    "expansion": "base",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 5,
    "basePower": 5,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "兇猛龍族怪獸，5 戰力近戰單位。",
    "abilityDescription": "兇猛龍族怪獸，5 戰力近戰單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/monsters_362_forktail.webp",
    "imgThumb": "assets/cards/thumb/monsters_362_forktail.webp",
    "imgFull": "assets/cards/full/monsters_362_forktail.webp",
    "imagePath": "assets/cards/full/monsters_362_forktail.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "363": {
    "id": 363,
    "nameZh": "土元素",
    "nameEn": "Earth Elemental",
    "faction": "monsters",
    "deck": "monsters",
    "expansion": "base",
    "type": "unit",
    "row": "siege",
    "allowedRows": [
      "siege"
    ],
    "strength": 6,
    "basePower": 6,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "巨岩構築的元素魔像，6 戰力攻城單位。",
    "abilityDescription": "巨岩構築的元素魔像，6 戰力攻城單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/monsters_363_earth_elemental.webp",
    "imgThumb": "assets/cards/thumb/monsters_363_earth_elemental.webp",
    "imgFull": "assets/cards/full/monsters_363_earth_elemental.webp",
    "imagePath": "assets/cards/full/monsters_363_earth_elemental.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "364": {
    "id": 364,
    "nameZh": "惡魔",
    "nameEn": "Fiend",
    "faction": "monsters",
    "deck": "monsters",
    "expansion": "base",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 6,
    "basePower": 6,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "三眼巨角魔物，6 戰力近戰單位。",
    "abilityDescription": "三眼巨角魔物，6 戰力近戰單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/monsters_364_fiend.webp",
    "imgThumb": "assets/cards/thumb/monsters_364_fiend.webp",
    "imgFull": "assets/cards/full/monsters_364_fiend.webp",
    "imagePath": "assets/cards/full/monsters_364_fiend.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "365": {
    "id": 365,
    "nameZh": "瘟疫妖女",
    "nameEn": "Plague Maiden",
    "faction": "monsters",
    "deck": "monsters",
    "expansion": "base",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 5,
    "basePower": 5,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "費克島的瘟疫怨靈，5 戰力近戰單位。",
    "abilityDescription": "費克島的瘟疫怨靈，5 戰力近戰單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/monsters_365_plague_maiden.webp",
    "imgThumb": "assets/cards/thumb/monsters_365_plague_maiden.webp",
    "imgFull": "assets/cards/full/monsters_365_plague_maiden.webp",
    "imagePath": "assets/cards/full/monsters_365_plague_maiden.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "366": {
    "id": 366,
    "nameZh": "獅鷲獸",
    "nameEn": "Griffin",
    "faction": "monsters",
    "deck": "monsters",
    "expansion": "base",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 5,
    "basePower": 5,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "白果園天空霸主，5 戰力近戰單位。",
    "abilityDescription": "白果園天空霸主，5 戰力近戰單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/monsters_366_griffin.webp",
    "imgThumb": "assets/cards/thumb/monsters_366_griffin.webp",
    "imgFull": "assets/cards/full/monsters_366_griffin.webp",
    "imagePath": "assets/cards/full/monsters_366_griffin.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "367": {
    "id": 367,
    "nameZh": "狼人",
    "nameEn": "Werewolf",
    "faction": "monsters",
    "deck": "monsters",
    "expansion": "base",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 5,
    "basePower": 5,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "月夜詛咒獸人，5 戰力近戰單位。",
    "abilityDescription": "月夜詛咒獸人，5 戰力近戰單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/monsters_367_werewolf.webp",
    "imgThumb": "assets/cards/thumb/monsters_367_werewolf.webp",
    "imgFull": "assets/cards/full/monsters_367_werewolf.webp",
    "imagePath": "assets/cards/full/monsters_367_werewolf.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "368": {
    "id": 368,
    "nameZh": "畏懼者",
    "nameEn": "Frightener",
    "faction": "monsters",
    "deck": "monsters",
    "expansion": "base",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 5,
    "basePower": 5,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "法師創造的巨型昆蟲魔像，5 戰力近戰單位。",
    "abilityDescription": "法師創造的巨型昆蟲魔像，5 戰力近戰單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/monsters_368_frightener.webp",
    "imgThumb": "assets/cards/thumb/monsters_368_frightener.webp",
    "imgFull": "assets/cards/full/monsters_368_frightener.webp",
    "imagePath": "assets/cards/full/monsters_368_frightener.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "369": {
    "id": 369,
    "nameZh": "寒冰巨人",
    "nameEn": "Ice Giant",
    "faction": "monsters",
    "deck": "monsters",
    "expansion": "base",
    "type": "unit",
    "row": "siege",
    "allowedRows": [
      "siege"
    ],
    "strength": 5,
    "basePower": 5,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "烏德維克島的冰原巨怪，5 戰力攻城單位。",
    "abilityDescription": "烏德維克島的冰原巨怪，5 戰力攻城單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/monsters_369_ice_giant.webp",
    "imgThumb": "assets/cards/thumb/monsters_369_ice_giant.webp",
    "imgFull": "assets/cards/full/monsters_369_ice_giant.webp",
    "imagePath": "assets/cards/full/monsters_369_ice_giant.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "370": {
    "id": 370,
    "nameZh": "安德萊格",
    "nameEn": "Endrega",
    "faction": "monsters",
    "deck": "monsters",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 2,
    "basePower": 2,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "叢林節肢怪獸，2 戰力遠程單位。",
    "abilityDescription": "叢林節肢怪獸，2 戰力遠程單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/monsters_370_endrega.webp",
    "imgThumb": "assets/cards/thumb/monsters_370_endrega.webp",
    "imgFull": "assets/cards/full/monsters_370_endrega.webp",
    "imagePath": "assets/cards/full/monsters_370_endrega.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "371": {
    "id": 371,
    "nameZh": "鷹身女妖",
    "nameEn": "Harpy",
    "faction": "monsters",
    "deck": "monsters",
    "expansion": "base",
    "type": "unit",
    "row": "agile",
    "allowedRows": [
      "close",
      "ranged"
    ],
    "strength": 2,
    "basePower": 2,
    "hero": false,
    "isHero": false,
    "abilities": [
      "agile"
    ],
    "noteZh": "敏捷：可部署於近戰或遠程列（2 戰力）。",
    "abilityDescription": "敏捷：可部署於近戰或遠程列（2 戰力）。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/monsters_371_harpy.webp",
    "imgThumb": "assets/cards/thumb/monsters_371_harpy.webp",
    "imgFull": "assets/cards/full/monsters_371_harpy.webp",
    "imagePath": "assets/cards/full/monsters_371_harpy.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "372": {
    "id": 372,
    "nameZh": "石化雞蛇",
    "nameEn": "Cockatrice",
    "faction": "monsters",
    "deck": "monsters",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 2,
    "basePower": 2,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "劇毒翼獸，2 戰力遠程單位。",
    "abilityDescription": "劇毒翼獸，2 戰力遠程單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/monsters_372_cockatrice.webp",
    "imgThumb": "assets/cards/thumb/monsters_372_cockatrice.webp",
    "imgFull": "assets/cards/full/monsters_372_cockatrice.webp",
    "imagePath": "assets/cards/full/monsters_372_cockatrice.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "373": {
    "id": 373,
    "nameZh": "石像鬼",
    "nameEn": "Gargoyle",
    "faction": "monsters",
    "deck": "monsters",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 2,
    "basePower": 2,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "遺跡守衛魔像，2 戰力遠程單位。",
    "abilityDescription": "遺跡守衛魔像，2 戰力遠程單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/monsters_373_gargoyle.webp",
    "imgThumb": "assets/cards/thumb/monsters_373_gargoyle.webp",
    "imgFull": "assets/cards/full/monsters_373_gargoyle.webp",
    "imagePath": "assets/cards/full/monsters_373_gargoyle.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "374": {
    "id": 374,
    "nameZh": "賽爾伊諾鷹身女妖",
    "nameEn": "Celaeno Harpy",
    "faction": "monsters",
    "deck": "monsters",
    "expansion": "base",
    "type": "unit",
    "row": "agile",
    "allowedRows": [
      "close",
      "ranged"
    ],
    "strength": 2,
    "basePower": 2,
    "hero": false,
    "isHero": false,
    "abilities": [
      "agile"
    ],
    "noteZh": "敏捷：可部署於近戰或遠程列（2 戰力）。",
    "abilityDescription": "敏捷：可部署於近戰或遠程列（2 戰力）。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/monsters_374_celaeno_harpy.webp",
    "imgThumb": "assets/cards/thumb/monsters_374_celaeno_harpy.webp",
    "imgFull": "assets/cards/full/monsters_374_celaeno_harpy.webp",
    "imagePath": "assets/cards/full/monsters_374_celaeno_harpy.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "375": {
    "id": 375,
    "nameZh": "墓穴巫婆",
    "nameEn": "Grave Hag",
    "faction": "monsters",
    "deck": "monsters",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 5,
    "basePower": 5,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "潛伏墓園的嗜屍魔物，5 戰力遠程單位。",
    "abilityDescription": "潛伏墓園的嗜屍魔物，5 戰力遠程單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/monsters_375_grave_hag.webp",
    "imgThumb": "assets/cards/thumb/monsters_375_grave_hag.webp",
    "imgFull": "assets/cards/full/monsters_375_grave_hag.webp",
    "imagePath": "assets/cards/full/monsters_375_grave_hag.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "376": {
    "id": 376,
    "nameZh": "火元素",
    "nameEn": "Fire Elemental",
    "faction": "monsters",
    "deck": "monsters",
    "expansion": "base",
    "type": "unit",
    "row": "siege",
    "allowedRows": [
      "siege"
    ],
    "strength": 6,
    "basePower": 6,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "熾焰元素魔像，6 戰力攻城單位。",
    "abilityDescription": "熾焰元素魔像，6 戰力攻城單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/monsters_376_fire_elemental.webp",
    "imgThumb": "assets/cards/thumb/monsters_376_fire_elemental.webp",
    "imgFull": "assets/cards/full/monsters_376_fire_elemental.webp",
    "imagePath": "assets/cards/full/monsters_376_fire_elemental.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "377": {
    "id": 377,
    "nameZh": "小霧妖",
    "nameEn": "Foglet",
    "faction": "monsters",
    "deck": "monsters",
    "expansion": "base",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 2,
    "basePower": 2,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "潛藏於迷霧中的詭異魔物，2 戰力近戰單位。",
    "abilityDescription": "潛藏於迷霧中的詭異魔物，2 戰力近戰單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/monsters_377_foglet.webp",
    "imgThumb": "assets/cards/thumb/monsters_377_foglet.webp",
    "imgFull": "assets/cards/full/monsters_377_foglet.webp",
    "imagePath": "assets/cards/full/monsters_377_foglet.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "378": {
    "id": 378,
    "nameZh": "翼手龍",
    "nameEn": "Wyvern",
    "faction": "monsters",
    "deck": "monsters",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 2,
    "basePower": 2,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "懸崖築巢的雙足飛龍，2 戰力遠程單位。",
    "abilityDescription": "懸崖築巢的雙足飛龍，2 戰力遠程單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/monsters_378_wyvern.webp",
    "imgThumb": "assets/cards/thumb/monsters_378_wyvern.webp",
    "imgFull": "assets/cards/full/monsters_378_wyvern.webp",
    "imagePath": "assets/cards/full/monsters_378_wyvern.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "379": {
    "id": 379,
    "nameZh": "食屍鬼",
    "nameEn": "Ghoul",
    "faction": "monsters",
    "deck": "monsters",
    "expansion": "base",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 1,
    "basePower": 1,
    "hero": false,
    "isHero": false,
    "abilities": [
      "muster"
    ],
    "noteZh": "集結：打出時從牌庫與手牌召喚所有同名食屍鬼（最多 3 張）。",
    "abilityDescription": "集結：打出時從牌庫與手牌召喚所有同名食屍鬼（最多 3 張）。",
    "maxCopies": 3,
    "summonGroup": "ghoul",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/monsters_379_ghoul.webp",
    "imgThumb": "assets/cards/thumb/monsters_379_ghoul.webp",
    "imgFull": "assets/cards/full/monsters_379_ghoul.webp",
    "imagePath": "assets/cards/full/monsters_379_ghoul.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "musterGroup": "ghoul"
  },
  "380": {
    "id": 380,
    "nameZh": "艾瑞汀・狂獵之王",
    "nameEn": "Eredin: King of the Wild Hunt",
    "faction": "monsters",
    "deck": "monsters",
    "expansion": "base",
    "type": "leader",
    "row": "leader",
    "allowedRows": [],
    "strength": 0,
    "basePower": 0,
    "hero": false,
    "isHero": false,
    "abilities": [
      "eredin_king"
    ],
    "noteZh": "主動領袖：從你的牌庫中任選一張天氣牌並立即打出。",
    "abilityDescription": "主動領袖：從你的牌庫中任選一張天氣牌並立即打出。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": false,
    "img": "assets/cards/thumb/monsters_380_eredin__king_of_the_wild_hunt.webp",
    "imgThumb": "assets/cards/thumb/monsters_380_eredin__king_of_the_wild_hunt.webp",
    "imgFull": "assets/cards/full/monsters_380_eredin__king_of_the_wild_hunt.webp",
    "imagePath": "assets/cards/full/monsters_380_eredin__king_of_the_wild_hunt.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "leaderAbility": "pickWeather",
    "isPassive": false
  },
  "381": {
    "id": 381,
    "nameZh": "艾瑞汀・世界毀滅者",
    "nameEn": "Eredin: Destroyer of Worlds",
    "faction": "monsters",
    "deck": "monsters",
    "expansion": "base",
    "type": "leader",
    "row": "leader",
    "allowedRows": [],
    "strength": 0,
    "basePower": 0,
    "hero": false,
    "isHero": false,
    "abilities": [
      "eredin_destroyer"
    ],
    "noteZh": "主動領袖：從手牌棄掉 2 張牌，並從牌庫中任選 1 張牌加入手牌。",
    "abilityDescription": "主動領袖：從手牌棄掉 2 張牌，並從牌庫中任選 1 張牌加入手牌。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": false,
    "img": "assets/cards/thumb/monsters_381_eredin__destroyer_of_worlds.webp",
    "imgThumb": "assets/cards/thumb/monsters_381_eredin__destroyer_of_worlds.webp",
    "imgFull": "assets/cards/full/monsters_381_eredin__destroyer_of_worlds.webp",
    "imagePath": "assets/cards/full/monsters_381_eredin__destroyer_of_worlds.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "leaderAbility": "discard2Pick1",
    "isPassive": false
  },
  "382": {
    "id": 382,
    "nameZh": "艾瑞汀・死亡使者",
    "nameEn": "Eredin: Bringer of Death",
    "faction": "monsters",
    "deck": "monsters",
    "expansion": "base",
    "type": "leader",
    "row": "leader",
    "allowedRows": [],
    "strength": 0,
    "basePower": 0,
    "hero": false,
    "isHero": false,
    "abilities": [
      "eredin_bringer"
    ],
    "noteZh": "主動領袖：從你的墓地將 1 張非英雄單位牌收回手牌。",
    "abilityDescription": "主動領袖：從你的墓地將 1 張非英雄單位牌收回手牌。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": false,
    "img": "assets/cards/thumb/monsters_382_eredin__bringer_of_death.webp",
    "imgThumb": "assets/cards/thumb/monsters_382_eredin__bringer_of_death.webp",
    "imgFull": "assets/cards/full/monsters_382_eredin__bringer_of_death.webp",
    "imagePath": "assets/cards/full/monsters_382_eredin__bringer_of_death.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "leaderAbility": "restoreToHand",
    "isPassive": false
  },
  "383": {
    "id": 383,
    "nameZh": "艾瑞汀・背叛者",
    "nameEn": "Eredin Bréacc Glas: The Treacherous",
    "faction": "monsters",
    "deck": "monsters",
    "expansion": "hos",
    "type": "leader",
    "row": "leader",
    "allowedRows": [],
    "strength": 0,
    "basePower": 0,
    "hero": false,
    "isHero": false,
    "abilities": [
      "eredin_treacherous"
    ],
    "noteZh": "被動領袖（石之心）：雙方場上所有非英雄間諜牌的基礎戰力加倍。",
    "abilityDescription": "被動領袖（石之心）：雙方場上所有非英雄間諜牌的基礎戰力加倍。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": false,
    "img": "assets/cards/thumb/monsters_383_eredin_bréacc_glas__the_treacherous.webp",
    "imgThumb": "assets/cards/thumb/monsters_383_eredin_bréacc_glas__the_treacherous.webp",
    "imgFull": "assets/cards/full/monsters_383_eredin_bréacc_glas__the_treacherous.webp",
    "imagePath": "assets/cards/full/monsters_383_eredin_bréacc_glas__the_treacherous.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "leaderAbility": "doubleSpy",
    "isPassive": true
  },
  "390": {
    "id": 390,
    "nameZh": "艾思娜",
    "nameEn": "Eithné",
    "faction": "scoiatael",
    "deck": "scoiatael",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 10,
    "basePower": 10,
    "hero": true,
    "isHero": true,
    "abilities": [],
    "noteZh": "布洛克萊昂樹精女王，10 戰力遠程英雄。",
    "abilityDescription": "布洛克萊昂樹精女王，10 戰力遠程英雄。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/scoiatael_390_eithné.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_390_eithné.webp",
    "imgFull": "assets/cards/full/scoiatael_390_eithné.webp",
    "imagePath": "assets/cards/full/scoiatael_390_eithné.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "391": {
    "id": 391,
    "nameZh": "薩琪亞",
    "nameEn": "Saesenthessis",
    "faction": "scoiatael",
    "deck": "scoiatael",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 10,
    "basePower": 10,
    "hero": true,
    "isHero": true,
    "abilities": [],
    "noteZh": "金龍之女與自由邦領袖，10 戰力遠程英雄。",
    "abilityDescription": "金龍之女與自由邦領袖，10 戰力遠程英雄。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/scoiatael_391_saesenthessis.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_391_saesenthessis.webp",
    "imgFull": "assets/cards/full/scoiatael_391_saesenthessis.webp",
    "imagePath": "assets/cards/full/scoiatael_391_saesenthessis.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "392": {
    "id": 392,
    "nameZh": "伊歐菲斯",
    "nameEn": "Iorveth",
    "faction": "scoiatael",
    "deck": "scoiatael",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 10,
    "basePower": 10,
    "hero": true,
    "isHero": true,
    "abilities": [],
    "noteZh": "松鼠黨傳奇弓手指揮官，10 戰力遠程英雄。",
    "abilityDescription": "松鼠黨傳奇弓手指揮官，10 戰力遠程英雄。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/scoiatael_392_iorveth.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_392_iorveth.webp",
    "imgFull": "assets/cards/full/scoiatael_392_iorveth.webp",
    "imagePath": "assets/cards/full/scoiatael_392_iorveth.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "393": {
    "id": 393,
    "nameZh": "丹尼斯・克萊默",
    "nameEn": "Dennis Cranmer",
    "faction": "scoiatael",
    "deck": "scoiatael",
    "expansion": "base",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 6,
    "basePower": 6,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "瑪哈坎矮人護衛隊長，6 戰力近戰單位。",
    "abilityDescription": "瑪哈坎矮人護衛隊長，6 戰力近戰單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/scoiatael_393_dennis_cranmer.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_393_dennis_cranmer.webp",
    "imgFull": "assets/cards/full/scoiatael_393_dennis_cranmer.webp",
    "imagePath": "assets/cards/full/scoiatael_393_dennis_cranmer.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "394": {
    "id": 394,
    "nameZh": "艾達・艾敏",
    "nameEn": "Ida Emean aep Sivney",
    "faction": "scoiatael",
    "deck": "scoiatael",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 6,
    "basePower": 6,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "精靈先知與女術士集會所成員，6 戰力遠程單位。",
    "abilityDescription": "精靈先知與女術士集會所成員，6 戰力遠程單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/scoiatael_394_ida_emean_aep_sivney.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_394_ida_emean_aep_sivney.webp",
    "imgFull": "assets/cards/full/scoiatael_394_ida_emean_aep_sivney.webp",
    "imagePath": "assets/cards/full/scoiatael_394_ida_emean_aep_sivney.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "395": {
    "id": 395,
    "nameZh": "亞伊文",
    "nameEn": "Yaevinn",
    "faction": "scoiatael",
    "deck": "scoiatael",
    "expansion": "base",
    "type": "unit",
    "row": "agile",
    "allowedRows": [
      "close",
      "ranged"
    ],
    "strength": 6,
    "basePower": 6,
    "hero": false,
    "isHero": false,
    "abilities": [
      "agile"
    ],
    "noteZh": "敏捷：松鼠黨突擊隊長，可部署於近戰或遠程列（6 戰力）。",
    "abilityDescription": "敏捷：松鼠黨突擊隊長，可部署於近戰或遠程列（6 戰力）。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/scoiatael_395_yaevinn.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_395_yaevinn.webp",
    "imgFull": "assets/cards/full/scoiatael_395_yaevinn.webp",
    "imagePath": "assets/cards/full/scoiatael_395_yaevinn.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "396": {
    "id": 396,
    "nameZh": "托露薇爾",
    "nameEn": "Toruviel",
    "faction": "scoiatael",
    "deck": "scoiatael",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 2,
    "basePower": 2,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "自由精靈射手，2 戰力遠程單位。",
    "abilityDescription": "自由精靈射手，2 戰力遠程單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/scoiatael_396_toruviel.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_396_toruviel.webp",
    "imgFull": "assets/cards/full/scoiatael_396_toruviel.webp",
    "imagePath": "assets/cards/full/scoiatael_396_toruviel.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "397": {
    "id": 397,
    "nameZh": "里歐達因",
    "nameEn": "Riordain",
    "faction": "scoiatael",
    "deck": "scoiatael",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 1,
    "basePower": 1,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "松鼠黨斥候射手，1 戰力遠程單位。",
    "abilityDescription": "松鼠黨斥候射手，1 戰力遠程單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/scoiatael_397_riordain.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_397_riordain.webp",
    "imgFull": "assets/cards/full/scoiatael_397_riordain.webp",
    "imagePath": "assets/cards/full/scoiatael_397_riordain.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "398": {
    "id": 398,
    "nameZh": "席亞蘭",
    "nameEn": "Ciaran aep Easnillien",
    "faction": "scoiatael",
    "deck": "scoiatael",
    "expansion": "base",
    "type": "unit",
    "row": "agile",
    "allowedRows": [
      "close",
      "ranged"
    ],
    "strength": 3,
    "basePower": 3,
    "hero": false,
    "isHero": false,
    "abilities": [
      "agile"
    ],
    "noteZh": "敏捷：可部署於近戰或遠程列（3 戰力）。",
    "abilityDescription": "敏捷：可部署於近戰或遠程列（3 戰力）。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/scoiatael_398_ciaran_aep_easnillien.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_398_ciaran_aep_easnillien.webp",
    "imgFull": "assets/cards/full/scoiatael_398_ciaran_aep_easnillien.webp",
    "imagePath": "assets/cards/full/scoiatael_398_ciaran_aep_easnillien.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "399": {
    "id": 399,
    "nameZh": "巴克萊・艾爾斯",
    "nameEn": "Barclay Els",
    "faction": "scoiatael",
    "deck": "scoiatael",
    "expansion": "base",
    "type": "unit",
    "row": "agile",
    "allowedRows": [
      "close",
      "ranged"
    ],
    "strength": 6,
    "basePower": 6,
    "hero": false,
    "isHero": false,
    "abilities": [
      "agile"
    ],
    "noteZh": "敏捷：矮人義勇軍指揮官，可部署於近戰或遠程列（6 戰力）。",
    "abilityDescription": "敏捷：矮人義勇軍指揮官，可部署於近戰或遠程列（6 戰力）。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/scoiatael_399_barclay_els.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_399_barclay_els.webp",
    "imgFull": "assets/cards/full/scoiatael_399_barclay_els.webp",
    "imagePath": "assets/cards/full/scoiatael_399_barclay_els.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "400": {
    "id": 400,
    "nameZh": "維里赫德旅老兵",
    "nameEn": "Vrihedd Brigade Veteran",
    "faction": "scoiatael",
    "deck": "scoiatael",
    "expansion": "base",
    "type": "unit",
    "row": "agile",
    "allowedRows": [
      "close",
      "ranged"
    ],
    "strength": 5,
    "basePower": 5,
    "hero": false,
    "isHero": false,
    "abilities": [
      "agile"
    ],
    "noteZh": "敏捷：可部署於近戰或遠程列（5 戰力，最多 2 張）。",
    "abilityDescription": "敏捷：可部署於近戰或遠程列（5 戰力，最多 2 張）。",
    "maxCopies": 2,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/scoiatael_400_vrihedd_brigade_veteran.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_400_vrihedd_brigade_veteran.webp",
    "imgFull": "assets/cards/full/scoiatael_400_vrihedd_brigade_veteran.webp",
    "imagePath": "assets/cards/full/scoiatael_400_vrihedd_brigade_veteran.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "401": {
    "id": 401,
    "nameZh": "矮人好鬥分子",
    "nameEn": "Dwarven Skirmisher",
    "faction": "scoiatael",
    "deck": "scoiatael",
    "expansion": "base",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 3,
    "basePower": 3,
    "hero": false,
    "isHero": false,
    "abilities": [
      "muster"
    ],
    "noteZh": "集結：打出時從牌庫與手牌召喚所有同名矮人好鬥分子（最多 3 張）。",
    "abilityDescription": "集結：打出時從牌庫與手牌召喚所有同名矮人好鬥分子（最多 3 張）。",
    "maxCopies": 3,
    "summonGroup": "dwarven_skirmisher",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/scoiatael_401_dwarven_skirmisher.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_401_dwarven_skirmisher.webp",
    "imgFull": "assets/cards/full/scoiatael_401_dwarven_skirmisher.webp",
    "imagePath": "assets/cards/full/scoiatael_401_dwarven_skirmisher.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "musterGroup": "dwarven_skirmisher"
  },
  "402": {
    "id": 402,
    "nameZh": "瑪哈坎守衛者",
    "nameEn": "Mahakaman Defender",
    "faction": "scoiatael",
    "deck": "scoiatael",
    "expansion": "base",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 5,
    "basePower": 5,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "堅韌的瑪哈坎矮人步兵，5 戰力近戰單位（最多可編入 5 張）。",
    "abilityDescription": "堅韌的瑪哈坎矮人步兵，5 戰力近戰單位（最多可編入 5 張）。",
    "maxCopies": 5,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/scoiatael_402_mahakaman_defender.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_402_mahakaman_defender.webp",
    "imgFull": "assets/cards/full/scoiatael_402_mahakaman_defender.webp",
    "imagePath": "assets/cards/full/scoiatael_402_mahakaman_defender.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "403": {
    "id": 403,
    "nameZh": "精靈好鬥分子",
    "nameEn": "Elven Skirmisher",
    "faction": "scoiatael",
    "deck": "scoiatael",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 2,
    "basePower": 2,
    "hero": false,
    "isHero": false,
    "abilities": [
      "muster"
    ],
    "noteZh": "集結：打出時從牌庫與手牌召喚所有同名精靈好鬥分子（最多 3 張）。",
    "abilityDescription": "集結：打出時從牌庫與手牌召喚所有同名精靈好鬥分子（最多 3 張）。",
    "maxCopies": 3,
    "summonGroup": "elven_skirmisher",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/scoiatael_403_elven_skirmisher.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_403_elven_skirmisher.webp",
    "imgFull": "assets/cards/full/scoiatael_403_elven_skirmisher.webp",
    "imagePath": "assets/cards/full/scoiatael_403_elven_skirmisher.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "musterGroup": "elven_skirmisher"
  },
  "404": {
    "id": 404,
    "nameZh": "維里赫德旅新兵",
    "nameEn": "Vrihedd Brigade Recruit",
    "faction": "scoiatael",
    "deck": "scoiatael",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 4,
    "basePower": 4,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "精靈游擊弓手，4 戰力遠程單位。",
    "abilityDescription": "精靈游擊弓手，4 戰力遠程單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/scoiatael_404_vrihedd_brigade_recruit.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_404_vrihedd_brigade_recruit.webp",
    "imgFull": "assets/cards/full/scoiatael_404_vrihedd_brigade_recruit.webp",
    "imagePath": "assets/cards/full/scoiatael_404_vrihedd_brigade_recruit.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "405": {
    "id": 405,
    "nameZh": "多爾・布雷坦納弓手",
    "nameEn": "Dol Blathanna Archer",
    "faction": "scoiatael",
    "deck": "scoiatael",
    "expansion": "base",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 4,
    "basePower": 4,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "百花谷精靈弓手，4 戰力遠程單位。",
    "abilityDescription": "百花谷精靈弓手，4 戰力遠程單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/scoiatael_405_dol_blathanna_archer.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_405_dol_blathanna_archer.webp",
    "imgFull": "assets/cards/full/scoiatael_405_dol_blathanna_archer.webp",
    "imagePath": "assets/cards/full/scoiatael_405_dol_blathanna_archer.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "406": {
    "id": 406,
    "nameZh": "法蘭西絲卡・純血精靈",
    "nameEn": "Francesca Findabair: Pureblood Elf",
    "faction": "scoiatael",
    "deck": "scoiatael",
    "expansion": "base",
    "type": "leader",
    "row": "leader",
    "allowedRows": [],
    "strength": 0,
    "basePower": 0,
    "hero": false,
    "isHero": false,
    "abilities": [
      "francesca_pureblood"
    ],
    "noteZh": "主動領袖：從你的牌庫中找出一張「刺骨冰霜」並立即打出。",
    "abilityDescription": "主動領袖：從你的牌庫中找出一張「刺骨冰霜」並立即打出。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": false,
    "img": "assets/cards/thumb/scoiatael_406_francesca_findabair__pureblood_elf.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_406_francesca_findabair__pureblood_elf.webp",
    "imgFull": "assets/cards/full/scoiatael_406_francesca_findabair__pureblood_elf.webp",
    "imagePath": "assets/cards/full/scoiatael_406_francesca_findabair__pureblood_elf.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "leaderAbility": "pickFrost",
    "isPassive": false
  },
  "407": {
    "id": 407,
    "nameZh": "法蘭西絲卡・山谷雛菊",
    "nameEn": "Francesca Findabair: Daisy of the Valley",
    "faction": "scoiatael",
    "deck": "scoiatael",
    "expansion": "base",
    "type": "leader",
    "row": "leader",
    "allowedRows": [],
    "strength": 0,
    "basePower": 0,
    "hero": false,
    "isHero": false,
    "abilities": [
      "francesca_daisy"
    ],
    "noteZh": "被動領袖：對決開局時額外多抽 1 張起始手牌（共 11 張）。",
    "abilityDescription": "被動領袖：對決開局時額外多抽 1 張起始手牌（共 11 張）。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": false,
    "img": "assets/cards/thumb/scoiatael_407_francesca_findabair__daisy_of_the_va.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_407_francesca_findabair__daisy_of_the_va.webp",
    "imgFull": "assets/cards/full/scoiatael_407_francesca_findabair__daisy_of_the_va.webp",
    "imagePath": "assets/cards/full/scoiatael_407_francesca_findabair__daisy_of_the_va.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "leaderAbility": "extraCard",
    "isPassive": true
  },
  "408": {
    "id": 408,
    "nameZh": "法蘭西絲卡・絕世佳人",
    "nameEn": "Francesca Findabair: The Beautiful",
    "faction": "scoiatael",
    "deck": "scoiatael",
    "expansion": "base",
    "type": "leader",
    "row": "leader",
    "allowedRows": [],
    "strength": 0,
    "basePower": 0,
    "hero": false,
    "isHero": false,
    "abilities": [
      "francesca_beautiful"
    ],
    "noteZh": "主動領袖：使你方遠程列所有非英雄單位戰力加倍（等同號角）。",
    "abilityDescription": "主動領袖：使你方遠程列所有非英雄單位戰力加倍（等同號角）。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": false,
    "img": "assets/cards/thumb/scoiatael_408_francesca_findabair__the_beautiful.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_408_francesca_findabair__the_beautiful.webp",
    "imgFull": "assets/cards/full/scoiatael_408_francesca_findabair__the_beautiful.webp",
    "imagePath": "assets/cards/full/scoiatael_408_francesca_findabair__the_beautiful.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "leaderAbility": "rangedHorn",
    "isPassive": false
  },
  "409": {
    "id": 409,
    "nameZh": "法蘭西絲卡・百花谷女王",
    "nameEn": "Francesca Findabair: Queen of Dol Blathanna",
    "faction": "scoiatael",
    "deck": "scoiatael",
    "expansion": "base",
    "type": "leader",
    "row": "leader",
    "allowedRows": [],
    "strength": 0,
    "basePower": 0,
    "hero": false,
    "isHero": false,
    "abilities": [
      "francesca_queen"
    ],
    "noteZh": "主動領袖：若對手近戰列總戰力 ≥ 10，摧毀對手近戰列最強的非英雄單位。",
    "abilityDescription": "主動領袖：若對手近戰列總戰力 ≥ 10，摧毀對手近戰列最強的非英雄單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": false,
    "img": "assets/cards/thumb/scoiatael_409_francesca_findabair__queen_of_dol_bl.webp",
    "imgThumb": "assets/cards/thumb/scoiatael_409_francesca_findabair__queen_of_dol_bl.webp",
    "imgFull": "assets/cards/full/scoiatael_409_francesca_findabair__queen_of_dol_bl.webp",
    "imagePath": "assets/cards/full/scoiatael_409_francesca_findabair__queen_of_dol_bl.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "leaderAbility": "meleeScorch",
    "isPassive": false
  },
  "500": {
    "id": 500,
    "nameZh": "海姆達爾",
    "nameEn": "Hemdall",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 11,
    "basePower": 11,
    "hero": true,
    "isHero": true,
    "abilities": [],
    "noteZh": "神話英雄（召喚生成卡）：僅能由「坎比」離場觸發召喚復仇者登場，11 戰力英雄免疫，不可直接編入牌組。",
    "abilityDescription": "神話英雄（召喚生成卡）：僅能由「坎比」離場觸發召喚復仇者登場，11 戰力英雄免疫，不可直接編入牌組。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": true,
    "img": "assets/cards/thumb/skellige_500_hemdall.webp",
    "imgThumb": "assets/cards/thumb/skellige_500_hemdall.webp",
    "imgFull": "assets/cards/full/skellige_500_hemdall.webp",
    "imagePath": "assets/cards/full/skellige_500_hemdall.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "summonSource": 525
  },
  "501": {
    "id": 501,
    "nameZh": "哈爾瑪",
    "nameEn": "Hjalmar",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 10,
    "basePower": 10,
    "hero": true,
    "isHero": true,
    "abilities": [],
    "noteZh": "克拉奇之子與史凱利傑勇將，10 戰力遠程英雄。",
    "abilityDescription": "克拉奇之子與史凱利傑勇將，10 戰力遠程英雄。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_501_hjalmar.webp",
    "imgThumb": "assets/cards/thumb/skellige_501_hjalmar.webp",
    "imgFull": "assets/cards/full/skellige_501_hjalmar.webp",
    "imagePath": "assets/cards/full/skellige_501_hjalmar.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "502": {
    "id": 502,
    "nameZh": "凱瑞絲",
    "nameEn": "Cerys",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 10,
    "basePower": 10,
    "hero": true,
    "isHero": true,
    "abilities": [
      "muster"
    ],
    "noteZh": "史凱利傑女王候選人，10 戰力近戰英雄＋集結：打出時從牌庫與手牌召喚所有「德拉蒙德家族盾女」。",
    "abilityDescription": "史凱利傑女王候選人，10 戰力近戰英雄＋集結：打出時從牌庫與手牌召喚所有「德拉蒙德家族盾女」。",
    "maxCopies": 1,
    "summonGroup": "shield_maiden",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_502_cerys.webp",
    "imgThumb": "assets/cards/thumb/skellige_502_cerys.webp",
    "imgFull": "assets/cards/full/skellige_502_cerys.webp",
    "imagePath": "assets/cards/full/skellige_502_cerys.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "musterGroup": "shield_maiden",
    "musterTarget": "shield_maiden"
  },
  "503": {
    "id": 503,
    "nameZh": "爾米亞",
    "nameEn": "Ermion",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 8,
    "basePower": 8,
    "hero": true,
    "isHero": true,
    "abilities": [
      "mardroeme"
    ],
    "noteZh": "史凱利傑大德魯伊，8 戰力遠程英雄＋蘑菇：在場時觸發同列（遠程列）所有年輕狂戰士變身為 8 戰力緊密連結熊人。",
    "abilityDescription": "史凱利傑大德魯伊，8 戰力遠程英雄＋蘑菇：在場時觸發同列（遠程列）所有年輕狂戰士變身為 8 戰力緊密連結熊人。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_503_ermion.webp",
    "imgThumb": "assets/cards/thumb/skellige_503_ermion.webp",
    "imgFull": "assets/cards/full/skellige_503_ermion.webp",
    "imagePath": "assets/cards/full/skellige_503_ermion.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "504": {
    "id": 504,
    "nameZh": "德萊格・邦・杜",
    "nameEn": "Draig Bon-Dhu",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "unit",
    "row": "siege",
    "allowedRows": [
      "siege"
    ],
    "strength": 2,
    "basePower": 2,
    "hero": false,
    "isHero": false,
    "abilities": [
      "unit_horn"
    ],
    "noteZh": "吟遊詩人（攻城號角）：在場時使我方攻城列其他非英雄單位戰力加倍（不與號角疊加）。",
    "abilityDescription": "吟遊詩人（攻城號角）：在場時使我方攻城列其他非英雄單位戰力加倍（不與號角疊加）。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_504_draig_bon_dhu.webp",
    "imgThumb": "assets/cards/thumb/skellige_504_draig_bon_dhu.webp",
    "imgFull": "assets/cards/full/skellige_504_draig_bon_dhu.webp",
    "imagePath": "assets/cards/full/skellige_504_draig_bon_dhu.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "505": {
    "id": 505,
    "nameZh": "黑手霍爾格",
    "nameEn": "Holger Blackhand",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "unit",
    "row": "siege",
    "allowedRows": [
      "siege"
    ],
    "strength": 4,
    "basePower": 4,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "海賊氏族領袖，4 戰力攻城單位。",
    "abilityDescription": "海賊氏族領袖，4 戰力攻城單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_505_holger_blackhand.webp",
    "imgThumb": "assets/cards/thumb/skellige_505_holger_blackhand.webp",
    "imgFull": "assets/cards/full/skellige_505_holger_blackhand.webp",
    "imagePath": "assets/cards/full/skellige_505_holger_blackhand.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "506": {
    "id": 506,
    "nameZh": "瘋子盧戈",
    "nameEn": "Madman Lugos",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 6,
    "basePower": 6,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "德拉蒙德氏族領主，6 戰力近戰單位。",
    "abilityDescription": "德拉蒙德氏族領主，6 戰力近戰單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_506_madman_lugos.webp",
    "imgThumb": "assets/cards/thumb/skellige_506_madman_lugos.webp",
    "imgFull": "assets/cards/full/skellige_506_madman_lugos.webp",
    "imagePath": "assets/cards/full/skellige_506_madman_lugos.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "507": {
    "id": 507,
    "nameZh": "多納・安・辛達",
    "nameEn": "Donar an Hindar",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 4,
    "basePower": 4,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "辛達氏族長老，4 戰力近戰單位。",
    "abilityDescription": "辛達氏族長老，4 戰力近戰單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_507_donar_an_hindar.webp",
    "imgThumb": "assets/cards/thumb/skellige_507_donar_an_hindar.webp",
    "imgFull": "assets/cards/full/skellige_507_donar_an_hindar.webp",
    "imagePath": "assets/cards/full/skellige_507_donar_an_hindar.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "508": {
    "id": 508,
    "nameZh": "烏達瑞克",
    "nameEn": "Udalryk",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 4,
    "basePower": 4,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "布洛克瓦爾氏族領主，4 戰力近戰單位。",
    "abilityDescription": "布洛克瓦爾氏族領主，4 戰力近戰單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_508_udalryk.webp",
    "imgThumb": "assets/cards/thumb/skellige_508_udalryk.webp",
    "imgFull": "assets/cards/full/skellige_508_udalryk.webp",
    "imagePath": "assets/cards/full/skellige_508_udalryk.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "509": {
    "id": 509,
    "nameZh": "碧兒娜・布蘭",
    "nameEn": "Birna Bran",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 2,
    "basePower": 2,
    "hero": false,
    "isHero": false,
    "abilities": [
      "medic"
    ],
    "noteZh": "醫護：打出時從己方墓地復活一張非英雄單位牌並立即上陣。",
    "abilityDescription": "醫護：打出時從己方墓地復活一張非英雄單位牌並立即上陣。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_509_birna_bran.webp",
    "imgThumb": "assets/cards/thumb/skellige_509_birna_bran.webp",
    "imgFull": "assets/cards/full/skellige_509_birna_bran.webp",
    "imagePath": "assets/cards/full/skellige_509_birna_bran.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "510": {
    "id": 510,
    "nameZh": "藍孩盧戈",
    "nameEn": "Blueboy Lugos",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 6,
    "basePower": 6,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "瘋子盧戈之子，6 戰力近戰單位。",
    "abilityDescription": "瘋子盧戈之子，6 戰力近戰單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_510_blueboy_lugos.webp",
    "imgThumb": "assets/cards/thumb/skellige_510_blueboy_lugos.webp",
    "imgFull": "assets/cards/full/skellige_510_blueboy_lugos.webp",
    "imagePath": "assets/cards/full/skellige_510_blueboy_lugos.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "511": {
    "id": 511,
    "nameZh": "斯凡瑞吉",
    "nameEn": "Svanrige",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 4,
    "basePower": 4,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "布蘭王之子，4 戰力近戰單位。",
    "abilityDescription": "布蘭王之子，4 戰力近戰單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_511_svanrige.webp",
    "imgThumb": "assets/cards/thumb/skellige_511_svanrige.webp",
    "imgFull": "assets/cards/full/skellige_511_svanrige.webp",
    "imagePath": "assets/cards/full/skellige_511_svanrige.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "512": {
    "id": 512,
    "nameZh": "歐拉夫",
    "nameEn": "Olaf",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "unit",
    "row": "agile",
    "allowedRows": [
      "close",
      "ranged"
    ],
    "strength": 12,
    "basePower": 12,
    "hero": false,
    "isHero": false,
    "abilities": [
      "agile",
      "morale"
    ],
    "noteZh": "史凱利傑傳奇巨熊，12 戰力敏捷＋士氣提升：可部署於近戰或遠程列，為同列其他單位 +1 戰力。",
    "abilityDescription": "史凱利傑傳奇巨熊，12 戰力敏捷＋士氣提升：可部署於近戰或遠程列，為同列其他單位 +1 戰力。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_512_olaf.webp",
    "imgThumb": "assets/cards/thumb/skellige_512_olaf.webp",
    "imgFull": "assets/cards/full/skellige_512_olaf.webp",
    "imagePath": "assets/cards/full/skellige_512_olaf.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "513": {
    "id": 513,
    "nameZh": "狂戰士",
    "nameEn": "Berserker",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 4,
    "basePower": 4,
    "hero": false,
    "isHero": false,
    "abilities": [
      "berserker"
    ],
    "noteZh": "狂戰士：當所在戰列存在「特殊蘑菇」效果時，立即變身為 14 戰力士氣提升的「變身狂熊戰士」。",
    "abilityDescription": "狂戰士：當所在戰列存在「特殊蘑菇」效果時，立即變身為 14 戰力士氣提升的「變身狂熊戰士」。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": 514,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_513_berserker.webp",
    "imgThumb": "assets/cards/thumb/skellige_513_berserker.webp",
    "imgFull": "assets/cards/full/skellige_513_berserker.webp",
    "imagePath": "assets/cards/full/skellige_513_berserker.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "514": {
    "id": 514,
    "nameZh": "變身狂熊戰士",
    "nameEn": "Transformed Vildkaarl",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 14,
    "basePower": 14,
    "hero": false,
    "isHero": false,
    "abilities": [
      "morale"
    ],
    "noteZh": "變身生成卡：由「狂戰士」受蘑菇觸發變身而成，14 戰力近戰＋士氣提升。不可直接編入牌組。",
    "abilityDescription": "變身生成卡：由「狂戰士」受蘑菇觸發變身而成，14 戰力近戰＋士氣提升。不可直接編入牌組。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": true,
    "img": "assets/cards/thumb/skellige_514_transformed_vildkaarl.webp",
    "imgThumb": "assets/cards/thumb/skellige_514_transformed_vildkaarl.webp",
    "imgFull": "assets/cards/full/skellige_514_transformed_vildkaarl.webp",
    "imagePath": "assets/cards/full/skellige_514_transformed_vildkaarl.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "isTransformed": true,
    "transformSource": 513
  },
  "515": {
    "id": 515,
    "nameZh": "年輕狂戰士",
    "nameEn": "Young Berserker",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 2,
    "basePower": 2,
    "hero": false,
    "isHero": false,
    "abilities": [
      "berserker"
    ],
    "noteZh": "狂戰士（最多 3 張）：當遠程列存在「特殊蘑菇」或「爾米亞」時，立即變身為 8 戰力緊密連結的「變身年輕狂熊」。",
    "abilityDescription": "狂戰士（最多 3 張）：當遠程列存在「特殊蘑菇」或「爾米亞」時，立即變身為 8 戰力緊密連結的「變身年輕狂熊」。",
    "maxCopies": 3,
    "summonGroup": null,
    "transformationTarget": 516,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_515_young_berserker.webp",
    "imgThumb": "assets/cards/thumb/skellige_515_young_berserker.webp",
    "imgFull": "assets/cards/full/skellige_515_young_berserker.webp",
    "imagePath": "assets/cards/full/skellige_515_young_berserker.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "516": {
    "id": 516,
    "nameZh": "變身年輕狂熊",
    "nameEn": "Transformed Young Vildkaarl",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 8,
    "basePower": 8,
    "hero": false,
    "isHero": false,
    "abilities": [
      "bond"
    ],
    "noteZh": "變身生成卡：由「年輕狂戰士」受蘑菇或爾米亞變身而成，8 戰力遠程＋緊密連結。不可直接編入牌組。",
    "abilityDescription": "變身生成卡：由「年輕狂戰士」受蘑菇或爾米亞變身而成，8 戰力遠程＋緊密連結。不可直接編入牌組。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": true,
    "img": "assets/cards/thumb/skellige_516_transformed_young_vildkaarl.webp",
    "imgThumb": "assets/cards/thumb/skellige_516_transformed_young_vildkaarl.webp",
    "imgFull": "assets/cards/full/skellige_516_transformed_young_vildkaarl.webp",
    "imagePath": "assets/cards/full/skellige_516_transformed_young_vildkaarl.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "isTransformed": true,
    "bondGroup": "young_vildkaarl",
    "transformSource": 515
  },
  "517": {
    "id": 517,
    "nameZh": "奎特家族戰士",
    "nameEn": "Clan an Craite Warrior",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 6,
    "basePower": 6,
    "hero": false,
    "isHero": false,
    "abilities": [
      "bond"
    ],
    "noteZh": "緊密連結：最多可編入 3 張，同列集結時戰力倍增（2 張各 12、3 張各 18）。",
    "abilityDescription": "緊密連結：最多可編入 3 張，同列集結時戰力倍增（2 張各 12、3 張各 18）。",
    "maxCopies": 3,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_517_clan_an_craite_warrior.webp",
    "imgThumb": "assets/cards/thumb/skellige_517_clan_an_craite_warrior.webp",
    "imgFull": "assets/cards/full/skellige_517_clan_an_craite_warrior.webp",
    "imagePath": "assets/cards/full/skellige_517_clan_an_craite_warrior.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "bondGroup": "an_craite_warrior"
  },
  "518": {
    "id": 518,
    "nameZh": "托達洛克家族鑄甲師",
    "nameEn": "Clan Tordarroch Armorsmith",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 4,
    "basePower": 4,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "烏德維克鑄甲工匠，4 戰力近戰單位。",
    "abilityDescription": "烏德維克鑄甲工匠，4 戰力近戰單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_518_clan_tordarroch_armorsmith.webp",
    "imgThumb": "assets/cards/thumb/skellige_518_clan_tordarroch_armorsmith.webp",
    "imgFull": "assets/cards/full/skellige_518_clan_tordarroch_armorsmith.webp",
    "imagePath": "assets/cards/full/skellige_518_clan_tordarroch_armorsmith.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "519": {
    "id": 519,
    "nameZh": "海玫家族詩人",
    "nameEn": "Clan Heymaey Skald",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 4,
    "basePower": 4,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "海玫家族吟遊戰士，4 戰力近戰單位。",
    "abilityDescription": "海玫家族吟遊戰士，4 戰力近戰單位。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_519_clan_heymaey_skald.webp",
    "imgThumb": "assets/cards/thumb/skellige_519_clan_heymaey_skald.webp",
    "imgFull": "assets/cards/full/skellige_519_clan_heymaey_skald.webp",
    "imagePath": "assets/cards/full/skellige_519_clan_heymaey_skald.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "520": {
    "id": 520,
    "nameZh": "輕型長船",
    "nameEn": "Light Longship",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 4,
    "basePower": 4,
    "hero": false,
    "isHero": false,
    "abilities": [
      "muster"
    ],
    "noteZh": "集結：打出時從牌庫與手牌召喚所有「輕型長船」（最多 3 張）。",
    "abilityDescription": "集結：打出時從牌庫與手牌召喚所有「輕型長船」（最多 3 張）。",
    "maxCopies": 3,
    "summonGroup": "light_longship",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_520_light_longship.webp",
    "imgThumb": "assets/cards/thumb/skellige_520_light_longship.webp",
    "imgFull": "assets/cards/full/skellige_520_light_longship.webp",
    "imagePath": "assets/cards/full/skellige_520_light_longship.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "musterGroup": "light_longship"
  },
  "521": {
    "id": 521,
    "nameZh": "戰爭長船",
    "nameEn": "War Longship",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "unit",
    "row": "siege",
    "allowedRows": [
      "siege"
    ],
    "strength": 6,
    "basePower": 6,
    "hero": false,
    "isHero": false,
    "abilities": [
      "bond"
    ],
    "noteZh": "緊密連結：最多可編入 3 張，同列集結時攻城戰力倍增。",
    "abilityDescription": "緊密連結：最多可編入 3 張，同列集結時攻城戰力倍增。",
    "maxCopies": 3,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_521_war_longship.webp",
    "imgThumb": "assets/cards/thumb/skellige_521_war_longship.webp",
    "imgFull": "assets/cards/full/skellige_521_war_longship.webp",
    "imagePath": "assets/cards/full/skellige_521_war_longship.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "bondGroup": "war_longship"
  },
  "522": {
    "id": 522,
    "nameZh": "布洛克瓦爾家族弓手",
    "nameEn": "Clan Brokvar Archer",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 6,
    "basePower": 6,
    "hero": false,
    "isHero": false,
    "abilities": [],
    "noteZh": "精銳島民弓箭手，6 戰力遠程單位（最多 3 張）。",
    "abilityDescription": "精銳島民弓箭手，6 戰力遠程單位（最多 3 張）。",
    "maxCopies": 3,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_522_clan_brokvar_archer.webp",
    "imgThumb": "assets/cards/thumb/skellige_522_clan_brokvar_archer.webp",
    "imgFull": "assets/cards/full/skellige_522_clan_brokvar_archer.webp",
    "imagePath": "assets/cards/full/skellige_522_clan_brokvar_archer.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "523": {
    "id": 523,
    "nameZh": "德拉蒙德家族盾女",
    "nameEn": "Clan Drummond Shield Maiden",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 4,
    "basePower": 4,
    "hero": false,
    "isHero": false,
    "abilities": [
      "bond"
    ],
    "noteZh": "緊密連結（最多 3 張）：可由英雄「凱瑞絲」一併集結上陣，3 張同列可達各 12 戰力！",
    "abilityDescription": "緊密連結（最多 3 張）：可由英雄「凱瑞絲」一併集結上陣，3 張同列可達各 12 戰力！",
    "maxCopies": 3,
    "summonGroup": "shield_maiden",
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_523_clan_drummond_shield_maiden.webp",
    "imgThumb": "assets/cards/thumb/skellige_523_clan_drummond_shield_maiden.webp",
    "imgFull": "assets/cards/full/skellige_523_clan_drummond_shield_maiden.webp",
    "imagePath": "assets/cards/full/skellige_523_clan_drummond_shield_maiden.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards",
    "bondGroup": "shield_maiden",
    "musterGroup": "shield_maiden"
  },
  "524": {
    "id": 524,
    "nameZh": "迪門家族海盜",
    "nameEn": "Clan Dimun Pirate",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "unit",
    "row": "ranged",
    "allowedRows": [
      "ranged"
    ],
    "strength": 6,
    "basePower": 6,
    "hero": false,
    "isHero": false,
    "abilities": [
      "scorch"
    ],
    "noteZh": "全域灼燒：進場時摧毀雙方全場戰力最高的非英雄單位（與特殊牌灼燒相同，會連帶檢視雙方全場）。",
    "abilityDescription": "全域灼燒：進場時摧毀雙方全場戰力最高的非英雄單位（與特殊牌灼燒相同，會連帶檢視雙方全場）。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_524_clan_dimun_pirate.webp",
    "imgThumb": "assets/cards/thumb/skellige_524_clan_dimun_pirate.webp",
    "imgFull": "assets/cards/full/skellige_524_clan_dimun_pirate.webp",
    "imagePath": "assets/cards/full/skellige_524_clan_dimun_pirate.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "525": {
    "id": 525,
    "nameZh": "坎比",
    "nameEn": "Kambi",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "unit",
    "row": "close",
    "allowedRows": [
      "close"
    ],
    "strength": 0,
    "basePower": 0,
    "hero": false,
    "isHero": false,
    "abilities": [
      "avenger"
    ],
    "noteZh": "召喚復仇者：0 戰力近戰單位；當坎比離場進入墓地或回合結束離場時，召喚 11 戰力英雄「海姆達爾」參戰！",
    "abilityDescription": "召喚復仇者：0 戰力近戰單位；當坎比離場進入墓地或回合結束離場時，召喚 11 戰力英雄「海姆達爾」參戰！",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": 500,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_525_kambi.webp",
    "imgThumb": "assets/cards/thumb/skellige_525_kambi.webp",
    "imgFull": "assets/cards/full/skellige_525_kambi.webp",
    "imagePath": "assets/cards/full/skellige_525_kambi.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "526": {
    "id": 526,
    "nameZh": "特殊蘑菇",
    "nameEn": "Mardroeme",
    "faction": "skellige",
    "deck": "special",
    "expansion": "baw",
    "type": "special",
    "row": "special",
    "allowedRows": [],
    "strength": 0,
    "basePower": 0,
    "hero": false,
    "isHero": false,
    "abilities": [
      "mardroeme"
    ],
    "noteZh": "史凱利傑專屬特殊牌（最多 3 張）：部署於我方任一戰列，立即觸發該列所有狂戰士與年輕狂戰士變身為狂熊，本局持續生效。",
    "abilityDescription": "史凱利傑專屬特殊牌（最多 3 張）：部署於我方任一戰列，立即觸發該列所有狂戰士與年輕狂戰士變身為狂熊，本局持續生效。",
    "maxCopies": 3,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": true,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_526_mardroeme.webp",
    "imgThumb": "assets/cards/thumb/skellige_526_mardroeme.webp",
    "imgFull": "assets/cards/full/skellige_526_mardroeme.webp",
    "imagePath": "assets/cards/full/skellige_526_mardroeme.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / GwentTracker / gwentcards"
  },
  "530": {
    "id": 530,
    "nameZh": "布蘭王",
    "nameEn": "King Bran",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "leader",
    "row": "leader",
    "allowedRows": [],
    "strength": 0,
    "basePower": 0,
    "hero": false,
    "isHero": false,
    "abilities": [
      "skellige_bran"
    ],
    "noteZh": "被動領袖（血與酒／第二版說明書 p.7）：己方非英雄單位受惡劣天氣影響時僅損失一半基礎戰力（向下取整，最低保留 1，而非降至 1）。",
    "abilityDescription": "被動領袖（血與酒／第二版說明書 p.7）：己方非英雄單位受惡劣天氣影響時僅損失一半基礎戰力（向下取整，最低保留 1，而非降至 1）。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_530_king_bran.webp",
    "imgThumb": "assets/cards/thumb/skellige_530_king_bran.webp",
    "imgFull": "assets/cards/full/skellige_530_king_bran.webp",
    "imagePath": "assets/cards/full/skellige_530_king_bran.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / Gwent 2nd Edition Rulebook p.7",
    "leaderAbility": "halfWeather",
    "isPassive": true
  },
  "531": {
    "id": 531,
    "nameZh": "克拉奇・安・奎特",
    "nameEn": "Crach an Craite",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "leader",
    "row": "leader",
    "allowedRows": [],
    "strength": 0,
    "basePower": 0,
    "hero": false,
    "isHero": false,
    "abilities": [
      "skellige_crach"
    ],
    "noteZh": "主動領袖（血與酒）：將雙方墓地中的所有卡牌洗回各自的牌庫（注意會清空己方第三局可復活的墓地）。",
    "abilityDescription": "主動領袖（血與酒）：將雙方墓地中的所有卡牌洗回各自的牌庫（注意會清空己方第三局可復活的墓地）。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_531_crach_an_craite.webp",
    "imgThumb": "assets/cards/thumb/skellige_531_crach_an_craite.webp",
    "imgFull": "assets/cards/full/skellige_531_crach_an_craite.webp",
    "imagePath": "assets/cards/full/skellige_531_crach_an_craite.webp",
    "artSource": "v3.0-generated-heraldic-webp",
    "referenceSource": "Witcher 3 / Gwent 2nd Edition Rulebook p.27",
    "leaderAbility": "reshuffleDiscards",
    "isPassive": false
  },
  "532": {
    "id": 532,
    "nameZh": "阿尼約夫・弒父者",
    "nameEn": "Arnjolf the Patricide",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "leader",
    "row": "leader",
    "allowedRows": [],
    "strength": 0,
    "basePower": 0,
    "hero": false,
    "isHero": false,
    "abilities": [
      "skellige_arnjolf"
    ],
    "noteZh": "主動領袖（實體版新增）：選擇我方場上 1 張具有「緊密連結」的單位，從牌庫中尋找 1 張同名卡立即打出，隨後重洗牌庫。",
    "abilityDescription": "主動領袖（實體版新增）：選擇我方場上 1 張具有「緊密連結」的單位，從牌庫中尋找 1 張同名卡立即打出，隨後重洗牌庫。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_532_arnjolf_the_patricide.webp",
    "imgThumb": "assets/cards/thumb/skellige_532_arnjolf_the_patricide.webp",
    "imgFull": "assets/cards/full/skellige_532_arnjolf_the_patricide.webp",
    "imagePath": "assets/cards/full/skellige_532_arnjolf_the_patricide.webp",
    "artSource": "v3.1-generated-skellige-leader-webp",
    "referenceSource": "Gwent: The Legendary Card Game (2nd Edition Rulebook p.27)",
    "leaderAbility": "tutorTightBond",
    "isPassive": false
  },
  "533": {
    "id": 533,
    "nameZh": "殘廢者哈拉德・安・奎特",
    "nameEn": "Harald an Craite: The Cripple",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "leader",
    "row": "leader",
    "allowedRows": [],
    "strength": 0,
    "basePower": 0,
    "hero": false,
    "isHero": false,
    "abilities": [
      "skellige_harald"
    ],
    "noteZh": "主動領袖（實體版新增）：從牌庫中尋找 1 張「特殊蘑菇」立即打出至我方合法戰列（可立即觸發同列狂戰士變身），隨後重洗牌庫。",
    "abilityDescription": "主動領袖（實體版新增）：從牌庫中尋找 1 張「特殊蘑菇」立即打出至我方合法戰列（可立即觸發同列狂戰士變身），隨後重洗牌庫。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_533_harald_an_craite_the_cripple.webp",
    "imgThumb": "assets/cards/thumb/skellige_533_harald_an_craite_the_cripple.webp",
    "imgFull": "assets/cards/full/skellige_533_harald_an_craite_the_cripple.webp",
    "imagePath": "assets/cards/full/skellige_533_harald_an_craite_the_cripple.webp",
    "artSource": "v3.1-generated-skellige-leader-webp",
    "referenceSource": "Gwent: The Legendary Card Game (2nd Edition Rulebook p.27)",
    "leaderAbility": "tutorMardroeme",
    "isPassive": false
  },
  "534": {
    "id": 534,
    "nameZh": "埃斯特・圖爾塞克",
    "nameEn": "Eist Tuirseach",
    "faction": "skellige",
    "deck": "skellige",
    "expansion": "baw",
    "type": "leader",
    "row": "leader",
    "allowedRows": [],
    "strength": 0,
    "basePower": 0,
    "hero": false,
    "isHero": false,
    "abilities": [
      "skellige_eist"
    ],
    "noteZh": "主動領袖（實體版新增）：從牌庫中尋找 1 張「史凱利傑風暴」立即打出（削弱雙方遠程與攻城列），隨後重洗牌庫。",
    "abilityDescription": "主動領袖（實體版新增）：從牌庫中尋找 1 張「史凱利傑風暴」立即打出（削弱雙方遠程與攻城列），隨後重洗牌庫。",
    "maxCopies": 1,
    "summonGroup": null,
    "transformationTarget": null,
    "avengerTarget": null,
    "deckEligible": false,
    "isToken": false,
    "img": "assets/cards/thumb/skellige_534_eist_tuirseach.webp",
    "imgThumb": "assets/cards/thumb/skellige_534_eist_tuirseach.webp",
    "imgFull": "assets/cards/full/skellige_534_eist_tuirseach.webp",
    "imagePath": "assets/cards/full/skellige_534_eist_tuirseach.webp",
    "artSource": "v3.1-generated-skellige-leader-webp",
    "referenceSource": "Gwent: The Legendary Card Game (2nd Edition Rulebook p.27)",
    "leaderAbility": "tutorSkelligeStorm",
    "isPassive": false
  }
};

  const PREMADE_DECKS = {
  "realms": {
    "faction": "realms",
    "leaderId": 24,
    "entries": [
      [
        5,
        1
      ],
      [
        1,
        3
      ],
      [
        2,
        1
      ],
      [
        4,
        1
      ],
      [
        9,
        1
      ],
      [
        11,
        1
      ],
      [
        3,
        1
      ],
      [
        8,
        1
      ],
      [
        33,
        1
      ],
      [
        34,
        1
      ],
      [
        39,
        1
      ],
      [
        51,
        1
      ],
      [
        29,
        2
      ],
      [
        12,
        1
      ],
      [
        14,
        1
      ],
      [
        15,
        1
      ],
      [
        27,
        1
      ],
      [
        17,
        1
      ],
      [
        45,
        1
      ],
      [
        54,
        1
      ],
      [
        55,
        1
      ],
      [
        30,
        3
      ],
      [
        32,
        1
      ],
      [
        41,
        1
      ],
      [
        28,
        3
      ],
      [
        19,
        3
      ],
      [
        47,
        1
      ],
      [
        6,
        1
      ],
      [
        18,
        1
      ],
      [
        49,
        1
      ],
      [
        0,
        1
      ],
      [
        214,
        1
      ]
    ]
  },
  "nilfgaard": {
    "faction": "nilfgaard",
    "leaderId": 59,
    "entries": [
      [
        5,
        1
      ],
      [
        1,
        3
      ],
      [
        10,
        1
      ],
      [
        2,
        1
      ],
      [
        4,
        1
      ],
      [
        9,
        1
      ],
      [
        11,
        1
      ],
      [
        3,
        1
      ],
      [
        8,
        1
      ],
      [
        63,
        1
      ],
      [
        64,
        1
      ],
      [
        70,
        1
      ],
      [
        73,
        1
      ],
      [
        75,
        1
      ],
      [
        84,
        1
      ],
      [
        81,
        1
      ],
      [
        14,
        1
      ],
      [
        15,
        1
      ],
      [
        17,
        1
      ],
      [
        90,
        1
      ],
      [
        91,
        1
      ],
      [
        19,
        3
      ],
      [
        88,
        1
      ],
      [
        71,
        4
      ],
      [
        6,
        1
      ],
      [
        18,
        1
      ],
      [
        67,
        1
      ],
      [
        68,
        1
      ],
      [
        0,
        1
      ],
      [
        83,
        1
      ],
      [
        214,
        1
      ]
    ]
  },
  "monsters": {
    "faction": "monsters",
    "leaderId": 93,
    "entries": [
      [
        5,
        1
      ],
      [
        1,
        3
      ],
      [
        10,
        1
      ],
      [
        4,
        1
      ],
      [
        9,
        1
      ],
      [
        11,
        1
      ],
      [
        3,
        1
      ],
      [
        8,
        1
      ],
      [
        124,
        1
      ],
      [
        125,
        1
      ],
      [
        138,
        1
      ],
      [
        14,
        1
      ],
      [
        15,
        1
      ],
      [
        101,
        1
      ],
      [
        105,
        1
      ],
      [
        106,
        1
      ],
      [
        107,
        1
      ],
      [
        17,
        1
      ],
      [
        135,
        1
      ],
      [
        98,
        1
      ],
      [
        99,
        1
      ],
      [
        100,
        1
      ],
      [
        102,
        1
      ],
      [
        19,
        3
      ],
      [
        131,
        1
      ],
      [
        132,
        1
      ],
      [
        133,
        1
      ],
      [
        134,
        1
      ],
      [
        6,
        1
      ],
      [
        18,
        1
      ],
      [
        127,
        1
      ],
      [
        128,
        1
      ],
      [
        129,
        1
      ],
      [
        0,
        1
      ]
    ]
  },
  "scoiatael": {
    "faction": "scoiatael",
    "leaderId": 143,
    "entries": [
      [
        5,
        1
      ],
      [
        1,
        3
      ],
      [
        10,
        1
      ],
      [
        2,
        1
      ],
      [
        4,
        1
      ],
      [
        9,
        1
      ],
      [
        11,
        1
      ],
      [
        3,
        1
      ],
      [
        8,
        1
      ],
      [
        167,
        1
      ],
      [
        173,
        1
      ],
      [
        213,
        1
      ],
      [
        14,
        1
      ],
      [
        15,
        1
      ],
      [
        148,
        1
      ],
      [
        149,
        1
      ],
      [
        150,
        1
      ],
      [
        158,
        1
      ],
      [
        17,
        1
      ],
      [
        162,
        1
      ],
      [
        163,
        1
      ],
      [
        164,
        1
      ],
      [
        19,
        3
      ],
      [
        6,
        1
      ],
      [
        18,
        1
      ],
      [
        20,
        1
      ],
      [
        159,
        1
      ],
      [
        160,
        1
      ],
      [
        0,
        1
      ]
    ]
  },
  "skellige": {
    "id": "skellige",
    "nameZh": "史凱利傑・狂熊與盾女戰團",
    "leaderId": 530,
    "expansion": "baw",
    "entries": [
      [
        501,
        1
      ],
      [
        502,
        1
      ],
      [
        503,
        1
      ],
      [
        512,
        1
      ],
      [
        504,
        1
      ],
      [
        509,
        1
      ],
      [
        513,
        1
      ],
      [
        515,
        3
      ],
      [
        517,
        3
      ],
      [
        521,
        3
      ],
      [
        520,
        3
      ],
      [
        523,
        3
      ],
      [
        524,
        1
      ],
      [
        525,
        1
      ],
      [
        0,
        1
      ],
      [
        15,
        1
      ],
      [
        526,
        2
      ],
      [
        304,
        1
      ],
      [
        1,
        2
      ],
      [
        5,
        1
      ],
      [
        4,
        1
      ]
    ]
  }
};

  const STRATEGY_PRESETS = {
  "realms_classic": {
    "id": "realms_classic",
    "faction": "realms",
    "nameZh": "北方經典攻城連擊（本體純淨版）",
    "leaderId": 24,
    "expansion": "base",
    "entries": [
      [
        0,
        1
      ],
      [
        3,
        1
      ],
      [
        8,
        1
      ],
      [
        12,
        1
      ],
      [
        15,
        1
      ],
      [
        6,
        1
      ],
      [
        14,
        1
      ],
      [
        33,
        1
      ],
      [
        34,
        1
      ],
      [
        39,
        1
      ],
      [
        51,
        1
      ],
      [
        28,
        3
      ],
      [
        29,
        2
      ],
      [
        30,
        3
      ],
      [
        32,
        1
      ],
      [
        41,
        1
      ],
      [
        47,
        1
      ],
      [
        49,
        1
      ],
      [
        27,
        2
      ],
      [
        45,
        1
      ],
      [
        320,
        2
      ],
      [
        1,
        2
      ],
      [
        5,
        2
      ],
      [
        10,
        1
      ],
      [
        2,
        1
      ],
      [
        4,
        1
      ]
    ]
  },
  "nilfgaard_classic": {
    "id": "nilfgaard_classic",
    "faction": "nilfgaard",
    "nameZh": "尼弗迦德間諜醫護控制（本體純淨版）",
    "leaderId": 59,
    "expansion": "base",
    "entries": [
      [
        0,
        1
      ],
      [
        3,
        1
      ],
      [
        8,
        1
      ],
      [
        15,
        1
      ],
      [
        14,
        1
      ],
      [
        73,
        1
      ],
      [
        75,
        1
      ],
      [
        330,
        1
      ],
      [
        331,
        1
      ],
      [
        63,
        1
      ],
      [
        64,
        1
      ],
      [
        67,
        1
      ],
      [
        68,
        1
      ],
      [
        70,
        1
      ],
      [
        71,
        4
      ],
      [
        81,
        1
      ],
      [
        83,
        1
      ],
      [
        84,
        1
      ],
      [
        88,
        1
      ],
      [
        90,
        1
      ],
      [
        91,
        1
      ],
      [
        1,
        3
      ],
      [
        5,
        1
      ],
      [
        10,
        1
      ],
      [
        2,
        1
      ],
      [
        4,
        1
      ]
    ]
  },
  "monsters_classic": {
    "id": "monsters_classic",
    "faction": "monsters",
    "nameZh": "怪物狂潮集結（本體純淨版）",
    "leaderId": 93,
    "expansion": "base",
    "entries": [
      [
        0,
        1
      ],
      [
        3,
        1
      ],
      [
        8,
        1
      ],
      [
        15,
        1
      ],
      [
        6,
        1
      ],
      [
        124,
        1
      ],
      [
        125,
        1
      ],
      [
        360,
        1
      ],
      [
        361,
        1
      ],
      [
        98,
        1
      ],
      [
        99,
        1
      ],
      [
        100,
        1
      ],
      [
        101,
        1
      ],
      [
        105,
        1
      ],
      [
        106,
        1
      ],
      [
        107,
        1
      ],
      [
        127,
        1
      ],
      [
        128,
        1
      ],
      [
        129,
        1
      ],
      [
        131,
        1
      ],
      [
        132,
        1
      ],
      [
        133,
        1
      ],
      [
        134,
        1
      ],
      [
        135,
        1
      ],
      [
        363,
        1
      ],
      [
        376,
        1
      ],
      [
        1,
        1
      ],
      [
        5,
        2
      ],
      [
        10,
        1
      ],
      [
        2,
        1
      ],
      [
        9,
        1
      ],
      [
        11,
        1
      ],
      [
        4,
        1
      ]
    ]
  },
  "scoiatael_classic": {
    "id": "scoiatael_classic",
    "faction": "scoiatael",
    "nameZh": "松鼠黨敏捷醫護游擊（本體純淨版）",
    "leaderId": 408,
    "expansion": "base",
    "entries": [
      [
        0,
        1
      ],
      [
        3,
        1
      ],
      [
        8,
        1
      ],
      [
        15,
        1
      ],
      [
        14,
        1
      ],
      [
        6,
        1
      ],
      [
        167,
        1
      ],
      [
        390,
        1
      ],
      [
        391,
        1
      ],
      [
        392,
        1
      ],
      [
        148,
        1
      ],
      [
        149,
        1
      ],
      [
        150,
        1
      ],
      [
        158,
        1
      ],
      [
        159,
        2
      ],
      [
        160,
        1
      ],
      [
        162,
        1
      ],
      [
        163,
        1
      ],
      [
        164,
        1
      ],
      [
        173,
        1
      ],
      [
        395,
        1
      ],
      [
        400,
        2
      ],
      [
        1,
        3
      ],
      [
        5,
        2
      ],
      [
        10,
        1
      ],
      [
        2,
        1
      ],
      [
        4,
        1
      ]
    ]
  },
  "skellige_berserker": {
    "id": "skellige_berserker",
    "faction": "skellige",
    "nameZh": "史凱利傑・狂戰變身與海姆達爾（布蘭王）",
    "leaderId": 530,
    "expansion": "baw",
    "entries": [
      [
        501,
        1
      ],
      [
        502,
        1
      ],
      [
        503,
        1
      ],
      [
        512,
        1
      ],
      [
        504,
        1
      ],
      [
        509,
        1
      ],
      [
        513,
        1
      ],
      [
        515,
        3
      ],
      [
        517,
        3
      ],
      [
        521,
        3
      ],
      [
        520,
        3
      ],
      [
        523,
        3
      ],
      [
        524,
        1
      ],
      [
        525,
        1
      ],
      [
        0,
        1
      ],
      [
        15,
        1
      ],
      [
        526,
        2
      ],
      [
        304,
        1
      ],
      [
        1,
        2
      ],
      [
        5,
        1
      ],
      [
        4,
        1
      ]
    ]
  },
  "skellige_crach": {
    "id": "skellige_crach",
    "faction": "skellige",
    "nameZh": "史凱利傑・克拉奇戰艦聯軍（克拉奇）",
    "leaderId": 531,
    "expansion": "baw",
    "entries": [
      [
        501,
        1
      ],
      [
        502,
        1
      ],
      [
        503,
        1
      ],
      [
        512,
        1
      ],
      [
        504,
        1
      ],
      [
        509,
        1
      ],
      [
        506,
        1
      ],
      [
        510,
        1
      ],
      [
        517,
        3
      ],
      [
        521,
        3
      ],
      [
        520,
        3
      ],
      [
        523,
        3
      ],
      [
        522,
        2
      ],
      [
        524,
        1
      ],
      [
        525,
        1
      ],
      [
        0,
        1
      ],
      [
        8,
        1
      ],
      [
        15,
        1
      ],
      [
        526,
        1
      ],
      [
        304,
        1
      ],
      [
        1,
        2
      ],
      [
        5,
        2
      ],
      [
        10,
        1
      ],
      [
        4,
        1
      ]
    ]
  }
};

  function getCardDef(cardId) {
    return CARDS[String(cardId)] || CARDS[cardId] || null;
  }

  function getCardByNameZh(nameZh) {
    const vals = Object.values(CARDS);
    return vals.find(c => c.nameZh === nameZh) || null;
  }

  function getFactionLabelZh(factionId) {
    if (FACTIONS[factionId]) return FACTIONS[factionId].nameZh;
    if (factionId === "neutral") return "中立";
    if (factionId === "special") return "特殊";
    if (factionId === "weather") return "天氣";
    return factionId || "";
  }

  function getExpansionLabelZh(expId) {
    return (EXPANSIONS[expId] && EXPANSIONS[expId].nameZh) || "狂獵本體";
  }

  function getPlayMode(modeId) {
    return PLAY_MODES[modeId] || PLAY_MODES.standard;
  }

  function getContentSet(setId) {
    return CONTENT_SETS[setId] || CONTENT_SETS.complete;
  }

  function isExpansionAllowed(expId, contentSetId) {
    const cs = getContentSet(contentSetId || "complete");
    return cs.expansions.includes(expId || "base");
  }

  function getFactionLeaders(factionId, contentSetId) {
    const f = FACTIONS[factionId];
    if (!f || !Array.isArray(f.leaderIds)) return [];
    return f.leaderIds
      .map(id => getCardDef(id))
      .filter(c => c && isExpansionAllowed(c.expansion, contentSetId || "complete"));
  }

  function getAllLeaders(contentSetId) {
    return Object.values(CARDS).filter(
      c => c.type === "leader" && isExpansionAllowed(c.expansion, contentSetId || "complete")
    );
  }

  function getDeckEligibleCards(factionId, contentSetId) {
    return Object.values(CARDS).filter(c => {
      if (!c.deckEligible) return false;
      if (!isExpansionAllowed(c.expansion, contentSetId || "complete")) return false;
      return c.faction === factionId || c.faction === "neutral";
    });
  }

  const ADVANCED_PREMADE_DECKS = {
    realms: {
      id: "advanced_realms",
      faction: "realms",
      leaderId: 24,
      nameZh: "北方領域・進階攻城連結",
      tipZh: "精選 2 名低戰力間諜與攻城緊密連結，善用領袖號角與誘餌控牌差。",
      entries: [
        [1, 2], [5, 1], [10, 1], [2, 1],
        [49, 1], [47, 1],
        [15, 1], [32, 1],
        [34, 1], [39, 1],
        [29, 2], [30, 3], [28, 3], [320, 3], [54, 1], [55, 1], [27, 1], [14, 1], [6, 1], [318, 3]
      ]
    },
    nilfgaard: {
      id: "advanced_nilfgaard",
      faction: "nilfgaard",
      leaderId: 59,
      nameZh: "尼弗迦德・進階控場帝國",
      tipZh: "以雙間諜配雙醫護穩控資源，善用平局制勝與恩希爾墓地掠奪拉開牌差。",
      entries: [
        [1, 2], [5, 1], [10, 1], [4, 1],
        [0, 1], [88, 1],
        [73, 1], [67, 1],
        [75, 1], [331, 1],
        [71, 4], [90, 1], [91, 1], [346, 3], [63, 1], [70, 1], [14, 1], [333, 1], [335, 1], [343, 1], [345, 1], [6, 1]
      ]
    },
    monsters: {
      id: "advanced_monsters",
      faction: "monsters",
      leaderId: 93,
      nameZh: "怪物・進階集結狂潮",
      tipZh: "用老巫婆、吸血鬼與蟹蜘蛛集結瞬間濾牌鋪場，並透過領袖近戰號角一舉壓垮對手。",
      entries: [
        [1, 1], [5, 1], [10, 1], [4, 1], [9, 1],
        [0, 1], [15, 1],
        [124, 1], [125, 1],
        [105, 1], [106, 1], [107, 1],
        [98, 1], [99, 1], [100, 1], [101, 1],
        [131, 1], [132, 1], [133, 1], [134, 1], [135, 1],
        [127, 1], [128, 1], [129, 1], [379, 3],
        [14, 1], [363, 1], [376, 1], [364, 1]
      ]
    },
    scoiatael: {
      id: "advanced_scoiatael",
      faction: "scoiatael",
      leaderId: 408,
      nameZh: "松鼠黨・進階靈活游擊",
      tipZh: "以敏捷單位避開天氣，搭配雙醫護與集結濾牌，開局搶後手掌控節奏。",
      entries: [
        [1, 2], [5, 1], [10, 1], [2, 1],
        [0, 1], [159, 2],
        [167, 1], [390, 1], [392, 1],
        [173, 1], [148, 1], [149, 1], [150, 1], [158, 1], [395, 1],
        [162, 1], [163, 1], [164, 1], [401, 3], [403, 3], [400, 2], [14, 1], [6, 1]
      ]
    },
    skellige: {
      id: "advanced_skellige",
      faction: "skellige",
      leaderId: 530,
      nameZh: "史凱利傑・進階狂熊風暴",
      tipZh: "以布蘭王抗性壓低總戰力上限的損耗，並靠蘑菇狂熊、緊密連結與第 3 局復甦逆轉。",
      entries: [
        [526, 2], [1, 1], [304, 1], [5, 1],
        [0, 1], [15, 1], [509, 1],
        [502, 1], [503, 1],
        [523, 3], [515, 3], [513, 1], [517, 3], [521, 3], [520, 3], [525, 1], [504, 1], [524, 1], [512, 1], [20, 1]
      ]
    }
  };

  function getPremadeDeckForContentSet(factionId, contentSetId) {
    const cs = getContentSet(contentSetId || "complete");
    if (cs.id === "classic") {
      const classicPreset = STRATEGY_PRESETS[factionId + "_classic"];
      if (classicPreset) return classicPreset;
    }
    const baseDeck = PREMADE_DECKS[factionId] || PREMADE_DECKS.realms;
    // Filter out any disallowed expansion cards if hos is selected
    const filteredEntries = (baseDeck.entries || []).filter(([cid]) => {
      const def = getCardDef(cid);
      return def && isExpansionAllowed(def.expansion, cs.id);
    });
    let leaderId = baseDeck.leaderId || (FACTIONS[factionId] && FACTIONS[factionId].leaderId);
    const lDef = getCardDef(leaderId);
    if (!lDef || !isExpansionAllowed(lDef.expansion, cs.id)) {
      const avail = getFactionLeaders(factionId, cs.id);
      if (avail.length > 0) leaderId = avail[0].id;
    }
    return {
      id: baseDeck.id || factionId,
      faction: factionId,
      nameZh: baseDeck.nameZh,
      leaderId,
      entries: filteredEntries
    };
  }

  function getPremadeDeckForMode(factionId, contentSetId, playMode) {
    if (playMode === "advanced" && ADVANCED_PREMADE_DECKS[factionId]) {
      const cs = getContentSet(contentSetId || "complete");
      const adv = ADVANCED_PREMADE_DECKS[factionId];
      const filteredEntries = adv.entries
        .filter(([cid]) => {
          const def = getCardDef(cid);
          return def && isExpansionAllowed(def.expansion, cs.id);
        })
        .map(([cid, cnt]) => [cid, cnt]);
      let leaderId = adv.leaderId;
      const lDef = getCardDef(leaderId);
      if (!lDef || !isExpansionAllowed(lDef.expansion, cs.id)) {
        const avail = getFactionLeaders(factionId, cs.id);
        if (avail.length > 0) leaderId = avail[0].id;
      }
      return {
        id: adv.id,
        faction: factionId,
        nameZh: adv.nameZh,
        tipZh: adv.tipZh,
        leaderId,
        entries: filteredEntries,
        isAdvancedPremade: true
      };
    }
    return getPremadeDeckForContentSet(factionId, contentSetId);
  }

  /**
   * Real-time Deck Legality Validator (Single Source of Truth for Deck Workshop, Setup & Engine)
   * Supports Standard ('standard'), Advanced ('advanced', 2nd Edition Rulebook p.19), and Solo ('solo').
   * deckConfig: { faction, leaderId, entries: [[cardId, count], ...] }
   */
  function validateDeck(deckConfig, contentSetId, playMode) {
    const cs = getContentSet(contentSetId || "complete");
    const mode = getPlayMode(playMode || "standard");
    const limits = mode.limits;
    const errors = [];
    const faction = deckConfig && deckConfig.faction;
    if (!faction || !FACTIONS[faction]) {
      errors.push("無效的陣營選擇。");
    } else if (!cs.factions.includes(faction)) {
      errors.push(`目前卡池「${cs.nameZh}」不支援【${FACTIONS[faction].nameZh}】陣營。`);
    }

    const leaderDef = deckConfig && deckConfig.leaderId != null ? getCardDef(deckConfig.leaderId) : null;
    if (!leaderDef || leaderDef.type !== "leader") {
      errors.push("必須選擇 1 位合法的領袖卡。");
    } else {
      if (leaderDef.faction !== faction) errors.push("領袖卡與所選陣營不符。");
      if (!isExpansionAllowed(leaderDef.expansion, cs.id)) errors.push(`領袖「${leaderDef.nameZh}」不屬於目前卡池。`);
    }

    let unitCount = 0;
    let specialCount = 0;
    let weatherCount = 0;
    let pureSpecialCount = 0;
    let totalStrength = 0;
    let heroCount = 0;
    let spyCount = 0;
    let medicCount = 0;
    const rowDist = { close: 0, ranged: 0, siege: 0, agile: 0 };
    const abilityDist = { spy: 0, medic: 0, muster: 0, bond: 0, morale: 0, berserker: 0, scorch: 0 };
    const variantCounts = {};

    for (const [rawId, rawCount] of (deckConfig && deckConfig.entries) || []) {
      const count = Number(rawCount) || 0;
      if (count <= 0) continue;
      const def = getCardDef(rawId);
      if (!def) {
        errors.push(`未知卡牌 ID：${rawId}`);
        continue;
      }
      if (!def.deckEligible || def.isToken || def.type === "leader") {
        errors.push(`「${def.nameZh}」為生成卡／備用牌或領袖卡，不可編入主牌組。`);
        continue;
      }
      if (def.faction !== faction && def.faction !== "neutral") {
        errors.push(`「${def.nameZh}」屬於【${getFactionLabelZh(def.faction)}】，不可編入【${getFactionLabelZh(faction)}】。`);
      }
      if (!isExpansionAllowed(def.expansion, cs.id)) {
        errors.push(`「${def.nameZh}」（${getExpansionLabelZh(def.expansion)}）不屬於目前所選卡池。`);
      }
      if (count > (def.maxCopies || 1)) {
        errors.push(`「${def.nameZh}」最多允許 ${def.maxCopies || 1} 張（目前 ${count} 張）。`);
      }
      if (def.variantGroup) {
        variantCounts[def.variantGroup] = (variantCounts[def.variantGroup] || 0) + count;
        if (variantCounts[def.variantGroup] > (def.variantGroupMax || 3)) {
          errors.push(`「${def.nameZh}」同名異圖合計最多 ${def.variantGroupMax} 張。`);
        }
      }

      // Multi-ability cards count toward EVERY applicable limit; Heroes do NOT bypass ability limits.
      const abs = def.abilities || [];
      if (abs.includes("spy")) spyCount += count;
      if (abs.includes("medic")) medicCount += count;

      if (def.type === "unit") {
        unitCount += count;
        totalStrength += (def.strength || 0) * count;
        if (def.hero) heroCount += count;
        if (rowDist[def.row] != null) rowDist[def.row] += count;
        for (const ab of abs) {
          if (ab === "scorch" || ab === "scorch_c" || ab === "scorch_r" || ab === "scorch_s") abilityDist.scorch += count;
          else if (abilityDist[ab] != null) abilityDist[ab] += count;
        }
      } else {
        specialCount += count;
        if (def.type === "weather") weatherCount += count;
        else pureSpecialCount += count;
      }
    }

    if (unitCount < limits.minUnits) {
      errors.push(`單位牌不足：至少需要 ${limits.minUnits} 張單位牌（含英雄，目前 ${unitCount} 張）。`);
    }
    if (specialCount > limits.maxSpecials) {
      errors.push(`特殊與天氣牌超標：合計最多 ${limits.maxSpecials} 張（目前 ${specialCount} 張）。`);
    }
    if (spyCount > limits.maxSpies) {
      errors.push(`間諜牌超標：進階模式最多 ${limits.maxSpies} 張（含英雄間諜，目前 ${spyCount} 張）。`);
    }
    if (medicCount > limits.maxMedics) {
      errors.push(`醫護牌超標：進階模式最多 ${limits.maxMedics} 張（含英雄醫護，目前 ${medicCount} 張）。`);
    }
    if (totalStrength > limits.maxStrength) {
      errors.push(`單位總戰力超標：進階模式印刷基礎戰力合計最多 ${limits.maxStrength}（目前 ${totalStrength}）。`);
    }

    return {
      valid: errors.length === 0,
      playMode: mode.id,
      limits,
      errors,
      stats: {
        unitCount,
        specialCount,
        pureSpecialCount,
        weatherCount,
        totalCards: unitCount + specialCount,
        totalStrength,
        heroCount,
        spyCount,
        medicCount,
        rowDist,
        abilityDist
      }
    };
  }

  function getRelatedCards(cardId) {
    const def = getCardDef(cardId);
    if (!def) return [];
    const related = [];
    const seen = new Set([def.id]);
    const pushRel = (targetId, relationZh) => {
      const t = getCardDef(targetId);
      if (t && !seen.has(t.id)) {
        seen.add(t.id);
        related.push({ card: t, relationZh });
      }
    };

    if (def.transformationTarget) pushRel(def.transformationTarget, "變身目標");
    if (def.transformSource) pushRel(def.transformSource, "變身來源");
    if (def.avengerTarget) pushRel(def.avengerTarget, "離場召喚");
    if (def.summonSource) pushRel(def.summonSource, "召喚來源");

    // Mardroeme & Ermion <-> Berserkers
    if (def.abilities && def.abilities.includes("mardroeme")) {
      if (def.id === 503) {
        pushRel(515, "可觸發變身");
        pushRel(516, "變身結果");
      } else {
        pushRel(513, "可觸發變身");
        pushRel(514, "變身結果");
        pushRel(515, "可觸發變身");
        pushRel(516, "變身結果");
      }
    }
    if (def.abilities && def.abilities.includes("berserker")) {
      pushRel(526, "觸發卡");
      if (def.id === 515) pushRel(503, "英雄觸發");
    }

    // Muster / Summon group
    const mg = def.musterGroup || def.musterTarget || def.summonGroup;
    if (mg) {
      for (const other of Object.values(CARDS)) {
        if (other.id === def.id) continue;
        if (mg === "roach" && other.id === 214) pushRel(other.id, "集結夥伴");
        else if (other.musterGroup === mg || other.summonGroup === mg) pushRel(other.id, "同集結群組");
      }
    }
    if (def.id === 214) {
      pushRel(8, "集結來源");
      pushRel(3, "集結來源");
    }

    // Tight Bond group
    if (def.bondGroup) {
      for (const other of Object.values(CARDS)) {
        if (other.id !== def.id && other.bondGroup === def.bondGroup) {
          pushRel(other.id, "同緊密連結群組");
        }
      }
    }
    return related;
  }

  function getCanonicalCardMeta(cardOrId) {
    const def = typeof cardOrId === "object" && cardOrId ? (cardOrId.cardId != null ? getCardDef(cardOrId.cardId) : cardOrId) : getCardDef(cardOrId);
    if (!def) return null;
    const rowInfo = ROWS[def.row] || null;
    const abilities = getAbilityListForCard(def);
    const abilityIds = abilities.map(a => a.id);
    const metaTags = [];
    if (def.hero) metaTags.push("英雄");
    if (rowInfo) metaTags.push(rowInfo.shortZh);
    for (const ab of abilities) {
      if (ab.id === "hero" || ab.id === "agile") continue;
      if (!metaTags.includes(ab.nameZh)) metaTags.push(ab.nameZh);
    }
    const shortMetaLine = metaTags.join("・");
    const fullAbilityText = abilities.length
      ? abilities.map(a => `${a.nameZh}：${a.descZh}`).join(" ")
      : (def.type === "unit"
          ? `一般單位，提供 ${def.strength} 點基礎戰力，無額外特殊能力。`
          : (def.noteZh || "功能卡牌。"));
    const facKey = def.faction || def.deck || "neutral";
    const factionNameZh = FACTIONS[facKey] ? FACTIONS[facKey].nameZh : (facKey === "special" ? "特殊牌" : facKey === "weather" ? "天氣牌" : "中立");
    return {
      id: def.id,
      def,
      nameZh: def.nameZh,
      nameEn: def.nameEn || "",
      faction: def.faction,
      deck: def.deck,
      factionId: facKey,
      factionNameZh,
      expansion: def.expansion,
      type: def.type,
      row: def.row,
      allowedRows: def.allowedRows,
      rowNameZh: rowInfo ? rowInfo.nameZh : "",
      rowShortZh: rowInfo ? rowInfo.shortZh : "",
      rowIcon: rowInfo ? rowInfo.icon : "",
      strength: def.strength,
      basePower: def.basePower,
      baseStrength: def.type === "unit" ? def.strength : null,
      hero: !!def.hero,
      isHero: !!def.hero,
      isToken: !!def.isToken,
      abilities,
      abilityIds,
      metaTags,
      shortMetaLine,
      fullAbilityText,
      noteZh: def.noteZh || "",
      maxCopies: def.maxCopies || 1,
      deckEligible: def.deckEligible !== false,
      primaryAbilityIcon: getPrimaryAbilityIcon(def),
      thumbUrl: getCardThumb(def),
      fullUrl: getCardFull(def)
    };
  }

  function getAbilityListForCard(cardDef) {
    if (!cardDef) return [];
    const list = [];
    if (cardDef.hero) list.push(ABILITIES.hero);
    for (const ab of (cardDef.abilities || [])) {
      if (ab === "hero") continue;
      if (ABILITIES[ab]) list.push(ABILITIES[ab]);
    }
    return list;
  }

  function getPrimaryAbilityIcon(cardDef) {
    if (!cardDef) return "";
    const abs = cardDef.abilities || [];
    for (const ab of abs) {
      if (ab !== "hero" && ABILITIES[ab]) return ABILITIES[ab].icon;
    }
    if (cardDef.hero) return ABILITIES.hero.icon;
    return "";
  }

  function versionCardArt(path) {
    return /^assets\/cards\/(?:thumb|full)\/[a-z]+_\d+_/.test(path) ? `${path}?v=art.1` : path;
  }

  function getCardThumb(cardDef) {
    if (!cardDef) return "";
    return versionCardArt(cardDef.imgThumb || cardDef.img || cardDef.imagePath || "");
  }

  function getCardFull(cardDef) {
    if (!cardDef) return "";
    return versionCardArt(cardDef.imgFull || cardDef.imagePath || cardDef.img || "");
  }

  return {
    SCHEMA_VERSION,
    APP_VERSION,
    RULESET_VERSION,
    PLAY_MODES,
    ROWS,
    EXPANSIONS,
    CONTENT_SETS,
    ABILITIES,
    FACTIONS,
    CARDS,
    PREMADE_DECKS,
    ADVANCED_PREMADE_DECKS,
    STRATEGY_PRESETS,
    getCardDef,
    getCardByNameZh,
    getFactionLabelZh,
    getExpansionLabelZh,
    getPlayMode,
    getContentSet,
    isExpansionAllowed,
    getFactionLeaders,
    getAllLeaders,
    getDeckEligibleCards,
    getPremadeDeckForContentSet,
    getPremadeDeckForMode,
    validateDeck,
    getRelatedCards,
    getCanonicalCardMeta,
    getAbilityListForCard,
    getPrimaryAbilityIcon,
    getCardThumb,
    getCardFull
  };
})();
