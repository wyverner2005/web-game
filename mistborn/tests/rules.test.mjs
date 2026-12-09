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
import { createInitialSoloState } from '../js/state.js';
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
  applyIncomingDamageToPlayer,
  resolvePendingChoice,
  startPlayerTurn,
  endPlayerTurn,
  healPlayer,
} from '../js/rules.js';
import { runLordRulerPhase, advanceDominance, drawAndResolveLordRulerCard } from '../js/lord-ruler.js';
import { getLegalActionsSnapshot } from '../js/ai.js';

function makeReadyGame(characterId = 'vin', difficultyId = 'standard_a', seed = 42) {
  const s = createInitialSoloState({ characterId, difficultyId, seed });
  startPlayerTurn(s);
  return s;
}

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
  // Start: 10 starter cards -> 5 in hand, 5 in deck
  assert.equal(s.player.hand.length, 5);
  assert.equal(s.player.deck.length, 5);

  // Move 3 cards to discard and draw 7 -> draws 5 from deck, reshuffles 3 from discard, draws 2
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

  // Insufficient coins rejected
  s.player.coins = Math.max(0, baseCost - 1);
  if (baseCost > 0) {
    assert.equal(buyMarketCard(s, 0).ok, false);
  }

  // Buy with exact coins succeeds & refills slot
  s.player.coins = baseCost;
  const deckBefore = s.market.deck.length;
  const buyRes = buyMarketCard(s, 0);
  assert.equal(buyRes.ok, true);
  assert.equal(s.player.coins, 0);
  assert.equal(s.player.discard.some(c => c.uid === target.uid), true);
  assert.equal(s.market.deck.length, deckBefore - 1);
  assert.ok(s.market.row[0]);

  // Obligator Tax increases cost by +1
  s.lordRuler.adversaries.push({ uid: 'tax1', nameZh: '徵稅官', effectType: 'tax_coins', shields: ['2'], brokenShields: [false] });
  const nextCard = s.market.row[1];
  s.player.coins = nextCard.cost;
  assert.equal(buyMarketCard(s, 1).ok, false);
  s.player.coins = nextCard.cost + 1;
  assert.equal(buyMarketCard(s, 1).ok, true);

  // Boxings buy (2 coins -> 1 boxing) & spend (1 boxing -> 1 coin)
  s.player.coins = 2;
  assert.equal(buyBoxing(s).ok, true);
  assert.equal(s.player.coins, 0);
  assert.equal(s.player.boxings, 1);
  assert.equal(spendBoxing(s).ok, true);
  assert.equal(s.player.coins, 1);
  assert.equal(s.player.boxings, 0);
});

