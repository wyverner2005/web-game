/**
 * Mistborn: The Deckbuilding Game — Official Lord Ruler & Dominance Track Engine (V1 Solo)
 * Driven strictly by the 36-card Challenge Deck + 6 Official Dominance Tracks (Rulebook pp. 18-20 & PnP PDF).
 */

import { DOMINANCE_TRACKS, FUNDING_CARD_DEF } from './data.js';
import { addLog } from './state.js';
import {
  refreshAllFlaredMetals,
  getUnflaredMetals,
  flareToken,
} from './allomancy.js';
import {
  applyIncomingDamageToPlayer,
  refillMarketSlot,
  drawCards,
  healPlayer,
  queueChoice,
  checkVictoryOrDefeat,
} from './rules.js';

export function getDominanceTrack(state) {
  return DOMINANCE_TRACKS[state.lordRuler.difficultyId] || DOMINANCE_TRACKS.standard_a;
}

export function getCurrentDominanceRow(state) {
  const track = getDominanceTrack(state);
  const idx = Math.min(state.lordRuler.dominanceRowIndex, track.rows.length - 1);
  return track.rows[idx];
}

/**
 * Main callback invoked by rules.js endPlayerTurn at the two official timings:
 *  1) 'adversaries_end_of_turn' (before player discards & draws)
 *  2) 'draw_lord_ruler_card'    (after player draws new hand)
 */
export function runLordRulerPhase(state, stage) {
  if (state.status !== 'playing') return [];
  if (stage === 'adversaries_end_of_turn') {
    return resolveActiveAdversariesEndOfTurn(state);
  }
  if (stage === 'draw_lord_ruler_card') {
    return drawAndResolveLordRulerCard(state);
  }
  return [];
}

function resolveActiveAdversariesEndOfTurn(state) {
  const events = [];
  const X = state.lordRuler.dominanceValue;
  const advs = [...state.lordRuler.adversaries];

  for (const adv of advs) {
    if (state.status !== 'playing') break;
    const label = `${adv.nameZh}·${adv.subtitleZh}`;

    switch (adv.effectType) {
      case 'damage_flat': {
        const res = applyIncomingDamageToPlayer(state, adv.effectVal || 4, label);
        events.push(...res.events);
        break;
      }
      case 'damage_2x': {
        const res = applyIncomingDamageToPlayer(state, 2 * X, `${label} (2X=${2 * X})`);
        events.push(...res.events);
        break;
      }
      case 'damage_x_plus_2': {
        const res = applyIncomingDamageToPlayer(state, X + 2, `${label} (X+2=${X + 2})`);
        events.push(...res.events);
        break;
      }
      case 'kill_ally_or_damage': {
        if (state.player.allies.length > 0) {
          queueChoice(state, {
            type: 'dominance_choice',
            mode: 'ally_or_damage',
            titleZh: `【${label}】回合結束威脅`,
            descZh: `須擊敗 1 位盟友，否則承受 ${adv.effectVal || 4} 點傷害。`,
            damage: adv.effectVal || 4,
            sourceLabel: label,
          });
        } else {
          const res = applyIncomingDamageToPlayer(state, adv.effectVal || 4, label);
          events.push(...res.events);
        }
        break;
      }
      case 'lose_boxing_or_damage': {
        if (state.player.boxings > 0) {
          state.player.boxings -= 1;
          addLog(state, `【${label}】徵收 1 枚拳幣（免受傷害）`, 'lord_ruler');
        } else {
          const res = applyIncomingDamageToPlayer(state, adv.effectVal || 3, label);
          events.push(...res.events);
        }
        break;
      }
      case 'flare_or_damage_adv': {
        const unflared = getUnflaredMetals(state);
        if (unflared.length > 0) {
          queueChoice(state, {
            type: 'dominance_choice',
            mode: 'flare_or_damage',
            titleZh: `【${label}】壓迫強燃`,
            descZh: `須強燃 1 種金屬，否則承受 ${adv.effectVal || 3} 點傷害。`,
            damage: adv.effectVal || 3,
            remainingFlares: 1,
            sourceLabel: label,
          });
        } else {
          const res = applyIncomingDamageToPlayer(state, adv.effectVal || 3, label);
          events.push(...res.events);
        }
        break;
      }
      default:
        // Passive ongoing adversaries (block_training_past_t2, tax_coins, reduce_burn_limit)
        break;
    }
  }
  return events;
}

