import { CivApp } from './ui/app.js';
import { BUILD_INFO } from './version.js';

window.__CIV_BUILD = BUILD_INFO;

window.addEventListener('DOMContentLoaded', () => {
  document.documentElement.dataset.civBuild = BUILD_INFO.version;
  document.documentElement.dataset.civTag = BUILD_INFO.tag;
  const root = document.getElementById('app');
  window.__civApp = new CivApp(root);
});

window.addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  const htmlTag = document.documentElement.dataset.civTag;
  if (htmlTag && htmlTag !== BUILD_INFO.tag) {
    try {
      const guardKey = `civ_bfcache_reload_${BUILD_INFO.tag}`;
      if (!sessionStorage.getItem(guardKey)) {
        sessionStorage.setItem(guardKey, '1');
        window.location.reload();
      }
    } catch {
      window.location.reload();
    }
  }
});
