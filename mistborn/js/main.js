/**
 * Mistborn: The Deckbuilding Game — Web App Entry Point (V1 Official Solo)
 */

import { MistbornEffects } from './effects.js';
import { MistbornAudio } from './audio.js';
import { MistbornUI } from './ui.js';

function boot() {
  const root = document.getElementById('app-root');
  const canvas = document.getElementById('fx-canvas');
  if (!root) return;

  const fx = new MistbornEffects(canvas);
  const audio = new MistbornAudio();
  const ui = new MistbornUI(root, fx, audio);

  fx.start();
  ui.render();

  // Expose debug handle cleanly for browser verification & inspection
  window.__MISTBORN__ = { ui, fx, audio };
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
