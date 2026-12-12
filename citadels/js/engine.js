// Citadels Classic 2000 + The Dark City (2004) — Pure Deterministic Rules Engine
// 100% clean-room implementation. All actions go through act(state, pid, action).
// Hidden information is strictly isolated via viewFor(state, viewerPid).

import {
  APP_VERSION,
  SCHEMA_VERSION,
  CHARACTERS,
  CHAR_BY_ID,
  DIST_BY_ID,
  PRESET_MODES,
  AI_PLAYER_NAMES,
  SEAT_ACCENTS,
  getDraftRules,
  buildDistrictDeck,
  normalizeCharacterSet
} from './data.js';

export const MAX_ROUNDS = 45;
const MAX_LOGS = 180;

// ============================================================================
// Deterministic PRNG & Utilities
// ============================================================================
function nextRand(state) {
  let t = (state.seed = (state.seed + 0x6D2B79F5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function shuffleInPlace(state, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand(state) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

function addLog(state, type, text, meta = {}) {
  state.logSeq = (state.logSeq || 0) + 1;
  state.logs.push({
    id: state.logSeq,
    round: state.round,
    type,
    text,
    ...meta
  });
  if (state.logs.length > MAX_LOGS) {
    state.logs.splice(0, state.logs.length - MAX_LOGS);
  }
}

function drawFromDeck(state, count) {
  const drawn = [];
  for (let i = 0; i < count; i++) {
    if (state.deck.length === 0) break;
    drawn.push(state.deck.shift());
  }
  return drawn;
}

function returnToDeckBottom(state, cards) {
  for (const c of cards) state.deck.push(c);
}

export function hasDistrict(player, districtId) {
  return player.city.some(d => d.id === districtId);
}

export function effectiveDistrictCost(card) {
  return card.cost + (card.beautified ? 1 : 0);
}

export function countDuplicatesInCity(city) {
  const seen = new Set();
  let dupPairs = 0;
  for (const c of city) {
    if (seen.has(c.id)) dupPairs++;
    else seen.add(c.id);
  }
  return dupPairs;
}

export function canPlaceDistrictInCity(player, districtId, allowDuplicateOverride = false) {
  if (allowDuplicateOverride) return true;
  const alreadyHas = player.city.some(c => c.id === districtId);
  if (!alreadyHas) return true;
  if (hasDistrict(player, 'quarry')) {
    // Dark City official rule: Quarry allows at most ONE duplicate district pair in your city
    return countDuplicatesInCity(player.city) === 0;
  }
  return false;
}

export function buildCostFor(player, card) {
  let cost = card.cost;
  if (card.color === 'purple' && card.id !== 'factory' && hasDistrict(player, 'factory')) {
    cost = Math.max(0, cost - 1);
  }
  return cost;
}

export function getActiveWinTarget(state) {
  if (state.bellTowerActive && state.players.some(p => hasDistrict(p, 'bell_tower'))) {
    return Math.max(4, state.baseWinTarget - 1);
  }
  return state.baseWinTarget;
}

export function isCityCompleted(state, player) {
  return player.city.length >= getActiveWinTarget(state);
}

function transferCrown(state, newOwnerPid) {
  const prevOwner = state.crownOwner;
  if (prevOwner === newOwnerPid) return;
  state.crownOwner = newOwnerPid;
  addLog(state, 'crown', `${state.players[newOwnerPid].name} 獲得皇冠！`, { pid: newOwnerPid });
  // Throne Room: whenever the Crown switches from one player to another, owner gains 1 gold
  for (const p of state.players) {
    if (hasDistrict(p, 'throne_room')) {
      p.gold += 1;
      addLog(state, 'district', `${p.name} 的「王座廳」觸發，因皇冠易主獲得 +1 金幣。`, { pid: p.id });
    }
  }
}

function findPlayerWithChar(state, charId) {
  for (const p of state.players) {
    if (p.chosenChars.includes(charId)) return p.id;
  }
  return null;
}

function isAdjacentSeat(playerCount, seatA, seatB) {
  if (seatA === seatB) return false;
  const left = (seatA - 1 + playerCount) % playerCount;
  const right = (seatA + 1) % playerCount;
  return seatB === left || seatB === right;
}

function getRank4CharId(state) {
  return state.characterSet.find(cid => CHAR_BY_ID[cid]?.rank === 4) || null;
}

function hasTaxCollectorInGame(state) {
  return state.characterSet.includes('tax_collector');
}

function collectTaxOnBuild(state, builderPid) {
  if (!hasTaxCollectorInGame(state)) return;
  const builder = state.players[builderPid];
  const tcPid = findPlayerWithChar(state, 'tax_collector');
  // Tax Collector does not pay tax to themselves; also skip if builder has 0 gold left
  if (builderPid === tcPid) return;
  if (builder.gold <= 0) return;

  builder.gold -= 1;
  // If Tax Collector already revealed and alive, gold goes directly to them; else into taxPool
  const tcRevealed = tcPid !== null && state.roundState.revealedChars.includes('tax_collector') &&
    state.roundState.assassinatedChar !== 'tax_collector';
  if (tcRevealed) {
    state.players[tcPid].gold += 1;
    addLog(state, 'tax', `${builder.name} 建造後繳納 1 金稅金給稅務官 ${state.players[tcPid].name}。`, { from: builderPid, to: tcPid });
  } else {
    state.roundState.taxPool += 1;
    addLog(state, 'tax', `${builder.name} 建造後繳納 1 金至稅務官稅金池（累積 ${state.roundState.taxPool} 金）。`, { from: builderPid });
  }
}

// ============================================================================
// Create New Game
// ============================================================================
export function createGame(options = {}) {
  const playerCount = Math.max(2, Math.min(8, Number(options.playerCount ?? 5)));
  const presetKey = options.preset || 'dark_city';
  const preset = PRESET_MODES[presetKey] || PRESET_MODES.dark_city;

  const useDarkCityDistricts = options.useDarkCityDistricts !== undefined
    ? Boolean(options.useDarkCityDistricts)
    : preset.useDarkCityDistricts;

  const rawChars = Array.isArray(options.characters) && options.characters.length >= 8
    ? options.characters
    : preset.characters;
  const characterSet = normalizeCharacterSet(rawChars, playerCount);

  const ruleMode = options.ruleMode === 'quick' ? 'quick' : 'official';
  const officialTarget = playerCount === 8 ? 7 : 8;
  const baseWinTarget = ruleMode === 'quick'
    ? Math.max(5, Math.min(7, Number(options.targetDistricts || 6)))
    : officialTarget;

  const difficulty = ['easy', 'normal', 'hard', 'master'].includes(options.difficulty)
    ? options.difficulty
    : 'normal';

  const humanSeats = Array.isArray(options.humanSeats) && options.humanSeats.length > 0
    ? options.humanSeats.filter(s => s >= 0 && s < playerCount)
    : [0];

  const seed = Number.isFinite(options.seed)
    ? (options.seed >>> 0)
    : ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);

  const state = {
    appVersion: APP_VERSION,
    schemaVersion: SCHEMA_VERSION,
    gameId: `cit_${seed.toString(16)}_${Date.now().toString(36)}`,
    seed,
    mode: humanSeats.length > 1 ? 'local_multi' : 'single_ai',
    preset: presetKey,
    ruleMode,
    useDarkCityDistricts,
    characterSet,
    baseWinTarget,
    bellTowerActive: false,
    bellTowerOwner: null,
    difficulty,
    round: 1,
    phase: 'draft', // 'draft' | 'turn' | 'gameover'
    crownOwner: 0,
    firstCompletedBy: null,
    finalRound: false,
    deck: [],
    players: [],
    draft: null,
    roundState: null,
    turn: null,
    pending: null, // pending interactive sub-step
    scores: null,
    winnerPids: [],
    logs: [],
    logSeq: 0,
    stats: {
      totalBuilds: 0,
      assassinations: 0,
      thefts: 0,
      destructions: 0,
      swaps: 0
    }
  };

  // Build & shuffle district deck
  state.deck = buildDistrictDeck(useDarkCityDistricts);
  shuffleInPlace(state, state.deck);

  // Choose random starting Crown owner (or seat 0 if specified)
  state.crownOwner = Number.isInteger(options.startingCrown)
    ? (options.startingCrown % playerCount)
    : Math.floor(nextRand(state) * playerCount);

  // Create players: each starts with 2 gold and 4 district cards (official Classic 2000 rule)
  let aiNameIdx = 0;
  for (let i = 0; i < playerCount; i++) {
    const isHuman = humanSeats.includes(i);
    const customName = options.playerNames?.[i];
    const name = customName || (isHuman
      ? (humanSeats.length === 1 ? '你（領主）' : `玩家 ${i + 1}`)
      : AI_PLAYER_NAMES[aiNameIdx++ % AI_PLAYER_NAMES.length]);
    const hand = drawFromDeck(state, 4);
    state.players.push({
      id: i,
      name,
      isHuman,
      accent: SEAT_ACCENTS[i % SEAT_ACCENTS.length],
      gold: 2,
      hand,
      city: [],
      chosenChars: [],
      revealedChars: [],
      completedRound: null
    });
  }

  addLog(state, 'system', `對局開始！${playerCount} 人局（${ruleMode === 'official' ? `官方完城 ${baseWinTarget} 座` : `自訂快速模式 ${baseWinTarget} 座`}），${state.players[state.crownOwner].name} 持有起始皇冠。`);
  startDraftPhase(state);
  return state;
}

// ============================================================================
// Draft Phase (2–8 Players Official Rules)
// ============================================================================
function startDraftPhase(state) {
  const rules = getDraftRules(state.players.length, state.characterSet.length === 9);
  for (const p of state.players) {
    p.chosenChars = [];
    p.revealedChars = [];
  }

  const pool = [...state.characterSet];
  shuffleInPlace(state, pool);

  // 1. Face-down initial discard (always 1)
  const faceDown = [];
  if (rules.faceDownInit > 0 && pool.length > 0) {
    faceDown.push(pool.shift());
  }

  // 2. Face-up discards (Rank 4 King/Emperor CANNOT be discarded face-up!)
  const faceUp = [];
  const rank4Id = getRank4CharId(state);
  let safety = 0;
  while (faceUp.length < rules.faceUpCount && pool.length > 0 && safety++ < 30) {
    const idx = Math.floor(nextRand(state) * pool.length);
    const candidate = pool[idx];
    if (candidate === rank4Id) continue; // Official rule: Rank 4 never face-up discarded
    pool.splice(idx, 1);
    faceUp.push(candidate);
  }

  // Build clockwise draft queue starting from crownOwner
  const n = state.players.length;
  const order = [];
  for (let i = 0; i < n; i++) order.push((state.crownOwner + i) % n);

  const queue = [];
  if (n === 2) {
    // Official 2P: P1 pick -> P2 pick + discard -> P1 pick + discard -> P2 pick (last auto face-down)
    queue.push({ seat: order[0], action: 'pick' });
    queue.push({ seat: order[1], action: 'pick' });
    queue.push({ seat: order[1], action: 'discard' });
    queue.push({ seat: order[0], action: 'pick' });
    queue.push({ seat: order[0], action: 'discard' });
    queue.push({ seat: order[1], action: 'pick' });
  } else if (n === 3) {
    // Official 3P: 2 full clockwise rounds of picking (6 cards total), remaining discarded face-down
    for (const s of order) queue.push({ seat: s, action: 'pick' });
    for (const s of order) queue.push({ seat: s, action: 'pick' });
  } else {
    // 4-8P: 1 clockwise round
    for (const s of order) queue.push({ seat: s, action: 'pick' });
  }

  // Sort pool by rank for clean presentation (pool order has no game meaning once shuffled/discarded)
  pool.sort((a, b) => CHAR_BY_ID[a].rank - CHAR_BY_ID[b].rank);

  state.phase = 'draft';
  state.turn = null;
  state.pending = null;
  state.roundState = {
    assassinatedChar: null,
    bewitchedChar: null,
    witchPid: null,
    robbedChar: null,
    thiefPid: null,
    taxPool: 0,
    revealedChars: [],
    queenPaid: false,
    callsIndex: -1
  };
  state.draft = {
    rules,
    pool,
    faceUp: faceUp.sort((a, b) => CHAR_BY_ID[a].rank - CHAR_BY_ID[b].rank),
    faceDown,
    queue,
    queueIdx: 0,
    currentSeat: queue[0].seat,
    currentAction: queue[0].action,
    lastPlayerBonusAdded: false
  };

  if (faceUp.length > 0) {
    const names = faceUp.map(id => `${CHAR_BY_ID[id].rank}.${CHAR_BY_ID[id].name}`).join('、');
    addLog(state, 'draft', `第 ${state.round} 輪秘密選角開始。公開移除角色：${names}。`);
  } else {
    addLog(state, 'draft', `第 ${state.round} 輪秘密選角開始（本局無公開移除角色）。`);
  }
}

function advanceDraft(state) {
  const d = state.draft;
  d.queueIdx += 1;

  if (d.queueIdx >= d.queue.length) {
    // Remaining cards in pool go face-down
    while (d.pool.length > 0) d.faceDown.push(d.pool.shift());
    d.currentSeat = null;
    d.currentAction = null;
    addLog(state, 'draft', `第 ${state.round} 輪秘密選角完成！依角色順位依序揭露行動。`);
    startTurnPhase(state);
    return;
  }

  // Official 7P (8-char) / 8P (9-char) rule: last player receives the last 1 card + initial face-down card
  if (d.rules.lastGetsFaceDown && d.queueIdx === d.queue.length - 1 && !d.lastPlayerBonusAdded && d.faceDown.length > 0) {
    d.pool.push(d.faceDown.shift());
    d.pool.sort((a, b) => CHAR_BY_ID[a].rank - CHAR_BY_ID[b].rank);
    d.lastPlayerBonusAdded = true;
  }

  const nextStep = d.queue[d.queueIdx];
  d.currentSeat = nextStep.seat;
  d.currentAction = nextStep.action;
}

// ============================================================================
// Turn Phase (Sequential Character Resolution 1 -> 8/9)
// ============================================================================
function startTurnPhase(state) {
  state.phase = 'turn';
  state.roundState.callsIndex = -1;
  advanceToNextCharacter(state);
}

function advanceToNextCharacter(state) {
  const rs = state.roundState;
  state.turn = null;
  state.pending = null;

  while (true) {
    rs.callsIndex += 1;
    if (rs.callsIndex >= state.characterSet.length) {
      finishRound(state);
      return;
    }

    const charId = state.characterSet[rs.callsIndex];
    const ch = CHAR_BY_ID[charId];
    const ownerPid = findPlayerWithChar(state, charId);

    if (ownerPid === null) {
      // Unchosen character — skip silently (do not leak whether it was face-down or unpicked)
      continue;
    }

    const owner = state.players[ownerPid];

    // Check Assassination
    if (rs.assassinatedChar === charId) {
      // Hospital (Dark City): assassinated player can still take resource action (if Witch not in game)
      if (hasDistrict(owner, 'hospital') && !state.characterSet.includes('witch')) {
        owner.revealedChars.push(charId);
        rs.revealedChars.push(charId);
        addLog(state, 'reveal', `${ch.rank}. ${ch.name}（${owner.name}）雖遭刺殺，但因擁有「醫院」仍可執行一次資源行動！`, { pid: ownerPid, charId });
        state.turn = createTurnObject(charId, ownerPid, ownerPid, { hospitalOnly: true });
        return;
      }
      // Assassinated without Hospital: skipped completely
      addLog(state, 'assassinate', `${ch.rank}. ${ch.name} 已遭刺客暗殺，本輪無法行動。`, { charId });
      continue;
    }

    // Reveal character
    if (!owner.revealedChars.includes(charId)) owner.revealedChars.push(charId);
    if (!rs.revealedChars.includes(charId)) rs.revealedChars.push(charId);
    addLog(state, 'reveal', `輪到 ${ch.rank}. ${ch.name}（${owner.name}）登場！`, { pid: ownerPid, charId });

    // Check Thief robbery (happens immediately upon reveal, before target acts)
    if (rs.robbedChar === charId && rs.thiefPid !== null && rs.thiefPid !== ownerPid) {
      const stolen = owner.gold;
      if (stolen > 0) {
        owner.gold = 0;
        state.players[rs.thiefPid].gold += stolen;
        state.stats.thefts += 1;
        addLog(state, 'steal', `盜賊 ${state.players[rs.thiefPid].name} 現身偷走了 ${owner.name} 的全部 ${stolen} 枚金幣！`, { from: ownerPid, to: rs.thiefPid, amount: stolen });
      } else {
        addLog(state, 'steal', `盜賊 ${state.players[rs.thiefPid].name} 試圖行竊，但 ${owner.name} 身無分文！`, { from: ownerPid, to: rs.thiefPid, amount: 0 });
      }
    }

    // Check King immediate Crown (official: even if bewitched, original King gets Crown)
    if (charId === 'king') {
      transferCrown(state, ownerPid);
    }

    // Check Tax Collector collecting accumulated tax pool
    if (charId === 'tax_collector' && rs.taxPool > 0) {
      const amt = rs.taxPool;
      rs.taxPool = 0;
      owner.gold += amt;
      addLog(state, 'tax', `稅務官 ${owner.name} 收取了累積的 ${amt} 枚稅金！`, { pid: ownerPid, amount: amt });
    }

    // Check Queen passive +3 gold (if adjacent to Rank 4 King/Emperor)
    if (charId === 'queen' && state.players.length >= 5) {
      const r4Id = getRank4CharId(state);
      const r4Pid = r4Id ? findPlayerWithChar(state, r4Id) : null;
      if (r4Pid !== null && isAdjacentSeat(state.players.length, ownerPid, r4Pid)) {
        // If Rank 4 was already revealed, pay now; if Rank 4 was assassinated, pay at round end
        if (rs.revealedChars.includes(r4Id)) {
          owner.gold += 3;
          rs.queenPaid = true;
          addLog(state, 'ability', `皇后 ${owner.name} 緊鄰 ${CHAR_BY_ID[r4Id].name}（${state.players[r4Pid].name}），獲得 +3 金幣！`, { pid: ownerPid, amount: 3 });
        }
      }
    }

    // Ballroom check: if Crown holder owns Ballroom and is NOT the active player
    const crownHolder = state.players[state.crownOwner];
    const needsSalute = hasDistrict(crownHolder, 'ballroom') && state.crownOwner !== ownerPid;

    const isBewitched = rs.bewitchedChar === charId && rs.witchPid !== null;

    state.turn = createTurnObject(charId, ownerPid, ownerPid, {
      needsSalute,
      isBewitchedVictimPhase: isBewitched
    });
    return;
  }
}

function createTurnObject(charId, ownerPid, actorPid, flags = {}) {
  const ch = CHAR_BY_ID[charId];
  return {
    charId,
    ownerPid,          // Player who originally picked this character
    actorPid,          // Player currently controlling actions (changes to witchPid on Witch takeover)
    hospitalOnly: Boolean(flags.hospitalOnly),
    needsSalute: Boolean(flags.needsSalute),
    isBewitchedVictimPhase: Boolean(flags.isBewitchedVictimPhase),
    witchTakeover: Boolean(flags.witchTakeover),
    tookResource: false,
    tookIncome: false,
    usedCharAbility: false,
    emperorCrownGiven: charId !== 'emperor',
    witchBewitched: charId !== 'witch',
    buildsRemaining: charId === 'architect' ? 3 : (charId === 'navigator' ? 0 : 1),
    buildsDone: 0,
    goldSpentBuilding: 0,
    beautifyCount: 0,
    usedLab: false,
    usedSmithy: false,
    usedMuseum: false,
    usedArmory: false
  };
}

function afterResourceAction(state) {
  const t = state.turn;
  const actor = state.players[t.actorPid];
  t.tookResource = true;

  // Hospital-only turn ends immediately after resource action
  if (t.hospitalOnly) {
    addLog(state, 'district', `${actor.name} 完成醫院受限資源行動。`, { pid: actor.id });
    advanceToNextCharacter(state);
    return;
  }

  // Witch takeover: victim finishes resource action -> Witch immediately takes over!
  if (t.isBewitchedVictimPhase) {
    const witchPid = state.roundState.witchPid;
    const witchPlayer = state.players[witchPid];
    const ch = CHAR_BY_ID[t.charId];
    addLog(state, 'witch', `女巫 ${witchPlayer.name} 接管了 ${ch.name}（${actor.name}）的剩餘回合！`, { witchPid, victimPid: actor.id, charId: t.charId });

    t.isBewitchedVictimPhase = false;
    t.witchTakeover = true;
    t.actorPid = witchPid;
    t.emperorCrownGiven = t.charId !== 'emperor';
    t.buildsRemaining = t.charId === 'architect' ? 3 : (t.charId === 'navigator' ? 0 : 1);

    // Apply automatic post-resource character perks for the Witch now acting as that character
    applyPostResourcePerks(state);
    return;
  }

  // Normal turn post-resource automatic perks (Merchant +1 gold, Architect +2 cards)
  if (t.charId !== 'witch') {
    applyPostResourcePerks(state);
  }
}

function applyPostResourcePerks(state) {
  const t = state.turn;
  const actor = state.players[t.actorPid];
  if (t.charId === 'merchant') {
    actor.gold += 1;
    addLog(state, 'ability', `商人特性：${actor.name} 額外獲得 +1 金幣。`, { pid: actor.id });
  } else if (t.charId === 'architect') {
    const extra = drawFromDeck(state, 2);
    actor.hand.push(...extra);
    addLog(state, 'ability', `建築師特性：${actor.name} 額外抽取 ${extra.length} 張建築卡，本回合最多可建 3 座。`, { pid: actor.id });
  }
}

function finishCurrentTurn(state) {
  const t = state.turn;
  const actor = state.players[t.actorPid];

  // Alchemist: refund all gold spent on building districts this turn
  if (t.charId === 'alchemist' && t.goldSpentBuilding > 0) {
    actor.gold += t.goldSpentBuilding;
    addLog(state, 'ability', `煉金術士 ${actor.name} 回合結束，全額退還建築花費 +${t.goldSpentBuilding} 金幣！`, { pid: actor.id, amount: t.goldSpentBuilding });
  }

  // Poor House: if 0 gold at end of turn (after tax & alchemist), gain 1 gold
  if (hasDistrict(actor, 'poor_house') && actor.gold === 0) {
    actor.gold += 1;
    addLog(state, 'district', `${actor.name} 的「救濟院」觸發（金庫為 0），獲得 +1 金幣。`, { pid: actor.id });
  }

  // Park: if 0 cards in hand at end of turn, draw 2 cards
  if (hasDistrict(actor, 'park') && actor.hand.length === 0) {
    const drawn = drawFromDeck(state, 2);
    actor.hand.push(...drawn);
    if (drawn.length > 0) {
      addLog(state, 'district', `${actor.name} 的「公園」觸發（手牌為 0），抽取 ${drawn.length} 張建築卡。`, { pid: actor.id });
    }
  }

  // Check city completion
  checkCompletionStatus(state, actor.id);

  advanceToNextCharacter(state);
}

function checkCompletionStatus(state, pid) {
  const target = getActiveWinTarget(state);
  const p = state.players[pid];
  if (p.city.length >= target) {
    if (p.completedRound === null) p.completedRound = state.round;
    if (state.firstCompletedBy === null) {
      state.firstCompletedBy = pid;
      state.finalRound = true;
      addLog(state, 'complete', `🏰 ${p.name} 率先建成 ${p.city.length} 座建築（達標 ${target} 座）！本輪結束後將進行終局計分。`, { pid });
    } else if (!state.finalRound) {
      state.finalRound = true;
    }
  }
}

function finishRound(state) {
  const rs = state.roundState;

  // Official rule: Assassinated King still receives the Crown at end of round
  if (rs.assassinatedChar === 'king') {
    const kingPid = findPlayerWithChar(state, 'king');
    if (kingPid !== null) {
      addLog(state, 'crown', `遭刺殺的國王（${state.players[kingPid].name}）於輪末現身領取皇冠。`, { pid: kingPid });
      transferCrown(state, kingPid);
    }
  }

  // Official rule: Queen adjacent to an assassinated Rank 4 still gets 3 gold once revealed at end of round
  if (!rs.queenPaid && state.characterSet.includes('queen') && state.players.length >= 5) {
    const qPid = findPlayerWithChar(state, 'queen');
    const r4Id = getRank4CharId(state);
    const r4Pid = r4Id ? findPlayerWithChar(state, r4Id) : null;
    if (qPid !== null && rs.assassinatedChar !== 'queen' && r4Pid !== null && rs.assassinatedChar === r4Id) {
      if (isAdjacentSeat(state.players.length, qPid, r4Pid)) {
        state.players[qPid].gold += 3;
        rs.queenPaid = true;
        addLog(state, 'ability', `輪末揭曉：皇后 ${state.players[qPid].name} 緊鄰遭刺殺的 ${CHAR_BY_ID[r4Id].name}，仍獲得 +3 金幣！`, { pid: qPid, amount: 3 });
      }
    }
  }

  // Check if any player meets win target now (e.g. Bell Tower triggered earlier)
  const target = getActiveWinTarget(state);
  for (const p of state.players) {
    if (p.city.length >= target) {
      state.finalRound = true;
      if (state.firstCompletedBy === null) state.firstCompletedBy = p.id;
    }
  }

  if (state.finalRound || state.round >= MAX_ROUNDS) {
    state.phase = 'gameover';
    state.turn = null;
    state.pending = null;
    state.scores = scoreGame(state);
    const top = state.scores[0];
    state.winnerPids = state.scores
      .filter(s => s.total === top.total && s.districtBase === top.districtBase && s.gold === top.gold)
      .map(s => s.pid);
    const winnerNames = state.winnerPids.map(id => state.players[id].name).join('、');
    addLog(state, 'gameover', `🏆 遊戲結束！獲勝者：${winnerNames}（總分 ${top.total} 分）！`);
    return;
  }

  state.round += 1;
  startDraftPhase(state);
}

// ============================================================================
// Scoring (Official Classic 2000 + The Dark City Rules)
// ============================================================================
export function scorePlayer(state, player) {
  const target = getActiveWinTarget(state);
  let districtPoints = 0;
  let beautifyBonus = 0;
  const colors = new Set();
  let hasUsableHaunted = false;

  for (const d of player.city) {
    const def = DIST_BY_ID[d.id];
    districtPoints += def ? def.vp : d.cost;
    if (d.beautified) beautifyBonus += 1;
    if (d.id === 'haunted_city' && d.builtRound < state.round) {
      hasUsableHaunted = true;
    } else {
      colors.add(d.color);
    }
  }

  // 5-color bonus (+3): if 4 distinct colors + usable Haunted City -> 5 colors!
  let fiveColorBonus = 0;
  if (colors.size >= 5 || (colors.size === 4 && hasUsableHaunted)) {
    fiveColorBonus = 3;
  }

  // Completion bonus: +4 first to complete, +2 other completed cities
  let completionBonus = 0;
  const completed = player.city.length >= target;
  if (completed) {
    completionBonus = (state.firstCompletedBy === player.id) ? 4 : 2;
  }

  // Dark City Purple Scoring Districts
  let specialBonus = 0;
  const specialBreakdown = [];
  for (const d of player.city) {
    if (d.id === 'imperial_treasury') {
      specialBonus += player.gold;
      specialBreakdown.push(`帝國寶庫 +${player.gold}`);
    } else if (d.id === 'map_room') {
      specialBonus += player.hand.length;
      specialBreakdown.push(`地圖室 +${player.hand.length}`);
    } else if (d.id === 'museum') {
      const cnt = (d.museumCards || []).length;
      specialBonus += cnt;
      specialBreakdown.push(`博物館 +${cnt}`);
    } else if (d.id === 'wishing_well') {
      const otherPurples = player.city.filter(x => x.color === 'purple' && x.uid !== d.uid).length;
      specialBonus += otherPurples;
      specialBreakdown.push(`許願井 +${otherPurples}`);
    }
  }

  const districtBase = districtPoints + beautifyBonus;
  const total = districtBase + fiveColorBonus + completionBonus + specialBonus;

  return {
    pid: player.id,
    name: player.name,
    isHuman: player.isHuman,
    accent: player.accent,
    cityCount: player.city.length,
    completed,
    gold: player.gold,
    handCount: player.hand.length,
    districtPoints,
    beautifyBonus,
    districtBase,
    fiveColorBonus,
    completionBonus,
    specialBonus,
    specialBreakdown,
    total
  };
}

export function scoreGame(state) {
  const rows = state.players.map(p => scorePlayer(state, p));
  rows.sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    if (b.districtBase !== a.districtBase) return b.districtBase - a.districtBase;
    return b.gold - a.gold;
  });
  return rows;
}

// ============================================================================
// Legal Actions Generator (drives Action Compass, UI, Validation & AI)
// ============================================================================
export function getActivePid(state) {
  if (state.phase === 'gameover') return null;
  if (state.phase === 'draft') return state.draft.currentSeat;
  if (state.pending) return state.pending.pid;
  if (state.turn) return state.turn.actorPid;
  return null;
}

export function getLegalActions(state, pid) {
  if (state.phase === 'gameover') return [];

  // Draft phase
  if (state.phase === 'draft') {
    if (state.draft.currentSeat !== pid) return [];
    const actType = state.draft.currentAction === 'discard' ? 'draft_discard' : 'draft_pick';
    return state.draft.pool.map(charId => ({ type: actType, charId }));
  }

  // Pending sub-decision (may belong to a different player, e.g., Graveyard)
  if (state.pending) {
    if (state.pending.pid !== pid) return [];
    const p = state.pending;
    if (p.type === 'draw_keep') {
      // Keep 1 card from offer (or all if Library—Library is auto-resolved)
      return p.cards.map(c => ({ type: 'keep_card', uid: c.uid }));
    }
    if (p.type === 'lighthouse_pick') {
      const actions = p.cards.map(c => ({ type: 'lighthouse_pick', uid: c.uid }));
      if (actions.length === 0) actions.push({ type: 'lighthouse_skip' });
      return actions;
    }
    if (p.type === 'bell_tower_decide') {
      return [
        { type: 'bell_tower_decide', activate: true },
        { type: 'bell_tower_decide', activate: false }
      ];
    }
    if (p.type === 'wizard_pick') {
      const actor = state.players[pid];
      const actions = [];
      for (const c of p.cards) {
        actions.push({ type: 'wizard_pick', uid: c.uid, buildNow: false });
        const cost = buildCostFor(actor, c);
        if (actor.gold >= cost) {
          // Official Wizard rule: can build immediately even if duplicate & ignores build limit!
          actions.push({ type: 'wizard_pick', uid: c.uid, buildNow: true });
        }
      }
      return actions;
    }
    if (p.type === 'graveyard_decide') {
      const actions = [{ type: 'graveyard_decide', take: false }];
      if (state.players[pid].gold >= 1) {
        actions.push({ type: 'graveyard_decide', take: true });
      }
      return actions;
    }
    return [];
  }

  // Turn phase
  const t = state.turn;
  if (!t || t.actorPid !== pid) return [];
  const actor = state.players[pid];
  const actions = [];

  // Ballroom etiquette check
  if (t.needsSalute) {
    return [
      { type: 'ballroom_salute', polite: true },
      { type: 'ballroom_salute', polite: false }
    ];
  }

  // Step 1: Resource action (mandatory first)
  if (!t.tookResource) {
    actions.push({ type: 'take_gold' });
    if (state.deck.length > 0) actions.push({ type: 'draw_cards' });
    return actions;
  }

  // Witch mandatory bewitch right after resource action
  if (t.charId === 'witch' && !t.witchBewitched) {
    for (const cid of state.characterSet) {
      if (CHAR_BY_ID[cid].rank > 1) {
        actions.push({ type: 'bewitch', targetChar: cid });
      }
    }
    return actions;
  }

  // Emperor mandatory Crown gift
  if (t.charId === 'emperor' && !t.emperorCrownGiven) {
    for (const p of state.players) {
      if (p.id === pid) continue;
      if (p.gold > 0) actions.push({ type: 'emperor_crown', targetPid: p.id, tribute: 'gold' });
      if (p.hand.length > 0) actions.push({ type: 'emperor_crown', targetPid: p.id, tribute: 'card' });
      if (p.gold === 0 && p.hand.length === 0) actions.push({ type: 'emperor_crown', targetPid: p.id, tribute: 'none' });
    }
    return actions;
  }

  // Colored income (flexible timing: before or after build)
  const ch = CHAR_BY_ID[t.charId];
  if (ch.color && !t.tookIncome) {
    const income = computeColoredIncome(actor, ch.color);
    if (income > 0) {
      actions.push({ type: 'take_income', amount: income });
    }
  }

  // Character-specific active abilities
  if (!t.usedCharAbility) {
    if (t.charId === 'assassin') {
      for (const cid of state.characterSet) {
        if (CHAR_BY_ID[cid].rank > 1) actions.push({ type: 'assassinate', targetChar: cid });
      }
    } else if (t.charId === 'thief') {
      for (const cid of state.characterSet) {
        if (CHAR_BY_ID[cid].rank <= 2) continue;
        if (cid === state.roundState.assassinatedChar) continue;
        if (cid === state.roundState.bewitchedChar) continue;
        actions.push({ type: 'rob', targetChar: cid });
      }
    } else if (t.charId === 'magician') {
      for (const p of state.players) {
        if (p.id !== pid) actions.push({ type: 'magician_swap', targetPid: p.id });
      }
      if (actor.hand.length > 0 && state.deck.length > 0) {
        actions.push({ type: 'magician_discard', uids: actor.hand.map(c => c.uid) });
      }
    } else if (t.charId === 'wizard') {
      for (const p of state.players) {
        if (p.id !== pid && p.hand.length > 0) {
          actions.push({ type: 'wizard_peek', targetPid: p.id });
        }
      }
    } else if (t.charId === 'abbot') {
      const richest = findUniqueRichestOpponent(state, pid);
      if (richest !== null) {
        actions.push({ type: 'abbot_tax', targetPid: richest });
      }
    } else if (t.charId === 'navigator') {
      actions.push({ type: 'navigator_choice', choice: 'gold' });
      if (state.deck.length > 0) actions.push({ type: 'navigator_choice', choice: 'cards' });
    } else if (t.charId === 'warlord') {
      for (const target of state.players) {
        if (isCityCompleted(state, target)) continue;
        // Bishop protection (if Bishop is alive / not assassinated)
        if (target.chosenChars.includes('bishop') && state.roundState.assassinatedChar !== 'bishop') continue;
        for (const d of target.city) {
          if (d.id === 'keep') continue;
          const dCost = warlordDestroyCost(target, d);
          if (actor.gold >= dCost) {
            actions.push({ type: 'warlord_destroy', targetPid: target.id, districtUid: d.uid, cost: dCost });
          }
        }
      }
    } else if (t.charId === 'diplomat') {
      for (const myDist of actor.city) {
        for (const target of state.players) {
          if (target.id === pid) continue;
          if (isCityCompleted(state, target)) continue;
          if (target.chosenChars.includes('bishop') && state.roundState.assassinatedChar !== 'bishop') continue;
          for (const theirDist of target.city) {
            if (theirDist.id === 'keep') continue;
            const swapCheck = validateDiplomatSwap(actor, myDist, target, theirDist);
            if (swapCheck.ok && actor.gold >= swapCheck.cost) {
              actions.push({
                type: 'diplomat_swap',
                myUid: myDist.uid,
                targetPid: target.id,
                targetUid: theirDist.uid,
                cost: swapCheck.cost
              });
            }
          }
        }
      }
    }
  }

  // Artist beautify (up to 2 districts per turn, 1 gold each)
  if (t.charId === 'artist' && t.beautifyCount < 2 && actor.gold >= 1) {
    for (const d of actor.city) {
      if (!d.beautified) {
        actions.push({ type: 'artist_beautify', districtUid: d.uid });
      }
    }
  }

  // Special Purple District active abilities
  if (hasDistrict(actor, 'laboratory') && !t.usedLab && actor.hand.length > 0) {
    for (const c of actor.hand) {
      actions.push({ type: 'use_laboratory', uid: c.uid });
    }
  }
  if (hasDistrict(actor, 'smithy') && !t.usedSmithy && actor.gold >= 2 && state.deck.length > 0) {
    actions.push({ type: 'use_smithy' });
  }
  if (hasDistrict(actor, 'museum') && !t.usedMuseum && actor.hand.length > 0) {
    for (const c of actor.hand) {
      actions.push({ type: 'use_museum', uid: c.uid });
    }
  }
  if (hasDistrict(actor, 'armory') && !t.usedArmory) {
    for (const target of state.players) {
      if (target.id === pid) continue;
      if (isCityCompleted(state, target)) continue;
      for (const d of target.city) {
        actions.push({ type: 'use_armory', targetPid: target.id, districtUid: d.uid });
      }
    }
  }

  // Build districts
  if (t.buildsRemaining > 0) {
    for (const c of actor.hand) {
      const cost = buildCostFor(actor, c);
      if (actor.gold >= cost && canPlaceDistrictInCity(actor, c.id, false)) {
        actions.push({ type: 'build', uid: c.uid, cost });
      }
    }
  }

  // End turn is always legal once mandatory actions are completed
  actions.push({ type: 'end_turn' });
  return actions;
}

export function computeColoredIncome(player, color) {
  let count = 0;
  for (const d of player.city) {
    if (d.color === color || d.id === 'school_of_magic') count += 1;
  }
  return count;
}

export function warlordDestroyCost(targetPlayer, district) {
  const eff = effectiveDistrictCost(district);
  let cost = Math.max(0, eff - 1);
  if (district.id !== 'great_wall' && hasDistrict(targetPlayer, 'great_wall')) {
    cost += 1;
  }
  return cost;
}

export function validateDiplomatSwap(actor, myDist, target, theirDist) {
  // Check resulting cities wouldn't create illegal duplicates
  const actorCityAfter = actor.city.filter(d => d.uid !== myDist.uid);
  const targetCityAfter = target.city.filter(d => d.uid !== theirDist.uid);

  const actorHasDup = actorCityAfter.some(d => d.id === theirDist.id);
  if (actorHasDup) {
    const actorHasQuarry = actorCityAfter.some(d => d.id === 'quarry') || theirDist.id === 'quarry';
    if (!actorHasQuarry || countDuplicatesInCity(actorCityAfter) > 0) {
      return { ok: false, cost: 0 };
    }
  }
  const targetHasDup = targetCityAfter.some(d => d.id === myDist.id);
  if (targetHasDup) {
    const targetHasQuarry = targetCityAfter.some(d => d.id === 'quarry') || myDist.id === 'quarry';
    if (!targetHasQuarry || countDuplicatesInCity(targetCityAfter) > 0) {
      return { ok: false, cost: 0 };
    }
  }

  let diff = Math.max(0, effectiveDistrictCost(theirDist) - effectiveDistrictCost(myDist));
  if (theirDist.id !== 'great_wall' && hasDistrict(target, 'great_wall')) {
    diff += 1;
  }
  return { ok: true, cost: diff };
}

export function findUniqueRichestOpponent(state, abbotPid) {
  let maxGold = -1;
  let owners = [];
  for (const p of state.players) {
    if (p.gold > maxGold) {
      maxGold = p.gold;
      owners = [p.id];
    } else if (p.gold === maxGold) {
      owners.push(p.id);
    }
  }
  if (owners.length === 1 && owners[0] !== abbotPid && maxGold > 0) {
    return owners[0];
  }
  return null;
}

// ============================================================================
// Action Execution: act(state, pid, action) -> newState | { error }
// ============================================================================
export function act(prevState, pid, action) {
  if (!action || typeof action.type !== 'string') {
    return { error: '無效的操作指令。' };
  }
  if (prevState.phase === 'gameover') {
    return { error: '遊戲已經結束。' };
  }

  const state = cloneState(prevState);

  // ---- DRAFT PHASE ----
  if (state.phase === 'draft') {
    const d = state.draft;
    if (d.currentSeat !== pid) return { error: '目前尚未輪到你選角。' };
    const idx = d.pool.indexOf(action.charId);
    if (idx === -1) return { error: '指定的角色不在可選清單中。' };

    if (action.type === 'draft_pick' && d.currentAction === 'pick') {
      d.pool.splice(idx, 1);
      state.players[pid].chosenChars.push(action.charId);
      addLog(state, 'draft_step', `${state.players[pid].name} 秘密選擇了一位角色。`, { pid });
      advanceDraft(state);
      return state;
    }
    if (action.type === 'draft_discard' && d.currentAction === 'discard') {
      d.pool.splice(idx, 1);
      d.faceDown.push(action.charId);
      addLog(state, 'draft_step', `${state.players[pid].name} 秘密移除了一位角色。`, { pid });
      advanceDraft(state);
      return state;
    }
    return { error: '目前選角步驟與指令不符。' };
  }

  // ---- PENDING SUB-DECISIONS ----
  if (state.pending) {
    const p = state.pending;
    if (p.pid !== pid) return { error: '目前正在等待其他玩家回應。' };
    const actor = state.players[pid];

    if (p.type === 'draw_keep' && action.type === 'keep_card') {
      const idx = p.cards.findIndex(c => c.uid === action.uid);
      if (idx === -1) return { error: '所選卡片不在抽牌清單中。' };
      const kept = p.cards.splice(idx, 1)[0];
      actor.hand.push(kept);
      returnToDeckBottom(state, p.cards);
      state.pending = null;
      addLog(state, 'resource', `${actor.name} 抽牌並保留了 1 張建築卡。`, { pid });
      afterResourceAction(state);
      return state;
    }

    if (p.type === 'lighthouse_pick') {
      if (action.type === 'lighthouse_skip') {
        state.pending = null;
        return state;
      }
      if (action.type === 'lighthouse_pick') {
        const idx = state.deck.findIndex(c => c.uid === action.uid);
        if (idx === -1) return { error: '所選卡片不在牌庫中。' };
        const picked = state.deck.splice(idx, 1)[0];
        actor.hand.push(picked);
        shuffleInPlace(state, state.deck);
        state.pending = null;
        addLog(state, 'district', `${actor.name} 透過「燈塔」從牌庫挑選了 1 張建築卡並重洗牌庫。`, { pid });
        return state;
      }
    }

    if (p.type === 'bell_tower_decide' && action.type === 'bell_tower_decide') {
      state.pending = null;
      if (action.activate) {
        state.bellTowerActive = true;
        state.bellTowerOwner = pid;
        const newTarget = getActiveWinTarget(state);
        addLog(state, 'district', `🔔 ${actor.name} 啟動「鐘樓」宣告：完城條件提前為 ${newTarget} 座建築！`, { pid });
        // Check if anyone (including builder) already meets the new target
        for (const pl of state.players) {
          checkCompletionStatus(state, pl.id);
        }
      } else {
        addLog(state, 'district', `${actor.name} 建造了「鐘樓」，但選擇維持原完城條件。`, { pid });
      }
      return state;
    }

    if (p.type === 'wizard_pick' && action.type === 'wizard_pick') {
      const target = state.players[p.targetPid];
      const idx = target.hand.findIndex(c => c.uid === action.uid);
      if (idx === -1) return { error: '指定卡片不存在於目標手牌。' };
      const card = target.hand.splice(idx, 1)[0];
      state.pending = null;

      if (action.buildNow) {
        const cost = buildCostFor(actor, card);
        if (actor.gold < cost) {
          // Restore card if invalid
          target.hand.push(card);
          return { error: '金幣不足，無法直接建造該建築。' };
        }
        actor.gold -= cost;
        state.turn.goldSpentBuilding += cost;
        const placed = { ...card, builtRound: state.round, beautified: false, museumCards: [] };
        actor.city.push(placed);
        state.stats.totalBuilds += 1;
        addLog(state, 'ability', `巫師 ${actor.name} 從 ${target.name} 手中取走「${card.name}」並立即花費 ${cost} 金直接建成！`, { pid, targetPid: target.id, districtId: card.id });
        collectTaxOnBuild(state, pid);
        triggerOnBuildDistrictEffects(state, pid, placed);
        checkCompletionStatus(state, pid);
      } else {
        actor.hand.push(card);
        addLog(state, 'ability', `巫師 ${actor.name} 檢視並從 ${target.name} 手中取走了 1 張建築卡。`, { pid, targetPid: target.id });
      }
      return state;
    }

    if (p.type === 'graveyard_decide' && action.type === 'graveyard_decide') {
      const destroyed = p.card;
      state.pending = null;
      if (action.take) {
        if (actor.gold < 1) return { error: '金幣不足，無法發動墓園。' };
        actor.gold -= 1;
        actor.hand.push({
          uid: destroyed.uid, id: destroyed.id, name: destroyed.name, en: destroyed.en,
          color: destroyed.color, cost: destroyed.cost, vp: destroyed.vp, edition: destroyed.edition
        });
        addLog(state, 'district', `${actor.name} 發動「墓園」支付 1 金，將被毀的「${destroyed.name}」收入手牌！`, { pid });
      } else {
        returnToDeckBottom(state, [{
          uid: destroyed.uid, id: destroyed.id, name: destroyed.name, en: destroyed.en,
          color: destroyed.color, cost: destroyed.cost, vp: destroyed.vp, edition: destroyed.edition
        }]);
        addLog(state, 'district', `${actor.name} 放棄發動墓園。`, { pid });
      }
      return state;
    }

    return { error: '無效的待回應動作。' };
  }

  // ---- TURN PHASE ----
  const t = state.turn;
  if (!t || t.actorPid !== pid) return { error: '目前尚未輪到你行動。' };
  const actor = state.players[pid];

  // Ballroom etiquette
  if (t.needsSalute) {
    if (action.type !== 'ballroom_salute') return { error: '舞廳生效中：請先回應行禮致敬。' };
    t.needsSalute = false;
    if (action.polite) {
      addLog(state, 'district', `${actor.name} 向持有皇冠與舞廳的 ${state.players[state.crownOwner].name} 行禮致敬：「感謝閣下！」`, { pid });
      return state;
    } else {
      addLog(state, 'district', `${actor.name} 忘記向舞廳持冠者致敬，依規則失去本回合行動！`, { pid });
      advanceToNextCharacter(state);
      return state;
    }
  }

  // Resource Action
  if (!t.tookResource) {
    if (action.type === 'take_gold') {
      actor.gold += 2;
      addLog(state, 'resource', `${actor.name} 領取了 2 枚金幣（現有 ${actor.gold} 金）。`, { pid });
      afterResourceAction(state);
      return state;
    }
    if (action.type === 'draw_cards') {
      if (state.deck.length === 0) return { error: '建築牌庫已空，請改拿 2 枚金幣。' };
      const drawCount = hasDistrict(actor, 'observatory') ? 3 : 2;
      const drawn = drawFromDeck(state, drawCount);
      if (hasDistrict(actor, 'library') || drawn.length <= 1) {
        actor.hand.push(...drawn);
        addLog(state, 'resource', `${actor.name} ${hasDistrict(actor, 'library') ? '透過「圖書館」' : ''}抽取並保留了全部 ${drawn.length} 張建築卡。`, { pid });
        afterResourceAction(state);
        return state;
      }
      state.pending = { type: 'draw_keep', pid, cards: drawn };
      return state;
    }
    return { error: '請先執行資源行動（領取 2 金或抽牌）。' };
  }

  // Witch mandatory bewitch
  if (t.charId === 'witch' && !t.witchBewitched) {
    if (action.type !== 'bewitch') return { error: '女巫必須先選擇一名角色施咒。' };
    const ch = CHAR_BY_ID[action.targetChar];
    if (!ch || ch.rank <= 1 || !state.characterSet.includes(action.targetChar)) {
      return { error: '無效的施咒目標。' };
    }
    t.witchBewitched = true;
    t.usedCharAbility = true;
    state.roundState.bewitchedChar = action.targetChar;
    state.roundState.witchPid = pid;
    addLog(state, 'witch', `🔮 女巫 ${actor.name} 對「${ch.rank}. ${ch.name}」施放咒語，回合暫停等待接管！`, { pid, targetChar: action.targetChar });
    advanceToNextCharacter(state);
    return state;
  }

  // Emperor mandatory Crown gift
  if (t.charId === 'emperor' && !t.emperorCrownGiven) {
    if (action.type !== 'emperor_crown') return { error: '皇帝必須先將皇冠賜予另一名玩家。' };
    if (action.targetPid === pid || !state.players[action.targetPid]) {
      return { error: '皇帝不能將皇冠留給自己。' };
    }
    const target = state.players[action.targetPid];
    t.emperorCrownGiven = true;
    t.usedCharAbility = true;
    transferCrown(state, target.id);

    if (action.tribute === 'gold' && target.gold > 0) {
      target.gold -= 1;
      actor.gold += 1;
      addLog(state, 'ability', `皇帝 ${actor.name} 將皇冠賜予 ${target.name}，並收取 1 枚金幣貢品。`, { pid, targetPid: target.id });
    } else if (action.tribute === 'card' && target.hand.length > 0) {
      const ridx = Math.floor(nextRand(state) * target.hand.length);
      const card = target.hand.splice(ridx, 1)[0];
      actor.hand.push(card);
      addLog(state, 'ability', `皇帝 ${actor.name} 將皇冠賜予 ${target.name}，並收取 1 張手牌貢品。`, { pid, targetPid: target.id });
    } else if (target.gold > 0) {
      target.gold -= 1;
      actor.gold += 1;
      addLog(state, 'ability', `皇帝 ${actor.name} 將皇冠賜予 ${target.name}，並收取 1 枚金幣貢品。`, { pid, targetPid: target.id });
    } else if (target.hand.length > 0) {
      const card = target.hand.pop();
      actor.hand.push(card);
      addLog(state, 'ability', `皇帝 ${actor.name} 將皇冠賜予 ${target.name}，並收取 1 張手牌貢品。`, { pid, targetPid: target.id });
    } else {
      addLog(state, 'ability', `皇帝 ${actor.name} 將皇冠賜予 ${target.name}（對方無金無牌，免貢）。`, { pid, targetPid: target.id });
    }
    return state;
  }

  // Colored Income
  if (action.type === 'take_income') {
    const ch = CHAR_BY_ID[t.charId];
    if (!ch.color || t.tookIncome) return { error: '無法領取同色建築稅收。' };
    const amt = computeColoredIncome(actor, ch.color);
    t.tookIncome = true;
    actor.gold += amt;
    addLog(state, 'income', `${actor.name}（${ch.name}）依同色建築領取稅收 +${amt} 金幣。`, { pid, amount: amt });
    return state;
  }

  // Character Active Abilities
  if (action.type === 'assassinate' && t.charId === 'assassin' && !t.usedCharAbility) {
    const ch = CHAR_BY_ID[action.targetChar];
    if (!ch || ch.rank <= 1 || !state.characterSet.includes(action.targetChar)) return { error: '無效的暗殺目標。' };
    t.usedCharAbility = true;
    state.roundState.assassinatedChar = action.targetChar;
    state.stats.assassinations += 1;
    addLog(state, 'assassinate', `🗡️ 刺客 ${actor.name} 宣告暗殺「${ch.rank}. ${ch.name}」！`, { pid, targetChar: action.targetChar });
    return state;
  }

  if (action.type === 'rob' && t.charId === 'thief' && !t.usedCharAbility) {
    const ch = CHAR_BY_ID[action.targetChar];
    if (!ch || ch.rank <= 2 || !state.characterSet.includes(action.targetChar)) return { error: '無效的行竊目標。' };
    if (action.targetChar === state.roundState.assassinatedChar || action.targetChar === state.roundState.bewitchedChar) {
      return { error: '不可偷竊遭暗殺或受咒的角色。' };
    }
    t.usedCharAbility = true;
    state.roundState.robbedChar = action.targetChar;
    state.roundState.thiefPid = pid;
    addLog(state, 'steal', `🗝️ 盜賊 ${actor.name} 鎖定「${ch.rank}. ${ch.name}」為行竊目標！`, { pid, targetChar: action.targetChar });
    return state;
  }

  if (action.type === 'magician_swap' && t.charId === 'magician' && !t.usedCharAbility) {
    const target = state.players[action.targetPid];
    if (!target || target.id === pid) return { error: '請選擇另一名玩家交換手牌。' };
    t.usedCharAbility = true;
    const tmp = actor.hand;
    actor.hand = target.hand;
    target.hand = tmp;
    addLog(state, 'ability', `✨ 魔術師 ${actor.name} 與 ${target.name} 互換了全部手牌！`, { pid, targetPid: target.id });
    return state;
  }

  if (action.type === 'magician_discard' && t.charId === 'magician' && !t.usedCharAbility) {
    const uids = Array.isArray(action.uids) ? action.uids : [];
    if (uids.length === 0) return { error: '請至少選擇 1 張手牌進行棄牌重抽。' };
    const toDiscard = [];
    const kept = [];
    const uidSet = new Set(uids);
    for (const c of actor.hand) {
      if (uidSet.has(c.uid)) toDiscard.push(c);
      else kept.push(c);
    }
    if (toDiscard.length === 0) return { error: '所選卡片不在手牌中。' };
    t.usedCharAbility = true;
    actor.hand = kept;
    returnToDeckBottom(state, toDiscard);
    const redrawn = drawFromDeck(state, toDiscard.length);
    actor.hand.push(...redrawn);
    addLog(state, 'ability', `✨ 魔術師 ${actor.name} 棄置 ${toDiscard.length} 張手牌並重抽 ${redrawn.length} 張新卡。`, { pid });
    return state;
  }

  if (action.type === 'wizard_peek' && t.charId === 'wizard' && !t.usedCharAbility) {
    const target = state.players[action.targetPid];
    if (!target || target.id === pid || target.hand.length === 0) return { error: '目標玩家沒有手牌可檢視。' };
    t.usedCharAbility = true;
    state.pending = {
      type: 'wizard_pick',
      pid,
      targetPid: target.id,
      cards: target.hand.map(c => ({ ...c }))
    };
    return state;
  }

  if (action.type === 'abbot_tax' && t.charId === 'abbot' && !t.usedCharAbility) {
    const richest = findUniqueRichestOpponent(state, pid);
    if (richest === null) return { error: '目前沒有唯一最富有的對手。' };
    t.usedCharAbility = true;
    state.players[richest].gold -= 1;
    actor.gold += 1;
    addLog(state, 'ability', `🕊️ 修道院長 ${actor.name} 向全場最富有的 ${state.players[richest].name} 徵收 1 枚金幣。`, { pid, from: richest });
    return state;
  }

  if (action.type === 'navigator_choice' && t.charId === 'navigator' && !t.usedCharAbility) {
    t.usedCharAbility = true;
    if (action.choice === 'gold') {
      actor.gold += 4;
      addLog(state, 'ability', `🧭 航海家 ${actor.name} 遠航獲得 +4 金幣（本回合不建造）。`, { pid });
    } else {
      const drawn = drawFromDeck(state, 4);
      actor.hand.push(...drawn);
      addLog(state, 'ability', `🧭 航海家 ${actor.name} 遠航抽取 ${drawn.length} 張建築卡（本回合不建造）。`, { pid });
    }
    return state;
  }

  if (action.type === 'warlord_destroy' && t.charId === 'warlord' && !t.usedCharAbility) {
    const target = state.players[action.targetPid];
    if (!target) return { error: '無效的目標玩家。' };
    if (isCityCompleted(state, target)) return { error: '不可摧毀已完城玩家的建築。' };
    if (target.chosenChars.includes('bishop') && state.roundState.assassinatedChar !== 'bishop') {
      return { error: '主教的城市免疫軍閥摧毀。' };
    }
    const idx = target.city.findIndex(d => d.uid === action.districtUid);
    if (idx === -1) return { error: '目標建築不存在。' };
    const dist = target.city[idx];
    if (dist.id === 'keep') return { error: '要塞塔不可被軍閥摧毀。' };
    const cost = warlordDestroyCost(target, dist);
    if (actor.gold < cost) return { error: `金幣不足，摧毀「${dist.name}」需要 ${cost} 金。` };

    t.usedCharAbility = true;
    actor.gold -= cost;
    target.city.splice(idx, 1);
    state.stats.destructions += 1;
    addLog(state, 'destroy', `⚔️ 軍閥 ${actor.name} 支付 ${cost} 金，摧毀了 ${target.name} 的「${dist.name}」！`, { pid, targetPid: target.id, districtId: dist.id });

    // If Bell Tower was destroyed, revert game-end threshold
    if (dist.id === 'bell_tower' && state.bellTowerActive) {
      state.bellTowerActive = false;
      addLog(state, 'district', `🔔 鐘樓被摧毀，完城條件恢復為 ${state.baseWinTarget} 座建築！`);
    }

    // Museum cards discarded if Museum destroyed
    if (dist.id === 'museum' && dist.museumCards?.length) {
      returnToDeckBottom(state, dist.museumCards);
    }

    // Check Graveyard trigger (only non-Warlord player owning Graveyard, and destroyed card != graveyard)
    const gyOwner = state.players.find(p => p.id !== pid && hasDistrict(p, 'graveyard') && p.gold >= 1);
    if (gyOwner && dist.id !== 'graveyard') {
      state.pending = { type: 'graveyard_decide', pid: gyOwner.id, card: dist };
    } else {
      returnToDeckBottom(state, [{
        uid: dist.uid, id: dist.id, name: dist.name, en: dist.en,
        color: dist.color, cost: dist.cost, vp: dist.vp, edition: dist.edition
      }]);
    }
    return state;
  }

  if (action.type === 'diplomat_swap' && t.charId === 'diplomat' && !t.usedCharAbility) {
    const target = state.players[action.targetPid];
    if (!target || target.id === pid) return { error: '請選擇另一名玩家交換建築。' };
    if (isCityCompleted(state, target)) return { error: '不可與已完城玩家交換建築。' };
    if (target.chosenChars.includes('bishop') && state.roundState.assassinatedChar !== 'bishop') {
      return { error: '主教的城市免疫外交官交換。' };
    }
    const myIdx = actor.city.findIndex(d => d.uid === action.myUid);
    const theirIdx = target.city.findIndex(d => d.uid === action.targetUid);
    if (myIdx === -1 || theirIdx === -1) return { error: '指定的建築不存在。' };
    const myDist = actor.city[myIdx];
    const theirDist = target.city[theirIdx];
    if (theirDist.id === 'keep') return { error: '要塞塔不可被外交官交換。' };

    const check = validateDiplomatSwap(actor, myDist, target, theirDist);
    if (!check.ok) return { error: '交換後將違反同名建築限制。' };
    if (actor.gold < check.cost) return { error: `金幣不足，交換需補差價 ${check.cost} 金。` };

    t.usedCharAbility = true;
    actor.gold -= check.cost;
    target.gold += check.cost;
    actor.city.splice(myIdx, 1, theirDist);
    target.city.splice(theirIdx, 1, myDist);
    state.stats.swaps += 1;
    addLog(state, 'swap', `🤝 外交官 ${actor.name} 以「${myDist.name}」交換了 ${target.name} 的「${theirDist.name}」${check.cost > 0 ? `（補貼 ${check.cost} 金）` : ''}！`, { pid, targetPid: target.id });
    return state;
  }

  if (action.type === 'artist_beautify' && t.charId === 'artist') {
    if (t.beautifyCount >= 2) return { error: '藝術家每回合最多美化 2 座建築。' };
    if (actor.gold < 1) return { error: '金幣不足，美化需要 1 枚金幣。' };
    const dist = actor.city.find(d => d.uid === action.districtUid);
    if (!dist) return { error: '指定的建築不在你的城市中。' };
    if (dist.beautified) return { error: '此建築已經美化過了（上限 1 枚金幣）。' };
    actor.gold -= 1;
    dist.beautified = true;
    t.beautifyCount += 1;
    addLog(state, 'ability', `🎨 藝術家 ${actor.name} 支付 1 金美化了「${dist.name}」（價值與計分永久 +1）。`, { pid, districtId: dist.id });
    return state;
  }

  // ---- SPECIAL PURPLE DISTRICT ABILITIES ----
  if (action.type === 'use_laboratory' && hasDistrict(actor, 'laboratory') && !t.usedLab) {
    const idx = actor.hand.findIndex(c => c.uid === action.uid);
    if (idx === -1) return { error: '請選擇手牌中存在的卡片。' };
    const disc = actor.hand.splice(idx, 1)[0];
    returnToDeckBottom(state, [disc]);
    actor.gold += 1;
    t.usedLab = true;
    addLog(state, 'district', `${actor.name} 使用「實驗室」棄置 1 張手牌，獲得 +1 金幣。`, { pid });
    return state;
  }

  if (action.type === 'use_smithy' && hasDistrict(actor, 'smithy') && !t.usedSmithy) {
    if (actor.gold < 2) return { error: '金幣不足（鐵匠鋪需 2 金）。' };
    if (state.deck.length === 0) return { error: '建築牌庫已空。' };
    actor.gold -= 2;
    const drawn = drawFromDeck(state, 3);
    actor.hand.push(...drawn);
    t.usedSmithy = true;
    addLog(state, 'district', `${actor.name} 使用「鐵匠鋪」支付 2 金，抽取 ${drawn.length} 張建築卡。`, { pid });
    return state;
  }

  if (action.type === 'use_museum' && hasDistrict(actor, 'museum') && !t.usedMuseum) {
    const idx = actor.hand.findIndex(c => c.uid === action.uid);
    if (idx === -1) return { error: '請選擇手牌中存在的卡片。' };
    const card = actor.hand.splice(idx, 1)[0];
    const museum = actor.city.find(d => d.id === 'museum');
    museum.museumCards = museum.museumCards || [];
    museum.museumCards.push(card);
    t.usedMuseum = true;
    addLog(state, 'district', `${actor.name} 使用「博物館」收藏了 1 張手牌（累計 ${museum.museumCards.length} 張）。`, { pid });
    return state;
  }

  if (action.type === 'use_armory' && hasDistrict(actor, 'armory') && !t.usedArmory) {
    const target = state.players[action.targetPid];
    if (!target || target.id === pid) return { error: '請選擇另一名玩家作為軍械庫目標。' };
    if (isCityCompleted(state, target)) return { error: '軍械庫不可針對已完城玩家。' };
    const armoryIdx = actor.city.findIndex(d => d.id === 'armory');
    const tIdx = target.city.findIndex(d => d.uid === action.districtUid);
    if (armoryIdx === -1 || tIdx === -1) return { error: '指定建築不存在。' };

    const armoryCard = actor.city.splice(armoryIdx, 1)[0];
    const destroyed = target.city.splice(tIdx, 1)[0];
    t.usedArmory = true;
    state.stats.destructions += 1;
    returnToDeckBottom(state, [
      { uid: armoryCard.uid, id: armoryCard.id, name: armoryCard.name, en: armoryCard.en, color: armoryCard.color, cost: armoryCard.cost, vp: armoryCard.vp, edition: armoryCard.edition },
      { uid: destroyed.uid, id: destroyed.id, name: destroyed.name, en: destroyed.en, color: destroyed.color, cost: destroyed.cost, vp: destroyed.vp, edition: destroyed.edition }
    ]);
    if (destroyed.id === 'bell_tower' && state.bellTowerActive) {
      state.bellTowerActive = false;
      addLog(state, 'district', `🔔 鐘樓被軍械庫摧毀，完城條件恢復為 ${state.baseWinTarget} 座建築！`);
    }
    if (destroyed.id === 'museum' && destroyed.museumCards?.length) {
      returnToDeckBottom(state, destroyed.museumCards);
    }
    addLog(state, 'destroy', `💥 ${actor.name} 犧牲「軍械庫」，炸毀了 ${target.name} 的「${destroyed.name}」！`, { pid, targetPid: target.id });
    return state;
  }

  // ---- BUILD DISTRICT ----
  if (action.type === 'build') {
    if (t.buildsRemaining <= 0) return { error: '本回合建造次數已用完。' };
    const idx = actor.hand.findIndex(c => c.uid === action.uid);
    if (idx === -1) return { error: '指定的建築卡不在手牌中。' };
    const card = actor.hand[idx];
    if (!canPlaceDistrictInCity(actor, card.id, false)) {
      return { error: '城市中已有同名建築（除非擁有採石場且尚無重複）。' };
    }
    const cost = buildCostFor(actor, card);
    if (actor.gold < cost) return { error: `金幣不足，建造「${card.name}」需要 ${cost} 金。` };

    actor.hand.splice(idx, 1);
    actor.gold -= cost;
    t.buildsRemaining -= 1;
    t.buildsDone += 1;
    t.goldSpentBuilding += cost;

    const placed = { ...card, builtRound: state.round, beautified: false, museumCards: [] };
    actor.city.push(placed);
    state.stats.totalBuilds += 1;
    addLog(state, 'build', `🏗️ ${actor.name} 花費 ${cost} 金建造了「${card.name}」（城市現有 ${actor.city.length} 座）。`, { pid, districtId: card.id, cost });

    collectTaxOnBuild(state, pid);
    triggerOnBuildDistrictEffects(state, pid, placed);
    checkCompletionStatus(state, pid);
    return state;
  }

  // ---- END TURN ----
  if (action.type === 'end_turn') {
    finishCurrentTurn(state);
    return state;
  }

  return { error: `不支援或目前不合法的操作：${action.type}` };
}

function triggerOnBuildDistrictEffects(state, pid, placed) {
  if (placed.id === 'lighthouse' && state.deck.length > 0) {
    state.pending = {
      type: 'lighthouse_pick',
      pid,
      cards: state.deck.map(c => ({ ...c }))
    };
  } else if (placed.id === 'bell_tower' && !state.bellTowerActive) {
    state.pending = {
      type: 'bell_tower_decide',
      pid
    };
  }
}

// ============================================================================
// Strict Hidden-Information Isolation: viewFor(state, viewerPid)
// NEVER exposes other players' hands, unrevealed characters, deck order,
// face-down discarded characters, or PRNG seed!
// ============================================================================
export function viewFor(state, viewerPid) {
  const isOver = state.phase === 'gameover';
  const players = state.players.map(p => {
    const isSelf = p.id === viewerPid;
    return {
      id: p.id,
      name: p.name,
      isHuman: p.isHuman,
      accent: p.accent,
      gold: p.gold,
      handCount: p.hand.length,
      hand: (isSelf || isOver) ? p.hand.map(c => ({ ...c })) : [],
      city: p.city.map(d => ({
        uid: d.uid,
        id: d.id,
        name: d.name,
        en: d.en,
        color: d.color,
        cost: d.cost,
        vp: d.vp,
        edition: d.edition,
        builtRound: d.builtRound,
        beautified: Boolean(d.beautified),
        museumCount: (d.museumCards || []).length
      })),
      chosenChars: (isSelf || isOver) ? [...p.chosenChars] : [],
      revealedChars: [...p.revealedChars],
      unrevealedCharCount: Math.max(0, p.chosenChars.length - p.revealedChars.length),
      completedRound: p.completedRound
    };
  });

  let draftView = null;
  if (state.draft) {
    const canSeePool = state.draft.currentSeat === viewerPid;
    draftView = {
      rules: { ...state.draft.rules },
      faceUp: [...state.draft.faceUp],
      faceDownCount: state.draft.faceDown.length,
      poolCount: state.draft.pool.length,
      pool: canSeePool ? [...state.draft.pool] : [],
      currentSeat: state.draft.currentSeat,
      currentAction: state.draft.currentAction,
      queueIdx: state.draft.queueIdx,
      queueLength: state.draft.queue.length
    };
  }

  let pendingView = null;
  if (state.pending) {
    if (state.pending.pid === viewerPid) {
      pendingView = JSON.parse(JSON.stringify(state.pending));
    } else {
      pendingView = {
        type: state.pending.type,
        pid: state.pending.pid,
        hidden: true
      };
    }
  }

  const rs = state.roundState ? {
    assassinatedChar: state.roundState.assassinatedChar,
    bewitchedChar: state.roundState.bewitchedChar,
    witchPid: state.roundState.witchPid,
    robbedChar: state.roundState.robbedChar,
    thiefPid: state.roundState.thiefPid,
    taxPool: state.roundState.taxPool,
    revealedChars: [...state.roundState.revealedChars],
    callsIndex: state.roundState.callsIndex
  } : null;

  return {
    appVersion: state.appVersion,
    schemaVersion: state.schemaVersion,
    gameId: state.gameId,
    viewerPid,
    mode: state.mode,
    preset: state.preset,
    ruleMode: state.ruleMode,
    useDarkCityDistricts: state.useDarkCityDistricts,
    characterSet: [...state.characterSet],
    baseWinTarget: state.baseWinTarget,
    activeWinTarget: getActiveWinTarget(state),
    bellTowerActive: state.bellTowerActive,
    difficulty: state.difficulty,
    round: state.round,
    phase: state.phase,
    crownOwner: state.crownOwner,
    firstCompletedBy: state.firstCompletedBy,
    finalRound: state.finalRound,
    deckCount: state.deck.length,
    players,
    draft: draftView,
    roundState: rs,
    turn: state.turn ? { ...state.turn } : null,
    pending: pendingView,
    scores: state.scores ? JSON.parse(JSON.stringify(state.scores)) : null,
    winnerPids: [...state.winnerPids],
    logs: state.logs.slice(-60),
    stats: { ...state.stats }
  };
}
