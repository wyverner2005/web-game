// Citadels Classic 2000 + The Dark City — 4-Tier Fair AI Engine
// STRICT FAIRNESS GUARANTEE: Every function accepts ONLY `view` (from viewFor) and `legalActions`.
// Zero access to hidden hands, unrevealed opponent characters, deck order, or PRNG seed.

import { CHAR_BY_ID, DIST_BY_ID } from './data.js';
import { masterSelectAction } from './search.js';

// Evaluate a player's visible position from `view`
export function evaluatePlayerPosition(view, pid) {
  const p = view.players[pid];
  if (!p) return 0;
  const target = view.activeWinTarget || 8;
  let score = 0;

  const colors = new Set();
  let hasHaunted = false;
  for (const d of p.city) {
    const def = DIST_BY_ID[d.id];
    score += (def ? def.vp : d.cost) * 2.2 + (d.beautified ? 2.2 : 0);
    if (d.id === 'haunted_city') hasHaunted = true;
    else colors.add(d.color);
    // Strategic value of key purple districts
    if (d.id === 'library' || d.id === 'observatory') score += 2.0;
    if (d.id === 'factory' || d.id === 'school_of_magic') score += 2.2;
    if (d.id === 'keep' || d.id === 'great_wall') score += 1.5;
    if (d.id === 'imperial_treasury') score += p.gold * 1.4;
    if (d.id === 'map_room') score += p.handCount * 1.3;
    if (d.id === 'museum') score += (d.museumCount || 0) * 2.2 + 1.5;
    if (d.id === 'wishing_well') score += p.city.filter(x => x.color === 'purple').length * 1.5;
  }

  // 5-color progress
  const effColors = Math.min(5, colors.size + (hasHaunted ? 1 : 0));
  if (effColors >= 5) score += 6.5;
  else score += effColors * 0.9;

  // Completion race bonus
  if (p.city.length >= target) {
    score += (view.firstCompletedBy === pid || view.firstCompletedBy === null) ? 8.5 : 4.2;
  } else {
    score += p.city.length * 1.4;
  }

  // Resources
  score += p.gold * 0.85 + Math.min(p.handCount, 6) * 0.65;
  if (view.crownOwner === pid) score += 0.9;
  return score;
}

// Predict likely character picks of opponents using ONLY public information in `view`
export function estimateThreatAndRoles(view, myPid) {
  const target = view.activeWinTarget || 8;
  const opponents = view.players.filter(p => p.id !== myPid);
  const leader = [...opponents].sort((a, b) =>
    evaluatePlayerPosition(view, b.id) - evaluatePlayerPosition(view, a.id)
  )[0] || opponents[0];

  const charWeights = {};
  const faceUpSet = new Set(view.draft?.faceUp || []);
  const myChars = new Set(view.players[myPid]?.chosenChars || []);
  const revealedSet = new Set(view.roundState?.revealedChars || []);

  for (const cid of view.characterSet) {
    if (faceUpSet.has(cid) || myChars.has(cid) || revealedSet.has(cid)) {
      charWeights[cid] = 0;
      continue;
    }
    let w = 1.0;
    for (const opp of opponents) {
      if (opp.unrevealedCharCount <= 0) continue;
      const isLead = opp.id === leader?.id ? 1.5 : 1.0;
      const nearWin = opp.city.length >= target - 2 ? 1.8 : 1.0;

      if (cid === 'architect' && opp.gold >= 5 && opp.handCount >= 2) w += 2.2 * isLead * nearWin;
      if (cid === 'merchant' && (opp.city.filter(d => d.color === 'green').length >= 1 || opp.gold <= 2)) w += 1.6 * isLead;
      if (cid === 'king' && (opp.city.filter(d => d.color === 'yellow').length >= 1 || opp.city.length >= target - 2)) w += 1.7 * isLead;
      if (cid === 'emperor' && opp.city.filter(d => d.color === 'yellow').length >= 1) w += 1.5 * isLead;
      if (cid === 'bishop' && (opp.city.length >= target - 2 || opp.city.filter(d => d.color === 'blue').length >= 1)) w += 1.5 * nearWin;
      if (cid === 'warlord' && opp.gold >= 3 && opp.city.filter(d => d.color === 'red').length >= 1) w += 1.4 * isLead;
      if (cid === 'diplomat' && opp.city.length >= 2) w += 1.3 * isLead;
      if (cid === 'alchemist' && opp.gold >= 4 && opp.handCount >= 1) w += 1.9 * isLead;
      if (cid === 'navigator' && (opp.gold <= 1 || opp.handCount <= 1)) w += 1.4;
      if (cid === 'magician' && opp.handCount <= 1) w += 1.7;
      if (cid === 'wizard' && opponents.some(o => o.handCount >= 3)) w += 1.4;
      if (cid === 'tax_collector' && view.players.length >= 4) w += 1.2;
      if (cid === 'artist' && opp.gold >= 2 && opp.city.length >= 3) w += 1.2 * isLead;
    }
    charWeights[cid] = w;
  }

  return { leader, charWeights };
}

