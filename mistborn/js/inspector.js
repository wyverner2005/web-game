/**
 * Mistborn: The Deckbuilding Game — V2 Unified 3-Layer Card Inspector System
 * Architecture inspired by GWENT Web Game's 3-layer UX (Hover Tooltip -> Click Inspector -> Fullscreen Lightbox),
 * styled strictly with Mistborn's Luthadel Gothic Mist-Blue / Steel-Grey / Silver / Antique-Bronze aesthetic.
 *
 * Layer 1: Desktop Hover Floating Tooltip (suppressed on mobile & when card is already shown in Right Inspector)
 * Layer 2: Click Inspector (Desktop Fixed Right Column ~25-30% collapsible | Mobile Swipeable Bottom Sheet)
 * Layer 3: Fullscreen Card Lightbox (Desktop Left Art + Right Breakdown | Mobile Top Pinch-Zoom Art + Bottom Breakdown)
 */

import { METALS, renderMetalToken } from './icons.js';
import { renderCard } from './card-renderer.js';

/* ==================== KEYWORD GLOSSARY (OFFICIAL RULEBOOK V1 & FAQ) ==================== */

const KEYWORD_DEFS = [
  { key: 'push', match: /推擊|PUSH/i, label: '推擊 PUSH', metal: 'steel', desc: '從市場移除指定數量卡牌，並立刻從市場牌庫補上新卡（非強制）。' },
  { key: 'pull', match: /拉引|PULL/i, label: '拉引 PULL', metal: 'iron', desc: '從你的棄牌堆選擇指定數量卡牌，放回你的牌庫頂端。' },
  { key: 'soothe', match: /撫慰|SOOTHE/i, label: '撫慰 SOOTHE', metal: 'brass', desc: '可從手牌、場上或棄牌堆永久移除指定數量卡牌以精簡牌庫（依官方 FAQ 非強制）。' },
  { key: 'seek', match: /探測|SEEK/i, label: '探測 SEEK', metal: 'bronze', desc: '借用市場中費用 ≤ X 的 1 張「行動牌」（不可選盟友），免費結算其上方主能力。' },
  { key: 'riot', match: /煽動|RIOT/i, label: '煽動 RIOT', metal: 'zinc', desc: '免燃燒金屬直接啟動場上 1 位盟友的主能力（每回合每位盟友至多被煽動 1 次，可突破同回合啟動限制）。' },
  { key: 'cloud', match: /銅雲|CLOUD/i, label: '銅雲 CLOUD', metal: 'copper', desc: '回合外反應：承受傷害時，可從手牌棄置此牌以減免指定點數傷害。' },
  { key: 'sense', match: /感官壓制|SENSE/i, label: '感官壓制 SENSE', metal: 'tin', desc: '競爭模式回合外反應：棄置此牌，阻擋指定對手本回合的任務推進點數（單人對統御主無效）。' },
  { key: 'defender', match: /守護者|DEFENDER/i, label: '守護者 DEFENDER', metal: 'pewter', desc: '常駐防禦：對手或統御主對你造成傷害前，必須先擊敗守護者盟友。' },
  { key: 'savant', match: /專家|SAVANT/i, label: '專家 SAVANT', metal: 'atium', desc: '將此牌橫置當作金屬燃燒時，可額外觸發牌面標示的專家獎勵效果。' },
  { key: 'atium', match: /鉵金|ATIUM/i, label: '鉵金 ATIUM', metal: 'atium', desc: '稀有萬能金屬：可代替任意金屬燃燒，不佔用每回合普通金屬燃燒上限；用於最終對決 4 鉵金勝利。' },
];

export function detectCardKeywords(card) {
  if (!card) return [];
  const blob = [
    card.primary?.textZh,
    card.secondary?.textZh,
    card.burning?.textZh,
    card.secondaryBurning?.textZh,
    card.ongoing?.textZh,
    card.savant?.textZh,
    card.offTurn?.textZh,
    card.tier1?.summaryZh,
    card.tier2?.textZh,
    card.tier3?.summaryZh,
    card.effectTextZh,
    card.topReward?.textZh,
    card.firstTopBonus?.textZh,
  ].filter(Boolean).join(' ');

  const found = [];
  for (const kw of KEYWORD_DEFS) {
    if (
      kw.match.test(blob) ||
      (kw.key === 'defender' && card.ongoing?.defender) ||
      (kw.key === 'savant' && card.savant) ||
      (kw.key === 'cloud' && card.offTurn?.cloud) ||
      (kw.key === 'sense' && card.offTurn?.sense)
    ) {
      found.push(kw);
    }
  }
  return found;
}

