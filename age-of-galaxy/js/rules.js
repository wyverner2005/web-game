import {
  FACTIONS,
  TECHS,
  TRADE_CONTRACTS,
  PLANET_TYPES,
  IDEOLOGIES,
  formatBundle,
} from './data.js';

export function getFactionById(id) {
  return FACTIONS.find(f => f.id === id) || null;
}

export function getTechById(id) {
  return TECHS.find(t => t.id === id) || null;
}

export function getContractById(id) {
  return TRADE_CONTRACTS.find(c => c.id === id) || null;
}

export function hasFaction(player, factionId) {
  return player.alliance.includes(factionId);
}

export function hasTech(player, techId) {
  return player.techs.includes(techId);
}

export function hasEffect(player, tag) {
  return player.alliance.some(fid => {
    const f = getFactionById(fid);
    return f && f.effectTag === tag;
  });
}

export function getPlayerOutpostCounts(state, playerIdx) {
  let outposts = 0;
  let starports = 0;
  for (const sys of state.systems) {
    for (const pl of sys.planets) {
      if (pl.owner === playerIdx) {
        if (pl.level === 1) outposts++;
        else if (pl.level === 2) starports++;
      }
    }
  }
  return { outposts, starports, total: outposts + starports };
}

export function getReachableMaxIndex(state, playerIdx) {
  const player = state.players[playerIdx];
  const bonus = hasTech(player, 'warp_drive') ? 1 : 0;
  const maxByFleet = Math.min(state.systems.length - 1, state.fleetPos + bonus);
  // Can only target revealed systems
  let maxRevealed = -1;
  for (let i = 0; i <= maxByFleet; i++) {
    if (state.systems[i].revealed) maxRevealed = i;
  }
  return maxRevealed;
}

export function gainResources(player, bundle) {
  if (!bundle) return;
  const maxIndustry = hasFaction(player, 'ironclad_syndicate') ? 14 : 12;
  if (bundle.credits)   player.credits   = Math.min(15, Math.max(0, player.credits + bundle.credits));
  if (bundle.industry)  player.industry  = Math.min(maxIndustry, Math.max(0, player.industry + bundle.industry));
  if (bundle.research)  player.research  = Math.max(0, player.research + bundle.research);
  if (bundle.influence) player.influence = Math.max(0, player.influence + bundle.influence);
  if (bundle.fleet)     player.fleet     = Math.min(6, Math.max(0, player.fleet + bundle.fleet));
  if (bundle.power)     player.power     = Math.min(10, Math.max(0, player.power + bundle.power));
  if (bundle.prestige)  player.prestige  = Math.max(0, player.prestige + bundle.prestige);
  if (bundle.relics)    player.relics    = Math.max(0, player.relics + bundle.relics);
}

export function spendResources(player, cost) {
  if (!cost) return;
  if (cost.credits)   player.credits   -= cost.credits;
  if (cost.research)  player.research  -= cost.research;
  if (cost.influence) player.influence -= cost.influence;
  if (cost.fleet)     player.fleet     -= cost.fleet;
}

export function canAfford(player, cost) {
  if (!cost) return { ok: true, missing: [] };
  const missing = [];
  if ((cost.credits || 0) > player.credits)     missing.push(`金幣不足（需 ${cost.credits}，目前 ${player.credits}）`);
  if ((cost.research || 0) > player.research)   missing.push(`發現不足（需 ${cost.research}，目前 ${player.research}）`);
  if ((cost.influence || 0) > player.influence) missing.push(`影響力不足（需 ${cost.influence}，目前 ${player.influence}）`);
  if ((cost.fleet || 0) > player.fleet)         missing.push(`艦隊不足（需 ${cost.fleet}，目前 ${player.fleet}）`);
  return { ok: missing.length === 0, missing };
}

export function addLog(state, actor, colorHex, text) {
  state.log.unshift({
    id: state.nextLogId++,
    round: state.round,
    actor,
    colorHex,
    text,
  });
  if (state.log.length > 120) state.log.length = 120;
}

// --- Action Validators ---

export function checkColonize(state, playerIdx, sysIdx, planetIdx, adaptCardId = null) {
  const p = state.players[playerIdx];
  const sys = state.systems[sysIdx];
  if (!sys) return { ok: false, cost: {}, reason: '找不到指定星系。' };
  const pl = sys.planets[planetIdx];
  if (!pl) return { ok: false, cost: {}, reason: '找不到指定星球。' };
  const pt = PLANET_TYPES[pl.type];
  if (state.phase !== 'action' || state.activePlayerIdx !== playerIdx) {
    return { ok: false, cost: {}, reason: '目前不是你的行動回合。' };
  }
  if (p.ap < 1) return { ok: false, cost: {}, reason: '本輪行動點（AP）已用完。' };
  if (!sys.revealed) return { ok: false, cost: {}, reason: '此星系尚未揭露。' };
  if (sysIdx > getReachableMaxIndex(state, playerIdx)) {
    return { ok: false, cost: {}, reason: sysIdx === state.fleetPos + 1 ? '此星系位於星際艦隊前方 1 格，需先研發「曲速躍遷引擎」才能提前抵達！' : '超出目前星際艦隊航程。' };
  }
  if (pl.owner !== null) {
    const ownerName = state.players[pl.owner].name;
    return { ok: false, cost: {}, reason: `此星球已被「${ownerName}」佔據。` };
  }

  let adaptMode = 'alliance';
  let handAdaptCards = [];

  if (pl.type === 'barren') {
    if (!hasTech(p, 'terraforming') && !(hasEffect(p, 'colonize_barren') || hasEffect(p, 'trade_discount'))) {
      return { ok: false, cost: {}, reason: '荒蕪需先研發「行星改造工程」或結盟具荒蕪適應能力之陣營才能殖民。' };
    }
    adaptMode = 'tech';
  } else {
    const hasAllianceAdapt = p.alliance.some(fid => {
      const f = getFactionById(fid);
      return f && f.planet === pl.type;
    });
    handAdaptCards = p.hand.filter(fid => {
      const f = getFactionById(fid);
      return f && f.planet === pl.type;
    });
    if (hasAllianceAdapt) {
      adaptMode = 'alliance';
    } else if (handAdaptCards.length > 0) {
      if (adaptCardId && !handAdaptCards.includes(adaptCardId)) {
        return { ok: false, cost: {}, reason: `指定的棄牌不具備「${pt.name}」適應。` };
      }
      adaptMode = 'hand';
    } else {
      return {
        ok: false,
        cost: {},
        reason: `缺乏「${pt.name}」適應：需先結盟適應「${pt.name}」的角色，或從手牌棄置 1 張「${pt.name}」角色卡作為一次性適應。`,
      };
    }
  }

  const counts = getPlayerOutpostCounts(state, playerIdx);
  let creditsCost = 1 + counts.total;
  if (hasEffect(p, 'colonize_discount')) creditsCost = Math.max(0, creditsCost - 1);

  const cost = { credits: creditsCost };
  const afford = canAfford(p, cost);
  if (!afford.ok) return { ok: false, cost, reason: afford.missing.join('；'), adaptMode, handAdaptCards };
  return { ok: true, cost, reason: '', adaptMode, handAdaptCards };
}

