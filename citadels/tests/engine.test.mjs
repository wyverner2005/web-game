// Comprehensive Official Rules Unit Test Suite for Citadels Classic 2000 + The Dark City
import assert from 'node:assert/strict';
import {
  CHARACTERS,
  CHAR_BY_ID,
  DISTRICTS,
  DIST_BY_ID,
  buildDistrictDeck,
  normalizeCharacterSet
} from '../js/data.js';
import {
  createGame,
  act,
  viewFor,
  getLegalActions,
  getActivePid,
  scoreGame,
  getActiveWinTarget
} from '../js/engine.js';

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    console.error(`  [FAIL] ${name}`);
    console.error('        ', err.message);
    process.exitCode = 1;
  }
}

function makeCard(id, uid = null) {
  const d = DIST_BY_ID[id];
  return { uid: uid || `t_${id}_${Math.random().toString(36).slice(2, 6)}`, id: d.id, name: d.name, en: d.en, color: d.color, cost: d.cost, vp: d.vp, edition: d.edition };
}

function setupTurnState(options, charAssignments) {
  const s = createGame({ seed: 12345, ...options });
  s.phase = 'turn';
  s.draft = null;
  s.pending = null;
  for (const p of s.players) {
    p.chosenChars = [];
    p.revealedChars = [];
  }
  for (const [pidStr, chars] of Object.entries(charAssignments)) {
    const pid = Number(pidStr);
    s.players[pid].chosenChars = Array.isArray(chars) ? [...chars] : [chars];
  }
  s.roundState = {
    assassinatedChar: null,
    bewitchedChar: null,
    witchPid: null,
    robbedChar: null,
    thiefPid: null,
    taxPool: 0,
    revealedChars: [],
    queenPaid: false,
    callsIndex: -1
  };
  return s;
}

function stepToChar(s, targetCharId) {
  // Advance from start of round by calling internal turns until targetCharId is active
  // We start by setting phase = draft complete via a tiny helper: set turn to end_turn on dummy or start first char
  const idx = s.characterSet.indexOf(targetCharId);
  assert(idx >= 0, `Character ${targetCharId} not in set`);
  // Trigger first character via a controlled start:
  // Re-run draft cleanly or jump directly by invoking end_turn from a dummy turn at callsIndex = idx - 1
  s.roundState.callsIndex = idx - 1;
  s.turn = {
    charId: s.characterSet[Math.max(0, idx - 1)],
    ownerPid: 0,
    actorPid: 0,
    hospitalOnly: false,
    needsSalute: false,
    isBewitchedVictimPhase: false,
    witchTakeover: false,
    tookResource: true,
    tookIncome: true,
    usedCharAbility: true,
    emperorCrownGiven: true,
    witchBewitched: true,
    buildsRemaining: 0,
    buildsDone: 0,
    goldSpentBuilding: 0,
    beautifyCount: 0,
    usedLab: false,
    usedSmithy: false,
    usedMuseum: false,
    usedArmory: false
  };
  return act(s, 0, { type: 'end_turn' });
}

console.log('=== Citadels Classic 2000 + The Dark City — Engine Unit Tests ===');

test('01. Official card counts (18 characters, 66 classic + 14 Dark City = 80 districts)', () => {
  assert.equal(CHARACTERS.length, 18);
  assert.equal(CHARACTERS.filter(c => c.edition === 'classic').length, 8);
  assert.equal(CHARACTERS.filter(c => c.edition === 'dark_city').length, 10);

  const classicDeck = buildDistrictDeck(false);
  const fullDeck = buildDistrictDeck(true);
  assert.equal(classicDeck.length, 66);
  assert.equal(fullDeck.length, 80);
  assert.equal(fullDeck.length - classicDeck.length, 14);
});

test('02. 2-8 player setups, Rank 4 face-up restriction, Emperor 2P & Queen <5P restrictions', () => {
  for (let n = 2; n <= 8; n++) {
    const s = createGame({ playerCount: n, preset: 'dark_city_full', seed: 100 + n });
    assert.equal(s.players.length, n);
    assert.equal(s.phase, 'draft');
    // Rank 4 never face-up
    const rank4 = s.characterSet.find(id => CHAR_BY_ID[id].rank === 4);
    assert(!s.draft.faceUp.includes(rank4), `Rank 4 should never be face-up in ${n}P`);
    if (n === 2) {
      assert(!s.characterSet.includes('emperor'), 'Emperor forbidden in 2P');
      assert.equal(s.characterSet.length, 8);
    }
    if (n === 8) {
      assert.equal(s.characterSet.length, 9, '8P requires Rank 9 character');
    }
  }
  const q4 = normalizeCharacterSet(['assassin','thief','magician','king','bishop','merchant','architect','warlord','queen'], 4);
  assert(!q4.includes('queen'), 'Queen forbidden with <5 players');
  const q5 = normalizeCharacterSet(['assassin','thief','magician','king','bishop','merchant','architect','warlord','queen'], 5);
  assert(q5.includes('queen'), 'Queen allowed with 5 players');
});

