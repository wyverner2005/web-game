#!/usr/bin/env node
/**
 * 7 Wonders Duel — Automated Cost Engine & Rules Regression Suite
 * Boots the real game engine functions from index.html inside an isolated VM
 * and verifies computeBuildCost() and all core/expansion rules.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function loadRealEngine() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const scriptMatch = html.match(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/i);
  if (!scriptMatch) throw new Error('Inline script not found');
  const code = scriptMatch[1];

  const noop = () => {};
  const fakeEl = () => ({
    classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
    style: { setProperty: noop },
    dataset: {},
    addEventListener: noop,
    querySelector: () => fakeEl(),
    querySelectorAll: () => [],
    setAttribute: noop,
    getAttribute: () => null,
    removeAttribute: noop,
    focus: noop, replaceChildren: noop, append: noop, appendChild: noop, remove: noop, replaceWith: noop, closest: () => null, contains: () => false,
    open: false,
    clientWidth: 1200,
    clientHeight: 800,
    offsetHeight: 60,
    getBoundingClientRect: () => ({ top: 0, left: 0, width: 1200, height: 800 })
  });
  const sandbox = {
    console,
    Math, Date, JSON, Object, Array, Map, Set, Number, String, Boolean, Promise, Intl,
    setTimeout: () => 0,
    clearTimeout: noop,
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: noop,
    matchMedia: () => ({ matches: false, addEventListener: noop }),
    addEventListener: noop,
    innerWidth: 1920,
    innerHeight: 1080, confirm: () => true, Image: function() {}, crypto: globalThis.crypto,
    URL: { createObjectURL: () => 'blob:mock', revokeObjectURL: noop },
    navigator: { onLine: true, userAgent: 'node-test' },
    localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    document: {
      addEventListener: noop,
      getElementById: () => fakeEl(),
      querySelector: () => fakeEl(),
      querySelectorAll: () => [],
      createElement: () => fakeEl(),
      body: fakeEl(),
      documentElement: fakeEl()
    }
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(
    code + `
    ;renderAll = () => {}; renderCenterStage = () => {}; renderCityView = () => {}; showToast = () => {}; this.__ENGINE__ = {
      getState: () => state,
      setState: s => { state = s; },
      selectedExp,
      matchSettings,
      startNewMatch,
      setupAge,
      computeBuildCost,
      getTradePrice,
      getLeaderCost,
      getPantheonSlotCost,
      getControlledDecrees,
      canRecruitLeader,
      getSpendableCoins,
      spendCoins,
      applyMilitary,
      getScienceCounts,
      checkPoliticalSupremacy,
      computeScoreBreakdown,
      getControlledChambersCount,
      aiLegalMoves,
      AGE_I_CARDS, AGE_II_CARDS, AGE_III_CARDS, GUILD_CARDS,
      BASE_WONDERS, PANTHEON_WONDERS, AGORA_WONDERS, LEADER_WONDERS,
      LEADERS, PANTHEON_LEADERS, AGORA_LEADERS,
      DIVINITIES, GRAND_TEMPLES, SENATE_DECREES, PROGRESS_TOKENS, AGORA_PROGRESS_TOKENS
    };`,
    sandbox
  );
  return sandbox.__ENGINE__;
}

const eng = loadRealEngine();
const results = [];
function test(name, fn) {
  try {
    fn();
    results.push({ name, pass: true });
  } catch (err) {
    if (!results.some(r => !r.pass)) console.error(err.stack); results.push({ name, pass: false, error: err.message });
  }
}
function expect(actual, expected, msg = '') {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${msg ? msg + ': ' : ''}expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}
function makeState(exp = { leaders: false, pantheon: false, agora: false }, diff = 'normal') {
  Object.assign(eng.selectedExp, exp);
  eng.matchSettings.difficulty = diff;
  eng.startNewMatch('ai', true);
  const s = eng.getState();
  s.phase = 'playing';
  s.age = 1;
  s.turn = 0;
  s.players[0].cards = [];
  s.players[1].cards = [];
  s.players[0].tokens = [];
  s.players[1].tokens = [];
  s.players[0].leaders = [];
  s.players[1].leaders = [];
  s.players[0].coins = 7;
  s.players[1].coins = 7;
  s.players[0].astarteCoins = 0;
  s.players[1].astarteCoins = 0;
  if (s.senateChambers) {
    s.senateChambers.forEach(ch => { ch.p0 = 0; ch.p1 = 0; ch.revealed = false; });
  }
  return s;
}
function findCard(id) {
  return [
    ...eng.AGE_I_CARDS, ...eng.AGE_II_CARDS, ...eng.AGE_III_CARDS, ...eng.GUILD_CARDS,
    ...eng.BASE_WONDERS, ...eng.PANTHEON_WONDERS, ...eng.AGORA_WONDERS, ...eng.LEADER_WONDERS
  ].find(c => c.id === id);
}

// ===========================================================================
// PART A: computeBuildCost() Automated Tests
// ===========================================================================
test('Wood/Stone/Clay Reserve original cost === 3 coins (no decrees)', () => {
  makeState({ leaders: false, pantheon: false, agora: true });
  for (const id of ['wood_reserve', 'stone_reserve', 'clay_reserve']) {
    const c = eng.computeBuildCost(0, findCard(id));
    expect(c.coinCost, 3, `${id} coinCost`);
    expect(c.total, 3, `${id} total`);
    expect(Boolean(c.freeByChain), false, `${id} freeByChain`);
  }
});

test('Commercial Discount Decree (decree_disc_yellow) waives entire coin cost symbol on yellow cards', () => {
  const s = makeState({ leaders: false, pantheon: false, agora: true });
  s.senateChambers[0].decrees = [ eng.SENATE_DECREES.find(d => d.id === 'decree_disc_yellow')];
  s.senateChambers[0].revealed = true;
  s.senateChambers[0].p0 = 2; s.senateChambers[0].p1 = 0;
  const c = eng.computeBuildCost(0, findCard('wood_reserve'));
  expect(c.coinCost, 0, 'coinCost waived');
  expect(c.total, 0, 'total === 0');
});

test('Trade Discount Decree (decree_trade_1) ONLY reduces resource buying cost, NOT coin cost', () => {
  const s = makeState({ leaders: false, pantheon: false, agora: true });
  s.senateChambers[0].decrees = [ eng.SENATE_DECREES.find(d => d.id === 'decree_trade_1')];
  s.senateChambers[0].revealed = true;
  s.senateChambers[0].p0 = 2; s.senateChambers[0].p1 = 0;
  const wr = eng.computeBuildCost(0, findCard('wood_reserve'));
  expect(wr.total, 3, 'wood_reserve stays 3 coins');
  const baths = eng.computeBuildCost(0, findCard('baths'));
  expect(baths.tradeCost, 1, 'baths tradeCost reduced by 1');
  expect(baths.total, 1, 'baths total === 1');
});

test('Commercial Tax Decree (decree_tax_yellow) is post-build income, NEVER deducted from build cost', () => {
  const s = makeState({ leaders: false, pantheon: false, agora: true });
  s.senateChambers[0].decrees = [ eng.SENATE_DECREES.find(d => d.id === 'decree_tax_yellow')];
  s.senateChambers[0].revealed = true;
  s.senateChambers[0].p0 = 2; s.senateChambers[0].p1 = 0;
  const wr = eng.computeBuildCost(0, findCard('wood_reserve'));
  expect(wr.coinCost, 3, 'wood_reserve coinCost still 3');
  expect(wr.total, 3, 'wood_reserve total still 3');
});

test('Wild resource optimal allocation picks most expensive missing resource', () => {
  const s = makeState();
  s.players[0].cards.push(findCard('caravansery')); // wild wood/clay/stone
  s.players[1].cards.push({ id: 'w1', color: 'brown', prod: { wood: 3 } }); // wood price = 5, clay price = 2
  const fakeCard = { id: 'test_wild', color: 'blue', cost: { wood: 1, clay: 1 } };
  const res = eng.computeBuildCost(0, fakeCard);
  expect(res.tradeCost, 2, 'optimal wild covers expensive wood (5), pays clay (2)');
  expect(res.total, 2);
});

test('Architecture & Masonry tokens reduce Wonder / Blue card resource cost by 2 most expensive resources', () => {
  const s = makeState();
  s.players[0].tokens.push(eng.PROGRESS_TOKENS.find(t => t.id === 'architecture'));
  s.players[0].tokens.push(eng.PROGRESS_TOKENS.find(t => t.id === 'masonry'));
  s.players[1].cards.push({ id: 's_opp', color: 'brown', prod: { stone: 2 } }); // stone=4, wood=2, glass=2
  const wonderCost = eng.computeBuildCost(0, findCard('circus_maximus'), true);
  expect(wonderCost.total, 4, 'Architecture removes 2 stones (8) from 12 -> 4');
  const blueCost = eng.computeBuildCost(0, { id: 'b_test', color: 'blue', cost: { stone: 2, wood: 1 } }, false);
  expect(blueCost.total, 2, 'Masonry removes 2 stones');
});

test('Wonder Discount Decree (decree_disc_wonder) reduces Wonder resource cost by 1', () => {
  const s = makeState({ leaders: false, pantheon: false, agora: true });
  s.senateChambers[0].decrees = [ eng.SENATE_DECREES.find(d => d.id === 'decree_disc_wonder')];
  s.senateChambers[0].revealed = true;
  s.senateChambers[0].p0 = 2; s.senateChambers[0].p1 = 0;
  // Circus Maximus base: 2 stone + 1 wood + 1 glass = 4 resources * 2 = 8 -> -1 resource => 6
  const c = eng.computeBuildCost(0, findCard('circus_maximus'), true);
  expect(c.total, 6, 'wonderRebate removes 1 resource');
});

test('Free chain construction costs 0 coins and marks free=true', () => {
  const s = makeState();
  s.players[0].cards.push(findCard('baths')); // chainOut: 'drop'
  const aqueduct = findCard('aqueduct');     // chainIn: 'drop'
  const c = eng.computeBuildCost(0, aqueduct);
  expect(Boolean(c.freeByChain), true, 'freeByChain');
  expect(c.total, 0, 'total === 0');
});

test('Astarte protected coins count toward spendable coins and deduct after treasury', () => {
  const s = makeState({ leaders: false, pantheon: true, agora: false });
  s.players[0].coins = 2;
  s.players[0].astarteCoins = 5;
  expect(eng.getSpendableCoins(0), 7, 'getSpendableCoins');
  eng.spendCoins(0, 5);
  expect(s.players[0].coins, 0, 'treasury drained first');
  expect(s.players[0].astarteCoins, 2, 'astarteCoins reduced by remaining 3');
});

test('Player 0 and AI Player 1 share identical computeBuildCost() rules', () => {
  makeState({ leaders: false, pantheon: false, agora: true });
  const wr = findCard('wood_reserve');
  expect(eng.computeBuildCost(0, wr).total, eng.computeBuildCost(1, wr).total, 'Wood Reserve P0 === P1');
  const baths = findCard('baths');
  expect(eng.computeBuildCost(0, baths).total, eng.computeBuildCost(1, baths).total, 'Baths P0 === P1');
});

test('Senator recruitment cost scales with existing Senators (0, 1, 2)', () => {
  const s = makeState({ leaders: false, pantheon: false, agora: true });
  const pol = { id: 'pol_1', color: 'senator', senatorType: 'politician', section: 1, cost: {} };
  expect(eng.computeBuildCost(0, pol).total, 0, '1st senator free');
  s.players[0].cards.push({ id: 'pol_0', color: 'senator', senatorType: 'politician' });
  expect(eng.computeBuildCost(0, pol).total, 1, '2nd senator costs 1 coin');
  s.players[0].cards.push({ id: 'con_0', color: 'senator', senatorType: 'conspirator' });
  expect(eng.computeBuildCost(0, pol).total, 2, '3rd senator costs 2 coins');
});

test('Pantheon Divinity summoning cost increases with slot distance and applies offerings', () => {
  const s = makeState({ leaders: false, pantheon: true, agora: false });
  const cost0 = eng.getPantheonSlotCost(0, 0, 0);
  const cost5 = eng.getPantheonSlotCost(0, 5, 0);
  const cost5WithOffering = eng.getPantheonSlotCost(0, 5, 3);
  expect(cost5 > cost0, true, 'farther divinity slot costs more');
  expect(cost5WithOffering, Math.max(0, cost5 - 3), 'offering reduces divinity cost');
});

// ===========================================================================
// PART B: Core & Expansion Rules Regression Tests
// ===========================================================================
test('Age II pyramid is inverted (top row 6 cards, bottom row 2 cards)', () => {
  const s = makeState();
  eng.setupAge(2, 0);
  const row0 = s.pyramid.filter(sl => sl.r === 0).length;
  const row4 = s.pyramid.filter(sl => sl.r === 4).length;
  expect(row0, 6, 'Age II row 0 has 6 cards');
  expect(row4, 2, 'Age II row 4 has 2 cards');
});

test('Military Supremacy victory triggers at +/-9', () => {
  const s = makeState();
  s.military = 8;
  eng.applyMilitary(0, 1, () => {});
  expect(s.phase, 'gameover', 'gameover');
  expect(s.winner, 0, 'P0 wins');
  expect(Boolean(s.winReason && s.winReason.includes('軍事')), true, 'military victory reason');
});

test('Scientific Supremacy counts 6 distinct science symbols accurately', () => {
  const s = makeState();
  const syms = ['globe', 'wheel', 'sundial', 'mortar', 'compass', 'quill'];
  syms.forEach((sym, i) => s.players[0].cards.push({ id: `sci_${i}`, color: 'green', science: sym }));
  expect(Object.keys(eng.getScienceCounts(0)).length, 6, '6 distinct science symbols');
});

test('Political Supremacy triggers when controlling all 6 Senate chambers', () => {
  const s = makeState({ leaders: false, pantheon: false, agora: true });
  s.senateChambers.forEach(ch => { ch.p0 = 1; ch.p1 = 0; });
  expect(eng.getControlledChambersCount(0), 6, 'controls 6 chambers');
  expect(eng.checkPoliticalSupremacy(0), true, 'political supremacy true');
});

test('Ramses (Leaders fan PnP) has ageBonus=ramses & requiresGuilds=true, recruitable any age; minAge leaders gated properly', () => {
  const s = makeState({ leaders: true, pantheon: false, agora: false });
  const ramses = eng.LEADERS.find(l => l.id === 'ramses');
  expect(ramses.ageBonus, 'ramses', 'Ramses ageBonus');
  expect(ramses.requiresGuilds, true, 'Ramses requiresGuilds');
  const gatedLeader = eng.LEADERS.find(l => l.minAge >= 2);
  if (gatedLeader) {
    s.age = 1;
    expect(eng.canRecruitLeader(gatedLeader), false, `${gatedLeader.id} blocked in Age I`);
    s.age = 2;
    expect(eng.canRecruitLeader(gatedLeader), true, `${gatedLeader.id} allowed in Age II`);
  }
});

test('AI generates legal moves across all 4 difficulties (easy, normal, hard, master) with full expansions', () => {
  for (const diff of ['easy', 'normal', 'hard', 'master']) {
    const s = makeState({ leaders: true, pantheon: true, agora: true }, diff);
    s.turn = 1;
    eng.setupAge(1, 1);
    const moves = eng.aiLegalMoves(1);
    expect(moves.length > 0, true, `AI (${diff}) has legal moves`);
  }
});

const failed = results.filter(r => !r.pass);
console.log(JSON.stringify({
  totalTests: results.length,
  passed: results.length - failed.length,
  failed: failed.length,
  results
}, null, 2));

if (failed.length > 0) process.exit(1);
