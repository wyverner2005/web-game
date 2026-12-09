/**
 * Mistborn: The Deckbuilding Game — Unified Card Face Renderer
 * Renders all 9 official card layouts using our approved Traditional Chinese design system.
 * Supports optional custom local art overrides and live runtime overlays (e.g. broken shields).
 */

import {
  METALS,
  renderMetalToken,
  renderGameIcon,
  renderMetalVial,
  renderTrainingStainedGlass,
  renderCardBackSvg,
} from './icons.js';

let customArtMap = {};
export function setCustomArtMap(map) {
  customArtMap = map || {};
}

function resolveArt(card) {
  const key = card.defId || card.id;
  if (key && customArtMap[key]) return customArtMap[key];
  return card.art || 'assets/cards/action_steelpush.jpg';
}

function renderIconRow(icons = [], size = 38) {
  return icons.map(ic => renderGameIcon(ic.type, ic.value, { size })).join('');
}

export function renderCharacterCard(char, { showAnatomy = false, unlockedTier = 3 } = {}) {
  const m = METALS[char.metal] || METALS.steel;
  const atium = METALS.atium;
  const artSrc = resolveArt(char);

  return `
    <article class="mb-card mb-card--landscape mb-card--character ${showAnatomy ? 'show-anatomy' : ''}"
             data-card-id="${char.id}"
             style="--card-accent:${m.accent}; --card-accent-bright:${m.accentBright}; --card-accent-dark:${m.accentDark}; --dial-color:${char.dialColor};">
      <div class="mb-char-art">
        <img src="${artSrc}" alt="${char.nameZh} (${char.nameEn})" loading="lazy"/>
        <div class="mb-char-art-vignette"></div>
      </div>
      <div class="mb-card-bevel"></div>
      <div class="mb-char-panel">
        <header class="mb-char-header">
          <div class="mb-char-name-bar">
            <span class="mb-char-name-en">${char.nameEn}</span>
            <span class="mb-char-name-zh">${char.nameZh}</span>
          </div>
          <div class="mb-char-title-bar">
            <span class="mb-char-title-zh">${char.titleZh}</span>
            <span class="mb-char-title-sep">·</span>
            <span class="mb-char-title-en">${char.titleEn}</span>
          </div>
        </header>

        <section class="mb-char-tier mb-char-tier--1 ${unlockedTier < 1 ? 'is-locked-tier' : ''}">
          <div class="mb-tier-diamond"><span>I</span></div>
          <div class="mb-tier-head">
            <span class="mb-tier-cond">若你正在燃燒…</span>
            <div class="mb-tier-metal-pill">
              <span class="mb-tier-metal-name">${m.zh} <small>${m.en}</small></span>
              <span class="mb-tier-metal-icon">${renderMetalToken(char.metal, { size: 42 })}</span>
            </div>
          </div>
          <div class="mb-tier-body mb-tier-body--icons">
            <div class="mb-icon-cluster">${renderIconRow(char.tier1.icons, 40)}</div>
            <div class="mb-tier-subcaption">${char.tier1.summaryZh}</div>
          </div>
        </section>

        <section class="mb-char-tier mb-char-tier--2 ${unlockedTier < 2 ? 'is-locked-tier' : ''}">
          <div class="mb-tier-diamond"><span>II</span></div>
          <div class="mb-tier-head mb-tier-head--compact">
            <span class="mb-once-pill">${char.tier2.badgeZh} · ${char.tier2.badgeEn}</span>
          </div>
          <div class="mb-tier-body mb-tier-body--text">
            <p>${char.tier2.textZh}</p>
          </div>
        </section>

        <section class="mb-char-tier mb-char-tier--3 ${unlockedTier < 3 ? 'is-locked-tier' : ''}">
          <div class="mb-tier-diamond"><span>III</span></div>
          <div class="mb-tier-head">
            <span class="mb-tier-cond">若你正在燃燒…</span>
            <div class="mb-tier-metal-pill mb-tier-metal-pill--atium">
              <span class="mb-tier-metal-name">${atium.zh} <small>${atium.en}</small></span>
              <span class="mb-tier-metal-icon">${renderMetalToken('atium', { size: 42 })}</span>
            </div>
          </div>
          <div class="mb-tier-body mb-tier-body--icons">
            <div class="mb-icon-cluster">${renderIconRow(char.tier3.icons, 38)}</div>
            <div class="mb-tier-subcaption">${char.tier3.summaryZh}</div>
          </div>
        </section>
      </div>
      <footer class="mb-card-footer">
        <span class="mb-footer-credit">原創重製卡面 · 迷霧之子繁中版</span>
        <span class="mb-footer-id">${char.cardNo || char.id}</span>
      </footer>
    </article>
  `;
}

