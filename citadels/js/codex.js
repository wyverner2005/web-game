// Complete Card Codex Module (shared by index.html modal & standalone codex.html)
// Follows @game CardCatalog / CardViewer design:
// - All 18 characters (8 Classic + 10 Dark City) + all 42 district types (80 cards)
// - Mobile single-column directory & desktop card wall toggle
// - Category/color/edition filters, live search, sorting, lightbox zoom, swipe left/right
// - Zero leakage of live game hidden info

import { CHARACTERS, DISTRICTS, DISTRICT_COLORS } from './data.js';
import { renderCharacterSVG, renderDistrictSVG } from './art-svg.js';

export function buildCodexItems() {
  const charItems = CHARACTERS.map(c => ({
    kind: 'character',
    uid: `char_${c.id}`,
    id: c.id,
    name: c.name,
    en: c.en,
    rankOrCost: c.rank,
    color: c.color || 'neutral',
    colorLabel: c.color ? DISTRICT_COLORS[c.color].name : '中立角色',
    edition: c.edition,
    editionLabel: c.edition === 'classic' ? '2000 經典版' : '黑暗城市擴充',
    copies: 1,
    ability: c.ability,
    summary: c.summary,
    restrictions: c.restrictions,
    relatedRules: c.relatedRules,
    triggers: c.triggers,
    svg: renderCharacterSVG(c.id)
  }));

  const distItems = DISTRICTS.map(d => ({
    kind: 'district',
    uid: `dist_${d.id}`,
    id: d.id,
    name: d.name,
    en: d.en,
    rankOrCost: d.cost,
    vp: d.vp,
    color: d.color,
    colorLabel: `${DISTRICT_COLORS[d.color].icon} ${DISTRICT_COLORS[d.color].name}`,
    edition: d.edition,
    editionLabel: d.edition === 'classic' ? '2000 經典版' : '黑暗城市擴充',
    copies: d.copies,
    ability: d.ability,
    summary: d.ability,
    restrictions: d.restrictions,
    relatedRules: d.relatedRules,
    triggers: d.triggers,
    svg: renderDistrictSVG(d.id)
  }));

  return [...charItems, ...distItems];
}

export class CardCodexController {
  constructor(rootEl, { initialKind = 'all' } = {}) {
    this.root = rootEl;
    this.allItems = buildCodexItems();
    this.filtered = [...this.allItems];
    this.state = {
      kind: initialKind,      // 'all' | 'character' | 'district'
      edition: 'all',         // 'all' | 'classic' | 'dark_city'
      color: 'all',           // 'all' | 'yellow' | 'blue' | 'green' | 'red' | 'purple'
      sort: 'order',          // 'order' | 'cost_asc' | 'cost_desc' | 'name'
      viewMode: window.innerWidth <= 720 ? 'list' : 'wall',
      query: ''
    };
    this.lightboxIdx = -1;
    this.touchStartX = 0;
    this.renderShell();
    this.applyFilter();
  }

