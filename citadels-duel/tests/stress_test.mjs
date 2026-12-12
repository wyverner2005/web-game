// 500-Game Deterministic AI Stress Test & Cross-Tier Benchmark (P2-02)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { APP_VERSION } from '../js/data.js';
import { createGame, createSeededRng, applyAction, calculateScores } from '../js/engine.js';
import { chooseAIAction } from '../js/ai.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function totalGold(state) {
  return state.supplyGold + state.players[0].gold + state.players[1].gold + state.city.reduce((s, t) => s + (t.gold || 0), 0);
}

const MATCHUPS = [
  ['easy', 'normal', 80],
  ['normal', 'hard', 80],
  ['hard', 'master', 60],
  ['easy', 'hard', 60],
  ['easy', 'master', 50],
  ['normal', 'master', 50],
  ['easy', 'easy', 30],
  ['normal', 'normal', 30],
  ['hard', 'hard', 30],
  ['master', 'master', 30],
]; // Total = 500 games!

const summary = {
  appVersion: APP_VERSION,
  totalGames: 0,
  completedGames: 0,
  illegalActions: 0,
  infiniteLoops: 0,
  resourceErrors: 0,
  abnormalEndings: 0,
  majorityStartWins: 0,
  minorityStartWins: 0,
  draws: 0,
  totalSteps: 0,
  elapsedMs: 0,
  matchups: {}
};

const t0 = Date.now();
let seedCursor = 20260001;

for (const [d0, d1, count] of MATCHUPS) {
  const key = `${d0}_vs_${d1}`;
  const rec = { p0Wins: 0, p1Wins: 0, draws: 0, avgRounds: 0, avgSteps: 0, games: count };
  let roundsSum = 0;
  let stepsSum = 0;

  for (let i = 0; i < count; i++) {
    // Alternate seats every odd game so first/second bias cancels out cleanly
    const swap = i % 2 === 1;
    const diffP0 = swap ? d1 : d0;
    const diffP1 = swap ? d0 : d1;
    const seed = seedCursor++;
    const rng = createSeededRng(seed);
    const st = createGame({ mode: 'ai', difficulty: diffP1, seed });
    const startMajoritySeat = st.players[0].councilSeats === 5 ? 0 : 1;

    summary.totalGames++;
    let steps = 0;
    const MAX_STEPS = 400;

    while (st.phase !== 'gameover' && steps < MAX_STEPS) {
      steps++;
      let actor = st.activePlayer;
      if (st.phase === 'setup_unique') actor = st.draft.setupUniqueDone[0] ? 1 : 0;
      else if (st.phase === 'draft_keep2') actor = st.draft.step1Done[0] ? 1 : 0;
      else if (st.phase === 'draft_discard1') actor = st.draft.step2Done[0] ? 1 : 0;

      const diff = actor === 0 ? diffP0 : diffP1;
      const action = chooseAIAction(st, actor, diff, rng);
      try {
        applyAction(st, action);
      } catch (err) {
        summary.illegalActions++;
        throw new Error(`Illegal action in ${key} seed=${seed} step=${steps}: ${err.message}`);
      }

      if (totalGold(st) !== 25 || st.players[0].councilSeats + st.players[1].councilSeats !== 9 || st.players[0].gold < 0 || st.players[1].gold < 0 || st.supplyGold < 0) {
        summary.resourceErrors++;
        throw new Error(`Resource invariant broken in ${key} seed=${seed} step=${steps}`);
      }
    }

    if (st.phase !== 'gameover') {
      summary.infiniteLoops++;
      throw new Error(`Infinite loop detected in ${key} seed=${seed}`);
    }
    if (st.city.length !== 16) {
      summary.abnormalEndings++;
      throw new Error(`Abnormal ending (tiles=${st.city.length}) in ${key} seed=${seed}`);
    }

    summary.completedGames++;
    summary.totalSteps += steps;
    roundsSum += st.round;
    stepsSum += steps;

    const sc = calculateScores(st);
    if (sc.winner === null) {
      rec.draws++;
      summary.draws++;
    } else {
      if (sc.winner === startMajoritySeat) summary.majorityStartWins++;
      else summary.minorityStartWins++;

      const logicalWinner = swap ? (1 - sc.winner) : sc.winner;
      if (logicalWinner === 0) rec.p0Wins++;
      else rec.p1Wins++;
    }
  }

  rec.avgRounds = Number((roundsSum / count).toFixed(2));
  rec.avgSteps = Number((stepsSum / count).toFixed(1));
  summary.matchups[key] = rec;
  console.log(`✅ ${key} (${count} games): ${d0} ${rec.p0Wins}W (${((rec.p0Wins / count) * 100).toFixed(1)}%) vs ${d1} ${rec.p1Wins}W (${((rec.p1Wins / count) * 100).toFixed(1)}%) | avg ${rec.avgRounds} rounds`);
}

summary.elapsedMs = Date.now() - t0;
const outPath = path.join(ROOT, 'tests', 'stress_results.json');
fs.writeFileSync(outPath, JSON.stringify(summary, null, 2));

console.log(`\n========================================`);
console.log(`500-Game AI Stress Test Summary (v${APP_VERSION})`);
console.log(`Total: ${summary.completedGames}/${summary.totalGames} completed in ${(summary.elapsedMs / 1000).toFixed(2)}s`);
console.log(`Errors: illegal=${summary.illegalActions}, loops=${summary.infiniteLoops}, resource=${summary.resourceErrors}, abnormal=${summary.abnormalEndings}`);
console.log(`Start Advantage: 5-seat(2g) ${summary.majorityStartWins}W (${((summary.majorityStartWins / summary.totalGames) * 100).toFixed(1)}%) vs 4-seat(4g) ${summary.minorityStartWins}W (${((summary.minorityStartWins / summary.totalGames) * 100).toFixed(1)}%) | Draws: ${summary.draws}`);
console.log(`========================================`);
assert.equal(summary.completedGames, 500);
assert.equal(summary.illegalActions, 0);
assert.equal(summary.infiniteLoops, 0);
assert.equal(summary.resourceErrors, 0);
assert.equal(summary.abnormalEndings, 0);
