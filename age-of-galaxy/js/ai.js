import {
  getFactionById,
  getMajorIdeology,
  getFreeFactionActions,
  getTechById,
  getContractById,
  getLegalActions,
  getPlayerOutpostCounts,
  getWarRanking,
  checkColonize,
  checkExplore,
  checkResearch,
  checkNominate,
  hasTech,
  hasEffect,
} from './rules.js?v=official-engine-2';

/**
 * Build a strictly visible-only view of the state for the acting AI player.
 * Strips other players' private hands, unrevealed systems' planets, and unrevealed anomaly payloads.
 */
export function buildVisibleState(state, aiIdx) {
  return {
    round: state.round,
    totalRounds: state.totalRounds,
    phase: state.phase,
    fleetPos: state.fleetPos,
    activeContracts: [...state.activeContracts],
    tradeSlots: (state.tradeSlots || []).map(ts => ({
      id: ts.id,
      slotIndex: ts.slotIndex,
      capacity: ts.capacity,
      cubesCount: ts.cubes.length,
      myCubes: ts.cubes.filter(s => s === aiIdx).length,
      isInfinite: ts.isInfinite,
    })),
    congressSlots: (state.congressSlots || []).map(cs => ({ ...cs })),
    systems: state.systems.map(sys => {
      if (!sys.revealed) {
        return { index: sys.index, id: sys.id, code: sys.code, revealed: false, planets: [], anomalies: [] };
      }
      return {
        index: sys.index,
        id: sys.id,
        code: sys.code,
        name: sys.name,
        revealed: true,
        planets: sys.planets.map(pl => ({ ...pl })),
        anomalies: sys.anomalies.map(a => ({
          id: a.id,
          claimedBy: a.claimedBy,
          revealedName: a.revealedName,
          revealedLabel: a.revealedLabel,
        })),
      };
    }),
    players: state.players.map(p => ({
      seat: p.seat,
      name: p.name,
      isAI: p.isAI,
      credits: p.credits,
      industry: p.industry,
      research: p.research,
      influence: p.influence,
      fleet: p.fleet,
      power: p.power,
      prestige: p.prestige,
      relics: p.relics,
      ap: p.ap,
      alliance: [...p.alliance],
      customIdeology: p.customIdeology || null,
      techs: [...p.techs],
      exploredCount: p.exploredCount,
      conqueredCount: p.conqueredCount || 0,
      handCount: p.hand.length,
      hand: p.seat === aiIdx ? [...p.hand] : [], // NEVER expose other players' hands
    })),
  };
}

/**
 * Evaluate resource bundle in VP-equivalent units.
 */
function bundleValue(b, round, totalRounds, ideo) {
  if (!b) return 0;
  const rem = Math.max(0, totalRounds - round);
  let v = 0;
  v += (b.prestige || 0) * (ideo === 'diplomacy' ? 1.35 : 1.05);
  v += (b.relics || 0) * (ideo === 'explore' ? 3.1 : 2.1);
  v += (b.industry || 0) * (0.45 + rem * 0.65);
  v += (b.credits || 0) * (rem > 0 ? 0.62 : 0.35);
  v += (b.research || 0) * (0.85 + rem * 0.25);
  v += (b.influence || 0) * (ideo === 'diplomacy' ? 1.2 : 0.95);
  v += (b.fleet || 0) * (rem > 0 ? 1.05 : 0.85);
  v += (b.power || 0) * (ideo === 'military' ? 1.35 : 0.95);
  return v;
}

/**
 * Project end-game ideology VP for a given ideology ID based on current board state.
 */
function projectIdeologyVP(state, me, ideoId) {
  const counts = getPlayerOutpostCounts(state, me.seat);
  if (ideoId === 'science') return me.techs.length * 2;
  if (ideoId === 'industry') return counts.starports * 3;
  if (ideoId === 'explore') return me.relics + me.exploredCount;
  if (ideoId === 'military') {
    return (me.conqueredCount || 0) * 2 + Math.floor(me.power / 2) * 2 + Math.floor(me.fleet / 2);
  }
  if (ideoId === 'diplomacy') return Math.floor(me.prestige / 3) + Math.floor(me.influence / 2);
  return 0;
}

/**
 * Evaluate war supremacy context: are we leading, tied, or behind in Fleet/Power?
 */
