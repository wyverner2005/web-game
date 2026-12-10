// Right-Side GWENT-Style Inspector + Fullscreen Card Lightbox + Tech Upgrade I-IV Comparison

import { CIV_MAP } from '../data/civilizations.js';
import {
  FOCUS_TYPES, FOCUS_CARD_MAP, STANDARD_FOCUS_CARDS, UNIQUE_FOCUS_CARDS,
} from '../data/focus-cards.js';
import { WONDER_MAP, WONDER_TYPES, WONDER_ERAS } from '../data/wonders.js';
import {
  TERRAINS, RESOURCES, NATURAL_WONDER_MAP, DISTRICTS, DISTRICT_MAP,
  CITY_STATE_MAP, GOVERNMENT_MAP, DIPLOMACY_MAP,
} from '../data/cards-extra.js';
import {
  getEffectiveSlot, getEffectiveTerrainDifficulty, isCityMature,
  getLegalWonderOptions, getLegalDistrictTargets, getLegalReinforceTargets,
  getLegalCultureTargets, getLegalCityTargets, getLegalCaravanMoves,
  getLegalArmyMoves, getAttackableTargetsInHex, computeCombatPreview,
  canExploreFromHex, getArmiesAtHex, getCaravansAtHex,
} from '../engine/rules.js';
import { ASSET_PATHS } from '../services/assets.js';

