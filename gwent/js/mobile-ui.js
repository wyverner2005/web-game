"use strict";

/**
 * GWENT v2.2 — Mobile Immersion UI Controller (js/mobile-ui.js)
 * Manages:
 * 1. Viewport mode detection (desktop | mobile-portrait | mobile-landscape)
 *    + iOS Safari dynamic visualViewport height (--app-vh) without resetting match state.
 * 2. Unified Touch Card Detail UI:
 *    - Mobile Portrait: Collapsible Parchment Bottom Sheet (swipe-down to dismiss).
 *    - Mobile Landscape: Collapsible Right Parchment Side Panel.
 * 3. Special-card targeting banner with clear Cancel button & dimmed illegal targets.
 * 4. iOS Safari lifecycle polish (popstate back-button modal close, visibilitychange auto-save).
 */
(function () {
  const DATA = window.GWENT_DATA;
  const $ = id => document.getElementById(id);

  let currentDetail = null;
  let sheetTouchStartY = 0;
  let sheetDragDeltaY = 0;
  let lastMode = "";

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

  // ==================== 1. VIEWPORT MODE & iOS SAFARI HEIGHT ====================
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
      // Preserve active card detail seamlessly across portrait <-> landscape rotation!
      if (currentDetail) {
        if (mode === "desktop") {
          hideCardDetail(false);
        } else {
          renderCardDetail(currentDetail);
        }
      }
      // Never restart game or lose selection on rotation
      if (prevMode && window.GwentEffects && typeof window.GwentEffects.resizeCanvas === "function") {
        try { window.GwentEffects.resizeCanvas(); } catch (e) {}
      }
    }
  }

  // ==================== 2. UNIFIED TOUCH CARD DETAIL (SHEET + LANDSCAPE PANE) ====================
  function computeBoardBuffSources(payload) {
    const { def, state, side, rowKey, cardObj, effectiveStrength, isDecoy } = payload;
    if (!def || def.type !== "unit" || isDecoy || !state || !side || !rowKey) return [];
    const sources = [];
    if (def.hero) {
      sources.push("英雄免疫天氣與增益");
      return sources;
    }
    const row = state.players[side] && state.players[side].rows[rowKey];
    if (!row) return sources;

    // Weather
    const weatherMap = { close: "frost", ranged: "fog", siege: "rain" };
    const wKey = weatherMap[rowKey];
    if (wKey && state.weather && state.weather[wKey]) {
      const wNames = { frost: "刺骨冰霜（降為 1）", fog: "蔽日濃霧（降為 1）", rain: "傾盆大雨（降為 1）" };
      sources.push(wNames[wKey]);
    }
    // Tight Bond
    if (def.abilities && def.abilities.includes("tight_bond")) {
      const sameCount = row.cards.filter(c => {
        const d = DATA.getCardDef(c.cardId);
        return d && !c.isDecoy && d.bondGroup && d.bondGroup === def.bondGroup;
      }).length;
      if (sameCount > 1) sources.push(`緊密連結 ×${sameCount}`);
    }
    // Morale Boost
    const moraleCount = row.cards.filter(c => {
      if (cardObj && c.uid === cardObj.uid) return false;
      const d = DATA.getCardDef(c.cardId);
      return d && !c.isDecoy && d.abilities && d.abilities.includes("morale");
    }).length;
    if (moraleCount > 0) sources.push(`士氣提升 +${moraleCount}`);
    // Commander's Horn / Dandelion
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

  function buildDetailMarkup(payload) {
    const { def, effectiveStrength, isDecoy, preview, canPlay, reason } = payload;
    const rowInfo = DATA.ROWS[def.row];
    const abList = DATA.getAbilityListForCard(def);

    let strText = "";
    if (def.type === "unit" && !isDecoy) {
      const eff = effectiveStrength !== null && effectiveStrength !== undefined ? effectiveStrength : def.strength;
      strText = eff !== def.strength ? `目前戰力 ${eff}（原始 ${def.strength}）` : `戰力 ${def.strength}`;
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

    const buffs = computeBoardBuffSources(payload);
    const buffHtml = buffs.length
      ? `<div class="ms-buff-chips">${buffs.map(b => `<span class="ms-buff-chip">${escapeHtml(b)}</span>`).join("")}</div>`
      : "";

    const abHtml = abList.length
      ? abList.map(ab => `
          <div class="ms-ab-item">
            <img src="${resolveAsset(ab.icon)}" alt="" width="18" height="18" decoding="async">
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
          <div class="ms-title-row">
            <h3 class="ms-card-name">${escapeHtml(def.nameZh)}</h3>
            <button type="button" class="ms-close-inline" data-ms-close="1" aria-label="收合介紹">✕</button>
          </div>
          <div class="ms-meta-line">${escapeHtml(metaParts.join("｜"))}</div>
          ${predHtml}
          ${buffHtml}
        </div>
      </div>
      <div class="ms-abilities">${abHtml}</div>
    `;
  }

  function renderCardDetail(payload) {
    const mode = getViewportMode();
    if (mode === "desktop" || !payload || !payload.def) {
      hideCardDetail(false);
      return;
    }

    currentDetail = payload;
    const bodyHtml = buildDetailMarkup(payload);

    // Actions HTML
    const actions = [];
    if (typeof payload.onInspect === "function") {
      actions.push(`<button type="button" class="ms-btn-inspect" data-ms-inspect="1">放大檢視</button>`);
    }
    if (payload.actionLabel && typeof payload.onAction === "function") {
      actions.push(`<button type="button" class="ms-btn-play" data-ms-play="1" ${payload.actionDisabled ? "disabled" : ""}>${escapeHtml(payload.actionLabel)}</button>`);
    }
    const actionsHtml = actions.join("");

    const sheet = $("mobile-card-sheet");
    const backdrop = $("mobile-sheet-backdrop");
    const pane = $("mobile-landscape-pane");

    if (mode === "mobile-portrait") {
      if (pane) pane.classList.add("is-collapsed");
      if (sheet) {
        $("mobile-sheet-body").innerHTML = bodyHtml;
        $("mobile-sheet-actions").innerHTML = actionsHtml;
        sheet.style.transform = "";
        sheet.classList.remove("hidden");
        if (backdrop) backdrop.classList.remove("hidden");
        bindDetailButtons(sheet);
      }
    } else if (mode === "mobile-landscape") {
      if (sheet) sheet.classList.add("hidden");
      if (backdrop) backdrop.classList.add("hidden");
      if (pane) {
        $("mlp-badge").textContent = payload.badge || "卡牌能力";
        $("mlp-body").innerHTML = bodyHtml;
        $("mlp-actions").innerHTML = actionsHtml;
        pane.classList.remove("is-collapsed");
        bindDetailButtons(pane);
      }
    }
  }

  function bindDetailButtons(container) {
    const closeBtn = container.querySelector("[data-ms-close]");
    if (closeBtn) {
      closeBtn.addEventListener("click", ev => {
        ev.stopPropagation();
        hideCardDetail(true);
      });
    }
    const inspBtn = container.querySelector("[data-ms-inspect]");
    if (inspBtn) {
      inspBtn.addEventListener("click", ev => {
        ev.stopPropagation();
        const cb = currentDetail && currentDetail.onInspect;
        if (typeof cb === "function") cb();
      });
    }
    const playBtn = container.querySelector("[data-ms-play]");
    if (playBtn) {
      playBtn.addEventListener("click", ev => {
        ev.stopPropagation();
        const cb = currentDetail && currentDetail.onAction;
        if (typeof cb === "function") {
          hideCardDetail(false);
          cb();
        }
      });
    }
  }

  function hideCardDetail(clearSelectionToo) {
    currentDetail = null;
    const sheet = $("mobile-card-sheet");
    const backdrop = $("mobile-sheet-backdrop");
    const pane = $("mobile-landscape-pane");
    if (sheet) {
      sheet.classList.add("hidden");
      sheet.style.transform = "";
    }
    if (backdrop) backdrop.classList.add("hidden");
    if (pane) pane.classList.add("is-collapsed");

    if (clearSelectionToo && window.GwentUI && typeof window.GwentUI.clearSelection === "function") {
      window.GwentUI.clearSelection();
    }
  }

  // ==================== 3. SPECIAL-CARD TARGETING BANNER ====================
  function showTargetBanner(title, sub, onCancel) {
    hideCardDetail(false); // Auto-collapse detail sheet so all 6 rows are unobstructed!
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

  // ==================== 4. SWIPE-DOWN GESTURE & LIFECYCLE ====================
  function bindMobileGestures() {
    const handle = $("mobile-sheet-handle");
    const sheet = $("mobile-card-sheet");
    if (handle && sheet) {
      handle.addEventListener("touchstart", ev => {
        if (!ev.touches || !ev.touches.length) return;
        sheetTouchStartY = ev.touches[0].clientY;
        sheetDragDeltaY = 0;
        sheet.style.transition = "none";
      }, { passive: true });

      handle.addEventListener("touchmove", ev => {
        if (!ev.touches || !ev.touches.length) return;
        const dy = Math.max(0, ev.touches[0].clientY - sheetTouchStartY);
        sheetDragDeltaY = dy;
        sheet.style.transform = `translateY(${dy}px)`;
      }, { passive: true });

      handle.addEventListener("touchend", () => {
        sheet.style.transition = "";
        if (sheetDragDeltaY > 56) {
          hideCardDetail(true);
        } else {
          sheet.style.transform = "";
        }
        sheetDragDeltaY = 0;
      });
    }

    const backdrop = $("mobile-sheet-backdrop");
    if (backdrop) {
      backdrop.addEventListener("click", () => hideCardDetail(true));
    }

    const mlpClose = $("btn-mlp-close");
    if (mlpClose) {
      mlpClose.addEventListener("click", () => hideCardDetail(true));
    }

    // Landscape quick buttons (Enemy Grave / Player Grave / Log)
    const lsAiGrave = $("ls-btn-ai-grave");
    const lsPlGrave = $("ls-btn-player-grave");
    const lsLog = $("ls-btn-log");
    if (lsAiGrave) lsAiGrave.addEventListener("click", () => window.GwentUI && window.GwentUI.openGrave("ai"));
    if (lsPlGrave) lsPlGrave.addEventListener("click", () => window.GwentUI && window.GwentUI.openGrave("player"));
    if (lsLog) lsLog.addEventListener("click", () => {
      const logModal = $("log-modal");
      if (logModal) logModal.classList.remove("hidden");
    });

    // iOS Safari visibilitychange auto-save & audio unlock
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        if (window.GwentUI && typeof window.GwentUI.saveSnapshot === "function") {
          window.GwentUI.saveSnapshot();
        }
      }
    });

    // Browser back button closes top-most open modal cleanly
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
      if (currentDetail) hideCardDetail(true);
    });
  }

  function pushModalHistoryState(tag) {
    try {
      if (window.history && typeof window.history.pushState === "function") {
        window.history.pushState({ gwentModal: tag || true }, "");
      }
    } catch (e) {}
  }

  // Expose public API for ui.js
  window.GWENT_MOBILE = {
    getViewportMode,
    syncViewportMetrics,
    showCardDetail: renderCardDetail,
    hideCardDetail,
    showTargetBanner,
    hideTargetBanner,
    pushModalHistoryState,
    isDetailOpen: () => !!currentDetail
  };

  // Init immediately & listen for resize / orientationchange / visualViewport
  syncViewportMetrics();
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
    bindMobileGestures();
  });
})();
