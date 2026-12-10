/* GWENT v2.5 Service Worker — Scoped Versioned Cache, Safe Update Flow & Firebase Bypass */
const CACHE_PREFIX = "gwent-";
const CACHE_NAME = "gwent-v2.5.0-immersive-pwa";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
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

function shouldBypassCache(url) {
  const href = url.href;
  // Never intercept cross-origin requests (Firebase Auth, Firestore, Google Fonts, etc.)
  if (url.origin !== self.location.origin) return true;
  // Strictly stay inside this game's own scope (/web-game/gwent/) so other games are untouched
  if (!href.startsWith(self.registration.scope)) return true;
  // Never cache auth handlers or private API paths
  if (href.includes("/__/auth/") || href.includes("firebase") || href.includes("token")) return true;
  return false;
}

self.addEventListener("install", event => {
  // Do NOT force skipWaiting() automatically — wait for user confirmation so active matches are never interrupted
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_ASSETS)).catch(() => {})
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
          .map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("message", event => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  let url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }
  if (shouldBypassCache(url)) return;

  // Network-First for HTML, JS, CSS & manifest so HTML and JS never mismatch versions
  event.respondWith(
    fetch(req, { cache: req.mode === "navigate" ? "no-cache" : "default" })
      .then(res => {
        if (res && res.ok && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then(cached => cached || (req.mode === "navigate" ? caches.match("./index.html") : undefined)))
  );
});
