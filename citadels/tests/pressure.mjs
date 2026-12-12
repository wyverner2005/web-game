// Automated AI Fairness & Multi-Player Full-Game Stress Test
// Verifies: zero deadlocks, zero infinite loops, zero illegal actions, and 100% viewFor() fairness across 2-8 players & all 4 AI tiers.

import assert from 'node:assert/strict';
import { createGame, act, viewFor, getLegalActions, getActivePid } from '../js/engine.js';
import { selectAIAction } from '../js/ai.js';

const totalGames = Math.max(12, Number(process.argv[2] || 40));
const presets = ['classic', 'dark_city', 'dark_city_full'];
const difficulties = ['easy', 'normal', 'hard', 'master'];

let completed = 0;
let totalSteps = 0;
let maxStepsSeen = 0;
const winByPreset = {};

console.log(`=== Citadels Classic Pressure & AI Fairness Test (${totalGames} full games) ===`);

const t0 = Date.now();
for (let g = 0; g < totalGames; g++) {
  const playerCount = 2 + (g % 7); // 2..8 players
  const preset = presets[g % presets.length];
  const difficulty = difficulties[g % difficulties.length];
  const ruleMode = (g % 5 === 0) ? 'quick' : 'official';

  let state = createGame({
    playerCount,
    preset,
    difficulty,
    ruleMode,
    targetDistricts: 6,
    humanSeats: [],
    seed: 90000 + g * 31
  });

  let steps = 0;
  const MAX_STEPS = 1400;

  while (state.phase !== 'gameover' && steps < MAX_STEPS) {
    const pid = getActivePid(state);
    assert(pid !== null, `Game ${g}: activePid is null while phase=${state.phase}`);
    const legal = getLegalActions(state, pid);
    assert(legal.length > 0, `Game ${g}: zero legal actions for pid=${pid} phase=${state.phase}`);

    // STRICT FAIRNESS: AI receives ONLY sanitized viewFor(state, pid)
    const view = viewFor(state, pid);
    assert.equal(view.seed, undefined, 'viewFor leaked seed');
    assert.equal(view.deck, undefined, 'viewFor leaked deck');
    for (const p of view.players) {
      if (p.id !== pid) {
        assert.equal(p.hand.length, 0, 'viewFor leaked opponent hand');
        assert.equal(p.chosenChars.length, 0, 'viewFor leaked opponent chosenChars');
      }
    }

    const chosen = selectAIAction(view, pid, legal, difficulty);
    assert(chosen, `Game ${g}: AI returned null action`);
    const next = act(state, pid, chosen);
    assert(!next.error, `Game ${g} (${playerCount}P ${preset} ${difficulty}): illegal AI action ${JSON.stringify(chosen)} -> ${next.error}`);
    state = next;
    steps++;
  }

  assert.equal(state.phase, 'gameover', `Game ${g} (${playerCount}P ${preset} ${difficulty}) hit MAX_STEPS without ending!`);
  assert(state.scores && state.scores.length === playerCount, `Game ${g}: missing final scores`);
  assert(state.winnerPids.length >= 1, `Game ${g}: missing winner`);

  completed++;
  totalSteps += steps;
  if (steps > maxStepsSeen) maxStepsSeen = steps;
  winByPreset[preset] = (winByPreset[preset] || 0) + 1;
}

const elapsedMs = Date.now() - t0;
console.log(`  [PASS] Completed ${completed}/${totalGames} full games (2-8P, all presets, all 4 AI tiers incl. IS-MCTS)`);
console.log(`  [INFO] Total actions: ${totalSteps} | Avg steps/game: ${(totalSteps / completed).toFixed(1)} | Max steps: ${maxStepsSeen} | Elapsed: ${elapsedMs}ms`);
console.log(`  [INFO] Breakdown by preset:`, winByPreset);
