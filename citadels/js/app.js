// Citadels Classic 2000 + The Dark City — Main Application Controller
import {
  APP_VERSION,
  CHARACTERS,
  CHAR_BY_ID,
  DIST_BY_ID,
  DISTRICT_COLORS,
  PRESET_MODES,
  AI_DIFFICULTIES,
  normalizeCharacterSet
} from './data.js';
import {
  createGame,
  act,
  viewFor,
  getLegalActions,
  getActivePid,
  buildCostFor,
  warlordDestroyCost
} from './engine.js';
import { selectAIAction } from './ai.js';
import { renderCharacterSVG, renderDistrictSVG } from './art-svg.js';
import { COMPASS_STEPS, computeCompass } from './compass.js';
import { CardCodexController } from './codex.js';
import { fx } from './fx.js';
import { CloudSyncManager } from '../cloud-sync.mjs';

// ============================================================================
// Application State
// ============================================================================
let gameState = null;
let currentViewerPid = 0;
let activeScreen = 'home'; // 'home' | 'setup' | 'game'
let sidebarTab = 'inspector'; // 'inspector' | 'log' | 'opponent'
let inspectedItem = null; // { kind: 'character'|'district', id, extra }
let inspectedList = [];
let inspectedIdx = -1;
let inspectedOppPid = 1;
let draftViewMode = 'wall'; // 'wall' | 'list'
let compassCollapsed = false;
let compassUserOverride = null;
let pendingHandoffPid = null; // For local pass-and-play privacy screen
let activeSubUI = null; // e.g., 'magician_discard', 'warlord_destroy', 'diplomat_swap', 'armory', 'lab', 'museum', 'artist'
let magicianDiscardSelected = new Set();
let diplomatMyUid = null;
let aiBusy = false;
let aiTimer = null;
let matchRecordedForId = null;

// AI Web Worker
let aiWorker = null;
let workerSeq = 0;
const workerCallbacks = new Map();

function initAIWorker() {
  if (typeof Worker === 'undefined') return;
  try {
    aiWorker = new Worker(new URL('./ai-worker.js', import.meta.url), { type: 'module' });
    aiWorker.onmessage = e => {
      const { id, action } = e.data || {};
      const cb = workerCallbacks.get(id);
      if (cb) {
        workerCallbacks.delete(id);
        cb(action);
      }
    };
    aiWorker.onerror = () => {
      aiWorker = null;
    };
  } catch (_) {
    aiWorker = null;
  }
}

function askAIAsync(view, pid, legalActions, difficulty) {
  return new Promise(resolve => {
    if (!aiWorker) {
      resolve(selectAIAction(view, pid, legalActions, difficulty));
      return;
    }
    const id = ++workerSeq;
    const timeout = setTimeout(() => {
      if (workerCallbacks.has(id)) {
        workerCallbacks.delete(id);
        resolve(selectAIAction(view, pid, legalActions, difficulty));
      }
    }, 4500);
    workerCallbacks.set(id, action => {
      clearTimeout(timeout);
      resolve(action || legalActions[0]);
    });
    aiWorker.postMessage({ id, view, pid, legalActions, difficulty });
  });
}

// Cloud Sync & Display Settings
const cloud = new CloudSyncManager({
  onAuthChange: user => renderAuthUI(user),
  onSyncStatus: ({ detail }) => {
    const el = document.getElementById('sync-status-label');
    if (el) el.textContent = detail;
  },
  onRemoteSave: ({ state }) => {
    refreshContinueCard(state);
    showToast('已從雲端同步最新對局進度！');
  }
});

let displaySettings = cloud.loadDisplaySettings();

function applyDisplaySettings() {
  document.body.classList.toggle('theme-parchment', displaySettings.theme === 'parchment');
  document.documentElement.className = `font-${displaySettings.fontScale} card-${displaySettings.cardScale}`;
  document.documentElement.style.setProperty('--board-zoom', String((displaySettings.boardZoom || 100) / 100));
  document.body.classList.toggle('reduce-motion', !displaySettings.fxEnabled);
  fx.configure({ fxEnabled: displaySettings.fxEnabled, sfxEnabled: displaySettings.sfxEnabled });
  cloud.saveDisplaySettings(displaySettings);
}

// ============================================================================
// Toast & Modal Helpers
// ============================================================================
let toastTimer = null;
function showToast(msg) {
  const bar = document.getElementById('toast-bar');
  if (!bar) return;
  bar.textContent = msg;
  bar.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => bar.classList.add('hidden'), 2600);
}

function openModal(title, htmlOrFn) {
  document.getElementById('modal-title').textContent = title;
  const body = document.getElementById('modal-body');
  if (typeof htmlOrFn === 'function') {
    body.innerHTML = '';
    htmlOrFn(body);
  } else {
    body.innerHTML = htmlOrFn;
  }
  document.getElementById('modal-backdrop').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('modal-backdrop').classList.add('hidden');
}

function switchScreen(name) {
  activeScreen = name;
  document.getElementById('screen-home').classList.toggle('hidden', name !== 'home');
  document.getElementById('screen-setup').classList.toggle('hidden', name !== 'setup');
  document.getElementById('screen-game').classList.toggle('hidden', name !== 'game');
  closeSheet();
  if (name !== 'game') clearTimeout(aiTimer);
}

// ============================================================================
// PWA Service Worker & Safe Update Management
// ============================================================================
let waitingSW = null;
let updateRequested = false;
function initServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('./sw.js').then(reg => {
    const notifyUpdate = sw => {
      waitingSW = sw;
      const banner = document.getElementById('update-banner');
      const txt = document.getElementById('update-banner-text');
      if (activeScreen === 'game' && gameState && gameState.phase !== 'gameover') {
        txt.textContent = '新版本已就緒（對局中不強制重載，可於本局結束後更新）。';
      } else {
        txt.textContent = '偵測到新版本，點擊立即更新以載入最新內容。';
      }
      banner.classList.remove('hidden');
    };
    if (reg.waiting) notifyUpdate(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const sw = reg.installing;
      if (!sw) return;
      sw.addEventListener('statechange', () => {
        if (sw.state === 'installed' && navigator.serviceWorker.controller) {
          notifyUpdate(sw);
        }
      });
    });
  }).catch(() => {});

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (updateRequested) window.location.reload();
  });
}

// ============================================================================
// Auth UI & Continue Card
// ============================================================================
function renderAuthUI(user) {
  const lbl = document.getElementById('auth-user-label');
  const btnIn = document.getElementById('btn-google-signin');
  const btnOut = document.getElementById('btn-google-signout');
  if (user) {
    lbl.textContent = `已登入：${user.displayName || user.email || 'Google 玩家'}`;
    btnIn.classList.add('hidden');
    btnOut.classList.remove('hidden');
  } else {
    lbl.textContent = '尚未登入 Google 帳號';
    btnIn.classList.remove('hidden');
    btnOut.classList.add('hidden');
  }
}

function refreshContinueCard(overrideState = null) {
  const saved = overrideState ? { state: overrideState } : cloud.loadLocalSave();
  const card = document.getElementById('card-continue');
  const summary = document.getElementById('continue-summary');
  if (saved?.state && saved.state.phase !== 'gameover') {
    const s = saved.state;
    card.classList.remove('hidden');
    summary.textContent = `第 ${s.round} 輪・${s.players.length} 人局（${AI_DIFFICULTIES[s.difficulty]?.name || '一般'} AI・${s.ruleMode === 'official' ? '官方完城' : '快速模式'}）`;
  } else {
    card.classList.add('hidden');
  }
}

// ============================================================================
// Setup Screen Logic
// ============================================================================
const RANK_OPTIONS = [
  { rank: 1, choices: ['assassin', 'witch'] },
  { rank: 2, choices: ['thief', 'tax_collector'] },
  { rank: 3, choices: ['magician', 'wizard'] },
  { rank: 4, choices: ['king', 'emperor'] },
  { rank: 5, choices: ['bishop', 'abbot'] },
  { rank: 6, choices: ['merchant', 'alchemist'] },
  { rank: 7, choices: ['architect', 'navigator'] },
  { rank: 8, choices: ['warlord', 'diplomat'] },
  { rank: 9, choices: ['none', 'artist', 'queen'] }
];

function renderCustomCharPicks(charIds, playerCount) {
  const host = document.getElementById('custom-char-picks');
  const set = new Set(charIds);
  host.innerHTML = RANK_OPTIONS.map(r => {
    const opts = r.choices.map(cid => {
      if (cid === 'none') {
        const disabled = playerCount === 8 ? 'disabled' : '';
        const selected = !set.has('artist') && !set.has('queen') ? 'selected' : '';
        return `<option value="none" ${selected} ${disabled}>不啟用第 9 角色</option>`;
      }
      const ch = CHAR_BY_ID[cid];
      let disabled = '';
      if (cid === 'emperor' && playerCount === 2) disabled = 'disabled';
      if (cid === 'queen' && playerCount < 5) disabled = 'disabled';
      if (r.rank === 9 && playerCount === 2) disabled = 'disabled';
      const selected = set.has(cid) ? 'selected' : '';
      return `<option value="${cid}" ${selected} ${disabled}>${ch.name}（${ch.edition === 'classic' ? '經典' : '黑暗城市'}）</option>`;
    }).join('');
    return `<div class="rank-pick-row"><span>順位 ${r.rank}</span><select class="input-field rank-select" data-rank="${r.rank}">${opts}</select></div>`;
  }).join('');

  host.querySelectorAll('.rank-select').forEach(sel => {
    sel.addEventListener('change', () => {
      document.getElementById('opt-preset').value = 'custom';
      updateSetupNote();
    });
  });
  updateSetupNote();
}

function syncSetupFromPreset() {
  const presetKey = document.getElementById('opt-preset').value;
  const playerCount = Number(document.getElementById('opt-players').value);
  const dcBox = document.getElementById('opt-dc-districts');

  // Update human seats max
  const humanSel = document.getElementById('opt-humans');
  const prevH = Math.min(Number(humanSel.value), playerCount);
  humanSel.innerHTML = Array.from({ length: playerCount }, (_, i) => {
    const h = i + 1;
    return `<option value="${h}" ${h === prevH ? 'selected' : ''}>${h} 位人類${h === 1 ? '（單人對戰 AI）' : `（本機多人＋${playerCount - h} AI）`}</option>`;
  }).join('');

  if (presetKey !== 'custom') {
    const preset = PRESET_MODES[presetKey] || PRESET_MODES.dark_city;
    dcBox.checked = preset.useDarkCityDistricts;
    const norm = normalizeCharacterSet(preset.characters, playerCount);
    renderCustomCharPicks(norm, playerCount);
  } else {
    const current = collectSelectedChars();
    renderCustomCharPicks(normalizeCharacterSet(current, playerCount), playerCount);
  }
}

