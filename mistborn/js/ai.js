/**
 * Mistborn: The Deckbuilding Game — V2 Competitive AI Strategy Engine
 * Strictly enforces official rules & hidden-information isolation (NEVER reads opponent hand or deck!).
 * Supports 3 difficulty levels (easy / normal / hard) + 4 character-specific strategy weights
 * + hard iteration safety caps + step-by-step action trace for UI animation replay.
 */

import { METALS, METAL_ORDER } from './icons.js';
import { getCharacterById } from './data.js';
import {
  canBurnToken,
  canFlareToken,
  canBurnAtiumToken,
  burnToken,
  flareToken,
  burnAtiumToken,
  getCardMetalPairing,
  getFlaredMetals,
  getEffectiveBurnLimit,
  getRemainingTokenBurns,
} from './allomancy.js';
import {
  isCompetitive,
  getOpponents,
  getMissionProgress,
  isMissionCompletedBy,
  getMarketCardCost,
  getPaymentOptionsForMetal,
  playCardFromHand,
  paySecondaryMetalOnCard,
  canActivateCharacterTier,
  activateCharacterTier,
  canActivateAlly,
  activateAlly,
  canBuyMarketCard,
  buyMarketCard,
  buyBoxing,
  spendBoxing,
  canSpendMissionPoints,
  spendMissionPoints,
  canAttackOpponentAlly,
  attackOpponentAlly,
  canAttackCompetitivePlayers,
  attackCompetitivePlayers,
  refreshMetalWithCard,
  endPlayerTurn,
} from './rules.js';

export const AI_MODE_STATUS = {
  available: true,
  version: 'V2 完整實作',
  difficulties: ['easy', 'normal', 'hard'],
  supportedCounts: ['1v1', '1v2', '1v3'],
};

const MAX_AI_STEPS = 40;

/**
 * Character-specific strategic preference profiles.
 */
const CHAR_PROFILES = {
  vin:     { primaryMetal: 'pewter', secondaryMetals: ['iron', 'steel', 'copper'], combatW: 1.2, missionW: 0.95, economyW: 1.0, healW: 1.25, flareRisk: 0.55 },
  kelsier: { primaryMetal: 'steel',  secondaryMetals: ['iron', 'pewter'],          combatW: 1.45, missionW: 0.85, economyW: 1.0, healW: 0.85, flareRisk: 0.7 },
  shan:    { primaryMetal: 'zinc',   secondaryMetals: ['brass', 'tin', 'atium'],   combatW: 0.9, missionW: 1.25, economyW: 1.4, healW: 0.9, flareRisk: 0.6 },
  marsh:   { primaryMetal: 'bronze', secondaryMetals: ['copper', 'tin', 'brass'],  combatW: 0.85, missionW: 1.45, economyW: 1.05, healW: 1.1, flareRisk: 0.5 },
};

/**
 * Builds a strictly sanitized public snapshot for an AI player.
 * Guarantees AI NEVER inspects any opponent's hidden hand contents or deck order!
 */
export function buildAiPublicView(state, aiIdx) {
  const self = state.players[aiIdx];
  const opponents = state.players
    .map((pl, idx) => ({ pl, idx }))
    .filter(x => x.idx !== aiIdx && !x.pl.eliminated)
    .map(({ pl, idx }) => ({
      id: pl.id,
      seatIndex: idx,
      characterId: pl.characterId,
      hp: pl.hp,
      trainingStep: pl.trainingStep,
      atium: pl.atium,
      boxings: pl.boxings,
      isTargetHolder: state.targetHolderIndex === idx,
      handCount: pl.hand.length,     // Count only — NEVER card identities!
      deckCount: pl.deck.length,     // Count only — NEVER deck order!
      allies: pl.allies.map(a => ({ uid: a.uid, id: a.defId || a.id, nameZh: a.nameZh, cost: a.cost, defense: a.defense, defender: !!a.ongoing?.defender })),
      missionsCompleted: state.missions.filter(m => isMissionCompletedBy(m, pl.id)).length,
      missionTotalProgress: state.missions.reduce((s, m) => s + getMissionProgress(m, pl.id), 0),
    }));

  return {
    selfId: self.id,
    selfSeat: aiIdx,
    characterId: self.characterId,
    difficulty: self.aiDifficulty || 'normal',
    hp: self.hp,
    coins: self.coins,
    combat: self.combat,
    missionPoints: self.missionPoints,
    atium: self.atium,
    isTargetHolder: state.targetHolderIndex === aiIdx,
    opponents,
    marketRow: state.market.row.map((c, slotIdx) => c ? { slotIdx, id: c.defId || c.id, nameZh: c.nameZh, type: c.type, metal: c.metal, cost: getMarketCardCost(state, c) } : null),
    missions: state.missions.map((m, idx) => ({
      idx,
      id: m.id,
      myProgress: getMissionProgress(m, self.id),
      myCompleted: isMissionCompletedBy(m, self.id),
      maxOppProgress: Math.max(0, ...opponents.map(o => getMissionProgress(m, o.id))),
    })),
  };
}

