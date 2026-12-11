// Official Rules Engine — Civilization: A New Dawn + Terra Incognita
// Shared identically by Human Players & AI (strictly fog-isolated, structured card effects).

import { CIV_MAP } from '../data/civilizations.js';
import {
  FOCUS_CARD_MAP, STANDARD_FOCUS_CARDS, UNIQUE_FOCUS_CARDS,
  getAvailableUpgradeCards,
} from '../data/focus-cards.js';
import { WONDER_MAP, WONDER_TYPES, WONDER_ERAS } from '../data/wonders.js';
import {
  TERRAINS, RESOURCES, NATURAL_WONDER_MAP, DISTRICTS, DISTRICT_MAP,
  GOVERNMENTS, GOVERNMENT_MAP, CITY_STATE_MAP, DIPLOMACY_MAP,
  VICTORY_CARD_MAP, TECH_DIAL_MAX, TECH_DIAL_LOOP_TO, TECH_DIAL_MILESTONES,
  EVENT_DIAL_TI, EVENT_DIAL_BASE,
} from '../data/cards-extra.js';
import { MAP_TILE_MAP, TILE_SHAPE_A, TILE_SHAPE_B } from '../data/map-tiles.js';
import {
  HEX_DIRS, hexKey, hexNeighbors, hexDistance, isMapEdgeHex,
  isAdjacentToWaterOrEdge, findValidTilePlacements, bfsReachable,
} from './hex.js';
import { placeTileOnMap } from './state.js';

export function getSlotStrengths(ruleset) {
  return ruleset === 'terra-incognita' ? [1, 1, 2, 3, 4, 5] : [1, 2, 3, 4, 5];
}

export function pushLog(state, actor, type, text) {
  state.log.push({ round: state.round, actor, type, text, ts: Date.now() });
  if (state.log.length > 300) state.log.splice(0, state.log.length - 300);
}

export function hasWonder(player, wonderId) {
  return player.wonders.includes(wonderId);
}

export function hasCityStateDiplomacy(player, csId) {
  return player.diplomacyHeld.some(d => d.kind === 'city-state' && d.cityStateId === csId);
}

export function hasPlayerDiplomacyCard(player, dipCardId, excludeOwnerId = null) {
  return player.diplomacyHeld.some(d =>
    d.kind === 'player' && d.cardId === dipCardId && (excludeOwnerId === null || d.fromPlayerId !== excludeOwnerId)
  );
}

export function hasIbrahim(player) {
  return player.diplomacyHeld.some(d => d.kind === 'ibrahim');
}

export function getPlayerFocusSlot(player, focusType) {
  const index = player.focusRow.findIndex(s => s.type === focusType);
  if (index === -1) return null;
  const slot = player.focusRow[index];
  const card = FOCUS_CARD_MAP[slot.cardId];
  return { index, slot, card };
}

// Official "Resolving Focus Cards Farther to the Right" (TI Rulebook p. 13)
export function getEffectiveSlot(state, playerId, focusType, overrideSlotIndex = null) {
  const player = state.players[playerId];
  const strengths = getSlotStrengths(state.ruleset);
  const info = getPlayerFocusSlot(player, focusType);
  if (!info) return { slotIndex: 0, strength: 1, bonuses: [] };

  let idx = overrideSlotIndex !== null ? overrideSlotIndex : info.index;
  const bonuses = [];

  // 1. Government token (+2 slots farther right)
  if (player.government) {
    const gov = GOVERNMENT_MAP[player.government];
    if (gov && gov.focusType === focusType) {
      idx += gov.arrows;
      bonuses.push(`${gov.name} +${gov.arrows} 槽`);
    }
  }

  // 2. Georgia: Strength in Unity (+1 slot if holding CS diplomacy of matching focus type)
  if (player.civId === 'georgia') {
    const hasMatchCS = player.diplomacyHeld.some(d =>
      d.kind === 'city-state' && CITY_STATE_MAP[d.cityStateId]?.focusType === focusType
    );
    if (hasMatchCS) {
      idx += 1;
      bonuses.push('喬治亞團結之力 +1 槽');
    }
  }

  // 3. Taj Mahal (+1 slot per controlled World Wonder matching focus type)
  if (hasWonder(player, 'taj_mahal')) {
    const matchingWonders = player.wonders.filter(wid => {
      const w = WONDER_MAP[wid];
      return w && WONDER_TYPES[w.type]?.focusType === focusType;
    }).length;
    if (matchingWonders > 0) {
      idx += matchingWonders;
      bonuses.push(`泰姬瑪哈陵 +${matchingWonders} 槽`);
    }
  }

  // 4. Machu Picchu (Base game only: original slot 0 or 1 -> +2 slots)
  if (hasWonder(player, 'machu_picchu') && info.index <= 1) {
    idx += 2;
    bonuses.push('馬丘比丘 +2 槽');
  }

  const clampedIdx = Math.min(strengths.length - 1, Math.max(0, idx));
  return {
    baseIndex: info.index,
    slotIndex: clampedIdx,
    strength: strengths[clampedIdx],
    bonuses,
  };
}

// Effective Terrain Difficulty (handles Natural Wonder=5, Fort=3, Japan Divine Wind=3 on coastal/edge desert/mountain)
export function getEffectiveTerrainDifficulty(state, playerId, key) {
  const hex = state.map.hexes[key];
  if (!hex) return 99;
  if (hex.naturalWonderId) return 5;
  if (hex.isFort) return 3;
  if (hex.cityStateId) return 2; // Official Rulebook: all city-states have terrain difficulty 2
  let diff = TERRAINS[hex.terrain]?.difficulty ?? 1;

  const player = playerId !== null && playerId !== undefined ? state.players[playerId] : null;
  if (
    player &&
    player.civId === 'japan' &&
    state.activePlayerIndex === playerId &&
    (hex.terrain === 'desert' || hex.terrain === 'mountain') &&
    isAdjacentToWaterOrEdge(state.map.hexes, key)
  ) {
    diff = 3;
  }
  return diff;
}

export function isFriendlyHex(hex, playerId) {
  return hex.cityOwner === playerId || hex.controlOwner === playerId;
}

export function isRivalHex(hex, playerId) {
  return (hex.cityOwner !== null && hex.cityOwner !== playerId) ||
         (hex.controlOwner !== null && hex.controlOwner !== playerId);
}

export function getArmiesAtHex(state, key) {
  const list = [];
  for (const p of state.players) {
    p.armies.forEach((a, idx) => {
      if (a.hexKey === key) list.push({ playerId: p.id, armyIndex: idx, army: a });
    });
  }
  return list;
}

export function getCaravansAtHex(state, key) {
  const list = [];
  for (const p of state.players) {
    p.caravans.forEach((c, idx) => {
      if (c.hexKey === key) list.push({ playerId: p.id, caravanIndex: idx, caravan: c });
    });
  }
  return list;
}

export function hasRivalArmyAtHex(state, key, playerId) {
  return getArmiesAtHex(state, key).some(a => a.playerId !== playerId);
}

export function hasFriendlyArmyAtHex(state, key, playerId) {
  return getArmiesAtHex(state, key).some(a => a.playerId === playerId);
}

export function getPlayerCities(state, playerId) {
  return Object.values(state.map.hexes).filter(h => h.cityOwner === playerId);
}

export function isCityMature(state, cityHexKey) {
  const hex = state.map.hexes[cityHexKey];
  if (!hex || hex.cityOwner === null) return false;
  const owner = state.players[hex.cityOwner];
  const sydney = hasWonder(owner, 'sydney_opera_house');

  for (const n of hexNeighbors(hex.q, hex.r)) {
    const nh = state.map.hexes[n.key];
    if (!nh) continue; // edge of map doesn't block maturity!
    if (nh.terrain === 'water') continue;
    if (nh.controlOwner === owner.id) continue;
    if (sydney && nh.controlOwner !== null) continue;
    return false;
  }
  return true;
}

export function getPlayerMatureCities(state, playerId) {
  return getPlayerCities(state, playerId).filter(h => isCityMature(state, h.key));
}

export function getPlayerFriendlyHexes(state, playerId) {
  return Object.values(state.map.hexes).filter(h => isFriendlyHex(h, playerId));
}

export function getPlayerCapitalHex(state, playerId) {
  return Object.values(state.map.hexes).find(h => h.capitalOwner === playerId) || null;
}

export function addTradeToken(state, playerId, focusType, count = 1) {
  const player = state.players[playerId];
  const info = getPlayerFocusSlot(player, focusType);
  if (!info || count <= 0) return 0;
  let added = 0;
  for (let i = 0; i < count; i++) {
    if (info.slot.tradeTokens < 3) {
      info.slot.tradeTokens += 1;
      added += 1;
    } else if (hasWonder(player, 'great_zimbabwe') && player.greatZimbabweTokens < 4) {
      player.greatZimbabweTokens += 1;
      added += 1;
    }
  }
  return added;
}

function claimResourceOrNW(state, playerId, hex) {
  const player = state.players[playerId];
  const claimed = [];
  if (hex.resource) {
    player.resources[hex.resource] = (player.resources[hex.resource] || 0) + 1;
    claimed.push({ kind: 'resource', id: hex.resource, name: RESOURCES[hex.resource].name });
    hex.resource = null;
  }
  if (hex.naturalWonderId) {
    const nw = NATURAL_WONDER_MAP[hex.naturalWonderId];
    // Remove from any previous holder if stolen
    for (const p of state.players) {
      p.naturalWonders = p.naturalWonders.filter(n => n.id !== hex.naturalWonderId);
    }
    const entry = {
      id: nw.id,
      resource: nw.resource,
      spentThisTurn: false,
      onFocusType: player.civId === 'america' ? player.focusRow[player.focusRow.length - 1].type : null,
    };
    player.naturalWonders.push(entry);
    claimed.push({ kind: 'natural_wonder', id: nw.id, name: nw.name });
  }
  return claimed;
}

// Official Rulebook: If a barbarian destroyed a city with a World Wonder, the wonder token remains
// on the hex and is claimed by the next player to place a control token or build a city there.
function claimOrphanedWonder(state, playerId, hex) {
  if (!hex || !hex.wonderId) return null;
  const alreadyOwned = state.players.some(p => p.wonders.includes(hex.wonderId));
  if (alreadyOwned) return null;
  const player = state.players[playerId];
  player.wonders.push(hex.wonderId);
  const wName = WONDER_MAP[hex.wonderId]?.name || hex.wonderId;
  pushLog(state, player.name, 'wonder', `重新佔領荒廢奇觀遺址，獲得【${wName}】控制權！`);
  return hex.wonderId;
}

// =========================================================================
// LEGAL TARGET CALCULATORS (Shared by UI Highlights + AI + Validator!)
// =========================================================================

export function isLegalControlTokenSpace(state, playerId, key, maxDifficulty, {
  adjacentToAnyFriendly = false,
  ignoreAdjacency = false,
  allowHillOnly = false,
  allowMountainOnly = false,
} = {}) {
  const hex = state.map.hexes[key];
  if (!hex) return { ok: false, reason: '此座標不在地圖上。' };
  if (hex.terrain === 'water') return { ok: false, reason: '無法在水域格放置控制標記。' };
  if (hex.isFort) return { ok: false, reason: '無法在堡壘格放置控制標記。' };
  if (hex.cityOwner !== null) return { ok: false, reason: '此格已有城市。' };
  if (hex.cityStateId) return { ok: false, reason: '此格為城邦，無法放置控制標記。' };
  if (hex.controlOwner !== null) return { ok: false, reason: '此格已有控制標記或行政區。' };
  if (hex.barbarianLetter) return { ok: false, reason: '此格有蠻族佔據，必須先由軍隊清除。' };
  if (hasRivalArmyAtHex(state, key, playerId)) return { ok: false, reason: '此格有敵方軍隊駐守，無法放置控制標記。' };
  if (allowHillOnly && hex.terrain !== 'hills') return { ok: false, reason: '巨石陣連鎖僅限丘陵格。' };
  if (allowMountainOnly && hex.terrain !== 'mountain') return { ok: false, reason: '僅限山脈格。' };

  const diff = getEffectiveTerrainDifficulty(state, playerId, key);
  if (diff > maxDifficulty) {
    return { ok: false, reason: `地形難度 ${diff}（${TERRAINS[hex.terrain].name}）超過目前焦點槽位強度 ${maxDifficulty}。` };
  }

  if (!ignoreAdjacency) {
    const player = state.players[playerId];
    const chichenForest = hasWonder(player, 'chichen_itza') && hex.terrain === 'forest';
    if (!chichenForest) {
      const neighbors = hexNeighbors(hex.q, hex.r).map(n => state.map.hexes[n.key]).filter(Boolean);
      const validAdj = adjacentToAnyFriendly
        ? neighbors.some(nh => isFriendlyHex(nh, playerId))
        : neighbors.some(nh => nh.cityOwner === playerId);
      if (!validAdj) {
        return {
          ok: false,
          reason: adjacentToAnyFriendly
            ? '必須與你的任一領土格（城市或控制標記）相鄰。'
            : '必須與你的城市相鄰（升級至等級 III 文化卡後可擴展至相鄰己方領土）。',
        };
      }
    }
  }

  return { ok: true, reason: '' };
}

export function getLegalCultureTargets(state, playerId, effectiveStrength, card) {
  const adjacentToAnyFriendly = !!card.effect?.adjacentToAnyFriendly;
  const legalKeys = [];
  for (const key of Object.keys(state.map.hexes)) {
    if (isLegalControlTokenSpace(state, playerId, key, effectiveStrength, { adjacentToAnyFriendly }).ok) {
      legalKeys.push(key);
    }
  }
  return legalKeys;
}

export function isLegalCitySpace(state, playerId, key, maxDifficulty, maxRange, {
  canCountThroughWater = false,
  ignoreRange = false,
  edgeOnly = false,
} = {}) {
  const hex = state.map.hexes[key];
  if (!hex) return { ok: false, reason: '此座標不在地圖上。' };
  if (hex.terrain === 'water') return { ok: false, reason: '無法在水域格建造城市。' };
  if (hex.isFort) return { ok: false, reason: '堡壘須由軍隊攻佔，無法直接建造城市。' };
  if (hex.cityOwner !== null) return { ok: false, reason: '此格已有城市。' };
  if (hex.cityStateId) return { ok: false, reason: '此格為城邦，無法建造城市。' };
  if (hex.barbarianLetter) return { ok: false, reason: '此格有蠻族佔據。' };
  if (hex.controlOwner !== null && hex.controlOwner !== playerId) return { ok: false, reason: '此格為敵方控制標記。' };
  if (hex.district) return { ok: false, reason: '無法在已有行政區的格子建城。' };
  if (hasRivalArmyAtHex(state, key, playerId)) return { ok: false, reason: '此格有敵方軍隊駐守。' };
  if (edgeOnly && !isMapEdgeHex(state.map.hexes, key)) return { ok: false, reason: '此效果限定於地圖邊緣格。' };

  // Cannot build adjacent to any city, city-state, or fort
  for (const n of hexNeighbors(hex.q, hex.r)) {
    const nh = state.map.hexes[n.key];
    if (!nh) continue;
    if (nh.cityOwner !== null) return { ok: false, reason: '不可與任何現有城市相鄰建城。' };
    if (nh.cityStateId) return { ok: false, reason: '不可與城邦相鄰建城。' };
    if (nh.isFort) return { ok: false, reason: '不可與堡壘相鄰建城。' };
  }

  const diff = getEffectiveTerrainDifficulty(state, playerId, key);
  if (diff > maxDifficulty) {
    return { ok: false, reason: `地形難度 ${diff}（${TERRAINS[hex.terrain].name}）超過目前工業槽位強度 ${maxDifficulty}。` };
  }

  if (!ignoreRange) {
    const player = state.players[playerId];
    if (hasWonder(player, 'great_lighthouse') && isMapEdgeHex(state.map.hexes, key)) {
      return { ok: true, reason: '' };
    }
    const friendlyKeys = getPlayerFriendlyHexes(state, playerId).map(h => h.key);
    const bfs = bfsReachable(state.map.hexes, friendlyKeys, maxRange, {
      canEnter: (nk) => {
        const nh = state.map.hexes[nk];
        if (!nh) return false;
        if (nh.barbarianLetter) return false;
        if (isRivalHex(nh, playerId)) return false;
        if (nh.terrain === 'water') return canCountThroughWater;
        return getEffectiveTerrainDifficulty(state, playerId, nk) <= maxDifficulty;
      },
    });
    if (!bfs.dist.has(key)) {
      return { ok: false, reason: `超出距己方領土 ${maxRange} 格合法路徑（不可穿越敵方領土、蠻族、高難度地形${canCountThroughWater ? '' : '或水域'}）。` };
    }
  }

  return { ok: true, reason: '' };
}

export function getLegalCityTargets(state, playerId, effectiveStrength, card) {
  const player = state.players[playerId];
  if (player.citiesSupply <= 0) return [];
  const range = card.effect?.cityRange || 2;
  const canCountThroughWater = !!card.effect?.cityCountWater;
  const legalKeys = [];
  for (const key of Object.keys(state.map.hexes)) {
    if (isLegalCitySpace(state, playerId, key, effectiveStrength, range, { canCountThroughWater }).ok) {
      legalKeys.push(key);
    }
  }
  return legalKeys;
}

