"use strict";

const assert = require("assert");
const path = require("path");

global.window = global;
require(path.join(__dirname, "..", "data", "gwent-data.js"));
require(path.join(__dirname, "..", "js", "engine.js"));
require(path.join(__dirname, "..", "js", "solo-engine.js"));

const D = window.GWENT_DATA;
const E = window.GwentEngine;
const S = window.GwentSolo;

function mkCard(uid, cardId, controller = "ai") {
  return { uid, cardId, controller, originalOwner: controller, isDecoy: false };
}

console.log("=== GWENT v3.3.0 Official Solo Challenge Test Suite (2nd Ed p.24–27) ===");

// 1. Setup, distinct factions, bad-weather exclusion (keep Clear Weather), leader pile, standard deck variant
console.log("1. Testing Solo setup, bad weather stripping, leader pile & deck variants...");
{
  const st = S.createSoloMatch("realms", "realms", { contentSet: "complete", soloDeckMode: "full_faction", leaderVariant: true });
  assert.strictEqual(st.playMode, "solo");
  assert.notStrictEqual(st.players.player.factionId, st.players.ai.factionId, "Player and opponent must have different factions");
  assert.strictEqual(st.players.player.hand.length, 10, "Player starts with 10 cards");
  assert.strictEqual(st.players.ai.hand.length, 0, "Solo opponent has no hand");
  assert.strictEqual(st.solo.opponentLeaderDeck.length, 5, "Opponent has 5 face-down leaders");

  const playerAll = st.players.player.hand.concat(st.players.player.deck);
  for (const c of playerAll) {
    const def = D.getCardDef(c.cardId);
    assert.strictEqual(S.isBadWeatherCard(def), false, `Player Solo deck must NOT contain bad weather: ${def.nameEn}`);
    assert.strictEqual(def.isToken, false, "Player Solo deck must exclude tokens/side-deck");
  }
  assert(playerAll.some(c => D.getCardDef(c.cardId).weatherType === "clear"), "Player Solo deck keeps Clear Weather");

  const oppAll = st.players.ai.deck;
  assert(oppAll.some(c => S.isBadWeatherCard(D.getCardDef(c.cardId))), "Opponent Solo deck includes bad weather");

  // Standard deck variant also strips bad weather from player deck
  const customWithFrost = {
    faction: "realms",
    leaderId: 24,
    entries: D.PREMADE_DECKS.realms.entries.concat([[2, 2], [4, 1]])
  };
  const stStd = S.createSoloMatch("realms", "monsters", {
    contentSet: "complete",
    soloDeckMode: "standard_deck",
    playerDeck: customWithFrost,
    leaderVariant: false
  });
  assert.strictEqual(stStd.solo.soloDeckMode, "standard_deck");
  assert.strictEqual(stStd.solo.leaderVariant, false);
  const stdPlayerAll = stStd.players.player.hand.concat(stStd.players.player.deck);
  assert(!stdPlayerAll.some(c => S.isBadWeatherCard(D.getCardDef(c.cardId))), "Standard deck variant must strip bad weather");
  assert(stdPlayerAll.some(c => D.getCardDef(c.cardId).weatherType === "clear"), "Standard deck variant keeps Clear Weather");
}

// 2. First turn order: Normal vs Scoia'tael player
console.log("2. Testing Solo first turn order (Opponent default vs Scoia'tael player)...");
{
  const st1 = S.createSoloMatch("realms", "nilfgaard", { contentSet: "complete" });
  S.finishSoloMulligan(st1);
  assert.strictEqual(st1.activeSide, "ai", "Opponent goes first when player is not Scoia'tael");

  const st2 = S.createSoloMatch("scoiatael", "nilfgaard", { contentSet: "complete" });
  S.finishSoloMulligan(st2);
  assert.strictEqual(st2.activeSide, "player", "Scoia'tael player goes first in Round 1");
}

