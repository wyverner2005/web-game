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

console.log("=== GWENT v3.2.0 Advanced Mode Verification Test Suite ===");

// 1. All 5 faction Advanced Premade Decks must strictly pass Advanced validation & carry a tactical tip
console.log("1. Validating all 5 faction Advanced premade decks & tactical tips...");
{
  const facs = ["realms", "nilfgaard", "monsters", "scoiatael", "skellige"];
  for (const fid of facs) {
    const deck = D.getPremadeDeckForMode(fid, "complete", "advanced");
    assert(deck && deck.isAdvancedPremade, `Missing Advanced premade for ${fid}`);
    assert(typeof deck.tipZh === "string" && deck.tipZh.length >= 10, `Missing tactical tipZh for ${fid}`);
    const res = D.validateDeck(deck, "complete", "advanced");
    assert.strictEqual(res.valid, true, `Advanced premade for ${fid} failed: ${res.errors.join("; ")}`);
    assert(res.stats.unitCount >= 22, `${fid} units >= 22`);
    assert(res.stats.specialCount <= 5, `${fid} specials <= 5`);
    assert(res.stats.spyCount <= 2, `${fid} spies <= 2`);
    assert(res.stats.medicCount <= 2, `${fid} medics <= 2`);
    assert(res.stats.totalStrength <= 130, `${fid} strength <= 130`);

    // Also verify base-4 factions are valid in classic & hos card pools!
    if (fid !== "skellige") {
      for (const cs of ["classic", "hos"]) {
        const d2 = D.getPremadeDeckForMode(fid, cs, "advanced");
        const r2 = D.validateDeck(d2, cs, "advanced");
        assert.strictEqual(r2.valid, true, `${fid} Advanced premade must be valid in ${cs}: ${r2.errors.join("; ")}`);
      }
    }
  }
}

// Helper to build a minimal valid Advanced Northern Realms base deck (22 units, 0 specials, 0 spies, 0 medics)
function makeExactBaseDeck() {
  // 22 low-strength NR units:
  // 318 Poor Fucking Infantry (1) x4 = 4
  // 319 Redanian Foot Soldier (1) x2 = 2
  // 320 Kaedweni Siege Expert (1) x3 = 3
  // 312 Yarpen Zigrin (2) x1 = 2
  // 28 Blue Stripes Commando (4) x3 = 12
  // 315 Sabrina (4) x1 = 4
  // 316 Sheldon (4) x1 = 4
  // 30 Crinfrid Reavers (5) x3 = 15
  // 310 Ves (5) x1 = 5
  // 311 Siegfried (5) x1 = 5
  // 313 Keira Metz (5) x1 = 5
  // 314 Sile (5) x1 = 5
  // Total = 22 units, totalStrength = 66, 0 spies, 0 medics, 0 specials
  return {
    faction: "realms",
    leaderId: 24,
    entries: [
      [318, 4], [319, 2], [320, 3], [312, 1],
      [28, 3], [315, 1], [316, 1],
      [30, 3], [310, 1], [311, 1], [313, 1], [314, 1]
    ]
  };
}

