import { renderCompactFactionAbilitiesHtml } from './compact-abilities.js?v=v3-3';
import {
  SEAT_COLORS,
  AI_DIFFICULTIES,
  RESOURCE_META,
  PLANET_TYPES,
  IDEOLOGIES,
  FACTIONS,
  TECHS,
  TRADE_CONTRACTS,
  formatBundle,
  iconImgHtml,
  formatBundleHtml,
  annotateIconsHtml,
  planetSvg,
  systemBackSvg,
  factionEmblemSvg,
  SYSTEM_COORDS,
  anomalyStarSvg,
  officialLogoSvg,
  factionArtHtml,
  renderOfficialFactionCardHtml,
  COVER_HERO_PATH,
  ideologyImgHtml,
} from './data.js?v=v3-2';
import {
  getFactionById,
  getTechById,
  getContractById,
  getPlayerOutpostCounts,
  getReachableMaxIndex,
  checkColonize,
  getFreeFactionActions,
  checkUpgrade,
  checkExplore,
  checkResearch,
  checkTrade,
  checkManufacture,
  checkRetrieve,
  checkNominate,
  checkPlayFaction,
  hasTech,
  computeScoring,
  getMajorIdeology,
  getWarRanking,
  getConquerableTargets,
  isProtected,
} from './rules.js?v=v3-10';
import {
  SOLO_SCENARIOS,
  LEARNER_TECHS,
  getActiveTechList,
  renderSoloScenarioPanelHtml,
} from './solo.js?v=v3-8';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderResourcePills(player, compact = false, clickable = false, excludeKeys = []) {
  const keys = ['credits', 'industry', 'research', 'influence', 'fleet', 'power', 'prestige', 'relics']
    .filter(k => !excludeKeys.includes(k));
  return `<div class="flex flex-wrap gap-1.5">
    ${keys.map(k => {
      const m = RESOURCE_META[k];
      if (clickable) {
        return `<button type="button" data-inspect-resource="${k}" class="res-pill cursor-pointer hover:border-amber-400 active:scale-95 transition" title="點此放大檢視「${esc(m.label)}」說明與圖板">
          ${iconImgHtml(k, 15, m.label)}
          <span class="text-slate-200 text-[11px]">${compact ? m.short : m.label}</span>
          <strong class="text-white tabular-nums">${player[k]}</strong>
        </button>`;
      }
      return `<span class="res-pill" title="${esc(m.label)}：${esc(m.desc)}">
        ${iconImgHtml(k, 15, m.label)}
        <span class="text-slate-300 text-[11px]">${compact ? m.short : m.label}</span>
        <strong class="text-white tabular-nums">${player[k]}</strong>
      </span>`;
    }).join('')}
  </div>`;
}

// --- Setup Screen ---

export function renderSetupScreen(container, setupConfig, savedMatch, handlers) {
  const seatCount = setupConfig.seatCount;
  const activeSeats = setupConfig.seats.slice(0, seatCount);
  const humanCount = activeSeats.filter(s => s.type === 'human').length;
  const soloOpen = Boolean(handlers.soloScenariosOpen);

  let resumeBanner = '';
  if (savedMatch && savedMatch.phase !== 'finished') {
    const activeP = savedMatch.players[savedMatch.activePlayerIdx];
    const phaseLabel = savedMatch.phase === 'draft' ? '開局選陣營' : `第 ${savedMatch.round}/${savedMatch.totalRounds} 紀元`;
    resumeBanner = `
      <section class="setup-card setup-resume" aria-label="繼續未完成對局">
        <div class="setup-resume-info">
          <span class="setup-resume-eyebrow">未完成對局</span>
          <div class="setup-resume-meta">
            ${savedMatch.players.length} 人 · ${phaseLabel} · 輪到「${esc(activeP ? activeP.name : '')}」
          </div>
        </div>
        <div class="setup-resume-actions">
          <button id="btn-resume-match" type="button" class="btn-primary setup-btn-sm">繼續</button>
          <button id="btn-discard-save" type="button" class="setup-ghost-btn setup-ghost-danger">捨棄</button>
        </div>
      </section>
    `;
  }

  container.innerHTML = `
    <div class="setup-shell">
      <div class="setup-col setup-col-left">
        <div class="cover-hero-box setup-hero">
          <img src="${COVER_HERO_PATH}" alt="Age of Galaxy 銀河開拓史 封面主視覺" />
          <div class="cover-hero-vignette setup-hero-overlay">
            <span class="setup-hero-eyebrow font-sci">AGE OF GALAXY</span>
            <h1 class="setup-hero-title">銀河開拓史</h1>
            <p class="setup-hero-sub">單人劇本 · 2–4 人星際探索策略</p>
          </div>
        </div>

        ${resumeBanner}

        <div data-cloud-host="age-of-galaxy" class="setup-cloud-slot"></div>
      </div>

      <div class="setup-col setup-col-right">
        <section class="setup-card setup-match-card" aria-label="自訂對局設定">
          <div class="setup-card-head">
            <h2 class="setup-section-title">對局設定</h2>
            <div class="setup-seg" role="group" aria-label="玩家人數">
              ${[2, 3, 4].map(n => `
                <button type="button" data-seat-count="${n}" aria-pressed="${seatCount === n}" class="setup-seg-btn ${seatCount === n ? 'is-active' : ''}">
                  ${n} 人
                </button>
              `).join('')}
            </div>
          </div>

          <div class="setup-seats-list" id="setup-seats-list">
            ${activeSeats.map((s, idx) => {
              const c = SEAT_COLORS[idx];
              const isLastHuman = s.type === 'human' && humanCount <= 1;
              return `
                <div class="setup-seat-row">
                  <div class="setup-seat-identity">
                    <span class="seat-dot" style="background:${c.hex};color:${c.hex}"></span>
                    <input type="text" maxlength="16" data-seat-name="${idx}" value="${esc(s.name)}"
                      placeholder="玩家 ${idx + 1}" aria-label="玩家 ${idx + 1} 名稱"
                      class="setup-seat-input" />
                  </div>
                  <div class="setup-seat-controls">
                    <div class="setup-type-seg" role="group" aria-label="玩家 ${idx + 1} 類型">
                      <button type="button" data-seat-type="${idx}:human" aria-pressed="${s.type === 'human'}" class="setup-type-btn ${s.type === 'human' ? 'is-human' : ''}">真人</button>
                      <button type="button" data-seat-type="${idx}:ai" aria-pressed="${s.type === 'ai'}" ${isLastHuman ? 'disabled title="至少需保留 1 位真人玩家"' : ''}
                        class="setup-type-btn ${s.type === 'ai' ? 'is-ai' : ''}">AI</button>
                    </div>
                    ${s.type === 'ai' ? `
                      <select data-seat-diff="${idx}" aria-label="玩家 ${idx + 1} AI 難度" class="setup-diff-select">
                        ${Object.values(AI_DIFFICULTIES).map(d => `<option value="${d.id}" ${s.difficulty === d.id ? 'selected' : ''}>${d.name}</option>`).join('')}
                      </select>
                    ` : `<span class="setup-seat-tag">${humanCount > 1 ? '交接保護' : '本機'}</span>`}
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          ${humanCount > 1 ? '<p class="setup-hint">多位真人同機時，換手將自動顯示交接畫面隱藏手牌。</p>' : ''}

          <div class="setup-cta-wrap">
            <button id="btn-start-match" type="button" class="btn-primary setup-start-btn">開始對局</button>
          </div>

          <nav class="setup-utility-bar" aria-label="輔助功能與外部連結">
            <button id="btn-open-rules-setup" type="button" class="setup-link-btn">教學圖鑑</button>
            <span class="setup-dot-sep" aria-hidden="true">·</span>
            <button id="btn-open-history-setup" type="button" class="setup-link-btn">玩家紀錄</button>
            <span class="setup-dot-sep" aria-hidden="true">·</span>
            <a class="setup-link-btn" href="../age-of-galaxy-guide/#factions" target="_blank" rel="noopener">角色圖鑑 ↗</a>
            <span class="setup-dot-sep" aria-hidden="true">·</span>
            <a class="setup-link-btn" href="https://wyverner2005.github.io/beyond-the-sky/">返回天空之外 ↗</a>
          </nav>
        </section>

        <details class="setup-card setup-solo-collapse" data-solo-collapse ${soloOpen ? 'open' : ''}>
          <summary class="setup-solo-summary">
            <div class="setup-solo-head-text">
              <div class="setup-solo-title-row">
                <h2 class="setup-section-title">官方單人劇本挑戰</h2>
                <span class="setup-pill">5 大劇本</span>
              </div>
              <p class="setup-solo-subtitle">官方單人戰役，含專屬勝利條件、特殊盤面與對手 AI</p>
            </div>
            <span class="setup-solo-chevron" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>
            </span>
          </summary>
          <div class="setup-solo-list">
            ${SOLO_SCENARIOS.map(sc => {
              const mainImgs = sc.mainFactions.map(fid => {
                const f = getFactionById(fid);
                return f ? factionArtHtml(f, 36) : '';
              }).join('');
              return `
                <article class="setup-solo-item">
                  <div class="setup-solo-item-top">
                    <div class="setup-solo-item-main">
                      <div class="setup-solo-avatars">${mainImgs}</div>
                      <div class="setup-solo-item-meta">
                        <div class="setup-solo-item-title">
                          <span class="setup-solo-num">0${sc.number}</span>
                          <strong>${esc(sc.name)}</strong>
                          <span class="setup-solo-en">${esc(sc.en)}</span>
                        </div>
                        <div class="setup-solo-submeta">難度 ${sc.difficulty}/7 · ${sc.rounds} 紀元${sc.opponent ? ` · ${esc(sc.opponent.name)}` : ' · 無對手挑戰'}</div>
                      </div>
                    </div>
                    <button type="button" data-start-solo="${sc.id}" class="btn-primary setup-solo-start">開始</button>
                  </div>
                  <p class="setup-solo-desc">${esc(sc.summary)}</p>
                  <div class="setup-solo-goal">勝利條件：${esc(sc.goalText)}</div>
                </article>
              `;
            }).join('')}
          </div>
        </details>
      </div>
    </div>
  `;

  if (savedMatch && savedMatch.phase !== 'finished') {
    container.querySelector('#btn-resume-match')?.addEventListener('click', handlers.onResume);
    container.querySelector('#btn-discard-save')?.addEventListener('click', handlers.onDiscardSave);
  }
  container.querySelectorAll('[data-seat-count]').forEach(btn => {
    btn.addEventListener('click', () => handlers.onSeatCount(Number(btn.dataset.seatCount)));
  });
  container.querySelectorAll('[data-seat-name]').forEach(inp => {
    inp.addEventListener('input', () => handlers.onSeatName(Number(inp.dataset.seatName), inp.value));
  });
  container.querySelectorAll('[data-seat-type]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [idx, type] = btn.dataset.seatType.split(':');
      handlers.onSeatType(Number(idx), type);
    });
  });
  container.querySelectorAll('[data-seat-diff]').forEach(sel => {
    sel.addEventListener('change', () => handlers.onSeatDiff(Number(sel.dataset.seatDiff), sel.value));
  });
  container.querySelector('#btn-start-match')?.addEventListener('click', handlers.onStart);
  container.querySelectorAll('[data-start-solo]').forEach(btn => {
    btn.addEventListener('click', () => handlers.onStartSoloScenario?.(btn.dataset.startSolo));
  });
  container.querySelector('[data-solo-collapse]')?.addEventListener('toggle', e => {
    handlers.onSoloToggle?.(e.currentTarget.open);
  });
  container.querySelector('#btn-open-rules-setup')?.addEventListener('click', handlers.onOpenRules);
  container.querySelector('#btn-open-history-setup')?.addEventListener('click', handlers.onOpenHistory);
}

export function renderPlanetStatusHtml(state, pl, viewerIdx) {
  const owner = pl.conqueredBy != null ? state.players[pl.conqueredBy] : pl.owner != null ? state.players[pl.owner] : null;
  if (pl.owner === -1) return `<span class="planet-owner-line"><strong>敵方 · ${esc(state.soloScenario?.bot?.name || '法外之徒')}</strong> · 殖民據點</span><span class="planet-protection is-exposed">劇本對手控制</span>`;
  if (!owner) return '<span class="planet-status-empty">○ 空置星球</span>';
  const side = owner.seat === viewerIdx ? '我方' : '敵方';
  const color = esc(owner.colorHex);
  const piece = pl.conqueredBy != null ? iconImgHtml('fleet',22,'佔領戰艦') : `<svg width="22" height="22" viewBox="0 0 24 24" role="img" aria-label="${pl.level===2?'已發展星港':'殖民據點'}"><path d="${pl.level===2?'M3 21V9H8V3H16V9H21V21Z':'M5 5H19V19H5Z'}" fill="${color}" stroke="#f8fafc" stroke-width="1.5"/></svg>`;
  let protection = '未受保護';
  if (pl.conqueredBy != null) protection = '已有佔領戰艦，不可再次佔領';
  else if (isProtected(state,pl)) {
    const reasons=[];
    if(owner.fleet>=getPlayerOutpostCounts(state,owner.seat).total) reasons.push('艦隊保護');
    if(pl.level===2&&hasTech(owner,'aegis_citadel')) reasons.push('行星護盾');
    if(hasTech(owner,'water_dome')&&['oceanic','arctic'].includes(pl.type)) reasons.push('水穹護盾');
    if(owner.alliance.includes('yojima')&&['verdant','desert'].includes(pl.type)) reasons.push('角色能力');
    protection='受到保護：'+reasons.join('、');
  }
  const type = pl.conqueredBy != null ? '戰艦佔領' : pl.level===2 ? '已發展星港' : '殖民據點';
  return `<span class="planet-owner-line">${piece}<span class="seat-dot" style="background:${color};color:${color}"></span><strong>${side} · ${esc(owner.name)}</strong> · ${type}</span><span class="planet-protection ${isProtected(state,pl)?'is-protected':'is-exposed'}">${isProtected(state,pl)?'🛡':'⚠'} ${esc(protection)}</span>`;
}

export function renderAllianceAbilitiesOverviewHtml(state, viewerIdx, scope = 'all') {
  const ordered = [
    ...state.players.filter(p => p.seat === viewerIdx),
    ...state.players.filter(p => p.seat !== viewerIdx),
  ];
  return ordered.filter(p => scope === 'self' ? p.seat === viewerIdx : scope === 'opponents' ? p.seat !== viewerIdx : true).map(p => {
    const isSelf = p.seat === viewerIdx;
    const major = getMajorIdeology(p);
    const majorObj = major ? IDEOLOGIES[major] : null;
    const cardsHtml = p.alliance.length
      ? p.alliance.map((fid, idx) => {
          const f = getFactionById(fid);
          if (!f) return '';
          const ideo = IDEOLOGIES[f.ideology];
          const pt = PLANET_TYPES[f.planet];
          const abList = renderCompactFactionAbilitiesHtml(f, p);
          return `
            <button type="button" data-inspect-faction="alliance:${p.seat}:${fid}" class="alliance-ability-card w-full text-left rounded-lg bg-slate-950/80 border border-slate-700/75 hover:border-amber-400/70 p-2 transition cursor-pointer">
              <div class="flex items-center gap-2">
                ${factionArtHtml(f, 34)}
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-1">
                    <span class="text-xs font-black text-white">${esc(f.name)}</span>
                    ${idx === 0 ? '<span class="px-1.5 py-0.5 rounded bg-amber-400/25 text-amber-200 text-[10px] font-black">首席</span>' : ''}
                    <span class="text-[11px] text-cyan-200">${ideologyImgHtml(f.ideology, 13)} ${ideo ? esc(ideo.name) : ''}</span>
                    <span class="adapt-planet-pill">${planetSvg(f.planet, 12)} ${pt ? esc(pt.name) : ''}</span>
                  </div>
                </div>
              </div>
              <div class="mt-1.5 pt-1.5 border-t border-slate-800/90">${abList}</div>
            </button>
          `;
        }).join('')
      : '<p class="text-xs text-slate-400 m-0">尚未有角色加入聯盟。</p>';
    return `
      <section data-alliance-abilities-seat="${p.seat}" class="rounded-xl bg-slate-900/90 border ${isSelf ? 'border-cyan-400/55' : 'border-slate-700'} p-2.5 mb-2.5">
        <div class="flex flex-wrap items-center justify-between gap-1.5 mb-2">
          <strong class="inline-flex items-center gap-1.5 text-xs">
            <span class="seat-dot" style="background:${esc(p.colorHex)};color:${esc(p.colorHex)}"></span>
            <span class="px-1.5 py-0.5 rounded text-[10px] font-black ${isSelf ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50' : 'bg-rose-500/15 text-rose-200 border border-rose-400/40'}">${isSelf ? '我方' : '敵方'}</span>
            ${esc(p.name)}
          </strong>
          <span class="text-[11px] text-amber-200 font-bold">已入盟 ${p.alliance.length}/3${majorObj ? ` · 主導：${majorObj.name}` : ''}</span>
        </div>
        <div class="grid gap-1.5">${cardsHtml}</div>
      </section>
    `;
  }).join('');
}

export function renderWarProtectionOverviewHtml(state, viewerIdx) {
  const rules='<details data-war-protection-rules class="rounded-lg bg-slate-950/75 border border-slate-700 p-2 mb-2"><summary class="text-cyan-200 cursor-pointer">重要概念 · 保護星球（第一版） ▾</summary><p>手邊戰艦數 ≥ 自己的「據點＋星港」總數時，這些星球全部受保護。未達此數量時，星港須有「行星護盾」才受保護；派系或專屬科技提供的保護另計。戰艦已佔領的星球不會再被佔領。</p><p class="text-amber-200">⚠ 未受保護仍須符合霸主、航程及支付戰艦等佔領條件。</p></details>';
  return rules+state.players.map(player=>{
    const planets=state.systems.filter(sys=>sys.revealed).flatMap(sys=>sys.planets.map((pl,pi)=>({sys,pl,pi}))).filter(({pl})=>(pl.conqueredBy??pl.owner)===player.seat);
    const exposed=planets.filter(({pl})=>!isProtected(state,pl)).length;
    const outposts=planets.filter(({pl})=>pl.conqueredBy==null&&pl.level===1).length;
    const ports=planets.filter(({pl})=>pl.conqueredBy==null&&pl.level===2).length;
    const occupied=planets.filter(({pl})=>pl.conqueredBy!=null).length;
    return `<section class="war-protection-player" data-war-controller="${player.seat}"><h4 class="text-xs font-black"><span class="seat-dot" style="background:${esc(player.colorHex)};color:${esc(player.colorHex)}"></span>${player.seat===viewerIdx?'我方':'敵方'} · ${esc(player.name)}</h4><p class="text-xs">控制 ${planets.length} 顆 · 據點 ${outposts}／星港 ${ports}／佔領 ${occupied} · 手邊戰艦 ${player.fleet}</p><p class="text-xs"><strong>🛡 已保護 ${planets.length-exposed} 顆</strong> · <strong class="text-rose-200">⚠ 未保護 ${exposed} 顆</strong></p><div class="war-planet-grid">${planets.length?planets.map(({sys,pl,pi})=>{
      const protectedPlanet=isProtected(state,pl);
      const kind=pl.conqueredBy!=null?'佔領':pl.level===2?'星港':'據點';
      return `<button type="button" data-war-planet="${sys.index}:${pi}" class="war-planet-chip ${protectedPlanet?'is-protected':'is-exposed'}" aria-label="${esc(player.name)} ${esc(sys.code)} 星球 ${pi+1} ${esc(PLANET_TYPES[pl.type].name)} ${kind} ${protectedPlanet?'已保護':'未保護'}">${planetSvg(pl.type,24)}<span>${esc(sys.code)} · ${pi+1} ${esc(PLANET_TYPES[pl.type].name)}<br>${kind} · ${protectedPlanet?'🛡 已保護':'⚠ 未保護'}</span></button>`;
    }).join(''):'<span class="text-xs text-slate-400">尚未控制星球。</span>'}</div></section>`;
  }).join('');
}

export function getEnemyActivityRows(state,viewerIdx) {
  const others=state.players.filter(p=>p.seat!==viewerIdx);
  const publicResources=others.map(p=>`<div class="rounded-xl bg-slate-900/90 border border-slate-700 p-2.5 mb-2"><div class="flex flex-wrap items-center justify-between gap-2 mb-2"><strong class="inline-flex items-center gap-1.5"><span class="seat-dot" style="background:${esc(p.colorHex)};color:${esc(p.colorHex)}"></span>${esc(p.name)}</strong><span class="text-xs text-amber-300">AP ${p.ap} · 手牌 ${p.hand.length} 張</span></div>${renderResourcePills(p,true)}</div>`).join('');
  const publicPlayers=others.map(p=>`<div class="rounded-xl bg-slate-900/90 border border-slate-700 p-2.5 mb-2">
    <div class="flex flex-wrap items-center justify-between gap-2 mb-2"><strong class="inline-flex items-center gap-1.5"><span class="seat-dot" style="background:${esc(p.colorHex)};color:${esc(p.colorHex)}"></span>${esc(p.name)}</strong><span class="text-xs text-amber-300">AP ${p.ap} · 手牌 ${p.hand.length} 張</span></div>
    <div class="mt-2">${renderPlayerFactionsBlock(state,p,false,false)}</div>
    <div class="mt-2 border-t border-slate-700 pt-2"><strong class="text-xs text-emerald-300">已研發科技（${p.techs.length}）</strong><p class="text-xs text-slate-300 mt-1">${p.techs.map(id=>esc(getTechById(id)?.name||id)).join('、')||'尚未研發科技。'}</p><button type="button" data-open-tech-modal="${p.seat}" class="btn-secondary rounded-lg px-2 py-1.5 mt-1 text-xs">⬡ 查看科技圖</button></div>
  </div>`).join('');
  return [
    {label:'對手資源',html:publicResources},
    {label:'戰力預覽',html:getWarRanking(state).map((p,i)=>`<p class="mb-1">#${i+1} ${esc(p.name)} · ${iconImgHtml('fleet',15,'艦隊')} ${p.fleet} · ${iconImgHtml('power',15,'軍力')} ${p.power}</p>`).join('')+renderWarProtectionOverviewHtml(state,viewerIdx)},
    {label:'本紀元敵方動態',html:state.log.filter(l=>l.round===state.round&&others.some(p=>p.name===l.actor)).slice(0,12).map(l=>`<p class="mb-2"><strong>${esc(l.actor)}</strong>：${annotateIconsHtml(l.text)}</p>`).join('')||'本紀元尚無敵方行動。'},
    {label:'對手已公開的角色與科技',html:publicPlayers},
    {label:'已招募角色能力',html:renderAllianceAbilitiesOverviewHtml(state,viewerIdx,'opponents')},
    {label:'敵我星球控制',html:renderPlanetControlOverviewHtml(state,viewerIdx)}
  ];
}

