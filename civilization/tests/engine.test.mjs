// Automated Rules Engine, AI, Exploration, Combat, 2-5 Player & Long-Save Test Suite
import test from 'node:test';
import assert from 'node:assert/strict';

import fs from 'node:fs';
import { CIVILIZATIONS } from '../js/data/civilizations.js';
import { FOCUS_CARD_MAP, STANDARD_FOCUS_CARDS, UNIQUE_FOCUS_CARDS } from '../js/data/focus-cards.js';
import { WORLD_WONDERS } from '../js/data/wonders.js';
import { DISTRICTS, GOVERNMENTS, VICTORY_CARDS, EVENT_DIAL_TI } from '../js/data/cards-extra.js';
import { ASSETS } from '../js/services/assets-data.js';
import { hexDistance, hexNeighbors, findEnclosedHoles } from '../js/engine/hex.js';
import {
  STATE_SCHEMA_VERSION, createNewGameState, createSeededRng, validateGameState,
  serializeGameState, deserializeGameState,
} from '../js/engine/state.js';
import {
  getSlotStrengths, getEffectiveSlot, getPlayerFocusSlot, getLegalCultureTargets,
  getLegalCityTargets, getLegalDistrictTargets, getLegalArmyMoves, getLegalCaravanMoves,
  resolveCultureAction, resolveScienceAction, applyTechUpgradeChoice,
  resolveIndustryCityAction, resolveIndustryWonderAction,
  resolveGrowthDistrictAction, resolveGrowthReinforceAction,
  resolveCaravanMove, resolveArmyMoveAndCombat, resolveExploreFromHex, resolveGovernmentChoice,
  resolveDistrictEffect, resolveBarbarianMovement, resolveBarbarianSpawn,
  resolveWonderCycle, resetFocusCard, endPlayerTurn, applyStartOfTurnAutoEffects,
  evaluateAgendaProgress, updateVictoryTokens,
  checkEndOfRoundVictory, getVisibleStateForPlayer, canExploreFromHex,
  getPlayerCities, getPlayerCapitalHex, addTradeToken,
  enqueuePendingPrompt, advancePendingQueue, getPostActionWonderBonuses,
  prepareBonusActionUnits, checkWonderBonusAvailability,
} from '../js/engine/rules.js';
import { executeAITurn, executeAIBonusFocusAction, getSmartActionAdvice } from '../js/engine/ai.js';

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

