/**
 * Mistborn: The Deckbuilding Game — State Management, Versioned Persistence & Match History
 */

import {
  GAME_VERSION,
  SAVE_SCHEMA_VERSION,
  MISSIONS,
  DOMINANCE_TRACKS,
  getCharacterById,
  buildStarterDeck,
  buildMarketDeck,
  buildLordRulerDeck,
} from './data.js';
import { METAL_ORDER } from './icons.js';

const STORAGE_KEYS = {
  SAVE_PREFIX: 'mistborn_save_v1_',
  STATS: 'mistborn_stats_v1',
  SETTINGS: 'mistborn_settings_v1',
  CUSTOM_ART: 'mistborn_custom_art_v1',
};

export const DEFAULT_SETTINGS = {
  bgmEnabled: true,
  bgmVolume: 0.35,
  sfxEnabled: true,
  sfxVolume: 0.65,
  fxIntensity: 'high', // 'high' | 'medium' | 'low'
  reducedMotion: false,
  mobilePerfMode: false,
  fontScale: 'md', // 'sm' | 'md' | 'lg'
};

export function createRng(seed = Date.now()) {
  let s = seed >>> 0;
  return function next() {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleArray(arr, rng = Math.random) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createInitialSoloState({
  characterId = 'vin',
  difficultyId = 'standard_a',
  seed = Date.now(),
} = {}) {
  const rng = createRng(seed);
  let uidCounter = 1;
  const nextUid = () => `c_${uidCounter++}`;

  const char = getCharacterById(characterId);
  const track = DOMINANCE_TRACKS[difficultyId] || DOMINANCE_TRACKS.standard_a;

  // Build & shuffle starter deck (4 character trainings + 6 funding = 10)
  const starterDeck = shuffleArray(buildStarterDeck(char.id, nextUid), rng);

  // Build & shuffle market deck (82 cards) and deal 6
  const marketDeck = shuffleArray(buildMarketDeck(nextUid), rng);
  const marketRow = marketDeck.splice(0, 6);

  // Pick 3 random missions from 8
  const selectedMissions = shuffleArray(MISSIONS, rng).slice(0, 3).map(m => ({
    ...m,
    progress: 0,
    completed: false,
    claimedCheckpoints: [],
  }));

  // Build & shuffle 36-card Lord Ruler deck
  const lrDeck = shuffleArray(buildLordRulerDeck(nextUid), rng);

  // Initialize 8 base metal tokens
  const metals = {};
  for (const m of METAL_ORDER) {
    metals[m] = {
      id: m,
      flared: false,
      usedThisTurn: false,
      burnedThisTurn: false,
      flaredThisTurn: false,
    };
  }

  // Initial hand of 5 cards
  const hand = starterDeck.splice(0, 5);

  const state = {
    schemaVersion: SAVE_SCHEMA_VERSION,
    gameVersion: GAME_VERSION,
    mode: 'solo',
    seed,
    rngState: seed,
    uidCounter,
    turn: 0,
    phase: 'player', // 'player' | 'choice' | 'lord_ruler' | 'gameover'
    status: 'playing', // 'playing' | 'victory' | 'defeat'
    endReason: '',
    startedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),

    player: {
      characterId: char.id,
      hp: 36,
      maxHp: 40,
      coins: 0,
      combat: 0,
      missionPoints: 0,
      boxings: 0,
      atium: 0,
      trainingStep: 0,
      baseBurnLimit: 0, // Step 1 reached on Turn 1 gives +1 => 1 Burn/turn!
      permBurnBonus: 0,
      permCoinsBonus: 0,
      permCombatBonus: 0,
      permDrawBonus: 0,
      continuousAtium: false,
      unlockedTiers: { 1: false, 2: false, 3: false },
      tier1UsedThisTurn: false,
      tier2UsedThisTurn: false,
      tier3UsedThisTurn: false,
      pendingSetAsideDraw: 0,
      pendingStartDiscard: 0,

      // Allomancy runtime state
      metals,
      tokenBurnsUsedThisTurn: 0,
      burnedMetalCounts: {}, // { steel: 2, atium: 1, ... } — includes tokens, cards-as-metals, and atium wilds!
      atiumBurnedThisTurn: 0,

      // Card zones
      deck: starterDeck,
      hand,
      inPlay: [],   // Action/Training/Funding cards played this turn
      allies: [],   // Persistent Ally cards in play (with usedPrimaryThisTurn, riotedThisTurn, usedSecondaryThisTurn)
      discard: [],
      cardsUsedAsMetal: [], // Cards played sideways as metal this turn
    },

    market: {
      deck: marketDeck,
      row: marketRow, // Always up to 6 slots (null if deck completely exhausted)
      eliminated: [],
      canBuyEliminatedThisTurn: false,
    },

    missions: selectedMissions,

    lordRuler: {
      hp: 48,
      maxHp: 48,
      difficultyId: track.id,
      dominanceRowIndex: 0, // starts at row 0 (X=1 on standard, X=2 on extreme)
      dominanceValue: track.rows[0].dom,
      flipped: false,
      deck: lrDeck,
      discard: [],
      adversaries: [], // Active adversaries in front of player
      lastEdict: null,
      shieldDamageReductionUsed: false,
    },

    // Interactive choice prompt queue (never drops or double-resolves!)
    pendingChoices: [],
    // Guard against duplicate end-turn / settlement clicks
    isResolvingLock: false,

    // Action log
    log: [],
    statsDeltaRecorded: false,
  };

  return state;
}

export function addLog(state, text, category = 'info') {
  state.log.unshift({
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    turn: state.turn,
    category, // 'info' | 'allomancy' | 'combat' | 'mission' | 'market' | 'lord_ruler' | 'system'
    text,
    ts: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
  });
  if (state.log.length > 250) state.log.length = 250;
}

/* ---------- Storage Helpers (Safe in Node.js tests & Browser) ---------- */
function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch (_) {}
  return null;
}