const ROMAN = ['', 'I', 'II', 'III', 'IV'];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function renderFocusCardInspector(state, player, focusType, uiState) {
  const slotIdx = player.focusRow.findIndex(s => s.type === focusType);
  if (slotIdx === -1) return '<div class="insp-empty">請點選底部焦點卡或地圖格子檢視詳情。</div>';

  const slot = player.focusRow[slotIdx];
  const card = FOCUS_CARD_MAP[slot.cardId];
  const typeMeta = FOCUS_TYPES[focusType];
  const activeBonus = uiState.activeBonus && uiState.activeBonus.focusType === focusType ? uiState.activeBonus : null;
  const overrideIdx = activeBonus ? (activeBonus.overrideSlotIndex ?? null) : null;
  const eff = getEffectiveSlot(state, player.id, focusType, overrideIdx);
  const isMyTurn = state.activePlayerIndex === player.id && player.isHuman && state.phase !== 'game_over';

  const tradeSpend = Math.min(slot.tradeTokens, uiState.tradeSpend || 0);
  const useCS = !!uiState.useCS && slot.cityStateTokens.length > 0 && !slot.cityStateUsedThisTurn;
  const maxTerrainName = ['', '草原', '丘陵', '森林', '沙漠', '山脈'][eff.strength];

  let actionControls = '';
  if (isMyTurn) {
    if (focusType === 'culture') {
      const legal = getLegalCultureTargets(state, player.id, eff.strength, card);
      const maxTokens = (card.effect?.tokens || 2) + tradeSpend + (useCS ? 1 : 0);
      const picked = uiState.multiSelected || [];
      actionControls = `
        <div class="insp-action-box">
          <div class="insp-action-title">選擇放置位置（已選 <b>${picked.length}</b> / ${maxTokens}，合法格 ${legal.length}）</div>
          <p class="insp-hint">${legal.length > 0 ? '直接點擊地圖上綠色高亮格選取，完成後點擊確認。' : '目前無符合地形難度與鄰近條件的合法格（可先升級強度、或點擊空放重置）。'}</p>
          ${legal.length > 0 ? `<button class="btn-sky btn-full mobile-map-go-btn" data-action="enter-map-target">🗺️ 收合面板前往地圖選取 (${legal.length} 處合法)</button>` : ''}
          <div class="insp-btn-row">
            <button class="btn-gold" data-action="confirm-culture" ${picked.length === 0 ? 'disabled' : ''}>確認放置 (${picked.length})</button>
            <button class="btn-ghost" data-action="clear-multi">重選</button>
            ${activeBonus
              ? `<button class="btn-ghost" data-action="cancel-wonder-bonus">略過追加行動</button>`
              : `<button class="btn-ghost" data-action="resolve-empty" title="依官方規則可空放重置焦點卡">空放重置</button>`}
          </div>
        </div>`;
    } else if (focusType === 'science') {
      const steps = eff.strength + (card.effect?.bonusSteps || 0) + tradeSpend + (useCS ? 1 : 0);
      actionControls = `
        <div class="insp-action-box">
          <div class="insp-action-title">科技轉盤推進預覽：<b>${player.techDial} → +${steps} 格</b></div>
          <p class="insp-hint">經過 3、6（Lv II）、10、14（Lv III）、19、24（Lv IV）將立即獲得焦點卡升級！</p>
          <button class="btn-gold btn-full" data-action="confirm-science">確認推進科技 (+${steps})${activeBonus ? '（不重置）' : ''}</button>
        </div>`;
    } else if (focusType === 'industry') {
      const cityLegal = getLegalCityTargets(state, player.id, eff.strength, card);
      const wonders = getLegalWonderOptions(state, player.id, eff.strength, card, tradeSpend, useCS);
      actionControls = `
        <div class="insp-action-box">
          <div class="insp-tabs">
            <button class="insp-tab ${uiState.subMode !== 'wonder' ? 'active' : ''}" data-action="set-submode" data-sub="city">🏙️ 建造城市 (${cityLegal.length})</button>
            <button class="insp-tab ${uiState.subMode === 'wonder' ? 'active' : ''}" data-action="set-submode" data-sub="wonder">🏛️ 建造奇觀</button>
          </div>
          ${uiState.subMode === 'wonder' ? `
            <div class="wonder-pick-list">
              ${wonders.map(o => o.wonder ? `
                <div class="wonder-pick-item ${o.canBuild ? 'can-build' : 'locked'}">
                  <div class="wpi-head">
                    <span>${WONDER_TYPES[o.type].icon} <b>${esc(o.wonder.name)}</b></span>
                    <span class="wpi-cost">費用 ${o.cost}${o.discount ? ` (原${o.baseCost})` : ''}</span>
                  </div>
                  <div class="wpi-meta">產能最高 ${o.maxProd}（基礎 ${o.baseProd}）· 需求：${o.wonder.resources.map(r => RESOURCES[r].icon + RESOURCES[r].name).join(' / ')}</div>
                  <div class="wpi-desc">${esc(o.wonder.desc)}</div>
                  ${o.canBuild
                    ? `<button class="btn-gold btn-sm" data-action="build-wonder" data-wonder-type="${o.type}">建造【${esc(o.wonder.name)}】</button>`
                    : `<div class="wpi-reason">⚠ ${esc(o.reason)}</div>`}
                </div>
              ` : '').join('')}
            </div>
          ` : `
            <p class="insp-hint">${cityLegal.length > 0 ? `點擊地圖上綠色高亮合法格建造城市（剩餘城市模型：${player.citiesSupply}）。` : `目前無合法建城格（剩餘城市模型：${player.citiesSupply}，須與他城距離 ≥ 2 且符合地形難度）。`}</p>
            ${cityLegal.length > 0 ? `<button class="btn-sky btn-full mobile-map-go-btn" data-action="enter-map-target">🗺️ 收合面板前往地圖選城址 (${cityLegal.length} 處)</button>` : ''}
            ${uiState.previewHex && cityLegal.includes(uiState.previewHex)
              ? `<button class="btn-gold btn-full" data-action="confirm-city" data-hex="${uiState.previewHex}">確認於 (${uiState.previewHex}) 建城</button>`
              : `<div class="insp-hint muted">請先點選地圖高亮格預覽建城位置。</div>`}
          `}
        </div>`;
    } else if (focusType === 'growth') {
      const { legalKeys, availableDistricts } = getLegalDistrictTargets(state, player.id, eff.strength, card);
      const reinfKeys = getLegalReinforceTargets(state, player.id);
      const maxReinf = eff.strength + (card.effect?.reinforceBonus || 0) + tradeSpend + (useCS ? 1 : 0);
      const chosenDist = uiState.districtType || availableDistricts[0]?.id || '';
      actionControls = `
        <div class="insp-action-box">
          <div class="insp-tabs">
            <button class="insp-tab ${uiState.subMode !== 'reinforce' ? 'active' : ''}" data-action="set-submode" data-sub="district">⚙️ 建造行政區 (${availableDistricts.length})</button>
            <button class="insp-tab ${uiState.subMode === 'reinforce' ? 'active' : ''}" data-action="set-submode" data-sub="reinforce">🛡️ 強化標記 (${reinfKeys.length})</button>
          </div>
          ${uiState.subMode === 'reinforce' ? `
            <p class="insp-hint">${reinfKeys.length > 0 ? `點擊地圖上己方標記強化（已選 ${(uiState.multiSelected || []).length} / ${maxReinf}）。` : '目前沒有可強化的己方未強化控制標記或行政區。'}</p>
            ${reinfKeys.length > 0 ? `<button class="btn-sky btn-full mobile-map-go-btn" data-action="enter-map-target">🗺️ 收合面板前往地圖選取 (${reinfKeys.length} 處)</button>` : ''}
            <button class="btn-gold btn-full" data-action="confirm-reinforce" ${(uiState.multiSelected || []).length === 0 ? 'disabled' : ''}>確認強化 (${(uiState.multiSelected || []).length})</button>
          ` : `
            ${availableDistricts.length === 0 ? '<p class="insp-hint">你已建成全部 5 座行政區！請改選強化標記。</p>' : `
              <div class="district-picker">
                ${availableDistricts.map(d => `
                  <button class="dist-chip ${chosenDist === d.id ? 'active' : ''}" data-action="pick-district" data-dist="${d.id}">
                    ${d.icon} ${d.name}
                  </button>
                `).join('')}
              </div>
              <div class="dist-desc-mini">${esc(DISTRICT_MAP[chosenDist]?.desc || '')}</div>
              ${uiState.previewHex && legalKeys.includes(uiState.previewHex)
                ? `<button class="btn-gold btn-full" data-action="confirm-district" data-hex="${uiState.previewHex}" data-dist="${chosenDist}">確認於 (${uiState.previewHex}) 建造${DISTRICT_MAP[chosenDist]?.name}</button>`
                : `<p class="insp-hint">${legalKeys.length > 0 ? `請點擊地圖上綠色高亮格（共 ${legalKeys.length} 處合法）建造行政區。` : '目前沒有符合地形難度且鄰近己方城市的空地可建行政區。'}</p>${legalKeys.length > 0 ? `<button class="btn-sky btn-full mobile-map-go-btn" data-action="enter-map-target">🗺️ 收合面板前往地圖選址 (${legalKeys.length} 處)</button>` : ''}`}
            `}
          `}
        </div>`;
    } else if (focusType === 'economy') {
      const cIdx = uiState.activeUnitIndex || 0;
      const moves = getLegalCaravanMoves(state, player.id, cIdx, eff.strength, card, tradeSpend + (useCS ? 1 : 0));
      const allMoved = player.caravans.every(c => c.movedThisTurn);
      actionControls = `
        <div class="insp-action-box">
          <div class="unit-selector">
            ${player.caravans.map((c, i) => `
              <button class="unit-chip ${cIdx === i ? 'active' : ''} ${c.movedThisTurn ? 'done' : ''}" data-action="pick-unit" data-idx="${i}">
                🐪 商隊 #${i + 1} ${c.movedThisTurn ? '✓' : (c.hexKey ? `(${c.hexKey})` : '待命')}
              </button>
            `).join('')}
          </div>
          <p class="insp-hint">移動上限 <b>${moves.maxRange || 3}</b> 格（可抵達貿易目標 ${moves.tradeTargets.length}、可探索 ${moves.explorableKeys.length}）。點擊地圖高亮格移動或貿易。</p>
          ${moves.reachable.length > 0 ? `<button class="btn-sky btn-full mobile-map-go-btn" data-action="enter-map-target">🗺️ 收合面板操作商隊地圖移動 (${moves.reachable.length} 格可達)</button>` : '<p class="insp-hint">此商隊本回合無可移動位置。</p>'}
          ${uiState.previewHex && moves.reachable.includes(uiState.previewHex) ? `
            <div class="insp-btn-row">
              <button class="btn-gold" data-action="confirm-caravan" data-hex="${uiState.previewHex}">確認移動／貿易至 (${uiState.previewHex})</button>
              ${moves.explorableKeys.includes(uiState.previewHex) ? `<button class="btn-sky" data-action="confirm-caravan-explore" data-hex="${uiState.previewHex}">🧭 移動並探索新板塊</button>` : ''}
            </div>
          ` : ''}
          ${uiState.unitActionTaken || allMoved ? `<button class="btn-gold btn-full" data-action="finish-economy">${activeBonus ? '完成免費經濟行動（不重置經濟卡）' : '完成經濟行動並重置焦點卡'}</button>` : ''}
        </div>`;
    } else if (focusType === 'military') {
      if (state.ruleset === 'terra-incognita') {
        const aIdx = uiState.activeUnitIndex || 0;
        const moves = getLegalArmyMoves(state, player.id, aIdx, eff.strength, card);
        const allMoved = player.armies.every(a => a.movedThisTurn);
        let combatBox = '';
        if (uiState.previewHex && moves.attackKeys.includes(uiState.previewHex)) {
          const prev = computeCombatPreview(state, player.id, uiState.previewHex, null, eff.strength, card);
          if (prev) {
            combatBox = `
              <div class="combat-preview-card">
                <div class="cp-title">⚔️ 戰鬥預覽：${esc(prev.targetObj.label)}</div>
                <div class="cp-odds">預估勝率：<b>${prev.winProb}%</b>（攻基 ${prev.atkBase}+1d6 vs 守基 ${prev.defBase}+1d6，平手守方勝）</div>
                <div class="cp-notes">我方：${prev.atkNotes.join('、')}</div>
                <div class="cp-notes">敵方：${prev.defNotes.join('、')}</div>
                <button class="btn-danger btn-full" data-action="confirm-army-attack" data-hex="${uiState.previewHex}">⚔️ 確認發動進攻（花費 ${tradeSpend} 貿易）</button>
              </div>`;
          }
        } else if (uiState.previewHex && moves.reachable.includes(uiState.previewHex)) {
          combatBox = `
            <div class="insp-btn-row">
              <button class="btn-gold" data-action="confirm-army-move" data-hex="${uiState.previewHex}">確認行軍至 (${uiState.previewHex})</button>
              ${moves.explorableKeys.includes(uiState.previewHex) ? `<button class="btn-sky" data-action="confirm-army-explore" data-hex="${uiState.previewHex}">🧭 探索新板塊</button>` : ''}
            </div>`;
        }
        actionControls = `
          <div class="insp-action-box">
            <div class="unit-selector">
              ${player.armies.map((a, i) => `
                <button class="unit-chip ${aIdx === i ? 'active' : ''} ${a.movedThisTurn ? 'done' : ''}" data-action="pick-unit" data-idx="${i}">
                  🚩 軍隊 #${i + 1} ${a.movedThisTurn ? '✓' : (a.hexKey ? `(${a.hexKey})` : '待命')}
                </button>
              `).join('')}
            </div>
            <p class="insp-hint">移動上限 <b>${moves.maxRange || 3}</b> 格（紅框＝交戰目標 ${moves.attackKeys.length}，藍框＝可探索 ${moves.explorableKeys.length}）。</p>
            ${moves.reachable.length > 0 ? `<button class="btn-sky btn-full mobile-map-go-btn" data-action="enter-map-target">🗺️ 收合面板指揮軍隊行軍／進攻 (${moves.reachable.length} 格)</button>` : '<p class="insp-hint">此軍隊本回合無可移動或攻擊目標。</p>'}
            ${combatBox}
            ${uiState.unitActionTaken || allMoved ? `<button class="btn-gold btn-full" data-action="finish-military">${activeBonus ? '完成威尼斯軍械庫追加行動（不重置）' : '完成軍事行動並重置焦點卡'}</button>` : ''}
          </div>`;
      } else {
        // Base Game Military
        actionControls = `
          <div class="insp-action-box">
            <p class="insp-hint">本體規則：點選地圖紅色目標發動遠距進攻，或切換強化控制標記。</p>
            ${uiState.previewHex ? `<button class="btn-danger btn-full" data-action="confirm-army-attack" data-hex="${uiState.previewHex}">⚔️ 攻擊 (${uiState.previewHex})</button>` : ''}
          </div>`;
      }
    }
  }

  const bonusWonder = activeBonus ? WONDER_MAP[activeBonus.wonderId] : null;
  const bonusBanner = bonusWonder ? `
    <div class="active-bonus-banner">
      <div class="abb-head">
        <span>✦ 奇觀追加行動：<b>${esc(bonusWonder.name)}</b></span>
        <button class="btn-ghost btn-sm" data-action="cancel-wonder-bonus">略過並結束</button>
      </div>
      <div class="abb-sub">${activeBonus.wonderId === 'venetian_arsenal'
        ? `視為第 1 槽位額外結算一次（強度 ${eff.strength}，不再次重置焦點列）`
        : `免費結算經濟焦點卡（目前強度 ${eff.strength}，不重置經濟卡位置）`}</div>
    </div>` : '';

  return `
    <div class="insp-card-panel ${activeBonus ? 'bonus-mode' : ''}" style="--focus-col:${typeMeta.color}">
      ${bonusBanner}
      <div class="insp-art-banner" style="background-image:url('${ASSET_PATHS.focus(focusType)}')">
        <div class="insp-art-scrim">
          <div class="insp-card-header">
            <span class="insp-card-badge">${typeMeta.icon} ${typeMeta.name} · Lv ${ROMAN[card.level]}</span>
            <button class="btn-icon-sm" data-action="open-lightbox" data-card-id="${card.id}" title="GWENT 大圖檢視與科技升級比較">🔍 大圖／比較</button>
          </div>
          <h2 class="insp-card-title">${esc(card.name)} ${card.unique ? '<span class="tag-unique">專屬</span>' : ''}</h2>
          <div class="insp-card-en">${esc(card.enName)}</div>
        </div>
      </div>

      <div class="insp-strength-bar">
        <div class="isb-num">${eff.strength}</div>
        <div class="isb-meta">
          <div>${activeBonus ? '奇觀追加有效強度' : '目前有效強度'}（最高可達 <b>${maxTerrainName}</b>）</div>
          ${eff.bonuses.length ? `<div class="isb-bonus">✦ ${eff.bonuses.join(' · ')}</div>` : `<div class="isb-sub">${activeBonus?.wonderId === 'venetian_arsenal' ? '威尼斯軍械庫：視為第 1 槽位' : `焦點列位置 #${slotIdx + 1}`}</div>`}
        </div>
      </div>

      <p class="insp-card-desc">${esc(card.desc)}</p>

      <div class="insp-trade-box">
        <div class="itb-label">貿易標記強化（${typeMeta.tradeEffect}）</div>
        <div class="itb-controls">
          <span>卡上持有：<b>${slot.tradeTokens} / 3</b></span>
          ${isMyTurn && slot.tradeTokens > 0 ? `
            <div class="stepper">
              <button data-action="trade-spend" data-delta="-1">−</button>
              <span>花費 <b>${tradeSpend}</b></span>
              <button data-action="trade-spend" data-delta="1">+</button>
            </div>
          ` : ''}
        </div>
        ${slot.cityStateTokens.length > 0 ? `
          <label class="cs-token-toggle">
            <input type="checkbox" data-action="toggle-cs-token" ${useCS ? 'checked' : ''} ${slot.cityStateUsedThisTurn ? 'disabled' : ''}>
            使用已征服城邦標記（免費 +1，每回合限一次）
          </label>
        ` : ''}
      </div>

      ${actionControls}
    </div>
  `;
}

