/**
 * Mistborn: The Deckbuilding Game — Official Rules Engine (V1 Solo)
 * Pure, deterministic state transitions with strict legality validation.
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

/* ==================== DECK / DRAW / MARKET ==================== */

export function drawCards(state, count = 1) {
  const p = state.player;
  const drawn = [];
  for (let i = 0; i < count; i++) {
    if (p.deck.length === 0) {
      if (p.discard.length === 0) break;
      p.deck = shuffleArray(p.discard, nextRandom(state));
      p.discard = [];
      addLog(state, `牌庫已空，將棄牌堆（${p.deck.length} 張）洗回重組牌庫`, 'info');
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
    // Official FAQ: "What happens if the Market deck runs out? Reshuffle the Eliminated Pile to make a new Market deck."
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

export function healPlayer(state, amount) {
  if (amount <= 0 || state.status !== 'playing') return 0;
  const p = state.player;
  const before = p.hp;
  p.hp = Math.min(p.maxHp, p.hp + amount);
  const actual = p.hp - before;
  if (actual > 0) {
    addLog(state, `回復 ${actual} 點生命值（目前 ${p.hp}/${p.maxHp}）`, 'info');
  }
  return actual;
}

/**
 * Resolve incoming damage from Lord Ruler / Adversary / Dominance Track.
 * Applies:
 *  1) Cloud off-turn cards in hand (if autoCloud or via pendingChoice when interactive)
 *  2) Smoker ongoing damage reduction (player only, per FAQ!)
 *  3) Defender Allies (soak exact defense value; defeated allies go to discard, per FAQ!)
 *  4) Remaining damage to Player HP.
 */
export function applyIncomingDamageToPlayer(state, rawAmount, sourceLabel = '統御主', { skipCloudPrompt = false } = {}) {
  const events = [];
  if (rawAmount <= 0 || state.status !== 'playing') return { damageTaken: 0, events };

  // Check if player holds off-turn Cloud reaction cards in hand (Coppercloud / Sneak / Hide)
  if (!skipCloudPrompt) {
    const cloudCards = state.player.hand.filter(c => c.offTurn && c.offTurn.cloud > 0);
    if (cloudCards.length > 0) {
      state.pendingChoices.unshift({
        id: `cloud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        type: 'cloud_reaction',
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
    }
  }

  let remaining = rawAmount;
  const p = state.player;

  // 1) Defender Allies intercept Lord Ruler damage first (Rulebook p.15 & FAQ)
  const defenders = p.allies.filter(a => a.ongoing && a.ongoing.defender);
  for (const def of defenders) {
    if (remaining >= def.defense) {
      remaining -= def.defense;
      const idx = p.allies.findIndex(a => a.uid === def.uid);
      if (idx >= 0) {
        const [killed] = p.allies.splice(idx, 1);
        p.discard.push(killed);
        addLog(state, `守護者盟友【${killed.nameZh}】（防禦 ${killed.defense}）為你擋下 ${killed.defense} 點傷害並退場！`, 'combat');
        events.push({ type: 'ally_defeated', cardName: killed.nameZh });
      }
    } else if (remaining > 0) {
      // Official Rulebook p.15: If attacker doesn't have enough damage to kill Defender, they cannot damage player!
      addLog(state, `守護者盟友【${def.nameZh}】（防禦 ${def.defense}）完全擋下 ${remaining} 點來自「${sourceLabel}」的傷害！`, 'combat');
      remaining = 0;
      events.push({ type: 'defender_block', cardName: def.nameZh });
      break;
    }
  }

  // 2) Smoker ongoing damage reduction applies to player only (Official FAQ!)
  if (remaining > 0) {
    const smokers = p.allies.filter(a => a.ongoing && a.ongoing.damageReduction > 0);
    const totalRed = smokers.reduce((s, a) => s + a.ongoing.damageReduction, 0);
    if (totalRed > 0 && !state.lordRuler.shieldDamageReductionUsed) {
      const reduced = Math.min(remaining, totalRed);
      remaining -= reduced;
      addLog(state, `【煙霧人】煙幕效果減少 ${reduced} 點傷害！`, 'allomancy');
      events.push({ type: 'cloud_block', amount: reduced });
    }
  }

  // 3) Apply final damage to Player HP
  if (remaining > 0) {
    p.hp = Math.max(0, p.hp - remaining);
    addLog(state, `承受來自「${sourceLabel}」的 ${remaining} 點傷害（剩餘生命 ${p.hp}/${p.maxHp}）`, 'lord_ruler');
    events.push({ type: 'player_damage', amount: remaining });
  }

  checkVictoryOrDefeat(state);
  return { damageTaken: remaining, events };
}

/* ==================== SOLO MISSION TRACKS (RULEBOOK P.14 & P.20) ==================== */

export function isLowestOnMission(mission) {
  // Rulebook p.20 Solo Rule:
  // "In solo mode, a player is only the lowest on a track if they have started on the track
  //  but have not reached the track's first reward."
  if (!mission || mission.progress <= 0) return false;
  const firstStep = mission.checkpoints?.length ? Math.min(...mission.checkpoints.map(c => c.step)) : 12;
  return mission.progress < firstStep;
}

export function isHighestOnMission(mission) {
  // Rulebook p.20 Solo Rule:
  // "They're the highest on the track if they've received the highest reward on the track before the final reward."
  if (!mission || mission.progress <= 0) return false;
  const highestCp = mission.checkpoints?.length ? Math.max(...mission.checkpoints.map(c => c.step)) : 12;
  return mission.progress >= highestCp;
}

export function canSpendMissionPoints(state, missionIdx, points = 1) {
  if (state.status !== 'playing') return { ok: false, reason: '遊戲已結束' };
  if (state.pendingChoices.length > 0) return { ok: false, reason: '請先完成目前待決選擇' };
  const m = state.missions[missionIdx];
  if (!m) return { ok: false, reason: '無效的任務軌道' };
  if (m.completed || m.progress >= 12) return { ok: false, reason: `任務【${m.nameZh}】已完成` };
  if (state.player.missionPoints < points) return { ok: false, reason: `任務點不足（目前 ${state.player.missionPoints}）` };
  return { ok: true, reason: '' };
}

export function spendMissionPoints(state, missionIdx, points = 1) {
  const check = canSpendMissionPoints(state, missionIdx, points);
  if (!check.ok) return { ok: false, reason: check.reason, events: [] };

  const m = state.missions[missionIdx];
  const actualSpend = Math.min(points, 12 - m.progress, state.player.missionPoints);
  state.player.missionPoints -= actualSpend;
  const prevProgress = m.progress;
  m.progress += actualSpend;

  const events = [{ type: 'mission_advance', missionId: m.id, progress: m.progress }];
  addLog(state, `推進任務【${m.nameZh}】+${actualSpend}（${m.progress}/12）`, 'mission');

  // Trigger any newly passed mid-track checkpoints (Solo gets BOTH standard + First-Player reward per Rulebook p.20!)
  for (const cp of m.checkpoints) {
    if (prevProgress < cp.step && m.progress >= cp.step && !m.claimedCheckpoints.includes(cp.step)) {
      m.claimedCheckpoints.push(cp.step);
      addLog(state, `抵達【${m.nameZh}】第 ${cp.step} 格檢查點！獲得標準＋首位獎勵`, 'mission');
      if (cp.reward?.effect) events.push(...resolveEffects(state, cp.reward.effect, `${m.nameZh}檢查點`).events);
      if (cp.firstBonus?.effect) events.push(...resolveEffects(state, cp.firstBonus.effect, `${m.nameZh}首位獎勵`).events);
    }
  }

  // Trigger Mission Completion at 12
  if (m.progress >= 12 && !m.completed) {
    m.completed = true;
    addLog(state, `★ 完成任務【${m.nameZh}】！統御主敕令回血減少 10 點！`, 'mission');
    events.push({ type: 'mission_complete', missionId: m.id, nameZh: m.nameZh });
    if (m.topReward?.effect) {
      const eff = m.topReward.effect;
      if (eff.permDraw) { state.player.permDrawBonus += eff.permDraw; addLog(state, `獲得永久獎勵：每回合結束額外抽 ${eff.permDraw} 張牌！`, 'mission'); }
      if (eff.permCoins) { state.player.permCoinsBonus += eff.permCoins; addLog(state, `獲得永久獎勵：每回合開始 +${eff.permCoins} 金幣！`, 'mission'); }
      if (eff.permCombat) { state.player.permCombatBonus += eff.permCombat; addLog(state, `獲得永久獎勵：每回合開始 +${eff.permCombat} 傷害！`, 'mission'); }
      if (eff.permBurn) { state.player.permBurnBonus += eff.permBurn; addLog(state, `獲得永久獎勵：每回合燃燒上限 +${eff.permBurn}！`, 'mission'); }
      events.push(...resolveEffects(state, eff, `${m.nameZh}登頂獎勵`).events);
    }
    if (m.firstTopBonus?.effect) {
      events.push(...resolveEffects(state, m.firstTopBonus.effect, `${m.nameZh}首位登頂`).events);
    }
  }

  return { ok: true, events };
}

/* ==================== UNIFIED EFFECT RESOLVER ==================== */

export function resolveEffects(state, eff, sourceName = '') {
  const events = [];
  if (!eff) return { events };
  const p = state.player;

  if (eff.coins) {
    p.coins += eff.coins;
    events.push({ type: 'gain_coins', amount: eff.coins });
  }
  if (eff.combat) {
    p.combat += eff.combat;
    events.push({ type: 'gain_combat', amount: eff.combat });
  }
  if (eff.mission) {
    p.missionPoints += eff.mission;
    events.push({ type: 'gain_mission', amount: eff.mission });
  }
  if (eff.heal) {
    const actual = healPlayer(state, eff.heal);
    if (actual > 0) events.push({ type: 'heal', amount: actual });
  }
  if (eff.draw) {
    const drawn = drawCards(state, eff.draw);
    if (drawn.length) {
      addLog(state, `（${sourceName}）抽取 ${drawn.length} 張牌`, 'info');
      events.push({ type: 'draw', count: drawn.length });
    }
  }
  if (eff.train) {
    const tr = advanceTraining(state, eff.train, { isTurnStart: false });
    events.push(...tr.events);
  }
  if (eff.atium) {
    p.atium += eff.atium;
    addLog(state, `（${sourceName}）獲得 ${eff.atium} 枚鉵金！`, 'allomancy');
    events.push({ type: 'gain_atium', amount: eff.atium });
  }
  if (eff.boxing) {
    p.boxings += eff.boxing;
    addLog(state, `（${sourceName}）獲得 ${eff.boxing} 枚拳幣`, 'market');
  }
  if (eff.setAsideDraw) {
    p.pendingSetAsideDraw += eff.setAsideDraw;
    addLog(state, `（${sourceName}）下回合開始將額外抽 ${eff.setAsideDraw} 張牌`, 'info');
  }
  if (eff.refreshAll) {
    refreshAllFlaredMetals(state);
    events.push({ type: 'refresh_all' });
  }
  if (eff.refresh) {
    const flared = getFlaredMetals(state);
    if (flared.length === 1) {
      refreshMetalFree(state, flared[0]);
      events.push({ type: 'refresh', metal: flared[0] });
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
    const lowestCount = state.missions.filter(isLowestOnMission).length;
    const bonus = lowestCount * eff.lowestMissionCoins;
    if (bonus > 0) {
      p.coins += bonus;
      addLog(state, `（${sourceName}）於 ${lowestCount} 條任務處於低進度，額外獲得 ${bonus} 金幣`, 'allomancy');
    }
  }
  if (eff.drawIfLowestMission) {
    if (state.missions.some(isLowestOnMission)) {
      const drawn = drawCards(state, 1);
      if (drawn.length) addLog(state, `（${sourceName}）符合低進度條件，抽 1 張牌`, 'info');
    }
  }
  if (eff.moveLowestMissions) {
    const lowestIdx = state.missions.map((m, idx) => (isLowestOnMission(m) ? idx : -1)).filter(i => i >= 0);
    if (lowestIdx.length > 0) {
      for (const idx of lowestIdx) {
        p.missionPoints += eff.moveLowestMissions;
        spendMissionPoints(state, idx, eff.moveLowestMissions);
      }
    } else {
      // Graceful fallback if none currently in lowest band: grant 2 mission points so card stays impactful
      p.missionPoints += 2;
      addLog(state, `（${sourceName}）目前無處於最低段任務，改獲得 2 任務點`, 'mission');
    }
  }
  if (eff.drawHighestMission) {
    const highCount = Math.max(1, state.missions.filter(isHighestOnMission).length);
    const drawn = drawCards(state, highCount);
    if (drawn.length) addLog(state, `（${sourceName}）依任務高進度抽 ${drawn.length} 張牌`, 'info');
  }
  if (eff.drawPerCompletedMission) {
    const done = state.missions.filter(m => m.completed).length;
    if (done > 0) {
      const drawn = drawCards(state, done * eff.drawPerCompletedMission);
      if (drawn.length) addLog(state, `（${sourceName}）已完成 ${done} 條任務，額外抽 ${drawn.length} 張牌`, 'info');
    }
  }

  // Conversion effects (FAQ: immediate snapshot conversion only!)
  if (eff.convertCombatToMission && p.combat > 0) {
    const amt = p.combat;
    p.combat = 0;
    p.missionPoints += amt;
    addLog(state, `（${sourceName}）將目前 ${amt} 點傷害立即轉換為 ${amt} 任務點！`, 'allomancy');
  }
  if (eff.convertMissionToCombat && p.missionPoints > 0) {
    const amt = p.missionPoints;
    p.missionPoints = 0;
    p.combat += amt;
    addLog(state, `（${sourceName}）將目前 ${amt} 任務點立即轉換為 ${amt} 點傷害！`, 'allomancy');
  }

  if (eff.buyEliminated) {
    state.market.canBuyEliminatedThisTurn = true;
    addLog(state, `（${sourceName}）本回合可從移除堆購買卡牌！`, 'market');
  }

  // Shield break effects (Assassinate / Coinshot / Ruin / Maelstrom FAQ)
  if (eff.breakAllShields) {
    const advs = state.lordRuler.adversaries;
    if (advs.length > 0) {
      while (advs.length > 0) {
        const defeated = advs.shift();
        defeated.brokenShields = defeated.shields.map(() => true);
        state.lordRuler.discard.push(defeated);
        addLog(state, `【${sourceName}】狂暴席捲：擊破【${defeated.nameZh}】所有護盾並將其消滅！`, 'combat');
      }
      events.push({ type: 'shield_shatter_all' });
    } else {
      addLog(state, `（${sourceName}）目前場上無爪牙`, 'combat');
    }
  }
  if (eff.breakShield) {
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

  // Interactive Keyword Prompts: PUSH / PULL / SOOTHE / SEEK / RIOT / GAIN_ELIM / GAIN_MARKET
  if (eff.push) {
    const avail = state.market.row.filter(Boolean);
    if (avail.length > 0) {
      queueChoice(state, {
        type: 'push_market',
        titleZh: `【推擊 PUSH ${eff.push}】選擇要從市場移除的卡牌`,
        descZh: '移除後會立即從市場牌庫補上新卡（可選跳過）。',
        remaining: eff.push,
        sourceName,
      });
    }
  }
  if (eff.pull) {
    if (p.discard.length > 0) {
      queueChoice(state, {
        type: 'pull_discard',
        titleZh: `【拉引 PULL ${eff.pull}】從棄牌堆置回牌庫頂`,
        descZh: `選擇至多 ${eff.pull} 張棄牌堆卡牌放到你的牌庫頂端（下回合優先抽到）。`,
        remaining: eff.pull,
        sourceName,
      });
    }
  }
  if (eff.soothe) {
    queueChoice(state, {
      type: 'soothe_eliminate',
      titleZh: `【撫慰 SOOTHE ${eff.soothe}】可選移除卡牌（非強制）`,
      descZh: `依官方 FAQ，可選擇從手牌、場上或棄牌堆移除至多 ${eff.soothe} 張牌，或直接跳過。`,
      remaining: eff.soothe,
      sourceName,
    });
  }
  if (eff.seek) {
    const valid = state.market.row.filter(c => c && c.type === 'action' && (c.cost || 0) <= eff.seek);
    if (valid.length > 0) {
      queueChoice(state, {
        type: 'seek_market',
        titleZh: `【探測 SEEK ${eff.seek}】借用市場行動牌效果`,
        descZh: `選擇市場中 1 張費用 ≤ ${eff.seek} 的行動牌（不可選盟友），免費結算其上方主效果。`,
        maxCost: eff.seek,
        sourceName,
      });
    } else {
      addLog(state, `（${sourceName}）市場目前沒有費用 ≤ ${eff.seek} 的行動牌可供探測`, 'info');
    }
  }
  if (eff.riot) {
    const eligible = p.allies.filter(a => a.burning && !a.riotedThisTurn);
    if (eligible.length > 0) {
      queueChoice(state, {
        type: 'riot_ally',
        titleZh: `【煽動 RIOT】免燃燒金屬啟動盟友`,
        descZh: '依官方 FAQ，可免費啟動 1 位本回合尚未被煽動過的盟友（包含鉵金盟友）。',
        sourceName,
      });
    } else {
      addLog(state, `（${sourceName}）場上目前無可煽動的盟友`, 'info');
    }
  }
  if (eff.gainEliminated && state.market.eliminated.length > 0) {
    queueChoice(state, {
      type: 'gain_eliminated',
      titleZh: `【${sourceName}】從移除堆免費獲得 1 張牌`,
      descZh: '所選卡牌將加入你的棄牌堆。',
      sourceName,
    });
  }
  if (eff.gainMarketMaxCost) {
    const valid = state.market.row.filter(c => c && (c.cost || 0) <= eff.gainMarketMaxCost);
    if (valid.length > 0) {
      queueChoice(state, {
        type: 'gain_market_free',
        titleZh: `【${sourceName}】免費獲得市場卡牌（費用 ≤ ${eff.gainMarketMaxCost}）`,
        descZh: '所選卡牌將加入你的棄牌堆並立即補牌。',
        maxCost: eff.gainMarketMaxCost,
        sourceName,
      });
    }
  }
  if (eff.playEliminatedTop) {
    const valid = state.market.eliminated.filter(c => c && c.type === 'action' && c.primary?.effects);
    if (valid.length > 0) {
      queueChoice(state, {
        type: 'play_eliminated_top',
        titleZh: `【${sourceName}】結算移除堆行動牌上方效果`,
        descZh: '免費結算移除堆中任 1 張行動牌的主能力。',
        sourceName,
      });
    }
  }

  // Confrontation 4 Atium Instant Win!
  if (eff.instantWin) {
    state.status = 'victory';
    state.phase = 'gameover';
    state.endReason = '於【最終對決 Confrontation】投入 4 枚鉵金，徹底擊潰統御主！';
    addLog(state, `★★★ 榮耀勝利！${state.endReason}`, 'system');
    events.push({ type: 'victory' });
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

/**
 * Enumerates ALL legal ways to pay 1 unit of `neededMetal`.
 * Options:
 *  - { kind: 'burn_token', metal }
 *  - { kind: 'flare_token', metal }
 *  - { kind: 'burn_atium', asMetal: neededMetal }
 *  - { kind: 'card_as_metal', cardUid, cardName, metal: neededMetal, savant }
 */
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

  // Cards in hand with matching metal vial (Action / Training / Atium; NEVER Ally or Funding!)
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

/**
 * Play a card from hand:
 *  - Funding: plays immediately, +1 coin (no metal needed)
 *  - Ally: plays into persistent allies zone (no metal needed; can activate immediately if metal is burning!)
 *  - Action / Training: requires a valid `payment` matching card.primary.metal
 */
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
    addLog(state, `打出【${card.nameZh}】，獲得 ${card.coins || 1} 金幣`, 'market');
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
    addLog(state, `部署盟友【${card.nameZh}】（防禦 ${card.defense}）至場上！`, 'info');
    events.push({ type: 'deploy_ally', cardName: card.nameZh, metal: card.metal });
    return { ok: true, events };
  }

  // Action or Training card requires paying primary metal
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

  // Validate payment does not use the card itself
  if (payment.kind === 'card_as_metal' && payment.cardUid === card.uid) {
    return { ok: false, reason: '卡牌不可作為自身啟動的金屬來源', events: [] };
  }

  const payRes = executeMetalPayment(state, payment, card.nameZh);
  if (!payRes.ok) return payRes;
  events.push(...payRes.events);

  // Move card from hand to inPlay (re-find index because card_as_metal may have spliced earlier index!)
  const realIdx = state.player.hand.findIndex(c => c.uid === cardUid);
  const [played] = state.player.hand.splice(realIdx, 1);
  played.primaryActivated = true;
  played.secondaryActivated = false;
  played.secondaryMetalsPaid = 0;
  state.player.inPlay.push(played);

  addLog(state, `發動【${played.nameZh}】主能力`, 'allomancy');

  if (played.primary?.choice) {
    queueChoice(state, {
      type: 'card_effect_choice',
      titleZh: `【${played.nameZh}】選擇發動效果`,
      descZh: '此牌效果為二選一，請選擇欲結算項目。',
      sourceName: played.nameZh,
      choices: played.primary.choice,
    });
  } else if (played.primary?.effects) {
    events.push(...resolveEffects(state, played.primary.effects, played.nameZh).events);
  }

  return { ok: true, events };
}

/**
 * Feed 1 additional metal onto an already-played Action card to unlock its secondary ability (+METAL / +2 METAL / +3 ATIUM).
 * Enforces Rulebook p.10: Top ability must be activated first; multi-metal secondary fires only once full count is paid.
 */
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
    addLog(state, `⚡ 解鎖【${card.nameZh}】次級連鎖能力！`, 'allomancy');
    events.push(...resolveEffects(state, card.secondary.effects, `${card.nameZh} 次級`).events);
  } else {
    addLog(state, `【${card.nameZh}】次級充能進度 ${card.secondaryMetalsPaid}/${neededCount}`, 'allomancy');
  }
  return { ok: true, events };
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
    addLog(state, `發動【${ch.nameZh}】I 階專屬能力：${ch.tier1.summaryZh}`, 'allomancy');
    return { ok: true, events: [{ type: 'char_ability', tier: 1, metal: ch.metal }, ...resolveEffects(state, ch.tier1.effects, `${ch.nameZh} I階`).events] };
  }
  if (tier === 3) {
    p.tier3UsedThisTurn = true;
    addLog(state, `發動【${ch.nameZh}】III 階鉵金能力：${ch.tier3.summaryZh}`, 'allomancy');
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
    addLog(state, `【煽動 RIOT】免燃燒金屬啟動盟友【${ally.nameZh}】！`, 'allomancy');
    const res = resolveEffects(state, ally.burning.effects, `煽動 ${ally.nameZh}`);
    return { ok: true, events: [{ type: 'ally_activate', metal: 'zinc' }, ...res.events] };
  }

  const check = canActivateAlly(state, allyUid, { isSecondary });
  if (!check.ok) return { ok: false, reason: check.reason, events: [] };

  if (isSecondary) {
    ally.usedSecondaryThisTurn = true;
    addLog(state, `啟動盟友【${ally.nameZh}】進階燃燒能力`, 'allomancy');
    const res = resolveEffects(state, ally.secondaryBurning.effects, `${ally.nameZh} 進階`);
    return { ok: true, events: [{ type: 'ally_activate', metal: ally.metal }, ...res.events] };
  }

  ally.usedPrimaryThisTurn = true;
  addLog(state, `啟動盟友【${ally.nameZh}】能力`, 'allomancy');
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
    addLog(state, `【角色 II 階】花費 ${cost} 金幣購買並移除【${card.nameZh}】，免費結算其上方效果！`, 'market');
    if (card.primary?.choice) {
      queueChoice(state, {
        type: 'card_effect_choice',
        titleZh: `【II 階：${card.nameZh}】選擇發動效果`,
        descZh: '請選擇欲結算項目。',
        sourceName: card.nameZh,
        choices: card.primary.choice,
      });
    } else if (card.primary?.effects) {
      events.push(...resolveEffects(state, card.primary.effects, `II階 ${card.nameZh}`).events);
    }
  } else {
    state.player.discard.push(card);
    refillMarketSlot(state, slotIdx);
    addLog(state, `花費 ${cost} 金幣購買【${card.nameZh}】（加入棄牌堆）`, 'market');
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
  addLog(state, `花費 ${cost} 金幣從移除堆購回【${card.nameZh}】`, 'market');
  return { ok: true, events: [{ type: 'buy_card', cost, cardName: card.nameZh }] };
}

export function buyBoxing(state) {
  if (state.status !== 'playing') return { ok: false, reason: '遊戲已結束', events: [] };
  if (state.pendingChoices.length > 0) return { ok: false, reason: '請先完成待決選擇', events: [] };
  if (state.player.coins < 2) return { ok: false, reason: '購買拳幣需要 2 金幣', events: [] };
  state.player.coins -= 2;
  state.player.boxings += 1;
  addLog(state, `花費 2 金幣購買 1 枚拳幣（目前持有 ${state.player.boxings} 枚）`, 'market');
  return { ok: true, events: [{ type: 'buy_boxing' }] };
}

export function spendBoxing(state) {
  if (state.status !== 'playing') return { ok: false, reason: '遊戲已結束', events: [] };
  if (state.pendingChoices.length > 0) return { ok: false, reason: '請先完成待決選擇', events: [] };
  if (state.player.boxings <= 0) return { ok: false, reason: '沒有可用的拳幣', events: [] };
  state.player.boxings -= 1;
  state.player.coins += 1;
  addLog(state, `消耗 1 枚拳幣，獲得 1 金幣（剩餘拳幣 ${state.player.boxings}）`, 'market');
  return { ok: true, events: [{ type: 'gain_coins', amount: 1 }] };
}

/* ==================== COMBAT: ADVERSARY SHIELDS & LORD RULER ==================== */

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

/* ==================== PENDING INTERACTIVE CHOICE RESOLVER ==================== */

export function resolvePendingChoice(state, answer) {
  if (state.pendingChoices.length === 0) return { ok: false, reason: '目前無待決選擇', events: [] };
  const choice = state.pendingChoices.shift();
  const events = [];

  if (choice.type === 'cloud_reaction') {
    if (answer && answer.cardUid) {
      const idx = state.player.hand.findIndex(c => c.uid === answer.cardUid);
      if (idx >= 0) {
        const [card] = state.player.hand.splice(idx, 1);
        state.player.discard.push(card);
        const reduced = Math.max(0, choice.rawAmount - (card.offTurn?.cloud || 0));
        addLog(state, `【銅雲反應】棄置【${card.nameZh}】，將傷害由 ${choice.rawAmount} 降至 ${reduced}！`, 'allomancy');
        events.push({ type: 'cloud_block', amount: card.offTurn?.cloud || 0 });
        const dmgRes = applyIncomingDamageToPlayer(state, reduced, choice.sourceLabel, { skipCloudPrompt: true });
        events.push(...dmgRes.events);
      }
    } else {
      const dmgRes = applyIncomingDamageToPlayer(state, choice.rawAmount, choice.sourceLabel, { skipCloudPrompt: true });
      events.push(...dmgRes.events);
    }
  } else if (choice.type === 'card_effect_choice') {
    const picked = choice.choices[answer?.index ?? 0];
    if (picked?.effects) {
      addLog(state, `【${choice.sourceName}】選擇：${picked.labelZh}`, 'allomancy');
      events.push(...resolveEffects(state, picked.effects, choice.sourceName).events);
    }
  } else if (choice.type === 'push_market') {
    if (answer && answer.slotIdx !== undefined && answer.slotIdx !== null) {
      const card = state.market.row[answer.slotIdx];
      if (card) {
        state.market.eliminated.push(card);
        refillMarketSlot(state, answer.slotIdx);
        addLog(state, `【推擊 PUSH】從市場移除【${card.nameZh}】並補牌`, 'market');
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
        addLog(state, `【拉引 PULL】將【${card.nameZh}】從棄牌堆置於牌庫頂`, 'allomancy');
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
          addLog(state, `【撫慰 SOOTHE】永久移除【${card.nameZh}】`, 'allomancy');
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
        addLog(state, `【探測 SEEK】借用市場【${card.nameZh}】上方主效果！`, 'allomancy');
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
        addLog(state, `【${choice.sourceName}】從移除堆免費獲得【${card.nameZh}】`, 'market');
      }
    }
  } else if (choice.type === 'gain_market_free') {
    if (answer && answer.slotIdx !== undefined && answer.slotIdx !== null) {
      const card = state.market.row[answer.slotIdx];
      if (card && (card.cost || 0) <= choice.maxCost) {
        state.player.discard.push(card);
        refillMarketSlot(state, answer.slotIdx);
        addLog(state, `【${choice.sourceName}】免費獲得市場【${card.nameZh}】`, 'market');
      }
    }
  } else if (choice.type === 'play_eliminated_top') {
    if (answer && answer.cardUid) {
      const card = state.market.eliminated.find(c => c.uid === answer.cardUid);
      if (card && card.primary?.effects) {
        addLog(state, `【${choice.sourceName}】結算移除堆【${card.nameZh}】上方效果！`, 'allomancy');
        events.push(...resolveEffects(state, card.primary.effects, card.nameZh).events);
      }
    }
  } else if (choice.type === 'dominance_choice') {
    // Generic Dominance / Edict player choice (Flare vs Damage / Defeat Ally / Optional trade / Discard)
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
      addLog(state, `接受統御代價，獲得對應回報！`, 'allomancy');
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

  if (state.lordRuler.hp <= 0) {
    state.status = 'victory';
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

export function startPlayerTurn(state) {
  if (state.status !== 'playing') return { ok: false, events: [] };
  const p = state.player;
  const events = [];

  state.turn += 1;
  state.phase = 'player';
  p.coins = 0;
  p.combat = 0;
  p.missionPoints = 0;
  p.tier1UsedThisTurn = false;
  p.tier2UsedThisTurn = false;
  p.tier3UsedThisTurn = false;
  state.market.canBuyEliminatedThisTurn = false;
  state.lordRuler.shieldDamageReductionUsed = false;

  for (const ally of p.allies) {
    ally.usedPrimaryThisTurn = false;
    ally.usedSecondaryThisTurn = false;
    ally.riotedThisTurn = false;
  }

  addLog(state, `──── 第 ${state.turn} 回合開始 ────`, 'system');

  // 1) Advance 1 space right on Training Track (Rulebook p.17 & FAQ: Yes on Round 1!)
  const tr = advanceTraining(state, 1, { isTurnStart: true });
  events.push(...tr.events);

  // 2) Permanent Mission start-of-turn bonuses
  if (p.permCoinsBonus > 0) {
    p.coins += p.permCoinsBonus;
    addLog(state, `任務永久獎勵：獲得 ${p.permCoinsBonus} 金幣`, 'mission');
  }
  if (p.permCombatBonus > 0) {
    p.combat += p.permCombatBonus;
    addLog(state, `任務永久獎勵：獲得 ${p.permCombatBonus} 傷害`, 'mission');
  }

  // 3) Draw set-aside cards (Keeper / Noble FAQ: draw even if Keeper died!)
  if (p.pendingSetAsideDraw > 0) {
    const cnt = p.pendingSetAsideDraw;
    p.pendingSetAsideDraw = 0;
    const drawn = drawCards(state, cnt);
    if (drawn.length) addLog(state, `守望者／貴族預留效果：額外抽 ${drawn.length} 張牌`, 'info');
  }

  // 4) Pending start-of-turn discard from previous Edict
  if (p.pendingStartDiscard > 0 && p.hand.length > 0) {
    const cnt = Math.min(p.pendingStartDiscard, p.hand.length);
    p.pendingStartDiscard = 0;
    queueChoice(state, {
      type: 'dominance_choice',
      mode: 'discard_hand',
      titleZh: `【敕令餘波】棄置 ${cnt} 張手牌`,
      descZh: '選擇要棄置的手牌。',
      remainingDiscards: cnt,
    });
  }

  return { ok: true, events };
}

/**
 * End player turn:
 *  - Auto-apply remaining unspent combat to Lord Ruler if player opted in or already spent manually
 *  - Discard played non-Ally cards, cards-used-as-metal, and remaining hand
 *  - Cleanup metals (unflared return ready; flared stay flipped)
 *  - Draw 5 + permDrawBonus new cards
 *  - Execute Official Lord Ruler Phase (passed in as callback to keep modules cleanly separated)
 *  - Start next player turn (if game still active and no pending choices)
 */
export function endPlayerTurn(state, runLordRulerPhaseFn) {
  if (state.status !== 'playing') return { ok: false, reason: '遊戲已結束', events: [] };
  if (state.isResolvingLock) return { ok: false, reason: '正在結算回合，請稍候', events: [] };
  if (state.pendingChoices.length > 0) return { ok: false, reason: '請先完成目前待決選擇', events: [] };

  state.isResolvingLock = true;
  const events = [];
  try {
    const p = state.player;

    // 1) If player still has unspent combat, auto-direct it to Lord Ruler HP (convenient & faithful!)
    if (p.combat > 0) {
      const atkRes = attackLordRuler(state, p.combat);
      events.push(...atkRes.events);
      if (state.status !== 'playing') return { ok: true, events };
    }

    // 2) Active Adversaries' end-of-turn negative effects happen BEFORE drawing new hand (Rulebook p.19!)
    if (typeof runLordRulerPhaseFn === 'function') {
      const advEvents = runLordRulerPhaseFn(state, 'adversaries_end_of_turn');
      if (Array.isArray(advEvents)) events.push(...advEvents);
      if (state.status !== 'playing') return { ok: true, events };
    }

    // 3) Discard all cards in play (except Allies!), cardsUsedAsMetal, and remaining hand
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

    // 4) Return metal tokens (flared stay flipped)
    cleanupMetalsEndOfTurn(state);

    // 5) Draw 5 + permDrawBonus new hand
    const drawCount = 5 + (p.permDrawBonus || 0);
    drawCards(state, drawCount);
    addLog(state, `回合結束：棄置場上與剩餘手牌，抽取 ${drawCount} 張新手牌`, 'info');

    // 6) Lord Ruler draws & resolves top card of his 36-card deck (Rulebook p.19: after player draws new hand!)
    if (typeof runLordRulerPhaseFn === 'function') {
      const lrEvents = runLordRulerPhaseFn(state, 'draw_lord_ruler_card');
      if (Array.isArray(lrEvents)) events.push(...lrEvents);
    }

    // 7) Start next turn immediately if alive
    if (state.status === 'playing') {
      const nextTurnRes = startPlayerTurn(state);
      events.push(...nextTurnRes.events);
    }

    return { ok: true, events };
  } finally {
    state.isResolvingLock = false;
  }
}

export { refreshMetalWithCard };
