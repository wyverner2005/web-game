/* GWENT TACTICS v1.0.1 Service Worker — Scoped Cache, Safe Update & Firebase Bypass */
const CACHE_PREFIX = "gt2r-";
const CACHE_NAME = "gt2r-v1.0.1";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./research.html",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
  "./css/style.css?v=1.0.0",
  "./css/battlefield.css?v=1.0.0",
  "./css/codex.css?v=1.0.0",
  "./css/workshop.css?v=1.0.0",
  "./css/effects.css?v=1.0.0",
  "./css/mobile.css?v=1.0.0",
  "./data/cards-data.js?v=1.0.0",
  "./js/assets-data.js?v=1.0.0",
  "./js/events.js?v=1.0.0",
  "./js/engine.js?v=1.0.0",
  "./js/ai.js?v=1.0.0",
  "./js/audio.js?v=1.0.0",
  "./js/effects.js?v=1.0.0",
  "./js/quick-info.js?v=1.0.0",
  "./js/card-codex.js?v=1.0.0",
  "./js/deck-workshop.js?v=1.0.0",
  "./js/ui.js?v=1.0.0",
  "./js/mobile-ui.js?v=1.0.0"
];

function shouldBypassCache(url) {
  const href = url.href;
  if (url.origin !== self.location.origin) return true;
  if (!href.startsWith(self.registration.scope)) return true;
  if (href.includes("/__/auth/") || href.includes("firebase") || href.includes("token")) return true;
  return false;
}

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      cache.addAll(CORE_ASSETS.map(a => new Request(new URL(a, self.registration.scope), { cache: "reload" })))
    )
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("message", event => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    event.waitUntil(self.skipWaiting());
  }
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (shouldBypassCache(url)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    if (url.searchParams.get("v") === "1.0.0") {
      const cached = await cache.match(req);
      if (cached) return cached;
    }
    try {
      const res = await fetch(req, { cache: req.mode === "navigate" ? "no-cache" : "default" });
      if (res.ok && res.type === "basic" && req.mode !== "navigate") {
        await cache.put(req, res.clone()).catch(() => {});
      }
      return res;
    } catch {
      return (await cache.match(req)) ||
        (req.mode === "navigate" && await cache.match("./index.html")) ||
        Response.error();
    }
  })());
});
