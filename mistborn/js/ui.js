/**
 * Mistborn: The Deckbuilding Game — V2 Complete Responsive UI Controller
 * Features:
 *  - 4-Tier Full-Site Typography (16 / 18 / 21 / 24px) & Independent Card Size Scaling
 *  - 5-Category Redesigned Settings Screen with Live Preview & Separate Data Controls
 *  - 3 Official Modes Home Screen (Competitive 1v1-1v3 / Official Solo / Co-op WIP) + Sky Beyond Link
 *  - Competitive Battlefield with Expandable 1-3 AI Opponent Panels, Target Standee & Animated Enemy Replay
 *  - Unified 3-Layer Card Inspector (Desktop Hover Tooltip -> Fixed Right Panel / Mobile Swipeable Bottom Sheet -> Fullscreen Lightbox)
 *  - Live Rules-Driven Beginner Hints & Non-Blocking End-Turn Confirmation Modal
 */

import { METALS, METAL_ORDER, renderMetalToken, renderGameIcon } from './icons.js';
import {
  TRAINING_TRACK,
  CHARACTERS,
  FUNDING_CARD_DEF,
  MISSIONS,
  MARKET_CARDS,
  DOMINANCE_TRACKS,
  LORD_RULER_CARDS,
  getCharacterById,
} from './data.js';
import { renderCard, setCustomArtMap } from './card-renderer.js';
import {
  FONT_SIZE_MAP,
  FONT_SIZE_LABELS,
  SAVE_MODES,
  MODE_LABELS,
  createInitialSoloState,
  createInitialCompetitiveState,
  saveGame,
  loadGame,
  listAllSaves,
  clearSave,
  exportAllSavesJson,
  importSavesJson,
  loadStats,
  clearStats,
  recordMatchResult,
  loadSettings,
  saveSettings,
  resetSettingsToDefault,
  loadCustomArt,
  saveCustomArt,
  exportMatchLogText,
} from './state.js';
import {
  getEffectiveBurnLimit,
  getRemainingTokenBurns,
  getCardMetalPairing,
  canBurnToken,
  canFlareToken,
  canBurnAtiumToken,
  burnToken,
  flareToken,
  burnAtiumToken,
  refreshMetalWithCard,
  getFlaredMetals,
  getUnflaredMetals,
} from './allomancy.js';
import {
  isCompetitive,
  getHumanPlayer,
  getOpponents,
  getMissionProgress,
  isMissionCompletedBy,
  getMarketCardCost,
  getPaymentOptionsForMetal,
  playCardFromHand,
  paySecondaryMetalOnCard,
  playCardSidewaysAsMetal,
  playOffTurnSense,
  canActivateCharacterTier,
  activateCharacterTier,
  canActivateAlly,
  activateAlly,
  canBuyMarketCard,
  buyMarketCard,
  buyEliminatedCard,
  buyBoxing,
  spendBoxing,
  canSpendMissionPoints,
  spendMissionPoints,
  getShieldValue,
  getNextShieldIndex,
  canAttackAdversaryShield,
  attackAdversaryShield,
  canAttackLordRuler,
  attackLordRuler,
  canAttackOpponentAlly,
  attackOpponentAlly,
  getCompetitiveAttackTargets,
  canAttackCompetitivePlayers,
  attackCompetitivePlayers,
  getContextualHints,
  resolvePendingChoice,
  startPlayerTurn,
  endPlayerTurn,
} from './rules.js';
import { runLordRulerPhase, getDominanceTrack, getCurrentDominanceRow } from './lord-ruler.js';
import { runAiTurn } from './ai.js';
import {
  CardTooltipController,
  renderStructuredAbilityBlocks,
  renderLightboxModalHtml,
  bindBottomSheetGestures,
  bindLightboxGestures,
} from './inspector.js';

const SKY_BEYOND_URL = 'https://wyverner2005.github.io/beyond-the-sky/';
const FONT_TIERS = ['standard', 'large', 'xlarge', 'xxlarge'];
const ENEMY_SPEED_MS = { slow: 1150, normal: 620, fast: 260, instant: 0 };

export class MistbornUI {
  constructor(rootEl, fx, audio) {
    this.root = rootEl;
    this.fx = fx;
    this.audio = audio;

    this.settings = loadSettings();
    this.customArt = loadCustomArt();
    setCustomArtMap(this.customArt);

    this.screen = 'home'; // 'home' | 'setup_solo' | 'setup_duel' | 'battle' | 'compendium' | 'rules' | 'history' | 'settings'
    this.state = null;

    // Setup selections
    this.selectedCharId = 'vin';
    this.selectedDifficultyId = 'standard_a';
    this.duelAiCount = 1; // 1 | 2 | 3
    this.duelAiDifficulty = 'normal'; // 'easy' | 'normal' | 'hard'
    this.duelRandomOpponents = true;
    this.duelCustomOpponents = ['kelsier', 'shan', 'marsh'];

    // Battlefield UI states
    this.leftCollapsed = !!this.settings.leftCollapsedDefault;
    this.rightCollapsed = !!this.settings.rightCollapsedDefault;
    this.mobileDrawer = null; // null | 'left' | 'right'
    this.expandedOpponents = {}; // { p1: true, ... }

    // Unified 3-Layer Card Inspector State
    // inspected = { zone, list, index, card, meta }
    this.inspected = null;
    this.bottomSheetExpanded = false;
    this.lightboxOpen = false;
    this.savedScrollY = 0;

    // Modals & Enemy Action Replay Queue
    this.overlayModal = null; // null | { type: 'dominance'|'pile'|'metal_action'|'confirm_end_turn'|'sense_prompt', ... }
    this.enemyReplay = null; // null | { text, actorName, remainingCount }
    this.isReplayingEnemy = false;
    this.skipReplayFlag = false;
    this.toastTimer = null;

    // Compendium filters
    this.compCat = 'all';
    this.compMetal = 'all';
    this.compQuery = '';

    // Preloaded asset cache
    this.preloadedUrls = new Set();

    // Card Lookup registry for Layer 1 Tooltip
    this.cardLookupMap = new Map();

    // Layer 1 Tooltip Controller (attached ONCE to root via event delegation)
    this.tooltip = new CardTooltipController(() => ({
      isMobileLayout: this.isMobileViewport(),
      rightCollapsed: this.rightCollapsed,
      inspectedCardKey: this.inspected?.card ? this.getCardKey(this.inspected.card) : null,
      resolveCardByKey: (_zone, key) => this.cardLookupMap.get(key) || this.findCardByDefId(key),
    }));
    this.tooltip.attach(this.root);

    this.applyGlobalSettings();

    window.addEventListener('resize', () => this.rescaleAllCardStages());
    window.addEventListener('keydown', (e) => this.handleKeydown(e));
    window.addEventListener('popstate', (e) => {
      if (this.lightboxOpen) {
        this.closeLightbox();
        return;
      }
      if (this.overlayModal) {
        this.overlayModal = null;
        this.render();
        return;
      }
      if (e.state && e.state.screen) {
        this.screen = e.state.screen;
        this.inspected = null;
        this.render();
      }
    });
  }

  /* ==================== GLOBAL SETTINGS & RESPONSIVE HELPERS ==================== */

  isMobileViewport() {
    if (this.settings.layoutMode === 'mobile') return true;
    if (this.settings.layoutMode === 'desktop') return false;
    return typeof window !== 'undefined' && window.innerWidth <= 1024;
  }

  applyGlobalSettings() {
    const html = document.documentElement;
    html.classList.remove('font-sm', 'font-md', 'font-lg', 'font-standard', 'font-large', 'font-xlarge', 'font-xxlarge');
    html.classList.add(`font-${this.settings.fontScale || 'large'}`);

    html.classList.remove('card-standard', 'card-large', 'card-max');
    html.classList.add(`card-${this.settings.cardSize || 'standard'}`);

    html.classList.toggle('high-contrast', !!this.settings.highContrast);

    html.classList.remove('layout-desktop', 'layout-mobile');
    if (this.settings.layoutMode === 'desktop') html.classList.add('layout-desktop');
    if (this.settings.layoutMode === 'mobile') html.classList.add('layout-mobile');

    this.fx.applySettings(this.settings);
    this.audio.applySettings(this.settings);
    requestAnimationFrame(() => this.rescaleAllCardStages());
  }

  cycleFontScale() {
    const idx = FONT_TIERS.indexOf(this.settings.fontScale);
    const next = FONT_TIERS[(idx + 1) % FONT_TIERS.length];
    this.settings.fontScale = next;
    saveSettings(this.settings);
    this.applyGlobalSettings();
    this.showToast(`字體大小已切換為：${FONT_SIZE_LABELS[next]}`);
    this.render();
  }

  preloadImages(urls = []) {
    for (const u of urls) {
      if (!u || this.preloadedUrls.has(u)) continue;
      this.preloadedUrls.add(u);
      const img = new Image();
      img.decoding = 'async';
      img.src = u;
    }
  }

  preloadBattleImages() {
    const urls = new Set([
      ...CHARACTERS.map(c => c.art),
      'assets/cards/action_steelpush.jpg',
      'assets/cards/action_coppercloud.jpg',
      'assets/cards/action_iron.jpg',
      'assets/cards/action_bronze.jpg',
      'assets/cards/ally_pewterarm.jpg',
      'assets/cards/starter_funding.jpg',
    ]);
    this.preloadImages([...urls]);
  }

  navigate(screen, push = true) {
    this.audio.unlockAndStartBgm();
    this.tooltip.hide();
    this.screen = screen;
    this.overlayModal = null;
    this.lightboxOpen = false;
    if (screen !== 'battle') this.inspected = null;
    if (screen === 'setup_solo' || screen === 'setup_duel' || screen === 'battle') {
      this.preloadBattleImages();
    }
    if (push && typeof history !== 'undefined') {
      try { history.pushState({ screen }, '', `#${screen}`); } catch (_) {}
    }
    this.render();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  showToast(msg) {
    const old = document.querySelector('.toast-msg');
    if (old) old.remove();
    const el = document.createElement('div');
    el.className = 'toast-msg';
    el.textContent = msg;
    document.body.appendChild(el);
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.remove(), 2600);
  }

  getCardKey(card) {
    return card?.uid || card?.id || card?.defId || '';
  }

  findCardByDefId(id) {
    if (!id) return null;
    return (
      MARKET_CARDS.find(c => c.id === id) ||
      CHARACTERS.find(c => c.id === id) ||
      MISSIONS.find(m => m.id === id) ||
      LORD_RULER_CARDS.find(c => c.id === id) ||
      (id === 'funding' ? FUNDING_CARD_DEF : null)
    );
  }

  /* ==================== UNIFIED 3-LAYER INSPECTOR HELPERS ==================== */

  inspectCardInList(zone, list, index, meta = {}) {
    if (!Array.isArray(list) || !list.length) return;
    const safeIdx = Math.max(0, Math.min(index, list.length - 1));
    const card = list[safeIdx];
    if (!card) return;
    this.tooltip.hide();
    this.inspected = { zone, list, index: safeIdx, card, meta };
    this.bottomSheetExpanded = !!this.settings.autoExpandAbilities && false;
    if (!this.isMobileViewport() && this.rightCollapsed && this.screen === 'battle') {
      this.rightCollapsed = false;
    }
    this.render();
  }

  stepInspected(delta) {
    if (!this.inspected || !Array.isArray(this.inspected.list) || this.inspected.list.length <= 1) return;
    const len = this.inspected.list.length;
    const nextIdx = (this.inspected.index + delta + len) % len;
    this.inspected = {
      ...this.inspected,
      index: nextIdx,
      card: this.inspected.list[nextIdx],
    };
    this.render();
  }

  openLightbox() {
    if (!this.inspected?.card) return;
    this.tooltip.hide();
    this.savedScrollY = window.scrollY || 0;
    this.lightboxOpen = true;
    if (typeof history !== 'undefined') {
      try { history.pushState({ screen: this.screen, lightbox: true }, ''); } catch (_) {}
    }
    this.render();
  }

  closeLightbox() {
    if (!this.lightboxOpen) return;
    this.lightboxOpen = false;
    this.render();
    requestAnimationFrame(() => window.scrollTo({ top: this.savedScrollY, behavior: 'instant' }));
  }

  /* ==================== ENGINE RESULT & ANIMATED ENEMY REPLAY ==================== */

  handleEngineResult(res) {
    if (!res) return;
    if (res.events?.length) {
      this.fx.triggerEvents(res.events);
      this.audio.playEvents(res.events);
    }
    if (!res.ok && res.reason) {
      this.showToast(`⚠ ${res.reason}`);
    }
    if (this.state) {
      if (this.state.status !== 'playing') {
        recordMatchResult(this.state);
        clearSave(this.state.mode || 'solo');
      } else {
        saveGame(this.state, this.state.mode || 'solo');
      }
    }
    this.syncInspectedCardWithState();
    this.render();
  }

  syncInspectedCardWithState() {
    if (!this.inspected || !this.state || this.screen !== 'battle') return;
    const s = this.state;
    const human = getHumanPlayer(s);
    const { zone, card } = this.inspected;
    if (zone === 'hand') {
      const idx = human.hand.findIndex(c => c.uid === card.uid);
      if (idx >= 0) this.inspected = { zone: 'hand', list: human.hand, index: idx, card: human.hand[idx], meta: {} };
      else this.inspected = null;
    } else if (zone === 'market') {
      const valid = s.market.row.map((c, slotIdx) => (c ? { ...c, _slotIdx: slotIdx } : null)).filter(Boolean);
      const idx = valid.findIndex(c => c.uid === card.uid);
      if (idx >= 0) this.inspected = { zone: 'market', list: valid, index: idx, card: valid[idx], meta: { slotIdx: valid[idx]._slotIdx } };
      else this.inspected = null;
    } else if (zone === 'inPlay') {
      const idx = human.inPlay.findIndex(c => c.uid === card.uid);
      if (idx >= 0) this.inspected = { zone: 'inPlay', list: human.inPlay, index: idx, card: human.inPlay[idx], meta: {} };
      else this.inspected = null;
    } else if (zone === 'ally') {
      const idx = human.allies.findIndex(c => c.uid === card.uid);
      if (idx >= 0) this.inspected = { zone: 'ally', list: human.allies, index: idx, card: human.allies[idx], meta: {} };
      else this.inspected = null;
    } else if (zone === 'adversary' && s.lordRuler) {
      const idx = s.lordRuler.adversaries.findIndex(a => a.uid === card.uid);
      if (idx >= 0) this.inspected = { zone: 'adversary', list: s.lordRuler.adversaries, index: idx, card: s.lordRuler.adversaries[idx], meta: {} };
      else this.inspected = null;
    } else if (zone === 'enemyAlly' && isCompetitive(s)) {
      const owner = s.players.find(pl => pl.id === this.inspected.meta?.ownerId);
      const idx = owner ? owner.allies.findIndex(a => a.uid === card.uid) : -1;
      if (idx >= 0) this.inspected = { ...this.inspected, list: owner.allies, index: idx, card: owner.allies[idx] };
      else this.inspected = null;
    }
  }

  async playReplaySteps(steps = []) {
    const delayMs = ENEMY_SPEED_MS[this.settings.enemySpeed] ?? 620;
    if (!steps.length || delayMs <= 0 || !this.settings.enemyActionToasts) {
      this.enemyReplay = null;
      return;
    }
    this.skipReplayFlag = false;
    for (let i = 0; i < steps.length; i++) {
      if (this.skipReplayFlag) break;
      const st = steps[i];
      this.enemyReplay = {
        actorName: st.actorName || '敵方行動',
        text: st.text || '',
        stepIndex: i + 1,
        totalSteps: steps.length,
      };
      if (st.type === 'attack') {
        this.fx.trigger({ type: 'attack_lord_ruler' });
        this.audio.playSfx('attack_lord_ruler');
      } else if (st.type === 'burn' || st.type === 'flare') {
        this.fx.trigger({ type: st.type, metal: st.metal || 'steel' });
        this.audio.playSfx(st.type);
      } else if (st.type === 'buy') {
        this.fx.trigger({ type: 'buy_card' });
        this.audio.playSfx('buy_card');
      } else if (st.type === 'mission') {
        this.fx.trigger({ type: 'mission_complete' });
      }
      this.render();
      await new Promise(r => setTimeout(r, delayMs));
    }
    this.enemyReplay = null;
  }

  async executeEndTurnWithEnemySequence() {
    if (!this.state || this.isReplayingEnemy) return;
    const s = this.state;
    if (s.pendingChoices.length > 0) {
      this.showToast('⚠ 請先完成目前待決選擇');
      return;
    }

    this.isReplayingEnemy = true;
    this.inspected = null;
    this.overlayModal = null;

    try {
      if (!isCompetitive(s)) {
        // Official Solo Turn End -> Lord Ruler Phase
        const prevLrLogLen = s.log.length;
        const res = endPlayerTurn(s, runLordRulerPhase);
        this.handleEngineResult(res);

        // Extract Lord Ruler replay steps if any
        const newEntries = s.log.slice(0, Math.max(0, s.log.length - prevLrLogLen))
          .filter(l => l.category === 'lord_ruler')
          .reverse()
          .map(l => ({ actorName: '統御主', text: l.text, type: 'attack' }));
        if (newEntries.length && s.status === 'playing' && s.pendingChoices.length === 0) {
          await this.playReplaySteps(newEntries);
        }
      } else {
        // Competitive Mode: end human turn -> step each living AI turn sequentially!
        const r0 = endPlayerTurn(s);
        this.handleEngineResult(r0);
        await this.continueAiTurnsLoop();
      }
    } finally {
      this.isReplayingEnemy = false;
      this.enemyReplay = null;
      this.render();
    }
  }