export function getLegalWonderOptions(state, playerId, effectiveStrength, card, tradeTokensSpent = 0, useCityStateToken = false, selectedResources = null) {
  const player = state.players[playerId];
  const openCities = getPlayerCities(state, playerId).filter(h => !h.wonderId);
  // Antananarivo allows building wonder in its city-state hex!
  if (hasCityStateDiplomacy(player, 'cs_antananarivo')) {
    const antHex = Object.values(state.map.hexes).find(h => h.cityStateId === 'cs_antananarivo' && !h.wonderId);
    if (antHex) openCities.push(antHex);
  }

  const indSlot = getPlayerFocusSlot(player, 'industry')?.slot;
  let baseProd = effectiveStrength + (card.effect?.wonderProdBonus || 0) + tradeTokensSpent + getCityStateTokenBonus(indSlot, useCityStateToken);
  if (card.effect?.wonderProdPerDistrict) {
    baseProd += player.districtsBuilt.length * card.effect.wonderProdPerDistrict;
  }
  if (hasCityStateDiplomacy(player, 'cs_brussels')) baseProd += 1;

  const perResValue = 2 + (card.effect?.extraProdPerResource || 0);

  return ['cultural', 'economic', 'scientific', 'military'].map(type => {
    const slot = state.wonderMarket[type];
    if (!slot) return { type, wonder: null, canBuild: false, reason: '此類型奇觀已全部建成。' };
    const wonder = WONDER_MAP[slot.wonderId];
    const discount = (slot.discountTokens || 0) + (player.civId === 'egypt' ? 1 : 0);
    const effectiveCost = Math.max(1, wonder.cost - discount);

    // Count max eligible resources player owns (regular + unspent natural wonders)
    const eligibleResPool = [];
    for (const rId of wonder.resources) {
      const qty = player.resources[rId] || 0;
      for (let i = 0; i < qty; i++) eligibleResPool.push({ kind: 'resource', resource: rId });
      for (const nw of player.naturalWonders) {
        if (nw.resource === rId && !nw.spentThisTurn) {
          eligibleResPool.push({ kind: 'natural_wonder', id: nw.id, resource: rId });
        }
      }
    }

    const resCountUsed = selectedResources
      ? selectedResources.filter(r => wonder.resources.includes(r.resource)).length
      : eligibleResPool.length;
    const maxProd = baseProd + resCountUsed * perResValue;

    const needsOpenCity = wonder.id !== 'amundsen_scott';
    let canBuild = true;
    let reason = '';
    if (needsOpenCity && openCities.length === 0) {
      canBuild = false;
      reason = '你所有城市皆已擁有奇觀，須先建造新城市。';
    } else if (maxProd < effectiveCost) {
      canBuild = false;
      reason = `產能不足（目前最大 ${maxProd} / 需要 ${effectiveCost}）。`;
    }

    return {
      type,
      wonder,
      cost: effectiveCost,
      baseCost: wonder.cost,
      discount,
      baseProd,
      perResValue,
      maxProd,
      eligibleResPool,
      openCities: openCities.map(c => c.key),
      canBuild,
      reason,
    };
  });
}

export function getLegalDistrictTargets(state, playerId, effectiveStrength, card) {
  const player = state.players[playerId];
  const availableDistricts = DISTRICTS.filter(d => !player.districtsBuilt.includes(d.id));
  if (availableDistricts.length === 0) return { legalKeys: [], availableDistricts: [] };

  const range = card.effect?.districtRange || 1;
  const cities = getPlayerCities(state, playerId);
  const legalKeys = [];

  for (const hex of Object.values(state.map.hexes)) {
    if (hex.terrain === 'water' || hex.isFort || hex.cityOwner !== null || hex.cityStateId || hex.barbarianLetter) continue;
    if (hex.district) continue;
    if (hex.controlOwner !== null && hex.controlOwner !== playerId) continue; // can replace OWN control token!
    if (hasRivalArmyAtHex(state, hex.key, playerId)) continue;

    const diff = getEffectiveTerrainDifficulty(state, playerId, hex.key);
    if (diff > effectiveStrength) continue;

    const withinCity = cities.some(c => hexDistance(c, hex) <= range);
    if (!withinCity) continue;
    legalKeys.push(hex.key);
  }
  return { legalKeys, availableDistricts };
}

export function getLegalReinforceTargets(state, playerId) {
  return Object.values(state.map.hexes)
    .filter(h => h.controlOwner === playerId && !h.reinforced)
    .map(h => h.key);
}

// Can a caravan or army explore from hexKey?
// Rulebook p. 12: "if that figure is in a space on the edge of the map and on a tile with a capital city"
export function canExploreFromHex(state, key) {
  if (state.ruleset !== 'terra-incognita') return false;
  if (state.map.tileStack.length === 0) return false;
  const hex = state.map.hexes[key];
  if (!hex) return false;
  if (!hex.isCapitalTile) return false;
  if (!isMapEdgeHex(state.map.hexes, key)) return false;
  return true;
}

export function getUnitStartHexes(state, playerId, unitHexKey, { isCaravan = false } = {}) {
  if (unitHexKey) return [unitHexKey];
  const player = state.players[playerId];
  if (isCaravan && player.civId === 'rome') {
    return getPlayerCities(state, playerId).map(h => h.key);
  }
  const starts = new Set();
  const cap = getPlayerCapitalHex(state, playerId);
  if (cap) starts.add(cap.key);
  for (const mc of getPlayerMatureCities(state, playerId)) starts.add(mc.key);
  return [...starts];
}

export function getLegalCaravanMoves(state, playerId, caravanIndex, effectiveStrength, card, extraMoves = 0) {
  const player = state.players[playerId];
  const caravan = player.caravans[caravanIndex];
  if (!caravan || caravan.movedThisTurn) {
    return { reachable: [], tradeTargets: [], explorableKeys: [], dist: new Map(), getPath: () => null };
  }

  let range = (card.effect?.moveRange || 3) + extraMoves;
  if (hasWonder(player, 'colossus')) range += 3;
  if (hasCityStateDiplomacy(player, 'cs_carthage')) range += 1;

  const canWater =
    !!card.effect?.canCrossWater ||
    (card.effect?.canCrossWaterMinSlot && effectiveStrength >= card.effect.canCrossWaterMinSlot) ||
    player.civId === 'indonesia';

  const startKeys = getUnitStartHexes(state, playerId, caravan.hexKey, { isCaravan: true });

  // Indonesia Jongs: edge water hexes are adjacent to each other for caravans!
  const edgeWaterKeys = player.civId === 'indonesia'
    ? Object.values(state.map.hexes).filter(h => h.terrain === 'water' && isMapEdgeHex(state.map.hexes, h.key)).map(h => h.key)
    : [];

  const tradedThisTurn = new Set(player.tradedTargetsThisTurn || []);

  const bfs = bfsReachable(state.map.hexes, startKeys, range, {
    canEnter: (nk) => {
      const nh = state.map.hexes[nk];
      if (!nh) return false;
      if (nh.barbarianLetter) return false;
      if (nh.terrain === 'water') return canWater;
      // Official Rulebook: Caravans must obey terrain difficulty (City-States = 2, Rival Cities = hex terrain)
      return getEffectiveTerrainDifficulty(state, playerId, nk) <= effectiveStrength;
    },
    canPassThrough: (nk) => {
      // Official Rulebook: Caravans stop upon entering a City-State or Rival City and cannot pass through
      const nh = state.map.hexes[nk];
      if (!nh) return false;
      if (nh.cityStateId) return false;
      if (nh.cityOwner !== null && nh.cityOwner !== playerId) return false;
      return true;
    },
    extraNeighbors: player.civId === 'indonesia'
      ? (k) => (state.map.hexes[k]?.terrain === 'water' && isMapEdgeHex(state.map.hexes, k) ? edgeWaterKeys : [])
      : null,
  });

  const reachable = [];
  const tradeTargets = [];
  const explorableKeys = [];

  for (const [k, d] of bfs.dist.entries()) {
    if (d === 0 && !caravan.hexKey) continue;
    const h = state.map.hexes[k];
    const isTradeDest = !!h.cityStateId || (h.cityOwner !== null && h.cityOwner !== playerId);
    if (isTradeDest) {
      // Official Rulebook p. 18: max 1 caravan to the same city or city-state per turn
      if (d > 0 && !tradedThisTurn.has(k)) {
        tradeTargets.push(k);
        reachable.push(k);
      }
    } else if (d > 0) {
      reachable.push(k);
    }
    if (d < range && !caravan.exploredThisTurn && canExploreFromHex(state, k)) {
      explorableKeys.push(k);
    }
  }

  return { reachable, tradeTargets, explorableKeys, dist: bfs.dist, getPath: bfs.getPath, maxRange: range };
}

export function isHostileSpaceForArmy(state, playerId, key) {
  const h = state.map.hexes[key];
  if (!h) return false;
  if (h.barbarianLetter) return true;
  if (h.cityStateId) return true;
  if (h.isFort && h.cityOwner === null) return true;
  if (isRivalHex(h, playerId)) return true;
  if (hasRivalArmyAtHex(state, key, playerId)) return true;
  if (getCaravansAtHex(state, key).some(c => c.playerId !== playerId)) return true;
  return false;
}

export function getAttackableTargetsInHex(state, playerId, key) {
  const h = state.map.hexes[key];
  if (!h) return [];
  // Rulebook p. 10: "If an army attacks a space with a barbarian, the barbarian must be the target."
  if (h.barbarianLetter) {
    return [{ kind: 'barbarian', label: `蠻族 (${h.barbarianLetter})`, ownerId: null }];
  }
  const targets = [];
  if (h.cityStateId) {
    const cs = CITY_STATE_MAP[h.cityStateId];
    targets.push({ kind: 'city_state', label: `城邦：${cs.name}`, ownerId: null, cityStateId: h.cityStateId });
  }
  if (h.isFort && h.cityOwner === null) {
    targets.push({ kind: 'fort', label: '未佔領堡壘（防禦 +6）', ownerId: null });
  }
  if (h.cityOwner !== null && h.cityOwner !== playerId) {
    const owner = state.players[h.cityOwner];
    targets.push({
      kind: h.capitalOwner === h.cityOwner ? 'capital' : 'city',
      label: `${owner.name} 的${h.capitalOwner === h.cityOwner ? '首都' : '城市'}`,
      ownerId: h.cityOwner,
    });
  }
  if (h.controlOwner !== null && h.controlOwner !== playerId) {
    const owner = state.players[h.controlOwner];
    const kindLabel = h.district ? `${DISTRICT_MAP[h.district.type].name}行政區` : (h.reinforced ? '強化控制標記' : '控制標記');
    targets.push({
      kind: h.district ? 'district' : 'control',
      label: `${owner.name} 的${kindLabel}`,
      ownerId: h.controlOwner,
    });
  }
  for (const ra of getArmiesAtHex(state, key)) {
    if (ra.playerId !== playerId) {
      targets.push({ kind: 'army', label: `${state.players[ra.playerId].name} 的軍隊`, ownerId: ra.playerId, armyIndex: ra.armyIndex });
    }
  }
  for (const rc of getCaravansAtHex(state, key)) {
    if (rc.playerId !== playerId) {
      targets.push({ kind: 'caravan', label: `${state.players[rc.playerId].name} 的商隊`, ownerId: rc.playerId, caravanIndex: rc.caravanIndex });
    }
  }
  return targets;
}

export function getLegalArmyMoves(state, playerId, armyIndex, effectiveStrength, card) {
  const player = state.players[playerId];
  const army = player.armies[armyIndex];
  if (!army || army.movedThisTurn) {
    return { reachable: [], attackKeys: [], explorableKeys: [], dist: new Map(), getPath: () => null };
  }

  const range = card.effect?.moveRange || 3;
  const ignoreTerrain = !!card.effect?.ignoreTerrain;
  const canWater = !!card.effect?.canCrossWater || player.civId === 'indonesia';
  const akkadPass = hasCityStateDiplomacy(player, 'cs_akkad');
  const startKeys = getUnitStartHexes(state, playerId, army.hexKey, { isCaravan: false });

  const bfs = bfsReachable(state.map.hexes, startKeys, range, {
    canEnter: (nk) => {
      const nh = state.map.hexes[nk];
      if (!nh) return false;
      if (nh.terrain === 'water') return canWater;
      if (ignoreTerrain) return true;
      return getEffectiveTerrainDifficulty(state, playerId, nk) <= effectiveStrength;
    },
    canPassThrough: (nk) => {
      // Entering hostile space stops movement (except Akkad lets army pass through pure rival control tokens)
      if (!isHostileSpaceForArmy(state, playerId, nk)) return true;
      const h = state.map.hexes[nk];
      if (
        akkadPass &&
        !h.barbarianLetter && !h.cityStateId && !(h.isFort && h.cityOwner === null) &&
        h.cityOwner === null && !hasRivalArmyAtHex(state, nk, playerId)
      ) {
        return true;
      }
      return false;
    },
  });

  const reachable = [];
  const attackKeys = [];
  const explorableKeys = [];

  for (const [k, d] of bfs.dist.entries()) {
    if (d === 0 && !army.hexKey) continue;
    if (d > 0) {
      reachable.push(k);
      if (isHostileSpaceForArmy(state, playerId, k)) attackKeys.push(k);
    }
    if (d < range && !army.exploredThisTurn && canExploreFromHex(state, k) && !isHostileSpaceForArmy(state, playerId, k)) {
      explorableKeys.push(k);
    }
  }

  return { reachable, attackKeys, explorableKeys, dist: bfs.dist, getPath: bfs.getPath, maxRange: range };
}

// Base Game direct attack targets (range from any friendly space)
export function getBaseMilitaryAttackTargets(state, playerId, card) {
  const player = state.players[playerId];
  const range = hasWonder(player, 'pentagon') ? 99 : (card.effect?.baseAttackRange || 2);
  const friendlyKeys = getPlayerFriendlyHexes(state, playerId).map(h => h.key);
  const bfs = bfsReachable(state.map.hexes, friendlyKeys, range, {
    canEnter: (nk) => {
      const nh = state.map.hexes[nk];
      return !!nh && nh.terrain !== 'water';
    },
    canPassThrough: (nk) => {
      const nh = state.map.hexes[nk];
      return !nh.barbarianLetter && !isRivalHex(nh, playerId) && !nh.cityStateId;
    },
  });
  const attackKeys = [];
  for (const [k, d] of bfs.dist.entries()) {
    if (d > 0 && isHostileSpaceForArmy(state, playerId, k)) attackKeys.push(k);
  }
  return attackKeys;
}

// =========================================================================
// COMBAT VALUE PREVIEW & SETTLEMENT (Official TI Rulebook p. 10, 16)
// =========================================================================

