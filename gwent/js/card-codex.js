"use strict";

/**
 * GWENT v2.4 — Modular Card Codex Framework (js/card-codex.js)
 * Reusable @game specification modules:
 *  1. CardDataAdapter   — Normalizes game-specific cards into CodexCardItem
 *  2. SelectionController — Multi-select / single-select state synced across Catalog & Viewer
 *  3. ContextActions    — Context-aware legal actions (mulligan, hand, board, grave, medic, leader, deck, log)
 *  4. CardCatalog       — Full-page mobile list/grid catalog with search, filters, sort & scroll retention
 *  5. CardViewer        — Card Viewer 2.0 (mobile vertical dual-swipe / desktop side-by-side + keyboard)
 */
window.CardCodex = (function () {
  const DATA = window.GWENT_DATA;
  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function resolveAsset(path) {
    if (!path) return "";
    if (window.GwentImage) return window.GwentImage.resolve(path);
    return (window.GWENT_ASSETS && window.GWENT_ASSETS[path]) || path;
  }

  function cardImgAttrs(item, opts) {
    if (window.GwentImage && item && item.def) {
      return window.GwentImage.cardImgAttrs(item.def, opts);
    }
    const size = opts && opts.size === "full" ? "full" : "thumb";
    const url = resolveAsset(size === "full" ? item.fullUrl : item.thumbUrl);
    const loading = opts && (opts.priority === "high" || opts.priority === "eager") ? "eager" : "lazy";
    return `src="${esc(url)}" loading="${loading}" decoding="async"`;
  }

  function formatSigned(n) {
    const num = Number(n) || 0;
    return num > 0 ? `+${num}` : `${num}`;
  }

  function isMobileViewport() {
    return window.innerWidth < 900;
  }

  // ==================== 1. SELECTION CONTROLLER ====================
  class SelectionController {
    constructor(opts = {}) {
      this.mode = opts.mode || "none"; // 'none' | 'multi' | 'single'
      this.maxSelect = typeof opts.maxSelect === "number" ? opts.maxSelect : Infinity;
      this.selectedIds = new Set(opts.initialSelected || []);
      this.listeners = new Set();
      this.onLimitReached = typeof opts.onLimitReached === "function" ? opts.onLimitReached : null;
    }

    setMaxSelect(n) {
      this.maxSelect = typeof n === "number" ? Math.max(0, n) : Infinity;
      if (this.selectedIds.size > this.maxSelect) {
        const kept = Array.from(this.selectedIds).slice(0, this.maxSelect);
        this.selectedIds = new Set(kept);
      }
      this._emit();
    }

    pruneToValidIds(validIdList) {
      const valid = new Set(validIdList);
      let changed = false;
      for (const id of Array.from(this.selectedIds)) {
        if (!valid.has(id)) {
          this.selectedIds.delete(id);
          changed = true;
        }
      }
      if (changed) this._emit();
    }

    isSelected(id) {
      return this.selectedIds.has(id);
    }

    count() {
      return this.selectedIds.size;
    }

    getSelectedIds() {
      return Array.from(this.selectedIds);
    }

    canSelectMore() {
      return this.selectedIds.size < this.maxSelect;
    }

    toggle(id) {
      if (this.mode === "none" || !id) return false;
      if (this.selectedIds.has(id)) {
        this.selectedIds.delete(id);
        this._emit();
        return false;
      }
      if (this.mode === "single") {
        this.selectedIds.clear();
        this.selectedIds.add(id);
        this._emit();
        return true;
      }
      if (this.selectedIds.size >= this.maxSelect) {
        if (this.onLimitReached) this.onLimitReached(this.maxSelect);
        return false;
      }
      this.selectedIds.add(id);
      this._emit();
      return true;
    }

    clear() {
      if (this.selectedIds.size === 0) return;
      this.selectedIds.clear();
      this._emit();
    }

    subscribe(fn) {
      if (typeof fn === "function") this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    }

    _emit() {
      const ids = this.getSelectedIds();
      for (const fn of this.listeners) {
        try { fn(ids, this); } catch (e) {}
      }
    }
  }

  // ==================== 2. CARD DATA ADAPTER (GWENT ADAPTER) ====================
  const CardDataAdapter = {
    /**
     * Converts a GWENT card definition / instance into a normalized CodexCardItem
     * using GWENT_DATA.getCanonicalCardMeta and GwentEngine.getCardStrengthBreakdown.
     */
    fromGwentCard(input) {
      const DATA = window.GWENT_DATA;
      const E = window.GwentEngine;
      if (!DATA || !input) return null;

      const def = input.def || DATA.getCardDef(input.cardId != null ? input.cardId : (input.card ? input.card.cardId : null));
      if (!def) return null;

      const meta = DATA.getCanonicalCardMeta(def);
      if (!meta) return null;

      const cardObj = input.card || input.cardObj || null;
      const instanceId = input.instanceId || (cardObj ? cardObj.uid : null) || `def_${def.id}`;
      const isDecoy = !!(input.isDecoy || (cardObj && cardObj.isDecoy));

      let breakdown = input.breakdown || null;
      let currentStrength = input.currentStrength !== undefined ? input.currentStrength : input.effectiveStrength;

      if (!breakdown && input.state && input.side && input.rowKey && cardObj && E && typeof E.getCardStrengthBreakdown === "function") {
        breakdown = E.getCardStrengthBreakdown(input.state, input.side, input.rowKey, cardObj);
        currentStrength = isDecoy ? 0 : breakdown.effective;
      }

      const weatherKey = breakdown && input.state?.weather && E && Object.keys(E.WEATHER_ROW_MAP)
        .find(key => E.WEATHER_ROW_MAP[key] === input.rowKey && input.state.weather[key]);
      const activeWeather = weatherKey ? E.WEATHER_NAMES_ZH[weatherKey] : null;

      if (currentStrength === undefined) {
        currentStrength = isDecoy ? 0 : meta.baseStrength;
      }

      return {
        instanceId,
        cardId: meta.id,
        def: meta.def,
        name: meta.nameZh,
        nameEn: meta.nameEn,
        factionId: meta.factionId,
        factionName: meta.factionNameZh,
        type: meta.type,
        row: input.rowKey || meta.row,
        nativeRow: meta.row,
        rowName: (DATA.ROWS[input.rowKey] ? DATA.ROWS[input.rowKey].nameZh : meta.rowNameZh),
        rowShort: (DATA.ROWS[input.rowKey] ? DATA.ROWS[input.rowKey].shortZh : meta.rowShortZh),
        rowIcon: (DATA.ROWS[input.rowKey] ? DATA.ROWS[input.rowKey].icon : meta.rowIcon),
        baseStrength: isDecoy ? 0 : meta.baseStrength,
        currentStrength,
        isHero: meta.isHero,
        isDecoy,
        isToken: meta.isToken,
        isNew: !!input.isNew,
        count: typeof input.count === "number" ? input.count : 1,
        abilities: meta.abilities,
        abilityIds: meta.abilityIds,
        metaTags: meta.metaTags,
        shortMetaLine: meta.shortMetaLine,
        fullAbilityText: meta.fullAbilityText,
        note: meta.noteZh,
        thumbUrl: meta.thumbUrl,
        fullUrl: meta.fullUrl,
        groupKey: input.groupKey || null,
        groupTitle: input.groupTitle || null,
        groupMeta: input.groupMeta || null,
        breakdown,
        activeWeather,
        preview: input.preview || null,
        side: input.side || null,
        rowKey: input.rowKey || null,
        cardObj,
        extra: input.extra || {}
      };
    }
  };

  // ==================== 3. CONTEXT ACTIONS HELPER ====================
  const ContextActions = {
    getActionsForItem(context, item, selectionCtrl) {
      if (!context || typeof context.getItemActions !== "function") return [];
      return context.getItemActions(item, selectionCtrl) || [];
    }
  };

  // ==================== SHARED DOM CONTAINERS ====================
  let catalogOverlayEl = null;
  let viewerOverlayEl = null;

  function ensureOverlays() {
    if (!catalogOverlayEl) {
      catalogOverlayEl = document.getElementById("card-codex-catalog");
      if (!catalogOverlayEl) {
        catalogOverlayEl = document.createElement("div");
        catalogOverlayEl.id = "card-codex-catalog";
        catalogOverlayEl.className = "codex-overlay hidden";
        catalogOverlayEl.setAttribute("role", "dialog");
        catalogOverlayEl.setAttribute("aria-modal", "true");
        document.body.appendChild(catalogOverlayEl);
      }
    }
    if (!viewerOverlayEl) {
      viewerOverlayEl = document.getElementById("card-codex-viewer");
      if (!viewerOverlayEl) {
        viewerOverlayEl = document.createElement("div");
        viewerOverlayEl.id = "card-codex-viewer";
        viewerOverlayEl.className = "codex-viewer-overlay hidden";
        viewerOverlayEl.setAttribute("role", "dialog");
        viewerOverlayEl.setAttribute("aria-modal", "true");
        document.body.appendChild(viewerOverlayEl);
      }
    }
  }

  function syncBodyLock() {
    const catOpen = catalogState.open;
    const viewOpen = viewerState.open;
    document.body.classList.toggle("is-codex-open", catOpen || viewOpen);
  }

  // ==================== INTERNAL STATE ====================
  const catalogState = {
    open: false,
    config: null,
    items: [],
    filteredItems: [],
    selection: null,
    viewMode: "list", // 'list' (圖文目錄) | 'grid' (卡圖牆)
    filtersOpen: false,
    search: "",
    rowFilter: "all",
    heroFilter: "all",
    abilityFilter: "all",
    sortBy: "default",
    savedScrollTop: 0,
    previewIndex: 0,
    pinnedPreview: false
  };

  const viewerState = {
    open: false,
    items: [],
    index: 0,
    title: "",
    fromCatalog: false,
    selection: null,
    context: null,
    onClose: null
  };

  // ==================== SHARED RENDER HELPERS ====================
  function renderStrengthBadgeHtml(item, extraClass = "codex-str-badge") {
    if (item.type !== "unit" || item.isDecoy || item.baseStrength === null) return "";
    const shown = item.currentStrength !== null && item.currentStrength !== undefined ? item.currentStrength : item.baseStrength;
    let cls = "";
    if (item.isHero) cls = "hero";
    else if (shown > item.baseStrength) cls = "buffed";
    else if (shown < item.baseStrength) cls = "debuffed";
    return `<span class="${extraClass} ${cls}">${shown}</span>`;
  }

  function renderRelatedCardsHtml(def) {
    if (!def || !DATA || typeof DATA.getRelatedCards !== "function") return "";
    const rels = DATA.getRelatedCards(def.id);
    if (!rels || rels.length === 0) return "";
    return `
      <div class="codex-related-box">
        <div class="codex-related-title">關聯卡牌與變身／召喚鏈</div>
        <div class="codex-related-chips">
          ${rels.map(r => `
            <button type="button" class="codex-related-chip" data-codex-related-id="${r.card.id}">
              <span>${esc(r.card.nameZh)}</span>
              <em>${esc(r.relationZh)}</em>
            </button>
          `).join("")}
        </div>
      </div>
    `;
  }

  function openCompleteCodex(opts = {}) {
    const allCards = Object.values(DATA.CARDS || {}).sort((a, b) => {
      const typeOrder = { leader: 0, unit: 1, special: 2, weather: 3 };
      if ((typeOrder[a.type] ?? 9) !== (typeOrder[b.type] ?? 9)) return (typeOrder[a.type] ?? 9) - (typeOrder[b.type] ?? 9);
      if (a.faction !== b.faction) return String(a.faction).localeCompare(String(b.faction));
      return (b.strength || 0) - (a.strength || 0);
    });
    const items = allCards.map(def => CardDataAdapter.fromGwentCard({
      def,
      instanceId: `codex_all_${def.id}`,
      count: def.maxCopies || 1
    }));
    openCatalog({
      contextId: "complete_codex_v3",
      title: opts.title || "GWENT v3.3.1 完整卡牌圖鑑",
      subtitle: `收錄狂獵本體、石之心與血與酒共 ${items.length} 張卡牌定義（含 ${DATA.getAllLeaders("complete").length} 位領袖、變身與召喚生成卡）`,
      items,
      allowClose: true,
      showControls: true,
      getCounterBadge: (_sel, shown) => `<span class="codex-counter-pill">顯示 ${shown} / ${items.length} 張</span>`
    });
  }

  function renderTagsHtml(item) {
    const tags = [];
    if (item.type === "leader") {
      tags.push(`<span class="codex-tag is-leader">👑 領袖</span>`);
    } else if (item.type === "unit" && item.isHero) {
      tags.push(`<span class="codex-tag is-hero"><img src="${resolveAsset("assets/icons/power_hero.webp")}" alt="">英雄單位</span>`);
    } else if (item.type === "unit") {
      tags.push(`<span class="codex-tag is-unit">⚔ 單位</span>`);
    } else if (item.type === "special") {
      tags.push(`<span class="codex-tag is-special">✦ 特殊牌</span>`);
    } else if (item.type === "weather") {
      tags.push(`<span class="codex-tag is-weather">⛈ 天氣牌</span>`);
    }
    if (item.rowName && item.type === "unit") {
      const iconHtml = item.rowIcon ? `<img src="${resolveAsset(item.rowIcon)}" alt="">` : "";
      tags.push(`<span class="codex-tag">${iconHtml}${esc(item.rowName)}</span>`);
    }
    if (item.type === "unit" && !item.isDecoy && item.baseStrength !== null) {
      if (item.currentStrength !== null && item.currentStrength !== item.baseStrength) {
        const cls = item.currentStrength > item.baseStrength ? "is-buff" : "is-debuff";
        tags.push(`<span class="codex-tag ${cls}">戰力 ${item.currentStrength}（基礎 ${item.baseStrength}）</span>`);
      } else {
        tags.push(`<span class="codex-tag">基礎戰力 ${item.baseStrength}</span>`);
      }
    }
    if (item.isDecoy) {
      tags.push(`<span class="codex-tag">誘餌替身（戰力 0）</span>`);
    }
    if (item.factionName) {
      tags.push(`<span class="codex-tag">${esc(item.factionName)}</span>`);
    }
    for (const ab of item.abilities) {
      if (ab.id === "hero" || ab.id === "agile") continue;
      tags.push(`<span class="codex-tag"><img src="${resolveAsset(ab.icon)}" alt="">${esc(ab.nameZh)}</span>`);
    }
    return tags.join("");
  }

  function renderPredictionBoxHtml(prev) {
    if (!prev) return "";
    if (!prev.ok) {
      return `<div class="codex-breakdown-inline tone-debuff">無法打出：${esc(prev.reason || "")}</div>`;
    }
    const diffD = (prev.diffAfter || 0) - (prev.diffBefore || 0);
    const tone = diffD > 0 ? "" : (diffD < 0 ? "tone-debuff" : "tone-gold");
    let extra = "";
    if (prev.scorchTargets && prev.scorchTargets.length > 0) {
      const DATA = window.GWENT_DATA;
      const victims = prev.scorchTargets.map(t => {
        const d = DATA && DATA.getCardDef(t.cardId);
        return `${t.side === "player" ? "我方" : "敵方"}「${d ? d.nameZh : ""}」(${t.str})`;
      }).join("、");
      extra += `<div>🔥 預計摧毀：${esc(victims)}</div>`;
    }
    if (prev.notes && prev.notes.length > 0) {
      extra += prev.notes.map(n => `<div>• ${esc(n)}</div>`).join("");
    }
    return `
      <div class="codex-breakdown-inline ${tone}">
        <div><strong>出牌預測：</strong>我方 ${prev.myBefore} → ${prev.myAfter} (${formatSigned(prev.myDelta)})｜敵方 ${prev.oppBefore} → ${prev.oppAfter} (${formatSigned(prev.oppDelta)})</div>
        ${extra}
      </div>
    `;
  }

  // ==================== 4. CARD CATALOG ====================
  function applyCatalogFilterAndSort() {
    const q = catalogState.search.trim().toLowerCase();
    const rowF = catalogState.rowFilter;
    const heroF = catalogState.heroFilter;
    const abF = catalogState.abilityFilter;
    const sortBy = catalogState.sortBy;

    let list = catalogState.items.filter(item => {
      if (rowF !== "all") {
        if (item.row !== rowF && item.nativeRow !== rowF) return false;
      }
      if (heroF === "hero" && !item.isHero) return false;
      if (heroF === "non_hero" && item.isHero) return false;
      if (abF !== "all") {
        if (abF === "scorch_any") {
          const hasScorch = item.abilityIds.some(a => a === "scorch" || a === "scorch_c" || a === "scorch_r" || a === "scorch_s");
          if (!hasScorch) return false;
        } else if (abF === "horn_any") {
          if (!item.abilityIds.includes("horn") && !item.abilityIds.includes("unit_horn")) return false;
        } else if (abF === "weather_any") {
          if (item.type !== "weather") return false;
        } else if (abF === "none") {
          if (item.abilities.length > 0) return false;
        } else if (!item.abilityIds.includes(abF)) {
          return false;
        }
      }
      if (q) {
        const hay = `${item.name} ${item.nameEn} ${item.rowName} ${item.factionName} ${item.fullAbilityText} ${item.note}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const rowOrder = { leader: 0, close: 1, agile: 2, ranged: 3, siege: 4, special: 5, weather: 6 };
    if (sortBy === "power_desc") {
      list = list.slice().sort((a, b) => (b.currentStrength ?? -1) - (a.currentStrength ?? -1) || (b.isHero ? 1 : 0) - (a.isHero ? 1 : 0));
    } else if (sortBy === "power_asc") {
      list = list.slice().sort((a, b) => (a.currentStrength ?? 999) - (b.currentStrength ?? 999));
    } else if (sortBy === "row") {
      list = list.slice().sort((a, b) => (rowOrder[a.row] ?? 9) - (rowOrder[b.row] ?? 9) || (b.currentStrength ?? -1) - (a.currentStrength ?? -1));
    } else if (sortBy === "name") {
      list = list.slice().sort((a, b) => a.name.localeCompare(b.name, "zh-Hant"));
    }

    catalogState.filteredItems = list;
  }

  function hasActiveFilters() {
    return !!(
      catalogState.search.trim() ||
      catalogState.rowFilter !== "all" ||
      catalogState.heroFilter !== "all" ||
      catalogState.abilityFilter !== "all" ||
      catalogState.sortBy !== "default"
    );
  }

  function renderDesktopPreviewHtml(item, idx, cfg, sel) {
    if (!item) {
      return `<div class="codex-preview-empty">移動滑鼠或點擊左側卡牌，即可在此檢視大圖與完整能力。</div>`;
    }
    const isSelectMode = Boolean(cfg.selectionMode && sel && sel.mode !== "none");
    const isChecked = isSelectMode && sel.has(item.instanceId);
    const actions = ContextActions.getActionsForItem(cfg, item, sel);
    const pinnedLabel = catalogState.pinnedPreview
      ? `<span class="codex-pin-badge">📌 已固定預覽</span>`
      : `<span class="codex-pin-badge is-hover">滑鼠預覽・點擊固定</span>`;

    const bd = item.breakdown;
    const breakdownHtml = bd && bd.steps && bd.steps.length ? `
      <div class="codex-viewer-section">
        <div class="codex-viewer-section-title">即時戰力解析</div>
        <div class="codex-breakdown-formula">${esc(bd.formulaText)}</div>
        ${bd.steps.map(st => `
          <div class="codex-breakdown-row ${st.type === "debuff" ? "is-debuff" : st.type === "buff" ? "is-buff" : ""}">
            <span>${esc(st.label)}</span>
            <strong>${esc(st.detail)}</strong>
          </div>
        `).join("")}
      </div>
    ` : "";

    const previewHtml = item.preview ? `
      <div class="codex-viewer-section">
        <div class="codex-viewer-section-title">出牌效果預測</div>
        ${renderPredictionBoxHtml(item.preview)}
      </div>
    ` : "";

    return `
      <div class="codex-preview-top">
        ${pinnedLabel}
        <button type="button" class="codex-preview-zoom-btn" data-codex-preview-zoom="${idx}">⛶ 大圖檢視</button>
      </div>
      <div class="codex-preview-art-wrap ${item.isHero ? "is-hero" : ""} ${isChecked ? "is-selected" : ""}" data-codex-preview-zoom="${idx}">
        <img ${cardImgAttrs(item, { size: "full", priority: "high", surface: "codex-preview" })} alt="${esc(item.name)}" width="280" height="402">
        ${renderStrengthBadgeHtml(item, "codex-viewer-str")}
        ${item.count > 1 ? `<span class="codex-count-badge">×${item.count}</span>` : ""}
      </div>
      <div class="codex-preview-meta">
        <h3 class="codex-preview-name">${esc(item.name)}</h3>
        ${item.nameEn ? `<div class="codex-preview-en">${esc(item.nameEn)}</div>` : ""}
        <div class="codex-tags-row">${renderTagsHtml(item)}</div>
      </div>
      ${breakdownHtml}
      ${previewHtml}
      <div class="codex-viewer-section">
        <div class="codex-viewer-section-title">完整能力說明</div>
        ${item.abilities.length
          ? item.abilities.map(ab => `
              <div class="codex-viewer-ab-row">
                <img src="${resolveAsset(ab.icon)}" alt="" width="22" height="22" decoding="async">
                <div class="codex-viewer-ab-body">
                  <strong>${esc(ab.nameZh)}</strong>：${esc(ab.descZh)}
                </div>
              </div>
            `).join("")
          : `<div class="codex-viewer-ab-body">${esc(item.fullAbilityText)}</div>`
        }
        ${item.note ? `<div class="codex-note-line">${esc(item.note)}</div>` : ""}
      </div>
      ${(isSelectMode || actions.length) ? `
        <div class="codex-preview-actions">
          ${isSelectMode ? `
            <button type="button" class="codex-footer-btn ${isChecked ? "danger" : "primary"}" data-codex-preview-select="${esc(item.instanceId)}" ${cfg.isBusy ? "disabled" : ""}>
              ${isChecked ? "取消換牌" : `勾選換牌（${sel.count()} / ${sel.maxSelect}）`}
            </button>
          ` : ""}
          ${actions.map((act, ai) => `
            <button type="button" class="codex-footer-btn ${esc(act.variant || "")}" data-codex-preview-action="${idx}:${ai}" ${act.disabled ? "disabled" : ""}>
              ${esc(act.label)}
            </button>
          `).join("")}
        </div>
      ` : ""}
    `;
  }

  function bindDesktopPreviewEvents() {
    if (catalogOverlayEl) {
      catalogOverlayEl.querySelectorAll("[data-codex-related-id]").forEach(btn => {
        btn.addEventListener("click", ev => {
          ev.stopPropagation();
          const rid = Number(btn.getAttribute("data-codex-related-id"));
          const rDef = DATA.getCardDef(rid);
          if (!rDef) return;
          openViewer({
            items: [CardDataAdapter.fromGwentCard({ def: rDef, instanceId: `rel_${rDef.id}`, count: rDef.maxCopies || 1 })],
            startIndex: 0
          });
        });
      });
    }
    if (!catalogOverlayEl) return;
    const pane = catalogOverlayEl.querySelector("#codex-desktop-preview");
    if (!pane) return;
    const cfg = catalogState.config || {};
    const sel = catalogState.selection;
    pane.querySelectorAll("[data-codex-preview-zoom]").forEach(el => {
      el.addEventListener("click", () => {
        const idx = Number(el.dataset.codexPreviewZoom);
        const body = catalogOverlayEl.querySelector(".codex-body");
        if (body) catalogState.savedScrollTop = body.scrollTop;
        if (window.GwentAudio) window.GwentAudio.playSfx("select");
        openViewer({
          items: catalogState.filteredItems,
          startIndex: idx,
          title: cfg.title || "卡牌圖鑑",
          fromCatalog: true,
          selection: sel,
          context: cfg
        });
      });
    });
    pane.querySelectorAll("[data-codex-preview-select]").forEach(btn => {
      btn.addEventListener("click", () => {
        if (!sel || cfg.isBusy) return;
        const id = btn.dataset.codexPreviewSelect;
        if (window.GwentAudio) window.GwentAudio.playSfx("select");
        sel.toggle(id);
        renderCatalog();
      });
    });
    pane.querySelectorAll("[data-codex-preview-action]").forEach(btn => {
      btn.addEventListener("click", () => {
        const [itemIdxStr, actIdxStr] = btn.dataset.codexPreviewAction.split(":");
        const item = catalogState.filteredItems[Number(itemIdxStr)];
        if (!item) return;
        const actions = ContextActions.getActionsForItem(cfg, item, sel);
        const act = actions[Number(actIdxStr)];
        if (act && !act.disabled && typeof act.onClick === "function") {
          act.onClick(item, { closeCatalog, closeViewer, renderCatalog });
        }
      });
    });
  }

  function updateDesktopPreviewPane(idx) {
    if (!catalogOverlayEl || isMobileViewport()) return;
    const items = catalogState.filteredItems || [];
    if (!items.length) return;
    const clamped = Math.max(0, Math.min(items.length - 1, idx));
    catalogState.previewIndex = clamped;
    const pane = catalogOverlayEl.querySelector("#codex-desktop-preview");
    if (!pane) return;
    pane.innerHTML = renderDesktopPreviewHtml(items[clamped], clamped, catalogState.config || {}, catalogState.selection);
    catalogOverlayEl.querySelectorAll("[data-codex-open-viewer]").forEach(el => {
      const card = el.closest(".codex-row-card, .codex-grid-card") || el; card.classList.toggle("is-preview-active", Number(el.dataset.codexOpenViewer) === clamped);
    });
    bindDesktopPreviewEvents();
  }

  function renderCatalog() {
    if (!catalogState.open || !catalogState.config) return;
    ensureOverlays();
    applyCatalogFilterAndSort();

    const cfg = catalogState.config;
    const sel = catalogState.selection;
    const isSelectMode = sel && sel.mode !== "none";
    const items = catalogState.filteredItems;
    const totalCount = catalogState.items.length;

    const counterHtml = typeof cfg.getCounterBadge === "function"
      ? cfg.getCounterBadge(sel, items.length, totalCount)
      : `<span class="codex-counter-pill">${items.length === totalCount ? `共 ${totalCount} 張` : `顯示 ${items.length} / ${totalCount} 張`}</span>`;

    const showControls = cfg.showControls !== false;
    const activeFilterCount =
      (catalogState.rowFilter !== "all" ? 1 : 0) +
      (catalogState.heroFilter !== "all" ? 1 : 0) +
      (catalogState.abilityFilter !== "all" ? 1 : 0) +
      (catalogState.sortBy !== "default" ? 1 : 0);

    const footerButtons = typeof cfg.getFooterButtons === "function" ? cfg.getFooterButtons(sel) : [];

    // Preserve current scroll position when re-rendering in-place
    const existingBody = catalogOverlayEl.querySelector(".codex-body");
    const prevScroll = existingBody ? existingBody.scrollTop : catalogState.savedScrollTop;
    const activeEl = document.activeElement;
    const wasSearchFocused = activeEl && activeEl.id === "codex-search-input";
    const selStart = wasSearchFocused ? activeEl.selectionStart : null;

    catalogOverlayEl.innerHTML = `
      <div class="codex-shell" data-codex-context="${esc(cfg.contextId || "codex")}">
        <header class="codex-header">
          <div class="codex-header-left">
            ${cfg.allowClose !== false ? `<button type="button" class="codex-back-btn" id="codex-btn-close" data-codex-close>${cfg.contextId === "hand" ? "← 返回戰場" : "← 返回"}</button>` : ""}
            <div class="codex-title-wrap">
              <h2 class="codex-title">${esc(cfg.title || "卡牌圖鑑")}</h2>
              ${cfg.subtitle ? `<p class="codex-subtitle">${esc(cfg.subtitle)}</p>` : ""}
            </div>
          </div>
          <div class="codex-header-right">
            ${counterHtml}
          </div>
        </header>

        ${showControls ? `
          <div class="codex-controls">
            <div class="codex-controls-top">
              <div class="codex-search-wrap">
                <input type="search" id="codex-search-input" class="codex-search-input" value="${esc(catalogState.search)}" placeholder="搜尋卡名、能力或關鍵字…" aria-label="搜尋卡牌">
                ${catalogState.search ? `<button type="button" id="codex-search-clear" class="codex-search-clear" aria-label="清除搜尋">✕</button>` : ""}
              </div>
              <div class="codex-view-toggle" role="group" aria-label="檢視模式">
                <button type="button" class="codex-view-btn ${catalogState.viewMode === "list" ? "active" : ""}" data-codex-view="list">圖文目錄</button>
                <button type="button" class="codex-view-btn ${catalogState.viewMode === "grid" ? "active" : ""}" data-codex-view="grid">卡圖牆</button>
              </div>
              <button type="button" id="codex-filter-toggle" class="codex-filter-toggle-btn ${activeFilterCount > 0 ? "has-active" : ""}">
                篩選排序${activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
              </button>
            </div>
            <div class="codex-filters-panel ${catalogState.filtersOpen ? "" : "is-collapsed"}" id="codex-filters-panel">
              <select id="codex-filter-row" class="codex-select" aria-label="依戰列篩選">
                <option value="all" ${catalogState.rowFilter === "all" ? "selected" : ""}>全部戰列</option>
                <option value="close" ${catalogState.rowFilter === "close" ? "selected" : ""}>近戰列</option>
                <option value="ranged" ${catalogState.rowFilter === "ranged" ? "selected" : ""}>遠程列</option>
                <option value="siege" ${catalogState.rowFilter === "siege" ? "selected" : ""}>攻城列</option>
                <option value="agile" ${catalogState.rowFilter === "agile" ? "selected" : ""}>敏捷</option>
                <option value="special" ${catalogState.rowFilter === "special" ? "selected" : ""}>特殊牌</option>
                <option value="weather" ${catalogState.rowFilter === "weather" ? "selected" : ""}>天氣牌</option>
                <option value="leader" ${catalogState.rowFilter === "leader" ? "selected" : ""}>領袖牌</option>
              </select>
              <select id="codex-filter-hero" class="codex-select" aria-label="依英雄篩選">
                <option value="all" ${catalogState.heroFilter === "all" ? "selected" : ""}>英雄：全部</option>
                <option value="hero" ${catalogState.heroFilter === "hero" ? "selected" : ""}>僅英雄牌</option>
                <option value="non_hero" ${catalogState.heroFilter === "non_hero" ? "selected" : ""}>僅非英雄</option>
              </select>
              <select id="codex-filter-ability" class="codex-select" aria-label="依能力篩選">
                <option value="all" ${catalogState.abilityFilter === "all" ? "selected" : ""}>全部能力</option>
                <option value="spy" ${catalogState.abilityFilter === "spy" ? "selected" : ""}>間諜</option>
                <option value="medic" ${catalogState.abilityFilter === "medic" ? "selected" : ""}>醫護</option>
                <option value="muster" ${catalogState.abilityFilter === "muster" ? "selected" : ""}>集結</option>
                <option value="bond" ${catalogState.abilityFilter === "bond" ? "selected" : ""}>緊密連結</option>
                <option value="morale" ${catalogState.abilityFilter === "morale" ? "selected" : ""}>士氣提升</option>
                <option value="scorch_any" ${catalogState.abilityFilter === "scorch_any" ? "selected" : ""}>灼燒</option>
                <option value="decoy" ${catalogState.abilityFilter === "decoy" ? "selected" : ""}>誘餌</option>
                <option value="horn_any" ${catalogState.abilityFilter === "horn_any" ? "selected" : ""}>指揮號角</option>
                <option value="avenger" ${catalogState.abilityFilter === "avenger" ? "selected" : ""}>復仇者</option>
                <option value="weather_any" ${catalogState.abilityFilter === "weather_any" ? "selected" : ""}>天氣牌</option>
                <option value="none" ${catalogState.abilityFilter === "none" ? "selected" : ""}>無特殊能力</option>
              </select>
              <select id="codex-sort-by" class="codex-select" aria-label="排序方式">
                <option value="default" ${catalogState.sortBy === "default" ? "selected" : ""}>預設排序</option>
                <option value="power_desc" ${catalogState.sortBy === "power_desc" ? "selected" : ""}>戰力：高 → 低</option>
                <option value="power_asc" ${catalogState.sortBy === "power_asc" ? "selected" : ""}>戰力：低 → 高</option>
                <option value="row" ${catalogState.sortBy === "row" ? "selected" : ""}>依戰列</option>
                <option value="name" ${catalogState.sortBy === "name" ? "selected" : ""}>依名稱</option>
              </select>
              ${hasActiveFilters() ? `<button type="button" id="codex-reset-filters" class="codex-reset-filters">重設篩選</button>` : ""}
            </div>
          </div>
        ` : ""}

        <div class="codex-main-split">
          <div class="codex-body" id="codex-body">
            ${renderCatalogItemsHtml(items, cfg, sel, isSelectMode)}
          </div>
          <aside class="codex-desktop-preview" id="codex-desktop-preview" aria-label="桌面卡牌詳情預覽">
            ${renderDesktopPreviewHtml(items[Math.max(0, Math.min(items.length - 1, catalogState.previewIndex || 0))], Math.max(0, Math.min(items.length - 1, catalogState.previewIndex || 0)), cfg, sel)}
          </aside>
        </div>

        ${cfg.contextId === "hand" && cfg.allowClose !== false ? `
          <div class="codex-hand-return">
            <button type="button" class="codex-back-btn" data-codex-close>返回戰場</button>
          </div>
        ` : ""}
        <footer class="codex-footer ${footerButtons.length ? "" : "hidden"}" id="codex-footer">
          ${footerButtons.map((btn, i) => `
            <button type="button" class="codex-footer-btn ${esc(btn.variant || "")}" data-codex-footer="${i}" ${btn.disabled ? "disabled" : ""}>
              ${esc(btn.label)}
            </button>
          `).join("")}
        </footer>
      </div>
    `;

    catalogOverlayEl.classList.remove("hidden");
    const newBody = catalogOverlayEl.querySelector(".codex-body");
    if (newBody) newBody.scrollTop = prevScroll;
    if (window.GwentImage) window.GwentImage.observeContainer(catalogOverlayEl);

    if (wasSearchFocused) {
      const inp = catalogOverlayEl.querySelector("#codex-search-input");
      if (inp) {
        inp.focus({ preventScroll: true });
        if (selStart !== null) {
          try { inp.setSelectionRange(selStart, selStart); } catch (e) {}
        }
      }
    }

    bindCatalogEvents(footerButtons);
  }

  function renderCatalogItemsHtml(items, cfg, sel, isSelectMode) {
    if (items.length === 0) {
      return `<div class="codex-empty">${esc(cfg.emptyText || "沒有符合條件的卡牌")}</div>`;
    }

    const useGroups = cfg.groupByRow && catalogState.sortBy === "default";
    if (useGroups) {
      const groupOrder = [];
      const groupMap = new Map();
      items.forEach((item, idx) => {
        const gk = item.groupKey || item.row || "other";
        if (!groupMap.has(gk)) {
          groupMap.set(gk, { title: item.groupTitle || item.rowName || "其他", meta: item.groupMeta || "", entries: [] });
          groupOrder.push(gk);
        }
        groupMap.get(gk).entries.push({ item, idx });
      });

      return groupOrder.map(gk => {
        const grp = groupMap.get(gk);
        const containerClass = catalogState.viewMode === "grid" ? "codex-grid" : "codex-list";
        const cardsHtml = grp.entries.map(({ item, idx }) =>
          catalogState.viewMode === "grid"
            ? renderGridCardHtml(item, idx, cfg, sel, isSelectMode)
            : renderListCardHtml(item, idx, cfg, sel, isSelectMode)
        ).join("");
        return `
          <div class="codex-group-header">
            <span>${esc(grp.title)}</span>
            <span class="codex-group-meta">${esc(grp.meta || `${grp.entries.length} 張`)}</span>
          </div>
          <div class="${containerClass}">${cardsHtml}</div>
        `;
      }).join("");
    }

    const containerClass = catalogState.viewMode === "grid" ? "codex-grid" : "codex-list";
    const cardsHtml = items.map((item, idx) =>
      catalogState.viewMode === "grid"
        ? renderGridCardHtml(item, idx, cfg, sel, isSelectMode)
        : renderListCardHtml(item, idx, cfg, sel, isSelectMode)
    ).join("");
    return `<div class="${containerClass}">${cardsHtml}</div>`;
  }

  function renderListCardHtml(item, idx, cfg, sel, isSelectMode) {
    const isChecked = isSelectMode && sel.isSelected(item.instanceId);
    const canToggle = isSelectMode && (isChecked || sel.canSelectMore()) && !cfg.isBusy;
    const actions = ContextActions.getActionsForItem(cfg, item, sel);

    const abilitiesHtml = item.abilities.length
      ? item.abilities.map(ab => `
          <div class="codex-ability-text">
            <span class="codex-ability-kw">${esc(ab.nameZh)}：</span>${esc(ab.descZh)}
          </div>
        `).join("")
      : `<div class="codex-ability-text">${esc(item.fullAbilityText)}</div>`;

    const breakdownHtml = item.breakdown && item.breakdown.summary
      ? `<div class="codex-breakdown-inline tone-${esc(item.breakdown.tone || "neutral")}">${esc(item.breakdown.summary)}</div>`
      : "";

    const previewHtml = item.preview ? renderPredictionBoxHtml(item.preview) : "";
    const noteHtml = item.note ? `<div class="codex-note-line">${esc(item.note)}</div>` : "";

    const actionsHtml = actions.length
      ? `<div class="codex-row-footer-actions">
          ${actions.map((act, aIdx) => `
            <button type="button" class="codex-inline-btn ${esc(act.variant || "")}" data-codex-item-action="${idx}:${aIdx}" ${act.disabled ? "disabled" : ""}>
              ${esc(act.label)}
            </button>
          `).join("")}
        </div>`
      : "";

    return `
      <article class="codex-row-card ${item.isHero ? "is-hero" : ""} ${isChecked ? "is-selected" : ""} ${item.isNew ? "is-new-draw" : ""}" data-codex-idx="${idx}" data-instance-id="${esc(item.instanceId)}">
        <div role="button" tabindex="0" class="codex-row-main" data-codex-open-viewer="${idx}" aria-label="檢視 ${esc(item.name)} 大圖與完整能力">
          <div class="codex-thumb-wrap">
            <img ${cardImgAttrs(item, { size: "thumb", priority: idx < 18 ? "high" : "lazy", surface: "codex-list" })} alt="${esc(item.name)}" width="180" height="259">
            ${renderStrengthBadgeHtml(item)}
            ${item.count > 1 ? `<span class="codex-count-badge">×${item.count}</span>` : ""}
          </div>
          <div class="codex-row-info">
            <div class="codex-name-line">
              <h3 class="codex-card-name">${esc(item.name)}</h3>
              ${item.count > 1 ? `<span class="codex-tag">×${item.count} 張</span>` : ""}
              ${item.isNew ? `<span class="codex-new-pill">新抽</span>` : ""}
              ${isChecked ? `<span class="codex-picked-pill">✓ 待換</span>` : ""}
            </div>
            <div class="codex-tags-row">${renderTagsHtml(item)}</div>
            <div class="codex-ability-list">${abilitiesHtml}</div>
            ${breakdownHtml}
            ${previewHtml}
            ${noteHtml}
            ${actionsHtml}
          </div>
        </div>

        ${isSelectMode ? `
          <div class="codex-select-col">
            <button type="button"
              class="codex-checkbox-btn ${isChecked ? "is-checked" : ""}"
              data-codex-toggle-select="${esc(item.instanceId)}"
              role="checkbox"
              aria-checked="${isChecked ? "true" : "false"}"
              aria-label="${isChecked ? "取消換取" : "勾選換取"} ${esc(item.name)}"
              ${!canToggle ? "disabled" : ""}>
              <span class="codex-check-box">${isChecked ? "✓" : ""}</span>
              <span class="codex-check-label">${isChecked ? "待換" : "換牌"}</span>
            </button>
          </div>
        ` : ""}
      </article>
    `;
  }

  function renderGridCardHtml(item, idx, cfg, sel, isSelectMode) {
    const isChecked = isSelectMode && sel.isSelected(item.instanceId);
    const canToggle = isSelectMode && (isChecked || sel.canSelectMore()) && !cfg.isBusy;

    return `
      <article class="codex-grid-card ${item.isHero ? "is-hero" : ""} ${isChecked ? "is-selected" : ""}" data-codex-idx="${idx}" data-instance-id="${esc(item.instanceId)}">
        <button type="button" class="codex-grid-main" data-codex-open-viewer="${idx}" aria-label="檢視 ${esc(item.name)} 大圖與完整能力">
          <div class="codex-grid-art">
            <img ${cardImgAttrs(item, { size: "thumb", priority: idx < 18 ? "high" : "lazy", surface: "codex-wall" })} alt="${esc(item.name)}" width="180" height="259">
            ${renderStrengthBadgeHtml(item)}
            ${item.count > 1 ? `<span class="codex-count-badge">×${item.count}</span>` : ""}
          </div>
          <div class="codex-grid-foot">
            <div class="codex-grid-name">${esc(item.name)}</div>
            <div class="codex-grid-meta">${esc(item.shortMetaLine)}${item.count > 1 ? `・×${item.count}` : ""}</div>
          </div>
        </button>
        ${isSelectMode ? `
          <button type="button"
            class="codex-grid-checkbox ${isChecked ? "is-checked" : ""}"
            data-codex-toggle-select="${esc(item.instanceId)}"
            role="checkbox"
            aria-checked="${isChecked ? "true" : "false"}"
            aria-label="${isChecked ? "取消換取" : "勾選換取"} ${esc(item.name)}"
            ${!canToggle ? "disabled" : ""}>
            <span>${isChecked ? "✓" : "☐"}</span>
            <span>${isChecked ? "待換" : "換牌"}</span>
          </button>
        ` : ""}
      </article>
    `;
  }

  function bindCatalogEvents(footerButtons) {
    const cfg = catalogState.config;
    const sel = catalogState.selection;

    catalogOverlayEl.querySelectorAll("[data-codex-close]").forEach(btn => {
      btn.addEventListener("click", closeCatalog);
    });

    catalogOverlayEl.onclick = ev => {
      if (ev.target === catalogOverlayEl && cfg && cfg.allowClose !== false) {
        closeCatalog();
      }
    };

    const searchInput = catalogOverlayEl.querySelector("#codex-search-input");
    if (searchInput) {
      searchInput.addEventListener("input", () => {
        catalogState.search = searchInput.value;
        catalogState.savedScrollTop = 0;
        renderCatalog();
      });
    }
    const clearSearch = catalogOverlayEl.querySelector("#codex-search-clear");
    if (clearSearch) {
      clearSearch.addEventListener("click", () => {
        catalogState.search = "";
        renderCatalog();
      });
    }

    catalogOverlayEl.querySelectorAll("[data-codex-view]").forEach(btn => {
      btn.addEventListener("click", () => {
        const mode = btn.dataset.codexView;
        if (mode !== catalogState.viewMode) {
          catalogState.viewMode = mode;
          renderCatalog();
        }
      });
    });

    const filterToggle = catalogOverlayEl.querySelector("#codex-filter-toggle");
    if (filterToggle) {
      filterToggle.addEventListener("click", () => {
        catalogState.filtersOpen = !catalogState.filtersOpen;
        const panel = catalogOverlayEl.querySelector("#codex-filters-panel");
        if (panel) panel.classList.toggle("is-collapsed", !catalogState.filtersOpen);
      });
    }

    const bindSelect = (id, prop) => {
      const el = catalogOverlayEl.querySelector(id);
      if (el) {
        el.addEventListener("change", () => {
          catalogState[prop] = el.value;
          catalogState.savedScrollTop = 0;
          renderCatalog();
        });
      }
    };
    bindSelect("#codex-filter-row", "rowFilter");
    bindSelect("#codex-filter-hero", "heroFilter");
    bindSelect("#codex-filter-ability", "abilityFilter");
    bindSelect("#codex-sort-by", "sortBy");

    const resetBtn = catalogOverlayEl.querySelector("#codex-reset-filters");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        catalogState.search = "";
        catalogState.rowFilter = "all";
        catalogState.heroFilter = "all";
        catalogState.abilityFilter = "all";
        catalogState.sortBy = "default";
        catalogState.savedScrollTop = 0;
        renderCatalog();
      });
    }

    // Desktop hover previews in right pane; clicking pins on desktop (2nd click opens Viewer), mobile opens Viewer directly
    catalogOverlayEl.querySelectorAll("[data-codex-open-viewer]").forEach(btn => {
      const idx = Number(btn.dataset.codexOpenViewer);
      if (!isMobileViewport() && idx === catalogState.previewIndex) {
        (btn.closest(".codex-row-card, .codex-grid-card") || btn).classList.add("is-preview-active");
      }
      btn.addEventListener("mouseenter", () => {
        if (isMobileViewport() || catalogState.pinnedPreview) return;
        updateDesktopPreviewPane(idx);
      });
      btn.addEventListener("click", ev => {
        if (ev.target && ev.target.closest("[data-codex-item-action]")) return;
        const body = catalogOverlayEl.querySelector(".codex-body");
        if (body) catalogState.savedScrollTop = body.scrollTop;
        if (window.GwentAudio) window.GwentAudio.playSfx("select");
        if (!isMobileViewport()) {
          if (catalogState.pinnedPreview && catalogState.previewIndex === idx) {
            openViewer({
              items: catalogState.filteredItems,
              startIndex: idx,
              title: cfg.title || "卡牌圖鑑",
              fromCatalog: true,
              selection: sel,
              context: cfg
            });
          } else {
            catalogState.pinnedPreview = true;
            updateDesktopPreviewPane(idx);
          }
          return;
        }
        openViewer({
          items: catalogState.filteredItems,
          startIndex: idx,
          title: cfg.title || "卡牌圖鑑",
          fromCatalog: true,
          selection: sel,
          context: cfg
        });
      });
    });
    bindDesktopPreviewEvents();

    // Independent checkbox toggles selection without opening viewer
    catalogOverlayEl.querySelectorAll("[data-codex-toggle-select]").forEach(btn => {
      btn.addEventListener("click", ev => {
        ev.stopPropagation();
        if (!sel || cfg.isBusy) return;
        const id = btn.dataset.codexToggleSelect;
        if (window.GwentAudio) window.GwentAudio.playSfx("select");
        sel.toggle(id);
        renderCatalog();
      });
    });

    // Inline context action buttons (e.g., Play card, Revive, Decoy target)
    catalogOverlayEl.querySelectorAll("[data-codex-item-action]").forEach(btn => {
      btn.addEventListener("click", ev => {
        ev.stopPropagation();
        const [itemIdxStr, actIdxStr] = btn.dataset.codexItemAction.split(":");
        const item = catalogState.filteredItems[Number(itemIdxStr)];
        if (!item) return;
        const actions = ContextActions.getActionsForItem(cfg, item, sel);
        const act = actions[Number(actIdxStr)];
        if (act && !act.disabled && typeof act.onClick === "function") {
          act.onClick(item, { closeCatalog, closeViewer, renderCatalog });
        }
      });
    });

    // Fixed footer buttons
    catalogOverlayEl.querySelectorAll("[data-codex-footer]").forEach(btn => {
      btn.addEventListener("click", () => {
        const fBtn = footerButtons[Number(btn.dataset.codexFooter)];
        if (fBtn && !fBtn.disabled && typeof fBtn.onClick === "function") {
          fBtn.onClick(sel, { closeCatalog, closeViewer, renderCatalog });
        }
      });
    });
  }

  function openCatalog(config) {
    ensureOverlays();
    const isNewContext = !catalogState.open || !catalogState.config || catalogState.config.contextId !== config.contextId;
    catalogState.open = true;
    catalogState.config = config;
    catalogState.items = (config.items || []).filter(Boolean);
    catalogState.selection = config.selection || new SelectionController({ mode: "none" });

    if (isNewContext) {
      catalogState.viewMode = config.defaultViewMode || (isMobileViewport() ? "list" : "list");
      catalogState.filtersOpen = false;
      catalogState.search = "";
      catalogState.rowFilter = "all";
      catalogState.heroFilter = "all";
      catalogState.abilityFilter = "all";
      catalogState.sortBy = "default";
      catalogState.savedScrollTop = 0;
      catalogState.previewIndex = 0;
      catalogState.pinnedPreview = false;
      if (isMobileViewport() && window.GWENT_MOBILE && typeof window.GWENT_MOBILE.pushModalHistoryState === "function") {
        window.GWENT_MOBILE.pushModalHistoryState("codex-catalog");
      }
    }

    renderCatalog();
    syncBodyLock();
  }

  function updateCatalog(patch) {
    if (!catalogState.open || !catalogState.config) return;
    if (patch.items) catalogState.items = patch.items.filter(Boolean);
    if (patch.config) catalogState.config = Object.assign({}, catalogState.config, patch.config);
    if (patch.selection) catalogState.selection = patch.selection;
    renderCatalog();
    if (viewerState.open && viewerState.fromCatalog) {
      viewerState.items = catalogState.filteredItems;
      if (viewerState.index >= viewerState.items.length) {
        viewerState.index = Math.max(0, viewerState.items.length - 1);
      }
      if (viewerState.items.length === 0) closeViewer();
      else renderViewer();
    }
  }

  function closeCatalog() {
    if (!catalogState.open) return;
    const onClose = catalogState.config && catalogState.config.onClose;
    catalogState.open = false;
    catalogState.config = null;
    if (catalogOverlayEl) catalogOverlayEl.classList.add("hidden");
    if (viewerState.open && viewerState.fromCatalog) {
      closeViewer(true);
    }
    syncBodyLock();
    if (typeof onClose === "function") onClose();
  }

  // ==================== 5. CARD VIEWER 2.0 ====================
  function openViewer(opts) {
    ensureOverlays();
    const items = (opts.items || []).filter(Boolean);
    if (items.length === 0) return;

    viewerState.open = true;
    viewerState.items = items;
    viewerState.index = Math.max(0, Math.min(opts.startIndex || 0, items.length - 1));
    viewerState.title = opts.title || "卡牌詳情";
    viewerState.fromCatalog = !!opts.fromCatalog;
    viewerState.selection = opts.selection || null;
    viewerState.context = opts.context || null;
    viewerState.onClose = typeof opts.onClose === "function" ? opts.onClose : null;

    if (isMobileViewport() && window.GWENT_MOBILE && typeof window.GWENT_MOBILE.pushModalHistoryState === "function") {
      window.GWENT_MOBILE.pushModalHistoryState("codex-viewer");
    }

    renderViewer();
    syncBodyLock();
  }

  function stepViewer(delta) {
    if (!viewerState.open || viewerState.items.length <= 1) return;
    const next = viewerState.index + delta;
    if (next < 0 || next >= viewerState.items.length) return;
    viewerState.index = next;
    if (window.GwentAudio) window.GwentAudio.playSfx("select");
    // Swiping or stepping NEVER alters SelectionController!
    renderViewer();
  }

  function renderViewer() {
    if (!viewerState.open || viewerState.items.length === 0) return;
    ensureOverlays();

    const item = viewerState.items[viewerState.index];
    const total = viewerState.items.length;
    const multi = total > 1;
    const sel = viewerState.selection;
    const isSelectMode = sel && sel.mode !== "none";
    const isChecked = isSelectMode && sel.isSelected(item.instanceId);
    const canToggle = isSelectMode && (isChecked || sel.canSelectMore()) && !(viewerState.context && viewerState.context.isBusy);

    const actions = ContextActions.getActionsForItem(viewerState.context, item, sel);

    const breakdownSection = item.breakdown && item.breakdown.steps && item.breakdown.steps.length > 0
      ? `
        <div class="codex-viewer-section">
          <div class="codex-viewer-section-title">即時戰力解析（引擎計算）</div>
          <div class="codex-breakdown-steps">
            <div class="codex-bd-step"><strong>目前實際戰力</strong><span class="codex-bd-val">${item.currentStrength}</span></div>
            ${item.extra && item.extra.groupSummary ? `<div class="codex-bd-step tone-neutral"><span><strong>同列群組</strong></span><span class="codex-bd-val">${esc(item.extra.groupSummary)}</span></div>` : ""}
            ${item.activeWeather ? `<div class="codex-bd-step"><span>戰列天氣・${esc(item.activeWeather)}${item.isHero ? "（英雄免疫）" : ""}</span></div>` : ""}
            ${item.breakdown.steps.map(st => `
              <div class="codex-bd-step tone-${esc(st.tone || "neutral")}">
                <span><strong>${esc(st.label)}</strong>${st.detail ? `・${esc(st.detail)}` : ""}</span>
                <span class="codex-bd-val">${st.value}</span>
              </div>
            `).join("")}
          </div>
        </div>
      `
      : "";

    const previewSection = item.preview
      ? `
        <div class="codex-viewer-section">
          <div class="codex-viewer-section-title">出牌效果預測</div>
          ${renderPredictionBoxHtml(item.preview)}
        </div>
      `
      : "";

    const abilitiesSection = `
      <div class="codex-viewer-section">
        <div class="codex-viewer-section-title">完整能力說明</div>
        ${item.abilities.length
          ? item.abilities.map(ab => `
              <div class="codex-viewer-ab-row">
                <img src="${resolveAsset(ab.icon)}" alt="" width="24" height="24" decoding="async">
                <div class="codex-viewer-ab-body">
                  <strong>${esc(ab.nameZh)}</strong>：${esc(ab.descZh)}
                </div>
              </div>
            `).join("")
          : `<div class="codex-viewer-ab-body">${esc(item.fullAbilityText)}</div>`
        }
        ${item.note ? `<div class="codex-note-line">${esc(item.note)}</div>` : ""}
      </div>
    `;

    viewerOverlayEl.innerHTML = `
      <div class="codex-viewer-shell">
        <header class="codex-viewer-top">
          <button type="button" class="codex-back-btn" id="codex-viewer-back">
            ${viewerState.fromCatalog ? "← 返回目錄" : "✕ 關閉"}
          </button>
          <div class="codex-viewer-nav">
            ${multi ? `<button type="button" class="codex-nav-btn" id="codex-viewer-prev" ${viewerState.index <= 0 ? "disabled" : ""} aria-label="上一張">‹</button>` : ""}
            <span class="codex-viewer-counter" aria-live="polite">${viewerState.index + 1} / ${total}</span>
            ${multi ? `<button type="button" class="codex-nav-btn" id="codex-viewer-next" ${viewerState.index >= total - 1 ? "disabled" : ""} aria-label="下一張">›</button>` : ""}
          </div>
          <span class="codex-kbd-hint">方向鍵 ← → 切換・ESC 返回</span>
        </header>

        <div class="codex-viewer-stage" id="codex-viewer-stage">
          <div class="codex-viewer-art-pane" id="codex-viewer-art-pane">
            <div class="codex-viewer-frame ${item.isHero ? "is-hero" : ""} ${isChecked ? "is-selected" : ""}">
              <img class="codex-viewer-img" ${cardImgAttrs(item, { size: "full", priority: "high", surface: "codex-viewer" })} alt="${esc(item.name)}" width="360" height="517">
              ${renderStrengthBadgeHtml(item, "codex-viewer-str")}
              ${item.count > 1 ? `<span class="codex-count-badge">×${item.count}</span>` : ""}
            </div>
          </div>

          <div class="codex-viewer-detail-pane" id="codex-viewer-detail-pane">
            <div>
              <h2 class="codex-viewer-name">${esc(item.name)}</h2>
              ${item.nameEn ? `<p class="codex-viewer-en">${esc(item.nameEn)}</p>` : ""}
            </div>
            <div class="codex-tags-row">${renderTagsHtml(item)}</div>
            ${breakdownSection}
            ${previewSection}
            ${abilitiesSection}
          </div>
        </div>

        <footer class="codex-viewer-foot">
          <div class="codex-viewer-actions">
            ${isSelectMode ? `
              <button type="button"
                id="codex-viewer-toggle-select"
                class="codex-footer-btn ${isChecked ? "danger" : "primary"}"
                ${!canToggle ? "disabled" : ""}>
                ${isChecked
                  ? `取消換牌（目前選 ${sel.count()} / ${sel.maxSelect}）`
                  : (sel.maxSelect <= 0 ? "換牌次數已用完" : `勾選換牌（目前選 ${sel.count()} / ${sel.maxSelect}）`)}
              </button>
            ` : ""}
            ${actions.map((act, aIdx) => `
              <button type="button" class="codex-footer-btn ${esc(act.variant || "primary")}" data-codex-viewer-action="${aIdx}" ${act.disabled ? "disabled" : ""}>
                ${esc(act.label)}
              </button>
            `).join("")}
          </div>
        </footer>
      </div>
    `;

    viewerOverlayEl.classList.remove("hidden");
    // On-demand prefetch of adjacent prev/next full images for instant arrow navigation
    if (window.GwentImage && total > 1) {
      const adj = [];
      if (viewerState.index > 0 && viewerState.items[viewerState.index - 1]) {
        adj.push(viewerState.items[viewerState.index - 1].fullUrl);
      }
      if (viewerState.index < total - 1 && viewerState.items[viewerState.index + 1]) {
        adj.push(viewerState.items[viewerState.index + 1].fullUrl);
      }
      if (adj.length) window.GwentImage.preload(adj);
    }
    bindViewerEvents(item, actions);
  }

  function bindViewerEvents(item, actions) {
    viewerOverlayEl.querySelectorAll("[data-codex-related-id]").forEach(btn => {
      btn.addEventListener("click", ev => {
        ev.stopPropagation();
        const rid = btn.getAttribute("data-codex-related-id");
        const rDef = DATA.getCardDef(rid);
        if (!rDef) return;
        openViewer({
          items: [CardDataAdapter.fromGwentCard({ def: rDef, instanceId: `rel_${rDef.id}`, count: rDef.maxCopies || 1 })],
          startIndex: 0
        });
      });
    });
    const sel = viewerState.selection;

    const backBtn = viewerOverlayEl.querySelector("#codex-viewer-back");
    if (backBtn) backBtn.addEventListener("click", () => closeViewer());

    const prevBtn = viewerOverlayEl.querySelector("#codex-viewer-prev");
    if (prevBtn) prevBtn.addEventListener("click", () => stepViewer(-1));

    const nextBtn = viewerOverlayEl.querySelector("#codex-viewer-next");
    if (nextBtn) nextBtn.addEventListener("click", () => stepViewer(1));

    viewerOverlayEl.onclick = ev => {
      if (ev.target === viewerOverlayEl) closeViewer();
    };

    // Synced Mulligan / Selection toggle button inside Card Viewer
    const toggleSelBtn = viewerOverlayEl.querySelector("#codex-viewer-toggle-select");
    if (toggleSelBtn && sel) {
      toggleSelBtn.addEventListener("click", () => {
        if (window.GwentAudio) window.GwentAudio.playSfx("select");
        sel.toggle(item.instanceId);
        renderViewer();
        if (catalogState.open) renderCatalog();
      });
    }

    // Context action buttons
    viewerOverlayEl.querySelectorAll("[data-codex-viewer-action]").forEach(btn => {
      btn.addEventListener("click", () => {
        const act = actions[Number(btn.dataset.codexViewerAction)];
        if (act && !act.disabled && typeof act.onClick === "function") {
          act.onClick(item, { closeCatalog, closeViewer, renderCatalog, renderViewer });
        }
      });
    });

    // Dual-zone Horizontal Swipe (BOTH artwork pane AND ability text pane!)
    // Carefully distinguishes vertical reading scroll from horizontal card switching.
    const stage = viewerOverlayEl.querySelector("#codex-viewer-stage");
    if (stage && viewerState.items.length > 1) {
      let sx = 0;
      let sy = 0;
      let lock = null;
      let dx = 0;

      stage.addEventListener("touchstart", ev => {
        if (!ev.touches || ev.touches.length !== 1) return;
        const t = ev.touches[0];
        if (t.clientX < 20 || t.clientX > window.innerWidth - 20) {
          sx = 0;
          return;
        }
        sx = t.clientX;
        sy = t.clientY;
        lock = null;
        dx = 0;
      }, { passive: true });

      stage.addEventListener("touchmove", ev => {
        if (!sx || !ev.touches || ev.touches.length !== 1) return;
        const curDx = ev.touches[0].clientX - sx;
        const curDy = ev.touches[0].clientY - sy;
        if (!lock && (Math.abs(curDx) > 10 || Math.abs(curDy) > 10)) {
          lock = Math.abs(curDx) > Math.abs(curDy) * 1.35 ? "h" : "v";
        }
        if (lock === "h") {
          dx = curDx;
        }
      }, { passive: true });

      stage.addEventListener("touchend", () => {
        if (lock === "h" && Math.abs(dx) >= 42) {
          stepViewer(dx < 0 ? 1 : -1);
        }
        sx = 0;
        sy = 0;
        lock = null;
        dx = 0;
      }, { passive: true });
    }
  }

  function closeViewer(skipCatalogRestore) {
    if (!viewerState.open) return;
    const wasFromCatalog = viewerState.fromCatalog;
    const onClose = viewerState.onClose;
    viewerState.open = false;
    if (viewerOverlayEl) viewerOverlayEl.classList.add("hidden");
    syncBodyLock();

    if (!skipCatalogRestore && wasFromCatalog && catalogState.open) {
      renderCatalog();
      const body = catalogOverlayEl && catalogOverlayEl.querySelector(".codex-body");
      if (body) body.scrollTop = catalogState.savedScrollTop;
    }
    if (typeof onClose === "function") onClose();
  }

  // ==================== GLOBAL KEYBOARD & POPSTATE ====================
  document.addEventListener("keydown", ev => {
    if (viewerState.open) {
      if (ev.key === "ArrowLeft") {
        ev.preventDefault();
        stepViewer(-1);
      } else if (ev.key === "ArrowRight") {
        ev.preventDefault();
        stepViewer(1);
      } else if (ev.key === "Escape") {
        ev.preventDefault();
        closeViewer();
      }
      return;
    }
    if (catalogState.open) {
      if (ev.key === "Escape") {
        if (catalogState.config && catalogState.config.allowClose !== false) {
          ev.preventDefault();
          closeCatalog();
        }
      } else if (!isMobileViewport() && (ev.key === "ArrowRight" || ev.key === "ArrowDown" || ev.key === "ArrowLeft" || ev.key === "ArrowUp")) {
        const activeTag = document.activeElement && document.activeElement.tagName;
        if (activeTag === "INPUT" || activeTag === "SELECT" || activeTag === "TEXTAREA") return;
        const len = (catalogState.filteredItems || []).length;
        if (!len) return;
        ev.preventDefault();
        const delta = (ev.key === "ArrowRight" || ev.key === "ArrowDown") ? 1 : -1;
        const nextIdx = (catalogState.previewIndex + delta + len) % len;
        catalogState.pinnedPreview = true;
        updateDesktopPreviewPane(nextIdx);
        const activeCard = catalogOverlayEl && catalogOverlayEl.querySelector(`[data-codex-open-viewer="${nextIdx}"]`);
        if (activeCard && typeof activeCard.scrollIntoView === "function") {
          activeCard.scrollIntoView({ block: "nearest", behavior: "smooth" });
        }
      }
    }
  });

  function handlePopState() {
    if (viewerState.open) {
      closeViewer();
      return true;
    }
    if (catalogState.open && catalogState.config && catalogState.config.allowClose !== false) {
      closeCatalog();
      return true;
    }
    return false;
  }

  return {
    SelectionController,
    CardDataAdapter,
    ContextActions,
    openCompleteCodex,
    openCatalog,
    updateCatalog,
    closeCatalog,
    openViewer,
    stepViewer,
    closeViewer,
    handlePopState,
    isOpen: () => catalogState.open || viewerState.open,
    isCatalogOpen: () => catalogState.open,
    isViewerOpen: () => viewerState.open,
    getCatalogState: () => catalogState,
    getViewerState: () => viewerState
  };
})();
