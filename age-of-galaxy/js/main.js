import { renderCompactFactionAbilitiesHtml, renderCompactFactionSummaryHtml, compactTechCostNoteHtml } from './compact-abilities.js?v=v3-3';
import { createArtWarmer } from './art-warmup.js?v=v3-2';
import {
  AI_DIFFICULTIES,
  FACTIONS,
  ICON_PATHS,
  TECHS,
  PLANET_TYPES,
  RESOURCE_META,
  IDEOLOGIES,
  formatBundle,
  formatBundleHtml,
  planetSvg,
  systemBackSvg,
  factionEmblemSvg,
  officialLogoSvg,
  factionArtHtml,
  renderOfficialFactionCardHtml,
  iconImgHtml,
  ideologyImgHtml,
  annotateIconsHtml,
} from './data.js?v=v3-2';
import {
  setCloudStorage,
  validateCheckpoint,
  defaultSetupConfig,
  createMatchState,
  saveState,
  loadState,
  clearSavedState,
  loadPrefs,
  savePrefs,
  loadMatchHistory,
  recordMatchHistory,
  clearMatchHistory,
} from './state.js?v=v3-2';
import {
  getFactionById,
  getActionVariants,
  getFreeFactionActions,
  getPendingFactionActions,
  describeAction,
  getTechById,
  hasTech,
  getContractById,
  checkColonize,
  checkUpgrade,
  checkExplore,
  checkResearch,
  checkTrade,
  checkPlayFaction,
  applyAction,
  getNewHumanImpactLogs,
  checkManufacture,
  checkRetrieve,
  checkNominate,
  getWarRanking,
  getConquerableTargets,
  startProductionPhase,
} from './rules.js?v=v3-10';
import {
  LEARNER_TECHS,
  createSoloScenarioState,
} from './solo.js?v=v3-8';
import { chooseAIAction } from './ai.js?v=v3-10';
import { analyzeOpeningHand } from './galactic-advisor.js?v=v3-10';
import { playTone, setSoundEnabled, toggleMusic, isMusicEnabled, onMusicStateChange } from './audio.js?v=v3-2';
import {
  renderSetupScreen,
  renderGameBoard,
  renderDetailModal,
  openArtZoomModal,
  renderHandoffOverlay,
  renderRulesCodexModal,
  renderHistoryModal,
  renderPlayerFactionsBlock,
  renderAllianceAbilitiesOverviewHtml,
  getPhaseLabel,
  renderPhaseReportHtml,
  getPhaseFinishOption,
  renderPlanetStatusHtml,
  renderPlanetControlOverviewHtml,
  renderWarProtectionOverviewHtml,
  getEnemyActivityRows,
  renderLogList,
  renderResourcePills,
  renderLiveStandingsTable,
  renderGalacticAdvisorSectionHtml,
  renderAdvisorCommandCenterModalHtml,
  renderSoloAdvisorModalHtml,
} from './ui.js?v=v3-10';

const warmArt = createArtWarmer(Image);
const artByFaction = new Map(FACTIONS.map(faction => [faction.id, faction.art]));
function warmMatchArt(match) {
  if (!match) return;
  const ids = match.players.flatMap(player => [
    ...player.alliance, ...(!player.isAI ? player.hand : [])
  ]);
  warmArt([...ids.map(id => artByFaction.get(id)), ...Object.values(ICON_PATHS)], true);
}
function warmHomeArt() {
  if (navigator.connection?.saveData) return;
  const run = () => warmArt(FACTIONS.map(faction => faction.art));
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, {timeout:2000});
  else window.setTimeout(run, 1200);
}

let setupConfig = defaultSetupConfig();
let state = null;
let cloudPanel=null;
function cloudReady(){if(cloudPanel&&!cloudPanel.canPlay()){cloudPanel.warn();return false;}return true;}
let prefs = loadPrefs();
let aiTimer = null;
let aiPausedByReveal = false;

const uiState = {
  mobileTab: 'factions',
  mobileOthersOpen: false,
  enemyActivityOpen: true,
  mobilePanelOpen: false,
  mobileLogOpen: false,
  soloScenariosOpen: false,
  advisorOpen: false,
  advisorTab: 0,
  advisorView: 'mulligan',
  advisorDetailsOpen: false,
  advisorReturnTo: 'board',
  inspectedSeat: null,
  mulliganSelection: [],
};

// --- Toast ---
function triggerActionFx(label, color = '#fde047', shake = false) {
  const host = document.getElementById('fx-layer');
  if (!host || !label) return;
  const el = document.createElement('div');
  el.className = 'fx-burst-banner';
  el.style.borderColor = color;
  el.textContent = label;
  host.appendChild(el);
  setTimeout(() => el.remove(), 1400);

  const ring = document.createElement('div');
  ring.className = 'fx-shockwave';
  ring.style.setProperty('--fx-color', color);
  host.appendChild(ring);
  setTimeout(() => ring.remove(), 820);

  for (let i = 0; i < 12; i++) {
    const sp = document.createElement('div');
    sp.className = 'fx-spark';
    const angle = (Math.PI * 2 * i) / 12 + (Math.random() * 0.25);
    const dist = 58 + Math.random() * 68;
    sp.style.setProperty('--dx', `${Math.round(Math.cos(angle) * dist)}px`);
    sp.style.setProperty('--dy', `${Math.round(Math.sin(angle) * dist)}px`);
    sp.style.setProperty('--fx-color', color);
    host.appendChild(sp);
    setTimeout(() => sp.remove(), 900);
  }

  if (shake) {
    document.body.classList.remove('fx-war-shake');
    void document.body.offsetWidth;
    document.body.classList.add('fx-war-shake');
    setTimeout(() => document.body.classList.remove('fx-war-shake'), 400);
  }
}

function showReturnPill() {
  const pill = document.getElementById('return-actions-pill');
  pill?.classList.toggle('hidden', !(state && state.phase !== 'finished' && state.pendingHandoffPlayerIdx === null));
}

function jumpToSectionWithFx(sectionId, tipMsg) {
  const el = document.getElementById(sectionId);
  if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  el.classList.remove('fx-spotlight');
  void el.offsetWidth;
  el.classList.add('fx-spotlight');
  showReturnPill(true);
  if (tipMsg) showToast(tipMsg);
}