export function computeCombatPreview(state, attackerId, targetHexKey, targetKind, effectiveStrength, militaryCard) {
  const attacker = state.players[attackerId];
  const hex = state.map.hexes[targetHexKey];
  const targets = getAttackableTargetsInHex(state, attackerId, targetHexKey);
  const targetObj = targets.find(t => t.kind === targetKind) || targets[0];
  if (!hex || !targetObj) return null;

  const defenderId = targetObj.ownerId;
  const defender = defenderId !== null && defenderId !== undefined ? state.players[defenderId] : null;

  // --- Attacker Bonuses ---
  let atkBase = effectiveStrength;
  const atkNotes = [`軍事槽位 +${effectiveStrength}`];

  if (militaryCard?.effect?.combatBonus) {
    atkBase += militaryCard.effect.combatBonus;
    atkNotes.push(`${militaryCard.name} +${militaryCard.effect.combatBonus}`);
  }
  if (targetObj.kind === 'barbarian' && militaryCard?.effect?.vsBarbBonus) {
    atkBase += militaryCard.effect.vsBarbBonus;
    atkNotes.push(`對蠻族專精 +${militaryCard.effect.vsBarbBonus}`);
  }
  if (attacker.civId === 'scythia' && (hex.terrain === 'grassland' || hex.terrain === 'hills')) {
    atkBase += 3;
    atkNotes.push('斯基泰草原民族 +3');
  }
  if (attacker.civId === 'ottoman' && defender && hasIbrahim(defender)) {
    atkBase += 2;
    atkNotes.push('大維齊爾（易卜拉欣）+2');
  }
  if (hasWonder(attacker, 'alhambra')) { atkBase += 2; atkNotes.push('阿爾罕布拉宮 +2'); }
  if (hasWonder(attacker, 'terracotta_army')) { atkBase += 2; atkNotes.push('兵馬俑 +2'); }
  if (hasWonder(attacker, 'pentagon')) { atkBase += 2; atkNotes.push('五角大廈 +2'); }
  if (hasWonder(attacker, 'big_ben')) {
    const adjCaravans = hexNeighbors(hex.q, hex.r).filter(n =>
      getCaravansAtHex(state, n.key).some(c => c.playerId === attackerId)
    ).length;
    if (adjCaravans > 0) {
      atkBase += adjCaravans * 2;
      atkNotes.push(`大笨鐘（${adjCaravans} 商隊）+${adjCaravans * 2}`);
    }
  }
  if (hasWonder(attacker, 'kremlin') && defender) {
    const myReinf = Object.values(state.map.hexes).filter(h => h.controlOwner === attackerId && h.reinforced).length;
    const enemyReinf = Object.values(state.map.hexes).filter(h => h.controlOwner === defenderId && h.reinforced).length;
    if (myReinf > enemyReinf) {
      atkBase += 4;
      atkNotes.push('克里姆林宮 +4');
    }
  }
  if (hasCityStateDiplomacy(attacker, 'cs_kabul')) {
    const kb = targetObj.kind === 'barbarian' ? 2 : 1;
    atkBase += kb;
    atkNotes.push(`喀布爾外交 +${kb}`);
  }
  const jointWars = attacker.diplomacyHeld.filter(d =>
    d.kind === 'player' && d.cardId === 'dip_joint_war' && d.fromPlayerId !== defenderId
  ).length;
  if (jointWars > 0) {
    atkBase += jointWars * 2;
    atkNotes.push(`聯合戰爭 ×${jointWars} +${jointWars * 2}`);
  }

  // --- Defender Bonuses ---
  let defBase = 0;
  const defNotes = [];
  const rawTerrainDiff = hex.naturalWonderId ? 5 : hex.isFort ? 3 : (TERRAINS[hex.terrain]?.difficulty ?? 1);

  if (targetObj.kind === 'fort') {
    defBase = 6;
    defNotes.push('未佔領堡壘防禦 +6');
  } else if (targetObj.kind === 'city_state') {
    defBase = 8;
    defNotes.push('城邦防禦 +8');
  } else if (targetObj.kind === 'barbarian') {
    defBase = rawTerrainDiff;
    defNotes.push(`地形（${TERRAINS[hex.terrain].name}）+${rawTerrainDiff}`);
  } else if (defender) {
    const perReinforced = Math.max(
      0,
      (defender.civId === 'china' ? 2 : 1) - (militaryCard?.effect?.reduceEnemyReinforcedBy || 0)
    );

    if (targetObj.kind === 'army' || targetObj.kind === 'caravan') {
      defBase += rawTerrainDiff;
      defNotes.push(`地形 +${rawTerrainDiff}`);
    } else if (targetObj.kind === 'control' || targetObj.kind === 'district') {
      defBase += rawTerrainDiff;
      defNotes.push(`地形 +${rawTerrainDiff}`);
      if (hex.reinforced) {
        defBase += perReinforced;
        defNotes.push(`自身強化 +${perReinforced}`);
      }
      const adjReinf = hexNeighbors(hex.q, hex.r)
        .filter(n => state.map.hexes[n.key]?.controlOwner === defenderId && state.map.hexes[n.key]?.reinforced).length;
      if (adjReinf > 0) {
        defBase += adjReinf * perReinforced;
        defNotes.push(`相鄰強化標記 ×${adjReinf} +${adjReinf * perReinforced}`);
      }
    } else if (targetObj.kind === 'city' || targetObj.kind === 'capital') {
      defBase += rawTerrainDiff * 2;
      defNotes.push(`城市地形加倍 +${rawTerrainDiff * 2}`);
      const adjReinf = hexNeighbors(hex.q, hex.r)
        .filter(n => state.map.hexes[n.key]?.controlOwner === defenderId && state.map.hexes[n.key]?.reinforced).length;
      if (adjReinf > 0) {
        defBase += adjReinf * perReinforced;
        defNotes.push(`相鄰強化標記 ×${adjReinf} +${adjReinf * perReinforced}`);
      }
    }

    // Friendly army in space other than defender itself (+2)
    const defArmiesHere = getArmiesAtHex(state, targetHexKey).filter(a => a.playerId === defenderId);
    const otherArmiesCount = targetObj.kind === 'army' ? defArmiesHere.length - 1 : defArmiesHere.length;
    if (otherArmiesCount > 0) {
      defBase += 2;
      defNotes.push('同格駐軍協防 +2');
    }

    // Leader / Wonder / Diplomacy bonuses
    if (defender.civId === 'scythia' && (hex.terrain === 'grassland' || hex.terrain === 'hills')) {
      defBase += 3;
      defNotes.push('斯基泰草原民族 +3');
    }
    if (defender.civId === 'ottoman' && hasIbrahim(attacker)) {
      defBase += 2;
      defNotes.push('大維齊爾 +2');
    }
    if (hasWonder(defender, 'alhambra')) { defBase += 2; defNotes.push('阿爾罕布拉宮 +2'); }
    if (hasWonder(defender, 'petra')) { defBase += 2; defNotes.push('佩特拉古城 +2'); }
    if (hasWonder(defender, 'ruhr_valley')) { defBase += 5; defNotes.push('魯爾山谷 +5'); }
    if (hasWonder(defender, 'huey_teocalli')) {
      const adjWater = hexNeighbors(hex.q, hex.r).filter(n => state.map.hexes[n.key]?.terrain === 'water').length;
      if (adjWater > 0) { defBase += adjWater; defNotes.push(`休伊神廟水域 +${adjWater}`); }
    }
    if (hasWonder(defender, 'big_ben')) {
      const adjC = hexNeighbors(hex.q, hex.r).filter(n =>
        getCaravansAtHex(state, n.key).some(c => c.playerId === defenderId)
      ).length;
      if (adjC > 0) { defBase += adjC * 2; defNotes.push(`大笨鐘 +${adjC * 2}`); }
    }
    const nonAgg = defender.diplomacyHeld.filter(d =>
      d.kind === 'player' && d.cardId === 'dip_non_aggression' && d.fromPlayerId !== attackerId
    ).length;
    if (nonAgg > 0) { defBase += nonAgg * 2; defNotes.push(`互不侵犯條約 +${nonAgg * 2}`); }
  }

  // Exact win probability for attacker (1d6 + atkBase > 1d6 + defBase; defender wins ties!)
  let wins = 0;
  for (let a = 1; a <= 6; a++) {
    for (let d = 1; d <= 6; d++) {
      if (a + atkBase > d + defBase) wins++;
    }
  }
  const winProb = Math.round((wins / 36) * 100);

  return {
    targetObj,
    atkBase,
    atkNotes,
    defBase,
    defNotes,
    winProb,
  };
}

// =========================================================================
// FOCUS CARD RESET & TURN FLOW
// =========================================================================

export function resetFocusCard(state, playerId, focusType) {
  const player = state.players[playerId];
  const idx = player.focusRow.findIndex(s => s.type === focusType);
  if (idx === -1) return;
  const [chosen] = player.focusRow.splice(idx, 1);
  chosen.cityStateUsedThisTurn = false;
  player.focusRow.unshift(chosen); // Placed in leftmost '1' slot!
}

function getCityStateTokenBonus(slot, useCityStateToken) {
  if (!slot || slot.cityStateUsedThisTurn || !slot.cityStateTokens?.length) return 0;
  if (!useCityStateToken) return 0;
  // Official Rulebook: Each city-state token on a card may be used once per turn (+1 each)
  return typeof useCityStateToken === 'number'
    ? Math.min(slot.cityStateTokens.length, Math.max(0, useCityStateToken))
    : slot.cityStateTokens.length;
}

function consumeFocusTokens(state, playerId, focusType, tradeTokensSpent, useCityStateToken, palenqueResourcesSpent = 0) {
  const player = state.players[playerId];
  const info = getPlayerFocusSlot(player, focusType);
  if (!info) return 0;
  const spent = Math.min(info.slot.tradeTokens, Math.max(0, tradeTokensSpent || 0));
  info.slot.tradeTokens -= spent;
  let csBonus = 0;
  if (useCityStateToken && info.slot.cityStateTokens.length > 0 && !info.slot.cityStateUsedThisTurn) {
    csBonus = getCityStateTokenBonus(info.slot, useCityStateToken);
    info.slot.cityStateUsedThisTurn = true;
  }
  // Palenque City-State Diplomacy: may spend non-natural-wonder resources as trade tokens
  let palBonus = 0;
  if (palenqueResourcesSpent > 0 && hasCityStateDiplomacy(player, 'cs_palenque')) {
    let left = palenqueResourcesSpent;
    for (const rId of Object.keys(player.resources)) {
      while (left > 0 && player.resources[rId] > 0) {
        player.resources[rId] -= 1;
        palBonus += 1;
        left -= 1;
      }
    }
  }
  return csBonus + palBonus;
}

// =========================================================================
// RESOLVE FOCUS CARDS (ALL 6 TYPES)
// =========================================================================

export function resolveCultureAction(state, playerId, {
  targets = [],
  tradeTokensSpent = 0,
  useCityStateToken = false,
  convertRivalKey = null,
  radioCityKey = null,
  overrideSlotIndex = null,
  skipReset = false,
} = {}) {
  const player = state.players[playerId];
  const info = getPlayerFocusSlot(player, 'culture');
  const card = info.card;
  const eff = getEffectiveSlot(state, playerId, 'culture', overrideSlotIndex);

  // Calculate max tokens allowed
  const csBonus = getCityStateTokenBonus(info.slot, useCityStateToken);
  let maxTokens = (card.effect?.tokens || 2) + tradeTokensSpent + csBonus;
  if (card.effect?.bonusTokenMinSlot && eff.strength >= card.effect.bonusTokenMinSlot) maxTokens += 1;
  const hasKumasi = hasCityStateDiplomacy(player, 'cs_kumasi');
  let kumasiBonusUsed = false;
  if (player.civId === 'france' && player.wonders.length > 0) {
    const maxEraOrder = Math.max(...player.wonders.map(wid => WONDER_ERAS[WONDER_MAP[wid]?.era]?.order || 0));
    maxTokens += maxEraOrder; // Ancient=1, Medieval=2, Modern=3!
  }

  consumeFocusTokens(state, playerId, 'culture', tradeTokensSpent, useCityStateToken);

  const placed = [];
  const claimed = [];
  const adjacentToAnyFriendly = !!card.effect?.adjacentToAnyFriendly;
  let hillChainBonus = 0;
  let mountainChainBonus = 0;

  for (const key of targets) {
    const hex = state.map.hexes[key];
    if (!hex) continue;
    const baseCap = maxTokens + hillChainBonus + mountainChainBonus;
    const usingKumasiSlot = placed.length >= baseCap;
    if (usingKumasiSlot) {
      if (!hasKumasi || kumasiBonusUsed) break;
      // Official Kumasi rule: extra control token must be placed on Grassland or Hills
      if (hex.terrain !== 'grassland' && hex.terrain !== 'hills') continue;
    }
    const check = isLegalControlTokenSpace(state, playerId, key, eff.strength, {
      adjacentToAnyFriendly: adjacentToAnyFriendly || placed.length >= maxTokens,
    });
    if (!check.ok) continue;
    if (usingKumasiSlot) kumasiBonusUsed = true;

    // Supply check: if 0 remaining, official rule allows recycling an old unreinforced friendly token
    if (player.controlSupply <= 0) {
      const recycle = Object.values(state.map.hexes).find(h => h.controlOwner === playerId && !h.district && !h.reinforced);
      if (!recycle) break;
      recycle.controlOwner = null;
      player.controlSupply += 1;
    }

    hex.controlOwner = playerId;
    hex.reinforced = false;
    player.controlSupply -= 1;
    placed.push(key);
    claimed.push(...claimResourceOrNW(state, playerId, hex));
    claimOrphanedWonder(state, playerId, hex);

    // Stonehenge: placing on a hill allows chaining to adjacent hills!
    if (hasWonder(player, 'stonehenge') && hex.terrain === 'hills') hillChainBonus += 1;
    // Inca Terrace Farms: placing on a mountain allows chaining to adjacent space!
    if (player.civId === 'inca' && hex.terrain === 'mountain') mountainChainBonus += 1;

    // Cultural Exchange diplomacy card
    if (!player.culturalExchangeUsedThisTurn) {
      const ceCard = player.diplomacyHeld.find(d => d.kind === 'player' && d.cardId === 'dip_cultural_exchange');
      if (ceCard) {
        const adjOwner = hexNeighbors(hex.q, hex.r).some(n => isFriendlyHex(state.map.hexes[n.key] || {}, ceCard.fromPlayerId));
        if (adjOwner) {
          addTradeToken(state, playerId, 'culture', 1);
          player.culturalExchangeUsedThisTurn = true;
        }
      }
    }
  }

  // France Unique Humanism: +1 trade token per mature city
  if (card.effect?.tradePerMatureCity) {
    const matureCount = getPlayerMatureCities(state, playerId).length;
    for (let i = 0; i < matureCount; i++) {
      const targetSlot = player.focusRow[i % player.focusRow.length];
      addTradeToken(state, playerId, targetSlot.type, 1);
    }
  }

  // Mass Media (Lv IV): convert 1 adjacent rival control token
  if (card.effect?.convertRivalToken && convertRivalKey) {
    const rh = state.map.hexes[convertRivalKey];
    if (rh && rh.controlOwner !== null && rh.controlOwner !== playerId && !hasRivalArmyAtHex(state, convertRivalKey, playerId)) {
      const oldOwner = state.players[rh.controlOwner];
      if (rh.district) {
        oldOwner.districtsBuilt = oldOwner.districtsBuilt.filter(d => d !== rh.district.type);
        rh.district = null;
      } else {
        oldOwner.controlSupply += 1;
      }
      rh.controlOwner = playerId;
      rh.reinforced = false;
      player.controlSupply = Math.max(0, player.controlSupply - 1);
      pushLog(state, player.name, 'culture', `透過【${card.name}】和平轉化了 ${oldOwner.name} 的控制標記！`);
    }
  }

  // America Radio (Lv IV Unique): at Slot 5, convert rival non-capital city within 4 spaces without army
  if (card.effect?.radioFlipCityAtSlot5 && eff.strength >= 5 && radioCityKey && player.citiesSupply > 0) {
    const ch = state.map.hexes[radioCityKey];
    if (ch && ch.cityOwner !== null && ch.cityOwner !== playerId && ch.capitalOwner === null && !hasRivalArmyAtHex(state, radioCityKey, playerId)) {
      const oldOwner = state.players[ch.cityOwner];
      oldOwner.citiesSupply += 1;
      if (ch.wonderId) {
        oldOwner.wonders = oldOwner.wonders.filter(w => w !== ch.wonderId);
        player.wonders.push(ch.wonderId);
      }
      ch.cityOwner = playerId;
      player.citiesSupply -= 1;
      pushLog(state, player.name, 'culture', `【廣播電台】文化奇蹟！轉化了 ${oldOwner.name} 的城市！`);
    }
  }

  if (!skipReset) resetFocusCard(state, playerId, 'culture');
  pushLog(state, player.name, 'culture', `結算文化【${card.name}】（強度 ${eff.strength}），放置 ${placed.length} 個控制標記${claimed.length ? `，獲得 ${claimed.map(c => c.name).join('、')}` : ''}。`);
  return { ok: true, placed, claimed, events: [{ type: 'expand', keys: placed }] };
}

export function resolveScienceAction(state, playerId, {
  tradeTokensSpent = 0,
  useCityStateToken = false,
  overrideSlotIndex = null,
  skipReset = false,
} = {}) {
  const player = state.players[playerId];
  const info = getPlayerFocusSlot(player, 'science');
  const card = info.card;
  const eff = getEffectiveSlot(state, playerId, 'science', overrideSlotIndex);

  let steps = eff.strength + (card.effect?.bonusSteps || 0) + tradeTokensSpent + getCityStateTokenBonus(info.slot, useCityStateToken);
  if (card.effect?.bonusStepIfWonder && player.wonders.length > 0) steps += card.effect.bonusStepIfWonder;
  if (card.effect?.bonusPerResourceType) {
    const types = new Set();
    for (const [k, v] of Object.entries(player.resources)) if (v > 0) types.add(k);
    for (const nw of player.naturalWonders) types.add(nw.resource);
    steps += types.size;
  }
  if (hasCityStateDiplomacy(player, 'cs_geneva') && !player.attackedThisRound) steps += 1;
  if (hasPlayerDiplomacyCard(player, 'dip_research_agreement')) steps += 1;
  if (hasWonder(player, 'oxford_university')) steps += 1;

  consumeFocusTokens(state, playerId, 'science', tradeTokensSpent, useCityStateToken);

  if (card.effect?.bonusTradeOnResolve) {
    addTradeToken(state, playerId, 'science', card.effect.bonusTradeOnResolve);
  }

  // Advance Tech Dial step-by-step so milestones (3, 6, 10, 14, 19, 24 -> loop 15) trigger accurately!
  const milestonesTriggered = advanceTechDial(state, playerId, steps);

  // Poland Astronomy: free explore from capital tile edge
  let exploredTile = null;
  if (card.effect?.freeExploreFromCapitalTile && state.map.tileStack.length > 0) {
    const capTileEdges = Object.values(state.map.hexes).filter(h =>
      h.isCapitalTile && isMapEdgeHex(state.map.hexes, h.key)
    );
    if (capTileEdges.length > 0) {
      const res = resolveExploreFromHex(state, playerId, capTileEdges[0].key);
      if (res.ok) exploredTile = res.tileName;
    }
  }

  if (!skipReset) resetFocusCard(state, playerId, 'science');

  pushLog(
    state, player.name, 'science',
    `結算科技【${card.name}】（強度 ${eff.strength}），科技轉盤前進 ${steps} 格至 ${player.techDial}${milestonesTriggered.length ? `，解鎖等級 ${milestonesTriggered.map(m => ['','I','II','III','IV'][m]).join('/')} 科技升級！` : ''}${exploredTile ? `（天文學探索：${exploredTile}）` : ''}`
  );

  return { ok: true, steps, newDial: player.techDial, milestonesTriggered, events: [{ type: 'tech', dial: player.techDial, milestones: milestonesTriggered }] };
}

