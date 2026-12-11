// Civilopedia 2.0 Interactive Controller
// Shares verified data with game engine; 100% isolated from Firebase game saves.

import {
  FOCUS_TYPES,
  FOCUS_TYPE_ORDER_TI,
  FOCUS_TYPE_ORDER_BASE,
  STANDARD_FOCUS_CARDS,
  UNIQUE_FOCUS_CARDS,
  CIVILIZATIONS,
  CIV_MAP,
  WORLD_WONDERS,
  WONDER_TYPES,
  WONDER_ERAS,
  TERRAINS,
  RESOURCES,
  NATURAL_WONDERS,
  DISTRICTS,
  GOVERNMENTS,
  CITY_STATES,
  PLAYER_DIPLOMACY_CARDS,
  IBRAHIM_CARD,
  VICTORY_CARDS,
  TECH_DIAL_MAX,
  TECH_DIAL_LOOP_TO,
  TECH_DIAL_MILESTONES,
  EVENT_DIAL_TI,
  EVENT_DIAL_BASE,
  ASSET_PATHS,
  MAIN_PORTALS,
  CORE_RULE_PILLARS,
  SIX_ACTIONS_GUIDE,
  CODEX_TOKENS,
  OFFICIAL_FAQ_ITEMS,
  SETUP_CHECKLIST_ITEMS,
} from '../data/civilopedia-data.js';
import { installGlobalImageFallbacks } from '../services/assets.js';
import { getActionDiagramSvg } from './civilopedia-svg.js';

const LV_ROMAN = ['', 'I', 'II', 'III', 'IV'];
const PAGE_SIZE = 24;

