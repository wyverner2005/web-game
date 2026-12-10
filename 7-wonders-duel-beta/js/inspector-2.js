/**
 * 7 Wonders Duel — Card Inspector 2.0, Unified Cost Breakdown UI & Rules Debug Mode
 * Desktop: Right-column live inspector with click-lock + lightweight hover preview + full legal actions.
 * Mobile: Swipeable Bottom Sheet (GWENT-style) switching across available/visible cards without entering lightbox first.
 * Strictly enforces fog-of-war: face-down / covered cards never leak hidden info or bypass rules.
 */
(function (global) {
  function formatCardExplanationText(raw) {
    if (!raw) return '一般建築卡';
    if (typeof raw === 'string') return raw;
    if (Array.isArray(raw)) {
      const texts = raw.map(item => {
        if (!item) return '';
        if (typeof item === 'string') return item;
        if (Array.isArray(item.lines)) return item.lines.filter(Boolean).join(' ');
        if (item.summary) return item.summary;
        if (item.desc) return item.desc;
        return '';
      }).filter(Boolean);
      return texts.join(' ｜ ') || '一般建築卡';
    }
    if (typeof raw === 'object') {
      const parts = [];
      if (raw.summary) parts.push(raw.summary);
      if (raw.effect) parts.push(raw.effect);
      if (raw.detail) parts.push(raw.detail);
      if (Array.isArray(raw.details)) parts.push(raw.details.join('；'));
      if (Array.isArray(raw.lines)) parts.push(raw.lines.join('；'));
      return parts.filter(Boolean).join(' · ') || '一般建築卡';
    }
    return String(raw);
  }

  let lockedTarget = null;   // { type: 'slot'|'card'|'wonder'|'god'|'leader', slotUid?, item?, kind?, pIdx? }
  let hoverTarget = null;
  let sheetSwipeList = [];   // array of slotUids for horizontal swipe in Bottom Sheet
  let sheetSwipeIndex = -1;
  let lastDebugTrace = null;
  let ctxRef = null;

  function setContext(ctx) {
    ctxRef = ctx;
  }

  function formatSignedCoins(n) {
    const v = Number(n) || 0;
    if (v > 0) return `+${v} 金`;
    if (v < 0) return `${v} 金`;
    return '0 金';
  }

  /**
   * Unified Cost Breakdown renderer used by Desktop Inspector, Mobile Bottom Sheet, and Wonder Build Menu.
   */
  function renderCostBreakdownHtml(costInfo, item, isWonder = false) {
    if (!costInfo || !ctxRef) return '';
    const { RES_META, COIN_ICON, escapeHtml } = ctxRef;
    const bd = costInfo.breakdown || {};
    const rows = [];

    // 1. Original printed cost
    const origCost = bd.originalCost || item?.cost || {};
    const origParts = [];
    if (bd.senatorBaseCoins !== undefined) {
      origParts.push(`${COIN_ICON}<b>${bd.senatorBaseCoins}</b>（已有 ${bd.senatorBaseCoins} 位元老）`);
    } else if (origCost.coins) {
      origParts.push(`${COIN_ICON}<b>${origCost.coins}</b>`);
    }
    ['wood', 'clay', 'stone', 'glass', 'papyrus'].forEach(r => {
      if (origCost[r]) origParts.push(`${RES_META[r].icon}<b>${origCost[r]}</b>`);
    });
    rows.push(['原始成本', origParts.length ? origParts.join(' ') : '<span class="text-emerald-300 font-bold">免費</span>']);

    if (costInfo.freeByChain) {
      rows.push(['連鎖／神話減免', '<span class="text-sky-300 font-bold">🔗 符合連鎖或神話標記，完全免費</span>']);
    } else {
      // 2. Own brown/grey production used
      const ownParts = Object.entries(bd.ownUsed || {})
        .filter(([, v]) => v > 0)
        .map(([r, v]) => `${RES_META[r].icon}×${v}`);
      if (ownParts.length) rows.push(['自有資源抵扣', `<span class="text-emerald-300">${ownParts.join(' ')}</span>`]);

      // 3. Wild producer allocation
      if (costInfo.wildUsed?.length) {
        rows.push(['萬用資源分配', `<span class="text-amber-300">${costInfo.wildUsed.map(r => RES_META[r].icon).join(' ')}</span>`]);
      }

      // 4. Missing resources & unit purchase prices
      if (bd.missingDetails?.length) {
        const missText = bd.missingDetails.map(m => {
          const icon = RES_META[m.res]?.icon || m.res;
          if (m.rebated) return `<span class="line-through opacity-75">${icon}(${m.unitPrice}金)</span><span class="text-emerald-300 font-bold">免費</span>`;
          if (m.bilkisDiscount > 0) return `${icon}<span class="line-through opacity-70">${m.unitPrice}</span>→<b class="text-amber-300">${m.finalPrice}金</b>`;
          return `${icon}<b>${m.finalPrice}金</b>`;
        }).join(' · ');
        rows.push(['缺料與購價', missText]);
      }

      // 5. Tech & Decree discounts
      const techDecree = (costInfo.appliedDiscounts || []).filter(t => !t.includes('👑'));
      if (techDecree.length) {
        rows.push(['科技／政令減免', `<span class="text-amber-200">${techDecree.map(escapeHtml).join('、')}</span>`]);
      }

      // 6. Leader discounts
      const leaderDisc = (costInfo.appliedDiscounts || []).filter(t => t.includes('👑'));
      if (leaderDisc.length) {
        rows.push(['領袖折扣', `<span class="text-amber-200">${leaderDisc.map(escapeHtml).join('、')}</span>`]);
      }
    }

    // 7. Actual payment
    const payClass = costInfo.canAfford ? 'text-emerald-400' : 'text-rose-400';
    rows.push(['實際支付', `<strong class="${payClass}">${costInfo.total === 0 ? '0 金（免費）' : `-${costInfo.total} 金`}</strong>${costInfo.canAfford ? '' : ' <span class="text-rose-400 font-bold">(金幣不足)</span>'}`]);

    // 8. Coins gained after building
    const gain = bd.buildGain || 0;
    const gainNote = bd.buildGainNotes?.length ? ` <span class="opacity-80">(${bd.buildGainNotes.map(escapeHtml).join('、')})</span>` : '';
    rows.push(['建後獲得金幣', gain > 0 ? `<strong class="text-amber-300">+${gain} 金</strong>${gainNote}` : '<span style="color:var(--text-muted)">0 金</span>']);

    // 9. Net treasury delta
    const net = bd.netTreasuryDelta ?? (gain - costInfo.total);
    const netClass = net > 0 ? 'text-emerald-400' : net < 0 ? 'text-rose-300' : 'text-amber-200';
    rows.push(['國庫淨變動', `<strong class="${netClass}">${formatSignedCoins(net)}</strong>`]);

    return `
      <div class="cost-breakdown-table elevated rounded-lg p-2 text-[11px] flex flex-col gap-1">
        ${rows.map(([k, v]) => `
          <div class="flex items-start justify-between gap-2 border-b border-amber-500/10 pb-0.5 last:border-0 last:pb-0">
            <span class="shrink-0" style="color:var(--text-muted)">${k}</span>
            <span class="text-right leading-snug">${v}</span>
          </div>
        `).join('')}
      </div>
    `;
  }

  function renderDebugBlockHtml(pIdx, item, isWonder, costInfo) {
    if (!global.DuelDevicePrefs?.get?.().rulesDebugMode || !ctxRef) return '';
    const st = ctxRef.getState();
    const p = st?.players?.[pIdx];
    const beforeCoins = (p?.coins || 0) + (p?.astarteCoins || 0);
    const afterCoins = beforeCoins - (costInfo?.total || 0) + (costInfo?.breakdown?.buildGain || 0);
    const v = global.DUEL_VERSION || {};
    const activeMods = costInfo?.breakdown?.activeModifiers || [];

    const payload = {
      cardId: item?.id || null,
      isWonder: Boolean(isWonder),
      originalCost: item?.cost || {},
      activeModifiers: activeMods,
      costResult: {
        total: costInfo?.total,
        coinCost: costInfo?.coinCost,
        tradeCost: costInfo?.tradeCost,
        freeByChain: costInfo?.freeByChain,
        wildUsed: costInfo?.wildUsed,
        appliedDiscounts: costInfo?.appliedDiscounts,
        buildGain: costInfo?.breakdown?.buildGain || 0,
        netTreasuryDelta: costInfo?.breakdown?.netTreasuryDelta || 0
      },
      treasuryBefore: { coins: p?.coins || 0, astarteCoins: p?.astarteCoins || 0, spendable: beforeCoins },
      treasuryProjectedAfter: afterCoins,
      versions: {
        build: v.BUILD_VERSION,
        rules: v.RULES_VERSION,
        cardData: v.CARD_DATA_VERSION,
        saveSchema: v.SAVE_SCHEMA_VERSION
      }
    };
    lastDebugTrace = payload;

    return `
      <details class="gt-debug-box rounded-lg p-2 mt-2 text-[11px]" open>
        <summary class="cursor-pointer font-bold text-sky-300">🛠️ Rules Debug Mode（${ctxRef.escapeHtml(item?.id || 'unknown')}）</summary>
        <div class="mt-1.5 space-y-1 font-mono text-[10px] leading-relaxed break-all">
          <div><b>ID:</b> ${ctxRef.escapeHtml(item?.id || '-')} ｜ <b>版本:</b> ${ctxRef.escapeHtml(v.BUILD_VERSION || '-')} / ${ctxRef.escapeHtml(v.RULES_VERSION || '-')}</div>
          <div><b>原始成本:</b> ${ctxRef.escapeHtml(JSON.stringify(item?.cost || {}))}</div>
          <div><b>生效修正:</b> ${ctxRef.escapeHtml(activeMods.length ? activeMods.join(', ') : '無')}</div>
          <div><b>國庫 (前→預估後):</b> ${beforeCoins} 金 (本金 ${p?.coins || 0} + 阿斯塔蒂 ${p?.astarteCoins || 0}) → ${afterCoins} 金</div>
          <button type="button" data-export-bug-report class="mt-1 elevated rounded px-2 py-1 text-[10px] font-bold text-sky-200 hover:border-sky-400">📋 匯出匿名化 Bug Report</button>
        </div>
      </details>
    `;
  }

  function buildAnonymizedBugReport() {
    const st = ctxRef?.getState?.();
    const v = global.DUEL_VERSION || {};
    const imgReport = global.DuelArtAudit?.getAuditReport?.() || null;
    return {
      exportedAt: new Date().toISOString(),
      privacyNotice: 'Anonymized report: no email, UID, auth tokens, or custom player names included.',
      versions: v,
      device: {
        viewport: `${global.innerWidth}x${global.innerHeight}`,
        dpr: global.devicePixelRatio || 1,
        standalone: Boolean(global.matchMedia?.('(display-mode: standalone)')?.matches || global.navigator?.standalone),
        online: global.navigator?.onLine !== false,
        prefs: global.DuelDevicePrefs?.get?.() || null
      },
      matchSummary: st ? {
        phase: st.phase,
        age: st.age,
        turn: `Player_${st.turn}`,
        mode: st.mode,
        difficulty: st.difficulty,
        exp: st.exp,
        military: st.military,
        saveSchemaVersion: st.saveSchemaVersion || 1,
        rulesVersion: st.rulesVersion || 'legacy',
        cardDataVersion: st.cardDataVersion || 'legacy',
        players: (st.players || []).map((p, idx) => ({
          label: `Player_${idx}`,
          isAI: Boolean(p.isAI),
          coins: p.coins,
          astarteCoins: p.astarteCoins || 0,
          cardIds: (p.cards || []).map(c => c.id),
          wonderStates: (p.wonders || []).map(w => ({ id: w.id, built: Boolean(w.built) })),
          tokenIds: (p.tokens || []).map(t => t.id),
          leaderIds: (p.leaders || []).map(l => l.id)
        })),
        visibleFaceUpSlots: (st.pyramid || []).filter(s => !s.taken && s.faceUp).map(s => ({
          uid: s.uid, r: s.r, x: s.x, cardId: s.card?.id
        }))
      } : null,
      lastCostTrace: lastDebugTrace,
      imageAudit: imgReport ? {
        mappedCount: imgReport.mappedCount,
        totalChecked: imgReport.totalChecked,
        missingCount: imgReport.missingCount,
        runtimeErrorsCount: imgReport.runtimeErrors?.length || 0,
        runtimeErrors: (imgReport.runtimeErrors || []).slice(0, 20)
      } : null
    };
  }

  function exportBugReport() {
    const report = buildAnonymizedBugReport();
    const json = JSON.stringify(report, null, 2);
    try {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `7wd-bug-report-${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      ctxRef?.showToast?.('已匯出匿名化 Bug Report JSON（不含個資與憑證）', 'emerald');
    } catch (_) {
      navigator.clipboard?.writeText(json).then(
        () => ctxRef?.showToast?.('已複製匿名化 Bug Report 至剪貼簿', 'emerald'),
        () => ctxRef?.showToast?.('無法匯出報告', 'rose')
      );
    }
  }

  // ==================== DESKTOP RIGHT-COLUMN INSPECTOR 2.0 ====================
  function inspectSlot(slotUid, isHover = false) {
    if (!ctxRef) return;
    const st = ctxRef.getState();
    const slot = st?.pyramid?.find(s => s.uid === slotUid);
    // Fog of war: NEVER inspect face-down or taken slots!
    if (!slot || slot.taken || !slot.faceUp) return;

    const target = { type: 'slot', slotUid };
    if (isHover) {
      if (lockedTarget) return; // Don't clobber an actively clicked card
      hoverTarget = target;
    } else {
      lockedTarget = target;
      hoverTarget = null;
      // Switch right panel tab to Inspector automatically on click
      if (global.DuelDevicePrefs?.get?.().expansionMode === 'tabs') {
        global.DuelDevicePrefs.set({ activeRightTab: 'inspector' });
      }
    }
    renderDesktopInspector();
  }

  function inspectEntity(item, kind = '', isHover = false) {
    if (!item) return;
    const target = { type: 'entity', item, kind };
    if (isHover) {
      if (lockedTarget) return;
      hoverTarget = target;
    } else {
      lockedTarget = target;
      hoverTarget = null;
      if (global.DuelDevicePrefs?.get?.().expansionMode === 'tabs') {
        global.DuelDevicePrefs.set({ activeRightTab: 'inspector' });
      }
    }
    renderDesktopInspector();
  }

  function clearHover() {
    if (!hoverTarget) return;
    hoverTarget = null;
    if (!lockedTarget) renderDesktopInspector();
  }

  function clearSelection() {
    lockedTarget = null;
    hoverTarget = null;
    renderDesktopInspector();
  }

  function renderDesktopInspector() {
    const host = document.getElementById('wide-inspector-body');
    if (!host || !ctxRef) return;
    const st = ctxRef.getState();
    if (!st || st.phase === 'setup') {
      host.innerHTML = `<p class="text-xs p-2" style="color:var(--text-muted)">開始對局後，點擊任一張正面卡牌即可在此檢視大圖、費用明細與合法操作。</p>`;
      return;
    }

    let active = lockedTarget || hoverTarget;
    // Validate locked slot still exists & not taken
    if (active?.type === 'slot') {
      const slot = st.pyramid?.find(s => s.uid === active.slotUid);
      if (!slot || slot.taken || !slot.faceUp) {
        if (lockedTarget === active) lockedTarget = null;
        if (hoverTarget === active) hoverTarget = null;
        active = null;
      }
    }

    if (!active) {
      const availCount = (st.pyramid || []).filter(s => ctxRef.canPlaySlot(s)).length;
      host.innerHTML = `
        <div class="p-2.5 text-center space-y-1.5">
          <div class="text-sm font-classical font-bold text-amber-300">Card Inspector 2.0</div>
          <p class="text-xs leading-relaxed" style="color:var(--text-muted)">
            點擊牌陣中的正面卡牌、奇蹟、神祇或領袖，即可在此查看大圖、中文效果、完整費用明細並直接執行建造／棄牌／建奇蹟。
          </p>
          <div class="text-[11px] text-amber-200/80">目前場上可選卡牌：${availCount} 張（背面牌維持隱藏）</div>
        </div>
      `;
      return;
    }

    const { ArtPack, artIdForCard, COLOR_LABEL, MYTH_META, COIN_ICON, escapeHtml, cardExplanation, computeBuildCost, discardCoinGain, canPlaySlot, canBuildAnotherWonder, totalWondersBuilt, leaderAbilityAvailable, executeAction, openCardZoom, openCardGallery, formatCostHtml } = ctxRef;

    if (active.type === 'slot') {
      const slot = st.pyramid.find(s => s.uid === active.slotUid);
      const card = slot.card;
      const pIdx = st.turn;
      const p = st.players[pIdx];
      const playable = canPlaySlot(slot) && !p.isAI;
      const costInfo = computeBuildCost(pIdx, card, false);
      const discardGain = discardCoinGain(pIdx);
      const artUrl = ArtPack.get(artIdForCard(card), card.color === 'senator' ? 'purple' : card.color);
      const wondersLeft = playable && canBuildAnotherWonder(pIdx) ? p.wonders.filter(w => !w.built) : [];
      const isHoverPreview = !lockedTarget && Boolean(hoverTarget);

      // Build swipeable gallery of all currently face-up cards in pyramid (never face-down!)
      const faceUpSlots = st.pyramid.filter(s => !s.taken && s.faceUp);
      const curIdx = faceUpSlots.findIndex(s => s.uid === slot.uid);

      host.innerHTML = `
        <div class="gt-inspector-card space-y-2">
          <div class="flex items-center justify-between gap-1.5">
            <span class="text-[11px] font-bold px-2 py-0.5 rounded-full ${playable ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40' : 'bg-stone-800 text-amber-200/80 border border-amber-500/30'}">
              ${isHoverPreview ? '👁️ 預覽（點擊鎖定操作）' : playable ? '✅ 可執行操作' : '🔒 被壓住（僅檢視）'}
            </span>
            <div class="flex items-center gap-1">
              ${faceUpSlots.length > 1 ? `
                <button type="button" id="insp-prev" class="elevated rounded px-1.5 py-0.5 text-xs font-bold" title="上一張正面牌">‹</button>
                <span class="text-[10px] opacity-80">${curIdx + 1}/${faceUpSlots.length}</span>
                <button type="button" id="insp-next" class="elevated rounded px-1.5 py-0.5 text-xs font-bold" title="下一張正面牌">›</button>
              ` : ''}
              ${lockedTarget ? `<button type="button" id="insp-clear" class="elevated rounded px-1.5 py-0.5 text-[11px]" title="取消鎖定">✕</button>` : ''}
            </div>
          </div>

          <div class="flex gap-2.5 items-start">
            <button type="button" id="insp-zoom" title="點擊放大全圖檢視" class="w-28 aspect-[2/3] rounded-xl card-${card.color} border-2 relative overflow-hidden shrink-0 shadow-lg cursor-zoom-in">
              ${artUrl ? `<img src="${artUrl}" alt="${escapeHtml(card.name)}" class="w-full h-full object-contain" />` : ''}
            </button>
            <div class="min-w-0 flex-1 space-y-1">
              <div class="font-classical font-black text-sm leading-tight">${escapeHtml(card.name)}</div>
              <div class="text-[11px]" style="color:var(--text-muted)">${escapeHtml(card.en || '')} · ${COLOR_LABEL[card.color]} · 時代 ${card.age === 1 ? 'I' : card.age === 2 ? 'II' : 'III'}</div>
              <p class="text-xs leading-snug text-amber-100/95">${escapeHtml(formatCardExplanationText(cardExplanation(card)))}</p>
              ${slot.mythToken ? `<div class="text-[11px] text-sky-300 font-bold">⚡ 附帶神話標記：${MYTH_META[slot.mythToken].icon} ${MYTH_META[slot.mythToken].name}</div>` : ''}
              ${slot.offeringToken ? `<div class="text-[11px] text-amber-300 font-bold">✨ 附帶祭品標記：神祇折扣 -${slot.offeringToken} 金</div>` : ''}
            </div>
          </div>

          ${renderCostBreakdownHtml(costInfo, card, false)}

          ${playable ? `
            <div class="grid grid-cols-2 gap-1.5">
              <button type="button" id="insp-act-build" ${costInfo.canAfford ? '' : 'disabled'}
                class="py-2 rounded-xl font-black text-xs transition ${costInfo.canAfford ? 'bg-gradient-to-b from-emerald-400 to-emerald-600 text-stone-950 hover:brightness-110 active:scale-95' : 'bg-white/10 text-white/35 cursor-not-allowed'}">
                🏛️ 建造 ${costInfo.canAfford ? (costInfo.total === 0 ? '(免費)' : `(-${costInfo.total}金)`) : '(不足)'}
              </button>
              <button type="button" id="insp-act-discard"
                class="py-2 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-300 font-black text-xs hover:bg-amber-500/30 active:scale-95 transition">
                ${COIN_ICON} 棄牌 (+${discardGain}金)
              </button>
            </div>
            ${p.conspiracies.map((consp, idx) => !consp.prepared && !consp.triggered
              ? `<button type="button" data-insp-prepare="${idx}" class="w-full elevated rounded-lg py-1.5 px-2 text-xs font-bold hover:border-amber-400">🗡️ 以此牌準備陰謀：${escapeHtml(consp.name)}</button>` : '').join('')}
            ${leaderAbilityAvailable(pIdx, 'pythagoras')
              ? `<button type="button" id="insp-act-pythagoras" class="w-full elevated rounded-lg py-1.5 px-2 text-xs font-bold hover:border-amber-400">👑 發動畢達哥拉斯（再一回合）</button>` : ''}
            ${wondersLeft.length ? `
              <details class="elevated rounded-lg p-2" open>
                <summary class="cursor-pointer text-xs font-classical font-bold text-amber-300 flex items-center justify-between">
                  <span>✨ 以此卡建造奇蹟（${totalWondersBuilt()}/7）</span>
                </summary>
                <div class="mt-2 flex flex-col gap-1.5">
                  ${wondersLeft.map(w => {
                    const wc = computeBuildCost(pIdx, w, true);
                    const net = wc.breakdown?.netTreasuryDelta ?? ((wc.breakdown?.buildGain || 0) - wc.total);
                    return `
                      <button type="button" data-insp-wonder="${w.id}" ${wc.canAfford ? '' : 'disabled'}
                        class="panel rounded-lg p-1.5 text-left flex items-center justify-between gap-2 transition ${wc.canAfford ? 'hover:border-amber-400' : 'opacity-45 cursor-not-allowed'}">
                        <div class="min-w-0 flex-1">
                          <div class="font-bold text-xs truncate">${escapeHtml(w.name)}</div>
                          <div class="text-[10px]" style="color:var(--text-muted)">${escapeHtml(w.desc || '')}</div>
                          <div class="text-[10px] text-amber-200/90 mt-0.5">實付 ${wc.total} 金 · 淨變動 ${formatSignedCoins(net)}</div>
                        </div>
                        <span class="shrink-0 text-[11px] font-black px-2 py-1 rounded ${wc.canAfford ? 'bg-amber-500 text-stone-950' : 'bg-white/10'}">${wc.total === 0 ? '免費' : `-${wc.total}金`}</span>
                      </button>
                    `;
                  }).join('')}
                </div>
              </details>
            ` : ''}
          ` : ''}

          ${renderDebugBlockHtml(pIdx, card, false, costInfo)}
        </div>
      `;

      host.querySelector('#insp-clear')?.addEventListener('click', clearSelection);
      host.querySelector('#insp-prev')?.addEventListener('click', () => {
        const prev = faceUpSlots[(curIdx - 1 + faceUpSlots.length) % faceUpSlots.length];
        if (prev) inspectSlot(prev.uid, false);
      });
      host.querySelector('#insp-next')?.addEventListener('click', () => {
        const next = faceUpSlots[(curIdx + 1) % faceUpSlots.length];
        if (next) inspectSlot(next.uid, false);
      });
      host.querySelector('#insp-zoom')?.addEventListener('click', () => {
        const entries = faceUpSlots.map(s => ({
          card: s.card,
          kind: '',
          status: canPlaySlot(s) ? '可拿取' : '目前被壓住',
          options: {
            badge: `${COLOR_LABEL[s.card.color]} · 時代 ${s.card.age === 1 ? 'I' : s.card.age === 2 ? 'II' : 'III'}`,
            costHtml: formatCostHtml(s.card.cost, s.card.chainIn)
          }
        }));
        openCardGallery('場上正面卡牌', entries, curIdx);
      });
      host.querySelector('#insp-act-build')?.addEventListener('click', () => {
        clearSelection();
        executeAction(slot.uid, 'build');
      });
      host.querySelector('#insp-act-discard')?.addEventListener('click', () => {
        clearSelection();
        executeAction(slot.uid, 'discard');
      });
      host.querySelector('#insp-act-pythagoras')?.addEventListener('click', () => {
        clearSelection();
        executeAction(slot.uid, 'pythagoras');
      });
      host.querySelectorAll('[data-insp-prepare]').forEach(btn => {
        btn.addEventListener('click', () => {
          clearSelection();
          executeAction(slot.uid, 'prepare', Number(btn.dataset.inspPrepare));
        });
      });
      host.querySelectorAll('[data-insp-wonder]').forEach(btn => {
        btn.addEventListener('click', () => {
          clearSelection();
          executeAction(slot.uid, 'wonder', btn.dataset.inspWonder);
        });
      });
      host.querySelector('[data-export-bug-report]')?.addEventListener('click', exportBugReport);
      return;
    }

    // Entity view (wonder / god / leader / city card)
    const item = active.item;
    const kind = active.kind || '';
    const artUrl = ctxRef.cardArtUrl(item, kind);
    const isWonder = kind === 'wonder';
    const costInfo = (isWonder || item.cost) && typeof item.cost === 'object' ? computeBuildCost(st.turn, item, isWonder) : null;

    host.innerHTML = `
      <div class="gt-inspector-card space-y-2">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/35">卡牌檢視</span>
          ${lockedTarget ? `<button type="button" id="insp-clear" class="elevated rounded px-1.5 py-0.5 text-[11px]">✕</button>` : ''}
        </div>
        <div class="flex gap-2.5 items-start">
          <button type="button" id="insp-zoom-entity" class="w-28 aspect-[2/3] rounded-xl border-2 border-amber-400/50 bg-stone-950 relative overflow-hidden shrink-0 cursor-zoom-in">
            ${artUrl ? `<img src="${artUrl}" alt="${escapeHtml(item.name)}" class="w-full h-full object-contain" />` : ''}
          </button>
          <div class="min-w-0 flex-1 space-y-1">
            <div class="font-classical font-black text-sm">${escapeHtml(item.name)}</div>
            <div class="text-[11px]" style="color:var(--text-muted)">${escapeHtml(item.en || '')}</div>
            <p class="text-xs leading-snug text-amber-100/95">${escapeHtml(item.desc || cardExplanation(item) || '')}</p>
          </div>
        </div>
        ${costInfo ? renderCostBreakdownHtml(costInfo, item, isWonder) : ''}
        ${costInfo ? renderDebugBlockHtml(st.turn, item, isWonder, costInfo) : ''}
      </div>
    `;
    host.querySelector('#insp-clear')?.addEventListener('click', clearSelection);
    host.querySelector('#insp-zoom-entity')?.addEventListener('click', () => {
      openCardZoom({
        card: item,
        title: item.name,
        subtitle: item.en || '',
        artUrl,
        badge: kind || COLOR_LABEL[item.color] || '',
        costHtml: item.cost && typeof item.cost === 'object' ? formatCostHtml(item.cost, item.chainIn) : ''
      });
    });
    host.querySelector('[data-export-bug-report]')?.addEventListener('click', exportBugReport);
  }

  // ==================== MOBILE BOTTOM SHEET HORIZONTAL SWIPE ====================
  function configureMobileSheetSwipe(slotUid, openSheetFn) {
    if (!ctxRef) return { index: 0, total: 1 };
    const st = ctxRef.getState();
    const playable = (st?.pyramid || []).filter(s => ctxRef.canPlaySlot(s));
    const list = playable.some(s => s.uid === slotUid) ? playable : (st?.pyramid || []).filter(s => !s.taken && s.faceUp);
    sheetSwipeList = list.map(s => s.uid);
    sheetSwipeIndex = sheetSwipeList.indexOf(slotUid);

    const panel = document.getElementById('card-sheet-panel');
    if (panel && !panel.dataset.swipeBound) {
      panel.dataset.swipeBound = '1';
      let sx = 0, sy = 0, locked = null;
      panel.addEventListener('touchstart', ev => {
        if (ev.touches.length !== 1) return;
        sx = ev.touches[0].clientX;
        sy = ev.touches[0].clientY;
        locked = null;
      }, { passive: true });
      panel.addEventListener('touchmove', ev => {
        if (ev.touches.length !== 1) return;
        const dx = ev.touches[0].clientX - sx;
        const dy = ev.touches[0].clientY - sy;
        if (!locked && (Math.abs(dx) > 12 || Math.abs(dy) > 12)) {
          locked = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
        }
      }, { passive: true });
      panel.addEventListener('touchend', ev => {
        if (locked !== 'h' || sheetSwipeList.length <= 1) return;
        const dx = (ev.changedTouches[0]?.clientX || sx) - sx;
        if (Math.abs(dx) >= 48) {
          const dir = dx < 0 ? 1 : -1;
          stepMobileSheet(dir, openSheetFn);
        }
      }, { passive: true });
    }

    return {
      index: sheetSwipeIndex,
      total: sheetSwipeList.length,
      step: dir => stepMobileSheet(dir, openSheetFn)
    };
  }

  function stepMobileSheet(dir, openSheetFn) {
    if (sheetSwipeList.length <= 1 || sheetSwipeIndex < 0) return;
    const nextIdx = (sheetSwipeIndex + dir + sheetSwipeList.length) % sheetSwipeList.length;
    const nextUid = sheetSwipeList[nextIdx];
    if (nextUid && typeof openSheetFn === 'function') {
      openSheetFn(nextUid);
    }
  }

  global.DuelInspector = {
    setContext,
    renderCostBreakdownHtml,
    renderDebugBlockHtml,
    buildAnonymizedBugReport,
    exportBugReport,
    inspectSlot,
    inspectEntity,
    clearHover,
    clearSelection,
    renderDesktopInspector,
    configureMobileSheetSwipe
  };
})(typeof window !== 'undefined' ? window : globalThis);