export function checkUpgrade(state, playerIdx, sysIdx, planetIdx) {
  const p = state.players[playerIdx];
  const sys = state.systems[sysIdx];
  if (!sys) return { ok: false, cost: {}, reason: '找不到指定星系。' };
  const pl = sys.planets[planetIdx];
  if (!pl) return { ok: false, cost: {}, reason: '找不到指定星球。' };
  if (state.phase !== 'action' || state.activePlayerIdx !== playerIdx) {
    return { ok: false, cost: {}, reason: '目前不是你的行動回合。' };
  }
  if (p.ap < 1) return { ok: false, cost: {}, reason: '本輪行動點（AP）已用完。' };
  if (pl.owner !== playerIdx) return { ok: false, cost: {}, reason: '只能升級自己已建立的據點。' };
  if (pl.level >= 2) return { ok: false, cost: {}, reason: '此星球已是最高階「升級星港」。' };

  let creditsCost = 5;
  if (hasTech(p, 'orbital_engineering')) creditsCost -= 2;
  if (hasEffect(p, 'upgrade_discount')) creditsCost -= 1;
  creditsCost = Math.max(1, creditsCost);

  const cost = { credits: creditsCost };
  const afford = canAfford(p, cost);
  if (!afford.ok) return { ok: false, cost, reason: afford.missing.join('；') };
  return { ok: true, cost, reason: '' };
}

export function checkExplore(state, playerIdx, sysIdx, anomIdx) {
  const p = state.players[playerIdx];
  const sys = state.systems[sysIdx];
  if (!sys) return { ok: false, cost: {}, reason: '找不到指定星系。' };
  const anom = sys.anomalies[anomIdx];
  if (!anom) return { ok: false, cost: {}, reason: '找不到探索節點。' };
  if (state.phase !== 'action' || state.activePlayerIdx !== playerIdx) {
    return { ok: false, cost: {}, reason: '目前不是你的行動回合。' };
  }
  if (p.ap < 1) return { ok: false, cost: {}, reason: '本輪行動點（AP）已用完。' };
  if (!sys.revealed) return { ok: false, cost: {}, reason: '此星系尚未揭露。' };
  if (sysIdx > getReachableMaxIndex(state, playerIdx)) {
    return { ok: false, cost: {}, reason: sysIdx === state.fleetPos + 1 ? '此星系位於星際艦隊前方 1 格，需先研發「曲速躍遷引擎」才能提前抵達！' : '超出目前星際艦隊航程。' };
  }
  if (anom.claimedBy !== null) {
    return { ok: false, cost: {}, reason: `此異象已被「${state.players[anom.claimedBy].name}」探索完成。` };
  }
  if (p.power < 1) return { ok: false, cost: { fleet: 1 }, reason: '探索星雲異象需軍力至少為 1。' };
  const cost = { fleet: 1 };
  const afford = canAfford(p, cost);
  if (!afford.ok) return { ok: false, cost, reason: afford.missing.join('；') };
  return { ok: true, cost, reason: '' };
}

export function checkResearch(state, playerIdx, techId, payMode = 'standard') {
  const p = state.players[playerIdx];
  const tech = getTechById(techId);
  if (!tech) return { ok: false, cost: {}, reason: '找不到指定科技。' };
  if (hasTech(p, techId)) return { ok: false, cost: {}, reason: '你已研發此項科技。' };
  if (state.phase !== 'action' || state.activePlayerIdx !== playerIdx) {
    return { ok: false, cost: {}, reason: '目前不是你的行動回合。' };
  }
  if (p.ap < 1) return { ok: false, cost: {}, reason: '本輪行動點（AP）已用完。' };

  const skipPrereq = tech.tier === 2 && hasEffect(p, 'research_skip_prereq');
  const reqList = Array.isArray(tech.prereqs) ? tech.prereqs : (tech.prereq ? [tech.prereq] : []);
  if (reqList.length > 0 && !reqList.some(rid => hasTech(p, rid)) && !skipPrereq) {
    const names = reqList.map(rid => getTechById(rid)?.name || rid).join(' 或 ');
    return { ok: false, cost: {}, reason: `需先研發前置科技（任一）：${names}。` };
  }

  const creditDiscount = hasEffect(p, 'research_discount') ? 1 : 0;
  const stdCost = {
    credits: Math.max(0, tech.costCredits - creditDiscount),
    research: tech.costResearch,
  };
  const altCost = { research: tech.altResearch };

  const stdAfford = canAfford(p, stdCost);
  const altAfford = canAfford(p, altCost);

  if (payMode === 'alt') {
    if (!altAfford.ok) return { ok: false, cost: altCost, reason: altAfford.missing.join('；'), stdCost, altCost, stdOk: stdAfford.ok, altOk: false };
    return { ok: true, cost: altCost, reason: '', stdCost, altCost, stdOk: stdAfford.ok, altOk: true };
  }

  if (stdAfford.ok) {
    return { ok: true, cost: stdCost, reason: '', stdCost, altCost, stdOk: true, altOk: altAfford.ok };
  }
  if (altAfford.ok) {
    return { ok: true, cost: altCost, useAlt: true, reason: '', stdCost, altCost, stdOk: false, altOk: true };
  }
  return {
    ok: false,
    cost: stdCost,
    reason: `${stdAfford.missing.join('；')}（或以 ${tech.altResearch} 發現替代，目前 ${p.research}）。`,
    stdCost,
    altCost,
    stdOk: false,
    altOk: false,
  };
}

export function checkTrade(state, playerIdx, contractId) {
  const p = state.players[playerIdx];
  const contract = getContractById(contractId);
  if (!contract) return { ok: false, cost: {}, reason: '找不到貿易合約。' };
  if (!state.activeContracts.includes(contractId)) return { ok: false, cost: {}, reason: '本局未啟用此合約。' };
  const slot = state.tradeSlots ? state.tradeSlots.find(s => s.id === contractId) : null;
  if (slot && !slot.isInfinite && slot.cubes.length >= slot.capacity) {
    return { ok: false, cost: {}, reason: '此貿易卡容量格已滿，將於本紀元星際階段觸發「黃金時代」並翻面為無限格。' };
  }
  if (state.phase !== 'action' || state.activePlayerIdx !== playerIdx) {
    return { ok: false, cost: {}, reason: '目前不是你的行動回合。' };
  }
  if (p.ap < 1) return { ok: false, cost: {}, reason: '本輪行動點（AP）已用完。' };

  const cost = { ...contract.cost };
  if (contract.id === 'relic_auction' && (hasEffect(p, 'colonize_barren') || hasEffect(p, 'trade_discount')) && cost.credits) {
    cost.credits = Math.max(1, cost.credits - 1);
  }
  const afford = canAfford(p, cost);
  if (!afford.ok) return { ok: false, cost, reason: afford.missing.join('；') };
  return { ok: true, cost, reason: '' };
}


