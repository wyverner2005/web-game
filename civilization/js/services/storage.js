// Local & Cloud-backed Versioned Save Storage, Manual Slots, Match History & Preferences

import { validateGameState, serializeGameState, deserializeGameState } from '../engine/state.js';

export const SAVE_KEY = 'civ_new_dawn_autosave_v3';
export const MANUAL_SLOTS_KEY = 'civ_new_dawn_manual_slots_v3';
export const HISTORY_KEY = 'civ_new_dawn_history_v3';
export const PREFS_KEY = 'civ_new_dawn_prefs_v3';

let cloudStorage = null;

export function setCloudStorage(panel) {
  cloudStorage = panel;
}

function activeStore() {
  return cloudStorage?.active ? cloudStorage : localStorage;
}

export function defaultPrefs() {
  return {
    bgmVolume: 0.35,
    sfxVolume: 0.65,
    bgmMuted: false,
    sfxMuted: false,
    animSpeed: 1, // 0.5 | 1 | 2 | 0 (skip)
    watchAI: true,
    fontSize: 17, // 16 | 17 | 19
    showCoords: false,
    showMinimap: true,
    focusBarMode: 'compact', // 'compact' (6 cards simultaneous on mobile) | 'wide' (V3.5 horizontal strip)
  };
}

export function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return defaultPrefs();
    return { ...defaultPrefs(), ...JSON.parse(raw) };
  } catch {
    return defaultPrefs();
  }
}

export function savePrefs(prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {}
}

export function saveAutoGame(state) {
  const raw = serializeGameState(state);
  // Always keep local backup!
  try { localStorage.setItem(SAVE_KEY, raw); } catch {}
  // Sync to cloud if active and ready (avoid overwriting cloud during conflict!)
  if (cloudStorage?.active && cloudStorage.canPlay()) {
    try { cloudStorage.setItem(SAVE_KEY, raw); } catch {}
  }
  return raw;
}

export function loadAutoGame() {
  try {
    const raw = activeStore().getItem(SAVE_KEY) || localStorage.getItem(SAVE_KEY);
    if (!raw || !validateGameState(raw)) return null;
    return deserializeGameState(raw);
  } catch {
    return null;
  }
}

export function hasAutoGame() {
  try {
    const raw = activeStore().getItem(SAVE_KEY) || localStorage.getItem(SAVE_KEY);
    return !!raw && validateGameState(raw);
  } catch {
    return false;
  }
}

export function clearAutoGame() {
  try { localStorage.removeItem(SAVE_KEY); } catch {}
  if (cloudStorage?.active && cloudStorage.canPlay()) {
    try { cloudStorage.removeItem(SAVE_KEY); } catch {}
  }
}

// Manual save slots (up to 5 named slots stored locally)
export function listManualSlots() {
  try {
    const arr = JSON.parse(localStorage.getItem(MANUAL_SLOTS_KEY) || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function saveManualSlot(state, label) {
  const slots = listManualSlots();
  const human = state.players.find(p => p.isHuman) || state.players[0];
  const entry = {
    id: `slot_${Date.now()}`,
    label: label || `第 ${state.round} 回合 · ${human.name}`,
    savedAt: new Date().toISOString(),
    round: state.round,
    ruleset: state.ruleset,
    civId: human.civId,
    playerCount: state.players.length,
    raw: serializeGameState(state),
  };
  slots.unshift(entry);
  try { localStorage.setItem(MANUAL_SLOTS_KEY, JSON.stringify(slots.slice(0, 5))); } catch {}
  return entry;
}

export function deleteManualSlot(slotId) {
  const slots = listManualSlots().filter(s => s.id !== slotId);
  try { localStorage.setItem(MANUAL_SLOTS_KEY, JSON.stringify(slots)); } catch {}
}

// Match History (synced via Firebase cloud bundle!)
export function loadHistory() {
  try {
    const raw = activeStore().getItem(HISTORY_KEY) || localStorage.getItem(HISTORY_KEY);
    const arr = JSON.parse(raw || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function recordMatchHistory(state) {
  if (!state.winner) return null;
  const human = state.players.find(p => p.isHuman) || state.players[0];
  const entry = {
    matchId: state.matchId,
    completedAt: new Date().toISOString(),
    ruleset: state.ruleset,
    peaceful: !!state.peaceful,
    apMode: !!state.apMode,
    difficulty: state.difficulty,
    playerCount: state.players.length,
    humanCivId: human.civId,
    winnerCivId: state.winner.civId,
    winnerName: state.winner.name,
    humanWon: state.winner.playerId === human.id,
    round: state.round,
    victoryTokens: human.victoryTokens.length,
    requiredVictories: state.requiredVictories,
    wondersBuilt: human.wonders.length,
    reason: state.winner.reason,
  };

  const hist = loadHistory().filter(r => r.matchId !== entry.matchId);
  hist.unshift(entry);
  const trimmed = hist.slice(0, 100);
  const raw = JSON.stringify(trimmed);
  try { localStorage.setItem(HISTORY_KEY, raw); } catch {}
  if (cloudStorage?.active && cloudStorage.canPlay()) {
    try { cloudStorage.setItem(HISTORY_KEY, raw); } catch {}
  }
  return entry;
}

export function exportAllDataJSON() {
  return JSON.stringify({
    game: 'civilization-a-new-dawn',
    exportedAt: new Date().toISOString(),
    autosave: localStorage.getItem(SAVE_KEY) || null,
    manualSlots: listManualSlots(),
    history: loadHistory(),
    prefs: loadPrefs(),
  }, null, 2);
}

export function importAllDataJSON(text) {
  const obj = JSON.parse(text);
  if (obj.game !== 'civilization-a-new-dawn') throw new Error('檔案不是《文明帝國：新曙光》的備份資料。');
  if (obj.autosave && validateGameState(obj.autosave)) {
    localStorage.setItem(SAVE_KEY, obj.autosave);
  }
  if (Array.isArray(obj.manualSlots)) {
    localStorage.setItem(MANUAL_SLOTS_KEY, JSON.stringify(obj.manualSlots.slice(0, 5)));
  }
  if (Array.isArray(obj.history)) {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(obj.history.slice(0, 100)));
  }
  if (obj.prefs && typeof obj.prefs === 'object') {
    savePrefs(obj.prefs);
  }
}
