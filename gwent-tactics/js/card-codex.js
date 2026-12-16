/* ==========================================================================
   GWENT TACTICS — Card Codex & Deck Research Analytics (v1.0.0)
   ========================================================================== */
(function (global) {
  "use strict";

  const getData = () => global.GwentData;
  const getAssets = () => global.GwentAssets;
  const getQI = () => global.GwentQuickInfo;

  let filterFaction = "all";
  let filterTier = "all";
  let filterRow = "all";
  let searchText = "";

  function renderCodex() {
    const D = getData();
    const A = getAssets();
    const grid = document.getElementById("codex-grid");
    const countEl = document.getElementById("codex-count");
    if (!grid) return;

    const q = searchText.trim().toLowerCase();
    const list = D.CARDS.filter(c => {
      if (filterFaction !== "all" && c.faction !== filterFaction) return false;
      if (filterTier !== "all" && c.tier !== filterTier) return false;
      if (filterRow !== "all" && c.row !== filterRow) return false;
      if (q) {
        const hay = `${c.name} ${c.desc} ${(c.tags || []).join(" ")} ${(c.keywords || []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (countEl) countEl.textContent = `顯示 ${list.length} / ${D.CARDS.length} 張卡牌`;

    grid.innerHTML = list.map(c => {
      const fObj = D.getFactionById(c.faction);
      const fName = fObj ? fObj.nameZh : "中立";
      const rowBadge = c.row === "melee" ? "近戰" : c.row === "ranged" ? "遠程" : "任意";
      return `
        <article class="codex-card ${c.tier === "gold" ? "tier-gold" : "tier-bronze"}" data-cid="${c.id}" tabindex="0" role="button" aria-label="${c.name}">
          <div class="codex-card-art">
            <img src="${A.getCardArtUrl(c)}" alt="${c.name}" loading="lazy">
            ${c.type === "unit" ? `<span class="codex-power">${c.power}</span>` : `<span class="codex-special-tag">特殊</span>`}
            <span class="codex-prov">💎 ${c.provision}</span>
          </div>
          <div class="codex-card-body">
            <div class="codex-card-name">${c.name}</div>
            <div class="codex-card-meta">${fName} · ${rowBadge}</div>
            <div class="codex-card-desc">${c.desc}</div>
          </div>
        </article>`;
    }).join("");

    grid.querySelectorAll(".codex-card").forEach(el => {
      el.addEventListener("click", () => {
        const card = D.getCardById(el.dataset.cid);
        if (card && getQI()) getQI().openCardModal(card);
      });
    });
  }

  function renderDeckResearch(deckIds, leaderId) {
    const D = getData();
    const container = document.getElementById("deck-research-body");
    if (!container) return;

    const ldr = D.getLeaderById(leaderId);
    const cap = D.BASE_PROVISIONS + (ldr ? ldr.provisionBonus : 15);
    const cards = deckIds.map(id => D.getCardById(id)).filter(Boolean);
    const totalProv = cards.reduce((s, c) => s + c.provision, 0);
    const goldCount = cards.filter(c => c.tier === "gold").length;
    const bronzeCount = cards.filter(c => c.tier === "bronze").length;
    const unitCount = cards.filter(c => c.type === "unit").length;
    const specialCount = cards.filter(c => c.type === "special").length;

    // Provision curve buckets: 4, 5, 6, 7-8, 9+
    const buckets = { "4": 0, "5": 0, "6": 0, "7-8": 0, "9+": 0 };
    cards.forEach(c => {
      if (c.provision <= 4) buckets["4"]++;
      else if (c.provision === 5) buckets["5"]++;
      else if (c.provision === 6) buckets["6"]++;
      else if (c.provision <= 8) buckets["7-8"]++;
      else buckets["9+"]++;
    });
    const maxB = Math.max(1, ...Object.values(buckets));

    // Probability of drawing at least 1 of a specific Gold card in R1 (10 cards + 2 mulligans = ~12/N)
    const n = Math.max(1, cards.length);
    const pSee1 = (1 - ((n - 1) / n) * ((n - 12) >= 0 ? (n - 12) / n : 0));
    const pHyper = n >= 12 ? (1 - ( ( (n - 10) / n ) * ( (n - 12) / (n - 10) ) ) ) : 1;
    const drawPct = Math.round((12 / n) * 100);

    container.innerHTML = `
      <div class="research-kpi-row">
        <div class="research-kpi"><span>總張數</span><strong>${cards.length} 張</strong></div>
        <div class="research-kpi"><span>資源點</span><strong>${totalProv} / ${cap}</strong></div>
        <div class="research-kpi"><span>金卡 / 銅卡</span><strong>${goldCount} / ${bronzeCount}</strong></div>
        <div class="research-kpi"><span>單位 / 特殊</span><strong>${unitCount} / ${specialCount}</strong></div>
      </div>
      <h4 class="research-sub">資源點曲線分布 (Provision Curve)</h4>
      <div class="research-curve">
        ${Object.entries(buckets).map(([lbl, val]) => `
          <div class="curve-col">
            <div class="curve-val">${val}</div>
            <div class="curve-bar-wrap"><div class="curve-bar" style="height:${Math.round((val / maxB) * 100)}%"></div></div>
            <div class="curve-lbl">${lbl}費</div>
          </div>
        `).join("")}
      </div>
      <div class="research-note">
        <strong>R1 檢索期望值：</strong>以 ${cards.length} 張牌組計算（首抽 10 張＋換牌 2 張），單張關鍵金卡在第一回合上手機率約 <strong>${Math.min(100, drawPct)}%</strong>；維持 25 張精簡牌組可最大化核心金卡穩定度。
      </div>
    `;
  }

  function initCodexEvents() {
    const fSel = document.getElementById("codex-filter-faction");
    const tSel = document.getElementById("codex-filter-tier");
    const rSel = document.getElementById("codex-filter-row");
    const sInp = document.getElementById("codex-search");

    if (fSel) fSel.addEventListener("change", e => { filterFaction = e.target.value; renderCodex(); });
    if (tSel) tSel.addEventListener("change", e => { filterTier = e.target.value; renderCodex(); });
    if (rSel) rSel.addEventListener("change", e => { filterRow = e.target.value; renderCodex(); });
    if (sInp) sInp.addEventListener("input", e => { searchText = e.target.value; renderCodex(); });
  }

  global.CardCodex = {
    renderCodex,
    renderDeckResearch,
    initCodexEvents
  };
})(typeof window !== "undefined" ? window : globalThis);
