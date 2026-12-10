/* 7 Wonders Duel — Grand Tabletop & PWA Service Worker
 * Dual-Cache Architecture:
 *   - 7wd-beta-shell-[BUILD_VERSION] : App shell (HTML/JS/CSS/manifest) — Network-First with offline fallback
 *   - 7wd-beta-art-[ASSET_VERSION]   : Permanent artwork cache — Cache-First, preserved across HTML/rule updates
 *
 * Security & Isolation Guarantees:
 *   - Strictly scoped to /web-game/7-wonders-duel/ (self.registration.scope).
 *   - Never intercepts or deletes caches belonging to other web games.
 *   - Never caches Firebase Auth, Firestore, IdentityToolkit, SecureToken, or private/credentialed APIs.
 *   - Never forces skipWaiting() during active gameplay — waits for player confirmation.
 */
const BUILD_VERSION = '3.0.0-gt-pwa.1';
const ASSET_VERSION = 'v1-e756a25f3c';
const SHELL_PREFIX = '7wd-beta-shell-';
const ART_PREFIX = '7wd-beta-art-';
const LEGACY_PREFIX = '7wd-gt-pwa-';
const SHELL_CACHE = `${SHELL_PREFIX}${BUILD_VERSION}`;
const ART_CACHE = `${ART_PREFIX}${ASSET_VERSION}`;

const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest?v=3.0.0-gt-pwa.1',
  './ASSET_MANIFEST.json?v=3.0.0-gt-pwa.1',
  './css/tailwind.min.css?v=3.0.0-gt-pwa.1',
  './css/grand-tabletop.css?v=3.0.0-gt-pwa.1',
  './js/build-version.js?v=3.0.0-gt-pwa.1',
  './js/image-manager.js?v=3.0.0-gt-pwa.1',
  './card-art.js?v=3.0.0-gt-pwa.1',
  './js/save-migration.js?v=3.0.0-gt-pwa.1',
  './js/device-settings.js?v=3.0.0-gt-pwa.1',
  './js/card-audit-integrity.js?v=3.0.0-gt-pwa.1',
  './js/inspector-2.js?v=3.0.0-gt-pwa.1',
  './js/pwa-manager.js?v=3.0.0-gt-pwa.1',
  './duel-cloud.mjs?v=3.0.0-gt-pwa.1',
  './duel-cloud-config.mjs?v=3.0.0-gt-pwa.1'
];

// Only essential tiny UI icons are pre-warmed on install; card artwork is smart-cached on demand
// or via explicit "Download Full Offline Art Pack" in Settings.
const ESSENTIAL_ART_ASSETS = [
  './icons/icon-192.png',
  './icons/icon-512.png',
  './../7-wonders-duel/duel-hud-icons.webp'
];

function isOwnGameCache(key) {
  return key.startsWith(SHELL_PREFIX) || key.startsWith(ART_PREFIX) || key.startsWith(LEGACY_PREFIX);
}

function shouldBypassCache(url, req) {
  if (req.method !== 'GET') return true;
  if (url.origin !== self.location.origin) return true;
  if (!url.href.startsWith(self.registration.scope)) return true;
  const p = url.pathname.toLowerCase();
  if (
    p.includes('/__/auth/') ||
    p.includes('firebase') ||
    p.includes('identitytoolkit') ||
    p.includes('securetoken') ||
    p.includes('firestore') ||
    url.searchParams.has('token') ||
    url.searchParams.has('auth') ||
    url.searchParams.has('key')
  ) {
    return true;
  }
  return false;
}

function isStaticArtOrMedia(pathname) {
  return (
    pathname.includes('/art/') ||
    pathname.includes('/leaders/') ||
    pathname.includes('/icons/') ||
    /\.(webp|png|jpe?g|svg|mp3)$/i.test(pathname)
  );
}

self.addEventListener('install', event => {
  // Never auto-skipWaiting so ongoing matches are never interrupted.
  event.waitUntil(
    Promise.all([
      caches.open(SHELL_CACHE).then(cache =>
        Promise.allSettled(SHELL_ASSETS.map(asset => cache.add(new Request(asset, { cache: 'reload' }))))
      ),
      caches.open(ART_CACHE).then(async cache => {
        for (const asset of ESSENTIAL_ART_ASSETS) {
          const hit = await cache.match(asset);
          if (!hit) {
            try { await cache.add(asset); } catch (_) {}
          }
        }
      })
    ]).catch(() => {})
  );
});

