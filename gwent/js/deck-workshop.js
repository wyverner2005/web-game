"use strict";

/* GWENT v3.0 Complete Edition — Deck Workshop & Custom Deck Storage Manager */
window.GwentWorkshop = (function () {
  const DATA = window.GWENT_DATA;
  const STORAGE_KEY = "gwent_custom_decks_v3";

  let overlayEl = null;
  let activeFaction = "skellige";
  let activeContentSet = "complete";
  let activePlayMode = "standard";
  let activeDeckId = null;
  let draftDeck = null;
  let poolSearch = "";
  let poolFilterExp = "all";
  let poolFilterType = "all";
  let mobileTab = "pool";
  let onDeckChangedCb = null;
  let onStartWithDeckCb = null;

  function resolveAsset(path) {
    if (!path) return "";
    if (window.GwentImage) return window.GwentImage.resolve(path);
    if (window.GWENT_ASSETS && window.GWENT_ASSETS[path]) return window.GWENT_ASSETS[path];
    return path;
  }

  function cardImgAttrs(def, opts) {
    if (window.GwentImage && def) return window.GwentImage.cardImgAttrs(def, opts);
    const url = resolveAsset(DATA.getCardThumb(def));
    const loading = opts && (opts.priority === "high" || opts.priority === "eager") ? "eager" : "lazy";
    return `src="${esc(url)}" loading="${loading}" decoding="async"`;
  }

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function loadCustomDecks() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveCustomDecks(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {}
    if (typeof onDeckChangedCb === "function") {
      try { onDeckChangedCb(list); } catch {}
    }
  }

  function getDecksForFaction(factionId, contentSetId, playMode) {
    const modeId = playMode || "standard";
    const list = [];

    // In Advanced Mode, place the verified Advanced Premade Deck first!
    if (modeId === "advanced" && DATA.getPremadeDeckForMode) {
      const adv = DATA.getPremadeDeckForMode(factionId, contentSetId || "complete", "advanced");
      if (adv && adv.isAdvancedPremade) {
        list.push({
          id: adv.id,
          nameZh: `${adv.nameZh}（進階預設）`,
          tipZh: adv.tipZh || "",
          faction: factionId,
          leaderId: adv.leaderId,
          entries: adv.entries.map(([cid, cnt]) => [cid, cnt]),
          isPremade: true,
          isAdvancedPremade: true
        });
      }
    }

    const premade = DATA.getPremadeDeckForContentSet(factionId, contentSetId || "complete");
    list.push({
      id: `premade_${factionId}`,
      nameZh: `${premade.nameZh || ((DATA.FACTIONS[factionId] && DATA.FACTIONS[factionId].nameZh) ? DATA.FACTIONS[factionId].nameZh + "預組牌組" : "預設牌組")}（標準預設）`,
      faction: factionId,
      leaderId: premade.leaderId,
      entries: premade.entries.map(([cid, cnt]) => [cid, cnt]),
      isPremade: true
    });

    // Also expose Advanced premade in Standard list as an optional balanced preset
    if (modeId !== "advanced" && DATA.getPremadeDeckForMode) {
      const adv = DATA.getPremadeDeckForMode(factionId, contentSetId || "complete", "advanced");
      if (adv && adv.isAdvancedPremade) {
        list.push({
          id: adv.id,
          nameZh: `${adv.nameZh}（進階預組）`,
          tipZh: adv.tipZh || "",
          faction: factionId,
          leaderId: adv.leaderId,
          entries: adv.entries.map(([cid, cnt]) => [cid, cnt]),
          isPremade: true,
          isAdvancedPremade: true
        });
      }
    }

    // Add matching strategy presets
    for (const preset of Object.values(DATA.STRATEGY_PRESETS || {})) {
      if (preset.faction !== factionId) continue;
      if (preset.id === `${factionId}_classic` && contentSetId === "classic") continue;
      if (!DATA.isExpansionAllowed(preset.expansion, contentSetId || "complete")) continue;
      list.push({
        id: `preset_${preset.id}`,
        nameZh: `${preset.nameZh}（策略預組）`,
        faction: factionId,
        leaderId: preset.leaderId,
        entries: preset.entries.map(([cid, cnt]) => [cid, cnt]),
        isPremade: true
      });
    }
    // Add user custom decks
    const custom = loadCustomDecks().filter(d => d.faction === factionId);
    for (const d of custom) list.push(d);
    return list;
  }

  function getDeckById(deckId, factionId, contentSetId, playMode) {
    const all = getDecksForFaction(factionId, contentSetId, playMode);
    return all.find(d => d.id === deckId) || all[0];
  }

  function exportDecksForCloud() {
    return {
      schemaVersion: DATA.SCHEMA_VERSION || 3,
      updatedAt: Date.now(),
      decks: loadCustomDecks()
    };
  }

  function importDecksFromCloud(cloudPayload) {
    if (!cloudPayload || !Array.isArray(cloudPayload.decks)) return false;
    const local = loadCustomDecks();
    const map = new Map();
    for (const d of local) map.set(d.id, d);
    for (const d of cloudPayload.decks) {
      if (!d || !d.id || !d.faction || !Array.isArray(d.entries)) continue;
      const existing = map.get(d.id);
      if (!existing || (d.updatedAt || 0) >= (existing.updatedAt || 0)) {
        map.set(d.id, d);
      }
    }
    const merged = Array.from(map.values());
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(merged)); } catch {}
    return true;
  }

  function ensureOverlay() {
    if (overlayEl) return overlayEl;
    overlayEl = document.createElement("div");
    overlayEl.id = "deck-workshop-overlay";
    overlayEl.className = "dw-overlay hidden";
    overlayEl.setAttribute("role", "dialog");
    overlayEl.setAttribute("aria-modal", "true");
    document.body.appendChild(overlayEl);
    return overlayEl;
  }

  function getCardCountInDraft(cardId) {
    if (!draftDeck) return 0;
    const hit = draftDeck.entries.find(([cid]) => Number(cid) === Number(cardId));
    return hit ? Number(hit[1]) || 0 : 0;
  }

  function setCardCountInDraft(cardId, delta) {
    if (!draftDeck) return;
    const def = DATA.getCardDef(cardId);
    if (!def || !def.deckEligible) return;
    const cur = getCardCountInDraft(cardId);
    let next = Math.max(0, Math.min(def.maxCopies || 1, cur + delta));
    // Enforce variantGroup cap
    if (delta > 0 && def.variantGroup) {
      let groupTotal = 0;
      for (const [cid, cnt] of draftDeck.entries) {
        const d = DATA.getCardDef(cid);
        if (d && d.variantGroup === def.variantGroup) groupTotal += cnt;
      }
      if (groupTotal >= (def.variantGroupMax || 3)) return;
    }
    const idx = draftDeck.entries.findIndex(([cid]) => Number(cid) === Number(cardId));
    if (next === 0) {
      if (idx !== -1) draftDeck.entries.splice(idx, 1);
    } else if (idx !== -1) {
      draftDeck.entries[idx][1] = next;
    } else {
      draftDeck.entries.push([def.id, next]);
    }
    render();
  }

  function open(opts = {}) {
    activeContentSet = opts.contentSet || "complete";
    activePlayMode = opts.playMode === "advanced" ? "advanced" : "standard";
    const cs = DATA.getContentSet(activeContentSet);
    activeFaction = opts.faction && cs.factions.includes(opts.faction) ? opts.faction : cs.factions[0];
    onDeckChangedCb = opts.onDeckChanged || onDeckChangedCb;
    onStartWithDeckCb = opts.onStartWithDeck || onStartWithDeckCb;
    loadDeckIntoDraft(opts.deckId || null);
    ensureOverlay().classList.remove("hidden");
    render();
  }

  function close() {
    if (overlayEl) overlayEl.classList.add("hidden");
  }

  function loadDeckIntoDraft(deckId) {
    const decks = getDecksForFaction(activeFaction, activeContentSet, activePlayMode);
    const chosen = (deckId && decks.find(d => d.id === deckId)) || decks[0];
    activeDeckId = chosen.id;
    draftDeck = {
      id: chosen.isPremade ? null : chosen.id,
      nameZh: chosen.isPremade ? `${DATA.FACTIONS[activeFaction].nameZh} ${activePlayMode === "advanced" ? "進階自訂牌組" : "自訂牌組"}` : chosen.nameZh,
      faction: activeFaction,
      leaderId: chosen.leaderId,
      entries: chosen.entries.map(([cid, cnt]) => [Number(cid), Number(cnt)]),
      updatedAt: Date.now()
    };
  }

  function saveCurrentDraft(asNew = false) {
    if (!draftDeck) return null;
    const all = loadCustomDecks();
    const id = (!asNew && draftDeck.id) ? draftDeck.id : `custom_${activeFaction}_${Date.now()}`;
    const record = {
      id,
      nameZh: (draftDeck.nameZh || `${DATA.FACTIONS[activeFaction].nameZh} 自訂牌組`).trim(),
      faction: activeFaction,
      leaderId: draftDeck.leaderId,
      entries: draftDeck.entries.map(([cid, cnt]) => [Number(cid), Number(cnt)]),
      updatedAt: Date.now()
    };
    const idx = all.findIndex(d => d.id === id);
    if (idx !== -1) all[idx] = record;
    else all.push(record);
    draftDeck.id = id;
    activeDeckId = id;
    saveCustomDecks(all);
    render();
    return record;
  }

  function deleteCurrentDeck() {
    if (!draftDeck || !draftDeck.id) return;
    const all = loadCustomDecks().filter(d => d.id !== draftDeck.id);
    saveCustomDecks(all);
    loadDeckIntoDraft(null);
    render();
  }

  function openCardInspect(cardId) {
    const Codex = window.CardCodex || window.GwentCodex;
    if (!Codex) return;
    const def = DATA.getCardDef(cardId);
    if (!def) return;
    const item = Codex.CardDataAdapter
      ? Codex.CardDataAdapter.fromGwentCard({ def, instanceId: `dw_${def.id}` })
      : { uid: `dw_${def.id}`, cardId: def.id, def, strength: def.strength, baseStrength: def.strength };
    Codex.openViewer({
      items: [item],
      startIndex: 0,
      title: "牌組工坊卡牌檢視"
    });
  }

  function render() {
    const el = ensureOverlay();
    const cs = DATA.getContentSet(activeContentSet);
    const val = DATA.validateDeck(draftDeck, activeContentSet, activePlayMode);
    const s = val.stats;
    const lim = val.limits;
    const isAdv = activePlayMode === "advanced";
    const leaders = DATA.getFactionLeaders(activeFaction, activeContentSet);
    const allDecks = getDecksForFaction(activeFaction, activeContentSet, activePlayMode);
    const advPremade = DATA.ADVANCED_PREMADE_DECKS && DATA.ADVANCED_PREMADE_DECKS[activeFaction];
    const eligiblePool = DATA.getDeckEligibleCards(activeFaction, activeContentSet)
      .filter(c => {
        if (poolFilterExp !== "all" && c.expansion !== poolFilterExp) return false;
        if (poolFilterType === "hero" && !c.hero) return false;
        if (poolFilterType === "unit" && (c.type !== "unit" || c.hero)) return false;
        if (poolFilterType === "special" && c.type !== "special" && c.type !== "weather") return false;
        if (poolSearch) {
          const q = poolSearch.toLowerCase();
          const hay = `${c.nameZh} ${c.nameEn} ${c.noteZh || ""} ${(c.abilities || []).join(" ")}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.type !== b.type) return a.type === "unit" ? -1 : 1;
        if (a.hero !== b.hero) return a.hero ? -1 : 1;
        return (b.strength || 0) - (a.strength || 0);
      });

    const deckCardsSorted = draftDeck.entries
      .map(([cid, cnt]) => ({ def: DATA.getCardDef(cid), count: cnt }))
      .filter(x => x.def)
      .sort((a, b) => {
        if (a.def.type !== b.def.type) return a.def.type === "unit" ? -1 : 1;
        if (a.def.hero !== b.def.hero) return a.def.hero ? -1 : 1;
        return (b.def.strength || 0) - (a.def.strength || 0);
      });

    el.innerHTML = `
      <div class="dw-topbar">
        <div>
          <div class="dw-topbar-title">⚔ 牌組工坊 Deck Workshop</div>
          <div style="font-size:0.72rem;color:#bfa97c;">
            卡池：${esc(cs.nameZh)}｜檢核規則：${isAdv
              ? "進階對決（單位 ≥ 22、特殊＋天氣 ≤ 5、間諜 ≤ 2、醫護 ≤ 2、總戰力 ≤ 130）"
              : "標準對決（單位 ≥ 22、特殊＋天氣 ≤ 10、1 位合法領袖）"}
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <div class="dw-mode-switch" role="radiogroup" aria-label="構築檢核規則">
            <button type="button" class="dw-fac-tab ${!isAdv ? "active" : ""}" data-dw-mode="standard">標準對決</button>
            <button type="button" class="dw-fac-tab ${isAdv ? "active" : ""}" data-dw-mode="advanced">進階對決</button>
          </div>
          <button type="button" id="dw-btn-close" class="btn-icon-close" aria-label="關閉牌組工坊">✕</button>
        </div>
      </div>
      <div class="dw-toolbar">
        <div class="dw-faction-tabs">
          ${cs.factions.map(fid => `
            <button type="button" class="dw-fac-tab ${fid === activeFaction ? "active" : ""}" data-dw-faction="${fid}">
              ${esc(DATA.FACTIONS[fid].nameZh)}
            </button>
          `).join("")}
        </div>
        <select id="dw-deck-picker" class="dw-filter-select" aria-label="載入牌組">
          ${allDecks.map(d => `<option value="${esc(d.id)}" ${d.id === activeDeckId ? "selected" : ""}>${esc(d.nameZh)}</option>`).join("")}
        </select>
        <input type="text" id="dw-deck-name" class="dw-search" style="max-width:200px;" value="${esc(draftDeck.nameZh)}" placeholder="自訂牌組名稱" aria-label="自訂牌組名稱">
      </div>
      <div class="dw-mobile-tabs">
        <button type="button" class="dw-mobile-tab ${mobileTab === "pool" ? "active" : ""}" data-dw-mtab="pool">可用卡牌池 (${eligiblePool.length})</button>
        <button type="button" class="dw-mobile-tab ${mobileTab === "deck" ? "active" : ""}" data-dw-mtab="deck">目前牌組 (${s.totalCards})</button>
      </div>
      <div class="dw-body" data-mobile-tab="${mobileTab}">
        <div class="dw-pane dw-pane-pool">
          <div class="dw-pane-head">
            <input type="search" id="dw-pool-search" class="dw-search" value="${esc(poolSearch)}" placeholder="搜尋卡名、英文名或能力...">
            <select id="dw-filter-exp" class="dw-filter-select">
              <option value="all" ${poolFilterExp === "all" ? "selected" : ""}>全部擴充</option>
              <option value="base" ${poolFilterExp === "base" ? "selected" : ""}>狂獵本體</option>
              <option value="hos" ${poolFilterExp === "hos" ? "selected" : ""}>石之心</option>
              <option value="baw" ${poolFilterExp === "baw" ? "selected" : ""}>血與酒</option>
            </select>
            <select id="dw-filter-type" class="dw-filter-select">
              <option value="all" ${poolFilterType === "all" ? "selected" : ""}>全部類型</option>
              <option value="hero" ${poolFilterType === "hero" ? "selected" : ""}>英雄</option>
              <option value="unit" ${poolFilterType === "unit" ? "selected" : ""}>一般單位</option>
              <option value="special" ${poolFilterType === "special" ? "selected" : ""}>特殊與天氣</option>
            </select>
          </div>
          <div class="dw-list">
            ${eligiblePool.map((c, idx) => {
              const cnt = getCardCountInDraft(c.id);
              const abLabels = DATA.getAbilityListForCard(c).map(a => `${a.symbol || ""}${a.shortZh || a.nameZh}`).join(" ");
              return `
                <div class="dw-card-row ${cnt > 0 ? "in-deck" : ""}">
                  <img class="dw-card-thumb" ${cardImgAttrs(c, { size: "thumb", priority: idx < 16 ? "high" : "lazy", surface: "workshop-pool" })} alt="${esc(c.nameZh)}" width="180" height="259" data-dw-inspect="${c.id}">
                  <div class="dw-card-info" data-dw-inspect="${c.id}">
                    <div class="dw-card-name">${c.hero ? "★ " : ""}${esc(c.nameZh)} <span style="font-weight:400;color:#a89670;font-size:0.74rem;">${esc(c.nameEn)}</span></div>
                    <div class="dw-card-meta">
                      ${c.type === "unit" ? `戰力 ${c.strength}・${esc(DATA.ROWS[c.row]?.shortZh || c.row)}` : esc(DATA.ROWS[c.row]?.shortZh || "特殊")}
                      ${abLabels ? `・${esc(abLabels)}` : ""}
                      ・${esc(DATA.getExpansionLabelZh(c.expansion))}
                    </div>
                  </div>
                  <div class="dw-card-controls">
                    <button type="button" class="dw-qty-btn" data-dw-delta="-1" data-dw-cid="${c.id}" ${cnt <= 0 ? "disabled" : ""}>−</button>
                    <span class="dw-qty-val">${cnt}/${c.maxCopies || 1}</span>
                    <button type="button" class="dw-qty-btn" data-dw-delta="1" data-dw-cid="${c.id}" ${cnt >= (c.maxCopies || 1) ? "disabled" : ""}>+</button>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        </div>

        <div class="dw-pane dw-pane-deck">
          <div class="dw-stats-box">
            <div class="dw-stats-grid dw-stats-grid-adv">
              <div class="dw-stat-pill ${s.unitCount >= lim.minUnits ? "ok" : "bad"}"><span>單位牌</span><strong>${s.unitCount} / ${lim.minUnits}+</strong></div>
              <div class="dw-stat-pill ${s.specialCount <= lim.maxSpecials ? "ok" : "bad"}"><span>特殊＋天氣</span><strong>${s.specialCount} / ${lim.maxSpecials}</strong></div>
              <div class="dw-stat-pill ${isAdv ? (s.spyCount <= lim.maxSpies ? "ok" : "bad") : ""}"><span>間諜牌</span><strong>${isAdv ? `${s.spyCount} / ${lim.maxSpies}` : s.spyCount}</strong></div>
              <div class="dw-stat-pill ${isAdv ? (s.medicCount <= lim.maxMedics ? "ok" : "bad") : ""}"><span>醫護牌</span><strong>${isAdv ? `${s.medicCount} / ${lim.maxMedics}` : s.medicCount}</strong></div>
              <div class="dw-stat-pill ${isAdv ? (s.totalStrength <= lim.maxStrength ? "ok" : "bad") : ""}"><span>總基礎戰力</span><strong>${isAdv ? `${s.totalStrength} / ${lim.maxStrength}` : s.totalStrength}</strong></div>
              <div class="dw-stat-pill"><span>英雄數</span><strong>${s.heroCount}</strong></div>
            </div>
            <div style="color:#c8b68e;font-size:0.72rem;">
              戰列：近戰 ${s.rowDist.close}｜遠程 ${s.rowDist.ranged}｜攻城 ${s.rowDist.siege}｜敏捷 ${s.rowDist.agile}
              &nbsp;·&nbsp;
              集結 ${s.abilityDist.muster}｜連結 ${s.abilityDist.bond}｜狂戰 ${s.abilityDist.berserker}
            </div>
            ${isAdv && advPremade && advPremade.tipZh ? `<div class="dw-adv-tip">💡 進階戰術建議：${esc(advPremade.tipZh)}</div>` : ""}
            <div class="ce-leader-strip" style="margin-top:8px;">
              ${leaders.map(ld => `
                <button type="button" class="ce-leader-chip ${Number(draftDeck.leaderId) === Number(ld.id) ? "active" : ""}" data-dw-leader="${ld.id}">
                  <img ${cardImgAttrs(ld, { size: "thumb", priority: "eager", surface: "workshop-leader" })} alt="${esc(ld.nameZh)}" width="180" height="259">
                  <div>
                    <span class="lc-name">${esc(ld.nameZh)}</span>
                    <span class="lc-tag">${ld.isPassive ? "被動領袖" : "主動領袖"}・${esc(DATA.getExpansionLabelZh(ld.expansion))}</span>
                  </div>
                </button>
              `).join("")}
            </div>
            ${val.valid
              ? `<div class="dw-valid-ok">✓ 符合「${isAdv ? "進階對決" : "標準對決"}」全部規範！可直接儲存並開戰。</div>`
              : `<div class="dw-errors">${val.errors.map(e => `• ${esc(e)}`).join("<br>")}</div>`
            }
          </div>
          <div class="dw-list">
            ${deckCardsSorted.map(({ def: c, count }, idx) => `
              <div class="dw-card-row in-deck">
                <img class="dw-card-thumb" ${cardImgAttrs(c, { size: "thumb", priority: idx < 24 ? "eager" : "lazy", surface: "workshop-deck" })} alt="${esc(c.nameZh)}" width="180" height="259" data-dw-inspect="${c.id}">
                <div class="dw-card-info" data-dw-inspect="${c.id}">
                  <div class="dw-card-name">${c.hero ? "★ " : ""}${esc(c.nameZh)}</div>
                  <div class="dw-card-meta">${c.type === "unit" ? `戰力 ${c.strength}・${esc(DATA.ROWS[c.row]?.shortZh || "")}` : "特殊／天氣"}</div>
                </div>
                <div class="dw-card-controls">
                  <button type="button" class="dw-qty-btn" data-dw-delta="-1" data-dw-cid="${c.id}">−</button>
                  <span class="dw-qty-val">×${count}</span>
                  <button type="button" class="dw-qty-btn" data-dw-delta="1" data-dw-cid="${c.id}" ${count >= (c.maxCopies || 1) ? "disabled" : ""}>+</button>
                </div>
              </div>
            `).join("")}
          </div>
        </div>
      </div>
      <div class="dw-deck-actions">
        <button type="button" id="dw-btn-save" class="btn-primary-md">${val.valid ? "儲存牌組" : "儲存為草稿"}</button>
        <button type="button" id="dw-btn-duplicate" class="btn-secondary">另存副本</button>
        <button type="button" id="dw-btn-restore" class="btn-ghost-sm">還原${isAdv ? "進階" : "標準"}預設</button>
        ${draftDeck.id ? `<button type="button" id="dw-btn-delete" class="btn-ghost-sm" style="color:#ff9488;">刪除此牌組</button>` : ""}
        <button type="button" id="dw-btn-battle" class="btn-primary-md" style="margin-left:auto;" ${val.valid ? "" : "disabled"}>用此牌組開戰</button>
      </div>
    `;

    if (window.GwentImage) window.GwentImage.observeContainer(overlayEl);
    bindEvents();
  }

  function bindEvents() {
    const el = overlayEl;
    if (!el) return;
    el.querySelector("#dw-btn-close").onclick = close;
    el.querySelectorAll("[data-dw-mode]").forEach(btn => {
      btn.onclick = () => {
        activePlayMode = btn.getAttribute("data-dw-mode") === "advanced" ? "advanced" : "standard";
        render();
      };
    });
    el.querySelectorAll("[data-dw-faction]").forEach(btn => {
      btn.onclick = () => {
        activeFaction = btn.getAttribute("data-dw-faction");
        loadDeckIntoDraft(null);
        render();
      };
    });
    el.querySelectorAll("[data-dw-mtab]").forEach(btn => {
      btn.onclick = () => {
        mobileTab = btn.getAttribute("data-dw-mtab");
        render();
      };
    });
    const picker = el.querySelector("#dw-deck-picker");
    if (picker) picker.onchange = () => { loadDeckIntoDraft(picker.value); render(); };
    const nameInput = el.querySelector("#dw-deck-name");
    if (nameInput) nameInput.oninput = () => { draftDeck.nameZh = nameInput.value; };
    const searchInput = el.querySelector("#dw-pool-search");
    if (searchInput) searchInput.oninput = () => { poolSearch = searchInput.value; render(); };
    const expSel = el.querySelector("#dw-filter-exp");
    if (expSel) expSel.onchange = () => { poolFilterExp = expSel.value; render(); };
    const typeSel = el.querySelector("#dw-filter-type");
    if (typeSel) typeSel.onchange = () => { poolFilterType = typeSel.value; render(); };

    el.querySelectorAll("[data-dw-leader]").forEach(btn => {
      btn.onclick = () => {
        draftDeck.leaderId = Number(btn.getAttribute("data-dw-leader"));
        render();
      };
    });
    el.querySelectorAll("[data-dw-delta]").forEach(btn => {
      btn.onclick = () => {
        setCardCountInDraft(Number(btn.getAttribute("data-dw-cid")), Number(btn.getAttribute("data-dw-delta")));
      };
    });
    el.querySelectorAll("[data-dw-inspect]").forEach(node => {
      node.onclick = () => openCardInspect(Number(node.getAttribute("data-dw-inspect")));
    });

    el.querySelector("#dw-btn-save").onclick = () => saveCurrentDraft(false);
    el.querySelector("#dw-btn-duplicate").onclick = () => {
      draftDeck.nameZh = `${draftDeck.nameZh} (副本)`;
      saveCurrentDraft(true);
    };
    el.querySelector("#dw-btn-restore").onclick = () => {
      const premade = DATA.getPremadeDeckForMode
        ? DATA.getPremadeDeckForMode(activeFaction, activeContentSet, activePlayMode)
        : DATA.getPremadeDeckForContentSet(activeFaction, activeContentSet);
      draftDeck.leaderId = premade.leaderId;
      draftDeck.entries = premade.entries.map(([cid, cnt]) => [cid, cnt]);
      render();
    };
    const delBtn = el.querySelector("#dw-btn-delete");
    if (delBtn) delBtn.onclick = deleteCurrentDeck;
    el.querySelector("#dw-btn-battle").onclick = () => {
      const val = DATA.validateDeck(draftDeck, activeContentSet, activePlayMode);
      if (!val.valid) return;
      const saved = saveCurrentDraft(false);
      close();
      if (typeof onStartWithDeckCb === "function") {
        onStartWithDeckCb(saved, activeContentSet, activePlayMode);
      }
    };
  }

  return {
    STORAGE_KEY,
    open,
    close,
    loadCustomDecks,
    getDecksForFaction,
    getDeckById,
    exportDecksForCloud,
    importDecksFromCloud
  };
})();