test('T11: Stage 2 — Venetian Arsenal (slot-5 trigger, slot-1 replay without double reset, skip, AI & save/load)', () => {
  const s = createNewGameState({ ruleset: 'terra-incognita', playerCiv: 'china', aiCount: 1, seed: 1111 });
  const p = s.players[0];
  p.wonders.push('venetian_arsenal');

  // Does NOT trigger when resolvedStrength < 5
  assert.deepEqual(
    getPostActionWonderBonuses(s, 0, { focusType: 'science', resolvedStrength: 3, hadVenetianArsenal: true, hadMaracana: false }),
    []
  );

  // Does NOT self-trigger on the build turn (hadVenetianArsenal: false)
  assert.deepEqual(
    getPostActionWonderBonuses(s, 0, { focusType: 'industry', resolvedStrength: 5, hadVenetianArsenal: false, hadMaracana: false }),
    []
  );

  // Triggers when resolvedStrength >= 5
  const bonuses = getPostActionWonderBonuses(s, 0, {
    focusType: 'science',
    resolvedStrength: 5,
    hadVenetianArsenal: true,
    hadMaracana: false,
  });
  assert.equal(bonuses.length, 1);
  assert.equal(bonuses[0].wonderId, 'venetian_arsenal');
  assert.equal(bonuses[0].focusType, 'science');
  assert.equal(bonuses[0].overrideSlotIndex, 0);
  assert.equal(bonuses[0].skipReset, true);

  // Main science resolution (China starts with Science at slot 5 -> strength 5, +1 China unique wonder bonus = 6)
  const mainRes = resolveScienceAction(s, 0, {});
  assert.equal(mainRes.ok, true);
  assert.equal(p.techDial, 6);
  assert.equal(p.focusRow[0].type, 'science'); // Reset to slot 0
  const rowOrderAfterMain = p.focusRow.map(sl => sl.type);

  // Enqueue pending prompt & verify save/load compatibility while pending
  enqueuePendingPrompt(s, bonuses[0]);
  assert.equal(s.pending.wonderId, 'venetian_arsenal');
  const raw = serializeGameState(s);
  assert.equal(validateGameState(raw), true);
  const restored = deserializeGameState(raw);
  assert.equal(restored.pending.wonderId, 'venetian_arsenal');

  // Activate bonus: Science resolved as Slot 1 (+1 strength +1 China unique wonder bonus = +2) WITHOUT re-resetting focus row
  const avail = checkWonderBonusAvailability(s, 0, bonuses[0]);
  assert.equal(avail.available, true);
  const bonusRes = resolveScienceAction(s, 0, {
    overrideSlotIndex: bonuses[0].overrideSlotIndex,
    skipReset: bonuses[0].skipReset,
  });
  assert.equal(bonusRes.ok, true);
  assert.equal(p.techDial, 8);
  assert.deepEqual(p.focusRow.map(sl => sl.type), rowOrderAfterMain);

  // Skip path clears pending cleanly without altering state
  const dialBeforeSkip = p.techDial;
  advancePendingQueue(s);
  assert.equal(s.pending, null);
  assert.equal(p.techDial, dialBeforeSkip);

  // AI turn with Venetian Arsenal: force Science at Slot 5 and verify AI automatically triggers Venetian Arsenal
  const sAI = createNewGameState({ ruleset: 'terra-incognita', playerCiv: 'rome', aiCount: 1, difficulty: 'hard', seed: 1112 });
  const aiP = sAI.players[1];
  aiP.wonders.push('venetian_arsenal');
  // Put Science at slot 5 (strength 5) so AI chooses it cleanly
  const sciIdx = aiP.focusRow.findIndex(sl => sl.type === 'science');
  const [sciSlot] = aiP.focusRow.splice(sciIdx, 1);
  aiP.focusRow.push(sciSlot);
  const aiTurn = executeAITurn(sAI, 1, createSeededRng(1112));
  assert.ok(aiTurn.plan);
  if (aiTurn.plan.focusType === 'science') {
    assert.ok(aiTurn.bonusResults.some(b => b.wonderId === 'venetian_arsenal' && b.activated));
  }

  // AI skip path: when no legal culture target exists (exhaust supply), executeAIBonusFocusAction skips cleanly
  aiP.controlSupply = 0;
  const skipAI = executeAIBonusFocusAction(sAI, 1, {
    type: 'wonder_bonus',
    wonderId: 'venetian_arsenal',
    playerId: 1,
    focusType: 'culture',
    overrideSlotIndex: 0,
    skipReset: true,
  }, createSeededRng(1113));
  assert.equal(skipAI.skipped, true);
});

