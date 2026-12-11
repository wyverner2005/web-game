// Shared Action View Model (V3.6.1)
// Single source of truth for Focus Card legality, costs, targets, confirm bar,
// inspector controls, and enhanced combat preview across Desktop & Mobile.

import { FOCUS_TYPES, FOCUS_CARD_MAP } from '../data/focus-cards.js';
import { WONDER_MAP } from '../data/wonders.js';
import { DISTRICT_MAP } from '../data/cards-extra.js';
import {
  getEffectiveSlot, getPlayerFocusSlot,
  getLegalCultureTargets, getLegalCityTargets, getLegalWonderOptions,
  getLegalDistrictTargets, getLegalReinforceTargets,
  getLegalCaravanMoves, getLegalArmyMoves, getBaseMilitaryAttackTargets,
  computeCombatPreview,
} from '../engine/rules.js';

export const ROMAN = ['', 'I', 'II', 'III', 'IV'];
const TERRAIN_NAMES = ['', '草原', '丘陵', '森林', '沙漠', '山脈'];

/**
 * Evaluate real rules-engine availability for a single focus card.
 * Distinguishes:
 * - 'not_my_turn': Not player's turn / pending modal / game over
 * - 'locked': Another focus action is partially settled or a wonder bonus locks another card
 * - 'ready': At least one legal target / buildable option right now (without extra tokens)
 * - 'needs_tokens': No base target, but spending held trade/city-state tokens unlocks a legal action
 * - 'empty_reset': No legal target even with tokens, but official rules allow empty-reset
 */
