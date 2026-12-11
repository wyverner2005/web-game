// Epic Home Screen, Setup Wizard, Solo Challenge, Civilopedia, Wonders Gallery, Rules, History, Settings & In-Game Modals

import { CIVILIZATIONS, CIV_MAP } from '../data/civilizations.js';
import { FOCUS_TYPES, FOCUS_CARD_MAP, STANDARD_FOCUS_CARDS, UNIQUE_FOCUS_CARDS, getAvailableUpgradeCards } from '../data/focus-cards.js';
import { WORLD_WONDERS, WONDER_TYPES, WONDER_ERAS, WONDER_MAP } from '../data/wonders.js';
import {
  DISTRICTS, GOVERNMENTS, CITY_STATES, CITY_STATE_MAP,
  PLAYER_DIPLOMACY_CARDS, DIPLOMACY_MAP, IBRAHIM_CARD,
  RESOURCES, NATURAL_WONDERS, TERRAINS, VICTORY_CARD_MAP, SOLO_CHALLENGES,
  EVENT_DIAL_TI, EVENT_DIAL_BASE,
} from '../data/cards-extra.js';
import {
  evaluateAgendaProgress, getPlayerCities, getPlayerMatureCities,
  getPlayerFriendlyHexes, checkWonderBonusAvailability, getPlayerFocusSlot,
} from '../engine/rules.js';
import { hasAutoGame, listManualSlots, loadHistory } from '../services/storage.js';
import { CLOUD_GAME_ID } from '../services/cloud.js';
import { ASSET_PATHS } from '../services/assets.js';
import { BUILD_VERSION, BUILD_TAG, BASE_COMMIT, getVersionDisplayLabel } from '../version.js';

const ROMAN = ['', 'I', 'II', 'III', 'IV'];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function renderHomeScreen(uiState = {}) {
  const canContinue = hasAutoGame();
  const manualCount = listManualSlots().length;
  const secondaryOpen = !!uiState.homeSecondaryOpen;

  return `
    <div class="home-screen">
      <div class="home-cover-art" style="background-image:url('${ASSET_PATHS.cover}')"></div>
      <canvas id="home-bg-canvas" class="home-bg-canvas"></canvas>
      <div class="home-vignette"></div>
      <div class="home-layout">
        <header class="home-hero">
          <div class="home-crest">✦ TERRA INCOGNITA · V${BUILD_VERSION} STRATEGIC CLARITY ✦</div>
          <h1 class="home-title">文明帝國：新曙光</h1>
          <div class="home-subtitle">SID MEIER'S CIVILIZATION: A NEW DAWN — TERRA INCOGNITA</div>
          <p class="home-tagline">
            探索未知大陸、籌劃六大焦點槽位、興建行政區與世界奇觀，引領十八大古文明締造不朽霸業。
          </p>
          <div class="home-badges">
            <span>🗺️ 動態 12 格六角探索地圖</span>
            <span>🏛️ 18 完整文明＋專屬焦點卡</span>
            <span>⚔️ 軍隊／堡壘／政體／36 奇觀</span>
            <span class="home-version-badge">🏷️ ${esc(getVersionDisplayLabel())}</span>
          </div>
          ${uiState.pwaInstall?.canInstallPrompt ? `
            <div class="pwa-install-banner">
              <span>📲 可安裝為獨立 PWA 應用程式（離線啟動・全螢幕體驗）</span>
              <button class="btn-gold btn-sm" data-action="pwa-install">立即安裝</button>
            </div>
          ` : uiState.pwaInstall?.showIosGuide ? `
            <div class="pwa-install-banner ios-guide">
              <span>🍎 iPhone／iPad 可點 Safari 底部「分享 ⬆」→「加入主畫面」以獨立全螢幕遊玩</span>
              <button class="btn-ghost btn-sm" data-action="dismiss-ios-pwa">知道了</button>
            </div>
          ` : ''}
        </header>

        <nav class="home-menu" aria-label="主選單">
          <div class="home-primary-actions">
            ${canContinue ? `
              <button class="menu-btn primary" data-action="load-autosave">
                <span class="mb-icon">▶️</span>
                <span class="mb-text"><b>繼續上次對局</b><small>立即接續最新自動存檔${manualCount ? ` · 另有 ${manualCount} 個手動槽` : ''}</small></span>
              </button>
              <button class="menu-btn" data-action="open-setup">
                <span class="mb-icon">🧭</span>
                <span class="mb-text"><b>開始新遊戲</b><small>自訂文明、1–4 名 AI 對手與規則版本</small></span>
              </button>
            ` : `
              <button class="menu-btn primary" data-action="open-setup">
                <span class="mb-icon">🧭</span>
                <span class="mb-text"><b>開始新遊戲</b><small>自訂文明、1–4 名 AI 對手與規則版本</small></span>
              </button>
              <button class="menu-btn ${manualCount ? '' : 'muted-btn'}" data-action="open-continue">
                <span class="mb-icon">📜</span>
                <span class="mb-text"><b>繼續遊戲</b><small>${manualCount ? `${manualCount} 個手動存檔可讀取` : '檢視自動與手動存檔槽'}</small></span>
              </button>
            `}
          </div>

          <div class="home-cloud-wrap home-cloud-top" data-cloud-host="${CLOUD_GAME_ID}"></div>

          <button class="home-secondary-toggle" data-action="toggle-home-secondary" aria-expanded="${secondaryOpen ? 'true' : 'false'}">
            <span>📚 更多功能（百科、奇觀、規則、設定）</span>
            <span class="hst-chevron">${secondaryOpen ? '▲ 收合' : '▼ 展開'}</span>
          </button>

          <div class="home-secondary-grid ${secondaryOpen ? 'open' : ''}">
            ${canContinue ? `
              <button class="menu-btn" data-action="open-continue">
                <span class="mb-icon">📜</span>
                <span class="mb-text"><b>存檔槽管理</b><small>自動存檔與 ${manualCount} 個手動存檔</small></span>
              </button>
            ` : ''}
            <button class="menu-btn" data-action="open-solo">
              <span class="mb-icon">🏆</span>
              <span class="mb-text"><b>單人挑戰</b><small>自動帝國（AP）與史詩情境挑戰</small></span>
            </button>
            <button class="menu-btn" data-action="open-civilopedia">
              <span class="mb-icon">📚</span>
              <span class="mb-text"><b>文明百科</b><small>18 文明、焦點卡樹、行政區、政體與城邦</small></span>
            </button>
            <button class="menu-btn" data-action="open-wonders">
              <span class="mb-icon">🏛️</span>
              <span class="mb-text"><b>世界奇觀</b><small>遠古／中世紀／現代 36 座世界奇觀全覽</small></span>
            </button>
            <button class="menu-btn" data-action="open-rules">
              <span class="mb-icon">📖</span>
              <span class="mb-text"><b>遊戲規則</b><small>Terra Incognita 完整規則書與規則矩陣</small></span>
            </button>
            <button class="menu-btn" data-action="open-history">
              <span class="mb-icon">📊</span>
              <span class="mb-text"><b>歷史戰績</b><small>對局紀錄、勝率統計與雲端同步</small></span>
            </button>
            <button class="menu-btn settings-wide" data-action="open-settings">
              <span class="mb-icon">⚙️</span>
              <span class="mb-text"><b>遊戲設定</b><small>音樂音效、焦點列模式、字體與存檔備份</small></span>
            </button>
          </div>
        </nav>
      </div>
    </div>
  `;
}

