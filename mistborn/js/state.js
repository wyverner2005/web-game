/**
 * Mistborn: The Deckbuilding Game — V2 State Management, Multi-Mode Persistence & Match History
 * Supports Official Solo (V1) AND Competitive 1v1 / 1v2 / 1v3 (V2) with full V1 save migration.
 */

import {
  GAME_VERSION,
  SAVE_SCHEMA_VERSION,
  MISSIONS,
  DOMINANCE_TRACKS,
  CHARACTERS,
  getCharacterById,
  buildStarterDeck,
  buildMarketDeck,
  buildLordRulerDeck,
} from './data.js';
import { METAL_ORDER } from './icons.js';

export const V2_GAME_VERSION = '2.0.0';
export const V2_SCHEMA_VERSION = 2;

export const SAVE_MODES = ['solo', 'duel_1v1', 'duel_1v2', 'duel_1v3'];

export const MODE_LABELS = {
  solo: '最後帝國（官方單人）',
  duel_1v1: '鎔金術對決（1v1）',
  duel_1v2: '鎔金術對決（1v2）',
  duel_1v3: '鎔金術對決（1v3）',
};

const STORAGE_KEYS = {
  SAVE_PREFIX: 'mistborn_save_v1_', // Keep prefix so V1 solo saves auto-load cleanly!
  STATS: 'mistborn_stats_v1',
  SETTINGS: 'mistborn_settings_v1',
  CUSTOM_ART: 'mistborn_custom_art_v1',
};

export const FONT_SIZE_MAP = {
  standard: 16,
  large: 18,
  xlarge: 21,
  xxlarge: 24,
};

export const FONT_SIZE_LABELS = {
  standard: '標準 (16px)',
  large: '大 (18px)',
  xlarge: '特大 (21px)',
  xxlarge: '超大 (24px)',
};