// 2. Boundary Value Tests (21/22 units, 5/6 specials, 2/3 spies incl. Hero Spy, 2/3 medics incl. Hero Medic, 130/131 strength, tokens)
console.log("2. Testing exact boundary values for Advanced Mode (2nd Ed p.19)...");
{
  // 2a. Units: 22 OK vs 21 FAIL
  const d22 = makeExactBaseDeck();
  const r22 = D.validateDeck(d22, "complete", "advanced");
  assert.strictEqual(r22.valid, true, "22 units should pass");
  assert.strictEqual(r22.stats.unitCount, 22);
  assert.strictEqual(r22.stats.totalStrength, 66);

  const d21 = makeExactBaseDeck();
  d21.entries[0][1] = 3; // 21 units
  const r21 = D.validateDeck(d21, "complete", "advanced");
  assert.strictEqual(r21.valid, false, "21 units must fail");
  assert(r21.errors.some(e => e.includes("單位牌不足")));

  // 2b. Heroes count as Units (21 non-heroes + 1 Hero = 22 units -> PASS)
  const dHeroUnit = makeExactBaseDeck();
  dHeroUnit.entries[0][1] = 3; // 21 non-heroes
  dHeroUnit.entries.push([33, 1]); // Esterad Thyssen (Hero, 10) -> 22 units total
  assert.strictEqual(D.validateDeck(dHeroUnit, "complete", "advanced").valid, true, "Hero must count toward 22 unit minimum");

  // 2c. Specials + Weather combined: 5 OK vs 6 FAIL (while 6 PASSES Standard!)
  const dSpec5 = makeExactBaseDeck();
  dSpec5.entries.push([1, 2], [5, 1], [2, 1], [4, 1]); // 3 special + 2 weather = 5
  assert.strictEqual(D.validateDeck(dSpec5, "complete", "advanced").valid, true, "5 special+weather must pass Advanced");

  const dSpec6 = makeExactBaseDeck();
  dSpec6.entries.push([1, 3], [5, 1], [2, 1], [4, 1]); // 4 special + 2 weather = 6
  assert.strictEqual(D.validateDeck(dSpec6, "complete", "advanced").valid, false, "6 special+weather must fail Advanced");
  assert.strictEqual(D.validateDeck(dSpec6, "complete", "standard").valid, true, "6 special+weather must still pass Standard");

  // 2d. Spies: 2 OK vs 3 FAIL (including Hero Spy Mysterious Elf id=0!)
  const dSpy2 = makeExactBaseDeck();
  dSpy2.entries.push([0, 1], [49, 1]); // Mysterious Elf (Hero Spy) + Thaler (Spy) = 2
  assert.strictEqual(D.validateDeck(dSpy2, "complete", "advanced").valid, true, "2 spies (incl. Hero Spy) must pass");

  const dSpy3 = makeExactBaseDeck();
  dSpy3.entries.push([0, 1], [49, 1], [47, 1]); // Mysterious Elf + Thaler + Dijkstra = 3 spies!
  const rSpy3 = D.validateDeck(dSpy3, "complete", "advanced");
  assert.strictEqual(rSpy3.valid, false, "3 spies (including Hero Spy) must fail Advanced");
  assert(rSpy3.errors.some(e => e.includes("間諜牌超標")));

  // 2e. Medics: 2 OK vs 3 FAIL (including Hero Medics Yennefer id=15 & Menno id=73!)
  const dMed2 = makeExactBaseDeck();
  dMed2.entries.push([15, 1], [32, 1]); // Yennefer (Hero Medic) + Dun Banner Medic = 2
  assert.strictEqual(D.validateDeck(dMed2, "complete", "advanced").valid, true, "2 medics (incl. Hero Medic) must pass");

  const dMed3 = {
    faction: "nilfgaard",
    leaderId: 59,
    entries: D.ADVANCED_PREMADE_DECKS.nilfgaard.entries.concat([[83, 1]]) // Siege Technician (0 str, medic) -> 3rd medic (Menno + Etolian + Siege Tech)
  };
  const rMed3 = D.validateDeck(dMed3, "complete", "advanced");
  assert.strictEqual(rMed3.valid, false, "3 medics (including Hero Medic Menno) must fail Advanced");
  assert(rMed3.errors.some(e => e.includes("醫護牌超標")));

  // 2f. Printed Base Strength: EXACTLY 130 OK vs 131 FAIL!
  // Base deck has 66 str. Add 64 str to hit 130:
  // Geralt (15) + Ciri (15) + Vernon Roche (10) + John Natalis (10) + Philippa (10) + Triss? No, +4 = 64!
  // Let's use: Geralt (15) + Ciri (15) + Vernon Roche (10) + John Natalis (10) + Catapult x1 (8) + Ballista x1 (6) = 64 -> 66 + 64 = 130!
  const dStr130 = makeExactBaseDeck();
  dStr130.entries.push([8, 1], [3, 1], [51, 1], [34, 1], [29, 1], [27, 1]);
  const rStr130 = D.validateDeck(dStr130, "complete", "advanced");
  assert.strictEqual(rStr130.stats.totalStrength, 130, "Expected exact strength 130");
  assert.strictEqual(rStr130.valid, true, "Exact 130 total strength must PASS Advanced");

  // Add +1 strength (Poor Infantry 1 -> wait maxCopies=4 already; replace 312 Yarpen (2) with Roach (3) -> +1 = 131!)
  const dStr131 = makeExactBaseDeck();
  dStr131.entries.push([8, 1], [3, 1], [51, 1], [34, 1], [29, 1], [27, 1], [214, 1]); // +3 = 133 -> remove Yarpen (2) -> 131!
  dStr131.entries = dStr131.entries.filter(([cid]) => cid !== 312);
  const rStr131 = D.validateDeck(dStr131, "complete", "advanced");
  assert.strictEqual(rStr131.stats.totalStrength, 131, "Expected exact strength 131");
  assert.strictEqual(rStr131.valid, false, "131 total strength must FAIL Advanced");
  assert(rStr131.errors.some(e => e.includes("單位總戰力超標")));

  // 2g. Side-deck / generated tokens cannot enter main deck
  const dToken = makeExactBaseDeck();
  dToken.entries.push([21, 1]); // Bovine Defense Force
  assert.strictEqual(D.validateDeck(dToken, "complete", "advanced").valid, false, "Side-deck token must fail validation");
}

// 3. Engine & AI compliance in Advanced Mode
console.log("3. Testing engine.createMatch('advanced') & AI full match legality...");
{
  for (const fac of ["realms", "nilfgaard", "monsters", "scoiatael", "skellige"]) {
    const opp = fac === "skellige" ? "nilfgaard" : "skellige";
    const st = E.createMatch(fac, opp, "hard", { contentSet: "complete", playMode: "advanced" });
    assert.strictEqual(st.playMode, "advanced");
    // Reconstruct AI full starting deck (hand + deck) and validate under Advanced Mode!
    const aiAllCards = st.players.ai.hand.concat(st.players.ai.deck);
    const counts = new Map();
    for (const c of aiAllCards) counts.set(c.cardId, (counts.get(c.cardId) || 0) + 1);
    const aiVal = D.validateDeck({
      faction: opp,
      leaderId: st.players.ai.leaderId,
      entries: Array.from(counts.entries())
    }, "complete", "advanced");
    assert.strictEqual(aiVal.valid, true, `AI deck in Advanced Mode (${opp}) must pass Advanced validation: ${aiVal.errors.join("; ")}`);

    // Play out the full match
    E.finishMulligan(st, AI.performMulligan);
    if (st.phase === "choose_first") E.startRound1WithStarter(st, "player");
    let guard = 0;
    while (st.phase !== "match_end" && guard++ < 250) {
      if (st.phase === "round_end") { E.startNextRound(st); continue; }
      if (st.phase === "playing") AI.executeTurn(st, st.activeSide);
    }
    assert.strictEqual(st.phase, "match_end", `Advanced Mode match (${fac} vs ${opp}) must finish cleanly`);
  }
}

console.log("=== ALL v3.2.0 ADVANCED MODE TESTS PASSED! ===");