/**
 * Enumerates strictly legal actions for any active player without reading opponent hidden zones.
 */
export function getLegalActionsSnapshot(state) {
  if (!state || state.status !== 'playing' || state.pendingChoices.length > 0) {
    return { playableHand: [], buyableMarket: [], canEndTurn: false };
  }

  const playableHand = [];
  for (const card of state.player.hand) {
    if (card.type === 'funding' || card.type === 'ally') {
      playableHand.push({ uid: card.uid, nameZh: card.nameZh, type: card.type, payments: [] });
    } else if (card.primary?.metal) {
      const payments = getPaymentOptionsForMetal(state, card.primary.metal, card.uid);
      if (payments.length > 0) {
        playableHand.push({ uid: card.uid, nameZh: card.nameZh, type: card.type, payments });
      }
    }
  }

  const buyableMarket = [];
  state.market.row.forEach((card, slotIdx) => {
    if (!card) return;
    const check = canBuyMarketCard(state, slotIdx);
    if (check.ok) {
      buyableMarket.push({ slotIdx, nameZh: card.nameZh, cost: check.cost });
    }
  });

  return {
    playableHand,
    buyableMarket,
    canEndTurn: !state.isResolvingLock,
  };
}

function getDeckMetalAffinity(player) {
  const counts = {};
  for (const m of METAL_ORDER) counts[m] = 0;
  const known = [...player.hand, ...player.discard, ...player.inPlay, ...player.allies];
  for (const c of known) {
    if (c.metal && counts[c.metal] !== undefined) counts[c.metal] += 1;
  }
  return counts;
}

/**
 * Scores a hand card's play priority (Hard plays draw/train/seek/soothe FIRST!).
 */
function scoreHandCardOrder(card, diff, profile) {
  if (card.type === 'funding') return 90;
  if (card.type === 'ally') return 85;
  const eff = card.primary?.effects || {};
  let score = 40;
  if (eff.draw || eff.drawHighestMission || eff.drawPerCompletedMission) score += diff === 'hard' ? 45 : 25;
  if (eff.train) score += diff === 'hard' ? 35 : 20;
  if (eff.soothe) score += 28;
  if (eff.seek) score += 26;
  if (eff.riot) score += 15; // play after allies deployed!
  if (eff.coins) score += eff.coins * 5 * profile.economyW;
  if (eff.combat) score += eff.combat * 4 * profile.combatW;
  if (eff.mission) score += eff.mission * 5 * profile.missionW;
  if (card.id === 'confrontation') score += 60;
  return score;
}

/**
 * Picks the smartest legal payment for a needed metal based on AI difficulty.
 */
