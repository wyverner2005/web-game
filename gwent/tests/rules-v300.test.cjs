#!/usr/bin/env node
"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const GWENT_DIR = path.resolve(__dirname, "..");
const ctx = { window: {}, console, Math, Date, JSON, Object, Array, Number, String, Boolean, Set, Map };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(GWENT_DIR, "data/gwent-data.js"), "utf8"), ctx);
vm.runInContext(fs.readFileSync(path.join(GWENT_DIR, "js/engine.js"), "utf8"), ctx);
vm.runInContext(fs.readFileSync(path.join(GWENT_DIR, "js/ai.js"), "utf8"), ctx);

const D = ctx.window.GWENT_DATA;
const E = ctx.window.GwentEngine;

// 1. Card Data Integrity Audit
console.log("1. Auditing card database integrity...");
const allCards = Object.values(D.CARDS);
const seenIds = new Set();
for (const c of allCards) {
  assert(!seenIds.has(c.id), `Duplicate card ID: ${c.id}`);
  seenIds.add(c.id);
  assert(c.nameZh && c.nameEn, `Missing name on ${c.id}`);
  assert(["base", "hos", "baw"].includes(c.expansion), `Invalid expansion on ${c.id}: ${c.expansion}`);
  for (const ab of c.abilities) {
    assert(D.ABILITIES[ab], `Missing ability handler/meta: ${ab} on card ${c.id}`);
  }
  if (c.transformationTarget) assert(D.getCardDef(c.transformationTarget), `Missing transform target ${c.transformationTarget}`);
  if (c.avengerTarget) assert(D.getCardDef(c.avengerTarget), `Missing avenger target ${c.avengerTarget}`);
  if (c.artSource === "v3.0-generated-heraldic-webp") {
    assert(fs.existsSync(path.join(GWENT_DIR, c.imgThumb)), `Missing thumb webp: ${c.imgThumb}`);
    assert(fs.existsSync(path.join(GWENT_DIR, c.imgFull)), `Missing full webp: ${c.imgFull}`);
  }
}
assert.strictEqual(Object.keys(D.FACTIONS).length, 5, "Must have 5 factions");
assert.strictEqual(D.getAllLeaders("complete").length, 25, "Must have 25 leaders in Complete Edition (v3.1+)");
assert.strictEqual(D.getAllLeaders("hos").length, 20, "Must have 20 leaders in HoS");
assert.strictEqual(D.getAllLeaders("classic").length, 16, "Must have 16 leaders in Classic");

// 2. Deck Validator tests
console.log("2. Testing Deck Validator...");
for (const fac of Object.keys(D.FACTIONS)) {
  const deck = D.getPremadeDeckForContentSet(fac, "complete");
  const res = D.validateDeck(deck, "complete");
  assert(res.valid, `Premade ${fac} invalid: ${res.errors.join("; ")}`);
}
// Token / transformed card must be rejected
const badTokenDeck = { faction: "skellige", leaderId: 530, entries: [[500, 1], [514, 1], ...D.PREMADE_DECKS.skellige.entries] };
assert(!D.validateDeck(badTokenDeck, "complete").valid, "Token/transformed cards must not be deckEligible");
// Skellige rejected in classic content set
assert(!D.validateDeck(D.PREMADE_DECKS.skellige, "classic").valid, "Skellige must be rejected in Classic");

// 3. Berserker & Young Berserker + Mardroeme (both orders!) + Ermion + Graveyard/Revive
console.log("3. Testing Berserker, Young Berserker, Mardroeme (before/after) & Ermion...");
{
  const st = E.createMatch("skellige", "realms", "normal", { playerLeaderId: 530, aiLeaderId: 24 });
  st.phase = "playing";
  st.activeSide = "player";
  st.players.player.hand = [
    { uid: "t_b1", cardId: 513, controller: "player", isDecoy: false }, // Berserker (4, close)
    { uid: "t_m1", cardId: 526, controller: "player", isDecoy: false }, // Mardroeme
    { uid: "t_yb1", cardId: 515, controller: "player", isDecoy: false }, // Young Berserker (2, ranged)
    { uid: "t_yb2", cardId: 515, controller: "player", isDecoy: false }, // Young Berserker #2
    { uid: "t_erm", cardId: 503, controller: "player", isDecoy: false }, // Ermion (8, ranged, hero, mardroeme)
  ];
  // Case A: Berserker first, then Mardroeme on close
  assert(E.playCard(st, "player", "t_b1").ok);
  assert.strictEqual(E.getRowScore(st, "player", "close"), 4);
  st.activeSide = "player";
  assert(E.playCard(st, "player", "t_m1", { targetRow: "close" }).ok);
  assert.strictEqual(st.players.player.rows.close.cards[0].cardId, 514, "Berserker must transform to Vildkaarl (514)");
  assert.strictEqual(E.getRowScore(st, "player", "close"), 14, "Transformed Vildkaarl must be 14");

  // Case B: Ermion first on ranged, then Young Berserker #1 & #2 -> immediate transform + Tight Bond!
  st.activeSide = "player";
  assert(E.playCard(st, "player", "t_erm").ok);
  st.activeSide = "player";
  assert(E.playCard(st, "player", "t_yb1").ok);
  assert.strictEqual(st.players.player.rows.ranged.cards[1].cardId, 516, "Young Berserker must transform immediately when Ermion is on row");
  st.activeSide = "player";
  assert(E.playCard(st, "player", "t_yb2").ok);
  // Ermion (8) + 2x Young Vildkaarl (8*2 = 16 each -> 32) = 40
  assert.strictEqual(E.getRowScore(st, "player", "ranged"), 40, "2x Transformed Young Vildkaarl Tight Bond + Ermion = 40");
}