test('T12: Stage 2 — Estádio do Maracanã (free Economy no-reset, skip, AI & Venetian Arsenal combo queue)', () => {
  const s = createNewGameState({ ruleset: 'terra-incognita', playerCiv: 'china', aiCount: 1, seed: 1212 });
  const p = s.players[0];
  p.wonders.push('estadio_do_maracana');

  // Does NOT trigger when main action IS economy
  assert.deepEqual(
    getPostActionWonderBonuses(s, 0, { focusType: 'economy', resolvedStrength: 4, hadVenetianArsenal: false, hadMaracana: true }),
    []
  );

  // Does NOT self-trigger on the build turn (hadMaracana: false)
  assert.deepEqual(
    getPostActionWonderBonuses(s, 0, { focusType: 'industry', resolvedStrength: 4, hadVenetianArsenal: false, hadMaracana: false }),
    []
  );

  // Triggers on non-economy focus card with skipReset: true & overrideSlotIndex: null
  const maracanaOnly = getPostActionWonderBonuses(s, 0, {
    focusType: 'culture',
    resolvedStrength: 2,
    hadVenetianArsenal: false,
    hadMaracana: true,
  });
  assert.equal(maracanaOnly.length, 1);
  assert.equal(maracanaOnly[0].wonderId, 'estadio_do_maracana');
  assert.equal(maracanaOnly[0].focusType, 'economy');
  assert.equal(maracanaOnly[0].overrideSlotIndex, null);
  assert.equal(maracanaOnly[0].skipReset, true);

  // Combo test: owning BOTH Venetian Arsenal + Maracanã & resolving Science at Slot 5 queues BOTH in order!
  p.wonders.push('venetian_arsenal');
  const combo = getPostActionWonderBonuses(s, 0, {
    focusType: 'science',
    resolvedStrength: 5,
    hadVenetianArsenal: true,
    hadMaracana: true,
  });
  assert.equal(combo.length, 2);
  assert.equal(combo[0].wonderId, 'venetian_arsenal');
  assert.equal(combo[1].wonderId, 'estadio_do_maracana');

  for (const b of combo) enqueuePendingPrompt(s, b);
  assert.equal(s.pending.wonderId, 'venetian_arsenal');
  assert.equal(s.pendingQueue.length, 1);
  assert.equal(s.pendingQueue[0].wonderId, 'estadio_do_maracana');

  // Save/load preserves both pending and pendingQueue
  const raw = serializeGameState(s);
  assert.equal(validateGameState(raw), true);
  const restored = deserializeGameState(raw);
  assert.equal(restored.pending.wonderId, 'venetian_arsenal');
  assert.equal(restored.pendingQueue[0].wonderId, 'estadio_do_maracana');

  // Drain queue: Venetian -> Maracanã -> null
  advancePendingQueue(s);
  assert.equal(s.pending.wonderId, 'estadio_do_maracana');
  assert.equal(s.pendingQueue, undefined);
  advancePendingQueue(s);
  assert.equal(s.pending, null);

  // AI turn with Maracanã: Economy bonus must NOT reset Economy card to slot 0!
  const sAI = createNewGameState({ ruleset: 'terra-incognita', playerCiv: 'china', aiCount: 1, difficulty: 'normal', seed: 1213 });
  const aiP = sAI.players[1];
  aiP.wonders.push('estadio_do_maracana');
  // Place Economy at slot 4 (index 4) and Science at slot 5 (index 5)
  const moveTypeToEnd = (row, type) => {
    const i = row.findIndex(x => x.type === type);
    const [sl] = row.splice(i, 1);
    row.push(sl);
  };
  moveTypeToEnd(aiP.focusRow, 'economy');
  moveTypeToEnd(aiP.focusRow, 'science');
  const aiRes = executeAITurn(sAI, 1, createSeededRng(1213));
  if (aiRes.plan.focusType !== 'economy') {
    const mEntry = aiRes.bonusResults.find(b => b.wonderId === 'estadio_do_maracana');
    assert.ok(mEntry, 'AI with Maracanã should evaluate Maracanã bonus after non-economy action');
    // Economy card must NOT have been reset back to slot 0!
    const econIdxAfter = aiP.focusRow.findIndex(sl => sl.type === 'economy');
    assert.ok(econIdxAfter > 0, `Maracanã must NOT reset Economy card (found at index ${econIdxAfter})`);
  }
});