export function advanceTechDial(state, playerId, steps) {
  const player = state.players[playerId];
  const milestones = [];
  for (let s = 0; s < steps; s++) {
    player.techDial += 1;
    if (player.techDial > TECH_DIAL_MAX) {
      player.techDial = TECH_DIAL_LOOP_TO;
    }
    if (TECH_DIAL_MILESTONES[player.techDial]) {
      milestones.push(TECH_DIAL_MILESTONES[player.techDial]);
    }
  }
  return milestones;
}

export function applyTechUpgradeChoice(state, playerId, newCardId) {
  const player = state.players[playerId];
  const newCard = FOCUS_CARD_MAP[newCardId];
  if (!newCard) return { ok: false, reason: '找不到該焦點卡。' };

  const info = getPlayerFocusSlot(player, newCard.type);
  if (!info) return { ok: false, reason: '焦點列中無此類型槽位。' };
  const oldCard = info.card;

  info.slot.cardId = newCard.id; // Trade tokens, CS tokens & Government stay on slot!
  player.upgradedCardThisTurn = true;

  // Unlock additional Armies / Caravans if new card has higher count!
  if (newCard.type === 'military' && state.ruleset === 'terra-incognita') {
    const wanted = newCard.effect?.armies || 1;
    while (player.armies.length < wanted) {
      player.armies.push({ id: `p${playerId}_a${player.armies.length}`, hexKey: null, movedThisTurn: false });
    }
  }
  if (newCard.type === 'economy') {
    const wanted = newCard.effect?.caravans || 1;
    while (player.caravans.length < wanted) {
      player.caravans.push({ id: `p${playerId}_c${player.caravans.length}`, hexKey: null, movedThisTurn: false });
    }
  }

  pushLog(state, player.name, 'science', `科技升級：【${oldCard.name}】→【${newCard.name}（Lv ${['','I','II','III','IV'][newCard.level]}）】！`);
  return { ok: true, oldCard, newCard };
}

export function resolveIndustryCityAction(state, playerId, {
  targetHexKey,
  overrideSlotIndex = null,
  skipReset = false,
  ignoreChecks = false,
} = {}) {
  const player = state.players[playerId];
  const info = getPlayerFocusSlot(player, 'industry');
  const card = info.card;
  const eff = getEffectiveSlot(state, playerId, 'industry', overrideSlotIndex);

  if (player.citiesSupply <= 0) return { ok: false, reason: '你的城市模型已全部用完（最多 8 座）。' };
  if (!ignoreChecks) {
    const check = isLegalCitySpace(state, playerId, targetHexKey, eff.strength, card.effect?.cityRange || 2, {
      canCountThroughWater: !!card.effect?.cityCountWater,
    });
    if (!check.ok) return check;
  }

  const hex = state.map.hexes[targetHexKey];
  if (hex.controlOwner === playerId) {
    hex.controlOwner = null;
    hex.reinforced = false;
    player.controlSupply += 1;
  }
  hex.cityOwner = playerId;
  player.citiesSupply -= 1;
  const claimed = claimResourceOrNW(state, playerId, hex);
  claimOrphanedWonder(state, playerId, hex);

  // England Pax Britannica: if only city on this tile (excluding city-states), free reinforced adjacent token!
  let paxKey = null;
  if (player.civId === 'england' && player.controlSupply > 0) {
    const otherCitiesOnTile = Object.values(state.map.hexes).some(h =>
      h.tileId === hex.tileId && h.key !== hex.key && h.cityOwner !== null
    );
    if (!otherCitiesOnTile) {
      const adj = hexNeighbors(hex.q, hex.r).find(n =>
        isLegalControlTokenSpace(state, playerId, n.key, 5, { ignoreAdjacency: true }).ok
      );
      if (adj) {
        state.map.hexes[adj.key].controlOwner = playerId;
        state.map.hexes[adj.key].reinforced = true;
        player.controlSupply -= 1;
        paxKey = adj.key;
        claimResourceOrNW(state, playerId, state.map.hexes[adj.key]);
      }
    }
  }

  // Urbanization Lv IV: +1 free adjacent control token
  if (card.effect?.cityFreeToken && player.controlSupply > 0) {
    const adj = hexNeighbors(hex.q, hex.r).find(n =>
      isLegalControlTokenSpace(state, playerId, n.key, eff.strength, { ignoreAdjacency: true }).ok
    );
    if (adj) {
      state.map.hexes[adj.key].controlOwner = playerId;
      player.controlSupply -= 1;
      claimResourceOrNW(state, playerId, state.map.hexes[adj.key]);
    }
  }

  if (!skipReset) resetFocusCard(state, playerId, 'industry');
  pushLog(state, player.name, 'industry', `結算工業【${card.name}】，建立新城市於 (${hex.q},${hex.r})${paxKey ? '（不列顛治世免費獲得強化標記！）' : ''}。`);
  return { ok: true, cityHexKey: targetHexKey, claimed, paxKey, events: [{ type: 'build_city', key: targetHexKey }] };
}

export function resolveIndustryWonderAction(state, playerId, {
  wonderType,
  cityHexKey,
  tradeTokensSpent = 0,
  useCityStateToken = false,
  spentResources = null, // optional explicit list; if null, auto-spend minimum required!
  overrideSlotIndex = null,
  skipReset = false,
} = {}) {
  const player = state.players[playerId];
  const info = getPlayerFocusSlot(player, 'industry');
  const card = info.card;
  const eff = getEffectiveSlot(state, playerId, 'industry', overrideSlotIndex);

  const options = getLegalWonderOptions(state, playerId, eff.strength, card, tradeTokensSpent, useCityStateToken, spentResources);
  const opt = options.find(o => o.type === wonderType);
  if (!opt || !opt.wonder) return { ok: false, reason: '此奇觀牌堆已空。' };
  if (!opt.canBuild) return { ok: false, reason: opt.reason };

  const wonder = opt.wonder;
  let targetCityKey = cityHexKey;

  // Amundsen-Scott builds its own city on an edge hex!
  if (wonder.id === 'amundsen_scott') {
    if (!targetCityKey || !isLegalCitySpace(state, playerId, targetCityKey, 5, 99, { ignoreRange: true, edgeOnly: true }).ok) {
      targetCityKey = Object.keys(state.map.hexes).find(k =>
        isLegalCitySpace(state, playerId, k, 5, 99, { ignoreRange: true, edgeOnly: true }).ok
      );
    }
    if (!targetCityKey) return { ok: false, reason: '地圖邊緣沒有合法空地可建科考站城市。' };
    if (player.citiesSupply > 0) {
      state.map.hexes[targetCityKey].cityOwner = playerId;
      player.citiesSupply -= 1;
    }
  } else {
    if (!targetCityKey || !opt.openCities.includes(targetCityKey)) {
      targetCityKey = opt.openCities[0];
    }
    if (!targetCityKey) return { ok: false, reason: '沒有可容納世界奇觀的空餘城市。' };
  }

  // Spend minimum needed eligible resources (prefer reusable Natural Wonders first!)
  let prodNeeded = Math.max(0, opt.cost - opt.baseProd);
  const poolSorted = [
    ...opt.eligibleResPool.filter(r => r.kind === 'natural_wonder'),
    ...opt.eligibleResPool.filter(r => r.kind === 'resource'),
  ];
  const usedRes = [];
  for (const item of poolSorted) {
    if (prodNeeded <= 0) break;
    if (item.kind === 'natural_wonder') {
      const nw = player.naturalWonders.find(n => n.id === item.id);
      if (nw && !nw.spentThisTurn) {
        nw.spentThisTurn = true;
        prodNeeded -= opt.perResValue;
        usedRes.push(item);
      }
    } else if (player.resources[item.resource] > 0) {
      player.resources[item.resource] -= 1;
      prodNeeded -= opt.perResValue;
      usedRes.push(item);
    }
  }

  consumeFocusTokens(state, playerId, 'industry', tradeTokensSpent, useCityStateToken);

  // Place Wonder under city & flip next wonder in deck
  state.map.hexes[targetCityKey].wonderId = wonder.id;
  player.wonders.push(wonder.id);
  player.stats.wondersBuilt += 1;

  const nextId = state.wonderDecks[wonderType].shift() || null;
  state.wonderMarket[wonderType] = nextId ? { wonderId: nextId, discountTokens: 0 } : null;

  // Immediate "When you build" Wonder Effects
  const bonusEvents = [];
  if (card.effect?.techOnWonder) {
    advanceTechDial(state, playerId, card.effect.techOnWonder);
  }
  if (wonder.effect?.upgradeLv1ToLv2) {
    // Pyramids: upgrade up to 3 Lv1 cards to Lv2
    let upgraded = 0;
    for (const slot of player.focusRow) {
      if (upgraded >= wonder.effect.upgradeLv1ToLv2) break;
      const c = FOCUS_CARD_MAP[slot.cardId];
      if (c.level === 1) {
        const up = STANDARD_FOCUS_CARDS.find(sc => sc.type === c.type && sc.level === 2);
        if (up) { applyTechUpgradeChoice(state, playerId, up.id); upgraded++; }
      }
    }
  }
  if (wonder.effect?.upgradeAnyByOne) {
    // Porcelain Tower: upgrade up to 2 cards by +1 level
    let upgraded = 0;
    for (const slot of player.focusRow) {
      if (upgraded >= wonder.effect.upgradeAnyByOne) break;
      const c = FOCUS_CARD_MAP[slot.cardId];
      if (c.level < 4) {
        const up = STANDARD_FOCUS_CARDS.find(sc => sc.type === c.type && sc.level === c.level + 1);
        if (up) { applyTechUpgradeChoice(state, playerId, up.id); upgraded++; }
      }
    }
  }
  if (wonder.effect?.stealDiplomacyOnBuild) {
    let taken = 0;
    for (const rival of state.players) {
      if (rival.id === playerId || taken >= wonder.effect.stealDiplomacyOnBuild) continue;
      if (rival.diplomacyDeck.length > 0) {
        const cardTaken = rival.diplomacyDeck.shift();
        player.diplomacyHeld.push({ kind: 'player', cardId: cardTaken.cardId, fromPlayerId: rival.id });
        taken++;
      }
    }
  }
  if (wonder.effect?.freeExploreAndClaim && state.map.tileStack.length > 0) {
    const edgeHex = Object.values(state.map.hexes).find(h => isMapEdgeHex(state.map.hexes, h.key));
    if (edgeHex) {
      const exp = resolveExploreFromHex(state, playerId, edgeHex.key);
      if (exp.ok && exp.placedKeys?.length && player.controlSupply > 0) {
        const freeK = exp.placedKeys.find(k => isLegalControlTokenSpace(state, playerId, k, 5, { ignoreAdjacency: true }).ok);
        if (freeK) {
          state.map.hexes[freeK].controlOwner = playerId;
          player.controlSupply -= 1;
          claimResourceOrNW(state, playerId, state.map.hexes[freeK]);
        }
      }
    }
  }
  if (wonder.effect?.buildEdgeCityWithTokens && player.controlSupply > 0) {
    const ch = state.map.hexes[targetCityKey];
    let placed = 0;
    for (const n of hexNeighbors(ch.q, ch.r)) {
      if (placed >= wonder.effect.buildEdgeCityWithTokens || player.controlSupply <= 0) break;
      if (isLegalControlTokenSpace(state, playerId, n.key, 5, { ignoreAdjacency: true }).ok) {
        state.map.hexes[n.key].controlOwner = playerId;
        player.controlSupply -= 1;
        claimResourceOrNW(state, playerId, state.map.hexes[n.key]);
        placed++;
      }
    }
  }
  if (wonder.effect?.convertRivalCityRange && player.citiesSupply > 0) {
    const ch = state.map.hexes[targetCityKey];
    const rivalCity = Object.values(state.map.hexes).find(h =>
      h.cityOwner !== null && h.cityOwner !== playerId && h.capitalOwner === null &&
      hexDistance(ch, h) <= wonder.effect.convertRivalCityRange &&
      !hasRivalArmyAtHex(state, h.key, playerId)
    );
    if (rivalCity) {
      const oldOwner = state.players[rivalCity.cityOwner];
      oldOwner.citiesSupply += 1;
      if (rivalCity.wonderId) {
        oldOwner.wonders = oldOwner.wonders.filter(w => w !== rivalCity.wonderId);
        player.wonders.push(rivalCity.wonderId);
      }
      rivalCity.cityOwner = playerId;
      player.citiesSupply -= 1;
      pushLog(state, player.name, 'wonder', `【救世基督像】感召了 ${oldOwner.name} 的鄰近城市！`);
    }
  }

  if (!skipReset) resetFocusCard(state, playerId, 'industry');
  pushLog(state, player.name, 'wonder', `宏偉奇觀落成！建成【${wonder.name}】（費用 ${opt.cost}，${WONDER_ERAS[wonder.era].name}）！`);
  return { ok: true, wonder, cityHexKey: targetCityKey, events: [{ type: 'build_wonder', key: targetCityKey, wonderId: wonder.id }, ...bonusEvents] };
}

export function resolveGrowthDistrictAction(state, playerId, {
  targetHexKey,
  districtType,
  reinforceKeys = [],
  tradeTokensSpent = 0,
  useCityStateToken = false,
  overrideSlotIndex = null,
  skipReset = false,
} = {}) {
  const player = state.players[playerId];
  const info = getPlayerFocusSlot(player, 'growth');
  const card = info.card;
  const eff = getEffectiveSlot(state, playerId, 'growth', overrideSlotIndex);

  const { legalKeys, availableDistricts } = getLegalDistrictTargets(state, playerId, eff.strength, card);
  if (!availableDistricts.some(d => d.id === districtType)) {
    return { ok: false, reason: '該行政區已建造過，每種行政區限建 1 座。' };
  }
  if (!legalKeys.includes(targetHexKey)) {
    return { ok: false, reason: '目標格不符合行政區建造條件（須鄰近己方城市且符合地形難度）。' };
  }

  consumeFocusTokens(state, playerId, 'growth', tradeTokensSpent, useCityStateToken);

  const hex = state.map.hexes[targetHexKey];
  const replacedOwnToken = hex.controlOwner === playerId;
  if (replacedOwnToken) {
    player.controlSupply += 1;
    // Aztec Mysticism: relocate replaced token to adjacent legal space!
    if (card.effect?.relocateReplacedToken && player.controlSupply > 0) {
      const adj = hexNeighbors(hex.q, hex.r).find(n =>
        isLegalControlTokenSpace(state, playerId, n.key, eff.strength, { ignoreAdjacency: true }).ok
      );
      if (adj) {
        state.map.hexes[adj.key].controlOwner = playerId;
        state.map.hexes[adj.key].reinforced = false;
        player.controlSupply -= 1;
        claimResourceOrNW(state, playerId, state.map.hexes[adj.key]);
      }
    }
  }

  hex.controlOwner = playerId;
  hex.reinforced = false; // Rulebook p. 9: always placed unreinforced even if replacing reinforced!
  hex.district = { type: districtType, owner: playerId };
  player.districtsBuilt.push(districtType);
  claimResourceOrNW(state, playerId, hex);

  // Rome Military Engineering: deploy armies to cities & reinforce tokens in/adjacent to friendly armies!
  if (card.effect?.deployArmiesAndReinforceNearArmies) {
    const cities = getPlayerCities(state, playerId);
    for (const army of player.armies) {
      if (!army.hexKey && cities.length > 0) army.hexKey = cities[0].key;
    }
    for (const army of player.armies) {
      if (!army.hexKey) continue;
      const ah = state.map.hexes[army.hexKey];
      const near = [ah, ...hexNeighbors(ah.q, ah.r).map(n => state.map.hexes[n.key]).filter(Boolean)];
      for (const nh of near) {
        if (nh.controlOwner === playerId) nh.reinforced = true;
      }
    }
  }

  // Trade tokens + Lv II/III/IV bonus reinforcements
  const bonusReinforce = (card.effect?.districtBonusReinforce || 0) + tradeTokensSpent + getCityStateTokenBonus(info.slot, useCityStateToken);
  const reinforced = [];
  const candidates = reinforceKeys.length > 0 ? reinforceKeys : getLegalReinforceTargets(state, playerId);
  for (const rk of candidates) {
    if (reinforced.length >= bonusReinforce) break;
    const rh = state.map.hexes[rk];
    if (rh && rh.controlOwner === playerId && !rh.reinforced) {
      rh.reinforced = true;
      reinforced.push(rk);
    }
  }

  // Conservation Lv IV: immediately trigger newly built district
  if (card.effect?.triggerDistrictOnBuild) {
    resolveDistrictEffect(state, playerId, targetHexKey);
  }

  if (!skipReset) resetFocusCard(state, playerId, 'growth');

  // Nubia Kandake of Meroe: after resetting Growth, resolve 1 district!
  if (!skipReset && player.civId === 'nubia') {
    const anyDistHex = Object.values(state.map.hexes).find(h => h.district?.owner === playerId);
    if (anyDistHex) {
      resolveDistrictEffect(state, playerId, anyDistHex.key);
      pushLog(state, player.name, 'district', `【麥羅埃王太后】額外觸發行政區「${DISTRICT_MAP[anyDistHex.district.type].name}」！`);
    }
  }

  const distDef = DISTRICT_MAP[districtType];
  pushLog(state, player.name, 'district', `結算成長【${card.name}】，建成【${distDef.name}】行政區${reinforced.length ? `並強化 ${reinforced.length} 個標記` : ''}。`);
  return { ok: true, targetHexKey, districtType, reinforced, events: [{ type: 'build_district', key: targetHexKey, districtType }] };
}

