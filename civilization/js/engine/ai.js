// Strategic AI Engine (Easy / Normal / Hard) + Official Automated Player (AP) Mode
// Strictly uses getVisibleStateForPlayer (never peeks at hidden map tiles or wonder decks)
// and shares 100% of legality & settlement logic with Human players!

import { CIV_MAP } from '../data/civilizations.js';
import { FOCUS_CARD_MAP, getAvailableUpgradeCards } from '../data/focus-cards.js';
import { WONDER_MAP } from '../data/wonders.js';
import { VICTORY_CARD_MAP, DISTRICTS, TECH_DIAL_MILESTONES } from '../data/cards-extra.js';
import { hexNeighbors, hexDistance } from './hex.js';
import {
  getEffectiveSlot, getPlayerFocusSlot, getLegalCultureTargets, getLegalCityTargets,
  getLegalWonderOptions, getLegalDistrictTargets, getLegalReinforceTargets,
  getLegalCaravanMoves, getLegalArmyMoves, getBaseMilitaryAttackTargets,
  computeCombatPreview, getVisibleStateForPlayer, evaluateAgendaProgress,
  resolveCultureAction, resolveScienceAction, applyTechUpgradeChoice,
  resolveIndustryCityAction, resolveIndustryWonderAction,
  resolveGrowthDistrictAction, resolveGrowthReinforceAction,
  resolveCaravanMove, resolveArmyMoveAndCombat, resetFocusCard,
  getPlayerCities, isCityMature, pushLog, hasWonder,
  getPostActionWonderBonuses, prepareBonusActionUnits, checkWonderBonusAvailability,
} from './rules.js';

function scoreCultureHex(vis, playerId, key) {
  const h = vis.map.hexes[key];
  let score = 10;
  if (h.naturalWonderId) score += 45;
  if (h.resource) score += 26;
  // Bonus for helping mature an adjacent city (huge boost if this is the LAST empty space!)
  for (const n of hexNeighbors(h.q, h.r)) {
    const nh = vis.map.hexes[n.key];
    if (nh && nh.cityOwner === playerId && !isCityMature(vis, nh.key)) {
      const missing = hexNeighbors(nh.q, nh.r).filter(cn => {
        const ch = vis.map.hexes[cn.key];
        return ch && ch.terrain !== 'water' && ch.cityOwner !== playerId && ch.controlOwner !== playerId;
      }).length;
      score += missing <= 1 ? 42 : 18;
    }
  }
  return score;
}

function scoreCityHex(vis, playerId, key) {
  const h = vis.map.hexes[key];
  let score = 20;
  // Prefer new map tiles for Expansionist / Provincial agendas!
  const existingTiles = new Set(getPlayerCities(vis, playerId).map(c => c.tileId));
  if (!existingTiles.has(h.tileId)) score += 24;
  // Count nearby resources & natural wonders
  for (const n of hexNeighbors(h.q, h.r)) {
    const nh = vis.map.hexes[n.key];
    if (!nh) continue;
    if (nh.naturalWonderId) score += 25;
    if (nh.resource) score += 14;
    if (nh.terrain === 'water') score += 4; // faster maturity
  }
  return score;
}

function pickBestDistrict(vis, playerId, hexKey, availableDistricts) {
  const h = vis.map.hexes[hexKey];
  const adj = [h, ...hexNeighbors(h.q, h.r).map(n => vis.map.hexes[n.key]).filter(Boolean)];
  let best = availableDistricts[0];
  let bestScore = -1;
  for (const d of availableDistricts) {
    let sc = 10;
    if (d.id === 'campus') sc += adj.filter(x => x.terrain === 'mountain' || x.naturalWonderId).length * 14;
    if (d.id === 'industrial_zone') sc += adj.filter(x => x.terrain === 'forest').length * 12;
    if (d.id === 'commercial_hub') sc += adj.filter(x => x.terrain === 'desert').length * 10 + 10;
    if (d.id === 'encampment') sc += 12;
    if (d.id === 'theater_square') sc += 14;
    if (sc > bestScore) { bestScore = sc; best = d; }
  }
  return best;
}

function getAgendaPriorities(vis, playerId) {
  const p = vis.players[playerId];
  const w = { culture: 1, science: 1, economy: 1, industry: 1, military: 1, growth: 1, wonder: 1, fort: 1 };
  for (const vcId of vis.victoryCards) {
    if (p.victoryTokens.includes(vcId)) continue;
    const vc = VICTORY_CARD_MAP[vcId];
    for (const ag of vc.agendas) {
      const prog = evaluateAgendaProgress(vis, playerId, ag.id);
      const urgency = 1 + (prog.current / Math.max(1, prog.target));
      if (ag.id === 'fortified' || ag.id === 'expeditionary') { w.military += 0.55 * urgency; w.fort += 0.9 * urgency; }
      if (ag.id === 'industrious') w.growth += 0.7 * urgency;
      if (ag.id === 'defensive') w.growth += 0.6 * urgency;
      if (ag.id === 'technophile_ti' || ag.id === 'technophile_base') w.science += 0.7 * urgency;
      if (ag.id === 'diplomatic') w.economy += 0.7 * urgency;
      if (ag.id === 'hoarder' || ag.id === 'preservationist' || ag.id === 'explorer' || ag.id === 'populous') w.culture += 0.5 * urgency;
      if (ag.id === 'expansionist' || ag.id === 'civilized' || ag.id === 'provincial') w.industry += 0.6 * urgency;
      if (['prolific', 'progressive', 'diversified', 'scholarly', 'money_grubber', 'paranoid', 'aesthetic'].includes(ag.id)) {
        w.wonder += 0.7 * urgency;
        w.industry += 0.45 * urgency;
      }
      if (ag.id === 'devastating' || ag.id === 'warmonger') w.military += 0.65 * urgency;
    }
  }
  return w;
}