export function renderPlanetControlOverviewHtml(state, viewerIdx) {
  return state.players.map(player=>{
    const planets=state.systems.filter(sys=>sys.revealed).flatMap(sys=>sys.planets.map((pl,pi)=>({sys,pl,pi}))).filter(({pl})=>(pl.conqueredBy ?? pl.owner)===player.seat);
    const outposts=planets.filter(({pl})=>pl.conqueredBy==null&&pl.level===1).length;
    const ports=planets.filter(({pl})=>pl.conqueredBy==null&&pl.level===2).length;
    const occupied=planets.filter(({pl})=>pl.conqueredBy!=null).length;
    return `<section class="mb-3" data-planet-controller="${player.seat}">
      <h4 class="font-black text-sm mb-1 flex items-center gap-2"><span class="seat-dot" style="background:${esc(player.colorHex)};color:${esc(player.colorHex)}"></span>${player.seat===viewerIdx?'我方':'敵方'} · ${esc(player.name)}</h4>
      <p class="text-xs text-slate-300 mb-2">據點 ${outposts} · 星港 ${ports} · 戰艦佔領 ${occupied}</p>
      <div class="grid gap-2">${planets.length?planets.map(({sys,pl,pi})=>`<button type="button" class="galaxy-planet-detail" data-control-planet="${sys.index}:${pi}"><span class="galaxy-planet-title">${planetSvg(pl.type,28)}<strong>${esc(sys.code)} · ${esc(PLANET_TYPES[pl.type].name)} · 星球 ${pi+1}</strong></span>${renderPlanetStatusHtml(state,pl,viewerIdx)}</button>`).join(''):'<p class="text-xs text-slate-400">尚未控制星球。</p>'}</div>
    </section>`;
  }).join('');
}

// --- Star System Card ---