export function renderActionCard(card, { showAnatomy = false } = {}) {
  const m = METALS[card.metal] || METALS.steel;
  const primaryM = METALS[card.primary?.metal] || m;
  const artSrc = resolveArt(card);

  const secondaryHtml = card.secondary
    ? (() => {
        const sm = METALS[card.secondary.metal] || m;
        const cnt = card.secondary.count || 1;
        const plusLabel = cnt > 1 ? `+${cnt} ${sm.zh}` : `+${sm.zh}`;
        const plusEn = cnt > 1 ? `+${cnt} ${sm.en}` : `+${sm.en}`;
        return `
          <div class="mb-act-box mb-act-box--secondary">
            <div class="mb-act-bar">
              <span class="mb-act-metal-orb">${renderMetalToken(sm.id, { size: 38 })}</span>
              <span class="mb-act-metal-label">${plusLabel} <small>${plusEn}</small></span>
            </div>
            <div class="mb-act-content">
              ${card.secondary.icons?.length ? `<div class="mb-act-icons">${renderIconRow(card.secondary.icons, 34)}</div>` : ''}
              <div class="mb-act-text">
                ${card.secondary.keyword ? `<span class="mb-kw-pill">${card.secondary.keyword.zh} <small>${card.secondary.keyword.en}</small></span>` : ''}
                <p>${card.secondary.textZh}</p>
              </div>
            </div>
          </div>
        `;
      })()
    : '';

  const offTurnHtml = card.offTurn
    ? `
      <div class="mb-act-box mb-act-box--offturn">
        <div class="mb-offturn-ribbon">
          <span>${card.offTurn.keywordZh}</span>
          <small>${card.offTurn.keywordEn}</small>
        </div>
        <div class="mb-offturn-body">
          <div class="mb-offturn-tag">回合外反應 · 無須燃燒金屬</div>
          <p>${card.offTurn.textZh}</p>
        </div>
      </div>
    `
    : '';

  return `
    <article class="mb-card mb-card--portrait mb-card--action ${showAnatomy ? 'show-anatomy' : ''}"
             data-card-id="${card.id}"
             style="--card-accent:${m.accent}; --card-accent-bright:${m.accentBright}; --card-accent-dark:${m.accentDark};">
      <div class="mb-port-art">
        <img src="${artSrc}" alt="${card.nameZh} (${card.nameEn})" loading="lazy"/>
        <div class="mb-port-art-fade"></div>
      </div>
      <div class="mb-card-bevel"></div>
      <header class="mb-port-header">
        <div class="mb-port-title-plate">
          <span class="mb-port-title-zh">${card.nameZh}</span>
          <span class="mb-port-title-en">${card.nameEn}</span>
        </div>
        <div class="mb-cost-badge" title="市場購買費用">
          ${renderGameIcon('coin', card.cost, { size: 54 })}
        </div>
      </header>
      <div class="mb-act-lower">
        <div class="mb-act-main-col">
          <div class="mb-act-box mb-act-box--primary">
            <div class="mb-act-bar">
              <span class="mb-act-metal-orb">${renderMetalToken(primaryM.id, { size: 40 })}</span>
              <span class="mb-act-metal-label">${primaryM.zh} <small>${primaryM.en}</small></span>
            </div>
            <div class="mb-act-content">
              ${card.primary?.icons?.length ? `<div class="mb-act-icons">${renderIconRow(card.primary.icons, 36)}</div>` : ''}
              <div class="mb-act-text">
                ${card.primary?.keyword ? `<span class="mb-kw-pill">${card.primary.keyword.zh} <small>${card.primary.keyword.en}</small></span>` : ''}
                <p>${card.primary?.textZh || ''}</p>
              </div>
            </div>
          </div>
          ${secondaryHtml}
          ${offTurnHtml}
        </div>
        <aside class="mb-act-vial-col">
          ${renderMetalVial(card.metal, card.savant)}
        </aside>
      </div>
      <footer class="mb-card-footer">
        <span class="mb-footer-credit">行動牌 · ${m.zh}系</span>
        <span class="mb-footer-id">${card.cardNo || card.id}</span>
      </footer>
    </article>
  `;
}