export function evaluateFocusCardAvailability(state, player, focusType, uiState = {}) {
  const sl = getPlayerFocusSlot(player, focusType);
  if (!sl) {
    return {
      status: 'not_my_turn',
      canActNow: false,
      needsTokens: false,
      canEmptyReset: false,
      statusLabel: '無法使用',
      shortBadge: '',
      legalCount: 0,
      details: {},
    };
  }

  const isMyTurn = state.activePlayerIndex === player.id && player.isHuman && !state.pending && state.phase !== 'game_over';
  const activeBonus = uiState.activeBonus || null;
  const activeFocus = uiState.selectedFocusType || null;
  const unitActionTaken = !!uiState.unitActionTaken;

  if (!isMyTurn) {
    return {
      status: 'not_my_turn',
      canActNow: false,
      needsTokens: false,
      canEmptyReset: false,
      statusLabel: '等待回合',
      shortBadge: '',
      legalCount: 0,
      details: {},
    };
  }

  if (activeBonus && activeBonus.focusType !== focusType) {
    return {
      status: 'locked',
      canActNow: false,
      needsTokens: false,
      canEmptyReset: false,
      statusLabel: '奇觀追加鎖定中',
      shortBadge: '鎖定',
      legalCount: 0,
      details: { lockedBy: activeBonus.focusType },
    };
  }

  if (unitActionTaken && activeFocus && activeFocus !== focusType) {
    return {
      status: 'locked',
      canActNow: false,
      needsTokens: false,
      canEmptyReset: false,
      statusLabel: '請先完成目前行動',
      shortBadge: '鎖定',
      legalCount: 0,
      details: { lockedBy: activeFocus },
    };
  }

  const isBonusThis = activeBonus && activeBonus.focusType === focusType;
  const overrideIdx = isBonusThis ? (activeBonus.overrideSlotIndex ?? null) : null;
  const eff = getEffectiveSlot(state, player.id, focusType, overrideIdx);
  const card = sl.card;
  const slot = sl.slot;
  const maxTrade = slot.tradeTokens || 0;
  const hasUsableCS = (slot.cityStateTokens?.length || 0) > 0 && !slot.cityStateUsedThisTurn;
  const maxExtraTokens = maxTrade + (hasUsableCS ? 1 : 0);

  if (focusType === 'science') {
    const steps = eff.strength + (card.effect?.bonusSteps || 0);
    return {
      status: 'ready',
      canActNow: true,
      needsTokens: false,
      canEmptyReset: true,
      statusLabel: `可推進 +${steps} 格`,
      shortBadge: '',
      legalCount: steps,
      details: { steps },
    };
  }

  if (focusType === 'culture') {
    const legal = getLegalCultureTargets(state, player.id, eff.strength, card);
    if (legal.length > 0) {
      return {
        status: 'ready',
        canActNow: true,
        needsTokens: false,
        canEmptyReset: true,
        statusLabel: `${legal.length} 處合法擴張格`,
        shortBadge: '',
        legalCount: legal.length,
        details: { legalKeys: legal },
      };
    }
    return {
      status: 'empty_reset',
      canActNow: false,
      needsTokens: false,
      canEmptyReset: true,
      statusLabel: '無合法格（可空放重置）',
      shortBadge: '可重置',
      legalCount: 0,
      details: { legalKeys: [] },
    };
  }

  if (focusType === 'industry') {
    const cityLegal = getLegalCityTargets(state, player.id, eff.strength, card);
    const wondersBase = getLegalWonderOptions(state, player.id, eff.strength, card, 0, false);
    const buildableBase = wondersBase.filter(w => w.wonder && w.canBuild);

    if (cityLegal.length > 0 || buildableBase.length > 0) {
      return {
        status: 'ready',
        canActNow: true,
        needsTokens: false,
        canEmptyReset: true,
        statusLabel: cityLegal.length > 0 && buildableBase.length > 0
          ? `建城 ${cityLegal.length} 處 / 奇觀 ${buildableBase.length} 座`
          : cityLegal.length > 0
            ? `合法建城 ${cityLegal.length} 處`
            : `可建奇觀 ${buildableBase.length} 座`,
        shortBadge: '',
        legalCount: cityLegal.length + buildableBase.length,
        details: { cityCount: cityLegal.length, wonderCount: buildableBase.length },
      };
    }

    if (maxExtraTokens > 0) {
      const wondersBoosted = getLegalWonderOptions(state, player.id, eff.strength, card, maxTrade, hasUsableCS);
      const buildableBoosted = wondersBoosted.filter(w => w.wonder && w.canBuild);
      if (buildableBoosted.length > 0) {
        return {
          status: 'needs_tokens',
          canActNow: false,
          needsTokens: true,
          canEmptyReset: true,
          statusLabel: `花費標記後可建 ${buildableBoosted.length} 座奇觀`,
          shortBadge: '需標記',
          legalCount: buildableBoosted.length,
          details: { cityCount: 0, wonderCount: 0, wonderWithTokensCount: buildableBoosted.length },
        };
      }
    }

    return {
      status: 'empty_reset',
      canActNow: false,
      needsTokens: false,
      canEmptyReset: true,
      statusLabel: '無合法建城／奇觀（可空放重置）',
      shortBadge: '可重置',
      legalCount: 0,
      details: { cityCount: 0, wonderCount: 0 },
    };
  }

  if (focusType === 'growth') {
    const { legalKeys, availableDistricts } = getLegalDistrictTargets(state, player.id, eff.strength, card);
    const distLegalCount = availableDistricts.length > 0 ? legalKeys.length : 0;
    const reinfKeys = getLegalReinforceTargets(state, player.id);
    const total = distLegalCount + reinfKeys.length;
    if (total > 0) {
      return {
        status: 'ready',
        canActNow: true,
        needsTokens: false,
        canEmptyReset: true,
        statusLabel: distLegalCount > 0 ? `行政區 ${distLegalCount} 處 / 強化 ${reinfKeys.length} 處` : `可強化 ${reinfKeys.length} 處`,
        shortBadge: '',
        legalCount: total,
        details: { distLegalCount, reinfCount: reinfKeys.length },
      };
    }
    return {
      status: 'empty_reset',
      canActNow: false,
      needsTokens: false,
      canEmptyReset: true,
      statusLabel: '無合法目標（可空放重置）',
      shortBadge: '可重置',
      legalCount: 0,
      details: { distLegalCount: 0, reinfCount: 0 },
    };
  }

  if (focusType === 'economy') {
    let baseReach = 0;
    for (let i = 0; i < player.caravans.length; i++) {
      if (player.caravans[i].movedThisTurn) continue;
      baseReach += getLegalCaravanMoves(state, player.id, i, eff.strength, card, 0).reachable.length;
    }
    if (baseReach > 0) {
      return {
        status: 'ready',
        canActNow: true,
        needsTokens: false,
        canEmptyReset: true,
        statusLabel: `商隊可移動 (${baseReach} 格次)`,
        shortBadge: '',
        legalCount: baseReach,
        details: { baseReach },
      };
    }
    if (maxExtraTokens > 0) {
      let boostedReach = 0;
      for (let i = 0; i < player.caravans.length; i++) {
        if (player.caravans[i].movedThisTurn) continue;
        boostedReach += getLegalCaravanMoves(state, player.id, i, eff.strength, card, maxExtraTokens).reachable.length;
      }
      if (boostedReach > 0) {
        return {
          status: 'needs_tokens',
          canActNow: false,
          needsTokens: true,
          canEmptyReset: true,
          statusLabel: '花費標記增加步數後可移動',
          shortBadge: '需標記',
          legalCount: boostedReach,
          details: { baseReach: 0, boostedReach },
        };
      }
    }
    return {
      status: 'empty_reset',
      canActNow: false,
      needsTokens: false,
      canEmptyReset: true,
      statusLabel: '商隊無可移動格（可空放重置）',
      shortBadge: '可重置',
      legalCount: 0,
      details: { baseReach: 0 },
    };
  }

  // military
  if (state.ruleset === 'terra-incognita') {
    let reach = 0;
    for (let i = 0; i < player.armies.length; i++) {
      if (player.armies[i].movedThisTurn) continue;
      reach += getLegalArmyMoves(state, player.id, i, eff.strength, card).reachable.length;
    }
    if (reach > 0) {
      return {
        status: 'ready',
        canActNow: true,
        needsTokens: false,
        canEmptyReset: true,
        statusLabel: `軍隊可移動／交戰`,
        shortBadge: '',
        legalCount: reach,
        details: { reach },
      };
    }
    return {
      status: 'empty_reset',
      canActNow: false,
      needsTokens: false,
      canEmptyReset: true,
      statusLabel: '軍隊無可移動目標（可空放重置）',
      shortBadge: '可重置',
      legalCount: 0,
      details: { reach: 0 },
    };
  }

  const baseTargets = getBaseMilitaryAttackTargets(state, player.id, card);
  if (baseTargets.length > 0) {
    return {
      status: 'ready',
      canActNow: true,
      needsTokens: false,
      canEmptyReset: true,
      statusLabel: `${baseTargets.length} 個遠距攻擊目標`,
      shortBadge: '',
      legalCount: baseTargets.length,
      details: { targetCount: baseTargets.length },
    };
  }
  return {
    status: 'empty_reset',
    canActNow: false,
    needsTokens: false,
    canEmptyReset: true,
    statusLabel: '無可攻擊目標（可空放重置）',
    shortBadge: '可重置',
    legalCount: 0,
    details: { targetCount: 0 },
  };
}