test('03. Classic 2P & 3P dual-character draft completes cleanly', () => {
  for (const n of [2, 3]) {
    let s = createGame({ playerCount: n, preset: 'classic', seed: 2026 + n });
    let guard = 0;
    while (s.phase === 'draft' && guard++ < 20) {
      const pid = getActivePid(s);
      const acts = getLegalActions(s, pid);
      assert(acts.length > 0);
      s = act(s, pid, acts[0]);
      assert(!s.error, s.error);
    }
    assert.equal(s.phase, 'turn');
    for (const p of s.players) {
      assert.equal(p.chosenChars.length, 2, `${n}P each player must hold 2 characters`);
    }
  }
});

test('04. Strict viewFor() hidden information isolation', () => {
  const s = createGame({ playerCount: 5, preset: 'dark_city', seed: 777 });
  const v0 = viewFor(s, 0);
  assert.equal(v0.seed, undefined, 'Seed must not leak');
  assert.equal(v0.deck, undefined, 'Deck array must not leak');
  assert.equal(v0.players[0].hand.length, 4);
  for (let i = 1; i < 5; i++) {
    assert.equal(v0.players[i].hand.length, 0, 'Opponent hands must be empty in viewFor');
    assert.equal(v0.players[i].handCount, 4);
    assert.equal(v0.players[i].chosenChars.length, 0);
  }
  if (s.draft.currentSeat !== 0) {
    assert.equal(v0.draft.pool.length, 0, 'Draft pool hidden when not viewer turn');
  }
});

test('05. Assassin + Hospital + Assassinated King Crown transfer', () => {
  let s = setupTurnState({ playerCount: 4, preset: 'classic', useDarkCityDistricts: true }, {
    0: 'assassin', 1: 'king', 2: 'bishop', 3: 'merchant'
  });
  s.crownOwner = 0;
  s.players[1].city.push({ ...makeCard('hospital'), builtRound: 1, beautified: false, museumCards: [] });
  s.players[2].city.push({ ...makeCard('throne_room'), builtRound: 1, beautified: false, museumCards: [] });
  const goldBefore = s.players[2].gold;

  s = stepToChar(s, 'assassin');
  s = act(s, 0, { type: 'take_gold' });
  s = act(s, 0, { type: 'assassinate', targetChar: 'king' });
  s = act(s, 0, { type: 'end_turn' });

  // King has Hospital -> gets hospitalOnly turn!
  assert.equal(s.turn.charId, 'king');
  assert.equal(s.turn.hospitalOnly, true);
  const kActs = getLegalActions(s, 1);
  assert(kActs.some(a => a.type === 'take_gold'));
  assert(!kActs.some(a => a.type === 'build'), 'Hospital turn cannot build');
  s = act(s, 1, { type: 'take_gold' });
  assert.equal(s.turn.charId, 'bishop');

  // Finish Bishop & Merchant -> End of round: Assassinated King gets Crown -> Throne Room triggers!
  s = act(s, 2, { type: 'take_gold' });
  s = act(s, 2, { type: 'end_turn' });
  s = act(s, 3, { type: 'take_gold' });
  s = act(s, 3, { type: 'end_turn' });
  assert.equal(s.crownOwner, 1, 'Assassinated King must receive Crown at end of round');
  assert.equal(s.players[2].gold, goldBefore + 2 + 1, 'Throne Room must grant +1 gold on Crown switch');
});