function collectSelectedChars() {
  const list = [];
  document.querySelectorAll('.rank-select').forEach(sel => {
    if (sel.value && sel.value !== 'none') list.push(sel.value);
  });
  return list;
}

function updateSetupNote() {
  const n = Number(document.getElementById('opt-players').value);
  const chars = collectSelectedChars();
  const note = document.getElementById('setup-rule-note');
  const parts = [];
  if (n === 2) parts.push('2 人局採用官方雙角色規則，且禁止使用皇帝與第 9 角色。');
  else if (n === 3) parts.push('3 人局採用官方雙角色規則（每人每輪選 2 位角色）。');
  else if (n === 8) parts.push('8 人局強制啟用第 9 角色，官方完城目標為 7 座建築。');
  if (n < 5) parts.push('4 人以下禁止啟用皇后。');
  parts.push(`目前已選 ${chars.length} 位角色，${document.getElementById('opt-dc-districts').checked ? '80 張建築卡（含黑暗城市）' : '66 張經典建築卡'}。`);
  note.textContent = parts.join(' ');
}

function startNewGameFromSetup() {
  const playerCount = Number(document.getElementById('opt-players').value);
  const humanCount = Number(document.getElementById('opt-humans').value);
  const preset = document.getElementById('opt-preset').value;
  const difficulty = document.getElementById('opt-difficulty').value;
  const ruleMode = document.getElementById('opt-rule-mode').value;
  const useDarkCityDistricts = document.getElementById('opt-dc-districts').checked;
  const characters = normalizeCharacterSet(collectSelectedChars(), playerCount);
  const humanSeats = Array.from({ length: humanCount }, (_, i) => i);

  gameState = createGame({
    playerCount,
    preset,
    characters,
    useDarkCityDistricts,
    ruleMode,
    targetDistricts: 6,
    difficulty,
    humanSeats
  });
  matchRecordedForId = null;
  cloud.pushCloudSave(gameState);
  fx.play('reveal');
  openGame(false);
}

function openGame(resuming) {
  currentViewerPid = gameState.players.find(p => p.isHuman)?.id ?? 0;
  inspectedOppPid = (currentViewerPid + 1) % gameState.players.length;
  resetCardInspector();
  activeSubUI = null;
  magicianDiscardSelected.clear();
  diplomatMyUid = null;
  compassUserOverride = null;
  pendingHandoffPid = null;
  const activePid = getActivePid(gameState);
  if (
    gameState.mode === 'local_multi' && gameState.players[activePid]?.isHuman &&
    (resuming || activePid !== currentViewerPid)
  ) {
    pendingHandoffPid = activePid;
  }
  switchScreen('game');
  renderGame();
  scheduleAIIfNeeded();
}

function resetCardInspector() {
  inspectedItem = null;
  inspectedList = [];
  inspectedIdx = -1;
  document.getElementById('sheet-body').replaceChildren();
  document.getElementById('sidebar-body').replaceChildren();
  closeSheet();
}

// ============================================================================
// Game Loop & AI Scheduling
// ============================================================================
function dispatchAction(pid, action) {
  if (!gameState) return;
  const prevPhase = gameState.phase;
  const prevLogLen = gameState.logs.length;
  const next = act(gameState, pid, action);
  if (next.error) {
    showToast(next.error);
    return;
  }
  gameState = next;
  activeSubUI = null;
  magicianDiscardSelected.clear();
  diplomatMyUid = null;

  // Trigger audio/visual effects from latest log entry
  const newLogs = gameState.logs.slice(prevLogLen);
  for (const lg of newLogs) {
    if (lg.type === 'assassinate') { fx.play('assassinate'); fx.banner(lg.text, 'danger'); }
    else if (lg.type === 'steal') { fx.play('steal'); fx.banner(lg.text, 'info'); }
    else if (lg.type === 'witch') { fx.play('witch'); fx.banner(lg.text, 'witch'); }
    else if (lg.type === 'destroy' || lg.type === 'swap') { fx.play('destroy'); fx.banner(lg.text, 'danger'); }
    else if (lg.type === 'build') { fx.play('build'); }
    else if (lg.type === 'complete') { fx.play('complete'); fx.banner(lg.text, 'info'); }
    else if (lg.type === 'gameover') { fx.play('gameover'); fx.banner(lg.text, 'info'); }
    else if (lg.type === 'resource' || lg.type === 'income') { fx.play('gold'); }
    else if (lg.type === 'draft_step') { fx.play('flip'); }
  }

  // Local pass-and-play privacy handoff when switching between human players
  const nextActivePid = getActivePid(gameState);
  if (
    gameState.mode === 'local_multi' &&
    nextActivePid !== null &&
    gameState.players[nextActivePid]?.isHuman &&
    nextActivePid !== currentViewerPid
  ) {
    pendingHandoffPid = nextActivePid;
  } else if (nextActivePid !== null && gameState.players[nextActivePid]?.isHuman) {
    currentViewerPid = nextActivePid;
  }

  if (gameState.phase === 'gameover') {
    handleGameOver();
  } else if (prevPhase !== gameState.phase || gameState.players[pid]?.isHuman) {
    cloud.pushCloudSave(gameState);
  }

  renderGame();
  scheduleAIIfNeeded();
}

function handleGameOver() {
  cloud.clearLocalSave();
  refreshContinueCard(null);
  if (matchRecordedForId === gameState.gameId) return;
  matchRecordedForId = gameState.gameId;

  const humanRow = gameState.scores.find(r => r.isHuman);
  const humanWon = humanRow && gameState.winnerPids.includes(humanRow.pid);
  cloud.recordMatchResult({
    gameId: gameState.gameId,
    playerCount: gameState.players.length,
    preset: gameState.preset,
    difficulty: gameState.difficulty,
    ruleMode: gameState.ruleMode,
    rounds: gameState.round,
    humanWon: Boolean(humanWon),
    humanScore: humanRow?.total ?? 0,
    topScore: gameState.scores[0]?.total ?? 0,
    winnerNames: gameState.winnerPids.map(id => gameState.players[id].name)
  });
}

function scheduleAIIfNeeded() {
  clearTimeout(aiTimer);
  if (activeScreen !== 'game' || !gameState || gameState.phase === 'gameover' || pendingHandoffPid !== null) return;
  const activePid = getActivePid(gameState);
  if (activePid === null) return;
  if (gameState.players[activePid]?.isHuman) return;
  if (aiBusy) return;

  const delayMap = { normal: 420, fast: 150, instant: 25 };
  const delay = delayMap[displaySettings.aiSpeed] ?? 420;

  aiTimer = setTimeout(async () => {
    if (activeScreen !== 'game' || !gameState || gameState.phase === 'gameover') return;
    const scheduledState = gameState;
    const pid = getActivePid(gameState);
    if (pid === null || gameState.players[pid]?.isHuman) return;
    const legal = getLegalActions(scheduledState, pid);
    if (!legal.length) return;
    const sanitizedView = viewFor(scheduledState, pid);
    aiBusy = true;
    const action = await askAIAsync(sanitizedView, pid, legal, scheduledState.difficulty)
      .catch(() => legal[0]);
    aiBusy = false;
    if (activeScreen === 'game' && gameState === scheduledState) {
      dispatchAction(pid, action || legal[0]);
    } else {
      scheduleAIIfNeeded();
    }
  }, delay);
}

// ============================================================================
// Rendering the Battlefield (strictly from viewFor(gameState, currentViewerPid))
// ============================================================================
function renderGame() {
  if (!gameState) return;
  const view = viewFor(gameState, currentViewerPid);
  const activePid = getActivePid(gameState);
  const legal = activePid === currentViewerPid ? getLegalActions(gameState, currentViewerPid) : [];

  // Top HUD
  document.getElementById('hud-round').textContent = `第 ${view.round} 輪${view.finalRound ? '（最終輪）' : ''}`;
  document.getElementById('hud-target').textContent = `完城：${view.activeWinTarget} 座${view.bellTowerActive ? ' 🔔' : ''}`;
  document.getElementById('hud-deck').textContent = `牌庫：${view.deckCount}`;
  const taxEl = document.getElementById('hud-tax');
  if (view.characterSet.includes('tax_collector')) {
    taxEl.classList.remove('hidden');
    taxEl.textContent = `稅池：${view.roundState?.taxPool || 0} 金`;
  } else {
    taxEl.classList.add('hidden');
  }

  // Local Pass-and-Play privacy screen
  const handoff = pendingHandoffPid !== null;
  document.querySelector('.right-sidebar').classList.toggle('hidden', handoff);
  document.getElementById('mobile-bottom-bar').classList.toggle('hidden', handoff);
  if (handoff) {
    resetCardInspector();
    closeModal();
    const nextP = gameState.players[pendingHandoffPid];
    document.getElementById('opponents-strip').innerHTML = '';
    document.getElementById('timeline-bar').innerHTML = '';
    document.getElementById('self-zone').innerHTML = '';
    document.getElementById('center-stage').innerHTML = `
      <div class="panel action-panel" style="text-align:center;padding:28px 18px;max-width:460px;margin:20px auto;">
        <h2 style="color:var(--gold-bright);margin-top:0;">🔒 請交給「${nextP.name}」</h2>
        <p style="color:var(--text-muted);">為保護秘密選角與手牌隱私，請確認周圍玩家未觀看螢幕後再點擊進入回合。</p>
        <button id="btn-confirm-handoff" type="button" class="btn-gold">我是 ${nextP.name}，開始行動</button>
      </div>
    `;
    document.getElementById('btn-confirm-handoff').addEventListener('click', () => {
      currentViewerPid = pendingHandoffPid;
      pendingHandoffPid = null;
      renderGame();
      scheduleAIIfNeeded();
    });
    return;
  }

  renderOpponentsStrip(view, activePid);
  renderTimelineBar(view);
  renderCenterStage(view, activePid, legal);
  renderSelfZone(view, legal);
  renderRightSidebar(view);
}