export function checkManufacture(state, playerIdx, qty = 1) {
  const p = state.players[playerIdx];
  const spaceLeft = Math.max(0, 6 - p.fleet);
  const maxQty = Math.min(spaceLeft, Math.floor(p.credits / 2));
  const reqQty = Math.max(1, Math.floor(Number(qty) || 1));
  const cost = { credits: reqQty * 2 };
  if (state.phase !== 'action' || state.activePlayerIdx !== playerIdx) return { ok: false, cost, maxQty, qty: reqQty, reason: '目前不是你的行動回合。' };
  if (p.ap < 1) return { ok: false, cost, maxQty, qty: reqQty, reason: '本輪行動點（AP）已用完。' };
  if (spaceLeft <= 0) return { ok: false, cost, maxQty: 0, qty: reqQty, reason: '艦隊數量已達上限（6 艘）。' };
  if (reqQty > spaceLeft) return { ok: false, cost, maxQty, qty: reqQty, reason: `最多還可建造 ${spaceLeft} 艘戰艦（上限 6 艘）。` };
  const aff = canAfford(p, cost);
  if (!aff.ok) return { ok: false, cost, maxQty, qty: reqQty, reason: aff.missing.join('；') };
  return { ok: true, cost, maxQty, qty: reqQty, reason: '' };
}

export function checkRetrieve(state, playerIdx) {
  const p = state.players[playerIdx];
  const creditCost = (hasEffect(p, 'colonize_barren') || hasEffect(p, 'trade_discount')) ? 2 : 3;
  const cost = { credits: creditCost, research: 1 };
  if (state.phase !== 'action' || state.activePlayerIdx !== playerIdx) return { ok: false, cost, reason: '目前不是你的行動回合。' };
  if (p.ap < 1) return { ok: false, cost, reason: '本輪行動點（AP）已用完。' };
  const aff = canAfford(p, cost);
  if (!aff.ok) return { ok: false, cost, reason: aff.missing.join('；') };
  return { ok: true, cost, reason: '' };
}

export function checkNominate(state, playerIdx, slotIdx = null) {
  const p = state.players[playerIdx];
  const cost = { influence: 3 };
  const slots = state.congressSlots || [];
  const pCount = state.players.length;
  if (state.phase !== 'action' || state.activePlayerIdx !== playerIdx) return { ok: false, cost, reason: '目前不是你的行動回合。' };
  if (p.ap < 1) return { ok: false, cost, reason: '本輪行動點（AP）已用完。' };
  const counts = getPlayerOutpostCounts(state, playerIdx);
  if (counts.starports < 1) return { ok: false, cost, reason: '提名需至少擁有 1 座已發展星球（升級星港）。' };
  const openSlots = slots.filter(s => pCount >= s.minPlayers && s.owner === null);
  if (openSlots.length === 0) return { ok: false, cost, reason: '銀河議會本局所有開放席位均已佔滿。' };
  if (slotIdx !== null) {
    const target = slots[slotIdx];
    if (!target || pCount < target.minPlayers) return { ok: false, cost, reason: `此席位需 ${target ? target.minPlayers : 4} 人以上對局才會開放。` };
    if (target.owner !== null) return { ok: false, cost, reason: `此議會席位已由「${state.players[target.owner].name}」佔領。` };
  }
  const aff = canAfford(p, cost);
  if (!aff.ok) return { ok: false, cost, reason: aff.missing.join('；') };
  const chosen = slotIdx !== null ? slots[slotIdx] : openSlots[0];
  return { ok: true, cost, reason: '', slotIndex: chosen.index, reward: chosen.reward };
}

export function checkPlayFaction(state, playerIdx, factionId, mode) {
  const p = state.players[playerIdx];
  if (!p.hand.includes(factionId)) return { ok: false, reason: '此陣營不在你的手牌中。' };
  if (state.phase === 'draft') {
    if (state.activePlayerIdx !== playerIdx) return { ok: false, reason: '尚未輪到你挑選首席陣營。' };
    if (p.draftDone) return { ok: false, reason: '你已完成開局選陣營。' };
    return { ok: true, reason: '' };
  }
  if ((state.phase !== 'action' && state.phase !== 'production') || state.activePlayerIdx !== playerIdx) {
    return { ok: false, reason: '只能在生產階段或自己的行動回合部署陣營卡。' };
  }
  if (state.phase === 'action' && p.freeCardUsedThisTurn) {
    return { ok: false, reason: '本回合已使用過 1 次免費戰術打牌，請待下回合再使用。' };
  }
  if (mode === 'ideology') {
    if (p.customIdeology) return { ok: false, reason: '本局已使用過「指定終局意識形態」（每局限 1 次）。' };
  }
  if (mode === 'recruit') {
    if (p.alliance.length >= 3) return { ok: false, reason: '聯盟陣營已達上限（3 個），可改用「戰術支援」棄牌換資源。' };
    if (p.alliance.includes(factionId)) return { ok: false, reason: '你的聯盟已有相同陣營。' };
  }
  return { ok: true, reason: '' };
}


export function getWarRanking(state) {
  return state.players.map(p => ({
    seat: p.seat,
    name: p.name,
    colorHex: p.colorHex,
    fleet: p.fleet,
    power: p.power + (hasEffect(p, 'war_power') ? 1 : 0),
    prestige: p.prestige,
  })).sort((a, b) => b.fleet - a.fleet || b.power - a.power || b.prestige - a.prestige);
}

export function getConquerableTargets(state, winnerSeat) {
  const winner = state.players[winnerSeat];
  if (!winner || winner.fleet < 1) return [];
  const reachMax = getReachableMaxIndex(state, winnerSeat);
  const targets = [];
  for (let s = 0; s <= reachMax; s++) {
    const sys = state.systems[s];
    if (!sys || !sys.revealed) continue;
    for (let pi = 0; pi < sys.planets.length; pi++) {
      const pl = sys.planets[pi];
      if (pl.owner !== null && pl.owner !== winnerSeat && !pl.conqueredBy) {
        const defender = state.players[pl.owner];
        // Aegis Citadel protects developed starports!
        if (pl.level === 2 && hasTech(defender, 'aegis_citadel')) continue;
        targets.push({ sysIdx: s, planetIdx: pi, sysCode: sys.code, planetType: pl.type, ownerSeat: pl.owner, level: pl.level });
      }
    }
  }
  return targets;
}

