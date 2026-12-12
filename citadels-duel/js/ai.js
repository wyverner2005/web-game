// Four-Tier Fair AI Engine for Citadels Duel
// Strictly operates ONLY on sanitizeStateForPlayer(state, aiIdx) — zero cheating or peeking!
// Levels: easy | normal (default) | hard | master (ISMCTS + Hidden-Info Determinization)

import { DISTRICT_BY_ID, CHAR_BY_ID, CHARACTERS } from './data.js';
import {
  cloneState,
  sanitizeStateForPlayer,
  applyAction,
  getLegalBuildCoords,
  getEffectiveBuildCost,
  getAvailableBuildSources,
  getOrthogonalNeighbors,
  getCapturableDistricts,
  getMerchantEligibleTiles,
  getStealableGoldTiles,
  isTileProtected,
  getTileValue,
  countOwnedColor,
  countOwnedDistinctColors,
  playerControlsDistrict,
  calculateScores
} from './engine.js';

// ============================================================
// Static Board Evaluation (from aiIdx perspective, public info)
// ============================================================
export function evaluatePosition(pubState, aiIdx) {
  const opp = 1 - aiIdx;
  if (pubState.phase === 'gameover') {
    const res = calculateScores(pubState);
    if (res.winner === aiIdx) return 10000 + (res.breakdown[aiIdx].total - res.breakdown[opp].total) * 20;
    if (res.winner === opp) return -10000 + (res.breakdown[aiIdx].total - res.breakdown[opp].total) * 20;
    return 0;
  }

  const scores = calculateScores(pubState).breakdown;
  const myS = scores[aiIdx];
  const opS = scores[opp];
  const progress = pubState.city.length / 16; // 0.125 -> 1.0

  // Core VP difference (grows even more dominant near endgame)
  let val = (myS.total - opS.total) * (10 + progress * 12);

  // Council majority advantage (huge value because Expansion gives +3 gold + build!)
  const mySeats = pubState.players[aiIdx].councilSeats;
  const opSeats = pubState.players[opp].councilSeats;
  val += (mySeats - opSeats) * (2.6 - progress * 0.8);
  if (mySeats >= 5) val += 5.5 * (1.15 - progress * 0.6);
  else val -= 5.5 * (1.15 - progress * 0.6);

  // Personal gold flexibility (worth more early/mid game, tiebreaker at endgame)
  const goldWeight = 1.65 - progress * 0.9;
  val += (pubState.players[aiIdx].gold - pubState.players[opp].gold) * goldWeight;

  // Protected high-value tiles bonus & exposed high-value tiles penalty
  for (const t of pubState.city) {
    const tileVal = getTileValue(t);
    const prot = isTileProtected(pubState, t);
    if (t.owner === aiIdx) {
      val += prot ? tileVal * 0.55 : -Math.max(0, tileVal - 3) * 0.45;
      if (t.id === 'library') val += (1 - progress) * 4.0;
      if (t.id === 'school_of_magic') val += (1 - progress) * 4.5;
      if (t.id === 'ivory_tower') val += 2.2;
    } else {
      val -= prot ? tileVal * 0.45 : -Math.max(0, tileVal - 3) * 0.35;
    }
  }

  // Distinct color synergy (for Queen)
  val += (countOwnedDistinctColors(pubState, aiIdx) - countOwnedDistinctColors(pubState, opp)) * 0.8;

  return val;
}

