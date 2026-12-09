import { CivApp } from './ui/app.js';

window.addEventListener('DOMContentLoaded', () => {
  const root = document.getElementById('app');
  window.__civApp = new CivApp(root);
});