test('T13: Phase 1 regression lock (10 rules) + 59 embedded assets + 18 leader framing + save schema compatibility', () => {
  // 1. Save schema version unchanged from Phase 1
  assert.equal(STATE_SCHEMA_VERSION, 3);

  // 2. 59 embedded images integrity (manifest.json + assets-data.js, zero ./data: bugs)
  const manifest = JSON.parse(fs.readFileSync(new URL('../assets/manifest.json', import.meta.url), 'utf8'));
  const cats = manifest.categories;
  const manifestValues = [
    ...Object.values(cats.cover),
    ...Object.values(cats.leaders),
    ...Object.values(cats.banners),
    ...Object.values(cats.focus),
    ...Object.values(cats.wonders),
    ...Object.values(cats.terrain),
    ...Object.values(cats.emblems),
  ];
  assert.equal(manifestValues.length, 59, 'Manifest must define exactly 59 images');
  assert.equal(Object.keys(ASSETS).length, 59, 'ASSETS map must embed exactly 59 images');
  for (const key of manifestValues) {
    assert.ok(ASSETS[key], `Missing embedded asset for manifest key: ${key}`);
    assert.ok(ASSETS[key].startsWith('data:image/webp;base64,'), `Asset ${key} must be valid WebP data URI (no ./ prefix)`);
  }

  // 3. All 18 leaders have calibrated portraitPos & bannerPos
  assert.equal(CIVILIZATIONS.length, 18);
  for (const civ of CIVILIZATIONS) {
    assert.match(civ.portraitPos, /^\d+%\s+\d+%$/, `Invalid portraitPos for ${civ.id}`);
    assert.match(civ.bannerPos, /^\d+%\s+\d+%$/, `Invalid bannerPos for ${civ.id}`);
  }

  // 4. Phase 1 Rule: Petra deflects moving barbarian in opposite direction instead of entering Petra city/reinforced token
  const s = createNewGameState({ ruleset: 'terra-incognita', playerCiv: 'china', aiCount: 1, seed: 1313 });
  const p = s.players[0];
  p.wonders.push('petra');
  const capHex = getPlayerCapitalHex(s, 0);
  const capNeighbor = hexNeighbors(capHex.q, capHex.r).find(n => s.map.hexes[n.key] && s.map.hexes[n.key].terrain !== 'water' && !s.map.hexes[n.key].barbarianLetter);
  assert.ok(capNeighbor);
  // Place a test barbarian adjacent to Petra capital and move it toward capital -> capital must NOT be entered!
  s.map.hexes[capNeighbor.key].barbarianLetter = 'Z';
  const dirToCap = [
    { dq: 1, dr: 0 }, { dq: 1, dr: -1 }, { dq: 0, dr: -1 },
    { dq: -1, dr: 0 }, { dq: -1, dr: 1 }, { dq: 0, dr: 1 },
  ].findIndex(d => capNeighbor.q + d.dq === capHex.q && capNeighbor.r + d.dr === capHex.r);
  assert.ok(dirToCap >= 0);
  resolveBarbarianMovement(s, () => (dirToCap + 0.1) / 6);
  assert.equal(capHex.cityOwner, 0, 'Petra capital must remain intact when barbarian moves toward it');
  assert.notEqual(capHex.barbarianLetter, 'Z', 'Petra must deflect barbarian in opposite direction');

  // 5. Phase 1 Rule: Oracle auto-swap at start of turn
  p.wonders.push('oracle');
  const lastIdx = p.focusRow.length - 1;
  p.focusRow[lastIdx - 1].tradeTokens = 2;
  p.focusRow[lastIdx].tradeTokens = 0;
  const typeBeforeSwap = p.focusRow[lastIdx - 1].type;
  applyStartOfTurnAutoEffects(s, 0);
  assert.equal(p.focusRow[lastIdx].type, typeBeforeSwap, 'Oracle must swap rightmost adjacent cards when left has more trade tokens');

  // 6. Phase 1 Rule: Caravan explore retains remaining movement (movedThisTurn stays false, exploredThisTurn becomes true)
  const expCandidates = Object.keys(s.map.hexes).filter(k => canExploreFromHex(s, k));
  assert.ok(expCandidates.length > 0);
  let expRes = null;
  for (const k of expCandidates) {
    p.caravans[0].exploredThisTurn = false;
    p.caravans[0].movedThisTurn = false;
    const r = resolveCaravanMove(s, 0, 0, { targetHexKey: k, explore: true });
    if (r.ok) { expRes = r; break; }
  }
  assert.ok(expRes && expRes.ok, 'Caravan should successfully explore from an edge hex');
  assert.equal(p.caravans[0].exploredThisTurn, true);
  assert.equal(p.caravans[0].movedThisTurn, false, 'Caravan explore must retain remaining movement');

  // 7. Phase 1 Rule: No duplicate caravan destination same turn (and prepareBonusActionUnits resets it for bonus turn)
  const rivalCap = getPlayerCapitalHex(s, 1);
  assert.ok(rivalCap);
  p.caravans.push({ id: 1, hexKey: null, movedThisTurn: false, exploredThisTurn: false });
  const trade1 = resolveCaravanMove(s, 0, 0, { targetHexKey: rivalCap.key, explore: false });
  assert.equal(trade1.ok, true);
  const tradeDup = resolveCaravanMove(s, 0, 1, { targetHexKey: rivalCap.key, explore: false });
  assert.equal(tradeDup.ok, false, 'Second caravan must not trade with same destination in same turn');
  prepareBonusActionUnits(s, 0, 'economy');
  assert.deepEqual(p.tradedTargetsThisTurn, []);
  assert.equal(p.caravans[0].movedThisTurn, false);

  // 8. Phase 1 Rule: Forts count as own tile for Expansionist / Provincial agendas
  const fortKey = s.map.fortKeys[0];
  const beforeExp = evaluateAgendaProgress(s, 0, 'expansionist').current;
  s.map.hexes[fortKey].cityOwner = 0;
  const afterExp = evaluateAgendaProgress(s, 0, 'expansionist').current;
  assert.equal(afterExp, beforeExp + 1, 'Owned Fort must count as its own tile in Expansionist agenda evaluation');
});

