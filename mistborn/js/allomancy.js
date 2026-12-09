/**
 * Mistborn: The Deckbuilding Game — Allomancy Core State Machine
 * Strictly enforces Brotherwise Games Rulebook V1 + Official FAQ (Jan 2025):
 *  - Burn / Flare / Refresh token lifecycle
 *  - Card-as-Metal (paired metals, Savant bonus, unlimited per turn)
 *  - Atium wild token (counts as BOTH Atium and substituted metal, cannot be Flared)
 *  - Training Track milestones & Continuous Atium errata
 */

import { METALS, METAL_ORDER } from './icons.js';
import { TRAINING_TRACK } from './data.js';
import { addLog } from './state.js';

export function getEffectiveBurnLimit(state) {
  const p = state.player;
  const base = (p.baseBurnLimit || 0) + (p.permBurnBonus || 0);
  const penalty = (state.lordRuler?.adversaries || []).filter(a => a.effectType === 'reduce_burn_limit').length;
  if (base <= 0) return 0;
  return Math.max(1, base - penalty);
}

export function getRemainingTokenBurns(state) {
  return Math.max(0, getEffectiveBurnLimit(state) - state.player.tokenBurnsUsedThisTurn);
}

export function getCardMetalPairing(card) {
  if (!card) return [];
  if (card.type === 'ally' || card.type === 'funding') return [];
  if (card.metal === 'atium') return [...METAL_ORDER, 'atium'];
  const m = METALS[card.metal];
  return m && m.pairMetals ? [...m.pairMetals] : [];
}

export function isBurningMetal(state, metalId, minCount = 1) {
  return (state.player.burnedMetalCounts[metalId] || 0) >= minCount;
}

export function recordBurnedMetal(state, metalId, count = 1) {
  state.player.burnedMetalCounts[metalId] = (state.player.burnedMetalCounts[metalId] || 0) + count;
}

export function canBurnToken(state, metalId) {
  if (state.status !== 'playing') return { ok: false, reason: '遊戲已結束' };
  if (state.pendingChoices.length > 0) return { ok: false, reason: '請先完成目前待決選擇' };
  if (metalId === 'atium') return canBurnAtiumToken(state);
  const tok = state.player.metals[metalId];
  if (!tok) return { ok: false, reason: '無效的金屬種類' };
  if (tok.flared) return { ok: false, reason: `${METALS[metalId].zh}處於強燃翻面狀態，需先刷新` };
  if (tok.usedThisTurn) return { ok: false, reason: `${METALS[metalId].zh}本回合已使用過（每回合限用一次）` };
  if (getRemainingTokenBurns(state) <= 0) {
    return { ok: false, reason: `本回合一般燃燒次數已用盡（上限 ${getEffectiveBurnLimit(state)}），可改用強燃（Flare）或手牌充當金屬` };
  }
  return { ok: true, reason: '' };
}

export function canFlareToken(state, metalId) {
  if (state.status !== 'playing') return { ok: false, reason: '遊戲已結束' };
  if (state.pendingChoices.length > 0) return { ok: false, reason: '請先完成目前待決選擇' };
  if (metalId === 'atium') return { ok: false, reason: '官方規則：鉵金無法強燃（Flare）' };
  const tok = state.player.metals[metalId];
  if (!tok) return { ok: false, reason: '無效的金屬種類' };
  if (tok.flared) return { ok: false, reason: `${METALS[metalId].zh}已經處於強燃狀態，需先刷新` };
  if (tok.usedThisTurn) return { ok: false, reason: `${METALS[metalId].zh}本回合已燃燒過，不可再強燃` };
  return { ok: true, reason: '' };
}

export function canBurnAtiumToken(state) {
  if (state.status !== 'playing') return { ok: false, reason: '遊戲已結束' };
  if (state.pendingChoices.length > 0) return { ok: false, reason: '請先完成目前待決選擇' };
  if (state.player.atium <= 0) return { ok: false, reason: '沒有可用的鉵金指示物' };
  if (getRemainingTokenBurns(state) <= 0) {
    return { ok: false, reason: '鉵金無法強燃，需有剩餘一般燃燒次數方可使用（提示：可先強燃其他金屬保留燃燒次數）' };
  }
  return { ok: true, reason: '' };
}