function renderSystemCard(state, sys, viewerIdx, isActiveHuman) {
  const reachMax = getReachableMaxIndex(state, viewerIdx);
  const isFleetHere = sys.index === state.fleetPos;
  const isReachable = sys.revealed && sys.index <= reachMax;

  if (!sys.revealed) {
    return `
      <div class="system-card is-unrevealed p-2 cursor-pointer" data-inspect-system-back="${sys.index}" role="button" tabindex="0" aria-label="未揭露星系 ${sys.code}">
        <div class="relative w-full flex-1 rounded-lg overflow-hidden">
          ${systemBackSvg()}
          <div class="absolute top-1.5 left-2 right-2 flex items-center justify-between text-[11px] font-bold">
            <span class="font-sci text-amber-200/90 bg-slate-950/75 px-1.5 py-0.5 rounded">${sys.code}</span>
            <span class="px-1.5 py-0.5 rounded bg-slate-950/80 text-slate-300 border border-slate-600/50">未揭露</span>
          </div>
          <div class="absolute bottom-2 inset-x-2 text-center bg-slate-950/80 rounded-lg py-1 px-1.5 border border-slate-700/60">
            <div class="text-xs font-extrabold text-amber-200">未知星系</div>
            <div class="text-[10px] text-slate-300">星域推進後翻開</div>
          </div>
        </div>
      </div>
    `;
  }

  const coords = SYSTEM_COORDS[sys.id] || { p: [[28,24],[72,28],[28,75]], a: [[73,74],[52,82]] };
  const spreadPlanets = sys.planets.map((pl, pi) => ({
    x: Math.max(18, Math.min(82, pl.x ?? (coords.p[pi]?.[0] || 50))),
    y: Math.max(17, Math.min(76, pl.y ?? (coords.p[pi]?.[1] || 50))),
  }));
  for (let iter = 0; iter < 8; iter++) {
    for (let i = 0; i < spreadPlanets.length; i++) {
      for (let j = i + 1; j < spreadPlanets.length; j++) {
        const dx = spreadPlanets[j].x - spreadPlanets[i].x;
        const dy = spreadPlanets[j].y - spreadPlanets[i].y;
        const minDx = 30, minDy = 27;
        if (Math.abs(dx) < minDx && Math.abs(dy) < minDy) {
          const pushX = dx === 0 ? 4 : (dx > 0 ? 1 : -1) * ((minDx - Math.abs(dx)) * 0.35);
          const pushY = dy === 0 ? 4 : (dy > 0 ? 1 : -1) * ((minDy - Math.abs(dy)) * 0.35);
          spreadPlanets[i].x = Math.max(18, Math.min(82, spreadPlanets[i].x - pushX));
          spreadPlanets[j].x = Math.max(18, Math.min(82, spreadPlanets[j].x + pushX));
          spreadPlanets[i].y = Math.max(17, Math.min(76, spreadPlanets[i].y - pushY));
          spreadPlanets[j].y = Math.max(17, Math.min(76, spreadPlanets[j].y + pushY));
        }
      }
    }
  }

  return `
    <div role="group" aria-label="星系 ${esc(sys.code)} ${esc(sys.name)}" class="system-card ${isFleetHere ? 'is-fleet' : isReachable ? 'is-reachable' : ''} p-2">
      <div class="system-nebula" style="background:${sys.nebula}"></div>
      <div class="relative z-10 flex flex-col h-full">
        <div class="flex items-center justify-between gap-1 mb-1">
          <div class="min-w-0 flex items-center gap-1">
            <span class="font-sci text-[11px] font-black text-amber-300">${sys.code}</span>
            <span class="text-xs font-black text-white truncate">${esc(sys.name)}</span>
          </div>
          ${isFleetHere
            ? '<span class="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black shrink-0 shadow">🚀 艦隊在此</span>'
            : (isReachable && sys.index > state.fleetPos)
              ? '<span class="px-1.5 py-0.5 rounded bg-sky-400/25 border border-sky-400/70 text-[10px] font-extrabold text-sky-200 shrink-0">⚡ 曲速可達</span>'
              : isReachable
                ? '<span class="px-1.5 py-0.5 rounded bg-teal-400/20 border border-teal-400/55 text-[10px] font-bold text-teal-200 shrink-0">可達</span>'
                : '<span class="px-1.5 py-0.5 rounded bg-violet-950/90 border border-violet-400/55 text-[10px] font-bold text-violet-200 shrink-0">🔒 需曲速</span>'}
        </div>

        <div class="sys-map-canvas">
          ${isFleetHere ? `
            <div class="sys-fleet-center" title="星際艦隊目前駐紮位置">
              <svg width="38" height="38" viewBox="0 0 48 48" aria-hidden="true">
                <defs>
                  <linearGradient id="ship_gold" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="#fffbeb"/>
                    <stop offset="50%" stop-color="#f5c563"/>
                    <stop offset="100%" stop-color="#b45309"/>
                  </linearGradient>
                </defs>
                <polygon points="44,24 14,10 20,24 14,38" fill="url(#ship_gold)" stroke="#1e1b4b" stroke-width="1.6"/>
                <polygon points="32,24 18,18 21,24 18,30" fill="#38bdf8"/>
                <circle cx="11" cy="24" r="4" fill="#5eead4" opacity="0.85"/>
              </svg>
              <span class="sys-fleet-tag">星際艦隊</span>
            </div>
          ` : '<div class="sys-pulsar"></div>'}

          ${sys.planets.map((pl, pi) => {
            const pt = PLANET_TYPES[pl.type];
            const px = Math.round(spreadPlanets[pi].x);
            const py = Math.round(spreadPlanets[pi].y);
            const owner = pl.owner !== null && pl.owner >= 0 ? state.players[pl.owner] : (pl.owner === -1 ? { name: pl.botTag === 'scythe' ? '鐮刀蟲群' : pl.botTag === 'zephrion' ? '澤弗翁' : '法外之徒', colorHex: '#fb7185' } : null);
            let ringStyle = '';
            let orbExtraCls = '';
            let subTag = '';
            if (pl.conqueredBy !== undefined && pl.conqueredBy !== null) {
              const conq = state.players[pl.conqueredBy];
              const label = conq.isAI ? `AI-${conq.seat+1}` : conq.seat===viewerIdx?'我方':`P${conq.seat+1}`;
              ringStyle = `box-shadow: 0 0 0 2.5px ${conq.colorHex}, 0 0 12px ${conq.colorHex};`;
              subTag = `<span class="sys-owner-tag" title="${esc(conq.name)} · 戰艦佔領" style="background:${conq.colorSoft};border:1px solid ${conq.colorBorder};color:${conq.colorHex}">⚔ ${esc(label)} 佔領</span>`;
            } else if (owner) {
              const canUpg = isActiveHuman && state.phase === 'action' && owner.seat === viewerIdx && pl.level === 1 && checkUpgrade(state, viewerIdx, sys.index, pi).ok;
              if (canUpg) {
                orbExtraCls = 'sys-upgrade-ready';
                subTag = `<span class="sys-owner-tag bg-amber-400 text-slate-950 border border-amber-200 shadow">⬆ 可發展星港</span>`;
              } else {
                ringStyle = `box-shadow: 0 0 0 2.5px ${owner.colorHex}, 0 0 12px ${owner.colorHex};`;
                const label = owner.isAI ? `AI-${owner.seat+1}` : owner.seat===viewerIdx?'我方':Number.isInteger(owner.seat)?`P${owner.seat+1}`:owner.name;
                subTag = `<span class="sys-owner-tag" title="${esc(owner.name)}" style="background:${owner.colorSoft||'#341520'};border:1px solid ${owner.colorBorder||owner.colorHex};color:${owner.colorHex}">${pl.level === 2 ? '★星港' : '●據點'} ${esc(label)}</span>`;
              }
            } else if (isActiveHuman && state.phase === 'action') {
              const chk = checkColonize(state, viewerIdx, sys.index, pi);
              if (chk.ok) {
                subTag = `<span class="sys-owner-tag bg-emerald-950/95 border border-emerald-400/80 text-emerald-200">${chk.adaptMode === 'hand' ? '棄牌建' : '可建'} ${iconImgHtml("credits", 12, "金幣")}${chk.cost.credits}</span>`;
              }
            }
            const rewardIcons = Object.entries(pl.reward || {}).map(([rk, rv]) => `${iconImgHtml(rk, 15, rk)}+${rv}`).join(' ');
            return `
              <button type="button" class="sys-planet-spot" style="left:${px}%;top:${py}%;" data-inspect-planet="${sys.index}:${pi}" title="${pt.name}：${esc(pl.label)}">
                <div class="sys-planet-orb ${orbExtraCls}" style="${ringStyle}">
                  ${planetSvg(pl.type, 38)}
                  <span class="sys-rim-badge">${rewardIcons || esc(pl.label.replace(/\s+/g, ''))}</span>
                </div>
                <span class="sys-planet-caption">${pt.name}</span>
                ${subTag}
              </button>
            `;
          }).join('')}

          ${sys.anomalies.map((an, ai) => {
            const ax = Math.max(15, Math.min(85, an.x ?? (coords.a[ai]?.[0] || 72))); const ay = Math.max(16, Math.min(76, an.y ?? (coords.a[ai]?.[1] || 74)));
            const claimed = an.claimedBy !== null;
            const claimer = claimed ? state.players[an.claimedBy] : null;
            return `
              <button type="button" class="sys-anomaly-spot ${claimed ? 'opacity-65' : ''}" style="left:${ax}%;top:${ay}%;" data-inspect-anomaly="${sys.index}:${ai}" title="${claimed ? esc(an.revealedName) : '未知星雲異象（▲1 探索）'}">
                ${anomalyStarSvg(claimed, 30)}
                <span class="sys-planet-caption" style="${claimed ? `color:${claimer.colorHex}` : 'color:#a5f3fc;border-color:rgba(94,234,212,0.55)'}">
                  ${claimed ? esc(an.revealedName.slice(0, 4)) : '▲1 探索'}
                </span>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    </div>
  `;
}

// --- Faction & Tech & Trade Sub-views ---

export function renderPlayerFactionsBlock(state, player, isPrivateVisible, isActiveHuman) {
  const major = getMajorIdeology(player);
  const ideology = IDEOLOGIES[major];
  const ideologyHtml = `<div class="rounded-xl border border-purple-400/50 bg-purple-950/30 p-2.5 mb-3" data-player-ideology="${esc(major || 'none')}">
    <div class="text-xs font-bold text-purple-200">目前主流意識形態</div>
    <div class="flex flex-wrap items-center gap-2 mt-1 font-black text-white">${ideology ? `${ideologyImgHtml(major, 24)} ${esc(ideology.name)}<span class="text-xs text-cyan-200">${player.customIdeology ? '指定意識形態' : '聯盟陣營決定'}</span>` : '無主流意識形態'}</div>
    <div class="text-xs text-slate-200 mt-1">${ideology ? `終局加分：${esc(ideology.scoringText)}${['diplomacy','explore'].includes(major) ? '（向下取整）' : ''}` : '尚無聯盟，或最多陣營數量平手；不獲得主流意識形態額外分。'}</div>
  </div>`;
  const allianceHtml = player.alliance.length
    ? player.alliance.map((fid, idx) => {
        const f = getFactionById(fid);
        const ideo = IDEOLOGIES[f.ideology];
        const pt = PLANET_TYPES[f.planet];
        return `
          <button type="button" class="game-card is-owned w-full flex items-center gap-2.5" data-inspect-faction="alliance:${player.seat}:${fid}">
            ${factionArtHtml(f, 44)}
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5">
                <span class="text-xs font-black text-white truncate">${esc(f.name)}</span>
                ${idx === 0 ? '<span class="px-1.5 py-0.2 rounded bg-amber-400/25 text-amber-200 text-[10px] font-bold shrink-0">首席</span>' : ''}
              </div>
              <div class="flex flex-wrap items-center gap-1 mt-0.5"><span class="text-[11px] text-slate-300">${ideologyImgHtml(f.ideology, 15)} ${ideo.name}</span><span class="adapt-planet-pill">${planetSvg(f.planet, 14)} ${pt.name}</span></div>
              <div class="text-[11px] text-cyan-200/90 truncate">${esc(f.abilityName)}</div>
            </div>
          </button>
        `;
      }).join('')
    : '<div class="text-xs text-slate-400 py-2">尚未建立陣營聯盟</div>';

  let handHtml = '';
  if (isPrivateVisible) {
    const canDeployNow = isActiveHuman && (state.phase === 'production' || (state.phase === 'action' && !player.freeCardUsedThisTurn));
    handHtml = `
      <details open class="mt-2.5">
        <summary class="cursor-pointer list-none flex items-center justify-between gap-1.5 mb-1.5">
          <span class="text-xs font-extrabold text-cyan-300">▾ 私人手牌（${player.hand.length} 張）</span>
          <div class="flex items-center gap-1.5">
            ${player.hand.length ? `<button type="button" data-open-faction-gallery="hand:${player.seat}" class="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/60 text-[10.5px] font-black text-cyan-200 hover:bg-cyan-500/35">🔍 全部能力</button>` : ''}
          </div>
        </summary>
        <div class="text-[10.5px] mb-1.5 ${canDeployNow ? 'text-emerald-300 font-bold' : 'text-slate-400'}">
          ${state.phase === 'draft' ? '點卡預覽並選定首席陣營' : state.phase === 'production' ? (state.productionAbilitiesPending===state.round ? '確認結束生產時結算派系能力；行動階段才可招募。' : '生產效果已結算；進入行動階段後可打派系卡。') : player.freeCardUsedThisTurn ? '本回合已打過 1 張派系卡，下回合可再打。' : '✦ 本回合可打 1 張角色卡（主要行動前或後）'}
        </div>
        ${player.hand.length ? `
          <div class="grid grid-cols-1 gap-1.5">
            ${player.hand.map(fid => {
              const f = getFactionById(fid);
              const pt = PLANET_TYPES[f.planet];
              const ideo = IDEOLOGIES[f.ideology];
              return `
                <button type="button" class="game-card w-full flex items-center gap-2" data-inspect-faction="hand:${player.seat}:${fid}">
                  ${factionArtHtml(f, 40)}
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center justify-between gap-1">
                      <span class="text-xs font-black text-white truncate">${esc(f.name)}</span>
                      <span class="adapt-planet-pill shrink-0">${planetSvg(f.planet, 13)} ${pt.name}</span>
                    </div>
                    <div class="flex items-center gap-1 mt-1 text-xs text-cyan-200" data-hand-ideology="${f.ideology}">${ideologyImgHtml(f.ideology, 15)} ${esc(ideo.name)}</div>
                    <div class="flex items-center justify-between gap-2 text-[10.5px] mt-1">
                      <span class="text-amber-200 whitespace-nowrap">登場 ${formatBundleHtml(f.debut)}</span>
                      <span class="px-1.5 py-0.5 rounded bg-emerald-950/85 border border-emerald-400/50 text-emerald-200 whitespace-nowrap shrink-0">支援 ${formatBundleHtml(f.support)}</span>
                    </div>
                  </div>
                </button>
              `;
            }).join('')}
          </div>
        ` : '<div class="text-xs text-slate-400">手牌已全數使用。</div>'}
      </details>
    `;
  } else {
    handHtml = `<div class="mt-2 text-[11px] text-slate-400">私人手牌：${player.hand.length} 張（隱藏資訊）</div>`;
  }

  return `
    <div>
      ${ideologyHtml}
      <details open>
        <summary class="cursor-pointer list-none flex items-center justify-between gap-1.5 mb-1.5">
          <span class="text-xs font-extrabold text-amber-300">▾ 已入盟陣營（${player.alliance.length}/3）</span>
          <div class="flex items-center gap-1.5">
            ${player.alliance.length ? `<button type="button" data-open-faction-gallery="alliance:${player.seat}" class="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-400/60 text-[10.5px] font-black text-amber-200 hover:bg-amber-400/35">🔍 全部能力</button>` : ''}
          </div>
        </summary>
        <div class="grid grid-cols-1 gap-1.5">${allianceHtml}</div>
      </details>
      ${handHtml}
    </div>
  `;
}

function renderTechTreeBlock(state, player, isInteractive) {
  const isLearner = state.soloScenario?.id === 'the_learner';
  const cols = isLearner ? [0,1,2].map(col=>({short:['左欄（骰1）','中欄（骰2）','右欄（骰3）'][col],ids:LEARNER_TECHS.filter(t=>t.col===col).sort((a,b)=>b.tier-a.tier).map(t=>t.id)})) : [
    { branch: '殖民工程', short: '殖民工程', ids: ['aegis_citadel', 'orbital_engineering', 'terraforming'] },
    { branch: '航行探索', short: '航行探索', ids: ['quantum_archive', 'deep_scanner', 'warp_drive'] },
    { branch: '星際軍工', short: '星際軍工', ids: ['dyson_ring', 'galactic_charter', 'ion_cannons'] },
  ];
  const factionTechs = TECHS.filter(t => t.factionId && player.alliance.includes(t.factionId));
  const shortEffect = {
    terraforming: '+1產能｜殖民荒蕪',
    orbital_engineering: '+1產能｜發展-2金',
    aegis_citadel: '+1聲望｜星港免佔領',
    warp_drive: '航程+1星系',
    deep_scanner: '+1發現｜探索+1發現',
    quantum_archive: '+1聲望｜2影響或1文物',
    ion_cannons: '+1軍力',
    galactic_charter: '+1產能 +1軍力',
    dyson_ring: '+2軍力',
  };

  const renderCell = (tid) => {
    const t = getTechById(tid);
    const owned = hasTech(player, t.id);
    const chk = isInteractive ? checkResearch(state, player.seat, t.id, 'standard') : { ok: false };
    const tierIcon = t.tier === 3 ? iconImgHtml('adv_tech', 13, '高階') : iconImgHtml('tech', 12, '基礎');
    const statusCls = owned ? 'is-owned' : chk.ok ? 'is-ready' : 'is-locked';
    return `
      <button type="button" class="aog-tech-cell ${statusCls}" data-inspect-tech="${t.id}" title="T${t.tier} ${esc(t.name)}：${esc(t.effectText)}">
        <div class="aog-tech-cell-head">
          <span class="inline-flex items-center gap-0.5 truncate">${tierIcon}<span class="truncate">${esc(t.name)}</span></span>
          <span class="text-[9px] shrink-0 ${owned ? 'text-emerald-300' : chk.ok ? 'text-amber-300' : 'text-slate-400'}">${owned ? '✓' : `T${t.tier}`}</span>
        </div>
        <div class="aog-tech-cell-body">
          <div class="flex items-center gap-1">
            <span class="aog-tech-slot" style="width:1.15rem;height:1.15rem;font-size:0.65rem">${owned ? '✓' : ''}</span>
            <span class="text-[9.5px] font-black text-slate-800">${t.advanced?'高階':'基礎'}</span>
          </div>
          <div class="text-[9.5px] font-bold text-slate-900 leading-tight">${annotateIconsHtml(shortEffect[t.id] || t.effectText)}</div>
          ${isLearner && state.soloScenario.zephrionTechs.includes(t.id) ? '<div class="text-[10px] font-bold text-rose-700">紅格：澤弗翁已研發</div>' : ''}
          ${t.factionId ? `<div class="text-[10px] text-slate-900 leading-relaxed">${esc(getFactionById(t.factionId).name)} · ${owned ? '✓ 已研發' : `1 AP ＋ ${formatBundleHtml(chk.stdCost || {credits:t.costCredits,research:t.costResearch})}，或 ${formatBundleHtml({research:t.altResearch})}`}<br>${owned ? '點擊查看科技效果' : chk.ok ? '點擊選擇付款並研發' : esc(chk.reason || '自己的行動回合可研發')}</div>` : ''}
        </div>
      </button>
    `;
  };

  if (isLearner) return `<div data-learner-tech-board class="space-y-1.5"><p class="text-xs text-cyan-200">學習者專屬科技 · 3欄×4階</p>${[0,1,2,3].map(row=>`<div class="aog-tech-grid-3x3">${cols.map(c=>renderCell(c.ids[row])).join('')}</div>`).join('')}</div>`;
  return `
    <div class="space-y-1.5">
      <div class="grid grid-cols-3 gap-1 text-center text-[10.5px] font-extrabold text-cyan-300">
        ${cols.map(c => `<div class="rounded bg-slate-950/75 border border-slate-700/60 py-0.5">${c.short}</div>`).join('')}
      </div>
      <div class="text-[10px] text-slate-300 text-center">由下往上研發；頂排只需任一相連箭頭之中排科技即可解鎖</div>
      <div class="aog-tech-grid-3x3">${cols.map(c => renderCell(c.ids[0])).join('')}</div>
      <div class="aog-tech-diag-row"><span>↑ ↖</span><span>↗ ↑ ↖</span><span>↗ ↑</span></div>
      <div class="aog-tech-grid-3x3">${cols.map(c => renderCell(c.ids[1])).join('')}</div>
      <div class="aog-tech-arrow-row"><span>▲</span><span>▲</span><span>▲</span></div>
      <div class="aog-tech-grid-3x3">${cols.map(c => renderCell(c.ids[2])).join('')}</div>
      <div class="pt-2 border-t border-slate-700" data-faction-techs>
        <h4 class="text-xs font-black text-cyan-200 mb-1">已入盟派系的專屬科技</h4>
        <p class="text-[11px] text-slate-300 mb-2">須另花 1 AP 與研發資源；點擊科技可查看費用並確認研發。</p>
        <div class="grid grid-cols-1 gap-2">${factionTechs.map(t => renderCell(t.id)).join('') || '<p class="text-xs text-slate-400">目前聯盟沒有專屬科技。</p>'}</div>
      </div>
    </div>
  `;
}

export function getPhaseLabel(state) {
  return ({production:'生產階段',action:'行動階段',war_conquer:'戰爭階段',war_summary:'戰爭階段',galactic_summary:'星際階段',draft:'開局選牌',finished:'終局結算'})[state.phase] || '行動階段';
}

export function getPhaseFinishOption(state) {
  const p=state.players[state.activePlayerIdx];
  const labels={production:'結束生產',action:'結束回合',war_summary:'結束戰爭',war_conquer:'結束佔領',galactic_summary:'結束星際'};
  const blocked=reason=>({type:null,label:labels[state.phase]||'結束階段',reason});
  if(!p||p.isAI||state.pendingHandoffPlayerIdx!=null)return blocked('請等待目前玩家完成回合。');
  if(state.pendingChoice){
    if(state.phase==='action'&&state.pendingChoice.type==='afterAction'&&state.pendingChoice.playerIdx===p.seat)return {type:'skip_faction_choice',label:'結束回合',reason:''};
    return blocked('請先完成目前待處理的角色效果。');
  }
  const type={production:'confirm_production',war_summary:'confirm_war',war_conquer:'war_skip',galactic_summary:'confirm_galactic'}[state.phase];
  return type?{type,label:labels[state.phase],reason:''}:blocked(state.phase==='action'?'請先執行本回合的主要行動。':'請先完成開局選牌。');
}

export function renderPhaseReportHtml(state) {
  const report = state.phaseReport;
  const row = (label,body) => `<div class="rounded-lg bg-slate-950/70 border border-slate-700 p-2 mb-2"><strong>${esc(label)}</strong><div class="mt-1 flex flex-wrap items-center gap-1.5">${body}</div></div>`;
  if (report?.type === 'production') {
    const gains = report.items.map(it=>row(it.name,`${iconImgHtml('ap',16,'行動點')} +${it.ap}${it.bonusAp ? `（黃金時代 +${it.bonusAp}）` : ''} · ${iconImgHtml('credits',16,'金幣')} 生產 +${it.creditGain}（持有上限 12） · ${iconImgHtml('industry',16,'生產力')} ${it.industryDecayed ? '−1' : '0，不再下降'}${esc(it.extraNote||'')}`)).join('');
    const effects = state.log.filter(l=>l.round===state.round&&l.text.includes('生產結束派系能力')).map(l=>row(l.actor,annotateIconsHtml(l.text))).join('');
    const pending=state.productionAbilitiesPending===state.round;
    const aggression=pending?state.players.filter(p=>p.alliance.includes('z-qhikeox')).map(p=>row('待結算 · 高度侵略',`${esc(p.name)}：確認結束生產時，讓每位對手各失去 1 艘手邊戰艦。`)).join(''):'';
    return gains+effects+aggression+`<p>${pending?'基本生產已完成；按「結束生產」或確認完成時結算生產結束能力。':'生產已結算。'}進入行動階段後，在自己的回合招募。</p>`;
  }
  if (report?.type === 'war') {
    return report.ranked.map((r,i)=>row(`#${i+1} ${r.name}`,`${iconImgHtml('fleet',16,'艦隊')} ${r.fleet} · ${iconImgHtml('power',16,'軍力')} ${r.power} · ${iconImgHtml('prestige',16,'聲望')} +${r.reward||0}`)).join('')+
      row('佔領結果',esc(report.conquerNote || (state.phase==='war_conquer' ? `${report.winnerName} 為唯一霸主，請選擇佔領目標或放棄佔領。` : '本輪沒有佔領星球。')))+
      state.log.filter(l=>l.round===state.round&&l.actor==='戰爭階段').map(l=>row('戰爭獎勵',annotateIconsHtml(l.text))).join('');
  }
  if (report?.type === 'galactic') {
    const golden = report.goldenAges?.length ? report.goldenAges.map(g=>row(`🌟 黃金時代：${g.contractName}`,`合約已翻面為無限格。${(g.returns||[]).map(p=>`${esc(p.name)} ${iconImgHtml('ap',16,'行動點')} +${p.ap} ${esc(p.detail||'')}`).join('；')}`)).join('') : row('黃金時代','本紀元沒有觸發新的黃金時代。');
    return (report.completedRound===1?row('戰爭','第 1 紀元跳過戰爭階段。'):'')+golden+
      row('貿易方塊轉移',(report.transferred||[]).map(t=>`${esc(t.from)} → ${esc(t.to)} +${t.count}`).join('；')||'沒有方塊轉移。')+
      row('戰艦留存',(report.retired||[]).map(r=>`${esc(r.name)} 退役 ${r.lost} 艘，留存上限 ${r.keepLimit}`).join('；')||'沒有戰艦退役。')+
      row('星域推進',report.revealedSystem?`🚀 推進至第 ${report.revealedSystem.fleetPos} 星系，揭露 ${esc(report.revealedSystem.code)} ${esc(report.revealedSystem.name)}`:'沒有揭露新星系。')+
      row('下紀元順位',(report.nextTurnOrder||[]).map((p,i)=>`${i+1}. ${esc(p.name)} ${iconImgHtml('prestige',14,'聲望')} ${p.prestige}`).join(' → '));
  }
  if (state.phase==='action') {
    const p=state.players[state.activePlayerIdx];
    return row(p.name,`${iconImgHtml('ap',16,'行動點')} 剩餘 ${p.ap} · ${p.freeCardUsedThisTurn?'本回合已使用人物卡':'本回合尚未使用人物卡'} · ${state.pendingChoice?.type==='afterAction'?'主要行動已完成':'尚待主要行動'}`)+
      state.log.filter(l=>l.round===state.round&&l.actor===p.name).slice(0,3).map(l=>row('近期行動',annotateIconsHtml(l.text))).join('');
  }
  return '<p>依目前階段選擇可執行的操作。</p>';
}

