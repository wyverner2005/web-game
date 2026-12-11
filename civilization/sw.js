/* Civilization: A New Dawn — V3.7 Strategic Clarity Service Worker
 * - Scoped strictly to ./ (e.g. /web-game/civilization/)
 * - Tiered Versioned Cache: Core App Shell (fast install) + Large Assets (lazy/batched background cache)
 * - Strict Firebase Auth / Firestore / Cross-Origin Bypass (never intercepts or caches auth/sync traffic)
 * - Safe Update Flow: NEVER forces skipWaiting() during active gameplay; waits for user-confirmed save & reload
 */

const CACHE_PREFIX = 'civ-new-dawn-';
const CACHE_VERSION = 'v3.7.0';
const CORE_CACHE = `${CACHE_PREFIX}${CACHE_VERSION}-core`;
const ASSET_CACHE = `${CACHE_PREFIX}${CACHE_VERSION}-assets`;

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './styles.css',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './js/version.js',
  './js/main.js',
  './js/data/cards-extra.js',
  './js/data/civilizations.js',
  './js/data/focus-cards.js',
  './js/data/map-tiles.js',
  './js/data/wonders.js',
  './js/engine/ai.js',
  './js/engine/hex.js',
  './js/engine/rules.js',
  './js/engine/state.js',
  './js/services/assets.js',
  './js/services/audio.js',
  './js/services/cloud.js',
  './js/services/pwa.js',
  './js/services/storage.js',
  './js/ui/action-vm.js',
  './js/ui/app.js',
  './js/ui/inspector.js',
  './js/ui/map-renderer.js',
  './js/ui/map-tokens.js',
  './js/ui/modals.js',
];

// Large assets cached lazily/in background so install never stalls on slow mobile networks
const LARGE_ASSETS = [
  './js/services/assets-data.js',
  './assets/manifest.json',
  './rules.html',
  './css/civilopedia.css',
];

function shouldBypassCache(url) {
  const href = url.href;
  // 1. Never intercept cross-origin requests (Firebase, Firestore, Google Auth, Google Fonts, etc.)
  if (url.origin !== self.location.origin) return true;
  // 2. Strictly stay inside this game's own scope (/web-game/civilization/) so sibling games & shared auth are untouched
  if (!href.startsWith(self.registration.scope)) return true;
  // 3. Never cache auth handlers, Firebase endpoints, or dynamic sync tokens
  if (
    href.includes('/__/auth/') ||
    href.includes('firebase') ||
    href.includes('firestore') ||
    href.includes('identitytoolkit') ||
    href.includes('securetoken') ||
    href.includes('token=')
  ) {
    return true;
  }
  return false;
}

function isLargeAsset(url) {
  return url.pathname.endsWith('/assets-data.js') || url.pathname.includes('/assets/');
}

self.addEventListener('install', (event) => {
  // Do NOT call self.skipWaiting() automatically so active games are never interrupted
  event.waitUntil(
    caches.open(CORE_CACHE).then(async (cache) => {
      await Promise.allSettled(CORE_ASSETS.map((u) => cache.add(u)));
    })
  );
});

self.addEventListener('activate', (event) => {
  const keep = new Set([CORE_CACHE, ASSET_CACHE]);
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((k) => k.startsWith(CACHE_PREFIX) && !keep.has(k))
          .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
      .then(() => {
        // Warm large assets in the background after activation without blocking
        caches.open(ASSET_CACHE).then((cache) => {
          LARGE_ASSETS.forEach((u) => {
            cache.match(u).then((hit) => {
              if (!hit) cache.add(u).catch(() => {});
            }).catch(() => {});
          });
        }).catch(() => {});
      })
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data && event.data.type === 'CACHE_LARGE_ASSETS') {
    caches.open(ASSET_CACHE).then((cache) => {
      LARGE_ASSETS.forEach((u) => cache.add(u).catch(() => {}));
    }).catch(() => {});
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }
  if (shouldBypassCache(url)) return;

  const targetCacheName = isLargeAsset(url) ? ASSET_CACHE : CORE_CACHE;

  // Network-First for HTML, JS, CSS, manifest to prevent mixed-version mismatches
  event.respondWith(
    fetch(req, { cache: req.mode === 'navigate' ? 'no-cache' : 'default' })
      .then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(targetCacheName).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(async () => {
        const hit = await caches.match(req, { ignoreSearch: false });
        if (hit) return hit;
        const looseHit = await caches.match(req, { ignoreSearch: true });
        if (looseHit) return looseHit;
        if (req.mode === 'navigate') {
          return caches.match('./index.html');
        }
        return undefined;
      })
  );
});