/**
 * Burn a base metal token (consumes 1 regular token burn).
 */
export function burnToken(state, metalId, { contextLabel = '' } = {}) {
  const check = canBurnToken(state, metalId);
  if (!check.ok) return { ok: false, reason: check.reason, events: [] };

  const tok = state.player.metals[metalId];
  tok.usedThisTurn = true;
  tok.burnedThisTurn = true;
  state.player.tokenBurnsUsedThisTurn += 1;
  recordBurnedMetal(state, metalId, 1);

  const m = METALS[metalId];
  addLog(state, `燃燒【${m.zh} ${m.en}】${contextLabel ? `（${contextLabel}）` : '（空燒啟動效果）'}`, 'allomancy');
  return { ok: true, events: [{ type: 'burn', metal: metalId }] };
}

/**
 * Flare a base metal token (does NOT consume regular token burn; stays flipped until refreshed).
 */
export function flareToken(state, metalId, { contextLabel = '', bypassPending = false } = {}) {
  if (!bypassPending) {
    const check = canFlareToken(state, metalId);
    if (!check.ok) return { ok: false, reason: check.reason, events: [] };
  } else {
    const tok = state.player.metals[metalId];
    if (!tok || tok.flared) return { ok: false, reason: '該金屬已強燃或無效', events: [] };
  }

  const tok = state.player.metals[metalId];
  tok.flared = true;
  tok.usedThisTurn = true;
  tok.flaredThisTurn = true;
  recordBurnedMetal(state, metalId, 1);

  const m = METALS[metalId];
  addLog(state, `強燃【${m.zh} ${m.en}】${contextLabel ? `（${contextLabel}）` : ''}（翻面至刷新前不可再用）`, 'allomancy');
  return { ok: true, events: [{ type: 'flare', metal: metalId }] };
}

/**
 * Burn an Atium token (single use, consumes 1 regular token burn).
 * If used in place of another metal, counts as BOTH 'atium' AND targetMetal (Rulebook p.8).
 */
export function burnAtiumToken(state, asMetal = 'atium', { contextLabel = '' } = {}) {
  const check = canBurnAtiumToken(state);
  if (!check.ok) return { ok: false, reason: check.reason, events: [] };

  state.player.atium -= 1;
  state.player.tokenBurnsUsedThisTurn += 1;
  state.player.atiumBurnedThisTurn += 1;
  recordBurnedMetal(state, 'atium', 1);
  if (asMetal && asMetal !== 'atium') {
    recordBurnedMetal(state, asMetal, 1);
  }

  const label = asMetal && asMetal !== 'atium'
    ? `燃燒【鉵金】作為【${METALS[asMetal]?.zh || asMetal}】${contextLabel ? `（${contextLabel}）` : ''}`
    : `燃燒【鉵金 ATIUM】${contextLabel ? `（${contextLabel}）` : ''}`;
  addLog(state, label, 'allomancy');
  return { ok: true, events: [{ type: 'burn', metal: 'atium', asMetal }] };
}

/**
 * Check if a hand card can be used sideways as a metal source.
 */
export function canUseCardAsMetal(state, cardUid, targetMetal) {
  if (state.status !== 'playing') return { ok: false, reason: '遊戲已結束' };
  const card = state.player.hand.find(c => c.uid === cardUid);
  if (!card) return { ok: false, reason: '該卡牌不在手牌中' };
  if (card.type === 'ally') return { ok: false, reason: '官方規則：盟友卡不可作為金屬使用' };
  if (card.type === 'funding') return { ok: false, reason: '資金卡沒有金屬藥瓶，不可作為金屬使用' };
  const pairing = getCardMetalPairing(card);
  if (targetMetal && !pairing.includes(targetMetal)) {
    return { ok: false, reason: `【${card.nameZh}】的藥瓶無法提供【${METALS[targetMetal]?.zh || targetMetal}】` };
  }
  return { ok: true, reason: '', card, pairing };
}