export function planAITurn(realState, playerId, rng = Math.random) {
  // Strictly isolate hidden info!
  const vis = getVisibleStateForPlayer(realState, playerId);
  const player = vis.players[playerId];
  const civ = CIV_MAP[player.civId];
  const diff = player.aiDifficulty || 'normal';
  const bias = civ.aiBias || {};
  const agendaW = diff === 'easy'
    ? { culture: 1, science: 1, economy: 1, industry: 1, military: 1, growth: 1, wonder: 1, fort: 1 }
    : getAgendaPriorities(vis, playerId);

  const candidates = [];

  for (const slot of player.focusRow) {
    const type = slot.type;
    const card = FOCUS_CARD_MAP[slot.cardId];
    const eff = getEffectiveSlot(vis, playerId, type);
    const slotBonus = eff.strength * 8;
    const civMult = bias[type] || 1;
    const agMult = agendaW[type] || 1;
    // Official Automated Player (AP) strongly favors rightmost Slot-5 card!
    const apBoost = player.isAP && eff.baseIndex === player.focusRow.length - 1 ? 65 : 0;

    if (type === 'culture') {
      const legal = getLegalCultureTargets(vis, playerId, eff.strength, card);
      if (legal.length > 0) {
        const sorted = [...legal].sort((a, b) => scoreCultureHex(vis, playerId, b) - scoreCultureHex(vis, playerId, a));
        const maxTake = Math.min(sorted.length, (card.effect?.tokens || 2) + slot.tradeTokens);
        const topSum = sorted.slice(0, maxTake).reduce((s, k) => s + scoreCultureHex(vis, playerId, k), 0);
        candidates.push({
          type: 'culture',
          score: (slotBonus + topSum * 0.85) * civMult * agMult + apBoost,
          payload: { targets: sorted.slice(0, maxTake), tradeTokensSpent: sorted.length > (card.effect?.tokens || 2) ? Math.min(1, slot.tradeTokens) : 0 },
        });
      }
    }

    if (type === 'science') {
      const steps = eff.strength + (card.effect?.bonusSteps || 0) + slot.tradeTokens;
      let hitsMilestone = false;
      let d = player.techDial;
      for (let i = 0; i < steps; i++) {
        d = d + 1 > 24 ? 15 : d + 1;
        if (TECH_DIAL_MILESTONES[d]) hitsMilestone = true;
      }
      const sc = (slotBonus + steps * 6 + (hitsMilestone ? 34 : 0)) * civMult * agMult + apBoost;
      candidates.push({
        type: 'science',
        score: sc,
        payload: { tradeTokensSpent: hitsMilestone ? slot.tradeTokens : 0 },
      });
    }

    if (type === 'industry') {
      // Check Wonder Build first
      const wOpts = getLegalWonderOptions(vis, playerId, eff.strength, card, slot.tradeTokens, slot.cityStateTokens.length > 0);
      const buildableWonders = wOpts.filter(o => o.canBuild);
      if (buildableWonders.length > 0) {
        const bestW = buildableWonders.sort((a, b) => b.cost - a.cost)[0];
        candidates.push({
          type: 'industry_wonder',
          score: (slotBonus + 58 + bestW.cost * 2) * (bias.wonder || 1) * agendaW.wonder + apBoost,
          payload: {
            wonderType: bestW.type,
            cityHexKey: bestW.openCities[0] || null,
            tradeTokensSpent: slot.tradeTokens,
            useCityStateToken: slot.cityStateTokens.length > 0,
          },
        });
      }
      // Check City Build
      const cityTargets = getLegalCityTargets(vis, playerId, eff.strength, card);
      if (cityTargets.length > 0) {
        const bestCity = [...cityTargets].sort((a, b) => scoreCityHex(vis, playerId, b) - scoreCityHex(vis, playerId, a))[0];
        const cityNeedBonus = getPlayerCities(vis, playerId).length < 4 ? 28 : 12;
        candidates.push({
          type: 'industry_city',
          score: (slotBonus + scoreCityHex(vis, playerId, bestCity) + cityNeedBonus) * civMult * agMult + apBoost,
          payload: { targetHexKey: bestCity },
        });
      }
    }

    if (type === 'growth') {
      const { legalKeys, availableDistricts } = getLegalDistrictTargets(vis, playerId, eff.strength, card);
      if (legalKeys.length > 0 && availableDistricts.length > 0) {
        const bestHex = legalKeys[0];
        const bestDist = pickBestDistrict(vis, playerId, bestHex, availableDistricts);
        candidates.push({
          type: 'growth_district',
          score: (slotBonus + 44) * civMult * agMult + apBoost,
          payload: { targetHexKey: bestHex, districtType: bestDist.id, tradeTokensSpent: Math.min(1, slot.tradeTokens) },
        });
      }
      const reinfKeys = getLegalReinforceTargets(vis, playerId);
      if (reinfKeys.length > 0) {
        const count = Math.min(reinfKeys.length, eff.strength + slot.tradeTokens);
        candidates.push({
          type: 'growth_reinforce',
          score: (slotBonus + count * 9) * civMult * agMult + apBoost,
          payload: { reinforceKeys: reinfKeys.slice(0, count), tradeTokensSpent: 0 },
        });
      }
    }

    if (type === 'economy') {
      const moves = getLegalCaravanMoves(vis, playerId, 0, eff.strength, card, slot.tradeTokens);
      if (moves.tradeTargets.length > 0) {
        candidates.push({
          type: 'economy',
          score: (slotBonus + 48) * civMult * agMult + apBoost,
          payload: { targetHexKey: moves.tradeTargets[0], explore: false, tradeTokensSpent: slot.tradeTokens },
        });
      } else if (moves.explorableKeys.length > 0 && vis.map.tileStack.length > 0) {
        candidates.push({
          type: 'economy',
          score: (slotBonus + 38) * (bias.explore || 1) * agMult + apBoost,
          payload: { targetHexKey: moves.explorableKeys[0], explore: true, tradeTokensSpent: 0 },
        });
      } else if (moves.reachable.length > 0) {
        // Move caravan closer to nearest City-State or Rival City
        const goals = Object.values(vis.map.hexes).filter(h => h.cityStateId || (h.cityOwner !== null && h.cityOwner !== playerId));
        let bestStep = moves.reachable[0];
        if (goals.length > 0) {
          bestStep = [...moves.reachable].sort((a, b) => {
            const da = Math.min(...goals.map(g => hexDistance(vis.map.hexes[a], g)));
            const db = Math.min(...goals.map(g => hexDistance(vis.map.hexes[b], g)));
            return da - db;
          })[0];
        }
        candidates.push({
          type: 'economy',
          score: (slotBonus + 18) * civMult * agMult + apBoost,
          payload: { targetHexKey: bestStep, explore: false, tradeTokensSpent: 0 },
        });
      }
    }

    if (type === 'military') {
      if (vis.ruleset === 'terra-incognita') {
        const moves = getLegalArmyMoves(vis, playerId, 0, eff.strength, card);
        let bestAtk = null;
        let bestAtkScore = -1;
        for (const ak of moves.attackKeys) {
          const prev = computeCombatPreview(vis, playerId, ak, null, eff.strength, card);
          if (!prev) continue;
          const minProb = diff === 'hard' ? 58 : diff === 'normal' ? 45 : 30;
          if (prev.winProb + slot.tradeTokens * 14 < minProb) continue;
          const targetHex = vis.map.hexes[ak];
          const defenderP = targetHex?.cityOwner !== null && targetHex?.cityOwner !== undefined
            ? vis.players[targetHex.cityOwner]
            : null;
          const rivalNearWin = !!(defenderP && defenderP.id !== playerId && defenderP.victoryTokens.length >= vis.requiredVictories - 1);
          let targetVal = 25;
          if (prev.targetObj.kind === 'fort') targetVal = 65 * agendaW.fort;
          else if (prev.targetObj.kind === 'barbarian') targetVal = 36;
          else if (prev.targetObj.kind === 'city') targetVal = targetHex?.isFort ? 74 * agendaW.fort : 58;
          else if (prev.targetObj.kind === 'city_state') targetVal = 45;
          else if (prev.targetObj.kind === 'control' || prev.targetObj.kind === 'district') targetVal = 34;
          if (rivalNearWin && diff !== 'easy') {
            targetVal += targetHex?.isFort ? 48 : 24;
          }
          const sc = (targetVal * (prev.winProb / 100)) + slotBonus;
          if (sc > bestAtkScore) {
            bestAtkScore = sc;
            const path = moves.getPath(ak);
            bestAtk = {
              targetHexKey: ak,
              targetKind: prev.targetObj.kind,
              prevSafeHexKey: path && path.length >= 2 ? path[path.length - 2] : null,
              spendTrade: prev.winProb < 78 ? slot.tradeTokens : 0,
            };
          }
        }
        if (bestAtk) {
          candidates.push({
            type: 'military_attack',
            score: bestAtkScore * civMult * agMult + apBoost,
            payload: bestAtk,
          });
        } else if (moves.explorableKeys.length > 0 && vis.map.tileStack.length > 0) {
          candidates.push({
            type: 'military_explore',
            score: (slotBonus + 38) * (bias.explore || 1) + apBoost,
            payload: { targetHexKey: moves.explorableKeys[0] },
          });
        } else if (moves.reachable.length > 0) {
          // March army toward nearest uncontrolled fort or barbarian!
          const goals = Object.values(vis.map.hexes).filter(h => (h.isFort && h.cityOwner === null) || h.barbarianLetter);
          let dest = moves.reachable[0];
          if (goals.length > 0) {
            dest = [...moves.reachable].sort((a, b) => {
              const da = Math.min(...goals.map(g => hexDistance(vis.map.hexes[a], g)));
              const db = Math.min(...goals.map(g => hexDistance(vis.map.hexes[b], g)));
              return da - db;
            })[0];
          }
          candidates.push({
            type: 'military_move',
            score: (slotBonus + 16) * civMult + apBoost,
            payload: { targetHexKey: dest },
          });
        }
      } else {
        // Base Game military
        const atkKeys = getBaseMilitaryAttackTargets(vis, playerId, card);
        if (atkKeys.length > 0) {
          const prev = computeCombatPreview(vis, playerId, atkKeys[0], null, eff.strength, card);
          candidates.push({
            type: 'military_attack',
            score: (slotBonus + (prev?.winProb || 40) * 0.6) * civMult * agMult + apBoost,
            payload: { targetHexKey: atkKeys[0], targetKind: prev?.targetObj.kind, spendTrade: slot.tradeTokens },
          });
        }
      }
    }
  }

  if (candidates.length === 0) {
    // Fallback: resolve rightmost card (usually Science) for progress
    return { type: 'science', score: 1, payload: { tradeTokensSpent: 0 } };
  }

  // Easy AI adds noise & picks among top 3; Normal adds light noise; Hard picks optimal
  candidates.sort((a, b) => b.score - a.score);
  if (diff === 'easy' && candidates.length > 1) {
    return candidates[Math.floor(rng() * Math.min(3, candidates.length))];
  }
  if (diff === 'normal' && candidates.length > 1 && rng() < 0.22) {
    return candidates[1];
  }
  return candidates[0];
}