// All navigation returns to the same pinned compass without consuming a choice.
function returnToActionCompass() {
  closeModals();
  showReturnPill(false);
  const compass = document.getElementById('player-hud-card');
  compass?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function returnToTop() {
  closeModals();
  const phases = document.getElementById('section-galaxy-map');
  (phases || document.getElementById('player-hud-card'))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function showToast(msg) {
  const host = document.getElementById('toast-container');
  if (!host || !msg) return;
  host.innerHTML = '';
  const el = document.createElement('div');
  el.className = 'toast-item';
  el.textContent = msg;
  host.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, 2200);
}

// Critical effects are acknowledged once, independently of the existing recruit/choice modal.
function impactDialogOpen() {
  const modal=document.getElementById('impact-modal');
  return Boolean(modal&&!modal.classList.contains('hidden'));
}
function hideImpactDialog() {
  const modal=document.getElementById('impact-modal');
  if(modal){modal.classList.add('hidden');modal.innerHTML='';}
}
function acknowledgeImpactDialog() {
  hideImpactDialog();
  const underlying=document.querySelector('#detail-modal:not(.hidden) button, #handoff-overlay:not(.hidden) button');
  underlying?.focus();
  scheduleAIIfNeeded();
}
function showImpactDialog(logs) {
  const modal=document.getElementById('impact-modal');
  if(!modal||!logs.length)return;
  clearAITimer();
  const heading=logs.length===1?'⚠ '+logs[0].impact.title:'⚠ 我方受到多項敵方效果';
  modal.innerHTML=`<section class="impact-dialog" role="alertdialog" aria-modal="true" aria-labelledby="impact-title">
    <header><h2 id="impact-title">${escapeGalleryHtml(heading)}</h2></header>
    <div class="impact-list">${logs.map(item=>`<article class="impact-item">
      <div class="impact-actor"><span style="--impact-color:${escapeGalleryHtml(item.colorHex)}" class="impact-dot"></span>${escapeGalleryHtml(item.actor)} · R${item.round}</div>
      <p>${escapeGalleryHtml(item.text)}</p>
    </article>`).join('')}</div>
    <button type="button" id="impact-acknowledge" class="btn-primary">確認，繼續對局</button>
  </section>`;
  modal.classList.remove('hidden');
  const button=modal.querySelector('#impact-acknowledge');
  button?.addEventListener('click',acknowledgeImpactDialog);
  modal.onkeydown=e=>{if(e.key==='Tab'){e.preventDefault();button?.focus();}};
  button?.focus();
}

// --- Layout & Preferences ---
function isWideActive() {
  if (window.innerWidth < 1024) return false;
  if (prefs.layout === 'wide') return true;
  if (prefs.layout === 'compact') return false;
  return window.innerWidth >= 1024;
}

function applyPrefs() {
  const wide = isWideActive();
  document.body.classList.toggle('layout-wide', wide);

  document.documentElement.classList.remove('font-lg', 'font-xl');
  if (prefs.fontScale === 'lg') document.documentElement.classList.add('font-lg');
  if (prefs.fontScale === 'xl') document.documentElement.classList.add('font-xl');

  setSoundEnabled(prefs.sound !== false);

  const btnLayout = document.getElementById('btn-layout-mode');
  if (btnLayout) {
    const phone = window.innerWidth < 1024;
    btnLayout.disabled = phone;
    btnLayout.textContent = phone ? '📱 手機版' : wide ? '📱 精簡' : '🖥️ 三欄';
    btnLayout.title = phone ? '依螢幕寬度自動使用直向版面，對局與功能相同' : '切換精簡／三欄版面（不重設對局）';
  }
  const btnSound = document.getElementById('btn-sound');
  if (btnSound) btnSound.textContent = prefs.sound !== false ? '🔊' : '🔇';
  const btnMusic = document.getElementById('btn-music');
  if (btnMusic) {
    const playing = isMusicEnabled();
    btnMusic.textContent = playing ? '🎵 開' : '🎵 關';
    btnMusic.setAttribute('aria-pressed', String(playing));
    btnMusic.title = playing ? '關閉史詩背景音樂' : '播放史詩背景音樂';
  }
  const btnSpeed = document.getElementById('btn-ai-speed');
  if (btnSpeed) btnSpeed.textContent = prefs.fastAI ? '⚡AI快' : '🤖AI常';
}

function updateHeaderStatus() {
  const badge = document.getElementById('header-phase-badge');
  const turnText = document.getElementById('header-turn-text');
  if (!badge || !turnText) return;
  if (!state) {
    badge.textContent = '自訂對局';
    turnText.textContent = '2–4 人銀河探索策略';
    return;
  }
  if (state.phase === 'finished') {
    badge.textContent = '終局結算';
    const champ = state.winnerSummary?.[0];
    turnText.textContent = champ ? `冠軍：${champ.name}（${champ.total} 分）` : '對局結束';
    return;
  }
  const activeP = state.players[state.activePlayerIdx];
  badge.textContent = state.phase === 'draft' ? '開局準備'
      : state.phase === 'production' ? `第 ${state.round}/${state.totalRounds} 紀元 · 生產階段`
      : state.phase === 'war_conquer' || state.phase === 'war_summary' ? `第 ${state.round}/${state.totalRounds} 紀元 · 戰爭階段`
      : state.phase === 'galactic_summary' ? `第 ${state.round - 1}/${state.totalRounds} 紀元 · 星際階段`
      : `第 ${state.round}/${state.totalRounds} 紀元 · 行動階段`;
  turnText.textContent = activeP.isAI
    ? `🤖 ${activeP.name}（AI·${AI_DIFFICULTIES[activeP.difficulty].name}）行動中`
    : `輪到：${activeP.name}${state.phase === 'action' ? `（AP ${activeP.ap}）` : ''}`;
}

function closeModals() {
  hideImpactDialog();
  const resumeAI = aiPausedByReveal;
  aiPausedByReveal = false;
  const _dm = document.getElementById('detail-modal'); if (_dm) { _dm.onclick = null; _dm.classList.add('hidden'); _dm.innerHTML = ''; }
  document.getElementById('rules-modal')?.classList.add('hidden');
  document.getElementById('confirm-modal')?.classList.add('hidden');
  document.getElementById('card-zoom-overlay')?.classList.add('hidden');
  document.getElementById('history-modal')?.classList.add('hidden');
  if (resumeAI) scheduleAIIfNeeded();
}

// --- Action Execution & AI Scheduling ---

function clearAITimer() {
  if (aiTimer) {
    clearTimeout(aiTimer);
    aiTimer = null;
  }
}

function isSoloDecisionPending() {
  return !!state?.soloScenario && ['swarm_die_mod','zephrion_colonize','outlaw_lose_planet','swarm_clear_pick'].includes(state.pendingChoice?.type);
}

function executeAndRefresh(action, confirmed=false) {
  if(!cloudReady())return false;
  if(!confirmed && !state.players[action.playerIdx]?.isAI && ['colonize','upgrade','research','trade','retrieve','nominate'].includes(action.type)){
    const variants=getActionVariants(state,action);
    if(variants.length>1){renderDetailModal(document.getElementById('detail-modal'),{title:'選擇付款與派系能力',subtitle:'只支付你選擇的成本；未選的能力不會自動觸發',rows:[],actions:variants.map((a,i)=>({label:a.label,primary:i===0,run:()=>executeAndRefresh(a,true)})),onClose:closeModals});return true;}
    if(variants.length===1)action=variants[0];
  }
  const firstLogId=state.nextLogId;
  const res = applyAction(state, action);
  if (!res.ok) {
    playTone('error');
    showToast(res.error || '無法執行此行動');
    return false;
  }
  const impacts=getNewHumanImpactLogs(state,firstLogId);
  const lastLogActor = state.log[0]?.actor;
  if (state.phase === 'finished') {
    playTone('victory');
    triggerActionFx('🏆 五紀元落幕 · 終局結算！', '#fde047', false);
  } else if (lastLogActor === '黃金時代') {
    playTone('golden_age');
    triggerActionFx('🌟 黃金時代啟動！', '#fbbf24', false);
  } else if (['war_conquer','surprise_conquer','swarm'].includes(action.type)) {
    playTone('war_conquer');
    triggerActionFx(res.toast || '⚔️ 霸主佔領敵星！', '#fb7185', true);
  } else if (action.type === 'recruit_faction' || action.type === 'draft_pick') {
    playTone('recruit');
    if (!state.players[action.playerIdx]?.isAI) triggerActionFx(res.toast || '✦ 陣營入盟', '#38bdf8', false);
  } else if (action.type === 'colonize' || action.type === 'upgrade') {
    playTone(action.type);
    if (!state.players[action.playerIdx]?.isAI) triggerActionFx(res.toast || '✦ 據點完成', '#34d399', false);
  } else if (action.type === 'explore') {
    playTone('explore');
    if (!state.players[action.playerIdx]?.isAI) triggerActionFx(res.toast || '✦ 探索發現', '#a78bfa', false);
  } else if (action.type === 'research') {
    playTone('research');
    if (!state.players[action.playerIdx]?.isAI) triggerActionFx(res.toast || '⬡ 科技突破', '#38bdf8', false);
  } else {
    playTone('confirm');
  }
  showReturnPill(false);
  if (state.phase === 'finished') recordMatchHistory(state);
  saveState(state);
  closeModals();
  if (res.toast) showToast(res.toast);
  renderApp();
  if (!state.players[action.playerIdx]?.isAI && !['draft','finished'].includes(state.phase) && !isSoloDecisionPending()) returnToActionCompass();

  // Enemy Recruit Spotlight: pause & show dramatic character reveal modal when AI recruits a faction!
  const actorP = state.players[action.playerIdx];
  const hasHuman = state.players.some(pl => !pl.isAI);
  if (hasHuman && actorP && actorP.isAI && (action.type === 'recruit_faction' || action.type === 'draft_pick')) {
    clearAITimer();
    aiPausedByReveal = true;
    openEnemyRecruitSpotlight(action.playerIdx, action.factionId, action.type === 'draft_pick');
    showImpactDialog(impacts);
    return true;
  }

  showImpactDialog(impacts);
  scheduleAIIfNeeded();
  return true;
}

function scheduleAIIfNeeded() {
  clearAITimer();
  if(cloudPanel&&!cloudPanel.canPlay())return;
  if (!state || state.phase === 'finished' || state.pendingHandoffPlayerIdx !== null || aiPausedByReveal || impactDialogOpen()) return;
  const activeP = state.players[state.activePlayerIdx];
  if (!activeP || !activeP.isAI) return;

  const delay = prefs.fastAI ? 240 : 850;
  aiTimer = setTimeout(() => {
    aiTimer = null;
    if (!state || state.phase === 'finished'||cloudPanel&&!cloudPanel.canPlay()) return;
    const p = state.players[state.activePlayerIdx];
    if (!p || !p.isAI) return;
    const action = chooseAIAction(state, p.seat);
    if (action) {
      executeAndRefresh(action);
    }
  }, delay);
}

// --- Card Inspection Modal Builders ---

function openResourceDetailModal(resKey) {
  if (!state) return;
  const activeP = state.players[state.activePlayerIdx];
  const viewerIdx = (!activeP.isAI && state.pendingHandoffPlayerIdx === null)
    ? activeP.seat
    : (state.lastHumanViewerIdx >= 0 ? state.lastHumanViewerIdx : 0);
  const p = state.players[viewerIdx];

  // Official Image 2 style 0-12 Gold & Industry brushed-steel track
  const track0to12Html = `
    <div class="rounded-xl p-2.5 border border-slate-500/60 overflow-x-auto" style="background:linear-gradient(180deg,#d7dfe9 0%,#b8c4d4 100%);color:#0f172a">
      <div class="text-[11px] font-black mb-1.5 flex items-center justify-between">
        <span>官方個人圖板 · 金幣與產能軌（0–12）</span>
        <span class="text-amber-900">金幣 ${p.credits} ｜ 產能 ${p.industry}</span>
      </div>
      <div class="grid grid-cols-13 gap-0.5 min-w-[320px]" style="grid-template-columns:repeat(13,minmax(0,1fr))">
        ${Array.from({ length: 13 }, (_, n) => {
          const hasGold = Math.min(12, p.credits) === n;
          const hasInd = Math.min(12, p.industry) === n;
          return `
            <div class="flex flex-col items-center">
              <div class="w-full h-11 rounded-sm border border-stone-600/70 flex flex-col items-center justify-center gap-0.5" style="background:linear-gradient(180deg,#ebe3d0 0%,#d7cab0 100%)">
                ${hasGold ? iconImgHtml('credits', 15, '金幣') : ''}
                ${hasInd ? iconImgHtml('industry', 15, '產能') : ''}
              </div>
              <span class="text-[10px] font-black mt-0.5">${n}</span>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;

  // Official Image 1 style 0-19 Prestige Board
  const prestigeBoardHtml = `
    <div class="rounded-xl p-2.5 border border-amber-600/60" style="background:linear-gradient(180deg,#e4d8bb 0%,#cbb790 60%,#b59e72 100%);color:#1c1917">
      <div class="flex items-center justify-between mb-1.5 text-[11px] font-black">
        <span class="inline-flex items-center gap-1">${iconImgHtml('prestige', 15, '聲望')} 官方聲望軌（0–19）</span>
        <span class="text-purple-950">對局即時分數（1 聲望 = 1 分）</span>
      </div>
      <div class="grid grid-cols-5 gap-1">
        ${Array.from({ length: 20 }, (_, n) => {
          const here = state.players.filter(pl => (pl.prestige % 20) === n);
          return `
            <div class="rounded border border-amber-900/35 bg-amber-50/75 px-1 py-1 flex items-center justify-between min-h-[26px]">
              <span class="text-[10px] font-black text-stone-700">${n}</span>
              <span class="flex gap-0.5">${here.map(pl => `<span class="inline-block w-2.5 h-2.5 rounded-full border border-black/50" style="background:${pl.colorHex}" title="${pl.name}：${pl.prestige}"></span>`).join('')}</span>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;

  if (resKey === 'ap') {
    renderDetailModal(document.getElementById('detail-modal'), {
      title: `行動點 AP（目前剩餘 ${p.ap}）`,
      subtitle: '資源與系統圖示詳解',
      visualHtml: iconImgHtml('ap', 48, 'AP'),
      rows: [
        { label: '取得方式', text: '每輪整備階段領取 3 行動點；若上輪觸發「黃金時代」，可額外獲得最多 +3 行動點。' },
        { label: '主要用途', text: '每執行 1 次九大主要行動消耗 1 行動點；打出 1 張手牌陣營（入盟／支援／指定意識形態）為免費行動，不消耗 AP。' },
      ],
      actions: [],
      onClose: closeModals,
    });
    return;
  }

  const m = RESOURCE_META[resKey];
  if (!m) return;
  const rows = [
    { label: '目前持有量', text: `${p.name} 目前擁有 ${p[resKey]} ${m.label}。` },
    { label: '功能與規則說明', text: m.desc },
  ];

  if (resKey === 'credits' || resKey === 'industry') {
    rows.unshift({ label: '官方 0–12 金幣／產能軌（對照實體個人圖板）', html: track0to12Html });
    rows.push({ label: '整備階段運作', text: '每紀元開始時，依目前「產能」數值領取等量「金幣」（每輪領完後產能下降 1 格，最低 0）。' });
  } else if (resKey === 'prestige') {
    rows.unshift({ label: '即時戰績', html: renderLiveStandingsTable(state) }, { label: '官方 0–19 聲望軌（對照實體公共圖板）', html: prestigeBoardHtml });
    rows.push(
      { label: '勝利點數：基本計分', text: '每 1 聲望＝1 勝利點數；每個殖民據點＝1 分；每個已發展星港＝2 分；每件文物＝1 分。已佔領標記本身不計基本星球分，高階科技也不直接計基本分。' },
      { label: '主流意識形態：額外計分', html: `<div class="space-y-2">${Object.values(IDEOLOGIES).map(ideo => `<div class="flex items-start gap-2">${ideologyImgHtml(ideo.id, 22)}<span><strong>${ideo.name}</strong>：${ideo.scoringText}${['diplomacy','explore'].includes(ideo.id) ? '（向下取整）' : ''}</span></div>`).join('')}</div>` },
      { label: '沒有主流意識形態', text: '不獲得主流意識形態的額外勝利點數。角色特殊能力與科技的額外加分另依各自效果計算。' },
      { label: '勝負與平手', text: '遊戲結束時，總勝利點數最高者獲勝。同分時比較聲望；仍相同時，由聲望方塊位於疊放最上方的玩家獲勝。聲望也用於遊戲中的順位判定。' }
    );
  } else if (resKey === 'fleet' || resKey === 'power') {
    rows.push({ label: '戰爭階段關聯', text: '第 2–5 紀元結束進入戰爭階段：先比艦隊數、平手比軍力領聲望；唯一霸主可派 1 艘戰艦佔領敵方星球；戰後最多保留等於軍力數的戰艦。' });
  }

  renderDetailModal(document.getElementById('detail-modal'), {
    title: `${m.label}（目前 ${p[resKey]}）`,
    subtitle: '資源與圖板詳解',
    visualHtml: iconImgHtml(resKey, 52, m.label),
    rows,
    actions: [],
    onClose: closeModals,
  });
}

function openWarPreviewModal() {
  if (!state) return;
  const warRank = getWarRanking(state);
  const viewerIdx=!state.players[state.activePlayerIdx]?.isAI&&state.pendingHandoffPlayerIdx===null?state.activePlayerIdx:Math.max(0,state.lastHumanViewerIdx??0);
  const first = warRank[0];
  const second = warRank[1];
  const isSole = first && first.fleet > 0 && (!second || first.fleet > second.fleet || first.power > second.power);

  const tableHtml = `
    <table class="w-full text-xs border-collapse">
      <thead>
        <tr class="text-slate-400 border-b border-slate-700 text-left">
          <th class="py-1.5">預計名次／玩家</th>
          <th class="py-1.5 text-right">艦隊</th>
          <th class="py-1.5 text-right">軍力</th>
          <th class="py-1.5 text-right">戰後留艦上限</th>
        </tr>
      </thead>
      <tbody>
        ${warRank.map((w, i) => `
          <tr class="border-b border-slate-800/80 ${i === 0 ? 'bg-rose-500/15' : ''}">
            <td class="py-1.5 font-bold text-white">
              <span class="text-amber-300 mr-1">#${i + 1}</span>
              <span class="seat-dot mr-1" style="width:0.5rem;height:0.5rem;background:${w.colorHex};color:${w.colorHex}"></span>
              ${w.name}${i === 0 && isSole ? ' <span class="text-[10px] text-rose-300 font-black">（預計霸主）</span>' : ''}
            </td>
            <td class="py-1.5 text-right font-black text-rose-200 tabular-nums">${iconImgHtml('fleet', 13, '艦隊')} ${w.fleet}</td>
            <td class="py-1.5 text-right font-black text-amber-200 tabular-nums">${iconImgHtml('power', 13, '軍力')} ${w.power}</td>
            <td class="py-1.5 text-right text-slate-300 tabular-nums">最多 ${Math.min(5,w.power+(hasTech(state.players[w.seat],'energy_shields')?2:0))} 艘</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;

  renderDetailModal(document.getElementById('detail-modal'), {
    title: `⚔️ 戰爭階段預覽（第 ${state.round}/${state.totalRounds} 紀元）`,
    subtitle: 'War Phase · 即時戰力對比與規則',
    visualHtml: iconImgHtml('power', 46, '軍力'),
    rows: [
      { label: '目前全體戰力排行', html: tableHtml },
      { label: '敵我星球與保護狀態', html: renderWarProtectionOverviewHtml(state,viewerIdx) },
      { label: '1. 排名聲望獎勵（第 2–5 紀元結算，首輪跳過）', text: '先比較各玩家手邊「艦隊數」，相同時再比較「軍力」。2 人霸主：1 金錢、1 聲望；3 人霸主：2 金錢、1 聲望，第二名 1 聲望；4 人霸主：3 金錢、1 聲望，第二名 1 金錢、1 聲望，第三名 1 聲望。平手者同領對應名次獎勵。' },
      { label: '2. 唯一霸主佔領敵方星球', text: '若第一名無平手且至少有 1 艘戰艦，霸主可消耗 1 艘戰艦佔領 1 顆航程內、符合條件且未受保護的星球，原持有者立即失去該星球與終局分數！' },
      { label: '3. 戰後留艦上限', text: '戰爭階段結束時，每位玩家最多只能保留等於「軍力」數量的艦隊（軍力 0 時全部退役；能量護盾可額外保留 2 艘），超出的艦隊將自動退役。' },
    ],
    actions: [],
    onClose: closeModals,
  });
  bindWarPlanetDetails(()=>openWarPreviewModal(), '返回戰力預覽');
}

function bindWarPlanetDetails(onBack, backLabel){
  document.querySelectorAll('#detail-modal [data-war-planet]').forEach(btn=>btn.addEventListener('click',()=>{const [si,pi]=btn.dataset.warPlanet.split(':').map(Number);openPlanetModal(si,pi,{onBack:captureModalReturn(onBack),backLabel});}));
}

function openPlanetModal(sysIdx, planetIdx, navigation = {}) {
  if (!state) return;
  playTone('click');
  const sys = state.systems[sysIdx];
  const pl = sys.planets[planetIdx];
  const pt = PLANET_TYPES[pl.type];
  const activeP = state.players[state.activePlayerIdx];
  const isHumanTurn = !activeP.isAI && state.pendingHandoffPlayerIdx === null && state.phase === 'action' && state.pendingHandoffPlayerIdx === null && !state.pendingChoice;

  const owner = pl.owner === -1 ? { name: state.soloScenario?.bot?.name || '法外之徒' } : pl.owner !== null ? state.players[pl.owner] : null;
  const rows = [
    { label: '據點、星港與保護狀態', html:renderPlanetStatusHtml(state,pl,state.lastHumanViewerIdx>=0?state.lastHumanViewerIdx:activeP.seat) },
    { label: '星系位置', text: `${sys.code} ${sys.name} · ${pt.name}` },
    { label: '建立據點即時獎勵', text: `${pl.label}（終局僅殖民 1 分，已發展 2 分）` },
    {
      label: '目前狀態',
      text: owner
        ? `由「${owner.name}」控制（${pl.level === 2 ? '已發展 · 2 分' : '僅殖民 · 1 分'}）`
        : pl.conqueredBy!=null?`已由 ${state.players[pl.conqueredBy].name} 的戰艦佔領，不可殖民。`:'空置星球，可派遣開拓隊建立據點。',
    },
  ];

  const actions = [];
  let unavailableReason = '';

  if (owner === null) {
    const chk = checkColonize(state, activeP.seat, sysIdx, planetIdx);
    const adaptReqText = pl.type === 'barren'
      ? '荒蕪只能在研發「行星改造」後殖民。'
      : `需具備「${pt.name}」適應（結盟對應角色卡，或於殖民時棄置 1 張對應手牌提供一次性適應）。`;
    rows.push({
      label: '殖民條件與費用',
      text: `${adaptReqText} 基本費用等於行動前的僅殖民星球數；不計已發展星球，另消耗 1 行動點。`,
    });
    if (isHumanTurn) {
      if (chk.ok) {
        if (chk.adaptMode === 'hand') {
          for (const fid of chk.handAdaptCards) {
            const f = getFactionById(fid);
            actions.push({
              label: `棄置手牌「${f.name}」一次性適應並殖民（付 ${chk.cost.credits} 金幣）`,
              primary: actions.length === 0,
              run: () => executeAndRefresh({ type: 'colonize', playerIdx: activeP.seat, sysIdx, planetIdx, adaptCardId: fid }),
            });
          }
        } else {
          actions.push({
            label: `確認建立據點（付 ${chk.cost.credits} 金幣）`,
            primary: true,
            run: () => executeAndRefresh({ type: 'colonize', playerIdx: activeP.seat, sysIdx, planetIdx }),
          });
        }
      } else {
        unavailableReason = chk.reason;
      }
    }
  } else if (owner.seat === activeP.seat && pl.level === 1) {
    const chk = checkUpgrade(state, activeP.seat, sysIdx, planetIdx);
    rows.push({
      label: '升級星港效果與費用',
      text: `支付 ${formatBundle(chk.cost)} 與 1 行動點，獲得 1 聲望，另選 1 影響力或「1 金錢＋1 生產力」，終局由 1 分提升至 2 分。`,
    });
    if (isHumanTurn) {
      if (chk.ok) {
        actions.push({
          label: `確認發展（付 ${formatBundle(chk.cost)}）`,
          primary: true,
          run: () => executeAndRefresh({ type: 'upgrade', playerIdx: activeP.seat, sysIdx, planetIdx }),
        });
      } else {
        unavailableReason = chk.reason;
      }
    }
  } else if (owner.seat === activeP.seat && pl.level === 2) {
    unavailableReason = '此星球已完成最高階星港升級。';
  } else if (isHumanTurn) {
    unavailableReason = `此星球已由「${owner.name}」佔領。`;
  }

  renderDetailModal(document.getElementById('detail-modal'), {
    title: `${pt.name}（${sys.code} ${sys.name}）`,
    subtitle: '星球卡詳情',
    visualHtml: planetSvg(pl.type, 56),
    rows,
    unavailableReason,
    actions,
    onBack: navigation.onBack,
    backLabel: navigation.backLabel,
    onClose: closeModals,
  });
}

function openAnomalyModal(sysIdx, anomIdx) {
  if (!state) return;
  playTone('click');
  const sys = state.systems[sysIdx];
  const an = sys.anomalies[anomIdx];
  const activeP = state.players[state.activePlayerIdx];
  const isHumanTurn = !activeP.isAI && state.pendingHandoffPlayerIdx === null && state.phase === 'action';

  const claimed = an.claimedBy !== null;
  const rows = [
    { label: '星系位置', text: `${sys.code} ${sys.name}` },
    {
      label: '探索內容',
      text: claimed
        ? `已由「${state.players[an.claimedBy].name}」揭露：「${an.revealedName}」（${an.revealedLabel}）。`
        : '未知的星雲異象，探索後將隨機揭露高價值資源、發現、聲望或星際文物！',
    },
    { label: '費用與觸發時機', text: '主要行動 · 消耗 1 艦隊（▲）與 1 行動點。若已研發「深空掃描陣列」額外 +1 發現。' },
  ];

  const actions = [];
  let unavailableReason = '';
  if (isHumanTurn) {
    const chk = checkExplore(state, activeP.seat, sysIdx, anomIdx);
    if (chk.ok) {
      actions.push({
        label: '確認派遣 1 艦隊探索',
        primary: true,
        run: () => executeAndRefresh({ type: 'explore', playerIdx: activeP.seat, sysIdx, anomIdx }),
      });
    } else {
      unavailableReason = chk.reason;
    }
  }

  renderDetailModal(document.getElementById('detail-modal'), {
    title: claimed ? `✦ ${an.revealedName}` : '✦ 未知星雲異象',
    subtitle: '探索節點詳情',
    visualHtml: '<div class="w-12 h-12 rounded-xl bg-violet-950 border border-violet-400/60 flex items-center justify-center text-2xl text-amber-300 shrink-0">✦</div>',
    rows,
    unavailableReason,
    actions,
    onClose: closeModals,
  });
}

function openSystemBackModal(sysIdx) {
  if (!state) return;
  playTone('click');
  const sys = state.systems[sysIdx];
  renderDetailModal(document.getElementById('detail-modal'), {
    title: `${sys.code} 未知星系（卡背）`,
    subtitle: '未揭露星域',
    visualHtml: '<div class="w-14 shrink-0">' + systemBackSvg().replace('h-44', 'h-16') + '</div>',
    rows: [
      { label: '隱藏資訊保護', text: '此星系目前尚未揭露，所有玩家與 AI 皆無法查看其中的星球與異象。' },
      { label: '揭露時機', text: '每當一個紀元結束、進入「星域推進」時，星環艦隊將向前推進並自動翻開下一張未知星系卡。' },
    ],
    unavailableReason: '此星系尚未翻開，暫時無法進入。',
    actions: [],
    onClose: closeModals,
  });
}

function captureModalReturn(render) {
  const host = document.getElementById('detail-modal');
  const scroller = host?.querySelector('.aog-modal-scroll') || host?.querySelector('.modal-card');
  const top = scroller?.scrollTop || 0;
  const left = scroller?.scrollLeft || 0;
  return () => {
    render();
    const target = host?.querySelector('.aog-modal-scroll') || host?.querySelector('.modal-card');
    if (target) { target.scrollTop = top; target.scrollLeft = left; }
  };
}

function toggleMulliganSelection(factionId) {
  const p = state?.players[state.activePlayerIdx];
  if (!p || p.isAI || state.phase !== 'draft' || p.mulliganDone || state.pendingHandoffPlayerIdx !== null || !p.hand.includes(factionId)) return false;
  const idx = uiState.mulliganSelection.indexOf(factionId);
  if (idx >= 0) uiState.mulliganSelection.splice(idx, 1);
  else if (uiState.mulliganSelection.length < 3) uiState.mulliganSelection.push(factionId);
  else { showToast('最多只能棄置 3 張牌重抽'); return false; }
  playTone('click');
  return true;
}

function confirmMulligan() {
  const p = state?.players[state.activePlayerIdx];
  if (!p || p.isAI || state.phase !== 'draft' || p.mulliganDone || state.pendingHandoffPlayerIdx !== null) return;
  const discards = [...uiState.mulliganSelection];
  if (executeAndRefresh({ type: 'draft_mulligan', playerIdx: p.seat, discardIds: discards })) uiState.mulliganSelection = [];
}

function bindAdvisorSwipe(stageEl, totalTabs, onMove) {
  if (!stageEl || totalTabs <= 1) return;
  let sx = 0;
  let sy = 0;
  stageEl.addEventListener('touchstart', e => {
    const t = e.touches?.[0];
    if (!t) return;
    sx = t.clientX;
    sy = t.clientY;
  }, { passive: true });
  stageEl.addEventListener('touchend', e => {
    const t = e.changedTouches?.[0];
    if (!t) return;
    const dx = t.clientX - sx;
    const dy = t.clientY - sy;
    if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      onMove(dx < 0 ? 1 : -1);
    }
  }, { passive: true });
}

