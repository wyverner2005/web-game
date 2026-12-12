// Main UI & Game Controller for Citadels Duel (富饒之城：對決)
import {
  APP_VERSION,
  CHARACTERS,
  DISTRICT_TYPES,
  DISTRICT_BY_ID,
  CHAR_BY_ID,
  DIFFICULTIES
} from './data.js';
import {
  getPlayerCrestSVG,
  getGuardSVG,
  getCoinSVG,
  getCouncilSeatSVG,
  getTypeIconSVG,
  getCharacterArtSVG,
  getDistrictArtSVG,
  getCardBackSVG
} from './art-svg.js';
import {
  createGame,
  applyAction,
  getCityBounds,
  getLegalBuildCoords,
  computeCityDisplayGrid,
  getEffectiveBuildCost,
  getAvailableBuildSources,
  getAffordableBuildOptions,
  getCapturableDistricts,
  getMerchantEligibleTiles,
  getStealableGoldTiles,
  getOrthogonalNeighbors,
  isTileProtected,
  getTileValue,
  countOwnedColor,
  calculateScores,
  coordKey
} from './engine.js';
import { chooseAIAction } from './ai.js';
import { getCompassGuidance } from './compass.js';
import { CardCodexController } from './codex.js';
import { sound } from './audio.js';
import { CloudSyncManager } from '../cloud-sync.mjs';

const DEVICE_PREFS_KEY = 'cd_device_prefs_v1';

// ============================================================
// Device-Local Display Settings (isolated from cloud saves!)
// ============================================================
function loadDevicePrefs() {
  const defaults = { theme: 'dark', fontSize: 'font-lg', animations: true, sound: true };
  try {
    const raw = localStorage.getItem(DEVICE_PREFS_KEY);
    return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
  } catch (_) {
    return defaults;
  }
}

function saveDevicePrefs(prefs) {
  try { localStorage.setItem(DEVICE_PREFS_KEY, JSON.stringify(prefs)); } catch (_) {}
}

function applyDevicePrefs(prefs) {
  document.body.classList.toggle('theme-parchment', prefs.theme === 'parchment');
  document.body.classList.toggle('reduce-motion', !prefs.animations);
  document.documentElement.classList.remove('font-md', 'font-lg', 'font-xl');
  document.documentElement.classList.add(prefs.fontSize || 'font-lg');
  sound.setEnabled(prefs.sound !== false);
}

// ============================================================
// App State
// ============================================================
const rootEl = document.getElementById('app-root');
const dialogEl = document.getElementById('dialog-modal');
const codexEl = document.getElementById('codex-modal');
const toastEl = document.getElementById('toast-bar');
const codex = new CardCodexController(codexEl);

const app = {
  screen: 'home', // 'home' | 'game'
  prefs: loadDevicePrefs(),
  selectedDifficulty: 'normal',
  state: null,
  viewerIdx: 0, // 0 in AI/Local (updates on local handoff), 0 or 1 in Online
  compassVisible: true,
  mobileTab: 'actions', // 'city' | 'council' | 'actions' | 'log'
  selectedBuild: null, // { source, stackIdx, standIdx, districtId }
  kingPlaceGold: true,
  warlordMode: 'capture', // 'capture' | 'guard'
  merchantSelected: [], // [{x, y}]
  draftSelected: [], // charIds or uniqueIds in draft/setup modal
  handoffTarget: null, // In local 2P mode, playerIdx waiting to uncover screen
  aiTimer: null,
  isFullscreen: false,
  syncInfo: { status: 'offline', detail: '本機模式' },
  user: null,
  onlineRoomId: null,
  swRegistration: null,
  cityZoom: 1,
  aiThinking: false,
  syncConflict: null
};

applyDevicePrefs(app.prefs);

// ============================================================
// Cloud Sync Initialization
// ============================================================
const cloud = new CloudSyncManager({
  hasActiveLocalEdits() {
    return app.screen === 'game' && app.state?.mode === 'ai' && app.state.phase !== 'gameover';
  },
  onAuthChange(user) {
    app.user = user;
    render();
  },
  onSyncStatus(info) {
    app.syncInfo = info;
    const pill = document.getElementById('sync-status-pill');
    if (pill) {
      pill.className = `sync-pill ${info.status}`;
      pill.textContent = formatSyncLabel(info.status);
      pill.title = info.detail || '';
    }
  },
  onRemoteSave({ state, revision }) {
    showToast(`已從雲端同步最新對局進度（r${revision || 0}）`);
    if (app.screen === 'game' && app.state?.mode === 'ai' && !cloud.hasUncommittedLocal) {
      app.state = state;
      render();
    } else if (app.screen === 'home') {
      render();
    }
  },
  onSyncConflict(conflict) {
    app.syncConflict = conflict;
    openSyncConflictModal(conflict);
  },
  onRoomUpdate({ roomData, publicState, myPrivate, seatIdx }) {
    if (!publicState || app.screen === 'home') return;
    app.onlineRoomId = roomData.roomId;
    app.viewerIdx = seatIdx;
    if (myPrivate && publicState.players[seatIdx]) {
      publicState.players[seatIdx].uniqueDraftOptions = myPrivate.uniqueDraftOptions || [];
      publicState.players[seatIdx].uniqueStand = myPrivate.uniqueStand || [];
      publicState.players[seatIdx].draftHand = myPrivate.draftHand || [];
      publicState.players[seatIdx].keptFromStep1 = myPrivate.keptFromStep1 || [];
      publicState.players[seatIdx].passedOut = myPrivate.passedOut || [];
      publicState.players[seatIdx].activeChars = myPrivate.activeChars || [];
    }
    if (roomData.hostName) publicState.players[0].name = roomData.hostName;
    if (roomData.guestName) publicState.players[1].name = roomData.guestName;
    app.state = publicState;
    app.screen = 'game';
    render();
  }
});

cloud.init();

function formatSyncLabel(status) {
  const map = {
    synced: '☁️ 已同步',
    syncing: '🔄 同步中',
    offline: '💾 本機存檔',
    error: '⚠️ 同步異常',
    conflict: '⚠️ 存檔衝突'
  };
  return map[status] || '💾 本機';
}

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2800);
}

// ============================================================
// PWA Service Worker Registration (Safe Update, Never Mid-Game)
// ============================================================
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).then(reg => {
      app.swRegistration = reg;
      const showUpdate = () => {
        const banner = document.getElementById('sw-update-banner');
        if (banner) banner.classList.remove('hidden');
      };
      if (reg.waiting) showUpdate();
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            showUpdate();
          }
        });
      });
    }).catch(() => {});
  });

  document.getElementById('btn-sw-apply')?.addEventListener('click', () => {
    if (app.screen === 'game' && app.state && app.state.phase !== 'gameover') {
      showToast('對局進行中不強制重載，請先儲存或返回首頁後再更新');
      return;
    }
    if (app.swRegistration?.waiting) {
      app.swRegistration.waiting.postMessage({ type: 'SKIP_WAITING_SAFE' });
      navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
    } else {
      window.location.reload();
    }
  });
  document.getElementById('btn-sw-dismiss')?.addEventListener('click', () => {
    document.getElementById('sw-update-banner')?.classList.add('hidden');
  });
}

// Fullscreen API Listener (supports ESC exit)
document.addEventListener('fullscreenchange', () => {
  app.isFullscreen = !!document.fullscreenElement;
  render();
});

async function toggleFullscreen() {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  } catch (_) {
    showToast('目前瀏覽器不支援 Fullscreen API，可按 F11 切換全螢幕');
  }
}

// ============================================================
// Game Lifecycle & Action Dispatch
// ============================================================
function startNewGame(mode, difficulty = app.selectedDifficulty) {
  clearTimeout(app.aiTimer);
  const diffLabel = DIFFICULTIES.find(d => d.id === difficulty)?.zh || '一般';
  const names = mode === 'ai'
    ? ['你（白方）', `AI 領主 · ${diffLabel}（黑方）`]
    : mode === 'local'
      ? ['玩家一（白方）', '玩家二（黑方）']
      : [app.user?.displayName || '房主（白方）', '等待對手加入…'];

  app.state = createGame({ mode, difficulty, playerNames: names });
  app.screen = 'game';
  app.viewerIdx = 0;
  app.selectedBuild = null;
  app.draftSelected = [];
  app.merchantSelected = [];
  app.handoffTarget = mode === 'local' ? 0 : null;
  app.warlordMode = 'capture';
  persistGameState();
  sound.playReveal();
  render();
}

function resumeSavedGame(mode = 'ai') {
  const saved = cloud.loadLocalSave(mode);
  if (!saved || !saved.state) {
    showToast('目前沒有可繼續的存檔');
    return;
  }
  app.state = saved.state;
  app.screen = 'game';
  app.viewerIdx = app.state.mode === 'local' ? app.state.activePlayer : 0;
  app.selectedBuild = null;
  app.draftSelected = [];
  app.merchantSelected = [];
  app.handoffTarget = null;
  app.cityZoom = 1;
  render();
  scheduleAIIfNeeded();
}

function persistGameState() {
  if (!app.state) return;
  if (app.state.mode === 'online' && app.onlineRoomId) {
    cloud.pushRoomMove(app.onlineRoomId, app.state, app.viewerIdx).catch(() => {});
  } else if (app.state.mode === 'ai') {
    cloud.scheduleCloudSave(app.state);
  } else {
    cloud.saveLocal(app.state, 0, false);
  }
}