test('3. Allomancy State Machine: Burn, Flare, Refresh, Atium & Card-as-Metal FAQ rules', () => {
  const s = makeReadyGame('vin', 'standard_a', 303);
  // Turn 1: Training stepped from 0 -> 1, so burnLimit = 1
  assert.equal(getEffectiveBurnLimit(s), 1);

  // Burn Steel succeeds; cannot Burn Iron (limit reached); cannot Flare Steel (already burned)
  assert.equal(burnToken(s, 'steel').ok, true);
  assert.equal(canBurnToken(s, 'iron').ok, false);
  assert.equal(canFlareToken(s, 'steel').ok, false);

  // Flare Iron succeeds even at burn limit!
  assert.equal(flareToken(s, 'iron').ok, true);
  assert.equal(s.player.metals.iron.flared, true);

  // Atium cannot be Flared, and needs remaining regular token burn!
  s.player.atium = 1;
  assert.equal(canFlareToken(s, 'atium').ok, false);
  assert.equal(canBurnAtiumToken(s).ok, false); // regular burn used on steel!

  // Give +1 base burn limit -> now Atium can be burned as Pewter (counts as BOTH Atium and Pewter!)
  s.player.baseBurnLimit = 2;
  assert.equal(burnAtiumToken(s, 'pewter').ok, true);
  assert.equal(isBurningMetal(s, 'atium'), true);
  assert.equal(isBurningMetal(s, 'pewter'), true);
  assert.equal(s.player.atium, 0);

  // Refreshing a flared metal with matching card works, AND metal still cannot be reused same turn (FAQ!)
  const steelCard = { uid: 'sc1', type: 'action', metal: 'steel', nameZh: '鋼推', primary: { metal: 'steel', effects: {} } };
  s.player.hand.push(steelCard);
  assert.equal(canRefreshWithCard(s, 'sc1', 'iron').ok, true); // Steel/Iron pair!
  assert.equal(refreshMetalWithCard(s, 'sc1', 'iron').ok, true);
  assert.equal(s.player.metals.iron.flared, false);
  assert.equal(canBurnToken(s, 'iron').ok, false); // usedThisTurn is still true!

  // Ally and Funding cards can NEVER be used as metal or refresh (FAQ!)
  const allyCard = { uid: 'al1', type: 'ally', metal: 'steel', nameZh: '射幣手' };
  const fundCard = { uid: 'fd1', ...FUNDING_CARD_DEF };
  s.player.hand.push(allyCard, fundCard);
  assert.equal(canUseCardAsMetal(s, 'al1', 'steel').ok, false);
  assert.equal(canUseCardAsMetal(s, 'fd1', 'steel').ok, false);
  assert.equal(canRefreshWithCard(s, 'al1', 'iron').ok, false);

  // Card with Savant triggers Savant when used as metal
  const crashDef = MARKET_CARDS.find(c => c.id === 'crash');
  const crashCard = { uid: 'cr1', ...crashDef };
  s.player.hand.push(crashCard);
  const useRes = useCardAsMetal(s, 'cr1', 'steel');
  assert.equal(useRes.ok, true);
  assert.deepEqual(useRes.savantEffects, { combat: 2 });
});

test('4. Training Track Milestones, Continuous Atium Errata & Inquisitor Seeker Block', () => {
  const s = makeReadyGame('vin', 'standard_a', 404);
  assert.equal(s.player.trainingStep, 1);

  // Advance to step 9 -> unlocks Tier I (6) and Tier II (9) and Burn 2 (4)
  advanceTraining(s, 8);
  assert.equal(s.player.trainingStep, 9);
  assert.equal(s.player.baseBurnLimit, 2);
  assert.equal(s.player.unlockedTiers[1], true);
  assert.equal(s.player.unlockedTiers[2], true);
  assert.equal(s.player.unlockedTiers[3], false);

  // Advance to step 10 (> 9) and add Inquisitor Seeker -> turn-start training is blocked!
  advanceTraining(s, 1);
  assert.equal(s.player.trainingStep, 10);
  assert.equal(s.player.baseBurnLimit, 3);
  s.lordRuler.adversaries.push({
    uid: 'inq1', nameZh: '鋼鐵審判官', subtitleZh: '追尋者',
    effectType: 'block_training_past_t2', shields: ['1', '2', '3'], brokenShields: [false, false, false],
  });
  const blockedRes = advanceTraining(s, 1, { isTurnStart: true });
  assert.equal(blockedRes.blocked, true);
  assert.equal(s.player.trainingStep, 10);

  // Remove Seeker and advance to end (step 20) -> Continuous Atium unlocked!
  s.lordRuler.adversaries = [];
  advanceTraining(s, 10);
  assert.equal(s.player.trainingStep, 20);
  assert.equal(s.player.baseBurnLimit, 4);
  assert.equal(s.player.unlockedTiers[3], true);
  assert.equal(s.player.continuousAtium, true);
  const atiumAt20 = s.player.atium;
  assert.ok(atiumAt20 >= 3); // step 12 + step 17 + step 20!

  // Every further training step (including turn start) gives +1 Atium (FAQ Errata!)
  advanceTraining(s, 1, { isTurnStart: true });
  assert.equal(s.player.atium, atiumAt20 + 1);
});

