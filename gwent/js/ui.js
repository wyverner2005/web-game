"use strict";

/**
 * GWENT v2.3 — Battlefield Focus & Classic Desktop UI Controller
 * Witcher 3 Classic Tabletop (12% | 80% | 8%), Shared Parchment Quick Info,
 * 5x2 Large-Screen Mulligan, Near-Fullscreen Horizontal Big Inspector,
 * Lightweight Hover Preview (zero row DOM rebuilds), and Strict Inspect vs Play Separation.
 */
(function () {
  const DATA = window.GWENT_DATA;
  const EVT = window.GwentEvents;
  const AUDIO = window.GwentAudio;
  const FX = window.GwentEffects;
  const QI = window.GwentQuickInfo;

  const FACTION_ORDER = ["realms", "nilfgaard", "scoiatael", "monsters"];
  const DIFF_OPTIONS = [
    { id: "easy", nameZh: "簡單", descZh: "酒館新手・輕鬆體驗" },
    { id: "normal", nameZh: "普通", descZh: "老練牌手・攻守兼備" },
    { id: "hard", nameZh: "困難", descZh: "昆特大師・精算牌差" }
  ];

  const FONT_SCALE_KEY = "gwent_font_scale";
  const SETUP_PREFS_KEY = "gwent_setup_prefs_v2";
  const SAVED_MATCH_KEY = "gwent_saved_match_v2";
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

  // Setup state (persisted)
  const savedSetup = loadSetupPrefs();
  let setupPlayerFaction = savedSetup.playerFaction;
  let setupAiFaction = savedSetup.aiFaction;
  let setupDifficulty = savedSetup.difficulty;

  // Live match UI state
  let state = null;
  let selectedHandUid = null;
  let hoveredHandUid = null;
  let trayHandSort = "power"; // 'power' | 'row' | 'ability'
  let fullHandSort = "power";
  let mulliganSelectedUid = null;
  let mulliganPickedUids = [];
  let lastMulliganNewUids = [];
  let isMulliganSwapping = false; // Section 11.1 operation lock!
  let pickerSelectedUid = null;
  let currentPickerMode = null;
  let isBusy = false;
  let aiTurnTimer = null;
  let matchEpoch = 0;
  let lastTurnSide = null;
  let lastRowCardUids = {};
  let gameIconsHydrated = false;
  let draggingUid = null;
  let lastBannerTurnKey = "";

  // Carousel inspector state with full context restoration (Section 11.5)
  let inspectSession = {
    items: [],
    index: 0,
    groupLabel: "",
    restore: null
  };
  let inspectScrollRaf = null;
  let inspectProgrammaticUntil = 0;

  // Toast & Firebase sync state
  let toastTimer = null;
  let firebaseInitPromise = null;
  let firebaseApi = null;

  const $ = id => document.getElementById(id);
  const getE = () => window.GwentEngine;
  const getAI = () => window.GwentAI;
  const isDesktop = () => window.innerWidth >= 1024 && window.innerHeight > 540;
  const getMob = () => window.GWENT_MOBILE;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatSigned(n) {
    if (n > 0) return `+${n}`;
    return String(n);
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

  // ==================== ASSETS HYDRATION ====================
  function resolveAsset(path) {
    const assets = window.GWENT_ASSETS;
    return (assets && assets[path]) ? assets[path] : path;
  }

  function hydrateCssAssets() {
    const assets = window.GWENT_ASSETS;
    if (!assets) return;
    const rootStyle = document.documentElement.style;
    if (assets["assets/bg/table_wood.webp"]) {
      rootStyle.setProperty("--bg-wood-img", `url("${assets["assets/bg/table_wood.webp"]}")`);
    }
    if (assets["assets/icons/overlay_frost.webp"]) {
      rootStyle.setProperty("--overlay-frost-img", `url("${assets["assets/icons/overlay_frost.webp"]}")`);
    }
    if (assets["assets/icons/overlay_fog.webp"]) {
      rootStyle.setProperty("--overlay-fog-img", `url("${assets["assets/icons/overlay_fog.webp"]}")`);
    }
    if (assets["assets/icons/overlay_rain.webp"]) {
      rootStyle.setProperty("--overlay-rain-img", `url("${assets["assets/icons/overlay_rain.webp"]}")`);
    }
    document.querySelectorAll("#setup-screen img[data-src]").forEach(img => {
      const k = img.dataset.src;
      if (k && !img.getAttribute("src")) img.src = resolveAsset(k);
    });
  }

  function hydrateGameIcons() {
    if (gameIconsHydrated) return;
    gameIconsHydrated = true;
    document.querySelectorAll("#game-screen img[data-src]").forEach(img => {
      const k = img.dataset.src;
      if (k && !img.getAttribute("src")) img.src = resolveAsset(k);
    });
  }

  // ==================== FULLSCREEN & LOG DRAWER ====================
  function updateFullscreenButton() {
    const btn = $("btn-fullscreen");
    if (!btn) return;
    const supported = !!(document.documentElement.requestFullscreen || document.fullscreenEnabled);
    if (!supported) {
      btn.classList.add("hidden");
      return;
    }
    const isFs = !!document.fullscreenElement;
    btn.textContent = isFs ? "🗗 退出全螢幕" : "⛶ 全螢幕";
    btn.title = isFs ? "退出全螢幕模式" : "切換全螢幕模式";
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {
          showToast("瀏覽器限制全螢幕切換");
        });
      }
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }

  function openLogDrawer() {
    if (QI) QI.hide(true);
    if (getMob()) { getMob().hideCardDetail(false); getMob().hideTargetBanner(); }
    $("log-drawer-backdrop").classList.remove("hidden");
    $("log-drawer").classList.remove("hidden");
  }

  function closeLogDrawer() {
    $("log-drawer-backdrop").classList.add("hidden");
    $("log-drawer").classList.add("hidden");
  }

  function toggleLogDrawer() {
    if ($("log-drawer").classList.contains("hidden")) openLogDrawer();
    else closeLogDrawer();
  }

  // ==================== SETUP PREFS & MATCH AUTO-SAVE ====================
  function loadSetupPrefs() {
    const fallback = { playerFaction: "realms", aiFaction: "random", difficulty: "normal" };
    try {
      const raw = localStorage.getItem(SETUP_PREFS_KEY);
      if (!raw) return fallback;
      const p = JSON.parse(raw);
      return {
        playerFaction: DATA.FACTIONS[p.playerFaction] ? p.playerFaction : fallback.playerFaction,
        aiFaction: p.aiFaction === "random" || DATA.FACTIONS[p.aiFaction] ? p.aiFaction : fallback.aiFaction,
        difficulty: ["easy", "normal", "hard"].includes(p.difficulty) ? p.difficulty : fallback.difficulty
      };
    } catch (e) {
      return fallback;
    }
  }

  function saveSetupPrefs() {
    try {
      localStorage.setItem(SETUP_PREFS_KEY, JSON.stringify({
        playerFaction: setupPlayerFaction,
        aiFaction: setupAiFaction,
        difficulty: setupDifficulty
      }));
    } catch (e) {}
  }

  function saveMatchSnapshot() {
    if (!state) return;
    if (state.phase === "match_end") {
      clearSavedMatch();
      return;
    }
    try {
      const copy = Object.assign({}, state, { _eventQueue: [] });
      localStorage.setItem(SAVED_MATCH_KEY, JSON.stringify({
        version: 2,
        savedAt: Date.now(),
        state: copy
      }));
    } catch (e) {}
  }

  function loadSavedMatch() {
    try {
      const raw = localStorage.getItem(SAVED_MATCH_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.state || !parsed.state.players || !parsed.state.players.player || !parsed.state.players.ai) {
        return null;
      }
      if (parsed.state.phase === "match_end") return null;
      return parsed;
    } catch (e) {
      return null;
    }
  }

  function clearSavedMatch() {
    try { localStorage.removeItem(SAVED_MATCH_KEY); } catch (e) {}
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
    try { localStorage.setItem(FONT_SCALE_KEY, v); } catch (e) {}

    document.querySelectorAll("#font-size-ctrl .fs-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.fs === v);
    });
    document.querySelectorAll("#set-font-group .seg-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.fsOpt === v);
    });

    if (opts.push) window.gwentSyncPush();
  }

  function updateSyncButtonUI(status, titleText) {
    const btn = $("gwent-sync-btn");
    const label = $("sync-btn-label");
    if (!btn) return;
    btn.classList.toggle("is-synced", status === "synced");
    btn.classList.toggle("is-error", status === "error");
    if (titleText) btn.title = titleText;
    if (label) label.textContent = status === "synced" ? "已同步" : "同步";
  }

  function updateCloudPanel(user) {
    const st = $("cloud-status");
    if (!st) return;
    st.textContent = user ? `${user.email || user.displayName || ""}・已同步` : "尚未登入（本機自動保存設定與戰局）";
    $("cloud-login-btn").classList.toggle("hidden", !!user);
    $("cloud-resync-btn").classList.toggle("hidden", !user);
    $("cloud-logout-btn").classList.toggle("hidden", !user);
  }

  window.gwentSyncPush = function () {
    if (firebaseApi && firebaseApi.push) firebaseApi.push();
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
          {
            fontScale: getCurrentFontScale(),
            audio: AUDIO ? AUDIO.getSettings() : null,
            fx: FX ? FX.getSettings() : null,
            setupPrefs: { playerFaction: setupPlayerFaction, aiFaction: setupAiFaction, difficulty: setupDifficulty },
            updatedAt: fsMod.serverTimestamp()
          },
          { merge: true }
        ).then(() => true).catch(() => false);
      };

      authMod.onAuthStateChanged(auth, user => {
        if (user) {
          try { localStorage.setItem(AUTH_HINT_KEY, "1"); } catch (e) {}
          ref = fsMod.doc(db, "duelAccounts", user.uid, "state", "gwent-settings");
          updateSyncButtonUI("synced", `Firebase 已登入：${user.email || user.displayName || ""}`);
          updateCloudPanel(user);
          fsMod.onSnapshot(
            ref,
            snap => {
              const d = snap.data();
              if (!d) return;
              if (d.fontScale) applyFontScale(d.fontScale, { push: false });
              if (d.audio && AUDIO) {
                AUDIO.updateSettings(d.audio);
                updateMuteButtonIcon();
              }
              if (d.fx && FX) FX.updateSettings(d.fx);
            },
            err => updateSyncButtonUI("error", `Firebase 同步失敗：${err.code || "error"}`)
          );
        } else {
          try { localStorage.removeItem(AUTH_HINT_KEY); } catch (e) {}
          ref = null;
          updateSyncButtonUI("idle", "Firebase 登入同步");
          updateCloudPanel(null);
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
    try { shouldReconnect = localStorage.getItem(AUTH_HINT_KEY) === "1"; } catch (e) {}
    if (!shouldReconnect) return;
    const trigger = () => { ensureFirebaseSync().catch(() => {}); };
    window.addEventListener("load", () => {
      setTimeout(() => {
        if ("requestIdleCallback" in window) window.requestIdleCallback(trigger, { timeout: 2000 });
        else trigger();
      }, 1800);
    }, { once: true });
  }

  // ==================== TIMERS, MOOD & SCREEN SWITCHING ====================
  function clearAiTimer() {
    if (aiTurnTimer) {
      clearTimeout(aiTurnTimer);
      aiTurnTimer = null;
    }
  }

  function updateBgmMood() {
    if (!AUDIO) return;
    if (!state || !$("setup-screen").classList.contains("hidden") || state.phase === "match_end") {
      AUDIO.setMood("tavern");
      return;
    }
    const isDecider = state.round >= 3 || (state.players.player.gems === 1 && state.players.ai.gems === 1);
    AUDIO.setMood(isDecider ? "decider" : "battle");
  }

  function updateMuteButtonIcon() {
    const btn = $("btn-quick-mute");
    if (!btn || !AUDIO) return;
    const s = AUDIO.getSettings();
    const muted = !s.bgmEnabled && !s.sfxEnabled;
    btn.textContent = muted ? "🔇" : "🔊";
    btn.title = muted ? "已靜音（點擊恢復音訊）" : "點擊快速靜音";
  }

  function enterMatchView() {
    hydrateGameIcons();
    if (QI) QI.hide(true);
    document.documentElement.classList.add("in-match");
    document.body.classList.add("in-match");
    $("setup-screen").classList.add("hidden");
    $("game-screen").classList.remove("hidden");
    $("btn-open-log").classList.remove("hidden");
    document.querySelectorAll(".tool-game-only").forEach(el => el.classList.remove("hidden"));
    updateBgmMood();
  }

  function returnToSetup() {
    matchEpoch++;
    lastTurnSide = null;
    lastRowCardUids = {};
    clearAiTimer();
    if (getMob()) { getMob().hideCardDetail(false); getMob().hideTargetBanner(); }
    closeLogDrawer();
    if (QI) QI.hide(true);
    if (FX) {
      FX.skipAll();
      FX.setActiveWeather({ frost: false, fog: false, rain: false });
    }
    if (state && state.phase !== "match_end") saveMatchSnapshot();
    isBusy = false;
    isMulliganSwapping = false;
    selectedHandUid = null;
    hoveredHandUid = null;
    mulliganSelectedUid = null;
    mulliganPickedUids = [];
    lastMulliganNewUids = [];
    pickerSelectedUid = null;
    lastBannerTurnKey = "";

    [
      "mulligan-modal", "scoiatael-modal", "pass-modal", "full-hand-modal",
      "picker-modal", "inspect-modal", "log-modal", "round-modal",
      "match-end-modal", "tools-modal"
    ].forEach(id => {
      const el = $(id);
      if (el) el.classList.add("hidden");
    });

    document.documentElement.classList.remove("in-match");
    document.body.classList.remove("in-match");
    $("game-screen").classList.add("hidden");
    $("btn-open-log").classList.add("hidden");
    document.querySelectorAll(".tool-game-only").forEach(el => el.classList.add("hidden"));
    $("setup-screen").classList.remove("hidden");
    window.scrollTo(0, 0);
    renderSetupScreen();
    updateBgmMood();
  }

  // ==================== SETUP SCREEN ====================
  function renderSetupScreen() {
    const saved = loadSavedMatch();
    const resumeCard = $("resume-match-card");
    if (saved && saved.state) {
      const s = saved.state;
      const pf = DATA.FACTIONS[s.players.player.factionId];
      const af = DATA.FACTIONS[s.players.ai.factionId];
      const diffLabel = (DIFF_OPTIONS.find(d => d.id === s.difficulty) || DIFF_OPTIONS[1]).nameZh;
      $("resume-match-summary").textContent =
        `${pf ? pf.nameZh : ""} vs ${af ? af.nameZh : ""}（${diffLabel} AI）｜第 ${s.round} 局・我方手牌 ${s.players.player.hand.length} 張`;
      resumeCard.classList.remove("hidden");
    } else {
      resumeCard.classList.add("hidden");
    }

    const grid = $("player-faction-grid");
    grid.innerHTML = FACTION_ORDER.map(fid => {
      const f = DATA.FACTIONS[fid];
      const leader = DATA.getCardDef(f.leaderId);
      const leaderAb = DATA.ABILITIES[leader.abilities[0]];
      const isSel = setupPlayerFaction === fid;
      return `
        <button type="button" class="faction-card ${isSel ? "selected" : ""}" data-player-faction="${fid}">
          <div class="faction-card-top">
            <img src="${resolveAsset(f.shield)}" alt="${f.nameZh}" class="faction-card-shield" width="36" height="40" decoding="async">
            <div>
              <div class="faction-card-zh">${f.nameZh}</div>
              <div class="faction-card-en">${f.nameEn}</div>
            </div>
          </div>
          <div class="faction-perk-box">
            <strong>特性・${f.perkTitleZh}：</strong>${f.perkDescZh}
          </div>
          <div class="faction-leader-row">
            <div>
              <div><strong style="color:#DFC68B">領袖：${leader.nameZh}</strong></div>
              <div>${leaderAb.descZh}</div>
            </div>
          </div>
        </button>
      `;
    }).join("");

    grid.querySelectorAll("[data-player-faction]").forEach(btn => {
      btn.addEventListener("click", () => {
        if (AUDIO) AUDIO.playSfx("select");
        if (QI) QI.hide(true);
        setupPlayerFaction = btn.dataset.playerFaction;
        saveSetupPrefs();
        renderSetupScreen();
      });
    });

    renderSelectedFactionBrief(setupPlayerFaction);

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
        ${c.shield ? `<img src="${resolveAsset(c.shield)}" alt="" width="18" height="20" decoding="async">` : "🎲"}
        <span>${c.nameZh}</span>
      </button>
    `).join("");

    aiPills.querySelectorAll("[data-ai-faction]").forEach(btn => {
      btn.addEventListener("click", () => {
        if (AUDIO) AUDIO.playSfx("select");
        setupAiFaction = btn.dataset.aiFaction;
        saveSetupPrefs();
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
        if (AUDIO) AUDIO.playSfx("select");
        setupDifficulty = btn.dataset.diff;
        saveSetupPrefs();
        renderSetupScreen();
      });
    });
  }

  function renderSelectedFactionBrief(factionId) {
    const box = $("selected-faction-brief");
    if (!box) return;
    const f = DATA.FACTIONS[factionId];
    const deckDef = DATA.PREMADE_DECKS[factionId];
    const leaderDef = DATA.getCardDef(deckDef.leaderId);

    let total = 0;
    let units = 0;
    let heroes = 0;
    const entries = deckDef.entries.map(([cid, count]) => {
      const def = DATA.getCardDef(cid);
      total += count;
      if (def.type === "unit") units += count;
      if (def.hero) heroes += count;
      return { def, count };
    });
    entries.sort((a, b) => {
      if (a.def.type !== b.def.type) return a.def.type === "unit" ? -1 : 1;
      if ((b.def.strength || 0) !== (a.def.strength || 0)) return (b.def.strength || 0) - (a.def.strength || 0);
      return a.def.hero === b.def.hero ? 0 : (a.def.hero ? -1 : 1);
    });

    const items = [{ def: leaderDef, count: 1, isLeader: true }].concat(entries);
    const groupItems = items.map(it => ({ def: it.def }));

    box.innerHTML = `
      <div class="brief-head">
        <div class="brief-title">${f.nameZh}・預組牌組一覽（懸停或點擊即時看能力）</div>
        <div class="brief-stats">共 ${total} 張（單位 ${units}｜英雄 ${heroes}｜特殊／天氣 ${total - units}）</div>
      </div>
      <div class="brief-deck-strip">
        ${items.map((it, idx) => `
          <button type="button" class="brief-card-chip ${it.def.hero ? "is-hero" : ""}" data-brief-idx="${idx}">
            <span>${it.isLeader ? "👑 " : ""}${escapeHtml(it.def.nameZh)}</span>
            ${it.def.type === "unit" ? `<strong>${it.def.strength}</strong>` : ""}
            ${it.count > 1 ? `<small>×${it.count}</small>` : ""}
          </button>
        `).join("")}
      </div>
    `;

    box.querySelectorAll("[data-brief-idx]").forEach(btn => {
      const idx = Number(btn.dataset.briefIdx);
      const def = items[idx].def;
      const openBig = () => openInspector(groupItems, idx, `${f.nameZh}預組牌組`);

      btn.addEventListener("mouseenter", () => {
        if (isDesktop() && QI) QI.show(btn, { def, onInspect: openBig }, { pin: false });
      });
      btn.addEventListener("mouseleave", () => {
        if (isDesktop() && QI) QI.scheduleHide();
      });
      btn.addEventListener("click", ev => {
        ev.stopPropagation();
        if (AUDIO) AUDIO.playSfx("select");
        if (QI) {
          QI.show(btn, { def, onInspect: openBig }, { pin: true, force: true });
        } else {
          openBig();
        }
      });
    });
  }

  function openDeckPreview(factionId) {
    if (QI) QI.hide(true);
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
      const order = { unit: 0, special: 1, weather: 2 };
      if (a.def.type !== b.def.type) return (order[a.def.type] ?? 9) - (order[b.def.type] ?? 9);
      if ((b.def.strength || 0) !== (a.def.strength || 0)) return (b.def.strength || 0) - (a.def.strength || 0);
      return a.def.hero === b.def.hero ? 0 : (a.def.hero ? -1 : 1);
    });

    currentPickerMode = "deck";
    $("picker-title").textContent = `${f.nameZh}・完整預組牌表`;
    $("picker-sub").textContent = `領袖：${leaderDef.nameZh}｜共 ${total} 張（單位 ${units} 張、特殊與天氣 ${total - units} 張）— 懸停或點擊檢視能力。`;
    $("btn-close-picker").classList.remove("hidden");
    $("picker-confirm-bar").classList.add("hidden");

    const grid = $("picker-grid");
    const items = [{ def: leaderDef, count: 1, isLeader: true }].concat(entries);
    const groupItems = items.map(it => ({ def: it.def }));

    grid.innerHTML = items.map((item, idx) => {
      const d = item.def;
      const strBadge = d.type === "unit" ? `<span class="card-str-pill ${d.hero ? "hero" : ""}">${d.strength}</span>` : "";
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
      const idx = Number(el.dataset.previewIdx);
      const def = items[idx].def;
      const openBig = () => openInspector(groupItems, idx, `${f.nameZh}牌表`);

      el.addEventListener("mouseenter", () => {
        if (isDesktop() && QI) QI.show(el, { def, onInspect: openBig }, { pin: false });
      });
      el.addEventListener("mouseleave", () => {
        if (isDesktop() && QI) QI.scheduleHide();
      });
      el.addEventListener("click", ev => {
        ev.stopPropagation();
        if (AUDIO) AUDIO.playSfx("select");
        if (QI) QI.show(el, { def, onInspect: openBig }, { pin: true, force: true });
        else openBig();
      });
    });

    $("picker-modal").classList.remove("hidden");
  }

  // ==================== START & RESUME MATCH ====================
  function startNewMatch(pFac, aFacChoice, diff) {
    const E = getE();
    if (!E) {
      showToast("遊戲引擎尚未載入，請重新整理頁面");
      return;
    }

    matchEpoch++;
    lastTurnSide = null;
    lastRowCardUids = {};
    clearAiTimer();
    closeLogDrawer();
    if (QI) QI.hide(true);
    if (getMob()) { getMob().hideCardDetail(false); getMob().hideTargetBanner(); }
    if (FX) FX.skipAll();
    isBusy = false;
    isMulliganSwapping = false;
    selectedHandUid = null;
    hoveredHandUid = null;
    mulliganSelectedUid = null;
    mulliganPickedUids = [];
    lastMulliganNewUids = [];
    lastBannerTurnKey = "";

    let actualAiFac = aFacChoice;
    if (actualAiFac === "random") {
      actualAiFac = FACTION_ORDER[Math.floor(Math.random() * FACTION_ORDER.length)];
    }

    state = E.createMatch(pFac, actualAiFac, diff);
    saveMatchSnapshot();

    if (AUDIO) AUDIO.playSfx("shuffle");
    enterMatchView();
    ["round-modal", "match-end-modal", "scoiatael-modal", "picker-modal", "pass-modal", "full-hand-modal"].forEach(id => {
      $(id).classList.add("hidden");
    });

    if (FX) FX.setActiveWeather({ frost: false, fog: false, rain: false });
    renderBoard();
    openMulliganModal();
  }

  function resumeSavedMatch() {
    const E = getE();
    const saved = loadSavedMatch();
    if (!E || !saved || !saved.state) {
      showToast("找不到可繼續的存檔");
      renderSetupScreen();
      return;
    }

    matchEpoch++;
    lastTurnSide = null;
    lastRowCardUids = {};
    clearAiTimer();
    closeLogDrawer();
    if (QI) QI.hide(true);
    if (getMob()) { getMob().hideCardDetail(false); getMob().hideTargetBanner(); }
    isBusy = false;
    isMulliganSwapping = false;
    selectedHandUid = null;
    hoveredHandUid = null;
    mulliganSelectedUid = null;
    mulliganPickedUids = [];
    lastMulliganNewUids = [];
    lastBannerTurnKey = "";

    state = saved.state;
    state._eventQueue = [];
    E.syncUidCounterFromState(state);

    enterMatchView();
    if (FX) {
      FX.setActiveWeather({
        frost: !!state.weather.frost,
        fog: !!state.weather.fog,
        rain: !!state.weather.rain
      });
    }

    if (state.phase === "mulligan") {
      renderBoard();
      openMulliganModal();
    } else {
      afterStateChange({ skipFx: true });
    }
    showToast("已恢復上次的未完成對戰");
  }

  // ==================== MULLIGAN (5x2 DESKTOP + NO DOM REBUILD ON SELECT + SWAP LOCK) ====================
  function openMulliganModal() {
    if (!state || state.phase !== "mulligan") {
      $("mulligan-modal").classList.add("hidden");
      return;
    }
    const hand = state.players.player.hand;
    mulliganPickedUids = mulliganPickedUids.filter(u => hand.some(c => c.uid === u));
    if (!mulliganSelectedUid || !hand.some(c => c.uid === mulliganSelectedUid)) {
      mulliganSelectedUid = hand[0] ? hand[0].uid : null;
    }
    $("mulligan-modal").classList.remove("hidden");
    renderMulliganGrid();
    updateMulliganSelectionUI();
  }

  // Only called when hand actually changes (open or after batch swap) — NEVER on card click selection!
  function renderMulliganGrid() {
    if (!state || state.phase !== "mulligan") return;
    const hand = state.players.player.hand;
    const grid = $("mulligan-grid");
    const groupItems = hand.map(card => ({
      def: DATA.getCardDef(card.cardId),
      mulliganUid: card.uid
    }));

    grid.innerHTML = hand.map(card => {
      const def = DATA.getCardDef(card.cardId);
      const isNew = lastMulliganNewUids.includes(card.uid);
      const strBadge = def.type === "unit"
        ? `<span class="card-str-pill ${def.hero ? "hero" : ""}">${def.strength}</span>`
        : "";
      const rowLabel = DATA.ROWS[def.row] ? DATA.ROWS[def.row].shortZh : "";
      const abNames = def.abilities.map(a => (DATA.ABILITIES[a] ? DATA.ABILITIES[a].nameZh : "")).filter(Boolean).join("・");
      return `
        <button type="button" class="picker-card ${def.hero ? "is-hero" : ""} ${isNew ? "fx-mulligan-in" : ""}" data-mulligan-uid="${card.uid}">
          <span class="mulligan-pick-badge">✓ 待換</span>
          ${isNew ? `<span class="mulligan-new-badge">新抽</span>` : ""}
          <div class="picker-card-art-wrap">
            <img class="art" src="${DATA.getCardThumb(def)}" alt="${escapeHtml(def.nameZh)}" width="180" height="259" loading="lazy" decoding="async">
            ${strBadge}
          </div>
          <div class="picker-card-foot">
            <div class="picker-card-name">${escapeHtml(def.nameZh)}</div>
            <div class="picker-card-meta">${rowLabel}${abNames ? `・${abNames}` : ""}</div>
          </div>
        </button>
      `;
    }).join("");

    grid.querySelectorAll("[data-mulligan-uid]").forEach((el, idx) => {
      const uid = el.dataset.mulliganUid;
      const def = DATA.getCardDef(hand[idx].cardId);

      el.addEventListener("mouseenter", () => {
        if (isDesktop() && !isMulliganSwapping && QI) {
          QI.show(el, {
            def,
            onInspect: () => openInspector(groupItems, idx, "開局手牌")
          }, { pin: false });
        }
      });
      el.addEventListener("mouseleave", () => {
        if (isDesktop() && QI) QI.scheduleHide();
      });
      el.addEventListener("click", () => {
        if (isMulliganSwapping) return;
        if (AUDIO) AUDIO.playSfx("select");
        if (QI) QI.hide(true);
        mulliganSelectedUid = uid;
        lastMulliganNewUids = [];

        if (state.mulliganLeft > 0) {
          const pos = mulliganPickedUids.indexOf(uid);
          if (pos >= 0) {
            mulliganPickedUids.splice(pos, 1);
          } else if (mulliganPickedUids.length < state.mulliganLeft) {
            mulliganPickedUids.push(uid);
          } else {
            showToast(`最多可同時勾選 ${state.mulliganLeft} 張，再點已勾選卡牌可取消`);
          }
        }
        // Update selection in-place WITHOUT rebuilding DOM (preserves dblclick & focus!)
        updateMulliganSelectionUI();
      });
      el.addEventListener("dblclick", () => {
        if (isMulliganSwapping) return;
        if (QI) QI.hide(true);
        openInspector(groupItems, idx, "開局手牌");
      });
    });
  }

  function updateMulliganSelectionUI() {
    if (!state || state.phase !== "mulligan") return;
    const hand = state.players.player.hand;
    const maxPick = state.mulliganLeft;
    mulliganPickedUids = mulliganPickedUids.filter(u => hand.some(c => c.uid === u)).slice(0, maxPick);
    const pickCount = mulliganPickedUids.length;

    $("mulligan-counter").textContent =
      maxPick > 0 ? `已勾選 ${pickCount} / 可換 ${maxPick} 張` : "換牌次數已用完";

    const finishBtn = $("btn-finish-mulligan");
    if (finishBtn) {
      finishBtn.disabled = isMulliganSwapping;
      finishBtn.classList.toggle("is-primary-highlight", maxPick === 0 || pickCount === 0);
    }

    // Toggle .is-picked (batch discard) and .is-focused (inspector preview) in-place
    $("mulligan-grid").querySelectorAll("[data-mulligan-uid]").forEach(el => {
      const uid = el.dataset.mulliganUid;
      const isPicked = mulliganPickedUids.includes(uid);
      const isFocused = uid === mulliganSelectedUid;
      el.classList.toggle("is-picked", isPicked);
      el.classList.toggle("is-selected", isPicked || isFocused);
      el.classList.toggle("is-focused", isFocused);
      el.disabled = isMulliganSwapping;
    });

    const selCard = mulliganSelectedUid ? hand.find(c => c.uid === mulliganSelectedUid) : null;
    const canBatchSwap = !isMulliganSwapping && maxPick > 0 && pickCount > 0 && state.players.player.deck.length > 0;
    const batchLabel = maxPick <= 0
      ? "換牌次數已用完"
      : pickCount > 0
      ? `一次換取已選（${pickCount} 張）`
      : `請點選欲棄換的卡牌（0 / ${maxPick}）`;

    const batchBtn = $("btn-mulligan-swap-batch");
    if (batchBtn) {
      batchBtn.disabled = !canBatchSwap;
      batchBtn.textContent = batchLabel;
      batchBtn.classList.toggle("hidden", maxPick <= 0);
    }

    // Desktop right parchment detail pane
    const dEmpty = $("mulligan-detail-empty");
    const dContent = $("mulligan-detail-content");
    if (selCard) {
      const def = DATA.getCardDef(selCard.cardId);
      const rowInfo = DATA.ROWS[def.row];
      const abList = DATA.getAbilityListForCard(def);

      dEmpty.classList.add("hidden");
      dContent.classList.remove("hidden");

      $("mul-detail-art").src = DATA.getCardThumb(def);
      $("mul-detail-art").alt = def.nameZh;
      const strEl = $("mul-detail-str");
      if (def.type === "unit") {
        strEl.classList.remove("hidden");
        strEl.className = `card-str-pill ${def.hero ? "hero" : ""}`;
        strEl.textContent = def.strength;
      } else {
        strEl.classList.add("hidden");
      }

      $("mul-detail-name").textContent = def.nameZh;
      $("mul-detail-meta").textContent = `${rowInfo ? rowInfo.nameZh : ""}${def.type === "unit" ? `｜基礎戰力 ${def.strength}` : ""}${def.hero ? "｜英雄" : ""}`;

      $("mul-detail-abilities").innerHTML = abList.length
        ? abList.map(ab => `
            <div class="qi-ab-row">
              <img src="${resolveAsset(ab.icon)}" alt="" class="qi-ab-icon" width="20" height="20" decoding="async">
              <div class="qi-ab-text"><span class="qi-keyword">${escapeHtml(ab.nameZh)}</span>：${escapeHtml(ab.descZh)}</div>
            </div>
          `).join("")
        : `<div class="qi-ab-plain">一般單位，提供 ${def.strength} 點基礎戰力，無額外特殊能力。</div>`;

      if (def.noteZh) {
        $("mul-detail-abilities").innerHTML += `<div class="inspect-note">${escapeHtml(def.noteZh)}</div>`;
      }

      $("btn-mulligan-swap-desk").disabled = !canBatchSwap;
      $("btn-mulligan-swap-desk").textContent = pickCount > 0 ? `一次換取已選（${pickCount} 張）` : (maxPick > 0 ? "請先點選要換的牌" : "已達換牌上限");
      $("btn-mulligan-inspect-desk").disabled = isMulliganSwapping;

      // Mobile selected bar
      const absText = abList.map(a => `${a.nameZh}：${a.descZh}`).join("｜");
      $("mulligan-sel-name").textContent = `${def.nameZh}${def.type === "unit" ? `（戰力 ${def.strength}）` : ""}`;
      $("mulligan-sel-desc").textContent = absText || `${rowInfo ? rowInfo.nameZh : ""}・無特殊能力`;
      $("btn-mulligan-swap").disabled = !canBatchSwap;
      $("btn-mulligan-swap").textContent = pickCount > 0 ? `一次換取（${pickCount} 張）` : "請勾選卡牌";
      $("mulligan-selected-bar").classList.remove("hidden");
    } else {
      dEmpty.classList.remove("hidden");
      dContent.classList.add("hidden");
      $("mulligan-selected-bar").classList.add("hidden");
    }
  }

  // Batch Mulligan Swap: swap 1 or 2 selected cards together in one click!
  function performBatchMulliganSwap(uidsToSwap) {
    const E = getE();
    const targets = (uidsToSwap && uidsToSwap.length ? uidsToSwap.slice() : mulliganPickedUids.slice());
    if (!state || state.phase !== "mulligan" || state.mulliganLeft <= 0 || targets.length === 0 || isMulliganSwapping) return;

    isMulliganSwapping = true;
    if (QI) QI.hide(true);
    updateMulliganSelectionUI();

    const drawnUids = [];
    const swappedElements = [];
    for (const uid of targets) {
      if (state.mulliganLeft <= 0 || state.players.player.deck.length <= 0) break;
      const cardEl = document.querySelector(`[data-mulligan-uid="${uid}"]`);
      if (cardEl) swappedElements.push(cardEl);
      const drawn = E.mulliganSwap(state, "player", uid);
      E.drainEvents(state);
      if (drawn) drawnUids.push(drawn.uid);
    }

    if (drawnUids.length === 0) {
      isMulliganSwapping = false;
      updateMulliganSelectionUI();
      return;
    }

    mulliganPickedUids = [];
    saveMatchSnapshot();
    if (AUDIO) AUDIO.playSfx("draw");

    const finishAnim = () => {
      lastMulliganNewUids = drawnUids;
      mulliganSelectedUid = drawnUids[0] || mulliganSelectedUid;
      isMulliganSwapping = false;
      if (state && state.phase === "mulligan") {
        renderMulliganGrid();
        updateMulliganSelectionUI();
      }
      renderBoard();
      showToast(`已一次換取 ${drawnUids.length} 張新牌`);
    };

    if (swappedElements.length > 0 && FX && !FX.isOff()) {
      swappedElements.forEach(el => el.classList.add("fx-mulligan-out"));
      setTimeout(finishAnim, Math.round(220 * FX.speedScale()));
    } else {
      finishAnim();
    }
  }

  // Single-card fallback (e.g., from Big Inspector button)
  function performMulliganSwapByUid(uid) {
    if (uid) performBatchMulliganSwap([uid]);
  }

  function finishMulliganAndProceed() {
    const E = getE();
    const AI = getAI();
    if (!state || state.phase !== "mulligan" || isMulliganSwapping) return;
    if (QI) QI.hide(true);
    mulliganSelectedUid = null;
    mulliganPickedUids = [];
    lastMulliganNewUids = [];
    $("mulligan-modal").classList.add("hidden");
    E.finishMulligan(state, AI.performMulligan);
    afterStateChange();
  }

  // ==================== HAND SORTING ====================
  function sortHandCards(hand, mode = "power") {
    const rowOrder = { close: 0, agile: 1, ranged: 2, siege: 3, special: 4, weather: 5 };
    return hand.slice().sort((a, b) => {
      const da = DATA.getCardDef(a.cardId);
      const db = DATA.getCardDef(b.cardId);
      if (mode === "row") {
        const ra = rowOrder[da.row] ?? 9;
        const rb = rowOrder[db.row] ?? 9;
        if (ra !== rb) return ra - rb;
        return (db.strength || 0) - (da.strength || 0);
      }
      if (mode === "type") {
        const rank = d => (d.hero ? 0 : d.type === "unit" ? 1 : d.type === "weather" ? 2 : 3);
        const ra = rank(da);
        const rb = rank(db);
        if (ra !== rb) return ra - rb;
        return (db.strength || 0) - (da.strength || 0);
      }
      if (mode === "ability") {
        const aa = (da.abilities[0] || (da.hero ? "hero" : "zzz"));
        const ab = (db.abilities[0] || (db.hero ? "hero" : "zzz"));
        if (aa !== ab) return aa.localeCompare(ab);
        return (db.strength || 0) - (da.strength || 0);
      }
      const typeOrder = { unit: 0, special: 1, weather: 2 };
      if (typeOrder[da.type] !== typeOrder[db.type]) {
        return typeOrder[da.type] - typeOrder[db.type];
      }
      if ((db.strength || 0) !== (da.strength || 0)) {
        return (db.strength || 0) - (da.strength || 0);
      }
      if (da.hero !== db.hero) return da.hero ? -1 : 1;
      return 0;
    });
  }

  // ==================== TARGET & PREVIEW CONTEXT ====================
  function getActivePreviewContext() {
    const E = getE();
    if (!state || !E) return null;

    if (state.pendingAction && state.pendingAction.type === "agile_revive" && state.pendingAction.side === "player") {
      const card = state.pendingAction.card;
      const def = DATA.getCardDef(card.cardId);
      return {
        mode: "agile_revive",
        isLocked: true,
        card,
        def,
        canPlayNow: true,
        validRows: [{ side: "player", rowKey: "close" }, { side: "player", rowKey: "ranged" }],
        validUnits: new Set(),
        scorchTargets: new Set(),
        rowBadges: {},
        preview: null,
        isPending: true
      };
    }

    const activeUid = selectedHandUid || hoveredHandUid;
    if (!activeUid) return null;
    const card = state.players.player.hand.find(c => c.uid === activeUid);
    if (!card) return null;

    const def = DATA.getCardDef(card.cardId);
    const isPlayerTurn = state.phase === "playing" && state.activeSide === "player" && !state.players.player.passed && !state.pendingAction && !isBusy;
    const playCheck = isPlayerTurn ? E.canPlayCard(state, "player", card) : { ok: false, reason: "目前非你的回合" };
    const preview = E.previewPlayCard(state, "player", card.uid);

    const validRows = [];
    const validUnits = new Set();
    const scorchTargets = new Set();
    const rowBadges = {};

    if (preview && preview.scorchTargets) {
      preview.scorchTargets.forEach(t => scorchTargets.add(t.uid));
    }

    if (playCheck.ok) {
      if (def.type === "unit") {
        const isSpy = def.abilities.includes("spy");
        const tSide = isSpy ? "ai" : "player";
        if (def.row === "agile") {
          ["close", "ranged"].forEach(rk => {
            validRows.push({ side: "player", rowKey: rk });
            if (preview && preview.rowPreviews && preview.rowPreviews[rk]) {
              const d = preview.rowPreviews[rk].myDelta;
              rowBadges[`player:${rk}`] = { text: formatSigned(d), cls: d > 0 ? "is-pos" : (d < 0 ? "is-neg" : "is-neutral") };
            }
          });
        } else {
          validRows.push({ side: tSide, rowKey: def.row });
          if (preview) {
            const d = isSpy ? preview.oppDelta : preview.myDelta;
            rowBadges[`${tSide}:${def.row}`] = {
              text: isSpy ? `敵 ${formatSigned(d)}・抽2` : formatSigned(d),
              cls: isSpy ? "is-neutral" : (d > 0 ? "is-pos" : (d < 0 ? "is-neg" : "is-neutral"))
            };
          }
        }
      } else if (def.type === "special") {
        if (def.abilities.includes("decoy")) {
          E.getDecoyTargets(state, "player").forEach(t => validUnits.add(t.card.uid));
        } else if (def.abilities.includes("horn")) {
          E.getValidHornRows(state, "player").forEach(rk => {
            validRows.push({ side: "player", rowKey: rk });
            if (preview && preview.rowPreviews && preview.rowPreviews[rk]) {
              const d = preview.rowPreviews[rk].myDelta;
              rowBadges[`player:${rk}`] = { text: `號角 +${d}`, cls: d > 0 ? "is-pos" : "is-neutral" };
            }
          });
        }
      } else if (def.type === "weather") {
        if (def.weatherType === "clear") {
          [["frost", "close"], ["fog", "ranged"], ["rain", "siege"]].forEach(([wt, rk]) => {
            if (state.weather[wt]) {
              validRows.push({ side: "player", rowKey: rk });
              validRows.push({ side: "ai", rowKey: rk });
            }
          });
        } else {
          const rk = E.WEATHER_ROW_MAP[def.weatherType];
          if (rk) {
            validRows.push({ side: "player", rowKey: rk });
            validRows.push({ side: "ai", rowKey: rk });
          }
        }
        if (preview && preview.affectedRows) {
          preview.affectedRows.forEach(ar => {
            rowBadges[`${ar.side}:${ar.rowKey}`] = {
              text: formatSigned(ar.delta),
              cls: ar.delta > 0 ? "is-pos" : (ar.delta < 0 ? "is-neg" : "is-neutral")
            };
          });
        }
      }
    }

    return {
      mode: "hand_selected",
      isLocked: !!selectedHandUid,
      card,
      def,
      canPlayNow: isPlayerTurn && playCheck.ok,
      reason: playCheck.reason || "",
      validRows,
      validUnits,
      scorchTargets,
      rowBadges,
      preview,
      isPending: false
    };
  }

  // ==================== LIGHTWEIGHT PREVIEW HIGHLIGHT UPDATE (Section 11.3: ZERO ROW REBUILDS!) ====================
  function applyPreviewHighlights(ctx) {
    const E = getE();
    if (!state || !E) return;

    const predMyDelta = ctx && ctx.preview && ctx.preview.ok ? ctx.preview.myDelta : 0;
    const predOppDelta = ctx && ctx.preview && ctx.preview.ok ? ctx.preview.oppDelta : 0;

    renderDeltaBadge($("ai-score-delta"), predOppDelta);
    renderDeltaBadge($("desktop-ai-score-delta"), predOppDelta);
    renderDeltaBadge($("player-score-delta"), predMyDelta);
    renderDeltaBadge($("desktop-player-score-delta"), predMyDelta);

    const hasRowTargeting = !!(ctx && ctx.canPlayNow && ctx.validRows && ctx.validRows.length > 0);
    const hasUnitTargeting = !!(ctx && ctx.canPlayNow && ctx.validUnits && ctx.validUnits.size > 0);
    const validRowSet = new Set((ctx && ctx.validRows ? ctx.validRows : []).map(r => `${r.side}:${r.rowKey}`));
    const showDeployCue = hasRowTargeting && (ctx.isLocked || ctx.isPending);
    const showDecoyCue = hasUnitTargeting && ctx.isLocked;

    // Targeting status pill & cancel button in hand bar
    const statusPill = $("targeting-status-pill");
    const cancelSelBtn = $("btn-cancel-selection");
    if (statusPill) {
      if (ctx && ctx.isPending && ctx.mode === "agile_revive") {
        statusPill.textContent = "復活部署：點擊我方發光的近戰或遠程列";
        statusPill.classList.remove("hidden");
      } else if (showDecoyCue) {
        statusPill.textContent = "誘餌目標模式：請點擊發光的我方場上單位回收";
        statusPill.classList.remove("hidden");
      } else if (showDeployCue) {
        statusPill.textContent = "出牌模式：點擊發光戰列空白處即可出牌（點擊場上既有卡僅檢視）";
        statusPill.classList.remove("hidden");
      } else {
        statusPill.classList.add("hidden");
      }
    }
    if (cancelSelBtn) {
      cancelSelBtn.classList.toggle("hidden", !selectedHandUid || !!(ctx && ctx.isPending));
    }

    // Update row classes & badges in-place (ZERO innerHTML rebuild on lanes!)
    for (const side of ["ai", "player"]) {
      for (const rk of E.ROW_KEYS) {
        const key = `${side}:${rk}`;
        const rowContainer = document.querySelector(`.battle-row[data-side="${side}"][data-row="${rk}"]`);
        if (!rowContainer) continue;

        const isValidRow = hasRowTargeting && validRowSet.has(key);
        const isDimmedRow = (hasRowTargeting && !isValidRow) || (hasUnitTargeting && side === "ai");

        rowContainer.classList.toggle("target-valid", isValidRow);
        rowContainer.classList.toggle("target-dimmed", isDimmedRow);

        const oldBadge = rowContainer.querySelector(".row-preview-badge");
        if (oldBadge) oldBadge.remove();
        if (ctx && ctx.rowBadges && ctx.rowBadges[key]) {
          const b = document.createElement("span");
          b.className = `row-preview-badge ${ctx.rowBadges[key].cls}`;
          b.textContent = ctx.rowBadges[key].text;
          rowContainer.appendChild(b);
        }

        const oldHint = rowContainer.querySelector(".row-deploy-hint");
        if (oldHint) oldHint.remove();
        if (isValidRow && showDeployCue) {
          const h = document.createElement("span");
          h.className = "row-deploy-hint";
          h.textContent = ctx.def && ctx.def.type === "special" && ctx.def.abilities.includes("horn")
            ? "點擊此列吹響號角"
            : "點擊此列部署";
          rowContainer.appendChild(h);
        }

        // Update existing board cards' target/scorch classes in-place!
        const lane = $(`lane-${side}-${rk}`);
        if (!lane) continue;
        lane.querySelectorAll(".board-card").forEach(btn => {
          const uid = btn.dataset.boardUid;
          const isTargetUnit = hasUnitTargeting && side === "player" && ctx.validUnits.has(uid);
          const isDimmedUnit = hasUnitTargeting && !isTargetUnit;
          const isScorchVictim = !!(ctx && ctx.scorchTargets && ctx.scorchTargets.has(uid));

          btn.classList.toggle("target-card", isTargetUnit);
          btn.classList.toggle("target-dimmed", isDimmedUnit);
          btn.classList.toggle("scorch-preview-target", isScorchVictim);

          const oldScorchTag = btn.querySelector(".scorch-target-tag");
          if (isScorchVictim && !oldScorchTag) {
            const tag = document.createElement("span");
            tag.className = "scorch-target-tag";
            tag.textContent = "🔥將摧毀";
            btn.appendChild(tag);
          } else if (!isScorchVictim && oldScorchTag) {
            oldScorchTag.remove();
          }

          const oldDecoyTag = btn.querySelector(".decoy-target-tag");
          if (isTargetUnit && showDecoyCue && !oldDecoyTag) {
            const tag = document.createElement("span");
            tag.className = "decoy-target-tag";
            tag.textContent = "點擊回收";
            btn.appendChild(tag);
          } else if ((!isTargetUnit || !showDecoyCue) && oldDecoyTag) {
            oldDecoyTag.remove();
          }
        });
      }
    }

    // Also update hand card .selected class in-place without rebuilding tray
    $("player-hand").querySelectorAll(".hand-card").forEach(btn => {
      btn.classList.toggle("selected", btn.dataset.handUid === selectedHandUid);
    });
  }

  // ==================== BOARD RENDERING ====================
  function renderGems(containerEl, count) {
    if (!containerEl) return;
    let html = "";
    for (let i = 0; i < 2; i++) {
      const src = resolveAsset(i < count ? "assets/icons/icon_gem_on.webp" : "assets/icons/icon_gem_off.webp");
      html += `<img class="gem-icon" src="${src}" alt="${i < count ? "保有寶石" : "已失寶石"}" width="16" height="16" decoding="async">`;
    }
    containerEl.innerHTML = html;
  }

  function renderDeltaBadge(el, delta) {
    if (!el) return;
    if (!delta) {
      el.classList.add("hidden");
      el.classList.remove("is-pos", "is-neg");
      el.textContent = "";
      return;
    }
    el.classList.remove("hidden", "is-pos", "is-neg");
    el.classList.add(delta > 0 ? "is-pos" : "is-neg");
    el.textContent = formatSigned(delta);
  }

  function renderGravePileVisual(containerId, countId, graveArr) {
    const box = $(containerId);
    const countEl = $(countId);
    if (countEl) countEl.textContent = graveArr.length;
    if (!box) return;
    const topCard = graveArr.length > 0 ? graveArr[graveArr.length - 1] : null;
    const topDef = topCard ? DATA.getCardDef(topCard.cardId) : null;
    box.innerHTML = topDef
      ? `<img src="${DATA.getCardThumb(topDef)}" alt="${escapeHtml(topDef.nameZh)}" width="120" height="172" decoding="async"><span class="pile-count-badge" id="${countId}">${graveArr.length}</span>`
      : `<span class="grave-empty-glyph">墓</span><span class="pile-count-badge" id="${countId}">0</span>`;
  }

  // ==================== AUTHORITATIVE TURN UI STATE (v2.3 Section 11.2) ====================
  function getTurnUIState() {
    const E = getE();
    if (!state || !E) {
      return {
        isPlaying: false, canAct: false, leaderReadyNow: false,
        isAnimating: false, hasPlayerPending: false,
        centerText: "", centerClass: "",
        waitLabel: "等待中", waitSub: ""
      };
    }
    const p = state.players.player;
    const a = state.players.ai;
    const isPlaying = state.phase === "playing";
    const hasPlayerPending = !!(state.pendingAction && state.pendingAction.side === "player");
    const isAnimating = isPlaying && isBusy;
    const canAct = isPlaying && state.activeSide === "player" && !p.passed && !state.pendingAction && !isBusy;
    const leaderReadyNow = canAct && E.canUseLeader(state, "player").ok;

    let centerText = "";
    let centerClass = "";
    let waitLabel = "等待對手";
    let waitSub = "AI 正在出牌…";

    if (isPlaying) {
      if (hasPlayerPending) {
        centerText = state.pendingAction.type === "agile_revive" ? "請選復活戰列" : "請選擇目標單位";
        centerClass = "is-player";
      } else if (isAnimating) {
        centerText = "動畫結算中…";
        centerClass = "is-ai";
        waitLabel = "動畫結算中…";
        waitSub = "請稍候";
      } else if (canAct) {
        const diff = E.getTotalScore(state, "player") - E.getTotalScore(state, "ai");
        const diffTag = diff > 0 ? `・+${diff}` : diff < 0 ? `・${diff}` : "";
        centerText = a.passed ? `對手已 Pass${diffTag}` : `輪到你出牌${diffTag}`;
        centerClass = "is-player";
      } else if (p.passed) {
        centerText = "你已 Pass・對手行動";
        centerClass = "is-ai";
        waitLabel = "本局已 Pass";
        waitSub = "等待對手結束";
      } else {
        centerText = "對手思考中…";
        centerClass = "is-ai";
        waitLabel = "等待對手";
        waitSub = "AI 正在出牌…";
      }
    } else if (state.phase === "mulligan") {
      centerText = "開局換牌";
    } else if (state.phase === "choose_first") {
      centerText = "決定先手";
    } else if (state.phase === "round_end") {
      centerText = "本局結算";
    } else if (state.phase === "match_end") {
      centerText = "對決結束";
    }

    return {
      isPlaying, canAct, leaderReadyNow, isAnimating, hasPlayerPending,
      centerText, centerClass, waitLabel, waitSub
    };
  }

  function enterMobileTargetingMode(cardObj) {
    if (!state || !cardObj || !getMob()) return;
    const d = DATA.getCardDef(cardObj.cardId);
    selectedHandUid = cardObj.uid;
    const ctx = getActivePreviewContext();
    const tState = getTurnUIState();
    applyPreviewHighlights(ctx);
    renderMobileSelectionAndBottomBar(ctx, tState.leaderReadyNow, tState.canAct);
    const targetTitle = d.abilities.includes("decoy")
      ? "誘餌：選擇我方場上單位"
      : d.row === "agile" ? `敏捷：${d.nameZh}` : "指揮官號角：選擇戰列";
    const targetSub = d.abilities.includes("decoy")
      ? "點擊發光的非英雄單位回收至手牌"
      : d.row === "agile" ? "點擊發光的近戰或遠程列部署" : "點擊發光的我方戰列吹響號角";
    getMob().showTargetBanner(targetTitle, targetSub, () => {
      selectedHandUid = null;
      const nextCtx = getActivePreviewContext();
      const nextTurn = getTurnUIState();
      applyPreviewHighlights(nextCtx);
      renderMobileSelectionAndBottomBar(nextCtx, nextTurn.leaderReadyNow, nextTurn.canAct);
    });
  }

  function buildMobileHandBrowserItems() {
    const E = getE();
    if (!state || !E) return [];
    const sorted = sortHandCards(state.players.player.hand, trayHandSort);
    return sorted.map(card => {
      const def = DATA.getCardDef(card.cardId);
      return {
        uid: card.uid,
        handUid: card.uid,
        def,
        state,
        badge: "手牌能力與預測",
        onInspect: () => openHandInspector(card.uid),
        getLivePayload: () => {
          const tState = getTurnUIState();
          const check = tState.canAct ? E.canPlayCard(state, "player", card) : { ok: false, reason: tState.waitLabel };
          const preview = E.previewPlayCard(state, "player", card.uid);
          const canPlayNow = tState.canAct && check.ok;
          const needsTarget = def.row === "agile" || def.abilities.includes("decoy") || (def.type === "special" && def.abilities.includes("horn"));
          let actionLabel = "確認出牌";
          if (!tState.canAct) actionLabel = tState.waitLabel;
          else if (!check.ok) actionLabel = "無法打出";
          else if (needsTarget) actionLabel = def.abilities.includes("decoy") ? "指定目標單位" : "選擇部署戰列";
          return {
            state,
            preview,
            canPlay: canPlayNow,
            reason: check.reason || "",
            actionLabel,
            actionDisabled: !canPlayNow,
            onAction: () => {
              if (!canPlayNow) return;
              if (needsTarget) enterMobileTargetingMode(card);
              else triggerPlaySelectedCard(card.uid);
            }
          };
        }
      };
    });
  }

  function scrollHandCardIntoView(uid) {
    const tray = $("player-hand");
    if (!tray || !uid) return;
    const btn = tray.querySelector(`.hand-card[data-hand-uid="${uid}"]`);
    if (btn && typeof btn.scrollIntoView === "function") {
      try { btn.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" }); } catch (e) {}
    }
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
    const diffMeta = DIFF_OPTIONS.find(d => d.id === state.difficulty);
    const diffZh = `${diffMeta ? diffMeta.nameZh : "普通"} AI`;

    if (selectedHandUid && !p.hand.some(c => c.uid === selectedHandUid)) selectedHandUid = null;
    if (hoveredHandUid && !p.hand.some(c => c.uid === hoveredHandUid)) hoveredHandUid = null;

    const ctx = getActivePreviewContext();

    // --- Mobile HUD ---
    $("ai-shield").src = resolveAsset(aFac.shield);
    $("ai-faction-name").textContent = aFac.nameZh;
    $("ai-diff-tag").textContent = diffZh;
    $("ai-hand-count").textContent = a.hand.length;
    $("ai-deck-count").textContent = a.deck.length;
    $("ai-grave-count").textContent = a.grave.length;
    $("ai-total-score").textContent = aTotal;
    $("ai-total-score").classList.toggle("leading", aTotal > pTotal);
    const turnUI = getTurnUIState();
    $("ai-passed-badge").classList.toggle("hidden", !a.passed);
    $("ai-hud").classList.toggle("active-turn", turnUI.isPlaying && !turnUI.isAnimating && state.activeSide === "ai");
    renderGems($("ai-gems"), a.gems);

    const aLeaderDef = DATA.getCardDef(a.leaderId);
    $("ai-leader-img").src = DATA.getCardThumb(aLeaderDef);
    $("btn-ai-leader").classList.toggle("used", a.leaderUsed);
    $("ai-leader-tag").textContent = a.leaderUsed ? "已用" : "領袖";

    $("player-shield").src = resolveAsset(pFac.shield);
    $("player-faction-name").textContent = pFac.nameZh;
    $("player-hand-count").textContent = p.hand.length;
    $("player-deck-count").textContent = p.deck.length;
    $("player-grave-count").textContent = p.grave.length;
    $("player-total-score").textContent = pTotal;
    $("player-total-score").classList.toggle("leading", pTotal > aTotal);
    $("player-passed-badge").classList.toggle("hidden", !p.passed);
    $("player-hud").classList.toggle("active-turn", turnUI.isPlaying && !turnUI.isAnimating && state.activeSide === "player");
    renderGems($("player-gems"), p.gems);

    const pLeaderDef = DATA.getCardDef(p.leaderId);
    const leaderCheck = E.canUseLeader(state, "player");
    const canAct = turnUI.canAct;
    const leaderReadyNow = turnUI.leaderReadyNow;

    $("player-leader-img").src = DATA.getCardThumb(pLeaderDef);
    $("btn-player-leader").classList.toggle("used", p.leaderUsed);
    $("btn-player-leader").classList.toggle("ready-glow", leaderReadyNow);
    $("player-leader-tag").textContent = p.leaderUsed ? "已用" : (leaderReadyNow ? "可發動" : "領袖");

    // --- Desktop Left Column (~12%) ---
    $("desktop-ai-shield").src = resolveAsset(aFac.shield);
    $("desktop-ai-faction").textContent = aFac.nameZh;
    $("desktop-ai-diff").textContent = diffZh;
    $("desktop-ai-passed").classList.toggle("hidden", !a.passed);
    $("desktop-ai-panel").classList.toggle("active-turn", state.phase === "playing" && state.activeSide === "ai");
    renderGems($("desktop-ai-gems"), a.gems);
    $("desktop-ai-score").textContent = aTotal;
    $("desktop-ai-score").classList.toggle("leading", aTotal > pTotal);
    $("desktop-ai-leader-img").src = DATA.getCardThumb(aLeaderDef);
    $("desktop-btn-ai-leader").classList.toggle("used", a.leaderUsed);
    $("desktop-ai-leader-tag").textContent = a.leaderUsed ? "已用" : "領袖";
    $("desktop-ai-hand").textContent = a.hand.length;

    $("desktop-left-round").textContent = `第 ${state.round} 局`;
    const diffVal = pTotal - aTotal;
    $("desktop-left-diff-pill").textContent =
      diffVal > 0 ? `領先 +${diffVal}` : diffVal < 0 ? `落後 ${diffVal}` : "戰力平手";
    $("desktop-left-diff-pill").style.color = diffVal > 0 ? "#9ED1A6" : diffVal < 0 ? "#E8968E" : "#E4D4AF";

    $("desktop-player-shield").src = resolveAsset(pFac.shield);
    $("desktop-player-faction").textContent = pFac.nameZh;
    $("desktop-player-perk-mini").textContent = pFac.perkTitleZh;
    $("desktop-player-passed").classList.toggle("hidden", !p.passed);
    $("desktop-player-panel").classList.toggle("active-turn", state.phase === "playing" && state.activeSide === "player");
    renderGems($("desktop-player-gems"), p.gems);
    $("desktop-player-score").textContent = pTotal;
    $("desktop-player-score").classList.toggle("leading", pTotal > aTotal);
    $("desktop-player-leader-img").src = DATA.getCardThumb(pLeaderDef);
    $("desktop-btn-player-leader").classList.toggle("used", p.leaderUsed);
    $("desktop-btn-player-leader").classList.toggle("ready-glow", leaderReadyNow);
    $("desktop-player-leader-tag").textContent = p.leaderUsed ? "已用" : (leaderReadyNow ? "可發動" : "領袖");
    $("desktop-player-hand").textContent = p.hand.length;

    const dLeaderBtn = $("desktop-btn-leader-use");
    dLeaderBtn.disabled = !leaderReadyNow;
    dLeaderBtn.textContent = p.leaderUsed
      ? "領袖能力（已使用）"
      : leaderReadyNow
      ? "發動領袖能力"
      : leaderCheck.ok
      ? "領袖能力（等待回合）"
      : `領袖：${leaderCheck.reason || "目前無法發動"}`;
    $("desktop-btn-pass").disabled = !canAct;

    // --- Desktop Right Column (~8%: Decks & Graveyards) ---
    $("right-ai-deck-img").src = resolveAsset(aFac.cardBack);
    $("desktop-ai-deck").textContent = a.deck.length;
    renderGravePileVisual("right-ai-grave-visual", "desktop-ai-grave", a.grave);

    $("right-player-deck-img").src = resolveAsset(pFac.cardBack);
    $("desktop-player-deck").textContent = p.deck.length;
    renderGravePileVisual("right-player-grave-visual", "desktop-player-grave", p.grave);

    // --- Center Battleline Strip ---
    $("round-pill").textContent = `第 ${state.round} 局`;
    $("desktop-round-info").textContent = `第 ${state.round} 局`;
    const turnEl = $("turn-status");
    turnEl.classList.remove("is-player", "is-ai");
    turnEl.textContent = turnUI.centerText;
    if (turnUI.centerClass) turnEl.classList.add(turnUI.centerClass);

    renderWeatherStrip();
    renderAllRows();
    renderHand();
    applyPreviewHighlights(ctx);
    renderMobileSelectionAndBottomBar(ctx, leaderReadyNow, canAct);
    renderLogs();
  }

  function renderWeatherStrip() {
    const strip = $("weather-strip");
    const active = [];
    if (state.weather.frost) active.push({ key: "frost", label: "霜霰", icon: "assets/icons/card_weather_frost.webp", card: state.weather.frost });
    if (state.weather.fog) active.push({ key: "fog", label: "濃霧", icon: "assets/icons/card_weather_fog.webp", card: state.weather.fog });
    if (state.weather.rain) active.push({ key: "rain", label: "暴雨", icon: "assets/icons/card_weather_rain.webp", card: state.weather.rain });

    const dWeatherBox = $("desktop-weather-box");
    if (active.length === 0) {
      strip.innerHTML = `<span class="weather-none">☀ 晴朗</span>`;
      if (dWeatherBox) dWeatherBox.innerHTML = `<span class="desktop-weather-empty">☀ 晴朗無天氣</span>`;
      return;
    }

    const groupItems = active.map(w => ({ def: DATA.getCardDef(w.card.cardId) }));
    strip.innerHTML = active.map((w, idx) => `
      <button type="button" class="weather-badge ${w.key}" data-weather-idx="${idx}">
        <img src="${resolveAsset(w.icon)}" alt="" width="13" height="13" decoding="async">
        <span>${w.label}</span>
      </button>
    `).join("");

    if (dWeatherBox) {
      dWeatherBox.innerHTML = active.map((w, idx) => {
        const wDef = DATA.getCardDef(w.card.cardId);
        return `
          <button type="button" class="desktop-weather-card" data-dweather-idx="${idx}" title="${escapeHtml(wDef.nameZh)}">
            <img src="${DATA.getCardThumb(wDef)}" alt="${escapeHtml(wDef.nameZh)}" width="120" height="172" decoding="async">
          </button>
        `;
      }).join("");
      dWeatherBox.querySelectorAll("[data-dweather-idx]").forEach(btn => {
        const idx = Number(btn.dataset.dweatherIdx);
        const def = groupItems[idx].def;
        const openBig = () => openInspector(groupItems, idx, "進行中天氣");
        btn.addEventListener("mouseenter", () => {
          if (isDesktop() && QI) QI.show(btn, { def, state, onInspect: openBig }, { pin: false });
        });
        btn.addEventListener("mouseleave", () => {
          if (isDesktop() && QI) QI.scheduleHide();
        });
        btn.addEventListener("click", ev => {
          ev.stopPropagation();
          if (AUDIO) AUDIO.playSfx("select");
          if (QI) QI.show(btn, { def, state, onInspect: openBig }, { pin: true, force: true });
          else openBig();
        });
      });
    }

    strip.querySelectorAll("[data-weather-idx]").forEach(btn => {
      const idx = Number(btn.dataset.weatherIdx);
      const def = groupItems[idx].def;
      const openBig = () => openInspector(groupItems, idx, "進行中天氣");
      btn.addEventListener("mouseenter", () => {
        if (isDesktop() && QI) QI.show(btn, { def, state, onInspect: openBig }, { pin: false });
      });
      btn.addEventListener("mouseleave", () => {
        if (isDesktop() && QI) QI.scheduleHide();
      });
      btn.addEventListener("click", ev => {
        ev.stopPropagation();
        if (AUDIO) AUDIO.playSfx("select");
        if (QI) QI.show(btn, { def, state, onInspect: openBig }, { pin: true, force: true });
        else openBig();
      });
    });
  }

  function renderAllRows() {
    const E = getE();
    for (const side of ["ai", "player"]) {
      for (const rk of E.ROW_KEYS) {
        const row = state.players[side].rows[rk];
        const rowScore = E.getRowScore(state, side, rk);
        $(`score-${side}-${rk}`).textContent = rowScore;

        const hornEl = $(`horn-${side}-${rk}`);
        const hornActive = E.getRowHornActive(state, side, rk);
        const hornCardDef = row.hornCard ? DATA.getCardDef(row.hornCard.cardId) : null;
        hornEl.classList.toggle("active", hornActive);
        hornEl.classList.toggle("has-horn-card", !!(hornCardDef && isDesktop()));
        if (hornCardDef && isDesktop()) {
          hornEl.innerHTML = `<img class="horn-card-art" src="${DATA.getCardThumb(hornCardDef)}" alt="指揮官號角" width="120" height="172" decoding="async">`;
        } else if (row.hornCard || row.leaderHorn || hornActive) {
          hornEl.innerHTML = `<img src="${resolveAsset("assets/icons/card_ability_horn.webp")}" alt="號角生效" width="16" height="16" decoding="async">`;
        } else {
          hornEl.innerHTML = "";
        }

        const ov = $(`weather-ov-${side}-${rk}`);
        ov.className = "row-weather-overlay";
        const rowContainer = document.querySelector(`.battle-row[data-side="${side}"][data-row="${rk}"]`);
        rowContainer.classList.remove("is-fogged");

        if (rk === "close" && state.weather.frost) ov.classList.add("frost");
        else if (rk === "ranged" && state.weather.fog) {
          ov.classList.add("fog");
          rowContainer.classList.add("is-fogged");
        } else if (rk === "siege" && state.weather.rain) ov.classList.add("rain");
        else ov.classList.add("hidden");

        const lane = $(`lane-${side}-${rk}`);
        const prevScroll = lane.scrollLeft;
        const rowUidKey = `${side}:${rk}`;
        const prevUids = lastRowCardUids[rowUidKey] || [];
        const curUids = row.cards.map(c => c.uid);
        const hasNewCard = curUids.some(u => !prevUids.includes(u));
        lastRowCardUids[rowUidKey] = curUids;

        // Dynamic card density so crowded rows stay readable (Section 4)
        lane.classList.toggle("density-tight", row.cards.length >= 9 && row.cards.length < 13);
        lane.classList.toggle("density-crowded", row.cards.length >= 13);

        lane.innerHTML = row.cards.map((card, idx) => {
          const def = DATA.getCardDef(card.cardId);
          const eff = E.getCardEffectiveStrength(state, side, rk, card);

          let pillClass = "";
          if (def.hero) pillClass = "hero";
          else if (!card.isDecoy && eff > def.strength) pillClass = "buffed";
          else if (!card.isDecoy && eff < def.strength) pillClass = "debuffed";

          const abIcon = card.isDecoy ? DATA.ABILITIES.decoy.icon : DATA.getPrimaryAbilityIcon(def);

          return `
            <button type="button"
              class="board-card ${def.hero ? "is-hero" : ""} ${card.isDecoy ? "is-decoy" : ""} ${state.lastAiAction && state.lastAiAction.cardId === card.cardId && state.lastAiAction.round === state.round && (side === "ai" || def.abilities.includes("spy")) && idx === row.cards.length - 1 ? "is-ai-recent" : ""}"
              data-board-side="${side}"
              data-board-row="${rk}"
              data-board-uid="${card.uid}"
              data-board-idx="${idx}"
              title="${escapeHtml(def.nameZh)}">
              <img class="board-card-img" src="${DATA.getCardThumb(def)}" alt="${escapeHtml(def.nameZh)}" width="180" height="259" loading="lazy" decoding="async">
              ${card.isDecoy ? "" : `<span class="card-str-pill ${pillClass}">${eff}</span>`}
              ${abIcon ? `<img class="card-ab-dot" src="${resolveAsset(abIcon)}" alt="" width="17" height="17" decoding="async">` : ""}
            </button>
          `;
        }).join("");
        if (hasNewCard && !isDesktop() && lane.scrollWidth > lane.clientWidth) {
          lane.scrollLeft = lane.scrollWidth;
        } else {
          lane.scrollLeft = prevScroll;
        }

        // Bind strict inspect vs Decoy target play on each board card (Section 7 & 11.4!)
        lane.querySelectorAll(".board-card").forEach(btn => {
          const uid = btn.dataset.boardUid;
          const bSide = btn.dataset.boardSide;
          const bRow = btn.dataset.boardRow;
          const bIdx = Number(btn.dataset.boardIdx);
          const cardObj = row.cards[bIdx];
          const def = DATA.getCardDef(cardObj.cardId);
          const eff = E.getCardEffectiveStrength(state, bSide, bRow, cardObj);

          const openBigForRow = () => {
            const rowCards = state.players[bSide].rows[bRow].cards;
            const groupItems = rowCards.map(c => {
              const d = DATA.getCardDef(c.cardId);
              const eVal = E.getCardEffectiveStrength(state, bSide, bRow, c);
              return { def: d, effectiveStrength: c.isDecoy ? null : eVal, isDecoy: !!c.isDecoy };
            });
            const sideZh = bSide === "player" ? "我方" : "對手";
            const rowZh = DATA.ROWS[bRow] ? DATA.ROWS[bRow].nameZh : "";
            openInspector(groupItems, bIdx, `${sideZh}${rowZh}`);
          };

          btn.addEventListener("mouseenter", () => {
            if (!isDesktop() || !QI || draggingUid) return;
            QI.show(btn, {
              def,
              state,
              side: bSide,
              rowKey: bRow,
              cardObj,
              effectiveStrength: cardObj.isDecoy ? null : eff,
              isDecoy: !!cardObj.isDecoy,
              onInspect: openBigForRow
            }, { pin: false });
          });

          btn.addEventListener("mouseleave", () => {
            if (isDesktop() && QI) QI.scheduleHide();
          });

          btn.addEventListener("click", ev => {
            // ALWAYS stopPropagation so clicking an existing board card NEVER accidentally deploys a selected unit onto the row! (Section 11.4)
            ev.stopPropagation();

            // ONLY commit a play when explicitly in Decoy target-selection mode & clicking a legal target unit
            const ctxNow = getActivePreviewContext();
            if (ctxNow && ctxNow.isLocked && ctxNow.canPlayNow &&
                ctxNow.def && ctxNow.def.abilities.includes("decoy") &&
                bSide === "player" && ctxNow.validUnits.has(uid)) {
              if (QI) QI.hide(true);
              executePlayerCardPlay(ctxNow.card.uid, { decoyTargetUid: uid });
              return;
            }

            // Otherwise: strictly inspect via unified Mobile Sheet/Pane or Desktop Quick Info!
            if (AUDIO) AUDIO.playSfx("select");
            if (!isDesktop() && getMob()) {
              const rowCards = state.players[bSide].rows[bRow].cards;
              const rowBrowserItems = rowCards.map((c, cIdx) => {
                const d = DATA.getCardDef(c.cardId);
                const eVal = E.getCardEffectiveStrength(state, bSide, bRow, c);
                return {
                  uid: c.uid,
                  badge: bSide === "player" ? "我方場上卡牌" : "敵方場上卡牌",
                  def: d,
                  state,
                  side: bSide,
                  rowKey: bRow,
                  cardObj: c,
                  effectiveStrength: c.isDecoy ? null : eVal,
                  isDecoy: !!c.isDecoy,
                  onInspect: () => {
                    const groupItems = rowCards.map(rc => {
                      const rd = DATA.getCardDef(rc.cardId);
                      const reVal = E.getCardEffectiveStrength(state, bSide, bRow, rc);
                      return { def: rd, effectiveStrength: rc.isDecoy ? null : reVal, isDecoy: !!rc.isDecoy };
                    });
                    const sideZh = bSide === "player" ? "我方" : "對手";
                    const rowZh = DATA.ROWS[bRow] ? DATA.ROWS[bRow].nameZh : "";
                    openInspector(groupItems, cIdx, `${sideZh}${rowZh}`);
                  }
                };
              });
              getMob().openCardBrowser({
                source: "board",
                items: rowBrowserItems,
                startIndex: bIdx,
                badge: bSide === "player" ? "我方場上卡牌" : "敵方場上卡牌"
              });
            } else if (QI) {
              QI.show(btn, {
                def,
                state,
                side: bSide,
                rowKey: bRow,
                cardObj,
                effectiveStrength: cardObj.isDecoy ? null : eff,
                isDecoy: !!cardObj.isDecoy,
                onInspect: openBigForRow
              }, { pin: true, force: true });
            } else {
              openBigForRow();
            }
          });

          // Desktop drag-and-drop Decoy directly onto legal unit
          btn.addEventListener("dragover", ev => {
            if (!draggingUid) return;
            const dCard = state.players.player.hand.find(c => c.uid === draggingUid);
            const dDef = dCard && DATA.getCardDef(dCard.cardId);
            if (dDef && dDef.abilities.includes("decoy") && bSide === "player" && E.getDecoyTargets(state, "player").some(t => t.card.uid === uid)) {
              ev.preventDefault();
            }
          });
          btn.addEventListener("drop", ev => {
            if (!draggingUid) return;
            const dCard = state.players.player.hand.find(c => c.uid === draggingUid);
            const dDef = dCard && DATA.getCardDef(dCard.cardId);
            if (dDef && dDef.abilities.includes("decoy") && bSide === "player" && E.getDecoyTargets(state, "player").some(t => t.card.uid === uid)) {
              ev.preventDefault();
              ev.stopPropagation();
              const playUid = draggingUid;
              draggingUid = null;
              if (QI) QI.hide(true);
              executePlayerCardPlay(playUid, { decoyTargetUid: uid });
            }
          });
        });
      }
    }
  }

  // ==================== PLAYER HAND TRAY (FULL WIDTH + SORTING + ZERO-REBUILD HOVER) ====================
  function showHandQuickInfo(anchorEl, card, pin) {
    if (!QI || !state || !card) return;
    const E = getE();
    const def = DATA.getCardDef(card.cardId);
    const isPlayerTurn = state.phase === "playing" && state.activeSide === "player" && !state.players.player.passed && !state.pendingAction && !isBusy;
    const check = isPlayerTurn ? E.canPlayCard(state, "player", card) : { ok: false, reason: "目前非你的回合" };
    const preview = E.previewPlayCard(state, "player", card.uid);

    const needsTarget = def.row === "agile" || def.abilities.includes("decoy") || (def.type === "special" && def.abilities.includes("horn"));
    let actionLabel = null;
    let actionDisabled = false;

    if (pin && state.phase === "playing") {
      if (!isPlayerTurn) {
        actionLabel = "等待對手行動";
        actionDisabled = true;
      } else if (!check.ok) {
        actionLabel = "目前無法打出";
        actionDisabled = true;
      } else if (needsTarget) {
        actionLabel = def.row === "agile" ? "請點擊發光戰列部署" : def.abilities.includes("decoy") ? "請點擊發光單位回收" : "請點擊發光戰列施放";
        actionDisabled = true;
      } else {
        actionLabel = "打出此牌";
        actionDisabled = false;
      }
    }

    QI.show(anchorEl, {
      def,
      state,
      preview,
      actionLabel,
      actionDisabled,
      onAction: () => {
        if (!actionDisabled) {
          QI.hide(true);
          triggerPlaySelectedCard(card.uid);
        }
      },
      onInspect: () => openHandInspector(card.uid),
      onClose: () => {
        if (selectedHandUid === card.uid) {
          selectedHandUid = null;
          applyPreviewHighlights(getActivePreviewContext());
          renderMobileSelectionAndBottomBar(getActivePreviewContext(), getE().canUseLeader(state, "player").ok && isPlayerTurn, isPlayerTurn);
        }
      }
    }, { pin, force: pin });
  }

  function renderHand() {
    const E = getE();
    const tray = $("player-hand");
    const p = state.players.player;
    const isPlayerTurn = state.phase === "playing" && state.activeSide === "player" && !p.passed && !state.pendingAction && !isBusy;

    $("hand-tray-count").textContent = p.hand.length;
    document.querySelectorAll("[data-tray-sort]").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.traySort === trayHandSort);
    });

    const prevScrollLeft = tray.scrollLeft;

    if (p.hand.length === 0) {
      tray.classList.remove("is-crowded");
      tray.innerHTML = `<div class="hand-empty-msg">手牌已出盡</div>`;
      return;
    }

    tray.classList.toggle("is-crowded", p.hand.length >= 12);

    const sorted = sortHandCards(p.hand, trayHandSort);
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
          data-hand-uid="${card.uid}"
          draggable="${isPlayerTurn && playCheck.ok ? "true" : "false"}">
          <img class="hand-card-img" src="${DATA.getCardThumb(def)}" alt="${escapeHtml(def.nameZh)}" width="180" height="259" loading="lazy" decoding="async">
          ${strHtml}
          ${rowInfo ? `<img class="hand-card-row" src="${resolveAsset(rowInfo.icon)}" alt="${rowInfo.shortZh}" width="18" height="18" decoding="async">` : ""}
          ${abIcon ? `<img class="hand-card-ab" src="${resolveAsset(abIcon)}" alt="" width="18" height="18" decoding="async">` : ""}
          <div class="hand-card-name">${escapeHtml(def.nameZh)}</div>
        </button>
      `;
    }).join("");

    tray.scrollLeft = prevScrollLeft;

    tray.querySelectorAll(".hand-card").forEach(btn => {
      const uid = btn.dataset.handUid;
      const cardObj = p.hand.find(c => c.uid === uid);
      let ptrDownX = 0;
      let ptrDownY = 0;
      let movedTooMuch = false;

      btn.addEventListener("pointerdown", ev => {
        ptrDownX = ev.clientX;
        ptrDownY = ev.clientY;
        movedTooMuch = false;
      });
      btn.addEventListener("pointermove", ev => {
        if (Math.abs(ev.clientX - ptrDownX) > 9 || Math.abs(ev.clientY - ptrDownY) > 9) {
          movedTooMuch = true;
        }
      });

      btn.addEventListener("click", ev => {
        ev.stopPropagation();
        if (movedTooMuch || isBusy || !cardObj) return;
        if (AUDIO) AUDIO.playSfx("select");
        if (selectedHandUid === uid) {
          selectedHandUid = null;
          if (QI) QI.hide(true);
          if (getMob()) { getMob().hideCardDetail(false); getMob().hideTargetBanner(); }
        } else {
          selectedHandUid = uid;
          if (isDesktop()) {
            showHandQuickInfo(btn, cardObj, true);
          } else {
            if (QI) QI.hide(true);
          }
        }
        const ctx = getActivePreviewContext();
        applyPreviewHighlights(ctx);
        const leaderReadyNow = isPlayerTurn && E.canUseLeader(state, "player").ok;
        renderMobileSelectionAndBottomBar(ctx, leaderReadyNow, isPlayerTurn);
        if (!isDesktop() && getMob()) {
          getMob().hideTargetBanner();
          if (selectedHandUid && ctx && ctx.card) {
            getMob().openCardBrowser({
              source: "hand",
              items: buildMobileHandBrowserItems(),
              startUid: ctx.card.uid,
              badge: "手牌能力與預測"
            });
          } else {
            getMob().hideCardDetail(false);
          }
        }
      });

      // Desktop Hover: Strictly Read-Only Quick Info + Lightweight Highlights (ZERO row rebuilds! Section 11.3)
      btn.addEventListener("mouseenter", () => {
        if (!isDesktop() || isBusy || draggingUid || !cardObj) return;
        if (!selectedHandUid) {
          hoveredHandUid = uid;
          applyPreviewHighlights(getActivePreviewContext());
          showHandQuickInfo(btn, cardObj, false);
        } else if (!QI.isPinned()) {
          showHandQuickInfo(btn, cardObj, false);
        }
      });

      btn.addEventListener("mouseleave", () => {
        if (!isDesktop()) return;
        if (!selectedHandUid && hoveredHandUid === uid) {
          hoveredHandUid = null;
          applyPreviewHighlights(getActivePreviewContext());
        }
        if (QI) QI.scheduleHide();
      });

      // Desktop Drag-and-Drop to Play
      btn.addEventListener("dragstart", ev => {
        if (!isPlayerTurn || isBusy) {
          ev.preventDefault();
          return;
        }
        if (QI) QI.hide(true);
        draggingUid = uid;
        selectedHandUid = uid;
        btn.classList.add("dragging");
        if (ev.dataTransfer) {
          ev.dataTransfer.effectAllowed = "move";
          ev.dataTransfer.setData("text/plain", uid);
        }
        applyPreviewHighlights(getActivePreviewContext());
      });
      btn.addEventListener("dragend", () => {
        draggingUid = null;
        btn.classList.remove("dragging");
        document.querySelectorAll(".battle-row.drag-over").forEach(r => r.classList.remove("drag-over"));
      });
    });
  }

  // ==================== MOBILE SELECTION STRIP & FIXED BOTTOM BAR ====================
  function renderMobileSelectionAndBottomBar(ctx, leaderReadyNow, canAct) {
    const strip = $("selection-info-strip");
    const primaryBtn = $("btn-mobile-primary");
    const primaryLabel = $("mobile-primary-label");
    const primarySub = $("mobile-primary-sub");
    const leaderBtn = $("btn-mobile-leader");
    const leaderSub = $("mobile-leader-sub");
    const passBtn = $("btn-mobile-pass");

    leaderBtn.disabled = !state || state.phase !== "playing";
    leaderBtn.classList.toggle("is-ready", leaderReadyNow);
    leaderSub.textContent = state.players.player.leaderUsed ? "已使用" : (leaderReadyNow ? "可發動" : "檢視詳情");
    passBtn.disabled = !canAct;
    primaryBtn.classList.remove("is-targeting");

    if (state.pendingAction && state.pendingAction.side === "player") {
      strip.classList.remove("hidden");
      if (state.pendingAction.type === "agile_revive") {
        const def = DATA.getCardDef(state.pendingAction.card.cardId);
        $("sel-card-name").textContent = `復活：${def.nameZh}`;
        $("sel-power-preview").textContent = "選戰列";
        $("sel-power-preview").className = "sel-power-preview";
        $("sel-card-summary").textContent = "請直接點擊我方發光的「近戰列」或「遠程列」部署";
        $("btn-clear-selected").classList.add("hidden");
        primaryBtn.disabled = true;
        primaryBtn.classList.add("is-targeting");
        primaryLabel.textContent = "選擇戰列";
        primarySub.textContent = "點擊近戰或遠程列";
      } else {
        $("sel-card-name").textContent = state.pendingAction.type === "medic" ? "醫護復活" : "恩希爾掠奪";
        $("sel-power-preview").textContent = "選擇中";
        $("sel-card-summary").textContent = "請從彈窗中選擇 1 張墓地單位";
        $("btn-clear-selected").classList.add("hidden");
        primaryBtn.disabled = false;
        primaryBtn.classList.add("is-targeting");
        primaryLabel.textContent = state.pendingAction.type === "medic" ? "選擇復活單位" : "選擇掠奪單位";
        primarySub.textContent = "點擊開啟選擇視窗";
      }
      return;
    }

    $("btn-clear-selected").classList.remove("hidden");

    const turnUI = getTurnUIState();
    if (!canAct && state.phase === "playing") {
      strip.classList.add("hidden");
      primaryBtn.disabled = true;
      primaryLabel.textContent = turnUI.waitLabel;
      primarySub.textContent = turnUI.waitSub;
      return;
    }

    if (!ctx || !selectedHandUid) {
      strip.classList.add("hidden");
      if (!isDesktop() && getMob() && getMob().isImmersionMode()) {
        primaryBtn.disabled = false;
        primaryLabel.textContent = `展開手牌（${state.players.player.hand.length} 張）`;
        primarySub.textContent = "點此展開並選擇手牌";
      } else {
        primaryBtn.disabled = true;
        primaryLabel.textContent = "請選擇手牌";
        primarySub.textContent = "點牌即預覽效果";
      }
      return;
    }

    const def = ctx.def;
    const prev = ctx.preview;
    const abs = DATA.getAbilityListForCard(def).map(a => a.nameZh).join("・");
    $("sel-card-name").textContent = `${def.nameZh}${def.type === "unit" ? `（${def.strength}）` : ""}`;

    const prevBadge = $("sel-power-preview");
    prevBadge.className = "sel-power-preview";
    if (prev && prev.ok) {
      if (prev.needsChoice === "agile") {
        prevBadge.textContent = `近 ${formatSigned(prev.rowPreviews.close.myDelta)} / 遠 ${formatSigned(prev.rowPreviews.ranged.myDelta)}`;
      } else if (prev.needsChoice === "horn") {
        prevBadge.textContent = `最高 +${prev.myDelta}`;
        if (prev.myDelta > 0) prevBadge.classList.add("is-pos");
      } else if (prev.needsChoice === "decoy") {
        prevBadge.textContent = "點選場上目標";
      } else {
        const net = prev.netSwing;
        prevBadge.textContent = `我方 ${prev.myBefore}→${prev.myAfter} (${formatSigned(prev.myDelta)})`;
        if (net > 0) prevBadge.classList.add("is-pos");
        else if (net < 0) prevBadge.classList.add("is-neg");
      }
    } else {
      prevBadge.textContent = ctx.reason || "無法打出";
    }

    const hintNote = prev && prev.notes && prev.notes.length ? prev.notes[0] : (abs || "點擊發光戰列或下方按鈕即可出牌");
    $("sel-card-summary").textContent = ctx.canPlayNow ? hintNote : `無法打出：${ctx.reason}`;
    strip.classList.remove("hidden");

    if (!ctx.canPlayNow) {
      primaryBtn.disabled = true;
      primaryLabel.textContent = "無法打出";
      primarySub.textContent = ctx.reason;
    } else if (def.row === "agile") {
      primaryBtn.disabled = false;
      primaryBtn.classList.add("is-targeting");
      primaryLabel.textContent = "選擇部署戰列";
      primarySub.textContent = "點擊發光的近戰或遠程列";
    } else if (def.abilities.includes("decoy")) {
      primaryBtn.disabled = false;
      primaryBtn.classList.add("is-targeting");
      primaryLabel.textContent = "指定回收目標";
      primarySub.textContent = "點擊發光的我方場上單位";
    } else if (def.type === "special" && def.abilities.includes("horn")) {
      primaryBtn.disabled = false;
      primaryBtn.classList.add("is-targeting");
      primaryLabel.textContent = "選擇號角戰列";
      primarySub.textContent = "點擊發光的我方戰列";
    } else {
      primaryBtn.disabled = false;
      primaryLabel.textContent = "打出此牌";
      primarySub.textContent = def.abilities.includes("medic") ? "上場後選擇復活單位" : "或直接點擊發光戰列";
    }
  }

  // ==================== LOGS & AI LATEST ACTION ====================
  function renderLogs() {
    if (!state) return;
    const latest = state.log[0];
    $("live-ticker-text").textContent = latest ? latest.text : "準備開戰…";
    if ($("log-count-badge")) $("log-count-badge").textContent = `${state.log.length} 筆`;

    const html = state.log.map(entry => `
      <div class="log-item type-${entry.type}">
        <span class="log-round-tag">[R${entry.round}]</span>${escapeHtml(entry.text)}
      </div>
    `).join("");

    $("desktop-log-list").innerHTML = html;
    $("mobile-log-list").innerHTML = html;

    const aiAct = state.lastAiAction;
    const rightSlot = $("right-ai-latest");

    if (rightSlot) {
      if (!aiAct || aiAct.type === "pass" || !DATA.getCardDef(aiAct.cardId)) {
        rightSlot.classList.add("hidden");
      } else {
        const def = DATA.getCardDef(aiAct.cardId);
        rightSlot.classList.remove("hidden");
        rightSlot.innerHTML = `<img src="${DATA.getCardThumb(def)}" alt="${escapeHtml(def.nameZh)}" width="46" height="66" decoding="async"><span>AI：${escapeHtml(def.nameZh)}</span>`;
        const openBig = () => openInspector([{ def }], 0, "AI 已打出卡牌");
        rightSlot.onmouseenter = () => {
          if (isDesktop() && QI) QI.show(rightSlot, { def, state, onInspect: openBig }, { pin: false });
        };
        rightSlot.onmouseleave = () => {
          if (isDesktop() && QI) QI.scheduleHide();
        };
        rightSlot.onclick = ev => {
          ev.stopPropagation();
          if (AUDIO) AUDIO.playSfx("select");
          if (QI) QI.show(rightSlot, { def, state, onInspect: openBig }, { pin: true, force: true });
          else openBig();
        };
      }
    }

    ["desktop-ai-latest", "mobile-ai-latest"].forEach(id => {
      const box = $(id);
      if (!box) return;
      if (!aiAct) {
        box.classList.add("hidden");
        return;
      }
      box.classList.remove("hidden");
      if (aiAct.type === "pass") {
        box.innerHTML = `<div class="ai-latest-text"><strong>AI 最新行動（第 ${aiAct.round} 局）</strong>對手選擇結束出牌（Pass）</div>`;
        box.onclick = null;
      } else {
        const def = DATA.getCardDef(aiAct.cardId);
        if (!def) { box.classList.add("hidden"); return; }
        const abs = DATA.getAbilityListForCard(def).map(a => a.nameZh).join("・");
        box.innerHTML = `
          <img class="ai-latest-thumb" src="${DATA.getCardThumb(def)}" alt="">
          <div class="ai-latest-text">
            <strong>AI 最新打出（點擊檢視）</strong>
            ${escapeHtml(def.nameZh)}${def.type === "unit" ? `（戰力 ${def.strength}）` : ""}${abs ? `・${escapeHtml(abs)}` : ""}
          </div>
        `;
        box.onclick = ev => {
          ev.stopPropagation();
          if (AUDIO) AUDIO.playSfx("select");
          openInspector([{ def }], 0, "AI 已打出卡牌");
        };
      }
    });
  }

  // ==================== CARD PLAY EXECUTION ====================
  function triggerPlaySelectedCard(uid) {
    const E = getE();
    if (!state || !E || isBusy || state.phase !== "playing" || state.activeSide !== "player" || state.pendingAction) return;
    const card = state.players.player.hand.find(c => c.uid === uid);
    if (!card) return;
    const check = E.canPlayCard(state, "player", card);
    if (!check.ok) {
      showToast(check.reason);
      return;
    }

    const def = DATA.getCardDef(card.cardId);
    if ((def.type === "unit" && def.row === "agile") ||
        (def.type === "special" && def.abilities.includes("horn")) ||
        def.abilities.includes("decoy")) {
      selectedHandUid = uid;
      applyPreviewHighlights(getActivePreviewContext());
      showToast(
        def.row === "agile" ? "請直接點擊發光的近戰列或遠程列" :
        def.abilities.includes("decoy") ? "誘餌目標模式：請點擊發光的我方場上單位" :
        "請直接點擊發光的我方戰列"
      );
      return;
    }

    executePlayerCardPlay(card.uid, {});
  }

  function executePlayerCardPlay(uid, options) {
    const E = getE();
    if (!state || !E || isBusy) return;
    if (getMob()) { getMob().hideCardDetail(false); getMob().hideTargetBanner(); }
    isBusy = true;
    if (QI) QI.hide(true);
    const savedRects = FX ? FX.captureBoardRects() : null;

    selectedHandUid = null;
    hoveredHandUid = null;

    const res = E.playCard(state, "player", uid, options);
    if (!res.ok) {
      isBusy = false;
      showToast(res.reason || "無法打出此牌");
      renderBoard();
      return;
    }

    afterStateChange({ savedRects });
  }

  // ==================== FULL HAND EXPAND MODAL ====================
  function openFullHandModal() {
    if (!state) return;
    if (QI) QI.hide(true);
    if (AUDIO) AUDIO.playSfx("select");
    renderFullHandModal();
    $("full-hand-modal").classList.remove("hidden");
  }

  function renderFullHandModal() {
    if (!state) return;
    const E = getE();
    const hand = state.players.player.hand;
    $("full-hand-total").textContent = hand.length;

    document.querySelectorAll("[data-hand-sort]").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.handSort === fullHandSort);
    });

    const sorted = sortHandCards(hand, fullHandSort);
    const grid = $("full-hand-grid");
    if (sorted.length === 0) {
      grid.innerHTML = `<div class="hand-empty-msg">目前沒有手牌</div>`;
      return;
    }

    const groupItems = sorted.map(c => ({ def: DATA.getCardDef(c.cardId), handUid: c.uid }));
    const isPlayerTurn = state.phase === "playing" && state.activeSide === "player" && !state.players.player.passed && !state.pendingAction && !isBusy;

    grid.innerHTML = sorted.map((card, idx) => {
      const def = DATA.getCardDef(card.cardId);
      const strBadge = def.type === "unit" ? `<span class="card-str-pill ${def.hero ? "hero" : ""}">${def.strength}</span>` : "";
      const rowLabel = DATA.ROWS[def.row] ? DATA.ROWS[def.row].shortZh : "";
      const abNames = def.abilities.map(a => (DATA.ABILITIES[a] ? DATA.ABILITIES[a].nameZh : "")).filter(Boolean).join("・");
      return `
        <div class="picker-card ${def.hero ? "is-hero" : ""} ${card.uid === selectedHandUid ? "is-selected" : ""}" data-fh-idx="${idx}">
          <div class="picker-card-art-wrap">
            <img class="art" src="${DATA.getCardThumb(def)}" alt="${escapeHtml(def.nameZh)}" width="180" height="259" loading="lazy" decoding="async">
            ${strBadge}
          </div>
          <div class="picker-card-foot">
            <div class="picker-card-name">${escapeHtml(def.nameZh)}</div>
            <div class="picker-card-meta">${rowLabel}${abNames ? `・${abNames}` : ""}</div>
          </div>
        </div>
      `;
    }).join("");

    grid.querySelectorAll("[data-fh-idx]").forEach(el => {
      const idx = Number(el.dataset.fhIdx);
      const card = sorted[idx];
      const def = DATA.getCardDef(card.cardId);
      const openBig = () => openInspector(groupItems, idx, "全部手牌");

      el.addEventListener("mouseenter", () => {
        if (isDesktop() && QI) {
          QI.show(el, {
            def,
            state,
            preview: E.previewPlayCard(state, "player", card.uid),
            onInspect: openBig
          }, { pin: false });
        }
      });
      el.addEventListener("mouseleave", () => {
        if (isDesktop() && QI) QI.scheduleHide();
      });
      el.addEventListener("click", ev => {
        ev.stopPropagation();
        if (AUDIO) AUDIO.playSfx("select");
        const check = isPlayerTurn ? E.canPlayCard(state, "player", card) : { ok: false };
        const needsTarget = def.row === "agile" || def.abilities.includes("decoy") || (def.type === "special" && def.abilities.includes("horn"));
        if (!isDesktop()) {
          if (selectedHandUid === card.uid) {
            openBig();
            return;
          }
          selectedHandUid = card.uid;
          grid.querySelectorAll("[data-fh-idx]").forEach(n => {
            n.classList.toggle("is-selected", Number(n.dataset.fhIdx) === idx);
          });
          const fhBar = $("full-hand-selected-bar");
          if (fhBar) {
            const absText = DATA.getAbilityListForCard(def).map(a => `${a.nameZh}：${a.descZh}`).join("｜");
            $("fh-sel-name").textContent = `${def.nameZh}${def.type === "unit" ? `（戰力 ${def.strength}）` : ""}`;
            $("fh-sel-desc").textContent = absText || (DATA.ROWS[def.row] ? DATA.ROWS[def.row].nameZh : "特殊牌");
            const playBtn = $("btn-fh-play");
            playBtn.disabled = false;
            if (isPlayerTurn && check.ok) {
              playBtn.textContent = needsTarget ? "選取並指定目標" : "確認出牌";
              playBtn.onclick = () => {
                $("full-hand-modal").classList.add("hidden");
                triggerPlaySelectedCard(card.uid);
              };
            } else {
              playBtn.textContent = "選取返回戰場";
              playBtn.onclick = () => {
                $("full-hand-modal").classList.add("hidden");
                applyPreviewHighlights(getActivePreviewContext());
                renderHand();
              };
            }
            $("btn-fh-inspect").onclick = () => openBig();
            fhBar.classList.remove("hidden");
          }
          applyPreviewHighlights(getActivePreviewContext());
          return;
        }
        if (QI) {
          QI.show(el, {
            def,
            state,
            preview: E.previewPlayCard(state, "player", card.uid),
            actionLabel: isPlayerTurn && check.ok ? (needsTarget ? "選取並指定目標" : "打出此牌") : null,
            onAction: () => {
              QI.hide(true);
              $("full-hand-modal").classList.add("hidden");
              triggerPlaySelectedCard(card.uid);
            },
            onInspect: openBig
          }, { pin: true, force: true });
        } else {
          openBig();
        }
      });
    });
  }

  // ==================== NEAR-FULLSCREEN HORIZONTAL BIG CARD INSPECTOR (SECTION 8 & 11.5) ====================
  function buildPredictionHtml(prev, def) {
    if (!prev) return "";
    if (!prev.ok) return `<div class="pred-neg">無法打出：${escapeHtml(prev.reason || "")}</div>`;

    const myCls = prev.myDelta > 0 ? "pred-pos" : prev.myDelta < 0 ? "pred-neg" : "";
    const oppCls = prev.oppDelta < 0 ? "pred-pos" : prev.oppDelta > 0 ? "pred-neg" : "";
    const diffDelta = prev.diffAfter - prev.diffBefore;
    const diffCls = diffDelta > 0 ? "pred-pos" : diffDelta < 0 ? "pred-neg" : "";

    let extraHtml = "";
    if (prev.scorchTargets && prev.scorchTargets.length > 0) {
      const names = prev.scorchTargets.map(t => {
        const d = DATA.getCardDef(t.cardId);
        return `${t.side === "player" ? "我方" : "敵方"}「${d ? d.nameZh : ""}」(${t.str})`;
      });
      extraHtml += `<div class="pred-neg" style="margin-top:4px;font-size:12px">🔥 預計摧毀：${escapeHtml(names.join("、"))}</div>`;
    }
    if (def && def.abilities.includes("medic") && state) {
      const rev = getE().getRevivableUnits(state, "player");
      if (rev.length > 0) {
        const list = rev.slice(0, 5).map(c => `${DATA.getCardDef(c.cardId).nameZh}(${DATA.getCardDef(c.cardId).strength})`).join("、");
        extraHtml += `<div style="margin-top:4px;font-size:12px;color:#B6A686">✚ 可復活單位：${escapeHtml(list)}${rev.length > 5 ? ` 等 ${rev.length} 張` : ""}</div>`;
      }
    }
    if (prev.notes && prev.notes.length) {
      extraHtml += prev.notes.map(n => `<div style="margin-top:3px;font-size:11.5px;color:#B6A686">• ${escapeHtml(n)}</div>`).join("");
    }

    return `
      <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">
        <span>我方戰力：<strong class="${myCls}">${prev.myBefore} → ${prev.myAfter} (${formatSigned(prev.myDelta)})</strong></span>
        <span>敵方戰力：<strong class="${oppCls}">${prev.oppBefore} → ${prev.oppAfter} (${formatSigned(prev.oppDelta)})</strong></span>
      </div>
      <div style="margin-top:4px;padding-top:4px;border-top:1px solid rgba(180,154,98,0.25)">
        雙方戰力差：<strong class="${diffCls}">${formatSigned(prev.diffBefore)} → ${formatSigned(prev.diffAfter)}</strong>
      </div>
      ${extraHtml}
    `;
  }

  function openHandInspector(targetHandUid) {
    if (!state) return;
    const sorted = sortHandCards(state.players.player.hand, trayHandSort);
    const items = sorted.map(card => ({ def: DATA.getCardDef(card.cardId), handUid: card.uid }));
    const idx = Math.max(0, sorted.findIndex(c => c.uid === targetHandUid));
    openInspector(items, idx, "我方手牌");
  }

  function captureActiveModalScroll() {
    const modalIds = ["mulligan-modal", "full-hand-modal", "picker-modal", "log-modal"];
    for (const id of modalIds) {
      const m = $(id);
      if (m && !m.classList.contains("hidden")) {
        const panel = m.querySelector(".modal-panel");
        if (panel) return { el: panel, scrollTop: panel.scrollTop, scrollLeft: panel.scrollLeft };
      }
    }
    return null;
  }

  function openInspector(itemsOrSingle, startIndex, groupLabel) {
    if (QI) QI.hide(true);
    const items = Array.isArray(itemsOrSingle) ? itemsOrSingle : [itemsOrSingle];
    const valid = items.filter(it => it && it.def);
    if (valid.length === 0) return;

    const handTray = $("player-hand");
    const clampedStart = Math.max(0, Math.min(startIndex || 0, valid.length - 1));

    // Section 11.5: Save ALL origin scroll positions, selection state, and focus!
    inspectSession = {
      items: valid,
      index: clampedStart,
      groupLabel: groupLabel || "",
      restore: {
        windowY: window.scrollY,
        handLeft: handTray ? handTray.scrollLeft : 0,
        modalScroll: captureActiveModalScroll(),
        selectedHandUid,
        focusedEl: document.activeElement
      }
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
        ? `<img class="inspect-row-icon" src="${resolveAsset(rowInfo.icon)}" alt="${rowInfo.shortZh}" width="34" height="34" decoding="async">`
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

    track.querySelectorAll(".inspect-slide").forEach(slide => {
      slide.addEventListener("click", () => {
        const idx = Number(slide.dataset.slideIdx);
        if (idx !== inspectSession.index) goToInspectIndex(idx, true);
      });
    });

    const multi = valid.length > 1;
    $("inspect-prev").classList.toggle("hidden", !multi);
    $("inspect-next").classList.toggle("hidden", !multi);

    $("inspect-modal").classList.remove("hidden");
    if (!isDesktop() && getMob()) getMob().pushModalHistoryState("inspect");
    renderInspectDetails(clampedStart);

    requestAnimationFrame(() => {
      goToInspectIndex(clampedStart, false);
      track.focus({ preventScroll: true });
    });
  }

  // Section 11.5: Restore scroll containers, selection, and focus on close!
  function closeInspector() {
    $("inspect-modal").classList.add("hidden");
    const r = inspectSession.restore;
    if (!r) return;

    const handTray = $("player-hand");
    if (handTray) {
      if (selectedHandUid && selectedHandUid !== r.selectedHandUid) {
        scrollHandCardIntoView(selectedHandUid);
      } else {
        handTray.scrollLeft = r.handLeft;
      }
    }
    if (r.modalScroll && r.modalScroll.el) {
      r.modalScroll.el.scrollTop = r.modalScroll.scrollTop;
      r.modalScroll.el.scrollLeft = r.modalScroll.scrollLeft;
    }
    if (!document.body.classList.contains("in-match")) {
      window.scrollTo(0, r.windowY);
    }
    if (r.focusedEl && typeof r.focusedEl.focus === "function" && document.contains(r.focusedEl)) {
      try { r.focusedEl.focus({ preventScroll: true }); } catch (e) {}
    }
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
    if (!isDesktop() && getMob() && getMob().isDetailOpen()) {
      getMob().syncFromInspector(idx);
    }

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

    const predEl = $("inspect-prediction");
    if (item.handUid && state && E && state.phase === "playing") {
      predEl.innerHTML = buildPredictionHtml(E.previewPlayCard(state, "player", item.handUid), def);
      predEl.classList.remove("hidden");
    } else if (item.isPlayerLeader && state && E && state.phase === "playing") {
      predEl.innerHTML = buildPredictionHtml(E.previewActivateLeader(state, "player"), def);
      predEl.classList.remove("hidden");
    } else if (item.pendingMedicUid && state && E) {
      predEl.innerHTML = buildPredictionHtml(E.previewMedicChoice(state, "player", item.pendingMedicUid), def);
      predEl.classList.remove("hidden");
    } else {
      predEl.classList.add("hidden");
    }

    const abList = DATA.getAbilityListForCard(def);
    const abBox = $("inspect-abilities");
    if (abList.length === 0) {
      abBox.innerHTML = `<div class="inspect-ab-item"><div><strong>一般單位</strong><p>無額外特殊能力，純粹提供基礎戰力。</p></div></div>`;
    } else {
      abBox.innerHTML = abList.map(ab => `
        <div class="inspect-ab-item">
          <img src="${resolveAsset(ab.icon)}" alt="" width="24" height="24" decoding="async">
          <div>
            <strong>${escapeHtml(ab.nameZh)}</strong>
            <p>${escapeHtml(ab.descZh)}</p>
          </div>
        </div>
      `).join("");
    }

    // Right Column: Standalone Keyword Explanation Cards (Section 8!)
    const kwCol = $("inspect-keywords-col");
    const kwList = $("inspect-keywords-list");
    if (kwList && kwCol) {
      if (abList.length === 0) {
        kwList.innerHTML = `
          <div class="keyword-box">
            <div class="keyword-box-head">${rowInfo ? `<img src="${resolveAsset(rowInfo.icon)}" alt="">` : ""}<span>${escapeHtml(rowInfo ? rowInfo.nameZh : "基礎規則")}</span></div>
            <div class="keyword-box-body">此卡為純基礎戰力單位，會受對應戰列的天氣、士氣提升與指揮號角影響。</div>
          </div>
        `;
      } else {
        kwList.innerHTML = abList.map(ab => `
          <div class="keyword-box">
            <div class="keyword-box-head">
              <img src="${resolveAsset(ab.icon)}" alt="" width="18" height="18" decoding="async">
              <span>${escapeHtml(ab.nameZh)}</span>
            </div>
            <div class="keyword-box-body">${escapeHtml(ab.descZh)}</div>
          </div>
        `).join("");
      }
    }

    const noteEl = $("inspect-note");
    if (def.noteZh) {
      noteEl.textContent = def.noteZh;
      noteEl.classList.remove("hidden");
    } else {
      noteEl.classList.add("hidden");
    }

    const actBox = $("inspect-actions");
    actBox.innerHTML = "";

    if (item.handUid && state && E && state.phase === "playing" && state.activeSide === "player" && !state.pendingAction && !isBusy) {
      const cardObj = state.players.player.hand.find(c => c.uid === item.handUid);
      if (cardObj) {
        const check = E.canPlayCard(state, "player", cardObj);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn-primary-lg";
        btn.disabled = !check.ok;
        const needsTarget = def.row === "agile" || def.abilities.includes("decoy") || (def.type === "special" && def.abilities.includes("horn"));
        btn.textContent = !check.ok
          ? `無法打出（${check.reason}）`
          : (needsTarget ? "選取此牌並指定目標" : "打出此牌");
        btn.addEventListener("click", () => {
          closeInspector();
          $("full-hand-modal").classList.add("hidden");
          triggerPlaySelectedCard(item.handUid);
        });
        actBox.appendChild(btn);
      }
    } else if (item.mulliganUid && state && state.phase === "mulligan") {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn-primary-lg";
      btn.disabled = isMulliganSwapping || state.mulliganLeft <= 0 || state.players.player.deck.length === 0;
      btn.textContent = state.mulliganLeft > 0 ? `交換此牌（剩餘 ${state.mulliganLeft} 次）` : "換牌次數已用完";
      btn.addEventListener("click", () => {
        closeInspector();
        performMulliganSwapByUid(item.mulliganUid);
      });
      actBox.appendChild(btn);
    } else if (item.pendingMedicUid && state && E && state.pendingAction) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn-primary-lg";
      btn.textContent = state.pendingAction.type === "medic" ? "復活此單位上場" : "掠奪此單位加入手牌";
      btn.addEventListener("click", () => {
        closeInspector();
        commitPendingPickerChoice(item.pendingMedicUid);
      });
      actBox.appendChild(btn);
    } else if (item.isPlayerLeader && state && E) {
      const isTurn = state.phase === "playing" && state.activeSide === "player" && !state.pendingAction && !isBusy;
      const check = E.canUseLeader(state, "player");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn-primary-lg";
      btn.disabled = !isTurn || !check.ok;
      if (state.players.player.leaderUsed) btn.textContent = "本場已使用過領袖能力";
      else if (!isTurn) btn.textContent = "需於你的回合發動";
      else if (!check.ok) btn.textContent = `目前無法發動（${check.reason}）`;
      else btn.textContent = "發動領袖能力（每場一次）";

      btn.addEventListener("click", () => {
        closeInspector();
        activatePlayerLeader();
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

  // ==================== LEADER QUICK INFO & ACTIVATION ====================
  function showLeaderQuickInfo(anchorEl, side, pin) {
    if (!state || !QI) return;
    const E = getE();
    const def = DATA.getCardDef(state.players[side].leaderId);
    const isPlayer = side === "player";
    const isTurn = state.phase === "playing" && state.activeSide === "player" && !state.pendingAction && !isBusy;
    const check = isPlayer && E ? E.canUseLeader(state, "player") : { ok: false };
    const preview = isPlayer && E ? E.previewActivateLeader(state, "player") : null;
    const openBig = () => openInspector([{ def, isPlayerLeader: isPlayer }], 0, isPlayer ? "我方領袖" : "對手領袖");

    let actionLabel = null;
    let actionDisabled = false;
    if (isPlayer && pin && state.phase === "playing") {
      if (state.players.player.leaderUsed) { actionLabel = "領袖能力已使用"; actionDisabled = true; }
      else if (!isTurn) { actionLabel = "需於你的回合發動"; actionDisabled = true; }
      else if (!check.ok) { actionLabel = check.reason || "目前無法發動"; actionDisabled = true; }
      else { actionLabel = "發動領袖能力"; actionDisabled = false; }
    }

    if (!isDesktop() && getMob()) {
      getMob().showCardDetail({
        badge: isPlayer ? "我方領袖" : "敵方領袖",
        def,
        state,
        side,
        preview,
        actionLabel,
        actionDisabled,
        onAction: () => {
          if (!actionDisabled) activatePlayerLeader();
        },
        onInspect: openBig
      });
      return;
    }
    QI.show(anchorEl, {
      def,
      state,
      side,
      preview,
      actionLabel,
      actionDisabled,
      onAction: () => {
        if (!actionDisabled) {
          QI.hide(true);
          activatePlayerLeader();
        }
      },
      onInspect: openBig
    }, { pin, force: pin });
  }

  function activatePlayerLeader() {
    const E = getE();
    if (!state || !E || isBusy || state.phase !== "playing" || state.activeSide !== "player" || state.pendingAction) return;
    const check = E.canUseLeader(state, "player");
    if (!check.ok) {
      showToast(check.reason);
      return;
    }
    isBusy = true;
    if (QI) QI.hide(true);
    const savedRects = FX ? FX.captureBoardRects() : null;
    selectedHandUid = null;
    hoveredHandUid = null;
    E.activateLeader(state, "player");
    afterStateChange({ savedRects });
  }

  // ==================== GRAVEYARD & PENDING PICKERS ====================
  function openGraveViewer(side) {
    if (!state) return;
    if (QI) QI.hide(true);
    if (AUDIO) AUDIO.playSfx("select");
    currentPickerMode = "grave";
    const grave = state.players[side].grave;
    const label = side === "player" ? "我方墓地" : "對手墓地";
    $("picker-title").textContent = side === "player" ? "我方墓地" : "AI 對手墓地";
    $("picker-sub").textContent = grave.length ? `共 ${grave.length} 張牌，懸停或點擊即時顯示能力與大圖。` : "墓地目前為空。";
    $("btn-close-picker").classList.remove("hidden");
    $("picker-confirm-bar").classList.add("hidden");

    const grid = $("picker-grid");
    if (grave.length === 0) {
      grid.innerHTML = `<div class="hand-empty-msg">尚無進入墓地的卡牌</div>`;
    } else {
      const reversed = grave.slice().reverse();
      const groupItems = reversed.map(card => ({ def: DATA.getCardDef(card.cardId) }));

      grid.innerHTML = reversed.map((card, idx) => {
        const def = DATA.getCardDef(card.cardId);
        const strBadge = def.type === "unit" ? `<span class="card-str-pill ${def.hero ? "hero" : ""}">${def.strength}</span>` : "";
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
        const idx = Number(el.dataset.graveIdx);
        const def = groupItems[idx].def;
        const openBig = () => openInspector(groupItems, idx, label);
        el.addEventListener("mouseenter", () => {
          if (isDesktop() && QI) QI.show(el, { def, onInspect: openBig }, { pin: false });
        });
        el.addEventListener("mouseleave", () => {
          if (isDesktop() && QI) QI.scheduleHide();
        });
        el.addEventListener("click", ev => {
          ev.stopPropagation();
          if (AUDIO) AUDIO.playSfx("select");
          if (QI) QI.show(el, { def, onInspect: openBig }, { pin: true, force: true });
          else openBig();
        });
      });
    }
    $("picker-modal").classList.remove("hidden");
  }

  function openPendingActionUI() {
    const E = getE();
    const pa = state.pendingAction;
    if (!pa) return;
    if (QI) QI.hide(true);

    if (pa.type === "agile_revive") {
      renderBoard();
      showToast(`醫護復活：請點擊我方發光的「近戰列」或「遠程列」部署「${DATA.getCardDef(pa.card.cardId).nameZh}」`);
      return;
    }

    currentPickerMode = pa.type;
    const isMedic = pa.type === "medic";
    if (!pickerSelectedUid || !pa.candidates.some(c => c.uid === pickerSelectedUid)) {
      pickerSelectedUid = pa.candidates[0] ? pa.candidates[0].uid : null;
    }

    $("picker-title").textContent = isMedic ? "醫護能力：選擇復活單位" : "恩希爾・無情者：掠奪對手墓地";
    $("picker-sub").textContent = isMedic
      ? "懸停或點擊卡牌即可查看能力與預計戰力收益，再按「復活此單位」立即上場。"
      : "懸停或點擊卡牌檢視詳情，再按「掠奪此單位」加入手牌。";
    $("btn-close-picker").classList.add("hidden");

    const grid = $("picker-grid");
    const groupItems = pa.candidates.map(card => ({
      def: DATA.getCardDef(card.cardId),
      pendingMedicUid: card.uid
    }));

    grid.innerHTML = pa.candidates.map(card => {
      const def = DATA.getCardDef(card.cardId);
      const abNames = def.abilities.map(a => (DATA.ABILITIES[a] ? DATA.ABILITIES[a].nameZh : "")).filter(Boolean).join("・");
      const isSel = card.uid === pickerSelectedUid;
      let deltaTag = "";
      if (isMedic) {
        const prev = E.previewMedicChoice(state, "player", card.uid);
        if (prev && prev.ok) deltaTag = `（${formatSigned(prev.myDelta)}）`;
      }
      return `
        <div class="picker-card ${isSel ? "is-selected" : ""}" data-pick-uid="${card.uid}">
          <div class="picker-card-art-wrap">
            <img class="art" src="${DATA.getCardThumb(def)}" alt="${escapeHtml(def.nameZh)}" width="180" height="259" loading="lazy" decoding="async">
            <span class="card-str-pill">${def.strength}</span>
          </div>
          <div class="picker-card-foot">
            <div class="picker-card-name">${escapeHtml(def.nameZh)}</div>
            <div class="picker-card-meta">${DATA.ROWS[def.row].shortZh}${deltaTag}${abNames ? `・${abNames}` : ""}</div>
          </div>
        </div>
      `;
    }).join("");

    grid.querySelectorAll("[data-pick-uid]").forEach((el, idx) => {
      const uid = el.dataset.pickUid;
      const def = DATA.getCardDef(pa.candidates[idx].cardId);
      const openBig = () => openInspector(groupItems, idx, isMedic ? "可復活單位" : "對手墓地");

      el.addEventListener("mouseenter", () => {
        if (isDesktop() && QI) {
          QI.show(el, {
            def,
            state,
            preview: isMedic ? E.previewMedicChoice(state, "player", uid) : null,
            onInspect: openBig
          }, { pin: false });
        }
      });
      el.addEventListener("mouseleave", () => {
        if (isDesktop() && QI) QI.scheduleHide();
      });
      el.addEventListener("click", () => {
        if (AUDIO) AUDIO.playSfx("select");
        pickerSelectedUid = uid;
        openPendingActionUI();
      });
    });

    const confirmBar = $("picker-confirm-bar");
    const selCard = pa.candidates.find(c => c.uid === pickerSelectedUid);
    if (selCard) {
      const def = DATA.getCardDef(selCard.cardId);
      const abs = DATA.getAbilityListForCard(def).map(a => a.nameZh).join("・");
      let extra = abs || "無特殊能力";
      if (isMedic) {
        const prev = E.previewMedicChoice(state, "player", selCard.uid);
        if (prev && prev.ok) {
          extra = `預計我方戰力 ${prev.myBefore} → ${prev.myAfter}（${formatSigned(prev.myDelta)}）${abs ? `｜${abs}` : ""}`;
        }
      }
      $("picker-sel-name").textContent = `${def.nameZh}（基礎戰力 ${def.strength}）`;
      $("picker-sel-desc").textContent = extra;
      $("btn-picker-confirm").textContent = isMedic ? "復活此單位" : "掠奪此單位";
      $("btn-picker-inspect").onclick = () => {
        const idx = pa.candidates.findIndex(c => c.uid === pickerSelectedUid);
        openInspector(groupItems, Math.max(0, idx), isMedic ? "可復活單位" : "對手墓地");
      };
      confirmBar.classList.remove("hidden");
    } else {
      confirmBar.classList.add("hidden");
    }

    $("picker-modal").classList.remove("hidden");
  }

  function commitPendingPickerChoice(uid) {
    const E = getE();
    if (!state || !state.pendingAction || !uid) return;
    isBusy = true;
    if (QI) QI.hide(true);
    const savedRects = FX ? FX.captureBoardRects() : null;
    pickerSelectedUid = null;
    $("picker-modal").classList.add("hidden");
    E.resolvePendingAction(state, { uid });
    afterStateChange({ savedRects });
  }

  // ==================== PASS CONFIRMATION MODAL ====================
  function openPassConfirmModal() {
    const E = getE();
    if (!state || !E || isBusy || state.phase !== "playing" || state.activeSide !== "player" || state.pendingAction) return;
    if (QI) QI.hide(true);
    if (AUDIO) AUDIO.playSfx("select");

    const pScore = E.getTotalScore(state, "player");
    const aScore = E.getTotalScore(state, "ai");
    const diff = pScore - aScore;
    const pHand = state.players.player.hand.length;
    const aHand = state.players.ai.hand.length;
    const aiPassed = state.players.ai.passed;

    $("pass-summary-box").innerHTML = `
      <div class="pass-stat-row"><span>我方目前戰力</span><strong>${pScore}</strong></div>
      <div class="pass-stat-row"><span>對手目前戰力</span><strong>${aScore}</strong></div>
      <div class="pass-stat-row"><span>雙方戰力差</span><strong class="${diff >= 0 ? "pred-pos" : "pred-neg"}">${formatSigned(diff)}</strong></div>
      <div class="pass-stat-row"><span>剩餘手牌</span><strong>我方 ${pHand} 張 ／ 對手 ${aHand} 張</strong></div>
      <div class="pass-stat-row"><span>對手狀態</span><strong>${aiPassed ? "對手已結束出牌（確認後將立即結算本局）" : "對手尚未 Pass（仍可繼續出牌）"}</strong></div>
    `;
    $("pass-modal").classList.remove("hidden");
  }

  function confirmPassTurn() {
    const E = getE();
    if (!state || !E || isBusy) return;
    $("pass-modal").classList.add("hidden");
    isBusy = true;
    selectedHandUid = null;
    hoveredHandUid = null;
    E.passTurn(state, "player", false);
    afterStateChange();
  }

  // ==================== STATE FLOW, WOLF TURN RIBBON & AI LOOP ====================
  async function afterStateChange(opts = {}) {
    const E = getE();
    const AI = getAI();
    const myEpoch = matchEpoch;
    clearAiTimer();

    if (!state || !E) {
      isBusy = false;
      return;
    }

    const events = E.drainEvents(state);
    if (EVT && events.length > 0) EVT.emitBatch(events);

    if (FX) {
      FX.setActiveWeather({
        frost: !!state.weather.frost,
        fog: !!state.weather.fog,
        rain: !!state.weather.rain
      });
    }

    saveMatchSnapshot();
    renderBoard();
    updateBgmMood();

    try {
      if (!opts.skipFx && FX && events.length > 0) {
        await FX.playEvents(events, {
          savedRects: opts.savedRects || null,
          factions: {
            player: state.players.player.factionId,
            ai: state.players.ai.factionId
          }
        });
      }
    } finally {
      if (myEpoch === matchEpoch) {
        isBusy = false;
      }
    }

    if (myEpoch !== matchEpoch || !state || $("game-screen").classList.contains("hidden")) {
      return;
    }

    if (getMob() && state.phase === "playing" && state.activeSide !== lastTurnSide) {
      lastTurnSide = state.activeSide;
      getMob().onTurnSideChanged(state.activeSide);
    }

    renderBoard();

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
      clearSavedMatch();
      showMatchEndModal();
      return;
    }

    // Witcher 3 non-blocking Wolf-medallion Turn Ribbon when turn switches!
    if (state.phase === "playing" && !opts.skipFx && FX && typeof FX.showTurnBanner === "function") {
      const turnKey = `${state.round}:${state.activeSide}:${state.players.player.hand.length}:${state.players.ai.hand.length}`;
      if (turnKey !== lastBannerTurnKey) {
        lastBannerTurnKey = turnKey;
        FX.showTurnBanner(state.activeSide, state.activeSide === "player" ? "你的回合" : "對手回合");
      }
    }

    if (state.phase === "playing" && state.activeSide === "ai") {
      const thinkDelay = FX ? Math.round(520 * FX.speedScale()) : 300;
      aiTurnTimer = setTimeout(async () => {
        aiTurnTimer = null;
        if (myEpoch !== matchEpoch || !state || state.phase !== "playing" || state.activeSide !== "ai" || $("game-screen").classList.contains("hidden")) return;
        isBusy = true;
        renderBoard();

        const chosen = AI.chooseAction(state);
        try {
          if (chosen && chosen.type === "card" && chosen.def && FX && !FX.isOff()) {
            await FX.showAiCardShowcase(chosen.def);
          }
        } catch (e) {}
        if (myEpoch !== matchEpoch || !state || state.phase !== "playing" || state.activeSide !== "ai" || $("game-screen").classList.contains("hidden")) {
          if (myEpoch === matchEpoch) isBusy = false;
          return;
        }

        const savedRects = FX ? FX.captureBoardRects() : null;
        const aiOpts = Object.assign({}, chosen && chosen.options ? chosen.options : {}, {
          aiPickMedic: AI.pickBestMedicTarget,
          aiPickAgileRow: AI.pickBestAgileRow,
          aiPickEmhyr: AI.pickBestEmhyrTarget
        });

        if (!chosen || chosen.type === "pass") {
          E.passTurn(state, "ai", false);
        } else if (chosen.type === "leader") {
          E.activateLeader(state, "ai", aiOpts);
        } else {
          E.playCard(state, "ai", chosen.uid, aiOpts);
        }

        afterStateChange({ savedRects });
      }, Math.max(40, thinkDelay));
    }
  }

  // ==================== ROUND END & MATCH END MODALS ====================
  function showRoundEndModal() {
    if (QI) QI.hide(true);
    const b = state.lastBanner || { title: "本局結束", subtitle: "" };
    const sum = state.lastRoundSummary;

    $("round-banner-title").textContent = b.title;
    $("round-banner-sub").textContent = sum
      ? `最終戰力：我方 ${sum.playerScore} ： AI ${sum.aiScore} ${sum.note || ""}`
      : b.subtitle;

    const gemsRow = $("round-banner-gems");
    gemsRow.innerHTML = `
      <div class="banner-gem-side">
        <span>你（${DATA.FACTIONS[state.players.player.factionId].nameZh}）</span>
        <div class="gem-pair" id="banner-p-gems"></div>
        <small>手牌剩 ${state.players.player.hand.length} 張</small>
      </div>
      <div class="banner-gem-side">
        <span>AI（${DATA.FACTIONS[state.players.ai.factionId].nameZh}）</span>
        <div class="gem-pair" id="banner-a-gems"></div>
        <small>手牌剩 ${state.players.ai.hand.length} 張</small>
      </div>
    `;
    renderGems($("banner-p-gems"), state.players.player.gems);
    renderGems($("banner-a-gems"), state.players.ai.gems);

    const facBox = $("round-faction-effects");
    if (sum && sum.factionEffects && sum.factionEffects.length > 0) {
      facBox.innerHTML = sum.factionEffects.map(fe => `<div>⚜ ${escapeHtml(fe.text)}</div>`).join("");
      facBox.classList.remove("hidden");
    } else {
      facBox.classList.add("hidden");
    }

    $("round-next-info").textContent = sum
      ? `下一局（第 ${state.round + 1} 局）將由【${sum.nextStarter === "player" ? "你" : "AI 對手"}】先手出牌。`
      : "";

    $("round-modal").classList.remove("hidden");
  }

  function showMatchEndModal() {
    if (QI) QI.hide(true);
    const b = state.lastBanner || { title: "對決結束", subtitle: "" };
    const pFac = DATA.FACTIONS[state.players.player.factionId];
    const aFac = DATA.FACTIONS[state.players.ai.factionId];
    const winFac = state.winner === "ai" ? aFac : pFac;

    $("match-end-crest").innerHTML = `<img src="${resolveAsset(winFac.shield)}" alt="${winFac.nameZh}">`;
    $("match-end-title").textContent = b.title;
    $("match-end-sub").textContent =
      state.winner === "player"
        ? `你以【${pFac.nameZh}】擊敗了【${aFac.nameZh}】，贏得這場昆特牌對決！`
        : state.winner === "ai"
        ? `【${aFac.nameZh}】在這場對決中技高一籌，調整讓局節奏再戰一次吧！`
        : "雙方勢均力敵，最終以平局收場！";

    $("match-end-tbody").innerHTML = state.roundHistory.map(r => {
      const resLabel = r.winner === "player" ? "你勝" : r.winner === "ai" ? "AI 勝" : "平手";
      return `<tr><td>第 ${r.round} 局</td><td>${r.playerScore}</td><td>${r.aiScore}</td><td>${resLabel}</td></tr>`;
    }).join("");

    const totalP = state.roundHistory.reduce((acc, r) => acc + r.playerScore, 0);
    const totalA = state.roundHistory.reduce((acc, r) => acc + r.aiScore, 0);
    $("match-end-stats").textContent = `累計總戰力：我方 ${totalP} vs AI ${totalA}｜剩餘手牌：我方 ${state.players.player.hand.length} 張 / AI ${state.players.ai.hand.length} 張`;

    $("match-end-modal").classList.remove("hidden");
  }

  // ==================== SETTINGS MODAL ====================
  function openSettingsModal() {
    if (QI) QI.hide(true);
    const a = AUDIO ? AUDIO.getSettings() : { bgmEnabled: true, bgmVolume: 0.42, sfxEnabled: true, sfxVolume: 0.72 };
    const f = FX ? FX.getSettings() : { weatherAnimations: true, cardAnimations: true, abilityEffects: true, speed: "normal", quality: "high" };

    $("set-bgm-enabled").checked = a.bgmEnabled;
    $("set-bgm-volume").value = Math.round(a.bgmVolume * 100);
    $("set-bgm-vol-val").textContent = `${Math.round(a.bgmVolume * 100)}%`;

    $("set-sfx-enabled").checked = a.sfxEnabled;
    $("set-sfx-volume").value = Math.round(a.sfxVolume * 100);
    $("set-sfx-vol-val").textContent = `${Math.round(a.sfxVolume * 100)}%`;

    $("set-fx-weather").checked = f.weatherAnimations;
    $("set-fx-cards").checked = f.cardAnimations;
    $("set-fx-abilities").checked = f.abilityEffects;

    document.querySelectorAll("#set-speed-group .seg-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.speed === f.speed);
    });
    document.querySelectorAll("#set-quality-group .seg-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.quality === f.quality);
    });
    const curFs = getCurrentFontScale();
    document.querySelectorAll("#set-font-group .seg-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.fsOpt === curFs);
    });

    $("settings-modal").classList.remove("hidden");
  }

  // ==================== EVENT BINDINGS ====================
  function bindEvents() {
    // Clicking empty background closes pinned Quick Info
    document.addEventListener("click", () => {
      if (QI && QI.isPinned()) QI.hide(true);
    });
    window.addEventListener("resize", () => {
      if (QI) QI.reposition();
      if (state && state.phase !== "match_end") {
        const tUI = getTurnUIState();
        renderMobileSelectionAndBottomBar(getActivePreviewContext(), tUI.leaderReadyNow, tUI.canAct);
      }
    });

    // Fullscreen button
    $("btn-fullscreen").addEventListener("click", toggleFullscreen);
    document.addEventListener("fullscreenchange", () => {
      updateFullscreenButton();
      if (QI) QI.reposition();
    });

    // Battle Log Side Drawer
    $("btn-toggle-log-drawer").addEventListener("click", toggleLogDrawer);
    $("btn-close-log-drawer").addEventListener("click", closeLogDrawer);
    $("log-drawer-backdrop").addEventListener("click", closeLogDrawer);

    // Font size desktop toolbar
    document.querySelectorAll("#font-size-ctrl .fs-btn").forEach(btn => {
      btn.addEventListener("click", () => applyFontScale(btn.dataset.fs, { push: true }));
    });

    // Quick mute toggle
    $("btn-quick-mute").addEventListener("click", () => {
      if (!AUDIO) return;
      AUDIO.unlock();
      const s = AUDIO.getSettings();
      const muted = !s.bgmEnabled && !s.sfxEnabled;
      AUDIO.updateSettings({ bgmEnabled: muted, sfxEnabled: muted });
      updateMuteButtonIcon();
      window.gwentSyncPush();
      showToast(muted ? "已恢復背景音樂與音效" : "已靜音");
    });

    // Settings open/close & live controls
    $("btn-open-settings").addEventListener("click", openSettingsModal);
    $("btn-open-settings-setup").addEventListener("click", openSettingsModal);
    $("btn-close-settings").addEventListener("click", () => $("settings-modal").classList.add("hidden"));
    $("btn-save-close-settings").addEventListener("click", () => {
      $("settings-modal").classList.add("hidden");
      window.gwentSyncPush();
    });

    $("set-bgm-enabled").addEventListener("change", ev => {
      if (AUDIO) AUDIO.updateSettings({ bgmEnabled: ev.target.checked });
      updateMuteButtonIcon();
    });
    $("set-bgm-volume").addEventListener("input", ev => {
      const pct = Number(ev.target.value);
      $("set-bgm-vol-val").textContent = `${pct}%`;
      if (AUDIO) AUDIO.updateSettings({ bgmVolume: pct / 100 });
    });
    $("set-sfx-enabled").addEventListener("change", ev => {
      if (AUDIO) AUDIO.updateSettings({ sfxEnabled: ev.target.checked });
      updateMuteButtonIcon();
    });
    $("set-sfx-volume").addEventListener("input", ev => {
      const pct = Number(ev.target.value);
      $("set-sfx-vol-val").textContent = `${pct}%`;
      if (AUDIO) AUDIO.updateSettings({ sfxVolume: pct / 100 });
    });
    $("set-fx-weather").addEventListener("change", ev => {
      if (FX) FX.updateSettings({ weatherAnimations: ev.target.checked });
    });
    $("set-fx-cards").addEventListener("change", ev => {
      if (FX) FX.updateSettings({ cardAnimations: ev.target.checked });
    });
    $("set-fx-abilities").addEventListener("change", ev => {
      if (FX) FX.updateSettings({ abilityEffects: ev.target.checked });
    });

    document.querySelectorAll("#set-speed-group .seg-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        if (FX) FX.updateSettings({ speed: btn.dataset.speed });
        document.querySelectorAll("#set-speed-group .seg-btn").forEach(b => b.classList.toggle("active", b === btn));
      });
    });
    document.querySelectorAll("#set-quality-group .seg-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        if (FX) FX.updateSettings({ quality: btn.dataset.quality });
        document.querySelectorAll("#set-quality-group .seg-btn").forEach(b => b.classList.toggle("active", b === btn));
      });
    });
    document.querySelectorAll("#set-font-group .seg-btn").forEach(btn => {
      btn.addEventListener("click", () => applyFontScale(btn.dataset.fsOpt, { push: true }));
    });

    // Firebase Sync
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
        showToast(`Firebase 同步失敗：${e && e.code ? e.code : "無法連線"}`);
      }
    });

    // Home & Tools Menu
    $("gwent-home-btn").addEventListener("click", returnToSetup);
    $("btn-tools-menu").addEventListener("click", () => $("tools-modal").classList.remove("hidden"));
    $("btn-close-tools").addEventListener("click", () => $("tools-modal").classList.add("hidden"));
    $("tool-expand-hand").addEventListener("click", () => { $("tools-modal").classList.add("hidden"); openFullHandModal(); });
    $("tool-open-log").addEventListener("click", () => { $("tools-modal").classList.add("hidden"); $("log-modal").classList.remove("hidden"); });
    $("tool-open-settings").addEventListener("click", () => { $("tools-modal").classList.add("hidden"); openSettingsModal(); });
    $("tool-open-rules").addEventListener("click", () => { $("tools-modal").classList.add("hidden"); $("rules-modal").classList.remove("hidden"); });
    $("tool-return-home").addEventListener("click", () => { $("tools-modal").classList.add("hidden"); returnToSetup(); });

    // Setup Screen
    $("btn-preview-deck").addEventListener("click", () => openDeckPreview(setupPlayerFaction));
    $("btn-open-rules-setup").addEventListener("click", () => $("rules-modal").classList.remove("hidden"));
    $("btn-start-match").addEventListener("click", () => {
      if (AUDIO) AUDIO.unlock();
      startNewMatch(setupPlayerFaction, setupAiFaction, setupDifficulty);
    });
    $("btn-resume-match").addEventListener("click", () => {
      if (AUDIO) AUDIO.unlock();
      resumeSavedMatch();
    });
    $("btn-discard-save").addEventListener("click", () => {
      clearSavedMatch();
      renderSetupScreen();
      showToast("已清除未完成存檔");
    });

    // Mulligan buttons (mobile + desktop right pane)
    const inspectMulliganCurrent = () => {
      if (!state || !mulliganSelectedUid || isMulliganSwapping) return;
      const hand = state.players.player.hand;
      const groupItems = hand.map(c => ({ def: DATA.getCardDef(c.cardId), mulliganUid: c.uid }));
      const idx = Math.max(0, hand.findIndex(c => c.uid === mulliganSelectedUid));
      openInspector(groupItems, idx, "開局手牌");
    };
    $("btn-mulligan-swap").addEventListener("click", () => performBatchMulliganSwap());
    $("btn-mulligan-swap-desk").addEventListener("click", () => performBatchMulliganSwap());
    if ($("btn-mulligan-swap-batch")) {
      $("btn-mulligan-swap-batch").addEventListener("click", () => performBatchMulliganSwap());
    }
    $("btn-mulligan-inspect").addEventListener("click", inspectMulliganCurrent);
    $("btn-mulligan-inspect-desk").addEventListener("click", inspectMulliganCurrent);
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

    // Battlefield Row Clicks & Drag-and-Drop (Clean open-row deployment, never triggered by board-card clicks!)
    document.querySelectorAll(".battle-row").forEach(rowEl => {
      const side = rowEl.dataset.side;
      const rk = rowEl.dataset.row;

      rowEl.addEventListener("click", () => {
        if (!state || isBusy) return;
        const E = getE();

        if (state.pendingAction && state.pendingAction.type === "agile_revive" && state.pendingAction.side === "player") {
          if (side === "player" && (rk === "close" || rk === "ranged")) {
            isBusy = true;
            if (QI) QI.hide(true);
            const savedRects = FX ? FX.captureBoardRects() : null;
            E.resolvePendingAction(state, { rowKey: rk });
            afterStateChange({ savedRects });
          }
          return;
        }

        if (!selectedHandUid || state.phase !== "playing" || state.activeSide !== "player" || state.pendingAction) return;
        const card = state.players.player.hand.find(c => c.uid === selectedHandUid);
        if (!card) return;
        const def = DATA.getCardDef(card.cardId);
        const check = E.canPlayCard(state, "player", card);
        if (!check.ok) return;

        if (def.type === "unit") {
          const isSpy = def.abilities.includes("spy");
          const expectedSide = isSpy ? "ai" : "player";
          if (side !== expectedSide) return;
          if (def.row === "agile" && (rk === "close" || rk === "ranged")) {
            executePlayerCardPlay(card.uid, { targetRow: rk });
          } else if (def.row === rk) {
            executePlayerCardPlay(card.uid, {});
          }
        } else if (def.type === "special" && def.abilities.includes("horn") && side === "player") {
          if (E.getValidHornRows(state, "player").includes(rk)) {
            executePlayerCardPlay(card.uid, { targetRow: rk });
          }
        } else if (def.type === "weather") {
          if (def.weatherType === "clear" || E.WEATHER_ROW_MAP[def.weatherType] === rk) {
            executePlayerCardPlay(card.uid, {});
          }
        }
      });

      // Desktop Drag-and-Drop on rows
      rowEl.addEventListener("dragover", ev => {
        if (!draggingUid || !state || isBusy) return;
        const E = getE();
        const card = state.players.player.hand.find(c => c.uid === draggingUid);
        if (!card) return;
        const def = DATA.getCardDef(card.cardId);
        let ok = false;
        if (def.type === "unit") {
          const expectedSide = def.abilities.includes("spy") ? "ai" : "player";
          ok = side === expectedSide && (def.row === rk || (def.row === "agile" && (rk === "close" || rk === "ranged")));
        } else if (def.type === "special" && def.abilities.includes("horn")) {
          ok = side === "player" && E.getValidHornRows(state, "player").includes(rk);
        } else if (def.type === "weather" || (def.type === "special" && def.abilities.includes("scorch"))) {
          ok = true;
        }
        if (ok) {
          ev.preventDefault();
          rowEl.classList.add("drag-over");
        }
      });
      rowEl.addEventListener("dragleave", () => rowEl.classList.remove("drag-over"));
      rowEl.addEventListener("drop", ev => {
        rowEl.classList.remove("drag-over");
        if (!draggingUid || !state || isBusy) return;
        ev.preventDefault();
        const E = getE();
        const uid = draggingUid;
        draggingUid = null;
        const card = state.players.player.hand.find(c => c.uid === uid);
        if (!card) return;
        const def = DATA.getCardDef(card.cardId);

        if (def.type === "unit") {
          const expectedSide = def.abilities.includes("spy") ? "ai" : "player";
          if (side === expectedSide) {
            if (def.row === "agile" && (rk === "close" || rk === "ranged")) executePlayerCardPlay(uid, { targetRow: rk });
            else if (def.row === rk) executePlayerCardPlay(uid, {});
          }
        } else if (def.type === "special" && def.abilities.includes("horn") && side === "player") {
          if (E.getValidHornRows(state, "player").includes(rk)) executePlayerCardPlay(uid, { targetRow: rk });
        } else if (def.type === "weather" || (def.type === "special" && def.abilities.includes("scorch"))) {
          executePlayerCardPlay(uid, {});
        }
      });
    });

    // Hand inline sort & cancel selection
    document.querySelectorAll("[data-tray-sort]").forEach(btn => {
      btn.addEventListener("click", () => {
        if (AUDIO) AUDIO.playSfx("select");
        trayHandSort = btn.dataset.traySort;
        renderHand();
      });
    });
    $("btn-cancel-selection").addEventListener("click", ev => {
      ev.stopPropagation();
      selectedHandUid = null;
      hoveredHandUid = null;
      if (QI) QI.hide(true);
      applyPreviewHighlights(getActivePreviewContext());
    });

    // Mobile Selection Strip & Fixed Bottom Bar
    $("btn-inspect-selected").addEventListener("click", () => {
      if (selectedHandUid && state) openHandInspector(selectedHandUid);
    });
    $("btn-clear-selected").addEventListener("click", () => {
      selectedHandUid = null;
      if (QI) QI.hide(true);
      renderBoard();
    });

    $("btn-mobile-leader").addEventListener("click", ev => {
      ev.stopPropagation();
      if (!state) return;
      if (AUDIO) AUDIO.playSfx("select");
      showLeaderQuickInfo($("btn-mobile-leader"), "player", true);
    });
    $("btn-mobile-primary").addEventListener("click", () => {
      if (!state || isBusy) return;
      if (state.pendingAction && state.pendingAction.side === "player" && state.pendingAction.type !== "agile_revive") {
        openPendingActionUI();
        return;
      }
      if (!selectedHandUid && !isDesktop() && getMob() && getMob().isImmersionMode()) {
        getMob().setImmersionMode(false, true);
        const tUI = getTurnUIState();
        renderMobileSelectionAndBottomBar(getActivePreviewContext(), tUI.leaderReadyNow, tUI.canAct);
        return;
      }
      if (selectedHandUid) {
        const card = state.players.player.hand.find(c => c.uid === selectedHandUid);
        const def = card && DATA.getCardDef(card.cardId);
        const needsTarget = def && (def.row === "agile" || def.abilities.includes("decoy") || (def.type === "special" && def.abilities.includes("horn")));
        if (!isDesktop() && needsTarget && getMob()) {
          enterMobileTargetingMode(card);
        } else {
          triggerPlaySelectedCard(selectedHandUid);
        }
      }
    });
    $("btn-mobile-pass").addEventListener("click", openPassConfirmModal);

    // Desktop Left Controls (Leader + Pass)
    $("desktop-btn-leader-use").addEventListener("click", ev => {
      ev.stopPropagation();
      if (!state) return;
      if (AUDIO) AUDIO.playSfx("select");
      showLeaderQuickInfo($("desktop-btn-player-leader"), "player", true);
    });
    $("desktop-btn-pass").addEventListener("click", openPassConfirmModal);

    // Leaders Hover + Click -> Unified Quick Info!
    [
      { id: "desktop-btn-player-leader", side: "player" },
      { id: "btn-player-leader", side: "player" },
      { id: "desktop-btn-ai-leader", side: "ai" },
      { id: "btn-ai-leader", side: "ai" }
    ].forEach(({ id, side }) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener("mouseenter", () => {
        if (isDesktop() && state) showLeaderQuickInfo(el, side, false);
      });
      el.addEventListener("mouseleave", () => {
        if (isDesktop() && QI) QI.scheduleHide();
      });
      el.addEventListener("click", ev => {
        ev.stopPropagation();
        if (!state) return;
        if (AUDIO) AUDIO.playSfx("select");
        showLeaderQuickInfo(el, side, true);
      });
    });

    // Expand All Hand
    $("btn-expand-hand").addEventListener("click", openFullHandModal);
    $("btn-close-full-hand").addEventListener("click", () => {
      if (QI) QI.hide(true);
      $("full-hand-modal").classList.add("hidden");
    });
    document.querySelectorAll("[data-hand-sort]").forEach(btn => {
      btn.addEventListener("click", () => {
        fullHandSort = btn.dataset.handSort;
        renderFullHandModal();
      });
    });

    // Graveyards (Mobile HUD + Desktop Right Column)
    $("btn-player-grave").addEventListener("click", () => openGraveViewer("player"));
    $("right-player-grave").addEventListener("click", () => openGraveViewer("player"));
    $("btn-ai-grave").addEventListener("click", () => openGraveViewer("ai"));
    $("right-ai-grave").addEventListener("click", () => openGraveViewer("ai"));

    // Right column graveyard hover Quick Info for top card!
    [
      { id: "right-player-grave", side: "player" },
      { id: "right-ai-grave", side: "ai" }
    ].forEach(({ id, side }) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener("mouseenter", () => {
        if (!isDesktop() || !state || !QI) return;
        const g = state.players[side].grave;
        if (g.length === 0) return;
        const topDef = DATA.getCardDef(g[g.length - 1].cardId);
        if (topDef) {
          QI.show(el, { def: topDef, onInspect: () => openGraveViewer(side) }, { pin: false });
        }
      });
      el.addEventListener("mouseleave", () => {
        if (isDesktop() && QI) QI.scheduleHide();
      });
    });

    // Picker confirm (Medic / Emhyr)
    $("btn-picker-confirm").addEventListener("click", () => {
      if (pickerSelectedUid && (currentPickerMode === "medic" || currentPickerMode === "emhyr")) {
        commitPendingPickerChoice(pickerSelectedUid);
      }
    });

    // Pass Modal
    $("btn-pass-continue").addEventListener("click", () => $("pass-modal").classList.add("hidden"));
    $("btn-pass-confirm").addEventListener("click", confirmPassTurn);

    // Big Inspector Carousel navigation
    $("inspect-track").addEventListener("scroll", handleInspectTrackScroll, { passive: true });
    $("inspect-prev").addEventListener("click", () => goToInspectIndex(inspectSession.index - 1, true));
    $("inspect-next").addEventListener("click", () => goToInspectIndex(inspectSession.index + 1, true));
    $("btn-close-inspect").addEventListener("click", closeInspector);
    $("btn-back-inspect").addEventListener("click", closeInspector);

    // Keyboard navigation & Escape
    document.addEventListener("keydown", ev => {
      if (!$("inspect-modal").classList.contains("hidden")) {
        if (ev.key === "ArrowLeft") { ev.preventDefault(); goToInspectIndex(inspectSession.index - 1, true); }
        else if (ev.key === "ArrowRight") { ev.preventDefault(); goToInspectIndex(inspectSession.index + 1, true); }
        else if (ev.key === "Escape") { ev.preventDefault(); closeInspector(); }
        return;
      }
      if (ev.key === "Escape") {
        if (QI && QI.isVisible()) { QI.hide(true); return; }
        if (!$("log-drawer").classList.contains("hidden")) { closeLogDrawer(); return; }
        if (!$("pass-modal").classList.contains("hidden")) $("pass-modal").classList.add("hidden");
        else if (!$("full-hand-modal").classList.contains("hidden")) $("full-hand-modal").classList.add("hidden");
        else if (!$("settings-modal").classList.contains("hidden")) $("settings-modal").classList.add("hidden");
        else if (!$("tools-modal").classList.contains("hidden")) $("tools-modal").classList.add("hidden");
        else if (!$("rules-modal").classList.contains("hidden")) $("rules-modal").classList.add("hidden");
        else if (!$("log-modal").classList.contains("hidden")) $("log-modal").classList.add("hidden");
        else if (!$("picker-modal").classList.contains("hidden") && !$("btn-close-picker").classList.contains("hidden")) $("picker-modal").classList.add("hidden");
        else if (selectedHandUid) {
          selectedHandUid = null;
          applyPreviewHighlights(getActivePreviewContext());
        }
      }
    });

    // Logs, Rules, Backdrop Close
    $("btn-open-log").addEventListener("click", () => $("log-modal").classList.remove("hidden"));
    $("live-ticker-chip").addEventListener("click", () => {
      if (isDesktop()) toggleLogDrawer();
      else $("log-modal").classList.remove("hidden");
    });
    $("btn-close-log").addEventListener("click", () => $("log-modal").classList.add("hidden"));
    $("btn-open-rules").addEventListener("click", () => $("rules-modal").classList.remove("hidden"));
    $("btn-close-rules").addEventListener("click", () => $("rules-modal").classList.add("hidden"));
    $("btn-close-picker").addEventListener("click", () => {
      if (QI) QI.hide(true);
      $("picker-modal").classList.add("hidden");
    });

    ["inspect-modal", "log-modal", "rules-modal", "pass-modal", "full-hand-modal", "settings-modal", "tools-modal"].forEach(id => {
      $(id).addEventListener("click", ev => {
        if (ev.target.id === id) {
          if (QI) QI.hide(true);
          if (id === "inspect-modal") closeInspector();
          else $(id).classList.add("hidden");
        }
      });
    });
    $("picker-modal").addEventListener("click", ev => {
      if (ev.target.id === "picker-modal" && !$("btn-close-picker").classList.contains("hidden")) {
        if (QI) QI.hide(true);
        $("picker-modal").classList.add("hidden");
      }
    });

    // Round end -> next round
    $("btn-next-round").addEventListener("click", () => {
      if (isBusy) return;
      $("round-modal").classList.add("hidden");
      isBusy = true;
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

  // ==================== PUBLIC BRIDGE FOR MOBILE-UI (v2.3) ====================
  window.GwentUI = {
    onBrowserSelect: (source, item) => {
      if (!state || !item) return;
      if (source === "hand" && item.handUid) {
        selectedHandUid = item.handUid;
        scrollHandCardIntoView(item.handUid);
        const ctx = getActivePreviewContext();
        const tUI = getTurnUIState();
        applyPreviewHighlights(ctx);
        renderMobileSelectionAndBottomBar(ctx, tUI.leaderReadyNow, tUI.canAct);
      }
    },
    clearSelection: () => {
      if (selectedHandUid) {
        selectedHandUid = null;
        if (state) {
          const ctx = getActivePreviewContext();
          const tUI = getTurnUIState();
          applyPreviewHighlights(ctx);
          renderMobileSelectionAndBottomBar(ctx, tUI.leaderReadyNow, tUI.canAct);
        }
      }
      if (getMob()) getMob().hideTargetBanner();
    },
    saveSnapshot: () => {
      if (state && state.phase !== "match_end") saveMatchSnapshot();
    },
    refreshBottomBar: () => {
      if (state && state.phase !== "match_end") {
        const tUI = getTurnUIState();
        renderMobileSelectionAndBottomBar(getActivePreviewContext(), tUI.leaderReadyNow, tUI.canAct);
      }
    },
    openGrave: side => openGraveViewer(side)
  };

  // ==================== BOOTSTRAP ====================
  hydrateCssAssets();
  if (FX) FX.init();
  applyFontScale(getCurrentFontScale(), { push: false });
  updateMuteButtonIcon();
  updateFullscreenButton();
  renderSetupScreen();
  bindEvents();
  scheduleIdleFirebaseReconnect();
})();
