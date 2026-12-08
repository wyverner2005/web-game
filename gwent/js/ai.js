"use strict";

window.GwentAI = (function () {
  const DATA = window.GWENT_DATA;
  const E = window.GwentEngine;

  // Smart mulligan for AI before Round 1
  function performMulligan(state) {
    const diff = state.difficulty || "normal";
    const maxSwaps = diff === "easy" ? 1 : 2;
    let swaps = 0;

    for (let step = 0; step < maxSwaps; step++) {
      const hand = state.players.ai.hand;
      if (hand.length === 0 || state.players.ai.deck.length === 0) break;

      let worstCard = null;
      let worstScore = 999;

      // Count musterTag duplicates and weather duplicates in hand
      const musterCounts = {};
      const weatherCounts = {};
      for (const c of hand) {
        const def = DATA.getCardDef(c.cardId);
        if (def.musterTag) musterCounts[def.musterTag] = (musterCounts[def.musterTag] || 0) + 1;
        if (def.type === "weather") weatherCounts[def.weatherType] = (weatherCounts[def.weatherType] || 0) + 1;
      }

      for (const c of hand) {
        const def = DATA.getCardDef(c.cardId);
        let keepScore = 50;

        if (diff === "easy") {
          keepScore = Math.random() * 60 + (def.strength || 0);
        } else {
          // Roach in hand is dead weight if Geralt/Ciri can pull it from deck
          if (def.musterTag === "roach") keepScore = 2;
          // Duplicate muster card in hand: swap extra copy back to deck!
          else if (def.musterTag && musterCounts[def.musterTag] > 1) keepScore = 5;
          // Duplicate weather or Clear Weather excess
          else if (def.type === "weather" && weatherCounts[def.weatherType] > 1) keepScore = 10;
          else if (def.type === "weather" && def.weatherType === "frost" && state.players.ai.factionId === "monsters") keepScore = 8;
          else if (def.abilities.includes("spy")) keepScore = 100;
          else if (def.abilities.includes("decoy")) keepScore = 92;
          else if (def.hero) keepScore = 95;
          else if (def.abilities.includes("medic")) keepScore = 85;
          else if (def.abilities.includes("scorch") || def.abilities.includes("scorch_c") || def.abilities.includes("scorch_r") || def.abilities.includes("scorch_s")) keepScore = 82;
          else if (def.type === "special") keepScore = 76;
          else if (def.type === "weather") keepScore = 40;
          else keepScore = 45 + (def.strength || 0) * 2;
        }

        if (keepScore < worstScore) {
          worstScore = keepScore;
          worstCard = c;
        }
      }

      if (worstCard && (diff === "easy" ? Math.random() < 0.5 : worstScore < 35)) {
        E.mulliganSwap(state, "ai", worstCard.uid);
        swaps++;
      } else {
        break;
      }
    }
    return swaps;
  }

  function pickBestMedicTarget(state, candidates) {
    if (!candidates || candidates.length === 0) return null;
    const diff = state.difficulty || "normal";
    if (diff === "easy") {
      return candidates[Math.floor(Math.random() * candidates.length)];
    }

    let best = candidates[0];
    let bestVal = -999;

    for (const c of candidates) {
      const def = DATA.getCardDef(c.cardId);
      let val = def.strength || 0;
      if (def.abilities.includes("spy")) val += 24;
      if (def.abilities.includes("medic") && candidates.length > 1) val += 14;
      if (def.abilities.includes("muster")) val += 8;
      if (def.abilities.includes("bond")) {
        // Check if another copy is already on AI's row
        const rk = def.row === "agile" ? "close" : def.row;
        const allies = state.players.ai.rows[rk].cards.filter(x => {
          const d = DATA.getCardDef(x.cardId);
          return d && d.bondGroup === def.bondGroup;
        }).length;
        val += allies * def.strength * 2;
      }
      if (def.abilities.includes("morale")) val += 5;
      if (def.abilities.includes("unit_horn")) val += 12;
      if (def.abilities.includes("scorch_c") && E.getRowScore(state, "player", "close") >= 10) val += 12;
      if (def.abilities.includes("scorch_r") && E.getRowScore(state, "player", "ranged") >= 10) val += 12;
      if (def.abilities.includes("scorch_s") && E.getRowScore(state, "player", "siege") >= 10) val += 12;

      // Account for active weather on target row
      const rk = def.row === "agile" ? pickBestAgileRow(state, c) : def.row;
      if (!def.abilities.includes("spy") && E.isRowWeathered(state, rk) && val > 1) {
        val -= Math.max(0, (def.strength || 0) - 1);
      }

      if (val > bestVal) {
        bestVal = val;
        best = c;
      }
    }
    return best;
  }

  function pickBestEmhyrTarget(state, candidates) {
    if (!candidates || candidates.length === 0) return null;
    // Prefer opponent's spies, medics, or highest strength unit
    let best = candidates[0];
    let bestVal = -999;
    for (const c of candidates) {
      const def = DATA.getCardDef(c.cardId);
      let val = def.strength || 0;
      if (def.abilities.includes("spy")) val += 30;
      if (def.abilities.includes("medic")) val += 16;
      if (def.abilities.includes("scorch_c") || def.abilities.includes("scorch_r") || def.abilities.includes("scorch_s")) val += 10;
      if (def.abilities.includes("unit_horn")) val += 10;
      if (val > bestVal) {
        bestVal = val;
        best = c;
      }
    }
    return best;
  }

  function pickBestAgileRow(state, card) {
    const closeWeathered = E.isRowWeathered(state, "close");
    const rangedWeathered = E.isRowWeathered(state, "ranged");
    const closeHorn = E.getRowHornActive(state, "ai", "close");
    const rangedHorn = E.getRowHornActive(state, "ai", "ranged");

    const closeScore = (closeWeathered ? 1 : 6) * (closeHorn ? 2 : 1) + state.players.ai.rows.close.cards.length * 0.2;
    const rangedScore = (rangedWeathered ? 1 : 6) * (rangedHorn ? 2 : 1) + state.players.ai.rows.ranged.cards.length * 0.2;
    return closeScore >= rangedScore ? "close" : "ranged";
  }

  // Generate all legal candidate moves for AI
  function enumerateMoves(state) {
    const moves = [];
    const ai = state.players.ai;

    for (const card of ai.hand) {
      const check = E.canPlayCard(state, "ai", card);
      if (!check.ok) continue;
      const def = DATA.getCardDef(card.cardId);

      if (def.abilities.includes("decoy")) {
        const targets = E.getDecoyTargets(state, "ai");
        for (const t of targets) {
          moves.push({ type: "card", uid: card.uid, def, options: { decoyTargetUid: t.card.uid }, targetDef: DATA.getCardDef(t.card.cardId) });
        }
      } else if (def.type === "special" && def.abilities.includes("horn")) {
        const rows = E.getValidHornRows(state, "ai");
        for (const rk of rows) {
          moves.push({ type: "card", uid: card.uid, def, options: { targetRow: rk } });
        }
      } else if (def.type === "unit" && def.row === "agile") {
        moves.push({ type: "card", uid: card.uid, def, options: { targetRow: "close" } });
        moves.push({ type: "card", uid: card.uid, def, options: { targetRow: "ranged" } });
      } else {
        moves.push({ type: "card", uid: card.uid, def, options: {} });
      }
    }

    if (E.canUseLeader(state, "ai").ok) {
      moves.push({ type: "leader", def: DATA.getCardDef(ai.leaderId), options: {} });
    }

    return moves;
  }

  function simulateMove(state, move) {
    const sim = E.cloneState(state);
    const beforeAi = E.getTotalScore(sim, "ai");
    const beforeP = E.getTotalScore(sim, "player");
    const beforeHand = sim.players.ai.hand.length;

    const opts = Object.assign({}, move.options, {
      aiPickMedic: pickBestMedicTarget,
      aiPickAgileRow: pickBestAgileRow,
      aiPickEmhyr: pickBestEmhyrTarget
    });

    if (move.type === "leader") {
      E.activateLeader(sim, "ai", opts);
    } else {
      E.playCard(sim, "ai", move.uid, opts);
    }

    const afterAi = E.getTotalScore(sim, "ai");
    const afterP = E.getTotalScore(sim, "player");
    const afterHand = sim.players.ai.hand.length;

    return {
      myDelta: afterAi - beforeAi,
      oppDelta: afterP - beforeP,
      netSwing: (afterAi - beforeAi) - (afterP - beforeP),
      handDelta: afterHand - beforeHand,
      afterAi,
      afterP
    };
  }

  function scoreMove(state, move, simResult, diff) {
    const ai = state.players.ai;
    const pl = state.players.player;
    const def = move.def;
    const isFinalRound = ai.gems === 1 && pl.gems === 1;
    const playerPassed = pl.passed;
    const curAi = E.getTotalScore(state, "ai");
    const curP = E.getTotalScore(state, "player");
    const needsWin = ai.gems === 1;
    const deficit = curP - curAi + (ai.factionId === "nilfgaard" && pl.factionId !== "nilfgaard" ? 0 : 1);

    let score = simResult.netSwing;

    // Value of card advantage (drawing cards / gaining hand cards via spy or Emhyr)
    const cardValue = isFinalRound ? 6 : 11;
    if (simResult.handDelta > 0) {
      // e.g. Spy (+1 net hand card) or Emhyr (+1 hand card)
      score += simResult.handDelta * cardValue;
    }

    if (move.type === "card") {
      // Spy priority in Round 1 & 2 when opponent hasn't passed
      if (def.abilities.includes("spy")) {
        if (!playerPassed && !isFinalRound) {
          score += diff === "hard" ? 22 : diff === "normal" ? 16 : 6;
        } else if (playerPassed) {
          // Don't feed opponent points when opponent already passed unless desperate for cards
          score -= 12;
        }
      }

      // Decoy heuristics: awesome for bouncing opponent's Spy or reusing Medic / Row Scorch!
      if (def.abilities.includes("decoy") && move.targetDef) {
        const td = move.targetDef;
        if (td.abilities.includes("spy")) {
          score += diff === "hard" ? 30 : diff === "normal" ? 22 : 10;
        } else if (td.abilities.includes("medic") && E.getRevivableUnits(state, "ai").length > 0) {
          score += diff === "hard" ? 18 : 12;
        } else if (td.abilities.includes("scorch_c") || td.abilities.includes("scorch_r") || td.abilities.includes("scorch_s")) {
          score += 10;
        } else {
          // Usually bad to decoy a plain unit unless stalling
          score -= 10;
        }
      }

      // Weather cards: don't play duplicate weather or weather that hurts AI
      if (def.type === "weather") {
        if (def.weatherType === "clear") {
          if (!state.weather.frost && !state.weather.fog && !state.weather.rain) {
            score -= 50;
          } else if (simResult.netSwing <= 0) {
            score -= 25;
          }
        } else {
          if (state.weather[def.weatherType]) {
            score -= 60;
          } else if (simResult.netSwing < (diff === "hard" ? 6 : 2)) {
            score -= 18;
          }
        }
      }

      // Global Scorch: never burn yourself unless netSwing is strongly positive
      if (def.abilities.includes("scorch")) {
        if (simResult.netSwing <= 0) score -= 45;
        else if (simResult.myDelta < 0) score -= 12;
        else if (simResult.netSwing < 8 && !playerPassed && diff === "hard") score -= 8; // save Scorch for big targets
      }

      // Commander's Horn: save for meaningful gain unless needed now
      if (def.type === "special" && def.abilities.includes("horn")) {
        if (simResult.myDelta < (diff === "hard" ? 10 : 6) && !playerPassed) {
          score -= 18;
        }
      }

      // Medic: save when graveyard is empty
      if (def.abilities.includes("medic") && E.getRevivableUnits(state, "ai").length === 0) {
        score -= diff === "hard" ? 10 : 5;
      }

      // Resource conservation on Normal/Hard: if opponent passed and this card overtakes cleanly, prefer spending the CHEAPEST winning card!
      if (playerPassed && diff !== "easy") {
        const overtakes =
          simResult.afterAi > simResult.afterP ||
          (simResult.afterAi === simResult.afterP && ai.factionId === "nilfgaard" && pl.factionId !== "nilfgaard");
        if (overtakes) {
          // Bonus for winning in 1 card, slight penalty for overkilling with huge heroes
          const overkill = simResult.afterAi - simResult.afterP;
          score += 35 - Math.min(20, overkill * 0.6) - (def.hero ? 6 : 0);
        }
      }

      // Hard AI slight tempo preference: play muster early to thin deck, save big heroes for late unless needed
      if (diff === "hard" && !playerPassed && !isFinalRound) {
        if (def.abilities.includes("muster") && simResult.myDelta >= 10) {
          score += 5;
        }
        if (def.hero && def.strength >= 10 && !def.abilities.includes("spy") && state.round === 1) {
          score -= 4; // save big heroes for Round 2/3 when possible
        }
      }
    } else if (move.type === "leader") {
      // Leader ability evaluation
      if (def.abilities.includes("foltest_siegemaster") || def.abilities.includes("eredin_commander")) {
        if (simResult.myDelta < (diff === "hard" ? 12 : 7) && !playerPassed && !needsWin) {
          score -= 22; // wait for more units on that row!
        } else {
          score += 4; // Leader doesn't cost a hand card!
        }
      } else if (def.abilities.includes("emhyr_relentless")) {
        score += 10; // Free card from opponent's grave!
      } else if (def.abilities.includes("francesca_hope")) {
        if (simResult.myDelta < 4 && !playerPassed) score -= 12;
        else score += 5;
      }
    }

    // Add controlled noise for Easy / Normal
    if (diff === "easy") {
      score += (Math.random() - 0.5) * 16;
    } else if (diff === "normal") {
      score += (Math.random() - 0.5) * 4;
    }

    return score;
  }

  function chooseAction(state) {
    const diff = state.difficulty || "normal";
    const ai = state.players.ai;
    const pl = state.players.player;
    const aiScore = E.getTotalScore(state, "ai");
    const pScore = E.getTotalScore(state, "player");
    const aiWinsTie = ai.factionId === "nilfgaard" && pl.factionId !== "nilfgaard";
    const aiCurrentlyWinning = aiScore > pScore || (aiScore === pScore && aiWinsTie);

    // 1. If player already passed and AI is already winning -> ALWAYS PASS!
    if (pl.passed && aiCurrentlyWinning) {
      return { type: "pass", reason: "已領先且對手已放棄" };
    }

    const moves = enumerateMoves(state);
    if (moves.length === 0) {
      return { type: "pass", reason: "無可用手牌或領袖" };
    }

    // Evaluate all candidate moves
    let bestMove = null;
    let bestScore = -Infinity;
    let bestSim = null;

    for (const m of moves) {
      const simRes = simulateMove(state, m);
      const sc = scoreMove(state, m, simRes, diff);
      if (sc > bestScore) {
        bestScore = sc;
        bestMove = m;
        bestSim = simRes;
      }
    }

    // 2. Strategic Pass Checks
    const deficit = pScore - aiScore + (aiWinsTie ? 0 : 1);
    const lead = aiScore - pScore;
    const aiBoardCount =
      ai.rows.close.cards.length + ai.rows.ranged.cards.length + ai.rows.siege.cards.length;
    const hasUnplayedSpy = ai.hand.some(c => DATA.getCardDef(c.cardId).abilities.includes("spy"));

    // Case A: Player already passed, AI is behind
    if (pl.passed && !aiCurrentlyWinning) {
      const singleMoveWins =
        bestSim.afterAi > bestSim.afterP || (bestSim.afterAi === bestSim.afterP && aiWinsTie);

      if (ai.gems === 1) {
        // Must win this round or lose the match!
        // Only pass if literally no move improves score at all
        if (bestSim.netSwing <= 0 && !bestMove.def.abilities.includes("spy") && bestMove.type !== "leader") {
          return { type: "pass", reason: "無法反超" };
        }
        return bestMove;
      }

      // AI has 2 gems (can afford to lose this round and save cards!)
      if (singleMoveWins) {
        // Winning with 1 card is great unless we're way down in hand size on Hard & losing nothing
        return bestMove;
      }
      // Need 2+ cards to catch up
      const passThreshold = diff === "hard" ? 16 : diff === "normal" ? 22 : 34;
      if (deficit > passThreshold || (diff === "hard" && ai.hand.length <= pl.hand.length - 1 && deficit > 10)) {
        return { type: "pass", reason: "差距過大，戰術性省牌" };
      }
      if (bestSim.netSwing <= 0) {
        return { type: "pass", reason: "無有效反超手段" };
      }
      return bestMove;
    }

    // Case B: Player has NOT passed yet
    // B1: Round 2 when AI won Round 1 (ai.gems === 2 && pl.gems === 1) -> Dry Pass / Bleed!
    if (ai.gems === 2 && pl.gems === 1) {
      // Play Spies first for free card advantage!
      if (hasUnplayedSpy && bestMove.type === "card" && bestMove.def.abilities.includes("spy")) {
        return bestMove;
      }
      if (diff === "hard") {
        // If player still has >= 4 cards and AI doesn't have a huge card advantage, dry-pass to force player to spend cards!
        if (pl.hand.length >= 3 && ai.hand.length <= pl.hand.length + 1) {
          if (aiBoardCount === 0 || lead < 15) {
            return { type: "pass", reason: "第 2 局戰術空過，逼迫對手交牌" };
          }
        }
      } else if (diff === "normal") {
        if (pl.hand.length >= 4 && ai.hand.length <= pl.hand.length && aiBoardCount <= 1) {
          return { type: "pass", reason: "保留手牌迎戰決勝局" };
        }
      }
    }

    // B2: Round 1 (both have 2 gems) -> Tactical Pass on big lead OR big deficit
    if (ai.gems === 2 && pl.gems === 2) {
      if (!hasUnplayedSpy) {
        const bigLead = diff === "hard" ? 20 : diff === "normal" ? 26 : 38;
        if (lead >= bigLead && aiBoardCount >= 2 && ai.hand.length <= pl.hand.length + 1) {
          return { type: "pass", reason: "戰力大幅領先，主動放棄逼對手多出牌" };
        }
        const bigDeficit = diff === "hard" ? 24 : diff === "normal" ? 30 : 42;
        if (deficit >= bigDeficit && ai.hand.length >= 4 && pl.hand.length <= ai.hand.length + 1) {
          return { type: "pass", reason: "落後過多，戰術讓出第 1 局保留牌差" };
        }
      }
    }

    // B3: Final / must-win round (ai.gems === 1)
    if (ai.gems === 1) {
      // Only pass if massively ahead and opponent has almost no cards left
      if (lead >= 45 && pl.hand.length <= 1 && !hasUnplayedSpy) {
        return { type: "pass", reason: "勝券在握" };
      }
      // If best move actually hurts AI (e.g., only a self-harming scorch/weather left) and AI is ahead, pass
      if (aiCurrentlyWinning && bestSim.netSwing < 0 && bestMove.type === "card" && (bestMove.def.type === "weather" || bestMove.def.abilities.includes("scorch"))) {
        return { type: "pass", reason: "保留現有領先分數" };
      }
    }

    return bestMove;
  }

  function executeTurn(state) {
    const action = chooseAction(state);
    if (!action || action.type === "pass") {
      E.passTurn(state, "ai", false);
      return { action: "pass" };
    }

    const opts = Object.assign({}, action.options, {
      aiPickMedic: pickBestMedicTarget,
      aiPickAgileRow: pickBestAgileRow,
      aiPickEmhyr: pickBestEmhyrTarget
    });

    if (action.type === "leader") {
      E.activateLeader(state, "ai", opts);
      return { action: "leader", def: action.def };
    }

    E.playCard(state, "ai", action.uid, opts);
    return { action: "card", def: action.def };
  }

  return {
    performMulligan,
    chooseAction,
    executeTurn,
    pickBestMedicTarget,
    pickBestAgileRow,
    pickBestEmhyrTarget
  };
})();
