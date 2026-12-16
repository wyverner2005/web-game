/* ==========================================================================
   GWENT TACTICS — Two-Row Original Edition (v1.0.0)
   100% Original Factions, Leaders, Cards, Keywords, Stratagems & Starter Decks
   ========================================================================== */
(function (global) {
  "use strict";

  const KEYWORDS = {
    deploy: { name: "部署", desc: "打出並放置於戰場時立即觸發。" },
    order: { name: "指令", desc: "單位在場上可由玩家手動點擊觸發的主動技能（預設需等待 1 回合冷卻，除非擁有「狂熱」）。" },
    zeal: { name: "狂熱", desc: "「指令」技能在部署當回合即可立即使用，無需等待冷卻。" },
    formation: { name: "列陣", desc: "置於近戰排時獲得「狂熱」；置於遠程排時獲得 +2 護甲與 +1 戰力。" },
    melee: { name: "近戰限定", desc: "必須置於「近戰排」才能觸發此能力。" },
    ranged: { name: "遠程限定", desc: "必須置於「遠程排」才能觸發此能力。" },
    adjacent: { name: "相鄰連動", desc: "影響或依賴同一排左右緊鄰的單位。" },
    armor: { name: "護甲", desc: "吸收等量的傷害而不扣減戰力；護甲不計入總戰力。" },
    shield: { name: "護盾", desc: "抵擋下一次受到的任何傷害（包含單次大傷害），隨後移除護盾。" },
    vitality: { name: "活力", desc: "每回合結束時使該單位獲得 +1 戰力（每層持續 1 回合）。" },
    bleeding: { name: "流血", desc: "每回合結束時對該單位造成 1 點傷害（每層持續 1 回合；護盾可抵擋但護甲無法直接阻止流血穿透，本版簡化為扣減護甲後扣戰力）。" },
    poison: { name: "中毒", desc: "若單位同時累積 2 層「中毒」，立即被摧毀（無視戰力與護甲）。" },
    lock: { name: "鎖定", desc: "關閉該單位所有持續效果、指令與遺願能力，並移除其狀態。" },
    veil: { name: "面紗", desc: "免疫所有新增狀態（如中毒、流血、鎖定、活力等）。" },
    defender: { name: "衛士", desc: "只要此單位在該排存活，對手無法直接指定同排其他單位為技能目標。" },
    resilience: { name: "堅韌", desc: "回合結束進入下一回合時保留於場上，並將戰力重置為基礎戰力（移除傷害與增益）。" },
    doomed: { name: "註定", desc: "離開戰場時直接放逐（移除遊戲），不會進入墓場。" },
    deathwish: { name: "遺願", desc: "此單位被摧毀或吞噬時觸發。" },
    consume: { name: "吞噬", desc: "摧毀 1 名友軍單位，將其當前戰力吸收為自身增益，並觸發其遺願。" },
    berserk: { name: "狂戰", desc: "當此單位受損（當前戰力低於基礎戰力）時獲得額外效果。" },
    bloodthirst: { name: "嗜血", desc: "場上存在至少指定數量的「受損敵軍」時觸發強化效果。" },
    purify: { name: "淨化", desc: "移除目標單位身上的所有狀態（包含負面與正面狀態，並解除鎖定）。" }
  };

  const FACTIONS = [
    {
      id: "ironbound",
      nameZh: "鐵誓帝國",
      nameEn: "Ironbound Empire",
      color: "#4A78A8",
      accent: "#9EC4EA",
      motto: "盾牆不倒，誓約長存。",
      archetype: "護甲・列陣・相鄰增益",
      summary: "擅長透過「護甲」、「護衛」與「相鄰連動」構築堅不可摧的雙排陣線，並以「列陣」靈活切換爆發或防禦。"
    },
    {
      id: "shadow",
      nameZh: "幽影議會",
      nameEn: "Shadow Covenant",
      color: "#8C4A9E",
      accent: "#D39EE6",
      motto: "無聲之刃，終結於暗影。",
      archetype: "中毒・流血・鎖定控制",
      summary: "專精「中毒」連擊秒殺高戰力核心、以「鎖定」與「流血」瓦解對手引擎，控制力極強。"
    },
    {
      id: "verdant",
      nameZh: "蒼翠盟約",
      nameEn: "Verdant Pact",
      color: "#4F8A5B",
      accent: "#9AD9A6",
      motto: "林風所向，萬物共生。",
      archetype: "活力・位移・遠程齊射",
      summary: "透過「移動排位」打亂敵方陣型、以「活力」與「相鄰共生」滾起長局優勢。"
    },
    {
      id: "abyssal",
      nameZh: "深淵狂潮",
      nameEn: "Abyssal Tide",
      color: "#2F7A78",
      accent: "#7ED6D3",
      motto: "萬物終將歸於深海。",
      archetype: "吞噬・遺願・排位天災",
      summary: "利用「吞噬」友軍觸發「遺願」爆發點數，同時以雙排天氣災害持續壓迫對手。"
    },
    {
      id: "frostcrown",
      nameZh: "霜冠氏族",
      nameEn: "Frostcrown Clans",
      color: "#B84A39",
      accent: "#F09B8C",
      motto: "傷痕是戰士的榮耀。",
      archetype: "自傷狂戰・嗜血・墓場復活",
      summary: "越戰越勇的北方氏族，以「嗜血」、「自傷狂戰」與「墓場復活」在第三回合打出毀滅性終結。"
    },
    {
      id: "astral",
      nameZh: "星輝秘社",
      nameEn: "Astral Conclave",
      color: "#C89B3C",
      accent: "#F2D583",
      motto: "星軌已定，秘法無窮。",
      archetype: "護盾・充能指令・法術連攜",
      summary: "運用「護盾」保護關鍵指令引擎，搭配「法術」補充充能與精準牌庫檢索。"
    }
  ];

  const LEADERS = [
    // Ironbound
    { id: "ldr_aldric", faction: "ironbound", name: "奧爾德裡克大元帥", title: "鐵壁統帥", provisionBonus: 15, charges: 3, abilityType: "target_ally", desc: "指令（3 充能）：使 1 名友軍獲得 +2 戰力與 2 點護甲。" },
    { id: "ldr_belissa", faction: "ironbound", name: "貝莉莎堡壘統帥", title: "誓約之盾", provisionBonus: 14, charges: 1, abilityType: "instant", desc: "指令：於我方近戰排召喚 2 名「鐵衛新兵（3 戰力、1 護甲）」，並使相鄰友軍 +1 戰力。" },
    // Shadow
    { id: "ldr_nightveil", faction: "shadow", name: "夜幕首席密使", title: "暗影執刀人", provisionBonus: 15, charges: 2, abilityType: "target_enemy", desc: "指令（2 充能）：對 1 名敵軍施加「中毒」；若目標已有任何負面狀態，額外造成 2 點傷害。" },
    { id: "ldr_kalven", faction: "shadow", name: "蝮蛇毒師卡爾文", title: "蝕骨煉金師", provisionBonus: 14, charges: 1, abilityType: "target_enemy", desc: "指令：對 1 名敵軍施加「鎖定」與 3 回合「流血」，並對其相鄰敵軍各造成 1 點傷害。" },
    // Verdant
    { id: "ldr_leya", faction: "verdant", name: "林冠喚風者萊雅", title: "御風祭司", provisionBonus: 16, charges: 3, abilityType: "target_any_unit", desc: "指令（3 充能）：將戰場上任意 1 名單位移動至其另一排；若為友軍賦予 2 回合「活力」，若為敵軍造成 2 點傷害。" },
    { id: "ldr_thorn", faction: "verdant", name: "古樹守望者托恩", title: "森之長老", provisionBonus: 14, charges: 1, abilityType: "instant", desc: "指令：使手牌中所有單位獲得 +1 戰力，並於我方遠程排召喚 1 名「林精射手（4 戰力）」。" },
    // Abyssal
    { id: "ldr_mor", faction: "abyssal", name: "潮汐吞噬者莫爾", title: "深淵巨口", provisionBonus: 15, charges: 2, abilityType: "target_ally", desc: "指令（2 充能）：使 1 名友軍獲得 +3 戰力；若目標擁有「遺願」，改為立即觸發其遺願並獲得 +2 戰力。" },
    { id: "ldr_scourge", faction: "abyssal", name: "深海災厄領主", title: "海霧支配者", provisionBonus: 14, charges: 1, abilityType: "instant", desc: "指令：於敵方近戰排與遠程排各施加 2 回合「蝕骨迷霧」（每回合對該排最高戰力敵軍造成 2 點傷害）。" },
    // Frostcrown
    { id: "ldr_helga", faction: "frostcrown", name: "血斧戰王赫爾加", title: "霜原女武神", provisionBonus: 15, charges: 3, abilityType: "target_enemy", desc: "指令（3 充能）：對 1 名敵軍造成 2 點傷害；若目標已受損，改為造成 3 點傷害。" },
    { id: "ldr_olaf", faction: "frostcrown", name: "霜狼薩滿奧拉夫", title: "喚靈祭司", provisionBonus: 14, charges: 1, abilityType: "instant", desc: "指令：從我方墓場復活隨機 1 名資源點 ≤ 7 的霜冠單位至近戰排，並賦予其「堅韌」。" },
    // Astral
    { id: "ldr_eileen", faction: "astral", name: "星象大導師艾琳", title: "秘法織星者", provisionBonus: 14, charges: 3, abilityType: "target_ally", desc: "指令（3 充能）：為 1 名友軍賦予「護盾」與 +1 戰力。每當你打出「法術」牌時補充 1 次充能（上限 3）。" },
    { id: "ldr_soren", faction: "astral", name: "秘法典獄長索倫", title: "星界學者", provisionBonus: 15, charges: 1, abilityType: "instant", desc: "指令：從牌庫隨機抽取 1 張「法術」或「金色」單位牌並置入手牌，然後將 1 張手牌隨機洗回牌庫（淨抽濾牌）。" }
  ];

  const STRATAGEMS = [
    { id: "strat_tactical", name: "戰術優勢", power: 0, provision: 0, faction: "neutral", tier: "gold", type: "stratagem", row: "melee", targetType: "target_ally", abilityId: "strat_tactical", tags: ["戰術物"], desc: "指令：使 1 名友軍單位獲得 +5 戰力，隨後放逐自身。" },
    { id: "strat_lantern", name: "晶壁魔燈", power: 0, provision: 0, faction: "neutral", tier: "gold", type: "stratagem", row: "melee", targetType: "none", abilityId: "strat_lantern", tags: ["戰術物"], desc: "指令：使我方所有在場單位獲得 +1 戰力，並於近戰排召喚 1 名「秘法燈靈（4 戰力、註定）」，隨後放逐自身。" },
    { id: "strat_bastion", name: "鋼鐵壁壘", power: 0, provision: 0, faction: "neutral", tier: "gold", type: "stratagem", row: "melee", targetType: "target_ally", abilityId: "strat_bastion", tags: ["戰術物"], desc: "指令：使 1 名友軍獲得 +3 戰力、2 點護甲與「面紗」，隨後放逐自身。" },
    { id: "strat_scroll", name: "秘法卷軸", power: 0, provision: 0, faction: "neutral", tier: "gold", type: "stratagem", row: "melee", targetType: "none", abilityId: "strat_scroll", tags: ["戰術物"], desc: "指令：從牌庫隨機將 1 張「金色」單位牌置於手牌，並使其獲得 +1 戰力（若手牌已滿則改為強化該卡 +3 戰力），隨後放逐自身。" },
    { id: "strat_venom", name: "毒霧魔瓶", power: 0, provision: 0, faction: "neutral", tier: "gold", type: "stratagem", row: "melee", targetType: "target_enemy", abilityId: "strat_venom", tags: ["戰術物"], desc: "指令：對 1 名敵軍施加「中毒」與 3 回合「流血」，隨後放逐自身。" },
    { id: "strat_warhorn", name: "先鋒戰號", power: 0, provision: 0, faction: "neutral", tier: "gold", type: "stratagem", row: "melee", targetType: "target_ally", abilityId: "strat_warhorn", tags: ["戰術物"], desc: "指令：使目標友軍及其相鄰左右友軍（最多 3 名）各獲得 +2 戰力，隨後放逐自身。" }
  ];

  /* Card Schema:
     id, name, faction, tier ('gold'|'bronze'), type ('unit'|'special'),
     power, armor, provision, row ('melee'|'ranged'|'any'),
     tags: [], keywords: [],
     targetType: 'none'|'target_enemy'|'target_ally'|'target_any_unit'|'target_row_enemy'|'target_row_ally'|'target_graveyard',
     abilityId, orderAbilityId, orderCooldown, orderCharges, zeal,
     desc
  */
  const CARDS = [
    // ==================== 1. IRONBOUND EMPIRE (15 cards) ====================
    { id: "ib_reinhardt", name: "鐵壁總督萊因哈特", faction: "ironbound", tier: "gold", type: "unit", power: 7, armor: 3, provision: 11, row: "melee", tags: ["指揮官", "騎士"], keywords: ["deploy", "defender", "armor"], targetType: "none", abilityId: "ib_reinhardt_deploy", desc: "衛士。部署（近戰）：使此排所有其他友軍獲得 +1 戰力與 1 點護甲。" },
    { id: "ib_valerius", name: "聖盾騎士瓦勒里烏斯", faction: "ironbound", tier: "gold", type: "unit", power: 6, armor: 2, provision: 10, row: "any", tags: ["騎士"], keywords: ["formation", "order", "adjacent"], targetType: "none", abilityId: "formation_base", orderAbilityId: "ib_valerius_order", orderCooldown: 1, orderCharges: 2, desc: "列陣。指令（2 充能）：使左右相鄰友軍各獲得 +2 戰力與 1 點護甲。" },
    { id: "ib_siege_master", name: "攻城總工程師戈登", faction: "ironbound", tier: "gold", type: "unit", power: 5, armor: 1, provision: 9, row: "ranged", tags: ["工程師"], keywords: ["deploy", "ranged", "order"], targetType: "target_enemy", abilityId: "ib_siege_deploy", orderAbilityId: "ib_siege_order", orderCooldown: 2, orderCharges: 1, desc: "部署（遠程）：對 1 名敵軍造成 3 點傷害。指令：對 1 名敵軍造成等於我方全場「護甲」總和一半（至多 5 點）的傷害。" },
    { id: "ib_banner_bearer", name: "帝國金獅旗手", faction: "ironbound", tier: "gold", type: "unit", power: 5, armor: 0, provision: 8, row: "any", tags: ["士兵"], keywords: ["deploy", "adjacent"], targetType: "none", abilityId: "ib_banner_deploy", desc: "部署：使同排所有「士兵」與「騎士」友軍獲得 +1 戰力；若自身左右皆有友軍，額外獲得 +2 戰力。" },
    { id: "ib_steel_golem", name: "鍛鋼巨像", faction: "ironbound", tier: "gold", type: "unit", power: 8, armor: 4, provision: 9, row: "melee", tags: ["構造體"], keywords: ["resilience", "armor"], targetType: "none", abilityId: "none", desc: "堅韌、護甲 4。憑藉厚重裝甲駐守前線直到下一回合。" },
    { id: "ib_royal_order", name: "帝國集結令", faction: "ironbound", tier: "gold", type: "special", power: 0, armor: 0, provision: 8, row: "any", tags: ["戰術"], keywords: ["deploy"], targetType: "target_row_ally", abilityId: "ib_royal_order", desc: "指定我方一排：該排所有友軍獲得 +1 戰力與 2 點護甲，並召喚 1 名「鐵衛新兵（3 戰力、1 護甲）」。" },
    { id: "ib_phalanx", name: "鐵誓方陣兵", faction: "ironbound", tier: "bronze", type: "unit", power: 4, armor: 2, provision: 5, row: "melee", tags: ["士兵"], keywords: ["deploy", "adjacent", "armor"], targetType: "none", abilityId: "ib_phalanx_deploy", desc: "部署（近戰）：若左右任一相鄰位置有友軍，獲得 +2 戰力與 1 點護甲。" },
    { id: "ib_crossbow", name: "重甲弩手", faction: "ironbound", tier: "bronze", type: "unit", power: 4, armor: 1, provision: 5, row: "ranged", tags: ["士兵"], keywords: ["deploy", "ranged"], targetType: "target_enemy", abilityId: "ib_crossbow_deploy", desc: "部署（遠程）：對 1 名敵軍造成 2 點傷害；若自身擁有護甲，改為造成 3 點傷害。" },
    { id: "ib_armorsmith", name: "軍械護甲匠", faction: "ironbound", tier: "bronze", type: "unit", power: 4, armor: 0, provision: 4, row: "any", tags: ["工匠"], keywords: ["deploy", "adjacent"], targetType: "target_ally", abilityId: "ib_armorsmith_deploy", desc: "部署：使 1 名友軍獲得 3 點護甲與 +1 戰力。" },
    { id: "ib_vanguard", name: "先鋒騎兵", faction: "ironbound", tier: "bronze", type: "unit", power: 5, armor: 1, provision: 5, row: "any", tags: ["騎士"], keywords: ["formation"], targetType: "none", abilityId: "formation_base", desc: "列陣。近戰排獲得「狂熱」（無指令時改為 +1 戰力）；遠程排獲得 +2 護甲與 +1 戰力。" },
    { id: "ib_ballista", name: "雙連重弩車", faction: "ironbound", tier: "bronze", type: "unit", power: 3, armor: 2, provision: 5, row: "ranged", tags: ["攻城器械"], keywords: ["order", "ranged"], targetType: "target_enemy", abilityId: "none", orderAbilityId: "ib_ballista_order", orderCooldown: 2, orderCharges: 2, desc: "指令（2 充能，冷卻 2）：對 1 名敵軍造成 2 點傷害。" },
    { id: "ib_shieldmaiden", name: "誓約盾衛", faction: "ironbound", tier: "bronze", type: "unit", power: 4, armor: 2, provision: 4, row: "melee", tags: ["士兵"], keywords: ["deploy", "adjacent"], targetType: "none", abilityId: "ib_shieldmaiden_deploy", desc: "部署：使左右相鄰友軍各獲得 2 點護甲。" },
    { id: "ib_drummer", name: "軍鼓手", faction: "ironbound", tier: "bronze", type: "unit", power: 3, armor: 1, provision: 5, row: "any", tags: ["士兵"], keywords: ["adjacent"], targetType: "none", abilityId: "ib_drummer_engine", desc: "每回合結束時，使右側相鄰的友軍獲得 +1 戰力。" },
    { id: "ib_reinforce", name: "防線加固", faction: "ironbound", tier: "bronze", type: "special", power: 0, armor: 0, provision: 4, row: "any", tags: ["戰術"], keywords: ["deploy"], targetType: "target_ally", abilityId: "ib_reinforce", desc: "使 1 名友軍獲得 +4 戰力與 2 點護甲。" },
    { id: "ib_trebuchet", name: "帝國投石機", faction: "ironbound", tier: "bronze", type: "unit", power: 4, armor: 1, provision: 6, row: "ranged", tags: ["攻城器械"], keywords: ["ranged"], targetType: "none", abilityId: "ib_trebuchet_engine", desc: "遠程限定：每回合結束時，隨機對敵方「遠程排」1 名單位造成 1 點傷害。" },

    // ==================== 2. SHADOW COVENANT (15 cards) ====================
    { id: "sh_morvath", name: "議會大刺客莫爾瓦斯", faction: "shadow", tier: "gold", type: "unit", power: 5, armor: 0, provision: 11, row: "melee", tags: ["刺客", "領袖"], keywords: ["deploy", "poison"], targetType: "target_enemy", abilityId: "sh_morvath_deploy", desc: "部署：對 1 名敵軍施加「中毒」，並對其左右相鄰敵軍各造成 2 點傷害。" },
    { id: "sh_vespera", name: "血月毒后薇絲珀拉", faction: "shadow", tier: "gold", type: "unit", power: 6, armor: 0, provision: 10, row: "ranged", tags: ["巫師", "刺客"], keywords: ["deploy", "bleeding"], targetType: "target_row_enemy", abilityId: "sh_vespera_deploy", desc: "部署（遠程）：對敵方指定一排所有單位施加 2 回合「流血」。" },
    { id: "sh_inquisitor", name: "沉默審判官", faction: "shadow", tier: "gold", type: "unit", power: 6, armor: 1, provision: 9, row: "any", tags: ["密探"], keywords: ["deploy", "lock"], targetType: "target_enemy", abilityId: "sh_inquisitor_deploy", desc: "部署：對 1 名敵軍施加「鎖定」並造成 3 點傷害。" },
    { id: "sh_mirage", name: "幻影分身師", faction: "shadow", tier: "gold", type: "unit", power: 5, armor: 0, provision: 8, row: "any", tags: ["刺客"], keywords: ["deploy", "veil"], targetType: "none", abilityId: "sh_mirage_deploy", desc: "面紗。部署：於另一排召喚 1 名「影分身（4 戰力、註定）」。" },
    { id: "sh_nightmare", name: "噬魂暗影", faction: "shadow", tier: "gold", type: "unit", power: 4, armor: 0, provision: 8, row: "any", tags: ["暗影"], keywords: ["deploy"], targetType: "none", abilityId: "sh_nightmare_engine", desc: "每當敵軍被施加「流血」或「中毒」時，自身獲得 +1 戰力。" },
    { id: "sh_assassinate", name: "精準暗殺", faction: "shadow", tier: "gold", type: "special", power: 0, armor: 0, provision: 8, row: "any", tags: ["謀略"], keywords: ["deploy"], targetType: "target_enemy", abilityId: "sh_assassinate", desc: "對 1 名敵軍造成 5 點傷害；若其左右沒有相鄰敵軍（孤立），改為造成 8 點傷害。" },
    { id: "sh_fang", name: "毒牙密探", faction: "shadow", tier: "bronze", type: "unit", power: 4, armor: 0, provision: 5, row: "any", tags: ["刺客"], keywords: ["deploy", "poison"], targetType: "target_enemy", abilityId: "sh_fang_deploy", desc: "部署：對 1 名敵軍施加「中毒」。" },
    { id: "sh_ripper", name: "割喉伏擊者", faction: "shadow", tier: "bronze", type: "unit", power: 4, armor: 0, provision: 5, row: "melee", tags: ["刺客"], keywords: ["deploy", "bleeding"], targetType: "target_enemy", abilityId: "sh_ripper_deploy", desc: "部署（近戰）：對 1 名敵軍造成 2 點傷害並施加 2 回合「流血」。" },
    { id: "sh_silencer", name: "封口密使", faction: "shadow", tier: "bronze", type: "unit", power: 4, armor: 0, provision: 5, row: "any", tags: ["密探"], keywords: ["deploy", "lock"], targetType: "target_enemy", abilityId: "sh_silencer_deploy", desc: "部署：對 1 名敵軍施加「鎖定」。" },
    { id: "sh_chemist", name: "黑市煉毒師", faction: "shadow", tier: "bronze", type: "unit", power: 3, armor: 0, provision: 4, row: "ranged", tags: ["煉金師"], keywords: ["order", "poison"], targetType: "target_enemy", abilityId: "none", orderAbilityId: "sh_chemist_order", orderCooldown: 1, orderCharges: 1, desc: "指令：對 1 名敵軍施加「中毒」。" },
    { id: "sh_bleeder", name: "血蝠斥候", faction: "shadow", tier: "bronze", type: "unit", power: 4, armor: 0, provision: 4, row: "ranged", tags: ["野獸"], keywords: ["deploy", "bleeding"], targetType: "target_enemy", abilityId: "sh_bleeder_deploy", desc: "部署：對 1 名敵軍施加 4 回合「流血」。" },
    { id: "sh_executioner", name: "暗影劊子手", faction: "shadow", tier: "bronze", type: "unit", power: 4, armor: 0, provision: 5, row: "melee", tags: ["刺客"], keywords: ["deploy"], targetType: "target_enemy", abilityId: "sh_executioner_deploy", desc: "部署：對 1 名敵軍造成 1 點傷害；若目標身上有流血或中毒，額外造成 3 點傷害。" },
    { id: "sh_cloak", name: "夜幕斗篷", faction: "shadow", tier: "bronze", type: "special", power: 0, armor: 0, provision: 4, row: "any", tags: ["謀略"], keywords: ["deploy", "veil"], targetType: "target_ally", abilityId: "sh_cloak", desc: "使 1 名友軍獲得 +3 戰力與「面紗」。" },
    { id: "sh_toxic_brew", name: "劇毒藥劑", faction: "shadow", tier: "bronze", type: "special", power: 0, armor: 0, provision: 5, row: "any", tags: ["煉金"], keywords: ["deploy", "poison"], targetType: "target_enemy", abilityId: "sh_toxic_brew", desc: "對 1 名敵軍造成 2 點傷害並施加「中毒」。" },
    { id: "sh_stalker", name: "街巷潛行者", faction: "shadow", tier: "bronze", type: "unit", power: 5, armor: 0, provision: 4, row: "any", tags: ["刺客"], keywords: ["veil"], targetType: "none", abilityId: "none", desc: "面紗。穩健的基礎潛行單位，免疫對手負面狀態。" },

    // ==================== 3. VERDANT PACT (15 cards) ====================
    { id: "vd_sylvia", name: "森之女皇希爾薇婭", faction: "verdant", tier: "gold", type: "unit", power: 6, armor: 0, provision: 11, row: "ranged", tags: ["精靈", "德魯伊"], keywords: ["deploy", "vitality", "adjacent"], targetType: "none", abilityId: "vd_sylvia_deploy", desc: "部署（遠程）：使同排所有友軍獲得 2 回合「活力」，並使相鄰友軍額外 +2 戰力。" },
    { id: "vd_gale", name: "疾風箭聖蓋爾", faction: "verdant", tier: "gold", type: "unit", power: 5, armor: 0, provision: 10, row: "ranged", tags: ["精靈", "弓箭手"], keywords: ["deploy", "ranged", "order"], targetType: "target_any_unit", abilityId: "vd_gale_deploy", orderAbilityId: "vd_gale_order", orderCooldown: 1, orderCharges: 1, desc: "部署：移動 1 名敵軍至另一排並造成 3 點傷害。指令：對敵方「遠程排」所有單位造成 1 點傷害。" },
    { id: "vd_treant", name: "千年樹精長老", faction: "verdant", tier: "gold", type: "unit", power: 7, armor: 2, provision: 9, row: "melee", tags: ["樹精"], keywords: ["defender", "vitality"], targetType: "none", abilityId: "vd_treant_deploy", desc: "衛士。部署：自身獲得 3 回合「活力」。" },
    { id: "vd_dryad_queen", name: "翠羽花靈", faction: "verdant", tier: "gold", type: "unit", power: 5, armor: 0, provision: 8, row: "any", tags: ["林精"], keywords: ["deploy", "vitality"], targetType: "none", abilityId: "vd_dryad_engine", desc: "每回合結束時，若自身擁有「活力」，使左右相鄰友軍各獲得 +1 戰力。" },
    { id: "vd_ambush", name: "密林伏擊隊", faction: "verdant", tier: "gold", type: "unit", power: 5, armor: 0, provision: 8, row: "any", tags: ["精靈"], keywords: ["deploy"], targetType: "none", abilityId: "vd_ambush_deploy", desc: "部署：於左右兩側（或同排）召喚 2 名「林精新兵（2 戰力、註定）」。" },
    { id: "vd_nature_wrath", name: "自然怒潮", faction: "verdant", tier: "gold", type: "special", power: 0, armor: 0, provision: 8, row: "any", tags: ["自然"], keywords: ["deploy"], targetType: "target_enemy", abilityId: "vd_nature_wrath", desc: "對 1 名敵軍造成 4 點傷害並將其移動至另一排，同時使我方隨機 1 名單位獲得 4 回合「活力」。" },
    { id: "vd_archer", name: "蒼翠長弓手", faction: "verdant", tier: "bronze", type: "unit", power: 4, armor: 0, provision: 5, row: "ranged", tags: ["精靈"], keywords: ["deploy", "ranged"], targetType: "target_enemy", abilityId: "vd_archer_deploy", desc: "部署（遠程）：對 1 名敵軍造成 2 點傷害，並移動自身（若在近戰則無效）。" },
    { id: "vd_mover", name: "林間斥候", faction: "verdant", tier: "bronze", type: "unit", power: 4, armor: 0, provision: 5, row: "any", tags: ["精靈"], keywords: ["deploy"], targetType: "target_any_unit", abilityId: "vd_mover_deploy", desc: "部署：移動場上任意 1 名單位至另一排；若為友軍 +2 戰力，若為敵軍造成 2 點傷害。" },
    { id: "vd_healer", name: "林精織癒者", faction: "verdant", tier: "bronze", type: "unit", power: 4, armor: 0, provision: 4, row: "any", tags: ["林精"], keywords: ["deploy", "vitality"], targetType: "target_ally", abilityId: "vd_healer_deploy", desc: "部署：賦予 1 名友軍 4 回合「活力」（若目標已有活力則改為立即 +2 戰力）。" },
    { id: "vd_panther", name: "幽林獵豹", faction: "verdant", tier: "bronze", type: "unit", power: 4, armor: 0, provision: 5, row: "melee", tags: ["野獸"], keywords: ["deploy", "melee"], targetType: "target_enemy", abilityId: "vd_panther_deploy", desc: "部署（近戰）：對敵方「近戰排」1 名單位造成 3 點傷害。" },
    { id: "vd_sapling", name: "共生幼苗", faction: "verdant", tier: "bronze", type: "unit", power: 3, armor: 0, provision: 4, row: "any", tags: ["樹精"], keywords: ["adjacent"], targetType: "none", abilityId: "vd_sapling_engine", desc: "每當你打出「自然」或「林精」卡牌時，自身獲得 +1 戰力。" },
    { id: "vd_wind_dancer", name: "風舞劍士", faction: "verdant", tier: "bronze", type: "unit", power: 4, armor: 0, provision: 5, row: "any", tags: ["精靈"], keywords: ["order"], targetType: "none", abilityId: "none", orderAbilityId: "vd_wind_order", orderCooldown: 1, orderCharges: 2, desc: "指令（2 充能）：移動自身至另一排並獲得 +2 戰力。" },
    { id: "vd_thorn_trap", name: "荊棘藤蔓", faction: "verdant", tier: "bronze", type: "special", power: 0, armor: 0, provision: 4, row: "any", tags: ["自然"], keywords: ["deploy"], targetType: "target_enemy", abilityId: "vd_thorn_trap", desc: "對 1 名敵軍造成 3 點傷害；若目標位於遠程排，將其拖曳至近戰排。" },
    { id: "vd_dew", name: "晨露祝福", faction: "verdant", tier: "bronze", type: "special", power: 0, armor: 0, provision: 4, row: "any", tags: ["自然"], keywords: ["deploy", "vitality"], targetType: "target_ally", abilityId: "vd_dew", desc: "使 1 名友軍獲得 +2 戰力與 4 回合「活力」。" },
    { id: "vd_sentinel", name: "橡木哨兵", faction: "verdant", tier: "bronze", type: "unit", power: 5, armor: 1, provision: 4, row: "melee", tags: ["樹精"], keywords: ["vitality"], targetType: "none", abilityId: "vd_sentinel_deploy", desc: "部署：自身獲得 1 回合「活力」。" },

    // ==================== 4. ABYSSAL TIDE (15 cards) ====================
    { id: "ab_leviathan", name: "深海巨獸利維坦", faction: "abyssal", tier: "gold", type: "unit", power: 8, armor: 1, provision: 11, row: "melee", tags: ["巨獸"], keywords: ["deploy", "consume", "adjacent"], targetType: "target_ally", abilityId: "ab_leviathan_deploy", desc: "部署：吞噬 1 名友軍單位，吸收其戰力並額外獲得 +2 戰力。" },
    { id: "ab_siren", name: "潮汐女妖賽壬", faction: "abyssal", tier: "gold", type: "unit", power: 5, armor: 0, provision: 10, row: "ranged", tags: ["海妖"], keywords: ["deploy", "ranged"], targetType: "target_row_enemy", abilityId: "ab_siren_deploy", desc: "部署（遠程）：對敵方指定一排施加 3 回合「深海驟雨」（每回合對該排最多 2 名隨機敵軍各造成 1 點傷害）。" },
    { id: "ab_drowned_king", name: "沉沒王座亡君", faction: "abyssal", tier: "gold", type: "unit", power: 6, armor: 0, provision: 9, row: "any", tags: ["不死"], keywords: ["deathwish"], targetType: "none", abilityId: "ab_king_deathwish", desc: "遺願：於同排召喚 2 名「深海怨靈（4 戰力、註定）」。" },
    { id: "ab_kraken_arm", name: "克拉肯觸手", faction: "abyssal", tier: "gold", type: "unit", power: 6, armor: 0, provision: 8, row: "melee", tags: ["巨獸"], keywords: ["deploy", "adjacent"], targetType: "none", abilityId: "ab_kraken_deploy", desc: "部署：對敵方「近戰排」全體造成 1 點傷害；每擊傷 1 名敵軍，自身 +1 戰力。" },
    { id: "ab_hag", name: "腐沼巫婆", faction: "abyssal", tier: "gold", type: "unit", power: 5, armor: 0, provision: 8, row: "ranged", tags: ["巫婆"], keywords: ["deploy", "consume"], targetType: "target_ally", abilityId: "ab_hag_deploy", desc: "部署：觸發 1 名友軍的「遺願」（不摧毀它），並使自身 +2 戰力。" },
    { id: "ab_maelstrom", name: "無盡漩渦", faction: "abyssal", tier: "gold", type: "special", power: 0, armor: 0, provision: 8, row: "any", tags: ["天災"], keywords: ["deploy"], targetType: "target_row_enemy", abilityId: "ab_maelstrom", desc: "對敵方指定一排所有單位造成 2 點傷害，並施加 2 回合「蝕骨迷霧」。" },
    { id: "ab_ghoul", name: "食屍深海鬼", faction: "abyssal", tier: "bronze", type: "unit", power: 4, armor: 0, provision: 5, row: "melee", tags: ["魔物"], keywords: ["deploy", "consume"], targetType: "target_ally", abilityId: "ab_consume_deploy", desc: "部署：吞噬 1 名友軍單位，吸收其戰力。" },
    { id: "ab_larva", name: "深淵卵囊", faction: "abyssal", tier: "bronze", type: "unit", power: 2, armor: 0, provision: 5, row: "any", tags: ["蟲群"], keywords: ["deathwish"], targetType: "none", abilityId: "ab_larva_deathwish", desc: "遺願：於隨機一排召喚 2 名「深淵幼蟲（3 戰力、註定）」。" },
    { id: "ab_wraith", name: "溺亡水鬼", faction: "abyssal", tier: "bronze", type: "unit", power: 4, armor: 0, provision: 4, row: "melee", tags: ["魔物"], keywords: ["deathwish"], targetType: "none", abilityId: "ab_wraith_deathwish", desc: "遺願：對敵方隨機 1 名單位造成 4 點傷害。" },
    { id: "ab_foglet", name: "海霧幽影", faction: "abyssal", tier: "bronze", type: "unit", power: 4, armor: 0, provision: 4, row: "ranged", tags: ["魔物"], keywords: ["deathwish"], targetType: "none", abilityId: "ab_foglet_deathwish", desc: "遺願：使我方隨機 1 名友軍獲得 +4 戰力。" },
    { id: "ab_harpy", name: "海崖鷹身女妖", faction: "abyssal", tier: "bronze", type: "unit", power: 3, armor: 0, provision: 5, row: "any", tags: ["野獸"], keywords: ["deploy"], targetType: "target_enemy", abilityId: "ab_harpy_deploy", desc: "部署：對 1 名敵軍造成 2 點傷害，並於近戰排召喚 1 名「幼雛（2 戰力、註定）」。" },
    { id: "ab_barnacle", name: "甲殼巨蟹", faction: "abyssal", tier: "bronze", type: "unit", power: 5, armor: 2, provision: 5, row: "melee", tags: ["蟲群"], keywords: ["consume"], targetType: "none", abilityId: "ab_barnacle_engine", desc: "每當場上有友軍被「吞噬」或「摧毀」時，自身獲得 +1 戰力。" },
    { id: "ab_frost_wave", name: "刺骨寒潮", faction: "abyssal", tier: "bronze", type: "special", power: 0, armor: 0, provision: 5, row: "any", tags: ["天災"], keywords: ["deploy"], targetType: "target_row_enemy", abilityId: "ab_frost_wave", desc: "對敵方指定一排施加 3 回合「刺骨寒霜」（每回合對該排最高戰力敵軍造成 2 點傷害）。" },
    { id: "ab_dark_ritual", name: "深淵獻祭", faction: "abyssal", tier: "bronze", type: "special", power: 0, armor: 0, provision: 4, row: "any", tags: ["儀式"], keywords: ["deploy"], targetType: "target_ally", abilityId: "ab_dark_ritual", desc: "摧毀 1 名友軍（觸發遺願），使我方全場其他單位各獲得 +1 戰力。" },
    { id: "ab_abyss_guard", name: "潮汐巨蜥", faction: "abyssal", tier: "bronze", type: "unit", power: 6, armor: 0, provision: 5, row: "melee", tags: ["魔物"], keywords: ["none"], targetType: "none", abilityId: "none", desc: "高基礎戰力的前線巨獸，適合做為吞噬的優質養分。" },

    // ==================== 5. FROSTCROWN CLANS (15 cards) ====================
    { id: "fc_bjorn", name: "不滅狂王比約恩", faction: "frostcrown", tier: "gold", type: "unit", power: 7, armor: 1, provision: 11, row: "melee", tags: ["戰士", "領袖"], keywords: ["deploy", "bloodthirst", "berserk"], targetType: "target_enemy", abilityId: "fc_bjorn_deploy", desc: "部署：對 1 名敵軍造成 3 點傷害。嗜血 2（場上有 ≥2 名受損敵軍）：自身額外獲得 +4 戰力。" },
    { id: "fc_freya_priest", name: "聖火復活祭司芙蕾雅", faction: "frostcrown", tier: "gold", type: "unit", power: 4, armor: 0, provision: 10, row: "ranged", tags: ["祭司"], keywords: ["deploy", "ranged"], targetType: "target_graveyard", abilityId: "fc_freya_deploy", desc: "部署（遠程）：從我方墓場選擇 1 名銅卡單位直接打出至戰場。" },
    { id: "fc_ulfric", name: "血誓巨熊烏爾弗里克", faction: "frostcrown", tier: "gold", type: "unit", power: 9, armor: 0, provision: 9, row: "melee", tags: ["野獸", "狂戰士"], keywords: ["resilience", "berserk"], targetType: "none", abilityId: "fc_ulfric_deploy", desc: "堅韌。部署：對自身造成 2 點傷害；若處於「狂戰（受損）」狀態，每回合結束回復 1 戰力。" },
    { id: "fc_harald", name: "雷霆戰船長哈拉爾德", faction: "frostcrown", tier: "gold", type: "unit", power: 6, armor: 2, provision: 9, row: "ranged", tags: ["海盜"], keywords: ["deploy", "ranged"], targetType: "none", abilityId: "fc_harald_deploy", desc: "部署：對敵方全場隨機造成 5 次 1 點傷害（可重複命中）。" },
    { id: "fc_valkyrie", name: "霜原女戰神", faction: "frostcrown", tier: "gold", type: "unit", power: 6, armor: 0, provision: 8, row: "melee", tags: ["戰士"], keywords: ["deploy", "bloodthirst"], targetType: "target_enemy", abilityId: "fc_valkyrie_deploy", desc: "部署：對 1 名敵軍造成 2 點傷害；嗜血 3：改為造成 5 點傷害。" },
    { id: "fc_blood_eagle", name: "血鷹戰歌", faction: "frostcrown", tier: "gold", type: "special", power: 0, armor: 0, provision: 8, row: "any", tags: ["突襲"], keywords: ["deploy", "bloodthirst"], targetType: "target_enemy", abilityId: "fc_blood_eagle", desc: "對 1 名敵軍造成 3 點傷害；若擊殺目標（或嗜血 3），從牌庫隨機召喚 1 名銅卡戰士至近戰排。" },
    { id: "fc_berserker", name: "霜牙狂戰士", faction: "frostcrown", tier: "bronze", type: "unit", power: 5, armor: 0, provision: 5, row: "melee", tags: ["戰士"], keywords: ["deploy", "berserk"], targetType: "none", abilityId: "fc_berserker_deploy", desc: "部署：對自身造成 1 點傷害，並使隨機 1 名敵軍受到 3 點傷害。" },
    { id: "fc_raider", name: "長船劫掠者", faction: "frostcrown", tier: "bronze", type: "unit", power: 4, armor: 0, provision: 4, row: "melee", tags: ["海盜"], keywords: ["deploy", "bloodthirst"], targetType: "target_enemy", abilityId: "fc_raider_deploy", desc: "部署：對 1 名敵軍造成 2 點傷害；嗜血 1：改為造成 3 點傷害。" },
    { id: "fc_medic", name: "氏族草藥師", faction: "frostcrown", tier: "bronze", type: "unit", power: 3, armor: 0, provision: 5, row: "ranged", tags: ["祭司"], keywords: ["deploy", "ranged"], targetType: "target_graveyard", abilityId: "fc_medic_deploy", desc: "部署（遠程）：從我方墓場復活 1 名資源點 ≤ 5 的銅卡單位。" },
    { id: "fc_axeman", name: "重斧勇士", faction: "frostcrown", tier: "bronze", type: "unit", power: 4, armor: 1, provision: 5, row: "melee", tags: ["戰士"], keywords: ["bloodthirst"], targetType: "none", abilityId: "fc_axeman_engine", desc: "每回合結束時，若場上有 ≥2 名受損敵軍，自身獲得 +1 戰力。" },
    { id: "fc_shield_maiden", name: "霜盾女戰士", faction: "frostcrown", tier: "bronze", type: "unit", power: 4, armor: 0, provision: 4, row: "melee", tags: ["戰士"], keywords: ["deploy"], targetType: "target_ally", abilityId: "fc_shield_maiden_deploy", desc: "部署：治療 1 名受損友軍 3 點戰力並賦予 2 點護甲。" },
    { id: "fc_harpoon", name: "投矛獵手", faction: "frostcrown", tier: "bronze", type: "unit", power: 4, armor: 0, provision: 5, row: "ranged", tags: ["海盜"], keywords: ["deploy", "ranged"], targetType: "target_enemy", abilityId: "fc_harpoon_deploy", desc: "部署（遠程）：對 1 名敵軍造成 2 點傷害，若目標位於近戰排額外造成 1 點傷害。" },
    { id: "fc_war_cry", name: "嗜血戰吼", faction: "frostcrown", tier: "bronze", type: "special", power: 0, armor: 0, provision: 4, row: "any", tags: ["突襲"], keywords: ["deploy", "bloodthirst"], targetType: "target_ally", abilityId: "fc_war_cry", desc: "使 1 名友軍獲得 +3 戰力；若目標已受損，改為獲得 +5 戰力。" },
    { id: "fc_skirmish", name: "劈砍突襲", faction: "frostcrown", tier: "bronze", type: "special", power: 0, armor: 0, provision: 4, row: "any", tags: ["突襲"], keywords: ["deploy"], targetType: "target_enemy", abilityId: "fc_skirmish", desc: "對 1 名敵軍造成 4 點傷害。" },
    { id: "fc_bear", name: "冰原戰熊", faction: "frostcrown", tier: "bronze", type: "unit", power: 6, armor: 0, provision: 5, row: "melee", tags: ["野獸"], keywords: ["none"], targetType: "none", abilityId: "none", desc: "強壯的近戰野獸，擁有 6 點基礎戰力。" },

    // ==================== 6. ASTRAL CONCLAVE (15 cards) ====================
    { id: "as_celeste", name: "星界大法師塞萊斯特", faction: "astral", tier: "gold", type: "unit", power: 5, armor: 0, provision: 11, row: "ranged", tags: ["法師"], keywords: ["deploy", "shield", "zeal", "order"], targetType: "target_enemy", abilityId: "as_celeste_deploy", orderAbilityId: "as_celeste_order", orderCooldown: 1, orderCharges: 2, zeal: true, desc: "護盾、狂熱。部署：使同排友軍獲得「護盾」。指令（2 充能）：對 1 名敵軍造成 3 點傷害。" },
    { id: "as_chronos", name: "時空導師克羅諾斯", faction: "astral", tier: "gold", type: "unit", power: 6, armor: 0, provision: 10, row: "ranged", tags: ["法師"], keywords: ["deploy"], targetType: "none", abilityId: "as_chronos_deploy", desc: "部署：從牌庫隨機將 1 張「法術」牌置入手牌（淨抽牌需棄置 1 張隨機手牌，或直接打出 1 張隨機銅卡法術）。簡化為：直接從牌庫觸發 1 張隨機銅卡特殊牌！" },
    { id: "as_aegis_knight", name: "星輝聖衛", faction: "astral", tier: "gold", type: "unit", power: 6, armor: 0, provision: 9, row: "melee", tags: ["聖騎士"], keywords: ["defender", "shield"], targetType: "none", abilityId: "as_aegis_deploy", desc: "衛士、護盾。部署：使左右相鄰友軍各獲得「護盾」。" },
    { id: "as_oracle", name: "預言先知", faction: "astral", tier: "gold", type: "unit", power: 5, armor: 0, provision: 8, row: "ranged", tags: ["法師"], keywords: ["shield", "order"], targetType: "target_ally", abilityId: "none", orderAbilityId: "as_oracle_order", orderCooldown: 1, orderCharges: 3, desc: "護盾。指令（3 充能）：使 1 名友軍獲得 +2 戰力；每打出 1 張法術牌自動 +1 充能。" },
    { id: "as_nova", name: "星辰隕落", faction: "astral", tier: "gold", type: "special", power: 0, armor: 0, provision: 9, row: "any", tags: ["法術"], keywords: ["deploy"], targetType: "target_row_enemy", abilityId: "as_nova", desc: "法術：對敵方指定一排所有單位造成 2 點傷害；若該排單位 ≥ 4 名，改為造成 3 點傷害。" },
    { id: "as_archon", name: "秘法執政官", faction: "astral", tier: "gold", type: "unit", power: 6, armor: 0, provision: 8, row: "any", tags: ["法師"], keywords: ["shield"], targetType: "none", abilityId: "as_archon_engine", desc: "護盾。每當你打出「法術」牌時，自身獲得 +2 戰力。" },
    { id: "as_apprentice", name: "星輝學徒", faction: "astral", tier: "bronze", type: "unit", power: 4, armor: 0, provision: 4, row: "ranged", tags: ["法師"], keywords: ["shield"], targetType: "none", abilityId: "as_apprentice_engine", desc: "護盾。每當我方場上有單位獲得「護盾」時，自身獲得 +1 戰力。" },
    { id: "as_battlemage", name: "秘法戰士", faction: "astral", tier: "bronze", type: "unit", power: 4, armor: 0, provision: 5, row: "melee", tags: ["法師"], keywords: ["deploy", "shield"], targetType: "target_enemy", abilityId: "as_battlemage_deploy", desc: "護盾。部署：對 1 名敵軍造成 2 點傷害。" },
    { id: "as_charger", name: "魔力導師", faction: "astral", tier: "bronze", type: "unit", power: 4, armor: 0, provision: 5, row: "ranged", tags: ["法師"], keywords: ["deploy"], targetType: "target_ally", abilityId: "as_charger_deploy", desc: "部署：為 1 名友軍賦予「護盾」並 +1 戰力。" },
    { id: "as_scribe", name: "星象書記官", faction: "astral", tier: "bronze", type: "unit", power: 4, armor: 0, provision: 4, row: "ranged", tags: ["學者"], keywords: ["order"], targetType: "target_enemy", abilityId: "none", orderAbilityId: "as_scribe_order", orderCooldown: 2, orderCharges: 2, desc: "指令（2 充能，冷卻 2）：對 1 名敵軍造成 2 點傷害。" },
    { id: "as_prism", name: "稜鏡護衛", faction: "astral", tier: "bronze", type: "unit", power: 4, armor: 0, provision: 5, row: "melee", tags: ["構造體"], keywords: ["shield", "adjacent"], targetType: "none", abilityId: "as_prism_deploy", desc: "護盾。部署：若相鄰友軍擁有「護盾」，自身獲得 +3 戰力。" },
    { id: "as_bolt", name: "奧術飛彈", faction: "astral", tier: "bronze", type: "special", power: 0, armor: 0, provision: 4, row: "any", tags: ["法術"], keywords: ["deploy"], targetType: "target_enemy", abilityId: "as_bolt", desc: "法術：對 1 名敵軍造成 4 點傷害。" },
    { id: "as_aegis_spell", name: "星界庇護", faction: "astral", tier: "bronze", type: "special", power: 0, armor: 0, provision: 4, row: "any", tags: ["法術"], keywords: ["deploy", "shield"], targetType: "target_ally", abilityId: "as_aegis_spell", desc: "法術：使 1 名友軍獲得 +3 戰力與「護盾」。" },
    { id: "as_dispel", name: "星輝驅散", faction: "astral", tier: "bronze", type: "special", power: 0, armor: 0, provision: 5, row: "any", tags: ["法術"], keywords: ["deploy", "purify"], targetType: "target_any_unit", abilityId: "as_dispel", desc: "法術：淨化任意 1 名單位；若為友軍 +2 戰力，若為敵軍造成 2 點傷害。" },
    { id: "as_sentinel", name: "秘法傀儡", faction: "astral", tier: "bronze", type: "unit", power: 5, armor: 0, provision: 4, row: "melee", tags: ["構造體"], keywords: ["shield"], targetType: "none", abilityId: "none", desc: "護盾。穩固的前線秘法造物。" },

    // ==================== 7. NEUTRAL CARDS (18 cards) ====================
    { id: "neu_wanderer", name: "蒼白行者凱爾", faction: "neutral", tier: "gold", type: "unit", power: 3, armor: 0, provision: 10, row: "melee", tags: ["獵魔士"], keywords: ["deploy"], targetType: "target_enemy", abilityId: "neu_wanderer_deploy", desc: "部署：摧毀 1 名當前戰力 ≥ 9 的敵軍單位。" },
    { id: "neu_igni", name: "灼燒裁決", faction: "neutral", tier: "gold", type: "special", power: 0, armor: 0, provision: 10, row: "any", tags: ["法術"], keywords: ["deploy"], targetType: "none", abilityId: "neu_igni", desc: "摧毀雙方戰場上當前戰力最高的單位（若並列最高則全數摧毀）。" },
    { id: "neu_royal_decree", name: "最高敕令", faction: "neutral", tier: "gold", type: "special", power: 0, armor: 0, provision: 9, row: "any", tags: ["戰術"], keywords: ["deploy"], targetType: "none", abilityId: "neu_royal_decree", desc: "從牌庫檢索並隨機召喚 1 名資源點最高的「單位」至戰場，使其獲得 +1 戰力。" },
    { id: "neu_horn", name: "指揮官號角", faction: "neutral", tier: "gold", type: "special", power: 0, armor: 0, provision: 8, row: "any", tags: ["戰術"], keywords: ["deploy", "adjacent"], targetType: "target_ally", abilityId: "neu_horn", desc: "使目標友軍及其左右相鄰最多 5 名單位（目標＋左右各兩名）各獲得 +2 戰力。" },
    { id: "neu_matta", name: "星辰學者萊拉", faction: "neutral", tier: "gold", type: "unit", power: 6, armor: 0, provision: 9, row: "ranged", tags: ["學者"], keywords: ["deploy"], targetType: "none", abilityId: "neu_matta_deploy", desc: "部署：雙方各從牌庫抽取 1 張牌（若手牌已達 10 張則改為使自身 +3 戰力）。" },
    { id: "neu_ciri_dash", name: "時空旅者希琳", faction: "neutral", tier: "gold", type: "unit", power: 5, armor: 0, provision: 9, row: "any", tags: ["旅者"], keywords: ["resilience", "veil"], targetType: "none", abilityId: "none", desc: "堅韌、面紗。免疫狀態且可跨越回合留在戰場上。" },
    { id: "neu_triss", name: "熾焰術士特莉絲", faction: "neutral", tier: "gold", type: "unit", power: 4, armor: 0, provision: 8, row: "ranged", tags: ["法師"], keywords: ["deploy"], targetType: "target_enemy", abilityId: "neu_triss_deploy", desc: "部署：對 1 名敵軍造成 4 點傷害。" },
    { id: "neu_vesemir", name: "老練教官維瑟米爾", faction: "neutral", tier: "gold", type: "unit", power: 5, armor: 1, provision: 8, row: "melee", tags: ["獵魔士"], keywords: ["deploy"], targetType: "none", abilityId: "neu_vesemir_deploy", desc: "部署：使手牌中隨機 3 名單位獲得 +1 戰力。" },
    { id: "neu_clear_sky", name: "晴空萬里", faction: "neutral", tier: "bronze", type: "special", power: 0, armor: 0, provision: 4, row: "any", tags: ["自然"], keywords: ["deploy"], targetType: "none", abilityId: "neu_clear_sky", desc: "清除我方雙排的所有負面天氣效果，並使我方全場受損單位各回復 1 戰力。" },
    { id: "neu_thunder", name: "雷霆藥劑", faction: "neutral", tier: "bronze", type: "special", power: 0, armor: 0, provision: 5, row: "any", tags: ["煉金"], keywords: ["deploy"], targetType: "target_ally", abilityId: "neu_thunder", desc: "使 1 名友軍獲得 +5 戰力。" },
    { id: "neu_swallow", name: "燕子藥水", faction: "neutral", tier: "bronze", type: "special", power: 0, armor: 0, provision: 5, row: "any", tags: ["煉金"], keywords: ["deploy"], targetType: "target_ally", abilityId: "neu_swallow", desc: "使 1 名友軍獲得 +4 戰力與 2 回合「活力」。" },
    { id: "neu_shackles", name: "阻魔金鐐銬", faction: "neutral", tier: "bronze", type: "special", power: 0, armor: 0, provision: 4, row: "any", tags: ["煉金"], keywords: ["deploy", "lock"], targetType: "target_enemy", abilityId: "neu_shackles", desc: "對 1 名敵軍施加「鎖定」並造成 2 點傷害。" },
    { id: "neu_spore", name: "淨化孢子", faction: "neutral", tier: "bronze", type: "special", power: 0, armor: 0, provision: 4, row: "any", tags: ["煉金"], keywords: ["deploy", "purify"], targetType: "target_any_unit", abilityId: "neu_spore", desc: "淨化任意 1 名單位並將其戰力重置為基礎戰力。" },
    { id: "neu_lacerate", name: "橫掃斬擊", faction: "neutral", tier: "bronze", type: "special", power: 0, armor: 0, provision: 6, row: "any", tags: ["戰術"], keywords: ["deploy"], targetType: "target_row_enemy", abilityId: "neu_lacerate", desc: "對敵方指定一排所有單位造成 2 點傷害。" },
    { id: "neu_squirrel", name: "墓穴松鼠", faction: "neutral", tier: "bronze", type: "unit", power: 4, armor: 0, provision: 4, row: "any", tags: ["野獸"], keywords: ["deploy"], targetType: "none", abilityId: "neu_squirrel_deploy", desc: "部署：從對手墓場隨機放逐 1 張牌，自身獲得 +1 戰力。" },
    { id: "neu_mercenary", name: "老練傭兵", faction: "neutral", tier: "bronze", type: "unit", power: 5, armor: 1, provision: 4, row: "any", tags: ["士兵"], keywords: ["none"], targetType: "none", abilityId: "none", desc: "靈活部署於任意排的泛用傭兵。" },
    { id: "neu_bard", name: "吟遊詩人丹德", faction: "neutral", tier: "bronze", type: "unit", power: 3, armor: 0, provision: 5, row: "ranged", tags: ["學者"], keywords: ["deploy", "vitality"], targetType: "target_ally", abilityId: "neu_bard_deploy", desc: "部署（遠程）：使 1 名友軍獲得 +2 戰力與 2 回合「活力」。" },
    { id: "neu_frost_scroll", name: "凜冬卷軸", faction: "neutral", tier: "bronze", type: "special", power: 0, armor: 0, provision: 5, row: "any", tags: ["法術"], keywords: ["deploy"], targetType: "target_row_enemy", abilityId: "ab_frost_wave", desc: "對敵方指定一排施加 3 回合「刺骨寒霜」。" }
  ];

  // Build 25-card competitive starter deck for each faction (strictly within Provision Cap 150 + Leader Bonus)
  const STARTER_DECKS = {
    ironbound: {
      name: "鐵誓盾牆預組",
      leaderId: "ldr_aldric",
      stratagemId: "strat_bastion",
      cards: [
        "ib_reinhardt", "ib_valerius", "ib_siege_master", "ib_banner_bearer", "ib_steel_golem",
        "ib_royal_order", "neu_vesemir", "neu_horn",
        "ib_phalanx", "ib_phalanx", "ib_crossbow", "ib_crossbow", "ib_armorsmith", "ib_armorsmith",
        "ib_vanguard", "ib_vanguard", "ib_ballista", "ib_shieldmaiden", "ib_drummer", "ib_drummer",
        "ib_reinforce", "ib_trebuchet", "neu_thunder", "neu_shackles", "neu_mercenary"
      ]
    },
    shadow: {
      name: "暗影劇毒預組",
      leaderId: "ldr_nightveil",
      stratagemId: "strat_venom",
      cards: [
        "sh_morvath", "sh_vespera", "sh_inquisitor", "sh_mirage", "sh_nightmare",
        "sh_assassinate", "neu_wanderer", "neu_matta",
        "sh_fang", "sh_fang", "sh_ripper", "sh_ripper", "sh_silencer", "sh_silencer",
        "sh_chemist", "sh_chemist", "sh_bleeder", "sh_executioner", "sh_executioner",
        "sh_cloak", "sh_toxic_brew", "sh_toxic_brew", "sh_stalker", "neu_shackles", "neu_squirrel"
      ]
    },
    verdant: {
      name: "蒼翠御風預組",
      leaderId: "ldr_leya",
      stratagemId: "strat_warhorn",
      cards: [
        "vd_sylvia", "vd_gale", "vd_treant", "vd_dryad_queen", "vd_ambush",
        "vd_nature_wrath", "neu_ciri_dash", "neu_horn",
        "vd_archer", "vd_archer", "vd_mover", "vd_mover", "vd_healer", "vd_healer",
        "vd_panther", "vd_panther", "vd_sapling", "vd_sapling", "vd_wind_dancer",
        "vd_thorn_trap", "vd_dew", "vd_dew", "vd_sentinel", "neu_swallow", "neu_bard"
      ]
    },
    abyssal: {
      name: "深淵吞噬預組",
      leaderId: "ldr_mor",
      stratagemId: "strat_tactical",
      cards: [
        "ab_leviathan", "ab_siren", "ab_drowned_king", "ab_kraken_arm", "ab_hag",
        "ab_maelstrom", "neu_igni", "neu_royal_decree",
        "ab_ghoul", "ab_ghoul", "ab_larva", "ab_larva", "ab_wraith", "ab_wraith",
        "ab_foglet", "ab_foglet", "ab_harpy", "ab_harpy", "ab_barnacle",
        "ab_frost_wave", "ab_dark_ritual", "ab_abyss_guard", "ab_abyss_guard", "neu_clear_sky", "neu_thunder"
      ]
    },
    frostcrown: {
      name: "霜冠狂戰預組",
      leaderId: "ldr_helga",
      stratagemId: "strat_tactical",
      cards: [
        "fc_bjorn", "fc_freya_priest", "fc_ulfric", "fc_harald", "fc_valkyrie",
        "fc_blood_eagle", "neu_wanderer", "neu_triss",
        "fc_berserker", "fc_berserker", "fc_raider", "fc_raider", "fc_medic", "fc_medic",
        "fc_axeman", "fc_axeman", "fc_shield_maiden", "fc_harpoon", "fc_harpoon",
        "fc_war_cry", "fc_war_cry", "fc_skirmish", "fc_bear", "fc_bear", "neu_lacerate"
      ]
    },
    astral: {
      name: "星輝秘法預組",
      leaderId: "ldr_eileen",
      stratagemId: "strat_lantern",
      cards: [
        "as_celeste", "as_chronos", "as_aegis_knight", "as_oracle", "as_nova",
        "as_archon", "neu_ciri_dash", "neu_matta",
        "as_apprentice", "as_apprentice", "as_battlemage", "as_battlemage", "as_charger", "as_charger",
        "as_scribe", "as_scribe", "as_prism", "as_prism", "as_bolt", "as_bolt",
        "as_aegis_spell", "as_aegis_spell", "as_dispel", "as_sentinel", "neu_spore"
      ]
    }
  };

  global.GwentData = {
    KEYWORDS,
    FACTIONS,
    LEADERS,
    STRATAGEMS,
    CARDS,
    STARTER_DECKS,
    BASE_PROVISIONS: 150,
    MIN_DECK_SIZE: 25,
    MAX_DECK_SIZE: 40,
    getCardById: id => CARDS.find(c => c.id === id) || STRATAGEMS.find(s => s.id === id) || null,
    getLeaderById: id => LEADERS.find(l => l.id === id) || null,
    getFactionById: id => FACTIONS.find(f => f.id === id) || null,
    getStratagemById: id => STRATAGEMS.find(s => s.id === id) || STRATAGEMS[0]
  };
})(typeof window !== "undefined" ? window : globalThis);
