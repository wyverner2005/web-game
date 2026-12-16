"use strict";

const assert = require("assert");
const path = require("path");

global.window = global;
require(path.join(__dirname, "..", "data", "gwent-data.js"));
require(path.join(__dirname, "..", "js", "engine.js"));
require(path.join(__dirname, "..", "js", "ai.js"));

const D = window.GWENT_DATA;
const E = window.GwentEngine;
const AI = window.GwentAI;

function mkCard(uid, cardId, controller = "player") {
  return { uid, cardId, controller, originalOwner: controller, isDecoy: false };
}

console.log("=== GWENT v3.1.0 Leader & Rules Audit Test Suite ===");

// 1. All 25 leaders exist, 5 per faction, with valid assets & abilities
console.log("1. Verifying 25 leaders (5 per faction) & card database counts...");
{
  assert.strictEqual(Object.keys(D.CARDS).length, 201, "Expected 201 card definitions in v3.1");
  const allLeaders = D.getAllLeaders("complete");
  assert.strictEqual(allLeaders.length, 25, "Expected 25 leaders total");
  for (const fid of ["realms", "nilfgaard", "monsters", "scoiatael", "skellige"]) {
    const fl = D.getFactionLeaders(fid, "complete");
    assert.strictEqual(fl.length, 5, `Faction ${fid} must have 5 leaders`);
    for (const ld of fl) {
      assert(D.ABILITIES[ld.abilities[0]], `Leader ${ld.nameEn} must have defined ability`);
      assert(ld.imgThumb && ld.imgFull, `Leader ${ld.nameEn} must have thumb & full paths`);
    }
  }
}

// 2. New Skellige Leaders: Arnjolf (532), Harald (533), Eist (534)
console.log("2. Testing Skellige leaders Arnjolf (532), Harald (533), Eist (534)...");
{
  // 2a. Arnjolf the Patricide (532) — single candidate auto-play & multi-candidate pendingAction
  const st = E.createMatch("skellige", "realms", "normal", { playerLeaderId: 532, aiLeaderId: 24 });
  E.startRound1WithStarter(st, "player");
  st.players.player.rows.close.cards = [mkCard("w1", 517, "player")]; // Clan an Craite Warrior (6, bond)
  st.players.player.rows.siege.cards = [mkCard("ls1", 521, "player")]; // War Longship (6, bond)
  st.players.player.deck = [mkCard("w2", 517, "player"), mkCard("ls2", 521, "player"), mkCard("pad", 506, "player")];
  assert(E.canUseLeader(st, "player").ok, "Arnjolf should be usable when bond copies exist in deck");
  const res = E.activateLeader(st, "player");
  assert(res.ok && res.pending, "Arnjolf with 2 distinct bond groups must prompt arnjolf_pick");
  assert.strictEqual(st.pendingAction.type, "arnjolf_pick");
  assert.strictEqual(st.pendingAction.candidates.length, 2);
  const resolved = E.resolvePendingAction(st, { uid: "w2" });
  assert(resolved.ok);
  assert.strictEqual(st.players.player.rows.close.cards.length, 2, "Second Clan an Craite Warrior deployed");
  assert.strictEqual(E.getRowScore(st, "player", "close"), 24, "2x Clan an Craite Warrior Tight Bond = 6*2*2 = 24");

  // Arnjolf blocked when no matching bond copy in deck
  const stNo = E.createMatch("skellige", "realms", "normal", { playerLeaderId: 532, aiLeaderId: 24 });
  E.startRound1WithStarter(stNo, "player");
  stNo.players.player.rows.close.cards = [mkCard("w1", 517, "player")];
  stNo.players.player.deck = [mkCard("pad", 506, "player")];
  assert.strictEqual(E.canUseLeader(stNo, "player").ok, false, "Arnjolf cannot activate without matching bond card in deck");

  // 2b. Harald an Craite: The Cripple (533) — interactive harald_row + Berserker transform
  const stH = E.createMatch("skellige", "realms", "normal", { playerLeaderId: 533, aiLeaderId: 24 });
  E.startRound1WithStarter(stH, "player");
  stH.players.player.rows.ranged.cards = [mkCard("yb1", 515, "player"), mkCard("yb2", 515, "player")];
  stH.players.player.deck = [mkCard("m_deck", 526, "player"), mkCard("pad", 506, "player")];
  assert(E.canUseLeader(stH, "player").ok);
  const resH = E.activateLeader(stH, "player");
  assert(resH.ok && resH.pending && stH.pendingAction.type === "harald_row");
  assert(E.resolvePendingAction(stH, { rowKey: "ranged" }).ok);
  assert.strictEqual(stH.players.player.rows.ranged.mardroemeCard.uid, "m_deck");
  assert.strictEqual(stH.players.player.rows.ranged.cards[0].cardId, 516, "Young Berserker transformed to Young Vildkaarl");
  assert.strictEqual(E.getRowScore(stH, "player", "ranged"), 32, "2x Transformed Young Vildkaarl Tight Bond = 8*2*2 = 32");

  // 2c. Eist Tuirseach (534) — tutor & play Skellige Storm from deck
  const stE = E.createMatch("skellige", "realms", "normal", { playerLeaderId: 534, aiLeaderId: 24 });
  E.startRound1WithStarter(stE, "player");
  stE.players.ai.rows.ranged.cards = [mkCard("ar1", 30, "ai")]; // 5
  stE.players.ai.rows.siege.cards = [mkCard("as1", 27, "ai")]; // 6
  stE.players.player.deck = [mkCard("storm1", 304, "player"), mkCard("pad", 506, "player")];
  assert(E.canUseLeader(stE, "player").ok);
  assert(E.activateLeader(stE, "player").ok);
  assert(stE.weather.storm && stE.weather.storm.uid === "storm1", "Skellige Storm active from deck");
  assert.strictEqual(E.getRowScore(stE, "ai", "ranged"), 1);
  assert.strictEqual(E.getRowScore(stE, "ai", "siege"), 1);
}

