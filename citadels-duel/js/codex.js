// Card Codex (卡牌圖鑑) — Consistent with Age of Galaxy & GWENT Codex Standards
// Supports: List / Gallery views, Category Filters, Search, Sort, Lightbox Zoom, Touch Swipe.
// Never reveals opponent's hidden cards during an active match!

import {
  CHARACTERS,
  STARTING_DISTRICTS,
  BASIC_DISTRICTS,
  UNIQUE_DISTRICTS,
  GAME_COMPONENTS,
  DISTRICT_TYPES
} from './data.js';
import {
  getCharacterArtSVG,
  getDistrictArtSVG,
  getGuardSVG,
  getCouncilSeatSVG,
  getCoinSVG,
  getCardBackSVG
} from './art-svg.js';

export function buildCodexEntries() {
  const entries = [];
  for (const c of CHARACTERS) {
    entries.push({
      id: `char_${c.id}`,
      category: 'character',
      categoryLabel: '角色卡',
      order: c.id,
      cost: c.id,
      zh: `${c.id}. ${c.zh}`,
      en: c.en,
      badge: `#${c.id} · ${c.ruleTag}`,
      accent: c.accent,
      summary: c.summary,
      detail: c.ability,
      tips: c.tips,
      artHtml: getCharacterArtSVG(c.id)
    });
  }
  STARTING_DISTRICTS.forEach((d, idx) => {
    const t = DISTRICT_TYPES[d.type];
    entries.push({
      id: d.id,
      category: 'starting',
      categoryLabel: '起始街區',
      order: 100 + idx,
      cost: d.cost,
      zh: d.zh,
      en: d.en,
      badge: `起始 · ${t.zh} · ${d.cost} 金`,
      accent: t.colorHex,
      summary: d.desc,
      detail: `${d.desc} ${t.synergyText}。`,
      tips: '起始街區開局隨機抽出 2 張，雙方各控制 1 張作為 4×4 城市起點。',
      artHtml: getDistrictArtSVG(d.id)
    });
  });
  BASIC_DISTRICTS.forEach((d, idx) => {
    const t = DISTRICT_TYPES[d.type];
    entries.push({
      id: d.id,
      category: 'basic',
      categoryLabel: '一般街區',
      order: 200 + idx,
      cost: d.cost,
      zh: d.zh,
      en: d.en,
      badge: `${t.zh} · ${d.cost} 金`,
      accent: t.colorHex,
      summary: d.desc,
      detail: `${d.desc} ${t.synergyText}。`,
      tips: '建造於同色街區正交相鄰格時，每個同色鄰格可從公庫放 1 枚金幣於此街區上（圖書館改為 2 枚）。',
      artHtml: getDistrictArtSVG(d.id)
    });
  });
  UNIQUE_DISTRICTS.forEach((d, idx) => {
    const t = DISTRICT_TYPES.unique;
    entries.push({
      id: d.id,
      category: 'unique',
      categoryLabel: '特殊街區',
      order: 300 + idx,
      cost: d.cost,
      zh: d.zh,
      en: d.en,
      badge: `特殊 · ${d.cost} 金 · ${d.timing === 'passive' ? '常駐' : '建造觸發'}`,
      accent: t.colorHex,
      summary: d.shortDesc,
      detail: d.desc,
      tips: '開局從 10 張紫袋中秘密 3 選 2 置於己方立架，對手在建造前無法得知內容。',
      artHtml: getDistrictArtSVG(d.id)
    });
  });
  const compArts = {
    comp_council: getCouncilSeatSVG(0, 72) + getCouncilSeatSVG(1, 72),
    comp_guard: getGuardSVG(84),
    comp_gold: getCoinSVG(68),
    comp_stands: getCardBackSVG('unique'),
    comp_grid: getCardBackSVG('character')
  };
  GAME_COMPONENTS.forEach((g, idx) => {
    entries.push({
      id: g.id,
      category: 'component',
      categoryLabel: '板塊與標記',
      order: 400 + idx,
      cost: 0,
      zh: g.zh,
      en: g.en,
      badge: '官方配件與核心機制',
      accent: '#d4a338',
      summary: g.desc,
      detail: g.desc,
      tips: '《富饒之城：對決》為獨立雙人作品，所有標記與板塊皆專為雙人博弈設計。',
      artHtml: `<div class="codex-comp-art">${compArts[g.id] || ''}</div>`
    });
  });
  return entries;
}

export class CardCodexController {
  constructor(modalEl) {
    this.modalEl = modalEl;
    this.allEntries = buildCodexEntries();
    this.filtered = this.allEntries.slice();
    this.viewMode = 'gallery'; // 'list' | 'gallery'
    this.category = 'all';
    this.search = '';
    this.sortBy = 'order'; // 'order' | 'cost_asc' | 'cost_desc' | 'name'
    this.zoomIndex = -1;
    this._touchStartX = 0;
    this._bound = false;
  }