/**
 * Use a hand card sideways as a metal (unlimited per turn; triggers Savant if any).
 * Note: Caller (rules.js) applies Savant effects returned in savantEffects.
 */
export function useCardAsMetal(state, cardUid, targetMetal, { contextLabel = '' } = {}) {
  const check = canUseCardAsMetal(state, cardUid, targetMetal);
  if (!check.ok) return { ok: false, reason: check.reason, events: [], savantEffects: null };

  const idx = state.player.hand.findIndex(c => c.uid === cardUid);
  const [card] = state.player.hand.splice(idx, 1);
  card.usedAsMetalFor = targetMetal;
  state.player.cardsUsedAsMetal.push(card);
  recordBurnedMetal(state, targetMetal, 1);
  if (card.metal === 'atium' && targetMetal !== 'atium') {
    recordBurnedMetal(state, 'atium', 1);
  }

  const m = METALS[targetMetal];
  addLog(
    state,
    `將手牌【${card.nameZh}】橫置作為【${m?.zh || targetMetal}】金屬燃燒${contextLabel ? `（${contextLabel}）` : ''}${card.savant ? '，觸發專家效果！' : ''}`,
    'allomancy'
  );

  return {
    ok: true,
    card,
    savantEffects: card.savant?.effects || null,
    events: [{ type: 'burn_card', metal: targetMetal, cardName: card.nameZh }],
  };
}

/**
 * Check if a hand card can be discarded to refresh a specific Flared metal token.
 */
export function canRefreshWithCard(state, cardUid, metalId) {
  if (state.status !== 'playing') return { ok: false, reason: '遊戲已結束' };
  const card = state.player.hand.find(c => c.uid === cardUid);
  if (!card) return { ok: false, reason: '該卡牌不在手牌中' };
  if (card.type === 'ally') return { ok: false, reason: '官方規則：盟友卡不可用於刷新金屬' };
  if (card.type === 'funding') return { ok: false, reason: '資金卡無法刷新金屬' };
  const tok = state.player.metals[metalId];
  if (!tok) return { ok: false, reason: '無效的金屬種類' };
  if (!tok.flared) return { ok: false, reason: `${METALS[metalId].zh}並未強燃，無須刷新` };
  const pairing = getCardMetalPairing(card);
  if (!pairing.includes(metalId)) {
    return { ok: false, reason: `【${card.nameZh}】的藥瓶與【${METALS[metalId].zh}】不符` };
  }
  return { ok: true, reason: '', card };
}

/**
 * Discard a card from hand to refresh a Flared metal token (does NOT count as Burning).
 */
export function refreshMetalWithCard(state, cardUid, metalId) {
  const check = canRefreshWithCard(state, cardUid, metalId);
  if (!check.ok) return { ok: false, reason: check.reason, events: [] };

  const idx = state.player.hand.findIndex(c => c.uid === cardUid);
  const [card] = state.player.hand.splice(idx, 1);
  state.player.discard.push(card);
  state.player.metals[metalId].flared = false;
  // Note: usedThisTurn remains untouched per FAQ (cannot Flare -> Refresh -> Reuse same turn)

  addLog(state, `棄置【${card.nameZh}】刷新強燃中的【${METALS[metalId].zh}】`, 'allomancy');
  return { ok: true, events: [{ type: 'refresh', metal: metalId }] };
}

/**
 * Refresh any flared metal directly via card/mission/mists-rise effect.
 */
export function refreshMetalFree(state, metalId) {
  const tok = state.player.metals[metalId];
  if (!tok || !tok.flared) return { ok: false, reason: '該金屬未處於強燃狀態', events: [] };
  tok.flared = false;
  addLog(state, `效果刷新強燃中的【${METALS[metalId].zh}】`, 'allomancy');
  return { ok: true, events: [{ type: 'refresh', metal: metalId }] };
}