function getWarContext(state, aiIdx) {
  const ranked = getWarRanking(state);
  const myRankIdx = ranked.findIndex(r => r.seat === aiIdx);
  const meRow = ranked[myRankIdx];
  const topOpp = ranked.find(r => r.seat !== aiIdx);
  const fleetGap = topOpp ? (meRow.fleet - topOpp.fleet) : 1;
  const powerGap = topOpp ? (meRow.power - topOpp.power) : 1;
  const isWinning = fleetGap > 0 || (fleetGap === 0 && powerGap > 0);
  const canFlipWith2Fleet = !isWinning && topOpp && (meRow.fleet + 2 > topOpp.fleet || (meRow.fleet + 2 === topOpp.fleet && meRow.power > topOpp.power));
  return { isWinning, fleetGap, powerGap, canFlipWith2Fleet, topOpp };
}

/**
 * Evaluate how urgently opponents threaten a planet or anomaly on the visible board.
 */
function opponentThreatScore(vis, aiIdx, sysIdx, kind, planetType) {
  let threat = 0;
  for (const opp of vis.players) {
    if (opp.seat === aiIdx || opp.ap <= 0) continue;
    const oppReach = Math.min(vis.systems.length - 1, vis.fleetPos + (opp.techs.includes('warp_drive') ? 1 : 0));
    if (sysIdx > oppReach) continue;

    if (kind === 'planet') {
      if (planetType === 'barren' && !opp.techs.includes('terraforming')) continue;
      if (opp.credits >= 3) threat += 0.9;
      if (opp.alliance.some(fid => {
        const f = getFactionById(fid);
        return f && f.planet === planetType;
      })) {
        threat += 1.0;
      }
    } else if (kind === 'anomaly') {
      if (opp.fleet >= 1) threat += 0.9;
    }
  }
  return threat;
}

/**
 * Score a candidate faction card for drafting or recruiting.
 */
function scoreFactionValue(vis, me, fid, difficulty) {
  const f = getFactionById(fid);
  if (!f) return 0;
  const synW = difficulty === 'expert' ? 1.2 : difficulty === 'standard' ? 0.75 : 0.2;
  const chief = me.alliance.length ? getFactionById(me.alliance[0]) : null;
  const activeIdeo = me.customIdeology || (chief ? chief.ideology : f.ideology);

  let sc = bundleValue(f.debut, vis.round, vis.totalRounds, activeIdeo);

  // Planet adaptation coverage: high value if matching visible uncolonized planets we don't already cover
  const alreadyCovered = me.alliance.some(aid => {
    const af = getFactionById(aid);
    return af && af.planet === f.planet;
  });
  const matchingOpenPlanets = vis.systems
    .filter(s => s.revealed)
    .flatMap(s => s.planets)
    .filter(pl => pl.owner === null && pl.type === f.planet).length;
  if (!alreadyCovered) {
    sc += matchingOpenPlanets * 1.35 * synW;
  }

  // Passive effect strength
  const strongPassives = {
    research_discount: 4.5,
    upgrade_discount: 4.2,
    colonize_prestige: 3.8,
    upgrade_prestige: 3.6,
    explore_bonus: 3.4,
    prod_credits: 3.2,
    prod_influence: 3.4,
    trade_prestige: 3.0,
    war_power: 2.8,
    research_bonus_research: 3.5,
    colonize_discount: 3.2,
  };
  sc += (strongPassives[f.effectTag] || 1.5) * synW;

  // For chief pick (draft), favor strong scoring ideologies (science / industry)
  if (me.alliance.length === 0) {
    if (f.ideology === 'science' || f.ideology === 'industry') sc += 2.2 * synW;
  }
  return sc;
}

/**
 * Score a 1-AP main action in VP-equivalent units.
 */
