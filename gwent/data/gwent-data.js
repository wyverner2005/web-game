"use strict";

window.GWENT_DATA = (function () {
  const ROWS = {
    close: { id: "close", nameZh: "近戰列", shortZh: "近戰", icon: "assets/icons/card_row_close.webp" },
    ranged: { id: "ranged", nameZh: "遠程列", shortZh: "遠程", icon: "assets/icons/card_row_ranged.webp" },
    siege: { id: "siege", nameZh: "攻城列", shortZh: "攻城", icon: "assets/icons/card_row_siege.webp" },
    agile: { id: "agile", nameZh: "敏捷（近戰／遠程）", shortZh: "敏捷", icon: "assets/icons/card_row_agile.webp" },
    special: { id: "special", nameZh: "特殊牌", shortZh: "特殊", icon: "assets/icons/card_special_horn.webp" },
    weather: { id: "weather", nameZh: "天氣牌", shortZh: "天氣", icon: "assets/icons/card_weather_clear.webp" },
    leader: { id: "leader", nameZh: "領袖牌", shortZh: "領袖", icon: "assets/icons/icon_leader_active.webp" }
  };

  const ABILITIES = {
    hero: {
      id: "hero",
      nameZh: "英雄",
      icon: "assets/icons/power_hero.webp",
      descZh: "免疫所有天氣牌、特殊牌（誘餌、灼燒、號角）、士氣提升、醫護復活與怪物陣營保留效果；戰力永遠固定為基礎值。"
    },
    spy: {
      id: "spy",
      nameZh: "間諜",
      icon: "assets/icons/card_ability_spy.webp",
      descZh: "部署到對手的對應戰列（戰力計入對手總分），並立即從我方牌庫抽 2 張牌。"
    },
    medic: {
      id: "medic",
      nameZh: "醫護",
      icon: "assets/icons/card_ability_medic.webp",
      descZh: "打出時，可從我方墓地選擇 1 張非英雄單位牌立即復活並打到場上（會觸發該牌能力）。"
    },
    muster: {
      id: "muster",
      nameZh: "集結",
      icon: "assets/icons/card_ability_muster.webp",
      descZh: "打出時，立即從牌庫與手牌中召喚所有同系列夥伴直接上場。"
    },
    bond: {
      id: "bond",
      nameZh: "緊密連結",
      icon: "assets/icons/card_ability_bond.webp",
      descZh: "同列中有 2 張以上同名單位時，該組所有同名單位的戰力乘以同名張數（2 張×2、3 張×3、4 張×4）。"
    },
    morale: {
      id: "morale",
      nameZh: "士氣提升",
      icon: "assets/icons/card_ability_morale.webp",
      descZh: "使同一列其他所有非英雄我方單位的戰力 +1（不含自己）。"
    },
    scorch: {
      id: "scorch",
      nameZh: "灼燒",
      icon: "assets/icons/card_ability_scorch.webp",
      descZh: "立即摧毀戰場上（不分敵我）當前戰力最高的所有非英雄單位（同分皆摧毀），使用後進入墓地。"
    },
    scorch_c: {
      id: "scorch_c",
      nameZh: "近戰灼燒",
      icon: "assets/icons/card_ability_scorch.webp",
      descZh: "若對手近戰列總戰力達到 10 以上（含英雄），摧毀對手近戰列當前戰力最高的非英雄單位（同分皆摧毀）。"
    },
    scorch_r: {
      id: "scorch_r",
      nameZh: "遠程灼燒",
      icon: "assets/icons/card_ability_scorch.webp",
      descZh: "若對手遠程列總戰力達到 10 以上（含英雄），摧毀對手遠程列當前戰力最高的非英雄單位（同分皆摧毀）。"
    },
    scorch_s: {
      id: "scorch_s",
      nameZh: "攻城灼燒",
      icon: "assets/icons/card_ability_scorch.webp",
      descZh: "若對手攻城列總戰力達到 10 以上（含英雄），摧毀對手攻城列當前戰力最高的非英雄單位（同分皆摧毀）。"
    },
    decoy: {
      id: "decoy",
      nameZh: "誘餌",
      icon: "assets/icons/card_ability_decoy.webp",
      descZh: "與我方戰場上 1 張非英雄、非召喚物單位交換位置，將該單位收回手牌；誘餌本身戰力為 0。"
    },
    horn: {
      id: "horn",
      nameZh: "指揮號角",
      icon: "assets/icons/card_ability_horn.webp",
      descZh: "使該列所有非英雄單位的戰力加倍（每列最多生效一次，不與領袖號角或丹德里恩疊加）。"
    },
    unit_horn: {
      id: "unit_horn",
      nameZh: "指揮號角（單位）",
      icon: "assets/icons/card_ability_horn.webp",
      descZh: "使同一列其他所有非英雄單位的戰力加倍（不含自己；若同列已有號角卡或領袖號角則不疊加）。"
    },
    agile: {
      id: "agile",
      nameZh: "敏捷",
      icon: "assets/icons/card_ability_agile.webp",
      descZh: "打出時可自由選擇部署於近戰列或遠程列；一旦上陣即無法自行移動。"
    },
    avenger: {
      id: "avenger",
      nameZh: "復仇者",
      icon: "assets/icons/card_ability_avenger.webp",
      descZh: "當此牌被移離戰場進入墓地（灼燒立即觸發、局末清場則於下局開局觸發），於我方近戰列召喚戰力 8 的「牛魔王護衛隊」（召喚物不會進入墓地或被誘餌回收）。"
    },
    frost: {
      id: "frost",
      nameZh: "刺骨冰霜",
      icon: "assets/icons/card_ability_frost.webp",
      descZh: "使雙方近戰列所有非英雄單位的基礎戰力降至 1。"
    },
    fog: {
      id: "fog",
      nameZh: "蔽日濃霧",
      icon: "assets/icons/card_ability_fog.webp",
      descZh: "使雙方遠程列所有非英雄單位的基礎戰力降至 1。"
    },
    rain: {
      id: "rain",
      nameZh: "傾盆大雨",
      icon: "assets/icons/card_ability_rain.webp",
      descZh: "使雙方攻城列所有非英雄單位的基礎戰力降至 1。"
    },
    clear: {
      id: "clear",
      nameZh: "晴空萬里",
      icon: "assets/icons/card_ability_clear.webp",
      descZh: "清除戰場上所有進行中的天氣效果（冰霜、濃霧、大雨）。"
    },
    foltest_siegemaster: {
      id: "foltest_siegemaster",
      nameZh: "攻城指揮（每場一次）",
      icon: "assets/icons/card_ability_horn.webp",
      descZh: "使我方攻城列所有非英雄單位戰力加倍（等同於攻城列指揮號角，若該列已有號角則無法重複施放）。"
    },
    emhyr_relentless: {
      id: "emhyr_relentless",
      nameZh: "無情掠奪（每場一次）",
      icon: "assets/icons/card_ability_medic.webp",
      descZh: "從對手的墓地中選擇 1 張非英雄單位牌，直接加入我方手牌。"
    },
    eredin_commander: {
      id: "eredin_commander",
      nameZh: "狂獵衝鋒（每場一次）",
      icon: "assets/icons/card_ability_horn.webp",
      descZh: "使我方近戰列所有非英雄單位戰力加倍（等同於近戰列指揮號角，若該列已有號角則無法重複施放）。"
    },
    francesca_hope: {
      id: "francesca_hope",
      nameZh: "精靈機動（每場一次）",
      icon: "assets/icons/card_ability_agile.webp",
      descZh: "將我方場上所有敏捷單位自動移動至能獲得更高戰力的列（近戰或遠程）。"
    }
  };

  const FACTIONS = {
    realms: {
      id: "realms",
      nameZh: "北方領域",
      nameEn: "Northern Realms",
      color: "#2b5b9e",
      shield: "assets/icons/deck_shield_realms.webp",
      cardBack: "assets/icons/deck_back_realms.webp",
      perkTitleZh: "勝局補牌",
      perkDescZh: "每贏得一局，立即從牌庫額外抽 1 張牌。",
      styleDescZh: "擅長攻城火力、緊密連結爆點與多名低戰力間諜搶牌差。",
      leaderId: 24
    },
    nilfgaard: {
      id: "nilfgaard",
      nameZh: "尼弗迦德帝國",
      nameEn: "Nilfgaardian Empire",
      color: "#8a6d28",
      shield: "assets/icons/deck_shield_nilfgaard.webp",
      cardBack: "assets/icons/deck_back_nilfgaard.webp",
      perkTitleZh: "平局制勝",
      perkDescZh: "任何以平手收場的回合皆判我方獲勝（對手同為尼弗迦德時抵銷）。",
      styleDescZh: "擁有大量間諜、醫護與高基礎戰力精銳，控制與資源續航極強。",
      leaderId: 59
    },
    monsters: {
      id: "monsters",
      nameZh: "怪物",
      nameEn: "Monsters",
      color: "#8e2424",
      shield: "assets/icons/deck_shield_monsters.webp",
      cardBack: "assets/icons/deck_back_monsters.webp",
      perkTitleZh: "殘兵續戰",
      perkDescZh: "每局結束後，隨機保留我方場上 1 張非英雄單位留在戰場進入下一局。",
      styleDescZh: "以大量集結群體瞬間鋪場壓迫對手，擅長近戰爆發。",
      leaderId: 93
    },
    scoiatael: {
      id: "scoiatael",
      nameZh: "松鼠黨",
      nameEn: "Scoia'tael",
      color: "#2d6a4f",
      shield: "assets/icons/deck_shield_scoiatael.webp",
      cardBack: "assets/icons/deck_back_scoiatael.webp",
      perkTitleZh: "先攻主導",
      perkDescZh: "對局開始時由我方決定哪一方先手（對手同為松鼠黨時擲幣決定）。",
      styleDescZh: "主打敏捷靈活換列、多段醫護、士氣提升與多樣灼燒反制。",
      leaderId: 143
    }
  };

  // All 84 authentic Witcher 3 classic cards used in the 4 official premade decks (+ Bovine Defense Force token)
  const CARDS = {
    0: {
      id: 0, nameZh: "神秘精靈", nameEn: "Mysterious Elf", deck: "neutral", type: "unit",
      row: "close", strength: 0, hero: true, abilities: ["spy"],
      img: "assets/cards/thumb/neutral_mysterious_elf.webp",
      noteZh: "0 戰力英雄間諜，送給對手完全不加分卻能白抽 2 張牌，且無法被對手誘餌回收。"
    },
    1: {
      id: 1, nameZh: "誘餌", nameEn: "Decoy", deck: "special", type: "special",
      row: "special", strength: 0, hero: false, abilities: ["decoy"],
      img: "assets/cards/thumb/special_decoy.webp",
      noteZh: "可收回對手打過來的間諜、重複利用醫護或灼燒單位，也能在對手即將讓局時拖回合。"
    },
    2: {
      id: 2, nameZh: "刺骨冰霜", nameEn: "Biting Frost", deck: "weather", type: "weather",
      row: "weather", strength: 0, hero: false, abilities: ["frost"], weatherType: "frost",
      img: "assets/cards/thumb/weather_frost.webp"
    },
    3: {
      id: 3, nameZh: "希里", nameEn: "Cirilla Fiona Elen Riannon", deck: "neutral", type: "unit",
      row: "close", strength: 15, hero: true, abilities: ["muster"], musterTarget: "roach",
      img: "assets/cards/thumb/neutral_ciri.webp",
      noteZh: "15 戰力強力英雄；若牌庫或手牌中有「蘿蔔」，會一併集結上場。"
    },
    4: {
      id: 4, nameZh: "晴空萬里", nameEn: "Clear Weather", deck: "weather", type: "weather",
      row: "weather", strength: 0, hero: false, abilities: ["clear"], weatherType: "clear",
      img: "assets/cards/thumb/weather_clear.webp"
    },
    5: {
      id: 5, nameZh: "指揮號角", nameEn: "Commander's Horn", deck: "special", type: "special",
      row: "special", strength: 0, hero: false, abilities: ["horn"],
      img: "assets/cards/thumb/special_horn.webp"
    },
    6: {
      id: 6, nameZh: "丹德里恩", nameEn: "Dandelion", deck: "neutral", type: "unit",
      row: "close", strength: 2, hero: false, abilities: ["unit_horn"],
      img: "assets/cards/thumb/neutral_dandelion.webp"
    },
    8: {
      id: 8, nameZh: "利維亞的傑洛特", nameEn: "Geralt of Rivia", deck: "neutral", type: "unit",
      row: "close", strength: 15, hero: true, abilities: ["muster"], musterTarget: "roach",
      img: "assets/cards/thumb/neutral_geralt.webp",
      noteZh: "15 戰力強力英雄；若牌庫或手牌中有「蘿蔔」，會一併集結上場。"
    },
    9: {
      id: 9, nameZh: "蔽日濃霧", nameEn: "Impenetrable Fog", deck: "weather", type: "weather",
      row: "weather", strength: 0, hero: false, abilities: ["fog"], weatherType: "fog",
      img: "assets/cards/thumb/weather_fog.webp"
    },
    10: {
      id: 10, nameZh: "灼燒", nameEn: "Scorch", deck: "special", type: "special",
      row: "special", strength: 0, hero: false, abilities: ["scorch"],
      img: "assets/cards/thumb/special_scorch.webp",
      noteZh: "注意：會同時計算我方單位！若我方非英雄單位是全場最高，也會一併被燒毀。"
    },
    11: {
      id: 11, nameZh: "傾盆大雨", nameEn: "Torrential Rain", deck: "weather", type: "weather",
      row: "weather", strength: 0, hero: false, abilities: ["rain"], weatherType: "rain",
      img: "assets/cards/thumb/weather_rain.webp"
    },
    12: {
      id: 12, nameZh: "特莉絲・梅莉葛德", nameEn: "Triss Merigold", deck: "neutral", type: "unit",
      row: "close", strength: 7, hero: true, abilities: [],
      img: "assets/cards/thumb/neutral_triss.webp"
    },
    14: {
      id: 14, nameZh: "維倫特瑞坦梅斯", nameEn: "Villentretenmerth", deck: "neutral", type: "unit",
      row: "close", strength: 7, hero: false, abilities: ["scorch_c"],
      img: "assets/cards/thumb/neutral_villen.webp"
    },
    15: {
      id: 15, nameZh: "溫格堡的葉奈法", nameEn: "Yennefer of Vengerberg", deck: "neutral", type: "unit",
      row: "ranged", strength: 7, hero: true, abilities: ["medic"],
      img: "assets/cards/thumb/neutral_yennefer.webp"
    },
    17: {
      id: 17, nameZh: "歐吉爾德・伊佛瑞克", nameEn: "Olgierd von Everec", deck: "neutral", type: "unit",
      row: "agile", strength: 6, hero: false, abilities: ["morale"],
      img: "assets/cards/thumb/neutral_olgierd.webp"
    },
    18: {
      id: 18, nameZh: "剛特・歐迪姆", nameEn: "Gaunter O'Dimm", deck: "neutral", type: "unit",
      row: "siege", strength: 2, hero: false, abilities: ["muster"], musterTarget: "gaunter_darkness",
      img: "assets/cards/thumb/neutral_gaunter_odimm.webp",
      noteZh: "打出時召喚牌庫與手牌中所有「剛特・歐迪姆：黑暗」至遠程列。"
    },
    19: {
      id: 19, nameZh: "剛特・歐迪姆：黑暗", nameEn: "Gaunter O'Dimm - Darkness", deck: "neutral", type: "unit",
      row: "ranged", strength: 4, hero: false, abilities: ["muster"], musterTag: "gaunter_darkness", musterTarget: "gaunter_darkness",
      img: "assets/cards/thumb/neutral_gaunter_odimm_darkness.webp",
      noteZh: "打出時召喚牌庫與手牌中其他所有「剛特・歐迪姆：黑暗」（不會反召本體）。"
    },
    20: {
      id: 20, nameZh: "乳牛", nameEn: "Cow", deck: "neutral", type: "unit",
      row: "ranged", strength: 0, hero: false, abilities: ["avenger"],
      img: "assets/cards/thumb/neutral_cow.webp"
    },
    21: {
      id: 21, nameZh: "牛魔王護衛隊", nameEn: "Bovine Defense Force", deck: "neutral", type: "unit",
      row: "close", strength: 8, hero: false, abilities: [], isToken: true,
      img: "assets/cards/thumb/neutral_chort.webp",
      noteZh: "由「乳牛」復仇者能力召喚的 8 戰力衍生物；離開戰場時會直接消散，不會進入墓地或被誘餌回收。"
    },
    24: {
      id: 24, nameZh: "弗爾泰斯特・攻城大師", nameEn: "Foltest - The Siegemaster", deck: "realms", type: "leader",
      row: "leader", strength: 0, hero: false, abilities: ["foltest_siegemaster"],
      img: "assets/cards/thumb/realms_foltest_copper.webp"
    },
    27: {
      id: 27, nameZh: "弩砲", nameEn: "Ballista", deck: "realms", type: "unit",
      row: "siege", strength: 6, hero: false, abilities: [],
      img: "assets/cards/thumb/realms_ballista.webp"
    },
    28: {
      id: 28, nameZh: "藍衣鐵衛突擊隊", nameEn: "Blue Stripes Commando", deck: "realms", type: "unit",
      row: "close", strength: 4, hero: false, abilities: ["bond"], bondGroup: "blue_stripes",
      img: "assets/cards/thumb/realms_blue_stripes.webp"
    },
    29: {
      id: 29, nameZh: "投石車", nameEn: "Catapult", deck: "realms", type: "unit",
      row: "siege", strength: 8, hero: false, abilities: ["bond"], bondGroup: "catapult",
      img: "assets/cards/thumb/realms_catapult_1.webp"
    },
    30: {
      id: 30, nameZh: "克林弗德獵龍人", nameEn: "Crinfrid Reavers Dragon Hunter", deck: "realms", type: "unit",
      row: "ranged", strength: 5, hero: false, abilities: ["bond"], bondGroup: "crinfrid",
      img: "assets/cards/thumb/realms_crinfrid.webp"
    },
    32: {
      id: 32, nameZh: "褐旗軍醫官", nameEn: "Dun Banner Medic", deck: "realms", type: "unit",
      row: "siege", strength: 5, hero: false, abilities: ["medic"],
      img: "assets/cards/thumb/realms_banner_nurse.webp"
    },
    33: {
      id: 33, nameZh: "伊斯特拉德・蒂森", nameEn: "Esterad Thyssen", deck: "realms", type: "unit",
      row: "close", strength: 10, hero: true, abilities: [],
      img: "assets/cards/thumb/realms_esterad.webp"
    },
    34: {
      id: 34, nameZh: "約翰・納塔利斯", nameEn: "John Natalis", deck: "realms", type: "unit",
      row: "close", strength: 10, hero: true, abilities: [],
      img: "assets/cards/thumb/realms_natalis.webp"
    },
    39: {
      id: 39, nameZh: "菲麗芭・艾哈特", nameEn: "Philippa Eilhart", deck: "realms", type: "unit",
      row: "ranged", strength: 10, hero: true, abilities: [],
      img: "assets/cards/thumb/realms_philippa.webp"
    },
    41: {
      id: 41, nameZh: "史坦尼斯王子", nameEn: "Prince Stennis", deck: "realms", type: "unit",
      row: "close", strength: 5, hero: false, abilities: ["spy"],
      img: "assets/cards/thumb/realms_stennis.webp"
    },
    45: {
      id: 45, nameZh: "攻城塔", nameEn: "Siege Tower", deck: "realms", type: "unit",
      row: "siege", strength: 6, hero: false, abilities: [],
      img: "assets/cards/thumb/realms_siege_tower.webp"
    },
    47: {
      id: 47, nameZh: "西吉斯蒙德・迪科斯徹", nameEn: "Sigismund Dijkstra", deck: "realms", type: "unit",
      row: "close", strength: 4, hero: false, abilities: ["spy"],
      img: "assets/cards/thumb/realms_dijkstra.webp"
    },
    49: {
      id: 49, nameZh: "薩勒", nameEn: "Thaler", deck: "realms", type: "unit",
      row: "siege", strength: 1, hero: false, abilities: ["spy"],
      img: "assets/cards/thumb/realms_thaler.webp"
    },
    51: {
      id: 51, nameZh: "弗農・羅契", nameEn: "Vernon Roche", deck: "realms", type: "unit",
      row: "close", strength: 10, hero: true, abilities: [],
      img: "assets/cards/thumb/realms_vernon.webp"
    },
    54: {
      id: 54, nameZh: "巨型投石機", nameEn: "Trebuchet", deck: "realms", type: "unit",
      row: "siege", strength: 6, hero: false, abilities: [],
      img: "assets/cards/thumb/realms_trebuchet.webp"
    },
    55: {
      id: 55, nameZh: "巨型投石機", nameEn: "Trebuchet", deck: "realms", type: "unit",
      row: "siege", strength: 6, hero: false, abilities: [],
      img: "assets/cards/thumb/realms_trebuchet_1.webp"
    },
    59: {
      id: 59, nameZh: "恩希爾・無情者", nameEn: "Emhyr var Emreis - The Relentless", deck: "nilfgaard", type: "leader",
      row: "leader", strength: 0, hero: false, abilities: ["emhyr_relentless"],
      img: "assets/cards/thumb/nilfgaard_emhyr_gold.webp"
    },
    63: {
      id: 63, nameZh: "黑步兵弓箭手", nameEn: "Black Infantry Archer", deck: "nilfgaard", type: "unit",
      row: "ranged", strength: 10, hero: false, abilities: [],
      img: "assets/cards/thumb/nilfgaard_black_archer.webp"
    },
    64: {
      id: 64, nameZh: "黑步兵弓箭手", nameEn: "Black Infantry Archer", deck: "nilfgaard", type: "unit",
      row: "ranged", strength: 10, hero: false, abilities: [],
      img: "assets/cards/thumb/nilfgaard_black_archer_1.webp"
    },
    67: {
      id: 67, nameZh: "艾托利亞輔助弓手", nameEn: "Etolian Auxiliary Archers", deck: "nilfgaard", type: "unit",
      row: "ranged", strength: 1, hero: false, abilities: ["medic"],
      img: "assets/cards/thumb/nilfgaard_archer_support.webp"
    },
    68: {
      id: 68, nameZh: "艾托利亞輔助弓手", nameEn: "Etolian Auxiliary Archers", deck: "nilfgaard", type: "unit",
      row: "ranged", strength: 1, hero: false, abilities: ["medic"],
      img: "assets/cards/thumb/nilfgaard_archer_support_1.webp"
    },
    70: {
      id: 70, nameZh: "重型瑟瑞卡尼亞火蠍弩", nameEn: "Heavy Zerrikanian Fire Scorpion", deck: "nilfgaard", type: "unit",
      row: "siege", strength: 10, hero: false, abilities: [],
      img: "assets/cards/thumb/nilfgaard_heavy_zerri.webp"
    },
    71: {
      id: 71, nameZh: "帝國旅衛隊", nameEn: "Impera Brigade Guard", deck: "nilfgaard", type: "unit",
      row: "close", strength: 3, hero: false, abilities: ["bond"], bondGroup: "impera_brigade",
      img: "assets/cards/thumb/nilfgaard_imperal_brigade.webp"
    },
    73: {
      id: 73, nameZh: "門諾・寇赫倫", nameEn: "Menno Coehoorn", deck: "nilfgaard", type: "unit",
      row: "close", strength: 10, hero: true, abilities: ["medic"],
      img: "assets/cards/thumb/nilfgaard_menno.webp"
    },
    75: {
      id: 75, nameZh: "莫爾凡・符里斯", nameEn: "Morvran Voorhis", deck: "nilfgaard", type: "unit",
      row: "siege", strength: 10, hero: true, abilities: [],
      img: "assets/cards/thumb/nilfgaard_moorvran.webp"
    },
    81: {
      id: 81, nameZh: "希拉德・費茲－奧斯特倫", nameEn: "Shilard Fitz-Oesterlen", deck: "nilfgaard", type: "unit",
      row: "close", strength: 7, hero: false, abilities: ["spy"],
      img: "assets/cards/thumb/nilfgaard_shilard.webp"
    },
    83: {
      id: 83, nameZh: "攻城技師", nameEn: "Siege Technician", deck: "nilfgaard", type: "unit",
      row: "siege", strength: 0, hero: false, abilities: ["medic"],
      img: "assets/cards/thumb/nilfgaard_siege_support.webp"
    },
    84: {
      id: 84, nameZh: "史蒂芬・史凱倫", nameEn: "Stefan Skellen", deck: "nilfgaard", type: "unit",
      row: "close", strength: 9, hero: false, abilities: ["spy"],
      img: "assets/cards/thumb/nilfgaard_stefan.webp"
    },
    88: {
      id: 88, nameZh: "瓦提爾・德・李道克斯", nameEn: "Vattier de Rideaux", deck: "nilfgaard", type: "unit",
      row: "close", strength: 4, hero: false, abilities: ["spy"],
      img: "assets/cards/thumb/nilfgaard_vattier.webp"
    },
    90: {
      id: 90, nameZh: "年輕特使", nameEn: "Young Emissary", deck: "nilfgaard", type: "unit",
      row: "close", strength: 5, hero: false, abilities: ["bond"], bondGroup: "young_emissary",
      img: "assets/cards/thumb/nilfgaard_young_emissary.webp"
    },
    91: {
      id: 91, nameZh: "年輕特使", nameEn: "Young Emissary", deck: "nilfgaard", type: "unit",
      row: "close", strength: 5, hero: false, abilities: ["bond"], bondGroup: "young_emissary",
      img: "assets/cards/thumb/nilfgaard_young_emissary_1.webp"
    },
    93: {
      id: 93, nameZh: "艾瑞汀・狂獵指揮官", nameEn: "Eredin - Commander of the Red Riders", deck: "monsters", type: "leader",
      row: "leader", strength: 0, hero: false, abilities: ["eredin_commander"],
      img: "assets/cards/thumb/monsters_eredin_silver.webp"
    },
    98: {
      id: 98, nameZh: "蟹蜘蛛", nameEn: "Arachas", deck: "monsters", type: "unit",
      row: "close", strength: 4, hero: false, abilities: ["muster"], musterTag: "arachas", musterTarget: "arachas",
      img: "assets/cards/thumb/monsters_arachas.webp"
    },
    99: {
      id: 99, nameZh: "蟹蜘蛛", nameEn: "Arachas", deck: "monsters", type: "unit",
      row: "close", strength: 4, hero: false, abilities: ["muster"], musterTag: "arachas", musterTarget: "arachas",
      img: "assets/cards/thumb/monsters_arachas_1.webp"
    },
    100: {
      id: 100, nameZh: "蟹蜘蛛", nameEn: "Arachas", deck: "monsters", type: "unit",
      row: "close", strength: 4, hero: false, abilities: ["muster"], musterTag: "arachas", musterTarget: "arachas",
      img: "assets/cards/thumb/monsters_arachas_2.webp"
    },
    101: {
      id: 101, nameZh: "蟹蜘蛛巨獸", nameEn: "Arachas - Behemoth", deck: "monsters", type: "unit",
      row: "siege", strength: 6, hero: false, abilities: ["muster"], musterTarget: "arachas",
      img: "assets/cards/thumb/monsters_arachas_behemoth.webp",
      noteZh: "打出時召喚牌庫與手牌中所有「蟹蜘蛛」至近戰列。"
    },
    102: {
      id: 102, nameZh: "屍嬰", nameEn: "Botchling", deck: "monsters", type: "unit",
      row: "close", strength: 4, hero: false, abilities: [],
      img: "assets/cards/thumb/monsters_poroniec.webp"
    },
    105: {
      id: 105, nameZh: "老巫嫗：煮婆", nameEn: "Crone - Brewess", deck: "monsters", type: "unit",
      row: "close", strength: 6, hero: false, abilities: ["muster"], musterTag: "crone", musterTarget: "crone",
      img: "assets/cards/thumb/monsters_witch_velen.webp"
    },
    106: {
      id: 106, nameZh: "老巫嫗：織婆", nameEn: "Crone - Weavess", deck: "monsters", type: "unit",
      row: "close", strength: 6, hero: false, abilities: ["muster"], musterTag: "crone", musterTarget: "crone",
      img: "assets/cards/thumb/monsters_witch_velen_1.webp"
    },
    107: {
      id: 107, nameZh: "老巫嫗：呢喃婆", nameEn: "Crone - Whispess", deck: "monsters", type: "unit",
      row: "close", strength: 6, hero: false, abilities: ["muster"], musterTag: "crone", musterTarget: "crone",
      img: "assets/cards/thumb/monsters_witch_velen_2.webp"
    },
    124: {
      id: 124, nameZh: "伊勒瑞斯", nameEn: "Imlerith", deck: "monsters", type: "unit",
      row: "close", strength: 10, hero: true, abilities: [],
      img: "assets/cards/thumb/monsters_imlerith.webp"
    },
    125: {
      id: 125, nameZh: "巨章魚怪", nameEn: "Kayran", deck: "monsters", type: "unit",
      row: "agile", strength: 8, hero: true, abilities: ["morale"],
      img: "assets/cards/thumb/monsters_kayran.webp"
    },
    127: {
      id: 127, nameZh: "孽鬼", nameEn: "Nekker", deck: "monsters", type: "unit",
      row: "close", strength: 2, hero: false, abilities: ["muster"], musterTag: "nekker", musterTarget: "nekker",
      img: "assets/cards/thumb/monsters_nekker.webp"
    },
    128: {
      id: 128, nameZh: "孽鬼", nameEn: "Nekker", deck: "monsters", type: "unit",
      row: "close", strength: 2, hero: false, abilities: ["muster"], musterTag: "nekker", musterTarget: "nekker",
      img: "assets/cards/thumb/monsters_nekker_1.webp"
    },
    129: {
      id: 129, nameZh: "孽鬼", nameEn: "Nekker", deck: "monsters", type: "unit",
      row: "close", strength: 2, hero: false, abilities: ["muster"], musterTag: "nekker", musterTarget: "nekker",
      img: "assets/cards/thumb/monsters_nekker_2.webp"
    },
    131: {
      id: 131, nameZh: "吸血鬼：布魯克薩", nameEn: "Vampire - Bruxa", deck: "monsters", type: "unit",
      row: "close", strength: 4, hero: false, abilities: ["muster"], musterTag: "vampire", musterTarget: "vampire",
      img: "assets/cards/thumb/monsters_bruxa.webp"
    },
    132: {
      id: 132, nameZh: "吸血鬼：血魔", nameEn: "Vampire - Ekimmara", deck: "monsters", type: "unit",
      row: "close", strength: 4, hero: false, abilities: ["muster"], musterTag: "vampire", musterTarget: "vampire",
      img: "assets/cards/thumb/monsters_ekkima.webp"
    },
    133: {
      id: 133, nameZh: "吸血鬼：蝠翼魔", nameEn: "Vampire - Fleder", deck: "monsters", type: "unit",
      row: "close", strength: 4, hero: false, abilities: ["muster"], musterTag: "vampire", musterTarget: "vampire",
      img: "assets/cards/thumb/monsters_fleder.webp"
    },
    134: {
      id: 134, nameZh: "吸血鬼：加爾凱因", nameEn: "Vampire - Garkain", deck: "monsters", type: "unit",
      row: "close", strength: 4, hero: false, abilities: ["muster"], musterTag: "vampire", musterTarget: "vampire",
      img: "assets/cards/thumb/monsters_garkain.webp"
    },
    135: {
      id: 135, nameZh: "吸血鬼：卡塔坎", nameEn: "Vampire - Katakan", deck: "monsters", type: "unit",
      row: "close", strength: 5, hero: false, abilities: ["muster"], musterTag: "vampire", musterTarget: "vampire",
      img: "assets/cards/thumb/monsters_katakan.webp"
    },
    138: {
      id: 138, nameZh: "巨蟾王子", nameEn: "Toad", deck: "monsters", type: "unit",
      row: "ranged", strength: 7, hero: false, abilities: ["scorch_r"],
      img: "assets/cards/thumb/monsters_toad.webp"
    },
    143: {
      id: 143, nameZh: "法蘭西絲卡・艾恩・希迪的希望", nameEn: "Francesca Findabair - Hope of the Aen Seidhe", deck: "scoiatael", type: "leader",
      row: "leader", strength: 0, hero: false, abilities: ["francesca_hope"],
      img: "assets/cards/thumb/scoiatael_francesca_hope_of_the_aen_seidhe.webp"
    },
    148: {
      id: 148, nameZh: "多爾・布雷坦納斥候", nameEn: "Dol Blathanna Scout", deck: "scoiatael", type: "unit",
      row: "agile", strength: 6, hero: false, abilities: [],
      img: "assets/cards/thumb/scoiatael_dol_infantry.webp"
    },
    149: {
      id: 149, nameZh: "多爾・布雷坦納斥候", nameEn: "Dol Blathanna Scout", deck: "scoiatael", type: "unit",
      row: "agile", strength: 6, hero: false, abilities: [],
      img: "assets/cards/thumb/scoiatael_dol_infantry_1.webp"
    },
    150: {
      id: 150, nameZh: "多爾・布雷坦納斥候", nameEn: "Dol Blathanna Scout", deck: "scoiatael", type: "unit",
      row: "agile", strength: 6, hero: false, abilities: [],
      img: "assets/cards/thumb/scoiatael_dol_infantry_2.webp"
    },
    158: {
      id: 158, nameZh: "菲拉凡德雷", nameEn: "Filavandrel aen Fidhail", deck: "scoiatael", type: "unit",
      row: "agile", strength: 6, hero: false, abilities: [],
      img: "assets/cards/thumb/scoiatael_filavandrel.webp"
    },
    159: {
      id: 159, nameZh: "哈維卡治療師", nameEn: "Havekar Healer", deck: "scoiatael", type: "unit",
      row: "ranged", strength: 0, hero: false, abilities: ["medic"],
      img: "assets/cards/thumb/scoiatael_havekar_nurse.webp"
    },
    160: {
      id: 160, nameZh: "哈維卡治療師", nameEn: "Havekar Healer", deck: "scoiatael", type: "unit",
      row: "ranged", strength: 0, hero: false, abilities: ["medic"],
      img: "assets/cards/thumb/scoiatael_havekar_nurse_1.webp"
    },
    162: {
      id: 162, nameZh: "哈維卡走私者", nameEn: "Havekar Smuggler", deck: "scoiatael", type: "unit",
      row: "close", strength: 5, hero: false, abilities: ["muster"], musterTag: "havekar_smuggler", musterTarget: "havekar_smuggler",
      img: "assets/cards/thumb/scoiatael_havekar_support.webp"
    },
    163: {
      id: 163, nameZh: "哈維卡走私者", nameEn: "Havekar Smuggler", deck: "scoiatael", type: "unit",
      row: "close", strength: 5, hero: false, abilities: ["muster"], musterTag: "havekar_smuggler", musterTarget: "havekar_smuggler",
      img: "assets/cards/thumb/scoiatael_havekar_support_1.webp"
    },
    164: {
      id: 164, nameZh: "哈維卡走私者", nameEn: "Havekar Smuggler", deck: "scoiatael", type: "unit",
      row: "close", strength: 5, hero: false, abilities: ["muster"], musterTag: "havekar_smuggler", musterTarget: "havekar_smuggler",
      img: "assets/cards/thumb/scoiatael_havekar_support_2.webp"
    },
    167: {
      id: 167, nameZh: "伊森格林", nameEn: "Isengrim Faoiltiarna", deck: "scoiatael", type: "unit",
      row: "close", strength: 10, hero: true, abilities: ["morale"],
      img: "assets/cards/thumb/scoiatael_isengrim.webp"
    },
    173: {
      id: 173, nameZh: "米爾瓦", nameEn: "Milva", deck: "scoiatael", type: "unit",
      row: "ranged", strength: 10, hero: false, abilities: ["morale"],
      img: "assets/cards/thumb/scoiatael_milva.webp"
    },
    213: {
      id: 213, nameZh: "席魯", nameEn: "Schirru", deck: "scoiatael", type: "unit",
      row: "siege", strength: 8, hero: false, abilities: ["scorch_s"],
      img: "assets/cards/thumb/scoiatael_schirru.webp"
    },
    214: {
      id: 214, nameZh: "蘿蔔", nameEn: "Roach", deck: "neutral", type: "unit",
      row: "close", strength: 3, hero: false, abilities: [], musterTag: "roach",
      img: "assets/cards/thumb/neutral_roach.webp",
      noteZh: "當打出「傑洛特」或「希里」時，會自動從牌庫或手牌集結到近戰列。"
    }
  };

  // Official premade decks directly from 04_data/classic/decks.js (no invented cards)
  const PREMADE_DECKS = {
    realms: {
      faction: "realms",
      leaderId: 24,
      entries: [
        [5, 1], [1, 3], [2, 1], [4, 1], [9, 1], [11, 1],
        [3, 1], [8, 1], [33, 1], [34, 1], [39, 1], [51, 1],
        [29, 2], [12, 1], [14, 1], [15, 1], [27, 1], [17, 1],
        [45, 1], [54, 1], [55, 1], [30, 3], [32, 1], [41, 1],
        [28, 3], [19, 3], [47, 1], [6, 1], [18, 1], [49, 1],
        [0, 1], [214, 1]
      ]
    },
    nilfgaard: {
      faction: "nilfgaard",
      leaderId: 59,
      entries: [
        [5, 1], [1, 3], [10, 1], [2, 1], [4, 1], [9, 1], [11, 1],
        [3, 1], [8, 1], [63, 1], [64, 1], [70, 1], [73, 1], [75, 1],
        [84, 1], [81, 1], [14, 1], [15, 1], [17, 1], [90, 1], [91, 1],
        [19, 3], [88, 1], [71, 4], [6, 1], [18, 1], [67, 1], [68, 1],
        [0, 1], [83, 1], [214, 1]
      ]
    },
    monsters: {
      faction: "monsters",
      leaderId: 93,
      entries: [
        [5, 1], [1, 3], [10, 1], [4, 1], [9, 1], [11, 1],
        [3, 1], [8, 1], [124, 1], [125, 1], [138, 1], [14, 1], [15, 1],
        [101, 1], [105, 1], [106, 1], [107, 1], [17, 1], [135, 1],
        [98, 1], [99, 1], [100, 1], [102, 1], [19, 3],
        [131, 1], [132, 1], [133, 1], [134, 1],
        [6, 1], [18, 1], [127, 1], [128, 1], [129, 1], [0, 1]
      ]
    },
    scoiatael: {
      faction: "scoiatael",
      leaderId: 143,
      entries: [
        [5, 1], [1, 3], [10, 1], [2, 1], [4, 1], [9, 1], [11, 1],
        [3, 1], [8, 1], [167, 1], [173, 1], [213, 1], [14, 1], [15, 1],
        [148, 1], [149, 1], [150, 1], [158, 1], [17, 1],
        [162, 1], [163, 1], [164, 1], [19, 3],
        [6, 1], [18, 1], [20, 1], [159, 1], [160, 1], [0, 1]
      ]
    }
  };


  function getCardThumb(cardDef) {
    if (!cardDef || !cardDef.img) return "";
    return cardDef.imgThumb || cardDef.img;
  }

  function getCardFull(cardDef) {
    if (!cardDef || !cardDef.img) return "";
    if (cardDef.imgFull) return cardDef.imgFull;
    return cardDef.img.replace("assets/cards/thumb/", "assets/cards/full/");
  }

  Object.keys(CARDS).forEach(function (k) {
    var c = CARDS[k];
    if (c && c.img) {
      c.imgThumb = c.img;
      c.imgFull = c.img.replace("assets/cards/thumb/", "assets/cards/full/");
    }
  });

  function getCardDef(cardId) {
    return CARDS[cardId] || null;
  }

  function getAbilityListForCard(cardDef) {
    const list = [];
    if (!cardDef) return list;
    if (cardDef.hero) list.push(ABILITIES.hero);
    if (cardDef.row === "agile") list.push(ABILITIES.agile);
    for (const ab of cardDef.abilities || []) {
      if (ABILITIES[ab]) list.push(ABILITIES[ab]);
    }
    return list;
  }

  function getPrimaryAbilityIcon(cardDef) {
    if (!cardDef) return null;
    const abs = cardDef.abilities || [];
    if (abs.length > 0) {
      const first = abs[0];
      if (first === "unit_horn") return ABILITIES.horn.icon;
      if (ABILITIES[first]) return ABILITIES[first].icon;
    }
    if (cardDef.row === "agile") return ABILITIES.agile.icon;
    if (cardDef.hero) return ABILITIES.hero.icon;
    return null;
  }

  const NAME_ZH_INDEX = {};
  Object.values(CARDS).forEach(function (c) {
    if (c && c.nameZh && !NAME_ZH_INDEX[c.nameZh]) {
      NAME_ZH_INDEX[c.nameZh] = c.id;
    }
  });

  function getCardByNameZh(nameZh) {
    if (!nameZh) return null;
    const id = NAME_ZH_INDEX[nameZh];
    return id !== undefined ? CARDS[id] : null;
  }

  function getFactionLabelZh(deckId) {
    if (FACTIONS[deckId]) return FACTIONS[deckId].nameZh;
    if (deckId === "neutral") return "中立";
    if (deckId === "special") return "特殊牌";
    if (deckId === "weather") return "天氣牌";
    return "未知";
  }

  /**
   * Single Source of Truth: Canonical card metadata consumed by Battlefield,
   * Card Codex, Mulligan, Hand, Viewer, Quick Info, and AI.
   */
  function getCanonicalCardMeta(cardIdOrDef) {
    const def = typeof cardIdOrDef === "object" && cardIdOrDef !== null
      ? cardIdOrDef
      : getCardDef(cardIdOrDef);
    if (!def) return null;

    const rowInfo = ROWS[def.row] || null;
    const abilities = getAbilityListForCard(def);
    const abilityIds = abilities.map(a => a.id);

    // Consistent short tag list: Hero (if hero) -> Row -> other abilities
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
          : "功能卡牌。");

    return {
      id: def.id,
      def,
      nameZh: def.nameZh,
      nameEn: def.nameEn || "",
      factionId: def.deck,
      factionNameZh: getFactionLabelZh(def.deck),
      type: def.type,
      row: def.row,
      rowNameZh: rowInfo ? rowInfo.nameZh : "",
      rowShortZh: rowInfo ? rowInfo.shortZh : "",
      rowIcon: rowInfo ? rowInfo.icon : "",
      baseStrength: def.type === "unit" ? def.strength : null,
      isHero: !!def.hero,
      isToken: !!def.isToken,
      abilities,
      abilityIds,
      metaTags,
      shortMetaLine,
      fullAbilityText,
      noteZh: def.noteZh || "",
      primaryAbilityIcon: getPrimaryAbilityIcon(def),
      thumbUrl: getCardThumb(def),
      fullUrl: getCardFull(def)
    };
  }

  return {
    ROWS,
    ABILITIES,
    FACTIONS,
    CARDS,
    PREMADE_DECKS,
    getCardDef,
    getCardByNameZh,
    getFactionLabelZh,
    getCanonicalCardMeta,
    getAbilityListForCard,
    getPrimaryAbilityIcon,
    getCardThumb,
    getCardFull
  };
})();