export function getLegalActions(state, playerIdx) {
  const actions = [];
  const p = state.players[playerIdx];
  if (!p || state.activePlayerIdx !== playerIdx) return actions;

  if (state.phase === 'draft') {
    if (!p.mulliganDone) {
      actions.push({ type: 'draft_mulligan', playerIdx, discardIds: [] });
      return actions;
    }
    for (const fid of p.hand) {
      actions.push({ type: 'draft_pick', playerIdx, factionId: fid });
    }
    return actions;
  }

  if (state.phase === 'production') {
    actions.push({ type: 'confirm_production', playerIdx });
    return actions;
  }

  if (state.phase === 'war_summary') {
    actions.push({ type: 'confirm_war', playerIdx });
    return actions;
  }

  if (state.phase === 'galactic_summary') {
    actions.push({ type: 'confirm_galactic', playerIdx });
    return actions;
  }

  if (state.phase === 'war_conquer') {
    const targets = getConquerableTargets(state, playerIdx);
    for (const t of targets) {
      actions.push({ type: 'war_conquer', playerIdx, sysIdx: t.sysIdx, planetIdx: t.planetIdx });
    }
    actions.push({ type: 'war_skip', playerIdx });
    return actions;
  }

  if (state.phase !== 'action') return actions;

  // Free faction plays (optional before main action)
  if (!p.freeCardUsedThisTurn) {
    for (const fid of p.hand) {
      if (checkPlayFaction(state, playerIdx, fid, 'recruit').ok) {
        actions.push({ type: 'recruit_faction', playerIdx, factionId: fid });
      }
      if (checkPlayFaction(state, playerIdx, fid, 'support').ok) {
        actions.push({ type: 'support_faction', playerIdx, factionId: fid });
      }
      if (checkPlayFaction(state, playerIdx, fid, 'ideology').ok) {
        actions.push({ type: 'set_ideology', playerIdx, factionId: fid });
      }
    }
  }

  if (p.ap < 1) return actions;

  // Colonize & Upgrade
  for (let s = 0; s < state.systems.length; s++) {
    const sys = state.systems[s];
    if (!sys.revealed) continue;
    for (let pi = 0; pi < sys.planets.length; pi++) {
      const colChk = checkColonize(state, playerIdx, s, pi);
      if (colChk.ok) {
        actions.push({
          type: 'colonize',
          playerIdx,
          sysIdx: s,
          planetIdx: pi,
          adaptCardId: colChk.adaptMode === 'hand' ? colChk.handAdaptCards[0] : null,
        });
      }
      if (checkUpgrade(state, playerIdx, s, pi).ok) {
        actions.push({ type: 'upgrade', playerIdx, sysIdx: s, planetIdx: pi });
      }
    }
    for (let ai = 0; ai < sys.anomalies.length; ai++) {
      if (checkExplore(state, playerIdx, s, ai).ok) {
        actions.push({ type: 'explore', playerIdx, sysIdx: s, anomIdx: ai });
      }
    }
  }

  // Research
  for (const tech of TECHS) {
    const chk = checkResearch(state, playerIdx, tech.id, 'standard');
    if (chk.ok) {
      actions.push({
        type: 'research',
        playerIdx,
        techId: tech.id,
        payMode: chk.useAlt ? 'alt' : 'standard',
      });
    }
  }

  // Trade Contracts
  for (const cid of state.activeContracts) {
    if (checkTrade(state, playerIdx, cid).ok) {
      actions.push({ type: 'trade', playerIdx, contractId: cid });
    }
  }

  const mfgChk = checkManufacture(state, playerIdx, 1);
  if (mfgChk.ok) {
    for (let q = 1; q <= Math.min(3, mfgChk.maxQty); q++) {
      actions.push({ type: 'manufacture', playerIdx, qty: q });
    }
  }
  if (checkRetrieve(state, playerIdx).ok) actions.push({ type: 'retrieve', playerIdx });
  const nomChk = checkNominate(state, playerIdx); if (nomChk.ok) actions.push({ type: 'nominate', playerIdx, slotIndex: nomChk.slotIndex });

  // Always available Supply / Pass
  actions.push({ type: 'supply', playerIdx });

  return actions;
}

// --- Phase & Turn Transitions ---

function findFirstHumanIdx(state) {
  const inOrder = state.turnOrder.find(seat => !state.players[seat].isAI);
  if (inOrder !== undefined) return inOrder;
  return state.players.findIndex(p => !p.isAI);
}

function updateHandoff(state) {
  if (state.phase === 'finished') {
    state.pendingHandoffPlayerIdx = null;
    return;
  }
  const nextPlayer = state.players[state.activePlayerIdx];
  if (!nextPlayer) return;
  const humanCount = state.players.filter(p => !p.isAI).length;
  if (humanCount > 1 && !nextPlayer.isAI && state.activePlayerIdx !== state.lastHumanViewerIdx) {
    state.pendingHandoffPlayerIdx = state.activePlayerIdx;
  } else if (!nextPlayer.isAI) {
    state.lastHumanViewerIdx = state.activePlayerIdx;
    state.pendingHandoffPlayerIdx = null;
  } else {
    state.pendingHandoffPlayerIdx = null;
  }
}

function startProductionPhase(state) {
  const items = [];
  for (const p of state.players) {
    const bonusAp = Math.min(3, p.bonusApNextRound || 0);
    p.ap = 3 + bonusAp;
    p.bonusApNextRound = 0;
    p.freeCardUsedThisTurn = false;
    const creditGain = p.industry + (hasEffect(p, 'prod_credits') ? 1 : 0);
    gainResources(p, { credits: creditGain });
    let industryDecayed = false;
    if (state.round > 1 && p.industry > 1) {
      p.industry -= 1;
      industryDecayed = true;
    }
    let extraNote = '';
    if (hasEffect(p, 'prod_fleet')) {
      const hasEco = state.systems.some(s =>
        s.planets.some(pl => pl.owner === p.seat && (pl.type === 'verdant' || pl.type === 'oceanic'))
      );
      if (hasEco) {
        gainResources(p, { fleet: 1 });
        extraNote += '、陣營補給 +1 艦隊';
      }
    }
    if (hasEffect(p, 'prod_influence')) {
      gainResources(p, { influence: 1 });
      extraNote += '、陣營外交 +1 影響力';
    }
    items.push({
      seat: p.seat,
      name: p.name,
      colorHex: p.colorHex,
      ap: p.ap,
      bonusAp,
      creditGain,
      industryDecayed,
      extraNote,
    });
    addLog(state, p.name, p.colorHex, `第 ${state.round} 紀元整備：領取 ${p.ap} 行動點${bonusAp > 0 ? `（含黃金時代 +${bonusAp}）` : ''}、+${creditGain} 金幣${extraNote}。`);
  }

  state.phaseReport = {
    type: 'production',
    round: state.round,
    items,
  };

  const humanIdx = findFirstHumanIdx(state);
  if (humanIdx >= 0) {
    // Pause in Production Phase so Human can review gains & deploy characters before Action Phase!
    state.phase = 'production';
    state.activePlayerIdx = humanIdx;
    state.activeTurnPos = Math.max(0, state.turnOrder.indexOf(humanIdx));
    updateHandoff(state);
  } else {
    state.phase = 'action';
    state.activeTurnPos = 0;
    state.activePlayerIdx = state.turnOrder[0];
  }
}

