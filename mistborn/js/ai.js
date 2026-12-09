/**
 * Mistborn: The Deckbuilding Game — V2 Competitive AI Module (Scaffold & Legal Action Guard)
 * V1 focuses on the complete Official Solo Challenge against the Lord Ruler.
 * V2 AI Duel is explicitly flagged as in-development in the UI (no fake non-working mode).
 * This module provides legal-move enumeration and anti-cheat visibility boundaries ready for V2.
 */

import { canBuyMarketCard, getPaymentOptionsForMetal } from './rules.js';

export const AI_MODE_STATUS = {
  available: false,
  version: 'V2 預定實作',
  difficulties: ['簡單', '一般（預設）', '困難'],
  supportedCounts: ['1v1', '1v2', '1v3'],
};

/**
 * Enumerates strictly legal actions for any player state without inspecting opponent hidden zones.
 * Used in unit tests to verify AI illegal-action prevention invariants.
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
