// Verified original 40 + 5 faction cards. Common rules and Ion Cannon use Portal 2025.
export const OFFICIAL_FACTIONS = [
  {
    "id": "zephrion",
    "name": "澤弗翁",
    "en": "Zephrion",
    "ideology": "sci",
    "planet": "極地",
    "debut": "1 戰艦、1 金錢",
    "support": "1 發現",
    "abilities": [
      [
        "創新精神",
        "每次研發",
        "澤弗翁加入聯盟後，每次研發都可略過科技的前置需求，研發成本照付。"
      ],
      [
        "量子物理學",
        "專屬科技 · 研發完成時觸發一次",
        "澤弗翁加入聯盟後，可研發這項高階科技。研發完成當下，立即獲得 3 發現、2 聲望。"
      ]
    ],
    "aliases": "澤佛翁 澤弗里昂 Quantum Physics Innovative",
    "promo": false
  },
  {
    "id": "psykrio",
    "name": "靈能星人",
    "en": "Psykrio",
    "ideology": "sci",
    "planet": "極地",
    "debut": "1 戰艦、1 金錢",
    "support": "1 發現",
    "abilities": [
      [
        "超群智識",
        "研發",
        "每次研發少付 2 金錢。"
      ],
      [
        "能量護盾",
        "專屬科技 · 完成時加值與持續效果",
        "研發完成當下，永久增加 1 軍力（僅在此時增加一次，不會於回合或紀元結束時移除）。往後每輪戰爭階段結束時，可額外保留最多 2 艘戰艦。"
      ]
    ],
    "aliases": "賽克里奧 Energy Shields",
    "promo": false
  },
  {
    "id": "ophrellic",
    "name": "奧弗瑞利克",
    "en": "Ophrellic",
    "ideology": "sci",
    "planet": "火山",
    "debut": "無",
    "support": "1 發現",
    "abilities": [
      [
        "遠古傳承",
        "入盟時觸發一次",
        "加入聯盟的當下，立即獲得 2 文物與 1 發現。"
      ],
      [
        "心靈感應",
        "研發",
        "每完成 1 項高階科技，獲得 1 影響力。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "human",
    "name": "人類",
    "en": "Human",
    "ideology": "sci",
    "planet": "溫暖",
    "debut": "1 戰艦、1 金錢",
    "support": "1 發現",
    "abilities": [
      [
        "好奇心",
        "每次殖民",
        "每次殖民時，可額外支付 1 金錢，獲得 1 發現。"
      ],
      [
        "外交手腕",
        "每次貿易",
        "每次貿易時，可額外支付 2 金錢，從 1 影響力與 1 聲望中選一項獲得。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "legarchaea",
    "name": "雷加爾古族",
    "en": "Legarchaea",
    "ideology": "sci",
    "planet": "海洋",
    "debut": "2 金錢",
    "support": "1 發現",
    "abilities": [
      [
        "水生作物",
        "每輪生產",
        "每輪生產階段結束時，你每有 1 顆海洋星球，就獲得 2 金錢。"
      ],
      [
        "水穹護盾",
        "專屬科技 · 完成時加值與持續效果",
        "研發完成當下，永久增加 1 軍力（僅在此時增加一次，不會於回合或紀元結束時移除）。此後，你的海洋與極地星球持續受到保護。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "tekhlifa",
    "name": "特克利法",
    "en": "Tekhlifa",
    "ideology": "sci",
    "planet": "沙漠",
    "debut": "1 戰艦、2 金錢",
    "support": "1 發現",
    "abilities": [
      [
        "奈米建造",
        "專屬科技 · 研發後持續",
        "完成研發後，每次殖民或發展少付 3 金錢。"
      ],
      [
        "暗物質動力",
        "專屬科技 · 研發完成時觸發一次",
        "研發完成當下，立即獲得 2 生產力與 2 聲望。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "inor-xelids",
    "name": "伊諾澤利德",
    "en": "Inor-Xelids",
    "ideology": "sci",
    "planet": "海洋",
    "debut": "1 戰艦",
    "support": "1 發現",
    "abilities": [
      [
        "變形戰艦",
        "自由行動",
        "在自己的行動回合中，每支付 1 發現，可取得 2 艘戰艦。"
      ],
      [
        "活性金屬",
        "每次發展",
        "每次發展時，按當下已完成的科技數量計算。每滿 2 項科技，這次發展少付 1 金錢。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "voicavus",
    "name": "沃伊卡沃斯",
    "en": "Voicavus",
    "ideology": "sci",
    "planet": "極地",
    "debut": "1 戰艦、1 金錢",
    "support": "1 發現",
    "abilities": [
      [
        "合成複製",
        "入盟時觸發一次",
        "加入聯盟時，按當下已完成的科技數量結算一次，每項科技獲得 1 生產力。"
      ],
      [
        "深空望遠鏡",
        "專屬科技 · 研發完成時觸發一次",
        "研發完成當下，立即獲得 2 文物，並在此牌放 2 枚探索標記。只有你可以探索這兩枚標記。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "collective",
    "name": "集體意識",
    "en": "Collective",
    "ideology": "sci",
    "planet": "火山",
    "debut": "2 金錢",
    "support": "1 發現",
    "abilities": [
      [
        "集體智慧",
        "每次研發",
        "每次研發時，可額外支付 1 影響力，獲得 2 艘戰艦與 1 發現。"
      ],
      [
        "異星生物學",
        "專屬科技 · 研發完成時觸發一次",
        "研發完成當下，按你已有的星球種類結算一次。每種星球類型獲得 1 聲望。"
      ]
    ],
    "aliases": "Kollektiv",
    "promo": true
  },
  {
    "id": "auralis",
    "name": "奧拉利斯",
    "en": "Auralis",
    "ideology": "dip",
    "planet": "溫暖",
    "debut": "1 戰艦、3 金錢",
    "support": "1 影響力",
    "abilities": [
      [
        "高效管理",
        "取得影響力",
        "每次取得影響力時，額外獲得 1 金錢。"
      ],
      [
        "領袖魅力",
        "提名",
        "每次提名少付 1 影響力。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "celestavis",
    "name": "瑟萊斯塔維斯",
    "en": "Celestavis",
    "ideology": "dip",
    "planet": "極地",
    "debut": "1 戰艦、2 金錢",
    "support": "1 影響力",
    "abilities": [
      [
        "探險家",
        "探索",
        "每次探索額外獲得 1 發現。"
      ],
      [
        "博學",
        "每次提名",
        "每次提名時，按當下已完成的科技數量計算。每滿 2 項科技，額外獲得 1 聲望。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "mobesus",
    "name": "莫貝蘇斯",
    "en": "Mobesus",
    "ideology": "dip",
    "planet": "海洋",
    "debut": "5 金錢",
    "support": "1 影響力",
    "abilities": [
      [
        "精明商人",
        "貿易",
        "每次貿易額外獲得 1 金錢。"
      ],
      [
        "務實交易",
        "自由行動",
        "在自己的行動回合中，每支付 1 文物，可取得 5 金錢。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "vlandeur",
    "name": "弗蘭德爾",
    "en": "Vlandeur",
    "ideology": "dip",
    "planet": "沙漠",
    "debut": "2 金錢",
    "support": "1 影響力",
    "abilities": [
      [
        "說服力",
        "入盟時觸發一次",
        "加入聯盟的當下，立即獲得 2 影響力。"
      ],
      [
        "收藏家",
        "每輪生產",
        "每輪生產階段結束時，按當下的文物數量結算。每滿 3 件文物，獲得 1 聲望。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "quowen",
    "name": "闊文",
    "en": "Quowen",
    "ideology": "dip",
    "planet": "火山",
    "debut": "2 戰艦、2 金錢",
    "support": "1 影響力",
    "abilities": [
      [
        "陰謀",
        "入盟時觸發一次",
        "加入聯盟的當下，每位手邊有戰艦的對手各失去 1 艘。這個效果只結算一次。"
      ],
      [
        "賄賂",
        "每次提名",
        "每次提名時，可改付 5 金錢來替代影響力成本。你仍須有已發展星球並放置行動點。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "cheiki",
    "name": "切伊奇",
    "en": "Cheiki",
    "ideology": "dip",
    "planet": "溫暖",
    "debut": "2 金錢",
    "support": "1 影響力",
    "abilities": [
      [
        "高生育力",
        "殖民",
        "每次殖民少付 2 金錢，最低降到 0。"
      ],
      [
        "慷慨捐助",
        "自由行動",
        "在自己的行動回合中，每支付 5 金錢，可取得 1 影響力與 1 聲望。"
      ]
    ],
    "aliases": "",
    "promo": true
  },
  {
    "id": "mersoma",
    "name": "梅爾索瑪",
    "en": "Mersoma",
    "ideology": "dip",
    "planet": "海洋",
    "debut": "2 戰艦、1 金錢",
    "support": "1 影響力",
    "abilities": [
      [
        "海洋主宰",
        "取得海洋星球",
        "每取得 1 顆海洋星球，獲得 1 影響力。"
      ],
      [
        "海洋生態學",
        "專屬科技 · 研發完成時觸發一次",
        "研發完成當下，把你當時已有的海洋與溫暖星球加總，每顆獲得 1 聲望。只在研發完成時結算一次。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "drorda",
    "name": "德羅達",
    "en": "Drorda",
    "ideology": "dip",
    "planet": "溫暖",
    "debut": "2 戰艦、2 金錢",
    "support": "1 影響力",
    "abilities": [
      [
        "卓越指揮官",
        "入盟時觸發一次",
        "加入聯盟的當下，永久增加 1 軍力（僅在此時增加一次，不會於回合或紀元結束時移除）。"
      ],
      [
        "正義",
        "戰爭階段",
        "每輪戰爭階段，若你成為霸主並放棄佔領星球，額外獲得 2 金錢與 1 聲望。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "ikhnopede",
    "name": "伊克諾佩德",
    "en": "Ikhno’pede",
    "ideology": "dip",
    "planet": "沙漠",
    "debut": "3 戰艦、2 金錢",
    "support": "1 影響力",
    "abilities": [
      [
        "軍事科學家",
        "每次研發",
        "每次研發會增加軍力的科技時，少付 2 金錢。"
      ],
      [
        "政治攻勢",
        "每次提名",
        "每次提名時，可額外支付 1 生產力，獲得 3 艘戰艦與 1 聲望。"
      ]
    ],
    "aliases": "Ikhno'pede",
    "promo": false
  },
  {
    "id": "zahaleon",
    "name": "札哈里昂",
    "en": "Zahaleon",
    "ideology": "ind",
    "planet": "火山",
    "debut": "2 戰艦、1 金錢",
    "support": "3 金錢",
    "abilities": [
      [
        "工業家",
        "發展",
        "每次發展少付 1 金錢。"
      ],
      [
        "戰艦製造商",
        "每輪生產",
        "每輪生產階段結束時，你每有 1 顆已發展星球，就取得 1 艘戰艦。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "feimur-v5",
    "name": "費穆爾 V5",
    "en": "Feimur-V5",
    "ideology": "ind",
    "planet": "極地",
    "debut": "1 金錢",
    "support": "3 金錢",
    "abilities": [
      [
        "回收程序",
        "損失戰艦",
        "同時損失 1 艘或更多戰艦時，合計獲得 2 金錢。用戰艦佔領星球不算損失。"
      ],
      [
        "快速建設",
        "每次發展",
        "每次發展時，可改付 2 生產力來替代金錢成本，仍須放置行動點。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "mazarfa",
    "name": "馬扎爾法",
    "en": "Mazarfa",
    "ideology": "ind",
    "planet": "沙漠",
    "debut": "2 金錢",
    "support": "3 金錢",
    "abilities": [
      [
        "香料商人",
        "每次貿易",
        "每次貿易時，你每有 1 顆沙漠星球，就額外獲得 2 金錢。"
      ],
      [
        "機械師",
        "自由行動",
        "在自己的行動回合中，每支付 1 生產力，可取得 1 金錢。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "picocivis",
    "name": "皮科西維斯",
    "en": "Picocivis",
    "ideology": "ind",
    "planet": "溫暖",
    "debut": "1 金錢",
    "support": "3 金錢",
    "abilities": [
      [
        "適應力",
        "入盟後持續",
        "加入聯盟後，你可用這張牌殖民溫暖、海洋和沙漠星球。"
      ],
      [
        "地下殖民地",
        "每次發展",
        "每次發展時，可額外支付 1 發現，獲得 1 生產力與 1 文物。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "ghusama",
    "name": "古薩瑪",
    "en": "Ghusama",
    "ideology": "ind",
    "planet": "沙漠",
    "debut": "1 戰艦、4 金錢",
    "support": "3 金錢",
    "abilities": [
      [
        "沙漠經濟",
        "發展",
        "發展沙漠星球時少付 3 金錢。"
      ],
      [
        "黑市",
        "每次貿易",
        "每次貿易時，可額外支付 2 金錢，獲得 1 文物。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "usud",
    "name": "烏蘇德",
    "en": "Us’ud",
    "ideology": "ind",
    "planet": "海洋",
    "debut": "2 戰艦、1 金錢",
    "support": "3 金錢",
    "abilities": [
      [
        "稀有晶礦開採",
        "發展",
        "發展荒蕪星球時，額外獲得 2 生產力。"
      ],
      [
        "離子砲",
        "專屬科技 · 研發完成時觸發一次",
        "研發完成當下，永久增加 2 軍力（僅在此時增加一次，不會於回合或紀元結束時移除）。"
      ]
    ],
    "aliases": "Us'ud",
    "promo": false
  },
  {
    "id": "kratox7",
    "name": "克拉托克斯 7",
    "en": "Kratox’7",
    "ideology": "ind",
    "planet": "火山",
    "debut": "1 戰艦、1 金錢",
    "support": "3 金錢",
    "abilities": [
      [
        "駭客",
        "研發",
        "研發任何對手已完成的同一項科技時，少付 3 金錢。"
      ],
      [
        "人工智慧中樞",
        "專屬科技 · 研發後持續",
        "完成研發後，每次發展額外取得 1 生產力與 2 艘戰艦。"
      ]
    ],
    "aliases": "Kratox'7 AI Complex",
    "promo": false
  },
  {
    "id": "jamaireh",
    "name": "賈瑪雷赫",
    "en": "Jamaireh",
    "ideology": "ind",
    "planet": "沙漠",
    "debut": "2 戰艦、3 金錢",
    "support": "3 金錢",
    "abilities": [
      [
        "銀河協定",
        "專屬科技 · 研發完成時觸發一次",
        "研發完成當下，立即取得 1 生產力、1 影響力與 1 文物。"
      ],
      [
        "銀河網絡",
        "專屬科技 · 終局計分",
        "先完成銀河協定，才可研發銀河網絡。完成銀河網絡後，到終局才結算加分：僅殖民的星球每顆加 1 分，已發展的星球每顆加 2 分。"
      ]
    ],
    "aliases": "Jamareih Galactic Network Galactic Protocol",
    "promo": false
  },
  {
    "id": "guliee",
    "name": "古利伊",
    "en": "Guliee",
    "ideology": "ind",
    "planet": "極地",
    "debut": "1 金錢",
    "support": "3 金錢",
    "abilities": [
      [
        "岩質體",
        "自由行動",
        "在自己的行動回合中，每支付 1 發現，可取得 2 金錢。"
      ],
      [
        "地核採掘",
        "每輪生產",
        "每輪生產階段結束時，按當下的生產力結算。每滿 3 生產力，取得 1 發現。"
      ]
    ],
    "aliases": "",
    "promo": true
  },
  {
    "id": "scythe",
    "name": "鐮刀蟲",
    "en": "Scythe",
    "ideology": "mil",
    "planet": "沙漠",
    "debut": "4 戰艦",
    "support": "1 戰艦",
    "abilities": [
      [
        "蟲巢意志",
        "拾荒",
        "每次拾荒多拿 1 金錢。基本 1 金錢加上此能力的 1 金錢，合計 2 金錢。"
      ],
      [
        "群湧",
        "自由行動",
        "在自己的行動回合中，先支付 2 艘戰艦，再用第 3 艘佔領 1 顆未受保護的可達星球。佔領成功後，獲得 1 金錢。"
      ]
    ],
    "aliases": "鐮爪群 Hive Minded Swarming",
    "promo": false
  },
  {
    "id": "gnox",
    "name": "格諾克斯",
    "en": "Gnox",
    "ideology": "mil",
    "planet": "海洋",
    "debut": "2 戰艦、1 金錢",
    "support": "1 戰艦",
    "abilities": [
      [
        "海盜",
        "自由行動",
        "在自己的行動回合中，每支付 1 艘戰艦，可取得 2 金錢。"
      ],
      [
        "熟練掠奪",
        "佔領",
        "用戰艦佔領星球時，獲得 3 金錢。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "bjordolf",
    "name": "比約多夫",
    "en": "Bjordolf",
    "ideology": "mil",
    "planet": "溫暖",
    "debut": "1 戰艦、1 金錢",
    "support": "1 戰艦",
    "abilities": [
      [
        "耐用艦體",
        "入盟時觸發一次",
        "加入聯盟的當下，永久增加 1 軍力（僅在此時增加一次，不會於回合或紀元結束時移除）。"
      ],
      [
        "軍備生產",
        "每輪生產",
        "每輪生產階段結束時，手邊每滿 2 艘戰艦，獲得 1 生產力。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "haiqarim",
    "name": "海卡里姆",
    "en": "Haiqarim",
    "ideology": "mil",
    "planet": "火山",
    "debut": "3 金錢",
    "support": "1 戰艦",
    "abilities": [
      [
        "死亡射線",
        "持續",
        "軍力隨你當下的文物數量變動。每滿 2 件文物，提供 1 軍力，上限為 3 軍力。"
      ],
      [
        "遠古信標",
        "發展",
        "發展火山星球時，額外取得 1 艘戰艦與 1 文物。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "slasher",
    "name": "裂刃軍",
    "en": "Slasher",
    "ideology": "mil",
    "planet": "火山",
    "debut": "2 戰艦",
    "support": "1 戰艦",
    "abilities": [
      [
        "軍事規程",
        "持續",
        "軍力隨你手邊的戰艦數量變動。每滿 2 艘手邊的戰艦，提供 1 軍力。"
      ],
      [
        "基地矩陣",
        "自由行動",
        "在自己的行動回合中，每支付 1 生產力，可取得 1 艘戰艦。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "shrynix",
    "name": "什萊尼克斯",
    "en": "Shrynix",
    "ideology": "mil",
    "planet": "極地",
    "debut": "2 戰艦、2 金錢",
    "support": "1 戰艦",
    "abilities": [
      [
        "突襲",
        "入盟時觸發一次",
        "加入聯盟的當下，可用 1 艘戰艦佔領 1 顆未受保護的可達星球。這個機會只在入盟時出現。"
      ],
      [
        "隱形戰艦",
        "專屬科技 · 研發完成時觸發一次",
        "研發完成當下，永久增加 1 軍力（僅在此時增加一次，不會於回合或紀元結束時移除），並讓每位對手各失去最多 2 艘手邊的戰艦。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "mutant",
    "name": "變種群",
    "en": "Mutant",
    "ideology": "mil",
    "planet": "火山",
    "debut": "2 戰艦",
    "support": "1 戰艦",
    "abilities": [
      [
        "基因同化",
        "持續",
        "軍力隨你當下擁有的星球種類變動。每滿 2 種星球類型，提供 1 軍力。"
      ],
      [
        "突變",
        "每輪生產",
        "每輪生產階段結束時，若你的生產力是 0，取得 2 艘戰艦與 1 發現。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "z-qhikeox",
    "name": "齊克伊奧克斯",
    "en": "Z-Qhik’eox",
    "ideology": "mil",
    "planet": "極地",
    "debut": "1 戰艦、2 金錢",
    "support": "1 戰艦",
    "abilities": [
      [
        "高度侵略",
        "每輪生產",
        "每輪生產階段結束時，讓每位對手各失去 1 艘手邊的戰艦。"
      ],
      [
        "生物船塢",
        "專屬科技 · 完成時加值與持續效果",
        "研發完成當下，永久增加 3 軍力（僅在此時增加一次，不會於回合或紀元結束時移除）。此後每次製造戰艦，每艘少付 1 金錢。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "yojima",
    "name": "尤吉瑪",
    "en": "Yoji’ma",
    "ideology": "mil",
    "planet": "溫暖",
    "debut": "2 戰艦、1 金錢",
    "support": "1 戰艦",
    "abilities": [
      [
        "精銳地面部隊",
        "入盟後持續",
        "加入聯盟後，你的溫暖與沙漠星球持續受到保護。"
      ],
      [
        "戰士傳統",
        "每次殖民",
        "每次殖民時，可額外支付 2 艘戰艦，獲得 1 文物與 1 聲望。"
      ]
    ],
    "aliases": "Yoji'ma",
    "promo": true
  },
  {
    "id": "sojourner",
    "name": "星旅者",
    "en": "Sojourner",
    "ideology": "cul",
    "planet": "溫暖",
    "debut": "1 戰艦",
    "support": "1 聲望",
    "abilities": [
      [
        "遊牧",
        "每次殖民",
        "每次殖民時，可從你另一顆僅殖民星球取下 1 方塊，立即執行一次研發或考古，資源成本照付；也可只移除方塊。不可以選剛殖民或已發展的星球。"
      ],
      [
        "流浪者",
        "探索",
        "每次探索額外獲得 3 金錢。"
      ]
    ],
    "aliases": "旅居者 Nomadic Wanderer",
    "promo": false
  },
  {
    "id": "dhafizah",
    "name": "達菲札",
    "en": "Dhafizah",
    "ideology": "cul",
    "planet": "沙漠",
    "debut": "1 金錢",
    "support": "1 聲望",
    "abilities": [
      [
        "美德",
        "入盟時觸發一次",
        "加入聯盟的當下，立即獲得 1 影響力與 1 聲望。"
      ],
      [
        "歷史學家",
        "每次考古",
        "每次考古時，每取得 1 件文物就少付 1 金錢。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "morosol",
    "name": "莫羅索爾",
    "en": "Morosol",
    "ideology": "cul",
    "planet": "火山",
    "debut": "2 金錢",
    "support": "1 聲望",
    "abilities": [
      [
        "地熱動力",
        "每輪生產",
        "每輪生產階段結束時，你每有 1 顆火山星球，就獲得 1 生產力。"
      ],
      [
        "深層地核開採",
        "發展",
        "發展火山或沙漠星球時，額外取得 1 生產力與 1 發現。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "wudu",
    "name": "沃杜",
    "en": "Wudu",
    "ideology": "cul",
    "planet": "溫暖",
    "debut": "2 金錢",
    "support": "1 聲望",
    "abilities": [
      [
        "生態學家",
        "每輪生產",
        "每輪生產階段結束時，你每有 1 顆溫暖星球，就取得 1 發現。"
      ],
      [
        "守成",
        "每次殖民",
        "每次殖民時，若目標星系原本就有至少 1 顆你的星球，獲得 1 文物。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "ujamba",
    "name": "烏詹巴",
    "en": "Ujamba",
    "ideology": "cul",
    "planet": "海洋",
    "debut": "1 金錢",
    "support": "1 聲望",
    "abilities": [
      [
        "繁榮部落",
        "入盟時觸發一次",
        "加入聯盟的當下，立即取得 1 文物與 1 生產力。"
      ],
      [
        "工藝",
        "每次貿易",
        "每次貿易時，可額外支付 1 發現或 1 生產力，獲得 1 聲望。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "ichorpion",
    "name": "伊柯皮恩",
    "en": "Ichorpion",
    "ideology": "cul",
    "planet": "海洋",
    "debut": "1 戰艦、1 金錢",
    "support": "1 聲望",
    "abilities": [
      [
        "心靈控制",
        "入盟時觸發一次",
        "加入聯盟的當下，你獲得 1 影響力，每位對手各失去 1 影響力。這個效果只結算一次。"
      ],
      [
        "心靈共振",
        "自由行動",
        "在自己的行動回合中，每支付 2 發現，可取得 1 文物。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "rt182",
    "name": "RT-182",
    "en": "Rt182’",
    "ideology": "cul",
    "planet": "極地",
    "debut": "2 戰艦",
    "support": "1 聲望",
    "abilities": [
      [
        "極度適應",
        "入盟後持續",
        "加入聯盟後，你可用這張牌殖民極地、海洋、溫暖、沙漠與火山星球。"
      ],
      [
        "次空間感測器",
        "專屬科技 · 完成時加值與持續效果",
        "研發完成當下，立即取得 1 文物。此後每次探索時，額外取得 1 文物與 1 發現。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "inaam",
    "name": "伊納姆",
    "en": "Inaam",
    "ideology": "cul",
    "planet": "沙漠",
    "debut": "1 戰艦、2 金錢",
    "support": "1 聲望",
    "abilities": [
      [
        "考古學",
        "取得沙漠星球",
        "每取得 1 顆沙漠星球，獲得 1 文物。"
      ],
      [
        "狂熱",
        "每次考古",
        "每次考古時，可額外支付 3 金錢，獲得 2 影響力。"
      ]
    ],
    "aliases": "",
    "promo": false
  },
  {
    "id": "pholtar",
    "name": "佛爾塔",
    "en": "Pholtar",
    "ideology": "cul",
    "planet": "海洋",
    "debut": "1 金錢",
    "support": "1 聲望",
    "abilities": [
      [
        "分析師",
        "入盟時觸發一次",
        "加入聯盟時，按當下的僅殖民星球數量結算一次，每顆獲得 1 金錢與 1 發現。"
      ],
      [
        "靈能連結",
        "專屬科技 · 研發完成時",
        "研發完成當下，先取得 3 聲望。接著可支付影響力換聲望，每支付 1 影響力就多得 1 聲望，可在這次結算中重複兌換。"
      ]
    ],
    "aliases": "",
    "promo": true
  }
];
export const UNIQUE_TECHS = [
  {
    "id": "water_dome",
    "name": "水穹護盾",
    "factionId": "legarchaea",
    "branch": "派系專屬科技",
    "tier": 3,
    "advanced": true,
    "prereq": null,
    "prereqs": [],
    "costCredits": 3,
    "costResearch": 1,
    "altResearch": 2,
    "vp": 0,
    "instant": {
      "power": 1
    },
    "trigger": "專屬科技 · 完成時加值與持續效果",
    "effectText": "研發完成當下，永久增加 1 軍力（僅在此時增加一次，不會於回合或紀元結束時移除）。此後，你的海洋與極地星球持續受到保護。"
  },
  {
    "id": "energy_shields",
    "name": "能量護盾",
    "factionId": "psykrio",
    "branch": "派系專屬科技",
    "tier": 3,
    "advanced": true,
    "prereq": null,
    "prereqs": [],
    "costCredits": 3,
    "costResearch": 1,
    "altResearch": 2,
    "vp": 0,
    "instant": {
      "power": 1
    },
    "trigger": "專屬科技 · 完成時加值與持續效果",
    "effectText": "研發完成當下，永久增加 1 軍力（僅在此時增加一次，不會於回合或紀元結束時移除）。往後每輪戰爭階段結束時，可額外保留最多 2 艘戰艦。"
  },
  {
    "id": "nanoconstruct",
    "name": "奈米建造",
    "factionId": "tekhlifa",
    "branch": "派系專屬科技",
    "tier": 3,
    "advanced": true,
    "prereq": null,
    "prereqs": [],
    "costCredits": 3,
    "costResearch": 1,
    "altResearch": 2,
    "vp": 0,
    "instant": {},
    "trigger": "專屬科技 · 研發後持續",
    "effectText": "完成研發後，每次殖民或發展少付 3 金錢。"
  },
  {
    "id": "dark_matter",
    "name": "暗物質動力",
    "factionId": "tekhlifa",
    "branch": "派系專屬科技",
    "tier": 3,
    "advanced": true,
    "prereq": null,
    "prereqs": [],
    "costCredits": 3,
    "costResearch": 1,
    "altResearch": 2,
    "vp": 0,
    "instant": {
      "industry": 2,
      "prestige": 2
    },
    "trigger": "專屬科技 · 研發完成時觸發一次",
    "effectText": "研發完成當下，立即獲得 2 生產力與 2 聲望。"
  },
  {
    "id": "quantum_physics",
    "name": "量子物理學",
    "factionId": "zephrion",
    "branch": "派系專屬科技",
    "tier": 3,
    "advanced": true,
    "prereq": null,
    "prereqs": [],
    "costCredits": 3,
    "costResearch": 1,
    "altResearch": 2,
    "vp": 0,
    "instant": {
      "research": 3,
      "prestige": 2
    },
    "trigger": "專屬科技 · 研發完成時觸發一次",
    "effectText": "澤弗翁加入聯盟後，可研發這項高階科技。研發完成當下，立即獲得 3 發現、2 聲望。"
  },
  {
    "id": "space_telescope",
    "name": "深空望遠鏡",
    "factionId": "voicavus",
    "branch": "派系專屬科技",
    "tier": 3,
    "advanced": true,
    "prereq": null,
    "prereqs": [],
    "costCredits": 3,
    "costResearch": 1,
    "altResearch": 2,
    "vp": 0,
    "instant": {
      "relics": 2
    },
    "trigger": "專屬科技 · 研發完成時觸發一次",
    "effectText": "研發完成當下，立即獲得 2 文物，並在此牌放 2 枚探索標記。只有你可以探索這兩枚標記。"
  },
  {
    "id": "xenobiology",
    "name": "異星生物學",
    "factionId": "collective",
    "branch": "派系專屬科技",
    "tier": 3,
    "advanced": true,
    "prereq": null,
    "prereqs": [],
    "costCredits": 3,
    "costResearch": 1,
    "altResearch": 2,
    "vp": 0,
    "instant": {},
    "trigger": "專屬科技 · 研發完成時觸發一次",
    "effectText": "研發完成當下，按你已有的星球種類結算一次。每種星球類型獲得 1 聲望。"
  },
  {
    "id": "ocean_ecology",
    "name": "海洋生態學",
    "factionId": "mersoma",
    "branch": "派系專屬科技",
    "tier": 3,
    "advanced": true,
    "prereq": null,
    "prereqs": [],
    "costCredits": 3,
    "costResearch": 1,
    "altResearch": 2,
    "vp": 0,
    "instant": {},
    "trigger": "專屬科技 · 研發完成時觸發一次",
    "effectText": "研發完成當下，把你當時已有的海洋與溫暖星球加總，每顆獲得 1 聲望。只在研發完成時結算一次。"
  },
  {
    "id": "cloaking_cruiser",
    "name": "隱形戰艦",
    "factionId": "shrynix",
    "branch": "派系專屬科技",
    "tier": 3,
    "advanced": true,
    "prereq": null,
    "prereqs": [],
    "costCredits": 3,
    "costResearch": 1,
    "altResearch": 2,
    "vp": 0,
    "instant": {
      "power": 1
    },
    "trigger": "專屬科技 · 研發完成時觸發一次",
    "effectText": "研發完成當下，永久增加 1 軍力（僅在此時增加一次，不會於回合或紀元結束時移除），並讓每位對手各失去最多 2 艘手邊的戰艦。"
  },
  {
    "id": "bioship_factories",
    "name": "生物船塢",
    "factionId": "z-qhikeox",
    "branch": "派系專屬科技",
    "tier": 3,
    "advanced": true,
    "prereq": null,
    "prereqs": [],
    "costCredits": 3,
    "costResearch": 1,
    "altResearch": 2,
    "vp": 0,
    "instant": {
      "power": 3
    },
    "trigger": "專屬科技 · 完成時加值與持續效果",
    "effectText": "研發完成當下，永久增加 3 軍力（僅在此時增加一次，不會於回合或紀元結束時移除）。此後每次製造戰艦，每艘少付 1 金錢。"
  },
  {
    "id": "ion_cannon",
    "name": "離子砲",
    "factionId": "usud",
    "branch": "派系專屬科技",
    "tier": 3,
    "advanced": true,
    "prereq": null,
    "prereqs": [],
    "costCredits": 3,
    "costResearch": 1,
    "altResearch": 2,
    "vp": 0,
    "instant": {
      "power": 2
    },
    "trigger": "專屬科技 · 研發完成時觸發一次",
    "effectText": "研發完成當下，永久增加 2 軍力（僅在此時增加一次，不會於回合或紀元結束時移除）。"
  },
  {
    "id": "ai_complex",
    "name": "人工智慧中樞",
    "factionId": "kratox7",
    "branch": "派系專屬科技",
    "tier": 3,
    "advanced": true,
    "prereq": null,
    "prereqs": [],
    "costCredits": 3,
    "costResearch": 1,
    "altResearch": 2,
    "vp": 0,
    "instant": {},
    "trigger": "專屬科技 · 研發後持續",
    "effectText": "完成研發後，每次發展額外取得 1 生產力與 2 艘戰艦。"
  },
  {
    "id": "galactic_protocol",
    "name": "銀河協定",
    "factionId": "jamaireh",
    "branch": "派系專屬科技",
    "tier": 3,
    "advanced": true,
    "prereq": null,
    "prereqs": [],
    "costCredits": 3,
    "costResearch": 1,
    "altResearch": 2,
    "vp": 0,
    "instant": {
      "industry": 1,
      "influence": 1,
      "relics": 1
    },
    "trigger": "專屬科技 · 研發完成時觸發一次",
    "effectText": "研發完成當下，立即取得 1 生產力、1 影響力與 1 文物。"
  },
  {
    "id": "galactic_network",
    "name": "銀河網絡",
    "factionId": "jamaireh",
    "branch": "派系專屬科技",
    "tier": 3,
    "advanced": true,
    "prereq": "galactic_protocol",
    "prereqs": [
      "galactic_protocol"
    ],
    "costCredits": 3,
    "costResearch": 1,
    "altResearch": 2,
    "vp": 0,
    "instant": {},
    "trigger": "專屬科技 · 終局計分",
    "effectText": "先完成銀河協定，才可研發銀河網絡。完成銀河網絡後，到終局才結算加分：僅殖民的星球每顆加 1 分，已發展的星球每顆加 2 分。"
  },
  {
    "id": "subspace_sensor",
    "name": "次空間感測器",
    "factionId": "rt182",
    "branch": "派系專屬科技",
    "tier": 3,
    "advanced": true,
    "prereq": null,
    "prereqs": [],
    "costCredits": 3,
    "costResearch": 1,
    "altResearch": 2,
    "vp": 0,
    "instant": {
      "relics": 1
    },
    "trigger": "專屬科技 · 完成時加值與持續效果",
    "effectText": "研發完成當下，立即取得 1 文物。此後每次探索時，額外取得 1 文物與 1 發現。"
  },
  {
    "id": "psionic_connection",
    "name": "靈能連結",
    "factionId": "pholtar",
    "branch": "派系專屬科技",
    "tier": 3,
    "advanced": true,
    "prereq": null,
    "prereqs": [],
    "costCredits": 3,
    "costResearch": 1,
    "altResearch": 2,
    "vp": 0,
    "instant": {
      "prestige": 3
    },
    "trigger": "專屬科技 · 研發完成時",
    "effectText": "研發完成當下，先取得 3 聲望。接著可支付影響力換聲望，每支付 1 影響力就多得 1 聲望，可在這次結算中重複兌換。"
  }
];
