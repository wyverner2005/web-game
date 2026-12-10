import { CivApp } from './ui/app.js';
import { BUILD_INFO } from './version.js';

window.__CIV_BUILD = BUILD_INFO;

window.addEventListener('DOMContentLoaded', () => {
  document.documentElement.dataset.civBuild = BUILD_INFO.version;
  document.documentElement.dataset.civTag = BUILD_INFO.tag;
  const root = document.getElementById('app');
  window.__civApp = new CivApp(root);
});