export function getCardTypeLabel(card) {
  if (!card) return '卡牌';
  switch (card.type) {
    case 'action': return '行動牌 Action';
    case 'ally': return '盟友牌 Ally';
    case 'funding': return '起始資金 Funding';
    case 'training': return '起始訓練 Training';
    case 'character': return '角色卡 Character';
    case 'mission': return '任務軌道 Mission';
    case 'edict': return '統御主敕令 Edict';
    case 'adversary': return '統御主爪牙 Adversary';
    default: return card.type || '卡牌';
  }
}

export function getCardTimingLabel(card, zone) {
  if (!card) return '';
  if (zone === 'market') return '市場購買區：消耗金幣購入後進入棄牌堆（免費獲得或特殊能力除外）';
  if (zone === 'hand') {
    if (card.offTurn?.cloud) return '你的回合打出，或於承受傷害時作為回合外「銅雲」反應棄置';
    if (card.offTurn?.sense) return '你的回合打出，或於競爭模式對手推進任務時「感官壓制」';
    return '你的回合中：可支付需求金屬打出，或橫置當作金屬／刷新強燃金屬';
  }
  if (zone === 'inPlay') return '本回合場上已打出：若具次級連鎖可繼續投入金屬觸發';
  if (zone === 'ally') return '你的常駐盟友：每回合燃燒對應金屬可啟動 1 次（或被煽動 RIOT）';
  if (zone === 'enemyAlly') return '對手場上盟友：競爭模式可消耗傷害擊敗（須優先擊敗守護者 DEFENDER）';
  if (zone === 'enemyPublic') return '對手公開卡牌（僅顯示已公開資訊，不洩露隱藏手牌與牌庫）';
  if (zone === 'discard') return '你的棄牌堆：可供拉引（PULL）或撫慰（SOOTHE）目標';
  if (zone === 'character') return '角色專屬板：隨訓練軌進度解鎖 I／II／III 階能力';
  if (zone === 'mission') return '公共任務軌道：於你的回合花費任務點推進，抵達檢查點與 12 格登頂領獎';
  if (zone === 'adversary') return '統御主爪牙：消耗傷害依序由左至右擊破所有護盾方可消滅';
  if (zone === 'edict') return '統御主敕令：依官方順序 A（統御上升）→ B（額外效果）→ C（回血）→ D（額外行動）結算';
  if (zone === 'log') return '對戰行動紀錄關聯卡牌（唯讀檢視）';
  if (zone === 'compendium') return '卡牌圖鑑（共用即時規則引擎資料庫）';
  return '檢視中';
}

export function getCardAccentColor(card) {
  const m = METALS[card?.metal];
  if (m) return m.accentBright || m.accent;
  if (card?.type === 'edict' || card?.type === 'adversary') return '#C83B4B';
  if (card?.type === 'mission') return '#C4A36A';
  return '#508AC2';
}

/**
 * Renders the structured ability blocks (Items 2-8 of the 11-item Inspector Spec)
 * cleanly separated by section with metal-specific colors — never jammed into one paragraph.
 */
