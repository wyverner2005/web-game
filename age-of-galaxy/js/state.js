let cloudStorage=null;
export function setCloudStorage(storage){cloudStorage=storage;}
function gameStorage(){return cloudStorage?.active?cloudStorage:localStorage;}
import {
  SEAT_COLORS,
  FACTIONS,
  SYSTEM_TEMPLATES,
  TRADE_CONTRACTS,
  ANOMALY_POOL,
} from './data.js?v=v3-2';

export const SAVE_KEY = 'age_of_galaxy_official_save_v2';
export const PREFS_KEY = 'astral_frontier_prefs_v1';
export const TOTAL_ROUNDS = 5;

export function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function defaultSetupConfig() {
  return {
    seatCount: 2,
    seats: [
      { name: '指揮官一號', type: 'human', difficulty: 'standard' },
      { name: '星環 AI-2', type: 'ai', difficulty: 'expert' },
      { name: '星環 AI-3', type: 'ai', difficulty: 'expert' },
      { name: '星環 AI-4', type: 'ai', difficulty: 'expert' },
    ],
  };
}

export function createMatchState(setupConfig) {
  const count = Math.max(2, Math.min(4, Number(setupConfig.seatCount) || 2));
  const seats = setupConfig.seats.slice(0, count);

  // Ensure at least 1 human seat
  if (!seats.some(s => s.type === 'human')) {
    seats[0] = { ...seats[0], type: 'human' };
  }

  // Deal 7 unique factions per player from the 45-faction deck, keep remaining deck for mulligan
  const fullDeck = shuffle(FACTIONS).map(f => f.id);
  const dealtHands = [];
  for (let i = 0; i < count; i++) {
    dealtHands.push(fullDeck.splice(0, 7));
  }
  const factionDeck = fullDeck;

  // Pick 5 star systems (first 2 revealed, last 3 hidden)
  const chosenSystems = shuffle(SYSTEM_TEMPLATES).slice(0, 5);
  const anomDeck = shuffle([...ANOMALY_POOL, ...ANOMALY_POOL]);
  let anomCursor = 0;

  const randomPlanetPool = shuffle(['verdant', 'oceanic', 'arctic', 'desert', 'volcanic']);
  let randPlCursor = 0;

  const systems = chosenSystems.map((tpl, idx) => {
    const activeAnomSpots = (tpl.anomalySpots || []).filter(sp => count >= (sp.minPlayers || 1));
    const anomalies = activeAnomSpots.map((sp, a) => {
      const pick = anomDeck[anomCursor % anomDeck.length];
      anomCursor++;
      return {
        id: `${tpl.id}_an_${a}`,
        x: sp.x,
        y: sp.y,
        claimedBy: null,
        revealedName: null,
        revealedLabel: null,
        _hidden: { name: pick.name, reward: { ...pick.reward }, label: pick.label },
      };
    });
    const activePlanets = tpl.planets
      .filter(pl => count >= (pl.minPlayers || 1))
      .map((pl, pIdx) => {
        const actualType = pl.type === 'random'
          ? randomPlanetPool[randPlCursor++ % randomPlanetPool.length]
          : pl.type;
        return {
          id: `${tpl.id}_pl_${pIdx}`,
          type: actualType,
          x: pl.x,
          y: pl.y,
          isRandomToken: pl.type === 'random',
          reward: { ...pl.reward },
          label: pl.label,
          owner: null,
          level: 0,
        };
      });
    return {
      index: idx,
      id: tpl.id,
      code: tpl.code,
      name: tpl.name,
      nebula: tpl.nebula,
      revealed: idx < 2,
      planets: activePlanets,
      anomalies,
    };
  });

  // Pick 3 active trade contracts with capacity slots for Golden Age
  const activeContracts = shuffle(TRADE_CONTRACTS).slice(0, 3).map(c => c.id);
  const baseCap = count === 2 ? 3 : count === 3 ? 4 : 5;
  const tradeSlots = activeContracts.map((id, idx) => ({
    id,
    slotIndex: idx,
    capacity: baseCap,
    cubes: [],
    isInfinite: false,
  }));

  // Galactic Congress (Image 2: 5 seats -> 4+(+4), +4, +3, +3, 3+(+3) Prestige)
  const congressSlots = [
    { index: 0, reward: 4, minPlayers: 4, owner: null },
    { index: 1, reward: 4, minPlayers: 1, owner: null },
    { index: 2, reward: 3, minPlayers: 1, owner: null },
    { index: 3, reward: 3, minPlayers: 1, owner: null },
    { index: 4, reward: 3, minPlayers: 3, owner: null },
  ];

  const players = seats.map((s, idx) => {
    const color = SEAT_COLORS[idx];
    const uniqueHand = dealtHands[idx] || [];
    return {
      seat: idx,
      name: (s.name || '').trim() || (s.type === 'human' ? `指揮官 ${idx + 1}` : `星環 AI-${idx + 1}`),
      isAI: s.type === 'ai',
      difficulty: s.difficulty || 'standard',
      colorId: color.id,
      colorHex: color.hex,
      colorSoft: color.soft,
      colorBorder: color.border,
      // Resources
      credits: 0,
      industry: 3,
      research: 0,
      influence: 0,
      fleet: 0,
      power: 0,
      basePower: 0,
      prestige: 0,
      prestigeStamp:count-idx,
      relics: 0,
      ap: 0,
      bonusApNextRound: 0,
      // Cards & Techs
      hand: uniqueHand,
      alliance: [], // up to 3 faction ids
      customIdeology: null, // once-per-game designated scoring ideology
      techs: [],    // tech ids
      // Stats for scoring & tracking
      exploredCount: 0,
      freeCardUsedThisTurn: false,
      mulliganDone: false,
      draftDone: false,
    };
  });

  const humanCount = players.filter(p => !p.isAI).length;
  const firstHumanHandoff = humanCount > 1 && !players[0].isAI ? 0 : null;

  return {
    version: 1,
    rulesRevision: 2,
    matchId: `af_${Date.now().toString(36)}`,
    round: 1,
    totalRounds: TOTAL_ROUNDS,
    phase: 'draft', // 'draft' | 'action' | 'finished'
    fleetPos: 0,    // 0-based index of Galactic Fleet (starts on 1st system; 2nd revealed system requires Warp Drive!)
    turnOrder: players.map(p => p.seat),
    activeTurnPos: 0, // index into turnOrder
    activePlayerIdx: 0,
    pendingHandoffPlayerIdx: firstHumanHandoff,
    lastHumanViewerIdx: players.findIndex(p => !p.isAI),
    activeContracts,
    tradeSlots,
    congressSlots,
    factionDeck,
    discardPile: [],
    pendingTransferCubes: { manufacture: [], retrieve: [], supply: [] },
    systems,
    players,
    log: [
      {
        id: 1,
        round: 0,
        actor: '系統',
        colorHex: '#f5c563',
        text: `開局完成（${count} 人對局，${humanCount} 位真人、${count - humanCount} 位 AI）。進入「開局重調與選首席」階段：每人抽 7 張，可棄最多 3 張補滿 7 張，再選 1 張首席陣營。`,
      },
    ],
    nextLogId: 2,
    winnerSummary: null,
  };
}

