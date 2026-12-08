"use strict";

window.GwentEngine = (function () {
  const DATA = window.GWENT_DATA;
  const ROW_KEYS = ["close", "ranged", "siege"];
  const ROW_NAMES_ZH = { close: "近戰列", ranged: "遠程列", siege: "攻城列" };
  const WEATHER_ROW_MAP = { frost: "close", fog: "ranged", rain: "siege" };
  const WEATHER_NAMES_ZH = { frost: "刺骨冰霜", fog: "蔽日濃霧", rain: "傾盆大雨", clear: "晴空萬里" };

  let uidCounter = 1;
  function nextUid(prefix) {
    return `${prefix}_${uidCounter++}`;
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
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

  function createCardInstance(cardId, owner) {
    const def = DATA.getCardDef(cardId);
    return {
      uid: nextUid(owner === "player" ? "p" : "a"),
      cardId: def.id,
      controller: owner,
      isDecoy: false
    };
  }

  function createDeckInstances(factionId, owner) {
    const deckDef = DATA.PREMADE_DECKS[factionId];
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
      close: { cards: [], hornCard: null, leaderHorn: false },
      ranged: { cards: [], hornCard: null, leaderHorn: false },
      siege: { cards: [], hornCard: null, leaderHorn: false }
    };
  }

  function createPlayerState(side, factionId) {
    const faction = DATA.FACTIONS[factionId];
    return {
      side,
      factionId,
      leaderId: faction.leaderId,
      leaderUsed: false,
      gems: 2,
      passed: false,
      deck: createDeckInstances(factionId, side),
      hand: [],
      grave: [],
      rows: createEmptyRows(),
      pendingAvengers: 0
    };
  }

  function addLog(state, type, text, side = null) {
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

  function createMatch(playerFaction, aiFaction, difficulty) {
    uidCounter = 1;
    const state = {
      phase: "mulligan", // 'mulligan' | 'choose_first' | 'playing' | 'round_end' | 'match_end'
      difficulty: difficulty || "normal",
      round: 1,
      activeSide: "player",
      firstStarter: null,
      lastPassedSide: null,
      players: {
        player: createPlayerState("player", playerFaction),
        ai: createPlayerState("ai", aiFaction)
      },
      weather: {
        frost: null,
        fog: null,
        rain: null
      },
      mulliganLeft: 2,
      pendingAction: null, // { type: 'medic' | 'emhyr' | 'agile_revive', side, candidates, card, sourceCard }
      roundHistory: [],
      winner: null, // 'player' | 'ai' | 'draw'
      lastBanner: null,
      log: []
    };

    // Draw 10 starting cards each
    for (let i = 0; i < 10; i++) {
      drawOne(state, "player");
      drawOne(state, "ai");
    }

    addLog(
      state,
      "round",
      `對決開始！你選擇【${DATA.FACTIONS[playerFaction].nameZh}】，AI 選擇【${DATA.FACTIONS[aiFaction].nameZh}】。雙方各抽 10 張起始手牌。`
    );

    return state;
  }

  function drawOne(state, side) {
    const p = state.players[side];
    if (p.deck.length === 0) return null;
    const card = p.deck.pop();
    card.controller = side;
    p.hand.push(card);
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
      return;
    }
    if (aFac === "scoiatael" && pFac !== "scoiatael") {
      // AI chooses who goes first: in Gwent going second is strong! Hard/Normal usually lets opponent go first.
      const aiGoesFirst = state.difficulty === "easy" ? Math.random() < 0.5 : false;
      const starter = aiGoesFirst ? "ai" : "player";
      addLog(
        state,
        "faction",
        `松鼠黨陣營特性觸發：AI 決定由【${starter === "player" ? "你" : "AI"}】先手出牌。`,
        "ai"
      );
      startRound1WithStarter(state, starter);
      return;
    }

    const starter = Math.random() < 0.5 ? "player" : "ai";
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
  }

  // ---- Power Calculation (Exact Witcher 3 order) ----
  function isRowWeathered(state, rowKey) {
    if (rowKey === "close") return !!state.weather.frost;
    if (rowKey === "ranged") return !!state.weather.fog;
    if (rowKey === "siege") return !!state.weather.rain;
    return false;
  }

  function getCardEffectiveStrength(state, side, rowKey, card) {
    if (card.isDecoy) return 0;
    const def = DATA.getCardDef(card.cardId);
    if (!def || def.type !== "unit") return 0;
    if (def.hero) return def.strength;

    const row = state.players[side].rows[rowKey];
    let str = def.strength;

    // 1. Weather (0-strength units stay 0; >=1 become 1)
    if (isRowWeathered(state, rowKey) && str > 1) {
      str = 1;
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
    str += moraleCount;

    // 4. Commander's Horn (horn slot, leaderHorn, or another unit with unit_horn like Dandelion; max x2)
    let hasHorn = !!row.hornCard || !!row.leaderHorn;
    if (!hasHorn) {
      for (const c of row.cards) {
        if (c.uid === card.uid || c.isDecoy) continue;
        const cDef = DATA.getCardDef(c.cardId);
        if (cDef && cDef.abilities.includes("unit_horn")) {
          hasHorn = true;
          break;
        }
      }
    }
    if (hasHorn) {
      str *= 2;
    }

    return str;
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

  function getRevivableUnits(state, side) {
    return state.players[side].grave.filter(c => {
      const def = DATA.getCardDef(c.cardId);
      return def && def.type === "unit" && !def.hero && !def.isToken;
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
    if (p.leaderUsed) return { ok: false, reason: "本場已使用過領袖能力" };
    if (p.passed) return { ok: false, reason: "本局已放棄" };
    const leaderDef = DATA.getCardDef(p.leaderId);
    const ab = leaderDef.abilities[0];

    if (ab === "foltest_siegemaster") {
      const row = p.rows.siege;
      if (row.hornCard || row.leaderHorn) return { ok: false, reason: "攻城列已有指揮號角生效" };
      return { ok: true };
    }
    if (ab === "eredin_commander") {
      const row = p.rows.close;
      if (row.hornCard || row.leaderHorn) return { ok: false, reason: "近戰列已有指揮號角生效" };
      return { ok: true };
    }
    if (ab === "emhyr_relentless") {
      const oppUnits = getRevivableUnits(state, otherSide(side));
      if (oppUnits.length === 0) return { ok: false, reason: "對手墓地目前沒有可掠奪的非英雄單位" };
      return { ok: true };
    }
    if (ab === "francesca_hope") {
      const { gain, moves } = computeFrancescaMoves(state, side);
      if (gain <= 0 || moves.length === 0) {
        return { ok: false, reason: "目前沒有可透過換列提升戰力的敏捷單位" };
      }
      return { ok: true };
    }
    return { ok: false, reason: "無法施放" };
  }

  // ---- Card Destruction & Avenger Helper ----
  function removeUnitFromRow(state, side, rowKey, uid, isMidRound) {
    const row = state.players[side].rows[rowKey];
    const idx = row.cards.findIndex(c => c.uid === uid);
    if (idx === -1) return null;
    const [card] = row.cards.splice(idx, 1);
    const def = DATA.getCardDef(card.cardId);

    if (!def.isToken) {
      state.players[side].grave.push(card);
    }

    if (def.abilities.includes("avenger")) {
      if (isMidRound) {
        spawnBovineDefenseForce(state, side);
      } else {
        state.players[side].pendingAvengers += 1;
      }
    }
    return card;
  }

  function spawnBovineDefenseForce(state, side) {
    const bdf = createCardInstance(21, side);
    state.players[side].rows.close.cards.push(bdf);
    addLog(
      state,
      "ability",
      `復仇者觸發！【${sideNameZh(side)}】的「乳牛」召來「牛魔王護衛隊」（近戰 8）上陣！`,
      side
    );
  }

  // ---- Scorch Implementations ----
  function executeGlobalScorch(state, actingSide) {
    let maxStr = -1;
    const candidates = [];
    for (const s of ["player", "ai"]) {
      for (const rk of ROW_KEYS) {
        for (const c of state.players[s].rows[rk].cards) {
          if (c.isDecoy) continue;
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

    if (candidates.length === 0) {
      addLog(state, "scorch", `灼燒生效，但場上沒有可被摧毀的非英雄單位。`, actingSide);
      return [];
    }

    const destroyedNames = [];
    for (const item of candidates) {
      const def = DATA.getCardDef(item.card.cardId);
      destroyedNames.push(`${sideNameZh(item.side)}的「${def.nameZh}」(${item.str})`);
      removeUnitFromRow(state, item.side, item.rowKey, item.card.uid, true);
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

    if (candidates.length === 0) {
      addLog(
        state,
        "ability",
        `「${sourceNameZh}」檢查對手${ROW_NAMES_ZH[targetRowKey]}，但該列全為英雄單位而無人受損。`,
        actingSide
      );
      return [];
    }

    const destroyedNames = [];
    for (const item of candidates) {
      const def = DATA.getCardDef(item.card.cardId);
      destroyedNames.push(`「${def.nameZh}」(${item.str})`);
      removeUnitFromRow(state, opp, targetRowKey, item.card.uid, true);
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
    if (def.type === "unit" && def.row === "agile") {
      if (options.targetRow !== "close" && options.targetRow !== "ranged") {
        return { ok: false, reason: "請選擇敏捷單位要部署於近戰列或遠程列" };
      }
    }

    // Remove card from hand
    p.hand.splice(handIdx, 1);

    // 1. Weather cards
    if (def.type === "weather") {
      if (def.weatherType === "clear") {
        const cleared = [];
        for (const wt of ["frost", "fog", "rain"]) {
          if (state.weather[wt]) {
            const wc = state.weather[wt];
            state.players[wc.controller].grave.push(wc);
            state.weather[wt] = null;
            cleared.push(WEATHER_NAMES_ZH[wt]);
          }
        }
        p.grave.push(card);
        addLog(
          state,
          "weather",
          `【${sideNameZh(side)}】打出「晴空萬里」${cleared.length ? `，清除了 ${cleared.join("、")}` : "（場上目前無惡劣天氣）"}。`,
          side
        );
      } else {
        const wt = def.weatherType;
        if (state.weather[wt]) {
          // Discard previous duplicate weather card
          const prev = state.weather[wt];
          state.players[prev.controller].grave.push(prev);
        }
        state.weather[wt] = card;
        addLog(
          state,
          "weather",
          `【${sideNameZh(side)}】打出天氣牌「${def.nameZh}」，雙方${ROW_NAMES_ZH[WEATHER_ROW_MAP[wt]]}非英雄單位戰力降至 1！`,
          side
        );
      }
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
        endTurn(state, side);
        return { ok: true };
      }

      if (def.abilities.includes("scorch")) {
        addLog(state, "play", `【${sideNameZh(side)}】打出特殊牌「灼燒」！`, side);
        executeGlobalScorch(state, side);
        p.grave.push(card);
        endTurn(state, side);
        return { ok: true };
      }
    }

    // 3. Unit cards
    const needsPending = deployUnitToBoard(state, side, card, options.targetRow, options, false);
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

    if (isRevive) {
      addLog(
        state,
        "ability",
        `醫護復活！【${sideNameZh(actingSide)}】將「${def.nameZh}」（${def.strength}）復活部署至${isSpy ? "對手" : "我方"}${ROW_NAMES_ZH[rowKey]}！`,
        actingSide
      );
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
      const d1 = drawOne(state, actingSide);
      const d2 = drawOne(state, actingSide);
      const count = (d1 ? 1 : 0) + (d2 ? 1 : 0);
      addLog(
        state,
        "ability",
        `間諜觸發！「${def.nameZh}」潛入對手陣地，【${sideNameZh(actingSide)}】抽了 ${count} 張牌！`,
        actingSide
      );
    }

    // Ability: Tight Bond notification
    if (def.abilities.includes("bond") && def.bondGroup) {
      const sameCount = state.players[targetSide].rows[rowKey].cards.filter(c => {
        if (c.isDecoy) return false;
        const d = DATA.getCardDef(c.cardId);
        return d && d.bondGroup === def.bondGroup;
      }).length;
      if (sameCount >= 2) {
        addLog(
          state,
          "ability",
          `緊密連結觸發！同列共有 ${sameCount} 張「${def.nameZh}」，戰力 ×${sameCount}！`,
          actingSide
        );
      }
    }

    // Ability: Morale Boost notification
    if (def.abilities.includes("morale")) {
      addLog(state, "ability", `士氣提升！「${def.nameZh}」為同列其他非英雄單位 +1 戰力。`, actingSide);
    }

    // Ability: Unit Horn (Dandelion) notification
    if (def.abilities.includes("unit_horn")) {
      addLog(state, "ability", `指揮號角！「${def.nameZh}」使同列其他非英雄單位戰力加倍！`, actingSide);
    }

    // Ability: Muster -> pull matching cards from deck AND hand
    if (def.abilities.includes("muster") && def.musterTarget) {
      const p = state.players[actingSide];
      const pulled = [];

      // From hand
      for (let i = p.hand.length - 1; i >= 0; i--) {
        const c = p.hand[i];
        const cDef = DATA.getCardDef(c.cardId);
        if (cDef && cDef.musterTag === def.musterTarget) {
          p.hand.splice(i, 1);
          pulled.push(c);
        }
      }
      // From deck
      for (let i = p.deck.length - 1; i >= 0; i--) {
        const c = p.deck[i];
        const cDef = DATA.getCardDef(c.cardId);
        if (cDef && cDef.musterTag === def.musterTarget) {
          p.deck.splice(i, 1);
          pulled.push(c);
        }
      }

      if (pulled.length > 0) {
        const names = [];
        for (const mCard of pulled) {
          const mDef = DATA.getCardDef(mCard.cardId);
          const mRow = mDef.row === "agile" ? "close" : mDef.row;
          mCard.controller = actingSide;
          p.rows[mRow].cards.push(mCard);
          names.push(`「${mDef.nameZh}」`);
        }
        addLog(
          state,
          "ability",
          `集結觸發！「${def.nameZh}」從牌庫與手牌召出 ${pulled.length} 張夥伴：${names.join("、")}！`,
          actingSide
        );
      }
    }

    // Ability: Row Scorch
    if (def.abilities.includes("scorch_c")) {
      executeRowScorch(state, actingSide, "close", def.nameZh);
    } else if (def.abilities.includes("scorch_r")) {
      executeRowScorch(state, actingSide, "ranged", def.nameZh);
    } else if (def.abilities.includes("scorch_s")) {
      executeRowScorch(state, actingSide, "siege", def.nameZh);
    }

    // Ability: Medic
    if (def.abilities.includes("medic")) {
      const candidates = getRevivableUnits(state, actingSide);
      if (candidates.length > 0) {
        if (actingSide === "player") {
          state.pendingAction = {
            type: "medic",
            side: "player",
            sourceCard: card,
            candidates
          };
          return true;
        } else {
          // AI selects medic target immediately
          const pick =
            typeof options.aiPickMedic === "function"
              ? options.aiPickMedic(state, candidates)
              : candidates[0];
          if (pick) {
            const gIdx = state.players.ai.grave.findIndex(c => c.uid === pick.uid);
            if (gIdx !== -1) state.players.ai.grave.splice(gIdx, 1);
            const pickDef = DATA.getCardDef(pick.cardId);
            let agileRow = "close";
            if (pickDef.row === "agile" && typeof options.aiPickAgileRow === "function") {
              agileRow = options.aiPickAgileRow(state, pick);
            }
            deployUnitToBoard(state, "ai", pick, agileRow, options, true);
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
      state.pendingAction = null;
      endTurn(state, pa.side);
      return { ok: true, pending: false };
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

    const p = state.players[side];
    const leaderDef = DATA.getCardDef(p.leaderId);
    const ab = leaderDef.abilities[0];
    p.leaderUsed = true;

    if (ab === "foltest_siegemaster") {
      p.rows.siege.leaderHorn = true;
      addLog(
        state,
        "leader",
        `【${sideNameZh(side)}】發動領袖「${leaderDef.nameZh}」，我方攻城列所有非英雄單位戰力加倍！`,
        side
      );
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
        }
        endTurn(state, side);
        return { ok: true, pending: false };
      }
    }

    return { ok: false };
  }

  // ---- Pass & Turn Transitions ----
  function passTurn(state, side, isAuto = false) {
    if (state.phase !== "playing") return { ok: false };
    const p = state.players[side];
    if (p.passed) return { ok: false };

    p.passed = true;
    state.lastPassedSide = side;
    addLog(
      state,
      "pass",
      isAuto
        ? `【${sideNameZh(side)}】已無可出的牌，系統自動放棄本局。`
        : `【${sideNameZh(side)}】選擇放棄本局（Pass）。`,
      side
    );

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
    const opp = otherSide(actingSide);
    if (!state.players[opp].passed) {
      state.activeSide = opp;
      checkAutoPass(state, opp);
    } else {
      // Opponent already passed, actingSide keeps playing unless out of moves
      state.activeSide = actingSide;
      checkAutoPass(state, actingSide);
    }
  }

  function checkAutoPass(state, side) {
    if (state.phase !== "playing") return;
    const p = state.players[side];
    if (p.passed) return;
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

    let roundWinner = "draw";
    let note = "";

    if (pScore > aScore) {
      roundWinner = "player";
    } else if (aScore > pScore) {
      roundWinner = "ai";
    } else {
      // Tie! Check Nilfgaard perk
      if (pFac === "nilfgaard" && aFac !== "nilfgaard") {
        roundWinner = "player";
        note = "（尼弗迦德陣營特性：平局判勝！）";
      } else if (aFac === "nilfgaard" && pFac !== "nilfgaard") {
        roundWinner = "ai";
        note = "（尼弗迦德陣營特性：平局判勝！）";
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

    state.roundHistory.push({
      round: state.round,
      playerScore: pScore,
      aiScore: aScore,
      winner: roundWinner,
      note
    });

    const summaryText =
      roundWinner === "player"
        ? `第 ${state.round} 局結束：你以 ${pScore} : ${aScore} 贏得本局！${note}`
        : roundWinner === "ai"
        ? `第 ${state.round} 局結束：AI 以 ${aScore} : ${pScore} 贏得本局！${note}`
        : `第 ${state.round} 局結束：雙方 ${pScore} : ${aScore} 平手，各失一顆寶石！`;
    addLog(state, "round", summaryText);

    // Check match end
    const pGems = state.players.player.gems;
    const aGems = state.players.ai.gems;
    if (pGems <= 0 || aGems <= 0) {
      state.phase = "match_end";
      if (pGems > aGems) state.winner = "player";
      else if (aGems > pGems) state.winner = "ai";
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
          const picked = eligible[Math.floor(Math.random() * eligible.length)];
          keptUids[side] = picked.card.uid;
          const kDef = DATA.getCardDef(picked.card.cardId);
          addLog(
            state,
            "faction",
            `怪物陣營特性：【${sideNameZh(side)}】保留了${ROW_NAMES_ZH[picked.rowKey]}的「${kDef.nameZh}」進入下一局！`,
            side
          );
        }
      }
    }

    // 2. Clear weather
    for (const wt of ["frost", "fog", "rain"]) {
      if (state.weather[wt]) {
        const wc = state.weather[wt];
        state.players[wc.controller].grave.push(wc);
        state.weather[wt] = null;
      }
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
        row.leaderHorn = false;

        const remaining = [];
        for (const c of row.cards) {
          if (c.uid === keptUids[side]) {
            remaining.push(c);
          } else {
            const def = DATA.getCardDef(c.cardId);
            if (def && !def.isToken) {
              p.grave.push(c);
            }
            if (def && !c.isDecoy && def.abilities.includes("avenger")) {
              p.pendingAvengers += 1;
            }
          }
        }
        row.cards = remaining;
      }
      p.passed = false;
    }

    // 4. Northern Realms perk: winner draws 1 card
    if (roundWinner === "player" && state.players.player.factionId === "realms") {
      const drawn = drawOne(state, "player");
      if (drawn) {
        addLog(state, "faction", `北方領域陣營特性：你贏得上局，額外抽 1 張牌！`, "player");
      }
    } else if (roundWinner === "ai" && state.players.ai.factionId === "realms") {
      const drawn = drawOne(state, "ai");
      if (drawn) {
        addLog(state, "faction", `北方領域陣營特性：AI 贏得上局，額外抽 1 張牌！`, "ai");
      }
    }

    // 5. Spawn queued Avengers (Cow -> Bovine Defense Force)
    for (const side of ["player", "ai"]) {
      const p = state.players[side];
      while (p.pendingAvengers > 0) {
        p.pendingAvengers -= 1;
        spawnBovineDefenseForce(state, side);
      }
    }

    // 6. Advance round & choose starter (winner of previous round; on draw, whoever passed last)
    state.round += 1;
    let starter = state.firstStarter || "player";
    if (roundWinner === "player" || roundWinner === "ai") {
      starter = roundWinner;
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

    // Per Witcher 3 rules: a side starting a round with 0 cards sits the round out
    for (const s of [starter, otherSide(starter)]) {
      if (state.phase === "playing" && state.players[s].hand.length === 0 && !state.players[s].passed) {
        passTurn(state, s, true);
      }
    }
  }

  // Deep clone helper for AI simulation (without touching live state)
  function cloneState(state) {
    return JSON.parse(JSON.stringify(state));
  }

  return {
    ROW_KEYS,
    ROW_NAMES_ZH,
    WEATHER_ROW_MAP,
    WEATHER_NAMES_ZH,
    otherSide,
    createMatch,
    mulliganSwap,
    finishMulligan,
    startRound1WithStarter,
    isRowWeathered,
    getCardEffectiveStrength,
    getRowScore,
    getTotalScore,
    getRowHornActive,
    getDecoyTargets,
    getValidHornRows,
    getRevivableUnits,
    canPlayCard,
    canUseLeader,
    computeFrancescaMoves,
    playCard,
    resolvePendingAction,
    activateLeader,
    passTurn,
    startNextRound,
    cloneState
  };
})();
