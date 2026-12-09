"use strict";

/**
 * GWENT v2.3 — Battlefield Focus Mobile UI Controller (js/mobile-ui.js)
 * - Responsive viewport mode manager (desktop | mobile-portrait | mobile-landscape)
 * - Unified Card Browser Controller shared by Portrait Bottom Sheet, Landscape Right Pane & Big Inspector
 * - Horizontal swipe card switching in Bottom Sheet (‹ 3 / 10 ›) with two-way hand selection sync
 * - Immersion Battlefield Mode (collapsible hand tray) + Battlefield Zoom (100% / 125% / 150%)
 * - iOS Safari visualViewport height, safe-area-inset, popstate & visibilitychange lifecycle
 */
(function () {
  const DATA = window.GWENT_DATA;
  const $ = id => document.getElementById(id);

  const IMMERSION_KEY = "gwent_immersion_mode_v23";
  const ZOOM_KEY = "gwent_board_zoom_v23";
  const AUTO_COLLAPSE_KEY = "gwent_auto_collapse_ai_v23";

  // Unified Card Browser State (Section 7.7)
  let browser = {
    open: false,
    source: null, // 'hand' | 'board' | 'grave' | 'deck' | 'mulligan' | 'leader'
    items: [],
    currentIndex: 0,
    currentUid: null,
    badge: "",
    isExpanded: false
  };

  let lastMode = "";
  let immersionMode = false;
  let userManualImmersion = false;
  let boardZoom = "100";
  let autoCollapseOnAi = false;

  // Touch gesture state
  let handleTouchStartY = 0;
  let handleDragDeltaY = 0;
  let swipeStartX = 0;
  let swipeStartY = 0;
  let swipeLock = null; // 'h' | 'v' | null
  let swipeDeltaX = 0;

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function resolveAsset(path) {
    if (!path) return "";
    return (window.GWENT_ASSETS && window.GWENT_ASSETS[path]) || path;
  }

  function formatSigned(n) {
    const num = Number(n) || 0;
    return num > 0 ? `+${num}` : `${num}`;
  }

  // ==================== 1. PREFS: IMMERSION MODE & BATTLEFIELD ZOOM ====================
  function loadMobilePrefs() {
    try {
      immersionMode = localStorage.getItem(IMMERSION_KEY) === "1";
      userManualImmersion = immersionMode;
      const savedZoom = localStorage.getItem(ZOOM_KEY);
      if (["100", "125", "150"].includes(savedZoom)) boardZoom = savedZoom;
      autoCollapseOnAi = localStorage.getItem(AUTO_COLLAPSE_KEY) === "1";
    } catch (e) {}
  }

  function applyImmersionUI() {
    document.body.classList.toggle("is-immersion-mode", immersionMode);
    const btn = $("btn-toggle-immersion");
    if (btn) btn.textContent = immersionMode ? "展開手牌" : "收合";
  }

  function setImmersionMode(on, persist = true) {
    immersionMode = !!on;
    if (persist) {
      userManualImmersion = immersionMode;
      try { localStorage.setItem(IMMERSION_KEY, immersionMode ? "1" : "0"); } catch (e) {}
    }
    applyImmersionUI();
    if (window.GwentUI && typeof window.GwentUI.refreshBottomBar === "function") {
      window.GwentUI.refreshBottomBar();
    }
  }

  function applyBoardZoomUI() {
    document.body.setAttribute("data-board-zoom", boardZoom);
    const btn = $("btn-board-zoom");
    if (btn) btn.textContent = `${boardZoom}%`;
    document.querySelectorAll("#set-zoom-group [data-zoom]").forEach(el => {
      el.classList.toggle("active", el.dataset.zoom === boardZoom);
    });
  }

  function setBoardZoom(z) {
    if (!["100", "125", "150"].includes(String(z))) return;
    boardZoom = String(z);
    try { localStorage.setItem(ZOOM_KEY, boardZoom); } catch (e) {}
    applyBoardZoomUI();
  }

  function setAutoCollapseOnAi(enabled) {
    autoCollapseOnAi = !!enabled;
    try { localStorage.setItem(AUTO_COLLAPSE_KEY, autoCollapseOnAi ? "1" : "0"); } catch (e) {}
    const cb = $("set-auto-collapse-hand");
    if (cb) cb.checked = autoCollapseOnAi;
  }

  function onTurnSideChanged(activeSide) {
    if (!autoCollapseOnAi || getViewportMode() === "desktop") return;
    if (activeSide === "ai") {
      setImmersionMode(true, false);
    } else if (activeSide === "player") {
      setImmersionMode(userManualImmersion, false);
    }
  }

  // ==================== 2. VIEWPORT MODE & iOS SAFARI HEIGHT ====================
  function getViewportMode() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w >= 1024 && h > 540) return "desktop";
    if (w > h && h <= 540) return "mobile-landscape";
    return "mobile-portrait";
  }

  function syncViewportMetrics() {
    const vv = window.visualViewport;
    const vh = vv ? Math.round(vv.height) : window.innerHeight;
    const vw = vv ? Math.round(vv.width) : window.innerWidth;
    document.documentElement.style.setProperty("--app-vh", `${vh}px`);
    document.documentElement.style.setProperty("--app-vw", `${vw}px`);

    const mode = getViewportMode();
    document.body.setAttribute("data-viewport-mode", mode);

    if (mode !== lastMode) {
      const prevMode = lastMode;
      lastMode = mode;
      if (browser.open) {
        if (mode === "desktop") {
          hideCardDetail(false);
        } else {
          renderBrowserCurrent();
        }
      }
      if (prevMode && window.GwentEffects && typeof window.GwentEffects.resizeCanvas === "function") {
        try { window.GwentEffects.resizeCanvas(); } catch (e) {}
      }
    }
  }

  // ==================== 3. UNIFIED CARD BROWSER (BOTTOM SHEET + LANDSCAPE PANE) ====================
  function computeBoardBuffSources(item) {
    const { def, state, side, rowKey, cardObj, effectiveStrength, isDecoy } = item;
    if (!def || def.type !== "unit" || isDecoy || !state || !side || !rowKey) return [];
    const sources = [];
    if (def.hero) {
      sources.push("英雄免疫天氣與增益");
      return sources;
    }
    const row = state.players[side] && state.players[side].rows[rowKey];
    if (!row) return sources;

    const weatherMap = { close: "frost", ranged: "fog", siege: "rain" };
    const wKey = weatherMap[rowKey];
    if (wKey && state.weather && state.weather[wKey]) {
      const wNames = { frost: "刺骨冰霜（降為 1）", fog: "蔽日濃霧（降為 1）", rain: "傾盆大雨（降為 1）" };
      sources.push(wNames[wKey]);
    }
    if (def.abilities && def.abilities.includes("tight_bond")) {
      const sameCount = row.cards.filter(c => {
        const d = DATA.getCardDef(c.cardId);
        return d && !c.isDecoy && d.bondGroup && d.bondGroup === def.bondGroup;
      }).length;
      if (sameCount > 1) sources.push(`緊密連結 ×${sameCount}`);
    }
    const moraleCount = row.cards.filter(c => {
      if (cardObj && c.uid === cardObj.uid) return false;
      const d = DATA.getCardDef(c.cardId);
      return d && !c.isDecoy && d.abilities && d.abilities.includes("morale");
    }).length;
    if (moraleCount > 0) sources.push(`士氣提升 +${moraleCount}`);

    const hasHorn = row.horn || row.cards.some(c => {
      if (cardObj && c.uid === cardObj.uid) return false;
      const d = DATA.getCardDef(c.cardId);
      return d && !c.isDecoy && d.abilities && d.abilities.includes("horn");
    });
    if (hasHorn) sources.push("指揮官號角 ×2");

    if (sources.length === 0 && effectiveStrength !== null && effectiveStrength === def.strength) {
      sources.push("無額外加減成");
    }
    return sources;
  }

  function resolveLiveItem(item) {
    if (!item) return null;
    if (typeof item.getLivePayload === "function") {
      return Object.assign({}, item, item.getLivePayload(item));
    }
    return item;
  }

  function buildDetailMarkup(item) {
    const { def, effectiveStrength, isDecoy, preview, canPlay, reason } = item;
    const rowInfo = DATA.ROWS[def.row];
    const abList = DATA.getAbilityListForCard(def);

    let strText = "";
    if (def.type === "unit" && !isDecoy) {
      const eff = effectiveStrength !== null && effectiveStrength !== undefined ? effectiveStrength : def.strength;
      strText = eff !== def.strength ? `戰力 ${eff}（原 ${def.strength}）` : `戰力 ${def.strength}`;
    } else if (def.type === "leader") {
      strText = "領袖卡";
    } else if (def.type === "weather") {
      strText = "天氣牌";
    } else {
      strText = "特殊牌";
    }

    const metaParts = [];
    if (rowInfo) metaParts.push(rowInfo.nameZh);
    if (strText) metaParts.push(strText);
    if (def.hero) metaParts.push("英雄");

    let predHtml = "";
    if (preview && preview.ok) {
      if (preview.needsChoice === "agile") {
        predHtml = `<div class="ms-pred-box">預測：近戰 ${formatSigned(preview.rowPreviews.close.myDelta)} ／ 遠程 ${formatSigned(preview.rowPreviews.ranged.myDelta)}</div>`;
      } else if (preview.needsChoice === "horn") {
        predHtml = `<div class="ms-pred-box is-pos">預測：號角最高 +${preview.myDelta} 戰力</div>`;
      } else if (preview.needsChoice === "decoy") {
        predHtml = `<div class="ms-pred-box">預測：選擇我方場上非英雄單位回收</div>`;
      } else {
        const cls = preview.netSwing > 0 ? "is-pos" : (preview.netSwing < 0 ? "is-neg" : "");
        const enemyPart = preview.enemyDelta ? `｜敵方 ${formatSigned(preview.enemyDelta)}` : "";
        predHtml = `<div class="ms-pred-box ${cls}">預測：我方 ${preview.myBefore} → ${preview.myAfter} (${formatSigned(preview.myDelta)})${enemyPart}</div>`;
      }
    } else if (canPlay === false && reason) {
      predHtml = `<div class="ms-pred-box is-neg">${escapeHtml(reason)}</div>`;
    }

    const buffs = computeBoardBuffSources(item);
    const buffHtml = buffs.length
      ? `<div class="ms-buff-chips">${buffs.map(b => `<span class="ms-buff-chip">${escapeHtml(b)}</span>`).join("")}</div>`
      : "";

    const abHtml = abList.length
      ? abList.map(ab => `
          <div class="ms-ab-item">
            <img src="${resolveAsset(ab.icon)}" alt="" width="17" height="17" decoding="async">
            <div><span class="ms-ab-kw">${escapeHtml(ab.nameZh)}</span>：${escapeHtml(ab.descZh)}</div>
          </div>
        `).join("")
      : `<div class="ms-ab-item"><div>一般單位，無額外特殊能力。</div></div>`;

    const strPill = def.type === "unit" && !isDecoy
      ? `<span class="card-str-pill ${def.hero ? "hero" : ""}">${effectiveStrength !== null && effectiveStrength !== undefined ? effectiveStrength : def.strength}</span>`
      : "";

    return `
      <div class="ms-card-row">
        <div class="ms-thumb-wrap ${def.hero ? "is-hero" : ""}">
          <img src="${DATA.getCardThumb(def)}" alt="${escapeHtml(def.nameZh)}" width="180" height="259" decoding="async">
          ${strPill}
        </div>
        <div class="ms-info-col">
          <h3 class="ms-card-name">${escapeHtml(def.nameZh)}</h3>
          <div class="ms-meta-line">${escapeHtml(metaParts.join("｜"))}</div>
          ${predHtml}
          ${buffHtml}
        </div>
      </div>
      <div class="ms-abilities">${abHtml}</div>
    `;
  }

  function updateNavControls() {
    const total = browser.items.length;
    const idx = browser.currentIndex;
    const multi = total > 1;
    const text = `${idx + 1} / ${total}`;

    [["ms-nav-group", "ms-prev", "ms-counter", "ms-next"], ["mlp-nav-group", "mlp-prev", "mlp-counter", "mlp-next"]].forEach(([grpId, prevId, cntId, nextId]) => {
      const grp = $(grpId);
      const prev = $(prevId);
      const cnt = $(cntId);
      const next = $(nextId);
      if (grp) grp.classList.toggle("is-single", !multi);
      if (cnt) cnt.textContent = text;
      if (prev) prev.disabled = !multi || idx <= 0;
      if (next) next.disabled = !multi || idx >= total - 1;
    });
  }

  function renderBrowserCurrent(slideDir) {
    const mode = getViewportMode();
    if (mode === "desktop" || !browser.open || browser.items.length === 0) {
      hideCardDetail(false);
      return;
    }

    const rawItem = browser.items[browser.currentIndex];
    const item = resolveLiveItem(rawItem);
    if (!item || !item.def) {
      hideCardDetail(false);
      return;
    }

    const bodyHtml = buildDetailMarkup(item);
    const actions = [];
    if (typeof item.onInspect === "function") {
      actions.push(`<button type="button" class="ms-btn-inspect" data-ms-inspect="1">放大檢視</button>`);
    }
    if (item.actionLabel && typeof item.onAction === "function") {
      actions.push(`<button type="button" class="ms-btn-play" data-ms-play="1" ${item.actionDisabled ? "disabled" : ""}>${escapeHtml(item.actionLabel)}</button>`);
    }
    const actionsHtml = actions.join("");

    updateNavControls();

    const sheet = $("mobile-card-sheet");
    const backdrop = $("mobile-sheet-backdrop");
    const pane = $("mobile-landscape-pane");

    if (mode === "mobile-portrait") {
      if (pane) pane.classList.add("is-collapsed");
      if (sheet) {
        const bodyEl = $("mobile-sheet-body");
        bodyEl.innerHTML = bodyHtml;
        if (slideDir) {
          bodyEl.classList.remove("ms-slide-next", "ms-slide-prev");
          void bodyEl.offsetWidth;
          bodyEl.classList.add(slideDir > 0 ? "ms-slide-next" : "ms-slide-prev");
        }
        $("mobile-sheet-actions").innerHTML = actionsHtml;
        sheet.classList.toggle("is-expanded", browser.isExpanded);
        sheet.style.transform = "";
        sheet.classList.remove("hidden");
        if (backdrop) backdrop.classList.remove("hidden");
        document.body.classList.add("is-sheet-open");
        bindDetailButtons(sheet, item);
      }
    } else if (mode === "mobile-landscape") {
      if (sheet) sheet.classList.add("hidden");
      if (backdrop) backdrop.classList.add("hidden");
      document.body.classList.remove("is-sheet-open");
      if (pane) {
        $("mlp-badge").textContent = item.badge || browser.badge || "卡牌能力";
        const bodyEl = $("mlp-body");
        bodyEl.innerHTML = bodyHtml;
        if (slideDir) {
          bodyEl.classList.remove("ms-slide-next", "ms-slide-prev");
          void bodyEl.offsetWidth;
          bodyEl.classList.add(slideDir > 0 ? "ms-slide-next" : "ms-slide-prev");
        }
        $("mlp-actions").innerHTML = actionsHtml;
        pane.classList.remove("is-collapsed");
        bindDetailButtons(pane, item);
      }
    }
  }

  function bindDetailButtons(container, item) {
    const inspBtn = container.querySelector("[data-ms-inspect]");
    if (inspBtn) {
      inspBtn.addEventListener("click", ev => {
        ev.stopPropagation();
        if (typeof item.onInspect === "function") item.onInspect(browser.currentIndex);
      });
    }
    const playBtn = container.querySelector("[data-ms-play]");
    if (playBtn) {
      playBtn.addEventListener("click", ev => {
        ev.stopPropagation();
        if (item.actionDisabled) return;
        if (typeof item.onAction === "function") {
          hideCardDetail(false);
          item.onAction(item);
        }
      });
    }
  }

  function openCardBrowser(opts) {
    // Guard: do not allow switching browser while locked in special-card targeting!
    if (document.body.classList.contains("is-targeting-mode")) return;
    const items = Array.isArray(opts.items) && opts.items.length ? opts.items : (opts.def ? [opts] : []);
    if (!items.length) return;

    let idx = typeof opts.startIndex === "number" ? opts.startIndex : 0;
    if (opts.startUid) {
      const found = items.findIndex(it => (it.uid || it.handUid) === opts.startUid);
      if (found >= 0) idx = found;
    }
    idx = Math.max(0, Math.min(idx, items.length - 1));

    browser.open = true;
    browser.source = opts.source || "single";
    browser.items = items;
    browser.currentIndex = idx;
    browser.currentUid = items[idx].uid || items[idx].handUid || null;
    browser.badge = opts.badge || "卡牌能力";

    renderBrowserCurrent(0);
  }

  function stepBrowser(delta) {
    if (!browser.open || browser.items.length <= 1) return;
    if (document.body.classList.contains("is-targeting-mode")) return;
    const nextIdx = browser.currentIndex + delta;
    if (nextIdx < 0 || nextIdx >= browser.items.length) return;

    browser.currentIndex = nextIdx;
    const cur = browser.items[nextIdx];
    browser.currentUid = cur.uid || cur.handUid || null;

    if (window.GwentAudio) window.GwentAudio.playSfx("select");
    // Sync selection state back to ui.js (highlights hand card & scrolls into view!)
    if (window.GwentUI && typeof window.GwentUI.onBrowserSelect === "function") {
      window.GwentUI.onBrowserSelect(browser.source, cur, nextIdx);
    }
    renderBrowserCurrent(delta);
  }

  function syncFromInspector(idx) {
    if (!browser.open || !browser.items.length) return;
    const clamped = Math.max(0, Math.min(idx, browser.items.length - 1));
    if (clamped === browser.currentIndex) return;
    browser.currentIndex = clamped;
    const cur = browser.items[clamped];
    browser.currentUid = cur.uid || cur.handUid || null;
    if (window.GwentUI && typeof window.GwentUI.onBrowserSelect === "function") {
      window.GwentUI.onBrowserSelect(browser.source, cur, clamped);
    }
    renderBrowserCurrent(0);
  }

  // Backward-compatible single-card API
  function showCardDetail(payload) {
    openCardBrowser({
      source: payload.source || "single",
      items: [payload],
      startIndex: 0,
      badge: payload.badge
    });
  }

  function hideCardDetail(clearSelectionToo) {
    browser.open = false;
    const sheet = $("mobile-card-sheet");
    const backdrop = $("mobile-sheet-backdrop");
    const pane = $("mobile-landscape-pane");
    if (sheet) {
      sheet.classList.add("hidden");
      sheet.style.transform = "";
    }
    if (backdrop) backdrop.classList.add("hidden");
    if (pane) pane.classList.add("is-collapsed");
    document.body.classList.remove("is-sheet-open");

    if (clearSelectionToo && window.GwentUI && typeof window.GwentUI.clearSelection === "function") {
      window.GwentUI.clearSelection();
    }
  }

  // ==================== 4. SPECIAL-CARD TARGETING BANNER ====================
  function showTargetBanner(title, sub, onCancel) {
    hideCardDetail(false);
    document.body.classList.add("is-targeting-mode");
    const banner = $("mobile-target-banner");
    if (!banner) return;
    $("mtb-title").textContent = title || "請選擇目標";
    $("mtb-sub").textContent = sub || "點擊發光的戰列或單位";
    const cancelBtn = $("btn-mtb-cancel");
    if (cancelBtn) {
      cancelBtn.classList.toggle("hidden", typeof onCancel !== "function");
      cancelBtn.onclick = typeof onCancel === "function"
        ? ev => {
            ev.stopPropagation();
            hideTargetBanner();
            onCancel();
          }
        : null;
    }
    banner.classList.remove("hidden");
  }

  function hideTargetBanner() {
    document.body.classList.remove("is-targeting-mode");
    const banner = $("mobile-target-banner");
    if (banner) banner.classList.add("hidden");
  }

  // ==================== 5. GESTURES, NAV BUTTONS & LIFECYCLE ====================
  function bindMobileGestures() {
    // Handle downward drag to dismiss Bottom Sheet (preserves selected hand card per Section 7.4!)
    const handle = $("mobile-sheet-handle");
    const sheet = $("mobile-card-sheet");
    if (handle && sheet) {
      handle.addEventListener("touchstart", ev => {
        if (!ev.touches || !ev.touches.length) return;
        if (ev.target && ev.target.closest("button")) return;
        handleTouchStartY = ev.touches[0].clientY;
        handleDragDeltaY = 0;
        sheet.style.transition = "none";
      }, { passive: true });

      handle.addEventListener("touchmove", ev => {
        if (!handleTouchStartY || !ev.touches || !ev.touches.length) return;
        const dy = Math.max(0, ev.touches[0].clientY - handleTouchStartY);
        handleDragDeltaY = dy;
        sheet.style.transform = `translateY(${dy}px)`;
      }, { passive: true });

      handle.addEventListener("touchend", () => {
        if (!handleTouchStartY) return;
        sheet.style.transition = "";
        if (handleDragDeltaY > 52) {
          hideCardDetail(false); // Preserve selected hand card!
        } else {
          sheet.style.transform = "";
        }
        handleTouchStartY = 0;
        handleDragDeltaY = 0;
      });
    }

    // Horizontal swipe on Bottom Sheet body & Landscape Pane body to switch cards (Section 7.2 & 7.5)
    [$("mobile-sheet-body"), $("mlp-body")].forEach(bodyEl => {
      if (!bodyEl) return;
      bodyEl.addEventListener("touchstart", ev => {
        if (!ev.touches || ev.touches.length !== 1) return;
        const x = ev.touches[0].clientX;
        // Avoid Safari edge back/forward swipe conflict
        if (x < 20 || x > window.innerWidth - 20) {
          swipeStartX = 0;
          return;
        }
        swipeStartX = x;
        swipeStartY = ev.touches[0].clientY;
        swipeLock = null;
        swipeDeltaX = 0;
      }, { passive: true });

      bodyEl.addEventListener("touchmove", ev => {
        if (!swipeStartX || !ev.touches || ev.touches.length !== 1) return;
        const dx = ev.touches[0].clientX - swipeStartX;
        const dy = ev.touches[0].clientY - swipeStartY;
        if (!swipeLock && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
          swipeLock = Math.abs(dx) > Math.abs(dy) * 1.25 ? "h" : "v";
        }
        if (swipeLock === "h") {
          swipeDeltaX = dx;
        }
      }, { passive: true });

      bodyEl.addEventListener("touchend", () => {
        if (swipeLock === "h" && Math.abs(swipeDeltaX) >= 38) {
          stepBrowser(swipeDeltaX < 0 ? 1 : -1);
        }
        swipeStartX = 0;
        swipeStartY = 0;
        swipeLock = null;
        swipeDeltaX = 0;
      });
    });

    // Prev / Next arrow buttons
    const bindBtn = (id, fn) => {
      const el = $(id);
      if (el) el.addEventListener("click", ev => { ev.stopPropagation(); fn(); });
    };
    bindBtn("ms-prev", () => stepBrowser(-1));
    bindBtn("ms-next", () => stepBrowser(1));
    bindBtn("mlp-prev", () => stepBrowser(-1));
    bindBtn("mlp-next", () => stepBrowser(1));
    bindBtn("ms-close-top", () => hideCardDetail(false)); // Preserve selection on close
    bindBtn("btn-mlp-close", () => hideCardDetail(false));
    bindBtn("ms-expand-toggle", () => {
      browser.isExpanded = !browser.isExpanded;
      const sh = $("mobile-card-sheet");
      if (sh) sh.classList.toggle("is-expanded", browser.isExpanded);
    });

    const backdrop = $("mobile-sheet-backdrop");
    if (backdrop) {
      backdrop.addEventListener("click", () => hideCardDetail(false)); // Preserve selected card per Section 7.4
    }

    // Immersion & Zoom quick buttons
    bindBtn("btn-toggle-immersion", () => setImmersionMode(!immersionMode, true));
    bindBtn("btn-board-zoom", () => {
      const order = ["100", "125", "150"];
      const next = order[(order.indexOf(boardZoom) + 1) % order.length];
      setBoardZoom(next);
    });
    document.querySelectorAll("#set-zoom-group [data-zoom]").forEach(btn => {
      btn.addEventListener("click", () => setBoardZoom(btn.dataset.zoom));
    });
    const autoColCb = $("set-auto-collapse-hand");
    if (autoColCb) {
      autoColCb.checked = autoCollapseOnAi;
      autoColCb.addEventListener("change", () => setAutoCollapseOnAi(autoColCb.checked));
    }

    // Landscape quick buttons
    bindBtn("ls-btn-ai-grave", () => window.GwentUI && window.GwentUI.openGrave("ai"));
    bindBtn("ls-btn-player-grave", () => window.GwentUI && window.GwentUI.openGrave("player"));
    bindBtn("ls-btn-log", () => {
      const logModal = $("log-modal");
      if (logModal) logModal.classList.remove("hidden");
    });

    // iOS Safari lifecycle
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        if (window.GwentUI && typeof window.GwentUI.saveSnapshot === "function") {
          window.GwentUI.saveSnapshot();
        }
      }
    });

    window.addEventListener("popstate", () => {
      const inspectModal = $("inspect-modal");
      if (inspectModal && !inspectModal.classList.contains("hidden")) {
        const btn = $("btn-close-inspect");
        if (btn) btn.click();
        return;
      }
      for (const id of ["full-hand-modal", "log-modal", "rules-modal", "settings-modal", "tools-modal", "pass-modal"]) {
        const el = $(id);
        if (el && !el.classList.contains("hidden")) {
          el.classList.add("hidden");
          return;
        }
      }
      if (browser.open) hideCardDetail(false);
    });
  }

  function pushModalHistoryState(tag) {
    try {
      if (window.history && typeof window.history.pushState === "function") {
        window.history.pushState({ gwentModal: tag || true }, "");
      }
    } catch (e) {}
  }

  window.GWENT_MOBILE = {
    getViewportMode,
    syncViewportMetrics,
    openCardBrowser,
    showCardDetail,
    hideCardDetail,
    syncFromInspector,
    showTargetBanner,
    hideTargetBanner,
    pushModalHistoryState,
    setImmersionMode,
    isImmersionMode: () => immersionMode,
    setBoardZoom,
    getBoardZoom: () => boardZoom,
    onTurnSideChanged,
    isDetailOpen: () => browser.open
  };

  loadMobilePrefs();
  syncViewportMetrics();
  applyImmersionUI();
  applyBoardZoomUI();
  window.addEventListener("resize", syncViewportMetrics, { passive: true });
  window.addEventListener("orientationchange", () => {
    setTimeout(syncViewportMetrics, 60);
    setTimeout(syncViewportMetrics, 260);
  }, { passive: true });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", syncViewportMetrics, { passive: true });
  }
  document.addEventListener("DOMContentLoaded", () => {
    syncViewportMetrics();
    applyImmersionUI();
    applyBoardZoomUI();
    bindMobileGestures();
  });
})();