/**
 * Enhanced combat preview wrapping rules.js computeCombatPreview(),
 * incorporating currently selected tradeSpend & useCS bonuses and clear outcomes.
 */
export function computeEnhancedCombatPreview(state, attackerId, targetHexKey, targetKind, effectiveStrength, militaryCard, { tradeSpend = 0, useCS = false } = {}) {
  const base = computeCombatPreview(state, attackerId, targetHexKey, targetKind, effectiveStrength, militaryCard);
  if (!base) return null;

  const extraTrade = Math.max(0, Number(tradeSpend) || 0);
  const extraCS = useCS ? 1 : 0;
  const atkNotes = [...base.atkNotes];
  if (extraTrade > 0) atkNotes.push(`貿易標記 +${extraTrade}`);
  if (extraCS > 0) atkNotes.push('城邦標記 +1');

  const atkTotal = base.atkBase + extraTrade + extraCS;
  const defTotal = base.defBase;

  let wins = 0;
  for (let a = 1; a <= 6; a++) {
    for (let d = 1; d <= 6; d++) {
      if (a + atkTotal > d + defTotal) wins++;
    }
  }
  const winProb = Math.round((wins / 36) * 100);

  const kind = base.targetObj.kind;
  let winOutcome = '擊敗目標並奪取戰果';
  let loseOutcome = '進攻受阻，軍隊留在出發格或撤退';
  if (kind === 'barbarian') {
    winOutcome = '摧毀蠻族營地並進入該格，獲得 1 個貿易標記';
    loseOutcome = '蠻族守住營地，我方軍隊無法佔領該格';
  } else if (kind === 'fort') {
    winOutcome = '攻克古堡壘並將其轉化為己方城市';
    loseOutcome = '未能攻克堡壘，軍隊無法進駐';
  } else if (kind === 'city_state') {
    winOutcome = '征服城邦，獲得該城邦標記並接管城市';
    loseOutcome = '城邦守軍擊退進攻，軍隊撤回原格';
  } else if (kind === 'army') {
    winOutcome = '擊潰敵方軍隊，將其移回敵方軍事焦點卡';
    loseOutcome = '未能擊潰敵軍，戰線維持原狀';
  } else if (kind === 'caravan') {
    winOutcome = '劫掠敵方商隊，將其移回敵方經濟卡並獲貿易標記';
    loseOutcome = '敵方商隊成功脫逃';
  } else if (kind === 'control' || kind === 'district') {
    winOutcome = '移除敵方控制標記／行政區並改置我方控制';
    loseOutcome = '敵方守住防線，標記未被移除';
  } else if (kind === 'city' || kind === 'capital') {
    winOutcome = kind === 'capital'
      ? '攻陷敵方首都並奪取控制權（重大戰略優勢）'
      : '佔領敵方城市並轉為我方城市';
    loseOutcome = '攻城失敗，城防完好且我軍無法入城';
  }

  return {
    ...base,
    atkBaseRaw: base.atkBase,
    atkTotal,
    defTotal,
    atkNotes,
    defNotes: [...base.defNotes],
    tradeBonus: extraTrade,
    csBonus: extraCS,
    winProb,
    diceRule: '攻方 1d6 + 總攻力 vs 守方 1d6 + 總防力（平手守方勝）',
    winOutcome,
    loseOutcome,
  };
}

/**
 * Build unified Action View Model for both mobile/desktop Action Confirm Bar
 * and Right/Bottom Inspector panel.
 */
