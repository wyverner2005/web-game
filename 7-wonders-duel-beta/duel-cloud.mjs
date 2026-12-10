import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {
  collection,
  doc,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';

function isStandalonePWA() {
  try {
    return window.matchMedia?.('(display-mode: standalone)')?.matches || window.navigator?.standalone === true;
  } catch (_) {
    return false;
  }
}

function isIOSWebKit() {
  const ua = navigator.userAgent || '';
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

const POPUP_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/operation-not-supported-in-this-environment',
  'auth/web-storage-unsupported'
]);

export function connectDuelCloud(config, onAccount, onAuthError = null) {
  const app = initializeApp(config, 'seven-wonders-duel');
  const auth = getAuth(app);
  const database = getFirestore(app);
  let session = null;

  // Handle return from signInWithRedirect (especially iOS PWA / popup-restricted browsers)
  getRedirectResult(auth).catch(err => {
    if (err && typeof onAuthError === 'function') onAuthError(err);
  });

  onAuthStateChanged(auth, user => {
    session?.close();
    session = user ? createSession(database, user, () => signOut(auth)) : null;
    onAccount(session);
  });

  async function signIn(options = {}) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const err = new Error('目前處於離線狀態，無法進行 Google 登入。');
      err.code = 'duel/offline';
      throw err;
    }
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    // On iOS standalone PWA, popup often fails or loses opener context; allow explicit redirect preference.
    if (options.preferRedirect || (isStandalonePWA() && isIOSWebKit())) {
      await signInWithRedirect(auth, provider);
      return { method: 'redirect' };
    }
    try {
      const cred = await signInWithPopup(auth, provider);
      return { method: 'popup', user: cred?.user || null };
    } catch (err) {
      if (err && POPUP_FALLBACK_CODES.has(err.code)) {
        await signInWithRedirect(auth, provider);
        return { method: 'redirect', fallbackFrom: err.code };
      }
      throw err;
    }
  }

  return {
    signIn,
    signInRedirect: () => signIn({ preferRedirect: true }),
    isStandalonePWA
  };
}

