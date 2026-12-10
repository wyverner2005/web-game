// Versioned Game State Creation, Official Setup (TI + Base + Solo AP), Serialization & Compatibility

import { CIVILIZATIONS, CIV_MAP, PLAYER_COLORS } from '../data/civilizations.js';
import { FOCUS_TYPE_ORDER_TI, FOCUS_TYPE_ORDER_BASE, getStartingCardId } from '../data/focus-cards.js';
import { WORLD_WONDERS } from '../data/wonders.js';
import {
  VICTORY_CARDS, CITY_STATES, PLAYER_DIPLOMACY_CARDS,
  EVENT_DIAL_TI, EVENT_DIAL_BASE, NATURAL_WONDERS,
} from '../data/cards-extra.js';
import { MAP_TILES, MAP_TILE_MAP, TILE_SHAPE_A, TILE_SHAPE_B } from '../data/map-tiles.js';
import {
  hexKey, hexNeighbors, transformTileCoords, findValidTilePlacements, findEnclosedHoles,
} from './hex.js';

export const STATE_SCHEMA_VERSION = 3;

export function shuffle(arr, rng = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function createSeededRng(seed) {
  let s = (Number(seed) || Date.now()) >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Place a 12-hex tile onto mapHexes and populate its icons (Step 4 of Official Setup)
export function placeTileOnMap(state, tileDef, side, rot, originQ, originR, { isCore = false, ownerCapitalPlayerId = null } = {}) {
  const shape = side === 'A' ? TILE_SHAPE_A : TILE_SHAPE_B;
  const sideData = side === 'A' ? tileDef.sideA : tileDef.sideB;
  const coords = transformTileCoords(shape, rot, originQ, originR);
  const placedKeys = [];
  let capitalKey = null;

  for (let i = 0; i < coords.length; i++) {
    const { q, r, key } = coords[i];
    const cell = sideData[i];
    const hex = {
      q,
      r,
      key,
      tileId: tileDef.id,
      tileName: tileDef.name,
      isCapitalTile: !!tileDef.isCapitalTile,
      isCore,
      terrain: cell.terrain,
      isFort: false,
      capitalOwner: null,
      cityOwner: null,
      wonderId: null,
      controlOwner: null,
      reinforced: false,
      district: null, // { type, owner }
      resource: cell.resource || null,
      naturalWonderId: cell.naturalWonderId || null,
      cityStateId: null,
      conqueredCityStateId: null,
      barbarianSpawnLetter: cell.barbarian || null,
      barbarianLetter: null,
    };

    // Populate icons only if unique tokens remain available
    if (cell.barbarian && !state.usedBarbarianLetters.includes(cell.barbarian)) {
      hex.barbarianLetter = cell.barbarian;
      state.usedBarbarianLetters.push(cell.barbarian);
      state.barbarians[cell.barbarian] = { letter: cell.barbarian, hexKey: key, spawnKey: key, alive: true };
    }
    if (cell.cityStateId && !state.activeCityStates.includes(cell.cityStateId)) {
      hex.cityStateId = cell.cityStateId;
      hex.terrain = 'grassland'; // Rulebook: "The terrain of all city-states is grassland"
      state.activeCityStates.push(cell.cityStateId);
      state.cityStateDecks[cell.cityStateId] = 2; // 2 diplomacy cards faceup next to map
    }
    if (cell.naturalWonderId && !state.usedNaturalWonders.includes(cell.naturalWonderId)) {
      hex.naturalWonderId = cell.naturalWonderId;
      state.usedNaturalWonders.push(cell.naturalWonderId);
    } else if (cell.naturalWonderId) {
      hex.naturalWonderId = null;
    }

    if (cell.capital && ownerCapitalPlayerId !== null) {
      hex.capitalOwner = ownerCapitalPlayerId;
      hex.cityOwner = ownerCapitalPlayerId;
      hex.terrain = 'grassland';
      hex.resource = null;
      hex.barbarianLetter = null;
      capitalKey = key;
    }

    state.map.hexes[key] = hex;
    placedKeys.push(key);
  }

  state.map.tilesPlaced.push({
    tileId: tileDef.id,
    name: tileDef.name,
    side,
    rot,
    originQ,
    originR,
    isCore,
    isCapitalTile: !!tileDef.isCapitalTile,
    keys: placedKeys,
  });

  // Rulebook Step 4 (Exploration): fill any completely enclosed hole with Water tokens
  const holes = findEnclosedHoles(state.map.hexes);
  for (const hole of holes) {
    state.map.hexes[hole.key] = {
      q: hole.q,
      r: hole.r,
      key: hole.key,
      tileId: 'water_fill',
      tileName: '內海',
      isCapitalTile: false,
      isCore: false,
      terrain: 'water',
      isFort: false,
      capitalOwner: null,
      cityOwner: null,
      wonderId: null,
      controlOwner: null,
      reinforced: false,
      district: null,
      resource: null,
      naturalWonderId: null,
      cityStateId: null,
      conqueredCityStateId: null,
      barbarianSpawnLetter: null,
      barbarianLetter: null,
    };
  }

  return { placedKeys, capitalKey, filledHoles: holes.length };
}

export function createNewGameState(config = {}) {
  const ruleset = config.ruleset === 'base' ? 'base' : 'terra-incognita';
  const peaceful = !!config.peaceful;
  const apMode = !!config.apMode;
  const handicap = !!config.handicap;
  const difficulty = ['easy', 'normal', 'hard'].includes(config.difficulty) ? config.difficulty : 'normal';
  const seed = config.seed || Math.floor(Math.random() * 1e9);
  const rng = createSeededRng(seed);

  const maxPlayers = ruleset === 'terra-incognita' ? 5 : 4;
  const aiCount = Math.max(1, Math.min(maxPlayers - 1, Number(config.aiCount) || 2));
  const totalPlayers = 1 + aiCount;

  // Build available civ pool
  const civPool = ruleset === 'base'
    ? CIVILIZATIONS.filter(c => c.set === 'base')
    : [...CIVILIZATIONS];

  const chosenCivIds = [];
  const humanCivId = config.playerCiv && civPool.some(c => c.id === config.playerCiv)
    ? config.playerCiv
    : shuffle(civPool, rng)[0].id;
  chosenCivIds.push(humanCivId);

  const fixedOpp = Array.isArray(config.fixedOpponents) ? config.fixedOpponents : [];
  const remainingCivs = shuffle(civPool.filter(c => c.id !== humanCivId), rng);

  for (let i = 0; i < aiCount; i++) {
    const wanted = fixedOpp[i];
    if (wanted && !chosenCivIds.includes(wanted) && civPool.some(c => c.id === wanted)) {
      chosenCivIds.push(wanted);
    } else {
      const next = remainingCivs.find(c => !chosenCivIds.includes(c.id));
      chosenCivIds.push(next.id);
    }
  }

  // Official AP Mode: Automated Player is always First Player!
  const playerConfigs = chosenCivIds.map((civId, idx) => ({
    isHuman: idx === 0,
    isAP: apMode && idx === 1,
    civId,
    difficulty: idx === 0 ? null : difficulty,
  }));

  if (apMode) {
    // Move AP to index 0 (First Player)
    const ap = playerConfigs.splice(1, 1)[0];
    playerConfigs.unshift(ap);
  }

  const players = playerConfigs.map((pc, id) => {
    const civ = CIV_MAP[pc.civId];
    const color = PLAYER_COLORS[id];
    const focusTypes = ruleset === 'terra-incognita'
      ? ['growth', ...civ.startingOrder]
      : [...civ.startingOrder];

    const focusRow = focusTypes.map((type, slotIdx) => {
      const cardId = getStartingCardId(type, civ.id, ruleset);
      return {
        type,
        cardId,
        tradeTokens: handicap && pc.isHuman ? 1 : 0,
        cityStateTokens: [], // conquered city-states placed on matching focus card
        cityStateUsedThisTurn: false,
      };
    });

    const diplomacyDeck = PLAYER_DIPLOMACY_CARDS.map(d => ({
      cardId: d.id,
      ownerId: id,
    }));

    return {
      id,
      name: pc.isHuman ? (config.playerName || `${civ.leader}（你）`) : (pc.isAP ? `${civ.leader}（自動玩家）` : `${civ.leader}（AI）`),
      isHuman: pc.isHuman,
      isAP: pc.isAP,
      aiDifficulty: pc.difficulty,
      civId: civ.id,
      colorId: color.id,
      colorHex: color.hex,
      colorLight: color.light,
      focusRow,
      techDial: 0,
      government: null, // null or governmentId (TI)
      resources: { marble: 0, mercury: 0, oil: 0, diamond: 0 },
      naturalWonders: [], // [{ id, resource, spentThisTurn, onFocusType }]
      wonders: [], // [wonderId]
      greatZimbabweTokens: 0,
      diplomacyHeld: [], // [{ kind:'player'|'city-state'|'ibrahim', cardId, fromPlayerId?, cityStateId? }]
      diplomacyDeck, // remaining own diplomacy cards available to be taken by rivals
      armies: ruleset === 'terra-incognita'
        ? [{ id: `p${id}_a0`, hexKey: null, movedThisTurn: false }]
        : [],
      caravans: [{ id: `p${id}_c0`, hexKey: null, movedThisTurn: false }],
      districtsBuilt: [], // ['campus', ...]
      citiesSupply: 7, // 1 capital + 7 cities = 8 total
      controlSupply: ruleset === 'terra-incognita' ? 34 : 31,
      victoryTokens: [], // [victoryCardId]
      stats: {
        maxAttackCombatValue: 0,
        defeatedRivalCapital: false,
        conqueredCityStates: 0,
        battlesWon: 0,
        battlesLost: 0,
        tilesExplored: 0,
        wondersBuilt: 0,
        turnsTaken: 0,
      },
      // Turn-scoped flags
      wonAttackThisTurn: false,
      attackedThisRound: false,
      upgradedCardThisTurn: false,
      scorchedEarthUsedThisTurn: false,
      capitalismUsedThisTurn: false,
      cartographyUsedThisTurn: false,
      culturalExchangeUsedThisTurn: false,
      polandUnionTargetId: null,
      ibrahimTargetId: null,
    };
  });

  // Setup Wonder Decks (Step 7 & 8)
  const wonderPool = WORLD_WONDERS.filter(w => {
    if (ruleset === 'base') return w.set === 'base';
    return !w.removedInTI;
  });

  const wonderDecks = {};
  const wonderMarket = {};
  for (const type of ['cultural', 'economic', 'scientific', 'military']) {
    let ancient = shuffle(wonderPool.filter(w => w.type === type && w.era === 'ancient'), rng);
    let medieval = shuffle(wonderPool.filter(w => w.type === type && w.era === 'medieval'), rng);
    let modern = shuffle(wonderPool.filter(w => w.type === type && w.era === 'modern'), rng);

    if (ruleset === 'terra-incognita') {
      if (ancient.length > 2) ancient = ancient.slice(0, ancient.length - 1);
      if (medieval.length > 2) medieval = medieval.slice(0, medieval.length - 1);
    } else {
      if (totalPlayers <= 3 && ancient.length > 1) ancient.pop();
      if (totalPlayers === 2 && medieval.length > 1) medieval.pop();
    }

    const deck = [...ancient, ...medieval, ...modern].map(w => w.id);
    const topId = deck.shift() || null;
    wonderDecks[type] = deck;
    wonderMarket[type] = topId ? { wonderId: topId, discountTokens: 0 } : null;
  }

  // Setup Victory Cards (Step 10) — supports Official Standard [3V+1F+2F], Peaceful [3V], and VVVV2F Epic Variant [4V+2F]
  const epicVariant = ruleset === 'terra-incognita' && !peaceful && !!config.epicVariant;
  let victoryCards = [];
  let requiredVictories = 3;
  if (epicVariant) {
    const stdPool = shuffle(VICTORY_CARDS.filter(v => !v.isFort && !v.removedInTI), rng);
    victoryCards = ['vc_expeditionary', ...stdPool.slice(0, 4).map(v => v.id)];
    requiredVictories = 4; // VVVV2F: 4 of 5 (removes 1-Fort card for fuller late-game)
  } else if (ruleset === 'terra-incognita' && !peaceful) {
    const forts = VICTORY_CARDS.filter(v => v.isFort).map(v => v.id);
    const stdPool = shuffle(VICTORY_CARDS.filter(v => !v.isFort && !v.removedInTI), rng);
    victoryCards = [...forts, ...stdPool.slice(0, 3).map(v => v.id)];
    requiredVictories = 4; // 4 of 5!
  } else if (ruleset === 'terra-incognita' && peaceful) {
    const stdPool = shuffle(VICTORY_CARDS.filter(v => !v.isFort && !v.removedInTI), rng);
    victoryCards = stdPool.slice(0, 3).map(v => v.id);
    requiredVictories = 3;
  } else {
    const basePool = shuffle(VICTORY_CARDS.filter(v => v.set === 'base'), rng);
    victoryCards = basePool.slice(0, 3).map(v => v.id);
    requiredVictories = 3;
  }

  const state = {
    schemaVersion: STATE_SCHEMA_VERSION,
    matchId: `civ_${Date.now()}_${Math.floor(rng() * 100000)}`,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    seed,
    ruleset,
    peaceful,
    epicVariant,
    apMode,
    difficulty,
    requiredVictories,
    round: 1,
    activePlayerIndex: 0,
    firstPlayerIndex: 0,
    phase: 'choose_card', // 'start_turn' | 'choose_card' | 'resolve_action' | 'resolve_pending' | 'game_over'
    eventDialIndex: 0,
    eventDialSize: ruleset === 'terra-incognita' ? EVENT_DIAL_TI.length : EVENT_DIAL_BASE.length,
    players,
    victoryCards,
    wonderDecks,
    wonderMarket,
    map: {
      hexes: {},
      tilesPlaced: [],
      tileStack: [],
      fortKeys: [],
    },
    barbarians: {},
    usedBarbarianLetters: [],
    usedNaturalWonders: [],
    activeCityStates: [],
    cityStateDecks: {}, // cityStateId -> remaining card count (0..2)
    conqueredCityStates: {}, // cityStateId -> { ownerId, focusType, hexKey }
    pending: null, // structured pending interactive choice (tech upgrade, government, district, combat, explore, etc.)
    winner: null, // { playerId, reason, round, tiebreaker? }
    log: [],
  };

  // === BUILD STARTING MAP (Official TI / Base Setup Step 3) ===
  const tilePool = ruleset === 'base'
    ? MAP_TILES.filter(t => t.set === 'base')
    : [...MAP_TILES];

  const capitalTiles = shuffle(tilePool.filter(t => t.isCapitalTile), rng).slice(0, totalPlayers);
  const nonCapitalTiles = shuffle(tilePool.filter(t => !t.isCapitalTile), rng);

  // Core tiles count: 2 for 2-3 players in TI, 4 for 4-5 players (or Base 4 core tiles)
  const coreCount = (ruleset === 'terra-incognita' && totalPlayers <= 3) ? 2 : 4;
  // Ensure core has at least 1 city-state tile & 1 natural wonder tile for vibrant early play
  const csTiles = nonCapitalTiles.filter(t => t.hasCityState);
  const nwTiles = nonCapitalTiles.filter(t => t.hasNaturalWonder);
  const otherTiles = nonCapitalTiles.filter(t => !t.hasCityState && !t.hasNaturalWonder);

  const coreTiles = [];
  if (csTiles.length) coreTiles.push(csTiles.shift());
  if (nwTiles.length) coreTiles.push(nwTiles.shift());
  const restNonCap = shuffle([...csTiles, ...nwTiles, ...otherTiles], rng);
  while (coreTiles.length < coreCount && restNonCap.length) {
    coreTiles.push(restNonCap.shift());
  }
  state.map.tileStack = restNonCap.map(t => t.id);

  // Roll core side (A or B)
  const coreSide = rng() < 0.5 ? 'A' : 'B';

  // Place Core Tile 1 at origin (0, 0)
  placeTileOnMap(state, coreTiles[0], coreSide, 0, 0, 0, { isCore: true });

  // Place remaining Core Tiles snugly interlocking (>= 4 contacts)
  for (let i = 1; i < coreTiles.length; i++) {
    const placements = findValidTilePlacements(state.map.hexes, TILE_SHAPE_A, TILE_SHAPE_B, {
      minContacts: 4,
      preferredSide: coreSide,
      maxResults: 24,
    });
    const pick = placements[Math.floor(rng() * Math.min(4, placements.length))] || placements[0];
    if (pick) {
      placeTileOnMap(state, coreTiles[i], pick.side, pick.rot, pick.originQ, pick.originR, { isCore: true });
    }
  }

  const coreKeys = new Set(Object.keys(state.map.hexes));

  // Step 3g (Terra Incognita): Place 1 Fort Token per player touching >= 2 core spaces, not touching another fort or city-state
  if (ruleset === 'terra-incognita') {
    const fortCandidates = [];
    const seenEmpty = new Set();
    for (const ck of coreKeys) {
      const h = state.map.hexes[ck];
      for (const n of hexNeighbors(h.q, h.r)) {
        if (state.map.hexes[n.key] || seenEmpty.has(n.key)) continue;
        seenEmpty.add(n.key);
        const adjCore = hexNeighbors(n.q, n.r).filter(nn => coreKeys.has(nn.key));
        const touchesCS = adjCore.some(nn => state.map.hexes[nn.key]?.cityStateId);
        if (adjCore.length >= 2 && !touchesCS) {
          fortCandidates.push({ q: n.q, r: n.r, key: n.key, score: adjCore.length });
        }
      }
    }
    const shuffledForts = shuffle(fortCandidates, rng);
    for (let p = 0; p < totalPlayers; p++) {
      const chosen = shuffledForts.find(fc => {
        if (state.map.hexes[fc.key]) return false;
        // Cannot touch another fort
        const touchesFort = hexNeighbors(fc.q, fc.r).some(n => state.map.hexes[n.key]?.isFort);
        return !touchesFort;
      });
      if (chosen) {
        state.map.hexes[chosen.key] = {
          q: chosen.q,
          r: chosen.r,
          key: chosen.key,
          tileId: `fort_${p}`,
          tileName: `古堡壘 ${p + 1}`,
          isCapitalTile: false,
          isCore: false,
          terrain: 'forest', // Rulebook p. 11: "Fort spaces are treated as forests with terrain difficulty 3"
          isFort: true,
          capitalOwner: null,
          cityOwner: null,
          wonderId: null,
          controlOwner: null,
          reinforced: false,
          district: null,
          resource: null,
          naturalWonderId: null,
          cityStateId: null,
          conqueredCityStateId: null,
          barbarianSpawnLetter: null,
          barbarianLetter: null,
        };
        state.map.fortKeys.push(chosen.key);
      }
    }
  }

  // Step 3h: Place each player's Capital Tile touching >= 4 core/fort spaces (spaced out nicely!)
  const coreAndFortKeys = new Set([...coreKeys, ...state.map.fortKeys]);
  const placedCapCenters = [];

  for (let p = 0; p < totalPlayers; p++) {
    let placements = findValidTilePlacements(state.map.hexes, TILE_SHAPE_A, TILE_SHAPE_B, {
      minContacts: 4,
      allowedContactKeys: coreAndFortKeys,
      maxResults: 60,
    });
    if (placements.length === 0) {
      placements = findValidTilePlacements(state.map.hexes, TILE_SHAPE_A, TILE_SHAPE_B, {
        minContacts: 3,
        maxResults: 40,
      });
    }
    // Maximize minimum distance from previously placed capitals so empires start balanced
    let best = placements[0];
    if (placedCapCenters.length > 0 && placements.length > 1) {
      let bestMinDist = -1;
      for (const pl of placements) {
        const capHex = pl.coords[5];
        const minDist = Math.min(...placedCapCenters.map(c => Math.abs(c.q - capHex.q) + Math.abs(c.r - capHex.r)));
        if (minDist > bestMinDist) {
          bestMinDist = minDist;
          best = pl;
        }
      }
    }
    if (best) {
      const res = placeTileOnMap(state, capitalTiles[p], best.side, best.rot, best.originQ, best.originR, {
        isCore: false,
        ownerCapitalPlayerId: p,
      });
      if (res.capitalKey) {
        placedCapCenters.push(state.map.hexes[res.capitalKey]);
      }
    }
  }

  // Base game adds extra map tiles at setup (since there is no dynamic exploration in Base Game)
  if (ruleset === 'base') {
    const extraBaseTiles = Math.min(totalPlayers, state.map.tileStack.length);
    for (let i = 0; i < extraBaseTiles; i++) {
      const tid = state.map.tileStack.shift();
      const tDef = MAP_TILE_MAP[tid];
      const placements = findValidTilePlacements(state.map.hexes, TILE_SHAPE_A, TILE_SHAPE_B, {
        minContacts: 4,
        maxResults: 20,
      });
      if (placements.length) {
        const pl = placements[0];
        placeTileOnMap(state, tDef, pl.side, pl.rot, pl.originQ, pl.originR);
      }
    }
  }

  // Push initial match log
  state.log.push({
    round: 1,
    actor: '系統',
    type: 'setup',
    text: `新曙光紀元展開！規則：${ruleset === 'terra-incognita' ? (peaceful ? 'Terra Incognita（和平模式）' : 'Terra Incognita 完整擴充') : '本體規則'}｜${totalPlayers} 位文明領袖踏上征途，目標完成 ${requiredVictories}/${victoryCards.length} 張勝利卡議程。`,
  });

  return state;
}

export function validateGameState(raw) {
  try {
    const s = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!s || typeof s !== 'object') return false;
    if (s.schemaVersion !== STATE_SCHEMA_VERSION) return false;
    if (!Array.isArray(s.players) || s.players.length < 2 || s.players.length > 5) return false;
    if (!s.map || !s.map.hexes || Object.keys(s.map.hexes).length < 12) return false;
    if (!Array.isArray(s.victoryCards) || s.victoryCards.length < 3) return false;
    return true;
  } catch {
    return false;
  }
}

export function serializeGameState(state) {
  state.updatedAt = new Date().toISOString();
  return JSON.stringify(state);
}

export function deserializeGameState(raw) {
  if (!validateGameState(raw)) throw new Error('存檔格式不相容或已損毀。');
  return typeof raw === 'string' ? JSON.parse(raw) : structuredClone(raw);
}
