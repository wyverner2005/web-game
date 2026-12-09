// Automated Rules Engine, AI, Exploration, Combat, 2-5 Player & Long-Save Test Suite
import test from 'node:test';
import assert from 'node:assert/strict';

import { CIVILIZATIONS } from '../js/data/civilizations.js';
import { FOCUS_CARD_MAP, STANDARD_FOCUS_CARDS, UNIQUE_FOCUS_CARDS } from '../js/data/focus-cards.js';
import { WORLD_WONDERS } from '../js/data/wonders.js';
import { DISTRICTS, GOVERNMENTS, VICTORY_CARDS, EVENT_DIAL_TI } from '../js/data/cards-extra.js';
import { hexDistance, hexNeighbors, findEnclosedHoles } from '../js/engine/hex.js';
import {
  createNewGameState, createSeededRng, validateGameState,
  serializeGameState, deserializeGameState,
} from '../js/engine/state.js';
import {
  getSlotStrengths, getEffectiveSlot, getPlayerFocusSlot, getLegalCultureTargets,
  getLegalCityTargets, getLegalDistrictTargets, getLegalArmyMoves, getLegalCaravanMoves,
  resolveCultureAction, resolveScienceAction, applyTechUpgradeChoice,
  resolveIndustryCityAction, resolveIndustryWonderAction,
  resolveGrowthDistrictAction, resolveGrowthReinforceAction,
  resolveArmyMoveAndCombat, resolveExploreFromHex, resolveGovernmentChoice,
  resolveDistrictEffect, resolveBarbarianMovement, resolveBarbarianSpawn,
  resolveWonderCycle, endPlayerTurn, evaluateAgendaProgress, updateVictoryTokens,
  checkEndOfRoundVictory, getVisibleStateForPlayer, canExploreFromHex,
  getPlayerCities, getPlayerCapitalHex, addTradeToken,
} from '../js/engine/rules.js';
import { executeAITurn } from '../js/engine/ai.js';

test('T01: Data completeness — 18 civs, 36 wonders, 24 standard + 18 unique focus cards, 5 districts, 6 governments', () => {
  assert.equal(CIVILIZATIONS.length, 18);
  assert.equal(CIVILIZATIONS.filter(c => c.set === 'base').length, 8);
  assert.equal(CIVILIZATIONS.filter(c => c.set === 'terra-incognita').length, 10);
  assert.equal(UNIQUE_FOCUS_CARDS.length, 18);
  assert.equal(STANDARD_FOCUS_CARDS.length, 24);
  assert.equal(WORLD_WONDERS.length, 36);
  assert.equal(DISTRICTS.length, 5);
  assert.equal(GOVERNMENTS.length, 6);
  assert.equal(EVENT_DIAL_TI.length, 6);
  // Every civilization references a real unique focus card
  for (const civ of CIVILIZATIONS) {
    assert.ok(FOCUS_CARD_MAP[civ.uniqueCardId], `Missing unique card for ${civ.id}`);
  }
});

test('T02: Setup 2 to 5 players in Terra Incognita & 2 to 4 players in Base Game', () => {
  for (const aiCount of [1, 2, 3, 4]) {
    const s = createNewGameState({ ruleset: 'terra-incognita', aiCount, seed: 100 + aiCount });
    assert.equal(s.players.length, 1 + aiCount);
    assert.equal(s.victoryCards.length, 5);
    assert.equal(s.requiredVictories, 4);
    assert.equal(s.map.fortKeys.length, 1 + aiCount);
    // Every player has 6 focus cards in TI and 1 capital city on map
    for (const p of s.players) {
      assert.equal(p.focusRow.length, 6);
      assert.equal(p.focusRow[0].type, 'growth');
      assert.ok(getPlayerCapitalHex(s, p.id), `Player ${p.id} missing capital`);
    }
    // Pentagon & Machu Picchu excluded from TI wonder pool
    const allWonderIds = [
      ...Object.values(s.wonderDecks).flat(),
      ...Object.values(s.wonderMarket).map(m => m?.wonderId),
    ];
    assert.ok(!allWonderIds.includes('pentagon'));
    assert.ok(!allWonderIds.includes('machu_picchu'));
  }

  const base = createNewGameState({ ruleset: 'base', aiCount: 2, seed: 202 });
  assert.equal(base.players.length, 3);
  assert.equal(base.victoryCards.length, 3);
  assert.equal(base.requiredVictories, 3);
  assert.equal(base.players[0].focusRow.length, 5);
});