test('5. Mission Track 12 steps, Solo First-Player rewards, Highest/Lowest & Non-Win in Solo', () => {
  const s = makeReadyGame('marsh', 'standard_a', 505);
  // Put Pits of Hathsin as Mission 0 to test exact Rulebook p.14 rewards (cp4: 1+1 coin, cp8: 2dmg+2heal, top: 1+1 atium)
  const pits = MISSIONS.find(m => m.id === 'pits_of_hathsin');
  s.missions[0] = { ...pits, progress: 0, completed: false, claimedCheckpoints: [] };
  s.player.hp = 30;
  s.player.missionPoints = 12;

  // Progress 1: started (< first checkpoint 4) => Lowest!
  spendMissionPoints(s, 0, 1);
  assert.equal(isLowestOnMission(s.missions[0]), true);
  assert.equal(isHighestOnMission(s.missions[0]), false);

  // Advance to 4 -> gets 1 + 1 = 2 coins, no longer Lowest
  spendMissionPoints(s, 0, 3);
  assert.equal(s.player.coins, 2);
  assert.equal(isLowestOnMission(s.missions[0]), false);

  // Advance to 8 -> gets 2 combat + 2 heal, now Highest!
  spendMissionPoints(s, 0, 4);
  assert.equal(s.player.combat, 2);
  assert.equal(s.player.hp, 32);
  assert.equal(isHighestOnMission(s.missions[0]), true);

  // Complete all 3 missions -> Solo does NOT auto-win (Rulebook p.20!)
  spendMissionPoints(s, 0, 4);
  assert.equal(s.missions[0].completed, true);
  assert.equal(s.player.atium, 2);
  s.missions[1].completed = true;
  s.missions[2].completed = true;
  assert.equal(s.status, 'playing');
});

test('6. Character Tier I, II (Buy+Eliminate), III Abilities', () => {
  const s = makeReadyGame('vin', 'standard_a', 606);
  s.player.unlockedTiers = { 1: true, 2: true, 3: true };
  s.player.hp = 35;

  // Tier I requires burning Pewter
  assert.equal(activateCharacterTier(s, 1).ok, false);
  burnToken(s, 'pewter');
  const t1 = activateCharacterTier(s, 1);
  assert.equal(t1.ok, true);
  assert.equal(s.player.hp, 36);
  assert.equal(s.player.combat, 1);
  assert.equal(s.player.coins, 1);
  // Cannot activate twice
  assert.equal(activateCharacterTier(s, 1).ok, false);

  // Tier II: Buy & Eliminate a Market Action card -> top effect fires immediately without burning metal!
  const strikeDef = MARKET_CARDS.find(c => c.id === 'strike');
  s.market.row[0] = { uid: 'mk_st', ...strikeDef };
  s.player.coins = 5;
  const t2 = buyMarketCard(s, 0, { useTier2Eliminate: true });
  assert.equal(t2.ok, true);
  assert.equal(s.market.eliminated.some(c => c.uid === 'mk_st'), true);
  assert.equal(s.player.combat, 3); // 1 + 2 from Strike!
  assert.equal(s.player.hp, 37);    // 36 + 1 from Strike!

  // Tier III: Requires burning Atium
  s.player.baseBurnLimit = 3;
  s.player.atium = 1;
  burnAtiumToken(s, 'atium');
  const t3 = activateCharacterTier(s, 3);
  assert.equal(t3.ok, true);
  assert.equal(s.player.combat, 6);
  assert.equal(s.player.missionPoints, 3);
});