export function renderAllyCard(card, { showAnatomy = false } = {}) {
  const m = METALS[card.metal] || METALS.neutral;
  const artSrc = resolveArt(card);

  const burningHtml = card.burning
    ? (() => {
        const bm = METALS[card.burning.metal] || m;
        const isFree = !!card.burning.freeActivate;
        return `
          <section class="mb-ally-box">
            <div class="mb-tier-head">
              <span class="mb-tier-cond">${isFree ? '每回合免費啟動' : '若你正在燃燒…'}</span>
              ${!isFree ? `
                <div class="mb-tier-metal-pill">
                  <span class="mb-tier-metal-name">${bm.zh} <small>${bm.en}</small></span>
                  <span class="mb-tier-metal-icon">${renderMetalToken(bm.id, { size: 40 })}</span>
                </div>
              ` : `<span class="mb-once-pill">FREE</span>`}
            </div>
            <div class="mb-tier-body mb-tier-body--icons">
              ${card.burning.icons?.length ? `<div class="mb-icon-cluster">${renderIconRow(card.burning.icons, 38)}</div>` : ''}
              ${card.burning.keyword ? `<span class="mb-kw-pill">${card.burning.keyword.zh} <small>${card.burning.keyword.en}</small></span>` : ''}
              <div class="mb-tier-subcaption">${card.burning.textZh}</div>
            </div>
          </section>
        `;
      })()
    : '';

  const secondOrOngoingHtml = card.ongoing
    ? `
      <section class="mb-ally-box mb-ally-box--ongoing">
        <div class="mb-tier-head mb-tier-head--compact">
          <span class="mb-ongoing-pill">持續效果 · ONGOING</span>
          <span class="mb-kw-pill mb-kw-pill--defender">${card.ongoing.keywordZh} <small>${card.ongoing.keywordEn}</small></span>
        </div>
        <div class="mb-tier-body mb-tier-body--text">
          <p>${card.ongoing.textZh}</p>
        </div>
      </section>
    `
    : (card.secondaryBurning
        ? (() => {
            const sm = METALS[card.secondaryBurning.metal] || m;
            return `
              <section class="mb-ally-box mb-ally-box--ongoing">
                <div class="mb-tier-head mb-tier-head--compact">
                  <span class="mb-ongoing-pill">此外… +${sm.zh}</span>
                  ${card.secondaryBurning.keyword ? `<span class="mb-kw-pill">${card.secondaryBurning.keyword.zh}</span>` : ''}
                </div>
                <div class="mb-tier-body mb-tier-body--text">
                  <p>${card.secondaryBurning.textZh}</p>
                </div>
              </section>
            `;
          })()
        : '');

  return `
    <article class="mb-card mb-card--landscape mb-card--ally ${showAnatomy ? 'show-anatomy' : ''}"
             data-card-id="${card.id}"
             style="--card-accent:${m.accent}; --card-accent-bright:${m.accentBright}; --card-accent-dark:${m.accentDark};">
      <div class="mb-char-art">
        <img src="${artSrc}" alt="${card.nameZh} (${card.nameEn})" loading="lazy"/>
        <div class="mb-char-art-vignette"></div>
      </div>
      <div class="mb-card-bevel"></div>
      <div class="mb-ally-defense" title="盟友防禦生命值">
        <span class="mb-ally-def-num">${card.defense}</span>
        <span class="mb-ally-def-lbl">防禦</span>
      </div>
      <div class="mb-ally-cost" title="購買費用">
        ${renderGameIcon('coin', card.cost, { size: 54 })}
      </div>
      <div class="mb-ally-panel">
        <header class="mb-ally-header">
          <span class="mb-ally-type-tag">盟友 · ALLY</span>
          <div class="mb-ally-title-row">
            <span class="mb-ally-name-zh">${card.nameZh}</span>
            <span class="mb-ally-name-en">${card.nameEn}</span>
          </div>
        </header>
        ${burningHtml}
        ${secondOrOngoingHtml}
      </div>
      <footer class="mb-card-footer">
        <span class="mb-footer-credit">盟友牌（長駐場上 · 不可作金屬）</span>
        <span class="mb-footer-id">${card.cardNo || card.id}</span>
      </footer>
    </article>
  `;
}