export function buildActionViewModel(state, player, focusType, uiState = {}) {
  const slotIdx = player.focusRow.findIndex(s => s.type === focusType);
  if (slotIdx === -1) return null;

  const slot = player.focusRow[slotIdx];
  const card = FOCUS_CARD_MAP[slot.cardId];
  const typeMeta = FOCUS_TYPES[focusType];
  const activeBonus = uiState.activeBonus && uiState.activeBonus.focusType === focusType ? uiState.activeBonus : null;
  const isSkipReset = !!activeBonus?.skipReset;
  const overrideIdx = activeBonus ? (activeBonus.overrideSlotIndex ?? null) : null;
  const eff = getEffectiveSlot(state, player.id, focusType, overrideIdx);
  const isMyTurn = state.activePlayerIndex === player.id && player.isHuman && !state.pending && state.phase !== 'game_over';

  const maxTradeSpend = slot.tradeTokens || 0;
  const tradeSpend = Math.min(maxTradeSpend, Math.max(0, uiState.tradeSpend || 0));
  const canUseCS = (slot.cityStateTokens?.length || 0) > 0 && !slot.cityStateUsedThisTurn;
  const useCS = !!uiState.useCS && canUseCS;
  const maxTerrainName = TERRAIN_NAMES[eff.strength] || '山脈';
  const availability = evaluateFocusCardAvailability(state, player, focusType, uiState);

  const canCancel = !uiState.unitActionTaken;
  const isPartialLocked = !!uiState.unitActionTaken;
  const bonusWonder = activeBonus ? WONDER_MAP[activeBonus.wonderId] : null;

  const vm = {
    focusType,
    slot,
    slotIdx,
    card,
    typeMeta,
    eff,
    maxTerrainName,
    activeBonus,
    bonusWonder,
    isSkipReset,
    isMyTurn,
    availability,
    tradeSpend,
    maxTradeSpend,
    useCS,
    canUseCS,
    canCancel,
    isPartialLocked,
    subMode: uiState.subMode || (focusType === 'industry' ? 'city' : focusType === 'growth' ? 'district' : null),
    previewHex: uiState.previewHex || null,
    multiSelected: uiState.multiSelected || [],
    legalCount: availability.legalCount,
    confirmInfoHtml: '',
    finishLabel: '',
    combatPreview: null,
    primaryBtn: null,
    secondaryBtns: [],
    extra: {},
  };

  if (focusType === 'culture') {
    const legal = getLegalCultureTargets(state, player.id, eff.strength, card);
    const maxTokens = (card.effect?.tokens || 2) + tradeSpend + (useCS ? 1 : 0);
    const picked = vm.multiSelected;
    vm.legalCount = legal.length;
    vm.extra = { legal, maxTokens, picked };
    vm.confirmInfoHtml = `已選 <b>${picked.length}/${maxTokens}</b> 個領土位置（合法 ${legal.length} 格）`;
    vm.primaryBtn = {
      action: 'confirm-culture',
      label: `確認擴張 (${picked.length})`,
      disabled: picked.length === 0,
      tone: 'primary',
    };
    if (picked.length > 0) {
      vm.secondaryBtns.push({ action: 'clear-multi', label: '重選', tone: 'ghost' });
    }
    if (legal.length === 0 && !activeBonus) {
      vm.secondaryBtns.push({ action: 'resolve-empty', label: '空放重置', tone: 'ghost' });
    }
  } else if (focusType === 'science') {
    const steps = eff.strength + (card.effect?.bonusSteps || 0) + tradeSpend + (useCS ? 1 : 0);
    vm.legalCount = steps;
    vm.extra = { steps };
    vm.confirmInfoHtml = `科技轉盤 <b>${player.techDial} → +${steps} 格</b>${isSkipReset ? '（不重置）' : ''}`;
    vm.primaryBtn = {
      action: 'confirm-science',
      label: isSkipReset ? `確認推進 (+${steps}｜不重置)` : `確認推進 (+${steps})`,
      disabled: false,
      tone: 'primary',
    };
  } else if (focusType === 'industry') {
    const cityLegal = getLegalCityTargets(state, player.id, eff.strength, card);
    const wonders = getLegalWonderOptions(state, player.id, eff.strength, card, tradeSpend, useCS);
    const buildableWonders = wonders.filter(w => w.wonder && w.canBuild);
    vm.extra = { cityLegal, wonders, buildableWonders };

    if (vm.subMode === 'wonder') {
      vm.legalCount = buildableWonders.length;
      vm.confirmInfoHtml = buildableWonders.length > 0
        ? `可建造 <b>${buildableWonders.length}</b> 座奇觀（請於面板點選）`
        : '目前尚無可立即建造的奇觀（可增加貿易標記或切換建城）';
      vm.primaryBtn = {
        action: 'sheet-snap',
        label: '選擇奇觀',
        disabled: false,
        tone: 'sky',
        data: { snap: 'half' },
      };
    } else {
      const validPrev = !!(vm.previewHex && cityLegal.includes(vm.previewHex));
      vm.legalCount = cityLegal.length;
      vm.extra.validPrev = validPrev;
      vm.confirmInfoHtml = validPrev
        ? `預覽建城位置：<b>(${vm.previewHex})</b>`
        : cityLegal.length > 0
          ? `請點地圖綠格建城（合法 ${cityLegal.length} 處）`
          : `無合法建城格${buildableWonders.length > 0 ? `（可切換建奇觀 ${buildableWonders.length} 座）` : '（可空放重置）'}`;
      vm.primaryBtn = {
        action: 'confirm-city',
        label: isSkipReset ? '確認建城（不重置）' : '確認建城',
        disabled: !validPrev,
        tone: 'primary',
        data: { hex: vm.previewHex || '' },
      };
      if (cityLegal.length === 0 && buildableWonders.length === 0 && !activeBonus) {
        vm.secondaryBtns.push({ action: 'resolve-empty', label: '空放重置', tone: 'ghost' });
      }
    }
  } else if (focusType === 'growth') {
    const { legalKeys, availableDistricts } = getLegalDistrictTargets(state, player.id, eff.strength, card);
    const reinfKeys = getLegalReinforceTargets(state, player.id);
    const maxReinf = eff.strength + (card.effect?.reinforceBonus || 0) + tradeSpend + (useCS ? 1 : 0);
    const chosenDist = uiState.districtType || availableDistricts[0]?.id || '';
    const distName = DISTRICT_MAP[chosenDist]?.name || '行政區';
    vm.extra = { legalKeys, availableDistricts, reinfKeys, maxReinf, chosenDist, distName };

    if (vm.subMode === 'reinforce') {
      const picked = vm.multiSelected;
      vm.legalCount = reinfKeys.length;
      vm.confirmInfoHtml = `已選 <b>${picked.length}/${maxReinf}</b> 個強化標記（可強化 ${reinfKeys.length} 處）`;
      vm.primaryBtn = {
        action: 'confirm-reinforce',
        label: `確認強化 (${picked.length})`,
        disabled: picked.length === 0,
        tone: 'primary',
      };
      if (picked.length > 0) {
        vm.secondaryBtns.push({ action: 'clear-multi', label: '重選', tone: 'ghost' });
      }
      if (reinfKeys.length === 0 && !activeBonus) {
        vm.secondaryBtns.push({ action: 'resolve-empty', label: '空放重置', tone: 'ghost' });
      }
    } else {
      const validPrev = !!(vm.previewHex && legalKeys.includes(vm.previewHex) && chosenDist);
      vm.legalCount = availableDistricts.length > 0 ? legalKeys.length : 0;
      vm.extra.validPrev = validPrev;
      vm.confirmInfoHtml = validPrev
        ? `於 <b>(${vm.previewHex})</b> 建造${distName}`
        : availableDistricts.length === 0
          ? '已建成全部 5 座行政區，請切換強化標記'
          : `建造${distName}（合法 ${legalKeys.length} 格）`;
      vm.primaryBtn = {
        action: 'confirm-district',
        label: isSkipReset ? '確認建造（不重置）' : '確認建造',
        disabled: !validPrev,
        tone: 'primary',
        data: { hex: vm.previewHex || '', dist: chosenDist },
      };
      if (legalKeys.length === 0 && reinfKeys.length === 0 && !activeBonus) {
        vm.secondaryBtns.push({ action: 'resolve-empty', label: '空放重置', tone: 'ghost' });
      }
    }
  } else if (focusType === 'economy') {
    const cIdx = uiState.activeUnitIndex || 0;
    const moves = getLegalCaravanMoves(state, player.id, cIdx, eff.strength, card, tradeSpend + (useCS ? 1 : 0));
    const allMoved = player.caravans.every(c => c.movedThisTurn);
    const unmovedCnt = player.caravans.filter(c => !c.movedThisTurn).length;
    const validPrev = !!(vm.previewHex && moves.reachable.includes(vm.previewHex));
    const path = validPrev ? moves.getPath(vm.previewHex) : null;
    const pathSteps = path ? Math.max(0, path.length - 1) : 0;
    const canExplorePrev = !!(validPrev && moves.explorableKeys.includes(vm.previewHex));
    vm.finishLabel = isSkipReset
      ? '完成免費經濟行動（不重置）'
      : '完成經濟並重置';
    vm.legalCount = moves.reachable.length;
    vm.extra = { cIdx, moves, allMoved, unmovedCnt, validPrev, pathSteps, canExplorePrev };
    vm.confirmInfoHtml = `🐪 商隊 #${cIdx + 1}（未動 ${unmovedCnt}｜上限 ${moves.maxRange || 3} 步${validPrev ? `｜路徑 ${pathSteps} 步` : ''}）`;
    if (canExplorePrev) {
      vm.secondaryBtns.push({ action: 'confirm-caravan-explore', label: '🧭 探索', tone: 'sky', data: { hex: vm.previewHex } });
    }
    if (uiState.unitActionTaken || allMoved) {
      vm.secondaryBtns.push({ action: 'finish-economy', label: vm.finishLabel, tone: 'gold-outline' });
    } else if (moves.reachable.length === 0 && !activeBonus) {
      vm.secondaryBtns.push({ action: 'resolve-empty', label: '空放重置', tone: 'ghost' });
    }
    vm.primaryBtn = {
      action: 'confirm-caravan',
      label: '確認移動',
      disabled: !validPrev,
      tone: 'primary',
      data: { hex: vm.previewHex || '' },
    };
  } else if (focusType === 'military') {
    const isTI = state.ruleset === 'terra-incognita';
    const aIdx = uiState.activeUnitIndex || 0;
    const moves = isTI
      ? getLegalArmyMoves(state, player.id, aIdx, eff.strength, card)
      : {
          reachable: getBaseMilitaryAttackTargets(state, player.id, card),
          attackKeys: getBaseMilitaryAttackTargets(state, player.id, card),
          explorableKeys: [],
          maxRange: 0,
          getPath: () => null,
        };
    const allMoved = isTI ? player.armies.every(a => a.movedThisTurn) : false;
    const unmovedCnt = isTI ? player.armies.filter(a => !a.movedThisTurn).length : 0;
    const validPrev = !!(vm.previewHex && moves.reachable.includes(vm.previewHex));
    const isAtk = !!(validPrev && moves.attackKeys.includes(vm.previewHex));
    const canExplorePrev = !!(validPrev && !isAtk && moves.explorableKeys?.includes(vm.previewHex));
    const path = validPrev && moves.getPath ? moves.getPath(vm.previewHex) : null;
    const pathSteps = path ? Math.max(0, path.length - 1) : 0;

    if (isAtk) {
      vm.combatPreview = computeEnhancedCombatPreview(
        state, player.id, vm.previewHex, null, eff.strength, card, { tradeSpend, useCS }
      );
    }

    vm.finishLabel = isSkipReset
      ? '完成追加軍事行動（不重置）'
      : '完成軍事並重置';
    vm.legalCount = moves.reachable.length;
    vm.extra = { isTI, aIdx, moves, allMoved, unmovedCnt, validPrev, isAtk, pathSteps, canExplorePrev };

    const atkOdds = vm.combatPreview
      ? ` · 勝率 <b>${vm.combatPreview.winProb}%</b> (${vm.combatPreview.atkTotal} vs ${vm.combatPreview.defTotal})`
      : '';
    vm.confirmInfoHtml = isTI
      ? `🚩 軍隊 #${aIdx + 1}（未動 ${unmovedCnt}｜上限 ${moves.maxRange || 3} 步${validPrev ? `｜路徑 ${pathSteps} 步${atkOdds}` : ''}）`
      : `本體軍事遠距攻擊${validPrev ? ` (${vm.previewHex})${atkOdds}` : ''}`;

    if (canExplorePrev) {
      vm.secondaryBtns.push({ action: 'confirm-army-explore', label: '🧭 探索', tone: 'sky', data: { hex: vm.previewHex } });
    }
    if (isTI && (uiState.unitActionTaken || allMoved)) {
      vm.secondaryBtns.push({ action: 'finish-military', label: vm.finishLabel, tone: 'gold-outline' });
    } else if (moves.reachable.length === 0 && !activeBonus) {
      vm.secondaryBtns.push({ action: 'resolve-empty', label: '空放重置', tone: 'ghost' });
    }

    if (isAtk) {
      vm.primaryBtn = {
        action: 'confirm-army-attack',
        label: tradeSpend > 0 || useCS ? `⚔️ 確認進攻 (+${tradeSpend + (useCS ? 1 : 0)})` : '⚔️ 確認進攻',
        disabled: false,
        tone: 'danger',
        data: { hex: vm.previewHex },
      };
    } else {
      vm.primaryBtn = {
        action: 'confirm-army-move',
        label: '確認行軍',
        disabled: !validPrev,
        tone: 'primary',
        data: { hex: vm.previewHex || '' },
      };
    }
  }

  return vm;
}