test('T03: Focus Bar 1-1-2-3-4-5, Government >> (+2 slots), Georgia & Taj Mahal modifiers', () => {
  const s = createNewGameState({ ruleset: 'terra-incognita', playerCiv: 'georgia', aiCount: 1, seed: 303 });
  assert.deepEqual(getSlotStrengths('terra-incognita'), [1, 1, 2, 3, 4, 5]);
  const p = s.players[0];
  // Put growth in slot 0 (value 1), apply Monarchy (+2 slots -> index 2 -> value 2!)
  const res = resolveGovernmentChoice(s, 0, 'growth');
  assert.equal(res.ok, true);
  assert.equal(p.government, 'monarchy');
  const effGov = getEffectiveSlot(s, 0, 'growth');
  assert.equal(effGov.slotIndex, 2);
  assert.equal(effGov.strength, 2);

  // Give Georgia a culture CS diplomacy card + Taj Mahal (cultural wonder) -> Culture shifts +2!
  const cultBase = getPlayerFocusSlot(p, 'culture').index;
  p.diplomacyHeld.push({ kind: 'city-state', cityStateId: 'cs_kumasi', cardId: 'cs_kumasi' });
  p.wonders.push('taj_mahal');
  const effCult = getEffectiveSlot(s, 0, 'culture');
  assert.equal(effCult.slotIndex, Math.min(5, cultBase + 2));
});

test('T04: Tech Dial advancement (0-24, milestones 3/6/10/14/19/24, loop past 24 -> 15) & upgrade token transfer', () => {
  const s = createNewGameState({ ruleset: 'terra-incognita', playerCiv: 'china', aiCount: 1, seed: 404 });
  const p = s.players[0];
  // China starts with Writing (Lv1 Science) in slot 5 (strength 5)
  addTradeToken(s, 0, 'science', 2);
  const res = resolveScienceAction(s, 0, { tradeTokensSpent: 2 });
  assert.equal(res.ok, true);
  assert.equal(p.techDial, 7);
  assert.deepEqual(res.milestonesTriggered, [2, 2]); // Passed 3 and 6!

  // Upgrade Military to Iron Working (Lv2) -> unlocks 2nd army & preserves trade tokens!
  addTradeToken(s, 0, 'military', 2);
  const up = applyTechUpgradeChoice(s, 0, 'military_2_iron_working');
  assert.equal(up.ok, true);
  assert.equal(p.armies.length, 2);
  assert.equal(getPlayerFocusSlot(p, 'military').slot.tradeTokens, 2);

  // Test wraparound past 24 -> 15
  p.techDial = 23;
  const wrap = resolveScienceAction(s, 0, { overrideSlotIndex: 4 }); // +4 steps: 24(IV), 15, 16, 17
  assert.equal(p.techDial, 17);
  assert.deepEqual(wrap.milestonesTriggered, [4]);
});