export function drawAndResolveLordRulerCard(state) {
  const events = [];
  const lr = state.lordRuler;

  // Official Solo Loss Condition #1 (Rulebook p.20): Lord Ruler deck runs out!
  if (lr.deck.length === 0) {
    state.status = 'defeat';
    state.phase = 'gameover';
    state.endReason = '統御主 36 張挑戰牌庫已抽盡！時間耗盡，起義軍行動失敗。';
    addLog(state, `✕ 戰敗！${state.endReason}`, 'system');
    events.push({ type: 'defeat' });
    return events;
  }

  const card = lr.deck.shift();
  lr.lastDrawnCard = card;

  if (card.type === 'adversary') {
    card.brokenShields = card.shields.map(() => false);
    lr.adversaries.push(card);
    addLog(state, `⚠ 統御主派出爪牙【${card.nameZh}·${card.subtitleZh}】（護盾：${card.shields.join('/')}），下回合起生效！`, 'lord_ruler');
    events.push({ type: 'lr_adversary', card });
    return events;
  }

  // Otherwise Edict: resolve A -> B -> C -> D strictly in order!
  lr.lastEdict = card;
  lr.discard.push(card);
  addLog(state, `❖ 統御主頒布【${card.nameZh} ${card.cardNo}】！`, 'lord_ruler');
  events.push({ type: 'lr_edict', card });

  // A: Dominance Up (1-2 times)
  const steps = card.dominanceUp || 1;
  for (let i = 0; i < steps; i++) {
    events.push(...advanceDominance(state));
  }

  // B: Edict Extra Effect (X = current Dominance value)
  if (state.status === 'playing') {
    events.push(...resolveEdictExtraEffect(state, card));
  }

  // C: Lord Ruler Healing (+10 HP per uncompleted mission, max 48)
  const uncompleted = state.missions.filter(m => !m.completed).length;
  if (uncompleted > 0 && lr.hp > 0 && lr.hp < lr.maxHp) {
    const healAmt = uncompleted * (card.healPerMission || 10);
    const before = lr.hp;
    lr.hp = Math.min(lr.maxHp, lr.hp + healAmt);
    const actual = lr.hp - before;
    if (actual > 0) {
      addLog(state, `【敕令 C】尚有 ${uncompleted} 項未完成任務，統御主回復 ${actual} 點生命（${lr.hp}/${lr.maxHp}）`, 'lord_ruler');
      events.push({ type: 'lr_heal', amount: actual });
    }
  } else if (uncompleted === 0) {
    addLog(state, '【敕令 C】三項任務皆已完成，統御主無法回復生命！', 'mission');
  }

  // D: Market Clearing (eliminate 2 marked slots & refill immediately)
  const clearedNames = [];
  const slots = card.marketClearSlots || [];
  slots.forEach((shouldClear, idx) => {
    if (shouldClear && state.market.row[idx]) {
      const removed = state.market.row[idx];
      clearedNames.push(removed.nameZh);
      state.market.eliminated.push(removed);
      refillMarketSlot(state, idx);
    }
  });
  if (clearedNames.length > 0) {
    addLog(state, `【敕令 D】統御主清除市場牌：${clearedNames.join('、')} 並立即補牌`, 'market');
  }

  checkVictoryOrDefeat(state);
  return events;
}

/**
 * Advance Dominance Track by 1 row, updating X and resolving the revealed official row effect.
 */