function renderOpponentsStrip(view, activePid) {
  const host = document.getElementById('opponents-strip');
  const opps = view.players.filter(p => p.id !== view.viewerPid);
  host.innerHTML = opps.map(p => {
    const isAct = p.id === activePid;
    const crown = view.crownOwner === p.id ? ' 👑' : '';
    const charsBadge = p.revealedChars.map(cid => `${CHAR_BY_ID[cid].rank}.${CHAR_BY_ID[cid].name}`).join('、') ||
      (p.unrevealedCharCount > 0 ? `暗角 ×${p.unrevealedCharCount}` : '未選角');
    const miniCity = p.city.map(d =>
      `<span class="mini-dist color-border-${d.color}" data-inspect-dist="${d.id}">${d.name}${d.beautified ? '✨' : ''} (${d.cost})</span>`
    ).join('');
    return `
      <div class="opp-card ${isAct ? 'is-active-actor' : ''}" data-opp-pid="${p.id}">
        <div class="opp-head">
          <span style="color:${p.accent};">${p.name}${crown}</span>
          <span class="tag">${charsBadge}</span>
        </div>
        <div class="opp-stats">
          <span>💰 ${p.gold}</span>
          <span>🃏 ${p.handCount}</span>
          <span>🏰 ${p.city.length}/${view.activeWinTarget}</span>
        </div>
        <div class="opp-mini-city">${miniCity || '<span style="font-size:0.72rem;color:var(--text-muted);">尚未建城</span>'}</div>
      </div>
    `;
  }).join('');

  host.querySelectorAll('.opp-card').forEach(el => {
    el.addEventListener('click', e => {
      const distEl = e.target.closest('[data-inspect-dist]');
      if (distEl) {
        inspectCard('district', distEl.dataset.inspectDist);
        return;
      }
      inspectedOppPid = Number(el.dataset.oppPid);
      if (window.innerWidth <= 960) {
        openOpponentSheet(view, inspectedOppPid);
      } else {
        sidebarTab = 'opponent';
        syncSidebarTabs();
        renderRightSidebar(view);
      }
    });
  });
}

function renderTimelineBar(view) {
  const host = document.getElementById('timeline-bar');
  const me = view.players[view.viewerPid];
  const faceUp = new Set(view.draft?.faceUp || []);
  const curChar = view.turn?.charId || null;
  const dead = view.roundState?.assassinatedChar || null;
  const bewitched = view.roundState?.bewitchedChar || null;
  const robbed = view.roundState?.robbedChar || null;

  host.innerHTML = view.characterSet.map(cid => {
    const ch = CHAR_BY_ID[cid];
    const cls = ['tl-node'];
    if (cid === curChar) cls.push('is-current');
    if (cid === dead) cls.push('is-dead');
    if (faceUp.has(cid)) cls.push('is-faceup');
    if (me.chosenChars.includes(cid)) cls.push('is-mine');
    let mark = '';
    if (cid === dead) mark = ' 💀';
    else if (cid === bewitched) mark = ' 🔮';
    else if (cid === robbed) mark = ' 🗝️';
    else if (faceUp.has(cid)) mark = ' ✕';
    return `<button type="button" class="${cls.join(' ')}" data-tl-char="${cid}">${ch.rank}. ${ch.name}${mark}</button>`;
  }).join('');

  host.querySelectorAll('[data-tl-char]').forEach(btn => {
    btn.addEventListener('click', () => inspectCard('character', btn.dataset.tlChar));
  });
}

function renderCenterStage(view, activePid, legal) {
  const host = document.getElementById('center-stage');

  // ---- GAMEOVER VIEW ----
  if (view.phase === 'gameover') {
    const rows = view.scores.map((r, i) => `
      <tr class="${view.winnerPids.includes(r.pid) ? 'score-winner' : ''}">
        <td>#${i + 1}</td>
        <td>${r.name}${view.winnerPids.includes(r.pid) ? ' 🏆' : ''}</td>
        <td>${r.cityCount} 座</td>
        <td>${r.districtPoints}${r.beautifyBonus ? ` (+${r.beautifyBonus}美化)` : ''}</td>
        <td>${r.fiveColorBonus ? '+3' : '0'}</td>
        <td>${r.completionBonus ? `+${r.completionBonus}` : '0'}</td>
        <td>${r.specialBonus ? `+${r.specialBonus}` : '0'}${r.specialBreakdown.length ? `<br><small>${r.specialBreakdown.join('、')}</small>` : ''}</td>
        <td><strong>${r.total}</strong></td>
      </tr>
    `).join('');
    host.innerHTML = `
      <div class="panel action-panel">
        <h2 style="margin:0;color:var(--gold-bright);">🏆 終局計分結算</h2>
        <div style="overflow-x:auto;">
          <table class="score-table">
            <thead>
              <tr><th>名次</th><th>玩家</th><th>城數</th><th>建築分</th><th>五色</th><th>完城</th><th>特殊加分</th><th>總分</th></tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
        <div class="action-btn-row">
          <button id="btn-rematch" type="button" class="btn-gold">🔁 同配置再戰一局</button>
          <button id="btn-over-home" type="button" class="btn-ghost">🏠 返回首頁</button>
        </div>
      </div>
    `;
    document.getElementById('btn-rematch').addEventListener('click', () => {
      gameState = createGame({
        playerCount: view.players.length,
        preset: view.preset,
        characters: view.characterSet,
        useDarkCityDistricts: view.useDarkCityDistricts,
        ruleMode: view.ruleMode,
        targetDistricts: view.baseWinTarget,
        difficulty: view.difficulty,
        humanSeats: view.players.filter(p => p.isHuman).map(p => p.id)
      });
      matchRecordedForId = null;
      renderGame();
      scheduleAIIfNeeded();
    });
    document.getElementById('btn-over-home').addEventListener('click', () => switchScreen('home'));
    return;
  }

  // ---- ACTION COMPASS ----
  const compass = computeCompass(view, view.viewerPid, legal);
  const autoHide = compassUserOverride !== null ? compassUserOverride : compass.autoCollapse;
  const stepsHtml = COMPASS_STEPS.map(st =>
    `<span class="c-step ${st.id === compass.stepId ? 'is-on' : ''}">${st.label}</span>`
  ).join('');

  const compassHtml = autoHide ? '' : `
    <div class="compass-card">
      <div class="compass-head">
        <div class="compass-title">🧭 ${compass.title}</div>
        <div class="topbar-right">
          <a href="./${compass.ruleAnchor}" target="_blank" rel="noopener" class="btn-ghost btn-sm">規則說明 ↗</a>
          <button type="button" class="btn-ghost btn-sm" id="btn-compass-collapse">收合</button>
        </div>
      </div>
      <div class="compass-steps">${stepsHtml}</div>
      <div class="compass-sub">${compass.subtitle}</div>
      ${compass.hints.length ? `<ul class="compass-hints">${compass.hints.map(h => `<li>${h}</li>`).join('')}</ul>` : ''}
    </div>
  `;

  // ---- DEDICATED SECRET DRAFT UI ----
  if (view.phase === 'draft') {
    const d = view.draft;
    const isMyTurn = d.currentSeat === view.viewerPid;
    const isDiscard = d.currentAction === 'discard';
    const poolSet = new Set(d.pool);
    const faceUpSet = new Set(d.faceUp);
    const mySet = new Set(view.players[view.viewerPid].chosenChars);

    const cardsHtml = view.characterSet.map(cid => {
      const ch = CHAR_BY_ID[cid];
      const selectable = isMyTurn && poolSet.has(cid);
      const isMine = mySet.has(cid);
      const isFU = faceUpSet.has(cid);
      let statusTag = '尚未揭露／已被選或棄置';
      let cls = 'draft-card';
      if (selectable) { statusTag = isDiscard ? '可秘密移除' : '可秘密選擇'; cls += ' is-selectable'; }
      else if (isMine) { statusTag = '✓ 你已選擇'; cls += ' is-picked'; }
      else if (isFU) { statusTag = '公開移除'; cls += ' is-faceup'; }
      else { cls += ' is-hidden-taken'; }

      return `
        <div class="${cls}" data-draft-char="${cid}" data-selectable="${selectable ? '1' : '0'}">
          <div class="draft-art">${renderCharacterSVG(cid)}</div>
          <div style="flex:1;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
              <strong>${ch.rank}. ${ch.name}</strong>
              <span class="tag">${statusTag}</span>
            </div>
            <p class="draft-desc">${ch.summary}</p>
            ${selectable ? `<button type="button" class="btn-gold btn-sm" data-draft-confirm>${isDiscard ? '移除角色' : '選擇角色'}</button>` : ''}
          </div>
        </div>
      `;
    }).join('');

    host.innerHTML = `
      ${compassHtml}
      <div class="panel draft-overlay">
        <div class="draft-header">
          <div>
            <strong style="color:var(--gold-bright);">🎭 第 ${view.round} 輪秘密選角介面</strong>
            <div style="font-size:0.8rem;color:var(--text-muted);">
              公開移除：${d.faceUp.length ? d.faceUp.map(id => CHAR_BY_ID[id].name).join('、') : '無'} ｜
              暗棄：${d.faceDownCount} 張 ｜ 剩餘可選：${d.poolCount} 張
            </div>
          </div>
          <div class="topbar-right">
            <button type="button" class="btn-ghost btn-sm ${draftViewMode === 'wall' ? 'is-active' : ''}" id="btn-draft-wall">卡圖牆</button>
            <button type="button" class="btn-ghost btn-sm ${draftViewMode === 'list' ? 'is-active' : ''}" id="btn-draft-list">圖文目錄</button>
            <button type="button" class="btn-ghost btn-sm" id="btn-draft-codex">📚 角色圖鑑</button>
          </div>
        </div>
        <div class="draft-grid ${draftViewMode === 'list' ? 'draft-list-mode' : ''}">${cardsHtml}</div>
      </div>
    `;

    bindCompassCollapse();
    document.getElementById('btn-draft-wall')?.addEventListener('click', () => { draftViewMode = 'wall'; renderGame(); });
    document.getElementById('btn-draft-list')?.addEventListener('click', () => { draftViewMode = 'list'; renderGame(); });
    document.getElementById('btn-draft-codex')?.addEventListener('click', () => openCodexModal('character'));
    host.querySelectorAll('[data-draft-char]').forEach(el => {
      el.addEventListener('click', event => {
        const cid = el.dataset.draftChar;
        if (event.target.closest('[data-draft-confirm]')) {
          dispatchAction(view.viewerPid, {
            type: isDiscard ? 'draft_discard' : 'draft_pick',
            charId: cid
          });
        } else {
          inspectedList = view.characterSet.map(id => ({ kind: 'character', id }));
          inspectCard('character', cid);
        }
      });
    });
    return;
  }

  // ---- TURN PHASE & PENDING SUB-DECISIONS ----
  let actionHtml = '';
  if (view.pending && view.pending.pid === view.viewerPid) {
    actionHtml = renderPendingPanel(view);
  } else if (view.turn && view.turn.actorPid === view.viewerPid) {
    actionHtml = renderTurnActionPanel(view, legal);
  } else {
    const actorName = activePid !== null ? view.players[activePid]?.name : '系統';
    actionHtml = `
      <div class="panel action-panel">
        <div style="font-size:0.9rem;color:var(--text-muted);">⏳ 正在等待 <strong>${actorName}</strong> 思考與執行行動…</div>
      </div>
    `;
  }

  host.innerHTML = `${compassHtml}${actionHtml}`;
  bindCompassCollapse();
  bindTurnActionEvents(view, legal);
}