self.addEventListener('activate', event => {
  // Preserve current SHELL_CACHE AND current ART_CACHE.
  // When only HTML/JS/rules change (new BUILD_VERSION, same ASSET_VERSION), ART_CACHE stays 100% intact!
  const keep = new Set([SHELL_CACHE, ART_CACHE]);
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(k => isOwnGameCache(k) && !keep.has(k))
          .map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

async function getCacheStats() {
  let artCount = 0;
  let shellCount = 0;
  let artBytes = 0;
  try {
    const artCache = await caches.open(ART_CACHE);
    const artKeys = await artCache.keys();
    artCount = artKeys.length;
    for (const req of artKeys) {
      const res = await artCache.match(req);
      const len = Number(res?.headers?.get('content-length') || 0);
      if (len > 0) artBytes += len;
    }
  } catch (_) {}
  try {
    const shellCache = await caches.open(SHELL_CACHE);
    const shellKeys = await shellCache.keys();
    shellCount = shellKeys.length;
  } catch (_) {}
  return {
    buildVersion: BUILD_VERSION,
    assetVersion: ASSET_VERSION,
    shellCache: SHELL_CACHE,
    artCache: ART_CACHE,
    artCount,
    shellCount,
    artBytes,
    scope: self.registration.scope
  };
}

self.addEventListener('message', event => {
  const data = event.data || {};
  const reply = payload => {
    if (event.ports && event.ports[0]) event.ports[0].postMessage(payload);
  };

  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (data.type === 'GET_SW_INFO' || data.type === 'GET_CACHE_STATS') {
    event.waitUntil(getCacheStats().then(reply));
    return;
  }

  if (data.type === 'CLEAR_ART_CACHE') {
    // Clears ONLY official artwork cache (7wd-beta-art-*); never touches shell, IndexedDB, localStorage, or Firebase.
    event.waitUntil(
      caches.keys()
        .then(keys => Promise.all(keys.filter(k => k.startsWith(ART_PREFIX)).map(k => caches.delete(k))))
        .then(() => reply({ ok: true, cleared: 'art' }))
        .catch(() => reply({ ok: false }))
    );
    return;
  }

  if (data.type === 'CLEAR_GAME_CACHES') {
    event.waitUntil(
      caches.keys()
        .then(keys => Promise.all(keys.filter(isOwnGameCache).map(k => caches.delete(k))))
        .then(() => reply({ ok: true, cleared: 'all-game' }))
        .catch(() => reply({ ok: false }))
    );
    return;
  }

  if (data.type === 'WARM_ART_CACHE' && Array.isArray(data.urls)) {
    const scope = self.registration.scope;
    const safeUrls = data.urls
      .map(u => { try { return new URL(u, scope).href; } catch (_) { return null; } })
      .filter(href => href && href.startsWith(scope));
    event.waitUntil(
      caches.open(ART_CACHE).then(async cache => {
        let fetched = 0;
        for (const href of safeUrls) {
          const hit = await cache.match(href);
          if (!hit) {
            try {
              const res = await fetch(href);
              if (res && res.ok && res.type === 'basic') {
                await cache.put(href, res);
                fetched++;
              }
            } catch (_) {}
          }
        }
        reply({ ok: true, fetched, total: safeUrls.length });
      }).catch(() => reply({ ok: false }))
    );
  }
});

self.addEventListener('fetch', event => {
  const req = event.request;
  let url;
  try { url = new URL(req.url); } catch (_) { return; }
  if (shouldBypassCache(url, req)) return;

  // 1. Static Artwork & Media: Cache-First in permanent 7wd-beta-art-[assetVersion]
  //    Never append Date.now(); ignore query strings on static artwork to maximize cache hits.
  if (isStaticArtOrMedia(url.pathname)) {
    event.respondWith(
      caches.open(ART_CACHE).then(cache =>
        cache.match(req, { ignoreSearch: true }).then(cached => {
          if (cached) return cached;
          return fetch(req).then(res => {
            if (res && res.ok && res.type === 'basic') {
              cache.put(req, res.clone()).catch(() => {});
            }
            return res;
          });
        })
      ).catch(() => caches.match(req, { ignoreSearch: true }))
    );
    return;
  }

  // 2. HTML / JS / CSS / Manifest: Network-First so new HTML never loads stale JS
  event.respondWith(
    fetch(req, { cache: req.mode === 'navigate' ? 'no-cache' : 'default' })
      .then(res => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(SHELL_CACHE).then(cache => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.open(SHELL_CACHE)
          .then(cache => cache.match(req, { ignoreSearch: false })
            .then(hit => hit || cache.match(req, { ignoreSearch: true }))
            .then(hit => hit || (req.mode === 'navigate' ? cache.match('./index.html') : undefined))
          )
      )
  );
});
