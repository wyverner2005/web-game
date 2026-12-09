/**
 * Mistborn: The Deckbuilding Game — Official Rules Engine (V2: Solo + 2-4P Competitive)
 * Pure, deterministic state transitions with strict legality validation.
 * Fully compliant with Brotherwise Games Rulebook V1 + Official FAQ (Jan 2025).
 * Zero DOM dependencies — 100% unit-testable in Node.js.
 */

import { METALS, METAL_ORDER } from './icons.js';
import { getCharacterById } from './data.js';
import { createRng, shuffleArray, addLog } from './state.js';
import {
  getEffectiveBurnLimit,
  getRemainingTokenBurns,
  getCardMetalPairing,
  isBurningMetal,
  canBurnToken,
  canFlareToken,
  canBurnAtiumToken,
  burnToken,
  flareToken,
  burnAtiumToken,
  useCardAsMetal,
  refreshMetalWithCard,
  refreshMetalFree,
  refreshAllFlaredMetals,
  getFlaredMetals,
  advanceTraining,
  cleanupMetalsEndOfTurn,
} from './allomancy.js';

function nextRandom(state) {
  state.rngState = (state.rngState + 0x9E3779B9) >>> 0;
  return createRng(state.rngState);
}

export function isCompetitive(state) {
  return state && state.mode !== 'solo';
}

export function getLivingPlayers(state) {
  return (state.players || [state.player]).filter(p => !p.eliminated);
}

export function getHumanPlayer(state) {
  return state.players?.[state.humanPlayerIndex || 0] || state.player;
}

export function getOpponents(state, playerIndex = state.activePlayerIndex) {
  return (state.players || []).filter((p, idx) => idx !== playerIndex && !p.eliminated);
}

function actorPrefix(state) {
  if (!isCompetitive(state)) return '';
  return `【${state.player.nameZh}】`;
}

/* ==================== DECK / DRAW / MARKET ==================== */

export function drawCards(state, count = 1, targetPlayer = null) {
  const p = targetPlayer || state.player;
  const drawn = [];
  for (let i = 0; i < count; i++) {
    if (p.deck.length === 0) {
      if (p.discard.length === 0) break;
      p.deck = shuffleArray(p.discard, nextRandom(state));
      p.discard = [];
      addLog(state, `${isCompetitive(state) ? `【${p.nameZh}】` : ''}牌庫已空，將棄牌堆（${p.deck.length} 張）洗回重組牌庫`, 'info');
    }
    const card = p.deck.shift();
    if (card) {
      p.hand.push(card);
      drawn.push(card);
    }
  }
  return drawn;
}

export function refillMarketSlot(state, slotIdx) {
  const mk = state.market;
  if (mk.deck.length === 0 && mk.eliminated.length > 0) {
    mk.deck = shuffleArray(mk.eliminated, nextRandom(state));
    mk.eliminated = [];
    addLog(state, '市場牌庫已空，依官方 FAQ 將移除堆重洗為新市場牌庫', 'market');
  }
  mk.row[slotIdx] = mk.deck.length > 0 ? mk.deck.shift() : null;
}

export function getMarketCardCost(state, card) {
  if (!card) return 999;
  const tax = (state.lordRuler?.adversaries || []).filter(a => a.effectType === 'tax_coins').length;
  return (card.cost || 0) + tax;
}

/* ==================== HEALTH / DAMAGE / DEFENDER / CLOUD ==================== */

export function healPlayer(state, amount, targetPlayer = null) {
  const p = targetPlayer || state.player;
  if (amount <= 0 || state.status !== 'playing' || p.eliminated) return 0;
  const before = p.hp;
  p.hp = Math.min(p.maxHp, p.hp + amount);
  const actual = p.hp - before;
  if (actual > 0) {
    addLog(state, `${isCompetitive(state) ? `【${p.nameZh}】` : ''}回復 ${actual} 點生命值（目前 ${p.hp}/${p.maxHp}）`, 'info');
  }
  return actual;
}

/**
 * Resolve incoming damage to a specific player (works for BOTH Solo Lord Ruler & Competitive opponent attacks!).
 * Applies:
 *  1) Cloud off-turn reaction cards in defender's hand (prompt for Human; smart auto-use for AI!)
 *  2) Defender Allies (soak exact defense value; defeated allies go to owner's discard)
 *  3) Smoker ongoing damage reduction (player HP only, per Official FAQ!)
 *  4) Remaining damage to targetPlayer HP & Elimination check.
 */
