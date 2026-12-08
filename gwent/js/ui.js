"use strict";

(function () {
  const DATA = window.GWENT_DATA;

  const FACTION_ORDER = ["realms", "nilfgaard", "scoiatael", "monsters"];
  const DIFF_OPTIONS = [
    { id: "easy", nameZh: "簡單", descZh: "酒館新手・輕鬆體驗" },
    { id: "normal", nameZh: "普通", descZh: "老練牌手・攻守兼備" },
    { id: "hard", nameZh: "困難", descZh: "昆特大師・精算牌差" }
  ];

  const FONT_SCALE_KEY = "gwent_font_scale";
  const AUTH_HINT_KEY = "gwent_sync_authed";
  const FIREBASE_CONFIG = {
    apiKey: "AIzaSyA8_Wk-3NerdBL0s7pYtuAT3pXIe30BHAg",
    authDomain: "web-app-885cf.firebaseapp.com",
    projectId: "web-app-885cf",
    storageBucket: "web-app-885cf.firebasestorage.app",
    messagingSenderId: "440715285538",
    appId: "1:440715285538:web:ff86f34d3e200c504c267b",
    measurementId: "G-ZQ3CD1TYNB"
  };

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
  let gameIconsHydrated = false;
  let matchScriptsPromise = null;

  // Carousel inspector state
  let inspectSession = { items: [], index: 0, groupLabel: "" };
  let inspectScrollRaf = null;
  let inspectProgrammaticUntil = 0;

  // Toast & Firebase sync state
  let toastTimer = null;
  let firebaseInitPromise = null;
  let firebaseApi = null;

  const $ = id => document.getElementById(id);
  const getE = () => window.GwentEngine;
  const getAI = () => window.GwentAI;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(msg, durationMs) {
    const el = $("app-toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.add("hidden");
      toastTimer = null;
    }, durationMs || 2400);
  }

  // ==================== STAGE 2 LAZY SCRIPT LOADER (ENGINE + AI) ====================
  function loadScriptOnce(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) {
        if (existing.dataset.loaded === "1") {
          resolve();
          return;
        }
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)), { once: true });
        return;
      }
      const s = document.createElement("script");
      s.src = src;
      s.defer = true;
      s.onload = () => {
        s.dataset.loaded = "1";
        resolve();
      };
      s.onerror = () => reject(new Error(`Failed to load ${src}`));
      document.body.appendChild(s);
    });
  }

  function ensureMatchScripts() {
    if (window.GwentEngine && window.GwentAI) {
      return Promise.resolve();
    }
    if (!matchScriptsPromise) {
      matchScriptsPromise = loadScriptOnce("js/engine.js")
        .then(() => loadScriptOnce("js/ai.js"))
        .catch(err => {
          matchScriptsPromise = null;
          throw err;
        });
    }
    return matchScriptsPromise;
  }

  function hydrateGameIcons() {
    if (gameIconsHydrated) return;
    gameIconsHydrated = true;
    document.querySelectorAll("#game-screen img[data-src]").forEach(img => {
      if (!img.getAttribute("src")) {
        img.src = img.dataset.src;
      }
    });
  }

  // ==================== FONT SCALE & FIREBASE SYNC ====================
  function normalizeFontScale(raw) {
    const s = String(raw || "1");
    if (s === "0.9") return "0.9";
    if (s === "1.15" || s === "1.25") return "1.15";
    return "1";
  }

  function getCurrentFontScale() {
    try {
      return normalizeFontScale(localStorage.getItem(FONT_SCALE_KEY));
    } catch (e) {
      return normalizeFontScale(document.body.getAttribute("data-font-scale"));
    }
  }

  function applyFontScale(rawValue, options) {
    const opts = options || {};
    const v = normalizeFontScale(rawValue);
    document.body.setAttribute("data-font-scale", v);
    try {
      localStorage.setItem(FONT_SCALE_KEY, v);
    } catch (e) {}

    document.querySelectorAll("#font-size-ctrl .fs-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.fs === v);
    });

    if (opts.push) {
      window.gwentSyncPush();
    }
  }

  function updateSyncButtonUI(status, titleText) {
    const btn = $("gwent-sync-btn");
    const label = $("sync-btn-label");
    if (!btn) return;
    btn.classList.toggle("is-synced", status === "synced");
    btn.classList.toggle("is-error", status === "error");
    if (titleText) btn.title = titleText;
    if (label) {
      label.textContent = status === "synced" ? "已同步" : "同步";
    }
  }


  function updateCloudPanel(user) {
    const st = $("cloud-status"); if (!st) return;
    st.textContent = user ? `${user.email || user.displayName || ""}・已同步` : "尚未登入";
    $("cloud-login-btn").classList.toggle("hidden", !!user);
    $("cloud-resync-btn").classList.toggle("hidden", !user);
    $("cloud-logout-btn").classList.toggle("hidden", !user);
  }

  window.gwentSyncPush = function () {
    if (firebaseApi && firebaseApi.push) {
      firebaseApi.push();
    }
  };

  function ensureFirebaseSync() {
    if (firebaseApi) return Promise.resolve(firebaseApi);
    if (firebaseInitPromise) return firebaseInitPromise;

    firebaseInitPromise = (async () => {
      const appMod = await import("https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js");
      const authMod = await import("https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js");
      const fsMod = await import("https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js");

      const existing = appMod.getApps().find(a => a.name === "gwent");
      const app = existing || appMod.initializeApp(FIREBASE_CONFIG, "gwent");
      const auth = authMod.getAuth(app);
      const db = fsMod.getFirestore(app);
      let ref = null;

      const push = () => {
        if (!ref) return Promise.resolve(false);
        return fsMod.setDoc(
          ref,
          { fontScale: getCurrentFontScale(), updatedAt: fsMod.serverTimestamp() },
          { merge: true }
        ).then(() => true).catch(() => false);
      };

      authMod.onAuthStateChanged(auth, user => {
        if (user) {
          try { localStorage.setItem(AUTH_HINT_KEY, "1"); } catch (e) {}
          ref = fsMod.doc(db, "duelAccounts", user.uid, "state", "gwent-settings");
          updateSyncButtonUI("synced", `Firebase 已登入：${user.email || user.displayName || ""}`); updateCloudPanel(user);
          fsMod.onSnapshot(
            ref,
            snap => {
              const d = snap.data();
              if (d && d.fontScale) {
                applyFontScale(d.fontScale, { push: false });
              }
            },
            err => {
              updateSyncButtonUI("error", `Firebase 同步失敗：${err.code || "error"}`);
            }
          );
        } else {
          try { localStorage.removeItem(AUTH_HINT_KEY); } catch (e) {}
          ref = null;
          updateSyncButtonUI("idle", "Firebase 登入同步"); updateCloudPanel(null);
        }
      });

      firebaseApi = {
        auth,
        push,
        signIn: () => authMod.signInWithPopup(auth, new authMod.GoogleAuthProvider()),
        signOut: () => authMod.signOut(auth)
      };
      return firebaseApi;
    })().catch(err => {
      firebaseInitPromise = null;
      updateSyncButtonUI("error", "Firebase 無法載入（本機模式）");
      throw err;
    });

    return firebaseInitPromise;
  }

  function scheduleIdleFirebaseReconnect() {
    let shouldReconnect = false;
    try {
      shouldReconnect = localStorage.getItem(AUTH_HINT_KEY) === "1";
    } catch (e) {}
    if (!shouldReconnect) return;

    const trigger = () => {
      ensureFirebaseSync().catch(() => {});
    };
    window.addEventListener("load", () => {
      setTimeout(() => {
        if ("requestIdleCallback" in window) {
          window.requestIdleCallback(trigger, { timeout: 2000 });
        } else {
          trigger();
        }
      }, 1800);
    }, { once: true });
  }

  // ==================== TIMERS & PASS HELPERS ====================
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

  function enterMatchView() {
    hydrateGameIcons();
    document.documentElement.classList.add("in-match");
    document.body.classList.add("in-match");
    $("setup-screen").classList.add("hidden");
    $("game-screen").classList.remove("hidden");
    $("btn-open-log").classList.remove("hidden");
  }

  function returnToSetup() {
    clearAiTimer();
    resetPassConfirm();
    selectedHandUid = null;
    targetMode = null;
    ["mulligan-modal", "scoiatael-modal", "picker-modal", "inspect-modal", "log-modal", "round-modal", "match-end-modal"].forEach(id => {
      const el = $(id);
      if (el) el.classList.add("hidden");
    });
    document.documentElement.classList.remove("in-match");
    document.body.classList.remove("in-match");
    $("game-screen").classList.add("hidden");
    $("btn-open-log").classList.add("hidden");
    $("setup-screen").classList.remove("hidden");
    window.scrollTo(0, 0);
    renderSetupScreen();
  }

  // ==================== SETUP SCREEN (STAGE 1: ZERO CARD ART DOWNLOADS) ====================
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
            <img src="${f.shield}" alt="${f.nameZh}" class="faction-card-shield" width="38" height="42" decoding="async">
            <div class="faction-card-names">
              <div class="faction-card-zh">${f.nameZh}</div>
              <div class="faction-card-en">${f.nameEn}</div>
            </div>
          </div>
          <div class="faction-perk-box">
            <strong>特性・${f.perkTitleZh}：</strong>${f.perkDescZh}
          </div>
          <div class="faction-leader-row">
            <span class="faction-leader-badge" aria-hidden="true">
              <img src="assets/icons/icon_leader_active.webp" alt="" width="18" height="18" decoding="async">
            </span>
            <div>
              <div><strong style="color:#f0ca7a">${leader.nameZh}</strong></div>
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
        ${c.shield ? `<img src="${c.shield}" alt="" width="18" height="20" decoding="async">` : "🎲"}
        <span>${c.nameZh}</span>
      </button>
    `).join("");

    aiPills.querySelectorAll("[data-ai-faction]").forEach(btn => {
      btn.addEventListener("click", () => {
        setupAiFaction = btn.dataset.aiFaction;
        renderSetupScreen();
      });
    });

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
    $("picker-sub").textContent = `領袖：${leaderDef.nameZh}｜共 ${total} 張（單位 ${units} 張、特殊與天氣 ${total - units} 張）— 點擊可放大左右滑動檢視。`;
    $("btn-close-picker").classList.remove("hidden");

    const grid = $("picker-grid");
    const items = [{ def: leaderDef, count: 1, isLeader: true }].concat(entries);
    const groupItems = items.map(it => ({ def: it.def }));

    grid.innerHTML = items.map((item, idx) => {
      const d = item.def;
      const strBadge = d.type === "unit"
        ? `<span class="card-str-pill ${d.hero ? "hero" : ""}">${d.strength}</span>`
        : "";
      const rowLabel = item.isLeader ? "領袖" : (DATA.ROWS[d.row] ? DATA.ROWS[d.row].shortZh : "");
      return `
        <div class="picker-card ${d.hero ? "is-hero" : ""}" data-preview-idx="${idx}">
          <div class="picker-card-art-wrap">
            <img class="art" src="${DATA.getCardThumb(d)}" alt="${escapeHtml(d.nameZh)}" width="180" height="259" loading="lazy" decoding="async">
            ${strBadge}
          </div>
          <div class="picker-card-foot">
            <div class="picker-card-name">${escapeHtml(d.nameZh)}</div>
            <div class="picker-card-meta">${rowLabel}${item.count > 1 ? ` ×${item.count}` : ""}</div>
          </div>
        </div>
      `;
    }).join("");

    grid.querySelectorAll("[data-preview-idx]").forEach(el => {
      el.addEventListener("click", () => {
        openInspector(groupItems, Number(el.dataset.previewIdx), `${f.nameZh}牌表`);
      });
    });

    $("picker-modal").classList.remove("hidden");
  }

  // ==================== START MATCH & MULLIGAN ====================
  async function startNewMatch(pFac, aFacChoice, diff) {
    const startBtn = $("btn-start-match");
    if (startBtn) startBtn.disabled = true;
    try {
      await ensureMatchScripts();
    } catch (err) {
      if (startBtn) startBtn.disabled = false;
      showToast("遊戲引擎載入失敗，請重試");
      return;
    }
    if (startBtn) startBtn.disabled = false;

    const E = getE();
    clearAiTimer();
    resetPassConfirm();
    selectedHandUid = null;
    targetMode = null;

    let actualAiFac = aFacChoice;
    if (actualAiFac === "random") {
      actualAiFac = FACTION_ORDER[Math.floor(Math.random() * FACTION_ORDER.length)];
    }

    state = E.createMatch(pFac, actualAiFac, diff);

    enterMatchView();
    $("round-modal").classList.add("hidden");
    $("match-end-modal").classList.add("hidden");
    $("scoiatael-modal").classList.add("hidden");
    $("picker-modal").classList.add("hidden");

    renderBoard();
    renderMulliganModal();
  }

  function renderMulliganModal() {
    const E = getE();
    if (!state || state.phase !== "mulligan") {
      $("mulligan-modal").classList.add("hidden");
      return;
    }

    $("mulligan-modal").classList.remove("hidden");
    $("mulligan-counter").textContent =
      state.mulliganLeft > 0 ? `剩餘 ${state.mulliganLeft} 次` : "換牌次數已用完";

    const grid = $("mulligan-grid");
    const hand = state.players.player.hand;
    const groupItems = hand.map(card => ({ def: DATA.getCardDef(card.cardId) }));

    grid.innerHTML = hand.map((card, idx) => {
      const def = DATA.getCardDef(card.cardId);
      const strBadge = def.type === "unit"
        ? `<span class="card-str-pill ${def.hero ? "hero" : ""}">${def.strength}</span>`
        : "";
      const rowLabel = DATA.ROWS[def.row] ? DATA.ROWS[def.row].shortZh : "";
      const abNames = def.abilities.map(a => (DATA.ABILITIES[a] ? DATA.ABILITIES[a].nameZh : "")).filter(Boolean).join("・");
      return `
        <div class="picker-card ${def.hero ? "is-hero" : ""}" data-mulligan-uid="${card.uid}">
          <div class="picker-card-art-wrap">
            <img class="art" src="${DATA.getCardThumb(def)}" alt="${escapeHtml(def.nameZh)}" width="180" height="259" loading="lazy" decoding="async">
            ${strBadge}
            <button type="button" class="picker-inspect-btn" data-mulligan-idx="${idx}" title="查看詳情">?</button>
          </div>
          <div class="picker-card-foot">
            <div class="picker-card-name">${escapeHtml(def.nameZh)}</div>
            <div class="picker-card-meta">${rowLabel}${abNames ? `・${abNames}` : ""}</div>
          </div>
        </div>
      `;
    }).join("");

    grid.querySelectorAll("[data-mulligan-idx]").forEach(btn => {
      btn.addEventListener("click", ev => {
        ev.stopPropagation();
        openInspector(groupItems, Number(btn.dataset.mulliganIdx), "開局手牌");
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
    const E = getE();
    const AI = getAI();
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
      html += `<img class="gem-icon" src="${src}" alt="${i < count ? "保有寶石" : "已失寶石"}" width="14" height="14" decoding="async">`;
    }
    containerEl.innerHTML = html;
  }

  function renderBoard() {
    const E = getE();
    if (!state || !E) return;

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
    $("ai-leader-img").src = DATA.getCardThumb(aLeaderDef);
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
    $("player-leader-img").src = DATA.getCardThumb(pLeaderDef);
    const leaderCheck = E.canUseLeader(state, "player");
    const leaderReadyNow = state.phase === "playing" && state.activeSide === "player" && leaderCheck.ok && !state.pendingAction;
    $("btn-player-leader").classList.toggle("used", p.leaderUsed);
    $("btn-player-leader").classList.toggle("ready-glow", leaderReadyNow);
    $("player-leader-tag").textContent = p.leaderUsed ? "已用" : (leaderReadyNow ? "可發動" : "領袖");

    // Pass button
    const canAct = state.phase === "playing" && state.activeSide === "player" && !p.passed && !state.pendingAction;
    $("btn-pass").disabled = !canAct;
    if (!canAct) resetPassConfirm();

    // Center strip
    $("round-pill").textContent = `第 ${state.round} 局`;
    $("desktop-round-info").textContent = `第 ${state.round} 局`;
    const turnEl = $("turn-status");
    turnEl.classList.remove("is-player", "is-ai");
    if (state.phase === "playing") {
      if (state.activeSide === "player") {
        turnEl.textContent = a.passed ? "輪到你（對手已讓）" : "輪到你";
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

    const groupItems = active.map(w => ({ def: DATA.getCardDef(w.card.cardId) }));
    strip.innerHTML = active.map((w, idx) => `
      <button type="button" class="weather-badge ${w.key}" data-weather-idx="${idx}">
        <img src="${w.icon}" alt="" width="13" height="13" decoding="async">
        <span>${w.label}</span>
      </button>
    `).join("");

    strip.querySelectorAll("[data-weather-idx]").forEach(btn => {
      btn.addEventListener("click", () => {
        openInspector(groupItems, Number(btn.dataset.weatherIdx), "進行中天氣");
      });
    });
  }

  function renderAllRows() {
    const E = getE();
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

        const hornEl = $(`horn-${side}-${rk}`);
        const hornActive = E.getRowHornActive(state, side, rk);
        hornEl.classList.toggle("active", hornActive);
        if (row.hornCard || row.leaderHorn || hornActive) {
          hornEl.innerHTML = `<img src="assets/icons/card_ability_horn.webp" alt="號角生效" width="15" height="15" decoding="async">`;
        } else {
          hornEl.innerHTML = "";
        }

        const ov = $(`weather-ov-${side}-${rk}`);
        ov.className = "row-weather-overlay";
        if (rk === "close" && state.weather.frost) ov.classList.add("frost");
        else if (rk === "ranged" && state.weather.fog) ov.classList.add("fog");
        else if (rk === "siege" && state.weather.rain) ov.classList.add("rain");
        else ov.classList.add("hidden");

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

        const lane = $(`lane-${side}-${rk}`);
        lane.innerHTML = row.cards.map((card, idx) => {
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
              data-board-idx="${idx}"
              title="${escapeHtml(def.nameZh)}">
              <img class="board-card-img" src="${DATA.getCardThumb(def)}" alt="${escapeHtml(def.nameZh)}" width="180" height="259" loading="lazy" decoding="async">
              ${card.isDecoy ? "" : `<span class="card-str-pill ${pillClass}">${eff}</span>`}
              ${abIcon ? `<img class="card-ab-dot" src="${abIcon}" alt="" width="17" height="17" decoding="async">` : ""}
            </button>
          `;
        }).join("");

        lane.querySelectorAll(".board-card").forEach(btn => {
          btn.addEventListener("click", ev => {
            const uid = btn.dataset.boardUid;
            const bSide = btn.dataset.boardSide;
            const bRow = btn.dataset.boardRow;
            const bIdx = Number(btn.dataset.boardIdx);

            if (targetMode && targetMode.type === "decoy" && bSide === "player" && decoyTargets && decoyTargets.has(uid)) {
              ev.stopPropagation();
              executePlayerCardPlay(targetMode.uid, { decoyTargetUid: uid });
              return;
            }

            if (targetMode && (targetMode.type === "agile" || targetMode.type === "agile_revive" || targetMode.type === "horn") && bSide === "player") {
              return;
            }

            ev.stopPropagation();
            const rowCards = state.players[bSide].rows[bRow].cards;
            const groupItems = rowCards.map(c => {
              const d = DATA.getCardDef(c.cardId);
              const eff = E.getCardEffectiveStrength(state, bSide, bRow, c);
              return { def: d, effectiveStrength: c.isDecoy ? null : eff, isDecoy: !!c.isDecoy };
            });
            const sideZh = bSide === "player" ? "我方" : "對手";
            const rowZh = DATA.ROWS[bRow] ? DATA.ROWS[bRow].nameZh : "";
            openInspector(groupItems, bIdx, `${sideZh}${rowZh}`);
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
    const E = getE();
    const tray = $("player-hand");
    const p = state.players.player;
    const isPlayerTurn = state.phase === "playing" && state.activeSide === "player" && !p.passed && !state.pendingAction;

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

      const strHtml = def.type === "unit"
        ? `<span class="card-str-pill ${def.hero ? "hero" : ""}">${def.strength}</span>`
        : "";

      return `
        <button type="button"
          class="hand-card ${def.hero ? "is-hero" : ""} ${isSel ? "selected" : ""} ${isPlayerTurn && !playCheck.ok ? "unplayable" : ""}"
          data-hand-uid="${card.uid}">
          <img class="hand-card-img" src="${DATA.getCardThumb(def)}" alt="${escapeHtml(def.nameZh)}" width="180" height="259" loading="lazy" decoding="async">
          ${strHtml}
          ${rowInfo ? `<img class="hand-card-row" src="${rowInfo.icon}" alt="${rowInfo.shortZh}" width="18" height="18" decoding="async">` : ""}
          ${abIcon ? `<img class="hand-card-ab" src="${abIcon}" alt="" width="18" height="18" decoding="async">` : ""}
          <div class="hand-card-name">${escapeHtml(def.nameZh)}</div>
        </button>
      `;
    }).join("");

    tray.querySelectorAll(".hand-card").forEach(btn => {
      btn.addEventListener("click", () => {
        const uid = btn.dataset.handUid;
        targetMode = null;
        selectedHandUid = selectedHandUid === uid ? null : uid;
        renderBoard();
      });
    });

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
    playBtn.textContent = getPlayButtonLabel(def);

    bar.classList.remove("hidden");
  }

  function getPlayButtonLabel(def) {
    if (def.row === "agile") return "選擇戰列";
    if (def.abilities.includes("decoy")) return "選擇目標";
    if (def.type === "special" && def.abilities.includes("horn")) return "選擇號角列";
    return "打出此牌";
  }

  function renderLogs() {
    if (!state) return;
    const latest = state.log[0];
    $("live-ticker-text").textContent = latest ? latest.text : "準備開戰…";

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
    const E = getE();
    if (!state || !E || state.phase !== "playing" || state.activeSide !== "player" || state.pendingAction) return;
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
    const E = getE();
    targetMode = null;
    selectedHandUid = null;
    resetPassConfirm();
    E.playCard(state, "player", uid, options);
    afterStateChange();
  }

  // ==================== BIG CARD INSPECTOR CAROUSEL (STAGE 3 FULL-RES) ====================
  function openHandInspector(targetHandUid) {
    if (!state) return;
    const sorted = sortHandCards(state.players.player.hand);
    const items = sorted.map(card => ({
      def: DATA.getCardDef(card.cardId),
      handUid: card.uid
    }));
    const idx = Math.max(0, sorted.findIndex(c => c.uid === targetHandUid));
    openInspector(items, idx, "手牌");
  }

  function openInspector(itemsOrSingle, startIndex, groupLabel) {
    const items = Array.isArray(itemsOrSingle) ? itemsOrSingle : [itemsOrSingle];
    const valid = items.filter(it => it && it.def);
    if (valid.length === 0) return;

    const clampedStart = Math.max(0, Math.min(startIndex || 0, valid.length - 1));
    inspectSession = {
      items: valid,
      index: clampedStart,
      groupLabel: groupLabel || ""
    };

    const track = $("inspect-track");
    track.innerHTML = valid.map((item, idx) => {
      const def = item.def;
      const eff = item.effectiveStrength !== undefined ? item.effectiveStrength : null;
      const rowInfo = DATA.ROWS[def.row];

      let powerHtml = "";
      if (def.type === "unit" && !item.isDecoy) {
        const shown = eff !== null ? eff : def.strength;
        let cls = "";
        if (def.hero) cls = "hero";
        else if (shown > def.strength) cls = "buffed";
        else if (shown < def.strength) cls = "debuffed";
        powerHtml = `<div class="inspect-power-badge ${cls}">${shown}</div>`;
      }

      const rowIconHtml = rowInfo && rowInfo.icon
        ? `<img class="inspect-row-icon" src="${rowInfo.icon}" alt="${rowInfo.shortZh}" width="32" height="32" decoding="async">`
        : "";

      const loadAttr = Math.abs(idx - clampedStart) <= 1 ? "eager" : "lazy";
      return `
        <div class="inspect-slide ${idx === clampedStart ? "is-active" : ""}" data-slide-idx="${idx}">
          <div class="inspect-card-frame ${def.hero ? "is-hero" : ""}">
            <img class="inspect-art" src="${DATA.getCardFull(def)}" alt="${escapeHtml(def.nameZh)}" width="360" height="517" loading="${loadAttr}" decoding="async">
            ${powerHtml}
            ${rowIconHtml}
          </div>
        </div>
      `;
    }).join("");

    // Clicking a peeking neighbor card scrolls it into focus
    track.querySelectorAll(".inspect-slide").forEach(slide => {
      slide.addEventListener("click", () => {
        const idx = Number(slide.dataset.slideIdx);
        if (idx !== inspectSession.index) {
          goToInspectIndex(idx, true);
        }
      });
    });

    const multi = valid.length > 1;
    $("inspect-prev").classList.toggle("hidden", !multi);
    $("inspect-next").classList.toggle("hidden", !multi);

    $("inspect-modal").classList.remove("hidden");
    renderInspectDetails(clampedStart);

    // Jump straight to initial card without animated sweep on open
    requestAnimationFrame(() => {
      goToInspectIndex(clampedStart, false);
      track.focus({ preventScroll: true });
    });
  }

  function goToInspectIndex(idx, smooth) {
    const total = inspectSession.items.length;
    if (total === 0) return;
    const clamped = Math.max(0, Math.min(idx, total - 1));
    const track = $("inspect-track");
    const slide = track.querySelector(`.inspect-slide[data-slide-idx="${clamped}"]`);
    if (!slide) return;

    const targetLeft = slide.offsetLeft - (track.clientWidth - slide.offsetWidth) / 2;
    inspectProgrammaticUntil = Date.now() + (smooth ? 380 : 120);

    if (!smooth) {
      const prevBehavior = track.style.scrollBehavior;
      track.style.scrollBehavior = "auto";
      track.scrollLeft = Math.max(0, targetLeft);
      track.style.scrollBehavior = prevBehavior || "";
    } else {
      track.scrollTo({ left: Math.max(0, targetLeft), behavior: "smooth" });
    }

    if (inspectSession.index !== clamped) {
      inspectSession.index = clamped;
      renderInspectDetails(clamped);
    } else {
      updateInspectActiveClasses(clamped);
    }
  }

  function updateInspectActiveClasses(activeIdx) {
    const track = $("inspect-track");
    track.querySelectorAll(".inspect-slide").forEach(s => {
      const i = Number(s.dataset.slideIdx);
      s.classList.toggle("is-active", i === activeIdx);
      // Eagerly decode immediate neighbors as user swipes
      if (Math.abs(i - activeIdx) <= 1) {
        const img = s.querySelector("img.inspect-art");
        if (img && img.loading === "lazy") img.loading = "eager";
      }
    });
    const total = inspectSession.items.length;
    $("inspect-prev").disabled = activeIdx <= 0;
    $("inspect-next").disabled = activeIdx >= total - 1;
  }

  function renderInspectDetails(idx) {
    const E = getE();
    const item = inspectSession.items[idx];
    if (!item || !item.def) return;

    const def = item.def;
    const effectiveStrength = item.effectiveStrength !== undefined ? item.effectiveStrength : null;
    const total = inspectSession.items.length;
    const prefix = inspectSession.groupLabel ? `${inspectSession.groupLabel}・` : "";
    $("inspect-counter").textContent = `${prefix}${idx + 1} / ${total}`;

    updateInspectActiveClasses(idx);

    $("inspect-name-zh").textContent = def.nameZh;
    $("inspect-name-en").textContent = def.nameEn;

    const rowInfo = DATA.ROWS[def.row];
    const tags = [];
    if (DATA.FACTIONS[def.deck]) tags.push(DATA.FACTIONS[def.deck].nameZh);
    else if (def.deck === "neutral") tags.push("中立");
    else if (def.deck === "special") tags.push("特殊牌");
    else if (def.deck === "weather") tags.push("天氣牌");

    if (rowInfo && !tags.includes(rowInfo.nameZh)) tags.push(rowInfo.nameZh);
    if (def.type === "unit" && !item.isDecoy) {
      if (effectiveStrength !== null && effectiveStrength !== def.strength) {
        tags.push(`目前戰力 ${effectiveStrength}（基礎 ${def.strength}）`);
      } else {
        tags.push(`基礎戰力 ${def.strength}`);
      }
    }
    if (def.hero) tags.push("英雄免疫");

    $("inspect-tags").innerHTML = tags.map(t => `<span class="inspect-tag">${escapeHtml(t)}</span>`).join("");

    const abList = DATA.getAbilityListForCard(def);
    const abBox = $("inspect-abilities");
    if (abList.length === 0) {
      abBox.innerHTML = `<div class="inspect-ab-item"><div><strong>一般單位</strong><p>無額外特殊能力，純粹提供基礎戰力。</p></div></div>`;
    } else {
      abBox.innerHTML = abList.map(ab => `
        <div class="inspect-ab-item">
          <img src="${ab.icon}" alt="" width="24" height="24" decoding="async">
          <div>
            <strong>${escapeHtml(ab.nameZh)}</strong>
            <p>${escapeHtml(ab.descZh)}</p>
          </div>
        </div>
      `).join("");
    }

    const noteEl = $("inspect-note");
    if (def.noteZh) {
      noteEl.textContent = def.noteZh;
      noteEl.classList.remove("hidden");
    } else {
      noteEl.classList.add("hidden");
    }

    // Dynamic action button follows the currently active card in the carousel!
    const actBox = $("inspect-actions");
    actBox.innerHTML = "";
    if (item.handUid && state && E && state.phase === "playing" && state.activeSide === "player" && !state.pendingAction) {
      const cardObj = state.players.player.hand.find(c => c.uid === item.handUid);
      if (cardObj) {
        const check = E.canPlayCard(state, "player", cardObj);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn-primary-lg";
        btn.disabled = !check.ok;
        btn.textContent = check.ok ? getPlayButtonLabel(def) : `無法打出（${check.reason}）`;
        btn.addEventListener("click", () => {
          $("inspect-modal").classList.add("hidden");
          triggerPlaySelectedCard(item.handUid);
        });
        actBox.appendChild(btn);
      }
    } else if (item.isPlayerLeader && state && E) {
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
  }

  function handleInspectTrackScroll() {
    if (Date.now() < inspectProgrammaticUntil) return;
    if (inspectScrollRaf) return;
    inspectScrollRaf = requestAnimationFrame(() => {
      inspectScrollRaf = null;
      const track = $("inspect-track");
      if (!track || $("inspect-modal").classList.contains("hidden")) return;
      const centerX = track.scrollLeft + track.clientWidth / 2;
      let nearestIdx = inspectSession.index;
      let bestDist = Infinity;
      track.querySelectorAll(".inspect-slide").forEach(slide => {
        const slideCenter = slide.offsetLeft + slide.offsetWidth / 2;
        const dist = Math.abs(slideCenter - centerX);
        if (dist < bestDist) {
          bestDist = dist;
          nearestIdx = Number(slide.dataset.slideIdx);
        }
      });
      if (nearestIdx !== inspectSession.index) {
        inspectSession.index = nearestIdx;
        renderInspectDetails(nearestIdx);
      }
    });
  }

  // ==================== GRAVEYARD & PENDING PICKERS ====================
  function openGraveViewer(side) {
    if (!state) return;
    const grave = state.players[side].grave;
    const label = side === "player" ? "我方墓地" : "對手墓地";
    $("picker-title").textContent = side === "player" ? "我方墓地" : "AI 對手墓地";
    $("picker-sub").textContent = grave.length ? `共 ${grave.length} 張牌，點擊可大圖左右滑動檢視。` : "墓地目前為空。";
    $("btn-close-picker").classList.remove("hidden");

    const grid = $("picker-grid");
    if (grave.length === 0) {
      grid.innerHTML = `<div class="hand-empty-msg">尚無進入墓地的卡牌</div>`;
    } else {
      const reversed = grave.slice().reverse();
      const groupItems = reversed.map(card => ({ def: DATA.getCardDef(card.cardId) }));

      grid.innerHTML = reversed.map((card, idx) => {
        const def = DATA.getCardDef(card.cardId);
        const strBadge = def.type === "unit"
          ? `<span class="card-str-pill ${def.hero ? "hero" : ""}">${def.strength}</span>`
          : "";
        return `
          <div class="picker-card ${def.hero ? "is-hero" : ""}" data-grave-idx="${idx}">
            <div class="picker-card-art-wrap">
              <img class="art" src="${DATA.getCardThumb(def)}" alt="${escapeHtml(def.nameZh)}" width="180" height="259" loading="lazy" decoding="async">
              ${strBadge}
            </div>
            <div class="picker-card-foot">
              <div class="picker-card-name">${escapeHtml(def.nameZh)}</div>
              <div class="picker-card-meta">${DATA.ROWS[def.row] ? DATA.ROWS[def.row].shortZh : ""}</div>
            </div>
          </div>
        `;
      }).join("");

      grid.querySelectorAll("[data-grave-idx]").forEach(el => {
        el.addEventListener("click", () => {
          openInspector(groupItems, Number(el.dataset.graveIdx), label);
        });
      });
    }
    $("picker-modal").classList.remove("hidden");
  }

  function openPendingActionUI() {
    const E = getE();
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
      ? "請從我方墓地選擇 1 張非英雄單位立即上陣（點右上 ? 可大圖滑動檢視）。"
      : "請從對手墓地選擇 1 張非英雄單位直接加入我方手牌（點右上 ? 可大圖滑動檢視）。";
    $("btn-close-picker").classList.add("hidden");

    const grid = $("picker-grid");
    const groupItems = pa.candidates.map(card => ({ def: DATA.getCardDef(card.cardId) }));
    grid.innerHTML = pa.candidates.map((card, idx) => {
      const def = DATA.getCardDef(card.cardId);
      const abNames = def.abilities.map(a => (DATA.ABILITIES[a] ? DATA.ABILITIES[a].nameZh : "")).filter(Boolean).join("・");
      return `
        <div class="picker-card" data-pick-uid="${card.uid}">
          <div class="picker-card-art-wrap">
            <img class="art" src="${DATA.getCardThumb(def)}" alt="${escapeHtml(def.nameZh)}" width="180" height="259" loading="lazy" decoding="async">
            <span class="card-str-pill">${def.strength}</span>
            <button type="button" class="picker-inspect-btn" data-pick-idx="${idx}" title="查看詳情">?</button>
          </div>
          <div class="picker-card-foot">
            <div class="picker-card-name">${escapeHtml(def.nameZh)}</div>
            <div class="picker-card-meta">${DATA.ROWS[def.row].shortZh}${abNames ? `・${abNames}` : ""}</div>
          </div>
        </div>
      `;
    }).join("");

    grid.querySelectorAll("[data-pick-idx]").forEach(btn => {
      btn.addEventListener("click", ev => {
        ev.stopPropagation();
        openInspector(groupItems, Number(btn.dataset.pickIdx), isMedic ? "可復活單位" : "對手墓地");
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
    const AI = getAI();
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
      }, 720);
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
    // Top Toolbar: Font scale A-/A/A+
    document.querySelectorAll("#font-size-ctrl .fs-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        applyFontScale(btn.dataset.fs, { push: true });
      });
    });

    // Top Toolbar: Firebase Sync

    $("cloud-login-btn").addEventListener("click", () => $("gwent-sync-btn").click());
    $("cloud-resync-btn").addEventListener("click", () => $("gwent-sync-btn").click());
    $("cloud-logout-btn").addEventListener("click", async () => {
      try { const api = await ensureFirebaseSync(); await api.signOut(); showToast("已登出雲端同步"); } catch (e) {}
    });
    $("gwent-sync-btn").addEventListener("click", async () => {
      try {
        const api = await ensureFirebaseSync();
        if (api.auth.currentUser) {
          await api.push();
          showToast("Firebase 已登入，設定已同步");
        } else {
          await api.signIn();
          await api.push();
          showToast("Firebase 登入成功，已啟用跨裝置同步");
        }
      } catch (e) {
        const code = e && e.code ? e.code : "無法連線";
        showToast(`Firebase 同步失敗：${code}`);
      }
    });

    // Top Toolbar: Golden Home Button
    $("gwent-home-btn").addEventListener("click", returnToSetup);

    // Setup screen
    $("btn-preview-deck").addEventListener("click", () => openDeckPreview(setupPlayerFaction));
    $("btn-open-rules-setup").addEventListener("click", () => $("rules-modal").classList.remove("hidden"));
    $("btn-start-match").addEventListener("pointerenter", () => { ensureMatchScripts().catch(() => {}); }, { once: true });
    $("btn-start-match").addEventListener("click", () => {
      startNewMatch(setupPlayerFaction, setupAiFaction, setupDifficulty);
    });

    // Mulligan
    $("btn-finish-mulligan").addEventListener("click", finishMulliganAndProceed);

    // Scoia'tael first-turn choice
    $("btn-go-first").addEventListener("click", () => {
      $("scoiatael-modal").classList.add("hidden");
      getE().startRound1WithStarter(state, "player");
      afterStateChange();
    });
    $("btn-go-second").addEventListener("click", () => {
      $("scoiatael-modal").classList.add("hidden");
      getE().startRound1WithStarter(state, "ai");
      afterStateChange();
    });

    // Player board row clicks (Agile & Horn targeting)
    document.querySelectorAll('.battle-row[data-side="player"]').forEach(rowEl => {
      rowEl.addEventListener("click", () => {
        if (!targetMode) return;
        const E = getE();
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

    // Floating Selected Hand Card Action Bar
    $("btn-play-selected").addEventListener("click", () => {
      if (selectedHandUid) triggerPlaySelectedCard(selectedHandUid);
    });
    $("btn-inspect-selected").addEventListener("click", () => {
      if (selectedHandUid && state) {
        openHandInspector(selectedHandUid);
      }
    });
    $("btn-clear-selected").addEventListener("click", () => {
      selectedHandUid = null;
      renderBoard();
    });

    // Leaders
    $("btn-player-leader").addEventListener("click", () => {
      if (!state) return;
      openInspector([{ def: DATA.getCardDef(state.players.player.leaderId), isPlayerLeader: true }], 0, "我方領袖");
    });
    $("btn-ai-leader").addEventListener("click", () => {
      if (!state) return;
      openInspector([{ def: DATA.getCardDef(state.players.ai.leaderId), isPlayerLeader: false }], 0, "對手領袖");
    });

    // Graveyards
    $("btn-player-grave").addEventListener("click", () => openGraveViewer("player"));
    $("btn-ai-grave").addEventListener("click", () => openGraveViewer("ai"));

    // Pass button (2-step confirmation)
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
        getE().passTurn(state, "player", false);
        afterStateChange();
      }
    });

    // Carousel navigation: scroll, arrows, keyboard
    $("inspect-track").addEventListener("scroll", handleInspectTrackScroll, { passive: true });
    $("inspect-prev").addEventListener("click", () => goToInspectIndex(inspectSession.index - 1, true));
    $("inspect-next").addEventListener("click", () => goToInspectIndex(inspectSession.index + 1, true));
    document.addEventListener("keydown", ev => {
      if ($("inspect-modal").classList.contains("hidden")) return;
      if (ev.key === "ArrowLeft") {
        ev.preventDefault();
        goToInspectIndex(inspectSession.index - 1, true);
      } else if (ev.key === "ArrowRight") {
        ev.preventDefault();
        goToInspectIndex(inspectSession.index + 1, true);
      } else if (ev.key === "Escape") {
        ev.preventDefault();
        $("inspect-modal").classList.add("hidden");
      }
    });

    // Tools & Modals
    $("btn-open-log").addEventListener("click", () => $("log-modal").classList.remove("hidden"));
    $("live-ticker-chip").addEventListener("click", () => $("log-modal").classList.remove("hidden"));
    $("btn-close-log").addEventListener("click", () => $("log-modal").classList.add("hidden"));

    $("btn-open-rules").addEventListener("click", () => $("rules-modal").classList.remove("hidden"));
    $("btn-close-rules").addEventListener("click", () => $("rules-modal").classList.add("hidden"));

    $("btn-close-inspect").addEventListener("click", () => $("inspect-modal").classList.add("hidden"));
    $("btn-close-picker").addEventListener("click", () => $("picker-modal").classList.add("hidden"));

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

    // Round end -> next round
    $("btn-next-round").addEventListener("click", () => {
      $("round-modal").classList.add("hidden");
      getE().startNextRound(state);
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
    $("btn-return-setup").addEventListener("click", returnToSetup);
  }

  // Initialize
  applyFontScale(getCurrentFontScale(), { push: false });
  renderSetupScreen();
  bindEvents();
  scheduleIdleFirebaseReconnect();
})();