  renderShell() {
    this.root.innerHTML = `
      <div class="codex-toolbar">
        <div class="codex-search-row">
          <input type="search" class="input-field codex-search" placeholder="搜尋卡牌名稱、英文名或能力關鍵字…" aria-label="搜尋卡牌"/>
          <div class="codex-view-toggle" role="group" aria-label="檢視模式">
            <button type="button" class="btn-ghost btn-sm" data-view="list">圖文目錄</button>
            <button type="button" class="btn-ghost btn-sm" data-view="wall">卡圖牆</button>
          </div>
        </div>
        <div class="codex-filter-row">
          <div class="filter-group" data-filter="kind">
            <button type="button" class="chip is-active" data-val="all">全部 (60 條目)</button>
            <button type="button" class="chip" data-val="character">角色 (18)</button>
            <button type="button" class="chip" data-val="district">建築 (42 種 / 80 張)</button>
          </div>
          <div class="filter-group" data-filter="edition">
            <button type="button" class="chip is-active" data-val="all">全版本</button>
            <button type="button" class="chip" data-val="classic">2000 經典版</button>
            <button type="button" class="chip" data-val="dark_city">黑暗城市</button>
          </div>
          <div class="filter-group" data-filter="color">
            <button type="button" class="chip is-active" data-val="all">全分類</button>
            <button type="button" class="chip color-yellow" data-val="yellow">👑 貴族</button>
            <button type="button" class="chip color-blue" data-val="blue">⛪ 宗教</button>
            <button type="button" class="chip color-green" data-val="green">⚖️ 商業</button>
            <button type="button" class="chip color-red" data-val="red">⚔️ 軍事</button>
            <button type="button" class="chip color-purple" data-val="purple">✦ 特殊</button>
          </div>
          <select class="input-field codex-sort" aria-label="排序方式">
            <option value="order">預設官方順序</option>
            <option value="cost_asc">順位／費用：低 → 高</option>
            <option value="cost_desc">順位／費用：高 → 低</option>
            <option value="name">名稱筆畫排序</option>
          </select>
        </div>
        <div class="codex-count-bar"><span class="codex-count"></span></div>
      </div>
      <div class="codex-grid"></div>
      <div class="codex-lightbox hidden" role="dialog" aria-modal="true" aria-label="卡牌詳細大圖">
        <div class="codex-lightbox-backdrop"></div>
        <div class="codex-lightbox-card panel">
          <button type="button" class="btn-ghost btn-sm lb-close" aria-label="關閉">✕ 關閉</button>
          <div class="lb-body"></div>
          <div class="lb-nav">
            <button type="button" class="btn-ghost btn-sm lb-prev">◀ 上一張</button>
            <span class="lb-pager"></span>
            <button type="button" class="btn-ghost btn-sm lb-next">下一張 ▶</button>
          </div>
        </div>
      </div>
    `;

    this.searchEl = this.root.querySelector('.codex-search');
    this.sortEl = this.root.querySelector('.codex-sort');
    this.gridEl = this.root.querySelector('.codex-grid');
    this.countEl = this.root.querySelector('.codex-count');
    this.lbEl = this.root.querySelector('.codex-lightbox');
    this.lbBody = this.root.querySelector('.lb-body');
    this.lbPager = this.root.querySelector('.lb-pager');

    this.searchEl.addEventListener('input', () => {
      this.state.query = this.searchEl.value.trim().toLowerCase();
      this.applyFilter();
    });
    this.sortEl.addEventListener('change', () => {
      this.state.sort = this.sortEl.value;
      this.applyFilter();
    });
    this.root.querySelectorAll('.codex-view-toggle button').forEach(btn => {
      btn.addEventListener('click', () => {
        this.state.viewMode = btn.dataset.view;
        this.syncControls();
        this.renderGrid();
      });
    });
    this.root.querySelectorAll('.filter-group').forEach(grp => {
      const key = grp.dataset.filter;
      grp.addEventListener('click', e => {
        const btn = e.target.closest('button[data-val]');
        if (!btn) return;
        this.state[key] = btn.dataset.val;
        this.syncControls();
        this.applyFilter();
      });
    });

    this.root.querySelector('.lb-close').addEventListener('click', () => this.closeLightbox());
    this.root.querySelector('.codex-lightbox-backdrop').addEventListener('click', () => this.closeLightbox());
    this.root.querySelector('.lb-prev').addEventListener('click', () => this.stepLightbox(-1));
    this.root.querySelector('.lb-next').addEventListener('click', () => this.stepLightbox(1));

    // Touch swipe inside lightbox
    const lbCard = this.root.querySelector('.codex-lightbox-card');
    lbCard.addEventListener('touchstart', e => { this.touchStartX = e.changedTouches[0].clientX; }, { passive: true });
    lbCard.addEventListener('touchend', e => {
      const dx = e.changedTouches[0].clientX - this.touchStartX;
      if (Math.abs(dx) > 42) this.stepLightbox(dx > 0 ? -1 : 1);
    }, { passive: true });

    this.syncControls();
  }

  syncControls() {
    this.root.querySelectorAll('.codex-view-toggle button').forEach(b => {
      b.classList.toggle('is-active', b.dataset.view === this.state.viewMode);
    });
    this.root.querySelectorAll('.filter-group').forEach(grp => {
      const key = grp.dataset.filter;
      grp.querySelectorAll('button[data-val]').forEach(b => {
        b.classList.toggle('is-active', b.dataset.val === this.state[key]);
      });
    });
  }

