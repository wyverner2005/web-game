"use strict";

window.GwentAI = (function () {
  const DATA = window.GWENT_DATA;
  const E = window.GwentEngine;

  function otherSide(side) {
    return side === "player" ? "ai" : "player";
  }

  // Smart mulligan for a side (default "ai") before Round 1
  function performMulligan(state, side = "ai") {
    const diff = state.difficulty || "normal";
    const maxSwaps = diff === "easy" ? 1 : 2;
    let swaps = 0;

    for (let step = 0; step < maxSwaps; step++) {
      const hand = state.players[side].hand;
      if (hand.length === 0 || state.players[side].deck.length === 0) break;

      let worstCard = null;
      let worstScore = 999;

      const musterCounts = {};
      const weatherCounts = {};
      let hasCerys = false;
      let hasBerserker = false;
      for (const c of hand) {
        const def = DATA.getCardDef(c.cardId);
        if (!def) continue;
        const mKey = def.musterTag || def.musterGroup;
        if (mKey) musterCounts[mKey] = (musterCounts[mKey] || 0) + 1;
        if (def.type === "weather") weatherCounts[def.weatherType] = (weatherCounts[def.weatherType] || 0) + 1;
        if (def.id === 502) hasCerys = true;
        if (def.abilities.includes("berserker")) hasBerserker = true;
      }

      for (const c of hand) {
        const def = DATA.getCardDef(c.cardId);
        if (!def) continue;
        let keepScore = 50;

        if (diff === "easy") {
          keepScore = Math.random() * 60 + (def.strength || 0);
        } else {
          const mKey = def.musterTag || def.musterGroup;
          if (def.musterTag === "roach") keepScore = 2;
          else if (hasCerys && def.id === 523) keepScore = 4; // Keep Shield Maidens in deck for Cerys!
          else if (mKey && musterCounts[mKey] > 1) keepScore = 5;
          else if (def.type === "weather" && weatherCounts[def.weatherType] > 1) keepScore = 10;
          else if (def.type === "weather" && def.weatherType === "frost" && state.players[side].factionId === "monsters") keepScore = 8;
          else if (def.abilities.includes("mardroeme") && !hasBerserker && def.type === "special") keepScore = 28;
          else if (def.abilities.includes("spy")) keepScore = 100;
          else if (def.abilities.includes("decoy")) keepScore = 92;
          else if (def.hero) keepScore = 95;
          else if (def.abilities.includes("medic")) keepScore = 85;
          else if (def.abilities.includes("avenger")) keepScore = 84;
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
        E.mulliganSwap(state, side, worstCard.uid);
        swaps++;
      } else {
        break;
      }
    }
    return swaps;
  }

  function pickBestMedicTarget(state, candidates, side = "ai") {
    if (!candidates || candidates.length === 0) return null;
    const diff = state.difficulty || "normal";
    if (diff === "easy") {
      return candidates[Math.floor(Math.random() * candidates.length)];
    }

    const opp = otherSide(side);
    let best = candidates[0];
    let bestVal = -999;

    for (const c of candidates) {
      const def = DATA.getCardDef(c.cardId);
      let val = def.strength || 0;
      if (def.abilities.includes("spy")) val += 24;
      if (def.abilities.includes("medic") && candidates.length > 1) val += 14;
      if (def.abilities.includes("muster")) val += 8;
      if (def.abilities.includes("bond")) {
        const rk = def.row === "agile" ? "close" : def.row;
        const allies = state.players[side].rows[rk].cards.filter(x => {
          const d = DATA.getCardDef(x.cardId);
          return d && d.bondGroup === def.bondGroup;
        }).length;
        val += allies * def.strength * 2;
      }
      if (def.abilities.includes("morale")) val += 5;
      if (def.abilities.includes("unit_horn")) val += 12;
      if (def.abilities.includes("scorch_c") && E.getRowScore(state, opp, "close") >= 10) val += 12;
      if (def.abilities.includes("scorch_r") && E.getRowScore(state, opp, "ranged") >= 10) val += 12;
      if (def.abilities.includes("scorch_s") && E.getRowScore(state, opp, "siege") >= 10) val += 12;

      const rk = def.row === "agile" ? pickBestAgileRow(state, c, side) : def.row;
      if (!def.abilities.includes("spy") && E.isRowWeathered(state, rk) && val > 1) {
        const hasBran = E.hasActivePassiveLeader && E.hasActivePassiveLeader(state, side, "skellige_bran");
        val -= hasBran ? Math.floor((def.strength || 0) / 2) : Math.max(0, (def.strength || 0) - 1);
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

  function pickBestAgileRow(state, card, side = "ai") {
    const closeWeathered = E.isRowWeathered(state, "close");
    const rangedWeathered = E.isRowWeathered(state, "ranged");
    const closeHorn = E.getRowHornActive(state, side, "close");
    const rangedHorn = E.getRowHornActive(state, side, "ranged");
    const hasBran = E.hasActivePassiveLeader && E.hasActivePassiveLeader(state, side, "skellige_bran");
    const wFactor = hasBran ? 3 : 1;

    const closeScore = (closeWeathered ? wFactor : 6) * (closeHorn ? 2 : 1) + state.players[side].rows.close.cards.length * 0.25;
    const rangedScore = (rangedWeathered ? wFactor : 6) * (rangedHorn ? 2 : 1) + state.players[side].rows.ranged.cards.length * 0.25;
    return closeScore >= rangedScore ? "close" : "ranged";
  }

  // Generate all legal candidate moves for side
  function enumerateMoves(state, side = "ai") {
    const moves = [];
    const me = state.players[side];

    for (const card of me.hand) {
      const check = E.canPlayCard(state, side, card);
      if (!check.ok) continue;
      const def = DATA.getCardDef(card.cardId);
      if (!def) continue;

      if (def.abilities.includes("decoy")) {
        const targets = E.getDecoyTargets(state, side);
        for (const t of targets) {
          moves.push({ type: "card", uid: card.uid, def, options: { decoyTargetUid: t.card.uid }, targetDef: DATA.getCardDef(t.card.cardId) });
        }
      } else if (def.type === "special" && def.abilities.includes("horn")) {
        const rows = E.getValidHornRows(state, side);
        for (const rk of rows) {
          moves.push({ type: "card", uid: card.uid, def, options: { targetRow: rk } });
        }
      } else if (def.type === "special" && def.abilities.includes("mardroeme")) {
        const rows = E.getValidMardroemeRows ? E.getValidMardroemeRows(state, side) : ["close", "ranged"];
        for (const rk of rows) {
          if (rk === "siege") continue; // Berserkers only exist on close & ranged
          moves.push({ type: "card", uid: card.uid, def, options: { targetRow: rk } });
        }
      } else if (def.type === "unit" && def.row === "agile") {
        moves.push({ type: "card", uid: card.uid, def, options: { targetRow: "close" } });
        moves.push({ type: "card", uid: card.uid, def, options: { targetRow: "ranged" } });
      } else {
        moves.push({ type: "card", uid: card.uid, def, options: {} });
      }
    }

    if (E.canUseLeader(state, side).ok) {
      const lDef = DATA.getCardDef(me.leaderId);
      const lAb = lDef && lDef.abilities[0];
      if (lAb === "eredin_king") {
        // Pick best distinct weather type from deck
        const seenW = new Set();
        for (const wc of me.deck) {
          const wd = DATA.getCardDef(wc.cardId);
          if (wd && wd.type === "weather" && !seenW.has(wd.weatherType)) {
            seenW.add(wd.weatherType);
            moves.push({ type: "leader", def: lDef, options: { weatherCardUid: wc.uid } });
          }
        }
      } else if (lAb === "skellige_arnjolf" && typeof E.getArnjolfCandidates === "function") {
        for (const cand of E.getArnjolfCandidates(state, side)) {
          moves.push({ type: "leader", def: lDef, options: { arnjolfUid: cand.uid } });
        }
      } else if (lAb === "skellige_harald" && typeof E.getValidMardroemeRows === "function") {
        for (const rk of E.getValidMardroemeRows(state, side)) {
          if (rk === "siege") continue;
          moves.push({ type: "leader", def: lDef, options: { targetRow: rk } });
        }
      } else {
        moves.push({ type: "leader", def: lDef, options: { _autoResolve: true } });
      }
    }

    return moves;
  }

  function simulateMove(state, move, side = "ai") {
    const opp = otherSide(side);
    const sim = E.cloneState(state);
    const beforeMe = E.getTotalScore(sim, side);
    const beforeOpp = E.getTotalScore(sim, opp);
    const beforeHand = sim.players[side].hand.length;

    const opts = Object.assign({}, move.options, {
      _autoResolveMedic: true,
      _autoResolve: true,
      aiPickMedic: (st, cands) => pickBestMedicTarget(st, cands, side),
      aiPickAgileRow: (st, card) => pickBestAgileRow(st, card, side),
      aiPickEmhyr: pickBestEmhyrTarget
    });

    if (move.type === "leader") {
      E.activateLeader(sim, side, opts);
    } else {
      E.playCard(sim, side, move.uid, opts);
    }

    const afterMe = E.getTotalScore(sim, side);
    const afterOpp = E.getTotalScore(sim, opp);
    const afterHand = sim.players[side].hand.length;

    return {
      myDelta: afterMe - beforeMe,
      oppDelta: afterOpp - beforeOpp,
      netSwing: (afterMe - beforeMe) - (afterOpp - beforeOpp),
      handDelta: afterHand - beforeHand,
      afterMe,
      afterOpp
    };
  }

  function scoreMove(state, move, simResult, diff, side = "ai") {
    const opp = otherSide(side);
    const me = state.players[side];
    const pl = state.players[opp];
    const def = move.def;
    const isFinalRound = me.gems === 1 && pl.gems === 1;
    const oppPassed = pl.passed;
    const needsWin = me.gems === 1;

    let score = simResult.netSwing;

    const cardValue = isFinalRound ? 6 : 11;
    if (simResult.handDelta > 0) {
      score += simResult.handDelta * cardValue;
    }

    if (move.type === "card") {
      // Spy priority
      if (def.abilities.includes("spy")) {
        if (!oppPassed && !isFinalRound) {
          score += diff === "hard" ? 22 : diff === "normal" ? 16 : 6;
        } else if (oppPassed) {
          score -= 12;
        }
      }

      // Decoy heuristics
      if (def.abilities.includes("decoy") && move.targetDef) {
        const td = move.targetDef;
        if (td.abilities.includes("spy")) {
          score += diff === "hard" ? 30 : diff === "normal" ? 22 : 10;
        } else if (td.abilities.includes("medic") && E.getRevivableUnits(state, side).length > 0) {
          score += diff === "hard" ? 18 : 12;
        } else if (td.abilities.includes("scorch_c") || td.abilities.includes("scorch_r") || td.abilities.includes("scorch_s")) {
          score += 10;
        } else {
          score -= 10;
        }
      }

      // Skellige: Mardroeme special card & Berserker synergy
      if (def.type === "special" && def.abilities.includes("mardroeme")) {
        const rk = move.options.targetRow;
        const berserkersOnRow = me.rows[rk].cards.filter(c => {
          const d = DATA.getCardDef(c.cardId);
          return d && d.abilities.includes("berserker");
        }).length;
        const berserkersInHand = me.hand.filter(c => {
          const d = DATA.getCardDef(c.cardId);
          return d && d.abilities.includes("berserker") && d.row === rk;
        }).length;
        if (berserkersOnRow > 0) {
          score += berserkersOnRow * 6; // Immediate huge transform!
        } else if (berserkersInHand > 0 && !oppPassed) {
          score += 4; // Pre-buff row for Berserker in hand
        } else {
          score -= 40; // Don't waste Mardroeme on an empty row with no Berserkers!
        }
      }

      // Skellige: Kambi & Cow (Summon Avenger) — strong in R1/R2, avoid wasting in R3!
      if (def.abilities.includes("avenger")) {
        const avengerVal = def.id === 525 ? 11 : 8;
        if (!isFinalRound) {
          score += avengerVal * (diff === "hard" ? 1.15 : 0.9);
        } else {
          score -= 12; // No next round in R3
        }
      }

      // Weather cards (including Skellige Storm)
      if (def.type === "weather") {
        if (def.weatherType === "clear") {
          const anyW = !!(state.weather.frost || state.weather.fog || state.weather.rain || state.weather.storm);
          if (!anyW) score -= 50;
          else if (simResult.netSwing <= 0) score -= 25;
        } else {
          if (state.weather[def.weatherType]) {
            score -= 60;
          } else if (simResult.netSwing < (diff === "hard" ? 6 : 2)) {
            score -= 18;
          }
        }
      }

      // Global Scorch (Special or Clan Dimun Pirate)
      if (def.abilities.includes("scorch")) {
        if (simResult.netSwing <= 0) score -= 45;
        else if (simResult.myDelta < 0) score -= 12;
        else if (simResult.netSwing < 8 && !oppPassed && diff === "hard") score -= 8;
      }

      // Commander's Horn
      if (def.type === "special" && def.abilities.includes("horn")) {
        if (simResult.myDelta < (diff === "hard" ? 10 : 6) && !oppPassed) {
          score -= 18;
        }
      }

      // Medic
      if (def.abilities.includes("medic") && E.getRevivableUnits(state, side).length === 0) {
        score -= diff === "hard" ? 10 : 5;
      }

      // Resource conservation when opponent passed
      if (oppPassed && diff !== "easy") {
        const overtakes =
          simResult.afterMe > simResult.afterOpp ||
          (simResult.afterMe === simResult.afterOpp && me.factionId === "nilfgaard" && pl.factionId !== "nilfgaard");
        if (overtakes) {
          const overkill = simResult.afterMe - simResult.afterOpp;
          score += 35 - Math.min(20, overkill * 0.6) - (def.hero ? 6 : 0);
        }
      }

      // Hard AI tempo & Skellige R3 preservation
      if (diff === "hard" && !oppPassed && !isFinalRound) {
        if (def.abilities.includes("muster") && simResult.myDelta >= 10) {
          score += 5;
        }
        if (def.hero && def.strength >= 10 && !def.abilities.includes("spy") && state.round === 1) {
          score -= 4;
        }
      }
    } else if (move.type === "leader") {
      const ab = def.abilities[0];
      if (ab === "foltest_siegemaster" || ab === "eredin_commander" || ab === "francesca_beautiful") {
        if (simResult.myDelta < (diff === "hard" ? 12 : 7) && !oppPassed && !needsWin) score -= 22;
        else score += 4;
      } else if (ab === "foltest_steelforged" || ab === "foltest_medell" || ab === "francesca_queen") {
        if (simResult.netSwing < (diff === "hard" ? 8 : 5) && !oppPassed) score -= 14;
        else score += 6;
      } else if (ab === "foltest_lord") {
        if (simResult.netSwing <= 2) score -= 35;
        else score += 4;
      } else if (ab === "foltest_king" || ab === "emhyr_majesty" || ab === "francesca_pureblood" || ab === "eredin_king") {
        if (simResult.netSwing < (diff === "hard" ? 7 : 3)) score -= 24;
        else score += 4;
      } else if (ab === "emhyr_relentless" || ab === "eredin_bringer") {
        score += 10;
      } else if (ab === "emhyr_emperor") {
        score += oppPassed ? -10 : 2;
      } else if (ab === "eredin_destroyer") {
        score += me.hand.length >= 4 && !oppPassed ? 1 : -12;
      } else if (ab === "francesca_hope") {
        if (simResult.myDelta < 4 && !oppPassed) score -= 12;
        else score += 5;
      } else if (ab === "skellige_crach") {
        // Avoid wiping strong Skellige Round 3 graveyard unless opponent grave is much stronger!
        const ownRevivable = E.getRevivableUnits(state, side);
        const ownBestStr = ownRevivable.reduce((acc, c) => acc + (DATA.getCardDef(c.cardId).strength || 0), 0);
        const oppRevivable = E.getRevivableUnits(state, opp);
        const oppBestStr = oppRevivable.reduce((acc, c) => acc + (DATA.getCardDef(c.cardId).strength || 0), 0);
        if (state.round < 3 && ownRevivable.length >= 2 && ownBestStr >= 14) {
          score -= 32; // Protect Skellige R3 resurrection!
        } else if (oppBestStr > ownBestStr + 8 && pl.factionId === "nilfgaard") {
          score += 8; // Disrupt Nilfgaard medics
        } else {
          score -= 10;
        }
      } else if (ab === "skellige_arnjolf") {
        if (simResult.myDelta >= (diff === "hard" ? 12 : 8)) score += 10;
        else if (!oppPassed && simResult.myDelta < 6) score -= 12;
        else score += 4;
      } else if (ab === "skellige_harald") {
        const rk = move.options && move.options.targetRow;
        const bOnRow = rk ? me.rows[rk].cards.filter(c => {
          const d = DATA.getCardDef(c.cardId);
          return d && d.abilities && d.abilities.includes("berserker");
        }).length : 0;
        if (bOnRow > 0) score += bOnRow * 8 + 4;
        else score -= 35;
      } else if (ab === "skellige_eist") {
        if (state.weather.storm) score -= 50;
        else if (simResult.netSwing < (diff === "hard" ? 7 : 3)) score -= 24;
        else score += 5;
      }
    }

    if (diff === "easy") {
      score += (Math.random() - 0.5) * 16;
    } else if (diff === "normal") {
      score += (Math.random() - 0.5) * 4;
    }

    return score;
  }

  function chooseAction(state, side = "ai") {
    const opp = otherSide(side);
    const diff = state.difficulty || "normal";
    const me = state.players[side];
    const pl = state.players[opp];
    const myScore = E.getTotalScore(state, side);
    const oppScore = E.getTotalScore(state, opp);
    const iWinTie = me.factionId === "nilfgaard" && pl.factionId !== "nilfgaard";
    const currentlyWinning = myScore > oppScore || (myScore === oppScore && iWinTie);

    if (pl.passed && currentlyWinning) {
      return { type: "pass", reason: "已領先且對手已放棄" };
    }

    const moves = enumerateMoves(state, side);
    if (moves.length === 0) {
      return { type: "pass", reason: "無可用手牌或領袖" };
    }

    let bestMove = null;
    let bestScore = -Infinity;
    let bestSim = null;

    for (const m of moves) {
      const simRes = simulateMove(state, m, side);
      const sc = scoreMove(state, m, simRes, diff, side);
      if (sc > bestScore) {
        bestScore = sc;
        bestMove = m;
        bestSim = simRes;
      }
    }

    const deficit = oppScore - myScore + (iWinTie ? 0 : 1);
    const lead = myScore - oppScore;
    const myBoardCount =
      me.rows.close.cards.length + me.rows.ranged.cards.length + me.rows.siege.cards.length;
    const hasUnplayedSpy = me.hand.some(c => DATA.getCardDef(c.cardId).abilities.includes("spy"));

    if (pl.passed && !currentlyWinning) {
      const singleMoveWins =
        bestSim.afterMe > bestSim.afterOpp || (bestSim.afterMe === bestSim.afterOpp && iWinTie);

      if (me.gems === 1) {
        if (bestSim.netSwing <= 0 && !bestMove.def.abilities.includes("spy") && bestMove.type !== "leader") {
          return { type: "pass", reason: "無法反超" };
        }
        return bestMove;
      }

      if (singleMoveWins) return bestMove;
      const passThreshold = diff === "hard" ? 16 : diff === "normal" ? 22 : 34;
      if (deficit > passThreshold || (diff === "hard" && me.hand.length <= pl.hand.length - 1 && deficit > 10)) {
        return { type: "pass", reason: "差距過大，戰術性省牌" };
      }
      if (bestSim.netSwing <= 0) {
        return { type: "pass", reason: "無有效反超手段" };
      }
      return bestMove;
    }

    // Round 2 when ahead 2 gems vs 1 gem
    if (me.gems === 2 && pl.gems === 1) {
      if (hasUnplayedSpy && bestMove.type === "card" && bestMove.def.abilities.includes("spy")) {
        return bestMove;
      }
      if (diff === "hard") {
        if (pl.hand.length >= 3 && me.hand.length <= pl.hand.length + 1) {
          if (myBoardCount === 0 || lead < 15) {
            return { type: "pass", reason: "第 2 局戰術空過，逼迫對手交牌" };
          }
        }
      } else if (diff === "normal") {
        if (pl.hand.length >= 4 && me.hand.length <= pl.hand.length && myBoardCount <= 1) {
          return { type: "pass", reason: "保留手牌迎戰決勝局" };
        }
      }
    }

    // Round 1 tactical pass
    if (me.gems === 2 && pl.gems === 2) {
      if (!hasUnplayedSpy) {
        const bigLead = diff === "hard" ? 20 : diff === "normal" ? 26 : 38;
        if (lead >= bigLead && myBoardCount >= 2 && me.hand.length <= pl.hand.length + 1) {
          return { type: "pass", reason: "戰力大幅領先，主動放棄逼對手多出牌" };
        }
        const bigDeficit = diff === "hard" ? 24 : diff === "normal" ? 30 : 42;
        if (deficit >= bigDeficit && me.hand.length >= 4 && pl.hand.length <= me.hand.length + 1) {
          return { type: "pass", reason: "落後過多，戰術讓出第 1 局保留牌差" };
        }
      }
    }

    // Final round
    if (me.gems === 1) {
      if (lead >= 45 && pl.hand.length <= 1 && !hasUnplayedSpy) {
        return { type: "pass", reason: "勝券在握" };
      }
      if (currentlyWinning && bestSim.netSwing < 0 && bestMove.type === "card" && (bestMove.def.type === "weather" || bestMove.def.abilities.includes("scorch") || bestMove.def.abilities.includes("mardroeme"))) {
        return { type: "pass", reason: "保留現有領先分數" };
      }
    }

    return bestMove;
  }

  function executeTurn(state, side = "ai") {
    const action = chooseAction(state, side);
    if (!action || action.type === "pass") {
      E.passTurn(state, side, false);
      return { action: "pass" };
    }

    const opts = Object.assign({}, action.options, {
      _autoResolveMedic: true,
      _autoResolve: true,
      aiPickMedic: (st, cands) => pickBestMedicTarget(st, cands, side),
      aiPickAgileRow: (st, card) => pickBestAgileRow(st, card, side),
      aiPickEmhyr: pickBestEmhyrTarget
    });

    if (action.type === "leader") {
      const res = E.activateLeader(state, side, opts);
      return { action: "leader", def: action.def, ok: res.ok };
    }

    const res = E.playCard(state, side, action.uid, opts);
    return { action: "card", def: action.def, ok: res.ok };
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
