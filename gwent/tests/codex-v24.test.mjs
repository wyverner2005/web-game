// Run with: node gwent/tests/codex-v24.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const gwentDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

// Minimal browser-like sandbox for data, engine, and CardCodex SelectionController / Adapter
const sandbox = {
  window: {},
  document: {
    addEventListener: () => {},
    getElementById: () => null,
    body: { classList: { toggle: () => {} } }
  },
  console,
  Math,
  Date,
  Set,
  Map,
  Array,
  Object,
  Number,
  String,
  JSON
};
sandbox.window = sandbox;

vm.runInNewContext(fs.readFileSync(path.join(gwentDir, "data/gwent-data.js"), "utf8"), sandbox);
vm.runInNewContext(fs.readFileSync(path.join(gwentDir, "js/engine.js"), "utf8"), sandbox);
vm.runInNewContext(fs.readFileSync(path.join(gwentDir, "js/card-codex.js"), "utf8"), sandbox);

const DATA = sandbox.GWENT_DATA;
const ENGINE = sandbox.GwentEngine;
const CODEX = sandbox.CardCodex;

// 1. P0 Data Audit: Single Source of Truth across all 84 cards
const allCards = Object.values(DATA.CARDS);
assert.equal(allCards.length, 84, "Expected 84 authentic Witcher 3 cards");

// Specifically verify Ciri (id: 3) & Geralt (id: 8) include BOTH 英雄 and 集結 consistently!
for (const cid of [3, 8]) {
  const meta = DATA.getCanonicalCardMeta(cid);
  assert.equal(meta.isHero, true, `Card ${cid} must be hero`);
  assert.ok(meta.abilityIds.includes("hero"), `Card ${cid} abilityIds must include hero`);
  assert.ok(meta.abilityIds.includes("muster"), `Card ${cid} abilityIds must include muster`);
  assert.ok(meta.metaTags.includes("英雄"), `Card ${cid} metaTags must include 英雄`);
  assert.ok(meta.metaTags.includes("近戰"), `Card ${cid} metaTags must include 近戰`);
  assert.ok(meta.metaTags.includes("集結"), `Card ${cid} metaTags must include 集結`);
  assert.equal(meta.shortMetaLine, "英雄・近戰・集結", `Card ${cid} shortMetaLine mismatch`);
}

// Verify every single card has valid canonical meta & adapter output
for (const def of allCards) {
  const meta = DATA.getCanonicalCardMeta(def);
  assert.ok(meta && meta.nameZh && meta.thumbUrl && meta.fullUrl, `Card ${def.id} canonical meta incomplete`);
  if (def.hero) {
    assert.ok(meta.metaTags.includes("英雄"), `Hero card ${def.id} (${def.nameZh}) missing 英雄 tag`);
  }
  const adapted = CODEX.CardDataAdapter.fromGwentCard({ def });
  assert.equal(adapted.name, def.nameZh);
  assert.equal(adapted.isHero, !!def.hero);
  assert.equal(adapted.shortMetaLine, meta.shortMetaLine);
}

// 2. P2 Real-time Engine Strength Breakdown (Exact Witcher 3 order)
const match = ENGINE.createMatch("realms", "nilfgaard", "normal");
match.phase = "playing";
match.activeSide = "player";

// Place two Blue Stripes Commando (id 28, str 4, bond) + Olgierd (id 17, morale) + Horn + Frost
const bsc1 = { uid: "t1", cardId: 28, owner: "player", isDecoy: false };
const bsc2 = { uid: "t2", cardId: 28, owner: "player", isDecoy: false };
const mor1 = { uid: "t3", cardId: 17, owner: "player", isDecoy: false };
const ciri = { uid: "t4", cardId: 3, owner: "player", isDecoy: false };
match.players.player.rows.close.cards = [bsc1, bsc2, mor1, ciri];
match.players.player.rows.close.leaderHorn = true;
match.weather.frost = { uid: "w1", cardId: 2, controller: "ai" };

// Expected for bsc1: Base 4 -> Frost 1 -> Bond x2 = 2 -> Morale +1 = 3 -> Horn x2 = 6
const bdBsc = ENGINE.getCardStrengthBreakdown(match, "player", "close", bsc1);
assert.equal(bdBsc.effective, 6, "Blue Stripes under Frost+Bond+Morale+Horn must be 6");
assert.equal(ENGINE.getCardEffectiveStrength(match, "player", "close", bsc1), 6);
assert.equal(bdBsc.steps.length, 5, "Expected 5 breakdown steps (base, weather, bond, morale, horn)");

// Expected for Ciri: Hero immune -> stays 15
const bdCiri = ENGINE.getCardStrengthBreakdown(match, "player", "close", ciri);
assert.equal(bdCiri.effective, 15, "Hero Ciri must remain 15 under Frost+Morale+Horn");
assert.equal(bdCiri.isHero, true);

// 3. P0 Mulligan SelectionController & Batched Swap Limit Enforcement
const sel = new CODEX.SelectionController({ mode: "multi", maxSelect: 2 });
assert.equal(sel.toggle("u1"), true);
assert.equal(sel.toggle("u2"), true);
assert.equal(sel.toggle("u3"), false, "Must block selecting 3rd card when maxSelect=2");
assert.deepEqual(sel.getSelectedIds(), ["u1", "u2"]);

// Batched mulligan: swap 1 first, then remaining becomes 1, swap 1 more -> 0 left
const m2 = ENGINE.createMatch("realms", "monsters", "normal");
assert.equal(m2.mulliganLeft, 2);
const firstUid = m2.players.player.hand[0].uid;
const drawn1 = ENGINE.mulliganSwap(m2, "player", firstUid);
assert.ok(drawn1);
assert.equal(m2.mulliganLeft, 1);

const sel2 = new CODEX.SelectionController({ mode: "multi", maxSelect: m2.mulliganLeft });
assert.equal(sel2.toggle(m2.players.player.hand[1].uid), true);
assert.equal(sel2.toggle(m2.players.player.hand[2].uid), false, "After 1 swap, maxSelect must be 1");

const drawn2 = ENGINE.mulliganSwap(m2, "player", m2.players.player.hand[1].uid);
assert.ok(drawn2);
assert.equal(m2.mulliganLeft, 0);
const drawn3 = ENGINE.mulliganSwap(m2, "player", m2.players.player.hand[2].uid);
assert.equal(drawn3, null, "Must refuse 3rd mulligan swap when mulliganLeft is 0");

// 4. Card Name Lookup for Battle Log Linkage
assert.equal(DATA.getCardByNameZh("希里")?.id, 3);
assert.equal(DATA.getCardByNameZh("藍衣鐵衛突擊隊")?.id, 28);

console.log("ALL UNIT TESTS PASSED (84 cards audited, Ciri/Geralt hero+muster verified, engine breakdown verified, batched mulligan limit verified)");