export function renderHexInspector(state, hexKey) {
  const hex = state.map.hexes[hexKey];
  if (!hex) return '';
  const t = TERRAINS[hex.terrain] || TERRAINS.grassland;
  const activeId = state.activePlayerIndex;
  const effDiff = getEffectiveTerrainDifficulty(state, activeId, hexKey);
  const owner = hex.cityOwner !== null ? state.players[hex.cityOwner] : (hex.controlOwner !== null ? state.players[hex.controlOwner] : null);
  const armies = getArmiesAtHex(state, hexKey);
  const caravans = getCaravansAtHex(state, hexKey);

  return `
    <div class="insp-hex-panel">
      <div class="insp-hex-head">
        <span class="ih-icon">${t.icon}</span>
        <div>
          <h3>${hex.isFort ? '古堡壘（森林）' : t.name} <small>(${hex.q}, ${hex.r})</small></h3>
          <div class="ih-sub">板塊：${esc(hex.tileName)} · ${t.isWater ? '水域格' : `地形難度 <b>${effDiff}</b>`}</div>
        </div>
      </div>
      <div class="ih-tags">
        ${owner ? `<span class="ih-tag" style="border-color:${owner.colorHex};color:${owner.colorLight}">領主：${esc(owner.name)}</span>` : '<span class="ih-tag">中立無主地</span>'}
        ${hex.cityOwner !== null ? `<span class="ih-tag">${hex.capitalOwner === hex.cityOwner ? '首都' : '城市'}${isCityMature(state, hexKey) ? ' · ★ 成熟' : ' · 發展中'}</span>` : ''}
        ${hex.district ? `<span class="ih-tag">行政區：${DISTRICT_MAP[hex.district.type].name}</span>` : ''}
        ${hex.reinforced ? '<span class="ih-tag">已強化 (+1 防禦)</span>' : ''}
        ${hex.wonderId ? `<span class="ih-tag gold">世界奇觀：${WONDER_MAP[hex.wonderId].name}</span>` : ''}
        ${hex.resource ? `<span class="ih-tag">${RESOURCES[hex.resource].name}資源</span>` : ''}
        ${hex.naturalWonderId ? `<span class="ih-tag gold">自然奇觀：${NATURAL_WONDER_MAP[hex.naturalWonderId].name}</span>` : ''}
        ${hex.cityStateId ? `<span class="ih-tag gold">城邦：${CITY_STATE_MAP[hex.cityStateId].name}（防禦 8）</span>` : ''}
        ${hex.barbarianLetter ? `<span class="ih-tag danger">蠻族營地 (${hex.barbarianLetter})</span>` : ''}
        ${canExploreFromHex(state, hexKey) ? '<span class="ih-tag sky">首都板塊邊疆（可探索）</span>' : ''}
      </div>
      ${armies.length ? `<div class="ih-units">駐軍 (${armies.length})：${armies.map(a => esc(state.players[a.playerId].name)).join('、')}</div>` : ''}
      ${caravans.length ? `<div class="ih-units">商隊 (${caravans.length})：${caravans.map(c => esc(state.players[c.playerId].name)).join('、')}</div>` : ''}
    </div>
  `;
}