export function advanceDominance(state) {
  const events = [];
  const track = getDominanceTrack(state);
  const lr = state.lordRuler;

  if (lr.dominanceRowIndex >= track.rows.length - 1) {
    // Overflow!
    const lastRow = track.rows[track.rows.length - 1];
    const ovDmg = lastRow.action?.overflowDamage || 10;
    addLog(state, `【統御溢位 X=${lr.dominanceValue}】統御軌已達終點，承受 ${ovDmg} 點溢位傷害！`, 'lord_ruler');
    events.push({ type: 'dominance_up', value: lr.dominanceValue, overflow: true });
    events.push(...applyIncomingDamageToPlayer(state, ovDmg, '統御軌溢位').events);
    return events;
  }

  lr.dominanceRowIndex += 1;
  const row = track.rows[lr.dominanceRowIndex];
  lr.dominanceValue = row.dom;
  if (row.flip) lr.flipped = true;

  addLog(state, `▲ 統御軌推進至第 ${lr.dominanceRowIndex + 1} 格（X=${row.dom}）：${row.textZh}`, 'lord_ruler');
  events.push({ type: 'dominance_up', value: row.dom, rowText: row.textZh });

  const act = row.action || { type: 'none' };
  const p = state.player;

  switch (act.type) {
    case 'none':
      break;
    case 'damage':
      events.push(...applyIncomingDamageToPlayer(state, act.amount, '統御軌道').events);
      break;
    case 'damage_and_atium':
      events.push(...applyIncomingDamageToPlayer(state, act.damage, '統御軌道').events);
      if (state.status === 'playing') {
        p.atium += act.atium || 1;
        addLog(state, `統御軌事件：獲得 ${act.atium || 1} 枚鉵金！`, 'allomancy');
      }
      break;
    case 'flare_or_damage': {
      const unflared = getUnflaredMetals(state);
      if (unflared.length >= (act.flares || 1)) {
        queueChoice(state, {
          type: 'dominance_choice',
          mode: 'flare_or_damage',
          titleZh: '【統御事件】強燃金屬或承受傷害',
          descZh: row.textZh,
          damage: act.damage,
          remainingFlares: act.flares || 1,
          sourceLabel: '統御軌道',
        });
      } else {
        events.push(...applyIncomingDamageToPlayer(state, act.damage, '統御軌道（無法強燃）').events);
      }
      break;
    }
    case 'defeat_ally':
      if (p.allies.length === 1) {
        const [dead] = p.allies.splice(0, 1);
        p.discard.push(dead);
        addLog(state, `統御事件：擊敗唯一盟友【${dead.nameZh}】`, 'lord_ruler');
      } else if (p.allies.length > 1) {
        queueChoice(state, {
          type: 'dominance_choice',
          mode: 'defeat_ally_only',
          titleZh: '【統御事件】必須擊敗 1 位盟友',
          descZh: row.textZh,
          sourceLabel: '統御軌道',
        });
      }
      break;
    case 'defeat_highest_ally':
    case 'defeat_highest_and_damage':
      if (p.allies.length > 0) {
        let bestIdx = 0;
        for (let i = 1; i < p.allies.length; i++) {
          if ((p.allies[i].cost || 0) > (p.allies[bestIdx].cost || 0)) bestIdx = i;
        }
        const [dead] = p.allies.splice(bestIdx, 1);
        p.discard.push(dead);
        addLog(state, `統御事件：費用最高的盟友【${dead.nameZh}】（費用 ${dead.cost}）被擊敗！`, 'lord_ruler');
      }
      if (act.damage) {
        events.push(...applyIncomingDamageToPlayer(state, act.damage, '統御軌道').events);
      }
      break;
    case 'damage_and_defeat_ally':
      events.push(...applyIncomingDamageToPlayer(state, act.damage, '統御軌道').events);
      if (state.status === 'playing' && p.allies.length > 0) {
        const [dead] = p.allies.splice(0, 1);
        p.discard.push(dead);
        addLog(state, `統御事件：盟友【${dead.nameZh}】同時被擊敗！`, 'lord_ruler');
      }
      break;
    case 'flare_or_defeat_ally':
    case 'per_adv_flare_or_ally': {
      const times = act.type === 'per_adv_flare_or_ally' ? lr.adversaries.length : (act.times || 1);
      for (let t = 0; t < times; t++) {
        const unflared = getUnflaredMetals(state);
        if (unflared.length > 0 || p.allies.length > 0) {
          queueChoice(state, {
            type: 'dominance_choice',
            mode: 'flare_or_ally',
            titleZh: `【統御事件】強燃金屬或擊敗盟友 (${t + 1}/${times})`,
            descZh: row.textZh,
            remainingFlares: 1,
            sourceLabel: '統御軌道',
          });
        }
      }
      break;
    }
    case 'flare_or_extra_lr': {
      const unflared = getUnflaredMetals(state);
      if (unflared.length >= (act.flares || 1)) {
        for (let f = 0; f < (act.flares || 1); f++) {
          const m = getUnflaredMetals(state)[0];
          if (m) flareToken(state, m, { contextLabel: '抵禦額外統御牌', bypassPending: true });
        }
      } else {
        addLog(state, '無法強燃足夠金屬，額外抽取 1 張統御主挑戰牌！', 'lord_ruler');
        events.push(...drawAndResolveLordRulerCard(state));
      }
      break;
    }
    case 'optional_damage_draw':
      queueChoice(state, {
        type: 'dominance_choice',
        mode: 'optional_trade',
        titleZh: '【統御抉擇】以血換牌',
        descZh: row.textZh,
        damage: act.damage,
        tradeDraw: act.draw,
        acceptLabelZh: `承受 ${act.damage} 傷害並抽 ${act.draw} 張牌`,
        sourceLabel: '統御抉擇',
      });
      break;
    case 'optional_damage_refresh':
      queueChoice(state, {
        type: 'dominance_choice',
        mode: 'optional_trade',
        titleZh: '【統御抉擇】承受傷害以刷新金屬',
        descZh: row.textZh,
        damage: act.damage,
        tradeRefresh: act.refresh,
        acceptLabelZh: `承受 ${act.damage} 傷害並刷新至多 ${act.refresh} 枚金屬`,
        sourceLabel: '統御抉擇',
      });
      break;
    case 'optional_damage_boxings':
      queueChoice(state, {
        type: 'dominance_choice',
        mode: 'optional_trade',
        titleZh: '【統御抉擇】承受傷害以換取拳幣',
        descZh: row.textZh,
        damage: act.damage,
        tradeBoxings: act.boxings,
        acceptLabelZh: `承受 ${act.damage} 傷害並獲得 ${act.boxings} 枚拳幣`,
        sourceLabel: '統御抉擇',
      });
      break;
    case 'damage_per_unflared': {
      const cnt = getUnflaredMetals(state).length;
      if (cnt > 0) events.push(...applyIncomingDamageToPlayer(state, cnt, `統御軌（${cnt} 枚未強燃金屬）`).events);
      break;
    }
    case 'damage_per_flared': {
      const flaredCnt = 8 - getUnflaredMetals(state).length;
      const dmg = flaredCnt * (act.perFlared || 3);
      if (dmg > 0) events.push(...applyIncomingDamageToPlayer(state, dmg, `統御軌（${flaredCnt} 枚強燃金屬）`).events);
      break;
    }
    case 'damage_per_adv': {
      const dmg = lr.adversaries.length * (act.perAdv || 3);
      if (dmg > 0) events.push(...applyIncomingDamageToPlayer(state, dmg, `統御軌（${lr.adversaries.length} 名爪牙）`).events);
      break;
    }
    case 'damage_per_adv_shield': {
      const intact = lr.adversaries.reduce((s, a) => s + a.brokenShields.filter(b => !b).length, 0);
      const dmg = intact * (act.perShield || 4);
      if (dmg > 0) events.push(...applyIncomingDamageToPlayer(state, dmg, `統御軌（${intact} 面爪牙護盾）`).events);
      break;
    }
    case 'per_ally_defeat_or_damage': {
      const dmg = p.allies.length * (act.damage || 3);
      if (dmg > 0) events.push(...applyIncomingDamageToPlayer(state, dmg, '統御軌（盟友檢定）').events);
      break;
    }
    case 'defeat_ally_per_adv': {
      const cnt = Math.min(lr.adversaries.length, p.allies.length);
      for (let i = 0; i < cnt; i++) {
        const [dead] = p.allies.splice(0, 1);
        p.discard.push(dead);
        addLog(state, `統御事件：爪牙擊敗盟友【${dead.nameZh}】`, 'lord_ruler');
      }
      break;
    }
    case 'clear_adv_shields':
      lr.adversaries.forEach(a => { a.brokenShields = a.shields.map(() => false); });
      if (lr.adversaries.length > 0) addLog(state, '統御事件：所有爪牙已擊破護盾全部重置！', 'lord_ruler');
      break;
    case 'revive_adversary': {
      const idx = lr.discard.findIndex(c => c.type === 'adversary');
      if (idx >= 0) {
        const [revived] = lr.discard.splice(idx, 1);
        revived.brokenShields = revived.shields.map(() => false);
        lr.adversaries.push(revived);
        addLog(state, `統御事件：已擊敗的爪牙【${revived.nameZh}】復活回到場上！`, 'lord_ruler');
      }
      break;
    }
    case 'market_gambit': {
      if (state.market.deck.length >= 2) {
        const a = state.market.deck.shift();
        const b = state.market.deck.shift();
        // Keep cheaper one to minimize damage automatically (or user gets stronger card)
        const kept = (a.cost || 0) <= (b.cost || 0) ? a : b;
        const elim = kept === a ? b : a;
        p.discard.push(kept);
        state.market.eliminated.push(elim);
        const dmg = (kept.cost || 0) * (act.multiplier || 2);
        addLog(state, `統御賭注：獲得【${kept.nameZh}】（移除【${elim.nameZh}】），承受 ${dmg} 點傷害`, 'lord_ruler');
        events.push(...applyIncomingDamageToPlayer(state, dmg, '統御賭注').events);
      }
      break;
    }
    case 'funding_or_damage': {
      const elimFundIdx = state.market.eliminated.findIndex(c => c.type === 'funding');
      if (elimFundIdx >= 0) {
        const [f] = state.market.eliminated.splice(elimFundIdx, 1);
        p.deck.unshift(f);
        addLog(state, '統御事件：1 張被移除的【資金】牌回到你的牌庫頂', 'lord_ruler');
      } else {
        // If no eliminated funding exists, take damage
        events.push(...applyIncomingDamageToPlayer(state, act.damage || 3, '統御軌道').events);
      }
      break;
    }
    case 'draw_then_discard': {
      drawCards(state, act.draw || 2);
      const discCnt = Math.min(act.discard || 2, p.hand.length);
      if (discCnt > 0) {
        queueChoice(state, {
          type: 'dominance_choice',
          mode: 'discard_hand',
          titleZh: `【統御事件】已抽 ${act.draw || 2} 張牌，請棄置 ${discCnt} 張手牌`,
          descZh: row.textZh,
          remainingDiscards: discCnt,
        });
      }
      break;
    }
    case 'mists_rise_refresh':
    case 'mists_rise_refresh_soothe':
      refreshAllFlaredMetals(state);
      events.push({ type: 'mists_rise' });
      if (act.type === 'mists_rise_refresh_soothe' && p.discard.length > 0) {
        queueChoice(state, {
          type: 'soothe_eliminate',
          titleZh: '【迷霧升起】可從棄牌堆移除 1 張牌',
          descZh: '選擇棄牌堆 1 張牌永久移除（或跳過）。',
          remaining: 1,
          sourceName: '迷霧升起',
        });
      }
      break;
    case 'mists_rise_refresh_atium':
      refreshAllFlaredMetals(state);
      p.atium += 1;
      addLog(state, '【迷霧升起】刷新全部金屬並獲得 1 枚鉵金！', 'allomancy');
      events.push({ type: 'mists_rise' });
      break;
    case 'mists_rise_refresh_or_slay':
      refreshAllFlaredMetals(state);
      events.push({ type: 'mists_rise' });
      break;
    case 'mists_rise_extreme':
      refreshAllFlaredMetals(state);
      healPlayer(state, 16);
      events.push({ type: 'mists_rise' });
      break;
  }

  return events;
}