function renderNineActionBoard(state, viewerIdx, isActiveHuman) {
  const canAct = isActiveHuman && state.phase === 'action' && state.players[viewerIdx].ap > 0 && !state.pendingChoice;
  let colCount = 0, upgCount = 0, expCount = 0, techCount = 0, tradeCount = 0;
  if (canAct) {
    for (let s = 0; s < state.systems.length; s++) {
      const sys = state.systems[s];
      if (!sys.revealed) continue;
      for (let pi = 0; pi < sys.planets.length; pi++) {
        if (checkColonize(state, viewerIdx, s, pi).ok) colCount++;
        if (checkUpgrade(state, viewerIdx, s, pi).ok) upgCount++;
      }
      for (let ai = 0; ai < sys.anomalies.length; ai++) {
        if (checkExplore(state, viewerIdx, s, ai).ok) expCount++;
      }
    }
    techCount = getActiveTechList(state).filter(t => checkResearch(state, viewerIdx, t.id, 'standard').ok).length;
    tradeCount = state.activeContracts.filter(cid => checkTrade(state, viewerIdx, cid).ok).length;
  }
  const mfgOk = canAct && checkManufacture(state, viewerIdx).ok;
  const retOk = canAct && checkRetrieve(state, viewerIdx).ok;
  const nomOk = canAct && checkNominate(state, viewerIdx).ok;

  const items = [
    { id: 'colonize',    name: '殖民', stripe: '#22c55e', ready: colCount > 0,   badge: colCount > 0 ? `${colCount}星` : '不可', sub: `${iconImgHtml('credits', 14, '金幣')}依僅殖民數` },
    { id: 'upgrade',     name: '發展', stripe: '#eab308', ready: upgCount > 0,   badge: upgCount > 0 ? `${upgCount}星` : '不可', sub: `${iconImgHtml('credits', 14, '金幣')}7 發展` },
    { id: 'explore',     name: '探索', stripe: '#ef4444', ready: expCount > 0,   badge: expCount > 0 ? `${expCount}點` : '不可', sub: `${iconImgHtml('fleet', 14, '艦隊')}1 探異象` },
    { id: 'research',    name: '研發', stripe: '#38bdf8', ready: techCount > 0,  badge: techCount > 0 ? `${techCount}項` : '不可', sub: `${iconImgHtml('tech', 14, '科技')}放大九宮格` },
    { id: 'trade',       name: '貿易', stripe: '#3b82f6', ready: tradeCount > 0, badge: tradeCount > 0 ? `${tradeCount}約` : '不可', sub: `執行貿易合約` },
    { id: 'manufacture', name: '製造', stripe: '#f97316', ready: mfgOk,          badge: mfgOk ? '可執行' : '不可', sub: `${iconImgHtml('credits', 14, '金幣')}2/艘➜多艘` },
    { id: 'retrieve',    name: '考古', stripe: '#10b981', ready: retOk,          badge: retOk ? '可執行' : '不可', sub: `${iconImgHtml('credits', 14, '金幣')}3${iconImgHtml('research', 14, '發現')}1➜${iconImgHtml('relics', 14, '文物')}1` },
    { id: 'nominate',    name: '提名', stripe: '#a855f7', ready: nomOk,          badge: nomOk ? '可執行' : '不可', sub: `${iconImgHtml('influence', 14, '影響')}3➜${iconImgHtml('prestige', 14, '聲望')}3~4` },
    { id: 'supply',      name: '拾荒', stripe: '#78716c', ready: canAct,         badge: canAct ? '免費' : '不可', sub: `1 AP ➜${iconImgHtml('credits',14,'金幣')}1` },
  ];

  return `
    <details class="panel rounded-xl p-2.5 ${canAct ? '' : 'actions-locked'}" id="nine-action-board" ${canAct ? 'open' : ''}>
      <summary class="flex items-center justify-between gap-2 mb-2 cursor-pointer">
        <h3 class="text-xs font-black text-amber-300 m-0">九大行動選擇（每回合選 1 項，消耗 1 AP）</h3>
        <span class="text-[11px] font-bold text-emerald-300">${canAct ? `可用 AP：${state.players[viewerIdx].ap}` : '待機中'}</span>
      </summary>
      <div class="aog-nine-grid">
        ${items.map(it => `
          <button type="button" class="aog-nine-btn ${it.ready ? 'is-ready' : 'is-dim'}" data-nine-action="${it.id}" ${canAct ? '' : 'disabled'}>
            <div class="flex items-center justify-between gap-1 w-full">
              <span class="aog-action-pill" style="--pill-stripe:${it.stripe};font-size:0.95rem;padding:0.16rem 0.52rem;letter-spacing:0.04em">${it.name}</span>
              <span class="text-xs font-black px-1.5 py-0.5 rounded ${it.ready ? 'bg-emerald-700 text-white' : 'bg-stone-700/70 text-stone-200'}">${it.badge}</span>
            </div>
            <div class="text-[12.5px] font-bold text-stone-900 flex items-center gap-1 flex-wrap leading-snug mt-0.5">${it.sub}</div>
          </button>
        `).join('')}
      </div>
    </details>
  `;
}

function renderGalacticCongressBoard(state, viewerIdx, isActiveHuman, defaultOpen = false) {
  const slots = state.congressSlots || [];
  const pCount = state.players.length;
  const occupiedCount = slots.filter(s => s.owner !== null).length;
  return `
    <details id="section-congress-board" class="panel rounded-xl p-2.5" ${defaultOpen ? 'open' : ''}>
          
      <summary class="cursor-pointer list-none flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="aog-action-pill" style="--pill-stripe:#a855f7">銀河議會 · 提名</span>
          <span class="text-xs font-extrabold text-amber-200 inline-flex items-center gap-1">
            ×${iconImgHtml('influence', 14, '影響力')}3
          </span>
        </div>
        <span class="text-xs text-slate-300">已佔 ${occupiedCount}/${slots.filter(s => pCount >= s.minPlayers).length} 席 · 展開／收合 ▾</span>
      </summary>
      <div class="mt-2.5">
      <div class="grid grid-cols-5 gap-1.5">
        ${slots.map(s => {
          const lockedByCount = pCount < s.minPlayers;
          const owner = s.owner !== null ? state.players[s.owner] : null;
          const chk = (!lockedByCount && !owner && isActiveHuman && state.phase === 'action')
            ? checkNominate(state, viewerIdx, s.index)
            : { ok: false };
          return `
            <button type="button" data-inspect-congress="${s.index}"
              class="rounded-xl p-2 flex flex-col items-center justify-between gap-1 border text-center transition ${
                lockedByCount
                  ? 'bg-slate-950/60 border-slate-800 opacity-45 cursor-not-allowed'
                  : owner
                    ? 'bg-slate-900/90 border-slate-600'
                    : chk.ok
                      ? 'bg-gradient-to-b from-amber-100/90 to-amber-200/80 border-emerald-400 text-slate-900 shadow cursor-pointer hover:scale-[1.03]'
                      : 'bg-gradient-to-b from-stone-200/80 to-stone-300/75 border-amber-700/45 text-slate-900 opacity-80 cursor-pointer'
              }">
              <span class="text-[9.5px] font-black ${lockedByCount ? 'text-slate-400' : owner ? 'text-slate-300' : 'text-stone-700'}">
                ${s.minPlayers > 1 ? `${s.minPlayers}+` : '常駐'}
              </span>
              <div class="w-8 h-8 rounded-lg flex items-center justify-center border ${
                lockedByCount
                  ? 'bg-slate-800 border-slate-700 text-slate-500 text-xs'
                  : owner
                    ? 'border-white/50 shadow'
                    : 'bg-purple-400/45 border-purple-700/50 text-purple-950 text-sm'
              }" style="${owner ? `background:${owner.colorHex}` : ''}">
                ${lockedByCount ? '✕' : owner ? '■' : '🤝'}
              </div>
              <span class="text-[10px] font-black ${owner || lockedByCount ? 'text-slate-300' : 'text-stone-700'}">▾</span>
              <div class="inline-flex items-center gap-0.5 font-black text-xs ${owner || lockedByCount ? 'text-amber-200' : 'text-purple-950'}">
                ${iconImgHtml('prestige', 15, '聲望')}<span>${s.reward}</span>
              </div>
            </button>
          `;
        }).join('')}
      </div>
      </div>
    </details>
  `;
}

function renderTradeContractsBlock(state, viewerIdx, isActiveHuman) {
  const stripeColors = ['#f97316', '#22c55e', '#3b82f6', '#a855f7', '#eab308'];
  return `
    <div class="grid grid-cols-3 gap-1.5">
      ${state.activeContracts.map((cid, idx) => {
        const c = getContractById(cid);
        const chk = isActiveHuman && state.phase === 'action' ? checkTrade(state, viewerIdx, cid) : { ok: false };
        const stripe = stripeColors[idx % stripeColors.length];
        return `
          <button type="button" class="aog-trade-tile aog-trade-tile-mini ${chk.ok ? '' : 'is-locked'}" data-inspect-trade="${cid}">
            <div class="flex items-center justify-between gap-1">
              <span class="aog-action-pill" style="--pill-stripe:${stripe}">${esc(c.name.slice(0, 4))}</span>
              ${chk.ok ? '<span class="w-2 h-2 rounded-full bg-emerald-600 shrink-0" title="可執行"></span>' : ''}
            </div>
            <div class="aog-trade-tray">
              <div class="text-[11px] font-extrabold text-rose-800 flex items-center gap-1 flex-wrap">
                <span class="text-rose-700 font-black">×</span>${formatBundleHtml(c.cost)}
              </div>
              <div class="text-[11px] font-black text-slate-900 flex items-center gap-1 flex-wrap">
                <span class="text-emerald-800">➜</span>${formatBundleHtml(c.gain)}
              </div>
              ${(() => {
                const slot = state.tradeSlots ? state.tradeSlots[idx] : null;
                if (!slot) return '';
                const transferMeta = [
                  { label: '← 製造轉移', key: 'manufacture' },
                  { label: '← 考古轉移', key: 'retrieve' },
                  { label: '← 拾荒轉移', key: 'supply' },
                ][idx] || { label: '', key: '' };
                const pendingCnt = (state.pendingTransferCubes && transferMeta.key) ? (state.pendingTransferCubes[transferMeta.key]?.length || 0) : 0;
                if (slot.isInfinite) {
                  return '<div class="mt-1 pt-1 border-t border-amber-900/20 flex items-center justify-between text-[10px] font-black text-amber-900"><span>🌟 黃金時代 ∞</span></div>';
                }
                const cubesHtml = Array.from({ length: slot.capacity }, (_, ci) => {
                  const seat = slot.cubes[ci];
                  const srcLbl = slot.cubeSources?.[ci] || '貿易';
                  if (seat !== undefined) {
                    const owner = state.players[seat] || {name:state.soloScenario?.bot?.name || '劇本對手',colorHex:'#fb7185'};
                    return `<span class="inline-block w-3 h-3 rounded-sm border border-black/40" style="background:${owner.colorHex}" title="${esc(owner.name)}（${srcLbl}）"></span>`;
                  }
                  return '<span class="inline-block w-3 h-3 rounded-sm bg-stone-400/50 border border-stone-700/40"></span>';
                }).join('');
                return `<div class="mt-1 pt-1 border-t border-amber-900/20 flex flex-wrap items-center justify-between gap-1 text-[10px] font-bold text-stone-800">
                  <span class="inline-flex items-center gap-1">${cubesHtml} <span>${slot.cubes.length}/${slot.capacity}</span></span>
                  <span class="text-[9.5px] px-1 rounded bg-amber-900/15 text-amber-950 font-black whitespace-nowrap">${transferMeta.label}${pendingCnt > 0 ? `(+${pendingCnt})` : ''}</span>
                </div>`;
              })()}
            </div>
          </button>
        `;
      }).join('')}
    </div>
  `;
}

export function renderLogList(state) {
  return `
    <ol class="space-y-1.5 max-h-64 overflow-y-auto pr-1 text-xs m-0 p-0 list-none">
      ${state.log.map(item => `
        <li class="rounded-lg bg-slate-950/75 border border-slate-800/90 px-2.5 py-1.5 leading-snug ${item.impact ? 'impact-log-entry' : ''}">
          <div class="flex items-center justify-between gap-2 mb-0.5">
            <span class="font-extrabold" style="color:${item.colorHex}">${esc(item.actor)}</span>
            <span class="text-[10px] text-slate-400">${item.round ? `第 ${item.round} 紀元` : '開局'}</span>
          </div>
          ${item.impact ? `<div class="impact-log-label">⚠ ${esc(item.impact.title)}</div>` : ''}
          <div class="text-slate-200">${esc(item.text)}</div>
        </li>
      `).join('')}
    </ol>
  `;
}

// --- Main Board Render ---