// ============================================================
// Hidden-Information Deduction: Probability distribution of opponent's active characters
// Uses ONLY: (1) AI's own known cards, (2) AI's passedOut cards from draft step 1,
// (3) already revealed or assassinated opponent cards.
// ============================================================
function estimateOpponentCharProbs(pubState, aiIdx) {
  const opp = 1 - aiIdx;
  const myKnown = new Set([
    ...pubState.players[aiIdx].activeChars,
    ...pubState.players[aiIdx].keptFromStep1
  ]);
  const oppRevealed = new Set(pubState.players[opp].revealedChars);
  const oppDead = new Set(pubState.players[opp].assassinatedChars);
  const passedToOpp = new Set(pubState.players[aiIdx].passedOut || []);

  const probs = {};
  for (let cid = 1; cid <= 9; cid++) {
    if (myKnown.has(cid) || oppRevealed.has(cid) || oppDead.has(cid)) {
      probs[cid] = 0;
      continue;
    }
    // Opponent MUST keep at least 1 of the 2 cards we passed them!
    // So each unrevealed card we passed them has ~65-75% chance of being held,
    // while unknown cards from their initial 4 have ~30% chance.
    if (passedToOpp.has(cid)) {
      const otherPassedRevealed = [...passedToOpp].some(x => x !== cid && (oppRevealed.has(x) || oppDead.has(x)));
      probs[cid] = otherPassedRevealed ? 0.52 : 0.78;
    } else {
      probs[cid] = 0.28;
    }
  }
  return probs;
}

// Estimate how valuable a character is for a player right now
function scoreCharacterForPlayer(pubState, pIdx, cid) {
  const opp = 1 - pIdx;
  const gold = pubState.players[pIdx].gold;
  const oppGold = pubState.players[opp].gold;
  const remaining = 16 - pubState.city.length;

  switch (cid) {
    case 1: return 4.2 + (remaining <= 4 ? 2.5 : 0); // Assassin
    case 2: {
      const stealable = oppGold + getStealableGoldTiles(pubState).filter(t => t.owner === opp).reduce((s, t) => s + t.gold, 0);
      return 3.0 + Math.min(3, stealable) * 1.4;
    }
    case 3: { // King
      const noble = countOwnedColor(pubState, pIdx, 'noble', true);
      return 5.5 + noble * 2.4 + (pubState.players[pIdx].councilSeats < 5 ? 2.0 : 0.6);
    }
    case 4: { // Abbot
      const rel = countOwnedColor(pubState, pIdx, 'religious', true);
      return 4.5 + rel * 2.2 + (gold < oppGold ? 2.2 : 0);
    }
    case 5: { // Merchant
      const com = countOwnedColor(pubState, pIdx, 'commercial', true);
      return 5.8 + Math.min(2, com) * 2.4 + (gold <= 2 ? 2.5 : 0);
    }
    case 6: { // Architect
      const canDouble = gold >= 3 ? 3.5 : 0.5;
      const rushBonus = remaining <= 3 ? 4.2 : 0;
      return 4.8 + canDouble + rushBonus;
    }
    case 7: { // Diplomat
      const caps = getCapturableDistricts(pubState, pIdx, 'diplomat');
      const bestCap = caps.reduce((m, c) => Math.max(m, getTileValue(c.tile)), 0);
      return 4.6 + Math.max(2.6, bestCap * 1.9);
    }
    case 8: { // Warlord
      const caps = getCapturableDistricts(pubState, pIdx, 'warlord');
      const bestCap = caps.reduce((m, c) => Math.max(m, getTileValue(c.tile) * 2.1 - c.cost * 0.7), 0);
      return 4.5 + Math.max(2.0, bestCap);
    }
    case 9: { // Queen
      const dist = countOwnedDistinctColors(pubState, pIdx);
      return 3.8 + dist * 1.9 + (pubState.players[pIdx].councilSeats <= 5 ? 2.2 : 0.5);
    }
    default: return 3;
  }
}

