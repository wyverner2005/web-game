// Main Desktop Application Controller — Civilization: A New Dawn — Terra Incognita

import { CIV_MAP } from '../data/civilizations.js';
import { FOCUS_TYPES, FOCUS_CARD_MAP, STANDARD_FOCUS_CARDS } from '../data/focus-cards.js';
import { WORLD_WONDERS, WONDER_MAP } from '../data/wonders.js';
import {
  RESOURCES, GOVERNMENT_MAP, EVENT_DIAL_TI, EVENT_DIAL_BASE,
  VICTORY_CARD_MAP, DISTRICT_MAP, NATURAL_WONDER_MAP, CITY_STATE_MAP, TERRAINS,
} from '../data/cards-extra.js';
import { createNewGameState } from '../engine/state.js';
import {
  getSlotStrengths, getEffectiveSlot, getPlayerFocusSlot, getPlayerCities,
  getPlayerMatureCities, getPlayerCapitalHex, getLegalCultureTargets,
  getLegalCityTargets, getLegalWonderOptions, getLegalDistrictTargets, getLegalReinforceTargets,
  getLegalCaravanMoves, getLegalArmyMoves, getBaseMilitaryAttackTargets,
  isLegalControlTokenSpace, isLegalCitySpace, getEffectiveTerrainDifficulty,
  getArmiesAtHex, getCaravansAtHex, canExploreFromHex, isCityMature, hasWonder,
  resolveCultureAction, resolveScienceAction, applyTechUpgradeChoice,
  resolveIndustryCityAction, resolveIndustryWonderAction,
  resolveGrowthDistrictAction, resolveGrowthReinforceAction,
  resolveCaravanMove, resolveArmyMoveAndCombat, resolveGovernmentChoice,
  resetFocusCard, endPlayerTurn, evaluateAgendaProgress, pushLog,
  enqueuePendingPrompt, advancePendingQueue, getPostActionWonderBonuses,
  prepareBonusActionUnits, computeCombatPreview, getExplorePlacementPreview,
} from '../engine/rules.js';
import { executeAITurn, getSmartActionAdvice, getStrategicInsights } from '../engine/ai.js';
import {
  loadPrefs, savePrefs, saveAutoGame, loadAutoGame, saveManualSlot,
  listManualSlots, deleteManualSlot, recordMatchHistory,
  exportAllDataJSON, importAllDataJSON,
} from '../services/storage.js';
import { initGameCloud, getCloudBadgeText } from '../services/cloud.js';
import { audioEngine } from '../services/audio.js';
import { ASSET_PATHS, loadAssetManifest, installGlobalImageFallbacks } from '../services/assets.js';
import { WorldMapRenderer } from './map-renderer.js';
import { STRATEGIC_TERRAINS, renderLegendTerrainSvg } from './map-tokens.js';
import { renderFocusCardInspector, renderHexInspector, renderCardLightboxModal } from './inspector.js';
import { buildActionViewModel, evaluateFocusCardAvailability, buildActionGuidance, getFocusCardQuickSummary } from './action-vm.js';
import { PwaManager } from '../services/pwa.js';
import { BUILD_VERSION, BUILD_TAG } from '../version.js';
import {
  renderHomeScreen, renderSetupModal, renderContinueModal, renderSoloModal,
  renderCivilopediaModal, renderWondersGalleryModal, renderRulesModal,
  renderHistoryModal, renderSettingsModal, renderTechUpgradeModal,
  renderGovernmentModal, renderVictoryAgendasModal, renderWonderMarketModal,
  renderCivDetailModal, renderWonderBonusModal, renderGameOverOverlay,
} from './modals.js';

