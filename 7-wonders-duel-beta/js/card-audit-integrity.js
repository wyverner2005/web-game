/**
 * 7 Wonders Duel — Image Mapping Integrity Monitor & Full Card Codex (圖鑑)
 * Tracks runtime image load failures, verifies all 194+ card/wonder/leader/god/token/back mappings,
 * and powers the offline-ready Card Codex covering all cards including unrecruited/unacquired items.
 */
(function (global) {
  const loadErrors = new Map(); // src -> { src, alt, count, lastAt }
  let auditSnapshot = null;

  function installRuntimeImageMonitor() {
    if (typeof document === 'undefined') return;
    document.addEventListener('error', ev => {
      const target = ev.target;
      if (!target || target.tagName !== 'IMG') return;
      const src = target.getAttribute('src') || target.currentSrc || '(unknown)';
      const prev = loadErrors.get(src) || { src, alt: target.alt || '', count: 0, lastAt: '' };
      prev.count += 1;
      prev.lastAt = new Date().toISOString();
      loadErrors.set(src, prev);
    }, true);
  }

  function runMappingAudit(allCards, ArtPack, progressTokens = []) {
    const mapped = [];
    const missing = [];
    const checked = new Set();

    const checkEntry = (id, name, category) => {
      if (!id || checked.has(id)) return;
      checked.add(id);
      const url = ArtPack?.get ? ArtPack.get(id) : null;
      if (url) mapped.push({ id, name, category, url });
      else missing.push({ id, name, category });
    };

    (allCards || []).forEach(c => checkEntry(c.id, c.name || c.en || c.id, c.color || 'card'));
    (progressTokens || []).forEach(t => checkEntry(`progress_${t.id}`, `發展標記：${t.name}`, 'progress'));
    ['age1_back', 'age2_back', 'age3_back', 'guild_back', 'senator_back', 'grand_temple_back', 'conspiracy_back', 'gate'].forEach(id => {
      checkEntry(id, id, 'special');
    });

    auditSnapshot = {
      checkedAt: new Date().toISOString(),
      buildVersion: global.DUEL_VERSION?.BUILD_VERSION || 'unknown',
      totalChecked: checked.size,
      mappedCount: mapped.length,
      missingCount: missing.length,
      missing,
      runtimeErrors: Array.from(loadErrors.values())
    };
    return auditSnapshot;
  }

  function getAuditReport() {
    return {
      ...(auditSnapshot || { checkedAt: null, totalChecked: 0, mappedCount: 0, missingCount: 0, missing: [] }),
      runtimeErrors: Array.from(loadErrors.values())
    };
  }

  // ==================== CARD CODEX (圖鑑) ====================
  function buildCodexEntries(ctx) {
    const entries = [];
    const pushGroup = (list, category, badgeFn, artFn, expLabel) => {
      (list || []).forEach(item => {
        entries.push({
          id: item.id,
          name: item.name || item.id,
          en: item.en || '',
          category,
          expLabel,
          color: item.color || category,
          badge: badgeFn(item),
          artUrl: artFn(item),
          item
        });
      });
    };

    const getCardArt = c => ctx.cardArtUrl(c, c.color === 'leader' ? 'leader' : c.color === 'god' ? 'god' : c.color === 'wonder' ? 'wonder' : '');

    pushGroup(ctx.AGE_I_CARDS, 'age1', c => `時代 I · ${ctx.COLOR_LABEL[c.color]}`, getCardArt, '官方本體');
    pushGroup(ctx.AGE_II_CARDS, 'age2', c => `時代 II · ${ctx.COLOR_LABEL[c.color]}`, getCardArt, '官方本體');
    pushGroup(ctx.AGE_III_CARDS, 'age3', c => `時代 III · ${ctx.COLOR_LABEL[c.color]}`, getCardArt, '官方本體');
    pushGroup(ctx.GUILD_CARDS, 'guild', () => '公會 · 時代 III', getCardArt, '官方本體');
    pushGroup(ctx.BASE_WONDERS, 'wonder', () => '本體奇蹟', w => ctx.ArtPack.get(w.id, 'wonder'), '官方本體');
    pushGroup(ctx.PANTHEON_WONDERS, 'wonder', () => '萬神殿奇蹟', w => ctx.ArtPack.get(w.id, 'wonder'), '萬神殿擴充');
    pushGroup(ctx.AGORA_WONDERS, 'wonder', () => '市政廣場奇蹟', w => ctx.ArtPack.get(w.id, 'wonder'), '市政廣場擴充');
    pushGroup(ctx.LEADER_WONDERS, 'wonder', () => '領袖自製奇蹟', w => ctx.ArtPack.get(w.id, 'wonder'), '領袖自製擴充');
    pushGroup(ctx.DIVINITIES, 'pantheon', g => `神祇 · ${ctx.MYTH_META[g.myth]?.name || ''}`, g => ctx.ArtPack.get(g.id, 'blue'), '萬神殿擴充');
    pushGroup(ctx.GRAND_TEMPLES, 'pantheon', () => '大神廟 · 時代 III', getCardArt, '萬神殿擴充');
    pushGroup(ctx.SENATOR_ART, 'agora', () => '元老院議員', s => ctx.ArtPack.get(s.id, 'purple'), '市政廣場擴充');
    pushGroup(ctx.CONSPIRACIES, 'agora', () => '市政廣場陰謀卡', c => ctx.ArtPack.get(c.id, 'purple'), '市政廣場擴充');
    pushGroup([...ctx.PROGRESS_TOKENS, ...ctx.AGORA_PROGRESS_TOKENS], 'progress', t => ctx.AGORA_PROGRESS_TOKENS.some(a => a.id === t.id) ? '市政廣場發展標記' : '本體發展標記', t => ctx.ArtPack.get(`progress_${t.id}`), '官方規則');
    pushGroup(ctx.LEADERS, 'leader', l => `領袖 · ${l.cost} 金`, l => ctx.ArtPack.get(l.id, 'wonder'), '領袖自製擴充 (Fan PnP)');
    pushGroup(ctx.PANTHEON_LEADERS, 'leader', l => `萬神殿領袖 · ${l.cost === 'age' ? '時代數' : l.cost} 金`, l => ctx.ArtPack.get(l.id, 'wonder'), '領袖自製擴充 (Fan PnP)');
    pushGroup(ctx.AGORA_LEADERS, 'leader', l => `市政廣場領袖 · ${l.cost} 金`, l => ctx.ArtPack.get(l.id, 'wonder'), '領袖自製擴充 (Fan PnP)');

    return entries;
  }

  let codexCategory = 'all';
  let codexQuery = '';
  let cachedEntries = null;

  function openCodex(ctx) {
    const dialog = document.getElementById('codex-dialog');
    if (!dialog) return;
    if (!cachedEntries) cachedEntries = buildCodexEntries(ctx);
    renderCodex(ctx);
    if (!dialog.open) dialog.showModal();
  }

  function renderCodex(ctx) {
    const grid = document.getElementById('codex-grid');
    const countEl = document.getElementById('codex-count');
    if (!grid || !cachedEntries) return;
    const q = codexQuery.trim().toLowerCase();
    const filtered = cachedEntries.filter(e => {
      if (codexCategory !== 'all' && e.category !== codexCategory) return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.en.toLowerCase().includes(q) ||
        e.id.toLowerCase().includes(q) ||
        (e.item?.desc || '').toLowerCase().includes(q) ||
        e.expLabel.toLowerCase().includes(q)
      );
    });
    if (countEl) countEl.textContent = `${filtered.length} / ${cachedEntries.length}`;

    grid.innerHTML = filtered.map((e, idx) => `
      <button type="button" data-codex-idx="${idx}" class="codex-tile elevated rounded-xl overflow-hidden text-left flex flex-col hover:border-amber-400 transition">
        <div class="w-full aspect-[2/3] bg-stone-950/80 relative flex items-center justify-center overflow-hidden">
          ${e.artUrl ? `<img src="${e.artUrl}" alt="${ctx.escapeHtml(e.name)}" loading="lazy" class="w-full h-full object-contain" />` : `<span class="text-xs px-2 text-center">${ctx.escapeHtml(e.name)}</span>`}
          <span class="absolute top-1 left-1 text-[10px] px-1.5 py-0.5 rounded bg-black/75 text-amber-200 font-bold">${ctx.escapeHtml(e.badge)}</span>
        </div>
        <div class="p-2 flex-1 flex flex-col justify-between gap-1">
          <div>
            <div class="font-bold text-xs truncate">${ctx.escapeHtml(e.name)}</div>
            <div class="text-[11px] truncate" style="color:var(--text-muted)">${ctx.escapeHtml(e.en || e.id)}</div>
          </div>
          <div class="text-[10px] text-amber-300/90">${ctx.escapeHtml(e.expLabel)}</div>
        </div>
      </button>
    `).join('');

    grid.querySelectorAll('[data-codex-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.codexIdx);
        const galleryEntries = filtered.map(e => ({
          card: e.item,
          kind: e.category === 'leader' ? 'leader' : e.category === 'wonder' ? 'wonder' : e.category === 'pantheon' && e.item.myth && !e.item.grandTemple ? 'god' : '',
          status: e.expLabel,
          options: {
            badge: `${e.badge} · ${e.expLabel}`,
            artUrl: e.artUrl,
            costHtml: e.item.cost && typeof e.item.cost === 'object' ? ctx.formatCostHtml(e.item.cost, e.item.chainIn) : (typeof e.item.cost === 'number' ? `招募費 ${e.item.cost} 金` : e.item.cost === 'age' ? '招募費等於當前時代數' : '')
          }
        }));
        ctx.openCardGallery(`卡牌圖鑑 (${filtered.length} 張)`, galleryEntries, idx);
      });
    });
  }

  function initCodexUI(ctx) {
    const tabs = document.querySelectorAll('[data-codex-cat]');
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        codexCategory = tab.dataset.codexCat || 'all';
        tabs.forEach(t => t.classList.toggle('codex-tab-active', t === tab));
        renderCodex(ctx);
      });
    });
    const search = document.getElementById('codex-search');
    if (search) {
      search.addEventListener('input', () => {
        codexQuery = search.value || '';
        renderCodex(ctx);
      });
    }
  }

  installRuntimeImageMonitor();

  global.DuelArtAudit = {
    runMappingAudit,
    getAuditReport,
    openCodex,
    initCodexUI
  };
})(typeof window !== 'undefined' ? window : globalThis);