function openDraftPreviewModal(scrollTop = 0) {
  const p = state?.players[state.activePlayerIdx];
  if (!p || p.isAI || state.phase !== 'draft' || p.draftDone || state.pendingHandoffPlayerIdx !== null) return;
  const choosingChief = p.mulliganDone;
  const selected = uiState.mulliganSelection;
  uiState.advisorOpen = false;
  const modal = document.getElementById('detail-modal');
  const title = choosingChief
    ? `${p.name} · 選定首席陣營全部能力（${p.hand.length} 張）`
    : `${p.name} · 開局手牌全部能力（${p.hand.length} 張）`;
  const subtitle = choosingChief
    ? '選1張首席，其餘留作手牌。點頭像看完整圖卡。'
    : `最多棄換3張；點頭像看完整圖卡（已選 ${selected.length}/3）`;
  modal.innerHTML = `
    <div class="modal-card aog-large-modal selectable-text" role="dialog" aria-modal="true" aria-label="${escapeGalleryHtml(title)}">
      <div class="aog-modal-header flex items-center justify-between gap-2 pb-2.5 border-b border-slate-700/70 shrink-0">
        <div class="min-w-0">
          <div class="text-[11px] font-bold text-cyan-300">${escapeGalleryHtml(subtitle)}</div>
          <h3 class="text-base font-black text-white m-0 mt-0.5">${escapeGalleryHtml(title)}</h3>
          ${compactTechCostNoteHtml()}
        </div>
        <button type="button" id="btn-back-draft-preview" class="btn-secondary rounded-lg px-3 py-1.5 text-xs font-black shrink-0">✕ 關閉</button>
      </div>
      <div class="aog-modal-scroll pt-3 space-y-3">
        ${renderGalacticAdvisorSectionHtml(null, { choosingChief, mulliganSelection: selected })}
        <div class="faction-gallery-grid">
          ${p.hand.map(fid => {
            const f = getFactionById(fid);
            const ideo = IDEOLOGIES[f.ideology];
            const pt = PLANET_TYPES[f.planet];
            const marked = !choosingChief && selected.includes(fid);
            return `
              <div class="faction-gallery-card ${marked ? 'border-rose-400 bg-rose-950/35' : ''}">
                <div class="flex items-center gap-2.5">
                  <button type="button" data-preview-faction="${fid}" class="gallery-portrait" aria-label="查看${escapeGalleryHtml(f.name)}完整圖卡">
                    <img src="${f.art}" alt="${escapeGalleryHtml(f.name)}" class="w-14 h-14 rounded-lg object-cover border border-amber-400/50"/>
                  </button>
                  <div class="min-w-0 flex-1">
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span class="text-sm font-black text-white truncate">${escapeGalleryHtml(f.name)}</span>
                      ${marked ? '<span class="px-1.5 py-0.5 rounded bg-rose-500/30 border border-rose-400/70 text-rose-200 text-[10px] font-black">✓ 棄掉換牌</span>' : ''}
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5 mt-1">
                      <span class="text-xs font-bold text-cyan-200">${ideologyImgHtml(f.ideology, 15)} ${ideo.name}</span>
                      <span class="adapt-planet-pill">${planetSvg(f.planet, 14)} 適應：${pt.name}</span>
                    </div>
                  </div>
                </div>
                <div class="rounded-lg bg-slate-950/75 border border-slate-700/60 p-2 space-y-1 text-xs">
                  ${renderCompactFactionSummaryHtml(f, p)}
                </div>
                ${choosingChief
                  ? `<button type="button" data-preview-chief="${fid}" class="btn-primary rounded-xl px-3 py-2.5 text-xs font-black w-full">⭐ 選定「${escapeGalleryHtml(f.name)}」為首席陣營</button>`
                  : `<button type="button" data-preview-toggle="${fid}" aria-pressed="${marked}" class="${marked ? 'btn-primary' : 'btn-secondary'} rounded-xl px-3 py-2.5 text-xs font-black w-full">${marked ? '☑ 已勾選棄掉換牌（點此取消）' : '☐ 勾選棄掉換牌'}</button>`}
              </div>`;
          }).join('')}
        </div>
      </div>
      <div class="draft-preview-footer pt-2.5 mt-2 border-t border-slate-700/70 shrink-0">
        ${choosingChief
          ? '<button type="button" id="btn-back-chief-preview" class="btn-secondary rounded-xl px-4 py-2.5 text-sm w-full">↩ 返回開局盤面</button>'
          : `<button type="button" id="btn-confirm-preview-mulligan" class="btn-primary rounded-xl px-4 py-3 text-sm font-black w-full">${selected.length ? `確認棄置 ${selected.length} 張並補滿 7 張（前往選首席）` : '不棄牌，直接前往選首席'}</button>`}
      </div>
    </div>`;
  modal.classList.remove('hidden');
  const back = () => { closeModals(); renderApp(); };
  modal.querySelector('#btn-back-draft-preview')?.addEventListener('click', back);
  modal.querySelector('#btn-back-chief-preview')?.addEventListener('click', back);
  modal.querySelector('#btn-toggle-draft-advisor')?.addEventListener('click', () => {
    playTone('click');
    uiState.advisorDetailsOpen = false;
    openDraftAdvisorModal(0, { returnTo: 'preview', resetView: false });
  });
  modal.querySelectorAll('[data-preview-chief]').forEach(btn => btn.addEventListener('click', () => {
    uiState.advisorOpen = false;
    executeAndRefresh({ type: 'draft_pick', playerIdx: p.seat, factionId: btn.dataset.previewChief });
  }));
  modal.onclick = e => { if (e.target === modal) back(); };
  modal.querySelector('#btn-confirm-preview-mulligan')?.addEventListener('click', () => {
    confirmMulligan();
    const cur = state?.players[state.activePlayerIdx];
    if (cur && !cur.isAI && state.phase === 'draft' && cur.mulliganDone && !cur.draftDone && state.pendingHandoffPlayerIdx === null) {
      openDraftPreviewModal(0);
    }
  });
  modal.querySelector('.aog-modal-scroll').scrollTop = scrollTop;
  modal.querySelectorAll('[data-preview-toggle]').forEach(btn => btn.addEventListener('click', () => {
    const top = modal.querySelector('.aog-modal-scroll').scrollTop;
    if (toggleMulliganSelection(btn.dataset.previewToggle)) { renderApp(); openDraftPreviewModal(top); }
  }));
  modal.querySelectorAll('[data-preview-faction]').forEach(btn => btn.addEventListener('click', () => {
    const backToPreview = captureModalReturn(() => openDraftPreviewModal(modal.querySelector('.aog-modal-scroll')?.scrollTop || 0));
    openFactionModal(choosingChief ? 'draft' : 'hand', p.seat, btn.dataset.previewFaction, { onBack: backToPreview, backLabel: '返回開局全部能力' });
  }));
}

function openDraftAdvisorModal(scrollTop = 0, options = {}) {
  const p = state?.players[state.activePlayerIdx];
  if (!p || p.isAI || state.phase !== 'draft' || p.draftDone || state.pendingHandoffPlayerIdx !== null) return;
  const choosingChief = p.mulliganDone;
  if (options.returnTo) uiState.advisorReturnTo = options.returnTo;
  if (options.resetView) {
    uiState.advisorView = choosingChief ? 'combos' : 'mulligan';
    uiState.advisorTab = 0;
    uiState.advisorDetailsOpen = false;
  } else if (choosingChief) {
    uiState.advisorView = 'combos';
  }
  uiState.advisorOpen = true;

  const analysis = analyzeOpeningHand(state, p.seat);
  const recs = analysis.recommendations || [];
  if (uiState.advisorTab >= recs.length) uiState.advisorTab = 0;

  const modal = document.getElementById('detail-modal');
  modal.innerHTML = renderAdvisorCommandCenterModalHtml(analysis, {
    choosingChief,
    mulliganSelection: uiState.mulliganSelection,
    activeTab: uiState.advisorTab,
    activeView: uiState.advisorView,
    detailsOpen: uiState.advisorDetailsOpen,
  });
  modal.classList.remove('hidden');

  const scroller = modal.querySelector('.aog-modal-scroll');
  if (scroller) scroller.scrollTop = scrollTop;

  const closeAdvisor = () => {
    uiState.advisorOpen = false;
    if (uiState.advisorReturnTo === 'preview') {
      openDraftPreviewModal(0);
    } else {
      closeModals();
      renderApp();
    }
  };

  modal.querySelector('#btn-close-draft-advisor')?.addEventListener('click', closeAdvisor);
  modal.querySelector('#btn-footer-close-advisor')?.addEventListener('click', closeAdvisor);
  modal.onclick = e => { if (e.target === modal) closeAdvisor(); };

  modal.querySelectorAll('[data-advisor-view]').forEach(btn => btn.addEventListener('click', () => {
    const view = btn.dataset.advisorView;
    if (view && view !== uiState.advisorView) {
      uiState.advisorView = view;
      playTone('click');
      openDraftAdvisorModal(0);
    }
  }));

  const switchTab = (nextIdx) => {
    if (!recs.length) return;
    const bounded = Math.max(0, Math.min(recs.length - 1, nextIdx));
    if (bounded === uiState.advisorTab) return;
    uiState.advisorTab = bounded;
    uiState.advisorDetailsOpen = false;
    playTone('click');
    openDraftAdvisorModal(0);
  };

  modal.querySelectorAll('[data-advisor-tab]').forEach(btn => btn.addEventListener('click', () => {
    switchTab(Number(btn.dataset.advisorTab));
  }));

  bindAdvisorSwipe(modal.querySelector('#advisor-swipe-stage'), recs.length, delta => {
    switchTab(uiState.advisorTab + delta);
  });

  modal.querySelector('#btn-toggle-advisor-details')?.addEventListener('click', () => {
    const top = modal.querySelector('.aog-modal-scroll')?.scrollTop || 0;
    uiState.advisorDetailsOpen = !uiState.advisorDetailsOpen;
    playTone('click');
    openDraftAdvisorModal(top);
  });

  modal.querySelectorAll('[data-advisor-toggle-discard]').forEach(btn => btn.addEventListener('click', () => {
    const top = modal.querySelector('.aog-modal-scroll')?.scrollTop || 0;
    if (toggleMulliganSelection(btn.dataset.advisorToggleDiscard)) {
      renderApp();
      openDraftAdvisorModal(top);
    }
  }));

  modal.querySelector('#btn-advisor-apply-discards')?.addEventListener('click', () => {
    const top = modal.querySelector('.aog-modal-scroll')?.scrollTop || 0;
    const suggested = (analysis.mulligan?.discardIds || []).filter(id => p.hand.includes(id)).slice(0, 3);
    uiState.mulliganSelection = [...suggested];
    playTone('click');
    showToast(suggested.length > 0 ? `已預先勾選建議棄換的 ${suggested.length} 張（尚未執行）` : '目前建議全數保留，已清空棄換勾選');
    renderApp();
    openDraftAdvisorModal(top);
  });

  modal.querySelector('#btn-advisor-confirm-mulligan')?.addEventListener('click', () => {
    confirmMulligan();
    const cur = state?.players[state.activePlayerIdx];
    if (cur && !cur.isAI && state.phase === 'draft' && cur.mulliganDone && !cur.draftDone && state.pendingHandoffPlayerIdx === null) {
      uiState.advisorView = 'combos';
      uiState.advisorTab = 0;
      uiState.advisorDetailsOpen = false;
      openDraftAdvisorModal(0);
    }
  });

  modal.querySelectorAll('[data-advisor-select-chief]').forEach(btn => btn.addEventListener('click', () => {
    const chiefId = btn.dataset.advisorSelectChief;
    const backToAdvisor = captureModalReturn(() => openDraftAdvisorModal(modal.querySelector('.aog-modal-scroll')?.scrollTop || 0));
    openFactionModal('draft', p.seat, chiefId, { onBack: backToAdvisor, backLabel: '返回戰略指揮室' });
  }));

  modal.querySelectorAll('[data-advisor-faction]').forEach(btn => btn.addEventListener('click', () => {
    const backToAdvisor = captureModalReturn(() => openDraftAdvisorModal(modal.querySelector('.aog-modal-scroll')?.scrollTop || 0));
    openFactionModal(choosingChief ? 'draft' : 'hand', p.seat, btn.dataset.advisorFaction, { onBack: backToAdvisor, backLabel: '返回戰略指揮室' });
  }));
}