function scoreMainAction(vis, state, aiIdx, action, difficulty) {
  const me = vis.players[aiIdx];
  const chief = me.alliance.length ? getFactionById(me.alliance[0]) : null;
  const ideo = getMajorIdeology(me);
  const rem = Math.max(0, vis.totalRounds - vis.round);

  const threatW = difficulty === 'expert' ? 1.0 : difficulty === 'standard' ? 0.55 : 0.1;
  const synW = difficulty === 'expert' ? 1.15 : difficulty === 'standard' ? 0.72 : 0.2;
  const warW = difficulty === 'expert' ? 1.0 : difficulty === 'standard' ? 0.5 : 0.0;
  const gaW = difficulty === 'expert' ? 1.0 : difficulty === 'standard' ? 0.45 : 0.0;

  const warCtx = vis.round >= 2 ? getWarContext(state, aiIdx) : null;

  if(action.type==='free_exchange')return bundleValue(action.gain,vis.round,vis.totalRounds,ideo)-bundleValue(action.cost,vis.round,vis.totalRounds,ideo)*.9;
  if(action.type==='swarm'){const pl=vis.systems[action.sysIdx].planets[action.planetIdx];return pl.owner!=null?(pl.level===2?3.2:2.2):.1;}
  if (action.type === 'research') {
    const tech = getTechById(action.techId);
    const chk = checkResearch(state, aiIdx, tech.id, action.payMode,action);
    const costVal = bundleValue(chk.cost, vis.round, vis.totalRounds, ideo);

    // Base VP + instant reward + science ideology (+2 VP per tech!)
    let vpGain = tech.vp + bundleValue(tech.instant, vis.round, vis.totalRounds, ideo);
    if (ideo === 'science'&&tech.advanced) vpGain += 1 * synW;
    if (hasEffect(me, 'research_discount')) vpGain += 1.2;
    if (hasEffect(me, 'research_bonus_research')) vpGain += 0.9;

    // Ongoing passive engine value scaled by remaining rounds
    if (tech.id === 'warp_drive') vpGain += (vis.round <= 3 ? 2.4 + rem * 0.7 : 0.4);
    if (tech.id === 'orbital_engineering') vpGain += (1.2 + rem * 0.85);
    if (tech.id === 'terraforming') {
      const openBarren = vis.systems.some(s => s.revealed && s.planets.some(p => p.type === 'barren' && p.owner === null));
      vpGain += openBarren ? 2.8 : 0.6;
    }
    if (tech.id === 'deep_scanner') vpGain += 1.0 + rem * 0.4;
    if (tech.id === 'galactic_charter') vpGain += 1.0 + rem * 0.5;
    if (tech.id === 'aegis_citadel') {
      const myStarports = getPlayerOutpostCounts(state, aiIdx).starports;
      vpGain += (myStarports * 1.8 + 1.5) * warW;
    }
    if (tech.id === 'ion_drive' || tech.id === 'dreadnought') {
      if (warCtx && !warCtx.isWinning) vpGain += 2.2 * warW;
    }
    // Tier 1 unlocks Tier 2/3
    if (tech.tier === 1 && rem >= 2) vpGain += 1.3 * synW;
    if (tech.advanced) vpGain += 1.2 * synW;
    if(tech.id==='bioship_factories')vpGain+=rem*.7;
    if(tech.id==='nanoconstruct')vpGain+=rem*1.2;
    if(tech.id==='galactic_network')vpGain+=getPlayerOutpostCounts(state,aiIdx).outposts+getPlayerOutpostCounts(state,aiIdx).starports*2;

    return vpGain - costVal * 0.55;
  }

  if (action.type === 'upgrade') {
    const chkCost = Math.max(1, 5 - (hasTech(me, 'orbital_engineering') ? 2 : 0) - (hasEffect(me, 'upgrade_discount') ? 1 : 0));
    // +2 VP planet upgrade + 2 prestige = 4 VP immediate + 1 industry!
    let sc = 4.2 + rem * 0.65 - chkCost * 0.52;
    if (ideo === 'industry') sc += 3.2 * synW;
    if (hasEffect(me, 'upgrade_discount')) sc += 1.1;
    if (hasEffect(me, 'upgrade_prestige')) sc += 1.2;
    // First starport unlocks Congress Nomination!
    const counts = getPlayerOutpostCounts(state, aiIdx);
    if (counts.starports === 0 && me.influence >= 2) sc += 1.6 * synW;
    // War vulnerability penalty if losing war and no Aegis Citadel
    if (warCtx && !warCtx.isWinning && !hasTech(me, 'aegis_citadel') && vis.round >= 2) {
      sc -= 2.2 * warW;
    }
    return sc;
  }

  if (action.type === 'colonize') {
    const sys = vis.systems[action.sysIdx];
    const pl = sys.planets[action.planetIdx];
    const chk = checkColonize(state, aiIdx, action.sysIdx, action.planetIdx);
    const rewardVal = bundleValue(pl.reward, vis.round, vis.totalRounds, ideo);
    const vpVal = 2.4 + (rem >= 2 ? 0.6 : 0); // 2 VP + upgrade potential
    const costPenalty = (chk.cost.credits || 0) * 0.55 + (action.adaptCardId ? 1.1 : 0);
    const threat = opponentThreatScore(vis, aiIdx, action.sysIdx, 'planet', pl.type) * threatW;
    let syn = 0;
    if (ideo === 'industry' && vis.round <= 3) syn += 0.9;
    if (hasEffect(me, 'colonize_prestige')) syn += 1.2;
    // Slight war penalty if we're completely defenseless in late rounds
    let warRisk = 0;
    if (warCtx && !warCtx.isWinning && me.fleet === 0 && vis.round >= 3) warRisk = 1.0 * warW;
    return vpVal + rewardVal + threat + syn * synW - costPenalty - warRisk;
  }

  if (action.type === 'nominate') {
    const chk = checkNominate(state, aiIdx, action.slotIndex ?? null);
    const reward = chk.ok ? chk.reward : 3;
    let sc = reward * (ideo === 'diplomacy' ? 1.35 : 1.1) - 1.6;
    if (vis.round >= 4) sc += 0.8;
    return sc;
  }

  if (action.type === 'explore') {
    const threat = opponentThreatScore(vis, aiIdx, action.sysIdx, 'anomaly', null) * threatW;
    let sc = 3.2 + threat;
    if (hasTech(me, 'deep_scanner')) sc += 1.2;
    if (hasEffect(me, 'explore_bonus')) sc += 2.2;
    if (ideo === 'explore') sc += 1.8 * synW;
    // Don't spend our last fleet if it causes us to lose war supremacy!
    if (warCtx && warCtx.isWinning && warCtx.fleetGap === 1) sc -= 2.4 * warW;
    return sc;
  }

  if (action.type === 'trade') {
    const c = getContractById(action.contractId);
    let sc = bundleValue(c.gain, vis.round, vis.totalRounds, ideo) - bundleValue(c.cost, vis.round, vis.totalRounds, ideo) * 0.65;
    if (hasEffect(me, 'trade_prestige')) sc += 1.4;
    if (hasTech(me, 'galactic_charter')) sc += 0.7;

    // Golden Age cube progress value!
    const tSlot = vis.tradeSlots.find(s => s.id === c.id);
    if (tSlot && !tSlot.isInfinite && rem >= 1) {
      const remainingToFill = tSlot.capacity - tSlot.cubesCount;
      if (remainingToFill === 1) sc += (3.8 + tSlot.myCubes * 1.4) * gaW;
      else if (remainingToFill === 2) sc += 1.4 * gaW;
    }

    // Military trade card ('arms_market') war-swing value!
    if (c.id === 'arms_market' && warCtx && vis.round >= 2) {
      if (warCtx.canFlipWith2Fleet) sc += 4.5 * warW;
      else if (warCtx.fleetGap <= 0) sc += 2.2 * warW;
    }
    return sc;
  }

  if (action.type === 'manufacture') {
    const qty = action.qty || 1;
    let sc = bundleValue({ fleet: qty }, vis.round, vis.totalRounds, ideo) - qty * 0.85;
    if (warCtx && vis.round >= 2) {
      const topOpp = warCtx.topOpp;
      const flipsWar = !warCtx.isWinning && topOpp && (me.fleet + qty > topOpp.fleet || (me.fleet + qty === topOpp.fleet && me.power > topOpp.power));
      if (flipsWar) sc += 4.8 * warW;
      else if (warCtx.fleetGap === 0 && qty >= 1) sc += 2.2 * warW;
    }
    if (me.fleet === 0 && vis.round >= 2) sc += 1.6 * warW;
    const slot0 = vis.tradeSlots[0];
    if (slot0 && !slot0.isInfinite && rem >= 1 && slot0.capacity - slot0.cubesCount <= 2) {
      sc += 1.5 * gaW;
    }
    return sc;
  }

  if (action.type === 'retrieve') {
    // +1 relic (2 VP) + 1 prestige (1 VP) = 3 VP!
    let sc = 3.1 - 2.1;
    if (ideo === 'explore') sc += 1.3 * synW;
    if (hasEffect(me, 'colonize_barren') || hasEffect(me, 'trade_discount')) sc += 0.7;
    const slot1 = vis.tradeSlots[1];
    if (slot1 && !slot1.isInfinite && rem >= 1 && slot1.capacity - slot1.cubesCount <= 2) {
      sc += 1.5 * gaW;
    }
    return sc;
  }

  if (action.type === 'supply') {
    return 1.2 + (me.credits <= 1 ? 1.2 : 0) + (me.fleet === 0 ? 0.9 : 0);
  }

  return 0;
}

