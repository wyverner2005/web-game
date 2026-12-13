// Service Worker for Citadels Duel PWA (Scope-Isolated, Safe-Update, Zero Mid-Game Reload)
const CACHE_VERSION = 'citadels-duel-v1.0.1-sky-nav';
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const scope = new URL(self.registration.scope);

const PRECACHE_URLS = [
  './',
  './index.html',
  './rules.html',
  './styles.css',
  './manifest.json',
  './firebase-config.mjs',
  './cloud-sync.mjs',
  './js/data.js',
  './js/art-svg.js',
  './js/audio.js',
  './js/engine.js',
  './js/ai.js',
  './js/compass.js',
  './js/codex.js',
  './js/app.js',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

// Atomic precache using cache: 'reload' to prevent mixing stale & fresh JS/CSS
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(cache =>
      cache.addAll(PRECACHE_URLS.map(u => new Request(new URL(u, scope), { cache: 'reload' })))
    )
  );
  // Intentionally do NOT call self.skipWaiting() automatically so active matches are never interrupted.
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k.startsWith('citadels-duel-') && k !== SHELL_CACHE)
          .map(k => caches.delete(k))
      )
    )
  );
});

// Allow user-initiated safe update (only when player clicks "立即更新" outside an active match)
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING_SAFE') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  // Only intercept same-origin requests within this app scope (never block Firebase or external fonts)
  if (req.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) {
    return;
  }

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE);
      const target = url.pathname.endsWith('rules.html') ? './rules.html' : './index.html';
      const cachedPage = await cache.match(new URL(target, scope));
      if (cachedPage) return cachedPage;
      try {
        return await fetch(req);
      } catch (_) {
        return new Response('Offline', { status: 503 });
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(SHELL_CACHE);
    // Match exact URL first, then fallback to ignoreSearch for any legacy query-string links
    const cached = (await cache.match(req, { ignoreSearch: false })) || (await cache.match(req, { ignoreSearch: true }));
    if (cached) return cached;
    try {
      const res = await fetch(req);
      if (res && res.ok) {
        cache.put(req, res.clone()).catch(() => {});
      }
      return res;
    } catch (_) {
      return new Response('Offline', { status: 503 });
    }
  })());
});
