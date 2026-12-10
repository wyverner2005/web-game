/**
 * 7 Wonders Duel — Unified ImageManager (P0 Image Performance Fix)
 * Separates image lifecycle, caching, IndexedDB on-demand loading, LRU Blob URL management,
 * in-flight deduplication, concurrency-limited preloading, and offline resource pack management
 * from game rules and UI rendering.
 */
(function (global) {
  const MAX_BLOB_URLS = 60;
  const IDB_NAME = '7wd_art_cache_v1';
  const IDB_STORE = 'cards';

  const state = {
    db: null,
    dbReady: false,
    customKeys: new Set(),        // IDs known to exist in IndexedDB (lightweight key index only)
    blobLru: new Map(),           // id -> { url, lastUsed, bytes }
    defaults: Object.create(null),// id -> official static URL (art/*.webp, leaders/*.webp)
    inFlightUrl: new Map(),       // url -> Promise<boolean>
    inFlightIdb: new Map(),       // id -> Promise<string|null>
    decodedUrls: new Set(),       // URLs already fetched & decoded into memory
    failedUrls: new Map(),        // url -> { count, lastErrorAt }
    queue: [],                    // { url, priority, resolve }
    activeFetches: 0,
    manifestCache: null,
    jsZipPromise: null,
    metrics: {
      idbKeysIndexed: 0,
      idbBlobsLoaded: 0,
      idbBlobsEvicted: 0,
      preloadQueued: 0,
      preloadCompleted: 0,
      preloadDeduped: 0,
      inPlaceSwaps: 0,
      domReuseCount: 0,
      citySkipCount: 0,
      pyramidReconcileCount: 0,
      decodeSamplesMs: [],
      bootStartedAt: typeof performance !== 'undefined' ? performance.now() : 0
    }
  };

  function isSlowOrSaveData() {
    const conn = navigator?.connection || navigator?.mozConnection || navigator?.webkitConnection;
    if (!conn) return false;
    if (conn.saveData) return true;
    return conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g';
  }

  function getMaxConcurrency() {
    const conn = navigator?.connection;
    if (conn?.saveData) return 1;
    if (conn?.effectiveType === 'slow-2g' || conn?.effectiveType === '2g') return 2;
    if (conn?.effectiveType === '3g') return 3;
    return 4;
  }

  function getArtCacheName() {
    return global.DUEL_VERSION?.ART_CACHE || '7wd-art-v1-e756a25f3c';
  }

  // ---------------------------------------------------------------------------
  // 1. IndexedDB Lightweight Key Indexing + On-Demand Blob Loading + Safe LRU
  // ---------------------------------------------------------------------------
  function initIndex() {
    return new Promise(resolve => {
      if (!('indexedDB' in global)) {
        state.dbReady = true;
        resolve(0);
        return;
      }
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = e => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = e => {
          state.db = e.target.result;
          try {
            const tx = state.db.transaction(IDB_STORE, 'readonly');
            const store = tx.objectStore(IDB_STORE);
            if (typeof store.getAllKeys === 'function') {
              const keysReq = store.getAllKeys();
              keysReq.onsuccess = () => {
                const keys = keysReq.result || [];
                state.customKeys = new Set(keys.map(String));
                state.metrics.idbKeysIndexed = state.customKeys.size;
                state.dbReady = true;
                resolve(state.customKeys.size);
              };
              keysReq.onerror = () => { state.dbReady = true; resolve(0); };
            } else {
              // Fallback for very old engines: openKeyCursor without reading Blob values
              const curReq = store.openKeyCursor();
              curReq.onsuccess = ev => {
                const c = ev.target.result;
                if (c) {
                  state.customKeys.add(String(c.key));
                  c.continue();
                } else {
                  state.metrics.idbKeysIndexed = state.customKeys.size;
                  state.dbReady = true;
                  resolve(state.customKeys.size);
                }
              };
              curReq.onerror = () => { state.dbReady = true; resolve(0); };
            }
          } catch (_) {
            state.dbReady = true;
            resolve(0);
          }
        };
        req.onerror = () => { state.dbReady = true; resolve(0); };
      } catch (_) {
        state.dbReady = true;
        resolve(0);
      }
    });
  }

  function isBlobUrlInUseInDom(blobUrl) {
    if (typeof document === 'undefined' || !blobUrl) return false;
    const imgs = document.querySelectorAll('img');
    for (let i = 0; i < imgs.length; i++) {
      if (imgs[i].getAttribute('src') === blobUrl || imgs[i].currentSrc === blobUrl) {
        return true;
      }
    }
    return false;
  }

  function evictLruIfNeeded() {
    if (state.blobLru.size <= MAX_BLOB_URLS) return;
    // Sort entries by oldest lastUsed first; NEVER revoke a Blob URL currently rendered in the DOM.
    const sorted = Array.from(state.blobLru.entries()).sort((a, b) => a[1].lastUsed - b[1].lastUsed);
    for (const [id, entry] of sorted) {
      if (state.blobLru.size <= MAX_BLOB_URLS) break;
      if (isBlobUrlInUseInDom(entry.url)) continue;
      try { URL.revokeObjectURL(entry.url); } catch (_) {}
      state.blobLru.delete(id);
      state.metrics.idbBlobsEvicted++;
    }
  }

  function touchLru(id) {
    const entry = state.blobLru.get(id);
    if (entry) {
      entry.lastUsed = Date.now();
      return entry.url;
    }
    return null;
  }

  function requestCustomUrl(id) {
    if (!id || !state.customKeys.has(id)) return Promise.resolve(null);
    const cached = touchLru(id);
    if (cached) return Promise.resolve(cached);
    if (state.inFlightIdb.has(id)) return state.inFlightIdb.get(id);
    if (!state.db) return Promise.resolve(null);

    const p = new Promise(resolve => {
      try {
        const tx = state.db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(id);
        req.onsuccess = () => {
          const blob = req.result;
          if (!blob) {
            state.customKeys.delete(id);
            resolve(null);
            return;
          }
          const url = URL.createObjectURL(blob);
          state.blobLru.set(id, { url, lastUsed: Date.now(), bytes: blob.size || 0 });
          state.metrics.idbBlobsLoaded++;
          evictLruIfNeeded();
          swapDomImagesForCard(id, url);
          resolve(url);
        };
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    }).finally(() => {
      state.inFlightIdb.delete(id);
    });

    state.inFlightIdb.set(id, p);
    return p;
  }

  function swapDomImagesForCard(id, newUrl) {
    if (typeof document === 'undefined' || !id || !newUrl) return;
    const selector = `img[data-art-id="${CSS?.escape ? CSS.escape(id) : id}"]`;
    const nodes = document.querySelectorAll(selector);
    nodes.forEach(img => {
      if (img.getAttribute('src') !== newUrl) {
        img.src = newUrl;
        state.metrics.inPlaceSwaps++;
      }
    });
  }

  function saveCustomBlob(id, blob) {
    if (!id || !blob) return null;
    const prev = state.blobLru.get(id);
    if (prev && !isBlobUrlInUseInDom(prev.url)) {
      try { URL.revokeObjectURL(prev.url); } catch (_) {}
    }
    const url = URL.createObjectURL(blob);
    state.customKeys.add(id);
    state.blobLru.set(id, { url, lastUsed: Date.now(), bytes: blob.size || 0 });
    evictLruIfNeeded();
    try {
      if (state.db) {
        const tx = state.db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(blob, id);
      }
    } catch (_) {}
    swapDomImagesForCard(id, url);
    return url;
  }

  function clearCustomBlobs() {
    for (const [, entry] of state.blobLru) {
      try { URL.revokeObjectURL(entry.url); } catch (_) {}
    }
    state.blobLru.clear();
    state.customKeys.clear();
    try {
      if (state.db) {
        const tx = state.db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).clear();
      }
    } catch (_) {}
  }

  /**
   * Resolves the best immediately available URL for a card ID WITHOUT clearing official art.
   * If the user has an imported custom image in IndexedDB that isn't decoded yet, returns
   * the official WebP immediately and triggers background on-demand IDB swap for that card only.
   */
  function getSyncUrl(id, fallbackColor, builtinMap) {
    if (!id) return (fallbackColor && builtinMap?.[fallbackColor]) || null;
    const lruUrl = touchLru(id);
    if (lruUrl) return lruUrl;
    if (state.customKeys.has(id)) {
      // Trigger non-blocking on-demand load; keep official WebP visible until ready!
      void requestCustomUrl(id);
    }
    if (state.defaults[id]) return state.defaults[id];
    if (builtinMap?.[id]) return builtinMap[id];
    if (fallbackColor && builtinMap?.[fallbackColor]) return builtinMap[fallbackColor];
    return null;
  }

  function hasAnyArt(id, builtinMap) {
    return Boolean(state.customKeys.has(id) || state.blobLru.has(id) || state.defaults[id] || builtinMap?.[id]);
  }

  // ---------------------------------------------------------------------------
  // 2. Concurrency-Limited Preload Queue + In-Flight Deduplication + Decode
  // ---------------------------------------------------------------------------
  function preloadUrl(url, priority = 'normal') {
    if (!url || url.startsWith('data:') || url.startsWith('blob:')) {
      return Promise.resolve(true);
    }
    if (state.decodedUrls.has(url)) {
      state.metrics.preloadDeduped++;
      return Promise.resolve(true);
    }
    if (state.inFlightUrl.has(url)) {
      state.metrics.preloadDeduped++;
      return state.inFlightUrl.get(url);
    }
    if (priority === 'low' && isSlowOrSaveData()) {
      return Promise.resolve(false);
    }

    const promise = new Promise(resolve => {
      state.metrics.preloadQueued++;
      const item = { url, priority, resolve };
      if (priority === 'high') {
        state.queue.unshift(item);
      } else {
        state.queue.push(item);
      }
      drainQueue();
    });

    state.inFlightUrl.set(url, promise);
    return promise;
  }

  function drainQueue() {
    const cap = getMaxConcurrency();
    while (state.activeFetches < cap && state.queue.length > 0) {
      const item = state.queue.shift();
      state.activeFetches++;
      loadAndDecode(item.url)
        .then(ok => {
          if (ok) {
            state.decodedUrls.add(item.url);
            state.metrics.preloadCompleted++;
          }
          item.resolve(ok);
        })
        .finally(() => {
          state.activeFetches--;
          state.inFlightUrl.delete(item.url);
          drainQueue();
        });
    }
  }

  function loadAndDecode(url) {
    return new Promise(resolve => {
      if (typeof Image === 'undefined') {
        resolve(false);
        return;
      }
      const start = typeof performance !== 'undefined' ? performance.now() : 0;
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        const done = () => {
          if (start) {
            const ms = performance.now() - start;
            if (state.metrics.decodeSamplesMs.length < 200) {
              state.metrics.decodeSamplesMs.push(Math.round(ms * 10) / 10);
            }
          }
          resolve(true);
        };
        if (typeof img.decode === 'function') {
          img.decode().then(done).catch(done);
        } else {
          done();
        }
      };
      img.onerror = () => {
        const prev = state.failedUrls.get(url) || { count: 0, lastErrorAt: 0 };
        state.failedUrls.set(url, { count: prev.count + 1, lastErrorAt: Date.now() });
        resolve(false);
      };
      img.src = url;
    });
  }

  function prefetchUrls(urls, priority = 'low') {
    if (!Array.isArray(urls) || !urls.length) return;
    if (priority === 'low' && isSlowOrSaveData()) return;
    const unique = Array.from(new Set(urls.filter(Boolean)));
    unique.forEach(u => { void preloadUrl(u, priority); });
  }

  function prefetchAdjacent(urls) {
    prefetchUrls(urls, 'high');
  }

  function prefetchNextAge(gameState, artResolver) {
    if (!gameState || gameState.phase !== 'playing' || isSlowOrSaveData()) return;
    if (typeof artResolver !== 'function') return;
    const nextAge = gameState.age === 1 ? 2 : gameState.age === 2 ? 3 : 0;
    if (!nextAge) return;
    const urls = [];
    const nextDeck = gameState.ageDecks?.[nextAge] || [];
    nextDeck.forEach(c => {
      const u = artResolver(c);
      if (u) urls.push(u);
    });
    const backId = `age${nextAge}_back`;
    if (state.defaults[backId]) urls.push(state.defaults[backId]);
    if (nextAge === 3 && state.defaults['guild_back']) urls.push(state.defaults['guild_back']);
    if (urls.length) {
      const schedule = global.requestIdleCallback || (fn => setTimeout(fn, 600));
      schedule(() => prefetchUrls(urls.slice(0, 24), 'low'));
    }
  }

  // ---------------------------------------------------------------------------
  // 3. Lazy JSZip Loader (Never loaded on first paint; only on ZIP import)
  // ---------------------------------------------------------------------------
  function ensureJSZip() {
    if (typeof global.JSZip !== 'undefined') return Promise.resolve(global.JSZip);
    if (state.jsZipPromise) return state.jsZipPromise;
    state.jsZipPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js';
      script.async = true;
      script.onload = () => {
        if (typeof global.JSZip !== 'undefined') resolve(global.JSZip);
        else reject(new Error('JSZip failed to initialize'));
      };
      script.onerror = () => {
        state.jsZipPromise = null;
        reject(new Error('無法載入 ZIP 解析套件，請確認網路連線。'));
      };
      document.head.appendChild(script);
    });
    return state.jsZipPromise;
  }

  // ---------------------------------------------------------------------------
  // 4. Offline Resource Pack Manager (ASSET_MANIFEST.json + 7wd-art-*)
  // ---------------------------------------------------------------------------
  async function loadAssetManifest() {
    if (state.manifestCache) return state.manifestCache;
    const v = global.DUEL_VERSION?.BUILD_VERSION || '3.0.0-gt-pwa.1';
    const res = await fetch(`./ASSET_MANIFEST.json?v=${encodeURIComponent(v)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.manifestCache = await res.json();
    return state.manifestCache;
  }

  async function getCacheStats() {
    const artCacheName = getArtCacheName();
    let cachedCount = 0;
    let estimatedBytes = 0;
    let totalManifestCount = Object.keys(state.defaults).length;
    let totalManifestBytes = 0;
    let manifest = null;

    try {
      manifest = await loadAssetManifest();
      totalManifestCount = manifest.totalAssets || totalManifestCount;
      totalManifestBytes = manifest.totalBytes || 0;
    } catch (_) {}

    if ('caches' in global) {
      try {
        const cache = await caches.open(artCacheName);
        const keys = await cache.keys();
        cachedCount = keys.length;
        if (manifest?.assets) {
          const sizeByPath = new Map(manifest.assets.map(a => [a.path, a.bytes]));
          for (const req of keys) {
            const p = new URL(req.url).pathname;
            for (const [rel, b] of sizeByPath) {
              if (p.endsWith('/' + rel) || p.endsWith(rel)) {
                estimatedBytes += b;
                break;
              }
            }
          }
        }
      } catch (_) {}
    }

    return {
      artCacheName,
      assetVersion: global.DUEL_VERSION?.ASSET_VERSION || manifest?.assetVersion || 'unknown',
      cachedCount,
      totalManifestCount,
      estimatedBytes,
      totalManifestBytes,
      customIdbCount: state.customKeys.size,
      activeBlobUrls: state.blobLru.size,
      maxBlobUrls: MAX_BLOB_URLS,
      isComplete: totalManifestCount > 0 && cachedCount >= totalManifestCount - 2
    };
  }

  async function downloadAssetsList(paths, onProgress) {
    if (!('caches' in global)) {
      throw new Error('此瀏覽器環境不支援 Cache Storage。');
    }
    const cache = await caches.open(getArtCacheName());
    const total = paths.length;
    let done = 0;
    let downloaded = 0;
    let failed = 0;
    const concurrency = Math.max(2, getMaxConcurrency());
    let idx = 0;

    async function worker() {
      while (idx < paths.length) {
        const rel = paths[idx++];
        const url = './' + rel.replace(/^\.\//, '');
        try {
          const hit = await cache.match(url, { ignoreSearch: true });
          if (!hit) {
            const res = await fetch(url);
            if (res && res.ok) {
              await cache.put(url, res.clone());
              downloaded++;
            } else {
              failed++;
            }
          }
        } catch (_) {
          failed++;
        }
        done++;
        if (typeof onProgress === 'function') {
          onProgress({ done, total, downloaded, failed, current: rel });
        }
      }
    }

    await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, total)) }, () => worker()));
    return { total, done, downloaded, failed };
  }

  async function downloadFullOfflinePack(onProgress) {
    const manifest = await loadAssetManifest();
    const paths = (manifest.assets || []).map(a => a.path);
    return downloadAssetsList(paths, onProgress);
  }

  async function repairMissingArt(onProgress) {
    const manifest = await loadAssetManifest();
    const cache = 'caches' in global ? await caches.open(getArtCacheName()) : null;
    const missing = [];
    for (const item of (manifest.assets || [])) {
      const url = './' + item.path.replace(/^\.\//, '');
      const hit = cache ? await cache.match(url, { ignoreSearch: true }) : null;
      if (!hit) missing.push(item.path);
    }
    if (!missing.length) {
      if (typeof onProgress === 'function') onProgress({ done: 0, total: 0, downloaded: 0, failed: 0 });
      return { total: 0, done: 0, downloaded: 0, failed: 0, repaired: 0 };
    }
    const res = await downloadAssetsList(missing, onProgress);
    return { ...res, repaired: res.downloaded };
  }

  async function clearOfficialArtCache() {
    // Strictly removes ONLY 7wd-art-* caches; preserves custom IndexedDB art, saves, login & Firebase.
    const prefix = global.DUEL_VERSION?.ART_CACHE_PREFIX || '7wd-art-';
    let removed = 0;
    if ('caches' in global) {
      const keys = await caches.keys();
      const targets = keys.filter(k => k.startsWith(prefix));
      await Promise.all(targets.map(k => caches.delete(k)));
      removed = targets.length;
    }
    state.decodedUrls.clear();
    return { removed, preservedCustomIdb: state.customKeys.size };
  }

  async function buildPerformanceReport() {
    const stats = await getCacheStats();
    const resources = typeof performance !== 'undefined' && performance.getEntriesByType
      ? performance.getEntriesByType('resource')
      : [];
    const imgEntries = resources.filter(r => /\.(webp|png|jpe?g|svg)(\?|$)/i.test(r.name));
    const totalTransfer = imgEntries.reduce((s, r) => s + (r.transferSize || 0), 0);
    const cacheHits = imgEntries.filter(r => r.transferSize === 0 && r.decodedBodySize > 0).length;
    const avgDecode = state.metrics.decodeSamplesMs.length
      ? Math.round((state.metrics.decodeSamplesMs.reduce((a, b) => a + b, 0) / state.metrics.decodeSamplesMs.length) * 10) / 10
      : 0;

    return {
      generatedAt: new Date().toISOString(),
      buildVersion: global.DUEL_VERSION?.BUILD_VERSION || 'unknown',
      assetVersion: stats.assetVersion,
      viewport: typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'headless',
      online: typeof navigator !== 'undefined' ? navigator.onLine : true,
      connection: navigator?.connection ? {
        effectiveType: navigator.connection.effectiveType,
        saveData: Boolean(navigator.connection.saveData)
      } : null,
      cacheStats: stats,
      runtimeMetrics: {
        ...state.metrics,
        decodeAvgMs: avgDecode,
        decodeSamplesCount: state.metrics.decodeSamplesMs.length,
        decodeSamplesMs: undefined,
        failedUrlsCount: state.failedUrls.size
      },
      resourceTimingSummary: {
        totalImageResources: imgEntries.length,
        zeroTransferCacheHits: cacheHits,
        totalImageTransferBytes: totalTransfer
      }
    };
  }

  global.DuelImageManager = {
    defaults: state.defaults,
    initIndex,
    getSyncUrl,
    requestCustomUrl,
    saveCustomBlob,
    clearCustomBlobs,
    hasAnyArt,
    preloadUrl,
    prefetchUrls,
    prefetchAdjacent,
    prefetchNextAge,
    ensureJSZip,
    loadAssetManifest,
    getCacheStats,
    downloadFullOfflinePack,
    repairMissingArt,
    clearOfficialArtCache,
    buildPerformanceReport,
    recordDomReuse() { state.metrics.domReuseCount++; },
    recordCitySkip() { state.metrics.citySkipCount++; },
    recordPyramidReconcile() { state.metrics.pyramidReconcileCount++; },
    getMetrics() { return { ...state.metrics, activeBlobUrls: state.blobLru.size, customKeysCount: state.customKeys.size }; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
