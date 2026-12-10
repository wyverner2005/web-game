// Unified @game Firebase Cloud Sync Adapter
// Connects to wyverner2005/web-game's shared/cloud-panel.mjs when deployed under /web-game/civilization-a-new-dawn/
// Prevents auth race conditions, login-logout loops, and blind cloud/local overwrites via transactional revision checks.

import { validateGameState } from '../engine/state.js';
import { SAVE_KEY, HISTORY_KEY, setCloudStorage } from './storage.js';

export const CLOUD_GAME_ID = 'civilization-a-new-dawn';

export async function initGameCloud({ isHome, onBlocked, onAccountOrAdopt }) {
  try {
    const mod = await import('../../../shared/cloud-panel.mjs?v=civ-v3-5');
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
        onAccountOrAdopt?.(type);
      },
    });
    setCloudStorage(panel);
    panel.refresh();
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
    return null;
  }
}