export function saveState(state) {
  try {
    gameStorage().setItem(SAVE_KEY, JSON.stringify(state));
  } catch (_) {
    // Ignore storage quota / sandbox restrictions
  }
}

// Cloud and local resume must accept the same checkpoint formats.
export function validateCheckpoint(raw) {
  try {
    const p = JSON.parse(raw);
    if (!p || p.version !== 1 || !Array.isArray(p.players) || !Array.isArray(p.systems) || !Array.isArray(p.activeContracts)) return false;
    if (p.soloScenario) {
      const scenarios = ['jamaireh_great', 'new_home', 'interstellar_merchant', 'menace_swarm', 'the_learner'];
      return p.players.length === 1 && scenarios.includes(p.soloScenario.id);
    }
    const contracts = new Set(TRADE_CONTRACTS.map(c => c.id));
    return p.players.length >= 2 && p.players.length <= 4 && p.activeContracts.every(id => contracts.has(id));
  } catch (_) {
    return false;
  }
}

export function loadState() {
  try {
    const raw = gameStorage().getItem(SAVE_KEY);
    if (!raw) return null;
    return validateCheckpoint(raw) ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

export function clearSavedState() {
  try {
    gameStorage().removeItem(SAVE_KEY);
  } catch (_) {
    // Ignore
  }
}

export function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { layout: 'auto', fontScale: 'md', sound: true, fastAI: false };
    return { layout: 'auto', fontScale: 'md', sound: true, fastAI: false, ...JSON.parse(raw) };
  } catch (_) {
    return { layout: 'auto', fontScale: 'md', sound: true, fastAI: false };
  }
}

export function savePrefs(prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch (_) {
    // Ignore
  }
}

export const HISTORY_KEY = 'astral_frontier_history_v1';

export function loadMatchHistory() {
  try {
    const raw = gameStorage().getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

export function recordMatchHistory(state) {
  if (!state || state.phase !== 'finished' || !state.winnerSummary) return;
  try {
    const list = loadMatchHistory();
    if (list.some(item => item.matchId === state.matchId)) return;
    const humanCount = state.players.filter(p => !p.isAI).length;
    const aiCount = state.players.length - humanCount;
    const champ = state.winnerSummary[0];
    const entry = {
      matchId: state.matchId,
      finishedAt: new Date().toLocaleString('zh-TW', { hour12: false }),
      modeLabel: `${humanCount} 真人` + (aiCount > 0 ? `＋${aiCount} AI` : '同機'),
      seatCount: state.players.length,
      winnerName: champ.name,
      winnerIsAI: champ.isAI,
      winnerScore: champ.total,
      standings: state.winnerSummary.map(r => ({
        rank: r.rank,
        name: r.name,
        isAI: r.isAI,
        difficulty: r.difficulty,
        total: r.total,
        prestigePts: r.prestigePts,
        colorHex: r.colorHex,
      })),
    };
    list.unshift(entry);
    if (list.length > 30) list.length = 30;
    gameStorage().setItem(HISTORY_KEY, JSON.stringify(list));
  } catch (_) {
    // Ignore storage errors
  }
}

export function clearMatchHistory() {
  try {
    gameStorage().removeItem(HISTORY_KEY);
  } catch (_) {}
}
