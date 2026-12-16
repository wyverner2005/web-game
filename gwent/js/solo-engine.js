"use strict";

/**
 * GWENT v3.3.0 — Official Solo Challenge Engine (js/solo-engine.js)
 * Implements "Gwent: The Legendary Card Game" 2nd Edition Rulebook p.24–27:
 *  - Independent Solo deck setup (full physical faction pool default + Standard deckbuilding variant)
 *  - Player deck strips bad weather (keeps Clear Weather); separate side-deck & face-down opponent leader pile
 *  - Opponent flip-from-deck turn loop, consecutive weather flips, player-pass final turn + chains
 *  - Solo-specific abilities: Horn, player-side Scorch, Muster first-match + shuffle, Spy 2-flip,
 *    Agile auto-reposition, Medic highest-gain, Decoy hidden face-down card revealed at round end
 *  - Official Solo Faction rules (Scoia'tael player first-turn, NR opponent 2-card opener after win)
 *  - Optional Leader Variant covering all 25 faction leaders (2nd Edition p.26–27)
 */
window.GwentSolo = (function () {
  const DATA = window.GWENT_DATA;
  const E = window.GwentEngine;

  const BAD_WEATHER_TYPES = new Set(["frost", "fog", "rain", "storm"]);

  function isBadWeatherCard(def) {
    return !!(def && def.type === "weather" && BAD_WEATHER_TYPES.has(def.weatherType));
  }

  /**
   * Build the full physical faction deck pool for Solo Challenge (2nd Ed p.24):
   * includes all faction + neutral deck-eligible units, specials, and weather within contentSet,
   * respecting maxCopies and variantGroupMax; excludes Leaders and Side Deck / Tokens.
   * For the Player, bad weather cards are excluded while Clear Weather is kept.
   */
  function buildFullFactionSoloDeck(factionId, contentSetId = "complete", opts = {}) {
    const excludeBadWeather = !!opts.excludeBadWeather;
    const eligible = DATA.getDeckEligibleCards(factionId, contentSetId);
    const entries = [];
    const variantUsed = {};

    for (const def of eligible) {
      if (excludeBadWeather && isBadWeatherCard(def)) continue;
      let count = def.maxCopies || 1;
      if (def.variantGroup) {
        const used = variantUsed[def.variantGroup] || 0;
        const maxVg = def.variantGroupMax || 3;
        count = Math.max(0, Math.min(count, maxVg - used));
        variantUsed[def.variantGroup] = used + count;
      }
      if (count > 0) entries.push([def.id, count]);
    }
    return {
      id: `solo_full_${factionId}`,
      faction: factionId,
      leaderId: DATA.FACTIONS[factionId].leaderId,
      entries
    };
  }

  function stripBadWeatherFromDeck(deckConfig) {
    if (!deckConfig || !Array.isArray(deckConfig.entries)) return deckConfig;
    return Object.assign({}, deckConfig, {
      entries: deckConfig.entries
        .filter(([cid]) => !isBadWeatherCard(DATA.getCardDef(cid)))
        .map(([cid, cnt]) => [cid, cnt])
    });
  }

  function createInstancesFromEntries(entries, owner) {
    const list = [];
    for (const [cid, count] of entries || []) {
      for (let i = 0; i < count; i++) {
        list.push(E.createCardInstance(cid, owner));
      }
    }
    return E.shuffle(list);
  }

  function createSoloMatch(playerFaction, opponentFaction, opts = {}) {
    const contentSet = opts.contentSet || "complete";
    const cs = DATA.getContentSet(contentSet);
    const allowedFacs = cs.factions || ["realms", "nilfgaard", "monsters", "scoiatael", "skellige"];

    const pFac = allowedFacs.includes(playerFaction) ? playerFaction : allowedFacs[0];
    let oFac = allowedFacs.includes(opponentFaction) ? opponentFaction : null;
    if (!oFac || oFac === pFac) {
      const others = allowedFacs.filter(f => f !== pFac);
      oFac = others[0] || "nilfgaard";
    }

    const soloDeckMode = opts.soloDeckMode === "standard_deck" ? "standard_deck" : "full_faction";
    const leaderVariant = opts.leaderVariant !== undefined ? !!opts.leaderVariant : true;

    // Build Player deck (always excludes bad weather, keeps Clear Weather per 2nd Ed p.24)
    let playerDeckDef;
    if (soloDeckMode === "standard_deck" && opts.playerDeck && Array.isArray(opts.playerDeck.entries) && opts.playerDeck.entries.length > 0) {
      playerDeckDef = stripBadWeatherFromDeck(opts.playerDeck);
    } else if (soloDeckMode === "standard_deck") {
      playerDeckDef = stripBadWeatherFromDeck(DATA.getPremadeDeckForMode(pFac, contentSet, "standard"));
    } else {
      playerDeckDef = buildFullFactionSoloDeck(pFac, contentSet, { excludeBadWeather: true });
    }

    // Build Opponent deck (full physical faction pool, including weather & specials)
    const oppDeckDef = buildFullFactionSoloDeck(oFac, contentSet, { excludeBadWeather: false });

    // Opponent leader pile: all allowed faction leaders shuffled face-down (2nd Ed p.24)
    const oppLeaders = DATA.getFactionLeaders(oFac, contentSet).map(l => l.id);
    const opponentLeaderDeck = E.shuffle(oppLeaders);

    const pLeaders = DATA.getFactionLeaders(pFac, contentSet);
    let pLeaderId = opts.playerLeaderId != null ? Number(opts.playerLeaderId) : (playerDeckDef.leaderId || DATA.FACTIONS[pFac].leaderId);
    if (!pLeaders.some(l => Number(l.id) === pLeaderId)) {
      pLeaderId = (pLeaders[0] && pLeaders[0].id) || DATA.FACTIONS[pFac].leaderId;
    }

    const state = {
      schemaVersion: DATA.SCHEMA_VERSION || 3,
      rulesetVersion: "3.3.0-solo",
      playMode: "solo",
      contentSet,
      phase: "mulligan",
      difficulty: "solo",
      round: 1,
      activeSide: "player",
      firstStarter: pFac === "scoiatael" ? "player" : "ai",
      lastPassedSide: null,
      players: {
        player: {
          side: "player",
          factionId: pFac,
          leaderId: pLeaderId,
          leaderUsed: false,
          gems: 2,
          passed: false,
          deck: createInstancesFromEntries(playerDeckDef.entries, "player"),
          hand: [],
          grave: [],
          rows: E.createEmptyRows(),
          pendingAvengers: []
        },
        ai: {
          side: "ai",
          factionId: oFac,
          leaderId: opponentLeaderDeck[0] || DATA.FACTIONS[oFac].leaderId, // Placeholder only; not revealed until Leader Variant triggers!
          leaderUsed: true,
          gems: 2,
          passed: false,
          deck: createInstancesFromEntries(oppDeckDef.entries, "ai"),
          hand: [], // Solo opponent flips directly from deck, no hand
          grave: [],
          rows: E.createEmptyRows(),
          pendingAvengers: []
        }
      },
      weather: {
        frost: null,
        fog: null,
        rain: null,
        storm: null
      },
      mulliganLeft: 2,
      pendingAction: null,
      lastPeekedCards: null,
      roundHistory: [],
      winner: null,
      lastBanner: null,
      lastRoundSummary: null,
      lastAiAction: null,
      solo: {
        soloDeckMode,
        leaderVariant,
        opponentLeaderDeck,
        revealedLeaders: [],
        revealedLeaderThisRound: null,
        hiddenDecoyCards: [], // [{ decoyUid, card }] — never leaked before round end!
        lastFlippedCard: null, // { cardId, uid, nameZh, round, note }
        flipHistoryThisTurn: [],
        finalTurnPending: false,
        nrBonusNextRound: false,
        nrFirstTurnDone: false,
        playerLeaderCancelled: false,
        branActive: false,
        treacherousActive: false,
        francescaAgileBuff: false,
        phaseLabel: "開局換牌",
        nextActionHint: "可從起始手牌換取最多 2 張，完成後開始單人挑戰。",
        endOfRoundStage: null,
        fastSettlement: !!opts.fastSettlement
      },
      log: [],
      _eventQueue: []
    };

    // Draw player starting hand (10 cards; 11 if Francesca Daisy of the Valley)
    const startCards = E.hasActivePassiveLeader(state, "player", "francesca_daisy") ? 11 : 10;
    for (let i = 0; i < startCards; i++) {
      E.drawOne(state, "player", { silent: true });
    }
    if (startCards === 11) {
      E.addLog(state, "leader", "領袖被動【法蘭西絲卡・山谷雛菊】：你開局額外多抽 1 張起手牌（共 11 張）！", "player");
    }

    const pFacName = DATA.FACTIONS[pFac].nameZh;
    const oFacName = DATA.FACTIONS[oFac].nameZh;
    const deckModeZh = soloDeckMode === "standard_deck" ? "標準組牌變體（已移除惡劣天氣）" : "完整陣營牌庫（玩家不含惡劣天氣）";
    E.addLog(
      state,
      "round",
      `官方單人挑戰開始！你【${pFacName}】對決自動牌庫【${oFacName}】（${deckModeZh}；領袖變體：${leaderVariant ? "開啟" : "關閉"}）。`
    );

    return state;
  }

  function finishSoloMulligan(state) {
    if (!state || state.phase !== "mulligan") return;
    const pFac = state.players.player.factionId;
    // Official 2nd Ed p.24 & p.26: Opponent goes first unless Player is Scoia'tael
    const starter = pFac === "scoiatael" ? "player" : "ai";
    state.firstStarter = starter;
    state.activeSide = starter;
    state.phase = "playing";
    state.solo.phaseLabel = starter === "player" ? "你的回合（松鼠黨先攻）" : "對手翻牌回合";
    state.solo.nextActionHint = starter === "player" ? "松鼠黨特性：由你先手出牌或 Pass。" : "單人對手即將從牌庫頂翻開第 1 張牌。";
    E.addLog(
      state,
      "round",
      starter === "player"
        ? "第 1 局開始！松鼠黨單人特性：由你先手出牌。"
        : "第 1 局開始！依官方單人規則，由對手陣營牌庫先手翻牌。"
    );
    E.pushEvent(state, "ROUND_STARTED", { round: 1, starter, solo: true });
  }

  // ---- Solo Agile Auto-Repositioning (2nd Ed p.25) ----
  function pickOptimalOpponentAgileRow(state, card) {
    const closeWeathered = E.isRowWeathered(state, "close");
    const rangedWeathered = E.isRowWeathered(state, "ranged");
    const closeHorn = E.getRowHornActive(state, "ai", "close");
    const rangedHorn = E.getRowHornActive(state, "ai", "ranged");

    // Simulate effective score on close vs ranged
    const simRow = rk => {
      const sim = E.cloneState(state);
      // Remove card if already on either row
      for (const r of ["close", "ranged"]) {
        const idx = sim.players.ai.rows[r].cards.findIndex(c => c.uid === card.uid);
        if (idx !== -1) sim.players.ai.rows[r].cards.splice(idx, 1);
      }
      const copy = Object.assign({}, card, { controller: "ai" });
      sim.players.ai.rows[rk].cards.push(copy);
      return E.getTotalScore(sim, "ai");
    };

    const closeScore = simRow("close");
    const rangedScore = simRow("ranged");
    if (rangedScore > closeScore) return "ranged";
    if (closeScore > rangedScore) return "close";
    // Tie-breaker: prefer non-weathered / horned, then Close (p.25)
    if (closeWeathered && !rangedWeathered) return "ranged";
    if (rangedHorn && !closeHorn) return "ranged";
    return "close";
  }

  function repositionOpponentAgiles(state) {
    if (!state || state.playMode !== "solo") return 0;
    let moved = 0;
    const aiRows = state.players.ai.rows;
    const agiles = [];
    for (const rk of ["close", "ranged"]) {
      for (const c of aiRows[rk].cards) {
        if (c.isDecoy) continue;
        const d = DATA.getCardDef(c.cardId);
        if (d && d.row === "agile" && !d.hero) {
          agiles.push({ card: c, from: rk });
        }
      }
    }
    for (const item of agiles) {
      const best = pickOptimalOpponentAgileRow(state, item.card);
      if (best !== item.from) {
        const arr = aiRows[item.from].cards;
        const idx = arr.findIndex(c => c.uid === item.card.uid);
        if (idx !== -1) {
          arr.splice(idx, 1);
          aiRows[best].cards.push(item.card);
          moved++;
          const d = DATA.getCardDef(item.card.cardId);
          E.addLog(state, "ability", `【單人敏捷重排】對手的「${d.nameZh}」自動移動至${E.ROW_NAMES_ZH[best]}以維持最高戰力！`, "ai");
        }
      }
    }
    return moved;
  }

  // ---- Solo Opponent Best-Row Helpers ----
  function pickBestHornRowForOpponent(state) {
    const valid = E.getValidHornRows(state, "ai");
    if (valid.length === 0) return null;
    const baseTotal = E.getTotalScore(state, "ai");
    let bestRow = valid[0];
    let bestGain = -1;
    // Order close -> ranged -> siege enforces p.25 tie-breaker naturally via strict `>`
    for (const rk of ["close", "ranged", "siege"]) {
      if (!valid.includes(rk)) continue;
      const sim = E.cloneState(state);
      sim.players.ai.rows[rk].leaderHorn = true;
      const gain = E.getTotalScore(sim, "ai") - baseTotal;
      if (gain > bestGain) {
        bestGain = gain;
        bestRow = rk;
      }
    }
    return bestRow;
  }

  function pickBestMardroemeRowForOpponent(state) {
    const valid = E.getValidMardroemeRows(state, "ai");
    if (valid.length === 0) return null;
    const baseTotal = E.getTotalScore(state, "ai");
    let bestRow = valid[0];
    let bestGain = -1;
    for (const rk of ["close", "ranged", "siege"]) {
      if (!valid.includes(rk)) continue;
      const sim = E.cloneState(state);
      sim.players.ai.rows[rk].mardroemeCard = { uid: "sim_m", cardId: 526, controller: "ai" };
      E.transformBerserkersInRow(sim, "ai", rk);
      const gain = E.getTotalScore(sim, "ai") - baseTotal;
      if (gain > bestGain) {
        bestGain = gain;
        bestRow = rk;
      }
    }
    return bestRow;
  }

  function pickBestMedicFromPoolForOpponent(state, candidates) {
    if (!candidates || candidates.length === 0) return null;
    const baseTotal = E.getTotalScore(state, "ai");
    let best = candidates[0];
    let bestGain = -999;
    let bestBase = -1;
    for (const c of candidates) {
      const def = DATA.getCardDef(c.cardId);
      if (!def) continue;
      const sim = E.cloneState(state);
      const rk = def.row === "agile" ? pickOptimalOpponentAgileRow(sim, c) : def.row;
      if (def.abilities && def.abilities.includes("spy")) {
        // Spy gives opponent 2 card flips — very valuable!
        const gain = 14 - (def.strength || 0);
        if (gain > bestGain) { bestGain = gain; best = c; bestBase = def.strength || 0; }
        continue;
      }
      sim.players.ai.rows[rk].cards.push(Object.assign({}, c, { controller: "ai" }));
      const gain = E.getTotalScore(sim, "ai") - baseTotal + (def.abilities && def.abilities.includes("medic") ? 4 : 0);
      if (gain > bestGain || (gain === bestGain && (def.strength || 0) > bestBase)) {
        bestGain = gain;
        bestBase = def.strength || 0;
        best = c;
      }
    }
    return best;
  }

  // ---- Solo Opponent Single Card Resolution (2nd Ed p.25) ----
  function resolveOpponentSoloCard(state, card, steps, depth = 0) {
    if (!card || depth > 25) return; // safety guard against infinite loops
    const def = DATA.getCardDef(card.cardId);
    if (!def) return;
    const ai = state.players.ai;
    const beforeSnap = !state._isSimulation ? E.snapshotScores(state) : null;

    card.controller = "ai";
    state.solo.lastFlippedCard = {
      cardId: def.id,
      uid: card.uid,
      nameZh: def.nameZh,
      round: state.round,
      type: def.type
    };
    state.lastAiAction = {
      type: "card",
      cardId: def.id,
      round: state.round
    };
    E.pushEvent(state, "SOLO_CARD_FLIPPED", {
      cardUid: card.uid,
      cardId: def.id,
      nameZh: def.nameZh,
      type: def.type
    });

    // 1. WEATHER CARDS -> Apply immediately AND flip another card! (2nd Ed p.24-25)
    if (def.type === "weather") {
      if (def.weatherType === "clear") {
        const cleared = [];
        for (const wt of E.WEATHER_TYPES) {
          if (state.weather[wt]) {
            const wc = state.weather[wt];
            state.players[wc.controller].grave.push(wc);
            state.weather[wt] = null;
            cleared.push(E.WEATHER_NAMES_ZH[wt]);
          }
        }
        ai.grave.push(card);
        E.addLog(state, "weather", `【單人對手】翻出「晴空萬里」${cleared.length ? `，清除 ${cleared.join("、")}` : ""}，並繼續翻牌！`, "ai");
        E.pushEvent(state, "WEATHER_CHANGED", {
          side: "ai", action: "clear", weatherType: "clear",
          activeWeather: { frost: false, fog: false, rain: false, storm: false }
        });
      } else {
        const wt = def.weatherType;
        if (state.weather[wt]) {
          const prev = state.weather[wt];
          state.players[prev.controller].grave.push(prev);
        }
        state.weather[wt] = card;
        E.addLog(state, "weather", `【單人對手】翻出天氣牌「${def.nameZh}」，立即生效並繼續翻開下一張牌！`, "ai");
        E.pushEvent(state, "WEATHER_CHANGED", {
          side: "ai", action: "apply", weatherType: wt,
          activeWeather: {
            frost: !!state.weather.frost,
            fog: !!state.weather.fog,
            rain: !!state.weather.rain,
            storm: !!state.weather.storm
          }
        });
      }
      repositionOpponentAgiles(state);
      E.emitScoreDiffIfChanged(state, beforeSnap);
      steps.push({ kind: "weather", cardId: def.id, uid: card.uid, summary: `翻出天氣「${def.nameZh}」→ 繼續翻牌` });

      // Flip another card immediately!
      if (ai.deck.length > 0) {
        const nextCard = ai.deck.pop();
        resolveOpponentSoloCard(state, nextCard, steps, depth + 1);
      } else {
        E.addLog(state, "pass", "【單人對手】天氣後續翻牌時牌庫已耗盡。", "ai");
      }
      return;
    }

    // 2. SPECIAL CARDS
    if (def.type === "special") {
      // 2a. Decoy (2nd Ed p.25): Hide top deck card face-down under Decoy until end of round!
      if (def.abilities.includes("decoy")) {
        if (ai.deck.length > 0) {
          const hiddenCard = ai.deck.pop();
          // IMPORTANT: Do NOT log or emit hiddenCard's cardId/name — zero early info leak!
          state.solo.hiddenDecoyCards.push({
            decoyUid: card.uid,
            card: hiddenCard
          });
          ai.grave.push(card);
          E.addLog(state, "ability", "【單人對手】翻出「誘餌」，將牌庫頂 1 張牌面朝下覆蓋藏起（將於本局結算前翻開）！", "ai");
          steps.push({ kind: "decoy_hide", cardId: def.id, uid: card.uid, summary: "翻出「誘餌」→ 覆蓋隱藏牌庫頂 1 張牌" });
        } else {
          ai.grave.push(card);
          E.addLog(state, "ability", "【單人對手】翻出「誘餌」，但牌庫已空無可隱藏卡牌。", "ai");
          steps.push({ kind: "decoy_empty", cardId: def.id, uid: card.uid, summary: "翻出「誘餌」（牌庫已空）" });
        }
        return;
      }

      // 2b. Commander's Horn (2nd Ed p.25): Row with greatest strength increase (tie-break close->ranged->siege)
      if (def.abilities.includes("horn")) {
        const bestRow = pickBestHornRowForOpponent(state);
        if (bestRow) {
          ai.rows[bestRow].hornCard = card;
          E.addLog(state, "ability", `【單人對手】翻出「指揮號角」，置於收益最高的${E.ROW_NAMES_ZH[bestRow]}！`, "ai");
          E.pushEvent(state, "ABILITY_TRIGGERED", { ability: "horn", side: "ai", targetSide: "ai", rowKey: bestRow });
          repositionOpponentAgiles(state);
          E.emitScoreDiffIfChanged(state, beforeSnap);
          steps.push({ kind: "horn", cardId: def.id, uid: card.uid, rowKey: bestRow, summary: `翻出「指揮號角」→ 置於${E.ROW_NAMES_ZH[bestRow]}` });
        } else {
          ai.grave.push(card);
          E.addLog(state, "ability", "【單人對手】翻出「指揮號角」，但三列皆已有號角而棄置。", "ai");
          steps.push({ kind: "horn_discard", cardId: def.id, uid: card.uid, summary: "翻出「指揮號角」（無空位棄置）" });
        }
        return;
      }

      // 2c. Mardroeme (2nd Ed p.25/p.27): Row giving greatest strength increase
      if (def.abilities.includes("mardroeme")) {
        const bestRow = pickBestMardroemeRowForOpponent(state);
        if (bestRow) {
          ai.rows[bestRow].mardroemeCard = card;
          E.addLog(state, "ability", `【單人對手】翻出「特殊蘑菇」，部署於${E.ROW_NAMES_ZH[bestRow]}！`, "ai");
          E.pushEvent(state, "ABILITY_TRIGGERED", { ability: "mardroeme", side: "ai", targetSide: "ai", rowKey: bestRow });
          E.transformBerserkersInRow(state, "ai", bestRow);
          E.emitScoreDiffIfChanged(state, beforeSnap);
          steps.push({ kind: "mardroeme", cardId: def.id, uid: card.uid, rowKey: bestRow, summary: `翻出「特殊蘑菇」→ ${E.ROW_NAMES_ZH[bestRow]}` });
        } else {
          ai.grave.push(card);
          steps.push({ kind: "mardroeme_discard", cardId: def.id, uid: card.uid, summary: "翻出「特殊蘑菇」（無空位棄置）" });
        }
        return;
      }

      // 2d. Scorch (2nd Ed p.25): ONLY affects Player's side!
      if (def.abilities.includes("scorch")) {
        ai.grave.push(card);
        E.addLog(state, "scorch", "【單人對手】翻出「灼燒」（單人規則：僅灼燒玩家戰場最高非英雄單位）！", "ai");
        E.executeGlobalScorch(state, "ai", { onlySide: "player" });
        E.emitScoreDiffIfChanged(state, beforeSnap);
        steps.push({ kind: "scorch", cardId: def.id, uid: card.uid, summary: "翻出「灼燒」（僅影響玩家側）" });
        return;
      }

      ai.grave.push(card);
      return;
    }

    // 3. UNIT CARDS
    resolveOpponentSoloUnit(state, card, steps, depth, false);
  }

  function resolveOpponentSoloUnit(state, card, steps, depth = 0, isFromReviveOrMuster = false) {
    const def = DATA.getCardDef(card.cardId);
    if (!def) return;
    const ai = state.players.ai;
    const beforeSnap = !state._isSimulation ? E.snapshotScores(state) : null;

    // 3a. SPY (2nd Ed p.25): Placed on Player's row, then Opponent IMMEDIATELY flips & plays 2 more cards!
    if (def.abilities.includes("spy")) {
      const destRow = def.row === "agile" ? "close" : def.row;
      card.controller = "player";
      state.players.player.rows[destRow].cards.push(card);
      E.addLog(state, "ability", `【單人對手】翻出間諜「${def.nameZh}」(${def.strength}) 潛入我方${E.ROW_NAMES_ZH[destRow]}，立即追加翻出 2 張牌！`, "ai");
      E.pushEvent(state, "CARD_PLAYED", {
        side: "ai", targetSide: "player", rowKey: destRow, cardUid: card.uid, cardId: def.id, cardType: "unit", hero: !!def.hero
      });
      E.emitScoreDiffIfChanged(state, beforeSnap);
      steps.push({ kind: "spy", cardId: def.id, uid: card.uid, summary: `翻出間諜「${def.nameZh}」→ 追加翻 2 張` });

      for (let i = 0; i < 2; i++) {
        if (ai.deck.length > 0) {
          const extra = ai.deck.pop();
          resolveOpponentSoloCard(state, extra, steps, depth + 1);
        } else {
          E.addLog(state, "pass", "【單人對手】間諜追加翻牌時牌庫已耗盡。", "ai");
          break;
        }
      }
      return;
    }

    // 3b. Standard / Agile / Hero Unit placement
    const destRow = def.row === "agile" ? pickOptimalOpponentAgileRow(state, card) : def.row;
    card.controller = "ai";
    ai.rows[destRow].cards.push(card);
    E.addLog(
      state,
      "play",
      `【單人對手】${isFromReviveOrMuster ? "召出" : "翻出"}「${def.nameZh}」(${def.strength}) 至${E.ROW_NAMES_ZH[destRow]}。`,
      "ai"
    );
    E.pushEvent(state, "CARD_PLAYED", {
      side: "ai", targetSide: "ai", rowKey: destRow, cardUid: card.uid, cardId: def.id, cardType: "unit", hero: !!def.hero
    });

    // Berserker / Mardroeme interaction
    if (def.abilities.includes("mardroeme") || def.abilities.includes("berserker")) {
      E.transformBerserkersInRow(state, "ai", destRow);
    }

    // Unit Horn -> reposition opponent agiles
    if (def.abilities.includes("unit_horn")) {
      repositionOpponentAgiles(state);
    }

    steps.push({ kind: "unit", cardId: def.id, uid: card.uid, rowKey: destRow, summary: `${isFromReviveOrMuster ? "召出" : "翻出"}「${def.nameZh}」(${def.strength})` });

    // Muster (2nd Ed p.25): Search opponent's deck for ONLY THE FIRST matching card, play it, then shuffle!
    if (def.abilities.includes("muster") && !isFromReviveOrMuster) {
      const mKey = def.musterTarget || def.musterGroup;
      if (mKey) {
        const matchIdx = ai.deck.findIndex(c => {
          const d = DATA.getCardDef(c.cardId);
          return d && (d.musterGroup === mKey || d.musterTag === mKey);
        });
        if (matchIdx !== -1) {
          const [pulled] = ai.deck.splice(matchIdx, 1);
          if (ai.deck.length > 1) ai.deck = E.shuffle(ai.deck);
          const pDef = DATA.getCardDef(pulled.cardId);
          E.addLog(state, "ability", `【單人集結】「${def.nameZh}」從牌庫召出第 1 張夥伴「${pDef.nameZh}」並重洗牌庫！`, "ai");
          resolveOpponentSoloUnit(state, pulled, steps, depth + 1, true);
        }
      }
    }

    // Unit Scorch (Clan Dimun Pirate -> Player side ONLY!) or Row Scorch (targets Player >= 10)
    if (def.abilities.includes("scorch")) {
      E.executeGlobalScorch(state, "ai", { onlySide: "player" });
    } else if (def.abilities.includes("scorch_c")) {
      E.executeRowScorch(state, "ai", "close", def.nameZh);
    } else if (def.abilities.includes("scorch_r")) {
      E.executeRowScorch(state, "ai", "ranged", def.nameZh);
    } else if (def.abilities.includes("scorch_s")) {
      E.executeRowScorch(state, "ai", "siege", def.nameZh);
    }

    // Medic (2nd Ed p.25): Revive non-Hero unit giving greatest immediate strength increase
    if (def.abilities.includes("medic")) {
      const cands = E.getRevivableUnits(state, "ai");
      if (cands.length > 0) {
        const pick = pickBestMedicFromPoolForOpponent(state, cands);
        if (pick) {
          const gIdx = ai.grave.findIndex(c => c.uid === pick.uid);
          if (gIdx !== -1) ai.grave.splice(gIdx, 1);
          const pDef = DATA.getCardDef(pick.cardId);
          E.addLog(state, "ability", `【單人醫護】「${def.nameZh}」從對手墓地復活收益最高的「${pDef.nameZh}」！`, "ai");
          resolveOpponentSoloUnit(state, pick, steps, depth + 1, true);
        }
      }
    }

    E.emitScoreDiffIfChanged(state, beforeSnap);
  }

  // ---- Execute Full Opponent Turn in Solo Challenge ----
  function executeOpponentSoloTurn(state, opts = {}) {
    if (!state || state.playMode !== "solo" || state.phase !== "playing" || state.activeSide !== "ai") {
      return { ok: false, steps: [] };
    }
    const ai = state.players.ai;
    const steps = [];
    state.solo.flipHistoryThisTurn = [];

    if (ai.passed || ai.deck.length === 0) {
      if (!ai.passed) E.passTurn(state, "ai", true);
      return { ok: true, steps };
    }

    // Check Northern Realms Opponent Faction Bonus (2nd Ed p.26): play 2 cards on first turn after winning a round!
    let flipsThisTurn = 1;
    if (ai.factionId === "realms" && state.solo.nrBonusNextRound && !state.solo.nrFirstTurnDone) {
      flipsThisTurn = 2;
      state.solo.nrFirstTurnDone = true;
      state.solo.nrBonusNextRound = false;
      E.addLog(state, "faction", "【單人北方領域特性】對手上一局獲勝，本回合首動連續翻出 2 張牌！", "ai");
    }

    state.solo.phaseLabel = state.solo.finalTurnPending ? "對手最終回合" : "對手翻牌回合";

    for (let f = 0; f < flipsThisTurn; f++) {
      if (ai.deck.length === 0) {
        E.addLog(state, "pass", "【單人對手】牌庫已耗盡，停止翻牌。", "ai");
        break;
      }
      const topCard = ai.deck.pop();
      resolveOpponentSoloCard(state, topCard, steps, 0);
    }

    state.solo.flipHistoryThisTurn = steps.slice();

    // If Player had already passed, this was Opponent's single Final Turn (2nd Ed p.24)!
    if (state.solo.finalTurnPending) {
      state.solo.finalTurnPending = false;
      ai.passed = true;
      E.addLog(state, "pass", "【單人對手】完成最終回合與所有連鎖效果，進入本局結算！", "ai");
      resolveSoloRoundEnd(state, opts);
      return { ok: true, steps, finalTurnFinished: true };
    }

    // If Opponent deck is now empty, auto-pass opponent; otherwise hand turn back to Player
    if (ai.deck.length === 0) {
      ai.passed = true;
      E.addLog(state, "pass", "【單人對手】牌庫已翻完，對手自動結束本局出牌（Pass）。", "ai");
      if (state.players.player.passed) {
        resolveSoloRoundEnd(state, opts);
        return { ok: true, steps };
      }
    }

    state.activeSide = "player";
    state.solo.phaseLabel = "你的回合";
    state.solo.nextActionHint = "請選擇手牌打出、發動領袖能力或結束出牌（Pass）。";
    E.checkAutoPass(state, "player");
    return { ok: true, steps };
  }

  // ---- Solo Leader Variant Execution (All 25 Leaders, 2nd Ed p.26–27) ----
  function resolveSoloLeaderEffect(state, leaderId, steps, opts = {}) {
    const ai = state.players.ai;
    const pl = state.players.player;
    const lDef = DATA.getCardDef(leaderId);
    if (!lDef) return { pending: false };
    const ab = lDef.abilities && lDef.abilities[0];
    const beforeSnap = !state._isSimulation ? E.snapshotScores(state) : null;

    E.addLog(state, "leader", `【單人領袖變體】我方領先，對手翻開領袖「${lDef.nameZh}」並立即發動效果！`, "ai");
    E.pushEvent(state, "LEADER_ACTIVATED", { side: "ai", factionId: ai.factionId, leaderId: lDef.id, ability: ab, solo: true });

    const playFirstWeatherFromDeck = wantType => {
      const idx = ai.deck.findIndex(c => {
        const d = DATA.getCardDef(c.cardId);
        return d && d.weatherType === wantType;
      });
      if (idx !== -1) {
        const [wc] = ai.deck.splice(idx, 1);
        if (ai.deck.length > 1) ai.deck = E.shuffle(ai.deck);
        E.applyWeatherCardFromLeader(state, "ai", wc, lDef.nameZh);
        repositionOpponentAgiles(state);
      } else {
        E.addLog(state, "leader", `「${lDef.nameZh}」檢索牌庫，但已無對應天氣牌。`, "ai");
      }
    };

    // === NORTHERN REALMS (5) ===
    if (ab === "foltest_king") {
      playFirstWeatherFromDeck("fog");
    } else if (ab === "foltest_lord") {
      for (const wt of E.WEATHER_TYPES) {
        if (state.weather[wt]) {
          const wc = state.weather[wt];
          state.players[wc.controller].grave.push(wc);
          state.weather[wt] = null;
        }
      }
      repositionOpponentAgiles(state);
      E.addLog(state, "leader", `「${lDef.nameZh}」清除了戰場上所有惡劣天氣！`, "ai");
    } else if (ab === "foltest_siegemaster") {
      ai.rows.siege.leaderHorn = true;
      E.addLog(state, "leader", `「${lDef.nameZh}」使對手攻城列所有非英雄單位戰力加倍！`, "ai");
    } else if (ab === "foltest_steelforged") {
      E.executeRowScorch(state, "ai", "siege", lDef.nameZh);
    } else if (ab === "foltest_medell") {
      E.executeRowScorch(state, "ai", "ranged", lDef.nameZh);
    }

    // === NILFGAARD (5) ===
    else if (ab === "emhyr_majesty") {
      playFirstWeatherFromDeck("rain");
    } else if (ab === "emhyr_emperor") {
      // 2nd Ed p.26: Player reveals 3 random cards from hand and discards 1
      if (pl.hand.length > 0) {
        const cands = E.shuffle(pl.hand.slice()).slice(0, Math.min(3, pl.hand.length));
        if (!opts._autoResolve) {
          state.pendingAction = {
            type: "solo_emhyr_discard",
            side: "player",
            candidates: cands
          };
          state.solo.endOfRoundStage = "emhyr_discard_wait";
          state.solo.phaseLabel = "領袖變體：請棄置 1 張手牌";
          state.solo.nextActionHint = "對手的「恩希爾・尼弗迦德皇帝」發動：請從隨機抽出的手牌中棄置 1 張。";
          return { pending: true };
        }
        // Auto-resolve (headless/tests): discard lowest-strength card among candidates
        const pick = cands.slice().sort((a, b) => (DATA.getCardDef(a.cardId).strength || 0) - (DATA.getCardDef(b.cardId).strength || 0))[0];
        const hIdx = pl.hand.findIndex(c => c.uid === pick.uid);
        if (hIdx !== -1) {
          const [disc] = pl.hand.splice(hIdx, 1);
          pl.grave.push(disc);
          E.addLog(state, "leader", `「${lDef.nameZh}」迫使玩家棄置手牌「${DATA.getCardDef(disc.cardId).nameZh}」。`, "ai");
        }
      }
    } else if (ab === "emhyr_white_flame") {
      state.solo.playerLeaderCancelled = true;
      E.addLog(state, "leader", `「${lDef.nameZh}」永久封鎖了玩家的領袖能力！`, "ai");
    } else if (ab === "emhyr_relentless") {
      // Search Player's discard pile for non-Hero unit giving Opponent greatest strength gain, play immediately
      const oppCands = E.getRevivableUnits(state, "player");
      const pick = pickBestMedicFromPoolForOpponent(state, oppCands);
      if (pick) {
        const gIdx = pl.grave.findIndex(c => c.uid === pick.uid);
        if (gIdx !== -1) pl.grave.splice(gIdx, 1);
        E.addLog(state, "leader", `「${lDef.nameZh}」從玩家墓地奪取「${DATA.getCardDef(pick.cardId).nameZh}」並直接打出！`, "ai");
        resolveOpponentSoloUnit(state, pick, steps, 0, true);
      }
    } else if (ab === "emhyr_invader") {
      // 2nd Ed p.26: Resurrect 1 random non-Hero unit from BOTH discard piles
      const aiCands = E.getRevivableUnits(state, "ai");
      if (aiCands.length > 0) {
        const pickAi = E.shuffle(aiCands)[0];
        const gIdx = ai.grave.findIndex(c => c.uid === pickAi.uid);
        if (gIdx !== -1) ai.grave.splice(gIdx, 1);
        E.addLog(state, "leader", `「${lDef.nameZh}」從對手墓地隨機復活「${DATA.getCardDef(pickAi.cardId).nameZh}」！`, "ai");
        resolveOpponentSoloUnit(state, pickAi, steps, 0, true);
      }
      const plCands = E.getRevivableUnits(state, "player");
      if (plCands.length > 0) {
        const pickPl = E.shuffle(plCands)[0];
        const gIdx = pl.grave.findIndex(c => c.uid === pickPl.uid);
        if (gIdx !== -1) pl.grave.splice(gIdx, 1);
        const dPl = DATA.getCardDef(pickPl.cardId);
        const destRow = dPl.row === "agile" ? "close" : dPl.row;
        E.addLog(state, "leader", `「${lDef.nameZh}」同時從玩家墓地隨機復活「${dPl.nameZh}」！`, "player");
        E.deployUnitToBoard(state, "player", pickPl, destRow, { _autoResolveMedic: true }, true);
      }
    }

    // === MONSTERS (5) — Strictly follows 2nd Edition Rulebook p.26! ===
    else if (ab === "eredin_king") {
      // Search Monsters deck for weather causing greatest disadvantage to player (greatest net swing for opponent)
      const wCards = ai.deck.filter(c => {
        const d = DATA.getCardDef(c.cardId);
        return d && d.type === "weather";
      });
      if (wCards.length > 0) {
        const baseDiff = E.getTotalScore(state, "ai") - E.getTotalScore(state, "player");
        let bestW = wCards[0];
        let bestSwing = -999;
        const seenTypes = new Set();
        for (const wc of wCards) {
          const wd = DATA.getCardDef(wc.cardId);
          if (seenTypes.has(wd.weatherType)) continue;
          seenTypes.add(wd.weatherType);
          const sim = E.cloneState(state);
          E.applyWeatherCardFromLeader(sim, "ai", Object.assign({}, wc), lDef.nameZh);
          const swing = (E.getTotalScore(sim, "ai") - E.getTotalScore(sim, "player")) - baseDiff;
          if (swing > bestSwing) { bestSwing = swing; bestW = wc; }
        }
        const dIdx = ai.deck.findIndex(c => c.uid === bestW.uid);
        if (dIdx !== -1) ai.deck.splice(dIdx, 1);
        if (ai.deck.length > 1) ai.deck = E.shuffle(ai.deck);
        E.applyWeatherCardFromLeader(state, "ai", bestW, lDef.nameZh);
        repositionOpponentAgiles(state);
      }
    } else if (ab === "eredin_commander") {
      ai.rows.close.leaderHorn = true;
      repositionOpponentAgiles(state);
      E.addLog(state, "leader", `「${lDef.nameZh}」使對手近戰列所有非英雄單位戰力加倍！`, "ai");
    } else if (ab === "eredin_bringer") {
      // 2nd Ed p.26 (swapped vs Apr 2025 blog): Draw top card of Monsters deck & play immediately!
      if (ai.deck.length > 0) {
        const top = ai.deck.pop();
        E.addLog(state, "leader", `「${lDef.nameZh}」（第二版 p.26）：從牌庫頂額外翻出 1 張牌並立即打出！`, "ai");
        resolveOpponentSoloCard(state, top, steps, 0);
      }
    } else if (ab === "eredin_destroyer") {
      // 2nd Ed p.26 (swapped vs Apr 2025 blog): Search Monsters discard pile for non-hero card giving greatest advantage & play!
      const cands = E.getRevivableUnits(state, "ai");
      const pick = pickBestMedicFromPoolForOpponent(state, cands);
      if (pick) {
        const gIdx = ai.grave.findIndex(c => c.uid === pick.uid);
        if (gIdx !== -1) ai.grave.splice(gIdx, 1);
        E.addLog(state, "leader", `「${lDef.nameZh}」（第二版 p.26）：從對手墓地召出收益最高的「${DATA.getCardDef(pick.cardId).nameZh}」！`, "ai");
        resolveOpponentSoloUnit(state, pick, steps, 0, true);
      }
    } else if (ab === "eredin_treacherous") {
      state.solo.treacherousActive = true;
      E.addLog(state, "leader", `「${lDef.nameZh}」使本局場上所有非英雄間諜戰力加倍！`, "ai");
    }

    // === SCOIA'TAEL (5) ===
    else if (ab === "francesca_pureblood") {
      playFirstWeatherFromDeck("frost");
    } else if (ab === "francesca_daisy") {
      if (ai.deck.length > 0) {
        const top = ai.deck.pop();
        E.addLog(state, "leader", `「${lDef.nameZh}」使對手從牌庫頂額外翻出 1 張牌並立即打出！`, "ai");
        resolveOpponentSoloCard(state, top, steps, 0);
      }
    } else if (ab === "francesca_beautiful") {
      ai.rows.ranged.leaderHorn = true;
      repositionOpponentAgiles(state);
      E.addLog(state, "leader", `「${lDef.nameZh}」使對手遠程列所有非英雄單位戰力加倍！`, "ai");
    } else if (ab === "francesca_queen") {
      E.executeRowScorch(state, "ai", "close", lDef.nameZh);
    } else if (ab === "francesca_hope") {
      // 2nd Ed p.27: Increase Strength of all opponent Agile units by +1
      state.solo.francescaAgileBuff = true;
      repositionOpponentAgiles(state);
      E.addLog(state, "leader", `「${lDef.nameZh}」（第二版 p.27）：對手場上所有敏捷單位戰力 +1！`, "ai");
    }

    // === SKELLIGE (5) — 2nd Edition Rulebook p.27 ===
    else if (ab === "skellige_bran") {
      state.solo.branActive = true;
      E.addLog(state, "leader", `「${lDef.nameZh}」啟用風暴抗性：對手單位受天氣影響僅減半戰力（向下取整）！`, "ai");
    } else if (ab === "skellige_crach") {
      let movedP = 0, movedA = 0;
      for (const s of ["player", "ai"]) {
        const ps = state.players[s];
        const toShuffle = [];
        for (const c of ps.grave) {
          const d = DATA.getCardDef(c.cardId);
          if (d && d.type !== "leader" && (!d.isToken || d.isTransformed)) {
            c.controller = s;
            toShuffle.push(c);
          }
        }
        ps.grave = [];
        if (toShuffle.length > 0) {
          ps.deck = E.shuffle(ps.deck.concat(toShuffle));
          if (s === "player") movedP = toShuffle.length;
          else movedA = toShuffle.length;
        }
      }
      E.addLog(state, "leader", `「${lDef.nameZh}」將雙方墓地洗回各自牌庫（玩家 +${movedP}、對手 +${movedA}）！`, "ai");
    } else if (ab === "skellige_arnjolf") {
      // 2nd Ed p.27: Search Skellige deck for the Tight Bond unit card giving greatest strength increase, play & shuffle
      const bondDeckCards = ai.deck.filter(c => {
        const d = DATA.getCardDef(c.cardId);
        return d && d.type === "unit" && d.abilities && d.abilities.includes("bond");
      });
      if (bondDeckCards.length > 0) {
        const baseTotal = E.getTotalScore(state, "ai");
        let bestCard = bondDeckCards[0];
        let bestGain = -1;
        const seenIds = new Set();
        for (const bc of bondDeckCards) {
          if (seenIds.has(bc.cardId)) continue;
          seenIds.add(bc.cardId);
          const d = DATA.getCardDef(bc.cardId);
          const sim = E.cloneState(state);
          const rk = d.row === "agile" ? "close" : d.row;
          sim.players.ai.rows[rk].cards.push(Object.assign({}, bc, { controller: "ai" }));
          const gain = E.getTotalScore(sim, "ai") - baseTotal;
          if (gain > bestGain) { bestGain = gain; bestCard = bc; }
        }
        const dIdx = ai.deck.findIndex(c => c.uid === bestCard.uid);
        if (dIdx !== -1) ai.deck.splice(dIdx, 1);
        if (ai.deck.length > 1) ai.deck = E.shuffle(ai.deck);
        E.addLog(state, "leader", `「${lDef.nameZh}」（第二版 p.27）：從牌庫召出緊密連結增益最高的「${DATA.getCardDef(bestCard.cardId).nameZh}」並重洗牌庫！`, "ai");
        resolveOpponentSoloUnit(state, bestCard, steps, 0, true);
      }
    } else if (ab === "skellige_harald") {
      // 2nd Ed p.27: Search Skellige deck for first Mardroeme and play to row giving greatest strength increase, then shuffle
      const mIdx = ai.deck.findIndex(c => {
        const d = DATA.getCardDef(c.cardId);
        return d && d.type === "special" && d.abilities && d.abilities.includes("mardroeme");
      });
      const bestRow = pickBestMardroemeRowForOpponent(state);
      if (mIdx !== -1 && bestRow) {
        const [mCard] = ai.deck.splice(mIdx, 1);
        if (ai.deck.length > 1) ai.deck = E.shuffle(ai.deck);
        E.deployMardroemeFromLeader(state, "ai", mCard, bestRow, lDef.nameZh);
      }
    } else if (ab === "skellige_eist") {
      playFirstWeatherFromDeck("storm");
    }

    repositionOpponentAgiles(state);
    E.emitScoreDiffIfChanged(state, beforeSnap);
    return { pending: false };
  }

  // ---- Solo End of Round Sequence (2nd Ed p.25–27) ----
  function resolveSoloRoundEnd(state, opts = {}) {
    if (!state || state.playMode !== "solo" || !state.solo) return;
    const steps = [];

    // 1. Reveal & play all opponent hidden Decoy cards BEFORE comparing scores! (2nd Ed p.25)
    if (state.solo.hiddenDecoyCards.length > 0) {
      state.solo.phaseLabel = "局末翻開誘餌藏牌";
      const hiddenList = state.solo.hiddenDecoyCards.splice(0, state.solo.hiddenDecoyCards.length);
      E.addLog(state, "ability", `【局末結算】對手翻開 ${hiddenList.length} 張覆蓋在誘餌下的隱藏卡牌！`, "ai");
      for (const item of hiddenList) {
        if (item && item.card) {
          resolveOpponentSoloCard(state, item.card, steps, 0);
        }
      }
    }

    repositionOpponentAgiles(state);

    // 2. Leader Variant: ONLY if player is currently winning (pScore > aScore), reveal top opponent leader!
    const pBeforeLeader = E.getTotalScore(state, "player");
    const aBeforeLeader = E.getTotalScore(state, "ai");

    if (
      state.solo.leaderVariant &&
      pBeforeLeader > aBeforeLeader &&
      state.solo.opponentLeaderDeck.length > 0 &&
      !state.solo.revealedLeaderThisRound
    ) {
      state.solo.phaseLabel = "領袖變體發動";
      const leaderId = state.solo.opponentLeaderDeck.pop();
      state.solo.revealedLeaderThisRound = leaderId;
      state.solo.revealedLeaders.push(leaderId);
      state.players.ai.leaderId = leaderId;
      const res = resolveSoloLeaderEffect(state, leaderId, steps, opts);
      if (res && res.pending) {
        // Pause settlement until Player resolves interactive discard (Emhyr Emperor)
        return;
      }
    }

    finalizeSoloRoundSettlement(state);
  }

  function resolveSoloPendingAction(state, payload) {
    const pa = state.pendingAction;
    if (!pa || pa.type !== "solo_emhyr_discard") return { ok: false };
    const pl = state.players.player;
    const idx = pl.hand.findIndex(c => c.uid === payload.uid);
    if (idx === -1) return { ok: false };
    const [disc] = pl.hand.splice(idx, 1);
    pl.grave.push(disc);
    E.addLog(state, "leader", `【單人領袖變體】你棄置了手牌「${DATA.getCardDef(disc.cardId).nameZh}」。`, "player");
    state.pendingAction = null;
    state.solo.endOfRoundStage = null;
    finalizeSoloRoundSettlement(state);
    return { ok: true, pending: false };
  }

  function finalizeSoloRoundSettlement(state) {
    repositionOpponentAgiles(state);
    const pScore = E.getTotalScore(state, "player");
    const aScore = E.getTotalScore(state, "ai");
    const pFac = state.players.player.factionId;
    const aFac = state.players.ai.factionId;
    const pGemsBefore = state.players.player.gems;
    const aGemsBefore = state.players.ai.gems;

    let roundWinner = "draw";
    let note = "";
    let nilfgaardTieWin = null;

    if (pScore > aScore) {
      roundWinner = "player";
    } else if (aScore > pScore) {
      roundWinner = "ai";
    } else {
      if (pFac === "nilfgaard" && aFac !== "nilfgaard") {
        roundWinner = "player";
        nilfgaardTieWin = "player";
        note = "（尼弗迦德陣營特性：平局判我方獲勝！）";
      } else if (aFac === "nilfgaard" && pFac !== "nilfgaard") {
        roundWinner = "ai";
        nilfgaardTieWin = "ai";
        note = "（尼弗迦德陣營特性：平局判單人對手獲勝！）";
      } else {
        roundWinner = "draw";
      }
    }

    if (roundWinner === "player") state.players.ai.gems -= 1;
    else if (roundWinner === "ai") state.players.player.gems -= 1;
    else {
      state.players.player.gems -= 1;
      state.players.ai.gems -= 1;
    }

    const pGemsAfter = state.players.player.gems;
    const aGemsAfter = state.players.ai.gems;

    // NR Opponent Solo Faction Rule (2nd Ed p.26): opponent winning a round plays 2 cards on first turn next round
    if (roundWinner === "ai" && aFac === "realms" && pGemsAfter > 0 && aGemsAfter > 0) {
      state.solo.nrBonusNextRound = true;
    }

    // Next round starter (2nd Ed p.24 & p.26): Opponent starts EVERY round unless Player is Scoia'tael and won!
    const nextStarter = (pFac === "scoiatael" && roundWinner === "player") ? "player" : "ai";

    const factionEffects = [];
    if (state.solo.revealedLeaderThisRound) {
      const ld = DATA.getCardDef(state.solo.revealedLeaderThisRound);
      if (ld) {
        factionEffects.push({
          factionId: aFac,
          side: "ai",
          text: `單人領袖變體觸發：對手翻開「${ld.nameZh}」並結算效果！`
        });
      }
    }
    if (nilfgaardTieWin) {
      factionEffects.push({
        factionId: "nilfgaard",
        side: nilfgaardTieWin,
        text: nilfgaardTieWin === "player" ? "尼弗迦德「平局制勝」：平手判你獲勝！" : "尼弗迦德「平局制勝」：平手判對手獲勝！"
      });
    }
    if (pGemsAfter > 0 && aGemsAfter > 0) {
      if (roundWinner === "player" && pFac === "realms" && state.players.player.deck.length > 0) {
        factionEffects.push({ factionId: "realms", side: "player", text: "北方領域「勝局補牌」：進入下一局時你額外抽 1 張牌。" });
      }
      if (roundWinner === "ai" && aFac === "realms") {
        factionEffects.push({ factionId: "realms", side: "ai", text: "單人北方領域特性：對手下一局首回合將連續翻出 2 張牌！" });
      }
    }

    state.roundHistory.push({
      round: state.round,
      playerScore: pScore,
      aiScore: aScore,
      winner: roundWinner,
      note
    });

    state.lastRoundSummary = {
      round: state.round,
      winner: roundWinner,
      playerScore: pScore,
      aiScore: aScore,
      playerGemsBefore: pGemsBefore,
      playerGemsAfter: pGemsAfter,
      aiGemsBefore: aGemsBefore,
      aiGemsAfter: aGemsAfter,
      playerHandCount: state.players.player.hand.length,
      aiHandCount: state.players.ai.deck.length,
      nilfgaardTieWin,
      factionEffects,
      nextStarter,
      note
    };

    const summaryText =
      roundWinner === "player"
        ? `第 ${state.round} 局結束：你以 ${pScore} : ${aScore} 擊退單人對手！${note}`
        : roundWinner === "ai"
        ? `第 ${state.round} 局結束：單人對手以 ${aScore} : ${pScore} 拿下本局！${note}`
        : `第 ${state.round} 局結束：雙方 ${pScore} : ${aScore} 平手，各失一顆寶石！`;
    E.addLog(state, "round", summaryText);

    E.pushEvent(state, "ROUND_ENDED", {
      round: state.round,
      winner: roundWinner,
      playerScore: pScore,
      aiScore: aScore,
      playerGemsBefore: pGemsBefore,
      playerGemsAfter: pGemsAfter,
      aiGemsBefore: aGemsBefore,
      aiGemsAfter: aGemsAfter,
      solo: true
    });

    if (pGemsAfter <= 0 || aGemsAfter <= 0) {
      state.phase = "match_end";
      state.solo.phaseLabel = "挑戰結束";
      if (pGemsAfter <= 0 && aGemsAfter <= 0) state.winner = "draw";
      else if (aGemsAfter <= 0) state.winner = "player";
      else state.winner = "ai";
      state.lastBanner = {
        title: state.winner === "player" ? "單人挑戰勝利！" : state.winner === "ai" ? "單人挑戰落敗" : "單人挑戰平局",
        subtitle: summaryText
      };
      E.pushEvent(state, "MATCH_ENDED", { winner: state.winner, roundHistory: state.roundHistory.slice(), solo: true });
    } else {
      state.phase = "round_end";
      state.solo.phaseLabel = "本局結算";
      state.lastBanner = {
        title: roundWinner === "player" ? `第 ${state.round} 局勝利！` : roundWinner === "ai" ? `第 ${state.round} 局落敗` : `第 ${state.round} 局平手`,
        subtitle: summaryText
      };
    }
  }

  function startNextSoloRound(state) {
    if (!state || state.playMode !== "solo" || state.phase !== "round_end") return;
    const lastRes = state.lastRoundSummary || state.roundHistory[state.roundHistory.length - 1];
    const roundWinner = lastRes ? lastRes.winner : "draw";
    const factionTriggers = [];

    // 1. Monsters carryover (1 random non-Hero unit per Monsters side)
    const keptUnits = { player: null, ai: null };
    for (const side of ["player", "ai"]) {
      if (state.players[side].factionId === "monsters") {
        const eligible = [];
        for (const rk of E.ROW_KEYS) {
          for (const c of state.players[side].rows[rk].cards) {
            if (c.isDecoy) continue;
            const d = DATA.getCardDef(c.cardId);
            if (d && d.type === "unit" && !d.hero) eligible.push({ rowKey: rk, card: c });
          }
        }
        if (eligible.length > 0) {
          const picked = E.shuffle(eligible)[0];
          keptUnits[side] = picked;
          const kDef = DATA.getCardDef(picked.card.cardId);
          E.addLog(state, "faction", `怪物特性：【${side === "player" ? "你" : "單人對手"}】保留「${kDef.nameZh}」進入下一局！`, side);
        }
      }
    }

    // 2. Clear weather
    for (const wt of E.WEATHER_TYPES) {
      if (state.weather[wt]) {
        const wc = state.weather[wt];
        state.players[wc.controller].grave.push(wc);
        state.weather[wt] = null;
      }
    }

    // 3. Clear board rows & queue Avengers (Cow/Kambi)
    for (const side of ["player", "ai"]) {
      const p = state.players[side];
      for (const rk of E.ROW_KEYS) {
        const row = p.rows[rk];
        if (row.hornCard) { p.grave.push(row.hornCard); row.hornCard = null; }
        if (row.mardroemeCard) { p.grave.push(row.mardroemeCard); row.mardroemeCard = null; }
        row.leaderHorn = false;
        const surviving = [];
        for (const c of row.cards) {
          if (keptUnits[side] && keptUnits[side].card.uid === c.uid) {
            surviving.push(c);
          } else {
            const cDef = DATA.getCardDef(c.cardId);
            if (!c.isDecoy && cDef && cDef.abilities && cDef.abilities.includes("avenger") && !c.avengerTriggered) {
              c.avengerTriggered = true;
              p.pendingAvengers.push({ targetCardId: cDef.avengerTarget || 21, sourceNameZh: cDef.nameZh });
            }
            p.grave.push(c);
          }
        }
        row.cards = surviving;
      }
      p.passed = false;
    }

    // 4. NR Player draw +1 on win
    if (roundWinner === "player" && state.players.player.factionId === "realms" && state.players.player.deck.length > 0) {
      const drawn = E.drawOne(state, "player", { reason: "faction_realms" });
      if (drawn) {
        E.addLog(state, "faction", "北方領域特性：你贏得上一局，額外抽 1 張牌！", "player");
      }
    }

    // 5. Spawn queued Avengers
    for (const side of ["player", "ai"]) {
      const p = state.players[side];
      while (Array.isArray(p.pendingAvengers) && p.pendingAvengers.length > 0) {
        const item = p.pendingAvengers.shift();
        E.spawnAvengerUnit(state, side, item.targetCardId || 21, item.sourceNameZh || "復仇者");
      }
    }

    // 6. Reset per-round Solo flags & advance round
    state.solo.revealedLeaderThisRound = null;
    state.solo.treacherousActive = false;
    state.solo.francescaAgileBuff = false;
    state.solo.finalTurnPending = false;
    state.solo.nrFirstTurnDone = false;
    state.solo.flipHistoryThisTurn = [];
    state.round += 1;

    // 7. Skellige Round 3 Faction Perk (Player & Opponent!)
    if (state.round === 3) {
      for (const side of ["player", "ai"]) {
        const p = state.players[side];
        if (p.factionId !== "skellige") continue;
        const revivedNames = [];
        const steps = [];
        for (let k = 0; k < 2; k++) {
          const pool = E.getRevivableUnits(state, side);
          if (pool.length === 0) break;
          const picked = E.shuffle(pool)[0];
          const gIdx = p.grave.findIndex(c => c.uid === picked.uid);
          if (gIdx === -1) continue;
          p.grave.splice(gIdx, 1);
          const pDef = DATA.getCardDef(picked.cardId);
          if (side === "ai") {
            resolveOpponentSoloUnit(state, picked, steps, 0, true);
          } else {
            const destRow = pDef.row === "agile" ? "close" : pDef.row;
            E.deployUnitToBoard(state, "player", picked, destRow, { _autoResolveMedic: true }, true);
          }
          revivedNames.push(`「${pDef.nameZh}」`);
        }
        if (revivedNames.length > 0) {
          E.addLog(state, "faction", `史凱利傑特性（第 3 局）：【${side === "player" ? "你" : "單人對手"}】從墓地召回 ${revivedNames.join("、")}！`, side);
        }
      }
    }

    // 8. Determine next starter (2nd Ed p.24 & p.26)
    const starter = (state.players.player.factionId === "scoiatael" && roundWinner === "player") ? "player" : "ai";
    state.activeSide = starter;
    state.phase = "playing";
    state.solo.phaseLabel = starter === "player" ? "你的回合（松鼠黨先攻）" : "對手翻牌回合";
    state.solo.nextActionHint = starter === "player" ? "輪到你出牌或 Pass。" : "單人對手即將翻開下一張牌。";
    E.addLog(state, "round", `第 ${state.round} 局開始！由【${starter === "player" ? "你（松鼠黨）" : "單人對手"}】先手。`);
    E.pushEvent(state, "ROUND_STARTED", { round: state.round, starter, factionTriggers, solo: true });

    // Check immediate empty deck / empty hand auto-pass
    if (state.players.ai.deck.length === 0 && !state.players.ai.passed) {
      state.players.ai.passed = true;
      E.addLog(state, "pass", "【單人對手】牌庫已耗盡，本局自動 Pass。", "ai");
      state.activeSide = "player";
    }
    if (state.phase === "playing" && state.players.player.hand.length === 0 && !E.canUseLeader(state, "player").ok) {
      E.passTurn(state, "player", true);
    }
  }

  return {
    BAD_WEATHER_TYPES,
    isBadWeatherCard,
    buildFullFactionSoloDeck,
    stripBadWeatherFromDeck,
    createSoloMatch,
    finishSoloMulligan,
    repositionOpponentAgiles,
    executeOpponentSoloTurn,
    resolveSoloRoundEnd,
    resolveSoloPendingAction,
    startNextSoloRound
  };
})();
