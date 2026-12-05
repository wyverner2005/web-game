import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {
  getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {
  collection, doc, getFirestore, onSnapshot, orderBy, query, runTransaction, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';

export function connectDuelCloud(config, onAccount) {
  const app = initializeApp(config, 'seven-wonders-duel');
  const auth = getAuth(app);
  const database = getFirestore(app);
  let session;
  onAuthStateChanged(auth, user => {
    session?.close();
    session = user ? createSession(database, user, () => signOut(auth)) : null;
    onAccount(session);
  });
  return { signIn: () => signInWithPopup(auth, new GoogleAuthProvider()) };
}

function createSession(database, user, logOut) {
  const saveRef = doc(database, 'duelAccounts', user.uid, 'state', 'checkpoint');
  const historyRef = collection(database, 'duelAccounts', user.uid, 'results');
  const cacheKey = '7wd_cloud_cache_v1:' + user.uid;
  let cache = { base:null, raw:null, pending:null };
  try { cache = JSON.parse(localStorage.getItem(cacheKey)) || cache; } catch (_) {}
  let remote = null;
  let results = [];
  let closed = false;
  let busy = false;
  let failed = false;
  let cacheFailed = false;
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
      updateCache({ base:remote.revision, raw:remote.raw });
    }
    notify();
  }

  async function flush() {
    if (closed || busy || !cache.pending || cache.base === null || hasConflict()) return;
    const base = cache.base;
    const pending = cache.pending;
    busy = true;
    failed = false;
    notify();
    try {
      const revision = await runTransaction(database, async transaction => {
        const snapshot = await transaction.get(saveRef);
        const current = snapshot.exists() ? snapshot.data() : { revision:0, raw:null };
        if (current.revision !== base) return current;
        if (pending.result) {
          const result = doc(historyRef, pending.result.id);
          if (!(await transaction.get(result)).exists()) transaction.set(result, pending.result.match);
        }
        transaction.set(saveRef, { revision:base + 1, raw:pending.raw, updatedAt:serverTimestamp() });
        return base + 1;
      });
      if (closed) return;
      if (typeof revision !== 'number') {
        if (!remote || revision.revision > remote.revision) remote = revision;
      } else {
        if (!remote || revision >= remote.revision) remote = { revision, raw:pending.raw };
        updateCache({ base:revision, raw:pending.raw, pending:cache.pending === pending ? null : cache.pending });
      }
    } catch (_) {
      if (!closed) failed = true;
    } finally {
      busy = false;
      if (!closed) {
        reconcile();
        if (!failed && cache.pending && !hasConflict()) void flush();
      }
    }
  }

  const stopSave = onSnapshot(saveRef, { includeMetadataChanges:true }, snapshot => {
    if (closed || snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return;
    const value = snapshot.exists() ? snapshot.data() : { revision:0, raw:null };
    if (!remote || value.revision >= remote.revision) remote = value;
    failed = false;
    reconcile();
    void flush();
  }, () => { failed = true; notify(); });

  const stopResults = onSnapshot(query(historyRef, orderBy('completedAt', 'desc')), snapshot => {
    if (closed) return;
    results = snapshot.docs.map(entry => entry.data());
    notify();
  }, () => { failed = true; notify(); });

  function retry() {
    failed = false;
    reconcile();
    void flush();
  }
  window.addEventListener('online', retry);

  return {
    name:user.email || user.displayName || 'Google',
    get ready() { return cache.base !== null; },
    get raw() { return cache.pending ? cache.pending.raw : cache.raw; },
    get cloudRaw() { return remote?.raw ?? null; },
    get pending() { return Boolean(cache.pending); },
    get pendingResult() { return Boolean(cache.pending?.result); },
    get conflict() { return hasConflict(); },
    get status() {
      if (hasConflict()) return '另一台裝置已更新對局';
      if (cacheFailed && cache.pending) return '此裝置無法暫存同步佇列，請保持頁面開啟';
      if (failed) return '同步暫時無法連線';
      if (!remote) return '正在讀取雲端存檔';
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
      updateCache({ pending:{ raw, result } });
      void flush();
      return true;
    },
    useCloud() {
      if (busy || !remote) return;
      updateCache({ base:remote.revision, raw:remote.raw, pending:null });
    },
    keepDevice() {
      if (busy || !hasConflict() || !cache.pending) return;
      updateCache({ base:remote.revision, raw:remote.raw });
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
    }
  };
}