  async continueAiTurnsLoop() {
    const s = this.state;
    if (!s || !isCompetitive(s)) return;
    let guard = 0;
    while (
      s.status === 'playing' &&
      s.pendingChoices.length === 0 &&
      s.activePlayerIndex !== s.humanPlayerIndex &&
      guard < 8
    ) {
      guard += 1;
      const aiRes = runAiTurn(s);
      if (aiRes.events?.length) {
        this.fx.triggerEvents(aiRes.events);
        this.audio.playEvents(aiRes.events);
      }
      if (aiRes.steps?.length) {
        await this.playReplaySteps(aiRes.steps);
      }
      if (s.status !== 'playing') {
        recordMatchResult(s);
        clearSave(s.mode);
        break;
      }
      // If Human must answer a Cloud Reaction or Pass Target choice, pause loop cleanly!
      if (s.pendingChoices.length > 0) {
        saveGame(s, s.mode);
        this.render();
        return;
      }
      // Otherwise runAiTurn already called endPlayerTurn and advanced activePlayerIndex!
      saveGame(s, s.mode);
      this.render();
    }
  }

  /* ==================== CARD STAGE SCALING (STRICT ASPECT RATIO LOCK) ==================== */

  renderCardStageHtml(card, opts = {}, isLightbox = false) {
    if (!card) return '';
    const isLandscape = card.type === 'character' || card.type === 'ally' || card.type === 'adversary';
    const baseW = isLandscape ? 700 : 500;
    const baseH = isLandscape ? 500 : 700;
    const key = this.getCardKey(card);
    if (key) this.cardLookupMap.set(key, card);

    return `
      <div class="card-stage ${isLandscape ? 'card-stage--landscape' : 'card-stage--portrait'} ${isLightbox ? 'card-stage--lightbox' : ''}"
           data-base-w="${baseW}" data-base-h="${baseH}">
        <div class="card-scale-inner" style="width:${baseW}px; height:${baseH}px;">
          ${renderCard(card, opts)}
        </div>
      </div>
    `;
  }

  rescaleAllCardStages() {
    const stages = this.root.querySelectorAll('.card-stage');
    stages.forEach(st => {
      const bw = Number(st.dataset.baseW) || 500;
      const bh = Number(st.dataset.baseH) || 700;
      const w = st.clientWidth;
      if (w <= 0) return;
      const scale = w / bw;
      const inner = st.firstElementChild;
      if (inner) {
        inner.style.transform = `scale(${scale})`;
        st.style.height = `${Math.round(bh * scale)}px`;
      }
    });
  }

  handleKeydown(e) {
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;

    if (e.key === 'Escape') {
      if (this.lightboxOpen) {
        e.preventDefault();
        this.closeLightbox();
      } else if (this.overlayModal) {
        e.preventDefault();
        this.overlayModal = null;
        this.render();
      } else if (this.inspected && this.isMobileViewport()) {
        this.inspected = null;
        this.render();
      }
      return;
    }

    if (this.inspected && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      this.stepInspected(e.key === 'ArrowLeft' ? -1 : 1);
    }
  }

  /* ==================== MASTER RENDER ==================== */

  render() {
    this.cardLookupMap.clear();
    let html = '';
    switch (this.screen) {
      case 'home': html = this.renderHomeScreen(); break;
      case 'setup_solo': html = this.renderSoloSetupScreen(); break;
      case 'setup_duel': html = this.renderDuelSetupScreen(); break;
      case 'battle': html = this.renderBattleScreen(); break;
      case 'compendium': html = this.renderCompendiumScreen(); break;
      case 'rules': html = this.renderRulesScreen(); break;
      case 'history': html = this.renderHistoryScreen(); break;
      case 'settings': html = this.renderSettingsScreen(); break;
      default: html = this.renderHomeScreen();
    }

    // Layer 3 Fullscreen Card Lightbox (Unified across all screens!)
    if (this.lightboxOpen && this.inspected?.card) {
      const renderOpts = this.getCardRenderOpts(this.inspected);
      const actionsHtml = this.screen === 'battle' ? this.renderInspectorActionButtons(this.inspected) : '';
      html += renderLightboxModalHtml({
        card: this.inspected.card,
        renderOpts,
        zone: this.inspected.zone,
        index: this.inspected.index,
        total: this.inspected.list?.length || 1,
        actionsHtml,
        zhPriority: this.settings.zhPriority,
        renderStageFn: (c, o, lb) => this.renderCardStageHtml(c, o, lb),
      });
    }

    this.root.innerHTML = html;
    this.bindEvents();
    requestAnimationFrame(() => this.rescaleAllCardStages());
  }

  getCardRenderOpts(ins) {
    if (!ins || !ins.card) return {};
    const s = this.state;
    if (ins.zone === 'mission' && s) {
      const human = getHumanPlayer(s);
      return { progress: getMissionProgress(ins.card, human.id) };
    }
    if (ins.zone === 'adversary' && s?.lordRuler) {
      return { currentDominance: s.lordRuler.dominanceValue };
    }
    if (ins.zone === 'character' && s) {
      const human = getHumanPlayer(s);
      return { unlockedTier: human.unlockedTiers[3] ? 3 : human.unlockedTiers[2] ? 2 : human.unlockedTiers[1] ? 1 : 0 };
    }
    return {};
  }

  /* ==================== 1. REDESIGNED HOME SCREEN (3 OFFICIAL MODES) ==================== */

  renderHomeScreen() {
    const saves = listAllSaves();
    const stats = loadStats();
    const winRate = stats.totalGames > 0 ? Math.round((stats.wins / stats.totalGames) * 100) : 0;
    const recent = (stats.history || []).slice(0, 5);
    const fontLabel = FONT_SIZE_LABELS[this.settings.fontScale] || '大 (18px)';

    return `
      <div class="home-screen">
        <div class="home-topbar">
          <div class="home-topbar-left">
            <a class="btn btn-sm" href="${SKY_BEYOND_URL}" rel="noopener">← 返回天空之外</a>
            <span class="pill-badge pill-badge--blue">V2 鎔金術對決版</span>
          </div>
          <div class="home-topbar-right">
            <button class="btn btn-sm" data-action="cycle-font">Aa 字體：${fontLabel}</button>
            <button class="btn btn-sm" data-action="toggle-bgm">${this.settings.bgmEnabled ? '🔊 音樂開' : '🔇 音樂關'}</button>
            <button class="btn btn-sm" data-nav="settings">⚙ 設定</button>
          </div>
        </div>

        <section class="home-hero">
          <div class="home-crest">✦ THE FINAL EMPIRE · LUTHADEL ✦</div>
          <h1 class="home-title-en">MISTBORN</h1>
          <h2 class="home-title-zh">迷霧之子：牌庫構築遊戲</h2>
          <p class="home-subtitle">灰燼自天空落下，迷霧在夜色中甦醒。</p>

          ${saves.length > 0 ? `
            <div class="continue-saves-strip">
              ${saves.map(sv => `
                <button class="continue-save-pill" data-resume-mode="${sv.mode}">
                  <div>
                    <strong>▶ 繼續遊戲｜${sv.modeLabel}</strong>
                    <span>${sv.characterZh} · 第 ${sv.turn} 回合 · ${sv.hp} HP · ${sv.summary}</span>
                  </div>
                  <span class="pill-badge pill-badge--gold">接續</span>
                </button>
              `).join('')}
            </div>
          ` : ''}

          <div class="home-modes-grid">
            <!-- Mode A: Competitive Mode (V2 Core) -->
            <button class="mode-card mode-card--duel" data-nav="setup_duel">
              <div>
                <div class="mode-card-eyebrow">
                  <span>COMPETITIVE MODE</span>
                  <span class="pill-badge pill-badge--blue">V2 全新實裝</span>
                </div>
                <h3>⚔ 鎔金術對決</h3>
                <p>官方 2～4 人競爭模式！與 1～3 名策略型 AI 鎔金術師交鋒，支援目標指示物 Target、盟友攻防與三種官方勝利路線。</p>
              </div>
              <div class="mode-card-tags">
                <span class="pill-badge">1v1 / 1v2 / 1v3</span>
                <span class="pill-badge">三階 AI 難度</span>
                <span class="pill-badge pill-badge--gold">三路制勝</span>
              </div>
            </button>

            <!-- Mode B: Solo Challenge (V1 Full Preserved) -->
            <button class="mode-card mode-card--solo" data-nav="setup_solo">
              <div>
                <div class="mode-card-eyebrow">
                  <span>SOLO CHALLENGE</span>
                  <span class="pill-badge pill-badge--gold">官方完整版</span>
                </div>
                <h3>👑 最後帝國</h3>
                <p>單人挑戰不朽統御主！36 張官方敕令與爪牙牌庫、6 條官方統御軌道，在牌庫抽盡前擊倒統御主或以 4 鉵金對決勝出。</p>
              </div>
              <div class="mode-card-tags">
                <span class="pill-badge">4 名原版角色</span>
                <span class="pill-badge">6 條官方統御軌</span>
                <span class="pill-badge pill-badge--red">獨立存檔</span>
              </div>
            </button>

            <!-- Mode C: Cooperative Mode (Honest WIP) -->
            <button class="mode-card mode-card--coop" disabled title="合作挑戰將於 V3 版本實裝">
              <div>
                <div class="mode-card-eyebrow">
                  <span>COOPERATIVE MODE</span>
                  <span class="pill-badge pill-badge--wip">開發中 V3</span>
                </div>
                <h3>🛡 迷霧起義</h3>
                <p>玩家與隊友（1～3 名 AI 或本機多人合作）攜手對抗統御主與最後帝國勢力。此模式尚在開發排程中。</p>
              </div>
              <div class="mode-card-tags">
                <span class="pill-badge pill-badge--wip">規劃中：玩家+AI 合作</span>
                <span class="pill-badge pill-badge--wip">本機多人</span>
              </div>
            </button>
          </div>

          <div class="home-utility-grid">
            <button class="home-card-btn" data-nav="compendium">
              <strong>📚 卡牌圖鑑</strong>
              <span>搜尋、金屬篩選與三層放大</span>
            </button>
            <button class="home-card-btn" data-nav="rules">
              <strong>📜 遊戲規則</strong>
              <span>單人／競爭官方規則與 FAQ</span>
            </button>
            <button class="home-card-btn" data-nav="history">
              <strong>🏆 對戰紀錄</strong>
              <span>完整模式戰績與勝率統計</span>
            </button>
            <button class="home-card-btn" data-nav="settings">
              <strong>⚙ 遊戲設定</strong>
              <span>四階字體、音效、效能與存檔</span>
            </button>
            <a class="home-card-btn" href="${SKY_BEYOND_URL}" rel="noopener">
              <strong>🌌 返回天空之外</strong>
              <span>回到遊戲大廳首頁</span>
            </a>
          </div>

          <div class="home-stats-panel">
            <div class="home-stats-header">
              <h3>⚔ 戰績與最近對戰紀錄</h3>
              <button class="btn btn-xs" data-nav="history">查看全部紀錄 →</button>
            </div>
            <div class="stats-kpi-row">
              <div class="stats-kpi"><strong>${stats.totalGames}</strong><span>總對戰場數</span></div>
              <div class="stats-kpi"><strong style="color:var(--bronze-bright);">${stats.wins}</strong><span>勝利場數</span></div>
              <div class="stats-kpi"><strong style="color:var(--allomancy-glow);">${winRate}%</strong><span>綜合勝率</span></div>
              <div class="stats-kpi"><strong>${stats.bestTurnsWin ? `T${stats.bestTurnsWin}` : '—'}</strong><span>最快勝出回合</span></div>
            </div>
            <div class="history-mini-list">
              ${recent.length === 0
                ? `<div style="color:var(--text-muted); padding:6px 2px;">尚無對戰紀錄。開啟「鎔金術對決」或「最後帝國」挑戰，寫下你在路瑟戴爾的傳奇！</div>`
                : recent.map(h => `
                  <div class="history-row ${h.result === '勝利' ? 'is-win' : 'is-loss'}">
                    <div>
                      <strong>${h.result === '勝利' ? '★ 勝利' : '✕ 敗北'}</strong>
                      <span class="pill-badge" style="margin-left:6px;">${h.mode || '最後帝國'}</span>
                      · ${h.character} · ${h.difficulty}
                    </div>
                    <div style="color:var(--silver);">
                      ${h.winRoute ? `${h.winRoute} · ` : ''}第 ${h.turns} 回合 · ${h.date}
                    </div>
                  </div>
                `).join('')
              }
            </div>
          </div>
        </section>
      </div>
    `;
  }

  /* ==================== 2A. SOLO SETUP SCREEN ==================== */

  renderSoloSetupScreen() {
    const tracks = Object.values(DOMINANCE_TRACKS);
    return `
      <div class="sub-screen">
        <header class="sub-header">
          <div>
            <h2>👑 最後帝國｜官方單人挑戰設定</h2>
            <div style="color:var(--text-muted); font-size:0.9rem;">點擊角色卡檢視能力或放大原圖，再選擇 6 條官方統御軌道難度</div>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button class="btn btn-sm" data-action="cycle-font">Aa ${FONT_SIZE_LABELS[this.settings.fontScale]}</button>
            <button class="btn" data-nav="home">← 返回首頁</button>
          </div>
        </header>

        ${this.renderCharacterSelectorGrid()}

        <h3 style="font-family:var(--font-zh-display); color:var(--bronze-bright); margin:0 0 12px;">選擇官方統御軌道（Dominance Track）</h3>
        <div class="diff-grid">
          ${tracks.map(t => `
            <button class="diff-card ${this.selectedDifficultyId === t.id ? 'is-selected' : ''}" data-pick-diff="${t.id}">
              <strong>${t.nameZh} <span style="color:var(--bronze); font-size:0.85em;">${t.nameEn}</span></strong>
              <p>${t.descZh}</p>
            </button>
          `).join('')}
        </div>

        <div style="display:flex; justify-content:flex-end; gap:12px; flex-wrap:wrap;">
          <button class="btn" data-nav="home">取消</button>
          <button class="btn btn-primary" data-action="start-solo-game" style="padding:14px 30px; font-size:1.1rem;">
            ⚔ 開始單人挑戰統御主
          </button>
        </div>
      </div>
    `;
  }

  /* ==================== 2B. COMPETITIVE DUEL SETUP SCREEN (V2 CORE) ==================== */

  renderDuelSetupScreen() {
    const aiCounts = [
      { n: 1, title: '1v1 雙人對決', desc: '1 名玩家 VS 1 名 AI（無目標指示物，起始生命 36 / 38）' },
      { n: 2, title: '1v2 三人混戰', desc: '1 名玩家 VS 2 名 AI（啟用官方目標指示物 Target）' },
      { n: 3, title: '1v3 四人全場', desc: '1 名玩家 VS 3 名 AI（完整 4 名角色同場角逐，末位 +1 拳幣）' },
    ];
    const diffs = [
      { id: 'easy', title: '簡單 AI', desc: '合法基礎出牌與購牌，適合熟悉競爭模式與目標機制。' },
      { id: 'normal', title: '一般 AI（預設）', desc: '評估角色專屬能力、金屬協同、資源平衡與適時強燃。' },
      { id: 'hard', title: '困難 AI', desc: '完整回合規劃、偵測對手任務／鉵金勝利路線並主動壓制。' },
    ];
    const otherChars = CHARACTERS.filter(c => c.id !== this.selectedCharId);

    return `
      <div class="sub-screen">
        <header class="sub-header">
          <div>
            <h2>⚔ 鎔金術對決｜官方競爭模式設定</h2>
            <div style="color:var(--text-muted); font-size:0.9rem;">支援 2～4 人同場競爭 · 官方三種勝利路線（三任務全破 / 最後存活 / 最終對決 4 鉵金）</div>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button class="btn btn-sm" data-action="cycle-font">Aa ${FONT_SIZE_LABELS[this.settings.fontScale]}</button>
            <button class="btn" data-nav="home">← 返回首頁</button>
          </div>
        </header>

        <h3 style="font-family:var(--font-zh-display); color:var(--bronze-bright); margin:0 0 10px;">1. 選擇你的角色</h3>
        ${this.renderCharacterSelectorGrid()}

        <div class="setup-config-panel">
          <h3>2. 選擇對戰人數</h3>
          <div class="diff-grid" style="margin-bottom:0;">
            ${aiCounts.map(it => `
              <button class="diff-card ${this.duelAiCount === it.n ? 'is-selected' : ''}" data-pick-aicount="${it.n}">
                <strong>${it.title}</strong>
                <p>${it.desc}</p>
              </button>
            `).join('')}
          </div>
        </div>

        <div class="setup-config-panel">
          <h3>3. 選擇 AI 難度</h3>
          <div class="diff-grid" style="margin-bottom:0;">
            ${diffs.map(d => `
              <button class="diff-card ${this.duelAiDifficulty === d.id ? 'is-selected' : ''}" data-pick-aidiff="${d.id}">
                <strong>${d.title}</strong>
                <p>${d.desc}</p>
              </button>
            `).join('')}
          </div>
        </div>

        <div class="setup-config-panel">
          <h3>4. 對手角色指派</h3>
          <div class="option-chip-row">
            <button class="option-chip ${this.duelRandomOpponents ? 'is-selected' : ''}" data-duel-random="true">🎲 隨機指派對手角色</button>
            <button class="option-chip ${!this.duelRandomOpponents ? 'is-selected' : ''}" data-duel-random="false">🎯 自訂對手角色</button>
          </div>
          ${!this.duelRandomOpponents ? `
            <div style="display:flex; flex-wrap:wrap; gap:10px; align-items:center;">
              <span style="color:var(--silver); font-size:0.9rem;">點選要參戰的 ${this.duelAiCount} 名 AI 角色：</span>
              ${otherChars.map(c => {
                const picked = this.duelCustomOpponents.slice(0, this.duelAiCount).includes(c.id);
                return `<button class="option-chip ${picked ? 'is-selected' : ''}" data-toggle-opp-char="${c.id}">${c.nameZh} (${c.nameEn})</button>`;
              }).join('')}
            </div>
          ` : `<div style="color:var(--text-muted); font-size:0.88rem;">開局時將從其餘未選角色中隨機指派 ${this.duelAiCount} 名對手。</div>`}
        </div>

        <div style="display:flex; justify-content:flex-end; gap:12px; flex-wrap:wrap;">
          <button class="btn" data-nav="home">取消</button>
          <button class="btn btn-primary" data-action="start-duel-game" style="padding:14px 32px; font-size:1.1rem;">
            ⚔ 開啟鎔金術對決（1v${this.duelAiCount}）
          </button>
        </div>
      </div>
    `;
  }