// ============================================================
// Enumerate Legal Actions for Current SubPhase (using pubState)
// ============================================================
export function enumerateLegalActions(pubState, aiIdx) {
  const actions = [];
  const opp = 1 - aiIdx;

  if (pubState.phase === 'setup_unique') {
    const opts = pubState.players[aiIdx].uniqueDraftOptions;
    for (let i = 0; i < opts.length; i++) {
      for (let j = i + 1; j < opts.length; j++) {
        actions.push({ type: 'setup_unique', player: aiIdx, keepIds: [opts[i], opts[j]] });
      }
    }
    return actions;
  }

  if (pubState.phase === 'draft_keep2') {
    const hand = pubState.players[aiIdx].draftHand;
    for (let i = 0; i < hand.length; i++) {
      for (let j = i + 1; j < hand.length; j++) {
        actions.push({ type: 'draft_keep2', player: aiIdx, keepIds: [hand[i], hand[j]] });
      }
    }
    return actions;
  }

  if (pubState.phase === 'draft_discard1') {
    const hand = pubState.players[aiIdx].draftHand;
    for (const cid of hand) {
      actions.push({ type: 'draft_discard1', player: aiIdx, discardId: cid });
    }
    return actions;
  }

  const sp = pubState.subPhase;

  if (sp === 'unique_armory') {
    actions.push({ type: 'armory_move_guard', move: true });
    actions.push({ type: 'armory_move_guard', move: false });
    return actions;
  }

  if (sp === 'unique_thieves_den') {
    const tiles = getStealableGoldTiles(pubState);
    for (const t of tiles) actions.push({ type: 'thieves_den_take', x: t.x, y: t.y });
    if (actions.length === 0) actions.push({ type: 'skip' });
    return actions;
  }

  if (sp === 'unique_wishing_well') {
    actions.push({ type: 'skip' });
    if (pubState.players[aiIdx].gold >= 1) {
      const tempGold = pubState.players[aiIdx].gold - 1;
      const coords = getLegalBuildCoords(pubState);
      for (const s of getAvailableBuildSources(pubState, aiIdx)) {
        for (const c of coords) {
          if (getEffectiveBuildCost(pubState, aiIdx, s.districtId, c.x, c.y, 0) <= tempGold) {
            actions.push({ type: 'wishing_well_build', build: { ...s, x: c.x, y: c.y } });
          }
        }
      }
    }
    return actions;
  }

  if (sp === 'assassin_target') {
    const myChars = new Set(pubState.players[aiIdx].activeChars);
    for (let cid = 2; cid <= 9; cid++) {
      if (!myChars.has(cid)) actions.push({ type: 'assassin_target', targetCharId: cid });
    }
    return actions;
  }

  if (sp === 'thief_target') {
    const myChars = new Set(pubState.players[aiIdx].activeChars);
    for (let cid = 3; cid <= 9; cid++) {
      if (!myChars.has(cid) && pubState.resolve.assassinatedCharId !== cid) {
        actions.push({ type: 'thief_target', targetCharId: cid });
      }
    }
    if (actions.length === 0) actions.push({ type: 'skip' });
    return actions;
  }

  if (sp === 'thief_steal') {
    actions.push({ type: 'thief_steal_auto' });
    return actions;
  }

  if (sp === 'king_guard') {
    for (const t of pubState.city) {
      const actuallyMoved = !pubState.guardPos || pubState.guardPos.x !== t.x || pubState.guardPos.y !== t.y;
      if (actuallyMoved && pubState.supplyGold > 0 && t.owner === aiIdx) {
        actions.push({ type: 'king_move_guard', x: t.x, y: t.y, placeGold: true });
      } else {
        actions.push({ type: 'king_move_guard', x: t.x, y: t.y, placeGold: false });
      }
    }
    actions.push({ type: 'skip' });
    return actions;
  }

  if (sp === 'abbot_build' || sp === 'architect_build' || sp === 'expansion_majority_build' || sp === 'expansion_minority_choice') {
    const discount = sp === 'abbot_build'
      ? countOwnedColor(pubState, aiIdx, 'religious', true)
      : (sp === 'architect_build' && !pubState.resolve.architectDiscountUsed ? 1 : 0);

    const coords = getLegalBuildCoords(pubState);
    const gold = pubState.players[aiIdx].gold;
    for (const s of getAvailableBuildSources(pubState, aiIdx)) {
      for (const c of coords) {
        const cost = getEffectiveBuildCost(pubState, aiIdx, s.districtId, c.x, c.y, discount);
        if (cost <= gold) {
          actions.push({ type: 'build', useDiscount: discount > 0, build: { ...s, x: c.x, y: c.y } });
        }
      }
    }
    if (sp === 'expansion_minority_choice') {
      actions.push({ type: 'expansion_take2' });
    } else {
      actions.push({ type: 'skip' });
    }
    return actions;
  }

  if (sp === 'merchant_place') {
    const eligible = getMerchantEligibleTiles(pubState, aiIdx);
    const maxP = Math.min(2, eligible.length, pubState.supplyGold);
    if (maxP === 0) {
      actions.push({ type: 'skip' });
    } else if (maxP === 1) {
      for (const t of eligible) actions.push({ type: 'merchant_confirm', coords: [{ x: t.x, y: t.y }] });
    } else {
      for (let i = 0; i < eligible.length; i++) {
        for (let j = i + 1; j < eligible.length; j++) {
          actions.push({
            type: 'merchant_confirm',
            coords: [{ x: eligible[i].x, y: eligible[i].y }, { x: eligible[j].x, y: eligible[j].y }]
          });
        }
      }
    }
    return actions;
  }

  if (sp === 'diplomat_action') {
    actions.push({ type: 'diplomat_gain2' });
    for (const cap of getCapturableDistricts(pubState, aiIdx, 'diplomat')) {
      actions.push({ type: 'diplomat_capture', x: cap.tile.x, y: cap.tile.y });
    }
    return actions;
  }

  if (sp === 'warlord_action') {
    for (const cap of getCapturableDistricts(pubState, aiIdx, 'warlord')) {
      actions.push({ type: 'warlord_capture', x: cap.tile.x, y: cap.tile.y });
    }
    for (const t of pubState.city) {
      actions.push({ type: 'warlord_move_guard', x: t.x, y: t.y });
    }
    actions.push({ type: 'skip' });
    return actions;
  }

  return [{ type: 'skip' }];
}