function openSoloAdvisorModal(scrollTop = 0, options = {}) {
  if (!state?.soloScenario) return;
  const p = state.players[0];
  if (!p) return;
  if (options.reset) {
    uiState.advisorTab = 0;
    uiState.advisorDetailsOpen = false;
  }
  const analysis = analyzeOpeningHand(state, 0);
  const recs = analysis.recommendations || [];
  if (uiState.advisorTab >= recs.length) uiState.advisorTab = 0;

  const modal = document.getElementById('detail-modal');
  modal.innerHTML = renderSoloAdvisorModalHtml(analysis, {
    activeTab: uiState.advisorTab,
    detailsOpen: uiState.advisorDetailsOpen,
  });
  modal.classList.remove('hidden');
  const close = () => { closeModals(); renderApp(); };
  modal.querySelector('#btn-close-solo-advisor')?.addEventListener('click', close);
  modal.querySelector('#btn-back-solo-advisor')?.addEventListener('click', close);
  modal.onclick = e => { if (e.target === modal) close(); };
  const scroller = modal.querySelector('.aog-modal-scroll');
  if (scroller) scroller.scrollTop = scrollTop;

  const switchSoloTab = (nextIdx) => {
    if (!recs.length) return;
    const bounded = Math.max(0, Math.min(recs.length - 1, nextIdx));
    if (bounded === uiState.advisorTab) return;
    uiState.advisorTab = bounded;
    uiState.advisorDetailsOpen = false;
    playTone('click');
    openSoloAdvisorModal(0);
  };
  modal.querySelectorAll('[data-advisor-tab]').forEach(btn => btn.addEventListener('click', () => {
    switchSoloTab(Number(btn.dataset.advisorTab));
  }));
  bindAdvisorSwipe(modal.querySelector('#advisor-swipe-stage'), recs.length, delta => {
    switchSoloTab(uiState.advisorTab + delta);
  });
  modal.querySelector('#btn-toggle-advisor-details')?.addEventListener('click', () => {
    const top = modal.querySelector('.aog-modal-scroll')?.scrollTop || 0;
    uiState.advisorDetailsOpen = !uiState.advisorDetailsOpen;
    playTone('click');
    openSoloAdvisorModal(top);
  });
  modal.querySelectorAll('[data-advisor-faction]').forEach(btn => btn.addEventListener('click', () => {
    const fid = btn.dataset.advisorFaction;
    const ctx = p.alliance.includes(fid) ? 'alliance' : 'hand';
    const backToSoloAdvisor = captureModalReturn(() => openSoloAdvisorModal(modal.querySelector('.aog-modal-scroll')?.scrollTop || 0));
    openFactionModal(ctx, 0, fid, { onBack: backToSoloAdvisor, backLabel: '返回劇本戰略顧問' });
  }));
}

function bindDraftCarousel(modal,total){
 const track=modal.querySelector('.draft-preview-grid'),cards=[...modal.querySelectorAll('.draft-preview-card')];
 const index=()=>cards.reduce((best,card,i)=>Math.abs((card.offsetLeft||0)-(track.offsetLeft||0)-(track.scrollLeft||0))<Math.abs((cards[best]?.offsetLeft||0)-(track.offsetLeft||0)-(track.scrollLeft||0))?i:best,0);
 const update=()=>{const i=index();modal.querySelector('#draft-card-position').textContent=`${i+1} / ${total} · 左右滑動`;modal.querySelector('#draft-card-prev').disabled=i===0;modal.querySelector('#draft-card-next').disabled=i===total-1;};
 const move=delta=>{const target=Math.max(0,Math.min(total-1,index()+delta)),left=(cards[target]?.offsetLeft||0)-(track.offsetLeft||0);if(track.scrollTo)track.scrollTo({left,behavior:'smooth'});else track.scrollLeft=left;};
 modal.querySelector('#draft-card-prev').addEventListener('click',()=>move(-1));modal.querySelector('#draft-card-next').addEventListener('click',()=>move(1));track.addEventListener('scroll',update,{passive:true});track.addEventListener('keydown',e=>{if(e.key==='ArrowRight'){e.preventDefault();move(1);}if(e.key==='ArrowLeft'){e.preventDefault();move(-1);}});update();
}

function openFactionModal(context, ownerSeat, factionId, navigation = {}) {
  if (!state) return;
  playTone('click');
  const f = getFactionById(factionId);
  const ideo = IDEOLOGIES[f.ideology];
  const pt = PLANET_TYPES[f.planet];
  const activeP = state.players[state.activePlayerIdx];
  const isHumanTurn = !activeP.isAI && state.pendingHandoffPlayerIdx === null;

  const rows = [
    { label: '意識形態與終局計分（若為首席陣營）', text: `${ideo.icon} ${ideo.name} — ${ideo.scoringText}` },
    { label: '適應星球', html: `<span class="inline-flex items-center gap-2">${planetSvg(f.planet, 24)} <strong class="text-cyan-200">${pt.name}</strong><span class="text-xs text-slate-300">（結盟後可永久殖民此類星球，或於殖民時棄置此手牌提供一次性適應）</span></span>` },
    { label: '登場獎勵（入盟時獲得）', text: formatBundle(f.debut) },
    { label: '戰術支援（棄牌時獲得）', text: formatBundle(f.support) },
    ...f.abilities.map(([name,timing,text])=>({label:`${name}（${timing}）`,text})),
    { label: '陣營背景', text: f.flavor },
  ];

  const actions = [];
  let unavailableReason = '';

  const canMulligan = state.phase === 'draft' && !activeP.mulliganDone && isHumanTurn && ownerSeat === activeP.seat;
  if (canMulligan) {
    const selected = uiState.mulliganSelection.includes(factionId);
    actions.push({
      label: selected ? '✓ 已選棄換：改為保留此角色' : '選擇棄換這張角色卡',
      primary: !selected,
      run: () => {
        if (toggleMulliganSelection(factionId)) {
          renderApp();
          openFactionModal(context, ownerSeat, factionId, navigation);
        }
      },
    });
  } else if (context === 'draft' && isHumanTurn && ownerSeat === activeP.seat && state.phase === 'draft') {
    actions.push({
      label: `確認選定「${f.name}」為首席陣營`,
      primary: true,
      run: () => executeAndRefresh({ type: 'draft_pick', playerIdx: activeP.seat, factionId }),
    });
  } else if (context === 'hand' && isHumanTurn && ownerSeat === activeP.seat && (state.phase === 'action' || state.phase === 'production')) {
    const rec = checkPlayFaction(state, activeP.seat, factionId, 'recruit');
    const sup = checkPlayFaction(state, activeP.seat, factionId, 'support');
    if (rec.ok) {
      actions.push({
        label: '確認招募入盟（免費）',
        primary: true,
        run: () => executeAndRefresh({ type: 'recruit_faction', playerIdx: activeP.seat, factionId }),
      });
    }
    if (sup.ok) {
      actions.push({
        label: `一次性支援棄牌（得 ${formatBundle(f.support)}）`,
        html: `<span>一次性支援棄牌（得</span>${formatBundleHtml(f.support)}<span>）</span>`,
        primary: !rec.ok,
        run: () => executeAndRefresh({ type: 'support_faction', playerIdx: activeP.seat, factionId }),
      });
    }
    const adaptTargets = [];
    for (let sIdx = 0; sIdx < state.systems.length; sIdx++) {
      const sys = state.systems[sIdx];
      if (!sys.revealed) continue;
      for (let pIdx2 = 0; pIdx2 < sys.planets.length; pIdx2++) {
        const pl2 = sys.planets[pIdx2];
        if (pl2.type === f.planet && pl2.owner === null) {
          const cChk = checkColonize(state, activeP.seat, sIdx, pIdx2, factionId);
          if (cChk.ok && cChk.adaptMode === 'hand') {
            adaptTargets.push({ sIdx, pIdx2, sysCode: sys.code, cost: cChk.cost.credits });
          }
        }
      }
    }
    if (adaptTargets.length > 0) {
      const t0 = adaptTargets[0];
      actions.push({
        label: `一次性適應：棄牌殖民 ${t0.sysCode} ${pt.name}（付 ${t0.cost} 金幣）`,
        html: `${planetSvg(f.planet, 16)}<span>一次性適應：棄牌殖民 ${t0.sysCode} ${pt.name}（付</span>${iconImgHtml('credits', 14, '金幣')}<span>${t0.cost}）</span>`,
        primary: false,
        run: () => executeAndRefresh({ type: 'colonize', playerIdx: activeP.seat, sysIdx: t0.sIdx, planetIdx: t0.pIdx2, adaptCardId: factionId }),
      });
    } else {
      actions.push({
        label: `一次性適應（${pt.name}）：航程內無空置或已具備聯盟適應`,
        html: `${planetSvg(f.planet, 15)}<span class="text-xs">一次性適應（${pt.name}）：航程內無空置或已具備聯盟適應</span>`,
        primary: false,
        disabled: true,
      });
    }
    const idChk = checkPlayFaction(state, activeP.seat, factionId, 'ideology');
    if (idChk.ok) {
      actions.push({
        label: `指定終局意識形態：${ideo.name}（每局限 1 次）`,
        primary: false,
        run: () => executeAndRefresh({ type: 'set_ideology', playerIdx: activeP.seat, factionId }),
      });
    }
    if (!rec.ok && !sup.ok) unavailableReason = rec.reason || sup.reason;
    else if (!rec.ok) unavailableReason = rec.reason;
  }

  const owner=state.players[ownerSeat];
  const canSeeHand=owner&&!owner.isAI&&state.pendingHandoffPlayerIdx===null&&(ownerSeat===activeP.seat&&!activeP.isAI||state.players.filter(p=>!p.isAI).length===1);
  const ids=context==='alliance'?owner.alliance:canSeeHand?owner.hand:[];
  const cardIndex=ids.indexOf(factionId);
  const cardNavigation=cardIndex>=0&&ids.length>1?{index:cardIndex,total:ids.length,onPrevious:()=>openFactionModal(context,ownerSeat,ids[cardIndex-1],navigation),onNext:()=>openFactionModal(context,ownerSeat,ids[cardIndex+1],navigation)}:null;
  renderDetailModal(document.getElementById('detail-modal'), {
    cardNavigation,
    title: `${f.name} (${f.en})`,
    subtitle: context === 'alliance' ? `已入盟陣營 · ${state.players[ownerSeat].name}` : '私人手牌陣營',
    visualHtml: factionArtHtml(f, 52),
    fullCardHtml: renderOfficialFactionCardHtml(f),
    zoomArt: f.art ? { src: f.art, title: `${f.name} (${f.en})`, subtitle: `${ideo.name} · 適應：${pt.name}`, accent: f.accent, faction: f, detailRows: rows } : null,
    rows,
    unavailableReason,
    actions,
    onBack: navigation.onBack || (state.phase === 'draft' ? () => { closeModals(); renderApp(); } : () => handleDockOpen(owner.isAI||ownerSeat!==state.lastHumanViewerIdx?'opponents':'mycards')),
    backLabel: navigation.backLabel || (state.phase === 'draft' ? '返回開局選牌' : owner.isAI||ownerSeat!==state.lastHumanViewerIdx?'返回敵方動態':'返回角色選單'),
    onClose: closeModals,
  });
}

function openTechModal(techId) {
  if (!state) return;
  playTone('click');
  const t = getTechById(techId);
  const activeP = state.players[state.activePlayerIdx];
  const isHumanTurn = !activeP.isAI && state.pendingHandoffPlayerIdx === null && state.phase === 'action';
  const preNames=(t.prereqs||[]).map(id=>getTechById(id)?.name).join(' 或 ');

  const chkStd = checkResearch(state, activeP.seat, techId, 'standard');
  const chkAlt = checkResearch(state, activeP.seat, techId, 'alt');

  const rows = [
    { label: '分支與階級', text: `${t.branch} · 第 ${t.tier} 階（${t.advanced?'高階':'基礎'}科技，本身不直接計分）` },
    { label: '前置科技', text: preNames || (t.factionId?'對應派系須已入盟':'無（可直接研發）') },
    {
      label: '研發費用（消耗 1 行動點）',
      text: `標準：${formatBundle(chkStd.stdCost || { credits: t.costCredits, research: t.costResearch })} ｜ 或純發現替代：${formatBundle({ research: t.altResearch })}`,
    },
    { label: `效果與觸發時機（${t.trigger}）`, text: t.effectText },
  ];

  const actions = [];
  let unavailableReason = '';
  if (isHumanTurn) {
    if (chkStd.stdOk) {
      actions.push({
        label: `確認研發（付 ${formatBundle(chkStd.stdCost)}）`,
        primary: true,
        run: () => executeAndRefresh({ type: 'research', playerIdx: activeP.seat, techId, payMode: 'standard' }),
      });
    }
    if (chkAlt.ok) {
      actions.push({
        label: `以發現替代研發（付 ⬡${t.altResearch} 發現）`,
        primary: !chkStd.stdOk,
        run: () => executeAndRefresh({ type: 'research', playerIdx: activeP.seat, techId, payMode: 'alt' }),
      });
    }
    if (!chkStd.stdOk && !chkAlt.ok) {
      unavailableReason = chkStd.reason;
    }
  }

  renderDetailModal(document.getElementById('detail-modal'), {
    title: t.name,
    subtitle: '星際科技卡詳情',
    visualHtml: '<div class="w-12 h-12 rounded-xl bg-cyan-950 border border-cyan-400/60 flex items-center justify-center text-2xl text-cyan-300 shrink-0">⬡</div>',
    rows,
    unavailableReason,
    actions,
    onClose: closeModals,
  });
}

function openTradeModal(contractId) {
  if (!state) return;
  playTone('click');
  const c = getContractById(contractId);
  const activeP = state.players[state.activePlayerIdx];
  const isHumanTurn = !activeP.isAI && state.pendingHandoffPlayerIdx === null && state.phase === 'action';
  const chk = checkTrade(state, activeP.seat, contractId);

  const slotIdx = state.tradeSlots ? state.tradeSlots.findIndex(s => s.id === contractId) : -1;
  const slot = slotIdx >= 0 ? state.tradeSlots[slotIdx] : null;
  const transferFrom = ['製造', '考古', '拾荒'][slotIdx] || '對應行動';
  const goldenStatus = slot
    ? (slot.isInfinite
        ? '🌟 此貿易卡已觸發「黃金時代」並翻面為無限格（∞），之後可無限放置行動點，不再重複觸發黃金時代。'
        : `目前進度：${slot.cubes.length}/${slot.capacity} 格（星際階段「${transferFrom}」格的行動點也會移至此卡）。只要填滿 ${slot.capacity} 格即觸發「黃金時代」：卡上所有玩家行動點退還供下紀元額外使用（每人上限 +3 AP），卡片隨後翻面為無限格！`)
    : '填滿貿易卡容量格即觸發「黃金時代」，下紀元額外獲得最多 +3 行動點。';

  const rows = [
    { label: '支付費用（消耗 1 行動點）', html: formatBundleHtml(chk.cost || c.cost) },
    { label: '獲得獎勵', html: formatBundleHtml(c.gain) },
    { label: '🌟 黃金時代機制（Golden Age）', text: goldenStatus },
    { label: '合約說明', text: c.desc },
  ];

  const actions = [];
  let unavailableReason = '';
  if (isHumanTurn) {
    if (chk.ok) {
      actions.push({
        label: `確認執行「${c.name}」`,
        primary: true,
        run: () => executeAndRefresh({ type: 'trade', playerIdx: activeP.seat, contractId }),
      });
    } else {
      unavailableReason = chk.reason;
    }
  }

  renderDetailModal(document.getElementById('detail-modal'), {
    title: c.name,
    subtitle: '星際貿易合約詳情',
    visualHtml: '<div class="w-12 h-12 rounded-xl bg-amber-950 border border-amber-400/60 flex items-center justify-center text-2xl text-amber-300 shrink-0">⇄</div>',
    rows,
    unavailableReason,
    actions,
    onClose: closeModals,
  });
}