export function renderStructuredAbilityBlocks(card, { zone = '', zhPriority = true, state = null } = {}) {
  if (!card) return '';
  const m = METALS[card.metal];
  const accent = getCardAccentColor(card);
  const typeLabel = getCardTypeLabel(card);
  const timingLabel = getCardTimingLabel(card, zone);
  const keywords = detectCardKeywords(card);

  const metaPills = [];
  metaPills.push(`<span class="ins-meta-pill">${typeLabel}</span>`);
  if (card.cost !== undefined && card.cost !== null) {
    metaPills.push(`<span class="ins-meta-pill ins-meta-pill--cost">🪙 費用 ${card.cost}</span>`);
  }
  if (card.defense !== undefined && card.defense !== null) {
    metaPills.push(`<span class="ins-meta-pill ins-meta-pill--def">🛡 防禦 ${card.defense}</span>`);
  }
  if (m) {
    metaPills.push(`
      <span class="ins-meta-pill ins-meta-pill--metal" style="border-color:${m.accent}; color:${m.accentBright};">
        <span class="ins-inline-token">${renderMetalToken(m.id, { size: 20 })}</span>
        ${m.zh} ${m.en}
      </span>
    `);
  }
  if (card.verificationStatus === 'community_reconstructed') {
    metaPills.push(`<span class="ins-meta-pill ins-meta-pill--warn" title="依社群資料庫重建">⚠ 社群重建</span>`);
  }

  const blocks = [];

  // Character Card Tiers
  if (card.type === 'character') {
    const chM = METALS[card.metal] || METALS.steel;
    blocks.push(`
      <div class="ins-ability-block" style="--block-accent:${chM.accentBright};">
        <div class="ins-ability-head">
          <span class="ins-ability-badge">I 階能力</span>
          <span class="ins-ability-req">${renderMetalToken(chM.id, { size: 22 })} 正在燃燒【${chM.zh}】</span>
        </div>
        <div class="ins-ability-text">${card.tier1?.summaryZh || ''}</div>
      </div>
      <div class="ins-ability-block" style="--block-accent:#C4A36A;">
        <div class="ins-ability-head">
          <span class="ins-ability-badge">II 階能力</span>
          <span class="ins-ability-req">${card.tier2?.badgeZh || '每回合一次'}</span>
        </div>
        <div class="ins-ability-text">${card.tier2?.textZh || ''}</div>
      </div>
      <div class="ins-ability-block" style="--block-accent:#B39DDB;">
        <div class="ins-ability-head">
          <span class="ins-ability-badge">III 階鉵金能力</span>
          <span class="ins-ability-req">${renderMetalToken('atium', { size: 22 })} 正在燃燒【鉵金】</span>
        </div>
        <div class="ins-ability-text">${card.tier3?.summaryZh || ''}</div>
      </div>
    `);
  }

  // Action / Funding Primary & Secondary
  if (card.primary) {
    const pm = METALS[card.primary.metal] || m;
    const reqHtml = pm
      ? `${renderMetalToken(pm.id, { size: 22 })} 需燃燒【${pm.zh}】`
      : '免金屬需求（直接打出）';
    blocks.push(`
      <div class="ins-ability-block" style="--block-accent:${pm?.accentBright || accent};">
        <div class="ins-ability-head">
          <span class="ins-ability-badge">主要能力</span>
          <span class="ins-ability-req">${reqHtml}</span>
        </div>
        <div class="ins-ability-text">${card.primary.textZh || ''}</div>
      </div>
    `);
  }
  if (card.secondary) {
    const sm = METALS[card.secondary.metal] || m;
    const cnt = card.secondary.count || 1;
    const reqText = sm ? `額外投入 +${cnt} 【${sm.zh}】` : `額外投入 +${cnt} 金屬`;
    blocks.push(`
      <div class="ins-ability-block ins-ability-block--secondary" style="--block-accent:${sm?.accentBright || '#C4A36A'};">
        <div class="ins-ability-head">
          <span class="ins-ability-badge ins-ability-badge--gold">次級連鎖</span>
          <span class="ins-ability-req">${sm ? renderMetalToken(sm.id, { size: 22 }) : ''} ${reqText}</span>
        </div>
        <div class="ins-ability-text">${card.secondary.textZh || ''}</div>
      </div>
    `);
  }

  // Ally Burning / Secondary Burning / Ongoing
  if (card.burning) {
    const bm = METALS[card.burning.metal] || m;
    const reqHtml = card.burning.freeActivate
      ? '免燃燒（每回合可直接啟動）'
      : bm ? `${renderMetalToken(bm.id, { size: 22 })} 正在燃燒【${bm.zh}】` : '每回合啟動';
    blocks.push(`
      <div class="ins-ability-block" style="--block-accent:${bm?.accentBright || accent};">
        <div class="ins-ability-head">
          <span class="ins-ability-badge">盟友主動能力</span>
          <span class="ins-ability-req">${reqHtml}</span>
        </div>
        <div class="ins-ability-text">${card.burning.textZh || ''}</div>
      </div>
    `);
  }
  if (card.secondaryBurning) {
    const sbm = METALS[card.secondaryBurning.metal] || m;
    blocks.push(`
      <div class="ins-ability-block ins-ability-block--secondary" style="--block-accent:${sbm?.accentBright || '#C4A36A'};">
        <div class="ins-ability-head">
          <span class="ins-ability-badge ins-ability-badge--gold">盟友進階燃燒</span>
          <span class="ins-ability-req">${sbm ? renderMetalToken(sbm.id, { size: 22 }) : ''} 燃燒 ${card.secondaryBurning.count || 2} 【${sbm?.zh || ''}】</span>
        </div>
        <div class="ins-ability-text">${card.secondaryBurning.textZh || ''}</div>
      </div>
    `);
  }
  if (card.ongoing) {
    blocks.push(`
      <div class="ins-ability-block" style="--block-accent:#D87A45;">
        <div class="ins-ability-head">
          <span class="ins-ability-badge">常駐被動效果</span>
          <span class="ins-ability-req">${card.ongoing.defender ? '🛡 守護者 DEFENDER' : '持續生效'}</span>
        </div>
        <div class="ins-ability-text">${card.ongoing.textZh || ''}</div>
      </div>
    `);
  }
  if (card.offTurn) {
    blocks.push(`
      <div class="ins-ability-block" style="--block-accent:#7BAFD4;">
        <div class="ins-ability-head">
          <span class="ins-ability-badge">回合外反應</span>
          <span class="ins-ability-req">${card.offTurn.cloud ? `🛡 銅雲 -${card.offTurn.cloud} 傷` : `👁 感官壓制 -${card.offTurn.sense}`}</span>
        </div>
        <div class="ins-ability-text">${card.offTurn.textZh || ''}</div>
      </div>
    `);
  }
  if (card.savant) {
    blocks.push(`
      <div class="ins-ability-block" style="--block-accent:#B39DDB;">
        <div class="ins-ability-head">
          <span class="ins-ability-badge ins-ability-badge--gold">專家獎勵 SAVANT</span>
          <span class="ins-ability-req">橫置當作金屬時觸發</span>
        </div>
        <div class="ins-ability-text">${card.savant.textZh || ''}</div>
      </div>
    `);
  }

  // Mission Card Checkpoints & Top Reward
  if (card.type === 'mission') {
    const cps = (card.checkpoints || []).map(cp =>
      `<li><strong>第 ${cp.step} 格：</strong>基礎獎勵（${cp.reward?.type} ${cp.reward?.value || ''}）｜首位獎勵（${cp.firstBonus?.type} ${cp.firstBonus?.value || ''}）</li>`
    ).join('');
    blocks.push(`
      <div class="ins-ability-block" style="--block-accent:#C4A36A;">
        <div class="ins-ability-head">
          <span class="ins-ability-badge ins-ability-badge--gold">登頂獎勵（12 格）</span>
          <span class="ins-ability-req">${card.topReward?.kindZh || ''}</span>
        </div>
        <div class="ins-ability-text">${card.topReward?.textZh || ''}</div>
        ${card.firstTopBonus?.textZh ? `<div class="ins-ability-sub">★ 首位登頂額外：${card.firstTopBonus.textZh}</div>` : ''}
      </div>
      ${cps ? `<div class="ins-ability-block" style="--block-accent:#8296AA;"><div class="ins-ability-head"><span class="ins-ability-badge">沿途檢查點</span></div><ul class="ins-cp-list">${cps}</ul></div>` : ''}
    `);
  }

  // Edict / Adversary
  if (card.type === 'edict' || card.type === 'adversary') {
    const shieldsInfo = card.shields
      ? `<div class="ins-ability-sub">🛡 護盾序列：${card.shields.map((sh, i) => card.brokenShields?.[i] ? `<s>${sh}</s>` : `<strong>${sh}</strong>`).join(' → ')}</div>`
      : '';
    blocks.push(`
      <div class="ins-ability-block" style="--block-accent:#C83B4B;">
        <div class="ins-ability-head">
          <span class="ins-ability-badge ins-ability-badge--danger">${card.type === 'edict' ? '統御敕令效果' : '爪牙威脅效果'}</span>
          <span class="ins-ability-req">${card.subtitleZh || (card.dominanceUp ? `統御 +${card.dominanceUp}` : '')}</span>
        </div>
        <div class="ins-ability-text">${card.effectTextZh || card.descZh || ''}</div>
        ${shieldsInfo}
      </div>
    `);
  }

  // Keyword Glossary Section
  const kwHtml = keywords.length > 0 ? `
    <div class="ins-keywords-box">
      <div class="ins-section-label">關鍵字規則說明</div>
      ${keywords.map(k => `
        <div class="ins-kw-row">
          <span class="ins-kw-tag" style="border-color:${METALS[k.metal]?.accent || '#8296AA'};">${k.label}</span>
          <span class="ins-kw-desc">${k.desc}</span>
        </div>
      `).join('')}
    </div>
  ` : '';

  const titlePrimary = zhPriority
    ? `<span class="ins-name-main">${card.nameZh || card.nameEn || '卡牌'}</span>${card.nameEn ? `<span class="ins-name-sub">${card.nameEn}</span>` : ''}`
    : `<span class="ins-name-main">${card.nameEn || card.nameZh || 'Card'}</span>${card.nameZh ? `<span class="ins-name-sub">${card.nameZh}</span>` : ''}`;

  return `
    <div class="ins-card-header-meta">
      <div class="ins-card-titles">${titlePrimary}</div>
      <div class="ins-meta-pills">${metaPills.join('')}</div>
    </div>
    <div class="ins-timing-line">⏱ ${timingLabel}</div>
    <div class="ins-abilities-stack">${blocks.join('')}</div>
    ${kwHtml}
  `;
}