export const DEFAULT_SETTINGS = {
  // 1. Display & Reading
  fontScale: 'large',            // 'standard' (16px) | 'large' (18px default) | 'xlarge' (21px) | 'xxlarge' (24px)
  layoutMode: 'auto',            // 'auto' | 'desktop' | 'mobile'
  cardSize: 'standard',          // 'standard' | 'large' | 'max'
  highContrast: false,
  zhPriority: true,
  leftCollapsedDefault: false,
  rightCollapsedDefault: false,

  // 2. Music & SFX
  bgmEnabled: true,
  bgmVolume: 0.35,
  sfxEnabled: true,
  sfxVolume: 0.65,

  // 3. Animation & Performance
  fxIntensity: 'medium',         // 'off' | 'low' | 'medium' (default) | 'high'
  reducedMotion: false,
  mobilePerfMode: true,

  // 4. Gameplay UX
  enemySpeed: 'normal',          // 'slow' | 'normal' | 'fast' | 'instant'
  confirmEndTurn: true,
  beginnerHints: true,
  enemyActionToasts: true,
  autoExpandAbilities: true,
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

export function createMetalTokenMap() {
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
  return metals;
}

export function createPlayerObject({
  id = 'p0',
  seatIndex = 0,
  isHuman = true,
  aiDifficulty = null,
  characterId = 'vin',
  startingHp = 36,
  startingBoxings = 0,
  uidFn,
  rng,
}) {
  const ch = getCharacterById(characterId);
  const starterDeck = shuffleArray(buildStarterDeck(ch.id, uidFn), rng);
  const hand = starterDeck.splice(0, 5);

  return {
    id,
    seatIndex,
    isHuman,
    aiDifficulty,
    nameZh: isHuman ? `${ch.nameZh}（你）` : `${ch.nameZh}（AI）`,
    characterId: ch.id,
    hp: startingHp,
    maxHp: 40,
    eliminated: false,
    coins: 0,
    combat: 0,
    missionPoints: 0,
    boxings: startingBoxings,
    atium: 0,
    trainingStep: 0,
    baseBurnLimit: 0,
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
    senseReductionThisTurn: 0,

    metals: createMetalTokenMap(),
    tokenBurnsUsedThisTurn: 0,
    burnedMetalCounts: {},
    atiumBurnedThisTurn: 0,

    deck: starterDeck,
    hand,
    inPlay: [],
    allies: [],
    discard: [],
    cardsUsedAsMetal: [],
  };
}

/**
 * Official Solo Mode State (V1 + V2 compatible)
 */
export function createInitialSoloState({
  characterId = 'vin',
  difficultyId = 'standard_a',
  seed = Date.now(),
} = {}) {
  const rng = createRng(seed);
  let uidCounter = 1;
  const nextUid = () => `c_${uidCounter++}`;

  const track = DOMINANCE_TRACKS[difficultyId] || DOMINANCE_TRACKS.standard_a;
  const player = createPlayerObject({
    id: 'p0',
    seatIndex: 0,
    isHuman: true,
    characterId,
    startingHp: 36,
    startingBoxings: 0,
    uidFn: nextUid,
    rng,
  });

  const marketDeck = shuffleArray(buildMarketDeck(nextUid), rng);
  const marketRow = marketDeck.splice(0, 6);

  const selectedMissions = shuffleArray(MISSIONS, rng).slice(0, 3).map(m => ({
    ...m,
    progress: 0,
    completed: false,
    claimedCheckpoints: [],
    progressByPlayer: { p0: 0 },
    completedByPlayer: { p0: false },
    firstClaimedBy: {},
    finishOrder: [],
  }));

  const lrDeck = shuffleArray(buildLordRulerDeck(nextUid), rng);

  const state = {
    schemaVersion: V2_SCHEMA_VERSION,
    gameVersion: V2_GAME_VERSION,
    mode: 'solo',
    seed,
    rngState: seed,
    uidCounter,
    turn: 0,
    round: 0,
    phase: 'player',
    status: 'playing', // 'playing' | 'victory' | 'defeat'
    winnerId: null,
    winRoute: '',
    endReason: '',
    startedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),

    humanPlayerIndex: 0,
    activePlayerIndex: 0,
    targetHolderIndex: null,
    players: [player],
    player, // Direct alias to active player (always players[0] in solo)

    market: {
      deck: marketDeck,
      row: marketRow,
      eliminated: [],
      canBuyEliminatedThisTurn: false,
    },

    missions: selectedMissions,

    lordRuler: {
      hp: 48,
      maxHp: 48,
      difficultyId: track.id,
      dominanceRowIndex: 0,
      dominanceValue: track.rows[0].dom,
      flipped: false,
      deck: lrDeck,
      discard: [],
      adversaries: [],
      lastEdict: null,
      shieldDamageReductionUsed: false,
    },

    pendingChoices: [],
    isResolvingLock: false,
    log: [],
    statsDeltaRecorded: false,
  };

  return state;
}

/**
 * Official Competitive Mode State (1v1 / 1v2 / 1v3, Rulebook pp. 4-5, 14-17)
 */
