/* GWENT v2.3 Service Worker — Network-First for code, clean versioned cache invalidation */
const CACHE_NAME = "gwent-v2.4.0-card-codex";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/style.css",
  "./css/effects.css",
  "./css/mobile.css",
  "./css/codex.css",
  "./data/gwent-data.js",
  "./js/assets-data.js",
  "./js/events.js",
  "./js/engine.js",
  "./js/ai.js",
  "./js/audio.js",
  "./js/effects.js",
  "./js/quick-info.js",
  "./js/card-codex.js",
  "./js/ui.js",
  "./js/mobile-ui.js"
];

self.addEventListener("install", event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_ASSETS)).catch(() => {})
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET" || !req.url.startsWith(self.location.origin)) return;
  event.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