function dispatchGameAction(action) {
  if (!app.state) return;
  const prevPlayer = app.state.activePlayer;
  const prevPhase = app.state.phase;

  try {
    applyAction(app.state, action);
  } catch (err) {
    showToast(err.message || '不合法的操作');
    return;
  }

  // Sound feedback
  const animType = app.state.lastAnim?.type;
  if (app.state.phase === 'gameover') {
    sound.playVictory();
    const res = app.state.winnerInfo;
    cloud.recordMatchResult({
      mode: app.state.mode,
      difficulty: app.state.difficulty,
      winner: res.winner,
      scores: [res.breakdown[0].total, res.breakdown[1].total]
    });
  } else if (animType === 'build') sound.playBuild();
  else if (animType === 'capture') sound.playCapture();
  else if (animType === 'guard') sound.playGuard();
  else if (animType === 'coin') sound.playCoin();
  else if (animType === 'reveal') sound.playReveal();
  else sound.playClick();

  // Reset transient UI selections
  app.selectedBuild = null;
  app.draftSelected = [];
  app.merchantSelected = [];
  app.warlordMode = 'capture';

  // Local 2P Privacy Handoff whenever active player changes during secret phases or turn switch
  if (app.state.mode === 'local' && app.state.phase !== 'gameover') {
    if (app.state.activePlayer !== prevPlayer || (prevPhase !== app.state.phase && app.state.phase.startsWith('draft'))) {
      app.viewerIdx = app.state.activePlayer;
      app.handoffTarget = app.state.activePlayer;
    }
  }

  persistGameState();
  render();
  scheduleAIIfNeeded();
}

function scheduleAIIfNeeded() {
  clearTimeout(app.aiTimer);
  app.aiThinking = false;
  if (!app.state || app.state.mode !== 'ai' || app.state.phase === 'gameover') return;
  if (app.state.activePlayer !== 1) return;

  app.aiThinking = true;
  const delay = app.state.difficulty === 'master' ? 320 : 420;
  app.aiTimer = setTimeout(() => {
    // Yield one animation frame before heavy Master AI search so UI stays smooth on mobile
    const run = () => {
      if (!app.state || app.screen !== 'game' || app.state.activePlayer !== 1 || app.state.phase === 'gameover') {
        app.aiThinking = false;
        return;
      }
      const aiAction = chooseAIAction(app.state, 1, app.state.difficulty);
      app.aiThinking = false;
      dispatchGameAction(aiAction);
    };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => setTimeout(run, 16));
    else run();
  }, delay);
}

// ============================================================
// Render Orchestrator
// ============================================================
function render() {
  if (app.screen === 'home') {
    closeDialog();
    renderHome();
    return;
  }
  renderBattlefield();
  renderContextOverlay();
}

function renderHome() {
  const savedAI = cloud.loadLocalSave('ai');
  const savedLocal = cloud.loadLocalSave('local');

  rootEl.innerHTML = `
    <main class="home-screen">
      <section class="home-hero">
        <div class="home-crest-row">
          ${getPlayerCrestSVG(0, 40)}
          ${getGuardSVG(46)}
          ${getPlayerCrestSVG(1, 40)}
        </div>
        <h1 class="home-title">富饒之城：對決 · Citadels Duel</h1>
        <p class="home-subtitle">
          專為雙人博弈重新打造的獨立策略對決：4×4 動態共享城市、九大角色兩步輪抽、議會九席角力與國王衛隊防護網。
        </p>
        <div class="home-badges">
          <span class="pill-badge">非官方桌遊數位版 · v${APP_VERSION}</span>
          <span class="pill-badge">遵循 2026 正式雙人規則</span>
          <span class="pill-badge">四級公平 AI（含 ISMCTS 大師）</span>
          <span class="pill-badge">${app.user ? `👤 ${esc(app.user.displayName || app.user.email)}` : '💾 支援離線單人與雲端同步'}</span>
        </div>
      </section>

      <section class="home-grid">
        <!-- Single-player AI -->
        <article class="panel home-card">
          <h3>⚔️ 單人 AI 對戰</h3>
          <p>選擇 AI 策略深度（所有難度皆嚴格隔離隱藏資訊，絕不作弊）。</p>
          <div class="diff-grid">
            ${DIFFICULTIES.map(d => `
              <button type="button" class="diff-btn ${app.selectedDifficulty === d.id ? 'is-active' : ''}" data-pick-diff="${d.id}">
                <strong>${d.zh}${d.id === 'normal' ? '（預設）' : ''}</strong>
                <small>${d.desc}</small>
              </button>
            `).join('')}
          </div>
          <button type="button" class="btn-gold btn-block" data-home-action="start-ai">開始單人 AI 對戰</button>
        </article>

        <!-- Local & Online 2P -->
        <article class="panel home-card">
          <h3>🏰 雙人對決與續玩</h3>
          <p>本機雙人內建暗牌遮蔽與玩家交接幕；單人 AI 與本機雙人存檔各自獨立管理。</p>
          <button type="button" class="btn-gold btn-block" data-home-action="start-local">本機雙人對戰（同機輪流）</button>
          <button type="button" class="btn-ghost btn-block is-dev-disabled" data-home-action="open-online-dev" aria-disabled="true">
            🚧 線上雙人對戰（開發中・待權威後端上線）
          </button>
          ${savedAI ? `
            <button type="button" class="btn-ghost btn-block" data-home-action="resume-ai">
              ▶️ 繼續單人 AI（R${savedAI.state.round} · ${savedAI.state.city.length}/16 格）
            </button>` : ''}
          ${savedLocal ? `
            <button type="button" class="btn-ghost btn-block" data-home-action="resume-local">
              ▶️ 繼續本機雙人（R${savedLocal.state.round} · ${savedLocal.state.city.length}/16 格）
            </button>` : ''}
        </article>

        <!-- Account & Sync -->
        <article class="panel home-card">
          <h3>☁️ Google 帳號與跨裝置同步</h3>
          <p>${app.user
            ? `已登入 <strong>${esc(app.user.displayName || app.user.email)}</strong>。單人存檔將自動受版本號保護同步，手機與電腦的字體／畫面設定各自獨立。`
            : '登入 Google 帳號即可跨裝置續玩單人對局、紀錄戰績並開啟線上雙人房間。不登入亦可完整離線遊玩。'}</p>
          ${app.user
            ? `<button type="button" class="btn-ghost btn-block" data-home-action="sign-out">登出 Google 帳號</button>`
            : `<button type="button" class="btn-gold btn-block" data-home-action="sign-in">使用 Google 帳號登入</button>`}
          <div style="font-size:0.78rem;color:var(--text-muted)">目前同步狀態：${formatSyncLabel(app.syncInfo.status)}</div>
        </article>
      </section>

      <section class="home-quick-links">
        <button type="button" class="btn-ghost" data-home-action="open-tutorial">🎓 遊戲教學</button>
        <button type="button" class="btn-ghost" data-home-action="open-codex">📖 卡牌圖鑑</button>
        <a class="btn-ghost" href="./rules.html">📜 完整遊戲規則</a>
        <button type="button" class="btn-ghost" data-home-action="open-settings">⚙️ 設定</button>
      </section>
    </main>
  `;
}