export function createInitialCompetitiveState({
  humanCharId = 'vin',
  aiCount = 1, // 1 | 2 | 3
  aiDifficulty = 'normal', // 'easy' | 'normal' | 'hard'
  aiCharIds = null, // optional array of specific opponent char IDs
  seed = Date.now(),
} = {}) {
  const clampedAi = Math.max(1, Math.min(3, Number(aiCount) || 1));
  const mode = `duel_1v${clampedAi}`;
  const rng = createRng(seed);
  let uidCounter = 1;
  const nextUid = () => `c_${uidCounter++}`;

  // Pick unique opponent characters from remaining 3
  const remainingPool = shuffleArray(
    CHARACTERS.map(c => c.id).filter(id => id !== humanCharId),
    rng
  );
  const chosenOpponents = [];
  for (let i = 0; i < clampedAi; i++) {
    const requested = Array.isArray(aiCharIds) ? aiCharIds[i] : null;
    if (requested && requested !== humanCharId && !chosenOpponents.includes(requested)) {
      chosenOpponents.push(requested);
    } else {
      const nextChar = remainingPool.find(id => !chosenOpponents.includes(id)) || remainingPool[0];
      chosenOpponents.push(nextChar);
    }
  }

  // Official Setup Catch-up Bonuses (Rulebook p.5 step 6):
  // Seat 0 (1st): 36 HP; Seat 1 (2nd): 38 HP (+2); Seat 2 (3rd): 40 HP (+4); Seat 3 (4th): 40 HP (+4) + 1 Boxing
  const seatDefs = [
    { charId: humanCharId, isHuman: true },
    ...chosenOpponents.map(cid => ({ charId: cid, isHuman: false })),
  ];

  const hpBonuses = [0, 2, 4, 4];
  const boxingBonuses = [0, 0, 0, 1];

  const players = seatDefs.map((sd, idx) => createPlayerObject({
    id: `p${idx}`,
    seatIndex: idx,
    isHuman: sd.isHuman,
    aiDifficulty: sd.isHuman ? null : aiDifficulty,
    characterId: sd.charId,
    startingHp: 36 + (hpBonuses[idx] || 0),
    startingBoxings: boxingBonuses[idx] || 0,
    uidFn: nextUid,
    rng,
  }));

  const marketDeck = shuffleArray(buildMarketDeck(nextUid), rng);
  const marketRow = marketDeck.splice(0, 6);

  const selectedMissions = shuffleArray(MISSIONS, rng).slice(0, 3).map(m => {
    const progressByPlayer = {};
    const completedByPlayer = {};
    const claimedByPlayer = {};
    for (const pl of players) {
      progressByPlayer[pl.id] = 0;
      completedByPlayer[pl.id] = false;
      claimedByPlayer[pl.id] = [];
    }
    return {
      ...m,
      progress: 0, // synced to human player for UI convenience
      completed: false,
      claimedCheckpoints: [],
      progressByPlayer,
      completedByPlayer,
      claimedByPlayer,
      firstClaimedBy: {},
      finishOrder: [],
    };
  });

  // Official Rulebook p.5 step 7: In 3-4 player games, last player starts with the Target Standee
  const targetHolderIndex = players.length >= 3 ? players.length - 1 : null;

  const state = {
    schemaVersion: V2_SCHEMA_VERSION,
    gameVersion: V2_GAME_VERSION,
    mode,
    aiCount: clampedAi,
    aiDifficulty,
    seed,
    rngState: seed,
    uidCounter,
    turn: 0,
    round: 1,
    phase: 'player',
    status: 'playing',
    winnerId: null,
    winRoute: '', // 'missions' | 'elimination' | 'confrontation'
    endReason: '',
    startedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),

    humanPlayerIndex: 0,
    activePlayerIndex: 0,
    targetHolderIndex,
    players,
    player: players[0],

    market: {
      deck: marketDeck,
      row: marketRow,
      eliminated: [],
      canBuyEliminatedThisTurn: false,
    },

    missions: selectedMissions,
    lordRuler: null,

    // Target passing tracking for current turn (3-4 player rulebook p.15)
    targetDamagedThisTurn: false,
    targetAttackerIndex: null,

    // Enemy action replay feed (visual log of last AI turn)
    lastEnemyTurnActions: [],

    pendingChoices: [],
    isResolvingLock: false,
    log: [],
    statsDeltaRecorded: false,
  };

  return state;
}

/**
 * Migrates a V1 solo save cleanly into V2 runtime shape without losing any progress.
 */
export function migrateSavedState(parsed) {
  if (!parsed || typeof parsed !== 'object') return null;
  if (!parsed.mode) parsed.mode = 'solo';

  // Ensure V1 solo save has players[] and multi-player mission maps
  if (parsed.mode === 'solo') {
    if (!parsed.player) return null;
    if (!parsed.player.id) parsed.player.id = 'p0';
    if (parsed.player.isHuman === undefined) parsed.player.isHuman = true;
    if (parsed.player.eliminated === undefined) parsed.player.eliminated = false;
    if (parsed.player.senseReductionThisTurn === undefined) parsed.player.senseReductionThisTurn = 0;
    parsed.players = [parsed.player];
    parsed.humanPlayerIndex = 0;
    parsed.activePlayerIndex = 0;
    parsed.targetHolderIndex = null;
    if (Array.isArray(parsed.missions)) {
      for (const m of parsed.missions) {
        if (!m.progressByPlayer) m.progressByPlayer = { p0: m.progress || 0 };
        if (!m.completedByPlayer) m.completedByPlayer = { p0: !!m.completed };
        if (!m.firstClaimedBy) m.firstClaimedBy = {};
        if (!m.finishOrder) m.finishOrder = m.completed ? ['p0'] : [];
      }
    }
  } else {
    // Re-link state.player alias to state.players[activePlayerIndex] after JSON.parse!
    if (!Array.isArray(parsed.players) || parsed.players.length < 2) return null;
    const idx = Math.max(0, Math.min(parsed.activePlayerIndex || 0, parsed.players.length - 1));
    parsed.activePlayerIndex = idx;
    parsed.player = parsed.players[idx];
  }

  parsed.schemaVersion = V2_SCHEMA_VERSION;
  parsed.isResolvingLock = false;
  return parsed;
}

