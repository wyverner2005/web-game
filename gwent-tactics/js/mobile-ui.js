/* ==========================================================================
   GWENT TACTICS — Mobile Portrait/Landscape & PWA Install Guide (v1.0.0)
   ========================================================================== */
(function (global) {
  "use strict";

  let deferredPrompt = null;

  global.addEventListener("beforeinstallprompt", e => {
    e.preventDefault();
    deferredPrompt = e;
    const wrap = document.getElementById("pwa-native-install-wrap");
    if (wrap) wrap.classList.remove("hidden");
  });

  document.addEventListener("DOMContentLoaded", () => {
    const guideModal = document.getElementById("pwa-guide-modal");
    document.getElementById("btn-pwa-install")?.addEventListener("click", () => guideModal?.classList.remove("hidden"));
    document.getElementById("btn-close-pwa-guide")?.addEventListener("click", () => guideModal?.classList.add("hidden"));
    document.getElementById("btn-pwa-guide-ok")?.addEventListener("click", () => guideModal?.classList.add("hidden"));

    document.getElementById("btn-pwa-native-install")?.addEventListener("click", async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      await deferredPrompt.userChoice.catch(() => {});
      deferredPrompt = null;
      guideModal?.classList.add("hidden");
    });

    // Mobile tools menu toggle
    document.getElementById("btn-tools-menu")?.addEventListener("click", () => {
      document.getElementById("settings-modal")?.classList.remove("hidden");
    });
  });
})(typeof window !== "undefined" ? window : globalThis);