function renderBattlefield() {
  const s = app.state;
  const me = app.viewerIdx;
  const opp = 1 - me;
  const myP = s.players[me];
  const oppP = s.players[opp];
  const isMyTurn = s.activePlayer === me && s.phase !== 'gameover';
  const compass = getCompassGuidance(s, me);

  // Determine build mode & discount
  const isBuildSub = isMyTurn && ['abbot_build', 'architect_build', 'expansion_majority_build', 'expansion_minority_choice', 'unique_wishing_well'].includes(s.subPhase);
  let buildDiscount = 0;
  if (s.subPhase === 'abbot_build') buildDiscount = countOwnedColor(s, me, 'religious', true);
  else if (s.subPhase === 'architect_build' && !s.resolve.architectDiscountUsed) buildDiscount = 1;

  // Compute legal build coords (highlight when in build subphase and a buildable district is selected or affordable)
  const legalCoords = isBuildSub ? getLegalBuildCoords(s) : [];
  const cityGrid = computeCityDisplayGrid(s, legalCoords);
  const visualCells = cityGrid.cells;

  // Determine targetable tiles on board for special subPhases
  const targetableMap = new Map();
  if (isMyTurn) {
    if (s.subPhase === 'king_guard' || (s.subPhase === 'warlord_action' && app.warlordMode === 'guard')) {
      for (const t of s.city) targetableMap.set(coordKey(t.x, t.y), 'guard');
    } else if (s.subPhase === 'thief_steal' || s.subPhase === 'unique_thieves_den') {
      for (const t of getStealableGoldTiles(s)) targetableMap.set(coordKey(t.x, t.y), 'steal');
    } else if (s.subPhase === 'merchant_place') {
      for (const t of getMerchantEligibleTiles(s, me)) targetableMap.set(coordKey(t.x, t.y), 'merchant');
    } else if (s.subPhase === 'diplomat_action') {
      for (const cap of getCapturableDistricts(s, me, 'diplomat')) targetableMap.set(coordKey(cap.tile.x, cap.tile.y), 'capture');
    } else if (s.subPhase === 'warlord_action' && app.warlordMode === 'capture') {
      for (const cap of getCapturableDistricts(s, me, 'warlord')) targetableMap.set(coordKey(cap.tile.x, cap.tile.y), 'capture');
    }
  }

  // Build available district choices HTML (Right Column)
  const sources = getAvailableBuildSources(s, me);
  const effectiveGold = s.subPhase === 'unique_wishing_well' ? myP.gold - 1 : myP.gold;
  const rowHtml = s.districtRow.map((stack, stackIdx) => {
    if (stack.length === 0) {
      return `<div class="district-card-btn cant-afford"><div class="dc-name">建築疊 ${stackIdx + 1}</div><div class="dc-sub">已售罄</div></div>`;
    }
    const did = stack[stack.length - 1];
    const def = DISTRICT_BY_ID[did];
    const minCost = Math.max(0, def.cost - buildDiscount);
    const canAfford = isBuildSub && effectiveGold >= minCost && legalCoords.length > 0;
    const isSel = app.selectedBuild && app.selectedBuild.source === 'row' && app.selectedBuild.stackIdx === stackIdx;
    return `
      <button type="button" class="district-card-btn ${isSel ? 'is-selected' : ''} ${isBuildSub && !canAfford ? 'cant-afford' : ''}"
        data-pick-build="row:${stackIdx}:${did}" ${isBuildSub && !canAfford ? 'disabled' : ''}>
        <div class="dc-top">
          <span>${getTypeIconSVG(def.type, 15)} ${DISTRICT_TYPES[def.type].zh}</span>
          <span>${minCost < def.cost ? `<s>${def.cost}</s> ${minCost}` : def.cost} 金</span>
        </div>
        ${getDistrictArtSVG(did)}
        <div class="dc-name">${def.zh}</div>
        <div class="dc-sub">剩餘 ${stack.length} 張</div>
      </button>`;
  }).join('');

  const standHtml = myP.uniqueStand.length === 0
    ? `<div style="font-size:0.78rem;color:var(--text-muted)">秘密立架上的特殊街區已全數建成。</div>`
    : myP.uniqueStand.map((did, standIdx) => {
      const def = DISTRICT_BY_ID[did];
      const canStatueFree = did === 'statue' && legalCoords.some(c => getEffectiveBuildCost(s, me, did, c.x, c.y, buildDiscount) === 0);
      const minCost = canStatueFree ? 0 : Math.max(0, def.cost - buildDiscount);
      const canAfford = isBuildSub && effectiveGold >= minCost && legalCoords.length > 0;
      const isSel = app.selectedBuild && app.selectedBuild.source === 'unique' && app.selectedBuild.standIdx === standIdx;
      return `
        <button type="button" class="district-card-btn ${isSel ? 'is-selected' : ''} ${isBuildSub && !canAfford ? 'cant-afford' : ''}"
          data-pick-build="unique:${standIdx}:${did}" ${isBuildSub && !canAfford ? 'disabled' : ''}>
          <div class="dc-top">
            <span>${getTypeIconSVG('unique', 15)} 特殊</span>
            <span>${canStatueFree ? '可免費(0金)' : (minCost < def.cost ? `<s>${def.cost}</s> ${minCost} 金` : `${def.cost} 金`)}</span>
          </div>
          ${getDistrictArtSVG(did)}
          <div class="dc-name">${def.zh}</div>
          <div class="dc-sub">${def.shortDesc}</div>
        </button>`;
    }).join('');

  // Render context-specific Action Panel (Right Column top)
  const actionControlsHtml = renderActionControls(s, me, isMyTurn);

  // Render Council 9 tokens (White seats first, then Black seats)
  const councilTokensHtml = Array.from({ length: 9 }, (_, i) => {
    const owner = i < s.players[0].councilSeats ? 0 : 1;
    return `<div class="council-seat-cell" title="${owner === 0 ? '白方席位' : '黑方席位'}">${getCouncilSeatSVG(owner, 26)}</div>`;
  }).join('');

  // Character order 1..9 (single tap inspects ability; golden badge for current, dimmed + ✓ for completed)
  const charOrderHtml = CHARACTERS.map(c => {
    const isCur = s.phase === 'resolve' && s.resolve.currentCharId === c.id;
    const isDead = s.resolve.assassinatedCharId === c.id;
    const isRev = s.players[0].revealedChars.includes(c.id) || s.players[1].revealedChars.includes(c.id);
    const isDone = (s.phase === 'resolve' && s.resolve.currentCharId > c.id && (isRev || isDead)) || (s.phase === 'expansion' && (isRev || isDead));
    return `<button type="button" class="char-order-pill ${isCur ? 'is-current' : ''} ${isDead ? 'is-dead' : ''} ${isDone ? 'is-done' : ''} ${isRev ? 'is-revealed' : ''}" data-inspect-char="${c.id}" title="點選查看 ${c.zh} 能力">
      <span class="co-num">${c.id}</span>
      <span class="co-name">${c.zh}</span>
      ${isCur ? '<span class="co-badge">★</span>' : (isDone ? '<span class="co-done">✓</span>' : '')}
    </button>`;
  }).join('');

  // City 4x4 Cells
  const cityCellsHtml = visualCells.map(cell => {
    if (cell.tile) {
      const t = cell.tile;
      const def = DISTRICT_BY_ID[t.id];
      const prot = isTileProtected(s, t);
      const hasGuard = s.guardPos && s.guardPos.x === t.x && s.guardPos.y === t.y;
      const targetKind = targetableMap.get(cell.key);
      const isMerchSel = app.merchantSelected.some(m => m.x === t.x && m.y === t.y);
      const isRecent = s.lastAnim && s.lastAnim.x === t.x && s.lastAnim.y === t.y && (Date.now() - s.lastAnim.ts < 1500);
      return `
        <button type="button"
          class="city-cell tile ${t.owner === 0 ? 'owner-white' : 'owner-black'} ${prot ? 'is-protected' : ''} ${targetKind ? 'is-targetable' : ''} ${isMerchSel ? 'is-selected' : ''} ${isRecent ? 'anim-pop' : ''}"
          data-tile-coord="${t.x},${t.y}"
          aria-label="${def.zh}（${t.owner === 0 ? '白方' : '黑方'}，費用 ${def.cost}，金幣 ${t.gold}${prot ? '，受保護' : ''}）">
          <div class="tile-top-bar">
            <span class="tile-owner-flag ${t.owner === 0 ? 'white' : 'black'}">
              ${getPlayerCrestSVG(t.owner, 13)} ${t.owner === 0 ? '白' : '黑'}
            </span>
            <span class="tile-cost-badge">${getTypeIconSVG(def.type, 12)} ${def.cost}</span>
          </div>
          <div class="tile-art-wrap">
            ${getDistrictArtSVG(t.id)}
            ${hasGuard ? `<div class="tile-guard-pin" title="國王衛隊所在地">${getGuardSVG(26)}</div>` : ''}
            ${prot && !hasGuard ? `<span class="tile-shield-tag">🛡️防護</span>` : ''}
          </div>
          <div class="tile-footer">
            <span class="tile-name">${def.zh}</span>
            ${t.gold > 0 ? `<span class="tile-gold-pill">${getCoinSVG(11)} ${t.gold}</span>` : ''}
          </div>
        </button>`;
    }

    if (cell.isLegalBuild && isBuildSub && app.selectedBuild) {
      const def = DISTRICT_BY_ID[app.selectedBuild.districtId];
      const cost = getEffectiveBuildCost(s, me, app.selectedBuild.districtId, cell.x, cell.y, s.subPhase === 'unique_wishing_well' ? 0 : buildDiscount);
      if (cost <= effectiveGold) {
        const sameN = getOrthogonalNeighbors(s, cell.x, cell.y).filter(n => DISTRICT_BY_ID[n.id].type === def.type).length;
        return `
          <button type="button" class="city-cell legal-build" data-build-coord="${cell.x},${cell.y}">
            <span>＋ 建於此</span>
            <small>${cost} 金${sameN > 0 ? ` · +${sameN}獎勵` : ''}</small>
          </button>`;
      }
    }

    return `<div class="city-cell empty" aria-hidden="true"></div>`;
  }).join('');

  // My Hand Strip
  const myCharsHtml = myP.activeChars.length === 0
    ? `<span style="font-size:0.82rem;color:var(--text-muted)">本回合角色尚未確定（輪抽階段）</span>`
    : myP.activeChars.map(cid => {
      const c = CHAR_BY_ID[cid];
      const isCur = s.phase === 'resolve' && s.resolve.currentCharId === cid;
      const isDead = myP.assassinatedChars.includes(cid);
      const isDone = myP.revealedChars.includes(cid) && !isCur;
      return `<button type="button" class="mini-char-card ${isCur ? 'is-active-char' : ''} ${isDone ? 'is-done-char' : ''} ${isDead ? 'is-dead' : ''}" data-inspect-char="${cid}">
        ${getCharacterArtSVG(cid)}
        <div>
          <strong style="font-size:0.86rem">${cid}. ${c.zh} ${isDone ? '✓' : ''}</strong>
          <div style="font-size:0.74rem;color:var(--text-muted)">${isDead ? '已遭暗殺' : (isCur ? '★ 行動中' : (isDone ? '已完成' : c.ruleTag))}</div>
        </div>
      </button>`;
    }).join('');

  const scoresNow = calculateScores(s).breakdown;

  rootEl.innerHTML = `
    <header class="topbar">
      <div class="topbar-left">
        <button type="button" class="btn-ghost btn-sm" data-nav="home">← 首頁</button>
        <span class="topbar-brand">富饒之城：對決</span>
        <span class="pill-badge">R${s.round} · ${s.city.length}/16</span>
        ${app.onlineRoomId ? `<span class="pill-badge">房號 ${app.onlineRoomId}</span>` : ''}
      </div>
      <div class="topbar-right">
        <span id="sync-status-pill" class="sync-pill ${app.syncInfo.status}" title="${esc(app.syncInfo.detail || '')}">${formatSyncLabel(app.syncInfo.status)}</span>
        <button type="button" class="btn-ghost btn-sm" data-nav="toggle-compass">${app.compassVisible ? '🧭 隱藏羅盤' : '🧭 顯示羅盤'}</button>
        <button type="button" class="btn-ghost btn-sm" data-nav="codex">📖 圖鑑</button>
        <a class="btn-ghost btn-sm" href="./rules.html#${compass.ruleAnchor}" target="_blank" rel="noopener">📜 規則</a>
        <button type="button" class="btn-ghost btn-sm" data-nav="fullscreen">${app.isFullscreen ? '⤢ 退出全螢幕' : '⛶ 全螢幕'}</button>
        <button type="button" class="btn-ghost btn-sm" data-nav="settings">⚙️</button>
      </div>
    </header>

    ${app.compassVisible ? `
      <section class="compass-bar" aria-label="行動羅盤">
        <div class="compass-main">
          <div class="compass-top">
            <span class="compass-badge">${esc(compass.stepBadge)}</span>
            <span class="compass-title">${esc(compass.title)}</span>
          </div>
          <p class="compass-desc">${esc(compass.desc)}</p>
        </div>
        <div class="compass-actions">
          <a class="btn-ghost btn-sm" href="./rules.html#${compass.ruleAnchor}" target="_blank" rel="noopener">${esc(compass.ruleLabel)}</a>
          <button type="button" class="btn-ghost btn-sm" data-nav="toggle-compass" aria-label="收合羅盤">✕</button>
        </div>
      </section>` : ''}

    <div class="battlefield-wrap">
      <!-- Top Opponent Bar -->
      <section class="panel player-strip" aria-label="對手資訊">
        <div class="player-strip-id">
          ${getPlayerCrestSVG(opp, 24)}
          <span>${esc(oppP.name)}</span>
          <span class="pill-badge">目前估算 ${scoresNow[opp].total} 分</span>
        </div>
        <div class="player-metrics">
          <span class="metric-chip">${getCoinSVG(15)} ${oppP.gold} 金</span>
          <span class="metric-chip">${getCouncilSeatSVG(opp, 16)} ${oppP.councilSeats} 席</span>
          <span class="metric-chip">🟣 立架剩 ${oppP.uniqueStand.length}</span>
          <span class="metric-chip">🎭 已揭露 ${oppP.revealedChars.length}/${oppP.activeChars.length || 3}</span>
        </div>
      </section>

      <!-- Mobile Drawer Switcher -->
      <div class="mobile-drawer-tabs" role="tablist">
        <button type="button" class="btn-ghost btn-sm ${app.mobileTab === 'actions' ? 'is-active' : ''}" data-mobile-tab="actions">建築與行動</button>
        <button type="button" class="btn-ghost btn-sm ${app.mobileTab === 'council' ? 'is-active' : ''}" data-mobile-tab="council">議會與順序</button>
        <button type="button" class="btn-ghost btn-sm ${app.mobileTab === 'log' ? 'is-active' : ''}" data-mobile-tab="log">對局日誌</button>
        <button type="button" class="btn-ghost btn-sm" data-nav="codex">📖 圖鑑</button>
      </div>

      <!-- Main 3-Column Stage -->
      <div class="three-col-stage">
        <!-- Left Column: Council, Order, Log -->
        <aside class="side-col left-col ${app.mobileTab === 'council' || app.mobileTab === 'log' ? '' : 'mobile-hidden'}">
          <div class="panel section-card ${app.mobileTab === 'log' ? 'mobile-hidden' : ''}">
            <h3 class="section-title">
              <span>🏛️ 議會盤（9 席）</span>
              <small style="color:var(--text-muted)">公庫剩 ${s.supplyGold} 金</small>
            </h3>
            <div class="council-chamber"><div class="council-ring">${councilTokensHtml}</div></div>
            <div class="council-summary">
              <span>白方 ${s.players[0].councilSeats} 席${s.players[0].councilSeats >= 5 ? ' ★多數' : ''}</span>
              <span>黑方 ${s.players[1].councilSeats} 席${s.players[1].councilSeats >= 5 ? ' ★多數' : ''}</span>
            </div>
            <div style="margin-top:6px;font-size:0.74rem;color:var(--text-muted)">
              🛡️ 國王衛隊：${s.guardPos ? `駐守座標 (${s.guardPos.x}, ${s.guardPos.y})` : '尚位於議會盤中央'}
            </div>
          </div>

          <div class="panel section-card ${app.mobileTab === 'log' ? 'mobile-hidden' : ''}">
            <h3 class="section-title"><span>📜 角色結算順序 (1→9)</span></h3>
            <div class="char-order-list">${charOrderHtml}</div>
          </div>

          <div class="panel section-card ${app.mobileTab === 'council' ? 'mobile-hidden' : ''}">
            <h3 class="section-title"><span>🗒️ 對局紀錄</span></h3>
            <div class="log-box">
              ${s.log.slice(-24).reverse().map(l => `<div class="log-item ${l.type}">[R${l.round}] ${esc(l.text)}</div>`).join('')}
            </div>
          </div>
        </aside>

        <!-- Center Column: Dynamic Shared City (up to 4x4 built, auto-expands for all legal candidates) -->
        <main class="panel city-stage" aria-label="4x4 共享城市">
          <div class="city-header">
            <strong>🏰 共享城市（${s.city.length}/16 格${cityGrid.cols > 4 || cityGrid.rows > 4 ? ' · 擴張預覽' : ''}）</strong>
            <div class="city-zoom-bar">
              <span style="color:var(--text-muted);font-size:0.8rem">白 ${scoresNow[0].districtCount} · 黑 ${scoresNow[1].districtCount}</span>
              <button type="button" class="btn-ghost btn-xs" data-city-zoom="out" aria-label="縮小城市">−</button>
              <button type="button" class="btn-ghost btn-xs" data-city-zoom="reset" aria-label="置中重設">⌖ ${Math.round(app.cityZoom * 100)}%</button>
              <button type="button" class="btn-ghost btn-xs" data-city-zoom="in" aria-label="放大城市">＋</button>
            </div>
          </div>
          <div class="city-viewport">
            <div class="city-grid" style="--city-cols:${cityGrid.cols};--city-rows:${cityGrid.rows};--city-zoom:${app.cityZoom};">${cityCellsHtml}</div>
          </div>
          <div style="font-size:0.74rem;color:var(--text-muted);text-align:center">
            點選任意街區可檢視詳細資訊與能力；合法建造位置與可指定目標會自動高亮。
          </div>
        </main>

        <!-- Right Column: Active Action, District Row, Private Unique Stand -->
        <aside class="side-col right-col ${app.mobileTab === 'actions' ? '' : 'mobile-hidden'}">
          <div class="panel section-card">
            <h3 class="section-title"><span>⚡ 當前行動</span></h3>
            <div class="action-panel-box">${actionControlsHtml}</div>
          </div>

          <div class="panel section-card">
            <h3 class="section-title">
              <span>🧱 中央一般建築列（4 疊）</span>
              ${isBuildSub ? `<small style="color:var(--gold-bright)">點選後再點中央高亮格</small>` : ''}
            </h3>
            <div class="build-list">${rowHtml}</div>
          </div>

          <div class="panel section-card">
            <h3 class="section-title"><span>🟣 我的秘密特殊街區立架</span></h3>
            <div class="build-list">${standHtml}</div>
          </div>
        </aside>
      </div>

      <!-- Bottom Own Player Strip -->
      <section class="panel hand-strip" aria-label="己方資訊與角色手牌">
        <div class="player-strip-id">
          ${getPlayerCrestSVG(me, 26)}
          <div>
            <div>${esc(myP.name)} <span class="pill-badge">目前估算 ${scoresNow[me].total} 分</span></div>
            <div style="font-size:0.76rem;color:var(--text-muted)">
              ${myP.gold} 金幣 · ${myP.councilSeats} 席議會 · 控 ${scoresNow[me].districtCount} 座街區
            </div>
          </div>
        </div>
        <div class="hand-cards-row">${myCharsHtml}</div>
      </section>
    </div>

    <!-- Mobile Fixed Bottom Action Bar -->
    <div class="mobile-bottom-bar">
      <div class="mobile-bottom-text">${esc(compass.title)}</div>
      <div style="display:flex;gap:6px;flex-shrink:0">
        <button type="button" class="btn-gold btn-sm" data-mobile-tab="actions">操作面板</button>
      </div>
    </div>
  `;
}

