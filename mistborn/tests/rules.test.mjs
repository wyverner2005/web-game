import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CHARACTERS,
  MARKET_CARDS,
  MISSIONS,
  DOMINANCE_TRACKS,
  LORD_RULER_CARDS,
  FUNDING_CARD_DEF,
} from '../js/data.js';
import {
  createInitialSoloState,
  createInitialCompetitiveState,
  migrateSavedState,
  migrateFontScale,
  getSaveKeyForMode,
} from '../js/state.js';
import {
  getEffectiveBurnLimit,
  canBurnToken,
  canFlareToken,
  canBurnAtiumToken,
  burnToken,
  flareToken,
  burnAtiumToken,
  canUseCardAsMetal,
  useCardAsMetal,
  canRefreshWithCard,
  refreshMetalWithCard,
  advanceTraining,
  isBurningMetal,
} from '../js/allomancy.js';
import {
  drawCards,
  playCardFromHand,
  paySecondaryMetalOnCard,
  playOffTurnSense,
  activateCharacterTier,
  activateAlly,
  buyMarketCard,
  buyBoxing,
  spendBoxing,
  spendMissionPoints,
  isLowestOnMission,
  isHighestOnMission,
  attackAdversaryShield,
  attackLordRuler,
  attackOpponentAlly,
  canAttackOpponentAlly,
  attackCompetitivePlayers,
  getCompetitiveAttackTargets,
  passTargetToPlayer,
  applyIncomingDamageToPlayer,
  resolvePendingChoice,
  startPlayerTurn,
  endPlayerTurn,
  healPlayer,
  getContextualHints,
} from '../js/rules.js';
import { runLordRulerPhase, drawAndResolveLordRulerCard } from '../js/lord-ruler.js';
import { getLegalActionsSnapshot, buildAiPublicView, runAiTurn } from '../js/ai.js';

function makeReadyGame(characterId = 'vin', difficultyId = 'standard_a', seed = 42) {
  const s = createInitialSoloState({ characterId, difficultyId, seed });
  startPlayerTurn(s);
  return s;
}

function makeCompetitiveGame(aiCount = 1, aiDifficulty = 'normal', humanCharId = 'vin', seed = 77) {
  const s = createInitialCompetitiveState({ humanCharId, aiCount, aiDifficulty, seed });
  startPlayerTurn(s);
  return s;
}

/* ==================== V1 OFFICIAL SOLO TESTS (PRESERVED) ==================== */

test('0. Database physical component counts match official game', () => {
  assert.equal(CHARACTERS.length, 4);
  assert.equal(MISSIONS.length, 8);
  assert.equal(MARKET_CARDS.length, 65);
  const totalMarketCopies = MARKET_CARDS.reduce((sum, c) => sum + (c.count || 1), 0);
  assert.equal(totalMarketCopies, 82);
  assert.equal(LORD_RULER_CARDS.length, 36);
  assert.equal(Object.keys(DOMINANCE_TRACKS).length, 6);
});

test('1. Draw & Reshuffle mechanics work accurately', () => {
  const s = makeReadyGame('kelsier', 'intro', 101);
  assert.equal(s.player.hand.length, 5);
  assert.equal(s.player.deck.length, 5);
  const moved = s.player.hand.splice(0, 3);
  s.player.discard.push(...moved);
  const drawn = drawCards(s, 7);
  assert.equal(drawn.length, 7);
  assert.equal(s.player.hand.length, 9);
  assert.equal(s.player.deck.length, 1);
  assert.equal(s.player.discard.length, 0);
});

test('2. Market purchase cost, Obligator tax, Boxings & Eliminated reshuffle', () => {
  const s = makeReadyGame('shan', 'standard_a', 202);
  const target = s.market.row[0];
  const baseCost = target.cost;
  s.player.coins = Math.max(0, baseCost - 1);
  if (baseCost > 0) assert.equal(buyMarketCard(s, 0).ok, false);
  s.player.coins = baseCost;
  const deckBefore = s.market.deck.length;
  assert.equal(buyMarketCard(s, 0).ok, true);
  assert.equal(s.player.coins, 0);
  assert.equal(s.player.discard.some(c => c.uid === target.uid), true);
  assert.equal(s.market.deck.length, deckBefore - 1);

  s.lordRuler.adversaries.push({ uid: 'tax1', nameZh: '徵稅官', effectType: 'tax_coins', shields: ['2'], brokenShields: [false] });
  const nextCard = s.market.row[1];
  s.player.coins = nextCard.cost;
  assert.equal(buyMarketCard(s, 1).ok, false);
  s.player.coins = nextCard.cost + 1;
  assert.equal(buyMarketCard(s, 1).ok, true);

  s.player.coins = 2;
  assert.equal(buyBoxing(s).ok, true);
  assert.equal(s.player.boxings, 1);
  assert.equal(spendBoxing(s).ok, true);
  assert.equal(s.player.coins, 1);
});

