// Firebase Cloud Sync & Online Room Manager for Citadels Duel (v1.0.1)
// Reuses wyverner2005/web-game Firebase project (web-app-885cf) & Google Auth pattern.
// Unified Firestore paths (matching firestore.rules):
//   - Single-player save: gameAccounts/{uid}/games/citadels-duel
//   - Match history:      citadelsDuelAccounts/{uid}/results/{matchId}
//   - Online rooms:       citadelsDuelRooms/{roomId} + private/{seatUid} + mailboxes/{recipientUid}
//
// P0-01: Uses sanitizePublicState() (never passes -1 to sanitizeStateForPlayer)
// P0-04: Initial cloud read gate, strict baseRevision transaction, serialized write queue,
//        conflict detection with explicit local/cloud choice, mode-separated local saves.

import firebaseConfig from './firebase-config.mjs';
import { APP_VERSION, SCHEMA_VERSION, CLOUD_GAME_ID } from './js/data.js';
import { sanitizePublicState } from './js/engine.js';

const LEGACY_SAVE_KEY = 'citadels_duel_local_save_v1';
const LOCAL_SAVE_KEY_AI = 'citadels_duel_save_ai_v1';
const LOCAL_SAVE_KEY_LOCAL = 'citadels_duel_save_local_v1';
const LOCAL_ROOM_KEY = 'citadels_duel_last_room_v1';

const FB_CDN = 'https://www.gstatic.com/firebasejs/10.14.1';

async function sha256Hex(text) {
  try {
    const data = new TextEncoder().encode(text);
    const hash = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
  } catch (_) {
    return 'hash_unavailable';
  }
}

function isStandaloneIOS() {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
  return isIOS && standalone;
}

export class CloudSyncManager {
  constructor({ onAuthChange, onSyncStatus, onRemoteSave, onSyncConflict, onRoomUpdate, hasActiveLocalEdits } = {}) {
    this.onAuthChange = onAuthChange || (() => {});
    this.onSyncStatus = onSyncStatus || (() => {});
    this.onRemoteSave = onRemoteSave || (() => {});
    this.onSyncConflict = onSyncConflict || (() => {});
    this.onRoomUpdate = onRoomUpdate || (() => {});
    this.hasActiveLocalEdits = hasActiveLocalEdits || (() => false);

    this.sdk = null;
    this.app = null;
    this.auth = null;
    this.db = null;
    this.user = null;
    this.status = 'offline'; // 'offline' | 'synced' | 'syncing' | 'error' | 'conflict'

    // Strict revision & write serialization state (P0-04)
    this.initialCloudReadDone = false;
    this.baseRevision = null; // null until first cloud snapshot confirms 0 or N
    this.cloudRevision = 0;
    this.hasUncommittedLocal = false;
    this.pendingConflict = null;
    this._writeQueue = Promise.resolve();
    this._debounceTimer = null;

    this.unsubSave = null;
    this.unsubRoom = null;
    this.unsubMailbox = null;
    this.activeRoomId = null;
    this.activeSeatIdx = null;
    this._roomJoined = false;
  }

  _setStatus(status, detail = '') {
    this.status = status;
    this.onSyncStatus({ status, detail, revision: this.cloudRevision });
  }