test('T05: Culture expansion, resource claim, Growth district build & District Event resolution (incl. Netherlands Polders)', () => {
  const s = createNewGameState({ ruleset: 'terra-incognita', playerCiv: 'netherlands', aiCount: 1, seed: 505 });
  const p = s.players[0];
  const legalCult = getLegalCultureTargets(s, 0, 5, FOCUS_CARD_MAP['culture_1_early_empire']);
  assert.ok(legalCult.length > 0);
  const resCult = resolveCultureAction(s, 0, { targets: legalCult.slice(0, 2), overrideSlotIndex: 5 });
  assert.equal(resCult.placed.length, 2);

  // Build Campus district
  const { legalKeys } = getLegalDistrictTargets(s, 0, 5, FOCUS_CARD_MAP['growth_1_irrigation']);
  assert.ok(legalKeys.length > 0);
  const resDist = resolveGrowthDistrictAction(s, 0, {
    targetHexKey: legalKeys[0],
    districtType: 'campus',
    overrideSlotIndex: 5,
  });
  assert.equal(resDist.ok, true);
  assert.ok(p.districtsBuilt.includes('campus'));
  const summary = resolveDistrictEffect(s, 0, legalKeys[0]);
  assert.ok(summary.includes('學院'));
});

test('T06: Dynamic Exploration & Enclosed Hole Water Filling', () => {
  const s = createNewGameState({ ruleset: 'terra-incognita', aiCount: 1, seed: 606 });
  const initialHexCount = Object.keys(s.map.hexes).length;
  const initialStack = s.map.tileStack.length;
  const explorable = Object.keys(s.map.hexes).filter(k => canExploreFromHex(s, k));
  assert.ok(explorable.length > 0, 'Should have explorable capital-tile edge hexes');

  const exp = resolveExploreFromHex(s, 0, explorable[0]);
  assert.equal(exp.ok, true);
  assert.equal(s.map.tileStack.length, initialStack - 1);
  assert.ok(Object.keys(s.map.hexes).length >= initialHexCount + 12);

  // Synthetic enclosed hole test
  const ringMap = {};
  for (const n of hexNeighbors(0, 0)) ringMap[n.key] = { q: n.q, r: n.r, key: n.key };
  const holes = findEnclosedHoles(ringMap);
  assert.equal(holes.length, 1);
  assert.equal(holes[0].key, '0,0');
});

test('T07: Combat settlement (Fort capture, Barbarian defeat + Sumeria Epic Quest, Defender wins ties, Continuous Fort Victory)', () => {
  const s = createNewGameState({ ruleset: 'terra-incognita', playerCiv: 'sumeria', aiCount: 1, seed: 707 });
  const p = s.players[0];
  const fortKey = s.map.fortKeys[0];
  assert.ok(fortKey);

  // Give high slot & trade tokens to win Fort (def 6 + die)
  addTradeToken(s, 0, 'military', 3);
  const riggedHighRng = () => 0.99; // rolls 6 for both -> atk (6 + 5 + 3 = 14) > def (6 + 6 = 12)
  const resFort = resolveArmyMoveAndCombat(s, 0, 0, {
    targetHexKey: fortKey,
    targetKind: 'fort',
    attackerSpendTrade: 3,
    overrideSlotIndex: 5,
    rng: riggedHighRng,
  });
  assert.equal(resFort.ok, true);
  assert.equal(resFort.combat.attackerWon, true);
  assert.equal(s.map.hexes[fortKey].cityOwner, 0);

  // Fortified victory card immediately earned, and lost if fort is lost!
  updateVictoryTokens(s);
  assert.ok(p.victoryTokens.includes('vc_fortified'));
  s.map.hexes[fortKey].cityOwner = 1;
  updateVictoryTokens(s);
  assert.ok(!p.victoryTokens.includes('vc_fortified'));

  // Barbarian combat with Sumeria gives +1 resource!
  const barbHex = Object.values(s.map.hexes).find(h => h.barbarianLetter);
  if (barbHex) {
    p.armies[0].movedThisTurn = false;
    const beforeRes = Object.values(p.resources).reduce((a, b) => a + b, 0);
    const resBarb = resolveArmyMoveAndCombat(s, 0, 0, {
      targetHexKey: barbHex.key,
      targetKind: 'barbarian',
      overrideSlotIndex: 5,
      rng: () => 0.95, // atk 6+5=11 vs barb 6+diff(<=5)=11 -> give 1 trade token to guarantee win
      attackerSpendTrade: 1,
    });
    // Ensure trade token available
    assert.ok(resBarb.ok);
    if (resBarb.combat.attackerWon) {
      const afterRes = Object.values(p.resources).reduce((a, b) => a + b, 0);
      assert.equal(afterRes, beforeRes + 1);
    }
  }
});