test('3. Allomancy State Machine: Burn, Flare, Refresh, Atium & Card-as-Metal FAQ rules', () => {
  const s = makeReadyGame('vin', 'standard_a', 303);
  assert.equal(getEffectiveBurnLimit(s), 1);
  assert.equal(burnToken(s, 'steel').ok, true);
  assert.equal(canBurnToken(s, 'iron').ok, false);
  assert.equal(canFlareToken(s, 'steel').ok, false);
  assert.equal(flareToken(s, 'iron').ok, true);
  assert.equal(s.player.metals.iron.flared, true);

  s.player.atium = 1;
  assert.equal(canFlareToken(s, 'atium').ok, false);
  assert.equal(canBurnAtiumToken(s).ok, false);

  s.player.baseBurnLimit = 2;
  assert.equal(burnAtiumToken(s, 'pewter').ok, true);
  assert.equal(isBurningMetal(s, 'atium'), true);
  assert.equal(isBurningMetal(s, 'pewter'), true);

  const steelCard = { uid: 'sc1', type: 'action', metal: 'steel', nameZh: '鋼推', primary: { metal: 'steel', effects: {} } };
  s.player.hand.push(steelCard);
  assert.equal(canRefreshWithCard(s, 'sc1', 'iron').ok, true);
  assert.equal(refreshMetalWithCard(s, 'sc1', 'iron').ok, true);
  assert.equal(s.player.metals.iron.flared, false);
  assert.equal(canBurnToken(s, 'iron').ok, false);

  const allyCard = { uid: 'al1', type: 'ally', metal: 'steel', nameZh: '射幣手' };
  const fundCard = { uid: 'fd1', ...FUNDING_CARD_DEF };
  s.player.hand.push(allyCard, fundCard);
  assert.equal(canUseCardAsMetal(s, 'al1', 'steel').ok, false);
  assert.equal(canUseCardAsMetal(s, 'fd1', 'steel').ok, false);
  assert.equal(canRefreshWithCard(s, 'al1', 'iron').ok, false);

  const crashDef = MARKET_CARDS.find(c => c.id === 'crash');
  s.player.hand.push({ uid: 'cr1', ...crashDef });
  const useRes = useCardAsMetal(s, 'cr1', 'steel');
  assert.equal(useRes.ok, true);
  assert.deepEqual(useRes.savantEffects, { combat: 2 });
});

test('4. Training Track Milestones, Continuous Atium Errata & Inquisitor Seeker Block', () => {
  const s = makeReadyGame('vin', 'standard_a', 404);
  advanceTraining(s, 8);
  assert.equal(s.player.trainingStep, 9);
  assert.equal(s.player.unlockedTiers[1], true);
  assert.equal(s.player.unlockedTiers[2], true);

  advanceTraining(s, 1);
  s.lordRuler.adversaries.push({
    uid: 'inq1', nameZh: '鋼鐵審判官', subtitleZh: '追尋者',
    effectType: 'block_training_past_t2', shields: ['1', '2', '3'], brokenShields: [false, false, false],
  });
  assert.equal(advanceTraining(s, 1, { isTurnStart: true }).blocked, true);

  s.lordRuler.adversaries = [];
  advanceTraining(s, 10);
  assert.equal(s.player.trainingStep, 20);
  assert.equal(s.player.continuousAtium, true);
  const atiumAt20 = s.player.atium;
  advanceTraining(s, 1, { isTurnStart: true });
  assert.equal(s.player.atium, atiumAt20 + 1);
});

