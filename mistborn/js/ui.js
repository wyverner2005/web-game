/**
 * Mistborn: The Deckbuilding Game — Complete Responsive UI Controller (V1 Official Solo)
 * Supports Desktop 1920x1080 / 2560x1440 3-column battlefield + Dedicated Mobile Portrait/Landscape UI,
 * First-click Card Inspector, Fullscreen Zoom with Prev/Next, Card Compendium, Rules, History & Settings.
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
  createInitialSoloState,
  saveGame,
  loadGame,
  clearSave,
  hasSave,
  loadStats,
  recordMatchResult,
  loadSettings,
  saveSettings,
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
  useCardAsMetal,
  refreshMetalWithCard,
  getFlaredMetals,
  getUnflaredMetals,
} from './allomancy.js';
import {
  getMarketCardCost,
  getPaymentOptionsForMetal,
  playCardFromHand,
  paySecondaryMetalOnCard,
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
  resolvePendingChoice,
  startPlayerTurn,
  endPlayerTurn,
} from './rules.js';
import { runLordRulerPhase, getDominanceTrack, getCurrentDominanceRow } from './lord-ruler.js';

export class MistbornUI {
  constructor(rootEl, fx, audio) {
    this.root = rootEl;
    this.fx = fx;
    this.audio = audio;

    this.settings = loadSettings();
    this.customArt = loadCustomArt();
    setCustomArtMap(this.customArt);
    this.applyGlobalSettings();

    this.screen = 'home'; // 'home' | 'setup' | 'battle' | 'compendium' | 'rules' | 'history' | 'settings'
    this.state = null;

    // Setup selections
    this.selectedCharId = 'vin';
    this.selectedDifficultyId = 'standard_a';

    // Battlefield UI states
    this.leftCollapsed = false;
    this.rightCollapsed = false;
    this.mobileDrawer = null; // null | 'left' | 'right'
    this.inspected = null; // { zone: 'market'|'hand'|'inPlay'|'ally'|'character'|'mission'|'adversary'|'metal', id, slotIdx, card }
    this.overlayModal = null; // null | { type: 'dominance'|'pile'|'zoom'|'metal_action', ... }
    this.toastTimer = null;

    // Compendium filters
    this.compCat = 'all';
    this.compMetal = 'all';
    this.compQuery = '';

    window.addEventListener('resize', () => this.rescaleAllCardStages());
    window.addEventListener('keydown', (e) => this.handleKeydown(e));
    window.addEventListener('popstate', (e) => {
      if (e.state && e.state.screen) {
        this.screen = e.state.screen;
        this.overlayModal = null;
        this.render();
      }
    });
  }

  applyGlobalSettings() {
    document.documentElement.classList.remove('font-sm', 'font-md', 'font-lg');
    document.documentElement.classList.add(`font-${this.settings.fontScale || 'md'}`);
    this.fx.applySettings(this.settings);
    this.audio.applySettings(this.settings);
  }

  navigate(screen, push = true) {
    this.audio.unlockAndStartBgm();
    this.screen = screen;
    this.overlayModal = null;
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
        clearSave('solo');
      } else {
        saveGame(this.state, 'solo');
      }
    }
    this.render();
  }

  handleKeydown(e) {
    if (e.key === 'Escape' && this.overlayModal) {
      this.overlayModal = null;
      this.render();
      return;
    }
    if (this.overlayModal?.type === 'zoom') {
      if (e.key === 'ArrowLeft') this.stepZoom(-1);
      if (e.key === 'ArrowRight') this.stepZoom(1);
    }
  }

  stepZoom(delta) {
    const z = this.overlayModal;
    if (!z || !z.list?.length) return;
    z.index = (z.index + delta + z.list.length) % z.list.length;
    this.render();
  }

  rescaleAllCardStages() {
    this.root.querySelectorAll('.card-stage').forEach(stage => {
      const w = Number(stage.dataset.logicalW);
      const inner = stage.querySelector('.card-scale-inner');
      if (!inner || !w || !stage.clientWidth) return;
      const scale = stage.clientWidth / w;
      inner.style.transform = `scale(${scale})`;
    });
  }

  renderCardStageHtml(cardObj, opts = {}) {
    const isLand = ['character', 'ally', 'adversary'].includes(cardObj.type);
    const w = isLand ? 700 : 500;
    const h = isLand ? 500 : 700;
    return `
      <div class="card-stage ${isLand ? 'card-stage--landscape' : 'card-stage--portrait'}" data-logical-w="${w}" data-logical-h="${h}">
        <div class="card-scale-inner">${renderCard(cardObj, opts)}</div>
      </div>
    `;
  }

  /* ==================== MAIN RENDER DISPATCH ==================== */

  render() {
    let html = '';
    switch (this.screen) {
      case 'home':       html = this.renderHomeScreen(); break;
      case 'setup':      html = this.renderSetupScreen(); break;
      case 'battle':     html = this.renderBattleScreen(); break;
      case 'compendium': html = this.renderCompendiumScreen(); break;
      case 'rules':      html = this.renderRulesScreen(); break;
      case 'history':    html = this.renderHistoryScreen(); break;
      case 'settings':   html = this.renderSettingsScreen(); break;
      default:           html = this.renderHomeScreen(); break;
    }

    // Active Pending Choice Modal (always on top in battle)
    if (this.screen === 'battle' && this.state?.pendingChoices?.length > 0) {
      html += this.renderPendingChoiceModal(this.state.pendingChoices[0]);
    } else if (this.screen === 'battle' && this.state?.status !== 'playing') {
      html += this.renderGameOverModal();
    } else if (this.overlayModal) {
      html += this.renderOverlayModal();
    }

    this.root.innerHTML = html;
    this.bindEvents();
    requestAnimationFrame(() => this.rescaleAllCardStages());
  }

  /* ==================== 1. HOME SCREEN ==================== */

  renderHomeScreen() {
    const saved = loadGame('solo');
    const stats = loadStats();
    const winRate = stats.totalGames > 0 ? Math.round((stats.wins / stats.totalGames) * 100) : 0;

    let continueDesc = '尚無進行中的單人對戰存檔';
    if (saved) {
      const ch = getCharacterById(saved.player.characterId);
      const tr = DOMINANCE_TRACKS[saved.lordRuler.difficultyId];
      continueDesc = `${ch.nameZh}｜${tr?.nameEn || ''}｜第 ${saved.turn} 回合｜生命 ${saved.player.hp}/${saved.player.maxHp}｜統御主 ${saved.lordRuler.hp}/48`;
    }

    return `
      <main class="home-screen">
        <section class="home-hero">
          <div class="home-kicker">THE FINAL EMPIRE · LUTHADEL</div>
          <h1 class="home-title-en">MISTBORN</h1>
          <h2 class="home-title-zh">迷霧之子：牌庫構築遊戲</h2>
          <p class="home-subtitle">灰燼自天空落下，迷霧在夜色中甦醒。</p>

          <div class="home-menu-grid">
            <button class="home-card-btn is-featured" data-nav="setup">
              <div class="hcb-top">
                <strong>⚔ 官方單人挑戰</strong>
                <span class="badge-tag badge-verified">V1 完整可玩</span>
              </div>
              <p>依官方規則對抗統御主：36 張挑戰牌庫、6 條官方統御軌道、3 項隨機任務與完整鎔金術引擎。</p>
            </button>

            <button class="home-card-btn is-continue" data-action="continue-solo" ${saved ? '' : 'disabled'}>
              <div class="hcb-top">
                <strong>▶ 繼續遊戲</strong>
                <span class="badge-tag ${saved ? 'badge-verified' : 'badge-wip'}">${saved ? '有存檔' : '無存檔'}</span>
              </div>
              <p>${continueDesc}</p>
            </button>

            <button class="home-card-btn is-wip" disabled title="V2 版本預定擴充">
              <div class="hcb-top">
                <strong>🤖 AI 對決</strong>
                <span class="badge-tag badge-wip">V2 開發中</span>
              </div>
              <p>支援 1v1 至 1v3 多位 AI 角色對戰與簡單／一般／困難三階難度（預計 V2 推出）。</p>
            </button>

            <button class="home-card-btn is-wip" disabled title="V3 版本預定擴充">
              <div class="hcb-top">
                <strong>🤝 合作挑戰</strong>
                <span class="badge-tag badge-wip">V3 開發中</span>
              </div>
              <p>官方多人／玩家與 AI 聯手對抗統御主模式（預計 V3 推出）。</p>
            </button>

            <button class="home-card-btn" data-nav="compendium">
              <div class="hcb-top"><strong>📖 卡牌圖鑑</strong></div>
              <p>瀏覽全部 4 位角色、65 種市場牌、8 項任務、統御主牌與 9 種金屬標誌。</p>
            </button>

            <button class="home-card-btn" data-nav="history">
              <div class="hcb-top"><strong>🏆 對戰紀錄</strong></div>
              <p>查看歷史勝負統計、最佳擊殺回合數與詳細紀錄。</p>
            </button>

            <button class="home-card-btn" data-nav="rules">
              <div class="hcb-top"><strong>📜 遊戲規則</strong></div>
              <p>完整繁體中文官方規則指南、鎔金術說明與 FAQ 裁定整理。</p>
            </button>

            <button class="home-card-btn" data-nav="settings">
              <div class="hcb-top"><strong>⚙ 設定與素材</strong></div>
              <p>BGM／音效音量、特效強度、字體大小與本機合法卡圖匯入。</p>
            </button>
          </div>
        </section>

        <section class="home-stats-section">
          <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:12px;">
            <h3 style="margin:0; font-family:var(--font-zh-display); color:var(--bronze);">戰績總覽</h3>
            <span style="font-size:0.78rem; color:var(--mist-blue);">官方單人版 V1.0 · GitHub Pages 相容</span>
          </div>
          <div class="stats-kpi-row">
            <div class="kpi-box"><div class="kpi-val">${stats.totalGames}</div><div class="kpi-lbl">總對戰場數</div></div>
            <div class="kpi-box"><div class="kpi-val">${stats.wins}</div><div class="kpi-lbl">擊敗統御主次數</div></div>
            <div class="kpi-box"><div class="kpi-val">${winRate}%</div><div class="kpi-lbl">單人勝率</div></div>
            <div class="kpi-box"><div class="kpi-val">${stats.bestTurnsWin ? `${stats.bestTurnsWin}T` : '—'}</div><div class="kpi-lbl">最快通關回合</div></div>
          </div>
          ${stats.history.length > 0 ? `
            <div style="font-size:0.82rem; color:var(--silver); display:grid; gap:6px;">
              ${stats.history.slice(0, 4).map(h => `
                <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:8px; padding:7px 11px; border-radius:8px; background:rgba(12,17,23,0.75); border-left:3px solid ${h.result === '勝利' ? 'var(--bronze)' : 'var(--empire-red-bright)'};">
                  <span><strong>${h.result}</strong>｜${h.character}｜${h.difficulty}</span>
                  <span>第 ${h.turns} 回合｜統御主剩 ${h.lordRulerHp} HP｜任務 ${h.missionsDone}/3｜${h.date}</span>
                </div>
              `).join('')}
            </div>
          ` : `<p style="margin:0; font-size:0.84rem; color:var(--mist-blue);">尚無對戰紀錄。點擊上方「官方單人挑戰」展開你在路瑟戴爾的第一戰！</p>`}
        </section>
      </main>
    `;
  }

  /* ==================== 2. CHARACTER & DIFFICULTY SELECT ==================== */

  renderSetupScreen() {
    const ch = getCharacterById(this.selectedCharId);
    return `
      <div class="sub-screen">
        <div class="sub-topbar">
          <div>
            <h2>選擇迷霧之子角色與官方統御難度</h2>
            <div style="font-size:0.82rem; color:var(--mist-blue);">桌機並排大圖檢視・手機左右滑動切換・點擊放大鏡可全螢幕檢視原版比例角色卡</div>
          </div>
          <div style="display:flex; gap:8px;">
            <button class="btn" data-nav="home">← 返回首頁</button>
            <button class="btn btn-primary" data-action="start-solo-game">⚔ 開始官方單人挑戰（${ch.nameZh}）</button>
          </div>
        </div>

        <div class="sub-container">
          <div class="char-select-grid">
            ${CHARACTERS.map((c, idx) => `
              <div class="char-select-item ${c.id === this.selectedCharId ? 'is-selected' : ''}" data-select-char="${c.id}">
                ${this.renderCardStageHtml(c)}
                <div class="char-select-meta">
                  <div>
                    <strong style="font-family:var(--font-zh-display); font-size:1.05rem; color:#FFF;">${c.cardNo} · ${c.nameZh} ${c.nameEn}</strong>
                    <div style="font-size:0.78rem; color:var(--bronze);">專屬金屬：${METALS[c.metal].zh} (${METALS[c.metal].en})</div>
                  </div>
                  <button class="btn btn-sm" data-zoom-char="${idx}" type="button">🔍 放大</button>
                </div>
                <div style="font-size:0.8rem; color:var(--silver);">${c.flavorZh}</div>
                <div class="char-starter-list">
                  ${c.starterTrainings.map(t => `<span class="mini-chip">${t.nameZh}</span>`).join('')}
                  <span class="mini-chip">資金 ×6</span>
                </div>
              </div>
            `).join('')}
          </div>

          <section class="setup-diff-panel">
            <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;">
              <h3 style="margin:0; font-family:var(--font-zh-display); color:var(--bronze);">選擇官方統御軌道難度（Brotherwise Dominance Track Pack）</h3>
              <span class="badge-tag badge-verified">6 條官方規則軌道全收錄</span>
            </div>
            <div class="diff-grid">
              ${Object.values(DOMINANCE_TRACKS).map(tr => `
                <button class="diff-btn ${tr.id === this.selectedDifficultyId ? 'is-selected' : ''}" data-select-diff="${tr.id}">
                  <strong>${tr.nameZh}</strong>
                  <small>最高統御 X=${tr.maxDominance}</small>
                  <small>${tr.descZh}</small>
                </button>
              `).join('')}
            </div>
            <div style="display:flex; justify-content:flex-end; margin-top:6px;">
              <button class="btn btn-primary" style="padding:12px 28px; font-size:1.05rem;" data-action="start-solo-game">
                ⚔ 以【${ch.nameZh}】挑戰統御主（${DOMINANCE_TRACKS[this.selectedDifficultyId].nameZh}）
              </button>
            </div>
          </section>
        </div>
      </div>
    `;
  }

  /* ==================== 3. BATTLEFIELD SCREEN ==================== */

  renderBattleScreen() {
    const s = this.state;
    if (!s) return this.renderHomeScreen();
    const p = s.player;
    const lr = s.lordRuler;
    const ch = getCharacterById(p.characterId);
    const track = getDominanceTrack(s);
    const domRow = getCurrentDominanceRow(s);
    const burnLimit = getEffectiveBurnLimit(s);
    const burnsLeft = getRemainingTokenBurns(s);
    const lrHpPct = Math.round((lr.hp / lr.maxHp) * 100);

    const arenaClasses = [
      'arena-main',
      this.leftCollapsed ? 'left-collapsed' : '',
      this.rightCollapsed ? 'right-collapsed' : '',
    ].filter(Boolean).join(' ');

    return `
      <div class="battle-shell">
        <!-- TOP: LORD RULER BOSS BAR -->
        <header class="boss-bar">
          <div class="boss-identity">
            <div class="boss-hp-pill">
              <div>
                <div style="font-size:0.72rem; color:var(--bronze); font-weight:800;">統御主 LORD RULER</div>
                <div class="boss-hp-num">${lr.hp} <span style="font-size:0.85rem; color:var(--mist-blue);">/ ${lr.maxHp}</span></div>
              </div>
              <div class="boss-hp-bar"><div class="boss-hp-fill" style="width:${lrHpPct}%;"></div></div>
            </div>

            <div class="dominance-strip" data-action="open-dominance" title="點擊查看完整官方統御軌道">
              <div>
                <div style="font-size:0.68rem; color:var(--mist-blue);">${track.nameEn} (${lr.dominanceRowIndex + 1}/${track.rows.length})</div>
                <div class="dom-x-badge">X = ${lr.dominanceValue}</div>
              </div>
              <div class="dom-meta">
                <div><strong>目前統御列：</strong>${domRow.textZh}</div>
                <div style="color:var(--bronze);">挑戰牌庫剩餘：<strong>${lr.deck.length}</strong> / 36 張</div>
              </div>
            </div>
          </div>

          <div class="boss-actions">
            <span class="badge-tag badge-community">第 ${s.turn} 回合</span>
            ${lr.lastEdict ? `<button class="btn btn-xs" data-action="inspect-last-edict">📜 上張敕令</button>` : ''}
            <button class="btn btn-xs" data-action="font-step">A±</button>
            <button class="btn btn-xs" data-action="toggle-bgm">${this.settings.bgmEnabled ? '🔊 音樂' : '🔇 靜音'}</button>
            <button class="btn btn-xs" data-nav="rules">規則</button>
            <button class="btn btn-xs" data-nav="settings">設定</button>
            <button class="btn btn-xs" data-nav="home">首頁</button>
          </div>
        </header>

        <!-- MOBILE QUICK DRAWER TOGGLE BAR -->
        <div class="mobile-drawer-bar">
          <button class="btn btn-xs ${this.mobileDrawer === 'left' ? 'btn-primary' : ''}" data-mobile-drawer="left">🗺 任務 (${s.missions.filter(m => m.completed).length}/3) & 訓練</button>
          <button class="btn btn-xs ${this.mobileDrawer === 'right' ? 'btn-primary' : ''}" data-mobile-drawer="right">🔎 卡牌詳情 & 紀錄</button>
          <button class="btn btn-xs" data-action="open-dominance">▲ 統御軌 X=${lr.dominanceValue} (餘${lr.deck.length})</button>
        </div>

        <!-- ACTIVE ADVERSARIES BAR (IF ANY) -->
        ${lr.adversaries.length > 0 ? `
          <div class="adversaries-bar">
            <span style="font-size:0.8rem; font-weight:800; color:#FF8C98; flex-shrink:0;">⚠ 場上爪牙 (${lr.adversaries.length})：</span>
            ${lr.adversaries.map((adv) => {
              const sIdx = getNextShieldIndex(adv);
              const nextVal = sIdx >= 0 ? getShieldValue(adv.shields[sIdx], lr.dominanceValue) : 0;
              const canBreak = canAttackAdversaryShield(s, adv.uid).ok;
              return `
                <div class="adv-pill-card" data-inspect-adv="${adv.uid}">
                  <div>
                    <strong style="color:#FFF; font-size:0.88rem;">${adv.nameZh}·${adv.subtitleZh}</strong>
                    <div style="font-size:0.74rem; color:#F0A6AE;">${adv.effectZh}</div>
                  </div>
                  <div class="adv-shields-mini">
                    ${adv.shields.map((sh, i) => `<span class="shield-chip ${adv.brokenShields[i] ? 'is-broken' : ''}">${sh === 'X' ? `X(${lr.dominanceValue})` : sh}</span>`).join('')}
                  </div>
                  <button class="btn btn-xs ${canBreak ? 'btn-danger' : ''}" data-break-adv="${adv.uid}" ${canBreak ? '' : 'disabled'}>
                    ⚔ 破盾 (${nextVal})
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}

        <!-- MAIN 3-COLUMN ARENA -->
        <div class="${arenaClasses}">
          <!-- LEFT COLUMN: MISSIONS + TRAINING TRACK -->
          <aside class="side-panel ${this.leftCollapsed ? 'is-collapsed' : ''} ${this.mobileDrawer === 'left' ? 'mobile-open' : ''}">
            <div class="side-panel-head">
              ${this.leftCollapsed ? '' : '<h3>任務軌道 &amp; 訓練進度</h3>'}
              <button class="btn btn-xs" data-action="toggle-left" title="收合／展開左側欄">${this.leftCollapsed ? '▶' : '◀'}</button>
            </div>
            <div class="side-panel-body">
              <div style="font-size:0.76rem; color:var(--mist-blue); margin-bottom:8px;">
                完成任務可阻斷統御主敕令回血（每項未完成 +10 HP），目前可用任務點：<strong style="color:#EFE1BC;">${p.missionPoints}</strong>
              </div>
              ${s.missions.map((m, idx) => {
                const can1 = canSpendMissionPoints(s, idx, 1).ok;
                const maxSpend = Math.min(12 - m.progress, p.missionPoints);
                return `
                  <div class="mission-mini-card ${m.completed ? 'is-done' : ''}">
                    <div class="mission-mini-top">
                      <span class="mission-mini-name" data-inspect-mission="${idx}">${m.completed ? '★ ' : ''}${m.nameZh}</span>
                      <span style="font-family:var(--font-en-display); font-weight:800; color:var(--bronze);">${m.progress}/12</span>
                    </div>
                    <div class="mission-bar-wrap"><div class="mission-bar-fill" style="width:${(m.progress / 12) * 100}%;"></div></div>
                    <div class="mission-mini-foot">
                      <span>${m.topReward.kindZh}：${m.topReward.textZh}</span>
                    </div>
                    ${!m.completed ? `
                      <div style="display:flex; gap:5px; margin-top:6px;">
                        <button class="btn btn-xs ${can1 ? 'btn-gold' : ''}" data-mission-add="${idx}" data-pts="1" ${can1 ? '' : 'disabled'}>+1 推進</button>
                        ${maxSpend > 1 ? `<button class="btn btn-xs btn-gold" data-mission-add="${idx}" data-pts="${maxSpend}">+${maxSpend} 全投</button>` : ''}
                        <button class="btn btn-xs" data-inspect-mission="${idx}">詳情</button>
                      </div>
                    ` : `<div style="font-size:0.72rem; color:var(--bronze); font-weight:800; margin-top:4px;">✓ 已登頂完成</div>`}
                  </div>
                `;
              }).join('')}

              <div style="margin-top:12px; padding-top:10px; border-top:1px solid rgba(213,223,231,0.14);">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <strong style="font-size:0.86rem; color:var(--silver);">訓練軌進度</strong>
                  <span style="font-size:0.78rem; color:var(--allomancy-glow);">第 ${p.trainingStep} / 20 格</span>
                </div>
                <div class="training-steps-grid">
                  ${TRAINING_TRACK.map(node => {
                    const cls = [
                      'tr-node',
                      node.step < p.trainingStep ? 'is-passed' : '',
                      node.step === p.trainingStep ? 'is-current' : '',
                      node.reward ? 'is-milestone' : '',
                    ].filter(Boolean).join(' ');
                    const shortLbl = node.reward
                      ? (node.reward.type === 'burn' ? '🔥+' : node.reward.type === 'tier' ? ['','I','II','III'][node.reward.tier] : node.reward.type === 'atium' ? '✦' : '∞✦')
                      : node.step;
                    return `<div class="${cls}" title="第 ${node.step} 格：${node.labelZh}">${shortLbl}</div>`;
                  }).join('')}
                </div>
                <div style="font-size:0.72rem; color:var(--mist-blue); margin-top:6px;">
                  🔥+ 燃燒上限｜I/II/III 角色能力｜✦ 鉵金｜∞✦ 持續鉵金
                </div>
              </div>
            </div>
          </aside>

          <!-- CENTER: 6 MARKET CARDS + IN-PLAY & ALLIES -->
          <main class="arena-center">
            <section class="market-panel">
              <div class="market-toolbar">
                <h3>市場卡牌（6 格）</h3>
                <div class="market-deck-stats">
                  <span>市場牌庫：<strong>${s.market.deck.length}</strong></span>
                  <button class="btn btn-xs" data-action="open-pile" data-pile="eliminated">移除堆：${s.market.eliminated.length}</button>
                  <button class="btn btn-xs ${p.coins >= 2 ? 'btn-gold' : ''}" data-action="buy-boxing" ${p.coins >= 2 ? '' : 'disabled'} title="花費 2 金幣購買 1 枚永不過期的拳幣">
                    🪙 買拳幣 (2金)
                  </button>
                  ${p.boxings > 0 ? `<button class="btn btn-xs btn-primary" data-action="spend-boxing">消耗拳幣 +1金 (持${p.boxings})</button>` : ''}
                </div>
              </div>

              <div class="market-grid">
                ${s.market.row.map((card, slotIdx) => {
                  if (!card) return `<div style="aspect-ratio:5/7; border:1px dashed rgba(255,255,255,0.16); border-radius:10px; display:flex; align-items:center; justify-content:center; color:var(--mist-blue); font-size:0.8rem;">空位</div>`;
                  const cost = getMarketCardCost(s, card);
                  const affordable = canBuyMarketCard(s, slotIdx).ok;
                  const selected = this.inspected?.zone === 'market' && this.inspected.slotIdx === slotIdx;
                  return `
                    <button class="card-slot-btn ${affordable ? 'is-affordable' : ''} ${selected ? 'is-selected' : ''}"
                            data-inspect-market="${slotIdx}"
                            title="${card.nameZh} (${card.nameEn}) — 費用 ${cost} 金幣">
                      ${affordable ? `<span class="card-slot-badge">可購 ${cost}金</span>` : ''}
                      ${this.renderCardStageHtml(card)}
                    </button>
                  `;
                }).join('')}
              </div>
            </section>

            <section class="play-zone-panel">
              <div class="zone-row-title">
                <span>場上長駐盟友（${p.allies.length}）</span>
                <span>本回合已使用行動／資金（${p.inPlay.length}）｜橫置作金屬（${p.cardsUsedAsMetal.length}）</span>
              </div>
              <div class="inplay-strip">
                ${p.allies.map(a => {
                  const ready1 = canActivateAlly(s, a.uid).ok;
                  const ready2 = canActivateAlly(s, a.uid, { isSecondary: true }).ok;
                  return `
                    <button class="played-chip is-ally ${ready1 || ready2 ? 'is-ready' : ''}" data-inspect-ally="${a.uid}">
                      ${renderMetalToken(a.metal, { size: 22 })}
                      <span>${a.nameZh} (防${a.defense})</span>
                      ${ready1 || ready2 ? '<span style="color:#F5DF9B;">⚡可啟動</span>' : (a.ongoing?.defender ? '<span style="color:var(--silver);">🛡守護</span>' : '')}
                    </button>
                  `;
                }).join('')}

                ${p.inPlay.map(c => {
                  const hasSec = c.secondary && !c.secondaryActivated;
                  return `
                    <button class="played-chip ${hasSec ? 'has-secondary' : ''}" data-inspect-inplay="${c.uid}">
                      ${c.metal && c.metal !== 'neutral' ? renderMetalToken(c.metal, { size: 20 }) : '🪙'}
                      <span>${c.nameZh}</span>
                      ${hasSec ? `<span style="color:var(--allomancy-glow);">+${METALS[c.secondary.metal]?.zh || ''}連鎖</span>` : ''}
                    </button>
                  `;
                }).join('')}

                ${p.cardsUsedAsMetal.map(c => `
                  <span class="played-chip" style="opacity:0.75; cursor:default;">
                    🧪 ${c.nameZh} → 作${METALS[c.usedAsMetalFor]?.zh || ''}
                  </span>
                `).join('')}

                ${p.allies.length === 0 && p.inPlay.length === 0 && p.cardsUsedAsMetal.length === 0
                  ? `<span style="font-size:0.8rem; color:var(--mist-blue);">點擊下方手牌即可檢視能力並選擇燃燒方式打出；點擊市場牌即可檢視或購買。</span>`
                  : ''}
              </div>
            </section>
          </main>

          <!-- RIGHT COLUMN: LIVE CARD INSPECTOR + ACTION LOG -->
          <aside class="side-panel ${this.rightCollapsed ? 'is-collapsed' : ''} ${this.mobileDrawer === 'right' ? 'mobile-open' : ''}">
            <div class="side-panel-head">
              <button class="btn btn-xs" data-action="toggle-right" title="收合／展開右側欄">${this.rightCollapsed ? '◀' : '▶'}</button>
              ${this.rightCollapsed ? '' : '<h3>卡牌詳情 &amp; 行動紀錄</h3>'}
            </div>
            <div class="side-panel-body">
              ${this.renderInspectorPanel()}

              <div style="margin-top:12px; padding-top:10px; border-top:1px solid rgba(213,223,231,0.14);">
                <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:6px;">
                  <strong style="font-size:0.84rem; color:var(--silver);">行動紀錄 (${s.log.length})</strong>
                  <button class="btn btn-xs" data-action="export-log">⬇ 匯出紀錄</button>
                </div>
                <div class="log-box">
                  ${s.log.slice(0, 40).map(e => `
                    <div class="log-entry cat-${e.category}">
                      <span style="color:var(--mist-blue); font-size:0.7rem;">[T${e.turn}]</span> ${e.text}
                    </div>
                  `).join('')}
                </div>
              </div>
            </div>
          </aside>
        </div>

        <!-- PLAYER RESOURCES + 8 ALLOMANTIC METALS BAR -->
        <section class="player-bar">
          <div class="player-stats-cluster">
            <button class="char-mini-btn" data-inspect-char="true" title="點擊查看角色卡與啟動 I/III 階能力">
              <img src="${ch.art}" alt="${ch.nameZh}"/>
              <div style="text-align:left;">
                <strong style="font-family:var(--font-zh-display); font-size:0.95rem;">${ch.nameZh}</strong>
                <div style="font-size:0.7rem; color:var(--bronze);">
                  I:${p.unlockedTiers[1] ? '✓' : '🔒'} II:${p.unlockedTiers[2] ? '✓' : '🔒'} III:${p.unlockedTiers[3] ? '✓' : '🔒'}
                </div>
              </div>
            </button>

            <span class="res-pill is-hp" title="玩家生命值（上限 40）">♥ ${p.hp}/${p.maxHp}</span>
            <span class="res-pill is-coin" title="本回合可用金幣">🪙 ${p.coins}</span>
            <span class="res-pill is-combat" title="本回合可用傷害池">⚔ ${p.combat}</span>
            <span class="res-pill is-mission" title="本回合待分配任務點">📜 ${p.missionPoints}</span>
            <span class="res-pill is-atium" title="鉵金指示物（萬用神金屬，不可強燃）">✦ 鉵金 ${p.atium}</span>
            <span class="res-pill" title="本回合剩餘一般金屬燃燒次數">🔥 燃燒 ${burnsLeft}/${burnLimit}</span>
          </div>

          <div class="metals-bar" aria-label="八種鎔金術金屬操作區">
            ${METAL_ORDER.map(mId => {
              const m = METALS[mId];
              const tok = p.metals[mId];
              const burning = (p.burnedMetalCounts[mId] || 0) > 0;
              const cls = ['metal-btn', burning ? 'is-burning' : '', tok.flared ? 'is-flared' : ''].filter(Boolean).join(' ');
              const stateText = tok.flared ? '已強燃' : (tok.usedThisTurn ? '已燃燒' : (burning ? '牌燃中' : '可用'));
              return `
                <button class="${cls}" data-inspect-metal="${mId}" title="${m.zh} (${m.en}) — ${stateText}">
                  ${renderMetalToken(mId, { size: 32, flared: tok.flared, burned: burning })}
                  <span>${m.zh}</span>
                  <span class="metal-state-dot">${stateText}</span>
                </button>
              `;
            }).join('')}
          </div>
        </section>

        <!-- BOTTOM: DECK / DISCARD + HAND + PRIMARY CONTROLS -->
        <footer class="hand-dock">
          <div class="deck-piles">
            <button class="pile-btn" disabled title="官方規則：不可偷看牌庫內容">
              <span>🃏 牌庫</span><strong>${p.deck.length}</strong>
            </button>
            <button class="pile-btn" data-action="open-pile" data-pile="discard" title="點擊檢視棄牌堆">
              <span>♻ 棄牌堆</span><strong>${p.discard.length}</strong>
            </button>
          </div>

          <div class="hand-cards-strip">
            ${p.hand.length === 0
              ? `<div style="color:var(--mist-blue); font-size:0.86rem; padding:18px;">手牌已全數打出，可進行購買／任務推進／攻擊，或點擊結束回合。</div>`
              : p.hand.map(card => {
                  const isLand = card.type === 'ally';
                  const playable = card.type === 'funding' || card.type === 'ally' || getPaymentOptionsForMetal(s, card.primary?.metal, card.uid).length > 0;
                  const selected = this.inspected?.zone === 'hand' && this.inspected.id === card.uid;
                  return `
                    <div class="hand-card-wrap ${isLand ? 'is-landscape-hand' : ''}">
                      <button class="card-slot-btn ${playable ? 'is-playable' : ''} ${selected ? 'is-selected' : ''}"
                              data-inspect-hand="${card.uid}">
                        ${this.renderCardStageHtml(card)}
                      </button>
                    </div>
                  `;
                }).join('')}
          </div>

          <div class="turn-controls">
            <button class="btn btn-danger" data-action="attack-lr" ${canAttackLordRuler(s).ok ? '' : 'disabled'}>
              ⚔ 攻擊統御主 (${p.combat})
            </button>
            <button class="btn btn-primary" data-action="end-turn">
              ⏭ 結束回合
            </button>
          </div>
        </footer>
      </div>
    `;
  }

  /* ==================== LIVE CARD INSPECTOR PANEL ==================== */

  renderInspectorPanel() {
    const s = this.state;
    const p = s.player;
    const ins = this.inspected;

    if (!ins) {
      const ch = getCharacterById(p.characterId);
      const t1 = canActivateCharacterTier(s, 1);
      const t3 = canActivateCharacterTier(s, 3);
      return `
        <div class="inspector-box">
          <div style="font-size:0.82rem; color:var(--bronze); font-weight:800;">快速操作提示</div>
          <p style="margin:0; font-size:0.82rem; color:var(--silver);">點擊任一<strong>手牌、市場牌、盟友、金屬標誌或爪牙</strong>，即可直接在此閱讀完整能力並執行合法操作。</p>
          <div class="inspector-actions">
            <button class="btn btn-sm ${t1.ok ? 'btn-primary' : ''}" data-action="activate-tier" data-tier="1" ${t1.ok ? '' : 'disabled'}>
              ⚡ 發動 ${ch.nameZh} I 階（${METALS[ch.metal].zh}）
            </button>
            ${!t1.ok ? `<div class="reason-hint">${t1.reason}</div>` : ''}
            <button class="btn btn-sm ${t3.ok ? 'btn-gold' : ''}" data-action="activate-tier" data-tier="3" ${t3.ok ? '' : 'disabled'}>
              ✦ 發動 ${ch.nameZh} III 階（鉵金）
            </button>
            ${!t3.ok ? `<div class="reason-hint">${t3.reason}</div>` : ''}
          </div>
        </div>
      `;
    }

    // Metal Token Inspector
    if (ins.zone === 'metal') {
      const mId = ins.id;
      const m = METALS[mId];
      const tok = p.metals[mId];
      const burnCheck = canBurnToken(s, mId);
      const flareCheck = canFlareToken(s, mId);
      const refreshCards = tok.flared
        ? p.hand.filter(c => getCardMetalPairing(c).includes(mId))
        : [];

      return `
        <div class="inspector-box">
          <div style="display:flex; align-items:center; gap:12px;">
            ${renderMetalToken(mId, { size: 54, flared: tok.flared, burned: (p.burnedMetalCounts[mId] || 0) > 0 })}
            <div>
              <strong style="font-family:var(--font-zh-display); font-size:1.1rem;">${m.zh} ${m.en}</strong>
              <div style="font-size:0.78rem; color:var(--bronze);">關鍵字：${m.keyword.zh} (${m.keyword.en})</div>
              <div style="font-size:0.76rem; color:var(--mist-blue);">${m.descZh}</div>
            </div>
          </div>
          <div class="inspector-actions">
            <button class="btn btn-sm ${burnCheck.ok ? 'btn-primary' : ''}" data-metal-op="burn" data-metal="${mId}" ${burnCheck.ok ? '' : 'disabled'}>
              🔥 一般燃燒（空燒啟動角色／盟友）
            </button>
            ${!burnCheck.ok ? `<div class="reason-hint">${burnCheck.reason}</div>` : ''}

            <button class="btn btn-sm ${flareCheck.ok ? 'btn-danger' : ''}" data-metal-op="flare" data-metal="${mId}" ${flareCheck.ok ? '' : 'disabled'}>
              💥 強燃 Flare（翻面，不耗燃燒上限）
            </button>
            ${!flareCheck.ok ? `<div class="reason-hint">${flareCheck.reason}</div>` : ''}

            ${tok.flared ? (
              refreshCards.length > 0
                ? refreshCards.map(c => `
                    <button class="btn btn-sm btn-gold" data-refresh-card="${c.uid}" data-metal="${mId}">
                      ♻ 棄置【${c.nameZh}】刷新${m.zh}
                    </button>
                  `).join('')
                : `<div class="reason-hint">目前手牌中無【${m.zh}/${METALS[m.pairPartner]?.zh || ''}】配對牌可棄置以刷新。</div>`
            ) : ''}
          </div>
        </div>
      `;
    }

    // Card-based Inspector
    let card = ins.card;
    if (ins.zone === 'market') card = s.market.row[ins.slotIdx];
    else if (ins.zone === 'hand') card = p.hand.find(c => c.uid === ins.id);
    else if (ins.zone === 'inPlay') card = p.inPlay.find(c => c.uid === ins.id);
    else if (ins.zone === 'ally') card = p.allies.find(a => a.uid === ins.id);
    else if (ins.zone === 'mission') card = s.missions[ins.slotIdx];
    else if (ins.zone === 'adversary') card = s.lordRuler.adversaries.find(a => a.uid === ins.id);
    else if (ins.zone === 'character') card = getCharacterById(p.characterId);

    if (!card) {
      this.inspected = null;
      return this.renderInspectorPanel();
    }

    let actionBtnsHtml = '';

    if (ins.zone === 'hand') {
      if (card.type === 'funding') {
        actionBtnsHtml = `<button class="btn btn-gold" data-play-hand="${card.uid}">🪙 打出資金（+1 金幣）</button>`;
      } else if (card.type === 'ally') {
        actionBtnsHtml = `<button class="btn btn-primary" data-play-hand="${card.uid}">🛡 部署盟友至場上</button>`;
      } else {
        const payOpts = getPaymentOptionsForMetal(s, card.primary?.metal, card.uid);
        if (payOpts.length > 0) {
          actionBtnsHtml += payOpts.map((opt, i) => `
            <button class="btn btn-sm ${opt.kind === 'flare_token' ? 'btn-danger' : 'btn-primary'}"
                    data-play-hand="${card.uid}" data-pay-idx="${i}">
              ⚡ ${opt.labelZh}
            </button>
          `).join('');
        } else {
          actionBtnsHtml += `<div class="reason-hint">無法啟動主能力：目前沒有可用的【${METALS[card.primary?.metal]?.zh || ''}】燃燒來源。</div>`;
        }

        // Also offer using this hand card sideways as a metal (empty burn / Savant!)
        const pair = getCardMetalPairing(card);
        if (pair.length > 0) {
          actionBtnsHtml += `<div style="font-size:0.74rem; color:var(--bronze); margin-top:4px;">或將此牌橫置作金屬${card.savant ? '（觸發專家獎勵！）' : ''}：</div>`;
          actionBtnsHtml += `<div style="display:flex; gap:6px; flex-wrap:wrap;">` + pair.slice(0, 2).map(pm => `
            <button class="btn btn-xs" data-use-as-metal="${card.uid}" data-target-metal="${pm}">
              🧪 作【${METALS[pm].zh}】燃燒
            </button>
          `).join('') + `</div>`;
        }
      }
    } else if (ins.zone === 'market') {
      const buyCheck = canBuyMarketCard(s, ins.slotIdx);
      const t2Check = canBuyMarketCard(s, ins.slotIdx, { useTier2Eliminate: true });
      actionBtnsHtml += `
        <button class="btn ${buyCheck.ok ? 'btn-gold' : ''}" data-buy-market="${ins.slotIdx}" ${buyCheck.ok ? '' : 'disabled'}>
          🪙 購買此牌（${getMarketCardCost(s, card)} 金幣）
        </button>
        ${!buyCheck.ok ? `<div class="reason-hint">${buyCheck.reason}</div>` : ''}
      `;
      if (p.unlockedTiers[2]) {
        actionBtnsHtml += `
          <button class="btn btn-sm ${t2Check.ok ? 'btn-primary' : ''}" data-buy-t2="${ins.slotIdx}" ${t2Check.ok ? '' : 'disabled'}>
            ✦ II 階：購買＋移除並立即發動上方效果
          </button>
          ${!t2Check.ok ? `<div class="reason-hint">${t2Check.reason}</div>` : ''}
        `;
      }
    } else if (ins.zone === 'inPlay') {
      if (card.secondary && !card.secondaryActivated) {
        const payOpts = getPaymentOptionsForMetal(s, card.secondary.metal);
        const need = card.secondary.count || 1;
        const paid = card.secondaryMetalsPaid || 0;
        actionBtnsHtml += `<div style="font-size:0.78rem; color:var(--allomancy-glow); font-weight:700;">次級連鎖進度：${paid}/${need}（需 ${METALS[card.secondary.metal]?.zh}）</div>`;
        if (payOpts.length > 0) {
          actionBtnsHtml += payOpts.map((opt, i) => `
            <button class="btn btn-sm btn-primary" data-pay-secondary="${card.uid}" data-pay-idx="${i}">
              ⚡ ${opt.labelZh}
            </button>
          `).join('');
        } else {
          actionBtnsHtml += `<div class="reason-hint">目前沒有可用的【${METALS[card.secondary.metal]?.zh}】可投入次級連鎖。</div>`;
        }
      } else {
        actionBtnsHtml = `<div style="font-size:0.8rem; color:var(--mist-blue);">此牌本回合能力已結算完畢。</div>`;
      }
    } else if (ins.zone === 'ally') {
      const c1 = canActivateAlly(s, card.uid);
      actionBtnsHtml += `
        <button class="btn btn-sm ${c1.ok ? 'btn-primary' : ''}" data-act-ally="${card.uid}" ${c1.ok ? '' : 'disabled'}>
          ⚡ 啟動盟友主能力
        </button>
        ${!c1.ok ? `<div class="reason-hint">${c1.reason}</div>` : ''}
      `;
      if (card.secondaryBurning) {
        const c2 = canActivateAlly(s, card.uid, { isSecondary: true });
        actionBtnsHtml += `
          <button class="btn btn-sm ${c2.ok ? 'btn-gold' : ''}" data-act-ally-sec="${card.uid}" ${c2.ok ? '' : 'disabled'}>
            ⚡ 啟動盟友進階能力
          </button>
          ${!c2.ok ? `<div class="reason-hint">${c2.reason}</div>` : ''}
        `;
      }
    } else if (ins.zone === 'character') {
      const t1 = canActivateCharacterTier(s, 1);
      const t3 = canActivateCharacterTier(s, 3);
      actionBtnsHtml = `
        <button class="btn btn-sm ${t1.ok ? 'btn-primary' : ''}" data-action="activate-tier" data-tier="1" ${t1.ok ? '' : 'disabled'}>⚡ 發動 I 階能力</button>
        ${!t1.ok ? `<div class="reason-hint">${t1.reason}</div>` : ''}
        <button class="btn btn-sm ${t3.ok ? 'btn-gold' : ''}" data-action="activate-tier" data-tier="3" ${t3.ok ? '' : 'disabled'}>✦ 發動 III 階鉵金能力</button>
        ${!t3.ok ? `<div class="reason-hint">${t3.reason}</div>` : ''}
      `;
    } else if (ins.zone === 'adversary') {
      const atkCheck = canAttackAdversaryShield(s, card.uid);
      actionBtnsHtml = `
        <button class="btn btn-danger" data-break-adv="${card.uid}" ${atkCheck.ok ? '' : 'disabled'}>
          ⚔ 擊破下一面護盾 ${atkCheck.ok ? `(${atkCheck.needed} 傷害)` : ''}
        </button>
        ${!atkCheck.ok ? `<div class="reason-hint">${atkCheck.reason}</div>` : ''}
      `;
    }

    const renderOpts = ins.zone === 'mission'
      ? { progress: card.progress }
      : ins.zone === 'adversary'
        ? { currentDominance: s.lordRuler.dominanceValue }
        : ins.zone === 'character'
          ? { unlockedTier: p.unlockedTiers[3] ? 3 : p.unlockedTiers[2] ? 2 : p.unlockedTiers[1] ? 1 : 0 }
          : {};

    return `
      <div class="inspector-box">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
          <strong style="font-family:var(--font-zh-display); color:var(--bronze);">${card.nameZh} <small style="color:var(--silver);">${card.nameEn || ''}</small></strong>
          <div style="display:flex; gap:5px;">
            <button class="btn btn-xs" data-action="zoom-inspected">🔍 放大</button>
            <button class="btn btn-xs" data-action="clear-inspect">✕</button>
          </div>
        </div>
        <div class="inspector-preview-wrap" data-action="zoom-inspected">
          ${this.renderCardStageHtml(card, renderOpts)}
        </div>
        <div class="inspector-actions">${actionBtnsHtml}</div>
      </div>
    `;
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
            return `<button class="choice-opt-btn" data-resolve-choice='${JSON.stringify({ slotIdx: idx })}'>✦ 【${c.nameZh}】（費用 ${c.cost}）<br><small style="color:var(--mist-blue);">${c.primary?.textZh || ''}</small></button>`;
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
    } else if (ch.type === 'break_shield') {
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
      if (ch.mode === 'flare_or_damage' || ch.mode === 'ally_or_damage') {
        opts.push(`<button class="choice-opt-btn" style="border-color:var(--empire-red-bright);" data-resolve-choice='${JSON.stringify({ action: 'damage' })}'>🩸 承受 ${ch.damage} 點傷害</button>`);
      }
      if (ch.mode === 'optional_trade') {
        opts.push(`<button class="choice-opt-btn" data-resolve-choice='${JSON.stringify({ action: 'accept_trade' })}'>✓ ${ch.acceptLabelZh}</button>`);
        opts.push(`<button class="choice-opt-btn" data-resolve-choice='${JSON.stringify({ action: 'skip' })}'>✕ 拒絕（不承受傷害）</button>`);
      }
      if (ch.mode === 'discard_hand') {
        for (const c of p.hand) {
          opts.push(`<button class="choice-opt-btn" data-resolve-choice='${JSON.stringify({ action: 'discard_card', cardUid: c.uid })}'>🗑 棄置【${c.nameZh}】</button>`);
        }
      }
      bodyHtml = `<div class="modal-options-grid">${opts.join('')}</div>`;
    }

    return `
      <div class="modal-backdrop">
        <div class="modal-card">
          <h3>${ch.titleZh}</h3>
          <p style="margin:0; font-size:0.88rem; color:var(--silver);">${ch.descZh || ''}</p>
          ${bodyHtml}
        </div>
      </div>
    `;
  }

  renderGameOverModal() {
    const s = this.state;
    const isWin = s.status === 'victory';
    return `
      <div class="modal-backdrop">
        <div class="modal-card" style="text-align:center; border-color:${isWin ? 'var(--bronze)' : 'var(--empire-red-bright)'};">
          <div style="font-family:var(--font-en-display); font-size:0.85rem; letter-spacing:4px; color:${isWin ? 'var(--bronze)' : '#FF7B88'};">
            ${isWin ? 'VICTORY · THE FINAL EMPIRE FALLS' : 'DEFEAT · THE LORD RULER ENDURES'}
          </div>
          <h3 style="font-size:2rem; margin:8px 0 12px; color:#FFFFFF;">${isWin ? '★ 起義勝利！' : '✕ 挑戰失敗'}</h3>
          <p style="font-size:0.96rem; color:var(--silver); margin:0 0 18px;">${s.endReason}</p>
          <div class="stats-kpi-row" style="margin-bottom:18px;">
            <div class="kpi-box"><div class="kpi-val">${s.turn}</div><div class="kpi-lbl">總回合數</div></div>
            <div class="kpi-box"><div class="kpi-val">${s.player.hp}</div><div class="kpi-lbl">玩家剩餘生命</div></div>
            <div class="kpi-box"><div class="kpi-val">${s.lordRuler.hp}</div><div class="kpi-lbl">統御主剩餘生命</div></div>
            <div class="kpi-box"><div class="kpi-val">${s.missions.filter(m => m.completed).length}/3</div><div class="kpi-lbl">完成任務</div></div>
          </div>
          <div style="display:flex; justify-content:center; gap:10px; flex-wrap:wrap;">
            <button class="btn btn-primary" data-action="start-solo-game">⚔ 再戰一局</button>
            <button class="btn" data-action="export-log">⬇ 匯出對戰紀錄</button>
            <button class="btn" data-nav="home">返回首頁</button>
          </div>
        </div>
      </div>
    `;
  }

  renderOverlayModal() {
    const m = this.overlayModal;
    if (m.type === 'dominance' && this.state) {
      const track = getDominanceTrack(this.state);
      const curIdx = this.state.lordRuler.dominanceRowIndex;
      return `
        <div class="modal-backdrop" data-close-modal="true">
          <div class="modal-card">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
              <h3>官方統御軌道：${track.nameZh}</h3>
              <button class="btn btn-xs" data-action="close-modal">✕ 關閉</button>
            </div>
            <div style="display:grid; gap:6px;">
              ${track.rows.map((r, i) => `
                <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; padding:7px 11px; border-radius:8px; background:${i === curIdx ? 'rgba(140,57,69,0.42)' : (i < curIdx ? 'rgba(255,255,255,0.04)' : 'rgba(12,17,23,0.88)')}; border:1px solid ${i === curIdx ? 'var(--empire-red-bright)' : 'rgba(213,223,231,0.12)'}; opacity:${i < curIdx ? '0.55' : '1'};">
                  <span style="font-size:0.84rem;"><strong>#${i + 1}</strong> ${r.textZh}</span>
                  <span style="font-family:var(--font-en-display); font-weight:900; color:var(--bronze); white-space:nowrap;">X=${r.dom}</span>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      `;
    }

    if (m.type === 'pile' && this.state) {
      const cards = m.pile === 'discard' ? this.state.player.discard : this.state.market.eliminated;
      const canBuyElim = m.pile === 'eliminated' && this.state.market.canBuyEliminatedThisTurn;
      return `
        <div class="modal-backdrop" data-close-modal="true">
          <div class="modal-card" style="max-width:960px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
              <h3>${m.pile === 'discard' ? `玩家棄牌堆（${cards.length} 張）` : `共用移除堆（${cards.length} 張）`}</h3>
              <button class="btn btn-xs" data-action="close-modal">✕ 關閉</button>
            </div>
            ${cards.length === 0
              ? `<p style="color:var(--mist-blue);">目前為空。</p>`
              : `<div class="comp-grid" style="grid-template-columns:repeat(auto-fill, minmax(180px, 1fr));">
                  ${cards.map(c => `
                    <div class="comp-item">
                      ${this.renderCardStageHtml(c)}
                      ${canBuyElim ? `<button class="btn btn-xs btn-gold" data-buy-elim="${c.uid}">🪙 購回 (${getMarketCardCost(this.state, c)}金)</button>` : ''}
                    </div>
                  `).join('')}
                </div>`}
          </div>
        </div>
      `;
    }

    if (m.type === 'zoom') {
      const card = m.list[m.index];
      if (!card) return '';
      const isLand = ['character', 'ally', 'adversary'].includes(card.type);
      return `
        <div class="modal-backdrop" data-close-modal="true">
          <div class="modal-card" style="max-width:${isLand ? '780px' : '560px'}; text-align:center;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; gap:8px;">
              <strong style="font-family:var(--font-zh-display); color:var(--bronze);">${card.nameZh} ${card.nameEn || ''} (${m.index + 1}/${m.list.length})</strong>
              <div style="display:flex; gap:6px;">
                ${m.list.length > 1 ? `<button class="btn btn-xs" data-action="zoom-prev">◀ 上一張</button><button class="btn btn-xs" data-action="zoom-next">下一張 ▶</button>` : ''}
                <button class="btn btn-xs" data-action="close-modal">✕ 關閉</button>
              </div>
            </div>
            <div style="max-width:${isLand ? '700px' : '440px'}; margin:0 auto;">
              ${this.renderCardStageHtml(card)}
            </div>
            ${card.ruleSource ? `<div style="margin-top:10px; font-size:0.78rem; color:var(--mist-blue);">規則依據：${card.ruleSource}</div>` : ''}
          </div>
        </div>
      `;
    }
    return '';
  }

  /* ==================== 4. CARD COMPENDIUM (卡牌圖鑑) ==================== */

  getCompendiumItems() {
    const starters = [
      ...CHARACTERS.flatMap(ch => ch.starterTrainings.map(tr => ({
        ...tr, type: 'training', ownerZh: ch.nameZh, ownerEn: ch.nameEn,
        primary: { metal: tr.metal, icons: tr.icons, textZh: tr.textZh },
        verificationStatus: 'verified_rulebook', ruleSource: 'Rulebook V1 p.5, p.7',
      }))),
      FUNDING_CARD_DEF,
    ];
    let all = [];
    if (this.compCat === 'all' || this.compCat === 'characters') all.push(...CHARACTERS);
    if (this.compCat === 'all' || this.compCat === 'actions') all.push(...MARKET_CARDS.filter(c => c.type === 'action' && c.metal !== 'atium'));
    if (this.compCat === 'all' || this.compCat === 'allies') all.push(...MARKET_CARDS.filter(c => c.type === 'ally'));
    if (this.compCat === 'all' || this.compCat === 'atium') all.push(...MARKET_CARDS.filter(c => c.metal === 'atium'));
    if (this.compCat === 'all' || this.compCat === 'starters') all.push(...starters);
    if (this.compCat === 'all' || this.compCat === 'missions') all.push(...MISSIONS);
    if (this.compCat === 'all' || this.compCat === 'lord_ruler') all.push(...LORD_RULER_CARDS.slice(0, 16)); // 12 adversaries + 4 representative edicts

    if (this.compMetal !== 'all') {
      all = all.filter(c => c.metal === this.compMetal);
    }
    if (this.compQuery.trim()) {
      const q = this.compQuery.trim().toLowerCase();
      all = all.filter(c =>
        (c.nameZh || '').toLowerCase().includes(q) ||
        (c.nameEn || '').toLowerCase().includes(q) ||
        (c.primary?.textZh || '').toLowerCase().includes(q) ||
        (c.effectZh || '').toLowerCase().includes(q)
      );
    }
    return all;
  }

  renderCompendiumScreen() {
    const items = this.getCompendiumItems();
    const cats = [
      ['all', '全部'],
      ['characters', '角色卡 (4)'],
      ['actions', '市場行動卡'],
      ['allies', '市場盟友卡'],
      ['atium', '鉵金卡'],
      ['starters', '起始牌'],
      ['missions', '任務卡 (8)'],
      ['lord_ruler', '統御主牌'],
      ['metals', '金屬標誌 (9)'],
    ];

    return `
      <div class="sub-screen">
        <div class="sub-topbar">
          <div>
            <h2>卡牌圖鑑（與規則引擎共用資料庫）</h2>
            <div style="font-size:0.82rem; color:var(--mist-blue);">65 種市場牌（82 張）・4 角色・8 任務・36 統御主牌・9 種金屬向量標誌</div>
          </div>
          <button class="btn" data-nav="home">← 返回首頁</button>
        </div>

        <div class="sub-container">
          <div class="comp-filters">
            ${cats.map(([id, lbl]) => `<button class="btn btn-sm ${this.compCat === id ? 'btn-primary' : ''}" data-comp-cat="${id}">${lbl}</button>`).join('')}
          </div>

          ${this.compCat === 'metals' ? `
            <div class="comp-grid">
              ${[...METAL_ORDER, 'atium'].map(mId => {
                const m = METALS[mId];
                return `
                  <div class="comp-item" style="align-items:center; text-align:center;">
                    <div style="display:flex; gap:12px;">
                      ${renderMetalToken(mId, { size: 68, flared: false })}
                      ${mId !== 'atium' ? renderMetalToken(mId, { size: 68, flared: true }) : ''}
                    </div>
                    <strong style="font-family:var(--font-zh-display); font-size:1.1rem;">${m.zh} (${m.en})</strong>
                    <span class="badge-tag badge-community">${m.keyword.zh} · ${m.keyword.en}</span>
                    <p style="margin:0; font-size:0.82rem; color:var(--mist-blue);">${m.descZh}</p>
                  </div>
                `;
              }).join('')}
            </div>
          ` : `
            <div class="comp-filters">
              <input class="comp-search" id="comp-search-input" type="search" placeholder="搜尋中文／英文卡名或效果..." value="${this.compQuery}"/>
              <button class="btn btn-xs ${this.compMetal === 'all' ? 'btn-gold' : ''}" data-comp-metal="all">全部金屬</button>
              ${[...METAL_ORDER, 'atium', 'neutral'].map(m => `
                <button class="btn btn-xs ${this.compMetal === m ? 'btn-gold' : ''}" data-comp-metal="${m}">${METALS[m].zh}</button>
              `).join('')}
              <span style="margin-left:auto; font-size:0.8rem; color:var(--mist-blue);">共 ${items.length} 張</span>
            </div>

            <div class="comp-grid">
              ${items.map((card, idx) => `
                <div class="comp-item">
                  <div style="cursor:zoom-in;" data-zoom-comp="${idx}">
                    ${this.renderCardStageHtml(card)}
                  </div>
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                    <strong style="font-size:0.9rem;">${card.nameZh}</strong>
                    <span class="badge-tag ${card.verificationStatus === 'verified_rulebook' || card.verificationStatus === 'verified_faq' ? 'badge-verified' : 'badge-community'}">
                      ${card.verificationStatus === 'verified_rulebook' ? '官方規則核對' : card.verificationStatus === 'verified_faq' ? 'FAQ 核對' : '社群重建'}
                    </span>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      </div>
    `;
  }

  /* ==================== 5. RULES / HISTORY / SETTINGS SCREENS ==================== */

  renderRulesScreen() {
    return `
      <div class="sub-screen">
        <div class="sub-topbar">
          <h2>官方單人挑戰規則指南（依 Brotherwise Rulebook V1 &amp; FAQ）</h2>
          <div style="display:flex; gap:8px;">
            ${this.state ? `<button class="btn btn-primary" data-nav="battle">返回戰場</button>` : ''}
            <button class="btn" data-nav="home">← 返回首頁</button>
          </div>
        </div>
        <div class="sub-container" style="max-width:980px; display:grid; gap:16px;">
          <section class="setup-diff-panel">
            <h3 style="margin:0; color:var(--bronze);">一、單人模式勝負條件（Rulebook p.20）</h3>
            <ul style="margin:0; padding-left:20px; color:var(--silver); line-height:1.8;">
              <li><strong>勝利方式 1</strong>：將統御主生命值（起始 48）降至 <strong>0</strong>。</li>
              <li><strong>勝利方式 2</strong>：於市場牌【最終對決 Confrontation】累計投入 <strong>4 枚鉵金</strong>，立即獲勝。</li>
              <li><strong>失敗方式 1</strong>：玩家生命值（起始 36，上限 40）歸零。</li>
              <li><strong>失敗方式 2</strong>：統御主 36 張挑戰牌庫抽盡時仍需抽牌（時間耗盡）。</li>
              <li><strong>重要規則</strong>：單人模式完成 3 條任務<strong>不會直接勝利</strong>，但每完成 1 條任務都會阻止統御主敕令回血 +10，並提供強力永久／一次性獎勵！</li>
            </ul>
          </section>
          <section class="setup-diff-panel">
            <h3 style="margin:0; color:var(--bronze);">二、鎔金術核心機制（Allomancy）</h3>
            <ul style="margin:0; padding-left:20px; color:var(--silver); line-height:1.8;">
              <li><strong>一般燃燒（Burn）</strong>：每回合可燃燒金屬指示物數量由訓練軌決定（第 1 回合起為 1，最高 4）。每種金屬每回合限用一次。</li>
              <li><strong>強燃（Flare）</strong>：隨時可將未用過且未強燃的基礎金屬翻面強燃（不佔一般燃燒上限、次數無限），但翻面後直到被刷新前不可再用。</li>
              <li><strong>刷新（Refresh）</strong>：棄置手牌中 1 張同配對金屬牌（不可用盟友或資金），可翻回 1 枚已強燃金屬；本回合仍不可重複使用剛強燃過的金屬。</li>
              <li><strong>以牌充當金屬</strong>：將行動／訓練牌橫置提供其藥瓶中的任一種金屬（不佔指示物燃燒上限，且會觸發專家 Savant 效果）。</li>
              <li><strong>鉵金（Atium）</strong>：萬用神金屬，不可強燃（須消耗一般燃燒次數），替代其他金屬時同時視為「鉵金＋該金屬」，回合結束後消耗。</li>
            </ul>
          </section>
          <section class="setup-diff-panel">
            <h3 style="margin:0; color:var(--bronze);">三、回合流程與統御主階段</h3>
            <ol style="margin:0; padding-left:20px; color:var(--silver); line-height:1.8;">
              <li><strong>回合開始</strong>：訓練軌自動向右推進 1 格（第 1 回合亦推進！）、結算任務永久加成與守望者預留抽牌。</li>
              <li><strong>自由行動</strong>：任意順序打出牌、燃燒／強燃／刷新金屬、啟動角色與盟友能力、推進任務軌、購買市場牌與拳幣（2 金買 1 拳幣，未來可花 1 拳幣換 1 金）。</li>
              <li><strong>戰鬥與破盾</strong>：點擊場上爪牙依序由左至右擊破護盾，或直接攻擊統御主（結束回合時剩餘傷害會自動攻擊統御主）。</li>
              <li><strong>結算與統御主行動</strong>：場上既有爪牙觸發回合結束效果 → 棄置手牌與非盟友牌 → 抽 5 張新手牌 → 抽取 1 張統御主挑戰牌（爪牙部署或敕令 A→B→C→D）。</li>
            </ol>
          </section>
        </div>
      </div>
    `;
  }

  renderHistoryScreen() {
    const stats = loadStats();
    return `
      <div class="sub-screen">
        <div class="sub-topbar">
          <h2>對戰紀錄與統計</h2>
          <button class="btn" data-nav="home">← 返回首頁</button>
        </div>
        <div class="sub-container" style="max-width:1020px;">
          <div class="stats-kpi-row">
            <div class="kpi-box"><div class="kpi-val">${stats.totalGames}</div><div class="kpi-lbl">總對戰</div></div>
            <div class="kpi-box"><div class="kpi-val">${stats.wins}</div><div class="kpi-lbl">勝場</div></div>
            <div class="kpi-box"><div class="kpi-val">${stats.losses}</div><div class="kpi-lbl">敗場</div></div>
            <div class="kpi-box"><div class="kpi-val">${stats.bestTurnsWin ? `${stats.bestTurnsWin}T` : '—'}</div><div class="kpi-lbl">最快勝場</div></div>
          </div>
          <div style="display:grid; gap:8px;">
            ${stats.history.length === 0
              ? `<p style="color:var(--mist-blue);">尚無歷史紀錄。</p>`
              : stats.history.map(h => `
                  <div class="setup-diff-panel" style="padding:12px 16px; border-left:4px solid ${h.result === '勝利' ? 'var(--bronze)' : 'var(--empire-red-bright)'};">
                    <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px;">
                      <strong>${h.result}｜${h.character}｜${h.difficulty}</strong>
                      <span style="color:var(--mist-blue); font-size:0.82rem;">${h.date}</span>
                    </div>
                    <div style="font-size:0.84rem; color:var(--silver);">
                      回合 ${h.turns}｜玩家生命 ${h.playerHp}｜統御主生命 ${h.lordRulerHp}｜完成任務 ${h.missionsDone}/3 — ${h.reason}
                    </div>
                  </div>
                `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  renderSettingsScreen() {
    const st = this.settings;
    const allCardIds = [
      ...CHARACTERS.map(c => ({ id: c.id, label: `[角色] ${c.nameZh} (${c.nameEn})` })),
      ...MARKET_CARDS.map(c => ({ id: c.id, label: `[市場] ${c.nameZh} (${c.nameEn})` })),
      ...MISSIONS.map(m => ({ id: m.id, label: `[任務] ${m.nameZh}` })),
    ];
    return `
      <div class="sub-screen">
        <div class="sub-topbar">
          <h2>遊戲設定與本機素材匯入</h2>
          <div style="display:flex; gap:8px;">
            ${this.state ? `<button class="btn btn-primary" data-nav="battle">返回戰場</button>` : ''}
            <button class="btn" data-nav="home">← 返回首頁</button>
          </div>
        </div>
        <div class="sub-container" style="max-width:860px; display:grid; gap:16px;">
          <section class="setup-diff-panel">
            <h3 style="margin:0; color:var(--bronze);">音效與音樂（原創 Web Audio 合成）</h3>
            <label style="display:flex; justify-content:space-between; align-items:center;">
              <span>背景音樂 BGM（黑暗奇幻管弦＋鐘聲）</span>
              <input type="checkbox" id="set-bgm" ${st.bgmEnabled ? 'checked' : ''}/>
            </label>
            <label style="display:flex; justify-content:space-between; align-items:center; gap:12px;">
              <span>BGM 音量 (${Math.round(st.bgmVolume * 100)}%)</span>
              <input type="range" id="set-bgm-vol" min="0" max="1" step="0.05" value="${st.bgmVolume}"/>
            </label>
            <label style="display:flex; justify-content:space-between; align-items:center;">
              <span>鎔金術與戰鬥音效 SFX</span>
              <input type="checkbox" id="set-sfx" ${st.sfxEnabled ? 'checked' : ''}/>
            </label>
            <label style="display:flex; justify-content:space-between; align-items:center; gap:12px;">
              <span>SFX 音量 (${Math.round(st.sfxVolume * 100)}%)</span>
              <input type="range" id="set-sfx-vol" min="0" max="1" step="0.05" value="${st.sfxVolume}"/>
            </label>
          </section>

          <section class="setup-diff-panel">
            <h3 style="margin:0; color:var(--bronze);">畫面特效、效能與字體</h3>
            <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
              <span>特效強度：</span>
              ${[['high','高'],['medium','中'],['low','低']].map(([v, l]) => `<button class="btn btn-xs ${st.fxIntensity === v ? 'btn-primary' : ''}" data-set-fx="${v}">${l}</button>`).join('')}
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
              <span>介面字體大小：</span>
              ${[['sm','A- 小'],['md','A 預設'],['lg','A+ 大']].map(([v, l]) => `<button class="btn btn-xs ${st.fontScale === v ? 'btn-primary' : ''}" data-set-font="${v}">${l}</button>`).join('')}
            </div>
            <label style="display:flex; justify-content:space-between; align-items:center;">
              <span>減少動態模式（停用飄落灰燼與閃光動畫）</span>
              <input type="checkbox" id="set-reduced" ${st.reducedMotion ? 'checked' : ''}/>
            </label>
            <label style="display:flex; justify-content:space-between; align-items:center;">
              <span>手機省電效能模式（降低畫布粒子密度與解析度）</span>
              <input type="checkbox" id="set-mobile-perf" ${st.mobilePerfMode ? 'checked' : ''}/>
            </label>
          </section>

          <section class="setup-diff-panel">
            <h3 style="margin:0; color:var(--bronze);">本機匯入合法原版素材（僅存於本機瀏覽器）</h3>
            <p style="margin:0; font-size:0.82rem; color:var(--mist-blue);">若你擁有合法授權的原版實體掃描卡圖，可選擇對應卡牌並匯入圖片覆蓋顯示（目前自訂張數：${Object.keys(this.customArt).length}）。</p>
            <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
              <select id="custom-art-select" class="comp-search" style="min-width:240px;">
                ${allCardIds.map(c => `<option value="${c.id}">${c.label}</option>`).join('')}
              </select>
              <input type="file" id="custom-art-file" accept="image/*"/>
              <button class="btn btn-xs btn-danger" data-action="reset-custom-art">清除全部自訂圖</button>
            </div>
          </section>

          <section class="setup-diff-panel">
            <h3 style="margin:0; color:var(--bronze);">存檔管理</h3>
            <div style="display:flex; gap:10px; flex-wrap:wrap;">
              <button class="btn btn-danger btn-sm" data-action="clear-solo-save">🗑 清除單人進度存檔</button>
            </div>
          </section>
        </div>
      </div>
    `;
  }

  /* ==================== EVENT BINDING ==================== */

  bindEvents() {
    const r = this.root;

    r.querySelectorAll('[data-nav]').forEach(el => {
      el.addEventListener('click', () => this.navigate(el.dataset.nav));
    });

    r.querySelectorAll('[data-select-char]').forEach(el => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-zoom-char]')) return;
        this.selectedCharId = el.dataset.selectChar;
        this.audio.playSfx('click');
        this.render();
      });
    });

    r.querySelectorAll('[data-zoom-char]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        this.overlayModal = { type: 'zoom', list: CHARACTERS, index: Number(el.dataset.zoomChar) };
        this.render();
      });
    });

    r.querySelectorAll('[data-select-diff]').forEach(el => {
      el.addEventListener('click', () => {
        this.selectedDifficultyId = el.dataset.selectDiff;
        this.audio.playSfx('click');
        this.render();
      });
    });

    r.querySelectorAll('[data-action="start-solo-game"]').forEach(el => {
      el.addEventListener('click', () => {
        this.audio.unlockAndStartBgm();
        this.state = createInitialSoloState({
          characterId: this.selectedCharId,
          difficultyId: this.selectedDifficultyId,
        });
        const res = startPlayerTurn(this.state);
        this.inspected = null;
        this.mobileDrawer = null;
        this.screen = 'battle';
        saveGame(this.state, 'solo');
        this.handleEngineResult(res);
      });
    });

    r.querySelectorAll('[data-action="continue-solo"]').forEach(el => {
      el.addEventListener('click', () => {
        const saved = loadGame('solo');
        if (!saved) return;
        this.audio.unlockAndStartBgm();
        this.state = saved;
        this.inspected = null;
        this.navigate('battle');
      });
    });

    // Battlefield Inspector Triggers
    r.querySelectorAll('[data-inspect-market]').forEach(el => {
      el.addEventListener('click', () => {
        const idx = Number(el.dataset.inspectMarket);
        this.inspected = { zone: 'market', slotIdx: idx, card: this.state.market.row[idx] };
        if (window.innerWidth <= 1024) this.mobileDrawer = 'right';
        this.render();
      });
    });

    r.querySelectorAll('[data-inspect-hand]').forEach(el => {
      el.addEventListener('click', () => {
        const uid = el.dataset.inspectHand;
        this.inspected = { zone: 'hand', id: uid, card: this.state.player.hand.find(c => c.uid === uid) };
        if (window.innerWidth <= 1024) this.mobileDrawer = 'right';
        this.render();
      });
    });

    r.querySelectorAll('[data-inspect-inplay]').forEach(el => {
      el.addEventListener('click', () => {
        const uid = el.dataset.inspectInplay;
        this.inspected = { zone: 'inPlay', id: uid, card: this.state.player.inPlay.find(c => c.uid === uid) };
        if (window.innerWidth <= 1024) this.mobileDrawer = 'right';
        this.render();
      });
    });

    r.querySelectorAll('[data-inspect-ally]').forEach(el => {
      el.addEventListener('click', () => {
        const uid = el.dataset.inspectAlly;
        this.inspected = { zone: 'ally', id: uid, card: this.state.player.allies.find(a => a.uid === uid) };
        if (window.innerWidth <= 1024) this.mobileDrawer = 'right';
        this.render();
      });
    });

    r.querySelectorAll('[data-inspect-metal]').forEach(el => {
      el.addEventListener('click', () => {
        this.inspected = { zone: 'metal', id: el.dataset.inspectMetal };
        if (window.innerWidth <= 1024) this.mobileDrawer = 'right';
        this.render();
      });
    });

    r.querySelectorAll('[data-inspect-char]').forEach(el => {
      el.addEventListener('click', () => {
        this.inspected = { zone: 'character', card: getCharacterById(this.state.player.characterId) };
        if (window.innerWidth <= 1024) this.mobileDrawer = 'right';
        this.render();
      });
    });

    r.querySelectorAll('[data-inspect-mission]').forEach(el => {
      el.addEventListener('click', () => {
        const idx = Number(el.dataset.inspectMission);
        this.inspected = { zone: 'mission', slotIdx: idx, card: this.state.missions[idx] };
        if (window.innerWidth <= 1024) this.mobileDrawer = 'right';
        this.render();
      });
    });

    r.querySelectorAll('[data-inspect-adv]').forEach(el => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-break-adv]')) return;
        const uid = el.dataset.inspectAdv;
        this.inspected = { zone: 'adversary', id: uid, card: this.state.lordRuler.adversaries.find(a => a.uid === uid) };
        if (window.innerWidth <= 1024) this.mobileDrawer = 'right';
        this.render();
      });
    });

    // Gameplay Actions
    r.querySelectorAll('[data-play-hand]').forEach(el => {
      el.addEventListener('click', () => {
        const uid = el.dataset.playHand;
        const card = this.state.player.hand.find(c => c.uid === uid);
        if (!card) return;
        let payment = null;
        if (el.dataset.payIdx !== undefined) {
          const opts = getPaymentOptionsForMetal(this.state, card.primary?.metal, card.uid);
          payment = opts[Number(el.dataset.payIdx)];
        }
        const res = playCardFromHand(this.state, uid, payment);
        if (res.ok) this.inspected = null;
        this.handleEngineResult(res);
      });
    });

    r.querySelectorAll('[data-use-as-metal]').forEach(el => {
      el.addEventListener('click', () => {
        const res = useCardAsMetal(this.state, el.dataset.useAsMetal, el.dataset.targetMetal);
        if (res.ok) {
          if (res.savantEffects) {
            // Apply Savant cleanly via rules engine by re-importing resolveEffects indirectly or handling here
            if (res.savantEffects.combat) this.state.player.combat += res.savantEffects.combat;
            if (res.savantEffects.coins) this.state.player.coins += res.savantEffects.coins;
            if (res.savantEffects.mission) this.state.player.missionPoints += res.savantEffects.mission;
            if (res.savantEffects.heal) this.state.player.hp = Math.min(this.state.player.maxHp, this.state.player.hp + res.savantEffects.heal);
          }
          this.inspected = null;
        }
        this.handleEngineResult(res);
      });
    });

    r.querySelectorAll('[data-pay-secondary]').forEach(el => {
      el.addEventListener('click', () => {
        const uid = el.dataset.paySecondary;
        const card = this.state.player.inPlay.find(c => c.uid === uid);
        if (!card) return;
        const opts = getPaymentOptionsForMetal(this.state, card.secondary.metal);
        const payment = opts[Number(el.dataset.payIdx)];
        const res = paySecondaryMetalOnCard(this.state, uid, payment);
        this.handleEngineResult(res);
      });
    });

    r.querySelectorAll('[data-buy-market]').forEach(el => {
      el.addEventListener('click', () => {
        const res = buyMarketCard(this.state, Number(el.dataset.buyMarket));
        if (res.ok) this.inspected = null;
        this.handleEngineResult(res);
      });
    });

    r.querySelectorAll('[data-buy-t2]').forEach(el => {
      el.addEventListener('click', () => {
        const res = buyMarketCard(this.state, Number(el.dataset.buyT2), { useTier2Eliminate: true });
        if (res.ok) this.inspected = null;
        this.handleEngineResult(res);
      });
    });

    r.querySelectorAll('[data-buy-elim]').forEach(el => {
      el.addEventListener('click', () => {
        const res = buyEliminatedCard(this.state, el.dataset.buyElim);
        if (res.ok) this.overlayModal = null;
        this.handleEngineResult(res);
      });
    });

    r.querySelectorAll('[data-metal-op]').forEach(el => {
      el.addEventListener('click', () => {
        const m = el.dataset.metal;
        const op = el.dataset.metalOp;
        const res = op === 'burn' ? burnToken(this.state, m) : flareToken(this.state, m);
        this.handleEngineResult(res);
      });
    });

    r.querySelectorAll('[data-refresh-card]').forEach(el => {
      el.addEventListener('click', () => {
        const res = refreshMetalWithCard(this.state, el.dataset.refreshCard, el.dataset.metal);
        this.handleEngineResult(res);
      });
    });

    r.querySelectorAll('[data-action="activate-tier"]').forEach(el => {
      el.addEventListener('click', () => {
        const res = activateCharacterTier(this.state, Number(el.dataset.tier));
        this.handleEngineResult(res);
      });
    });

    r.querySelectorAll('[data-act-ally]').forEach(el => {
      el.addEventListener('click', () => {
        const res = activateAlly(this.state, el.dataset.actAlly);
        this.handleEngineResult(res);
      });
    });

    r.querySelectorAll('[data-act-ally-sec]').forEach(el => {
      el.addEventListener('click', () => {
        const res = activateAlly(this.state, el.dataset.actAllySec, { isSecondary: true });
        this.handleEngineResult(res);
      });
    });

    r.querySelectorAll('[data-mission-add]').forEach(el => {
      el.addEventListener('click', () => {
        const res = spendMissionPoints(this.state, Number(el.dataset.missionAdd), Number(el.dataset.pts));
        this.handleEngineResult(res);
      });
    });

    r.querySelectorAll('[data-break-adv]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const res = attackAdversaryShield(this.state, el.dataset.breakAdv);
        this.handleEngineResult(res);
      });
    });

    r.querySelectorAll('[data-action="buy-boxing"]').forEach(el => {
      el.addEventListener('click', () => this.handleEngineResult(buyBoxing(this.state)));
    });
    r.querySelectorAll('[data-action="spend-boxing"]').forEach(el => {
      el.addEventListener('click', () => this.handleEngineResult(spendBoxing(this.state)));
    });
    r.querySelectorAll('[data-action="attack-lr"]').forEach(el => {
      el.addEventListener('click', () => this.handleEngineResult(attackLordRuler(this.state)));
    });
    r.querySelectorAll('[data-action="end-turn"]').forEach(el => {
      el.addEventListener('click', () => {
        this.inspected = null;
        this.mobileDrawer = null;
        const res = endPlayerTurn(this.state, runLordRulerPhase);
        this.handleEngineResult(res);
      });
    });

    // Pending Choice Resolution
    r.querySelectorAll('[data-resolve-choice]').forEach(el => {
      el.addEventListener('click', () => {
        const ans = JSON.parse(el.dataset.resolveChoice);
        const res = resolvePendingChoice(this.state, ans);
        this.handleEngineResult(res);
      });
    });

    // UI Helpers, Drawers, Modals, Zoom
    r.querySelectorAll('[data-action="toggle-left"]').forEach(el => {
      el.addEventListener('click', () => { this.leftCollapsed = !this.leftCollapsed; this.render(); });
    });
    r.querySelectorAll('[data-action="toggle-right"]').forEach(el => {
      el.addEventListener('click', () => { this.rightCollapsed = !this.rightCollapsed; this.render(); });
    });
    r.querySelectorAll('[data-mobile-drawer]').forEach(el => {
      el.addEventListener('click', () => {
        const d = el.dataset.mobileDrawer;
        this.mobileDrawer = this.mobileDrawer === d ? null : d;
        this.render();
      });
    });
    r.querySelectorAll('[data-action="clear-inspect"]').forEach(el => {
      el.addEventListener('click', () => { this.inspected = null; this.render(); });
    });
    r.querySelectorAll('[data-action="open-dominance"]').forEach(el => {
      el.addEventListener('click', () => { this.overlayModal = { type: 'dominance' }; this.render(); });
    });
    r.querySelectorAll('[data-action="open-pile"]').forEach(el => {
      el.addEventListener('click', () => { this.overlayModal = { type: 'pile', pile: el.dataset.pile }; this.render(); });
    });
    r.querySelectorAll('[data-action="inspect-last-edict"]').forEach(el => {
      el.addEventListener('click', () => {
        if (this.state?.lordRuler?.lastEdict) {
          this.overlayModal = { type: 'zoom', list: [this.state.lordRuler.lastEdict], index: 0 };
          this.render();
        }
      });
    });
    r.querySelectorAll('[data-action="zoom-inspected"]').forEach(el => {
      el.addEventListener('click', () => {
        if (!this.inspected) return;
        let list = [this.inspected.card];
        let index = 0;
        if (this.inspected.zone === 'market') {
          list = this.state.market.row.filter(Boolean);
          index = Math.max(0, list.findIndex(c => c.uid === this.inspected.card?.uid));
        } else if (this.inspected.zone === 'hand') {
          list = this.state.player.hand;
          index = Math.max(0, list.findIndex(c => c.uid === this.inspected.id));
        }
        this.overlayModal = { type: 'zoom', list, index };
        this.render();
      });
    });
    r.querySelectorAll('[data-action="zoom-prev"]').forEach(el => el.addEventListener('click', () => this.stepZoom(-1)));
    r.querySelectorAll('[data-action="zoom-next"]').forEach(el => el.addEventListener('click', () => this.stepZoom(1)));
    r.querySelectorAll('[data-action="close-modal"]').forEach(el => {
      el.addEventListener('click', () => { this.overlayModal = null; this.render(); });
    });
    r.querySelectorAll('[data-close-modal="true"]').forEach(el => {
      el.addEventListener('click', (e) => { if (e.target === el) { this.overlayModal = null; this.render(); } });
    });

    r.querySelectorAll('[data-action="toggle-bgm"]').forEach(el => {
      el.addEventListener('click', () => {
        this.settings.bgmEnabled = !this.settings.bgmEnabled;
        saveSettings(this.settings);
        this.applyGlobalSettings();
        this.render();
      });
    });
    r.querySelectorAll('[data-action="font-step"]').forEach(el => {
      el.addEventListener('click', () => {
        const order = ['sm', 'md', 'lg'];
        this.settings.fontScale = order[(order.indexOf(this.settings.fontScale || 'md') + 1) % order.length];
        saveSettings(this.settings);
        this.applyGlobalSettings();
        this.render();
      });
    });

    r.querySelectorAll('[data-action="export-log"]').forEach(el => {
      el.addEventListener('click', () => {
        if (!this.state) return;
        const txt = exportMatchLogText(this.state);
        const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `mistborn-log-turn${this.state.turn}.txt`;
        a.click();
        this.showToast('✓ 已匯出完整對戰紀錄文字檔');
      });
    });

    // Compendium Events
    r.querySelectorAll('[data-comp-cat]').forEach(el => {
      el.addEventListener('click', () => { this.compCat = el.dataset.compCat; this.render(); });
    });
    r.querySelectorAll('[data-comp-metal]').forEach(el => {
      el.addEventListener('click', () => { this.compMetal = el.dataset.compMetal; this.render(); });
    });
    const searchEl = r.querySelector('#comp-search-input');
    if (searchEl) {
      searchEl.addEventListener('input', (e) => {
        this.compQuery = e.target.value;
        const pos = e.target.selectionStart;
        this.render();
        const nextInput = this.root.querySelector('#comp-search-input');
        if (nextInput) { nextInput.focus(); nextInput.setSelectionRange(pos, pos); }
      });
    }
    r.querySelectorAll('[data-zoom-comp]').forEach(el => {
      el.addEventListener('click', () => {
        const list = this.getCompendiumItems();
        this.overlayModal = { type: 'zoom', list, index: Number(el.dataset.zoomComp) };
        this.render();
      });
    });

    // Settings Events
    const bindChk = (id, key) => {
      const el = r.querySelector(id);
      if (el) el.addEventListener('change', () => {
        this.settings[key] = el.checked;
        saveSettings(this.settings);
        this.applyGlobalSettings();
        this.render();
      });
    };
    bindChk('#set-bgm', 'bgmEnabled');
    bindChk('#set-sfx', 'sfxEnabled');
    bindChk('#set-reduced', 'reducedMotion');
    bindChk('#set-mobile-perf', 'mobilePerfMode');

    const bindRange = (id, key) => {
      const el = r.querySelector(id);
      if (el) el.addEventListener('input', () => {
        this.settings[key] = Number(el.value);
        saveSettings(this.settings);
        this.applyGlobalSettings();
      });
    };
    bindRange('#set-bgm-vol', 'bgmVolume');
    bindRange('#set-sfx-vol', 'sfxVolume');

    r.querySelectorAll('[data-set-fx]').forEach(el => {
      el.addEventListener('click', () => {
        this.settings.fxIntensity = el.dataset.setFx;
        saveSettings(this.settings);
        this.applyGlobalSettings();
        this.render();
      });
    });
    r.querySelectorAll('[data-set-font]').forEach(el => {
      el.addEventListener('click', () => {
        this.settings.fontScale = el.dataset.setFont;
        saveSettings(this.settings);
        this.applyGlobalSettings();
        this.render();
      });
    });

    const artFile = r.querySelector('#custom-art-file');
    if (artFile) {
      artFile.addEventListener('change', () => {
        const file = artFile.files?.[0];
        const cardId = r.querySelector('#custom-art-select')?.value;
        if (!file || !cardId) return;
        const reader = new FileReader();
        reader.onload = () => {
          this.customArt[cardId] = reader.result;
          setCustomArtMap(this.customArt);
          if (saveCustomArt(this.customArt)) {
            this.showToast(`✓ 已套用【${cardId}】自訂圖片`);
          } else {
            this.showToast('⚠ 圖片過大，僅於本次工作階段套用');
          }
          this.render();
        };
        reader.readAsDataURL(file);
      });
    }

    r.querySelectorAll('[data-action="reset-custom-art"]').forEach(el => {
      el.addEventListener('click', () => {
        this.customArt = {};
        setCustomArtMap({});
        saveCustomArt({});
        this.showToast('✓ 已清除所有自訂卡圖');
        this.render();
      });
    });
    r.querySelectorAll('[data-action="clear-solo-save"]').forEach(el => {
      el.addEventListener('click', () => {
        clearSave('solo');
        this.showToast('✓ 已清除單人對戰存檔');
        this.render();
      });
    });
  }
}
