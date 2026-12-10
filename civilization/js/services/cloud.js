// Unified @game Firebase Cloud Sync Adapter
// Connects to wyverner2005/web-game's shared/cloud-panel.mjs when deployed under /web-game/civilization/
// Prevents auth race conditions, login-logout loops, and blind cloud/local overwrites via transactional revision checks.

import { validateGameState } from '../engine/state.js';
import { SAVE_KEY, HISTORY_KEY, setCloudStorage } from './storage.js';
import { BUILD_TAG } from '../version.js';

export const CLOUD_GAME_ID = 'civilization-a-new-dawn';

let statusObserver = null;

export function getCloudBadgeText() {
  const badge = document.querySelector('.game-cloud-badge');
  return badge ? badge.textContent.trim() : '☁ 本機模式';
}

export function watchCloudStatus(onStatusChange) {
  if (statusObserver) {
    statusObserver.disconnect();
    statusObserver = null;
  }
  const emit = () => onStatusChange?.(getCloudBadgeText());
  emit();
  const badge = document.querySelector('.game-cloud-badge');
  if (badge && typeof MutationObserver !== 'undefined') {
    statusObserver = new MutationObserver(emit);
    statusObserver.observe(badge, { childList: true, characterData: true, subtree: true });
  }
  return () => {
    statusObserver?.disconnect();
    statusObserver = null;
  };
}

export async function initGameCloud({ isHome, onBlocked, onAccountOrAdopt, onStatusChange }) {
  try {
    const mod = await import(`../../../shared/cloud-panel.mjs?v=${BUILD_TAG}`);
    if (typeof mod?.createCloudPanel !== 'function') throw new Error('cloud-panel unavailable');

    const panel = mod.createCloudPanel({
      game: CLOUD_GAME_ID,
      title: '文明帝國：新曙光',
      saveKey: SAVE_KEY,
      historyKey: HISTORY_KEY,
      historyLimit: 100,
      validateCheckpoint: validateGameState,
      isHome,
      onBlocked,
      onChange: (type) => {
        onStatusChange?.(getCloudBadgeText());
        onAccountOrAdopt?.(type);
      },
    });
    setCloudStorage(panel);
    panel.refresh();
    watchCloudStatus(onStatusChange);
    return panel;
  } catch (err) {
    // Graceful local-only mode when opened standalone outside wyverner2005/web-game
    const hosts = document.querySelectorAll(`[data-cloud-host="${CLOUD_GAME_ID}"]`);
    for (const host of hosts) {
      host.innerHTML = `
        <section class="game-cloud-panel civ-local-cloud-fallback">
          <h3>☁ 文明帝國：新曙光 雲端同步</h3>
          <p>目前為本機獨立執行環境，已啟用本機自動存檔與手動存檔槽備援。部署至 <code>web-game</code> 平台並更新 Firestore 安全規則後即自動啟用 Google 雲端跨裝置同步。</p>
        </section>`;
    }
    onStatusChange?.('☁ 本機模式');
    return null;
  }
}
