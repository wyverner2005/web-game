"use strict";

window.GwentEngine = (function () {
  const DATA = window.GWENT_DATA;
  const ROW_KEYS = ["close", "ranged", "siege"];
  const ROW_NAMES_ZH = { close: "近戰列", ranged: "遠程列", siege: "攻城列" };
  const WEATHER_ROW_MAP = { frost: "close", fog: "ranged", rain: "siege", storm: "ranged" };
  const WEATHER_NAMES_ZH = { frost: "刺骨冰霜", fog: "蔽日濃霧", rain: "傾盆大雨", storm: "史凱利傑風暴", clear: "晴空萬里" };
  const WEATHER_TYPES = ["frost", "fog", "rain", "storm"];
  let _rngFn = Math.random;
  function rng() { return _rngFn(); }
  function setRng(fn) { _rngFn = typeof fn === "function" ? fn : Math.random; }
  function resetRng() { _rngFn = Math.random; }

  let uidCounter = 1;
  function nextUid(prefix) {
    return `${prefix}_${uidCounter++}`;
  }

  function syncUidCounterFromState(state) {
    if (!state || !state.players) return;
    let maxNum = uidCounter;
    const scanUid = u => {
      if (typeof u !== "string") return;
      const m = u.match(/_(\d+)$/);
      if (m) {
        const n = Number(m[1]);
        if (n >= maxNum) maxNum = n + 1;
      }
    };
    for (const s of ["player", "ai"]) {
      const p = state.players[s];
      if (!p) continue;
      (p.deck || []).forEach(c => scanUid(c.uid));
      (p.hand || []).forEach(c => scanUid(c.uid));
      (p.grave || []).forEach(c => scanUid(c.uid));
      if (p.rows) {
        for (const rk of ROW_KEYS) {
          const r = p.rows[rk];
          if (!r) continue;
          (r.cards || []).forEach(c => scanUid(c.uid));
          if (r.hornCard) scanUid(r.hornCard.uid);
          if (r.mardroemeCard) scanUid(r.mardroemeCard.uid);
        }
      }
    }
    if (state.weather) {
      for (const wt of WEATHER_TYPES) {
        if (state.weather[wt]) scanUid(state.weather[wt].uid);
      }
    }
    if (state.solo && Array.isArray(state.solo.hiddenDecoyCards)) {
      state.solo.hiddenDecoyCards.forEach(item => {
        if (item && item.card) scanUid(item.card.uid);
      });
    }
    if (state.log) {
      state.log.forEach(l => scanUid(l.id));
    }
    uidCounter = Math.max(uidCounter, maxNum);
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function otherSide(side) {
    return side === "player" ? "ai" : "player";
  }

  function sideNameZh(side) {
    return side === "player" ? "你" : "AI 對手";
  }

  // ---- Engine Event Queue (No-op during simulation!) ----
  function pushEvent(state, type, payload) {
    if (!state || state._isSimulation) return;
    if (!Array.isArray(state._eventQueue)) {
      state._eventQueue = [];
    }
    state._eventQueue.push({ type, payload: payload || {} });
  }

  function drainEvents(state) {
    if (!state || !Array.isArray(state._eventQueue) || state._eventQueue.length === 0) {
      return [];
    }
    const out = state._eventQueue.slice();
    state._eventQueue.length = 0;
    return out;
  }

  function snapshotScores(state) {
    return {
      player: {
        total: getTotalScore(state, "player"),
        close: getRowScore(state, "player", "close"),
        ranged: getRowScore(state, "player", "ranged"),
        siege: getRowScore(state, "player", "siege")
      },
      ai: {
        total: getTotalScore(state, "ai"),
        close: getRowScore(state, "ai", "close"),
        ranged: getRowScore(state, "ai", "ranged"),
        siege: getRowScore(state, "ai", "siege")
      }
    };
  }

  function emitScoreDiffIfChanged(state, beforeSnap) {
    if (!state || state._isSimulation || !beforeSnap) return;
    const afterSnap = snapshotScores(state);
    const changedRows = [];
    for (const s of ["player", "ai"]) {
      for (const rk of ROW_KEYS) {
        const diff = afterSnap[s][rk] - beforeSnap[s][rk];
        if (diff !== 0) {
          changedRows.push({
            side: s,
            rowKey: rk,
            before: beforeSnap[s][rk],
            after: afterSnap[s][rk],
            delta: diff
          });
        }
      }
    }
    const pDelta = afterSnap.player.total - beforeSnap.player.total;
    const aDelta = afterSnap.ai.total - beforeSnap.ai.total;
    if (pDelta !== 0 || aDelta !== 0 || changedRows.length > 0) {
      pushEvent(state, "SCORE_CHANGED", {
        before: beforeSnap,
        after: afterSnap,
        playerDelta: pDelta,
        aiDelta: aDelta,
        changedRows
      });
    }
  }

  function createCardInstance(cardId, owner) {
    const def = DATA.getCardDef(cardId);
    return {
      uid: nextUid(owner === "player" ? "p" : "a"),
      cardId: def.id,
      controller: owner,
      isDecoy: false
    };
  }

  function createDeckInstances(factionId, owner, customDeck, contentSet, playMode) {
    const deckDef = customDeck && Array.isArray(customDeck.entries) && customDeck.entries.length > 0
      ? customDeck
      : (DATA.getPremadeDeckForMode
          ? DATA.getPremadeDeckForMode(factionId, contentSet || "complete", playMode || "standard")
          : (DATA.getPremadeDeckForContentSet ? DATA.getPremadeDeckForContentSet(factionId, contentSet || "complete") : DATA.PREMADE_DECKS[factionId]));
    const list = [];
    for (const [cid, count] of deckDef.entries) {
      for (let i = 0; i < count; i++) {
        list.push(createCardInstance(cid, owner));
      }
    }
    return shuffle(list);
  }

  function createEmptyRows() {
    return {
      close: { cards: [], hornCard: null, leaderHorn: false, mardroemeCard: null },
      ranged: { cards: [], hornCard: null, leaderHorn: false, mardroemeCard: null },
      siege: { cards: [], hornCard: null, leaderHorn: false, mardroemeCard: null }
    };
  }

  function createPlayerState(side, factionId, customDeck, contentSet, explicitLeaderId, playMode) {
    const faction = DATA.FACTIONS[factionId];
    const premade = DATA.getPremadeDeckForMode
      ? DATA.getPremadeDeckForMode(factionId, contentSet || "complete", playMode || "standard")
      : (DATA.getPremadeDeckForContentSet ? DATA.getPremadeDeckForContentSet(factionId, contentSet || "complete") : DATA.PREMADE_DECKS[factionId]);
    const leaderId = explicitLeaderId != null
      ? explicitLeaderId
      : (customDeck && customDeck.leaderId != null ? customDeck.leaderId : (premade && premade.leaderId != null ? premade.leaderId : faction.leaderId));
    return {
      side,
      factionId,
      leaderId,
      leaderUsed: false,
      gems: 2,
      passed: false,
      deck: createDeckInstances(factionId, side, customDeck, contentSet, playMode),
      hand: [],
      grave: [],
      rows: createEmptyRows(),
      pendingAvengers: []
    };
  }

  function addLog(state, type, text, side = null) {
    if (state._isSimulation) return;
    state.log.unshift({
      id: nextUid("log"),
      round: state.round,
      type,
      side,
      text
    });
    if (state.log.length > 150) {
      state.log.length = 150;
    }
  }

  function getLeaderAbilityKey(state, side) {
    const p = state && state.players && state.players[side];
    if (!p) return null;
    const def = DATA.getCardDef(p.leaderId);
    return def && def.abilities && def.abilities[0] ? def.abilities[0] : null;
  }

  function isLeaderCancelled(state, side) {
    if (state && state.solo && side === "player" && state.solo.playerLeaderCancelled) return true;
    return getLeaderAbilityKey(state, otherSide(side)) === "emhyr_white_flame";
  }

  function hasActivePassiveLeader(state, side, abilityKey) {
    if (state && state.solo && side === "ai") {
      if (abilityKey === "skellige_bran") return !!state.solo.branActive;
      if (abilityKey === "eredin_treacherous") return !!state.solo.treacherousActive;
      return false;
    }
    return getLeaderAbilityKey(state, side) === abilityKey && !isLeaderCancelled(state, side);
  }

  function isAnyPassiveLeaderActive(state, abilityKey) {
    return hasActivePassiveLeader(state, "player", abilityKey) || hasActivePassiveLeader(state, "ai", abilityKey);
  }

  function createMatch(playerFaction, aiFaction, difficulty, opts = {}) {
    uidCounter = 1;
    const contentSet = opts.contentSet || "complete";
    const playMode = opts.playMode || "standard";
    const state = {
      schemaVersion: DATA.SCHEMA_VERSION || 3,
      rulesetVersion: DATA.RULESET_VERSION || "3.2.0-advanced",
      playMode,
      contentSet,
      phase: "mulligan", // 'mulligan' | 'choose_first' | 'playing' | 'round_end' | 'match_end'
      difficulty: difficulty || "normal",
      round: 1,
      activeSide: "player",
      firstStarter: null,
      lastPassedSide: null,
      players: {
        player: createPlayerState("player", playerFaction, opts.playerDeck, contentSet, opts.playerLeaderId, playMode),
        ai: createPlayerState("ai", aiFaction, opts.aiDeck, contentSet, opts.aiLeaderId, playMode)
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
      winner: null, // 'player' | 'ai' | 'draw'
      lastBanner: null,
      lastRoundSummary: null,
      lastAiAction: null,
      log: [],
      _eventQueue: []
    };

    // Draw 10 starting cards each (+1 for Francesca: Daisy of the Valley unless cancelled by White Flame)
    for (const s of ["player", "ai"]) {
      const startCards = hasActivePassiveLeader(state, s, "francesca_daisy") ? 11 : 10;
      for (let i = 0; i < startCards; i++) {
        drawOne(state, s, { silent: true });
      }
      if (startCards === 11) {
        addLog(state, "leader", `領袖被動【法蘭西絲卡・山谷雛菊】：【${sideNameZh(s)}】開局額外多抽 1 張起手牌（共 11 張）！`, s);
      }
    }
    if (getLeaderAbilityKey(state, "player") === "emhyr_white_flame") {
      addLog(state, "leader", "領袖被動【恩希爾・白色火焰】：AI 對手的領袖能力整場失效！", "player");
    }
    if (getLeaderAbilityKey(state, "ai") === "emhyr_white_flame") {
      addLog(state, "leader", "領袖被動【恩希爾・白色火焰】：你的領袖能力整場失效！", "ai");
    }

    addLog(
      state,
      "round",
      `對決開始！你選擇【${DATA.FACTIONS[playerFaction].nameZh}】，AI 選擇【${DATA.FACTIONS[aiFaction].nameZh}】。雙方各抽 10 張起始手牌。`
    );

    return state;
  }

  function drawOne(state, side, opts = {}) {
    const p = state.players[side];
    if (p.deck.length === 0) return null;
    const card = p.deck.pop();
    card.controller = side;
    p.hand.push(card);
    if (!opts.silent) {
      pushEvent(state, "CARD_DRAWN", {
        side,
        cardUid: card.uid,
        cardId: card.cardId,
        reason: opts.reason || "draw"
      });
    }
    return card;
  }

  // Mulligan one card for a side
  function mulliganSwap(state, side, uid) {
    const p = state.players[side];
    const idx = p.hand.findIndex(c => c.uid === uid);
    if (idx === -1 || p.deck.length === 0) return null;
    if (side === "player" && state.mulliganLeft <= 0) return null;

    const [removed] = p.hand.splice(idx, 1);
    // Draw a replacement first, then shuffle removed back into deck (so you don't draw the exact same card back)
    const drawn = p.deck.pop();
    drawn.controller = side;
    p.hand.splice(idx, 0, drawn);
    p.deck.push(removed);
    p.deck = shuffle(p.deck);

    if (side === "player") {
      state.mulliganLeft -= 1;
      const oldDef = DATA.getCardDef(removed.cardId);
      const newDef = DATA.getCardDef(drawn.cardId);
      addLog(state, "play", `換牌：將「${oldDef.nameZh}」放回牌庫，抽到「${newDef.nameZh}」。`, "player");
      pushEvent(state, "MULLIGAN_SWAPPED", {
        side: "player",
        index: idx,
        removedUid: removed.uid,
        removedCardId: removed.cardId,
        drawnUid: drawn.uid,
        drawnCardId: drawn.cardId
      });
    }
    return drawn;
  }

  function finishMulligan(state, aiMulliganFn) {
    if (typeof aiMulliganFn === "function") {
      aiMulliganFn(state);
    }

    const pFac = state.players.player.factionId;
    const aFac = state.players.ai.factionId;

    if (pFac === "scoiatael" && aFac !== "scoiatael") {
      state.phase = "choose_first";
      addLog(state, "faction", "松鼠黨陣營特性觸發：由你決定本場由哪一方先手！", "player");
      pushEvent(state, "ABILITY_TRIGGERED", {
        ability: "faction_scoiatael",
        side: "player",
        factionId: "scoiatael"
      });
      return;
    }
    if (aFac === "scoiatael" && pFac !== "scoiatael") {
      const aiGoesFirst = state.difficulty === "easy" ? rng() < 0.5 : false;
      const starter = aiGoesFirst ? "ai" : "player";
      addLog(
        state,
        "faction",
        `松鼠黨陣營特性觸發：AI 決定由【${starter === "player" ? "你" : "AI"}】先手出牌。`,
        "ai"
      );
      pushEvent(state, "ABILITY_TRIGGERED", {
        ability: "faction_scoiatael",
        side: "ai",
        factionId: "scoiatael",
        starter
      });
      startRound1WithStarter(state, starter);
      return;
    }

    const starter = rng() < 0.5 ? "player" : "ai";
    addLog(state, "round", `擲幣結果：由【${starter === "player" ? "你" : "AI"}】先手開始第 1 局！`);
    startRound1WithStarter(state, starter);
  }

  function startRound1WithStarter(state, starter) {
    state.firstStarter = starter;
    state.activeSide = starter;
    state.phase = "playing";
    state.lastBanner = {
      title: "第 1 局開始",
      subtitle: starter === "player" ? "輪到你先攻" : "由 AI 對手先攻"
    };
    pushEvent(state, "ROUND_STARTED", {
      round: 1,
      starter,
      factionTriggers: []
    });
  }

  // ---- Power Calculation (Exact Witcher 3 order) ----
  function isRowWeathered(state, rowKey) {
    if (!state || !state.weather) return false;
    if (rowKey === "close") return !!state.weather.frost;
    if (rowKey === "ranged") return !!(state.weather.fog || state.weather.storm);
    if (rowKey === "siege") return !!(state.weather.rain || state.weather.storm);
    return false;
  }

  function isRowMardroemeActive(state, side, rowKey) {
    const row = state && state.players && state.players[side] && state.players[side].rows[rowKey];
    if (!row) return false;
    if (row.mardroemeCard) return true;
    for (const c of row.cards) {
      if (c.isDecoy) continue;
      const d = DATA.getCardDef(c.cardId);
      if (d && d.abilities && d.abilities.includes("mardroeme")) return true;
    }
    return false;
  }

  /**
   * Single Source of Truth for card strength calculation AND step-by-step breakdown.
   * Exact Witcher 3 order: Base -> Weather -> Tight Bond -> Morale Boost -> Commander's Horn.
   */
  function getCardStrengthBreakdown(state, side, rowKey, card) {
    if (!card) return { base: 0, effective: 0, isHero: false, isDecoy: false, steps: [], tone: "neutral", summary: "" };
    if (card.isDecoy) {
      return {
        base: 0,
        effective: 0,
        isHero: false,
        isDecoy: true,
        steps: [{ key: "decoy", label: "誘餌替身", detail: "戰力固定為 0", value: 0, tone: "neutral" }],
        tone: "neutral",
        summary: "誘餌替身（戰力固定為 0，留在場上）"
      };
    }
    const def = DATA.getCardDef(card.cardId);
    if (!def || def.type !== "unit") {
      return { base: 0, effective: 0, isHero: false, isDecoy: false, steps: [], tone: "neutral", summary: "" };
    }
    if (def.hero) {
      return {
        base: def.strength,
        effective: def.strength,
        isHero: true,
        isDecoy: false,
        steps: [
          { key: "base", label: "基礎戰力", detail: `${def.strength}`, value: def.strength, tone: "gold" },
          { key: "hero", label: "英雄免疫", detail: "不受天氣、緊密連結、士氣與號角影響", value: def.strength, tone: "gold" }
        ],
        tone: "gold",
        summary: "英雄免疫生效中（不受天氣、號角、灼燒與士氣影響）"
      };
    }

    const row = state && state.players && state.players[side] ? state.players[side].rows[rowKey] : null;
    let str = def.strength;
    const steps = [
      { key: "base", label: "基礎戰力", detail: `${def.strength}`, value: def.strength, tone: "neutral" }
    ];
    const activeLabels = [];

    if (!row) {
      return { base: def.strength, effective: str, isHero: false, isDecoy: false, steps, tone: "neutral", summary: `基礎戰力 ${str}` };
    }

    // 0. Eredin: The Treacherous (passive doubles base strength of non-hero spy units for both players)
    if (def.abilities.includes("spy") && isAnyPassiveLeaderActive(state, "eredin_treacherous") && str > 0) {
      str *= 2;
      steps.push({ key: "spy_double", label: "背叛者加倍 ×2", detail: "領袖被動使間諜戰力加倍", value: str, tone: "buff" });
      activeLabels.push("間諜加倍 ×2");
    }

    // 1. Weather (0-strength units stay 0; >=1 become 1, or Math.max(1, Math.floor(str/2)) under King Bran per 2nd Ed p.7/p.27)
    if (isRowWeathered(state, rowKey) && str > 1) {
      const isStorm = !!state.weather.storm && (rowKey === "ranged" || rowKey === "siege");
      const wName = rowKey === "close" ? "刺骨冰霜" : (isStorm ? "史凱利傑風暴" : (rowKey === "ranged" ? "蔽日濃霧" : "傾盆大雨"));
      if (hasActivePassiveLeader(state, side, "skellige_bran")) {
        str = Math.max(1, Math.floor(str / 2));
        steps.push({ key: "weather", label: `${wName}（布蘭王抗性）`, detail: "僅損失一半戰力（向下取整，最低 1）", value: str, tone: "debuff" });
        activeLabels.push(`${wName}（布蘭王減半 → ${str}）`);
      } else {
        str = 1;
        steps.push({ key: "weather", label: wName, detail: "非英雄基礎降至 1", value: str, tone: "debuff" });
        activeLabels.push(`${wName}（降至 1）`);
      }
    }

    // 2. Tight Bond (same bondGroup on same row, multiply by count if >= 2)
    if (def.abilities.includes("bond") && def.bondGroup) {
      let bondCount = 0;
      for (const c of row.cards) {
        if (c.isDecoy) continue;
        const cDef = DATA.getCardDef(c.cardId);
        if (cDef && cDef.bondGroup === def.bondGroup) bondCount++;
      }
      if (bondCount >= 2) {
        str *= bondCount;
        steps.push({ key: "bond", label: `緊密連結 ×${bondCount}`, detail: `同列 ${bondCount} 張同名`, value: str, tone: "buff" });
        activeLabels.push(`緊密連結 ×${bondCount}`);
      }
    }

    // 3. Morale Boost (+1 per OTHER morale unit on the same row, including morale heroes!)
    let moraleCount = 0;
    for (const c of row.cards) {
      if (c.uid === card.uid || c.isDecoy) continue;
      const cDef = DATA.getCardDef(c.cardId);
      if (cDef && cDef.abilities.includes("morale")) {
        moraleCount++;
      }
    }
    if (moraleCount > 0) {
      str += moraleCount;
      steps.push({ key: "morale", label: `士氣提升 +${moraleCount}`, detail: `同列其他士氣單位 ${moraleCount} 張`, value: str, tone: "buff" });
      activeLabels.push(`士氣 +${moraleCount}`);
    }

    // 3b. Solo Leader Variant: Francesca Hope of the Aen Seidhe (+1 to all opponent Agile units)
    if (state && state.solo && state.solo.francescaAgileBuff && side === "ai" && def.row === "agile") {
      str += 1;
      steps.push({ key: "solo_francesca", label: "希望領袖 +1", detail: "單人領袖變體：對手敏捷單位 +1", value: str, tone: "buff" });
      activeLabels.push("希望 +1");
    }

    // 4. Commander's Horn (horn slot, leaderHorn, or another unit with unit_horn like Dandelion; max x2)
    let hornSource = null;
    if (row.hornCard) hornSource = "指揮號角卡";
    else if (row.leaderHorn) hornSource = "領袖號角";
    else {
      for (const c of row.cards) {
        if (c.uid === card.uid || c.isDecoy) continue;
        const cDef = DATA.getCardDef(c.cardId);
        if (cDef && cDef.abilities.includes("unit_horn")) {
          hornSource = cDef.nameZh;
          break;
        }
      }
    }
    if (hornSource) {
      str *= 2;
      steps.push({ key: "horn", label: "指揮號角 ×2", detail: `來源：${hornSource}`, value: str, tone: "buff" });
      activeLabels.push(`號角 ×2（${hornSource}）`);
    }

    const tone = str > def.strength ? "buff" : (str < def.strength ? "debuff" : "neutral");
    const summary = activeLabels.length > 0
      ? activeLabels.join(" → ") + ` ＝ ${str}`
      : `目前戰力 ${str}（無額外加減成）`;

    return {
      base: def.strength,
      effective: str,
      isHero: false,
      isDecoy: false,
      steps,
      tone,
      summary
    };
  }

  function getCardEffectiveStrength(state, side, rowKey, card) {
    return getCardStrengthBreakdown(state, side, rowKey, card).effective;
  }

  function getRowScore(state, side, rowKey) {
    const row = state.players[side].rows[rowKey];
    let total = 0;
    for (const c of row.cards) {
      total += getCardEffectiveStrength(state, side, rowKey, c);
    }
    return total;
  }

  function getTotalScore(state, side) {
    return (
      getRowScore(state, side, "close") +
      getRowScore(state, side, "ranged") +
      getRowScore(state, side, "siege")
    );
  }

  function getRowHornActive(state, side, rowKey) {
    const row = state.players[side].rows[rowKey];
    if (row.hornCard || row.leaderHorn) return true;
    return row.cards.some(c => {
      if (c.isDecoy) return false;
      const d = DATA.getCardDef(c.cardId);
      return d && d.abilities.includes("unit_horn");
    });
  }

  // ---- Valid Targets & Legality Checks ----
  function getDecoyTargets(state, side) {
    const targets = [];
    for (const rk of ROW_KEYS) {
      for (const c of state.players[side].rows[rk].cards) {
        if (c.isDecoy) continue;
        const def = DATA.getCardDef(c.cardId);
        if (def && def.type === "unit" && !def.hero && !def.isToken) {
          targets.push({ rowKey: rk, card: c });
        }
      }
    }
    return targets;
  }

  function getValidHornRows(state, side) {
    const rows = [];
    for (const rk of ROW_KEYS) {
      const r = state.players[side].rows[rk];
      if (!r.hornCard && !r.leaderHorn) {
        rows.push(rk);
      }
    }
    return rows;
  }

  function getValidMardroemeRows(state, side) {
    const rows = [];
    for (const rk of ROW_KEYS) {
      if (!state.players[side].rows[rk].mardroemeCard) rows.push(rk);
    }
    return rows;
  }

  function getSpecialRowTargets(state, side, def) {
    if (def.type !== "special") return null;
    if (def.abilities.includes("horn")) return { ability: "horn", rows: getValidHornRows(state, side) };
    if (def.abilities.includes("mardroeme")) return { ability: "mardroeme", rows: getValidMardroemeRows(state, side) };
    return null;
  }

  function getRevivableUnits(state, side) {
    return state.players[side].grave.filter(c => {
      const def = DATA.getCardDef(c.cardId);
      // Transformed Vildkaarl / Young Vildkaarl ARE revivable in Witcher 3; pure summoned tokens (Bovine Defense Force) are not
      return def && def.type === "unit" && !def.hero && (!def.isToken || !!def.isTransformed);
    });
  }

  function canPlayCard(state, side, card) {
    if (state.phase !== "playing" || state.activeSide !== side || state.players[side].passed) {
      return { ok: false, reason: "目前非你的回合" };
    }
    const def = DATA.getCardDef(card.cardId);
    if (def.abilities.includes("decoy")) {
      if (getDecoyTargets(state, side).length === 0) {
        return { ok: false, reason: "我方場上沒有可回收的非英雄單位" };
      }
    }
    if (def.type === "special" && def.abilities.includes("horn")) {
      if (getValidHornRows(state, side).length === 0) {
        return { ok: false, reason: "我方三列皆已存在指揮號角" };
      }
    }
    if (def.type === "special" && def.abilities.includes("mardroeme")) {
      if (getValidMardroemeRows(state, side).length === 0) {
        return { ok: false, reason: "我方三列皆已部署特殊蘑菇" };
      }
    }
    return { ok: true };
  }

  // Helper for Francesca Hope: evaluate optimal row assignment for agile units
  function computeFrancescaMoves(state, side) {
    const p = state.players[side];
    const agileEntries = [];
    for (const rk of ["close", "ranged"]) {
      for (const c of p.rows[rk].cards) {
        if (c.isDecoy) continue;
        const def = DATA.getCardDef(c.cardId);
        if (def && def.row === "agile" && !def.hero) {
          agileEntries.push({ card: c, currentRow: rk });
        }
      }
    }
    if (agileEntries.length === 0) return { gain: 0, moves: [] };

    const baseScore = getRowScore(state, side, "close") + getRowScore(state, side, "ranged");
    let bestScore = baseScore;
    let bestMask = null;
    const n = agileEntries.length;
    const totalCombos = 1 << n;

    // Backup rows
    const origClose = p.rows.close.cards.slice();
    const origRanged = p.rows.ranged.cards.slice();
    const staticClose = origClose.filter(c => !agileEntries.some(e => e.card.uid === c.uid));
    const staticRanged = origRanged.filter(c => !agileEntries.some(e => e.card.uid === c.uid));

    for (let mask = 0; mask < totalCombos; mask++) {
      p.rows.close.cards = staticClose.slice();
      p.rows.ranged.cards = staticRanged.slice();
      for (let i = 0; i < n; i++) {
        const dest = (mask & (1 << i)) ? "ranged" : "close";
        p.rows[dest].cards.push(agileEntries[i].card);
      }
      const sc = getRowScore(state, side, "close") + getRowScore(state, side, "ranged");
      if (sc > bestScore) {
        bestScore = sc;
        bestMask = mask;
      }
    }

    // Restore original rows
    p.rows.close.cards = origClose;
    p.rows.ranged.cards = origRanged;

    if (bestMask === null) return { gain: 0, moves: [] };

    const moves = [];
    for (let i = 0; i < n; i++) {
      const dest = (bestMask & (1 << i)) ? "ranged" : "close";
      if (dest !== agileEntries[i].currentRow) {
        moves.push({ card: agileEntries[i].card, from: agileEntries[i].currentRow, to: dest });
      }
    }
    return { gain: bestScore - baseScore, moves };
  }

  function canUseLeader(state, side) {
    const p = state.players[side];
    if (isLeaderCancelled(state, side)) return { ok: false, reason: "對手「恩希爾・白色火焰」已封鎖你的領袖能力" };
    const leaderDef = DATA.getCardDef(p.leaderId);
    if (!leaderDef) return { ok: false, reason: "找不到領袖資料" };
    if (leaderDef.isPassive) return { ok: false, reason: "此領袖為被動能力，整場對決自動生效" };
    if (p.leaderUsed) return { ok: false, reason: "本場已使用過領袖能力" };
    if (p.passed) return { ok: false, reason: "本局已結束出牌" };
    const ab = leaderDef.abilities[0];

    if (ab === "foltest_king") {
      const hasFog = p.deck.some(c => { const d = DATA.getCardDef(c.cardId); return d && d.weatherType === "fog"; });
      return hasFog ? { ok: true } : { ok: false, reason: "牌庫中已沒有蔽日濃霧" };
    }
    if (ab === "foltest_lord") {
      return { ok: true };
    }
    if (ab === "foltest_siegemaster") {
      const row = p.rows.siege;
      if (row.hornCard || row.leaderHorn) return { ok: false, reason: "攻城列已有指揮號角生效" };
      return { ok: true };
    }
    if (ab === "foltest_steelforged") {
      const cands = findRowScorchCandidates(state, side, "siege");
      return cands.length > 0 ? { ok: true } : { ok: false, reason: "對手攻城列戰力未達 10 或無可摧毀單位" };
    }
    if (ab === "foltest_medell") {
      const cands = findRowScorchCandidates(state, side, "ranged");
      return cands.length > 0 ? { ok: true } : { ok: false, reason: "對手遠程列戰力未達 10 或無可摧毀單位" };
    }
    if (ab === "emhyr_majesty") {
      const hasRain = p.deck.some(c => { const d = DATA.getCardDef(c.cardId); return d && d.weatherType === "rain"; });
      return hasRain ? { ok: true } : { ok: false, reason: "牌庫中已沒有傾盆大雨" };
    }
    if (ab === "emhyr_emperor") {
      return state.players[otherSide(side)].hand.length > 0 ? { ok: true } : { ok: false, reason: "對手手牌為空" };
    }
    if (ab === "emhyr_relentless") {
      const oppUnits = getRevivableUnits(state, otherSide(side));
      if (oppUnits.length === 0) return { ok: false, reason: "對手墓地目前沒有可掠奪的非英雄單位" };
      return { ok: true };
    }
    if (ab === "eredin_king") {
      const hasW = p.deck.some(c => { const d = DATA.getCardDef(c.cardId); return d && d.type === "weather"; });
      return hasW ? { ok: true } : { ok: false, reason: "牌庫中已沒有天氣牌" };
    }
    if (ab === "eredin_commander") {
      const row = p.rows.close;
      if (row.hornCard || row.leaderHorn) return { ok: false, reason: "近戰列已有指揮號角生效" };
      return { ok: true };
    }
    if (ab === "eredin_destroyer") {
      if (p.hand.length < 2) return { ok: false, reason: "手牌不足 2 張，無法發動棄二抽一" };
      if (p.deck.length < 1) return { ok: false, reason: "牌庫為空，無法抽牌" };
      return { ok: true };
    }
    if (ab === "eredin_bringer") {
      const ownUnits = getRevivableUnits(state, side);
      return ownUnits.length > 0 ? { ok: true } : { ok: false, reason: "己方墓地沒有可收回的非英雄單位" };
    }
    if (ab === "francesca_pureblood") {
      const hasFrost = p.deck.some(c => { const d = DATA.getCardDef(c.cardId); return d && d.weatherType === "frost"; });
      return hasFrost ? { ok: true } : { ok: false, reason: "牌庫中已沒有刺骨冰霜" };
    }
    if (ab === "francesca_beautiful") {
      const row = p.rows.ranged;
      if (row.hornCard || row.leaderHorn) return { ok: false, reason: "遠程列已有指揮號角生效" };
      return { ok: true };
    }
    if (ab === "francesca_queen") {
      const cands = findRowScorchCandidates(state, side, "close");
      return cands.length > 0 ? { ok: true } : { ok: false, reason: "對手近戰列戰力未達 10 或無可摧毀單位" };
    }
    if (ab === "francesca_hope") {
      const { gain, moves } = computeFrancescaMoves(state, side);
      if (gain <= 0 || moves.length === 0) {
        return { ok: false, reason: "目前沒有可透過換列提升戰力的敏捷單位" };
      }
      return { ok: true };
    }
    if (ab === "skellige_crach") {
      const totalGrave = state.players.player.grave.length + state.players.ai.grave.length;
      return totalGrave > 0 ? { ok: true } : { ok: false, reason: "雙方墓地皆為空" };
    }
    if (ab === "skellige_arnjolf") {
      const cands = getArnjolfCandidates(state, side);
      return cands.length > 0 ? { ok: true } : { ok: false, reason: "場上沒有緊密連結單位，或牌庫中無對應同名卡" };
    }
    if (ab === "skellige_harald") {
      const hasMardroeme = p.deck.some(c => {
        const d = DATA.getCardDef(c.cardId);
        return d && d.type === "special" && d.abilities && d.abilities.includes("mardroeme");
      });
      if (!hasMardroeme) return { ok: false, reason: "牌庫中已沒有特殊蘑菇" };
      const rows = getValidMardroemeRows(state, side);
      if (rows.length === 0) return { ok: false, reason: "我方所有戰列皆已部署特殊蘑菇" };
      return { ok: true };
    }
    if (ab === "skellige_eist") {
      const hasStorm = p.deck.some(c => {
        const d = DATA.getCardDef(c.cardId);
        return d && d.weatherType === "storm";
      });
      return hasStorm ? { ok: true } : { ok: false, reason: "牌庫中已沒有史凱利傑風暴" };
    }
    return { ok: false, reason: "無法施放" };
  }

  function getArnjolfCandidates(state, side) {
    const p = state.players[side];
    if (!p) return [];
    const activeBondGroups = new Set();
    for (const rk of ROW_KEYS) {
      for (const c of p.rows[rk].cards) {
        if (c.isDecoy) continue;
        const d = DATA.getCardDef(c.cardId);
        if (d && d.type === "unit" && !d.hero && d.abilities && d.abilities.includes("bond") && d.bondGroup) {
          activeBondGroups.add(d.bondGroup);
        }
      }
    }
    if (activeBondGroups.size === 0) return [];
    const seenGroups = new Set();
    const candidates = [];
    for (const dc of p.deck) {
      const d = DATA.getCardDef(dc.cardId);
      if (d && d.type === "unit" && d.bondGroup && activeBondGroups.has(d.bondGroup) && !seenGroups.has(d.bondGroup)) {
        seenGroups.add(d.bondGroup);
        candidates.push(dc);
      }
    }
    return candidates;
  }

  // ---- Berserker Transformation & Avenger Helpers ----
  function transformBerserkersInRow(state, side, rowKey) {
    const row = state.players[side].rows[rowKey];
    if (!row || !isRowMardroemeActive(state, side, rowKey)) return 0;
    let count = 0;
    for (const c of row.cards) {
      if (c.isDecoy) continue;
      const def = DATA.getCardDef(c.cardId);
      if (def && def.abilities && def.abilities.includes("berserker") && def.transformationTarget) {
        const targetDef = DATA.getCardDef(def.transformationTarget);
        if (!targetDef) continue;
        const oldId = c.cardId;
        c.cardId = targetDef.id;
        c.transformedFrom = oldId;
        count++;
        addLog(
          state,
          "ability",
          `狂戰士變身！【${sideNameZh(side)}】${ROW_NAMES_ZH[rowKey]}的「${def.nameZh}」在蘑菇催化下變身為「${targetDef.nameZh}」（戰力 ${targetDef.strength}）！`,
          side
        );
        pushEvent(state, "ABILITY_TRIGGERED", {
          ability: "berserker_transform",
          side,
          targetSide: side,
          rowKey,
          cardUid: c.uid,
          fromCardId: oldId,
          toCardId: targetDef.id
        });
      }
    }
    return count;
  }

  function queuePendingAvenger(playerState, targetCardId, sourceNameZh) {
    if (!Array.isArray(playerState.pendingAvengers)) {
      const legacyCount = Number(playerState.pendingAvengers) || 0;
      playerState.pendingAvengers = [];
      for (let i = 0; i < legacyCount; i++) {
        playerState.pendingAvengers.push({ targetCardId: 21, sourceNameZh: "乳牛" });
      }
    }
    playerState.pendingAvengers.push({ targetCardId, sourceNameZh });
  }

  function removeUnitFromRow(state, side, rowKey, uid, isMidRound, reason = "destroyed") {
    const row = state.players[side].rows[rowKey];
    const idx = row.cards.findIndex(c => c.uid === uid);
    if (idx === -1) return null;
    const [card] = row.cards.splice(idx, 1);
    const def = DATA.getCardDef(card.cardId);

    if (def && (!def.isToken || def.isTransformed)) {
      state.players[side].grave.push(card);
    }

    if (reason === "scorch") {
      pushEvent(state, "CARD_DESTROYED", {
        side,
        rowKey,
        cardUid: card.uid,
        cardId: card.cardId,
        reason: "scorch"
      });
    } else if (reason === "discard") {
      pushEvent(state, "CARD_DISCARDED", {
        side,
        rowKey,
        cardUid: card.uid,
        cardId: card.cardId
      });
    }

    if (def && def.abilities && def.abilities.includes("avenger") && !card._avengerTriggered) {
      card._avengerTriggered = true;
      const targetId = def.avengerTarget || 21;
      if (isMidRound) {
        spawnAvengerUnit(state, side, targetId, def.nameZh);
      } else {
        queuePendingAvenger(state.players[side], targetId, def.nameZh);
      }
    }
    return card;
  }

  function spawnAvengerUnit(state, side, targetCardId = 21, sourceNameZh = "乳牛") {
    const targetDef = DATA.getCardDef(targetCardId) || DATA.getCardDef(21);
    const spawned = createCardInstance(targetDef.id, side);
    const destRow = targetDef.row === "ranged" ? "ranged" : (targetDef.row === "siege" ? "siege" : "close");
    state.players[side].rows[destRow].cards.push(spawned);
    addLog(
      state,
      "ability",
      `召喚復仇者！【${sideNameZh(side)}】的「${sourceNameZh}」召來「${targetDef.nameZh}」（${ROW_NAMES_ZH[destRow]} ${targetDef.strength}${targetDef.hero ? " 英雄" : ""}）參戰！`,
      side
    );
    pushEvent(state, "ABILITY_TRIGGERED", {
      ability: "avenger",
      side,
      targetSide: side,
      rowKey: destRow,
      spawnedUid: spawned.uid,
      cardId: targetDef.id
    });
    return spawned;
  }

  function spawnBovineDefenseForce(state, side) {
    return spawnAvengerUnit(state, side, 21, "乳牛");
  }

  // ---- Scorch Implementations ----
  function findGlobalScorchCandidates(state, opts = {}) {
    let maxStr = -1;
    const candidates = [];
    const sides = opts.onlySide ? [opts.onlySide] : ["player", "ai"];
    const excludeUid = opts.excludeUid || null;
    for (const s of sides) {
      for (const rk of ROW_KEYS) {
        for (const c of state.players[s].rows[rk].cards) {
          if (c.isDecoy) continue;
          if (excludeUid && c.uid === excludeUid) continue;
          const def = DATA.getCardDef(c.cardId);
          if (!def || def.type !== "unit" || def.hero) continue;
          const str = getCardEffectiveStrength(state, s, rk, c);
          if (str > maxStr) {
            maxStr = str;
            candidates.length = 0;
            candidates.push({ side: s, rowKey: rk, card: c, str });
          } else if (str === maxStr) {
            candidates.push({ side: s, rowKey: rk, card: c, str });
          }
        }
      }
    }
    return candidates;
  }

  function findRowScorchCandidates(state, actingSide, targetRowKey) {
    const opp = otherSide(actingSide);
    const rowScore = getRowScore(state, opp, targetRowKey);
    if (rowScore < 10) return [];

    let maxStr = -1;
    const candidates = [];
    for (const c of state.players[opp].rows[targetRowKey].cards) {
      if (c.isDecoy) continue;
      const def = DATA.getCardDef(c.cardId);
      if (!def || def.type !== "unit" || def.hero) continue;
      const str = getCardEffectiveStrength(state, opp, targetRowKey, c);
      if (str > maxStr) {
        maxStr = str;
        candidates.length = 0;
        candidates.push({ side: opp, rowKey: targetRowKey, card: c, str });
      } else if (str === maxStr) {
        candidates.push({ side: opp, rowKey: targetRowKey, card: c, str });
      }
    }
    return candidates;
  }

  function executeGlobalScorch(state, actingSide, opts = {}) {
    const candidates = findGlobalScorchCandidates(state, opts);
    if (candidates.length === 0) {
      addLog(state, "scorch", `灼燒生效，但場上沒有可被摧毀的非英雄單位。`, actingSide);
      pushEvent(state, "ABILITY_TRIGGERED", {
        ability: "scorch",
        side: actingSide,
        targets: []
      });
      return [];
    }

    pushEvent(state, "ABILITY_TRIGGERED", {
      ability: "scorch",
      side: actingSide,
      targets: candidates.map(it => ({
        side: it.side,
        rowKey: it.rowKey,
        cardUid: it.card.uid,
        cardId: it.card.cardId,
        str: it.str
      }))
    });

    const destroyedNames = [];
    for (const item of candidates) {
      const def = DATA.getCardDef(item.card.cardId);
      destroyedNames.push(`${sideNameZh(item.side)}的「${def.nameZh}」(${item.str})`);
      removeUnitFromRow(state, item.side, item.rowKey, item.card.uid, true, "scorch");
    }
    addLog(state, "scorch", `灼燒摧毀全場最高非英雄單位：${destroyedNames.join("、")}！`, actingSide);
    return candidates;
  }

  function executeRowScorch(state, actingSide, targetRowKey, sourceNameZh) {
    const opp = otherSide(actingSide);
    const rowScore = getRowScore(state, opp, targetRowKey);
    if (rowScore < 10) {
      addLog(
        state,
        "ability",
        `「${sourceNameZh}」的${ROW_NAMES_ZH[targetRowKey]}灼燒未觸發（對手該列總戰力 ${rowScore} < 10）。`,
        actingSide
      );
      return [];
    }

    const candidates = findRowScorchCandidates(state, actingSide, targetRowKey);
    if (candidates.length === 0) {
      addLog(
        state,
        "ability",
        `「${sourceNameZh}」檢查對手${ROW_NAMES_ZH[targetRowKey]}，但該列全為英雄單位而無人受損。`,
        actingSide
      );
      return [];
    }

    pushEvent(state, "ABILITY_TRIGGERED", {
      ability: "scorch",
      side: actingSide,
      rowKey: targetRowKey,
      targets: candidates.map(it => ({
        side: it.side,
        rowKey: it.rowKey,
        cardUid: it.card.uid,
        cardId: it.card.cardId,
        str: it.str
      }))
    });

    const destroyedNames = [];
    for (const item of candidates) {
      const def = DATA.getCardDef(item.card.cardId);
      destroyedNames.push(`「${def.nameZh}」(${item.str})`);
      removeUnitFromRow(state, opp, targetRowKey, item.card.uid, true, "scorch");
    }
    addLog(
      state,
      "scorch",
      `「${sourceNameZh}」發動列灼燒！摧毀${sideNameZh(opp)}${ROW_NAMES_ZH[targetRowKey]}的 ${destroyedNames.join("、")}！`,
      actingSide
    );
    return candidates;
  }

  // ---- Play Card Execution ----
  // options: { targetRow?: 'close'|'ranged'|'siege', decoyTargetUid?: string, aiPickMedic?: fn, aiPickAgileRow?: fn }
  function playCard(state, side, uid, options = {}) {
    const p = state.players[side];
    const handIdx = p.hand.findIndex(c => c.uid === uid);
    if (handIdx === -1) return { ok: false, reason: "找不到該張手牌" };

    const card = p.hand[handIdx];
    const check = canPlayCard(state, side, card);
    if (!check.ok) return check;

    const def = DATA.getCardDef(card.cardId);

    // Validate required targets before removing from hand
    if (def.abilities.includes("decoy")) {
      const targets = getDecoyTargets(state, side);
      const hit = targets.find(t => t.card.uid === options.decoyTargetUid);
      if (!hit) return { ok: false, reason: "請選擇我方場上 1 張非英雄單位作為誘餌目標" };
    }
    if (def.type === "special" && def.abilities.includes("horn")) {
      const validRows = getValidHornRows(state, side);
      if (!validRows.includes(options.targetRow)) {
        return { ok: false, reason: "請選擇尚未配置號角的我方戰列" };
      }
    }
    if (def.type === "special" && def.abilities.includes("mardroeme")) {
      const validRows = getValidMardroemeRows(state, side);
      if (!validRows.includes(options.targetRow)) {
        return { ok: false, reason: "請選擇尚未部署特殊蘑菇的我方戰列" };
      }
    }
    if (def.type === "unit" && def.row === "agile") {
      if (options.targetRow !== "close" && options.targetRow !== "ranged") {
        return { ok: false, reason: "請選擇敏捷單位要部署於近戰列或遠程列" };
      }
    }

    const beforeSnap = !state._isSimulation ? snapshotScores(state) : null;

    // Remove card from hand
    p.hand.splice(handIdx, 1);

    if (side === "ai" && !state._isSimulation) {
      state.lastAiAction = {
        type: "card",
        cardId: card.cardId,
        round: state.round,
        targetRow: options.targetRow || (def.row === "agile" ? "close" : def.row)
      };
    }

    // 1. Weather cards
    if (def.type === "weather") {
      pushEvent(state, "CARD_PLAYED", {
        side,
        targetSide: side,
        rowKey: def.weatherType === "clear" ? null : WEATHER_ROW_MAP[def.weatherType],
        cardUid: card.uid,
        cardId: card.cardId,
        cardType: "weather",
        weatherType: def.weatherType,
        hero: false
      });

      if (def.weatherType === "clear") {
        const cleared = [];
        const clearedKeys = [];
        for (const wt of WEATHER_TYPES) {
          if (state.weather[wt]) {
            const wc = state.weather[wt];
            state.players[wc.controller].grave.push(wc);
            state.weather[wt] = null;
            cleared.push(WEATHER_NAMES_ZH[wt]);
            clearedKeys.push(wt);
          }
        }
        p.grave.push(card);
        addLog(
          state,
          "weather",
          `【${sideNameZh(side)}】打出「晴空萬里」${cleared.length ? `，清除了 ${cleared.join("、")}` : "（場上目前無惡劣天氣）"}。`,
          side
        );
        pushEvent(state, "WEATHER_CHANGED", {
          side,
          action: "clear",
          weatherType: "clear",
          cleared: clearedKeys,
          activeWeather: { frost: false, fog: false, rain: false, storm: false }
        });
      } else {
        const wt = def.weatherType;
        if (state.weather[wt]) {
          const prev = state.weather[wt];
          state.players[prev.controller].grave.push(prev);
        }
        state.weather[wt] = card;
        const rowDesc = wt === "storm" ? "遠程列與攻城列" : ROW_NAMES_ZH[WEATHER_ROW_MAP[wt]];
        addLog(
          state,
          "weather",
          `【${sideNameZh(side)}】打出天氣牌「${def.nameZh}」，雙方${rowDesc}非英雄單位受到惡劣天氣削弱！`,
          side
        );
        pushEvent(state, "WEATHER_CHANGED", {
          side,
          action: "apply",
          weatherType: wt,
          rowKey: WEATHER_ROW_MAP[wt],
          activeWeather: {
            frost: !!state.weather.frost,
            fog: !!state.weather.fog,
            rain: !!state.weather.rain,
            storm: !!state.weather.storm
          }
        });
      }
      emitScoreDiffIfChanged(state, beforeSnap);
      endTurn(state, side);
      return { ok: true };
    }

    // 2. Special cards
    if (def.type === "special") {
      if (def.abilities.includes("decoy")) {
        const targets = getDecoyTargets(state, side);
        const hit = targets.find(t => t.card.uid === options.decoyTargetUid);
        const row = p.rows[hit.rowKey];
        const tIdx = row.cards.findIndex(c => c.uid === hit.card.uid);
        card.isDecoy = true;
        card.controller = side;
        row.cards.splice(tIdx, 1, card);
        hit.card.controller = side;
        p.hand.push(hit.card);
        const tDef = DATA.getCardDef(hit.card.cardId);
        addLog(
          state,
          "ability",
          `【${sideNameZh(side)}】打出「誘餌」，將${ROW_NAMES_ZH[hit.rowKey]}的「${tDef.nameZh}」收回手牌！`,
          side
        );
        pushEvent(state, "CARD_PLAYED", {
          side,
          targetSide: side,
          rowKey: hit.rowKey,
          cardUid: card.uid,
          cardId: card.cardId,
          cardType: "special",
          hero: false
        });
        pushEvent(state, "ABILITY_TRIGGERED", {
          ability: "decoy",
          side,
          rowKey: hit.rowKey,
          decoyUid: card.uid,
          returnedUid: hit.card.uid,
          returnedCardId: hit.card.cardId
        });
        emitScoreDiffIfChanged(state, beforeSnap);
        endTurn(state, side);
        return { ok: true };
      }

      if (def.abilities.includes("horn")) {
        const rk = options.targetRow;
        p.rows[rk].hornCard = card;
        addLog(
          state,
          "ability",
          `【${sideNameZh(side)}】在${ROW_NAMES_ZH[rk]}吹響「指揮號角」，該列非英雄單位戰力加倍！`,
          side
        );
        pushEvent(state, "CARD_PLAYED", {
          side,
          targetSide: side,
          rowKey: rk,
          cardUid: card.uid,
          cardId: card.cardId,
          cardType: "special",
          hero: false
        });
        pushEvent(state, "ABILITY_TRIGGERED", {
          ability: "horn",
          side,
          targetSide: side,
          rowKey: rk,
          cardUid: card.uid
        });
        emitScoreDiffIfChanged(state, beforeSnap);
        endTurn(state, side);
        return { ok: true };
      }

      if (def.abilities.includes("mardroeme")) {
        const rk = options.targetRow;
        p.rows[rk].mardroemeCard = card;
        addLog(state, "ability", `【${sideNameZh(side)}】在${ROW_NAMES_ZH[rk]}部署「特殊蘑菇」！`, side);
        pushEvent(state, "CARD_PLAYED", {
          side,
          targetSide: side,
          rowKey: rk,
          cardUid: card.uid,
          cardId: card.cardId,
          cardType: "special",
          hero: false
        });
        pushEvent(state, "ABILITY_TRIGGERED", {
          ability: "mardroeme",
          side,
          targetSide: side,
          rowKey: rk,
          cardUid: card.uid
        });
        transformBerserkersInRow(state, side, rk);
        emitScoreDiffIfChanged(state, beforeSnap);
        endTurn(state, side);
        return { ok: true };
      }

      if (def.abilities.includes("scorch")) {
        addLog(state, "play", `【${sideNameZh(side)}】打出特殊牌「灼燒」！`, side);
        pushEvent(state, "CARD_PLAYED", {
          side,
          targetSide: side,
          rowKey: null,
          cardUid: card.uid,
          cardId: card.cardId,
          cardType: "special",
          hero: false
        });
        executeGlobalScorch(state, side);
        p.grave.push(card);
        pushEvent(state, "CARD_DISCARDED", {
          side,
          cardUid: card.uid,
          cardId: card.cardId
        });
        emitScoreDiffIfChanged(state, beforeSnap);
        endTurn(state, side);
        return { ok: true };
      }
    }

    // 3. Unit cards
    const needsPending = deployUnitToBoard(state, side, card, options.targetRow, options, false);
    emitScoreDiffIfChanged(state, beforeSnap);
    if (!needsPending) {
      endTurn(state, side);
    }
    return { ok: true, pending: needsPending };
  }

  // Deploy a unit (from hand or revived via Medic). Returns true if awaiting player choice (pendingAction).
  function deployUnitToBoard(state, actingSide, card, chosenRow, options = {}, isRevive = false) {
    const def = DATA.getCardDef(card.cardId);
    const isSpy = def.abilities.includes("spy");
    const targetSide = isSpy ? otherSide(actingSide) : actingSide;
    const rowKey = def.row === "agile" ? (chosenRow || "close") : def.row;

    card.controller = targetSide;
    state.players[targetSide].rows[rowKey].cards.push(card);

    pushEvent(state, "CARD_PLAYED", {
      side: actingSide,
      targetSide,
      rowKey,
      cardUid: card.uid,
      cardId: card.cardId,
      cardType: "unit",
      hero: !!def.hero,
      isRevive,
      isSpy,
      isAgile: def.row === "agile"
    });

    if (def.hero) {
      pushEvent(state, "ABILITY_TRIGGERED", {
        ability: "hero",
        side: actingSide,
        targetSide,
        rowKey,
        cardUid: card.uid,
        cardId: card.cardId
      });
    }

    if (def.row === "agile") {
      pushEvent(state, "ABILITY_TRIGGERED", {
        ability: "agile",
        side: actingSide,
        targetSide,
        rowKey,
        cardUid: card.uid,
        cardId: card.cardId
      });
    }

    if (isRevive) {
      addLog(
        state,
        "ability",
        `醫護復活！【${sideNameZh(actingSide)}】將「${def.nameZh}」（${def.strength}）復活部署至${isSpy ? "對手" : "我方"}${ROW_NAMES_ZH[rowKey]}！`,
        actingSide
      );
      pushEvent(state, "ABILITY_TRIGGERED", {
        ability: "medic",
        side: actingSide,
        targetSide,
        rowKey,
        revivedUid: card.uid,
        cardId: card.cardId
      });
    } else {
      addLog(
        state,
        "play",
        `【${sideNameZh(actingSide)}】打出「${def.nameZh}」（基礎戰力 ${def.strength}）至${isSpy ? "對手" : "我方"}${ROW_NAMES_ZH[rowKey]}。`,
        actingSide
      );
    }

    // Ability: Spy -> actingSide draws 2 cards
    if (isSpy) {
      const drawnCards = [];
      if (!options._skipHiddenDraws) {
        const d1 = drawOne(state, actingSide, { reason: "spy" });
        const d2 = drawOne(state, actingSide, { reason: "spy" });
        if (d1) drawnCards.push(d1.uid);
        if (d2) drawnCards.push(d2.uid);
      }
      const count = drawnCards.length;
      addLog(
        state,
        "ability",
        `間諜觸發！「${def.nameZh}」潛入對手陣地，【${sideNameZh(actingSide)}】抽了 ${count} 張牌！`,
        actingSide
      );
      pushEvent(state, "ABILITY_TRIGGERED", {
        ability: "spy",
        side: actingSide,
        targetSide,
        rowKey,
        cardUid: card.uid,
        cardId: card.cardId,
        drawnCount: count,
        drawnUids: drawnCards
      });
    }

    // Ability: Tight Bond notification
    if (def.abilities.includes("bond") && def.bondGroup) {
      const bondedCards = state.players[targetSide].rows[rowKey].cards.filter(c => {
        if (c.isDecoy) return false;
        const d = DATA.getCardDef(c.cardId);
        return d && d.bondGroup === def.bondGroup;
      });
      if (bondedCards.length >= 2) {
        addLog(
          state,
          "ability",
          `緊密連結觸發！同列共有 ${bondedCards.length} 張「${def.nameZh}」，戰力 ×${bondedCards.length}！`,
          actingSide
        );
        pushEvent(state, "ABILITY_TRIGGERED", {
          ability: "bond",
          side: actingSide,
          targetSide,
          rowKey,
          bondGroup: def.bondGroup,
          cardUids: bondedCards.map(c => c.uid),
          multiplier: bondedCards.length
        });
      }
    }

    // Ability: Morale Boost notification
    if (def.abilities.includes("morale")) {
      addLog(state, "ability", `士氣提升！「${def.nameZh}」為同列其他非英雄單位 +1 戰力。`, actingSide);
      pushEvent(state, "ABILITY_TRIGGERED", {
        ability: "morale",
        side: actingSide,
        targetSide,
        rowKey,
        cardUid: card.uid
      });
    }

    // Ability: Unit Horn (Dandelion) notification
    if (def.abilities.includes("unit_horn")) {
      addLog(state, "ability", `指揮號角！「${def.nameZh}」使同列其他非英雄單位戰力加倍！`, actingSide);
      pushEvent(state, "ABILITY_TRIGGERED", {
        ability: "horn",
        side: actingSide,
        targetSide,
        rowKey,
        cardUid: card.uid
      });
    }

    // Ability: Berserker / Mardroeme (Ermion) transformation check on deploy
    if (def.abilities.includes("mardroeme") || def.abilities.includes("berserker")) {
      transformBerserkersInRow(state, targetSide, rowKey);
    }

    // Ability: Muster -> pull matching cards from hand AND (unless preview forbids hidden deck peek) deck
    const musterKey = def.musterTarget || def.musterGroup;
    if (def.abilities.includes("muster") && musterKey) {
      const p = state.players[actingSide];
      const pulled = [];
      const matchesMuster = cDef => {
        if (!cDef) return false;
        // Cerys summons Shield Maidens, Shield Maidens don't summon Cerys
        if (cDef.id === 502 && def.id !== 502) return false;
        return cDef.musterTag === musterKey || cDef.musterGroup === musterKey;
      };

      // From hand
      for (let i = p.hand.length - 1; i >= 0; i--) {
        const c = p.hand[i];
        const cDef = DATA.getCardDef(c.cardId);
        if (matchesMuster(cDef)) {
          p.hand.splice(i, 1);
          pulled.push({ card: c, source: "hand" });
        }
      }
      // From deck (skip during UI player-facing preview so hidden deck contents are not leaked!)
      if (!options._skipHiddenDeckMuster) {
        for (let i = p.deck.length - 1; i >= 0; i--) {
          const c = p.deck[i];
          const cDef = DATA.getCardDef(c.cardId);
          if (matchesMuster(cDef)) {
            p.deck.splice(i, 1);
            pulled.push({ card: c, source: "deck" });
          }
        }
      }

      if (pulled.length > 0) {
        const names = [];
        const summonedMeta = [];
        for (const item of pulled) {
          const mCard = item.card;
          const mDef = DATA.getCardDef(mCard.cardId);
          const mRow = mDef.row === "agile" ? "close" : mDef.row;
          mCard.controller = actingSide;
          p.rows[mRow].cards.push(mCard);
          names.push(`「${mDef.nameZh}」`);
          summonedMeta.push({
            cardUid: mCard.uid,
            cardId: mCard.cardId,
            rowKey: mRow,
            source: item.source
          });
        }
        if (pulled.some(item => item.source === "deck") && p.deck.length > 1) {
          p.deck = shuffle(p.deck);
        }
        addLog(
          state,
          "ability",
          `集結觸發！「${def.nameZh}」從牌庫與手牌召出 ${pulled.length} 張夥伴：${names.join("、")}！`,
          actingSide
        );
        pushEvent(state, "ABILITY_TRIGGERED", {
          ability: "muster",
          side: actingSide,
          targetSide: actingSide,
          rowKey,
          sourceUid: card.uid,
          summoned: summonedMeta
        });
      }
    }

    // Ability: Unit Global Scorch (Clan Dimun Pirate — excludes itself!) or Row Scorch
    if (def.abilities.includes("scorch")) {
      const scorchOpts = { excludeUid: card.uid };
      if (options._soloOnlySide) scorchOpts.onlySide = options._soloOnlySide;
      executeGlobalScorch(state, actingSide, scorchOpts);
    } else if (def.abilities.includes("scorch_c")) {
      executeRowScorch(state, actingSide, "close", def.nameZh);
    } else if (def.abilities.includes("scorch_r")) {
      executeRowScorch(state, actingSide, "ranged", def.nameZh);
    } else if (def.abilities.includes("scorch_s")) {
      executeRowScorch(state, actingSide, "siege", def.nameZh);
    }

    // Ability: Medic (note: Emhyr Invader of the North forces random revive for both players)
    if (def.abilities.includes("medic")) {
      const candidates = getRevivableUnits(state, actingSide);
      if (candidates.length > 0) {
        if (isAnyPassiveLeaderActive(state, "emhyr_invader")) {
          const pick = candidates[Math.floor(rng() * candidates.length)];
          const gIdx = state.players[actingSide].grave.findIndex(c => c.uid === pick.uid);
          if (gIdx !== -1) state.players[actingSide].grave.splice(gIdx, 1);
          const pickDef = DATA.getCardDef(pick.cardId);
          const agileRow = pickDef.row === "agile" ? (isRowWeathered(state, "close") && !isRowWeathered(state, "ranged") ? "ranged" : "close") : pickDef.row;
          addLog(state, "leader", `領袖被動【恩希爾・北方入侵者】：醫護改為隨機復活「${pickDef.nameZh}」！`, actingSide);
          return deployUnitToBoard(state, actingSide, pick, agileRow, options, true);
        } else if (actingSide === "player" && !options._autoResolveMedic) {
          state.pendingAction = {
            type: "medic",
            side: "player",
            sourceCard: card,
            candidates
          };
          return true;
        } else {
          // AI or auto-resolved medic (e.g. Skellige Round 3 revive) selects target on actingSide
          const pick =
            typeof options.aiPickMedic === "function"
              ? options.aiPickMedic(state, candidates)
              : candidates.slice().sort((a, b) => (DATA.getCardDef(b.cardId).strength || 0) - (DATA.getCardDef(a.cardId).strength || 0))[0];
          if (pick) {
            const gIdx = state.players[actingSide].grave.findIndex(c => c.uid === pick.uid);
            if (gIdx !== -1) state.players[actingSide].grave.splice(gIdx, 1);
            const pickDef = DATA.getCardDef(pick.cardId);
            let destRow = pickDef.row;
            if (pickDef.row === "agile") {
              destRow = typeof options.aiPickAgileRow === "function"
                ? options.aiPickAgileRow(state, pick)
                : (isRowWeathered(state, "close") && !isRowWeathered(state, "ranged") ? "ranged" : "close");
            }
            deployUnitToBoard(state, actingSide, pick, destRow, options, true);
          }
        }
      }
    }

    return false;
  }

  // Complete a pending human choice (medic revive, agile row for revived card, or Emhyr relentless)
  function resolvePendingAction(state, payload) {
    const pa = state.pendingAction;
    if (!pa) return { ok: false };

    const beforeSnap = !state._isSimulation ? snapshotScores(state) : null;

    if (pa.type === "medic") {
      const p = state.players[pa.side];
      const gIdx = p.grave.findIndex(c => c.uid === payload.uid);
      if (gIdx === -1) return { ok: false };
      const [chosen] = p.grave.splice(gIdx, 1);
      const def = DATA.getCardDef(chosen.cardId);
      state.pendingAction = null;

      if (def.row === "agile") {
        state.pendingAction = {
          type: "agile_revive",
          side: pa.side,
          card: chosen
        };
        return { ok: true, pending: true };
      }

      const chained = deployUnitToBoard(state, pa.side, chosen, def.row, {}, true);
      emitScoreDiffIfChanged(state, beforeSnap);
      if (!chained) {
        endTurn(state, pa.side);
      }
      return { ok: true, pending: chained };
    }

    if (pa.type === "agile_revive") {
      const rk = payload.rowKey === "ranged" ? "ranged" : "close";
      const card = pa.card;
      const side = pa.side;
      state.pendingAction = null;
      const chained = deployUnitToBoard(state, side, card, rk, {}, true);
      emitScoreDiffIfChanged(state, beforeSnap);
      if (!chained) {
        endTurn(state, side);
      }
      return { ok: true, pending: chained };
    }

    if (pa.type === "emhyr") {
      const opp = otherSide(pa.side);
      const oppGrave = state.players[opp].grave;
      const gIdx = oppGrave.findIndex(c => c.uid === payload.uid);
      if (gIdx === -1) return { ok: false };
      const [stolen] = oppGrave.splice(gIdx, 1);
      stolen.controller = pa.side;
      state.players[pa.side].hand.push(stolen);
      const sDef = DATA.getCardDef(stolen.cardId);
      addLog(
        state,
        "leader",
        `【${sideNameZh(pa.side)}】發動領袖「恩希爾・無情者」，從對手墓地掠奪「${sDef.nameZh}」加入手牌！`,
        pa.side
      );
      pushEvent(state, "CARD_DRAWN", {
        side: pa.side,
        cardUid: stolen.uid,
        cardId: stolen.cardId,
        reason: "emhyr"
      });
      state.pendingAction = null;
      endTurn(state, pa.side);
      return { ok: true, pending: false };
    }

    if (pa.type === "eredin_weather") {
      const p = state.players[pa.side];
      const idx = p.deck.findIndex(c => c.uid === payload.uid);
      if (idx === -1) return { ok: false };
      const [wCard] = p.deck.splice(idx, 1);
      if (p.deck.length > 1) p.deck = shuffle(p.deck);
      state.pendingAction = null;
      applyWeatherCardFromLeader(state, pa.side, wCard, "艾瑞汀・狂獵之王");
      emitScoreDiffIfChanged(state, beforeSnap);
      endTurn(state, pa.side);
      return { ok: true, pending: false };
    }

    if (pa.type === "eredin_bringer") {
      const p = state.players[pa.side];
      const gIdx = p.grave.findIndex(c => c.uid === payload.uid);
      if (gIdx === -1) return { ok: false };
      const [restored] = p.grave.splice(gIdx, 1);
      restored.controller = pa.side;
      p.hand.push(restored);
      const rDef = DATA.getCardDef(restored.cardId);
      addLog(state, "leader", `【${sideNameZh(pa.side)}】發動領袖「艾瑞汀・死亡使者」，從墓地收回「${rDef.nameZh}」至手牌！`, pa.side);
      pushEvent(state, "CARD_DRAWN", { side: pa.side, cardUid: restored.uid, cardId: restored.cardId, reason: "eredin_bringer" });
      state.pendingAction = null;
      endTurn(state, pa.side);
      return { ok: true, pending: false };
    }

    if (pa.type === "eredin_destroyer_discard") {
      const p = state.players[pa.side];
      const idx = p.hand.findIndex(c => c.uid === payload.uid);
      if (idx === -1) return { ok: false };
      const [disc] = p.hand.splice(idx, 1);
      p.grave.push(disc);
      const left = (pa.remainingDiscards || 1) - 1;
      if (left > 0 && p.hand.length > 0) {
        state.pendingAction = {
          type: "eredin_destroyer_discard",
          side: pa.side,
          remainingDiscards: left,
          candidates: p.hand.slice()
        };
        return { ok: true, pending: true };
      }
      if (p.deck.length > 0) {
        state.pendingAction = {
          type: "eredin_destroyer_pick",
          side: pa.side,
          candidates: p.deck.slice()
        };
        return { ok: true, pending: true };
      }
      state.pendingAction = null;
      endTurn(state, pa.side);
      return { ok: true, pending: false };
    }

    if (pa.type === "eredin_destroyer_pick") {
      const p = state.players[pa.side];
      const idx = p.deck.findIndex(c => c.uid === payload.uid);
      if (idx === -1) return { ok: false };
      const [picked] = p.deck.splice(idx, 1);
      if (p.deck.length > 1) p.deck = shuffle(p.deck);
      picked.controller = pa.side;
      p.hand.push(picked);
      const pDef = DATA.getCardDef(picked.cardId);
      addLog(state, "leader", `【${sideNameZh(pa.side)}】透過「艾瑞汀・世界毀滅者」從牌庫精選「${pDef.nameZh}」加入手牌！`, pa.side);
      pushEvent(state, "CARD_DRAWN", { side: pa.side, cardUid: picked.uid, cardId: picked.cardId, reason: "eredin_destroyer" });
      state.pendingAction = null;
      endTurn(state, pa.side);
      return { ok: true, pending: false };
    }

    if (pa.type === "arnjolf_pick") {
      const p = state.players[pa.side];
      const idx = p.deck.findIndex(c => c.uid === payload.uid);
      if (idx === -1) return { ok: false };
      const [picked] = p.deck.splice(idx, 1);
      if (p.deck.length > 1) p.deck = shuffle(p.deck);
      const pDef = DATA.getCardDef(picked.cardId);
      const destRow = pDef.row === "agile" ? "close" : pDef.row;
      state.pendingAction = null;
      addLog(state, "leader", `【${sideNameZh(pa.side)}】透過「阿尼約夫・弒父者」從牌庫召出緊密連結同袍「${pDef.nameZh}」並重洗牌庫！`, pa.side);
      const chained = deployUnitToBoard(state, pa.side, picked, destRow, {}, false);
      emitScoreDiffIfChanged(state, beforeSnap);
      if (!chained) endTurn(state, pa.side);
      return { ok: true, pending: chained };
    }

    if (pa.type === "harald_row") {
      const p = state.players[pa.side];
      const rk = payload.rowKey;
      const validRows = getValidMardroemeRows(state, pa.side);
      if (!validRows.includes(rk)) return { ok: false };
      const mIdx = p.deck.findIndex(c => {
        const d = DATA.getCardDef(c.cardId);
        return d && d.type === "special" && d.abilities && d.abilities.includes("mardroeme");
      });
      if (mIdx === -1) {
        state.pendingAction = null;
        endTurn(state, pa.side);
        return { ok: false };
      }
      const [mCard] = p.deck.splice(mIdx, 1);
      if (p.deck.length > 1) p.deck = shuffle(p.deck);
      state.pendingAction = null;
      deployMardroemeFromLeader(state, pa.side, mCard, rk, "殘廢者哈拉德・安・奎特");
      emitScoreDiffIfChanged(state, beforeSnap);
      endTurn(state, pa.side);
      return { ok: true, pending: false };
    }

    if (pa.type === "solo_emhyr_discard" && window.GwentSolo && typeof window.GwentSolo.resolveSoloPendingAction === "function") {
      return window.GwentSolo.resolveSoloPendingAction(state, payload);
    }

    return { ok: false };
  }

  // ---- Leader Activation ----
  function activateLeader(state, side, options = {}) {
    if (state.phase !== "playing" || state.activeSide !== side) {
      return { ok: false, reason: "目前非你的回合" };
    }
    const check = canUseLeader(state, side);
    if (!check.ok) return check;

    const beforeSnap = !state._isSimulation ? snapshotScores(state) : null;
    const p = state.players[side];
    const leaderDef = DATA.getCardDef(p.leaderId);
    const ab = leaderDef.abilities[0];
    p.leaderUsed = true;

    if (side === "ai" && !state._isSimulation) {
      state.lastAiAction = {
        type: "leader",
        cardId: p.leaderId,
        round: state.round
      };
    }

    pushEvent(state, "LEADER_ACTIVATED", {
      side,
      factionId: p.factionId,
      leaderId: p.leaderId,
      ability: ab
    });

    if (ab === "foltest_siegemaster") {
      p.rows.siege.leaderHorn = true;
      addLog(
        state,
        "leader",
        `【${sideNameZh(side)}】發動領袖「${leaderDef.nameZh}」，我方攻城列所有非英雄單位戰力加倍！`,
        side
      );
      pushEvent(state, "ABILITY_TRIGGERED", {
        ability: "horn",
        side,
        targetSide: side,
        rowKey: "siege",
        fromLeader: true
      });
      emitScoreDiffIfChanged(state, beforeSnap);
      endTurn(state, side);
      return { ok: true, pending: false };
    }

    if (ab === "eredin_commander") {
      p.rows.close.leaderHorn = true;
      addLog(
        state,
        "leader",
        `【${sideNameZh(side)}】發動領袖「${leaderDef.nameZh}」，我方近戰列所有非英雄單位戰力加倍！`,
        side
      );
      pushEvent(state, "ABILITY_TRIGGERED", {
        ability: "horn",
        side,
        targetSide: side,
        rowKey: "close",
        fromLeader: true
      });
      emitScoreDiffIfChanged(state, beforeSnap);
      endTurn(state, side);
      return { ok: true, pending: false };
    }

    if (ab === "francesca_hope") {
      const { gain, moves } = computeFrancescaMoves(state, side);
      for (const m of moves) {
        const fromArr = p.rows[m.from].cards;
        const idx = fromArr.findIndex(c => c.uid === m.card.uid);
        if (idx !== -1) {
          fromArr.splice(idx, 1);
          p.rows[m.to].cards.push(m.card);
        }
      }
      addLog(
        state,
        "leader",
        `【${sideNameZh(side)}】發動領袖「${leaderDef.nameZh}」，移動了 ${moves.length} 張敏捷單位，總戰力 +${gain}！`,
        side
      );
      pushEvent(state, "ABILITY_TRIGGERED", {
        ability: "agile",
        side,
        targetSide: side,
        moves: moves.map(m => ({ cardUid: m.card.uid, from: m.from, to: m.to })),
        gain
      });
      emitScoreDiffIfChanged(state, beforeSnap);
      endTurn(state, side);
      return { ok: true, pending: false };
    }

    if (ab === "emhyr_relentless") {
      const opp = otherSide(side);
      const candidates = getRevivableUnits(state, opp);
      if (side === "player") {
        state.pendingAction = {
          type: "emhyr",
          side: "player",
          candidates
        };
        return { ok: true, pending: true };
      } else {
        const pick =
          typeof options.aiPickEmhyr === "function"
            ? options.aiPickEmhyr(state, candidates)
            : candidates[0];
        if (pick) {
          const oppGrave = state.players[opp].grave;
          const idx = oppGrave.findIndex(c => c.uid === pick.uid);
          if (idx !== -1) oppGrave.splice(idx, 1);
          pick.controller = side;
          p.hand.push(pick);
          const sDef = DATA.getCardDef(pick.cardId);
          addLog(
            state,
            "leader",
            `【${sideNameZh(side)}】發動領袖「${leaderDef.nameZh}」，從對手墓地掠奪「${sDef.nameZh}」加入手牌！`,
            side
          );
          pushEvent(state, "CARD_DRAWN", {
            side,
            cardUid: pick.uid,
            cardId: pick.cardId,
            reason: "emhyr"
          });
        }
        endTurn(state, side);
        return { ok: true, pending: false };
      }
    }

    // ---- Additional v3.0 Active Leaders ----
    if (ab === "foltest_king" || ab === "emhyr_majesty" || ab === "francesca_pureblood") {
      const wantType = ab === "foltest_king" ? "fog" : (ab === "emhyr_majesty" ? "rain" : "frost");
      const idx = p.deck.findIndex(c => { const d = DATA.getCardDef(c.cardId); return d && d.weatherType === wantType; });
      if (idx !== -1) {
        const [wCard] = p.deck.splice(idx, 1);
        if (p.deck.length > 1) p.deck = shuffle(p.deck);
        applyWeatherCardFromLeader(state, side, wCard, leaderDef.nameZh);
      }
      emitScoreDiffIfChanged(state, beforeSnap);
      endTurn(state, side);
      return { ok: true, pending: false };
    }

    if (ab === "foltest_lord") {
      const cleared = [];
      for (const wt of WEATHER_TYPES) {
        if (state.weather[wt]) {
          const wc = state.weather[wt];
          state.players[wc.controller].grave.push(wc);
          state.weather[wt] = null;
          cleared.push(WEATHER_NAMES_ZH[wt]);
        }
      }
      addLog(state, "leader", `【${sideNameZh(side)}】發動領袖「${leaderDef.nameZh}」，清除所有惡劣天氣${cleared.length ? `（${cleared.join("、")}）` : ""}！`, side);
      pushEvent(state, "WEATHER_CHANGED", { side, action: "clear", weatherType: "clear", activeWeather: { frost: false, fog: false, rain: false, storm: false } });
      emitScoreDiffIfChanged(state, beforeSnap);
      endTurn(state, side);
      return { ok: true, pending: false };
    }

    if (ab === "foltest_steelforged" || ab === "foltest_medell" || ab === "francesca_queen") {
      const rk = ab === "foltest_steelforged" ? "siege" : (ab === "foltest_medell" ? "ranged" : "close");
      addLog(state, "leader", `【${sideNameZh(side)}】發動領袖「${leaderDef.nameZh}」，對對手${ROW_NAMES_ZH[rk]}施放戰列灼燒！`, side);
      executeRowScorch(state, side, rk, leaderDef.nameZh);
      emitScoreDiffIfChanged(state, beforeSnap);
      endTurn(state, side);
      return { ok: true, pending: false };
    }

    if (ab === "francesca_beautiful") {
      p.rows.ranged.leaderHorn = true;
      addLog(state, "leader", `【${sideNameZh(side)}】發動領袖「${leaderDef.nameZh}」，我方遠程列所有非英雄單位戰力加倍！`, side);
      pushEvent(state, "ABILITY_TRIGGERED", { ability: "horn", side, targetSide: side, rowKey: "ranged", fromLeader: true });
      emitScoreDiffIfChanged(state, beforeSnap);
      endTurn(state, side);
      return { ok: true, pending: false };
    }

    if (ab === "emhyr_emperor") {
      const oppHand = state.players[otherSide(side)].hand.slice();
      const shuffled = shuffle(oppHand);
      const peeked = shuffled.slice(0, 3);
      if (side === "player" && !state._isSimulation) {
        state.lastPeekedCards = peeked.map(c => c.cardId);
      }
      const names = peeked.map(c => `「${DATA.getCardDef(c.cardId).nameZh}」`).join("、");
      addLog(state, "leader", side === "player"
        ? `【你】發動領袖「${leaderDef.nameZh}」，窺視了對手 3 張手牌：${names || "無"}。`
        : `【AI】發動領袖「${leaderDef.nameZh}」，窺視了你的 3 張手牌。`, side);
      endTurn(state, side);
      return { ok: true, pending: false };
    }

    if (ab === "eredin_king") {
      const weatherCards = p.deck.filter(c => { const d = DATA.getCardDef(c.cardId); return d && d.type === "weather"; });
      if (side === "player" && weatherCards.length > 0 && !options.weatherCardUid && !options._autoResolve) {
        state.pendingAction = { type: "eredin_weather", side: "player", candidates: weatherCards };
        return { ok: true, pending: true };
      }
      const chosen = (options.weatherCardUid && weatherCards.find(c => c.uid === options.weatherCardUid)) || weatherCards[0];
      if (chosen) {
        const idx = p.deck.findIndex(c => c.uid === chosen.uid);
        if (idx !== -1) p.deck.splice(idx, 1);
        if (p.deck.length > 1) p.deck = shuffle(p.deck);
        applyWeatherCardFromLeader(state, side, chosen, leaderDef.nameZh);
      }
      emitScoreDiffIfChanged(state, beforeSnap);
      endTurn(state, side);
      return { ok: true, pending: false };
    }

    if (ab === "eredin_bringer") {
      const ownUnits = getRevivableUnits(state, side);
      if (side === "player" && ownUnits.length > 0 && !options.restoreUid && !options._autoResolve) {
        state.pendingAction = { type: "eredin_bringer", side: "player", candidates: ownUnits };
        return { ok: true, pending: true };
      }
      const pick = (options.restoreUid && ownUnits.find(c => c.uid === options.restoreUid))
        || ownUnits.slice().sort((a, b) => (DATA.getCardDef(b.cardId).strength || 0) - (DATA.getCardDef(a.cardId).strength || 0))[0];
      if (pick) {
        const gIdx = p.grave.findIndex(c => c.uid === pick.uid);
        if (gIdx !== -1) p.grave.splice(gIdx, 1);
        pick.controller = side;
        p.hand.push(pick);
        addLog(state, "leader", `【${sideNameZh(side)}】發動領袖「${leaderDef.nameZh}」，從墓地收回「${DATA.getCardDef(pick.cardId).nameZh}」至手牌！`, side);
      }
      endTurn(state, side);
      return { ok: true, pending: false };
    }

    if (ab === "eredin_destroyer") {
      if (side === "player" && !options._autoResolve) {
        state.pendingAction = {
          type: "eredin_destroyer_discard",
          side: "player",
          remainingDiscards: 2,
          candidates: p.hand.slice()
        };
        return { ok: true, pending: true };
      }
      // AI / auto-resolve: discard 2 lowest-value cards, pick highest-strength card from deck
      const sortedHand = p.hand.slice().sort((a, b) => (DATA.getCardDef(a.cardId).strength || 0) - (DATA.getCardDef(b.cardId).strength || 0));
      for (let i = 0; i < 2 && sortedHand.length > 0; i++) {
        const dCard = sortedHand.shift();
        const idx = p.hand.findIndex(c => c.uid === dCard.uid);
        if (idx !== -1) {
          p.hand.splice(idx, 1);
          p.grave.push(dCard);
        }
      }
      if (p.deck.length > 0) {
        const bestDeck = p.deck.slice().sort((a, b) => (DATA.getCardDef(b.cardId).strength || 0) - (DATA.getCardDef(a.cardId).strength || 0))[0];
        const dIdx = p.deck.findIndex(c => c.uid === bestDeck.uid);
        if (dIdx !== -1) {
          const [picked] = p.deck.splice(dIdx, 1);
          if (p.deck.length > 1) p.deck = shuffle(p.deck);
          picked.controller = side;
          p.hand.push(picked);
        }
      }
      addLog(state, "leader", `【${sideNameZh(side)}】發動領袖「${leaderDef.nameZh}」，棄掉 2 張手牌並從牌庫精選 1 張牌！`, side);
      endTurn(state, side);
      return { ok: true, pending: false };
    }

    if (ab === "skellige_crach") {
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
          ps.deck = shuffle(ps.deck.concat(toShuffle));
          if (s === "player") movedP = toShuffle.length;
          else movedA = toShuffle.length;
        }
      }
      addLog(state, "leader", `【${sideNameZh(side)}】發動領袖「${leaderDef.nameZh}」，將雙方墓地卡牌洗回各自牌庫（你 +${movedP}、AI +${movedA}）！`, side);
      pushEvent(state, "ABILITY_TRIGGERED", { ability: "skellige_crach", side, movedPlayer: movedP, movedAi: movedA });
      endTurn(state, side);
      return { ok: true, pending: false };
    }

    if (ab === "skellige_arnjolf") {
      const cands = getArnjolfCandidates(state, side);
      if (side === "player" && cands.length > 1 && !options.arnjolfUid && !options._autoResolve) {
        state.pendingAction = { type: "arnjolf_pick", side: "player", candidates: cands };
        return { ok: true, pending: true };
      }
      let chosen = null;
      if (options.arnjolfUid) {
        chosen = cands.find(c => c.uid === options.arnjolfUid) || cands[0];
      } else if (cands.length > 0) {
        // Pick candidate giving highest immediate Tight Bond strength increase
        chosen = cands.slice().sort((a, b) => {
          const da = DATA.getCardDef(a.cardId);
          const db = DATA.getCardDef(b.cardId);
          return (db ? db.strength : 0) - (da ? da.strength : 0);
        })[0];
      }
      if (chosen) {
        const dIdx = p.deck.findIndex(c => c.uid === chosen.uid);
        if (dIdx !== -1) p.deck.splice(dIdx, 1);
        if (p.deck.length > 1) p.deck = shuffle(p.deck);
        const cDef = DATA.getCardDef(chosen.cardId);
        const destRow = cDef.row === "agile" ? "close" : cDef.row;
        addLog(state, "leader", `【${sideNameZh(side)}】發動領袖「${leaderDef.nameZh}」，從牌庫召出緊密連結同袍「${cDef.nameZh}」並重洗牌庫！`, side);
        const chained = deployUnitToBoard(state, side, chosen, destRow, options, false);
        emitScoreDiffIfChanged(state, beforeSnap);
        if (!chained) endTurn(state, side);
        return { ok: true, pending: chained };
      }
      endTurn(state, side);
      return { ok: true, pending: false };
    }

    if (ab === "skellige_harald") {
      const validRows = getValidMardroemeRows(state, side);
      if (side === "player" && !options.targetRow && !options._autoResolve) {
        state.pendingAction = { type: "harald_row", side: "player", validRows };
        return { ok: true, pending: true };
      }
      let targetRow = options.targetRow && validRows.includes(options.targetRow) ? options.targetRow : null;
      if (!targetRow && validRows.length > 0) {
        // Pick row with most berserkers on board, prioritizing close/ranged
        let bestRow = validRows[0];
        let bestScore = -1;
        for (const rk of validRows) {
          const bCnt = p.rows[rk].cards.filter(c => {
            const d = DATA.getCardDef(c.cardId);
            return d && d.abilities && d.abilities.includes("berserker");
          }).length;
          const sc = bCnt * 10 + (rk === "ranged" ? 2 : rk === "close" ? 1 : 0);
          if (sc > bestScore) {
            bestScore = sc;
            bestRow = rk;
          }
        }
        targetRow = bestRow;
      }
      const mIdx = p.deck.findIndex(c => {
        const d = DATA.getCardDef(c.cardId);
        return d && d.type === "special" && d.abilities && d.abilities.includes("mardroeme");
      });
      if (mIdx !== -1 && targetRow) {
        const [mCard] = p.deck.splice(mIdx, 1);
        if (p.deck.length > 1) p.deck = shuffle(p.deck);
        deployMardroemeFromLeader(state, side, mCard, targetRow, leaderDef.nameZh);
      }
      emitScoreDiffIfChanged(state, beforeSnap);
      endTurn(state, side);
      return { ok: true, pending: false };
    }

    if (ab === "skellige_eist") {
      const sIdx = p.deck.findIndex(c => {
        const d = DATA.getCardDef(c.cardId);
        return d && d.weatherType === "storm";
      });
      if (sIdx !== -1) {
        const [wCard] = p.deck.splice(sIdx, 1);
        if (p.deck.length > 1) p.deck = shuffle(p.deck);
        applyWeatherCardFromLeader(state, side, wCard, leaderDef.nameZh);
      }
      emitScoreDiffIfChanged(state, beforeSnap);
      endTurn(state, side);
      return { ok: true, pending: false };
    }

    return { ok: false };
  }

  function deployMardroemeFromLeader(state, side, mCard, rk, leaderNameZh) {
    const p = state.players[side];
    mCard.controller = side;
    p.rows[rk].mardroemeCard = mCard;
    addLog(state, "leader", `【${sideNameZh(side)}】發動領袖「${leaderNameZh}」，從牌庫將「特殊蘑菇」直接部署於${ROW_NAMES_ZH[rk]}！`, side);
    pushEvent(state, "CARD_PLAYED", {
      side,
      targetSide: side,
      rowKey: rk,
      cardUid: mCard.uid,
      cardId: mCard.cardId,
      cardType: "special",
      hero: false
    });
    pushEvent(state, "ABILITY_TRIGGERED", {
      ability: "mardroeme",
      side,
      targetSide: side,
      rowKey: rk,
      fromLeader: true
    });
    transformBerserkersInRow(state, side, rk);
  }

  function applyWeatherCardFromLeader(state, side, wCard, leaderNameZh) {
    const def = DATA.getCardDef(wCard.cardId);
    if (!def) return;
    if (def.weatherType === "clear") {
      for (const wt of WEATHER_TYPES) {
        if (state.weather[wt]) {
          const wc = state.weather[wt];
          state.players[wc.controller].grave.push(wc);
          state.weather[wt] = null;
        }
      }
      state.players[side].grave.push(wCard);
    } else {
      const wt = def.weatherType;
      if (state.weather[wt]) {
        const prev = state.weather[wt];
        state.players[prev.controller].grave.push(prev);
      }
      wCard.controller = side;
      state.weather[wt] = wCard;
    }
    addLog(state, "leader", `【${sideNameZh(side)}】發動領袖「${leaderNameZh}」，直接從牌庫打出「${def.nameZh}」！`, side);
    pushEvent(state, "WEATHER_CHANGED", {
      side,
      action: def.weatherType === "clear" ? "clear" : "apply",
      weatherType: def.weatherType,
      activeWeather: {
        frost: !!state.weather.frost,
        fog: !!state.weather.fog,
        rain: !!state.weather.rain,
        storm: !!state.weather.storm
      }
    });
  }

  // ---- Pass & Turn Transitions ----
  function passTurn(state, side, isAuto = false) {
    if (state.phase !== "playing") return { ok: false };
    const p = state.players[side];
    if (p.passed) return { ok: false };

    p.passed = true;
    state.lastPassedSide = side;

    if (side === "ai" && !state._isSimulation) {
      state.lastAiAction = {
        type: "pass",
        round: state.round,
        isAuto
      };
    }

    addLog(
      state,
      "pass",
      isAuto
        ? `【${sideNameZh(side)}】已無可出的牌，系統自動結束出牌（Pass）。`
        : `【${sideNameZh(side)}】選擇結束出牌（Pass）。`,
      side
    );

    pushEvent(state, "TURN_PASSED", {
      side,
      isAuto,
      round: state.round
    });

    if (state.playMode === "solo" && state.solo) {
      if (side === "player" && !state.players.ai.passed) {
        state.solo.finalTurnPending = true;
        if (state.players.ai.deck.length === 0) {
          state.players.ai.passed = true;
          addLog(state, "pass", "【單人對手】牌庫已空，無最終回合可翻牌，進入本局結算。", "ai");
          if (window.GwentSolo && typeof window.GwentSolo.resolveSoloRoundEnd === "function") {
            window.GwentSolo.resolveSoloRoundEnd(state);
          } else {
            resolveRoundEnd(state);
          }
        } else {
          state.activeSide = "ai";
          state.solo.phaseLabel = "對手最終回合";
        }
        return { ok: true };
      }
      if (state.players.player.passed && state.players.ai.passed) {
        if (window.GwentSolo && typeof window.GwentSolo.resolveSoloRoundEnd === "function") {
          window.GwentSolo.resolveSoloRoundEnd(state);
        } else {
          resolveRoundEnd(state);
        }
        return { ok: true };
      }
      const next = otherSide(side);
      state.activeSide = next;
      checkAutoPass(state, next);
      return { ok: true };
    }

    if (state.players.player.passed && state.players.ai.passed) {
      resolveRoundEnd(state);
    } else {
      const next = otherSide(side);
      state.activeSide = next;
      checkAutoPass(state, next);
    }
    return { ok: true };
  }

  function endTurn(state, actingSide) {
    if (state.playMode === "solo" && window.GwentSolo && typeof window.GwentSolo.repositionOpponentAgiles === "function") {
      window.GwentSolo.repositionOpponentAgiles(state);
    }
    const opp = otherSide(actingSide);
    if (!state.players[opp].passed) {
      state.activeSide = opp;
      checkAutoPass(state, opp);
    } else {
      state.activeSide = actingSide;
      checkAutoPass(state, actingSide);
    }
  }

  function checkAutoPass(state, side) {
    if (state.phase !== "playing") return;
    const p = state.players[side];
    if (p.passed) return;
    if (state.playMode === "solo" && side === "ai") {
      if (p.deck.length === 0) {
        passTurn(state, "ai", true);
      }
      return;
    }
    if (p.hand.length === 0 && !canUseLeader(state, side).ok) {
      passTurn(state, side, true);
    }
  }

  // ---- Round Resolution & Next Round Setup ----
  function resolveRoundEnd(state) {
    const pScore = getTotalScore(state, "player");
    const aScore = getTotalScore(state, "ai");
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
      // Tie! Check Nilfgaard perk
      if (pFac === "nilfgaard" && aFac !== "nilfgaard") {
        roundWinner = "player";
        nilfgaardTieWin = "player";
        note = "（尼弗迦德陣營特性：平局判我方獲勝！）";
      } else if (aFac === "nilfgaard" && pFac !== "nilfgaard") {
        roundWinner = "ai";
        nilfgaardTieWin = "ai";
        note = "（尼弗迦德陣營特性：平局判 AI 獲勝！）";
      } else {
        roundWinner = "draw";
      }
    }

    if (roundWinner === "player") {
      state.players.ai.gems -= 1;
    } else if (roundWinner === "ai") {
      state.players.player.gems -= 1;
    } else {
      state.players.player.gems -= 1;
      state.players.ai.gems -= 1;
    }

    const pGemsAfter = state.players.player.gems;
    const aGemsAfter = state.players.ai.gems;

    // Preview upcoming faction effects for clear round-end presentation (without mutating yet!)
    const factionEffects = [];
    if (nilfgaardTieWin) {
      factionEffects.push({
        factionId: "nilfgaard",
        side: nilfgaardTieWin,
        text: nilfgaardTieWin === "player"
          ? "尼弗迦德「平局制勝」：雙方戰力相同，判你贏得本局！"
          : "尼弗迦德「平局制勝」：雙方戰力相同，判 AI 贏得本局！"
      });
    }
    if (pGemsAfter > 0 && aGemsAfter > 0) {
      if (roundWinner === "player" && pFac === "realms" && state.players.player.deck.length > 0) {
        factionEffects.push({
          factionId: "realms",
          side: "player",
          text: "北方領域「勝局補牌」：進入下一局時，你將額外抽 1 張牌。"
        });
      } else if (roundWinner === "ai" && aFac === "realms" && state.players.ai.deck.length > 0) {
        factionEffects.push({
          factionId: "realms",
          side: "ai",
          text: "北方領域「勝局補牌」：進入下一局時，AI 將額外抽 1 張牌。"
        });
      }
      for (const s of ["player", "ai"]) {
        if (state.players[s].factionId === "monsters") {
          const hasEligible = ROW_KEYS.some(rk =>
            state.players[s].rows[rk].cards.some(c => {
              if (c.isDecoy) return false;
              const d = DATA.getCardDef(c.cardId);
              return d && d.type === "unit" && !d.hero;
            })
          );
          if (hasEligible) {
            factionEffects.push({
              factionId: "monsters",
              side: s,
              text: s === "player"
                ? "怪物「殘兵續戰」：清理戰場時將隨機保留 1 張我方非英雄單位進入下一局。"
                : "怪物「殘兵續戰」：清理戰場時將隨機保留 1 張 AI 非英雄單位進入下一局。"
            });
          }
        }
      }
    }

    let nextStarter = state.firstStarter || "player";
    if (roundWinner === "player" || roundWinner === "ai") {
      nextStarter = roundWinner;
    } else if (state.round === 1) {
      // Official 2nd Edition Rulebook p.13: If Round 1 ends in a draw, the player who started R1 restarts R2.
      nextStarter = state.firstStarter || "player";
    } else if (state.lastPassedSide) {
      nextStarter = state.lastPassedSide;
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
      aiHandCount: state.players.ai.hand.length,
      nilfgaardTieWin,
      factionEffects,
      nextStarter,
      note
    };

    const summaryText =
      roundWinner === "player"
        ? `第 ${state.round} 局結束：你以 ${pScore} : ${aScore} 贏得本局！${note}`
        : roundWinner === "ai"
        ? `第 ${state.round} 局結束：AI 以 ${aScore} : ${pScore} 贏得本局！${note}`
        : `第 ${state.round} 局結束：雙方 ${pScore} : ${aScore} 平手，各失一顆寶石！`;
    addLog(state, "round", summaryText);

    pushEvent(state, "ROUND_ENDED", {
      round: state.round,
      winner: roundWinner,
      playerScore: pScore,
      aiScore: aScore,
      playerGemsLost: pGemsBefore - pGemsAfter,
      aiGemsLost: aGemsBefore - aGemsAfter,
      nilfgaardTieWin,
      summary: state.lastRoundSummary
    });

    // Check match end
    if (pGemsAfter <= 0 || aGemsAfter <= 0) {
      state.phase = "match_end";
      if (pGemsAfter > aGemsAfter) state.winner = "player";
      else if (aGemsAfter > pGemsAfter) state.winner = "ai";
      else state.winner = "draw";

      const endMsg =
        state.winner === "player"
          ? "對決結束：你贏得了這場昆特牌勝利！"
          : state.winner === "ai"
          ? "對決結束：AI 對手贏得了這場勝利。"
          : "對決結束：雙方戰成平手！";
      addLog(state, "match", endMsg);
      state.lastBanner = {
        title: state.winner === "player" ? "最終勝利！" : state.winner === "ai" ? "惜敗收場" : "平局收場",
        subtitle: summaryText
      };
      pushEvent(state, "MATCH_ENDED", {
        winner: state.winner,
        playerFaction: pFac,
        aiFaction: aFac,
        roundHistory: state.roundHistory.slice()
      });
      return;
    }

    // Pause in round_end state so UI can show dramatic round banner before clearing into next round
    state.phase = "round_end";
    state.lastBanner = {
      title:
        roundWinner === "player"
          ? `第 ${state.round} 局勝利！`
          : roundWinner === "ai"
          ? `第 ${state.round} 局落敗`
          : `第 ${state.round} 局平手`,
      subtitle: `比分 ${pScore} : ${aScore} ${note}`
    };
  }

  function startNextRound(state) {
    if (state.phase !== "round_end") return;

    const lastRound = state.roundHistory[state.roundHistory.length - 1];
    const roundWinner = lastRound ? lastRound.winner : "draw";
    const factionTriggers = [];

    // 1. Monsters perk: pick 1 random non-hero, non-decoy unit per Monsters player to keep
    const keptUids = { player: null, ai: null };
    for (const side of ["player", "ai"]) {
      const p = state.players[side];
      if (p.factionId === "monsters") {
        const eligible = [];
        for (const rk of ROW_KEYS) {
          for (const c of p.rows[rk].cards) {
            if (c.isDecoy) continue;
            const def = DATA.getCardDef(c.cardId);
            if (def && def.type === "unit" && !def.hero) {
              eligible.push({ rowKey: rk, card: c });
            }
          }
        }
        if (eligible.length > 0) {
          const picked = eligible[Math.floor(rng() * eligible.length)];
          keptUids[side] = picked.card.uid;
          const kDef = DATA.getCardDef(picked.card.cardId);
          addLog(
            state,
            "faction",
            `怪物陣營特性：【${sideNameZh(side)}】保留了${ROW_NAMES_ZH[picked.rowKey]}的「${kDef.nameZh}」進入下一局！`,
            side
          );
          factionTriggers.push({
            factionId: "monsters",
            side,
            cardUid: picked.card.uid,
            cardId: picked.card.cardId,
            rowKey: picked.rowKey,
            text: `怪物特性保留「${kDef.nameZh}」`
          });
          pushEvent(state, "ABILITY_TRIGGERED", {
            ability: "faction_monsters",
            side,
            rowKey: picked.rowKey,
            cardUid: picked.card.uid,
            cardId: picked.card.cardId
          });
        }
      }
    }

    // 2. Clear weather (including Skellige Storm)
    const hadWeather = WEATHER_TYPES.some(wt => !!state.weather[wt]);
    for (const wt of WEATHER_TYPES) {
      if (state.weather[wt]) {
        const wc = state.weather[wt];
        state.players[wc.controller].grave.push(wc);
        state.weather[wt] = null;
      }
    }
    if (hadWeather) {
      pushEvent(state, "WEATHER_CHANGED", {
        action: "round_clear",
        weatherType: "clear",
        activeWeather: { frost: false, fog: false, rain: false, storm: false }
      });
    }

    // 3. Clear board rows (keeping Monsters' selected unit)
    for (const side of ["player", "ai"]) {
      const p = state.players[side];
      for (const rk of ROW_KEYS) {
        const row = p.rows[rk];
        if (row.hornCard) {
          p.grave.push(row.hornCard);
          row.hornCard = null;
        }
        if (row.mardroemeCard) {
          p.grave.push(row.mardroemeCard);
          row.mardroemeCard = null;
        }
        row.leaderHorn = false;

        const remaining = [];
        for (const c of row.cards) {
          if (c.uid === keptUids[side]) {
            remaining.push(c);
          } else {
            const def = DATA.getCardDef(c.cardId);
            if (def && (!def.isToken || def.isTransformed)) {
              p.grave.push(c);
            }
            if (def && !c.isDecoy && def.abilities.includes("avenger") && !c._avengerTriggered) {
              c._avengerTriggered = true;
              queuePendingAvenger(p, def.avengerTarget || 21, def.nameZh);
            }
          }
        }
        row.cards = remaining;
      }
      p.passed = false;
    }

    // 4. Northern Realms perk: winner draws 1 card
    if (roundWinner === "player" && state.players.player.factionId === "realms") {
      const drawn = drawOne(state, "player", { reason: "faction_realms" });
      if (drawn) {
        addLog(state, "faction", `北方領域陣營特性：你贏得上局，額外抽 1 張牌！`, "player");
        factionTriggers.push({ factionId: "realms", side: "player", text: "北方領域勝局抽 1 張牌" });
        pushEvent(state, "ABILITY_TRIGGERED", {
          ability: "faction_realms",
          side: "player",
          cardUid: drawn.uid
        });
      }
    } else if (roundWinner === "ai" && state.players.ai.factionId === "realms") {
      const drawn = drawOne(state, "ai", { reason: "faction_realms" });
      if (drawn) {
        addLog(state, "faction", `北方領域陣營特性：AI 贏得上局，額外抽 1 張牌！`, "ai");
        factionTriggers.push({ factionId: "realms", side: "ai", text: "AI 北方領域勝局抽 1 張牌" });
        pushEvent(state, "ABILITY_TRIGGERED", {
          ability: "faction_realms",
          side: "ai",
          cardUid: drawn.uid
        });
      }
    }

    // 5. Spawn queued Avengers (Cow -> Bovine Defense Force, Kambi -> Hemdall)
    for (const side of ["player", "ai"]) {
      const p = state.players[side];
      if (Array.isArray(p.pendingAvengers)) {
        while (p.pendingAvengers.length > 0) {
          const item = p.pendingAvengers.shift();
          spawnAvengerUnit(state, side, item.targetCardId || 21, item.sourceNameZh || "復仇者");
        }
      } else if (typeof p.pendingAvengers === "number" && p.pendingAvengers > 0) {
        while (p.pendingAvengers > 0) {
          p.pendingAvengers -= 1;
          spawnBovineDefenseForce(state, side);
        }
        p.pendingAvengers = [];
      }
    }

    // 6. Advance round & trigger Skellige Round 3 Faction Perk
    state.round += 1;
    if (state.round === 3) {
      for (const side of ["player", "ai"]) {
        const p = state.players[side];
        if (p.factionId !== "skellige") continue;
        const revivedNames = [];
        for (let k = 0; k < 2; k++) {
          const pool = getRevivableUnits(state, side);
          if (pool.length === 0) break;
          const pickIdx = Math.floor(rng() * pool.length);
          const picked = pool[pickIdx];
          const gIdx = p.grave.findIndex(c => c.uid === picked.uid);
          if (gIdx === -1) continue;
          p.grave.splice(gIdx, 1);
          const pDef = DATA.getCardDef(picked.cardId);
          const destRow = pDef.row === "agile" ? "close" : pDef.row;
          deployUnitToBoard(state, side, picked, destRow, { _autoResolveMedic: true }, true);
          revivedNames.push(`「${pDef.nameZh}」`);
        }
        if (revivedNames.length > 0) {
          addLog(state, "faction", `史凱利傑陣營特性（第 3 局）：【${sideNameZh(side)}】從墓地召回了 ${revivedNames.join("、")} 回到戰場！`, side);
          factionTriggers.push({ factionId: "skellige", side, text: `史凱利傑第 3 局復活 ${revivedNames.join("、")}` });
          pushEvent(state, "ABILITY_TRIGGERED", { ability: "faction_skellige", side, revivedCount: revivedNames.length });
        } else {
          addLog(state, "faction", `史凱利傑陣營特性（第 3 局）：【${sideNameZh(side)}】墓地無可復活的非英雄單位。`, side);
        }
      }
    }
    let starter = state.firstStarter || "player";
    if (roundWinner === "player" || roundWinner === "ai") {
      starter = roundWinner;
    } else if (state.round === 2) {
      starter = state.firstStarter || "player";
    } else if (state.lastPassedSide) {
      starter = state.lastPassedSide;
    }

    state.activeSide = starter;
    state.phase = "playing";
    state.lastBanner = {
      title: `第 ${state.round} 局開始`,
      subtitle: starter === "player" ? "輪到你先攻" : "由 AI 對手先攻"
    };
    addLog(state, "round", `第 ${state.round} 局開始！由【${sideNameZh(starter)}】先手。`);

    pushEvent(state, "ROUND_STARTED", {
      round: state.round,
      starter,
      factionTriggers
    });

    // Per Witcher 3 rules: a side starting a round with 0 cards sits the round out
    for (const s of [starter, otherSide(starter)]) {
      if (state.phase === "playing" && state.players[s].hand.length === 0 && !state.players[s].passed) {
        passTurn(state, s, true);
      }
    }
  }

  // ---- Deep Clone Helper (Pure simulation isolation) ----
  function cloneState(state) {
    // Strip transient event queue when cloning
    const savedQueue = state._eventQueue;
    state._eventQueue = [];
    let copy;
    try {
      copy = JSON.parse(JSON.stringify(state));
    } finally {
      state._eventQueue = savedQueue;
    }
    copy._isSimulation = true;
    copy._eventQueue = [];
    return copy;
  }

  // ---- Pure, Side-Effect-Free Power Prediction System (Section 7) ----
  function captureBoardCardStrengths(state) {
    const map = new Map();
    for (const s of ["player", "ai"]) {
      for (const rk of ROW_KEYS) {
        for (const c of state.players[s].rows[rk].cards) {
          map.set(c.uid, {
            side: s,
            rowKey: rk,
            cardId: c.cardId,
            uid: c.uid,
            strength: getCardEffectiveStrength(state, s, rk, c),
            isDecoy: !!c.isDecoy
          });
        }
      }
    }
    return map;
  }

  function diffSimulation(beforeState, afterState, side) {
    const opp = otherSide(side);
    const myBefore = getTotalScore(beforeState, side);
    const myAfter = getTotalScore(afterState, side);
    const oppBefore = getTotalScore(beforeState, opp);
    const oppAfter = getTotalScore(afterState, opp);

    const affectedRows = [];
    for (const s of ["player", "ai"]) {
      for (const rk of ROW_KEYS) {
        const b = getRowScore(beforeState, s, rk);
        const a = getRowScore(afterState, s, rk);
        if (a !== b) {
          affectedRows.push({
            side: s,
            rowKey: rk,
            before: b,
            after: a,
            delta: a - b
          });
        }
      }
    }

    const beforeMap = captureBoardCardStrengths(beforeState);
    const afterMap = captureBoardCardStrengths(afterState);
    const affectedCards = [];

    for (const [uid, bInfo] of beforeMap.entries()) {
      const aInfo = afterMap.get(uid);
      if (!aInfo) {
        affectedCards.push({
          uid,
          cardId: bInfo.cardId,
          side: bInfo.side,
          rowKey: bInfo.rowKey,
          status: "removed",
          before: bInfo.strength,
          after: 0,
          delta: -bInfo.strength
        });
      } else if (aInfo.strength !== bInfo.strength || aInfo.rowKey !== bInfo.rowKey) {
        affectedCards.push({
          uid,
          cardId: aInfo.cardId,
          side: aInfo.side,
          rowKey: aInfo.rowKey,
          status: aInfo.strength > bInfo.strength ? "buffed" : (aInfo.strength < bInfo.strength ? "debuffed" : "moved"),
          before: bInfo.strength,
          after: aInfo.strength,
          delta: aInfo.strength - bInfo.strength
        });
      }
    }
    for (const [uid, aInfo] of afterMap.entries()) {
      if (!beforeMap.has(uid)) {
        affectedCards.push({
          uid,
          cardId: aInfo.cardId,
          side: aInfo.side,
          rowKey: aInfo.rowKey,
          status: "added",
          before: 0,
          after: aInfo.strength,
          delta: aInfo.strength
        });
      }
    }

    return {
      myBefore,
      myAfter,
      myDelta: myAfter - myBefore,
      oppBefore,
      oppAfter,
      oppDelta: oppAfter - oppBefore,
      diffBefore: myBefore - oppBefore,
      diffAfter: myAfter - oppAfter,
      netSwing: (myAfter - myBefore) - (oppAfter - oppBefore),
      affectedRows,
      affectedCards
    };
  }

  /**
   * Side-effect-free preview of playing a specific card with optional target options.
   * Never mutates live state, never consumes Math.random, never peeks hidden deck cards.
   */
  function previewPlayCard(state, side, uid, options = {}) {
    if (!state) return null;
    const card = state.players[side].hand.find(c => c.uid === uid);
    if (!card) return null;
    const def = DATA.getCardDef(card.cardId);
    const notes = [];

    // Allow preview even if it's currently not player's turn by temporarily simulating as activeSide in clone
    const sim = cloneState(state);
    sim.phase = "playing";
    sim.activeSide = side;
    sim.players[side].passed = false;

    const legalCheck = canPlayCard(sim, side, card);
    if (!legalCheck.ok) {
      return {
        ok: false,
        reason: legalCheck.reason,
        myBefore: getTotalScore(state, side),
        myAfter: getTotalScore(state, side),
        myDelta: 0,
        oppBefore: getTotalScore(state, otherSide(side)),
        oppAfter: getTotalScore(state, otherSide(side)),
        oppDelta: 0,
        diffBefore: getTotalScore(state, side) - getTotalScore(state, otherSide(side)),
        diffAfter: getTotalScore(state, side) - getTotalScore(state, otherSide(side)),
        netSwing: 0,
        affectedRows: [],
        affectedCards: [],
        scorchTargets: [],
        notes: [legalCheck.reason]
      };
    }

    // Collect Scorch targets BEFORE play (for UI fiery markers!)
    let scorchTargets = [];
    if (def.type === "special" && def.abilities.includes("scorch")) {
      scorchTargets = findGlobalScorchCandidates(state).map(it => ({
        side: it.side,
        rowKey: it.rowKey,
        uid: it.card.uid,
        cardId: it.card.cardId,
        str: it.str
      }));
      if (scorchTargets.length === 0) {
        notes.push("目前場上沒有可被灼燒摧毀的非英雄單位");
      }
    } else if (def.abilities.includes("scorch_c")) {
      scorchTargets = findRowScorchCandidates(state, side, "close").map(it => ({
        side: it.side, rowKey: it.rowKey, uid: it.card.uid, cardId: it.card.cardId, str: it.str
      }));
      if (getRowScore(state, otherSide(side), "close") < 10) {
        notes.push("對手近戰列未達 10 戰力，列灼燒不會觸發");
      }
    } else if (def.abilities.includes("scorch_r")) {
      scorchTargets = findRowScorchCandidates(state, side, "ranged").map(it => ({
        side: it.side, rowKey: it.rowKey, uid: it.card.uid, cardId: it.card.cardId, str: it.str
      }));
      if (getRowScore(state, otherSide(side), "ranged") < 10) {
        notes.push("對手遠程列未達 10 戰力，列灼燒不會觸發");
      }
    } else if (def.abilities.includes("scorch_s")) {
      scorchTargets = findRowScorchCandidates(state, side, "siege").map(it => ({
        side: it.side, rowKey: it.rowKey, uid: it.card.uid, cardId: it.card.cardId, str: it.str
      }));
      if (getRowScore(state, otherSide(side), "siege") < 10) {
        notes.push("對手攻城列未達 10 戰力，列灼燒不會觸發");
      }
    }

    // Special target options
    const simOpts = Object.assign({}, options, {
      _skipHiddenDraws: true,
      _skipHiddenDeckMuster: true
    });

    // Multi-option cards without a specific target chosen yet: return per-option previews!
    if (def.type === "unit" && def.row === "agile" && !simOpts.targetRow) {
      const closeRes = previewPlayCard(state, side, uid, { targetRow: "close" });
      const rangedRes = previewPlayCard(state, side, uid, { targetRow: "ranged" });
      const best = (closeRes.netSwing >= rangedRes.netSwing) ? closeRes : rangedRes;
      return Object.assign({}, best, {
        needsChoice: "agile",
        rowPreviews: { close: closeRes, ranged: rangedRes },
        notes: [`近戰列 ${closeRes.myDelta >= 0 ? "+" : ""}${closeRes.myDelta}｜遠程列 ${rangedRes.myDelta >= 0 ? "+" : ""}${rangedRes.myDelta}`]
      });
    }

    const specialTarget = getSpecialRowTargets(state, side, def);
    if (specialTarget && !simOpts.targetRow) {
      const validRows = specialTarget.rows;
      const rowPreviews = {};
      let best = null;
      for (const rk of validRows) {
        rowPreviews[rk] = previewPlayCard(state, side, uid, { targetRow: rk });
        if (!best || rowPreviews[rk].myDelta > best.myDelta) best = rowPreviews[rk];
      }
      const summaryParts = validRows.map(rk => `${ROW_NAMES_ZH[rk].replace("列", "")} +${rowPreviews[rk].myDelta}`);
      return Object.assign({}, best, {
        needsChoice: specialTarget.ability,
        rowPreviews,
        notes: [`各列增益：${summaryParts.join("｜")}`]
      });
    }

    if (def.abilities.includes("decoy") && !simOpts.decoyTargetUid) {
      const targets = getDecoyTargets(state, side);
      const targetPreviews = {};
      for (const t of targets) {
        targetPreviews[t.card.uid] = previewPlayCard(state, side, uid, { decoyTargetUid: t.card.uid });
      }
      const myNow = getTotalScore(state, side);
      const oppNow = getTotalScore(state, otherSide(side));
      return {
        ok: true,
        needsChoice: "decoy",
        myBefore: myNow,
        myAfter: myNow,
        myDelta: 0,
        oppBefore: oppNow,
        oppAfter: oppNow,
        oppDelta: 0,
        diffBefore: myNow - oppNow,
        diffAfter: myNow - oppNow,
        netSwing: 0,
        affectedRows: [],
        affectedCards: [],
        scorchTargets: [],
        targetPreviews,
        notes: [`可回收我方場上 ${targets.length} 個單位回手牌，點擊目標即完成交換`]
      };
    }

    // Run exact engine playCard on isolated simulation clone
    const beforeScoreState = cloneState(sim);
    const result = playCard(sim, side, uid, simOpts);
    if (!result.ok) return { ok: false, reason: result.reason, scorchTargets, notes: [result.reason] };
    const diff = diffSimulation(beforeScoreState, sim, side);

    if (def.abilities.includes("spy")) {
      const deckLeft = state.players[side].deck.length;
      notes.push(`潛入對手陣地，從牌庫抽 ${Math.min(2, deckLeft)} 張未知牌（不提前揭露）`);
    }
    if (def.abilities.includes("muster") && def.musterTarget) {
      notes.push("已計入手牌同系列夥伴；牌庫中若有同系列夥伴亦會一併集結登場");
    }
    if (def.abilities.includes("medic")) {
      const rev = getRevivableUnits(state, side);
      if (rev.length > 0) {
        notes.push(`打出後可從墓地復活 1 張單位（目前可選 ${rev.length} 張）`);
      } else {
        notes.push("我方墓地目前無可復活的非英雄單位");
      }
    }
    if (def.abilities.includes("bond") && def.bondGroup) {
      notes.push("同列同名單位觸發緊密連結倍數加乘");
    }
    if (def.abilities.includes("morale")) {
      notes.push("為同列其他非英雄單位 +1 戰力");
    }
    if (def.type === "weather" && def.weatherType === "clear") {
      if (!state.weather.frost && !state.weather.fog && !state.weather.rain && !state.weather.storm) {
        notes.push("目前戰場晴朗，無惡劣天氣可解除");
      } else {
        notes.push("清除所有天氣效果，恢復受影響單位戰力");
      }
    }

    return Object.assign({ ok: true, scorchTargets, notes }, diff);
  }

  function previewActivateLeader(state, side) {
    if (!state) return null;
    const p = state.players[side];
    const leaderDef = DATA.getCardDef(p.leaderId);
    const ab = leaderDef.abilities[0];
    const check = canUseLeader(state, side);
    const myNow = getTotalScore(state, side);
    const oppNow = getTotalScore(state, otherSide(side));

    if (!check.ok) {
      return {
        ok: false,
        reason: check.reason,
        myBefore: myNow,
        myAfter: myNow,
        myDelta: 0,
        oppBefore: oppNow,
        oppAfter: oppNow,
        oppDelta: 0,
        diffBefore: myNow - oppNow,
        diffAfter: myNow - oppNow,
        netSwing: 0,
        affectedRows: [],
        affectedCards: [],
        notes: [check.reason]
      };
    }

    if (ab === "emhyr_relentless") {
      const oppUnits = getRevivableUnits(state, otherSide(side));
      return {
        ok: true,
        myBefore: myNow,
        myAfter: myNow,
        myDelta: 0,
        oppBefore: oppNow,
        oppAfter: oppNow,
        oppDelta: 0,
        diffBefore: myNow - oppNow,
        diffAfter: myNow - oppNow,
        netSwing: 0,
        affectedRows: [],
        affectedCards: [],
        notes: [`可從對手墓地掠奪 1 張單位加入手牌（目前可選 ${oppUnits.length} 張）`]
      };
    }

    const sim = cloneState(state);
    sim.phase = "playing";
    sim.activeSide = side;
    const beforeSim = cloneState(sim);
    activateLeader(sim, side, { _autoResolve: true, _autoResolveMedic: true });
    const diff = diffSimulation(beforeSim, sim, side);
    return Object.assign({ ok: true, notes: [DATA.ABILITIES[ab].descZh] }, diff);
  }

  function previewMedicChoice(state, side, graveUid, agileRow) {
    if (!state || !state.pendingAction || state.pendingAction.type !== "medic") return null;
    const sim = cloneState(state);
    const p = sim.players[side];
    const gIdx = p.grave.findIndex(c => c.uid === graveUid);
    if (gIdx === -1) return null;
    const [chosen] = p.grave.splice(gIdx, 1);
    const def = DATA.getCardDef(chosen.cardId);
    sim.pendingAction = null;
    const beforeSim = cloneState(sim);
    const rk = def.row === "agile" ? (agileRow || "close") : def.row;
    deployUnitToBoard(sim, side, chosen, rk, { _skipHiddenDraws: true, _skipHiddenDeckMuster: true }, true);
    const diff = diffSimulation(beforeSim, sim, side);
    return Object.assign({ ok: true }, diff);
  }

  return {
    ROW_KEYS,
    ROW_NAMES_ZH,
    WEATHER_TYPES,
    WEATHER_ROW_MAP,
    WEATHER_NAMES_ZH,
    otherSide,
    shuffle,
    createMatch,
    mulliganSwap,
    finishMulligan,
    startRound1WithStarter,
    isRowWeathered,
    getCardStrengthBreakdown,
    getCardEffectiveStrength,
    getRowScore,
    getTotalScore,
    getRowHornActive,
    getDecoyTargets,
    getArnjolfCandidates,
    setRng,
    resetRng,
    isLeaderCancelled,
    hasActivePassiveLeader,
    isRowMardroemeActive,
    getValidHornRows,
    getValidMardroemeRows,
    getSpecialRowTargets,
    getRevivableUnits,
    canPlayCard,
    canUseLeader,
    computeFrancescaMoves,
    playCard,
    resolvePendingAction,
    activateLeader,
    passTurn,
    startNextRound,
    cloneState,
    drainEvents,
    syncUidCounterFromState,
    findGlobalScorchCandidates,
    findRowScorchCandidates,
    executeGlobalScorch,
    executeRowScorch,
    previewPlayCard,
    previewActivateLeader,
    previewMedicChoice,
    addLog,
    pushEvent,
    transformBerserkersInRow,
    applyWeatherCardFromLeader,
    deployMardroemeFromLeader,
    deployUnitToBoard,
    removeUnitFromRow,
    spawnAvengerUnit,
    nextUid,
    createCardInstance,
    createEmptyRows,
    drawOne,
    endTurn,
    checkAutoPass,
    resolveRoundEnd,
    snapshotScores,
    emitScoreDiffIfChanged
  };
})();