function renderActionControls(s, me, isMyTurn) {
  if (s.phase === 'gameover') {
    return `<button type="button" class="btn-gold btn-block" data-action="show-gameover">🏆 查看終局計分表</button>`;
  }
  if (!isMyTurn) {
    return `<div style="font-size:0.84rem;color:var(--text-muted)">等待 <strong>${esc(s.players[s.activePlayer].name)}</strong> 完成行動…</div>`;
  }

  const sp = s.subPhase;
  if (sp === 'assassin_target' || sp === 'thief_target') {
    const startId = sp === 'assassin_target' ? 2 : 3;
    const mySet = new Set(s.players[me].activeChars);
    const label = sp === 'assassin_target' ? '暗殺' : '偷竊';
    return `
      <div style="font-size:0.8rem;color:var(--text-muted)">點選要${label}的角色編號：</div>
      <div class="target-char-grid">
        ${CHARACTERS.filter(c => c.id >= startId).map(c => {
          const disabled = mySet.has(c.id) || (sp === 'thief_target' && s.resolve.assassinatedCharId === c.id);
          return `<button type="button" class="btn-ghost btn-sm" data-char-target="${c.id}" ${disabled ? 'disabled' : ''}>
            ${c.id}. ${c.zh}${mySet.has(c.id) ? ' (己方)' : ''}
          </button>`;
        }).join('')}
      </div>
      <button type="button" class="btn-ghost btn-sm btn-block" data-game-action="skip">跳過${label}</button>
    `;
  }

  if (sp === 'thief_steal') {
    const opp = 1 - me;
    return `
      <div style="font-size:0.84rem;font-weight:800;color:var(--gold-bright)">剩餘可偷取：${s.resolve.stealRemaining} 金幣</div>
      <button type="button" class="btn-gold btn-block" data-game-action="thief_steal_auto">⚡ 一鍵最佳偷取（優先偷敵方街區金）</button>
      <button type="button" class="btn-ghost btn-block" data-game-action="thief_steal_supply" ${s.players[opp].gold <= 0 ? 'disabled' : ''}>
        從對手個人公庫偷 1 金（對手剩 ${s.players[opp].gold} 金）
      </button>
      <div style="font-size:0.76rem;color:var(--text-muted)">或直接點擊中央城市中紅框高亮的未保護有金街區。</div>
    `;
  }

  if (sp === 'king_guard') {
    return `
      <label style="display:flex;align-items:center;gap:8px;font-size:0.84rem;cursor:pointer">
        <input type="checkbox" id="chk-king-gold" ${app.kingPlaceGold ? 'checked' : ''} />
        <span>移動衛隊後，於該街區放置 1 枚公庫金幣（剩 ${s.supplyGold} 金）</span>
      </label>
      <div style="font-size:0.78rem;color:var(--text-muted)">請直接點選中央城市中任一街區放置國王衛隊。</div>
      <button type="button" class="btn-ghost btn-sm btn-block" data-game-action="skip">跳過移動衛隊</button>
    `;
  }

  if (sp === 'merchant_place') {
    const maxSel = Math.min(2, getMerchantEligibleTiles(s, me).length, s.supplyGold);
    return `
      <div style="font-size:0.82rem">已選擇 <strong>${app.merchantSelected.length} / ${maxSel}</strong> 座己方商業街區（點選中央高亮街區切換）。</div>
      <button type="button" class="btn-gold btn-block" data-game-action="merchant_confirm">確認放置金幣（+${app.merchantSelected.length} 金）</button>
      <button type="button" class="btn-ghost btn-sm btn-block" data-game-action="skip">跳過放置</button>
    `;
  }

  if (sp === 'diplomat_action') {
    const caps = getCapturableDistricts(s, me, 'diplomat');
    return `
      <button type="button" class="btn-gold btn-block" data-game-action="diplomat_gain2">🏛️ 獲得 2 席議會席位</button>
      <div style="font-size:0.78rem;color:var(--text-muted)">
        ${caps.length > 0 ? `或直接點選中央紅框高亮的敵方未保護街區（${caps.length} 座可花費等值議會席位奪取）。` : '目前無可奪取的敵方未保護街區。'}
      </div>
    `;
  }

  if (sp === 'warlord_action') {
    const caps = getCapturableDistricts(s, me, 'warlord');
    return `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
        <button type="button" class="btn-ghost btn-sm ${app.warlordMode === 'capture' ? 'is-active' : ''}" data-warlord-mode="capture">⚔️ 付費奪城 (${caps.length})</button>
        <button type="button" class="btn-ghost btn-sm ${app.warlordMode === 'guard' ? 'is-active' : ''}" data-warlord-mode="guard">🛡️ 移動衛隊</button>
      </div>
      <div style="font-size:0.78rem;color:var(--text-muted)">
        ${app.warlordMode === 'capture' ? '點選中央紅框高亮的敵方未保護街區以付費奪取。' : '點選中央任一街區將國王衛隊調動至該格。'}
      </div>
      <button type="button" class="btn-ghost btn-sm btn-block" data-game-action="skip">跳過軍閥行動</button>
    `;
  }

  if (sp === 'unique_armory') {
    return `
      <button type="button" class="btn-gold btn-block" data-armory-move="1">🛡️ 將國王衛隊移至軍械庫</button>
      <button type="button" class="btn-ghost btn-block" data-armory-move="0">維持衛隊原位</button>
    `;
  }

  if (sp === 'unique_thieves_den') {
    return `<div style="font-size:0.82rem;color:var(--gold-bright)">請點選中央城市紅框高亮的未受保護街區，奪走其上所有金幣！</div>`;
  }

  if (sp === 'unique_wishing_well') {
    return `
      <div style="font-size:0.8rem;color:var(--gold-bright)">許願井啟動：可退回 1 金並立刻再建 1 座街區（先選下方建築，再點高亮格）。</div>
      <button type="button" class="btn-ghost btn-sm btn-block" data-game-action="skip">不啟動許願井</button>
    `;
  }

  if (sp === 'expansion_minority_choice') {
    return `
      <button type="button" class="btn-gold btn-block" data-game-action="expansion_take2">💰 領取 2 枚金幣</button>
      <div style="font-size:0.78rem;color:var(--text-muted)">或者從下方選擇 1 座建築並點擊中央高亮建地進行原價建造。</div>
    `;
  }

  if (sp === 'abbot_build' || sp === 'architect_build' || sp === 'expansion_majority_build') {
    const selName = app.selectedBuild ? DISTRICT_BY_ID[app.selectedBuild.districtId].zh : '尚未選擇';
    return `
      <div style="font-size:0.82rem">已選建築：<strong>${selName}</strong></div>
      <div style="font-size:0.76rem;color:var(--text-muted)">於下方點選要建造的街區，再點中央城市閃爍金框的合法位置即可完成建造。</div>
      <button type="button" class="btn-ghost btn-sm btn-block" data-game-action="skip">跳過／結束建造</button>
    `;
  }

  return `<div style="font-size:0.82rem;color:var(--text-muted)">請依照上方行動羅盤指示操作。</div>`;
}