function bindCompassCollapse() {
  document.getElementById('btn-compass-collapse')?.addEventListener('click', () => {
    compassUserOverride = true;
    renderGame();
  });
}

function renderPendingPanel(view) {
  const p = view.pending;
  if (p.type === 'draw_keep') {
    const cards = p.cards.map(c => `
      <div class="g-card color-border-${c.color}" data-act-keep="${c.uid}">
        ${renderDistrictSVG(c.id)}
        <div class="g-card-title">${c.name}</div>
        <div class="g-card-sub"><span>費用 ${c.cost}</span><span>點擊保留</span></div>
      </div>
    `).join('');
    return `<div class="panel action-panel"><strong>🃏 請選擇保留 1 張建築卡（其餘放回牌庫底）：</strong><div class="self-hand-row">${cards}</div></div>`;
  }
  if (p.type === 'lighthouse_pick') {
    const cards = p.cards.slice(0, 30).map(c => `
      <div class="g-card color-border-${c.color}" data-act-lh="${c.uid}">
        ${renderDistrictSVG(c.id)}
        <div class="g-card-title">${c.name}</div>
        <div class="g-card-sub"><span>費用 ${c.cost}</span><span>挑選入牌</span></div>
      </div>
    `).join('');
    return `<div class="panel action-panel"><strong>🗼 燈塔能力：從建築牌庫挑選 1 張加入手牌（共 ${p.cards.length} 張可選）：</strong><div class="self-hand-row">${cards}</div></div>`;
  }
  if (p.type === 'bell_tower_decide') {
    return `
      <div class="panel action-panel">
        <strong>🔔 鐘樓建造完成！是否宣告將完城條件提前為 ${Math.max(4, view.baseWinTarget - 1)} 座建築？</strong>
        <div class="action-btn-row">
          <button type="button" class="btn-gold" data-act-bt="1">🔔 是，啟動鐘樓提前完城</button>
          <button type="button" class="btn-ghost" data-act-bt="0">否，維持 ${view.baseWinTarget} 座</button>
        </div>
      </div>
    `;
  }
  if (p.type === 'wizard_pick') {
    const me = view.players[view.viewerPid];
    const targetName = view.players[p.targetPid]?.name || '對手';
    const cards = p.cards.map(c => {
      const cost = buildCostFor(me, c);
      const canBuild = me.gold >= cost;
      return `
        <div class="g-card color-border-${c.color}" style="width:146px;">
          ${renderDistrictSVG(c.id)}
          <div class="g-card-title">${c.name}（${cost}金）</div>
          <div class="action-btn-row" style="margin-top:4px;">
            <button type="button" class="btn-ghost btn-sm" data-wiz-uid="${c.uid}" data-wiz-build="0">入手牌</button>
            ${canBuild ? `<button type="button" class="btn-gold btn-sm" data-wiz-uid="${c.uid}" data-wiz-build="1">直接建</button>` : ''}
          </div>
        </div>
      `;
    }).join('');
    return `<div class="panel action-panel"><strong>🧙 巫師檢視 ${targetName} 的手牌：請挑選 1 張收入手牌或立即建造（不佔上限且可同名）：</strong><div class="self-hand-row">${cards}</div></div>`;
  }
  if (p.type === 'graveyard_decide') {
    return `
      <div class="panel action-panel">
        <strong>⚰️ 墓園觸發：「${p.card.name}」（費用 ${p.card.cost}）遭到軍閥摧毀！是否支付 1 金將其收入手牌？</strong>
        <div class="action-btn-row">
          <button type="button" class="btn-gold" data-act-gy="1">💰 付 1 金回收至手牌</button>
          <button type="button" class="btn-ghost" data-act-gy="0">放棄</button>
        </div>
      </div>
    `;
  }
  return '';
}

function renderTurnActionPanel(view, legal) {
  const t = view.turn;
  const ch = CHAR_BY_ID[t.charId];
  const me = view.players[view.viewerPid];

  // Ballroom salute
  if (t.needsSalute) {
    return `
      <div class="panel action-panel">
        <strong>💃 舞廳禮儀：${view.players[view.crownOwner].name} 持有皇冠與舞廳，請先行禮致敬！</strong>
        <div class="action-btn-row">
          <button type="button" class="btn-gold" data-act-salute="1">🙇 感謝閣下！（開始回合）</button>
          <button type="button" class="btn-danger" data-act-salute="0">忽略致敬（跳過本回合）</button>
        </div>
      </div>
    `;
  }

  // Step 1: Resource Action
  if (!t.tookResource) {
    const canDraw = legal.some(a => a.type === 'draw_cards');
    const drawDesc = me.city.some(d => d.id === 'observatory') ? '抽 3 張' : '抽 2 張';
    const keepDesc = me.city.some(d => d.id === 'library') ? '全保留' : '留 1 張';
    return `
      <div class="panel action-panel">
        <div style="font-weight:800;color:var(--gold-bright);">${ch.rank}. ${ch.name} — 請選擇本回合資源行動：</div>
        <div class="action-btn-row">
          <button type="button" class="btn-gold" data-act-res="gold">💰 領取 2 枚金幣</button>
          <button type="button" class="btn-gold" data-act-res="draw" ${canDraw ? '' : 'disabled'}>🃏 抽建築卡（${drawDesc}・${keepDesc}）</button>
        </div>
      </div>
    `;
  }

  // Mandatory Witch Bewitch
  if (t.charId === 'witch' && !t.witchBewitched) {
    const btns = legal.filter(a => a.type === 'bewitch').map(a => {
      const tc = CHAR_BY_ID[a.targetChar];
      return `<button type="button" class="btn-gold btn-sm" data-act-bewitch="${a.targetChar}">🔮 施咒 ${tc.rank}.${tc.name}</button>`;
    }).join('');
    return `<div class="panel action-panel"><strong>🔮 女巫必選：選擇施咒對象（隨後暫停等待接管）：</strong><div class="action-btn-row">${btns}</div></div>`;
  }

  // Mandatory Emperor Crown Gift
  if (t.charId === 'emperor' && !t.emperorCrownGiven) {
    const rows = view.players.filter(p => p.id !== view.viewerPid).map(p => `
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        <span style="min-width:96px;font-weight:700;">${p.name}（💰${p.gold} / 🃏${p.handCount}）</span>
        ${p.gold > 0 ? `<button type="button" class="btn-gold btn-sm" data-emp-pid="${p.id}" data-emp-trib="gold">賜冠收 1 金</button>` : ''}
        ${p.handCount > 0 ? `<button type="button" class="btn-ghost btn-sm" data-emp-pid="${p.id}" data-emp-trib="card">賜冠收 1 牌</button>` : ''}
        ${p.gold === 0 && p.handCount === 0 ? `<button type="button" class="btn-ghost btn-sm" data-emp-pid="${p.id}" data-emp-trib="none">賜冠（免貢）</button>` : ''}
      </div>
    `).join('');
    return `<div class="panel action-panel"><strong>🦅 皇帝必選：將皇冠賜予另一名玩家並收取貢品：</strong>${rows}</div>`;
  }

  // Flexible Action Bar
  const btns = [];
  const incomeAct = legal.find(a => a.type === 'take_income');
  if (incomeAct) {
    btns.push(`<button type="button" class="btn-gold btn-sm" data-act-simple="take_income">💰 領同色稅收 (+${incomeAct.amount}金)</button>`);
  }
  const abbotAct = legal.find(a => a.type === 'abbot_tax');
  if (abbotAct) {
    btns.push(`<button type="button" class="btn-gold btn-sm" data-act-abbot="${abbotAct.targetPid}">🕊️ 向 ${view.players[abbotAct.targetPid].name} 徵 1 金</button>`);
  }
  if (legal.some(a => a.type === 'assassinate')) {
    btns.push(`<button type="button" class="btn-danger btn-sm" data-sub-ui="assassinate">🗡️ 宣告暗殺</button>`);
  }
  if (legal.some(a => a.type === 'rob')) {
    btns.push(`<button type="button" class="btn-gold btn-sm" data-sub-ui="rob">🗝️ 指定行竊</button>`);
  }
  if (legal.some(a => a.type === 'magician_swap' || a.type === 'magician_discard')) {
    btns.push(`<button type="button" class="btn-gold btn-sm" data-sub-ui="magician">✨ 魔術師換牌</button>`);
  }
  if (legal.some(a => a.type === 'wizard_peek')) {
    btns.push(`<button type="button" class="btn-gold btn-sm" data-sub-ui="wizard">🧙 巫師偷看手牌</button>`);
  }
  if (legal.some(a => a.type === 'navigator_choice')) {
    btns.push(`<button type="button" class="btn-gold btn-sm" data-act-nav="gold">🧭 航海家 +4 金</button>`);
    btns.push(`<button type="button" class="btn-gold btn-sm" data-act-nav="cards">🧭 航海家抽 4 牌</button>`);
  }
  if (legal.some(a => a.type === 'warlord_destroy')) {
    btns.push(`<button type="button" class="btn-danger btn-sm" data-sub-ui="warlord">⚔️ 軍閥摧毀建築</button>`);
  }
  if (legal.some(a => a.type === 'diplomat_swap')) {
    btns.push(`<button type="button" class="btn-gold btn-sm" data-sub-ui="diplomat">🤝 外交官交換建築</button>`);
  }
  if (legal.some(a => a.type === 'artist_beautify')) {
    btns.push(`<button type="button" class="btn-gold btn-sm" data-sub-ui="artist">🎨 藝術家美化建築 (${2 - t.beautifyCount}次)</button>`);
  }
  if (legal.some(a => a.type === 'use_laboratory')) {
    btns.push(`<button type="button" class="btn-ghost btn-sm" data-sub-ui="lab">🧪 實驗室棄牌+1金</button>`);
  }
  if (legal.some(a => a.type === 'use_smithy')) {
    btns.push(`<button type="button" class="btn-ghost btn-sm" data-act-simple="use_smithy">🔨 鐵匠鋪 2金抽3牌</button>`);
  }
  if (legal.some(a => a.type === 'use_museum')) {
    btns.push(`<button type="button" class="btn-ghost btn-sm" data-sub-ui="museum">🏛️ 博物館藏牌+1分</button>`);
  }
  if (legal.some(a => a.type === 'use_armory')) {
    btns.push(`<button type="button" class="btn-danger btn-sm" data-sub-ui="armory">💥 軍械庫自毀炸建築</button>`);
  }
  btns.push(`<button type="button" class="btn-ghost btn-sm" data-act-simple="end_turn">✓ 結束回合</button>`);

  const subHtml = renderActiveSubUI(view, legal);
  return `
    <div class="panel action-panel">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
        <strong style="color:var(--gold-bright);">${ch.rank}. ${ch.name}${t.witchTakeover ? '（女巫接管中）' : ''}</strong>
        <span class="tag">剩餘建造：${t.buildsRemaining} 次（點擊下方綠框手牌即可建造）</span>
      </div>
      <div class="action-btn-row">${btns.join('')}</div>
      ${subHtml}
    </div>
  `;
}