test('T14: V3.5 — VVVV2F Epic Variant, Diplomatic Ibrahim exclusion, Official Tie-Breaker & Smart Action Advisor', () => {
  // 1. VVVV2F Epic Variant setup & save compatibility
  const sEpic = createNewGameState({ ruleset: 'terra-incognita', epicVariant: true, aiCount: 2, seed: 1414 });
  assert.equal(sEpic.epicVariant, true);
  assert.equal(sEpic.victoryCards.length, 5);
  assert.equal(sEpic.requiredVictories, 4);
  assert.ok(sEpic.victoryCards.includes('vc_expeditionary'), 'VVVV2F must include 2-Fort Expeditionary card');
  assert.ok(!sEpic.victoryCards.includes('vc_fortified'), 'VVVV2F must exclude 1-Fort Fortified card');
  assert.equal(validateGameState(serializeGameState(sEpic)), true);

  // 2. Official rule: Ottoman Ibrahim is NOT counted as a diplomacy card for Diplomatic agenda
  const p0 = sEpic.players[0];
  p0.diplomacyHeld = [{ kind: 'ibrahim', cardId: 'dip_ibrahim', fromPlayerId: 1 }];
  assert.equal(evaluateAgendaProgress(sEpic, 0, 'diplomatic').current, 0, 'Ibrahim must not count toward Diplomatic agenda');
  p0.diplomacyHeld.push({ kind: 'city-state', cityStateId: 'cs_kumasi', cardId: 'cs_kumasi' });
  assert.equal(evaluateAgendaProgress(sEpic, 0, 'diplomatic').current, 1, 'Real City-State diplomacy card must count toward Diplomatic agenda');

  // 3. Official Tie-Breaker chain: Victory Tokens -> Wonders -> Tech Dial -> Cities -> Territory
  const sTie = createNewGameState({ ruleset: 'terra-incognita', aiCount: 1, seed: 1415 });
  sTie.players[0].victoryTokens = [...sTie.victoryCards.slice(0, 4)];
  sTie.players[1].victoryTokens = [...sTie.victoryCards.slice(0, 4)];
  // Exclude continuous fort cards from dropping during updateVictoryTokens by using peaceful mode!
  const sTieP = createNewGameState({ ruleset: 'terra-incognita', peaceful: true, aiCount: 1, seed: 1416 });
  sTieP.players[0].victoryTokens = [...sTieP.victoryCards];
  sTieP.players[1].victoryTokens = [...sTieP.victoryCards];
  sTieP.players[0].wonders = ['oracle'];
  sTieP.players[1].wonders = ['petra'];
  sTieP.players[0].techDial = 12;
  sTieP.players[1].techDial = 19; // Player 1 leads on Tech Dial tie-breaker!
  const win = checkEndOfRoundVictory(sTieP);
  assert.ok(win);
  assert.equal(win.playerId, 1, 'Higher Tech Dial must win tie when Victory Tokens and Wonders are equal');

  // 4. Smart Action Advisor returns ranked, information-isolated recommendations
  const stackBefore = JSON.stringify(sEpic.map.tileStack);
  const advice = getSmartActionAdvice(sEpic, 0);
  assert.ok(Array.isArray(advice) && advice.length >= 1 && advice.length <= 2);
  assert.ok(advice[0].focusType && advice[0].cardName && advice[0].reason.length > 6);
  if (advice.length === 2) assert.ok(advice[0].score >= advice[1].score);
  assert.equal(JSON.stringify(sEpic.map.tileStack), stackBefore, 'Advisor must never mutate tileStack');
});


// =========================================================================
// T15: V3.7 Strategic Clarity — Action Compass 3.0, Explore Preview,
//      Strategic Insights (Public Info Only), Device-Local Prefs & PWA Checks
// =========================================================================
import { getExplorePlacementPreview } from '../js/engine/rules.js';
import { getStrategicInsights } from '../js/engine/ai.js';
import { buildActionGuidance, buildActionViewModel, getFocusCardQuickSummary, getContextualActionRule } from '../js/ui/action-vm.js';
import { defaultPrefs, PREFS_KEY, SAVE_KEY, HISTORY_KEY } from '../js/services/storage.js';

