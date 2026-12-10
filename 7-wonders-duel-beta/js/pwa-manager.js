/**
 * 7 Wonders Duel — Scoped PWA Manager, Safe Update Prompt & Diagnostics Portal
 * - Registers ./sw.js strictly within this game's own scope (/web-game/7-wonders-duel/)
 * - Never forces reload during gameplay; prompts user to choose update timing after saving checkpoint
 * - Provides install prompt + platform-specific manual Add-to-Home-Screen guide (iOS Safari / Android)
 * - Clears ONLY this game's Cache Storage (7wd-gt-pwa-*), preserving localStorage, IndexedDB & Firebase
 */
(function (global) {
  let swReg = null;
  let waitingWorker = null;
  let deferredInstallPrompt = null;
  let reloading = false;
  let hooks = {
    beforeUpdateReload: () => true,
    getCloudStatus: () => null,
    showToast: () => {}
  };

  function isStandalone() {
    return Boolean(
      global.matchMedia?.('(display-mode: standalone)')?.matches ||
      global.navigator?.standalone === true
    );
  }

  function isIOS() {
    const ua = navigator.userAgent || '';
    return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  function showUpdateBanner(worker) {
    waitingWorker = worker;
    const banner = document.getElementById('pwa-update-banner');
    if (banner) {
      banner.classList.remove('hidden');
      const verEl = banner.querySelector('[data-pwa-ver]');
      if (verEl) verEl.textContent = global.DUEL_VERSION?.BUILD_VERSION || '';
    }
  }

  async function applyUpdateNow() {
    if (!waitingWorker) {
      global.location.reload();
      return;
    }
    try {
      // Ensure active game checkpoint is persisted before switching SW
      const ok = await hooks.beforeUpdateReload();
      if (ok === false) {
        hooks.showToast('存檔尚未完成，請稍候再更新。', 'amber');
        return;
      }
      waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    } catch (_) {
      global.location.reload();
    }
  }

  function dismissUpdateBanner() {
    const banner = document.getElementById('pwa-update-banner');
    if (banner) banner.classList.add('hidden');
  }

  async function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return null;
    if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
      return null;
    }
    try {
      const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });
      swReg = reg;

      if (reg.waiting && navigator.serviceWorker.controller) {
        showUpdateBanner(reg.waiting);
      }

      reg.addEventListener('updatefound', () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            showUpdateBanner(installing);
          }
        });
      });

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (reloading) return;
        reloading = true;
        global.location.reload();
      });

      return reg;
    } catch (_) {
      return null;
    }
  }

  function warmOfflineArtCache(urls) {
    if (!navigator.serviceWorker?.controller || !Array.isArray(urls) || !urls.length) return;
    try {
      navigator.serviceWorker.controller.postMessage({ type: 'WARM_ART_CACHE', urls });
    } catch (_) {}
  }

  async function clearOnlyGameCaches() {
    const isOwn = k => k.startsWith('7wd-beta-shell-') || k.startsWith('7wd-beta-art-') || k.startsWith('7wd-gt-pwa-');
    let removed = 0;
    if ('caches' in global) {
      const keys = await caches.keys();
      const targets = keys.filter(isOwn);
      await Promise.all(targets.map(k => caches.delete(k)));
      removed = targets.length;
    }
    if (swReg) {
      try { await swReg.update(); } catch (_) {}
    }
    hooks.showToast(`已重新整理本遊戲快取（清除 ${removed} 個快取區，保留所有存檔與圖庫）`, 'emerald');
    return removed;
  }

  function updateOnlineBadge() {
    const online = navigator.onLine !== false;
    document.body.classList.toggle('is-offline', !online);
    const badge = document.getElementById('network-status-pill');
    if (badge) {
      badge.textContent = online ? '線上' : '離線模式（可單人 AI 對戰）';
      badge.className = online
        ? 'hidden'
        : 'text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/50';
    }
  }

  async function promptInstall() {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      try {
        const res = await deferredInstallPrompt.userChoice;
        if (res?.outcome === 'accepted') {
          hooks.showToast('已加入主畫面安裝流程！', 'emerald');
        }
      } catch (_) {}
      deferredInstallPrompt = null;
      syncInstallButton();
      return;
    }
    // Manual install instructions for platforms without beforeinstallprompt (e.g., iOS Safari)
    const box = document.getElementById('pwa-install-guide');
    if (box) {
      box.classList.toggle('hidden');
      return;
    }
    if (isIOS()) {
      hooks.showToast('iOS 安裝方式：點選 Safari 下方「分享」圖示 → 選擇「加入主畫面」。', 'amber');
    } else {
      hooks.showToast('請使用瀏覽器選單中的「安裝應用程式」或「加入主畫面」。', 'amber');
    }
  }

  function syncInstallButton() {
    const btn = document.getElementById('btn-pwa-install');
    if (!btn) return;
    if (isStandalone()) {
      btn.classList.add('hidden');
      return;
    }
    btn.classList.remove('hidden');
    btn.textContent = deferredInstallPrompt ? '📲 安裝 App' : (isIOS() ? '📲 加入主畫面' : '📲 安裝說明');
  }

  async function renderDiagnosticsModal() {
    const dialog = document.getElementById('diagnostics-dialog');
    const body = document.getElementById('diagnostics-body');
    if (!dialog || !body) return;
    const v = global.DUEL_VERSION || {};
    const imgAudit = global.DuelArtAudit?.getAuditReport?.() || { mappedCount: 0, totalChecked: 0, missingCount: 0, runtimeErrors: [] };
    const cloud = hooks.getCloudStatus?.();
    const backups = global.DuelSaveMigration?.getMigrationBackups?.() || [];
    const scope = swReg?.scope || '(尚未註冊或本機預覽)';
    let cacheKeys = [];
    try {
      if ('caches' in global) {
        const all = await caches.keys();
        cacheKeys = all.filter(k => k.startsWith('7wd-beta-shell-') || k.startsWith('7wd-beta-art-') || k.startsWith('7wd-gt-pwa-'));
      }
    } catch (_) {}

    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    body.innerHTML = `
      <div class="space-y-3 text-xs">
        <div class="elevated rounded-xl p-3 space-y-1">
          <div class="font-bold text-amber-300">版本與規則資訊</div>
          <div>Build Version：<code>${esc(v.BUILD_VERSION)}</code> ｜ Asset Version：<code>${esc(v.ASSET_VERSION || '')}</code></div>
          <div>Rules Version：<code>${esc(v.RULES_VERSION)}</code></div>
          <div>Card Data Version：<code>${esc(v.CARD_DATA_VERSION)}</code></div>
          <div>Save Schema Version：<code>v${esc(v.SAVE_SCHEMA_VERSION)}</code></div>
          <div>執行模式：${isStandalone() ? 'PWA Standalone 獨立模式' : '一般瀏覽器模式'} ｜ 連線狀態：${navigator.onLine !== false ? '🟢 線上' : '🟠 離線'}</div>
          <div>Service Worker Scope：<code>${esc(scope)}</code></div>
          <div>本遊戲快取區（僅限 7WD）：${cacheKeys.length ? cacheKeys.map(k => `<code>${esc(k)}</code>`).join(', ') : '無'}</div>
        </div>

        <div class="elevated rounded-xl p-3 space-y-1">
          <div class="font-bold text-amber-300">圖片映射完整性檢查</div>
          <div>映射覆蓋率：<strong class="${imgAudit.missingCount === 0 ? 'text-emerald-400' : 'text-rose-400'}">${imgAudit.mappedCount} / ${imgAudit.totalChecked}</strong>（缺漏 ${imgAudit.missingCount}）</div>
          <div>執行期載入失敗圖片：<strong>${imgAudit.runtimeErrors?.length || 0}</strong> 筆</div>
          ${imgAudit.runtimeErrors?.length ? `<div class="text-[11px] text-rose-300 max-h-24 overflow-y-auto">${imgAudit.runtimeErrors.map(e => `• ${esc(e.src)} (×${e.count})`).join('<br>')}</div>` : ''}
        </div>

        <div class="elevated rounded-xl p-3 space-y-1">
          <div class="font-bold text-amber-300">Firebase 雲端同步與存檔遷移</div>
          <div>同步狀態：${cloud ? esc(cloud.status) : '未登入（本機模式）'}</div>
          <div>遷移前備份數：${backups.length} 份（保留於本機）</div>
        </div>

        <div id="pwa-install-guide" class="elevated rounded-xl p-3 space-y-1 ${isStandalone() ? 'hidden' : ''}">
          <div class="font-bold text-amber-300">加入主畫面（PWA 安裝說明）</div>
          <div>• <b>iPhone / iPad Safari</b>：點擊工具列「分享」圖示 → 向下滑點選「加入主畫面」→ 確認新增。</div>
          <div>• <b>Android Chrome / 桌機 Chrome & Edge</b>：點擊瀏覽器網址列安裝圖示，或選單「安裝應用程式」。</div>
        </div>

        <div class="flex flex-wrap gap-2">
          <button type="button" id="diag-check-update" class="elevated rounded-lg px-3 py-2 font-bold hover:border-amber-400">🔄 檢查版本更新</button>
          <button type="button" id="diag-refresh-cache" class="elevated rounded-lg px-3 py-2 font-bold hover:border-amber-400">🧹 僅重整本遊戲資源快取</button>
          <button type="button" id="diag-export-bug" class="elevated rounded-lg px-3 py-2 font-bold hover:border-sky-400 text-sky-200">📋 匯出匿名化診斷報告</button>
        </div>
      </div>
    `;

    body.querySelector('#diag-check-update')?.addEventListener('click', async () => {
      if (swReg) {
        await swReg.update();
        hooks.showToast(waitingWorker ? '已發現新版本，請點擊上方更新提示。' : '目前已是最新版本。', 'emerald');
      } else {
        hooks.showToast('目前環境未啟用 Service Worker。', 'amber');
      }
    });
    body.querySelector('#diag-refresh-cache')?.addEventListener('click', async () => {
      await clearOnlyGameCaches();
      renderDiagnosticsModal();
    });
    body.querySelector('#diag-export-bug')?.addEventListener('click', () => {
      global.DuelInspector?.exportBugReport?.();
    });

    if (!dialog.open) dialog.showModal();
  }

  function init(userHooks = {}) {
    hooks = { ...hooks, ...userHooks };
    updateOnlineBadge();
    window.addEventListener('online', updateOnlineBadge);
    window.addEventListener('offline', updateOnlineBadge);
    window.addEventListener('beforeinstallprompt', ev => {
      ev.preventDefault();
      deferredInstallPrompt = ev;
      syncInstallButton();
    });
    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      syncInstallButton();
    });

    document.getElementById('btn-pwa-update-now')?.addEventListener('click', applyUpdateNow);
    document.getElementById('btn-pwa-update-later')?.addEventListener('click', dismissUpdateBanner);
    document.getElementById('btn-pwa-install')?.addEventListener('click', promptInstall);
    document.getElementById('btn-diagnostics')?.addEventListener('click', renderDiagnosticsModal);

    syncInstallButton();
    void registerServiceWorker();
  }

  global.DuelPWA = {
    init,
    isStandalone,
    isIOS,
    promptInstall,
    applyUpdateNow,
    clearOnlyGameCaches,
    warmOfflineArtCache,
    renderDiagnosticsModal
  };
})(typeof window !== 'undefined' ? window : globalThis);