/**
 * Concise 1-line ability summary shown directly on Desktop Focus Cards (V3.7)
 * so players can read primary card effects without opening a modal every time.
 */
export function getFocusCardQuickSummary(state, player, focusType, avail = null) {
  const sl = getPlayerFocusSlot(player, focusType);
  if (!sl) return '';
  const eff = getEffectiveSlot(state, player.id, focusType);
  const card = sl.card;
  const maxTerrain = TERRAIN_NAMES[eff.strength] || '山脈';
  switch (focusType) {
    case 'culture': {
      const toks = card.effect?.tokens || 2;
      return `放 ${toks} 枚標記 · ≤${maxTerrain}`;
    }
    case 'science': {
      const steps = eff.strength + (card.effect?.bonusSteps || 0);
      return `科技轉盤 +${steps} 格`;
    }
    case 'industry':
      return `建城 ≤${maxTerrain} 或建奇觀`;
    case 'growth':
      return `建行政區 ≤${maxTerrain} 或強化`;
    case 'economy':
      return `商隊移動 · 上限 ${Math.max(3, eff.strength + 1)} 步`;
    case 'military':
      return state.ruleset === 'terra-incognita'
        ? `軍隊行軍／交戰 · 戰力 ${eff.strength}`
        : `遠距攻擊 · 戰力 ${eff.strength}`;
    default:
      return avail?.statusLabel || '';
  }
}