function planTypeToFocusType(planType) {
  if (!planType) return 'science';
  if (planType.startsWith('industry')) return 'industry';
  if (planType.startsWith('growth')) return 'growth';
  if (planType.startsWith('military')) return 'military';
  return planType;
}

// Execute or skip a post-action Wonder Bonus (Venetian Arsenal or Estádio do Maracanã) for AI
// Strictly uses getVisibleStateForPlayer and NEVER resets the focus card (skipReset: true).
export function executeAIBonusFocusAction(state, playerId, bonus, rng = Math.random) {
  const player = state.players[playerId];
  if (!player || !bonus) return { activated: false, skipped: true };

  const vis = getVisibleStateForPlayer(state, playerId);
  const avail = checkWonderBonusAvailability(vis, playerId, bonus);
  const wonderName = WONDER_MAP[bonus.wonderId]?.name || bonus.wonderId;

  if (!avail.available) {
    pushLog(state, player.name, 'wonder', `【${wonderName}】目前無可用目標，${player.name} 選擇略過額外結算。`);
    return { activated: false, skipped: true, reason: avail.reason };
  }

  const ft = bonus.focusType;
  const overrideIdx = bonus.overrideSlotIndex ?? null;
  const info = getPlayerFocusSlot(player, ft);
  const eff = getEffectiveSlot(vis, playerId, ft, overrideIdx);
  const card = info.card;

  if (ft === 'science') {
    const res = resolveScienceAction(state, playerId, {
      tradeTokensSpent: 0,
      overrideSlotIndex: overrideIdx,
      skipReset: true,
    });
    if (res.milestonesTriggered?.length) {
      for (const lvl of res.milestonesTriggered) {
        const upAvail = getAvailableUpgradeCards(lvl, player.civId, state.ruleset, player.focusRow);
        if (upAvail.length > 0) {
          const pick = upAvail.find(c => c.unique) || upAvail[0];
          applyTechUpgradeChoice(state, playerId, pick.id);
        }
      }
    }
    pushLog(state, player.name, 'wonder', `【${wonderName}】追加結算科技【${card.name}】（強度 ${eff.strength}，不重置）！`);
    return { activated: true, result: res };
  }

  if (ft === 'culture') {
    const legal = getLegalCultureTargets(vis, playerId, eff.strength, card);
    if (legal.length === 0) {
      pushLog(state, player.name, 'wonder', `【${wonderName}】無合法文化擴張格，選擇略過。`);
      return { activated: false, skipped: true };
    }
    const sorted = [...legal].sort((a, b) => scoreCultureHex(vis, playerId, b) - scoreCultureHex(vis, playerId, a));
    const maxTake = Math.min(sorted.length, card.effect?.tokens || 2);
    const res = resolveCultureAction(state, playerId, {
      targets: sorted.slice(0, maxTake),
      tradeTokensSpent: 0,
      overrideSlotIndex: overrideIdx,
      skipReset: true,
    });
    pushLog(state, player.name, 'wonder', `【${wonderName}】追加結算文化【${card.name}】（強度 ${eff.strength}，不重置）！`);
    return { activated: true, result: res };
  }

  if (ft === 'industry') {
    const wOpts = getLegalWonderOptions(vis, playerId, eff.strength, card, info.slot.tradeTokens, info.slot.cityStateTokens.length > 0);
    const buildable = wOpts.filter(o => o.canBuild);
    if (buildable.length > 0) {
      const bestW = buildable.sort((a, b) => b.cost - a.cost)[0];
      const res = resolveIndustryWonderAction(state, playerId, {
        wonderType: bestW.type,
        cityHexKey: bestW.openCities[0] || null,
        tradeTokensSpent: info.slot.tradeTokens,
        useCityStateToken: info.slot.cityStateTokens.length > 0,
        overrideSlotIndex: overrideIdx,
        skipReset: true,
      });
      pushLog(state, player.name, 'wonder', `【${wonderName}】追加結算工業建成奇觀（強度 ${eff.strength}，不重置）！`);
      return { activated: true, result: res };
    }
    const cityTargets = getLegalCityTargets(vis, playerId, eff.strength, card);
    if (cityTargets.length > 0) {
      const bestCity = [...cityTargets].sort((a, b) => scoreCityHex(vis, playerId, b) - scoreCityHex(vis, playerId, a))[0];
      const res = resolveIndustryCityAction(state, playerId, {
        targetHexKey: bestCity,
        overrideSlotIndex: overrideIdx,
        skipReset: true,
      });
      pushLog(state, player.name, 'wonder', `【${wonderName}】追加結算工業建立新城市（強度 ${eff.strength}，不重置）！`);
      return { activated: true, result: res };
    }
    pushLog(state, player.name, 'wonder', `【${wonderName}】無合法建城／奇觀目標，選擇略過。`);
    return { activated: false, skipped: true };
  }

  if (ft === 'growth') {
    const { legalKeys, availableDistricts } = getLegalDistrictTargets(vis, playerId, eff.strength, card);
    if (legalKeys.length > 0 && availableDistricts.length > 0) {
      const bestHex = legalKeys[0];
      const bestDist = pickBestDistrict(vis, playerId, bestHex, availableDistricts);
      const res = resolveGrowthDistrictAction(state, playerId, {
        targetHexKey: bestHex,
        districtType: bestDist.id,
        overrideSlotIndex: overrideIdx,
        skipReset: true,
      });
      pushLog(state, player.name, 'wonder', `【${wonderName}】追加結算成長建造行政區（強度 ${eff.strength}，不重置）！`);
      return { activated: true, result: res };
    }
    const reinfKeys = getLegalReinforceTargets(vis, playerId);
    if (reinfKeys.length > 0) {
      const count = Math.min(reinfKeys.length, eff.strength);
      const res = resolveGrowthReinforceAction(state, playerId, {
        reinforceKeys: reinfKeys.slice(0, count),
        overrideSlotIndex: overrideIdx,
        skipReset: true,
      });
      pushLog(state, player.name, 'wonder', `【${wonderName}】追加結算成長強化控制標記（強度 ${eff.strength}，不重置）！`);
      return { activated: true, result: res };
    }
    pushLog(state, player.name, 'wonder', `【${wonderName}】無合法行政區／強化目標，選擇略過。`);
    return { activated: false, skipped: true };
  }

  if (ft === 'economy') {
    prepareBonusActionUnits(state, playerId, 'economy');
    const visFresh = getVisibleStateForPlayer(state, playerId);
    let movedAny = false;
    let lastRes = null;
    for (let i = 0; i < player.caravans.length; i++) {
      const moves = getLegalCaravanMoves(visFresh, playerId, i, eff.strength, card, 0);
      if (moves.tradeTargets.length > 0) {
        lastRes = resolveCaravanMove(state, playerId, i, { targetHexKey: moves.tradeTargets[0], explore: false });
        if (lastRes?.ok) movedAny = true;
      } else if (moves.explorableKeys.length > 0 && visFresh.map.tileStack.length > 0) {
        lastRes = resolveCaravanMove(state, playerId, i, { targetHexKey: moves.explorableKeys[0], explore: true });
        if (lastRes?.ok) movedAny = true;
      } else if (moves.reachable.length > 0) {
        const goals = Object.values(visFresh.map.hexes).filter(h => h.cityStateId || (h.cityOwner !== null && h.cityOwner !== playerId));
        const dest = goals.length > 0
          ? [...moves.reachable].sort((a, b) => {
              const da = Math.min(...goals.map(g => hexDistance(visFresh.map.hexes[a], g)));
              const db = Math.min(...goals.map(g => hexDistance(visFresh.map.hexes[b], g)));
              return da - db;
            })[0]
          : moves.reachable[0];
        lastRes = resolveCaravanMove(state, playerId, i, { targetHexKey: dest, explore: false });
        if (lastRes?.ok) movedAny = true;
      }
    }
    if (movedAny) {
      pushLog(state, player.name, 'wonder', `【${wonderName}】免費結算經濟【${card.name}】（強度 ${eff.strength}，未重置焦點卡）！`);
      return { activated: true, result: lastRes };
    }
    pushLog(state, player.name, 'wonder', `【${wonderName}】商隊無有效目標，選擇略過。`);
    return { activated: false, skipped: true };
  }

  if (ft === 'military') {
    prepareBonusActionUnits(state, playerId, 'military');
    const visFresh = getVisibleStateForPlayer(state, playerId);
    let acted = false;
    let lastRes = null;
    if (state.ruleset === 'terra-incognita') {
      for (let i = 0; i < player.armies.length; i++) {
        const moves = getLegalArmyMoves(visFresh, playerId, i, eff.strength, card);
        let bestAtk = null;
        for (const ak of moves.attackKeys) {
          const prev = computeCombatPreview(visFresh, playerId, ak, null, eff.strength, card);
          if (prev && prev.winProb >= 55) {
            bestAtk = { key: ak, kind: prev.targetObj.kind };
            break;
          }
        }
        if (bestAtk) {
          lastRes = resolveArmyMoveAndCombat(state, playerId, i, {
            targetHexKey: bestAtk.key, targetKind: bestAtk.kind, overrideSlotIndex: overrideIdx, rng,
          });
          if (lastRes?.ok) acted = true;
        } else if (moves.explorableKeys.length > 0 && visFresh.map.tileStack.length > 0) {
          lastRes = resolveArmyMoveAndCombat(state, playerId, i, {
            targetHexKey: moves.explorableKeys[0], explore: true, overrideSlotIndex: overrideIdx, rng,
          });
          if (lastRes?.ok) acted = true;
        } else if (moves.reachable.length > 0) {
          lastRes = resolveArmyMoveAndCombat(state, playerId, i, {
            targetHexKey: moves.reachable[0], overrideSlotIndex: overrideIdx, rng,
          });
          if (lastRes?.ok) acted = true;
        }
      }
    } else {
      const atkKeys = getBaseMilitaryAttackTargets(visFresh, playerId, card);
      if (atkKeys.length > 0) {
        const prev = computeCombatPreview(visFresh, playerId, atkKeys[0], null, eff.strength, card);
        if (prev && prev.winProb >= 50) {
          lastRes = resolveArmyMoveAndCombat(state, playerId, 0, {
            targetHexKey: atkKeys[0], targetKind: prev.targetObj.kind, overrideSlotIndex: overrideIdx, rng,
          });
          if (lastRes?.ok) acted = true;
        }
      }
    }
    if (acted) {
      pushLog(state, player.name, 'wonder', `【${wonderName}】追加結算軍事【${card.name}】（強度 ${eff.strength}，不重置）！`);
      return { activated: true, result: lastRes };
    }
    pushLog(state, player.name, 'wonder', `【${wonderName}】無合適軍事目標，選擇略過。`);
    return { activated: false, skipped: true };
  }

  return { activated: false, skipped: true };
}