function openCongressPickerModal(preselectedSlot = null) {
  if (!state) return;
  const slots = state.congressSlots || [];
  const pCount = state.players.length;
  const activeP = state.players[state.activePlayerIdx];
  const isHumanTurn = !activeP.isAI && state.pendingHandoffPlayerIdx === null && state.phase === 'action';
  const openSlots = slots.filter(s => pCount >= s.minPlayers && s.owner === null);
  let selectedIdx = preselectedSlot !== null
    ? preselectedSlot
    : (openSlots.length ? openSlots[0].index : null);

  function drawModal() {
    const modalEl = document.getElementById('detail-modal');
    const chk = selectedIdx !== null ? checkNominate(state, activeP.seat, selectedIdx) : checkNominate(state, activeP.seat, null);
    const chosenSlot = selectedIdx !== null ? slots[selectedIdx] : null;

    modalEl.classList.remove('hidden');
    modalEl.innerHTML = `
      <div class="modal-card selectable-text max-w-[440px] p-0 overflow-hidden" role="dialog" aria-modal="true" aria-label="銀河議會提名">
        <!-- Top Cosmic Galactic Congress Amphitheater Header (Image 2 Style) -->
        <div class="relative h-32 w-full overflow-hidden" style="background:radial-gradient(ellipse at 70% 20%, rgba(124,58,237,0.55), #090d1f 75%)">
          <svg viewBox="0 0 440 130" class="w-full h-full object-cover" aria-hidden="true">
            <defs>
              <linearGradient id="cg_arc" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stop-color="#e2e8f0" stop-opacity="0.75"/>
                <stop offset="50%" stop-color="#94a3b8" stop-opacity="0.35"/>
                <stop offset="100%" stop-color="#f5c563" stop-opacity="0.65"/>
              </linearGradient>
            </defs>
            <path d="M-20,120 Q160,18 390,125" fill="none" stroke="url(#cg_arc)" stroke-width="10"/>
            <path d="M-20,95 Q165,2 380,98" fill="none" stroke="url(#cg_arc)" stroke-width="6" opacity="0.75"/>
            <path d="M-20,72 Q170,-10 370,74" fill="none" stroke="url(#cg_arc)" stroke-width="4" opacity="0.5"/>
            <circle cx="355" cy="36" r="24" fill="none" stroke="rgba(245,197,99,0.5)" stroke-width="3"/>
            <line x1="322" y1="32" x2="388" y2="32" stroke="rgba(245,197,99,0.5)" stroke-width="2.5"/>
            <line x1="322" y1="40" x2="388" y2="40" stroke="rgba(245,197,99,0.5)" stroke-width="2.5"/>
          </svg>
          <button id="btn-close-detail-modal" type="button" class="absolute top-2.5 right-2.5 btn-secondary rounded-lg px-2.5 py-1 text-xs">✕ 關閉</button>
          <div class="absolute bottom-2 left-3.5 right-3.5 flex items-end justify-between gap-2">
            <div>
              <div class="text-[10px] font-bold text-cyan-300 tracking-wider">GALACTIC CONGRESS</div>
              <h3 class="font-sci metallic-title text-xl font-black m-0 leading-tight">銀河議會 · 提名</h3>
            </div>
            <span class="px-2 py-0.5 rounded bg-slate-950/80 border border-amber-400/50 text-[10px] font-bold text-amber-200">${pCount} 人局席位</span>
          </div>
        </div>

        <!-- Champagne-Gold Interactive 5-Seat Board (Image 2 Style) -->
        <div class="p-3.5" style="background:repeating-linear-gradient(0deg,rgba(255,255,255,0.06) 0px,rgba(255,255,255,0.06) 1px,transparent 1px,transparent 3px),linear-gradient(180deg,#e4d8bb 0%,#cbb790 60%,#b59e72 100%);color:#1c1917">
          <div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div class="flex items-center gap-1.5">
              <span class="aog-action-pill" style="--pill-stripe:#a855f7">提名 Nominate</span>
              <span class="text-sm font-black text-rose-800 inline-flex items-center gap-0.5">×${iconImgHtml('influence', 18, '影響力')}3</span>
            </div>
            <span class="text-[11px] font-extrabold text-stone-900 bg-white/55 px-2 py-0.5 rounded border border-amber-900/25">條件：至少 1 座已發展星港</span>
          </div>

          <div class="grid grid-cols-5 gap-1.5 bg-white/60 rounded-xl p-2.5 border border-amber-900/30 shadow-inner">
            ${slots.map(s => {
              const locked = pCount < s.minPlayers;
              const owner = s.owner !== null ? state.players[s.owner] : null;
              const isSelected = !locked && !owner && selectedIdx === s.index;
              return `
                <button type="button" data-pick-congress="${s.index}" ${locked || owner ? 'disabled' : ''}
                  class="flex flex-col items-center gap-1 p-1.5 rounded-lg border-2 transition ${
                    locked
                      ? 'border-transparent opacity-35 cursor-not-allowed'
                      : owner
                        ? 'border-stone-500/40 bg-stone-900/15 cursor-default'
                        : isSelected
                          ? 'border-emerald-600 bg-emerald-200/75 shadow-md scale-[1.04] cursor-pointer'
                          : 'border-transparent hover:border-amber-600/70 bg-white/40 cursor-pointer'
                  }">
                  <span class="text-[10px] font-black text-stone-800">${s.minPlayers > 1 ? `${s.minPlayers}+` : '常駐'}</span>
                  <div class="w-10 h-10 rounded-lg flex items-center justify-center border-2 ${
                    locked ? 'bg-stone-500/40 border-stone-600 text-stone-700 text-xs'
                    : owner ? 'border-slate-900 text-white shadow'
                    : isSelected ? 'bg-purple-600 border-emerald-700 text-white shadow'
                    : 'bg-purple-400/55 border-purple-700/70 text-purple-950'
                  }" style="${owner ? `background:${owner.colorHex}` : ''}">
                    ${locked ? '✕' : owner ? '■' : '🤝'}
                  </div>
                  <span class="text-[11px] font-black text-stone-800 leading-none">▾</span>
                  <span class="inline-flex items-center gap-0.5 text-sm font-black text-purple-950">
                    ${iconImgHtml('prestige', 18, '聲望')}${s.reward}
                  </span>
                </button>
              `;
            }).join('')}
          </div>
          <p class="text-[11px] font-bold text-stone-800 mt-2 mb-0 text-center">點選上方任一空置席位，行動方塊將永久留於議會並立刻領取聲望。</p>
        </div>

        <!-- Bottom Action Confirm Area -->
        <div class="p-3.5 bg-[#0d152e] space-y-2">
          ${(!isHumanTurn || !chk.ok) ? `
            <div class="rounded-xl bg-rose-950/75 border border-rose-500/60 px-3 py-2 text-xs text-rose-200 font-bold">
              ⚠ ${!isHumanTurn ? '目前不在你的行動回合。' : chk.reason}
            </div>
          ` : ''}
          <button id="btn-confirm-congress-pick" type="button" ${isHumanTurn && chk.ok && chosenSlot ? '' : 'disabled'}
            class="btn-primary rounded-xl py-2.5 px-4 text-sm w-full">
            ${chosenSlot ? `確認提名席位 #${chosenSlot.index + 1}（付 ${formatBundle(chk.cost)}，得 +${chosenSlot.reward} 聲望）` : '目前無空置席位'}
          </button>

          <button id="btn-cancel-detail-modal" type="button" class="btn-secondary rounded-xl py-2 px-4 text-xs w-full">取消（不扣資源）</button>
        </div>
      </div>
    `;

    modalEl.querySelector('#btn-close-detail-modal')?.addEventListener('click', closeModals);
    modalEl.querySelector('#btn-cancel-detail-modal')?.addEventListener('click', closeModals);
    modalEl.addEventListener('click', e => {
      if (e.target === modalEl) closeModals();
    }, { once: true });
    modalEl.querySelectorAll('[data-pick-congress]').forEach(btn => {
      btn.addEventListener('click', () => {
        selectedIdx = Number(btn.dataset.pickCongress);
        drawModal();
      });
    });
    modalEl.querySelector('#btn-confirm-congress-pick')?.addEventListener('click', () => {
      if (selectedIdx !== null) {
        executeAndRefresh({ type: 'nominate', playerIdx: activeP.seat, slotIndex: selectedIdx });
      }
    });
  }

  drawModal();
}

function openCongressModal(slotIdx) {
  if (!state) return;
  const slot = state.congressSlots?.[slotIdx];
  if (!slot) return;
  const activeP = state.players[state.activePlayerIdx];
  const isHumanTurn = !activeP.isAI && state.pendingHandoffPlayerIdx === null && state.phase === 'action';
  const chk = checkNominate(state, activeP.seat, slotIdx);

  renderDetailModal(document.getElementById('detail-modal'), {
    title: `銀河議會席位 #${slot.index + 1}（+${slot.reward} 聲望）`,
    subtitle: 'Galactic Congress · 提名行動',
    visualHtml: iconImgHtml('prestige', 44, '聲望'),
    rows: [
      { label: '前置條件與費用', text: '須至少擁有 1 座已發展星球（升級星港）；支付 3 影響力與 1 行動點（此行動點永久留在議會席位上）。' },
      { label: '獎勵效果', text: `立刻獲得 +${slot.reward} 聲望（終局每點聲望值 1 分）。` },
      { label: '席位狀態', text: slot.owner !== null ? `已由「${state.players[slot.owner].name}」佔領。` : (state.players.length < slot.minPlayers ? `此席位需 ${slot.minPlayers} 人以上對局才開放。` : '目前空置，可派遣代表提名！') },
    ],
    unavailableReason: isHumanTurn && !chk.ok ? chk.reason : (!isHumanTurn ? '目前不在你的行動回合。' : ''),
    actions: isHumanTurn && chk.ok ? [{
      label: `確認提名此席位（付 ${formatBundle(chk.cost)}，得 +${slot.reward} 聲望）`,
      primary: true,
      run: () => executeAndRefresh({ type: 'nominate', playerIdx: activeP.seat, slotIndex: slotIdx }),
    }] : [],
    onClose: closeModals,
  });
}

function openSupplyModal() {
  if (!state) return;
  playTone('click');
  const activeP = state.players[state.activePlayerIdx];
  const isHumanTurn = !activeP.isAI && state.pendingHandoffPlayerIdx === null && state.phase === 'action';
  const canDo = isHumanTurn && activeP.ap > 0;

  renderDetailModal(document.getElementById('detail-modal'), {
    title: '休整補給',
    subtitle: '基礎行動（無資源門檻）',
    visualHtml: '<div class="w-12 h-12 rounded-xl bg-indigo-950 border border-indigo-400/60 flex items-center justify-center text-2xl text-cyan-300 shrink-0">⚡</div>',
    rows: [
      { label: '費用', text: '僅消耗 1 行動點（AP），不消耗任何資源。' },
      { label: '效果', text: '獲得 1 金錢（上限 12）；鐮刀蟲的蟲巢意志額外增加 1 金錢。' },
    ],
    unavailableReason: canDo ? '' : '目前不在你的行動回合或行動點已用完。',
    actions: canDo ? [{
      label: '確認執行休整補給',
      primary: true,
      run: () => executeAndRefresh({ type: 'supply', playerIdx: activeP.seat }),
    }] : [],
    onClose: closeModals,
  });
}

// --- New Match Confirmation Modal ---

function escapeGalleryHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function openTechTreeModal(seatIdx) {
  if (!state) return;
  const p = state.players[seatIdx];
  if (!p) return;
  const activeP = state.players[state.activePlayerIdx];
  const isMyActionTurn = !activeP.isAI && state.pendingHandoffPlayerIdx === null && activeP.seat === seatIdx && state.phase === 'action' && activeP.ap > 0;
  const isLearner = state.soloScenario?.id === 'the_learner';
  const zTechs = state.soloScenario?.zephrionTechs || [];
  const cols = isLearner ? [
    { short: '左欄（骰 1）', ids: ['ln_planet_complex', 'ln_neo_construction', 'ln_living_metal', 'ln_extremely_adaptive'] },
    { short: '中欄（骰 2）', ids: ['ln_supreme_data', 'ln_mystic_energy', 'ln_synthetic_cloning', 'ln_recycling_protocols'] },
    { short: '右欄（骰 3）', ids: ['ln_aggression_protocols', 'ln_rail_cannon', 'ln_ion_cannon', 'ln_quantum_physics'] },
  ] : [
    { short: '殖民工程', ids: ['aegis_citadel', 'orbital_engineering', 'terraforming'] },
    { short: '航行探索', ids: ['quantum_archive', 'deep_scanner', 'warp_drive'] },
    { short: '星際軍工', ids: ['dyson_ring', 'galactic_charter', 'ion_cannons'] },
  ];

  const renderBigCell = (tid) => {
    const t = getTechById(tid);
    const owned = hasTech(p, t.id);
    const stdChk = isMyActionTurn ? checkResearch(state, p.seat, t.id, 'standard') : { ok: false };
    const altChk = isMyActionTurn ? checkResearch(state, p.seat, t.id, 'alt') : { ok: false };
    const canDo = !owned && (stdChk.ok || altChk.ok);
    const statusCls = owned ? 'is-owned' : canDo ? 'is-ready' : 'is-locked';
    const tierIcon = t.advanced ? iconImgHtml('adv_tech', 15, '高階') : iconImgHtml('tech', 14, '基礎');
    const zOwned = isLearner && zTechs.includes(t.id);
    const costHtml = t.advanced
      ? `${iconImgHtml('credits', 13, '金幣')}${t.costCredits}＋${iconImgHtml('research', 13, '發現')}${t.costResearch} 或 ${iconImgHtml('research', 13, '發現')}${t.altResearch}`
      : `${iconImgHtml('credits', 13, '金幣')}${t.costCredits} 或 ${iconImgHtml('research', 13, '發現')}${t.altResearch}`;

    return `
      <div class="tech-modal-card ${statusCls}">
        <div class="tech-modal-card-header flex items-center justify-between gap-1">
          <span class="inline-flex items-center gap-1 text-sm font-black text-white">${tierIcon}${escapeGalleryHtml(t.name)}</span>
          <span class="px-1.5 py-0.5 rounded text-[11px] font-bold ${owned ? 'bg-emerald-600 text-white' : canDo ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-400'}">
            ${owned ? '✓ 已研發' : t.advanced?'高階':'基礎'}
          </span>
        </div>
        <div class="text-[11px] text-amber-200 flex items-center gap-1 flex-wrap">費用：${costHtml}</div>
        <div class="text-xs text-slate-200 leading-relaxed flex-1">${annotateIconsHtml(t.effectText)}</div>${isLearner ? `<div class="text-[10.5px] px-1.5 py-0.5 rounded border ${zOwned ? 'bg-rose-500/25 border-rose-400 text-rose-200 font-bold' : 'bg-slate-900 border-slate-700 text-slate-400'}">${zOwned ? '🔴 澤弗翁已研（駭客-3金）' : '紅格'}：${escapeGalleryHtml(t.redLabel || '')}</div>` : ''}
        ${!owned && isMyActionTurn && (stdChk.stdOk || altChk.ok) ? `
          <div class="flex flex-wrap gap-1 pt-1 mt-auto">
            ${stdChk.stdOk ? `<button type="button" data-tech-res="${t.id}:standard" class="btn-primary rounded-lg px-2 py-1 text-[11px] flex-1">研發（金幣）</button>` : ''}
            ${altChk.ok ? `<button type="button" data-tech-res="${t.id}:alt" class="btn-secondary rounded-lg px-2 py-1 text-[11px] border-cyan-400/60 text-cyan-200 flex-1">研發（${t.altResearch}發現）</button>` : ''}
          </div>
        ` : ''}
      </div>
    `;
  };

  const modalEl = document.getElementById('detail-modal');
  modalEl.classList.remove('hidden');
  modalEl.innerHTML = `
    <div class="modal-card aog-large-modal selectable-text" role="dialog" aria-modal="true" aria-label="${escapeGalleryHtml(p.name)} 科技樹">
      <div class="aog-modal-header flex items-center justify-between gap-2 pb-2.5 border-b border-slate-700/70 shrink-0">
        <div>
          <div class="text-xs text-cyan-300">${isLearner ? '專屬12格科技板：T1 → T4；紅格標記澤弗翁已研發科技' : '由下往上解鎖（底排 T1 → 中排 T2 → 頂排 T3；頂排只需任一相連箭頭之中排科技）'}</div>
          <h3 class="text-base font-black text-white m-0">⬡ ${escapeGalleryHtml(p.name)} · 星際科技樹（${p.techs.length}/${isLearner ? 12 : 9+TECHS.filter(t=>t.factionId&&p.alliance.includes(t.factionId)).length}）</h3>
        </div>
        <button id="btn-close-tech-modal" type="button" class="btn-secondary rounded-lg px-3 py-1.5 text-xs">✕ 關閉</button>
      </div>
      <div class="aog-modal-scroll tech-modal-scroll pt-3 space-y-2">
        <div class="grid grid-cols-3 gap-2 text-center text-xs font-bold text-cyan-300">
          ${cols.map(c => `<div class="rounded-lg bg-slate-900 border border-slate-700/70 py-1">${c.short}</div>`).join('')}
        </div>
        ${isLearner ? `
          <div class="tech-modal-grid">${cols.map(c => renderBigCell(c.ids[0])).join('')}</div>
          <div class="aog-tech-arrow-row text-sm"><span>▲</span><span>▲</span><span>▲</span></div>
          <div class="tech-modal-grid">${cols.map(c => renderBigCell(c.ids[1])).join('')}</div>
          <div class="aog-tech-arrow-row text-sm"><span>▲</span><span>▲</span><span>▲</span></div>
          <div class="tech-modal-grid">${cols.map(c => renderBigCell(c.ids[2])).join('')}</div>
          <div class="aog-tech-arrow-row text-sm"><span>▲</span><span>▲</span><span>▲</span></div>
          <div class="tech-modal-grid">${cols.map(c => renderBigCell(c.ids[3])).join('')}</div>
        ` : `
          <div class="tech-modal-grid">${cols.map(c => renderBigCell(c.ids[0])).join('')}</div>
          <div class="aog-tech-diag-row text-sm"><span>↑ ↖</span><span>↗ ↑ ↖</span><span>↗ ↑</span></div>
          <div class="tech-modal-grid">${cols.map(c => renderBigCell(c.ids[1])).join('')}</div>
          <div class="aog-tech-arrow-row text-sm"><span>▲</span><span>▲</span><span>▲</span></div>
          <div class="tech-modal-grid">${cols.map(c => renderBigCell(c.ids[2])).join('')}</div>
        `}
        ${isLearner ? '' : `<h4 class="text-cyan-200 font-bold">已入盟派系的專屬科技（每項須另花 1 AP 與研發資源）</h4><div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${TECHS.filter(t=>t.factionId&&p.alliance.includes(t.factionId)).map(t=>renderBigCell(t.id)).join('')||'<p class="text-sm text-slate-300">目前聯盟沒有專屬科技。</p>'}</div>`}
      </div>
    </div>
  `;

  modalEl.querySelector('#btn-close-tech-modal')?.addEventListener('click', closeModals);
  modalEl.addEventListener('click', e => { if (e.target === modalEl) closeModals(); }, { once: true });
  modalEl.querySelectorAll('[data-tech-res]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [tid, payMode] = btn.dataset.techRes.split(':');
      executeAndRefresh({ type: 'research', playerIdx: p.seat, techId: tid, payMode });
    });
  });
}