/**
 * Contextual rules card for the currently selected Focus Type & Ruleset (P1)
 */
export function getContextualActionRule(focusType, ruleset) {
  const isTI = ruleset === 'terra-incognita';
  switch (focusType) {
    case 'culture':
      return {
        title: '文化行動速查',
        bullets: [
          '只能放置於鄰近己方城市或控制標記的空地，且地形難度 ≤ 焦點強度。',
          '放置於資源或自然奇觀格時，立即獲得該資源（奇觀建造成本可折抵）。',
          '無法放置任何標記時，依官方規則可空放重置焦點卡至 1 號槽。',
        ],
      };
    case 'science':
      return {
        title: '科技行動速查',
        bullets: [
          '依焦點強度推進科技轉盤（花費貿易／城邦標記可額外 +1 格）。',
          '經過 3、6（Lv II）、10、14（Lv III）、19、24（Lv IV）立即升級對應等級焦點卡。',
          '超過 24 格後循環回到 15 格繼續推進。',
        ],
      };
    case 'industry':
      return {
        title: '工業行動速查',
        bullets: [
          '二選一：於地形難度 ≤ 強度的合法空地建城（須距其他城市 ≥ 2 格），或建造世界奇觀。',
          '奇觀費用 = 基礎費用 - 持有對應資源數 - 事件盤折扣，產能 = 焦點強度 + 貿易標記。',
          isTI ? 'TI 擴充：建城須位於己方軍隊／控制範圍相鄰或邊界合法格。' : '基本版：建城須鄰近己方既有領土。',
        ],
      };
    case 'growth':
      return {
        title: '成長行動速查（TI 擴充）',
        bullets: [
          '二選一：在己方城市 2 格內合法地格建造行政區，或強化己方控制標記（+1 防禦，顯示盾牌）。',
          '每種行政區全場限建 1 座，事件盤轉至行政區時全部已建行政區皆會觸發效果。',
        ],
      };
    case 'economy':
      return {
        title: '經濟行動速查',
        bullets: [
          '移動己方商隊（可依序移動所有未動商隊），抵達城邦或他國城市可獲得貿易標記與外交卡。',
          isTI ? 'TI 擴充：商隊抵達邊疆探索格時可點擊「🧭 探索」旋轉放置新 12 格板塊。' : '基本版：無探索新板塊，專注商路與貿易標記累積。',
        ],
      };
    case 'military':
      return {
        title: isTI ? '軍事行動速查（TI 擴充）' : '軍事行動速查（基本版）',
        bullets: isTI ? [
          '移動己方軍隊進行行軍、探索邊疆，或向鄰近敵方單位／蠻族／堡壘／城邦／城市發動進攻。',
          '戰鬥公式：攻方 1d6 + 戰力 vs 守方 1d6 + 防禦力（平手守方勝），進攻前可加壓貿易標記。',
          '尚有未移動軍隊時，可點擊「完成軍事並重置」結束行動，不會提前遺失操作。',
        ] : [
          '基本版不移動軍隊模型，改為在己方領土攻擊範圍內直接發動遠距進攻。',
          '戰鬥公式：攻方 1d6 + 戰力 vs 守方 1d6 + 防禦力（平手守方勝）。',
        ],
      };
    default:
      return null;
  }
}

/**
 * Civilization Action Compass 3.0 — Unified Next-Step Guidance (Single Source of Truth)
 * Standard flow: 1. 選行動 -> 2. 選目標 -> 3. 預覽確認 -> 4. 剩餘效果 / 回合完成
 */
