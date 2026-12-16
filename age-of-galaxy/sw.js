const cachePrefix = 'age-of-galaxy-pwa-';
const cacheName = cachePrefix + 'v3-10';
const scope = self.registration.scope;

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(
        names.filter((name) => name.startsWith(cachePrefix) && name !== cacheName)
          .map((name) => caches.delete(name))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(scope) ||
      request.headers.has('Range')) return;
  if (request.mode !== 'navigate' &&
      !['script', 'style', 'image', 'manifest'].includes(request.destination)) return;

  event.respondWith(loadResource(request));
});

async function loadResource(request) {
  let response;
  try {
    response = await fetch(request);
  } catch (error) {
    return (await caches.match(request, { cacheName })) || Response.error();
  }

  if (response.ok && !response.redirected) {
    try {
      const cache = await caches.open(cacheName);
      await cache.put(request, response.clone());
    } catch (error) {
      console.warn('遊戲資源快取失敗', error);
    }
  }
  return response;
}