/**
 * Layer 1: Floating Hover Tooltip Controller (Desktop Pointer Only)
 * - Viewport-clamped
 * - Suppressed on coarse/touch pointers & mobile layout mode
 * - Suppressed when the hovered card is ALREADY open in Desktop Right Fixed Inspector
 */
export class CardTooltipController {
  constructor(getContextFn) {
    this.getContext = getContextFn; // () => { isMobileLayout, inspectedCardId, resolveCardByKey(zone, id) }
    this.el = null;
    this.activeKey = null;
    this.bound = false;
  }

  ensureElement() {
    if (this.el && document.body.contains(this.el)) return this.el;
    const el = document.createElement('div');
    el.id = 'mb-hover-tooltip';
    el.className = 'mb-hover-tooltip';
    el.setAttribute('role', 'tooltip');
    el.hidden = true;
    document.body.appendChild(el);
    this.el = el;
    return el;
  }

  attach(rootEl) {
    if (this.bound || !rootEl) return;
    this.bound = true;

    rootEl.addEventListener('pointerover', (e) => {
      if (e.pointerType === 'touch') return;
      const target = e.target.closest?.('[data-hover-card]');
      if (!target) return;
      this.showForTarget(target, e.clientX, e.clientY);
    });

    rootEl.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || !this.el || this.el.hidden) return;
      const target = e.target.closest?.('[data-hover-card]');
      if (!target) {
        this.hide();
        return;
      }
      this.position(e.clientX, e.clientY);
    });

    rootEl.addEventListener('pointerout', (e) => {
      const target = e.target.closest?.('[data-hover-card]');
      if (!target) return;
      const rel = e.relatedTarget;
      if (rel && target.contains(rel)) return;
      this.hide();
    });

    window.addEventListener('scroll', () => this.hide(), true);
  }

  showForTarget(target, clientX, clientY) {
    const ctx = this.getContext();
    if (!ctx || ctx.isMobileLayout) return this.hide();
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return this.hide();

    const zone = target.dataset.hoverZone || '';
    const cardKey = target.dataset.hoverCard || '';
    if (!cardKey) return this.hide();

    // Suppress tooltip if Desktop Right Fixed Inspector is already showing this exact card!
    if (!ctx.rightCollapsed && ctx.inspectedCardKey && ctx.inspectedCardKey === cardKey) {
      return this.hide();
    }

    const card = ctx.resolveCardByKey(zone, cardKey);
    if (!card) return this.hide();

    const el = this.ensureElement();
    if (this.activeKey !== `${zone}:${cardKey}`) {
      this.activeKey = `${zone}:${cardKey}`;
      const m = METALS[card.metal];
      const primaryText = card.primary?.textZh || card.burning?.textZh || card.tier1?.summaryZh || card.topReward?.textZh || card.effectTextZh || card.ongoing?.textZh || '';
      const secondaryText = card.secondary?.textZh || card.secondaryBurning?.textZh || card.tier2?.textZh || card.offTurn?.textZh || card.savant?.textZh || '';

      el.innerHTML = `
        <div class="htt-head">
          <div class="htt-title">
            <strong>${card.nameZh || card.nameEn}</strong>
            ${card.nameEn ? `<span>${card.nameEn}</span>` : ''}
          </div>
          <div class="htt-badges">
            ${card.cost !== undefined ? `<span class="htt-pill htt-pill--cost">🪙 ${card.cost}</span>` : ''}
            ${m ? `<span class="htt-pill" style="border-color:${m.accent}; color:${m.accentBright};">${m.zh}</span>` : ''}
          </div>
        </div>
        ${primaryText ? `<div class="htt-block"><span class="htt-tag">主要</span> ${primaryText}</div>` : ''}
        ${secondaryText ? `<div class="htt-block htt-block--sec"><span class="htt-tag htt-tag--gold">次級／特殊</span> ${secondaryText}</div>` : ''}
        <div class="htt-foot">點擊選取並展開完整能力與操作</div>
      `;
    }

    el.hidden = false;
    this.position(clientX, clientY);
  }

  position(clientX, clientY) {
    const el = this.el;
    if (!el || el.hidden) return;
    const pad = 16;
    const rect = el.getBoundingClientRect();
    const w = rect.width || 320;
    const h = rect.height || 170;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Prefer right-top of cursor; flip left if near right edge; avoid bottom action bar (bottom 92px)
    let x = clientX + 18;
    let y = clientY - h * 0.35;

    if (x + w + pad > vw) x = clientX - w - 18;
    if (x < pad) x = pad;

    const maxY = Math.max(pad, vh - h - 92);
    if (y > maxY) y = maxY;
    if (y < pad) y = pad;

    el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
  }

  hide() {
    this.activeKey = null;
    if (this.el) this.el.hidden = true;
  }
}

