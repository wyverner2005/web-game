/* ==========================================================================
   GWENT TACTICS — 3-Tier AI & Compact Tactical Advisor (v1.0.0)
   ========================================================================== */
(function (global) {
  "use strict";

  const getData = () => global.GwentData;

  function evaluateCardPlay(engine, side, cardId, difficulty) {
    const D = getData();
    const def = D.getCardById(cardId);
    if (!def) return { score: -999, row: "melee", targetInfo: {} };
    const st = engine.state;
    const opp = side === "player" ? "ai" : "player";
    const s = st.sides[side];
    const o = st.sides[opp];

    // Pick best row
    let row = def.row === "ranged" ? "ranged" : "melee";
    if (def.row === "any") {
      if (def.keywords && def.keywords.includes("formation")) {
        row = def.orderAbilityId ? "melee" : "ranged";
      } else {
        row = s.rows.melee.length <= s.rows.ranged.length ? "melee" : "ranged";
      }
    }

    let score = def.power || 0;
    let targetInfo = {};

    // Target evaluation
    if (def.targetType === "target_enemy") {
      const valid = engine.getValidTargets(side, "target_enemy");
      if (valid.length === 0) {
        score -= 2; // No enemy target
      } else {
        let bestUid = valid[0], bestVal = -99;
        for (const uid of valid) {
          const loc = engine.findUnit(uid);
          if (!loc) continue;
          const u = loc.unit;
          let v = u.power;
          if (def.keywords && def.keywords.includes("poison")) {
            v = u.poison >= 1 ? u.power * 2.5 : u.power * 0.9;
          } else if (def.keywords && def.keywords.includes("lock")) {
            v = (u.orderCharges > 0 || u.abilityId.endsWith("_engine") || u.defender) ? u.power + 6 : u.power * 0.5;
          } else if (def.id === "neu_wanderer") {
            v = u.power >= 9 ? u.power + 10 : -10;
          } else if (def.id === "sh_assassinate") {
            const isolated = engine.getAdjacentUnits(uid).length === 0;
            v = isolated ? 8 : 5;
          }
          if (u.shield) v *= 0.4;
          if (v > bestVal) { bestVal = v; bestUid = uid; }
        }
        targetInfo.targetUid = bestUid;
        score += Math.min(12, bestVal * 0.6 + 2);
      }
    } else if (def.targetType === "target_ally") {
      const valid = engine.getValidTargets(side, "target_ally");
      if (valid.length === 0) {
        score -= 3;
      } else {
        let bestUid = valid[0], bestVal = -99;
        for (const uid of valid) {
          const loc = engine.findUnit(uid);
          if (!loc) continue;
          const u = loc.unit;
          let v = 4;
          if (def.keywords && def.keywords.includes("consume")) {
            v = (u.abilityId && u.abilityId.endsWith("_deathwish")) ? u.power + 5 : u.power * 0.8;
          } else if (def.id === "neu_horn") {
            v = 2 + engine.getAdjacentUnits(uid).length * 2;
          } else if (u.shield || u.defender) {
            v += 2;
          }
          if (v > bestVal) { bestVal = v; bestUid = uid; }
        }
        targetInfo.targetUid = bestUid;
        score += Math.max(2, bestVal * 0.55);
      }
    } else if (def.targetType === "target_row_enemy") {
      const mCount = o.rows.melee.length;
      const rCount = o.rows.ranged.length;
      targetInfo.targetRow = mCount >= rCount ? "melee" : "ranged";
      score += Math.max(mCount, rCount) * 2;
    } else if (def.targetType === "target_row_ally") {
      const mCount = s.rows.melee.length;
      const rCount = s.rows.ranged.length;
      targetInfo.targetRow = mCount >= rCount ? "melee" : "ranged";
      score += Math.max(mCount, rCount) * 1.5 + 3;
    } else if (def.targetType === "target_graveyard") {
      const cands = s.graveyard.filter(cid => {
        const c = D.getCardById(cid);
        return c && c.type === "unit" && c.tier === "bronze";
      });
      if (cands.length > 0) {
        cands.sort((a, b) => D.getCardById(b).provision - D.getCardById(a).provision);
        targetInfo.graveyardCardId = cands[0];
        score += D.getCardById(cands[0]).power + 2;
      } else {
        score -= 4;
      }
    } else if (def.targetType === "target_any_unit") {
      const enemies = engine.getValidTargets(side, "target_enemy");
      if (enemies.length > 0) {
        targetInfo.targetUid = enemies[0];
        score += 3;
      } else {
        const allies = engine.getValidTargets(side, "target_ally");
        if (allies.length > 0) { targetInfo.targetUid = allies[0]; score += 2; }
      }
    }

    // Engine / Gold priority adjustment
    if (difficulty === "hard") {
      if (def.abilityId && def.abilityId.endsWith("_engine")) score += 3;
      // Save highest gold finisher in R1 if already ahead
      const diff = engine.getTotalPower(side) - engine.getTotalPower(opp);
      if (st.round === 1 && diff > 6 && def.tier === "gold") score -= 3;
    }

    if (difficulty === "easy") {
      score += (Math.random() * 6 - 3);
    }

    // Adjacent insert index: place next to existing allies for adjacency synergy
    const rowArr = s.rows[row];
    const insertIndex = rowArr.length > 0 ? Math.min(rowArr.length, 1) : 0;

    return { score, row, insertIndex, targetInfo, def };
  }

  function takeAITurn(engine) {
    const st = engine.state;
    if (!st || st.phase !== "play" || st.activeSide !== "ai" || st.passed.ai) return;

    const diff = st.aiDifficulty || "normal";
    const ai = st.sides.ai;
    const myScore = engine.getTotalPower("ai");
    const oppScore = engine.getTotalPower("player");
    const lead = myScore - oppScore;

    // 1. Use ready Orders first (on normal/hard)
    if (diff !== "easy") {
      for (const u of engine.getAllUnits("ai")) {
        if (!u.locked && u.orderCharges > 0 && u.orderCooldown <= 0 && u.orderAbilityId) {
          const validE = engine.getValidTargets("ai", "target_enemy");
          const validA = engine.getValidTargets("ai", "target_ally");
          const tInfo = {};
          if (validE.length) tInfo.targetUid = validE[0];
          if (u.type === "stratagem" || u.orderAbilityId === "ib_valerius_order" || u.orderAbilityId === "as_oracle_order") {
            if (validA.length) tInfo.targetUid = validA[0];
          }
          engine.useOrder("ai", u.uid, tInfo);
        }
      }
    }

    // Recalculate after orders
    const newLead = engine.getTotalPower("ai") - engine.getTotalPower("player");

    // 2. Pass check
    if (st.passed.player) {
      if (newLead > 0) {
        engine.passTurn("ai");
        return;
      }
      // If behind and round 1/2 with <= 1 card difference, check if we can catch up
      if (diff === "hard" && st.round < 3 && newLead < -16 && ai.hand.length <= st.sides.player.hand.length) {
        engine.passTurn("ai");
        return;
      }
    } else {
      // Opponent hasn't passed
      if (ai.hand.length === 0) {
        engine.passTurn("ai");
        return;
      }
      if (st.round === 1 && newLead >= 18 && ai.hand.length <= 7 && diff !== "easy") {
        engine.passTurn("ai");
        return;
      }
      if (st.round === 2 && st.roundsWon.ai === 1 && ai.hand.length <= 5 && newLead < -10 && diff === "hard") {
        // Dry pass / save cards for R3
        engine.passTurn("ai");
        return;
      }
    }

    // 3. Consider Leader ability if behind or in R3
    if (ai.leader.chargesLeft > 0 && (st.round === 3 || newLead < -5) && diff !== "easy") {
      const tInfo = {};
      const enemies = engine.getValidTargets("ai", "target_enemy");
      const allies = engine.getValidTargets("ai", "target_ally");
      if (ai.leader.abilityType === "target_enemy" && enemies.length) tInfo.targetUid = enemies[0];
      else if (ai.leader.abilityType === "target_ally" && allies.length) tInfo.targetUid = allies[0];
      else if (ai.leader.abilityType === "target_any_unit" && allies.length) tInfo.targetUid = allies[0];
      engine.useLeader("ai", tInfo);
    }

    // 4. Pick best card from hand
    if (ai.hand.length === 0) {
      engine.passTurn("ai");
      return;
    }

    let bestIdx = 0;
    let bestEval = null;
    ai.hand.forEach((cid, idx) => {
      const ev = evaluateCardPlay(engine, "ai", cid, diff);
      if (!bestEval || ev.score > bestEval.score) {
        bestEval = ev;
        bestIdx = idx;
      }
    });

    engine.playCard("ai", bestIdx, bestEval.row, bestEval.insertIndex, bestEval.targetInfo);
  }

  function getAdvice(engine) {
    const st = engine && engine.state;
    if (!st || st.phase !== "play") {
      return {
        headline: "準備階段",
        recommendation: "完成換牌後即可開始對戰。",
        reason: "建議換掉高費卡重複項或低戰力銅卡，確保前兩回合手牌節奏順暢。",
        suggestedCardIndex: -1,
        suggestedRow: "melee"
      };
    }

    const pScore = engine.getTotalPower("player");
    const aScore = engine.getTotalPower("ai");
    const lead = pScore - aScore;
    const pHand = st.sides.player.hand;
    const aHand = st.sides.ai.hand;

    if (st.passed.ai && lead > 0) {
      return {
        headline: "建議：立即讓過 (Pass)",
        recommendation: `目前領先 ${lead} 點且對手已讓過`,
        reason: "直接讓過即可穩收本回合勝利，並為下一回合保留手牌數優勢！",
        suggestedCardIndex: -1,
        suggestedRow: "melee",
        suggestPass: true
      };
    }

    if (pHand.length === 0) {
      return {
        headline: "手牌已空",
        recommendation: "檢查場上是否有可用的「指令」或領袖技能，否則點擊讓過。",
        reason: "無手牌可出。",
        suggestedCardIndex: -1,
        suggestedRow: "melee",
        suggestPass: true
      };
    }

    let bestIdx = 0;
    let bestEval = null;
    pHand.forEach((cid, idx) => {
      const ev = evaluateCardPlay(engine, "player", cid, "hard");
      if (!bestEval || ev.score > bestEval.score) {
        bestEval = ev;
        bestIdx = idx;
      }
    });

    const card = bestEval.def;
    const rowZh = bestEval.row === "melee" ? "近戰排" : "遠程排";
    let reason = `預估價值約 ${Math.round(bestEval.score)} 點`;
    if (card.keywords && card.keywords.includes("formation")) {
      reason += bestEval.row === "melee" ? "（置於近戰排可觸發列陣狂熱）" : "（置於遠程排可獲得護甲與戰力）";
    } else if (card.keywords && card.keywords.includes("poison")) {
      reason += "（可疊加中毒威脅敵方核心單位）";
    } else if (card.abilityId && card.abilityId.endsWith("_engine")) {
      reason += "（建議儘早部署以累積每回合持續收益）";
    }

    if (st.round === 1 && lead >= 18 && pHand.length <= aHand.length) {
      return {
        headline: "可考慮戰術讓過 (Pass)",
        recommendation: `領先 ${lead} 點，若不想繼續消耗金卡可考慮 Pass`,
        reason: `若繼續出牌，推薦打出「${card.name}」至${rowZh}。`,
        suggestedCardIndex: bestIdx,
        suggestedRow: bestEval.row
      };
    }

    return {
      headline: `推薦出牌：${card.name}`,
      recommendation: `建議部署至【${rowZh}】`,
      reason,
      suggestedCardIndex: bestIdx,
      suggestedRow: bestEval.row
    };
  }

  global.GwentAI = {
    takeAITurn,
    getAdvice,
    evaluateCardPlay
  };
})(typeof window !== "undefined" ? window : globalThis);
