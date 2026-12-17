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

  const FACTION_ORDER = ["realms", "nilfgaard", "scoiatael", "monsters", "skellige"];
  const HISTORY_KEY = "gwent_match_history_v3";
  const SAVED_MATCH_BACKUP_KEY = "gwent_saved_match_v2_backup";
  const SAVE_SLOTS_KEY = "gwent_saved_matches_v33";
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
  let setupPlayMode = savedSetup.playMode || "standard"; // 'standard' | 'advanced' | 'solo'
  let setupContentSet = savedSetup.contentSet || "complete";
  let setupPlayerFaction = savedSetup.playerFaction;
  let setupAiFaction = savedSetup.aiFaction;
  let setupDifficulty = savedSetup.difficulty;
  let setupPlayerLeaderId = savedSetup.playerLeaderId || null;
  let setupPlayerDeckId = savedSetup.playerDeckId || null;
  let setupSoloDeckMode = savedSetup.soloDeckMode || "full_faction"; // 'full_faction' | 'standard_deck'
  let setupSoloLeaderVariant = savedSetup.soloLeaderVariant !== false;
  let setupSoloFastMode = !!savedSetup.soloFastMode;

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
  const recentBoardPlays = new Map();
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
  let cloudAction = false;
  let firebaseApi = null;

  const $ = id => document.getElementById(id);
  const getE = () => window.GwentEngine;
  const getAI = () => window.GwentAI;
  const getSolo = () => window.GwentSolo;
  const isDesktop = () => window.innerWidth >= 1024 && window.innerHeight > 540;
  const getMob = () => window.GWENT_MOBILE;
  const getCodex = () => window.CardCodex;
  let mulliganSelectionCtrl = null;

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
    if (!path) return "";
    if (window.GwentImage) return window.GwentImage.resolve(path);
    const assets = window.GWENT_ASSETS;
    return (assets && assets[path]) ? assets[path] : path;
  }

  function setImgSrc(el, path, opts) {
    if (!el || !path) return;
    if (window.GwentImage) {
      window.GwentImage.setImgSrc(el, path, opts);
      return;
    }
    const resolved = resolveAsset(path);
    if (el.getAttribute("src") !== resolved) el.src = resolved;
  }

  function cardImgAttrs(def, opts) {
    if (window.GwentImage && def) return window.GwentImage.cardImgAttrs(def, opts);
    const size = opts && opts.size === "full" ? "full" : "thumb";
    const url = resolveAsset(size === "full" ? DATA.getCardFull(def) : DATA.getCardThumb(def));
    const loading = opts && (opts.priority === "high" || opts.priority === "eager") ? "eager" : "lazy";
    return `src="${escapeHtml(url)}" loading="${loading}" decoding="async"`;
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

  // ==================== FULLSCREEN (API + F11), PWA STANDALONE & LOG DRAWER ====================
  let deferredInstallPrompt = null;
  let boardResizeObserver = null;

  function isPwaStandalone() {
    try {
      return Boolean(
        (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
        window.navigator.standalone === true
      );
    } catch (e) {
      return false;
    }
  }

  function isBrowserF11Fullscreen() {
    if (window.innerWidth < 1024) return false;
    try {
      return (
        Math.abs(window.innerHeight - window.screen.height) <= 8 &&
        Math.abs(window.innerWidth - window.screen.width) <= 8
      );
    } catch (e) {
      return false;
    }
  }

  function syncBattlefieldLayoutMetrics() {
    const arena = document.querySelector(".tabletop-arena");
    if (!arena) return;
    const h = arena.clientHeight || window.innerHeight;
    document.documentElement.style.setProperty("--arena-avail-h", `${h}px`);
  }

  function updateFullscreenButton() {
    const btn = $("btn-fullscreen");
    const isApiFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
    const isF11Fs = isBrowserF11Fullscreen();
    const isImmersive = isApiFs || isF11Fs;
    document.body.classList.toggle("is-fullscreen", isImmersive);
    if (isImmersive) {
      // Auto-collapse non-essential right drawer when entering immersive fullscreen
      const drawer = $("log-drawer");
      if (drawer && !drawer.classList.contains("hidden")) closeLogDrawer();
    }
    syncBattlefieldLayoutMetrics();
    if (!btn) return;
    const supported = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen || document.fullscreenEnabled);
    if (!supported && !isF11Fs) {
      btn.classList.add("hidden");
      return;
    }
    btn.classList.remove("hidden");
    btn.textContent = isImmersive ? "🗗 退出全螢幕" : "⛶ 全螢幕";
    btn.title = isImmersive ? "退出全螢幕沉浸模式（ESC）" : "進入全螢幕沉浸戰場";
  }

  function toggleFullscreen() {
    const isApiFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
    if (!isApiFs) {
      const req = document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen;
      if (req) {
        Promise.resolve(req.call(document.documentElement)).then(() => {
          updateFullscreenButton();
        }).catch(() => {
          showToast("瀏覽器限制全螢幕切換，可按 F11 進入全螢幕");
        });
      }
    } else {
      const ex = document.exitFullscreen || document.webkitExitFullscreen;
      if (ex) {
        Promise.resolve(ex.call(document)).then(() => {
          updateFullscreenButton();
        }).catch(() => {});
      }
    }
  }

  function initPwaAndImmersiveControls() {
    const standalone = isPwaStandalone();
    document.body.classList.toggle("is-pwa-standalone", standalone);
    const pwaBtn = $("btn-pwa-install");
    if (pwaBtn) {
      if (standalone) {
        pwaBtn.classList.add("hidden");
      } else {
        pwaBtn.addEventListener("click", () => {
          const modal = $("pwa-guide-modal");
          if (modal) modal.classList.remove("hidden");
        });
      }
    }
    const closePwa = () => { const m = $("pwa-guide-modal"); if (m) m.classList.add("hidden"); };
    if ($("btn-close-pwa-guide")) $("btn-close-pwa-guide").addEventListener("click", closePwa);
    if ($("btn-pwa-guide-ok")) $("btn-pwa-guide-ok").addEventListener("click", closePwa);

    window.addEventListener("beforeinstallprompt", ev => {
      ev.preventDefault();
      deferredInstallPrompt = ev;
      const wrap = $("pwa-native-install-wrap");
      if (wrap) wrap.classList.remove("hidden");
    });
    const nativeBtn = $("btn-pwa-native-install");
    if (nativeBtn) {
      nativeBtn.addEventListener("click", () => {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        deferredInstallPrompt.userChoice.finally(() => {
          deferredInstallPrompt = null;
          closePwa();
        });
      });
    }

    // Mobile 3-mode Hand Focus: Compact thumbnail strip vs Expanded cards vs Full Hand Codex
    const HAND_COMPACT_KEY = "gwent_mobile_hand_compact";
    const applyHandCompact = isCompact => {
      document.body.classList.toggle("hand-mode-compact", !!isCompact);
      const btn = $("btn-hand-compact");
      if (btn) {
        btn.classList.toggle("active", !!isCompact);
        btn.textContent = isCompact ? "大卡" : "縮圖";
        btn.setAttribute("aria-pressed", String(isCompact));
      }
      try { localStorage.setItem(HAND_COMPACT_KEY, isCompact ? "1" : "0"); } catch (e) {}
    };
    try { applyHandCompact(localStorage.getItem(HAND_COMPACT_KEY) === "1"); } catch (e) {}
    const compactBtn = $("btn-hand-compact");
    if (compactBtn) {
      compactBtn.addEventListener("click", () => {
        applyHandCompact(!document.body.classList.contains("hand-mode-compact"));
      });
    }

    initBattlefieldPreferences();

    // ResizeObserver for dynamic battlefield height recalculation
    if ("ResizeObserver" in window && !boardResizeObserver) {
      const arena = document.querySelector(".tabletop-arena");
      if (arena) {
        boardResizeObserver = new ResizeObserver(() => syncBattlefieldLayoutMetrics());
        boardResizeObserver.observe(arena);
      }
    }
    window.addEventListener("resize", updateFullscreenButton);
    document.addEventListener("webkitfullscreenchange", updateFullscreenButton);
  }

  function initBattlefieldPreferences() {
    const storageKey = "gwent_battlefield_display_v251";
    const controls = [...document.querySelectorAll("[data-board-pref]")];
    const defaults = {
      mode: "device", power: "standard", abilities: "both",
      cardSize: "standard", adaptive: true, handSize: "standard",
      artOpacity: 55, artOpacityVersion: 253, weatherIntensity: "low"
    };
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch (e) {}
    const prefs = { ...defaults };

    const clampArtOpacity = v => Math.max(20, Math.min(100, Number.isFinite(Number(v)) ? Number(v) : defaults.artOpacity));

    const applyPref = (key, val) => {
      document.body.dataset["board" + key[0].toUpperCase() + key.slice(1)] = String(val);
      if (key === "artOpacity") {
        const clamped = clampArtOpacity(val);
        document.body.style.setProperty("--board-art-opacity", (clamped / 100).toFixed(2));
        const readout = $("board-art-opacity-val");
        if (readout) readout.textContent = `${clamped}%`;
      } else if (key === "weatherIntensity") {
        if (FX && typeof FX.syncWeatherIntensity === "function") FX.syncWeatherIntensity();
      }
    };

    for (const control of controls) {
      const key = control.dataset.boardPref;
      const toggle = control.type === "checkbox";
      const range = control.type === "range";
      if (toggle) {
        control.checked = prefs[key] = typeof saved[key] === "boolean" ? saved[key] : defaults[key];
      } else if (range) {
        // Migrate pre-v2.5.3 artOpacity default (30%) cleanly to v2.5.3 default (55%)
        const hasV253 = saved.artOpacityVersion === 253 && saved[key] !== undefined;
        prefs[key] = hasV253 ? clampArtOpacity(saved[key]) : defaults[key];
        control.value = String(prefs[key]);
      } else {
        if ([...control.options].some(option => option.value === saved[key])) prefs[key] = saved[key];
        control.value = prefs[key];
      }
      applyPref(key, prefs[key]);
      const onUpdate = () => {
        prefs[key] = toggle ? control.checked : (range ? clampArtOpacity(control.value) : control.value);
        prefs.artOpacityVersion = 253;
        applyPref(key, prefs[key]);
        try { localStorage.setItem(storageKey, JSON.stringify(prefs)); } catch (e) {}
      };
      control.addEventListener("change", onUpdate);
      if (range) control.addEventListener("input", onUpdate);
    }
  }

  function syncedEffectSettings(settings) {
    const { weatherAnimations, cardAnimations, abilityEffects, speed } = settings;
    return { weatherAnimations, cardAnimations, abilityEffects, speed };
  }

  function openLogDrawer() {
    if (QI) QI.hide(true);
    if (getCodex()) { getCodex().closeViewer(true); getCodex().closeCatalog(); }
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

  function switchRightDrawerTab(tabName) {
    const tab = tabName === "preview" ? "preview" : "log";
    const tabLog = $("tab-drawer-log");
    const tabPrev = $("tab-drawer-preview");
    const paneLog = $("drawer-pane-log");
    const panePrev = $("drawer-pane-preview");
    if (tabLog) {
      tabLog.classList.toggle("active", tab === "log");
      tabLog.setAttribute("aria-selected", tab === "log" ? "true" : "false");
    }
    if (tabPrev) {
      tabPrev.classList.toggle("active", tab === "preview");
      tabPrev.setAttribute("aria-selected", tab === "preview" ? "true" : "false");
    }
    if (paneLog) paneLog.classList.toggle("hidden", tab !== "log");
    if (panePrev) panePrev.classList.toggle("hidden", tab !== "preview");
  }

  function renderDrawerCardPreview(cardOrId, opts) {
    const box = $("drawer-card-preview");
    if (!box || !getCodex()) return;
    const o = opts || {};
    const def = typeof cardOrId === "number" ? DATA.getCardDef(cardOrId) : (cardOrId && cardOrId.cardId ? DATA.getCardDef(cardOrId.cardId) : cardOrId);
    if (!def) return;
    const item = getCodex().CardDataAdapter.fromGwentCard({
      card: typeof cardOrId === "object" && cardOrId.cardId ? cardOrId : null,
      def,
      side: o.side || null,
      rowKey: o.rowKey || null,
      state: state || null,
      preview: o.preview || null
    });
    if (!item) return;
    const bdHtml = item.breakdown && item.breakdown.steps && item.breakdown.steps.length
      ? `<div class="drawer-preview-desc"><strong>即時戰力解析</strong><br>${escapeHtml(item.breakdown.formulaText)}</div>`
      : "";
    const abHtml = item.abilities.length
      ? item.abilities.map(ab => `<div><strong>${escapeHtml(ab.nameZh)}</strong>：${escapeHtml(ab.descZh)}</div>`).join("")
      : `<div>${escapeHtml(item.fullAbilityText)}</div>`;
    box.innerHTML = `
      <div class="drawer-preview-art">
        <img ${cardImgAttrs(def, { size: "full", priority: "high", surface: "drawer-preview" })} alt="${escapeHtml(item.name)}" width="230" height="330">
      </div>
      <h4 class="drawer-preview-title">${escapeHtml(item.name)}</h4>
      <div class="drawer-preview-badges">
        ${item.isHero ? `<span class="drawer-preview-badge">英雄</span>` : ""}
        ${item.rowLabel ? `<span class="drawer-preview-badge">${escapeHtml(item.rowLabel)}</span>` : ""}
        ${item.baseStrength !== null ? `<span class="drawer-preview-badge">基礎戰力 ${item.baseStrength}</span>` : ""}
        ${item.currentStrength !== null && item.currentStrength !== item.baseStrength ? `<span class="drawer-preview-badge">目前戰力 ${item.currentStrength}</span>` : ""}
      </div>
      ${bdHtml}
      <div class="drawer-preview-desc">
        ${abHtml}
        ${item.note ? `<div style="margin-top:6px;opacity:0.9">${escapeHtml(item.note)}</div>` : ""}
      </div>
      <div class="drawer-preview-actions">
        <button type="button" class="btn-primary-md" id="btn-drawer-open-viewer">⛶ 大圖檢視</button>
      </div>
    `;
    const openBtn = $("btn-drawer-open-viewer");
    if (openBtn) {
      openBtn.addEventListener("click", () => {
        closeLogDrawer();
        getCodex().openViewer({ items: [item], startIndex: 0, title: item.name });
      });
    }
  }

  // ==================== SETUP PREFS & MODE-ISOLATED MATCH AUTO-SAVE ====================
  function loadSetupPrefs() {
    const fallback = {
      playMode: "standard",
      contentSet: "complete",
      playerFaction: "skellige",
      aiFaction: "random",
      difficulty: "normal",
      playerLeaderId: null,
      playerDeckId: null,
      soloDeckMode: "full_faction",
      soloLeaderVariant: true,
      soloFastMode: false
    };
    try {
      const raw = localStorage.getItem(SETUP_PREFS_KEY);
      if (!raw) return fallback;
      const p = JSON.parse(raw);
      const cs = DATA.CONTENT_SETS && DATA.CONTENT_SETS[p.contentSet] ? p.contentSet : "complete";
      const pm = DATA.PLAY_MODES && DATA.PLAY_MODES[p.playMode] ? p.playMode : "standard";
      return {
        playMode: pm,
        contentSet: cs,
        playerFaction: DATA.FACTIONS[p.playerFaction] ? p.playerFaction : "realms",
        aiFaction: p.aiFaction === "random" || DATA.FACTIONS[p.aiFaction] ? p.aiFaction : fallback.aiFaction,
        difficulty: ["easy", "normal", "hard"].includes(p.difficulty) ? p.difficulty : fallback.difficulty,
        playerLeaderId: p.playerLeaderId || null,
        playerDeckId: p.playerDeckId || null,
        soloDeckMode: p.soloDeckMode === "standard_deck" ? "standard_deck" : "full_faction",
        soloLeaderVariant: p.soloLeaderVariant !== false,
        soloFastMode: !!p.soloFastMode
      };
    } catch (e) {
      return fallback;
    }
  }

  function saveSetupPrefs() {
    try {
      localStorage.setItem(SETUP_PREFS_KEY, JSON.stringify({
        playMode: setupPlayMode,
        contentSet: setupContentSet,
        playerFaction: setupPlayerFaction,
        aiFaction: setupAiFaction,
        difficulty: setupDifficulty,
        playerLeaderId: setupPlayerLeaderId,
        playerDeckId: setupPlayerDeckId,
        soloDeckMode: setupSoloDeckMode,
        soloLeaderVariant: setupSoloLeaderVariant,
        soloFastMode: setupSoloFastMode
      }));
    } catch (e) {}
  }

  function readSaveSlots() {
    try {
      const raw = localStorage.getItem(SAVE_SLOTS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function writeSaveSlots(slots) {
    try {
      localStorage.setItem(SAVE_SLOTS_KEY, JSON.stringify(slots));
    } catch (e) {}
  }

  function migrateSavedMatchIfNeeded(parsed, rawJson) {
    if (!parsed || !parsed.state) return null;
    const s = parsed.state;
    const isLegacy = !parsed.schemaVersion || parsed.schemaVersion < 3 || !s.playMode;
    if (isLegacy) {
      try {
        if (rawJson && !localStorage.getItem(SAVED_MATCH_BACKUP_KEY)) {
          localStorage.setItem(SAVED_MATCH_BACKUP_KEY, rawJson);
        }
      } catch (e) {}
      try {
        s.schemaVersion = 3;
        s.rulesetVersion = s.rulesetVersion || DATA.RULESET_VERSION || "3.3.1-legendary";
        s.contentSet = s.contentSet || "complete";
        s.playMode = s.playMode || (s.solo ? "solo" : "standard");
        if (!s.weather) s.weather = { frost: null, fog: null, rain: null, storm: null };
        if (!("storm" in s.weather)) s.weather.storm = null;
        for (const side of ["player", "ai"]) {
          const p = s.players && s.players[side];
          if (!p) return null;
          if (!Array.isArray(p.pendingAvengers)) {
            const cnt = Number(p.pendingAvengers) || 0;
            p.pendingAvengers = [];
            for (let i = 0; i < cnt; i++) p.pendingAvengers.push({ targetCardId: 21, sourceNameZh: "乳牛" });
          }
          for (const rk of ["close", "ranged", "siege"]) {
            if (p.rows && p.rows[rk] && !("mardroemeCard" in p.rows[rk])) {
              p.rows[rk].mardroemeCard = null;
            }
          }
        }
        parsed.schemaVersion = 3;
        parsed.playMode = s.playMode;
        parsed.rulesetVersion = s.rulesetVersion;
        parsed.migratedFrom = parsed.version || 2;
      } catch (e) {
        return null;
      }
    }
    return parsed;
  }

  function saveMatchSnapshot() {
    if (!state) return;
    const modeKey = state.playMode || "standard";
    if (state.phase === "match_end") {
      clearSavedMatch(modeKey);
      return;
    }
    try {
      const copy = Object.assign({}, state, { _eventQueue: [] });
      const payload = {
        version: 4,
        schemaVersion: DATA.SCHEMA_VERSION || 3,
        playMode: modeKey,
        contentSet: state.contentSet || "complete",
        rulesetVersion: state.rulesetVersion || DATA.RULESET_VERSION || "3.3.1-legendary",
        savedAt: Date.now(),
        state: copy
      };
      const slots = readSaveSlots();
      slots[modeKey] = payload;
      writeSaveSlots(slots);
      // Mirror active match to legacy key for backward compatibility with older scripts/tests
      localStorage.setItem(SAVED_MATCH_KEY, JSON.stringify(payload));
    } catch (e) {}
  }

  function loadSavedMatch(forMode) {
    const modeKey = forMode || setupPlayMode || "standard";
    try {
      const slots = readSaveSlots();
      let candidate = slots[modeKey] || null;

      // Also check legacy key (supports v2/v3 migration and direct test seeding!)
      const legacyRaw = localStorage.getItem(SAVED_MATCH_KEY);
      if (legacyRaw) {
        const legacyParsed = migrateSavedMatchIfNeeded(JSON.parse(legacyRaw), legacyRaw);
        if (legacyParsed && legacyParsed.state && legacyParsed.state.phase !== "match_end") {
          const legacyMode = legacyParsed.playMode || legacyParsed.state.playMode || "standard";
          if (legacyMode === modeKey && (!candidate || (legacyParsed.savedAt || 0) >= (candidate.savedAt || 0))) {
            candidate = legacyParsed;
            slots[modeKey] = legacyParsed;
            writeSaveSlots(slots);
          }
        }
      }

      if (!candidate || !candidate.state || !candidate.state.players || !candidate.state.players.player || !candidate.state.players.ai) {
        return null;
      }
      if (candidate.state.phase === "match_end") return null;
      return migrateSavedMatchIfNeeded(candidate, null);
    } catch (e) {
      return null;
    }
  }

  function getOtherModeSavedSummaries(excludeMode) {
    const slots = readSaveSlots();
    const list = [];
    for (const mk of ["standard", "advanced", "solo"]) {
      if (mk === excludeMode) continue;
      const item = slots[mk];
      if (item && item.state && item.state.phase !== "match_end") {
        const mMeta = DATA.getPlayMode ? DATA.getPlayMode(mk) : { nameZh: mk };
        list.push(`${mMeta.nameZh}（第 ${item.state.round} 局）`);
      }
    }
    return list;
  }

  window.gwentSaveMatchBeforeUpdate = saveMatchSnapshot;

  function clearSavedMatch(forMode) {
    const modeKey = forMode || (state && state.playMode) || setupPlayMode || "standard";
    try {
      const slots = readSaveSlots();
      delete slots[modeKey];
      writeSaveSlots(slots);
      const legacyRaw = localStorage.getItem(SAVED_MATCH_KEY);
      if (legacyRaw) {
        const lp = JSON.parse(legacyRaw);
        const lm = (lp && (lp.playMode || (lp.state && lp.state.playMode))) || "standard";
        if (lm === modeKey) localStorage.removeItem(SAVED_MATCH_KEY);
      }
    } catch (e) {}
  }

  // ==================== FONT SCALE & FIREBASE SYNC ====================
  function normalizeFontScale(raw) {
    const s = String(raw || "1");
    if (s === "0.9") return "0.9";
    if (s === "1.15") return "1.15";
    if (s === "1.3" || s === "1.25") return "1.3";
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

  function updateCloudPanel(user, message) {
    const st = $("cloud-status");
    if (!st) return;
    st.textContent = message || (user
      ? `${user.email || user.displayName || "Google 帳號"}・已登入同步`
      : "尚未登入（本機自動保存設定與戰局）");
    const dot = $("cloud-status-dot");
    if (dot) dot.classList.toggle("is-authed", !!user);
    if ($("cloud-login-btn")) $("cloud-login-btn").classList.toggle("hidden", !!user);
    if ($("cloud-resync-btn")) $("cloud-resync-btn").classList.toggle("hidden", !user);
    if ($("cloud-logout-btn")) $("cloud-logout-btn").classList.toggle("hidden", !user);
    if (user && $("cloud-safari-fallback")) $("cloud-safari-fallback").classList.add("hidden");
  }

  window.gwentSyncPush = function () {
    if (firebaseApi && firebaseApi.push) firebaseApi.push();
  };

  function ensureFirebaseSync() {
    if (firebaseApi) return Promise.resolve(firebaseApi);
    if (firebaseInitPromise) return firebaseInitPromise;

    firebaseInitPromise = (async () => {
      const [appMod, authMod, fsMod] = await Promise.all([
        import("https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js"),
        import("https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js"),
        import("https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js")
      ]);

      const existing = appMod.getApps().find(a => a.name === "gwent");
      const app = existing || appMod.initializeApp(FIREBASE_CONFIG, "gwent");
      const auth = authMod.getAuth(app);
      const db = fsMod.getFirestore(app);
      let ref = null;
      let stopCloudListener = null;
      let cloudReady = false;

      const push = () => {
        if (!ref || !cloudReady) return Promise.resolve(false);
        return fsMod.setDoc(
          ref,
          {
            audio: AUDIO ? AUDIO.getSettings() : null,
            fx: FX ? syncedEffectSettings(FX.getSettings()) : null,
            setupPrefs: { contentSet: setupContentSet, playerFaction: setupPlayerFaction, aiFaction: setupAiFaction, difficulty: setupDifficulty },
            customDecks: window.GwentWorkshop ? window.GwentWorkshop.exportDecksForCloud() : null,
            updatedAt: fsMod.serverTimestamp()
          },
          { merge: true }
        ).then(() => true).catch(() => false);
      };

      authMod.onAuthStateChanged(auth, user => {
        stopCloudListener?.();
        stopCloudListener = null;
        cloudReady = false;
        ref = null;
        updateCloudPanel(user);
        if (!user) {
          try { localStorage.removeItem(AUTH_HINT_KEY); } catch (e) {}
          updateSyncButtonUI("idle", "Firebase 登入同步");
          return;
        }

        try { localStorage.setItem(AUTH_HINT_KEY, "1"); } catch (e) {}
        const account = user.email || user.displayName || "Google 帳號";
        const accountRef = fsMod.doc(db, "duelAccounts", user.uid, "state", "gwent-settings");
        ref = accountRef;
        updateSyncButtonUI("idle", "已登入，正在讀取雲端設定");
        stopCloudListener = fsMod.onSnapshot(
          accountRef,
          { includeMetadataChanges: true },
          snap => {
            if (ref !== accountRef) return;
            const d = snap.data();
            if (d?.audio && AUDIO) {
              AUDIO.updateSettings(d.audio);
              updateMuteButtonIcon();
            }
            if (d?.fx && FX) FX.updateSettings(syncedEffectSettings(d.fx));
            cloudReady = !snap.metadata?.fromCache;
            if (!cloudReady) {
              updateSyncButtonUI("idle", "已登入，等待雲端連線");
              updateCloudPanel(user, `${account}・已登入，等待雲端連線／使用本機設定`);
              return;
            }
            updateSyncButtonUI("synced", `Firebase 已登入：${account}`);
            updateCloudPanel(user, d ? `${account}・已連上雲端` : `${account}・已登入，可同步本機設定`);
          },
          err => {
            if (ref !== accountRef) return;
            cloudReady = false;
            updateSyncButtonUI("error", `Firebase 同步失敗：${err.code || "error"}`);
            updateCloudPanel(user, `${account}・已登入，雲端讀取失敗（${err.code || "error"}）`);
          }
        );
      });

      // Warm Firebase before enabling the OAuth click on browsers with strict popup activation.
      if (typeof auth.authStateReady === "function") await auth.authStateReady();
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

  function scheduleFirebaseWarmup() {
    let shouldReconnect = false;
    try { shouldReconnect = localStorage.getItem(AUTH_HINT_KEY) === "1"; } catch (e) {}
    if (!shouldReconnect && !isPwaStandalone()) return;
    const trigger = () => { ensureFirebaseSync().catch(() => {}); };
    window.addEventListener("load", () => {
      setTimeout(() => {
        if ("requestIdleCallback" in window) window.requestIdleCallback(trigger, { timeout: 2000 });
        else trigger();
      }, 1800);
    }, { once: true });
  }

  function cloudLoginError(error) {
    const code = error?.code;
    const message = {
      "auth/popup-blocked": "瀏覽器阻擋了 Google 登入視窗",
      "auth/popup-closed-by-user": "Google 登入視窗已關閉，登入尚未完成",
      "auth/operation-not-supported-in-this-environment": "目前的瀏覽器環境無法完成 Google 登入",
      "auth/web-storage-unsupported": "目前的瀏覽器環境無法使用登入所需的儲存空間",
      "auth/unauthorized-domain": "目前網址未獲 Firebase 授權",
      "auth/network-request-failed": "無法連線至 Google 登入服務",
      "gwent/popup-timeout": "Google 登入逾時，可能無法將結果帶回主畫面 App"
    }[code] || "Google 登入服務暫時無法使用";
    return code ? `${message}（${code}）` : message;
  }

  async function handleCloudClick() {
    if (cloudAction) return;
    cloudAction = true;
    const trigger = $("cloud-login-btn");
    trigger.disabled = true;
    let loginTimer;
    try {
      if (!firebaseApi) {
        updateCloudPanel(null, "Google 登入服務載入中…");
        await ensureFirebaseSync();
        if (!firebaseApi.auth.currentUser) {
          updateCloudPanel(null, "Google 登入已就緒，請再點一次開啟登入視窗。");
          return;
        }
      }
      if (firebaseApi.auth.currentUser) {
        const saved = await firebaseApi.push();
        showToast(saved ? "雲端設定已同步" : "雲端設定暫未寫入，請確認連線後重試");
        return;
      }

      saveMatchSnapshot();
      updateCloudPanel(null, "等待 Google 登入視窗完成…");
      // Keep the invocation in the original click stack. A second try after warmup
      // supplies a fresh gesture even when the SDK download took several seconds.
      const login = firebaseApi.signIn();
      const deadline = new Promise((_, reject) => {
        loginTimer = setTimeout(() => reject({ code: "gwent/popup-timeout" }), 90000);
      });
      await Promise.race([login, deadline]);
    } catch (error) {
      const message = cloudLoginError(error);
      updateCloudPanel(null, message);
      updateSyncButtonUI("error", message);
      $("cloud-safari-fallback").classList.toggle("hidden", !isPwaStandalone());
    } finally {
      clearTimeout(loginTimer);
      trigger.disabled = false;
      cloudAction = false;
    }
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
    document.querySelectorAll(".tb-game-only, .tool-game-only").forEach(el => el.classList.remove("hidden"));
    if ($("mobile-setup-cta")) $("mobile-setup-cta").classList.add("hidden");
    updateBgmMood();
    if (window.GwentImage && state && state.players) {
      const ids = [];
      for (const sKey of ["player", "ai"]) {
        const pl = state.players[sKey];
        if (!pl) continue;
        if (pl.leaderId != null) ids.push(pl.leaderId);
        (pl.hand || []).forEach(c => ids.push(c.cardId));
        (pl.deck || []).forEach(c => ids.push(c.cardId));
        (pl.grave || []).forEach(c => ids.push(c.cardId));
      }
      window.GwentImage.preloadDeck(ids, { size: "thumb" });
    }
  }

  function returnToSetup() {
    matchEpoch++;
    lastTurnSide = null;
    lastRowCardUids = {};
    recentBoardPlays.clear();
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
    document.querySelectorAll(".tb-game-only, .tool-game-only").forEach(el => el.classList.add("hidden"));
    $("setup-screen").classList.remove("hidden");
    if ($("mobile-setup-cta")) $("mobile-setup-cta").classList.remove("hidden");
    window.scrollTo(0, 0);
    renderSetupScreen();
    updateBgmMood();
  }

  // ==================== SETUP SCREEN (v3.0.1 Home & Deck Experience) ====================
  let mobileModeDrawerOpen = false;

  function computeDeckStats(deck) {
    let total = 0;
    let units = 0;
    let heroes = 0;
    let special = 0;
    let weather = 0;
    if (deck && Array.isArray(deck.entries)) {
      for (const [cid, count] of deck.entries) {
        const def = DATA.getCardDef(cid);
        if (!def) continue;
        const n = Number(count) || 0;
        total += n;
        if (def.type === "unit") {
          units += n;
          if (def.hero) heroes += n;
        } else if (def.type === "special") {
          special += n;
        } else if (def.type === "weather") {
          weather += n;
        }
      }
    }
    return { total, units, heroes, normalUnits: units - heroes, special, weather };
  }

  function getActiveSetupDeck(factionId = setupPlayerFaction, contentSetId = setupContentSet, playMode = setupPlayMode) {
    const deckMode = playMode === "advanced" ? "advanced" : "standard";
    if (window.GwentWorkshop) {
      const found = window.GwentWorkshop.getDeckById(setupPlayerDeckId, factionId, contentSetId, deckMode);
      if (found) return found;
    }
    const premade = DATA.getPremadeDeckForMode
      ? DATA.getPremadeDeckForMode(factionId, contentSetId, deckMode)
      : DATA.PREMADE_DECKS[factionId];
    return {
      id: premade.id || `premade_${factionId}`,
      nameZh: `${premade.nameZh || ((DATA.FACTIONS[factionId] && DATA.FACTIONS[factionId].nameZh) ? DATA.FACTIONS[factionId].nameZh + "預組牌組" : "預設牌組")}（預設）`,
      tipZh: premade.tipZh || "",
      faction: factionId,
      leaderId: premade.leaderId,
      entries: premade.entries.map(([cid, cnt]) => [cid, cnt]),
      isPremade: true,
      isAdvancedPremade: !!premade.isAdvancedPremade
    };
  }

  function renderSetupScreen() {
    const isSolo = setupPlayMode === "solo";
    const isAdv = setupPlayMode === "advanced";
    const activeModeMeta = DATA.getPlayMode ? DATA.getPlayMode(setupPlayMode) : { id: "standard", nameZh: "標準對決", descZh: "" };

    // 0a. Mode-Isolated Unfinished Match Resume Banner
    const saved = loadSavedMatch(setupPlayMode);
    const otherSaved = getOtherModeSavedSummaries(setupPlayMode);
    const resumeCard = $("resume-match-card");
    const mobResumeBtn = $("btn-mobile-resume-match");
    if (saved && saved.state) {
      const s = saved.state;
      const pf = DATA.FACTIONS[s.players.player.factionId];
      const af = DATA.FACTIONS[s.players.ai.factionId];
      const modeName = activeModeMeta.nameZh;
      const diffLabel = s.playMode === "solo"
        ? `單人挑戰${s.solo && s.solo.leaderVariant ? "・領袖變體" : ""}`
        : `${(DIFF_OPTIONS.find(d => d.id === s.difficulty) || DIFF_OPTIONS[1]).nameZh} AI`;
      if ($("resume-match-title")) $("resume-match-title").textContent = `偵測到尚未完成的【${modeName}】`;
      $("resume-match-summary").textContent =
        `${pf ? pf.nameZh : ""} vs ${af ? af.nameZh : ""}（${diffLabel}）｜第 ${s.round} 局・我方手牌 ${s.players.player.hand.length} 張` +
        (otherSaved.length ? `｜另有未完成：${otherSaved.join("、")}` : "");
      resumeCard.classList.remove("hidden");
      if (mobResumeBtn) mobResumeBtn.classList.remove("hidden");
    } else {
      resumeCard.classList.add("hidden");
      if (mobResumeBtn) mobResumeBtn.classList.add("hidden");
    }

    // 0b. Play Mode Bar (Separated from Card Pool!)
    const modeBar = $("play-mode-bar");
    if (modeBar && DATA.PLAY_MODES) {
      const MODE_ICONS = { standard: "⚔", advanced: "🛡", solo: "🎯" };
      modeBar.innerHTML = Object.values(DATA.PLAY_MODES).map(pm => `
        <button type="button" class="ce-mode-card ${setupPlayMode === pm.id ? "active" : ""}" data-play-mode="${pm.id}" role="radio" aria-checked="${setupPlayMode === pm.id ? "true" : "false"}">
          <div class="ce-mode-card-head">
            <strong>${MODE_ICONS[pm.id] || "⚔"} ${escapeHtml(pm.nameZh)}</strong>
            <span class="ce-mode-badge">${escapeHtml(pm.badgeZh)}</span>
          </div>
          <p>${escapeHtml(pm.descZh)}</p>
        </button>
      `).join("");
      modeBar.querySelectorAll("[data-play-mode]").forEach(btn => {
        btn.addEventListener("click", () => {
          if (AUDIO) AUDIO.playSfx("select");
          if (setupPlayMode !== btn.dataset.playMode) {
            setupPlayMode = btn.dataset.playMode;
            setupPlayerDeckId = null; // Auto-select appropriate premade deck for the mode!
            saveSetupPrefs();
            renderSetupScreen();
          }
        });
      });
    }
    if ($("play-mode-rule-hint")) {
      $("play-mode-rule-hint").textContent = isAdv
        ? "第二版 p.19：單位 ≥ 22｜特殊＋天氣 ≤ 5｜間諜 ≤ 2｜醫護 ≤ 2｜總戰力 ≤ 130"
        : isSolo
        ? "第二版 p.24–27：不同陣營｜對手自動翻牌｜支援領袖變體"
        : "標準構築：單位 ≥ 22｜特殊＋天氣 ≤ 10｜自由配置";
    }

    const activeCS = DATA.getContentSet ? DATA.getContentSet(setupContentSet) : { id: "complete", nameZh: "完全版卡池", shortZh: "完全版", factions: FACTION_ORDER };
    const allowedFactions = activeCS.factions || FACTION_ORDER;
    if (!allowedFactions.includes(setupPlayerFaction)) {
      setupPlayerFaction = allowedFactions[0];
      setupPlayerLeaderId = null;
      setupPlayerDeckId = null;
    }
    if (setupAiFaction !== "random" && !allowedFactions.includes(setupAiFaction)) {
      setupAiFaction = "random";
    }
    // Solo Challenge enforces distinct opponent faction!
    if (isSolo && (setupAiFaction === "random" || setupAiFaction === setupPlayerFaction || !allowedFactions.includes(setupAiFaction))) {
      const others = allowedFactions.filter(f => f !== setupPlayerFaction);
      setupAiFaction = others[0] || "nilfgaard";
    }

    // Card Pool Summary (Mobile) + Inline Bar (Desktop / Expanded Mobile)
    const summaryTextEl = $("content-set-summary-text");
    const summaryBtn = $("content-set-summary-btn");
    const modeSection = summaryBtn ? summaryBtn.closest(".setup-mode-section") : null;
    if (summaryTextEl) {
      summaryTextEl.textContent = `卡池：${activeCS.nameZh}・${allowedFactions.length} 陣營`;
    }
    if (modeSection) {
      modeSection.classList.toggle("is-expanded", mobileModeDrawerOpen);
    }
    if (summaryBtn) {
      summaryBtn.setAttribute("aria-expanded", mobileModeDrawerOpen ? "true" : "false");
    }

    const csBar = $("content-set-bar");
    if (csBar && DATA.CONTENT_SETS) {
      csBar.innerHTML = Object.values(DATA.CONTENT_SETS).map(cs => `
        <button type="button" class="ce-set-pill ${setupContentSet === cs.id ? "active" : ""}" data-content-set="${cs.id}" role="radio" aria-checked="${setupContentSet === cs.id ? "true" : "false"}">
          <strong>${escapeHtml(cs.nameZh)}</strong>
          <span>${escapeHtml(cs.shortZh)}・${cs.factions.length} 陣營</span>
        </button>
      `).join("");
      csBar.querySelectorAll("[data-content-set]").forEach(btn => {
        btn.addEventListener("click", () => {
          if (AUDIO) AUDIO.playSfx("select");
          setupContentSet = btn.dataset.contentSet;
          mobileModeDrawerOpen = false;
          const nextCS = DATA.getContentSet ? DATA.getContentSet(setupContentSet) : activeCS;
          if (!nextCS.factions.includes(setupPlayerFaction)) {
            setupPlayerFaction = nextCS.factions[0];
            setupPlayerLeaderId = null;
            setupPlayerDeckId = null;
          } else {
            const nextLeaders = DATA.getFactionLeaders ? DATA.getFactionLeaders(setupPlayerFaction, setupContentSet) : [];
            if (!nextLeaders.some(l => Number(l.id) === Number(setupPlayerLeaderId))) {
              setupPlayerLeaderId = null;
            }
          }
          saveSetupPrefs();
          renderSetupScreen();
        });
      });
    }

    // Full-Width Faction Cards (Emblem + Full Name + Short Perk ONLY)
    const grid = $("player-faction-grid");
    grid.dataset.factionCount = String(allowedFactions.length);
    grid.innerHTML = allowedFactions.map(fid => {
      const f = DATA.FACTIONS[fid];
      const isSel = setupPlayerFaction === fid;
      return `
        <button type="button" class="faction-card ${isSel ? "selected" : ""}" data-player-faction="${fid}" data-faction="${fid}" aria-pressed="${isSel ? "true" : "false"}">
          <div class="faction-card-top">
            <img src="${resolveAsset(f.shield)}" alt="${escapeHtml(f.nameZh)}" class="faction-card-shield" width="40" height="44" decoding="async">
            <div class="faction-card-titles">
              <div class="faction-card-zh">${escapeHtml(f.nameZh)}</div>
              <div class="faction-card-en">${escapeHtml(f.nameEn)}</div>
            </div>
          </div>
          <div class="faction-short-perk">
            <span class="faction-perk-badge">特性</span>
            <span class="faction-perk-short-text">${escapeHtml(f.perkTitleZh)}</span>
          </div>
        </button>
      `;
    }).join("");

    grid.querySelectorAll("[data-player-faction]").forEach(btn => {
      btn.addEventListener("click", () => {
        if (AUDIO) AUDIO.playSfx("select");
        if (QI) QI.hide(true);
        if (setupPlayerFaction !== btn.dataset.playerFaction) {
          setupPlayerFaction = btn.dataset.playerFaction;
          setupPlayerLeaderId = null;
          setupPlayerDeckId = null;
          saveSetupPrefs();
          renderSetupScreen();
        }
      });
    });

    // Resolve Active Deck & Leader BEFORE rendering detail panels
    const deckRuleMode = isAdv ? "advanced" : "standard";
    const facLeaders = DATA.getFactionLeaders ? DATA.getFactionLeaders(setupPlayerFaction, setupContentSet) : [];
    const availDecks = window.GwentWorkshop
      ? window.GwentWorkshop.getDecksForFaction(setupPlayerFaction, setupContentSet, deckRuleMode)
      : [getActiveSetupDeck(setupPlayerFaction, setupContentSet, deckRuleMode)];

    if (!setupPlayerDeckId || !availDecks.some(d => d.id === setupPlayerDeckId)) {
      setupPlayerDeckId = availDecks[0].id;
    }
    const activeDeck = availDecks.find(d => d.id === setupPlayerDeckId) || availDecks[0];

    if (!setupPlayerLeaderId || !facLeaders.some(l => Number(l.id) === Number(setupPlayerLeaderId))) {
      setupPlayerLeaderId = activeDeck && activeDeck.leaderId
        ? activeDeck.leaderId
        : (facLeaders[0] && facLeaders[0].id);
    }

    // 1. Selected Faction Full Trait Panel
    renderSelectedFactionDetail(setupPlayerFaction);

    // 2. Leader Selector Strip + Full Leader Ability Box
    const leaderStrip = $("player-leader-strip");
    if (leaderStrip) {
      leaderStrip.innerHTML = facLeaders.map(ld => {
        const isAct = Number(setupPlayerLeaderId) === Number(ld.id);
        return `
          <button type="button" class="ce-leader-chip ${isAct ? "active" : ""}" data-setup-leader="${ld.id}" role="radio" aria-checked="${isAct ? "true" : "false"}">
            <img ${cardImgAttrs(ld, { size: "thumb", priority: "eager", surface: "home-leader" })} alt="${escapeHtml(ld.nameZh)}" width="38" height="52">
            <div class="lc-meta">
              <span class="lc-name">${escapeHtml(ld.nameZh)}</span>
              <span class="lc-tag">${ld.isPassive ? "被動" : "主動"}・${escapeHtml(DATA.getExpansionLabelZh(ld.expansion))}</span>
            </div>
          </button>
        `;
      }).join("");
      leaderStrip.querySelectorAll("[data-setup-leader]").forEach(btn => {
        btn.addEventListener("click", () => {
          if (AUDIO) AUDIO.playSfx("select");
          setupPlayerLeaderId = Number(btn.dataset.setupLeader);
          saveSetupPrefs();
          renderSetupScreen();
        });
      });
    }
    renderSelectedLeaderDetail(setupPlayerLeaderId);

    // 3. Deck Selector + Live Mode-Aware Validation Stats + Advanced Tip / Solo Note
    const advTipEl = $("advanced-tip-banner");
    const soloNoteEl = $("solo-deck-note");
    const deckCtrlRow = $("setup-deck-controls");
    const soloFullDeckActive = isSolo && setupSoloDeckMode === "full_faction";

    if ($("setup-deck-heading")) {
      $("setup-deck-heading").textContent = isSolo
        ? (soloFullDeckActive ? "3. 玩家出戰牌庫（完整陣營牌庫）" : "3. 玩家自選牌組（標準組牌變體）")
        : (isAdv ? "3. 進階出戰牌組（第二版 p.19 檢核）" : "3. 出戰牌組");
    }

    if (advTipEl) {
      const advMeta = DATA.ADVANCED_PREMADE_DECKS && DATA.ADVANCED_PREMADE_DECKS[setupPlayerFaction];
      if (isAdv && advMeta && advMeta.tipZh) {
        advTipEl.textContent = `💡 進階戰術提示：${advMeta.tipZh}`;
        advTipEl.classList.remove("hidden");
      } else {
        advTipEl.classList.add("hidden");
      }
    }

    if (soloNoteEl) {
      if (isSolo) {
        soloNoteEl.textContent = soloFullDeckActive
          ? "🎯 官方預設：自動採用該陣營完整實體牌庫（含中立與晴空萬里，排除所有惡劣天氣與備用生成卡）。"
          : "🎯 標準組牌變體：使用下方自選牌組出戰，開戰時將依官方 Solo 規則自動移除惡劣天氣牌（保留晴空萬里）。";
        soloNoteEl.classList.remove("hidden");
      } else {
        soloNoteEl.classList.add("hidden");
      }
    }

    if (deckCtrlRow) {
      deckCtrlRow.classList.toggle("hidden", soloFullDeckActive);
    }

    const deckSel = $("player-deck-select");
    if (deckSel) {
      deckSel.innerHTML = availDecks.map(d => {
        const v = DATA.validateDeck(d, setupContentSet, deckRuleMode);
        return `<option value="${escapeHtml(d.id)}" ${d.id === setupPlayerDeckId ? "selected" : ""}>${escapeHtml(d.nameZh)}${v.valid ? "" : (isAdv ? "（不符進階限制）" : "（草稿・不可開戰）")}</option>`;
      }).join("");
      deckSel.onchange = () => {
        setupPlayerDeckId = deckSel.value;
        const chosen = window.GwentWorkshop
          ? window.GwentWorkshop.getDeckById(setupPlayerDeckId, setupPlayerFaction, setupContentSet, deckRuleMode)
          : null;
        if (chosen && chosen.leaderId) setupPlayerLeaderId = chosen.leaderId;
        saveSetupPrefs();
        renderSetupScreen();
      };
    }

    const deckStatsEl = $("selected-deck-stats");
    if (deckStatsEl) {
      if (soloFullDeckActive && getSolo()) {
        const soloPool = getSolo().buildFullFactionSoloDeck(setupPlayerFaction, setupContentSet, { excludeBadWeather: true });
        const stSolo = computeDeckStats(soloPool);
        deckStatsEl.innerHTML = `
          <span>完整牌庫 <strong>${stSolo.total}</strong> 張</span>
          <span class="ds-sep">·</span>
          <span>單位 <strong>${stSolo.units}</strong>（英雄 ${stSolo.heroes}）</span>
          <span class="ds-sep">·</span>
          <span>特殊 ${stSolo.special}・晴空 ${stSolo.weather}</span>
        `;
      } else if (activeDeck) {
        const validRes = DATA.validateDeck(Object.assign({}, activeDeck, { leaderId: setupPlayerLeaderId || activeDeck.leaderId }), setupContentSet, deckRuleMode);
        const s = validRes.stats;
        if (isAdv) {
          deckStatsEl.innerHTML = `
            <span>單位 <strong>${s.unitCount}</strong>/22+</span>
            <span class="ds-sep">·</span>
            <span>特殊＋天氣 <strong>${s.specialCount}</strong>/5</span>
            <span class="ds-sep">·</span>
            <span>間諜 <strong>${s.spyCount}</strong>/2</span>
            <span class="ds-sep">·</span>
            <span>醫護 <strong>${s.medicCount}</strong>/2</span>
            <span class="ds-sep">·</span>
            <span>總戰力 <strong>${s.totalStrength}</strong>/130</span>
            ${validRes.valid ? "" : `<span class="ds-invalid">⚠ ${escapeHtml(validRes.errors[0] || "未達進階條件")}</span>`}
          `;
        } else {
          const stats = computeDeckStats(activeDeck);
          deckStatsEl.innerHTML = `
            <span>共 <strong>${stats.total}</strong> 張</span>
            <span class="ds-sep">·</span>
            <span>單位 <strong>${stats.units}</strong>（含英雄 ${stats.heroes}）</span>
            <span class="ds-sep">·</span>
            <span>特殊 ${stats.special}</span>
            <span class="ds-sep">·</span>
            <span>天氣 ${stats.weather}</span>
            ${validRes.valid ? "" : `<span class="ds-invalid">⚠ 未達開戰條件</span>`}
          `;
        }
      }
    }

    // 4. Opponent Faction Pills (Solo enforces distinct faction!)
    if ($("ai-faction-heading")) {
      $("ai-faction-heading").textContent = isSolo ? "4. 單人對手陣營（須與我方不同）" : "4. AI 對手陣營";
    }
    const aiPills = $("ai-faction-pills");
    const aiChoices = (isSolo ? [] : [{ id: "random", nameZh: "隨機陣營", shield: null }]).concat(
      allowedFactions.map(fid => ({
        id: fid,
        nameZh: DATA.FACTIONS[fid].nameZh,
        shield: DATA.FACTIONS[fid].shield,
        disabled: isSolo && fid === setupPlayerFaction
      }))
    );
    aiPills.innerHTML = aiChoices.map(c => `
      <button type="button" class="choice-pill ${setupAiFaction === c.id ? "selected" : ""}" data-ai-faction="${c.id}" aria-pressed="${setupAiFaction === c.id ? "true" : "false"}" ${c.disabled ? "disabled style=\"opacity:0.38;cursor:not-allowed;\"" : ""}>
        ${c.shield ? `<img src="${resolveAsset(c.shield)}" alt="" width="18" height="20" decoding="async">` : "🎲"}
        <span>${escapeHtml(c.nameZh)}</span>
      </button>
    `).join("");

    aiPills.querySelectorAll("[data-ai-faction]").forEach(btn => {
      btn.addEventListener("click", () => {
        if (btn.disabled) return;
        if (AUDIO) AUDIO.playSfx("select");
        setupAiFaction = btn.dataset.aiFaction;
        saveSetupPrefs();
        renderSetupScreen();
      });
    });

    // 5. AI Difficulty (Duel) vs Solo Challenge Options (Solo)
    if ($("difficulty-section")) $("difficulty-section").classList.toggle("hidden", isSolo);
    if ($("solo-options-panel")) $("solo-options-panel").classList.toggle("hidden", !isSolo);

    if (isSolo) {
      if ($("btn-solo-deck-full")) $("btn-solo-deck-full").classList.toggle("selected", setupSoloDeckMode === "full_faction");
      if ($("btn-solo-deck-std")) $("btn-solo-deck-std").classList.toggle("selected", setupSoloDeckMode === "standard_deck");
      if ($("solo-leader-variant-toggle")) $("solo-leader-variant-toggle").checked = !!setupSoloLeaderVariant;
    }

    const diffGrid = $("difficulty-pills");
    diffGrid.innerHTML = DIFF_OPTIONS.map(d => `
      <button type="button" class="diff-card ${setupDifficulty === d.id ? "selected" : ""}" data-diff="${d.id}" aria-pressed="${setupDifficulty === d.id ? "true" : "false"}">
        <strong>${escapeHtml(d.nameZh)}</strong>
        <span>${escapeHtml(d.descZh)}</span>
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

    // Update Start CTA label by active play mode
    const ctaText = isSolo ? "開始官方單人挑戰" : (isAdv ? "開始進階對決" : "開始標準對決");
    if ($("btn-start-match")) $("btn-start-match").textContent = ctaText;
    if ($("btn-mobile-start-match")) $("btn-mobile-start-match").textContent = ctaText;
  }

  function renderSelectedFactionDetail(factionId) {
    const box = $("selected-faction-detail");
    if (!box) return;
    const f = DATA.FACTIONS[factionId];
    if (!f) return;
    box.innerHTML = `
      <div class="faction-detail-head">
        <img src="${resolveAsset(f.shield)}" alt="${escapeHtml(f.nameZh)}" class="faction-detail-shield" width="38" height="42" decoding="async">
        <div class="faction-detail-titles">
          <h3 class="faction-detail-name">${escapeHtml(f.nameZh)} <small>${escapeHtml(f.nameEn)}</small></h3>
          <span class="faction-detail-perk-tag">陣營特性・${escapeHtml(f.perkTitleZh)}</span>
        </div>
      </div>
      <p class="faction-detail-desc">${escapeHtml(f.perkDescZh)}</p>
      ${f.styleDescZh ? `<p class="faction-detail-style">戰術風格：${escapeHtml(f.styleDescZh)}</p>` : ""}
    `;
  }

  function renderSelectedLeaderDetail(leaderId) {
    const box = $("selected-leader-detail");
    if (!box) return;
    const ld = DATA.getCardDef(leaderId);
    if (!ld) {
      box.innerHTML = "";
      return;
    }
    const ab = ld.abilities && ld.abilities[0] ? DATA.ABILITIES[ld.abilities[0]] : null;
    const abilityDesc = (ab && ab.descZh) || ld.noteZh || "無特殊能力";
    const extraNote = ld.noteZh && ab && ab.descZh && ld.noteZh !== ab.descZh ? ld.noteZh : "";
    box.innerHTML = `
      <div class="leader-detail-inner">
        <button type="button" class="leader-detail-art-btn" id="btn-inspect-selected-leader" title="點擊檢視領袖大圖">
          <img ${cardImgAttrs(ld, { size: "thumb", priority: "eager", surface: "home-leader-detail" })} alt="${escapeHtml(ld.nameZh)}" width="56" height="78">
        </button>
        <div class="leader-detail-text">
          <div class="leader-detail-head">
            <strong class="leader-detail-name">${escapeHtml(ld.nameZh)}</strong>
            <span class="leader-detail-badge">${ld.isPassive ? "被動能力" : "主動能力（每場一次）"}</span>
            <span class="leader-detail-exp">${escapeHtml(DATA.getExpansionLabelZh(ld.expansion))}</span>
          </div>
          <p class="leader-detail-ability">${escapeHtml(abilityDesc)}</p>
          ${extraNote ? `<p class="leader-detail-note">${escapeHtml(extraNote)}</p>` : ""}
        </div>
      </div>
    `;
    const artBtn = $("btn-inspect-selected-leader");
    if (artBtn) {
      artBtn.addEventListener("click", () => {
        if (AUDIO) AUDIO.playSfx("select");
        openInspector([{ def: ld }], 0, "領袖卡牌詳情");
      });
    }
  }

  function openDeckPreview(factionId = setupPlayerFaction) {
    if (QI) QI.hide(true);
    if (AUDIO) AUDIO.playSfx("select");
    const Codex = getCodex();
    if (!Codex) return;

    const f = DATA.FACTIONS[factionId];
    const activeDeck = getActiveSetupDeck(factionId, setupContentSet);
    const activeLeaderId = setupPlayerLeaderId || activeDeck.leaderId || f.leaderId;
    const leaderDef = DATA.getCardDef(activeLeaderId) || DATA.getCardDef(f.leaderId);

    // Merge identical cards by cardId and compute accurate stats (Heroes are a subset of Units, never double-counted)
    const stats = computeDeckStats(activeDeck);
    const mergedMap = new Map();
    for (const [cid, count] of (activeDeck.entries || [])) {
      const def = DATA.getCardDef(cid);
      if (!def) continue;
      if (mergedMap.has(cid)) {
        mergedMap.get(cid).count += count;
      } else {
        mergedMap.set(cid, { def, count });
      }
    }

    const categoryRank = def => {
      if (def.type === "unit" && def.hero) return 1;
      if (def.type === "unit") return 2;
      if (def.type === "special") return 3;
      if (def.type === "weather") return 4;
      return 5;
    };
    const entries = Array.from(mergedMap.values()).sort((a, b) => {
      const ra = categoryRank(a.def);
      const rb = categoryRank(b.def);
      if (ra !== rb) return ra - rb;
      if ((b.def.strength || 0) !== (a.def.strength || 0)) return (b.def.strength || 0) - (a.def.strength || 0);
      return a.def.nameZh.localeCompare(b.def.nameZh, "zh-Hant");
    });

    const groupInfoFor = def => {
      if (def.type === "unit" && def.hero) {
        return { groupKey: "hero", groupTitle: "★ 英雄單位（計入單位牌）", groupMeta: `${stats.heroes} 張` };
      }
      if (def.type === "unit") {
        return { groupKey: "unit", groupTitle: "⚔ 一般單位", groupMeta: `${stats.normalUnits} 張` };
      }
      if (def.type === "special") {
        return { groupKey: "special", groupTitle: "✦ 特殊牌", groupMeta: `${stats.special} 張` };
      }
      return { groupKey: "weather", groupTitle: "⛈ 天氣牌", groupMeta: `${stats.weather} 張` };
    };

    const codexItems = [
      Codex.CardDataAdapter.fromGwentCard({
        def: leaderDef,
        instanceId: `deck_leader_${leaderDef.id}`,
        count: 1,
        groupKey: "leader",
        groupTitle: "👑 領袖牌",
        groupMeta: "1 位"
      })
    ].concat(
      entries.map(e => {
        const g = groupInfoFor(e.def);
        return Codex.CardDataAdapter.fromGwentCard({
          def: e.def,
          instanceId: `deck_card_${e.def.id}`,
          count: e.count,
          groupKey: g.groupKey,
          groupTitle: g.groupTitle,
          groupMeta: g.groupMeta
        });
      })
    );

    Codex.openCatalog({
      contextId: `deck_${factionId}_${activeDeck.id}_${leaderDef.id}`,
      title: activeDeck.nameZh.startsWith(f.nameZh) ? activeDeck.nameZh : `${f.nameZh}・${activeDeck.nameZh}`,
      subtitle: `領袖：${leaderDef.nameZh}｜牌組共 ${stats.total} 張（單位 ${stats.units}〔含英雄 ${stats.heroes}〕・特殊 ${stats.special}・天氣 ${stats.weather}）`,
      items: codexItems,
      allowClose: true,
      showControls: true,
      groupByRow: true,
      getCounterBadge: (_sel, shown) => `<span class="codex-counter-pill">牌組 ${stats.total} 張（${shown} 條目）</span>`
    });
  }

  // ==================== START & RESUME MATCH ====================
  function startNewMatch(pFac, aFacChoice, diff) {
    const E = getE();
    const Solo = getSolo();
    if (!E) {
      showToast("遊戲引擎尚未載入，請重新整理頁面");
      return;
    }
    const playMode = setupPlayMode || "standard";
    const isSolo = playMode === "solo";
    const isAdv = playMode === "advanced";

    if (isSolo && !Solo) {
      showToast("單人挑戰引擎尚未載入，請重新整理頁面");
      return;
    }

    matchEpoch++;
    lastTurnSide = null;
    lastRowCardUids = {};
    recentBoardPlays.clear();
    clearAiTimer();
    closeLogDrawer();
    if (QI) QI.hide(true);
    if (getCodex()) { getCodex().closeViewer(true); getCodex().closeCatalog(); }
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

    const cs = DATA.getContentSet ? DATA.getContentSet(setupContentSet) : { id: "complete", factions: FACTION_ORDER };
    const allowedFacs = cs.factions || FACTION_ORDER;
    let actualAiFac = aFacChoice;
    if (isSolo) {
      if (!allowedFacs.includes(actualAiFac) || actualAiFac === pFac) {
        const others = allowedFacs.filter(f => f !== pFac);
        actualAiFac = others[0] || "nilfgaard";
      }
    } else if (actualAiFac === "random" || !allowedFacs.includes(actualAiFac)) {
      actualAiFac = allowedFacs[Math.floor(Math.random() * allowedFacs.length)];
    }

    const deckRuleMode = isAdv ? "advanced" : "standard";
    let chosenDeck = null;
    if (!isSolo || setupSoloDeckMode === "standard_deck") {
      if (window.GwentWorkshop && setupPlayerDeckId) {
        chosenDeck = window.GwentWorkshop.getDeckById(setupPlayerDeckId, pFac, setupContentSet, deckRuleMode);
      } else {
        chosenDeck = getActiveSetupDeck(pFac, setupContentSet, deckRuleMode);
      }
      if (chosenDeck) {
        const check = DATA.validateDeck(
          Object.assign({}, chosenDeck, { leaderId: setupPlayerLeaderId || chosenDeck.leaderId }),
          setupContentSet,
          deckRuleMode
        );
        if (!check.valid) {
          showToast(`牌組不合法：${check.errors[0]}`);
          return;
        }
      }
    }

    if (isSolo) {
      state = Solo.createSoloMatch(pFac, actualAiFac, {
        contentSet: setupContentSet,
        soloDeckMode: setupSoloDeckMode,
        playerDeck: setupSoloDeckMode === "standard_deck" ? chosenDeck : null,
        playerLeaderId: setupPlayerLeaderId || (chosenDeck && chosenDeck.leaderId),
        leaderVariant: setupSoloLeaderVariant,
        fastSettlement: setupSoloFastMode
      });
    } else {
      const aiLeaders = DATA.getFactionLeaders ? DATA.getFactionLeaders(actualAiFac, setupContentSet) : [];
      const aiLeaderId = aiLeaders.length > 0 ? aiLeaders[Math.floor(Math.random() * aiLeaders.length)].id : null;

      state = E.createMatch(pFac, actualAiFac, diff, {
        contentSet: setupContentSet,
        playMode,
        playerDeck: chosenDeck,
        playerLeaderId: setupPlayerLeaderId || (chosenDeck && chosenDeck.leaderId),
        aiLeaderId
      });
    }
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
    const saved = loadSavedMatch(setupPlayMode);
    if (!E || !saved || !saved.state) {
      showToast("找不到可繼續的存檔");
      renderSetupScreen();
      return;
    }

    matchEpoch++;
    lastTurnSide = null;
    lastRowCardUids = {};
    recentBoardPlays.clear();
    clearAiTimer();
    closeLogDrawer();
    if (QI) QI.hide(true);
    if (getCodex()) { getCodex().closeViewer(true); getCodex().closeCatalog(); }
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
    if (state.playMode === "solo" && state.solo) {
      setupSoloFastMode = !!state.solo.fastSettlement;
    }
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

  // ==================== MULLIGAN (SHARED CARD CODEX + SELECTION CONTROLLER) ====================
  function buildMulliganCodexItems() {
    const Codex = getCodex();
    if (!state || !Codex) return [];
    return state.players.player.hand.map(card =>
      Codex.CardDataAdapter.fromGwentCard({
        card,
        instanceId: card.uid,
        isNew: lastMulliganNewUids.includes(card.uid)
      })
    );
  }

  function buildMulliganCodexConfig() {
    const maxPick = state ? state.mulliganLeft : 0;
    const deckCount = state ? state.players.player.deck.length : 0;
    return {
      contextId: "mulligan",
      title: "開局換牌（Mulligan）",
      subtitle: "點擊卡牌檢視大圖與完整能力；點擊右側核取方塊勾選欲棄換卡牌。",
      items: buildMulliganCodexItems(),
      selection: mulliganSelectionCtrl,
      allowClose: false,
      showControls: true,
      isBusy: isMulliganSwapping,
      getCounterBadge: sel => {
        const picked = sel ? sel.count() : 0;
        const left = state ? state.mulliganLeft : 0;
        if (left <= 0) {
          return `<span class="codex-counter-pill is-warning">已選 0 張｜剩餘可換 0 張</span>`;
        }
        return `<span class="codex-counter-pill">已選 ${picked} 張｜剩餘可換 ${left} 張</span>`;
      },
      getFooterButtons: sel => {
        const picked = sel ? sel.count() : 0;
        const left = state ? state.mulliganLeft : 0;
        const canSwap = !isMulliganSwapping && left > 0 && picked > 0 && deckCount > 0;
        return [
          {
            label: left <= 0
              ? "確認換取已選卡牌（已達換牌上限）"
              : `確認換取已選卡牌（${picked} 張）`,
            variant: canSwap ? "danger" : "",
            disabled: !canSwap,
            onClick: s => {
              const ids = s ? s.getSelectedIds() : [];
              performBatchMulliganSwap(ids);
            }
          },
          {
            label: "完成換牌・開始對決",
            variant: (left === 0 || picked === 0) ? "primary" : "",
            disabled: isMulliganSwapping,
            onClick: () => finishMulliganAndProceed()
          }
        ];
      }
    };
  }

  function openMulliganModal() {
    const Codex = getCodex();
    $("mulligan-modal").classList.add("hidden");
    if (!state || state.phase !== "mulligan") {
      if (Codex && Codex.isCatalogOpen() && Codex.getCatalogState().config?.contextId === "mulligan") {
        Codex.closeCatalog();
      }
      return;
    }

    const hand = state.players.player.hand;
    if (!mulliganSelectionCtrl) {
      mulliganSelectionCtrl = new Codex.SelectionController({
        mode: "multi",
        maxSelect: state.mulliganLeft,
        onLimitReached: limit => {
          showToast(limit > 0
            ? `最多可勾選 ${limit} 張，取消已選卡牌後即可重選`
            : "本局換牌次數已用完");
        }
      });
    }
    mulliganSelectionCtrl.setMaxSelect(state.mulliganLeft);
    mulliganSelectionCtrl.pruneToValidIds(hand.map(c => c.uid));

    Codex.openCatalog(buildMulliganCodexConfig());
  }

  function renderMulliganGrid() {
    const Codex = getCodex();
    if (!state || state.phase !== "mulligan" || !Codex) return;
    if (mulliganSelectionCtrl) {
      mulliganSelectionCtrl.setMaxSelect(state.mulliganLeft);
      mulliganSelectionCtrl.pruneToValidIds(state.players.player.hand.map(c => c.uid));
    }
    Codex.updateCatalog({
      items: buildMulliganCodexItems(),
      config: buildMulliganCodexConfig(),
      selection: mulliganSelectionCtrl
    });
  }

  function updateMulliganSelectionUI() {
    renderMulliganGrid();
  }

  // Batch Mulligan Swap: strictly respects remaining state.mulliganLeft!
  function performBatchMulliganSwap(uidsToSwap) {
    const E = getE();
    const Codex = getCodex();
    const rawTargets = (uidsToSwap && uidsToSwap.length)
      ? uidsToSwap.slice()
      : (mulliganSelectionCtrl ? mulliganSelectionCtrl.getSelectedIds() : []);
    if (!state || state.phase !== "mulligan" || state.mulliganLeft <= 0 || rawTargets.length === 0 || isMulliganSwapping) return;

    const allowedTargets = rawTargets.slice(0, state.mulliganLeft);
    isMulliganSwapping = true;
    if (QI) QI.hide(true);
    if (Codex && Codex.isViewerOpen()) Codex.closeViewer(true);
    renderMulliganGrid();

    const drawnUids = [];
    for (const uid of allowedTargets) {
      if (state.mulliganLeft <= 0 || state.players.player.deck.length <= 0) break;
      const drawn = E.mulliganSwap(state, "player", uid);
      E.drainEvents(state);
      if (drawn) drawnUids.push(drawn.uid);
    }

    if (mulliganSelectionCtrl) {
      mulliganSelectionCtrl.clear();
      mulliganSelectionCtrl.setMaxSelect(state.mulliganLeft);
    }
    mulliganPickedUids = [];
    lastMulliganNewUids = drawnUids;
    isMulliganSwapping = false;

    if (drawnUids.length > 0) {
      saveMatchSnapshot();
      if (AUDIO) AUDIO.playSfx("draw");
      showToast(`已換取 ${drawnUids.length} 張新牌（剩餘可換 ${state.mulliganLeft} 張）`);
    }

    renderBoard();
    if (state && state.phase === "mulligan") {
      renderMulliganGrid();
    }
  }

  function performMulliganSwapByUid(uid) {
    if (uid) performBatchMulliganSwap([uid]);
  }

  function finishMulliganAndProceed() {
    const E = getE();
    const AI = getAI();
    const Codex = getCodex();
    if (!state || state.phase !== "mulligan" || isMulliganSwapping) return;
    if (QI) QI.hide(true);
    mulliganSelectedUid = null;
    mulliganPickedUids = [];
    lastMulliganNewUids = [];
    if (mulliganSelectionCtrl) mulliganSelectionCtrl.clear();
    $("mulligan-modal").classList.add("hidden");
    if (Codex) {
      Codex.closeViewer(true);
      Codex.closeCatalog();
    }
    if (state.playMode === "solo" && getSolo()) {
      getSolo().finishSoloMulligan(state);
    } else {
      E.finishMulligan(state, AI.performMulligan);
    }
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

    if (state.pendingAction && state.pendingAction.type === "harald_row" && state.pendingAction.side === "player") {
      const validRows = (state.pendingAction.validRows || E.getValidMardroemeRows(state, "player")).map(rk => ({
        side: "player",
        rowKey: rk
      }));
      const rowBadges = {};
      for (const vr of validRows) {
        rowBadges[`player:${vr.rowKey}`] = { text: "部署蘑菇", cls: "is-pos" };
      }
      return {
        mode: "harald_row",
        isLocked: true,
        card: null,
        def: DATA.getCardDef(526),
        canPlayNow: true,
        validRows,
        validUnits: new Set(),
        scorchTargets: new Set(),
        rowBadges,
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
        } else if (preview?.rowPreviews) {
          const label = preview.needsChoice === "mardroeme" ? "蘑菇" : "號角";
          for (const [rk, rowPreview] of Object.entries(preview.rowPreviews)) {
            validRows.push({ side: "player", rowKey: rk });
            const d = rowPreview.myDelta;
            rowBadges[`player:${rk}`] = { text: `${label} ${formatSigned(d)}`, cls: d > 0 ? "is-pos" : "is-neutral" };
          }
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
    const choosingMardroeme = showDeployCue && ctx.preview?.needsChoice === "mardroeme";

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
        statusPill.textContent = choosingMardroeme
          ? "點擊戰列的「部署蘑菇」按鈕"
          : "出牌模式：點擊發光戰列空白處即可出牌（點擊場上既有卡僅檢視）";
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
          const h = document.createElement(choosingMardroeme ? "button" : "span");
          h.className = "row-deploy-hint";
          if (choosingMardroeme) {
            h.type = "button";
            h.textContent = "部署蘑菇";
            h.setAttribute("aria-label", `在${DATA.ROWS[rk].nameZh}部署蘑菇`);
          } else {
            h.textContent = ctx.preview?.needsChoice === "horn" ? "點擊此列吹響號角" : "點擊此列部署";
          }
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
          btn.setAttribute("aria-label", isTargetUnit ? `合法誘餌目標，${btn.title}` : btn.title);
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
      ? `<img ${cardImgAttrs(topDef, { size: "thumb", priority: "eager", surface: "graveyard-pile" })} alt="${escapeHtml(topDef.nameZh)}" width="120" height="172"><span class="pile-count-badge" id="${countId}">${graveArr.length}</span>`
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
    const mushroom = ctx?.preview?.needsChoice === "mardroeme";
    const targetTitle = d.abilities.includes("decoy")
      ? "誘餌：選擇我方場上單位"
      : d.row === "agile" ? `敏捷：${d.nameZh}` : mushroom ? "特殊蘑菇：選擇戰列" : "指揮官號角：選擇戰列";
    const targetSub = d.abilities.includes("decoy")
      ? "點擊發光的非英雄單位回收至手牌"
      : d.row === "agile" ? "點擊發光的近戰或遠程列部署" : mushroom ? "點擊我方戰列的「部署蘑菇」" : "點擊發光的我方戰列吹響號角";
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
          const needsTarget = def.row === "agile" || def.abilities.includes("decoy") || (def.type === "special" && (def.abilities.includes("horn") || def.abilities.includes("mardroeme")));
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
    const isSolo = state.playMode === "solo" && !!state.solo;
    const isAdv = state.playMode === "advanced";
    const diffMeta = DIFF_OPTIONS.find(d => d.id === state.difficulty);
    const diffZh = isSolo
      ? `單人牌庫${state.solo.leaderVariant ? "・領袖變體" : ""}`
      : `${isAdv ? "進階・" : ""}${diffMeta ? diffMeta.nameZh : "普通"} AI`;

    if (selectedHandUid && !p.hand.some(c => c.uid === selectedHandUid)) selectedHandUid = null;
    if (hoveredHandUid && !p.hand.some(c => c.uid === hoveredHandUid)) hoveredHandUid = null;

    const ctx = getActivePreviewContext();

    // --- Official Solo Challenge Status Strip ---
    const soloStrip = $("solo-hud-strip");
    if (soloStrip) {
      soloStrip.classList.toggle("hidden", !isSolo);
      if (isSolo) {
        const solo = state.solo;
        if ($("solo-phase-badge")) $("solo-phase-badge").textContent = solo.phaseLabel || "官方單人挑戰";
        const lastBtn = $("solo-last-flip-btn");
        if (lastBtn) {
          if (solo.lastFlippedCard && solo.lastFlippedCard.cardId != null) {
            lastBtn.classList.remove("hidden");
            $("solo-last-flip-name").textContent = solo.lastFlippedCard.nameZh || (DATA.getCardDef(solo.lastFlippedCard.cardId)?.nameZh || "卡牌");
            lastBtn.dataset.cardId = String(solo.lastFlippedCard.cardId);
          } else {
            lastBtn.classList.add("hidden");
          }
        }
        const decoyBadge = $("solo-hidden-decoy-badge");
        if (decoyBadge) {
          const hCnt = (solo.hiddenDecoyCards || []).length;
          decoyBadge.classList.toggle("hidden", hCnt === 0);
          decoyBadge.textContent = `🎭 覆蓋藏牌 ×${hCnt}`;
        }
        const pileBadge = $("solo-leader-pile-badge");
        if (pileBadge) {
          if (solo.leaderVariant) {
            pileBadge.classList.remove("hidden");
            pileBadge.textContent = `👑 覆蓋領袖 ×${(solo.opponentLeaderDeck || []).length}`;
          } else {
            pileBadge.classList.add("hidden");
          }
        }
        if ($("solo-next-hint")) {
          $("solo-next-hint").textContent = solo.nextActionHint || "";
        }
        const speedBtn = $("btn-solo-speed");
        if (speedBtn) {
          const fast = !!setupSoloFastMode;
          speedBtn.classList.toggle("is-fast", fast);
          speedBtn.textContent = fast ? "⚡ 快速結算" : "⏱ 一般速度";
        }
      }
    }

    // --- Mobile HUD ---
    setImgSrc($("ai-shield"), aFac.shield, { surface: "hud-shield", faction: a.faction, name: aFac.nameZh });
    $("ai-faction-name").textContent = aFac.nameZh;
    $("ai-diff-tag").textContent = diffZh;
    $("ai-hand-count").textContent = isSolo ? a.deck.length : a.hand.length;
    $("ai-deck-count").textContent = a.deck.length;
    $("ai-grave-count").textContent = a.grave.length;
    $("ai-total-score").textContent = aTotal;
    $("ai-total-score").classList.toggle("leading", aTotal > pTotal);
    const turnUI = getTurnUIState();
    $("ai-passed-badge").classList.toggle("hidden", !a.passed);
    $("ai-hud").classList.toggle("active-turn", turnUI.isPlaying && !turnUI.isAnimating && state.activeSide === "ai");
    renderGems($("ai-gems"), a.gems);

    // Mask unrevealed Solo opponent leader behind faction cardback (zero spoiler!)
    const soloLeaderRevealed = isSolo && state.solo.revealedLeaderThisRound != null;
    const aLeaderDef = DATA.getCardDef(a.leaderId);
    const aiLeaderRawPath = isSolo && !soloLeaderRevealed
      ? aFac.cardBack
      : DATA.getCardThumb(aLeaderDef);
    const aiLeaderTagText = isSolo
      ? (soloLeaderRevealed ? "已翻開" : (state.solo.leaderVariant ? `牌堆×${(state.solo.opponentLeaderDeck || []).length}` : "單人"))
      : (a.leaderUsed ? "已用" : "領袖");
    setImgSrc($("ai-leader-img"), aiLeaderRawPath, {
      surface: "hud-ai-leader",
      cardId: aLeaderDef ? aLeaderDef.id : null,
      faction: a.faction,
      name: aLeaderDef ? aLeaderDef.nameZh : aFac.nameZh
    });
    $("btn-ai-leader").classList.toggle("used", isSolo ? !soloLeaderRevealed : a.leaderUsed);
    $("ai-leader-tag").textContent = aiLeaderTagText;

    setImgSrc($("player-shield"), pFac.shield, { surface: "hud-shield", faction: p.faction, name: pFac.nameZh });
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

    setImgSrc($("player-leader-img"), DATA.getCardThumb(pLeaderDef), {
      surface: "hud-player-leader",
      cardId: pLeaderDef ? pLeaderDef.id : null,
      faction: p.faction,
      name: pLeaderDef ? pLeaderDef.nameZh : pFac.nameZh
    });
    $("btn-player-leader").classList.toggle("used", p.leaderUsed);
    $("btn-player-leader").classList.toggle("ready-glow", leaderReadyNow);
    $("player-leader-tag").textContent = p.leaderUsed ? "已用" : (leaderReadyNow ? "可發動" : "領袖");

    // --- Desktop Left Column (~12%) ---
    setImgSrc($("desktop-ai-shield"), aFac.shield, { surface: "desktop-shield", faction: a.faction, name: aFac.nameZh });
    $("desktop-ai-faction").textContent = aFac.nameZh;
    $("desktop-ai-diff").textContent = diffZh;
    $("desktop-ai-passed").classList.toggle("hidden", !a.passed);
    $("desktop-ai-panel").classList.toggle("active-turn", state.phase === "playing" && state.activeSide === "ai");
    renderGems($("desktop-ai-gems"), a.gems);
    $("desktop-ai-score").textContent = aTotal;
    $("desktop-ai-score").classList.toggle("leading", aTotal > pTotal);
    setImgSrc($("desktop-ai-leader-img"), aiLeaderRawPath, {
      surface: "desktop-ai-leader",
      cardId: aLeaderDef ? aLeaderDef.id : null,
      faction: a.faction,
      name: aLeaderDef ? aLeaderDef.nameZh : aFac.nameZh
    });
    $("desktop-btn-ai-leader").classList.toggle("used", isSolo ? !soloLeaderRevealed : a.leaderUsed);
    $("desktop-ai-leader-tag").textContent = aiLeaderTagText;
    $("desktop-ai-hand").textContent = isSolo ? a.deck.length : a.hand.length;

    $("desktop-left-round").textContent = `第 ${state.round} 局`;
    const diffVal = pTotal - aTotal;
    $("desktop-left-diff-pill").textContent =
      diffVal > 0 ? `領先 +${diffVal}` : diffVal < 0 ? `落後 ${diffVal}` : "戰力平手";
    $("desktop-left-diff-pill").style.color = diffVal > 0 ? "#9ED1A6" : diffVal < 0 ? "#E8968E" : "#E4D4AF";

    setImgSrc($("desktop-player-shield"), pFac.shield, { surface: "desktop-shield", faction: p.faction, name: pFac.nameZh });
    $("desktop-player-faction").textContent = pFac.nameZh;
    $("desktop-player-perk-mini").textContent = pFac.perkTitleZh;
    $("desktop-player-passed").classList.toggle("hidden", !p.passed);
    $("desktop-player-panel").classList.toggle("active-turn", state.phase === "playing" && state.activeSide === "player");
    renderGems($("desktop-player-gems"), p.gems);
    $("desktop-player-score").textContent = pTotal;
    $("desktop-player-score").classList.toggle("leading", pTotal > aTotal);
    setImgSrc($("desktop-player-leader-img"), DATA.getCardThumb(pLeaderDef), {
      surface: "desktop-player-leader",
      cardId: pLeaderDef ? pLeaderDef.id : null,
      faction: p.faction,
      name: pLeaderDef ? pLeaderDef.nameZh : pFac.nameZh
    });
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
    setImgSrc($("right-ai-deck-img"), aFac.cardBack, { surface: "deck-back", faction: a.faction, name: aFac.nameZh });
    $("desktop-ai-deck").textContent = a.deck.length;
    renderGravePileVisual("right-ai-grave-visual", "desktop-ai-grave", a.grave);

    setImgSrc($("right-player-deck-img"), pFac.cardBack, { surface: "deck-back", faction: p.faction, name: pFac.nameZh });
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
    if (state.weather.storm) active.push({ key: "storm", label: "史凱利傑風暴", icon: "assets/icons/card_weather_rain.webp", card: state.weather.storm });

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
            <img ${cardImgAttrs(wDef, { size: "thumb", priority: "eager", surface: "weather-slot" })} alt="${escapeHtml(wDef.nameZh)}" width="120" height="172">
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

  const abilityShortLabels = {
    spy: "間諜", medic: "醫護", muster: "集結", bond: "連結",
    morale: "士氣", hero: "英雄", agile: "敏捷", decoy: "誘餌",
    unit_horn: "號角", horn: "號角", avenger: "復仇", berserker: "狂戰", mardroeme: "蘑菇",
    scorch: "灼燒", scorch_c: "灼燒", scorch_r: "灼燒", scorch_s: "灼燒",
    frost: "天氣", fog: "天氣", rain: "天氣", clear: "天氣"
  };

  function renderBoardAbility(ability, shortLabel = abilityShortLabels[ability.id] || ability.nameZh) {
    return `<span class="board-ability" title="${escapeHtml(ability.nameZh)}"><img src="${resolveAsset(ability.icon)}" alt="" width="14" height="14" decoding="async"><span>${escapeHtml(shortLabel)}</span></span>`;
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
        if (hornCardDef || hornActive) {
          hornEl.innerHTML = renderBoardAbility(DATA.ABILITIES.horn);
          if (hornCardDef && isDesktop()) {
            hornEl.innerHTML += `<img class="horn-card-art" ${cardImgAttrs(hornCardDef, { size: "thumb", priority: "eager", surface: "horn-slot" })} alt="${escapeHtml(hornCardDef.nameZh || "指揮官號角")}" width="120" height="172">`;
          }
        } else {
          hornEl.innerHTML = "";
        }

        const ov = $(`weather-ov-${side}-${rk}`);
        ov.className = "row-weather-overlay";
        const rowContainer = document.querySelector(`.battle-row[data-side="${side}"][data-row="${rk}"]`);
        rowContainer.classList.remove("is-fogged");
        rowContainer.classList.toggle("has-units", row.cards.length > 0);
        const weatherKey = { close: "frost", ranged: "fog", siege: "rain" }[rk];
        const weathered = E.isRowWeathered(state, rk);
        rowContainer.classList.toggle("is-weathered", weathered);
        rowContainer.querySelector(".board-weather-status")?.remove();
        if (weathered) {
          rowContainer.querySelector(".row-sidebar").insertAdjacentHTML("beforeend",
            `<span class="board-weather-status">${renderBoardAbility(DATA.ABILITIES[weatherKey], { frost: "冰霜", fog: "濃霧", rain: "暴雨" }[weatherKey])}</span>`);
        }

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

        const groups = new Map();
        const entries = row.cards.map(card => {
          const def = DATA.getCardDef(card.cardId);
          const strength = E.getCardStrengthBreakdown(state, side, rk, card);
          const bond = !card.isDecoy && !def.hero && def.abilities.includes("bond") && def.bondGroup;
          const key = bond ? `bond:${def.bondGroup}` : `card:${def.deck}:${def.nameEn}`;
          if (!groups.has(key)) groups.set(key, { count: 0, total: 0, tone: groups.size % 4 });
          const group = groups.get(key);
          group.count++;
          group.total += strength.effective;
          return { card, def, strength, bond, group };
        });

        lane.innerHTML = entries.map(({ card, def, strength, bond, group }, idx) => {
          const { effective, tone, steps } = strength;
          const delta = effective - strength.base;
          const pillClass = { gold: "hero", buff: "buffed", debuff: "debuffed" }[tone] || "";
          const direction = delta > 0 ? "↑" : delta < 0 ? "↓" : "";
          const abs = card.isDecoy ? [DATA.ABILITIES.decoy] : DATA.getAbilityListForCard(def);
          const primary = abs.find(ab => ab.id !== "hero" && ab.id !== "agile") || abs[0];
          const seenIcons = new Set();
          const labels = [...new Set([primary, ...abs].filter(Boolean))]
            .filter(ab => ab.id !== "hero" || ab === primary)
            .filter(ab => {
              const dedupeKey = `${ab.icon || ""}|${abilityShortLabels[ab.id] || ab.nameZh}`;
              if (seenIcons.has(dedupeKey)) return false;
              seenIcons.add(dedupeKey);
              return true;
            });
          // Avoid duplicate hero icon on pure hero cards (bottom pill already shows hero icon);
          // keep corner hero emblem when hero also carries another special ability (e.g. Medic/Spy/Muster).
          const heroMark = def.hero && primary !== DATA.ABILITIES.hero
            ? `<img class="board-hero-mark" src="${resolveAsset(DATA.ABILITIES.hero.icon)}" alt="英雄" width="13" height="13">` : "";
          const buffs = steps.some(step => step.tone === "buff");
          const debuffs = steps.some(step => step.tone === "debuff");
          const mixed = buffs && debuffs;
          const groupLabel = `${bond ? "連結" : "同卡"} ×${group.count}・合計 ${group.total}`;
          const status = steps.filter(step => step.key !== "base").map(step => step.label).join("、");
          const accessibleName = [def.nameZh, `目前戰力 ${effective}`,
            delta ? `較基礎${delta > 0 ? "增加" : "減少"} ${Math.abs(delta)}` : "",
            abs.map(ab => ab.nameZh).join("、"), status,
            group.count > 1 ? groupLabel : ""].filter(Boolean).join("，");
          const recentAt = recentBoardPlays.get(card.uid);
          const recent = recentAt == null ? Infinity : performance.now() - recentAt;

          return `
            <button type="button" class="board-card ${def.hero ? "is-hero" : ""} ${card.isDecoy ? "is-decoy" : ""} ${recent < 1500 ? "is-recent-play" : ""}"
              ${recent < 1500 ? `style="--recent-delay: -${Math.round(recent)}ms"` : ""}
              ${group.count > 1 ? `data-unit-group="${group.tone}"` : ""}
              data-board-side="${side}"
              data-board-row="${rk}"
              data-board-uid="${card.uid}"
              data-board-idx="${idx}"
              aria-label="${escapeHtml(accessibleName)}"
              title="${escapeHtml(accessibleName)}">
              <img class="board-card-img" ${cardImgAttrs(def, { size: "thumb", priority: "high", surface: "battlefield" })} alt="" width="180" height="259">
              <span class="card-str-pill ${pillClass}"><span>${effective}</span>${direction ? `<small>${direction}${Math.abs(delta)}</small>` : ""}${mixed ? '<small class="board-mixed">↑↓</small>' : ""}</span>
              ${heroMark}
              ${labels.length ? `<span class="board-abilities">${labels.map(ab => renderBoardAbility(ab)).join("")}</span>` : ""}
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
            const rowGroups = new Map();
            const rowEntries = rowCards.map(c => {
              const d = DATA.getCardDef(c.cardId);
              const eVal = E.getCardEffectiveStrength(state, bSide, bRow, c);
              const isBond = !c.isDecoy && !d.hero && d.abilities.includes("bond") && d.bondGroup;
              const gKey = isBond ? `bond:${d.bondGroup}` : `card:${d.deck}:${d.nameEn}`;
              if (!rowGroups.has(gKey)) rowGroups.set(gKey, { count: 0, total: 0, isBond });
              const g = rowGroups.get(gKey);
              g.count++;
              g.total += c.isDecoy ? 0 : eVal;
              return { c, d, eVal, g };
            });
            const groupItems = rowEntries.map(({ c, d, eVal, g }) => ({
              def: d,
              card: c,
              side: bSide,
              rowKey: bRow,
              effectiveStrength: c.isDecoy ? null : eVal,
              isDecoy: !!c.isDecoy,
              groupSummary: g.count > 1 ? `${g.isBond ? "緊密連結" : "同卡群組"} ×${g.count}・合計 ${g.total}` : ""
            }));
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

            // Card Codex shares the engine breakdown and keeps all board inspection read-only.
            if (AUDIO) AUDIO.playSfx("select");
            openBigForRow();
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

    const needsTarget = def.row === "agile" || def.abilities.includes("decoy") || (def.type === "special" && (def.abilities.includes("horn") || def.abilities.includes("mardroeme")));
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
          title="${escapeHtml(def.nameZh)}"
          aria-label="${escapeHtml(`${def.nameZh}${def.type === "unit" ? `，戰力 ${def.strength}` : ""}`)}"
          draggable="${isPlayerTurn && playCheck.ok ? "true" : "false"}">
          <img class="hand-card-img" ${cardImgAttrs(def, { size: "thumb", priority: "high", surface: "hand" })} alt="${escapeHtml(def.nameZh)}" width="180" height="259">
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
          scrollHandCardIntoView(uid);
    if (typeof card !== "undefined" && card) renderDrawerCardPreview(card, { side: "player" });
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
      } else if (prev.needsChoice === "horn" || prev.needsChoice === "mardroeme") {
        prevBadge.textContent = `最高 ${formatSigned(prev.myDelta)}`;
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
    } else if (def.type === "special" && (def.abilities.includes("horn") || def.abilities.includes("mardroeme"))) {
      primaryBtn.disabled = false;
      primaryBtn.classList.add("is-targeting");
      primaryLabel.textContent = prev?.needsChoice === "mardroeme" ? "選擇蘑菇戰列" : "選擇號角戰列";
      primarySub.textContent = "點擊發光的我方戰列";
    } else {
      primaryBtn.disabled = false;
      primaryLabel.textContent = "打出此牌";
      primarySub.textContent = def.abilities.includes("medic") ? "上場後選擇復活單位" : "或直接點擊發光戰列";
    }
  }

  // ==================== LOGS & AI LATEST ACTION (WITH CARD CODEX LINKAGE) ====================
  function formatLogTextWithCardLinks(text) {
    const escaped = escapeHtml(text || "");
    return escaped.replace(/「([^」]+)」/g, (match, cardName) => {
      const def = DATA.getCardByNameZh ? DATA.getCardByNameZh(cardName) : null;
      if (!def) return match;
      return `「<button type="button" class="log-card-link" data-log-card-id="${def.id}">${cardName}</button>」`;
    });
  }

  function renderLogs() {
    if (!state) return;
    const latest = state.log[0];
    $("live-ticker-text").textContent = latest ? latest.text : "準備開戰…";
    if ($("log-count-badge")) $("log-count-badge").textContent = `${state.log.length} 筆`;

    const html = state.log.map(entry => `
      <div class="log-item type-${entry.type}">
        <span class="log-round-tag">[R${entry.round}]</span>${formatLogTextWithCardLinks(entry.text)}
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
        rightSlot.innerHTML = `<img ${cardImgAttrs(def, { size: "thumb", priority: "eager", surface: "ai-latest-rail" })} alt="${escapeHtml(def.nameZh)}" width="46" height="66"><span>AI：${escapeHtml(def.nameZh)}</span>`;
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
        const meta = DATA.getCanonicalCardMeta(def);
        box.innerHTML = `
          <img class="ai-latest-thumb" ${cardImgAttrs(def, { size: "thumb", priority: "eager", surface: "ai-latest-banner" })} alt="">
          <div class="ai-latest-text">
            <strong>AI 最新打出（點擊檢視）</strong>
            ${escapeHtml(def.nameZh)}${def.type === "unit" ? `（戰力 ${def.strength}）` : ""}${meta.shortMetaLine ? `・${escapeHtml(meta.shortMetaLine)}` : ""}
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
        (def.type === "special" && (def.abilities.includes("horn") || def.abilities.includes("mardroeme"))) ||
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

  // ==================== FULL HAND & BATTLEFIELD CARD CODEX (P0 / P1) ====================
  function openFullHandModal() {
    if (!state) return;
    const E = getE();
    const Codex = getCodex();
    if (QI) QI.hide(true);
    if (AUDIO) AUDIO.playSfx("select");
    $("full-hand-modal").classList.add("hidden");

    const hand = sortHandCards(state.players.player.hand, fullHandSort);
    const isPlayerTurn = state.phase === "playing" && state.activeSide === "player" && !state.players.player.passed && !state.pendingAction && !isBusy;

    const items = hand.map(card => Codex.CardDataAdapter.fromGwentCard({
      card,
      instanceId: card.uid,
      preview: state.phase === "playing" ? E.previewPlayCard(state, "player", card.uid) : null,
      extra: { handUid: card.uid }
    }));

    Codex.openCatalog({
      contextId: "hand",
      title: `全部手牌（${hand.length} 張）`,
      subtitle: "點擊卡牌檢視大圖與完整能力；符合條件時可直接選擇出牌。",
      items,
      allowClose: true,
      showControls: true,
      emptyText: "目前沒有手牌",
      getItemActions: item => {
        if (!isPlayerTurn || !item.extra || !item.extra.handUid) return [];
        const card = state.players.player.hand.find(c => c.uid === item.extra.handUid);
        if (!card) return [];
        const check = E.canPlayCard(state, "player", card);
        const def = item.def;
        const needsTarget = def.row === "agile" || def.abilities.includes("decoy") || (def.type === "special" && (def.abilities.includes("horn") || def.abilities.includes("mardroeme")));
        return [{
          label: !check.ok ? `無法打出（${check.reason}）` : (needsTarget ? "選取並指定目標" : "選擇出牌"),
          variant: check.ok ? "primary" : "",
          disabled: !check.ok,
          onClick: (_it, api) => {
            api.closeViewer(true);
            api.closeCatalog();
            if (!isDesktop() && needsTarget && getMob()) {
              selectedHandUid = card.uid;
              enterMobileTargetingMode(card);
            } else {
              triggerPlaySelectedCard(card.uid);
            }
          }
        }];
      }
    });
  }

  function renderFullHandModal() {
    openFullHandModal();
  }

  function openBoardCodex(side) {
    if (!state) return;
    const E = getE();
    const Codex = getCodex();
    if (QI) QI.hide(true);
    if (AUDIO) AUDIO.playSfx("select");

    const isPlayer = side === "player";
    const rowOrder = isPlayer ? ["close", "ranged", "siege"] : ["siege", "ranged", "close"];
    const items = [];
    const ctxNow = getActivePreviewContext();
    const isDecoyTargeting = isPlayer && ctxNow && ctxNow.isLocked && ctxNow.canPlayNow &&
      ctxNow.def && ctxNow.def.abilities.includes("decoy");

    for (const rk of rowOrder) {
      const row = state.players[side].rows[rk];
      const rowScore = E.getRowScore(state, side, rk);
      const weathered = E.isRowWeathered(state, rk);
      const horned = E.getRowHornActive(state, side, rk);
      const statusParts = [`戰力 ${rowScore}`, `${row.cards.length} 張`];
      if (weathered) statusParts.push("天氣影響");
      if (horned) statusParts.push("號角 ×2");
      const groupTitle = DATA.ROWS[rk] ? DATA.ROWS[rk].nameZh : rk;
      const groupMeta = statusParts.join("｜");

      for (const c of row.cards) {
        items.push(Codex.CardDataAdapter.fromGwentCard({
          card: c,
          instanceId: c.uid,
          state,
          side,
          rowKey: rk,
          groupKey: rk,
          groupTitle,
          groupMeta,
          extra: { boardSide: side, boardRow: rk, boardUid: c.uid }
        }));
      }
    }

    const totalScore = E.getTotalScore(state, side);
    Codex.openCatalog({
      contextId: isPlayer ? "player_board" : "ai_board",
      title: isPlayer ? "我方場上卡牌" : "敵方場上卡牌",
      subtitle: isPlayer
        ? `目前我方總戰力 ${totalScore}（依戰列分組，純瀏覽不改變戰局）`
        : `目前敵方總戰力 ${totalScore}（僅顯示敵方已公開場上卡牌）`,
      items,
      groupByRow: true,
      allowClose: true,
      showControls: true,
      emptyText: isPlayer ? "我方場上目前沒有卡牌" : "敵方場上目前沒有卡牌",
      getCounterBadge: () => `<span class="codex-counter-pill">場上 ${items.length} 張｜總戰力 ${totalScore}</span>`,
      getItemActions: item => {
        if (!isDecoyTargeting || !item.extra || !ctxNow.validUnits.has(item.extra.boardUid)) return [];
        return [{
          label: "使用誘餌收回此單位",
          variant: "primary",
          onClick: (_it, api) => {
            api.closeViewer(true);
            api.closeCatalog();
            executePlayerCardPlay(ctxNow.card.uid, { decoyTargetUid: item.extra.boardUid });
          }
        }];
      }
    });
  }

  // ==================== SHARED CARD VIEWER 2.0 BRIDGE ====================
  function openHandInspector(targetHandUid) {
    if (!state) return;
    const sorted = sortHandCards(state.players.player.hand, trayHandSort);
    const items = sorted.map(card => ({ def: DATA.getCardDef(card.cardId), card, handUid: card.uid }));
    const idx = Math.max(0, sorted.findIndex(c => c.uid === targetHandUid));
    openInspector(items, idx, "我方手牌");
  }

  function openInspector(itemsOrSingle, startIndex, groupLabel) {
    if (QI) QI.hide(true);
    const E = getE();
    const Codex = getCodex();
    const rawItems = Array.isArray(itemsOrSingle) ? itemsOrSingle : [itemsOrSingle];
    const valid = rawItems.filter(it => it && (it.def || it.card));
    if (valid.length === 0 || !Codex) return;

    const codexItems = valid.map((it, idx) => {
      const def = it.def || DATA.getCardDef(it.card.cardId);
      let preview = it.preview || null;
      if (!preview && it.handUid && state && E && state.phase === "playing") {
        preview = E.previewPlayCard(state, "player", it.handUid);
      } else if (!preview && it.isPlayerLeader && state && E && state.phase === "playing") {
        preview = E.previewActivateLeader(state, "player");
      } else if (!preview && it.pendingMedicUid && state && E) {
        preview = E.previewMedicChoice(state, "player", it.pendingMedicUid);
      }
      return Codex.CardDataAdapter.fromGwentCard({
        def,
        card: it.card || it.cardObj || null,
        instanceId: it.handUid || it.mulliganUid || it.pendingMedicUid || (it.card && it.card.uid) || `inspect_${def.id}_${idx}`,
        state,
        side: it.side || null,
        rowKey: it.rowKey || null,
        effectiveStrength: it.effectiveStrength,
        isDecoy: !!it.isDecoy,
        preview,
        extra: it
      });
    });

    const context = {
      getItemActions: item => {
        const orig = item.extra || {};
        if (orig.handUid && state && E && state.phase === "playing" && state.activeSide === "player" && !state.pendingAction && !isBusy) {
          const cardObj = state.players.player.hand.find(c => c.uid === orig.handUid);
          if (!cardObj) return [];
          const check = E.canPlayCard(state, "player", cardObj);
          const def = item.def;
          const needsTarget = def.row === "agile" || def.abilities.includes("decoy") || (def.type === "special" && (def.abilities.includes("horn") || def.abilities.includes("mardroeme")));
          return [{
            label: !check.ok ? `無法打出（${check.reason}）` : (needsTarget ? "選取此牌並指定目標" : "打出此牌"),
            variant: check.ok ? "primary" : "",
            disabled: !check.ok,
            onClick: (_it, api) => {
              api.closeViewer();
              if (!isDesktop() && needsTarget && getMob()) {
                selectedHandUid = cardObj.uid;
                enterMobileTargetingMode(cardObj);
              } else {
                triggerPlaySelectedCard(orig.handUid);
              }
            }
          }];
        }
        if (orig.pendingMedicUid && state && E && state.pendingAction) {
          return [{
            label: state.pendingAction.type === "medic" ? "復活此單位上場" : "掠奪此單位加入手牌",
            variant: "primary",
            onClick: (_it, api) => {
              api.closeViewer();
              commitPendingPickerChoice(orig.pendingMedicUid);
            }
          }];
        }
        if (orig.isPlayerLeader && state && E && state.phase === "playing") {
          const isTurn = state.activeSide === "player" && !state.pendingAction && !isBusy;
          const check = E.canUseLeader(state, "player");
          const canUse = isTurn && check.ok;
          const label = state.players.player.leaderUsed
            ? "本場已使用過領袖能力"
            : !isTurn
            ? "需於你的回合發動"
            : !check.ok
            ? `目前無法發動（${check.reason}）`
            : "發動領袖能力（每場一次）";
          return [{
            label,
            variant: canUse ? "primary" : "",
            disabled: !canUse,
            onClick: (_it, api) => {
              api.closeViewer();
              activatePlayerLeader();
            }
          }];
        }
        return [];
      }
    };

    Codex.openViewer({
      items: codexItems,
      startIndex: startIndex || 0,
      title: groupLabel || "卡牌詳情",
      fromCatalog: false,
      context
    });
  }

  function closeInspector() {
    $("inspect-modal").classList.add("hidden");
    if (getCodex()) getCodex().closeViewer();
  }

  // ==================== LEADER QUICK INFO & ACTIVATION ====================
  function showLeaderQuickInfo(anchorEl, side, pin) {
    if (!state || !QI) return;
    if (side === "ai" && state.playMode === "solo" && state.solo && state.solo.revealedLeaderThisRound == null) {
      if (pin) {
        showToast(
          state.solo.leaderVariant
            ? `對手領袖牌堆覆蓋中（剩餘 ${(state.solo.opponentLeaderDeck || []).length} 位），將於局末我方領先時翻開。`
            : "本場單人挑戰已關閉官方領袖變體。"
        );
      }
      return;
    }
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

  // ==================== GRAVEYARD & PENDING PICKERS (SHARED CARD CODEX) ====================
  function openGraveViewer(side) {
    if (!state) return;
    const Codex = getCodex();
    if (QI) QI.hide(true);
    if (AUDIO) AUDIO.playSfx("select");
    $("picker-modal").classList.add("hidden");

    const grave = state.players[side].grave;
    const reversed = grave.slice().reverse();
    const isPlayer = side === "player";

    const items = reversed.map(card => Codex.CardDataAdapter.fromGwentCard({
      card,
      instanceId: card.uid,
      extra: { graveSide: side, graveUid: card.uid }
    }));

    Codex.openCatalog({
      contextId: isPlayer ? "player_grave" : "ai_grave",
      title: isPlayer ? "我方墓地" : "敵方墓地",
      subtitle: grave.length ? `共 ${grave.length} 張卡牌（純瀏覽不改變遊戲狀態）` : "墓地目前為空。",
      items,
      allowClose: true,
      showControls: true,
      emptyText: "尚無進入墓地的卡牌"
    });
  }

  function openPendingActionUI() {
    const E = getE();
    const Codex = getCodex();
    const pa = state.pendingAction;
    if (!pa) return;
    if (QI) QI.hide(true);
    $("picker-modal").classList.add("hidden");

    if (pa.type === "agile_revive") {
      renderBoard();
      showToast(`醫護復活：請點擊我方發光的「近戰列」或「遠程列」部署「${DATA.getCardDef(pa.card.cardId).nameZh}」`);
      return;
    }

    if (pa.type === "harald_row") {
      renderBoard();
      showToast("殘廢者哈拉德：請點擊我方發光的戰列，從牌庫部署「特殊蘑菇」！");
      return;
    }

    const isMedic = pa.type === "medic";
    const PA_META = {
      medic: { title: "醫護能力：選擇復活單位", sub: "選擇 1 張己方墓地非英雄單位立即復活上場。", btn: "復活此單位上場" },
      emhyr: { title: "恩希爾・無情者：掠奪對手墓地", sub: "選擇 1 張對手墓地單位加入我方手牌。", btn: "掠奪此單位加入手牌" },
      eredin_weather: { title: "艾瑞汀・狂獵之王：選擇天氣牌", sub: "從牌庫中任選 1 張天氣牌立即打出。", btn: "立即打出此天氣" },
      eredin_bringer: { title: "艾瑞汀・死亡使者：回收墓地單位", sub: "從己方墓地選擇 1 張非英雄單位收回手牌。", btn: "收回至手牌" },
      eredin_destroyer_discard: { title: `艾瑞汀・世界毀滅者：棄牌（尚須棄 ${pa.remainingDiscards || 1} 張）`, sub: "從手牌選擇要棄掉的卡牌。", btn: "確認棄掉此牌" },
      eredin_destroyer_pick: { title: "艾瑞汀・世界毀滅者：從牌庫精選 1 張", sub: "選擇 1 張牌庫中的卡牌加入手牌。", btn: "加入手牌" },
      arnjolf_pick: { title: "阿尼約夫・弒父者：召出緊密連結同袍", sub: "選擇 1 張與我方場上同名的緊密連結單位，從牌庫立即打出並重洗牌庫。", btn: "立即召出此同袍" },
      solo_emhyr_discard: { title: "單人領袖變體・恩希爾：選擇棄置手牌", sub: "對手的恩希爾領袖觸發：請從手牌隨機展示的候選中選擇 1 張棄置至墓地。", btn: "棄置此牌" }
    };
    const meta = PA_META[pa.type] || PA_META.emhyr;
    const items = pa.candidates.map(card => Codex.CardDataAdapter.fromGwentCard({
      card,
      instanceId: card.uid,
      preview: isMedic ? E.previewMedicChoice(state, "player", card.uid) : null,
      extra: { pendingMedicUid: card.uid }
    }));

    Codex.openCatalog({
      contextId: `pending_${pa.type}`,
      title: meta.title,
      subtitle: meta.sub,
      items,
      allowClose: false,
      showControls: true,
      getItemActions: item => [{
        label: meta.btn,
        variant: "primary",
        onClick: (_it, api) => {
          api.closeViewer(true);
          api.closeCatalog();
          commitPendingPickerChoice(item.extra.pendingMedicUid);
        }
      }]
    });
  }

  function commitPendingPickerChoice(uid) {
    const E = getE();
    const Codex = getCodex();
    if (!state || !state.pendingAction || !uid) return;
    isBusy = true;
    if (QI) QI.hide(true);
    const savedRects = FX ? FX.captureBoardRects() : null;
    pickerSelectedUid = null;
    $("picker-modal").classList.add("hidden");
    if (Codex) {
      Codex.closeViewer(true);
      Codex.closeCatalog();
    }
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
    for (const [uid, time] of recentBoardPlays) {
      if (performance.now() - time > 1500) recentBoardPlays.delete(uid);
    }
    for (const event of events) {
      if (event.type === "CARD_PLAYED" && event.payload.cardUid) recentBoardPlays.set(event.payload.cardUid, performance.now());
    }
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
      const isSolo = state.playMode === "solo" && getSolo();
      const fastSolo = isSolo && !!setupSoloFastMode;
      const thinkDelay = isSolo
        ? (fastSolo ? 70 : (FX ? Math.round(480 * FX.speedScale()) : 340))
        : (FX ? Math.round(520 * FX.speedScale()) : 300);

      aiTurnTimer = setTimeout(async () => {
        aiTurnTimer = null;
        if (myEpoch !== matchEpoch || !state || state.phase !== "playing" || state.activeSide !== "ai" || $("game-screen").classList.contains("hidden")) return;
        isBusy = true;
        renderBoard();

        if (isSolo) {
          const savedRects = FX ? FX.captureBoardRects() : null;
          const res = getSolo().executeOpponentSoloTurn(state);
          // Show showcase for the latest flipped card in Normal speed!
          if (!fastSolo && res && res.steps && res.steps.length > 0 && FX && !FX.isOff()) {
            const firstDef = DATA.getCardDef(res.steps[0].cardId);
            if (firstDef) {
              try { await FX.showAiCardShowcase(firstDef); } catch (e) {}
            }
          }
          if (myEpoch !== matchEpoch || !state || $("game-screen").classList.contains("hidden")) {
            if (myEpoch === matchEpoch) isBusy = false;
            return;
          }
          afterStateChange({ savedRects, skipFx: fastSolo });
          return;
        }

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
    const isSolo = state.playMode === "solo";

    $("round-banner-title").textContent = b.title;
    $("round-banner-sub").textContent = sum
      ? `最終戰力：我方 ${sum.playerScore} ： ${isSolo ? "單人對手" : "AI"} ${sum.aiScore} ${sum.note || ""}`
      : b.subtitle;

    const gemsRow = $("round-banner-gems");
    gemsRow.innerHTML = `
      <div class="banner-gem-side">
        <span>你（${DATA.FACTIONS[state.players.player.factionId].nameZh}）</span>
        <div class="gem-pair" id="banner-p-gems"></div>
        <small>手牌剩 ${state.players.player.hand.length} 張</small>
      </div>
      <div class="banner-gem-side">
        <span>${isSolo ? "單人對手" : "AI"}（${DATA.FACTIONS[state.players.ai.factionId].nameZh}）</span>
        <div class="gem-pair" id="banner-a-gems"></div>
        <small>${isSolo ? `牌庫剩 ${state.players.ai.deck.length} 張` : `手牌剩 ${state.players.ai.hand.length} 張`}</small>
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
      ? `下一局（第 ${state.round + 1} 局）將由【${sum.nextStarter === "player" ? "你" : (isSolo ? "單人對手" : "AI 對手")}】先手出牌。`
      : "";

    $("round-modal").classList.remove("hidden");
  }

  function showMatchEndModal() {
    if (QI) QI.hide(true);
    const b = state.lastBanner || { title: "對決結束", subtitle: "" };
    const pFac = DATA.FACTIONS[state.players.player.factionId];
    const aFac = DATA.FACTIONS[state.players.ai.factionId];
    const playMode = state.playMode || "standard";
    const isSolo = playMode === "solo";
    try {
      const hList = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      hList.unshift({
        at: Date.now(),
        winner: state.winner,
        playMode,
        playerFaction: state.players.player.factionId,
        aiFaction: state.players.ai.factionId,
        playerFactionZh: pFac ? pFac.nameZh : "",
        aiFactionZh: aFac ? aFac.nameZh : "",
        difficulty: isSolo ? (state.solo && state.solo.leaderVariant ? "solo+領袖變體" : "solo") : (state.difficulty || "normal"),
        contentSet: state.contentSet || "complete",
        rounds: (state.roundHistory || []).length
      });
      if (hList.length > 50) hList.length = 50;
      localStorage.setItem(HISTORY_KEY, JSON.stringify(hList));
    } catch (e) {}
    const winFac = state.winner === "ai" ? aFac : pFac;

    $("match-end-crest").innerHTML = `<img src="${resolveAsset(winFac.shield)}" alt="${winFac.nameZh}">`;
    $("match-end-title").textContent = b.title;
    $("match-end-sub").textContent =
      state.winner === "player"
        ? `你以【${pFac.nameZh}】擊敗了【${aFac.nameZh}】，贏得這場${isSolo ? "官方單人挑戰" : "昆特牌對決"}！`
        : state.winner === "ai"
        ? `【${aFac.nameZh}】在這場對決中技高一籌，調整讓局節奏再戰一次吧！`
        : "雙方勢均力敵，最終以平局收場！";

    $("match-end-tbody").innerHTML = state.roundHistory.map(r => {
      const resLabel = r.winner === "player" ? "你勝" : r.winner === "ai" ? (isSolo ? "對手勝" : "AI 勝") : "平手";
      return `<tr><td>第 ${r.round} 局</td><td>${r.playerScore}</td><td>${r.aiScore}</td><td>${resLabel}</td></tr>`;
    }).join("");

    const totalP = state.roundHistory.reduce((acc, r) => acc + r.playerScore, 0);
    const totalA = state.roundHistory.reduce((acc, r) => acc + r.aiScore, 0);
    $("match-end-stats").textContent = `累計總戰力：我方 ${totalP} vs ${isSolo ? "對手" : "AI"} ${totalA}｜剩餘資源：我方手牌 ${state.players.player.hand.length} 張 / ${isSolo ? `對手牌庫 ${state.players.ai.deck.length}` : `AI 手牌 ${state.players.ai.hand.length}`} 張`;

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
    if ($("tab-drawer-log")) $("tab-drawer-log").addEventListener("click", () => switchRightDrawerTab("log"));
    if ($("tab-drawer-preview")) $("tab-drawer-preview").addEventListener("click", () => switchRightDrawerTab("preview"));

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
    if ($("btn-open-settings-setup")) $("btn-open-settings-setup").addEventListener("click", openSettingsModal);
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
    for (const id of ["cloud-login-btn", "cloud-resync-btn", "gwent-sync-btn"]) {
      $(id).addEventListener("click", handleCloudClick);
    }
    $("cloud-data-safari").addEventListener("click", saveMatchSnapshot);
    $("cloud-logout-btn").addEventListener("click", async () => {
      try { const api = await ensureFirebaseSync(); await api.signOut(); showToast("已登出雲端同步"); } catch (e) {}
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
    const openWs = () => {
      if (!window.GwentWorkshop) return;
      window.GwentWorkshop.open({
        faction: setupPlayerFaction,
        contentSet: setupContentSet,
        playMode: setupPlayMode === "advanced" ? "advanced" : "standard",
        deckId: setupPlayerDeckId,
        onDeckChanged: () => {
          renderSetupScreen();
          if (typeof syncDecksToCloud === "function") syncDecksToCloud();
        },
        onStartWithDeck: (savedDeck, csId, wsPlayMode) => {
          setupContentSet = csId || setupContentSet;
          if (wsPlayMode === "advanced" || wsPlayMode === "standard") {
            setupPlayMode = wsPlayMode;
          }
          setupPlayerFaction = savedDeck.faction;
          setupPlayerLeaderId = savedDeck.leaderId;
          setupPlayerDeckId = savedDeck.id;
          saveSetupPrefs();
          startNewMatch(setupPlayerFaction, setupAiFaction, setupDifficulty);
        }
      });
    };
    const openFullCodex = () => {
      const C = getCodex();
      if (C && typeof C.openCompleteCodex === "function") C.openCompleteCodex();
    };
    const renderHistoryModal = () => {
      const body = $("history-modal-body");
      if (!body) return;
      let hist = [];
      try { hist = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]"); } catch (e) {}
      if (!hist.length) {
        body.innerHTML = `<p style="color:#c8b68e;">尚未有完整對戰紀錄。完成一場對決後將自動記錄於此！</p>`;
      } else {
        const wins = hist.filter(h => h.winner === "player").length;
        const losses = hist.filter(h => h.winner === "ai").length;
        const draws = hist.filter(h => h.winner === "draw").length;
        const stdCnt = hist.filter(h => !h.playMode || h.playMode === "standard").length;
        const advCnt = hist.filter(h => h.playMode === "advanced").length;
        const soloCnt = hist.filter(h => h.playMode === "solo").length;
        const modeLabel = pm => pm === "solo" ? "官方單人挑戰" : (pm === "advanced" ? "進階對決" : "標準對決");
        body.innerHTML = `
          <p style="margin-bottom:10px;">
            <strong>總場次：${hist.length}</strong>｜勝 ${wins}｜負 ${losses}｜平 ${draws}
            <span style="color:#b4a17a;font-size:0.78rem;margin-left:8px;">（標準 ${stdCnt}・進階 ${advCnt}・單人 ${soloCnt}）</span>
          </p>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${hist.slice(0, 30).map(h => {
              const pm = h.playMode || "standard";
              return `
                <div style="padding:8px 10px;border-radius:8px;border:1px solid rgba(180,154,98,0.28);background:rgba(24,20,14,0.85);font-size:0.82rem;">
                  <span class="mode-tag-pill mode-${escapeHtml(pm)}">${escapeHtml(modeLabel(pm))}</span>
                  <strong style="color:${h.winner === "player" ? "#8ee09a" : (h.winner === "ai" ? "#ff8f84" : "#e6c670")};">
                    ${h.winner === "player" ? "勝利" : (h.winner === "ai" ? "落敗" : "平手")}
                  </strong>
                  ・${escapeHtml(h.playerFactionZh)} vs ${escapeHtml(h.aiFactionZh)}（${escapeHtml(h.difficulty)}）
                  <div style="font-size:0.72rem;color:#b4a17a;margin-top:2px;">${new Date(h.at).toLocaleString("zh-TW")}・卡池：${escapeHtml(h.contentSet || "complete")}</div>
                </div>
              `;
            }).join("")}
          </div>
        `;
      }
      $("history-modal").classList.remove("hidden");
    };
    if ($("btn-open-workshop")) $("btn-open-workshop").addEventListener("click", openWs);
    if ($("btn-edit-faction-deck")) $("btn-edit-faction-deck").addEventListener("click", openWs);
    if ($("btn-open-full-codex")) $("btn-open-full-codex").addEventListener("click", openFullCodex);
    if ($("btn-rules-open-codex")) $("btn-rules-open-codex").addEventListener("click", () => { $("rules-modal").classList.add("hidden"); openFullCodex(); });
    if ($("btn-open-rules-hub")) $("btn-open-rules-hub").addEventListener("click", () => $("rules-modal").classList.remove("hidden"));
    if ($("btn-open-settings-hub")) $("btn-open-settings-hub").addEventListener("click", openSettingsModal);
    if ($("btn-open-history")) $("btn-open-history").addEventListener("click", renderHistoryModal);
    if ($("btn-close-history")) $("btn-close-history").addEventListener("click", () => $("history-modal").classList.add("hidden"));
    if ($("btn-open-rules-setup")) $("btn-open-rules-setup").addEventListener("click", () => $("rules-modal").classList.remove("hidden"));

    // Solo Challenge Setup & Battlefield HUD Controls
    document.querySelectorAll("[data-solo-deck]").forEach(btn => {
      btn.addEventListener("click", () => {
        if (AUDIO) AUDIO.playSfx("select");
        setupSoloDeckMode = btn.dataset.soloDeck === "standard_deck" ? "standard_deck" : "full_faction";
        saveSetupPrefs();
        renderSetupScreen();
      });
    });
    if ($("solo-leader-variant-toggle")) {
      $("solo-leader-variant-toggle").addEventListener("change", ev => {
        setupSoloLeaderVariant = !!ev.target.checked;
        saveSetupPrefs();
      });
    }
    if ($("btn-solo-speed")) {
      $("btn-solo-speed").addEventListener("click", () => {
        setupSoloFastMode = !setupSoloFastMode;
        if (state && state.solo) state.solo.fastSettlement = setupSoloFastMode;
        saveSetupPrefs();
        saveMatchSnapshot();
        renderBoard();
        showToast(setupSoloFastMode ? "單人結算速度：快速結算" : "單人結算速度：一般速度");
      });
    }
    if ($("solo-last-flip-btn")) {
      $("solo-last-flip-btn").addEventListener("click", () => {
        const cid = Number($("solo-last-flip-btn").dataset.cardId);
        const def = DATA.getCardDef(cid);
        if (def) openInspector([{ def }], 0, "對手最新翻牌詳情");
      });
    }
    const triggerStartMatch = () => {
      if (AUDIO) AUDIO.unlock();
      startNewMatch(setupPlayerFaction, setupAiFaction, setupDifficulty);
    };
    $("btn-start-match").addEventListener("click", triggerStartMatch);
    if ($("btn-mobile-start-match")) {
      $("btn-mobile-start-match").addEventListener("click", triggerStartMatch);
    }
    if ($("btn-mobile-resume-match")) {
      $("btn-mobile-resume-match").addEventListener("click", () => {
        if (AUDIO) AUDIO.unlock();
        resumeSavedMatch();
      });
    }
    if ($("content-set-summary-btn")) {
      $("content-set-summary-btn").addEventListener("click", () => {
        if (AUDIO) AUDIO.playSfx("select");
        mobileModeDrawerOpen = !mobileModeDrawerOpen;
        const sec = $("content-set-summary-btn").closest(".setup-mode-section");
        if (sec) sec.classList.toggle("is-expanded", mobileModeDrawerOpen);
        $("content-set-summary-btn").setAttribute("aria-expanded", mobileModeDrawerOpen ? "true" : "false");
      });
    }
    if ($("cloud-toggle-btn")) {
      $("cloud-toggle-btn").addEventListener("click", () => {
        const body = $("cloud-expand-body");
        const chev = $("cloud-toggle-chevron");
        if (!body) return;
        const willOpen = body.classList.contains("hidden");
        body.classList.toggle("hidden", !willOpen);
        $("cloud-toggle-btn").setAttribute("aria-expanded", willOpen ? "true" : "false");
        if (chev) chev.textContent = willOpen ? "▴" : "▾";
      });
    }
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

        if (state.pendingAction && state.pendingAction.type === "harald_row" && state.pendingAction.side === "player") {
          const validRows = state.pendingAction.validRows || E.getValidMardroemeRows(state, "player");
          if (side === "player" && validRows.includes(rk)) {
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
        } else if (side === "player" && E.getSpecialRowTargets(state, "player", def)?.rows.includes(rk)) {
          executePlayerCardPlay(card.uid, { targetRow: rk });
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
        } else if (def.type === "special" && (def.abilities.includes("horn") || def.abilities.includes("mardroeme"))) {
          ok = side === "player" && E.getSpecialRowTargets(state, "player", def).rows.includes(rk);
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
        } else if (side === "player" && E.getSpecialRowTargets(state, "player", def)?.rows.includes(rk)) {
          executePlayerCardPlay(uid, { targetRow: rk });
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
        const needsTarget = def && (def.row === "agile" || def.abilities.includes("decoy") || (def.type === "special" && (def.abilities.includes("horn") || def.abilities.includes("mardroeme"))));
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

    // Battlefield Card Codex Entry Points (Mobile HUD & Desktop Left Panel)
    const bindClick = (id, fn) => { const el = $(id); if (el) el.addEventListener("click", ev => { ev.stopPropagation(); fn(); }); };
    bindClick("btn-ai-board-codex", () => openBoardCodex("ai"));
    bindClick("btn-player-board-codex", () => openBoardCodex("player"));
    bindClick("desktop-btn-ai-board-codex", () => openBoardCodex("ai"));
    bindClick("desktop-btn-player-board-codex", () => openBoardCodex("player"));
    bindClick("desktop-btn-player-hand-codex", () => openFullHandModal());

    // Battle Log clickable card names -> open Card Codex Viewer (P2-9)
    ["desktop-log-list", "mobile-log-list"].forEach(listId => {
      const listEl = $(listId);
      if (!listEl) return;
      listEl.addEventListener("click", ev => {
        const btn = ev.target && ev.target.closest("[data-log-card-id]");
        if (!btn) return;
        ev.stopPropagation();
        const def = DATA.getCardDef(Number(btn.dataset.logCardId));
        if (!def) return;
        if (AUDIO) AUDIO.playSfx("select");
        openInspector([{ def }], 0, "戰況紀錄卡牌");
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

    // Legacy Inspector close fallback (delegated to CardCodex)
    $("btn-close-inspect").addEventListener("click", closeInspector);
    $("btn-back-inspect").addEventListener("click", closeInspector);

    // Keyboard navigation & Escape
    document.addEventListener("keydown", ev => {
      if (getCodex() && getCodex().isOpen()) return;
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
      if (state && state.playMode === "solo" && getSolo()) {
        getSolo().startNextSoloRound(state);
      } else {
        getE().startNextRound(state);
      }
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
    openGrave: side => openGraveViewer(side),
    openBoardCodex: side => openBoardCodex(side),
    openFullHand: () => openFullHandModal()
  };

  // ==================== BOOTSTRAP ====================
  hydrateCssAssets();
  if (FX) FX.init();
  applyFontScale(getCurrentFontScale(), { push: false });
  updateMuteButtonIcon();
  initPwaAndImmersiveControls();
    updateFullscreenButton();
  renderSetupScreen();
  bindEvents();
  scheduleFirebaseWarmup();
})();
