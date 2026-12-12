// Citadels Duel Official Rules Engine (Pure State Machine)
// 100% aligned with Z-Man Games / BGA Citadels Duel 2-player standalone rules.

import {
  APP_VERSION,
  SCHEMA_VERSION,
  MAX_SUPPLY_GOLD,
  MAX_COUNCIL_SEATS,
  GRID_LIMIT,
  CHARACTERS,
  STARTING_DISTRICTS,
  BASIC_DISTRICTS,
  UNIQUE_DISTRICTS,
  DISTRICT_BY_ID,
  CHAR_BY_ID
} from './data.js';

export function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}


export function createSeededRng(seed = 1) {
  let s = (Number(seed) >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function nextStateRng(state, rng) {
  if (typeof rng === 'function') return rng;
  if (state && typeof state._rngSeed === 'number') {
    return () => {
      state._rngSeed = (Math.imul(state._rngSeed >>> 0, 1664525) + 1013904223) >>> 0;
      return state._rngSeed / 4294967296;
    };
  }
  return Math.random;
}

function shuffle(arr, rng = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function coordKey(x, y) {
  return `${x},${y}`;
}

export function getTileAt(state, x, y) {
  return state.city.find(t => t.x === x && t.y === y) || null;
}

export function getOrthogonalNeighbors(state, x, y) {
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const res = [];
  for (const [dx, dy] of dirs) {
    const t = getTileAt(state, x + dx, y + dy);
    if (t) res.push(t);
  }
  return res;
}

export function getCityBounds(city) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const t of city) {
    if (t.x < minX) minX = t.x;
    if (t.x > maxX) maxX = t.x;
    if (t.y < minY) minY = t.y;
    if (t.y > maxY) maxY = t.y;
  }
  return {
    minX, maxX, minY, maxY,
    width: city.length ? maxX - minX + 1 : 0,
    height: city.length ? maxY - minY + 1 : 0
  };
}

// Dynamic 4x4 grid legal placement positions (must be orthogonally adjacent and keep bounding box <= 4x4)
export function getLegalBuildCoords(state) {
  if (state.city.length >= GRID_LIMIT * GRID_LIMIT) return [];
  const occupied = new Set(state.city.map(t => coordKey(t.x, t.y)));
  const bounds = getCityBounds(state.city);
  const candidates = new Map();
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  for (const t of state.city) {
    for (const [dx, dy] of dirs) {
      const nx = t.x + dx;
      const ny = t.y + dy;
      const key = coordKey(nx, ny);
      if (occupied.has(key) || candidates.has(key)) continue;
      const newMinX = Math.min(bounds.minX, nx);
      const newMaxX = Math.max(bounds.maxX, nx);
      const newMinY = Math.min(bounds.minY, ny);
      const newMaxY = Math.max(bounds.maxY, ny);
      if (newMaxX - newMinX + 1 <= GRID_LIMIT && newMaxY - newMinY + 1 <= GRID_LIMIT) {
        candidates.set(key, { x: nx, y: ny });
      }
    }
  }
  return Array.from(candidates.values()).sort((a, b) => a.y - b.y || a.x - b.x);
}

// Protection check: King's Guard protects its tile + orthogonal neighbors; Ivory Tower is always protected.
export function isTileProtected(state, tile) {
  if (!tile) return true;
  if (tile.id === 'ivory_tower') return true;
  if (!state.guardPos) return false;
  const dx = Math.abs(tile.x - state.guardPos.x);
  const dy = Math.abs(tile.y - state.guardPos.y);
  return (dx + dy) <= 1;
}

export function getTileValue(tile) {
  const def = DISTRICT_BY_ID[tile.id];
  return (def ? def.cost : 0) + (tile.gold || 0);
}

export function playerControlsDistrict(state, pIdx, districtId) {
  return state.city.some(t => t.owner === pIdx && t.id === districtId);
}

// Count districts of a given color owned by pIdx, optionally counting School of Magic as that color
export function countOwnedColor(state, pIdx, colorType, includeSchoolOfMagic = true) {
  let count = 0;
  for (const t of state.city) {
    if (t.owner !== pIdx) continue;
    const def = DISTRICT_BY_ID[t.id];
    if (def.type === colorType) count++;
    else if (includeSchoolOfMagic && t.id === 'school_of_magic') count++;
  }
  return count;
}

// Count distinct colors owned by pIdx for Queen (9), optimally applying School of Magic
export function countOwnedDistinctColors(state, pIdx) {
  const colors = new Set();
  let hasSchool = false;
  for (const t of state.city) {
    if (t.owner !== pIdx) continue;
    const def = DISTRICT_BY_ID[t.id];
    if (t.id === 'school_of_magic') hasSchool = true;
    else colors.add(def.type);
  }
  // School of Magic is a unique district itself, OR can act as any missing color to maximize distinct count (up to 5)
  if (hasSchool) {
    if (colors.size < 5) colors.add('__school_wildcard__');
  }
  return Math.min(5, colors.size);
}

// Compute effective build cost for a district at (x, y) with optional discount
export function getEffectiveBuildCost(state, pIdx, districtId, x, y, discount = 0) {
  const def = DISTRICT_BY_ID[districtId];
  if (!def) return 999;
  // Statue unique rule: Costs 0 if built orthogonally adjacent to an owned 4-cost district
  if (districtId === 'statue' && x !== null && y !== null) {
    const neighbors = getOrthogonalNeighbors(state, x, y);
    const hasOwned4 = neighbors.some(n => n.owner === pIdx && DISTRICT_BY_ID[n.id].cost === 4);
    if (hasOwned4) return 0;
  }
  return Math.max(0, def.cost - discount);
}

// Check if a district can be built by pIdx at ANY legal coordinate given a discount
export function getLegalCoordsForDistrict(state, pIdx, districtId, discount = 0) {
  const gold = state.players[pIdx].gold;
  const coords = getLegalBuildCoords(state);
  return coords.filter(c => getEffectiveBuildCost(state, pIdx, districtId, c.x, c.y, discount) <= gold);
}

// Get available build options (top of 4 basic stacks + player's private unique stand)
export function getAvailableBuildSources(state, pIdx) {
  const sources = [];
  state.districtRow.forEach((stack, stackIdx) => {
    if (stack.length > 0) {
      sources.push({ source: 'row', stackIdx, districtId: stack[stack.length - 1] });
    }
  });
  state.players[pIdx].uniqueStand.forEach((districtId, standIdx) => {
    sources.push({ source: 'unique', standIdx, districtId });
  });
  return sources;
}

export function getAffordableBuildOptions(state, pIdx, discount = 0) {
  const sources = getAvailableBuildSources(state, pIdx);
  const options = [];
  for (const s of sources) {
    const coords = getLegalCoordsForDistrict(state, pIdx, s.districtId, discount);
    if (coords.length > 0) {
      options.push({ ...s, coords });
    }
  }
  return options;
}

// Supply gold helpers (strictly respects 25-coin finite pool)
function takeFromSupply(state, amount) {
  const actual = Math.min(state.supplyGold, Math.max(0, amount));
  state.supplyGold -= actual;
  return actual;
}

function returnToSupply(state, amount) {
  const actual = Math.max(0, amount);
  state.supplyGold = Math.min(MAX_SUPPLY_GOLD, state.supplyGold + actual);
}

// Council seats helper: seats[0] + seats[1] === 9 always. Gaining N seats flips opponent seats to pIdx.
export function adjustCouncilSeats(state, pIdx, delta) {
  const opp = 1 - pIdx;
  if (delta > 0) {
    const gain = Math.min(delta, state.players[opp].councilSeats);
    state.players[pIdx].councilSeats += gain;
    state.players[opp].councilSeats -= gain;
    return gain;
  } else if (delta < 0) {
    const loss = Math.min(-delta, state.players[pIdx].councilSeats);
    state.players[pIdx].councilSeats -= loss;
    state.players[opp].councilSeats += loss;
    return -loss;
  }
  return 0;
}

export function addLog(state, text, type = 'info') {
  state.log.push({
    id: state.log.length + 1,
    round: state.round,
    phase: state.phase,
    type,
    text
  });
  if (state.log.length > 200) state.log.shift();
}

export function calculateScores(state) {
  const breakdown = [0, 1].map(pIdx => {
    let districtPoints = 0;
    let goldOnDistricts = 0;
    let districtCount = 0;
    for (const t of state.city) {
      if (t.owner === pIdx) {
        districtPoints += DISTRICT_BY_ID[t.id].cost;
        goldOnDistricts += t.gold || 0;
        districtCount++;
      }
    }
    const councilPoints = Math.floor(state.players[pIdx].councilSeats / 2);
    const total = districtPoints + goldOnDistricts + councilPoints;
    return {
      pIdx,
      name: state.players[pIdx].name,
      districtCount,
      districtPoints,
      goldOnDistricts,
      councilSeats: state.players[pIdx].councilSeats,
      councilPoints,
      supplyGold: state.players[pIdx].gold,
      total
    };
  });

  let winner = null;
  let tieReason = '總分勝出';
  if (breakdown[0].total !== breakdown[1].total) {
    winner = breakdown[0].total > breakdown[1].total ? 0 : 1;
  } else if (breakdown[0].supplyGold !== breakdown[1].supplyGold) {
    winner = breakdown[0].supplyGold > breakdown[1].supplyGold ? 0 : 1;
    tieReason = '同分，以個人金幣較多者勝出';
  } else if (breakdown[0].councilSeats !== breakdown[1].councilSeats) {
    winner = breakdown[0].councilSeats > breakdown[1].councilSeats ? 0 : 1;
    tieReason = '同分且金幣相同，以議會席位較多者勝出';
  }
  return { breakdown, winner, tieReason };
}

// Create a brand new Citadels Duel game
export function createGame({
  mode = 'ai', // 'ai' | 'local' | 'online'
  difficulty = 'normal',
  playerNames = ['玩家（白）', 'AI 領主（黑）'],
  rng = null,
  seed = null
} = {}) {
  let _rngSeed = seed !== null && seed !== undefined ? ((Number(seed) >>> 0) || 1) : null;
  const effRng = typeof rng === "function" ? rng : (_rngSeed !== null ? (() => { _rngSeed = (Math.imul(_rngSeed, 1664525) + 1013904223) >>> 0; return _rngSeed / 4294967296; }) : Math.random);
  rng = effRng;
  const startingPool = shuffle(STARTING_DISTRICTS.map(d => d.id), rng);
  const start0 = startingPool[0];
  const start1 = startingPool[1];

  const basicPool = shuffle(BASIC_DISTRICTS.map(d => d.id), rng);
  const districtRow = [
    basicPool.slice(0, 4),
    basicPool.slice(4, 8),
    basicPool.slice(8, 12),
    basicPool.slice(12, 16)
  ];

  const uniquePool = shuffle(UNIQUE_DISTRICTS.map(d => d.id), rng);
  const uniqueDraft0 = uniquePool.slice(0, 3);
  const uniqueDraft1 = uniquePool.slice(3, 6);

  // Flip 9th council token: majority gets 5 seats + 2 gold; minority gets 4 seats + 4 gold
  const majorityPlayer = rng() < 0.5 ? 0 : 1;
  const seats0 = majorityPlayer === 0 ? 5 : 4;
  const seats1 = majorityPlayer === 1 ? 5 : 4;
  const gold0 = majorityPlayer === 0 ? 2 : 4;
  const gold1 = majorityPlayer === 1 ? 2 : 4;

  const state = {
    appVersion: APP_VERSION,
    _rngSeed,
    schemaVersion: SCHEMA_VERSION,
    gameId: `cd_${Date.now()}_${Math.floor(rng() * 1e6)}`,
    mode,
    difficulty,
    round: 1,
    phase: 'setup_unique', // 'setup_unique' | 'draft_keep2' | 'draft_discard1' | 'resolve' | 'expansion' | 'gameover'
    subPhase: null,
    activePlayer: 0,
    supplyGold: MAX_SUPPLY_GOLD - gold0 - gold1, // 25 - 6 = 19
    guardPos: null, // Starts on Council Board center
    city: [
      { id: start0, owner: 0, x: 0, y: 0, gold: 0, builtRound: 0 },
      { id: start1, owner: 1, x: 1, y: 0, gold: 0, builtRound: 0 }
    ],
    districtRow,
    players: [
      {
        idx: 0,
        color: 'white',
        name: playerNames[0],
        gold: gold0,
        councilSeats: seats0,
        uniqueDraftOptions: uniqueDraft0,
        uniqueStand: [],
        draftHand: [],
        keptFromStep1: [],
        passedOut: [],
        activeChars: [], // 3 secret characters for the round
        revealedChars: [],
        assassinatedChars: []
      },
      {
        idx: 1,
        color: 'black',
        name: playerNames[1],
        gold: gold1,
        councilSeats: seats1,
        uniqueDraftOptions: uniqueDraft1,
        uniqueStand: [],
        draftHand: [],
        keptFromStep1: [],
        passedOut: [],
        activeChars: [],
        revealedChars: [],
        assassinatedChars: []
      }
    ],
    draft: {
      removedChar: null, // 9th card discarded unseen
      step1Done: [false, false],
      step2Done: [false, false],
      setupUniqueDone: [false, false]
    },
    resolve: {
      currentCharId: 0, // 1..9
      assassinatedCharId: null,
      stealRemaining: 0,
      architectBuiltCount: 0,
      architectDiscountUsed: false,
      kingGuardMoved: false,
      merchantTargets: [],
      pendingUniqueQueue: [], // e.g. [{ type: 'armory', x, y }, { type: 'thieves_den' }, { type: 'wishing_well' }]
      resumeAction: null // Where to return after a unique build trigger resolves
    },
    expansion: {
      majorityPlayer: null,
      minorityPlayer: null,
      step: null // 'majority_build' | 'minority_choice'
    },
    lastAnim: null,
    winnerInfo: null,
    log: []
  };

  addLog(
    state,
    `開局設置完成：${state.players[majorityPlayer].name} 擲得第 9 席議會（5 席、2 金），${state.players[1 - majorityPlayer].name} 獲得 4 席、4 金。請秘密選擇 2 座特殊街區置於立架。`,
    'system'
  );
  return state;
}

// Step 0: Choose 2 of 3 unique districts to keep on private stand
export function chooseSetupUniques(state, pIdx, keepIds, rng = null) {
  if (state.phase !== 'setup_unique') throw new Error('目前非開局特殊街區選擇階段');
  if (state.draft.setupUniqueDone[pIdx]) throw new Error('此玩家已完成特殊街區選擇');
  const opts = state.players[pIdx].uniqueDraftOptions;
  if (!Array.isArray(keepIds) || keepIds.length !== 2) throw new Error('必須選擇剛好 2 張特殊街區');
  if (keepIds[0] === keepIds[1] || !keepIds.every(id => opts.includes(id))) {
    throw new Error('所選特殊街區不在候選清單中');
  }

  state.players[pIdx].uniqueStand = keepIds.slice();
  state.players[pIdx].uniqueDraftOptions = [];
  state.draft.setupUniqueDone[pIdx] = true;
  addLog(state, `${state.players[pIdx].name} 已秘密選定 2 座特殊街區置於立架。`, 'setup');

  if (state.draft.setupUniqueDone[0] && state.draft.setupUniqueDone[1]) {
    startDraftPhase(state, nextStateRng(state, rng));
  } else {
    state.activePlayer = 1 - pIdx;
  }
  return state;
}

export function startDraftPhase(state, rng = Math.random) {
  const deck = shuffle(CHARACTERS.map(c => c.id), rng);
  state.phase = 'draft_keep2';
  state.subPhase = null;
  state.draft.removedChar = deck[8];
  state.draft.step1Done = [false, false];
  state.draft.step2Done = [false, false];

  state.players[0].draftHand = deck.slice(0, 4).sort((a, b) => a - b);
  state.players[1].draftHand = deck.slice(4, 8).sort((a, b) => a - b);
  for (const p of state.players) {
    p.keptFromStep1 = [];
    p.passedOut = [];
    p.activeChars = [];
    p.revealedChars = [];
    p.assassinatedChars = [];
  }
  state.resolve = {
    currentCharId: 0,
    assassinatedCharId: null,
    stealRemaining: 0,
    architectBuiltCount: 0,
    architectDiscountUsed: false,
    kingGuardMoved: false,
    merchantTargets: [],
    pendingUniqueQueue: [],
    resumeAction: null
  };
  state.activePlayer = 0;
  addLog(state, `═══ 第 ${state.round} 回合・輪抽階段開始（1 張角色牌已面朝下移除）═══`, 'phase');
  return state;
}

// Draft Step 1: Keep 2 characters, pass 2 to opponent
export function submitDraftKeep2(state, pIdx, keepIds) {
  if (state.phase !== 'draft_keep2') throw new Error('目前非輪抽第 1 步');
  if (state.draft.step1Done[pIdx]) throw new Error('此玩家已完成輪抽第 1 步');
  const hand = state.players[pIdx].draftHand;
  if (!Array.isArray(keepIds) || keepIds.length !== 2 || keepIds[0] === keepIds[1]) {
    throw new Error('必須選擇剛好 2 張角色保留');
  }
  if (!keepIds.every(id => hand.includes(id))) {
    throw new Error('所選角色不在手牌中');
  }

  const passed = hand.filter(id => !keepIds.includes(id));
  state.players[pIdx].keptFromStep1 = keepIds.slice().sort((a, b) => a - b);
  state.players[pIdx].passedOut = passed.sort((a, b) => a - b);
  state.draft.step1Done[pIdx] = true;

  if (state.draft.step1Done[0] && state.draft.step1Done[1]) {
    // Exchange passed cards simultaneously
    state.players[0].draftHand = [...state.players[0].keptFromStep1, ...state.players[1].passedOut].sort((a, b) => a - b);
    state.players[1].draftHand = [...state.players[1].keptFromStep1, ...state.players[0].passedOut].sort((a, b) => a - b);
    state.phase = 'draft_discard1';
    state.activePlayer = 0;
    addLog(state, '雙方已完成交換 2 張角色卡，請各自面朝下棄置 1 張，保留 3 張進入結算。', 'draft');
  } else {
    state.activePlayer = 1 - pIdx;
  }
  return state;
}

// Draft Step 2: Discard 1 face-down, keep 3 active characters
export function submitDraftDiscard1(state, pIdx, discardId) {
  if (state.phase !== 'draft_discard1') throw new Error('目前非輪抽第 2 步');
  if (state.draft.step2Done[pIdx]) throw new Error('此玩家已完成棄牌');
  const hand = state.players[pIdx].draftHand;
  if (!hand.includes(discardId)) throw new Error('所選棄牌不在手牌中');

  state.players[pIdx].activeChars = hand.filter(id => id !== discardId).sort((a, b) => a - b);
  state.players[pIdx].draftHand = [];
  state.draft.step2Done[pIdx] = true;

  if (state.draft.step2Done[0] && state.draft.step2Done[1]) {
    state.phase = 'resolve';
    state.resolve.currentCharId = 0;
    addLog(state, '輪抽完成！依角色編號 1 至 9 順序揭露並結算能力。', 'phase');
    advanceToNextCharacter(state);
  } else {
    state.activePlayer = 1 - pIdx;
  }
  return state;
}

// Advance character resolution from 1 to 9
export function advanceToNextCharacter(state) {
  if (state.phase === 'gameover') return state;

  while (state.resolve.currentCharId < 9) {
    state.resolve.currentCharId += 1;
    const cid = state.resolve.currentCharId;

    const ownerIdx = state.players.findIndex(p => p.activeChars.includes(cid));
    if (ownerIdx === -1) continue; // Nobody holds this character

    // Check if assassinated
    if (state.resolve.assassinatedCharId === cid) {
      if (!state.players[ownerIdx].assassinatedChars.includes(cid)) {
        state.players[ownerIdx].assassinatedChars.push(cid);
      }
      addLog(state, `${cid} 號【${CHAR_BY_ID[cid].zh}】遭刺客暗殺，本回合跳過！`, 'combat');
      continue;
    }

    // Reveal character
    state.activePlayer = ownerIdx;
    if (!state.players[ownerIdx].revealedChars.includes(cid)) {
      state.players[ownerIdx].revealedChars.push(cid);
    }
    state.lastAnim = { type: 'reveal', charId: cid, player: ownerIdx, ts: Date.now() };
    addLog(state, `${state.players[ownerIdx].name} 揭露 ${cid} 號【${CHAR_BY_ID[cid].zh}】！`, 'reveal');

    // Initialize character subPhase & automatic first effects
    return initCharacterTurn(state, ownerIdx, cid);
  }

  // All 9 characters resolved -> Expansion Phase
  return startExpansionPhase(state);
}

function initCharacterTurn(state, pIdx, cid) {
  const opp = 1 - pIdx;
  if (cid === 1) {
    state.subPhase = 'assassin_target';
    return state;
  }
  if (cid === 2) {
    state.subPhase = 'thief_target';
    return state;
  }
  if (cid === 3) {
    // King: Gain 1 + Noble count council seats, then move Guard & optionally place 1 gold
    const nobleCount = countOwnedColor(state, pIdx, 'noble', true);
    const gained = adjustCouncilSeats(state, pIdx, 1 + nobleCount);
    addLog(state, `國王發動：獲得 ${1 + nobleCount} 席議會（實際翻轉 ${gained} 席，貴族街區 ${nobleCount} 座）。`, 'council');
    state.resolve.kingGuardMoved = false;
    state.subPhase = 'king_guard';
    return state;
  }
  if (cid === 4) {
    // Abbot: If strictly less gold than opponent, opponent gives 1 gold; then build 1 with Religious discount
    if (state.players[pIdx].gold < state.players[opp].gold && state.players[opp].gold > 0) {
      state.players[opp].gold -= 1;
      state.players[pIdx].gold += 1;
      state.lastAnim = { type: 'coin', player: pIdx, amount: 1, ts: Date.now() };
      addLog(state, `住持發動：${state.players[pIdx].name} 金幣少於對手，從對手處獲得 1 枚金幣。`, 'gold');
    }
    state.subPhase = 'abbot_build';
    return state;
  }
  if (cid === 5) {
    // Merchant: Gain 3 gold from supply, then place 1 gold on up to 2 owned Commercial districts
    const got = takeFromSupply(state, 3);
    state.players[pIdx].gold += got;
    state.lastAnim = { type: 'coin', player: pIdx, amount: got, ts: Date.now() };
    addLog(state, `商人發動：從公庫獲得 ${got} 枚金幣。`, 'gold');
    const comTiles = getMerchantEligibleTiles(state, pIdx);
    if (comTiles.length === 0 || state.supplyGold <= 0) {
      return advanceToNextCharacter(state);
    }
    state.resolve.merchantTargets = [];
    state.subPhase = 'merchant_place';
    return state;
  }
  if (cid === 6) {
    state.resolve.architectBuiltCount = 0;
    state.resolve.architectDiscountUsed = false;
    state.subPhase = 'architect_build';
    return state;
  }
  if (cid === 7) {
    state.subPhase = 'diplomat_action';
    return state;
  }
  if (cid === 8) {
    state.subPhase = 'warlord_action';
    return state;
  }
  if (cid === 9) {
    // Queen: Gain 1 council seat per distinct district color owned (max 5)
    const distinct = countOwnedDistinctColors(state, pIdx);
    const gained = adjustCouncilSeats(state, pIdx, distinct);
    addLog(state, `皇后發動：控制 ${distinct} 種不同顏色街區，獲得 ${distinct} 席議會（實際翻轉 ${gained} 席）。`, 'council');
    return advanceToNextCharacter(state);
  }
  return state;
}

export function getMerchantEligibleTiles(state, pIdx) {
  return state.city.filter(t => {
    if (t.owner !== pIdx) return false;
    const def = DISTRICT_BY_ID[t.id];
    return def.type === 'commercial' || t.id === 'school_of_magic';
  });
}

// Get unprotected enemy districts for Diplomat (7) or Warlord (8)
export function getCapturableDistricts(state, pIdx, mode) {
  const opp = 1 - pIdx;
  const milDiscount = mode === 'warlord' ? countOwnedColor(state, pIdx, 'military', true) : 0;
  const results = [];
  for (const t of state.city) {
    if (t.owner !== opp) continue;
    if (isTileProtected(state, t)) continue;
    const val = getTileValue(t);
    if (mode === 'diplomat') {
      if (state.players[pIdx].councilSeats >= val) {
        results.push({ tile: t, cost: val, currency: 'seats' });
      }
    } else if (mode === 'warlord') {
      const goldCost = Math.max(0, val - milDiscount);
      if (state.players[pIdx].gold >= goldCost) {
        results.push({ tile: t, cost: goldCost, currency: 'gold' });
      }
    }
  }
  return results;
}

// Get unprotected tiles that have >= 1 gold on them (for Thief or Thieves' Den)
export function getStealableGoldTiles(state) {
  return state.city.filter(t => (t.gold || 0) > 0 && !isTileProtected(state, t));
}

// Core Build Execution (shared by Abbot, Architect, Wishing Well, Expansion)
export function executeBuild(state, pIdx, { source, stackIdx, standIdx, districtId, x, y, discount = 0 }) {
  const legal = getLegalBuildCoords(state);
  if (!legal.some(c => c.x === x && c.y === y)) {
    throw new Error('不合法的建造座標（必須正交相鄰既有街區且在 4×4 範圍內）');
  }

  let actualId = districtId;
  if (source === 'row') {
    const stack = state.districtRow[stackIdx];
    if (!stack || stack.length === 0) throw new Error('該建築疊已空');
    actualId = stack[stack.length - 1];
  } else if (source === 'unique') {
    const stand = state.players[pIdx].uniqueStand;
    const idx = standIdx !== undefined ? standIdx : stand.indexOf(districtId);
    if (idx < 0 || !stand[idx]) throw new Error('立架中無此特殊街區');
    actualId = stand[idx];
  } else {
    throw new Error('無效的建築來源');
  }

  const cost = getEffectiveBuildCost(state, pIdx, actualId, x, y, discount);
  if (state.players[pIdx].gold < cost) throw new Error(`金幣不足（需要 ${cost} 金，目前 ${state.players[pIdx].gold} 金）`);

  // Pay gold back to supply
  state.players[pIdx].gold -= cost;
  returnToSupply(state, cost);

  // Remove from source
  if (source === 'row') {
    state.districtRow[stackIdx].pop();
  } else {
    const idx = state.players[pIdx].uniqueStand.indexOf(actualId);
    state.players[pIdx].uniqueStand.splice(idx, 1);
  }

  const def = DISTRICT_BY_ID[actualId];
  // Build Bonus: +1 gold on tile per orthogonally adjacent district of matching color (regardless of owner).
  // Library passive: +2 gold per matching adjacent district instead of +1!
  const neighbors = getOrthogonalNeighbors(state, x, y);
  const matchingNeighbors = neighbors.filter(n => DISTRICT_BY_ID[n.id].type === def.type).length;
  const hasLibrary = playerControlsDistrict(state, pIdx, 'library');
  const bonusWanted = matchingNeighbors * (hasLibrary ? 2 : 1);
  const bonusGold = takeFromSupply(state, bonusWanted);

  const newTile = {
    id: actualId,
    owner: pIdx,
    x,
    y,
    gold: bonusGold,
    builtRound: state.round
  };
  state.city.push(newTile);
  state.lastAnim = { type: 'build', x, y, districtId: actualId, player: pIdx, bonusGold, ts: Date.now() };

  addLog(
    state,
    `${state.players[pIdx].name} 支付 ${cost} 金建造【${def.zh}】（座標 ${x},${y}）${bonusGold > 0 ? `，同色相鄰獎勵 +${bonusGold} 金置於街區` : ''}。`,
    'build'
  );

  // Immediate game end check when 16th tile is placed!
  if (state.city.length >= GRID_LIMIT * GRID_LIMIT) {
    // Still apply instant non-building scoring unique effects? Official rule: game ends immediately when 16th tile is placed.
    // Wait: if Imperial Treasury / Capitol is the 16th tile, its on-build effect triggers as part of building it before final scoring.
    if (actualId === 'capitol') {
      const g = adjustCouncilSeats(state, pIdx, 2);
      addLog(state, `國會大廈效果：獲得 2 席議會（實際翻轉 ${g} 席）。`, 'council');
    } else if (actualId === 'imperial_treasury') {
      const g = takeFromSupply(state, 2);
      newTile.gold += g;
      addLog(state, `帝國金庫效果：額外放置 ${g} 金於此街區。`, 'gold');
    } else if (actualId === 'public_house') {
      applyPublicHouse(state);
    }
    return triggerGameOver(state);
  }

  // Trigger Unique District on-build effects
  if (actualId === 'capitol') {
    const g = adjustCouncilSeats(state, pIdx, 2);
    addLog(state, `國會大廈效果：立即獲得 2 席議會（實際翻轉 ${g} 席）。`, 'council');
  } else if (actualId === 'imperial_treasury') {
    const g = takeFromSupply(state, 2);
    newTile.gold += g;
    addLog(state, `帝國金庫效果：從公庫額外放置 ${g} 枚金幣於帝國金庫上。`, 'gold');
  } else if (actualId === 'public_house') {
    applyPublicHouse(state);
  } else if (actualId === 'armory') {
    state.resolve.pendingUniqueQueue.push({ type: 'armory', x, y });
  } else if (actualId === 'thieves_den') {
    const stealable = getStealableGoldTiles(state);
    if (stealable.length > 0) {
      state.resolve.pendingUniqueQueue.push({ type: 'thieves_den' });
    } else {
      addLog(state, '盜賊巢穴效果：場上目前無未受保護且帶有金幣的街區。', 'info');
    }
  } else if (actualId === 'wishing_well') {
    if (state.players[pIdx].gold >= 1 && getLegalBuildCoords(state).length > 0) {
      state.resolve.pendingUniqueQueue.push({ type: 'wishing_well' });
    }
  }

  return state;
}

function applyPublicHouse(state) {
  for (const p of state.players) {
    if (p.gold < 3) {
      const g = takeFromSupply(state, 2);
      p.gold += g;
      addLog(state, `酒館效果：${p.name} 金幣少於 3，獲得 ${g} 枚金幣。`, 'gold');
    }
  }
}

function popNextUniqueOrResume(state, fallbackFn) {
  if (state.phase === 'gameover') return state;
  if (state.resolve.pendingUniqueQueue.length > 0) {
    const next = state.resolve.pendingUniqueQueue.shift();
    if (next.type === 'armory') {
      state.subPhase = 'unique_armory';
      state.resolve.armoryPos = { x: next.x, y: next.y };
      return state;
    }
    if (next.type === 'thieves_den') {
      state.subPhase = 'unique_thieves_den';
      return state;
    }
    if (next.type === 'wishing_well') {
      state.subPhase = 'unique_wishing_well';
      return state;
    }
  }
  return fallbackFn();
}

function resumeAfterBuild(state) {
  const resume = state.resolve.resumeAction;
  state.resolve.resumeAction = null;
  if (resume === 'next_char') return advanceToNextCharacter(state);
  if (resume === 'architect_second') {
    if (state.resolve.architectBuiltCount < 2) {
      state.subPhase = 'architect_build';
      return state;
    }
    return advanceToNextCharacter(state);
  }
  if (resume === 'expansion_minority') {
    return enterExpansionMinority(state);
  }
  if (resume === 'next_round') {
    return finishExpansionAndNextRound(state);
  }
  return advanceToNextCharacter(state);
}

// ============================================================
// Unified Action Dispatcher (used by UI, AI, and Online Sync)
// ============================================================
export function applyAction(state, action, rng = null) {
  if (state.phase === 'gameover') return state;
  const pIdx = state.activePlayer;
  const opp = 1 - pIdx;

  // Setup & Draft
  if (action.type === 'setup_unique') {
    return chooseSetupUniques(state, action.player ?? pIdx, action.keepIds, rng);
  }
  if (action.type === 'draft_keep2') {
    return submitDraftKeep2(state, action.player ?? pIdx, action.keepIds);
  }
  if (action.type === 'draft_discard1') {
    return submitDraftDiscard1(state, action.player ?? pIdx, action.discardId);
  }

  // Unique district interactive triggers (Armory, Thieves' Den, Wishing Well)
  if (state.subPhase === 'unique_armory') {
    if (action.type === 'armory_move_guard' && action.move) {
      state.guardPos = { ...state.resolve.armoryPos };
      state.lastAnim = { type: 'guard', x: state.guardPos.x, y: state.guardPos.y, ts: Date.now() };
      addLog(state, `軍械庫效果：國王衛隊移至軍械庫（${state.guardPos.x},${state.guardPos.y}）。`, 'guard');
    } else {
      addLog(state, '軍械庫效果：選擇不移動國王衛隊。', 'info');
    }
    return popNextUniqueOrResume(state, () => resumeAfterBuild(state));
  }

  if (state.subPhase === 'unique_thieves_den') {
    if (action.type === 'thieves_den_take') {
      const tile = getTileAt(state, action.x, action.y);
      if (!tile || isTileProtected(state, tile) || tile.gold <= 0) {
        throw new Error('目標街區無法拿取金幣');
      }
      const amt = tile.gold;
      tile.gold = 0;
      state.players[pIdx].gold += amt;
      state.lastAnim = { type: 'coin', player: pIdx, amount: amt, ts: Date.now() };
      addLog(state, `盜賊巢穴效果：從【${DISTRICT_BY_ID[tile.id].zh}】奪走 ${amt} 枚金幣至個人公庫！`, 'gold');
    }
    return popNextUniqueOrResume(state, () => resumeAfterBuild(state));
  }

  if (state.subPhase === 'unique_wishing_well') {
    if (action.type === 'wishing_well_build') {
      if (state.players[pIdx].gold < 1) throw new Error('金幣不足以啟動許願井');
      state.players[pIdx].gold -= 1;
      returnToSupply(state, 1);
      addLog(state, '許願井效果：退回 1 枚金幣至公庫，立即額外建造 1 座街區！', 'build');
      executeBuild(state, pIdx, { ...action.build, discount: 0 });
      return popNextUniqueOrResume(state, () => resumeAfterBuild(state));
    } else {
      addLog(state, '許願井效果：跳過額外建造。', 'info');
      return popNextUniqueOrResume(state, () => resumeAfterBuild(state));
    }
  }

  // Resolve Phase — Character Actions
  if (state.phase === 'resolve') {
    // 1. Assassin
    if (state.subPhase === 'assassin_target') {
      if (action.type === 'skip') {
        addLog(state, '刺客選擇不發動暗殺。', 'info');
        return advanceToNextCharacter(state);
      }
      const targetId = action.targetCharId;
      if (targetId < 2 || targetId > 9) throw new Error('刺客必須指定 2～9 號角色');
      const hit = state.players[opp].activeChars.includes(targetId);
      if (hit) {
        state.resolve.assassinatedCharId = targetId;
        state.players[opp].assassinatedChars.push(targetId);
        addLog(state, `刺客點名【${CHAR_BY_ID[targetId].zh}】——命中！對手被迫棄置該角色！`, 'combat');
      } else {
        addLog(state, `刺客點名【${CHAR_BY_ID[targetId].zh}】——未命中。`, 'info');
      }
      return advanceToNextCharacter(state);
    }

    // 2. Thief — Target
    if (state.subPhase === 'thief_target') {
      if (action.type === 'skip') {
        addLog(state, '盜賊選擇不發動偷竊。', 'info');
        return advanceToNextCharacter(state);
      }
      const targetId = action.targetCharId;
      if (targetId < 3 || targetId > 9) throw new Error('盜賊必須指定 3～9 號角色');
      const hit = state.players[opp].activeChars.includes(targetId) && state.resolve.assassinatedCharId !== targetId;
      if (!hit) {
        addLog(state, `盜賊點名【${CHAR_BY_ID[targetId].zh}】——未命中。`, 'info');
        return advanceToNextCharacter(state);
      }
      const totalAvailable = state.players[opp].gold + getStealableGoldTiles(state).reduce((s, t) => s + t.gold, 0);
      if (totalAvailable <= 0) {
        addLog(state, `盜賊命中【${CHAR_BY_ID[targetId].zh}】，但對手與未受保護街區皆無金幣可偷。`, 'info');
        return advanceToNextCharacter(state);
      }
      state.resolve.stealRemaining = Math.min(3, totalAvailable);
      state.subPhase = 'thief_steal';
      addLog(state, `盜賊點名【${CHAR_BY_ID[targetId].zh}】——命中！可偷取最多 ${state.resolve.stealRemaining} 枚金幣。`, 'combat');
      return state;
    }

    // 2b. Thief — Steal gold (from opponent supply and/or unprotected tiles)
    if (state.subPhase === 'thief_steal') {
      if (action.type === 'thief_steal_supply') {
        if (state.players[opp].gold <= 0 || state.resolve.stealRemaining <= 0) throw new Error('對手個人公庫無金幣');
        const amt = Math.min(action.amount || 1, state.players[opp].gold, state.resolve.stealRemaining);
        state.players[opp].gold -= amt;
        state.players[pIdx].gold += amt;
        state.resolve.stealRemaining -= amt;
        state.lastAnim = { type: 'coin', player: pIdx, amount: amt, ts: Date.now() };
        addLog(state, `盜賊從對手個人公庫偷走 ${amt} 枚金幣！`, 'gold');
      } else if (action.type === 'thief_steal_tile') {
        const tile = getTileAt(state, action.x, action.y);
        if (!tile || isTileProtected(state, tile) || tile.gold <= 0) throw new Error('該街區無法偷取');
        const amt = Math.min(action.amount || 1, tile.gold, state.resolve.stealRemaining);
        tile.gold -= amt;
        state.players[pIdx].gold += amt;
        state.resolve.stealRemaining -= amt;
        state.lastAnim = { type: 'coin', player: pIdx, amount: amt, ts: Date.now() };
        addLog(state, `盜賊從【${DISTRICT_BY_ID[tile.id].zh}】偷走 ${amt} 枚金幣！`, 'gold');
      } else if (action.type === 'thief_steal_auto') {
        // Smart auto-steal: prioritize unprotected enemy tiles (1 gold = 1 VP!) then opponent supply then own tiles
        let rem = state.resolve.stealRemaining;
        const enemyTiles = getStealableGoldTiles(state).filter(t => t.owner === opp).sort((a, b) => b.gold - a.gold);
        for (const t of enemyTiles) {
          if (rem <= 0) break;
          const take = Math.min(rem, t.gold);
          t.gold -= take;
          state.players[pIdx].gold += take;
          rem -= take;
          addLog(state, `盜賊從敵方【${DISTRICT_BY_ID[t.id].zh}】偷走 ${take} 金！`, 'gold');
        }
        if (rem > 0 && state.players[opp].gold > 0) {
          const take = Math.min(rem, state.players[opp].gold);
          state.players[opp].gold -= take;
          state.players[pIdx].gold += take;
          rem -= take;
          addLog(state, `盜賊從對手個人公庫偷走 ${take} 金！`, 'gold');
        }
        state.resolve.stealRemaining = 0;
        state.lastAnim = { type: 'coin', player: pIdx, amount: 3 - rem, ts: Date.now() };
      } else if (action.type === 'skip') {
        state.resolve.stealRemaining = 0;
      }
      if (state.resolve.stealRemaining <= 0) {
        return advanceToNextCharacter(state);
      }
      return state;
    }

    // 3. King — Move Guard & optionally place 1 gold
    if (state.subPhase === 'king_guard') {
      if (action.type === 'skip') {
        addLog(state, '國王選擇不移動國王衛隊。', 'info');
        return advanceToNextCharacter(state);
      }
      if (action.type === 'king_move_guard') {
        const tile = getTileAt(state, action.x, action.y);
        if (!tile) throw new Error('必須選擇城市中的街區放置國王衛隊');
        const actuallyMoved = !state.guardPos || state.guardPos.x !== tile.x || state.guardPos.y !== tile.y;
        state.guardPos = { x: tile.x, y: tile.y };
        state.lastAnim = { type: 'guard', x: tile.x, y: tile.y, ts: Date.now() };
        let goldNote = '';
        if (actuallyMoved && action.placeGold && state.supplyGold > 0) {
          const g = takeFromSupply(state, 1);
          tile.gold += g;
          goldNote = '，並放置 1 枚金幣於該街區';
        }
        addLog(state, `國王將國王衛隊移至【${DISTRICT_BY_ID[tile.id].zh}】（${tile.x},${tile.y}）${goldNote}。`, 'guard');
        return advanceToNextCharacter(state);
      }
    }

    // 4. Abbot — Build 1 district with Religious discount
    if (state.subPhase === 'abbot_build') {
      if (action.type === 'skip') {
        addLog(state, '住持選擇本回合不建造街區。', 'info');
        return advanceToNextCharacter(state);
      }
      if (action.type === 'build') {
        const discount = countOwnedColor(state, pIdx, 'religious', true);
        state.resolve.resumeAction = 'next_char';
        executeBuild(state, pIdx, { ...action.build, discount });
        return popNextUniqueOrResume(state, () => resumeAfterBuild(state));
      }
    }

    // 5. Merchant — Place 1 gold on up to 2 Commercial districts
    if (state.subPhase === 'merchant_place') {
      if (action.type === 'merchant_confirm') {
        const coords = action.coords || [];
        if (coords.length > 2) throw new Error('商人最多只能選擇 2 座商業街區');
        const eligible = getMerchantEligibleTiles(state, pIdx);
        let placed = 0;
        const usedKeys = new Set();
        for (const c of coords) {
          const k = coordKey(c.x, c.y);
          if (usedKeys.has(k)) continue;
          const t = eligible.find(et => et.x === c.x && et.y === c.y);
          if (t && state.supplyGold > 0) {
            const g = takeFromSupply(state, 1);
            t.gold += g;
            placed += g;
            usedKeys.add(k);
          }
        }
        if (placed > 0) {
          state.lastAnim = { type: 'coin', player: pIdx, amount: placed, ts: Date.now() };
          addLog(state, `商人於 ${placed} 座商業街區上各放置 1 枚金幣。`, 'gold');
        }
        return advanceToNextCharacter(state);
      }
      if (action.type === 'skip') {
        return advanceToNextCharacter(state);
      }
    }

    // 6. Architect — Build up to 2 districts, 1 of them gets -1 gold discount
    if (state.subPhase === 'architect_build') {
      if (action.type === 'skip') {
        addLog(state, state.resolve.architectBuiltCount > 0 ? '建築師結束建造階段。' : '建築師選擇不建造街區。', 'info');
        return advanceToNextCharacter(state);
      }
      if (action.type === 'build') {
        const useDiscount = !state.resolve.architectDiscountUsed && (action.useDiscount !== false);
        const discount = useDiscount ? 1 : 0;
        if (useDiscount) state.resolve.architectDiscountUsed = true;
        state.resolve.architectBuiltCount += 1;
        state.resolve.resumeAction = state.resolve.architectBuiltCount < 2 ? 'architect_second' : 'next_char';
        executeBuild(state, pIdx, { ...action.build, discount });
        return popNextUniqueOrResume(state, () => resumeAfterBuild(state));
      }
    }

    // 7. Diplomat — Spend seats equal to district value to capture OR gain 2 seats
    if (state.subPhase === 'diplomat_action') {
      if (action.type === 'diplomat_gain2') {
        const g = adjustCouncilSeats(state, pIdx, 2);
        addLog(state, `外交官選擇增強影響力：獲得 2 席議會（實際翻轉 ${g} 席）。`, 'council');
        return advanceToNextCharacter(state);
      }
      if (action.type === 'diplomat_capture') {
        const tile = getTileAt(state, action.x, action.y);
        if (!tile || tile.owner !== opp || isTileProtected(state, tile)) {
          throw new Error('目標街區無法被外交官奪取');
        }
        const val = getTileValue(tile);
        if (state.players[pIdx].councilSeats < val) throw new Error(`議會席位不足（需要 ${val} 席）`);
        adjustCouncilSeats(state, pIdx, -val);
        tile.owner = pIdx;
        state.lastAnim = { type: 'capture', x: tile.x, y: tile.y, player: pIdx, ts: Date.now() };
        addLog(state, `外交官花費 ${val} 席議會，奪取對手的【${DISTRICT_BY_ID[tile.id].zh}】（其上 ${tile.gold} 金保留）！`, 'capture');
        return advanceToNextCharacter(state);
      }
      if (action.type === 'skip') {
        return advanceToNextCharacter(state);
      }
    }

    // 8. Warlord — Pay district value (-1 per Military) to capture OR move King's Guard
    if (state.subPhase === 'warlord_action') {
      if (action.type === 'warlord_capture') {
        const tile = getTileAt(state, action.x, action.y);
        if (!tile || tile.owner !== opp || isTileProtected(state, tile)) {
          throw new Error('目標街區無法被軍閥奪取');
        }
        const milCount = countOwnedColor(state, pIdx, 'military', true);
        const cost = Math.max(0, getTileValue(tile) - milCount);
        if (state.players[pIdx].gold < cost) throw new Error(`金幣不足（需要 ${cost} 金）`);
        state.players[pIdx].gold -= cost;
        returnToSupply(state, cost);
        tile.owner = pIdx;
        state.lastAnim = { type: 'capture', x: tile.x, y: tile.y, player: pIdx, ts: Date.now() };
        addLog(state, `軍閥支付 ${cost} 金（軍事減免 ${milCount}），強行奪取【${DISTRICT_BY_ID[tile.id].zh}】！`, 'capture');
        return advanceToNextCharacter(state);
      }
      if (action.type === 'warlord_move_guard') {
        const tile = getTileAt(state, action.x, action.y);
        if (!tile) throw new Error('請選擇城市中的街區放置國王衛隊');
        state.guardPos = { x: tile.x, y: tile.y };
        state.lastAnim = { type: 'guard', x: tile.x, y: tile.y, ts: Date.now() };
        addLog(state, `軍閥將國王衛隊調動至【${DISTRICT_BY_ID[tile.id].zh}】（${tile.x},${tile.y}）。`, 'guard');
        return advanceToNextCharacter(state);
      }
      if (action.type === 'skip') {
        return advanceToNextCharacter(state);
      }
    }
  }

  // Phase 3: Expansion Phase
  if (state.phase === 'expansion') {
    if (state.subPhase === 'expansion_majority_build') {
      if (action.type === 'skip') {
        addLog(state, `${state.players[pIdx].name} 在擴張階段選擇不建造街區。`, 'info');
        return enterExpansionMinority(state);
      }
      if (action.type === 'build') {
        state.resolve.resumeAction = 'expansion_minority';
        executeBuild(state, pIdx, { ...action.build, discount: 0 });
        return popNextUniqueOrResume(state, () => resumeAfterBuild(state));
      }
    }
    if (state.subPhase === 'expansion_minority_choice') {
      if (action.type === 'expansion_take2') {
        const g = takeFromSupply(state, 2);
        state.players[pIdx].gold += g;
        state.lastAnim = { type: 'coin', player: pIdx, amount: g, ts: Date.now() };
        addLog(state, `擴張階段：${state.players[pIdx].name} 選擇領取 ${g} 枚金幣。`, 'gold');
        return finishExpansionAndNextRound(state);
      }
      if (action.type === 'build') {
        state.resolve.resumeAction = 'next_round';
        executeBuild(state, pIdx, { ...action.build, discount: 0 });
        return popNextUniqueOrResume(state, () => resumeAfterBuild(state));
      }
      if (action.type === 'skip') {
        return finishExpansionAndNextRound(state);
      }
    }
  }

  throw new Error(`無法在狀態 (${state.phase}/${state.subPhase}) 執行行動 ${action.type}`);
}

function startExpansionPhase(state) {
  state.phase = 'expansion';
  const maj = state.players[0].councilSeats > state.players[1].councilSeats ? 0 : 1;
  const min = 1 - maj;
  state.expansion = { majorityPlayer: maj, minorityPlayer: min, step: 'majority_build' };
  state.activePlayer = maj;

  const got = takeFromSupply(state, 3);
  state.players[maj].gold += got;
  state.lastAnim = { type: 'coin', player: maj, amount: got, ts: Date.now() };
  addLog(state, `═══ 擴張階段：${state.players[maj].name} 以 ${state.players[maj].councilSeats} 席主導議會，獲得 ${got} 金並可建造 1 座街區！═══`, 'phase');

  state.subPhase = 'expansion_majority_build';
  return state;
}

function enterExpansionMinority(state) {
  if (state.phase === 'gameover') return state;
  const min = state.expansion.minorityPlayer;
  state.expansion.step = 'minority_choice';
  state.activePlayer = min;
  state.subPhase = 'expansion_minority_choice';
  addLog(state, `擴張階段：輪到 ${state.players[min].name} 選擇「領取 2 金」或「建造 1 座街區」。`, 'info');
  return state;
}

function finishExpansionAndNextRound(state) {
  if (state.phase === 'gameover') return state;
  if (state.city.length >= GRID_LIMIT * GRID_LIMIT) {
    return triggerGameOver(state);
  }
  state.round += 1;
  return startDraftPhase(state, nextStateRng(state, null));
}

function triggerGameOver(state) {
  state.phase = 'gameover';
  state.subPhase = null;
  state.winnerInfo = calculateScores(state);
  const b = state.winnerInfo.breakdown;
  const wName = state.winnerInfo.winner !== null ? state.players[state.winnerInfo.winner].name : '平手';
  addLog(
    state,
    `🏆 4×4 城市已全部建成（16/16）！終局計分：${b[0].name} ${b[0].total} 分 vs ${b[1].name} ${b[1].total} 分 —— ${wName} 獲勝（${state.winnerInfo.tieReason}）！`,
    'victory'
  );
  return state;
}

// ============================================================
// Hidden-Information Sanitizer (for Fair AI & Online Privacy)
// ============================================================
function maskPlayerSecrets(p) {
  p.uniqueDraftOptions = (p.uniqueDraftOptions || []).map(() => null);
  p.uniqueStand = (p.uniqueStand || []).map(() => null);
  p.draftHand = (p.draftHand || []).map(() => null);
  p.keptFromStep1 = (p.keptFromStep1 || []).map(() => null);
  p.passedOut = (p.passedOut || []).map(() => null);
  const pubChars = new Set([...(p.revealedChars || []), ...(p.assassinatedChars || [])]);
  p.activeChars = (p.activeChars || []).map(id => (pubChars.has(id) ? id : null));
}

export function sanitizePublicState(state) {
  const s = cloneState(state);
  delete s._rngSeed;
  s.draft.removedChar = null;
  maskPlayerSecrets(s.players[0]);
  maskPlayerSecrets(s.players[1]);
  s.districtRow = s.districtRow.map(stack => {
    if (stack.length === 0) return [];
    return stack.map((id, i) => (i === stack.length - 1 ? id : null));
  });
  return s;
}

export function sanitizeStateForPlayer(state, viewerIdx) {
  if (viewerIdx !== 0 && viewerIdx !== 1) {
    return sanitizePublicState(state);
  }
  const s = cloneState(state);
  delete s._rngSeed;
  const opp = 1 - viewerIdx;

  // Never reveal the unseen 9th removed card
  s.draft.removedChar = null;

  // Mask opponent's secret information
  s.players[opp].uniqueDraftOptions = s.players[opp].uniqueDraftOptions.map(() => null);
  s.players[opp].uniqueStand = s.players[opp].uniqueStand.map(() => null);
  s.players[opp].draftHand = s.players[opp].draftHand.map(() => null);
  s.players[opp].keptFromStep1 = s.players[opp].keptFromStep1.map(() => null);
  s.players[opp].passedOut = s.players[opp].passedOut.map(() => null);

  // Only reveal opponent's active characters that have already been revealed or assassinated
  const oppPublicChars = new Set([...s.players[opp].revealedChars, ...s.players[opp].assassinatedChars]);
  s.players[opp].activeChars = s.players[opp].activeChars.map(id => (oppPublicChars.has(id) ? id : null));

  // Mask face-down cards beneath the top of each basic district stack
  s.districtRow = s.districtRow.map(stack => {
    if (stack.length === 0) return [];
    return stack.map((id, i) => (i === stack.length - 1 ? id : null));
  });

  return s;
}

// ============================================================
// Dynamic City Display Grid (P0-05: Never Clips Legal Coords)
// ============================================================
export function computeCityDisplayGrid(state, legalCoords = []) {
  const bounds = getCityBounds(state.city);
  let minX = bounds.minX;
  let maxX = bounds.maxX;
  let minY = bounds.minY;
  let maxY = bounds.maxY;

  // Always expand display window to enclose 100% of legal candidate coordinates
  for (const c of legalCoords) {
    if (c.x < minX) minX = c.x;
    if (c.x > maxX) maxX = c.x;
    if (c.y < minY) minY = c.y;
    if (c.y > maxY) maxY = c.y;
  }

  let width = maxX - minX + 1;
  let height = maxY - minY + 1;

  // When not showing build candidates, keep a comfortable centered 3x3..4x4 frame
  const targetMinCols = legalCoords.length > 0 ? Math.max(4, width) : Math.max(3, Math.min(4, width));
  const targetMinRows = legalCoords.length > 0 ? Math.max(4, height) : Math.max(3, Math.min(4, height));

  const cols = Math.max(width, targetMinCols);
  const rows = Math.max(height, targetMinRows);

  const padLeft = Math.floor((cols - width) / 2);
  const padTop = Math.floor((rows - height) / 2);
  const originX = minX - padLeft;
  const originY = minY - padTop;

  const tileMap = new Map(state.city.map(t => [coordKey(t.x, t.y), t]));
  const legalSet = new Set(legalCoords.map(c => coordKey(c.x, c.y)));

  const cells = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = originX + col;
      const y = originY + row;
      const key = coordKey(x, y);
      cells.push({
        x, y, key,
        tile: tileMap.get(key) || null,
        isLegalBuild: legalSet.has(key)
      });
    }
  }
  return { cols, rows, originX, originY, cells };
}