  async init() {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this._setStatus('offline', '目前為離線狀態，已自動啟用本機存檔');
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

      // Handle iOS PWA redirect login result if returning from Google OAuth
      authMod.getRedirectResult(this.auth).catch(() => {});

      authMod.onAuthStateChanged(this.auth, user => {
        const prevUid = this.user?.uid || null;
        const nextUid = user?.uid || null;

        // Clean up prior account listeners & timers on account switch or sign-out
        if (prevUid !== nextUid) {
          this._clearDebounce();
          this.leaveRoom(false);
          this._unsubscribeCloudSave();
          this.initialCloudReadDone = false;
          this.baseRevision = null;
          this.cloudRevision = 0;
          this.pendingConflict = null;
        }

        this.user = user || null;
        this.onAuthChange(this.user);

        if (this.user) {
          this._subscribeCloudSave();
        } else {
          this._setStatus('offline', '尚未登入 Google 帳號（使用本機存檔）');
        }
      });
      return true;
    } catch (_) {
      this._setStatus('offline', 'Firebase 離線或受限，已降級至本機存檔模式');
      return false;
    }
  }

  async signInGoogle() {
    if (!this.auth || !this.sdk) {
      const ok = await this.init();
      if (!ok) throw new Error('目前處於離線模式，無法連線 Google 登入');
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
    this._clearDebounce();
    this.leaveRoom(true);
    this._unsubscribeCloudSave();
    this.initialCloudReadDone = false;
    this.baseRevision = null;
    this.cloudRevision = 0;
    this.pendingConflict = null;
    if (this.auth && this.sdk) {
      await this.sdk.signOut(this.auth);
    }
  }

  // ============================================================
  // Mode-Separated Local Saves (AI vs Local 2P, Legacy Migration)
  // ============================================================
  _keyForMode(mode = 'ai') {
    return mode === 'local' ? LOCAL_SAVE_KEY_LOCAL : LOCAL_SAVE_KEY_AI;
  }

  loadLocalSave(mode = 'ai') {
    try {
      const key = this._keyForMode(mode);
      let raw = localStorage.getItem(key);
      // Seamless v1.0.0 -> v1.0.1 legacy save migration
      if (!raw) {
        const legacyRaw = localStorage.getItem(LEGACY_SAVE_KEY);
        if (legacyRaw) {
          const legacyParsed = JSON.parse(legacyRaw);
          if (legacyParsed?.state && (legacyParsed.state.mode || 'ai') === mode) {
            raw = legacyRaw;
            localStorage.setItem(key, legacyRaw);
          }
        }
      }
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.state) return null;
      return parsed;
    } catch (_) {
      return null;
    }
  }

  saveLocal(state, revision = this.cloudRevision, dirty = false) {
    const mode = state?.mode === 'local' ? 'local' : 'ai';
    const payload = {
      appVersion: APP_VERSION,
      schemaVersion: SCHEMA_VERSION,
      mode,
      revision,
      dirty,
      savedAt: Date.now(),
      state
    };
    try {
      localStorage.setItem(this._keyForMode(mode), JSON.stringify(payload));
    } catch (_) {}
    if (mode === 'ai') {
      this.hasUncommittedLocal = dirty;
    }
    return payload;
  }

  clearLocalSave(mode = 'ai') {
    try { localStorage.removeItem(this._keyForMode(mode)); } catch (_) {}
    if (mode === 'ai') this.hasUncommittedLocal = false;
  }

  // ============================================================
  // Cloud Single-Player Save (First-Read Gate + Serialized Tx)
  // ============================================================
  _clearDebounce() {
    if (this._debounceTimer) {
      clearTimeout(this._debounceTimer);
      this._debounceTimer = null;
    }
  }

  _subscribeCloudSave() {
    this._unsubscribeCloudSave();
    if (!this.user || !this.db || !this.sdk) return;
    const ref = this.sdk.doc(this.db, 'gameAccounts', this.user.uid, 'games', CLOUD_GAME_ID);
    this._setStatus('syncing', '正在完成首次雲端讀取…');

    this.unsubSave = this.sdk.onSnapshot(ref, snap => {
      const firstRead = !this.initialCloudReadDone;
      this.initialCloudReadDone = true;

      if (!snap.exists()) {
        this.baseRevision = 0;
        this.cloudRevision = 0;
        this._setStatus('synced', '已連線雲端（尚無雲端對局存檔）');
        return;
      }

      const data = snap.data();
      const remoteRev = Number(data.revision || 0);
      const remoteUpdatedAt = data.updatedAt?.toMillis ? data.updatedAt.toMillis() : Date.now();
      let remoteState = null;
      try { remoteState = data.raw ? JSON.parse(data.raw) : null; } catch (_) {}

      const local = this.loadLocalSave('ai');
      const localRev = Number(local?.revision || 0);
      const localDirty = Boolean(local?.dirty || this.hasUncommittedLocal || this.hasActiveLocalEdits());

      // Case A: Cloud matches our known revision — nothing newer remotely
      if (this.baseRevision !== null && remoteRev <= this.baseRevision) {
        this.cloudRevision = Math.max(this.cloudRevision, remoteRev);
        this._setStatus('synced', `雲端已同步（r${this.cloudRevision}）`);
        return;
      }

      // Case B: Cloud is strictly newer than local OR first read found a cloud save
      if (remoteState && (remoteRev > localRev || (firstRead && local && local.state?.gameId !== remoteState.gameId))) {
        if (local && localDirty) {
          // Do NOT clobber active uncommitted local game! Raise conflict dialog for explicit choice.
          this.pendingConflict = {
            localSave: local,
            remoteSave: { state: remoteState, revision: remoteRev, savedAt: remoteUpdatedAt }
          };
          this._setStatus('conflict', `偵測到跨裝置版本衝突（本機 r${localRev} vs 雲端 r${remoteRev}）`);
          this.onSyncConflict(this.pendingConflict);
          return;
        }

        // Safe to adopt newer cloud state
        this.baseRevision = remoteRev;
        this.cloudRevision = remoteRev;
        this.pendingConflict = null;
        this.saveLocal(remoteState, remoteRev, false);
        this._setStatus('synced', `已同步雲端最新進度（r${remoteRev}）`);
        this.onRemoteSave({ state: remoteState, revision: remoteRev, savedAt: remoteUpdatedAt });
        return;
      }

      // Case C: First read confirmed remoteRev == localRev (or no local state)
      this.baseRevision = remoteRev;
      this.cloudRevision = remoteRev;
      this._setStatus('synced', `雲端已同步（r${remoteRev}）`);
    }, err => {
      this._setStatus('error', `雲端同步監聽失敗：${err?.message || '網路異常'}`);
    });
  }

  _unsubscribeCloudSave() {
    if (this.unsubSave) {
      this.unsubSave();
      this.unsubSave = null;
    }
  }

  scheduleCloudSave(state, delayMs = 350) {
    // Always persist locally immediately
    this.saveLocal(state, this.cloudRevision, true);
    if (state?.mode !== 'ai') return; // Only single-player AI syncs to cloud save
    if (!this.user || !this.db || !this.sdk || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
    if (!this.initialCloudReadDone) {
      this._setStatus('syncing', '等待首次雲端讀取完成後再同步…');
      return;
    }
    if (this.pendingConflict) return;

    this._clearDebounce();
    this._debounceTimer = setTimeout(() => {
      this._debounceTimer = null;
      this.pushCloudSave(state);
    }, delayMs);
  }

  pushCloudSave(state, { forceBaseRevision = null } = {}) {
    // Always persist locally first
    this.saveLocal(state, this.cloudRevision, true);
    if (state?.mode !== 'ai') return Promise.resolve({ ok: true, localOnly: true });
    if (!this.user || !this.db || !this.sdk || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      return Promise.resolve({ ok: true, offline: true });
    }
    if (!this.initialCloudReadDone && forceBaseRevision === null) {
      return Promise.resolve({ ok: false, reason: 'WAITING_INITIAL_READ' });
    }

    // Serialize all Firestore writes through a strict FIFO queue (P0-04)
    const task = this._writeQueue.then(() => this._executeCloudWrite(state, forceBaseRevision));
    this._writeQueue = task.catch(() => {});
    return task;
  }

  async _executeCloudWrite(state, forceBaseRevision) {
    if (!this.user || !this.db || !this.sdk) return { ok: false, reason: 'SIGNED_OUT' };
    if (this.pendingConflict && forceBaseRevision === null) {
      return { ok: false, reason: 'CONFLICT_PENDING' };
    }

    const expectedBase = forceBaseRevision !== null ? forceBaseRevision : this.baseRevision;
    if (expectedBase === null) {
      return { ok: false, reason: 'NO_BASE_REVISION' };
    }

    this._setStatus('syncing', '正在同步對局進度至雲端…');
    const ref = this.sdk.doc(this.db, 'gameAccounts', this.user.uid, 'games', CLOUD_GAME_ID);
    const serialized = JSON.stringify(state);
    let remoteSnapshotOnConflict = null;

    try {
      const nextRev = await this.sdk.runTransaction(this.db, async tx => {
        const snap = await tx.get(ref);
        const currentRev = snap.exists() ? Number(snap.data().revision || 0) : 0;
        // Strict CAS check: even when expectedBase === 0, if cloud already has r1+, flag conflict!
        if (currentRev !== expectedBase) {
          if (snap.exists()) {
            const d = snap.data();
            try {
              remoteSnapshotOnConflict = {
                state: d.raw ? JSON.parse(d.raw) : null,
                revision: currentRev,
                savedAt: d.updatedAt?.toMillis ? d.updatedAt.toMillis() : Date.now()
              };
            } catch (_) {}
          }
          throw new Error('REVISION_CONFLICT');
        }
        const targetRev = currentRev + 1;
        tx.set(ref, {
          revision: targetRev,
          raw: serialized,
          appVersion: APP_VERSION,
          schemaVersion: SCHEMA_VERSION,
          updatedAt: this.sdk.serverTimestamp()
        });
        return targetRev;
      });

      this.baseRevision = nextRev;
      this.cloudRevision = nextRev;
      this.pendingConflict = null;
      this.saveLocal(state, nextRev, false);
      this._setStatus('synced', `雲端已同步（r${nextRev}）`);
      return { ok: true, revision: nextRev };
    } catch (err) {
      if (err?.message === 'REVISION_CONFLICT') {
        const localSave = this.loadLocalSave('ai') || { state, revision: expectedBase, savedAt: Date.now() };
        this.pendingConflict = {
          localSave,
          remoteSave: remoteSnapshotOnConflict
        };
        this._setStatus('conflict', '偵測到其他裝置有較新存檔，請選擇保留本機或採用雲端版本');
        if (remoteSnapshotOnConflict?.state) {
          this.onSyncConflict(this.pendingConflict);
        }
        return { ok: false, reason: 'REVISION_CONFLICT' };
      }
      this._setStatus('error', '雲端寫入失敗，進度已安全保留於本機');
      return { ok: false, reason: err?.message || 'WRITE_ERROR' };
    }
  }

  resolveConflictUseRemote(remoteSave) {
    if (!remoteSave?.state) return;
    this.pendingConflict = null;
    this.baseRevision = Number(remoteSave.revision || 0);
    this.cloudRevision = this.baseRevision;
    this.saveLocal(remoteSave.state, this.baseRevision, false);
    this._setStatus('synced', `已採用雲端版本（r${this.baseRevision}）`);
    this.onRemoteSave(remoteSave);
  }

  async resolveConflictKeepLocal(localState, remoteRevision) {
    this.pendingConflict = null;
    return this.pushCloudSave(localState, { forceBaseRevision: Number(remoteRevision || 0) });
  }

  async recordMatchResult(summary) {
    if (!this.user || !this.db || !this.sdk || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
    try {
      const col = this.sdk.collection(this.db, 'citadelsDuelAccounts', this.user.uid, 'results');
      await this.sdk.addDoc(col, {
        completedAt: new Date().toISOString(),
        mode: summary.mode,
        difficulty: summary.difficulty || 'pvp',
        winner: summary.winner,
        scores: summary.scores
      });
    } catch (_) {}
  }

  // ============================================================
  // Online 2P Room Helpers (P0-01 fixed via sanitizePublicState)
  // Note: Online 2P UI entry is gated in v1.0.1 pending trusted backend.
  // ============================================================
  getSavedRoomId() {
    try { return localStorage.getItem(LOCAL_ROOM_KEY) || ''; } catch (_) { return ''; }
  }

  buildRoomPayload(initialState, hostUid, hostName) {
    // Pure, testable helper using sanitizePublicState (P0-01)
    const pubState = sanitizePublicState(initialState);
    return {
      status: 'waiting',
      hostUid,
      hostName: hostName || '房主（白）',
      guestUid: null,
      guestName: null,
      revision: 1,
      appVersion: APP_VERSION,
      publicState: JSON.stringify(pubState)
    };
  }

  async createRoom(initialState) {
    if (!this.user || !this.db || !this.sdk) throw new Error('請先登入 Google 帳號以建立線上雙人房間');
    const code = Math.random().toString(36).slice(2, 8).toUpperCase();
    const roomRef = this.sdk.doc(this.db, 'citadelsDuelRooms', code);
    const payload = this.buildRoomPayload(initialState, this.user.uid, this.user.displayName);
    const hostCommit = await sha256Hex(JSON.stringify({
      u: initialState.players[0].uniqueDraftOptions,
      t: Date.now()
    }));

    await this.sdk.setDoc(roomRef, {
      roomId: code,
      ...payload,
      commitments: { [this.user.uid]: hostCommit },
      updatedAt: this.sdk.serverTimestamp()
    });

    await this._writePrivateSeat(code, this.user.uid, {
      seatIdx: 0,
      uniqueDraftOptions: initialState.players[0].uniqueDraftOptions,
      uniqueStand: initialState.players[0].uniqueStand,
      draftHand: initialState.players[0].draftHand,
      activeChars: initialState.players[0].activeChars
    });

    this.activeRoomId = code;
    this.activeSeatIdx = 0;
    this._roomJoined = true;
    try { localStorage.setItem(LOCAL_ROOM_KEY, code); } catch (_) {}
    this._subscribeRoom(code);
    return code;
  }

  async joinRoom(roomCode) {
    if (!this.user || !this.db || !this.sdk) throw new Error('請先登入 Google 帳號以加入線上房間');
    const code = roomCode.trim().toUpperCase();
    const roomRef = this.sdk.doc(this.db, 'citadelsDuelRooms', code);
    const snap = await this.sdk.getDoc(roomRef);
    if (!snap.exists()) throw new Error(`找不到房間代碼「${code}」`);
    const data = snap.data();

    if (data.hostUid === this.user.uid) {
      this.activeRoomId = code;
      this.activeSeatIdx = 0;
    } else if (data.guestUid === this.user.uid) {
      this.activeRoomId = code;
      this.activeSeatIdx = 1;
    } else if (data.status === 'waiting' && !data.guestUid) {
      await this.sdk.updateDoc(roomRef, {
        guestUid: this.user.uid,
        guestName: this.user.displayName || '訪客（黑）',
        status: 'playing',
        revision: Number(data.revision || 1) + 1,
        updatedAt: this.sdk.serverTimestamp()
      });
      this.activeRoomId = code;
      this.activeSeatIdx = 1;
    } else {
      throw new Error('該房間人數已滿或無存取權限');
    }

    this._roomJoined = true;
    try { localStorage.setItem(LOCAL_ROOM_KEY, code); } catch (_) {}
    this._subscribeRoom(code);
    return { roomId: code, seatIdx: this.activeSeatIdx };
  }

  async _writePrivateSeat(roomId, uid, privatePayload) {
    if (!this.db || !this.sdk) return;
    const ref = this.sdk.doc(this.db, 'citadelsDuelRooms', roomId, 'private', uid);
    await this.sdk.setDoc(ref, {
      ...privatePayload,
      updatedAt: this.sdk.serverTimestamp()
    });
  }

  async pushRoomMove(roomId, fullState, mySeatIdx) {
    if (!this.user || !this.db || !this.sdk) return;
    const roomRef = this.sdk.doc(this.db, 'citadelsDuelRooms', roomId);
    const pubState = sanitizePublicState(fullState);
    const myPlayer = fullState.players[mySeatIdx];
    const commitment = await sha256Hex(JSON.stringify({
      r: fullState.round,
      p: fullState.phase,
      c: myPlayer.activeChars
    }));

    await this._writePrivateSeat(roomId, this.user.uid, {
      seatIdx: mySeatIdx,
      uniqueDraftOptions: myPlayer.uniqueDraftOptions,
      uniqueStand: myPlayer.uniqueStand,
      draftHand: myPlayer.draftHand,
      keptFromStep1: myPlayer.keptFromStep1,
      passedOut: myPlayer.passedOut,
      activeChars: myPlayer.activeChars
    });

    await this.sdk.runTransaction(this.db, async tx => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const d = snap.data();
      tx.update(roomRef, {
        revision: Number(d.revision || 1) + 1,
        publicState: JSON.stringify(pubState),
        [`commitments.${this.user.uid}`]: commitment,
        status: fullState.phase === 'gameover' ? 'finished' : 'playing',
        updatedAt: this.sdk.serverTimestamp()
      });
    });
  }

  _subscribeRoom(roomId) {
    this.leaveRoom(false);
    if (!this.db || !this.sdk || !this.user) return;
    this._roomJoined = true;
    const roomRef = this.sdk.doc(this.db, 'citadelsDuelRooms', roomId);
    this.unsubRoom = this.sdk.onSnapshot(roomRef, async snap => {
      if (!this._roomJoined || !snap.exists()) return;
      const data = snap.data();
      let pubState = null;
      try { pubState = JSON.parse(data.publicState); } catch (_) {}
      const privRef = this.sdk.doc(this.db, 'citadelsDuelRooms', roomId, 'private', this.user.uid);
      let myPrivate = null;
      try {
        const pSnap = await this.sdk.getDoc(privRef);
        if (pSnap.exists()) myPrivate = pSnap.data();
      } catch (_) {}
      if (!this._roomJoined) return;
      this.onRoomUpdate({ roomData: data, publicState: pubState, myPrivate, seatIdx: this.activeSeatIdx });
    });
  }

  leaveRoom(clearSaved = true) {
    this._roomJoined = false;
    if (this.unsubRoom) { this.unsubRoom(); this.unsubRoom = null; }
    if (this.unsubMailbox) { this.unsubMailbox(); this.unsubMailbox = null; }
    if (clearSaved) {
      this.activeRoomId = null;
      this.activeSeatIdx = null;
      try { localStorage.removeItem(LOCAL_ROOM_KEY); } catch (_) {}
    }
  }
}