test('5. Solo Mission Track 12 steps, First-Player rewards, Highest/Lowest & Non-Win in Solo', () => {
  const s = makeReadyGame('marsh', 'standard_a', 505);
  const pits = MISSIONS.find(m => m.id === 'pits_of_hathsin');
  s.missions[0] = { ...pits, progress: 0, completed: false, claimedCheckpoints: [], progressByPlayer: { p0: 0 }, completedByPlayer: { p0: false }, firstClaimedBy: {}, finishOrder: [] };
  s.player.hp = 30;
  s.player.missionPoints = 12;

  spendMissionPoints(s, 0, 1);
  assert.equal(isLowestOnMission(s.missions[0], s, 'p0'), true);
  spendMissionPoints(s, 0, 3);
  assert.equal(s.player.coins, 2);
  spendMissionPoints(s, 0, 4);
  assert.equal(s.player.combat, 2);
  assert.equal(s.player.hp, 32);
  assert.equal(isHighestOnMission(s.missions[0], s, 'p0'), true);

  spendMissionPoints(s, 0, 4);
  assert.equal(s.missions[0].completed, true);
  assert.equal(s.player.atium, 2);
  s.missions[1].completed = true;
  s.missions[2].completed = true;
  assert.equal(s.status, 'playing'); // Solo never wins by 3 missions!
});

test('6. Character Tier I, II (Buy+Eliminate), III Abilities', () => {
  const s = makeReadyGame('vin', 'standard_a', 606);
  s.player.unlockedTiers = { 1: true, 2: true, 3: true };
  s.player.hp = 35;
  assert.equal(activateCharacterTier(s, 1).ok, false);
  burnToken(s, 'pewter');
  assert.equal(activateCharacterTier(s, 1).ok, true);
  assert.equal(s.player.hp, 36);
  assert.equal(s.player.combat, 1);

  const strikeDef = MARKET_CARDS.find(c => c.id === 'strike');
  s.market.row[0] = { uid: 'mk_st', ...strikeDef };
  s.player.coins = 5;
  assert.equal(buyMarketCard(s, 0, { useTier2Eliminate: true }).ok, true);
  assert.equal(s.player.combat, 3);

  s.player.baseBurnLimit = 3;
  s.player.atium = 1;
  burnAtiumToken(s, 'atium');
  assert.equal(activateCharacterTier(s, 3).ok, true);
  assert.equal(s.player.combat, 6);
  assert.equal(s.player.missionPoints, 3);
});

test('7. Card Chaining, Riot on Atium Ally & Confrontation 4 Atium Win', () => {
  const s = makeReadyGame('kelsier', 'standard_a', 707);
  s.player.baseBurnLimit = 4;
  const crashDef = MARKET_CARDS.find(c => c.id === 'crash');
  const crashCard = { uid: 'c_crash', ...crashDef };
  s.player.hand = [crashCard, { uid: 'c_s1', type: 'action', metal: 'steel', nameZh: '鋼牌', primary: { metal: 'steel', effects: {} } }];
  assert.equal(playCardFromHand(s, 'c_crash', { kind: 'burn_token', metal: 'iron' }).ok, true);
  assert.equal(paySecondaryMetalOnCard(s, 'c_crash', { kind: 'card_as_metal', cardUid: 'c_s1', metal: 'iron' }).ok, true);

  const kandraDef = MARKET_CARDS.find(c => c.id === 'kandra');
  s.player.allies.push({ uid: 'al_k', ...kandraDef, usedPrimaryThisTurn: false, riotedThisTurn: false });
  assert.equal(activateAlly(s, 'al_k').ok, false);
  assert.equal(activateAlly(s, 'al_k', { isRiot: true }).ok, true);
  assert.equal(s.player.missionPoints, 3);

  const confDef = MARKET_CARDS.find(c => c.id === 'confrontation');
  s.player.hand = [{ uid: 'c_conf', ...confDef }];
  s.player.baseBurnLimit = 10;
  s.player.atium = 4;
  assert.equal(playCardFromHand(s, 'c_conf', { kind: 'burn_atium', asMetal: 'atium' }).ok, true);
  assert.equal(paySecondaryMetalOnCard(s, 'c_conf', { kind: 'burn_atium', asMetal: 'atium' }).ok, true);
  assert.equal(paySecondaryMetalOnCard(s, 'c_conf', { kind: 'burn_atium', asMetal: 'atium' }).ok, true);
  assert.equal(paySecondaryMetalOnCard(s, 'c_conf', { kind: 'burn_atium', asMetal: 'atium' }).ok, true);
  assert.equal(s.status, 'victory');
});