export function renderTrainingCard(card) {
  const m = METALS[card.metal] || METALS.steel;
  return `
    <article class="mb-card mb-card--portrait mb-card--training"
             data-card-id="${card.id}"
             style="--card-accent:${m.accent}; --card-accent-bright:${m.accentBright}; --card-accent-dark:${m.accentDark};">
      <div class="mb-port-art mb-port-art--stained">
        ${renderTrainingStainedGlass(card.metal)}
        <div class="mb-port-art-fade"></div>
      </div>
      <div class="mb-card-bevel"></div>
      <header class="mb-port-header mb-port-header--centered">
        <div class="mb-port-title-plate">
          <span class="mb-port-title-zh">${card.nameZh}</span>
          <span class="mb-port-title-en">${card.nameEn}</span>
        </div>
      </header>
      <div class="mb-act-lower mb-act-lower--training">
        <div class="mb-act-main-col">
          <div class="mb-act-box mb-act-box--primary mb-act-box--tall">
            <div class="mb-act-bar">
              <span class="mb-act-metal-orb">${renderMetalToken(m.id, { size: 42 })}</span>
              <span class="mb-act-metal-label">${m.zh} <small>${m.en}</small></span>
            </div>
            <div class="mb-act-content mb-act-content--centered">
              <div class="mb-icon-cluster">${renderIconRow(card.primary.icons, 46)}</div>
              <p class="mb-training-desc">${card.primary.textZh}</p>
            </div>
          </div>
          <div class="mb-starter-owner-tag">
            <span>起始牌組</span>
            <strong>${card.ownerZh} · ${card.ownerEn}</strong>
          </div>
        </div>
        <aside class="mb-act-vial-col">${renderMetalVial(card.metal, null)}</aside>
      </div>
      <footer class="mb-card-footer">
        <span class="mb-footer-credit">起始訓練牌</span>
        <span class="mb-footer-id">${card.cardNo || 'S'}</span>
      </footer>
    </article>
  `;
}

export function renderFundingCard(card) {
  const artSrc = resolveArt(card);
  return `
    <article class="mb-card mb-card--portrait mb-card--funding"
             data-card-id="${card.id}"
             style="--card-accent:#A98A3A; --card-accent-bright:#D4B55E; --card-accent-dark:#5B491A;">
      <div class="mb-port-art mb-port-art--funding">
        <img src="${artSrc}" alt="${card.nameZh}" loading="lazy"/>
        <div class="mb-port-art-fade"></div>
      </div>
      <div class="mb-card-bevel"></div>
      <header class="mb-port-header mb-port-header--centered">
        <div class="mb-port-title-plate">
          <span class="mb-port-title-zh">${card.nameZh}</span>
          <span class="mb-port-title-en">${card.nameEn}</span>
        </div>
      </header>
      <div class="mb-funding-lower">
        <div class="mb-funding-box">
          <div class="mb-funding-coin-wrap">${renderGameIcon('coin', card.coins || 1, { size: 74 })}</div>
          <p class="mb-funding-text">獲得 ${card.coins || 1} 金幣（購買市場牌或拳幣）</p>
          <span class="mb-funding-sub">起始牌 · 無須燃燒金屬 · 不可作金屬使用</span>
        </div>
      </div>
      <footer class="mb-card-footer">
        <span class="mb-footer-credit">起始資金牌</span>
        <span class="mb-footer-id">${card.cardNo || 'S1'}</span>
      </footer>
    </article>
  `;
}