const ROMAN = ['', 'I', 'II', 'III', 'IV'];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export class CivApp {
  constructor(rootEl) {
    this.root = rootEl;
    this.state = null;
    this.prefs = loadPrefs();
    this.cloudPanel = null;
    this.mapRenderer = null;
    this.aiTimer = null;
    this.homeAnimId = null;

    this.ui = {
      screen: 'home', // 'home' | 'game'
      modal: null, // { type, ... }
      selectedFocusType: null,
      selectedHexKey: null,
      previewHex: null,
      multiSelected: [],
      subMode: null,
      districtType: null,
      tradeSpend: 0,
      useCS: false,
      activeUnitIndex: 0,
      unitActionTaken: false,
      activeBonus: null, // { type: 'wonder_bonus', wonderId, playerId, focusType, overrideSlotIndex, skipReset }
      pendingTurnEnd: false, // true when waiting for post-action pending prompts before endPlayerTurn()
      turnActionSnap: null, // pre-action wonder & strength snapshot for multi-unit actions
      rightTab: 'inspect', // 'inspect' | 'log'
      panelView: 'action', // 'action' | 'advisor' | 'hex' (reading view separated from active executing action)
      leftCollapsed: false,
      rightCollapsed: false,
      sheetSnapState: 'collapsed', // 'collapsed' | 'half' | 'expanded'
      mobileLeftOpen: false,
      compassOpen: false,
      mobileMinimapOpen: false,
      homeSecondaryOpen: false,
      cloudStatusText: '☁ 雲端同步',
      showAdvisor: this.prefs.showAdvisor !== false,
      mapFullscreen: false,
      browserFullscreen: false,
      exploreDraft: null, // { unitKind, unitIndex, hexKey, placements, placementIndex }
      pwaInstall: { standalone: false, canInstallPrompt: false, showIosGuide: false, isIosSafari: false, online: true },
      pwaUpdate: { ready: false },
      mapMode: 'terrain', // 'terrain' (hybrid terrain + territory default) | 'territory' | 'action'
      lastNonActionMapMode: 'terrain',
      toast: null,
      setupDraft: {
        ruleset: 'terra-incognita',
        peaceful: false,
        epicVariant: false,
        aiCount: 2,
        difficulty: 'normal',
        playerCiv: 'china',
        handicap: false,
      },
    };

    installGlobalImageFallbacks();
    loadAssetManifest();
    this.pwa = new PwaManager({
      onInstallChange: (st) => {
        this.ui.pwaInstall = st;
        if (this.ui.screen === 'home') this.render();
        else if (this.ui.modal?.type === 'settings') this.renderModalOnly();
      },
      onUpdateReady: (info) => {
        this.ui.pwaUpdate = info;
        this.updatePwaUpdateBanner();
        if (this.ui.modal?.type === 'settings') this.renderModalOnly();
      },
      onOnlineChange: (online) => {
        this.ui.pwaInstall = this.pwa.getInstallState();
        this.showToast(online ? '已恢復網路連線，將依雲端版本安全同步存檔。' : '目前離線中：進度將先安全保存於本機裝置。', online ? 'success' : 'warn');
        if (online && this.cloudPanel?.refresh) this.cloudPanel.refresh();
      },
      onFullscreenChange: (isFs) => {
        this.ui.browserFullscreen = isFs;
        this.syncFullscreenButtons();
        requestAnimationFrame(() => {
          this.syncBottomDockMetrics();
          this.mapRenderer?.preserveCenterOnResize?.();
        });
      },
    });
    this.ui.pwaInstall = this.pwa.getInstallState();
    this.pwa.registerServiceWorker();

    this.applyPrefs();
    this.bindGlobalEvents();
    this.render();
    this.initCloud();
  }

  applyPrefs() {
    const root = document.documentElement;
    root.style.setProperty('--base-font-size', `${this.prefs.fontSize || 17}px`);
    root.style.setProperty('--sidebar-width', `${this.prefs.sidebarWidth || 304}px`);
    root.dataset.cardSize = this.prefs.cardSize || 'standard';
    root.classList.toggle('high-contrast-ui', !!this.prefs.highContrast);
    root.classList.toggle('no-ui-fx', this.prefs.enableEffects === false || this.prefs.animSpeed === 0);
    this.ui.showAdvisor = this.prefs.showAdvisor !== false;
    audioEngine.setPrefs(this.prefs);
    if (this.mapRenderer) {
      this.mapRenderer.setDisplayPrefs({
        showCoords: !!this.prefs.showCoords,
        animSpeed: this.prefs.animSpeed ?? 1,
        enableEffects: this.prefs.enableEffects !== false,
        territoryOpacity: this.prefs.territoryOpacity ?? 0.30,
        highContrast: !!this.prefs.highContrast,
        markerScale: this.prefs.markerScale ?? 1.0,
      });
    }
  }

  async initCloud() {
    this.cloudPanel = await initGameCloud({
      isHome: () => this.ui.screen === 'home',
      onBlocked: () => this.clearAITimer(),
      onStatusChange: (text) => {
        this.ui.cloudStatusText = text || '☁ 雲端同步';
        const pill = document.getElementById('mobile-cloud-pill');
        if (pill) pill.textContent = this.ui.cloudStatusText;
      },
      onAccountOrAdopt: (type) => this.handleCloudAccountOrAdopt(type),
    });
    this.ui.cloudStatusText = getCloudBadgeText();
  }

  handleCloudAccountOrAdopt(type) {
    this.clearAITimer();
    if (type === 'account') {
      this.state = null;
      this.ui.screen = 'home';
      this.ui.modal = null;
      this.ui.activeBonus = null;
      this.ui.turnActionSnap = null;
      this.ui.pendingTurnEnd = false;
      this.resetTurnUI();
    } else if (type === 'adopt' && this.ui.screen === 'game') {
      const loaded = loadAutoGame();
      if (loaded) {
        const hadPartial = !!(this.ui.unitActionTaken || this.ui.activeBonus);
        this.state = loaded;
        this.ui.modal = null;
        this.restoreTransientStateFromMatch();
        this.render();
        if (hadPartial) {
          this.showToast('已套用雲端進度，原進行中的部分行動已重設。', 'info');
        }
        this.scheduleAIIfNeeded();
        return;
      }
    }
    this.render();
  }

  clearAITimer() {
    if (this.aiTimer) { clearTimeout(this.aiTimer); this.aiTimer = null; }
  }

  showToast(msg, kind = 'info') {
    this.ui.toast = { msg, kind, id: Date.now() };
    const el = document.getElementById('civ-toast');
    if (el) {
      el.className = `civ-toast show ${kind}`;
      el.textContent = msg;
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => { el.classList.remove('show'); }, 3400);
    }
  }

  bindGlobalEvents() {
    this.root.addEventListener('click', (e) => {
      // Unlock Web Audio on first user interaction
      if (!audioEngine.bgmPlaying && !this.prefs.bgmMuted) {
        audioEngine.startBGM();
      }
      if (e.target?.dataset?.backdrop === 'close') {
        this.ui.modal = null;
        this.renderModalOnly();
        return;
      }
      const now = Date.now();
      if (this._longPressEndAt && (now - this._longPressEndAt) < 220 && e.target.closest('.focus-slot-card')) {
        this._longPressEndAt = 0;
        return;
      }
      if (this._sheetDragEndAt && (now - this._sheetDragEndAt) < 160 && e.target.closest('.sheet-handle, .hud-right .hr-tabs')) {
        this._sheetDragEndAt = 0;
        return;
      }
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      this.handleAction(btn.dataset.action, btn.dataset, btn);
    });

    // Touch swipe for GWENT Lightbox + 3-Stage Bottom Sheet smooth drag + Focus Card long-press
    let touchSwipe = null;
    let sheetDrag = null;
    let focusLongPressTimer = null;
    this._longPressEndAt = 0;
    this._sheetDragEndAt = 0;

    const abortSheetDrag = () => {
      if (!sheetDrag) return;
      sheetDrag.el.classList.remove('sheet-dragging');
      sheetDrag.el.style.height = '';
      sheetDrag = null;
    };

    this.root.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const cardBtn = e.target.closest('.focus-slot-card');
      if (cardBtn && this.state) {
        clearTimeout(focusLongPressTimer);
        const fType = cardBtn.dataset.focusType;
        focusLongPressTimer = setTimeout(() => {
          focusLongPressTimer = null;
          const human = this.getHumanPlayer();
          const sl = human?.focusRow.find(s => s.type === fType);
          if (sl) {
            this._longPressEndAt = Date.now();
            audioEngine.playSFX('click');
            this.ui.modal = { type: 'lightbox', cardId: sl.cardId, navList: human.focusRow.map(s => s.cardId) };
            this.renderModalOnly();
          }
        }, 460);
      }
    });

    this.root.addEventListener('pointermove', (e) => {
      if (focusLongPressTimer && (Math.abs(e.movementX) > 4 || Math.abs(e.movementY) > 4)) {
        clearTimeout(focusLongPressTimer);
        focusLongPressTimer = null;
      }
    });
    const clearFocusLongPress = () => {
      if (focusLongPressTimer) { clearTimeout(focusLongPressTimer); focusLongPressTimer = null; }
    };
    this.root.addEventListener('pointerup', clearFocusLongPress);
    this.root.addEventListener('pointercancel', clearFocusLongPress);

    this.root.addEventListener('touchstart', (e) => {
      if (!audioEngine.bgmPlaying && !this.prefs.bgmMuted) {
        audioEngine.startBGM();
      }
      if (e.touches.length !== 1) {
        touchSwipe = null;
        abortSheetDrag();
        return;
      }
      const t = e.touches[0];
      const lb = e.target.closest('[data-lightbox-swipe="1"]');
      const handle = e.target.closest('.sheet-handle, .hud-right .hr-tabs');
      const rightEl = document.getElementById('hud-right');
      const isPortraitSheet = this.isMobilePortraitSheet();

      if (lb) {
        touchSwipe = { kind: 'lightbox', x: t.clientX, y: t.clientY, el: lb };
        abortSheetDrag();
      } else if (handle && rightEl && isPortraitSheet && !e.target.closest('button[data-action="sheet-snap"], button[data-action="right-tab"]')) {
        const snaps = this.getSheetSnapHeights();
        const rect = rightEl.getBoundingClientRect();
        sheetDrag = {
          el: rightEl,
          startY: t.clientY,
          lastY: t.clientY,
          startTime: Date.now(),
          startH: rect.height,
          curH: rect.height,
          moved: false,
          snaps,
        };
        touchSwipe = null;
      } else {
        touchSwipe = null;
        abortSheetDrag();
      }
    }, { passive: true });

    this.root.addEventListener('touchmove', (e) => {
      if (!sheetDrag) return;
      if (e.touches.length !== 1) {
        abortSheetDrag();
        return;
      }
      const t = e.touches[0];
      const dy = t.clientY - sheetDrag.startY;
      if (!sheetDrag.moved && Math.abs(dy) > 8) {
        sheetDrag.moved = true;
        sheetDrag.el.classList.add('sheet-dragging');
      }
      if (sheetDrag.moved) {
        e.preventDefault();
        const { collapsed, expanded } = sheetDrag.snaps;
        const nextH = Math.max(collapsed, Math.min(expanded + 24, sheetDrag.startH - dy));
        sheetDrag.curH = nextH;
        sheetDrag.lastY = t.clientY;
        sheetDrag.el.style.height = `${Math.round(nextH)}px`;
      }
    }, { passive: false });

    this.root.addEventListener('touchcancel', () => {
      touchSwipe = null;
      abortSheetDrag();
    }, { passive: true });

    this.root.addEventListener('touchend', (e) => {
      if (sheetDrag) {
        const d = sheetDrag;
        sheetDrag = null;
        d.el.classList.remove('sheet-dragging');
        d.el.style.height = '';
        if (d.moved) {
          this._sheetDragEndAt = Date.now();
          const dy = d.lastY - d.startY;
          const dt = Math.max(1, Date.now() - d.startTime);
          const velocity = dy / dt; // positive = dragging down
          const { collapsed, half, expanded } = d.snaps;
          let target = 'half';
          if (velocity > 0.38) {
            target = this.ui.sheetSnapState === 'expanded' ? 'half' : 'collapsed';
          } else if (velocity < -0.38) {
            target = this.ui.sheetSnapState === 'collapsed' ? 'half' : 'expanded';
          } else {
            const distC = Math.abs(d.curH - collapsed);
            const distH = Math.abs(d.curH - half);
            const distE = Math.abs(d.curH - expanded);
            if (distC <= distH && distC <= distE) target = 'collapsed';
            else if (distE <= distH) target = 'expanded';
            else target = 'half';
          }
          this.setSheetSnap(target);
        }
        return;
      }
      if (!touchSwipe || e.changedTouches.length !== 1) { touchSwipe = null; return; }
      const t = e.changedTouches[0];
      const dx = t.clientX - touchSwipe.x;
      const dy = t.clientY - touchSwipe.y;
      if (touchSwipe.kind === 'lightbox' && this.ui.modal?.type === 'lightbox') {
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          const nav = this.ui.modal.navList || [];
          const idx = nav.indexOf(this.ui.modal.cardId);
          if (dx < 0 && idx >= 0 && idx < nav.length - 1) {
            audioEngine.playSFX('click');
            this.ui.modal.cardId = nav[idx + 1];
            this.renderModalOnly();
          } else if (dx > 0 && idx > 0) {
            audioEngine.playSFX('click');
            this.ui.modal.cardId = nav[idx - 1];
            this.renderModalOnly();
          }
        }
      }
      touchSwipe = null;
    }, { passive: true });

    // Preserve camera & active action state smoothly across orientation changes and viewport resizes
    let resizeRaf = null;
    const onViewportChange = () => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = null;
        if (this.ui.screen === 'game') {
          this.syncMobileDrawers();
          this.mapRenderer?.preserveCenterOnResize?.();
        }
      });
    };
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('orientationchange', () => setTimeout(onViewportChange, 120));

    this.root.addEventListener('input', (e) => {
      const inp = e.target.closest('[data-setting]');
      if (!inp) return;
      const key = inp.dataset.setting;
      this.prefs[key] = Number(inp.value);
      savePrefs(this.prefs);
      this.applyPrefs();
      const lbl = inp.closest('.setting-row')?.querySelector('label');
      if (lbl && key.includes('Volume')) {
        lbl.textContent = `${key === 'bgmVolume' ? '交響背景音樂音量' : '互動與戰鬥音效音量'}（${Math.round(this.prefs[key] * 100)}%）`;
      } else if (lbl && key === 'territoryOpacity') {
        const pct = Math.round(this.prefs[key] * 100);
        lbl.textContent = `領土填色透明度（目前 ${pct}% · 建議 25–35%）`;
        const pill = inp.closest('.setting-row')?.querySelector('.setting-val-pill');
        if (pill) pill.textContent = `${pct}%`;
      } else if (lbl && key === 'markerScale') {
        const pct = Math.round(this.prefs[key] * 100);
        lbl.textContent = `重要標記與首都大小（目前 ${pct}%）`;
        const pill = inp.closest('.setting-row')?.querySelector('.setting-val-pill');
        if (pill) pill.textContent = `${pct}%`;
      }
    });

    this.root.addEventListener('change', (e) => {
      const el = e.target;
      if (el.dataset.action === 'setup-toggle-handicap') {
        this.ui.setupDraft.handicap = el.checked;
      } else if (el.dataset.action === 'toggle-cs-token') {
        this.ui.useCS = el.checked;
        this.updateGamePanels();
      } else if (el.dataset.action === 'import-json' && el.files?.[0]) {
        const reader = new FileReader();
        reader.onload = () => {
          try {
            importAllDataJSON(reader.result);
            this.prefs = loadPrefs();
            this.applyPrefs();
            this.showToast('成功匯入備份存檔與戰績！', 'success');
            this.render();
          } catch (err) {
            this.showToast(`匯入失敗：${err.message}`, 'error');
          }
        };
        reader.readAsText(el.files[0]);
      }
    });

    this.root.addEventListener('dblclick', (e) => {
      const cardBtn = e.target.closest('.focus-slot-card');
      if (cardBtn && this.state) {
        const human = this.getHumanPlayer();
        const sl = human?.focusRow.find(s => s.type === cardBtn.dataset.focusType);
        if (sl) {
          this.ui.modal = { type: 'lightbox', cardId: sl.cardId, navList: human.focusRow.map(s => s.cardId) };
          this.renderModalOnly();
        }
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (this.ui.modal) {
          this.ui.modal = null;
          this.renderModalOnly();
          return;
        }
        if (this.ui.exploreDraft) {
          this.ui.exploreDraft = null;
          this.updateGamePanels();
          return;
        }
        if (this.ui.mapFullscreen) {
          this.toggleMapFullscreen(false);
          return;
        }
      }
      if (this.ui.screen === 'game' && !this.ui.modal && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
        if (e.key === 'h' || e.key === 'H' || e.key === 'Home') {
          e.preventDefault();
          const cap = getPlayerCapitalHex(this.state, this.getHumanPlayer().id);
          if (cap) this.mapRenderer?.focusOnHex(cap.key, 1.12 * (this.prefs.mapZoomPreset || 1.0));
          return;
        }
        if (e.shiftKey && (e.key === 'F' || e.key === 'f')) {
          e.preventDefault();
          this.toggleBrowserFullscreen();
          return;
        }
        if (!e.shiftKey && !e.ctrlKey && !e.metaKey && (e.key === 'f' || e.key === '0')) {
          e.preventDefault();
          this.mapRenderer?.fitAll();
          return;
        }
      }
      if (this.ui.modal?.type === 'lightbox') {
        const nav = this.ui.modal.navList || [];
        const idx = nav.indexOf(this.ui.modal.cardId);
        if (e.key === 'ArrowLeft' && idx > 0) {
          this.ui.modal.cardId = nav[idx - 1];
          this.renderModalOnly();
        } else if (e.key === 'ArrowRight' && idx >= 0 && idx < nav.length - 1) {
          this.ui.modal.cardId = nav[idx + 1];
          this.renderModalOnly();
        }
        return;
      }
      if (this.ui.screen === 'game' && !this.ui.modal && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        if (e.key === '1') this.setMapMode('terrain');
        else if (e.key === '2') this.setMapMode('territory');
        else if (e.key === '3') this.setMapMode('action');
      }
    });
  }

  handleAction(action, ds) {
    audioEngine.playSFX('click');
    switch (action) {
      // === NAVIGATION & MODALS ===
      case 'close-modal':
        this.ui.modal = null;
        this.renderModalOnly();
        return;
      case 'open-setup':
        this.ui.modal = { type: 'setup' };
        this.renderModalOnly();
        return;
      case 'open-continue':
        this.ui.modal = { type: 'continue' };
        this.renderModalOnly();
        return;
      case 'open-solo':
        this.ui.modal = { type: 'solo' };
        this.renderModalOnly();
        return;
      case 'open-civilopedia':
        this.ui.modal = { type: 'civilopedia', tab: 'civs' };
        this.renderModalOnly();
        return;
      case 'pedia-tab':
        this.ui.modal = { type: 'civilopedia', tab: ds.tab };
        this.renderModalOnly();
        return;
      case 'open-wonders':
        this.ui.modal = { type: 'wonders', era: 'all', wtype: 'all' };
        this.renderModalOnly();
        return;
      case 'wonder-filter':
        this.ui.modal = { type: 'wonders', era: ds.era, wtype: ds.type };
        this.renderModalOnly();
        return;
      case 'open-rules':
        this.ui.modal = { type: 'rules' };
        this.renderModalOnly();
        return;
      case 'open-history':
        this.ui.modal = { type: 'history' };
        this.renderModalOnly();
        return;
      case 'open-settings':
        this.ui.modal = { type: 'settings' };
        this.renderModalOnly();
        this.cloudPanel?.refresh();
        return;
      case 'open-victory-agendas':
        this.ui.modal = { type: 'victory-agendas' };
        this.renderModalOnly();
        return;
      case 'open-wonder-market':
        this.ui.modal = { type: 'wonder-market' };
        this.renderModalOnly();
        return;
      case 'inspect-civ':
        this.ui.modal = { type: 'civ-detail', playerId: Number(ds.playerId) };
        this.renderModalOnly();
        return;
      case 'open-lightbox': {
        const human = this.getHumanPlayer();
        let navList = human ? human.focusRow.map(s => s.cardId) : [];
        if (ds.navScope === 'standard-focus') {
          navList = STANDARD_FOCUS_CARDS.map(c => c.id);
        } else if (ds.navScope === 'wonders') {
          navList = WORLD_WONDERS.map(w => w.id);
        } else if (ds.navScope === 'wonder-market' && this.state) {
          navList = ['cultural', 'economic', 'scientific', 'military']
            .map(t => this.state.wonderMarket[t]?.wonderId)
            .filter(Boolean);
        }
        this.ui.modal = { type: 'lightbox', cardId: ds.cardId, navList };
        this.renderModalOnly();
        return;
      }
      case 'lightbox-nav':
        if (ds.cardId) {
          this.ui.modal.cardId = ds.cardId;
          this.renderModalOnly();
        }
        return;
      case 'return-home':
        this.clearAITimer();
        if (this.state && this.state.phase !== 'game_over') {
          if (this.ui.unitActionTaken || this.ui.activeBonus) {
            this.showToast('目前處於半結算／奇觀追加狀態，為保護進度安全，本次返回未覆寫自動存檔。', 'warn');
          } else {
            saveAutoGame(this.state);
          }
        }
        this.ui.screen = 'home';
        this.ui.modal = null;
        this.ui.activeBonus = null;
        this.ui.pendingTurnEnd = false;
        this.ui.turnActionSnap = null;
        this.ui.panelView = 'action';
        this.render();
        this.cloudPanel?.refresh();
        return;

      // === SETUP & LAUNCH ===
      case 'setup-set': {
        const d = this.ui.setupDraft;
        if (ds.key === 'mode') {
          if (ds.val === 'ti') { d.ruleset = 'terra-incognita'; d.peaceful = false; d.epicVariant = false; }
          else if (ds.val === 'ti-epic') { d.ruleset = 'terra-incognita'; d.peaceful = false; d.epicVariant = true; }
          else if (ds.val === 'ti-peace') { d.ruleset = 'terra-incognita'; d.peaceful = true; d.epicVariant = false; }
          else { d.ruleset = 'base'; d.peaceful = false; d.epicVariant = false; d.aiCount = Math.min(3, d.aiCount); if (CIV_MAP[d.playerCiv]?.set !== 'base') d.playerCiv = 'rome'; }
        } else if (ds.key === 'aiCount') d.aiCount = Number(ds.val);
        else d[ds.key] = ds.val;
        this.renderModalOnly();
        return;
      }
      case 'launch-new-game':
        this.startMatch(createNewGameState(this.ui.setupDraft));
        return;
      case 'launch-solo': {
        const presets = {
          solo_ap_standard: { ruleset: 'terra-incognita', aiCount: 1, difficulty: 'normal', apMode: true },
          solo_ap_emperor: { ruleset: 'terra-incognita', aiCount: 2, difficulty: 'hard', apMode: true, fixedOpponents: ['china', 'zulu'] },
          solo_world_wonder_race: { ruleset: 'terra-incognita', peaceful: true, aiCount: 3, difficulty: 'normal', fixedOpponents: ['egypt', 'france', 'nubia'] },
          solo_five_empires: { ruleset: 'terra-incognita', aiCount: 4, difficulty: 'hard' },
        };
        this.startMatch(createNewGameState(presets[ds.soloId] || {}));
        return;
      }
      case 'load-autosave': {
        const loaded = loadAutoGame();
        if (!loaded) { this.showToast('讀取自動存檔失敗。', 'error'); return; }
        this.startMatch(loaded, false);
        return;
      }
      case 'load-manual-slot': {
        const slot = listManualSlots().find(s => s.id === ds.slotId);
        if (!slot) return;
        this.startMatch(JSON.parse(slot.raw), false);
        return;
      }
      case 'delete-manual-slot':
        deleteManualSlot(ds.slotId);
        this.renderModalOnly();
        return;
      case 'manual-save':
        if (this.state) {
          if (this.ui.unitActionTaken || this.ui.activeBonus) {
            this.showToast('目前尚有已結算部分單位或奇觀追加行動未完成，請先完成或略過後再手動存檔，避免讀檔狀態不一致。', 'warn');
            return;
          }
          saveAutoGame(this.state);
          const entry = saveManualSlot(this.state);
          this.showToast(`已保存進度：${entry.label}`, 'success');
        }
        return;

      // === SETTINGS ===
      case 'toggle-pref':
        this.prefs[ds.key] = !this.prefs[ds.key];
        savePrefs(this.prefs);
        this.applyPrefs();
        if (ds.key === 'bgmMuted') {
          if (this.prefs.bgmMuted) audioEngine.stopBGM(); else audioEngine.startBGM();
        }
        if (this.ui.modal?.type === 'settings') this.renderModalOnly();
        else this.updateTopBar();
        return;
      case 'set-pref':
        this.prefs[ds.key] = Number(ds.val);
        savePrefs(this.prefs);
        this.applyPrefs();
        this.renderModalOnly();
        return;
      case 'set-pref-str':
        this.prefs[ds.key] = ds.val;
        savePrefs(this.prefs);
        this.applyPrefs();
        if (ds.key === 'focusBarMode' && this.ui.screen === 'game') {
          this.updateFocusDock();
        }
        this.renderModalOnly();
        return;
      case 'toggle-focus-bar-mode':
        this.prefs.focusBarMode = (this.prefs.focusBarMode || 'compact') === 'compact' ? 'wide' : 'compact';
        savePrefs(this.prefs);
        this.updateFocusDock();
        this.showToast(this.prefs.focusBarMode === 'compact' ? '已切換為六卡同時總覽模式' : '已切換為橫向大卡片滑動模式', 'info');
        return;
      case 'toggle-home-secondary':
        this.ui.homeSecondaryOpen = !this.ui.homeSecondaryOpen;
        this.render();
        return;
      case 'open-cloud-panel':
        if (this.cloudPanel?.show) {
          this.cloudPanel.show();
        } else {
          this.showToast('目前為本機獨立模式，已啟用本機自動與手動存檔。', 'info');
        }
        return;
      case 'test-sfx':
        audioEngine.playSFX('wonder');
        return;
      case 'export-json': {
        const blob = new Blob([exportAllDataJSON()], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `civ-new-dawn-backup-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        this.showToast('已下載存檔與戰績 JSON 備份！', 'success');
        return;
      }

      // === MAP & HUD CONTROLS ===
      case 'map-zoom-in': this.mapRenderer?.zoomBy(1.22); return;
      case 'map-zoom-out': this.mapRenderer?.zoomBy(0.82); return;
      case 'map-fit': this.mapRenderer?.fitAll(); return;
      case 'map-center-cap': {
        const cap = getPlayerCapitalHex(this.state, this.getHumanPlayer().id);
        if (cap) this.mapRenderer?.focusOnHex(cap.key, 1.15);
        return;
      }
      case 'toggle-coords':
        this.prefs.showCoords = !this.prefs.showCoords;
        savePrefs(this.prefs);
        if (this.mapRenderer) { this.mapRenderer.showCoords = this.prefs.showCoords; this.mapRenderer.render(this.state); }
        return;
      case 'toggle-minimap':
        if (window.innerWidth <= 640) {
          this.ui.mobileMinimapOpen = !this.ui.mobileMinimapOpen;
          const mm = document.querySelector('.minimap-box');
          mm?.classList.toggle('mobile-minimap-open', this.ui.mobileMinimapOpen);
          mm?.classList.remove('hidden');
          if (this.ui.mobileMinimapOpen) {
            setTimeout(() => this.mapRenderer?.renderMinimap(), 30);
          }
        } else {
          this.prefs.showMinimap = !this.prefs.showMinimap;
          savePrefs(this.prefs);
          document.querySelector('.minimap-box')?.classList.toggle('hidden', !this.prefs.showMinimap);
        }
        return;
      case 'toggle-left':
        if (this.isMobileViewport()) {
          this.setMobileLeft(!this.ui.mobileLeftOpen);
        } else {
          this.ui.leftCollapsed = !this.ui.leftCollapsed;
          document.querySelector('.hud-left')?.classList.toggle('collapsed', this.ui.leftCollapsed);
          setTimeout(() => this.mapRenderer?.applyCamera(), 220);
        }
        return;
      case 'toggle-right':
        if (this.isMobileViewport()) {
          this.setSheetSnap(this.ui.sheetSnapState === 'collapsed' ? 'half' : 'collapsed');
        } else {
          this.ui.rightCollapsed = !this.ui.rightCollapsed;
          document.querySelector('.hud-right')?.classList.toggle('collapsed', this.ui.rightCollapsed);
          setTimeout(() => this.mapRenderer?.applyCamera(), 220);
        }
        return;
      case 'toggle-mobile-sheet': {
        const next = this.ui.sheetSnapState === 'collapsed' ? 'half'
          : this.ui.sheetSnapState === 'half' ? 'expanded' : 'collapsed';
        this.setSheetSnap(next);
        return;
      }
      case 'sheet-snap':
        this.setSheetSnap(ds.snap || 'collapsed');
        return;
      case 'enter-map-target':
        if (this.isMobileViewport()) {
          this.setSheetSnap('collapsed');
        }
        this.setMapMode('action', { remember: false });
        return;
      case 'cancel-action':
        if (this.ui.unitActionTaken) {
          this.showToast('本回合已有單位執行移動／交戰，無法撤銷已結算的規則結果；請點擊「完成並重置」。', 'warn');
          return;
        }
        if (this.ui.activeBonus) {
          this.handleAction('cancel-wonder-bonus', {});
          return;
        }
        this.resetTurnUI();
        this.updateGamePanels();
        return;
      case 'toggle-compass':
        this.setCompassOpen(!this.ui.compassOpen);
        return;
      case 'compass-action':
        this.setCompassOpen(false);
        if (ds.target === 'civs') {
          this.setMobileLeft(true);
        } else if (ds.target === 'tech') {
          this.ui.modal = { type: 'civilopedia', tab: 'focus' };
          this.renderModalOnly();
        } else if (ds.target === 'wonders') {
          this.ui.modal = { type: 'wonder-market' };
          this.renderModalOnly();
        } else if (ds.target === 'diplomacy') {
          this.ui.modal = { type: 'civilopedia', tab: 'diplomacy' };
          this.renderModalOnly();
        } else if (ds.target === 'victory') {
          this.ui.modal = { type: 'victory-agendas' };
          this.renderModalOnly();
        } else if (ds.target === 'log') {
          this.ui.rightTab = 'log';
          this.setSheetSnap('expanded');
          this.updateGamePanels();
        } else if (ds.target === 'advisor') {
          this.ui.showAdvisor = true;
          this.ui.panelView = 'advisor';
          this.ui.rightTab = 'inspect';
          this.setSheetSnap('half');
          this.updateGamePanels();
        } else if (ds.target === 'rules') {
          this.ui.modal = { type: 'rules' };
          this.renderModalOnly();
        } else if (ds.target === 'settings') {
          this.ui.modal = { type: 'settings' };
          this.renderModalOnly();
          this.cloudPanel?.refresh();
        } else if (ds.target === 'save') {
          this.handleAction('manual-save', {});
        } else if (ds.target === 'home') {
          this.handleAction('return-home', {});
        }
        return;
      case 'close-mobile-drawers':
        this.ui.mobileLeftOpen = false;
        this.ui.compassOpen = false;
        if (this.ui.sheetSnapState === 'expanded') {
          this.ui.sheetSnapState = 'collapsed';
        }
        this.syncMobileDrawers();
        return;
      case 'toggle-advisor':
        if (this.ui.selectedFocusType) {
          this.ui.panelView = this.ui.panelView === 'advisor' ? 'action' : 'advisor';
          this.ui.showAdvisor = true;
        } else {
          this.ui.showAdvisor = !this.ui.showAdvisor;
          this.ui.panelView = this.ui.showAdvisor ? 'advisor' : 'action';
        }
        this.ui.rightTab = 'inspect';
        if (this.isMobileViewport()) {
          this.setSheetSnap('half');
        } else if (this.ui.rightCollapsed) {
          this.ui.rightCollapsed = false;
          document.querySelector('.hud-right')?.classList.remove('collapsed');
        }
        this.updateGamePanels();
        return;
      case 'resume-active-action':
        this.ui.panelView = 'action';
        this.ui.rightTab = 'inspect';
        if (this.isMobileViewport() && this.ui.sheetSnapState === 'collapsed') {
          this.setSheetSnap('half');
        }
        this.updateGamePanels();
        return;
      case 'set-map-mode':
        this.setMapMode(ds.mode);
        return;
      case 'toggle-fullscreen':
        this.toggleMapFullscreen();
        return;
      case 'toggle-browser-fullscreen':
        this.toggleBrowserFullscreen();
        return;
      case 'pwa-install':
        this.pwa?.promptInstall().then((res) => {
          if (res?.outcome === 'accepted') this.showToast('已安裝為獨立 PWA 應用程式！', 'success');
        });
        return;
      case 'dismiss-ios-pwa':
        this.pwa?.dismissIosHint();
        return;
      case 'pwa-check-update':
        this.pwa?.checkForUpdates().then((has) => {
          this.showToast(has ? '發現新版本！請點選安全更新按鈕。' : `目前已是最新版本 V${BUILD_VERSION}`, 'info');
        });
        return;
      case 'pwa-apply-update':
        this.pwa?.applyUpdateAfterSave(() => {
          if (this.state) saveAutoGame(this.state);
        });
        return;
      case 'rotate-explore': {
        const d = this.ui.exploreDraft;
        if (!d || !d.placements?.length) return;
        const delta = Number(ds.delta || 1);
        d.placementIndex = (d.placementIndex + delta + d.placements.length) % d.placements.length;
        audioEngine.playSFX('click');
        this.updateGamePanels();
        return;
      }
      case 'cancel-explore-place':
        this.ui.exploreDraft = null;
        this.updateGamePanels();
        return;
      case 'confirm-explore-place': {
        const d = this.ui.exploreDraft;
        if (!d) return;
        this.ui.exploreDraft = null;
        const p = this.getHumanPlayer();
        if (d.unitKind === 'caravan') {
          const bo = this.getBonusOpts('economy');
          if (!bo.isBonus && !this.ui.turnActionSnap) {
            this.ui.turnActionSnap = this.snapshotPreActionWonders(p, 'economy');
          }
          const res = resolveCaravanMove(this.state, p.id, d.unitIndex, {
            targetHexKey: d.hexKey,
            explore: true,
            explorePlacementIndex: d.placementIndex,
          });
          if (!res.ok) { audioEngine.playSFX('error'); this.showToast(res.reason, 'error'); this.renderGameView(); return; }
          audioEngine.playSFX('explore');
          this.mapRenderer?.triggerEffect('explore', res.placedKeys || [d.hexKey]);
          this.ui.unitActionTaken = true;
          this.ui.previewHex = null;
          const nextIdx = p.caravans.findIndex(c => !c.movedThisTurn);
          if (nextIdx !== -1) {
            this.ui.activeUnitIndex = nextIdx;
            this.renderGameView();
          } else {
            if (!bo.skipReset) resetFocusCard(this.state, p.id, 'economy');
            this.completeResolvedAction('economy', this.ui.turnActionSnap);
          }
        } else {
          const bo = this.getBonusOpts('military');
          if (!bo.isBonus && !this.ui.turnActionSnap) {
            this.ui.turnActionSnap = this.snapshotPreActionWonders(p, 'military');
          }
          const res = resolveArmyMoveAndCombat(this.state, p.id, d.unitIndex, {
            targetHexKey: d.hexKey,
            explore: true,
            explorePlacementIndex: d.placementIndex,
            overrideSlotIndex: bo.overrideSlotIndex,
          });
          if (!res.ok) { audioEngine.playSFX('error'); this.showToast(res.reason, 'error'); this.renderGameView(); return; }
          audioEngine.playSFX('explore');
          this.mapRenderer?.triggerEffect('explore', res.placedKeys || [d.hexKey]);
          this.ui.unitActionTaken = true;
          this.ui.previewHex = null;
          const nextArmy = p.armies.findIndex(a => !a.movedThisTurn);
          if (nextArmy !== -1) {
            this.ui.activeUnitIndex = nextArmy;
            this.renderGameView();
          } else {
            if (!bo.skipReset) resetFocusCard(this.state, p.id, 'military');
            this.completeResolvedAction('military', this.ui.turnActionSnap);
          }
        }
        return;
      }
      case 'locate-hex':
        if (ds.hex && this.state?.map.hexes[ds.hex]) {
          this.mapRenderer?.focusOnHex(ds.hex, 1.15);
          this.ui.selectedHexKey = ds.hex;
          this.mapRenderer?.setOverlay(this.computeMapOverlay());
        }
        return;
      case 'right-tab':
        this.ui.rightTab = ds.tab;
        this.updateGamePanels();
        return;
      case 'skip-ai':
        this.skipAIAnimationsNow();
        return;

      // === FOCUS CARD & GAMEPLAY ACTIONS ===
      case 'select-focus':
        this.selectFocusCard(ds.focusType);
        return;
      case 'trade-spend': {
        const p = this.getHumanPlayer();
        const sl = getPlayerFocusSlot(p, this.ui.selectedFocusType);
        if (!sl) return;
        this.ui.tradeSpend = Math.max(0, Math.min(sl.slot.tradeTokens, (this.ui.tradeSpend || 0) + Number(ds.delta)));
        this.updateGamePanels();
        return;
      }
      case 'set-submode':
        this.ui.subMode = ds.sub;
        this.ui.previewHex = null;
        this.ui.multiSelected = [];
        if (this.isMobilePortraitSheet() && ds.sub !== 'wonder') {
          this.setSheetSnap('collapsed');
        }
        this.updateGamePanels();
        return;
      case 'pick-district':
        this.ui.districtType = ds.dist;
        if (this.isMobilePortraitSheet()) {
          this.setSheetSnap('collapsed');
        }
        this.updateGamePanels();
        return;
      case 'pick-unit':
        this.ui.activeUnitIndex = Number(ds.idx);
        this.ui.previewHex = null;
        if (this.isMobilePortraitSheet() && this.ui.sheetSnapState === 'half') {
          this.setSheetSnap('collapsed');
        }
        this.updateGamePanels();
        return;
      case 'clear-multi':
        this.ui.multiSelected = [];
        this.updateGamePanels();
        return;
      case 'resolve-empty': {
        const p = this.getHumanPlayer();
        const ft = this.ui.selectedFocusType;
        if (this.ui.activeBonus) {
          this.handleAction('cancel-wonder-bonus', {});
          return;
        }
        const preSnap = this.snapshotPreActionWonders(p, ft);
        resetFocusCard(this.state, p.id, ft);
        pushLog(this.state, p.name, 'info', `空放並重置【${FOCUS_TYPES[ft].name}】焦點卡。`);
        this.completeResolvedAction(ft, preSnap);
        return;
      }
      case 'activate-wonder-bonus': {
        const pend = this.state.pending;
        if (!pend || pend.type !== 'wonder_bonus') return;
        const p = this.state.players[pend.playerId];
        const wonder = WONDER_MAP[pend.wonderId];
        this.state.pending = null;
        this.ui.activeBonus = { ...pend };
        this.ui.pendingTurnEnd = true;
        prepareBonusActionUnits(this.state, pend.playerId, pend.focusType);
        pushLog(this.state, p.name, 'wonder', `發動世界奇觀【${wonder?.name || pend.wonderId}】追加結算【${FOCUS_TYPES[pend.focusType]?.name || pend.focusType}】！`);
        audioEngine.playSFX('wonder');
        this.selectFocusCard(pend.focusType);
        this.renderGameView();
        return;
      }
      case 'skip-wonder-bonus': {
        const pend = this.state.pending;
        if (!pend || pend.type !== 'wonder_bonus') return;
        const p = this.state.players[pend.playerId];
        const wonder = WONDER_MAP[pend.wonderId];
        pushLog(this.state, p.name, 'info', `選擇略過世界奇觀【${wonder?.name || pend.wonderId}】的追加結算效果。`);
        this.state.pending = null;
        this.continueAfterPendingOrEndTurn();
        return;
      }
      case 'cancel-wonder-bonus': {
        const ab = this.ui.activeBonus;
        if (!ab) return;
        const p = this.state.players[ab.playerId];
        const wonder = WONDER_MAP[ab.wonderId];
        pushLog(this.state, p.name, 'info', `略過並結束世界奇觀【${wonder?.name || ab.wonderId}】的追加結算。`);
        this.ui.activeBonus = null;
        this.resetTurnUI();
        this.continueAfterPendingOrEndTurn();
        return;
      }
      case 'confirm-culture': {
        const p = this.getHumanPlayer();
        const bo = this.getBonusOpts('culture');
        const preSnap = this.snapshotPreActionWonders(p, 'culture');
        const res = resolveCultureAction(this.state, p.id, {
          targets: this.ui.multiSelected,
          tradeTokensSpent: this.ui.tradeSpend,
          useCityStateToken: this.ui.useCS,
          overrideSlotIndex: bo.overrideSlotIndex,
          skipReset: bo.skipReset,
        });
        audioEngine.playSFX('expand');
        this.mapRenderer?.triggerEffect('expand', res.placed);
        this.completeResolvedAction('culture', preSnap);
        return;
      }
      case 'confirm-science': {
        const p = this.getHumanPlayer();
        const bo = this.getBonusOpts('science');
        const preSnap = this.snapshotPreActionWonders(p, 'science');
        const res = resolveScienceAction(this.state, p.id, {
          tradeTokensSpent: this.ui.tradeSpend,
          useCityStateToken: this.ui.useCS,
          overrideSlotIndex: bo.overrideSlotIndex,
          skipReset: bo.skipReset,
        });
        audioEngine.playSFX('tech');
        const capHex = getPlayerCapitalHex(this.state, p.id);
        if (capHex) this.mapRenderer?.triggerEffect('tech', [capHex.key]);
        if (res.milestonesTriggered.length > 0) {
          enqueuePendingPrompt(this.state, { type: 'tech_upgrade', playerId: p.id, levels: [...res.milestonesTriggered] });
        }
        this.completeResolvedAction('science', preSnap);
        return;
      }
      case 'choose-tech-upgrade': {
        const pend = this.state.pending;
        if (!pend || pend.type !== 'tech_upgrade') return;
        applyTechUpgradeChoice(this.state, pend.playerId, ds.cardId);
        audioEngine.playSFX('tech');
        pend.levels.shift();
        if (pend.levels.length === 0) {
          this.state.pending = null;
          this.continueAfterPendingOrEndTurn();
        } else {
          saveAutoGame(this.state);
          this.renderGameView();
        }
        return;
      }
      case 'choose-government': {
        const pend = this.state.pending;
        if (!pend || pend.type !== 'government') return;
        if (ds.focusType) resolveGovernmentChoice(this.state, pend.playerId, ds.focusType);
        this.state.pending = null;
        this.continueAfterPendingOrEndTurn();
        return;
      }
      case 'confirm-city': {
        const p = this.getHumanPlayer();
        const bo = this.getBonusOpts('industry');
        const preSnap = this.snapshotPreActionWonders(p, 'industry');
        const res = resolveIndustryCityAction(this.state, p.id, {
          targetHexKey: ds.hex,
          overrideSlotIndex: bo.overrideSlotIndex,
          skipReset: bo.skipReset,
        });
        if (!res.ok) { audioEngine.playSFX('error'); this.showToast(res.reason, 'error'); return; }
        audioEngine.playSFX('build_city');
        this.mapRenderer?.triggerEffect('build_city', [ds.hex]);
        this.completeResolvedAction('industry', preSnap);
        return;
      }
      case 'build-wonder': {
        const p = this.getHumanPlayer();
        const bo = this.getBonusOpts('industry');
        const preSnap = this.snapshotPreActionWonders(p, 'industry');
        const res = resolveIndustryWonderAction(this.state, p.id, {
          wonderType: ds.wonderType,
          tradeTokensSpent: this.ui.tradeSpend,
          useCityStateToken: this.ui.useCS,
          overrideSlotIndex: bo.overrideSlotIndex,
          skipReset: bo.skipReset,
        });
        if (!res.ok) { audioEngine.playSFX('error'); this.showToast(res.reason, 'error'); return; }
        audioEngine.playSFX('wonder');
        this.mapRenderer?.triggerEffect('build_wonder', [res.cityHexKey]);
        this.completeResolvedAction('industry', preSnap);
        return;
      }
      case 'confirm-district': {
        const p = this.getHumanPlayer();
        const bo = this.getBonusOpts('growth');
        const preSnap = this.snapshotPreActionWonders(p, 'growth');
        const res = resolveGrowthDistrictAction(this.state, p.id, {
          targetHexKey: ds.hex,
          districtType: ds.dist,
          tradeTokensSpent: this.ui.tradeSpend,
          useCityStateToken: this.ui.useCS,
          overrideSlotIndex: bo.overrideSlotIndex,
          skipReset: bo.skipReset,
        });
        if (!res.ok) { audioEngine.playSFX('error'); this.showToast(res.reason, 'error'); return; }
        audioEngine.playSFX('district');
        this.mapRenderer?.triggerEffect('build_district', [ds.hex]);
        this.completeResolvedAction('growth', preSnap);
        return;
      }
      case 'confirm-reinforce': {
        const p = this.getHumanPlayer();
        const bo = this.getBonusOpts('growth');
        const preSnap = this.snapshotPreActionWonders(p, 'growth');
        const res = resolveGrowthReinforceAction(this.state, p.id, {
          reinforceKeys: this.ui.multiSelected,
          tradeTokensSpent: this.ui.tradeSpend,
          useCityStateToken: this.ui.useCS,
          overrideSlotIndex: bo.overrideSlotIndex,
          skipReset: bo.skipReset,
        });
        audioEngine.playSFX('reinforce');
        this.mapRenderer?.triggerEffect('reinforce', res.reinforced);
        this.completeResolvedAction('growth', preSnap);
        return;
      }
      case 'confirm-caravan':
      case 'confirm-caravan-explore': {
        const p = this.getHumanPlayer();
        const isExp = action === 'confirm-caravan-explore';
        if (isExp) {
          const prev = getExplorePlacementPreview(this.state, ds.hex);
          if (!prev.ok) { audioEngine.playSFX('error'); this.showToast(prev.reason, 'error'); return; }
          this.ui.exploreDraft = {
            unitKind: 'caravan',
            unitIndex: this.ui.activeUnitIndex,
            hexKey: ds.hex,
            placements: prev.placements,
            placementIndex: 0,
          };
          this.mapRenderer?.focusOnHex(ds.hex, Math.min(this.mapRenderer.cam.scale, 0.95));
          this.updateGamePanels();
          return;
        }
        const bo = this.getBonusOpts('economy');
        if (!bo.isBonus && !this.ui.turnActionSnap) {
          this.ui.turnActionSnap = this.snapshotPreActionWonders(p, 'economy');
        }
        const res = resolveCaravanMove(this.state, p.id, this.ui.activeUnitIndex, {
          targetHexKey: ds.hex,
          explore: isExp,
        });
        if (!res.ok) { audioEngine.playSFX('error'); this.showToast(res.reason, 'error'); return; }
        audioEngine.playSFX(isExp ? 'explore' : 'trade');
        this.mapRenderer?.triggerEffect(isExp ? 'explore' : 'trade', isExp ? res.placedKeys : [ds.hex]);
        this.ui.unitActionTaken = true;
        this.ui.previewHex = null;
        // Auto-select next unmoved caravan if any
        const nextIdx = p.caravans.findIndex(c => !c.movedThisTurn);
        if (nextIdx !== -1) {
          this.ui.activeUnitIndex = nextIdx;
          this.renderGameView();
        } else {
          if (!bo.skipReset) resetFocusCard(this.state, p.id, 'economy');
          this.completeResolvedAction('economy', this.ui.turnActionSnap);
        }
        return;
      }
      case 'finish-economy': {
        const p = this.getHumanPlayer();
        const bo = this.getBonusOpts('economy');
        const snap = this.ui.turnActionSnap || this.snapshotPreActionWonders(p, 'economy');
        if (!bo.skipReset) resetFocusCard(this.state, p.id, 'economy');
        this.completeResolvedAction('economy', snap);
        return;
      }
      case 'confirm-army-move':
      case 'confirm-army-explore':
      case 'confirm-army-attack': {
        const p = this.getHumanPlayer();
        const isExp = action === 'confirm-army-explore';
        if (isExp) {
          const prev = getExplorePlacementPreview(this.state, ds.hex);
          if (!prev.ok) { audioEngine.playSFX('error'); this.showToast(prev.reason, 'error'); return; }
          this.ui.exploreDraft = {
            unitKind: 'army',
            unitIndex: this.ui.activeUnitIndex,
            hexKey: ds.hex,
            placements: prev.placements,
            placementIndex: 0,
          };
          this.mapRenderer?.focusOnHex(ds.hex, Math.min(this.mapRenderer.cam.scale, 0.95));
          this.updateGamePanels();
          return;
        }
        const bo = this.getBonusOpts('military');
        if (!bo.isBonus && !this.ui.turnActionSnap) {
          this.ui.turnActionSnap = this.snapshotPreActionWonders(p, 'military');
        }
        const mil = getPlayerFocusSlot(p, 'military');
        const eff = getEffectiveSlot(this.state, p.id, 'military', bo.overrideSlotIndex);
        const moves = this.state.ruleset === 'terra-incognita'
          ? getLegalArmyMoves(this.state, p.id, this.ui.activeUnitIndex, eff.strength, mil.card)
          : null;
        const path = moves?.getPath(ds.hex);
        const prevSafe = path && path.length >= 2 ? path[path.length - 2] : null;

        const res = resolveArmyMoveAndCombat(this.state, p.id, this.ui.activeUnitIndex, {
          targetHexKey: ds.hex,
          explore: isExp,
          attackerSpendTrade: this.ui.tradeSpend,
          attackerUseCS: this.ui.useCS,
          prevSafeHexKey: prevSafe,
          overrideSlotIndex: bo.overrideSlotIndex,
        });
        if (!res.ok) { audioEngine.playSFX('error'); this.showToast(res.reason, 'error'); return; }
        if (res.combat) {
          audioEngine.playSFX('combat');
          this.mapRenderer?.triggerEffect('combat', [ds.hex]);
          this.showToast(res.combat.outcomeText, res.combat.attackerWon ? 'success' : 'warn');
        } else {
          audioEngine.playSFX(isExp ? 'explore' : 'expand');
          this.mapRenderer?.triggerEffect(isExp ? 'explore' : 'expand', isExp ? res.placedKeys : [ds.hex]);
        }
        this.ui.unitActionTaken = true;
        this.ui.previewHex = null;
        this.ui.tradeSpend = 0;

        const nextArmy = this.state.ruleset === 'terra-incognita'
          ? p.armies.findIndex(a => !a.movedThisTurn)
          : -1;
        if (nextArmy !== -1) {
          this.ui.activeUnitIndex = nextArmy;
          this.renderGameView();
        } else {
          if (!bo.skipReset) resetFocusCard(this.state, p.id, 'military');
          this.completeResolvedAction('military', this.ui.turnActionSnap);
        }
        return;
      }
      case 'finish-military': {
        const p = this.getHumanPlayer();
        const bo = this.getBonusOpts('military');
        const snap = this.ui.turnActionSnap || this.snapshotPreActionWonders(p, 'military');
        if (!bo.skipReset) resetFocusCard(this.state, p.id, 'military');
        this.completeResolvedAction('military', snap);
        return;
      }
    }
  }

  getHumanPlayer() {
    if (!this.state) return null;
    return this.state.players.find(p => p.isHuman) || this.state.players[0];
  }

  getBonusOpts(focusType) {
    const ab = this.ui.activeBonus;
    if (ab && ab.focusType === focusType) {
      return {
        isBonus: true,
        overrideSlotIndex: ab.overrideSlotIndex ?? null,
        skipReset: ab.skipReset !== false,
      };
    }
    return { isBonus: false, overrideSlotIndex: null, skipReset: false };
  }

  snapshotPreActionWonders(player, focusType) {
    if (this.ui.activeBonus || !player || !focusType) return null;
    const eff = getEffectiveSlot(this.state, player.id, focusType);
    return {
      focusType,
      resolvedStrength: eff.strength,
      hadVenetianArsenal: hasWonder(player, 'venetian_arsenal'),
      hadMaracana: hasWonder(player, 'estadio_do_maracana'),
    };
  }

  completeResolvedAction(focusType, preSnap) {
    const p = this.getHumanPlayer();
    if (this.ui.activeBonus) {
      this.ui.activeBonus = null;
      this.ui.turnActionSnap = null;
      this.resetTurnUI();
      this.continueAfterPendingOrEndTurn();
      return;
    }

    const bonuses = preSnap
      ? getPostActionWonderBonuses(this.state, p.id, preSnap)
      : [];
    for (const b of bonuses) {
      enqueuePendingPrompt(this.state, b);
    }

    this.ui.turnActionSnap = null;
    if (this.state.pending) {
      this.ui.pendingTurnEnd = true;
      this.resetTurnUI();
      saveAutoGame(this.state);
      this.renderGameView();
      return;
    }
    this.finishHumanTurn();
  }

  continueAfterPendingOrEndTurn() {
    if (!this.state.pending) {
      advancePendingQueue(this.state);
    }
    if (this.state.pending) {
      saveAutoGame(this.state);
      this.renderGameView();
      return;
    }
    if (this.ui.pendingTurnEnd) {
      this.ui.pendingTurnEnd = false;
      this.finishHumanTurn();
      return;
    }
    saveAutoGame(this.state);
    this.renderGameView();
    this.scheduleAIIfNeeded();
  }

  restoreTransientStateFromMatch() {
    this.ui.activeBonus = null;
    this.ui.turnActionSnap = null;
    this.ui.pendingTurnEnd = !!(this.state?.pending && (this.state.pending.type === 'tech_upgrade' || this.state.pending.type === 'wonder_bonus'));
    this.resetTurnUI();
    // Restore partial-unit lock safely if a loaded/adopted save was mid-military or mid-economy action
    const human = this.getHumanPlayer();
    if (human && this.state.activePlayerIndex === human.id && !this.state.pending && this.state.phase !== 'game_over') {
      const movedArmy = human.armies?.some(a => a.movedThisTurn);
      const movedCaravan = human.caravans?.some(c => c.movedThisTurn);
      if (movedArmy || movedCaravan) {
        this.ui.unitActionTaken = true;
        this.ui.selectedFocusType = movedArmy ? 'military' : 'economy';
        this.ui.panelView = 'action';
        if (movedArmy) {
          const nextA = human.armies.findIndex(a => !a.movedThisTurn);
          this.ui.activeUnitIndex = nextA !== -1 ? nextA : 0;
        } else {
          const nextC = human.caravans.findIndex(c => !c.movedThisTurn);
          this.ui.activeUnitIndex = nextC !== -1 ? nextC : 0;
        }
      }
    }
  }

  startMatch(newState, saveNow = true) {
    this.clearAITimer();
    this.state = newState;
    this.ui.screen = 'game';
    this.ui.modal = null;
    this.ui.mapFullscreen = false;
    this.ui.mapMode = 'terrain';
    this.ui.lastNonActionMapMode = 'terrain';
    this.restoreTransientStateFromMatch();
    if (saveNow) saveAutoGame(this.state);
    this.render();
    // Center camera smoothly on the player's capital on match open (never reset during AI turns!)
    setTimeout(() => {
      const cap = getPlayerCapitalHex(this.state, this.getHumanPlayer().id);
      if (cap) this.mapRenderer?.focusOnHex(cap.key, 1.08 * (this.prefs.mapZoomPreset || 1.0));
      else this.mapRenderer?.fitAll();
    }, 60);
    this.scheduleAIIfNeeded();
  }

  setMapMode(mode, { remember = true } = {}) {
    if (!['terrain', 'territory', 'action'].includes(mode)) return;
    this.ui.mapMode = mode;
    if (remember && mode !== 'action') {
      this.ui.lastNonActionMapMode = mode;
    }
    this.mapRenderer?.setMapMode(mode);
    this.updateMapModeBar();
  }

  toggleMapFullscreen(forceState = null) {
    const next = forceState !== null ? forceState : !this.ui.mapFullscreen;
    this.ui.mapFullscreen = next;
    const shell = document.querySelector('.game-shell');
    shell?.classList.toggle('map-fullscreen', next);
    const exitBtn = document.getElementById('exit-fullscreen-btn');
    exitBtn?.classList.toggle('hidden', !next);
    if (next) {
      this.ui.mobileLeftOpen = false;
      this.ui.compassOpen = false;
    }
    // Opportunistically request browser Fullscreen on desktop; mobile/iOS Safari uses pure CSS Map Focus Mode
    if (!this.isMobileViewport()) {
      if (next && document.documentElement.requestFullscreen && !document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else if (!next && document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    }
    this.syncMobileDrawers();
    setTimeout(() => {
      this.syncBottomDockMetrics();
      this.mapRenderer?.preserveCenterOnResize?.();
    }, 80);
  }

  async toggleBrowserFullscreen(forceState = null) {
    const res = await this.pwa.toggleBrowserFullscreen(forceState);
    if (!res.supported) {
      // Graceful fallback for Safari iOS or browsers without Fullscreen API
      this.toggleMapFullscreen(forceState);
      this.showToast('此瀏覽器不支援原生全螢幕，已切換為沉浸式地圖版面。', 'info');
      return;
    }
    this.ui.browserFullscreen = res.active;
    this.syncFullscreenButtons();
    requestAnimationFrame(() => {
      this.syncBottomDockMetrics();
      this.mapRenderer?.preserveCenterOnResize?.();
    });
  }

  syncFullscreenButtons() {
    const isFs = !!this.ui.browserFullscreen;
    document.querySelectorAll('[data-action="toggle-browser-fullscreen"]').forEach((btn) => {
      btn.classList.toggle('active-pill', isFs);
      btn.title = isFs ? '退出全螢幕 (Esc / Shift+F)' : '進入真正全螢幕 (Shift+F)';
      if (btn.classList.contains('ht-fs-btn')) {
        btn.textContent = isFs ? '🗗 退出全螢幕' : '⛶ 全螢幕';
      }
    });
  }

  updatePwaUpdateBanner() {
    const el = document.getElementById('pwa-update-banner');
    if (!el) return;
    if (this.ui.pwaUpdate?.ready) {
      el.classList.remove('hidden');
      el.innerHTML = `
        <span>✨ 偵測到新版本，對局進度將安全保留</span>
        <button class="btn-gold btn-sm" data-action="pwa-apply-update">存檔並更新</button>
      `;
    } else {
      el.classList.add('hidden');
      el.innerHTML = '';
    }
  }

  updateActionGuidanceBar(prebuiltVm = null) {
    const el = document.getElementById('action-guidance-bar');
    if (!el || !this.state) return;
    const human = this.getHumanPlayer();
    const g = buildActionGuidance(this.state, human, this.ui, prebuiltVm);
    const stepLabels = ['選行動', '選目標', '確認', '完成'];
    el.dataset.tone = g.tone || 'ready';
    el.innerHTML = `
      <div class="agb-main">
        <span class="agb-badge">${esc(g.badge)}</span>
        <span class="agb-headline">${esc(g.headline)}</span>
      </div>
      <div class="agb-steps" aria-hidden="true">
        ${stepLabels.map((lbl, idx) => {
          const n = idx + 1;
          const cls = g.step === n ? 'active' : g.step > n ? 'done' : '';
          return `<span class="agb-step ${cls}">${n}.${lbl}</span>`;
        }).join('')}
      </div>
    `;
  }

  getActiveActionContext() {
    return {
      focusType: this.ui.selectedFocusType,
      unitActionTaken: !!this.ui.unitActionTaken,
      activeUnitIndex: this.ui.activeUnitIndex || 0,
      tradeSpend: this.ui.tradeSpend || 0,
      useCS: !!this.ui.useCS,
      multiSelected: [...(this.ui.multiSelected || [])],
      previewHex: this.ui.previewHex || null,
      subMode: this.ui.subMode || null,
      districtType: this.ui.districtType || null,
      activeBonus: this.ui.activeBonus || null,
      turnActionSnap: this.ui.turnActionSnap || null,
      isLocked: !!(this.ui.unitActionTaken || this.ui.activeBonus),
    };
  }

  resetTurnUI() {
    this.ui.selectedFocusType = null;
    this.ui.exploreDraft = null;
    this.ui.panelView = 'action';
    this.ui.previewHex = null;
    this.ui.multiSelected = [];
    this.ui.subMode = null;
    this.ui.districtType = null;
    this.ui.tradeSpend = 0;
    this.ui.useCS = false;
    this.ui.activeUnitIndex = 0;
    this.ui.unitActionTaken = false;
    this.ui.sheetSnapState = 'collapsed';
    this.syncMobileDrawers();
    if (this.ui.mapMode === 'action') {
      this.ui.mapMode = this.ui.lastNonActionMapMode || 'terrain';
      this.mapRenderer?.setMapMode(this.ui.mapMode);
      this.updateMapModeBar();
    }
  }

  isMobileViewport() {
    return typeof window !== 'undefined' && window.innerWidth <= 1024;
  }

  isLandscapeStrategyMode() {
    return typeof window !== 'undefined' && window.innerWidth <= 1024 && window.innerWidth > window.innerHeight && window.innerHeight <= 560;
  }

  isMobilePortraitSheet() {
    return this.isMobileViewport() && !this.isLandscapeStrategyMode();
  }

  // Single unified height source for BOTH CSS custom properties and JS drag snap targets
  getSheetSnapHeights() {
    const vh = window.visualViewport?.height || window.innerHeight || 844;
    const dockEl = document.getElementById('bottom-action-dock');
    const topEl = document.getElementById('hud-top');
    const dockH = dockEl ? Math.ceil(dockEl.getBoundingClientRect().height) : 104;
    const topH = topEl ? Math.round(topEl.getBoundingClientRect().height) : 48;
    const availH = Math.max(240, vh - dockH - topH - 8);
    return {
      dockH,
      collapsed: 48,
      half: Math.round(Math.max(196, Math.min(320, availH * 0.36))),
      expanded: Math.round(Math.max(320, Math.min(640, availH * 0.84))),
    };
  }

  syncBottomDockMetrics() {
    const shell = document.querySelector('.game-shell');
    if (!shell) return;
    const snaps = this.getSheetSnapHeights();
    shell.style.setProperty('--bottom-dock-h', `${snaps.dockH}px`);
    shell.style.setProperty('--sheet-h-collapsed', `${snaps.collapsed}px`);
    shell.style.setProperty('--sheet-h-half', `${snaps.half}px`);
    shell.style.setProperty('--sheet-h-expanded', `${snaps.expanded}px`);
  }

  getMapBottomObstacleHeight() {
    if (!this.isMobilePortraitSheet()) return 0;
    if (this.ui.mapFullscreen) {
      const bar = document.getElementById('action-confirm-bar');
      return bar && !bar.classList.contains('hidden') ? Math.round(bar.getBoundingClientRect().height) : 0;
    }
    const right = document.getElementById('hud-right');
    const snap = this.ui.sheetSnapState || 'collapsed';
    if (!right || snap === 'expanded') return 0;
    return Math.round(right.getBoundingClientRect().height || 48);
  }

  syncMobileDrawers() {
    const left = document.getElementById('hud-left');
    const right = document.getElementById('hud-right');
    const bg = document.getElementById('mobile-drawer-backdrop');
    const compass = document.getElementById('civ-compass-overlay');
    const compassFab = document.getElementById('civ-compass-fab');
    const snap = this.ui.sheetSnapState || 'collapsed';

    this.syncBottomDockMetrics();

    left?.classList.toggle('mobile-open', !!this.ui.mobileLeftOpen);
    if (right) {
      right.dataset.snap = snap;
      right.classList.toggle('mobile-open', snap !== 'collapsed');
    }
    compass?.classList.toggle('hidden', !this.ui.compassOpen);
    compassFab?.classList.toggle('open', !!this.ui.compassOpen);

    // Blocking backdrop ONLY for full expanded reading mode, left civ drawer, or open compass!
    // Collapsed and half states NEVER block map pan/zoom/tap!
    const needBackdrop = !!(
      this.ui.mobileLeftOpen ||
      this.ui.compassOpen ||
      (this.isMobilePortraitSheet() && !this.ui.mapFullscreen && snap === 'expanded')
    );
    bg?.classList.toggle('hidden', !needBackdrop);
  }

  setSheetSnap(snap) {
    if (!['collapsed', 'half', 'expanded'].includes(snap)) snap = 'collapsed';
    this.ui.sheetSnapState = snap;
    if (snap !== 'collapsed') {
      this.ui.mobileLeftOpen = false;
      this.ui.compassOpen = false;
    }
    this.syncMobileDrawers();
    this.updateSheetHandleMeta();
  }

  setMobileSheet(open) {
    this.setSheetSnap(open ? 'half' : 'collapsed');
  }

  setMobileLeft(open) {
    this.ui.mobileLeftOpen = !!open;
    if (open) {
      this.ui.compassOpen = false;
      if (this.ui.sheetSnapState === 'expanded') this.ui.sheetSnapState = 'collapsed';
    }
    this.syncMobileDrawers();
  }

  setCompassOpen(open) {
    this.ui.compassOpen = !!open;
    if (open) {
      this.ui.mobileLeftOpen = false;
      if (this.ui.sheetSnapState === 'expanded') this.ui.sheetSnapState = 'collapsed';
      this.updateCompassOverlay();
    }
    this.syncMobileDrawers();
  }

  updateSheetHandleMeta() {
    const lbl = document.querySelector('#hud-right .sh-lbl');
    if (lbl) {
      const snap = this.ui.sheetSnapState;
      const snapHint = snap === 'collapsed' ? '上拉展開能力' : snap === 'half' ? '半開 · 地圖可操作' : '全開閱讀 · 下拉收合';
      if (this.ui.panelView === 'advisor') {
        lbl.textContent = `💡 智慧戰術顧問 · ${snapHint}`;
      } else if (this.ui.selectedFocusType) {
        lbl.textContent = `${FOCUS_TYPES[this.ui.selectedFocusType].icon} ${FOCUS_TYPES[this.ui.selectedFocusType].name} · ${snapHint}`;
      } else {
        lbl.textContent = `行動與戰況檢視 · ${snapHint}`;
      }
    }
    document.querySelectorAll('#hud-right .sh-snap-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.snap === this.ui.sheetSnapState);
    });
  }

  selectFocusCard(focusType) {
    if (this.ui.activeBonus && this.ui.activeBonus.focusType !== focusType) {
      const wName = WONDER_MAP[this.ui.activeBonus.wonderId]?.name || '世界奇觀';
      this.showToast(`目前正在結算【${wName}】追加行動，請先完成或點選「略過並結束」。`, 'warn');
      return;
    }
    const lockedFocus = this.ui.unitActionTaken ? (this.ui.selectedFocusType || this.ui.turnActionSnap?.focusType) : null;
    if (lockedFocus && lockedFocus !== focusType) {
      this.showToast('本回合已有單位完成結算，無法切換其他焦點卡；請先完成目前行動。', 'warn');
      return;
    }
    // Tapping the already-selected card while viewing Advisor/Log returns to active action without losing progress
    if (this.ui.selectedFocusType === focusType) {
      if (this.ui.panelView !== 'action' || this.ui.rightTab !== 'inspect') {
        this.ui.panelView = 'action';
        this.ui.rightTab = 'inspect';
        if (this.isMobileViewport() && this.ui.sheetSnapState === 'collapsed') {
          this.setSheetSnap('half');
        }
        this.updateGamePanels();
        return;
      }
      if (this.isMobileViewport()) {
        this.setSheetSnap(this.ui.sheetSnapState === 'collapsed' ? 'half' : 'collapsed');
        return;
      }
      return;
    }
    this.ui.selectedFocusType = focusType;
    this.ui.panelView = 'action';
    this.ui.rightTab = 'inspect';
    if (this.isMobileViewport()) {
      this.setSheetSnap('half');
    } else if (this.ui.rightCollapsed) {
      this.ui.rightCollapsed = false;
      document.querySelector('.hud-right')?.classList.remove('collapsed');
    }
    this.ui.previewHex = null;
    this.ui.multiSelected = [];
    this.ui.subMode = focusType === 'industry' ? 'city' : focusType === 'growth' ? 'district' : null;
    this.ui.tradeSpend = 0;
    this.ui.useCS = false;
    this.ui.activeUnitIndex = 0;
    this.setMapMode('action', { remember: false });
    this.updateGamePanels();
  }

  onMapHexLongPress(hexKey) {
    this.ui.selectedHexKey = hexKey;
    if (this.isMobileViewport()) {
      this.ui.rightTab = 'inspect';
      this.setSheetSnap('half');
    }
    this.updateGamePanels();
  }

  onMapHexClick(hexKey) {
    this.ui.selectedHexKey = hexKey;
    const p = this.getHumanPlayer();
    const isMyTurn = this.state.activePlayerIndex === p.id && !this.state.pending && this.state.phase !== 'game_over';

    if (!isMyTurn || !this.ui.selectedFocusType) {
      // Never auto-expand to max height on map tap; open to non-blocking half sheet on mobile
      if (this.isMobileViewport() && this.ui.sheetSnapState === 'collapsed') {
        this.setSheetSnap('half');
      }
      this.updateGamePanels();
      return;
    }

    const ft = this.ui.selectedFocusType;
    const sl = getPlayerFocusSlot(p, ft);
    const bo = this.getBonusOpts(ft);
    const eff = getEffectiveSlot(this.state, p.id, ft, bo.overrideSlotIndex);
    const card = sl.card;

    if (ft === 'culture') {
      const legal = getLegalCultureTargets(this.state, p.id, eff.strength, card);
      if (!legal.includes(hexKey)) {
        const chk = isLegalControlTokenSpace(this.state, p.id, hexKey, eff.strength, { adjacentToAnyFriendly: !!card.effect?.adjacentToAnyFriendly });
        audioEngine.playSFX('error');
        this.showToast(`無法放置：${chk.reason}`, 'error');
        return;
      }
      const idx = this.ui.multiSelected.indexOf(hexKey);
      const maxTokens = (card.effect?.tokens || 2) + this.ui.tradeSpend + (this.ui.useCS ? 1 : 0);
      if (idx >= 0) this.ui.multiSelected.splice(idx, 1);
      else if (this.ui.multiSelected.length < maxTokens) this.ui.multiSelected.push(hexKey);
      else this.showToast(`已達本次上限 ${maxTokens} 個控制標記，可花費貿易標記增加。`, 'warn');
    } else if (ft === 'industry' && this.ui.subMode !== 'wonder') {
      const legal = getLegalCityTargets(this.state, p.id, eff.strength, card);
      if (!legal.includes(hexKey)) {
        const chk = isLegalCitySpace(this.state, p.id, hexKey, eff.strength, card.effect?.cityRange || 2, { canCountThroughWater: !!card.effect?.cityCountWater });
        audioEngine.playSFX('error');
        this.showToast(`無法建城：${chk.reason}`, 'error');
        return;
      }
      this.ui.previewHex = hexKey;
    } else if (ft === 'growth' && this.ui.subMode === 'reinforce') {
      const legal = getLegalReinforceTargets(this.state, p.id);
      if (!legal.includes(hexKey)) {
        audioEngine.playSFX('error');
        this.showToast('請點選你尚未強化的己方控制標記或行政區。', 'error');
        return;
      }
      const idx = this.ui.multiSelected.indexOf(hexKey);
      const maxR = eff.strength + (card.effect?.reinforceBonus || 0) + this.ui.tradeSpend + (this.ui.useCS ? 1 : 0);
      if (idx >= 0) this.ui.multiSelected.splice(idx, 1);
      else if (this.ui.multiSelected.length < maxR) this.ui.multiSelected.push(hexKey);
    } else if (ft === 'growth') {
      const { legalKeys } = getLegalDistrictTargets(this.state, p.id, eff.strength, card);
      if (!legalKeys.includes(hexKey)) {
        audioEngine.playSFX('error');
        this.showToast('無法建行政區：須鄰近己方城市、地形難度符合槽位，且不可有敵方或城市佔據。', 'error');
        return;
      }
      this.ui.previewHex = hexKey;
    } else if (ft === 'economy') {
      const moves = getLegalCaravanMoves(this.state, p.id, this.ui.activeUnitIndex, eff.strength, card, this.ui.tradeSpend + (this.ui.useCS ? 1 : 0));
      if (!moves.reachable.includes(hexKey)) {
        const hx = this.state.map.hexes[hexKey];
        const effD = hx ? getEffectiveTerrainDifficulty(this.state, p.id, hexKey) : 99;
        let reason = '超出本回合商隊移動步數上限';
        if (hx?.barbarianLetter) reason = '蠻族營地阻擋商隊通行';
        else if (hx?.terrain === 'water' && !card.effect?.crossWater) reason = '目前科技尚無法讓商隊跨越水域';
        else if (effD > eff.strength) reason = `地形難度 ${effD} 超過目前經濟強度 ${eff.strength}`;
        audioEngine.playSFX('error');
        this.showToast(`商隊無法抵達：${reason}`, 'error');
        return;
      }
      this.ui.previewHex = hexKey;
    } else if (ft === 'military') {
      const moves = this.state.ruleset === 'terra-incognita'
        ? getLegalArmyMoves(this.state, p.id, this.ui.activeUnitIndex, eff.strength, card)
        : { reachable: getBaseMilitaryAttackTargets(this.state, p.id, card), attackKeys: getBaseMilitaryAttackTargets(this.state, p.id, card), getPath: () => null };
      if (!moves.reachable.includes(hexKey)) {
        const hx = this.state.map.hexes[hexKey];
        const effD = hx ? getEffectiveTerrainDifficulty(this.state, p.id, hexKey) : 99;
        let reason = '超出本回合軍隊移動與攻擊範圍';
        if (hx?.terrain === 'water' && !card.effect?.crossWater) reason = '目前軍事科技尚無法渡海';
        else if (effD > eff.strength) reason = `地形難度 ${effD} 超過目前軍事強度 ${eff.strength}`;
        audioEngine.playSFX('error');
        this.showToast(`軍隊無法抵達：${reason}`, 'error');
        return;
      }
      this.ui.previewHex = hexKey;
    }

    if (this.isMobilePortraitSheet()) {
      this.mapRenderer?.ensureHexVisible?.(hexKey);
    }
    this.updateGamePanels();
  }

  computeMapOverlay() {
    const epDraft = this.ui.exploreDraft;
    const explorePreview = epDraft && epDraft.placements?.[epDraft.placementIndex]
      ? { hexes: epDraft.placements[epDraft.placementIndex].hexes, index: epDraft.placementIndex, total: epDraft.placements.length }
      : null;
    const empty = { legalKeys: [], attackKeys: [], exploreKeys: [], selectedKey: this.ui.selectedHexKey, multiSelected: this.ui.multiSelected, previewPath: null, explorePreview };
    if (!this.state) return empty;
    if (explorePreview) return { ...empty, selectedKey: epDraft.hexKey, explorePreview };
    const p = this.getHumanPlayer();
    if (!p || this.state.activePlayerIndex !== p.id || !this.ui.selectedFocusType || this.state.phase === 'game_over') {
      return empty;
    }

    const ft = this.ui.selectedFocusType;
    const sl = getPlayerFocusSlot(p, ft);
    const bo = this.getBonusOpts(ft);
    const eff = getEffectiveSlot(this.state, p.id, ft, bo.overrideSlotIndex);
    const card = sl.card;

    if (ft === 'culture') {
      return { ...empty, legalKeys: getLegalCultureTargets(this.state, p.id, eff.strength, card) };
    }
    if (ft === 'industry' && this.ui.subMode !== 'wonder') {
      return { ...empty, legalKeys: getLegalCityTargets(this.state, p.id, eff.strength, card), selectedKey: this.ui.previewHex || this.ui.selectedHexKey };
    }
    if (ft === 'growth') {
      if (this.ui.subMode === 'reinforce') {
        return { ...empty, legalKeys: getLegalReinforceTargets(this.state, p.id) };
      }
      return { ...empty, legalKeys: getLegalDistrictTargets(this.state, p.id, eff.strength, card).legalKeys, selectedKey: this.ui.previewHex || this.ui.selectedHexKey };
    }
    if (ft === 'economy') {
      const m = getLegalCaravanMoves(this.state, p.id, this.ui.activeUnitIndex, eff.strength, card, this.ui.tradeSpend + (this.ui.useCS ? 1 : 0));
      return {
        ...empty,
        legalKeys: m.reachable,
        exploreKeys: m.explorableKeys,
        selectedKey: this.ui.previewHex || this.ui.selectedHexKey,
        previewPath: this.ui.previewHex ? m.getPath(this.ui.previewHex) : null,
      };
    }
    if (ft === 'military') {
      if (this.state.ruleset === 'terra-incognita') {
        const m = getLegalArmyMoves(this.state, p.id, this.ui.activeUnitIndex, eff.strength, card);
        return {
          ...empty,
          legalKeys: m.reachable,
          attackKeys: m.attackKeys,
          exploreKeys: m.explorableKeys,
          selectedKey: this.ui.previewHex || this.ui.selectedHexKey,
          previewPath: this.ui.previewHex ? m.getPath(this.ui.previewHex) : null,
        };
      }
      const atk = getBaseMilitaryAttackTargets(this.state, p.id, card);
      return { ...empty, legalKeys: atk, attackKeys: atk };
    }
    return empty;
  }

  finishHumanTurn() {
    this.ui.activeBonus = null;
    this.ui.pendingTurnEnd = false;
    this.ui.turnActionSnap = null;
    this.resetTurnUI();
    const { winner } = endPlayerTurn(this.state);
    saveAutoGame(this.state);
    if (winner) {
      audioEngine.playSFX('victory');
      recordMatchHistory(this.state);
    }
    this.renderGameView();
    if (!winner && !this.state.pending) {
      this.scheduleAIIfNeeded();
    }
  }

  scheduleAIIfNeeded() {
    this.clearAITimer();
    if (!this.state || this.state.phase === 'game_over' || this.state.pending) return;
    const active = this.state.players[this.state.activePlayerIndex];
    if (!active || active.isHuman) return;

    const delay = this.prefs.animSpeed === 0 ? 40 : Math.round(780 / this.prefs.animSpeed);
    this.aiTimer = setTimeout(() => {
      if (!this.state || this.state.phase === 'game_over' || this.state.pending) return;
      const aiP = this.state.players[this.state.activePlayerIndex];
      if (!aiP || aiP.isHuman) return;

      const { result } = executeAITurn(this.state, aiP.id);
      if (result?.events?.length) {
        const ev = result.events[0];
        if (ev.keys || ev.key) this.mapRenderer?.triggerEffect(ev.type, ev.keys || [ev.key]);
      }

      const { winner } = endPlayerTurn(this.state);
      saveAutoGame(this.state);
      if (winner) {
        audioEngine.playSFX('victory');
        recordMatchHistory(this.state);
      }
      this.renderGameView();
      if (!winner && !this.state.pending) {
        this.scheduleAIIfNeeded();
      }
    }, delay);
  }

  skipAIAnimationsNow() {
    this.clearAITimer();
    if (!this.state || this.state.phase === 'game_over' || this.state.pending) return;
    let guard = 0;
    while (guard < 8 && this.state.phase !== 'game_over' && !this.state.pending && !this.state.players[this.state.activePlayerIndex].isHuman) {
      executeAITurn(this.state, this.state.activePlayerIndex);
      const { winner } = endPlayerTurn(this.state);
      if (winner) {
        audioEngine.playSFX('victory');
        recordMatchHistory(this.state);
        break;
      }
      guard++;
    }
    saveAutoGame(this.state);
    this.renderGameView();
  }

  // =========================================================================
  // RENDERING
  // =========================================================================

  render() {
    if (this.homeAnimId) { cancelAnimationFrame(this.homeAnimId); this.homeAnimId = null; }
    if (this.mapRenderer) { this.mapRenderer.destroy?.(); this.mapRenderer = null; }
    if (this.ui.screen === 'home') {
      this.root.innerHTML = `${renderHomeScreen(this.ui)}<div id="civ-modal-layer"></div><div id="civ-toast" class="civ-toast"></div>`;
      this.startHomeCanvas();
      this.renderModalOnly();
      this.cloudPanel?.refresh();
      return;
    }

    // Desktop Game Layout (Central Map ~70%+ + Independently Collapsible Left/Right + Fixed Bottom 6 Focus Cards)
    this.root.innerHTML = `
      <div class="game-shell ${this.ui.mapFullscreen ? 'map-fullscreen' : ''}">
        <header id="hud-top" class="hud-top"></header>
        <div class="game-workspace">
          <aside id="hud-left" class="hud-left ${this.ui.leftCollapsed ? 'collapsed' : ''}"></aside>
          <main class="map-stage">
            <div id="world-map-mount" class="world-map-mount"></div>
            <div id="pwa-update-banner" class="pwa-update-banner hidden"></div>
            <div id="action-guidance-bar" class="action-guidance-bar" role="status" aria-live="polite"></div>
            <div id="map-mode-bar" class="map-mode-bar" role="tablist" aria-label="地圖圖層模式"></div>
            <button id="exit-fullscreen-btn" class="exit-fullscreen-btn ${this.ui.mapFullscreen ? '' : 'hidden'}" data-action="toggle-fullscreen">✕ 退出地圖專注 (ESC)</button>
            <div class="map-floating-tools">
              <button data-action="map-zoom-in" title="放大地圖">＋</button>
              <button data-action="map-zoom-out" title="縮小地圖">－</button>
              <button data-action="map-center-cap" title="定位首都">👑</button>
              <button data-action="map-fit" title="全局檢視">🌐</button>
              <button data-action="toggle-fullscreen" title="地圖專注模式">⛶</button>
              <button data-action="toggle-coords" title="顯示座標">#</button>
              <button data-action="toggle-minimap" title="收合／展開小地圖">🗺</button>
            </div>
            <div id="map-terrain-legend" class="map-terrain-legend">${this.renderTerrainLegendHtml()}</div>
            <div class="minimap-box ${this.prefs.showMinimap ? '' : 'hidden'}">
              <canvas id="world-minimap" width="212" height="136"></canvas>
            </div>
            <div id="map-hover-tooltip" class="map-hover-tooltip hidden"></div>
            <div id="ai-banner" class="ai-banner hidden"></div>
          </main>
          <aside id="hud-right" class="hud-right ${this.ui.rightCollapsed ? 'collapsed' : ''}" data-snap="${this.ui.sheetSnapState}"></aside>
          <div id="mobile-drawer-backdrop" class="mobile-drawer-backdrop hidden" data-action="close-mobile-drawers"></div>
        </div>
        <button id="civ-compass-fab" class="civ-compass-fab" data-action="toggle-compass" aria-label="開啟文明行動羅盤" title="文明行動羅盤">
          <svg viewBox="0 0 48 48" width="30" height="30" aria-hidden="true">
            <circle cx="24" cy="24" r="21" fill="none" stroke="#f5d37b" stroke-width="1.8" stroke-dasharray="3 2"/>
            <circle cx="24" cy="24" r="15" fill="none" stroke="#d4af5c" stroke-width="1.2"/>
            <polygon points="24,5 28.5,20 43,24 28.5,28 24,43 19.5,28 5,24 19.5,20" fill="rgba(245,211,123,0.22)" stroke="#f5d37b" stroke-width="1.5"/>
            <polygon points="24,9 26.8,24 24,21.5 21.2,24" fill="#fde047"/>
            <circle cx="24" cy="24" r="3.2" fill="#0d1a2e" stroke="#f5d37b" stroke-width="1.6"/>
          </svg>
        </button>
        <div id="civ-compass-overlay" class="civ-compass-overlay hidden" role="dialog" aria-label="文明行動羅盤">
          ${this.renderCompassHtml()}
        </div>
        <div id="bottom-action-dock" class="bottom-action-dock">
          <div id="action-confirm-bar" class="action-confirm-bar hidden" role="region" aria-label="當前行動確認列"></div>
          <footer id="hud-bottom" class="hud-bottom"></footer>
        </div>
      </div>
      <div id="civ-modal-layer"></div>
      <div id="civ-toast" class="civ-toast"></div>
    `;

    this.mapRenderer = new WorldMapRenderer(
      document.getElementById('world-map-mount'),
      document.getElementById('world-minimap'),
      {
        onHexClick: (k) => this.onMapHexClick(k),
        onHexLongPress: (k) => this.onMapHexLongPress(k),
        onHexDoubleClick: (k) => this.showToast(`已定位至 (${k})`),
        onHexHover: (k, cx, cy) => this.showHexHoverTooltip(k, cx, cy),
        onHexLeave: () => this.hideHexHoverTooltip(),
        getBottomObstacleHeight: () => this.getMapBottomObstacleHeight(),
        onExplorePreviewClick: () => this.handleAction('rotate-explore', { delta: '1' }),
      }
    );
    this.mapRenderer.setDisplayPrefs({
      showCoords: !!this.prefs.showCoords,
      animSpeed: this.prefs.animSpeed ?? 1,
      enableEffects: this.prefs.enableEffects !== false,
      territoryOpacity: this.prefs.territoryOpacity ?? 0.30,
      highContrast: !!this.prefs.highContrast,
      markerScale: this.prefs.markerScale ?? 1.0,
    });
    this.mapRenderer.mapMode = this.ui.mapMode;
    this.updatePwaUpdateBanner();
    this.updateMapModeBar();
    const cap = getPlayerCapitalHex(this.state, this.getHumanPlayer().id);
    this.renderGameView(false, cap?.key || null);
  }

  renderTerrainLegendHtml() {
    const items = ['grassland', 'hills', 'forest', 'desert', 'mountain', 'water'];
    return `
      <div class="mtl-title">地形圖例</div>
      <div class="mtl-items">
        ${items.map(tId => {
          const t = STRATEGIC_TERRAINS[tId];
          return `<span class="mtl-item">
            ${renderLegendTerrainSvg(tId)}
            <span class="mtl-name">${t.name}</span>
            ${t.isWater ? '' : `<span class="mtl-diff">${t.difficulty}</span>`}
          </span>`;
        }).join('')}
        <span class="mtl-note">堡壘 3 · 自然奇觀 5</span>
      </div>
    `;
  }

  updateMapModeBar() {
    const el = document.getElementById('map-mode-bar');
    if (!el) return;
    const modes = [
      { id: 'terrain', label: '1. 混合模式', hint: '預設地形＋領土混合顯示（快捷鍵 1）' },
      { id: 'territory', label: '2. 領土模式', hint: '強調文明勢力範圍與外圍連續邊界（快捷鍵 2）' },
      { id: 'action', label: '3. 行動模式', hint: '高亮合法目標、攻擊範圍、探索與行軍路徑（快捷鍵 3）' },
    ];
    el.innerHTML = modes.map(m => `
      <button class="mm-btn ${this.ui.mapMode === m.id ? 'active' : ''}" data-action="set-map-mode" data-mode="${m.id}" title="${m.hint}">
        ${m.label}
      </button>
    `).join('');
  }

  showHexHoverTooltip(hexKey, clientX, clientY) {
    const tip = document.getElementById('map-hover-tooltip');
    const stage = document.querySelector('.map-stage');
    if (!tip || !stage || !this.state) return;
    const hex = this.state.map.hexes[hexKey];
    if (!hex) { tip.classList.add('hidden'); return; }

    const t = TERRAINS[hex.terrain] || TERRAINS.grassland;
    const activeId = this.state.activePlayerIndex;
    const effDiff = getEffectiveTerrainDifficulty(this.state, activeId, hexKey);
    const owner = hex.cityOwner !== null ? this.state.players[hex.cityOwner]
      : (hex.controlOwner !== null ? this.state.players[hex.controlOwner] : null);
    const armies = getArmiesAtHex(this.state, hexKey);
    const caravans = getCaravansAtHex(this.state, hexKey);

    const lines = [];
    if (owner) {
      lines.push(`<span class="mht-badge" style="border-color:${owner.colorLight};color:${owner.colorLight}">領主：${esc(owner.name)}</span>`);
    }
    if (hex.cityOwner !== null) {
      lines.push(`${hex.capitalOwner === hex.cityOwner ? '首都' : '城市'}${isCityMature(this.state, hexKey) ? '（成熟）' : '（發展中）'}`);
    }
    if (hex.isFort && hex.cityOwner === null) lines.push('古堡壘（地形難度 3 · 防禦力 6）');
    if (hex.district) lines.push(`行政區：${DISTRICT_MAP[hex.district.type].name}`);
    if (hex.reinforced) lines.push('已強化控制（+1 防禦）');
    if (hex.wonderId) lines.push(`世界奇觀：${WONDER_MAP[hex.wonderId].name}`);
    if (hex.naturalWonderId) lines.push(`自然奇觀：${NATURAL_WONDER_MAP[hex.naturalWonderId].name}（難度 5）`);
    else if (hex.resource) lines.push(`資源：${RESOURCES[hex.resource].name}`);
    if (hex.cityStateId) lines.push(`城邦：${CITY_STATE_MAP[hex.cityStateId].name}（防禦 8）`);
    if (hex.barbarianLetter) lines.push(`蠻族營地 (${hex.barbarianLetter})`);
    if (armies.length) {
      const grouped = Object.entries(armies.reduce((acc, a) => { const n = this.state.players[a.playerId].name; acc[n] = (acc[n] || 0) + 1; return acc; }, {}));
      lines.push(`軍隊：${grouped.map(([n, c]) => `${esc(n)} ×${c}`).join('、')}`);
    }
    if (caravans.length) {
      const grouped = Object.entries(caravans.reduce((acc, c) => { const n = this.state.players[c.playerId].name; acc[n] = (acc[n] || 0) + 1; return acc; }, {}));
      lines.push(`商隊：${grouped.map(([n, c]) => `${esc(n)} ×${c}`).join('、')}`);
    }
    if (canExploreFromHex(this.state, hexKey)) lines.push('首都板塊邊疆（可探索新大陸）');

    tip.innerHTML = `
      <div class="mht-head">
        <b>${hex.isFort ? '古堡壘（森林）' : t.name}</b>
        <span class="mht-diff">${t.isWater ? '水域' : `難度 ${effDiff}`}</span>
      </div>
      ${lines.length ? `<div class="mht-body">${lines.map(l => `<div>${l}</div>`).join('')}</div>` : `<div class="mht-sub">中立無主地 · ${esc(hex.tileName)}</div>`}
    `;
    tip.classList.remove('hidden');

    const sRect = stage.getBoundingClientRect();
    let left = clientX - sRect.left + 16;
    let top = clientY - sRect.top + 16;
    const tipW = tip.offsetWidth || 240;
    const tipH = tip.offsetHeight || 96;
    if (left + tipW > sRect.width - 14) left = clientX - sRect.left - tipW - 16;
    if (top + tipH > sRect.height - 14) top = clientY - sRect.top - tipH - 16;
    tip.style.left = `${Math.max(10, left)}px`;
    tip.style.top = `${Math.max(10, top)}px`;
  }

  hideHexHoverTooltip() {
    document.getElementById('map-hover-tooltip')?.classList.add('hidden');
  }

  renderGameView(autoFit = false, focusHexKey = null) {
    if (!this.state || this.ui.screen !== 'game') return;
    this.updateTopBar();
    this.updateLeftPanel();
    this.updateGamePanels();
    this.updateMapModeBar();
    this.mapRenderer?.render(this.state, { autoFit, focusHexKey });
    this.mapRenderer?.setOverlay(this.computeMapOverlay());
    this.renderModalOnly();
  }

  updateTopBar() {
    const el = document.getElementById('hud-top');
    if (!el || !this.state) return;
    const active = this.state.players[this.state.activePlayerIndex];
    const activeCiv = CIV_MAP[active.civId];
    const dialDef = this.state.ruleset === 'terra-incognita' ? EVENT_DIAL_TI : EVENT_DIAL_BASE;
    const curWedge = dialDef[this.state.eventDialIndex];
    const nextWedge = dialDef[(this.state.eventDialIndex + 1) % dialDef.length];
    const human = this.getHumanPlayer();

    el.innerHTML = `
      <div class="ht-left">
        <button class="btn-icon" data-action="toggle-left" title="收合／展開左側文明列表">☰</button>
        <div class="ht-round"><span class="ht-full-lbl">第 </span><b>${this.state.round}</b><span class="ht-full-lbl"> 回合</span><span class="ht-short-lbl">R</span></div>
        <div class="ht-turn" style="border-color:${active.colorHex}">
          <img class="ht-leader-avatar" src="${ASSET_PATHS.leader(active.civId)}" alt="${esc(activeCiv.leader)}" style="object-position:${activeCiv.portraitPos}" data-fallback-label="${esc(activeCiv.name)}" data-fallback-accent="${activeCiv.accent}"/>
          <span><b>${esc(active.name)}</b>${active.isHuman ? ' 的行動回合' : ' 思考中...'}</span>
        </div>
      </div>

      <div class="ht-center">
        <div class="dial-pill" title="事件盤：${esc(curWedge.label)}｜下一輪：${esc(nextWedge.label)}">
          <span class="dp-icon">${curWedge.icon}</span>
          <span class="dp-text">事件盤：<b>${curWedge.label}</b> <small>→ 下次：${nextWedge.label}</small></span>
        </div>
        <button class="ht-pop-btn" data-action="open-victory-agendas">🏆 <span class="ht-full-lbl">勝利議程 </span><b>${human.victoryTokens.length}/${this.state.requiredVictories}</b></button>
        <button class="ht-pop-btn" data-action="open-wonder-market">🏛️ 奇觀市場</button>
        <div class="tile-stack-pill" title="剩餘未探索地圖板塊">🧭 未知板塊 <b>${this.state.map.tileStack.length}</b></div>
      </div>

      <div class="ht-right">
        <button id="mobile-cloud-pill" class="mobile-cloud-pill" data-action="open-cloud-panel" title="雲端同步狀態">${esc(this.ui.cloudStatusText || getCloudBadgeText())}</button>
        <button class="btn-icon ht-desk-only ${this.ui.showAdvisor ? 'active-pill' : ''}" data-action="toggle-advisor" title="智慧行動建議">💡</button>
        <button class="btn-icon ht-desk-only" data-action="toggle-pref" data-key="bgmMuted" title="切換背景音樂">${this.prefs.bgmMuted ? '🔇' : '🎵'}</button>
        <button class="btn-icon ht-desk-only" data-action="manual-save" title="手動存檔">💾</button>
        <button class="btn-icon ht-desk-only" data-action="open-rules" title="規則速查">📖</button>
        <button class="btn-icon ht-desk-only" data-action="open-settings" title="設定">⚙️</button>
        <button class="btn-ghost btn-sm ht-desk-only ht-fs-btn ${this.ui.browserFullscreen ? 'active-pill' : ''}" data-action="toggle-browser-fullscreen" title="進入／退出真正全螢幕 (Shift+F)">${this.ui.browserFullscreen ? '🗗 退出全螢幕' : '⛶ 全螢幕'}</button>
        <button class="btn-icon ht-desk-only" data-action="toggle-right" title="收合／展開右側檢視面板">◨</button>
        <button class="btn-ghost btn-sm ht-desk-only" data-action="return-home">首頁</button>
      </div>
    `;

    const aiBanner = document.getElementById('ai-banner');
    if (aiBanner) {
      if (!active.isHuman && this.state.phase !== 'game_over') {
        aiBanner.classList.remove('hidden');
        aiBanner.innerHTML = `<img class="ai-banner-avatar" src="${ASSET_PATHS.leader(active.civId)}" alt="${esc(activeCiv.leader)}" style="object-position:${activeCiv.portraitPos}" data-fallback-label="${esc(activeCiv.name)}" data-fallback-accent="${activeCiv.accent}"/><span>正在觀看 <b>${esc(active.name)}</b> 行動...</span> <button class="btn-gold btn-sm" data-action="skip-ai">⏩ 跳過動畫</button>`;
      } else {
        aiBanner.classList.add('hidden');
      }
    }
  }

  updateLeftPanel() {
    const el = document.getElementById('hud-left');
    if (!el || !this.state) return;
    el.innerHTML = `
      <div class="hl-head-row">
        <div class="hl-title">參戰文明（點擊檢視）</div>
        <button class="btn-panel-collapse" data-action="toggle-left" title="收合左側欄">‹</button>
      </div>
      <div class="civ-roster">
        ${this.state.players.map(p => {
          const civ = CIV_MAP[p.civId];
          const cities = getPlayerCities(this.state, p.id);
          const mature = getPlayerMatureCities(this.state, p.id);
          const isAct = p.id === this.state.activePlayerIndex;
          const gov = p.government ? GOVERNMENT_MAP[p.government] : null;
          return `
            <div class="civ-card ${isAct ? 'active-turn' : ''}" style="--pcol:${p.colorHex}" data-action="inspect-civ" data-player-id="${p.id}">
              <div class="cc-head">
                <img class="cc-portrait" src="${ASSET_PATHS.leader(p.civId)}" alt="${esc(civ.leader)}" data-fallback-label="${esc(civ.name)}" data-fallback-accent="${civ.accent}" style="border-color:${p.colorLight};object-position:${civ.portraitPos}"/>
                <div class="cc-names">
                  <b>${esc(civ.name)}</b>
                  <small>${esc(p.name)}</small>
                </div>
                <span class="cc-vp">${p.victoryTokens.length}/${this.state.requiredVictories}🏆</span>
              </div>
              <div class="cc-stats">
                <span title="城市（成熟）">🏙️ ${cities.length}(${mature.length})</span>
                <span title="行政區">⚙️ ${p.districtsBuilt.length}</span>
                <span title="奇觀">🏛️ ${p.wonders.length}</span>
                <span title="科技轉盤">⚗️ ${p.techDial}</span>
              </div>
              <div class="cc-res">
                ${Object.entries(RESOURCES).map(([rId, r]) => `<span>${r.icon}${p.resources[rId] || 0}</span>`).join('')}
                ${p.naturalWonders.length ? `<span class="nw-cnt">✨${p.naturalWonders.length}</span>` : ''}
                ${gov ? `<span class="gov-pill">${gov.icon}${gov.name}</span>` : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>
      <div class="hl-victory-tracker">
        <div class="hl-subhead">
          <span>🏆 勝利目標即時追蹤</span>
          <small>需達 ${this.state.requiredVictories} 枚</small>
        </div>
        ${(this.state.victoryCards || []).map(vcId => {
          const vc = VICTORY_CARD_MAP[vcId];
          if (!vc) return '';
          const human = this.getHumanPlayer();
          return `<div class="vt-card">
            ${vc.agendas.map(ag => {
              const prog = evaluateAgendaProgress(this.state, human.id, ag.id);
              const done = human.victoryTokens.includes(ag.id);
              const pct = prog.target > 0 ? Math.min(100, Math.round((prog.current / prog.target) * 100)) : (done ? 100 : 0);
              return `<div class="vt-row ${done ? 'done' : ''}">
                <div class="vt-top">
                  <span>${done ? '✓ ' : ''}${esc(ag.name)}</span>
                  <b>${prog.current}/${prog.target}</b>
                </div>
                <div class="vt-bar"><div class="vt-fill" style="width:${pct}%"></div></div>
              </div>`;
            }).join('')}
          </div>`;
        }).join('')}
      </div>
    `;
  }

  updateGamePanels() {
    if (!this.state || this.ui.screen !== 'game') return;
    const human = this.getHumanPlayer();
    const activeVm = this.ui.selectedFocusType
      ? buildActionViewModel(this.state, human, this.ui.selectedFocusType, this.ui)
      : null;

    // Right Inspector Panel (Card / Hex + Smart Action Advisor + Collapsible Battle Log Tab)
    const rightEl = document.getElementById('hud-right');
    if (rightEl) {
      let body = '';
      if (this.ui.rightTab === 'log') {
        const logs = [...this.state.log].reverse().slice(0, 60);
        body = `<div class="battle-log-list">
          ${logs.map(l => {
            const m = String(l.text || '').match(/\((-?\d+,-?\d+)\)/);
            const locKey = m && this.state.map.hexes[m[1]] ? m[1] : null;
            return `<div class="log-entry log-${l.type}">
              <span class="le-rnd">R${l.round}</span> <b>${esc(l.actor)}</b>：${esc(l.text)}
              ${locKey ? `<button class="le-loc-btn" data-action="locate-hex" data-hex="${locKey}" title="定位至事件位置">📍</button>` : ''}
            </div>`;
          }).join('')}
        </div>`;
      } else {
        const humanCiv = CIV_MAP[human.civId];
        const isMyTurn = this.state.activePlayerIndex === human.id && !this.state.pending && this.state.phase !== 'game_over';
        const viewingAdvisor = this.ui.panelView === 'advisor' || (!this.ui.selectedFocusType && this.ui.showAdvisor);
        const adviceList = viewingAdvisor && isMyTurn
          ? getSmartActionAdvice(this.state, human.id)
          : [];

        const activeReturnBanner = this.ui.selectedFocusType && this.ui.panelView === 'advisor' ? `
          <div class="active-action-preserve-banner">
            <span>🔒 目前保留進行中行動：<b>${FOCUS_TYPES[this.ui.selectedFocusType].icon} ${FOCUS_TYPES[this.ui.selectedFocusType].name}</b>${this.ui.unitActionTaken ? '（已有單位結算，鎖定中）' : ''}</span>
            <button class="btn-gold btn-sm" data-action="resume-active-action">返回目前行動</button>
          </div>` : '';

        const insights = (viewingAdvisor && this.ui.showAdvisor) ? getStrategicInsights(this.state, human.id) : null;
        const insightsHtml = insights && (insights.nearVictory.length || insights.threats.length || insights.opportunities.length) ? `
          <div class="sab-insights">
            ${insights.threats.map(t => `<div class="sabi-item threat">⚠ ${esc(t)}</div>`).join('')}
            ${insights.nearVictory.map(v => `<div class="sabi-item victory">🏆 ${esc(v)}</div>`).join('')}
            ${insights.opportunities.map(o => `<div class="sabi-item opp">✦ ${esc(o)}</div>`).join('')}
          </div>` : '';
        const advisorHtml = adviceList.length ? `
          <div class="smart-advisor-box">
            <div class="sab-head">
              <span>💡 智慧戰略顧問</span>
              <small>僅用公開可見情報（絕不代操作）</small>
            </div>
            ${insightsHtml}
            ${adviceList.map((rec, i) => {
              const fm = FOCUS_TYPES[rec.focusType];
              const isLockedOther = (this.ui.unitActionTaken || this.ui.activeBonus) && this.ui.selectedFocusType && this.ui.selectedFocusType !== rec.focusType;
              return `
                <button class="sab-item ${isLockedOther ? 'locked-hint' : ''}" style="border-left-color:${fm.color}" data-action="select-focus" data-focus-type="${rec.focusType}">
                  <div class="sab-top">
                    <span>${i === 0 ? '★ 推薦' : '② 備選'} · ${fm.icon} <b>${esc(rec.cardName)}</b></span>
                    <span class="sab-tag">${esc(rec.tag)} · 強度 ${rec.strength}</span>
                  </div>
                  <div class="sab-reason">${esc(rec.reason)}</div>
                </button>`;
            }).join('')}
          </div>` : (this.ui.panelView === 'advisor' ? `<div class="smart-advisor-box"><div class="sab-head"><span>💡 智慧戰術顧問</span></div><p class="insp-hint">目前非你的行動回合或無額外建議。</p></div>` : '');

        let primaryHtml = '';
        if (this.ui.panelView === 'advisor') {
          primaryHtml = activeReturnBanner + advisorHtml;
        } else if (this.ui.selectedFocusType && activeVm) {
          primaryHtml = renderFocusCardInspector(this.state, human, this.ui.selectedFocusType, this.ui, activeVm);
        } else {
          primaryHtml = `<div class="insp-welcome">
              <div class="iw-leader-banner">
                <img class="leader-banner-img" src="${ASSET_PATHS.banner(humanCiv.id)}" alt="${esc(humanCiv.leader)}" style="object-position:${humanCiv.bannerPos}" data-fallback-label="${esc(humanCiv.name)}" data-fallback-accent="${humanCiv.accent}" data-fallback-shape="banner"/>
                <div class="iw-scrim">
                  <div class="iw-civ">${esc(humanCiv.name)} · ${esc(humanCiv.leader)}</div>
                  <small>${esc(humanCiv.abilityName)}</small>
                </div>
              </div>
              <h3>🏛️ 統帥指揮官面板</h3>
              <p>點擊下方 <b>六張焦點卡</b> 之一即可檢視完整能力並進入「行動模式」高亮合法目標；長按或點「🔍 大圖」可左右滑動比較。</p>
              <p class="muted-note">拖曳／雙指縮放 · 快捷鍵 1 / 2 / 3 切換地圖模式。</p>
            </div>${advisorHtml}`;
        }
        const hexHtml = this.ui.selectedHexKey ? renderHexInspector(this.state, this.ui.selectedHexKey) : '';
        body = primaryHtml + hexHtml;
      }

      const snap = this.ui.sheetSnapState || 'collapsed';
      const snapHint = snap === 'collapsed' ? '上拉展開能力' : snap === 'half' ? '半開 · 地圖可操作' : '全開閱讀 · 下拉收合';
      const handleTitle = this.ui.panelView === 'advisor'
        ? `💡 智慧戰術顧問 · ${snapHint}`
        : this.ui.selectedFocusType
          ? `${FOCUS_TYPES[this.ui.selectedFocusType].icon} ${FOCUS_TYPES[this.ui.selectedFocusType].name} · ${snapHint}`
          : `行動與戰況檢視 · ${snapHint}`;
      const prevScrollTop = rightEl.querySelector('.hr-body')?.scrollTop || 0;
      rightEl.innerHTML = `
        <div class="sheet-handle" data-action="toggle-mobile-sheet" title="拖曳或點擊切換三段高度（收合／半開／全開）">
          <span class="sh-pill"></span>
          <div class="sh-row">
            <span class="sh-lbl">${handleTitle}</span>
            <div class="sh-snaps">
              <button class="sh-snap-btn ${snap === 'collapsed' ? 'active' : ''}" data-action="sheet-snap" data-snap="collapsed" title="收合看地圖">收合</button>
              <button class="sh-snap-btn ${snap === 'half' ? 'active' : ''}" data-action="sheet-snap" data-snap="half" title="半開檢視能力">半開</button>
              <button class="sh-snap-btn ${snap === 'expanded' ? 'active' : ''}" data-action="sheet-snap" data-snap="expanded" title="全開詳細閱讀">全開</button>
            </div>
          </div>
        </div>
        <div class="hr-tabs">
          <button class="hr-tab ${this.ui.rightTab === 'inspect' ? 'active' : ''}" data-action="right-tab" data-tab="inspect">🔍 行動與資訊</button>
          <button class="hr-tab ${this.ui.rightTab === 'log' ? 'active' : ''}" data-action="right-tab" data-tab="log">📜 戰況 (${this.state.log.length})</button>
          <button class="btn-panel-collapse hr-collapse" data-action="toggle-right" title="收合右側面板">›</button>
        </div>
        <div class="hr-body">${body}</div>
      `;
      const newBody = rightEl.querySelector('.hr-body');
      if (newBody && prevScrollTop > 0) newBody.scrollTop = prevScrollTop;
    }

    this.updateActionConfirmBar(activeVm);
    this.updateFocusDock();
    if (this.ui.compassOpen) this.updateCompassOverlay();
    this.syncMobileDrawers();
    this.mapRenderer?.setOverlay(this.computeMapOverlay());
  }

  updateCompassOverlay() {
    const el = document.getElementById('civ-compass-overlay');
    if (el) el.innerHTML = this.renderCompassHtml();
  }

  // Civilization Action Compass 2.0 with live game-data summaries on all 9 buttons
  renderCompassHtml() {
    const st = this.state;
    const human = st ? this.getHumanPlayer() : null;
    const isMyTurn = !!(st && human && st.activePlayerIndex === human.id && !st.pending && st.phase !== 'game_over');

    let wonderSub = '奇觀市場';
    if (st && human) {
      const indSl = getPlayerFocusSlot(human, 'industry');
      const eff = indSl ? getEffectiveSlot(st, human.id, 'industry') : null;
      const wOpts = indSl && eff ? getLegalWonderOptions(st, human.id, eff.strength, indSl.card, indSl.slot.tradeTokens, false) : [];
      const buildable = wOpts.filter(w => w.wonder && w.canBuild).length;
      const avail = Object.values(st.wonderMarket || {}).filter(Boolean).length;
      wonderSub = buildable > 0 ? `可建 ${buildable} 座` : `市場 ${avail} 座`;
    }

    let advisorSub = '戰術建議';
    if (st && human && isMyTurn) {
      const top = getSmartActionAdvice(st, human.id)?.[0];
      advisorSub = top ? `推：${FOCUS_TYPES[top.focusType].name}` : '待機';
    } else if (st) {
      advisorSub = '等待回合';
    }

    const cloudSub = (this.ui.cloudStatusText || '').includes('已登入') ? '雲端就緒' : `V${BUILD_VERSION}`;
    const items = [
      { id: 'civs', label: '參戰文明', sub: st ? `${st.players.length} 國對局` : '勢力總覽', svg: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.8 3.1-6 7-6s7 2.2 7 6"/>' },
      { id: 'tech', label: '科技發展', sub: human ? `轉盤 ${human.techDial} 格` : '科技路線', svg: '<path d="M9 3h6M10 3v5l-5 9a2 2 0 0 0 1.7 3h10.6A2 2 0 0 0 19 17l-5-9V3"/>' },
      { id: 'wonders', label: '世界奇觀', sub: wonderSub, svg: '<path d="M3 20h18M5 20V10l7-5 7 5v10M9 20v-6h6v6"/>' },
      { id: 'diplomacy', label: '外交關係', sub: human ? `持有 ${human.diplomacyHeld.length} 張` : '外交條約', svg: '<path d="M8 12l3 3 5-5"/><circle cx="12" cy="12" r="9"/>' },
      { id: 'victory', label: '勝利議程', sub: st && human ? `${human.victoryTokens.length}/${st.requiredVictories} 🏆` : '勝利條件', svg: '<path d="M7 4h10v5a5 5 0 0 1-10 0V4zM12 14v6M8 20h8M4 6h3M17 6h3"/>' },
      { id: 'log', label: '戰況紀錄', sub: st ? `${st.log.length} 則紀錄` : '歷史紀錄', svg: '<path d="M6 4h12v16H6zM9 8h6M9 12h6M9 16h4"/>' },
      { id: 'advisor', label: '戰術顧問', sub: advisorSub, svg: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5V16h8v-2.5A6 6 0 0 0 12 3z"/>' },
      { id: 'rules', label: '規則速查', sub: st?.ruleset === 'base' ? '本體規則' : 'TI 擴充', svg: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5z"/><path d="M8 7h8M8 11h8"/>' },
      { id: 'settings', label: '設定存檔', sub: cloudSub, svg: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1"/>' },
    ];
    return `
      <div class="compass-shell">
        <div class="compass-ring-deco" aria-hidden="true"></div>
        <div class="compass-header">
          <span class="compass-title">✦ 文明行動羅盤 <small>V${BUILD_VERSION}</small></span>
          <button class="compass-close-btn" data-action="toggle-compass" aria-label="關閉羅盤">✕</button>
        </div>
        <div class="compass-grid">
          ${items.map(it => `
            <button class="compass-item" data-action="compass-action" data-target="${it.id}">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${it.svg}</svg>
              <span class="ci-lbl">${it.label}</span>
              <small class="ci-sub">${esc(it.sub)}</small>
            </button>
          `).join('')}
        </div>
        <div class="compass-footer">
          <button class="compass-quick-btn" data-action="compass-action" data-target="save">💾 手動存檔</button>
          <button class="compass-quick-btn" data-action="toggle-focus-bar-mode">🃏 焦點列</button>
          <button class="compass-quick-btn" data-action="toggle-fullscreen">⛶ 地圖專注</button>
          <button class="compass-quick-btn" data-action="compass-action" data-target="home">🏠 首頁</button>
        </div>
      </div>
    `;
  }

  // Persistent 6-Card Focus Dock (in-place DOM update + FLIP slide animation + real rules availability)
  updateFocusDock() {
    const botEl = document.getElementById('hud-bottom');
    if (!botEl || !this.state) return;
    const human = this.getHumanPlayer();
    const strengths = getSlotStrengths(this.state.ruleset);
    const terrainNames = ['', '草原', '丘陵', '森林', '沙漠', '山脈'];
    const isMyTurn = this.state.activePlayerIndex === human.id && !this.state.pending && this.state.phase !== 'game_over';
    const mode = (this.prefs.focusBarMode || 'compact') === 'wide' ? 'wide' : 'compact';

    botEl.dataset.focusMode = mode;

    let dock = botEl.querySelector('.focus-bar-dock');
    const prevRects = new Map();
    const prevOrder = new Map();
    if (dock) {
      dock.querySelectorAll('.focus-slot-card').forEach((cardEl) => {
        prevRects.set(cardEl.dataset.focusType, cardEl.getBoundingClientRect());
        prevOrder.set(cardEl.dataset.focusType, Number(cardEl.dataset.slotIdx ?? -1));
      });
    } else {
      botEl.innerHTML = `
        <div class="focus-bar-dock" data-mode="${mode}"></div>
        <button class="focus-mode-toggle" data-action="toggle-focus-bar-mode" title="切換六卡同時總覽／橫向大卡模式">${mode === 'compact' ? '大卡' : '六卡'}</button>
      `;
      dock = botEl.querySelector('.focus-bar-dock');
    }

    dock.dataset.mode = mode;
    const toggleBtn = botEl.querySelector('.focus-mode-toggle');
    if (toggleBtn) toggleBtn.textContent = mode === 'compact' ? '大卡' : '六卡';

    const existingByType = new Map();
    dock.querySelectorAll('.focus-slot-card').forEach(el => existingByType.set(el.dataset.focusType, el));

    let orderChanged = false;
    human.focusRow.forEach((sl, idx) => {
      if (prevOrder.has(sl.type) && prevOrder.get(sl.type) !== idx) orderChanged = true;
      const card = FOCUS_CARD_MAP[sl.cardId];
      const tMeta = FOCUS_TYPES[sl.type];
      const slotNum = strengths[idx];
      const isBonusCard = this.ui.activeBonus?.focusType === sl.type;
      const boOverride = isBonusCard ? (this.ui.activeBonus.overrideSlotIndex ?? null) : null;
      const eff = getEffectiveSlot(this.state, human.id, sl.type, boOverride);
      const avail = evaluateFocusCardAvailability(this.state, human, sl.type, this.ui);
      const selected = this.ui.selectedFocusType === sl.type;
      const hasGov = human.government && GOVERNMENT_MAP[human.government]?.focusType === sl.type;
      const parkedArmies = sl.type === 'military' ? human.armies.filter(a => !a.hexKey).length : 0;
      const parkedCaravans = sl.type === 'economy' ? human.caravans.filter(c => !c.hexKey).length : 0;

      let btn = existingByType.get(sl.type);
      if (!btn) {
        btn = document.createElement('button');
        btn.className = 'focus-slot-card';
        btn.dataset.action = 'select-focus';
        btn.dataset.focusType = sl.type;
        dock.appendChild(btn);
      }

      btn.dataset.slotIdx = String(idx);
      btn.dataset.availStatus = avail.status;
      btn.title = `${card.name}（${avail.statusLabel}）· 點擊檢視能力，長按開啟大圖`;
      btn.style.setProperty('--fcol', tMeta.color);
      btn.style.setProperty('--fbg', tMeta.bg);
      btn.style.setProperty('--fart', `url('${ASSET_PATHS.focus(sl.type)}')`);

      const statusCls = avail.status === 'empty_reset' ? 'status-empty-reset'
        : avail.status === 'needs_tokens' ? 'status-needs-tokens'
        : avail.status === 'locked' ? 'status-locked' : '';
      btn.className = `focus-slot-card ${selected ? 'selected' : ''} ${isBonusCard ? 'bonus-active' : ''} ${isMyTurn ? 'interactive' : ''} ${statusCls}`;

      const baseNum = isBonusCard && boOverride === 0 ? 1 : slotNum;
      const bonusDelta = eff.strength - baseNum;
      const strText = bonusDelta > 0 ? `${baseNum}+${bonusDelta}` : `${baseNum}`;

      btn.innerHTML = `
        <div class="fsc-art-bg"></div>
        <div class="fsc-slot-bar">
          <span class="fsc-slot-num">${strText}</span>
          <span class="fsc-terrain">${terrainNames[baseNum]}</span>
          <span class="fsc-lvl">${ROMAN[card.level]}</span>
        </div>
        <div class="fsc-main">
          <span class="fsc-icon">${tMeta.icon}</span>
          <div class="fsc-titles">
            <b>${esc(card.name)}</b>
            <small>${tMeta.name}${card.unique ? ' ★' : ''}${isMyTurn && avail.legalCount > 0 ? ` · 合法 ${avail.legalCount}` : ''}</small>
          </div>
        </div>
        <div class="fsc-quick-summary">${esc(getFocusCardQuickSummary(this.state, human, sl.type, avail))}</div>
        <div class="fsc-tokens">
          ${isBonusCard ? `<span class="tok-pill bonus">✦追加</span>` : ''}
          ${sl.tradeTokens > 0 ? `<span class="tok-pill gold">💰${sl.tradeTokens}</span>` : ''}
          ${hasGov ? `<span class="tok-pill gov">🏛>></span>` : ''}
          ${sl.cityStateTokens.length ? `<span class="tok-pill cs">🏛${sl.cityStateTokens.length}</span>` : ''}
          ${parkedArmies > 0 ? `<span class="tok-pill unit">🚩${parkedArmies}</span>` : ''}
          ${parkedCaravans > 0 ? `<span class="tok-pill unit">🐪${parkedCaravans}</span>` : ''}
          ${avail.shortBadge ? `<span class="tok-pill status-tag tag-${avail.status}">${avail.shortBadge}</span>` : ''}
        </div>
      `;

      if (dock.children[idx] !== btn) {
        dock.appendChild(btn);
      }
    });

    // Smooth FLIP slide animation when focus cards shift positions after action settlement
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (orderChanged && !reducedMotion && prevRects.size === 6) {
      dock.querySelectorAll('.focus-slot-card').forEach((cardEl) => {
        const oldR = prevRects.get(cardEl.dataset.focusType);
        if (!oldR) return;
        const newR = cardEl.getBoundingClientRect();
        const dx = oldR.left - newR.left;
        if (Math.abs(dx) > 2) {
          cardEl.style.transition = 'none';
          cardEl.style.transform = `translateX(${dx.toFixed(1)}px)`;
          requestAnimationFrame(() => {
            cardEl.style.transition = 'transform 0.38s cubic-bezier(0.22, 1, 0.36, 1)';
            cardEl.style.transform = '';
            setTimeout(() => { cardEl.style.transition = ''; }, 400);
          });
        }
      });
    }
  }

  // Sticky Contextual Action Confirmation Bar consuming shared Action View Model
  updateActionConfirmBar(prebuiltVm = null) {
    this.updateActionGuidanceBar(prebuiltVm);
    const bar = document.getElementById('action-confirm-bar');
    if (!bar || !this.state) return;
    const human = this.getHumanPlayer();
    const isMyTurn = this.state.activePlayerIndex === human.id && !this.state.pending && this.state.phase !== 'game_over';

    // Interactive Explore Tile Placement Bar (Mobile tap-rotate & Desktop click-rotate)
    if (isMyTurn && this.ui.exploreDraft) {
      const d = this.ui.exploreDraft;
      const cur = d.placements[d.placementIndex];
      bar.classList.remove('hidden');
      bar.innerHTML = `
        <div class="acb-left">
          <span class="acb-badge" style="border-color:#38bdf8;color:#7dd3fc">🧭 探索新板塊</span>
          <span class="acb-info">合法方案 <b>${d.placementIndex + 1} / ${d.placements.length}</b>（面 ${cur.side} · 旋轉 ${cur.rot * 60}°）</span>
        </div>
        <div class="acb-actions">
          <button class="acb-btn ghost" data-action="rotate-explore" data-delta="-1" title="向左旋轉／上一合法位置">◀ 左旋</button>
          <button class="acb-btn ghost" data-action="rotate-explore" data-delta="1" title="向右旋轉／下一合法位置">右旋 ▶</button>
          <button class="acb-btn ghost" data-action="cancel-explore-place">取消</button>
          <button class="acb-btn primary" data-action="confirm-explore-place">✓ 確認放置</button>
        </div>
      `;
      this.syncBottomDockMetrics();
      return;
    }

    const ft = this.ui.selectedFocusType;
    if (!isMyTurn || !ft) {
      bar.classList.add('hidden');
      bar.innerHTML = '';
      this.syncBottomDockMetrics();
      return;
    }

    const vm = prebuiltVm || buildActionViewModel(this.state, human, ft, this.ui);
    if (!vm) { bar.classList.add('hidden'); return; }

    const renderBtn = (b) => {
      const attrs = b.data ? Object.entries(b.data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ') : '';
      return `<button class="acb-btn ${b.tone || 'ghost'}" data-action="${b.action}" ${attrs} ${b.disabled ? 'disabled' : ''}>${esc(b.label)}</button>`;
    };

    const cancelOrSkipBtn = vm.canCancel
      ? `<button class="acb-btn ghost" data-action="cancel-action">${vm.activeBonus ? '略過追加' : '取消'}</button>`
      : '';

    const secBtnsHtml = vm.secondaryBtns.map(renderBtn).join('');
    const priBtnHtml = vm.primaryBtn ? renderBtn(vm.primaryBtn) : '';

    bar.classList.remove('hidden');
    bar.innerHTML = `
      <div class="acb-left">
        <span class="acb-badge" style="border-color:${vm.typeMeta.color};color:${vm.typeMeta.color}">【${vm.typeMeta.name} ${ROMAN[vm.card.level]}｜強度 ${vm.eff.strength}】</span>
        <span class="acb-info">${vm.confirmInfoHtml}</span>
      </div>
      <div class="acb-actions">
        <button class="acb-btn ghost acb-detail-btn" data-action="sheet-snap" data-snap="${this.ui.sheetSnapState === 'collapsed' ? 'half' : 'collapsed'}" title="展開／收合卡牌能力與費用">詳情</button>
        ${cancelOrSkipBtn}
        ${secBtnsHtml}
        ${priBtnHtml}
      </div>
    `;
    this.syncBottomDockMetrics();
  }

  renderModalOnly() {
    const layer = document.getElementById('civ-modal-layer');
    if (!layer) return;

    // Priority 1: Victory Overlay
    if (this.ui.screen === 'game' && this.state?.winner && !this.ui.modal) {
      layer.innerHTML = renderGameOverOverlay(this.state);
      return;
    }

    // Priority 2: Required Pending Gameplay Decision (Tech Upgrade / Government / Wonder Bonus)
    if (this.ui.screen === 'game' && this.state?.pending && !this.ui.modal) {
      if (this.state.pending.type === 'tech_upgrade') {
        layer.innerHTML = renderTechUpgradeModal(this.state, this.state.pending);
        return;
      }
      if (this.state.pending.type === 'government') {
        layer.innerHTML = renderGovernmentModal(this.state, this.state.pending);
        return;
      }
      if (this.state.pending.type === 'wonder_bonus') {
        layer.innerHTML = renderWonderBonusModal(this.state, this.state.pending);
        return;
      }
    }

    if (!this.ui.modal) {
      layer.innerHTML = '';
      return;
    }

    const m = this.ui.modal;
    let html = '';
    if (m.type === 'setup') html = renderSetupModal(this.ui.setupDraft);
    else if (m.type === 'continue') html = renderContinueModal();
    else if (m.type === 'solo') html = renderSoloModal();
    else if (m.type === 'civilopedia') html = renderCivilopediaModal(m.tab);
    else if (m.type === 'wonders') html = renderWondersGalleryModal(m.era, m.wtype);
    else if (m.type === 'rules') html = renderRulesModal();
    else if (m.type === 'history') html = renderHistoryModal();
    else if (m.type === 'settings') html = renderSettingsModal(this.prefs, { install: this.pwa?.getInstallState(), update: this.pwa?.getUpdateInfo() });
    else if (m.type === 'victory-agendas') html = renderVictoryAgendasModal(this.state);
    else if (m.type === 'wonder-market') html = renderWonderMarketModal(this.state);
    else if (m.type === 'civ-detail') html = renderCivDetailModal(this.state, m.playerId);
    else if (m.type === 'lightbox') html = renderCardLightboxModal(m.cardId, this.getHumanPlayer(), m.navList);
    layer.innerHTML = html;
  }

  // Atmospheric golden astrolabe & cartography compass background animation on Home Screen
  startHomeCanvas() {
    const canvas = document.getElementById('home-bg-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
    resize();

    const particles = Array.from({ length: 48 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: 1 + Math.random() * 2.2,
      vy: -0.15 - Math.random() * 0.35,
      a: 0.2 + Math.random() * 0.55,
    }));

    let angle = 0;
    const tick = () => {
      if (this.ui.screen !== 'home') return;
      const w = canvas.width, h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Astrolabe brass rings
      const cx = w * 0.68, cy = h * 0.5;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = 'rgba(212, 175, 92, 0.14)';
      ctx.lineWidth = 1.4;
      [180, 270, 380, 490].forEach((rad, i) => {
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.save();
        ctx.rotate(angle * (i % 2 === 0 ? 1 : -0.6));
        for (let k = 0; k < 12; k++) {
          const a = (k * Math.PI) / 6;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * (rad - 8), Math.sin(a) * (rad - 8));
          ctx.lineTo(Math.cos(a) * (rad + 8), Math.sin(a) * (rad + 8));
          ctx.stroke();
        }
        ctx.restore();
      });
      ctx.restore();

      // Drifting golden embers
      for (const p of particles) {
        p.y += p.vy;
        if (p.y < -10) { p.y = h + 10; p.x = Math.random() * w; }
        ctx.fillStyle = `rgba(245, 204, 110, ${p.a})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      angle += 0.0012;
      this.homeAnimId = requestAnimationFrame(tick);
    };
    tick();
  }
}
