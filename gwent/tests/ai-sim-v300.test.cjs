#!/usr/bin/env node
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const GWENT_DIR = path.resolve(__dirname, "..");
const ctx = { window: {}, console, Math, Date, JSON, Object, Array, Number, String, Boolean, Set, Map };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(GWENT_DIR, "data/gwent-data.js"), "utf8"), ctx);
vm.runInContext(fs.readFileSync(path.join(GWENT_DIR, "js/engine.js"), "utf8"), ctx);
vm.runInContext(fs.readFileSync(path.join(GWENT_DIR, "js/ai.js"), "utf8"), ctx);

const D = ctx.window.GWENT_DATA;
const E = ctx.window.GwentEngine;
const AI = ctx.window.GwentAI;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FACTIONS = ["realms", "nilfgaard", "monsters", "scoiatael", "skellige"];
const GAMES_PER_MATCHUP = 20; // 25 matchups * 20 = 500 matches!
const stats = {
  totalMatches: 0,
  illegalMoves: 0,
  deadlocks: 0,
  exceptions: 0,
  totalRounds: 0,
  totalDecisions: 0,
  totalDecisionMs: 0,
  winsByFaction: Object.fromEntries(FACTIONS.map(f => [f, { wins: 0, losses: 0, draws: 0 }])),
  abilities: { berserker_transform: 0, avenger: 0, faction_skellige: 0, mardroeme: 0, skellige_crach: 0, weather_storm: 0 }
};

let seedCounter = 20260300;
const tStart = Date.now();

for (const f1 of FACTIONS) {
  for (const f2 of FACTIONS) {
    for (let g = 0; g < GAMES_PER_MATCHUP; g++) {
      seedCounter++;
      const seededRng = mulberry32(seedCounter);
      E.setRng(seededRng);

      try {
        const l1List = D.getFactionLeaders(f1, "complete");
        const l2List = D.getFactionLeaders(f2, "complete");
        const l1 = l1List[g % l1List.length].id;
        const l2 = l2List[(g + 1) % l2List.length].id;
        const diff = g % 3 === 0 ? "hard" : (g % 3 === 1 ? "normal" : "easy");

        const st = E.createMatch(f1, f2, diff, { playerLeaderId: l1, aiLeaderId: l2, contentSet: "complete" });
        AI.performMulligan(st, "player");
        AI.performMulligan(st, "ai");
        E.finishMulligan(st, () => 0);
        if (st.phase === "choose_first") {
          E.startRound1WithStarter(st, seededRng() < 0.5 ? "player" : "ai");
        }

        let safetySteps = 0;
        while (st.phase !== "match_end" && safetySteps < 200) {
          safetySteps++;
          if (st.phase === "round_end") {
            E.startNextRound(st);
            continue;
          }
          if (st.phase === "playing") {
            const side = st.activeSide;
            const d0 = Date.now();
            const res = AI.executeTurn(st, side);
            stats.totalDecisionMs += (Date.now() - d0);
            stats.totalDecisions++;
            if (res && res.ok === false) stats.illegalMoves++;
          }
          // Drain and count events
          const evs = E.drainEvents(st);
          for (const ev of evs) {
            if (ev.type === "ABILITY_TRIGGERED" && ev.payload && stats.abilities[ev.payload.ability] != null) {
              stats.abilities[ev.payload.ability]++;
            }
            if (ev.type === "WEATHER_CHANGED" && ev.payload && ev.payload.weatherType === "storm") {
              stats.abilities.weather_storm++;
            }
          }
        }

        if (st.phase !== "match_end") {
          stats.deadlocks++;
        } else {
          stats.totalMatches++;
          stats.totalRounds += st.roundHistory.length;
          if (st.winner === "player") {
            stats.winsByFaction[f1].wins++;
            stats.winsByFaction[f2].losses++;
          } else if (st.winner === "ai") {
            stats.winsByFaction[f2].wins++;
            stats.winsByFaction[f1].losses++;
          } else {
            stats.winsByFaction[f1].draws++;
            stats.winsByFaction[f2].draws++;
          }
        }
      } catch (err) {
        stats.exceptions++;
        console.error(`Exception in ${f1} vs ${f2} seed=${seedCounter}:`, err.message);
      }
    }
  }
}

E.resetRng();
const elapsed = Date.now() - tStart;
const summary = {
  totalMatches: stats.totalMatches,
  elapsedMs: elapsed,
  avgRounds: +(stats.totalRounds / Math.max(1, stats.totalMatches)).toFixed(2),
  avgDecisionMs: +(stats.totalDecisionMs / Math.max(1, stats.totalDecisions)).toFixed(3),
  illegalMoves: stats.illegalMoves,
  deadlocks: stats.deadlocks,
  exceptions: stats.exceptions,
  winRates: Object.fromEntries(FACTIONS.map(f => {
    const r = stats.winsByFaction[f];
    const tot = r.wins + r.losses + r.draws;
    return [f, { ...r, winRatePct: +((r.wins / Math.max(1, tot)) * 100).toFixed(1) }];
  })),
  abilitiesTriggered: stats.abilities
};

console.log(JSON.stringify(summary, null, 2));
if (stats.totalMatches !== 500 || stats.illegalMoves > 0 || stats.deadlocks > 0 || stats.exceptions > 0) {
  process.exit(1);
}
console.log("PASSED: 500/500 seeded AI matches completed with 0 illegal moves, 0 deadlocks, 0 exceptions!");
