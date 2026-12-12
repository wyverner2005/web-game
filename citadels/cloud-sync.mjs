// Firebase Google Auth & Cross-Device Cloud Sync for Citadels Classic 2000 + The Dark City
// Reuses wyverner2005/web-game Firebase project (web-app-885cf) with isolated CLOUD_GAME_ID = 'citadels-classic'.
// Fixes & safeguards:
// 1. Explicit browserLocalPersistence + getRedirectResult to prevent instant logout & support iOS Standalone PWA.
// 2. Strict monotonic revision transaction guard so stale localStorage NEVER overwrites newer cloud progress.
// 3. Device-specific display settings are strictly localStorage-only (never synced across desktop & mobile).

import firebaseConfig from './firebase-config.mjs';
import { APP_VERSION, SCHEMA_VERSION, CLOUD_GAME_ID } from './js/data.js';

const LOCAL_SAVE_KEY = 'citadels_classic_local_save_v1';
const LOCAL_HISTORY_KEY = 'citadels_classic_history_v1';
const LOCAL_DISPLAY_KEY = 'citadels_classic_display_v1';

const FB_CDN = 'https://www.gstatic.com/firebasejs/10.14.1';

function isStandaloneIOS() {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
  return isIOS && standalone;
}

export class CloudSyncManager {
  constructor({ onAuthChange, onSyncStatus, onRemoteSave } = {}) {
    this.onAuthChange = onAuthChange || (() => {});
    this.onSyncStatus = onSyncStatus || (() => {});
    this.onRemoteSave = onRemoteSave || (() => {});

    this.sdk = null;
    this.app = null;
    this.auth = null;
    this.db = null;
    this.user = null;
    this.status = 'offline';
    this.cloudRevision = 0;
    this.unsubSave = null;
    this._initialized = false;
  }

  _setStatus(status, detail = '') {
    this.status = status;
    this.onSyncStatus({ status, detail, revision: this.cloudRevision });
  }