export function renderMissionCard(card, { progress = 0 } = {}) {
  const artSrc = resolveArt(card);
  const cpMap = new Map((card.checkpoints || []).map(c => [c.step, c]));
  const rows = [];
  for (let step = 12; step >= 1; step--) {
    const cp = cpMap.get(step);
    const reached = progress >= step;
    rows.push(`
      <div class="mb-mission-step ${cp ? 'has-checkpoint' : ''} ${reached ? 'is-reached' : ''}" data-step="${step}">
        <span class="mb-step-num">${step}</span>
        ${cp ? `
          <div class="mb-step-first"><span class="mb-first-badge">首</span>${renderGameIcon(cp.firstBonus.type, cp.firstBonus.value, { size: 22 })}</div>
          <div class="mb-step-reward">${renderGameIcon(cp.reward.type, cp.reward.value, { size: 26 })}</div>
        ` : `<div class="mb-step-dot"></div>`}
      </div>
    `);
  }

  return `
    <article class="mb-card mb-card--portrait mb-card--mission"
             data-card-id="${card.id}"
             style="--card-accent:#8C3945; --card-accent-bright:#C45867; --card-accent-dark:#471820;">
      <div class="mb-mission-art">
        <img src="${artSrc}" alt="${card.nameZh}" loading="lazy"/>
        <div class="mb-mission-art-overlay"></div>
      </div>
      <div class="mb-card-bevel"></div>
      <header class="mb-mission-header">
        <div class="mb-mission-title-row">
          <span class="mb-mission-title-zh">${card.nameZh}</span>
          <span class="mb-mission-title-en">${card.nameEn}</span>
        </div>
        <div class="mb-mission-top-reward">
          <span class="mb-perm-pill">${card.topReward.kindZh} <small>${card.topReward.kindEn}</small></span>
          <span class="mb-top-reward-text">${card.topReward.textZh}</span>
        </div>
        <div class="mb-mission-first-top">
          <span class="mb-first-badge">首</span>
          <span class="mb-first-top-text">${card.firstTopBonus.textZh}</span>
          <div class="mb-mission-finish-slots"><span>1</span><span>2</span><span>3</span><span>4</span></div>
        </div>
      </header>
      <div class="mb-mission-body">
        <div class="mb-mission-track">${rows.join('')}</div>
        <div class="mb-mission-staging">
          <div class="mb-staging-badge"><span>進度 ${progress}/12</span><small>MISSION TRACK</small></div>
        </div>
      </div>
      <footer class="mb-card-footer">
        <span class="mb-footer-credit">任務卡 · 推進 12 點完成</span>
        <span class="mb-footer-id">${card.cardNo || card.id}</span>
      </footer>
    </article>
  `;
}

export function renderEdictCard(card) {
  const artSrc = resolveArt(card);
  const slotsHtml = (card.marketClearSlots || [false, true, false, false, true, false])
    .map((cleared) => `<div class="mb-edict-slot ${cleared ? 'is-cleared' : ''}">${cleared ? '<span>✕</span>' : ''}</div>`)
    .join('');

  return `
    <article class="mb-card mb-card--portrait mb-card--edict"
             data-card-id="${card.id}"
             style="--card-accent:#8C3945; --card-accent-bright:#C44D5E; --card-accent-dark:#3F131A;">
      <div class="mb-mission-art">
        <img src="${artSrc}" alt="${card.nameZh}" loading="lazy"/>
        <div class="mb-edict-art-overlay"></div>
      </div>
      <div class="mb-card-bevel"></div>
      <header class="mb-edict-header">
        <span class="mb-edict-kicker">LORD RULER CHALLENGE</span>
        <div class="mb-edict-title-row">
          <span class="mb-edict-title-zh">${card.nameZh}</span>
          <span class="mb-edict-title-en">${card.nameEn}</span>
        </div>
      </header>
      <div class="mb-edict-steps">
        <div class="mb-edict-block">
          <span class="mb-edict-step-tag">A</span>
          <div class="mb-edict-dom-row">
            <span>統御值上升 ${card.dominanceUp > 1 ? `×${card.dominanceUp}` : ''}</span>
            ${renderGameIcon('dominanceUp', '', { size: 28 })}
          </div>
        </div>
        <div class="mb-edict-block">
          <span class="mb-edict-step-tag">B</span>
          <p>${card.extraEffectZh}</p>
        </div>
        <div class="mb-edict-block">
          <span class="mb-edict-step-tag">C</span>
          <p>每有 1 項未完成任務，統御主回復 <strong>${card.healPerMission || 10}</strong> 點生命值。</p>
        </div>
      </div>
      <div class="mb-edict-market-clear">
        <div class="mb-edict-clear-label">
          <span class="mb-edict-step-tag mb-edict-step-tag--inline">D</span>
          <span>清除標記位置之市場牌並立即補牌</span>
        </div>
        <div class="mb-edict-slot-row">${slotsHtml}</div>
      </div>
      <footer class="mb-card-footer">
        <span class="mb-footer-credit">統御主挑戰牌庫 · 敕令</span>
        <span class="mb-footer-id">${card.cardNo || card.id}</span>
      </footer>
    </article>
  `;
}