test('8. Lord Ruler Edict A->B->C->D, Dominance Track, Healing & Adversary Shields', () => {
  const s = makeReadyGame('vin', 'standard_b', 808);
  s.lordRuler.hp = 20;
  const edict = LORD_RULER_CARDS.find(c => c.id === 'edict_14');
  s.lordRuler.deck.unshift({ ...edict, uid: 'ed_test' });
  drawAndResolveLordRulerCard(s);
  assert.equal(s.lordRuler.dominanceRowIndex, 1);
  assert.equal(s.lordRuler.hp, 48);
  // Resolve any dominance choice queued by Edict 14 before attacking adversary shield
  while (s.pendingChoices.length > 0) resolvePendingChoice(s, { takeDamage: true });

  s.lordRuler.adversaries.push({ uid: 'adv_t', nameZh: '克羅司', subtitleZh: '突襲者', shields: ['X', '4'], brokenShields: [false, false] });
  s.lordRuler.dominanceValue = 2;
  s.player.combat = 6;
  assert.equal(attackAdversaryShield(s, 'adv_t').ok, true);
  assert.equal(attackAdversaryShield(s, 'adv_t').ok, true);
  assert.equal(s.lordRuler.adversaries.length, 0);
});

test('9. HP Cap 40, Defender Ally, Cloud Reaction & Solo Win/Loss Conditions', () => {
  const s = makeReadyGame('vin', 'intro', 909);
  s.player.hp = 38;
  healPlayer(s, 10);
  assert.equal(s.player.hp, 40);

  s.player.allies.push({ uid: 'def1', nameZh: '白鑞打手', defense: 3, ongoing: { defender: true } });
  applyIncomingDamageToPlayer(s, 2, '測試', { skipCloudPrompt: true });
  assert.equal(s.player.hp, 40);
  applyIncomingDamageToPlayer(s, 5, '測試', { skipCloudPrompt: true });
  assert.equal(s.player.allies.length, 0);
  assert.equal(s.player.hp, 38);

  const ccDef = MARKET_CARDS.find(c => c.id === 'coppercloud');
  s.player.hand = [{ uid: 'cc1', ...ccDef }];
  assert.equal(applyIncomingDamageToPlayer(s, 4, '統御主').deferred, true);
  resolvePendingChoice(s, { cardUid: 'cc1' });
  assert.equal(s.player.hp, 37);

  s.player.combat = 48;
  attackLordRuler(s, 48);
  assert.equal(s.status, 'victory');

  const s2 = makeReadyGame('vin', 'intro', 910);
  s2.lordRuler.deck = [];
  drawAndResolveLordRulerCard(s2);
  assert.equal(s2.status, 'defeat');
});

/* ==================== V2 COMPETITIVE MODE & AI TESTS ==================== */

test('10. Competitive 2-4 Player Setup, Official Catch-up Bonuses & Turn Order', () => {
  // 2-Player: 36 HP / 38 HP, no Target
  const g2 = makeCompetitiveGame(1, 'normal', 'vin', 2001);
  assert.equal(g2.players.length, 2);
  assert.equal(g2.players[0].hp, 36);
  assert.equal(g2.players[1].hp, 38);
  assert.equal(g2.targetHolderIndex, null);

  // 4-Player: 36 / 38 / 40 / 40 + 1 Boxing, Target starts on seat 3 (last player)
  const g4 = makeCompetitiveGame(3, 'hard', 'kelsier', 2004);
  assert.equal(g4.players.length, 4);
  assert.equal(g4.players[0].hp, 36);
  assert.equal(g4.players[1].hp, 38);
  assert.equal(g4.players[2].hp, 40);
  assert.equal(g4.players[3].hp, 40);
  assert.equal(g4.players[3].boxings, 1);
  assert.equal(g4.targetHolderIndex, 3);

  // Turn advances clockwise 0 -> 1 -> 2 -> 3 -> 0
  assert.equal(g4.activePlayerIndex, 0);
  endPlayerTurn(g4);
  assert.equal(g4.activePlayerIndex, 1);
  endPlayerTurn(g4);
  assert.equal(g4.activePlayerIndex, 2);
  // Eliminate player 3 -> clockwise skips eliminated seat 3 straight back to seat 0!
  g4.players[3].eliminated = true;
  endPlayerTurn(g4);
  assert.equal(g4.activePlayerIndex, 0);
});

