// Versioned, scope-isolated cache; never force an update during a match.
const VERSION = '7wd-20261215-card-thumbnails';
const SHELL = VERSION + '-shell';
const ART = '7wd-card-art-v1';
const scope = new URL(self.registration.scope);
const shell = [
  './index.html',
  './manifest.webmanifest',
  './duel-app-icon.svg',
  './duel-app-icon-180.png',
  './duel-app-icon-512.png',
  './card-art.js?v=thumb-sheets-1',
  './master-ai-engine.js?v=master-ai-1',
  './master-ai-worker.js?v=master-ai-1',
  './duel-cloud.mjs?v=sync-fix-2',
  './duel-cloud-config.mjs',
  './leader-thumbnails.webp',
  './art/sprites.png',
  './assets/ui/pantheon-back-greek.svg',
  './assets/ui/pantheon-back-egyptian.svg',
  './assets/ui/pantheon-back-roman.svg',
  './assets/ui/pantheon-back-phoenician.svg',
  './assets/ui/pantheon-back-mesopotamian.svg',
  './assets/ui/pantheon-empty-column.svg',
  './assets/ui/ui-icons-sprite.svg',
  './assets/ui/senate-column-divider.svg',
  './assets/ui/senate-laurel-badge.svg',
  './assets/ui/senate-cube-3d.svg'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(SHELL).then(cache => cache.addAll(shell.map(url => new Request(new URL(url, scope), { cache:'reload' })))));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k.startsWith('7wd-') && k.endsWith('-shell') && k !== SHELL)
          .map(k => caches.delete(k))
      )
    )
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL);
      // Keep the shell from the installed version while an existing session is active.
      return (await cache.match('./index.html')) || fetch(req);
    })());
    return;
  }
  const isArt = req.destination === 'image' || /\.(png|jpe?g|webp|svg)$/i.test(url.pathname);
  if (!isArt && !/\.(js|mjs|css|webmanifest)$/i.test(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(isArt ? ART : SHELL);
    const cached = await cache.match(req);
    if (cached) return cached;
    // Install-time images are in SHELL. Reuse them before making a network request.
    if (isArt) {
      const bundled = await caches.match(req, { cacheName:SHELL });
      if (bundled) return bundled;
    }
    const response = await fetch(req);
    if (response.ok) {
      const copy = response.clone();
      // Deliver the response while its body is still streaming into Cache Storage.
      event.waitUntil((async () => {
        await cache.put(req, copy);
        if (isArt) {
          const keys = await cache.keys();
          for (const key of keys.slice(0, Math.max(0, keys.length - 250))) await cache.delete(key);
        }
      })().catch(() => {}));
    }
    return response;
  })());
});