/**
 * Layer 2 (Mobile Bottom Sheet) Touch Gestures:
 * - Horizontal swipe switches prev/next sibling card WITHOUT triggering click/buy/play!
 * - Vertical drag on handle expands/collapses Bottom Sheet!
 */
export function bindBottomSheetGestures(sheetEl, { onPrev, onNext, onToggleExpand, onClose }) {
  if (!sheetEl) return;
  let startX = 0;
  let startY = 0;
  let lockAxis = null; // 'h' | 'v' | null
  let isHandleDrag = false;
  let swiped = false;

  sheetEl.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    startX = t.clientX;
    startY = t.clientY;
    lockAxis = null;
    swiped = false;
    isHandleDrag = !!e.target.closest('.bs-drag-handle, .bs-header');
  }, { passive: true });

  sheetEl.addEventListener('touchmove', (e) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - startX;
    const dy = t.clientY - startY;
    if (!lockAxis) {
      if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.25) {
        lockAxis = 'h';
      } else if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx) * 1.25) {
        lockAxis = 'v';
      }
    }
    if (lockAxis === 'h') {
      // Visual subtle slide feedback
      const clamped = Math.max(-72, Math.min(72, dx * 0.45));
      sheetEl.style.setProperty('--bs-swipe-x', `${clamped}px`);
    }
  }, { passive: true });

  sheetEl.addEventListener('touchend', (e) => {
    sheetEl.style.setProperty('--bs-swipe-x', '0px');
    const t = e.changedTouches?.[0];
    if (!t) return;
    const dx = t.clientX - startX;
    const dy = t.clientY - startY;

    if (lockAxis === 'h' && Math.abs(dx) >= 44) {
      swiped = true;
      if (dx < 0) onNext?.();
      else onPrev?.();
    } else if (lockAxis === 'v' && isHandleDrag && Math.abs(dy) >= 48) {
      swiped = true;
      if (dy < 0) onToggleExpand?.(true);
      else if (sheetEl.classList.contains('is-expanded')) onToggleExpand?.(false);
      else onClose?.();
    }
    lockAxis = null;
  }, { passive: true });

  // Prevent ghost click after swipe so user NEVER accidentally buys or plays a card!
  sheetEl.addEventListener('click', (e) => {
    if (swiped) {
      e.preventDefault();
      e.stopPropagation();
      swiped = false;
    }
  }, true);
}