function openEnemyRecruitSpotlight(seatIdx, factionId, isChief) {
  if (!state) return;
  const p = state.players[seatIdx];
  const f = getFactionById(factionId);
  if (!p || !f) {
    aiPausedByReveal = false;
    scheduleAIIfNeeded();
    return;
  }
  const ideo = IDEOLOGIES[f.ideology];
  const pt = PLANET_TYPES[f.planet];
  playTone('recruit');

  const modalEl = document.getElementById('detail-modal');
  modalEl.innerHTML = `
    <div class="modal-card enemy-recruit-card selectable-text max-w-[440px] w-[92vw] p-5 space-y-3.5" role="dialog" aria-modal="true" aria-label="敵方陣營登場">
      <div class="enemy-recruit-ring"></div>
      <div class="flex items-center justify-between gap-2">
        <span class="px-2.5 py-1 rounded-full bg-rose-500/25 border border-rose-400/75 text-xs text-rose-200 font-bold">
          ⚡ ${isChief ? '敵方首席陣營登場' : '敵方招募新陣營入盟'}
        </span>
        <span class="text-xs font-bold" style="color:${p.colorHex}">${escapeGalleryHtml(p.name)}</span>
      </div>
      <div class="flex items-center gap-3.5">
        <button type="button" id="btn-zoom-enemy-portrait" class="gallery-portrait" aria-label="放大${escapeGalleryHtml(f.name)}圖片與能力"><img src="${f.art}" alt="${escapeGalleryHtml(f.name)}" class="w-20 h-20 rounded-xl object-cover border-2 border-amber-400/80 shadow-lg shrink-0"/><span class="block text-xs text-cyan-200 mt-1">點擊放大</span></button>
        <div class="min-w-0 flex-1 space-y-1">
          <h3 class="text-lg font-black text-white m-0">${escapeGalleryHtml(f.name)}</h3>
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="text-xs text-cyan-200">${ideologyImgHtml(f.ideology, 16)} ${ideo.name}</span>
            <span class="adapt-planet-pill">${planetSvg(f.planet, 15)} 適應：${pt.name}</span>
          </div>
          <div class="text-xs text-amber-200">登場獎勵：${formatBundleHtml(f.debut)}</div>
        </div>
      </div>
      <div class="rounded-xl bg-black/55 border border-slate-700/70 p-3 space-y-1.5 text-xs">
        ${renderCompactFactionAbilitiesHtml(f, p)}
      </div>
      <button id="btn-dismiss-enemy-recruit" type="button" class="btn-primary rounded-xl py-2.5 px-4 text-sm w-full">
        ✓ 確定（繼續對局）
      </button>
    </div>
  `;

  modalEl.classList.remove('hidden');
  modalEl.querySelector('#btn-zoom-enemy-portrait')?.addEventListener('click',()=>openArtZoomModal({src:f.art,title:`${f.name} (${f.en})`,subtitle:`${p.name} · ${ideo.name}`,accent:f.accent,faction:f,detailRows:f.abilities.map(([name,timing,text])=>({label:`${name}（${timing}）`,text}))}));
  modalEl.querySelector('#btn-dismiss-enemy-recruit')?.addEventListener('click', closeModals);
}

function openFactionGalleryModal(scope, seatIdx, navigation = {}) {
  if (!state) return;
  const p = state.players[seatIdx];
  if (!p) return;
  const activeP = state.players[state.activePlayerIdx];
  const isHumanTurn = !activeP.isAI && state.pendingHandoffPlayerIdx === null && activeP.seat === seatIdx && (state.phase === 'action' || state.phase === 'production') && (!state.pendingChoice || state.pendingChoice.type === 'afterAction');
  const ownCards = !p.isAI;
  const onBack = navigation.onBack || (() => handleDockOpen(ownCards ? 'mycards' : 'opponents'));
  const backLabel = navigation.backLabel || (ownCards ? '返回角色選單' : '返回敵方動態');
  if (scope === 'all' && (p.isAI || seatIdx !== state.activePlayerIdx || state.pendingHandoffPlayerIdx !== null)) return;
  const ids = scope === 'all' || scope === 'hand' ? p.hand : p.alliance;
  const abilityActions = scope === 'all' && isHumanTurn ? getFreeFactionActions(state,p.seat) : [];
  const title = scope === 'all' ? `${p.name} · 手牌角色能力（${ids.length} 張）` : scope === 'hand' ? `${p.name} · 私人手牌全部能力（${ids.length} 張）` : `${p.name} · 已入盟陣營全部能力（${ids.length}/3）`;
  const modalEl = document.getElementById('detail-modal');
  modalEl.classList.remove('hidden');

  modalEl.innerHTML = `
    <div class="modal-card aog-large-modal selectable-text" role="dialog" aria-modal="true" aria-label="${escapeGalleryHtml(title)}">
      <div class="aog-modal-header flex items-center justify-between gap-2 pb-2.5 border-b border-slate-700/70 shrink-0">
        <div>
          <div class="text-[11px] font-bold text-cyan-300">${scope === 'all' ? '手牌能力 · 點頭像看完整圖卡' : scope === 'hand' ? '手牌能力 · 點頭像看完整圖卡' : '聯盟能力 · 點頭像看完整圖卡'}</div>
          <h3 class="text-base font-black text-white m-0">${escapeGalleryHtml(title)}</h3>
          ${compactTechCostNoteHtml()}
        </div>
        <button data-modal-back id="btn-back-gallery" type="button" class="btn-secondary rounded-lg px-3 py-1.5 text-xs">↩ ${escapeGalleryHtml(backLabel)}</button>
        <button id="btn-close-gallery" type="button" class="btn-secondary rounded-lg px-3 py-1.5 text-xs font-black">✕ 關閉</button>
      </div>
      <div class="aog-modal-scroll pt-3 faction-gallery-grid">
        ${abilityActions.map((a,i)=>`<button type="button" data-gallery-ability="${i}" class="btn-cyan rounded-xl px-3 py-2">${escapeGalleryHtml(a.label)}</button>`).join('')}
        ${ids.length ? ids.map((fid, idx) => {
          const cardScope = p.hand.includes(fid) ? 'hand' : 'alliance';
          const f = getFactionById(fid);
          const ideo = IDEOLOGIES[f.ideology];
          const pt = PLANET_TYPES[f.planet];
          const recChk = (cardScope === 'hand' && isHumanTurn) ? checkPlayFaction(state, p.seat, fid, 'recruit') : { ok: false };
          const supChk = (cardScope === 'hand' && isHumanTurn) ? checkPlayFaction(state, p.seat, fid, 'support') : { ok: false };
          const ideoChk = (cardScope === 'hand' && isHumanTurn) ? checkPlayFaction(state, p.seat, fid, 'ideology') : { ok: false };
          return `
            <div class="faction-gallery-card">
              <div class="flex items-center gap-2.5">
                <button type="button" data-gallery-faction="${fid}" class="gallery-portrait" aria-label="查看${escapeGalleryHtml(f.name)}完整圖卡"><img src="${f.art}" alt="${escapeGalleryHtml(f.name)}" class="w-14 h-14 rounded-lg object-cover border border-amber-400/50"/></button>
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-1.5">
                    <span class="text-sm font-black text-white truncate">${escapeGalleryHtml(f.name)}</span>
                    ${cardScope === 'alliance' && idx === 0 ? '<span class="px-1.5 py-0.5 rounded bg-amber-400/25 text-amber-200 text-[10px] font-black">首席</span>' : ''}
                  </div>
                  <div class="flex flex-wrap items-center gap-1.5 mt-1">
                    <span class="text-xs font-bold text-cyan-200">${ideologyImgHtml(f.ideology, 15)} ${ideo.name}</span>
                    <span class="adapt-planet-pill">${planetSvg(f.planet, 14)} 適應：${pt.name}</span>
                  </div>
                </div>
              </div>
              <div class="rounded-lg bg-slate-950/75 border border-slate-700/60 p-2 space-y-1 text-xs">
                ${renderCompactFactionSummaryHtml(f, p)}
              </div>
              ${cardScope === 'hand' && isHumanTurn ? (() => {
                // Find reachable open planets matching this card's planet adaptation
                const adaptTargets = [];
                if (state.phase === 'action' && p.ap > 0) {
                  for (let si = 0; si < state.systems.length; si++) {
                    const sys = state.systems[si];
                    if (!sys.revealed) continue;
                    for (let pi = 0; pi < sys.planets.length; pi++) {
                      const pl = sys.planets[pi];
                      if (pl.type === f.planet && pl.owner === null) {
                        const cChk = checkColonize(state, p.seat, si, pi, fid);
                        if (cChk.ok && cChk.adaptMode === 'hand') {
                          adaptTargets.push({ si, pi, code: sys.code, cost: cChk.cost.credits });
                        }
                      }
                    }
                  }
                }
                return `
                  <div class="flex flex-wrap gap-1.5 mt-auto pt-1">
                    ${recChk.ok ? `<button type="button" data-gal-act="recruit:${fid}" class="btn-primary rounded-lg px-2.5 py-1.5 text-[11px] flex-1">免費招募入盟</button>` : ''}
                    ${supChk.ok ? `<button type="button" data-gal-act="support:${fid}" class="btn-secondary rounded-lg px-2.5 py-1.5 text-[11px] flex-1">棄牌支援</button>` : ''}
                    ${ideoChk.ok ? `<button type="button" data-gal-act="ideology:${fid}" class="btn-secondary rounded-lg px-2.5 py-1.5 text-[11px]">指定${ideo.name}</button>` : ''}
                    ${adaptTargets.length > 0
                      ? adaptTargets.map(t => `<button type="button" data-gal-adapt="${fid}:${t.si}:${t.pi}" class="btn-secondary rounded-lg px-2.5 py-1.5 text-[11px] border-emerald-400/65 text-emerald-200 w-full">一次性適應：棄牌殖民 ${t.code} ${pt.name}（付 ${t.cost} 金幣）</button>`).join('')
                      : `<button type="button" disabled class="btn-secondary rounded-lg px-2.5 py-1.5 text-[11px] opacity-55 w-full" title="需於行動階段且星系航程內有空置的「${pt.name}」時可使用">一次性適應：棄牌殖民 ${pt.name}（${state.phase === 'production' ? '行動階段可用' : '目前無可殖民之' + pt.name}）</button>`
                    }
                  </div>
                `;
              })() : ''}
            </div>
          `;
        }).join('') : '<div class="text-sm text-slate-400 py-6 text-center col-span-full">目前無角色卡。</div>'}
      </div>
      <div class="draft-preview-footer"><button id="btn-back-gallery-footer" type="button" class="btn-secondary rounded-xl px-3 py-2 text-sm w-full">↩ ${escapeGalleryHtml(backLabel)}</button></div>
    </div>
  `;

  modalEl.querySelector('#btn-back-gallery')?.addEventListener('click', onBack);
  modalEl.querySelector('#btn-back-gallery-footer')?.addEventListener('click', onBack);
  modalEl.querySelectorAll('[data-gallery-faction]').forEach(btn => btn.addEventListener('click', () => {
    const backToGallery = captureModalReturn(() => openFactionGalleryModal(scope, seatIdx, navigation));
    openFactionModal(p.hand.includes(btn.dataset.galleryFaction) ? 'hand' : 'alliance', seatIdx, btn.dataset.galleryFaction, { onBack: backToGallery, backLabel: '返回全部能力' });
  }));
  modalEl.querySelector('#btn-close-gallery')?.addEventListener('click', closeModals);
  modalEl.addEventListener('click', e => { if (e.target === modalEl) closeModals(); }, { once: true });
  modalEl.querySelectorAll('[data-gallery-ability]').forEach(btn=>btn.addEventListener('click',()=>executeAndRefresh(abilityActions[Number(btn.dataset.galleryAbility)])));
  modalEl.querySelectorAll('[data-gal-act]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [mode, fid] = btn.dataset.galAct.split(':');
      if (mode === 'recruit') executeAndRefresh({ type: 'recruit_faction', playerIdx: p.seat, factionId: fid });
      else if (mode === 'support') executeAndRefresh({ type: 'support_faction', playerIdx: p.seat, factionId: fid });
      else if (mode === 'ideology') executeAndRefresh({ type: 'set_ideology', playerIdx: p.seat, factionId: fid });
    });
  });
  modalEl.querySelectorAll('[data-gal-adapt]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [fid, siStr, piStr] = btn.dataset.galAdapt.split(':');
      executeAndRefresh({ type: 'colonize', playerIdx: p.seat, sysIdx: Number(siStr), planetIdx: Number(piStr), adaptCardId: fid });
    });
  });
}