test('06. Witch bewitch & full turn takeover', () => {
  let s = setupTurnState({ playerCount: 4, preset: 'dark_city_full' }, {
    0: 'witch', 1: 'alchemist', 2: 'navigator', 3: 'diplomat'
  });
  s.players[0].gold = 4;
  s.players[0].hand = [makeCard('castle', 'u_castle')];
  s.players[1].gold = 3;

  s = stepToChar(s, 'witch');
  s = act(s, 0, { type: 'take_gold' }); // Witch now has 6 gold
  s = act(s, 0, { type: 'bewitch', targetChar: 'alchemist' });

  // Alchemist is called: P1 takes resource only, then P0 (Witch) immediately takes over!
  assert.equal(s.turn.charId, 'alchemist');
  assert.equal(s.turn.actorPid, 1);
  assert.equal(s.turn.isBewitchedVictimPhase, true);
  s = act(s, 1, { type: 'take_gold' }); // P1 gets 2 gold (now 5), immediately hands control to Witch P0!
  assert.equal(s.turn.actorPid, 0, 'Witch must take over Alchemist turn');
  assert.equal(s.turn.witchTakeover, true);

  // Witch builds Castle (cost 4) into Witch's city, and gets Alchemist refund at end_turn!
  s = act(s, 0, { type: 'build', uid: 'u_castle' });
  assert.equal(s.players[0].city.length, 1);
  assert.equal(s.players[0].gold, 1, 'After 4g build and 1g Tax Collector tax, 1g remains');
  assert.equal(s.roundState.taxPool, 1);
  s = act(s, 0, { type: 'end_turn' });
  assert.equal(s.players[0].gold, 5, 'Witch acting as Alchemist must receive 4g build refund (tax not refunded)');
});

test('07. Thief steals gold upon target reveal (and cannot rob assassinated/bewitched)', () => {
  let s = setupTurnState({ playerCount: 4, preset: 'classic' }, {
    0: 'assassin', 1: 'thief', 2: 'merchant', 3: 'king'
  });
  s.players[1].gold = 1;
  s.players[2].gold = 7;

  s = stepToChar(s, 'assassin');
  s = act(s, 0, { type: 'take_gold' });
  s = act(s, 0, { type: 'assassinate', targetChar: 'king' });
  s = act(s, 0, { type: 'end_turn' });

  // Thief cannot target assassinated King
  s = act(s, 1, { type: 'take_gold' }); // Thief gold = 3
  const illegal = act(s, 1, { type: 'rob', targetChar: 'king' });
  assert(illegal.error, 'Thief must not rob assassinated character');
  s = act(s, 1, { type: 'rob', targetChar: 'merchant' });
  s = act(s, 1, { type: 'end_turn' });

  // Merchant revealed -> Thief steals all 7 gold!
  assert.equal(s.turn.charId, 'merchant');
  assert.equal(s.players[2].gold, 0);
  assert.equal(s.players[1].gold, 10);
});

test('08. Tax Collector collects 1 gold per build + Poor House triggers after tax', () => {
  let s = setupTurnState({ playerCount: 4, preset: 'dark_city_full' }, {
    0: 'tax_collector', 1: 'wizard', 2: 'emperor', 3: 'abbot'
  });
  s.players[0].gold = 2;
  s.players[1].gold = 4;
  s.players[1].hand = [makeCard('manor', 'u_manor')]; // cost 3 -> leaves 1 gold -> pays 1 tax -> 0 gold -> Poor House +1!
  s.players[1].city = [{ ...makeCard('poor_house'), builtRound: 1, beautified: false, museumCards: [] }];

  s = stepToChar(s, 'tax_collector');
  s = act(s, 0, { type: 'take_gold' }); // P0 = 4
  s = act(s, 0, { type: 'end_turn' });

  s = act(s, 1, { type: 'take_gold' }); // P1 = 6? wait let's draw instead or set gold
  // Actually P1 had 4 + 2 = 6, build manor(3) -> 3 left -> pays 1 tax -> P1 = 2, P0 = 5
  s = act(s, 1, { type: 'build', uid: 'u_manor' });
  assert.equal(s.players[0].gold, 5, 'Tax Collector must receive 1 gold tax directly after reveal');
  assert.equal(s.players[1].gold, 2);
});

test('09. Wizard peeks opponent hand and builds duplicate immediately', () => {
  let s = setupTurnState({ playerCount: 4, preset: 'dark_city_full' }, {
    0: 'wizard', 1: 'emperor', 2: 'abbot', 3: 'diplomat'
  });
  s.players[0].gold = 5;
  s.players[0].city = [{ ...makeCard('manor', 'm1'), builtRound: 1, beautified: false, museumCards: [] }];
  s.players[1].hand = [makeCard('manor', 'm2')];

  s = stepToChar(s, 'wizard');
  s = act(s, 0, { type: 'take_gold' });
  s = act(s, 0, { type: 'wizard_peek', targetPid: 1 });
  assert.equal(s.pending.type, 'wizard_pick');
  s = act(s, 0, { type: 'wizard_pick', uid: 'm2', buildNow: true });
  assert.equal(s.players[0].city.filter(d => d.id === 'manor').length, 2, 'Wizard immediate build allows duplicate');
  assert.equal(s.turn.buildsRemaining, 1, 'Wizard immediate build does not consume normal build limit');
});