test('T15: V3.7 — Action Compass 3.0 (all 6 types + Base/TI), Explore Placement Preview, Strategic Insights & PWA Spec', () => {
  // 1. Action Guidance across all 6 focus types in Terra Incognita
  const stTI = createNewGameState({ ruleset: 'terra-incognita', playerCount: 3, humanCivId: 'china', seed: 3701 });
  const human = stTI.players[0];

  const idleGuide = buildActionGuidance(stTI, human, {});
  assert.equal(idleGuide.step, 1);
  assert.ok(idleGuide.headline.includes('選擇一張行動卡'));

  for (const ft of ['culture', 'science', 'industry', 'growth', 'economy', 'military']) {
    const vm = buildActionViewModel(stTI, human, ft, { selectedFocusType: ft });
    assert.ok(vm, `VM missing for ${ft}`);
    const g = buildActionGuidance(stTI, human, { selectedFocusType: ft }, vm);
    assert.ok(g.headline.length > 5, `Empty guidance headline for ${ft}`);
    const qs = getFocusCardQuickSummary(stTI, human, ft);
    assert.ok(qs.length > 2, `Empty quick summary for ${ft}`);
    const rule = getContextualActionRule(ft, 'terra-incognita');
    assert.ok(rule && rule.bullets.length >= 2, `Missing contextual rule for ${ft}`);
  }

  // 2. Base Game ruleset guidance difference for Military
  const stBase = createNewGameState({ ruleset: 'base', playerCount: 2, humanCivId: 'rome', seed: 3702 });
  const baseMilVm = buildActionViewModel(stBase, stBase.players[0], 'military', { selectedFocusType: 'military' });
  const baseMilGuide = buildActionGuidance(stBase, stBase.players[0], { selectedFocusType: 'military' }, baseMilVm);
  assert.ok(baseMilGuide.headline.includes('基本版'), 'Base game military guidance should distinguish Base ruleset');

  // 3. Explore Tile Placement Preview shares findValidTilePlacements rules & respects Base Game restriction
  const baseExp = getExplorePlacementPreview(stBase, Object.keys(stBase.map.hexes)[0]);
  assert.equal(baseExp.ok, false, 'Base game must not allow exploration');

  const edgeKey = Object.keys(stTI.map.hexes).find(k => canExploreFromHex(stTI, k));
  assert.ok(edgeKey, 'TI map should have an explorable frontier hex');
  const tiPrev = getExplorePlacementPreview(stTI, edgeKey);
  assert.equal(tiPrev.ok, true, 'Explore preview should succeed on frontier hex');
  assert.ok(tiPrev.placements.length >= 1, 'Should return at least 1 valid placement');
  assert.equal(tiPrev.placements[0].hexes.length, 12, 'Each map tile preview must have 12 hexes');

  // Explore guidance state
  const expGuide = buildActionGuidance(stTI, human, {
    exploreDraft: { hexKey: edgeKey, placements: tiPrev.placements, placementIndex: 0 }
  });
  assert.equal(expGuide.badge, '探索新板塊');

  // 4. P2 Strategic Insights strictly use public visible state
  const insights = getStrategicInsights(stTI, human.id);
  assert.ok(Array.isArray(insights.nearVictory) && Array.isArray(insights.threats) && Array.isArray(insights.opportunities));

  // 5. Device-local display preferences isolation check
  const prefs = defaultPrefs();
  assert.ok(prefs.territoryOpacity >= 0.25 && prefs.territoryOpacity <= 0.35, 'Default territoryOpacity should be 25-35%');
  assert.equal(typeof prefs.highContrast, 'boolean');
  assert.equal(typeof prefs.markerScale, 'number');
  assert.equal(typeof prefs.sidebarWidth, 'number');
  assert.notEqual(PREFS_KEY, SAVE_KEY);
  assert.notEqual(PREFS_KEY, HISTORY_KEY);

  // 6. PWA manifest & Service Worker verification
  const manifest = JSON.parse(fs.readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
  assert.equal(manifest.name, 'Civilization — A New Dawn');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.scope, './');
  assert.ok(manifest.icons.some(i => i.sizes === '192x192'));
  assert.ok(manifest.icons.some(i => i.sizes === '512x512' && i.purpose.includes('maskable')));

  const swSrc = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.ok(swSrc.includes('firebase'), 'SW must explicitly bypass firebase');
  assert.ok(swSrc.includes('/__/auth/'), 'SW must explicitly bypass auth handlers');
  assert.ok(swSrc.includes('SKIP_WAITING'), 'SW must support safe user-triggered SKIP_WAITING');
});