function createSession(database, user, logOut) {
  const saveRef = doc(database, 'duelAccounts', user.uid, 'state', 'checkpoint');
  const historyRef = collection(database, 'duelAccounts', user.uid, 'results');
  const cacheKey = '7wd_cloud_cache_v1:' + user.uid;
  let cache = { base: null, raw: null, pending: null };
  try {
    const parsed = JSON.parse(localStorage.getItem(cacheKey));
    if (parsed && typeof parsed === 'object') cache = { base: parsed.base ?? null, raw: parsed.raw ?? null, pending: parsed.pending ?? null };
  } catch (_) {}

  let remote = null;
  let results = [];
  let closed = false;
  let busy = false;
  let failed = false;
  let lastError = '';
  let cacheFailed = false;
  let online = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  let notify = () => {};
  let isHome = () => true;

  function updateCache(updates) {
    Object.assign(cache, updates);
    try { localStorage.setItem(cacheKey, JSON.stringify(cache)); }
    catch (_) { cacheFailed = true; }
    notify();
  }

  function hasConflict() {
    return remote !== null && cache.base !== null && remote.revision > cache.base;
  }

  function reconcile() {
    if (closed || busy) return;
    if (remote && (cache.base === null || (hasConflict() && !cache.pending && isHome()))) {
      updateCache({ base: remote.revision, raw: remote.raw });
    }
    notify();
  }

  async function flush() {
    if (closed || busy || !cache.pending || cache.base === null || hasConflict()) return;
    if (!online) { notify(); return; }
    const base = cache.base;
    const pending = cache.pending;
    busy = true;
    failed = false;
    lastError = '';
    notify();
    try {
      const revision = await runTransaction(database, async transaction => {
        const snapshot = await transaction.get(saveRef);
        const current = snapshot.exists() ? snapshot.data() : { revision: 0, raw: null };
        if (current.revision !== base) return current;
        if (pending.result) {
          const result = doc(historyRef, pending.result.id);
          if (!(await transaction.get(result)).exists()) transaction.set(result, pending.result.match);
        }
        transaction.set(saveRef, { revision: base + 1, raw: pending.raw, updatedAt: serverTimestamp() });
        return base + 1;
      });
      if (closed) return;
      if (typeof revision !== 'number') {
        if (!remote || revision.revision > remote.revision) remote = revision;
      } else {
        if (!remote || revision >= remote.revision) remote = { revision, raw: pending.raw };
        updateCache({ base: revision, raw: pending.raw, pending: cache.pending === pending ? null : cache.pending });
      }
    } catch (err) {
      if (!closed) {
        failed = true;
        lastError = err?.code || err?.message || 'sync_error';
      }
    } finally {
      busy = false;
      if (!closed) {
        reconcile();
        if (!failed && online && cache.pending && !hasConflict()) void flush();
      }
    }
  }

  const stopSave = onSnapshot(saveRef, { includeMetadataChanges: true }, snapshot => {
    if (closed || snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return;
    const value = snapshot.exists() ? snapshot.data() : { revision: 0, raw: null };
    if (!remote || value.revision >= remote.revision) remote = value;
    failed = false;
    lastError = '';
    reconcile();
    void flush();
  }, err => {
    failed = true;
    lastError = err?.code || err?.message || 'snapshot_error';
    notify();
  });

  const stopResults = onSnapshot(query(historyRef, orderBy('completedAt', 'desc')), snapshot => {
    if (closed) return;
    results = snapshot.docs.map(entry => entry.data());
    notify();
  }, err => {
    failed = true;
    lastError = err?.code || err?.message || 'results_error';
    notify();
  });

  function retry() {
    online = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
    failed = false;
    lastError = '';
    reconcile();
    void flush();
  }
  function handleOffline() {
    online = false;
    notify();
  }
  window.addEventListener('online', retry);
  window.addEventListener('offline', handleOffline);

  function getStatusCode() {
    if (hasConflict()) return 'conflict';
    if (!online) return 'offline';
    if (failed || (cacheFailed && cache.pending)) return 'error';
    if (!remote || busy || cache.pending) return 'syncing';
    return 'synced';
  }

  return {
    uid: user.uid,
    name: user.email || user.displayName || 'Google',
    get ready() { return cache.base !== null; },
    get online() { return online; },
    get revision() { return cache.base; },
    get remoteRevision() { return remote?.revision ?? null; },
    get raw() { return cache.pending ? cache.pending.raw : cache.raw; },
    get cloudRaw() { return remote?.raw ?? null; },
    get pending() { return Boolean(cache.pending); },
    get pendingResult() { return Boolean(cache.pending?.result); },
    get conflict() { return hasConflict(); },
    get statusCode() { return getStatusCode(); },
    get lastError() { return lastError; },
    get status() {
      const code = getStatusCode();
      if (code === 'conflict') return '存檔衝突（另一台裝置已更新對局）';
      if (code === 'offline') return cache.pending ? '離線（進度已暫存於本機，連線後自動同步）' : '離線';
      if (cacheFailed && cache.pending) return '同步失敗（此裝置無法暫存同步佇列，請保持頁面開啟）';
      if (code === 'error') return '同步失敗（暫時無法連線至雲端）';
      if (!remote) return '同步中（正在讀取雲端存檔）';
      if (busy || cache.pending) return '同步中';
      return '已同步';
    },
    get results() { return results; },
    watch(callback, home) { notify = callback; isHome = home; reconcile(); },
    reconcile,
    retry,
    queue(raw, result = null) {
      if (closed || cache.base === null) return false;
      if (!result && raw === this.raw) return true;
      if (cache.pending?.result && !result) return false;
      updateCache({ pending: { raw, result } });
      void flush();
      return true;
    },
    useCloud() {
      if (busy || !remote) return;
      updateCache({ base: remote.revision, raw: remote.raw, pending: null });
    },
    keepDevice() {
      if (busy || !hasConflict() || !cache.pending) return;
      updateCache({ base: remote.revision, raw: remote.raw });
      retry();
    },
    async importHistory(entries) {
      for (let index = 0; index < entries.length; index += 100) {
        const group = entries.slice(index, index + 100);
        await runTransaction(database, async transaction => {
          const records = await Promise.all(group.map(([id]) => transaction.get(doc(historyRef, id))));
          records.forEach((record, offset) => {
            if (!record.exists()) transaction.set(doc(historyRef, group[offset][0]), group[offset][1]);
          });
        });
      }
    },
    logOut,
    close() {
      closed = true;
      stopSave();
      stopResults();
      window.removeEventListener('online', retry);
      window.removeEventListener('offline', handleOffline);
    }
  };
}