export function renderGameBoard(container, state, uiState, handlers) {
  const finishOption=getPhaseFinishOption(state);
  if (state.phase === 'finished') {
    renderGameOverView(container, state, handlers);
    return;
  }

  const activeP = state.players[state.activePlayerIdx];
  const isHandoffLocked = state.pendingHandoffPlayerIdx !== null;
  const isActiveHuman = !activeP.isAI && !isHandoffLocked;

  // Determine whose perspective we show in the main player area:
  // If active is human (and not locked), show activeP; if AI is acting, show lastHumanViewerIdx (public/own) or activeP public info
  const viewerIdx = isActiveHuman
    ? activeP.seat
    : (state.lastHumanViewerIdx >= 0 ? state.lastHumanViewerIdx : 0);
  const viewerP = state.players[viewerIdx];
  const showViewerPrivateHand = !isHandoffLocked && !viewerP.isAI && (state.players.filter(p => !p.isAI).length === 1 || activeP.seat === viewerIdx);

  // Inspected player in right sidebar (wide mode)
  let inspectSeat = uiState.inspectedSeat;
  if (inspectSeat === null || inspectSeat === undefined || inspectSeat >= state.players.length) {
    const other = state.players.find(p => p.seat !== viewerIdx);
    inspectSeat = other ? other.seat : 0;
  }
  const inspectedP = state.players[inspectSeat];

  const otherPlayers = state.players.filter(p => p.seat !== viewerIdx);
  const liveScores = computeScoring(state);
  const viewerScore = liveScores.find(r => r.seat === viewerP.seat)?.total ?? 0;

  // Draft Banner if in draft phase (Step 1: 7-card Mulligan up to 3 discards -> Step 2: Pick 1 Chief)
  const mulliganSet = uiState.mulliganSelection || [];
  const draftBanner = state.phase === 'draft' ? `
    <div class="panel-elevated rounded-xl p-3 border-amber-400/60">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div class="text-xs font-extrabold text-amber-300">
            開局準備（${state.players.filter(p => p.draftDone).length}/${state.players.length} 已完成）
            ${!activeP.isAI ? (!activeP.mulliganDone ? ' · 步驟 1/2：重調手牌' : ' · 步驟 2/2：選定首席陣營') : ''}
          </div>
          <div class="text-sm font-bold text-white mt-0.5">
            ${activeP.isAI
              ? `🤖 ${esc(activeP.name)}（${AI_DIFFICULTIES[activeP.difficulty].name}）正在進行開局重調與選首席…`
              : (!activeP.mulliganDone
                ? `「${esc(activeP.name)}」已抽 7 張：可勾選最多 3 張棄牌重抽（已選 ${mulliganSet.length}/3），點卡面可先預覽！`
                : `請「${esc(activeP.name)}」從 7 張手牌中點擊 1 張確認成為首席陣營（餘 6 張留作手牌）！`)}
          </div>
        </div>
        ${isActiveHuman ? `
          <div class="flex flex-wrap gap-2 shrink-0">
            <button id="btn-open-draft-advisor" type="button" class="btn-advisor-chip rounded-lg px-3 py-2 text-xs font-bold">✧ 戰略顧問</button>
            <button id="btn-preview-draft" type="button" class="btn-secondary rounded-lg px-3.5 py-2 text-xs">${!activeP.mulliganDone ? '🃏 瀏覽全部能力並勾選棄換' : '🃏 瀏覽全部能力並選首席'}</button>
            ${!activeP.mulliganDone ? `<button id="btn-confirm-mulligan" type="button" class="btn-primary rounded-lg px-3.5 py-2 text-xs">
              ${mulliganSet.length > 0 ? `棄置 ${mulliganSet.length} 張並補滿 7 張` : '不棄牌，直接選首席'}
            </button>` : ''}
          </div>
        ` : ''}
      </div>
      ${isActiveHuman ? `
        <div class="draft-selection-grid grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3" aria-label="左右滑動選擇開局角色">
          ${activeP.hand.map(fid => {
            const f = getFactionById(fid);
            const ideo = IDEOLOGIES[f.ideology];
            const pt = PLANET_TYPES[f.planet];
            const isMarked = mulliganSet.includes(fid);
            if (!activeP.mulliganDone) {
              return `
                <div class="game-card flex items-center gap-2.5 ${isMarked ? 'border-rose-400 bg-rose-950/45' : 'border-amber-400/45'}">
                  <button type="button" class="flex items-center gap-2.5 min-w-0 flex-1 text-left bg-transparent border-0 p-0 cursor-pointer" data-inspect-faction="hand:${activeP.seat}:${fid}">
                    ${factionArtHtml(f, 48)}
                    <div class="min-w-0 flex-1">
                      <div class="text-xs font-black text-white truncate">${esc(f.name)}</div>
                      <div class="flex flex-wrap items-center gap-1 mt-0.5">
                        <span class="text-[11px] text-cyan-200">${ideologyImgHtml(f.ideology, 14)} ${ideo.name}</span>
                        <span class="adapt-planet-pill">${planetSvg(f.planet, 13)} ${pt.name}</span>
                      </div>
                      <div class="text-[10.5px] text-amber-200 mt-0.5">登場：${formatBundle(f.debut)}</div>
                    </div>
                  </button>
                  <button type="button" data-toggle-mulligan="${fid}"
                    class="px-2.5 py-1.5 rounded-lg text-[11px] font-black shrink-0 border ${isMarked ? 'bg-rose-500 text-white border-rose-300' : 'bg-slate-900 text-slate-200 border-slate-600'}">
                    ${isMarked ? '✓ 棄換' : '換掉'}
                  </button>
                </div>
              `;
            }
            return `
              <button type="button" class="game-card flex items-center gap-2.5 border-amber-400/45" data-inspect-faction="draft:${activeP.seat}:${fid}">
                ${factionArtHtml(f, 52)}
                <div class="min-w-0 flex-1">
                  <div class="flex items-center justify-between gap-1">
                    <span class="text-sm font-black text-white">${esc(f.name)}</span>
                    <span class="text-[11px] font-bold text-amber-300">點卡預覽</span>
                  </div>
                  <div class="flex flex-wrap items-center gap-1.5 mt-1"><span class="text-xs text-cyan-200">${ideologyImgHtml(f.ideology, 15)} ${ideo.name}</span><span class="adapt-planet-pill">${planetSvg(f.planet, 15)} 適應星球：${pt.name}</span></div>
                  <div class="text-[11px] text-slate-300 mt-0.5">登場：${formatBundle(f.debut)}</div>
                </div>
              </button>
            `;
          }).join('')}
        </div>
      ` : ''}
    </div>
  ` : '';

  // AI acting status bar
  const aiStatusBar = activeP.isAI ? `
    <div class="ai-thinking-badge rounded-xl px-3 py-2 bg-cyan-950/90 border border-cyan-400/65 flex items-center justify-between gap-2">
      <div class="flex items-center gap-2 min-w-0">
        <span class="seat-dot" style="background:${activeP.colorHex};color:${activeP.colorHex}"></span>
        <span class="text-xs sm:text-sm font-extrabold text-cyan-200 truncate">
          🤖 目前行動：${esc(activeP.name)}（AI · ${AI_DIFFICULTIES[activeP.difficulty].name}）思考決策中…
        </span>
      </div>
      <span class="text-[11px] font-bold text-amber-300 shrink-0">AP ${activeP.ap}/3</span>
    </div>
  ` : '';

  // Mobile expandable tabs (Factions / Tech / Standings)
  const mTab = uiState.mobileTab || 'factions';

  const vCounts = getPlayerOutpostCounts(state, viewerP.seat);
  const desktopTopHudHtml = `
    <section class="desktop-top-hud" aria-label="我方資源狀態列">
      <div class="flex items-center gap-3 min-w-0">
        <div class="flex items-center gap-2 shrink-0">
          <span class="seat-dot" style="background:${viewerP.colorHex};color:${viewerP.colorHex}"></span>
          <span class="text-sm font-black text-white whitespace-nowrap">${esc(viewerP.name)}</span>
          <span class="text-xs font-bold text-slate-300 whitespace-nowrap">
            ${state.phase === 'draft' ? '開局選陣營' : `第 ${state.round}/${state.totalRounds} 紀元`} · 據點 ${vCounts.outposts} · 星港 ${vCounts.starports}
          </span>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" data-inspect-resource="prestige" class="vp-total-badge cursor-pointer" title="查看即時戰績與聲望軌">
            ${iconImgHtml("prestige", 15, "聲望")} <span>聲望</span> <strong class="tabular-nums text-sm">${viewerP.prestige}</strong>
          </button>
          <button type="button" data-inspect-resource="ap" class="px-2 py-1 rounded-lg bg-amber-400/20 border border-amber-400/60 text-xs font-black text-amber-200 cursor-pointer">
            ${iconImgHtml("ap", 13, "AP")} AP ${viewerP.ap}${viewerP.ap > 3 ? " 🌟" : ""}
          </button>
          <button type="button" data-open-war-modal="1" class="px-2 py-1 rounded-lg bg-rose-500/25 border border-rose-400/65 text-xs font-black text-rose-200 cursor-pointer hover:bg-rose-500/40">
            ⚔️ 戰爭
          </button>
        </div>
      </div>
      <div class="flex items-center gap-1.5 flex-wrap">
        ${renderResourcePills(viewerP, true, true, ['prestige'])}
      </div>
    </section>
  `;

  container.innerHTML = `
    <div class="game-grid">
      <!-- LEFT COLUMN (Pinned Top-Left Player Resources + Factions + Collapsible Tech) -->
      <aside class="col-sticky left-col-wrap flex flex-col gap-2">
        <section class="panel rounded-xl p-2.5 mobile-sticky-hud" id="player-hud-card">
          <div class="flex items-center justify-between gap-2 mb-1.5">
            <div class="flex items-center gap-1.5 min-w-0">
              <span class="seat-dot" style="background:${viewerP.colorHex};color:${viewerP.colorHex}"></span>
              <span class="text-sm font-black text-white truncate">${esc(viewerP.name)}</span>
            </div>
            <span class="text-[11px] font-bold text-slate-300 shrink-0">
              ${state.phase === 'draft' ? '開局' : `R${state.round}/${state.totalRounds}`} · 據點${vCounts.outposts} 星港${vCounts.starports}
            </span>
          </div>
          <div class="flex items-center gap-1.5 mb-2">
            <button type="button" data-inspect-resource="prestige" class="vp-total-badge flex-1 justify-center cursor-pointer active:scale-95 transition" title="查看即時戰績與聲望軌">
              ${iconImgHtml("prestige", 15, "聲望")} <span>聲望</span> <strong class="tabular-nums text-sm">${viewerP.prestige}</strong>
            </button>
            <button type="button" data-inspect-resource="ap" class="px-2.5 py-1 rounded-lg bg-amber-400/20 border border-amber-400/60 text-xs font-black text-amber-200 shrink-0 cursor-pointer hover:border-amber-300">
              ${iconImgHtml("ap", 13, "AP")} AP ${viewerP.ap}${viewerP.ap > 3 ? " 🌟" : ""}
            </button>

          </div>
          ${renderResourcePills(viewerP, true, true, ['prestige'])}
          <div class="compact-only hud-quick-dock" aria-label="快捷功能列">
            <button type="button" data-dock-open="actions" class="hud-dock-btn">🎯 九大行動</button>
            <button type="button" data-dock-open="mycards" class="hud-dock-btn">🃏 我方角色</button>
            <button type="button" data-dock-open="tech" class="hud-dock-btn">⬡ 科技九宮</button>
            <button type="button" data-dock-open="opponents" class="hud-dock-btn">👥 敵方動態</button>
            <button type="button" data-dock-open="trade" class="hud-dock-btn">🤝 貿易合約</button>
            <button type="button" data-dock-open="congress" class="hud-dock-btn">🏛️ 議會提名</button>
            <button type="button" data-dock-open="abilities" class="hud-dock-btn">🃏 使用能力</button>
            <button type="button" data-dock-open="log" class="hud-dock-btn">📜 遊玩紀錄</button>
          </div>
          <div id="action-compass" class="action-compass-entry mt-2" aria-label="${getPhaseLabel(state)}固定入口">
            <button id="official-choices-button" type="button" data-dock-open="free" class="vp-total-badge compass-small-btn justify-center" title="查看目前階段摘要與可執行操作">🧭 ${getPhaseLabel(state)}${state.pendingChoice ? ' · 待處理' : ''}</button>
            <button id="btn-finish-phase" type="button" class="btn-secondary phase-finish-btn" ${finishOption.type?'':'disabled'} title="${esc(finishOption.reason||finishOption.label)}">${esc(finishOption.label)}</button>
            <div class="compass-rounds" aria-label="紀元進度">${[1,2,3,4,5].map(r=>`<span class="${r===(state.phaseReport?.type==='galactic'?state.phaseReport.completedRound:state.round)?'is-current':''}">R${r}</span>`).join('')}</div>
          </div>
        </section>


        <!-- Desktop-only Left Column Factions & Tech -->
        <section class="wide-only panel rounded-xl p-3">
          <h3 class="text-xs font-black text-cyan-200 mb-2">我方已招募角色能力</h3>
          ${renderAllianceAbilitiesOverviewHtml(state, viewerIdx, 'self')}
          ${renderPlayerFactionsBlock(state, viewerP, showViewerPrivateHand, isActiveHuman)}
        </section>

        <section id="section-tech-tree-wide" class="wide-only panel rounded-xl p-2.5">
          <button type="button" data-open-tech-modal="${viewerP.seat}" class="w-full flex items-center justify-between gap-2 bg-transparent border-0 p-0 cursor-pointer text-left">
            <span class="text-xs font-extrabold text-amber-300">⬡ 星際科技樹（${viewerP.techs.length}/${state.soloScenario?.id === 'the_learner' ? 12 : 9 + TECHS.filter(t => t.factionId && viewerP.alliance.includes(t.factionId)).length}）</span>
            <span class="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/60 text-[11px] text-sky-200 font-bold">🔍 放大九宮格</span>
          </button>
          <div class="mt-2">${renderTechTreeBlock(state, viewerP, isActiveHuman && state.phase === 'action')}</div>
        </section>
      </aside>

      <!-- CENTER COLUMN (Phase Stepper, Pause Panels, Galaxy Map, Trade Contracts) -->
      <main class="min-w-0 flex flex-col gap-2.5">
        ${aiStatusBar}
        ${draftBanner}
        ${state.soloScenario ? renderSoloScenarioPanelHtml(state, isActiveHuman) : ''}

        <section id="section-galaxy-map" class="panel rounded-xl p-2.5">
          <div class="flex items-center justify-between gap-2 mb-2">
            <h2 class="text-sm font-black text-white m-0">星系航路圖（${state.systems.length} 星系）</h2>
            <span class="text-[11px] font-bold px-2 py-0.5 rounded bg-indigo-950 border border-indigo-400/40 text-cyan-200">
              航程：${getReachableMaxIndex(state, viewerIdx) === 0 ? '第 1 星系' : `第 1–${getReachableMaxIndex(state, viewerIdx) + 1} 星系`}${hasTech(viewerP, 'warp_drive') ? '（含曲速）' : ''}
            </span>
          </div>
          <div class="galaxy-scroll" id="galaxy-strip">
            ${state.systems.map(sys => renderSystemCard(state, sys, viewerIdx, isActiveHuman)).join('')}
          </div>
        </section>

        ${renderNineActionBoard(state, viewerIdx, isActiveHuman)}

        <div class="wide-bottom-split flex flex-col gap-2">
          <section id="section-trade-board" class="panel rounded-xl p-2.5">
            <div class="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
              <h3 class="text-xs font-extrabold text-amber-300 m-0">星際貿易合約（點卡放大看黃金時代）</h3>
              <button type="button" id="btn-inspect-supply"
                ${isActiveHuman && state.phase === 'action' && activeP.ap > 0 ? '' : 'disabled'}
                class="btn-secondary rounded-lg px-2 py-1 text-[11px] font-extrabold border-cyan-400/50 text-cyan-200">
                ⚡ 拾荒
              </button>
            </div>
            ${renderTradeContractsBlock(state, viewerIdx, isActiveHuman)}
          </section>

          ${renderGalacticCongressBoard(state, viewerIdx, isActiveHuman, document.body.classList.contains("layout-wide"))}
        </div>

        <!-- Mobile-only Collapsible Player Panel (Factions / Tech / Standings) -->
        <details id="section-mobile-tabs" class="compact-only panel rounded-xl p-2.5" ${uiState.mobilePanelOpen ? 'open' : ''}>
          <summary class="cursor-pointer list-none flex items-center justify-between gap-2">
            <span class="text-xs font-extrabold text-amber-300">🃏 角色卡（手牌 ${viewerP.hand.length}）／⬡ 科技樹（${viewerP.techs.length}/${state.soloScenario?.id === 'the_learner' ? 12 : 9 + TECHS.filter(t => t.factionId && viewerP.alliance.includes(t.factionId)).length}）</span>
            <span class="text-xs text-slate-300">展開／收合 ▾</span>
          </summary>
          <div class="mt-2.5">
            <div class="flex gap-1.5 mb-3">
              <button type="button" data-mobile-tab="factions" class="flex-1 py-1.5 rounded-lg text-xs font-extrabold ${mTab === 'factions' ? 'btn-primary' : 'btn-secondary'}">陣營（${viewerP.alliance.length}/3）</button>
              <button type="button" data-mobile-tab="tech" class="flex-1 py-1.5 rounded-lg text-xs font-extrabold ${mTab === 'tech' ? 'btn-primary' : 'btn-secondary'}">科技（${viewerP.techs.length}/${state.soloScenario?.id === 'the_learner' ? 12 : 9 + TECHS.filter(t => t.factionId && viewerP.alliance.includes(t.factionId)).length}）</button>
              <button type="button" data-dock-open="abilities" class="flex-1 btn-secondary py-1.5 rounded-lg text-xs font-extrabold">🃏 使用能力</button>
            </div>
            ${mTab === 'factions'
              ? `<h3 class="text-xs font-black text-cyan-200 mb-2">我方已招募角色能力</h3>${renderAllianceAbilitiesOverviewHtml(state, viewerIdx, 'self')}${renderPlayerFactionsBlock(state, viewerP, showViewerPrivateHand, isActiveHuman)}`
              : mTab === 'tech'
                ? renderTechTreeBlock(state, viewerP, isActiveHuman && state.phase === 'action')
                : renderLiveStandingsTable(state)}
          </div>
        </details>

        <!-- Mobile-only Collapsible Battle Log -->
        <details class="compact-only panel rounded-xl p-2.5" ${uiState.mobileLogOpen ? 'open' : ''} id="mobile-log-details">
          <summary class="cursor-pointer list-none flex items-center justify-between gap-2">
            <span class="text-xs font-extrabold text-amber-300">📜 本局對戰紀錄（共 ${state.log.length} 筆）</span>
            <span class="text-xs text-slate-300">展開／收合 ▾</span>
          </summary>
          <div class="mt-2.5">${renderLogList(state)}</div>
        </details>
      </main>

      <!-- RIGHT COLUMN (Prestige/War Summary, Opponent Info, Collapsible Standings & Log) -->
      <aside class="wide-only col-sticky flex flex-col gap-2">
        <section class="panel rounded-xl p-2.5 flex flex-col gap-2">
          <div class="flex items-center justify-between gap-1">
            <button type="button" data-inspect-resource="prestige" class="inline-flex items-center gap-1 text-xs font-extrabold text-purple-300 bg-transparent border-0 p-0 cursor-pointer" title="查看即時戰績與聲望軌">
              ${iconImgHtml('prestige', 14, '聲望')} 聲望軌
            </button>
            <div class="flex items-center gap-0.5 text-[10px] font-bold">
              ${[1,2,3,4,5].map(r => `
                <span class="px-1 py-0.5 rounded ${state.round === r ? 'bg-amber-400 text-slate-950 font-black' : state.round > r ? 'bg-slate-800 text-slate-400' : 'bg-slate-900 text-slate-300 border border-slate-700'}">R${r}${r >= 2 ? '⚔' : ''}</span>
              `).join('')}
            </div>
          </div>
          <div class="flex flex-wrap gap-1">
            ${[...state.players].sort((a,b) => b.prestige - a.prestige || a.seat - b.seat).map(p => `
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-slate-950/85 border" style="border-color:${p.colorBorder};color:${p.colorHex}">
                <span class="seat-dot" style="width:0.45rem;height:0.45rem;background:${p.colorHex};color:${p.colorHex}"></span>
                <span>${esc(p.name.slice(0, 5))}</span>
                <strong class="text-white tabular-nums">${p.prestige}</strong>
              </span>
            `).join('')}
          </div>
          ${(() => {
            const warRank = getWarRanking(state);
            const leader = warRank[0];
            return `

            `;
          })()}
        </section>
        <details id="desktop-enemy-activity" class="panel rounded-xl p-2.5" aria-label="敵方動態側欄" ${uiState.enemyActivityOpen !== false ? 'open' : ''}>
          <summary class="cursor-pointer list-none flex items-center justify-between gap-2"><span class="text-sm font-black text-cyan-200">👥 敵方動態</span><span class="text-[10px] text-slate-400">展開／收合 ▾</span></summary>
          <button type="button" data-dock-open="opponents" class="btn-secondary rounded-lg px-2 py-1 mt-2 text-xs">🔍 放大查看敵方動態</button>
          ${getEnemyActivityRows(state,viewerIdx).map(row=>`<section class="enemy-activity-section"><h4 class="text-xs font-black text-amber-200 mb-2">${esc(row.label)}</h4><div class="text-xs text-slate-200 leading-relaxed">${row.html}</div></section>`).join('')}
          <button type="button" data-open-war-modal class="btn-secondary w-full rounded-lg px-3 py-2 text-xs">⚔️ 戰爭規則與戰力詳解</button>
        </details>

        <button type="button" data-dock-open="abilities" class="btn-secondary rounded-xl px-3 py-2 text-xs font-black">🃏 使用能力</button>

        <details class="panel rounded-xl p-2.5">
          <summary class="cursor-pointer list-none flex items-center justify-between">
            <span class="text-xs font-extrabold text-amber-300">▾ 對戰紀錄（共 ${state.log.length} 筆）</span>
            <span class="text-[10px] text-slate-400">展開／收合</span>
          </summary>
          <div class="mt-2">${renderLogList(state)}</div>
        </details>
      </aside>
    </div>
  `;

  // Bind board events
  container.querySelector('#btn-finish-phase')?.addEventListener('click', () => handlers.onFinishPhase?.());
  container.querySelector('#desktop-enemy-activity')?.addEventListener('toggle', e => handlers.onEnemyActivityToggle?.(e.target.open));
  container.querySelector('#mobile-others-details')?.addEventListener('toggle', e => {
    handlers.onMobileOthersToggle(e.target.open);
  });
  container.querySelector('#section-mobile-tabs')?.addEventListener('toggle', e => {
    handlers.onMobilePanelToggle(e.target.open);
  });
  container.querySelector('#mobile-log-details')?.addEventListener('toggle', e => {
    handlers.onMobileLogToggle(e.target.open);
  });
  container.querySelectorAll('[data-solo-action]').forEach(btn => {
    btn.addEventListener('click', () => handlers.onSoloAction?.(btn.dataset.soloAction));
  });
  container.querySelectorAll('[data-solo-trade]').forEach(btn => {
    btn.addEventListener('click', () => handlers.onSoloTrade?.(Number(btn.dataset.soloTrade)));
  });
  container.querySelectorAll('[data-dock-open]').forEach(btn => {
    btn.addEventListener('click', () => handlers.onDockOpen(btn.dataset.dockOpen));
  });
  container.querySelectorAll('[data-mobile-tab]').forEach(btn => {
    btn.addEventListener('click', () => handlers.onMobileTab(btn.dataset.mobileTab));
  });
  container.querySelectorAll('[data-inspect-seat]').forEach(btn => {
    btn.addEventListener('click', () => handlers.onInspectSeat(Number(btn.dataset.inspectSeat)));
  });
  container.querySelectorAll('[data-war-planet]').forEach(btn=>btn.addEventListener('click',()=>{const [si,pi]=btn.dataset.warPlanet.split(':').map(Number);handlers.onInspectPlanet(si,pi);}));
  container.querySelectorAll('[data-control-planet]').forEach(btn=>btn.addEventListener('click',()=>{const [si,pi]=btn.dataset.controlPlanet.split(':').map(Number);handlers.onInspectPlanet(si,pi);}));
  container.querySelectorAll('[data-inspect-planet]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [s, p] = btn.dataset.inspectPlanet.split(':').map(Number);
      handlers.onInspectPlanet(s, p);
    });
  });
  container.querySelectorAll('[data-inspect-anomaly]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [s, a] = btn.dataset.inspectAnomaly.split(':').map(Number);
      handlers.onInspectAnomaly(s, a);
    });
  });
  container.querySelectorAll('[data-inspect-system-back]').forEach(el => {
    el.addEventListener('click', () => handlers.onInspectSystemBack(Number(el.dataset.inspectSystemBack)));
  });
  container.querySelectorAll('[data-inspect-faction]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [ctx, seatStr, fid] = btn.dataset.inspectFaction.split(':');
      handlers.onInspectFaction(ctx, Number(seatStr), fid);
    });
  });
  container.querySelectorAll('[data-inspect-tech]').forEach(btn => {
    btn.addEventListener('click', () => handlers.onInspectTech(btn.dataset.inspectTech));
  });
  container.querySelectorAll('[data-inspect-congress]').forEach(btn => {
    btn.addEventListener('click', () => handlers.onInspectCongress(Number(btn.dataset.inspectCongress)));
  });
  container.querySelectorAll('[data-inspect-trade]').forEach(btn => {
    btn.addEventListener('click', () => handlers.onInspectTrade(btn.dataset.inspectTrade));
  });
  container.querySelector('#btn-inspect-supply')?.addEventListener('click', handlers.onInspectSupply);
  container.querySelectorAll('[data-toggle-mulligan]').forEach(btn => {
    btn.addEventListener('click', () => handlers.onToggleMulligan(btn.dataset.toggleMulligan));
  });
  container.querySelector('#btn-confirm-mulligan')?.addEventListener('click', handlers.onConfirmMulligan);
  container.querySelector('#btn-preview-draft')?.addEventListener('click', handlers.onPreviewDraft);
  container.querySelector('#btn-open-draft-advisor')?.addEventListener('click', () => handlers.onOpenDraftAdvisor?.());
  container.querySelector('#btn-open-solo-advisor')?.addEventListener('click', () => handlers.onOpenSoloAdvisor?.());
  container.querySelectorAll('[data-inspect-resource]').forEach(btn => {
    btn.addEventListener('click', () => handlers.onInspectResource(btn.dataset.inspectResource));
  });
  container.querySelector('#btn-war-preview')?.addEventListener('click', handlers.onWarPreview);
  container.querySelectorAll('[data-open-war-modal]').forEach(btn => {
    btn.addEventListener('click', handlers.onWarPreview);
  });
  container.querySelectorAll('[data-war-conquer]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [s, p] = btn.dataset.warConquer.split(':').map(Number);
      handlers.onWarConquer(s, p);
    });
  });
  container.querySelector('#btn-war-skip')?.addEventListener('click', handlers.onWarSkip);
  container.querySelectorAll('[data-nine-action]').forEach(btn => {
    btn.addEventListener('click', () => handlers.onNineAction(btn.dataset.nineAction));
  });
  container.querySelector('#btn-confirm-production')?.addEventListener('click', () => handlers.onConfirmProduction?.());
  container.querySelector('#btn-confirm-war')?.addEventListener('click', () => handlers.onConfirmWar?.());
  container.querySelector('#btn-confirm-galactic')?.addEventListener('click', () => handlers.onConfirmGalactic?.());
  container.querySelectorAll('[data-open-tech-modal]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      handlers.onOpenTechModal?.(Number(btn.dataset.openTechModal));
    });
  });
  container.querySelectorAll('[data-open-faction-gallery]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const [scope, seatStr] = btn.dataset.openFactionGallery.split(':');
      handlers.onOpenFactionGallery?.(scope, Number(seatStr));
    });
  });
}