/**
 * Layer 3 (Fullscreen Card Lightbox) Gestures:
 * - Two-finger pinch-zoom (1x to 2.6x) + double-tap toggle zoom (1x <-> 1.75x)
 * - Horizontal single-finger swipe to switch prev/next sibling when not zoomed in
 */
export function bindLightboxGestures(stageWrapEl, { onPrev, onNext }) {
  if (!stageWrapEl) return;
  let scale = 1;
  let pinchStartDist = 0;
  let pinchStartScale = 1;
  let startX = 0;
  let startY = 0;
  let lastTapMs = 0;
  const inner = stageWrapEl.querySelector('.lb-pinch-target');

  const applyScale = (s) => {
    scale = Math.max(1, Math.min(2.6, s));
    if (inner) {
      inner.style.transform = scale === 1 ? '' : `scale(${scale.toFixed(3)})`;
      stageWrapEl.classList.toggle('is-pinch-zoomed', scale > 1.02);
    }
  };

  stageWrapEl.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartDist = Math.hypot(dx, dy);
      pinchStartScale = scale;
    } else if (e.touches.length === 1) {
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    }
  }, { passive: true });

  stageWrapEl.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2 && pinchStartDist > 0) {
      e.preventDefault();
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      applyScale(pinchStartScale * (dist / pinchStartDist));
    }
  }, { passive: false });

  stageWrapEl.addEventListener('touchend', (e) => {
    if (e.touches.length < 2) pinchStartDist = 0;
    if (e.changedTouches?.length === 1 && scale <= 1.05) {
      const t = e.changedTouches[0];
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;
      if (Math.abs(dx) >= 52 && Math.abs(dx) > Math.abs(dy) * 1.25) {
        if (dx < 0) onNext?.();
        else onPrev?.();
        return;
      }
      // Double-tap zoom
      const now = Date.now();
      if (Math.abs(dx) < 12 && Math.abs(dy) < 12) {
        if (now - lastTapMs < 280) {
          applyScale(scale > 1.1 ? 1 : 1.75);
          lastTapMs = 0;
        } else {
          lastTapMs = now;
        }
      }
    }
  }, { passive: true });
}