// ============================================================
// Heuristic Action Scoring (used by Normal, Hard, and Master Rollouts)
// ============================================================
function scoreActionHeuristic(pubState, aiIdx, action, tier = 'normal') {
  const opp = 1 - aiIdx;
  const hardBonus = tier === 'hard' || tier === 'master' ? 1.0 : 0.35;

  if (action.type === 'setup_unique') {
    const weights = {
      school_of_magic: 9.5,
      library: 9.2,
      capitol: 8.8,
      imperial_treasury: 8.6,
      ivory_tower: 8.4,
      statue: 8.0,
      wishing_well: 7.8,
      armory: 7.4,
      thieves_den: 7.0,
      public_house: 6.4
    };
    return (weights[action.keepIds[0]] || 6) + (weights[action.keepIds[1]] || 6);
  }

  if (action.type === 'draft_keep2') {
    const kept = action.keepIds;
    const passed = pubState.players[aiIdx].draftHand.filter(id => !kept.includes(id));
    const myVal = scoreCharacterForPlayer(pubState, aiIdx, kept[0]) + scoreCharacterForPlayer(pubState, aiIdx, kept[1]);
    const oppThreat = scoreCharacterForPlayer(pubState, opp, passed[0]) + scoreCharacterForPlayer(pubState, opp, passed[1]);
    return myVal - oppThreat * (0.45 * hardBonus);
  }

  if (action.type === 'draft_discard1') {
    // Discard the least useful card (highest score = best discard choice)
    return -scoreCharacterForPlayer(pubState, aiIdx, action.discardId);
  }

  if (action.type === 'assassin_target' || action.type === 'thief_target') {
    const probs = estimateOpponentCharProbs(pubState, aiIdx);
    const pHit = probs[action.targetCharId] || 0.1;
    const impact = scoreCharacterForPlayer(pubState, opp, action.targetCharId);
    return pHit * (4 + impact * hardBonus);
  }

  if (action.type === 'build' || action.type === 'wishing_well_build') {
    const b = action.build;
    const def = DISTRICT_BY_ID[b.districtId];
    const discount = pubState.subPhase === 'abbot_build'
      ? countOwnedColor(pubState, aiIdx, 'religious', true)
      : (pubState.subPhase === 'architect_build' && !pubState.resolve.architectDiscountUsed ? 1 : 0);
    const cost = getEffectiveBuildCost(pubState, aiIdx, b.districtId, b.x, b.y, action.type === 'wishing_well_build' ? 0 : discount);
    const neighbors = getOrthogonalNeighbors(pubState, b.x, b.y);
    const sameColor = neighbors.filter(n => DISTRICT_BY_ID[n.id].type === def.type).length;
    const hasLib = playerControlsDistrict(pubState, aiIdx, 'library');
    const bonusGold = Math.min(pubState.supplyGold, sameColor * (hasLib ? 2 : 1));

    let sc = def.cost * 3.2 + bonusGold * 3.1 - cost * 1.15;
    // Protected by King's Guard right away?
    if (pubState.guardPos && Math.abs(b.x - pubState.guardPos.x) + Math.abs(b.y - pubState.guardPos.y) <= 1) {
      sc += 1.6 * hardBonus;
    }
    // Unique district bonus
    if (b.districtId === 'capitol') sc += 5.5;
    if (b.districtId === 'imperial_treasury') sc += 5.0;
    if (b.districtId === 'library') sc += 4.2 * (1 - pubState.city.length / 16);
    if (b.districtId === 'school_of_magic') sc += 4.8 * (1 - pubState.city.length / 16);
    if (b.districtId === 'ivory_tower') sc += 3.0;
    if (b.districtId === 'statue' && cost === 0) sc += 6.5;

    // Endgame 16th-tile check: if building ends game, evaluate exact victory!
    if (pubState.city.length === 15) {
      const sim = cloneState(pubState);
      try {
        applyAction(sim, action);
        const res = calculateScores(sim);
        if (res.winner === aiIdx) sc += 500;
        else sc -= 300;
      } catch (_) {}
    }
    return sc;
  }

  if (action.type === 'diplomat_capture') {
    const tile = pubState.city.find(t => t.x === action.x && t.y === action.y);
    const v = getTileValue(tile);
    // Flipping a tile swings VP by 2*v! Spending v seats costs v/2 VP + possible majority loss
    const keepMaj = (pubState.players[aiIdx].councilSeats - v) >= 5 ? 2.5 : -2.2;
    return v * 5.2 - v * 1.2 + keepMaj * hardBonus;
  }

  if (action.type === 'diplomat_gain2') {
    const flipsMaj = pubState.players[aiIdx].councilSeats < 5 && (pubState.players[aiIdx].councilSeats + 2) >= 5;
    return 4.5 + (flipsMaj ? 6.5 : 1.0);
  }

  if (action.type === 'warlord_capture') {
    const tile = pubState.city.find(t => t.x === action.x && t.y === action.y);
    const v = getTileValue(tile);
    const mil = countOwnedColor(pubState, aiIdx, 'military', true);
    const cost = Math.max(0, v - mil);
    return v * 5.5 - cost * 1.3;
  }

  if (action.type === 'king_move_guard' || action.type === 'warlord_move_guard') {
    // Protect maximum total value of own tiles (and avoid protecting enemy tiles)
    let protScore = 0;
    for (const t of pubState.city) {
      const dist = Math.abs(t.x - action.x) + Math.abs(t.y - action.y);
      if (dist <= 1) {
        const tv = getTileValue(t);
        protScore += t.owner === aiIdx ? tv * 1.6 : -tv * 0.65 * hardBonus;
      }
    }
    if (action.placeGold) protScore += 3.2;
    return protScore;
  }

  if (action.type === 'merchant_confirm') {
    let sc = 0;
    for (const c of action.coords) {
      const t = pubState.city.find(ct => ct.x === c.x && ct.y === c.y);
      if (t) sc += 3.0 + (isTileProtected(pubState, t) ? 1.8 : 0);
    }
    return sc;
  }

  if (action.type === 'expansion_take2') {
    return 4.2 + (pubState.players[aiIdx].gold <= 1 ? 3.5 : 0);
  }

  if (action.type === 'armory_move_guard') {
    return action.move ? 5.0 : 1.0;
  }

  if (action.type === 'thieves_den_take') {
    const t = pubState.city.find(ct => ct.x === action.x && ct.y === action.y);
    return t ? t.gold * (t.owner === opp ? 4.5 : 1.2) : 0;
  }

  if (action.type === 'skip') return 0.5;
  return 1.0;
}