// ============================================================
// Context Overlays (Handoff, Setup Unique, Draft 1 & 2, GameOver)
// ============================================================
function renderContextOverlay() {
  const s = app.state;
  if (!s) return closeDialog();

  // 1. Local 2P Privacy Handoff Screen
  if (s.mode === 'local' && app.handoffTarget !== null && s.phase !== 'gameover') {
    const p = s.players[app.handoffTarget];
    openDialog(`
      <div style="text-align:center;padding:12px 6px">
        <div style="margin-bottom:10px">${getPlayerCrestSVG(p.idx, 54)}</div>
        <h2 style="margin:0 0 8px;font-family:var(--font-display);color:var(--gold-bright)">請將裝置交給【${esc(p.name)}】</h2>
        <p style="color:var(--text-muted);font-size:0.9rem;margin-bottom:18px">
          為確保角色暗牌與秘密特殊街區立架不被對手看見，請確認對手已迴避後再點擊揭曉。
        </p>
        <button type="button" class="btn-gold" data-dialog-action="confirm-handoff">我已就位，揭曉我的介面</button>
      </div>
    `, false);
    return;
  }

  // 2. Game Over Modal
  if (s.phase === 'gameover' && s.winnerInfo) {
    const { breakdown, winner, tieReason } = s.winnerInfo;
    const wText = winner !== null ? `${breakdown[winner].name} 獲得勝利！` : '雙方平手！';
    openDialog(`
      <div style="text-align:center">
        <div style="font-size:2.8rem">🏆</div>
        <h2 style="margin:4px 0;font-family:var(--font-display);color:var(--gold-bright)">${esc(wText)}</h2>
        <p style="margin:0 0 12px;color:var(--text-muted);font-size:0.88rem">${esc(tieReason)}</p>
      </div>
      <table class="score-table">
        <thead>
          <tr><th>計分項目</th><th>${esc(breakdown[0].name)}</th><th>${esc(breakdown[1].name)}</th></tr>
        </thead>
        <tbody>
          <tr><td>所控街區印刷費用</td><td>${breakdown[0].districtPoints} 分（${breakdown[0].districtCount} 區）</td><td>${breakdown[1].districtPoints} 分（${breakdown[1].districtCount} 區）</td></tr>
          <tr><td>所控街區上金幣</td><td>${breakdown[0].goldOnDistricts} 分</td><td>${breakdown[1].goldOnDistricts} 分</td></tr>
          <tr><td>議會席位（每 2 席 1 分）</td><td>${breakdown[0].councilPoints} 分（${breakdown[0].councilSeats} 席）</td><td>${breakdown[1].councilPoints} 分（${breakdown[1].councilSeats} 席）</td></tr>
          <tr class="score-total-row"><td>總分</td><td>${breakdown[0].total} 分</td><td>${breakdown[1].total} 分</td></tr>
          <tr><td>平手判定：個人剩餘金幣</td><td>${breakdown[0].supplyGold} 金</td><td>${breakdown[1].supplyGold} 金</td></tr>
        </tbody>
      </table>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:14px">
        <button type="button" class="btn-gold" data-dialog-action="rematch">再戰一局</button>
        <button type="button" class="btn-ghost" data-dialog-action="close">檢視最終城市</button>
        <button type="button" class="btn-ghost" data-nav="home">返回首頁</button>
      </div>
    `, true);
    return;
  }

  // 3. Setup Unique (3 choose 2) & Draft Phase (keep 2 / discard 1) for active human player
  const isHumanTurn = s.activePlayer === app.viewerIdx || s.mode === 'local';
  if (!isHumanTurn) {
    closeDialog();
    return;
  }

  if (s.phase === 'setup_unique') {
    const p = s.players[s.activePlayer];
    openDialog(`
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
        <h2 style="margin:0;font-family:var(--font-display);color:var(--gold-bright)">🟣 開局設置：選擇 2 座秘密特殊街區</h2>
        <button type="button" class="btn-ghost btn-sm" data-nav="codex">📖 查看圖鑑</button>
      </div>
      <p style="font-size:0.86rem;color:var(--text-muted)">${esc(p.name)}，從紫袋抽出的 3 張特殊街區中選擇 <strong>2 張</strong> 放在你的秘密立架上（已選 ${app.draftSelected.length}/2）：</p>
      <div class="draft-cards-grid">
        ${p.uniqueDraftOptions.map(did => {
          const d = DISTRICT_BY_ID[did];
          const picked = app.draftSelected.includes(did);
          return `<button type="button" class="draft-card-btn ${picked ? 'is-picked' : ''}" data-draft-pick="${did}">
            ${getDistrictArtSVG(did)}
            <strong>${d.zh}（${d.cost} 金）</strong>
            <p>${d.desc}</p>
          </button>`;
        }).join('')}
      </div>
      <button type="button" class="btn-gold btn-block" data-dialog-action="submit-setup-unique" ${app.draftSelected.length !== 2 ? 'disabled' : ''}>
        確認保留這 2 座特殊街區
      </button>
    `, false);
    return;
  }

  if (s.phase === 'draft_keep2') {
    const p = s.players[s.activePlayer];
    openDialog(`
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
        <h2 style="margin:0;font-family:var(--font-display);color:var(--gold-bright)">🎭 第 ${s.round} 回合・輪抽第 1 步</h2>
        <button type="button" class="btn-ghost btn-sm" data-nav="codex">📖 查看圖鑑</button>
      </div>
      <p style="font-size:0.86rem;color:var(--text-muted)">${esc(p.name)}，請選擇 <strong>2 張角色保留</strong>，其餘 2 張將面朝下傳給對手（已選 ${app.draftSelected.length}/2）：</p>
      <div class="draft-cards-grid">
        ${p.draftHand.map(cid => {
          const c = CHAR_BY_ID[cid];
          const picked = app.draftSelected.includes(cid);
          return `<button type="button" class="draft-card-btn ${picked ? 'is-picked' : ''}" data-draft-pick="${cid}">
            ${getCharacterArtSVG(cid)}
            <strong>${cid}. ${c.zh} <small style="color:var(--text-muted)">${c.en}</small></strong>
            <p>${c.summary}</p>
          </button>`;
        }).join('')}
      </div>
      <button type="button" class="btn-gold btn-block" data-dialog-action="submit-draft-keep2" ${app.draftSelected.length !== 2 ? 'disabled' : ''}>
        確認保留 2 張並傳出其餘 2 張
      </button>
    `, false);
    return;
  }

  if (s.phase === 'draft_discard1') {
    const p = s.players[s.activePlayer];
    openDialog(`
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
        <h2 style="margin:0;font-family:var(--font-display);color:var(--gold-bright)">🎭 第 ${s.round} 回合・輪抽第 2 步</h2>
        <button type="button" class="btn-ghost btn-sm" data-nav="codex">📖 查看圖鑑</button>
      </div>
      <p style="font-size:0.86rem;color:var(--text-muted)">${esc(p.name)}，你已收到對手傳來的 2 張牌。請選擇 <strong>1 張面朝下棄置</strong>，其餘 3 張將進入本回合結算（已選 ${app.draftSelected.length}/1）：</p>
      <div class="draft-cards-grid">
        ${p.draftHand.map(cid => {
          const c = CHAR_BY_ID[cid];
          const picked = app.draftSelected.includes(cid);
          return `<button type="button" class="draft-card-btn ${picked ? 'is-picked' : ''}" data-draft-pick="${cid}">
            ${getCharacterArtSVG(cid)}
            <strong>${cid}. ${c.zh}</strong>
            <p>${c.summary}</p>
          </button>`;
        }).join('')}
      </div>
      <button type="button" class="btn-danger btn-block" data-dialog-action="submit-draft-discard1" ${app.draftSelected.length !== 1 ? 'disabled' : ''}>
        確認面朝下棄置此角色，保留其餘 3 張
      </button>
    `, false);
    return;
  }

  closeDialog();
}