// 3. Consecutive Weather Flips -> immediate continuation
console.log("3. Testing consecutive weather flips (Frost -> Fog -> Unit in one turn)...");
{
  const st = S.createSoloMatch("realms", "monsters", { contentSet: "complete", leaderVariant: false });
  S.finishSoloMulligan(st);
  // Top of deck is end of array (.pop())
  st.players.ai.deck = [
    mkCard("u_pad", 364, "ai"),  // bottom
    mkCard("u_top", 364, "ai"),  // 3rd flipped: Fiend (6)
    mkCard("w_fog", 9, "ai"),    // 2nd flipped: Fog
    mkCard("w_frost", 2, "ai")   // 1st flipped: Frost
  ];
  const res = S.executeOpponentSoloTurn(st);
  assert(res.ok);
  assert(st.weather.frost && st.weather.fog, "Both Frost and Fog must be active");
  assert.strictEqual(st.players.ai.rows.close.cards.length, 1, "Unit after two weathers must be deployed");
  assert.strictEqual(res.steps.length, 3, "All 3 flips recorded in turn steps");
  assert.strictEqual(st.activeSide, "player", "Turn hands back to player after unit lands");
}

// 4. Spy flips 2 immediately + Muster pulls ONLY 1st match + Scorch player-side only
console.log("4. Testing Spy 2-flip, Muster first-match only, and Player-side-only Scorch...");
{
  const st = S.createSoloMatch("realms", "nilfgaard", { contentSet: "complete", leaderVariant: false });
  S.finishSoloMulligan(st);
  // Put a 10-str unit on Opponent AND a 5-str unit on Player -> Opponent Scorch must ONLY destroy Player's 5-str unit!
  st.players.ai.rows.siege.cards = [mkCard("ai_big", 70, "ai")]; // 10 str
  st.players.player.rows.close.cards = [mkCard("pl_5", 310, "player")]; // 5 str
  st.players.ai.deck = [
    mkCard("pad", 336, "ai"),
    mkCard("scorch1", 10, "ai"),   // 2nd extra from Spy: Scorch (player-only!)
    mkCard("unit_ex", 343, "ai"),  // 1st extra from Spy: Cahir (6)
    mkCard("spy1", 88, "ai")       // Top: Vattier de Rideaux (4, Spy)
  ];
  S.executeOpponentSoloTurn(st);
  assert.strictEqual(st.players.ai.rows.siege.cards.length, 1, "Opponent's own 10-str unit must NOT be scorched in Solo");
  assert.strictEqual(st.players.player.rows.close.cards.length, 1, "Player's 5-str unit scorched, leaving Vattier (4) spy on player side");
  assert.strictEqual(st.players.player.rows.close.cards[0].uid, "spy1", "Only Vattier spy remains on player close row");
  assert.strictEqual(st.players.ai.rows.close.cards.length, 1, "Cahir deployed from Spy's 2-flip");

  // Muster first-match only (2nd Ed p.25)
  const stM = S.createSoloMatch("realms", "monsters", { contentSet: "complete", leaderVariant: false });
  S.finishSoloMulligan(stM);
  stM.players.ai.deck = [
    mkCard("c2", 106, "ai"), // Crone Weavess
    mkCard("c3", 107, "ai"), // Crone Whispess
    mkCard("c1", 105, "ai")  // Top: Crone Brewess
  ];
  S.executeOpponentSoloTurn(stM);
  assert.strictEqual(stM.players.ai.rows.close.cards.length, 2, "Solo Muster must pull ONLY the FIRST matching card (2 total, not 3)");
  assert.strictEqual(stM.players.ai.deck.length, 1, "Remaining Crone stays in opponent deck");
}