function renderActiveSubUI(view, legal) {
  if (!activeSubUI) return '';
  const me = view.players[view.viewerPid];

  if (activeSubUI === 'assassinate') {
    const opts = legal.filter(a => a.type === 'assassinate').map(a => {
      const c = CHAR_BY_ID[a.targetChar];
      return `<button type="button" class="btn-danger btn-sm" data-do-assassinate="${a.targetChar}">${c.rank}. ${c.name}</button>`;
    }).join('');
    return `<div class="panel" style="padding:10px;"><div style="margin-bottom:6px;font-weight:700;">選擇暗殺目標：</div><div class="action-btn-row">${opts}</div></div>`;
  }
  if (activeSubUI === 'rob') {
    const opts = legal.filter(a => a.type === 'rob').map(a => {
      const c = CHAR_BY_ID[a.targetChar];
      return `<button type="button" class="btn-gold btn-sm" data-do-rob="${a.targetChar}">${c.rank}. ${c.name}</button>`;
    }).join('');
    return `<div class="panel" style="padding:10px;"><div style="margin-bottom:6px;font-weight:700;">選擇行竊目標：</div><div class="action-btn-row">${opts}</div></div>`;
  }
  if (activeSubUI === 'magician') {
    const swapBtns = legal.filter(a => a.type === 'magician_swap').map(a => {
      const p = view.players[a.targetPid];
      return `<button type="button" class="btn-gold btn-sm" data-do-magswap="${p.id}">與 ${p.name} 互換（對方 ${p.handCount} 張）</button>`;
    }).join('');
    const discCards = me.hand.map(c => {
      const sel = magicianDiscardSelected.has(c.uid);
      return `<button type="button" class="chip ${sel ? 'is-active' : ''}" data-mag-toggle="${c.uid}">${c.name} (${c.cost})</button>`;
    }).join('');
    return `
      <div class="panel" style="padding:10px;display:flex;flex-direction:column;gap:8px;">
        <div><strong>方案 A：與對手互換全部手牌</strong><div class="action-btn-row" style="margin-top:4px;">${swapBtns}</div></div>
        ${me.hand.length ? `<div><strong>方案 B：勾選棄牌並從牌庫重抽等量新卡</strong><div class="action-btn-row" style="margin-top:4px;">${discCards}</div>
          <button type="button" class="btn-gold btn-sm" id="btn-do-magdisc" style="margin-top:6px;" ${magicianDiscardSelected.size ? '' : 'disabled'}>棄置並重抽 ${magicianDiscardSelected.size} 張</button></div>` : ''}
      </div>
    `;
  }
  if (activeSubUI === 'wizard') {
    const opts = legal.filter(a => a.type === 'wizard_peek').map(a => {
      const p = view.players[a.targetPid];
      return `<button type="button" class="btn-gold btn-sm" data-do-wizpeek="${p.id}">檢視 ${p.name}（${p.handCount} 張手牌）</button>`;
    }).join('');
    return `<div class="panel" style="padding:10px;"><div style="margin-bottom:6px;font-weight:700;">選擇要檢視手牌的對手：</div><div class="action-btn-row">${opts}</div></div>`;
  }
  if (activeSubUI === 'warlord') {
    const opts = legal.filter(a => a.type === 'warlord_destroy').map(a => {
      const tp = view.players[a.targetPid];
      const d = tp.city.find(x => x.uid === a.districtUid);
      return `<button type="button" class="btn-danger btn-sm" data-do-destroy="${tp.id}|${d.uid}">${tp.name}：${d.name}（付 ${a.cost} 金）</button>`;
    }).join('');
    return `<div class="panel" style="padding:10px;"><div style="margin-bottom:6px;font-weight:700;">選擇要摧毀的建築：</div><div class="action-btn-row">${opts}</div></div>`;
  }
  if (activeSubUI === 'diplomat') {
    const swaps = legal.filter(a => a.type === 'diplomat_swap');
    const myUids = [...new Set(swaps.map(a => a.myUid))];
    if (!diplomatMyUid || !myUids.includes(diplomatMyUid)) diplomatMyUid = myUids[0];
    const myBtns = myUids.map(uid => {
      const d = me.city.find(x => x.uid === uid);
      return `<button type="button" class="chip ${diplomatMyUid === uid ? 'is-active' : ''}" data-dip-my="${uid}">送出：${d.name}(${d.cost})</button>`;
    }).join('');
    const targetBtns = swaps.filter(a => a.myUid === diplomatMyUid).map(a => {
      const tp = view.players[a.targetPid];
      const td = tp.city.find(x => x.uid === a.targetUid);
      return `<button type="button" class="btn-gold btn-sm" data-do-dip="${a.myUid}|${a.targetPid}|${a.targetUid}">換取 ${tp.name} 的 ${td.name}(${td.cost})${a.cost > 0 ? ` 補${a.cost}金` : ' 免費'}</button>`;
    }).join('');
    return `<div class="panel" style="padding:10px;display:flex;flex-direction:column;gap:8px;">
      <div><strong>1. 選擇要送出的己方建築：</strong><div class="action-btn-row" style="margin-top:4px;">${myBtns}</div></div>
      <div><strong>2. 選擇要換取的對手建築：</strong><div class="action-btn-row" style="margin-top:4px;">${targetBtns}</div></div>
    </div>`;
  }
  if (activeSubUI === 'artist') {
    const opts = legal.filter(a => a.type === 'artist_beautify').map(a => {
      const d = me.city.find(x => x.uid === a.districtUid);
      return `<button type="button" class="btn-gold btn-sm" data-do-beautify="${d.uid}">🎨 美化 ${d.name}（1 金）</button>`;
    }).join('');
    return `<div class="panel" style="padding:10px;"><div style="margin-bottom:6px;font-weight:700;">選擇要美化的建築（每座永久 +1 價值與計分）：</div><div class="action-btn-row">${opts}</div></div>`;
  }
  if (activeSubUI === 'lab') {
    const opts = legal.filter(a => a.type === 'use_laboratory').map(a => {
      const c = me.hand.find(x => x.uid === a.uid);
      return `<button type="button" class="btn-ghost btn-sm" data-do-lab="${c.uid}">棄 ${c.name} → +1 金</button>`;
    }).join('');
    return `<div class="panel" style="padding:10px;"><div style="margin-bottom:6px;font-weight:700;">實驗室：選擇要棄置換 1 金的手牌：</div><div class="action-btn-row">${opts}</div></div>`;
  }
  if (activeSubUI === 'museum') {
    const opts = legal.filter(a => a.type === 'use_museum').map(a => {
      const c = me.hand.find(x => x.uid === a.uid);
      return `<button type="button" class="btn-ghost btn-sm" data-do-museum="${c.uid}">藏 ${c.name}（+1 終局分）</button>`;
    }).join('');
    return `<div class="panel" style="padding:10px;"><div style="margin-bottom:6px;font-weight:700;">博物館：選擇 1 張手牌面朝下收藏：</div><div class="action-btn-row">${opts}</div></div>`;
  }
  if (activeSubUI === 'armory') {
    const opts = legal.filter(a => a.type === 'use_armory').map(a => {
      const tp = view.players[a.targetPid];
      const d = tp.city.find(x => x.uid === a.districtUid);
      return `<button type="button" class="btn-danger btn-sm" data-do-armory="${tp.id}|${d.uid}">炸毀 ${tp.name} 的 ${d.name}</button>`;
    }).join('');
    return `<div class="panel" style="padding:10px;"><div style="margin-bottom:6px;font-weight:700;">軍械庫：自毀軍械庫以摧毀目標建築：</div><div class="action-btn-row">${opts}</div></div>`;
  }
  return '';
}