function finishAfterWar(state) {
  const retired = [];
  if (state.round >= 2) {
    for (const p of state.players) {
      const keepLimit = Math.max(1, p.power + (hasEffect(p, 'war_power') ? 1 : 0));
      if (p.fleet > keepLimit) {
        const lost = p.fleet - keepLimit;
        p.fleet = keepLimit;
        retired.push({ name: p.name, colorHex: p.colorHex, lost, keepLimit });
        addLog(state, p.name, p.colorHex, `戰爭階段結束：依軍力保留上限 ${keepLimit} 艘，退役 ${lost} 艘戰艦。`);
      }
    }
  }

  state.warConquerState = null;

  // Check if game finished (after Round 5 War Phase)
  if (state.round >= state.totalRounds) {
    state.phase = 'finished';
    state.phaseReport = null;
    state.pendingHandoffPlayerIdx = null;
    state.winnerSummary = computeScoring(state);
    const champ = state.winnerSummary[0];
    addLog(state, '終局結算', '#fde047', `五紀元結束！冠軍為「${champ.name}」（總分 ${champ.total} 分）。`);
    return;
  }

  // Transfer Manufacture / Retrieve / Scavenge cubes to Trade Cards & trigger Golden Age!
  const goldenAges = [];
  const transferred = [];
  if (state.tradeSlots && state.pendingTransferCubes) {
    const transferOrder = [
      ['manufacture', 0, '製造'],
      ['retrieve', 1, '考古'],
      ['supply', 2, '拾荒'],
    ];
    for (const [key, idx, label] of transferOrder) {
      const slot = state.tradeSlots[idx];
      const moved = state.pendingTransferCubes[key] || [];
      if (slot && !slot.isInfinite && moved.length > 0) {
        slot.cubeSources = slot.cubeSources || slot.cubes.map(() => '貿易');
        slot.cubes.push(...moved);
        for (let mi = 0; mi < moved.length; mi++) slot.cubeSources.push(`${label}轉移`);
        const contract = getContractById(slot.id);
        transferred.push({ from: label, to: contract ? contract.name : slot.id, count: moved.length });
      }
      state.pendingTransferCubes[key] = [];
    }

    const returnedByPlayer = {};
    for (const slot of state.tradeSlots) {
      if (!slot.isInfinite && slot.cubes.length >= slot.capacity) {
        const contract = getContractById(slot.id);
        const cardReturned = {};
        const cardSources = {};
        const srcs = slot.cubeSources || [];
        slot.cubes.forEach((ownerSeat, ci) => {
          const srcLabel = srcs[ci] || '貿易';
          cardReturned[ownerSeat] = (cardReturned[ownerSeat] || 0) + 1;
          cardSources[ownerSeat] = cardSources[ownerSeat] || {};
          cardSources[ownerSeat][srcLabel] = (cardSources[ownerSeat][srcLabel] || 0) + 1;
          returnedByPlayer[ownerSeat] = (returnedByPlayer[ownerSeat] || 0) + 1;
        });
        slot.cubes = [];
        slot.cubeSources = [];
        slot.isInfinite = true;
        const returnsList = Object.entries(cardReturned).map(([s, cnt]) => {
          const pl = state.players[Number(s)];
          const detail = Object.entries(cardSources[s] || {}).map(([k, v]) => `${k} ${v}`).join('＋');
          return { name: pl.name, colorHex: pl.colorHex, ap: Math.min(3, cnt), detail };
        });
        goldenAges.push({
          contractName: contract ? contract.name : slot.id,
          returns: returnsList,
        });
        const summary = returnsList.map(x => `${x.name} +${x.ap} AP（${x.detail}）`).join('、');
        addLog(state, '黃金時代', '#fde047', `🌟「${contract ? contract.name : slot.id}」格數填滿觸發黃金時代！翻面為無限格，下紀元退還行動點：${summary || '無'}。`);
      }
    }
    for (const [seatStr, cnt] of Object.entries(returnedByPlayer)) {
      const pl = state.players[Number(seatStr)];
      if (pl) pl.bonusApNextRound = Math.min(3, (pl.bonusApNextRound || 0) + cnt);
    }
  }

  const completedRound = state.round;
  state.round += 1;
  if (state.fleetPos < state.systems.length - 1) {
    state.fleetPos += 1;
  }
  const newlyRevealed = state.systems.find(s => !s.revealed);
  let revealedSystem = null;
  if (newlyRevealed) {
    newlyRevealed.revealed = true;
    revealedSystem = { code: newlyRevealed.code, name: newlyRevealed.name, fleetPos: state.fleetPos + 1 };
    addLog(state, '星際艦隊', '#5eead4', `星際艦隊推進至第 ${state.fleetPos + 1} 星系，新星系「${newlyRevealed.code}」正式揭露！`);
  }

  // Re-order turn order by prestige (highest prestige goes first, tie by seat)
  state.turnOrder = [...state.players]
    .sort((a, b) => b.prestige - a.prestige || a.seat - b.seat)
    .map(p => p.seat);

  state.phaseReport = {
    type: 'galactic',
    completedRound,
    nextRound: state.round,
    retired,
    transferred,
    goldenAges,
    revealedSystem,
    nextTurnOrder: state.turnOrder.map(seat => ({
      name: state.players[seat].name,
      colorHex: state.players[seat].colorHex,
      prestige: state.players[seat].prestige,
    })),
  };

  const humanIdx = findFirstHumanIdx(state);
  if (humanIdx >= 0) {
    // Pause in Galactic Phase so Human clearly sees Golden Age, fleet retirement & newly revealed system!
    state.phase = 'galactic_summary';
    state.activePlayerIdx = humanIdx;
    state.pendingHandoffPlayerIdx = null;
  } else {
    startProductionPhase(state);
  }
}

function resolveGalacticPhase(state) {
  // War Phase from Round 2 onwards (Official rules: compare Fleet first, then Power)
  if (state.round >= 2) {
    const ranked = getWarRanking(state);
    const first = ranked[0];
    const second = ranked[1];
    const isSoleWinner = first && first.fleet > 0 && (!second || first.fleet > second.fleet || first.power > second.power);
    const p1 = first ? state.players[first.seat] : null;
    let firstReward = 0;
    let secondReward = 0;

    if (first && first.fleet > 0 && p1) {
      firstReward = state.players.length === 2 ? 2 : 3;
      gainResources(p1, { prestige: firstReward });
      let msg = `⚔️ 第 ${state.round} 紀元戰爭：${p1.name}（艦隊 ${first.fleet} · 軍力 ${first.power}）排名第一，+${firstReward} 聲望`;

      if (state.players.length >= 3 && second && second.fleet > 0) {
        const p2 = state.players[second.seat];
        secondReward = 1;
        gainResources(p2, { prestige: 1 });
        msg += `；${p2.name}（艦隊 ${second.fleet} · 軍力 ${second.power}）第二，+1 聲望`;
      }
      addLog(state, '戰爭階段', '#fb7185', `${msg}。`);
    } else {
      addLog(state, '戰爭階段', '#94a3b8', `⚔️ 第 ${state.round} 紀元戰爭：全體指揮官皆無在役戰艦，本輪無人獲得戰爭聲望。`);
    }

    const targets = isSoleWinner ? getConquerableTargets(state, first.seat) : [];
    state.phaseReport = {
      type: 'war',
      round: state.round,
      ranked: ranked.map((row, idx) => ({
        ...row,
        reward: idx === 0 && row.fleet > 0 ? firstReward : (idx === 1 && row.fleet > 0 ? secondReward : 0),
      })),
      isSoleWinner,
      winnerSeat: isSoleWinner ? first.seat : null,
      winnerName: isSoleWinner && p1 ? p1.name : null,
      targetsCount: targets.length,
      conquerNote: null,
    };

    if (isSoleWinner && targets.length > 0) {
      state.phase = 'war_conquer';
      state.activePlayerIdx = first.seat;
      state.warConquerState = { winnerSeat: first.seat, targetsCount: targets.length };
      addLog(state, '霸主佔領', '#fb7185', `唯一霸主「${p1.name}」可派遣 1 艘戰艦佔領 1 顆可達敵方星球！`);
      updateHandoff(state);
      return;
    }

    // Even without conquest, pause in War Summary for human games so player can inspect War Phase!
    const humanIdx = findFirstHumanIdx(state);
    if (humanIdx >= 0) {
      state.phase = 'war_summary';
      state.activePlayerIdx = humanIdx;
      state.pendingHandoffPlayerIdx = null;
      return;
    }
  }

  finishAfterWar(state);
}

