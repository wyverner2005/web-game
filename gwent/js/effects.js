"use strict";

/**
 * GWENT v2.0 — Event-Driven Visual Effects Engine
 * Manages card flights, ability VFX, lightweight weather Canvas particles,
 * score popups, faction banners, and strict DOM/timer cleanup.
 */
window.GwentEffects = (function () {
  const DATA = window.GWENT_DATA;
  const STORAGE_KEY = "gwent_fx_prefs_v2";

  const reducedMotionQuery =
    typeof window !== "undefined" && window.matchMedia
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : null;

  const IS_MOBILE_INIT = typeof window !== "undefined" && (window.innerWidth < 1024 || window.innerHeight <= 540);
  const DEFAULT_PREFS = {
    weatherAnimations: true,
    cardAnimations: true,
    abilityEffects: true,
    speed: "normal", // 'normal' | 'fast' | 'instant'
    quality: IS_MOBILE_INIT ? "medium" : "high" // 'high' | 'medium' | 'low' | 'off'
  };

  let prefs = loadPrefs();
  const activeTimers = new Set();
  const tempNodes = new Set();
  const activeSkipResolvers = new Set();

  // Lightweight weather Canvas state
  let weatherCanvas = null;
  let weatherCtx = null;
  let weatherRaf = null;
  let weatherState = { frost: false, fog: false, rain: false };
  let weatherParticles = [];
  let lastWeatherFrame = 0;

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return Object.assign({}, DEFAULT_PREFS);
      const p = JSON.parse(raw);
      return {
        weatherAnimations: typeof p.weatherAnimations === "boolean" ? p.weatherAnimations : DEFAULT_PREFS.weatherAnimations,
        cardAnimations: typeof p.cardAnimations === "boolean" ? p.cardAnimations : DEFAULT_PREFS.cardAnimations,
        abilityEffects: typeof p.abilityEffects === "boolean" ? p.abilityEffects : DEFAULT_PREFS.abilityEffects,
        speed: ["normal", "fast", "instant"].includes(p.speed) ? p.speed : DEFAULT_PREFS.speed,
        quality: ["high", "medium", "low", "off"].includes(p.quality) ? p.quality : DEFAULT_PREFS.quality
      };
    } catch (e) {
      return Object.assign({}, DEFAULT_PREFS);
    }
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch (e) {}
  }

  function isReducedMotion() {
    return !!(reducedMotionQuery && reducedMotionQuery.matches);
  }

  function isOff() {
    return prefs.quality === "off" || prefs.speed === "instant" || isReducedMotion();
  }

  function speedScale() {
    if (isOff()) return 0;
    if (prefs.speed === "fast") return 0.42;
    return 1;
  }

  function particleMultiplier() {
    if (isOff()) return 0;
    if (prefs.quality === "low") return 0.3;
    if (prefs.quality === "medium") return 0.6;
    return 1;
  }

  function syncBodyAttributes() {
    if (!document.body) return;
    document.body.setAttribute("data-fx-quality", isReducedMotion() ? "off" : prefs.quality);
    document.body.setAttribute("data-fx-weather", prefs.weatherAnimations ? "on" : "off");
    document.body.setAttribute("data-fx-speed", prefs.speed);
  }

  function getOverlay() {
    return document.getElementById("fx-overlay-layer");
  }

  function getBannerLayer() {
    return document.getElementById("fx-banner-layer");
  }

  function trackNode(el, ttlMs) {
    if (!el) return;
    tempNodes.add(el);
    if (ttlMs && ttlMs > 0) {
      schedule(() => removeNode(el), ttlMs);
    }
  }

  function removeNode(el) {
    if (!el) return;
    tempNodes.delete(el);
    if (el.parentNode) el.parentNode.removeChild(el);
  }

  function schedule(fn, delayMs) {
    const id = setTimeout(() => {
      activeTimers.delete(id);
      try {
        fn();
      } catch (err) {
        console.error("[GwentEffects] timer callback error:", err);
      }
    }, Math.max(0, delayMs));
    activeTimers.add(id);
    return id;
  }

  function waitSkippable(ms) {
    const scaled = Math.round(ms * speedScale());
    if (scaled <= 0) return Promise.resolve();
    return new Promise(resolve => {
      let done = false;
      let timer = null;
      const finish = () => {
        if (done) return;
        done = true;
        if (timer) {
          clearTimeout(timer);
          activeTimers.delete(timer);
        }
        activeSkipResolvers.delete(finish);
        resolve();
      };
      activeSkipResolvers.add(finish);
      timer = schedule(finish, scaled);
    });
  }

  function skipAll() {
    for (const fn of Array.from(activeSkipResolvers)) {
      fn();
    }
    activeSkipResolvers.clear();
    clearBannerLayer();
    cleanupTempNodes();
  }

  function cleanupTempNodes() {
    for (const el of Array.from(tempNodes)) {
      if (el && el.parentNode) el.parentNode.removeChild(el);
    }
    tempNodes.clear();
  }

  function clearBannerLayer() {
    const layer = getBannerLayer();
    if (layer) {
      layer.innerHTML = "";
      layer.classList.remove("is-skippable");
    }
  }

  function getRect(selectorOrEl) {
    const el = typeof selectorOrEl === "string" ? document.querySelector(selectorOrEl) : selectorOrEl;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (!r || (r.width === 0 && r.height === 0)) return null;
    return r;
  }

  function getRowRect(side, rowKey) {
    return getRect(`.battle-row[data-side="${side}"][data-row="${rowKey}"]`);
  }

  function getCardRect(uid) {
    return getRect(`.board-card[data-board-uid="${uid}"]`) || getRect(`.hand-card[data-hand-uid="${uid}"]`);
  }

  function getHandOriginRect(side) {
    if (side === "player") {
      return getRect("#player-hand") || { left: window.innerWidth * 0.45, top: window.innerHeight - 120, width: 80, height: 112 };
    }
    return getRect("#ai-hud") || getRect("#desktop-ai-panel") || { left: window.innerWidth * 0.45, top: 40, width: 80, height: 60 };
  }

  function getDeckOriginRect(side) {
    if (side === "player") {
      return getRect("#right-player-deck") || getRect("#desktop-player-deck") || getRect("#player-deck-count") || getHandOriginRect("player");
    }
    return getRect("#right-ai-deck") || getRect("#desktop-ai-deck") || getRect("#ai-deck-count") || getHandOriginRect("ai");
  }

  function getGraveOriginRect(side) {
    if (side === "player") {
      return getRect("#right-player-grave") || getRect("#desktop-player-grave") || getRect("#btn-player-grave") || getHandOriginRect("player");
    }
    return getRect("#right-ai-grave") || getRect("#desktop-ai-grave") || getRect("#btn-ai-grave") || getHandOriginRect("ai");
  }

  // ---- Particle Burst Helper ----
  function spawnParticles(cx, cy, count, typeClass, opts = {}) {
    if (!prefs.abilityEffects || isOff()) return;
    const overlay = getOverlay();
    if (!overlay) return;
    const actual = Math.max(0, Math.round(count * particleMultiplier()));
    if (actual <= 0) return;

    const spread = opts.spread || 56;
    const dur = Math.round((opts.duration || 560) * speedScale());
    const minSize = opts.minSize || 4;
    const maxSize = opts.maxSize || 9;

    for (let i = 0; i < actual; i++) {
      const p = document.createElement("span");
      p.className = `fx-particle ${typeClass}`;
      const size = minSize + Math.random() * (maxSize - minSize);
      const angle = Math.random() * Math.PI * 2;
      const dist = (0.3 + Math.random() * 0.85) * spread;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist + (opts.gravityY || -18);

      p.style.width = `${typeClass === "p-straw" ? size * 2.2 : size}px`;
      p.style.height = `${typeClass === "p-straw" ? Math.max(2, size * 0.45) : size}px`;
      p.style.left = `${cx}px`;
      p.style.top = `${cy}px`;
      overlay.appendChild(p);
      trackNode(p, dur + 80);

      if (typeof p.animate === "function") {
        p.animate(
          [
            { transform: `translate(-50%, -50%) scale(0.6) rotate(0deg)`, opacity: 0.95 },
            { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.2) rotate(${Math.round((Math.random() - 0.5) * 240)}deg)`, opacity: 0 }
          ],
          { duration: dur, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)", fill: "forwards" }
        );
      }
    }
  }

  // ---- Card Flight (Web Animations API) ----
  function flyCardImage(imgSrc, fromRect, toRect, opts = {}) {
    if (!prefs.cardAnimations || isOff() || !fromRect || !toRect) return;
    const overlay = getOverlay();
    if (!overlay) return;

    const dur = Math.round((opts.duration || 440) * speedScale());
    const cardW = opts.width || Math.min(72, Math.max(46, toRect.height * 0.68 || 58));
    const cardH = Math.round(cardW * (444 / 309));

    const startX = fromRect.left + fromRect.width / 2 - cardW / 2;
    const startY = fromRect.top + fromRect.height / 2 - cardH / 2;
    const endX = toRect.left + toRect.width / 2 - cardW / 2;
    const endY = toRect.top + toRect.height / 2 - cardH / 2;

    const ghost = document.createElement("div");
    ghost.className = `fx-fly-card ${opts.hero ? "is-hero" : ""}`;
    ghost.style.width = `${cardW}px`;
    ghost.style.height = `${cardH}px`;
    ghost.style.left = `${startX}px`;
    ghost.style.top = `${startY}px`;
    const img = document.createElement("img");
    const resolvedSrc = window.GwentImage ? window.GwentImage.resolve(imgSrc) : ((window.GWENT_ASSETS && window.GWENT_ASSETS[imgSrc]) || imgSrc);
    img.dataset.gwSurface = "fx-fly";
    img.src = resolvedSrc;
    ghost.appendChild(img);
    overlay.appendChild(ghost);
    trackNode(ghost, dur + 80);

    if (typeof ghost.animate === "function") {
      const dx = endX - startX;
      const dy = endY - startY;
      ghost.animate(
        [
          { transform: "translate3d(0,0,0) scale(1.06)", opacity: 0.95 },
          { transform: `translate3d(${dx * 0.5}px, ${dy * 0.5 - 22}px, 0) scale(1.12)`, opacity: 1, offset: 0.45 },
          { transform: `translate3d(${dx}px, ${dy}px, 0) scale(0.95)`, opacity: 0.9 }
        ],
        { duration: dur, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" }
      );
    }
  }

  // ---- Row Wave Helper ----
  function playRowWave(side, rowKey, waveClass) {
    if (!prefs.abilityEffects || isOff()) return;
    const overlay = getOverlay();
    const r = getRowRect(side, rowKey);
    if (!overlay || !r) return;
    const el = document.createElement("div");
    el.className = `fx-row-wave ${waveClass}`;
    el.style.left = `${r.left}px`;
    el.style.top = `${r.top}px`;
    el.style.width = `${r.width}px`;
    el.style.height = `${r.height}px`;
    overlay.appendChild(el);
    trackNode(el, Math.round(760 * speedScale()) + 60);
  }

  // ---- Tight Bond SVG Connector ----
  function playBondEffect(cardUids) {
    if (!prefs.abilityEffects || isOff() || !Array.isArray(cardUids) || cardUids.length < 2) return;
    const overlay = getOverlay();
    if (!overlay) return;
    const points = [];
    for (const uid of cardUids) {
      const r = getCardRect(uid);
      if (r) {
        points.push({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
        spawnParticles(r.left + r.width / 2, r.top + r.height / 2, 7, "p-gold", { spread: 36 });
      }
    }
    if (points.length < 2) return;

    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("class", "fx-bond-svg");
    for (let i = 0; i < points.length - 1; i++) {
      const line = document.createElementNS(ns, "line");
      line.setAttribute("class", "fx-bond-line");
      line.setAttribute("x1", String(points[i].x));
      line.setAttribute("y1", String(points[i].y));
      line.setAttribute("x2", String(points[i + 1].x));
      line.setAttribute("y2", String(points[i + 1].y));
      svg.appendChild(line);
    }
    overlay.appendChild(svg);
    trackNode(svg, Math.round(620 * speedScale()) + 60);
  }

  // ---- Scorch Flame Burn on Targets ----
  function playScorchEffect(targets, savedRects) {
    if (!prefs.abilityEffects || isOff()) return;
    const overlay = getOverlay();
    if (!overlay) return;
    const dur = Math.round(720 * speedScale()) + 60;

    (targets || []).forEach(t => {
      const r = (savedRects && savedRects.get(t.cardUid)) || getCardRect(t.cardUid) || getRowRect(t.side, t.rowKey);
      if (!r) return;
      const burn = document.createElement("div");
      burn.className = "fx-scorch-burn";
      burn.style.left = `${r.left - 6}px`;
      burn.style.top = `${r.top - 6}px`;
      burn.style.width = `${Math.max(46, r.width + 12)}px`;
      burn.style.height = `${Math.max(60, r.height + 12)}px`;
      overlay.appendChild(burn);
      trackNode(burn, dur);
      spawnParticles(r.left + r.width / 2, r.top + r.height / 2, 16, "p-ember", { spread: 64, gravityY: -42 });
      spawnParticles(r.left + r.width / 2, r.top + r.height / 2, 8, "p-smoke", { spread: 48, gravityY: -28, minSize: 10, maxSize: 20 });
    });
  }

  // ---- Hero Entrance Ward ----
  function playHeroEffect(uid) {
    if (!prefs.abilityEffects || isOff()) return;
    const overlay = getOverlay();
    const r = getCardRect(uid);
    if (!overlay || !r) return;
    const ward = document.createElement("div");
    ward.className = "fx-hero-ward";
    ward.style.left = `${r.left - 3}px`;
    ward.style.top = `${r.top - 3}px`;
    ward.style.width = `${r.width + 6}px`;
    ward.style.height = `${r.height + 6}px`;
    overlay.appendChild(ward);
    trackNode(ward, Math.round(720 * speedScale()) + 60);
    spawnParticles(r.left + r.width / 2, r.top + r.height / 2, 12, "p-gold", { spread: 48, gravityY: -24 });
  }

  // ---- Score Change Popups & Counter Bump ----
  function playScorePopup(rect, delta) {
    if (!prefs.cardAnimations || isOff() || !rect || !delta) return;
    const overlay = getOverlay();
    if (!overlay) return;
    const el = document.createElement("div");
    el.className = `fx-score-popup ${delta > 0 ? "is-up" : "is-down"}`;
    el.textContent = delta > 0 ? `+${delta}` : `${delta}`;
    el.style.left = `${rect.left + rect.width / 2}px`;
    el.style.top = `${rect.top + rect.height * 0.35}px`;
    overlay.appendChild(el);
    trackNode(el, Math.round(960 * speedScale()) + 80);
  }

  function bumpElement(selectorOrEl) {
    if (isOff()) return;
    const el = typeof selectorOrEl === "string" ? document.querySelector(selectorOrEl) : selectorOrEl;
    if (!el) return;
    el.classList.remove("fx-score-bump");
    void el.offsetWidth;
    el.classList.add("fx-score-bump");
  }

  // ---- AI Card Play Spotlight (Skippable!) ----
  async function showAiCardShowcase(cardDef, subtitle) {
    if (!cardDef || isOff() || !prefs.cardAnimations) return;
    const layer = getBannerLayer();
    if (!layer) return;

    clearBannerLayer();
    layer.classList.add("is-skippable");

    const abs = DATA.getAbilityListForCard(cardDef).map(a => a.nameZh).join("・");
    const rowLabel = DATA.ROWS[cardDef.row] ? DATA.ROWS[cardDef.row].shortZh : "";
    const desc = subtitle || `${rowLabel}${cardDef.type === "unit" ? `｜戰力 ${cardDef.strength}` : ""}${abs ? `｜${abs}` : ""}`;

    const box = document.createElement("div");
    box.className = `fx-ai-showcase ${cardDef.hero ? "is-hero" : ""}`;
    const fallbackThumb = (window.GWENT_ASSETS && window.GWENT_ASSETS[DATA.getCardThumb(cardDef)]) || DATA.getCardThumb(cardDef);
    box.innerHTML = `
      <div class="fx-ai-showcase-art">
        <img ${window.GwentImage ? window.GwentImage.cardImgAttrs(cardDef, { size: "thumb", priority: "high", surface: "fx-showcase" }) : `src="${fallbackThumb}"`} alt="">
      </div>
      <div class="fx-ai-showcase-body">
        <div class="fx-ai-showcase-kicker">AI 對手打出卡牌</div>
        <div class="fx-ai-showcase-name">${escapeText(cardDef.nameZh)}</div>
        <div class="fx-ai-showcase-desc">${escapeText(desc)}</div>
        <div class="fx-ai-showcase-skip">點擊畫面可立即略過</div>
      </div>
    `;
    layer.appendChild(box);

    const onSkip = () => skipAll();
    layer.addEventListener("click", onSkip, { once: true });
    await waitSkippable(660);
    layer.removeEventListener("click", onSkip);
    clearBannerLayer();
  }

  // ---- Faction / Leader / Round Cinematic Banner (Skippable!) ----
  async function showCinematicBanner(opts = {}) {
    if (isOff()) return;
    const layer = getBannerLayer();
    if (!layer) return;

    clearBannerLayer();
    layer.classList.add("is-skippable");

    const factionId = opts.factionId || "";
    const fac = factionId && DATA.FACTIONS[factionId] ? DATA.FACTIONS[factionId] : null;
    const el = document.createElement("div");
    el.className = `fx-cinematic-banner ${factionId ? `faction-${factionId}` : ""}`;
    el.innerHTML = `
      ${fac ? `<img class="fx-cinematic-crest" src="${fac.shield}" alt="">` : ""}
      <h3 class="fx-cinematic-title">${escapeText(opts.title || "")}</h3>
      ${opts.subtitle ? `<p class="fx-cinematic-sub">${escapeText(opts.subtitle)}</p>` : ""}
      <div class="fx-cinematic-hint">點擊畫面可略過</div>
    `;
    layer.appendChild(el);

    // Faction-specific particles
    if (prefs.abilityEffects) {
      const cx = window.innerWidth / 2;
      const cy = window.innerHeight / 2;
      if (factionId === "scoiatael") spawnParticles(cx, cy, 14, "p-leaf", { spread: 130, gravityY: 28, minSize: 7, maxSize: 13 });
      else if (factionId === "monsters") spawnParticles(cx, cy, 16, "p-crimson", { spread: 120, gravityY: -25 });
      else if (factionId === "nilfgaard" || factionId === "realms") spawnParticles(cx, cy, 14, "p-gold", { spread: 120, gravityY: -22 });
    }

    const onSkip = () => skipAll();
    layer.addEventListener("click", onSkip, { once: true });
    await waitSkippable(opts.duration || 860);
    layer.removeEventListener("click", onSkip);
    clearBannerLayer();
  }

  function playClearSunbeam() {
    if (!prefs.weatherAnimations || isOff()) return;
    const overlay = getOverlay();
    if (!overlay) return;
    const el = document.createElement("div");
    el.className = "fx-sunbeam";
    overlay.appendChild(el);
    trackNode(el, Math.round(920 * speedScale()) + 80);
  }

  function playLossVignette() {
    if (!prefs.abilityEffects || isOff()) return;
    const overlay = getOverlay();
    if (!overlay) return;
    const el = document.createElement("div");
    el.className = "fx-loss-vignette";
    overlay.appendChild(el);
    trackNode(el, Math.round(900 * speedScale()) + 80);
  }

  function triggerGemShatter(side) {
    if (isOff()) return;
    const container = document.getElementById(side === "player" ? "player-gems" : "ai-gems") ||
      document.getElementById(side === "player" ? "desktop-player-gems" : "desktop-ai-gems");
    if (!container) return;
    const icons = container.querySelectorAll(".gem-icon");
    icons.forEach(ic => {
      ic.classList.add("fx-shattering");
      const r = ic.getBoundingClientRect();
      if (r.width > 0) spawnParticles(r.left + r.width / 2, r.top + r.height / 2, 10, "p-crimson", { spread: 42 });
    });
  }

  // ---- Lightweight Weather Canvas Engine ----
  function initWeatherCanvas() {
    weatherCanvas = document.getElementById("fx-weather-canvas");
    if (!weatherCanvas) return;
    weatherCtx = weatherCanvas.getContext("2d");
    resizeWeatherCanvas();
    window.addEventListener("resize", resizeWeatherCanvas);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        stopWeatherLoop();
      } else {
        syncWeatherCanvasState();
      }
    });
  }

  function resizeWeatherCanvas() {
    if (!weatherCanvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    weatherCanvas.width = Math.floor(window.innerWidth * dpr);
    weatherCanvas.height = Math.floor(window.innerHeight * dpr);
    if (weatherCtx) weatherCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function setActiveWeather(w) {
    weatherState = {
      frost: !!(w && w.frost),
      fog: !!(w && w.fog),
      rain: !!(w && w.rain)
    };
    syncWeatherCanvasState();
  }

  function getWeatherIntensityScale() {
    const intensity = document.body && document.body.dataset ? document.body.dataset.boardWeatherIntensity : "low";
    if (intensity === "off") return 0;
    if (intensity === "low") return 0.45;
    return 1;
  }

  function rebuildWeatherParticles() {
    weatherParticles = [];
    const intensityScale = getWeatherIntensityScale();
    const mult = particleMultiplier() * intensityScale;
    if (!prefs.weatherAnimations || mult <= 0) return;

    const w = window.innerWidth;
    const h = window.innerHeight;

    if (weatherState.frost) {
      const count = Math.round(36 * mult);
      for (let i = 0; i < count; i++) {
        weatherParticles.push({
          kind: "frost",
          x: Math.random() * w,
          y: Math.random() * h,
          r: 1.4 + Math.random() * 2.4,
          vx: -10 + Math.random() * 20,
          vy: 22 + Math.random() * 34,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.35 + Math.random() * 0.45
        });
      }
    }

    if (weatherState.rain) {
      const count = Math.round(48 * mult);
      for (let i = 0; i < count; i++) {
        weatherParticles.push({
          kind: "rain",
          x: Math.random() * w,
          y: Math.random() * h,
          len: 12 + Math.random() * 14,
          vx: -70 - Math.random() * 30,
          vy: 360 + Math.random() * 180,
          alpha: 0.22 + Math.random() * 0.26
        });
      }
    }

    if (weatherState.fog) {
      const count = Math.round(8 * mult);
      for (let i = 0; i < count; i++) {
        weatherParticles.push({
          kind: "fog",
          x: Math.random() * w,
          y: h * (0.2 + Math.random() * 0.55),
          r: 70 + Math.random() * 90,
          vx: 10 + Math.random() * 14,
          alpha: 0.05 + Math.random() * 0.05
        });
      }
    }
  }

  function syncWeatherCanvasState() {
    if (!weatherCanvas || !weatherCtx) return;
    const anyActive = weatherState.frost || weatherState.fog || weatherState.rain;
    if (!anyActive || !prefs.weatherAnimations || isOff() || getWeatherIntensityScale() <= 0 || document.hidden) {
      stopWeatherLoop();
      weatherCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      return;
    }
    rebuildWeatherParticles();
    if (!weatherRaf) {
      lastWeatherFrame = performance.now();
      weatherRaf = requestAnimationFrame(stepWeatherCanvas);
    }
  }

  function stopWeatherLoop() {
    if (weatherRaf) {
      cancelAnimationFrame(weatherRaf);
      weatherRaf = null;
    }
  }

  function stepWeatherCanvas(now) {
    if (!weatherCtx || document.hidden) {
      weatherRaf = null;
      return;
    }
    const dt = Math.min(0.05, (now - lastWeatherFrame) / 1000);
    lastWeatherFrame = now;
    const w = window.innerWidth;
    const h = window.innerHeight;

    weatherCtx.clearRect(0, 0, w, h);

    for (const p of weatherParticles) {
      if (p.kind === "frost") {
        p.phase += dt * 1.8;
        p.x += (p.vx + Math.sin(p.phase) * 14) * dt;
        p.y += p.vy * dt;
        if (p.y > h + 8) { p.y = -8; p.x = Math.random() * w; }
        if (p.x < -8) p.x = w + 8;
        if (p.x > w + 8) p.x = -8;
        weatherCtx.fillStyle = `rgba(214, 238, 255, ${p.alpha})`;
        weatherCtx.beginPath();
        weatherCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        weatherCtx.fill();
      } else if (p.kind === "rain") {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y > h + 20) { p.y = -20; p.x = Math.random() * (w + 120); }
        if (p.x < -30) p.x = w + 30;
        weatherCtx.strokeStyle = `rgba(176, 210, 248, ${p.alpha})`;
        weatherCtx.lineWidth = 1.2;
        weatherCtx.beginPath();
        weatherCtx.moveTo(p.x, p.y);
        weatherCtx.lineTo(p.x - 4, p.y + p.len);
        weatherCtx.stroke();
      } else if (p.kind === "fog") {
        p.x += p.vx * dt;
        if (p.x - p.r > w) p.x = -p.r;
        const grad = weatherCtx.createRadialGradient(p.x, p.y, 8, p.x, p.y, p.r);
        grad.addColorStop(0, `rgba(218, 224, 228, ${p.alpha})`);
        grad.addColorStop(1, "rgba(218, 224, 228, 0)");
        weatherCtx.fillStyle = grad;
        weatherCtx.beginPath();
        weatherCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        weatherCtx.fill();
      }
    }

    weatherRaf = requestAnimationFrame(stepWeatherCanvas);
  }

  // ---- Capture Pre-Action Board Rects (for scorch / decoy / discard) ----
  function captureBoardRects() {
    const map = new Map();
    document.querySelectorAll(".board-card[data-board-uid], .hand-card[data-hand-uid]").forEach(el => {
      const uid = el.dataset.boardUid || el.dataset.handUid;
      if (uid) map.set(uid, el.getBoundingClientRect());
    });
    return map;
  }

  // ---- Main Event Sequence Processor ----
  async function playEvents(events, context = {}) {
    if (!Array.isArray(events) || events.length === 0) return;
    const A = window.GwentAudio;
    const savedRects = context.savedRects || null;

    for (const evt of events) {
      const p = evt.payload || {};

      switch (evt.type) {
        case "CARD_PLAYED": {
          const def = DATA.getCardDef(p.cardId);
          if (def) {
            const fromRect =
              (savedRects && savedRects.get(p.cardUid)) ||
              (p.isRevive ? getGraveOriginRect(p.side) : getHandOriginRect(p.side));
            const toRect =
              getCardRect(p.cardUid) ||
              (p.rowKey ? getRowRect(p.targetSide || p.side, p.rowKey) : null) ||
              getRect(".center-strip");

            if (A) A.playSfx("play");
            flyCardImage(DATA.getCardThumb(def), fromRect, toRect, { hero: !!p.hero });

            // Mark newly entered board card
            const placedEl = document.querySelector(`.board-card[data-board-uid="${p.cardUid}"]`);
            if (placedEl && prefs.cardAnimations && !isOff()) {
              placedEl.classList.add("fx-just-entered");
              schedule(() => placedEl.classList.remove("fx-just-entered"), 420);
            }
          }
          break;
        }

        case "CARD_DRAWN": {
          const facId = context.factions ? context.factions[p.side] : "realms";
          const fac = DATA.FACTIONS[facId] || DATA.FACTIONS.realms;
          if (A) A.playSfx("draw");
          flyCardImage(fac.cardBack, getDeckOriginRect(p.side), getHandOriginRect(p.side), {
            duration: 380,
            width: 52
          });
          break;
        }

        case "ABILITY_TRIGGERED": {
          switch (p.ability) {
            case "spy":
              if (A) A.playSfx("spy");
              playRowWave(p.targetSide, p.rowKey, "wave-spy");
              {
                const r = getCardRect(p.cardUid) || getRowRect(p.targetSide, p.rowKey);
                if (r) spawnParticles(r.left + r.width / 2, r.top + r.height / 2, 14, "p-smoke", { spread: 56, minSize: 10, maxSize: 22 });
              }
              break;

            case "medic":
              if (A) A.playSfx("medic");
              playRowWave(p.targetSide, p.rowKey, "wave-medic");
              {
                const r = getCardRect(p.revivedUid) || getRowRect(p.targetSide, p.rowKey);
                if (r) spawnParticles(r.left + r.width / 2, r.top + r.height / 2, 14, "p-medic", { spread: 52, gravityY: -32 });
              }
              break;

            case "bond":
              if (A) A.playSfx("scoreUp");
              playBondEffect(p.cardUids);
              break;

            case "morale":
              if (A) A.playSfx("scoreUp");
              playRowWave(p.targetSide, p.rowKey, "wave-morale");
              break;

            case "horn":
              if (A) A.playSfx("horn");
              playRowWave(p.targetSide, p.rowKey, "wave-horn");
              bumpElement(`#score-${p.targetSide}-${p.rowKey}`);
              break;

            case "scorch":
              if (A) A.playSfx("scorch");
              playScorchEffect(p.targets, savedRects);
              break;

            case "muster":
              if (A) A.playSfx("muster");
              (p.summoned || []).forEach((s, idx) => {
                const def = DATA.getCardDef(s.cardId);
                if (!def) return;
                schedule(() => {
                  const fromR = s.source === "hand" ? getHandOriginRect(p.side) : getDeckOriginRect(p.side);
                  const toR = getCardRect(s.cardUid) || getRowRect(p.side, s.rowKey);
                  flyCardImage(DATA.getCardThumb(def), fromR, toR, { duration: 340 });
                }, Math.round(idx * 90 * speedScale()));
              });
              break;

            case "decoy":
              if (A) A.playSfx("decoy");
              {
                const r = getCardRect(p.decoyUid) || getRowRect(p.side, p.rowKey);
                if (r) {
                  spawnParticles(r.left + r.width / 2, r.top + r.height / 2, 10, "p-smoke", { spread: 40, minSize: 9, maxSize: 16 });
                  spawnParticles(r.left + r.width / 2, r.top + r.height / 2, 12, "p-straw", { spread: 48 });
                }
                const retDef = DATA.getCardDef(p.returnedCardId);
                if (retDef && r) {
                  flyCardImage(DATA.getCardThumb(retDef), r, getHandOriginRect(p.side), { duration: 420 });
                }
              }
              break;

            case "agile":
              playRowWave(p.targetSide, p.rowKey, "wave-agile");
              break;

            case "hero":
              playHeroEffect(p.cardUid);
              break;

            case "avenger":
              if (A) A.playSfx("muster");
              playRowWave(p.side, "close", "wave-morale");
              break;
          }
          break;
        }

        case "WEATHER_CHANGED": {
          if (p.activeWeather) setActiveWeather(p.activeWeather);
          if (p.weatherType === "clear") {
            if (p.action === "clear") {
              if (A) A.playSfx("clear");
              playClearSunbeam();
            }
          } else {
            if (A) A.playSfx(p.weatherType);
          }
          break;
        }

        case "SCORE_CHANGED": {
          const rows = p.changedRows || [];
          rows.forEach(cr => {
            const r = getRowRect(cr.side, cr.rowKey);
            if (r && cr.delta !== 0) {
              playScorePopup(r, cr.delta);
              bumpElement(`#score-${cr.side}-${cr.rowKey}`);
            }
          });
          if (p.playerDelta !== 0) {
            bumpElement("#player-total-score");
            bumpElement("#desktop-player-score");
          }
          if (p.aiDelta !== 0) {
            bumpElement("#ai-total-score");
            bumpElement("#desktop-ai-score");
          }
          break;
        }

        case "LEADER_ACTIVATED": {
          if (A) A.playSfx("leader");
          const leaderDef = DATA.getCardDef(p.leaderId);
          const abDef = leaderDef ? DATA.ABILITIES[leaderDef.abilities[0]] : null;
          await showCinematicBanner({
            factionId: p.factionId,
            title: `${p.side === "player" ? "我方領袖" : "對手領袖"}・${leaderDef ? leaderDef.nameZh : ""}`,
            subtitle: abDef ? abDef.descZh : "",
            duration: 920
          });
          break;
        }

        case "TURN_PASSED": {
          if (A) A.playSfx("pass");
          break;
        }

        case "ROUND_ENDED": {
          if (p.playerGemsLost > 0) {
            triggerGemShatter("player");
            playLossVignette();
          }
          if (p.aiGemsLost > 0) {
            triggerGemShatter("ai");
          }
          if (A) {
            if (p.playerGemsLost > 0 || p.aiGemsLost > 0) A.playSfx("gemShatter");
            if (p.winner === "player") A.playSfx("roundWin");
            else if (p.winner === "ai") A.playSfx("roundLose");
          }
          break;
        }

        case "MATCH_ENDED": {
          if (A) {
            if (p.winner === "player") A.playSfx("matchWin");
            else A.playSfx("matchLose");
          }
          break;
        }

        case "ROUND_STARTED": {
          if (p.round >= 1) {
            const extra = (p.factionTriggers || []).map(t => t.text).join("｜");
            await showCinematicBanner({
              title: `第 ${p.round} 局開始`,
              subtitle: `${p.starter === "player" ? "由你先攻" : "由 AI 對手先攻"}${extra ? `\n${extra}` : ""}`,
              duration: 820
            });
          }
          break;
        }
      }
    }
  }

  function escapeText(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getSettings() {
    return Object.assign({}, prefs);
  }

  function updateSettings(partial) {
    if (!partial || typeof partial !== "object") return getSettings();
    if (typeof partial.weatherAnimations === "boolean") prefs.weatherAnimations = partial.weatherAnimations;
    if (typeof partial.cardAnimations === "boolean") prefs.cardAnimations = partial.cardAnimations;
    if (typeof partial.abilityEffects === "boolean") prefs.abilityEffects = partial.abilityEffects;
    if (["normal", "fast", "instant"].includes(partial.speed)) prefs.speed = partial.speed;
    if (["high", "medium", "low", "off"].includes(partial.quality)) prefs.quality = partial.quality;
    savePrefs();
    syncBodyAttributes();
    syncWeatherCanvasState();
    return getSettings();
  }

  function showTurnBanner(side, text) {
    if (isOff() || !prefs.cardAnimations) return;
    const overlay = getOverlay();
    if (!overlay) return;
    // Remove any previous turn ribbon so banners never stack
    overlay.querySelectorAll(".fx-turn-ribbon").forEach(el => removeNode(el));

    const el = document.createElement("div");
    el.className = `fx-turn-ribbon ${side === "ai" ? "is-ai" : "is-player"}`;
    el.innerHTML = `
      <svg class="fx-wolf-crest" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="29" fill="#171610" stroke="#B49A62" stroke-width="2.5"/>
        <path d="M18 14 L24 25 L32 22 L40 25 L46 14 L48 30 L52 36 L44 42 L39 50 L32 54 L25 50 L20 42 L12 36 L16 30 Z"
              fill="#302A20" stroke="#DFC68B" stroke-width="2" stroke-linejoin="round"/>
        <path d="M23 32 L28 34 L25 36 Z M41 32 L36 34 L39 36 Z" fill="#DFC68B"/>
        <path d="M28 43 L32 46 L36 43" fill="none" stroke="#B49A62" stroke-width="2" stroke-linecap="round"/>
      </svg>
      <span class="fx-turn-ribbon-text">${escapeText(text || (side === "player" ? "你的回合" : "對手回合"))}</span>
    `;
    overlay.appendChild(el);
    trackNode(el, Math.round(920 * speedScale()) + 60);
  }

  function init() {
    syncBodyAttributes();
    initWeatherCanvas();
    if (reducedMotionQuery && typeof reducedMotionQuery.addEventListener === "function") {
      reducedMotionQuery.addEventListener("change", () => {
        syncBodyAttributes();
        syncWeatherCanvasState();
      });
    }
  }

  return {
    init,
    getSettings,
    updateSettings,
    setActiveWeather,
    syncWeatherIntensity: syncWeatherCanvasState,
    captureBoardRects,
    playEvents,
    showAiCardShowcase,
    showCinematicBanner,
    showTurnBanner,
    skipAll,
    cleanupTempNodes,
    speedScale,
    isOff
  };
})();