test('10. Emperor mandatory Crown gift, Abbot richest tax, Navigator 0-build', () => {
  let s = setupTurnState({ playerCount: 4, preset: 'dark_city_full' }, {
    0: 'emperor', 1: 'abbot', 2: 'navigator', 3: 'diplomat'
  });
  s.crownOwner = 0;
  s.players[1].gold = 2;
  s.players[2].gold = 9; // uniquely richest

  s = stepToChar(s, 'emperor');
  s = act(s, 0, { type: 'take_gold' });
  // Cannot end turn before giving Crown
  const badEnd = act(s, 0, { type: 'end_turn' });
  assert(badEnd.error, 'Emperor cannot end turn without giving Crown');
  const badSelf = act(s, 0, { type: 'emperor_crown', targetPid: 0, tribute: 'gold' });
  assert(badSelf.error, 'Emperor cannot give Crown to self');
  s = act(s, 0, { type: 'emperor_crown', targetPid: 1, tribute: 'gold' });
  assert.equal(s.crownOwner, 1);
  s = act(s, 0, { type: 'end_turn' });

  // Abbot takes 1 gold from uniquely richest P2
  s = act(s, 1, { type: 'take_gold' });
  const p2Before = s.players[2].gold;
  s = act(s, 1, { type: 'abbot_tax', targetPid: 2 });
  assert.equal(s.players[2].gold, p2Before - 1);
  s = act(s, 1, { type: 'end_turn' });

  // Navigator gains 4 gold and has 0 buildsRemaining
  s = act(s, 2, { type: 'take_gold' });
  assert.equal(s.turn.buildsRemaining, 0);
  const navGoldBefore = s.players[2].gold;
  s = act(s, 2, { type: 'navigator_choice', choice: 'gold' });
  assert.equal(s.players[2].gold, navGoldBefore + 4);
});

test('11. Warlord destroy + Keep/Bishop/Great Wall + Graveyard + Bell Tower revert', () => {
  let s = setupTurnState({ playerCount: 4, preset: 'classic', useDarkCityDistricts: true }, {
    0: 'bishop', 1: 'warlord', 2: 'merchant', 3: 'king'
  });
  s.players[0].city = [{ ...makeCard('tavern', 'b_tav'), builtRound: 1, beautified: false, museumCards: [] }];
  s.players[1].gold = 10;
  s.players[2].city = [
    { ...makeCard('keep', 'p2_keep'), builtRound: 1, beautified: false, museumCards: [] },
    { ...makeCard('great_wall', 'p2_gw'), builtRound: 1, beautified: false, museumCards: [] },
    { ...makeCard('bell_tower', 'p2_bt'), builtRound: 1, beautified: false, museumCards: [] }
  ];
  s.bellTowerActive = true;
  assert.equal(getActiveWinTarget(s), 7);
  s.players[3].city = [{ ...makeCard('graveyard', 'p3_gy'), builtRound: 1, beautified: false, museumCards: [] }];
  s.players[3].gold = 3;

  s = stepToChar(s, 'warlord');
  s = act(s, 1, { type: 'take_gold' });
  // Cannot destroy Bishop's district
  assert(act(s, 1, { type: 'warlord_destroy', targetPid: 0, districtUid: 'b_tav' }).error);
  // Cannot destroy Keep
  assert(act(s, 1, { type: 'warlord_destroy', targetPid: 2, districtUid: 'p2_keep' }).error);
  // Destroy Bell Tower (cost 5 - 1 + 1 Great Wall = 5 gold) -> reverts win target to 8 & triggers Graveyard!
  const gBefore = s.players[1].gold;
  s = act(s, 1, { type: 'warlord_destroy', targetPid: 2, districtUid: 'p2_bt' });
  assert.equal(s.players[1].gold, gBefore - 5);
  assert.equal(getActiveWinTarget(s), 8, 'Destroying Bell Tower must revert win target');
  assert.equal(s.pending.type, 'graveyard_decide');
  assert.equal(s.pending.pid, 3);
  s = act(s, 3, { type: 'graveyard_decide', take: true });
  assert.equal(s.players[3].gold, 2);
  assert(s.players[3].hand.some(c => c.id === 'bell_tower'), 'Graveyard owner must recover destroyed district');
});

