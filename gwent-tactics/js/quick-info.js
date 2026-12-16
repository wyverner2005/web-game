/* ==========================================================================
   GWENT TACTICS — Card Zoom Inspector & Parchment Quick-Info Popover
   ========================================================================== */
(function (global) {
  "use strict";

  const getData = () => global.GwentData;
  const getAssets = () => global.GwentAssets;

  function renderKeywordChips(keywords = []) {
    const D = getData();
    if (!keywords || !keywords.length) return "";
    return keywords.map(k => {
      const kw = D.KEYWORDS[k];
      if (!kw) return "";
      return `<div class="qi-kw-item"><span class="qi-kw-name">${kw.name}</span>：<span class="qi-kw-desc">${kw.desc}</span></div>`;
    }).join("");
  }

  function openCardModal(cardOrUnit) {
    const D = getData();
    const A = getAssets();
    const modal = document.getElementById("card-inspect-modal");
    const body = document.getElementById("card-inspect-body");
    if (!modal || !body || !cardOrUnit) return;

    const def = cardOrUnit.cardId ? D.getCardById(cardOrUnit.cardId) : cardOrUnit;
    const isUnit = cardOrUnit.uid !== undefined;
    const name = (def && def.name) || cardOrUnit.name;
    const factionObj = D.getFactionById((def && def.faction) || cardOrUnit.faction);
    const factionName = factionObj ? factionObj.nameZh : "中立";
    const rowMap = { melee: "近戰排", ranged: "遠程排", any: "任意排" };
    const rowLabel = rowMap[(def && def.row) || cardOrUnit.rowLock || "any"] || "任意排";
    const artUrl = def ? A.getCardArtUrl(def) : A.getCardArtUrl("token");
    const tags = ((def && def.tags) || cardOrUnit.tags || []).join(" · ");
    const keywords = (def && def.keywords) || cardOrUnit.keywords || [];
    const desc = (def && def.desc) || "衍生召喚單位。";

    let liveStats = "";
    if (isUnit) {
      const statuses = [];
      if (cardOrUnit.armor > 0) statuses.push(`🛡 護甲 ${cardOrUnit.armor}`);
      if (cardOrUnit.shield) statuses.push("🔰 護盾");
      if (cardOrUnit.vitality > 0) statuses.push(`💚 活力 ${cardOrUnit.vitality}`);
      if (cardOrUnit.bleeding > 0) statuses.push(`🩸 流血 ${cardOrUnit.bleeding}`);
      if (cardOrUnit.poison > 0) statuses.push(`☠ 中毒 ${cardOrUnit.poison}/2`);
      if (cardOrUnit.locked) statuses.push("🔒 鎖定");
      if (cardOrUnit.veil) statuses.push("✨ 面紗");
      if (cardOrUnit.defender) statuses.push("🏰 衛士");
      if (cardOrUnit.resilience) statuses.push("♾ 堅韌");
      if (cardOrUnit.doomed) statuses.push("💀 註定");
      liveStats = `
        <div class="inspect-live-box">
          <div>當前戰力：<strong>${cardOrUnit.power}</strong>（基礎 ${cardOrUnit.basePower}）</div>
          ${statuses.length ? `<div class="inspect-status-line">${statuses.join(" ｜ ")}</div>` : ""}
        </div>`;
    }

    body.innerHTML = `
      <div class="inspect-layout">
        <div class="inspect-art-col">
          <div class="inspect-card-frame ${(def && def.tier) === "gold" ? "tier-gold" : "tier-bronze"}">
            <img src="${artUrl}" alt="${name}" class="inspect-art-img">
            ${(def && def.type === "unit") || isUnit ? `<span class="inspect-power-badge">${isUnit ? cardOrUnit.power : def.power}</span>` : ""}
            ${def && def.provision ? `<span class="inspect-prov-badge">💎 ${def.provision}</span>` : ""}
          </div>
        </div>
        <div class="inspect-info-col">
          <div class="inspect-meta-row">
            <span class="inspect-faction-pill">${factionName}</span>
            <span class="inspect-tier-pill">${(def && def.tier) === "gold" ? "金色傳奇" : "銅色精銳"}</span>
            <span class="inspect-row-pill">${rowLabel}</span>
          </div>
          <h3 class="inspect-title">${name}</h3>
          ${tags ? `<div class="inspect-tags">${tags}</div>` : ""}
          ${liveStats}
          <div class="inspect-desc-parchment">${desc}</div>
          ${keywords.length ? `<div class="inspect-keywords">${renderKeywordChips(keywords)}</div>` : ""}
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
  }

  function closeCardModal() {
    const modal = document.getElementById("card-inspect-modal");
    if (modal) modal.classList.add("hidden");
  }

  global.GwentQuickInfo = { openCardModal, closeCardModal };
})(typeof window !== "undefined" ? window : globalThis);