export function saveGame(state, mode = 'solo') {
  const ls = getStorage();
  if (!ls || !state) return false;
  try {
    state.updatedAt = new Date().toISOString();
    ls.setItem(STORAGE_KEYS.SAVE_PREFIX + mode, JSON.stringify(state));
    return true;
  } catch (e) {
    console.warn('saveGame failed:', e);
    return false;
  }
}

export function loadGame(mode = 'solo') {
  const ls = getStorage();
  if (!ls) return null;
  try {
    const raw = ls.getItem(STORAGE_KEYS.SAVE_PREFIX + mode);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.schemaVersion !== SAVE_SCHEMA_VERSION) return null;
    parsed.isResolvingLock = false;
    return parsed;
  } catch (e) {
    console.warn('loadGame failed:', e);
    return null;
  }
}

export function clearSave(mode = 'solo') {
  const ls = getStorage();
  if (!ls) return;
  ls.removeItem(STORAGE_KEYS.SAVE_PREFIX + mode);
}

export function hasSave(mode = 'solo') {
  return !!loadGame(mode);
}

export function loadStats() {
  const ls = getStorage();
  const base = {
    totalGames: 0,
    wins: 0,
    losses: 0,
    bestTurnsWin: null,
    history: [], // recent 30 matches
  };
  if (!ls) return base;
  try {
    const raw = ls.getItem(STORAGE_KEYS.STATS);
    if (!raw) return base;
    return { ...base, ...JSON.parse(raw) };
  } catch (_) {
    return base;
  }
}

export function recordMatchResult(state) {
  if (!state || state.statsDeltaRecorded || state.status === 'playing') return;
  state.statsDeltaRecorded = true;
  const ls = getStorage();
  if (!ls) return;
  const stats = loadStats();
  const isWin = state.status === 'victory';
  stats.totalGames += 1;
  if (isWin) {
    stats.wins += 1;
    if (stats.bestTurnsWin === null || state.turn < stats.bestTurnsWin) {
      stats.bestTurnsWin = state.turn;
    }
  } else {
    stats.losses += 1;
  }
  const ch = getCharacterById(state.player.characterId);
  const track = DOMINANCE_TRACKS[state.lordRuler.difficultyId];
  stats.history.unshift({
    date: new Date().toLocaleString('zh-TW', { hour12: false }),
    mode: '官方單人挑戰',
    character: `${ch.nameZh} (${ch.nameEn})`,
    difficulty: track ? track.nameZh : state.lordRuler.difficultyId,
    result: isWin ? '勝利' : '失敗',
    reason: state.endReason,
    turns: state.turn,
    playerHp: state.player.hp,
    lordRulerHp: state.lordRuler.hp,
    missionsDone: state.missions.filter(m => m.completed).length,
  });
  if (stats.history.length > 30) stats.history.length = 30;
  try {
    ls.setItem(STORAGE_KEYS.STATS, JSON.stringify(stats));
  } catch (_) {}
}

export function loadSettings() {
  const ls = getStorage();
  if (!ls) return { ...DEFAULT_SETTINGS };
  try {
    const raw = ls.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch (_) {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  const ls = getStorage();
  if (!ls) return;
  try {
    ls.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  } catch (_) {}
}

export function loadCustomArt() {
  const ls = getStorage();
  if (!ls) return {};
  try {
    const raw = ls.getItem(STORAGE_KEYS.CUSTOM_ART);
    return raw ? JSON.parse(raw) : {};
  } catch (_) {
    return {};
  }
}

export function saveCustomArt(map) {
  const ls = getStorage();
  if (!ls) return false;
  try {
    ls.setItem(STORAGE_KEYS.CUSTOM_ART, JSON.stringify(map));
    return true;
  } catch (_) {
    return false;
  }
}

export function exportMatchLogText(state) {
  const ch = getCharacterById(state.player.characterId);
  const track = DOMINANCE_TRACKS[state.lordRuler.difficultyId];
  const header = [
    '========================================',
    'Mistborn: The Deckbuilding Game 迷霧之子對戰紀錄',
    `角色：${ch.nameZh} (${ch.nameEn}) | 難度：${track?.nameZh || state.lordRuler.difficultyId}`,
    `回合：${state.turn} | 狀態：${state.status} ${state.endReason ? `(${state.endReason})` : ''}`,
    `玩家生命：${state.player.hp}/${state.player.maxHp} | 統御主生命：${state.lordRuler.hp}/${state.lordRuler.maxHp} | 統御值 X=${state.lordRuler.dominanceValue}`,
    '========================================',
  ];
  const lines = [...state.log].reverse().map(e => `[T${e.turn} ${e.ts}] ${e.text}`);
  return [...header, ...lines].join('\n');
}