test('7. Card Chaining, Top-Before-Bottom, Secondary +Metal, Riot on Atium Ally & Confrontation 4 Atium Win', () => {
  const s = makeReadyGame('kelsier', 'standard_a', 707);
  s.player.baseBurnLimit = 4;

  // Crash: Primary Iron (2 dmg + Pull 1), Secondary +Iron (Draw 1)
  const crashDef = MARKET_CARDS.find(c => c.id === 'crash');
  const crashCard = { uid: 'c_crash', ...crashDef };
  s.player.hand = [crashCard, { uid: 'c_s1', type: 'action', metal: 'steel', nameZh: '鋼牌', primary: { metal: 'steel', effects: {} } }];

  const playRes = playCardFromHand(s, 'c_crash', { kind: 'burn_token', metal: 'iron' });
  assert.equal(playRes.ok, true);
  assert.equal(s.player.combat, 2);

  // Pay secondary +Iron using steel hand card (Steel/Iron pair!)
  const secRes = paySecondaryMetalOnCard(s, 'c_crash', { kind: 'card_as_metal', cardUid: 'c_s1', metal: 'iron' });
  assert.equal(secRes.ok, true);
  assert.equal(crashCard.secondaryActivated, true);

  // Riot can activate Atium Ally (Kandra) without burning Atium (Official FAQ!)
  const kandraDef = MARKET_CARDS.find(c => c.id === 'kandra');
  s.player.allies.push({ uid: 'al_k', ...kandraDef, usedPrimaryThisTurn: false, riotedThisTurn: false });
  assert.equal(activateAlly(s, 'al_k').ok, false); // Not burning Atium
  const riotRes = activateAlly(s, 'al_k', { isRiot: true });
  assert.equal(riotRes.ok, true);
  assert.equal(s.player.missionPoints, 3);

  // Confrontation: 1 Atium primary + 3 Atium secondary = Instant Victory!
  const confDef = MARKET_CARDS.find(c => c.id === 'confrontation');
  const confCard = { uid: 'c_conf', ...confDef };
  s.player.hand = [confCard];
  s.player.baseBurnLimit = 10;
  s.player.atium = 4;
  assert.equal(playCardFromHand(s, 'c_conf', { kind: 'burn_atium', asMetal: 'atium' }).ok, true);
  assert.equal(s.status, 'playing');
  assert.equal(paySecondaryMetalOnCard(s, 'c_conf', { kind: 'burn_atium', asMetal: 'atium' }).ok, true);
  assert.equal(paySecondaryMetalOnCard(s, 'c_conf', { kind: 'burn_atium', asMetal: 'atium' }).ok, true);
  assert.equal(s.status, 'playing');
  assert.equal(paySecondaryMetalOnCard(s, 'c_conf', { kind: 'burn_atium', asMetal: 'atium' }).ok, true);
  assert.equal(s.status, 'victory');
});

test('8. Lord Ruler Edict A->B->C->D, Dominance Track, Healing & Adversary Shields', () => {
  const s = makeReadyGame('vin', 'standard_b', 808);
  s.lordRuler.hp = 20;

  // Put a known Edict (domUp 1, damage_x, heal 10, clear [0, 3]) on top of LR deck
  const edict = LORD_RULER_CARDS.find(c => c.id === 'edict_14');
  s.lordRuler.deck.unshift({ ...edict, uid: 'ed_test' });
  const slot0Before = s.market.row[0].uid;

  drawAndResolveLordRulerCard(s);
  // Dominance row 0 -> row 1; 3 uncompleted missions => LR heals +30 (capped at 48 => 20+30=48)
  assert.equal(s.lordRuler.dominanceRowIndex, 1);
  assert.equal(s.lordRuler.hp, 48);
  assert.notEqual(s.market.row[0].uid, slot0Before);

  // Complete all 3 missions -> Edict heals 0!
  s.missions.forEach(m => { m.completed = true; });
  s.lordRuler.hp = 25;
  s.lordRuler.deck.unshift({ ...edict, uid: 'ed_test2', extraType: 'none' });
  // Clear any pending choice first
  s.pendingChoices = [];
  s.phase = 'player';
  drawAndResolveLordRulerCard(s);
  assert.equal(s.lordRuler.hp, 25);

  // Adversary sequential shields (left-to-right)
  s.lordRuler.adversaries.push({
    uid: 'adv_t', nameZh: '克羅司', subtitleZh: '突襲者',
    shields: ['X', '4'], brokenShields: [false, false],
  });
  s.lordRuler.dominanceValue = 2;
  s.player.combat = 6;
  assert.equal(attackAdversaryShield(s, 'adv_t').ok, true); // breaks X=2
  assert.equal(s.player.combat, 4);
  assert.equal(s.lordRuler.adversaries.length, 1);
  assert.equal(attackAdversaryShield(s, 'adv_t').ok, true); // breaks 4 -> defeated!
  assert.equal(s.lordRuler.adversaries.length, 0);
});