test('T08: AI Information Isolation (cannot see unrevealed tileStack or wonderDecks)', () => {
  const s = createNewGameState({ ruleset: 'terra-incognita', aiCount: 2, seed: 808 });
  const vis = getVisibleStateForPlayer(s, 1);
  assert.ok(vis.map.tileStack.every(x => x === 'HIDDEN'));
  for (const arr of Object.values(vis.wonderDecks)) {
    assert.ok(arr.every(x => x === 'HIDDEN'));
  }
  // Original state untouched
  assert.ok(s.map.tileStack.every(x => x !== 'HIDDEN'));
});

test('T09: Full Multi-Round Simulation (2-player & 5-player TI + Base + Solo AP) & Long-Session Save/Load', () => {
  const configs = [
    { ruleset: 'terra-incognita', aiCount: 1, difficulty: 'normal', seed: 901 },
    { ruleset: 'terra-incognita', aiCount: 4, difficulty: 'hard', seed: 902 },
    { ruleset: 'terra-incognita', aiCount: 1, difficulty: 'normal', apMode: true, seed: 903 },
    { ruleset: 'base', aiCount: 2, difficulty: 'easy', seed: 904 },
  ];

  for (const cfg of configs) {
    let s = createNewGameState(cfg);
    const rng = createSeededRng(cfg.seed);
    // Simulate 18 full turns per config including Event Dial rotations!
    for (let t = 0; t < 18 && s.phase !== 'game_over'; t++) {
      const pid = s.activePlayerIndex;
      // Clear pending human prompts if event dial set government prompt
      if (s.pending?.type === 'government') {
        resolveGovernmentChoice(s, s.pending.playerId, s.pending.choices[0]);
        s.pending = null;
      }
      executeAITurn(s, pid, rng);
      endPlayerTurn(s, rng);
    }

    // Long-session save/load roundtrip validation
    const raw = serializeGameState(s);
    assert.equal(validateGameState(raw), true);
    assert.ok(new TextEncoder().encode(raw).length < 750000, 'Save payload must stay under Firebase 750KB limit');
    const restored = deserializeGameState(raw);
    assert.equal(restored.round, s.round);
    assert.equal(restored.players.length, s.players.length);
    assert.equal(Object.keys(restored.map.hexes).length, Object.keys(s.map.hexes).length);
  }
});

test('T10: Event Dial Barbarian Movement, Spawning & Wonder Discount/Cycling', () => {
  const s = createNewGameState({ ruleset: 'terra-incognita', aiCount: 1, seed: 1010 });
  const rng = createSeededRng(1010);
  const firstCultural = s.wonderMarket.cultural.wonderId;

  // Cycle 1: adds 1 discount token
  resolveWonderCycle(s);
  assert.equal(s.wonderMarket.cultural.discountTokens, 1);
  assert.equal(s.wonderMarket.cultural.wonderId, firstCultural);

  // Cycle 2: removes old wonder & flips next!
  resolveWonderCycle(s);
  assert.notEqual(s.wonderMarket.cultural.wonderId, firstCultural);
  assert.equal(s.wonderMarket.cultural.discountTokens, 0);

  // Barbarian movement & spawn run cleanly without crashing
  const bm = resolveBarbarianMovement(s, rng);
  assert.ok(bm.dirIdx >= 0 && bm.dirIdx < 6);
  const spawned = resolveBarbarianSpawn(s);
  assert.ok(typeof spawned === 'number');
});