function scoreDraftChoice(view, myPid, charId, difficulty) {
  const me = view.players[myPid];
  const ch = CHAR_BY_ID[charId];
  const target = view.activeWinTarget || 8;
  const opponents = view.players.filter(p => p.id !== myPid);
  const maxOppCity = Math.max(0, ...opponents.map(o => o.city.length));
  const maxOppGold = Math.max(0, ...opponents.map(o => o.gold));
  const maxOppHand = Math.max(0, ...opponents.map(o => o.handCount));

  let s = 10;
  const hasSchool = me.city.some(d => d.id === 'school_of_magic');
  const countColor = col => me.city.filter(d => d.color === col).length + (hasSchool ? 1 : 0);

  if (charId === 'assassin') {
    s += 5 + (maxOppCity >= target - 2 ? 7 : 2);
  } else if (charId === 'witch') {
    s += 6 + (me.gold >= 3 ? 4 : 1) + (maxOppCity >= target - 2 ? 5 : 2);
  } else if (charId === 'thief') {
    s += maxOppGold >= 4 ? 9 : 4;
  } else if (charId === 'tax_collector') {
    s += Math.min(8, view.players.length * 1.4);
  } else if (charId === 'magician') {
    s += (me.handCount <= 1 && maxOppHand >= 3) ? 10 : (me.handCount >= 3 ? 3 : 5);
  } else if (charId === 'wizard') {
    s += maxOppHand >= 2 ? (6 + (me.gold >= 3 ? 4 : 1)) : 2;
  } else if (charId === 'king') {
    s += 4 + countColor('yellow') * 3.2 + (me.city.length >= target - 2 ? 4 : 0);
  } else if (charId === 'emperor') {
    s += 3.5 + countColor('yellow') * 3.2 + 2.5;
  } else if (charId === 'bishop') {
    s += 3 + countColor('blue') * 3.2 + (me.city.length >= target - 2 ? 7 : 0);
  } else if (charId === 'abbot') {
    s += 3 + countColor('blue') * 3.0 + (maxOppGold > me.gold ? 3.5 : 0);
  } else if (charId === 'merchant') {
    s += 6.5 + countColor('green') * 3.2 + (me.gold <= 2 ? 3 : 0);
  } else if (charId === 'alchemist') {
    const bestBuildable = me.hand
      .filter(c => c.cost <= me.gold + 2 && !me.city.some(d => d.id === c.id))
      .reduce((m, c) => Math.max(m, c.cost), 0);
    s += 3 + bestBuildable * 2.2;
  } else if (charId === 'architect') {
    s += 4 + (me.gold >= 4 ? 7 : 1) + (me.city.length >= target - 3 ? 5 : 0);
  } else if (charId === 'navigator') {
    s += (me.gold <= 1 || me.handCount === 0) ? 9.5 : 2.5;
  } else if (charId === 'warlord') {
    s += 3 + countColor('red') * 3.0 + (maxOppCity >= target - 2 ? 6 : 1);
  } else if (charId === 'diplomat') {
    s += 3 + countColor('red') * 3.0 + (me.city.length >= 2 && maxOppCity >= 2 ? 5 : 1);
  } else if (charId === 'artist') {
    s += (me.gold >= 2 && me.city.length >= 2) ? 6.5 : 2;
  } else if (charId === 'queen') {
    s += view.players.length >= 5 ? 6 : 1;
  }

  // Slight noise on lower difficulties
  if (difficulty === 'easy') s += Math.random() * 14;
  else if (difficulty === 'normal') s += Math.random() * 3.5;
  else s += Math.random() * 0.8;

  return s;
}