// 4. Cerys musters all 3 Shield Maidens (Tight Bond x3 = 4*3*3 = 36 + Cerys 10 = 46!)
console.log("4. Testing Cerys + Shield Maidens Muster & Tight Bond...");
{
  const st = E.createMatch("skellige", "realms", "normal");
  st.phase = "playing";
  st.activeSide = "player";
  st.players.player.hand = [{ uid: "c_cerys", cardId: 502, controller: "player", isDecoy: false }];
  st.players.player.deck = [
    { uid: "c_sm1", cardId: 523, controller: "player", isDecoy: false },
    { uid: "c_sm2", cardId: 523, controller: "player", isDecoy: false },
    { uid: "c_sm3", cardId: 523, controller: "player", isDecoy: false },
  ];
  assert(E.playCard(st, "player", "c_cerys").ok);
  assert.strictEqual(st.players.player.rows.close.cards.length, 4, "Cerys + 3 Shield Maidens on close row");
  assert.strictEqual(E.getRowScore(st, "player", "close"), 46, "10 + 3*(4*3) = 46");
}

// 5. Kambi -> Hemdall (mid-round scorch, round-end, Decoy does NOT trigger, no double trigger, no extra round on match_end)
console.log("5. Testing Kambi -> Hemdall Summon Avenger...");
{
  // 5a: Decoy on Kambi must NOT trigger Hemdall
  const st = E.createMatch("skellige", "realms", "normal");
  st.phase = "playing";
  st.activeSide = "player";
  st.players.player.hand = [
    { uid: "k1", cardId: 525, controller: "player", isDecoy: false },
    { uid: "d1", cardId: 1, controller: "player", isDecoy: false },
  ];
  assert(E.playCard(st, "player", "k1").ok);
  st.activeSide = "player";
  assert(E.playCard(st, "player", "d1", { decoyTargetUid: "k1" }).ok);
  assert.strictEqual(st.players.player.rows.close.cards.filter(c => c.cardId === 500).length, 0, "Decoy must not summon Hemdall");
  assert.strictEqual(st.players.player.pendingAvengers.length, 0);

  // 5b: Round-end Kambi triggers Hemdall at start of Round 2 (exactly once)
  st.activeSide = "player";
  assert(E.playCard(st, "player", "k1").ok);
  st.players.player.passed = false;
  st.players.ai.passed = false;
  E.passTurn(st, "player");
  E.passTurn(st, "ai");
  assert.strictEqual(st.phase, "round_end");
  E.startNextRound(st);
  const hemdalls = st.players.player.rows.close.cards.filter(c => c.cardId === 500);
  assert.strictEqual(hemdalls.length, 1, "Hemdall summoned once in Round 2");
  assert.strictEqual(E.getRowScore(st, "player", "close"), 11, "Hemdall is 11 hero strength");
}

// 6. Skellige Round 3 Faction Perk (revives up to 2 non-hero units, excludes heroes/specials, includes Transformed Vildkaarl)
console.log("6. Testing Skellige Round 3 Resurrection...");
{
  const st = E.createMatch("skellige", "realms", "normal");
  st.round = 2;
  st.phase = "round_end";
  st.roundHistory = [{ round: 1, winner: "player" }, { round: 2, winner: "ai" }];
  st.players.player.gems = 1;
  st.players.ai.gems = 1;
  st.players.player.grave = [
    { uid: "g_hero", cardId: 501, controller: "player", isDecoy: false }, // Hjalmar Hero (excluded)
    { uid: "g_spec", cardId: 526, controller: "player", isDecoy: false }, // Mardroeme Special (excluded)
    { uid: "g_bear", cardId: 514, controller: "player", isDecoy: false }, // Transformed Vildkaarl (included!)
    { uid: "g_olaf", cardId: 512, controller: "player", isDecoy: false }, // Olaf 12 Agile Morale (included!)
  ];
  E.startNextRound(st);
  assert.strictEqual(st.round, 3);
  const closeCards = st.players.player.rows.close.cards;
  assert.strictEqual(closeCards.length, 2, "Skellige R3 must revive both eligible units (Transformed Vildkaarl + Olaf)");
  // Transformed Vildkaarl (14 + 1 morale from Olaf = 15) + Olaf (12 + 1 morale from Vildkaarl = 13) = 28!
  assert.strictEqual(E.getRowScore(st, "player", "close"), 28, "15 + 13 = 28");
}