// =========================================================================
// 1. UNIFIED CARD CODEX BUILDER (Single Source of Truth)
// =========================================================================
function buildCodexCatalog() {
  const items = [];

  // 1. Standard Focus Cards
  for (const c of STANDARD_FOCUS_CARDS) {
    const ft = FOCUS_TYPES[c.type];
    items.push({
      id: c.id,
      category: 'standard_focus',
      categoryLabel: '普通行動卡',
      name: c.name,
      enName: c.enName,
      focusType: c.type,
      level: c.level,
      set: c.type === 'growth' ? 'terra-incognita' : 'base',
      image: ASSET_PATHS.focus(c.type),
      icon: ft?.icon || '🃏',
      badge: `${ft?.name || c.type} · Lv.${LV_ROMAN[c.level]}`,
      sub: `${c.enName}｜${ft?.name} Lv.${LV_ROMAN[c.level]}`,
      desc: c.desc,
      extra: `貿易標記效果：${ft?.tradeEffect || '—'}`,
      source: c.verified === 'verbatim-ti-rulebook' ? '官方規則書逐字核實' : '官方系統進階模型（詳見 CARD-VERIFICATION.md）',
      raw: c,
    });
  }

  // 2. 18 Leaders
  for (const civ of CIVILIZATIONS) {
    const uniqueCard = UNIQUE_FOCUS_CARDS.find(u => u.id === civ.uniqueCardId);
    items.push({
      id: `leader_${civ.id}`,
      category: 'leaders',
      categoryLabel: '文明領袖',
      name: `${civ.name} — ${civ.leader}`,
      enName: `${civ.enName} — ${civ.enLeader}`,
      set: civ.set,
      image: ASSET_PATHS.banner(civ.id),
      thumbImage: ASSET_PATHS.leader(civ.id),
      icon: civ.emblem,
      badge: civ.set === 'base' ? '本體領袖' : 'TI 擴充領袖',
      sub: `${civ.enLeader}｜${civ.abilityName}`,
      desc: `【領袖能力：${civ.abilityName}（${civ.enAbilityName}）】${civ.abilityDesc}`,
      extra: `起始焦點列順序：${civ.startingOrder.map(t => FOCUS_TYPES[t]?.name || t).join(' → ')}`,
      linkedId: uniqueCard ? uniqueCard.id : null,
      linkedLabel: uniqueCard ? `前往專屬行動卡：${uniqueCard.name} (Lv.${LV_ROMAN[uniqueCard.level]})` : null,
      source: 'TI Rulebook & Civilization Wiki 核實',
      raw: civ,
    });
  }

  // 3. 18 Leader Unique Focus Cards
  for (const u of UNIQUE_FOCUS_CARDS) {
    const ft = FOCUS_TYPES[u.type];
    const civ = CIV_MAP[u.civId];
    items.push({
      id: u.id,
      category: 'unique_focus',
      categoryLabel: '領袖專屬卡',
      name: u.name,
      enName: u.enName,
      focusType: u.type,
      level: u.level,
      set: 'terra-incognita',
      image: civ ? ASSET_PATHS.banner(civ.id) : ASSET_PATHS.focus(u.type),
      thumbImage: civ ? ASSET_PATHS.leader(civ.id) : ASSET_PATHS.focus(u.type),
      icon: ft?.icon || '⭐',
      badge: `${civ?.name || ''}專屬 · ${ft?.name} Lv.${LV_ROMAN[u.level]}`,
      sub: `${u.enName}｜${civ?.leader || ''}專屬`,
      desc: u.desc,
      extra: u.level === 1
        ? '取得方式：開局直接取代同類型 Lv.I 起始焦點卡（TI p. 8）。'
        : `取得方式：科技轉盤抵達 Lv.${LV_ROMAN[u.level]} 升級門檻時可自由選擇拿取（TI p. 8）。`,
      linkedId: civ ? `leader_${civ.id}` : null,
      linkedLabel: civ ? `查看所屬領袖：${civ.name} — ${civ.leader}` : null,
      source: 'TI Rulebook p. 8 & 官方專屬卡',
      raw: u,
    });
  }

  // 4. World Wonders (36)
  for (const w of WORLD_WONDERS) {
    const wt = WONDER_TYPES[w.type];
    const era = WONDER_ERAS[w.era];
    const resNames = (w.resources || []).map(r => RESOURCES[r]?.name || r).join(' / ');
    items.push({
      id: `wonder_${w.id}`,
      category: 'wonders',
      categoryLabel: '世界奇觀',
      name: w.name,
      enName: w.enName,
      set: w.set,
      image: ASSET_PATHS.wonder(w.type),
      icon: wt?.icon || '🏛️',
      badge: `${wt?.name} · ${era?.name} · 成本 ${w.cost}`,
      sub: `${w.enName}｜成本 ${w.cost}（${resNames}）`,
      desc: w.desc,
      extra: `匹配資源（各 +2 產能）：${resNames}${w.removedInTI ? '｜⚠️ TI 擴充規則開局移出遊戲（TI p. 2）' : ''}`,
      source: w.set === 'base' ? 'Base Game 奇觀卡' : 'Terra Incognita 奇觀卡',
      raw: w,
    });
  }

  // 5. City-States & Diplomacy Cards
  for (const cs of CITY_STATES) {
    const ft = FOCUS_TYPES[cs.focusType];
    items.push({
      id: cs.id,
      category: 'diplomacy',
      categoryLabel: '城邦外交卡',
      name: `城邦：${cs.name}`,
      enName: cs.enName,
      set: 'base',
      image: ASSET_PATHS.emblem(cs.focusType),
      icon: ft?.icon || '🤝',
      badge: `城邦 · ${ft?.name}屬性`,
      sub: `${cs.enName}｜商隊貿易取得`,
      desc: cs.desc,
      extra: '攻打城邦防禦加成固定為 +8；商隊抵達城邦可獲得其外交卡與貿易標記。',
      source: 'Unified Rules p. 5, 30｜TI p. 14',
      raw: cs,
    });
  }
  for (const d of PLAYER_DIPLOMACY_CARDS) {
    items.push({
      id: d.id,
      category: 'diplomacy',
      categoryLabel: '玩家外交卡',
      name: d.name,
      enName: d.enName,
      set: 'base',
      icon: '📜',
      badge: '玩家外交卡',
      sub: `${d.enName}｜與他國城市貿易取得`,
      desc: d.desc,
      extra: '若你主動攻擊給予你此外交卡的玩家，部分外交卡須依規定歸還對方。',
      source: 'Unified Rules p. 4, 31',
      raw: d,
    });
  }
  items.push({
    id: IBRAHIM_CARD.id,
    category: 'diplomacy',
    categoryLabel: '專屬外交卡',
    name: IBRAHIM_CARD.name,
    enName: IBRAHIM_CARD.enName,
    set: 'terra-incognita',
    image: ASSET_PATHS.leader('ottoman'),
    icon: '🕌',
    badge: '鄂圖曼專屬外交卡',
    sub: 'Ibrahim｜蘇萊曼專屬',
    desc: IBRAHIM_CARD.desc,
    extra: 'TI p. 14 澄清：僅收卡的他國玩家可使用其主動效果，鄂圖曼本人不可使用。',
    linkedId: 'leader_ottoman',
    linkedLabel: '查看所屬領袖：鄂圖曼 — 蘇萊曼',
    source: 'TI Rulebook p. 14',
    raw: IBRAHIM_CARD,
  });

  // 6. Five Districts
  for (const dist of DISTRICTS) {
    items.push({
      id: `district_${dist.id}`,
      category: 'districts',
      categoryLabel: '五大行政區',
      name: dist.name,
      enName: dist.enName,
      set: 'terra-incognita',
      image: ASSET_PATHS.emblem(dist.focusType),
      icon: dist.icon,
      badge: `行政區 · ${FOCUS_TYPES[dist.focusType]?.name}`,
      sub: `${dist.enName}｜每玩家限建 1 座`,
      desc: dist.desc,
      extra: '由成長焦點卡建造；可覆蓋己方控制標記但一律以未強化面放置；於事件轉盤「行政區」圖示結算。',
      source: 'TI Rulebook p. 9（逐字核實）',
      raw: dist,
    });
  }

  // 7. Six Governments
  for (const g of GOVERNMENTS) {
    items.push({
      id: `gov_${g.id}`,
      category: 'governments',
      categoryLabel: '六大政體',
      name: g.name,
      enName: g.enName,
      set: 'terra-incognita',
      image: ASSET_PATHS.emblem(g.focusType),
      icon: g.icon,
      badge: `政體 · ${FOCUS_TYPES[g.focusType]?.name} +2 槽`,
      sub: `${g.enName}｜>> 向右偏移 2 格`,
      desc: g.desc,
      extra: '事件轉盤抵達「政體」圖示時，可選擇位於最左側任一「1」號槽位的焦點卡切換為對應政體。',
      source: 'TI Rulebook p. 13',
      raw: g,
    });
  }

  // 8. Victory Cards
  for (const vc of VICTORY_CARDS) {
    const agendaText = vc.agendas.map(a => `• ${a.icon}【${a.name}（${a.enName}）】${a.desc}`).join('\n');
    const title = vc.agendas.map(a => a.name).join(' / ');
    const enTitle = vc.agendas.map(a => a.enName).join(' / ');
    items.push({
      id: vc.id,
      category: 'victory',
      categoryLabel: '勝利卡',
      name: title,
      enName: enTitle,
      set: vc.set,
      icon: vc.isFort ? '🏰' : '🏆',
      badge: vc.isFort ? 'TI 堡壘持續勝利卡' : (vc.set === 'base' ? '本體勝利卡' : 'TI 勝利卡'),
      sub: `${enTitle}${vc.removedInTI ? '（TI 移除）' : ''}`,
      desc: agendaText,
      extra: vc.isFort
        ? '須持續滿足條件！若失去堡壘，必須立刻取回此卡上的控制標記（TI p. 8）。'
        : '達成任一項議程即可放上己方控制標記，即使日後不再滿足條件也不必取回。',
      source: vc.set === 'terra-incognita' ? 'TI Rulebook p. 8, 16' : 'Base Rulebook / Unified p. 1',
      raw: vc,
    });
  }

  // 9. Terrains, Resources, Natural Wonders & Tokens
  for (const t of Object.values(TERRAINS)) {
    items.push({
      id: `terrain_${t.id}`,
      category: 'terrain_tokens',
      categoryLabel: '地形與標記',
      name: `地形：${t.name}`,
      enName: t.enName,
      set: 'base',
      image: ASSET_PATHS.terrain(t.id),
      icon: t.icon,
      badge: t.isWater ? '水域（不可建城／免成熟）' : `地形難度 ${t.difficulty}`,
      sub: `${t.enName}｜難度 ${t.difficulty}`,
      desc: t.isWater
        ? '水域格不可放置控制標記、行政區或城市；一般商隊與軍隊不可進入（除非擁有航行科技）。相鄰水域格不阻擋城市成熟！'
        : `地形難度為 ${t.difficulty}：焦點卡有效槽位須 ≥ ${t.difficulty} 才能在該格放置控制標記、建城、建區或移動單位進入。戰鬥時提供 +${t.difficulty} 基礎地形防禦（城市為 ×2＝+${t.difficulty * 2}）。`,
      source: 'Unified Rules p. 9, 18｜TI p. 16',
      raw: t,
    });
  }
  for (const r of Object.values(RESOURCES)) {
    const wt = WONDER_TYPES[r.wonderType];
    items.push({
      id: `res_${r.id}`,
      category: 'terrain_tokens',
      categoryLabel: '資源標記',
      name: `資源：${r.name}`,
      enName: r.enName,
      set: 'base',
      icon: r.icon,
      badge: `奇觀資源（+2 產能）`,
      sub: `${r.enName}｜對應${wt?.name || ''}`,
      desc: `將控制標記、城市或行政區置於此格時立即獲得。建造匹配奇觀時花費並歸還供應堆，提供 +2 產能；若持有帕倫克城邦外交卡，亦可當作貿易標記花費。`,
      source: 'Unified Rules p. 26, 29',
      raw: r,
    });
  }
  for (const nw of NATURAL_WONDERS) {
    const r = RESOURCES[nw.resource];
    items.push({
      id: nw.id,
      category: 'terrain_tokens',
      categoryLabel: '自然奇觀',
      name: `自然奇觀：${nw.name}`,
      enName: nw.enName,
      set: 'base',
      icon: nw.icon,
      badge: `難度 5｜可重複使用（${r?.name}）`,
      sub: `${nw.enName}｜視同${r?.name}`,
      desc: `所在地格地形難度固定視為 5。佔領後獲得自然奇觀標記，建造匹配奇觀時視同 1 個【${r?.name}】提供 +2 產能，且「使用後不歸還供應堆」（每回合限用一次）！同時計入「資源大亨」與「自然守護」勝利議程。`,
      source: 'Unified Rules p. 26, 29',
      raw: nw,
    });
  }
  for (const tk of CODEX_TOKENS) {
    items.push({
      ...tk,
      categoryLabel: '單位與標記',
      sub: `${tk.enName}｜${tk.badge}`,
      extra: tk.summary,
    });
  }

  return items;
}