function advanceTurn(state, previousPlayerIdx) {
  if (state.phase === 'draft') {
    const nextPos = state.activeTurnPos + 1;
    if (nextPos < state.turnOrder.length) {
      state.activeTurnPos = nextPos;
      state.activePlayerIdx = state.turnOrder[nextPos];
      updateHandoff(state);
    } else {
      // Draft complete -> start Round 1 Production Phase
      startProductionPhase(state);
    }
    return;
  }

  if (state.phase === 'action') {
    // Find next player in turnOrder who still has AP > 0
    const n = state.turnOrder.length;
    let found = false;
    for (let step = 1; step <= n; step++) {
      const pos = (state.activeTurnPos + step) % n;
      const candidateIdx = state.turnOrder[pos];
      if (state.players[candidateIdx].ap > 0) {
        state.activeTurnPos = pos;
        state.activePlayerIdx = candidateIdx;
        state.players[candidateIdx].freeCardUsedThisTurn = false;
        found = true;
        break;
      }
    }
    if (!found) {
      resolveGalacticPhase(state);
    } else {
      updateHandoff(state);
    }
  }
}

// --- Action Executor ---

export function applyAction(state, action) {
  const pIdx = action.playerIdx;
  const p = state.players[pIdx];
  if (!p) return { ok: false, error: '無效的玩家座位。' };

  if (action.type === 'confirm_production') {
    if (state.phase !== 'production') return { ok: false, error: '目前不在生產階段。' };
    state.phase = 'action';
    state.phaseReport = null;
    state.activeTurnPos = 0;
    state.activePlayerIdx = state.turnOrder[0];
    state.players.forEach(pl0 => { pl0.freeCardUsedThisTurn = false; });
    updateHandoff(state);
    return { ok: true, toast: `進入第 ${state.round} 紀元行動階段` };
  }

  if (action.type === 'confirm_war') {
    if (state.phase !== 'war_summary') return { ok: false, error: '目前不在戰爭結算確認階段。' };
    finishAfterWar(state);
    return { ok: true, toast: state.phase === 'finished' ? '五紀元終局結算！' : '進入星際階段' };
  }

  if (action.type === 'confirm_galactic') {
    if (state.phase !== 'galactic_summary') return { ok: false, error: '目前不在星際階段確認。' };
    startProductionPhase(state);
    return { ok: true, toast: `進入第 ${state.round} 紀元生產階段` };
  }

  if (action.type === 'war_conquer') {
    if (state.phase !== 'war_conquer' || state.activePlayerIdx !== pIdx) {
      return { ok: false, error: '目前不在你的霸主佔領決策階段。' };
    }
    const targets = getConquerableTargets(state, pIdx);
    const valid = targets.find(t => t.sysIdx === action.sysIdx && t.planetIdx === action.planetIdx);
    if (!valid) return { ok: false, error: '無法佔領此星球（可能受護盾保護或超出航程）。' };
    const sys = state.systems[action.sysIdx];
    const pl = sys.planets[action.planetIdx];
    const prevOwner = state.players[pl.owner];
    const pType = PLANET_TYPES[pl.type];
    p.fleet = Math.max(0, p.fleet - 1);
    pl.owner = null;
    pl.level = 0;
    pl.conqueredBy = pIdx;
    p.conqueredCount = (p.conqueredCount || 0) + 1;
    const note = `⚔️ 霸主「${p.name}」派遣 1 艘戰艦佔領 ${prevOwner.name} 位於 ${sys.code} 的「${pType.name}」，原持有者失去控制權！`;
    addLog(state, p.name, p.colorHex, note);
    if (state.phaseReport && state.phaseReport.type === 'war') {
      state.phaseReport.conquerNote = note;
    }
    const humanIdx = findFirstHumanIdx(state);
    if (p.isAI && humanIdx >= 0) {
      // Pause so Human can read the AI's war result & conquest before Galactic Phase!
      state.phase = 'war_summary';
      state.activePlayerIdx = humanIdx;
      state.pendingHandoffPlayerIdx = null;
    } else {
      finishAfterWar(state);
    }
    return { ok: true, toast: `⚔️ ${p.name} 佔領了 ${pType.name}！` };
  }

  if (action.type === 'war_skip') {
    if (state.phase !== 'war_conquer' || state.activePlayerIdx !== pIdx) {
      return { ok: false, error: '目前不在霸主佔領決策階段。' };
    }
    addLog(state, p.name, p.colorHex, '霸主選擇本輪不發動星球佔領。');
    if (state.phaseReport && state.phaseReport.type === 'war') {
      state.phaseReport.conquerNote = `霸主「${p.name}」選擇本輪不發動星球佔領。`;
    }
    const humanIdx = findFirstHumanIdx(state);
    if (p.isAI && humanIdx >= 0) {
      state.phase = 'war_summary';
      state.activePlayerIdx = humanIdx;
      state.pendingHandoffPlayerIdx = null;
    } else {
      finishAfterWar(state);
    }
    return { ok: true, toast: `${p.name} 跳過佔領` };
  }

  if (action.type === 'draft_mulligan') {
    if (state.phase !== 'draft' || state.activePlayerIdx !== pIdx || p.mulliganDone) {
      return { ok: false, error: '目前無法執行開局重調。' };
    }
    const discards = Array.isArray(action.discardIds) ? action.discardIds.filter(id => p.hand.includes(id)).slice(0, 3) : [];
    if (discards.length > 0) {
      p.hand = p.hand.filter(id => !discards.includes(id));
      state.discardPile = state.discardPile || [];
      state.discardPile.push(...discards);
      state.factionDeck = state.factionDeck || [];
      for (let i = 0; i < discards.length; i++) {
        if (state.factionDeck.length === 0 && state.discardPile.length > 0) {
          state.factionDeck = state.discardPile.splice(0);
        }
        if (state.factionDeck.length > 0) {
          p.hand.push(state.factionDeck.shift());
        }
      }
    }
    p.mulliganDone = true;
    addLog(state, p.name, p.colorHex, discards.length > 0 ? `開局重調：棄置 ${discards.length} 張手牌並補回 7 張。` : '開局重調：保留原本 7 張手牌。');
    return { ok: true, toast: discards.length > 0 ? `${p.name} 重抽了 ${discards.length} 張牌` : `${p.name} 保留手牌` };
  }

  if (action.type === 'draft_pick') {
    const chk = checkPlayFaction(state, pIdx, action.factionId, 'recruit');
    if (!chk.ok) return { ok: false, error: chk.reason };
    const faction = getFactionById(action.factionId);
    p.hand = p.hand.filter(id => id !== action.factionId);
    p.alliance.push(action.factionId);
    p.draftDone = true;
    gainResources(p, faction.debut);
    addLog(state, p.name, p.colorHex, `選定首席陣營「${faction.name}」，獲得登場獎勵：${formatBundle(faction.debut)}。`);
    advanceTurn(state, pIdx);
    return { ok: true, toast: `${p.name} 選定 ${faction.name}` };
  }

  if (action.type === 'recruit_faction') {
    const chk = checkPlayFaction(state, pIdx, action.factionId, 'recruit');
    if (!chk.ok) return { ok: false, error: chk.reason };
    const faction = getFactionById(action.factionId);
    p.hand = p.hand.filter(id => id !== action.factionId);
    p.alliance.push(action.factionId);
    if (state.phase === 'action') p.freeCardUsedThisTurn = true;
    gainResources(p, faction.debut);
    addLog(state, p.name, p.colorHex, `【免費戰術】招募「${faction.name}」加入聯盟，獲得：${formatBundle(faction.debut)}。`);
    return { ok: true, toast: `${p.name} 招募 ${faction.name}` };
  }

  if (action.type === 'set_ideology') {
    const chk = checkPlayFaction(state, pIdx, action.factionId, 'ideology');
    if (!chk.ok) return { ok: false, error: chk.reason };
    const faction = getFactionById(action.factionId);
    const idObj = IDEOLOGIES[faction.ideology];
    p.hand = p.hand.filter(id => id !== action.factionId);
    state.discardPile = state.discardPile || [];
    state.discardPile.push(action.factionId);
    p.customIdeology = faction.ideology;
    if (state.phase === 'action') p.freeCardUsedThisTurn = true;
    addLog(state, p.name, p.colorHex, `【免費戰術】打出「${faction.name}」指定終局意識形態為「${idObj.name}」（每局限 1 次）。`);
    return { ok: true, toast: `${p.name} 指定意識形態：${idObj.name}` };
  }

  if (action.type === 'support_faction') {
    const chk = checkPlayFaction(state, pIdx, action.factionId, 'support');
    if (!chk.ok) return { ok: false, error: chk.reason };
    const faction = getFactionById(action.factionId);
    p.hand = p.hand.filter(id => id !== action.factionId);
    state.discardPile = state.discardPile || [];
    state.discardPile.push(action.factionId);
    if (state.phase === 'action') p.freeCardUsedThisTurn = true;
    gainResources(p, faction.support);
    addLog(state, p.name, p.colorHex, `【免費戰術】將「${faction.name}」作為戰術支援棄置，獲得：${formatBundle(faction.support)}。`);
    return { ok: true, toast: `${p.name} 啟動戰術支援` };
  }

  if (action.type === 'colonize') {
    const chk = checkColonize(state, pIdx, action.sysIdx, action.planetIdx, action.adaptCardId || null);
    if (!chk.ok) return { ok: false, error: chk.reason };
    const sys = state.systems[action.sysIdx];
    const pl = sys.planets[action.planetIdx];
    const pType = PLANET_TYPES[pl.type];
    let adaptNote = '';
    if (chk.adaptMode === 'hand') {
      const discardId = action.adaptCardId || chk.handAdaptCards[0];
      const f = getFactionById(discardId);
      p.hand = p.hand.filter(id => id !== discardId);
      state.discardPile = state.discardPile || [];
      state.discardPile.push(discardId);
      adaptNote = `棄置手牌「${f ? f.name : discardId}」提供一次性適應，`;
    }
    spendResources(p, chk.cost);
    p.ap -= 1;
    pl.owner = pIdx;
    pl.level = 1;
    gainResources(p, pl.reward);
    let extra = '';
    if (hasEffect(p, 'colonize_prestige')) {
      gainResources(p, { prestige: 1 });
      extra = '（陣營能力 +1 聲望）';
    }
    addLog(state, p.name, p.colorHex, `${adaptNote}花費 ${chk.cost.credits} 金幣在 ${sys.code} ${sys.name} 的「${pType.name}」建立據點，獲得 ${pl.label}${extra}。`);
    advanceTurn(state, pIdx);
    return { ok: true, toast: `${p.name} 建立${pType.name}據點` };
  }

  if (action.type === 'upgrade') {
    const chk = checkUpgrade(state, pIdx, action.sysIdx, action.planetIdx);
    if (!chk.ok) return { ok: false, error: chk.reason };
    const sys = state.systems[action.sysIdx];
    const pl = sys.planets[action.planetIdx];
    const pType = PLANET_TYPES[pl.type];
    spendResources(p, chk.cost);
    p.ap -= 1;
    pl.level = 2;
    gainResources(p, { prestige: 2, industry: 1 });
    let extra = '';
    if (hasEffect(p, 'upgrade_discount')) {
      gainResources(p, { influence: 1 });
      extra += '、陣營星港 +1 影響力';
    }
    if (hasEffect(p, 'upgrade_prestige')) {
      gainResources(p, { prestige: 1 });
      extra += '、陣營能力 +1 聲望';
    }
    addLog(state, p.name, p.colorHex, `花費 ${chk.cost.credits} 金幣將 ${sys.code}「${pType.name}」升級為星港，獲得 +2 聲望、+1 產能${extra}。`);
    advanceTurn(state, pIdx);
    return { ok: true, toast: `${p.name} 升級星港完成` };
  }

  if (action.type === 'explore') {
    const chk = checkExplore(state, pIdx, action.sysIdx, action.anomIdx);
    if (!chk.ok) return { ok: false, error: chk.reason };
    const sys = state.systems[action.sysIdx];
    const anom = sys.anomalies[action.anomIdx];
    spendResources(p, chk.cost);
    p.ap -= 1;
    p.exploredCount += 1;
    anom.claimedBy = pIdx;
    anom.revealedName = anom._hidden.name;
    anom.revealedLabel = anom._hidden.label;
    gainResources(p, anom._hidden.reward);
    let extra = '';
    if (hasTech(p, 'deep_scanner')) {
      gainResources(p, { research: 1 });
      extra += '、深空掃描 +1 發現';
    }
    if (hasEffect(p, 'explore_bonus')) {
      gainResources(p, { credits: 1, prestige: 1 });
      extra += '、陣營探索 +1 金幣 +1 聲望';
    }
    addLog(state, p.name, p.colorHex, `派遣 1 艦隊探索 ${sys.code} ${sys.name}，發現「${anom.revealedName}」：${anom.revealedLabel}${extra}。`);
    advanceTurn(state, pIdx);
    return { ok: true, toast: `${p.name} 發現 ${anom.revealedName}` };
  }

  if (action.type === 'research') {
    const chk = checkResearch(state, pIdx, action.techId, action.payMode || 'standard');
    if (!chk.ok) return { ok: false, error: chk.reason };
    const tech = getTechById(action.techId);
    spendResources(p, chk.cost);
    p.ap -= 1;
    p.techs.push(tech.id);
    gainResources(p, tech.instant);
    let extra = '';
    if (hasEffect(p, 'research_discount')) {
      gainResources(p, { prestige: 1 });
      extra += '、陣營研發 +1 聲望';
    }
    if (hasEffect(p, 'research_bonus_research')) {
      gainResources(p, { research: 1 });
      extra += '、陣營研發 +1 發現';
    }
    addLog(state, p.name, p.colorHex, `花費 ${formatBundle(chk.cost)} 研發「${tech.name}」，獲得 ${formatBundle(tech.instant)}${extra}。`);
    advanceTurn(state, pIdx);
    return { ok: true, toast: `${p.name} 研發 ${tech.name}` };
  }

  if (action.type === 'trade') {
    const chk = checkTrade(state, pIdx, action.contractId);
    if (!chk.ok) return { ok: false, error: chk.reason };
    const contract = getContractById(action.contractId);
    spendResources(p, chk.cost);
    p.ap -= 1;
    const tSlot = state.tradeSlots ? state.tradeSlots.find(s => s.id === action.contractId) : null;
    if (tSlot && !tSlot.isInfinite) {
      tSlot.cubes.push(pIdx);
      tSlot.cubeSources = tSlot.cubeSources || [];
      tSlot.cubeSources.push('貿易');
    }
    gainResources(p, contract.gain);
    let extra = '';
    if (hasTech(p, 'galactic_charter')) {
      gainResources(p, { credits: 1 });
      extra += '、貿易憲章 +1 金幣';
    }
    if (hasEffect(p, 'trade_prestige')) {
      gainResources(p, { prestige: 1 });
      extra += '、陣營貿易 +1 聲望';
    }
    addLog(state, p.name, p.colorHex, `執行「${contract.name}」（支付 ${formatBundle(chk.cost)}），獲得 ${formatBundle(contract.gain)}${extra}。`);
    advanceTurn(state, pIdx);
    return { ok: true, toast: `${p.name} 完成 ${contract.name}` };
  }

  if (action.type === 'manufacture') {
    const qty = Math.max(1, Math.floor(Number(action.qty) || 1));
    const chk = checkManufacture(state, pIdx, qty);
    if (!chk.ok) return { ok: false, error: chk.reason };
    spendResources(p, chk.cost);
    p.ap -= 1;
    if (state.pendingTransferCubes) state.pendingTransferCubes.manufacture.push(pIdx);
    gainResources(p, { fleet: chk.qty });
    const mfgTarget = getContractById(state.tradeSlots?.[0]?.id)?.name || '第1張貿易卡';
    addLog(state, p.name, p.colorHex, `執行「製造」花費 ${chk.cost.credits} 金幣，一次建造 +${chk.qty} 艘戰艦（方塊將於星際階段轉移至「${mfgTarget}」）。`);
    advanceTurn(state, pIdx);
    return { ok: true, toast: `${p.name} 製造 +${chk.qty} 艦隊` };
  }

  if (action.type === 'retrieve') {
    const chk = checkRetrieve(state, pIdx);
    if (!chk.ok) return { ok: false, error: chk.reason };
    spendResources(p, chk.cost);
    p.ap -= 1;
    if (state.pendingTransferCubes) state.pendingTransferCubes.retrieve.push(pIdx);
    gainResources(p, { relics: 1, prestige: 1 });
    const retTarget = getContractById(state.tradeSlots?.[1]?.id)?.name || '第2張貿易卡';
    addLog(state, p.name, p.colorHex, `執行「考古」花費 ${chk.cost.credits} 金幣、1 發現，獲得 +1 文物、+1 聲望（方塊將於星際階段轉移至「${retTarget}」）。`);
    advanceTurn(state, pIdx);
    return { ok: true, toast: `${p.name} 考古 +1 文物` };
  }

  if (action.type === 'nominate') {
    const chk = checkNominate(state, pIdx, action.slotIndex ?? null);
    if (!chk.ok) return { ok: false, error: chk.reason };
    const slot = state.congressSlots[chk.slotIndex];
    spendResources(p, chk.cost);
    p.ap -= 1;
    slot.owner = pIdx;
    gainResources(p, { prestige: slot.reward });
    addLog(state, p.name, p.colorHex, `執行「銀河議會提名」花費 3 影響力，佔領席位 #${slot.index + 1} 並獲得 +${slot.reward} 聲望。`);
    advanceTurn(state, pIdx);
    return { ok: true, toast: `${p.name} 議會提名 +${slot.reward} 聲望` };
  }

  if (action.type === 'supply') {
    if (state.phase !== 'action' || state.activePlayerIdx !== pIdx || p.ap < 1) {
      return { ok: false, error: '目前無法執行休整補給。' };
    }
    p.ap -= 1;
    if (state.pendingTransferCubes) state.pendingTransferCubes.supply.push(pIdx);
    gainResources(p, { credits: 2, fleet: 1 });
    const supTarget = getContractById(state.tradeSlots?.[2]?.id)?.name || '第3張貿易卡';
    addLog(state, p.name, p.colorHex, `執行「休整補給／拾荒」，獲得 +2 金幣、+1 艦隊（方塊將於星際階段轉移至「${supTarget}」）。`);
    advanceTurn(state, pIdx);
    return { ok: true, toast: `${p.name} 休整補給` };
  }

  return { ok: false, error: '未知的行動類型。' };
}