  applyFilter() {
    const { kind, edition, color, query, sort } = this.state;
    let list = this.allItems.filter(it => {
      if (kind !== 'all' && it.kind !== kind) return false;
      if (edition !== 'all' && it.edition !== edition) return false;
      if (color !== 'all' && it.color !== color) return false;
      if (query) {
        const hay = `${it.name} ${it.en} ${it.ability} ${it.restrictions} ${it.relatedRules}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    if (sort === 'cost_asc') list.sort((a, b) => a.rankOrCost - b.rankOrCost);
    else if (sort === 'cost_desc') list.sort((a, b) => b.rankOrCost - a.rankOrCost);
    else if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));

    this.filtered = list;
    const totalPhysical = list.reduce((acc, it) => acc + it.copies, 0);
    this.countEl.textContent = `顯示 ${list.length} 個條目（合計 ${totalPhysical} 張實體卡）`;
    this.renderGrid();
  }

  renderGrid() {
    this.gridEl.className = `codex-grid codex-mode-${this.state.viewMode}`;
    if (this.filtered.length === 0) {
      this.gridEl.innerHTML = `<div class="empty-note">找不到符合條件的卡牌，請嘗試清空篩選或更改關鍵字。</div>`;
      return;
    }
    this.gridEl.innerHTML = this.filtered.map((it, idx) => `
      <article class="codex-item color-border-${it.color}" data-idx="${idx}" tabindex="0" role="button" aria-label="${it.name}">
        <div class="codex-art">${it.svg}</div>
        <div class="codex-info">
          <div class="codex-head">
            <strong>${it.kind === 'character' ? `${it.rankOrCost}. ` : ''}${it.name}</strong>
            <span class="codex-en">${it.en}</span>
          </div>
          <div class="codex-tags">
            <span class="tag">${it.kind === 'character' ? `順位 ${it.rankOrCost}` : `費用 ${it.rankOrCost}${it.vp && it.vp !== it.rankOrCost ? ` / ${it.vp}分` : ''}`}</span>
            <span class="tag tag-${it.color}">${it.colorLabel}</span>
            <span class="tag">${it.editionLabel}</span>
            <span class="tag">×${it.copies}</span>
          </div>
          <p class="codex-desc">${it.summary}</p>
        </div>
      </article>
    `).join('');

    this.gridEl.querySelectorAll('.codex-item').forEach(el => {
      const open = () => this.openLightbox(Number(el.dataset.idx));
      el.addEventListener('click', open);
      el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    });
  }

  openLightbox(idx) {
    if (idx < 0 || idx >= this.filtered.length) return;
    this.lightboxIdx = idx;
    const it = this.filtered[idx];
    this.lbBody.innerHTML = `
      <div class="lb-art-wrap">${it.svg}</div>
      <div class="lb-details">
        <h3>${it.kind === 'character' ? `${it.rankOrCost}. ` : ''}${it.name} <small>${it.en}</small></h3>
        <div class="codex-tags">
          <span class="tag">${it.kind === 'character' ? `角色順位 ${it.rankOrCost}` : `建造費用 ${it.rankOrCost} 金${it.vp && it.vp !== it.rankOrCost ? `（終局 ${it.vp} 分）` : ''}`}</span>
          <span class="tag tag-${it.color}">${it.colorLabel}</span>
          <span class="tag">${it.editionLabel}</span>
          <span class="tag">張數：${it.copies} 張</span>
        </div>
        <dl class="lb-dl">
          <dt>完整繁體中文能力</dt><dd>${it.ability}</dd>
          <dt>觸發條件與時機</dt><dd>${it.triggers}</dd>
          <dt>使用限制</dt><dd>${it.restrictions}</dd>
          <dt>關聯規則與互動</dt><dd>${it.relatedRules}</dd>
        </dl>
      </div>
    `;
    this.lbPager.textContent = `${idx + 1} / ${this.filtered.length}（可左右滑動切換）`;
    this.lbEl.classList.remove('hidden');
  }

  stepLightbox(delta) {
    if (this.filtered.length === 0) return;
    const next = (this.lightboxIdx + delta + this.filtered.length) % this.filtered.length;
    this.openLightbox(next);
  }

  closeLightbox() {
    this.lbEl.classList.add('hidden');
    this.lightboxIdx = -1;
  }
}