export function renderSetupModal(draft) {
  const civs = draft.ruleset === 'base' ? CIVILIZATIONS.filter(c => c.set === 'base') : CIVILIZATIONS;
  const maxAI = draft.ruleset === 'base' ? 3 : 4;
  const selCiv = CIV_MAP[draft.playerCiv] || civs[0];
  const uniqueCard = FOCUS_CARD_MAP[selCiv.uniqueCardId];

  return `
    <div class="modal-backdrop" data-backdrop="close">
      <div class="modal-dialog modal-xl" >
        <button class="modal-close" data-action="close-modal">✕</button>
        <h2 class="modal-title">🧭 建立新文明對局</h2>

        <div class="setup-grid">
          <div class="setup-col">
            <label class="field-lbl">規則版本</label>
            <div class="seg-group">
              <button class="seg-btn ${draft.ruleset === 'terra-incognita' && !draft.peaceful && !draft.epicVariant ? 'active' : ''}" data-action="setup-set" data-key="mode" data-val="ti">TI 標準擴充（預設）</button>
              <button class="seg-btn ${draft.ruleset === 'terra-incognita' && draft.epicVariant ? 'active' : ''}" data-action="setup-set" data-key="mode" data-val="ti-epic" title="移除 1-要塞卡，改為 4 張標準勝利卡＋1 張雙要塞卡">🌟 VVVV2F 史詩變體</button>
              <button class="seg-btn ${draft.ruleset === 'terra-incognita' && draft.peaceful ? 'active' : ''}" data-action="setup-set" data-key="mode" data-val="ti-peace">TI 和平模式</button>
              <button class="seg-btn ${draft.ruleset === 'base' ? 'active' : ''}" data-action="setup-set" data-key="mode" data-val="base">本體規則（2–4 人）</button>
            </div>

            <div class="setup-row-2">
              <div>
                <label class="field-lbl">AI 對手數量（總計 ${1 + draft.aiCount} 位文明）</label>
                <div class="seg-group">
                  ${[1, 2, 3, 4].filter(n => n <= maxAI).map(n => `
                    <button class="seg-btn ${draft.aiCount === n ? 'active' : ''}" data-action="setup-set" data-key="aiCount" data-val="${n}">${n} 名 AI</button>
                  `).join('')}
                </div>
              </div>
              <div>
                <label class="field-lbl">AI 策略難度</label>
                <div class="seg-group">
                  <button class="seg-btn ${draft.difficulty === 'easy' ? 'active' : ''}" data-action="setup-set" data-key="difficulty" data-val="easy">簡單</button>
                  <button class="seg-btn ${draft.difficulty === 'normal' ? 'active' : ''}" data-action="setup-set" data-key="difficulty" data-val="normal">一般（預設）</button>
                  <button class="seg-btn ${draft.difficulty === 'hard' ? 'active' : ''}" data-action="setup-set" data-key="difficulty" data-val="hard">困難</button>
                </div>
              </div>
            </div>

            <label class="check-row">
              <input type="checkbox" data-action="setup-toggle-handicap" ${draft.handicap ? 'checked' : ''}>
              <span>新手補償（玩家起始每張焦點卡附帶 1 個貿易標記，官方選用規則）</span>
            </label>

            <label class="field-lbl">選擇你的文明（共 ${civs.length} 個官方文明）</label>
            <div class="civ-picker-grid">
              ${civs.map(c => `
                <button class="civ-pick-card ${selCiv.id === c.id ? 'active' : ''}" data-action="setup-set" data-key="playerCiv" data-val="${c.id}">
                  <img class="cpc-portrait" src="${ASSET_PATHS.leader(c.id)}" alt="${esc(c.leader)}" style="object-position:${c.portraitPos}" data-fallback-label="${esc(c.name)}" data-fallback-accent="${c.accent}"/>
                  <span class="cpc-name">${esc(c.name)}</span>
                  <span class="cpc-leader">${esc(c.leader)}</span>
                  ${c.set === 'terra-incognita' ? '<span class="cpc-ti">TI</span>' : ''}
                </button>
              `).join('')}
            </div>
          </div>

          <div class="setup-preview">
            <div class="sp-leader-banner">
              <img class="leader-banner-img" src="${ASSET_PATHS.banner(selCiv.id)}" alt="${esc(selCiv.leader)}" style="object-position:${selCiv.bannerPos}" data-fallback-label="${esc(selCiv.name)}" data-fallback-accent="${selCiv.accent}" data-fallback-shape="banner"/>
              <div class="sp-banner-scrim">
                <h3>${esc(selCiv.name)} · ${esc(selCiv.leader)}</h3>
                <div class="sp-en">${esc(selCiv.enName)} — ${esc(selCiv.enLeader)}</div>
              </div>
            </div>
            <div class="sp-box">
              <div class="sp-box-title">領袖能力：${esc(selCiv.abilityName)}</div>
              <p>${esc(selCiv.abilityDesc)}</p>
            </div>
            ${uniqueCard && draft.ruleset === 'terra-incognita' ? `
              <div class="sp-box unique">
                <div class="sp-box-title">專屬焦點卡：${esc(uniqueCard.name)}（${FOCUS_TYPES[uniqueCard.type].name} Lv ${ROMAN[uniqueCard.level]}）</div>
                <p>${esc(uniqueCard.desc)}</p>
              </div>
            ` : ''}
            <div class="sp-box">
              <div class="sp-box-title">起始焦點列順序</div>
              <div class="sp-order">
                ${(draft.ruleset === 'terra-incognita' ? ['growth', ...selCiv.startingOrder] : selCiv.startingOrder).map((t, i) => `
                  <span>${draft.ruleset === 'terra-incognita' ? [1,1,2,3,4,5][i] : i + 1}. ${FOCUS_TYPES[t].icon}${FOCUS_TYPES[t].name}</span>
                `).join('')}
              </div>
            </div>
            <button class="btn-gold btn-lg btn-full" data-action="launch-new-game">⚔️ 展開文明新曙光！</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderContinueModal() {
  const canAuto = hasAutoGame();
  const slots = listManualSlots();
  return `
    <div class="modal-backdrop" data-backdrop="close">
      <div class="modal-dialog modal-lg" >
        <button class="modal-close" data-action="close-modal">✕</button>
        <h2 class="modal-title">📜 繼續遊戲與存檔管理</h2>
        <div class="save-list">
          <div class="save-card ${canAuto ? 'highlight' : ''}">
            <div>
              <h3>⚡ 自動存檔（支援 Firebase 雲端同步）</h3>
              <p>${canAuto ? '已偵測到進行中的對局，點擊即可從上次回合精準續玩。' : '目前尚無進行中的自動存檔。'}</p>
            </div>
            <button class="btn-gold" data-action="load-autosave" ${canAuto ? '' : 'disabled'}>繼續對局</button>
          </div>

          <h3 class="sub-heading">手動存檔槽（本機備援，最多 5 組）</h3>
          ${slots.length === 0 ? '<p class="muted-note">尚無手動存檔。在遊戲中點擊上方「💾 存檔」可建立命名存檔。</p>' : slots.map(s => `
            <div class="save-card">
              <div>
                <h4>${esc(s.label)}</h4>
                <p>第 ${s.round} 回合 · ${s.playerCount} 人局 · ${s.ruleset === 'terra-incognita' ? 'Terra Incognita' : '本體'} · ${new Date(s.savedAt).toLocaleString('zh-TW')}</p>
              </div>
              <div class="save-actions">
                <button class="btn-gold btn-sm" data-action="load-manual-slot" data-slot-id="${s.id}">讀取</button>
                <button class="btn-ghost btn-sm" data-action="delete-manual-slot" data-slot-id="${s.id}">刪除</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

export function renderSoloModal() {
  return `
    <div class="modal-backdrop" data-backdrop="close">
      <div class="modal-dialog modal-lg" >
        <button class="modal-close" data-action="close-modal">✕</button>
        <h2 class="modal-title">🏆 單人挑戰（自動帝國 AP 模式）</h2>
        <p class="modal-intro">參考官方 Automated Player（自動玩家）規則：AP 固定為起始玩家並優先結算高槽位焦點卡，結合完整 Terra Incognita 規則檢驗你的統治謀略。</p>
        <div class="solo-grid">
          ${SOLO_CHALLENGES.map(ch => `
            <div class="solo-card">
              <div class="sc-head">
                <h3>${esc(ch.name)}</h3>
                <span class="sc-badge">${ch.difficulty === 'hard' ? '困難' : '一般'} · ${ch.aiCount + 1}人</span>
              </div>
              <div class="sc-en">${esc(ch.enName)}</div>
              <p>${esc(ch.desc)}</p>
              <button class="btn-gold" data-action="launch-solo" data-solo-id="${ch.id}">開始挑戰</button>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

export function renderCivilopediaModal(tab = 'civs') {
  let content = '';
  if (tab === 'civs') {
    content = `<div class="pedia-grid">
      ${CIVILIZATIONS.map(c => {
        const u = FOCUS_CARD_MAP[c.uniqueCardId];
        return `<div class="pedia-card pedia-civ-card">
          <div class="pc-civ-top">
            <img class="pc-civ-portrait" src="${ASSET_PATHS.leader(c.id)}" alt="${esc(c.leader)}" style="object-position:${c.portraitPos}" data-fallback-label="${esc(c.name)}" data-fallback-accent="${c.accent}"/>
            <div class="pc-civ-meta">
              <div class="pc-head"><span><b>${esc(c.name)}</b> · ${esc(c.leader)}</span><span class="pc-tag">${c.set === 'base' ? '本體' : 'TI 擴充'}</span></div>
              <div class="pc-sub">領袖能力：<b>${esc(c.abilityName)}</b></div>
            </div>
          </div>
          <p>${esc(c.abilityDesc)}</p>
          ${u ? `<div class="pc-unique">★ 專屬卡【${esc(u.name)}】(${FOCUS_TYPES[u.type].name} Lv ${ROMAN[u.level]})：${esc(u.desc)}</div>` : ''}
        </div>`;
      }).join('')}
    </div>`;
  } else if (tab === 'focus') {
    content = `<div class="pedia-grid">
      ${STANDARD_FOCUS_CARDS.map(c => `
        <div class="pedia-card clickable pedia-art-card" data-action="open-lightbox" data-card-id="${c.id}" data-nav-scope="standard-focus">
          <div class="pc-art-strip" style="background-image:url('${ASSET_PATHS.focus(c.type)}')">
            <div class="pc-art-scrim">
              <span>${FOCUS_TYPES[c.type].icon} <b>${esc(c.name)}</b></span>
              <span class="pc-tag">Lv ${ROMAN[c.level]}</span>
            </div>
          </div>
          <div class="pc-sub">${esc(c.enName)} · ${FOCUS_TYPES[c.type].name}</div>
          <p>${esc(c.desc)}</p>
        </div>
      `).join('')}
    </div>`;
  } else if (tab === 'districts') {
    content = `<div class="pedia-grid">
      ${DISTRICTS.map(d => `<div class="pedia-card"><div class="pc-head"><span>${d.icon} <b>${esc(d.name)}</b> (${esc(d.enName)})</span></div><p>${esc(d.desc)}</p></div>`).join('')}
      ${GOVERNMENTS.map(g => `<div class="pedia-card"><div class="pc-head"><span>${g.icon} 政體：<b>${esc(g.name)}</b></span><span class="pc-tag">>> +${g.arrows} 槽</span></div><p>${esc(g.desc)}</p></div>`).join('')}
    </div>`;
  } else if (tab === 'diplomacy') {
    content = `<div class="pedia-grid">
      ${CITY_STATES.map(cs => `<div class="pedia-card"><div class="pc-head"><span>🏛️ 城邦：<b>${esc(cs.name)}</b></span><span class="pc-tag">${FOCUS_TYPES[cs.focusType].name}</span></div><p>${esc(cs.desc)}</p></div>`).join('')}
      ${PLAYER_DIPLOMACY_CARDS.map(d => `<div class="pedia-card"><div class="pc-head"><span>🤝 玩家外交：<b>${esc(d.name)}</b></span></div><p>${esc(d.desc)}</p></div>`).join('')}
      <div class="pedia-card"><div class="pc-head"><span>🌙 <b>${esc(IBRAHIM_CARD.name)}</b></span><span class="pc-tag">鄂圖曼專屬</span></div><p>${esc(IBRAHIM_CARD.desc)}</p></div>
    </div>`;
  } else {
    content = `<div class="pedia-grid">
      ${Object.values(TERRAINS).map(t => `<div class="pedia-card pedia-art-card"><div class="pc-art-strip" style="background-image:url('${ASSET_PATHS.terrain(t.id)}')"><div class="pc-art-scrim"><span>${t.icon} <b>${esc(t.name)}</b></span><span class="pc-tag">${t.isWater ? '水域' : `難度 ${t.difficulty}`}</span></div></div><p>${t.isWater ? '水域格預設不可進入，需進階科技或印尼能力方可通行。' : `需焦點槽位強度達 ${t.difficulty} 以上方可擴張、建城或進入。`}</p></div>`).join('')}
      ${NATURAL_WONDERS.map(n => `<div class="pedia-card"><div class="pc-head"><span>${n.icon} 自然奇觀：<b>${esc(n.name)}</b></span><span class="pc-tag">難度 5 · ${RESOURCES[n.resource].icon}</span></div><p>佔領後每回合可重複作為 1 份【${RESOURCES[n.resource].name}】資源使用，不會消耗。</p></div>`).join('')}
    </div>`;
  }

  return `
    <div class="modal-backdrop" data-backdrop="close">
      <div class="modal-dialog modal-xl" >
        <button class="modal-close" data-action="close-modal">✕</button>
        <h2 class="modal-title">📚 文明百科（Civilopedia）</h2>
        <div class="modal-tabs">
          <button class="m-tab ${tab === 'civs' ? 'active' : ''}" data-action="pedia-tab" data-tab="civs">18 大文明</button>
          <button class="m-tab ${tab === 'focus' ? 'active' : ''}" data-action="pedia-tab" data-tab="focus">焦點卡樹 (I–IV)</button>
          <button class="m-tab ${tab === 'districts' ? 'active' : ''}" data-action="pedia-tab" data-tab="districts">行政區與政體</button>
          <button class="m-tab ${tab === 'diplomacy' ? 'active' : ''}" data-action="pedia-tab" data-tab="diplomacy">城邦與外交卡</button>
          <button class="m-tab ${tab === 'terrain' ? 'active' : ''}" data-action="pedia-tab" data-tab="terrain">地形與自然奇觀</button>
        </div>
        <div class="modal-scroll">${content}</div>
      </div>
    </div>
  `;
}

export function renderWondersGalleryModal(filterEra = 'all', filterType = 'all') {
  const list = WORLD_WONDERS.filter(w =>
    (filterEra === 'all' || w.era === filterEra) &&
    (filterType === 'all' || w.type === filterType)
  );
  return `
    <div class="modal-backdrop" data-backdrop="close">
      <div class="modal-dialog modal-xl" >
        <button class="modal-close" data-action="close-modal">✕</button>
        <h2 class="modal-title">🏛️ 世界奇觀圖鑑（共 ${WORLD_WONDERS.length} 座）</h2>
        <div class="filter-bar">
          <div class="seg-group">
            <button class="seg-btn ${filterEra === 'all' ? 'active' : ''}" data-action="wonder-filter" data-era="all" data-type="${filterType}">全部時代</button>
            <button class="seg-btn ${filterEra === 'ancient' ? 'active' : ''}" data-action="wonder-filter" data-era="ancient" data-type="${filterType}">遠古</button>
            <button class="seg-btn ${filterEra === 'medieval' ? 'active' : ''}" data-action="wonder-filter" data-era="medieval" data-type="${filterType}">中世紀</button>
            <button class="seg-btn ${filterEra === 'modern' ? 'active' : ''}" data-action="wonder-filter" data-era="modern" data-type="${filterType}">現代</button>
          </div>
          <div class="seg-group">
            <button class="seg-btn ${filterType === 'all' ? 'active' : ''}" data-action="wonder-filter" data-era="${filterEra}" data-type="all">全類型</button>
            ${Object.values(WONDER_TYPES).map(wt => `
              <button class="seg-btn ${filterType === wt.id ? 'active' : ''}" data-action="wonder-filter" data-era="${filterEra}" data-type="${wt.id}">${wt.icon} ${wt.name}</button>
            `).join('')}
          </div>
        </div>
        <div class="modal-scroll">
          <div class="pedia-grid">
            ${list.map(w => `
              <div class="pedia-card clickable pedia-art-card" style="border-left:4px solid ${WONDER_TYPES[w.type].color}" data-action="open-lightbox" data-card-id="${w.id}" data-nav-scope="wonders">
                <div class="pc-art-strip" style="background-image:url('${ASSET_PATHS.wonder(w.type)}')">
                  <div class="pc-art-scrim">
                    <span>${WONDER_TYPES[w.type].icon} <b>${esc(w.name)}</b></span>
                    <span class="pc-tag">費用 ${w.cost} · ${WONDER_ERAS[w.era].name}</span>
                  </div>
                </div>
                <div class="pc-sub">${esc(w.enName)} · 資源：${w.resources.map(r => RESOURCES[r].icon + RESOURCES[r].name).join(' / ')} ${w.removedInTI ? '【TI移除】' : ''}</div>
                <p>${esc(w.desc)}</p>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderRulesModal() {
  return `
    <div class="modal-backdrop" data-backdrop="close">
      <div class="modal-dialog modal-xl" >
        <button class="modal-close" data-action="close-modal">✕</button>
        <h2 class="modal-title">📖 官方規則速查（Terra Incognita 完整版）</h2>
        <div class="modal-scroll rules-doc">
          <section>
            <h3>1. 焦點列（1・1・2・3・4・5）與回合流程</h3>
            <p>每回合選擇底部六張焦點卡之一結算：<b>成長、文化、科技、經濟、工業、軍事</b>。卡片所在的槽位數字決定行動強度與可進入的最高地形難度（1 草原、2 丘陵、3 森林、4 沙漠、5 山脈）。結算完成後該卡重置至最左側「1」槽位，原左側卡片全部向右順移 1 格！</p>
          </section>
          <section>
            <h3>2. 未知領域探索（Exploration）</h3>
            <p>當商隊或軍隊位於<b>首都板塊的地圖邊緣格</b>時，可花費 1 步移動抽取地圖堆底板塊，並使新板塊接觸至少 4 個現有格子（含探索者所在格），立即生成蠻族、資源、自然奇觀與城邦，封閉空洞自動補滿水域！</p>
          </section>
          <section>
            <h3>3. 軍隊、戰鬥與堡壘</h3>
            <p>軍隊自首都或成熟城市出發，進入含蠻族、城邦、未佔堡壘或敵方棋子格時立即交戰。雙方各擲 1d6 加總戰鬥力（平手守方勝！）。攻擊方可先花費軍事卡上貿易標記（每個 <b>+1 戰鬥力</b> 或 <b>重擲骰子</b>）。攻佔未佔堡壘（防禦 +6）後可建立城市並計入堡壘勝利卡！</p>
          </section>
          <section>
            <h3>4. 行政區與事件轉盤</h3>
            <p>透過「成長」焦點卡建造五大行政區（學院、商業中心、軍營、工業區、劇院廣場）。每輪起始玩家回合前順時針推進 6 格事件轉盤，依序觸發：<b>蠻族重生＋奇觀流轉 → 蠻族移動 → 行政區結算 → 政體更迭＋奇觀流轉 → 蠻族移動 → 行政區結算</b>。</p>
          </section>
          <section>
            <h3>5. 政體更迭（Governments）</h3>
            <p>事件轉盤轉至政體格時，每位玩家可選擇位於最左側兩個「1」槽位上的任一張焦點卡，放上對應政體標記，此後結算該焦點卡皆視為向右偏移 2 格（>>）！</p>
          </section>
          <section>
            <h3>6. 勝利判定與 VVVV2F 史詩變體</h3>
            <p>Terra Incognita 標準模式場上共有 5 張勝利卡（2 張持續性堡壘卡＋3 張隨機標準卡），率先完成其中 <b>4 張</b> 並在輪次結束時保持條件即獲勝！亦可在開局選擇 <b>🌟 VVVV2F 史詩變體</b>（移除 1-要塞卡，改為 4 張標準卡＋1 張雙要塞卡）。平手依序比較：(1) 完成勝利卡數 → (2) 控制世界奇觀數 → (3) 科技轉盤位置 → (4) 城市總數 → (5) 己方領土格數。</p>
            <p class="muted-note">操作提示：桌機支援拖曳／滾輪縮放／快捷鍵 1–3；手機／平板支援單指拖曳、雙指縮放、底部 Bottom Sheet 檢視與大圖左右滑動切卡。</p>
          </section>
        </div>
      </div>
    </div>
  `;
}

export function renderHistoryModal() {
  const hist = loadHistory();
  const wins = hist.filter(h => h.humanWon).length;
  const winRate = hist.length ? Math.round((wins / hist.length) * 100) : 0;

  return `
    <div class="modal-backdrop" data-backdrop="close">
      <div class="modal-dialog modal-lg" >
        <button class="modal-close" data-action="close-modal">✕</button>
        <h2 class="modal-title">📊 歷史戰績</h2>
        <div class="stats-strip">
          <div class="stat-pill"><span>總對局數</span><b>${hist.length}</b></div>
          <div class="stat-pill"><span>勝利場次</span><b>${wins}</b></div>
          <div class="stat-pill"><span>總勝率</span><b>${winRate}%</b></div>
        </div>
        <div class="modal-scroll">
          ${hist.length === 0 ? '<p class="muted-note">尚未有完賽紀錄。完成一場對局後將自動記錄並同步至雲端。</p>' : `
            <table class="history-table">
              <thead><tr><th>結果</th><th>你的文明</th><th>勝者</th><th>模式／難度</th><th>回合</th><th>奇觀</th><th>日期</th></tr></thead>
              <tbody>
                ${hist.map(h => `
                  <tr>
                    <td><span class="res-badge ${h.humanWon ? 'win' : 'lose'}">${h.humanWon ? '勝利' : '惜敗'}</span></td>
                    <td>${CIV_MAP[h.humanCivId]?.emblem || ''} ${esc(CIV_MAP[h.humanCivId]?.name || h.humanCivId)}</td>
                    <td>${esc(h.winnerName)}</td>
                    <td>${h.ruleset === 'terra-incognita' ? 'TI' : '本體'} · ${h.playerCount}人 · ${h.difficulty}</td>
                    <td>第 ${h.round} 回合</td>
                    <td>${h.wondersBuilt ?? 0}</td>
                    <td>${new Date(h.completedAt).toLocaleDateString('zh-TW')}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          `}
        </div>
      </div>
    </div>
  `;
}

export function renderSettingsModal(prefs, pwaInfo = {}) {
  const terrPct = Math.round((prefs.territoryOpacity ?? 0.30) * 100);
  const markerPct = Math.round((prefs.markerScale ?? 1.0) * 100);
  const zoomPct = Math.round((prefs.mapZoomPreset ?? 1.0) * 100);
  const installState = pwaInfo.install || {};
  const updateInfo = pwaInfo.update || {};

  return `
    <div class="modal-backdrop" data-backdrop="close">
      <div class="modal-dialog modal-lg">
        <button class="modal-close" data-action="close-modal">✕</button>
        <h2 class="modal-title">⚙️ 遊戲設定與裝置顯示偏好</h2>
        <div class="settings-body">
          <div class="settings-section-note">🖥️ 以下顯示與視覺設定僅保存在<b>此裝置本機</b>，不會透過 Firebase 雲端同步覆蓋您的手機或桌機偏好。</div>

          <div class="setting-row">
            <label>介面字體大小（目前 ${prefs.fontSize}px）</label>
            <div class="seg-group">
              ${[[15, '精巧 15px'], [17, '舒適 17px'], [19, '放大 19px'], [21, '特大 21px']].map(([v, l]) => `
                <button class="seg-btn ${prefs.fontSize === v ? 'active' : ''}" data-action="set-pref" data-key="fontSize" data-val="${v}">${l}</button>
              `).join('')}
            </div>
          </div>

          <div class="setting-row">
            <label>領土填色透明度（目前 ${terrPct}% · 建議 25–35%）</label>
            <div class="setting-ctrl">
              <input type="range" min="0.16" max="0.50" step="0.02" value="${prefs.territoryOpacity ?? 0.30}" data-setting="territoryOpacity">
              <span class="setting-val-pill">${terrPct}%</span>
            </div>
          </div>

          <div class="setting-row">
            <label>重要標記與首都大小（目前 ${markerPct}%）</label>
            <div class="setting-ctrl">
              <input type="range" min="0.85" max="1.35" step="0.05" value="${prefs.markerScale ?? 1.0}" data-setting="markerScale">
              <span class="setting-val-pill">${markerPct}%</span>
            </div>
          </div>

          <div class="setting-row">
            <label>地圖開局縮放基準（目前 ${zoomPct}%）</label>
            <div class="seg-group">
              ${[[0.85, '廣角 85%'], [1.0, '標準 100%'], [1.15, '清晰 115%'], [1.3, '近景 130%']].map(([v, l]) => `
                <button class="seg-btn ${Math.abs((prefs.mapZoomPreset ?? 1.0) - v) < 0.01 ? 'active' : ''}" data-action="set-pref" data-key="mapZoomPreset" data-val="${v}">${l}</button>
              `).join('')}
            </div>
          </div>

          <div class="setting-row">
            <label>桌機卡牌尺寸與側欄寬度</label>
            <div class="setting-ctrl" style="flex-wrap:wrap">
              <div class="seg-group">
                ${[['compact', '精巧卡'], ['standard', '標準卡'], ['large', '寬大卡']].map(([v, l]) => `
                  <button class="seg-btn ${(prefs.cardSize || 'standard') === v ? 'active' : ''}" data-action="set-pref-str" data-key="cardSize" data-val="${v}">${l}</button>
                `).join('')}
              </div>
              <div class="seg-group">
                ${[[256, '窄欄 256'], [304, '標準 304'], [356, '寬欄 356']].map(([v, l]) => `
                  <button class="seg-btn ${(prefs.sidebarWidth || 304) === v ? 'active' : ''}" data-action="set-pref" data-key="sidebarWidth" data-val="${v}">${l}</button>
                `).join('')}
              </div>
            </div>
          </div>

          <div class="setting-row">
            <label>視覺輔助、特效與智慧戰略顧問</label>
            <div class="setting-ctrl" style="flex-wrap:wrap">
              <button class="seg-btn ${prefs.highContrast ? 'active' : ''}" data-action="toggle-pref" data-key="highContrast">${prefs.highContrast ? '✓ 高對比／色弱花紋：開' : '高對比／色弱花紋：關'}</button>
              <button class="seg-btn ${prefs.enableEffects !== false ? 'active' : ''}" data-action="toggle-pref" data-key="enableEffects">${prefs.enableEffects !== false ? '✓ 動畫與特效：開' : '動畫與特效：關'}</button>
              <button class="seg-btn ${prefs.showAdvisor !== false ? 'active' : ''}" data-action="toggle-pref" data-key="showAdvisor">${prefs.showAdvisor !== false ? '✓ 智慧戰略顧問：開' : '智慧戰略顧問：關'}</button>
            </div>
          </div>

          <div class="setting-row">
            <label>交響背景音樂音量（${Math.round(prefs.bgmVolume * 100)}%）</label>
            <div class="setting-ctrl">
              <input type="range" min="0" max="1" step="0.05" value="${prefs.bgmVolume}" data-setting="bgmVolume">
              <button class="btn-ghost btn-sm" data-action="toggle-pref" data-key="bgmMuted">${prefs.bgmMuted ? '🔇 已靜音' : '🔊 開啟'}</button>
            </div>
          </div>

          <div class="setting-row">
            <label>互動與戰鬥音效音量（${Math.round(prefs.sfxVolume * 100)}%）</label>
            <div class="setting-ctrl">
              <input type="range" min="0" max="1" step="0.05" value="${prefs.sfxVolume}" data-setting="sfxVolume">
              <button class="btn-ghost btn-sm" data-action="toggle-pref" data-key="sfxMuted">${prefs.sfxMuted ? '🔇 已靜音' : '🔊 開啟'}</button>
              <button class="btn-ghost btn-sm" data-action="test-sfx">試聽</button>
            </div>
          </div>

          <div class="setting-row">
            <label>AI 行動與動畫速度</label>
            <div class="seg-group">
              ${[[0.5, '慢速 0.5x'], [1, '標準 1x'], [2, '快速 2x'], [0, '跳過動畫']].map(([v, l]) => `
                <button class="seg-btn ${prefs.animSpeed === v ? 'active' : ''}" data-action="set-pref" data-key="animSpeed" data-val="${v}">${l}</button>
              `).join('')}
            </div>
          </div>

          <div class="setting-row">
            <label>手機底部焦點列顯示模式</label>
            <div class="seg-group">
              <button class="seg-btn ${(prefs.focusBarMode || 'compact') === 'compact' ? 'active' : ''}" data-action="set-pref-str" data-key="focusBarMode" data-val="compact">六卡同時總覽（預設）</button>
              <button class="seg-btn ${prefs.focusBarMode === 'wide' ? 'active' : ''}" data-action="set-pref-str" data-key="focusBarMode" data-val="wide">橫向大卡滑動</button>
            </div>
          </div>

          <div class="setting-row">
            <label>PWA 獨立應用程式與更新</label>
            <div class="setting-ctrl" style="flex-wrap:wrap">
              ${installState.standalone
                ? `<span class="setting-val-pill">✓ 已於獨立 App 模式運行</span>`
                : installState.canInstallPrompt
                  ? `<button class="btn-gold btn-sm" data-action="pwa-install">📲 安裝為獨立 App</button>`
                  : `<span class="setting-val-pill">${installState.isIosSafari ? '🍎 Safari 分享 → 加入主畫面' : '🌐 瀏覽器模式'}</span>`}
              ${updateInfo.ready
                ? `<button class="btn-gold btn-sm" data-action="pwa-apply-update">✨ 存檔並更新至最新版</button>`
                : `<button class="btn-ghost btn-sm" data-action="pwa-check-update">🔄 檢查版本更新</button>`}
            </div>
          </div>

          <div class="setting-row">
            <label>備份與還原（JSON）</label>
            <div class="setting-ctrl">
              <button class="btn-ghost" data-action="export-json">⬇ 匯出存檔與戰績</button>
              <label class="btn-ghost file-btn">⬆ 匯入 JSON 備份<input type="file" accept=".json" data-action="import-json" hidden></label>
            </div>
          </div>

          <div class="settings-cloud" data-cloud-host="${CLOUD_GAME_ID}"></div>
          <div class="settings-version-row">
            <span>版本資訊：<b>${esc(getVersionDisplayLabel())}</b></span>
            <small>建置標籤：${esc(BUILD_TAG)} · 基準：${esc(BASE_COMMIT)}</small>
          </div>
        </div>
      </div>
    </div>
  `;
}

// === IN-GAME INTERACTIVE MODALS ===

export function renderTechUpgradeModal(state, pending) {
  const player = state.players[pending.playerId];
  const level = pending.levels[0];
  const cards = getAvailableUpgradeCards(level, player.civId, state.ruleset, player.focusRow);

  return `
    <div class="modal-backdrop">
      <div class="modal-dialog modal-xl">
        <h2 class="modal-title">⚗️ 科技突破！選擇一張等級 ${ROMAN[level]} 焦點卡升級</h2>
        <p class="modal-intro">科技轉盤已達里程碑（目前 ${player.techDial} 格）。新卡將替換同類型焦點卡，原有的貿易標記、政體與城邦標記會自動繼承！</p>
        <div class="pedia-grid">
          ${cards.map(c => `
            <div class="pedia-card clickable pedia-art-card upgrade-choice ${c.unique ? 'is-unique' : ''}" style="border-top:4px solid ${FOCUS_TYPES[c.type].color}" data-action="choose-tech-upgrade" data-card-id="${c.id}">
              <div class="pc-art-strip" style="background-image:url('${ASSET_PATHS.focus(c.type)}')">
                <div class="pc-art-scrim">
                  <span>${FOCUS_TYPES[c.type].icon} <b>${esc(c.name)}</b> ${c.unique ? '<span class="tag-unique">領袖專屬</span>' : ''}</span>
                  <span class="pc-tag">${FOCUS_TYPES[c.type].name} Lv ${ROMAN[c.level]}</span>
                </div>
              </div>
              <p>${esc(c.desc)}</p>
              <button class="btn-gold btn-sm">選擇升級此卡</button>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

export function renderGovernmentModal(state, pending) {
  const player = state.players[pending.playerId];
  const choices = pending.choices.map(ft => ({
    focusType: ft,
    gov: GOVERNMENTS.find(g => g.focusType === ft),
    card: FOCUS_CARD_MAP[player.focusRow.find(s => s.type === ft)?.cardId],
  })).filter(x => x.gov);

  return `
    <div class="modal-backdrop">
      <div class="modal-dialog modal-lg">
        <h2 class="modal-title">🏛️ 政體更迭事件（Governments）</h2>
        <p class="modal-intro">事件轉盤抵達政體格！你可選擇一張目前位於最左側「1」槽位的焦點卡，配置對應政體（該焦點卡結算時永遠 +2 槽位強度！）。</p>
        <div class="gov-choice-grid">
          ${choices.map(ch => `
            <button class="gov-card" style="border-color:${ch.gov.color}" data-action="choose-government" data-focus-type="${ch.focusType}">
              <div class="gc-icon">${ch.gov.icon}</div>
              <h3>${esc(ch.gov.name)}</h3>
              <div class="gc-sub">對應：${FOCUS_TYPES[ch.focusType].name}（${esc(ch.card?.name || '')}）</div>
              <p>${esc(ch.gov.desc)}</p>
            </button>
          `).join('')}
        </div>
        <div class="modal-footer-center">
          <button class="btn-ghost" data-action="choose-government" data-focus-type="">維持目前政體（跳過）</button>
        </div>
      </div>
    </div>
  `;
}

export function renderVictoryAgendasModal(state) {
  return `
    <div class="modal-backdrop" data-backdrop="close">
      <div class="modal-dialog modal-xl" >
        <button class="modal-close" data-action="close-modal">✕</button>
        <h2 class="modal-title">🏆 勝利議程總覽（需完成 ${state.requiredVictories} / ${state.victoryCards.length} 張）</h2>
        <div class="victory-cards-grid">
          ${state.victoryCards.map(vcId => {
            const vc = VICTORY_CARD_MAP[vcId];
            return `<div class="vc-card ${vc.isFort ? 'fort-vc' : ''}">
              <div class="vc-header">${vc.isFort ? '🏰 持續性堡壘勝利卡' : '📜 標準勝利卡（擇一達成）'}</div>
              ${vc.agendas.map(ag => `
                <div class="vc-agenda">
                  <div class="va-title">${ag.icon} <b>${esc(ag.name)}</b> <small>(${esc(ag.enName)})</small></div>
                  <p>${esc(ag.desc)}</p>
                  <div class="va-progress-row">
                    ${state.players.map(p => {
                      const prog = evaluateAgendaProgress(state, p.id, ag.id);
                      return `<span class="va-chip ${prog.met ? 'met' : ''}" style="border-color:${p.colorHex}">${CIV_MAP[p.civId].emblem} ${prog.current}/${prog.target}</span>`;
                    }).join('')}
                  </div>
                </div>
              `).join('')}
              <div class="vc-claimers">
                已達成：${state.players.filter(p => p.victoryTokens.includes(vcId)).map(p => `<span style="color:${p.colorLight}">${CIV_MAP[p.civId].emblem}${esc(p.name)}</span>`).join('、') || '尚無'}
              </div>
            </div>`;
          }).join('')}
        </div>
      </div>
    </div>
  `;
}

export function renderWonderMarketModal(state) {
  return `
    <div class="modal-backdrop" data-backdrop="close">
      <div class="modal-dialog modal-lg" >
        <button class="modal-close" data-action="close-modal">✕</button>
        <h2 class="modal-title">🏛️ 當前可建世界奇觀市場</h2>
        <div class="pedia-grid">
          ${['cultural', 'economic', 'scientific', 'military'].map(t => {
            const slot = state.wonderMarket[t];
            if (!slot) return `<div class="pedia-card"><b>${WONDER_TYPES[t].name}</b><p>此類型奇觀已全數建完。</p></div>`;
            const w = WONDER_MAP[slot.wonderId];
            return `<div class="pedia-card clickable pedia-art-card" style="border-left:4px solid ${WONDER_TYPES[t].color}" data-action="open-lightbox" data-card-id="${w.id}" data-nav-scope="wonder-market">
              <div class="pc-art-strip" style="background-image:url('${ASSET_PATHS.wonder(t)}')">
                <div class="pc-art-scrim">
                  <span>${WONDER_TYPES[t].icon} <b>${esc(w.name)}</b></span>
                  <span class="pc-tag">費用 ${w.cost - (slot.discountTokens || 0)}${slot.discountTokens ? ' (已折-1)' : ''} · ${WONDER_ERAS[w.era].name}</span>
                </div>
              </div>
              <div class="pc-sub">資源：${w.resources.map(r => RESOURCES[r].icon + RESOURCES[r].name).join(' / ')} · 剩餘牌庫 ${state.wonderDecks[t].length} 張</div>
              <p>${esc(w.desc)}</p>
            </div>`;
          }).join('')}
        </div>
      </div>
    </div>
  `;
}

export function renderCivDetailModal(state, playerId) {
  const p = state.players[playerId];
  const civ = CIV_MAP[p.civId];
  const cities = getPlayerCities(state, p.id);
  const mature = getPlayerMatureCities(state, p.id);
  const terr = getPlayerFriendlyHexes(state, p.id);
  const strengths = state.ruleset === 'terra-incognita' ? [1, 1, 2, 3, 4, 5] : [1, 2, 3, 4, 5];

  return `
    <div class="modal-backdrop" data-backdrop="close">
      <div class="modal-dialog modal-lg" >
        <button class="modal-close" data-action="close-modal">✕</button>
        <div class="civ-detail-hero">
          <div class="civ-detail-portrait-frame">
            <img class="leader-banner-img" src="${ASSET_PATHS.banner(civ.id)}" alt="${esc(civ.leader)}" style="object-position:${civ.bannerPos}" data-fallback-label="${esc(civ.name)}" data-fallback-accent="${civ.accent}" data-fallback-shape="banner"/>
          </div>
          <div class="civ-detail-hero-info">
            <h2 style="color:${p.colorLight}">${esc(civ.name)} · ${esc(civ.leader)}</h2>
            <div class="cdh-sub">${esc(civ.enName)} — ${esc(civ.enLeader)}（${esc(p.name)}）</div>
            <p class="cdh-ability"><b>${esc(civ.abilityName)}</b>：${esc(civ.abilityDesc)}</p>
          </div>
        </div>
        <div class="stats-strip">
          <div class="stat-pill"><span>勝利議程</span><b>${p.victoryTokens.length}/${state.requiredVictories}</b></div>
          <div class="stat-pill"><span>城市（成熟）</span><b>${cities.length} (${mature.length})</b></div>
          <div class="stat-pill"><span>領土格</span><b>${terr.length}</b></div>
          <div class="stat-pill"><span>科技轉盤</span><b>${p.techDial}/24</b></div>
          <div class="stat-pill"><span>世界奇觀</span><b>${p.wonders.length}</b></div>
        </div>
        <h3 class="sub-heading">焦點列狀態</h3>
        <div class="mini-focus-row">
          ${p.focusRow.map((sl, i) => {
            const c = FOCUS_CARD_MAP[sl.cardId];
            return `<div class="mfr-item" style="border-top:3px solid ${FOCUS_TYPES[sl.type].color}">
              <div class="mfr-slot">${strengths[i]}</div>
              <div>${FOCUS_TYPES[sl.type].icon} <b>${esc(c.name)}</b> (Lv ${ROMAN[c.level]})</div>
              <small>貿易 ${sl.tradeTokens}/3</small>
            </div>`;
          }).join('')}
        </div>
        <h3 class="sub-heading">已建世界奇觀</h3>
        <p>${p.wonders.length ? p.wonders.map(wid => `🏛️ <b>${WONDER_MAP[wid].name}</b>`).join('、') : '尚無'}</p>
        <h3 class="sub-heading">持有外交卡</h3>
        <p>${p.diplomacyHeld.length ? p.diplomacyHeld.map(d => d.kind === 'city-state' ? `🏛️ ${CITY_STATE_MAP[d.cityStateId]?.name}` : d.kind === 'ibrahim' ? '🌙 易卜拉欣' : `🤝 ${DIPLOMACY_MAP[d.cardId]?.name}`).join('、') : '尚無'}</p>
      </div>
    </div>
  `;
}

export function renderWonderBonusModal(state, pending) {
  const player = state.players[pending.playerId];
  const wonder = WONDER_MAP[pending.wonderId];
  if (!player || !wonder) return '';
  const info = getPlayerFocusSlot(player, pending.focusType);
  const card = info?.card;
  const fMeta = FOCUS_TYPES[pending.focusType];
  const wType = WONDER_TYPES[wonder.type];
  const avail = checkWonderBonusAvailability(state, player.id, pending);
  const effStrength = avail.eff?.strength ?? 1;
  const maxTerrainName = ['', '草原', '丘陵', '森林', '沙漠', '山脈'][effStrength] || '草原';

  const isVenetian = pending.wonderId === 'venetian_arsenal';
  const headline = isVenetian
    ? `你在第 5 槽位結算了【${card?.name || fMeta.name}】，可立即發動威尼斯軍械庫追加結算！`
    : `你結算了非經濟焦點卡，可立即發動馬拉卡納體育場免費結算經濟焦點卡！`;
  const detailText = isVenetian
    ? `將【${card?.name || fMeta.name}】再視為第 1 槽位結算一次（有效強度 ${effStrength}・最高可達${maxTerrainName}），不會再次重置焦點列。`
    : `以經濟焦點卡【${card?.name || '經濟'}】目前槽位（位置 #${(info?.index ?? 0) + 1}・有效強度 ${effStrength}・最高可達${maxTerrainName}）免費結算一次，且「不會重置」經濟焦點卡位置！`;

  return `
    <div class="modal-backdrop">
      <div class="modal-dialog modal-lg wonder-bonus-dialog">
        <div class="wb-kicker">✦ WORLD WONDER TRIGGERED · 世界奇觀發動 ✦</div>
        <h2 class="modal-title">${wType.icon} ${esc(wonder.name)} <small>(${esc(wonder.enName)})</small></h2>
        <p class="modal-intro">${esc(headline)}</p>

        <div class="wb-art-row">
          <div class="wb-card-box" style="border-color:${wType.color}">
            <div class="wb-art-strip" style="background-image:url('${ASSET_PATHS.wonder(wonder.type)}')">
              <div class="pc-art-scrim">
                <span>${wType.icon} <b>${esc(wonder.name)}</b></span>
                <span class="pc-tag">${WONDER_ERAS[wonder.era].name}</span>
              </div>
            </div>
            <p class="wb-card-desc">${esc(wonder.desc)}</p>
          </div>

          <div class="wb-card-box" style="border-color:${fMeta.color}">
            <div class="wb-art-strip" style="background-image:url('${ASSET_PATHS.focus(pending.focusType)}')">
              <div class="pc-art-scrim">
                <span>${fMeta.icon} <b>${esc(card?.name || fMeta.name)}</b></span>
                <span class="pc-tag">強度 ${effStrength} · Lv ${ROMAN[card?.level || 1]}</span>
              </div>
            </div>
            <p class="wb-card-desc">${esc(detailText)}</p>
          </div>
        </div>

        <div class="wb-status ${avail.available ? 'ok' : 'warn'}">
          <span>${avail.available ? '✓' : '⚠'} ${esc(avail.reason)}</span>
        </div>

        <div class="wb-actions">
          <button class="btn-gold btn-lg" data-action="activate-wonder-bonus" ${avail.available ? '' : 'disabled'}>
            ✦ 發動【${esc(wonder.name)}】追加結算
          </button>
          <button class="btn-ghost btn-lg" data-action="skip-wonder-bonus">
            略過此次奇觀效果
          </button>
        </div>
      </div>
    </div>
  `;
}

export function renderGameOverOverlay(state) {
  const w = state.winner;
  if (!w) return '';
  const civ = CIV_MAP[w.civId];
  const human = state.players.find(p => p.isHuman);
  const humanWon = human && human.id === w.playerId;

  return `
    <div class="modal-backdrop victory-backdrop">
      <div class="victory-dialog">
        <img class="vd-leader-portrait" src="${ASSET_PATHS.leader(civ.id)}" alt="${esc(civ.leader)}" style="object-position:${civ.portraitPos}" data-fallback-label="${esc(civ.name)}" data-fallback-accent="${civ.accent}"/>
        <div class="vd-kicker">${humanWon ? '★ IMPERIAL VICTORY ★' : 'END OF AN ERA'}</div>
        <h2>${humanWon ? '文明輝煌勝利！' : `${esc(w.name)} 贏得勝利`}</h2>
        <p class="vd-reason">第 ${w.round} 回合 · ${esc(w.reason)}</p>
        <div class="stats-strip">
          <div class="stat-pill"><span>完成議程</span><b>${w.victoryCount}</b></div>
          <div class="stat-pill"><span>世界奇觀</span><b>${w.wondersCount}</b></div>
          <div class="stat-pill"><span>帝國領土</span><b>${w.territoryCount}</b></div>
        </div>
        <div class="vd-actions">
          <button class="btn-gold btn-lg" data-action="open-setup">再戰一局</button>
          <button class="btn-ghost btn-lg" data-action="return-home">返回首頁</button>
        </div>
      </div>
    </div>
  `;
}
