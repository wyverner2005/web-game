/* GWENT v3.3.0 Service Worker — Scoped Versioned Cache, Safe Update Flow & Firebase Bypass */
const CACHE_PREFIX = "gwent-";
const CACHE_NAME = "gwent-v3.3.0-legendary-shield1";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
  "./css/style.css?v=3.3.0",
  "./css/effects.css?v=3.3.0",
  "./css/mobile.css?v=3.3.0",
  "./css/codex.css?v=3.3.0",
  "./css/battlefield.css?v=3.3.0",
  "./css/workshop.css?v=3.3.0",
  "./data/gwent-data.js?v=3.3.0-shield1",
  "./assets/factions/skellige_seafarer_shield.svg",
  "./js/assets-data.js?v=3.3.0",
  "./js/events.js?v=3.3.0",
  "./js/engine.js?v=3.3.0",
  "./js/solo-engine.js?v=3.3.0",
  "./js/ai.js?v=3.3.0",
  "./js/audio.js?v=3.3.0",
  "./js/effects.js?v=3.3.0",
  "./js/quick-info.js?v=3.3.0",
  "./js/card-codex.js?v=3.3.0",
  "./js/deck-workshop.js?v=3.3.0",
  "./js/ui.js?v=3.3.0",
  "./js/mobile-ui.js?v=3.3.0"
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
    caches.open(CACHE_NAME).then(cache => cache.addAll(
      CORE_ASSETS.map(asset => new Request(new URL(asset, self.registration.scope), { cache: "reload" }))
    ))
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
    event.waitUntil((async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const otherGameWindows = windows.some(client =>
        client.id !== event.source?.id && client.url.startsWith(self.registration.scope));
      if (otherGameWindows) {
        event.source?.postMessage({ type: "GWENT_UPDATE_OTHER_WINDOWS" });
        return;
      }
      await self.skipWaiting();
    })());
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

  // Versioned scripts/styles are served from the corresponding build's precache.
  // Navigations fetch fresh HTML, with an offline copy from the worker's own build.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    if (["3.3.0", "3.3.0-shield1"].includes(url.searchParams.get("v"))) {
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