const CODEX_CATALOG = buildCodexCatalog();
const CODEX_MAP = Object.fromEntries(CODEX_CATALOG.map(it => [it.id, it]));

// =========================================================================
// 2. APPLICATION STATE
// =========================================================================
const state = {
  ruleset: localStorage.getItem('civ2_cp_ruleset') || 'terra-incognita',
  theme: localStorage.getItem('civ2_cp_theme') || 'dark',
  reading: 'normal',
  activeAction: 'science',
  activeDialIndex: 0,
  codexCategory: 'all',
  codexLevel: 'all',
  codexSet: 'all',
  codexQuery: '',
  codexLimit: PAGE_SIZE,
  selectedCodexId: 'leader_rome',
  // Interactive Lab 1: Focus Row Simulator
  simRow: ['growth', 'culture', 'science', 'economy', 'industry', 'military'],
  simGov: 'democracy',
  simGeorgia: false,
  simTaj: 0,
  // Interactive Lab 2: Tech Dial Simulator
  simTechPos: 0,
  simTechLog: ['轉盤歸零（0 格），準備結算科技行動。'],
  // Lightbox
  lightboxList: [],
  lightboxIndex: 0,
};

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// =========================================================================
// 3. RENDERERS
// =========================================================================
function applyThemeAndRuleset() {
  document.documentElement.setAttribute('data-theme', state.theme);
  document.body.setAttribute('data-reading', state.reading);
  localStorage.setItem('civ2_cp_theme', state.theme);
  localStorage.setItem('civ2_cp_ruleset', state.ruleset);

  document.querySelectorAll('[data-ruleset-btn]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.rulesetBtn === state.ruleset);
  });
  const themeBtn = document.getElementById('btnTheme');
  if (themeBtn) themeBtn.textContent = state.theme === 'dark' ? '☀️ 羊皮紙亮色' : '🌙 深色護眼';

  const readBtn = document.getElementById('btnFullscreen');
  if (readBtn) readBtn.textContent = state.reading === 'fullscreen' ? '◫ 三欄模式' : '⛶ 全螢幕閱讀';

  renderRulePillars();
  renderEventDial();
  renderFocusSimulator();
  updateCombatCalc();
}

function renderPortals() {
  const el = document.getElementById('portalGrid');
  if (!el) return;
  el.innerHTML = MAIN_PORTALS.map(p => `
    <a class="cp-portal" href="#${p.id}">
      <div class="cp-portal-head">
        <span class="cp-portal-title">${p.icon} ${esc(p.title)}</span>
        <span class="cp-portal-badge">${esc(p.badge)}</span>
      </div>
      <div class="cp-portal-desc">${esc(p.desc)}</div>
    </a>
  `).join('');
}

function renderRulePillars() {
  const el = document.getElementById('rulePillarsContainer');
  const banner = document.getElementById('rulesetBanner');
  if (banner) {
    const isTI = state.ruleset === 'terra-incognita';
    banner.className = `cp-mode-note ${isTI ? '' : 'is-base'}`;
    banner.innerHTML = isTI
      ? '<strong>目前顯示：完整擴充版規則（Base + Terra Incognita，預設）</strong> — 已自動套用 TI 6 格行動列、軍隊作戰、五大行政區、六大政體、未知板塊探索、6 格事件轉盤與 5 選 4 堡壘勝利卡；本體舊制已標註區隔。'
      : '<strong>目前顯示：純本體規則（Base Game Only）</strong> — 5 格行動列（無成長卡與行政區）、遠距攻擊與軍事強化、8 格事件轉盤、開局全地圖與 3 張勝利卡。';
  }
  if (!el) return;
  const isTI = state.ruleset === 'terra-incognita';
  el.innerHTML = CORE_RULE_PILLARS.map((p, idx) => `
    <details class="cp-pillar" id="${p.id}" ${idx < 2 ? 'open' : ''}>
      <summary>
        <span class="cp-pillar-num">${p.num}</span>
        <span>${esc(p.title)}</span>
        <span class="cp-source-tag" style="margin-left:auto;">${esc(p.source)}</span>
      </summary>
      <div class="cp-pillar-body">
        <p style="margin:10px 0 8px;">
          <span class="cp-chip ${isTI ? 'cp-chip-ti' : 'cp-chip-base'}">${isTI ? 'Terra Incognita 完整版' : 'Base Game 本體'}</span>
          ${esc(isTI ? p.tiSummary : p.baseSummary)}
        </p>
        <ul>
          ${p.details.map(d => `<li>${esc(d)}</li>`).join('')}
        </ul>
      </div>
    </details>
  `).join('');
}

