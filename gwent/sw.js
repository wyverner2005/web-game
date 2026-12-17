/* GWENT v3.3.1 Service Worker — Dual Versioned Caches (Core + Images), Safe Update Flow & Firebase Bypass */
const CACHE_PREFIX = "gwent-";
const APP_VERSION = "3.3.1";
const CORE_CACHE = "gwent-core-v3.3.1";
const IMG_CACHE = "gwent-img-v3.3.1";
const ACTIVE_CACHES = [CORE_CACHE, IMG_CACHE];

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
  "./assets/factions/skellige_seafarer_shield.svg",
  "./assets/factions/skellige_back.webp",
  "./css/style.css?v=3.3.1",
  "./css/effects.css?v=3.3.1",
  "./css/mobile.css?v=3.3.1",
  "./css/codex.css?v=3.3.1",
  "./css/battlefield.css?v=3.3.1",
  "./css/workshop.css?v=3.3.1",
  "./js/assets-data.js?v=3.3.1",
  "./js/image-loader.js?v=3.3.1",
  "./data/gwent-data.js?v=3.3.1",
  "./js/events.js?v=3.3.1",
  "./js/engine.js?v=3.3.1",
  "./js/solo-engine.js?v=3.3.1",
  "./js/ai.js?v=3.3.1",
  "./js/audio.js?v=3.3.1",
  "./js/effects.js?v=3.3.1",
  "./js/quick-info.js?v=3.3.1",
  "./js/card-codex.js?v=3.3.1",
  "./js/deck-workshop.js?v=3.3.1",
  "./js/ui.js?v=3.3.1",
  "./js/mobile-ui.js?v=3.3.1"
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

function isImageAssetRequest(url, req) {
  const p = url.pathname;
  if (req.destination === "image") return true;
  if (p.includes("/assets/cards/") || p.includes("/assets/factions/") || p.includes("/assets/icons/") || p.includes("/assets/bg/")) {
    return true;
  }
  return /\.(?:webp|png|jpe?g|svg|gif)$/i.test(p);
}

function isValidImageResponse(res, url) {
  if (!res || !res.ok || res.status !== 200 || res.type !== "basic") return false;
  const ct = (res.headers.get("content-type") || "").toLowerCase();
  if (ct.startsWith("image/")) return true;
  // Fallback check if static host omits explicit image/webp or svg content-type
  return !ct.includes("text/html") && /\.(?:webp|png|jpe?g|svg)$/i.test(url.pathname);
}

function buildCanonicalImageCacheKey(url) {
  const clean = new URL(url.href);
  clean.searchParams.delete("gw_r");
  clean.searchParams.delete("gw_t");
  return clean.href;
}

self.addEventListener("install", event => {
  // Do NOT force skipWaiting() automatically — wait for user confirmation so active matches are never interrupted
  event.waitUntil(
    caches.open(CORE_CACHE).then(cache => cache.addAll(
      CORE_ASSETS.map(asset => new Request(new URL(asset, self.registration.scope), { cache: "reload" }))
    ))
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k.startsWith(CACHE_PREFIX) && !ACTIVE_CACHES.includes(k))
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

  // 1. Image Assets (External Card WebPs, Faction Shields/Backs, Icons):
  //    Cache-First with normalized key (strips transient retry params) & strict 200+image validation.
  if (isImageAssetRequest(url, req)) {
    event.respondWith((async () => {
      const imgCache = await caches.open(IMG_CACHE);
      const coreCache = await caches.open(CORE_CACHE);
      const cacheKey = buildCanonicalImageCacheKey(url);
      const isRetry = url.searchParams.has("gw_r");

      if (!isRetry) {
        const cachedImg = (await imgCache.match(cacheKey)) || (await coreCache.match(cacheKey));
        if (cachedImg && isValidImageResponse(cachedImg, url)) {
          return cachedImg;
        }
      }

      try {
        const netRes = await fetch(req, { cache: isRetry ? "reload" : "default" });
        if (isValidImageResponse(netRes, url)) {
          await imgCache.put(cacheKey, netRes.clone()).catch(() => {});
        }
        return netRes;
      } catch {
        const fallback = (await imgCache.match(cacheKey)) || (await coreCache.match(cacheKey));
        return fallback || Response.error();
      }
    })());
    return;
  }

  // 2. Versioned Core Scripts / Styles & Navigations:
  //    Versioned v3.3.1 assets serve from CORE_CACHE first; navigations fetch fresh HTML with offline fallback.
  event.respondWith((async () => {
    const cache = await caches.open(CORE_CACHE);
    if (url.searchParams.get("v") === APP_VERSION) {
      const cached = await cache.match(req);
      if (cached) return cached;
    }
    try {
      const res = await fetch(req, { cache: req.mode === "navigate" ? "no-cache" : "default" });
      if (res.ok && res.status === 200 && res.type === "basic" && req.mode !== "navigate") {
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
