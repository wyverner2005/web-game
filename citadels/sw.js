// Service Worker for Citadels Classic 2000 + The Dark City
// Path-scoped cache management with non-disruptive updates (never force-reloads mid-game).

const CACHE_VERSION = 'citadels-classic-v1.1.0-sky-nav';
const PRECACHE_URLS = [
  './',
  './index.html',
  './rules.html',
  './codex.html',
  './styles.css',
  './manifest.json',
  './firebase-config.mjs',
  './cloud-sync.mjs',
  './art/citadel-at-dusk.webp',
  './art/roles-court.webp',
  './art/roles-city.webp',
  './art/districts-civic.webp',
  './art/districts-fortified.webp',
  './art/districts-marvels.webp',
  './art/districts-landmarks.webp',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './js/data.js',
  './js/art-svg.js',
  './js/engine.js',
  './js/ai.js',
  './js/search.js',
  './js/ai-worker.js',
  './js/compass.js',
  './js/codex.js',
  './js/fx.js',
  './js/app.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then(cache => cache.addAll(PRECACHE_URLS))
  );
  // Do NOT call skipWaiting() unconditionally to prevent mixed old/new JS mid-game.
  // The client sends { type: 'SKIP_WAITING' } only when safe (between matches or user confirms).
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k.startsWith('citadels-classic-') && k !== CACHE_VERSION)
          .map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data && event.data.type === 'GET_VERSION') {
    event.source?.postMessage({ type: 'SW_VERSION', version: CACHE_VERSION });
  }
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Never cache Firebase Auth / Firestore / external API requests
  if (!url.href.startsWith(self.registration.scope)) return;

  // Cache-first for versioned app shell assets to guarantee consistent JS bundle version
  event.respondWith(
    caches.open(CACHE_VERSION).then(async cache => {
      const cached = await cache.match(req, { ignoreSearch: true });
      if (cached) return cached;
      try {
        const res = await fetch(req);
        if (res && res.status === 200 && res.type === 'basic') {
          cache.put(req, res.clone());
        }
        return res;
      } catch (err) {
        if (req.mode === 'navigate') {
          return cache.match('./index.html');
        }
        throw err;
      }
    })
  );
});