  renderCharacterSelectorGrid() {
    return `
      <div class="char-select-grid">
        ${CHARACTERS.map((ch, idx) => `
          <div class="char-select-item ${this.selectedCharId === ch.id ? 'is-selected' : ''}" data-pick-char="${ch.id}">
            <div data-hover-card="${ch.id}" data-hover-zone="setup_char">
              ${this.renderCardStageHtml(ch, { unlockedTier: 3 })}
            </div>
            <div class="char-meta-summary">
              <strong style="color:var(--bronze-bright); font-size:1.05rem;">${ch.nameZh}（${ch.nameEn}）</strong>
              <span class="pill-badge" style="margin-left:6px;">${METALS[ch.metal].zh}</span><br/>
              <span style="color:var(--silver);">${ch.titleZh}｜起始：${ch.starterDeckSummaryZh}</span>
            </div>
            <div style="display:flex; gap:8px;">
              <button class="btn btn-sm ${this.selectedCharId === ch.id ? 'btn-gold' : ''}" data-pick-char="${ch.id}" style="flex:1;">
                ${this.selectedCharId === ch.id ? '✓ 已選擇此角色' : '選擇此角色'}
              </button>
              <button class="btn btn-sm" data-zoom-setup-char="${idx}" title="放大檢視角色完整能力">🔍 放大</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  /* ==================== 3. BATTLEFIELD SCREEN (SOLO + COMPETITIVE V2) ==================== */

  renderBattleScreen() {
    const s = this.state;
    if (!s) return this.renderHomeScreen();

    const comp = isCompetitive(s);
    const human = getHumanPlayer(s);
    const isHumanTurn = !comp || s.activePlayerIndex === s.humanPlayerIndex;
    const ch = getCharacterById(human.characterId);
    const burnLim = getEffectiveBurnLimit(s);
    const remBurns = getRemainingTokenBurns(s);
    const hintsData = (this.settings.beginnerHints && isHumanTurn && s.status === 'playing')
      ? getContextualHints(s)
      : { hints: [], unusedWarnings: [] };

    const pending = s.pendingChoices[0] || null;
    const isGameOver = s.status !== 'playing';
    const isMobile = this.isMobileViewport();

    const inspectedKey = this.inspected?.card ? this.getCardKey(this.inspected.card) : null;

    return `
      <div class="battle-shell">
        <!-- 1. TOP BAR: Solo Lord Ruler OR Competitive Expandable Opponents -->
        ${comp ? this.renderCompetitiveOpponentsBar(s, isHumanTurn) : this.renderSoloBossBar(s)}

        <!-- Enemy Action Replay Banner -->
        ${this.enemyReplay ? `
          <div class="enemy-replay-banner" role="status" aria-live="polite">
            <div>⚡ <strong>${this.enemyReplay.actorName}</strong>（${this.enemyReplay.stepIndex}/${this.enemyReplay.totalSteps}）：${this.enemyReplay.text}</div>
            <button class="btn btn-xs btn-gold" data-action="skip-replay">⏭ 略過動畫</button>
          </div>
        ` : ''}

        <!-- Contextual Beginner Hints Bar (Live Rules Engine Driven!) -->
        ${(hintsData.hints || []).length > 0 ? `
          <div class="hints-strip" aria-label="合法行動提示">
            <strong style="flex-shrink:0; color:var(--bronze-bright);">💡 行動提示：</strong>
            ${hintsData.hints.map(t => `<span class="hint-chip">${t}</span>`).join('')}
          </div>
        ` : ''}

        <!-- Solo Active Adversaries Strip -->
        ${!comp && s.lordRuler?.adversaries.length > 0 ? `
          <div class="adversaries-bar">
            <strong style="color:#FF9AA6; flex-shrink:0;">⚠ 場上爪牙（${s.lordRuler.adversaries.length}）：</strong>
            ${s.lordRuler.adversaries.map((adv, advIdx) => {
              const nextIdx = getNextShieldIndex(adv);
              const nextNeed = nextIdx >= 0 ? getShieldValue(adv.shields[nextIdx], s.lordRuler.dominanceValue) : 0;
              const isSel = this.inspected?.zone === 'adversary' && inspectedKey === adv.uid;
              return `
                <div class="adv-pill-card ${isSel ? 'is-selected' : ''}" data-inspect-adversary="${advIdx}" data-hover-card="${adv.uid}" data-hover-zone="adversary">
                  <div>
                    <div style="font-weight:800; color:#FFF;">${adv.nameZh}·${adv.subtitleZh}</div>
                    <div style="font-size:max(13px,0.78rem); color:var(--silver);">${adv.effectTextZh}</div>
                  </div>
                  <div class="adv-shields-mini">
                    ${adv.shields.map((sh, i) => `<span class="shield-chip ${adv.brokenShields[i] ? 'is-broken' : ''}">${sh === 'X' ? `X(${s.lordRuler.dominanceValue})` : sh}</span>`).join('')}
                  </div>
                  <button class="btn btn-xs ${human.combat >= nextNeed && nextNeed > 0 ? 'btn-danger' : ''}" data-break-adv="${adv.uid}" ${human.combat >= nextNeed && nextNeed > 0 ? '' : 'disabled'}>
                    擊破 (${nextNeed})
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}

        <!-- Mobile Drawer Toggle Bar -->
        <div class="mobile-drawer-bar">
          <button class="btn btn-xs ${this.mobileDrawer === 'left' ? 'btn-primary' : ''}" data-mobile-drawer="left">🎯 任務 & 訓練</button>
          <button class="btn btn-xs ${this.mobileDrawer === 'right' ? 'btn-primary' : ''}" data-mobile-drawer="right">📜 行動紀錄</button>
          <button class="btn btn-xs" data-action="cycle-font">Aa ${FONT_SIZE_LABELS[this.settings.fontScale]}</button>
          ${!comp ? `<button class="btn btn-xs" data-action="open-dominance">👑 統御軌</button>` : ''}
          <button class="btn btn-xs" data-nav="settings">⚙ 設定</button>
        </div>

        <!-- 2. MAIN 3-COLUMN ARENA (~70-75% Arena + ~25-30% Desktop Right Fixed Inspector) -->
        <main class="arena-main ${this.leftCollapsed ? 'left-collapsed' : ''} ${this.rightCollapsed ? 'right-collapsed' : ''}">
          <!-- LEFT COLUMN: Missions & Training -->
          <aside class="side-panel ${this.leftCollapsed ? 'is-collapsed' : ''} ${this.mobileDrawer === 'left' ? 'mobile-open' : ''}">
            <div class="side-panel-head">
              ${this.leftCollapsed ? '' : '<h3>🎯 任務與訓練</h3>'}
              <button class="btn btn-xs" data-action="toggle-left">${this.leftCollapsed ? '»' : '«'}</button>
            </div>
            <div class="side-panel-body">
              ${s.missions.map((m, idx) => {
                const myProg = getMissionProgress(m, human.id);
                const myDone = isMissionCompletedBy(m, human.id);
                const pct = Math.min(100, (myProg / 12) * 100);
                const canAdv = isHumanTurn && canSpendMissionPoints(s, idx, 1).ok;
                const isSel = this.inspected?.zone === 'mission' && inspectedKey === m.id;
                return `
                  <div class="mission-mini-card ${myDone ? 'is-done' : ''} ${isSel ? 'is-selected' : ''}" data-hover-card="${m.id}" data-hover-zone="mission">
                    <div class="mission-mini-top">
                      <span class="mission-mini-name" data-inspect-mission="${idx}">${m.nameZh}</span>
                      <span class="pill-badge ${myDone ? 'pill-badge--gold' : ''}">${myProg}/12</span>
                    </div>
                    <div class="mission-bar-wrap"><div class="mission-bar-fill" style="width:${pct}%"></div></div>
                    ${comp ? `
                      <div class="mission-opp-dots">
                        ${s.players.filter(pl => !pl.isHuman).map(pl => `<span>${pl.nameZh.replace('（AI）', '')}:${getMissionProgress(m, pl.id)}</span>`).join(' · ')}
                      </div>
                    ` : ''}
                    <div class="mission-mini-foot">
                      <span>${myDone ? '★ 已登頂' : m.topReward.textZh}</span>
                      ${!myDone ? `
                        <button class="btn btn-xs ${canAdv ? 'btn-gold' : ''}" data-spend-mission="${idx}" ${canAdv ? '' : 'disabled'}>+1 推進</button>
                      ` : ''}
                    </div>
                  </div>
                `;
              }).join('')}

              <div style="margin-top:12px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                  <strong style="color:var(--bronze-bright); font-family:var(--font-zh-display); font-size:1rem;">✦ 訓練軌（第 ${human.trainingStep}/14 格）</strong>
                  <span style="font-size:max(13px,0.78rem); color:var(--silver);">燃燒上限 ${burnLim}</span>
                </div>
                <div class="training-steps-grid">
                  ${TRAINING_TRACK.map(node => `
                    <div class="tr-node ${human.trainingStep > node.step ? 'is-passed' : ''} ${human.trainingStep === node.step ? 'is-current' : ''} ${node.milestone ? 'is-milestone' : ''}"
                         title="第 ${node.step} 格：${node.labelZh}">
                      ${node.milestone ? node.milestone.replace('TIER_', 'T').replace('ATIUM', '✦') : node.step}
                    </div>
                  `).join('')}
                </div>
                <div style="margin-top:8px; font-size:max(13px,0.8rem); color:var(--silver); display:flex; gap:6px; flex-wrap:wrap;">
                  <span class="pill-badge ${human.unlockedTiers[1] ? 'pill-badge--gold' : ''}">I階 ${human.unlockedTiers[1] ? '✓' : '鎖'}</span>
                  <span class="pill-badge ${human.unlockedTiers[2] ? 'pill-badge--gold' : ''}">II階 ${human.unlockedTiers[2] ? '✓' : '鎖'}</span>
                  <span class="pill-badge ${human.unlockedTiers[3] ? 'pill-badge--gold' : ''}">III階 ${human.unlockedTiers[3] ? '✓' : '鎖'}</span>
                </div>
              </div>
            </div>
          </aside>

          <!-- CENTER COLUMN: 6 Market Cards + In-Play & Allies -->
          <section class="arena-center">
            <div class="market-panel">
              <div class="market-toolbar">
                <h3>🏛 市場（6 張可購牌 · 點擊檢視能力）</h3>
                <div class="market-deck-stats">
                  <span>市場牌庫：<strong>${s.market.deck.length}</strong></span>
                  <button class="btn btn-xs" data-open-pile="eliminated">移除堆 (${s.market.eliminated.length})</button>
                  <button class="btn btn-xs ${isHumanTurn && human.coins >= 2 ? 'btn-gold' : ''}" data-action="buy-boxing" ${isHumanTurn && human.coins >= 2 ? '' : 'disabled'}>
                    🪙 買拳幣 (2 金)
                  </button>
                </div>
              </div>
              <div class="market-grid">
                ${s.market.row.map((card, slotIdx) => {
                  if (!card) return `<div style="aspect-ratio:5/7; border:1px dashed rgba(213,223,231,0.18); border-radius:10px; display:flex; align-items:center; justify-content:center; color:var(--text-muted);">空位</div>`;
                  const effCost = getMarketCardCost(s, card);
                  const canBuy = isHumanTurn && human.coins >= effCost;
                  const isSel = this.inspected?.zone === 'market' && inspectedKey === card.uid;
                  return `
                    <button class="card-slot-btn ${canBuy ? 'is-affordable' : ''} ${isSel ? 'is-selected' : ''}"
                            data-inspect-market="${slotIdx}"
                            data-hover-card="${card.uid}" data-hover-zone="market">
                      <span class="card-slot-badge">🪙 ${effCost}${effCost > card.cost ? ' (+1稅)' : ''}</span>
                      ${this.renderCardStageHtml(card)}
                    </button>
                  `;
                }).join('')}
              </div>
            </div>

            <!-- In-Play & Allies Zone -->
            <div class="play-zone-panel">
              <div class="zone-row-title">
                <span>⚡ 本回合已打出（${human.inPlay.length}）｜🛡 你的盟友（${human.allies.length}）</span>
                <span style="color:var(--bronze-bright);">
                  本回合金屬上限：${human.tokenBurnsUsedThisTurn}/${burnLim}（剩餘 ${remBurns}）
                </span>
              </div>
              <div class="inplay-strip">
                ${human.allies.map((ally, aIdx) => {
                  const ready = isHumanTurn && (canActivateAlly(s, ally.uid).ok || (ally.secondaryBurning && canActivateAlly(s, ally.uid, { isSecondary: true }).ok));
                  const isSel = this.inspected?.zone === 'ally' && inspectedKey === ally.uid;
                  return `
                    <button class="played-chip is-ally ${ready ? 'is-ready' : ''} ${isSel ? 'is-selected' : ''}"
                            data-inspect-ally="${aIdx}" data-hover-card="${ally.uid}" data-hover-zone="ally">
                      🛡 ${ally.nameZh}（防 ${ally.defense}）${ally.ongoing?.defender ? '【守護】' : ''}${ready ? ' · 可啟動' : ''}
                    </button>
                  `;
                }).join('')}
                ${human.inPlay.map((c, ipIdx) => {
                  const hasSec = !!(c.secondary && !c.secondaryActivated);
                  const isSel = this.inspected?.zone === 'inPlay' && inspectedKey === c.uid;
                  return `
                    <button class="played-chip ${hasSec ? 'has-secondary' : ''} ${isSel ? 'is-selected' : ''}"
                            data-inspect-inplay="${ipIdx}" data-hover-card="${c.uid}" data-hover-zone="inPlay">
                      ${c.nameZh}${hasSec ? ` · 次級+${c.secondary.count || 1}${METALS[c.secondary.metal]?.zh || ''}` : ''}
                    </button>
                  `;
                }).join('')}
                ${human.cardsUsedAsMetal.map(c => `
                  <span class="played-chip" style="opacity:0.78; cursor:default;">
                    ⟳ ${c.nameZh} → 作【${METALS[c.usedAsMetalFor]?.zh || ''}】
                  </span>
                `).join('')}
                ${human.allies.length === 0 && human.inPlay.length === 0 && human.cardsUsedAsMetal.length === 0
                  ? `<span style="color:var(--text-muted); font-size:0.9rem;">點擊手牌、市場牌、任務或敵方公開卡牌，右側面板將即時顯示繁中完整能力與合法行動。</span>`
                  : ''}
              </div>
            </div>
          </section>

          <!-- RIGHT COLUMN (Desktop ~25-30% Fixed Inspector + Clickable Action Log) -->
          <aside class="side-panel side-panel--right ${this.rightCollapsed ? 'is-collapsed' : ''} ${this.mobileDrawer === 'right' ? 'mobile-open' : ''}">
            <div class="side-panel-head">
              <button class="btn btn-xs" data-action="toggle-right">${this.rightCollapsed ? '«' : '»'}</button>
              ${this.rightCollapsed ? '' : '<h3>🔎 卡牌詳情與紀錄</h3>'}
            </div>
            <div class="side-panel-body">
              <div class="desktop-only-inspector">
                ${this.renderDesktopCardInspector()}
              </div>

              <div style="margin-top:12px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                  <strong style="color:var(--silver); font-size:0.92rem;">📜 行動紀錄（點擊含卡名紀錄可檢視）</strong>
                  <button class="btn btn-xs" data-action="export-log">⬇ 匯出</button>
                </div>
                <div class="log-box">
                  ${s.log.slice(0, 48).map((entry, logIdx) => `
                    <div class="log-entry cat-${entry.category} ${entry.meta?.cardId ? 'has-card-link' : ''}"
                         ${entry.meta?.cardId ? `data-inspect-log-card="${entry.meta.cardId}" title="點擊檢視相關卡牌"` : ''}>
                      <span style="color:var(--text-muted);">[T${entry.turn}]</span> ${entry.text}
                    </div>
                  `).join('')}
                </div>
              </div>
            </div>
          </aside>
        </main>

        <!-- 3. PLAYER RESOURCE & 8-METAL ALLOMANCY BAR -->
        <section class="player-bar">
          <div class="player-stats-cluster">
            <button class="char-mini-btn" data-inspect-char="true" data-hover-card="${ch.id}" data-hover-zone="character" title="檢視角色專屬能力">
              <img src="${ch.art}" alt="${ch.nameZh}" />
              <div style="text-align:left;">
                <div style="font-family:var(--font-zh-display); font-weight:800; color:var(--bronze-bright); font-size:1rem;">${ch.nameZh}</div>
                <div style="font-size:max(13px,0.75rem); color:var(--silver);">
                  ${comp && s.targetHolderIndex === s.humanPlayerIndex ? '🎯 持有目標' : '點擊檢視角色'}
                </div>
              </div>
            </button>

            <div class="res-pill is-hp">❤ <strong>${human.hp}</strong><span style="opacity:0.75;">/${human.maxHp}</span></div>
            <div class="res-pill is-coin">🪙 <strong>${human.coins}</strong></div>
            <div class="res-pill is-combat">⚔ <strong>${human.combat}</strong></div>
            <div class="res-pill is-mission">🎯 <strong>${human.missionPoints}</strong></div>
            ${human.boxings > 0 ? `
              <button class="btn btn-sm btn-gold" data-action="spend-boxing" ${isHumanTurn ? '' : 'disabled'}>拳幣 ×${human.boxings} (+1金)</button>
            ` : ''}
            <button class="res-pill is-atium" data-action="burn-atium" title="點擊燃燒 1 枚鉵金（萬能金屬）" ${isHumanTurn && human.atium > 0 ? '' : 'disabled'}>
              ✦ 鉵金 <strong>${human.atium}</strong>
            </button>
          </div>

          <div class="metals-bar" aria-label="八種基礎金屬操作區">
            ${METAL_ORDER.map(mId => {
              const m = METALS[mId];
              const tok = human.metals[mId];
              const isBurn = tok.burnedThisTurn || tok.flaredThisTurn;
              const stateText = tok.flaredThisTurn ? '強燃中' : tok.burnedThisTurn ? '燃燒中' : tok.flared ? '待刷新' : '可用';
              return `
                <button class="metal-btn ${isBurn ? 'is-burning' : ''} ${tok.flared && !isBurn ? 'is-flared' : ''}"
                        data-open-metal="${mId}" title="${m.zh} (${m.en}) — ${stateText}">
                  ${renderMetalToken(mId, { size: 32, flared: tok.flared, active: isBurn })}
                  <span>${m.zh}</span>
                  <div class="metal-state-dot">${stateText}</div>
                </button>
              `;
            }).join('')}
          </div>
        </section>

        <!-- 4. BOTTOM HAND & TURN CONTROLS -->
        <section class="hand-dock">
          <div class="deck-piles">
            <button class="pile-btn" data-open-pile="deck"><span>🂠 牌庫</span><strong>${human.deck.length}</strong></button>
            <button class="pile-btn" data-open-pile="discard"><span>♻ 棄牌堆</span><strong>${human.discard.length}</strong></button>
          </div>

          <div class="hand-cards-strip">
            ${human.hand.length === 0
              ? `<div style="color:var(--text-muted); padding:16px;">目前手牌已全數使用。</div>`
              : human.hand.map((card, hIdx) => {
                  const isSel = this.inspected?.zone === 'hand' && inspectedKey === card.uid;
                  const canPay = isHumanTurn && (!card.primary?.metal || getPaymentOptionsForMetal(s, card.primary.metal).length > 0);
                  return `
                    <div class="hand-card-wrap ${card.type === 'ally' ? 'is-landscape-hand' : ''}">
                      <button class="card-slot-btn ${canPay ? 'is-playable' : ''} ${isSel ? 'is-selected' : ''}"
                              data-inspect-hand="${hIdx}"
                              data-hover-card="${card.uid}" data-hover-zone="hand">
                        ${this.renderCardStageHtml(card)}
                      </button>
                    </div>
                  `;
                }).join('')
            }
          </div>

          <div class="turn-controls">
            ${comp && human.hand.some(c => c.offTurn?.sense > 0) && isHumanTurn ? `
              <button class="btn btn-sm" data-action="open-sense-modal">👁 感官壓制</button>
            ` : ''}
            <button class="btn btn-primary" data-action="request-end-turn"
                    ${!isHumanTurn || pending || isGameOver || this.isReplayingEnemy ? 'disabled' : ''}
                    style="padding:13px 16px; font-size:1.05rem;">
              ${this.isReplayingEnemy ? '⏳ 敵方行動中…' : '⏭ 結束回合'}
            </button>
            <div style="display:flex; gap:6px;">
              <button class="btn btn-xs" data-action="cycle-font" style="flex:1;">Aa</button>
              <button class="btn btn-xs" data-nav="rules" style="flex:1;">規則</button>
              <button class="btn btn-xs" data-nav="home" style="flex:1;">首頁</button>
            </div>
          </div>
        </section>

        <!-- LAYER 2 MOBILE BOTTOM SHEET INSPECTOR (Direct Horizontal Swipe!) -->
        ${isMobile && this.inspected && !this.lightboxOpen ? this.renderMobileBottomSheet() : ''}

        <!-- PENDING INTERACTIVE CHOICE MODAL / OVERLAY MODALS / GAME OVER -->
        ${pending ? this.renderPendingChoiceModal(pending) : ''}
        ${!pending && this.overlayModal ? this.renderOverlayModal(this.overlayModal) : ''}
        ${isGameOver ? this.renderGameOverModal() : ''}
      </div>
    `;
  }

  renderSoloBossBar(s) {
    const lr = s.lordRuler;
    const track = getDominanceTrack(s);
    const curRow = getCurrentDominanceRow(s);
    const atkLrCheck = canAttackLordRuler(s);
    return `
      <header class="boss-bar">
        <div class="boss-identity">
          <div>
            <div style="font-family:var(--font-zh-display); font-weight:900; color:var(--bronze-bright); font-size:1.2rem;">👑 統御主 THE LORD RULER</div>
            <div style="font-size:max(13px,0.8rem); color:var(--silver);">第 ${s.turn} 回合｜${track.nameZh}｜剩餘挑戰牌：<strong>${lr.deck.length}</strong></div>
          </div>
          <div class="boss-hp-pill">
            <span class="boss-hp-num">${lr.hp}<small style="font-size:0.62em; color:var(--silver);">/${lr.maxHp}</small></span>
            <div class="boss-hp-bar"><div class="boss-hp-fill" style="width:${(lr.hp / lr.maxHp) * 100}%"></div></div>
          </div>
          <button class="dominance-strip" data-action="open-dominance" title="點擊查看完整統御軌道">
            <span class="dom-x-badge">X = ${lr.dominanceValue}</span>
            <div class="dom-meta">
              <div><strong>第 ${lr.dominanceRowIndex + 1}/7 階</strong> · 檢查統御軌道</div>
              <div>${curRow.descZh}</div>
            </div>
          </button>
        </div>

        <div class="boss-actions">
          <button class="btn btn-sm ${atkLrCheck.ok ? 'btn-danger' : ''}" data-action="attack-lr" ${atkLrCheck.ok ? '' : 'disabled'}>
            ⚔ 攻擊統御主 ${s.player.combat > 0 ? `(${s.player.combat})` : ''}
          </button>
          <button class="btn btn-xs" data-action="cycle-font">Aa ${FONT_SIZE_LABELS[this.settings.fontScale]}</button>
          <button class="btn btn-xs" data-action="toggle-bgm">${this.settings.bgmEnabled ? '🔊' : '🔇'}</button>
          <button class="btn btn-xs" data-nav="settings">⚙</button>
          <button class="btn btn-xs" data-nav="home">首頁</button>
        </div>
      </header>
    `;
  }

  renderCompetitiveOpponentsBar(s, isHumanTurn) {
    const human = getHumanPlayer(s);
    const opps = s.players.filter(pl => !pl.isHuman);
    const atkCheck = isHumanTurn ? canAttackCompetitivePlayers(s) : { ok: false };
    const targetInfo = getCompetitiveAttackTargets(s);
    const diffZh = { easy: '簡單', normal: '一般', hard: '困難' }[s.aiDifficulty] || '一般';

    return `
      <header class="opponents-bar">
        <div class="opponents-bar-top">
          <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
            <strong style="font-family:var(--font-zh-display); color:var(--bronze-bright); font-size:1.15rem;">
              ⚔ 鎔金術對決（1v${s.aiCount} · ${diffZh} AI）
            </strong>
            <span class="pill-badge pill-badge--blue">第 ${s.turn} 回合</span>
            ${s.targetHolderIndex !== null
              ? `<span class="pill-badge pill-badge--red">🎯 目標持有者：${s.players[s.targetHolderIndex]?.nameZh}</span>`
              : `<span class="pill-badge">雙人對決（無目標指示物）</span>`}
          </div>
          <div class="boss-actions">
            <button class="btn btn-sm ${atkCheck.ok ? 'btn-danger' : ''}" data-action="attack-comp-players" ${atkCheck.ok ? '' : 'disabled'}>
              ⚔ ${targetInfo.labelZh || '攻擊對手'} ${human.combat > 0 ? `(${human.combat})` : ''}
            </button>
            <button class="btn btn-xs" data-action="cycle-font">Aa ${FONT_SIZE_LABELS[this.settings.fontScale]}</button>
            <button class="btn btn-xs" data-action="toggle-bgm">${this.settings.bgmEnabled ? '🔊' : '🔇'}</button>
            <button class="btn btn-xs" data-nav="settings">⚙</button>
            <button class="btn btn-xs" data-nav="home">首頁</button>
          </div>
        </div>

        <div class="opponents-cards-row">
          ${opps.map(opp => {
            const ch = getCharacterById(opp.characterId);
            const isTarget = s.targetHolderIndex === opp.seatIndex;
            const isTurn = s.activePlayerIndex === opp.seatIndex;
            const expanded = !!this.expandedOpponents[opp.id] || opps.length === 1;
            const doneMissions = s.missions.filter(m => isMissionCompletedBy(m, opp.id)).length;
            return `
              <div class="opp-panel ${isTarget ? 'is-target-holder' : ''} ${isTurn ? 'is-active-turn' : ''} ${opp.eliminated ? 'is-eliminated' : ''}">
                <div class="opp-panel-head" data-toggle-opp="${opp.id}">
                  <div class="opp-panel-id">
                    <img class="opp-avatar" src="${ch.art}" alt="${ch.nameZh}" />
                    <div>
                      <div style="font-weight:800; color:#FFF;">
                        ${opp.nameZh}
                        ${isTarget ? '<span class="pill-badge pill-badge--red" style="margin-left:4px;">🎯 目標</span>' : ''}
                        ${opp.eliminated ? '<span class="pill-badge" style="margin-left:4px;">☠ 淘汰</span>' : ''}
                      </div>
                      <div style="font-size:max(13px,0.78rem); color:var(--silver);">
                        任務 ${doneMissions}/3 · 訓練 T${opp.trainingStep} · 鉵金 ${opp.atium}
                      </div>
                    </div>
                  </div>
                  <div style="text-align:right;">
                    <div class="opp-hp-val">❤ ${opp.hp}</div>
                    <div style="font-size:max(13px,0.74rem); color:var(--mist-blue);">${expanded ? '▲ 收合' : '▼ 詳情'}</div>
                  </div>
                </div>

                <div class="opp-meta-row">
                  <span>🂠 手牌 ${opp.hand.length}（隱藏）</span>
                  <span>· 牌庫 ${opp.deck.length}</span>
                  <span>· 棄牌 ${opp.discard.length}</span>
                  <span>· 盟友 ${opp.allies.length}</span>
                </div>

                ${expanded ? `
                  <div class="opp-expanded-body">
                    <div style="font-size:max(13px,0.8rem); color:var(--bronze-bright);">公開盟友（點擊檢視或攻擊）：</div>
                    <div class="opp-public-chips">
                      ${opp.allies.length === 0
                        ? `<span style="font-size:max(13px,0.78rem); color:var(--text-muted);">無場上盟友</span>`
                        : opp.allies.map((ally, aIdx) => `
                            <button class="played-chip is-enemy-ally"
                                    data-inspect-enemy-ally="${opp.seatIndex}:${aIdx}"
                                    data-hover-card="${ally.uid}" data-hover-zone="enemyAlly">
                              🛡 ${ally.nameZh} (防${ally.defense})${ally.ongoing?.defender ? '【守護】' : ''}
                            </button>
                          `).join('')
                      }
                    </div>
                    <div style="display:flex; gap:6px; flex-wrap:wrap;">
                      <button class="btn btn-xs" data-inspect-opp-char="${opp.seatIndex}">檢視角色卡</button>
                      ${opp.discard.length > 0 ? `<button class="btn btn-xs" data-open-opp-discard="${opp.seatIndex}">查看公開棄牌 (${opp.discard.length})</button>` : ''}
                    </div>
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </header>
    `;
  }

  /* ==================== LAYER 2: DESKTOP FIXED INSPECTOR & MOBILE BOTTOM SHEET ==================== */

  renderDesktopCardInspector() {
    if (!this.inspected || !this.inspected.card) {
      return `
        <div class="inspector-box">
          <div style="color:var(--text-muted); font-size:0.94rem; line-height:1.6;">
            <strong style="color:var(--bronze-bright); display:block; margin-bottom:4px;">🔎 統一卡牌檢視面板</strong>
            點擊任意市場牌、手牌、場上牌、盟友、任務、角色、爪牙或對手公開卡牌，此處會即時顯示繁中完整能力、關鍵字與合法行動（支援鍵盤 ← / → 切換）。
          </div>
        </div>
      `;
    }

    const ins = this.inspected;
    const card = ins.card;
    const total = ins.list?.length || 1;
    const hasNav = total > 1;
    const isLandscape = card.type === 'character' || card.type === 'ally' || card.type === 'adversary';
    const renderOpts = this.getCardRenderOpts(ins);
    const breakdownHtml = renderStructuredAbilityBlocks(card, { zone: ins.zone, zhPriority: this.settings.zhPriority, state: this.state });
    const actionsHtml = this.screen === 'battle' ? this.renderInspectorActionButtons(ins) : '';

    return `
      <div class="inspector-box">
        <div class="ins-nav-bar">
          <div class="ins-nav-group">
            ${hasNav ? `
              <button class="btn btn-xs" data-action="ins-prev" aria-label="上一張">‹</button>
              <span class="ins-counter">${ins.index + 1} / ${total}</span>
              <button class="btn btn-xs" data-action="ins-next" aria-label="下一張">›</button>
            ` : `<span class="ins-counter">檢視中</span>`}
          </div>
          <div class="ins-nav-group">
            <button class="btn btn-xs btn-gold" data-action="open-lightbox">🔍 放大卡牌</button>
            <button class="btn btn-xs" data-action="clear-inspect" aria-label="關閉檢視">✕</button>
          </div>
        </div>

        <div class="inspector-preview-row">
          <div class="inspector-preview-wrap ${isLandscape ? 'inspector-preview-wrap--landscape' : ''}" data-action="open-lightbox" title="點擊放大檢視高解析原圖">
            ${this.renderCardStageHtml(card, renderOpts)}
          </div>
          <div style="flex:1; min-width:0; display:flex; flex-direction:column; gap:8px;">
            ${actionsHtml ? `<div class="inspector-actions">${actionsHtml}</div>` : `<div style="font-size:max(13px,0.82rem); color:var(--text-muted);">點擊左側縮圖或「放大卡牌」檢視全螢幕高解析卡面。</div>`}
          </div>
        </div>

        ${breakdownHtml}
      </div>
    `;
  }

  renderMobileBottomSheet() {
    const ins = this.inspected;
    const card = ins?.card;
    if (!card) return '';
    const total = ins.list?.length || 1;
    const hasNav = total > 1;
    const renderOpts = this.getCardRenderOpts(ins);
    const breakdownHtml = renderStructuredAbilityBlocks(card, { zone: ins.zone, zhPriority: this.settings.zhPriority, state: this.state });
    const actionsHtml = this.screen === 'battle' ? this.renderInspectorActionButtons(ins) : '';

    return `
      <section class="mobile-bottom-sheet ${this.bottomSheetExpanded ? 'is-expanded' : ''}" id="mb-mobile-bottom-sheet" role="region" aria-label="卡牌能力檢視面板">
        <div class="bs-drag-handle" data-action="toggle-bs-expand"><div class="bs-drag-bar"></div></div>
        <div class="bs-header">
          <div class="ins-nav-group">
            ${hasNav ? `
              <button class="btn btn-sm" data-action="ins-prev" aria-label="上一張">‹</button>
              <span class="ins-counter">${ins.index + 1} / ${total}</span>
              <button class="btn btn-sm" data-action="ins-next" aria-label="下一張">›</button>
            ` : `<strong style="color:var(--bronze-bright);">${card.nameZh || card.nameEn}</strong>`}
          </div>
          <div class="ins-nav-group">
            <button class="btn btn-sm btn-gold" data-action="open-lightbox">🔍 放大</button>
            <button class="btn btn-sm" data-action="toggle-bs-expand">${this.bottomSheetExpanded ? '▾ 收合' : '▴ 展開'}</button>
            <button class="btn btn-sm" data-action="clear-inspect" aria-label="關閉">✕</button>
          </div>
        </div>
        ${hasNav ? `<div class="bs-swipe-hint">← 左右滑動此面板直接切換相鄰卡牌（不誤觸出牌） →</div>` : ''}
        <div class="bs-body">
          <div class="bs-thumb-row">
            <div class="bs-thumb-wrap" data-action="open-lightbox">
              ${this.renderCardStageHtml(card, renderOpts)}
            </div>
            <div style="flex:1; min-width:0;">
              ${actionsHtml ? `<div class="inspector-actions">${actionsHtml}</div>` : ''}
            </div>
          </div>
          ${breakdownHtml}
        </div>
      </section>
    `;
  }

  renderInspectorActionButtons(ins) {
    const s = this.state;
    if (!s || !ins?.card) return '';
    const comp = isCompetitive(s);
    const isHumanTurn = !comp || s.activePlayerIndex === s.humanPlayerIndex;
    const human = getHumanPlayer(s);
    const card = ins.card;

    if (!isHumanTurn && ins.zone !== 'enemyAlly' && ins.zone !== 'enemyPublic') {
      return `<div class="reason-hint">目前為對手回合，暫不可執行主動操作。</div>`;
    }

    let html = '';
    if (ins.zone === 'market') {
      const slotIdx = ins.card._slotIdx ?? ins.meta?.slotIdx ?? s.market.row.findIndex(c => c && c.uid === card.uid);
      const buyCheck = canBuyMarketCard(s, slotIdx);
      html += `
        <button class="btn btn-sm ${buyCheck.ok ? 'btn-gold' : ''}" data-buy-slot="${slotIdx}" ${buyCheck.ok ? '' : 'disabled'}>
          🪙 購買此牌（${getMarketCardCost(s, card)} 金幣）
        </button>
        ${!buyCheck.ok ? `<div class="reason-hint">${buyCheck.reason}</div>` : ''}
      `;
      if (human.unlockedTiers[2] && !human.tier2UsedThisTurn && card.type === 'action') {
        const t2 = canBuyMarketCard(s, slotIdx, { useTier2Eliminate: true });
        html += `
          <button class="btn btn-sm ${t2.ok ? 'btn-primary' : ''}" data-buy-slot-t2="${slotIdx}" ${t2.ok ? '' : 'disabled'}>
            ✦ 發動角色 II 階：購買並直接移除
          </button>
        `;
      }
    } else if (ins.zone === 'hand') {
      if (!card.primary?.metal) {
        html += `<button class="btn btn-sm btn-primary" data-play-hand="${card.uid}" data-pay-idx="0">▶ 直接打出【${card.nameZh}】</button>`;
      } else {
        const payOpts = getPaymentOptionsForMetal(s, card.primary.metal);
        if (payOpts.length > 0) {
          html += payOpts.map((opt, i) => `
            <button class="btn btn-sm btn-primary" data-play-hand="${card.uid}" data-pay-idx="${i}">▶ ${opt.labelZh}</button>
          `).join('');
        } else {
          html += `<div class="reason-hint">無法打出：目前沒有可用的【${METALS[card.primary.metal]?.zh}】指示物、鉵金或額外燃燒額度。</div>`;
        }
      }

      // Card as Metal (sideways) & Refresh Flared Metal
      const pairing = getCardMetalPairing(card);
      const remBurns = getRemainingTokenBurns(s);
      if (pairing.length > 0 && remBurns > 0) {
        html += `<div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:4px;">` + pairing.map(m => `
          <button class="btn btn-xs" data-card-as-metal="${card.uid}" data-metal="${m}">
            ⟳ 橫置當作【${METALS[m].zh}】${card.savant ? '(+專家)' : ''}
          </button>
        `).join('') + `</div>`;
      }
      const flared = getFlaredMetals(s);
      const refreshable = pairing.filter(m => flared.includes(m));
      if (refreshable.length > 0) {
        html += `<div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:4px;">` + refreshable.map(m => `
          <button class="btn btn-xs" data-refresh-with-card="${card.uid}" data-metal="${m}">
            ♻ 棄牌刷新【${METALS[m].zh}】
          </button>
        `).join('') + `</div>`;
      }
    } else if (ins.zone === 'inPlay') {
      if (card.secondary && !card.secondaryActivated) {
        const payOpts = getPaymentOptionsForMetal(s, card.secondary.metal);
        if (payOpts.length > 0) {
          html += payOpts.map((opt, i) => `
            <button class="btn btn-sm btn-primary" data-pay-secondary="${card.uid}" data-pay-idx="${i}">⚡ 次級連鎖：${opt.labelZh}</button>
          `).join('');
        } else {
          html += `<div class="reason-hint">次級連鎖未滿足：尚無可用的【${METALS[card.secondary.metal]?.zh}】可投入。</div>`;
        }
      } else {
        html += `<div style="font-size:max(13px,0.84rem); color:var(--text-muted);">此牌本回合能力已結算完畢。</div>`;
      }
    } else if (ins.zone === 'ally') {
      const c1 = canActivateAlly(s, card.uid);
      html += `
        <button class="btn btn-sm ${c1.ok ? 'btn-primary' : ''}" data-act-ally="${card.uid}" ${c1.ok ? '' : 'disabled'}>⚡ 啟動盟友主能力</button>
        ${!c1.ok ? `<div class="reason-hint">${c1.reason}</div>` : ''}
      `;
      if (card.secondaryBurning) {
        const c2 = canActivateAlly(s, card.uid, { isSecondary: true });
        html += `
          <button class="btn btn-sm ${c2.ok ? 'btn-gold' : ''}" data-act-ally-sec="${card.uid}" ${c2.ok ? '' : 'disabled'}>✦ 啟動盟友進階能力</button>
          ${!c2.ok ? `<div class="reason-hint">${c2.reason}</div>` : ''}
        `;
      }
    } else if (ins.zone === 'enemyAlly' && comp) {
      const ownerSeat = ins.meta?.ownerSeat;
      const atkAlly = canAttackOpponentAlly(s, ownerSeat, card.uid);
      html += `
        <button class="btn btn-sm ${atkAlly.ok ? 'btn-danger' : ''}" data-attack-opp-ally="${ownerSeat}:${card.uid}" ${atkAlly.ok ? '' : 'disabled'}>
          ⚔ 擊敗此對手盟友（需 ${card.defense} 傷害）
        </button>
        ${!atkAlly.ok ? `<div class="reason-hint">${atkAlly.reason}</div>` : ''}
      `;
    } else if (ins.zone === 'character') {
      if (ins.meta?.isOpponent) {
        html += `<div style="font-size:max(13px,0.84rem); color:var(--text-muted);">對手角色板（唯讀檢視）</div>`;
      } else {
        const t1 = canActivateCharacterTier(s, 1);
        const t3 = canActivateCharacterTier(s, 3);
        html += `
          <button class="btn btn-sm ${t1.ok ? 'btn-primary' : ''}" data-action="activate-tier" data-tier="1" ${t1.ok ? '' : 'disabled'}>⚡ 發動 I 階能力</button>
          ${!t1.ok ? `<div class="reason-hint">${t1.reason}</div>` : ''}
          <button class="btn btn-sm ${t3.ok ? 'btn-gold' : ''}" data-action="activate-tier" data-tier="3" ${t3.ok ? '' : 'disabled'}>✦ 發動 III 階鉵金能力</button>
          ${!t3.ok ? `<div class="reason-hint">${t3.reason}</div>` : ''}
        `;
      }
    } else if (ins.zone === 'mission') {
      const mIdx = s.missions.findIndex(m => m.id === card.id);
      const canAdv = mIdx >= 0 ? canSpendMissionPoints(s, mIdx, 1) : { ok: false, reason: '' };
      html += `
        <button class="btn btn-sm ${canAdv.ok ? 'btn-gold' : ''}" data-spend-mission="${mIdx}" ${canAdv.ok ? '' : 'disabled'}>
          🎯 花費 1 任務點推進（目前 ${getMissionProgress(card, human.id)}/12）
        </button>
        ${!canAdv.ok ? `<div class="reason-hint">${canAdv.reason}</div>` : ''}
      `;
    } else if (ins.zone === 'adversary' && !comp) {
      const atkCheck = canAttackAdversaryShield(s, card.uid);
      html += `
        <button class="btn btn-sm ${atkCheck.ok ? 'btn-danger' : ''}" data-break-adv="${card.uid}" ${atkCheck.ok ? '' : 'disabled'}>
          ⚔ 擊破下一面護盾 ${atkCheck.ok ? `(${atkCheck.needed} 傷害)` : ''}
        </button>
        ${!atkCheck.ok ? `<div class="reason-hint">${atkCheck.reason}</div>` : ''}
      `;
    }
    return html;
  }

  /* ==================== PENDING CHOICE & OVERLAY MODALS ==================== */

  renderPendingChoiceModal(ch) {
    const s = this.state;
    const p = s.player;
    let bodyHtml = '';

    if (ch.type === 'cloud_reaction') {
      bodyHtml = `
        <div class="modal-options-grid">
          ${ch.options.map(o => `<button class="choice-opt-btn" data-resolve-choice='${JSON.stringify({ cardUid: o.uid })}'>🛡 ${o.labelZh}</button>`).join('')}
          <button class="choice-opt-btn" data-resolve-choice='{}'>承受完整 ${ch.rawAmount} 點傷害</button>
        </div>
      `;
    } else if (ch.type === 'pass_target') {
      bodyHtml = `
        <div class="modal-options-grid">
          ${ch.candidates.map(c => `<button class="choice-opt-btn" data-resolve-choice='${JSON.stringify({ newHolderIndex: c.seatIndex })}'>🎯 移交目標指示物給【${c.nameZh}】</button>`).join('')}
          <button class="choice-opt-btn" data-resolve-choice='{}'>保留目標指示物（下回合可對全場發動群體攻擊）</button>
        </div>
      `;
    } else if (ch.type === 'kill_opp_ally') {
      const oppAllies = [];
      getOpponents(s).forEach(opp => opp.allies.forEach(a => oppAllies.push({ opp, ally: a })));
      bodyHtml = `
        <div class="modal-options-grid">
          ${oppAllies.map(({ opp, ally }) => `<button class="choice-opt-btn" data-resolve-choice='${JSON.stringify({ ownerId: opp.id, allyUid: ally.uid })}'>⚔ 擊敗【${opp.nameZh}】的【${ally.nameZh}】</button>`).join('')}
        </div>
      `;
    } else if (ch.type === 'card_effect_choice') {
      bodyHtml = `
        <div class="modal-options-grid">
          ${ch.choices.map((c, i) => `<button class="choice-opt-btn" data-resolve-choice='${JSON.stringify({ index: i })}'>⚡ ${c.labelZh}</button>`).join('')}
        </div>
      `;
    } else if (ch.type === 'push_market') {
      bodyHtml = `
        <div class="modal-options-grid">
          ${s.market.row.map((c, idx) => c ? `<button class="choice-opt-btn" data-resolve-choice='${JSON.stringify({ slotIdx: idx })}'>✕ 移除【${c.nameZh}】（費用 ${c.cost}）</button>` : '').join('')}
          <button class="choice-opt-btn" data-resolve-choice='{}'>略過不移除</button>
        </div>
      `;
    } else if (ch.type === 'pull_discard') {
      bodyHtml = `
        <div class="modal-options-grid">
          ${p.discard.map(c => `<button class="choice-opt-btn" data-resolve-choice='${JSON.stringify({ cardUid: c.uid })}'>⬆ 拉回【${c.nameZh}】至牌庫頂</button>`).join('')}
          <button class="choice-opt-btn" data-resolve-choice='{}'>略過</button>
        </div>
      `;
    } else if (ch.type === 'soothe_eliminate') {
      const items = [
        ...p.hand.map(c => ({ zone: 'hand', zoneZh: '手牌', c })),
        ...p.inPlay.map(c => ({ zone: 'inPlay', zoneZh: '場上', c })),
        ...p.discard.map(c => ({ zone: 'discard', zoneZh: '棄牌', c })),
      ];
      bodyHtml = `
        <div class="modal-options-grid">
          ${items.map(it => `<button class="choice-opt-btn" data-resolve-choice='${JSON.stringify({ cardUid: it.c.uid, zone: it.zone })}'>🔥 移除 [${it.zoneZh}] 【${it.c.nameZh}】</button>`).join('')}
          <button class="choice-opt-btn" data-resolve-choice='{}'>略過（撫慰非強制）</button>
        </div>
      `;
    } else if (ch.type === 'seek_market' || ch.type === 'gain_market_free') {
      bodyHtml = `
        <div class="modal-options-grid">
          ${s.market.row.map((c, idx) => {
            if (!c) return '';
            if (ch.type === 'seek_market' && c.type !== 'action') return '';
            if ((c.cost || 0) > ch.maxCost) return '';
            return `<button class="choice-opt-btn" data-resolve-choice='${JSON.stringify({ slotIdx: idx })}'>✦ 【${c.nameZh}】（費用 ${c.cost}）<br><small style="color:var(--text-muted);">${c.primary?.textZh || ''}</small></button>`;
          }).join('')}
          <button class="choice-opt-btn" data-resolve-choice='{}'>略過</button>
        </div>
      `;
    } else if (ch.type === 'riot_ally') {
      const elig = p.allies.filter(a => a.burning && !a.riotedThisTurn);
      bodyHtml = `
        <div class="modal-options-grid">
          ${elig.map(a => `<button class="choice-opt-btn" data-resolve-choice='${JSON.stringify({ allyUid: a.uid })}'>⚡ 煽動【${a.nameZh}】：${a.burning.textZh}</button>`).join('')}
          <button class="choice-opt-btn" data-resolve-choice='{}'>略過</button>
        </div>
      `;
    } else if (ch.type === 'refresh_metal') {
      const fl = getFlaredMetals(s);
      bodyHtml = `
        <div class="modal-options-grid">
          ${fl.map(m => `<button class="choice-opt-btn" data-resolve-choice='${JSON.stringify({ metalId: m })}'>♻ 刷新【${METALS[m].zh}】</button>`).join('')}
        </div>
      `;
    } else if (ch.type === 'break_shield' && s.lordRuler) {
      bodyHtml = `
        <div class="modal-options-grid">
          ${s.lordRuler.adversaries.map(a => `<button class="choice-opt-btn" data-resolve-choice='${JSON.stringify({ advUid: a.uid })}'>⚔ 擊破【${a.nameZh}·${a.subtitleZh}】1 面護盾</button>`).join('')}
        </div>
      `;
    } else if (ch.type === 'gain_eliminated' || ch.type === 'play_eliminated_top') {
      const pool = ch.type === 'play_eliminated_top'
        ? s.market.eliminated.filter(c => c.type === 'action' && c.primary?.effects)
        : s.market.eliminated;
      bodyHtml = `
        <div class="modal-options-grid">
          ${pool.map(c => `<button class="choice-opt-btn" data-resolve-choice='${JSON.stringify({ cardUid: c.uid })}'>✦ 【${c.nameZh}】</button>`).join('')}
          <button class="choice-opt-btn" data-resolve-choice='{}'>略過</button>
        </div>
      `;
    } else if (ch.type === 'dominance_choice') {
      const opts = [];
      if (ch.mode === 'flare_or_damage' || ch.mode === 'flare_only' || ch.mode === 'flare_or_ally') {
        for (const m of getUnflaredMetals(s)) {
          opts.push(`<button class="choice-opt-btn" data-resolve-choice='${JSON.stringify({ action: 'flare', metalId: m })}'>💥 強燃【${METALS[m].zh}】</button>`);
        }
      }
      if (ch.mode === 'ally_or_damage' || ch.mode === 'defeat_ally_only' || ch.mode === 'flare_or_ally') {
        for (const a of p.allies) {
          opts.push(`<button class="choice-opt-btn" data-resolve-choice='${JSON.stringify({ action: 'defeat_ally', allyUid: a.uid })}'>✕ 擊敗盟友【${a.nameZh}】</button>`);
        }
      }
      if (ch.mode === 'discard_hand') {
        for (const c of p.hand) {
          opts.push(`<button class="choice-opt-btn" data-resolve-choice='${JSON.stringify({ cardUid: c.uid })}'>棄置手牌【${c.nameZh}】</button>`);
        }
      }
      if (ch.damage) {
        opts.push(`<button class="choice-opt-btn" style="border-color:var(--empire-red-bright);" data-resolve-choice='${JSON.stringify({ takeDamage: true })}'>承受 ${ch.damage} 點傷害</button>`);
      }
      bodyHtml = `<div class="modal-options-grid">${opts.join('')}</div>`;
    }

    return `
      <div class="modal-backdrop">
        <div class="modal-card">
          <h3>${ch.titleZh || '請做出選擇'}</h3>
          <p style="margin:0; color:var(--silver);">${ch.descZh || ''}</p>
          ${bodyHtml}
        </div>
      </div>
    `;
  }

  renderOverlayModal(modal) {
    const s = this.state;
    const human = s ? getHumanPlayer(s) : null;

    if (modal.type === 'confirm_end_turn') {
      return `
        <div class="modal-backdrop" data-action="close-modal">
          <div class="modal-card" style="max-width:560px;" onclick="event.stopPropagation()">
            <h3>⚠ 確認結束回合？</h3>
            <p style="margin:0 0 12px; color:var(--silver);">系統偵測到你本回合尚有以下未使用資源或可執行行動：</p>
            <ul style="margin:0 0 18px; padding-left:20px; color:var(--bronze-bright); line-height:1.7;">
              ${(modal.warnings || []).map(w => `<li>${w}</li>`).join('')}
            </ul>
            <div style="display:flex; justify-content:flex-end; gap:10px; flex-wrap:wrap;">
              <button class="btn" data-action="close-modal">返回繼續操作</button>
              <button class="btn btn-primary" data-action="confirm-end-turn-now">⏭ 仍要結束回合</button>
            </div>
          </div>
        </div>
      `;
    }

    if (modal.type === 'sense_prompt' && s && human) {
      const senseCards = human.hand.filter(c => c.offTurn?.sense > 0);
      const opps = getOpponents(s);
      return `
        <div class="modal-backdrop" data-action="close-modal">
          <div class="modal-card" style="max-width:600px;" onclick="event.stopPropagation()">
            <h3>👁 發動感官壓制（SENSE）</h3>
            <p style="margin:0 0 12px; color:var(--silver);">棄置一張含 SENSE 的錫金屬牌，阻擋指定對手下一次任務推進。</p>
            <div class="modal-options-grid">
              ${senseCards.flatMap(c => opps.map(opp => `
                <button class="choice-opt-btn" data-cast-sense="${c.uid}:${opp.seatIndex}">
                  👁 棄置【${c.nameZh}】（SENSE ${c.offTurn.sense}）壓制【${opp.nameZh}】
                </button>
              `)).join('')}
            </div>
            <div style="margin-top:14px; text-align:right;"><button class="btn" data-action="close-modal">取消</button></div>
          </div>
        </div>
      `;
    }

    if (modal.type === 'metal_action' && s) {
      const mId = modal.metalId;
      const m = METALS[mId];
      const tok = human.metals[mId];
      const bCheck = canBurnToken(s, mId);
      const fCheck = canFlareToken(s, mId);
      return `
        <div class="modal-backdrop" data-action="close-modal">
          <div class="modal-card" style="max-width:520px;" onclick="event.stopPropagation()">
            <div style="display:flex; align-items:center; gap:14px; margin-bottom:12px;">
              ${renderMetalToken(mId, { size: 58, flared: tok.flared, active: tok.burnedThisTurn || tok.flaredThisTurn })}
              <div>
                <h3 style="margin:0;">${m.zh}（${m.en}）</h3>
                <div style="color:var(--silver); font-size:0.9rem;">${m.role}｜狀態：${tok.flaredThisTurn ? '強燃中' : tok.burnedThisTurn ? '燃燒中' : tok.flared ? '已強燃待刷新' : '可用'}</div>
              </div>
            </div>
            <div style="display:flex; flex-direction:column; gap:10px;">
              <button class="btn ${bCheck.ok ? 'btn-primary' : ''}" data-exec-burn="${mId}" ${bCheck.ok ? '' : 'disabled'}>🔥 燃燒【${m.zh}】（計入本回合燃燒上限）</button>
              ${!bCheck.ok ? `<div class="reason-hint">${bCheck.reason}</div>` : ''}
              <button class="btn ${fCheck.ok ? 'btn-gold' : ''}" data-exec-flare="${mId}" ${fCheck.ok ? '' : 'disabled'}>💥 強燃【${m.zh}】（不計上限，須先刷新才能再用）</button>
              ${!fCheck.ok ? `<div class="reason-hint">${fCheck.reason}</div>` : ''}
              <button class="btn" data-action="close-modal">取消</button>
            </div>
          </div>
        </div>
      `;
    }

    if (modal.type === 'dominance' && s?.lordRuler) {
      const track = getDominanceTrack(s);
      return `
        <div class="modal-backdrop" data-action="close-modal">
          <div class="modal-card" onclick="event.stopPropagation()">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
              <h3>👑 ${track.nameZh}（${track.nameEn}）</h3>
              <button class="btn btn-sm" data-action="close-modal">✕ 關閉</button>
            </div>
            <div style="display:flex; flex-direction:column; gap:7px;">
              ${track.rows.map((row, idx) => `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding:10px 13px; border-radius:9px;
                            background:${idx === s.lordRuler.dominanceRowIndex ? 'rgba(140,57,69,0.38)' : 'rgba(12,17,23,0.85)'};
                            border:1.5px solid ${idx === s.lordRuler.dominanceRowIndex ? 'var(--bronze-bright)' : 'rgba(213,223,231,0.16)'};">
                  <strong>第 ${idx + 1} 階｜X = ${row.x}</strong>
                  <span style="color:var(--silver);">${row.descZh}</span>
                  ${idx === s.lordRuler.dominanceRowIndex ? '<span class="pill-badge pill-badge--gold">目前位置</span>' : ''}
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      `;
    }

    if (modal.type === 'pile' && s) {
      let title = '';
      let cards = [];
      let zone = 'discard';
      if (modal.pile === 'deck') {
        title = `🂠 你的抽牌堆（剩餘 ${human.deck.length} 張 · 依牌序隱藏，僅顯示張數統計）`;
        // Group counts without revealing exact draw order!
        const counts = new Map();
        for (const c of human.deck) {
          const k = c.nameZh;
          counts.set(k, (counts.get(k) || 0) + 1);
        }
        return `
          <div class="modal-backdrop" data-action="close-modal">
            <div class="modal-card" onclick="event.stopPropagation()">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                <h3>${title}</h3>
                <button class="btn btn-sm" data-action="close-modal">✕</button>
              </div>
              <div class="modal-options-grid">
                ${[...counts.entries()].map(([name, cnt]) => `<div class="choice-opt-btn" style="cursor:default;">${name} × ${cnt}</div>`).join('') || '<p>牌庫已空。</p>'}
              </div>
            </div>
          </div>
        `;
      } else if (modal.pile === 'discard') {
        title = `♻ 你的棄牌堆（${human.discard.length} 張 · 點擊檢視能力）`;
        cards = human.discard;
        zone = 'discard';
      } else if (modal.pile === 'eliminated') {
        title = `🔥 移除堆（${s.market.eliminated.length} 張）${s.market.canBuyEliminatedThisTurn ? ' — 本回合可購買！' : ''}`;
        cards = s.market.eliminated;
        zone = 'discard';
      } else if (modal.pile === 'opp_discard') {
        const opp = s.players[modal.seatIndex];
        title = `♻ 【${opp?.nameZh}】公開棄牌堆（${opp?.discard.length || 0} 張）`;
        cards = opp?.discard || [];
        zone = 'enemyPublic';
      }

      return `
        <div class="modal-backdrop" data-action="close-modal">
          <div class="modal-card" style="max-width:920px;" onclick="event.stopPropagation()">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
              <h3>${title}</h3>
              <button class="btn btn-sm" data-action="close-modal">✕ 關閉</button>
            </div>
            <div class="comp-grid" style="grid-template-columns:repeat(auto-fill, minmax(170px, 1fr));">
              ${cards.length === 0 ? `<div style="color:var(--text-muted);">目前無卡牌。</div>` : cards.map((c, i) => `
                <div class="comp-item" data-inspect-pile-card="${modal.pile}:${modal.seatIndex ?? 0}:${i}">
                  ${this.renderCardStageHtml(c)}
                  <strong style="font-size:0.9rem;">${c.nameZh}</strong>
                  ${modal.pile === 'eliminated' && s.market.canBuyEliminatedThisTurn ? `
                    <button class="btn btn-xs btn-gold" data-buy-elim="${c.uid}">🪙 購買 (${getMarketCardCost(s, c)})</button>
                  ` : ''}
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      `;
    }
    return '';
  }

  renderGameOverModal() {
    const s = this.state;
    const isWin = s.status === 'victory';
    const comp = isCompetitive(s);
    return `
      <div class="modal-backdrop">
        <div class="modal-card" style="text-align:center; border-color:${isWin ? 'var(--bronze-bright)' : 'var(--empire-red-bright)'};">
          <div style="font-family:var(--font-en-display); font-size:2.2rem; font-weight:900; color:${isWin ? 'var(--bronze-bright)' : '#FF8E9B'}; letter-spacing:4px;">
            ${isWin ? 'VICTORY' : 'DEFEAT'}
          </div>
          <h3 style="font-size:1.7rem; margin:6px 0 12px;">${isWin ? '★ 迷霧的勝利！' : '✕ 敗北於路瑟戴爾'}</h3>
          <p style="color:var(--silver); font-size:1.05rem; margin:0 0 18px;">${s.endReason}</p>
          <div style="display:flex; justify-content:center; gap:10px; flex-wrap:wrap; margin-bottom:20px;">
            <span class="pill-badge pill-badge--gold">總回合：T${s.turn}</span>
            <span class="pill-badge">你的生命：${getHumanPlayer(s).hp}</span>
            ${comp ? `<span class="pill-badge pill-badge--blue">模式：${MODE_LABELS[s.mode]}</span>` : `<span class="pill-badge pill-badge--red">統御主：${s.lordRuler.hp} HP</span>`}
          </div>
          <div style="display:flex; justify-content:center; gap:10px; flex-wrap:wrap;">
            <button class="btn" data-action="export-log">⬇ 匯出對戰紀錄</button>
            <button class="btn btn-primary" data-nav="${comp ? 'setup_duel' : 'setup_solo'}">⚔ 再開一局</button>
            <button class="btn" data-nav="home">返回首頁</button>
          </div>
        </div>
      </div>
    `;
  }

  /* ==================== 4. CARD COMPENDIUM (UNIFIED 3-LAYER INSPECTOR!) ==================== */

  getFilteredCompendiumCards() {
    const all = [
      ...CHARACTERS.map(c => ({ ...c, _cat: 'character' })),
      ...MARKET_CARDS.map(c => ({ ...c, _cat: 'market' })),
      { ...FUNDING_CARD_DEF, _cat: 'starter' },
      ...MISSIONS.map(c => ({ ...c, _cat: 'mission' })),
      ...LORD_RULER_CARDS.map(c => ({ ...c, _cat: 'lord_ruler' })),
    ];
    const q = this.compQuery.trim().toLowerCase();
    return all.filter(c => {
      if (this.compCat !== 'all' && c._cat !== this.compCat) return false;
      if (this.compMetal !== 'all' && c.metal !== this.compMetal) return false;
      if (q) {
        const hay = `${c.nameZh || ''} ${c.nameEn || ''} ${c.primary?.textZh || ''} ${c.secondary?.textZh || ''} ${c.effectTextZh || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  renderCompendiumScreen() {
    const list = this.getFilteredCompendiumCards();
    const isMobile = this.isMobileViewport();
    const selKey = this.inspected?.card ? this.getCardKey(this.inspected.card) : null;

    return `
      <div class="sub-screen">
        <header class="sub-header">
          <div>
            <h2>📚 完整卡牌圖鑑（共用規則引擎資料庫）</h2>
            <div style="color:var(--text-muted); font-size:0.9rem;">共篩選出 ${list.length} 張卡牌 · 點擊任一卡牌即開右側／底部能力面板與放大預覽</div>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button class="btn btn-sm" data-action="cycle-font">Aa ${FONT_SIZE_LABELS[this.settings.fontScale]}</button>
            <button class="btn" data-nav="home">← 返回首頁</button>
          </div>
        </header>

        <div class="comp-filters">
          <input class="comp-search" type="search" id="comp-search-input" placeholder="搜尋卡名或能力關鍵字…" value="${this.compQuery.replace(/"/g, '&quot;')}" />
          ${[
            ['all', '全部'],
            ['character', '角色 (4)'],
            ['market', '市場牌'],
            ['starter', '起始資金'],
            ['mission', '任務 (8)'],
            ['lord_ruler', '統御主牌'],
          ].map(([k, lbl]) => `<button class="btn btn-sm ${this.compCat === k ? 'btn-primary' : ''}" data-comp-cat="${k}">${lbl}</button>`).join('')}
        </div>

        <div class="comp-filters">
          <button class="btn btn-xs ${this.compMetal === 'all' ? 'btn-gold' : ''}" data-comp-metal="all">全部金屬</button>
          ${[...METAL_ORDER, 'atium'].map(m => `
            <button class="btn btn-xs ${this.compMetal === m ? 'btn-gold' : ''}" data-comp-metal="${m}">${METALS[m].zh}</button>
          `).join('')}
        </div>

        <div class="comp-layout ${this.inspected && !isMobile ? '' : 'no-inspector'}">
          <div class="comp-grid">
            ${list.map((c, idx) => {
              const key = this.getCardKey(c);
              return `
                <div class="comp-item ${selKey === key ? 'is-selected' : ''}"
                     data-inspect-comp="${idx}" data-hover-card="${key}" data-hover-zone="compendium">
                  ${this.renderCardStageHtml(c)}
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                    <strong style="font-family:var(--font-zh-display); color:var(--bronze-bright);">${c.nameZh}</strong>
                    <span class="pill-badge">${c.cost !== undefined ? `🪙 ${c.cost}` : c.cardNo || ''}</span>
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          ${!isMobile && this.inspected ? `
            <aside class="side-panel side-panel--right">
              ${this.renderDesktopCardInspector()}
            </aside>
          ` : ''}
        </div>

        ${isMobile && this.inspected && !this.lightboxOpen ? this.renderMobileBottomSheet() : ''}
      </div>
    `;
  }

  /* ==================== 5. RULES, HISTORY & 5-CATEGORY SETTINGS ==================== */

  renderRulesScreen() {
    return `
      <div class="sub-screen">
        <header class="sub-header">
          <h2>📜 官方規則總覽（單人模式 & V2 競爭模式）</h2>
          <div style="display:flex; gap:8px;">
            <button class="btn btn-sm" data-action="cycle-font">Aa ${FONT_SIZE_LABELS[this.settings.fontScale]}</button>
            <button class="btn" data-nav="home">← 返回首頁</button>
          </div>
        </header>

        <div class="settings-grid">
          <div class="settings-card">
            <h3>⚔ 鎔金術對決（競爭模式 2～4 人）</h3>
            <ul style="margin:0; padding-left:20px; line-height:1.75; color:var(--silver);">
              <li><strong>三種官方勝利路線（任一達成即勝）：</strong>
                (1) 率先將全部 3 條任務軌道推至 12 格登頂；
                (2) 擊敗所有其他對手成為最後存活者；
                (3) 於《最終對決 Confrontation》累積燃燒 4 枚鉵金。</li>
              <li><strong>起始平衡補償：</strong>1～4 號位起始生命依序為 36 / 38 / 40 / 40（4 號位額外 +1 枚拳幣）。</li>
              <li><strong>3～4 人目標指示物 Target：</strong>開局由最後順位玩家持有。非持有者對玩家造成傷害時，只能攻擊目標持有者；目標持有者承受至少 1 點生命傷害後可將目標移交給其他存活玩家。<strong>目標持有者發動攻擊時，對所有其他存活對手同時造成全額傷害！</strong>當場上僅剩 2 名存活玩家時移除目標指示物。</li>
              <li><strong>盟友攻防與回合外反應：</strong>攻擊對手前可先消耗傷害擊敗其盟友（須優先擊敗守護者 DEFENDER）。錫金屬 SENSE 可於回合外阻擋對手任務推進；銅雲 CLOUD 可減免傷害。</li>
            </ul>
          </div>

          <div class="settings-card">
            <h3>👑 最後帝國（官方單人挑戰）</h3>
            <ul style="margin:0; padding-left:20px; line-height:1.75; color:var(--silver);">
              <li><strong>勝利條件：</strong>將統御主 48 HP 降至 0，或透過《最終對決》燃燒 4 枚鉵金。<strong>單人模式中完成 3 條任務不會自動勝利</strong>，而是徹底阻止統御主敕令回血！</li>
              <li><strong>敗北條件：</strong>玩家生命歸零，或統御主 36 張挑戰牌庫抽盡時須抽牌。</li>
              <li><strong>統御主敕令順序：</strong>嚴格依 A（統御上升）→ B（額外效果）→ C（每條未完成任務 +10 HP）→ D（額外結算）執行。</li>
            </ul>
          </div>

          <div class="settings-card">
            <h3>🔥 鎔金術狀態機（Burn / Flare / Refresh / Atium）</h3>
            <ul style="margin:0; padding-left:20px; line-height:1.75; color:var(--silver);">
              <li><strong>燃燒 Burn：</strong>消耗本回合 1 次燃燒上限，翻開金屬指示物並於回合結束自動復原。</li>
              <li><strong>強燃 Flare：</strong>不佔用燃燒上限，但用後進入「已強燃待刷新」狀態，須靠棄置同色手牌或刷新能力才可翻回可用。</li>
              <li><strong>橫置卡牌作金屬：</strong>依官方 FAQ，須消耗 1 次燃燒上限（除非具專屬減免），若牌面含「專家 SAVANT」則額外觸發專家效果。</li>
              <li><strong>鉵金 Atium：</strong>萬能金屬，不計入普通燃燒上限，且抵達訓練軌第 12 格後每回合自動持續提供鉵金。</li>
            </ul>
          </div>
        </div>
      </div>
    `;
  }

  renderHistoryScreen() {
    const stats = loadStats();
    const winRate = stats.totalGames > 0 ? Math.round((stats.wins / stats.totalGames) * 100) : 0;
    return `
      <div class="sub-screen">
        <header class="sub-header">
          <h2>🏆 對戰紀錄與統計</h2>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button class="btn btn-sm" data-action="export-all-saves">⬇ 匯出存檔與戰績</button>
            <button class="btn" data-nav="home">← 返回首頁</button>
          </div>
        </header>

        <div class="stats-kpi-row" style="margin-bottom:20px;">
          <div class="stats-kpi"><strong>${stats.totalGames}</strong><span>總場數</span></div>
          <div class="stats-kpi"><strong style="color:var(--bronze-bright);">${stats.wins}</strong><span>勝場</span></div>
          <div class="stats-kpi"><strong style="color:#FF9AA6;">${stats.losses}</strong><span>敗場</span></div>
          <div class="stats-kpi"><strong style="color:var(--allomancy-glow);">${winRate}%</strong><span>勝率</span></div>
        </div>

        <div class="history-mini-list">
          ${(stats.history || []).length === 0
            ? `<div class="settings-card"><p style="margin:0; color:var(--text-muted);">目前尚未有對戰紀錄。</p></div>`
            : stats.history.map(h => `
              <div class="history-row ${h.result === '勝利' ? 'is-win' : 'is-loss'}">
                <div>
                  <strong>${h.result === '勝利' ? '★ 勝利' : '✕ 失敗'}</strong>
                  <span class="pill-badge" style="margin:0 6px;">${h.mode || '最後帝國'}</span>
                  <strong>${h.character}</strong> · ${h.difficulty}
                  <div style="font-size:max(13px,0.82rem); color:var(--text-muted); margin-top:3px;">${h.reason || ''}</div>
                </div>
                <div style="text-align:right; color:var(--silver); font-size:0.88rem;">
                  <div>${h.winRoute ? `路線：${h.winRoute} · ` : ''}T${h.turns}${h.durationSec ? ` · ${Math.floor(h.durationSec / 60)}分${h.durationSec % 60}秒` : ''}</div>
                  <div style="color:var(--text-muted);">${h.date}</div>
                </div>
              </div>
            `).join('')
          }
        </div>
      </div>
    `;
  }

  renderSettingsScreen() {
    const st = this.settings;
    const saves = listAllSaves();
    const customArtCount = Object.keys(this.customArt || {}).length;

    return `
      <div class="sub-screen">
        <header class="sub-header">
          <div>
            <h2>⚙ 遊戲設定（五大分類）</h2>
            <div style="color:var(--text-muted); font-size:0.9rem;">所有設定皆立即生效並自動儲存至本機</div>
          </div>
          <div style="display:flex; gap:8px;">
            ${this.state ? `<button class="btn btn-primary" data-nav="battle">返回戰場</button>` : ''}
            <button class="btn" data-nav="home">← 返回首頁</button>
          </div>
        </header>

        <div class="settings-grid">
          <!-- 1. Display & Reading -->
          <section class="settings-card">
            <h3>1. 顯示與閱讀</h3>

            <div class="setting-row">
              <div class="setting-row-label">
                <strong>全站字體大小</strong>
                <small>四階閱讀字體（獨立於卡牌原比例縮放）</small>
              </div>
              <div class="setting-seg-group">
                ${FONT_TIERS.map(t => `
                  <button class="btn btn-sm ${st.fontScale === t ? 'btn-primary' : ''}" data-set-key="fontScale" data-set-val="${t}">
                    ${FONT_SIZE_LABELS[t]}
                  </button>
                `).join('')}
              </div>
            </div>

            <div class="font-live-preview">
              <div class="font-live-preview-title">即時字體大小預覽｜鋼推 STEELPUSH（${FONT_SIZE_MAP[st.fontScale]}px）</div>
              <div class="font-live-preview-body">獲得 2 點傷害與 1 次推擊（PUSH 1）；額外投入 1 枚鋼鐵可再獲得 2 點傷害。</div>
            </div>

            <div class="setting-row">
              <div class="setting-row-label"><strong>戰場布局模式</strong><small>可自動偵測或強制指定桌機／手機版面</small></div>
              <div class="setting-seg-group">
                ${[['auto', '自動適應'], ['desktop', '大螢幕'], ['mobile', '手機模式']].map(([k, l]) => `
                  <button class="btn btn-sm ${st.layoutMode === k ? 'btn-primary' : ''}" data-set-key="layoutMode" data-set-val="${k}">${l}</button>
                `).join('')}
              </div>
            </div>

            <div class="setting-row">
              <div class="setting-row-label"><strong>卡牌顯示尺寸</strong><small>獨立於字體大小，維持原版 5:7 卡牌比例</small></div>
              <div class="setting-seg-group">
                ${[['standard', '標準'], ['large', '放大'], ['max', '最大']].map(([k, l]) => `
                  <button class="btn btn-sm ${st.cardSize === k ? 'btn-primary' : ''}" data-set-key="cardSize" data-set-val="${k}">${l}</button>
                `).join('')}
              </div>
            </div>

            <div class="setting-row">
              <div class="setting-row-label"><strong>高對比閱讀模式</strong><small>提高文字與邊框對比度</small></div>
              <button class="btn btn-sm ${st.highContrast ? 'btn-primary' : ''}" data-toggle-key="highContrast">${st.highContrast ? '已開啟' : '已關閉'}</button>
            </div>

            <div class="setting-row">
              <div class="setting-row-label"><strong>繁中卡牌能力優先顯示</strong><small>標題與能力面板優先呈現繁體中文</small></div>
              <button class="btn btn-sm ${st.zhPriority ? 'btn-primary' : ''}" data-toggle-key="zhPriority">${st.zhPriority ? '繁中優先' : '英文優先'}</button>
            </div>

            <div class="setting-row">
              <div class="setting-row-label"><strong>左右側欄預設收合</strong><small>大螢幕戰場啟動時是否預設收合側欄</small></div>
              <div class="setting-seg-group">
                <button class="btn btn-xs ${st.leftCollapsedDefault ? 'btn-primary' : ''}" data-toggle-key="leftCollapsedDefault">左側欄：${st.leftCollapsedDefault ? '預設收合' : '展開'}</button>
                <button class="btn btn-xs ${st.rightCollapsedDefault ? 'btn-primary' : ''}" data-toggle-key="rightCollapsedDefault">右側欄：${st.rightCollapsedDefault ? '預設收合' : '展開'}</button>
              </div>
            </div>
          </section>

          <!-- 2. Music & SFX -->
          <section class="settings-card">
            <h3>2. 音樂與音效</h3>
            <div class="setting-row">
              <div class="setting-row-label"><strong>背景音樂 BGM</strong><small>原創路瑟戴爾黑暗奇幻管弦合成</small></div>
              <button class="btn btn-sm ${st.bgmEnabled ? 'btn-primary' : ''}" data-toggle-key="bgmEnabled">${st.bgmEnabled ? '🔊 開啟' : '🔇 關閉'}</button>
            </div>
            <div class="setting-row">
              <div class="setting-row-label"><strong>BGM 音量（${Math.round(st.bgmVolume * 100)}%）</strong></div>
              <input type="range" min="0" max="1" step="0.05" value="${st.bgmVolume}" data-range-key="bgmVolume" style="width:180px;" />
            </div>
            <div class="setting-row">
              <div class="setting-row-label"><strong>互動音效 SFX</strong><small>鎔金燃燒、強燃、金幣、護盾與鐘聲</small></div>
              <button class="btn btn-sm ${st.sfxEnabled ? 'btn-primary' : ''}" data-toggle-key="sfxEnabled">${st.sfxEnabled ? '🔊 開啟' : '🔇 關閉'}</button>
            </div>
            <div class="setting-row">
              <div class="setting-row-label"><strong>音效音量（${Math.round(st.sfxVolume * 100)}%）</strong></div>
              <input type="range" min="0" max="1" step="0.05" value="${st.sfxVolume}" data-range-key="sfxVolume" style="width:180px;" />
            </div>
            <div>
              <button class="btn btn-gold" data-action="test-sfx">🔔 測試音效（播放鎔金共鳴）</button>
            </div>
          </section>

          <!-- 3. Animation & Performance -->
          <section class="settings-card">
            <h3>3. 動畫與效能</h3>
            <div class="setting-row">
              <div class="setting-row-label"><strong>特效強度</strong><small>停用特效仍保留遊戲狀態提示（預設中等）</small></div>
              <div class="setting-seg-group">
                ${[['off', '關閉'], ['low', '低'], ['medium', '中'], ['high', '高']].map(([k, l]) => `
                  <button class="btn btn-sm ${st.fxIntensity === k ? 'btn-primary' : ''}" data-set-key="fxIntensity" data-set-val="${k}">${l}</button>
                `).join('')}
              </div>
            </div>
            <div class="setting-row">
              <div class="setting-row-label"><strong>減少動態效果</strong><small>停止飄落灰燼與全螢幕動態光效</small></div>
              <button class="btn btn-sm ${st.reducedMotion ? 'btn-primary' : ''}" data-toggle-key="reducedMotion">${st.reducedMotion ? '已開啟' : '已關閉'}</button>
            </div>
            <div class="setting-row">
              <div class="setting-row-label"><strong>手機／低效能裝置自動優化</strong><small>自動調降粒子密度與畫布倍率</small></div>
              <button class="btn btn-sm ${st.mobilePerfMode ? 'btn-primary' : ''}" data-toggle-key="mobilePerfMode">${st.mobilePerfMode ? '已開啟' : '已關閉'}</button>
            </div>
          </section>

          <!-- 4. Gameplay UX -->
          <section class="settings-card">
            <h3>4. 遊戲操作</h3>
            <div class="setting-row">
              <div class="setting-row-label"><strong>敵方行動播放速度</strong><small>控制 AI 與統御主逐步提示的節奏</small></div>
              <div class="setting-seg-group">
                ${[['slow', '慢速'], ['normal', '一般'], ['fast', '快速'], ['instant', '立即']].map(([k, l]) => `
                  <button class="btn btn-sm ${st.enemySpeed === k ? 'btn-primary' : ''}" data-set-key="enemySpeed" data-set-val="${k}">${l}</button>
                `).join('')}
              </div>
            </div>
            <div class="setting-row">
              <div class="setting-row-label"><strong>結束回合前提醒未用資源</strong><small>提示剩餘金幣／傷害／任務點（永不阻止合法結束回合）</small></div>
              <button class="btn btn-sm ${st.confirmEndTurn ? 'btn-primary' : ''}" data-toggle-key="confirmEndTurn">${st.confirmEndTurn ? '已開啟' : '已關閉'}</button>
            </div>
            <div class="setting-row">
              <div class="setting-row-label"><strong>新手情境式操作提示</strong><small>依即時規則引擎顯示目前可執行的合法行動</small></div>
              <button class="btn btn-sm ${st.beginnerHints ? 'btn-primary' : ''}" data-toggle-key="beginnerHints">${st.beginnerHints ? '已開啟' : '已關閉'}</button>
            </div>
            <div class="setting-row">
              <div class="setting-row-label"><strong>敵方卡牌行動橫幅提示</strong><small>顯示對手剛打出的卡牌與燃燒金屬</small></div>
              <button class="btn btn-sm ${st.enemyActionToasts ? 'btn-primary' : ''}" data-toggle-key="enemyActionToasts">${st.enemyActionToasts ? '已開啟' : '已關閉'}</button>
            </div>
            <div class="setting-row">
              <div class="setting-row-label"><strong>點擊卡牌自動展開能力面板</strong><small>於桌機自動展開右側卡牌詳情欄</small></div>
              <button class="btn btn-sm ${st.autoExpandAbilities ? 'btn-primary' : ''}" data-toggle-key="autoExpandAbilities">${st.autoExpandAbilities ? '已開啟' : '已關閉'}</button>
            </div>
          </section>

          <!-- 5. Data Management (Strictly Separated Controls!) -->
          <section class="settings-card">
            <h3>5. 資料管理（獨立安全區分）</h3>

            <div class="setting-row">
              <div class="setting-row-label"><strong>存檔與戰績備份（JSON）</strong><small>匯出所有模式獨立存檔，或從 JSON 檔案還原</small></div>
              <div class="setting-seg-group">
                <button class="btn btn-sm" data-action="export-all-saves">⬇ 匯出備份</button>
                <label class="btn btn-sm" style="cursor:pointer;">
                  ⬆ 匯入備份
                  <input type="file" accept="application/json" id="import-saves-file" hidden />
                </label>
              </div>
            </div>

            <div class="setting-row">
              <div class="setting-row-label"><strong>本機原版卡圖素材管理</strong><small>目前已套用 ${customArtCount} 張本機匯入卡圖</small></div>
              <div class="setting-seg-group">
                <label class="btn btn-sm" style="cursor:pointer;">
                  🖼 匯入卡圖
                  <input type="file" accept="image/*" multiple id="import-custom-art-files" hidden />
                </label>
                ${customArtCount > 0 ? `<button class="btn btn-sm btn-danger" data-action="clear-custom-art">清除自訂卡圖</button>` : ''}
              </div>
            </div>

            <div class="setting-row">
              <div class="setting-row-label"><strong>各模式獨立存檔清除</strong><small>僅清除指定模式，不影響其他模式或戰績</small></div>
              <div class="setting-seg-group">
                ${SAVE_MODES.map(m => {
                  const exists = saves.some(sv => sv.mode === m);
                  return `<button class="btn btn-xs ${exists ? 'btn-danger' : ''}" data-clear-save-mode="${m}" ${exists ? '' : 'disabled'}>清除 ${m === 'solo' ? '單人' : m.replace('duel_', '')}</button>`;
                }).join('')}
              </div>
            </div>

            <div class="setting-row" style="border-top:1px solid rgba(213,223,231,0.14); padding-top:10px;">
              <div class="setting-row-label"><strong>獨立重置選項（防誤刪）</strong><small>恢復設定與清除戰績完全分開執行</small></div>
              <div class="setting-seg-group">
                <button class="btn btn-sm" data-action="reset-settings">↺ 恢復預設設定</button>
                <button class="btn btn-sm btn-danger" data-action="clear-stats">🗑 清除全部戰績</button>
              </div>
            </div>
          </section>
        </div>
      </div>
    `;
  }

  /* ==================== EVENT BINDING (CLEAN PER-RENDER BINDING + TOUCH GESTURES) ==================== */

  bindEvents() {
    const r = this.root;

    // Navigation & Global Actions
    r.querySelectorAll('[data-nav]').forEach(el => el.addEventListener('click', () => this.navigate(el.dataset.nav)));
    r.querySelectorAll('[data-action="cycle-font"]').forEach(el => el.addEventListener('click', () => this.cycleFontScale()));
    r.querySelectorAll('[data-action="toggle-bgm"]').forEach(el => el.addEventListener('click', () => {
      this.settings.bgmEnabled = !this.settings.bgmEnabled;
      saveSettings(this.settings);
      this.applyGlobalSettings();
      this.render();
    }));

    // Resume specific mode save
    r.querySelectorAll('[data-resume-mode]').forEach(el => el.addEventListener('click', () => {
      const loaded = loadGame(el.dataset.resumeMode);
      if (loaded) {
        this.state = loaded;
        this.leftCollapsed = !!this.settings.leftCollapsedDefault;
        this.rightCollapsed = !!this.settings.rightCollapsedDefault;
        this.navigate('battle');
        this.showToast(`已接續【${MODE_LABELS[loaded.mode] || loaded.mode}】第 ${loaded.turn} 回合`);
      } else {
        this.showToast('⚠ 找不到該模式存檔');
      }
    }));

    // Setup Character & Difficulty Picks
    r.querySelectorAll('[data-pick-char]').forEach(el => el.addEventListener('click', (e) => {
      if (e.target.closest('[data-zoom-setup-char]')) return;
      this.selectedCharId = el.dataset.pickChar;
      this.render();
    }));
    r.querySelectorAll('[data-zoom-setup-char]').forEach(el => el.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = Number(el.dataset.zoomSetupChar);
      this.inspectCardInList('setup_char', CHARACTERS, idx);
      this.openLightbox();
    }));
    r.querySelectorAll('[data-pick-diff]').forEach(el => el.addEventListener('click', () => {
      this.selectedDifficultyId = el.dataset.pickDiff;
      this.render();
    }));
    r.querySelectorAll('[data-pick-aicount]').forEach(el => el.addEventListener('click', () => {
      this.duelAiCount = Number(el.dataset.pickAicount);
      this.render();
    }));
    r.querySelectorAll('[data-pick-aidiff]').forEach(el => el.addEventListener('click', () => {
      this.duelAiDifficulty = el.dataset.pickAidiff;
      this.render();
    }));
    r.querySelectorAll('[data-duel-random]').forEach(el => el.addEventListener('click', () => {
      this.duelRandomOpponents = el.dataset.duelRandom === 'true';
      this.render();
    }));
    r.querySelectorAll('[data-toggle-opp-char]').forEach(el => el.addEventListener('click', () => {
      const cid = el.dataset.toggleOppChar;
      const list = this.duelCustomOpponents.filter(x => x !== this.selectedCharId);
      const idx = list.indexOf(cid);
      if (idx >= 0) {
        list.splice(idx, 1);
        list.push(cid);
      } else {
        list.unshift(cid);
      }
      this.duelCustomOpponents = list;
      this.render();
    }));

    // Start Games
    r.querySelector('[data-action="start-solo-game"]')?.addEventListener('click', () => {
      this.state = createInitialSoloState({ characterId: this.selectedCharId, difficultyId: this.selectedDifficultyId });
      const res = startPlayerTurn(this.state);
      this.leftCollapsed = !!this.settings.leftCollapsedDefault;
      this.rightCollapsed = !!this.settings.rightCollapsedDefault;
      this.inspected = null;
      this.navigate('battle');
      this.handleEngineResult(res);
    });
    r.querySelector('[data-action="start-duel-game"]')?.addEventListener('click', () => {
      const oppIds = this.duelRandomOpponents
        ? null
        : this.duelCustomOpponents.filter(x => x !== this.selectedCharId).slice(0, this.duelAiCount);
      this.state = createInitialCompetitiveState({
        characterId: this.selectedCharId,
        aiCount: this.duelAiCount,
        aiDifficulty: this.duelAiDifficulty,
        opponentCharIds: oppIds,
      });
      const res = startPlayerTurn(this.state);
      this.leftCollapsed = !!this.settings.leftCollapsedDefault;
      this.rightCollapsed = !!this.settings.rightCollapsedDefault;
      this.inspected = null;
      this.expandedOpponents = {};
      this.navigate('battle');
      this.handleEngineResult(res);
    });

    // Inspector & Lightbox Navigation Controls
    r.querySelectorAll('[data-action="ins-prev"], [data-action="lb-prev"]').forEach(el => el.addEventListener('click', (e) => {
      e.stopPropagation();
      this.stepInspected(-1);
    }));
    r.querySelectorAll('[data-action="ins-next"], [data-action="lb-next"]').forEach(el => el.addEventListener('click', (e) => {
      e.stopPropagation();
      this.stepInspected(1);
    }));
    r.querySelectorAll('[data-action="open-lightbox"]').forEach(el => el.addEventListener('click', (e) => {
      e.stopPropagation();
      this.openLightbox();
    }));
    r.querySelectorAll('[data-action="close-lightbox"]').forEach(el => el.addEventListener('click', () => this.closeLightbox()));
    r.querySelectorAll('[data-action="clear-inspect"]').forEach(el => el.addEventListener('click', () => {
      this.inspected = null;
      this.render();
    }));
    r.querySelectorAll('[data-action="toggle-bs-expand"]').forEach(el => el.addEventListener('click', () => {
      this.bottomSheetExpanded = !this.bottomSheetExpanded;
      this.render();
    }));

    // Bind Mobile Bottom Sheet Swipe Gestures (Direct horizontal swipe inside Inspector!)
    const sheetEl = r.querySelector('#mb-mobile-bottom-sheet');
    if (sheetEl) {
      bindBottomSheetGestures(sheetEl, {
        onPrev: () => this.stepInspected(-1),
        onNext: () => this.stepInspected(1),
        onToggleExpand: (exp) => { this.bottomSheetExpanded = exp; this.render(); },
        onClose: () => { this.inspected = null; this.render(); },
      });
    }

    // Bind Layer 3 Lightbox Pinch-Zoom & Swipe Gestures
    const lbGestureEl = r.querySelector('#lb-gesture-wrap');
    if (lbGestureEl) {
      bindLightboxGestures(lbGestureEl, {
        onPrev: () => this.stepInspected(-1),
        onNext: () => this.stepInspected(1),
      });
    }

    // Battlefield Inspections (ALL 12 ZONES -> Same Unified Inspector!)
    if (this.state && this.screen === 'battle') {
      const s = this.state;
      const human = getHumanPlayer(s);

      r.querySelectorAll('[data-inspect-market]').forEach(el => el.addEventListener('click', () => {
        const slotIdx = Number(el.dataset.inspectMarket);
        const list = s.market.row.map((c, i) => (c ? { ...c, _slotIdx: i } : null)).filter(Boolean);
        const listIdx = list.findIndex(c => c._slotIdx === slotIdx);
        if (listIdx >= 0) this.inspectCardInList('market', list, listIdx, { slotIdx });
      }));
      r.querySelectorAll('[data-inspect-hand]').forEach(el => el.addEventListener('click', () => {
        this.inspectCardInList('hand', human.hand, Number(el.dataset.inspectHand));
      }));
      r.querySelectorAll('[data-inspect-inplay]').forEach(el => el.addEventListener('click', () => {
        this.inspectCardInList('inPlay', human.inPlay, Number(el.dataset.inspectInplay));
      }));
      r.querySelectorAll('[data-inspect-ally]').forEach(el => el.addEventListener('click', () => {
        this.inspectCardInList('ally', human.allies, Number(el.dataset.inspectAlly));
      }));
      r.querySelectorAll('[data-inspect-mission]').forEach(el => el.addEventListener('click', () => {
        this.inspectCardInList('mission', s.missions, Number(el.dataset.inspectMission));
      }));
      r.querySelectorAll('[data-inspect-adversary]').forEach(el => el.addEventListener('click', (e) => {
        if (e.target.closest('[data-break-adv]')) return;
        this.inspectCardInList('adversary', s.lordRuler.adversaries, Number(el.dataset.inspectAdversary));
      }));
      r.querySelector('[data-inspect-char]')?.addEventListener('click', () => {
        this.inspectCardInList('character', [getCharacterById(human.characterId)], 0);
      });
      r.querySelectorAll('[data-inspect-opp-char]').forEach(el => el.addEventListener('click', () => {
        const opp = s.players[Number(el.dataset.inspectOppChar)];
        if (opp) this.inspectCardInList('character', [getCharacterById(opp.characterId)], 0, { isOpponent: true });
      }));
      r.querySelectorAll('[data-inspect-enemy-ally]').forEach(el => el.addEventListener('click', () => {
        const [seatStr, aIdxStr] = el.dataset.inspectEnemyAlly.split(':');
        const opp = s.players[Number(seatStr)];
        if (opp && opp.allies[Number(aIdxStr)]) {
          this.inspectCardInList('enemyAlly', opp.allies, Number(aIdxStr), { ownerId: opp.id, ownerSeat: opp.seatIndex });
        }
      }));
      r.querySelectorAll('[data-inspect-log-card]').forEach(el => el.addEventListener('click', () => {
        const card = this.findCardByDefId(el.dataset.inspectLogCard);
        if (card) this.inspectCardInList('log', [card], 0);
      }));
      r.querySelectorAll('[data-inspect-pile-card]').forEach(el => el.addEventListener('click', (e) => {
        if (e.target.closest('[data-buy-elim]')) return;
        const [pile, seatStr, idxStr] = el.dataset.inspectPileCard.split(':');
        let list = [];
        let zone = 'discard';
        if (pile === 'discard') list = human.discard;
        else if (pile === 'eliminated') list = s.market.eliminated;
        else if (pile === 'opp_discard') { list = s.players[Number(seatStr)]?.discard || []; zone = 'enemyPublic'; }
        this.overlayModal = null;
        this.inspectCardInList(zone, list, Number(idxStr));
      }));

      // Opponent expand/collapse
      r.querySelectorAll('[data-toggle-opp]').forEach(el => el.addEventListener('click', () => {
        const id = el.dataset.toggleOpp;
        this.expandedOpponents[id] = !this.expandedOpponents[id];
        this.render();
      }));

      // Sidebar & Drawer toggles
      r.querySelector('[data-action="toggle-left"]')?.addEventListener('click', () => { this.leftCollapsed = !this.leftCollapsed; this.render(); });
      r.querySelector('[data-action="toggle-right"]')?.addEventListener('click', () => { this.rightCollapsed = !this.rightCollapsed; this.render(); });
      r.querySelectorAll('[data-mobile-drawer]').forEach(el => el.addEventListener('click', () => {
        const d = el.dataset.mobileDrawer;
        this.mobileDrawer = this.mobileDrawer === d ? null : d;
        this.render();
      }));

      // Gameplay Actions
      r.querySelectorAll('[data-buy-slot]').forEach(el => el.addEventListener('click', () => this.handleEngineResult(buyMarketCard(s, Number(el.dataset.buySlot)))));
      r.querySelectorAll('[data-buy-slot-t2]').forEach(el => el.addEventListener('click', () => this.handleEngineResult(buyMarketCard(s, Number(el.dataset.buySlotT2), { useTier2Eliminate: true }))));
      r.querySelectorAll('[data-buy-elim]').forEach(el => el.addEventListener('click', (e) => {
        e.stopPropagation();
        this.overlayModal = null;
        this.handleEngineResult(buyEliminatedCard(s, el.dataset.buyElim));
      }));
      r.querySelectorAll('[data-play-hand]').forEach(el => el.addEventListener('click', () => {
        const uid = el.dataset.playHand;
        const payIdx = Number(el.dataset.payIdx);
        const card = human.hand.find(c => c.uid === uid);
        const payOpt = card?.primary?.metal ? getPaymentOptionsForMetal(s, card.primary.metal)[payIdx] : null;
        this.handleEngineResult(playCardFromHand(s, uid, payOpt));
      }));
      r.querySelectorAll('[data-card-as-metal]').forEach(el => el.addEventListener('click', () => {
        this.handleEngineResult(playCardSidewaysAsMetal(s, el.dataset.cardAsMetal, el.dataset.metal));
      }));
      r.querySelectorAll('[data-refresh-with-card]').forEach(el => el.addEventListener('click', () => {
        this.handleEngineResult(refreshMetalWithCard(s, el.dataset.refreshWithCard, el.dataset.metal));
      }));
      r.querySelectorAll('[data-pay-secondary]').forEach(el => el.addEventListener('click', () => {
        const uid = el.dataset.paySecondary;
        const card = human.inPlay.find(c => c.uid === uid);
        const payOpt = card?.secondary?.metal ? getPaymentOptionsForMetal(s, card.secondary.metal)[Number(el.dataset.payIdx)] : null;
        this.handleEngineResult(paySecondaryMetalOnCard(s, uid, payOpt));
      }));
      r.querySelectorAll('[data-act-ally]').forEach(el => el.addEventListener('click', () => this.handleEngineResult(activateAlly(s, el.dataset.actAlly))));
      r.querySelectorAll('[data-act-ally-sec]').forEach(el => el.addEventListener('click', () => this.handleEngineResult(activateAlly(s, el.dataset.actAllySec, { isSecondary: true }))));
      r.querySelectorAll('[data-action="activate-tier"]').forEach(el => el.addEventListener('click', () => this.handleEngineResult(activateCharacterTier(s, Number(el.dataset.tier)))));
      r.querySelectorAll('[data-spend-mission]').forEach(el => el.addEventListener('click', () => this.handleEngineResult(spendMissionPoints(s, Number(el.dataset.spendMission), 1))));
      r.querySelectorAll('[data-break-adv]').forEach(el => el.addEventListener('click', (e) => {
        e.stopPropagation();
        this.handleEngineResult(attackAdversaryShield(s, el.dataset.breakAdv));
      }));
      r.querySelector('[data-action="attack-lr"]')?.addEventListener('click', () => this.handleEngineResult(attackLordRuler(s)));
      r.querySelector('[data-action="attack-comp-players"]')?.addEventListener('click', () => this.handleEngineResult(attackCompetitivePlayers(s)));
      r.querySelectorAll('[data-attack-opp-ally]').forEach(el => el.addEventListener('click', () => {
        const [seatStr, allyUid] = el.dataset.attackOppAlly.split(':');
        this.handleEngineResult(attackOpponentAlly(s, Number(seatStr), allyUid));
      }));
      r.querySelector('[data-action="buy-boxing"]')?.addEventListener('click', () => this.handleEngineResult(buyBoxing(s)));
      r.querySelector('[data-action="spend-boxing"]')?.addEventListener('click', () => this.handleEngineResult(spendBoxing(s)));
      r.querySelector('[data-action="burn-atium"]')?.addEventListener('click', () => this.handleEngineResult(burnAtiumToken(s)));

      // Metal modal & actions
      r.querySelectorAll('[data-open-metal]').forEach(el => el.addEventListener('click', () => {
        this.overlayModal = { type: 'metal_action', metalId: el.dataset.openMetal };
        this.render();
      }));
      r.querySelectorAll('[data-exec-burn]').forEach(el => el.addEventListener('click', () => {
        this.overlayModal = null;
        this.handleEngineResult(burnToken(s, el.dataset.execBurn));
      }));
      r.querySelectorAll('[data-exec-flare]').forEach(el => el.addEventListener('click', () => {
        this.overlayModal = null;
        this.handleEngineResult(flareToken(s, el.dataset.execFlare));
      }));

      // Dominance, Piles, Sense & Replay skip
      r.querySelectorAll('[data-action="open-dominance"]').forEach(el => el.addEventListener('click', () => {
        this.overlayModal = { type: 'dominance' };
        this.render();
      }));
      r.querySelectorAll('[data-open-pile]').forEach(el => el.addEventListener('click', () => {
        this.overlayModal = { type: 'pile', pile: el.dataset.openPile };
        this.render();
      }));
      r.querySelectorAll('[data-open-opp-discard]').forEach(el => el.addEventListener('click', () => {
        this.overlayModal = { type: 'pile', pile: 'opp_discard', seatIndex: Number(el.dataset.openOppDiscard) };
        this.render();
      }));
      r.querySelector('[data-action="open-sense-modal"]')?.addEventListener('click', () => {
        this.overlayModal = { type: 'sense_prompt' };
        this.render();
      });
      r.querySelectorAll('[data-cast-sense]').forEach(el => el.addEventListener('click', () => {
        const [uid, seatStr] = el.dataset.castSense.split(':');
        this.overlayModal = null;
        this.handleEngineResult(playOffTurnSense(s, s.humanPlayerIndex, uid, Number(seatStr)));
      }));
      r.querySelector('[data-action="skip-replay"]')?.addEventListener('click', () => { this.skipReplayFlag = true; });

      // End Turn (with Non-Blocking Unused Resource Confirmation!)
      r.querySelector('[data-action="request-end-turn"]')?.addEventListener('click', () => {
        const hints = getContextualHints(s);
        if (this.settings.confirmEndTurn && hints.unusedWarnings.length > 0) {
          this.overlayModal = { type: 'confirm_end_turn', warnings: hints.unusedWarnings };
          this.render();
        } else {
          this.executeEndTurnWithEnemySequence();
        }
      });
      r.querySelector('[data-action="confirm-end-turn-now"]')?.addEventListener('click', () => {
        this.overlayModal = null;
        this.executeEndTurnWithEnemySequence();
      });

      // Pending Choice Resolver (resumes paused AI turns cleanly if needed!)
      r.querySelectorAll('[data-resolve-choice]').forEach(el => el.addEventListener('click', async () => {
        const answer = JSON.parse(el.dataset.resolveChoice);
        const res = resolvePendingChoice(s, answer);
        this.handleEngineResult(res);
        if (isCompetitive(s) && s.pendingChoices.length === 0 && s.status === 'playing') {
          if (s.resumeAiEndTurnAfterChoice) {
            s.resumeAiEndTurnAfterChoice = false;
            endPlayerTurn(s);
            this.render();
            await this.continueAiTurnsLoop();
          } else if (s.activePlayerIndex !== s.humanPlayerIndex) {
            await this.continueAiTurnsLoop();
          }
        }
      }));

      // Export Match Log
      r.querySelectorAll('[data-action="export-log"]').forEach(el => el.addEventListener('click', () => {
        this.downloadTextFile(`mistborn-v2-log-T${s.turn}.txt`, exportMatchLogText(s), 'text/plain;charset=utf-8');
        this.showToast('已匯出完整對戰紀錄！');
      }));
    }

    // Close modal backdrop
    r.querySelectorAll('[data-action="close-modal"]').forEach(el => el.addEventListener('click', () => {
      this.overlayModal = null;
      this.render();
    }));

    // Compendium Interactions
    if (this.screen === 'compendium') {
      const searchEl = r.querySelector('#comp-search-input');
      searchEl?.addEventListener('input', (e) => {
        this.compQuery = e.target.value;
        this.inspected = null;
        this.render();
        const fresh = this.root.querySelector('#comp-search-input');
        if (fresh) { fresh.focus(); fresh.setSelectionRange(fresh.value.length, fresh.value.length); }
      });
      r.querySelectorAll('[data-comp-cat]').forEach(el => el.addEventListener('click', () => {
        this.compCat = el.dataset.compCat;
        this.inspected = null;
        this.render();
      }));
      r.querySelectorAll('[data-comp-metal]').forEach(el => el.addEventListener('click', () => {
        this.compMetal = el.dataset.compMetal;
        this.inspected = null;
        this.render();
      }));
      r.querySelectorAll('[data-inspect-comp]').forEach(el => el.addEventListener('click', () => {
        const list = this.getFilteredCompendiumCards();
        this.inspectCardInList('compendium', list, Number(el.dataset.inspectComp));
      }));
    }

    // 5-Category Settings Interactions
    if (this.screen === 'settings' || this.screen === 'history') {
      r.querySelectorAll('[data-set-key]').forEach(el => el.addEventListener('click', () => {
        this.settings[el.dataset.setKey] = el.dataset.setVal;
        saveSettings(this.settings);
        this.applyGlobalSettings();
        this.render();
      }));
      r.querySelectorAll('[data-toggle-key]').forEach(el => el.addEventListener('click', () => {
        const k = el.dataset.toggleKey;
        this.settings[k] = !this.settings[k];
        if (k === 'leftCollapsedDefault') this.leftCollapsed = this.settings[k];
        if (k === 'rightCollapsedDefault') this.rightCollapsed = this.settings[k];
        saveSettings(this.settings);
        this.applyGlobalSettings();
        this.render();
      }));
      r.querySelectorAll('[data-range-key]').forEach(el => el.addEventListener('input', (e) => {
        this.settings[el.dataset.rangeKey] = Number(e.target.value);
        saveSettings(this.settings);
        this.applyGlobalSettings();
      }));
      r.querySelector('[data-action="test-sfx"]')?.addEventListener('click', () => {
        this.audio.playTestSfx();
        this.showToast('🔔 已播放鎔金音效測試');
      });
      r.querySelectorAll('[data-action="export-all-saves"]').forEach(el => el.addEventListener('click', () => {
        this.downloadTextFile(`mistborn-v2-backup-${Date.now()}.json`, exportAllSavesJson(), 'application/json;charset=utf-8');
        this.showToast('已匯出全部存檔與戰績備份！');
      }));
      r.querySelector('#import-saves-file')?.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const res = importSavesJson(String(reader.result || ''));
          this.showToast(res.ok ? `✓ 已成功匯入 ${res.count} 筆存檔！` : `⚠ 匯入失敗：${res.reason || '格式錯誤'}`);
          this.render();
        };
        reader.readAsText(file);
      });
      r.querySelector('#import-custom-art-files')?.addEventListener('change', (e) => {
        const files = [...(e.target.files || [])];
        if (!files.length) return;
        let done = 0;
        for (const f of files) {
          const key = f.name.replace(/\.[^.]+$/, '').toLowerCase();
          const reader = new FileReader();
          reader.onload = () => {
            this.customArt[key] = reader.result;
            done += 1;
            if (done === files.length) {
              saveCustomArt(this.customArt);
              setCustomArtMap(this.customArt);
              this.showToast(`✓ 已匯入 ${files.length} 張本機卡圖素材！`);
              this.render();
            }
          };
          reader.readAsDataURL(f);
        }
      });
      r.querySelector('[data-action="clear-custom-art"]')?.addEventListener('click', () => {
        this.customArt = {};
        saveCustomArt({});
        setCustomArtMap({});
        this.showToast('已清除所有自訂卡圖');
        this.render();
      });
      r.querySelectorAll('[data-clear-save-mode]').forEach(el => el.addEventListener('click', () => {
        const m = el.dataset.clearSaveMode;
        clearSave(m);
        this.showToast(`已清除【${MODE_LABELS[m] || m}】存檔`);
        this.render();
      }));
      r.querySelector('[data-action="reset-settings"]')?.addEventListener('click', () => {
        this.settings = resetSettingsToDefault();
        this.applyGlobalSettings();
        this.showToast('已恢復預設設定（未影響存檔與戰績）');
        this.render();
      });
      r.querySelector('[data-action="clear-stats"]')?.addEventListener('click', () => {
        clearStats();
        this.showToast('已清除全部戰績紀錄（未影響進行中存檔）');
        this.render();
      });
    }
  }

  downloadTextFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
}