/**
 * Decide whether to execute a 0-AP free faction card action before spending AP.
 */
function chooseFreeCardAction(vis, state, aiIdx, freeActions, difficulty) {
  if (!freeActions.length) return null;
  const me = vis.players[aiIdx];
  const recruits = freeActions.filter(a => a.type === 'recruit_faction');
  const supports = freeActions.filter(a => a.type === 'support_faction');
  const ideologies = freeActions.filter(a => a.type === 'set_ideology');

  // Easy AI: frequently misses free actions or picks randomly
  if (difficulty === 'easy') {
    if (Math.random() < 0.42) return null;
    if (recruits.length > 0 && Math.random() < 0.75) {
      return recruits[Math.floor(Math.random() * recruits.length)];
    }
    if (supports.length > 0 && (me.alliance.length >= 3 || Math.random() < 0.45)) {
      return supports[Math.floor(Math.random() * supports.length)];
    }
    return null;
  }

  // Expert & Standard:
  // 1) If alliance has room (< 3), recruit the strongest faction card immediately (0 AP!)
  if (recruits.length > 0) {
    let bestRec = recruits[0];
    let bestSc = -Infinity;
    for (const act of recruits) {
      const sc = scoreFactionValue(vis, me, act.factionId, difficulty) + (difficulty === 'standard' ? Math.random() * 2.0 : 0);
      if (sc > bestSc) {
        bestSc = sc;
        bestRec = act;
      }
    }
    return bestRec;
  }

  // 2) Expert only: in Round 4–5, check if designating a new scoring ideology yields >= +4 VP!
  if (difficulty === 'expert' && vis.round >= 4 && ideologies.length > 0 && !me.customIdeology) {
    const chief = me.alliance.length ? getFactionById(me.alliance[0]) : null;
    const currentIdeo = chief ? chief.ideology : null;
    const currentVP = currentIdeo ? projectIdeologyVP(state, me, currentIdeo) : 0;
    let bestIdeoAct = null;
    let bestGain = 3; // require at least +4 VP gain
    for (const act of ideologies) {
      const f = getFactionById(act.factionId);
      if (!f || f.ideology === currentIdeo) continue;
      const proj = projectIdeologyVP(state, me, f.ideology);
      if (proj - currentVP > bestGain) {
        bestGain = proj - currentVP;
        bestIdeoAct = act;
      }
    }
    if (bestIdeoAct) return bestIdeoAct;
  }

  // 3) Alliance is full (3/3): burn a hand card for FREE Support resources!
  //    Keep cards whose planet adaptation isn't covered by our alliance if we're in early rounds,
  //    otherwise take the highest support resource value.
  if (supports.length > 0) {
    const chief = me.alliance.length ? getFactionById(me.alliance[0]) : null;
    const activeIdeo = me.customIdeology || (chief ? chief.ideology : null);
    const coveredPlanets = new Set(me.alliance.map(fid => getFactionById(fid)?.planet).filter(Boolean));
    let bestSup = null;
    let bestSc = -Infinity;
    for (const act of supports) {
      const f = getFactionById(act.factionId);
      if (!f) continue;
      let sc = bundleValue(f.support, vis.round, vis.totalRounds, activeIdeo);
      // Slight penalty if discarding our only adaptation for an open revealed planet in rounds 1-3
      if (vis.round <= 3 && !coveredPlanets.has(f.planet)) {
        const hasOpen = vis.systems.some(s => s.revealed && s.planets.some(p => p.owner === null && p.type === f.planet));
        if (hasOpen) sc -= 1.2;
      }
      if (difficulty === 'standard') sc += Math.random() * 1.5;
      if (sc > bestSc) {
        bestSc = sc;
        bestSup = act;
      }
    }
    if (bestSup && (bestSc > 0.5 || vis.round >= 4)) return bestSup;
  }

  return null;
}

