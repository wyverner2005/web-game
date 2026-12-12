// Citadels Classic 2000 + The Dark City — Information Set MCTS (IS-MCTS) for Master AI
// Strictly reconstructs plausible hidden-information worlds from `view` (viewFor) ONLY.
// Never reads raw engine state or hidden opponent data.

import { CHAR_BY_ID, buildDistrictDeck } from './data.js';
import { act, getLegalActions, getActivePid, viewFor } from './engine.js';
import { evaluatePlayerPosition } from './ai.js';

function shuffleCopy(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Reconstruct a legal determinized full engine state consistent with `view`
function determinizeStateFromView(view, viewerPid) {
  const fullDeck = buildDistrictDeck(view.useDarkCityDistricts);
  const usedUids = new Set();

  for (const p of view.players) {
    for (const d of p.city) usedUids.add(d.uid);
    for (const c of p.hand) usedUids.add(c.uid);
  }
  if (view.pending?.cards) {
    for (const c of view.pending.cards) usedUids.add(c.uid);
  }

  const remainingPool = shuffleCopy(fullDeck.filter(c => !usedUids.has(c.uid)));

  // Assign plausible hidden hands to opponents
  const players = view.players.map(p => {
    const hand = p.id === viewerPid
      ? p.hand.map(c => ({ ...c }))
      : remainingPool.splice(0, p.handCount);
    return {
      id: p.id,
      name: p.name,
      isHuman: p.isHuman,
      accent: p.accent,
      gold: p.gold,
      hand,
      city: p.city.map(d => ({ ...d, museumCards: Array(d.museumCount || 0).fill({ uid: 'm', id: 'tavern', cost: 1, vp: 1, color: 'green' }) })),
      chosenChars: [...p.chosenChars],
      revealedChars: [...p.revealedChars],
      completedRound: p.completedRound
    };
  });

  // Assign plausible hidden characters to opponents consistent with faceUp, viewer's chars & revealed chars
  const knownChars = new Set([
    ...(view.draft?.faceUp || []),
    ...(view.draft?.pool || []),
    ...(view.players[viewerPid]?.chosenChars || [])
  ]);
  for (const p of players) {
    for (const cid of p.revealedChars) {
      if (!p.chosenChars.includes(cid)) p.chosenChars.push(cid);
      knownChars.add(cid);
    }
  }
  const hiddenCharPool = shuffleCopy(view.characterSet.filter(cid => !knownChars.has(cid)));
  for (const p of players) {
    if (p.id === viewerPid) continue;
    const needed = view.players[p.id].unrevealedCharCount;
    for (let i = 0; i < needed && hiddenCharPool.length > 0; i++) {
      p.chosenChars.push(hiddenCharPool.pop());
    }
  }

  let draft = null;
  if (view.draft) {
    const queue = [];
    for (let i = 0; i < view.draft.queueLength; i++) {
      queue.push({ seat: (view.crownOwner + i) % players.length, action: 'pick' });
    }
    if (view.draft.currentSeat !== null && view.draft.queueIdx < queue.length) {
      queue[view.draft.queueIdx] = { seat: view.draft.currentSeat, action: view.draft.currentAction };
    }
    draft = {
      rules: { ...view.draft.rules },
      pool: [...view.draft.pool],
      faceUp: [...view.draft.faceUp],
      faceDown: hiddenCharPool.slice(0, view.draft.faceDownCount),
      queue,
      queueIdx: view.draft.queueIdx,
      currentSeat: view.draft.currentSeat,
      currentAction: view.draft.currentAction,
      lastPlayerBonusAdded: false
    };
  }

  return {
    appVersion: view.appVersion,
    schemaVersion: view.schemaVersion,
    gameId: view.gameId,
    seed: (Math.random() * 0xffffffff) >>> 0,
    mode: view.mode,
    preset: view.preset,
    ruleMode: view.ruleMode,
    useDarkCityDistricts: view.useDarkCityDistricts,
    characterSet: [...view.characterSet],
    baseWinTarget: view.baseWinTarget,
    bellTowerActive: view.bellTowerActive,
    bellTowerOwner: null,
    difficulty: view.difficulty,
    round: view.round,
    phase: view.phase,
    crownOwner: view.crownOwner,
    firstCompletedBy: view.firstCompletedBy,
    finalRound: view.finalRound,
    deck: remainingPool,
    players,
    draft,
    roundState: view.roundState ? { ...view.roundState, queenPaid: false } : null,
    turn: view.turn ? { ...view.turn } : null,
    pending: view.pending && !view.pending.hidden ? JSON.parse(JSON.stringify(view.pending)) : null,
    scores: null,
    winnerPids: [],
    logs: [],
    logSeq: 0,
    stats: { ...view.stats }
  };
}

function relativeUtility(simState, myPid) {
  const v = viewFor(simState, myPid);
  if (simState.phase === 'gameover' && simState.scores) {
    const myRow = simState.scores.find(s => s.pid === myPid);
    const bestOpp = Math.max(...simState.scores.filter(s => s.pid !== myPid).map(s => s.total));
    return (myRow ? myRow.total : 0) - bestOpp + (simState.winnerPids.includes(myPid) ? 25 : 0);
  }
  const myEval = evaluatePlayerPosition(v, myPid);
  const bestOpp = Math.max(...v.players.filter(p => p.id !== myPid).map(p => evaluatePlayerPosition(v, p.id)));
  return myEval - bestOpp;
}

// IS-MCTS action selector with UCB1 across determinized information sets
export function masterSelectAction(view, pid, legalActions, fallbackHeuristic) {
  if (legalActions.length <= 1) return legalActions[0] || null;

  // Fast path for trivial/forced decisions
  if (legalActions[0].type === 'ballroom_salute') {
    return legalActions.find(a => a.polite) || legalActions[0];
  }
  if (legalActions.length > 14) {
    // Prune candidate set to top 10 using heuristic ordering for mobile responsiveness
    const scored = legalActions.map(a => {
      let p = 0;
      if (a.type === 'take_income' || a.type === 'abbot_tax') p += 20;
      if (a.type === 'build') p += 12 + (a.cost || 0);
      if (a.type === 'warlord_destroy' || a.type === 'diplomat_swap') p += 8;
      if (a.type === 'end_turn') p += 5;
      return { a, p };
    }).sort((x, y) => y.p - x.p).slice(0, 10).map(x => x.a);
    legalActions = scored;
  }

  const stats = legalActions.map(action => ({ action, visits: 0, totalVal: 0 }));
  const totalSimulations = Math.min(28, Math.max(12, legalActions.length * 3));
  const rolloutDepth = 10;

  for (let sim = 0; sim < totalSimulations; sim++) {
    // UCB1 selection over root actions
    let chosenIdx = 0;
    let bestUCB = -Infinity;
    for (let i = 0; i < stats.length; i++) {
      if (stats[i].visits === 0) {
        chosenIdx = i;
        break;
      }
      const mean = stats[i].totalVal / stats[i].visits;
      const explore = 2.4 * Math.sqrt(Math.log(sim + 1) / stats[i].visits);
      const ucb = mean + explore;
      if (ucb > bestUCB) { bestUCB = ucb; chosenIdx = i; }
    }

    // Determinize hidden world & execute candidate action
    let simState = determinizeStateFromView(view, pid);
    const next = act(simState, pid, stats[chosenIdx].action);
    if (next.error) {
      stats[chosenIdx].visits += 1;
      stats[chosenIdx].totalVal -= 100;
      continue;
    }
    simState = next;

    // Short heuristic rollout to end of round or fixed depth
    const startRound = simState.round;
    for (let step = 0; step < rolloutDepth && simState.phase !== 'gameover'; step++) {
      if (simState.round > startRound) break;
      const activePid = getActivePid(simState);
      if (activePid === null) break;
      const acts = getLegalActions(simState, activePid);
      if (acts.length === 0) break;
      const v = viewFor(simState, activePid);
      const chosen = fallbackHeuristic(v, activePid, acts, 'hard');
      const res = act(simState, activePid, chosen);
      if (res.error) break;
      simState = res;
    }

    const val = relativeUtility(simState, pid);
    stats[chosenIdx].visits += 1;
    stats[chosenIdx].totalVal += val;
  }

  stats.sort((a, b) => (b.totalVal / Math.max(1, b.visits)) - (a.totalVal / Math.max(1, a.visits)));
  return stats[0].action;
}