function openDialog(innerHtml, closable = true) {
  dialogEl.innerHTML = `
    <div class="modal-backdrop" ${closable ? 'data-dialog-action="close"' : ''}></div>
    <div class="modal-card" role="dialog" aria-modal="true">${innerHtml}</div>
  `;
  dialogEl.classList.remove('hidden');
  dialogEl.setAttribute('aria-hidden', 'false');
}

function closeDialog() {
  dialogEl.classList.add('hidden');
  dialogEl.setAttribute('aria-hidden', 'true');
  dialogEl.innerHTML = '';
}

// ============================================================
// Auxiliary Modals: Tile Inspect, Settings, Tutorial, Online Lobby
// ============================================================
function openTileInspectModal(tile) {
  const def = DISTRICT_BY_ID[tile.id];
  const prot = isTileProtected(app.state, tile);
  const val = getTileValue(tile);
  openDialog(`
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
      <h3 style="margin:0;font-family:var(--font-display);color:var(--gold-bright)">${def.zh} <small style="color:var(--text-muted)">${def.en}</small></h3>
      <button type="button" class="btn-ghost btn-sm" data-dialog-action="close">✕ 關閉</button>
    </div>
    <div style="display:grid;grid-template-columns:130px 1fr;gap:14px;align-items:center">
      <div>${getDistrictArtSVG(tile.id)}</div>
      <div style="font-size:0.86rem;display:flex;flex-direction:column;gap:6px">
        <div><strong>控制方：</strong>${tile.owner === 0 ? '白方（太陽獅）' : '黑方（月鴉）'}</div>
        <div><strong>類別與費用：</strong>${DISTRICT_TYPES[def.type].zh} · 印刷費用 ${def.cost} 金 · 街區上金幣 ${tile.gold} 枚（總奪取價值 ${val}）</div>
        <div><strong>保護狀態：</strong>${prot ? '🛡️ 受保護（國王衛隊範圍或象牙塔，無法被盜賊／外交官／軍閥指定）' : '⚠️ 未受保護'}</div>
        <div><strong>說明：</strong>${def.desc}</div>
      </div>
    </div>
  `, true);
}

function openSettingsModal() {
  const p = app.prefs;
  openDialog(`
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
      <h2 style="margin:0;font-family:var(--font-display);color:var(--gold-bright)">⚙️ 顯示與裝置設定</h2>
      <button type="button" class="btn-ghost btn-sm" data-dialog-action="close">✕ 關閉</button>
    </div>
    <p style="font-size:0.8rem;color:var(--text-muted);margin-top:0">此處設定僅儲存在本機裝置，不會透過雲端覆蓋你其他裝置（手機／電腦）的偏好。</p>
    <div style="display:flex;flex-direction:column;gap:12px">
      <div>
        <strong style="font-size:0.86rem">主題風格</strong>
        <div style="display:flex;gap:8px;margin-top:6px">
          <button type="button" class="btn-ghost ${p.theme === 'dark' ? 'is-active' : ''}" data-set-pref="theme:dark">🪵 深色木質（古典）</button>
          <button type="button" class="btn-ghost ${p.theme === 'parchment' ? 'is-active' : ''}" data-set-pref="theme:parchment">📜 護眼羊皮紙</button>
        </div>
      </div>
      <div>
        <strong style="font-size:0.86rem">字體大小</strong>
        <div style="display:flex;gap:8px;margin-top:6px">
          <button type="button" class="btn-ghost ${p.fontSize === 'font-md' ? 'is-active' : ''}" data-set-pref="fontSize:font-md">中</button>
          <button type="button" class="btn-ghost ${p.fontSize === 'font-lg' ? 'is-active' : ''}" data-set-pref="fontSize:font-lg">大（預設）</button>
          <button type="button" class="btn-ghost ${p.fontSize === 'font-xl' ? 'is-active' : ''}" data-set-pref="fontSize:font-xl">特大</button>
        </div>
      </div>
      <div style="display:flex;gap:14px;flex-wrap:wrap">
        <button type="button" class="btn-ghost ${p.animations ? 'is-active' : ''}" data-set-pref="animations:${!p.animations}">${p.animations ? '✨ 動畫：開啟' : '✨ 動畫：已關閉'}</button>
        <button type="button" class="btn-ghost ${p.sound ? 'is-active' : ''}" data-set-pref="sound:${!p.sound}">${p.sound ? '🔊 音效：開啟' : '🔇 音效：已靜音'}</button>
      </div>
      <div style="border-top:1px solid var(--border-gold);padding-top:10px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
        <span style="font-size:0.78rem;color:var(--text-muted)">版本：v${APP_VERSION}（Schema v1）</span>
        <button type="button" class="btn-ghost btn-sm" data-dialog-action="clear-cache">🧹 清理 PWA 快取</button>
      </div>
    </div>
  `, true);
}

