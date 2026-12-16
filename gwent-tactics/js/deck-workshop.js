/* ==========================================================================
   GWENT TACTICS — Custom Deck Workshop (v1.0.0)
   Isolated localStorage key: gt2r_custom_decks
   ========================================================================== */
(function (global) {
  "use strict";

  const DECKS_KEY = "gt2r_custom_decks";
  const getData = () => global.GwentData;
  const getAssets = () => global.GwentAssets;
  const getFX = () => global.GwentFX;
  const getCodex = () => global.CardCodex;

  let customDecks = [];
  let editingDeck = null; // { id, name, faction, leaderId, stratagemId, cards: [] }

  function loadDecks() {
    try {
      const raw = localStorage.getItem(DECKS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) customDecks = parsed;
      }
    } catch (e) {}
    return customDecks;
  }

  function saveDecks() {
    try {
      localStorage.setItem(DECKS_KEY, JSON.stringify(customDecks));
    } catch (e) {}
    if (typeof global.gt2rSyncCloud === "function") {
      global.gt2rSyncCloud();
    }
  }

  function getCustomDecks() {
    if (!customDecks.length) loadDecks();
    return customDecks;
  }

  function setCustomDecksFromCloud(arr) {
    if (Array.isArray(arr)) {
      customDecks = arr;
      try { localStorage.setItem(DECKS_KEY, JSON.stringify(customDecks)); } catch (e) {}
    }
  }

  function startNewDeck(factionId) {
    const D = getData();
    const starter = D.STARTER_DECKS[factionId] || D.STARTER_DECKS.ironbound;
    editingDeck = {
      id: "deck_" + Date.now(),
      name: `${D.getFactionById(factionId).nameZh}自訂牌組`,
      faction: factionId,
      leaderId: starter.leaderId,
      stratagemId: starter.stratagemId,
      cards: starter.cards.slice()
    };
    renderWorkshop();
  }

  function loadExistingDeck(deckId) {
    const found = getCustomDecks().find(d => d.id === deckId);
    if (!found) return;
    editingDeck = {
      ...found,
      cards: found.cards.slice()
    };
    renderWorkshop();
  }

  function getDeckStats(deck) {
    const D = getData();
    const ldr = D.getLeaderById(deck.leaderId);
    const cap = D.BASE_PROVISIONS + (ldr ? ldr.provisionBonus : 15);
    const prov = deck.cards.reduce((s, cid) => {
      const c = D.getCardById(cid);
      return s + (c ? c.provision : 0);
    }, 0);
    const count = deck.cards.length;
    const valid = count >= D.MIN_DECK_SIZE && count <= D.MAX_DECK_SIZE && prov <= cap;
    return { cap, prov, count, valid };
  }

  function addCard(cid) {
    if (!editingDeck) return;
    const D = getData();
    const card = D.getCardById(cid);
    if (!card) return;
    const curCopies = editingDeck.cards.filter(x => x === cid).length;
    const maxCopies = card.tier === "gold" ? 1 : 2;
    if (curCopies >= maxCopies) {
      getFX() && getFX().showToast(`${card.tier === "gold" ? "金卡" : "銅卡"}最多只能放入 ${maxCopies} 張`);
      return;
    }
    if (editingDeck.cards.length >= D.MAX_DECK_SIZE) {
      getFX() && getFX().showToast(`牌組上限為 ${D.MAX_DECK_SIZE} 張`);
      return;
    }
    editingDeck.cards.push(cid);
    renderWorkshop();
  }

  function removeCard(cid) {
    if (!editingDeck) return;
    const idx = editingDeck.cards.lastIndexOf(cid);
    if (idx !== -1) {
      editingDeck.cards.splice(idx, 1);
      renderWorkshop();
    }
  }

  function saveCurrentDeck() {
    if (!editingDeck) return;
    const stats = getDeckStats(editingDeck);
    if (!stats.valid) {
      getFX() && getFX().showToast(`牌組不合法：需 ≥ 25 張且資源點 ≤ ${stats.cap}`);
      return false;
    }
    const nameInput = document.getElementById("ws-deck-name");
    if (nameInput && nameInput.value.trim()) editingDeck.name = nameInput.value.trim();

    loadDecks();
    const idx = customDecks.findIndex(d => d.id === editingDeck.id);
    const copy = { ...editingDeck, cards: editingDeck.cards.slice(), updatedAt: Date.now() };
    if (idx !== -1) customDecks[idx] = copy;
    else customDecks.push(copy);
    saveDecks();
    getFX() && getFX().showToast(`已儲存牌組「${copy.name}」`);
    renderSavedList();
    return true;
  }

  function deleteDeck(deckId) {
    loadDecks();
    customDecks = customDecks.filter(d => d.id !== deckId);
    saveDecks();
    renderSavedList();
    getFX() && getFX().showToast("已刪除自訂牌組");
  }

  function renderSavedList() {
    const D = getData();
    const wrap = document.getElementById("ws-saved-list");
    if (!wrap) return;
    const list = getCustomDecks();
    if (!list.length) {
      wrap.innerHTML = `<div class="ws-empty">尚無自訂牌組，可從上方選擇陣營建立或複製預組牌組。</div>`;
      return;
    }
    wrap.innerHTML = list.map(d => {
      const f = D.getFactionById(d.faction);
      const st = getDeckStats(d);
      return `
        <div class="ws-saved-item">
          <div>
            <strong>${d.name}</strong>
            <div class="ws-saved-meta">${f ? f.nameZh : d.faction} · ${st.count} 張 · 💎 ${st.prov}/${st.cap}</div>
          </div>
          <div class="ws-saved-actions">
            <button type="button" class="btn-ghost-xs ws-load-btn" data-id="${d.id}">編輯</button>
            <button type="button" class="btn-ghost-xs ws-del-btn" data-id="${d.id}">刪除</button>
          </div>
        </div>`;
    }).join("");

    wrap.querySelectorAll(".ws-load-btn").forEach(b => b.addEventListener("click", () => loadExistingDeck(b.dataset.id)));
    wrap.querySelectorAll(".ws-del-btn").forEach(b => b.addEventListener("click", () => deleteDeck(b.dataset.id)));
  }

  function renderWorkshop() {
    const D = getData();
    const A = getAssets();
    if (!editingDeck) startNewDeck("ironbound");

    const stats = getDeckStats(editingDeck);
    const nameEl = document.getElementById("ws-deck-name");
    const statusEl = document.getElementById("ws-deck-status");
    const ldrSel = document.getElementById("ws-leader-select");
    const stratSel = document.getElementById("ws-strat-select");
    const poolEl = document.getElementById("ws-pool-grid");
    const listEl = document.getElementById("ws-deck-list");

    if (nameEl) nameEl.value = editingDeck.name;
    if (statusEl) {
      statusEl.innerHTML = `<span class="${stats.count >= 25 ? "ok" : "warn"}">張數：${stats.count}/25+</span> ｜ <span class="${stats.prov <= stats.cap ? "ok" : "warn"}">資源點：${stats.prov}/${stats.cap}</span>`;
    }

    if (ldrSel) {
      const fLeaders = D.LEADERS.filter(l => l.faction === editingDeck.faction);
      ldrSel.innerHTML = fLeaders.map(l => `<option value="${l.id}" ${l.id === editingDeck.leaderId ? "selected" : ""}>${l.name} (+${l.provisionBonus}費)</option>`).join("");
    }
    if (stratSel) {
      stratSel.innerHTML = D.STRATAGEMS.map(s => `<option value="${s.id}" ${s.id === editingDeck.stratagemId ? "selected" : ""}>${s.name}</option>`).join("");
    }

    // Card pool (faction + neutral)
    const pool = D.CARDS.filter(c => c.faction === editingDeck.faction || c.faction === "neutral")
      .sort((a, b) => b.provision - a.provision);

    if (poolEl) {
      poolEl.innerHTML = pool.map(c => {
        const cnt = editingDeck.cards.filter(x => x === c.id).length;
        const max = c.tier === "gold" ? 1 : 2;
        return `
          <div class="ws-pool-card ${c.tier === "gold" ? "tier-gold" : "tier-bronze"} ${cnt >= max ? "maxed" : ""}" data-cid="${c.id}">
            <img src="${A.getCardArtUrl(c)}" alt="${c.name}">
            <div class="ws-pool-info">
              <div class="ws-pool-name">${c.name}</div>
              <div class="ws-pool-sub">${c.type === "unit" ? `⚔ ${c.power}` : "✨ 特殊"} · 💎 ${c.provision} · (${cnt}/${max})</div>
            </div>
          </div>`;
      }).join("");
      poolEl.querySelectorAll(".ws-pool-card").forEach(el => {
        el.addEventListener("click", () => addCard(el.dataset.cid));
      });
    }

    // Current deck list grouped
    if (listEl) {
      const counts = new Map();
      editingDeck.cards.forEach(cid => counts.set(cid, (counts.get(cid) || 0) + 1));
      const entries = Array.from(counts.entries()).map(([cid, cnt]) => ({ card: D.getCardById(cid), cnt }))
        .filter(x => x.card)
        .sort((a, b) => b.card.provision - a.card.provision);

      listEl.innerHTML = entries.map(({ card, cnt }) => `
        <div class="ws-deck-row ${card.tier === "gold" ? "tier-gold" : "tier-bronze"}" data-cid="${card.id}">
          <span class="ws-row-prov">💎 ${card.provision}</span>
          <span class="ws-row-name">${card.name}</span>
          <span class="ws-row-cnt">×${cnt}</span>
        </div>
      `).join("");
      listEl.querySelectorAll(".ws-deck-row").forEach(el => {
        el.addEventListener("click", () => removeCard(el.dataset.cid));
      });
    }

    if (getCodex()) {
      getCodex().renderDeckResearch(editingDeck.cards, editingDeck.leaderId);
    }
    renderSavedList();
  }

  function initWorkshopEvents() {
    loadDecks();
    const fSel = document.getElementById("ws-faction-select");
    const lSel = document.getElementById("ws-leader-select");
    const sSel = document.getElementById("ws-strat-select");
    const saveBtn = document.getElementById("ws-save-btn");
    const resetBtn = document.getElementById("ws-reset-starter-btn");

    if (fSel) fSel.addEventListener("change", e => startNewDeck(e.target.value));
    if (lSel) lSel.addEventListener("change", e => { if (editingDeck) { editingDeck.leaderId = e.target.value; renderWorkshop(); } });
    if (sSel) sSel.addEventListener("change", e => { if (editingDeck) { editingDeck.stratagemId = e.target.value; renderWorkshop(); } });
    if (saveBtn) saveBtn.addEventListener("click", saveCurrentDeck);
    if (resetBtn) resetBtn.addEventListener("click", () => { if (editingDeck) startNewDeck(editingDeck.faction); });
  }

  global.DeckWorkshop = {
    getCustomDecks,
    setCustomDecksFromCloud,
    renderWorkshop,
    initWorkshopEvents,
    getDeckStats
  };
})(typeof window !== "undefined" ? window : globalThis);