export function executeAITurn(state, playerId, rng = Math.random) {
  const player = state.players[playerId];
  const plan = planAITurn(state, playerId, rng);
  const mainFocusType = planTypeToFocusType(plan.type);
  const preEff = getEffectiveSlot(state, playerId, mainFocusType);
  const hadVenetianArsenal = hasWonder(player, 'venetian_arsenal');
  const hadMaracana = hasWonder(player, 'estadio_do_maracana');
  let res = null;

  if (plan.type === 'culture') {
    res = resolveCultureAction(state, playerId, plan.payload);
  } else if (plan.type === 'science') {
    res = resolveScienceAction(state, playerId, plan.payload);
    if (res.milestonesTriggered?.length) {
      for (const lvl of res.milestonesTriggered) {
        const avail = getAvailableUpgradeCards(lvl, player.civId, state.ruleset, player.focusRow);
        if (avail.length > 0) {
          // Prefer leader's unique focus card, else highest priority type!
          const pick = avail.find(c => c.unique) || avail[0];
          applyTechUpgradeChoice(state, playerId, pick.id);
        }
      }
    }
  } else if (plan.type === 'industry_wonder') {
    res = resolveIndustryWonderAction(state, playerId, plan.payload);
  } else if (plan.type === 'industry_city') {
    res = resolveIndustryCityAction(state, playerId, plan.payload);
  } else if (plan.type === 'growth_district') {
    res = resolveGrowthDistrictAction(state, playerId, plan.payload);
  } else if (plan.type === 'growth_reinforce') {
    res = resolveGrowthReinforceAction(state, playerId, plan.payload);
  } else if (plan.type === 'economy') {
    const slot = getPlayerFocusSlot(player, 'economy');
    const eff = getEffectiveSlot(state, playerId, 'economy');
    const spent = Math.min(slot.slot.tradeTokens, plan.payload.tradeTokensSpent || 0);
    slot.slot.tradeTokens -= spent;
    res = resolveCaravanMove(state, playerId, 0, {
      targetHexKey: plan.payload.targetHexKey,
      explore: plan.payload.explore,
    });
    // Move second caravan if unlocked!
    if (player.caravans.length > 1 && !player.caravans[1].movedThisTurn) {
      const m2 = getLegalCaravanMoves(state, playerId, 1, eff.strength, slot.card, spent);
      if (m2.tradeTargets.length > 0) {
        resolveCaravanMove(state, playerId, 1, { targetHexKey: m2.tradeTargets[0] });
      } else if (m2.reachable.length > 0) {
        resolveCaravanMove(state, playerId, 1, { targetHexKey: m2.reachable[0] });
      }
    }
    resetFocusCard(state, playerId, 'economy');
  } else if (plan.type === 'military_attack' || plan.type === 'military_explore' || plan.type === 'military_move') {
    const milSlot = getPlayerFocusSlot(player, 'military');
    const eff = getEffectiveSlot(state, playerId, 'military');
    res = resolveArmyMoveAndCombat(state, playerId, 0, {
      targetHexKey: plan.payload.targetHexKey,
      targetKind: plan.payload.targetKind || null,
      explore: plan.type === 'military_explore',
      attackerSpendTrade: plan.payload.spendTrade || 0,
      prevSafeHexKey: plan.payload.prevSafeHexKey || null,
      rng,
    });
    // Move second army if unlocked!
    if (state.ruleset === 'terra-incognita' && player.armies.length > 1 && !player.armies[1].movedThisTurn) {
      const m2 = getLegalArmyMoves(state, playerId, 1, eff.strength, milSlot.card);
      if (m2.attackKeys.length > 0) {
        const p2 = computeCombatPreview(state, playerId, m2.attackKeys[0], null, eff.strength, milSlot.card);
        if (p2 && p2.winProb >= 55) {
          resolveArmyMoveAndCombat(state, playerId, 1, { targetHexKey: m2.attackKeys[0], targetKind: p2.targetObj.kind, rng });
        }
      } else if (m2.explorableKeys.length > 0) {
        resolveArmyMoveAndCombat(state, playerId, 1, { targetHexKey: m2.explorableKeys[0], explore: true, rng });
      } else if (m2.reachable.length > 0) {
        resolveArmyMoveAndCombat(state, playerId, 1, { targetHexKey: m2.reachable[0], rng });
      }
    }
    resetFocusCard(state, playerId, 'military');

    // Aztec Legend of the Five Suns: swap rightmost low-priority with leftmost high-priority if won attack!
    if (player.civId === 'aztec' && player.wonAttackThisTurn) {
      const lastIdx = player.focusRow.length - 1;
      [player.focusRow[0], player.focusRow[lastIdx]] = [player.focusRow[lastIdx], player.focusRow[0]];
      pushLog(state, player.name, 'ability', `【五太陽傳說】戰勝後立刻交換焦點卡位置！`);
    }
  }

  // Stage 2: Venetian Arsenal & Estádio do Maracanã post-action bonus resolution for AI
  const bonusResults = [];
  const bonuses = getPostActionWonderBonuses(state, playerId, {
    focusType: mainFocusType,
    resolvedStrength: preEff.strength,
    hadVenetianArsenal,
    hadMaracana,
  });
  for (const b of bonuses) {
    bonusResults.push({ wonderId: b.wonderId, ...executeAIBonusFocusAction(state, playerId, b, rng) });
  }

  return { plan, result: res, bonusResults };
}

