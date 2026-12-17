"use strict";

/**
 * GWENT v3.3.1 — Unified Image Resolver, Retry, Fallback & Diagnostics (js/image-loader.js)
 *
 * Guarantees:
 *  1. Embedded Base64 assets (window.GWENT_ASSETS) ALWAYS resolve synchronously FIRST
 *     (query strings stripped before lookup), eliminating 404 race conditions.
 *  2. External WebP / SVG assets get automatic retry (up to 2 attempts with backoff),
 *     Full -> Thumb graceful downgrade, and heraldic SVG card fallback (never blank!).
 *  3. Deduplicated in-memory loaded cache & concurrency-limited preloader prevent
 *     duplicate requests and CDN stampedes.
 *  4. Full failure telemetry (getFailures / getStats / auditDom) for QA & diagnostics.
 */
window.GwentImage = (function () {
  const MAX_RETRIES = 2;
  const RETRY_DELAYS_MS = [350, 900];
  const MAX_FAILURE_LOG = 200;
  const DIAG_STORAGE_KEY = "gwent_img_diag_v331";

  const FACTION_COLORS = {
    realms: "#2b5aa0",
    nilfgaard: "#3b3529",
    monsters: "#8c2424",
    scoiatael: "#2c6b3f",
    skellige: "#6b42a6",
    neutral: "#5a4b32"
  };

  const loadedUrls = new Set();
  const inFlightUrls = new Map();
  const failureLog = [];
  const preloadQueue = [];
  let activePreloads = 0;
  const MAX_CONCURRENT_PRELOADS = 4;

  const stats = {
    embeddedHits: 0,
    externalResolved: 0,
    retries: 0,
    recovered: 0,
    fallbackThumb: 0,
    fallbackSvg: 0
  };

  function stripQuery(path) {
    if (!path || typeof path !== "string") return "";
    if (path.startsWith("data:") || path.startsWith("blob:")) return path;
    const idx = path.indexOf("?");
    return idx >= 0 ? path.slice(0, idx) : path;
  }

  function stripTransientParams(urlStr) {
    if (!urlStr || typeof urlStr !== "string") return "";
    if (urlStr.startsWith("data:") || urlStr.startsWith("blob:")) return urlStr;
    const qIdx = urlStr.indexOf("?");
    if (qIdx < 0) return urlStr;
    const base = urlStr.slice(0, qIdx);
    const params = urlStr.slice(qIdx + 1).split("&").filter(pair => {
      const key = pair.split("=")[0];
      return key && key !== "gw_r" && key !== "gw_t";
    });
    return params.length ? `${base}?${params.join("&")}` : base;
  }

  function normalizePath(path) {
    if (!path || typeof path !== "string") return "";
    if (path.startsWith("data:") || path.startsWith("blob:") || path.startsWith("http://") || path.startsWith("https://")) {
      return path;
    }
    return path.replace(/^\.\//, "");
  }

  /**
   * Canonical synchronous asset resolver.
   * Priority 1: window.GWENT_ASSETS (exact key OR query-stripped key).
   * Priority 2: External relative path (preserving version query like ?v=art.1).
   */
  function resolve(path) {
    if (!path || typeof path !== "string") return "";
    if (path.startsWith("data:") || path.startsWith("blob:")) return path;
    const norm = normalizePath(path);
    const assets = window.GWENT_ASSETS;
    if (assets) {
      if (Object.prototype.hasOwnProperty.call(assets, norm)) {
        stats.embeddedHits += 1;
        return assets[norm];
      }
      const clean = stripQuery(norm);
      if (clean && Object.prototype.hasOwnProperty.call(assets, clean)) {
        stats.embeddedHits += 1;
        return assets[clean];
      }
    }
    stats.externalResolved += 1;
    return norm;
  }

  function isEmbedded(path) {
    if (!path || typeof path !== "string") return false;
    if (path.startsWith("data:")) return true;
    const assets = window.GWENT_ASSETS;
    if (!assets) return false;
    const norm = normalizePath(path);
    return Object.prototype.hasOwnProperty.call(assets, norm) ||
      Object.prototype.hasOwnProperty.call(assets, stripQuery(norm));
  }

  function getRawThumb(cardDef) {
    const DATA = window.GWENT_DATA;
    if (!cardDef) return "";
    if (DATA && typeof DATA.getCardThumb === "function") return DATA.getCardThumb(cardDef);
    return cardDef.imgThumb || cardDef.img || cardDef.imagePath || "";
  }

  function getRawFull(cardDef) {
    const DATA = window.GWENT_DATA;
    if (!cardDef) return "";
    if (DATA && typeof DATA.getCardFull === "function") return DATA.getCardFull(cardDef);
    return cardDef.imgFull || cardDef.imagePath || cardDef.img || "";
  }

  function thumb(cardDef) {
    return resolve(getRawThumb(cardDef));
  }

  function full(cardDef) {
    return resolve(getRawFull(cardDef));
  }

  function escapeXml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function escapeAttr(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function buildFallbackSvg(name, factionId) {
    const bg = FACTION_COLORS[factionId] || FACTION_COLORS.neutral;
    const label = escapeXml((name || "GWENT").slice(0, 14));
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 259">` +
      `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0%" stop-color="${bg}"/><stop offset="100%" stop-color="#171410"/></linearGradient></defs>` +
      `<rect width="180" height="259" rx="10" fill="url(#g)" stroke="#c9a85c" stroke-width="4"/>` +
      `<rect x="10" y="10" width="160" height="239" rx="6" fill="none" stroke="#c9a85c" stroke-opacity="0.45" stroke-width="1.5"/>` +
      `<polygon points="90,56 122,108 90,160 58,108" fill="#c9a85c" fill-opacity="0.22" stroke="#e3c678" stroke-width="2"/>` +
      `<text x="90" y="198" text-anchor="middle" fill="#f3e6c8" font-family="serif" font-size="15" font-weight="bold">${label}</text>` +
      `<text x="90" y="222" text-anchor="middle" fill="#b8a57a" font-family="sans-serif" font-size="11">GWENT v3.3.1</text>` +
      `</svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  function persistDiagSummary() {
    try {
      if (typeof sessionStorage === "undefined") return;
      const summary = {
        updatedAt: Date.now(),
        stats: { ...stats, loadedCacheSize: loadedUrls.size },
        recentFailures: failureLog.slice(-20)
      };
      sessionStorage.setItem(DIAG_STORAGE_KEY, JSON.stringify(summary));
    } catch {}
  }

  function recordFailure(entry) {
    failureLog.push(entry);
    if (failureLog.length > MAX_FAILURE_LOG) {
      failureLog.splice(0, failureLog.length - MAX_FAILURE_LOG);
    }
    persistDiagSummary();
  }

  function updateFailureStatus(canonical, status) {
    for (let i = failureLog.length - 1; i >= 0; i--) {
      if (failureLog[i].canonical === canonical) {
        failureLog[i].status = status;
        failureLog[i].resolvedAt = Date.now();
        persistDiagSummary();
        return;
      }
    }
  }

  /**
   * Idempotent DOM img setter: avoids duplicate requests & flicker when re-rendering
   * persistent elements (leaders, shields, deck backs).
   */
  function setImgSrc(imgEl, rawPath, opts) {
    if (!imgEl || !rawPath) return "";
    const o = opts || {};
    const resolved = resolve(rawPath);
    const canonical = resolved.startsWith("data:") ? normalizePath(rawPath) : stripTransientParams(resolved);

    if (o.fallback) imgEl.dataset.gwFallback = resolve(o.fallback);
    if (o.cardId !== undefined && o.cardId !== null) imgEl.dataset.gwCardId = String(o.cardId);
    if (o.surface) imgEl.dataset.gwSurface = String(o.surface);
    if (o.name) imgEl.dataset.gwName = String(o.name);
    if (o.faction) imgEl.dataset.gwFaction = String(o.faction);

    // Skip reassigning if already loaded cleanly with the exact same canonical asset
    if (imgEl.dataset.gwCanonical === canonical && imgEl.getAttribute("src") && !(imgEl.complete && imgEl.naturalWidth === 0)) {
      return resolved;
    }

    imgEl.dataset.gwCanonical = canonical;
    imgEl.dataset.gwRetry = "0";
    delete imgEl.dataset.gwFallbackApplied;
    imgEl.src = resolved;
    return resolved;
  }

  /**
   * Generate resilient HTML attributes for an <img> tag in template literals.
   */
  function cardImgAttrs(def, opts) {
    const o = opts || {};
    const size = o.size === "full" ? "full" : "thumb";
    const rawPrimary = size === "full" ? getRawFull(def) : getRawThumb(def);
    const resolvedPrimary = resolve(rawPrimary);
    const resolvedThumb = size === "full" ? resolve(getRawThumb(def)) : "";
    const canonical = resolvedPrimary.startsWith("data:") ? normalizePath(rawPrimary) : stripTransientParams(resolvedPrimary);

    const attrs = [
      `src="${escapeAttr(resolvedPrimary)}"`,
      `data-gw-canonical="${escapeAttr(canonical)}"`
    ];
    if (def && def.id !== undefined) attrs.push(`data-gw-card-id="${escapeAttr(def.id)}"`);
    if (def && def.nameZh) attrs.push(`data-gw-name="${escapeAttr(def.nameZh)}"`);
    if (def && def.faction) attrs.push(`data-gw-faction="${escapeAttr(def.faction)}"`);
    if (o.surface) attrs.push(`data-gw-surface="${escapeAttr(o.surface)}"`);
    if (size === "full" && resolvedThumb && resolvedThumb !== resolvedPrimary) {
      attrs.push(`data-gw-fallback="${escapeAttr(resolvedThumb)}"`);
      // Instant visual backdrop using already-cached thumbnail while high-res decodes
      const safeThumbBg = resolvedThumb.replace(/"/g, "%22");
      attrs.push(`style="background-image:url(&quot;${escapeAttr(safeThumbBg)}&quot;);background-size:cover;background-position:center;"`);
    }
    if (o.priority === "high") {
      attrs.push(`loading="eager"`, `fetchpriority="high"`, `decoding="async"`);
    } else if (o.priority === "eager") {
      attrs.push(`loading="eager"`, `decoding="async"`);
    } else {
      attrs.push(`loading="lazy"`, `decoding="async"`);
    }
    return attrs.join(" ");
  }

  // ==================== AUTOMATIC RETRY & FALLBACK ====================
  function buildRetryUrl(canonical, attempt) {
    const clean = stripTransientParams(canonical);
    const sep = clean.includes("?") ? "&" : "?";
    if (attempt === 1) return `${clean}${sep}gw_r=1`;
    return `${clean}${sep}gw_r=${attempt}&gw_t=${Date.now()}`;
  }

  function handleImageError(img) {
    if (!img || img.tagName !== "IMG") return;
    const rawAttr = img.getAttribute("src") || "";
    if (!rawAttr || rawAttr.startsWith("data:image/svg+xml")) return;

    const canonical = img.dataset.gwCanonical || stripTransientParams(normalizePath(rawAttr));
    const surface = img.dataset.gwSurface || img.closest("[id]")?.id || "unknown";
    const cardId = img.dataset.gwCardId || null;

    // 1. Check if this asset actually exists in window.GWENT_ASSETS (query-stripped)
    if (!rawAttr.startsWith("data:")) {
      const embedded = resolve(canonical);
      if (embedded && embedded.startsWith("data:")) {
        img.dataset.gwCanonical = canonical;
        img.src = embedded;
        return;
      }
    }

    const attempt = Number(img.dataset.gwRetry || "0");
    if (attempt < MAX_RETRIES && !rawAttr.startsWith("data:")) {
      const nextAttempt = attempt + 1;
      img.dataset.gwRetry = String(nextAttempt);
      stats.retries += 1;
      recordFailure({
        ts: Date.now(),
        canonical,
        src: rawAttr,
        cardId,
        surface,
        attempt: nextAttempt,
        status: "retrying"
      });
      const delay = RETRY_DELAYS_MS[nextAttempt - 1] || 750;
      setTimeout(() => {
        if (!img.isConnected) return;
        if (img.dataset.gwCanonical && img.dataset.gwCanonical !== canonical) return;
        img.src = buildRetryUrl(canonical, nextAttempt);
      }, delay);
      return;
    }

    // 2. Tier-1 Fallback: Full -> Thumb (solves "thumbnail OK, full image failed")
    const fallbackUrl = img.dataset.gwFallback;
    if (fallbackUrl && img.dataset.gwFallbackApplied !== "thumb" && img.dataset.gwFallbackApplied !== "svg") {
      img.dataset.gwFallbackApplied = "thumb";
      stats.fallbackThumb += 1;
      recordFailure({
        ts: Date.now(),
        canonical,
        src: rawAttr,
        cardId,
        surface,
        attempt,
        status: "fallback_thumb",
        fallbackUrl: fallbackUrl.startsWith("data:") ? "[embedded-thumb]" : fallbackUrl
      });
      img.src = fallbackUrl;
      return;
    }

    // 3. Tier-2 Fallback: Heraldic SVG card placeholder (never leave blank/broken box!)
    if (img.dataset.gwFallbackApplied !== "svg") {
      img.dataset.gwFallbackApplied = "svg";
      stats.fallbackSvg += 1;
      recordFailure({
        ts: Date.now(),
        canonical,
        src: rawAttr,
        cardId,
        surface,
        attempt,
        status: "fallback_svg"
      });
      img.classList.add("gw-img-fallback");
      img.src = buildFallbackSvg(img.dataset.gwName || img.alt || "GWENT", img.dataset.gwFaction || "neutral");
    }
  }

  function handleImageLoad(img) {
    if (!img || img.tagName !== "IMG") return;
    const canonical = img.dataset.gwCanonical || stripTransientParams(normalizePath(img.getAttribute("src") || ""));
    if (canonical && !canonical.startsWith("data:image/svg+xml")) {
      loadedUrls.add(canonical);
    }
    if (Number(img.dataset.gwRetry || "0") > 0 && !img.dataset.gwFallbackApplied) {
      stats.recovered += 1;
      updateFailureStatus(canonical, "recovered");
    }
    img.classList.add("gw-img-loaded");
  }

  // ==================== DEDUPLICATED THROTTLED PRELOADER ====================
  function pumpPreloadQueue() {
    while (activePreloads < MAX_CONCURRENT_PRELOADS && preloadQueue.length > 0) {
      const url = preloadQueue.shift();
      if (!url || loadedUrls.has(url) || inFlightUrls.has(url)) continue;
      activePreloads += 1;
      const p = new Promise(done => {
        const loader = new Image();
        loader.decoding = "async";
        const finish = ok => {
          if (ok) loadedUrls.add(url);
          inFlightUrls.delete(url);
          activePreloads = Math.max(0, activePreloads - 1);
          done(ok);
          pumpPreloadQueue();
        };
        loader.onload = () => finish(true);
        loader.onerror = () => finish(false);
        loader.src = url;
      });
      inFlightUrls.set(url, p);
    }
  }

  function preload(paths) {
    if (!Array.isArray(paths) || typeof Image === "undefined") return;
    for (const raw of paths) {
      if (!raw) continue;
      const resolved = resolve(raw);
      if (!resolved || resolved.startsWith("data:")) continue;
      const canonical = stripTransientParams(resolved);
      if (loadedUrls.has(canonical) || inFlightUrls.has(canonical) || preloadQueue.includes(canonical)) continue;
      preloadQueue.push(canonical);
    }
    pumpPreloadQueue();
  }

  function preloadDeck(cardIds, opts) {
    const DATA = window.GWENT_DATA;
    if (!DATA || !Array.isArray(cardIds)) return;
    const o = opts || {};
    const size = o.size === "full" ? "full" : "thumb";
    const uniqueIds = new Set(cardIds.map(Number).filter(n => !Number.isNaN(n)));
    // Also warm token cards that can be spawned mid-match (Bovine, Hemdall, Vildkaarl, Young Vildkaarl)
    [21, 500, 514, 516].forEach(id => uniqueIds.add(id));
    const paths = [];
    uniqueIds.forEach(id => {
      const def = DATA.getCardDef(id);
      if (!def) return;
      paths.push(size === "full" ? getRawFull(def) : getRawThumb(def));
    });
    const run = () => preload(paths);
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(run, { timeout: 1500 });
    } else {
      setTimeout(run, 180);
    }
  }

  // ==================== VIEWPORT INTERSECTION PRE-WARMER ====================
  let sharedObserver = null;
  function getViewportObserver() {
    if (sharedObserver || typeof IntersectionObserver === "undefined") return sharedObserver;
    sharedObserver = new IntersectionObserver(entries => {
      const toWarm = [];
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const img = entry.target;
        sharedObserver.unobserve(img);
        if (img.getAttribute("loading") === "lazy") {
          img.loading = "eager";
        }
        const canonical = img.dataset.gwCanonical;
        if (canonical && !canonical.startsWith("data:") && !loadedUrls.has(canonical)) {
          toWarm.push(canonical);
        }
        // Recover any previously stalled broken image on iOS Safari
        if (img.complete && img.naturalWidth === 0 && img.getAttribute("src")) {
          handleImageError(img);
        }
      }
      if (toWarm.length) preload(toWarm);
    }, { rootMargin: "420px 0px" });
    return sharedObserver;
  }

  function observeContainer(rootEl) {
    if (!rootEl || typeof rootEl.querySelectorAll !== "function") return;
    const obs = getViewportObserver();
    const imgs = rootEl.querySelectorAll("img");
    imgs.forEach(img => {
      fixRawImg(img);
      if (obs && !img.complete) obs.observe(img);
    });
  }

  /**
   * Safeguard: if any legacy code sets an unresolved embedded path on an <img>,
   * immediately swap to window.GWENT_ASSETS (handling query strings too).
   */
  function fixRawImg(img) {
    if (!img || img.tagName !== "IMG") return;
    const raw = img.getAttribute("src");
    if (!raw || raw.startsWith("data:") || raw.startsWith("blob:")) return;
    if (isEmbedded(raw)) {
      const dataUri = resolve(raw);
      if (dataUri && dataUri.startsWith("data:")) {
        img.dataset.gwCanonical = normalizePath(raw);
        img.src = dataUri;
      }
    }
  }

  /**
   * Re-verify visible images (e.g. when returning to a tab or opening a modal on iOS PWA).
   */
  function verifyImages(rootEl) {
    const scope = rootEl || document;
    if (!scope || typeof scope.querySelectorAll !== "function") return;
    scope.querySelectorAll("img").forEach(img => {
      fixRawImg(img);
      const src = img.getAttribute("src");
      if (src && img.complete && img.naturalWidth === 0 && !img.dataset.gwFallbackApplied) {
        handleImageError(img);
      }
    });
  }

  function auditDom() {
    if (typeof document === "undefined") return { total: 0, loaded: 0, pending: 0, broken: 0, brokenList: [] };
    const imgs = Array.from(document.querySelectorAll("img"));
    let loaded = 0;
    let pending = 0;
    const brokenList = [];
    for (const img of imgs) {
      const src = img.getAttribute("src");
      if (!src) continue;
      if (!img.complete) {
        pending += 1;
      } else if (img.naturalWidth > 0) {
        loaded += 1;
      } else {
        brokenList.push({
          src: src.slice(0, 120),
          canonical: img.dataset.gwCanonical || "",
          cardId: img.dataset.gwCardId || "",
          surface: img.dataset.gwSurface || "",
          alt: img.alt || ""
        });
      }
    }
    return {
      total: loaded + pending + brokenList.length,
      loaded,
      pending,
      broken: brokenList.length,
      brokenList
    };
  }

  function getFailures() {
    return failureLog.slice();
  }

  function clearFailures() {
    failureLog.length = 0;
    persistDiagSummary();
  }

  function getStats() {
    const activeFailures = failureLog.filter(f => f.status !== "recovered").length;
    return {
      ...stats,
      activeFailures,
      totalFailureEvents: failureLog.length,
      loadedCacheSize: loadedUrls.size,
      inFlightCount: inFlightUrls.size
    };
  }

  // ==================== GLOBAL BROWSER HOOKS ====================
  if (typeof document !== "undefined") {
    // Capture-phase listeners catch img error/load events across the entire document!
    document.addEventListener("error", ev => {
      if (ev.target && ev.target.tagName === "IMG") handleImageError(ev.target);
    }, true);

    document.addEventListener("load", ev => {
      if (ev.target && ev.target.tagName === "IMG") handleImageLoad(ev.target);
    }, true);

    // Recover stalled images when PWA returns to foreground
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        setTimeout(() => verifyImages(document), 250);
      }
    });

    // Hydrate static data-src / raw embedded images as soon as DOM is ready
    document.addEventListener("DOMContentLoaded", () => {
      document.querySelectorAll("img").forEach(fixRawImg);
    });
  }

  return {
    VERSION: "3.3.1",
    resolve,
    isEmbedded,
    thumb,
    full,
    getRawThumb,
    getRawFull,
    setImgSrc,
    cardImgAttrs,
    buildFallbackSvg,
    preload,
    preloadDeck,
    observeContainer,
    verifyImages,
    auditDom,
    getFailures,
    clearFailures,
    getStats
  };
})();