export function refreshAllFlaredMetals(state) {
  const refreshed = [];
  for (const m of METAL_ORDER) {
    if (state.player.metals[m].flared) {
      state.player.metals[m].flared = false;
      refreshed.push(m);
    }
  }
  if (refreshed.length > 0) {
    addLog(state, `刷新全部強燃金屬（共 ${refreshed.length} 枚）`, 'allomancy');
  }
  return refreshed;
}

export function getFlaredMetals(state) {
  return METAL_ORDER.filter(m => state.player.metals[m].flared);
}

export function getUnflaredMetals(state) {
  return METAL_ORDER.filter(m => !state.player.metals[m].flared);
}

export function getAvailableMetalsToFlare(state, { allowUsedThisTurn = false } = {}) {
  return METAL_ORDER.filter(m => {
    const tok = state.player.metals[m];
    if (tok.flared) return false;
    if (!allowUsedThisTurn && tok.usedThisTurn) return false;
    return true;
  });
}

/**
 * Advance Training Track by `steps` (Rulebook p.12 + FAQ Continuous Atium + Inquisitor Seeker block).
 */
export function advanceTraining(state, steps = 1, { isTurnStart = false } = {}) {
  const p = state.player;
  const events = [];

  // Inquisitor Seeker blocks turn-start training if past Tier II (step > 9)
  if (isTurnStart && p.trainingStep > 9) {
    const blocker = (state.lordRuler?.adversaries || []).find(a => a.effectType === 'block_training_past_t2');
    if (blocker) {
      addLog(state, `受【${blocker.nameZh}·${blocker.subtitleZh}】壓制，回合開始無法推進訓練軌！`, 'lord_ruler');
      return { ok: false, blocked: true, events };
    }
  }

  const maxStep = TRAINING_TRACK.length - 1;
  for (let i = 0; i < steps; i++) {
    if (p.trainingStep >= maxStep) {
      if (p.continuousAtium) {
        p.atium += 1;
        addLog(state, '訓練軌【持續鉵金】觸發：獲得 1 枚鉵金！', 'allomancy');
        events.push({ type: 'train_atium' });
      }
      continue;
    }

    p.trainingStep += 1;
    const node = TRAINING_TRACK[p.trainingStep];
    events.push({ type: 'train', step: p.trainingStep, label: node.labelZh });

    if (node.reward) {
      switch (node.reward.type) {
        case 'burn':
          p.baseBurnLimit += 1;
          addLog(state, `訓練軌推進至第 ${p.trainingStep} 格：每回合金屬燃燒上限 +1（目前 ${getEffectiveBurnLimit(state)}）！`, 'allomancy');
          break;
        case 'tier':
          p.unlockedTiers[node.reward.tier] = true;
          addLog(state, `訓練軌解鎖角色【${['', 'I', 'II', 'III'][node.reward.tier]} 階能力】！`, 'allomancy');
          break;
        case 'atium':
          p.atium += 1;
          addLog(state, `訓練軌里程碑獎勵：獲得 1 枚【鉵金】！`, 'allomancy');
          break;
        case 'continuous_atium':
          p.continuousAtium = true;
          p.atium += 1;
          addLog(state, `訓練軌登頂！解鎖【持續鉵金】並立即獲得 1 枚鉵金！`, 'allomancy');
          break;
      }
    } else if (!isTurnStart) {
      addLog(state, `訓練軌推進至第 ${p.trainingStep} 格`, 'allomancy');
    }
  }

  return { ok: true, blocked: false, events };
}

/**
 * End-of-turn metal cleanup:
 * Unflared metals return to track ready; Flared metals stay flipped; Atium returns to supply.
 */
export function cleanupMetalsEndOfTurn(state) {
  const p = state.player;
  for (const m of METAL_ORDER) {
    const tok = p.metals[m];
    tok.usedThisTurn = false;
    tok.burnedThisTurn = false;
    tok.flaredThisTurn = false;
    // tok.flared persists across turns until refreshed!
  }
  p.tokenBurnsUsedThisTurn = 0;
  p.burnedMetalCounts = {};
  p.atiumBurnedThisTurn = 0;
}