function openTutorialModal(step = 0) {
  const slides = [
    {
      title: '1/5 · 雙人共享 4×4 城市',
      body: '《富饒之城：對決》是專為 2 人打造的獨立遊戲。雙方共同在中央建造一座不超過 4×4（共 16 格）的城市！每塊街區都是雙面的（白方太陽獅／黑方月鴉），新建街區必須與既有街區正交相鄰。只要第 16 塊落定，遊戲立即結束計分。'
    },
    {
      title: '2/5 · 兩步角色輪抽與心機推演',
      body: '每回合將 9 張角色洗牌，各發 4 張，第 9 張面朝下移除。第 1 步：選 2 張保留、2 張傳給對手。第 2 步：收到對手傳來的 2 張後，面朝下棄置 1 張，最終各留 3 張！你傳出去的 2 張裡對手至少留 1 張——這就是刺客與盜賊推演的精髓。'
    },
    {
      title: '3/5 · 依序結算 1～9 號角色',
      body: '角色依編號 1（刺客）至 9（皇后）依序揭露啟動：國王掌議會與衛隊、住持宗教減費建城、商人賺 3 金並鋪商業分數金、建築師單回合連建 2 區、外交官與軍閥可直接把對手的街區翻面搶過來、皇后壓軸依顏色種類暴增議會席位！'
    },
    {
      title: '4/5 · 同色相鄰獎勵與國王衛隊',
      body: '建造街區時，每個正交相鄰的同色街區（不論誰控制）都會讓你從 25 金公庫放 1 枚金幣在新建街區上（終局直接算 1 分！）。移動「國王衛隊」可保護其所在格與上下左右鄰格，免疫盜賊、外交官與軍閥奪城！'
    },
    {
      title: '5/5 · 議會 9 席與擴張階段',
      body: '每回合角色結算完畢進入擴張階段：議會席位多數方（≥5 席）直接獲得 3 金並可建造 1 區；少數方則二選一「領 2 金」或「建 1 區」。終局總分＝所控街區印刷費用＋所控街區上金幣＋每 2 席議會 1 分！'
    }
  ];
  const cur = slides[step] || slides[0];
  openDialog(`
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
      <h2 style="margin:0;font-family:var(--font-display);color:var(--gold-bright)">🎓 新手快速教學</h2>
      <button type="button" class="btn-ghost btn-sm" data-dialog-action="close">✕ 關閉</button>
    </div>
    <h3 style="margin:6px 0;color:var(--text-main)">${cur.title}</h3>
    <p style="font-size:0.92rem;line-height:1.65;color:var(--text-muted)">${cur.body}</p>
    <div style="display:flex;justify-content:space-between;margin-top:16px">
      <button type="button" class="btn-ghost" data-tut-step="${step - 1}" ${step === 0 ? 'disabled' : ''}>← 上一步</button>
      ${step < slides.length - 1
        ? `<button type="button" class="btn-gold" data-tut-step="${step + 1}">下一步 →</button>`
        : `<button type="button" class="btn-gold" data-home-action="start-ai">立即開局（單人一般 AI）</button>`}
    </div>
  `, true);
}

function openOnlineLobbyModal() {
  const savedRoom = cloud.getSavedRoomId();
  openDialog(`
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
      <h2 style="margin:0;font-family:var(--font-display);color:var(--gold-bright)">🌐 線上雙人對戰大廳</h2>
      <button type="button" class="btn-ghost btn-sm" data-dialog-action="close">✕ 關閉</button>
    </div>
    ${!app.user ? `
      <p style="color:var(--text-muted)">線上雙人房間採用 Firestore 獨立私密子集合（<code>private/{uid}</code>）強制隔離雙方暗牌。請先登入 Google 帳號：</p>
      <button type="button" class="btn-gold btn-block" data-home-action="sign-in">登入 Google 帳號</button>
    ` : `
      <p style="font-size:0.86rem;color:var(--text-muted)">已登入：<strong>${esc(app.user.displayName || app.user.email)}</strong>。可建立新房間分享 6 碼房號給好友，或輸入房號加入／斷線重連。</p>
      <div style="display:flex;flex-direction:column;gap:10px;margin-top:12px">
        <button type="button" class="btn-gold btn-block" data-online-action="create">🏰 建立新線上房間（擔任白方房主）</button>
        <div style="display:grid;grid-template-columns:1fr auto;gap:8px">
          <input type="text" id="online-room-input" class="input-field" placeholder="輸入 6 碼房間代碼…" value="${esc(savedRoom)}" maxlength="8" />
          <button type="button" class="btn-gold" data-online-action="join">加入／重連</button>
        </div>
      </div>
    `}
  `, true);
}