// 5. Agile auto-reposition + Decoy deferred hidden card (zero leak) + Player Pass final turn
console.log("5. Testing Agile auto-reposition, Decoy zero-leak hide/reveal & Player Pass final turn...");
{
  const st = S.createSoloMatch("realms", "scoiatael", { contentSet: "complete", leaderVariant: false });
  S.finishSoloMulligan(st);
  // Opponent plays Agile unit (Dol Blathanna Scout 6) onto Close (tie-break), then Frost hits Close -> auto-moves to Ranged!
  st.players.ai.deck = [
    mkCard("hidden_milva", 173, "ai"), // Milva 10 (will be hidden under Decoy!)
    mkCard("decoy_top", 1, "ai"),      // Decoy on final turn
    mkCard("agile_scout", 148, "ai")   // Top: Dol Blathanna Scout (6, agile)
  ];
  S.executeOpponentSoloTurn(st);
  assert.strictEqual(st.players.ai.rows.close.cards.length, 1, "Agile unit defaults to Close when clear");

  // Now Player plays Biting Frost -> Agile should auto-reposition to Ranged!
  st.players.player.hand = [mkCard("p_frost", 2, "player"), mkCard("p_unit", 27, "player")];
  st.weather.frost = mkCard("wf", 2, "player");
  S.repositionOpponentAgiles(st);
  assert.strictEqual(st.players.ai.rows.close.cards.length, 0);
  assert.strictEqual(st.players.ai.rows.ranged.cards.length, 1, "Opponent Agile auto-moved from Frosted Close to Ranged");

  // Now Player passes! Opponent takes ONE final turn: flips Decoy -> hides hidden_milva -> Round End reveals hidden_milva BEFORE scoring!
  const logLenBefore = st.log.length;
  E.passTurn(st, "player", false);
  assert.strictEqual(st.solo.finalTurnPending, true);
  assert.strictEqual(st.activeSide, "ai");

  // Test mid-turn hide before round end directly first:
  const stHide = S.createSoloMatch("realms", "scoiatael", { contentSet: "complete", leaderVariant: false });
  S.finishSoloMulligan(stHide);
  stHide.players.ai.deck = [mkCard("secret_card", 173, "ai"), mkCard("decoy_1", 1, "ai")];
  S.executeOpponentSoloTurn(stHide);
  assert.strictEqual(stHide.solo.hiddenDecoyCards.length, 1, "Hidden card stored under Decoy");
  assert(!stHide.log.some(l => l.text.includes("米爾瓦")), "Zero early leak: hidden card name must NOT appear in logs before round end!");
  assert.notStrictEqual(stHide.solo.lastFlippedCard.cardId, 173, "lastFlippedCard must NOT expose hidden card!");

  // Execute final turn on `st` -> hides Milva -> round end reveals Milva (10 ranged) + Scout (6 ranged + 1 morale = 7) = 17!
  S.executeOpponentSoloTurn(st);
  assert.strictEqual(st.phase, "round_end");
  assert.strictEqual(st.solo.hiddenDecoyCards.length, 0, "Hidden Decoy card must be revealed and cleared before scoring");
  assert.strictEqual(st.lastRoundSummary.aiScore, 17, "Revealed Milva (10) + Scout (6+1 morale) = 17 counted in round score!");
}

// 6. Northern Realms Opponent 2-card opener after winning a round
console.log("6. Testing NR opponent 2-card opener after winning a round...");
{
  const st = S.createSoloMatch("monsters", "realms", { contentSet: "complete", leaderVariant: false });
  S.finishSoloMulligan(st);
  st.players.ai.rows.siege.cards = [mkCard("cat1", 29, "ai")]; // 8
  st.players.player.passed = true;
  st.players.ai.passed = true;
  S.resolveSoloRoundEnd(st);
  assert.strictEqual(st.lastRoundSummary.winner, "ai");
  assert.strictEqual(st.solo.nrBonusNextRound, true, "NR opponent winning round sets nrBonusNextRound");

  S.startNextSoloRound(st);
  st.players.ai.deck = [mkCard("u3", 27, "ai"), mkCard("u2", 45, "ai"), mkCard("u1", 54, "ai")];
  const res = S.executeOpponentSoloTurn(st);
  assert.strictEqual(st.players.ai.rows.siege.cards.length, 2, "NR opponent must flip & play 2 cards on first turn after winning!");
  assert.strictEqual(st.solo.nrBonusNextRound, false);
}