test('11. Competitive 3 Victory Routes (3 Missions / Last Standing / Confrontation 4 Atium)', () => {
  // Route 1: Mission Victory (all 3 missions reached 12/12!)
  const gM = makeCompetitiveGame(1, 'normal', 'marsh', 3001);
  gM.player.missionPoints = 36;
  spendMissionPoints(gM, 0, 12);
  while (gM.pendingChoices.length > 0) resolvePendingChoice(gM, { skip: true });
  spendMissionPoints(gM, 1, 12);
  while (gM.pendingChoices.length > 0) resolvePendingChoice(gM, { skip: true });
  assert.equal(gM.status, 'playing');
  spendMissionPoints(gM, 2, 12);
  assert.equal(gM.status, 'victory');
  assert.equal(gM.winRoute, 'missions');

  // Route 2: Elimination Victory (all opponents reduced to 0 HP!)
  const gE = makeCompetitiveGame(1, 'normal', 'kelsier', 3002);
  gE.players[1].hand = []; // prevent AI cloud block
  gE.player.combat = 40;
  attackCompetitivePlayers(gE, 40);
  assert.equal(gE.players[1].eliminated, true);
  assert.equal(gE.status, 'victory');
  assert.equal(gE.winRoute, 'elimination');

  // Route 3: Confrontation 4 Atium Victory
  const gC = makeCompetitiveGame(2, 'normal', 'shan', 3003);
  const confDef = MARKET_CARDS.find(c => c.id === 'confrontation');
  gC.player.hand = [{ uid: 'cc_win', ...confDef }];
  gC.player.baseBurnLimit = 6;
  gC.player.atium = 4;
  playCardFromHand(gC, 'cc_win', { kind: 'burn_atium', asMetal: 'atium' });
  paySecondaryMetalOnCard(gC, 'cc_win', { kind: 'burn_atium', asMetal: 'atium' });
  paySecondaryMetalOnCard(gC, 'cc_win', { kind: 'burn_atium', asMetal: 'atium' });
  paySecondaryMetalOnCard(gC, 'cc_win', { kind: 'burn_atium', asMetal: 'atium' });
  assert.equal(gC.status, 'victory');
  assert.equal(gC.winRoute, 'confrontation');
});

test('12. Competitive 3-4P Target Standee Mechanics (Target Only, AOE Holder, Pass, 2P Removal)', () => {
  const g3 = makeCompetitiveGame(2, 'normal', 'vin', 4001);
  // Clear opponent hands so no random Cloud blocks skew exact damage math
  g3.players[1].hand = [];
  g3.players[2].hand = [];
  // Seat 2 starts with Target
  assert.equal(g3.targetHolderIndex, 2);

  // Seat 0 does NOT hold Target -> attacks Seat 2 ONLY
  const info0 = getCompetitiveAttackTargets(g3);
  assert.equal(info0.mode, 'target_only');
  assert.equal(info0.targets[0].id, 'p2');
  g3.player.combat = 5;
  attackCompetitivePlayers(g3, 5);
  assert.equal(g3.players[2].hp, 35);
  assert.equal(g3.players[1].hp, 38); // Untouched!
  assert.equal(g3.targetDamagedThisTurn, true);

  // Pass Target from Seat 2 to Seat 0!
  assert.equal(passTargetToPlayer(g3, 0).ok, true);
  assert.equal(g3.targetHolderIndex, 0);

  // Now Seat 0 HOLDS Target -> deals FULL remaining combat to BOTH Seat 1 and Seat 2 simultaneously!
  const infoAoe = getCompetitiveAttackTargets(g3);
  assert.equal(infoAoe.mode, 'aoe_holder');
  g3.player.combat = 6;
  attackCompetitivePlayers(g3, 6);
  assert.equal(g3.players[1].hp, 32); // 38 - 6
  assert.equal(g3.players[2].hp, 29); // 35 - 6

  // Eliminate Seat 2 -> only 2 living players remain, so Target is removed!
  g3.player.combat = 30;
  attackCompetitivePlayers(g3, 30);
  assert.equal(g3.players[2].eliminated, true);
  assert.equal(g3.targetHolderIndex, null);
});