function handleDockOpen(kind) {
  if (!state) return;
  if (kind === 'congress') {
    openCongressPickerModal();
    return;
  }
  const activeP = state.players[state.activePlayerIdx];
  const isHandoffLocked = state.pendingHandoffPlayerIdx !== null;
  const isActiveHuman = !activeP.isAI && !isHandoffLocked;
  const viewerIdx = isActiveHuman ? activeP.seat : (state.lastHumanViewerIdx >= 0 ? state.lastHumanViewerIdx : 0);
  const viewerP = state.players[viewerIdx];
  const showPrivate = !isHandoffLocked && !viewerP.isAI && (state.players.filter(p => !p.isAI).length === 1 || activeP.seat === viewerIdx);

  if (kind === 'compass') { returnToActionCompass(); return; }
  if (kind === 'free') { openOfficialChoices(); return; }
  if (kind === 'tech') {
    openTechTreeModal(viewerIdx);
    return;
  }
  if (kind === 'actions' && (state.phase !== 'action' || state.pendingChoice || !isActiveHuman || activeP.ap < 1)) { openOfficialChoices(); return; }
  if (kind === 'actions' || kind === 'trade') {
    closeModals();
    jumpToSectionWithFx(kind === 'actions' ? 'nine-action-board' : 'section-trade-board');
    return;
  }
  if (kind === 'scores') { openResourceDetailModal('prestige'); return; }
  if (kind === 'abilities') {
    if (!showPrivate) { showToast('交接期間無法查看私人手牌。'); return; }
    openFactionGalleryModal(isActiveHuman ? 'all' : 'hand', viewerIdx, { onBack: closeModals, backLabel: '返回盤面' });
    return;
  }
  if (kind === 'mycards') {
    renderDetailModal(document.getElementById('detail-modal'), {
      title: `🃏 ${viewerP.name} 的角色卡牌`,
      subtitle: `已入盟 ${viewerP.alliance.length}/3 · 手牌 ${viewerP.hand.length} 張（點任一角色卡可預覽並打出）`,
      rows: [{ label: '我方已招募角色能力', html: renderAllianceAbilitiesOverviewHtml(state, viewerIdx, 'self') }, { label: '聯盟與手牌', html: renderPlayerFactionsBlock(state, viewerP, showPrivate, isActiveHuman) }],
      actions: [],
      onClose: closeModals,
    });
    // The dock is rendered outside the board, so bind its gallery controls here.
    document.querySelectorAll('#detail-modal [data-open-faction-gallery]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.preventDefault();
        e.stopPropagation();
        const [scope, seatStr] = btn.dataset.openFactionGallery.split(':');
        openFactionGalleryModal(scope, Number(seatStr), { onBack: captureModalReturn(() => handleDockOpen('mycards')), backLabel: '返回角色選單' });
      });
    });
    // Bind faction card clicks inside this dock modal!
    document.querySelectorAll('#detail-modal [data-inspect-faction]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [ctx, seatStr, fid] = btn.dataset.inspectFaction.split(':');
        openFactionModal(ctx, Number(seatStr), fid, { onBack: captureModalReturn(() => handleDockOpen('mycards')), backLabel: '返回角色選單' });
      });
    });
    return;
  }
  if (kind === 'opponents') {
    const others = state.players.filter(p => p.seat !== viewerIdx);
    renderDetailModal(document.getElementById('detail-modal'), {
      title: '👥 敵方動態',
      subtitle: `其他 ${others.length} 位玩家之資源、聯盟與科技`,
      rows: getEnemyActivityRows(state,viewerIdx),
      actions: [{label:'⚔️ 戰爭規則與戰力詳解',run:openWarPreviewModal}],
      onClose: closeModals,
    });
    document.querySelectorAll('#detail-modal [data-open-tech-modal]').forEach(btn=>btn.addEventListener('click',()=>openTechTreeModal(Number(btn.dataset.openTechModal))));
    bindWarPlanetDetails(()=>handleDockOpen('opponents'),'返回敵方動態');
    document.querySelectorAll('#detail-modal [data-control-planet]').forEach(btn=>btn.addEventListener('click',()=>{
      const [si,pi]=btn.dataset.controlPlanet.split(':').map(Number);
      openPlanetModal(si,pi,{onBack:captureModalReturn(()=>handleDockOpen('opponents')),backLabel:'返回敵方動態'});
    }));
    document.querySelectorAll('#detail-modal [data-inspect-faction]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [ctx, seatStr, fid] = btn.dataset.inspectFaction.split(':');
        openFactionModal(ctx, Number(seatStr), fid, { onBack: captureModalReturn(() => handleDockOpen('opponents')), backLabel: '返回敵方動態' });
      });
    });
    document.querySelectorAll('#detail-modal [data-open-faction-gallery]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.preventDefault(); e.stopPropagation();
        const [scope, seatStr] = btn.dataset.openFactionGallery.split(':');
        openFactionGalleryModal(scope, Number(seatStr), { onBack: captureModalReturn(() => handleDockOpen('opponents')), backLabel: '返回敵方動態' });
      });
    });
    return;
  }
  if (kind === 'log') {
    renderDetailModal(document.getElementById('detail-modal'), {
      title: `📜 本局遊玩紀錄（共 ${state.log.length} 筆）`,
      subtitle: '最新行動顯示於最上方',
      rows: [{ label: '完整行動紀錄', html: renderLogList(state) }],
      actions: [],
      onClose: closeModals,
    });
  }
}

function openHistoryModal() {
  playTone('click');
  renderHistoryModal(
    document.getElementById('history-modal'),
    loadMatchHistory(),
    closeModals,
    () => {
      clearMatchHistory();
      showToast('已清除本機玩家紀錄');
      openHistoryModal();
    }
  );
}

function handleNineAction(actionId) {
  if (!state) return;
  playTone('click');
  const activeP = state.players[state.activePlayerIdx];
  const isHumanTurn = !activeP.isAI && state.pendingHandoffPlayerIdx === null && state.phase === 'action';

  if(actionId==='faction_free'){openOfficialChoices();return;}
  if (actionId === 'supply') {
    openSupplyModal();
    return;
  }
  if (actionId === 'manufacture') {
    const chk1 = checkManufacture(state, activeP.seat, 1);
    const actions = [];
    if (isHumanTurn && chk1.ok) {
      for (let q = 1; q <= chk1.maxQty; q++) {
        actions.push({
          label: `確認製造 +${q} 艘戰艦（付 ${checkManufacture(state,activeP.seat,q).cost.credits} 金幣，共 1 AP）`,
          primary: q === Math.min(2, chk1.maxQty),
          run: () => executeAndRefresh({ type: 'manufacture', playerIdx: activeP.seat, qty: q }),
        });
      }
    }
    renderDetailModal(document.getElementById('detail-modal'), {
      title: '製造艦隊（Manufacture）',
      subtitle: '九大核心行動 · 一次可造多艘戰艦',
      visualHtml: iconImgHtml('fleet', 44, '艦隊'),
      rows: [
        { label: '官方規則與費用', html: annotateIconsHtml('消耗 1 行動點，每付 2 金幣即可建造 1 艘艦隊（單次行動可依金幣一次建造多艘，手邊上限 5 艘艦隊；已研發生物船塢時，每艘改付 1 金幣）。') },
        { label: '目前可建造數量', html: `目前金幣 <strong>${activeP.credits}</strong>、現有艦隊 <strong>${activeP.fleet}/5</strong>，本次最多可一次建造 <strong class="text-amber-300">${chk1.maxQty} 艘</strong>戰艦。` },
      ],
      unavailableReason: isHumanTurn && !chk1.ok ? chk1.reason : (!isHumanTurn ? '目前不在你的行動回合。' : ''),
      actions,
      onClose: closeModals,
    });
    return;
  }
  if (actionId === 'retrieve') {
    const chk = checkRetrieve(state, activeP.seat);
    renderDetailModal(document.getElementById('detail-modal'), {
      title: '考古文物（Retrieve）',
      subtitle: '九大核心行動 · 考古',
      visualHtml: iconImgHtml('relics', 44, '文物'),
      rows: [
        { label: '費用', text: `${chk.cost.credits} 金幣、1 發現、1 行動點。` },
        { label: '效果', text: '每件獲得 1 文物，終局值 1 分，沒有額外聲望。' },
      ],
      unavailableReason: isHumanTurn && !chk.ok ? chk.reason : (!isHumanTurn ? '目前不在你的行動回合。' : ''),
      actions: isHumanTurn ? Array.from({length:chk.maxQty||0},(_,i)=>i+1).map(q=>({label:`考古 ${q} 件文物（同一次行動）`,primary:q===1,run:()=>executeAndRefresh({type:'retrieve',playerIdx:activeP.seat,qty:q})})) : [],
      onClose: closeModals,
    });
    return;
  }
  if (actionId === 'nominate') {
    openCongressPickerModal();
    return;
  }

  // Jump-to-section with Spotlight FX + Return Pill for board-based actions
  if (actionId === 'colonize' || actionId === 'upgrade' || actionId === 'explore') {
    const labelMap = {
      colonize: '已跳轉至星系航路圖：請點選可建立據點的空置星球',
      upgrade: '已跳轉至星系航路圖：請點選自有據點升級星港',
      explore: '已跳轉至星系航路圖：請點選星雲異象（✦）派遣艦隊探索',
    };
    jumpToSectionWithFx('section-galaxy-map', labelMap[actionId]);
    return;
  }
  if (actionId === 'research') {
    openTechTreeModal(activeP.seat);
    return;
  }
  if (actionId === 'trade') {
    jumpToSectionWithFx('section-trade-board', '已跳轉至星際貿易合約區：請點選要執行的貿易合約');
    return;
  }

  // Target-picker modals for colonize / upgrade / explore / research / trade
  const actions = [];
  let title = '', subtitle = '', info = '', emptyReason = '';

  if (actionId === 'colonize') {
    title = '殖民星球（Colonize）';
    subtitle = '選擇可殖民之空置星球';
    info = '需具備該星球適應（結盟或棄手牌一次性適應），依行動前「僅殖民星球」數量支付金錢（不計已發展星球）與 1 行動點。';
    emptyReason = '目前航程內沒有同時滿足「空置、具備適應、金幣足夠」的星球，可先招募陣營、研發曲速或拾荒補金幣。';
    if (isHumanTurn) {
      state.systems.forEach((sys, sIdx) => {
        if (!sys.revealed) return;
        sys.planets.forEach((pl, pIdx) => {
          const chk = checkColonize(state, activeP.seat, sIdx, pIdx);
          if (chk.ok) {
            const pt = PLANET_TYPES[pl.type];
            actions.push({
              label: `${sys.code} ${pt.name}（${pl.label}）· ${chk.adaptMode === 'hand' ? '棄牌適應 ' : ''}付 ${chk.cost.credits} 金幣`,
              primary: actions.length === 0,
              run: () => openPlanetModal(sIdx, pIdx),
            });
          }
        });
      });
    }
  } else if (actionId === 'upgrade') {
    title = '發展星港（Develop）';
    subtitle = '選擇可升級之自有據點';
    info = '基本花費 7 金錢與 1 行動點，獲得 1 聲望，另選 1 影響力或「1 金錢＋1 生產力」，已發展星球終局 2 分。';
    emptyReason = '目前沒有可升級的自有據點，或金幣不足。';
    if (isHumanTurn) {
      state.systems.forEach((sys, sIdx) => {
        sys.planets.forEach((pl, pIdx) => {
          const chk = checkUpgrade(state, activeP.seat, sIdx, pIdx);
          if (chk.ok) {
            const pt = PLANET_TYPES[pl.type];
            actions.push({
              label: `升級 ${sys.code} ${pt.name} 為星港（付 ${formatBundle(chk.cost)}）`,
              primary: actions.length === 0,
              run: () => openPlanetModal(sIdx, pIdx),
            });
          }
        });
      });
    }
  } else if (actionId === 'explore') {
    title = '探索異象（Explore）';
    subtitle = '選擇可探索之星雲異象';
    info = '消耗 1 艦隊與 1 行動點，揭露未知異象並領取獎勵。';
    emptyReason = '目前艦隊不足（需 1 艦隊）或航程內異象皆已探索完畢。';
    if (isHumanTurn) {
      state.systems.forEach((sys, sIdx) => {
        if (!sys.revealed) return;
        sys.anomalies.forEach((an, aIdx) => {
          const chk = checkExplore(state, activeP.seat, sIdx, aIdx);
          if (chk.ok) {
            actions.push({
              label: `探索 ${sys.code} ${sys.name} 異象 #${aIdx + 1}（付 1 艦隊）`,
              primary: actions.length === 0,
              run: () => openAnomalyModal(sIdx, aIdx),
            });
          }
        });
      });
    }
  } else if (actionId === 'research') {
    title = '研發科技（Research）';
    subtitle = '選擇目前可研發之科技';
    info = '支付金幣與發現（或純發現替代）解鎖科技，獲得即時與持續加成及終局分數。';
    emptyReason = '目前金幣／發現不足，或尚未滿足前置科技。';
    if (isHumanTurn) {
      for (const tid of ['terraforming', 'warp_drive', 'ion_cannons', 'orbital_engineering', 'deep_scanner', 'galactic_charter', 'dyson_ring', 'quantum_archive', 'aegis_citadel']) {
        const chk = checkResearch(state, activeP.seat, tid, 'standard');
        if (chk.ok) {
          const t = getTechById(tid);
          actions.push({
            label: `研發 T${t.tier} ${t.name}（${t.vp}分）`,
            primary: actions.length === 0,
            run: () => openTechModal(tid),
          });
        }
      }
    }
  } else if (actionId === 'trade') {
    title = '星際貿易（Trade）';
    subtitle = '選擇目前可執行之貿易合約';
    info = '消耗 1 行動點並支付合約費用，立刻領取對應資源獎勵。';
    emptyReason = '目前資源不足以執行場上 3 張貿易合約。';
    if (isHumanTurn) {
      for (const cid of state.activeContracts) {
        const chk = checkTrade(state, activeP.seat, cid);
        if (chk.ok) {
          const c = getContractById(cid);
          actions.push({
            label: `${c.name}（付 ${formatBundle(chk.cost)}）`,
            primary: actions.length === 0,
            run: () => openTradeModal(cid),
          });
        }
      }
    }
  }

  renderDetailModal(document.getElementById('detail-modal'), {
    title,
    subtitle,
    rows: [{ label: '行動說明', text: info }],
    unavailableReason: !isHumanTurn ? '目前不在你的行動回合。' : (actions.length === 0 ? emptyReason : ''),
    actions: actions.slice(0, 5),
    onClose: closeModals,
  });
}

function returnToSetup() {
  playTone('click');
  clearAITimer();
  if (state) saveState(state);
  state = null;
  closeModals();
  renderApp();
  window.scrollTo({ top: 0, behavior: 'instant' });
  requestAnimationFrame(() => {
    if (!state) window.scrollTo({ top: 0, behavior: 'instant' });
  });
}

// --- Master Render ---