function bindTurnActionEvents(view, legal) {
  const host = document.getElementById('center-stage');
  const pid = view.viewerPid;

  host.querySelectorAll('[data-act-keep]').forEach(el => el.addEventListener('click', () => dispatchAction(pid, { type: 'keep_card', uid: el.dataset.actKeep })));
  host.querySelectorAll('[data-act-lh]').forEach(el => el.addEventListener('click', () => dispatchAction(pid, { type: 'lighthouse_pick', uid: el.dataset.actLh })));
  host.querySelectorAll('[data-act-bt]').forEach(el => el.addEventListener('click', () => dispatchAction(pid, { type: 'bell_tower_decide', activate: el.dataset.actBt === '1' })));
  host.querySelectorAll('[data-wiz-uid]').forEach(el => el.addEventListener('click', () => dispatchAction(pid, { type: 'wizard_pick', uid: el.dataset.wizUid, buildNow: el.dataset.wizBuild === '1' })));
  host.querySelectorAll('[data-act-gy]').forEach(el => el.addEventListener('click', () => dispatchAction(pid, { type: 'graveyard_decide', take: el.dataset.actGy === '1' })));
  host.querySelectorAll('[data-act-salute]').forEach(el => el.addEventListener('click', () => dispatchAction(pid, { type: 'ballroom_salute', polite: el.dataset.actSalute === '1' })));
  host.querySelectorAll('[data-act-res]').forEach(el => el.addEventListener('click', () => dispatchAction(pid, { type: el.dataset.actRes === 'gold' ? 'take_gold' : 'draw_cards' })));
  host.querySelectorAll('[data-act-bewitch]').forEach(el => el.addEventListener('click', () => dispatchAction(pid, { type: 'bewitch', targetChar: el.dataset.actBewitch })));
  host.querySelectorAll('[data-emp-pid]').forEach(el => el.addEventListener('click', () => dispatchAction(pid, { type: 'emperor_crown', targetPid: Number(el.dataset.empPid), tribute: el.dataset.empTrib })));
  host.querySelectorAll('[data-act-simple]').forEach(el => el.addEventListener('click', () => dispatchAction(pid, { type: el.dataset.actSimple })));
  host.querySelectorAll('[data-act-abbot]').forEach(el => el.addEventListener('click', () => dispatchAction(pid, { type: 'abbot_tax', targetPid: Number(el.dataset.actAbbot) })));
  host.querySelectorAll('[data-act-nav]').forEach(el => el.addEventListener('click', () => dispatchAction(pid, { type: 'navigator_choice', choice: el.dataset.actNav })));
  host.querySelectorAll('[data-sub-ui]').forEach(el => el.addEventListener('click', () => {
    activeSubUI = activeSubUI === el.dataset.subUi ? null : el.dataset.subUi;
    renderGame();
  }));
  host.querySelectorAll('[data-do-assassinate]').forEach(el => el.addEventListener('click', () => dispatchAction(pid, { type: 'assassinate', targetChar: el.dataset.doAssassinate })));
  host.querySelectorAll('[data-do-rob]').forEach(el => el.addEventListener('click', () => dispatchAction(pid, { type: 'rob', targetChar: el.dataset.doRob })));
  host.querySelectorAll('[data-do-magswap]').forEach(el => el.addEventListener('click', () => dispatchAction(pid, { type: 'magician_swap', targetPid: Number(el.dataset.doMagswap) })));
  host.querySelectorAll('[data-mag-toggle]').forEach(el => el.addEventListener('click', () => {
    const uid = el.dataset.magToggle;
    if (magicianDiscardSelected.has(uid)) magicianDiscardSelected.delete(uid);
    else magicianDiscardSelected.add(uid);
    renderGame();
  }));
  document.getElementById('btn-do-magdisc')?.addEventListener('click', () => {
    dispatchAction(pid, { type: 'magician_discard', uids: [...magicianDiscardSelected] });
  });
  host.querySelectorAll('[data-do-wizpeek]').forEach(el => el.addEventListener('click', () => dispatchAction(pid, { type: 'wizard_peek', targetPid: Number(el.dataset.doWizpeek) })));
  host.querySelectorAll('[data-do-destroy]').forEach(el => el.addEventListener('click', () => {
    const [tpid, duid] = el.dataset.doDestroy.split('|');
    dispatchAction(pid, { type: 'warlord_destroy', targetPid: Number(tpid), districtUid: duid });
  }));
  host.querySelectorAll('[data-dip-my]').forEach(el => el.addEventListener('click', () => {
    diplomatMyUid = el.dataset.dipMy;
    renderGame();
  }));
  host.querySelectorAll('[data-do-dip]').forEach(el => el.addEventListener('click', () => {
    const [myUid, tpid, tuid] = el.dataset.doDip.split('|');
    dispatchAction(pid, { type: 'diplomat_swap', myUid, targetPid: Number(tpid), targetUid: tuid });
  }));
  host.querySelectorAll('[data-do-beautify]').forEach(el => el.addEventListener('click', () => dispatchAction(pid, { type: 'artist_beautify', districtUid: el.dataset.doBeautify })));
  host.querySelectorAll('[data-do-lab]').forEach(el => el.addEventListener('click', () => dispatchAction(pid, { type: 'use_laboratory', uid: el.dataset.doLab })));
  host.querySelectorAll('[data-do-museum]').forEach(el => el.addEventListener('click', () => dispatchAction(pid, { type: 'use_museum', uid: el.dataset.doMuseum })));
  host.querySelectorAll('[data-do-armory]').forEach(el => el.addEventListener('click', () => {
    const [tpid, duid] = el.dataset.doArmory.split('|');
    dispatchAction(pid, { type: 'use_armory', targetPid: Number(tpid), districtUid: duid });
  }));
}

function renderSelfZone(view, legal) {
  const host = document.getElementById('self-zone');
  const me = view.players[view.viewerPid];
  const buildableMap = new Map(legal.filter(a => a.type === 'build').map(a => [a.uid, a.cost]));
  const myCharsText = me.chosenChars.length
    ? me.chosenChars.map(cid => `${CHAR_BY_ID[cid].rank}.${CHAR_BY_ID[cid].name}`).join(' / ')
    : '尚未選角';

  const cityHtml = me.city.length
    ? me.city.map(d => `
      <div class="g-card color-border-${d.color}" data-city-dist="${d.id}">
        ${renderDistrictSVG(d.id)}
        ${d.beautified ? '<span class="g-card-badge">✨+1</span>' : ''}
        ${d.museumCount ? `<span class="g-card-badge" style="top:24px;">🏛️${d.museumCount}</span>` : ''}
        <div class="g-card-title">${d.name}</div>
        <div class="g-card-sub"><span>${DISTRICT_COLORS[d.color].icon} ${DISTRICT_COLORS[d.color].name}</span><span>${d.vp}分</span></div>
      </div>
    `).join('')
    : `<div style="font-size:0.82rem;color:var(--text-muted);padding:6px;">你的城市目前尚未建造任何建築。</div>`;

  const handHtml = me.hand.length
    ? me.hand.map(c => {
      const canBuild = buildableMap.has(c.uid);
      const bCost = buildableMap.get(c.uid);
      return `
        <div class="g-card color-border-${c.color} ${canBuild ? 'is-buildable' : ''}" data-hand-uid="${c.uid}" data-hand-id="${c.id}">
          ${renderDistrictSVG(c.id)}
          <div class="g-card-title">${c.name}</div>
          <div class="g-card-sub">
            <span>${DISTRICT_COLORS[c.color].icon} ${c.cost}金</span>
            <span>${canBuild ? `<strong style="color:#5cd195;">可建(${bCost}金)</strong>` : `${c.vp}分`}</span>
          </div>
          ${canBuild ? `<button type="button" class="btn-gold btn-sm" style="margin-top:2px;padding:3px 6px;" data-quick-build="${c.uid}">建造 (${bCost}金)</button>` : ''}
        </div>
      `;
    }).join('')
    : `<div style="font-size:0.82rem;color:var(--text-muted);padding:6px;">目前沒有手牌。</div>`;

  host.innerHTML = `
    <div class="self-meta">
      <div>
        <strong style="color:${me.accent};">${me.name}${view.crownOwner === me.id ? ' 👑 皇冠' : ''}</strong>
        <span class="tag" style="margin-left:6px;">角色：${myCharsText}</span>
      </div>
      <div style="display:flex;gap:10px;font-weight:800;">
        <span>💰 金幣：${me.gold}</span>
        <span>🏰 城市：${me.city.length}/${view.activeWinTarget}</span>
        <span>🃏 手牌：${me.hand.length}</span>
      </div>
    </div>
    <div>
      <div style="font-size:0.75rem;color:var(--text-muted);margin-bottom:4px;">己方城市（點擊看詳情）</div>
      <div class="self-city-row">${cityHtml}</div>
    </div>
    <div>
      <div style="font-size:0.75rem;color:var(--text-muted);margin-bottom:4px;">手牌（點擊看詳情；綠框可直接點「建造」）</div>
      <div class="self-hand-row">${handHtml}</div>
    </div>
  `;

  host.querySelectorAll('[data-city-dist]').forEach(el => {
    el.addEventListener('click', () => {
      inspectedList = me.city.map(d => ({ kind: 'district', id: d.id }));
      inspectCard('district', el.dataset.cityDist);
    });
  });
  host.querySelectorAll('[data-hand-uid]').forEach(el => {
    el.addEventListener('click', e => {
      const bBtn = e.target.closest('[data-quick-build]');
      if (bBtn) {
        e.stopPropagation();
        dispatchAction(view.viewerPid, { type: 'build', uid: bBtn.dataset.quickBuild });
        return;
      }
      inspectedList = me.hand.map(c => ({ kind: 'district', id: c.id }));
      inspectCard('district', el.dataset.handId);
    });
  });
}

// ============================================================================
// Card Inspector, Right Sidebar & Mobile Bottom Sheet
// ============================================================================
function inspectCard(kind, id) {
  inspectedItem = { kind, id };
  inspectedIdx = inspectedList.findIndex(x => x.kind === kind && x.id === id);
  if (window.innerWidth <= 960) {
    openCardSheet(kind, id);
  } else {
    sidebarTab = 'inspector';
    syncSidebarTabs();
    if (gameState) renderRightSidebar(viewFor(gameState, currentViewerPid));
  }
}

