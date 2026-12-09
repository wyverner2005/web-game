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
  getPlayerCities, isCityMature, pushLog,
} from './rules.js';

function scoreCultureHex(vis, playerId, key) {
  const h = vis.map.hexes[key];
  let score = 10;
  if (h.naturalWonderId) score += 45;
  if (h.resource) score += 26;
  // Bonus for helping mature an adjacent city!
  for (const n of hexNeighbors(h.q, h.r)) {
    const nh = vis.map.hexes[n.key];
    if (nh && nh.cityOwner === playerId && !isCityMature(vis, nh.key)) {
      score += 18;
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
          let targetVal = 25;
          if (prev.targetObj.kind === 'fort') targetVal = 65 * agendaW.fort;
          else if (prev.targetObj.kind === 'barbarian') targetVal = 36;
          else if (prev.targetObj.kind === 'city') targetVal = 58;
          else if (prev.targetObj.kind === 'city_state') targetVal = 45;
          else if (prev.targetObj.kind === 'control' || prev.targetObj.kind === 'district') targetVal = 34;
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

export function executeAITurn(state, playerId, rng = Math.random) {
  const player = state.players[playerId];
  const plan = planAITurn(state, playerId, rng);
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

  return { plan, result: res };
}