export function resolveGrowthReinforceAction(state, playerId, {
  reinforceKeys = [],
  tradeTokensSpent = 0,
  useCityStateToken = false,
  overrideSlotIndex = null,
  skipReset = false,
} = {}) {
  const player = state.players[playerId];
  const focusType = state.ruleset === 'terra-incognita' ? 'growth' : 'military';
  const info = getPlayerFocusSlot(player, focusType);
  const card = info.card;
  const eff = getEffectiveSlot(state, playerId, focusType, overrideSlotIndex);

  const maxReinforce = eff.strength + (card.effect?.reinforceBonus || 0) + tradeTokensSpent + getCityStateTokenBonus(info.slot, useCityStateToken);
  consumeFocusTokens(state, playerId, focusType, tradeTokensSpent, useCityStateToken);

  const reinforced = [];
  for (const rk of reinforceKeys) {
    if (reinforced.length >= maxReinforce) break;
    const rh = state.map.hexes[rk];
    if (rh && rh.controlOwner === playerId && !rh.reinforced) {
      rh.reinforced = true;
      reinforced.push(rk);
    }
  }

  if (!skipReset) resetFocusCard(state, playerId, focusType);

  if (!skipReset && focusType === 'growth' && player.civId === 'nubia') {
    const anyDistHex = Object.values(state.map.hexes).find(h => h.district?.owner === playerId);
    if (anyDistHex) resolveDistrictEffect(state, playerId, anyDistHex.key);
  }

  pushLog(state, player.name, 'growth', `強化了 ${reinforced.length} 個己方控制標記。`);
  return { ok: true, reinforced, events: [{ type: 'reinforce', keys: reinforced }] };
}

// =========================================================================
// EXPLORATION (Official TI Rulebook p. 12)
// =========================================================================


// Preview valid 12-hex tile placements & rotations around a frontier hex (shares exact findValidTilePlacements rules)
// Uses shape footprint without peeking at hidden tileStack contents to preserve hidden-information rules.
export function getExplorePlacementPreview(state, fromHexKey) {
  if (!state || state.ruleset !== 'terra-incognita') {
    return { ok: false, reason: '僅《未知領域》擴充模式支援探索新地圖板塊。', placements: [] };
  }
  if (!state.map?.tileStack?.length) {
    return { ok: false, reason: '地圖板塊堆已全數探索完畢。', placements: [] };
  }
  if (!canExploreFromHex(state, fromHexKey)) {
    return { ok: false, reason: '此格並非可探索的邊疆位置。', placements: [] };
  }
  const placements = findValidTilePlacements(state.map.hexes, TILE_SHAPE_A, TILE_SHAPE_B, {
    minContacts: 4,
    requiredContactKey: fromHexKey,
    maxResults: 16,
  });
  if (placements.length === 0) {
    return { ok: false, reason: '此邊緣位置無法滿足至少接觸 4 格的板塊放置規則。', placements: [] };
  }
  const enriched = placements.map((p, idx) => {
    const shape = p.side === 'B' ? TILE_SHAPE_B : TILE_SHAPE_A;
    const hexes = shape.map((pt) => {
      const dq = Array.isArray(pt) ? pt[0] : pt.q;
      const dr = Array.isArray(pt) ? pt[1] : pt.r;
      let rq = dq, rr = dr;
      for (let r = 0; r < (p.rot % 6); r++) {
        const nq = -rr;
        const nr = rq + rr;
        rq = nq;
        rr = nr;
      }
      return { q: p.originQ + rq, r: p.originR + rr, terrain: 'grassland' };
    });
    return { index: idx, side: p.side, rot: p.rot, originQ: p.originQ, originR: p.originR, hexes };
  });
  return { ok: true, placements: enriched, count: enriched.length };
}

export function resolveExploreFromHex(state, playerId, fromHexKey, placementIndex = 0) {
  if (state.map.tileStack.length === 0) {
    return { ok: false, reason: '地圖板塊堆已全數探索完畢。' };
  }
  const tileId = state.map.tileStack.pop(); // Draw bottom tile
  const tileDef = MAP_TILE_MAP[tileId];
  const placements = findValidTilePlacements(state.map.hexes, TILE_SHAPE_A, TILE_SHAPE_B, {
    minContacts: 4,
    requiredContactKey: fromHexKey,
    maxResults: 16,
  });

  if (placements.length === 0) {
    // Rulebook p. 12: if tile cannot be placed, discard to top of stack and exploration ends
    state.map.tileStack.unshift(tileId);
    return { ok: false, reason: '此邊緣位置無法滿足至少接觸 4 格的板塊放置規則，板塊放回堆頂。' };
  }

  const chosen = placements[Math.min(placementIndex, placements.length - 1)];
  const res = placeTileOnMap(state, tileDef, chosen.side, chosen.rot, chosen.originQ, chosen.originR);
  const player = state.players[playerId];
  player.stats.tilesExplored += 1;

  // Kandy City-State Diplomacy: +1 trade token on explore!
  if (hasCityStateDiplomacy(player, 'cs_kandy')) {
    addTradeToken(state, playerId, player.focusRow[0].type, 1);
  }

  pushLog(state, player.name, 'explore', `揭開未知領域【${tileDef.name}】！（+12 格新地塊${res.filledHoles ? `，內海填補 ${res.filledHoles} 格水域` : ''}）`);
  return { ok: true, tileId, tileName: tileDef.name, placedKeys: res.placedKeys, events: [{ type: 'explore', keys: res.placedKeys, tileName: tileDef.name }] };
}

// =========================================================================
// ECONOMY — CARAVAN MOVEMENT & TRADE
// =========================================================================

export function resolveCaravanMove(state, playerId, caravanIndex, {
  targetHexKey,
  explore = false,
  explorePlacementIndex = 0,
  preferredFocusTypes = null,
  preferredDiplomacyId = null,
  conquerCSWithOrszaghaz = false,
  freeResource = 'marble',
} = {}) {
  const player = state.players[playerId];
  const caravan = player.caravans[caravanIndex];
  if (!caravan || caravan.movedThisTurn) return { ok: false, reason: '此商隊本回合已移動完畢。' };

  const econInfo = getPlayerFocusSlot(player, 'economy');
  const card = econInfo.card;

  if (explore) {
    if (caravan.exploredThisTurn) {
      return { ok: false, reason: '同一支商隊單次移動僅能探索 1 次。' };
    }
    if (!canExploreFromHex(state, targetHexKey)) {
      return { ok: false, reason: '僅能在首都板塊的地圖邊緣格進行探索。' };
    }
    const exp = resolveExploreFromHex(state, playerId, targetHexKey, explorePlacementIndex);
    caravan.hexKey = targetHexKey;
    caravan.exploredThisTurn = true;
    // Official TI Rulebook p. 12: Exploring costs 1 movement point; unit may continue moving with remaining movement
    caravan.movedThisTurn = false;
    return exp;
  }

  const hex = state.map.hexes[targetHexKey];
  if (!hex) return { ok: false, reason: '目標格不存在。' };

  player.tradedTargetsThisTurn = player.tradedTargetsThisTurn || [];
  if ((hex.cityStateId || (hex.cityOwner !== null && hex.cityOwner !== playerId)) && player.tradedTargetsThisTurn.includes(targetHexKey)) {
    return { ok: false, reason: '官方規則：同一回合內不可派多支商隊前往同一座城市或城邦。' };
  }

  // Arriving at City-State
  if (hex.cityStateId) {
    const cs = CITY_STATE_MAP[hex.cityStateId];
    player.tradedTargetsThisTurn.push(targetHexKey);
    caravan.hexKey = null; // returns to economy card
    caravan.movedThisTurn = true;

    addTradeToken(state, playerId, cs.focusType, 2);
    if (hasWonder(player, 'kilwa_kisiwani')) {
      addTradeToken(state, playerId, preferredFocusTypes?.[0] || 'industry', 1);
    }
    if (hasCityStateDiplomacy(player, 'cs_zanzibar')) {
      addTradeToken(state, playerId, 'economy', 1);
    }

    // Take CS Diplomacy Card if available & not already held
    let gotDip = false;
    if ((state.cityStateDecks[cs.id] || 0) > 0 && !hasCityStateDiplomacy(player, cs.id)) {
      state.cityStateDecks[cs.id] -= 1;
      player.diplomacyHeld.push({ kind: 'city-state', cityStateId: cs.id, cardId: cs.id });
      gotDip = true;
    }

    // Egypt Wheel: +1 resource
    if (card.effect?.bonusResourceOnTrade) {
      const r = RESOURCES[freeResource] ? freeResource : 'marble';
      player.resources[r] += 1;
    }

    // Orszaghaz: optionally conquer CS without battle!
    if (conquerCSWithOrszaghaz && hasWonder(player, 'orszaghaz')) {
      conquerCityState(state, playerId, targetHexKey);
    }

    pushLog(state, player.name, 'economy', `商隊抵達城邦【${cs.name}】：於${cs.focusType}卡獲得 2 貿易標記${gotDip ? `並簽訂【${cs.name}】外交卡` : ''}。`);
    return { ok: true, tradeType: 'city_state', cs, gotDip, events: [{ type: 'trade', key: targetHexKey }] };
  }

  // Arriving at Rival City
  if (hex.cityOwner !== null && hex.cityOwner !== playerId) {
    const rival = state.players[hex.cityOwner];
    player.tradedTargetsThisTurn.push(targetHexKey);
    caravan.hexKey = null;
    caravan.movedThisTurn = true;

    const f1 = preferredFocusTypes?.[0] || player.focusRow[player.focusRow.length - 1].type;
    const f2 = preferredFocusTypes?.[1] || player.focusRow[player.focusRow.length - 2]?.type || f1;
    addTradeToken(state, playerId, f1, 1);
    addTradeToken(state, playerId, f2, 1);

    // Trade Pact bonus
    if (player.diplomacyHeld.some(d => d.kind === 'player' && d.cardId === 'dip_trade_pact' && d.fromPlayerId === rival.id)) {
      addTradeToken(state, playerId, f1, 1);
    }

    // Ibrahim Diplomacy bonus (if trading with Ottoman!)
    if (rival.civId === 'ottoman' && hasIbrahim(player)) {
      addTradeToken(state, playerId, f1, 1);
      addTradeToken(state, rival.id, rival.focusRow[0].type, 1);
    }

    // Take Rival Diplomacy Card
    let takenDip = null;
    if (rival.diplomacyDeck.length > 0) {
      const maxFromRival = hasWonder(player, 'potala_palace') ? 4 : (player.civId === 'poland' && player.polandUnionTargetId === rival.id ? 9 : 1);
      const currentFromRival = player.diplomacyHeld.filter(d => d.kind === 'player' && d.fromPlayerId === rival.id);
      if (currentFromRival.length < maxFromRival) {
        const pickIdx = preferredDiplomacyId
          ? Math.max(0, rival.diplomacyDeck.findIndex(d => d.cardId === preferredDiplomacyId))
          : 0;
        const [dCard] = rival.diplomacyDeck.splice(pickIdx, 1);
        player.diplomacyHeld.push({ kind: 'player', cardId: dCard.cardId, fromPlayerId: rival.id });
        takenDip = DIPLOMACY_MAP[dCard.cardId];
      }
    }

    // Egypt Wheel / Ottoman Banking resource bonus
    if (card.effect?.bonusResourceOnTrade || (card.effect?.resourceOnIbrahimCapital && hex.capitalOwner === rival.id && hasIbrahim(rival))) {
      const r = RESOURCES[freeResource] ? freeResource : 'marble';
      player.resources[r] += 1;
    }

    // Great Library: copy a higher-level focus card of rival!
    if (hasWonder(player, 'great_library')) {
      for (const rSlot of rival.focusRow) {
        const rCard = FOCUS_CARD_MAP[rSlot.cardId];
        const mySlot = getPlayerFocusSlot(player, rSlot.type);
        if (mySlot && rCard.level > mySlot.card.level) {
          const copyStd = STANDARD_FOCUS_CARDS.find(sc => sc.type === rSlot.type && sc.level === rCard.level);
          if (copyStd) { applyTechUpgradeChoice(state, playerId, copyStd.id); break; }
        }
      }
    }

    // Netherlands Cartography: if rival city >= 8 spaces from capital, build free city within 2 spaces!
    if (card.effect?.buildCityNearFarRival && !player.cartographyUsedThisTurn && player.citiesSupply > 0) {
      const cap = getPlayerCapitalHex(state, playerId);
      if (cap && hexDistance(cap, hex) >= 8) {
        const spot = Object.keys(state.map.hexes).find(k =>
          hexDistance(hex, state.map.hexes[k]) <= 2 &&
          isLegalCitySpace(state, playerId, k, 5, 99, { ignoreRange: true }).ok
        );
        if (spot) {
          state.map.hexes[spot].cityOwner = playerId;
          player.citiesSupply -= 1;
          player.cartographyUsedThisTurn = true;
          pushLog(state, player.name, 'economy', `【製圖學】在遠洋貿易地附近免費建立殖民城市！`);
        }
      }
    }

    pushLog(state, player.name, 'economy', `商隊抵達 ${rival.name} 的城市：獲得 2 貿易標記${takenDip ? `並取得外交卡【${takenDip.name}】` : ''}。`);
    return { ok: true, tradeType: 'rival_city', rival, takenDip, events: [{ type: 'trade', key: targetHexKey }] };
  }

  // Otherwise, park caravan on map hex
  caravan.hexKey = targetHexKey;
  caravan.movedThisTurn = true;
  pushLog(state, player.name, 'economy', `商隊移動至 (${hex.q},${hex.r})。`);
  return { ok: true, tradeType: 'move', key: targetHexKey, events: [{ type: 'move', key: targetHexKey }] };
}

// =========================================================================
// MILITARY — ARMY MOVEMENT & COMBAT SETTLEMENT
// =========================================================================

function returnDiplomacyOnAttack(state, attackerId, defenderId, cityStateId) {
  const attacker = state.players[attackerId];
  if (defenderId !== null && defenderId !== undefined) {
    const rival = state.players[defenderId];
    const toReturn = attacker.diplomacyHeld.filter(d => d.kind === 'player' && d.fromPlayerId === defenderId);
    for (const d of toReturn) {
      rival.diplomacyDeck.push({ cardId: d.cardId, ownerId: defenderId });
    }
    attacker.diplomacyHeld = attacker.diplomacyHeld.filter(d => !(d.kind === 'player' && d.fromPlayerId === defenderId));
  }
  if (cityStateId) {
    const had = attacker.diplomacyHeld.some(d => d.kind === 'city-state' && d.cityStateId === cityStateId);
    if (had) {
      attacker.diplomacyHeld = attacker.diplomacyHeld.filter(d => !(d.kind === 'city-state' && d.cityStateId === cityStateId));
      state.cityStateDecks[cityStateId] = (state.cityStateDecks[cityStateId] || 0) + 1;
    }
  }
}

function conquerCityState(state, playerId, hexKey) {
  const player = state.players[playerId];
  const hex = state.map.hexes[hexKey];
  const csId = hex.cityStateId || hex.conqueredCityStateId;
  const cs = CITY_STATE_MAP[csId];

  // Return all players' diplomacy cards for this CS
  for (const p of state.players) {
    p.diplomacyHeld = p.diplomacyHeld.filter(d => !(d.kind === 'city-state' && d.cityStateId === csId));
  }
  state.cityStateDecks[csId] = 0;

  // Remove CS token from previous conqueror if any
  if (state.conqueredCityStates[csId]) {
    const prevOwner = state.players[state.conqueredCityStates[csId].ownerId];
    const prevSlot = getPlayerFocusSlot(prevOwner, cs.focusType);
    if (prevSlot) prevSlot.slot.cityStateTokens = prevSlot.slot.cityStateTokens.filter(id => id !== csId);
  }

  hex.cityStateId = null;
  hex.conqueredCityStateId = csId;
  if (player.citiesSupply > 0) {
    hex.cityOwner = playerId;
    player.citiesSupply -= 1;
  } else {
    hex.controlOwner = playerId;
    hex.reinforced = true;
  }
  const slotInfo = getPlayerFocusSlot(player, cs.focusType);
  if (slotInfo && !slotInfo.slot.cityStateTokens.includes(csId)) {
    slotInfo.slot.cityStateTokens.push(csId);
  }
  state.conqueredCityStates[csId] = { ownerId: playerId, focusType: cs.focusType, hexKey };
  player.stats.conqueredCityStates += 1;
}

