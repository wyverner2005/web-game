/* ==========================================================================
   GWENT TACTICS — Visual FX & Weather Banner Layer (v1.0.0)
   ========================================================================== */
(function (global) {
  "use strict";

  let bannerTimer = null;

  function showBanner(title, subtitle = "", duration = 1600) {
    const layer = document.getElementById("fx-banner-layer");
    if (!layer) return;
    layer.innerHTML = `<div class="fx-banner-card"><div class="fx-banner-title">${title}</div>${subtitle ? `<div class="fx-banner-sub">${subtitle}</div>` : ""}</div>`;
    layer.classList.add("active");
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => {
      layer.classList.remove("active");
    }, duration);
  }

  function showToast(msg, duration = 2400) {
    const el = document.getElementById("app-toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.add("hidden"), duration);
  }

  global.GwentFX = { showBanner, showToast };
})(typeof window !== "undefined" ? window : globalThis);