  open(initialCategory = 'all') {
    if (initialCategory) this.category = initialCategory;
    this.zoomIndex = -1;
    this.modalEl.classList.remove('hidden');
    this.modalEl.setAttribute('aria-hidden', 'false');
    this.render();
    if (!this._bound) {
      this._bindEvents();
      this._bound = true;
    }
  }

  close() {
    this.zoomIndex = -1;
    this.modalEl.classList.add('hidden');
    this.modalEl.setAttribute('aria-hidden', 'true');
  }

  _applyFilters() {
    const q = this.search.trim().toLowerCase();
    this.filtered = this.allEntries.filter(e => {
      if (this.category !== 'all' && e.category !== this.category) return false;
      if (!q) return true;
      return (
        e.zh.toLowerCase().includes(q) ||
        e.en.toLowerCase().includes(q) ||
        e.summary.toLowerCase().includes(q) ||
        e.detail.toLowerCase().includes(q) ||
        e.badge.toLowerCase().includes(q)
      );
    });
    this.filtered.sort((a, b) => {
      if (this.sortBy === 'cost_asc') return a.cost - b.cost || a.order - b.order;
      if (this.sortBy === 'cost_desc') return b.cost - a.cost || a.order - b.order;
      if (this.sortBy === 'name') return a.zh.localeCompare(b.zh, 'zh-Hant');
      return a.order - b.order;
    });
  }

  render() {
    this._applyFilters();
    const cats = [
      { id: 'all', label: `全部 (${this.allEntries.length})` },
      { id: 'character', label: '角色 (9)' },
      { id: 'starting', label: '起始街區 (4)' },
      { id: 'basic', label: '一般街區 (16)' },
      { id: 'unique', label: '特殊街區 (10)' },
      { id: 'component', label: '板塊標記 (5)' }
    ];

    const listHtml = this.filtered.length === 0
      ? `<div class="codex-empty">找不到符合「${this._esc(this.search)}」的卡牌或標記。</div>`
      : this.viewMode === 'gallery'
        ? `<div class="codex-gallery">${this.filtered.map((e, idx) => `
            <button type="button" class="codex-tile" data-codex-idx="${idx}" style="--c-accent:${e.accent}">
              <div class="codex-tile-art">${e.artHtml}</div>
              <div class="codex-tile-meta">
                <span class="codex-badge">${this._esc(e.badge)}</span>
                <strong class="codex-title">${this._esc(e.zh)}</strong>
                <span class="codex-en">${this._esc(e.en)}</span>
                <p class="codex-desc">${this._esc(e.summary)}</p>
              </div>
            </button>`).join('')}</div>`
        : `<div class="codex-list">${this.filtered.map((e, idx) => `
            <button type="button" class="codex-row" data-codex-idx="${idx}" style="--c-accent:${e.accent}">
              <div class="codex-row-art">${e.artHtml}</div>
              <div class="codex-row-body">
                <div class="codex-row-top">
                  <strong>${this._esc(e.zh)}</strong>
                  <span class="codex-en">${this._esc(e.en)}</span>
                  <span class="codex-badge">${this._esc(e.badge)}</span>
                </div>
                <p class="codex-row-detail">${this._esc(e.detail)}</p>
              </div>
            </button>`).join('')}</div>`;

    const zoomEntry = this.zoomIndex >= 0 && this.zoomIndex < this.filtered.length ? this.filtered[this.zoomIndex] : null;
    const zoomHtml = zoomEntry ? `
      <div class="codex-lightbox" id="codex-lightbox" role="dialog" aria-label="卡牌放大檢視">
        <div class="codex-lightbox-card" style="--c-accent:${zoomEntry.accent}">
          <div class="codex-lb-head">
            <span>${this.zoomIndex + 1} / ${this.filtered.length} · ${this._esc(zoomEntry.categoryLabel)}</span>
            <button type="button" class="btn-ghost btn-sm" data-codex-action="close-zoom">✕ 關閉放大</button>
          </div>
          <div class="codex-lb-body" id="codex-swipe-area">
            <button type="button" class="codex-nav-btn" data-codex-action="prev" aria-label="上一張">‹</button>
            <div class="codex-lb-content">
              <div class="codex-lb-art">${zoomEntry.artHtml}</div>
              <div class="codex-lb-info">
                <span class="codex-badge">${this._esc(zoomEntry.badge)}</span>
                <h3>${this._esc(zoomEntry.zh)} <small>${this._esc(zoomEntry.en)}</small></h3>
                <p class="codex-lb-detail">${this._esc(zoomEntry.detail)}</p>
                <div class="codex-lb-tip">💡 戰術提示：${this._esc(zoomEntry.tips)}</div>
                <div class="codex-lb-hint">支援左右箭頭鍵或觸控左右滑動切換</div>
              </div>
            </div>
            <button type="button" class="codex-nav-btn" data-codex-action="next" aria-label="下一張">›</button>
          </div>
        </div>
      </div>` : '';

    this.modalEl.innerHTML = `
      <div class="modal-backdrop" data-codex-action="close"></div>
      <div class="codex-shell" role="dialog" aria-modal="true" aria-label="富饒之城：對決 卡牌圖鑑">
        <header class="codex-header">
          <div>
            <h2>📖 Card Codex 卡牌圖鑑</h2>
            <p class="codex-sub">僅顯示公開規則與圖鑑資料，絕不揭露對手暗牌與隱藏立架</p>
          </div>
          <div class="codex-head-actions">
            <button type="button" class="btn-ghost btn-sm ${this.viewMode === 'gallery' ? 'is-active' : ''}" data-codex-view="gallery">卡圖牆</button>
            <button type="button" class="btn-ghost btn-sm ${this.viewMode === 'list' ? 'is-active' : ''}" data-codex-view="list">單欄目錄</button>
            <button type="button" class="btn-gold btn-sm" data-codex-action="close">✕ 關閉</button>
          </div>
        </header>
        <div class="codex-controls">
          <div class="codex-tabs">
            ${cats.map(c => `<button type="button" class="codex-tab ${this.category === c.id ? 'is-active' : ''}" data-codex-cat="${c.id}">${c.label}</button>`).join('')}
          </div>
          <div class="codex-search-row">
            <input type="search" id="codex-search-input" class="input-field" placeholder="搜尋角色、街區、能力關鍵字…" value="${this._esc(this.search)}" />
            <select id="codex-sort-select" class="input-field">
              <option value="order" ${this.sortBy === 'order' ? 'selected' : ''}>官方編號排序</option>
              <option value="cost_asc" ${this.sortBy === 'cost_asc' ? 'selected' : ''}>費用由低到高</option>
              <option value="cost_desc" ${this.sortBy === 'cost_desc' ? 'selected' : ''}>費用由高到低</option>
              <option value="name" ${this.sortBy === 'name' ? 'selected' : ''}>中文名稱排序</option>
            </select>
          </div>
        </div>
        <div class="codex-body">${listHtml}</div>
        ${zoomHtml}
      </div>
    `;
  }