// ============================================================
// Master AI: Determinized ISMCTS (Information Set MCTS)
// Samples plausible hidden opponent hands consistent with public info,
// runs UCB1 tree search + heuristic rollouts within a clean time budget.
// ============================================================
function determinizeState(pubState, aiIdx, rng = Math.random) {
  const sim = cloneState(pubState);
  const opp = 1 - aiIdx;

  // Fill unknown opponent active characters consistent with passedOut + remaining pool
  const probs = estimateOpponentCharProbs(pubState, aiIdx);
  const unknownSlots = sim.players[opp].activeChars.filter(c => c === null).length;
  if (unknownSlots > 0) {
    const candidates = Object.entries(probs)
      .filter(([, p]) => p > 0)
      .map(([id, p]) => ({ id: Number(id), w: p }));
    const chosen = [];
    for (let k = 0; k < unknownSlots && candidates.length > 0; k++) {
      const totalW = candidates.reduce((s, c) => s + c.w, 0);
      let r = rng() * totalW;
      let pickIdx = 0;
      for (let i = 0; i < candidates.length; i++) {
        r -= candidates[i].w;
        if (r <= 0) { pickIdx = i; break; }
      }
      chosen.push(candidates[pickIdx].id);
      candidates.splice(pickIdx, 1);
    }
    let ci = 0;
    sim.players[opp].activeChars = sim.players[opp].activeChars.map(c => (c === null ? (chosen[ci++] ?? 9) : c));
  }

  // Fill unknown opponent uniqueStand with random unused unique tiles
  const usedIds = new Set(sim.city.map(t => t.id).concat(sim.players[aiIdx].uniqueStand));
  const freeUniques = ['armory', 'capitol', 'imperial_treasury', 'ivory_tower', 'library', 'public_house', 'school_of_magic', 'statue', 'thieves_den', 'wishing_well']
    .filter(id => !usedIds.has(id));
  sim.players[opp].uniqueStand = sim.players[opp].uniqueStand.map(u => {
    if (u !== null) return u;
    return freeUniques.pop() || 'capitol';
  });

  // Fill unknown cards beneath basic district stacks
  const allBasic = [
    'noble_1', 'noble_2', 'noble_3', 'noble_4',
    'rel_1', 'rel_2', 'rel_3', 'rel_4',
    'com_1', 'com_2', 'com_3', 'com_4',
    'mil_1', 'mil_2', 'mil_3', 'mil_4'
  ];
  const visibleBasic = new Set(sim.city.map(t => t.id));
  for (const st of sim.districtRow) {
    if (st.length > 0 && st[st.length - 1]) visibleBasic.add(st[st.length - 1]);
  }
  const hiddenBasic = allBasic.filter(id => !visibleBasic.has(id));
  for (const st of sim.districtRow) {
    for (let i = 0; i < st.length - 1; i++) {
      if (st[i] === null) st[i] = hiddenBasic.pop() || 'noble_1';
    }
  }

  return sim;
}