export function renderAdversaryCard(card, { currentDominance = 1 } = {}) {
  const artSrc = resolveArt(card);
  const broken = card.brokenShields || [];
  return `
    <article class="mb-card mb-card--landscape mb-card--adversary"
             data-card-id="${card.id}"
             style="--card-accent:#8C3945; --card-accent-bright:#CC4B5C; --card-accent-dark:#3F131A;">
      <div class="mb-adv-art">
        <img src="${artSrc}" alt="${card.nameZh}" loading="lazy"/>
        <div class="mb-adv-art-vignette"></div>
      </div>
      <div class="mb-card-bevel"></div>
      <div class="mb-adv-panel">
        <header class="mb-adv-header">
          <span class="mb-adv-kicker">統御主爪牙 · ADVERSARY</span>
          <div class="mb-adv-name-row">
            <span class="mb-adv-name-zh">${card.nameZh}</span>
            <span class="mb-adv-name-en">${card.nameEn}</span>
          </div>
          <div class="mb-adv-sub-row">${card.subtitleZh || ''} · ${card.subtitleEn || ''}</div>
        </header>
        <section class="mb-adv-effect-box">
          <span class="mb-adv-effect-label">持續／回合結束效果</span>
          <p>${card.effectZh}</p>
        </section>
        <section class="mb-adv-shields-area">
          <span class="mb-adv-shields-hint">由左至右依序擊破護盾（目前 X = ${currentDominance}）</span>
          <div class="mb-adv-shields-row">
            ${(card.shields || []).map((val, idx) => `
              <div class="mb-adv-shield-slot ${broken[idx] ? 'is-broken' : ''}">
                ${renderGameIcon('shield', val, { size: 58 })}
                ${broken[idx] ? '<span class="mb-shield-broken-x">✕</span>' : ''}
              </div>
            `).join('')}
          </div>
        </section>
      </div>
      <footer class="mb-card-footer">
        <span class="mb-footer-credit">統御主挑戰牌庫 · 爪牙</span>
        <span class="mb-footer-id">${card.cardNo || card.id}</span>
      </footer>
    </article>
  `;
}

export function renderCardBack() {
  return `<article class="mb-card mb-card--portrait mb-card--back" data-card-id="BACK">${renderCardBackSvg()}</article>`;
}

export function renderCard(card, opts = {}) {
  switch (card.type) {
    case 'character': return renderCharacterCard(card, opts);
    case 'action':    return renderActionCard(card, opts);
    case 'ally':      return renderAllyCard(card, opts);
    case 'training':  return renderTrainingCard(card, opts);
    case 'funding':   return renderFundingCard(card, opts);
    case 'mission':   return renderMissionCard(card, opts);
    case 'edict':     return renderEdictCard(card, opts);
    case 'adversary': return renderAdversaryCard(card, opts);
    case 'cardback':  return renderCardBack();
    default:          return '';
  }
}