// ============================================================
// Global Event Delegation
// ============================================================
document.addEventListener('click', async e => {
  const el = e.target.closest('button, a');
  if (!el) return;

  // Home difficulty picker
  if (el.dataset.pickDiff) {
    app.selectedDifficulty = el.dataset.pickDiff;
    sound.playClick();
    return render();
  }

  // Home actions
  if (el.dataset.homeAction) {
    const act = el.dataset.homeAction;
    if (act === 'start-ai') { closeDialog(); return startNewGame('ai', app.selectedDifficulty); }
    if (act === 'start-local') { closeDialog(); return startNewGame('local', 'pvp'); }
    if (act === 'resume' || act === 'resume-ai') return resumeSavedGame('ai');
    if (act === 'resume-local') return resumeSavedGame('local');
    if (act === 'open-codex') return codex.open('all');
    if (act === 'open-settings') return openSettingsModal();
    if (act === 'open-tutorial') return openTutorialModal(0);
    if (act === 'open-online-dev' || act === 'open-online') return openOnlineDevNoticeModal();
    if (act === 'sign-in') {
      try { await cloud.signInGoogle(); showToast('Google 登入成功'); }
      catch (err) { showToast(err?.message || '登入失敗'); }
      return;
    }
    if (act === 'sign-out') {
      await cloud.signOutGoogle();
      showToast('已登出 Google 帳號');
      return render();
    }
  }

  // Topbar / Global nav
  if (el.dataset.nav) {
    const nav = el.dataset.nav;
    if (nav === 'home') {
      clearTimeout(app.aiTimer);
      app.aiThinking = false;
      cloud.leaveRoom(false);
      app.screen = 'home';
      closeDialog();
      return render();
    }
    if (nav === 'toggle-compass') { app.compassVisible = !app.compassVisible; return render(); }
    if (nav === 'codex') return codex.open('all');
    if (nav === 'fullscreen') return toggleFullscreen();
    if (nav === 'settings') return openSettingsModal();
  }

  if (el.dataset.cityZoom) {
    const z = el.dataset.cityZoom;
    if (z === 'in') app.cityZoom = Math.min(1.3, Number((app.cityZoom + 0.15).toFixed(2)));
    else if (z === 'out') app.cityZoom = Math.max(0.75, Number((app.cityZoom - 0.15).toFixed(2)));
    else app.cityZoom = 1;
    return render();
  }
  if (el.dataset.inspectChar) {
    return openCharInspectModal(Number(el.dataset.inspectChar));
  }
  if (el.dataset.conflictChoice) {
    const c = app.syncConflict;
    app.syncConflict = null;
    closeDialog();
    if (el.dataset.conflictChoice === 'remote' && c?.remoteSave) {
      cloud.resolveConflictUseRemote(c.remoteSave);
    } else if (el.dataset.conflictChoice === 'local' && c?.localSave?.state) {
      await cloud.resolveConflictKeepLocal(c.localSave.state, c.remoteSave?.revision || 0);
      showToast('已保留本機進度並同步覆蓋雲端');
    }
    return render();
  }
  if (el.dataset.openCodex) return codex.open(el.dataset.openCodex);
  if (el.dataset.mobileTab) { app.mobileTab = el.dataset.mobileTab; return render(); }
  if (el.dataset.tutStep !== undefined) return openTutorialModal(Number(el.dataset.tutStep));

  // Settings preferences
  if (el.dataset.setPref) {
    const [k, v] = el.dataset.setPref.split(':');
    app.prefs[k] = v === 'true' ? true : (v === 'false' ? false : v);
    saveDevicePrefs(app.prefs);
    applyDevicePrefs(app.prefs);
    openSettingsModal();
    return;
  }

  // Online room actions
  if (el.dataset.onlineAction) {
    try {
      if (el.dataset.onlineAction === 'create') {
        const initS = createGame({ mode: 'online', difficulty: 'pvp', playerNames: [app.user?.displayName || '房主（白）', '等待對手…'] });
        const code = await cloud.createRoom(initS);
        app.state = initS;
        app.viewerIdx = 0;
        app.onlineRoomId = code;
        app.screen = 'game';
        closeDialog();
        showToast(`房間已建立！房號：${code}`);
        return render();
      }
      if (el.dataset.onlineAction === 'join') {
        const inp = document.getElementById('online-room-input');
        const code = inp?.value?.trim();
        if (!code) return showToast('請輸入房間代碼');
        await cloud.joinRoom(code);
        closeDialog();
        showToast(`已連線至房間 ${code.toUpperCase()}`);
        return;
      }
    } catch (err) {
      showToast(err?.message || '線上房間操作失敗');
    }
    return;
  }

  // Dialog actions
  if (el.dataset.dialogAction) {
    const act = el.dataset.dialogAction;
    if (act === 'close') return closeDialog();
    if (act === 'confirm-handoff') { app.handoffTarget = null; sound.playReveal(); return render(); }
    if (act === 'rematch') { closeDialog(); return startNewGame(app.state.mode, app.state.difficulty); }
    if (act === 'clear-cache') {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.filter(k => k.startsWith('citadels-duel-')).map(k => caches.delete(k)));
      }
      showToast('快取已清理，下次重新整理將載入最新資源');
      return;
    }
    if (act === 'submit-setup-unique') {
      return dispatchGameAction({ type: 'setup_unique', player: app.state.activePlayer, keepIds: app.draftSelected.slice() });
    }
    if (act === 'submit-draft-keep2') {
      return dispatchGameAction({ type: 'draft_keep2', player: app.state.activePlayer, keepIds: app.draftSelected.slice() });
    }
    if (act === 'submit-draft-discard1') {
      return dispatchGameAction({ type: 'draft_discard1', player: app.state.activePlayer, discardId: app.draftSelected[0] });
    }
  }

  // Draft card toggle
  if (el.dataset.draftPick) {
    const raw = el.dataset.draftPick;
    const val = app.state.phase === 'setup_unique' ? raw : Number(raw);
    const maxPick = app.state.phase === 'draft_discard1' ? 1 : 2;
    const idx = app.draftSelected.indexOf(val);
    if (idx >= 0) app.draftSelected.splice(idx, 1);
    else {
      if (maxPick === 1) app.draftSelected = [val];
      else if (app.draftSelected.length < maxPick) app.draftSelected.push(val);
    }
    sound.playClick();
    return renderContextOverlay();
  }

  // In-game controls
  if (el.dataset.action === 'show-gameover') return renderContextOverlay();
  if (el.dataset.warlordMode) { app.warlordMode = el.dataset.warlordMode; return render(); }
  if (el.dataset.armoryMove !== undefined) {
    return dispatchGameAction({ type: 'armory_move_guard', move: el.dataset.armoryMove === '1' });
  }
  if (el.dataset.charTarget) {
    const cid = Number(el.dataset.charTarget);
    const type = app.state.subPhase === 'assassin_target' ? 'assassin_target' : 'thief_target';
    return dispatchGameAction({ type, targetCharId: cid });
  }
  if (el.dataset.gameAction) {
    const ga = el.dataset.gameAction;
    if (ga === 'merchant_confirm') return dispatchGameAction({ type: 'merchant_confirm', coords: app.merchantSelected.slice() });
    return dispatchGameAction({ type: ga });
  }

  // Pick a district to build
  if (el.dataset.pickBuild) {
    const [source, idxStr, districtId] = el.dataset.pickBuild.split(':');
    const idx = Number(idxStr);
    app.selectedBuild = source === 'row'
      ? { source: 'row', stackIdx: idx, districtId }
      : { source: 'unique', standIdx: idx, districtId };
    sound.playClick();
    return render();
  }

  // Click legal build coordinate on 4x4 city
  if (el.dataset.buildCoord && app.selectedBuild) {
    const [x, y] = el.dataset.buildCoord.split(',').map(Number);
    const buildPayload = { ...app.selectedBuild, x, y };
    if (app.state.subPhase === 'unique_wishing_well') {
      return dispatchGameAction({ type: 'wishing_well_build', build: buildPayload });
    }
    return dispatchGameAction({ type: 'build', build: buildPayload });
  }

  // Click existing tile on 4x4 city
  if (el.dataset.tileCoord && app.state) {
    const [x, y] = el.dataset.tileCoord.split(',').map(Number);
    const tile = app.state.city.find(t => t.x === x && t.y === y);
    if (!tile) return;

    const isMyTurn = app.state.activePlayer === app.viewerIdx && app.state.phase !== 'gameover';
    const sp = app.state.subPhase;

    if (isMyTurn) {
      if (sp === 'king_guard') {
        return dispatchGameAction({ type: 'king_move_guard', x, y, placeGold: app.kingPlaceGold });
      }
      if (sp === 'warlord_action' && app.warlordMode === 'guard') {
        return dispatchGameAction({ type: 'warlord_move_guard', x, y });
      }
      if (sp === 'warlord_action' && app.warlordMode === 'capture' && tile.owner !== app.viewerIdx && !isTileProtected(app.state, tile)) {
        const caps = getCapturableDistricts(app.state, app.viewerIdx, 'warlord');
        if (caps.some(c => c.tile.x === x && c.tile.y === y)) {
          return dispatchGameAction({ type: 'warlord_capture', x, y });
        }
      }
      if (sp === 'diplomat_action' && tile.owner !== app.viewerIdx && !isTileProtected(app.state, tile)) {
        const caps = getCapturableDistricts(app.state, app.viewerIdx, 'diplomat');
        if (caps.some(c => c.tile.x === x && c.tile.y === y)) {
          return dispatchGameAction({ type: 'diplomat_capture', x, y });
        }
      }
      if (sp === 'thief_steal' && !isTileProtected(app.state, tile) && tile.gold > 0) {
        return dispatchGameAction({ type: 'thief_steal_tile', x, y, amount: 1 });
      }
      if (sp === 'unique_thieves_den' && !isTileProtected(app.state, tile) && tile.gold > 0) {
        return dispatchGameAction({ type: 'thieves_den_take', x, y });
      }
      if (sp === 'merchant_place') {
        const elig = getMerchantEligibleTiles(app.state, app.viewerIdx);
        if (elig.some(t => t.x === x && t.y === y)) {
          const i = app.merchantSelected.findIndex(m => m.x === x && m.y === y);
          if (i >= 0) app.merchantSelected.splice(i, 1);
          else if (app.merchantSelected.length < Math.min(2, app.state.supplyGold)) app.merchantSelected.push({ x, y });
          sound.playClick();
          return render();
        }
      }
    }

    // Default: open clean tile inspect card
    openTileInspectModal(tile);
  }
});

document.addEventListener('change', e => {
  if (e.target.id === 'chk-king-gold') {
    app.kingPlaceGold = e.target.checked;
  }
});


function formatTs(ts) {
  if (!ts) return '未知時間';
  try {
    return new Date(ts).toLocaleString('zh-TW', { hour12: false });
  } catch (_) {
    return String(ts);
  }
}

function openOnlineDevNoticeModal() {
  openDialog(`
    <div class="dialog-card">
      <div class="dialog-head">
        <h3>🚧 線上雙人對戰（開發中）</h3>
        <button type="button" class="btn-ghost btn-sm" data-dialog-action="close">關閉</button>
      </div>
      <div class="dialog-body">
        <p>《富饒之城：對決》包含角色暗選、交換、刺殺與偷竊等高度隱藏資訊互動。為確保對手絕無法透過瀏覽器工具窺視暗牌，線上雙人模式須搭配<strong>可信任的權威後端（Cloud Functions）</strong>進行規則結算。</p>
        <p style="margin-top:8px;color:var(--text-muted)">v1.0.1 已先完成公開狀態隔離（<code>sanitizePublicState</code>）與 Firestore 安全規則結構，並暫時關閉線上入口以免提供不安全的對戰。目前請暢玩完整的<strong>單人四級 AI</strong>（支援 Google 雲端跨裝置續玩）與<strong>本機雙人對戰</strong>！</p>
      </div>
      <div class="dialog-foot">
        <button type="button" class="btn-gold" data-dialog-action="close">我知道了</button>
      </div>
    </div>
  `);
}

function openSyncConflictModal(conflict) {
  if (!conflict) return;
  const loc = conflict.localSave;
  const rem = conflict.remoteSave;
  openDialog(`
    <div class="dialog-card">
      <div class="dialog-head">
        <h3>⚠️ 偵測到跨裝置存檔衝突</h3>
        <button type="button" class="btn-ghost btn-sm" data-dialog-action="close">稍後決定</button>
      </div>
      <div class="dialog-body">
        <p>其他裝置已上傳較新的雲端進度，為避免覆蓋您目前的對局，請選擇要保留哪一份存檔：</p>
        <div class="conflict-grid">
          <div class="conflict-box">
            <strong>💾 本機版本（r${loc?.revision ?? 0}）</strong>
            <div>第 ${loc?.state?.round ?? '?'} 回合 · ${loc?.state?.city?.length ?? 0}/16 格</div>
            <small>${formatTs(loc?.savedAt)}</small>
            <button type="button" class="btn-ghost btn-block" style="margin-top:8px" data-conflict-choice="local">保留本機並覆蓋雲端</button>
          </div>
          <div class="conflict-box">
            <strong>☁️ 雲端版本（r${rem?.revision ?? 0}）</strong>
            <div>第 ${rem?.state?.round ?? '?'} 回合 · ${rem?.state?.city?.length ?? 0}/16 格</div>
            <small>${formatTs(rem?.savedAt)}</small>
            <button type="button" class="btn-gold btn-block" style="margin-top:8px" data-conflict-choice="remote">採用雲端最新進度</button>
          </div>
        </div>
      </div>
    </div>
  `);
}

function openCharInspectModal(charId) {
  const c = CHAR_BY_ID[charId];
  if (!c) return;
  openDialog(`
    <div class="dialog-card" style="max-width:440px">
      <div class="dialog-head">
        <h3>${c.id}. ${c.zh}（${c.en}）</h3>
        <button type="button" class="btn-ghost btn-sm" data-dialog-action="close">關閉</button>
      </div>
      <div class="dialog-body" style="display:flex;gap:14px;align-items:flex-start">
        <div style="flex:0 0 84px">${getCharacterArtSVG(c.id)}</div>
        <div>
          <div class="pill-badge" style="margin-bottom:6px">${c.ruleTag || '角色能力'}</div>
          <p style="margin:0;line-height:1.6">${esc(c.ability || c.desc || '')}</p>
        </div>
      </div>
      <div class="dialog-foot">
        <button type="button" class="btn-ghost" data-open-codex="character">📖 開啟完整圖鑑</button>
        <button type="button" class="btn-gold" data-dialog-action="close">關閉</button>
      </div>
    </div>
  `);
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

// Initial Render
render();