function pickBestPayment(state, card, neededMetal, diff) {
  const opts = getPaymentOptionsForMetal(state, neededMetal, card.uid);
  if (opts.length === 0) return null;

  // Priority 1: Regular burn token (never wastes a card or flare!)
  const regBurn = opts.find(o => o.kind === 'burn_token');
  if (regBurn) return regBurn;

  // Priority 2: Card-as-metal with Savant (Hard & Normal love Savant!)
  if (diff !== 'easy') {
    const savantOpt = opts.find(o => o.kind === 'card_as_metal' && o.hasSavant);
    if (savantOpt) return savantOpt;
  }

  // Priority 3: Flare token if card is strong enough (or if Normal/Hard)
  const flareOpt = opts.find(o => o.kind === 'flare_token');
  const cardVal = (card.cost || 1) + (card.secondary ? 1.5 : 0);
  if (flareOpt) {
    const flaredCount = getFlaredMetals(state).length;
    if (diff === 'hard' && (flaredCount < 4 || cardVal >= 3)) return flareOpt;
    if (diff === 'normal' && flaredCount < 3 && cardVal >= 2) return flareOpt;
    if (diff === 'easy' && flaredCount < 1 && cardVal >= 3) return flareOpt;
  }

  // Priority 4: Low-cost card as metal (don't sacrifice Confrontation or high-cost Atium!)
  const cardAsMetal = opts
    .filter(o => o.kind === 'card_as_metal')
    .sort((a, b) => {
      const ca = state.player.hand.find(c => c.uid === a.cardUid);
      const cb = state.player.hand.find(c => c.uid === b.cardUid);
      return (ca?.cost || 0) - (cb?.cost || 0);
    })[0];
  if (cardAsMetal) {
    const sac = state.player.hand.find(c => c.uid === cardAsMetal.cardUid);
    if (!sac || (sac.cost || 0) <= (card.cost || 2)) return cardAsMetal;
  }

  // Priority 5: Burn Atium (if card is Atium or high impact)
  const atiumOpt = opts.find(o => o.kind === 'burn_atium');
  if (atiumOpt && (neededMetal === 'atium' || (card.cost || 0) >= 4 || diff === 'hard')) {
    return atiumOpt;
  }

  return null;
}

/**
 * Evaluates Market purchase value using ONLY public view + AI's own known cards.
 */
function scoreMarketCardForAi(state, card, view, profile, affinity) {
  const diff = view.difficulty;
  const cost = getMarketCardCost(state, card);
  let score = cost * 2.4;

  // Character signature metal synergy
  if (card.metal === profile.primaryMetal) score += diff === 'easy' ? 4 : 7;
  else if (profile.secondaryMetals.includes(card.metal)) score += 3;

  // Deck metal pairing synergy (Normal & Hard)
  if (diff !== 'easy' && card.metal && affinity[card.metal]) {
    score += Math.min(6, affinity[card.metal] * 1.4);
  }

  // Confrontation win-condition check
  if (card.id === 'confrontation') {
    score += view.atium >= 2 ? 18 : 3;
  }

  // Allies have persistent compounding value early-to-mid game
  if (card.type === 'ally') {
    score += state.turn <= 8 ? 5.5 : 2.5;
    if (card.ongoing?.defender && view.hp <= 22) score += 6;
    if (card.id === 'crewleader') score += 7;
  }

  const eff = card.primary?.effects || {};
  if (eff.draw) score += eff.draw * 3.2;
  if (eff.train && state.player.trainingStep < 14) score += 4.5;
  if (eff.combat) score += eff.combat * 1.6 * profile.combatW;
  if (eff.mission) score += eff.mission * 1.9 * profile.missionW;
  if (eff.coins && state.turn <= 6) score += eff.coins * 1.7 * profile.economyW;
  if (eff.heal && view.hp < 26) score += eff.heal * 1.4 * profile.healW;
  if (eff.soothe && state.turn <= 8) score += 3.5;

  // Hard AI: Deny opponent win-route cards (high mission cards if rival has 2 missions done)
  if (diff === 'hard') {
    const rivalNearMissionWin = view.opponents.some(o => o.missionsCompleted >= 2 || o.missionTotalProgress >= 24);
    if (rivalNearMissionWin && (eff.mission || card.metal === 'tin' || card.metal === 'bronze')) score += 4;
    const rivalLowHp = view.opponents.some(o => o.hp <= 14);
    if (rivalLowHp && eff.combat) score += 5;
  }

  // Slight noise on Easy so Easy AI feels organic
  if (diff === 'easy') score += (card.cost || 1) * 0.2;
  return score;
}

