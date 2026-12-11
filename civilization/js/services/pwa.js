// PWA Lifecycle, Standalone Detection, Safe Version Update & Fullscreen API Controller (V3.7)

import { BUILD_VERSION, BUILD_TAG } from '../version.js';

const IOS_HINT_DISMISSED_KEY = 'civ_v37_ios_pwa_hint_dismissed';

export function isStandalonePWA() {
  try {
    if (window.navigator?.standalone === true) return true;
    if (window.matchMedia?.('(display-mode: standalone)').matches) return true;
    if (window.matchMedia?.('(display-mode: fullscreen)').matches) return true;
  } catch {}
  return false;
}

export function isIOSSafari() {
  try {
    const ua = navigator.userAgent || '';
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
    return isIOS && isSafari;
  } catch {
    return false;
  }
}

export function isFullscreenSupported() {
  const el = document.documentElement;
  return !!(
    document.fullscreenEnabled ||
    document.webkitFullscreenEnabled ||
    el?.requestFullscreen ||
    el?.webkitRequestFullscreen
  );
}

export function getFullscreenElement() {
  return document.fullscreenElement || document.webkitFullscreenElement || null;
}

export class PwaManager {
  constructor(callbacks = {}) {
    this.cb = callbacks; // { onInstallChange, onUpdateReady, onOnlineChange, onFullscreenChange }
    this.deferredPrompt = null;
    this.registration = null;
    this.waitingWorker = null;
    this.standalone = isStandalonePWA();
    this.iosSafari = isIOSSafari();
    this.iosHintDismissed = false;
    try {
      this.iosHintDismissed = localStorage.getItem(IOS_HINT_DISMISSED_KEY) === '1';
    } catch {}
    this.online = typeof navigator !== 'undefined' ? navigator.onLine !== false : true;
    this._reloadingForUpdate = false;

    this.applyStandaloneClass();
    this.bindEvents();
  }

  applyStandaloneClass() {
    this.standalone = isStandalonePWA();
    document.documentElement.classList.toggle('is-pwa-standalone', this.standalone);
    document.documentElement.classList.toggle('is-offline', !this.online);
  }

  bindEvents() {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredPrompt = e;
      this.cb.onInstallChange?.(this.getInstallState());
    });

    window.addEventListener('appinstalled', () => {
      this.deferredPrompt = null;
      this.standalone = true;
      this.applyStandaloneClass();
      this.cb.onInstallChange?.(this.getInstallState());
    });

    window.addEventListener('online', () => {
      this.online = true;
      this.applyStandaloneClass();
      this.cb.onOnlineChange?.(true);
    });

    window.addEventListener('offline', () => {
      this.online = false;
      this.applyStandaloneClass();
      this.cb.onOnlineChange?.(false);
    });

    const onFsChange = () => {
      const isFs = !!getFullscreenElement();
      document.documentElement.classList.toggle('is-browser-fullscreen', isFs);
      this.cb.onFullscreenChange?.(isFs);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
  }

  async registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return null;
    if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
      return null;
    }
    try {
      const reg = await navigator.serviceWorker.register(`./sw.js?v=${BUILD_TAG}`, { scope: './' });
      this.registration = reg;

      if (reg.waiting && navigator.serviceWorker.controller) {
        this.waitingWorker = reg.waiting;
        this.cb.onUpdateReady?.(this.getUpdateInfo());
      }

      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            this.waitingWorker = nw;
            this.cb.onUpdateReady?.(this.getUpdateInfo());
          }
        });
      });

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (this._reloadingForUpdate) {
          this._reloadingForUpdate = false;
          window.location.reload();
        }
      });

      return reg;
    } catch (err) {
      console.warn('[PWA] Service Worker registration skipped:', err?.message || err);
      return null;
    }
  }

  getInstallState() {
    return {
      standalone: this.standalone,
      canInstallPrompt: !this.standalone && !!this.deferredPrompt,
      showIosGuide: !this.standalone && this.iosSafari && !this.iosHintDismissed,
      isIosSafari: this.iosSafari,
      online: this.online,
    };
  }

  dismissIosHint() {
    this.iosHintDismissed = true;
    try { localStorage.setItem(IOS_HINT_DISMISSED_KEY, '1'); } catch {}
    this.cb.onInstallChange?.(this.getInstallState());
  }

  async promptInstall() {
    if (!this.deferredPrompt) return { outcome: 'unavailable' };
    try {
      this.deferredPrompt.prompt();
      const res = await this.deferredPrompt.userChoice;
      if (res?.outcome === 'accepted') {
        this.deferredPrompt = null;
      }
      this.cb.onInstallChange?.(this.getInstallState());
      return res || { outcome: 'dismissed' };
    } catch {
      return { outcome: 'error' };
    }
  }

  getUpdateInfo() {
    return {
      ready: !!this.waitingWorker,
      currentVersion: BUILD_VERSION,
      tag: BUILD_TAG,
    };
  }

  async checkForUpdates() {
    if (!this.registration) return false;
    try {
      await this.registration.update();
      return !!this.waitingWorker;
    } catch {
      return false;
    }
  }

  applyUpdateAfterSave(saveCallback) {
    if (typeof saveCallback === 'function') {
      try { saveCallback(); } catch {}
    }
    if (this.waitingWorker) {
      this._reloadingForUpdate = true;
      this.waitingWorker.postMessage({ type: 'SKIP_WAITING' });
      return true;
    }
    return false;
  }

  async toggleBrowserFullscreen(forceState = null) {
    const currentlyFs = !!getFullscreenElement();
    const target = forceState !== null ? !!forceState : !currentlyFs;

    if (!isFullscreenSupported()) {
      return { supported: false, active: false };
    }

    try {
      if (target && !currentlyFs) {
        const el = document.documentElement;
        if (el.requestFullscreen) {
          await el.requestFullscreen({ navigationUI: 'hide' }).catch(() => el.requestFullscreen());
        } else if (el.webkitRequestFullscreen) {
          el.webkitRequestFullscreen();
        }
        return { supported: true, active: true };
      } else if (!target && currentlyFs) {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        }
        return { supported: true, active: false };
      }
      return { supported: true, active: currentlyFs };
    } catch {
      return { supported: false, active: false };
    }
  }
}
