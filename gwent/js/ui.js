"use strict";

(function () {
  const DATA = window.GWENT_DATA;
  const E = window.GwentEngine;
  const AI = window.GwentAI;

  const FACTION_ORDER = ["realms", "nilfgaard", "scoiatael", "monsters"];
  const DIFF_OPTIONS = [
    { id: "easy", nameZh: "簡單", descZh: "酒館新手・輕鬆體驗" },
    { id: "normal", nameZh: "普通", descZh: "老練牌手・攻守兼備" },
    { id: "hard", nameZh: "困難", descZh: "昆特大師・精算牌差" }
  ];

  // Setup state
  let setupPlayerFaction = "realms";
  let setupAiFaction = "random";
  let setupDifficulty = "normal";

  // Live match UI state
  let state = null;
  let selectedHandUid = null;
  let targetMode = null; // { type: 'agile' | 'horn' | 'decoy' | 'agile_revive', uid, def }
  let passConfirmTimer = null;
  let passConfirming = false;
  let aiTurnTimer = null;

  // DOM helpers
  const $ = id => document.getElementById(id);

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function clearAiTimer() {
    if (aiTurnTimer) {
      clearTimeout(aiTurnTimer);
      aiTurnTimer = null;
    }
  }

  function resetPassConfirm() {
    passConfirming = false;
    if (passConfirmTimer) {
      clearTimeout(passConfirmTimer);
      passConfirmTimer = null;
    }
    const btn = $("btn-pass");
    if (btn) {
      btn.classList.remove("confirming");
      btn.innerHTML = "放棄<br>本局";
    }
  }

  // ==================== SETUP SCREEN ====================
  function renderSetupScreen() {
    const grid = $("player-faction-grid");
    grid.innerHTML = FACTION_ORDER.map(fid => {
      const f = DATA.FACTIONS[fid];
      const leader = DATA.getCardDef(f.leaderId);
      const leaderAb = DATA.ABILITIES[leader.abilities[0]];
      const isSel = setupPlayerFaction === fid;
      return `
        <button type="button" class="faction-card ${isSel ? "selected" : ""}" data-player-faction="${fid}">
          <div class="faction-card-top">
            <img src="${f.shield}" alt="${f.nameZh}" class="faction-card-shield">
            <div class="faction-card-names">
              <div class="faction-card-zh">${f.nameZh}</div>
              <div class="faction-card-en">${f.nameEn}</div>
            </div>
          </div>
          <div class="faction-perk-box">
            <strong>特性・${f.perkTitleZh}：</strong>${f.perkDescZh}
          </div>
          <div class="faction-leader-row">
            <img src="${leader.img}" alt="${leader.nameZh}" class="faction-leader-thumb">
            <div>
              <div><strong style="color:#ecc474">${leader.nameZh}</strong></div>
              <div>${leaderAb.descZh}</div>
            </div>
          </div>
        </button>
      `;
    }).join("");

    grid.querySelectorAll("[data-player-faction]").forEach(btn => {
      btn.addEventListener("click", () => {
        setupPlayerFaction = btn.dataset.playerFaction;
        renderSetupScreen();
      });
    });

    // AI faction pills
    const aiPills = $("ai-faction-pills");
    const aiChoices = [{ id: "random", nameZh: "隨機陣營", shield: null }].concat(
      FACTION_ORDER.map(fid => ({
        id: fid,
        nameZh: DATA.FACTIONS[fid].nameZh,
        shield: DATA.FACTIONS[fid].shield
      }))
    );
    aiPills.innerHTML = aiChoices.map(c => `
      <button type="button" class="choice-pill ${setupAiFaction === c.id ? "selected" : ""}" data-ai-faction="${c.id}">
        ${c.shield ? `<img src="${c.shield}" alt="">` : "🎲"}
        <span>${c.nameZh}</span>
      </button>
    `).join("");

    aiPills.querySelectorAll("[data-ai-faction]").forEach(btn => {
      btn.addEventListener("click", () => {
        setupAiFaction = btn.dataset.aiFaction;
        renderSetupScreen();
      });
    });

    // Difficulty cards
    const diffGrid = $("difficulty-pills");
    diffGrid.innerHTML = DIFF_OPTIONS.map(d => `
      <button type="button" class="diff-card ${setupDifficulty === d.id ? "selected" : ""}" data-diff="${d.id}">
        <strong>${d.nameZh}</strong>
        <span>${d.descZh}</span>
      </button>
    `).join("");

    diffGrid.querySelectorAll("[data-diff]").forEach(btn => {
      btn.addEventListener("click", () => {
        setupDifficulty = btn.dataset.diff;
        renderSetupScreen();
      });
    });
  }

  function openDeckPreview(factionId) {
    const f = DATA.FACTIONS[factionId];
    const deckDef = DATA.PREMADE_DECKS[factionId];
    const leaderDef = DATA.getCardDef(deckDef.leaderId);

    let total = 0;
    let units = 0;
    const entries = deckDef.entries.map(([cid, count]) => {
      const def = DATA.getCardDef(cid);
      total += count;
      if (def.type === "unit") units += count;
      return { def, count };
    });

    entries.sort((a, b) => {
      if (a.def.type !== b.def.type) {
        const order = { unit: 0, special: 1, weather: 2 };
        return (order[a.def.type] ?? 9) - (order[b.def.type] ?? 9);
      }
      if (a.def.hero !== b.def.hero) return a.def.hero ? -1 : 1;
      return (b.def.strength || 0) - (a.def.strength || 0);
    });

    $("picker-title").textContent = `${f.nameZh}・預組牌表`;
    $("picker-sub").textContent = `領袖：${leaderDef.nameZh}｜共 ${total} 張（單位 ${units} 張、特殊與天氣 ${total - units} 張）— 點擊任一張牌可放大查看說明。`;
    $("btn-close-picker").classList.remove("hidden");

    const grid = $("picker-grid");
    const items = [{ def: leaderDef, count: 1, isLeader: true }].concat(entries);
    grid.innerHTML = items.map(item => {
      const d = item.def;
      const strBadge = d.type === "unit"
        ? `<span class="card-str-pill ${d.hero ? "hero" : ""}">${d.strength}</span>`
        : "";
      const rowLabel = item.isLeader ? "領袖" : (DATA.ROWS[d.row] ? DATA.ROWS[d.row].shortZh : "");
      return `
        <div class="picker-card ${d.hero ? "is-hero" : ""}" data-preview-cid="${d.id}">
          <div class="picker-card-art-wrap">
            <img class="art" src="${d.img}" alt="${escapeHtml(d.nameZh)}">
            ${strBadge}
          </div>
          <div class="picker-card-foot">
            <div class="picker-card-name">${escapeHtml(d.nameZh)}</div>
            <div class="picker-card-meta">${rowLabel}${item.count > 1 ? ` ×${item.count}` : ""}</div>
          </div>
        </div>
      `;
    }).join("");

    grid.querySelectorAll("[data-preview-cid]").forEach(el => {
      el.addEventListener("click", () => {
        const def = DATA.getCardDef(Number(el.dataset.previewCid));
        openInspector({ def });
      });
    });

    $("picker-modal").classList.remove("hidden");
  }

  // ==================== START MATCH & MULLIGAN ====================
  function startNewMatch(pFac, aFacChoice, diff) {
    clearAiTimer();
    resetPassConfirm();
    selectedHandUid = null;
    targetMode = null;

    let actualAiFac = aFacChoice;
    if (actualAiFac === "random") {
      actualAiFac = FACTION_ORDER[Math.floor(Math.random() * FACTION_ORDER.length)];
    }

    state = E.createMatch(pFac, actualAiFac, diff);

    $("setup-screen").classList.add("hidden");
    $("game-screen").classList.remove("hidden");
    $("round-modal").classList.add("hidden");
    $("match-end-modal").classList.add("hidden");
    $("scoiatael-modal").classList.add("hidden");
    $("picker-modal").classList.add("hidden");

    renderBoard();
    renderMulliganModal();
  }

  function renderMulliganModal() {
    if (!state || state.phase !== "mulligan") {
      $("mulligan-modal").classList.add("hidden");
      return;
    }

    $("mulligan-modal").classList.remove("hidden");
    $("mulligan-counter").textContent =
      state.mulliganLeft > 0 ? `剩餘 ${state.mulliganLeft} 次` : "換牌次數已用完";

    const grid = $("mulligan-grid");
    const hand = state.players.player.hand;
    grid.innerHTML = hand.map(card => {
      const def = DATA.getCardDef(card.cardId);
      const strBadge = def.type === "unit"
        ? `<span class="card-str-pill ${def.hero ? "hero" : ""}">${def.strength}</span>`
        : "";
      const rowLabel = DATA.ROWS[def.row] ? DATA.ROWS[def.row].shortZh : "";
      const abNames = def.abilities.map(a => (DATA.ABILITIES[a] ? DATA.ABILITIES[a].nameZh : "")).filter(Boolean).join("・");
      return `
        <div class="picker-card ${def.hero ? "is-hero" : ""}" data-mulligan-uid="${card.uid}">
          <div class="picker-card-art-wrap">
            <img class="art" src="${def.img}" alt="${escapeHtml(def.nameZh)}">
            ${strBadge}
            <button type="button" class="picker-inspect-btn" data-mulligan-inspect="${card.cardId}" title="查看詳情">?</button>
          </div>
          <div class="picker-card-foot">
            <div class="picker-card-name">${escapeHtml(def.nameZh)}</div>
            <div class="picker-card-meta">${rowLabel}${abNames ? `・${abNames}` : ""}</div>
          </div>
        </div>
      `;
    }).join("");

    grid.querySelectorAll("[data-mulligan-inspect]").forEach(btn => {
      btn.addEventListener("click", ev => {
        ev.stopPropagation();
        openInspector({ def: DATA.getCardDef(Number(btn.dataset.mulliganInspect)) });
      });
    });

    grid.querySelectorAll("[data-mulligan-uid]").forEach(el => {
      el.addEventListener("click", () => {
        if (state.mulliganLeft <= 0) return;
        E.mulliganSwap(state, "player", el.dataset.mulliganUid);
        renderMulliganModal();
        renderBoard();
      });
    });
  }

  function finishMulliganAndProceed() {
    if (!state || state.phase !== "mulligan") return;
    $("mulligan-modal").classList.add("hidden");
    E.finishMulligan(state, AI.performMulligan);
    afterStateChange();
  }

  // ==================== MAIN BOARD RENDERING ====================
  function sortHandCards(hand) {
    return hand.slice().sort((a, b) => {
      const da = DATA.getCardDef(a.cardId);
      const db = DATA.getCardDef(b.cardId);
      const typeOrder = { weather: 0, special: 1, unit: 2 };
      if (typeOrder[da.type] !== typeOrder[db.type]) {
        return typeOrder[da.type] - typeOrder[db.type];
      }
      if (da.hero !== db.hero) return da.hero ? -1 : 1;
      return (db.strength || 0) - (da.strength || 0);
    });
  }

  function renderGems(containerEl, count) {
    let html = "";
    for (let i = 0; i < 2; i++) {
      const src = i < count ? "assets/icons/icon_gem_on.webp" : "assets/icons/icon_gem_off.webp";
      html += `<img class="gem-icon" src="${src}" alt="${i < count ? "保有寶石" : "已失寶石"}">`;
    }
    containerEl.innerHTML = html;
  }

  function renderBoard() {
    if (!state) return;

    const p = state.players.player;
    const a = state.players.ai;
    const pFac = DATA.FACTIONS[p.factionId];
    const aFac = DATA.FACTIONS[a.factionId];
    const pTotal = E.getTotalScore(state, "player");
    const aTotal = E.getTotalScore(state, "ai");

    // AI HUD
    $("ai-shield").src = aFac.shield;
    $("ai-faction-name").textContent = aFac.nameZh;
    const diffMeta = DIFF_OPTIONS.find(d => d.id === state.difficulty);
    $("ai-diff-tag").textContent = `${diffMeta ? diffMeta.nameZh : "普通"} AI`;
    $("ai-hand-count").textContent = a.hand.length;
    $("ai-deck-count").textContent = a.deck.length;
    $("ai-grave-count").textContent = a.grave.length;
    $("ai-total-score").textContent = aTotal;
    $("ai-total-score").classList.toggle("leading", aTotal > pTotal);
    $("ai-passed-badge").classList.toggle("hidden", !a.passed);
    $("ai-hud").classList.toggle("active-turn", state.phase === "playing" && state.activeSide === "ai");
    renderGems($("ai-gems"), a.gems);

    const aLeaderDef = DATA.getCardDef(a.leaderId);
    $("ai-leader-img").src = aLeaderDef.img;
    $("btn-ai-leader").classList.toggle("used", a.leaderUsed);
    $("ai-leader-tag").textContent = a.leaderUsed ? "已用" : "領袖";

    // Player HUD
    $("player-shield").src = pFac.shield;
    $("player-faction-name").textContent = pFac.nameZh;
    $("player-hand-count").textContent = p.hand.length;
    $("player-deck-count").textContent = p.deck.length;
    $("player-grave-count").textContent = p.grave.length;
    $("player-total-score").textContent = pTotal;
    $("player-total-score").classList.toggle("leading", pTotal > aTotal);
    $("player-passed-badge").classList.toggle("hidden", !p.passed);
    $("player-hud").classList.toggle("active-turn", state.phase === "playing" && state.activeSide === "player");
    renderGems($("player-gems"), p.gems);

    const pLeaderDef = DATA.getCardDef(p.leaderId);
    $("player-leader-img").src = pLeaderDef.img;
    const leaderCheck = E.canUseLeader(state, "player");
    const leaderReadyNow = state.phase === "playing" && state.activeSide === "player" && leaderCheck.ok && !state.pendingAction;
    $("btn-player-leader").classList.toggle("used", p.leaderUsed);
    $("btn-player-leader").classList.toggle("ready-glow", leaderReadyNow);
    $("player-leader-tag").textContent = p.leaderUsed ? "已用" : (leaderReadyNow ? "可發動" : "領袖");

    // Pass button state
    const canAct = state.phase === "playing" && state.activeSide === "player" && !p.passed && !state.pendingAction;
    $("btn-pass").disabled = !canAct;
    if (!canAct) resetPassConfirm();

    // Center strip: round, turn, weather
    $("round-pill").textContent = `第 ${state.round} 局`;
    $("desktop-round-info").textContent = `第 ${state.round} 局`;
    const turnEl = $("turn-status");
    turnEl.classList.remove("is-player", "is-ai");
    if (state.phase === "playing") {
      if (state.activeSide === "player") {
        turnEl.textContent = a.passed ? "輪到你（對手已讓）" : "輪到你出牌";
        turnEl.classList.add("is-player");
      } else {
        turnEl.textContent = "AI 思考中…";
        turnEl.classList.add("is-ai");
      }
    } else if (state.phase === "mulligan") {
      turnEl.textContent = "開局換牌";
    } else if (state.phase === "choose_first") {
      turnEl.textContent = "決定先手";
    } else if (state.phase === "round_end") {
      turnEl.textContent = "本局結算";
    } else if (state.phase === "match_end") {
      turnEl.textContent = "對決結束";
    }

    renderWeatherStrip();
    renderAllRows();
    renderTargetGuide();
    renderHand();
    renderLogs();
  }

  function renderWeatherStrip() {
    const strip = $("weather-strip");
    const active = [];
    if (state.weather.frost) active.push({ key: "frost", label: "冰霜", icon: "assets/icons/card_weather_frost.webp", card: state.weather.frost });
    if (state.weather.fog) active.push({ key: "fog", label: "濃霧", icon: "assets/icons/card_weather_fog.webp", card: state.weather.fog });
    if (state.weather.rain) active.push({ key: "rain", label: "大雨", icon: "assets/icons/card_weather_rain.webp", card: state.weather.rain });

    if (active.length === 0) {
      strip.innerHTML = `<span class="weather-none">☀ 晴朗</span>`;
      return;
    }

    strip.innerHTML = active.map(w => `
      <button type="button" class="weather-badge ${w.key}" data-weather-cid="${w.card.cardId}">
        <img src="${w.icon}" alt="">
        <span>${w.label}</span>
      </button>
    `).join("");

    strip.querySelectorAll("[data-weather-cid]").forEach(btn => {
      btn.addEventListener("click", () => {
        openInspector({ def: DATA.getCardDef(Number(btn.dataset.weatherCid)) });
      });
    });
  }

  function renderAllRows() {
    const decoyTargets =
      targetMode && targetMode.type === "decoy"
        ? new Set(E.getDecoyTargets(state, "player").map(t => t.card.uid))
        : null;

    const validHornRows =
      targetMode && targetMode.type === "horn"
        ? new Set(E.getValidHornRows(state, "player"))
        : null;

    for (const side of ["ai", "player"]) {
      for (const rk of E.ROW_KEYS) {
        const row = state.players[side].rows[rk];
        const rowScore = E.getRowScore(state, side, rk);
        $(`score-${side}-${rk}`).textContent = rowScore;

        // Horn indicator
        const hornEl = $(`horn-${side}-${rk}`);
        const hornActive = E.getRowHornActive(state, side, rk);
        hornEl.classList.toggle("active", hornActive);
        if (row.hornCard || row.leaderHorn) {
          hornEl.innerHTML = `<img src="assets/icons/card_ability_horn.webp" alt="號角生效">`;
        } else if (hornActive) {
          hornEl.innerHTML = `<img src="assets/icons/card_ability_horn.webp" alt="丹德里恩號角">`;
        } else {
          hornEl.innerHTML = "";
        }

        // Weather overlay
        const ov = $(`weather-ov-${side}-${rk}`);
        ov.className = "row-weather-overlay";
        if (rk === "close" && state.weather.frost) ov.classList.add("frost");
        else if (rk === "ranged" && state.weather.fog) ov.classList.add("fog");
        else if (rk === "siege" && state.weather.rain) ov.classList.add("rain");
        else ov.classList.add("hidden");

        // Target highlight on player rows
        const rowContainer = document.querySelector(`.battle-row[data-side="${side}"][data-row="${rk}"]`);
        let isValidRowTarget = false;
        if (side === "player" && targetMode) {
          if ((targetMode.type === "agile" || targetMode.type === "agile_revive") && (rk === "close" || rk === "ranged")) {
            isValidRowTarget = true;
          } else if (targetMode.type === "horn" && validHornRows && validHornRows.has(rk)) {
            isValidRowTarget = true;
          }
        }
        rowContainer.classList.toggle("target-valid", isValidRowTarget);

        // Render cards in lane
        const lane = $(`lane-${side}-${rk}`);
        lane.innerHTML = row.cards.map(card => {
          const def = DATA.getCardDef(card.cardId);
          const eff = E.getCardEffectiveStrength(state, side, rk, card);
          const isDecoyTarget = side === "player" && decoyTargets && decoyTargets.has(card.uid);

          let pillClass = "";
          if (def.hero) pillClass = "hero";
          else if (!card.isDecoy && eff > def.strength) pillClass = "buffed";
          else if (!card.isDecoy && eff < def.strength) pillClass = "debuffed";

          const abIcon = card.isDecoy
            ? DATA.ABILITIES.decoy.icon
            : DATA.getPrimaryAbilityIcon(def);

          return `
            <button type="button"
              class="board-card ${def.hero ? "is-hero" : ""} ${card.isDecoy ? "is-decoy" : ""} ${isDecoyTarget ? "target-card" : ""}"
              data-board-side="${side}"
              data-board-row="${rk}"
              data-board-uid="${card.uid}"
              title="${escapeHtml(def.nameZh)}">
              <img class="board-card-img" src="${def.img}" alt="${escapeHtml(def.nameZh)}">
              ${card.isDecoy ? "" : `<span class="card-str-pill ${pillClass}">${eff}</span>`}
              ${abIcon ? `<img class="card-ab-dot" src="${abIcon}" alt="">` : ""}
            </button>
          `;
        }).join("");

        // Bind card clicks
        lane.querySelectorAll(".board-card").forEach(btn => {
          btn.addEventListener("click", ev => {
            const uid = btn.dataset.boardUid;
            const bSide = btn.dataset.boardSide;
            const bRow = btn.dataset.boardRow;

            // If targeting Decoy on a valid player card
            if (targetMode && targetMode.type === "decoy" && bSide === "player" && decoyTargets && decoyTargets.has(uid)) {
              ev.stopPropagation();
              executePlayerCardPlay(targetMode.uid, { decoyTargetUid: uid });
              return;
            }

            // If targeting a row (agile / horn), let row click handle it!
            if (targetMode && (targetMode.type === "agile" || targetMode.type === "agile_revive" || targetMode.type === "horn") && bSide === "player") {
              return;
            }

            ev.stopPropagation();
            const cardObj = state.players[bSide].rows[bRow].cards.find(c => c.uid === uid);
            if (cardObj) {
              const def = DATA.getCardDef(cardObj.cardId);
              const eff = E.getCardEffectiveStrength(state, bSide, bRow, cardObj);
              openInspector({ def, effectiveStrength: cardObj.isDecoy ? null : eff });
            }
          });
        });
      }
    }
  }

  function renderTargetGuide() {
    const bar = $("target-guide-bar");
    if (!targetMode) {
      bar.classList.add("hidden");
      return;
    }
    bar.classList.remove("hidden");
    const cancelBtn = $("btn-cancel-target");
    if (targetMode.type === "agile") {
      $("target-guide-text").textContent = `請點擊我方「近戰列」或「遠程列」部署「${targetMode.def.nameZh}」`;
      cancelBtn.classList.remove("hidden");
    } else if (targetMode.type === "agile_revive") {
      $("target-guide-text").textContent = `醫護復活：請點擊我方「近戰列」或「遠程列」部署「${targetMode.def.nameZh}」`;
      cancelBtn.classList.add("hidden");
    } else if (targetMode.type === "horn") {
      $("target-guide-text").textContent = `請點擊我方尚未有號角的戰列，施放「指揮號角」`;
      cancelBtn.classList.remove("hidden");
    } else if (targetMode.type === "decoy") {
      $("target-guide-text").textContent = `請點擊我方場上發光的非英雄單位，以「誘餌」將其收回手牌`;
      cancelBtn.classList.remove("hidden");
    }
  }

  function renderHand() {
    const tray = $("player-hand");
    const p = state.players.player;
    const isPlayerTurn = state.phase === "playing" && state.activeSide === "player" && !p.passed && !state.pendingAction;

    // Validate selectedHandUid still exists
    if (selectedHandUid && !p.hand.some(c => c.uid === selectedHandUid)) {
      selectedHandUid = null;
    }

    if (p.hand.length === 0) {
      tray.innerHTML = `<div class="hand-empty-msg">手牌已出盡</div>`;
      $("hand-action-bar").classList.add("hidden");
      return;
    }

    const sorted = sortHandCards(p.hand);
    tray.innerHTML = sorted.map(card => {
      const def = DATA.getCardDef(card.cardId);
      const isSel = card.uid === selectedHandUid;
      const playCheck = isPlayerTurn ? E.canPlayCard(state, "player", card) : { ok: false };
      const rowInfo = DATA.ROWS[def.row];
      const abIcon = DATA.getPrimaryAbilityIcon(def);

      let strHtml = "";
      if (def.type === "unit") {
        strHtml = `<span class="card-str-pill ${def.hero ? "hero" : ""}">${def.strength}</span>`;
      }

      return `
        <button type="button"
          class="hand-card ${def.hero ? "is-hero" : ""} ${isSel ? "selected" : ""} ${isPlayerTurn && !playCheck.ok ? "unplayable" : ""}"
          data-hand-uid="${card.uid}">
          <img class="hand-card-img" src="${def.img}" alt="${escapeHtml(def.nameZh)}">
          ${strHtml}
          ${rowInfo ? `<img class="hand-card-row" src="${rowInfo.icon}" alt="${rowInfo.shortZh}">` : ""}
          ${abIcon ? `<img class="hand-card-ab" src="${abIcon}" alt="">` : ""}
          <div class="hand-card-name">${escapeHtml(def.nameZh)}</div>
        </button>
      `;
    }).join("");

    tray.querySelectorAll(".hand-card").forEach(btn => {
      btn.addEventListener("click", () => {
        const uid = btn.dataset.handUid;
        targetMode = null;
        if (selectedHandUid === uid) {
          selectedHandUid = null;
        } else {
          selectedHandUid = uid;
        }
        renderBoard();
      });
    });

    // Selected card quick action bar
    const bar = $("hand-action-bar");
    if (!selectedHandUid) {
      bar.classList.add("hidden");
      return;
    }

    const selCard = p.hand.find(c => c.uid === selectedHandUid);
    if (!selCard) {
      bar.classList.add("hidden");
      return;
    }
    const def = DATA.getCardDef(selCard.cardId);
    const playCheck = E.canPlayCard(state, "player", selCard);
    const abs = DATA.getAbilityListForCard(def).map(a => a.nameZh).join("・");
    const rowShort = DATA.ROWS[def.row] ? DATA.ROWS[def.row].shortZh : "";

    $("sel-card-name").textContent = `${def.nameZh}${def.type === "unit" ? `（戰力 ${def.strength}）` : ""}`;
    $("sel-card-summary").textContent = playCheck.ok
      ? `${rowShort}${abs ? `｜${abs}` : "｜無特殊能力"}`
      : `無法打出：${playCheck.reason}`;

    const playBtn = $("btn-play-selected");
    playBtn.disabled = !isPlayerTurn || !playCheck.ok;
    if (def.row === "agile") playBtn.textContent = "選擇戰列";
    else if (def.abilities.includes("decoy")) playBtn.textContent = "選擇目標";
    else if (def.type === "special" && def.abilities.includes("horn")) playBtn.textContent = "選擇號角列";
    else playBtn.textContent = "打出此牌";

    bar.classList.remove("hidden");
  }

  function renderLogs() {
    if (!state) return;
    const latest = state.log[0];
    $("live-ticker-text").textContent = latest ? `[R${latest.round}] ${latest.text}` : "準備開戰…";

    const html = state.log.map(entry => `
      <div class="log-item type-${entry.type}">
        <span class="log-round-tag">[R${entry.round}]</span>${escapeHtml(entry.text)}
      </div>
    `).join("");

    $("desktop-log-list").innerHTML = html;
    $("mobile-log-list").innerHTML = html;
  }

  // ==================== CARD PLAY & TARGETING ====================
  function triggerPlaySelectedCard(uid) {
    if (!state || state.phase !== "playing" || state.activeSide !== "player" || state.pendingAction) return;
    const card = state.players.player.hand.find(c => c.uid === uid);
    if (!card) return;
    const check = E.canPlayCard(state, "player", card);
    if (!check.ok) return;

    const def = DATA.getCardDef(card.cardId);
    resetPassConfirm();

    if (def.type === "unit" && def.row === "agile") {
      targetMode = { type: "agile", uid: card.uid, def };
      selectedHandUid = null;
      renderBoard();
      return;
    }
    if (def.type === "special" && def.abilities.includes("horn")) {
      targetMode = { type: "horn", uid: card.uid, def };
      selectedHandUid = null;
      renderBoard();
      return;
    }
    if (def.abilities.includes("decoy")) {
      targetMode = { type: "decoy", uid: card.uid, def };
      selectedHandUid = null;
      renderBoard();
      return;
    }

    executePlayerCardPlay(card.uid, {});
  }

  function executePlayerCardPlay(uid, options) {
    targetMode = null;
    selectedHandUid = null;
    resetPassConfirm();
    E.playCard(state, "player", uid, options);
    afterStateChange();
  }

  // ==================== BIG CARD INSPECTOR ====================
  function openInspector({ def, effectiveStrength = null, handUid = null, isPlayerLeader = false }) {
    if (!def) return;
    const frame = $("inspect-card-frame");
    frame.classList.toggle("is-hero", !!def.hero);
    $("inspect-img").src = def.img;
    $("inspect-img").alt = def.nameZh;

    const powerBadge = $("inspect-power-badge");
    if (def.type === "unit") {
      powerBadge.classList.remove("hidden", "hero", "buffed", "debuffed");
      const shown = effectiveStrength !== null ? effectiveStrength : def.strength;
      powerBadge.textContent = shown;
      if (def.hero) powerBadge.classList.add("hero");
      else if (shown > def.strength) powerBadge.classList.add("buffed");
      else if (shown < def.strength) powerBadge.classList.add("debuffed");
    } else {
      powerBadge.classList.add("hidden");
    }

    const rowInfo = DATA.ROWS[def.row];
    const rowIcon = $("inspect-row-icon");
    if (rowInfo && rowInfo.icon) {
      rowIcon.src = rowInfo.icon;
      rowIcon.classList.remove("hidden");
    } else {
      rowIcon.classList.add("hidden");
    }

    $("inspect-name-zh").textContent = def.nameZh;
    $("inspect-name-en").textContent = def.nameEn;

    // Tags
    const tags = [];
    if (DATA.FACTIONS[def.deck]) tags.push(DATA.FACTIONS[def.deck].nameZh);
    else if (def.deck === "neutral") tags.push("中立");
    else if (def.deck === "special") tags.push("特殊牌");
    else if (def.deck === "weather") tags.push("天氣牌");

    if (rowInfo) tags.push(rowInfo.nameZh);
    if (def.type === "unit") {
      if (effectiveStrength !== null && effectiveStrength !== def.strength) {
        tags.push(`目前戰力 ${effectiveStrength}（基礎 ${def.strength}）`);
      } else {
        tags.push(`基礎戰力 ${def.strength}`);
      }
    }
    if (def.hero) tags.push("英雄免疫");

    $("inspect-tags").innerHTML = tags.map(t => `<span class="inspect-tag">${escapeHtml(t)}</span>`).join("");

    // Abilities
    const abList = DATA.getAbilityListForCard(def);
    const abBox = $("inspect-abilities");
    if (abList.length === 0) {
      abBox.innerHTML = `<div class="inspect-ab-item"><div><strong>一般單位</strong><p>無額外特殊能力，純粹提供基礎戰力。</p></div></div>`;
    } else {
      abBox.innerHTML = abList.map(ab => `
        <div class="inspect-ab-item">
          <img src="${ab.icon}" alt="">
          <div>
            <strong>${escapeHtml(ab.nameZh)}</strong>
            <p>${escapeHtml(ab.descZh)}</p>
          </div>
        </div>
      `).join("");
    }

    // Extra note
    const noteEl = $("inspect-note");
    if (def.noteZh) {
      noteEl.textContent = def.noteZh;
      noteEl.classList.remove("hidden");
    } else {
      noteEl.classList.add("hidden");
    }

    // Action buttons inside inspector
    const actBox = $("inspect-actions");
    actBox.innerHTML = "";
    if (handUid && state && state.phase === "playing" && state.activeSide === "player" && !state.pendingAction) {
      const cardObj = state.players.player.hand.find(c => c.uid === handUid);
      if (cardObj) {
        const check = E.canPlayCard(state, "player", cardObj);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn-primary-lg";
        btn.disabled = !check.ok;
        btn.textContent = check.ok ? "打出此牌" : `無法打出（${check.reason}）`;
        btn.addEventListener("click", () => {
          $("inspect-modal").classList.add("hidden");
          triggerPlaySelectedCard(handUid);
        });
        actBox.appendChild(btn);
      }
    } else if (isPlayerLeader && state) {
      const isTurn = state.phase === "playing" && state.activeSide === "player" && !state.pendingAction;
      const check = E.canUseLeader(state, "player");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn-primary-lg";
      btn.disabled = !isTurn || !check.ok;
      if (state.players.player.leaderUsed) {
        btn.textContent = "本場已使用過領袖能力";
      } else if (!isTurn) {
        btn.textContent = "需於你的回合發動";
      } else if (!check.ok) {
        btn.textContent = `目前無法發動（${check.reason}）`;
      } else {
        btn.textContent = "發動領袖能力（每場一次）";
      }
      btn.addEventListener("click", () => {
        $("inspect-modal").classList.add("hidden");
        resetPassConfirm();
        targetMode = null;
        selectedHandUid = null;
        E.activateLeader(state, "player");
        afterStateChange();
      });
      actBox.appendChild(btn);
    }

    $("inspect-modal").classList.remove("hidden");
  }

  // ==================== GRAVEYARD & PENDING PICKERS ====================
  function openGraveViewer(side) {
    if (!state) return;
    const grave = state.players[side].grave;
    $("picker-title").textContent = side === "player" ? "我方墓地" : "AI 對手墓地";
    $("picker-sub").textContent = grave.length ? `共 ${grave.length} 張牌，點擊可查看大圖與說明。` : "墓地目前為空。";
    $("btn-close-picker").classList.remove("hidden");

    const grid = $("picker-grid");
    if (grave.length === 0) {
      grid.innerHTML = `<div class="hand-empty-msg">尚無進入墓地的卡牌</div>`;
    } else {
      grid.innerHTML = grave.slice().reverse().map(card => {
        const def = DATA.getCardDef(card.cardId);
        const strBadge = def.type === "unit"
          ? `<span class="card-str-pill ${def.hero ? "hero" : ""}">${def.strength}</span>`
          : "";
        return `
          <div class="picker-card ${def.hero ? "is-hero" : ""}" data-grave-cid="${def.id}">
            <div class="picker-card-art-wrap">
              <img class="art" src="${def.img}" alt="${escapeHtml(def.nameZh)}">
              ${strBadge}
            </div>
            <div class="picker-card-foot">
              <div class="picker-card-name">${escapeHtml(def.nameZh)}</div>
              <div class="picker-card-meta">${DATA.ROWS[def.row] ? DATA.ROWS[def.row].shortZh : ""}</div>
            </div>
          </div>
        `;
      }).join("");

      grid.querySelectorAll("[data-grave-cid]").forEach(el => {
        el.addEventListener("click", () => {
          openInspector({ def: DATA.getCardDef(Number(el.dataset.graveCid)) });
        });
      });
    }
    $("picker-modal").classList.remove("hidden");
  }

  function openPendingActionUI() {
    const pa = state.pendingAction;
    if (!pa) return;

    if (pa.type === "agile_revive") {
      targetMode = {
        type: "agile_revive",
        uid: pa.card.uid,
        def: DATA.getCardDef(pa.card.cardId)
      };
      renderBoard();
      return;
    }

    const isMedic = pa.type === "medic";
    $("picker-title").textContent = isMedic ? "醫護能力：選擇復活單位" : "恩希爾・無情者：掠奪對手墓地";
    $("picker-sub").textContent = isMedic
      ? "請從我方墓地選擇 1 張非英雄單位立即上陣（點擊右上 ? 可查看詳情）。"
      : "請從對手墓地選擇 1 張非英雄單位直接加入我方手牌（點擊右上 ? 可查看詳情）。";
    $("btn-close-picker").classList.add("hidden"); // Mandatory choice

    const grid = $("picker-grid");
    grid.innerHTML = pa.candidates.map(card => {
      const def = DATA.getCardDef(card.cardId);
      const abNames = def.abilities.map(a => (DATA.ABILITIES[a] ? DATA.ABILITIES[a].nameZh : "")).filter(Boolean).join("・");
      return `
        <div class="picker-card" data-pick-uid="${card.uid}">
          <div class="picker-card-art-wrap">
            <img class="art" src="${def.img}" alt="${escapeHtml(def.nameZh)}">
            <span class="card-str-pill">${def.strength}</span>
            <button type="button" class="picker-inspect-btn" data-pick-inspect="${def.id}" title="查看詳情">?</button>
          </div>
          <div class="picker-card-foot">
            <div class="picker-card-name">${escapeHtml(def.nameZh)}</div>
            <div class="picker-card-meta">${DATA.ROWS[def.row].shortZh}${abNames ? `・${abNames}` : ""}</div>
          </div>
        </div>
      `;
    }).join("");

    grid.querySelectorAll("[data-pick-inspect]").forEach(btn => {
      btn.addEventListener("click", ev => {
        ev.stopPropagation();
        openInspector({ def: DATA.getCardDef(Number(btn.dataset.pickInspect)) });
      });
    });

    grid.querySelectorAll("[data-pick-uid]").forEach(el => {
      el.addEventListener("click", () => {
        const uid = el.dataset.pickUid;
        $("picker-modal").classList.add("hidden");
        E.resolvePendingAction(state, { uid });
        afterStateChange();
      });
    });

    $("picker-modal").classList.remove("hidden");
  }

  // ==================== STATE FLOW & AI LOOP ====================
  function afterStateChange() {
    clearAiTimer();
    renderBoard();

    if (!state) return;

    if (state.phase === "choose_first") {
      $("scoiatael-modal").classList.remove("hidden");
      return;
    }

    if (state.pendingAction && state.pendingAction.side === "player") {
      openPendingActionUI();
      return;
    }

    if (state.phase === "round_end") {
      showRoundEndModal();
      return;
    }

    if (state.phase === "match_end") {
      showMatchEndModal();
      return;
    }

    if (state.phase === "playing" && state.activeSide === "ai") {
      aiTurnTimer = setTimeout(() => {
        aiTurnTimer = null;
        if (!state || state.phase !== "playing" || state.activeSide !== "ai") return;
        AI.executeTurn(state);
        afterStateChange();
      }, 750);
    }
  }

  function showRoundEndModal() {
    const b = state.lastBanner || { title: "本局結束", subtitle: "" };
    $("round-banner-title").textContent = b.title;
    $("round-banner-sub").textContent = b.subtitle;

    const gemsRow = $("round-banner-gems");
    gemsRow.innerHTML = `
      <div class="banner-gem-side">
        <span>你（${DATA.FACTIONS[state.players.player.factionId].nameZh}）</span>
        <div class="gem-pair" id="banner-p-gems"></div>
      </div>
      <div class="banner-gem-side">
        <span>AI（${DATA.FACTIONS[state.players.ai.factionId].nameZh}）</span>
        <div class="gem-pair" id="banner-a-gems"></div>
      </div>
    `;
    renderGems($("banner-p-gems"), state.players.player.gems);
    renderGems($("banner-a-gems"), state.players.ai.gems);
    $("round-modal").classList.remove("hidden");
  }

  function showMatchEndModal() {
    const b = state.lastBanner || { title: "對決結束", subtitle: "" };
    $("match-end-title").textContent = b.title;
    $("match-end-sub").textContent =
      state.winner === "player"
        ? "精湛的牌差與局勢掌控，這場酒館昆特牌由你奪勝！"
        : state.winner === "ai"
        ? "AI 在這場對局略勝一籌，不妨調整讓局節奏再挑戰一次！"
        : "雙方勢均力敵，最終以平手收場！";

    const tbody = $("match-end-tbody");
    tbody.innerHTML = state.roundHistory.map(r => {
      const resLabel = r.winner === "player" ? "你勝" : r.winner === "ai" ? "AI 勝" : "平手";
      return `<tr><td>第 ${r.round} 局</td><td>${r.playerScore}</td><td>${r.aiScore}</td><td>${resLabel}</td></tr>`;
    }).join("");

    $("match-end-modal").classList.remove("hidden");
  }

  // ==================== EVENT BINDINGS ====================
  function bindEvents() {
    // Setup screen
    $("btn-preview-deck").addEventListener("click", () => openDeckPreview(setupPlayerFaction));
    $("btn-open-rules-setup").addEventListener("click", () => $("rules-modal").classList.remove("hidden"));
    $("btn-start-match").addEventListener("click", () => {
      startNewMatch(setupPlayerFaction, setupAiFaction, setupDifficulty);
    });

    // Mulligan
    $("btn-finish-mulligan").addEventListener("click", finishMulliganAndProceed);

    // Scoia'tael first-turn choice
    $("btn-go-first").addEventListener("click", () => {
      $("scoiatael-modal").classList.add("hidden");
      E.startRound1WithStarter(state, "player");
      afterStateChange();
    });
    $("btn-go-second").addEventListener("click", () => {
      $("scoiatael-modal").classList.add("hidden");
      E.startRound1WithStarter(state, "ai");
      afterStateChange();
    });

    // Player board row clicks (for Agile & Commander's Horn targeting)
    document.querySelectorAll('.battle-row[data-side="player"]').forEach(rowEl => {
      rowEl.addEventListener("click", () => {
        if (!targetMode) return;
        const rk = rowEl.dataset.row;

        if (targetMode.type === "agile" && (rk === "close" || rk === "ranged")) {
          executePlayerCardPlay(targetMode.uid, { targetRow: rk });
        } else if (targetMode.type === "agile_revive" && (rk === "close" || rk === "ranged")) {
          targetMode = null;
          E.resolvePendingAction(state, { rowKey: rk });
          afterStateChange();
        } else if (targetMode.type === "horn") {
          const valid = E.getValidHornRows(state, "player");
          if (valid.includes(rk)) {
            executePlayerCardPlay(targetMode.uid, { targetRow: rk });
          }
        }
      });
    });

    $("btn-cancel-target").addEventListener("click", () => {
      targetMode = null;
      renderBoard();
    });

    // Selected hand card bar
    $("btn-play-selected").addEventListener("click", () => {
      if (selectedHandUid) triggerPlaySelectedCard(selectedHandUid);
    });
    $("btn-inspect-selected").addEventListener("click", () => {
      if (!selectedHandUid || !state) return;
      const card = state.players.player.hand.find(c => c.uid === selectedHandUid);
      if (card) {
        openInspector({ def: DATA.getCardDef(card.cardId), handUid: card.uid });
      }
    });
    $("btn-clear-selected").addEventListener("click", () => {
      selectedHandUid = null;
      renderBoard();
    });

    // Leaders
    $("btn-player-leader").addEventListener("click", () => {
      if (!state) return;
      openInspector({ def: DATA.getCardDef(state.players.player.leaderId), isPlayerLeader: true });
    });
    $("btn-ai-leader").addEventListener("click", () => {
      if (!state) return;
      openInspector({ def: DATA.getCardDef(state.players.ai.leaderId), isPlayerLeader: false });
    });

    // Graveyards
    $("btn-player-grave").addEventListener("click", () => openGraveViewer("player"));
    $("btn-ai-grave").addEventListener("click", () => openGraveViewer("ai"));

    // Pass button (2-step confirm on mobile/desktop to avoid misclicks)
    $("btn-pass").addEventListener("click", () => {
      if (!state || state.phase !== "playing" || state.activeSide !== "player" || state.pendingAction) return;
      if (!passConfirming) {
        passConfirming = true;
        const btn = $("btn-pass");
        btn.classList.add("confirming");
        btn.innerHTML = "確定<br>放棄？";
        passConfirmTimer = setTimeout(resetPassConfirm, 3200);
      } else {
        resetPassConfirm();
        targetMode = null;
        selectedHandUid = null;
        E.passTurn(state, "player", false);
        afterStateChange();
      }
    });

    // Tools & Modals
    $("btn-open-log").addEventListener("click", () => $("log-modal").classList.remove("hidden"));
    $("live-ticker").addEventListener("click", () => $("log-modal").classList.remove("hidden"));
    $("btn-close-log").addEventListener("click", () => $("log-modal").classList.add("hidden"));

    $("btn-open-rules").addEventListener("click", () => $("rules-modal").classList.remove("hidden"));
    $("btn-close-rules").addEventListener("click", () => $("rules-modal").classList.add("hidden"));

    $("btn-close-inspect").addEventListener("click", () => $("inspect-modal").classList.add("hidden"));
    $("btn-close-picker").addEventListener("click", () => $("picker-modal").classList.add("hidden"));

    // Backdrop click closes passive modals
    ["inspect-modal", "log-modal", "rules-modal"].forEach(id => {
      $(id).addEventListener("click", ev => {
        if (ev.target.id === id) $(id).classList.add("hidden");
      });
    });
    $("picker-modal").addEventListener("click", ev => {
      if (ev.target.id === "picker-modal" && !$("btn-close-picker").classList.contains("hidden")) {
        $("picker-modal").classList.add("hidden");
      }
    });

    // Return to setup
    $("btn-back-setup").addEventListener("click", () => {
      clearAiTimer();
      resetPassConfirm();
      selectedHandUid = null;
      targetMode = null;
      $("game-screen").classList.add("hidden");
      $("setup-screen").classList.remove("hidden");
      renderSetupScreen();
    });

    // Round end -> next round
    $("btn-next-round").addEventListener("click", () => {
      $("round-modal").classList.add("hidden");
      E.startNextRound(state);
      afterStateChange();
    });

    // Match end buttons
    $("btn-rematch").addEventListener("click", () => {
      startNewMatch(
        state.players.player.factionId,
        setupAiFaction === "random" ? "random" : state.players.ai.factionId,
        state.difficulty
      );
    });
    $("btn-return-setup").addEventListener("click", () => {
      $("match-end-modal").classList.add("hidden");
      $("game-screen").classList.add("hidden");
      $("setup-screen").classList.remove("hidden");
      renderSetupScreen();
    });
  }

  // Initialize
  renderSetupScreen();
  bindEvents();
})();