function openOfficialChoices() {
  if (!state) return;
  const p = state.players[state.activePlayerIdx];
  const canAct = !p.isAI && state.pendingHandoffPlayerIdx === null;
  if (state.phase === 'draft' && canAct && !p.draftDone) {
    openDraftPreviewModal();
    return;
  }
  const pending = state.pendingChoice;
  const choices = canAct ? (pending ? getPendingFactionActions(state,p.seat) : getFreeFactionActions(state,p.seat)) : [];
  const canMainAction = canAct && state.phase === 'action' && !pending && p.ap > 0;
  const actions = [];
  if (canMainAction) actions.push({label:'🎯 前往行動九宮格',primary:true,run:()=>handleDockOpen('actions')});
  if (canAct && !pending) {
    const confirmations = {
      production: ['確認生產完成，進入行動階段', 'confirm_production'],
      war_summary: ['確認戰爭結算', 'confirm_war'],
      galactic_summary: ['確認星際結算', 'confirm_galactic']
    };
    const next = confirmations[state.phase];
    if (state.phase==='production' && p.hand.length) actions.push({label:'🃏 查看手牌（行動階段可招募）',run:()=>openFactionGalleryModal('all',p.seat,{onBack:openOfficialChoices,backLabel:'返回生產階段'})});
    if (state.phase==='production' && state.soloScenario?.id==='interstellar_merchant' && state.soloScenario.merchantHarvestDoneRound !== state.round) {
      const ownedCnt = state.systems.flatMap(s => s.planets).filter(pl => pl.owner === 0).length;
      if (ownedCnt > 0 && p.credits >= ownedCnt * 2) {
        actions.push({label:`💰 商會生產：付 ${ownedCnt * 2} 金幣再領全部 ${ownedCnt} 顆星球資源`, run:()=>executeAndRefresh({type:'solo_merchant_harvest',playerIdx:0})});
      }
    }

    if (state.phase==='war_conquer') {
      for (const t of getConquerableTargets(state,p.seat)) actions.push({label:`佔領 ${t.sysCode} ${PLANET_TYPES[t.planetType].name}（付 1 戰艦）`,run:()=>executeAndRefresh({type:'war_conquer',playerIdx:p.seat,sysIdx:t.sysIdx,planetIdx:t.planetIdx})});
      actions.push({label:'放棄佔領，確認戰爭結果',primary:true,run:()=>executeAndRefresh({type:'war_skip',playerIdx:p.seat})});
    }
    if (next) actions.push({label:next[0],primary:true,run:()=>executeAndRefresh({type:next[1],playerIdx:p.seat})});
  }
  if (canAct && state.phase === 'action' && (!pending || pending.type === 'afterAction') && !p.freeCardUsedThisTurn && (p.hand.length || p.alliance.length)) {
    actions.push({label:'🃏 使用角色能力',run:()=>openFactionGalleryModal('all',p.seat,{onBack:openOfficialChoices,backLabel:'返回行動羅盤'})});
  }
  actions.push(...choices.map(a=>({label:a.label||a.type,primary:a.type==='skip_faction_choice',run:()=>executeAndRefresh(a)})));
  const status = pending?.type === 'afterAction' ? '主要行動已完成，只列出可執行的自由行動與結束回合。'
    : pending ? '請完成目前角色觸發效果。'
    : actions.length ? '依目前階段、行動點與資源顯示可執行的選項。' : '目前沒有可執行的行動。';
  renderDetailModal(document.getElementById('detail-modal'), {
    title:`🧭 ${getPhaseLabel(state)} · R${state.phaseReport?.type==='galactic'?state.phaseReport.completedRound:state.round}`, subtitle:status, rows:[{label:'本階段摘要',html:renderPhaseReportHtml(state)}], actions, onClose:closeModals
  });
}


let compassSizeObserver = null;
function syncCompassHeight() {
  compassSizeObserver?.disconnect();
  const hud = document.getElementById('player-hud-card');
  if (!hud) return;
  const update = () => {
    const style = document.documentElement.style;
    const header=document.querySelector('header.app-header');
    if(header)style.setProperty('--app-header-height',`${Math.ceil(header.getBoundingClientRect().height)}px`);
    style.setProperty('--compass-height', `${Math.ceil(hud.getBoundingClientRect().height) + 12}px`);
    const prestige = hud.querySelector('[data-inspect-resource="prestige"]');
    if (prestige) {
      const rect = prestige.getBoundingClientRect();
      style.setProperty('--prestige-width', `${rect.width}px`);
      style.setProperty('--prestige-height', `${rect.height}px`);
    }
  };
  update();
  if (typeof ResizeObserver === 'function') {
    compassSizeObserver = new ResizeObserver(update);
    compassSizeObserver.observe(hud);
    const header=document.querySelector('header.app-header');
    if(header)compassSizeObserver.observe(header);
  }
}

function renderApp() {
  document.body.classList.toggle('in-match', !!(state && state.phase !== 'finished'));
  showReturnPill();
  applyPrefs();
  updateHeaderStatus();
  const root = document.getElementById('main-content');
  const handoffEl = document.getElementById('handoff-overlay');

  if (!state) {
    handoffEl.classList.add('hidden');
    const logoHost = document.getElementById('header-logo-host');
  if (logoHost) logoHost.innerHTML = officialLogoSvg(true);
  const saved = loadState();
    warmMatchArt(saved);
    renderSetupScreen(root, setupConfig, saved, {
      onResume: () => {
        if(!cloudReady())return;
        const s = loadState();
        if (s) {
          state = s;
          playTone('confirm');
          renderApp();
          scheduleAIIfNeeded();
        }
      },
      onDiscardSave: () => {
        if(!cloudReady())return;
        clearSavedState();
        showToast('已清除本機存檔');
        renderApp();
      },
      onSeatCount: n => {
        setupConfig.seatCount = n;
        if (!setupConfig.seats.slice(0, n).some(s => s.type === 'human')) {
          setupConfig.seats[0].type = 'human';
        }
        renderApp();
      },
      soloScenariosOpen: uiState.soloScenariosOpen,
      onSoloToggle: open => { uiState.soloScenariosOpen = open; },
      onSeatName: (idx, val) => { setupConfig.seats[idx].name = val; },
      onSeatType: (idx, type) => {
        setupConfig.seats[idx].type = type;
        if (type === 'ai' && setupConfig.seats[idx].name.startsWith('指揮官')) {
          setupConfig.seats[idx].name = `星環 AI-${idx + 1}`;
        } else if (type === 'human' && setupConfig.seats[idx].name.includes('AI')) {
          setupConfig.seats[idx].name = `指揮官 ${idx + 1}`;
        }
        renderApp();
      },
      onSeatDiff: (idx, diff) => { setupConfig.seats[idx].difficulty = diff; },
      onStartSoloScenario: (scenarioId) => {
        if (!cloudReady()) return;
        uiState.mulliganSelection = [];
        uiState.advisorOpen = false;
        uiState.advisorTab = 0;
        uiState.advisorView = 'mulligan';
        uiState.advisorDetailsOpen = false;
        playTone('confirm');
        state = createSoloScenarioState(scenarioId, setupConfig.seats[0]?.name || '指揮官一號');
        warmMatchArt(state);
        uiState.inspectedSeat = 0;
        startProductionPhase(state);
        saveState(state);
        renderApp();
        window.scrollTo({top:0,behavior:'auto'});
        showToast(`🎯 單人劇本「${state.soloScenario.name}」開始！`);
      },
      onStart: () => {
        if(!cloudReady())return;
        uiState.mulliganSelection = [];
        uiState.advisorOpen = false;
        uiState.advisorTab = 0;
        uiState.advisorView = 'mulligan';
        uiState.advisorDetailsOpen = false;
        state = createMatchState(setupConfig);
        warmMatchArt(state);
        uiState.inspectedSeat = state.players.length > 1 ? 1 : 0;
        saveState(state);
        playTone('confirm');
        renderApp();
        scheduleAIIfNeeded();
      },
      onOpenHistory: openHistoryModal,
      onOpenRules: () => {
        renderRulesCodexModal(document.getElementById('rules-modal'), closeModals);
      },
    });
    if (!root.querySelector('[data-cloud-host="age-of-galaxy"]')) {
      const cloudHost=document.createElement('div');cloudHost.dataset.cloudHost='age-of-galaxy';root.prepend(cloudHost);
    }
    cloudPanel?.refresh();
    return;
  }

  renderGameBoard(root, state, uiState, {
    onFinishPhase: () => { const option=getPhaseFinishOption(state);if(option.type)executeAndRefresh({type:option.type,playerIdx:state.activePlayerIdx});else showToast(option.reason); },
    onMobileOthersToggle: open => { uiState.mobileOthersOpen = open; },
    onEnemyActivityToggle: open => { uiState.enemyActivityOpen = open; },
    onMobilePanelToggle: open => { uiState.mobilePanelOpen = open; },
    onMobileLogToggle: open => { uiState.mobileLogOpen = open; },
    onDockOpen: handleDockOpen,
    onMobileTab: tab => { uiState.mobileTab = tab; renderApp(); },
    onInspectSeat: seat => { uiState.inspectedSeat = seat; renderApp(); },
    onInspectPlanet: openPlanetModal,
    onInspectAnomaly: openAnomalyModal,
    onInspectSystemBack: openSystemBackModal,
    onInspectFaction: openFactionModal,
    onInspectTech: openTechModal,
    onInspectTrade: openTradeModal,
    onInspectCongress: openCongressPickerModal,
    onInspectSupply: openSupplyModal,
    onNineAction: handleNineAction,
    onPreviewDraft: () => { uiState.advisorOpen = false; openDraftPreviewModal(); },
    onOpenDraftAdvisor: () => { playTone('click'); openDraftAdvisorModal(0, { returnTo: 'board', resetView: true }); },
    onOpenSoloAdvisor: () => { playTone('click'); openSoloAdvisorModal(0, { reset: true }); },
    onToggleMulligan: fid => { if (toggleMulliganSelection(fid)) renderApp(); },
    onInspectResource: openResourceDetailModal,
    onWarPreview: openWarPreviewModal,
    onWarConquer: (sysIdx, planetIdx) => executeAndRefresh({ type: 'war_conquer', playerIdx: state.activePlayerIdx, sysIdx, planetIdx }),
    onWarSkip: () => executeAndRefresh({ type: 'war_skip', playerIdx: state.activePlayerIdx }),
    onConfirmProduction: () => executeAndRefresh({ type: 'confirm_production', playerIdx: state.activePlayerIdx }),
    onConfirmWar: () => executeAndRefresh({ type: 'confirm_war', playerIdx: state.activePlayerIdx }),
    onConfirmGalactic: () => executeAndRefresh({ type: 'confirm_galactic', playerIdx: state.activePlayerIdx }),
    onOpenFactionGallery: (scope, seatIdx) => openFactionGalleryModal(scope, seatIdx),
    onOpenTechModal: (seatIdx) => openTechTreeModal(seatIdx),
    onConfirmMulligan: confirmMulligan,
    onNewSetup: () => {
      clearAITimer();
      clearSavedState();
      uiState.advisorOpen = false;
      uiState.advisorTab = 0;
      uiState.advisorView = 'mulligan';
      uiState.advisorDetailsOpen = false;
      state = null;
      renderApp();
    },
    onSoloAction: (act) => {
      executeAndRefresh({ type: `solo_${act}`, playerIdx: 0 });
    },
    onSoloTrade: (tradeIdx) => {
      executeAndRefresh({ type: 'solo_special_trade', playerIdx: 0, tradeIdx });
    },
    onRematch: () => {
      if (state?.soloScenario) {
        const scId = state.soloScenario.id;
        uiState.advisorOpen = false;
        uiState.advisorTab = 0;
        uiState.advisorDetailsOpen = false;
        playTone('confirm');
        state = createSoloScenarioState(scId, setupConfig.seats[0]?.name || '指揮官一號');
        startProductionPhase(state);
        saveState(state);
        renderApp();
        window.scrollTo({top:0,behavior:'auto'});
        return;
      }
      uiState.mulliganSelection = [];
      uiState.advisorOpen = false;
      uiState.advisorTab = 0;
      uiState.advisorView = 'mulligan';
      uiState.advisorDetailsOpen = false;
      clearAITimer();
      state = createMatchState(setupConfig);
      warmMatchArt(state);
      saveState(state);
      playTone('confirm');
      renderApp();
      scheduleAIIfNeeded();
    },
  });


  if (isSoloDecisionPending()) openOfficialChoices();
  syncCompassHeight();
  renderHandoffOverlay(handoffEl, state, () => {
    if (!state) return;
    state.lastHumanViewerIdx = state.pendingHandoffPlayerIdx;
    state.pendingHandoffPlayerIdx = null;
    saveState(state);
    playTone('click');
    renderApp();
  });
}

// --- Bootstrap ---

function init() {
  // Always enter through the home screen. Saved games resume only on request.
  state = null;
  const logoHost = document.getElementById('header-logo-host');
  if (logoHost) logoHost.innerHTML = officialLogoSvg(true);

  document.getElementById('btn-layout-mode')?.addEventListener('click', () => {
    const nextWide = !isWideActive();
    prefs.layout = nextWide ? 'wide' : 'compact';
    savePrefs(prefs);
    applyPrefs();
    showToast(nextWide ? '已切換為大螢幕三欄版（已記住偏好）' : '已切換為精簡單欄版（已記住偏好）');
  });

  document.getElementById('btn-font-scale')?.addEventListener('click', () => {
    const order = ['md', 'lg', 'xl'];
    prefs.fontScale = order[(order.indexOf(prefs.fontScale) + 1) % order.length];
    savePrefs(prefs);
    applyPrefs();
  });

  onMusicStateChange(() => applyPrefs());
  document.getElementById('btn-music')?.addEventListener('click', async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    button.textContent = '🎵 載入';
    try {
      const on = await toggleMusic();
      showToast(on ? '🎵 史詩配樂 Legionnaire 已開啟' : '🎵 背景音樂已關閉');
    } catch (error) {
      showToast(error.message);
    } finally {
      button.disabled = false;
      applyPrefs();
    }
  });

  document.getElementById('return-actions-pill')?.addEventListener('click', returnToTop);

  document.getElementById('btn-sound')?.addEventListener('click', () => {
    prefs.sound = prefs.sound === false;
    savePrefs(prefs);
    applyPrefs();
  });

  document.getElementById('btn-ai-speed')?.addEventListener('click', () => {
    prefs.fastAI = !prefs.fastAI;
    savePrefs(prefs);
    applyPrefs();
    showToast(prefs.fastAI ? 'AI 行動速度：快速' : 'AI 行動速度：標準');
  });

  document.getElementById('btn-icons-header')?.addEventListener('click', () => {
    playTone('click');
    renderRulesCodexModal(document.getElementById('rules-modal'), closeModals, 'icons');
  });

  document.getElementById('btn-history-header')?.addEventListener('click', openHistoryModal);

  document.getElementById('btn-rules-header')?.addEventListener('click', () => {
    playTone('click');
    renderRulesCodexModal(document.getElementById('rules-modal'), closeModals);
  });

  document.getElementById('btn-setup-header')?.addEventListener('click', returnToSetup);

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if(impactDialogOpen()){e.preventDefault();acknowledgeImpactDialog();return;}
      const zoomOv = document.getElementById('card-zoom-overlay');
      if (zoomOv && !zoomOv.classList.contains('hidden')) {
        zoomOv.classList.add('hidden');
      } else {
        const back = document.querySelector('#detail-modal:not(.hidden) [data-modal-back]');
        if (back) back.click();
        else closeModals();
      }
    }
  });

  window.addEventListener('resize', () => {
    applyPrefs();
  });

  renderApp();
  if (state?.pendingChoice && ['swarm_die_mod', 'zephrion_colonize', 'outlaw_lose_planet', 'swarm_clear_pick'].includes(state.pendingChoice.type)) {
    openOfficialChoices();
  }
  scheduleAIIfNeeded();
  warmHomeArt();
  void import('../../shared/cloud-panel.mjs?v=v3-2').then(({createCloudPanel})=>{
    cloudPanel=createCloudPanel({game:'age-of-galaxy',title:'銀河開拓史',saveKey:'age_of_galaxy_official_save_v2',historyKey:'astral_frontier_history_v1',historyLimit:30,
      validateCheckpoint,
      isHome:()=>!state,onBlocked:clearAITimer,onChange:type=>{
        clearAITimer();closeModals();
        if(type==='account')state=null;
        else if(type==='adopt'&&state)state=loadState();
        renderApp();scheduleAIIfNeeded();
      }});
    setCloudStorage(cloudPanel);cloudPanel.refresh();
  }).catch(()=>{});
}

window.addEventListener('DOMContentLoaded', init);