test('13. Competitive Ally Combat (Defender priority) & Off-Turn SENSE Reaction', () => {
  const g = makeCompetitiveGame(1, 'normal', 'vin', 5001);
  // Give AI Seat 1 a Defender (defense 3) and a non-Defender (defense 2)
  g.players[1].allies.push(
    { uid: 'opp_def', nameZh: '白鑞打手', defense: 3, ongoing: { defender: true } },
    { uid: 'opp_non', nameZh: '扒手', defense: 2 }
  );
  g.player.combat = 5;

  // Cannot attack non-Defender while Defender is alive!
  assert.equal(canAttackOpponentAlly(g, 1, 'opp_non').ok, false);
  assert.equal(attackOpponentAlly(g, 1, 'opp_def').ok, true);
  assert.equal(g.player.combat, 2);
  assert.equal(attackOpponentAlly(g, 1, 'opp_non').ok, true);
  assert.equal(g.players[1].allies.length, 0);

  // Off-turn SENSE 2 blocks 2 mission points on Seat 0!
  const eavesDef = MARKET_CARDS.find(c => c.id === 'eavesdrop');
  g.players[1].hand.push({ uid: 'ev_s', ...eavesDef });
  assert.equal(playOffTurnSense(g, 1, 'ev_s', 0).ok, true);
  g.player.missionPoints = 3;
  spendMissionPoints(g, 0, 3);
  assert.equal(g.missions[0].progressByPlayer.p0, 1); // 3 - 2 Sense = 1!
});

test('14. AI Hidden Information Isolation & Full Multi-Turn Simulation (Easy / Normal / Hard)', () => {
  const g = makeCompetitiveGame(3, 'hard', 'vin', 6001);
  // Verify buildAiPublicView NEVER exposes human hand cards or deck contents
  const pubView = buildAiPublicView(g, 1);
  const humanPub = pubView.opponents.find(o => o.id === 'p0');
  assert.equal(humanPub.handCount, g.players[0].hand.length);
  assert.equal(humanPub.hand, undefined);
  assert.equal(humanPub.deck, undefined);

  // Simulate 3 full rounds of 1v3 Hard AI without stalling or crashing!
  for (let round = 0; round < 3 && g.status === 'playing'; round++) {
    // Human ends turn
    assert.equal(g.activePlayerIndex, 0);
    // Clear human hand so Cloud modal won't pause headless test
    g.players[0].hand = g.players[0].hand.filter(c => !c.offTurn?.cloud);
    endPlayerTurn(g);
    let safety = 0;
    while (g.status === 'playing' && !g.players[g.activePlayerIndex].isHuman && safety < 10) {
      safety += 1;
      const res = runAiTurn(g);
      assert.equal(res.ok, true);
      assert.ok(Array.isArray(res.steps));
      // If any choice was paused for human (e.g. target pass), resolve cleanly
      while (g.pendingChoices.length > 0) {
        resolvePendingChoice(g, {});
      }
    }
  }
  assert.ok(g.turn >= 2);
});

test('15. Mode Save Isolation, V1 Save Migration, V1->V2 Font Migration & Live Hints', () => {
  // Independent save keys per mode
  const keys = new Set(['solo', 'duel_1v1', 'duel_1v2', 'duel_1v3'].map(getSaveKeyForMode));
  assert.equal(keys.size, 4);

  // V1 -> V2 Font migration
  assert.equal(migrateFontScale('sm'), 'standard');
  assert.equal(migrateFontScale('md'), 'large');
  assert.equal(migrateFontScale('lg'), 'xlarge');
  assert.equal(migrateFontScale('xxlarge'), 'xxlarge');

  // V1 Solo save migration preserves state cleanly
  const v1Mock = createInitialSoloState({ characterId: 'kelsier', difficultyId: 'intro', seed: 99 });
  v1Mock.schemaVersion = 1;
  delete v1Mock.players;
  const migrated = migrateSavedState(JSON.parse(JSON.stringify(v1Mock)));
  assert.equal(migrated.schemaVersion, 2);
  assert.equal(migrated.players.length, 1);
  assert.equal(migrated.player.characterId, 'kelsier');

  // Contextual hints generated from live rules engine
  const s = makeReadyGame('vin', 'standard_a', 7001);
  const { hints } = getContextualHints(s);
  assert.ok(hints.length > 0);
  assert.equal(getLegalActionsSnapshot(s).canEndTurn, true);
});
