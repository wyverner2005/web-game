// Action Compass (行動羅盤) for Citadels Classic 2000 + The Dark City
// Flow: 秘密選角 → 角色依序揭露 → 資源行動 → 角色能力與建造 → 結束回合 → 新一輪
// Distinguishes mandatory vs optional steps and preserves flexible official ability/build ordering.

import { CHAR_BY_ID } from './data.js';

export const COMPASS_STEPS = [
  { id: 'draft',    label: '秘密選角', anchor: 'rules.html#draft' },
  { id: 'reveal',   label: '角色揭露', anchor: 'rules.html#turns' },
  { id: 'resource', label: '資源行動', anchor: 'rules.html#resource' },
  { id: 'action',   label: '能力與建造', anchor: 'rules.html#abilities' },
  { id: 'end',      label: '結束回合', anchor: 'rules.html#endgame' }
];

export function computeCompass(view, viewerPid, legalActions) {
  if (!view) return null;

  if (view.phase === 'gameover') {
    return {
      stepId: 'end',
      title: '終局計分完成',
      subtitle: '本局已結束，可查看詳細分數與五色／特殊建築明細。',
      mandatory: false,
      autoCollapse: false,
      ruleAnchor: 'rules.html#scoring',
      hints: ['檢視最終排行榜與統計', '可重新開局或調整擴充角色組合']
    };
  }

  if (view.phase === 'draft') {
    const isMyTurn = view.draft?.currentSeat === viewerPid;
    const isDiscard = view.draft?.currentAction === 'discard';
    return {
      stepId: 'draft',
      title: isMyTurn
        ? (isDiscard ? '秘密移除 1 位角色（必要）' : '秘密選擇你的角色（必要）')
        : `等待 ${view.players[view.draft?.currentSeat]?.name || '對手'} 秘密選角…`,
      subtitle: isMyTurn
        ? (isDiscard
            ? '兩人局規則：請從剩餘角色中挑選 1 位面朝下移除。'
            : '請從可選角色中挑選 1 位作為本輪身分，其他人不會看到你的選擇。')
        : '選角資訊嚴格隔離，完成後將依 1→9 順位依序登場。',
      mandatory: isMyTurn,
      autoCollapse: !isMyTurn,
      ruleAnchor: 'rules.html#draft',
      hints: isMyTurn
        ? ['點擊角色卡可檢視完整能力與限制', '可隨時開啟圖鑑查閱角色互動']
        : ['對手正在暗選角色']
    };
  }

  // Pending sub-step
  if (view.pending) {
    const p = view.pending;
    const isMine = p.pid === viewerPid;
    const map = {
      draw_keep:         ['從抽牌中保留 1 張（必要）', '其餘卡片將自動放回建築牌庫底。', 'rules.html#resource'],
      lighthouse_pick:   ['燈塔能力：從牌庫挑選 1 張（必要）', '挑選 1 張建築卡加入手牌後重洗牌庫。', 'rules.html#dark-city-districts'],
      bell_tower_decide: ['鐘樓宣告：是否提前完城？（必要）', '宣告後完城門檻將減 1 座；若鐘樓被毀則恢復。', 'rules.html#dark-city-districts'],
      wizard_pick:       ['巫師能力：選擇對手 1 張手牌（必要）', '可收入手牌，或立即支付費用直接建造（不佔建造上限且可同名）。', 'rules.html#dark-city-chars'],
      graveyard_decide:  ['墓園觸發：是否付 1 金回收被毀建築？', '若放棄，該建築將放回牌庫底。', 'rules.html#classic-districts']
    };
    const [title, subtitle, ruleAnchor] = map[p.type] || ['等待回應', '', 'rules.html#turns'];
    return {
      stepId: p.type === 'draw_keep' ? 'resource' : 'action',
      title: isMine ? title : `等待 ${view.players[p.pid]?.name || '玩家'} 回應…`,
      subtitle: isMine ? subtitle : '其他玩家正在處理特殊觸發效果。',
      mandatory: isMine,
      autoCollapse: !isMine,
      ruleAnchor,
      hints: []
    };
  }

  const t = view.turn;
  if (!t) {
    return {
      stepId: 'reveal',
      title: '準備揭露下一位角色…',
      subtitle: '依角色順位依序呼叫登場。',
      mandatory: false,
      autoCollapse: true,
      ruleAnchor: 'rules.html#turns',
      hints: []
    };
  }

  const ch = CHAR_BY_ID[t.charId];
  const isMyTurn = t.actorPid === viewerPid;
  const actorName = view.players[t.actorPid]?.name || '';

  if (!isMyTurn) {
    return {
      stepId: t.tookResource ? 'action' : 'reveal',
      title: `${ch.rank}. ${ch.name}（${actorName}）行動中`,
      subtitle: t.witchTakeover ? '女巫已接管此角色回合。' : '等待對手完成回合。',
      mandatory: false,
      autoCollapse: true,
      ruleAnchor: 'rules.html#turns',
      hints: []
    };
  }

  if (t.needsSalute) {
    return {
      stepId: 'reveal',
      title: '舞廳禮儀：向持冠者致敬（必要）',
      subtitle: `${view.players[view.crownOwner].name} 同時持有皇冠與舞廳，請點擊「感謝閣下」行禮後開始回合。`,
      mandatory: true,
      autoCollapse: false,
      ruleAnchor: 'rules.html#dark-city-districts',
      hints: ['未行禮將依官方規則跳過本回合']
    };
  }

  if (!t.tookResource) {
    return {
      stepId: 'resource',
      title: `${ch.rank}. ${ch.name} — 步驟 1：執行資源行動（必要）`,
      subtitle: t.hospitalOnly
        ? '你因擁有「醫院」於被刺殺時仍可執行一次資源行動，完成後回合立即結束。'
        : (t.isBewitchedVictimPhase
            ? '你遭到女巫施咒！完成資源行動後，女巫將接管你本回合剩餘行動。'
            : '二選一：領取 2 枚金幣，或抽取 2 張建築卡（保留 1 張；天文台／圖書館會自動強化）。'),
      mandatory: true,
      autoCollapse: false,
      ruleAnchor: 'rules.html#resource',
      hints: ['必要行動：完成後才會解鎖角色能力與建造']
    };
  }

  if (t.charId === 'witch' && !t.witchBewitched) {
    return {
      stepId: 'action',
      title: '女巫：選擇施咒角色（必要）',
      subtitle: '指定一名 2–9 號角色施咒後，女巫回合暫停；待目標現身並取資源後由你接管！',
      mandatory: true,
      autoCollapse: false,
      ruleAnchor: 'rules.html#dark-city-chars',
      hints: ['本階段不可建造，接管後才可建造']
    };
  }

  if (t.charId === 'emperor' && !t.emperorCrownGiven) {
    return {
      stepId: 'action',
      title: '皇帝：賜予皇冠並收取貢品（必要）',
      subtitle: '必須將皇冠交給另一名玩家（不可留給自己），並向其收取 1 金或 1 張手牌。',
      mandatory: true,
      autoCollapse: false,
      ruleAnchor: 'rules.html#dark-city-chars',
      hints: ['完成賜冠後才可結束回合']
    };
  }

  // Flexible action phase: build, colored income, active ability, purple districts, or end turn
  const hasBuild = legalActions.some(a => a.type === 'build');
  const hasIncome = legalActions.some(a => a.type === 'take_income');
  const hasAbility = legalActions.some(a =>
    ['assassinate','rob','magician_swap','magician_discard','wizard_peek','abbot_tax','navigator_choice','warlord_destroy','diplomat_swap','artist_beautify'].includes(a.type)
  );
  const hasPurple = legalActions.some(a =>
    ['use_laboratory','use_smithy','use_museum','use_armory'].includes(a.type)
  );

  const hints = [];
  if (hasIncome) hints.push('可領取同色建築稅收（可先建同色再領！）');
  if (hasAbility) hints.push(`可發動「${ch.name}」角色能力`);
  if (hasBuild) hints.push(`可建造建築（剩餘 ${t.buildsRemaining} 次）`);
  if (hasPurple) hints.push('可使用特殊紫色建築能力');
  if (hints.length === 0) hints.push('已無可執行的額外行動，可直接結束回合');

  return {
    stepId: hints.length === 1 && !hasBuild && !hasIncome && !hasAbility && !hasPurple ? 'end' : 'action',
    title: `${ch.rank}. ${ch.name} — 自由安排能力與建造`,
    subtitle: '官方規則允許自由決定「角色稅收／能力」與「建造建築」的先後順序。',
    mandatory: false,
    autoCollapse: !hasBuild && !hasIncome && !hasAbility && !hasPurple,
    ruleAnchor: 'rules.html#abilities',
    hints
  };
}