// =========================================================================
// V3.5 SMART ACTION ADVISOR (Information-isolated tactical guidance for human players)
// =========================================================================

export function getSmartActionAdvice(realState, playerId) {
  if (!realState || realState.phase === 'game_over') return [];
  const vis = getVisibleStateForPlayer(realState, playerId);
  const player = vis.players[playerId];
  if (!player) return [];

  const agendaW = getAgendaPriorities(vis, playerId);
  const recs = [];

  for (const slot of player.focusRow) {
    const type = slot.type;
    const card = FOCUS_CARD_MAP[slot.cardId];
    const eff = getEffectiveSlot(vis, playerId, type);
    const slotBase = eff.strength * 9;

    if (type === 'science') {
      const steps = eff.strength + (card.effect?.bonusSteps || 0) + (card.effect?.bonusStepIfWonder && player.wonders.length > 0 ? card.effect.bonusStepIfWonder : 0);
      let d = player.techDial;
      const hitLvls = [];
      for (let i = 0; i < steps; i++) {
        d = d + 1 > 24 ? 15 : d + 1;
        if (TECH_DIAL_MILESTONES[d]) hitLvls.push(TECH_DIAL_MILESTONES[d]);
      }
      const score = (slotBase + steps * 6 + (hitLvls.length ? 36 : 0)) * agendaW.science;
      recs.push({
        focusType: 'science',
        cardName: card.name,
        strength: eff.strength,
        score,
        tag: hitLvls.length ? '科技突破' : '穩定推進',
        reason: hitLvls.length
          ? `推進科技 +${steps} 格，立即觸發 Lv ${hitLvls.map(l => ['', 'I', 'II', 'III', 'IV'][l]).join(' / ')} 焦點卡升級！`
          : `目前強度 ${eff.strength}，可穩定推進科技轉盤 +${steps} 格並推動左側卡牌右移。`,
      });
    } else if (type === 'culture') {
      const legal = getLegalCultureTargets(vis, playerId, eff.strength, card);
      if (legal.length > 0) {
        const sorted = [...legal].sort((a, b) => scoreCultureHex(vis, playerId, b) - scoreCultureHex(vis, playerId, a));
        const bestHex = vis.map.hexes[sorted[0]];
        const topScore = scoreCultureHex(vis, playerId, sorted[0]);
        const note = bestHex?.naturalWonderId
          ? '可搶佔自然奇觀格！'
          : bestHex?.resource
            ? '可立即取得資源標記！'
            : topScore >= 40
              ? '可推進相鄰城市成為成熟城市！'
              : `地圖上有 ${legal.length} 處合法擴張格。`;
        recs.push({
          focusType: 'culture',
          cardName: card.name,
          strength: eff.strength,
          score: (slotBase + topScore * 1.1) * agendaW.culture,
          tag: topScore >= 40 ? '高價值搶地' : '領土擴張',
          reason: `強度 ${eff.strength} 可放置控制標記，${note}`,
        });
      }
    } else if (type === 'industry') {
      const wOpts = getLegalWonderOptions(vis, playerId, eff.strength, card, slot.tradeTokens, slot.cityStateTokens.length > 0);
      const buildableW = wOpts.filter(o => o.canBuild).sort((a, b) => b.cost - a.cost);
      const cityTargets = getLegalCityTargets(vis, playerId, eff.strength, card);
      if (buildableW.length > 0) {
        const w = buildableW[0];
        recs.push({
          focusType: 'industry',
          cardName: card.name,
          strength: eff.strength,
          score: (slotBase + 60 + w.cost * 2) * agendaW.wonder,
          tag: '奇觀可建',
          reason: `目前產能足以建造世界奇觀【${w.wonder.name}】（費用 ${w.cost}），大幅加速奇觀議程！`,
        });
      } else if (cityTargets.length > 0) {
        recs.push({
          focusType: 'industry',
          cardName: card.name,
          strength: eff.strength,
          score: (slotBase + 46) * agendaW.industry,
          tag: '開拓新城',
          reason: `地圖上有 ${cityTargets.length} 處合法建城格，擴張城市數可強化事件收益與板塊勝利卡。`,
        });
      }
    } else if (type === 'growth') {
      const { legalKeys, availableDistricts } = getLegalDistrictTargets(vis, playerId, eff.strength, card);
      const reinf = getLegalReinforceTargets(vis, playerId);
      if (legalKeys.length > 0 && availableDistricts.length > 0) {
        const bestDist = pickBestDistrict(vis, playerId, legalKeys[0], availableDistricts);
        recs.push({
          focusType: 'growth',
          cardName: card.name,
          strength: eff.strength,
          score: (slotBase + 44) * agendaW.growth,
          tag: '建造行政區',
          reason: `可在 ${legalKeys.length} 處建造行政區（推薦【${bestDist.name}】），於每次區域事件穩定滾雪球。`,
        });
      } else if (reinf.length > 0) {
        recs.push({
          focusType: 'growth',
          cardName: card.name,
          strength: eff.strength,
          score: (slotBase + Math.min(eff.strength, reinf.length) * 10) * agendaW.growth,
          tag: '強化防線',
          reason: `可強化最多 ${Math.min(eff.strength, reinf.length)} 個控制標記，提升城市防禦並抵擋蠻族。`,
        });
      }
    } else if (type === 'economy') {
      const moves = getLegalCaravanMoves(vis, playerId, 0, eff.strength, card, slot.tradeTokens);
      if (moves.tradeTargets.length > 0) {
        recs.push({
          focusType: 'economy',
          cardName: card.name,
          strength: eff.strength,
          score: (slotBase + 52) * agendaW.economy,
          tag: '貿易外交',
          reason: `商隊可直達 ${moves.tradeTargets.length} 處城邦／敵城，一次入手 +2 貿易標記與外交卡！`,
        });
      } else if (moves.explorableKeys.length > 0 && vis.map.tileStack.length > 0) {
        recs.push({
          focusType: 'economy',
          cardName: card.name,
          strength: eff.strength,
          score: (slotBase + 40) * agendaW.economy,
          tag: '探索新大陸',
          reason: `商隊位於首都板塊邊疆（${moves.explorableKeys.length} 處），可花 1 步開拓新地圖板塊並保留剩餘步數。`,
        });
      }
    } else if (type === 'military') {
      if (vis.ruleset === 'terra-incognita') {
        const moves = getLegalArmyMoves(vis, playerId, 0, eff.strength, card);
        let best = null;
        for (const ak of moves.attackKeys) {
          const prev = computeCombatPreview(vis, playerId, ak, null, eff.strength, card);
          if (!prev) continue;
          const th = vis.map.hexes[ak];
          const val = prev.targetObj.kind === 'fort' || th?.isFort ? 76 : prev.targetObj.kind === 'city' ? 62 : prev.targetObj.kind === 'barbarian' ? 40 : 35;
          const sc = val * (prev.winProb / 100);
          if (!best || sc > best.sc) best = { ak, prev, sc, isFort: prev.targetObj.kind === 'fort' || th?.isFort };
        }
        if (best && best.prev.winProb >= 45) {
          recs.push({
            focusType: 'military',
            cardName: card.name,
            strength: eff.strength,
            score: (slotBase + best.sc) * (best.isFort ? agendaW.fort : agendaW.military),
            tag: best.isFort ? '奪取要塞' : '有利交戰',
            reason: `軍隊可進攻【${best.prev.targetObj.label}】（預估勝率 ${best.prev.winProb}%${slot.tradeTokens ? `，可再花費 ${slot.tradeTokens} 貿易增幅` : ''}）！`,
          });
        } else if (moves.explorableKeys.length > 0 && vis.map.tileStack.length > 0) {
          recs.push({
            focusType: 'military',
            cardName: card.name,
            strength: eff.strength,
            score: (slotBase + 32) * agendaW.military,
            tag: '軍隊探索',
            reason: `軍隊可於 ${moves.explorableKeys.length} 處邊疆開拓未知大陸並推進前線。`,
          });
        }
      }
    }
  }

  return recs
    .sort((a, b) => b.score - a.score)
    .slice(0, 2);
}