  _bindEvents() {
    this.modalEl.addEventListener('click', e => {
      const target = e.target.closest('[data-codex-action], [data-codex-cat], [data-codex-view], [data-codex-idx]');
      if (!target) return;
      if (target.dataset.codexAction === 'close') return this.close();
      if (target.dataset.codexAction === 'close-zoom') { this.zoomIndex = -1; return this.render(); }
      if (target.dataset.codexAction === 'prev') {
        this.zoomIndex = (this.zoomIndex - 1 + this.filtered.length) % this.filtered.length;
        return this.render();
      }
      if (target.dataset.codexAction === 'next') {
        this.zoomIndex = (this.zoomIndex + 1) % this.filtered.length;
        return this.render();
      }
      if (target.dataset.codexCat) {
        this.category = target.dataset.codexCat;
        this.zoomIndex = -1;
        return this.render();
      }
      if (target.dataset.codexView) {
        this.viewMode = target.dataset.codexView;
        return this.render();
      }
      if (target.dataset.codexIdx !== undefined) {
        this.zoomIndex = Number(target.dataset.codexIdx);
        return this.render();
      }
    });

    this.modalEl.addEventListener('input', e => {
      if (e.target.id === 'codex-search-input') {
        this.search = e.target.value;
        this.zoomIndex = -1;
        const pos = e.target.selectionStart;
        this.render();
        const inp = this.modalEl.querySelector('#codex-search-input');
        if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); }
      }
    });

    this.modalEl.addEventListener('change', e => {
      if (e.target.id === 'codex-sort-select') {
        this.sortBy = e.target.value;
        this.zoomIndex = -1;
        this.render();
      }
    });

    this.modalEl.addEventListener('touchstart', e => {
      if (this.zoomIndex < 0) return;
      this._touchStartX = e.changedTouches[0]?.clientX || 0;
    }, { passive: true });

    this.modalEl.addEventListener('touchend', e => {
      if (this.zoomIndex < 0) return;
      const dx = (e.changedTouches[0]?.clientX || 0) - this._touchStartX;
      if (Math.abs(dx) > 48) {
        this.zoomIndex = dx < 0
          ? (this.zoomIndex + 1) % this.filtered.length
          : (this.zoomIndex - 1 + this.filtered.length) % this.filtered.length;
        this.render();
      }
    }, { passive: true });

    window.addEventListener('keydown', e => {
      if (this.modalEl.classList.contains('hidden')) return;
      if (e.key === 'Escape') {
        if (this.zoomIndex >= 0) { this.zoomIndex = -1; this.render(); }
        else this.close();
      } else if (this.zoomIndex >= 0 && e.key === 'ArrowLeft') {
        this.zoomIndex = (this.zoomIndex - 1 + this.filtered.length) % this.filtered.length;
        this.render();
      } else if (this.zoomIndex >= 0 && e.key === 'ArrowRight') {
        this.zoomIndex = (this.zoomIndex + 1) % this.filtered.length;
        this.render();
      }
    });
  }

  _esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
}