function renderCardDetailHTML(kind, id) {
  if (kind === 'character') {
    const ch = CHAR_BY_ID[id];
    if (!ch) return '';
    return `
      <div class="inspector-art">${renderCharacterSVG(id)}</div>
      <h3 style="margin:0 0 4px;color:var(--gold-bright);">${ch.rank}. ${ch.name} <small style="color:var(--text-muted);">${ch.en}</small></h3>
      <div class="codex-tags">
        <span class="tag">順位 ${ch.rank}</span>
        <span class="tag">${ch.edition === 'classic' ? '2000 經典版' : '黑暗城市'}</span>
        ${ch.color ? `<span class="tag tag-${ch.color}">${DISTRICT_COLORS[ch.color].icon} ${DISTRICT_COLORS[ch.color].name}稅收</span>` : '<span class="tag">中立角色</span>'}
      </div>
      <dl class="lb-dl">
        <dt>完整能力</dt><dd>${ch.ability}</dd>
        <dt>觸發時機</dt><dd>${ch.triggers}</dd>
        <dt>使用限制</dt><dd>${ch.restrictions}</dd>
        <dt>關聯規則</dt><dd>${ch.relatedRules}</dd>
      </dl>
      <button type="button" class="btn-ghost btn-sm btn-block" id="btn-zoom-inspected" style="margin-top:10px;">🔎 放大檢視卡圖</button>
    `;
  }
  const d = DIST_BY_ID[id];
  if (!d) return '';
  const col = DISTRICT_COLORS[d.color];
  return `
    <div class="inspector-art">${renderDistrictSVG(id)}</div>
    <h3 style="margin:0 0 4px;color:var(--gold-bright);">${d.name} <small style="color:var(--text-muted);">${d.en}</small></h3>
    <div class="codex-tags">
      <span class="tag">費用 ${d.cost} 金</span>
      <span class="tag">終局 ${d.vp} 分</span>
      <span class="tag tag-${d.color}">${col.icon} ${col.name}</span>
      <span class="tag">${d.edition === 'classic' ? '2000 經典版' : '黑暗城市'}（×${d.copies}）</span>
    </div>
    <dl class="lb-dl">
      <dt>能力說明</dt><dd>${d.ability}</dd>
      <dt>使用限制</dt><dd>${d.restrictions}</dd>
      <dt>關聯規則</dt><dd>${d.relatedRules}</dd>
    </dl>
    <button type="button" class="btn-ghost btn-sm btn-block" id="btn-zoom-inspected" style="margin-top:10px;">🔎 放大檢視卡圖</button>
  `;
}

function bindZoomButton(kind, id) {
  document.getElementById('btn-zoom-inspected')?.addEventListener('click', () => {
    const svg = kind === 'character' ? renderCharacterSVG(id) : renderDistrictSVG(id);
    const title = kind === 'character' ? `${CHAR_BY_ID[id].rank}. ${CHAR_BY_ID[id].name}` : DIST_BY_ID[id].name;
    openModal(`🔎 ${title}`, `<div style="max-width:440px;margin:0 auto;">${svg}</div>`);
  });
}

function syncSidebarTabs() {
  document.querySelectorAll('.sidebar-tabs button').forEach(b => {
    b.classList.toggle('is-active', b.dataset.stab === sidebarTab);
  });
}

function renderRightSidebar(view) {
  const body = document.getElementById('sidebar-body');
  if (!body) return;
  if (sidebarTab === 'inspector') {
    if (!inspectedItem) {
      body.innerHTML = `<p style="color:var(--text-muted);font-size:0.86rem;">點擊戰場上任何一張角色卡或建築卡，即可在此直接檢視完整中文能力、規則互動與放大卡圖，無須反覆開啟彈出視窗。</p>`;
    } else {
      body.innerHTML = renderCardDetailHTML(inspectedItem.kind, inspectedItem.id);
      bindZoomButton(inspectedItem.kind, inspectedItem.id);
    }
  } else if (sidebarTab === 'log') {
    const logs = [...view.logs].reverse();
    body.innerHTML = `<div class="log-list">${logs.map(l =>
      `<div class="log-item log-${l.type}"><small style="color:var(--text-muted);">R${l.round}</small> ${l.text}</div>`
    ).join('')}</div>`;
  } else if (sidebarTab === 'opponent') {
    const opps = view.players.filter(p => p.id !== view.viewerPid);
    const target = opps.find(p => p.id === inspectedOppPid) || opps[0];
    if (!target) { body.innerHTML = ''; return; }
    const tabs = opps.map(o => `<button type="button" class="chip ${o.id === target.id ? 'is-active' : ''}" data-pick-opp="${o.id}">${o.name}</button>`).join('');
    const city = target.city.map(d => `
      <div class="codex-item color-border-${d.color}" style="flex-direction:row;align-items:center;padding:6px;" data-opp-card="${d.id}">
        <div style="width:68px;flex:0 0 68px;">${renderDistrictSVG(d.id)}</div>
        <div><strong>${d.name}${d.beautified ? ' ✨+1' : ''}</strong><div style="font-size:0.78rem;color:var(--text-muted);">費用 ${d.cost}・${DISTRICT_COLORS[d.color].name}${d.museumCount ? `・博物館 ${d.museumCount} 牌` : ''}</div></div>
      </div>
    `).join('');
    body.innerHTML = `
      <div class="action-btn-row" style="margin-bottom:8px;">${tabs}</div>
      <div class="panel" style="padding:8px;margin-bottom:8px;font-size:0.84rem;">
        <strong style="color:${target.accent};">${target.name}</strong><br/>
        💰 金幣：${target.gold} ｜ 🃏 手牌：${target.handCount} ｜ 🏰 城市：${target.city.length}/${view.activeWinTarget}
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;">${city || '<p style="color:var(--text-muted);font-size:0.84rem;">尚未建造建築。</p>'}</div>
    `;
    body.querySelectorAll('[data-pick-opp]').forEach(b => b.addEventListener('click', () => {
      inspectedOppPid = Number(b.dataset.pickOpp);
      renderRightSidebar(view);
    }));
    body.querySelectorAll('[data-opp-card]').forEach(el => el.addEventListener('click', () => inspectCard('district', el.dataset.oppCard)));
  }
}

// Mobile Bottom Sheet
let sheetTouchStart = null;
function openCardSheet(kind, id) {
  const sheet = document.getElementById('mobile-sheet');
  document.getElementById('sheet-title').textContent = kind === 'character' ? '角色詳細資訊' : '建築詳細資訊';
  document.getElementById('sheet-body').innerHTML = renderCardDetailHTML(kind, id);
  const canNav = inspectedList.length > 1 && inspectedIdx >= 0;
  document.getElementById('sheet-prev').classList.toggle('hidden', !canNav);
  document.getElementById('sheet-next').classList.toggle('hidden', !canNav);
  sheet.classList.remove('hidden');
  bindZoomButton(kind, id);
}

function openOpponentSheet(view, pid) {
  const p = view.players[pid];
  if (!p) return;
  document.getElementById('sheet-title').textContent = `🏰 ${p.name} 的城市（${p.city.length}/${view.activeWinTarget}）`;
  document.getElementById('sheet-prev').classList.add('hidden');
  document.getElementById('sheet-next').classList.add('hidden');
  const body = document.getElementById('sheet-body');
  body.innerHTML = `
    <div style="margin-bottom:8px;font-size:0.86rem;">💰 金幣：${p.gold} ｜ 🃏 手牌：${p.handCount}</div>
    <div class="self-city-row">${p.city.map(d => `
      <div class="g-card color-border-${d.color}" data-sh-dist="${d.id}">
        ${renderDistrictSVG(d.id)}
        <div class="g-card-title">${d.name}${d.beautified ? '✨' : ''}</div>
        <div class="g-card-sub"><span>${d.cost}金</span><span>${d.vp}分</span></div>
      </div>
    `).join('') || '<span style="color:var(--text-muted);">尚未建造建築</span>'}</div>
  `;
  body.querySelectorAll('[data-sh-dist]').forEach(el => {
    el.addEventListener('click', () => {
      inspectedList = p.city.map(d => ({ kind: 'district', id: d.id }));
      inspectCard('district', el.dataset.shDist);
    });
  });
  document.getElementById('mobile-sheet').classList.remove('hidden');
}

function openLogSheet(view) {
  document.getElementById('sheet-title').textContent = '📜 操作紀錄';
  document.getElementById('sheet-prev').classList.add('hidden');
  document.getElementById('sheet-next').classList.add('hidden');
  document.getElementById('sheet-body').innerHTML = `<div class="log-list">${[...view.logs].reverse().map(l =>
    `<div class="log-item log-${l.type}"><small style="color:var(--text-muted);">R${l.round}</small> ${l.text}</div>`
  ).join('')}</div>`;
  document.getElementById('mobile-sheet').classList.remove('hidden');
}

function closeSheet() {
  document.getElementById('mobile-sheet')?.classList.add('hidden');
}

// ============================================================================
// Auxiliary Modals: Codex, Settings, History, Tutorial, Online V2 Info
// ============================================================================
function openCodexModal(initialKind = 'all') {
  openModal('📚 完整卡牌圖鑑（18 角色・80 建築）', body => {
    new CardCodexController(body, { initialKind });
  });
}

function openSettingsModal() {
  openModal('⚙️ 顯示與操作設定（本機裝置獨立儲存）', `
    <div style="display:flex;flex-direction:column;gap:12px;">
      <div class="field-row">
        <label>畫面主題</label>
        <select id="set-theme" class="input-field">
          <option value="dark" ${displaySettings.theme === 'dark' ? 'selected' : ''}>護眼深橄欖暗色模式（預設）</option>
          <option value="parchment" ${displaySettings.theme === 'parchment' ? 'selected' : ''}>古典羊皮紙淺色模式</option>
        </select>
      </div>
      <div class="field-row">
        <label>字體大小</label>
        <select id="set-font" class="input-field">
          <option value="sm" ${displaySettings.fontScale === 'sm' ? 'selected' : ''}>小</option>
          <option value="md" ${displaySettings.fontScale === 'md' ? 'selected' : ''}>中（預設）</option>
          <option value="lg" ${displaySettings.fontScale === 'lg' ? 'selected' : ''}>大</option>
          <option value="xl" ${displaySettings.fontScale === 'xl' ? 'selected' : ''}>特大</option>
        </select>
      </div>
      <div class="field-row">
        <label>卡牌尺寸</label>
        <select id="set-card" class="input-field">
          <option value="sm" ${displaySettings.cardScale === 'sm' ? 'selected' : ''}>緊湊</option>
          <option value="md" ${displaySettings.cardScale === 'md' ? 'selected' : ''}>標準（預設）</option>
          <option value="lg" ${displaySettings.cardScale === 'lg' ? 'selected' : ''}>放大</option>
        </select>
      </div>
      <div class="field-row">
        <label>電腦戰場縮放（<span id="set-zoom-val">${displaySettings.boardZoom}%</span>）</label>
        <input id="set-zoom" type="range" min="85" max="115" step="5" value="${displaySettings.boardZoom}"/>
      </div>
      <div class="field-row">
        <label>AI 行動速度</label>
        <select id="set-aispeed" class="input-field">
          <option value="normal" ${displaySettings.aiSpeed === 'normal' ? 'selected' : ''}>標準節奏</option>
          <option value="fast" ${displaySettings.aiSpeed === 'fast' ? 'selected' : ''}>快速 AI 回合</option>
          <option value="instant" ${displaySettings.aiSpeed === 'instant' ? 'selected' : ''}>極速（跳過等待）</option>
        </select>
      </div>
      <label style="display:flex;align-items:center;gap:8px;"><input type="checkbox" id="set-fx" ${displaySettings.fxEnabled ? 'checked' : ''}/> 啟用視覺特效與事件橫幅</label>
      <label style="display:flex;align-items:center;gap:8px;"><input type="checkbox" id="set-sfx" ${displaySettings.sfxEnabled ? 'checked' : ''}/> 啟用中世紀合成音效</label>
      <button id="btn-save-settings" type="button" class="btn-gold">儲存設定</button>
    </div>
  `);
  document.getElementById('set-zoom').addEventListener('input', e => {
    document.getElementById('set-zoom-val').textContent = `${e.target.value}%`;
  });
  document.getElementById('btn-save-settings').addEventListener('click', () => {
    displaySettings = {
      theme: document.getElementById('set-theme').value,
      fontScale: document.getElementById('set-font').value,
      cardScale: document.getElementById('set-card').value,
      boardZoom: Number(document.getElementById('set-zoom').value),
      aiSpeed: document.getElementById('set-aispeed').value,
      fxEnabled: document.getElementById('set-fx').checked,
      sfxEnabled: document.getElementById('set-sfx').checked
    };
    applyDisplaySettings();
    closeModal();
    showToast('顯示設定已儲存於本機裝置。');
  });
}