function resolveEdictExtraEffect(state, card) {
  const events = [];
  const X = state.lordRuler.dominanceValue;
  const label = `敕令 B (${card.cardNo})`;

  switch (card.extraType) {
    case 'none':
      break;
    case 'damage_x':
      events.push(...applyIncomingDamageToPlayer(state, X, `${label} X=${X}`).events);
      break;
    case 'damage_x_plus_1':
      events.push(...applyIncomingDamageToPlayer(state, X + 1, `${label} X+1=${X + 1}`).events);
      break;
    case 'damage_x_plus_2':
      events.push(...applyIncomingDamageToPlayer(state, X + 2, `${label} X+2=${X + 2}`).events);
      break;
    case 'damage_2x':
      events.push(...applyIncomingDamageToPlayer(state, 2 * X, `${label} 2X=${2 * X}`).events);
      break;
    case 'flare_1':
    case 'flare_x': {
      const need = card.extraType === 'flare_1' ? 1 : X;
      const avail = getUnflaredMetals(state);
      const canFlareCnt = Math.min(need, avail.length);
      const deficit = need - canFlareCnt;
      if (canFlareCnt > 0) {
        queueChoice(state, {
          type: 'dominance_choice',
          mode: 'flare_only',
          titleZh: `【敕令 B】強燃 ${canFlareCnt} 種金屬`,
          descZh: `敕令要求強燃 ${need} 種金屬${deficit > 0 ? `（缺少 ${deficit} 種已改為 ${deficit * 3} 點傷害）` : ''}。`,
          remainingFlares: canFlareCnt,
          sourceLabel: label,
        });
      }
      if (deficit > 0) {
        events.push(...applyIncomingDamageToPlayer(state, deficit * 3, `${label}（無法強燃代償）`).events);
      }
      break;
    }
    case 'discard_1':
      state.player.pendingStartDiscard += 1;
      addLog(state, '【敕令 B】下回合開始時須棄置 1 張手牌', 'lord_ruler');
      break;
    case 'defeat_ally_or_dmg':
      if (state.player.allies.length > 0) {
        queueChoice(state, {
          type: 'dominance_choice',
          mode: 'ally_or_damage',
          titleZh: `【敕令 B】擊敗 1 位盟友或承受 ${X} 點傷害`,
          descZh: card.extraEffectZh,
          damage: X,
          sourceLabel: label,
        });
      } else {
        events.push(...applyIncomingDamageToPlayer(state, X, label).events);
      }
      break;
    case 'lose_boxing_or_dmg':
      if (state.player.boxings > 0) {
        state.player.boxings -= 1;
        addLog(state, '【敕令 B】繳交 1 枚拳幣抵消傷害', 'lord_ruler');
      } else {
        events.push(...applyIncomingDamageToPlayer(state, 3, label).events);
      }
      break;
  }
  return events;
}