function renderSixActions() {
  const tabsEl = document.getElementById('actionTabs');
  const bodyEl = document.getElementById('actionChapterBody');
  if (!tabsEl || !bodyEl) return;

  tabsEl.innerHTML = SIX_ACTIONS_GUIDE.map(a => {
    const ft = FOCUS_TYPES[a.type];
    return `
      <button type="button" class="cp-action-tab ${state.activeAction === a.type ? 'active' : ''}" data-action-tab="${a.type}">
        <span>${ft.icon}</span>
        <span>${esc(a.name)}</span>
        <small style="opacity:.75;">${esc(a.enName)}</small>
      </button>
    `;
  }).join('');

  const guide = SIX_ACTIONS_GUIDE.find(a => a.type === state.activeAction) || SIX_ACTIONS_GUIDE[0];
  const ft = FOCUS_TYPES[guide.type];
  const cards = STANDARD_FOCUS_CARDS.filter(c => c.type === guide.type).sort((a, b) => a.level - b.level);
  const diagram = getActionDiagramSvg(guide.type);

  bodyEl.innerHTML = `
    <div id="${guide.anchor}">
      <div class="cp-action-banner">
        <div class="cp-action-art" data-zoom-src="${ASSET_PATHS.focus(guide.type)}" data-zoom-title="${esc(guide.name)}（${esc(guide.enName)}）" data-zoom-desc="${esc(guide.purpose)}">
          <img src="${ASSET_PATHS.focus(guide.type)}" alt="${esc(guide.name)}" loading="lazy" />
        </div>
        <div>
          <div class="cp-meta-chips">
            <span class="cp-chip" style="border-color:${ft.color};color:${ft.color};">${ft.icon} ${esc(guide.name)} · ${esc(guide.enName)}</span>
            <span class="cp-chip">官方出處：${esc(guide.pageRef)}</span>
            ${ft.tiOnly ? '<span class="cp-chip cp-chip-ti">Terra Incognita 專屬</span>' : ''}
          </div>
          <h3 style="margin:4px 0 8px;">1. 行動目的</h3>
          <p style="margin:0;">${esc(guide.purpose)}</p>
        </div>
      </div>

      <h3>2–3. 官方卡面與 Lv.I～IV 科技進化比較</h3>
      <div class="cp-table-wrap">
        <table class="cp-table">
          <thead>
            <tr>
              <th>等級</th>
              <th>卡牌名稱（中 / 英）</th>
              <th>繁體中文效果</th>
              <th>查核狀態</th>
            </tr>
          </thead>
          <tbody>
            ${cards.map(c => `
              <tr>
                <td><strong>Lv.${LV_ROMAN[c.level]}</strong></td>
                <td>
                  <a href="#codex/${c.id}" class="cp-codex-jump" data-codex-jump="${c.id}"><strong>${esc(c.name)}</strong></a><br>
                  <small style="color:var(--text-muted);">${esc(c.enName)}</small>
                </td>
                <td>${esc(c.desc)}</td>
                <td><span class="cp-chip">${c.verified === 'verbatim-ti-rulebook' ? '規則書核實' : '結構化進階'}</span></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>

      <div class="cp-grid-2">
        <div class="cp-box">
          <h4>4. 實際操作步驟</h4>
          <ol>${guide.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
        </div>
        <div class="cp-box">
          <h4>5–6. 有效槽位影響與貿易標記用法</h4>
          <p style="margin:0 0 10px;"><strong>有效槽位影響：</strong>${esc(guide.slotImpact)}</p>
          <p style="margin:0;"><strong>貿易標記（${esc(ft.tradeEffect)}）：</strong>${esc(guide.tradeUsage)}</p>
        </div>
      </div>

      <div class="cp-grid-2">
        <div class="cp-box">
          <h4>7. 合法與不合法操作範例</h4>
          <ul class="cp-legal-list">
            ${guide.legalExamples.map(e => `<li class="cp-legal-ok">${esc(e)}</li>`).join('')}
            ${guide.illegalExamples.map(e => `<li class="cp-legal-err">${esc(e)}</li>`).join('')}
          </ul>
        </div>
        <div class="cp-box">
          <h4>8. 政體、領袖與奇觀交互作用</h4>
          <ul>${guide.synergies.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
        </div>
      </div>

      <h3>9. 遊戲地圖與介面操作圖解</h3>
      <div class="cp-diagram-box">
        ${diagram.svg}
        <div class="cp-diagram-caption">${esc(diagram.caption)}</div>
      </div>

      <div class="cp-box" style="margin-top:14px;">
        <h4>10. 常見錯誤與策略建議 <span class="cp-chip cp-chip-strategy">非官方條文・實戰心法</span></h4>
        <ul>${guide.mistakesAndTips.map(m => `<li>${esc(m)}</li>`).join('')}</ul>
      </div>
    </div>
  `;
}

// =========================================================================
// 4. GWENT-STYLE CARD CODEX
// =========================================================================
function getFilteredCodex() {
  const q = state.codexQuery.trim().toLowerCase();
  return CODEX_CATALOG.filter(it => {
    if (state.codexCategory !== 'all' && it.category !== state.codexCategory) return false;
    if (state.codexSet !== 'all' && it.set !== state.codexSet) return false;
    if (state.codexLevel !== 'all') {
      if (String(it.level || '') !== state.codexLevel) return false;
    }
    if (q) {
      const hay = `${it.name} ${it.enName} ${it.desc} ${it.badge} ${it.sub} ${it.categoryLabel}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderCodexDetailHTML(item) {
  if (!item) {
    return `<div class="cp-inspector-empty">點擊左側百科中的任一張卡牌、領袖、奇觀或行政區，此處將即時顯示完整繁體中文能力與官方來源。</div>`;
  }

  let upgradeCompareHtml = '';
  if (item.category === 'standard_focus' && item.focusType) {
    const chain = STANDARD_FOCUS_CARDS.filter(c => c.type === item.focusType).sort((a, b) => a.level - b.level);
    upgradeCompareHtml = `
      <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border);">
        <div style="font-size:.82rem;font-weight:800;color:var(--gold-bright);margin-bottom:6px;">📈 科技升級前後比較（${esc(FOCUS_TYPES[item.focusType]?.name)}）</div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          ${chain.map(c => `
            <button type="button" class="cp-btn" style="justify-content:flex-start;border-radius:8px;text-align:left;white-space:normal;${c.id === item.id ? 'border-color:var(--gold-bright);background:var(--gold-bg);' : ''}" data-codex-select="${c.id}">
              <strong>Lv.${LV_ROMAN[c.level]} ${esc(c.name)}</strong>
              <span style="font-weight:400;font-size:.78rem;color:var(--text-muted);">${esc(c.enName)}</span>
            </button>
          `).join('')}
        </div>
      </div>
    `;
  }

  return `
    ${item.image ? `
      <div class="cp-inspector-card-art" data-open-codex-lightbox="${item.id}">
        <img src="${item.image}" alt="${esc(item.name)}" loading="lazy" />
        <span class="cp-zoom-hint">🔍 點擊放大 / 左右切換</span>
      </div>
    ` : ''}
    <div class="cp-meta-chips">
      <span class="cp-chip">${esc(item.categoryLabel)}</span>
      <span class="cp-chip ${item.set === 'terra-incognita' ? 'cp-chip-ti' : 'cp-chip-base'}">${item.set === 'terra-incognita' ? 'Terra Incognita' : 'Base Game'}</span>
    </div>
    <h3 class="cp-inspector-title">${item.icon || ''} ${esc(item.name)}</h3>
    <div class="cp-inspector-en">${esc(item.enName)} · ${esc(item.badge)}</div>
    <div class="cp-inspector-body" style="white-space:pre-line;">${esc(item.desc)}</div>
    ${item.extra ? `<div class="cp-box" style="font-size:.84rem;padding:10px 12px;margin-bottom:10px;">${esc(item.extra)}</div>` : ''}
    ${item.linkedId ? `
      <button type="button" class="cp-btn cp-btn-primary" style="width:100%;justify-content:center;margin-bottom:10px;" data-codex-select="${item.linkedId}">
        🔗 ${esc(item.linkedLabel)}
      </button>
    ` : ''}
    <div style="font-size:.76rem;color:var(--text-muted);">出處：${esc(item.source || '官方規則資料')}</div>
    ${upgradeCompareHtml}
  `;
}

function renderCodexInspector() {
  const item = CODEX_MAP[state.selectedCodexId] || CODEX_CATALOG[0];
  const html = renderCodexDetailHTML(item);
  const rightEl = document.getElementById('rightInspectorBody');
  if (rightEl) rightEl.innerHTML = html;

  const mobEl = document.getElementById('mobileCodexDetail');
  if (mobEl && item) {
    mobEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <strong style="color:var(--gold-bright);">卡牌詳情（點擊圖片可放大滑動）</strong>
        <button type="button" class="cp-btn" id="closeMobileDetail">收合</button>
      </div>
      ${html}
    `;
  }
}

function renderCodexGrid() {
  const grid = document.getElementById('codexGrid');
  const countEl = document.getElementById('codexCount');
  const moreBtn = document.getElementById('codexLoadMore');
  if (!grid) return;

  const list = getFilteredCodex();
  if (countEl) countEl.textContent = `共 ${list.length} 筆條目（全百科 ${CODEX_CATALOG.length} 筆）`;

  const slice = list.slice(0, state.codexLimit);
  if (slice.length === 0) {
    grid.innerHTML = `<div class="cp-box" style="grid-column:1/-1;">找不到符合條件的條目，請嘗試清除篩選或改用中／英文關鍵字搜尋。</div>`;
  } else {
    grid.innerHTML = slice.map(it => `
      <button type="button" class="cp-card-tile ${it.id === state.selectedCodexId ? 'selected' : ''}" data-codex-select="${it.id}">
        <div class="cp-card-thumb">
          ${it.thumbImage || it.image
            ? `<img src="${it.thumbImage || it.image}" alt="${esc(it.name)}" loading="lazy" />`
            : `<span class="cp-card-thumb-icon">${it.icon || '📜'}</span>`}
          ${it.level ? `<span class="cp-card-lv">Lv.${LV_ROMAN[it.level]}</span>` : ''}
        </div>
        <div class="cp-card-meta">
          <div class="cp-card-name">${esc(it.name)}</div>
          <div class="cp-card-sub">${esc(it.badge)}</div>
        </div>
      </button>
    `).join('');
  }

  if (moreBtn) {
    const remaining = list.length - slice.length;
    moreBtn.style.display = remaining > 0 ? 'inline-flex' : 'none';
    moreBtn.textContent = `載入更多條目（尚餘 ${remaining} 筆）`;
  }
}

// =========================================================================
// 5. MAP, DISTRICTS & INTERACTIVE EVENT DIAL
// =========================================================================
function renderDistrictsAndTerrainTable() {
  const tBody = document.getElementById('terrainTableBody');
  if (tBody) {
    tBody.innerHTML = Object.values(TERRAINS).map(t => `
      <tr>
        <td><strong>${t.icon} ${esc(t.name)}</strong> <small style="color:var(--text-muted);">${esc(t.enName)}</small></td>
        <td><strong>${t.isWater ? '水域' : `難度 ${t.difficulty}`}</strong></td>
        <td>${t.isWater ? '不可建城／不阻擋成熟' : `控制標記／軍隊 +${t.difficulty}；城市 +${t.difficulty * 2}`}</td>
      </tr>
    `).join('') + `
      <tr>
        <td><strong>🏰 中立堡壘</strong> <small style="color:var(--text-muted);">Fort (TI)</small></td>
        <td><strong>視同森林（3）</strong></td>
        <td>未佔領防禦 +6；不可鄰建城市；攻克後放置己方城市控制</td>
      </tr>
      <tr>
        <td><strong>✨ 自然奇觀</strong> <small style="color:var(--text-muted);">Natural Wonder</small></td>
        <td><strong>固定難度 5</strong></td>
        <td>佔領後每回合可免費重複作為指定資源 +2 產能</td>
      </tr>
    `;
  }

  const dEl = document.getElementById('districtsVisualGrid');
  if (dEl) {
    dEl.innerHTML = DISTRICTS.map(d => `
      <div class="cp-box">
        <h4>${d.icon} ${esc(d.name)}（${esc(d.enName)}）</h4>
        <p style="margin:0 0 8px;">${esc(d.desc)}</p>
        <div style="font-size:.8rem;color:var(--text-muted);">對應焦點：${esc(FOCUS_TYPES[d.focusType]?.name)}｜TI Rulebook p. 9</div>
      </div>
    `).join('');
  }
}

function renderEventDial() {
  const grid = document.getElementById('eventDialGrid');
  const detail = document.getElementById('eventDialDetail');
  if (!grid || !detail) return;

  const dial = state.ruleset === 'terra-incognita' ? EVENT_DIAL_TI : EVENT_DIAL_BASE;
  if (state.activeDialIndex >= dial.length) state.activeDialIndex = 0;

  grid.innerHTML = dial.map((w, i) => `
    <button type="button" class="cp-dial-wedge ${i === state.activeDialIndex ? 'active' : ''}" data-dial-idx="${i}">
      <div style="font-size:.76rem;color:var(--gold-bright);font-weight:800;">第 ${i + 1} 格</div>
      <div style="font-weight:800;margin:2px 0;">${w.icon} ${esc(w.label)}</div>
    </button>
  `).join('');

  const cur = dial[state.activeDialIndex];
  detail.innerHTML = `
    <div class="cp-meta-chips">
      <span class="cp-chip">${state.ruleset === 'terra-incognita' ? 'TI 6 格轉盤' : 'Base 8 格轉盤'} · 第 ${state.activeDialIndex + 1} 格</span>
      <span class="cp-chip">結算時機：每輪開始前（勝利檢查之後）</span>
    </div>
    <h4 style="margin:4px 0 6px;color:var(--gold-bright);">${cur.icon} ${esc(cur.label)}</h4>
    <p style="margin:0 0 6px;">${esc(cur.desc)}</p>
    <p style="margin:0;font-size:.84rem;color:var(--text-muted);">
      特別規則：複合事件先結算前者（蠻族重生／政體更迭），再結算奇觀流轉（TI p. 14）；行政區與政體皆從起始玩家起順時針結算。
    </p>
  `;
}

// =========================================================================
// 6. INTERACTIVE RULES LAB (100% Isolated from Firebase)
// =========================================================================
function renderFocusSimulator() {
  const bar = document.getElementById('focusSimBar');
  const out = document.getElementById('focusSimResult');
  if (!bar || !out) return;

  const isTI = state.ruleset === 'terra-incognita';
  const strengths = isTI ? [1, 1, 2, 3, 4, 5] : [1, 2, 3, 4, 5];
  const row = isTI ? state.simRow : state.simRow.filter(t => t !== 'growth');
  const gov = isTI ? GOVERNMENTS.find(g => g.id === state.simGov) : null;

  bar.style.gridTemplateColumns = `repeat(${row.length}, minmax(0, 1fr))`;
  bar.innerHTML = row.map((type, idx) => {
    const ft = FOCUS_TYPES[type];
    const baseStr = strengths[idx];
    let effIdx = idx;
    const notes = [];
    if (gov && gov.focusType === type) { effIdx += 2; notes.push(`${gov.name}+2`); }
    if (state.simGeorgia) { effIdx += 1; notes.push('喬治亞+1'); }
    if (state.simTaj > 0) { effIdx += state.simTaj; notes.push(`泰姬+${state.simTaj}`); }
    const clamped = Math.min(strengths.length - 1, effIdx);
    const effStr = strengths[clamped];
    const boosted = clamped > idx;
    return `
      <button type="button" class="cp-sim-slot ${boosted ? 'boosted' : ''}" data-sim-resolve="${type}">
        <div style="font-size:.72rem;color:var(--text-muted);">槽位 ${baseStr}</div>
        <div style="font-size:1.25rem;margin:2px 0;">${ft.icon}</div>
        <div style="font-weight:800;">${ft.name}</div>
        <div style="font-size:.74rem;color:${boosted ? 'var(--teal)' : 'var(--gold-bright)'};font-weight:800;">
          有效 ${effStr}${boosted ? ` (${notes.join(' ')})` : ''}
        </div>
      </button>
    `;
  }).join('');

  out.textContent = `點擊任一張焦點卡模擬結算並重置回最左側第 1 槽位！（${isTI ? 'TI 6 格：1, 1, 2, 3, 4, 5' : '本體 5 格：1, 2, 3, 4, 5'}）`;
}

function advanceSimTech(steps) {
  const triggered = [];
  for (let i = 0; i < steps; i++) {
    state.simTechPos += 1;
    if (state.simTechPos > TECH_DIAL_MAX) {
      state.simTechPos = TECH_DIAL_LOOP_TO;
      triggered.push('循環回 15 格');
    }
    if (TECH_DIAL_MILESTONES[state.simTechPos]) {
      triggered.push(`★ 格 ${state.simTechPos} 解鎖 Lv.${LV_ROMAN[TECH_DIAL_MILESTONES[state.simTechPos]]}`);
    }
  }
  const msg = `前進 +${steps} 格 → 目前位於第 ${state.simTechPos} 格${triggered.length ? `｜${triggered.join('、')}` : '（未達里程碑）'}`;
  state.simTechLog.unshift(msg);
  state.simTechLog = state.simTechLog.slice(0, 4);
  renderTechSimulator();
}

function renderTechSimulator() {
  const posEl = document.getElementById('simTechPos');
  const logEl = document.getElementById('simTechLog');
  if (posEl) posEl.textContent = `${state.simTechPos} / 24`;
  if (logEl) logEl.innerHTML = state.simTechLog.map(l => `<li>${esc(l)}</li>`).join('');
}

function updateCombatCalc() {
  const atkSlot = Number(document.getElementById('calcAtkSlot')?.value || 3);
  const atkTrade = Number(document.getElementById('calcAtkTrade')?.value || 0);
  const atkBonus = Number(document.getElementById('calcAtkBonus')?.value || 0);
  const defType = document.getElementById('calcDefType')?.value || 'city';
  const defTerrain = Number(document.getElementById('calcDefTerrain')?.value || 2);
  const defReinf = Number(document.getElementById('calcDefReinf')?.value || 0);
  const defArmy = Number(document.getElementById('calcDefArmy')?.value || 0);
  const defTrade = Number(document.getElementById('calcDefTrade')?.value || 0);

  const atkBase = atkSlot + atkTrade + atkBonus;
  let defBase = 0;
  if (defType === 'fort') defBase = 6;
  else if (defType === 'city_state') defBase = 8;
  else if (defType === 'barbarian') defBase = defTerrain;
  else if (defType === 'army') defBase = defTerrain + defArmy + defTrade;
  else if (defType === 'control') defBase = defTerrain + defReinf + defArmy + defTrade;
  else if (defType === 'city') defBase = defTerrain * 2 + defReinf + defArmy + defTrade;

  // Exact 36-outcome 1d6 vs 1d6 probability (defender wins ties per TI p. 16)
  let wins = 0;
  for (let a = 1; a <= 6; a++) {
    for (let d = 1; d <= 6; d++) {
      if (atkBase + a > defBase + d) wins++;
    }
  }
  const rate = ((wins / 36) * 100).toFixed(1);
  const summaryEl = document.getElementById('calcSummary');
  const rateEl = document.getElementById('calcWinRate');
  if (summaryEl) summaryEl.textContent = `攻方基礎 ${atkBase} vs 守方基礎 ${defBase}（平手守方勝）`;
  if (rateEl) rateEl.textContent = `攻方勝率 ${rate}%（${wins}/36）`;
}

// =========================================================================
// 7. FAQ & AUTO-SAVED CHECKLIST
// =========================================================================
function renderFaqAndChecklist() {
  const faqEl = document.getElementById('faqList');
  if (faqEl) {
    faqEl.innerHTML = OFFICIAL_FAQ_ITEMS.map(f => `
      <details class="cp-pillar">
        <summary>
          <span>❓ ${esc(f.q)}</span>
          <span class="cp-source-tag" style="margin-left:auto;">${esc(f.ref)}</span>
        </summary>
        <div class="cp-pillar-body"><p style="margin:10px 0 4px;">${esc(f.a)}</p></div>
      </details>
    `).join('');
  }

  const chkEl = document.getElementById('setupChecklist');
  if (chkEl) {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem('civ2_cp_checklist') || '{}'); } catch {}
    chkEl.innerHTML = SETUP_CHECKLIST_ITEMS.map(item => `
      <li>
        <label>
          <input type="checkbox" data-chk-id="${item.id}" ${saved[item.id] ? 'checked' : ''} />
          <span>${esc(item.text)}</span>
        </label>
      </li>
    `).join('');
    updateChecklistProgress();
  }
}

function updateChecklistProgress() {
  const inputs = [...document.querySelectorAll('[data-chk-id]')];
  const checked = inputs.filter(i => i.checked).length;
  const pct = inputs.length ? Math.round((checked / inputs.length) * 100) : 0;
  const fill = document.getElementById('chkFill');
  const label = document.getElementById('chkPct');
  if (fill) fill.style.width = `${pct}%`;
  if (label) label.textContent = `${pct}%`;
}

// =========================================================================
// 8. LIGHTBOX (ZOOM + PREV/NEXT + MOBILE SWIPE)
// =========================================================================
function openLightbox(list, index) {
  state.lightboxList = list;
  state.lightboxIndex = Math.max(0, Math.min(index, list.length - 1));
  renderLightbox();
  document.getElementById('cpLightbox')?.classList.add('open');
}

function renderLightbox() {
  const cur = state.lightboxList[state.lightboxIndex];
  if (!cur) return;
  const media = document.getElementById('lbMedia');
  const title = document.getElementById('lbTitle');
  const desc = document.getElementById('lbDesc');
  const counter = document.getElementById('lbCounter');
  if (media) {
    media.innerHTML = cur.image
      ? `<img src="${cur.image}" alt="${esc(cur.name)}" />`
      : `<div style="font-size:4rem;padding:30px;">${cur.icon || '📜'}</div>`;
  }
  if (title) title.textContent = `${cur.name}${cur.enName ? `（${cur.enName}）` : ''}`;
  if (desc) desc.textContent = cur.desc || '';
  if (counter) counter.textContent = `${state.lightboxIndex + 1} / ${state.lightboxList.length}`;
}

function closeLightbox() {
  document.getElementById('cpLightbox')?.classList.remove('open');
}

function stepLightbox(delta) {
  if (state.lightboxList.length <= 1) return;
  state.lightboxIndex = (state.lightboxIndex + delta + state.lightboxList.length) % state.lightboxList.length;
  renderLightbox();
}

// =========================================================================
// 9. DEEP-LINK HASH HANDLING & EVENTS
// =========================================================================
function handleHash() {
  const raw = decodeURIComponent(location.hash || '').replace(/^#/, '');
  if (!raw) return;

  if (raw.startsWith('codex/')) {
    const id = raw.slice(6);
    if (CODEX_MAP[id]) {
      state.selectedCodexId = id;
      state.codexCategory = 'all';
      state.codexQuery = '';
      renderCodexInspector();
      renderCodexGrid();
      document.getElementById('mobileCodexDetail')?.classList.add('open');
      document.getElementById('codex')?.scrollIntoView({ behavior: 'smooth' });
    }
    return;
  }

  const actionMatch = SIX_ACTIONS_GUIDE.find(a => a.anchor === raw);
  if (actionMatch) {
    state.activeAction = actionMatch.type;
    renderSixActions();
    setTimeout(() => document.getElementById('six-actions')?.scrollIntoView({ behavior: 'smooth' }), 30);
    return;
  }

  const pillar = document.getElementById(raw);
  if (pillar && pillar.tagName === 'DETAILS') {
    pillar.open = true;
    pillar.scrollIntoView({ behavior: 'smooth' });
  }
}

function bindEvents() {
  // Topbar controls
  document.querySelectorAll('[data-ruleset-btn]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.ruleset = btn.dataset.rulesetBtn;
      applyThemeAndRuleset();
    });
  });

  document.getElementById('btnTheme')?.addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyThemeAndRuleset();
  });

  document.getElementById('btnFullscreen')?.addEventListener('click', () => {
    state.reading = state.reading === 'fullscreen' ? 'normal' : 'fullscreen';
    applyThemeAndRuleset();
  });

  // Global search jumps to Codex and filters live
  const globalSearch = document.getElementById('globalSearch');
  globalSearch?.addEventListener('input', (e) => {
    state.codexQuery = e.target.value;
    state.codexLimit = PAGE_SIZE;
    const codexInput = document.getElementById('codexSearch');
    if (codexInput && codexInput.value !== state.codexQuery) codexInput.value = state.codexQuery;
    renderCodexGrid();
  });
  globalSearch?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && state.codexQuery.trim()) {
      document.getElementById('codex')?.scrollIntoView({ behavior: 'smooth' });
    }
  });

  // Mobile TOC drawer
  const drawer = document.getElementById('mobileDrawer');
  document.getElementById('btnMobileToc')?.addEventListener('click', () => drawer?.classList.add('open'));
  drawer?.addEventListener('click', (e) => {
    if (e.target === drawer || e.target.closest('a')) drawer.classList.remove('open');
  });

  // Delegated clicks
  document.addEventListener('click', (e) => {
    const actionTab = e.target.closest('[data-action-tab]');
    if (actionTab) {
      state.activeAction = actionTab.dataset.actionTab;
      renderSixActions();
      return;
    }

    const codexJump = e.target.closest('[data-codex-jump]');
    if (codexJump) {
      e.preventDefault();
      const id = codexJump.dataset.codexJump;
      if (CODEX_MAP[id]) {
        state.selectedCodexId = id;
        renderCodexInspector();
        renderCodexGrid();
        document.getElementById('mobileCodexDetail')?.classList.add('open');
        document.getElementById('codex')?.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }

    const codexSel = e.target.closest('[data-codex-select]');
    if (codexSel) {
      const id = codexSel.dataset.codexSelect;
      if (CODEX_MAP[id]) {
        state.selectedCodexId = id;
        renderCodexInspector();
        renderCodexGrid();
        document.getElementById('mobileCodexDetail')?.classList.add('open');
      }
      return;
    }

    const openLb = e.target.closest('[data-open-codex-lightbox]');
    if (openLb) {
      const id = openLb.dataset.openCodexLightbox;
      const item = CODEX_MAP[id];
      if (item) {
        const sameCat = CODEX_CATALOG.filter(x => x.category === item.category);
        const idx = sameCat.findIndex(x => x.id === id);
        openLightbox(sameCat, idx >= 0 ? idx : 0);
      }
      return;
    }

    const zoomSingle = e.target.closest('[data-zoom-src]');
    if (zoomSingle) {
      openLightbox([{
        name: zoomSingle.dataset.zoomTitle || '圖示預覽',
        enName: '',
        image: zoomSingle.dataset.zoomSrc,
        desc: zoomSingle.dataset.zoomDesc || '',
      }], 0);
      return;
    }

    if (e.target.id === 'closeMobileDetail') {
      document.getElementById('mobileCodexDetail')?.classList.remove('open');
      return;
    }

    const dialBtn = e.target.closest('[data-dial-idx]');
    if (dialBtn) {
      state.activeDialIndex = Number(dialBtn.dataset.dialIdx);
      renderEventDial();
      return;
    }

    const simBtn = e.target.closest('[data-sim-resolve]');
    if (simBtn) {
      const t = simBtn.dataset.simResolve;
      state.simRow = [t, ...state.simRow.filter(x => x !== t)];
      renderFocusSimulator();
      const out = document.getElementById('focusSimResult');
      if (out) out.textContent = `已模擬結算【${FOCUS_TYPES[t]?.name}】並重置回最左側第 1 槽位，其餘在左側的卡牌自動右移 1 格！`;
      return;
    }

    const techBtn = e.target.closest('[data-tech-step]');
    if (techBtn) {
      advanceSimTech(Number(techBtn.dataset.techStep));
      return;
    }
  });

  // Codex filters
  document.getElementById('codexCatBar')?.addEventListener('click', (e) => {
    const pill = e.target.closest('[data-cat]');
    if (!pill) return;
    state.codexCategory = pill.dataset.cat;
    state.codexLimit = PAGE_SIZE;
    document.querySelectorAll('#codexCatBar [data-cat]').forEach(b => b.classList.toggle('active', b === pill));
    renderCodexGrid();
  });

  document.getElementById('codexSearch')?.addEventListener('input', (e) => {
    state.codexQuery = e.target.value;
    state.codexLimit = PAGE_SIZE;
    renderCodexGrid();
  });
  document.getElementById('codexLevelFilter')?.addEventListener('change', (e) => {
    state.codexLevel = e.target.value;
    state.codexLimit = PAGE_SIZE;
    renderCodexGrid();
  });
  document.getElementById('codexSetFilter')?.addEventListener('change', (e) => {
    state.codexSet = e.target.value;
    state.codexLimit = PAGE_SIZE;
    renderCodexGrid();
  });
  document.getElementById('codexLoadMore')?.addEventListener('click', () => {
    state.codexLimit += PAGE_SIZE;
    renderCodexGrid();
  });

  // Lab controls
  document.getElementById('simGovSelect')?.addEventListener('change', (e) => {
    state.simGov = e.target.value;
    renderFocusSimulator();
  });
  document.getElementById('simGeorgiaChk')?.addEventListener('change', (e) => {
    state.simGeorgia = e.target.checked;
    renderFocusSimulator();
  });
  document.getElementById('simTajSelect')?.addEventListener('change', (e) => {
    state.simTaj = Number(e.target.value);
    renderFocusSimulator();
  });
  document.getElementById('simFocusReset')?.addEventListener('click', () => {
    state.simRow = ['growth', 'culture', 'science', 'economy', 'industry', 'military'];
    state.simGov = 'democracy';
    state.simGeorgia = false;
    state.simTaj = 0;
    const gSel = document.getElementById('simGovSelect'); if (gSel) gSel.value = 'democracy';
    const gChk = document.getElementById('simGeorgiaChk'); if (gChk) gChk.checked = false;
    const tSel = document.getElementById('simTajSelect'); if (tSel) tSel.value = '0';
    renderFocusSimulator();
  });
  document.getElementById('simTechReset')?.addEventListener('click', () => {
    state.simTechPos = 0;
    state.simTechLog = ['轉盤已重置回 0 格。'];
    renderTechSimulator();
  });

  // Combat calculator inputs
  ['calcAtkSlot', 'calcAtkTrade', 'calcAtkBonus', 'calcDefType', 'calcDefTerrain', 'calcDefReinf', 'calcDefArmy', 'calcDefTrade'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', updateCombatCalc);
    document.getElementById(id)?.addEventListener('change', updateCombatCalc);
  });

  // Spoiler toggle
  document.getElementById('spoilerBtn')?.addEventListener('click', () => {
    const box = document.getElementById('spoilerBox');
    if (!box) return;
    const blurred = box.classList.toggle('blurred');
    document.getElementById('spoilerBtn').textContent = blurred ? '👁️ 點擊揭開老手進階心法與防呆陷阱' : '🙈 收合進階心法';
  });

  // Checklist save
  document.getElementById('setupChecklist')?.addEventListener('change', () => {
    const map = {};
    document.querySelectorAll('[data-chk-id]').forEach(i => { map[i.dataset.chkId] = i.checked; });
    try { localStorage.setItem('civ2_cp_checklist', JSON.stringify(map)); } catch {}
    updateChecklistProgress();
  });

  // Lightbox controls & touch swipe
  document.getElementById('lbClose')?.addEventListener('click', closeLightbox);
  document.getElementById('lbPrev')?.addEventListener('click', () => stepLightbox(-1));
  document.getElementById('lbNext')?.addEventListener('click', () => stepLightbox(1));
  const lb = document.getElementById('cpLightbox');
  lb?.addEventListener('click', (e) => { if (e.target === lb) closeLightbox(); });

  let touchX = 0;
  lb?.addEventListener('touchstart', (e) => { touchX = e.changedTouches[0].clientX; }, { passive: true });
  lb?.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 45) stepLightbox(dx < 0 ? 1 : -1);
  }, { passive: true });

  document.addEventListener('keydown', (e) => {
    if (!lb?.classList.contains('open')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') stepLightbox(-1);
    if (e.key === 'ArrowRight') stepLightbox(1);
  });

  // Scroll progress bar & active TOC highlight
  window.addEventListener('scroll', () => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const bar = document.getElementById('cpProgressBar');
    if (bar) bar.style.width = `${Math.min(100, (window.scrollY / max) * 100)}%`;
  }, { passive: true });

  window.addEventListener('hashchange', handleHash);
}

// =========================================================================
// 10. INIT
// =========================================================================
function init() {
  installGlobalImageFallbacks();

  const heroImg = document.getElementById('heroCoverImg');
  if (heroImg) heroImg.src = ASSET_PATHS.cover;

  renderPortals();
  renderSixActions();
  renderDistrictsAndTerrainTable();
  renderCodexInspector();
  renderCodexGrid();
  renderTechSimulator();
  renderFaqAndChecklist();
  applyThemeAndRuleset();
  bindEvents();
  handleHash();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
