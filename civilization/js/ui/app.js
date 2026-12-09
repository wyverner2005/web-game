// Main Desktop Application Controller — Civilization: A New Dawn — Terra Incognita

import { CIV_MAP } from '../data/civilizations.js';
import { FOCUS_TYPES, FOCUS_CARD_MAP } from '../data/focus-cards.js';
import { WONDER_MAP } from '../data/wonders.js';
import {
  RESOURCES, GOVERNMENT_MAP, EVENT_DIAL_TI, EVENT_DIAL_BASE,
  VICTORY_CARD_MAP, DISTRICT_MAP,
} from '../data/cards-extra.js';
import { createNewGameState } from '../engine/state.js';
import {
  getSlotStrengths, getEffectiveSlot, getPlayerFocusSlot, getPlayerCities,
  getPlayerMatureCities, getPlayerCapitalHex, getLegalCultureTargets,
  getLegalCityTargets, getLegalDistrictTargets, getLegalReinforceTargets,
  getLegalCaravanMoves, getLegalArmyMoves, getBaseMilitaryAttackTargets,
  isLegalControlTokenSpace, isLegalCitySpace,
  resolveCultureAction, resolveScienceAction, applyTechUpgradeChoice,
  resolveIndustryCityAction, resolveIndustryWonderAction,
  resolveGrowthDistrictAction, resolveGrowthReinforceAction,
  resolveCaravanMove, resolveArmyMoveAndCombat, resolveGovernmentChoice,
  resetFocusCard, endPlayerTurn, evaluateAgendaProgress, pushLog,
} from '../engine/rules.js';
import { executeAITurn } from '../engine/ai.js';
import {
  loadPrefs, savePrefs, saveAutoGame, loadAutoGame, saveManualSlot,
  listManualSlots, deleteManualSlot, recordMatchHistory,
  exportAllDataJSON, importAllDataJSON,
} from '../services/storage.js';
import { initGameCloud } from '../services/cloud.js';
import { audioEngine } from '../services/audio.js';
import { WorldMapRenderer } from './map-renderer.js';
import { renderFocusCardInspector, renderHexInspector, renderCardLightboxModal } from './inspector.js';
import {
  renderHomeScreen, renderSetupModal, renderContinueModal, renderSoloModal,
  renderCivilopediaModal, renderWondersGalleryModal, renderRulesModal,
  renderHistoryModal, renderSettingsModal, renderTechUpgradeModal,
  renderGovernmentModal, renderVictoryAgendasModal, renderWonderMarketModal,
  renderCivDetailModal, renderGameOverOverlay,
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
      rightTab: 'inspect', // 'inspect' | 'log'
      leftCollapsed: false,
      toast: null,
      setupDraft: {
        ruleset: 'terra-incognita',
        peaceful: false,
        aiCount: 2,
        difficulty: 'normal',
        playerCiv: 'china',
        handicap: false,
      },
    };

    this.applyPrefs();
    this.bindGlobalEvents();
    this.render();
    this.initCloud();
  }

  applyPrefs() {
    document.documentElement.style.setProperty('--base-font-size', `${this.prefs.fontSize}px`);
    audioEngine.setPrefs(this.prefs);
    if (this.mapRenderer) {
      this.mapRenderer.showCoords = !!this.prefs.showCoords;
    }
  }

  async initCloud() {
    this.cloudPanel = await initGameCloud({
      isHome: () => this.ui.screen === 'home',
      onBlocked: () => this.clearAITimer(),
      onAccountOrAdopt: (type) => {
        this.clearAITimer();
        if (type === 'account') {
          this.state = null;
          this.ui.screen = 'home';
          this.ui.modal = null;
        } else if (type === 'adopt' && this.ui.screen === 'game') {
          const loaded = loadAutoGame();
          if (loaded) this.state = loaded;
        }
        this.render();
      },
    });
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
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      this.handleAction(btn.dataset.action, btn.dataset, btn);
    });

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

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.ui.modal) {
        this.ui.modal = null;
        this.renderModalOnly();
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
        const navList = human ? human.focusRow.map(s => s.cardId) : [];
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
        if (this.state && this.state.phase !== 'game_over') saveAutoGame(this.state);
        this.ui.screen = 'home';
        this.ui.modal = null;
        this.render();
        this.cloudPanel?.refresh();
        return;

      // === SETUP & LAUNCH ===
      case 'setup-set': {
        const d = this.ui.setupDraft;
        if (ds.key === 'mode') {
          if (ds.val === 'ti') { d.ruleset = 'terra-incognita'; d.peaceful = false; }
          else if (ds.val === 'ti-peace') { d.ruleset = 'terra-incognita'; d.peaceful = true; }
          else { d.ruleset = 'base'; d.peaceful = false; d.aiCount = Math.min(3, d.aiCount); if (CIV_MAP[d.playerCiv]?.set !== 'base') d.playerCiv = 'rome'; }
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
        this.prefs.showMinimap = !this.prefs.showMinimap;
        savePrefs(this.prefs);
        document.querySelector('.minimap-box')?.classList.toggle('hidden', !this.prefs.showMinimap);
        return;
      case 'toggle-left':
        this.ui.leftCollapsed = !this.ui.leftCollapsed;
        document.querySelector('.hud-left')?.classList.toggle('collapsed', this.ui.leftCollapsed);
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
        this.updateGamePanels();
        return;
      case 'pick-district':
        this.ui.districtType = ds.dist;
        this.updateGamePanels();
        return;
      case 'pick-unit':
        this.ui.activeUnitIndex = Number(ds.idx);
        this.ui.previewHex = null;
        this.updateGamePanels();
        return;
      case 'clear-multi':
        this.ui.multiSelected = [];
        this.updateGamePanels();
        return;
      case 'resolve-empty': {
        const p = this.getHumanPlayer();
        resetFocusCard(this.state, p.id, this.ui.selectedFocusType);
        pushLog(this.state, p.name, 'info', `空放並重置【${FOCUS_TYPES[this.ui.selectedFocusType].name}】焦點卡。`);
        this.finishHumanTurn();
        return;
      }
      case 'confirm-culture': {
        const p = this.getHumanPlayer();
        const res = resolveCultureAction(this.state, p.id, {
          targets: this.ui.multiSelected,
          tradeTokensSpent: this.ui.tradeSpend,
          useCityStateToken: this.ui.useCS,
        });
        audioEngine.playSFX('expand');
        this.mapRenderer?.triggerEffect('expand', res.placed);
        this.finishHumanTurn();
        return;
      }
      case 'confirm-science': {
        const p = this.getHumanPlayer();
        const res = resolveScienceAction(this.state, p.id, {
          tradeTokensSpent: this.ui.tradeSpend,
          useCityStateToken: this.ui.useCS,
        });
        audioEngine.playSFX('tech');
        if (res.milestonesTriggered.length > 0) {
          this.state.pending = { type: 'tech_upgrade', playerId: p.id, levels: [...res.milestonesTriggered] };
          this.renderGameView();
          return;
        }
        this.finishHumanTurn();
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
          this.finishHumanTurn();
        } else {
          this.renderGameView();
        }
        return;
      }
      case 'choose-government': {
        const pend = this.state.pending;
        if (!pend || pend.type !== 'government') return;
        if (ds.focusType) resolveGovernmentChoice(this.state, pend.playerId, ds.focusType);
        this.state.pending = null;
        this.renderGameView();
        this.scheduleAIIfNeeded();
        return;
      }
      case 'confirm-city': {
        const p = this.getHumanPlayer();
        const res = resolveIndustryCityAction(this.state, p.id, { targetHexKey: ds.hex });
        if (!res.ok) { audioEngine.playSFX('error'); this.showToast(res.reason, 'error'); return; }
        audioEngine.playSFX('build_city');
        this.mapRenderer?.triggerEffect('build_city', [ds.hex]);
        this.finishHumanTurn();
        return;
      }
      case 'build-wonder': {
        const p = this.getHumanPlayer();
        const res = resolveIndustryWonderAction(this.state, p.id, {
          wonderType: ds.wonderType,
          tradeTokensSpent: this.ui.tradeSpend,
          useCityStateToken: this.ui.useCS,
        });
        if (!res.ok) { audioEngine.playSFX('error'); this.showToast(res.reason, 'error'); return; }
        audioEngine.playSFX('wonder');
        this.mapRenderer?.triggerEffect('build_wonder', [res.cityHexKey]);
        this.finishHumanTurn();
        return;
      }
      case 'confirm-district': {
        const p = this.getHumanPlayer();
        const res = resolveGrowthDistrictAction(this.state, p.id, {
          targetHexKey: ds.hex,
          districtType: ds.dist,
          tradeTokensSpent: this.ui.tradeSpend,
          useCityStateToken: this.ui.useCS,
        });
        if (!res.ok) { audioEngine.playSFX('error'); this.showToast(res.reason, 'error'); return; }
        audioEngine.playSFX('district');
        this.mapRenderer?.triggerEffect('build_district', [ds.hex]);
        this.finishHumanTurn();
        return;
      }
      case 'confirm-reinforce': {
        const p = this.getHumanPlayer();
        const res = resolveGrowthReinforceAction(this.state, p.id, {
          reinforceKeys: this.ui.multiSelected,
          tradeTokensSpent: this.ui.tradeSpend,
          useCityStateToken: this.ui.useCS,
        });
        audioEngine.playSFX('expand');
        this.mapRenderer?.triggerEffect('reinforce', res.reinforced);
        this.finishHumanTurn();
        return;
      }
      case 'confirm-caravan':
      case 'confirm-caravan-explore': {
        const p = this.getHumanPlayer();
        const isExp = action === 'confirm-caravan-explore';
        const res = resolveCaravanMove(this.state, p.id, this.ui.activeUnitIndex, {
          targetHexKey: ds.hex,
          explore: isExp,
        });
        if (!res.ok) { audioEngine.playSFX('error'); this.showToast(res.reason, 'error'); return; }
        audioEngine.playSFX(isExp ? 'explore' : 'expand');
        this.mapRenderer?.triggerEffect(isExp ? 'explore' : 'trade', isExp ? res.placedKeys : [ds.hex]);
        this.ui.unitActionTaken = true;
        this.ui.previewHex = null;
        // Auto-select next unmoved caravan if any
        const nextIdx = p.caravans.findIndex(c => !c.movedThisTurn);
        if (nextIdx !== -1) {
          this.ui.activeUnitIndex = nextIdx;
          this.renderGameView();
        } else {
          resetFocusCard(this.state, p.id, 'economy');
          this.finishHumanTurn();
        }
        return;
      }
      case 'finish-economy': {
        const p = this.getHumanPlayer();
        resetFocusCard(this.state, p.id, 'economy');
        this.finishHumanTurn();
        return;
      }
      case 'confirm-army-move':
      case 'confirm-army-explore':
      case 'confirm-army-attack': {
        const p = this.getHumanPlayer();
        const isExp = action === 'confirm-army-explore';
        const mil = getPlayerFocusSlot(p, 'military');
        const eff = getEffectiveSlot(this.state, p.id, 'military');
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
          resetFocusCard(this.state, p.id, 'military');
          this.finishHumanTurn();
        }
        return;
      }
      case 'finish-military': {
        const p = this.getHumanPlayer();
        resetFocusCard(this.state, p.id, 'military');
        this.finishHumanTurn();
        return;
      }
    }
  }

  getHumanPlayer() {
    if (!this.state) return null;
    return this.state.players.find(p => p.isHuman) || this.state.players[0];
  }

  startMatch(newState, saveNow = true) {
    this.clearAITimer();
    this.state = newState;
    this.ui.screen = 'game';
    this.ui.modal = null;
    this.resetTurnUI();
    if (saveNow) saveAutoGame(this.state);
    this.render();
    setTimeout(() => this.mapRenderer?.fitAll(), 60);
    this.scheduleAIIfNeeded();
  }

  resetTurnUI() {
    this.ui.selectedFocusType = null;
    this.ui.previewHex = null;
    this.ui.multiSelected = [];
    this.ui.subMode = null;
    this.ui.districtType = null;
    this.ui.tradeSpend = 0;
    this.ui.useCS = false;
    this.ui.activeUnitIndex = 0;
    this.ui.unitActionTaken = false;
  }

  selectFocusCard(focusType) {
    if (this.ui.unitActionTaken && this.ui.selectedFocusType && this.ui.selectedFocusType !== focusType) {
      this.showToast('請先完成目前的商隊／軍隊行動並重置焦點卡。', 'warn');
      return;
    }
    this.ui.selectedFocusType = focusType;
    this.ui.rightTab = 'inspect';
    this.ui.previewHex = null;
    this.ui.multiSelected = [];
    this.ui.subMode = focusType === 'industry' ? 'city' : focusType === 'growth' ? 'district' : null;
    this.ui.tradeSpend = 0;
    this.ui.useCS = false;
    this.ui.activeUnitIndex = 0;
    this.updateGamePanels();
  }

  onMapHexClick(hexKey) {
    this.ui.selectedHexKey = hexKey;
    const p = this.getHumanPlayer();
    const isMyTurn = this.state.activePlayerIndex === p.id && !this.state.pending && this.state.phase !== 'game_over';

    if (!isMyTurn || !this.ui.selectedFocusType) {
      this.updateGamePanels();
      return;
    }

    const ft = this.ui.selectedFocusType;
    const sl = getPlayerFocusSlot(p, ft);
    const eff = getEffectiveSlot(this.state, p.id, ft);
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
        audioEngine.playSFX('error');
        this.showToast('商隊無法抵達此格（超出步數、地形難度過高或有蠻族阻擋）。', 'error');
        return;
      }
      this.ui.previewHex = hexKey;
    } else if (ft === 'military') {
      const moves = this.state.ruleset === 'terra-incognita'
        ? getLegalArmyMoves(this.state, p.id, this.ui.activeUnitIndex, eff.strength, card)
        : { reachable: getBaseMilitaryAttackTargets(this.state, p.id, card), attackKeys: getBaseMilitaryAttackTargets(this.state, p.id, card), getPath: () => null };
      if (!moves.reachable.includes(hexKey)) {
        audioEngine.playSFX('error');
        this.showToast('軍隊無法抵達此格（超出移動範圍或地形難度過高）。', 'error');
        return;
      }
      this.ui.previewHex = hexKey;
    }

    this.updateGamePanels();
  }

  computeMapOverlay() {
    const empty = { legalKeys: [], attackKeys: [], exploreKeys: [], selectedKey: this.ui.selectedHexKey, multiSelected: this.ui.multiSelected, previewPath: null };
    if (!this.state) return empty;
    const p = this.getHumanPlayer();
    if (!p || this.state.activePlayerIndex !== p.id || !this.ui.selectedFocusType || this.state.phase === 'game_over') {
      return empty;
    }

    const ft = this.ui.selectedFocusType;
    const sl = getPlayerFocusSlot(p, ft);
    const eff = getEffectiveSlot(this.state, p.id, ft);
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
    if (this.ui.screen === 'home') {
      this.root.innerHTML = `${renderHomeScreen()}<div id="civ-modal-layer"></div><div id="civ-toast" class="civ-toast"></div>`;
      this.startHomeCanvas();
      this.renderModalOnly();
      this.cloudPanel?.refresh();
      return;
    }

    // Desktop Game Layout (Central Map ~70% + Slim Left/Right + Fixed Bottom 6 Focus Cards)
    this.root.innerHTML = `
      <div class="game-shell">
        <header id="hud-top" class="hud-top"></header>
        <div class="game-workspace">
          <aside id="hud-left" class="hud-left ${this.ui.leftCollapsed ? 'collapsed' : ''}"></aside>
          <main class="map-stage">
            <div id="world-map-mount" class="world-map-mount"></div>
            <div class="map-floating-tools">
              <button data-action="map-zoom-in" title="放大">＋</button>
              <button data-action="map-zoom-out" title="縮小">－</button>
              <button data-action="map-fit" title="全局檢視">🌐</button>
              <button data-action="map-center-cap" title="定位首都">👑</button>
              <button data-action="toggle-coords" title="顯示座標">#</button>
              <button data-action="toggle-minimap" title="小地圖">🗺</button>
            </div>
            <div class="minimap-box ${this.prefs.showMinimap ? '' : 'hidden'}">
              <canvas id="world-minimap" width="188" height="122"></canvas>
            </div>
            <div id="ai-banner" class="ai-banner hidden"></div>
          </main>
          <aside id="hud-right" class="hud-right"></aside>
        </div>
        <footer id="hud-bottom" class="hud-bottom"></footer>
      </div>
      <div id="civ-modal-layer"></div>
      <div id="civ-toast" class="civ-toast"></div>
    `;

    this.mapRenderer = new WorldMapRenderer(
      document.getElementById('world-map-mount'),
      document.getElementById('world-minimap'),
      {
        onHexClick: (k) => this.onMapHexClick(k),
        onHexDoubleClick: (k) => this.showToast(`已定位至 (${k})`),
      }
    );
    this.mapRenderer.showCoords = !!this.prefs.showCoords;
    this.renderGameView(true);
  }

  renderGameView(autoFit = false) {
    if (!this.state || this.ui.screen !== 'game') return;
    this.updateTopBar();
    this.updateLeftPanel();
    this.updateGamePanels();
    this.mapRenderer?.render(this.state, { autoFit });
    this.mapRenderer?.setOverlay(this.computeMapOverlay());
    this.renderModalOnly();
  }

  updateTopBar() {
    const el = document.getElementById('hud-top');
    if (!el || !this.state) return;
    const active = this.state.players[this.state.activePlayerIndex];
    const dialDef = this.state.ruleset === 'terra-incognita' ? EVENT_DIAL_TI : EVENT_DIAL_BASE;
    const curWedge = dialDef[this.state.eventDialIndex];
    const nextWedge = dialDef[(this.state.eventDialIndex + 1) % dialDef.length];
    const human = this.getHumanPlayer();

    el.innerHTML = `
      <div class="ht-left">
        <button class="btn-icon" data-action="toggle-left" title="收合／展開文明列表">☰</button>
        <div class="ht-round">第 <b>${this.state.round}</b> 回合</div>
        <div class="ht-turn" style="border-color:${active.colorHex}">
          <img class="ht-leader-avatar" src="${CIV_MAP[active.civId].portrait}" alt="${esc(CIV_MAP[active.civId].leader)}"/>
          <span><b>${esc(active.name)}</b>${active.isHuman ? ' 的行動回合' : ' 思考中...'}</span>
        </div>
      </div>

      <div class="ht-center">
        <div class="dial-pill" title="下一輪事件：${esc(nextWedge.label)} — ${esc(nextWedge.desc)}">
          <span class="dp-icon">${curWedge.icon}</span>
          <span>事件盤：<b>${curWedge.label}</b> <small>→ 下次：${nextWedge.label}</small></span>
        </div>
        <button class="ht-pop-btn" data-action="open-victory-agendas">🏆 勝利議程 <b>${human.victoryTokens.length}/${this.state.requiredVictories}</b></button>
        <button class="ht-pop-btn" data-action="open-wonder-market">🏛️ 奇觀市場</button>
        <div class="tile-stack-pill" title="剩餘未探索地圖板塊">🧭 未知板塊 <b>${this.state.map.tileStack.length}</b></div>
      </div>

      <div class="ht-right">
        <button class="btn-icon" data-action="toggle-pref" data-key="bgmMuted" title="切換背景音樂">${this.prefs.bgmMuted ? '🔇' : '🎵'}</button>
        <button class="btn-icon" data-action="manual-save" title="手動存檔">💾</button>
        <button class="btn-icon" data-action="open-rules" title="規則速查">📖</button>
        <button class="btn-icon" data-action="open-settings" title="設定">⚙️</button>
        <button class="btn-ghost btn-sm" data-action="return-home">首頁</button>
      </div>
    `;

    const aiBanner = document.getElementById('ai-banner');
    if (aiBanner) {
      if (!active.isHuman && this.state.phase !== 'game_over') {
        aiBanner.classList.remove('hidden');
        aiBanner.innerHTML = `<img class="ai-banner-avatar" src="${CIV_MAP[active.civId].portrait}" alt=""/><span>🤖 正在觀看 <b>${esc(active.name)}</b> 行動...</span> <button class="btn-gold btn-sm" data-action="skip-ai">⏩ 跳過動畫</button>`;
      } else {
        aiBanner.classList.add('hidden');
      }
    }
  }

  updateLeftPanel() {
    const el = document.getElementById('hud-left');
    if (!el || !this.state) return;
    el.innerHTML = `
      <div class="hl-title">參戰文明（點擊檢視）</div>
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
                <img class="cc-portrait" src="${civ.portrait}" alt="${esc(civ.leader)}" style="border-color:${p.colorLight}"/>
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
    `;
  }

  updateGamePanels() {
    if (!this.state || this.ui.screen !== 'game') return;
    const human = this.getHumanPlayer();

    // Right Inspector Panel (Card / Hex + Collapsible Battle Log Tab)
    const rightEl = document.getElementById('hud-right');
    if (rightEl) {
      let body = '';
      if (this.ui.rightTab === 'log') {
        const logs = [...this.state.log].reverse().slice(0, 60);
        body = `<div class="battle-log-list">
          ${logs.map(l => `<div class="log-entry log-${l.type}"><span class="le-rnd">R${l.round}</span> <b>${esc(l.actor)}</b>：${esc(l.text)}</div>`).join('')}
        </div>`;
      } else {
        const humanCiv = CIV_MAP[human.civId];
        const focusHtml = this.ui.selectedFocusType
          ? renderFocusCardInspector(this.state, human, this.ui.selectedFocusType, this.ui)
          : `<div class="insp-welcome">
              <div class="iw-leader-banner" style="background-image:url('${humanCiv.banner}')">
                <div class="iw-scrim">
                  <div class="iw-civ">${esc(humanCiv.name)} · ${esc(humanCiv.leader)}</div>
                  <small>${esc(humanCiv.abilityName)}</small>
                </div>
              </div>
              <h3>🏛️ 統帥指揮官面板</h3>
              <p>點擊下方 <b>六張焦點卡</b> 之一來檢視能力、行動強度並在地圖上高亮所有合法目標！</p>
              <p class="muted-note">拖曳地圖平移 · 滾輪縮放 · 雙擊城市快速定位。</p>
            </div>`;
        const hexHtml = this.ui.selectedHexKey ? renderHexInspector(this.state, this.ui.selectedHexKey) : '';
        body = focusHtml + hexHtml;
      }

      rightEl.innerHTML = `
        <div class="hr-tabs">
          <button class="hr-tab ${this.ui.rightTab === 'inspect' ? 'active' : ''}" data-action="right-tab" data-tab="inspect">🔍 行動與資訊</button>
          <button class="hr-tab ${this.ui.rightTab === 'log' ? 'active' : ''}" data-action="right-tab" data-tab="log">📜 戰況紀錄 (${this.state.log.length})</button>
        </div>
        <div class="hr-body">${body}</div>
      `;
    }

    // Bottom Dock: Fixed 6 Focus Cards along Official Focus Bar (1-1-2-3-4-5)
    const botEl = document.getElementById('hud-bottom');
    if (botEl) {
      const strengths = getSlotStrengths(this.state.ruleset);
      const terrainNames = ['', '草原', '丘陵', '森林', '沙漠', '山脈'];
      const isMyTurn = this.state.activePlayerIndex === human.id && !this.state.pending && this.state.phase !== 'game_over';

      botEl.innerHTML = `
        <div class="focus-bar-dock">
          ${human.focusRow.map((sl, idx) => {
            const card = FOCUS_CARD_MAP[sl.cardId];
            const tMeta = FOCUS_TYPES[sl.type];
            const slotNum = strengths[idx];
            const eff = getEffectiveSlot(this.state, human.id, sl.type);
            const selected = this.ui.selectedFocusType === sl.type;
            const hasGov = human.government && GOVERNMENT_MAP[human.government]?.focusType === sl.type;
            const parkedArmies = sl.type === 'military' ? human.armies.filter(a => !a.hexKey).length : 0;
            const parkedCaravans = sl.type === 'economy' ? human.caravans.filter(c => !c.hexKey).length : 0;

            return `
              <button class="focus-slot-card ${selected ? 'selected' : ''} ${isMyTurn ? 'interactive' : ''}"
                      style="--fcol:${tMeta.color};--fbg:${tMeta.bg};--fart:url('./assets/art/focus_${sl.type}.webp')"
                      data-action="select-focus" data-focus-type="${sl.type}">
                <div class="fsc-art-bg"></div>
                <div class="fsc-slot-bar">
                  <span class="fsc-slot-num">${slotNum}${eff.strength > slotNum ? `→${eff.strength}` : ''}</span>
                  <span class="fsc-terrain">${terrainNames[slotNum]}</span>
                  <span class="fsc-lvl">Lv ${ROMAN[card.level]}</span>
                </div>
                <div class="fsc-main">
                  <span class="fsc-icon">${tMeta.icon}</span>
                  <div class="fsc-titles">
                    <b>${esc(card.name)}</b>
                    <small>${tMeta.name}${card.unique ? ' ★' : ''}</small>
                  </div>
                </div>
                <div class="fsc-tokens">
                  ${sl.tradeTokens > 0 ? `<span class="tok-pill gold">💰×${sl.tradeTokens}</span>` : ''}
                  ${hasGov ? `<span class="tok-pill gov">🏛️>></span>` : ''}
                  ${sl.cityStateTokens.length ? `<span class="tok-pill cs">🏛×${sl.cityStateTokens.length}</span>` : ''}
                  ${parkedArmies > 0 ? `<span class="tok-pill unit">🚩×${parkedArmies}</span>` : ''}
                  ${parkedCaravans > 0 ? `<span class="tok-pill unit">🐪×${parkedCaravans}</span>` : ''}
                </div>
              </button>
            `;
          }).join('')}
        </div>
      `;
    }

    this.mapRenderer?.setOverlay(this.computeMapOverlay());
  }

  renderModalOnly() {
    const layer = document.getElementById('civ-modal-layer');
    if (!layer) return;

    // Priority 1: Victory Overlay
    if (this.ui.screen === 'game' && this.state?.winner && !this.ui.modal) {
      layer.innerHTML = renderGameOverOverlay(this.state);
      return;
    }

    // Priority 2: Required Pending Gameplay Decision (Tech Upgrade / Government)
    if (this.ui.screen === 'game' && this.state?.pending && !this.ui.modal) {
      if (this.state.pending.type === 'tech_upgrade') {
        layer.innerHTML = renderTechUpgradeModal(this.state, this.state.pending);
        return;
      }
      if (this.state.pending.type === 'government') {
        layer.innerHTML = renderGovernmentModal(this.state, this.state.pending);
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
    else if (m.type === 'settings') html = renderSettingsModal(this.prefs);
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