/**
 * Helper to render the Fullscreen Card Lightbox HTML (Layer 3)
 * Desktop: Left High-Res Proportional Card | Right Structured zh-TW Breakdown + Legal Actions
 * Mobile: Top High-Res Pinch-Zoomable Card | Bottom Scrollable zh-TW Breakdown + Legal Actions
 */
export function renderLightboxModalHtml({
  card,
  renderOpts = {},
  zone = '',
  index = 0,
  total = 1,
  actionsHtml = '',
  zhPriority = true,
  renderStageFn,
}) {
  if (!card) return '';
  const hasNav = total > 1;
  const breakdownHtml = renderStructuredAbilityBlocks(card, { zone, zhPriority });

  return `
    <div class="modal-backdrop lb-backdrop" data-action="close-lightbox" role="dialog" aria-modal="true" aria-label="${card.nameZh || card.nameEn}">
      <div class="lb-shell" onclick="event.stopPropagation()">
        <header class="lb-topbar">
          <div class="lb-topbar-title">
            <span class="lb-zone-badge">${getCardTypeLabel(card)}</span>
            <strong>${card.nameZh || card.nameEn}</strong>
            ${hasNav ? `<span class="lb-counter">${index + 1} / ${total}</span>` : ''}
          </div>
          <div class="lb-topbar-controls">
            ${hasNav ? `
              <button class="btn btn-sm" data-action="lb-prev" aria-label="上一張卡牌">‹ 上一張</button>
              <button class="btn btn-sm" data-action="lb-next" aria-label="下一張卡牌">下一張 ›</button>
            ` : ''}
            <button class="btn btn-sm btn-danger" data-action="close-lightbox" aria-label="關閉放大檢視">✕ 關閉</button>
          </div>
        </header>

        <div class="lb-body">
          <div class="lb-art-pane">
            ${hasNav ? `<button class="lb-side-arrow lb-side-arrow--prev" data-action="lb-prev" aria-label="上一張">‹</button>` : ''}
            <div class="lb-stage-wrap" id="lb-gesture-wrap">
              <div class="lb-pinch-target">
                ${renderStageFn ? renderStageFn(card, renderOpts, true) : renderCard(card, renderOpts)}
              </div>
              <div class="lb-zoom-tip">手機可雙指縮放或雙擊放大 · 左右滑動切換卡牌 · ESC 返回</div>
            </div>
            ${hasNav ? `<button class="lb-side-arrow lb-side-arrow--next" data-action="lb-next" aria-label="下一張">›</button>` : ''}
          </div>

          <aside class="lb-detail-pane">
            ${breakdownHtml}
            ${actionsHtml ? `
              <div class="lb-actions-box">
                <div class="ins-section-label">可執行操作</div>
                <div class="inspector-actions">${actionsHtml}</div>
              </div>
            ` : ''}
          </aside>
        </div>
      </div>
    </div>
  `;
}
