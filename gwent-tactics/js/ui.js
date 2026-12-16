/* ==========================================================================
   GWENT TACTICS — Main UI Controller, 2-Row Battlefield, Targeting, Advisor,
   Post-Match Review, Sandbox Mode & Isolated Firebase Cloud Sync (v1.0.0)
   ========================================================================== */
(function (global) {
  "use strict";

  const FONT_SCALE_KEY = "gt2r_font_scale";
  const BOARD_ZOOM_KEY = "gt2r_board_zoom";
  const ADVISOR_KEY = "gt2r_advisor_on";
  const SETUP_PREFS_KEY = "gt2r_setup_prefs";
  const SAVED_MATCH_KEY = "gt2r_saved_match";
  const HISTORY_KEY = "gt2r_match_history";
  const AUTH_HINT_KEY = "gt2r_sync_authed";

  const FIREBASE_CONFIG = {
    apiKey: "AIzaSyA8_Wk-3NerdBL0s7pYtuAT3pXIe30BHAg",
    authDomain: "web-app-885cf.firebaseapp.com",
    projectId: "web-app-885cf",
    storageBucket: "web-app-885cf.firebasestorage.app",
    messagingSenderId: "440715285538",
    appId: "1:440715285538:web:ff86f34d3e200c504c267b",
    measurementId: "G-ZQ3CD1TYNB"
  };

  const getData = () => global.GwentData;
  const getAssets = () => global.GwentAssets;
  const getE = () => global.GwentEngine;
  const getAI = () => global.GwentAI;
  const getAudio = () => global.GwentAudio;
  const getFX = () => global.GwentFX;
  const getQI = () => global.GwentQuickInfo;
  const getCodex = () => global.CardCodex;
  const getWS = () => global.DeckWorkshop;

  const $ = id => document.getElementById(id);

  // Setup state
  let prefs = {
    playerFaction: "ironbound",
    playerLeaderId: "ldr_aldric",
    playerStratagemId: "strat_bastion",
    playerDeckSource: "starter", // "starter" or custom deck id
    aiFaction: "shadow",
    aiDifficulty: "normal"
  };

  // Interactive play state
  let selectedHandIndex = -1;
  let pendingPlacement = null; // { type: 'card'|'order'|'leader', handIndex, row, insertIndex, targetType, unitUid }
  let advisorEnabled = false;
  let aiTurnTimer = null;

  // Firebase state
  let firebaseApi = null;
  let cloudRef = null;
  let stopCloudListener = null;

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(SETUP_PREFS_KEY);
      if (raw) Object.assign(prefs, JSON.parse(raw));
      advisorEnabled = localStorage.getItem(ADVISOR_KEY) === "1";
      const z = localStorage.getItem(BOARD_ZOOM_KEY) || "1";
      document.body.setAttribute("data-board-zoom", z);
    } catch (e) {}
  }

  function savePrefs() {
    try {
      localStorage.setItem(SETUP_PREFS_KEY, JSON.stringify(prefs));
    } catch (e) {}
  }

  function setFontScale(val) {
    document.body.setAttribute("data-font-scale", val);
    try { localStorage.setItem(FONT_SCALE_KEY, val); } catch (e) {}
    document.querySelectorAll(".fs-btn").forEach(b => b.classList.toggle("active", b.dataset.fs === val));
  }

  function setBoardZoom(val) {
    document.body.setAttribute("data-board-zoom", val);
    try { localStorage.setItem(BOARD_ZOOM_KEY, val); } catch (e) {}
    document.querySelectorAll(".bz-btn").forEach(b => b.classList.toggle("active", b.dataset.bz === val));
  }

  // ==================== SETUP SCREEN ====================
  function renderSetupScreen() {
    const D = getData();
    const A = getAssets();
    const fGrid = $("setup-factions-grid");
    if (fGrid) {
      fGrid.innerHTML = D.FACTIONS.map(f => `
        <button type="button" class="faction-card ${prefs.playerFaction === f.id ? "selected" : ""}" data-fid="${f.id}" style="--f-color:${f.color}">
          <img src="${A.getFactionEmblemUrl(f.id)}" alt="${f.nameZh}" class="faction-emblem">
          <div class="faction-name">${f.nameZh}</div>
          <div class="faction-arch">${f.archetype}</div>
        </button>
      `).join("");
      fGrid.querySelectorAll(".faction-card").forEach(btn => {
        btn.addEventListener("click", () => {
          prefs.playerFaction = btn.dataset.fid;
          const st = D.STARTER_DECKS[prefs.playerFaction];
          prefs.playerLeaderId = st.leaderId;
          prefs.playerStratagemId = st.stratagemId;
          prefs.playerDeckSource = "starter";
          savePrefs();
          renderSetupScreen();
        });
      });
    }

    const curFaction = D.getFactionById(prefs.playerFaction);
    const fInfo = $("setup-faction-detail");
    if (fInfo && curFaction) {
      fInfo.innerHTML = `<strong>${curFaction.nameZh}（${curFaction.nameEn}）</strong>：${curFaction.summary}`;
    }

    // Leaders for selected faction
    const lRow = $("setup-leaders-row");
    if (lRow) {
      const fLeaders = D.LEADERS.filter(l => l.faction === prefs.playerFaction);
      lRow.innerHTML = fLeaders.map(l => `
        <button type="button" class="leader-pick-card ${prefs.playerLeaderId === l.id ? "selected" : ""}" data-lid="${l.id}">
          <img src="${A.getLeaderArtUrl(l)}" alt="${l.name}" class="leader-thumb">
          <div class="leader-pick-info">
            <div class="leader-pick-name">${l.name} <small>(+${l.provisionBonus}費)</small></div>
            <div class="leader-pick-desc">${l.desc}</div>
          </div>
        </button>
      `).join("");
      lRow.querySelectorAll(".leader-pick-card").forEach(b => {
        b.addEventListener("click", () => {
          prefs.playerLeaderId = b.dataset.lid;
          savePrefs();
          renderSetupScreen();
        });
      });
    }

    // Deck Source selector (Starter + Custom decks of same faction)
    const dSel = $("setup-deck-select");
    if (dSel) {
      const customs = getWS() ? getWS().getCustomDecks().filter(d => d.faction === prefs.playerFaction) : [];
      const starter = D.STARTER_DECKS[prefs.playerFaction];
      let html = `<option value="starter" ${prefs.playerDeckSource === "starter" ? "selected" : ""}>[預組] ${starter.name} (25張)</option>`;
      customs.forEach(c => {
        html += `<option value="${c.id}" ${prefs.playerDeckSource === c.id ? "selected" : ""}>[自訂] ${c.name} (${c.cards.length}張)</option>`;
      });
      dSel.innerHTML = html;
    }

    // Stratagem selector
    const sSel = $("setup-strat-select");
    if (sSel) {
      sSel.innerHTML = D.STRATAGEMS.map(s => `<option value="${s.id}" ${prefs.playerStratagemId === s.id ? "selected" : ""}>${s.name} — ${s.desc}</option>`).join("");
    }

    // AI Faction & Difficulty
    const aiFSel = $("setup-ai-faction");
    if (aiFSel) {
      aiFSel.innerHTML = D.FACTIONS.map(f => `<option value="${f.id}" ${prefs.aiFaction === f.id ? "selected" : ""}>${f.nameZh}（${f.archetype}）</option>`).join("");
    }
    document.querySelectorAll(".diff-btn").forEach(b => {
      b.classList.toggle("active", b.dataset.diff === prefs.aiDifficulty);
    });

    // Resume saved match button visibility
    const resumeBtn = $("btn-resume-match");
    if (resumeBtn) {
      let hasSave = false;
      try { hasSave = !!localStorage.getItem(SAVED_MATCH_KEY); } catch (e) {}
      resumeBtn.classList.toggle("hidden", !hasSave);
    }
  }

  function startNewGame(mode = "ai") {
    const D = getData();
    const E = getE();
    let pDeck = D.STARTER_DECKS[prefs.playerFaction].cards;
    let pLeader = prefs.playerLeaderId;
    let pStrat = prefs.playerStratagemId;

    if (prefs.playerDeckSource !== "starter" && getWS()) {
      const custom = getWS().getCustomDecks().find(d => d.id === prefs.playerDeckSource);
      if (custom) {
        pDeck = custom.cards;
        pLeader = custom.leaderId;
        pStrat = custom.stratagemId;
      }
    }

    const aiStarter = D.STARTER_DECKS[prefs.aiFaction] || D.STARTER_DECKS.shadow;
    selectedHandIndex = -1;
    pendingPlacement = null;

    E.startMatch({
      mode,
      aiDifficulty: prefs.aiDifficulty,
      playerFaction: prefs.playerFaction,
      playerLeaderId: pLeader,
      playerDeck: pDeck,
      playerStratagemId: pStrat,
      aiFaction: prefs.aiFaction,
      aiLeaderId: aiStarter.leaderId,
      aiDeck: aiStarter.cards,
      aiStratagemId: aiStarter.stratagemId,
      skipMulligan: mode === "sandbox"
    });

    showScreen("game-screen");
    renderGame();
    if (mode === "sandbox") {
      getFX() && getFX().showBanner("沙盒練習模式", "自由測試雙排佈陣、相鄰連動與狀態組合");
    } else {
      getFX() && getFX().showBanner("第 1 回合開始", E.state.firstSide === "player" ? "我方取得藍幣先攻＋戰術物" : "敵方取得藍幣先攻");
    }
  }

  function showScreen(screenId) {
    $("setup-screen").classList.toggle("hidden", screenId !== "setup-screen");
    $("game-screen").classList.toggle("hidden", screenId !== "game-screen");
    document.querySelectorAll(".tb-game-only").forEach(el => {
      el.classList.toggle("hidden", screenId !== "game-screen");
    });
  }

  // ==================== BATTLEFIELD RENDERING ====================
  function renderStatusIcons(u) {
    const icons = [];
    if (u.shield) icons.push(`<span class="st-ico st-shield" title="護盾">🔰</span>`);
    if (u.defender) icons.push(`<span class="st-ico st-def" title="衛士">🏰</span>`);
    if (u.veil) icons.push(`<span class="st-ico st-veil" title="面紗">✨</span>`);
    if (u.resilience) icons.push(`<span class="st-ico st-res" title="堅韌">♾</span>`);
    if (u.vitality > 0) icons.push(`<span class="st-ico st-vit" title="活力 ${u.vitality}">💚${u.vitality}</span>`);
    if (u.bleeding > 0) icons.push(`<span class="st-ico st-bld" title="流血 ${u.bleeding}">🩸${u.bleeding}</span>`);
    if (u.poison > 0) icons.push(`<span class="st-ico st-psn" title="中毒 ${u.poison}/2">☠${u.poison}</span>`);
    if (u.locked) icons.push(`<span class="st-ico st-lck" title="已鎖定">🔒</span>`);
    return icons.join("");
  }

  function renderRow(side, rowName) {
    const E = getE();
    const A = getAssets();
    const st = E.state;
    const units = st.sides[side].rows[rowName];
    const eff = st.sides[side].rowEffects[rowName];
    const rowEl = $(`row-${side}-${rowName}`);
    const powerEl = $(`power-${side}-${rowName}`);
    const effEl = $(`eff-${side}-${rowName}`);
    if (!rowEl) return;

    if (powerEl) powerEl.textContent = E.getRowPower(side, rowName);
    if (effEl) {
      if (eff && eff.turns > 0) {
        const names = { frost: "❄ 刺骨寒霜", fog: "🌫 蝕骨迷霧", rain: "🌧 深海驟雨" };
        effEl.textContent = `${names[eff.type] || eff.type} (${eff.turns})`;
        effEl.classList.remove("hidden");
      } else {
        effEl.classList.add("hidden");
      }
    }

    // Check if we are placing a card onto this player row
    const D = getData();
    const selCid = (side === "player" && selectedHandIndex >= 0) ? st.sides.player.hand[selectedHandIndex] : null;
    const selDef = selCid ? D.getCardById(selCid) : null;
    const canPlaceHere = !pendingPlacement && side === "player" && selDef && selDef.type === "unit" && (selDef.row === "any" || selDef.row === rowName);

    // Check if row itself is a valid target
    const isRowTarget = pendingPlacement && (
      (pendingPlacement.targetType === "target_row_enemy" && side === "ai") ||
      (pendingPlacement.targetType === "target_row_ally" && side === "player")
    );
    rowEl.classList.toggle("row-target-valid", !!isRowTarget);
    rowEl.onclick = isRowTarget ? (e) => {
      if (e.target.closest(".bf-card")) return;
      executePendingTarget({ targetRow: rowName });
    } : null;

    // Valid unit targets for highlighting
    const validTargets = pendingPlacement ? E.getValidTargets("player", pendingPlacement.targetType) : [];

    let html = "";
    if (canPlaceHere) {
      html += `<button type="button" class="slot-insert-btn" data-row="${rowName}" data-idx="0" title="放置於最左側">＋</button>`;
    }

    units.forEach((u, idx) => {
      const pCls = u.power > u.basePower ? "pwr-buff" : (u.power < u.basePower ? "pwr-dmg" : "");
      const isOrderReady = side === "player" && !u.locked && u.orderCharges > 0 && u.orderCooldown <= 0 && u.orderAbilityId && !pendingPlacement;
      const isTarget = validTargets.includes(u.uid);

      html += `
        <div class="bf-card ${u.tier === "gold" ? "tier-gold" : "tier-bronze"} ${isOrderReady ? "order-ready" : ""} ${isTarget ? "target-valid" : ""} ${u.locked ? "is-locked" : ""}" data-uid="${u.uid}" tabindex="0">
          <img src="${A.getCardArtUrl(u.cardId)}" alt="${u.name}" class="bf-card-art">
          ${u.type === "unit" ? `<span class="bf-power ${pCls}">${u.power}</span>` : `<span class="bf-strat-badge">戰術</span>`}
          ${u.armor > 0 ? `<span class="bf-armor">🛡${u.armor}</span>` : ""}
          ${u.orderCharges > 0 && !u.locked ? `<span class="bf-order-pip ${u.orderCooldown <= 0 ? "ready" : ""}">${u.orderCooldown <= 0 ? "⚡" : `⏳${u.orderCooldown}`}</span>` : ""}
          <div class="bf-status-bar">${renderStatusIcons(u)}</div>
          <div class="bf-card-name">${u.name}</div>
        </div>
      `;
      if (canPlaceHere) {
        html += `<button type="button" class="slot-insert-btn" data-row="${rowName}" data-idx="${idx + 1}" title="放置於此位置（相鄰連動）">＋</button>`;
      }
    });

    if (!units.length && !canPlaceHere) {
      html = `<div class="row-empty-hint">${rowName === "melee" ? "⚔ 近戰排" : "🏹 遠程排"}</div>`;
    }

    rowEl.innerHTML = html;

    // Bind slot inserts
    rowEl.querySelectorAll(".slot-insert-btn").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        handleCardPlacement(rowName, parseInt(btn.dataset.idx, 10));
      });
    });

    // Bind card clicks (Target / Order / Inspect)
    rowEl.querySelectorAll(".bf-card").forEach(el => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        const uid = el.dataset.uid;
        if (pendingPlacement && validTargets.includes(uid)) {
          executePendingTarget({ targetUid: uid });
          return;
        }
        const loc = E.findUnit(uid);
        if (!loc) return;
        const u = loc.unit;
        if (side === "player" && !u.locked && u.orderCharges > 0 && u.orderCooldown <= 0 && u.orderAbilityId && E.state.phase === "play") {
          triggerOrder(u);
        } else {
          getQI() && getQI().openCardModal(u);
        }
      });
    });
  }

  function renderHand() {
    const E = getE();
    const D = getData();
    const A = getAssets();
    const handEl = $("player-hand");
    if (!handEl) return;

    const hand = E.state.sides.player.hand;
    if (!hand.length) {
      handEl.innerHTML = `<div class="hand-empty">手牌已空 — 請使用場上指令或點擊「讓過」</div>`;
      return;
    }

    const adv = advisorEnabled ? getAI().getAdvice(E) : null;

    handEl.innerHTML = hand.map((cid, idx) => {
      const c = D.getCardById(cid);
      if (!c) return "";
      const isSel = idx === selectedHandIndex;
      const isRec = adv && adv.suggestedCardIndex === idx;
      const rowBadge = c.row === "melee" ? "近戰" : c.row === "ranged" ? "遠程" : "任意";
      return `
        <div class="hand-card ${c.tier === "gold" ? "tier-gold" : "tier-bronze"} ${isSel ? "selected" : ""} ${isRec ? "advisor-rec" : ""}" data-idx="${idx}" tabindex="0">
          <img src="${A.getCardArtUrl(c)}" alt="${c.name}" class="hand-art">
          ${c.type === "unit" ? `<span class="hand-power">${c.power}</span>` : `<span class="hand-special">法/戰</span>`}
          <span class="hand-row-tag">${rowBadge}</span>
          <div class="hand-name">${c.name}</div>
          ${isSel ? `<div class="hand-sel-actions"><button type="button" class="btn-xs-inspect" data-idx="${idx}">🔍 詳情</button></div>` : ""}
        </div>
      `;
    }).join("");

    handEl.querySelectorAll(".hand-card").forEach(el => {
      el.addEventListener("click", (e) => {
        if (e.target.classList.contains("btn-xs-inspect")) {
          const cid = hand[parseInt(e.target.dataset.idx, 10)];
          getQI() && getQI().openCardModal(D.getCardById(cid));
          return;
        }
        const idx = parseInt(el.dataset.idx, 10);
        if (E.state.phase === "mulligan") {
          if (E.mulliganCard("player", idx)) {
            getAudio() && getAudio().playCard();
            renderGame();
          }
          return;
        }
        if (E.state.phase !== "play" || (E.state.mode !== "sandbox" && E.state.activeSide !== "player")) return;
        if (pendingPlacement) return;

        const cid = hand[idx];
        const card = D.getCardById(cid);
        if (card && card.type === "special") {
          selectedHandIndex = idx;
          handleSpecialFromHand(idx, card);
          return;
        }
        selectedHandIndex = (selectedHandIndex === idx) ? -1 : idx;
        renderGame();
      });
    });
  }

  function handleSpecialFromHand(handIndex, card) {
    const E = getE();
    if (card.targetType === "none") {
      E.playCard("player", handIndex, "melee", 0, {});
      selectedHandIndex = -1;
      afterPlayerAction();
      return;
    }
    const valid = E.getValidTargets("player", card.targetType);
    if ((card.targetType.startsWith("target_enemy") || card.targetType.startsWith("target_ally") || card.targetType === "target_any_unit") && valid.length === 0) {
      E.playCard("player", handIndex, "melee", 0, {});
      selectedHandIndex = -1;
      afterPlayerAction();
      return;
    }
    pendingPlacement = { type: "card", handIndex, row: "melee", insertIndex: 0, targetType: card.targetType };
    renderGame();
  }

  function handleCardPlacement(rowName, insertIndex) {
    const E = getE();
    const D = getData();
    if (selectedHandIndex < 0) return;
    const cid = E.state.sides.player.hand[selectedHandIndex];
    const card = D.getCardById(cid);
    if (!card) return;

    if (card.targetType === "target_graveyard") {
      openGraveyardPicker(card, rowName, insertIndex);
      return;
    }

    if (card.targetType && card.targetType !== "none") {
      const valid = E.getValidTargets("player", card.targetType);
      if (card.targetType.startsWith("target_row_") || valid.length > 0) {
        pendingPlacement = {
          type: "card",
          handIndex: selectedHandIndex,
          row: rowName,
          insertIndex,
          targetType: card.targetType
        };
        renderGame();
        return;
      }
    }

    E.playCard("player", selectedHandIndex, rowName, insertIndex, {});
    selectedHandIndex = -1;
    afterPlayerAction();
  }

  function triggerOrder(u) {
    const E = getE();
    const D = getData();
    const def = D.getCardById(u.cardId);
    const tType = (def && def.targetType) || u.targetType || "none";
    if (tType !== "none" && E.getValidTargets("player", tType).length > 0) {
      pendingPlacement = { type: "order", unitUid: u.uid, targetType: tType };
      renderGame();
    } else {
      E.useOrder("player", u.uid, {});
      getAudio() && getAudio().playBoost();
      renderGame();
    }
  }

  function triggerLeader() {
    const E = getE();
    if (E.state.phase !== "play" || (E.state.mode !== "sandbox" && E.state.activeSide !== "player")) return;
    const ldr = E.state.sides.player.leader;
    if (ldr.chargesLeft <= 0) return;
    if (ldr.abilityType !== "instant" && E.getValidTargets("player", ldr.abilityType).length > 0) {
      pendingPlacement = { type: "leader", targetType: ldr.abilityType };
      renderGame();
    } else {
      E.useLeader("player", {});
      getAudio() && getAudio().playBoost();
      renderGame();
    }
  }

  function executePendingTarget(targetInfo) {
    const E = getE();
    if (!pendingPlacement) return;
    const p = pendingPlacement;
    pendingPlacement = null;
    if (p.type === "card") {
      E.playCard("player", p.handIndex, p.row, p.insertIndex, targetInfo);
      selectedHandIndex = -1;
      afterPlayerAction();
    } else if (p.type === "order") {
      E.useOrder("player", p.unitUid, targetInfo);
      getAudio() && getAudio().playBoost();
      renderGame();
    } else if (p.type === "leader") {
      E.useLeader("player", targetInfo);
      getAudio() && getAudio().playBoost();
      renderGame();
    }
  }

  function openGraveyardPicker(card, rowName, insertIndex) {
    const E = getE();
    const D = getData();
    const modal = $("graveyard-modal");
    const listEl = $("graveyard-list");
    if (!modal || !listEl) return;

    const maxProv = card.id === "fc_medic" ? 5 : 99;
    const cands = E.state.sides.player.graveyard.filter(cid => {
      const c = D.getCardById(cid);
      return c && c.type === "unit" && c.tier === "bronze" && c.provision <= maxProv;
    });

    if (!cands.length) {
      E.playCard("player", selectedHandIndex, rowName, insertIndex, {});
      selectedHandIndex = -1;
      afterPlayerAction();
      return;
    }

    listEl.innerHTML = cands.map(cid => {
      const c = D.getCardById(cid);
      return `<button type="button" class="gy-pick-btn" data-cid="${cid}">⚔ ${c.power} · ${c.name} (💎${c.provision})</button>`;
    }).join("");
    modal.classList.remove("hidden");

    listEl.querySelectorAll(".gy-pick-btn").forEach(b => {
      b.addEventListener("click", () => {
        modal.classList.add("hidden");
        E.playCard("player", selectedHandIndex, rowName, insertIndex, { graveyardCardId: b.dataset.cid });
        selectedHandIndex = -1;
        afterPlayerAction();
      });
    });
  }

  function afterPlayerAction() {
    getAudio() && getAudio().playCard();
    saveMatchSnapshot();
    renderGame();
    checkNextPhaseOrAI();
  }

  function checkNextPhaseOrAI() {
    const E = getE();
    if (!E.state) return;
    if (E.state.phase === "matchEnd") {
      openPostMatchReview();
      return;
    }
    if (E.state.phase === "play" && E.state.mode !== "sandbox" && E.state.activeSide === "ai") {
      clearTimeout(aiTurnTimer);
      aiTurnTimer = setTimeout(() => {
        getAI().takeAITurn(E);
        getAudio() && getAudio().playCard();
        saveMatchSnapshot();
        renderGame();
        checkNextPhaseOrAI();
      }, 650);
    }
  }

  function renderGame() {
    const E = getE();
    const A = getAssets();
    const st = E.state;
    if (!st) return;

    // Scores & Crowns
    $("score-ai").textContent = E.getTotalPower("ai");
    $("score-player").textContent = E.getTotalPower("player");
    $("crowns-ai").textContent = "👑".repeat(st.roundsWon.ai) + "▫️".repeat(Math.max(0, 2 - st.roundsWon.ai));
    $("crowns-player").textContent = "👑".repeat(st.roundsWon.player) + "▫️".repeat(Math.max(0, 2 - st.roundsWon.player));
    $("round-badge").textContent = `R${st.round}`;
    $("deck-count-player").textContent = `牌庫 ${st.sides.player.deck.length}`;
    $("deck-count-ai").textContent = `敵手牌 ${st.sides.ai.hand.length}`;

    // Leaders
    const pLdr = st.sides.player.leader;
    const aLdr = st.sides.ai.leader;
    $("leader-player-btn").innerHTML = `<img src="${A.getLeaderArtUrl(pLdr)}" alt="${pLdr.name}"><span>${pLdr.name} (${pLdr.chargesLeft})</span>`;
    $("leader-player-btn").disabled = pLdr.chargesLeft <= 0 || st.phase !== "play";
    $("leader-ai-box").innerHTML = `<img src="${A.getLeaderArtUrl(aLdr)}" alt="${aLdr.name}"><span>${aLdr.name} (${aLdr.chargesLeft})</span>`;

    // Passed indicators
    $("passed-ai-badge").classList.toggle("hidden", !st.passed.ai);
    $("passed-player-badge").classList.toggle("hidden", !st.passed.player);

    // Mulligan banner
    const mulBar = $("mulligan-bar");
    if (mulBar) {
      const isMul = st.phase === "mulligan";
      mulBar.classList.toggle("hidden", !isMul);
      if (isMul) {
        $("mulligan-left-count").textContent = st.sides.player.mulligansLeft;
      }
    }

    // Target prompt bar
    const tgtBar = $("target-prompt-bar");
    if (tgtBar) {
      tgtBar.classList.toggle("hidden", !pendingPlacement);
    }

    // Pass button
    const passBtn = $("btn-pass-turn");
    if (passBtn) {
      passBtn.disabled = st.phase !== "play" || st.passed.player || (st.mode !== "sandbox" && st.activeSide !== "player");
    }

    // Sandbox bar
    const sbBar = $("sandbox-toolbar");
    if (sbBar) sbBar.classList.toggle("hidden", st.mode !== "sandbox");

    // Advisor bar
    const advBar = $("advisor-bar");
    if (advBar) {
      advBar.classList.toggle("hidden", !advisorEnabled);
      if (advisorEnabled) {
        const adv = getAI().getAdvice(E);
        $("advisor-headline").textContent = adv.headline;
        $("advisor-reason").textContent = `${adv.recommendation} — ${adv.reason}`;
      }
    }

    renderRow("ai", "ranged");
    renderRow("ai", "melee");
    renderRow("player", "melee");
    renderRow("player", "ranged");
    renderHand();
  }

  // ==================== POST-MATCH REVIEW & HISTORY ====================
  function openPostMatchReview() {
    const E = getE();
    const st = E.state;
    const modal = $("post-match-modal");
    const body = $("post-match-body");
    if (!modal || !body || !st) return;

    const pWins = st.roundsWon.player;
    const aWins = st.roundsWon.ai;
    const resultText = pWins > aWins ? "🏆 勝利！你贏得了這場雙排戰術對決" : (aWins > pWins ? "💀 惜敗！調整牌組與節奏再戰" : "🤝 握手言和");
    if (pWins > aWins) getAudio() && getAudio().playWin();

    // Save to history
    saveMatchToHistory(st);
    try { localStorage.removeItem(SAVED_MATCH_KEY); } catch (e) {}

    body.innerHTML = `
      <div class="pm-banner">${resultText}</div>
      <div class="pm-scores-table">
        ${st.roundScores.map(r => `
          <div class="pm-round-chip">
            <div>第 ${r.round} 回合</div>
            <strong>${r.player} : ${r.ai}</strong>
            <span>${r.winner === "player" ? "我方勝" : r.winner === "ai" ? "敵方勝" : "平手"}</span>
          </div>
        `).join("")}
      </div>
      <h4 class="pm-log-title">戰後復盤紀錄（共 ${st.log.length} 步）</h4>
      <div class="pm-log-list">
        ${st.log.map(entry => `
          <div class="pm-log-row side-${entry.side}">
            <span class="pm-log-tag">R${entry.round}</span>
            <span class="pm-log-who">${entry.side === "player" ? "我方" : entry.side === "ai" ? "敵方" : "系統"}</span>
            <span class="pm-log-card">${entry.cardName}</span>
            <span class="pm-log-detail">${entry.detail}</span>
            <span class="pm-log-score">${entry.playerScore}:${entry.aiScore}</span>
          </div>
        `).join("")}
      </div>
    `;
    modal.classList.remove("hidden");
  }

  function saveMatchToHistory(st) {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      arr.unshift({
        ts: Date.now(),
        playerFaction: st.sides.player.faction,
        aiFaction: st.sides.ai.faction,
        difficulty: st.aiDifficulty,
        roundsWon: st.roundsWon,
        roundScores: st.roundScores
      });
      localStorage.setItem(HISTORY_KEY, JSON.stringify(arr.slice(0, 30)));
      syncToCloud();
    } catch (e) {}
  }

  function renderMatchHistory() {
    const D = getData();
    const listEl = $("history-list-body");
    if (!listEl) return;
    let arr = [];
    try { arr = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]"); } catch (e) {}
    if (!arr.length) {
      listEl.innerHTML = `<div class="ws-empty">尚無對戰紀錄，快去進行第一場 AI 對戰吧！</div>`;
      return;
    }
    listEl.innerHTML = arr.map(h => {
      const pf = D.getFactionById(h.playerFaction)?.nameZh || h.playerFaction;
      const af = D.getFactionById(h.aiFaction)?.nameZh || h.aiFaction;
      const win = h.roundsWon.player > h.roundsWon.ai;
      const dt = new Date(h.ts).toLocaleString("zh-TW", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
      return `
        <div class="history-item ${win ? "win" : "loss"}">
          <div><strong>${win ? "🏆 勝" : "💀 敗"}</strong> ${pf} vs ${af} (${h.difficulty})</div>
          <div class="history-meta">${dt} · 冠數 ${h.roundsWon.player}:${h.roundsWon.ai}</div>
        </div>`;
    }).join("");
  }

  // ==================== SAVE SNAPSHOT & ISOLATED FIREBASE SYNC ====================
  function saveMatchSnapshot() {
    const E = getE();
    if (!E.state || E.state.phase === "matchEnd") return;
    try {
      localStorage.setItem(SAVED_MATCH_KEY, E.exportState());
    } catch (e) {}
  }
  global.gt2rSaveMatchBeforeUpdate = saveMatchSnapshot;

  async function initFirebase() {
    const btn = $("gt2r-sync-btn");
    if (!btn) return;
    try {
      const [{ initializeApp }, authMod, fsMod] = await Promise.all([
        import("https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js"),
        import("https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js"),
        import("https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js")
      ]);
      const app = initializeApp(FIREBASE_CONFIG);
      const auth = authMod.getAuth(app);
      const db = fsMod.getFirestore(app);
      firebaseApi = { auth, db, authMod, fsMod };
      btn.classList.remove("hidden");
      btn.style.display = "inline-flex";

      authMod.onAuthStateChanged(auth, user => {
        if (stopCloudListener) { stopCloudListener(); stopCloudListener = null; }
        cloudRef = null;
        if (!user) {
          try { localStorage.removeItem(AUTH_HINT_KEY); } catch (e) {}
          $("sync-btn-label").textContent = "雲端同步";
          return;
        }
        try { localStorage.setItem(AUTH_HINT_KEY, "1"); } catch (e) {}
        $("sync-btn-label").textContent = "已同步";
        // Completely isolated Firestore doc for GWENT Two-Row Tactics!
        cloudRef = fsMod.doc(db, "duelAccounts", user.uid, "state", "gwent-tactics-2row");
        stopCloudListener = fsMod.onSnapshot(cloudRef, snap => {
          const d = snap.data();
          if (!d) return;
          if (d.customDecks && getWS()) getWS().setCustomDecksFromCloud(d.customDecks);
          if (d.history) {
            try { localStorage.setItem(HISTORY_KEY, JSON.stringify(d.history)); } catch (e) {}
          }
        });
      });

      btn.addEventListener("click", async () => {
        if (!auth.currentUser) {
          const provider = new authMod.GoogleAuthProvider();
          await authMod.signInWithPopup(auth, provider).catch(() => {});
        } else {
          await syncToCloud();
          getFX() && getFX().showToast("已將牌組與戰績同步至 Firebase 雲端");
        }
      });
    } catch (e) {
      // Offline or blocked — silently stay local
    }
  }

  async function syncToCloud() {
    if (!firebaseApi || !cloudRef) return;
    try {
      const decks = getWS() ? getWS().getCustomDecks() : [];
      const history = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      await firebaseApi.fsMod.setDoc(cloudRef, {
        customDecks: decks,
        history: history.slice(0, 30),
        updatedAt: Date.now()
      }, { merge: true });
    } catch (e) {}
  }
  global.gt2rSyncCloud = syncToCloud;

  // ==================== INIT & EVENT BINDINGS ====================
  function init() {
    loadPrefs();
    renderSetupScreen();
    getCodex() && getCodex().initCodexEvents();
    getWS() && getWS().initWorkshopEvents();
    initFirebase();

    // Font & Zoom controls
    document.querySelectorAll(".fs-btn").forEach(b => b.addEventListener("click", () => setFontScale(b.dataset.fs)));
    document.querySelectorAll(".bz-btn").forEach(b => b.addEventListener("click", () => setBoardZoom(b.dataset.bz)));

    // Mute
    $("btn-quick-mute")?.addEventListener("click", () => {
      const muted = getAudio().toggleMute();
      $("btn-quick-mute").textContent = muted ? "🔇" : "🔊";
    });

    // Fullscreen
    $("btn-fullscreen")?.addEventListener("click", () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    });

    // Advisor toggle
    const updateAdvisorBtn = () => {
      const btn = $("btn-toggle-advisor");
      if (btn) btn.classList.toggle("active", advisorEnabled);
    };
    updateAdvisorBtn();
    $("btn-toggle-advisor")?.addEventListener("click", () => {
      advisorEnabled = !advisorEnabled;
      try { localStorage.setItem(ADVISOR_KEY, advisorEnabled ? "1" : "0"); } catch (e) {}
      updateAdvisorBtn();
      if (getE().state) renderGame();
      getFX() && getFX().showToast(advisorEnabled ? "已開啟精簡戰略顧問" : "已關閉戰略顧問");
    });

    // Setup selectors
    $("setup-deck-select")?.addEventListener("change", e => { prefs.playerDeckSource = e.target.value; savePrefs(); });
    $("setup-strat-select")?.addEventListener("change", e => { prefs.playerStratagemId = e.target.value; savePrefs(); });
    $("setup-ai-faction")?.addEventListener("change", e => { prefs.aiFaction = e.target.value; savePrefs(); });
    document.querySelectorAll(".diff-btn").forEach(b => b.addEventListener("click", () => {
      prefs.aiDifficulty = b.dataset.diff;
      savePrefs();
      renderSetupScreen();
    }));

    // Start buttons
    $("btn-start-match")?.addEventListener("click", () => startNewGame("ai"));
    $("btn-start-sandbox")?.addEventListener("click", () => startNewGame("sandbox"));
    $("btn-resume-match")?.addEventListener("click", () => {
      try {
        const raw = localStorage.getItem(SAVED_MATCH_KEY);
        if (raw && getE().importState(raw)) {
          showScreen("game-screen");
          renderGame();
        }
      } catch (e) {}
    });

    // Game controls
    $("btn-finish-mulligan")?.addEventListener("click", () => {
      getE().finishMulligan("player");
      renderGame();
      checkNextPhaseOrAI();
    });
    $("btn-cancel-target")?.addEventListener("click", () => {
      pendingPlacement = null;
      renderGame();
    });
    $("btn-pass-turn")?.addEventListener("click", () => {
      getAudio() && getAudio().playPass();
      getE().passTurn("player");
      selectedHandIndex = -1;
      saveMatchSnapshot();
      renderGame();
      checkNextPhaseOrAI();
    });
    $("leader-player-btn")?.addEventListener("click", triggerLeader);

    // Sandbox controls
    $("btn-sb-draw")?.addEventListener("click", () => { getE().drawCards("player", 1); renderGame(); });
    $("btn-sb-ai-move")?.addEventListener("click", () => { getAI().takeAITurn(getE()); renderGame(); });
    $("btn-sb-reset")?.addEventListener("click", () => startNewGame("sandbox"));

    // Modals
    $("btn-open-full-codex")?.addEventListener("click", () => { getCodex().renderCodex(); $("codex-modal").classList.remove("hidden"); });
    $("btn-close-codex")?.addEventListener("click", () => $("codex-modal").classList.add("hidden"));

    $("btn-open-workshop")?.addEventListener("click", () => { getWS().renderWorkshop(); $("workshop-modal").classList.remove("hidden"); });
    $("btn-close-workshop")?.addEventListener("click", () => { $("workshop-modal").classList.add("hidden"); renderSetupScreen(); });

    $("btn-open-history")?.addEventListener("click", () => { renderMatchHistory(); $("history-modal").classList.remove("hidden"); });
    $("btn-close-history")?.addEventListener("click", () => $("history-modal").classList.add("hidden"));

    $("btn-open-rules")?.addEventListener("click", () => $("rules-modal").classList.remove("hidden"));
    $("btn-close-rules")?.addEventListener("click", () => $("rules-modal").classList.add("hidden"));

    $("btn-open-settings")?.addEventListener("click", () => $("settings-modal").classList.remove("hidden"));
    $("btn-close-settings")?.addEventListener("click", () => $("settings-modal").classList.add("hidden"));

    $("btn-close-inspect")?.addEventListener("click", () => getQI().closeCardModal());
    $("btn-close-gy")?.addEventListener("click", () => $("graveyard-modal").classList.add("hidden"));
    $("btn-close-pm")?.addEventListener("click", () => { $("post-match-modal").classList.add("hidden"); showScreen("setup-screen"); renderSetupScreen(); });
    $("btn-pm-rematch")?.addEventListener("click", () => { $("post-match-modal").classList.add("hidden"); startNewGame("ai"); });

    $("gwent-home-btn")?.addEventListener("click", () => {
      saveMatchSnapshot();
      showScreen("setup-screen");
      renderSetupScreen();
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})(typeof window !== "undefined" ? window : globalThis);