export function addLog(state, text, category = 'info', meta = null) {
  state.log.unshift({
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    turn: state.turn,
    category,
    text,
    meta, // optional { cardId, actorId } so log cards can be clicked in Inspector!
    ts: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
  });
  if (state.log.length > 320) state.log.length = 320;
}

/* ==================== STORAGE HELPERS (NODE & BROWSER SAFE) ==================== */

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch (_) {}
  return null;
}

export function getSaveKeyForMode(mode = 'solo') {
  return STORAGE_KEYS.SAVE_PREFIX + mode;
}

export function saveGame(state, mode = null) {
  const ls = getStorage();
  if (!ls || !state) return false;
  const targetMode = mode || state.mode || 'solo';
  try {
    state.updatedAt = new Date().toISOString();
    // Ensure state.players[active] stays synced before stringify
    if (state.mode === 'solo' && state.players) state.players[0] = state.player;
    ls.setItem(getSaveKeyForMode(targetMode), JSON.stringify(state));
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
    const raw = ls.getItem(getSaveKeyForMode(mode));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || (parsed.schemaVersion !== 1 && parsed.schemaVersion !== V2_SCHEMA_VERSION)) return null;
    return migrateSavedState(parsed);
  } catch (e) {
    console.warn('loadGame failed:', e);
    return null;
  }
}

export function listAllSaves() {
  const result = [];
  for (const m of SAVE_MODES) {
    const s = loadGame(m);
    if (s && s.status === 'playing') {
      const human = s.players?.[s.humanPlayerIndex || 0] || s.player;
      const ch = getCharacterById(human.characterId);
      result.push({
        mode: m,
        modeLabel: MODE_LABELS[m] || m,
        characterZh: ch.nameZh,
        characterEn: ch.nameEn,
        turn: s.turn,
        hp: human.hp,
        updatedAt: s.updatedAt,
        summary: m === 'solo'
          ? `統御主 ${s.lordRuler?.hp}/48 HP｜${DOMINANCE_TRACKS[s.lordRuler?.difficultyId]?.nameEn || ''}`
          : `${s.aiCount} 名 AI（${{ easy: '簡單', normal: '一般', hard: '困難' }[s.aiDifficulty] || '一般'}）`,
      });
    }
  }
  result.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  return result;
}

export function clearSave(mode = 'solo') {
  const ls = getStorage();
  if (!ls) return;
  ls.removeItem(getSaveKeyForMode(mode));
}

export function hasSave(mode = 'solo') {
  return !!loadGame(mode);
}

export function exportAllSavesJson() {
  const payload = {
    exportedAt: new Date().toISOString(),
    version: V2_GAME_VERSION,
    saves: {},
    stats: loadStats(),
    settings: loadSettings(),
  };
  for (const m of SAVE_MODES) {
    const s = loadGame(m);
    if (s) payload.saves[m] = s;
  }
  return JSON.stringify(payload, null, 2);
}

export function importSavesJson(rawJson) {
  try {
    const data = JSON.parse(rawJson);
    let count = 0;
    if (data.saves && typeof data.saves === 'object') {
      for (const m of SAVE_MODES) {
        if (data.saves[m]) {
          const migrated = migrateSavedState(data.saves[m]);
          if (migrated && saveGame(migrated, m)) count += 1;
        }
      }
    } else if (data.mode && data.player) {
      // Single save file import
      const migrated = migrateSavedState(data);
      if (migrated && saveGame(migrated, migrated.mode)) count += 1;
    }
    return { ok: count > 0, count };
  } catch (e) {
    return { ok: false, count: 0, reason: e.message };
  }
}

/* ==================== STATS & MATCH HISTORY ==================== */