function chooseMasterISMCTS(pubState, aiIdx, legalActions, budgetMs = 140) {
  if (legalActions.length <= 1) return legalActions[0];

  // For setup/draft phases, use enhanced heuristic + simulation lookahead
  if (pubState.phase === 'setup_unique' || pubState.phase === 'draft_keep2' || pubState.phase === 'draft_discard1') {
    return legalActions
      .map(a => ({ a, s: scoreActionHeuristic(pubState, aiIdx, a, 'master') }))
      .sort((x, y) => y.s - x.s)[0].a;
  }

  // Prune to top 10 candidate moves by heuristic to focus ISMCTS simulations deeply
  const scored = legalActions
    .map(a => ({ a, h: scoreActionHeuristic(pubState, aiIdx, a, 'master') }))
    .sort((x, y) => y.h - x.h)
    .slice(0, 10);

  const stats = scored.map(item => ({ action: item.a, h: item.h, visits: 0, totalReward: 0 }));
  const start = Date.now();
  let totalVisits = 0;
  const maxIters = 48;

  for (let iter = 0; iter < maxIters; iter++) {
    if (iter > 8 && Date.now() - start >= budgetMs) break;

    // UCB1 selection
    let chosenIdx = 0;
    let bestUCB = -Infinity;
    for (let i = 0; i < stats.length; i++) {
      const st = stats[i];
      if (st.visits === 0) {
        chosenIdx = i;
        break;
      }
      const mean = st.totalReward / st.visits;
      const ucb = mean + 1.15 * Math.sqrt(Math.log(totalVisits + 1) / st.visits);
      if (ucb > bestUCB) {
        bestUCB = ucb;
        chosenIdx = i;
      }
    }

    // Determinize hidden info and simulate 4 plies forward (or to gameover)
    const sim = determinizeState(pubState, aiIdx);
    try {
      applyAction(sim, stats[chosenIdx].action);
      let steps = 0;
      while (sim.phase !== 'gameover' && steps < 4) {
        // Stop rollout at next round draft boundary for crisp evaluation
        if (sim.phase === 'draft_keep2') break;
        const p = sim.activePlayer;
        const pPub = sanitizeStateForPlayer(sim, p);
        const acts = enumerateLegalActions(pPub, p);
        if (acts.length === 0) break;
        const bestAct = acts
          .map(a => ({ a, s: scoreActionHeuristic(pPub, p, a, 'hard') }))
          .sort((x, y) => y.s - x.s)[0].a;
        applyAction(sim, bestAct);
        steps++;
      }
      const rawEval = evaluatePosition(sim, aiIdx);
      // Squash to [-1, 1] for UCB stability
      const reward = Math.tanh(rawEval / 65);
      stats[chosenIdx].visits += 1;
      stats[chosenIdx].totalReward += reward;
      totalVisits += 1;
    } catch (_) {
      stats[chosenIdx].visits += 1;
      stats[chosenIdx].totalReward -= 1;
      totalVisits += 1;
    }
  }

  // Pick action with highest average reward + slight heuristic tie-break
  stats.sort((x, y) => {
    const mx = x.visits ? x.totalReward / x.visits : -99;
    const my = y.visits ? y.totalReward / y.visits : -99;
    return (my + y.h * 0.008) - (mx + x.h * 0.008);
  });
  return stats[0].action;
}

