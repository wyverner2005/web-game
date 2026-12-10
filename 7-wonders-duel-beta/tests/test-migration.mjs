#!/usr/bin/env node
/**
 * 7 Wonders Duel — Automated Save Schema Migration Tests
 * Verifies non-destructive migration from v1 saves (corrupted static card/decree data)
 * to v2 schema while preserving dynamic match state and creating pre-migration backups.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

const store = new Map();
const sandbox = {
  window: {},
  localStorage: {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: k => { store.delete(k); }
  }
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/build-version.js'), 'utf8'), sandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/save-migration.js'), 'utf8'), sandbox);

const mig = sandbox.DuelSaveMigration;

const catalogs = {
  cardsById: new Map([
    ['wood_reserve', { id: 'wood_reserve', name: '木材儲備', color: 'yellow', age: 1, cost: { coins: 3 }, discount: ['wood'] }],
    ['apothecary', { id: 'apothecary', name: '藥房', color: 'green', age: 1, cost: { coins: 2 }, science: 'wheel' }]
  ]),
  wondersById: new Map([
    ['circus_maximus', { id: 'circus_maximus', name: '大競技場', cost: { stone: 2, wood: 1, glass: 1 }, destroyColor: 'grey', shields: 1, vp: 3, extraTurn: false }]
  ]),
  decreesById: new Map([
    ['decree_disc_yellow', { id: 'decree_disc_yellow', name: '商業減免政令', ignoreCost: 'yellow' }]
  ]),
  leadersById: new Map([
    ['ramses', { id: 'ramses', name: '拉美西斯', cost: 4, ageBonus: 'ramses' }]
  ]),
  divinitiesById: new Map(),
  conspiraciesById: new Map(),
  tokensById: new Map()
};

const legacyV1State = {
  matchId: 'match-legacy-001',
  phase: 'playing',
  age: 2,
  turn: 0,
  military: 3,
  pyramid: [
    {
      uid: 'age2-0', r: 0, x: 0, faceUp: true, taken: false,
      card: { id: 'wood_reserve', name: '木材儲備', color: 'yellow', age: 1, cost: { coins: 2 } }
    }
  ],
  players: [
    {
      name: 'Chris',
      coins: 11,
      astarteCoins: 4,
      cards: [
        { id: 'apothecary', name: '藥房', color: 'green', age: 1, cost: { coins: 99 }, science: 'globe', euclidAltered: true }
      ],
      wonders: [
        { id: 'circus_maximus', name: '大競技場', cost: { stone: 9 }, extraTurn: true, built: true, builtAge: 1 }
      ],
      leaders: [],
      leaderPool: [
        { id: 'ramses', name: '拉美西斯', cost: 1, theanoFixedCost: true }
      ],
      divinities: [],
      tokens: [],
      conspiracies: [{ id: 'c1', prepared: true, triggersAt: 2 }]
    },
    {
      name: 'AI', coins: 6, astarteCoins: 0, cards: [], wonders: [], leaders: [], leaderPool: [], divinities: [], tokens: [], conspiracies: []
    }
  ],
  senateChambers: [
    { idx: 0, vp: 1, revealed: true, p0: 2, p1: 1, decrees: [{ id: 'decree_disc_yellow', ignoreCost: 'WRONG_OLD' }] }
  ]
};

const res = mig.migrateDuelSave(legacyV1State, catalogs, { backupRaw: JSON.stringify(legacyV1State) });
const st = res.state;

const assertions = [];
const assert = (name, cond, detail = '') => assertions.push({ name, pass: Boolean(cond), detail });

assert('Schema upgraded to v2', st.saveSchemaVersion === 2, st.saveSchemaVersion);
assert('Rules & CardData versions stamped', Boolean(st.rulesVersion && st.cardDataVersion));
assert('Pre-migration backup created in localStorage', mig.getMigrationBackups().length === 1);
assert('Corrupted wood_reserve cost corrected from 2 -> 3', st.pyramid[0].card.cost.coins === 3, JSON.stringify(st.pyramid[0].card.cost));
assert('Pyramid dynamic flags (faceUp, taken) preserved', st.pyramid[0].faceUp === true && st.pyramid[0].taken === false);
assert('Corrupted Circus Maximus extraTurn corrected to false', st.players[0].wonders[0].extraTurn === false);
assert('Built wonder status preserved (built === true)', st.players[0].wonders[0].built === true);
assert('Corrupted Senate Chamber Decree corrected to ignoreCost=yellow', st.senateChambers[0].decrees[0].ignoreCost === 'yellow', JSON.stringify(st.senateChambers[0].decrees[0]));
assert('Player coins & astarteCoins preserved', st.players[0].coins === 11 && st.players[0].astarteCoins === 4);
assert('Dynamic Euclid science symbol preserved while static cost corrected', st.players[0].cards[0].science === 'globe' && st.players[0].cards[0].cost.coins === 2);
assert('Dynamic Theano fixed leader cost (1) preserved', st.players[0].leaderPool[0].cost === 1);
assert('Prepared conspiracies preserved', st.players[0].conspiracies[0].prepared === true);
assert('Migration report logged changes', res.migrated === true && res.changes.length > 0, JSON.stringify(res.changes));

const failed = assertions.filter(a => !a.pass);
console.log(JSON.stringify({ total: assertions.length, passed: assertions.length - failed.length, failed: failed.length, assertions }, null, 2));
if (failed.length > 0) process.exit(1);