export function applyIncomingDamageToPlayer(
  state,
  rawAmount,
  sourceLabel = '統御主',
  { skipCloudPrompt = false, targetPlayer = null } = {}
) {
  const p = targetPlayer || state.player;
  const events = [];
  if (rawAmount <= 0 || state.status !== 'playing' || p.eliminated) return { damageTaken: 0, events };

  // 1) Cloud off-turn reaction cards in defender's hand
  if (!skipCloudPrompt) {
    const cloudCards = p.hand.filter(c => c.offTurn && c.offTurn.cloud > 0);
    if (cloudCards.length > 0) {
      if (p.isHuman) {
        state.pendingChoices.unshift({
          id: `cloud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          type: 'cloud_reaction',
          targetPlayerId: p.id,
          titleZh: `【銅雲反應】即將承受來自「${sourceLabel}」的 ${rawAmount} 點傷害`,
          descZh: '可於回合外棄置銅雲反應牌減少傷害（無須燃燒金屬），或直接承受傷害。',
          rawAmount,
          sourceLabel,
          options: cloudCards.map(c => ({
            uid: c.uid,
            labelZh: `棄置【${c.nameZh}】減少 ${c.offTurn.cloud} 點傷害`,
            cloud: c.offTurn.cloud,
          })),
        });
        state.phase = 'choice';
        return { deferred: true, damageTaken: 0, events };
      } else if (rawAmount >= 3 || rawAmount >= p.hp) {
        // AI smart off-turn Cloud reaction: discard best matching Cloud card to save HP!
        cloudCards.sort((a, b) => (b.offTurn.cloud || 0) - (a.offTurn.cloud || 0));
        const used = cloudCards[0];
        const idx = p.hand.findIndex(c => c.uid === used.uid);
        if (idx >= 0) {
          p.hand.splice(idx, 1);
          p.discard.push(used);
          const red = used.offTurn.cloud || 0;
          rawAmount = Math.max(0, rawAmount - red);
          addLog(state, `【${p.nameZh}】發動回合外【銅雲反應】棄置【${used.nameZh}】，減傷 ${red} 點！`, 'allomancy', { cardId: used.defId || used.id });
          events.push({ type: 'cloud_block', amount: red });
        }
      }
    }
  }

  let remaining = rawAmount;

  // 2) Defender Allies intercept damage first (Rulebook p.15 & FAQ)
  const defenders = p.allies.filter(a => a.ongoing && a.ongoing.defender);
  for (const def of defenders) {
    if (remaining >= def.defense) {
      remaining -= def.defense;
      const idx = p.allies.findIndex(a => a.uid === def.uid);
      if (idx >= 0) {
        const [killed] = p.allies.splice(idx, 1);
        p.discard.push(killed);
        addLog(state, `${isCompetitive(state) ? `【${p.nameZh}】` : ''}守護者盟友【${killed.nameZh}】（防禦 ${killed.defense}）擋下 ${killed.defense} 點傷害並退場！`, 'combat', { cardId: killed.defId || killed.id });
        events.push({ type: 'ally_defeated', cardName: killed.nameZh });
      }
    } else if (remaining > 0) {
      addLog(state, `${isCompetitive(state) ? `【${p.nameZh}】` : ''}守護者盟友【${def.nameZh}】（防禦 ${def.defense}）完全擋下 ${remaining} 點來自「${sourceLabel}」的傷害！`, 'combat');
      remaining = 0;
      events.push({ type: 'defender_block', cardName: def.nameZh });
      break;
    }
  }

  // 3) Smoker ongoing damage reduction applies to player HP only (Official FAQ!)
  if (remaining > 0) {
    const smokers = p.allies.filter(a => a.ongoing && a.ongoing.damageReduction > 0);
    const totalRed = smokers.reduce((s, a) => s + a.ongoing.damageReduction, 0);
    if (totalRed > 0 && (!state.lordRuler || !state.lordRuler.shieldDamageReductionUsed)) {
      const reduced = Math.min(remaining, totalRed);
      remaining -= reduced;
      addLog(state, `${isCompetitive(state) ? `【${p.nameZh}】` : ''}【煙霧人】煙幕減少 ${reduced} 點傷害！`, 'allomancy');
      events.push({ type: 'cloud_block', amount: reduced });
    }
  }

  // 4) Apply final damage to HP
  if (remaining > 0) {
    p.hp = Math.max(0, p.hp - remaining);
    addLog(
      state,
      `${isCompetitive(state) ? `【${p.nameZh}】` : ''}承受來自「${sourceLabel}」的 ${remaining} 點傷害（剩餘生命 ${p.hp}/${p.maxHp}）`,
      isCompetitive(state) ? 'combat' : 'lord_ruler'
    );
    events.push({ type: 'player_damage', amount: remaining, targetPlayerId: p.id });
  }

  if (p.hp <= 0 && !p.eliminated) {
    p.eliminated = true;
    addLog(state, `☠ 【${p.nameZh}】生命值歸零，遭到淘汰！`, 'system');
    events.push({ type: 'player_eliminated', targetPlayerId: p.id });

    // Competitive 3-4P Target adjustment on elimination (Rulebook p.16)
    if (isCompetitive(state) && state.targetHolderIndex !== null) {
      const living = getLivingPlayers(state);
      if (living.length <= 2) {
        state.targetHolderIndex = null;
        addLog(state, '場上僅剩 2 名玩家，依官方規則移除【目標指示物 Target】！', 'system');
      } else if (state.players[state.targetHolderIndex]?.eliminated) {
        // Reassign Target to next living player (or attacker chooses if human)
        const nextLivingIdx = state.players.findIndex((pl, idx) => !pl.eliminated && idx !== state.activePlayerIndex);
        state.targetHolderIndex = nextLivingIdx >= 0 ? nextLivingIdx : state.activePlayerIndex;
        addLog(state, `目標持有者淘汰，【目標指示物 Target】移交給【${state.players[state.targetHolderIndex].nameZh}】`, 'system');
      }
    }
  }

  checkVictoryOrDefeat(state);
  return { damageTaken: remaining, events };
}

/* ==================== MISSION TRACKS (SOLO & MULTI-PLAYER COMPETITIVE) ==================== */

export function getMissionProgress(mission, playerId = 'p0') {
  if (mission.progressByPlayer && mission.progressByPlayer[playerId] !== undefined) {
    return mission.progressByPlayer[playerId];
  }
  return mission.progress || 0;
}

export function isMissionCompletedBy(mission, playerId = 'p0') {
  if (mission.completedByPlayer && mission.completedByPlayer[playerId] !== undefined) {
    return !!mission.completedByPlayer[playerId];
  }
  return !!mission.completed;
}

export function isLowestOnMission(mission, state = null, playerId = null) {
  if (!mission) return false;
  if (!state || !isCompetitive(state)) {
    // Official Solo Rule (Rulebook p.20): started (>0) and below first checkpoint
    const prog = getMissionProgress(mission, playerId || 'p0');
    if (prog <= 0) return false;
    const firstStep = mission.checkpoints?.length ? Math.min(...mission.checkpoints.map(c => c.step)) : 12;
    return prog < firstStep;
  }
  // Official Competitive Rule (Rulebook p.14):
  // Cubes at 0 are NOT on the track. If only 1 cube is on the track, it is highest — NOT lowest.
  const pid = playerId || state.player.id;
  const myProg = getMissionProgress(mission, pid);
  if (myProg <= 0) return false;
  const onTrack = state.players
    .map(pl => ({ id: pl.id, prog: getMissionProgress(mission, pl.id) }))
    .filter(x => x.prog > 0);
  if (onTrack.length <= 1) return false;
  const minProg = Math.min(...onTrack.map(x => x.prog));
  return myProg === minProg;
}

export function isHighestOnMission(mission, state = null, playerId = null) {
  if (!mission) return false;
  if (!state || !isCompetitive(state)) {
    // Official Solo Rule (Rulebook p.20): reached highest mid-track checkpoint
    const prog = getMissionProgress(mission, playerId || 'p0');
    if (prog <= 0) return false;
    const highestCp = mission.checkpoints?.length ? Math.max(...mission.checkpoints.map(c => c.step)) : 12;
    return prog >= highestCp;
  }
  // Official Competitive Rule (Rulebook p.14):
  // First finisher is permanently highest; otherwise max among cubes on track (>0).
  const pid = playerId || state.player.id;
  if (mission.finishOrder?.length > 0) {
    return mission.finishOrder[0] === pid;
  }
  const myProg = getMissionProgress(mission, pid);
  if (myProg <= 0) return false;
  const onTrack = state.players
    .map(pl => getMissionProgress(mission, pl.id))
    .filter(v => v > 0);
  if (onTrack.length === 0) return false;
  return myProg === Math.max(...onTrack);
}

export function canSpendMissionPoints(state, missionIdx, points = 1) {
  if (state.status !== 'playing') return { ok: false, reason: '遊戲已結束' };
  if (state.pendingChoices.length > 0) return { ok: false, reason: '請先完成目前待決選擇' };
  const m = state.missions[missionIdx];
  if (!m) return { ok: false, reason: '無效的任務軌道' };
  const pid = state.player.id;
  const prog = getMissionProgress(m, pid);
  if (isMissionCompletedBy(m, pid) || prog >= 12) return { ok: false, reason: `任務【${m.nameZh}】已完成` };
  if (state.player.missionPoints < points) return { ok: false, reason: `任務點不足（目前 ${state.player.missionPoints}）` };
  return { ok: true, reason: '' };
}

export function spendMissionPoints(state, missionIdx, points = 1) {
  const check = canSpendMissionPoints(state, missionIdx, points);
  if (!check.ok) return { ok: false, reason: check.reason, events: [] };

  const m = state.missions[missionIdx];
  const p = state.player;
  const pid = p.id;
  const prevProgress = getMissionProgress(m, pid);
  const actualSpend = Math.min(points, 12 - prevProgress, p.missionPoints);
  p.missionPoints -= actualSpend;

  // Competitive SENSE reduction (Rulebook p.9): stops advancing on mission track!
  let effectiveAdvance = actualSpend;
  if (isCompetitive(state) && p.senseReductionThisTurn > 0) {
    const blocked = Math.min(effectiveAdvance, p.senseReductionThisTurn);
    effectiveAdvance -= blocked;
    p.senseReductionThisTurn -= blocked;
    addLog(state, `${actorPrefix(state)}受【感官壓制 SENSE】影響，${blocked} 點任務推進遭到阻擋！`, 'allomancy');
  }
  if (effectiveAdvance <= 0) {
    return { ok: true, events: [{ type: 'sense_block' }] };
  }

  const newProgress = prevProgress + effectiveAdvance;
  if (!m.progressByPlayer) m.progressByPlayer = {};
  if (!m.completedByPlayer) m.completedByPlayer = {};
  if (!m.claimedByPlayer) m.claimedByPlayer = {};
  if (!m.firstClaimedBy) m.firstClaimedBy = {};
  if (!m.finishOrder) m.finishOrder = [];
  if (!m.claimedByPlayer[pid]) m.claimedByPlayer[pid] = [];

  m.progressByPlayer[pid] = newProgress;
  if (pid === getHumanPlayer(state).id) m.progress = newProgress;

  const events = [{ type: 'mission_advance', missionId: m.id, progress: newProgress, actorId: pid }];
  addLog(state, `${actorPrefix(state)}推進任務【${m.nameZh}】+${effectiveAdvance}（${newProgress}/12）`, 'mission', { cardId: m.id });

  // Trigger mid-track checkpoints
  for (const cp of m.checkpoints) {
    const alreadyClaimed = isCompetitive(state)
      ? m.claimedByPlayer[pid].includes(cp.step)
      : m.claimedCheckpoints.includes(cp.step);

    if (prevProgress < cp.step && newProgress >= cp.step && !alreadyClaimed) {
      m.claimedByPlayer[pid].push(cp.step);
      if (pid === getHumanPlayer(state).id && !m.claimedCheckpoints.includes(cp.step)) {
        m.claimedCheckpoints.push(cp.step);
      }

      const isFirst = !m.firstClaimedBy[cp.step];
      if (isFirst) m.firstClaimedBy[cp.step] = pid;

      addLog(
        state,
        `${actorPrefix(state)}抵達【${m.nameZh}】第 ${cp.step} 格檢查點！${isFirst ? '（首位抵達，兼得首位獎勵）' : ''}`,
        'mission'
      );
      if (cp.reward?.effect) events.push(...resolveEffects(state, cp.reward.effect, `${m.nameZh}檢查點`).events);
      if (isFirst && cp.firstBonus?.effect) {
        events.push(...resolveEffects(state, cp.firstBonus.effect, `${m.nameZh}首位獎勵`).events);
      }
    }
  }

  // Trigger Mission Completion at 12
  if (newProgress >= 12 && !isMissionCompletedBy(m, pid)) {
    m.completedByPlayer[pid] = true;
    if (pid === getHumanPlayer(state).id) m.completed = true;
    const isFirstTop = m.finishOrder.length === 0;
    m.finishOrder.push(pid);

    addLog(
      state,
      `${actorPrefix(state)}★ 完成任務【${m.nameZh}】！${isCompetitive(state) ? `（第 ${m.finishOrder.length} 順位）` : '統御主敕令回血減少 10 點！'}`,
      'mission',
      { cardId: m.id }
    );
    events.push({ type: 'mission_complete', missionId: m.id, nameZh: m.nameZh, actorId: pid });

    if (m.topReward?.effect) {
      const eff = m.topReward.effect;
      if (eff.permDraw) { p.permDrawBonus += eff.permDraw; addLog(state, `${actorPrefix(state)}獲得永久獎勵：每回合結束額外抽 ${eff.permDraw} 張牌！`, 'mission'); }
      if (eff.permCoins) { p.permCoinsBonus += eff.permCoins; addLog(state, `${actorPrefix(state)}獲得永久獎勵：每回合開始 +${eff.permCoins} 金幣！`, 'mission'); }
      if (eff.permCombat) { p.permCombatBonus += eff.permCombat; addLog(state, `${actorPrefix(state)}獲得永久獎勵：每回合開始 +${eff.permCombat} 傷害！`, 'mission'); }
      if (eff.permBurn) { p.permBurnBonus += eff.permBurn; addLog(state, `${actorPrefix(state)}獲得永久獎勵：每回合燃燒上限 +${eff.permBurn}！`, 'mission'); }
      events.push(...resolveEffects(state, eff, `${m.nameZh}登頂獎勵`).events);
    }
    if (isFirstTop && m.firstTopBonus?.effect) {
      events.push(...resolveEffects(state, m.firstTopBonus.effect, `${m.nameZh}首位登頂`).events);
    }

    // Check Competitive Mission Victory (Rulebook p.17: First player to top all 3 missions wins immediately!)
    checkVictoryOrDefeat(state);
  }

  return { ok: true, events };
}

/* ==================== UNIFIED EFFECT RESOLVER ==================== */

export function resolveEffects(state, eff, sourceName = '') {
  const events = [];
  if (!eff) return { events };
  const p = state.player;
  const isAiActor = !p.isHuman;

  if (eff.coins) { p.coins += eff.coins; events.push({ type: 'gain_coins', amount: eff.coins }); }
  if (eff.combat) { p.combat += eff.combat; events.push({ type: 'gain_combat', amount: eff.combat }); }
  if (eff.mission) { p.missionPoints += eff.mission; events.push({ type: 'gain_mission', amount: eff.mission }); }
  if (eff.heal) {
    const actual = healPlayer(state, eff.heal, p);
    if (actual > 0) events.push({ type: 'heal', amount: actual });
  }
  if (eff.draw) {
    const drawn = drawCards(state, eff.draw, p);
    if (drawn.length) {
      addLog(state, `${actorPrefix(state)}（${sourceName}）抽取 ${drawn.length} 張牌`, 'info');
      events.push({ type: 'draw', count: drawn.length });
    }
  }
  if (eff.train) {
    const tr = advanceTraining(state, eff.train, { isTurnStart: false });
    events.push(...tr.events);
  }
  if (eff.atium) {
    p.atium += eff.atium;
    addLog(state, `${actorPrefix(state)}（${sourceName}）獲得 ${eff.atium} 枚鉵金！`, 'allomancy');
    events.push({ type: 'gain_atium', amount: eff.atium });
  }
  if (eff.boxing) {
    p.boxings += eff.boxing;
    addLog(state, `${actorPrefix(state)}（${sourceName}）獲得 ${eff.boxing} 枚拳幣`, 'market');
  }
  if (eff.setAsideDraw) {
    p.pendingSetAsideDraw += eff.setAsideDraw;
    addLog(state, `${actorPrefix(state)}（${sourceName}）下回合開始將額外抽 ${eff.setAsideDraw} 張牌`, 'info');
  }
  if (eff.refreshAll) {
    refreshAllFlaredMetals(state);
    events.push({ type: 'refresh_all' });
  }
  if (eff.refresh) {
    const flared = getFlaredMetals(state);
    if (flared.length === 1 || (flared.length > 0 && isAiActor)) {
      const cnt = Math.min(eff.refresh, flared.length);
      for (let i = 0; i < cnt; i++) {
        refreshMetalFree(state, flared[i]);
        events.push({ type: 'refresh', metal: flared[i] });
      }
    } else if (flared.length > 1) {
      queueChoice(state, {
        type: 'refresh_metal',
        titleZh: `【${sourceName}】選擇刷新 ${Math.min(eff.refresh, flared.length)} 枚強燃金屬`,
        descZh: '選擇要翻回可用的已強燃金屬指示物。',
        remaining: Math.min(eff.refresh, flared.length),
      });
    }
  }

  // Conditional Tin/Copper mission-track effects
  if (eff.lowestMissionCoins) {
    const lowestCount = state.missions.filter(m => isLowestOnMission(m, state, p.id)).length;
    const bonus = lowestCount * eff.lowestMissionCoins;
    if (bonus > 0) {
      p.coins += bonus;
      addLog(state, `${actorPrefix(state)}（${sourceName}）於 ${lowestCount} 條任務處於低進度，額外獲得 ${bonus} 金幣`, 'allomancy');
    }
  }
  if (eff.drawIfLowestMission) {
    if (state.missions.some(m => isLowestOnMission(m, state, p.id))) {
      const drawn = drawCards(state, 1, p);
      if (drawn.length) addLog(state, `${actorPrefix(state)}（${sourceName}）符合低進度條件，抽 1 張牌`, 'info');
    }
  }
  if (eff.moveLowestMissions) {
    const lowestIdx = state.missions.map((m, idx) => (isLowestOnMission(m, state, p.id) ? idx : -1)).filter(i => i >= 0);
    if (lowestIdx.length > 0) {
      for (const idx of lowestIdx) {
        p.missionPoints += eff.moveLowestMissions;
        spendMissionPoints(state, idx, eff.moveLowestMissions);
      }
    } else {
      p.missionPoints += 2;
      addLog(state, `${actorPrefix(state)}（${sourceName}）目前無處於最低段任務，改獲得 2 任務點`, 'mission');
    }
  }
  if (eff.drawHighestMission) {
    const highCount = Math.max(1, state.missions.filter(m => isHighestOnMission(m, state, p.id)).length);
    const drawn = drawCards(state, highCount, p);
    if (drawn.length) addLog(state, `${actorPrefix(state)}（${sourceName}）依任務高進度抽 ${drawn.length} 張牌`, 'info');
  }
  if (eff.drawPerCompletedMission) {
    const done = state.missions.filter(m => isMissionCompletedBy(m, p.id)).length;
    if (done > 0) {
      const drawn = drawCards(state, done * eff.drawPerCompletedMission, p);
      if (drawn.length) addLog(state, `${actorPrefix(state)}（${sourceName}）已完成 ${done} 條任務，額外抽 ${drawn.length} 張牌`, 'info');
    }
  }

  // Immediate snapshot conversions (Official FAQ!)
  if (eff.convertCombatToMission && p.combat > 0) {
    const amt = p.combat;
    p.combat = 0;
    p.missionPoints += amt;
    addLog(state, `${actorPrefix(state)}（${sourceName}）將目前 ${amt} 點傷害立即轉換為 ${amt} 任務點！`, 'allomancy');
  }
  if (eff.convertMissionToCombat && p.missionPoints > 0) {
    const amt = p.missionPoints;
    p.missionPoints = 0;
    p.combat += amt;
    addLog(state, `${actorPrefix(state)}（${sourceName}）將目前 ${amt} 任務點立即轉換為 ${amt} 點傷害！`, 'allomancy');
  }

  if (eff.buyEliminated) {
    state.market.canBuyEliminatedThisTurn = true;
    addLog(state, `${actorPrefix(state)}（${sourceName}）本回合可從移除堆購買卡牌！`, 'market');
  }

  // Shield break (Solo) / Kill opponent Allies (Competitive) — Official Rulebook p.9 & FAQ!
  if (eff.breakAllShields) {
    if (isCompetitive(state)) {
      let killed = 0;
      for (const opp of getOpponents(state)) {
        while (opp.allies.length > 0) {
          const dead = opp.allies.pop();
          opp.discard.push(dead);
          killed += 1;
        }
      }
      if (killed > 0) {
        addLog(state, `${actorPrefix(state)}【${sourceName}】席捲戰場：擊敗全體對手共 ${killed} 位盟友！`, 'combat');
        events.push({ type: 'shield_shatter_all' });
      }
    } else {
      const advs = state.lordRuler.adversaries;
      if (advs.length > 0) {
        while (advs.length > 0) {
          const defeated = advs.shift();
          defeated.brokenShields = defeated.shields.map(() => true);
          state.lordRuler.discard.push(defeated);
          addLog(state, `【${sourceName}】狂暴席捲：擊破【${defeated.nameZh}】所有護盾並將其消滅！`, 'combat');
        }
        events.push({ type: 'shield_shatter_all' });
      }
    }
  }

  if (eff.breakShield) {
    if (isCompetitive(state)) {
      const oppAllies = [];
      getOpponents(state).forEach(opp => {
        opp.allies.forEach(a => oppAllies.push({ opp, ally: a }));
      });
      if (oppAllies.length === 1 || (oppAllies.length > 0 && isAiActor)) {
        oppAllies.sort((a, b) => (b.ally.cost || 0) - (a.ally.cost || 0));
        const { opp, ally } = oppAllies[0];
        const idx = opp.allies.findIndex(x => x.uid === ally.uid);
        if (idx >= 0) {
          opp.allies.splice(idx, 1);
          opp.discard.push(ally);
          addLog(state, `${actorPrefix(state)}（${sourceName}）直接擊敗【${opp.nameZh}】的盟友【${ally.nameZh}】！`, 'combat');
          events.push({ type: 'shield_shatter' });
        }
      } else if (oppAllies.length > 1) {
        queueChoice(state, {
          type: 'kill_opp_ally',
          titleZh: `【${sourceName}】選擇直接擊敗 1 位對手盟友`,
          descZh: '所選對手盟友將立即退回其棄牌堆。',
          sourceName,
        });
      }
    } else {
      const advs = state.lordRuler.adversaries;
      if (advs.length === 1) {
        destroyOneShieldOnAdversary(state, advs[0].uid, sourceName);
        events.push({ type: 'shield_shatter' });
      } else if (advs.length > 1) {
        queueChoice(state, {
          type: 'break_shield',
          titleZh: `【${sourceName}】選擇擊破 1 面護盾的爪牙`,
          descZh: '將移除所選爪牙最左側尚未擊破的 1 面護盾。',
          sourceName,
        });
      } else if (sourceName.includes('駐軍')) {
        p.combat += 3;
        addLog(state, '場上無爪牙，改獲得 3 點傷害', 'combat');
      }
    }
  }

  // Interactive Keyword Prompts (auto-resolved cleanly when AI is active player!)
  if (eff.push) {
    const avail = state.market.row.map((c, i) => ({ c, i })).filter(x => x.c);
    if (avail.length > 0) {
      if (isAiActor) {
        // AI pushes highest-cost card it can't buy or Atium threat
        const pick = avail.sort((a, b) => (b.c.cost || 0) - (a.c.cost || 0))[0];
        state.market.eliminated.push(pick.c);
        refillMarketSlot(state, pick.i);
        addLog(state, `${actorPrefix(state)}【推擊 PUSH】從市場移除【${pick.c.nameZh}】`, 'market', { cardId: pick.c.defId || pick.c.id });
        events.push({ type: 'push', cardName: pick.c.nameZh });
      } else {
        queueChoice(state, {
          type: 'push_market',
          titleZh: `【推擊 PUSH ${eff.push}】選擇要從市場移除的卡牌`,
          descZh: '移除後會立即從市場牌庫補上新卡（可選跳過）。',
          remaining: eff.push,
          sourceName,
        });
      }
    }
  }

  if (eff.pull && p.discard.length > 0) {
    if (isAiActor) {
      for (let k = 0; k < Math.min(eff.pull, p.discard.length); k++) {
        let bestIdx = 0;
        for (let i = 1; i < p.discard.length; i++) {
          if ((p.discard[i].cost || 0) > (p.discard[bestIdx].cost || 0)) bestIdx = i;
        }
        const [pulled] = p.discard.splice(bestIdx, 1);
        p.deck.unshift(pulled);
        addLog(state, `${actorPrefix(state)}【拉引 PULL】將棄牌堆【${pulled.nameZh}】置回牌庫頂`, 'allomancy');
      }
    } else {
      queueChoice(state, {
        type: 'pull_discard',
        titleZh: `【拉引 PULL ${eff.pull}】從棄牌堆置回牌庫頂`,
        descZh: `選擇至多 ${eff.pull} 張棄牌堆卡牌放到你的牌庫頂端。`,
        remaining: eff.pull,
        sourceName,
      });
    }
  }

  if (eff.soothe) {
    if (isAiActor) {
      // AI smartly eliminates Funding cards from discard or hand to thin deck!
      let left = eff.soothe;
      for (const zone of ['discard', 'hand']) {
        while (left > 0) {
          const idx = p[zone].findIndex(c => c.type === 'funding');
          if (idx < 0) break;
          const [elim] = p[zone].splice(idx, 1);
          state.market.eliminated.push(elim);
          addLog(state, `${actorPrefix(state)}【撫慰 SOOTHE】精簡移除【${elim.nameZh}】`, 'allomancy');
          left -= 1;
        }
      }
    } else {
      queueChoice(state, {
        type: 'soothe_eliminate',
        titleZh: `【撫慰 SOOTHE ${eff.soothe}】可選移除卡牌（非強制）`,
        descZh: `依官方 FAQ，可選擇從手牌、場上或棄牌堆移除至多 ${eff.soothe} 張牌，或直接跳過。`,
        remaining: eff.soothe,
        sourceName,
      });
    }
  }

  if (eff.seek) {
    const valid = state.market.row.map((c, i) => ({ c, i })).filter(x => x.c && x.c.type === 'action' && (x.c.cost || 0) <= eff.seek);
    if (valid.length > 0) {
      if (isAiActor) {
        valid.sort((a, b) => (b.c.cost || 0) - (a.c.cost || 0));
        const pick = valid[0].c;
        addLog(state, `${actorPrefix(state)}【探測 SEEK】借用市場【${pick.nameZh}】主能力！`, 'allomancy', { cardId: pick.defId || pick.id });
        const topEff = pick.primary?.choice ? pick.primary.choice[0].effects : pick.primary?.effects;
        if (topEff) events.push(...resolveEffects(state, topEff, `探測 ${pick.nameZh}`).events);
      } else {
        queueChoice(state, {
          type: 'seek_market',
          titleZh: `【探測 SEEK ${eff.seek}】借用市場行動牌效果`,
          descZh: `選擇市場中 1 張費用 ≤ ${eff.seek} 的行動牌（不可選盟友），免費結算其上方主效果。`,
          maxCost: eff.seek,
          sourceName,
        });
      }
    } else {
      addLog(state, `${actorPrefix(state)}（${sourceName}）市場目前沒有費用 ≤ ${eff.seek} 的行動牌可供探測`, 'info');
    }
  }

  if (eff.riot) {
    const eligible = p.allies.filter(a => a.burning && !a.riotedThisTurn);
    if (eligible.length > 0) {
      if (isAiActor) {
        eligible.sort((a, b) => (b.cost || 0) - (a.cost || 0));
        const r = activateAlly(state, eligible[0].uid, { isRiot: true });
        events.push(...r.events);
      } else {
        queueChoice(state, {
          type: 'riot_ally',
          titleZh: `【煽動 RIOT】免燃燒金屬啟動盟友`,
          descZh: '依官方 FAQ，可免費啟動 1 位本回合尚未被煽動過的盟友（包含鉵金盟友）。',
          sourceName,
        });
      }
    }
  }

  if (eff.gainEliminated && state.market.eliminated.length > 0) {
    if (isAiActor) {
      let bestIdx = 0;
      for (let i = 1; i < state.market.eliminated.length; i++) {
        if ((state.market.eliminated[i].cost || 0) > (state.market.eliminated[bestIdx].cost || 0)) bestIdx = i;
      }
      const [gained] = state.market.eliminated.splice(bestIdx, 1);
      p.discard.push(gained);
      addLog(state, `${actorPrefix(state)}（${sourceName}）從移除堆獲得【${gained.nameZh}】`, 'market');
    } else {
      queueChoice(state, {
        type: 'gain_eliminated',
        titleZh: `【${sourceName}】從移除堆免費獲得 1 張牌`,
        descZh: '所選卡牌將加入你的棄牌堆。',
        sourceName,
      });
    }
  }

  if (eff.gainMarketMaxCost) {
    const valid = state.market.row.map((c, i) => ({ c, i })).filter(x => x.c && (x.c.cost || 0) <= eff.gainMarketMaxCost);
    if (valid.length > 0) {
      if (isAiActor) {
        valid.sort((a, b) => (b.c.cost || 0) - (a.c.cost || 0));
        const pick = valid[0];
        p.discard.push(pick.c);
        refillMarketSlot(state, pick.i);
        addLog(state, `${actorPrefix(state)}（${sourceName}）免費獲得市場【${pick.c.nameZh}】`, 'market');
      } else {
        queueChoice(state, {
          type: 'gain_market_free',
          titleZh: `【${sourceName}】免費獲得市場卡牌（費用 ≤ ${eff.gainMarketMaxCost}）`,
          descZh: '所選卡牌將加入你的棄牌堆並立即補牌。',
          maxCost: eff.gainMarketMaxCost,
          sourceName,
        });
      }
    }
  }

  if (eff.playEliminatedTop) {
    const valid = state.market.eliminated.filter(c => c && c.type === 'action' && c.primary?.effects);
    if (valid.length > 0) {
      if (isAiActor) {
        const pick = valid[0];
        events.push(...resolveEffects(state, pick.primary.effects, pick.nameZh).events);
      } else {
        queueChoice(state, {
          type: 'play_eliminated_top',
          titleZh: `【${sourceName}】結算移除堆行動牌上方效果`,
          descZh: '免費結算移除堆中任 1 張行動牌的主能力。',
          sourceName,
        });
      }
    }
  }

  // Confrontation 4 Atium Instant Win!
  if (eff.instantWin) {
    state.winnerId = p.id;
    state.winRoute = 'confrontation';
    state.status = p.isHuman ? 'victory' : 'defeat';
    state.phase = 'gameover';
    state.endReason = `${p.isHuman ? '你' : p.nameZh}於【最終對決 Confrontation】投入 4 枚鉵金，直接奪得最終勝利！`;
    addLog(state, `★★★ 遊戲結束！${state.endReason}`, 'system');
    events.push({ type: state.status });
  }

  return { events };
}

export function queueChoice(state, choice) {
  state.pendingChoices.push({
    id: `ch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    ...choice,
  });
  state.phase = 'choice';
}

/* ==================== PAYMENT OPTIONS & PLAYING CARDS ==================== */

export function getPaymentOptionsForMetal(state, neededMetal, excludeCardUid = null) {
  const opts = [];
  if (!neededMetal || neededMetal === 'neutral') return opts;

  if (neededMetal === 'atium') {
    if (canBurnAtiumToken(state).ok) {
      opts.push({ kind: 'burn_atium', asMetal: 'atium', labelZh: '燃燒 1 枚鉵金指示物' });
    }
  } else {
    if (canBurnToken(state, neededMetal).ok) {
      opts.push({ kind: 'burn_token', metal: neededMetal, labelZh: `燃燒【${METALS[neededMetal].zh}】指示物` });
    }
    if (canFlareToken(state, neededMetal).ok) {
      opts.push({ kind: 'flare_token', metal: neededMetal, labelZh: `強燃【${METALS[neededMetal].zh}】指示物（翻面）` });
    }
    if (canBurnAtiumToken(state).ok) {
      opts.push({ kind: 'burn_atium', asMetal: neededMetal, labelZh: `以【鉵金】代替【${METALS[neededMetal].zh}】` });
    }
  }

  for (const c of state.player.hand) {
    if (c.uid === excludeCardUid) continue;
    const pair = getCardMetalPairing(c);
    if (pair.includes(neededMetal)) {
      opts.push({
        kind: 'card_as_metal',
        cardUid: c.uid,
        cardName: c.nameZh,
        metal: neededMetal,
        hasSavant: !!c.savant,
        labelZh: `橫置手牌【${c.nameZh}】作【${METALS[neededMetal].zh}】${c.savant ? '（觸發專家！）' : ''}`,
      });
    }
  }
  return opts;
}

function executeMetalPayment(state, payment, contextLabel) {
  const events = [];
  if (payment.kind === 'burn_token') {
    const r = burnToken(state, payment.metal, { contextLabel });
    if (!r.ok) return r;
    events.push(...r.events);
  } else if (payment.kind === 'flare_token') {
    const r = flareToken(state, payment.metal, { contextLabel });
    if (!r.ok) return r;
    events.push(...r.events);
  } else if (payment.kind === 'burn_atium') {
    const r = burnAtiumToken(state, payment.asMetal || 'atium', { contextLabel });
    if (!r.ok) return r;
    events.push(...r.events);
  } else if (payment.kind === 'card_as_metal') {
    const r = useCardAsMetal(state, payment.cardUid, payment.metal, { contextLabel });
    if (!r.ok) return r;
    events.push(...r.events);
    if (r.savantEffects) {
      events.push(...resolveEffects(state, r.savantEffects, `${r.card.nameZh} 專家`).events);
    }
  } else {
    return { ok: false, reason: '無效的金屬支付方式', events: [] };
  }
  return { ok: true, events };
}

export function playCardFromHand(state, cardUid, payment = null) {
  if (state.status !== 'playing') return { ok: false, reason: '遊戲已結束', events: [] };
  if (state.pendingChoices.length > 0) return { ok: false, reason: '請先完成待決選擇', events: [] };

  const idx = state.player.hand.findIndex(c => c.uid === cardUid);
  if (idx < 0) return { ok: false, reason: '該卡牌不在手牌中', events: [] };
  const card = state.player.hand[idx];
  const events = [];

  if (card.type === 'funding') {
    state.player.hand.splice(idx, 1);
    state.player.inPlay.push(card);
    addLog(state, `${actorPrefix(state)}打出【${card.nameZh}】，獲得 ${card.coins || 1} 金幣`, 'market', { cardId: card.defId || card.id });
    events.push(...resolveEffects(state, { coins: card.coins || 1 }, card.nameZh).events);
    return { ok: true, events };
  }

  if (card.type === 'ally') {
    state.player.hand.splice(idx, 1);
    const allyRuntime = {
      ...card,
      usedPrimaryThisTurn: false,
      usedSecondaryThisTurn: false,
      riotedThisTurn: false,
    };
    state.player.allies.push(allyRuntime);
    addLog(state, `${actorPrefix(state)}部署盟友【${card.nameZh}】（防禦 ${card.defense}）至場上！`, 'info', { cardId: card.defId || card.id });
    events.push({ type: 'deploy_ally', cardName: card.nameZh, metal: card.metal });
    return { ok: true, events };
  }

  const neededMetal = card.primary?.metal;
  if (!payment) {
    const opts = getPaymentOptionsForMetal(state, neededMetal, card.uid);
    if (opts.length === 0) {
      return {
        ok: false,
        reason: `無法啟動【${card.nameZh}】：缺少可用之【${METALS[neededMetal]?.zh || neededMetal}】來源（可強燃或以配對牌充當）`,
        events: [],
      };
    }
    return { ok: false, reason: '請選擇支付金屬方式', needsPayment: true, options: opts, events: [] };
  }

  if (payment.kind === 'card_as_metal' && payment.cardUid === card.uid) {
    return { ok: false, reason: '卡牌不可作為自身啟動的金屬來源', events: [] };
  }

  const payRes = executeMetalPayment(state, payment, card.nameZh);
  if (!payRes.ok) return payRes;
  events.push(...payRes.events);

  const realIdx = state.player.hand.findIndex(c => c.uid === cardUid);
  const [played] = state.player.hand.splice(realIdx, 1);
  played.primaryActivated = true;
  played.secondaryActivated = false;
  played.secondaryMetalsPaid = 0;
  state.player.inPlay.push(played);

  addLog(state, `${actorPrefix(state)}發動【${played.nameZh}】主能力`, 'allomancy', { cardId: played.defId || played.id });

  if (played.primary?.choice) {
    if (!state.player.isHuman) {
      // AI picks best choice (usually combat/first option or train early)
      const pick = state.player.trainingStep < 9 && played.primary.choice[1]?.effects?.train
        ? played.primary.choice[1]
        : played.primary.choice[0];
      events.push(...resolveEffects(state, pick.effects, played.nameZh).events);
    } else {
      queueChoice(state, {
        type: 'card_effect_choice',
        titleZh: `【${played.nameZh}】選擇發動效果`,
        descZh: '此牌效果為二選一，請選擇欲結算項目。',
        sourceName: played.nameZh,
        choices: played.primary.choice,
      });
    }
  } else if (played.primary?.effects) {
    events.push(...resolveEffects(state, played.primary.effects, played.nameZh).events);
  }

  return { ok: true, events };
}

export function paySecondaryMetalOnCard(state, cardUid, payment) {
  if (state.status !== 'playing') return { ok: false, reason: '遊戲已結束', events: [] };
  if (state.pendingChoices.length > 0) return { ok: false, reason: '請先完成待決選擇', events: [] };

  const card = state.player.inPlay.find(c => c.uid === cardUid);
  if (!card) return { ok: false, reason: '此牌尚未打出至場上', events: [] };
  if (!card.primaryActivated) return { ok: false, reason: '依官方規則，須先啟動上方主能力才可啟動次級能力', events: [] };
  if (!card.secondary) return { ok: false, reason: '此牌沒有次級金屬連鎖能力', events: [] };
  if (card.secondaryActivated) return { ok: false, reason: '此牌次級能力本回合已啟動', events: [] };

  const neededMetal = card.secondary.metal;
  const neededCount = card.secondary.count || 1;
  if (!payment) {
    const opts = getPaymentOptionsForMetal(state, neededMetal);
    if (opts.length === 0) {
      return { ok: false, reason: `缺少可用之【${METALS[neededMetal]?.zh}】以推進次級連鎖`, events: [] };
    }
    return { ok: false, reason: '請選擇支付金屬', needsPayment: true, options: opts, events: [] };
  }

  const payRes = executeMetalPayment(state, payment, `${card.nameZh} 次級能力`);
  if (!payRes.ok) return payRes;

  const events = [...payRes.events];
  card.secondaryMetalsPaid = (card.secondaryMetalsPaid || 0) + 1;

  if (card.secondaryMetalsPaid >= neededCount) {
    card.secondaryActivated = true;
    addLog(state, `${actorPrefix(state)}⚡ 解鎖【${card.nameZh}】次級連鎖能力！`, 'allomancy', { cardId: card.defId || card.id });
    events.push(...resolveEffects(state, card.secondary.effects, `${card.nameZh} 次級`).events);
  } else {
    addLog(state, `${actorPrefix(state)}【${card.nameZh}】次級充能進度 ${card.secondaryMetalsPaid}/${neededCount}`, 'allomancy');
  }
  return { ok: true, events };
}

/**
 * Use a card sideways as metal (exposes Savant resolution directly inside rules engine!)
 */
export function playCardSidewaysAsMetal(state, cardUid, targetMetal) {
  const r = useCardAsMetal(state, cardUid, targetMetal);
  if (!r.ok) return r;
  const events = [...r.events];
  if (r.savantEffects) {
    events.push(...resolveEffects(state, r.savantEffects, `${r.card.nameZh} 專家`).events);
  }
  return { ok: true, events };
}

/**
 * Play Tin Off-Turn SENSE card against a specific opponent in Competitive Mode (Rulebook p.9, p.15)
 */
export function playOffTurnSense(state, defenderIdx, cardUid, targetPlayerIdx) {
  if (!isCompetitive(state)) {
    return { ok: false, reason: '官方規則 p.20：感官壓制（SENSE）在單人模式對統御主無效', events: [] };
  }
  const defender = state.players[defenderIdx];
  const target = state.players[targetPlayerIdx];
  if (!defender || !target || defender.eliminated || target.eliminated) {
    return { ok: false, reason: '無效的目標玩家', events: [] };
  }
  const idx = defender.hand.findIndex(c => c.uid === cardUid && c.offTurn?.sense > 0);
  if (idx < 0) return { ok: false, reason: '手牌中找不到可用的感官壓制牌', events: [] };
  const [card] = defender.hand.splice(idx, 1);
  defender.discard.push(card);
  const val = card.offTurn.sense;
  target.senseReductionThisTurn = (target.senseReductionThisTurn || 0) + val;
  addLog(state, `【${defender.nameZh}】打出回合外【感官壓制 SENSE ${val}】（${card.nameZh}），阻擋【${target.nameZh}】本回合 ${val} 點任務推進！`, 'allomancy');
  return { ok: true, events: [{ type: 'burn', metal: 'tin' }] };
}

/* ==================== CHARACTER ABILITIES & ALLIES ==================== */

export function canActivateCharacterTier(state, tier) {
  if (state.status !== 'playing') return { ok: false, reason: '遊戲已結束' };
  if (state.pendingChoices.length > 0) return { ok: false, reason: '請先完成待決選擇' };
  const p = state.player;
  const ch = getCharacterById(p.characterId);
  if (!p.unlockedTiers[tier]) return { ok: false, reason: `訓練軌尚未解鎖角色 ${['', 'I', 'II', 'III'][tier]} 階能力` };

  if (tier === 1) {
    if (p.tier1UsedThisTurn) return { ok: false, reason: '角色 I 階能力本回合已啟動' };
    if (!isBurningMetal(state, ch.tier1.metal)) {
      return { ok: false, reason: `須正在燃燒【${METALS[ch.tier1.metal].zh}】方可啟動 I 階能力` };
    }
    return { ok: true, reason: '' };
  }
  if (tier === 3) {
    if (p.tier3UsedThisTurn) return { ok: false, reason: '角色 III 階能力本回合已啟動' };
    if (!isBurningMetal(state, 'atium')) {
      return { ok: false, reason: '須正在燃燒【鉵金】方可啟動 III 階能力' };
    }
    return { ok: true, reason: '' };
  }
  return { ok: false, reason: 'II 階能力於購買市場行動牌時選擇發動' };
}

export function activateCharacterTier(state, tier) {
  const check = canActivateCharacterTier(state, tier);
  if (!check.ok) return { ok: false, reason: check.reason, events: [] };
  const p = state.player;
  const ch = getCharacterById(p.characterId);

  if (tier === 1) {
    p.tier1UsedThisTurn = true;
    addLog(state, `${actorPrefix(state)}發動【${ch.nameZh}】I 階專屬能力：${ch.tier1.summaryZh}`, 'allomancy');
    return { ok: true, events: [{ type: 'char_ability', tier: 1, metal: ch.metal }, ...resolveEffects(state, ch.tier1.effects, `${ch.nameZh} I階`).events] };
  }
  if (tier === 3) {
    p.tier3UsedThisTurn = true;
    addLog(state, `${actorPrefix(state)}發動【${ch.nameZh}】III 階鉵金能力：${ch.tier3.summaryZh}`, 'allomancy');
    return { ok: true, events: [{ type: 'char_ability', tier: 3, metal: 'atium' }, ...resolveEffects(state, ch.tier3.effects, `${ch.nameZh} III階`).events] };
  }
  return { ok: false, reason: '無效階層', events: [] };
}

export function canActivateAlly(state, allyUid, { isSecondary = false } = {}) {
  if (state.status !== 'playing') return { ok: false, reason: '遊戲已結束' };
  if (state.pendingChoices.length > 0) return { ok: false, reason: '請先完成待決選擇' };
  const ally = state.player.allies.find(a => a.uid === allyUid);
  if (!ally) return { ok: false, reason: '盟友不在場上' };

  if (isSecondary) {
    if (!ally.secondaryBurning) return { ok: false, reason: '此盟友沒有次級燃燒能力' };
    if (ally.usedSecondaryThisTurn) return { ok: false, reason: '此盟友次級能力本回合已啟動' };
    const m = ally.secondaryBurning.metal;
    const cnt = ally.secondaryBurning.count || 2;
    if (!isBurningMetal(state, m, cnt)) {
      return { ok: false, reason: `須本回合累計燃燒至少 ${cnt} 枚【${METALS[m].zh}】` };
    }
    return { ok: true, reason: '', ally };
  }

  if (!ally.burning) return { ok: false, reason: '此盟友為純常駐守護效果' };
  if (ally.usedPrimaryThisTurn) return { ok: false, reason: `【${ally.nameZh}】本回合已啟動（需煽動 RIOT 才可再啟動 1 次）` };
  if (ally.burning.freeActivate) return { ok: true, reason: '', ally };
  const m = ally.burning.metal;
  if (!isBurningMetal(state, m, 1)) {
    return { ok: false, reason: `須正在燃燒【${METALS[m].zh}】方可啟動【${ally.nameZh}】` };
  }
  return { ok: true, reason: '', ally };
}

export function activateAlly(state, allyUid, { isSecondary = false, isRiot = false } = {}) {
  const ally = state.player.allies.find(a => a.uid === allyUid);
  if (!ally) return { ok: false, reason: '盟友不在場上', events: [] };

  if (isRiot) {
    if (!ally.burning) return { ok: false, reason: '此盟友沒有可煽動的主動效果', events: [] };
    if (ally.riotedThisTurn) return { ok: false, reason: '此盟友本回合已被煽動過', events: [] };
    ally.riotedThisTurn = true;
    addLog(state, `${actorPrefix(state)}【煽動 RIOT】免燃燒金屬啟動盟友【${ally.nameZh}】！`, 'allomancy', { cardId: ally.defId || ally.id });
    const res = resolveEffects(state, ally.burning.effects, `煽動 ${ally.nameZh}`);
    return { ok: true, events: [{ type: 'ally_activate', metal: 'zinc' }, ...res.events] };
  }

  const check = canActivateAlly(state, allyUid, { isSecondary });
  if (!check.ok) return { ok: false, reason: check.reason, events: [] };

  if (isSecondary) {
    ally.usedSecondaryThisTurn = true;
    addLog(state, `${actorPrefix(state)}啟動盟友【${ally.nameZh}】進階燃燒能力`, 'allomancy', { cardId: ally.defId || ally.id });
    const res = resolveEffects(state, ally.secondaryBurning.effects, `${ally.nameZh} 進階`);
    return { ok: true, events: [{ type: 'ally_activate', metal: ally.metal }, ...res.events] };
  }

  ally.usedPrimaryThisTurn = true;
  addLog(state, `${actorPrefix(state)}啟動盟友【${ally.nameZh}】能力`, 'allomancy', { cardId: ally.defId || ally.id });
  const res = resolveEffects(state, ally.burning.effects, ally.nameZh);
  return { ok: true, events: [{ type: 'ally_activate', metal: ally.metal }, ...res.events] };
}

/* ==================== MARKET PURCHASE & BOXINGS ==================== */

export function canBuyMarketCard(state, slotIdx, { useTier2Eliminate = false } = {}) {
  if (state.status !== 'playing') return { ok: false, reason: '遊戲已結束' };
  if (state.pendingChoices.length > 0) return { ok: false, reason: '請先完成待決選擇' };
  const card = state.market.row[slotIdx];
  if (!card) return { ok: false, reason: '此市場格目前無卡牌' };
  const cost = getMarketCardCost(state, card);
  if (state.player.coins < cost) {
    return { ok: false, reason: `金幣不足（需要 ${cost}，目前 ${state.player.coins}）` };
  }
  if (useTier2Eliminate) {
    if (!state.player.unlockedTiers[2]) return { ok: false, reason: '尚未解鎖角色 II 階能力' };
    if (state.player.tier2UsedThisTurn) return { ok: false, reason: '角色 II 階能力本回合已使用' };
    if (card.type !== 'action') return { ok: false, reason: '依官方規則，角色 II 階能力僅適用市場行動牌（不可選盟友）' };
  }
  return { ok: true, reason: '', card, cost };
}

export function buyMarketCard(state, slotIdx, { useTier2Eliminate = false } = {}) {
  const check = canBuyMarketCard(state, slotIdx, { useTier2Eliminate });
  if (!check.ok) return { ok: false, reason: check.reason, events: [] };

  const { card, cost } = check;
  state.player.coins -= cost;
  const events = [{ type: 'buy_card', cost, cardName: card.nameZh }];

  if (useTier2Eliminate) {
    state.player.tier2UsedThisTurn = true;
    state.market.eliminated.push(card);
    refillMarketSlot(state, slotIdx);
    addLog(state, `${actorPrefix(state)}【角色 II 階】花費 ${cost} 金幣購買並移除【${card.nameZh}】，免費結算上方效果！`, 'market', { cardId: card.defId || card.id });
    if (card.primary?.choice) {
      if (!state.player.isHuman) {
        events.push(...resolveEffects(state, card.primary.choice[0].effects, `II階 ${card.nameZh}`).events);
      } else {
        queueChoice(state, {
          type: 'card_effect_choice',
          titleZh: `【II 階：${card.nameZh}】選擇發動效果`,
          descZh: '請選擇欲結算項目。',
          sourceName: card.nameZh,
          choices: card.primary.choice,
        });
      }
    } else if (card.primary?.effects) {
      events.push(...resolveEffects(state, card.primary.effects, `II階 ${card.nameZh}`).events);
    }
  } else {
    state.player.discard.push(card);
    refillMarketSlot(state, slotIdx);
    addLog(state, `${actorPrefix(state)}花費 ${cost} 金幣購買【${card.nameZh}】（加入棄牌堆）`, 'market', { cardId: card.defId || card.id });
  }

  return { ok: true, events };
}

export function buyEliminatedCard(state, cardUid) {
  if (state.status !== 'playing') return { ok: false, reason: '遊戲已結束', events: [] };
  if (!state.market.canBuyEliminatedThisTurn) return { ok: false, reason: '本回合尚未啟用購買移除堆卡牌權限', events: [] };
  const idx = state.market.eliminated.findIndex(c => c.uid === cardUid);
  if (idx < 0) return { ok: false, reason: '移除堆中找不到該卡牌', events: [] };
  const card = state.market.eliminated[idx];
  const cost = getMarketCardCost(state, card);
  if (state.player.coins < cost) return { ok: false, reason: `金幣不足（需要 ${cost}）`, events: [] };

  state.player.coins -= cost;
  state.market.eliminated.splice(idx, 1);
  state.player.discard.push(card);
  state.market.canBuyEliminatedThisTurn = false;
  addLog(state, `${actorPrefix(state)}花費 ${cost} 金幣從移除堆購回【${card.nameZh}】`, 'market', { cardId: card.defId || card.id });
  return { ok: true, events: [{ type: 'buy_card', cost, cardName: card.nameZh }] };
}

export function buyBoxing(state) {
  if (state.status !== 'playing') return { ok: false, reason: '遊戲已結束', events: [] };
  if (state.pendingChoices.length > 0) return { ok: false, reason: '請先完成待決選擇', events: [] };
  if (state.player.coins < 2) return { ok: false, reason: '購買拳幣需要 2 金幣', events: [] };
  state.player.coins -= 2;
  state.player.boxings += 1;
  addLog(state, `${actorPrefix(state)}花費 2 金幣購買 1 枚拳幣（目前持有 ${state.player.boxings} 枚）`, 'market');
  return { ok: true, events: [{ type: 'buy_boxing' }] };
}

export function spendBoxing(state) {
  if (state.status !== 'playing') return { ok: false, reason: '遊戲已結束', events: [] };
  if (state.pendingChoices.length > 0) return { ok: false, reason: '請先完成待決選擇', events: [] };
  if (state.player.boxings <= 0) return { ok: false, reason: '沒有可用的拳幣', events: [] };
  state.player.boxings -= 1;
  state.player.coins += 1;
  addLog(state, `${actorPrefix(state)}消耗 1 枚拳幣，獲得 1 金幣（剩餘拳幣 ${state.player.boxings}）`, 'market');
  return { ok: true, events: [{ type: 'gain_coins', amount: 1 }] };
}

/* ==================== SOLO COMBAT: ADVERSARY SHIELDS & LORD RULER ==================== */

export function getShieldValue(shieldStr, dominanceValue) {
  if (shieldStr === 'X') return Math.max(1, dominanceValue);
  return Number(shieldStr) || 1;
}

export function getNextShieldIndex(adv) {
  return (adv.brokenShields || []).findIndex(b => !b);
}

export function destroyOneShieldOnAdversary(state, advUid, sourceLabel = '效果') {
  const idx = state.lordRuler.adversaries.findIndex(a => a.uid === advUid);
  if (idx < 0) return false;
  const adv = state.lordRuler.adversaries[idx];
  const shieldIdx = getNextShieldIndex(adv);
  if (shieldIdx < 0) return false;
  adv.brokenShields[shieldIdx] = true;
  addLog(state, `（${sourceLabel}）擊破【${adv.nameZh}】第 ${shieldIdx + 1} 面護盾！`, 'combat');

  if (adv.brokenShields.every(Boolean)) {
    state.lordRuler.adversaries.splice(idx, 1);
    state.lordRuler.discard.push(adv);
    addLog(state, `⚔ 消滅統御主爪牙【${adv.nameZh}·${adv.subtitleZh}】！`, 'combat');
  }
  return true;
}

export function canAttackAdversaryShield(state, advUid) {
  if (state.status !== 'playing') return { ok: false, reason: '遊戲已結束' };
  if (state.pendingChoices.length > 0) return { ok: false, reason: '請先完成待決選擇' };
  if (!state.lordRuler) return { ok: false, reason: '非單人統御主模式' };
  const adv = state.lordRuler.adversaries.find(a => a.uid === advUid);
  if (!adv) return { ok: false, reason: '找不到該爪牙' };
  const sIdx = getNextShieldIndex(adv);
  if (sIdx < 0) return { ok: false, reason: '該爪牙護盾已全破' };
  const needed = getShieldValue(adv.shields[sIdx], state.lordRuler.dominanceValue);
  if (state.player.combat < needed) {
    return { ok: false, reason: `傷害不足（擊破下一面護盾需 ${needed} 傷害，目前 ${state.player.combat}）` };
  }
  return { ok: true, reason: '', adv, sIdx, needed };
}

export function attackAdversaryShield(state, advUid) {
  const check = canAttackAdversaryShield(state, advUid);
  if (!check.ok) return { ok: false, reason: check.reason, events: [] };

  state.player.combat -= check.needed;
  destroyOneShieldOnAdversary(state, advUid, `花費 ${check.needed} 傷害`);
  return { ok: true, events: [{ type: 'shield_shatter', amount: check.needed }] };
}

export function canAttackLordRuler(state) {
  if (state.status !== 'playing') return { ok: false, reason: '遊戲已結束' };
  if (state.pendingChoices.length > 0) return { ok: false, reason: '請先完成待決選擇' };
  if (!state.lordRuler) return { ok: false, reason: '目前為競爭模式' };
  if (state.player.combat <= 0) return { ok: false, reason: '目前沒有可用的傷害點數' };
  return { ok: true, reason: '' };
}

export function attackLordRuler(state, amount = null) {
  const check = canAttackLordRuler(state);
  if (!check.ok) return { ok: false, reason: check.reason, events: [] };
  const dmg = amount === null ? state.player.combat : Math.min(amount, state.player.combat);
  if (dmg <= 0) return { ok: false, reason: '攻擊傷害須大於 0', events: [] };

  state.player.combat -= dmg;
  state.lordRuler.hp = Math.max(0, state.lordRuler.hp - dmg);
  addLog(state, `⚔ 攻擊統御主造成 ${dmg} 點傷害！（統御主生命 ${state.lordRuler.hp}/${state.lordRuler.maxHp}）`, 'combat');

  const events = [{ type: 'attack_lord_ruler', amount: dmg }];
  checkVictoryOrDefeat(state);
  if (state.status === 'victory') events.push({ type: 'victory' });
  return { ok: true, events };
}

/* ==================== COMPETITIVE COMBAT: OPPONENT ALLIES, TARGET & AOE ==================== */

export function canAttackOpponentAlly(state, targetPlayerIdx, allyUid) {
  if (!isCompetitive(state)) return { ok: false, reason: '僅競爭模式可攻擊對手盟友' };
  if (state.status !== 'playing') return { ok: false, reason: '遊戲已結束' };
  if (state.pendingChoices.length > 0) return { ok: false, reason: '請先完成待決選擇' };
  if (targetPlayerIdx === state.activePlayerIndex) return { ok: false, reason: '不可攻擊自己的盟友' };

  const opp = state.players[targetPlayerIdx];
  if (!opp || opp.eliminated) return { ok: false, reason: '該對手已淘汰' };
  const ally = opp.allies.find(a => a.uid === allyUid);
  if (!ally) return { ok: false, reason: '找不到該盟友' };

  // Rulebook p.15: Defender allies must be killed before non-Defender allies!
  const hasDefender = opp.allies.some(a => a.ongoing?.defender);
  if (hasDefender && !ally.ongoing?.defender) {
    return { ok: false, reason: `須先擊敗【${opp.nameZh}】的守護者（DEFENDER）盟友` };
  }
  if (state.player.combat < ally.defense) {
    return { ok: false, reason: `傷害不足（擊敗【${ally.nameZh}】需 ${ally.defense} 傷害，目前 ${state.player.combat}）` };
  }
  return { ok: true, reason: '', opp, ally };
}

export function attackOpponentAlly(state, targetPlayerIdx, allyUid) {
  const check = canAttackOpponentAlly(state, targetPlayerIdx, allyUid);
  if (!check.ok) return { ok: false, reason: check.reason, events: [] };

  const { opp, ally } = check;
  state.player.combat -= ally.defense;
  const idx = opp.allies.findIndex(a => a.uid === ally.uid);
  if (idx >= 0) {
    opp.allies.splice(idx, 1);
    opp.discard.push(ally);
  }
  addLog(state, `${actorPrefix(state)}⚔ 消耗 ${ally.defense} 傷害擊敗【${opp.nameZh}】的盟友【${ally.nameZh}】！`, 'combat', { cardId: ally.defId || ally.id });
  return { ok: true, events: [{ type: 'shield_shatter', amount: ally.defense }] };
}

/**
 * Returns who will be struck when the active player attacks opposing players in Competitive mode.
 *  - 2 living players: the single opponent
 *  - 3-4 living players & active player holds Target: ALL other living opponents (Full damage to each!)
 *  - 3-4 living players & another player holds Target: ONLY the Target holder!
 */
export function getCompetitiveAttackTargets(state) {
  if (!isCompetitive(state)) return { mode: 'none', targets: [], labelZh: '' };
  const living = getLivingPlayers(state);
  if (living.length <= 1) return { mode: 'none', targets: [], labelZh: '' };

  if (living.length === 2 || state.targetHolderIndex === null) {
    const opp = state.players.find((pl, i) => i !== state.activePlayerIndex && !pl.eliminated);
    return { mode: 'duel', targets: opp ? [opp] : [], labelZh: opp ? `攻擊 ${opp.nameZh}` : '' };
  }

  if (state.targetHolderIndex === state.activePlayerIndex) {
    const allOpps = getOpponents(state);
    return {
      mode: 'aoe_holder',
      targets: allOpps,
      labelZh: `目標持有者全體攻擊（對所有 ${allOpps.length} 名對手各造成全額傷害）`,
    };
  }

  const holder = state.players[state.targetHolderIndex];
  return {
    mode: 'target_only',
    targets: holder && !holder.eliminated ? [holder] : [],
    labelZh: holder ? `攻擊目標持有者【${holder.nameZh}】` : '',
  };
}

export function canAttackCompetitivePlayers(state) {
  if (!isCompetitive(state)) return { ok: false, reason: '非競爭模式' };
  if (state.status !== 'playing') return { ok: false, reason: '遊戲已結束' };
  if (state.pendingChoices.length > 0) return { ok: false, reason: '請先完成待決選擇' };
  if (state.player.combat <= 0) return { ok: false, reason: '目前沒有可用的傷害點數' };
  const info = getCompetitiveAttackTargets(state);
  if (info.targets.length === 0) return { ok: false, reason: '沒有可攻擊的對手' };
  return { ok: true, reason: '', ...info };
}

export function attackCompetitivePlayers(state, amount = null) {
  const check = canAttackCompetitivePlayers(state);
  if (!check.ok) return { ok: false, reason: check.reason, events: [] };

  const dmg = amount === null ? state.player.combat : Math.min(amount, state.player.combat);
  if (dmg <= 0) return { ok: false, reason: '攻擊傷害須大於 0', events: [] };

  state.player.combat -= dmg;
  const events = [{ type: 'attack_lord_ruler', amount: dmg }];
  const attackerName = state.player.nameZh;

  if (check.mode === 'aoe_holder') {
    addLog(state, `${actorPrefix(state)}⚔ 持有目標指示物，對全場 ${check.targets.length} 名對手各發動 ${dmg} 點全額攻擊！`, 'combat');
    for (const opp of check.targets) {
      if (state.status !== 'playing') break;
      const res = applyIncomingDamageToPlayer(state, dmg, `${attackerName}（目標群體攻擊）`, { targetPlayer: opp });
      events.push(...res.events);
    }
  } else {
    const opp = check.targets[0];
    const hpBefore = opp.hp;
    const res = applyIncomingDamageToPlayer(state, dmg, attackerName, { targetPlayer: opp });
    events.push(...res.events);
    // Rulebook p.15: If Target holder took >0 damage to their health total, they may pass Target at end of attack!
    if (
      state.targetHolderIndex !== null &&
      state.players[state.targetHolderIndex]?.id === opp.id &&
      !opp.eliminated &&
      opp.hp < hpBefore
    ) {
      state.targetDamagedThisTurn = true;
      state.targetAttackerIndex = state.activePlayerIndex;
    }
  }

  checkVictoryOrDefeat(state);
  return { ok: true, events };
}

export function passTargetToPlayer(state, newHolderIndex) {
  if (!isCompetitive(state) || state.targetHolderIndex === null) return { ok: false, reason: '目前無目標指示物' };
  const target = state.players[newHolderIndex];
  if (!target || target.eliminated) return { ok: false, reason: '無效的目標玩家' };
  if (newHolderIndex === state.targetHolderIndex) return { ok: false, reason: '目標已在該玩家身上' };
  const prev = state.players[state.targetHolderIndex];
  state.targetHolderIndex = newHolderIndex;
  state.targetDamagedThisTurn = false;
  addLog(state, `🎯 【${prev.nameZh}】將【目標指示物 Target】轉移給【${target.nameZh}】！`, 'system');
  return { ok: true, events: [{ type: 'target_pass', newHolderIndex }] };
}

/* ==================== PENDING INTERACTIVE CHOICE RESOLVER ==================== */

export function resolvePendingChoice(state, answer) {
  if (state.pendingChoices.length === 0) return { ok: false, reason: '目前無待決選擇', events: [] };
  const choice = state.pendingChoices.shift();
  const events = [];

  if (choice.type === 'cloud_reaction') {
    const targetP = state.players?.find(pl => pl.id === choice.targetPlayerId) || state.player;
    if (answer && answer.cardUid) {
      const idx = targetP.hand.findIndex(c => c.uid === answer.cardUid);
      if (idx >= 0) {
        const [card] = targetP.hand.splice(idx, 1);
        targetP.discard.push(card);
        const reduced = Math.max(0, choice.rawAmount - (card.offTurn?.cloud || 0));
        addLog(state, `【銅雲反應】棄置【${card.nameZh}】，將傷害由 ${choice.rawAmount} 降至 ${reduced}！`, 'allomancy');
        events.push({ type: 'cloud_block', amount: card.offTurn?.cloud || 0 });
        const hpBefore = targetP.hp;
        const dmgRes = applyIncomingDamageToPlayer(state, reduced, choice.sourceLabel, { skipCloudPrompt: true, targetPlayer: targetP });
        events.push(...dmgRes.events);
        if (isCompetitive(state) && state.targetHolderIndex !== null && state.players[state.targetHolderIndex]?.id === targetP.id && !targetP.eliminated && targetP.hp < hpBefore) {
          state.targetDamagedThisTurn = true;
        }
      }
    } else {
      const hpBefore = targetP.hp;
      const dmgRes = applyIncomingDamageToPlayer(state, choice.rawAmount, choice.sourceLabel, { skipCloudPrompt: true, targetPlayer: targetP });
      events.push(...dmgRes.events);
      if (isCompetitive(state) && state.targetHolderIndex !== null && state.players[state.targetHolderIndex]?.id === targetP.id && !targetP.eliminated && targetP.hp < hpBefore) {
        state.targetDamagedThisTurn = true;
      }
    }
  } else if (choice.type === 'pass_target') {
    if (answer && answer.newHolderIndex !== undefined && answer.newHolderIndex !== null) {
      const r = passTargetToPlayer(state, answer.newHolderIndex);
      if (r.events) events.push(...r.events);
    } else {
      state.targetDamagedThisTurn = false;
      addLog(state, `【${state.players[state.targetHolderIndex]?.nameZh}】選擇保留【目標指示物 Target】`, 'info');
    }
  } else if (choice.type === 'kill_opp_ally') {
    if (answer && answer.oppIdx !== undefined && answer.allyUid) {
      const opp = state.players[answer.oppIdx];
      const idx = opp?.allies.findIndex(a => a.uid === answer.allyUid) ?? -1;
      if (idx >= 0) {
        const [dead] = opp.allies.splice(idx, 1);
        opp.discard.push(dead);
        addLog(state, `${actorPrefix(state)}（${choice.sourceName}）直接擊敗【${opp.nameZh}】的盟友【${dead.nameZh}】！`, 'combat');
        events.push({ type: 'shield_shatter' });
      }
    }
  } else if (choice.type === 'card_effect_choice') {
    const picked = choice.choices[answer?.index ?? 0];
    if (picked?.effects) {
      addLog(state, `${actorPrefix(state)}【${choice.sourceName}】選擇：${picked.labelZh}`, 'allomancy');
      events.push(...resolveEffects(state, picked.effects, choice.sourceName).events);
    }
  } else if (choice.type === 'push_market') {
    if (answer && answer.slotIdx !== undefined && answer.slotIdx !== null) {
      const card = state.market.row[answer.slotIdx];
      if (card) {
        state.market.eliminated.push(card);
        refillMarketSlot(state, answer.slotIdx);
        addLog(state, `${actorPrefix(state)}【推擊 PUSH】從市場移除【${card.nameZh}】並補牌`, 'market');
        events.push({ type: 'push', cardName: card.nameZh });
      }
      if ((choice.remaining || 1) > 1 && state.market.row.some(Boolean)) {
        state.pendingChoices.unshift({ ...choice, remaining: choice.remaining - 1 });
      }
    }
  } else if (choice.type === 'pull_discard') {
    if (answer && answer.cardUid) {
      const idx = state.player.discard.findIndex(c => c.uid === answer.cardUid);
      if (idx >= 0) {
        const [card] = state.player.discard.splice(idx, 1);
        state.player.deck.unshift(card);
        addLog(state, `${actorPrefix(state)}【拉引 PULL】將【${card.nameZh}】從棄牌堆置於牌庫頂`, 'allomancy');
        events.push({ type: 'pull', cardName: card.nameZh });
      }
      if ((choice.remaining || 1) > 1 && state.player.discard.length > 0) {
        state.pendingChoices.unshift({ ...choice, remaining: choice.remaining - 1 });
      }
    }
  } else if (choice.type === 'soothe_eliminate') {
    if (answer && answer.cardUid && answer.zone) {
      const zoneArr = state.player[answer.zone];
      if (Array.isArray(zoneArr)) {
        const idx = zoneArr.findIndex(c => c.uid === answer.cardUid);
        if (idx >= 0) {
          const [card] = zoneArr.splice(idx, 1);
          state.market.eliminated.push(card);
          addLog(state, `${actorPrefix(state)}【撫慰 SOOTHE】永久移除【${card.nameZh}】`, 'allomancy');
          events.push({ type: 'eliminate', cardName: card.nameZh });
        }
      }
      if ((choice.remaining || 1) > 1) {
        state.pendingChoices.unshift({ ...choice, remaining: choice.remaining - 1 });
      }
    } else {
      addLog(state, '略過撫慰移除（依官方 FAQ 為非強制）', 'info');
    }
  } else if (choice.type === 'seek_market') {
    if (answer && answer.slotIdx !== undefined && answer.slotIdx !== null) {
      const card = state.market.row[answer.slotIdx];
      if (card && card.type === 'action' && (card.cost || 0) <= choice.maxCost) {
        addLog(state, `${actorPrefix(state)}【探測 SEEK】借用市場【${card.nameZh}】上方主效果！`, 'allomancy');
        if (card.primary?.choice) {
          state.pendingChoices.unshift({
            id: `seek_ch_${Date.now()}`,
            type: 'card_effect_choice',
            titleZh: `【探測：${card.nameZh}】選擇效果`,
            descZh: '請選擇欲結算項目。',
            sourceName: `探測 ${card.nameZh}`,
            choices: card.primary.choice,
          });
        } else if (card.primary?.effects) {
          events.push(...resolveEffects(state, card.primary.effects, `探測 ${card.nameZh}`).events);
        }
      }
    }
  } else if (choice.type === 'riot_ally') {
    if (answer && answer.allyUid) {
      const r = activateAlly(state, answer.allyUid, { isRiot: true });
      events.push(...r.events);
    }
  } else if (choice.type === 'refresh_metal') {
    if (answer && answer.metalId) {
      const r = refreshMetalFree(state, answer.metalId);
      events.push(...r.events);
      if ((choice.remaining || 1) > 1 && getFlaredMetals(state).length > 0) {
        state.pendingChoices.unshift({ ...choice, remaining: choice.remaining - 1 });
      }
    }
  } else if (choice.type === 'break_shield') {
    if (answer && answer.advUid) {
      destroyOneShieldOnAdversary(state, answer.advUid, choice.sourceName);
      events.push({ type: 'shield_shatter' });
    }
  } else if (choice.type === 'gain_eliminated') {
    if (answer && answer.cardUid) {
      const idx = state.market.eliminated.findIndex(c => c.uid === answer.cardUid);
      if (idx >= 0) {
        const [card] = state.market.eliminated.splice(idx, 1);
        state.player.discard.push(card);
        addLog(state, `${actorPrefix(state)}【${choice.sourceName}】從移除堆免費獲得【${card.nameZh}】`, 'market');
      }
    }
  } else if (choice.type === 'gain_market_free') {
    if (answer && answer.slotIdx !== undefined && answer.slotIdx !== null) {
      const card = state.market.row[answer.slotIdx];
      if (card && (card.cost || 0) <= choice.maxCost) {
        state.player.discard.push(card);
        refillMarketSlot(state, answer.slotIdx);
        addLog(state, `${actorPrefix(state)}【${choice.sourceName}】免費獲得市場【${card.nameZh}】`, 'market');
      }
    }
  } else if (choice.type === 'play_eliminated_top') {
    if (answer && answer.cardUid) {
      const card = state.market.eliminated.find(c => c.uid === answer.cardUid);
      if (card && card.primary?.effects) {
        addLog(state, `${actorPrefix(state)}【${choice.sourceName}】結算移除堆【${card.nameZh}】上方效果！`, 'allomancy');
        events.push(...resolveEffects(state, card.primary.effects, card.nameZh).events);
      }
    }
  } else if (choice.type === 'dominance_choice') {
    if (answer && typeof answer.action === 'string') {
      events.push(...resolveDominancePlayerChoice(state, choice, answer));
    }
  }

  if (state.status === 'playing') {
    state.phase = state.pendingChoices.length > 0 ? 'choice' : 'player';
  }
  return { ok: true, events };
}

function resolveDominancePlayerChoice(state, choice, answer) {
  const events = [];
  if (answer.action === 'flare' && answer.metalId) {
    const r = flareToken(state, answer.metalId, { contextLabel: '統御懲罰', bypassPending: true });
    events.push(...r.events);
    if ((choice.remainingFlares || 1) > 1) {
      const more = METAL_ORDER.filter(m => !state.player.metals[m].flared);
      if (more.length > 0) {
        state.pendingChoices.unshift({ ...choice, remainingFlares: choice.remainingFlares - 1 });
      }
    }
  } else if (answer.action === 'damage') {
    const res = applyIncomingDamageToPlayer(state, choice.damage || 3, choice.sourceLabel || '統御軌道');
    events.push(...res.events);
  } else if (answer.action === 'defeat_ally' && answer.allyUid) {
    const idx = state.player.allies.findIndex(a => a.uid === answer.allyUid);
    if (idx >= 0) {
      const [dead] = state.player.allies.splice(idx, 1);
      state.player.discard.push(dead);
      addLog(state, `依統御效果擊敗盟友【${dead.nameZh}】`, 'lord_ruler');
    }
  } else if (answer.action === 'accept_trade') {
    const res = applyIncomingDamageToPlayer(state, choice.damage || 3, choice.sourceLabel || '統御代價');
    events.push(...res.events);
    if (state.status === 'playing') {
      if (choice.tradeDraw) drawCards(state, choice.tradeDraw);
      if (choice.tradeBoxings) state.player.boxings += choice.tradeBoxings;
      if (choice.tradeRefresh) {
        const flared = getFlaredMetals(state);
        for (let i = 0; i < Math.min(choice.tradeRefresh, flared.length); i++) {
          refreshMetalFree(state, flared[i]);
        }
      }
      addLog(state, '接受統御代價，獲得對應回報！', 'allomancy');
    }
  } else if (answer.action === 'discard_card' && answer.cardUid) {
    const idx = state.player.hand.findIndex(c => c.uid === answer.cardUid);
    if (idx >= 0) {
      const [disc] = state.player.hand.splice(idx, 1);
      state.player.discard.push(disc);
      addLog(state, `棄置手牌【${disc.nameZh}】`, 'lord_ruler');
    }
    if ((choice.remainingDiscards || 1) > 1 && state.player.hand.length > 0) {
      state.pendingChoices.unshift({ ...choice, remainingDiscards: choice.remainingDiscards - 1 });
    }
  } else if (answer.action === 'skip') {
    addLog(state, `選擇不接受【${choice.titleZh}】`, 'info');
  }
  return events;
}

/* ==================== VICTORY / DEFEAT & TURN FLOW ==================== */

export function checkVictoryOrDefeat(state) {
  if (state.status !== 'playing') return state.status;

  if (!isCompetitive(state)) {
    // Official Solo Mode (Rulebook p.20)
    if (state.lordRuler.hp <= 0) {
      state.status = 'victory';
      state.winnerId = 'p0';
      state.winRoute = 'lord_ruler_hp';
      state.phase = 'gameover';
      state.endReason = '統御主生命值歸零！最後帝國宣告崩解，起義軍大獲全勝！';
      addLog(state, `★★★ 勝利！${state.endReason}`, 'system');
      return 'victory';
    }
    if (state.player.hp <= 0) {
      state.status = 'defeat';
      state.phase = 'gameover';
      state.endReason = '你的生命值歸零，統御主鎮壓了路瑟戴爾的叛亂。';
      addLog(state, `✕ 戰敗！${state.endReason}`, 'system');
      return 'defeat';
    }
    return 'playing';
  }

  // Official Competitive Mode — 3 Victory Conditions (Rulebook p.17)
  // 1) Mission Victory: First player to reach top (12/12) of all 3 Mission tracks!
  for (const pl of state.players) {
    if (pl.eliminated) continue;
    const allDone = state.missions.every(m => isMissionCompletedBy(m, pl.id));
    if (allDone) {
      state.winnerId = pl.id;
      state.winRoute = 'missions';
      state.status = pl.isHuman ? 'victory' : 'defeat';
      state.phase = 'gameover';
      state.endReason = `${pl.isHuman ? '你' : pl.nameZh}率先完成全部 3 條任務軌道，奪得最終勝利！`;
      addLog(state, `★★★ 任務勝利！${state.endReason}`, 'system');
      return state.status;
    }
  }

  // 2) Elimination Victory: Last surviving player (or human eliminated -> defeat!)
  const human = getHumanPlayer(state);
  const living = getLivingPlayers(state);
  if (human.eliminated) {
    state.status = 'defeat';
    state.phase = 'gameover';
    state.winnerId = living[0]?.id || null;
    state.winRoute = 'elimination';
    state.endReason = '你的生命值歸零遭淘汰，無緣問鼎路瑟戴爾。';
    addLog(state, `✕ 淘汰敗北！${state.endReason}`, 'system');
    return 'defeat';
  }
  if (living.length === 1) {
    const winner = living[0];
    state.winnerId = winner.id;
    state.winRoute = 'elimination';
    state.status = winner.isHuman ? 'victory' : 'defeat';
    state.phase = 'gameover';
    state.endReason = `${winner.isHuman ? '你' : winner.nameZh}擊敗了所有對手，成為最後存活的迷霧之子！`;
    addLog(state, `★★★ 淘汰制勝！${state.endReason}`, 'system');
    return state.status;
  }

  return 'playing';
}

export function startPlayerTurn(state) {
  if (state.status !== 'playing') return { ok: false, events: [] };
  if (state.players?.length) {
    state.player = state.players[state.activePlayerIndex];
  }
  const p = state.player;
  const events = [];

  if (!isCompetitive(state) || state.activePlayerIndex === state.humanPlayerIndex) {
    state.turn += 1;
  }
  state.phase = 'player';
  state.targetDamagedThisTurn = false;
  state.targetAttackerIndex = null;

  p.coins = 0;
  p.combat = 0;
  p.missionPoints = 0;
  p.senseReductionThisTurn = 0;
  p.tier1UsedThisTurn = false;
  p.tier2UsedThisTurn = false;
  p.tier3UsedThisTurn = false;
  state.market.canBuyEliminatedThisTurn = false;
  if (state.lordRuler) state.lordRuler.shieldDamageReductionUsed = false;

  for (const ally of p.allies) {
    ally.usedPrimaryThisTurn = false;
    ally.usedSecondaryThisTurn = false;
    ally.riotedThisTurn = false;
  }

  addLog(state, `──── 第 ${state.turn} 回合：${isCompetitive(state) ? p.nameZh : '玩家'} 行動開始 ────`, 'system');

  const tr = advanceTraining(state, 1, { isTurnStart: true });
  events.push(...tr.events);

  if (p.permCoinsBonus > 0) {
    p.coins += p.permCoinsBonus;
    addLog(state, `${actorPrefix(state)}任務永久獎勵：獲得 ${p.permCoinsBonus} 金幣`, 'mission');
  }
  if (p.permCombatBonus > 0) {
    p.combat += p.permCombatBonus;
    addLog(state, `${actorPrefix(state)}任務永久獎勵：獲得 ${p.permCombatBonus} 傷害`, 'mission');
  }
  if (p.pendingSetAsideDraw > 0) {
    const cnt = p.pendingSetAsideDraw;
    p.pendingSetAsideDraw = 0;
    const drawn = drawCards(state, cnt, p);
    if (drawn.length) addLog(state, `${actorPrefix(state)}守望者／貴族預留效果：額外抽 ${drawn.length} 張牌`, 'info');
  }

  if (p.pendingStartDiscard > 0 && p.hand.length > 0) {
    const cnt = Math.min(p.pendingStartDiscard, p.hand.length);
    p.pendingStartDiscard = 0;
    if (p.isHuman) {
      queueChoice(state, {
        type: 'dominance_choice',
        mode: 'discard_hand',
        titleZh: `【敕令餘波】棄置 ${cnt} 張手牌`,
        descZh: '選擇要棄置的手牌。',
        remainingDiscards: cnt,
      });
    }
  }

  return { ok: true, events };
}

function cleanupPlayerHandAndMetals(state) {
  const p = state.player;
  while (p.inPlay.length > 0) {
    const c = p.inPlay.pop();
    delete c.primaryActivated;
    delete c.secondaryActivated;
    delete c.secondaryMetalsPaid;
    p.discard.push(c);
  }
  while (p.cardsUsedAsMetal.length > 0) {
    const c = p.cardsUsedAsMetal.pop();
    delete c.usedAsMetalFor;
    p.discard.push(c);
  }
  while (p.hand.length > 0) {
    p.discard.push(p.hand.pop());
  }
  cleanupMetalsEndOfTurn(state);
  const drawCount = 5 + (p.permDrawBonus || 0);
  drawCards(state, drawCount, p);
  addLog(state, `${actorPrefix(state)}回合結束：棄置牌面並重抽 ${drawCount} 張手牌`, 'info');
}

/**
 * End Player Turn (handles BOTH Solo mode AND Competitive mode!).
 */
export function endPlayerTurn(state, runLordRulerPhaseFn = null) {
  if (state.status !== 'playing') return { ok: false, reason: '遊戲已結束', events: [] };
  if (state.isResolvingLock) return { ok: false, reason: '正在結算回合，請稍候', events: [] };
  if (state.pendingChoices.length > 0) return { ok: false, reason: '請先完成目前待決選擇', events: [] };

  state.isResolvingLock = true;
  const events = [];
  try {
    const p = state.player;

    if (!isCompetitive(state)) {
      // SOLO MODE FLOW (100% preserved V1 rules)
      if (p.combat > 0) {
        const atkRes = attackLordRuler(state, p.combat);
        events.push(...atkRes.events);
        if (state.status !== 'playing') return { ok: true, events };
      }
      if (typeof runLordRulerPhaseFn === 'function') {
        const advEvents = runLordRulerPhaseFn(state, 'adversaries_end_of_turn');
        if (Array.isArray(advEvents)) events.push(...advEvents);
        if (state.status !== 'playing') return { ok: true, events };
      }
      cleanupPlayerHandAndMetals(state);
      if (typeof runLordRulerPhaseFn === 'function') {
        const lrEvents = runLordRulerPhaseFn(state, 'draw_lord_ruler_card');
        if (Array.isArray(lrEvents)) events.push(...lrEvents);
      }
      if (state.status === 'playing') {
        events.push(...startPlayerTurn(state).events);
      }
      return { ok: true, events };
    }

    // COMPETITIVE MODE FLOW (2-4 Players, Rulebook pp.15-17)
    // Note: In Competitive mode, unspent combat is OPTIONAL (player may choose not to attack Target holder per Rulebook p.15!)
    // Handle Target passing if Target holder took damage this turn
    if (
      state.targetDamagedThisTurn &&
      state.targetHolderIndex !== null &&
      getLivingPlayers(state).length >= 3
    ) {
      const holder = state.players[state.targetHolderIndex];
      if (holder && !holder.eliminated) {
        if (holder.isHuman) {
          // Queue human Target pass choice (do NOT advance seat yet? Actually passing happens before next turn!)
          queueChoice(state, {
            type: 'pass_target',
            titleZh: '🎯 目標指示物轉移（Target）',
            descZh: '你本回合承受了傷害！依官方規則，你可將目標指示物轉交給另一名對手，或選擇保留（保留時下回合可發動全體傷害）。',
            options: state.players
              .map((pl, idx) => ({ pl, idx }))
              .filter(x => !x.pl.eliminated && x.idx !== state.targetHolderIndex),
          });
        } else {
          // AI target holder passes Target to the living opponent with highest HP / mission threat!
          const candidates = state.players
            .map((pl, idx) => ({ pl, idx }))
            .filter(x => !x.pl.eliminated && x.idx !== state.targetHolderIndex);
          if (candidates.length > 0) {
            candidates.sort((a, b) => b.pl.hp - a.pl.hp);
            passTargetToPlayer(state, candidates[0].idx);
          }
        }
      }
    }

    cleanupPlayerHandAndMetals(state);

    // Advance clockwise to next living player
    const n = state.players.length;
    let nextIdx = state.activePlayerIndex;
    for (let step = 1; step <= n; step++) {
      const cand = (state.activePlayerIndex + step) % n;
      if (!state.players[cand].eliminated) {
        nextIdx = cand;
        break;
      }
    }
    if (nextIdx <= state.activePlayerIndex) state.round = (state.round || 1) + 1;
    state.activePlayerIndex = nextIdx;
    state.player = state.players[nextIdx];

    if (state.status === 'playing') {
      events.push(...startPlayerTurn(state).events);
    }

    return { ok: true, events };
  } finally {
    state.isResolvingLock = false;
  }
}

/**
 * Generates live contextual beginner hints & unused-resource warnings strictly from the Rules Engine.
 */
export function getContextualHints(state) {
  if (!state || state.status !== 'playing' || !state.player?.isHuman) {
    return { hints: [], unusedWarnings: [] };
  }
  const p = state.player;
  const hints = [];
  const unusedWarnings = [];

  const playableHand = p.hand.filter(c =>
    c.type === 'funding' || c.type === 'ally' || getPaymentOptionsForMetal(state, c.primary?.metal, c.uid).length > 0
  );
  if (playableHand.length > 0) {
    hints.push(`手牌有 ${playableHand.length} 張可立即打出（如：${playableHand.slice(0, 2).map(c => c.nameZh).join('、')}）`);
    unusedWarnings.push(`仍有 ${playableHand.length} 張可打出的手牌`);
  }

  const readyAllies = p.allies.filter(a => canActivateAlly(state, a.uid).ok || canActivateAlly(state, a.uid, { isSecondary: true }).ok);
  if (readyAllies.length > 0) {
    hints.push(`場上盟友【${readyAllies.map(a => a.nameZh).join('、')}】可免費啟動能力！`);
    unusedWarnings.push(`場上有 ${readyAllies.length} 位盟友尚未啟動`);
  }

  if (canActivateCharacterTier(state, 1).ok) {
    hints.push('你的角色 I 階專屬能力已就緒，點擊角色卡即可發動！');
    unusedWarnings.push('角色 I 階能力尚未發動');
  }
  if (canActivateCharacterTier(state, 3).ok) {
    hints.push('你的角色 III 階鉵金能力已就緒！');
    unusedWarnings.push('角色 III 階鉵金能力尚未發動');
  }

  const secondaryReady = p.inPlay.filter(c => c.secondary && !c.secondaryActivated && getPaymentOptionsForMetal(state, c.secondary.metal).length > 0);
  if (secondaryReady.length > 0) {
    hints.push(`已打出卡牌【${secondaryReady[0].nameZh}】可追加金屬觸發次級連鎖！`);
  }

  const affordableMarket = state.market.row.filter((c, i) => c && canBuyMarketCard(state, i).ok);
  if (affordableMarket.length > 0) {
    hints.push(`目前 ${p.coins} 金幣可購買 ${affordableMarket.length} 張市場牌（如：${affordableMarket[0].nameZh}）`);
    unusedWarnings.push(`尚有 ${p.coins} 金幣可購買市場牌`);
  } else if (p.coins >= 2) {
    hints.push(`尚有 ${p.coins} 金幣，可購買拳幣保留至未來回合`);
    unusedWarnings.push(`尚有 ${p.coins} 金幣可買拳幣`);
  }

  if (p.missionPoints > 0 && state.missions.some((m, i) => canSpendMissionPoints(state, i, 1).ok)) {
    hints.push(`有 ${p.missionPoints} 點任務點可推進左側任務軌道`);
    unusedWarnings.push(`尚有 ${p.missionPoints} 點任務點未分配`);
  }

  if (p.combat > 0) {
    if (!isCompetitive(state)) {
      hints.push(`累積 ${p.combat} 點傷害，可點擊爪牙破盾或攻擊統御主`);
    } else {
      const info = getCompetitiveAttackTargets(state);
      hints.push(`累積 ${p.combat} 點傷害（${info.labelZh}）`);
      unusedWarnings.push(`尚有 ${p.combat} 點傷害未使用`);
    }
  }

  if (hints.length === 0) {
    hints.push('本回合主要資源已運用完畢，可點擊「結束回合」進入下一階段。');
  }

  return { hints, unusedWarnings };
}

export { refreshMetalWithCard };