// --- End-Game Scoring Breakdown ---

export function computeScoring(state) {
  const rows = state.players.map(p => {
    const counts = getPlayerOutpostCounts(state, p.seat);
    const prestigePts = p.prestige;
    const outpostPts = counts.outposts * 2;
    const starportPts = counts.starports * 4;
    const relicPts = p.relics * 2;
    const techPts = p.techs.reduce((sum, tid) => {
      const t = getTechById(tid);
      return sum + (t ? t.vp : 0);
    }, 0);

    // Scoring Ideology: custom designated ideology overrides Chief Faction ideology
    const chief = p.alliance.length ? getFactionById(p.alliance[0]) : null;
    const activeIdeo = p.customIdeology || (chief ? chief.ideology : null);
    let ideologyPts = 0;
    let ideologyLabel = '無';
    if (activeIdeo) {
      const idObj = IDEOLOGIES[activeIdeo];
      ideologyLabel = (idObj ? idObj.name : activeIdeo) + (p.customIdeology ? '（指定）' : '');
      if (activeIdeo === 'science') ideologyPts = p.techs.length * 2;
      else if (activeIdeo === 'industry') ideologyPts = counts.starports * 3;
      else if (activeIdeo === 'explore') ideologyPts = p.relics + p.exploredCount;
      else if (activeIdeo === 'military') ideologyPts = (p.conqueredCount || 0) * 2 + Math.floor(p.power / 2) * 2 + Math.floor(p.fleet / 2);
      else if (activeIdeo === 'diplomacy') ideologyPts = Math.floor(p.prestige / 3) + Math.floor(p.influence / 2);
    }

    // Celestial Senate extra alliance bonus
    let factionBonusPts = 0;
    if (hasEffect(p, 'prod_influence')) {
      factionBonusPts += p.alliance.length;
    }

    const total = prestigePts + outpostPts + starportPts + relicPts + techPts + ideologyPts + factionBonusPts;
    return {
      seat: p.seat,
      name: p.name,
      isAI: p.isAI,
      difficulty: p.difficulty,
      colorHex: p.colorHex,
      prestigePts,
      outposts: counts.outposts,
      outpostPts,
      starports: counts.starports,
      starportPts,
      relics: p.relics,
      relicPts,
      techCount: p.techs.length,
      techPts,
      ideologyLabel,
      ideologyPts,
      factionBonusPts,
      creditsTie: p.credits,
      total,
    };
  });

  rows.sort((a, b) => b.total - a.total || b.prestigePts - a.prestigePts || b.creditsTie - a.creditsTie);
  return rows.map((r, i) => ({ ...r, rank: i + 1 }));
}