// 7. Leader Variant: Does NOT trigger if opponent is winning/tied; triggers ALL 25 leaders when player leads!
console.log("7. Testing Leader Variant trigger condition & ALL 25 opponent leaders (2nd Ed p.26–27)...");
{
  // 7a. Does NOT trigger when playerTotal <= opponentTotal
  const stNo = S.createSoloMatch("realms", "nilfgaard", { contentSet: "complete", leaderVariant: true });
  S.finishSoloMulligan(stNo);
  stNo.players.ai.rows.close.cards = [mkCard("a1", 70, "ai")]; // 10
  stNo.players.player.rows.close.cards = [mkCard("p1", 51, "player")]; // 10 (tie)
  stNo.players.player.passed = true;
  stNo.players.ai.passed = true;
  S.resolveSoloRoundEnd(stNo);
  assert.strictEqual(stNo.solo.revealedLeaderThisRound, null, "Leader Variant must NOT reveal when tied or losing");
  assert.strictEqual(stNo.solo.opponentLeaderDeck.length, 5);

  // 7b. Test EVERY SINGLE ONE of the 25 leaders in Leader Variant!
  const allLeaders = D.getAllLeaders("complete");
  assert.strictEqual(allLeaders.length, 25);

  for (const ld of allLeaders) {
    const pFac = ld.faction === "realms" ? "skellige" : "realms";
    const stL = S.createSoloMatch(pFac, ld.faction, { contentSet: "complete", leaderVariant: true });
    S.finishSoloMulligan(stL);
    stL.solo.opponentLeaderDeck = [ld.id]; // Force this exact leader on top!
    // Give player leading board (>=10 on all rows for scorch leaders!) and hand + grave
    stL.players.player.rows.close.cards = [mkCard("pc1", 310, "player"), mkCard("pc2", 311, "player")]; // 10
    stL.players.player.rows.ranged.cards = [mkCard("pr1", 317, "player"), mkCard("pr2", 313, "player")]; // 11
    stL.players.player.rows.siege.cards = [mkCard("ps1", 27, "player"), mkCard("ps2", 45, "player")]; // 12
    stL.players.player.grave = [mkCard("pg1", 310, "player")];
    stL.players.player.hand = [mkCard("ph1", 310, "player"), mkCard("ph2", 311, "player"), mkCard("ph3", 313, "player")];
    // Give opponent board units (including agile & bond & berserker) + grave + deck with weather/mardroeme/bond
    stL.players.ai.rows.close.cards = [mkCard("ac1", 148, "ai")]; // 6 agile
    stL.players.ai.rows.ranged.cards = [mkCard("ar1", 515, "ai")]; // 2 young berserker
    stL.players.ai.rows.siege.cards = [mkCard("as1", 521, "ai")]; // 6 war longship (bond)
    stL.players.ai.grave = [mkCard("ag1", 506, "ai")]; // 6
    stL.players.ai.deck = [
      mkCard("ad_fog", 9, "ai"),
      mkCard("ad_rain", 11, "ai"),
      mkCard("ad_frost", 2, "ai"),
      mkCard("ad_storm", 304, "ai"),
      mkCard("ad_mard", 526, "ai"),
      mkCard("ad_bond", 521, "ai"),
      mkCard("ad_unit", 506, "ai")
    ];
    stL.players.player.passed = true;
    stL.players.ai.passed = true;

    S.resolveSoloRoundEnd(stL, { _autoResolve: ld.abilities[0] !== "emhyr_emperor" });

    assert.strictEqual(stL.solo.revealedLeaderThisRound, ld.id, `Leader ${ld.nameEn} must be revealed`);

    // Specific assertions for key 2nd Edition rules!
    const ab = ld.abilities[0];
    if (ab === "emhyr_emperor") {
      // Interactive pendingAction pause!
      assert.strictEqual(stL.pendingAction.type, "solo_emhyr_discard", "Emhyr Emperor must prompt player discard");
      assert.strictEqual(stL.solo.endOfRoundStage, "emhyr_discard_wait");
      const pickUid = stL.pendingAction.candidates[0].uid;
      assert(E.resolvePendingAction(stL, { uid: pickUid }).ok);
      assert.strictEqual(stL.players.player.hand.length, 2, "Player discarded 1 card");
      assert.strictEqual(stL.phase, "round_end", "Settlement resumes after Emhyr discard");
    } else {
      assert(stL.phase === "round_end" || stL.phase === "match_end", `Leader ${ld.nameEn} settled cleanly`);
    }
    if (ab === "eredin_bringer") {
      // 2nd Ed p.26: Bringer draws top of deck (ad_unit = 506) & plays it!
      assert(stL.players.ai.rows.close.cards.some(c => c.uid === "ad_unit"), "2nd Ed p.26: Eredin Bringer draws top of deck & plays");
    }
    if (ab === "eredin_destroyer") {
      // 2nd Ed p.26: Destroyer pulls best card from Monsters discard pile (ag1 = 506)!
      assert(stL.players.ai.rows.close.cards.some(c => c.uid === "ag1"), "2nd Ed p.26: Eredin Destroyer plays best unit from discard pile");
    }
    if (ab === "francesca_hope") {
      assert.strictEqual(stL.solo.francescaAgileBuff, true, "Francesca Hope activates +1 agile buff");
      const agileEff = E.getCardEffectiveStrength(stL, "ai", "close", stL.players.ai.rows.close.cards[0]);
      assert.strictEqual(agileEff, 7, "6-str agile unit boosted to 7 by Francesca Hope");
    }
    if (ab === "skellige_arnjolf") {
      assert(stL.players.ai.rows.siege.cards.some(c => c.uid === "ad_bond"), "Arnjolf tutors best Tight Bond unit");
    }
    if (ab === "skellige_harald") {
      assert(stL.players.ai.rows.ranged.mardroemeCard && stL.players.ai.rows.ranged.cards[0].cardId === 516, "Harald tutors Mardroeme & transforms Berserker");
    }
    if (ab === "skellige_eist") {
      assert(stL.weather.storm && stL.weather.storm.uid === "ad_storm", "Eist tutors & plays Skellige Storm");
    }
    if (ab === "emhyr_white_flame") {
      assert.strictEqual(E.isLeaderCancelled(stL, "player"), true, "White Flame cancels player leader in Solo");
    }
  }
}