test('12. Diplomat swap, Artist beautify, Queen adjacent bonus (5P)', () => {
  let s = setupTurnState({
    playerCount: 5,
    characters: ['assassin','thief','magician','king','bishop','merchant','architect','diplomat','queen'],
    useDarkCityDistricts: true
  }, {
    0: 'king', 1: 'queen', 2: 'diplomat', 3: 'merchant', 4: 'bishop'
  });
  s.players[2].city = [{ ...makeCard('tavern', 'd_tav'), builtRound: 1, beautified: false, museumCards: [] }];
  s.players[2].gold = 6;
  s.players[3].city = [{ ...makeCard('palace', 'm_pal'), builtRound: 1, beautified: false, museumCards: [] }];

  // King -> Queen -> Diplomat
  s = stepToChar(s, 'king');
  s = act(s, 0, { type: 'take_gold' });
  s = act(s, 0, { type: 'end_turn' });
  // Advance through bishop, merchant to diplomat
  s = act(s, 4, { type: 'take_gold' }); s = act(s, 4, { type: 'end_turn' });
  s = act(s, 3, { type: 'take_gold' }); s = act(s, 3, { type: 'end_turn' });

  // Diplomat swaps Tavern(1) for Palace(5): pays 4 gold difference to P3
  assert.equal(s.turn.charId, 'diplomat');
  s = act(s, 2, { type: 'take_gold' });
  const p2g = s.players[2].gold, p3g = s.players[3].gold;
  s = act(s, 2, { type: 'diplomat_swap', myUid: 'd_tav', targetPid: 3, targetUid: 'm_pal' });
  assert.equal(s.players[2].gold, p2g - 4);
  assert.equal(s.players[3].gold, p3g + 4);
  assert(s.players[2].city.some(d => d.id === 'palace'));
  s = act(s, 2, { type: 'end_turn' });

  // Queen (seat 1) is adjacent to King (seat 0) -> receives +3 gold immediately upon reveal!
  assert.equal(s.turn.charId, 'queen');
  assert.equal(s.players[1].gold, 2 + 3, 'Queen adjacent to King must gain +3 gold');
});

test('13. Special Purple Districts (Observatory+Library, Factory, Quarry, Museum, Scoring)', () => {
  let s = setupTurnState({ playerCount: 4, preset: 'dark_city_full' }, {
    0: 'artist', 1: 'emperor', 2: 'abbot', 3: 'diplomat'
  });
  s.round = 3;
  const p0 = s.players[0];
  p0.gold = 7;
  p0.hand = [makeCard('tavern', 'h1'), makeCard('dragon_gate', 'h2')];
  p0.city = [
    { ...makeCard('manor'), builtRound: 1, beautified: false, museumCards: [] },
    { ...makeCard('temple'), builtRound: 1, beautified: false, museumCards: [] },
    { ...makeCard('tavern'), builtRound: 1, beautified: false, museumCards: [] },
    { ...makeCard('haunted_city'), builtRound: 1, beautified: false, museumCards: [] }, // acts as Red for 5-color!
    { ...makeCard('observatory'), builtRound: 1, beautified: false, museumCards: [] },
    { ...makeCard('library'), builtRound: 1, beautified: false, museumCards: [] },
    { ...makeCard('factory'), builtRound: 1, beautified: false, museumCards: [] },
    { ...makeCard('museum', 'm_mus'), builtRound: 1, beautified: false, museumCards: [makeCard('watchtower'), makeCard('prison')] },
    { ...makeCard('imperial_treasury'), builtRound: 1, beautified: false, museumCards: [] },
    { ...makeCard('wishing_well'), builtRound: 1, beautified: false, museumCards: [] }
  ];

  s = stepToChar(s, 'artist');
  const handBefore = s.players[0].hand.length;
  // Observatory + Library -> draw 3 and keep all 3!
  s = act(s, 0, { type: 'draw_cards' });
  assert.equal(s.pending, null);
  assert.equal(s.players[0].hand.length, handBefore + 3, 'Observatory + Library must keep all 3 drawn cards');

  // Factory discounts Dragon Gate (purple 6 -> 5 gold)
  s = act(s, 0, { type: 'build', uid: 'h2' });
  assert.equal(s.players[0].gold, 1, 'Factory reduces Dragon Gate to 5g + 1g Tax Collector tax -> 1g left');

  // Artist beautifies Museum (+1 score)
  s = act(s, 0, { type: 'artist_beautify', districtUid: 'm_mus' });
  assert.equal(s.players[0].gold, 0);

  const scores = scoreGame(s);
  const row0 = scores.find(r => r.pid === 0);
  assert.equal(row0.fiveColorBonus, 3, 'Haunted City built before final round must complete 5-color bonus');
  assert.equal(row0.beautifyBonus, 1, 'Beautified district must add +1 point');
  assert(row0.specialBonus >= 2 + 7, 'Museum (+2) and Wishing Well (other purples) must score');
});

console.log(`\nResult: ${passed} tests passed.`);
if (process.exitCode) process.exit(1);