export function resolveArmyMoveAndCombat(state, playerId, armyIndex, {
  targetHexKey,
  targetKind = null,
  explore = false,
  explorePlacementIndex = 0,
  attackerSpendTrade = 0,
  attackerUseCS = false,
  attackerRerollThreshold = 2,
  attackerSpendRes = 0, // Jebel Barkal
  defenderSpendTrade = 0,
  liberateCS = false,
  scorchedEarthDiscard = false,
  prevSafeHexKey = null,
  overrideSlotIndex = null,
  rng = Math.random,
} = {}) {
  const player = state.players[playerId];
  const milInfo = getPlayerFocusSlot(player, 'military');
  const card = milInfo.card;
  const eff = getEffectiveSlot(state, playerId, 'military', overrideSlotIndex);

  const isTI = state.ruleset === 'terra-incognita';
  const army = isTI ? player.armies[armyIndex] : null;
  if (isTI && (!army || army.movedThisTurn)) {
    return { ok: false, reason: '此軍隊本回合已行動完畢。' };
  }

  if (explore && isTI) {
    if (army.exploredThisTurn) {
      return { ok: false, reason: '同一支軍隊單次移動僅能探索 1 次。' };
    }
    if (!canExploreFromHex(state, targetHexKey)) {
      return { ok: false, reason: '僅能在首都板塊的地圖邊緣格進行探索。' };
    }
    const exp = resolveExploreFromHex(state, playerId, targetHexKey, explorePlacementIndex);
    army.hexKey = targetHexKey;
    army.exploredThisTurn = true;
    // Official TI Rulebook p. 12: Exploring costs 1 movement point; army may continue moving with remaining movement
    army.movedThisTurn = false;
    return exp;
  }

  const hex = state.map.hexes[targetHexKey];
  if (!hex) return { ok: false, reason: '目標格不存在。' };

  // Non-hostile peaceful march (TI)
  if (isTI && !isHostileSpaceForArmy(state, playerId, targetHexKey)) {
    army.hexKey = targetHexKey;
    army.movedThisTurn = true;
    pushLog(state, player.name, 'military', `軍隊進駐 (${hex.q},${hex.r})。`);
    return { ok: true, combat: null, movedTo: targetHexKey, events: [{ type: 'move', key: targetHexKey }] };
  }

  // === COMBAT ===
  const preview = computeCombatPreview(state, playerId, targetHexKey, targetKind, eff.strength, card);
  if (!preview) return { ok: false, reason: '目標格內無可攻擊目標。' };
  const targetObj = preview.targetObj;
  const defenderId = targetObj.ownerId;
  const defender = defenderId !== null && defenderId !== undefined ? state.players[defenderId] : null;

  player.attackedThisRound = true;
  returnDiplomacyOnAttack(state, playerId, defenderId, targetObj.cityStateId || null);

  // Roll Dice
  let atkRoll = Math.floor(rng() * 6) + 1;
  let defRoll = Math.floor(rng() * 6) + 1;

  // Attacker trade tokens (reroll if roll <= threshold, else +1!)
  let atkTradeBonus = 0;
  let atkRerolled = false;
  let availAtkTokens = Math.min(milInfo.slot.tradeTokens, Math.max(0, attackerSpendTrade));
  if (availAtkTokens > 0 && atkRoll <= attackerRerollThreshold && isTI) {
    atkRoll = Math.floor(rng() * 6) + 1;
    availAtkTokens -= 1;
    milInfo.slot.tradeTokens -= 1;
    atkRerolled = true;
  }
  if (availAtkTokens > 0) {
    atkTradeBonus += availAtkTokens;
    milInfo.slot.tradeTokens -= availAtkTokens;
  }
  if (attackerUseCS && milInfo.slot.cityStateTokens.length > 0 && !milInfo.slot.cityStateUsedThisTurn) {
    atkTradeBonus += getCityStateTokenBonus(milInfo.slot, attackerUseCS);
    milInfo.slot.cityStateUsedThisTurn = true;
  }
  // Jebel Barkal resource spend (+2 each)
  let atkResBonus = 0;
  if (hasWonder(player, 'jebel_barkal') && attackerSpendRes > 0) {
    let left = attackerSpendRes;
    for (const rId of Object.keys(player.resources)) {
      while (left > 0 && player.resources[rId] > 0) {
        player.resources[rId] -= 1;
        atkResBonus += 2;
        left -= 1;
      }
    }
  }

  // Defender trade tokens
  let defTradeBonus = 0;
  if (defender && defenderSpendTrade > 0) {
    const defMil = getPlayerFocusSlot(defender, 'military');
    const spend = Math.min(defMil.slot.tradeTokens, defenderSpendTrade);
    defMil.slot.tradeTokens -= spend;
    defTradeBonus = spend;
  }

  const atkTotal = atkRoll + preview.atkBase + atkTradeBonus + atkResBonus;
  const defTotal = defRoll + preview.defBase + defTradeBonus;
  const attackerWon = atkTotal > defTotal; // Official rule: Defender wins ties!

  let outcomeText = '';
  let secondMoveGranted = false;

  if (!attackerWon) {
    player.stats.battlesLost += 1;
    if (isTI && army) {
      army.hexKey = null; // Defeated army returns to Military card
      army.movedThisTurn = true;
    }
    outcomeText = `進攻受挫（攻 ${atkTotal} vs 守 ${defTotal}），軍隊撤回軍事卡待命。`;
  } else {
    player.stats.battlesWon += 1;
    player.wonAttackThisTurn = true;
    if (atkTotal > player.stats.maxAttackCombatValue) player.stats.maxAttackCombatValue = atkTotal;

    // Resolve Victory by Target Kind
    if (targetObj.kind === 'barbarian') {
      const bLetter = hex.barbarianLetter;
      hex.barbarianLetter = null;
      if (state.barbarians[bLetter]) {
        state.barbarians[bLetter].alive = false;
        state.barbarians[bLetter].hexKey = null;
      }
      addTradeToken(state, playerId, 'military', 1);
      // Sumeria Epic Quest: +1 resource on barbarian defeat!
      if (player.civId === 'sumeria') {
        const leastRes = Object.keys(RESOURCES).sort((a, b) => player.resources[a] - player.resources[b])[0];
        player.resources[leastRes] += 1;
      }
      outcomeText = `殲滅蠻族 (${bLetter})！獲得 1 貿易標記${player.civId === 'sumeria' ? '與 1 資源（史詩任務）' : ''}。`;
    } else if (targetObj.kind === 'fort') {
      if (player.citiesSupply > 0) {
        hex.cityOwner = playerId;
        player.citiesSupply -= 1;
      } else {
        hex.controlOwner = playerId;
        hex.reinforced = true;
      }
      outcomeText = `成功攻佔古堡壘！`;
    } else if (targetObj.kind === 'city_state') {
      conquerCityState(state, playerId, targetHexKey);
      outcomeText = `征服城邦【${CITY_STATE_MAP[targetObj.cityStateId].name}】！`;
    } else if (targetObj.kind === 'army') {
      defender.armies[targetObj.armyIndex].hexKey = null;
      outcomeText = `擊潰 ${defender.name} 的軍隊！`;
    } else if (targetObj.kind === 'caravan') {
      defender.caravans[targetObj.caravanIndex].hexKey = null;
      outcomeText = `劫掠 ${defender.name} 的商隊！`;
    } else if (targetObj.kind === 'control' || targetObj.kind === 'district') {
      // Defeat all rival units in space (TI rulebook p. 10)
      for (const ra of getArmiesAtHex(state, targetHexKey)) if (ra.playerId !== playerId) state.players[ra.playerId].armies[ra.armyIndex].hexKey = null;
      for (const rc of getCaravansAtHex(state, targetHexKey)) if (rc.playerId !== playerId) state.players[rc.playerId].caravans[rc.caravanIndex].hexKey = null;

      if (hex.district) {
        defender.districtsBuilt = defender.districtsBuilt.filter(d => d !== hex.district.type);
        hex.district = null;
      } else {
        defender.controlSupply += 1;
      }

      if (scorchedEarthDiscard && card.effect?.scorchedEarthDoubleMove && !player.scorchedEarthUsedThisTurn) {
        hex.controlOwner = null;
        hex.reinforced = false;
        player.scorchedEarthUsedThisTurn = true;
        secondMoveGranted = true;
        outcomeText = `【焦土戰術】焚毀敵方領土，軍隊可立刻再次移動並進攻！`;
      } else {
        hex.controlOwner = playerId;
        hex.reinforced = false;
        player.controlSupply = Math.max(0, player.controlSupply - 1);
        if (hex.naturalWonderId) claimResourceOrNW(state, playerId, hex);
        outcomeText = `攻佔 ${defender.name} 的領土！`;
      }
    } else if (targetObj.kind === 'city') {
      for (const ra of getArmiesAtHex(state, targetHexKey)) if (ra.playerId !== playerId) state.players[ra.playerId].armies[ra.armyIndex].hexKey = null;
      for (const rc of getCaravansAtHex(state, targetHexKey)) if (rc.playerId !== playerId) state.players[rc.playerId].caravans[rc.caravanIndex].hexKey = null;

      defender.citiesSupply += 1;
      // Conquer or Liberate previously conquered City-State
      if (hex.conqueredCityStateId && liberateCS) {
        const csId = hex.conqueredCityStateId;
        const cs = CITY_STATE_MAP[csId];
        hex.cityOwner = null;
        hex.cityStateId = csId;
        hex.conqueredCityStateId = null;
        const dSlot = getPlayerFocusSlot(defender, cs.focusType);
        if (dSlot) dSlot.slot.cityStateTokens = dSlot.slot.cityStateTokens.filter(id => id !== csId);
        delete state.conqueredCityStates[csId];
        state.cityStateDecks[csId] = 1;
        player.diplomacyHeld.push({ kind: 'city-state', cityStateId: csId, cardId: csId });
        outcomeText = `解放城邦【${cs.name}】並獲得其外交卡！`;
      } else {
        if (hex.conqueredCityStateId) {
          conquerCityState(state, playerId, targetHexKey);
        } else if (player.citiesSupply > 0) {
          hex.cityOwner = playerId;
          player.citiesSupply -= 1;
        } else {
          hex.cityOwner = null;
          hex.controlOwner = playerId;
          hex.reinforced = true;
        }
        // Transfer Wonder under city!
        if (hex.wonderId) {
          defender.wonders = defender.wonders.filter(w => w !== hex.wonderId);
          player.wonders.push(hex.wonderId);
        }
        // Statue of Liberty: replace adjacent rival control tokens!
        if (hasWonder(player, 'statue_of_liberty')) {
          for (const n of hexNeighbors(hex.q, hex.r)) {
            const nh = state.map.hexes[n.key];
            if (nh && nh.controlOwner === defenderId && player.controlSupply > 0) {
              if (nh.district) {
                defender.districtsBuilt = defender.districtsBuilt.filter(d => d !== nh.district.type);
                nh.district = null;
              } else defender.controlSupply += 1;
              nh.controlOwner = playerId;
              nh.reinforced = false;
              player.controlSupply -= 1;
            }
          }
        }
        outcomeText = `攻陷 ${defender.name} 的城市${hex.wonderId ? `並奪取奇觀【${WONDER_MAP[hex.wonderId].name}】` : ''}！`;
      }
    } else if (targetObj.kind === 'capital') {
      player.stats.defeatedRivalCapital = true;
      // Plunder up to 2 trade tokens from defender
      let plundered = 0;
      for (const rSlot of defender.focusRow) {
        while (plundered < 2 && rSlot.tradeTokens > 0) {
          rSlot.tradeTokens -= 1;
          addTradeToken(state, playerId, 'military', 1);
          plundered++;
        }
      }
      // Capture Wonder on Capital if attacker has an open city
      if (hex.wonderId) {
        const openCity = getPlayerCities(state, playerId).find(c => !c.wonderId);
        if (openCity) {
          defender.wonders = defender.wonders.filter(w => w !== hex.wonderId);
          player.wonders.push(hex.wonderId);
          openCity.wonderId = hex.wonderId;
          hex.wonderId = null;
        }
      }
      outcomeText = `攻破 ${defender.name} 的首都！掠奪 ${plundered} 個貿易標記！`;
    }

    // Zulu Isibongo: +1 trade token on military (+2 if city or city-state!)
    if (player.civId === 'zulu') {
      const zBonus = ['city', 'capital', 'city_state'].includes(targetObj.kind) ? 2 : 1;
      addTradeToken(state, playerId, 'military', zBonus);
    }

    // Army placement after winning attack (TI rulebook p. 10)
    if (isTI && army) {
      const stillHostile = isHostileSpaceForArmy(state, playerId, targetHexKey);
      army.hexKey = stillHostile ? (prevSafeHexKey || army.hexKey) : targetHexKey;
      army.movedThisTurn = !secondMoveGranted;
    }
  }

  const combatReport = {
    attackerId: playerId,
    defenderId,
    targetHexKey,
    targetLabel: targetObj.label,
    atkRoll,
    atkBase: preview.atkBase,
    atkTradeBonus,
    atkResBonus,
    atkRerolled,
    atkTotal,
    defRoll,
    defBase: preview.defBase,
    defTradeBonus,
    defTotal,
    attackerWon,
    outcomeText,
    secondMoveGranted,
  };

  pushLog(state, player.name, 'combat', `戰鬥【${targetObj.label}】：攻 ${atkTotal}（骰 ${atkRoll}）vs 守 ${defTotal}（骰 ${defRoll}）→ ${outcomeText}`);
  return { ok: true, combat: combatReport, events: [{ type: 'combat', key: targetHexKey, won: attackerWon, report: combatReport }] };
}

// =========================================================================
// DISTRICTS, GOVERNMENTS & EVENT DIAL (Official TI Rulebook p. 9, 13, 14)
// =========================================================================

export function resolveDistrictEffect(state, playerId, hexKey, choice = 'auto') {
  const player = state.players[playerId];
  const hex = state.map.hexes[hexKey];
  if (!hex || !hex.district || hex.district.owner !== playerId) return null;

  const type = hex.district.type;
  const polders = player.civId === 'netherlands'; // Water adjacent to district counts as friendly of ALL terrain types!
  const selfAndAdj = [hex, ...hexNeighbors(hex.q, hex.r).map(n => state.map.hexes[n.key]).filter(Boolean)];

  const countMatchingTerrain = (pred) => selfAndAdj.filter(h => {
    if (polders && h.terrain === 'water') return true;
    return isFriendlyHex(h, playerId) && pred(h);
  }).length;

  let summary = '';
  if (type === 'campus') {
    const n = countMatchingTerrain(h => h.terrain === 'mountain' || !!h.naturalWonderId);
    const added = addTradeToken(state, playerId, 'science', n);
    summary = `學院：科技卡 +${added} 貿易標記`;
  } else if (type === 'commercial_hub') {
    const matureCount = getPlayerMatureCities(state, playerId).length;
    const desertCount = countMatchingTerrain(h => h.terrain === 'desert');
    const useMature = choice === 'mature' || (choice === 'auto' && matureCount >= desertCount);
    if (useMature) {
      let added = 0;
      for (let i = 0; i < matureCount; i++) {
        added += addTradeToken(state, playerId, player.focusRow[i % player.focusRow.length].type, 1);
      }
      summary = `商業中心（成熟城）：焦點列 +${added} 貿易標記`;
    } else {
      const added = addTradeToken(state, playerId, 'economy', desertCount);
      summary = `商業中心（沙漠）：經濟卡 +${added} 貿易標記`;
    }
  } else if (type === 'encampment') {
    // 1. Defeat barbarian or rival army within 2 spaces
    let defeated = '';
    const nearbyTarget = Object.values(state.map.hexes).find(h =>
      hexDistance(hex, h) <= 2 && (h.barbarianLetter || hasRivalArmyAtHex(state, h.key, playerId))
    );
    if (nearbyTarget) {
      if (nearbyTarget.barbarianLetter) {
        const bl = nearbyTarget.barbarianLetter;
        nearbyTarget.barbarianLetter = null;
        if (state.barbarians[bl]) { state.barbarians[bl].alive = false; state.barbarians[bl].hexKey = null; }
        addTradeToken(state, playerId, 'military', 1);
        defeated = `擊退蠻族 (${bl})`;
      } else {
        const ra = getArmiesAtHex(state, nearbyTarget.key).find(a => a.playerId !== playerId);
        if (ra) {
          state.players[ra.playerId].armies[ra.armyIndex].hexKey = null;
          defeated = `驅逐敵軍`;
        }
      }
    }
    // 2. Reinforce friendly control token within 2 spaces
    const toReinf = Object.values(state.map.hexes).find(h =>
      hexDistance(hex, h) <= 2 && h.controlOwner === playerId && !h.reinforced
    );
    if (toReinf) toReinf.reinforced = true;
    summary = `軍營：${defeated || '警戒'}${toReinf ? '＋強化 1 標記' : ''}`;
  } else if (type === 'industrial_zone') {
    const indSlot = getPlayerFocusSlot(player, 'industry');
    const forestCount = countMatchingTerrain(h => h.terrain === 'forest');
    if (choice === 'build_city' && indSlot.slot.tradeTokens >= 3 && player.citiesSupply > 0) {
      const spot = Object.keys(state.map.hexes).find(k => isLegalCitySpace(state, playerId, k, 5, 2).ok);
      if (spot) {
        indSlot.slot.tradeTokens -= 3;
        state.map.hexes[spot].cityOwner = playerId;
        player.citiesSupply -= 1;
        summary = `工業區：消耗 3 貿易標記免費建城！`;
      }
    }
    if (!summary) {
      const added = addTradeToken(state, playerId, 'industry', forestCount);
      summary = `工業區（森林）：工業卡 +${added} 貿易標記`;
    }
  } else if (type === 'theater_square') {
    const wonderCities = getPlayerCities(state, playerId).filter(c => !!c.wonderId);
    const spot = Object.keys(state.map.hexes).find(k => {
      const h = state.map.hexes[k];
      if (!isLegalControlTokenSpace(state, playerId, k, 5, { ignoreAdjacency: true }).ok) return false;
      if (hexDistance(hex, h) <= 2) return true;
      return wonderCities.some(wc => hexDistance(wc, h) <= 2);
    });
    if (spot && player.controlSupply > 0) {
      state.map.hexes[spot].controlOwner = playerId;
      player.controlSupply -= 1;
      claimResourceOrNW(state, playerId, state.map.hexes[spot]);
      summary = `劇院廣場：免費擴張 1 格領土`;
    } else {
      summary = `劇院廣場：無合法空格可放置`;
    }
  }

  pushLog(state, player.name, 'district', summary);
  return summary;
}

