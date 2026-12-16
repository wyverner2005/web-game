import {
  FACTIONS,
  TECHS,
  TRADE_CONTRACTS,
  PLANET_TYPES,
  IDEOLOGIES,
  formatBundle,
  ANOMALY_POOL,
} from './data.js?v=v3-2';
import {
  LEARNER_TECHS,
  getLearnerTechById,
  getActiveTechList,
  getSoloExtraFactions,
  getScytheStrength,
  getBotOwnedPlanetsCount,
  evaluateSoloOutcome,
} from './solo.js?v=v3-2';

export function getFactionById(id) {
  return FACTIONS.find(f => f.id === id) || null;
}

export function getTechById(id) {
  return TECHS.find(t => t.id === id) || getLearnerTechById(id) || null;
}

export function getContractById(id) {
  return TRADE_CONTRACTS.find(c => c.id === id) || null;
}

export function hasFaction(player, factionId) {
  return player.alliance.includes(factionId) || (player.soloBonusFactions || []).includes(factionId);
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

let prestigeClock=0;
export function gainResources(player, bundle) {
 if(!bundle)return;
 if((bundle.prestige||0)>0){prestigeClock=Math.max(prestigeClock+1,(player.prestigeStamp||0)+1,Date.now()*1000);player.prestigeStamp=prestigeClock;}
 for(const [k,v] of Object.entries(bundle)){
  if(k==='power'){player.basePower=(player.basePower??player.power??0)+v;player.basePower=Math.max(0,Math.min(12,player.basePower));player.power=Math.min(12,player.basePower+(player.factionPowerBonus||0));continue;}
  const cap={credits:12,industry:12,fleet:Math.min(5,9-(player.deployedFleetCount||0))}[k]??Infinity;
  player[k]=Math.max(0,Math.min(cap,(player[k]||0)+v));
 }
 if((bundle.influence||0)>0 && hasFaction(player,'auralis'))player.credits=Math.min(12,player.credits+1);
}


export function spendResources(player, cost) {
  if (!cost) return;
  if (cost.credits)   player.credits   -= cost.credits;
  if (cost.research)  player.research  -= cost.research;
  if (cost.influence) player.influence -= cost.influence;
  if (cost.fleet) loseFleet(player,cost.fleet);
  if (cost.industry) player.industry -= cost.industry;
  if (cost.relics) player.relics -= cost.relics;
}

export function canAfford(player, cost) {
  if (!cost) return { ok: true, missing: [] };
  const missing = [];
  if ((cost.credits || 0) > player.credits)     missing.push(`金幣不足（需 ${cost.credits}，目前 ${player.credits}）`);
  if ((cost.research || 0) > player.research)   missing.push(`發現不足（需 ${cost.research}，目前 ${player.research}）`);
  if ((cost.influence || 0) > player.influence) missing.push(`影響力不足（需 ${cost.influence}，目前 ${player.influence}）`);
  if ((cost.fleet || 0) > player.fleet)         missing.push(`艦隊不足（需 ${cost.fleet}，目前 ${player.fleet}）`);
  for(const k of ['industry','relics'])if((cost[k]||0)>(player[k]||0))missing.push(`${k} 不足`);
  return { ok: missing.length === 0, missing };
}

export function addLog(state, actor, colorHex, text, impact = null) {
  state.log.unshift({
    id: state.nextLogId++,
    round: state.round,
    actor,
    colorHex,
    text,
    ...(impact ? { impact } : {}),
  });
  if (state.log.length > 120) state.log.length = 120;
}

// Public, persisted impact records. Only actual losses of human players need a pause.
export function getNewHumanImpactLogs(state, firstLogId) {
  return state.log.filter(item => item.id >= firstLogId && item.impact &&
    state.players[item.impact.targetSeat] && !state.players[item.impact.targetSeat].isAI)
    .sort((a, b) => a.id - b.id);
}
function logResourceLoss(state, attacker, target, ability, resource, before, after) {
  const lost = before - after;
  if (lost <= 0) return;
  const unit = resource === '戰艦' ? ' 艘戰艦' : ' ' + resource;
  const text = `【${ability}】${target.name} 失去 ${lost}${unit}（${before} → ${after}）。`;
  addLog(state, attacker.name, attacker.colorHex, text, {
    targetSeat: target.seat, title: `${target.name} · ${resource}損失`, ability,
  });
}

// --- Action Validators ---

export function checkColonize(state, playerIdx, sysIdx, planetIdx, adaptCardId = null, options = {}) {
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
  if (pl.conqueredBy !== undefined && pl.conqueredBy !== null) return {ok:false,cost:{},reason:'此星球已由戰艦佔領。'};
  if (pl.owner !== null) {
    const ownerName = state.players[pl.owner]?.name || state.soloScenario?.bot?.name || '法外之徒';
    return { ok: false, cost: {}, reason: `此星球已被「${ownerName}」佔據。` };
  }

  let adaptMode = 'alliance';
  let handAdaptCards = [];

  const solo = state.soloScenario;
  if (solo?.id === 'new_home') {
    const nextNode = solo.path?.[solo.playerPathIdx + 1];
    if (!nextNode || nextNode.sysIdx !== sysIdx || nextNode.planetIdx !== planetIdx) {
      return { ok: false, cost: {}, reason: nextNode ? `劇本 2 必須沿路徑殖民下一站：${nextNode.sysCode} ${PLANET_TYPES[nextNode.type].name}。` : '已抵達終點星球！' };
    }
  }
  if (pl.type === 'barren') {
    if (solo?.id === 'new_home') {
      adaptMode = 'alliance';
    } else if (!hasTech(p, 'terraforming')) {
      return { ok: false, cost: {}, reason: '荒蕪星球只能在研發「行星改造」後殖民。' };
    } else {
      adaptMode = 'tech';
    }
  } else if (solo?.id === 'jamaireh_great' || solo?.id === 'new_home') {
    adaptMode = 'alliance';
  } else {
    const hasAllianceAdapt = p.alliance.some(fid => {
      const f = getFactionById(fid);
      return f && (f.planet === pl.type || fid==='rt182' || (fid==='picocivis' && ['verdant','oceanic','desert'].includes(pl.type)));
    }) || (hasTech(p, 'ln_extremely_adaptive') && ['oceanic','verdant','desert','arctic'].includes(pl.type));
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

  if(adaptMode==='hand' && p.freeCardUsedThisTurn)return {ok:false,cost:{},reason:'本回合已打過 1 張派系卡，不能再棄牌適應。'};
  const counts = getPlayerOutpostCounts(state, playerIdx);
  let creditsCost = Math.max(0, counts.outposts - (hasFaction(p,'cheiki')?2:0) - (hasTech(p,'nanoconstruct')?3:0));
  const cost = {credits:creditsCost+(options.curiosity?1:0),fleet:options.warrior?2:0};
  const afford = canAfford(p, cost);
  if (!afford.ok) return { ok: false, cost, reason: afford.missing.join('；'), adaptMode, handAdaptCards };
  return { ok: true, cost, reason: '', adaptMode, handAdaptCards };
}

export function checkUpgrade(state, playerIdx, sysIdx, planetIdx, options={}) {
 const p=state.players[playerIdx],sys=state.systems[sysIdx],pl=sys?.planets[planetIdx];
 if(state.soloScenario?.id==='new_home')return {ok:false,cost:{},reason:'劇本 2「尋找新家園」不可執行發展行動。'};
 if(state.phase!=='action'||state.activePlayerIdx!==playerIdx||p.ap<1)return {ok:false,cost:{},reason:'目前不能執行發展。'};
 if(state.pendingChoice)return {ok:false,cost:{},reason:'請先完成角色待選效果。'};
 if(!pl||pl.owner!==playerIdx||pl.level!==1)return {ok:false,cost:{},reason:'只能發展自己的僅殖民星球。'};
 let credits=7-(hasTech(p,'orbital_engineering')?2:0)-(hasTech(p,'nanoconstruct')?3:0)-(hasFaction(p,'zahaleon')?1:0)-(hasFaction(p,'ghusama')&&pl.type==='desert'?3:0)-((hasFaction(p,'inor-xelids')||hasTech(p,'ln_living_metal'))?Math.floor(p.techs.length/2):0);
 const useIndustry=options.industryPayment===true||(options.industryPayment===undefined&&hasFaction(p,'feimur-v5')&&p.credits<Math.max(0,credits)&&p.industry>=2);
 const cost=useIndustry?{industry:2}:{credits:Math.max(0,credits)};
 if(options.subterranean)cost.research=1;
 const aff=canAfford(p,cost);return {ok:aff.ok,cost,reason:aff.missing.join('；')};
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
  if(anom.privateSeat!=null && anom.privateSeat!==playerIdx)return {ok:false,cost:{},reason:'此探索標記僅供望遠鏡研發者使用。'};
  if (anom.claimedBy !== null) {
    return { ok: false, cost: {}, reason: `此異象已被「${state.players[anom.claimedBy].name}」探索完成。` };
  }
  if (p.power < 1) return { ok: false, cost: { fleet: 1 }, reason: '探索星雲異象需軍力至少為 1。' };
  const cost = { fleet: 1 };
  const afford = canAfford(p, cost);
  if (!afford.ok) return { ok: false, cost, reason: afford.missing.join('；') };
  return { ok: true, cost, reason: '' };
}

export function checkResearch(state, playerIdx, techId, payMode = 'standard', options={}) {
  const p = state.players[playerIdx];
  const tech = getTechById(techId);
  if (!tech) return { ok: false, cost: {}, reason: '找不到指定科技。' };
  if (state.soloScenario?.id === 'the_learner' && !getLearnerTechById(techId)) return {ok:false,cost:{},reason:'本劇本使用專屬12格科技板。'};
  if (hasTech(p, techId)) return { ok: false, cost: {}, reason: '你已研發此項科技。' };
  if (state.phase !== 'action' || state.activePlayerIdx !== playerIdx) {
    return { ok: false, cost: {}, reason: '目前不是你的行動回合。' };
  }
  if (p.ap < 1 && !options.nomadSource) return { ok: false, cost: {}, reason: '本輪行動點（AP）已用完。' };
  if(tech.factionId && !hasFaction(p,tech.factionId))return {ok:false,cost:{},reason:'須先將該派系加入聯盟，才可研發其專屬科技。'};

  const skipPrereq = hasFaction(p,'zephrion');
  const reqList = Array.isArray(tech.prereqs) ? tech.prereqs : (tech.prereq ? [tech.prereq] : []);
  if (reqList.length > 0 && !reqList.some(rid => hasTech(p, rid)) && !skipPrereq) {
    const names = reqList.map(rid => getTechById(rid)?.name || rid).join(' 或 ');
    return { ok: false, cost: {}, reason: `需先研發前置科技（任一）：${names}。` };
  }

  const rivalHasTech = state.players.some(r=>r.seat!==playerIdx&&hasTech(r,techId)) || (state.soloScenario?.id==='the_learner' && (state.soloScenario.zephrionTechs||[]).includes(techId)); const creditDiscount = (state.soloScenario?.id==='new_home'?3:0)+(hasFaction(p,'psykrio')?2:0)+(hasFaction(p,'kratox7')&&rivalHasTech?3:0)+(hasFaction(p,'ikhnopede')&&(tech.instant.power||0)>0?2:0);
  const stdCost = {
    credits: Math.max(0, tech.costCredits - creditDiscount),
    research: tech.costResearch,
  };
  const altCost = { research: tech.altResearch };
  if(options.mastermind){stdCost.influence=1;altCost.influence=1;}
  if(techId==='psionic_connection' && options.psionicSpend){stdCost.influence=(stdCost.influence||0)+options.psionicSpend;altCost.influence=(altCost.influence||0)+options.psionicSpend;}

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

export function checkTrade(state, playerIdx, contractId, options={}) {
  if (state.soloScenario?.id === 'new_home') return { ok: false, cost: {}, reason: '劇本 2「尋找新家園」不可執行貿易。' };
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
  if(options.diplomatic)cost.credits=(cost.credits||0)+2;
  if(options.crafts)cost[options.crafts]=(cost[options.crafts]||0)+1;
  if(options.blackMarket)cost.credits=(cost.credits||0)+2;
  const afford = canAfford(p, cost);
  if (!afford.ok) return { ok: false, cost, reason: afford.missing.join('；') };
  return { ok: true, cost, reason: '' };
}


export function checkManufacture(state, playerIdx, qty=1) {
 const p=state.players[playerIdx],unit=hasTech(p,'bioship_factories')?1:2;
 const deployed=state.systems.flatMap(s=>s.planets).filter(pl=>pl.conqueredBy===playerIdx).length;
 const spaceLeft=Math.max(0,Math.min(5-p.fleet,9-deployed-p.fleet));
 const maxQty=Math.min(spaceLeft,Math.floor(p.credits/unit)),q=Math.max(1,Math.floor(Number(qty)||1)),cost={credits:q*unit};
 if(state.phase!=='action'||state.activePlayerIdx!==playerIdx||p.ap<1)return {ok:false,cost,maxQty,qty:q,reason:'目前不能製造。'};
 if(q>maxQty)return {ok:false,cost,maxQty,qty:q,reason:'金錢或戰艦配件不足（手邊上限 5 艘）。'};
 return {ok:true,cost,maxQty,qty:q,reason:''};
}


export function checkRetrieve(state,playerIdx,qty=1,options={}) {
 const p=state.players[playerIdx],unit=Math.max(1,3-(hasFaction(p,'dhafizah')?1:0)-(state.soloScenario?.merchantUnlocked?.includes('retrieve_minus_1')?1:0)),q=Math.max(1,Math.floor(Number(qty)||1));
 const cost={credits:q*unit+(options.fanatic?3:0),research:q};
 const aff=canAfford(p,cost),maxQty=Math.min(p.research,Math.floor(p.credits/unit));
 const turn=state.phase==='action'&&state.activePlayerIdx===playerIdx&&(p.ap>0||!!options.nomadSource);
 return {ok:turn&&aff.ok,cost,qty:q,maxQty,reason:!turn?'目前不能考古。':aff.missing.join('；')};
}


export function checkNominate(state, playerIdx, slotIdx = null, options={}) {
  const p = state.players[playerIdx];
  const cost = (options.bribe===true||(options.bribe===undefined&&hasFaction(p,'quowen')&&p.influence<3))?{credits:5}:{influence:Math.max(0,3-(hasFaction(p,'auralis')?1:0))};
  if(options.offensive)cost.industry=1;
  const slots = state.congressSlots || [];
  const pCount = state.players.length;
  if (state.phase !== 'action' || state.activePlayerIdx !== playerIdx) return { ok: false, cost, reason: '目前不是你的行動回合。' };
  if (p.ap < 1) return { ok: false, cost, reason: '本輪行動點（AP）已用完。' };
  const counts = getPlayerOutpostCounts(state, playerIdx);
  if (counts.starports < 1 && state.soloScenario?.id !== 'new_home') return { ok: false, cost, reason: '提名需至少擁有 1 座已發展星球（升級星港）。' };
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
  return { ok: true, cost, reason: '', slotIndex: chosen.index, reward: state.soloScenario?.id === 'new_home' ? 5 : chosen.reward };
}

export function checkPlayFaction(state, playerIdx, factionId, mode) {
  const p = state.players[playerIdx];
  if (!p.hand.includes(factionId)) return { ok: false, reason: '此陣營不在你的手牌中。' };
  if (state.phase === 'draft') {
    if (state.activePlayerIdx !== playerIdx) return { ok: false, reason: '尚未輪到你挑選首席陣營。' };
    if (p.draftDone) return { ok: false, reason: '你已完成開局選陣營。' };
    return { ok: true, reason: '' };
  }
  if (state.phase !== 'action' || state.activePlayerIdx !== playerIdx) {
    return { ok: false, reason: '只能在自己的行動回合打出派系卡。' };
  }
  if (state.phase === 'action' && p.freeCardUsedThisTurn) {
    return { ok: false, reason: '本回合已使用過 1 次免費戰術打牌，請待下回合再使用。' };
  }
  if (mode === 'ideology') {
    if (p.customIdeology) return { ok: false, reason: '本局已使用過「指定終局意識形態」（每局限 1 次）。' };
  }
  if (mode === 'recruit') {
    const maxAlliance = state.soloScenario?.merchantUnlocked?.includes('four_main_factions') ? 4 : 3; if (p.alliance.length >= maxAlliance) return { ok: false, reason: `聯盟陣營已達上限（${maxAlliance} 個），可改用「戰術支援」棄牌換資源。` };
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
    power: p.power,
    prestige: p.prestige,
  })).sort((a, b) => b.fleet - a.fleet || b.power - a.power || b.prestige - a.prestige);
}

export function getConquerableTargets(state,winnerSeat,includeEmpty=true) {
 const p=state.players[winnerSeat];if(!p||p.fleet<1)return [];
 const targets=[];state.systems.forEach((sys,si)=>{if(!sys.revealed||si>getReachableMaxIndex(state,winnerSeat))return;
 sys.planets.forEach((pl,pi)=>{if(pl.owner===winnerSeat||pl.conqueredBy!=null||(!includeEmpty&&pl.owner==null)||isProtected(state,pl))return;
 targets.push({sysIdx:si,planetIdx:pi,sysCode:sys.code,planetType:pl.type,ownerSeat:pl.owner,level:pl.level});});});return targets;
}


export function getLegalActions(state, playerIdx) {
  const actions = [];
  const p = state.players[playerIdx];
  if (!p || state.activePlayerIdx !== playerIdx) return actions;
  if(state.pendingChoice)return getPendingFactionActions(state,playerIdx).flatMap(a=>['research','retrieve'].includes(a.type)?getActionVariants(state,a):[a]);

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

  actions.push(...getFreeFactionActions(state,playerIdx));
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
  for (const tech of getActiveTechList(state)) {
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

  return actions.flatMap(a=>['colonize','upgrade','research','trade','retrieve','nominate'].includes(a.type)?getActionVariants(state,a):[a]);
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

export function startProductionPhase(state) {
  const items = [];
  for (const p of state.players) {
    const bonusAp = Math.min(3, p.bonusApNextRound || 0);
    p.ap = 3 + bonusAp;
    p.bonusApNextRound = 0;
    p.freeCardUsedThisTurn = false;
    const creditGain = p.industry;
    gainResources(p, { credits: creditGain });
    let industryDecayed = false;
    if (p.industry > 0) {
      p.industry -= 1;
      industryDecayed = true;
    }
    let extraNote = '';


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

  // Human games settle end-of-production effects on explicit confirmation.
  state.productionAbilitiesPending = state.round;
  if (state.soloScenario?.id === 'interstellar_merchant') state.soloScenario.merchantHarvestDoneRound = 0;

  state.phaseReport = {
    type: 'production',
    round: state.round,
    items,
  };

  const humanIdx = findFirstHumanIdx(state);
  if (humanIdx >= 0) {
    // Pause so the player can review base production before end-of-phase abilities.
    state.phase = 'production';
    state.activePlayerIdx = humanIdx;
    state.activeTurnPos = Math.max(0, state.turnOrder.indexOf(humanIdx));
    updateHandoff(state);
  } else {
    resolveFactionProduction(state);
    state.productionAbilitiesPending = null;
    state.phase = 'action';
    state.activeTurnPos = 0;
    state.activePlayerIdx = state.turnOrder[0];
  }
}

function finishAfterWar(state) {
  const retired = [];
  if (state.round >= 2) {
    for (const p of state.players) {
      const keepLimit = Math.min(5,p.power+(hasTech(p,'energy_shields')?2:0));
      if (p.fleet > keepLimit) {
        const lost = p.fleet - keepLimit;
        loseFleet(p,lost);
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
    if (state.soloScenario) {
      state.soloScenario.outcome = evaluateSoloOutcome(state, true);
      addLog(state, '劇本結算', state.soloScenario.outcome?.won ? '#34d399' : '#fb7185', `${state.soloScenario.outcome?.won ? '🏆 勝利' : '💥 失敗'}：${state.soloScenario.outcome?.reason || ''}`);
      return;
    }
    const champ = state.winnerSummary[0];
    addLog(state, '終局結算', '#fde047', `五紀元結束！冠軍為「${champ.name}」（總分 ${champ.total} 分）。`);
    return;
  }

  // Scenario 4: Scythe gains +1 Prestige per 2 planets it owns at Galactic Phase
  if (state.soloScenario?.id === 'menace_swarm') {
    const bp = getBotOwnedPlanetsCount(state);
    const gainP = Math.floor(bp / 2);
    if (gainP > 0) {
      state.soloScenario.bot.prestige += gainP;
      addLog(state, '鐮刀蟲群', '#fb7185', `星際階段：依佔領 ${bp} 顆星球獲得 +${gainP} 聲望（共 ${state.soloScenario.bot.prestige}）。`);
    }
  }
  // Scenario 3: Transfer cubes to bottom 3 Special Trade tracks
  if (state.soloScenario?.id === 'interstellar_merchant' && state.pendingTransferCubes) {
    const mapKeys = [['manufacture', 1, '製造'], ['retrieve', 2, '考古'], ['supply', 3, '拾荒']];
    for (const [k, idx, lbl] of mapKeys) {
      const moved = state.pendingTransferCubes[k] || [];
      const mt = state.soloScenario.merchantTrades[idx];
      if (mt && !mt.completed && moved.length > 0) {
        for (let i = 0; i < moved.length && mt.filled < mt.slots.length; i++) {
          mt.cubes.push('player');
          mt.filled++;
        }
        if (mt.filled >= mt.slots.length) {
          mt.completed = true;
          const playerCubes = mt.cubes.filter(c => c === 'player').length;
          state.players[0].bonusApNextRound = Math.min(3, (state.players[0].bonusApNextRound || 0) + playerCubes);
          if (mt.abilityId && !state.soloScenario.merchantUnlocked.includes(mt.abilityId)) {
            state.soloScenario.merchantUnlocked.push(mt.abilityId);
          }
          addLog(state, '黃金時代', '#f5c563', `「${mt.name}」因${lbl}轉移填滿觸發黃金時代！下紀元 +${playerCubes} AP，並永久解鎖：${mt.abilityLabel}`);
        }
      }
      state.pendingTransferCubes[k] = [];
    }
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
          // Solo opponent cubes fill the trade track but do not own player AP.
          if (!state.players[ownerSeat]) return;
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
    .sort((a, b) => b.prestige - a.prestige || (b.prestigeStamp||0)-(a.prestigeStamp||0))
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
  if (state.soloScenario) {
    const solo = state.soloScenario;
    const p = state.players[0];
    // Scenario 3: No War Phase
    if (solo.id === 'interstellar_merchant') {
      finishAfterWar(state);
      return;
    }
    // Scenario 1: Outlaw Phase (Round 2+)
    if (solo.id === 'jamaireh_great') {
      if (state.round >= 2) {
        const unprot = [];
        state.systems.forEach((sys, si) => sys.planets.forEach((pl, pi) => {
          if (pl.owner === 0 && !isProtected(state, pl)) unprot.push({ sysIdx: si, planetIdx: pi, sysCode: sys.code, planetType: pl.type });
        }));
        if (unprot.length > 0) {
          state.pendingChoice = { type: 'outlaw_lose_planet', playerIdx: 0, resume: 'finishAfterWar' };
          addLog(state, '法外之徒', '#fb7185', `第 ${state.round} 紀元法外之徒襲擊：請自選 1 顆未受保護星球放棄！`);
          return;
        }
        addLog(state, '法外之徒', '#34d399', `第 ${state.round} 紀元法外之徒襲擊：我方星球皆受保護，安然無恙！`);
      }
      finishAfterWar(state);
      return;
    }
    // Scenario 2: Pursuit Phase (starts Round 1!)
    if (solo.id === 'new_home') {
      const bot = solo.bot;
      if (solo.playerPathIdx === solo.botPathIdx && bot.fleet > (p.fleet + p.power)) {
        state.phase = 'finished';
        state.winnerSummary = computeScoring(state);
        solo.outcome = {
          won: false,
          reason: `追擊階段與人類同星，我方總戰力（艦隊 ${p.fleet}＋軍力 ${p.power}）低於人類艦隊（${bot.fleet}），被徹底擊潰！`,
          checks: [{ label: '追擊階段守住星球', ok: false, detail: `${p.fleet + p.power} < ${bot.fleet}` }],
        };
        addLog(state, '追擊階段', '#fb7185', solo.outcome.reason);
        return;
      }
      const keepLimit = Math.min(5, p.power + (hasTech(p, 'energy_shields') ? 2 : 0));
      if (p.fleet > keepLimit) loseFleet(p, p.fleet - keepLimit);
      addLog(state, '追擊階段', '#34d399', `第 ${state.round} 紀元追擊階段平安度過！`);
      finishAfterWar(state);
      return;
    }
    // Scenario 4 (Scythe) & Scenario 5 (Zephrion): 1v1 War vs Solo Bot (Round 2+)
    if (state.round >= 2 && solo.bot) {
      const bot = solo.bot;
      const botPow = solo.id === 'menace_swarm' ? getScytheStrength(bot) : bot.power;
      const pWins = p.fleet > bot.fleet || (p.fleet === bot.fleet && p.power > botPow);
      const bWins = bot.fleet > p.fleet || (bot.fleet === p.fleet && botPow > p.power);
      if (pWins) {
        gainResources(p, { credits: 1, prestige: 1 });
        if (solo.id === 'the_learner') gainResources(p, { research: 2 });
        addLog(state, '戰爭階段', '#34d399', `我方成為霸主（艦隊 ${p.fleet} vs ${bot.fleet}）！獲得 +1 金幣、+1 聲望${solo.id === 'the_learner' ? '，及劇本額外 +2 發現' : ''}。`);
        const targets = getConquerableTargets(state, 0);
        if (targets.length > 0 || hasFaction(p, 'drorda')) {
          state.phase = 'war_conquer';
          state.activePlayerIdx = 0;
          state.warConquerState = { winnerSeat: 0, targetsCount: targets.length };
          return;
        }
      } else if (bWins) {
        if (solo.id === 'menace_swarm') {
          bot.prestige += 2;
          addLog(state, '戰爭階段', '#fb7185', `鐮刀蟲群成為霸主（艦隊 ${bot.fleet} vs ${p.fleet}），獲得 +2 聲望（不佔領星球）。`);
        } else {
          addLog(state, '戰爭階段', '#fb7185', `澤弗翁成為霸主（艦隊 ${bot.fleet} vs ${p.fleet}）。`);
        }
      } else {
        gainResources(p, { credits: 1, prestige: 1 });
        addLog(state, '戰爭階段', '#f5c563', `雙方戰力平手（艦隊 ${p.fleet}、軍力 ${p.power}），我方獲得 +1 金幣、+1 聲望。`);
      }
      // Trim bot cruisers? In official solo scenarios bot keeps cruisers up to strength or max 9 (Scythe/Zephrion keep per rules)
    }
    finishAfterWar(state);
    return;
  }
  // War Phase from Round 2 onwards (Official rules: compare Fleet first, then Power)
  if (state.round >= 2) {
    const ranked = getWarRanking(state);
    const first = ranked[0];
    const second = ranked[1];
    const isSoleWinner = first && (!second || first.fleet > second.fleet || first.power > second.power);
    const p1 = first ? state.players[first.seat] : null;
    let firstReward = 0;
    let secondReward = 0;

    const warRewards=state.players.length===2?[{credits:1,prestige:1}]:state.players.length===3?[{credits:2,prestige:1},{prestige:1}]:[{credits:3,prestige:1},{credits:1,prestige:1},{prestige:1}];
    const rewards=ranked.map(row=>{const rank=ranked.findIndex(r=>r.fleet===row.fleet&&r.power===row.power);const reward=warRewards[rank]||{};gainResources(state.players[row.seat],reward);return reward;});
    firstReward=rewards[0]?.prestige||0;secondReward=rewards[1]?.prestige||0;
    addLog(state,'戰爭階段','#fb7185',ranked.map((r,i)=>`${r.name}：${formatBundle(rewards[i])}`).join('；'));
    const targets = isSoleWinner ? getConquerableTargets(state, first.seat) : [];
    state.phaseReport = {
      type: 'war',
      round: state.round,
      ranked: ranked.map((row, idx) => ({
        ...row,
        reward:rewards[idx]?.prestige||0,
      })),
      isSoleWinner,
      winnerSeat: isSoleWinner ? first.seat : null,
      winnerName: isSoleWinner && p1 ? p1.name : null,
      targetsCount: targets.length,
      conquerNote: null,
    };

    if (isSoleWinner && (targets.length > 0 || hasFaction(p1,'drorda'))) {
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

function advanceTurn(state, previousPlayerIdx, complete=false) {
  syncFactionStrength(state);
  if(state.pendingChoice)return;
  if(state.phase==='action'&&!complete){state.pendingChoice={type:'afterAction',playerIdx:previousPlayerIdx,resume:'turn'};return;}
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
    if (state.soloScenario && complete && !state.soloScenario._botRolledThisTurn) {
      state.soloScenario._botRolledThisTurn = true;
      if (triggerSoloBotAfterAction(state)) return;
      if (state.phase === 'finished') return;
    }
    if (state.soloScenario) state.soloScenario._botRolledThisTurn = false;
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

function applyCoreAction(state, action) {
  const pIdx = action.playerIdx;
  const p = state.players[pIdx];
  if (!p) return { ok: false, error: '無效的玩家座位。' };

  if (action.type === 'confirm_production') {
    if (state.phase !== 'production') return { ok: false, error: '目前不在生產階段。' };
    // Older saves already settled these effects before showing Production; never double-charge them.
    if (state.productionAbilitiesPending === state.round) {
      resolveFactionProduction(state);
      state.productionAbilitiesPending = null;
    }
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
    const previousLevel = pl.level;
    const pType = PLANET_TYPES[pl.type];
    p.fleet = Math.max(0, p.fleet - 1);
    pl.owner = null;
    pl.level = 0;
    pl.conqueredBy = pIdx;
    p.conqueredCount = (p.conqueredCount || 0) + 1;
    acquiredPlanet(state,p,pl);
    if (state.soloScenario?.id === 'new_home') {
      const prevNode = state.soloScenario.path[state.soloScenario.playerPathIdx];
      if (prevNode) {
        const prevPl = state.systems[prevNode.sysIdx].planets[prevNode.planetIdx];
        prevPl.owner = null; prevPl.level = 0;
      }
      state.soloScenario.playerPathIdx += 1;
      if (checkSoloImmediateOutcome(state)) return { ok: true, toast: '🏆 抵達新家園！' };
    }
    if(hasFaction(p,'gnox'))gainResources(p,{credits:3});
    const lossLabel = previousLevel === 2 ? '星港' : '據點';
    const note = `【霸主佔領】派遣 1 艘戰艦佔領 ${sys.code} · ${pType.name}；${prevOwner ? prevOwner.name + '失去未受保護的' + lossLabel : '原為空置星球'}。`;
    addLog(state, p.name, p.colorHex, note, prevOwner ? {
      targetSeat: prevOwner.seat, title: `${prevOwner.name} · ${lossLabel}遭佔領`, ability: '霸主佔領',
    } : null);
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
    if(hasFaction(p,'drorda'))gainResources(p,{credits:2,prestige:1});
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
    resolveFactionDebut(state,p,action.factionId);
    addLog(state, p.name, p.colorHex, `選定首席陣營「${faction.name}」，獲得登場獎勵：${formatBundle(faction.debut)}。`);
    if(state.pendingChoice)state.pendingChoice.resume='draft';else advanceTurn(state, pIdx);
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
    resolveFactionDebut(state,p,action.factionId);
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
    const chk = checkColonize(state, pIdx, action.sysIdx, action.planetIdx, action.adaptCardId || null,action);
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
      p.freeCardUsedThisTurn=true;
      adaptNote = `棄置手牌「${f ? f.name : discardId}」提供一次性適應，`;
    }
    const alreadyInSystem=sys.planets.some(x=>x.owner===pIdx);
    spendResources(p, chk.cost);
    p.ap -= 1;
    pl.owner = pIdx;
    pl.level = 1;
    gainResources(p, pl.reward);
    acquiredPlanet(state,p,pl);
    if(action.curiosity)gainResources(p,{research:1});
    if(action.warrior)gainResources(p,{relics:1,prestige:1});
    if(hasFaction(p,'wudu')&&alreadyInSystem)gainResources(p,{relics:1});
    if(hasFaction(p,'sojourner'))state.pendingChoice={type:'nomadic',playerIdx:pIdx,resume:'turn',newPlanet:{sysIdx:action.sysIdx,planetIdx:action.planetIdx}};
    let extra = '';

    addLog(state, p.name, p.colorHex, `${adaptNote}花費 ${chk.cost.credits} 金幣在 ${sys.code} ${sys.name} 的「${pType.name}」建立據點，獲得 ${pl.label}${extra}。`);
    advanceTurn(state, pIdx);
    return { ok: true, toast: `${p.name} 建立${pType.name}據點` };
  }

  if (action.type === 'upgrade') {
    const chk = checkUpgrade(state, pIdx, action.sysIdx, action.planetIdx,action);
    if (!chk.ok) return { ok: false, error: chk.reason };
    const sys = state.systems[action.sysIdx];
    const pl = sys.planets[action.planetIdx];
    const pType = PLANET_TYPES[pl.type];
    spendResources(p, chk.cost);
    p.ap -= 1;
    pl.level = 2;
    gainResources(p, {prestige:1,...(action.developReward==='influence'?{influence:1}:{credits:1,industry:1})});
    if(action.subterranean)gainResources(p,{industry:1,relics:1});
    if(hasFaction(p,'usud')&&pl.type==='barren')gainResources(p,{industry:2});
    if(hasFaction(p,'morosol')&&['volcanic','desert'].includes(pl.type))gainResources(p,{industry:1,research:1});
    if(hasFaction(p,'haiqarim')&&pl.type==='volcanic')gainResources(p,{fleet:1,relics:1});
    if(hasTech(p,'ai_complex'))gainResources(p,{industry:1,fleet:2});
    if(hasTech(p,'ln_neo_construction'))gainResources(p,{research:3,industry:1});
    let extra = '';


    addLog(state, p.name, p.colorHex, `花費 ${chk.cost.credits} 金幣將 ${sys.code}「${pType.name}」升級為星港，獲得 +1 聲望與所選發展獎勵${extra}。`);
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
    if(hasFaction(p,'celestavis'))gainResources(p,{research:1});
    if(hasFaction(p,'sojourner'))gainResources(p,{credits:3});
    if(hasTech(p,'subspace_sensor'))gainResources(p,{relics:1,research:1});
    let extra = '';
    if (hasTech(p, 'deep_scanner')) {
      gainResources(p, { research: 1 });
      extra += '、深空掃描 +1 發現';
    }

    addLog(state, p.name, p.colorHex, `派遣 1 艦隊探索 ${sys.code} ${sys.name}，發現「${anom.revealedName}」：${anom.revealedLabel}${extra}。`);
    advanceTurn(state, pIdx);
    return { ok: true, toast: `${p.name} 發現 ${anom.revealedName}` };
  }

  if (action.type === 'research') {
    const chk = checkResearch(state, pIdx, action.techId, action.payMode || 'standard',action);
    if (!chk.ok) return { ok: false, error: chk.reason };
    const tech = getTechById(action.techId);
    spendResources(p, chk.cost);
    if(!action.nomadSource)p.ap -= 1;
    p.techs.push(tech.id);
    gainResources(p, tech.instant);
    if(tech.id==='quantum_archive')gainResources(p,action.xenology==='relics'?{relics:1}:{influence:2});
    if(tech.id==='ocean_ecology')gainResources(p,{prestige:ownedPlanets(state,p).filter(x=>['oceanic','verdant'].includes(x.type)).length});
    if(tech.id==='xenobiology')gainResources(p,{prestige:new Set(ownedPlanets(state,p).map(x=>x.type)).size});
    if(tech.id==='cloaking_cruiser')state.players.filter(r=>r.seat!==pIdx).forEach(r=>{
      const before=r.fleet;loseFleet(r,2);logResourceLoss(state,p,r,'隱形戰艦','戰艦',before,r.fleet);
    });
    if (tech.id === 'ln_synthetic_cloning') gainResources(p, { industry: p.techs.length });
    if(tech.id==='space_telescope')state.systems[0].anomalies.push(...[0,1].map(i=>({id:`private_${pIdx}_${i}`,privateSeat:pIdx,x:30+i*40,y:50,claimedBy:null,_hidden:JSON.parse(JSON.stringify(ANOMALY_POOL[Math.floor(Math.random()*ANOMALY_POOL.length)]))})));
    if(tech.id==='psionic_connection')gainResources(p,{prestige:action.psionicSpend||0});
    if(action.mastermind)gainResources(p,{fleet:2,research:1});
    if(tech.advanced&&hasFaction(p,'ophrellic'))gainResources(p,{influence:1});
    let extra = '';


    addLog(state, p.name, p.colorHex, `花費 ${formatBundle(chk.cost)} 研發「${tech.name}」，獲得 ${formatBundle(tech.instant)}${extra}。`);
    advanceTurn(state, pIdx);
    return { ok: true, toast: `${p.name} 研發 ${tech.name}` };
  }

  if (action.type === 'trade') {
    const chk = checkTrade(state, pIdx, action.contractId,action);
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
    if(hasFaction(p,'mobesus'))gainResources(p,{credits:1});
    if(hasFaction(p,'mazarfa'))gainResources(p,{credits:2*ownedPlanets(state,p).filter(x=>x.type==='desert').length});
    if(action.diplomatic)gainResources(p,{[action.diplomatic]:1});
    if(action.crafts)gainResources(p,{prestige:1});
    if(action.blackMarket)gainResources(p,{relics:1});
    let extra = '';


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
    const chk = checkRetrieve(state, pIdx,action.qty||1,action);
    if (!chk.ok) return { ok: false, error: chk.reason };
    spendResources(p, chk.cost);
    if(!action.nomadSource){p.ap -= 1;if(state.pendingTransferCubes)state.pendingTransferCubes.retrieve.push(pIdx);}
    gainResources(p,{relics:chk.qty});
    if(action.fanatic)gainResources(p,{influence:2});
    const retTarget = getContractById(state.tradeSlots?.[1]?.id)?.name || '第2張貿易卡';
    addLog(state, p.name, p.colorHex, `執行「考古」花費 ${chk.cost.credits} 金幣、1 發現，獲得 ${chk.qty} 文物（方塊將於星際階段轉移至「${retTarget}」）。`);
    advanceTurn(state, pIdx);
    return { ok: true, toast: `${p.name} 考古 +1 文物` };
  }

  if (action.type === 'nominate') {
    const chk = checkNominate(state, pIdx, action.slotIndex ?? null,action);
    if (!chk.ok) return { ok: false, error: chk.reason };
    const slot = state.congressSlots[chk.slotIndex];
    spendResources(p, chk.cost);
    p.ap -= 1;
    slot.owner = pIdx;
    gainResources(p, { prestige: slot.reward });
    if(hasFaction(p,'celestavis'))gainResources(p,{prestige:Math.floor(p.techs.length/2)});
    if(action.offensive)gainResources(p,{fleet:3,prestige:1});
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
    gainResources(p,{credits:hasFaction(p,'scythe')?2:1});
    const supTarget = getContractById(state.tradeSlots?.[2]?.id)?.name || '第3張貿易卡';
    addLog(state, p.name, p.colorHex, `執行「休整補給／拾荒」，獲得拾荒金錢（方塊將於星際階段轉移至「${supTarget}」）。`);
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
    const outpostPts = counts.outposts;
    const starportPts = counts.starports * 2;
    const relicPts = p.relics;
    const techPts = 0;
    const activeIdeo = getMajorIdeology(p);
    let ideologyPts = 0;
    let ideologyLabel = '無';
    if (activeIdeo) {
      const idObj = IDEOLOGIES[activeIdeo];
      ideologyLabel = (idObj ? idObj.name : activeIdeo) + (p.customIdeology ? '（指定）' : '');
      if (activeIdeo === 'science') ideologyPts = p.techs.filter(id=>getTechById(id)?.advanced).length;
      else if (activeIdeo === 'industry') ideologyPts = counts.starports;
      else if (activeIdeo === 'explore') ideologyPts = Math.floor(p.relics/2);
      else if (activeIdeo === 'military') ideologyPts = state.systems.flatMap(s=>s.planets).filter(pl=>pl.conqueredBy===p.seat).length;
      else if (activeIdeo === 'diplomacy') ideologyPts = Math.floor(p.prestige/4);
    }

    // Celestial Senate extra alliance bonus
    let factionBonusPts = hasTech(p,'galactic_network')?counts.outposts+counts.starports*2:0;
    if (hasTech(p, 'ln_planet_complex')) factionBonusPts += ownedPlanets(state, p).filter(pl => pl.type === 'barren').length;
    if (hasTech(p, 'ln_supreme_data')) factionBonusPts += p.techs.length;
    if (hasTech(p, 'ln_aggression_protocols')) factionBonusPts += p.fleet + state.systems.flatMap(s => s.planets).filter(pl => pl.conqueredBy === p.seat).length;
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
      prestigeStamp:p.prestigeStamp||0,
      total,
    };
  });

  rows.sort((a, b) => b.total - a.total || b.prestigePts - a.prestigePts || b.prestigeStamp - a.prestigeStamp);
  return rows.map((r, i) => ({ ...r, rank: i + 1 }));
}

// Official faction lifecycle and explicit paid options.
export function ownedPlanets(state,p){return state.systems.flatMap(s=>s.planets).filter(pl=>pl.owner===p.seat||pl.conqueredBy===p.seat);}
export function getMajorIdeology(p){
 if(p.customIdeology)return p.customIdeology;
 const counts={};for(const fid of p.alliance){const id=getFactionById(fid)?.ideology;if(id)counts[id]=(counts[id]||0)+1;}
 const high=Math.max(0,...Object.values(counts)),winners=Object.keys(counts).filter(k=>counts[k]===high);
 if(winners.length===1)return winners[0];
 return null;
}
export function syncFactionStrength(state){for(const p of state.players){
 if(state.soloScenario?.id==='jamaireh_great'&&p.seat===0)p.soloBonusFactions=getSoloExtraFactions(state,0);
 p.basePower??=p.power||0;
 p.deployedFleetCount=state.systems.flatMap(s=>s.planets).filter(pl=>pl.conqueredBy===p.seat).length;
 let bonus=0;
 if(hasFaction(p,'haiqarim'))bonus+=Math.min(3,Math.floor(p.relics/2));
 if(hasFaction(p,'slasher'))bonus+=Math.floor(p.fleet/2);
 if(hasFaction(p,'mutant'))bonus+=Math.floor(new Set(ownedPlanets(state,p).map(pl=>pl.type)).size/2);
 p.factionPowerBonus=bonus;p.power=Math.min(12,p.basePower+bonus);
}}
function loseFleet(p,n){const loss=Math.min(p.fleet,n);p.fleet-=loss;if(loss>0&&(hasFaction(p,'feimur-v5')||hasTech(p,'ln_recycling_protocols')))gainResources(p,{credits:2});return loss;}
function acquiredPlanet(state,p,pl){
 if(pl.type==='oceanic'&&hasFaction(p,'mersoma'))gainResources(p,{influence:1});
 if(pl.type==='desert'&&hasFaction(p,'inaam'))gainResources(p,{relics:1});
}
export function isProtected(state,pl){
 if(pl.conqueredBy!=null)return true;
 if(pl.owner==null || pl.owner < 0)return false;
 const p=state.players[pl.owner];
 if(p.fleet>=getPlayerOutpostCounts(state,p.seat).total)return true;
 if(pl.level===2&&hasTech(p,'aegis_citadel'))return true;
 if(hasTech(p,'water_dome')&&['oceanic','arctic'].includes(pl.type))return true;
 return hasFaction(p,'yojima')&&['verdant','desert'].includes(pl.type);
}
function resolveFactionDebut(state,p,id){
 const gains={ophrellic:{relics:2,research:1},voicavus:{industry:p.techs.length},vlandeur:{influence:2},drorda:{power:1},bjordolf:{power:1},dhafizah:{influence:1,prestige:1},ujamba:{relics:1,industry:1},ichorpion:{influence:1}};
 if(gains[id])gainResources(p,gains[id]);
 if(id==='pholtar'){const n=getPlayerOutpostCounts(state,p.seat).outposts;gainResources(p,{credits:n,research:n});}
 if(id==='quowen')for(const other of state.players)if(other.seat!==p.seat){
  const before=other.fleet;loseFleet(other,1);logResourceLoss(state,p,other,'陰謀','戰艦',before,other.fleet);
 }
 if(id==='ichorpion')for(const other of state.players)if(other.seat!==p.seat){
  const before=other.influence;other.influence=Math.max(0,other.influence-1);logResourceLoss(state,p,other,'心靈控制','影響力',before,other.influence);
 }
 if(id==='shrynix')state.pendingChoice={type:'surprise',playerIdx:p.seat,resume:'stay'};
 syncFactionStrength(state);
}
function resolveFactionProduction(state){
 const changes=state.players.map(p=>{const planets=ownedPlanets(state,p),g={};const add=(k,n)=>g[k]=(g[k]||0)+n;
 if(hasFaction(p,'legarchaea'))add('credits',2*planets.filter(x=>x.type==='oceanic').length);
 if(hasFaction(p,'vlandeur'))add('prestige',Math.floor(p.relics/3));
 if(hasFaction(p,'zahaleon'))add('fleet',getPlayerOutpostCounts(state,p.seat).starports);
 if(hasFaction(p,'bjordolf'))add('industry',Math.floor(p.fleet/2));
 if(hasFaction(p,'mutant')&&p.industry===0){add('fleet',2);add('research',1);}
 if(hasFaction(p,'morosol'))add('industry',planets.filter(x=>x.type==='volcanic').length);
 if(hasFaction(p,'wudu'))add('research',planets.filter(x=>x.type==='verdant').length);
 if(hasFaction(p,'guliee'))add('research',Math.floor(p.industry/3));
 return g;});
 const attacks=state.players.map(p=>state.players.filter(other=>other.seat!==p.seat&&hasFaction(other,'z-qhikeox')));
 // Separate simultaneous loss events, so Recycling Protocols triggers once per attacking faction.
 state.players.forEach((p,i)=>{
  for(const attacker of attacks[i]){
   const before=p.fleet,loss=loseFleet(p,1);
    if(loss>0)logResourceLoss(state,attacker,p,'高度侵略','戰艦',before,p.fleet);
    else addLog(state,attacker.name,attacker.colorHex,`生產結束派系能力【高度侵略】：${p.name}沒有手邊戰艦，本次未損失戰艦。`);
  }
  gainResources(p,changes[i]);
  if(Object.values(changes[i]).some(Boolean))addLog(state,p.name,p.colorHex,`生產結束派系能力：${formatBundle(changes[i])}`);
 });
  if (state.soloScenario?.id === 'jamaireh_great') {
    const p0 = state.players[0];
    const gvp = state.systems.flatMap(s => s.planets).reduce((acc, pl) => acc + (pl.owner === 0 ? pl.level : 0), 0);
    const bonus = gvp >= 8 ? { industry: 1, influence: 1, relics: 1, prestige: 2 }
      : gvp >= 6 ? { industry: 1, influence: 1, relics: 1 }
      : gvp >= 4 ? { industry: 1, influence: 1 }
      : gvp >= 2 ? { industry: 1 } : null;
    if (bonus) {
      gainResources(p0, bonus);
      addLog(state, '劇本獎勵', '#f5c563', `賈瑪雷赫星系分數 ${gvp} 分，生產額外獲得：${formatBundle(bonus)}。`);
    }
  }
 syncFactionStrength(state);
}
const EXCHANGES={
 credit_industry:{label:'支付 2 金錢，獲得 1 生產力',cost:{credits:2},gain:{industry:1}},
 research_credit:{label:'支付 1 發現，獲得 1 金錢',cost:{research:1},gain:{credits:1}},
 influence_credit:{label:'支付 1 影響力，獲得 1 金錢',cost:{influence:1},gain:{credits:1}},
 shapeshift:{faction:'inor-xelids',label:'變形戰艦：1 發現換 2 戰艦',cost:{research:1},gain:{fleet:2}},
 pragmatic:{faction:'mobesus',label:'務實交易：1 文物換 5 金錢',cost:{relics:1},gain:{credits:5}},
 charity:{faction:'cheiki',label:'慷慨捐助：5 金錢換 1 影響力、1 聲望',cost:{credits:5},gain:{influence:1,prestige:1}},
 mechanic:{faction:'mazarfa',label:'機械師：1 生產力換 1 金錢',cost:{industry:1},gain:{credits:1}},
 lithoid:{faction:'guliee',label:'岩質體：1 發現換 2 金錢',cost:{research:1},gain:{credits:2}},
 pirate:{faction:'gnox',label:'海盜：1 戰艦換 2 金錢',cost:{fleet:1},gain:{credits:2}},
 matrix:{faction:'slasher',label:'基地矩陣：1 生產力換 1 戰艦',cost:{industry:1},gain:{fleet:1}},
 resonance:{faction:'ichorpion',label:'心靈共振：2 發現換 1 文物',cost:{research:2},gain:{relics:1}}
};
export function getFreeFactionActions(state,idx){
 const p=state.players[idx];if(state.phase!=='action'||state.activePlayerIdx!==idx||(state.pendingChoice&&state.pendingChoice.type!=='afterAction')||(p.ap<1&&state.pendingChoice?.type!=='afterAction'))return [];
 const actions=[];
 for(const [id,e] of Object.entries(EXCHANGES))if((!e.faction||hasFaction(p,e.faction))&&canAfford(p,e.cost).ok&&Object.entries(e.gain).some(([k])=>p[k]<({credits:12,industry:12,fleet:5}[k]??Infinity)))actions.push({type:'free_exchange',playerIdx:idx,exchange:id,label:e.label,cost:e.cost,gain:e.gain});
 if(hasFaction(p,'ghusama')&&p.credits>=2){} // Black Market is an optional Trade rider, not a Free action.
 if(hasFaction(p,'scythe')&&p.fleet>=3)for(const t of getConquerableTargets(state,idx))actions.push({type:'swarm',playerIdx:idx,sysIdx:t.sysIdx,planetIdx:t.planetIdx,label:`群湧：付 3 戰艦佔領 ${t.sysCode} ${PLANET_TYPES[t.planetType].name}，得 1 金錢`});
 if (state.soloScenario?.id === 'the_learner') {
  if (hasTech(p, 'ln_mystic_energy') && p.relics >= 1) actions.push({ type: 'solo_learner_mystic', playerIdx: idx, label: '神秘能量：1 文物 → +1 金錢、+1 發現、+1 聲望' });
  if (hasTech(p, 'ln_rail_cannon') && p.research >= 2 && state.soloScenario.bot.fleet >= 1) actions.push({ type: 'solo_learner_rail', playerIdx: idx, label: '磁軌砲：2 發現 → 澤弗翁失去 1 戰艦' });
 }
 return actions;
}
export function getPendingFactionActions(state,idx){
 const pending=state.pendingChoice,p=state.players[idx];if(!pending||pending.playerIdx!==idx)return [];
 const out=[{type:'skip_faction_choice',playerIdx:idx,label:pending.type==='afterAction'?'結束此回合':'不使用這次能力，繼續'}];
 if(pending.type==='afterAction'){out.push(...getFreeFactionActions(state,idx));if(!p.freeCardUsedThisTurn)for(const factionId of p.hand)for(const [mode,type] of [['recruit','recruit_faction'],['support','support_faction'],['ideology','set_ideology']])if(checkPlayFaction(state,idx,factionId,mode).ok)out.push({type,playerIdx:idx,factionId,label:`${mode==='recruit'?'招募':mode==='support'?'棄牌支援':'指定理念'}：${getFactionById(factionId).name}`});return out;}
 if(pending.type==='surprise')for(const t of getConquerableTargets(state,idx))out.push({type:'surprise_conquer',playerIdx:idx,sysIdx:t.sysIdx,planetIdx:t.planetIdx,label:`突襲：付 1 戰艦佔領 ${t.sysCode} ${PLANET_TYPES[t.planetType].name}`});
 if(pending.type==='nomadic')state.systems.forEach((sys,si)=>sys.planets.forEach((pl,pi)=>{if(pl.owner!==idx||pl.level!==1||(pending.newPlanet?.sysIdx===si&&pending.newPlanet?.planetIdx===pi))return;const source={sysIdx:si,planetIdx:pi};
 out.push({type:'nomadic_remove',playerIdx:idx,nomadSource:source,label:`遊牧：只收回 ${sys.code} ${PLANET_TYPES[pl.type].name} 的方塊，不執行額外行動`});
 for(const t of TECHS)for(const mode of ['standard','alt']){const a={type:'research',playerIdx:idx,techId:t.id,payMode:mode,nomadSource:source};if(checkResearch(state,idx,t.id,mode,a).ok)out.push({...a,label:`遊牧：收回 ${sys.code} ${PLANET_TYPES[pl.type].name} 方塊，研發 ${t.name}（${mode==='alt'?'發現':'金錢'}）`});}
 const a={type:'retrieve',playerIdx:idx,qty:1,nomadSource:source};if(checkRetrieve(state,idx,1,a).ok)out.push({...a,label:`遊牧：收回 ${sys.code} ${PLANET_TYPES[pl.type].name} 方塊，考古 1 文物`});
 }));
 if (pending.type === 'swarm_die_mod') {
  const outMod = [{ type: 'solo_swarm_die_resolve', playerIdx: 0, delta: 0, label: `維持原點數（${pending.roll} 點）` }];
  if (pending.roll < 6) outMod.push({ type: 'solo_swarm_die_resolve', playerIdx: 0, delta: 1, label: `付 1 影響得 +1 戰艦，改為 ${pending.roll + 1} 點` });
  if (pending.roll > 1) outMod.push({ type: 'solo_swarm_die_resolve', playerIdx: 0, delta: -1, label: `付 1 影響得 +1 戰艦，改為 ${pending.roll - 1} 點` });
  return outMod;
 }
 if (pending.type === 'zephrion_colonize') {
  const zOut = [];
  state.systems.forEach((sys, si) => {
   if (si > state.fleetPos) return;
   sys.planets.forEach((pl, pi) => {
    if (pl.owner === null && pl.conqueredBy == null) zOut.push({ type: 'solo_zephrion_colonize', playerIdx: 0, sysIdx: si, planetIdx: pi, label: `讓澤弗翁殖民 ${sys.code} ${PLANET_TYPES[pl.type].name}` });
   });
  });
  return zOut.length ? zOut : [{ type: 'skip_faction_choice', playerIdx: 0, label: '無可殖民星球，繼續' }];
 }
 if (pending.type === 'outlaw_lose_planet') {
  const oOut = [];
  state.systems.forEach((sys, si) => sys.planets.forEach((pl, pi) => {
   if (pl.owner === 0 && !isProtected(state, pl)) oOut.push({ type: 'solo_outlaw_lose_planet', playerIdx: 0, sysIdx: si, planetIdx: pi, label: `放棄 ${sys.code} ${PLANET_TYPES[pl.type].name}（${pl.level === 2 ? '星港' : '據點'}）` });
  }));
  return oOut.length ? oOut : [{ type: 'skip_faction_choice', playerIdx: 0, label: '無未受保護星球，繼續' }];
 }
 if (pending.type === 'swarm_clear_pick') {
  const sOut = [{ type: 'skip_faction_choice', playerIdx: 0, label: '取消摧毀' }];
  state.systems.forEach((sys, si) => sys.planets.forEach((pl, pi) => {
   if (pl.owner === -1) sOut.push({ type: 'solo_swarm_clear_exec', playerIdx: 0, sysIdx: si, planetIdx: pi, label: `摧毀蟲群於 ${sys.code} ${PLANET_TYPES[pl.type].name} 的方塊` });
  }));
  return sOut;
 }
 return out;
}
export function getActionVariants(state,action){
 const p=state.players[action.playerIdx];if(!p)return [];
 let out=[{...action}];const choices=(key,values)=>out=out.flatMap(a=>values.map(v=>({...a,[key]:v})));
 const has=id=>hasFaction(p,id);
 if(action.type==='colonize'){if(has('human'))choices('curiosity',[false,true]);if(has('yojima'))choices('warrior',[false,true]);}
 if(action.type==='upgrade'){choices('developReward',['influence','industry']);if(has('feimur-v5'))choices('industryPayment',[false,true]);if(has('picocivis'))choices('subterranean',[false,true]);}
 if(action.type==='research'){if(has('collective'))choices('mastermind',[false,true]);if(action.techId==='quantum_archive')choices('xenology',['influence','relics']);if(action.techId==='psionic_connection')choices('psionicSpend',Array.from({length:p.influence+1},(_,i)=>i));}
 if(action.type==='trade'){if(has('human'))choices('diplomatic',[null,'influence','prestige']);if(has('ujamba'))choices('crafts',[null,'research','industry']);if(has('ghusama'))choices('blackMarket',[false,true]);}
 if(action.type==='retrieve'&&has('inaam'))choices('fanatic',[false,true]);
 if(action.type==='nominate'){if(has('quowen'))choices('bribe',[false,true]);if(has('ikhnopede'))choices('offensive',[false,true]);}
 return out.filter(a=>checkAction(state,a).ok).map(a=>({...a,label:describeAction(state,a)}));
}
export function checkAction(state,a){
 const i=a.playerIdx;
 if(a.type==='colonize')return checkColonize(state,i,a.sysIdx,a.planetIdx,a.adaptCardId||null,a);
 if(a.type==='upgrade')return checkUpgrade(state,i,a.sysIdx,a.planetIdx,a);
 if(a.type==='research')return checkResearch(state,i,a.techId,a.payMode||'standard',a);
 if(a.type==='trade')return checkTrade(state,i,a.contractId,a);
 if(a.type==='retrieve')return checkRetrieve(state,i,a.qty||1,a);
 if(a.type==='nominate')return checkNominate(state,i,a.slotIndex??null,a);
 return {ok:true};
}
export function describeAction(state,a){
 const names={colonize:'殖民',upgrade:'發展',research:'研發',trade:'貿易',retrieve:'考古',nominate:'提名'};
 const bits=[names[a.type]||a.type];
 if(a.techId)bits.push(getTechById(a.techId)?.name);
 for(const [k,text] of Object.entries({curiosity:'好奇心：+1 發現',warrior:'戰士傳統：+1 文物、1 聲望',industryPayment:'改付 2 生產力',subterranean:'地下殖民地：+1 生產力、1 文物',mastermind:'集體智慧：+2 戰艦、1 發現',blackMarket:'黑市：+1 文物',fanatic:'狂熱：+2 影響力',bribe:'賄賂：改付 5 金錢',offensive:'政治攻勢：+3 戰艦、1 聲望'}))if(a[k])bits.push(text);
 if(a.developReward)bits.push(a.developReward==='influence'?'獲得 1 影響力':'獲得 1 金錢與 1 生產力');
 if(a.diplomatic)bits.push('外交手腕：+1 '+RESOURCE_LABELS[a.diplomatic]);
 if(a.crafts)bits.push('工藝：支付 1 '+RESOURCE_LABELS[a.crafts]+'，得 1 聲望');
 if(a.xenology)bits.push(a.xenology==='relics'?'獲得 1 文物':'獲得 2 影響力');
 if(a.psionicSpend)bits.push(`靈能連結：追加 ${a.psionicSpend} 影響力換聲望`);
 const chk=checkAction(state,a);if(chk.cost)bits.push('支付 '+formatBundle(chk.cost));return bits.join(' · ');
}
const RESOURCE_LABELS={influence:'影響力',prestige:'聲望',research:'發現',industry:'生產力'};
function validateOptions(state,a){
 const p=state.players[a.playerIdx],requirements={curiosity:'human',warrior:'yojima',industryPayment:'feimur-v5',subterranean:'picocivis',mastermind:'collective',diplomatic:'human',crafts:'ujamba',blackMarket:'ghusama',fanatic:'inaam',bribe:'quowen',offensive:'ikhnopede'};
 for(const [key,id] of Object.entries(requirements))if(a[key]&&!hasFaction(p,id))return '聯盟沒有這項能力。';
 if(a.diplomatic&&!['influence','prestige'].includes(a.diplomatic))return '外交獎勵無效。';
 if(a.crafts&&!['research','industry'].includes(a.crafts))return '工藝支付資源無效。';
 if(a.psionicSpend!=null&&(!Number.isInteger(a.psionicSpend)||a.psionicSpend<0||a.psionicSpend>p.influence||a.techId!=='psionic_connection'))return '靈能連結支付無效。';
 if(a.nomadSource){const pl=state.systems[a.nomadSource.sysIdx]?.planets[a.nomadSource.planetIdx];if(state.pendingChoice?.type!=='nomadic'||state.pendingChoice.playerIdx!==p.seat||!pl||pl.owner!==p.seat||pl.level!==1||(state.pendingChoice.newPlanet?.sysIdx===a.nomadSource.sysIdx&&state.pendingChoice.newPlanet?.planetIdx===a.nomadSource.planetIdx))return '無效的遊牧方塊（不可使用已發展或剛殖民的星球）。';}
 return '';
}
function conquerPlanet(state,p,a){
 const sys=state.systems[a.sysIdx],pl=sys.planets[a.planetIdx],previousOwner=state.players[pl.owner];
 const lossLabel=pl.level===2?'星港':'據點';
 const ability=a.type==='swarm'?'鐮刀蟲 · 群湧':'什萊尼克斯 · 突襲';
 const cost=a.type==='swarm'?'支付 2 艘戰艦，再派遣 1 艘戰艦':'派遣 1 艘戰艦';
 pl.owner=null;pl.level=0;pl.conqueredBy=p.seat;
 acquiredPlanet(state,p,pl);if(hasFaction(p,'gnox'))gainResources(p,{credits:3});
 addLog(state,p.name,p.colorHex,`【${ability}】${cost}佔領 ${sys.code} · ${PLANET_TYPES[pl.type].name}；${previousOwner?previousOwner.name+'失去未受保護的'+lossLabel:'原為空置星球'}。`,previousOwner?{
   targetSeat:previousOwner.seat,title:`${previousOwner.name} · ${lossLabel}遭佔領`,ability
 }:null);
}
export function applyAction(state,action){
 const p=state.players[action.playerIdx];if(!p)return {ok:false,error:'玩家不存在。'};
 if(!action.type.startsWith('confirm_')&&state.activePlayerIdx!==p.seat)return {ok:false,error:'目前不是你的回合。'};
 syncFactionStrength(state);
 const error=validateOptions(state,action);if(error)return {ok:false,error};
 const pending=state.pendingChoice;
 if (action.type.startsWith('solo_')) {
  const solo = state.soloScenario;
  if (!solo) return { ok: false, error: '目前非單人劇本模式。' };
  if (action.type === 'solo_new_home_calm') {
   if (p.influence < 1) return { ok: false, error: '影響力不足。' };
   spendResources(p, { influence: 1 }); gainResources(p, { prestige: 1 });
   solo.bot.aggressive = Math.max(1, solo.bot.aggressive - 1);
   addLog(state, p.name, p.colorHex, '劇本自由行動：1 影響力 → +1 聲望、人類侵略等級 -1。');
   checkSoloImmediateOutcome(state); syncFactionStrength(state); return { ok: true, toast: '+1 聲望、人類侵略 -1' };
  }
  if (action.type === 'solo_new_home_dash') {
   const nextNode = solo.path[solo.playerPathIdx + 1];
   if (p.research < 1 || !nextNode) return { ok: false, error: '發現不足或已達終點。' };
   if (nextNode.sysIdx > getReachableMaxIndex(state, 0)) return { ok: false, error: '下一站超出航程。' };
   spendResources(p, { research: 1 });
   const prevNode = solo.path[solo.playerPathIdx];
   if (prevNode) { const prevPl = state.systems[prevNode.sysIdx].planets[prevNode.planetIdx]; prevPl.owner = null; prevPl.level = 0; }
   solo.playerPathIdx += 1;
   const curPl = state.systems[nextNode.sysIdx].planets[nextNode.planetIdx];
   curPl.owner = 0; curPl.level = 1;
   solo.bot.aggressive = Math.min(5, solo.bot.aggressive + 1);
   addLog(state, p.name, p.colorHex, `劇本自由行動：1 發現 → 推進至 ${nextNode.sysCode} ${PLANET_TYPES[nextNode.type].name}（不拿資源），人類侵略 +1。`);
   checkSoloImmediateOutcome(state); syncFactionStrength(state); return { ok: true, toast: '已推進至下一顆星球！' };
  }
  if (action.type === 'solo_special_trade') {
   if (state.phase !== 'action' || p.ap < 1 || state.pendingChoice) return { ok: false, error: '目前無法執行特殊貿易。' };
   const mt = solo.merchantTrades?.[action.tradeIdx];
   if (!mt || mt.completed) return { ok: false, error: '此貿易軌道已完成。' };
   const slot = mt.slots[mt.filled];
   const aff = canAfford(p, slot.cost);
   if (!aff.ok) return { ok: false, error: aff.missing.join('；') };
   p.ap -= 1; spendResources(p, slot.cost); gainResources(p, slot.gain);
   mt.cubes.push('player'); mt.filled += 1;
   let msg = `執行特殊貿易「${mt.name}」：付 ${formatBundle(slot.cost)} → 得 ${formatBundle(slot.gain)}`;
   if (mt.filled >= mt.slots.length) {
    mt.completed = true;
    const retCubes = mt.cubes.filter(c => c === 'player').length;
    p.bonusApNextRound = Math.min(3, (p.bonusApNextRound || 0) + retCubes);
    if (mt.abilityId && !solo.merchantUnlocked.includes(mt.abilityId)) solo.merchantUnlocked.push(mt.abilityId);
    msg += `（✨ 黃金時代！下紀元 +${retCubes} AP）`;
   }
   addLog(state, p.name, p.colorHex, msg);
   advanceTurn(state, 0); syncFactionStrength(state); return { ok: true, toast: '特殊貿易完成' };
  }
  if (action.type === 'solo_merchant_harvest') {
   if (solo.id !== 'interstellar_merchant' || state.phase !== 'production' || solo.merchantHarvestDoneRound === state.round) return {ok:false,error:'商會生產每輪只能在生產階段使用一次。'};
   const owned = ownedPlanets(state, p);
   const cost = { credits: owned.length * 2 };
   const aff = canAfford(p, cost);
   if (!owned.length || !aff.ok) return { ok: false, error: '金幣不足或尚無星球。' };
   spendResources(p, cost);
   for (const pl of owned) gainResources(p, pl.reward);
   solo.merchantHarvestDoneRound = state.round;
   addLog(state, p.name, p.colorHex, `商會生產能力：付 ${cost.credits} 金幣，再次領取全部 ${owned.length} 顆星球資源！`);
   syncFactionStrength(state); return { ok: true, toast: '已再次領取全部星球資源！' };
  }
  if (action.type === 'solo_swarm_clear_planet') {
   const str = getScytheStrength(solo.bot);
   if (p.fleet < 2 * str || getBotOwnedPlanetsCount(state) < 1) return { ok: false, error: '戰艦不足或無蟲群星球。' };
   state.pendingChoice = { type: 'swarm_clear_pick', playerIdx: 0, resume: pending?.type === 'afterAction' ? 'post' : 'stay' };
   return { ok: true, toast: '請選擇要摧毀的蟲群星球' };
  }
  if (action.type === 'solo_swarm_clear_exec') {
   const str = getScytheStrength(solo.bot);
   const pl = state.systems[action.sysIdx]?.planets[action.planetIdx];
   if (!pl || pl.owner !== -1 || p.fleet < 2 * str) return { ok: false, error: '目標或戰艦不足。' };
   loseFleet(p, 2 * str); pl.owner = null; pl.level = 0; pl.botTag = null;
   state.pendingChoice = pending?.resume === 'post' ? { type: 'afterAction', playerIdx: 0, resume: 'turn' } : null;
   addLog(state, p.name, p.colorHex, `付 ${2 * str} 戰艦摧毀蟲群於 ${state.systems[action.sysIdx].code} ${PLANET_TYPES[pl.type].name} 的方塊！`);
   syncFactionStrength(state); return { ok: true, toast: '已摧毀蟲群星球方塊！' };
  }
  if (action.type === 'solo_swarm_destroy_ships') {
   if (p.fleet < 1 || solo.bot.fleet < 1) return { ok: false, error: '戰艦不足或蟲群無戰艦。' };
   const dmg = solo.bot.evolution >= 4 ? 1 : 2;
   loseFleet(p, 1); solo.bot.fleet = Math.max(0, solo.bot.fleet - dmg);
   addLog(state, p.name, p.colorHex, `付 1 戰艦擊毀 ${dmg} 艘鐮刀蟲群戰艦（蟲群剩 ${solo.bot.fleet} 艘）。`);
   syncFactionStrength(state); return { ok: true, toast: `擊毀 ${dmg} 艘蟲群戰艦！` };
  }
  if (action.type === 'solo_swarm_die_resolve') {
   if (pending?.type !== 'swarm_die_mod') return { ok: false, error: '無待決蟲群骰。' };
   const d = Number(action.delta) || 0;
   if (d !== 0) {
    if (p.influence < 1) return { ok: false, error: '影響力不足。' };
    spendResources(p, { influence: 1 }); gainResources(p, { fleet: 1 });
   }
   const finalRoll = Math.max(1, Math.min(6, pending.roll + d));
   state.pendingChoice = null;
   resolveSwarmDie(state, finalRoll);
   advanceTurn(state, 0, true);
   syncFactionStrength(state); return { ok: true, toast: `蟲群擲骰結算（${finalRoll} 點）` };
  }
  if (action.type === 'solo_zephrion_colonize') {
   if (pending?.type !== 'zephrion_colonize') return { ok: false, error: '無待選殖民目標。' };
   const pl = state.systems[action.sysIdx]?.planets[action.planetIdx];
   if (!pl || pl.owner !== null || pl.conqueredBy != null) return { ok: false, error: '此星球不可選擇。' };
   pl.owner = -1; pl.level = 1; pl.botTag = 'zephrion';
   state.pendingChoice = null;
   addLog(state, '澤弗翁', '#38bdf8', `澤弗翁殖民了 ${state.systems[action.sysIdx].code} ${PLANET_TYPES[pl.type].name}。`);
   advanceTurn(state, 0, true);
   syncFactionStrength(state); return { ok: true, toast: '澤弗翁完成殖民' };
  }
  if (action.type === 'solo_outlaw_lose_planet') {
   if (pending?.type !== 'outlaw_lose_planet') return { ok: false, error: '無待選放棄星球。' };
   const pl = state.systems[action.sysIdx]?.planets[action.planetIdx];
   if (!pl || pl.owner !== 0 || isProtected(state, pl)) return { ok: false, error: '此星球受保護或非我方星球。' };
   pl.owner = -1; pl.level = 1; pl.botTag = 'outlaw';
   state.pendingChoice = null;
   addLog(state, '法外之徒', '#fb7185', `法外之徒奪走了 ${state.systems[action.sysIdx].code} ${PLANET_TYPES[pl.type].name}！`,{targetSeat:0,title:'我方星球遭奪取',ability:'法外之徒襲擊'});
   finishAfterWar(state);
   syncFactionStrength(state); return { ok: true, toast: '法外之徒階段結束' };
  }
  if (action.type === 'solo_learner_mystic') {
   if (!hasTech(p, 'ln_mystic_energy') || p.relics < 1) return { ok: false, error: '文物不足。' };
   spendResources(p, { relics: 1 }); gainResources(p, { credits: 1, research: 1, prestige: 1 });
   addLog(state, p.name, p.colorHex, '神秘能量：1 文物 → +1 金錢、+1 發現、+1 聲望。');
   syncFactionStrength(state); return { ok: true, toast: '神秘能量兌換完成' };
  }
  if (action.type === 'solo_learner_rail') {
   if (!hasTech(p, 'ln_rail_cannon') || p.research < 2 || solo.bot.fleet < 1) return { ok: false, error: '發現不足或澤弗翁無戰艦。' };
   spendResources(p, { research: 2 }); solo.bot.fleet = Math.max(0, solo.bot.fleet - 1);
   addLog(state, p.name, p.colorHex, `磁軌砲：2 發現 → 澤弗翁失去 1 戰艦（剩 ${solo.bot.fleet} 艘）。`);
   syncFactionStrength(state); return { ok: true, toast: '磁軌砲擊毀 1 艘澤弗翁戰艦！' };
  }
 }
 if(pending && !(pending.type==='afterAction'&&['free_exchange','swarm','recruit_faction','support_faction','set_ideology'].includes(action.type)) && !['skip_faction_choice','surprise_conquer'].includes(action.type)&&!action.nomadSource)return {ok:false,error:'請先完成角色待選效果。'};
 if(action.type==='skip_faction_choice'||action.type==='surprise_conquer'){
  if(!pending||pending.playerIdx!==p.seat)return {ok:false,error:'沒有待選角色效果。'};
  if(action.type==='surprise_conquer'){
   if(pending.type!=='surprise'||!getConquerableTargets(state,p.seat).some(t=>t.sysIdx===action.sysIdx&&t.planetIdx===action.planetIdx))return {ok:false,error:'突襲目標無效。'};
   p.fleet--;conquerPlanet(state,p,action);
  }
  state.pendingChoice=null;if(pending.resume==='post')state.pendingChoice={type:'afterAction',playerIdx:p.seat,resume:'turn'};else if(pending.resume==='draft'||pending.resume==='turn')advanceTurn(state,p.seat,pending.type==='afterAction');
  syncFactionStrength(state);return {ok:true,toast:'角色效果已處理'};
 }
 if(action.type==='free_exchange'){
  const legal=getFreeFactionActions(state,p.seat).find(a=>a.type===action.type&&a.exchange===action.exchange);if(!legal)return {ok:false,error:'無法進行此兌換。'};
  const e=EXCHANGES[action.exchange];spendResources(p,e.cost);gainResources(p,e.gain);syncFactionStrength(state);addLog(state,p.name,p.colorHex,e.label);return {ok:true,toast:e.label};
 }
 if(action.type==='swarm'){
  if(!getFreeFactionActions(state,p.seat).some(a=>a.type==='swarm'&&a.sysIdx===action.sysIdx&&a.planetIdx===action.planetIdx))return {ok:false,error:'群湧目標或成本不符。'};
  loseFleet(p,2);p.fleet--;conquerPlanet(state,p,action);gainResources(p,{credits:1});syncFactionStrength(state);return {ok:true,toast:'群湧佔領完成'};
 }
 if(action.nomadSource){const chk=checkAction(state,action);if(!chk.ok)return {ok:false,error:chk.reason};const pl=state.systems[action.nomadSource.sysIdx].planets[action.nomadSource.planetIdx];pl.owner=null;pl.level=0;}
 const result=action.type==='nomadic_remove'?{ok:true,toast:'遊牧：已移除方塊'}:applyCoreAction(state,action);
 if(result.ok&&pending?.type==='afterAction'&&state.pendingChoice?.type==='surprise')state.pendingChoice.resume='post';
 if(result.ok&&action.nomadSource){state.pendingChoice=null;advanceTurn(state,p.seat);}
 syncFactionStrength(state);return result;
}


// === Official 5 Solo Scenarios Runtime ===

function checkSoloImmediateOutcome(state) {
  if (!state.soloScenario || state.phase === 'finished') return false;
  const out = evaluateSoloOutcome(state, false);
  if (out) {
    state.phase = 'finished';
    state.pendingChoice = null;
    state.winnerSummary = computeScoring(state);
    state.soloScenario.outcome = out;
    addLog(state, '劇本結算', out.won ? '#34d399' : '#fb7185', `${out.won ? '🏆 勝利' : '💥 失敗'}：${out.reason}`);
    return true;
  }
  return false;
}

function advanceHumanBotPath(state, steps) {
  const solo = state.soloScenario;
  const oldNode = solo.path[solo.botPathIdx];
  if (oldNode) state.systems[oldNode.sysIdx].planets[oldNode.planetIdx].sharedWithBot = false;
  solo.botPathIdx = Math.min(solo.path.length - 1, solo.botPathIdx + steps);
  const newNode = solo.path[solo.botPathIdx];
  if (newNode) state.systems[newNode.sysIdx].planets[newNode.planetIdx].sharedWithBot = true;
}

function resolveSwarmDie(state, finalRoll) {
  const solo = state.soloScenario;
  const bot = solo.bot;
  const roll = Math.max(1, Math.min(6, finalRoll));
  let desc = '';
  const doEvolve = () => {
    bot.evolution += 1;
    bot.power = getScytheStrength(bot);
    if (bot.evolution >= 5) {
      bot.fleet = Math.min(bot.maxFleet, bot.fleet + 2);
      return `進化至 Lv.${bot.evolution}（+2 戰艦）`;
    }
    return `進化至 Lv.${bot.evolution}（軍力 ${bot.power}）`;
  };
  if (roll === 6) {
    const ev = doEvolve();
    bot.fleet = Math.min(bot.maxFleet, bot.fleet + 1);
    desc = `骰出 6：蟲群${ev}並獲得 +1 戰艦`;
  } else if (roll === 5) {
    desc = `骰出 5：蟲群${doEvolve()}`;
  } else if (roll === 4) {
    bot.fleet = Math.min(bot.maxFleet, bot.fleet + 4);
    desc = '骰出 4：蟲群獲得 +4 戰艦';
  } else if (roll === 3) {
    bot.fleet = Math.min(bot.maxFleet, bot.fleet + 1);
    bot.prestige += 1;
    desc = '骰出 3：蟲群獲得 +1 戰艦、+1 聲望';
  } else if (roll === 2) {
    bot.prestige += 1;
    for (const sl of state.tradeSlots || []) {
      if (!sl.isInfinite && sl.cubes.length < sl.capacity) sl.cubes.push(-1);
    }
    desc = '骰出 2：蟲群獲得 +1 聲望並封鎖全部貿易卡各 1 格';
  } else {
    let taken = 0;
    for (const sys of state.systems) {
      for (const pl of sys.planets) {
        if ((pl.type === 'verdant' || pl.type === 'desert') && pl.owner !== -1 && pl.conqueredBy !== 0 && !isProtected(state, pl)) {
          if(pl.owner===0)addLog(state,'鐮刀蟲群','#fb7185',`【骰出 1】我方失去 ${sys.code} · ${PLANET_TYPES[pl.type].name} 的未受保護${pl.level===2?'星港':'據點'}。`,{targetSeat:0,title:'我方據點／星港遭佔領',ability:'蟲群侵佔'});
          pl.owner = -1; pl.level = 1; pl.botTag = 'scythe';
          taken++;
        }
      }
    }
    desc = `骰出 1：蟲群佔領全部未受保護的溫暖與沙漠星球（共 ${taken} 顆）`;
  }
  solo.lastDieRoll = desc;
  addLog(state, '鐮刀蟲群', '#fb7185', desc);
}

function triggerSoloBotAfterAction(state) {
  const solo = state.soloScenario;
  if (!solo || !solo.bot || state.phase !== 'action') return false;
  const p = state.players[0];
  const bot = solo.bot;
  const raw = Math.floor(Math.random() * 6) + 1;

  if (solo.id === 'new_home') {
    const mod = bot.aggressive - 3;
    const roll = Math.max(1, Math.min(6, raw + mod));
    let desc = '';
    if (roll === 6) {
      bot.fleet = Math.min(bot.maxFleet, bot.fleet + 2);
      advanceHumanBotPath(state, 3);
      bot.aggressive = Math.max(1, bot.aggressive - 2);
      bot.prestige = Math.max(0, bot.prestige - 2);
      desc = `原骰 ${raw}（修正後 ${roll}）：人類 +2 戰艦、推進 3 星球、侵略 -2、聲望 -2`;
    } else if (roll === 5) {
      bot.fleet = Math.min(bot.maxFleet, bot.fleet + 2);
      advanceHumanBotPath(state, 1);
      bot.aggressive = Math.max(1, bot.aggressive - 1);
      bot.prestige = Math.max(0, bot.prestige - 1);
      desc = `原骰 ${raw}（修正後 ${roll}）：人類 +2 戰艦、推進 1 星球、侵略 -1、聲望 -1`;
    } else if (roll === 4) {
      advanceHumanBotPath(state, 2);
      desc = `原骰 ${raw}（修正後 ${roll}）：人類推進 2 星球`;
    } else if (roll === 3) {
      bot.prestige += 2;
      desc = `原骰 ${raw}（修正後 ${roll}）：人類 +2 聲望`;
    } else if (roll === 2) {
      bot.prestige += 3;
      bot.aggressive = Math.min(5, bot.aggressive + 1);
      bot.fleet = Math.max(0, bot.fleet - 1);
      desc = `原骰 ${raw}（修正後 ${roll}）：人類 +3 聲望、侵略 +1、失去 1 戰艦`;
    } else {
      bot.prestige += 4;
      bot.aggressive = Math.min(5, bot.aggressive + 2);
      bot.fleet = Math.max(0, bot.fleet - 1);
      desc = `原骰 ${raw}（修正後 ${roll}）：人類 +4 聲望、侵略 +2、失去 1 戰艦`;
    }
    solo.lastDieRoll = desc;
    addLog(state, '人類追擊', '#fb7185', desc);
    checkSoloImmediateOutcome(state);
    return false;
  }

  if (solo.id === 'menace_swarm') {
    if (p.influence >= 1) {
      state.pendingChoice = { type: 'swarm_die_mod', playerIdx: 0, roll: raw, resume: 'turn' };
      addLog(state, '蟲群擲骰', '#fb7185', `鐮刀蟲群擲出 ${raw} 點（可花 1 影響換 +1 戰艦並將點數 ±1）。`);
      return true;
    }
    resolveSwarmDie(state, raw);
    return false;
  }

  if (solo.id === 'the_learner') {
    if (raw === 6) {
      bot.fleet = Math.min(bot.maxFleet, bot.fleet + 2);
      solo.lastDieRoll = '骰出 6：澤弗翁 +2 戰艦';
      addLog(state, '澤弗翁', '#38bdf8', solo.lastDieRoll);
      return false;
    }
    if (raw === 5 || raw === 4) {
      const beforePrestige=p.prestige;
      p.prestige = Math.max(0, p.prestige - 1);
      logResourceLoss(state,{name:'澤弗翁',colorHex:'#38bdf8'},p,`骰出 ${raw}`,'聲望',beforePrestige,p.prestige);
      const empty = [];
      state.systems.forEach((sys, si) => {
        if (si > state.fleetPos) return;
        sys.planets.forEach((pl, pi) => { if (pl.owner === null && pl.conqueredBy == null) empty.push({ si, pi }); });
      });
      solo.lastDieRoll = `骰出 ${raw}：澤弗翁殖民並使我方失去 ${beforePrestige-p.prestige} 聲望`;
      addLog(state, '澤弗翁', '#38bdf8', solo.lastDieRoll);
      if (empty.length > 0) {
        state.pendingChoice = { type: 'zephrion_colonize', playerIdx: 0, resume: 'turn' };
        return true;
      }
      return false;
    }
    // Die 1 -> col 0, Die 2 -> col 1, Die 3 -> col 2
    const col = raw - 1;
    const colTechs = LEARNER_TECHS.filter(t => t.col === col).sort((a, b) => a.tier - b.tier);
    const nextTech = colTechs.find(t => !(solo.zephrionTechs || []).includes(t.id));
    if (nextTech) {
      solo.zephrionTechs.push(nextTech.id);
      if (nextTech.redEffect?.fleet) bot.fleet = Math.min(bot.maxFleet, bot.fleet + nextTech.redEffect.fleet);
      if (nextTech.redEffect?.power) bot.power = Math.min(12, bot.power + nextTech.redEffect.power);
      solo.lastDieRoll = `骰出 ${raw}：澤弗翁研發「${nextTech.name}」（${nextTech.redLabel}）`;
      addLog(state, '澤弗翁', '#38bdf8', solo.lastDieRoll);
    } else {
      const beforePrestige=p.prestige;
      p.prestige = Math.max(0, p.prestige - 1);
      logResourceLoss(state,{name:'澤弗翁',colorHex:'#38bdf8'},p,`骰出 ${raw}`,'聲望',beforePrestige,p.prestige);
      solo.lastDieRoll = `骰出 ${raw}：該欄科技已滿，使我方失去 ${beforePrestige-p.prestige} 聲望`;
      addLog(state, '澤弗翁', '#38bdf8', solo.lastDieRoll);
    }
    return false;
  }

  return false;
}
