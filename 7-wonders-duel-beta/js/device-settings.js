/**
 * 7 Wonders Duel — Device-Local Display Settings, Fullscreen API & Rules Debug Mode
 * Strictly stored in localStorage per device; NEVER synced to or overwritten by Firebase cloud saves.
 */
(function (global) {
  const STORAGE_KEY = '7wd_device_prefs_v2';

  const DEFAULTS = Object.freeze({
    layoutMode: 'auto',      // 'auto' | 'desktop' | 'mobile'
    fontScale: 'lg',         // 'md' | 'lg' | 'xl'
    boardZoom: 100,          // 85 | 100 | 115 | 125
    cardSize: 'normal',      // 'compact' | 'normal' | 'large' | 'xl'
    sidebarWidth: 'normal',  // 'narrow' | 'normal' | 'wide'
    leftCollapsed: false,
    rightCollapsed: false,
    expansionMode: 'docked', // 'docked' | 'tabs' | 'collapsed'
    activeRightTab: 'inspector', // 'inspector' | 'pantheon' | 'agora'
    leftCityFocus: 'both',   // 'both' | 'mine' | 'opp'
    theme: 'dark',           // 'dark' | 'parchment'
    sound: true,
    music: false,
    fx: true,
    rulesDebugMode: false
  });

  let prefs = { ...DEFAULTS };
  let listeners = [];
  let pseudoFullscreen = false;

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          prefs = { ...DEFAULTS, ...parsed };
        }
      } else {
        // Migrate legacy individual keys gracefully on first run
        const legacyWide = localStorage.getItem('7wd_layout_wide');
        if (legacyWide === '1') prefs.layoutMode = 'desktop';
        else if (legacyWide === '0') prefs.layoutMode = 'mobile';
        const legacyFont = localStorage.getItem('7wd_font_scale');
        if (['md', 'lg', 'xl'].includes(legacyFont)) prefs.fontScale = legacyFont;
        if (localStorage.getItem('7wd_theme') === 'parchment') prefs.theme = 'parchment';
        if (localStorage.getItem('7wd_sound') === '0') prefs.sound = false;
        if (localStorage.getItem('7wd_fx') === '0') prefs.fx = false;
        if (localStorage.getItem('7wd_music') === '1') prefs.music = true;
      }
    } catch (_) {}
    normalizePrefs();
    return prefs;
  }

  function normalizePrefs() {
    if (!['auto', 'desktop', 'mobile'].includes(prefs.layoutMode)) prefs.layoutMode = 'auto';
    if (!['md', 'lg', 'xl'].includes(prefs.fontScale)) prefs.fontScale = 'lg';
    if (![85, 100, 115, 125].includes(Number(prefs.boardZoom))) prefs.boardZoom = 100;
    else prefs.boardZoom = Number(prefs.boardZoom);
    if (!['compact', 'normal', 'large', 'xl'].includes(prefs.cardSize)) prefs.cardSize = 'normal';
    if (!['narrow', 'normal', 'wide'].includes(prefs.sidebarWidth)) prefs.sidebarWidth = 'normal';
    if (!['docked', 'tabs', 'collapsed'].includes(prefs.expansionMode)) prefs.expansionMode = 'docked';
    if (!['inspector', 'pantheon', 'agora'].includes(prefs.activeRightTab)) prefs.activeRightTab = 'inspector';
    if (!['both', 'mine', 'opp'].includes(prefs.leftCityFocus)) prefs.leftCityFocus = 'both';
    if (!['dark', 'parchment'].includes(prefs.theme)) prefs.theme = 'dark';
    prefs.leftCollapsed = Boolean(prefs.leftCollapsed);
    prefs.rightCollapsed = Boolean(prefs.rightCollapsed);
    prefs.sound = Boolean(prefs.sound);
    prefs.music = Boolean(prefs.music);
    prefs.fx = Boolean(prefs.fx);
    prefs.rulesDebugMode = Boolean(prefs.rulesDebugMode);
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
      // Keep legacy keys in sync for any older listeners
      localStorage.setItem('7wd_font_scale', prefs.fontScale);
      localStorage.setItem('7wd_theme', prefs.theme);
      localStorage.setItem('7wd_sound', prefs.sound ? '1' : '0');
      localStorage.setItem('7wd_fx', prefs.fx ? '1' : '0');
      localStorage.setItem('7wd_music', prefs.music ? '1' : '0');
    } catch (_) {}
  }

  function resolveDesktopMode() {
    const w = global.innerWidth || 0;
    const h = global.innerHeight || 0;
    if (prefs.layoutMode === 'mobile') return false;
    if (prefs.layoutMode === 'desktop') return w >= 900;
    // Auto mode: desktop/iPad landscape (>= 1024px) or tablet landscape (>= 900px and wider than tall)
    return w >= 1024 || (w >= 900 && w > h);
  }

  function applyToDOM() {
    if (typeof document === 'undefined') return;
    const html = document.documentElement;
    const body = document.body;
    html.classList.remove('font-md', 'font-lg', 'font-xl');
    html.classList.add('font-' + prefs.fontScale);

    body.classList.toggle('theme-parchment', prefs.theme === 'parchment');
    const isDesktop = resolveDesktopMode();
    body.classList.toggle('layout-wide', isDesktop);
    body.dataset.layoutMode = prefs.layoutMode;
    body.dataset.sidebarWidth = prefs.sidebarWidth;
    body.dataset.cardSize = prefs.cardSize;
    body.dataset.expansionMode = prefs.expansionMode;
    body.classList.toggle('gt-left-collapsed', prefs.leftCollapsed);
    body.classList.toggle('gt-right-collapsed', prefs.rightCollapsed);
    body.classList.toggle('gt-debug-on', prefs.rulesDebugMode);

    html.style.setProperty('--gt-board-zoom', String(prefs.boardZoom / 100));
    const swMap = { narrow: 'clamp(250px, 18vw, 320px)', normal: 'clamp(290px, 21vw, 390px)', wide: 'clamp(330px, 24vw, 460px)' };
    const rwMap = { narrow: 'clamp(280px, 20vw, 360px)', normal: 'clamp(320px, 23vw, 430px)', wide: 'clamp(360px, 26vw, 500px)' };
    html.style.setProperty('--gt-left-col', prefs.leftCollapsed ? '40px' : swMap[prefs.sidebarWidth]);
    html.style.setProperty('--gt-right-col', prefs.rightCollapsed ? '40px' : rwMap[prefs.sidebarWidth]);

    // Sync header buttons if present
    const layoutBtn = document.getElementById('btn-layout-mode');
    if (layoutBtn) {
      const labelMap = { auto: '🖥️ 自動', desktop: '🖥️ 桌機', mobile: '📱 手機' };
      layoutBtn.textContent = labelMap[prefs.layoutMode] || '🖥️ 自動';
      layoutBtn.setAttribute('aria-pressed', String(isDesktop));
    }
    const fontBtn = document.getElementById('btn-font-scale');
    if (fontBtn) {
      fontBtn.textContent = prefs.fontScale === 'md' ? 'A' : prefs.fontScale === 'lg' ? 'A+' : 'A++';
    }
  }

  function set(partial) {
    Object.assign(prefs, partial);
    normalizePrefs();
    save();
    applyToDOM();
    listeners.forEach(fn => { try { fn(prefs); } catch (_) {} });
  }

  function get() {
    return { ...prefs };
  }

  function onChange(fn) {
    if (typeof fn === 'function') listeners.push(fn);
  }

  // ==================== FULLSCREEN API + FALLBACK ====================
  function supportsNativeFullscreen() {
    const el = document.documentElement;
    return Boolean(
      document.fullscreenEnabled ||
      document.webkitFullscreenEnabled ||
      el.requestFullscreen ||
      el.webkitRequestFullscreen
    );
  }

  function isFullscreenActive() {
    return Boolean(
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      pseudoFullscreen
    );
  }

  function syncFullscreenUI() {
    const active = isFullscreenActive();
    document.body.classList.toggle('gt-fullscreen-active', active);
    document.body.classList.toggle('gt-pseudo-fullscreen', pseudoFullscreen && !document.fullscreenElement && !document.webkitFullscreenElement);
    const btn = document.getElementById('btn-fullscreen');
    if (btn) {
      btn.setAttribute('aria-pressed', String(active));
      btn.title = active ? '退出全螢幕 (ESC)' : '切換全螢幕（不重置對局）';
      btn.textContent = active ? '⤢ 退出' : '⛶ 全螢幕';
    }
    listeners.forEach(fn => { try { fn(prefs); } catch (_) {} });
  }

  async function toggleFullscreen() {
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      try {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
      } catch (_) {}
      pseudoFullscreen = false;
      syncFullscreenUI();
      return;
    }
    if (pseudoFullscreen) {
      pseudoFullscreen = false;
      syncFullscreenUI();
      return;
    }
    if (supportsNativeFullscreen()) {
      const el = document.documentElement;
      try {
        if (el.requestFullscreen) await el.requestFullscreen();
        else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
        syncFullscreenUI();
        return;
      } catch (_) {
        // Fall through to pseudo-fullscreen if blocked by browser policy
      }
    }
    // Graceful fallback for iOS Safari or platforms without Fullscreen API
    pseudoFullscreen = true;
    syncFullscreenUI();
    if (typeof global.showToast === 'function') {
      global.showToast('已啟用沉浸式視窗模式（iOS 可透過「加入主畫面」獲得真正全螢幕 PWA）', 'amber');
    }
  }

  function bindFullscreenEvents() {
    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement) pseudoFullscreen = false;
      syncFullscreenUI();
    });
    document.addEventListener('webkitfullscreenchange', () => {
      if (!document.webkitFullscreenElement) pseudoFullscreen = false;
      syncFullscreenUI();
    });
    document.addEventListener('keydown', ev => {
      if (ev.key === 'Escape' && pseudoFullscreen && !document.fullscreenElement) {
        pseudoFullscreen = false;
        syncFullscreenUI();
      }
    });
  }

  function getCardWidthBounds(age, stageWidth, availableHeight, numCols, maxRow, rowRatio) {
    const sizeMultMap = { compact: 0.88, normal: 1.0, large: 1.15, xl: 1.3 };
    const sizeMult = sizeMultMap[prefs.cardSize] || 1.0;
    const zoomMult = (prefs.boardZoom || 100) / 100;
    const vw = global.innerWidth || 1280;

    // Responsive ceiling scaled for 1080p, 1440p (2K), and 2160p (4K)
    let baseCap = 128;
    if (vw >= 3200) baseCap = 240;
    else if (vw >= 2400) baseCap = 195;
    else if (vw >= 1800) baseCap = 158;
    else if (vw >= 1360) baseCap = 136;

    const scaledCap = Math.round(baseCap * sizeMult * zoomMult);
    const minWide = Math.round((age === 3 ? 64 : 74) * Math.min(1.2, sizeMult));
    const byHeight = (availableHeight - 8) / (1.44 * (1 + maxRow * rowRatio));
    const gap = vw >= 2400 ? 8 : vw >= 1800 ? 6 : 5;
    const byWidth = (stageWidth - gap * (numCols - 1)) / numCols;
    const cardW = Math.max(minWide, Math.floor(Math.min(scaledCap, byHeight, byWidth)));
    return { cardW, gap };
  }

  load();
  if (typeof document !== 'undefined') {
    bindFullscreenEvents();
  }

  global.DuelDevicePrefs = {
    DEFAULTS,
    load,
    get,
    set,
    applyToDOM,
    resolveDesktopMode,
    onChange,
    toggleFullscreen,
    isFullscreenActive,
    supportsNativeFullscreen,
    syncFullscreenUI,
    getCardWidthBounds
  };
})(typeof window !== 'undefined' ? window : globalThis);