function openHistoryModal() {
  const list = cloud.loadHistory();
  const total = list.length;
  const wins = list.filter(x => x.humanWon).length;
  const avg = total ? (list.reduce((a, b) => a + (b.humanScore || 0), 0) / total).toFixed(1) : '—';
  const rows = list.slice(0, 20).map(m => `
    <tr>
      <td>${new Date(m.completedAt).toLocaleDateString('zh-TW')}</td>
      <td>${m.playerCount}人 / ${AI_DIFFICULTIES[m.difficulty]?.name || m.difficulty}</td>
      <td>${m.humanWon ? '🏆 勝' : '敗'}</td>
      <td>${m.humanScore} 分（最高 ${m.topScore}）</td>
      <td>${m.rounds} 輪</td>
    </tr>
  `).join('');
  openModal('🏆 遊戲歷史與統計', `
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
      <span class="tag">總場次：${total}</span>
      <span class="tag">勝場：${wins}</span>
      <span class="tag">勝率：${total ? Math.round((wins / total) * 100) : 0}%</span>
      <span class="tag">平均得分：${avg}</span>
    </div>
    ${total ? `<table class="score-table"><thead><tr><th>日期</th><th>配置</th><th>結果</th><th>分數</th><th>輪數</th></tr></thead><tbody>${rows}</tbody></table>`
      : '<p style="color:var(--text-muted);">尚無已完成的對局紀錄，完成第一局後將自動統計於此。</p>'}
  `);
}

function openTutorialModal() {
  openModal('🎓 富饒之城 新手三分鐘上手指南', `
    <div style="display:flex;flex-direction:column;gap:10px;font-size:0.9rem;">
      <div class="panel" style="padding:12px;">
        <strong style="color:var(--gold-bright);">1. 遊戲目標</strong>
        <p style="margin:4px 0 0;">建造出總分最高的中古世紀城市！當任一玩家建成 <strong>8 座建築</strong>（8 人局或啟動鐘樓時為 7 座），該輪所有剩餘角色仍會行動完畢，隨後進入終局計分。</p>
      </div>
      <div class="panel" style="padding:12px;">
        <strong style="color:var(--gold-bright);">2. 每輪兩大階段</strong>
        <p style="margin:4px 0 0;"><strong>秘密選角</strong>：由持皇冠者起手暗選角色並傳遞。<strong>角色行動</strong>：依順位 1 → 8（或 9）依序登場。輪到你時先「拿 2 金」或「抽牌留 1」，接著可自由安排使用角色能力、領同色稅收、使用紫色建築能力與建造建築。</p>
      </div>
      <div class="panel" style="padding:12px;">
        <strong style="color:var(--gold-bright);">3. 終局加分關鍵</strong>
        <p style="margin:4px 0 0;">所有建築費用總和 ＋ <strong>五色齊全 +3 分</strong>（黃貴族／藍宗教／綠商業／紅軍事／紫特殊）＋ <strong>首位完城 +4 分</strong>（其餘完城 +2 分）＋ 特殊紫色建築加分（龍門／大學各 8 分、帝國寶庫、地圖室、博物館、許願井、藝術家美化）。</p>
      </div>
      <a href="./rules.html" target="_blank" rel="noopener" class="btn-gold btn-block" style="text-align:center;">📖 閱讀完整互動規則書（含 SVG 圖解）↗</a>
    </div>
  `);
}

// ============================================================================
// Bootstrap & Event Wiring
// ============================================================================
function bootstrap() {
  applyDisplaySettings();
  initAIWorker();
  initServiceWorker();
  cloud.init();

  document.getElementById('home-version-tag').textContent = `v${APP_VERSION}`;
  refreshContinueCard();

  // Home Buttons
  document.getElementById('btn-continue-game').addEventListener('click', () => {
    const saved = cloud.loadLocalSave();
    if (!saved?.state) return showToast('找不到可繼續的對局存檔。');
    gameState = saved.state;
    openGame(true);
  });

  document.getElementById('btn-setup-single').addEventListener('click', () => {
    document.getElementById('opt-humans').value = '1';
    syncSetupFromPreset();
    switchScreen('setup');
  });

  document.getElementById('btn-setup-local').addEventListener('click', () => {
    syncSetupFromPreset();
    document.getElementById('opt-humans').value = '2';
    switchScreen('setup');
  });

  document.getElementById('btn-open-tutorial').addEventListener('click', openTutorialModal);
  document.getElementById('btn-open-codex-home').addEventListener('click', () => openCodexModal('all'));
  document.getElementById('btn-open-codex-game').addEventListener('click', () => openCodexModal('all'));
  document.getElementById('btn-open-history').addEventListener('click', openHistoryModal);
  document.getElementById('btn-open-settings-home').addEventListener('click', openSettingsModal);
  document.getElementById('btn-open-settings-game').addEventListener('click', openSettingsModal);

  document.getElementById('btn-google-signin').addEventListener('click', async () => {
    try { await cloud.signInGoogle(); }
    catch (err) { showToast(err?.message || 'Google 登入失敗'); }
  });
  document.getElementById('btn-google-signout').addEventListener('click', () => cloud.signOutGoogle());

  // Setup Events
  document.getElementById('btn-setup-back').addEventListener('click', () => switchScreen('home'));
  document.getElementById('opt-preset').addEventListener('change', syncSetupFromPreset);
  document.getElementById('opt-players').addEventListener('change', syncSetupFromPreset);
  document.getElementById('opt-dc-districts').addEventListener('change', updateSetupNote);
  document.getElementById('btn-start-game').addEventListener('click', startNewGameFromSetup);

  // Battlefield Topbar & Sidebar
  document.getElementById('btn-game-home').addEventListener('click', () => {
    if (gameState && gameState.phase !== 'gameover') cloud.pushCloudSave(gameState);
    refreshContinueCard();
    switchScreen('home');
  });
  document.getElementById('btn-toggle-compass').addEventListener('click', () => {
    compassUserOverride = compassUserOverride === false ? true : false;
    renderGame();
  });
  document.getElementById('btn-fullscreen').addEventListener('click', () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => showToast('瀏覽器不支援全螢幕或已遭封鎖'));
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });

  document.querySelectorAll('.sidebar-tabs button').forEach(btn => {
    btn.addEventListener('click', () => {
      sidebarTab = btn.dataset.stab;
      syncSidebarTabs();
      if (gameState) renderRightSidebar(viewFor(gameState, currentViewerPid));
    });
  });

  // Mobile Bottom Bar & Sheet
  document.getElementById('mbtn-actions').addEventListener('click', () => {
    closeSheet();
    compassUserOverride = false;
    renderGame();
    document.getElementById('center-stage')?.scrollTo({ top: 0, behavior: 'smooth' });
  });
  document.getElementById('mbtn-inspector').addEventListener('click', () => {
    if (inspectedItem) openCardSheet(inspectedItem.kind, inspectedItem.id);
    else showToast('請先點擊任一張角色卡或建築卡查看詳情');
  });
  document.getElementById('mbtn-log').addEventListener('click', () => {
    if (gameState) openLogSheet(viewFor(gameState, currentViewerPid));
  });
  document.getElementById('mbtn-codex').addEventListener('click', () => openCodexModal('all'));
  document.getElementById('sheet-close').addEventListener('click', closeSheet);
  document.getElementById('sheet-prev').addEventListener('click', () => stepSheet(-1));
  document.getElementById('sheet-next').addEventListener('click', () => stepSheet(1));

  const sheetEl = document.getElementById('mobile-sheet');
  sheetEl.addEventListener('touchstart', e => {
    sheetTouchStart = e.touches.length === 1 ? e.touches[0] : null;
  }, { passive: true });
  sheetEl.addEventListener('touchend', e => {
    const start = sheetTouchStart;
    sheetTouchStart = null;
    if (!start || document.getElementById('sheet-next').classList.contains('hidden')) return;
    const end = e.changedTouches[0];
    const dx = end.clientX - start.clientX;
    const dy = end.clientY - start.clientY;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) stepSheet(dx > 0 ? -1 : 1);
  }, { passive: true });

  // Modal close
  document.getElementById('modal-close').addEventListener('click', closeModal);
  document.getElementById('modal-backdrop').addEventListener('click', e => {
    if (e.target.id === 'modal-backdrop') closeModal();
  });

  // Safe Update Banner
  document.getElementById('btn-apply-update').addEventListener('click', () => {
    if (activeScreen === 'game' && gameState && gameState.phase !== 'gameover') {
      cloud.pushCloudSave(gameState);
    }
    if (!waitingSW) return;
    updateRequested = true;
    waitingSW.postMessage({ type: 'SKIP_WAITING' });
    document.getElementById('update-banner').classList.add('hidden');
  });
  document.getElementById('btn-dismiss-update').addEventListener('click', () => {
    document.getElementById('update-banner').classList.add('hidden');
  });
}

function stepSheet(delta) {
  if (inspectedList.length <= 1) return;
  inspectedIdx = (inspectedIdx + delta + inspectedList.length) % inspectedList.length;
  const next = inspectedList[inspectedIdx];
  inspectedItem = next;
  openCardSheet(next.kind, next.id);
}

bootstrap();