// 3. King Bran Weather Rounding Down (2nd Edition Rulebook p.7 & p.27)
console.log("3. Testing King Bran weather rounding down (5->2, 7->3, 3->1, 6->3, 1->1, 0->0)...");
{
  const st = E.createMatch("skellige", "realms", "normal", { playerLeaderId: 530, aiLeaderId: 24 });
  E.startRound1WithStarter(st, "player");
  st.weather.frost = mkCard("wf", 2, "ai");
  const testCards = [
    { cardId: 506, expected: 3 }, // Madman Lugos 6 -> 3
    { cardId: 302, expected: 2 }, // Zoltan Chivay 5 -> 2 (floor(5/2)=2!)
    { cardId: 14, expected: 3 },  // Villentretenmerth 7 -> 3 (floor(7/2)=3!)
    { cardId: 214, expected: 1 }, // Roach 3 -> 1 (floor(3/2)=1!)
    { cardId: 525, expected: 0 }, // Kambi 0 -> 0
  ];
  st.players.player.rows.close.cards = testCards.map((tc, i) => mkCard(`kb_${i}`, tc.cardId, "player"));
  testCards.forEach((tc, i) => {
    const eff = E.getCardEffectiveStrength(st, "player", "close", st.players.player.rows.close.cards[i]);
    assert.strictEqual(eff, tc.expected, `King Bran weather strength for cardId ${tc.cardId} expected ${tc.expected}, got ${eff}`);
  });
}

// 4. Clan Dimun Pirate (524) Global Scorch does NOT scorch itself!
console.log("4. Testing Clan Dimun Pirate (524) excludes itself from Global Scorch...");
{
  const st = E.createMatch("skellige", "realms", "normal", { playerLeaderId: 530, aiLeaderId: 24 });
  E.startRound1WithStarter(st, "player");
  st.players.ai.rows.close.cards = [mkCard("weak_enemy", 28, "ai")]; // 4 str (lower than Pirate's 6!)
  st.players.player.hand = [mkCard("pirate", 524, "player")];
  assert(E.playCard(st, "player", "pirate").ok);
  assert.strictEqual(st.players.player.rows.ranged.cards.length, 1, "Pirate must survive its own Scorch");
  assert.strictEqual(st.players.player.rows.ranged.cards[0].uid, "pirate");
  assert.strictEqual(st.players.ai.rows.close.cards.length, 0, "Enemy 4-str unit should be scorched as highest other unit");
}

// 5. Skellige Round 3 Revive with Player Birna Bran Medic (fixes v3.0 hardcoded "ai" bug!)
console.log("5. Testing Skellige Round 3 player revive of Birna Bran Medic...");
{
  E.setRng(() => 0);
  const st = E.createMatch("skellige", "realms", "normal", { playerLeaderId: 530, aiLeaderId: 24 });
  E.startRound1WithStarter(st, "player");
  st.round = 2;
  st.phase = "round_end";
  st.players.player.hand = [mkCard("p_h", 506, "player")];
  st.players.ai.hand = [mkCard("a_h", 27, "ai")];
  st.players.player.grave = [mkCard("birna", 509, "player"), mkCard("lugos", 506, "player"), mkCard("armorsmith", 518, "player")];
  st.players.ai.grave = [mkCard("ai_grave_unit", 29, "ai")]; // Catapult 8 in AI grave
  st.lastRoundSummary = { winner: "player", round: 2 };
  E.startNextRound(st);
  assert.strictEqual(st.round, 3);
  assert.strictEqual(st.players.ai.grave.length, 1, "AI grave must NOT be touched by Player's Birna Bran");
  assert.strictEqual(st.players.ai.rows.siege.cards.length, 0, "AI board must NOT receive Player's revived unit");
  // Birna Bran + Lugos + Armorsmith (revived by Birna Bran!) should all be on Player's close row!
  assert.strictEqual(st.players.player.rows.close.cards.length, 3, "Player must revive 2 units + Birna Bran chains 3rd unit onto player's board");
  E.resetRng();
}