function scoreCardForPlayer(view, me, card) {
  const def = DIST_BY_ID[card.id];
  const vp = def ? def.vp : card.cost;
  let val = vp * 2.0;

  // Avoid duplicates unless Quarry allows
  const isDup = me.city.some(d => d.id === card.id);
  if (isDup) val -= 6;

  // Color diversity for 5-color +3 bonus
  const existingColors = new Set(me.city.map(d => d.color));
  if (!existingColors.has(card.color)) val += 3.2;

  // Purple synergy
  if (card.id === 'dragon_gate' || card.id === 'university') val += 4.5;
  if (card.id === 'library' || card.id === 'observatory' || card.id === 'factory') val += 3.5;
  if (card.id === 'school_of_magic' || card.id === 'haunted_city') val += 3.0;
  if (card.id === 'imperial_treasury' && me.gold >= 3) val += 3.0;
  if (card.id === 'map_room' && me.handCount >= 3) val += 2.5;
  if (card.id === 'bell_tower' && me.city.length >= (view.activeWinTarget || 8) - 2) val += 4.0;
  if (card.id === 'lighthouse') val += 2.5;

  // Affordability bonus
  if (card.cost <= me.gold + 2) val += 1.8;
  return val;
}

export function chooseHeuristicAction(view, pid, legalActions, difficulty = 'normal') {
  if (!legalActions || legalActions.length === 0) return null;
  if (legalActions.length === 1) return legalActions[0];

  const me = view.players[pid];
  const target = view.activeWinTarget || 8;

  // ---- EASY: mostly legal & sensible with randomness ----
  if (difficulty === 'easy') {
    const polite = legalActions.find(a => a.type === 'ballroom_salute' && a.polite);
    if (polite) return Math.random() < 0.92 ? polite : legalActions[legalActions.length - 1];
    const income = legalActions.find(a => a.type === 'take_income');
    if (income) return income;
    const builds = legalActions.filter(a => a.type === 'build');
    if (builds.length > 0 && Math.random() < 0.78) {
      return builds[Math.floor(Math.random() * builds.length)];
    }
    const nonEnd = legalActions.filter(a => a.type !== 'end_turn');
    if (nonEnd.length > 0 && Math.random() < 0.65) {
      return nonEnd[Math.floor(Math.random() * nonEnd.length)];
    }
    return legalActions.find(a => a.type === 'end_turn') || legalActions[0];
  }

  // ---- BALLROOM ----
  const salute = legalActions.find(a => a.type === 'ballroom_salute' && a.polite);
  if (salute) return salute;

  // ---- DRAFT PICK / DISCARD ----
  if (legalActions[0].type === 'draft_pick') {
    let best = legalActions[0];
    let bestScore = -Infinity;
    for (const a of legalActions) {
      const sc = scoreDraftChoice(view, pid, a.charId, difficulty);
      if (sc > bestScore) { bestScore = sc; best = a; }
    }
    return best;
  }
  if (legalActions[0].type === 'draft_discard') {
    // Discard the character most dangerous to opponents or least helpful
    let best = legalActions[0];
    let bestScore = -Infinity;
    for (const a of legalActions) {
      const sc = scoreDraftChoice(view, pid, a.charId, difficulty);
      if (sc > bestScore) { bestScore = sc; best = a; }
    }
    return best;
  }

  // ---- PENDING SUB-DECISIONS ----
  if (legalActions[0].type === 'keep_card') {
    const cards = view.pending?.cards || [];
    let best = legalActions[0], bestVal = -Infinity;
    for (const a of legalActions) {
      const c = cards.find(x => x.uid === a.uid);
      const v = c ? scoreCardForPlayer(view, me, c) : 0;
      if (v > bestVal) { bestVal = v; best = a; }
    }
    return best;
  }
  if (legalActions[0].type === 'lighthouse_pick') {
    const cards = view.pending?.cards || [];
    let best = legalActions[0], bestVal = -Infinity;
    for (const a of legalActions) {
      const c = cards.find(x => x.uid === a.uid);
      const v = c ? scoreCardForPlayer(view, me, c) : 0;
      if (v > bestVal) { bestVal = v; best = a; }
    }
    return best;
  }
  if (legalActions[0].type === 'bell_tower_decide') {
    // Activate Bell Tower if we are ahead or close to completing!
    const myScore = evaluatePlayerPosition(view, pid);
    const maxOpp = Math.max(...view.players.filter(p => p.id !== pid).map(p => evaluatePlayerPosition(view, p.id)));
    const activate = myScore >= maxOpp - 1.5 || me.city.length >= target - 2;
    return legalActions.find(a => a.activate === activate) || legalActions[0];
  }
  if (legalActions[0].type === 'wizard_pick') {
    const cards = view.pending?.cards || [];
    let best = legalActions[0], bestVal = -Infinity;
    for (const a of legalActions) {
      const c = cards.find(x => x.uid === a.uid);
      if (!c) continue;
      let v = scoreCardForPlayer(view, me, c) + (a.buildNow ? 5.5 : 0);
      if (v > bestVal) { bestVal = v; best = a; }
    }
    return best;
  }
  if (legalActions[0].type === 'graveyard_decide') {
    const card = view.pending?.card;
    const take = card && (card.cost >= 3 || !me.city.some(d => d.color === card.color));
    return legalActions.find(a => a.take === Boolean(take)) || legalActions[0];
  }

  // ---- RESOURCE ACTION ----
  const takeGold = legalActions.find(a => a.type === 'take_gold');
  const drawCards = legalActions.find(a => a.type === 'draw_cards');
  if (takeGold && drawCards) {
    const buildableInHand = me.hand.filter(c => !me.city.some(d => d.id === c.id));
    const hasDrawBuff = me.city.some(d => d.id === 'library' || d.id === 'observatory');
    if (buildableInHand.length === 0) return drawCards;
    if (hasDrawBuff && me.gold >= 3 && me.hand.length <= 4) return drawCards;
    if (me.hand.length <= 1 && me.gold >= 4) return drawCards;
    return takeGold;
  }
  if (takeGold) return takeGold;

  // ---- MANDATORY WITCH BEWITCH / EMPEROR CROWN ----
  if (legalActions[0].type === 'bewitch') {
    const { charWeights } = estimateThreatAndRoles(view, pid);
    let best = legalActions[0], bestW = -Infinity;
    for (const a of legalActions) {
      let w = (charWeights[a.targetChar] || 0.5);
      // Witch loves hijacking Architect, Merchant, Alchemist, King
      if (a.targetChar === 'architect' || a.targetChar === 'merchant' || a.targetChar === 'alchemist') w += 1.4;
      if (w > bestW) { bestW = w; best = a; }
    }
    return best;
  }
  if (legalActions[0].type === 'emperor_crown') {
    // Give Crown to weakest opponent who can pay tribute
    let best = legalActions[0], bestScore = -Infinity;
    for (const a of legalActions) {
      const oppPos = evaluatePlayerPosition(view, a.targetPid);
      let sc = -oppPos + (a.tribute === 'gold' ? 4 : a.tribute === 'card' ? 3 : 0);
      if (sc > bestScore) { bestScore = sc; best = a; }
    }
    return best;
  }

  // ---- TURN PHASE FLEXIBLE ACTIONS ----
  // 1. Always take free colored income (unless we plan to build a matching-color district first!)
  const takeIncome = legalActions.find(a => a.type === 'take_income');
  const ch = view.turn ? CHAR_BY_ID[view.turn.charId] : null;
  const builds = legalActions.filter(a => a.type === 'build');

  // Smart timing: if we have a buildable card of our character's color AND enough gold right now, build it BEFORE taking colored income!
  if (takeIncome && ch?.color && builds.length > 0) {
    const sameColorBuild = builds.find(b => {
      const c = me.hand.find(x => x.uid === b.uid);
      return c && (c.color === ch.color || c.id === 'school_of_magic');
    });
    if (sameColorBuild) return sameColorBuild;
  }
  if (takeIncome) return takeIncome;

  // 2. Abbot tax (free gold!)
  const abbotTax = legalActions.find(a => a.type === 'abbot_tax');
  if (abbotTax) return abbotTax;

  // 3. Assassin / Thief targeting using public threat estimation
  const assassinations = legalActions.filter(a => a.type === 'assassinate');
  if (assassinations.length > 0) {
    const { charWeights } = estimateThreatAndRoles(view, pid);
    let best = assassinations[0], bestW = -Infinity;
    for (const a of assassinations) {
      const w = (charWeights[a.targetChar] || 0.2) + (difficulty === 'normal' ? Math.random() * 0.8 : 0);
      if (w > bestW) { bestW = w; best = a; }
    }
    return best;
  }

  const robs = legalActions.filter(a => a.type === 'rob');
  if (robs.length > 0) {
    const { charWeights } = estimateThreatAndRoles(view, pid);
    let best = robs[0], bestW = -Infinity;
    for (const a of robs) {
      let w = (charWeights[a.targetChar] || 0.2);
      if (a.targetChar === 'merchant' || a.targetChar === 'architect' || a.targetChar === 'king' || a.targetChar === 'alchemist') w += 0.8;
      if (w > bestW) { bestW = w; best = a; }
    }
    return best;
  }

  // 4. Navigator choice
  const navChoices = legalActions.filter(a => a.type === 'navigator_choice');
  if (navChoices.length > 0) {
    const wantCards = me.hand.length <= 2 && me.gold >= 4;
    return navChoices.find(a => a.choice === (wantCards ? 'cards' : 'gold')) || navChoices[0];
  }

  // 5. Wizard peek
  const wizardPeeks = legalActions.filter(a => a.type === 'wizard_peek');
  if (wizardPeeks.length > 0) {
    const bestTarget = wizardPeeks.sort((a, b) =>
      view.players[b.targetPid].handCount - view.players[a.targetPid].handCount
    )[0];
    return bestTarget;
  }

  // 6. Magician swap / discard
  const magSwaps = legalActions.filter(a => a.type === 'magician_swap');
  const magDiscard = legalActions.find(a => a.type === 'magician_discard');
  if (magSwaps.length > 0 || magDiscard) {
    const richestHandOpp = [...view.players]
      .filter(p => p.id !== pid)
      .sort((a, b) => b.handCount - a.handCount)[0];
    if (richestHandOpp && richestHandOpp.handCount >= me.hand.length + 2) {
      const sw = magSwaps.find(a => a.targetPid === richestHandOpp.id);
      if (sw) return sw;
    }
    if (magDiscard) {
      const useless = me.hand.filter(c => me.city.some(d => d.id === c.id) || c.cost === 1).map(c => c.uid);
      if (useless.length >= 2) return { type: 'magician_discard', uids: useless };
    }
  }

  // 7. Smithy / Laboratory
  const smithy = legalActions.find(a => a.type === 'use_smithy');
  if (smithy && me.hand.length <= 2 && me.gold >= 4) return smithy;

  const labActions = legalActions.filter(a => a.type === 'use_laboratory');
  if (labActions.length > 0 && me.hand.length >= 2) {
    const dupLab = labActions.find(a => {
      const c = me.hand.find(x => x.uid === a.uid);
      return c && me.city.some(d => d.id === c.id);
    });
    if (dupLab) return dupLab;
  }

  // 8. Build best district
  if (builds.length > 0) {
    let best = builds[0], bestVal = -Infinity;
    for (const b of builds) {
      const c = me.hand.find(x => x.uid === b.uid);
      if (!c) continue;
      let val = scoreCardForPlayer(view, me, c);
      // Prefer finishing city if we are competitive
      if (me.city.length + 1 >= target) val += 10;
      if (val > bestVal) { bestVal = val; best = b; }
    }
    return best;
  }

  // 9. Artist beautify (after building, if spare gold)
  const beautifies = legalActions.filter(a => a.type === 'artist_beautify');
  if (beautifies.length > 0 && me.gold >= 2) {
    return beautifies[0];
  }

  // 10. Museum tuck duplicate / cheap leftover card
  const museums = legalActions.filter(a => a.type === 'use_museum');
  if (museums.length > 0 && me.hand.length >= 2) {
    const worst = museums.sort((a, b) => {
      const ca = me.hand.find(x => x.uid === a.uid);
      const cb = me.hand.find(x => x.uid === b.uid);
      return (ca?.cost || 0) - (cb?.cost || 0);
    })[0];
    if (worst) return worst;
  }

  // 11. Warlord destroy (target leader's cheap or high-threat district)
  const destroys = legalActions.filter(a => a.type === 'warlord_destroy' && a.targetPid !== pid);
  if (destroys.length > 0) {
    const { leader } = estimateThreatAndRoles(view, pid);
    let best = null, bestVal = 0;
    for (const a of destroys) {
      const tp = view.players[a.targetPid];
      const dist = tp.city.find(d => d.uid === a.districtUid);
      if (!dist) continue;
      const isLead = tp.id === leader?.id ? 2.5 : 1.0;
      const nearWin = tp.city.length >= target - 2 ? 3.0 : 1.0;
      const gain = (dist.cost * 1.6 * isLead * nearWin) - a.cost * 2.1;
      if (gain > bestVal) { bestVal = gain; best = a; }
    }
    if (best) return best;
  }

  // 12. Diplomat swap (upgrade our cheap district for opponent's expensive/valuable district)
  const swaps = legalActions.filter(a => a.type === 'diplomat_swap');
  if (swaps.length > 0) {
    let best = null, bestGain = 1.2;
    for (const a of swaps) {
      const myD = me.city.find(d => d.uid === a.myUid);
      const theirD = view.players[a.targetPid].city.find(d => d.uid === a.targetUid);
      if (!myD || !theirD) continue;
      const gain = (theirD.vp - myD.vp) * 2.0 - a.cost * 1.4;
      if (gain > bestGain) { bestGain = gain; best = a; }
    }
    if (best) return best;
  }

  // 13. Armory (use against leader's high-value district near endgame)
  const armories = legalActions.filter(a => a.type === 'use_armory');
  if (armories.length > 0) {
    const { leader } = estimateThreatAndRoles(view, pid);
    const hit = armories.find(a => {
      const tp = view.players[a.targetPid];
      const dist = tp.city.find(d => d.uid === a.districtUid);
      return tp.id === leader?.id && dist && dist.cost >= 5 && tp.city.length >= target - 2;
    });
    if (hit) return hit;
  }

  return legalActions.find(a => a.type === 'end_turn') || legalActions[0];
}

// Main AI entry point (supports all 4 tiers; Master uses IS-MCTS in search.js)
export function selectAIAction(view, pid, legalActions, difficulty = 'normal') {
  if (!legalActions || legalActions.length === 0) return null;
  if (legalActions.length === 1) return legalActions[0];

  if (difficulty === 'master') {
    return masterSelectAction(view, pid, legalActions, chooseHeuristicAction);
  }
  return chooseHeuristicAction(view, pid, legalActions, difficulty);
}