// P2 Smart Strategic Insights (strictly uses getVisibleStateForPlayer — never reads hidden enemy or stack info)
export function getStrategicInsights(realState, playerId) {
  if (!realState || realState.phase === 'game_over') {
    return { nearVictory: [], threats: [], opportunities: [] };
  }
  const vis = getVisibleStateForPlayer(realState, playerId);
  const player = vis.players[playerId];
  if (!player) return { nearVictory: [], threats: [], opportunities: [] };

  const nearVictory = [];
  const threats = [];
  const opportunities = [];

  // 1. Victory Agenda progress (visible public agendas)
  for (const cardId of (vis.victoryCards || [])) {
    const vc = VICTORY_CARD_MAP[cardId];
    if (!vc) continue;
    for (const ag of vc.agendas) {
      if (player.victoryTokens.includes(ag.id)) continue;
      const prog = evaluateAgendaProgress(vis, playerId, ag.id);
      if (prog.met) {
        nearVictory.push(`【${ag.name}】條件已達成，回合結束結算即可獲勝點！`);
      } else if (prog.target > 0 && (prog.target - prog.current) <= 1) {
        nearVictory.push(`【${ag.name}】僅差 1 步（目前 ${prog.current}/${prog.target}）`);
      }
    }
  }

  // 2. Visible threats: rivals near victory or enemy armies near our cities
  for (const rival of vis.players) {
    if (rival.id === playerId) continue;
    if (rival.victoryTokens.length >= vis.requiredVictories - 1) {
      threats.push(`${rival.name} 已持有 ${rival.victoryTokens.length}/${vis.requiredVictories} 枚勝利標記，即將獲勝！`);
    }
  }
  const myCities = getPlayerCities(vis, playerId);
  for (const rival of vis.players) {
    if (rival.id === playerId) continue;
    for (const army of (rival.armies || [])) {
      if (!army.hexKey || !vis.map.hexes[army.hexKey]) continue;
      const ah = vis.map.hexes[army.hexKey];
      for (const ch of myCities) {
        const dist = hexDistance(ah.q, ah.r, ch.q, ch.r);
        if (dist <= 2) {
          const isCap = ch.capitalOwner === playerId;
          threats.push(`${rival.name} 的軍隊逼近我方${isCap ? '首都' : '城市'}（距離 ${dist} 格）`);
          break;
        }
      }
    }
  }

  // 3. Visible opportunities: buildable wonders or nearby unclaimed resources / natural wonders
  const indSl = getPlayerFocusSlot(player, 'industry');
  if (indSl) {
    const eff = getEffectiveSlot(vis, playerId, 'industry');
    const wOpts = getLegalWonderOptions(vis, playerId, eff.strength, indSl.card, indSl.slot.tradeTokens, indSl.slot.cityStateTokens.length > 0);
    const buildable = wOpts.filter(w => w.wonder && w.canBuild);
    if (buildable.length > 0) {
      opportunities.push(`目前可建造奇觀：${buildable.map(w => w.wonder.name).join('、')}`);
    }
  }
  const culSl = getPlayerFocusSlot(player, 'culture');
  if (culSl) {
    const eff = getEffectiveSlot(vis, playerId, 'culture');
    const legalCul = getLegalCultureTargets(vis, playerId, eff.strength, culSl.card);
    const resHits = legalCul.filter(k => vis.map.hexes[k]?.resource || vis.map.hexes[k]?.naturalWonderId);
    if (resHits.length > 0) {
      opportunities.push(`文化擴張可直接取得 ${resHits.length} 處資源／自然奇觀格`);
    }
  }

  return {
    nearVictory: nearVictory.slice(0, 3),
    threats: threats.slice(0, 3),
    opportunities: opportunities.slice(0, 3),
  };
}