export function resolveGovernmentChoice(state, playerId, focusType) {
  const player = state.players[playerId];
  if (!focusType) return { ok: true, skipped: true };
  // Rulebook p. 13: "chooses one of their focus cards in either of their '1' slots"
  const slotIdx = player.focusRow.findIndex(s => s.type === focusType);
  if (slotIdx > 1 || slotIdx === -1) {
    return { ok: false, reason: '僅能選擇目前位於最左側兩個「1」槽位上的焦點卡來切換政體。' };
  }
  const gov = GOVERNMENTS.find(g => g.focusType === focusType);
  if (!gov) return { ok: false, reason: '找不到對應政體。' };
  player.government = gov.id;
  pushLog(state, player.name, 'government', `政體變革！採用【${gov.name}】（${gov.focusType}焦點卡結算 +2 槽位）。`);
  return { ok: true, government: gov };
}

export function resolveBarbarianMovement(state, rng = Math.random) {
  const dirIdx = Math.floor(rng() * 6);
  const dir = HEX_DIRS[dirIdx];
  const oppDir = HEX_DIRS[(dirIdx + 3) % 6];
  const movedEvents = [];

  for (const barb of Object.values(state.barbarians)) {
    if (!barb.alive || !barb.hexKey) continue;
    const startHex = state.map.hexes[barb.hexKey];
    if (!startHex) continue;

    // Clear old position
    startHex.barbarianLetter = null;

    let stepDir = dir;
    let curQ = startHex.q;
    let curR = startHex.r;
    let lastLandKey = startHex.key;
    let destKey = null;

    for (let guard = 0; guard < 12; guard++) {
      const nq = curQ + stepDir.dq;
      const nr = curR + stepDir.dr;
      const nk = hexKey(nq, nr);
      const nh = state.map.hexes[nk];
      if (!nh) {
        // Reached edge of map -> reverse direction!
        if (stepDir === dir) {
          stepDir = oppDir;
          curQ = startHex.q;
          curR = startHex.r;
          continue;
        } else {
          destKey = lastLandKey;
          break;
        }
      }
      if (nh.terrain === 'water') {
        curQ = nq; curR = nr;
        continue; // Keep moving across water!
      }
      destKey = nk;
      break;
    }

    if (!destKey) destKey = startHex.key;
    const destHex = state.map.hexes[destKey];

    // Official FAQ — Petra: barbarian moves in opposite direction (sliding across water) instead of entering Petra city/reinforced token
    const ownerId = destHex.cityOwner ?? destHex.controlOwner;
    if (ownerId !== null && hasWonder(state.players[ownerId], 'petra') && (destHex.cityOwner === ownerId || destHex.reinforced)) {
      let revQ = startHex.q;
      let revR = startHex.r;
      let revDest = lastLandKey;
      for (let g2 = 0; g2 < 12; g2++) {
        const nq = revQ + oppDir.dq;
        const nr = revR + oppDir.dr;
        const nk = hexKey(nq, nr);
        const nh = state.map.hexes[nk];
        if (!nh) { revDest = lastLandKey; break; }
        if (nh.terrain === 'water') { revQ = nq; revR = nr; continue; }
        revDest = nk;
        break;
      }
      destKey = revDest;
    }

    const finalHex = state.map.hexes[destKey];
    let hitArmy = false;
    // Official TI Rulebook p. 11: Army returns to Military card and Barbarian returns to its previous space
    const armiesHere = getArmiesAtHex(state, destKey);
    if (armiesHere.length > 0) {
      for (const a of armiesHere) {
        state.players[a.playerId].armies[a.armyIndex].hexKey = null;
        pushLog(state, '蠻族', 'barbarian', `${state.players[a.playerId].name} 的駐軍擋退蠻族 (${barb.letter})，軍隊撤回軍事卡待命，蠻族退回原格。`);
      }
      destKey = lastLandKey;
      hitArmy = true;
    }

    if (!hitArmy) {
      // Destroy caravans
      for (const c of getCaravansAtHex(state, destKey)) {
        state.players[c.playerId].caravans[c.caravanIndex].hexKey = null;
        pushLog(state, '蠻族', 'barbarian', `蠻族 (${barb.letter}) 劫掠了 ${state.players[c.playerId].name} 的商隊！`);
      }

      if (finalHex.capitalOwner !== null) {
        const capP = state.players[finalHex.capitalOwner];
        let disc = 0;
        for (const sl of capP.focusRow) {
          while (disc < 2 && sl.tradeTokens > 0) { sl.tradeTokens -= 1; disc++; }
        }
        pushLog(state, '蠻族', 'barbarian', `蠻族 (${barb.letter}) 襲擊 ${capP.name} 首都，損失 ${disc} 個貿易標記！`);
        destKey = lastLandKey;
      } else if (finalHex.cityOwner !== null) {
        const cp = state.players[finalHex.cityOwner];
        cp.citiesSupply += 1;
        finalHex.cityOwner = null;
        if (finalHex.wonderId) {
          cp.wonders = cp.wonders.filter(w => w !== finalHex.wonderId);
        }
        pushLog(state, '蠻族', 'barbarian', `蠻族 (${barb.letter}) 摧毀了 ${cp.name} 的城市！`);
      } else if (finalHex.controlOwner !== null) {
        const cp = state.players[finalHex.controlOwner];
        if (finalHex.reinforced) {
          finalHex.reinforced = false;
          destKey = lastLandKey;
          pushLog(state, '蠻族', 'barbarian', `${cp.name} 的強化標記擋退了蠻族 (${barb.letter})！`);
        } else {
          if (finalHex.district) {
            cp.districtsBuilt = cp.districtsBuilt.filter(d => d !== finalHex.district.type);
            finalHex.district = null;
          } else cp.controlSupply += 1;
          finalHex.controlOwner = null;
          if (finalHex.naturalWonderId) {
            cp.naturalWonders = cp.naturalWonders.filter(n => n.id !== finalHex.naturalWonderId);
          }
          pushLog(state, '蠻族', 'barbarian', `蠻族 (${barb.letter}) 摧毀了 ${cp.name} 的未強化標記！`);
        }
      }
    }

    // Collision avoidance: if another barbarian is already on destKey, stay on startHex
    const landHex = state.map.hexes[destKey];
    if (landHex.barbarianLetter && landHex.barbarianLetter !== barb.letter) {
      startHex.barbarianLetter = barb.letter;
      barb.hexKey = startHex.key;
    } else {
      landHex.barbarianLetter = barb.letter;
      barb.hexKey = destKey;
    }
    movedEvents.push({ letter: barb.letter, from: startHex.key, to: barb.hexKey });
  }

  pushLog(state, '世界事件', 'event', `蠻族大軍朝【${dir.label}】方向移動 1 格！`);
  return { dirIdx, dir, movedEvents };
}

export function resolveBarbarianSpawn(state) {
  let spawned = 0;
  for (const barb of Object.values(state.barbarians)) {
    if (barb.alive) continue;
    const sh = state.map.hexes[barb.spawnKey];
    if (!sh) continue;
    if (sh.cityOwner !== null || sh.controlOwner !== null || sh.cityStateId || sh.barbarianLetter) continue;
    // Respawn kills caravan or army on spawn hex
    for (const a of getArmiesAtHex(state, sh.key)) state.players[a.playerId].armies[a.armyIndex].hexKey = null;
    for (const c of getCaravansAtHex(state, sh.key)) state.players[c.playerId].caravans[c.caravanIndex].hexKey = null;
    sh.barbarianLetter = barb.letter;
    barb.hexKey = sh.key;
    barb.alive = true;
    spawned++;
  }
  pushLog(state, '世界事件', 'event', spawned > 0 ? `蠻族重生：${spawned} 支蠻族返回荒野！` : `蠻族重生：無空餘重生點。`);
  return spawned;
}

export function resolveWonderCycle(state) {
  const cycled = [];
  for (const type of ['cultural', 'economic', 'scientific', 'military']) {
    const slot = state.wonderMarket[type];
    if (!slot) continue;
    if ((slot.discountTokens || 0) >= 1) {
      const removed = WONDER_MAP[slot.wonderId];
      const nextId = state.wonderDecks[type].shift() || null;
      state.wonderMarket[type] = nextId ? { wonderId: nextId, discountTokens: 0 } : null;
      cycled.push(`${removed.name} 汰換`);
    } else {
      slot.discountTokens = 1;
      cycled.push(`${WONDER_MAP[slot.wonderId].name} 折扣 -1`);
    }
  }
  pushLog(state, '世界事件', 'event', `奇觀流轉：${cycled.join('、')}。`);
}

// =========================================================================
// VICTORY AGENDAS & TIEBREAKERS (All 24 Official Agendas!)
// =========================================================================

export function evaluateAgendaProgress(state, playerId, agendaId) {
  const player = state.players[playerId];
  const cities = getPlayerCities(state, playerId);
  const matureCities = getPlayerMatureCities(state, playerId);
  const friendlyHexes = getPlayerFriendlyHexes(state, playerId);

  switch (agendaId) {
    case 'fortified': {
      const forts = cities.filter(h => h.isFort).length;
      return { current: forts, target: 1, met: forts >= 1 };
    }
    case 'expeditionary': {
      const forts = cities.filter(h => h.isFort).length;
      return { current: forts, target: 2, met: forts >= 2 };
    }
    case 'defensive': {
      const reinf = Object.values(state.map.hexes).filter(h => h.controlOwner === playerId && h.reinforced).length;
      return { current: reinf, target: 15, met: reinf >= 15 };
    }
    case 'devastating': {
      const v = player.stats.maxAttackCombatValue || 0;
      return { current: v, target: 16, met: v >= 16 };
    }
    case 'diplomatic': {
      // Official TI Rulebook & rules_v3: Ottoman's Ibrahim is NOT a diplomacy card
      const sources = new Set(
        player.diplomacyHeld
          .filter(d => d.kind !== 'ibrahim')
          .map(d => (d.kind === 'city-state' ? `cs_${d.cityStateId}` : `p_${d.fromPlayerId}`))
      );
      return { current: sources.size, target: 4, met: sources.size >= 4 };
    }
    case 'hoarder': {
      const resTotal = Object.values(player.resources).reduce((a, b) => a + b, 0) + player.naturalWonders.length;
      return { current: resTotal, target: 5, met: resTotal >= 5 };
    }
    case 'expansionist': {
      // Official TI Rulebook p. 8: Forts count as their own tile
      const tiles = new Set(cities.map(h => (h.isFort ? `fort_${h.key}` : h.tileId)));
      return { current: tiles.size, target: 6, met: tiles.size >= 6 };
    }
    case 'prolific': {
      const byEra = {};
      for (const wid of player.wonders) {
        const era = WONDER_MAP[wid]?.era;
        byEra[era] = (byEra[era] || 0) + 1;
      }
      const best = Math.max(0, ...Object.values(byEra));
      return { current: best, target: 2, met: best >= 2 };
    }
    case 'industrious': {
      return { current: player.districtsBuilt.length, target: 5, met: player.districtsBuilt.length >= 5 };
    }
    case 'progressive': {
      const eras = new Set(player.wonders.map(wid => WONDER_MAP[wid]?.era).filter(Boolean));
      return { current: eras.size, target: 3, met: eras.size >= 3 };
    }
    case 'provincial': {
      // Official TI Rulebook p. 8: Forts count as their own tile
      const tiles = new Set(matureCities.map(h => (h.isFort ? `fort_${h.key}` : h.tileId)));
      return { current: tiles.size, target: 4, met: tiles.size >= 4 };
    }
    case 'diversified': {
      const types = new Set(player.wonders.map(wid => WONDER_MAP[wid]?.type).filter(Boolean));
      return { current: types.size, target: 3, met: types.size >= 3 };
    }
    case 'technophile_ti': {
      const lv4 = player.focusRow.filter(s => FOCUS_CARD_MAP[s.cardId]?.level === 4).length;
      return { current: lv4, target: 3, met: lv4 >= 3 };
    }
    case 'technophile_base': {
      return { current: player.techDial, target: 24, met: player.techDial >= 24 };
    }
    case 'scholarly': {
      const cnt = player.wonders.filter(wid => WONDER_MAP[wid]?.type === 'scientific').length;
      return { current: cnt, target: 2, met: cnt >= 2 };
    }
    case 'civilized': {
      return { current: cities.length, target: 8, met: cities.length >= 8 };
    }
    case 'money_grubber': {
      const cnt = player.wonders.filter(wid => WONDER_MAP[wid]?.type === 'economic').length;
      return { current: cnt, target: 2, met: cnt >= 2 };
    }
    case 'warmonger': {
      const cs = Object.values(state.conqueredCityStates).filter(c => c.ownerId === playerId).length;
      const met = player.stats.defeatedRivalCapital || cs >= 2;
      return { current: player.stats.defeatedRivalCapital ? 2 : cs, target: 2, met };
    }
    case 'paranoid': {
      const cnt = player.wonders.filter(wid => WONDER_MAP[wid]?.type === 'military').length;
      return { current: cnt, target: 2, met: cnt >= 2 };
    }
    case 'explorer': {
      const cnt = friendlyHexes.filter(h => isAdjacentToWaterOrEdge(state.map.hexes, h.key)).length;
      return { current: cnt, target: 15, met: cnt >= 15 };
    }
    case 'aesthetic': {
      const cnt = player.wonders.filter(wid => WONDER_MAP[wid]?.type === 'cultural').length;
      return { current: cnt, target: 2, met: cnt >= 2 };
    }
    case 'populous': {
      return { current: matureCities.length, target: 5, met: matureCities.length >= 5 };
    }
    case 'preservationist': {
      return { current: player.naturalWonders.length, target: 2, met: player.naturalWonders.length >= 2 };
    }
    default:
      return { current: 0, target: 1, met: false };
  }
}

export function updateVictoryTokens(state) {
  const newlyClaimed = [];
  for (const player of state.players) {
    for (const vcId of state.victoryCards) {
      const vc = VICTORY_CARD_MAP[vcId];
      const anyMet = vc.agendas.some(ag => evaluateAgendaProgress(state, player.id, ag.id).met);
      const alreadyHas = player.victoryTokens.includes(vcId);

      if (vc.continuous) {
        // Fort victory cards must be continually satisfied!
        if (anyMet && !alreadyHas) {
          player.victoryTokens.push(vcId);
          newlyClaimed.push({ playerId: player.id, vcId });
          pushLog(state, player.name, 'victory', `達成堡壘議程【${vc.agendas[0].name}】！`);
        } else if (!anyMet && alreadyHas) {
          player.victoryTokens = player.victoryTokens.filter(id => id !== vcId);
          pushLog(state, player.name, 'victory', `失去堡壘控制，移除【${vc.agendas[0].name}】勝利標記！`);
        }
      } else if (anyMet && !alreadyHas) {
        player.victoryTokens.push(vcId);
        newlyClaimed.push({ playerId: player.id, vcId });
        const metAg = vc.agendas.find(ag => evaluateAgendaProgress(state, player.id, ag.id).met);
        pushLog(state, player.name, 'victory', `完成勝利議程【${metAg.name}】（目前 ${player.victoryTokens.length}/${state.requiredVictories}）！`);
      }
    }
  }
  return newlyClaimed;
}

export function checkEndOfRoundVictory(state) {
  updateVictoryTokens(state);
  const qualifiers = state.players.filter(p => p.victoryTokens.length >= state.requiredVictories);
  if (qualifiers.length === 0) return null;

  // Official tie-breaker chain: Victory tokens -> Wonders -> Tech Dial -> Cities -> Friendly Territory
  qualifiers.sort((a, b) => {
    if (b.victoryTokens.length !== a.victoryTokens.length) return b.victoryTokens.length - a.victoryTokens.length;
    if (b.wonders.length !== a.wonders.length) return b.wonders.length - a.wonders.length;
    if (b.techDial !== a.techDial) return b.techDial - a.techDial;
    const ca = getPlayerCities(state, a.id).length;
    const cb = getPlayerCities(state, b.id).length;
    if (cb !== ca) return cb - ca;
    return getPlayerFriendlyHexes(state, b.id).length - getPlayerFriendlyHexes(state, a.id).length;
  });

  const champ = qualifiers[0];
  state.winner = {
    playerId: champ.id,
    civId: champ.civId,
    name: champ.name,
    round: state.round,
    victoryCount: champ.victoryTokens.length,
    wondersCount: champ.wonders.length,
    territoryCount: getPlayerFriendlyHexes(state, champ.id).length,
    reason: `完成 ${champ.victoryTokens.length}/${state.requiredVictories} 項勝利議程！`,
  };
  state.phase = 'game_over';
  pushLog(state, champ.name, 'victory', `🏆 文明輝煌勝利！${champ.name} 在第 ${state.round} 回合達成 ${champ.victoryTokens.length} 項議程，締造不朽帝國！`);
  return state.winner;
}