// ============================================================
// Main Entry Point: Choose AI Action
// ============================================================
export function chooseAIAction(fullState, aiIdx, difficulty = 'normal', rng = Math.random) {
  // CRITICAL FAIRNESS GATE: Strip ALL hidden opponent info before AI sees anything!
  const pubState = sanitizeStateForPlayer(fullState, aiIdx);
  const legal = enumerateLegalActions(pubState, aiIdx);
  if (legal.length === 0) return { type: 'skip' };
  if (legal.length === 1) return legal[0];

  if (difficulty === 'easy') {
    // 55% pick among top 4 heuristic moves, 45% random legal move
    const ranked = legal
      .map(a => ({ a, s: scoreActionHeuristic(pubState, aiIdx, a, 'normal') + (rng() - 0.5) * 6 }))
      .sort((x, y) => y.s - x.s);
    const pool = ranked.slice(0, Math.min(4, ranked.length));
    return pool[Math.floor(rng() * pool.length)].a;
  }

  if (difficulty === 'normal') {
    const ranked = legal
      .map(a => ({ a, s: scoreActionHeuristic(pubState, aiIdx, a, 'normal') + (rng() - 0.5) * 1.4 }))
      .sort((x, y) => y.s - x.s);
    return ranked[0].a;
  }

  if (difficulty === 'hard') {
    const ranked = legal
      .map(a => ({ a, s: scoreActionHeuristic(pubState, aiIdx, a, 'hard') + (rng() - 0.5) * 0.35 }))
      .sort((x, y) => y.s - x.s);
    return ranked[0].a;
  }

  // Master: ISMCTS
  return chooseMasterISMCTS(pubState, aiIdx, legal, 140);
}