export function renderLiveStandingsTable(state) {
  const rows = computeScoring(state);
  return `
    <div class="overflow-x-auto">
      <table class="w-full text-xs border-collapse">
        <thead>
          <tr class="text-slate-400 border-b border-slate-700/80 text-left">
            <th class="py-1 pr-2">玩家</th>
            <th class="py-1 px-1 text-right">★聲望</th>
            <th class="py-1 px-1 text-right">據/港</th>
            <th class="py-1 px-1 text-right">◆文物</th>
            <th class="py-1 pl-1 text-right text-amber-300">估分</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(r => `
            <tr class="border-b border-slate-800/70">
              <td class="py-1.5 pr-2 font-bold text-white whitespace-nowrap">
                <span class="seat-dot mr-1" style="width:0.5rem;height:0.5rem;background:${r.colorHex};color:${r.colorHex}"></span>${esc(r.name.slice(0, 7))}
              </td>
              <td class="py-1.5 px-1 text-right tabular-nums text-amber-200">${r.prestigePts}</td>
              <td class="py-1.5 px-1 text-right tabular-nums text-cyan-200">${r.outposts}/${r.starports}</td>
              <td class="py-1.5 px-1 text-right tabular-nums text-pink-300">${r.relics}</td>
              <td class="py-1.5 pl-1 text-right tabular-nums font-black text-amber-300">${r.total}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

// --- End-Game Scoring View ---

export function renderGameOverView(container, state, handlers) {
  const rows = state.winnerSummary || computeScoring(state);
  const champ = rows[0];

  container.innerHTML = `
    <div class="max-w-3xl mx-auto py-3 space-y-4">
      ${state.soloScenario?.outcome ? `
        <div class="panel-elevated rounded-2xl p-5 text-center ${state.soloScenario.outcome.won ? 'border-emerald-400/75' : 'border-rose-400/75'}">
          <div class="text-xs font-extrabold text-cyan-300 tracking-widest">單人劇本 ${state.soloScenario.number} · ${esc(state.soloScenario.name)}</div>
          <h2 class="font-sci text-2xl sm:text-3xl font-black mt-1 mb-2 ${state.soloScenario.outcome.won ? 'text-emerald-300' : 'text-rose-300'}">
            ${state.soloScenario.outcome.won ? '🏆 劇本挑戰成功！' : '💥 劇本挑戰失敗'}
          </h2>
          <p class="text-sm text-slate-200 m-0">${esc(state.soloScenario.outcome.reason)}</p>
          <div class="flex flex-wrap justify-center gap-2 mt-3">
            ${(state.soloScenario.outcome.checks || []).map(c => `<span class="px-2.5 py-1 rounded-lg text-xs font-bold border ${c.ok ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-rose-500/20 border-rose-400 text-rose-200'}">${c.ok ? '✓' : '✕'} ${esc(c.label)}（${esc(c.detail)}）</span>`).join('')}
          </div>
          <div class="flex flex-wrap justify-center gap-2.5 mt-4">
            <button id="btn-new-match-over" type="button" class="btn-primary rounded-xl px-5 py-2.5 text-sm">返回首頁選擇其他劇本</button>
            <button id="btn-rematch-over" type="button" class="btn-secondary rounded-xl px-4 py-2.5 text-sm">再挑戰一次此劇本</button>
          </div>
        </div>
      ` : `
        <div class="panel-elevated rounded-2xl p-5 text-center border-amber-400/65">
          <div class="text-xs font-extrabold text-cyan-300 tracking-widest">五紀元終局結算</div>
          <h2 class="font-sci metallic-title text-2xl sm:text-3xl font-black mt-1 mb-2">
            🏆 冠軍：${esc(champ.name)}
          </h2>
          <p class="text-sm text-slate-200 m-0">
            以總分 <strong class="text-amber-300 text-lg">${champ.total} 分</strong>（聲望 ${champ.prestigePts}、星港 ${champ.starports}、據點 ${champ.outposts}）稱霸星環！
          </p>
          <div class="flex flex-wrap justify-center gap-2.5 mt-4">
            <button id="btn-new-match-over" type="button" class="btn-primary rounded-xl px-5 py-2.5 text-sm">開啟新自訂對局</button>
            <button id="btn-rematch-over" type="button" class="btn-secondary rounded-xl px-4 py-2.5 text-sm">原班人馬再戰一局</button>
          </div>
        </div>
      `}

      <div class="panel rounded-2xl p-4 overflow-x-auto">
        <h3 class="text-sm font-black text-amber-300 mt-0 mb-3">對局結算明細（${rows.length} 位玩家）</h3>
        <table class="w-full text-xs sm:text-sm border-collapse min-w-[520px]">
          <thead>
            <tr class="text-slate-400 border-b border-slate-700 text-left">
              <th class="py-2 pr-2">名次／玩家</th>
              <th class="py-2 px-1.5 text-right">★聲望</th>
              <th class="py-2 px-1.5 text-right">據點(×1)</th>
              <th class="py-2 px-1.5 text-right">星港(×2)</th>
              <th class="py-2 px-1.5 text-right">◆文物(×1)</th>
              <th class="py-2 px-1.5 text-right">科技分</th>
              <th class="py-2 px-1.5 text-right">意識形態加分</th>
              <th class="py-2 pl-2 text-right text-amber-300">總分</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map(r => `
              <tr class="border-b border-slate-800/80 ${r.rank === 1 ? 'bg-amber-400/10' : ''}">
                <td class="py-2.5 pr-2 font-bold text-white">
                  <span class="inline-block w-5 text-amber-300 font-black">#${r.rank}</span>
                  <span class="seat-dot mr-1.5" style="background:${r.colorHex};color:${r.colorHex}"></span>
                  ${esc(r.name)}
                  ${r.isAI ? `<span class="text-[10px] text-slate-400 ml-1">AI·${AI_DIFFICULTIES[r.difficulty].name}</span>` : ''}
                  <div class="text-[10px] text-slate-400 pl-6">意識形態：${esc(r.ideologyLabel)}${r.factionBonusPts ? `（含陣營額外 +${r.factionBonusPts}）` : ''}</div>
                </td>
                <td class="py-2.5 px-1.5 text-right tabular-nums">${r.prestigePts}</td>
                <td class="py-2.5 px-1.5 text-right tabular-nums">${r.outpostPts} <span class="text-[10px] text-slate-400">(${r.outposts})</span></td>
                <td class="py-2.5 px-1.5 text-right tabular-nums">${r.starportPts} <span class="text-[10px] text-slate-400">(${r.starports})</span></td>
                <td class="py-2.5 px-1.5 text-right tabular-nums">${r.relicPts} <span class="text-[10px] text-slate-400">(${r.relics})</span></td>
                <td class="py-2.5 px-1.5 text-right tabular-nums">${r.techPts} <span class="text-[10px] text-slate-400">(${r.techCount})</span></td>
                <td class="py-2.5 px-1.5 text-right tabular-nums text-cyan-300">+${r.ideologyPts + r.factionBonusPts}</td>
                <td class="py-2.5 pl-2 text-right tabular-nums font-black text-base text-amber-300">${r.total}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>

      <div class="panel rounded-2xl p-4">
        <h3 class="text-sm font-black text-amber-300 mt-0 mb-2">完整對戰紀錄</h3>
        ${renderLogList(state)}
      </div>
    </div>
  `;

  container.querySelector('#btn-new-match-over')?.addEventListener('click', handlers.onNewSetup);
  container.querySelector('#btn-rematch-over')?.addEventListener('click', handlers.onRematch);
}

// --- Card Detail Inspection Modal ---

export function renderDetailModal(modalEl, content) {
  modalEl.onclick = null;
  modalEl.classList.remove('hidden');
  const isCompactCardMode = !!content.fullCardHtml;

  modalEl.innerHTML = `
    <div class="modal-card selectable-text ${isCompactCardMode ? 'max-w-[400px] p-3.5' : ''}" role="dialog" aria-modal="true" aria-label="${esc(content.title)}">
      <div class="detail-modal-header flex items-center justify-between gap-2 mb-2.5">
        <div class="flex items-center gap-2.5 min-w-0">
          ${!isCompactCardMode ? (content.visualHtml || '') : ''}
          <div class="min-w-0">
            <div class="text-[11px] font-bold text-cyan-300">${esc(content.subtitle || '')}</div>
            <h3 class="text-base sm:text-lg font-black text-white m-0 leading-tight truncate">${esc(content.title)}</h3>
          </div>
        </div>
        <div class="detail-modal-tools flex items-center gap-1.5 shrink-0">
          ${content.onBack ? `<button id="btn-back-detail-modal" data-modal-back type="button" class="btn-secondary rounded-lg px-2.5 py-1.5 text-xs">↩ ${esc(content.backLabel || '返回上一層')}</button>` : ''}
          ${content.zoomArt ? `<button id="btn-zoom-modal-art" type="button" class="btn-secondary rounded-lg px-2.5 py-1.5 text-xs text-amber-200 border-amber-400/50">🔍 放大詳情</button>` : ''}
          <button id="btn-close-detail-modal" type="button" class="btn-secondary rounded-lg px-2.5 py-1.5 text-xs" aria-label="關閉預覽">✕ 關閉</button>
        </div>
      </div>

      ${content.cardNavigation ? `<nav class="faction-carousel-nav" aria-label="角色切換"><button type="button" id="faction-card-prev" class="btn-secondary rounded-lg px-3 py-2" ${content.cardNavigation.index===0?'disabled':''} aria-label="前一張角色">上一張</button><span aria-live="polite">${content.cardNavigation.index+1} / ${content.cardNavigation.total} · 左右滑動</span><button type="button" id="faction-card-next" class="btn-secondary rounded-lg px-3 py-2" ${content.cardNavigation.index===content.cardNavigation.total-1?'disabled':''} aria-label="下一張角色">下一張</button></nav>` : ''}
      ${isCompactCardMode ? `
        <div class="full-card-preview mx-auto mb-3 cursor-zoom-in" id="btn-zoom-inline-card" tabindex="0" role="button" aria-label="點擊放大圖卡；左右滑動切換角色" title="點擊放大圖片並顯示完整文字說明">
          ${content.fullCardHtml}
        </div>
      ` : `
        <div class="space-y-2.5 text-sm text-slate-200 leading-relaxed">
          ${content.rows.map(r => `
            <div class="rounded-xl bg-slate-950/75 border border-slate-800 px-3 py-2">
              <div class="text-[11px] font-extrabold text-amber-300 mb-0.5">${esc(r.label)}</div>
              <div class="text-xs sm:text-sm text-slate-100 leading-relaxed">${r.html || annotateIconsHtml(r.text)}</div>
            </div>
          `).join('')}
        </div>
      `}

      ${content.unavailableReason ? `
        <div class="rounded-xl bg-rose-950/70 border border-rose-500/60 px-3 py-2 text-xs text-rose-200 font-bold mt-2">
          ⚠ 目前不可執行：${esc(content.unavailableReason)}
        </div>
      ` : ''}

      <div class="flex flex-col gap-2 mt-3 pt-2.5 border-t border-slate-800">
        ${(content.actions || []).map((act, idx) => `
          <button type="button" data-modal-action="${idx}" ${act.disabled ? 'disabled' : ''}
            class="${act.primary ? 'btn-primary' : 'btn-cyan'} rounded-xl py-2.5 px-4 text-sm w-full inline-flex items-center justify-center gap-1 flex-wrap">
            ${act.html || esc(act.label)}
          </button>
        `).join('')}
        <button id="btn-cancel-detail-modal" type="button" class="btn-secondary rounded-xl py-2 px-4 text-xs w-full">
          ${content.onBack ? '↩ ' + esc(content.backLabel || '返回上一層') : content.actions && content.actions.length ? '取消（不扣資源）' : '返回盤面'}
        </button>
      </div>
    </div>
  `;

  modalEl.querySelector('#faction-card-prev')?.addEventListener('click',()=>{if(content.cardNavigation.index>0)content.cardNavigation.onPrevious();});
  modalEl.querySelector('#faction-card-next')?.addEventListener('click',()=>{if(content.cardNavigation.index<content.cardNavigation.total-1)content.cardNavigation.onNext();});
  modalEl.querySelector('#btn-close-detail-modal')?.addEventListener('click', content.onClose);
  modalEl.querySelector('#btn-cancel-detail-modal')?.addEventListener('click', content.onBack || content.onClose);
  modalEl.querySelector('#btn-back-detail-modal')?.addEventListener('click', content.onBack);
  if (content.zoomArt) {
    modalEl.querySelector('#btn-zoom-modal-art')?.addEventListener('click', () => openArtZoomModal(content.zoomArt));
    const card=modalEl.querySelector('#btn-zoom-inline-card');
    let touchStart=null,swiped=false;
    const move=direction=>{const n=content.cardNavigation;if(!n)return; if(direction<0&&n.index>0)n.onPrevious();if(direction>0&&n.index<n.total-1)n.onNext();};
    card?.addEventListener('touchstart',e=>{const t=e.touches[0];touchStart={x:t.clientX,y:t.clientY};swiped=false;},{passive:true});
    card?.addEventListener('touchend',e=>{if(!touchStart)return;const t=e.changedTouches[0],dx=t.clientX-touchStart.x,dy=t.clientY-touchStart.y;touchStart=null;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.3){e.preventDefault();swiped=true;move(dx<0?1:-1);}},{passive:false});
    card?.addEventListener('click',()=>{if(swiped){swiped=false;return;}openArtZoomModal(content.zoomArt);});
    card?.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(e.key==='ArrowLeft'?-1:1);}if(e.key==='Enter'||e.key===' '){e.preventDefault();openArtZoomModal(content.zoomArt);}});

  }
  modalEl.addEventListener('click', e => {
    if (e.target === modalEl) content.onClose();
  }, { once: true });
  modalEl.querySelectorAll('[data-modal-action]').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.modalAction);
      const act = content.actions[idx];
      if (act && !act.disabled && act.run) act.run();
    });
  });
}

// --- Hotseat Handoff Overlay ---

export function renderHandoffOverlay(overlayEl, state, onConfirm) {
  if (!state || state.pendingHandoffPlayerIdx === null || state.phase === 'finished') {
    overlayEl.classList.add('hidden');
    overlayEl.innerHTML = '';
    return;
  }
  const p = state.players[state.pendingHandoffPlayerIdx];
  const phaseText = state.phase === 'draft' ? '開局選陣營階段' : `第 ${state.round}/${state.totalRounds} 紀元 · 行動階段`;
  overlayEl.classList.remove('hidden');
  overlayEl.innerHTML = `
    <div class="panel-elevated rounded-2xl p-6 max-w-md w-full text-center border-amber-400/60">
      <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-700 text-xs font-bold text-slate-300 mb-3">
        <span>🔒 同機隱私保護交接畫面</span>
      </div>
      <div class="flex items-center justify-center gap-2.5 mb-2">
        <span class="seat-dot" style="width:1rem;height:1rem;background:${p.colorHex};color:${p.colorHex}"></span>
        <h2 class="text-2xl font-black text-white m-0">${esc(p.name)}</h2>
      </div>
      <p class="text-sm text-cyan-200 font-bold mb-1">${phaseText}</p>
      <p class="text-xs text-slate-300 mb-5">其他玩家的手牌已隱藏。請確認裝置已交給「${esc(p.name)}」，再點擊下方按鈕顯示手牌並開始回合。</p>
      <button id="btn-confirm-handoff" type="button" class="btn-primary rounded-xl py-3 px-6 text-base w-full">
        確認接手並顯示手牌
      </button>
    </div>
  `;
  overlayEl.querySelector('#btn-confirm-handoff')?.addEventListener('click', onConfirm);
}

// --- Rules Tutorial & Searchable Faction/Tech Codex Modal ---

export function renderRulesCodexModal(modalEl, onClose, initialTab = 'rules') {
  let tab = initialTab;
  let query = '';

  function draw() {
    const q = query.trim().toLowerCase();
    const filteredFactions = FACTIONS.filter(f =>
      !q || f.name.toLowerCase().includes(q) || f.en.toLowerCase().includes(q) ||
      f.abilityText.toLowerCase().includes(q) || IDEOLOGIES[f.ideology].name.includes(q) ||
      PLANET_TYPES[f.planet].name.includes(q)
    );

    modalEl.classList.remove('hidden');
    modalEl.innerHTML = `
      <div class="modal-card selectable-text max-w-2xl" role="dialog" aria-modal="true" aria-label="繁中規則教學與圖鑑">
        <div class="flex items-center justify-between gap-2 mb-3">
          <h3 class="text-lg font-black text-amber-300 m-0">📖 Age of Galaxy｜銀河開拓史 · 繁中教學與圖鑑</h3>
          <button id="btn-close-rules" type="button" class="btn-secondary rounded-lg px-3 py-1.5 text-xs">✕ 關閉</button>
        </div>

        <div class="flex gap-2 mb-3">
          <button type="button" data-rtab="rules" class="flex-1 py-2 rounded-lg text-xs font-extrabold ${tab === 'rules' ? 'btn-primary' : 'btn-secondary'}">簡明規則</button>
          <button type="button" data-rtab="icons" class="flex-1 py-2 rounded-lg text-xs font-extrabold ${tab === 'icons' ? 'btn-primary' : 'btn-secondary'}">圖示說明</button>
          <button type="button" data-rtab="factions" class="flex-1 py-2 rounded-lg text-xs font-extrabold ${tab === 'factions' ? 'btn-primary' : 'btn-secondary'}">陣營圖鑑（45）</button>
          <button type="button" data-rtab="techs" class="flex-1 py-2 rounded-lg text-xs font-extrabold ${tab === 'techs' ? 'btn-primary' : 'btn-secondary'}">科技圖鑑（9＋16）</button>
        </div>

        <p class="text-sm text-cyan-200 mb-3"><a class="underline" href="../age-of-galaxy-guide/" target="_blank" rel="noopener">完整規則與角色圖鑑</a></p>
        ${tab === 'rules' ? `
          <div class="space-y-3 text-sm text-slate-200 leading-relaxed">
          <p>開局抽 7 張、可重抽最多 3 張，再選首席派系。初始金錢、軍力、發現、影響力與戰艦為 0；生產力為 3，再領首席登場與入盟獎勵。</p>
          <p>每輪領 3 行動點，依生產力領金錢，生產力減 1（最低 0），最後同時結算生產能力。每次主要行動前後可執行自由行動，並打 1 張派系卡；按「結束此回合」交棒。</p>
          <p>殖民費用等於行動前自己的僅殖民星球數；不計已發展星球。艦隊所在星系及左邊可抵達；曲速引擎再延伸右方 1 張。荒蕪只能以行星改造解鎖。</p>
          <p>發展基本 7 金錢：得 1 聲望，另選 1 影響力或「1 金錢＋1 生產力」。製造每艘 2 金錢，手邊最多 5 艘；考古每件 3 金錢與 1 發現，可一次取多件。拾荒得 1 金錢。派系與科技減費另計。</p>
          <p>所有派系專屬科技都屬高階：入盟後須另外花 1 AP 與「3 金錢＋1 發現」或「2 發現」研發。金錢上限 12，軍力與生產力上限 12。每張卡的兩項能力均可點擊查看。</p>
          <p>終局：聲望每點 1 分、僅殖民每顆 1 分、已發展每顆 2 分、文物每件 1 分；再依聯盟主要意識形態與已研發銀河網絡加分。科技本身不直接給分。主要理念依多數，並列最多時無主要理念；指定理念另計。</p>
          <a class="underline text-cyan-200" href="../age-of-galaxy-guide/" target="_blank" rel="noopener">完整圖解規則與版本說明</a></div>
        ` : tab === 'icons' ? `
          <div class="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
            <div>
              <h4 class="text-xs font-black text-amber-300 mt-0 mb-2">官方資源與系統圖示（10 項）</h4>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                ${[
                  ['credits', '金幣', '建造據點、升級星港、研發科技與貿易之主要貨幣（上限 12）。'],
                  ['industry', '產能／生產力', '每輪整備階段產出等量金幣（上限 12）。'],
                  ['research', '發現（科技點）', '用於研發科技與執行文物考古合約。'],
                  ['influence', '影響力', '用於外交合約與提升聲望。'],
                  ['fleet', '艦隊／戰艦', '用於探索星雲異象，並計入第 2–4 紀元艦隊檢閱（手邊上限 5）。'],
                  ['power', '軍力', '決定艦隊檢閱戰力與戰後可保留之艦隊上限（上限 10）。'],
                  ['prestige', '聲望', '直接計為終局分數（1 點 = 1 分），亦為平手決勝依據。'],
                  ['relics', '文物', '古代星環遺物，終局每件值 1 分。'],
                  ['ap', '行動點（AP）', '每輪整備階段領取 3 顆，每執行 1 次主要行動消耗 1 顆。'],
                  ['tech', '星際科技', '解鎖永久被動加成、航程延伸與終局高分（共通 9 項＋派系專屬）。'],
                ].map(([key, title, desc]) => `
                  <div class="rounded-xl bg-slate-950/80 border border-slate-800 p-2.5 flex items-center gap-2.5">
                    <div class="w-10 h-10 rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center shrink-0">
                      ${iconImgHtml(key, 28, title)}
                    </div>
                    <div class="min-w-0 text-xs">
                      <div class="font-black text-white">${title}</div>
                      <div class="text-slate-300 text-[11px] leading-snug mt-0.5">${desc}</div>
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>
            <div>
              <h4 class="text-xs font-black text-amber-300 mt-0 mb-2">五大派系意識形態標誌</h4>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                ${Object.values(IDEOLOGIES).map(idObj => `
                  <div class="rounded-xl bg-slate-950/80 border border-slate-800 p-2 flex items-center gap-2.5 text-xs">
                    ${ideologyImgHtml(idObj.id, 34)}
                    <div class="min-w-0">
                      <div class="font-black text-white">${idObj.name}</div>
                      <div class="text-[11px] text-cyan-200">${idObj.scoringText}</div>
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>
            <div>
              <h4 class="text-xs font-black text-cyan-300 mt-0 mb-2">六大星球地形與適應機制</h4>
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                ${Object.values(PLANET_TYPES).map(pt => `
                  <div class="rounded-xl bg-slate-950/80 border border-slate-800 p-2 flex items-center gap-2 text-xs">
                    ${planetSvg(pt.id, 26)}
                    <div class="min-w-0">
                      <div class="font-black text-white">${pt.name}</div>
                      <div class="text-[10px] text-slate-400">${pt.id === 'barren' ? '需行星改造或專屬能力' : '需結盟或棄手牌適應方可殖民'}</div>
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        ` : tab === 'factions' ? `
          <div>
            <input id="codex-search" type="text" value="${esc(query)}" placeholder="搜尋陣營名稱、意識形態（科學/工業/文化/軍事/外交）或星球…"
              class="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white mb-2.5 focus:outline-none focus:border-cyan-400" />
            <div class="space-y-2 max-h-96 overflow-y-auto pr-1">
              ${filteredFactions.map(f => {
                const id = IDEOLOGIES[f.ideology];
                const pt = PLANET_TYPES[f.planet];
                return `
                  <div class="rounded-xl bg-slate-950/80 border border-slate-800 p-2.5 flex gap-2.5 items-start">
                    ${factionArtHtml(f, 48)}
                    <div class="min-w-0 flex-1 text-xs">
                      <div class="font-black text-white">${esc(f.name)} <span class="text-slate-400 font-normal">${esc(f.en)}</span></div>
                      <div class="flex flex-wrap items-center gap-1.5 mt-1">
                        <span class="text-cyan-300">${ideologyImgHtml(f.ideology, 15)} ${id.name}（${annotateIconsHtml(id.scoringText)}）</span>
                        <span class="adapt-planet-pill">${planetSvg(f.planet, 14)} 適應星球：${pt.name}</span>
                      </div>
                      <div class="text-amber-200 mt-0.5">登場：${formatBundle(f.debut)} ｜ 支援：${formatBundle(f.support)}</div>
                      <div class="text-slate-200 mt-1"><strong>${esc(f.abilityName)}</strong>（${esc(f.trigger)}）：${annotateIconsHtml(f.abilityText)}</div><div class="text-slate-200 mt-1"><strong>${esc(f.abilities[1][0])}</strong>（${esc(f.abilities[1][1])}）：${annotateIconsHtml(f.abilities[1][2])}</div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        ` : `
          <div class="space-y-2 max-h-96 overflow-y-auto pr-1 text-xs">
            ${TECHS.map(t => `
              <div class="rounded-xl bg-slate-950/80 border border-slate-800 p-2.5">
                <div class="flex items-center justify-between">
                  <span class="font-black text-white">[${t.branch} · T${t.tier}] ${esc(t.name)}</span>
                  <span class="font-bold text-amber-300">終局 ${t.vp} 分</span>
                </div>
                <div class="text-slate-400 mt-0.5">費用：◈${t.costCredits}${t.costResearch ? ` + ⬡${t.costResearch}` : ''}（或 ⬡${t.altResearch} 發現） · 前置：${t.prereq ? getTechById(t.prereq).name : '無'}</div>
                <div class="text-cyan-200 mt-1">${annotateIconsHtml(t.effectText)}</div>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    `;

    modalEl.querySelector('#btn-close-rules')?.addEventListener('click', onClose);
    modalEl.querySelectorAll('[data-rtab]').forEach(btn => {
      btn.addEventListener('click', () => {
        tab = btn.dataset.rtab;
        draw();
      });
    });
    const inp = modalEl.querySelector('#codex-search');
    if (inp) {
      inp.addEventListener('input', e => {
        query = e.target.value;
        draw();
        const nextInp = modalEl.querySelector('#codex-search');
        if (nextInp) {
          nextInp.focus();
          nextInp.setSelectionRange(query.length, query.length);
        }
      });
    }
  }

  draw();
}

export function openArtZoomModal({ src, title, subtitle, accent, faction, detailRows }) {
  const ov = document.getElementById('card-zoom-overlay');
  if (!ov) return;
  ov.classList.remove('hidden');
  ov.innerHTML = `
    <div class="w-full max-w-md max-h-[92dvh] overflow-y-auto flex flex-col items-center gap-3 p-1 selectable-text" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="w-full flex items-center justify-between gap-2 text-amber-200 px-1">
        <div class="min-w-0">
          <div class="text-base font-black text-white truncate">${esc(title)}</div>
          <div class="text-xs text-cyan-300 truncate">${esc(subtitle)}</div>
        </div>
        <button id="btn-close-art-zoom" type="button" class="btn-secondary rounded-lg px-3 py-1.5 text-xs shrink-0">↩ 返回角色詳情</button>
      </div>
      <div class="full-card-preview shrink-0">
        ${faction ? renderOfficialFactionCardHtml(faction) : `
          <div class="w-full aspect-[3/4] rounded-2xl overflow-hidden border-2 shadow-2xl bg-slate-950 relative" style="border-color:${accent || '#f5c563'}">
            <img src="${src}" alt="${esc(title)}" class="w-full h-full object-cover object-top" />
          </div>
        `}
      </div>
      ${detailRows && detailRows.length ? `
        <div class="w-full space-y-2 text-left">
          ${detailRows.map(r => `
            <div class="rounded-xl bg-slate-950/90 border border-slate-700/80 px-3 py-2">
              <div class="text-[11px] font-extrabold text-amber-300 mb-0.5">${esc(r.label)}</div>
              <div class="text-xs sm:text-sm text-slate-100 leading-relaxed">${r.html || annotateIconsHtml(r.text)}</div>
            </div>
          `).join('')}
        </div>
      ` : ''}
      <p class="text-[11px] text-slate-400 m-0 pb-2">點擊背景或按 Escape 返回上一層角色詳情</p>
    </div>
  `;
  const closeZoom = () => ov.classList.add('hidden');
  ov.querySelector('#btn-close-art-zoom')?.addEventListener('click', closeZoom);
  ov.addEventListener('click', e => {
    if (e.target === ov) closeZoom();
  }, { once: true });
}

export function renderHistoryModal(modalEl, historyList, onClose, onClear) {
  modalEl.classList.remove('hidden');
  const total = historyList.length;
  const humanWins = historyList.filter(h => !h.winnerIsAI).length;
  const bestScore = total ? Math.max(...historyList.map(h => h.winnerScore || 0)) : 0;

  modalEl.innerHTML = `
    <div class="modal-card selectable-text max-w-xl" role="dialog" aria-modal="true" aria-label="玩家對戰紀錄">
      <div class="flex items-center justify-between gap-2 mb-3">
        <h3 class="text-lg font-black text-amber-300 m-0">🏆 玩家對戰紀錄</h3>
        <button id="btn-close-history" type="button" class="btn-secondary rounded-lg px-3 py-1.5 text-xs">✕ 關閉</button>
      </div>

      <div class="grid grid-cols-3 gap-2 mb-3 text-center">
        <div class="rounded-xl bg-slate-950/80 border border-slate-800 p-2.5">
          <div class="text-[11px] text-slate-400">完成場次</div>
          <div class="text-xl font-black text-white tabular-nums">${total}</div>
        </div>
        <div class="rounded-xl bg-slate-950/80 border border-slate-800 p-2.5">
          <div class="text-[11px] text-slate-400">真人勝場</div>
          <div class="text-xl font-black text-cyan-300 tabular-nums">${humanWins}</div>
        </div>
        <div class="rounded-xl bg-slate-950/80 border border-slate-800 p-2.5">
          <div class="text-[11px] text-slate-400">歷史最高分</div>
          <div class="text-xl font-black text-amber-300 tabular-nums">${bestScore}</div>
        </div>
      </div>

      ${total === 0 ? `
        <div class="rounded-xl bg-slate-950/75 border border-slate-800 p-6 text-center text-xs text-slate-400">
          尚未有已完賽的玩家紀錄。完成一場 4 紀元對局後，將自動保存名次、分數與對局模式。
        </div>
      ` : `
        <div class="space-y-2 max-h-80 overflow-y-auto pr-1">
          ${historyList.map(h => `
            <div class="rounded-xl bg-slate-950/85 border border-slate-800 p-2.5 text-xs">
              <div class="flex items-center justify-between gap-2 mb-1">
                <span class="font-black text-amber-300">🏆 ${esc(h.winnerName)}（${h.winnerScore} 分）</span>
                <span class="text-[10px] text-slate-400">${esc(h.modeLabel)} · ${esc(h.finishedAt)}</span>
              </div>
              <div class="flex flex-wrap gap-1.5">
                ${h.standings.map(s => `
                  <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 border border-slate-700/80 text-[11px]">
                    <span class="text-amber-300 font-bold">#${s.rank}</span>
                    <span class="seat-dot" style="width:0.45rem;height:0.45rem;background:${s.colorHex};color:${s.colorHex}"></span>
                    <span class="text-slate-100">${esc(s.name)}</span>
                    <strong class="text-cyan-200">${s.total}分</strong>
                  </span>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      `}

      <div class="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-slate-800">
        ${total > 0 ? '<button id="btn-clear-history" type="button" class="btn-secondary rounded-lg px-3 py-1.5 text-xs text-rose-300">清除紀錄</button>' : '<span></span>'}
        <button id="btn-ok-history" type="button" class="btn-primary rounded-lg px-4 py-1.5 text-xs">返回</button>
      </div>
    </div>
  `;

  modalEl.querySelector('#btn-close-history')?.addEventListener('click', onClose);
  modalEl.querySelector('#btn-ok-history')?.addEventListener('click', onClose);
  modalEl.querySelector('#btn-clear-history')?.addEventListener('click', onClear);
  modalEl.addEventListener('click', e => {
    if (e.target === modalEl) onClose();
  }, { once: true });
}

// --- Galactic Advisor V1.1 Renderers (Mobile Command Center + Desktop 30/70 Dual-Column) ---

function renderAdvisorBarsHtml(bars) {
  const rows = [
    { key: 'tech',     label: '科技', val: bars.tech,     color: '#38bdf8' },
    { key: 'economy',  label: '經濟', val: bars.economy,  color: '#fb923c' },
    { key: 'military', label: '軍事', val: bars.military, color: '#fb7185' },
    { key: 'synergy',  label: '協同', val: bars.synergy,  color: '#c084fc' },
    { key: 'colonize', label: '殖民', val: bars.colonize, color: '#34d399' },
  ];
  return `
    <div class="advisor-bars" aria-label="五項能力評分條">
      ${rows.map(r => `
        <div class="advisor-bar-row">
          <span class="advisor-bar-label">${r.label}</span>
          <div class="advisor-bar-track" role="progressbar" aria-valuenow="${r.val}" aria-valuemin="0" aria-valuemax="100" aria-label="${r.label} ${r.val}">
            <div class="advisor-bar-fill" style="width:${r.val}%;background:${r.color};"></div>
          </div>
          <span class="advisor-bar-val tabular-nums">${r.val}</span>
        </div>
      `).join('')}
    </div>
  `;
}

function renderAdvisorDetailStageHtml(combo, options = {}) {
  if (!combo) return '';
  const arch = combo.archetype;
  const detailsOpen = Boolean(options.detailsOpen);
  const showDirectChief = Boolean(options.showDirectChief);
  const slotLabels = ['首席', '第二招募', '第三招募'];
  const roles = combo.rolePositions || combo.factions.map((f, i) => ({ factionId: f.id, name: f.name, slotLabel: slotLabels[i], role: '' }));
  const reasons = combo.conciseReasons || combo.reasons || [];
  const tags = combo.scoringTags || [];
  const weaknesses = combo.conciseWeaknesses || combo.weaknesses || [];
  const timeline = combo.timeline || [];
  const chiefFaction = combo.factions[0];

  return `
    <article class="advisor-stage-card" style="--advisor-accent:${arch.color};" data-active-scheme="${combo.rank - 1}">
      <div class="advisor-stage-head">
        <div class="min-w-0">
          <div class="advisor-stage-title-row">
            <span class="advisor-rank-pill">方案 ${combo.rank}</span>
            <h4 class="advisor-arch-heading" style="color:${arch.color};">${arch.icon} ${esc(arch.name)}</h4>
          </div>
          <div class="advisor-order-flow">${combo.factions.map(f => esc(f.name)).join(' → ')}</div>
        </div>
        <div class="advisor-score-pill" title="基於陣營協同、終局得分、經濟與地圖適應的策略適配度（非實戰勝率）">
          <span class="advisor-score-caption">${esc(combo.scoreLabel || '策略適配度')}</span>
          <strong class="advisor-score-num tabular-nums">${combo.compositeScore}</strong>
        </div>
      </div>

      <p class="advisor-core-strategy"><strong>核心戰略：</strong>${esc(combo.coreStrategy || '')}</p>

      <div class="advisor-hero-trio" aria-label="建議招募順序與角色定位">
        ${combo.factions.map((f, idx) => {
          const isChief = idx === 0;
          const roleText = roles[idx]?.role || '';
          const pt = PLANET_TYPES[f.planet];
          return `
            <button type="button" data-advisor-faction="${f.id}" class="advisor-hero-slot ${isChief ? 'is-chief' : ''}" aria-label="查看${esc(f.name)}完整圖鑑">
              <span class="advisor-slot-badge ${isChief ? 'is-chief' : ''}">${slotLabels[idx]}</span>
              <div class="advisor-hero-portrait ${isChief ? 'is-chief' : ''}">
                <img src="${f.art}" alt="${esc(f.name)}" loading="eager" decoding="async" />
              </div>
              <div class="advisor-hero-name">${esc(f.name)}</div>
              <div class="advisor-hero-role">${esc(roleText)}</div>
              <div class="advisor-hero-meta">${ideologyImgHtml(f.ideology, 13)} ${esc(pt?.name || '')}</div>
            </button>
          `;
        }).join('')}
      </div>

      ${renderAdvisorBarsHtml(combo.bars)}

      <div class="advisor-summary-grid">
        <section class="advisor-section">
          <h5 class="advisor-section-title">協同優勢</h5>
          <ul class="advisor-bullet-list">
            ${reasons.map(r => `<li>${esc(r)}</li>`).join('')}
          </ul>
        </section>

        <section class="advisor-section">
          <h5 class="advisor-section-title">得分來源與弱點</h5>
          <div class="advisor-score-tags" aria-label="主要得分來源">
            ${tags.map(t => `<span class="advisor-tag-text">${esc(t)}</span>`).join('<span class="advisor-tag-sep" aria-hidden="true">｜</span>')}
          </div>
          <ul class="advisor-weak-list">
            ${weaknesses.map(w => `<li>${esc(w)}</li>`).join('')}
          </ul>
        </section>
      </div>

      <section class="advisor-section">
        <h5 class="advisor-section-title">R1–R5 發展方向</h5>
        <ol class="advisor-timeline" aria-label="R1 到 R5 發展時間軸">
          ${timeline.map(step => `
            <li class="advisor-timeline-item">
              <span class="advisor-round-code">${esc(step.round)}</span>
              <span class="advisor-round-text">${esc(step.text)}</span>
            </li>
          `).join('')}
        </ol>
      </section>

      <div class="advisor-details-wrap">
        <button type="button" id="btn-toggle-advisor-details" aria-expanded="${detailsOpen}" class="advisor-details-toggle">
          <span>${detailsOpen ? '▴ 收合詳細分析' : '▾ 展開詳細分析'}</span>
        </button>
        ${detailsOpen ? `
          <div class="advisor-details-body">
            <div>
              <div class="advisor-detail-sub">完整協同分析</div>
              <ul class="advisor-detail-list">
                ${(combo.reasons || []).map(r => `<li>${esc(r)}</li>`).join('')}
              </ul>
            </div>
            <div>
              <div class="advisor-detail-sub">終局計分明細</div>
              <ul class="advisor-detail-list">
                ${(combo.scoringSources || []).map(s => `<li>${esc(s)}</li>`).join('')}
              </ul>
            </div>
            <div>
              <div class="advisor-detail-sub">瓶頸與注意事項</div>
              <ul class="advisor-detail-list">
                ${(combo.weaknesses || []).map(w => `<li>${esc(w)}</li>`).join('')}
              </ul>
            </div>
            <div>
              <div class="advisor-detail-sub">完整節奏規劃</div>
              <p class="advisor-detail-para">${esc(combo.roadmap || '')}</p>
            </div>
            <p class="advisor-detail-footnote">評分為本機啟發式「策略適配度」參考（非勝率），僅依已揭露星系與你手牌運算，不改變規則與 AI。</p>
          </div>
        ` : ''}
      </div>

      ${showDirectChief && chiefFaction ? `
        <div class="advisor-desktop-cta">
          <button type="button" data-advisor-select-chief="${chiefFaction.id}" class="btn-primary rounded-xl px-5 py-3 text-sm font-black w-full sm:w-auto">
            ⭐ 選定「${esc(chiefFaction.name)}」為首席陣營
          </button>
        </div>
      ` : ''}
    </article>
  `;
}

function renderAdvisorSidebarListHtml(recs, activeTab) {
  return `
    <aside class="advisor-sidebar" aria-label="三組推薦方案清單">
      ${recs.map((combo, idx) => {
        const active = idx === activeTab;
        const arch = combo.archetype;
        return `
          <button type="button" data-advisor-tab="${idx}" aria-pressed="${active}" class="advisor-scheme-item ${active ? 'is-active' : ''}" style="--advisor-accent:${arch.color};">
            <div class="advisor-scheme-top">
              <span class="advisor-scheme-arch" style="color:${arch.color};">${arch.icon} ${esc(arch.name)}</span>
              <span class="advisor-scheme-score tabular-nums">${combo.compositeScore}</span>
            </div>
            <div class="advisor-scheme-thumbs">
              ${combo.factions.map((f, fIdx) => `
                <div class="advisor-scheme-mini ${fIdx === 0 ? 'is-chief' : ''}">
                  <img src="${f.art}" alt="${esc(f.name)}" loading="lazy" decoding="async" />
                  <span>${esc(f.name)}</span>
                </div>
              `).join('')}
            </div>
            <div class="advisor-scheme-pitch">${esc(combo.coreStrategy || '')}</div>
          </button>
        `;
      }).join('')}
    </aside>
  `;
}

function renderAdvisorSchemeTabsHtml(recs, activeTab) {
  return `
    <div class="advisor-scheme-tabs" role="tablist" aria-label="切換三組推薦方案">
      ${recs.map((combo, idx) => {
        const active = idx === activeTab;
        const arch = combo.archetype;
        return `
          <button type="button" role="tab" aria-selected="${active}" data-advisor-tab="${idx}" class="advisor-scheme-tab ${active ? 'is-active' : ''}" style="--advisor-accent:${arch.color};">
            <span class="advisor-tab-name">${arch.icon} ${esc(arch.short)}</span>
            <strong class="advisor-tab-score tabular-nums">${combo.compositeScore}</strong>
          </button>
        `;
      }).join('')}
    </div>
  `;
}

function renderIntegratedMulliganViewHtml(analysis, selectedIds) {
  const mulligan = analysis?.mulligan;
  if (!mulligan) return '';
  const recDiscardCount = mulligan.discardIds.length;
  return `
    <div class="advisor-mulligan-workspace">
      <div class="advisor-mulligan-toolbar">
        <div class="min-w-0">
          <div class="advisor-mulligan-title">七張手牌留棄分析（已選 ${selectedIds.length}/3）</div>
          <div class="advisor-mulligan-sub">
            ${mulligan.suitableArchetypes.map(a => `<span style="color:${a.color};">${a.icon} ${esc(a.name)}</span>`).join(' · ')}
          </div>
        </div>
        <button type="button" id="btn-advisor-apply-discards" class="btn-advisor-chip rounded-xl px-3.5 py-2 text-xs font-bold shrink-0">
          ${recDiscardCount > 0 ? `✨ 套用建議棄換（${recDiscardCount} 張）` : '✨ 套用全數保留'}
        </button>
      </div>

      <div class="advisor-mulligan-checklist" aria-label="七張手牌分析與棄換勾選清單">
        ${mulligan.cards.map(c => {
          const checked = selectedIds.includes(c.factionId);
          const statusClass = c.status === 'keep' ? 'is-keep' : c.status === 'discard' ? 'is-discard' : 'is-optional';
          return `
            <div class="advisor-check-row ${statusClass} ${checked ? 'is-checked' : ''}">
              <button type="button" data-advisor-faction="${c.factionId}" class="advisor-check-thumb" aria-label="查看${esc(c.name)}完整圖鑑">
                <img src="${c.art}" alt="${esc(c.name)}" loading="eager" decoding="async" />
              </button>
              <div class="advisor-check-info">
                <div class="advisor-check-head">
                  <strong class="advisor-check-name">${esc(c.name)}</strong>
                  <span class="advisor-status-pill ${statusClass}">${esc(c.statusLabel)}</span>
                </div>
                <p class="advisor-check-reason">${esc(c.shortReason || c.reason)}</p>
              </div>
              <button type="button" data-advisor-toggle-discard="${c.factionId}" aria-pressed="${checked}" class="advisor-discard-toggle ${checked ? 'is-checked' : ''}">
                <span class="advisor-checkbox-box" aria-hidden="true">${checked ? '✓' : ''}</span>
                <span>${checked ? '已選棄換' : '棄換'}</span>
              </button>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

// Collapsed entry bar displayed at the top of openDraftPreviewModal
export function renderGalacticAdvisorSectionHtml(_analysis, options = {}) {
  const choosingChief = Boolean(options.choosingChief);
  const stepCaption = choosingChief
    ? '步驟 2/2：3 組聯盟推薦與直接選定首席'
    : '步驟 1/2：七張手牌整合棄換與聯盟預覽';

  return `
    <section class="advisor-shell" aria-label="銀河戰略顧問入口">
      <div class="advisor-entry-bar">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-1.5">
            <strong class="text-xs sm:text-sm text-amber-200">✧ 戰略指揮室 · Galactic Advisor</strong>
          </div>
          <div class="text-[11px] text-slate-300 mt-0.5">${esc(stepCaption)}</div>
        </div>
        <button type="button" id="btn-toggle-draft-advisor" aria-expanded="false" class="btn-advisor-chip rounded-lg px-3.5 py-2 text-xs font-bold shrink-0">
          ✧ 戰略顧問
        </button>
      </div>
    </section>
  `;
}

// Dedicated near-fullscreen Mobile Command Center / Desktop Dual-Column Strategic Overview
export function renderAdvisorCommandCenterModalHtml(analysis, options = {}) {
  const choosingChief = Boolean(options.choosingChief);
  const selectedIds = options.mulliganSelection || [];
  const recs = analysis?.recommendations || [];
  const activeTab = Math.max(0, Math.min(recs.length - 1, Number(options.activeTab) || 0));
  const activeView = choosingChief ? 'combos' : (options.activeView === 'combos' ? 'combos' : 'mulligan');
  const detailsOpen = Boolean(options.detailsOpen);
  const activeCombo = recs[activeTab] || recs[0] || null;
  const chiefFaction = activeCombo?.factions?.[0] || null;

  const stepBadge = choosingChief ? '步驟 2/2 · 選定首席' : '步驟 1/2 · 重調手牌';

  const modeSwitcher = !choosingChief ? `
    <div class="advisor-mode-switch" role="tablist" aria-label="切換重調清單與聯盟方案">
      <button type="button" role="tab" aria-selected="${activeView === 'mulligan'}" data-advisor-view="mulligan" class="advisor-mode-btn ${activeView === 'mulligan' ? 'is-active' : ''}">
        重調手牌（${selectedIds.length}/3）
      </button>
      <button type="button" role="tab" aria-selected="${activeView === 'combos'}" data-advisor-view="combos" class="advisor-mode-btn ${activeView === 'combos' ? 'is-active' : ''}">
        三組聯盟推薦
      </button>
    </div>
  ` : '';

  const showCombos = choosingChief || activeView === 'combos';
  const schemeTabs = showCombos && recs.length > 0 ? renderAdvisorSchemeTabsHtml(recs, activeTab) : '';

  const bodyContent = !showCombos
    ? renderIntegratedMulliganViewHtml(analysis, selectedIds)
    : `
      <div class="advisor-workspace">
        ${renderAdvisorSidebarListHtml(recs, activeTab)}
        <div class="advisor-detail-stage" id="advisor-swipe-stage">
          ${renderAdvisorDetailStageHtml(activeCombo, { detailsOpen, showDirectChief: choosingChief })}
        </div>
      </div>
    `;

  const footerPrimary = choosingChief
    ? (chiefFaction ? `<button type="button" data-advisor-select-chief="${chiefFaction.id}" class="btn-primary advisor-footer-primary">⭐ 選定「${esc(chiefFaction.name)}」為首席</button>` : '')
    : `<button type="button" id="btn-advisor-confirm-mulligan" class="btn-primary advisor-footer-primary">${selectedIds.length > 0 ? `確認棄換 ${selectedIds.length}/3 張並選首席` : '不棄牌，直接選首席'}</button>`;

  return `
    <div class="modal-card aog-advisor-modal selectable-text" role="dialog" aria-modal="true" aria-label="銀河戰略指揮室">
      <header class="advisor-cmd-header">
        <div class="min-w-0 flex items-center gap-2">
          <h3 class="advisor-cmd-title">✧ 戰略指揮室</h3>
          <span class="advisor-step-pill">${esc(stepBadge)}</span>
        </div>
        <button type="button" id="btn-close-draft-advisor" class="btn-secondary rounded-lg px-3 py-1.5 text-xs font-bold shrink-0">✕ 返回</button>
      </header>

      ${modeSwitcher}
      ${schemeTabs}

      <div class="aog-modal-scroll advisor-cmd-scroll">
        ${bodyContent}
      </div>

      <footer class="advisor-cmd-footer">
        <button type="button" id="btn-footer-close-advisor" class="btn-secondary advisor-footer-back">↩ 返回選牌</button>
        ${footerPrimary}
      </footer>
    </div>
  `;
}

export function renderSoloAdvisorModalHtml(analysis, options = {}) {
  const solo = analysis?.soloScenario;
  if (!solo) return '';

  const recs = analysis.recommendations || [];
  const activeTab = Math.max(0, Math.min(Math.max(0, recs.length - 1), Number(options.activeTab) || 0));
  const detailsOpen = Boolean(options.detailsOpen);
  const activeCombo = recs[activeTab] || recs[0] || null;

  const fixedRosterHtml = !analysis.canScoreCombos ? `
    <div class="advisor-stage-card" style="--advisor-accent:#f5c563;">
      <div class="advisor-section">
        <h5 class="advisor-section-title">固定陣營配置</h5>
        <div class="advisor-hero-trio advisor-hero-fixed">
          ${(analysis.fixedAlliance || []).map(({ faction, profile }) => `
            <button type="button" data-advisor-faction="${faction.id}" class="advisor-hero-slot is-chief" aria-label="查看${esc(faction.name)}完整圖鑑">
              <span class="advisor-slot-badge is-chief">劇本固定</span>
              <div class="advisor-hero-portrait is-chief">
                <img src="${faction.art}" alt="${esc(faction.name)}" loading="eager" decoding="async" />
              </div>
              <div class="advisor-hero-name">${esc(faction.name)}</div>
              <div class="advisor-hero-role">${esc(profile?.shortRole || '')}</div>
            </button>
          `).join('')}
        </div>
      </div>
      <div class="advisor-section">
        <h5 class="advisor-section-title">劇本戰略重點</h5>
        <ul class="advisor-bullet-list">
          ${(solo.r1ToR5Plan || []).map(step => `<li>${esc(step)}</li>`).join('')}
        </ul>
      </div>
    </div>
  ` : `
    <div class="advisor-workspace">
      ${renderAdvisorSidebarListHtml(recs, activeTab)}
      <div class="advisor-detail-stage" id="advisor-swipe-stage">
        ${renderAdvisorDetailStageHtml(activeCombo, { detailsOpen, showDirectChief: false })}
      </div>
    </div>
  `;

  return `
    <div class="modal-card aog-advisor-modal selectable-text" role="dialog" aria-modal="true" aria-label="單人劇本戰略顧問">
      <header class="advisor-cmd-header">
        <div class="min-w-0 flex items-center gap-2">
          <h3 class="advisor-cmd-title">✧ 劇本顧問 · ${esc(solo.name)}</h3>
        </div>
        <button type="button" id="btn-close-solo-advisor" class="btn-secondary rounded-lg px-3 py-1.5 text-xs font-bold shrink-0">✕ 關閉</button>
      </header>

      ${analysis.canScoreCombos && recs.length > 0 ? renderAdvisorSchemeTabsHtml(recs, activeTab) : ''}

      <div class="aog-modal-scroll advisor-cmd-scroll">
        <div class="advisor-solo-banner">
          <div><strong>目標：</strong>${esc(solo.goalSummary)}</div>
          <div class="advisor-solo-limit"><strong>評估限制：</strong>${esc(solo.limitationNotice)}</div>
        </div>
        ${fixedRosterHtml}
      </div>

      <footer class="advisor-cmd-footer">
        <button type="button" id="btn-back-solo-advisor" class="btn-secondary advisor-footer-primary">↩ 返回劇本盤面</button>
      </footer>
    </div>
  `;
}


