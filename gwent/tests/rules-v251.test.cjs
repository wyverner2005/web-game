// Exercises the existing engine entry points against representative battlefield states.
const assert = require("node:assert/strict");

global.window = global;
require("../data/gwent-data.js");
require("../js/engine.js");

const E = window.GwentEngine;
let uid = 1000;
const card = (cardId, controller = "player") => ({ uid: `c${uid++}`, cardId, controller, originalOwner: controller });
function match() {
  const state = E.createMatch("realms", "nilfgaard", "normal");
  E.startRound1WithStarter(state, "player");
  for (const side of Object.values(state.players)) {
    side.hand = [];
    side.deck = [];
  }
  return state;
}

function play(state, side, id, options) {
  state.activeSide = side;
  const instance = card(id, side);
  state.players[side].hand.push(instance);
  assert.equal(E.playCard(state, side, instance.uid, options).ok, true);
  return instance;
}

{
  const state = match();
  state.players.player.deck.push(card(28), card(29));
  const spy = play(state, "player", 41);
  assert.ok(state.players.ai.rows.close.cards.some(c => c.uid === spy.uid));
  assert.equal(state.players.player.hand.length, 2);
  assert.ok(E.drainEvents(state).some(event => event.type === "CARD_PLAYED" && event.payload.cardUid === spy.uid));
}

{
  const state = match();
  const target = card(28);
  const hero = card(3);
  state.players.player.grave.push(target, hero);
  play(state, "player", 32);
  assert.equal(state.pendingAction.type, "medic");
  assert.deepEqual(E.getRevivableUnits(state, "player").map(c => c.uid), [target.uid]);
  assert.equal(E.resolvePendingAction(state, { uid: target.uid }).ok, true);
  assert.equal(state.players.player.rows.close.cards[0].uid, target.uid);
}

{
  const state = match();
  state.players.player.deck.push(card(99));
  state.players.player.hand.push(card(100));
  play(state, "player", 98);
  const units = state.players.player.rows.close.cards;
  assert.equal(units.length, 3);
  assert.equal(new Set(units.map(c => c.uid)).size, 3);
  assert.equal(E.getRowScore(state, "player", "close"), 12);
  assert.ok(units.every(c => E.getCardStrengthBreakdown(state, "player", "close", c).steps.every(st => st.key !== "bond")));
}

{
  const state = match();
  const troops = [card(28), card(28), card(28)];
  const hero = card(51);
  state.players.ai.hand.push(card(54, "ai"));
  state.players.player.hand.push(card(54));
  state.players.player.rows.close.cards.push(...troops, hero);
  play(state, "player", 5, { targetRow: "close" });
  assert.equal(E.getCardEffectiveStrength(state, "player", "close", troops[0]), 24);
  play(state, "player", 17, { targetRow: "close" });
  assert.equal(E.getCardEffectiveStrength(state, "player", "close", troops[0]), 26);
  play(state, "ai", 2);
  const breakdown = E.getCardStrengthBreakdown(state, "player", "close", troops[0]);
  assert.deepEqual(breakdown.steps.map(step => [step.key, step.value]), [
    ["base", 4], ["weather", 1], ["bond", 3], ["morale", 4], ["horn", 8]
  ]);
  assert.equal(E.getCardEffectiveStrength(state, "player", "close", hero), 10);
  assert.ok(!E.getDecoyTargets(state, "player").some(entry => entry.card.uid === hero.uid));
  const decoy = play(state, "player", 1, { decoyTargetUid: troops[1].uid });
  assert.equal(state.players.player.rows.close.cards[1].uid, decoy.uid);
  assert.equal(state.players.player.hand.at(-1).uid, troops[1].uid);
  assert.equal(E.getRowScore(state, "player", "close"), 24);
  play(state, "player", 4);
  assert.equal(state.weather.frost, null);
  play(state, "ai", 10);
  assert.ok(state.players.player.rows.close.cards.some(c => c.uid === hero.uid));
  assert.equal(state.players.player.rows.close.cards.filter(c => c.cardId === 28).length, 0);
}

console.log("PASSED: spy, medic, muster, bond, morale, horn, weather, hero immunity, Decoy and Scorch.");