/**
 * Executes ONE complete AI player's turn deterministically, returning a step-by-step action trace
 * and all visual/audio events. Strictly bounded by MAX_AI_STEPS and never pauses on AI decisions
 * (only pauses if Human player must answer an off-turn Cloud reaction!).
 */
export function runAiTurn(state) {
  if (!isCompetitive(state) || state.status !== 'playing') return { ok: false, steps: [], events: [] };
  const aiIdx = state.activePlayerIndex;
  const p = state.players[aiIdx];
  if (!p || p.isHuman || p.eliminated) return { ok: false, steps: [], events: [] };

  const diff = p.aiDifficulty || 'normal';
  const profile = CHAR_PROFILES[p.characterId] || CHAR_PROFILES.vin;
  const steps = [];
  const allEvents = [];
  let guard = 0;

  const recordStep = (text, category = 'allomancy', cardId = null, metal = null) => {
    steps.push({ actorName: p.nameZh, text, category, cardId, metal });
  };

  // Phase 1: Play cards from hand (Funding, Allies, Actions/Trainings in smart order)
  while (guard < MAX_AI_STEPS && state.status === 'playing' && state.pendingChoices.length === 0) {
    guard += 1;
    const sortedHand = [...p.hand].sort((a, b) => scoreHandCardOrder(b, diff, profile) - scoreHandCardOrder(a, diff, profile));
    let playedAny = false;

    for (const card of sortedHand) {
      if (card.type === 'funding' || card.type === 'ally') {
        const res = playCardFromHand(state, card.uid);
        if (res.ok) {
          allEvents.push(...res.events);
          recordStep(`打出【${card.nameZh}】`, card.type === 'funding' ? 'market' : 'info', card.defId || card.id, card.metal);
          playedAny = true;
          break;
        }
      } else if (card.primary?.metal) {
        const pay = pickBestPayment(state, card, card.primary.metal, diff);
        if (pay) {
          const res = playCardFromHand(state, card.uid, pay);
          if (res.ok) {
            allEvents.push(...res.events);
            recordStep(`發動【${card.nameZh}】（${pay.labelZh}）`, 'allomancy', card.defId || card.id, card.primary.metal);
            playedAny = true;
            break;
          }
        }
      }
    }
    if (!playedAny) break;
  }

  // Phase 2: Chain Secondary Abilities on played cards (Normal & Hard, plus Confrontation win!)
  if (state.status === 'playing' && state.pendingChoices.length === 0) {
    for (const card of [...p.inPlay]) {
      if (!card.secondary || card.secondaryActivated) continue;
      const need = card.secondary.count || 1;
      // Confrontation 4 Atium win check!
      if (card.id === 'confrontation' && p.atium >= need && getRemainingTokenBurns(state) >= need) {
        for (let k = 0; k < need; k++) {
          const r = paySecondaryMetalOnCard(state, card.uid, { kind: 'burn_atium', asMetal: 'atium' });
          if (r.ok) {
            allEvents.push(...r.events);
            recordStep(`於【最終對決】投入鉵金 (${k + 1}/${need})！`, 'allomancy', 'confrontation', 'atium');
          }
        }
        if (state.status !== 'playing') return { ok: true, steps, events: allEvents };
      } else if (diff !== 'easy' && need === 1) {
        const pay = pickBestPayment(state, card, card.secondary.metal, diff);
        if (pay) {
          const r = paySecondaryMetalOnCard(state, card.uid, pay);
          if (r.ok) {
            allEvents.push(...r.events);
            recordStep(`觸發【${card.nameZh}】次級連鎖！`, 'allomancy', card.defId || card.id, card.secondary.metal);
          }
        }
      }
    }
  }

  // Phase 3: Activate Character Tier I / Tier III & Active Allies (and optionally empty-burn signature metal on Normal/Hard!)
  if (state.status === 'playing' && state.pendingChoices.length === 0) {
    const ch = getCharacterById(p.characterId);
    if (diff !== 'easy' && p.unlockedTiers[1] && !p.tier1UsedThisTurn && canBurnToken(state, ch.metal).ok) {
      const b = burnToken(state, ch.metal, { contextLabel: '啟動角色專屬能力' });
      if (b.ok) {
        allEvents.push(...b.events);
        recordStep(`燃燒【${METALS[ch.metal].zh}】準備發動角色能力`, 'allomancy', null, ch.metal);
      }
    }
    if (canActivateCharacterTier(state, 1).ok) {
      const r = activateCharacterTier(state, 1);
      if (r.ok) {
        allEvents.push(...r.events);
        recordStep(`發動【${ch.nameZh}】I 階專屬能力`, 'allomancy', ch.id, ch.metal);
      }
    }
    if (canActivateCharacterTier(state, 3).ok) {
      const r = activateCharacterTier(state, 3);
      if (r.ok) {
        allEvents.push(...r.events);
        recordStep(`發動【${ch.nameZh}】III 階鉵金能力`, 'allomancy', ch.id, 'atium');
      }
    }
    for (const ally of [...p.allies]) {
      if (canActivateAlly(state, ally.uid).ok) {
        const r = activateAlly(state, ally.uid);
        if (r.ok) {
          allEvents.push(...r.events);
          recordStep(`啟動盟友【${ally.nameZh}】`, 'allomancy', ally.defId || ally.id, ally.metal);
        }
      }
      if (canActivateAlly(state, ally.uid, { isSecondary: true }).ok) {
        const r = activateAlly(state, ally.uid, { isSecondary: true });
        if (r.ok) {
          allEvents.push(...r.events);
          recordStep(`啟動盟友【${ally.nameZh}】進階能力`, 'allomancy', ally.defId || ally.id, ally.metal);
        }
      }
    }
  }

  // Phase 4: Refresh Flared Metals using unplayable remaining hand cards (Normal/Hard)
  if (diff !== 'easy' && state.status === 'playing' && state.pendingChoices.length === 0) {
    const flared = getFlaredMetals(state);
    if (flared.length > 0 && p.hand.length > 0) {
      for (const mId of flared) {
        const match = p.hand.find(c => getCardMetalPairing(c).includes(mId));
        if (match) {
          const r = refreshMetalWithCard(state, match.uid, mId);
          if (r.ok) {
            allEvents.push(...r.events);
            recordStep(`棄置【${match.nameZh}】刷新【${METALS[mId].zh}】`, 'allomancy', match.defId || match.id, mId);
          }
        }
      }
    }
  }

  // Phase 5: Spend Mission Points (prioritize completing missions or hitting next checkpoint!)
  if (state.status === 'playing' && state.pendingChoices.length === 0 && p.missionPoints > 0) {
    let mGuard = 0;
    while (p.missionPoints > 0 && mGuard < 15 && state.status === 'playing') {
      mGuard += 1;
      const openMissions = state.missions
        .map((m, idx) => ({ m, idx, prog: getMissionProgress(m, p.id) }))
        .filter(x => !isMissionCompletedBy(x.m, p.id) && x.prog < 12);
      if (openMissions.length === 0) break;

      // Sort by closest to completion (focus-fire missions for 3-Mission Victory!)
      openMissions.sort((a, b) => b.prog - a.prog);
      const target = openMissions[0];
      const spendAmt = Math.min(p.missionPoints, 12 - target.prog);
      const r = spendMissionPoints(state, target.idx, spendAmt);
      if (!r.ok) break;
      allEvents.push(...r.events);
      recordStep(`推進任務【${target.m.nameZh}】+${spendAmt}`, 'mission', target.m.id);
    }
  }
  if (state.status !== 'playing') return { ok: true, steps, events: allEvents };

  // Phase 6: Spend Boxings if helpful, then Buy Market Cards
  if (state.status === 'playing' && state.pendingChoices.length === 0) {
    const view = buildAiPublicView(state, aiIdx);
    const affinity = getDeckMetalAffinity(p);

    // Check if spending boxings unlocks a stronger affordable card
    if (p.boxings > 0 && diff !== 'easy') {
      const potentialCoins = p.coins + p.boxings;
      const stretchCard = state.market.row.find(c => c && getMarketCardCost(state, c) > p.coins && getMarketCardCost(state, c) <= potentialCoins);
      if (stretchCard) {
        const needed = getMarketCardCost(state, stretchCard) - p.coins;
        for (let b = 0; b < needed; b++) spendBoxing(state);
      }
    }

    let buyGuard = 0;
    while (p.coins > 0 && buyGuard < 6 && state.status === 'playing') {
      buyGuard += 1;
      const candidates = state.market.row
        .map((c, slotIdx) => ({ c, slotIdx }))
        .filter(x => x.c && canBuyMarketCard(state, x.slotIdx).ok);
      if (candidates.length === 0) break;

      candidates.sort((a, b) =>
        scoreMarketCardForAi(state, b.c, view, profile, affinity) -
        scoreMarketCardForAi(state, a.c, view, profile, affinity)
      );
      const best = candidates[0];
      // Check Tier II Buy+Eliminate for high-tempo Action on Hard/Normal!
      const useT2 = diff !== 'easy' &&
        canBuyMarketCard(state, best.slotIdx, { useTier2Eliminate: true }).ok &&
        best.c.type === 'action' &&
        (best.c.primary?.effects?.combat >= 3 || best.c.primary?.effects?.mission >= 3);

      const r = buyMarketCard(state, best.slotIdx, { useTier2Eliminate: useT2 });
      if (!r.ok) break;
      allEvents.push(...r.events);
      recordStep(
        `${useT2 ? '【II 階】買並移除' : '購買'}市場牌【${best.c.nameZh}】（${getMarketCardCost(state, best.c)} 金）`,
        'market',
        best.c.defId || best.c.id,
        best.c.metal
      );
    }

    // Buy a Boxing with leftover 2+ coins
    while (p.coins >= 2 && buyGuard < 10) {
      buyGuard += 1;
      const r = buyBoxing(state);
      if (!r.ok) break;
      allEvents.push(...r.events);
      recordStep('購買 1 枚拳幣（2 金）', 'market');
    }
  }

  // Phase 7: Combat — Kill threatening opponent Allies / Defenders, then attack Opponent / Target!
  if (state.status === 'playing' && state.pendingChoices.length === 0 && p.combat > 0) {
    // Hard & Normal: kill key opponent Allies (Defenders first, or Crewleader/Rioter/Kandra)
    const oppList = state.players
      .map((pl, idx) => ({ pl, idx }))
      .filter(x => x.idx !== aiIdx && !x.pl.eliminated);

    for (const { pl: opp, idx: oppIdx } of oppList) {
      for (const ally of [...opp.allies]) {
        if (p.combat < ally.defense) continue;
        const shouldKill = ally.ongoing?.defender || (diff === 'hard' && (ally.cost >= 5 || ally.id === 'crewleader'));
        if (shouldKill && canAttackOpponentAlly(state, oppIdx, ally.uid).ok) {
          const r = attackOpponentAlly(state, oppIdx, ally.uid);
          if (r.ok) {
            allEvents.push(...r.events);
            recordStep(`擊敗【${opp.nameZh}】的盟友【${ally.nameZh}】`, 'combat', ally.defId || ally.id);
          }
        }
      }
    }

    // Direct remaining combat at opponent / Target holder / All opponents (if Target holder)
    if (p.combat > 0 && canAttackCompetitivePlayers(state).ok) {
      const dmgAmt = p.combat;
      const r = attackCompetitivePlayers(state, dmgAmt);
      if (r.ok) {
        allEvents.push(...r.events);
        recordStep(`發動 ${dmgAmt} 點攻擊！`, 'combat');
      }
    }
  }

  state.lastEnemyTurnActions = steps;

  // If Human must respond to an off-turn Cloud reaction, pause cleanly here and let UI resume turn end after choice!
  if (state.status === 'playing' && state.pendingChoices.length > 0) {
    state.resumeAiEndTurnAfterChoice = true;
    return { ok: true, pausedForHumanReaction: true, steps, events: allEvents };
  }

  // Phase 8: End AI Turn cleanly
  if (state.status === 'playing') {
    const endRes = endPlayerTurn(state);
    if (endRes.events) allEvents.push(...endRes.events);
  }

  return { ok: true, pausedForHumanReaction: false, steps, events: allEvents };
}