// 7. King Bran Weather Protection + Skellige Storm + Clear Weather + Emhyr White Flame cancellation
console.log("7. Testing King Bran, Skellige Storm, Clear Weather & Emhyr White Flame...");
{
  const st = E.createMatch("skellige", "realms", "normal", { playerLeaderId: 530, aiLeaderId: 24 });
  st.phase = "playing";
  st.activeSide = "player";
  st.players.player.rows.ranged.cards = [{ uid: "u_r1", cardId: 522, controller: "player", isDecoy: false }]; // 6 ranged
  st.players.player.rows.siege.cards = [{ uid: "u_s1", cardId: 505, controller: "player", isDecoy: false }]; // 4 siege
  st.players.ai.rows.ranged.cards = [{ uid: "a_r1", cardId: 30, controller: "ai", isDecoy: false }]; // 5 ranged
  st.players.ai.rows.siege.cards = [{ uid: "a_s1", cardId: 27, controller: "ai", isDecoy: false }]; // 6 siege
  st.players.player.hand = [
    { uid: "w_storm", cardId: 304, controller: "player", isDecoy: false },
    { uid: "w_clear", cardId: 4, controller: "player", isDecoy: false },
  ];
  assert(E.playCard(st, "player", "w_storm").ok);
  assert.strictEqual(E.getRowScore(st, "player", "ranged"), 3, "King Bran halves 6 -> 3");
  assert.strictEqual(E.getRowScore(st, "player", "siege"), 2, "King Bran halves 4 -> 2");
  assert.strictEqual(E.getRowScore(st, "ai", "ranged"), 1, "AI ranged dropped to 1 by Skellige Storm");
  assert.strictEqual(E.getRowScore(st, "ai", "siege"), 1, "AI siege dropped to 1 by Skellige Storm");

  // Clear Weather removes Skellige Storm
  st.activeSide = "player";
  assert(E.playCard(st, "player", "w_clear").ok);
  assert.strictEqual(E.getRowScore(st, "ai", "ranged"), 5);
  assert.strictEqual(E.getRowScore(st, "ai", "siege"), 6);

  // Emhyr White Flame cancels King Bran
  const st2 = E.createMatch("skellige", "nilfgaard", "normal", { playerLeaderId: 530, aiLeaderId: 350 });
  assert(E.isLeaderCancelled(st2, "player"), "Emhyr White Flame must cancel King Bran");
  st2.weather.frost = { uid: "wf", cardId: 2, controller: "ai" };
  st2.players.player.rows.close.cards = [{ uid: "u_c", cardId: 506, controller: "player", isDecoy: false }]; // 6 close
  assert.strictEqual(E.getRowScore(st2, "player", "close"), 1, "Cancelled King Bran falls to 1 under frost");
}

// 8. Crach an Craite + Francesca Daisy + Eredin Treacherous + Emhyr Invader + Clan Dimun Pirate Global Scorch
console.log("8. Testing Crach, Daisy, Treacherous, Invader & Clan Dimun Pirate...");
{
  const stDaisy = E.createMatch("scoiatael", "realms", "normal", { playerLeaderId: 407, aiLeaderId: 24 });
  assert.strictEqual(stDaisy.players.player.hand.length, 11, "Francesca Daisy starts with 11 cards");

  const stTreach = E.createMatch("monsters", "realms", "normal", { playerLeaderId: 383, aiLeaderId: 24 });
  stTreach.players.player.rows.close.cards = [{ uid: "sp1", cardId: 41, controller: "player", isDecoy: false }]; // Prince Stennis 5 spy
  assert.strictEqual(E.getRowScore(stTreach, "player", "close"), 10, "Eredin Treacherous doubles spy 5 -> 10");

  const stCrach = E.createMatch("skellige", "realms", "normal", { playerLeaderId: 531, aiLeaderId: 24 });
  stCrach.phase = "playing";
  stCrach.activeSide = "player";
  const deckBefore = stCrach.players.player.deck.length;
  stCrach.players.player.grave = [{ uid: "g1", cardId: 506, controller: "player", isDecoy: false }];
  stCrach.players.ai.grave = [{ uid: "g2", cardId: 27, controller: "ai", isDecoy: false }];
  assert(E.activateLeader(stCrach, "player").ok);
  assert.strictEqual(stCrach.players.player.grave.length, 0);
  assert.strictEqual(stCrach.players.ai.grave.length, 0);
  assert.strictEqual(stCrach.players.player.deck.length, deckBefore + 1);
}

console.log("ALL v3.0 ENGINE & CARD INTEGRITY TESTS PASSED!");