// 8. Deck exhaustion safety & Mid-game Solo Save/Restore round-trip
console.log("8. Testing deck exhaustion & mid-game Solo JSON save/restore round-trip...");
{
  const st = S.createSoloMatch("skellige", "monsters", { contentSet: "complete", leaderVariant: true });
  S.finishSoloMulligan(st);
  st.players.ai.deck = [mkCard("hid", 364, "ai"), mkCard("dec", 1, "ai")];
  S.executeOpponentSoloTurn(st);
  assert.strictEqual(st.solo.hiddenDecoyCards.length, 1);
  assert.strictEqual(st.players.ai.deck.length, 0);
  assert.strictEqual(st.players.ai.passed, true, "Opponent auto-passes cleanly when deck exhausted");

  // Serialize & restore mid-game Solo state!
  const snapshot = JSON.stringify(st);
  const restored = JSON.parse(snapshot);
  E.syncUidCounterFromState(restored);
  assert.strictEqual(restored.playMode, "solo");
  assert.strictEqual(restored.solo.hiddenDecoyCards.length, 1, "Hidden Decoy card survives save/restore");
  assert.strictEqual(restored.solo.opponentLeaderDeck.length, 5, "Opponent leader pile survives save/restore");

  // Player passes on restored state -> hidden Decoy reveals and round settles!
  E.passTurn(restored, "player", false);
  assert.strictEqual(restored.phase, "round_end");
  assert.strictEqual(restored.solo.hiddenDecoyCards.length, 0);
  assert.strictEqual(restored.lastRoundSummary.aiScore, 6, "Restored hidden Fiend (6) revealed & scored at round end!");
}

console.log("=== ALL v3.3.0 SOLO CHALLENGE TESTS PASSED! ===");