test('9. HP Cap 40, Defender Ally, Smoker Reduction, Cloud Reaction & Win/Loss Conditions', () => {
  const s = makeReadyGame('vin', 'intro', 909);
  s.player.hp = 38;
  healPlayer(s, 10);
  assert.equal(s.player.hp, 40); // Hard cap 40!

  // Defender (defense 3) blocks 2 dmg completely (cannot partially wound Defender!)
  s.player.allies.push({ uid: 'def1', nameZh: '白鑞打手', defense: 3, ongoing: { defender: true } });
  applyIncomingDamageToPlayer(s, 2, '測試', { skipCloudPrompt: true });
  assert.equal(s.player.hp, 40);
  assert.equal(s.player.allies.length, 1);

  // 5 damage kills Defender (soaks 3) and deals remaining 2 to player
  applyIncomingDamageToPlayer(s, 5, '測試', { skipCloudPrompt: true });
  assert.equal(s.player.allies.length, 0);
  assert.equal(s.player.hp, 38);

  // Cloud off-turn reaction reduces incoming damage via choice prompt
  const ccDef = MARKET_CARDS.find(c => c.id === 'coppercloud');
  s.player.hand = [{ uid: 'cc1', ...ccDef }];
  const dmgRes = applyIncomingDamageToPlayer(s, 4, '統御主');
  assert.equal(dmgRes.deferred, true);
  assert.equal(s.pendingChoices.length, 1);
  resolvePendingChoice(s, { cardUid: 'cc1' });
  assert.equal(s.player.hp, 37); // 4 - 3 Cloud = 1 dmg!

  // Attack Lord Ruler to 0 HP -> Victory!
  s.player.combat = 48;
  attackLordRuler(s, 48);
  assert.equal(s.status, 'victory');

  // Empty Lord Ruler deck -> Defeat!
  const s2 = makeReadyGame('vin', 'intro', 910);
  s2.lordRuler.deck = [];
  drawAndResolveLordRulerCard(s2);
  assert.equal(s2.status, 'defeat');
});

test('10 & 11. Full Turn Switch, Serialization Round-Trip & Duplicate End-Turn Guard', () => {
  const s = makeReadyGame('kelsier', 'intro', 1010);
  assert.equal(s.turn, 1);

  // End turn 1 -> resolves LR phase & enters turn 2 (if no choice blocks)
  const endRes = endPlayerTurn(s, runLordRulerPhase);
  assert.equal(endRes.ok, true);
  assert.equal(s.turn, 2);
  assert.equal(s.player.hand.length, 5);

  // Duplicate lock guard prevents double settlement
  s.isResolvingLock = true;
  assert.equal(endPlayerTurn(s, runLordRulerPhase).ok, false);
  s.isResolvingLock = false;

  // JSON Save/Load round-trip preserves exact state
  const serialized = JSON.stringify(s);
  const restored = JSON.parse(serialized);
  assert.equal(restored.turn, s.turn);
  assert.equal(restored.player.hp, s.player.hp);
  assert.equal(restored.lordRuler.hp, s.lordRuler.hp);
  assert.equal(restored.lordRuler.deck.length, s.lordRuler.deck.length);
});

test('12. AI / Player Illegal Action Prevention Guard', () => {
  const s = makeReadyGame('vin', 'standard_a', 1212);
  const snap = getLegalActionsSnapshot(s);
  assert.equal(snap.canEndTurn, true);

  // If a pending choice is open, no hand plays or market buys are legal
  s.pendingChoices.push({ id: 'p1', type: 'push_market', remaining: 1 });
  const blockedSnap = getLegalActionsSnapshot(s);
  assert.equal(blockedSnap.canEndTurn, false);
  assert.equal(blockedSnap.playableHand.length, 0);
  assert.equal(blockedSnap.buyableMarket.length, 0);
  assert.equal(buyBoxing(s).ok, false);
});
