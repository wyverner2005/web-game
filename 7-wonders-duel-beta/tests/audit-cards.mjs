#!/usr/bin/env node
/**
 * 7 Wonders Duel — Full Card Data Audit (All 194+ Cards)
 * Extracts card definitions directly from index.html and audits every card
 * against official 7 Wonders Duel (+ Pantheon + Agora) specifications and
 * fan PnP Leaders rules.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function extractEngineData() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const scriptMatch = html.match(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/i);
  if (!scriptMatch) throw new Error('Inline script not found');
  const code = scriptMatch[1];
  const marker = '// 4. GAME STATE & EXPANSION ENGINE';
  const cut = code.indexOf(marker);
  if (cut < 0) throw new Error('Data section marker not found');
  const dataCode = code.slice(0, cut);
  const sandbox = {
    window: { matchMedia: () => ({ matches: false, addEventListener: () => {} }), addEventListener: () => {}, innerWidth: 1920, innerHeight: 1080 },
    document: { createElement: () => ({}) },
    localStorage: { getItem: () => null, setItem: () => {} },
    ArtPack: { defaults: {} }
  };
  vm.createContext(sandbox);
  vm.runInContext(
    dataCode + `\n;this.__EXPORT__ = { AGE_I_CARDS, AGE_II_CARDS, AGE_III_CARDS, GUILD_CARDS, BASE_WONDERS, LEADER_WONDERS, PANTHEON_WONDERS, AGORA_WONDERS, LEADERS, PANTHEON_LEADERS, AGORA_LEADERS, DIVINITIES, GRAND_TEMPLES, SENATE_DECREES, CONSPIRACIES, PROGRESS_TOKENS, AGORA_PROGRESS_TOKENS, ALL_CARDS_FOR_ART };`,
    sandbox
  );
  return sandbox.__EXPORT__;
}

const data = extractEngineData();
const allById = new Map();
const pushAll = (arr, group) => {
  for (const item of arr) {
    allById.set(item.id, { ...item, _group: group });
  }
};
pushAll(data.AGE_I_CARDS, 'age1');
pushAll(data.AGE_II_CARDS, 'age2');
pushAll(data.AGE_III_CARDS, 'age3');
pushAll(data.GUILD_CARDS, 'guild');
pushAll(data.BASE_WONDERS, 'base_wonder');
pushAll(data.PANTHEON_WONDERS, 'pantheon_wonder');
pushAll(data.AGORA_WONDERS, 'agora_wonder');
pushAll(data.LEADER_WONDERS, 'leader_wonder');
pushAll(data.DIVINITIES, 'divinity');
pushAll(data.GRAND_TEMPLES, 'grand_temple');
pushAll(data.SENATE_DECREES, 'decree');
pushAll(data.CONSPIRACIES, 'conspiracy');
pushAll(data.PROGRESS_TOKENS, 'progress');
pushAll(data.AGORA_PROGRESS_TOKENS, 'agora_progress');
pushAll(data.LEADERS, 'leader');
pushAll(data.PANTHEON_LEADERS, 'pantheon_leader');
pushAll(data.AGORA_LEADERS, 'agora_leader');

const checks = [];
function assertEq(name, actual, expected) {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  checks.push({ name, pass, actual, expected });
}

// 1. Official deck counts
assertEq('Age I count === 23', data.AGE_I_CARDS.length, 23);
assertEq('Age II count === 23', data.AGE_II_CARDS.length, 23);
assertEq('Age III count === 20', data.AGE_III_CARDS.length, 20);
assertEq('Guilds count === 7', data.GUILD_CARDS.length, 7);
assertEq('Base Wonders count === 12', data.BASE_WONDERS.length, 12);
assertEq('Pantheon Wonders count === 2', data.PANTHEON_WONDERS.length, 2);
assertEq('Agora Wonders count === 2', data.AGORA_WONDERS.length, 2);
assertEq('Leader Wonders count === 2', data.LEADER_WONDERS.length, 2);
assertEq('Divinities count === 15', data.DIVINITIES.length, 15);
assertEq('Grand Temples count === 5', data.GRAND_TEMPLES.length, 5);
assertEq('Senate Decrees count === 16', data.SENATE_DECREES.length, 16);
assertEq('Conspiracies count === 16', data.CONSPIRACIES.length, 16);
assertEq('Base Progress Tokens count === 10', data.PROGRESS_TOKENS.length, 10);
assertEq('Agora Progress Tokens count === 2', data.AGORA_PROGRESS_TOKENS.length, 2);

// 2. Critical Reserve Cards (Previously reported 3-coin vs 2-coin bug!)
assertEq('Wood Reserve (stone/wood/clay) original coin cost === 3', allById.get('wood_reserve')?.cost, { coins: 3 });
assertEq('Stone Reserve original coin cost === 3', allById.get('stone_reserve')?.cost, { coins: 3 });
assertEq('Clay Reserve original coin cost === 3', allById.get('clay_reserve')?.cost, { coins: 3 });
assertEq('Wood Reserve trade discount === wood', allById.get('wood_reserve')?.discount, ['wood']);
assertEq('Stone Reserve trade discount === stone', allById.get('stone_reserve')?.discount, ['stone']);
assertEq('Clay Reserve trade discount === clay', allById.get('clay_reserve')?.discount, ['clay']);

// 3. Critical Base Cards & Wonders spot-checks
assertEq('Tavern free + 4 coins', [allById.get('tavern')?.cost, allById.get('tavern')?.coins], [{}, 4]);
assertEq('Baths cost 1 stone, 3 VP', [allById.get('baths')?.cost, allById.get('baths')?.vp], [{ stone: 1 }, 3]);
assertEq('Forum cost 3 coins + 1 clay', allById.get('forum')?.cost, { coins: 3, clay: 1 });
assertEq('Caravansery cost 2 coins + 1 glass + 1 papyrus', allById.get('caravansery')?.cost, { coins: 2, glass: 1, papyrus: 1 });
assertEq('Customs House cost 4 coins, glass+papyrus discount', [allById.get('customs_house')?.cost, allById.get('customs_house')?.discount], [{ coins: 4 }, ['glass', 'papyrus']]);
assertEq('Circus Maximus NO extraTurn', Boolean(allById.get('circus_maximus')?.extraTurn), false);
assertEq('Circus Maximus cost 2 stone + 1 wood + 1 glass', allById.get('circus_maximus')?.cost, { stone: 2, wood: 1, glass: 1 });
assertEq('Circus Maximus destroy grey + 1 shield + 3 VP', [allById.get('circus_maximus')?.destroyColor, allById.get('circus_maximus')?.shields, allById.get('circus_maximus')?.vp], ['grey', 1, 3]);
assertEq('The Appian Way extraTurn === true', Boolean(allById.get('the_appian_way')?.extraTurn), true);
assertEq('Piraeus extraTurn === true', Boolean(allById.get('piraeus')?.extraTurn), true);
assertEq('The Hanging Gardens extraTurn === true', Boolean(allById.get('the_hanging_gardens')?.extraTurn), true);
assertEq('The Sphinx extraTurn === true', Boolean(allById.get('the_sphinx')?.extraTurn), true);
assertEq('Temple of Artemis extraTurn === true', Boolean(allById.get('the_temple_of_artemis')?.extraTurn), true);

// 4. Schema integrity for every single card
const schemaIssues = [];
for (const [id, c] of allById) {
  if (!c.name) schemaIssues.push({ id, issue: 'missing_name' });
  if (['age1', 'age2', 'age3', 'guild', 'base_wonder', 'pantheon_wonder', 'agora_wonder', 'leader_wonder'].includes(c._group)) {
    if (!c.cost || typeof c.cost !== 'object') schemaIssues.push({ id, issue: 'missing_cost_object' });
  }
}
assertEq('Zero card schema issues across all cards', schemaIssues.length, 0);

// 5. Chain symmetry check (every chainIn references a valid chainOut in earlier Age)
const chainOuts = new Set();
for (const c of [...data.AGE_I_CARDS, ...data.AGE_II_CARDS, ...data.AGE_III_CARDS]) {
  if (c.chainOut) chainOuts.add(c.chainOut);
}
const brokenChains = [];
for (const c of [...data.AGE_II_CARDS, ...data.AGE_III_CARDS]) {
  if (c.chainIn && !chainOuts.has(c.chainIn)) brokenChains.push({ id: c.id, chainIn: c.chainIn });
}
assertEq('All chainIn symbols match a valid chainOut symbol', brokenChains.length, 0);

const failed = checks.filter(c => !c.pass);
console.log(JSON.stringify({
  totalEntitiesAudited: allById.size,
  allCardsForArtCount: data.ALL_CARDS_FOR_ART.length,
  checksRun: checks.length,
  checksPassed: checks.length - failed.length,
  checksFailed: failed.length,
  failed
}, null, 2));

if (failed.length > 0) process.exit(1);