export function chooseAIAction(state, aiIdx) {
  const legal = getLegalActions(state, aiIdx);
  if (!legal.length) return null;

  if(state.pendingChoice){
    if(state.pendingChoice.type==='surprise')return legal.find(a=>a.type==='surprise_conquer')||legal[0];
    if(state.pendingChoice.type==='nomadic')return legal.find(a=>a.type==='research')||legal.find(a=>a.type==='retrieve')||legal[0];
    // End-of-turn free actions are optional. Preserve resources rather than loop conversions.
    return legal.find(a=>a.type==='skip_faction_choice')||legal[0];
  }
  const vis = buildVisibleState(state, aiIdx);
  const me = vis.players[aiIdx];
  const difficulty = state.players[aiIdx].difficulty || 'standard';

  if (state.phase === 'production' || state.phase === 'war_summary' || state.phase === 'galactic_summary') {
    return legal[0];
  }

  // Phase 1: Draft Mulligan
  if (legal.length === 1 && legal[0].type === 'draft_mulligan') {
    if (difficulty === 'easy') {
      return { type: 'draft_mulligan', playerIdx: aiIdx, discardIds: [] };
    }
    const ranked = me.hand.map(fid => ({
      fid,
      sc: scoreFactionValue(vis, me, fid, difficulty),
    })).sort((a, b) => a.sc - b.sc);
    const threshold = difficulty === 'expert' ? 7.5 : 5.5;
    const discardIds = ranked.slice(0, 3).filter(x => x.sc < threshold).map(x => x.fid);
    return { type: 'draft_mulligan', playerIdx: aiIdx, discardIds };
  }

  // Phase 1b: Draft Chief Pick
  if (state.phase === 'draft') {
    const noise = difficulty === 'easy' ? 7.0 : difficulty === 'standard' ? 1.8 : 0.1;
    let best = legal[0];
    let bestSc = -Infinity;
    for (const act of legal) {
      const sc = scoreFactionValue(vis, me, act.factionId, difficulty) + Math.random() * noise;
      if (sc > bestSc) {
        bestSc = sc;
        best = act;
      }
    }
    return best;
  }

  // Phase 2: War Conquer Decision
  if (state.phase === 'war_conquer') {
    const conquers = legal.filter(a => a.type === 'war_conquer');
    if (!conquers.length) return legal[0];
    if (difficulty === 'easy') {
      if (Math.random() < 0.35) return legal.find(a => a.type === 'war_skip') || conquers[0];
      return conquers[Math.floor(Math.random() * conquers.length)];
    }
    // Standard & Expert: conquer the highest-VP planet (starport > outpost), preferring the leading opponent!
    let best = conquers[0];
    let bestSc = -Infinity;
    for (const act of conquers) {
      const pl = vis.systems[act.sysIdx].planets[act.planetIdx];
      const owner = vis.players[pl.owner];
      let sc = (pl.level === 2 ? 10 : 4) + (owner ? owner.prestige * 0.25 : 0);
      if (difficulty === 'standard') sc += Math.random() * 2.5;
      if (sc > bestSc) {
        bestSc = sc;
        best = act;
      }
    }
    return best;
  }

  // Phase 3: Action Phase — evaluate 0-AP Free Card Actions separately from 1-AP Main Actions!
  const freeTypes = new Set(['recruit_faction', 'support_faction', 'set_ideology']);
  const freeActions = legal.filter(a => freeTypes.has(a.type));
  const mainActions = legal.filter(a => !freeTypes.has(a.type));

  const chosenFree = chooseFreeCardAction(vis, state, aiIdx, freeActions, difficulty);
  if (chosenFree) return chosenFree;

  if (!mainActions.length) return legal[0];

  // Easy AI: 25% chance of picking a random legal main action (simulating beginner misplays)
  if (difficulty === 'easy' && Math.random() < 0.25) {
    return mainActions[Math.floor(Math.random() * mainActions.length)];
  }

  const noiseRange = difficulty === 'easy' ? 7.5 : difficulty === 'standard' ? 2.2 : 0.15;
  let best = mainActions[0];
  let bestScore = -Infinity;

  for (const act of mainActions) {
    const s = scoreMainAction(vis, state, aiIdx, act, difficulty) + Math.random() * noiseRange;
    if (s > bestScore) {
      bestScore = s;
      best = act;
    }
  }
  return best;
}