export function loadStats() {
  const ls = getStorage();
  const base = {
    totalGames: 0,
    wins: 0,
    losses: 0,
    bestTurnsWin: null,
    history: [],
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

export function clearStats() {
  const ls = getStorage();
  if (!ls) return;
  ls.removeItem(STORAGE_KEYS.STATS);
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

  const human = state.players?.[state.humanPlayerIndex || 0] || state.player;
  const ch = getCharacterById(human.characterId);
  const startMs = Date.parse(state.startedAt || '');
  const durationSec = Number.isFinite(startMs) ? Math.max(1, Math.round((Date.now() - startMs) / 1000)) : null;

  const isSolo = state.mode === 'solo';
  const track = isSolo ? DOMINANCE_TRACKS[state.lordRuler?.difficultyId] : null;
  const diffLabel = isSolo
    ? (track ? track.nameZh : state.lordRuler?.difficultyId)
    : `${state.aiCount || 1} 名 AI｜${{ easy: '簡單', normal: '一般', hard: '困難' }[state.aiDifficulty] || '一般'}`;

  const winRouteLabel = {
    missions: '三任務全破',
    elimination: '擊敗全部對手',
    confrontation: '最終對決 4 鉵金',
    lord_ruler_hp: '擊倒統御主',
  }[state.winRoute] || (isWin ? '勝利' : '敗北');

  stats.history.unshift({
    date: new Date().toLocaleString('zh-TW', { hour12: false }),
    mode: MODE_LABELS[state.mode] || state.mode,
    modeId: state.mode,
    character: `${ch.nameZh} (${ch.nameEn})`,
    difficulty: diffLabel,
    result: isWin ? '勝利' : '失敗',
    winRoute: winRouteLabel,
    reason: state.endReason,
    turns: state.turn,
    durationSec,
    playerHp: human.hp,
    lordRulerHp: isSolo ? state.lordRuler?.hp : null,
    missionsDone: state.missions.filter(m => (m.completedByPlayer?.[human.id] ?? m.completed)).length,
  });
  if (stats.history.length > 50) stats.history.length = 50;
  try {
    ls.setItem(STORAGE_KEYS.STATS, JSON.stringify(stats));
  } catch (_) {}
}

/* ==================== SETTINGS (WITH V1 -> V2 FONT MIGRATION) ==================== */

export function migrateFontScale(val) {
  if (val === 'sm') return 'standard';
  if (val === 'md') return 'large';
  if (val === 'lg') return 'xlarge';
  if (FONT_SIZE_MAP[val]) return val;
  return DEFAULT_SETTINGS.fontScale;
}

export function loadSettings() {
  const ls = getStorage();
  if (!ls) return { ...DEFAULT_SETTINGS };
  try {
    const raw = ls.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    const merged = { ...DEFAULT_SETTINGS, ...parsed };
    merged.fontScale = migrateFontScale(merged.fontScale);
    if (!['off', 'low', 'medium', 'high'].includes(merged.fxIntensity)) merged.fxIntensity = 'medium';
    return merged;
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

export function resetSettingsToDefault() {
  const def = { ...DEFAULT_SETTINGS };
  saveSettings(def);
  return def;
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
  const human = state.players?.[state.humanPlayerIndex || 0] || state.player;
  const ch = getCharacterById(human.characterId);
  const header = [
    '========================================',
    `Mistborn: The Deckbuilding Game V2 對戰紀錄（${MODE_LABELS[state.mode] || state.mode}）`,
    `玩家角色：${ch.nameZh} (${ch.nameEn})`,
    `回合：${state.turn} | 狀態：${state.status} ${state.endReason ? `(${state.endReason})` : ''}`,
    state.mode === 'solo'
      ? `玩家生命：${human.hp}/${human.maxHp} | 統御主生命：${state.lordRuler.hp}/${state.lordRuler.maxHp} | 統御值 X=${state.lordRuler.dominanceValue}`
      : `玩家生命：${state.players.map(pl => `${pl.nameZh} ${pl.hp}HP`).join(' / ')}`,
    '========================================',
  ];
  const lines = [...state.log].reverse().map(e => `[T${e.turn} ${e.ts}] ${e.text}`);
  return [...header, ...lines].join('\n');
}