export function buildActionGuidance(state, player, uiState = {}, prebuiltVm = null) {
  if (!state || !player) {
    return { step: 0, totalSteps: 4, tone: 'neutral', badge: '待機', headline: '準備開始對局', detail: '', remainingEffects: 0 };
  }

  if (state.phase === 'game_over' || state.winner) {
    return {
      step: 4, totalSteps: 4, tone: 'gold', badge: '對局結束',
      headline: `🏆 ${state.winner?.name || '勝利者'} 贏得本局勝利！`,
      detail: state.winner?.reason || '',
      remainingEffects: 0,
    };
  }

  const activePlayer = state.players[state.activePlayerIndex];
  if (!activePlayer?.isHuman) {
    return {
      step: 0, totalSteps: 4, tone: 'ai', badge: 'AI 回合',
      headline: `正在執行 ${activePlayer?.name || 'AI'} 的行動...`,
      detail: '地圖視角已保留，可隨時點擊「跳過動畫」加速。',
      remainingEffects: 0,
    };
  }

  if (state.pending) {
    const pMap = {
      tech_upgrade: '科技突破升級：請選擇一張新等級焦點卡',
      government: '政體改革：請選擇或切換政體卡',
      wonder_bonus: '奇觀追加效果：請選擇是否發動追加行動',
    };
    return {
      step: 4, totalSteps: 4, tone: 'warn', badge: '必要效果待處理',
      headline: `尚有 1 項行動效果未完成：${pMap[state.pending.type] || '請完成必要決策'}`,
      detail: '必須先處理此效果才能結束回合。',
      remainingEffects: 1,
    };
  }

  if (uiState.exploreDraft) {
    const d = uiState.exploreDraft;
    return {
      step: 3, totalSteps: 4, tone: 'sky', badge: '探索新板塊',
      headline: `探索預覽（方案 ${d.placementIndex + 1}/${d.placements.length}）：請左右旋轉方向並確認放置`,
      detail: '使用下方旋轉按鈕調整角度，確認後立即揭開 12 格未知領域。',
      remainingEffects: 1,
    };
  }

  const ft = uiState.selectedFocusType;
  if (!ft) {
    const bonusNote = uiState.activeBonus ? '（奇觀追加行動待執行）' : '';
    return {
      step: 1, totalSteps: 4, tone: 'ready', badge: '步驟 1/4 · 選行動',
      headline: `現在是你的回合，請選擇一張行動卡${bonusNote}`,
      detail: '點擊下方 6 張焦點卡檢視合法目標與預期結果。',
      remainingEffects: uiState.activeBonus ? 1 : 0,
    };
  }

  const vm = prebuiltVm || buildActionViewModel(state, player, ft, uiState);
  if (!vm) {
    return {
      step: 1, totalSteps: 4, tone: 'ready', badge: '選行動',
      headline: '現在是你的回合，請選擇一張行動卡',
      detail: '',
      remainingEffects: 0,
    };
  }

  if (ft === 'science') {
    const steps = vm.extra.steps || vm.eff.strength;
    return {
      step: 3, totalSteps: 4, tone: 'confirm', badge: '步驟 3/4 · 確認科技',
      headline: `科技行動：請確認推進科技進度（+${steps} 格）並處理升級效果`,
      detail: '無須選擇地圖格，點擊「確認推進」即可結算。',
      remainingEffects: 0,
    };
  }

  if (ft === 'culture') {
    const picked = vm.extra.picked?.length || 0;
    const maxTokens = vm.extra.maxTokens || 2;
    const legal = vm.extra.legal?.length || 0;
    if (legal === 0) {
      return {
        step: 3, totalSteps: 4, tone: 'warn', badge: '無合法格',
        headline: '文化行動：目前無可放置控制標記的地格（可空放重置或改選他卡）',
        detail: `需要地形難度 ≤ ${vm.eff.strength}（${vm.maxTerrainName}）且鄰近己方領土。`,
        remainingEffects: 0,
      };
    }
    return {
      step: picked > 0 ? 3 : 2, totalSteps: 4, tone: picked > 0 ? 'confirm' : 'target',
      badge: picked > 0 ? '步驟 3/4 · 確認擴張' : '步驟 2/4 · 選目標',
      headline: picked > 0
        ? `文化行動：已選 ${picked}/${maxTokens} 格，可繼續選取或點擊確認`
        : `文化行動：請選擇可放置控制標記的地格（合法 ${legal} 處）`,
      detail: '綠色虛線格為合法擴張目標，點擊即可預覽選取。',
      remainingEffects: 0,
    };
  }

  if (ft === 'industry') {
    const cityCnt = vm.extra.cityLegal?.length || 0;
    const wonderCnt = vm.extra.buildableWonders?.length || 0;
    if (vm.subMode === 'wonder') {
      return {
        step: 2, totalSteps: 4, tone: wonderCnt > 0 ? 'confirm' : 'warn',
        badge: '步驟 2/4 · 建奇觀',
        headline: wonderCnt > 0
          ? `工業行動：可建造 ${wonderCnt} 座奇觀，請於面板點選建造`
          : '工業行動：目前產能不足以建奇觀（可花費貿易標記或切換建城）',
        detail: '可隨時於面板切換「建造城市」與「建造奇觀」。',
        remainingEffects: 0,
      };
    }
    const validPrev = !!vm.extra.validPrev;
    return {
      step: validPrev ? 3 : 2, totalSteps: 4, tone: validPrev ? 'confirm' : (cityCnt > 0 ? 'target' : 'warn'),
      badge: validPrev ? '步驟 3/4 · 確認建城' : '步驟 2/4 · 建城／奇觀',
      headline: validPrev
        ? `工業行動：已選定城址 (${vm.previewHex})，請確認建城`
        : cityCnt > 0
          ? `工業行動：請選擇建城地格（${cityCnt} 處）或切換建造奇觀（${wonderCnt} 座）`
          : (wonderCnt > 0 ? `工業行動：無合法城址，可切換建造 ${wonderCnt} 座奇觀` : '工業行動：目前無合法建城或奇觀（可空放重置）'),
      detail: '城市須距離既有城市 ≥ 2 格且符合地形難度限制。',
      remainingEffects: 0,
    };
  }

  if (ft === 'growth') {
    if (vm.subMode === 'reinforce') {
      const picked = vm.multiSelected?.length || 0;
      const maxReinf = vm.extra.maxReinf || 1;
      const cnt = vm.extra.reinfKeys?.length || 0;
      return {
        step: picked > 0 ? 3 : 2, totalSteps: 4, tone: picked > 0 ? 'confirm' : 'target',
        badge: picked > 0 ? '步驟 3/4 · 確認強化' : '步驟 2/4 · 選強化',
        headline: picked > 0
          ? `成長行動：已選 ${picked}/${maxReinf} 個控制標記，請確認強化（+1 防禦盾牌）`
          : `成長行動：請選擇要強化的己方控制標記（共 ${cnt} 處）`,
        detail: '強化後標記將顯示高辨識盾牌並提供 +1 防禦力。',
        remainingEffects: 0,
      };
    }
    const validPrev = !!vm.extra.validPrev;
    const cnt = vm.extra.legalKeys?.length || 0;
    return {
      step: validPrev ? 3 : 2, totalSteps: 4, tone: validPrev ? 'confirm' : 'target',
      badge: validPrev ? '步驟 3/4 · 確認行政區' : '步驟 2/4 · 建行政區',
      headline: validPrev
        ? `成長行動：預覽於 (${vm.previewHex}) 建造${vm.extra.distName}，請確認`
        : `成長行動：請選擇行政區類型並點選合法地格（${cnt} 處）`,
      detail: '也可切換為「強化標記」提升既有領土防禦力。',
      remainingEffects: 0,
    };
  }

  if (ft === 'economy') {
    const unmoved = vm.extra.unmovedCnt || 0;
    const validPrev = !!vm.extra.validPrev;
    const taken = !!uiState.unitActionTaken;
    if (taken && unmoved > 0) {
      return {
        step: 4, totalSteps: 4, tone: 'warn', badge: `剩餘 ${unmoved} 支商隊`,
        headline: validPrev
          ? `尚有 ${unmoved} 支商隊未移動：請確認移動至 (${vm.previewHex}) 或結束經濟行動`
          : `尚有 ${unmoved} 支商隊未移動：請選擇下一支商隊目的地，或點「完成經濟並重置」`,
        detail: '已有商隊完成結算，無法取消改選其他行動卡。',
        remainingEffects: unmoved,
      };
    }
    return {
      step: validPrev ? 3 : 2, totalSteps: 4, tone: validPrev ? 'confirm' : 'target',
      badge: validPrev ? '步驟 3/4 · 確認商隊' : '步驟 2/4 · 選目的地',
      headline: validPrev
        ? `經濟行動：預覽路徑 ${vm.extra.pathSteps} 步${vm.extra.canExplorePrev ? '（可點擊探索新板塊）' : ''}，請確認移動`
        : `經濟行動：請選擇商隊及合法目的地（未動 ${unmoved} 支，可達 ${vm.legalCount} 格）`,
      detail: '抵達城邦或敵方城市可獲貿易標記；邊疆格可發動探索。',
      remainingEffects: taken ? unmoved : 0,
    };
  }

  // military
  const isTI = !!vm.extra.isTI;
  const unmoved = vm.extra.unmovedCnt || 0;
  const validPrev = !!vm.extra.validPrev;
  const isAtk = !!vm.extra.isAtk;
  const taken = !!uiState.unitActionTaken;
  if (isTI && taken && unmoved > 0) {
    return {
      step: 4, totalSteps: 4, tone: 'warn', badge: `剩餘 ${unmoved} 支軍隊`,
      headline: validPrev
        ? `尚有 ${unmoved} 支軍隊未行動：請確認${isAtk ? '進攻' : '行軍'}或點「完成軍事並重置」`
        : `尚有 ${unmoved} 支軍隊未行動：請選擇下一支軍隊目標，或完成軍事並重置`,
      detail: '已有軍隊結算完成，須完成或點擊結束按鈕以重置軍事卡。',
      remainingEffects: unmoved,
    };
  }
  return {
    step: validPrev ? 3 : 2, totalSteps: 4, tone: isAtk ? 'danger' : (validPrev ? 'confirm' : 'target'),
    badge: isAtk ? '步驟 3/4 · 預覽交戰' : (validPrev ? '步驟 3/4 · 確認行軍' : '步驟 2/4 · 選目標'),
    headline: validPrev
      ? (isAtk
          ? `軍事行動：預覽進攻 (${vm.previewHex}) · 勝率 ${vm.combatPreview?.winProb ?? '?'}%，請確認開戰`
          : `軍事行動：預覽行軍至 (${vm.previewHex})（${vm.extra.pathSteps} 步），請確認`)
      : (isTI
          ? `軍事行動：請選擇軍隊及合法移動／攻擊目標（合法 ${vm.legalCount} 處）`
          : `軍事行動（基本版）：請選擇合法遠距攻擊目標（共 ${vm.legalCount} 個）`),
    detail: isAtk ? '紅色警戒格為敵方目標，可先加壓貿易標記提高勝率。' : '綠格為安全行軍，紅橙警戒格為可進攻目標。',
    remainingEffects: taken ? unmoved : 0,
  };
}