// End current player's turn and advance to next player (and Event Dial at start of First Player's turn!)
export function endPlayerTurn(state, rng = Math.random) {
  const player = state.players[state.activePlayerIndex];
  player.stats.turnsTaken += 1;

  // University of Sankore: if upgraded card this turn, swap 2 non-science cards (auto-boost highest useful!)
  if (player.upgradedCardThisTurn && hasWonder(player, 'university_of_sankore')) {
    const nonSci = player.focusRow.map((s, i) => ({ s, i })).filter(x => x.s.type !== 'science');
    if (nonSci.length >= 2) {
      const a = nonSci[0].i;
      const b = nonSci[nonSci.length - 1].i;
      [player.focusRow[a], player.focusRow[b]] = [player.focusRow[b], player.focusRow[a]];
      pushLog(state, player.name, 'wonder', `【桑科雷大學】交換焦點卡位置以最佳化下回合強度。`);
    }
  }

  // Reset turn-scoped flags
  player.wonAttackThisTurn = false;
  player.upgradedCardThisTurn = false;
  player.scorchedEarthUsedThisTurn = false;
  player.capitalismUsedThisTurn = false;
  player.cartographyUsedThisTurn = false;
  player.culturalExchangeUsedThisTurn = false;
  player.tradedTargetsThisTurn = [];
  for (const a of player.armies) { a.movedThisTurn = false; a.exploredThisTurn = false; }
  for (const c of player.caravans) { c.movedThisTurn = false; c.exploredThisTurn = false; }
  for (const nw of player.naturalWonders) nw.spentThisTurn = false;
  for (const sl of player.focusRow) sl.cityStateUsedThisTurn = false;

  updateVictoryTokens(state);

  // Next player clockwise
  const nextIdx = (state.activePlayerIndex + 1) % state.players.length;
  state.activePlayerIndex = nextIdx;

  const roundEvents = [];
  if (nextIdx === state.firstPlayerIndex) {
    // Check victory BEFORE resolving Event Dial (Official Rulebook p. 8)
    const winner = checkEndOfRoundVictory(state);
    if (winner) return { winner, roundEvents };

    state.round += 1;
    for (const p of state.players) p.attackedThisRound = false;

    // Rotate Event Dial clockwise
    const dialDef = state.ruleset === 'terra-incognita' ? EVENT_DIAL_TI : EVENT_DIAL_BASE;
    state.eventDialIndex = (state.eventDialIndex + 1) % dialDef.length;
    const wedge = dialDef[state.eventDialIndex];
    roundEvents.push({ type: 'event_dial', wedge });

    for (const ev of wedge.events) {
      if (ev === 'barbarian_spawn') {
        resolveBarbarianSpawn(state);
      } else if (ev === 'barbarian_move') {
        const bm = resolveBarbarianMovement(state, rng);
        roundEvents.push({ type: 'barbarian_move', ...bm });
      } else if (ev === 'districts') {
        for (let offset = 0; offset < state.players.length; offset++) {
          const pid = (state.firstPlayerIndex + offset) % state.players.length;
          const distHexes = Object.values(state.map.hexes).filter(h => h.district?.owner === pid);
          for (const dh of distHexes) resolveDistrictEffect(state, pid, dh.key);
        }
      } else if (ev === 'government') {
        // AI players choose immediately; Human player gets interactive modal if eligible!
        for (let offset = 0; offset < state.players.length; offset++) {
          const pid = (state.firstPlayerIndex + offset) % state.players.length;
          const p = state.players[pid];
          if (!p.isHuman) {
            const pickType = p.focusRow[0]?.type;
            if (pickType) resolveGovernmentChoice(state, pid, pickType);
          } else {
            const govPrompt = { type: 'government', playerId: pid, choices: [p.focusRow[0].type, p.focusRow[1].type] };
            if (!state.pending) {
              state.pending = govPrompt;
            } else {
              state.pendingQueue = state.pendingQueue || [];
              state.pendingQueue.push(govPrompt);
            }
          }
        }
      } else if (ev === 'wonder_cycle') {
        resolveWonderCycle(state);
      } else if (ev === 'trade') {
        for (const p of state.players) {
          const mc = getPlayerMatureCities(state, p.id).length;
          for (let i = 0; i < mc; i++) addTradeToken(state, p.id, p.focusRow[i % p.focusRow.length].type, 1);
        }
        pushLog(state, '世界事件', 'event', `成熟城市貿易結算完成。`);
      }
    }
    updateVictoryTokens(state);
  }

  // Trigger Start-of-Turn Passive Wonders / Leader Abilities for next active player
  applyStartOfTurnAutoEffects(state, state.activePlayerIndex);

  return { winner: state.winner, roundEvents };
}

export function applyStartOfTurnAutoEffects(state, playerId) {
  const player = state.players[playerId];
  if (!player) return;

  // Poland Lithuanian Union (First turn): take 1 diplomacy card from a rival
  if (player.civId === 'poland' && player.stats.turnsTaken === 0 && player.polandUnionTargetId === null) {
    const rival = state.players.find(p => p.id !== playerId && p.diplomacyDeck.length > 0);
    if (rival) {
      player.polandUnionTargetId = rival.id;
      const [dc] = rival.diplomacyDeck.splice(0, 1);
      player.diplomacyHeld.push({ kind: 'player', cardId: dc.cardId, fromPlayerId: rival.id });
      pushLog(state, player.name, 'ability', `【立陶宛聯邦】與 ${rival.name} 結盟，獲得外交卡【${DIPLOMACY_MAP[dc.cardId].name}】！`);
    }
  }

  // Ottoman Grand Vizier: assign Ibrahim to rival with most cities/threat if unassigned
  if (player.civId === 'ottoman') {
    const rivals = state.players.filter(p => p.id !== playerId);
    if (rivals.length > 0 && player.ibrahimTargetId === null) {
      const target = rivals[0];
      player.ibrahimTargetId = target.id;
      target.diplomacyHeld.push({ kind: 'ibrahim', cardId: 'dip_ibrahim', fromPlayerId: playerId });
      pushLog(state, player.name, 'ability', `【大維齊爾】派遣「易卜拉欣」駐節 ${target.name}！`);
    }
  }

  // Oracle: at start of turn, swap 2 adjacent focus cards if beneficial (promotes rightmost useful card)
  if (hasWonder(player, 'oracle') && player.focusRow.length >= 2) {
    const iA = player.focusRow.length - 2;
    const iB = player.focusRow.length - 1;
    if (player.focusRow[iA].tradeTokens > player.focusRow[iB].tradeTokens) {
      [player.focusRow[iA], player.focusRow[iB]] = [player.focusRow[iB], player.focusRow[iA]];
      pushLog(state, player.name, 'wonder', `【神諭所】回合開始自動交換相鄰焦點卡，強化高槽位輸出。`);
    }
  }

  // Great Zimbabwe: move stored trade tokens onto focus row
  if (hasWonder(player, 'great_zimbabwe') && player.greatZimbabweTokens > 0) {
    for (const sl of player.focusRow) {
      while (player.greatZimbabweTokens > 0 && sl.tradeTokens < 3) {
        sl.tradeTokens += 1;
        player.greatZimbabweTokens -= 1;
      }
    }
  }

  // Colosseum: reinforce 1 control token adjacent to a friendly city
  if (hasWonder(player, 'colosseum')) {
    const cities = getPlayerCities(state, playerId);
    const target = Object.values(state.map.hexes).find(h =>
      h.controlOwner === playerId && !h.reinforced && cities.some(c => hexDistance(c, h) === 1)
    );
    if (target) {
      target.reinforced = true;
      pushLog(state, player.name, 'wonder', `【羅馬競技場】自動強化城市旁 1 個控制標記。`);
    }
  }

  // Hanging Gardens: place 1 control token on space <= 4 adjacent to city
  if (hasWonder(player, 'hanging_gardens') && player.controlSupply > 0) {
    const spot = Object.keys(state.map.hexes).find(k => isLegalControlTokenSpace(state, playerId, k, 4).ok);
    if (spot) {
      state.map.hexes[spot].controlOwner = playerId;
      player.controlSupply -= 1;
      claimResourceOrNW(state, playerId, state.map.hexes[spot]);
      pushLog(state, player.name, 'wonder', `【空中花園】於城市旁免費放置 1 個控制標記。`);
    }
  }

  // Forbidden City: destroy 1 rival control token adjacent to friendly space
  if (hasWonder(player, 'forbidden_city')) {
    const target = Object.values(state.map.hexes).find(h =>
      h.controlOwner !== null && h.controlOwner !== playerId && !hasRivalArmyAtHex(state, h.key, playerId) &&
      hexNeighbors(h.q, h.r).some(n => isFriendlyHex(state.map.hexes[n.key] || {}, playerId))
    );
    if (target) {
      const rOwner = state.players[target.controlOwner];
      if (target.district) { rOwner.districtsBuilt = rOwner.districtsBuilt.filter(d => d !== target.district.type); target.district = null; }
      else rOwner.controlSupply += 1;
      target.controlOwner = null;
      target.reinforced = false;
      pushLog(state, player.name, 'wonder', `【紫禁城】移除了 ${rOwner.name} 鄰近我方的控制標記！`);
    }
  }

  // Eiffel Tower: convert 1 rival control token
  if (hasWonder(player, 'eiffel_tower') && player.controlSupply > 0) {
    const target = Object.values(state.map.hexes).find(h =>
      h.controlOwner !== null && h.controlOwner !== playerId && !hasRivalArmyAtHex(state, h.key, playerId)
    );
    if (target) {
      const rOwner = state.players[target.controlOwner];
      if (target.district) { rOwner.districtsBuilt = rOwner.districtsBuilt.filter(d => d !== target.district.type); target.district = null; }
      else rOwner.controlSupply += 1;
      target.controlOwner = playerId;
      target.reinforced = false;
      player.controlSupply -= 1;
      pushLog(state, player.name, 'wonder', `【艾菲爾鐵塔】文化影響轉化了 ${rOwner.name} 的領土！`);
    }
  }
}

// =========================================================================
// INFORMATION ISOLATION FOR AI (No peeking at unrevealed tile stack / wonder decks!)
// =========================================================================

export function getVisibleStateForPlayer(state, playerId) {
  return {
    ...state,
    map: {
      ...state.map,
      // AI only knows COUNT of remaining tiles, NEVER which tiles are next!
      tileStack: state.map.tileStack.map(() => 'HIDDEN'),
    },
    wonderDecks: Object.fromEntries(
      Object.entries(state.wonderDecks).map(([k, arr]) => [k, arr.map(() => 'HIDDEN')])
    ),
  };
}

// =========================================================================
// STAGE 2: PENDING PROMPT QUEUE & WONDER BONUS ACTIONS
// (Venetian Arsenal + Estádio do Maracanã — compatible with existing save schema)
// =========================================================================

export function enqueuePendingPrompt(state, prompt) {
  if (!prompt) return;
  if (!state.pending) {
    state.pending = prompt;
  } else {
    state.pendingQueue = state.pendingQueue || [];
    state.pendingQueue.push(prompt);
  }
}

export function advancePendingQueue(state) {
  if (Array.isArray(state.pendingQueue) && state.pendingQueue.length > 0) {
    state.pending = state.pendingQueue.shift();
    if (state.pendingQueue.length === 0) delete state.pendingQueue;
  } else {
    state.pending = null;
  }
  return state.pending;
}

// Determine eligible post-action bonus wonder triggers based on wonders owned BEFORE the action resolved
export function getPostActionWonderBonuses(state, playerId, {
  focusType,
  resolvedStrength,
  hadVenetianArsenal = null,
  hadMaracana = null,
} = {}) {
  const player = state.players[playerId];
  if (!player || !focusType) return [];
  const bonuses = [];

  const ownsVenetian = hadVenetianArsenal !== null ? hadVenetianArsenal : hasWonder(player, 'venetian_arsenal');
  if (ownsVenetian && resolvedStrength >= 5) {
    bonuses.push({
      type: 'wonder_bonus',
      wonderId: 'venetian_arsenal',
      playerId,
      focusType,
      overrideSlotIndex: 0, // Resolve again as if in Slot 1
      skipReset: true,
    });
  }

  const ownsMaracana = hadMaracana !== null ? hadMaracana : hasWonder(player, 'estadio_do_maracana');
  if (ownsMaracana && focusType !== 'economy') {
    bonuses.push({
      type: 'wonder_bonus',
      wonderId: 'estadio_do_maracana',
      playerId,
      focusType: 'economy',
      overrideSlotIndex: null, // Resolve Economy at its current slot WITHOUT resetting
      skipReset: true,
    });
  }

  return bonuses;
}

// Reset unit turn flags when activating a bonus Economy or Military resolution
export function prepareBonusActionUnits(state, playerId, focusType) {
  const player = state.players[playerId];
  if (!player) return;
  if (focusType === 'economy') {
    player.tradedTargetsThisTurn = [];
    for (const c of player.caravans) {
      c.movedThisTurn = false;
      c.exploredThisTurn = false;
    }
  } else if (focusType === 'military') {
    for (const a of player.armies) {
      a.movedThisTurn = false;
      a.exploredThisTurn = false;
    }
  }
}

// Check whether a wonder bonus prompt currently has at least one legal/useful target
export function checkWonderBonusAvailability(state, playerId, bonus) {
  const player = state.players[playerId];
  if (!player || !bonus) return { available: false, reason: '無效的奇觀加乘狀態。', eff: null };
  const info = getPlayerFocusSlot(player, bonus.focusType);
  if (!info) return { available: false, reason: '找不到對應的焦點卡。', eff: null };

  const eff = getEffectiveSlot(state, playerId, bonus.focusType, bonus.overrideSlotIndex ?? null);
  const card = info.card;
  const ft = bonus.focusType;

  if (ft === 'science') {
    return { available: true, reason: `可額外推進科技轉盤 +${eff.strength + (card.effect?.bonusSteps || 0)} 格`, eff };
  }
  if (ft === 'culture') {
    if (player.controlSupply <= 0) {
      return { available: false, reason: '控制標記存量已耗盡，建議略過。', eff };
    }
    const legal = getLegalCultureTargets(state, playerId, eff.strength, card);
    return legal.length > 0
      ? { available: true, reason: `地圖上有 ${legal.length} 處合法格可放置控制標記`, eff }
      : { available: false, reason: `目前無符合強度 ${eff.strength} 之合法放置格，建議略過。`, eff };
  }
  if (ft === 'industry') {
    const cities = getLegalCityTargets(state, playerId, eff.strength, card);
    const wonders = getLegalWonderOptions(state, playerId, eff.strength, card, info.slot.tradeTokens, info.slot.cityStateTokens.length > 0);
    const canWonder = wonders.some(o => o.canBuild);
    if (cities.length > 0 || canWonder) {
      return {
        available: true,
        reason: `${cities.length > 0 ? `可建城 ${cities.length} 處` : ''}${cities.length > 0 && canWonder ? '、' : ''}${canWonder ? '可建造世界奇觀' : ''}`,
        eff,
      };
    }
    return { available: false, reason: `強度 ${eff.strength} 下目前無合法建城格且產能不足以建奇觀，建議略過。`, eff };
  }
  if (ft === 'growth') {
    const { legalKeys, availableDistricts } = getLegalDistrictTargets(state, playerId, eff.strength, card);
    const reinf = getLegalReinforceTargets(state, playerId);
    if ((legalKeys.length > 0 && availableDistricts.length > 0) || reinf.length > 0) {
      return {
        available: true,
        reason: `${legalKeys.length > 0 && availableDistricts.length > 0 ? `可建行政區 ${legalKeys.length} 處` : ''}${legalKeys.length > 0 && availableDistricts.length > 0 && reinf.length > 0 ? '、' : ''}${reinf.length > 0 ? `可強化標記 ${reinf.length} 處` : ''}`,
        eff,
      };
    }
    return { available: false, reason: `強度 ${eff.strength} 下目前無合法行政區或可強化標記，建議略過。`, eff };
  }
  if (ft === 'economy') {
    // Check caravans assuming fresh bonus movement
    const moves = getLegalCaravanMoves(state, playerId, 0, eff.strength, card, info.slot.tradeTokens);
    const anyReachable = moves.reachable.length > 0 || player.caravans.some((c, i) => {
      const prevMoved = c.movedThisTurn;
      c.movedThisTurn = false;
      const m = getLegalCaravanMoves(state, playerId, i, eff.strength, card, info.slot.tradeTokens);
      c.movedThisTurn = prevMoved;
      return m.reachable.length > 0;
    });
    return anyReachable
      ? { available: true, reason: `商隊可免費移動／貿易（目前強度 ${eff.strength}，不重置經濟卡）`, eff }
      : { available: false, reason: `目前無合法商隊移動格，建議略過。`, eff };
  }
  if (ft === 'military') {
    if (state.ruleset === 'terra-incognita') {
      const anyReachable = player.armies.some((a, i) => {
        const prevMoved = a.movedThisTurn;
        a.movedThisTurn = false;
        const m = getLegalArmyMoves(state, playerId, i, eff.strength, card);
        a.movedThisTurn = prevMoved;
        return m.reachable.length > 0;
      });
      return anyReachable
        ? { available: true, reason: `軍隊可於強度 ${eff.strength} 下追加行軍或進攻`, eff }
        : { available: false, reason: `強度 ${eff.strength} 下目前無合法行軍或進攻格，建議略過。`, eff };
    }
    const atk = getBaseMilitaryAttackTargets(state, playerId, card);
    return atk.length > 0
      ? { available: true, reason: `本體規則可追加攻擊 ${atk.length} 處目標`, eff }
      : { available: false, reason: `目前無合法攻擊目標，建議略過。`, eff };
  }

  return { available: false, reason: '無可用行動。', eff };
}