  async init() {
    if (this._initialized) return Boolean(this.auth);
    this._initialized = true;

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this._setStatus('offline', '目前為離線狀態，已啟用本機存檔');
      return false;
    }
    try {
      const [appMod, authMod, fsMod] = await Promise.all([
        import(`${FB_CDN}/firebase-app.js`),
        import(`${FB_CDN}/firebase-auth.js`),
        import(`${FB_CDN}/firebase-firestore.js`)
      ]);
      this.sdk = { ...appMod, ...authMod, ...fsMod };
      this.app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(firebaseConfig);
      this.auth = authMod.getAuth(this.app);
      this.db = fsMod.getFirestore(this.app);

      // Persist login session explicitly to prevent instant-logout on mobile Safari/PWA
      await authMod.setPersistence(this.auth, authMod.browserLocalPersistence).catch(() => {});
      // Resolve redirect sign-in result if returning from iOS PWA OAuth flow
      await authMod.getRedirectResult(this.auth).catch(() => {});

      authMod.onAuthStateChanged(this.auth, user => {
        this.user = user || null;
        this.onAuthChange(this.user);
        if (this.user) {
          this._subscribeCloudSave();
        } else {
          this._unsubscribeCloudSave();
          this._setStatus('offline', '尚未登入 Google 帳號（使用本機離線存檔）');
        }
      });
      return true;
    } catch (_) {
      this._setStatus('offline', 'Firebase 離線或受限，已自動切換為本機存檔');
      return false;
    }
  }

  async signInGoogle() {
    if (!this.auth || !this.sdk) {
      this._initialized = false;
      const ok = await this.init();
      if (!ok) throw new Error('目前處於離線狀態，無法連線 Google 登入。');
    }
    const provider = new this.sdk.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    if (isStandaloneIOS()) {
      await this.sdk.signInWithRedirect(this.auth, provider);
      return;
    }
    try {
      await this.sdk.signInWithPopup(this.auth, provider);
    } catch (err) {
      if (err?.code === 'auth/popup-blocked' || err?.code === 'auth/operation-not-supported-in-this-environment') {
        await this.sdk.signInWithRedirect(this.auth, provider);
      } else {
        throw err;
      }
    }
  }

  async signOutGoogle() {
    this._unsubscribeCloudSave();
    if (this.auth && this.sdk) {
      await this.sdk.signOut(this.auth);
    }
  }

  // ---- Local Save (isolated key per game) ----
  loadLocalSave() {
    try {
      const raw = localStorage.getItem(LOCAL_SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.state || parsed.gameId !== CLOUD_GAME_ID) return null;
      return parsed;
    } catch (_) {
      return null;
    }
  }

  saveLocal(state, revision = this.cloudRevision) {
    const payload = {
      gameId: CLOUD_GAME_ID,
      appVersion: APP_VERSION,
      schemaVersion: SCHEMA_VERSION,
      revision,
      savedAt: Date.now(),
      state
    };
    try {
      localStorage.setItem(LOCAL_SAVE_KEY, JSON.stringify(payload));
    } catch (_) {}
    return payload;
  }

  clearLocalSave() {
    try { localStorage.removeItem(LOCAL_SAVE_KEY); } catch (_) {}
  }

  // ---- Device-Local Display Settings (NEVER synced to cloud) ----
  loadDisplaySettings() {
    const defaults = {
      theme: 'dark',          // 'dark' | 'parchment'
      fontScale: 'md',        // 'sm' | 'md' | 'lg' | 'xl'
      cardScale: 'md',        // 'sm' | 'md' | 'lg'
      boardZoom: 100,         // 85..120
      aiSpeed: 'normal',      // 'normal' | 'fast' | 'instant'
      fxEnabled: true,
      sfxEnabled: true
    };
    try {
      const raw = localStorage.getItem(LOCAL_DISPLAY_KEY);
      return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
    } catch (_) {
      return defaults;
    }
  }

  saveDisplaySettings(settings) {
    try {
      localStorage.setItem(LOCAL_DISPLAY_KEY, JSON.stringify(settings));
    } catch (_) {}
  }

  // ---- Match History & Statistics ----
  loadHistory() {
    try {
      const raw = localStorage.getItem(LOCAL_HISTORY_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  async recordMatchResult(entry) {
    const record = {
      id: `m_${Date.now().toString(36)}`,
      completedAt: new Date().toISOString(),
      ...entry
    };
    const list = this.loadHistory();
    list.unshift(record);
    try {
      localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(list.slice(0, 60)));
    } catch (_) {}

    if (this.user && this.db && this.sdk && navigator.onLine) {
      try {
        const col = this.sdk.collection(this.db, 'citadelsClassicAccounts', this.user.uid, 'results');
        await this.sdk.addDoc(col, record);
      } catch (_) {}
    }
    return record;
  }

  // ---- Cloud Save Sync with Revision Conflict Protection ----
  _subscribeCloudSave() {
    this._unsubscribeCloudSave();
    if (!this.user || !this.db || !this.sdk) return;
    const ref = this.sdk.doc(this.db, 'gameAccounts', this.user.uid, 'games', CLOUD_GAME_ID);
    this._setStatus('syncing', '正在同步雲端存檔…');
    this.unsubSave = this.sdk.onSnapshot(ref, snap => {
      if (!snap.exists()) {
        this.cloudRevision = 0;
        this._setStatus('synced', '已登入雲端（尚無雲端對局）');
        return;
      }
      const data = snap.data();
      const remoteRev = Number(data.revision || 0);
      const local = this.loadLocalSave();
      const localRev = Number(local?.revision || 0);

      if (remoteRev >= this.cloudRevision) {
        this.cloudRevision = remoteRev;
      }
      // Strictly prevent stale localStorage from overwriting newer cloud save
      if (remoteRev > localRev && data.raw) {
        try {
          const remoteState = JSON.parse(data.raw);
          this.saveLocal(remoteState, remoteRev);
          this.onRemoteSave({ state: remoteState, revision: remoteRev });
        } catch (_) {}
      }
      this._setStatus('synced', `雲端已同步（r${this.cloudRevision}）`);
    }, err => {
      this._setStatus('error', `雲端監聽失敗：${err?.message || '網路異常'}`);
    });
  }

  _unsubscribeCloudSave() {
    if (this.unsubSave) {
      this.unsubSave();
      this.unsubSave = null;
    }
  }

  async pushCloudSave(state) {
    this.saveLocal(state, this.cloudRevision);
    if (!this.user || !this.db || !this.sdk || !navigator.onLine) return;

    this._setStatus('syncing', '同步進度至雲端…');
    const ref = this.sdk.doc(this.db, 'gameAccounts', this.user.uid, 'games', CLOUD_GAME_ID);
    const serialized = JSON.stringify(state);

    try {
      const nextRev = await this.sdk.runTransaction(this.db, async tx => {
        const snap = await tx.get(ref);
        const currentRev = snap.exists() ? Number(snap.data().revision || 0) : 0;
        if (currentRev > this.cloudRevision && this.cloudRevision > 0) {
          throw new Error('REVISION_CONFLICT');
        }
        const targetRev = currentRev + 1;
        tx.set(ref, {
          gameId: CLOUD_GAME_ID,
          revision: targetRev,
          raw: serialized,
          appVersion: APP_VERSION,
          schemaVersion: SCHEMA_VERSION,
          updatedAt: this.sdk.serverTimestamp()
        });
        return targetRev;
      });
      this.cloudRevision = nextRev;
      this.saveLocal(state, nextRev);
      this._setStatus('synced', `雲端已同步（r${nextRev}）`);
    } catch (err) {
      if (err?.message === 'REVISION_CONFLICT') {
        this._setStatus('conflict', '偵測到其他裝置較新存檔，已保留雲端版本避免覆蓋');
      } else {
        this._setStatus('error', '雲端寫入暫時失敗，進度已安全存於本機');
      }
    }
  }
}