// GWENT-Style Fullscreen Card Lightbox + Tech Upgrade I→II→III→IV Comparison!
export function renderCardLightboxModal(cardId, player, navList = []) {
  const card = FOCUS_CARD_MAP[cardId] || WONDER_MAP[cardId];
  if (!card) return '';
  const isFocus = !!FOCUS_CARD_MAP[cardId];
  const idx = navList.indexOf(cardId);
  const prevId = idx > 0 ? navList[idx - 1] : null;
  const nextId = idx >= 0 && idx < navList.length - 1 ? navList[idx + 1] : null;

  if (isFocus) {
    const tMeta = FOCUS_TYPES[card.type];
    const ladder = [1, 2, 3, 4].map(lvl => {
      const unique = player ? UNIQUE_FOCUS_CARDS.find(u => u.civId === player.civId && u.type === card.type && u.level === lvl) : null;
      const std = STANDARD_FOCUS_CARDS.find(s => s.type === card.type && s.level === lvl);
      return { lvl, std, unique };
    });

    return `
      <div class="modal-backdrop lightbox-backdrop" data-backdrop="close">
        <div class="lightbox-dialog" data-lightbox-swipe="1" data-prev-id="${prevId || ''}" data-next-id="${nextId || ''}">
          <button class="modal-close" data-action="close-modal" title="返回 (ESC)">✕</button>
          <div class="lightbox-nav">
            <button class="btn-ghost" data-action="lightbox-nav" data-card-id="${prevId || ''}" ${!prevId ? 'disabled' : ''}>‹ 上一張</button>
            <span class="lb-counter">${idx >= 0 ? `${idx + 1} / ${navList.length}` : '焦點卡檢視'} · 左右滑動或 ←/→ 切卡 · ESC 返回</span>
            <button class="btn-ghost" data-action="lightbox-nav" data-card-id="${nextId || ''}" ${!nextId ? 'disabled' : ''}>下一張 ›</button>
          </div>
          ${navList.length > 1 && navList.length <= 12 ? `
            <div class="lb-dots" aria-hidden="true">
              ${navList.map(nid => `<button class="lb-dot ${nid === card.id ? 'active' : ''}" data-action="lightbox-nav" data-card-id="${nid}"></button>`).join('')}
            </div>` : ''}
          <div class="lightbox-body">
            <div class="gwent-card-frame" style="--card-col:${tMeta.color}">
              <div class="gcf-top"><span>${tMeta.icon} ${tMeta.name}</span><span class="gcf-lvl">Lv ${ROMAN[card.level]}</span></div>
              <div class="gcf-art illustrated" style="background-image:url('${ASSET_PATHS.focus(card.type)}')">
                <div class="gcf-art-scrim">
                  <div class="gcf-title">${esc(card.name)} ${card.unique ? '<span class="tag-unique">專屬</span>' : ''}</div>
                  <div class="gcf-en">${esc(card.enName)}</div>
                </div>
              </div>
              <div class="gcf-desc">${esc(card.desc)}</div>
              <div class="gcf-footer">貿易強化：${tMeta.tradeEffect}</div>
            </div>
            <div class="lightbox-upgrade-col">
              <h3>科技升級路線比較（${tMeta.name} I → IV）</h3>
              <div class="upgrade-ladder">
                ${ladder.map(row => `
                  <div class="ladder-row ${row.std?.id === card.id || row.unique?.id === card.id ? 'current' : ''}">
                    <div class="lr-lvl">Lv ${ROMAN[row.lvl]}</div>
                    <div class="lr-content">
                      ${row.std ? `<div><b>${esc(row.std.name)}</b> <small>(${esc(row.std.enName)})</small><p>${esc(row.std.desc)}</p></div>` : ''}
                      ${row.unique ? `<div class="lr-unique">★ 領袖專屬：<b>${esc(row.unique.name)}</b> — ${esc(row.unique.desc)}</div>` : ''}
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        </div>
      </div>`;
  }

  // World Wonder Lightbox
  const wType = WONDER_TYPES[card.type];
  const wEra = WONDER_ERAS[card.era];
  return `
    <div class="modal-backdrop lightbox-backdrop" data-backdrop="close">
      <div class="lightbox-dialog wonder-lb" data-lightbox-swipe="1" data-prev-id="${prevId || ''}" data-next-id="${nextId || ''}">
        <button class="modal-close" data-action="close-modal" title="返回 (ESC)">✕</button>
        <div class="lightbox-nav">
          <button class="btn-ghost" data-action="lightbox-nav" data-card-id="${prevId || ''}" ${!prevId ? 'disabled' : ''}>‹ 上一張</button>
          <span class="lb-counter">${idx >= 0 ? `${idx + 1} / ${navList.length}` : '世界奇觀'} · 左右滑動或 ←/→ 切卡 · ESC 返回</span>
          <button class="btn-ghost" data-action="lightbox-nav" data-card-id="${nextId || ''}" ${!nextId ? 'disabled' : ''}>下一張 ›</button>
        </div>
        ${navList.length > 1 && navList.length <= 12 ? `
          <div class="lb-dots" aria-hidden="true">
            ${navList.map(nid => `<button class="lb-dot ${nid === card.id ? 'active' : ''}" data-action="lightbox-nav" data-card-id="${nid}"></button>`).join('')}
          </div>` : ''}
        <div class="gwent-card-frame wide" style="--card-col:${wType.color}">
          <div class="gcf-top"><span>${wType.icon} ${wType.name} · ${wEra.name}</span><span class="gcf-lvl">費用 ${card.cost}</span></div>
          <div class="gcf-art illustrated wonder-art" style="background-image:url('${ASSET_PATHS.wonder(card.type)}')">
            <div class="gcf-art-scrim">
              <div class="gcf-title">${esc(card.name)}</div>
              <div class="gcf-en">${esc(card.enName)}</div>
            </div>
          </div>
          <div class="gcf-desc">${esc(card.desc)}</div>
          <div class="gcf-footer">適用資源：${card.resources.map(r => RESOURCES[r].icon + ' ' + RESOURCES[r].name).join(' ／ ')}</div>
        </div>
      </div>
    </div>`;
}
