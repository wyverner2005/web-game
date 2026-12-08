"use strict";

/**
 * GWENT v2.1 — Shared Card Quick Info Component
 * Witcher 3 / Standalone GWENT inspired parchment tooltip with dark-wood header,
 * crimson keywords, active effect status, real-time power prediction, and smart viewport positioning.
 * Guarantees at most ONE popover is visible at any time; hover is strictly read-only.
 */
window.GwentQuickInfo = (function () {
  const DATA = window.GWENT_DATA;

  let popoverEl = null;
  let currentPayload = null;
  let isPinned = false;
  let hideTimer = null;
  let onInspectCb = null;
  let onActionCb = null;
  let onCloseCb = null;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatSigned(n) {
    return n > 0 ? `+${n}` : String(n);
  }

  function ensureEl() {
    if (popoverEl) return popoverEl;
    popoverEl = document.getElementById("card-quick-info");
    if (!popoverEl) return null;

    popoverEl.addEventListener("mouseenter", () => {
      cancelHide();
    });
    popoverEl.addEventListener("mouseleave", () => {
      if (!isPinned) scheduleHide(140);
    });
    popoverEl.addEventListener("click", ev => {
      ev.stopPropagation();
    });

    return popoverEl;
  }

  function cancelHide() {
    if (hideTimer) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
  }

  function scheduleHide(delayMs = 130) {
    cancelHide();
    if (isPinned) return;
    hideTimer = setTimeout(() => {
      hideTimer = null;
      if (!isPinned) hide(true);
    }, delayMs);
  }

  function computeAbilityStatus(payload) {
    const { def, state, side, rowKey, cardObj, isDecoy, effectiveStrength } = payload;
    if (!def) return null;
    if (isDecoy) {
      return { text: "誘餌替身（戰力固定為 0，留在場上）", tone: "neutral" };
    }
    if (def.hero) {
      return { text: "英雄免疫生效中（不受天氣、號角、灼燒與士氣影響）", tone: "gold" };
    }
    if (def.type !== "unit") {
      if (def.type === "weather" && state) {
        if (def.weatherType === "clear") {
          const anyW = !!(state.weather.frost || state.weather.fog || state.weather.rain);
          return anyW
            ? { text: "場上存在惡劣天氣，打出後將全部清除", tone: "buff" }
            : { text: "目前場上晴朗，無天氣可清除", tone: "neutral" };
        }
        const active = !!state.weather[def.weatherType];
        return active
          ? { text: "此天氣效果已於場上生效中", tone: "debuff" }
          : { text: "打出後立即影響雙方對應戰列", tone: "neutral" };
      }
      if (def.type === "leader" && state && side) {
        const used = state.players[side].leaderUsed;
        return used
          ? { text: "本場領袖能力已使用完畢", tone: "neutral" }
          : { text: "領袖能力尚未使用（每場限一次）", tone: "gold" };
      }
      return null;
    }

    // Unit on board: summarize exact active modifiers
    if (state && side && rowKey && cardObj) {
      const E = window.GwentEngine;
      const eff = effectiveStrength !== undefined && effectiveStrength !== null
        ? effectiveStrength
        : (E ? E.getCardEffectiveStrength(state, side, rowKey, cardObj) : def.strength);
      const parts = [];
      const row = state.players[side].rows[rowKey];

      if (E && E.isRowWeathered(state, rowKey) && def.strength > 1) {
        parts.push("天氣降至 1");
      }
      if (def.abilities.includes("bond") && def.bondGroup && row) {
        const cnt = row.cards.filter(c => !c.isDecoy && DATA.getCardDef(c.cardId)?.bondGroup === def.bondGroup).length;
        if (cnt >= 2) parts.push(`緊密連結 ×${cnt} 生效`);
        else parts.push("緊密連結待觸發（需同列同名）");
      }
      if (row) {
        const moraleOthers = row.cards.filter(c => c.uid !== cardObj.uid && !c.isDecoy && DATA.getCardDef(c.cardId)?.abilities.includes("morale")).length;
        if (moraleOthers > 0) parts.push(`士氣 +${moraleOthers}`);
      }
      if (E && E.getRowHornActive(state, side, rowKey)) {
        const isSelfHornOnly = def.abilities.includes("unit_horn") && !row.hornCard && !row.leaderHorn &&
          !row.cards.some(c => c.uid !== cardObj.uid && !c.isDecoy && DATA.getCardDef(c.cardId)?.abilities.includes("unit_horn"));
        if (!isSelfHornOnly) parts.push("指揮號角 ×2 生效");
      }

      if (parts.length === 0) {
        return { text: `目前戰力 ${eff}（無額外加減益）`, tone: "neutral" };
      }
      const tone = eff > def.strength ? "buff" : (eff < def.strength ? "debuff" : "neutral");
      return { text: parts.join("・"), tone };
    }

    return null;
  }

  function buildQuickInfoHtml(payload) {
    const def = payload.def;
    const eff = payload.effectiveStrength !== undefined && payload.effectiveStrength !== null
      ? payload.effectiveStrength
      : null;
    const rowInfo = DATA.ROWS[def.row];
    const typeLabel = def.hero
      ? `英雄・${rowInfo ? rowInfo.nameZh : ""}`
      : def.type === "unit"
      ? `${rowInfo ? rowInfo.nameZh : "單位"}`
      : def.type === "leader"
      ? "領袖牌"
      : def.type === "weather"
      ? "天氣牌"
      : "特殊牌";

    let strPillHtml = "";
    if (def.type === "unit" && !payload.isDecoy) {
      const shown = eff !== null ? eff : def.strength;
      let cls = "";
      if (def.hero) cls = "hero";
      else if (shown > def.strength) cls = "buffed";
      else if (shown < def.strength) cls = "debuffed";
      strPillHtml = `<span class="qi-str-badge ${cls}">${shown}</span>`;
    }

    const strengthDetail = (def.type === "unit" && !payload.isDecoy)
      ? (eff !== null && eff !== def.strength
          ? `基礎戰力 <strong>${def.strength}</strong> → 目前實際 <strong>${eff}</strong>`
          : `基礎戰力 <strong>${def.strength}</strong>`)
      : (def.type === "leader" ? "領袖技能（每場一次）" : "功能卡牌");

    const abList = DATA.getAbilityListForCard(def);
    const abilitiesHtml = abList.length
      ? abList.map(ab => `
          <div class="qi-ab-row">
            <img src="${ab.icon}" alt="" class="qi-ab-icon" width="20" height="20" decoding="async">
            <div class="qi-ab-text">
              <span class="qi-keyword">${escapeHtml(ab.nameZh)}</span>：${escapeHtml(ab.descZh)}
            </div>
          </div>
        `).join("")
      : `<div class="qi-ab-plain">一般單位，無額外特殊能力，純粹提供戰列基礎戰力。</div>`;

    const statusObj = computeAbilityStatus(payload);
    const statusHtml = statusObj
      ? `<div class="qi-status tone-${statusObj.tone}">${escapeHtml(statusObj.text)}</div>`
      : "";

    // Power prediction block (when available)
    let predHtml = "";
    const prev = payload.preview;
    if (prev) {
      if (!prev.ok) {
        predHtml = `<div class="qi-pred qi-pred-err">無法打出：${escapeHtml(prev.reason || "")}</div>`;
      } else {
        const myCls = prev.myDelta > 0 ? "is-pos" : prev.myDelta < 0 ? "is-neg" : "";
        const oppCls = prev.oppDelta < 0 ? "is-pos" : prev.oppDelta > 0 ? "is-neg" : "";
        const diffD = prev.diffAfter - prev.diffBefore;
        const diffCls = diffD > 0 ? "is-pos" : diffD < 0 ? "is-neg" : "";

        let scorchNote = "";
        if (prev.scorchTargets && prev.scorchTargets.length > 0) {
          const victims = prev.scorchTargets.map(t => {
            const d = DATA.getCardDef(t.cardId);
            return `${t.side === "player" ? "我方" : "敵方"}「${d ? d.nameZh : ""}」(${t.str})`;
          }).join("、");
          scorchNote = `<div class="qi-pred-warn">🔥 預計摧毀：${escapeHtml(victims)}</div>`;
        }
        const notesHtml = prev.notes && prev.notes.length
          ? `<div class="qi-pred-note">${escapeHtml(prev.notes[0])}</div>`
          : "";

        predHtml = `
          <div class="qi-pred">
            <div class="qi-pred-grid">
              <span>我方 <strong class="${myCls}">${prev.myBefore}→${prev.myAfter} (${formatSigned(prev.myDelta)})</strong></span>
              <span>敵方 <strong class="${oppCls}">${prev.oppBefore}→${prev.oppAfter} (${formatSigned(prev.oppDelta)})</strong></span>
            </div>
            <div class="qi-pred-diff">戰力差：<strong class="${diffCls}">${formatSigned(prev.diffBefore)} → ${formatSigned(prev.diffAfter)}</strong></div>
            ${scorchNote}
            ${notesHtml}
          </div>
        `;
      }
    }

    const actionHtml = payload.actionLabel
      ? `<button type="button" class="qi-btn-primary" id="qi-action-btn" ${payload.actionDisabled ? "disabled" : ""}>${escapeHtml(payload.actionLabel)}</button>`
      : "";

    return `
      <div class="qi-header">
        <div class="qi-header-left">
          ${strPillHtml}
          <div class="qi-title-wrap">
            <div class="qi-name">${escapeHtml(def.nameZh)}</div>
            <div class="qi-type">${escapeHtml(typeLabel)}</div>
          </div>
        </div>
        ${isPinned ? `<button type="button" class="qi-close-btn" id="qi-close-btn" aria-label="關閉介紹">✕</button>` : ""}
      </div>
      <div class="qi-body">
        <div class="qi-meta-line">${strengthDetail}</div>
        ${statusHtml}
        <div class="qi-abilities">${abilitiesHtml}</div>
        ${predHtml}
        <div class="qi-footer">
          ${actionHtml}
          <button type="button" class="qi-btn-inspect" id="qi-inspect-btn">放大檢視</button>
        </div>
      </div>
    `;
  }

  function positionPopover(anchorEl) {
    const el = ensureEl();
    if (!el || !anchorEl) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 10;
    const gap = 12;

    // On narrow mobile screens, anchor neatly as a bottom/center floating parchment card above bottom bar
    if (vw < 720) {
      el.style.width = `${Math.min(340, vw - 20)}px`;
      const rect = anchorEl.getBoundingClientRect();
      const popH = el.offsetHeight || 220;
      let top = rect.top - popH - 10;
      if (top < 44) {
        top = Math.min(vh - popH - 68, rect.bottom + 10);
      }
      top = Math.max(42, Math.min(vh - popH - 64, top));
      const left = Math.round((vw - el.offsetWidth) / 2);
      el.style.left = `${left}px`;
      el.style.top = `${top}px`;
      return;
    }

    const rect = anchorEl.getBoundingClientRect();
    const popW = el.offsetWidth || 310;
    const popH = el.offsetHeight || 240;

    // Prefer side placement (right or left) so card & target rows stay unobstructed!
    let left;
    let top;

    const spaceRight = vw - rect.right - margin;
    const spaceLeft = rect.left - margin;
    const spaceTop = rect.top - margin;
    const spaceBottom = vh - rect.bottom - margin;

    const isHandCard = anchorEl.classList && anchorEl.classList.contains("hand-card");

    if (isHandCard) {
      // Anchor cleanly above .hand-zone so it never obscures .hand-zone-header sort buttons or the card itself,
      // and offset horizontally beside the card (preferring right, then left) so the center directly above remains clickable.
      const handZone = anchorEl.closest(".hand-zone");
      const hzRect = handZone ? handZone.getBoundingClientRect() : rect;
      top = hzRect.top - popH - 10;
      if (top < 44) top = Math.max(44, rect.top - popH - 8);

      const colLeft = handZone ? Math.max(margin, hzRect.left) : margin;
      const colRight = handZone ? Math.min(vw - margin, hzRect.right) : vw - margin;

      if (rect.right + gap + popW <= colRight) {
        left = rect.right + gap;
      } else if (rect.left - gap - popW >= colLeft) {
        left = rect.left - gap - popW;
      } else {
        left = rect.left + rect.width / 2 - popW / 2;
      }
      left = Math.max(margin, Math.min(vw - popW - margin, left));
    } else if (spaceRight >= popW + gap) {
      left = rect.right + gap;
      top = rect.top + rect.height / 2 - popH / 2;
    } else if (spaceLeft >= popW + gap) {
      left = rect.left - popW - gap;
      top = rect.top + rect.height / 2 - popH / 2;
    } else if (spaceTop >= popH + gap) {
      left = rect.left + rect.width / 2 - popW / 2;
      top = rect.top - popH - gap;
    } else if (spaceBottom >= popH + gap) {
      left = rect.left + rect.width / 2 - popW / 2;
      top = rect.bottom + gap;
    } else {
      left = Math.max(margin, vw - popW - margin);
      top = Math.max(46, Math.min(vh - popH - margin, rect.top));
    }

    left = Math.max(margin, Math.min(vw - popW - margin, left));
    top = Math.max(44, Math.min(vh - popH - margin, top));

    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
  }

  function show(anchorEl, payload, opts = {}) {
    const el = ensureEl();
    if (!el || !payload || !payload.def) return;
    cancelHide();

    // If pinned to another card and this is only a hover event, do NOT steal focus from pinned card!
    if (isPinned && !opts.pin && !opts.force) {
      return;
    }

    isPinned = !!opts.pin;
    currentPayload = Object.assign({ anchorEl }, payload);
    onInspectCb = typeof payload.onInspect === "function" ? payload.onInspect : null;
    onActionCb = typeof payload.onAction === "function" ? payload.onAction : null;
    onCloseCb = typeof payload.onClose === "function" ? payload.onClose : null;

    el.innerHTML = buildQuickInfoHtml(currentPayload);
    el.classList.toggle("is-pinned", isPinned);
    el.classList.remove("hidden");

    const closeBtn = el.querySelector("#qi-close-btn");
    if (closeBtn) {
      closeBtn.addEventListener("click", ev => {
        ev.stopPropagation();
        const cb = onCloseCb;
        hide(true);
        if (cb) cb();
      });
    }

    const inspectBtn = el.querySelector("#qi-inspect-btn");
    if (inspectBtn) {
      inspectBtn.addEventListener("click", ev => {
        ev.stopPropagation();
        const cb = onInspectCb;
        hide(true);
        if (cb) cb();
      });
    }

    const actionBtn = el.querySelector("#qi-action-btn");
    if (actionBtn) {
      actionBtn.addEventListener("click", ev => {
        ev.stopPropagation();
        const cb = onActionCb;
        if (cb) cb();
      });
    }

    positionPopover(anchorEl);
  }

  function hide(force = false) {
    cancelHide();
    if (isPinned && !force) return;
    isPinned = false;
    currentPayload = null;
    onInspectCb = null;
    onActionCb = null;
    onCloseCb = null;
    if (popoverEl) {
      popoverEl.classList.add("hidden");
      popoverEl.classList.remove("is-pinned");
    }
  }

  function isVisible() {
    return !!(popoverEl && !popoverEl.classList.contains("hidden"));
  }

  function getPinnedState() {
    return isPinned;
  }

  function reposition() {
    if (isVisible() && currentPayload && currentPayload.anchorEl) {
      positionPopover(currentPayload.anchorEl);
    }
  }

  return {
    show,
    hide,
    scheduleHide,
    cancelHide,
    isVisible,
    isPinned: getPinnedState,
    reposition
  };
})();