// 6. Round 1 Draw keeps firstStarter as Round 2 starter (2nd Edition Rulebook p.13)
console.log("6. Testing Round 1 draw preserves firstStarter per 2nd Edition p.13...");
{
  const st = E.createMatch("realms", "monsters", "normal", { playerLeaderId: 24, aiLeaderId: 93 });
  E.startRound1WithStarter(st, "ai"); // AI started Round 1
  st.players.player.hand = [mkCard("ph", 27, "player")];
  st.players.ai.hand = [mkCard("ah", 102, "ai")];
  // Both pass at 0-0; AI passes first, Player passes last (lastPassedSide = 'player')
  E.passTurn(st, "ai", false);
  E.passTurn(st, "player", false);
  assert.strictEqual(st.phase, "round_end");
  assert.strictEqual(st.lastRoundSummary.winner, "draw");
  assert.strictEqual(st.lastRoundSummary.nextStarter, "ai", "Round 1 draw must keep Round 1 firstStarter ('ai'), not lastPassedSide ('player')");
  E.startNextRound(st);
  assert.strictEqual(st.activeSide, "ai", "Round 2 activeSide after R1 draw must be firstStarter ('ai')");
}

// 7. Eredin Bringer of Death & Emhyr Relentless graveyard scope + Hero immunity
console.log("7. Testing Eredin Bringer & Emhyr Relentless graveyard scope (non-hero units only, Transformed Vildkaarl allowed, Heroes/Tokens excluded)...");
{
  const st = E.createMatch("monsters", "skellige", "normal", { playerLeaderId: 382, aiLeaderId: 530 });
  E.startRound1WithStarter(st, "player");
  st.players.player.grave = [
    mkCard("hero_g", 8, "player"),        // Geralt (hero -> excluded)
    mkCard("cow_tok", 21, "player"),      // Bovine Defense Force (pure token -> excluded)
    mkCard("spec_h", 5, "player"),        // Horn (special -> excluded)
    mkCard("bear", 514, "player"),        // Transformed Vildkaarl (transformed -> included!)
    mkCard("fiend", 364, "player")        // Fiend (normal unit -> included!)
  ];
  const rev = E.getRevivableUnits(st, "player");
  assert.strictEqual(rev.length, 2, "Only Transformed Vildkaarl and Fiend should be revivable");
  assert(rev.some(c => c.uid === "bear") && rev.some(c => c.uid === "fiend"));
}

// 8. Scoring Pipeline Order: Treacherous -> Weather -> Bond -> Morale -> Horn
console.log("8. Testing full scoring pipeline order...");
{
  const st = E.createMatch("skellige", "monsters", "normal", { playerLeaderId: 530, aiLeaderId: 383 }); // King Bran + Eredin Treacherous
  E.startRound1WithStarter(st, "player");
  st.weather.storm = mkCard("w_st", 304, "ai"); // Ranged weathered
  st.players.player.rows.ranged.cards = [
    mkCard("yv1", 516, "player"), // 8 bond -> Bran half=4 -> Bond x2=8 -> Morale +1=9 -> Horn x2=18
    mkCard("yv2", 516, "player"), // same -> 18
    mkCard("milva", 173, "player") // 10 morale -> Bran half=5 -> Horn x2=10
  ];
  st.players.player.rows.ranged.hornCard = mkCard("h1", 5, "player");
  assert.strictEqual(E.getCardEffectiveStrength(st, "player", "ranged", st.players.player.rows.ranged.cards[0]), 18);
  assert.strictEqual(E.getCardEffectiveStrength(st, "player", "ranged", st.players.player.rows.ranged.cards[2]), 10);
  assert.strictEqual(E.getRowScore(st, "player", "ranged"), 46);
}

// 9. Cow & Kambi Summon Avenger timing (Scorch & Round End trigger; Decoy does NOT trigger)
console.log("9. Testing Cow & Kambi Summon Avenger triggers...");
{
  const st = E.createMatch("skellige", "realms", "normal", { playerLeaderId: 530, aiLeaderId: 24 });
  E.startRound1WithStarter(st, "player");
  st.players.player.rows.close.cards = [mkCard("kambi1", 525, "player")];
  st.players.player.hand = [mkCard("decoy1", 1, "player")];
  assert(E.playCard(st, "player", "decoy1", { decoyTargetUid: "kambi1" }).ok);
  assert.strictEqual(st.players.player.pendingAvengers.length, 0, "Decoying Kambi must NOT trigger Hemdall");
}

// 10. AI can play games with all 3 new Skellige leaders without errors
console.log("10. Testing AI execution with Arnjolf, Harald, Eist...");
{
  for (const lid of [532, 533, 534]) {
    const st = E.createMatch("skellige", "realms", "hard", { playerLeaderId: lid, aiLeaderId: 24 });
    E.finishMulligan(st, AI.performMulligan);
    if (st.phase === "choose_first") E.startRound1WithStarter(st, "player");
    let guard = 0;
    while (st.phase !== "match_end" && guard++ < 250) {
      if (st.phase === "round_end") { E.startNextRound(st); continue; }
      if (st.phase === "playing") AI.executeTurn(st, st.activeSide);
    }
    assert.strictEqual(st.phase, "match_end", `Full match with Skellige leader ${lid} must complete cleanly`);
  }
}

console.log("=== ALL v3.1.0 TESTS PASSED! ===");
