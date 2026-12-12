// Action Compass (行動羅盤) for Citadels Duel
// Guides players smoothly through every official phase & multi-step ability,
// links directly to the corresponding section in rules.html, and never blocks gameplay when minimized.

import { CHAR_BY_ID } from './data.js';
import {
  getAffordableBuildOptions,
  getCapturableDistricts,
  getMerchantEligibleTiles,
  countOwnedColor
} from './engine.js';

export function getCompassGuidance(state, viewerIdx) {
  const pName = state.players[state.activePlayer]?.name || '';
  const isViewerTurn = state.activePlayer === viewerIdx || state.mode === 'local';

  if (state.phase === 'gameover') {
    return {
      stepBadge: '終局計分',
      title: '4×4 城市已全部竣工！',
      desc: '系統已完成街區印刷費用、街區金幣與議會席位計分。可檢視完整計分表或展開新對局。',
      ruleAnchor: 'scoring',
      ruleLabel: '查看終局計分規則',
      progressPct: 100
    };
  }

  if (!isViewerTurn && state.mode !== 'local') {
    return {
      stepBadge: `第 ${state.round} 回合`,
      title: `等待 ${pName} 行動中…`,
      desc: '對手正在思考決策。你可隨時查看中央 4×4 城市、議會席位與卡牌圖鑑。',
      ruleAnchor: 'turn-flow',
      ruleLabel: '查看回合流程',
      progressPct: Math.round((state.city.length / 16) * 100)
    };
  }

  const pct = Math.round((state.city.length / 16) * 100);

  if (state.phase === 'setup_unique') {
    return {
      stepBadge: '開局設置 · 秘密立架',
      title: `${pName}：從 3 張特殊街區中選擇 2 張保留`,
      desc: '選中的 2 座特殊街區會放在你的秘密立架上（對手不可見），第 3 張將放回紫袋。',
      ruleAnchor: 'setup',
      ruleLabel: '查看開局設置規則',
      progressPct: pct
    };
  }

  if (state.phase === 'draft_keep2') {
    return {
      stepBadge: `第 ${state.round} 回合 · 輪抽 1/2`,
      title: `${pName}：選 2 張角色保留，其餘 2 張傳給對手`,
      desc: '9 張角色中已面朝下移除 1 張。請謹慎挑選 2 張留用——你傳出去的 2 張裡，對手至少會留 1 張！',
      ruleAnchor: 'draft-phase',
      ruleLabel: '查看輪抽階段規則',
      progressPct: pct
    };
  }

  if (state.phase === 'draft_discard1') {
    return {
      stepBadge: `第 ${state.round} 回合 · 輪抽 2/2`,
      title: `${pName}：面朝下棄置 1 張，保留 3 張進入結算`,
      desc: '你已收到對手傳來的 2 張角色卡。點選 1 張面朝下棄置，其餘 3 張將依編號 1→9 依序啟動。',
      ruleAnchor: 'draft-phase',
      ruleLabel: '查看輪抽階段規則',
      progressPct: pct
    };
  }

  // Unique district multi-step triggers
  if (state.subPhase === 'unique_armory') {
    return {
      stepBadge: '特殊街區觸發 · 軍械庫',
      title: '是否將國王衛隊移至【軍械庫】？',
      desc: '國王衛隊可保護其所在格與上下左右正交相鄰的所有街區，免疫盜賊、外交官與軍閥。',
      ruleAnchor: 'unique-districts',
      ruleLabel: '查看特殊街區規則',
      progressPct: pct
    };
  }
  if (state.subPhase === 'unique_thieves_den') {
    return {
      stepBadge: '特殊街區觸發 · 盜賊巢穴',
      title: '點選場上 1 座未受保護且有金幣的街區',
      desc: '將該街區上所有金幣拿取至你的個人公庫（不可指定衛隊保護範圍內或象牙塔）。',
      ruleAnchor: 'unique-districts',
      ruleLabel: '查看特殊街區規則',
      progressPct: pct
    };
  }
  if (state.subPhase === 'unique_wishing_well') {
    return {
      stepBadge: '特殊街區觸發 · 許願井',
      title: '可退回 1 枚金幣至公庫，立即再建造 1 座街區',
      desc: '若要啟動許願井，請於右側選擇要建造的街區並點選中央高亮建地；否則可點選跳過。',
      ruleAnchor: 'unique-districts',
      ruleLabel: '查看特殊街區規則',
      progressPct: pct
    };
  }

  // Resolve Phase (Characters 1..9)
  if (state.phase === 'resolve') {
    const cid = state.resolve.currentCharId;
    const ch = CHAR_BY_ID[cid];
    const badge = `第 ${state.round} 回合 · 角色結算 (${cid}/9)`;

    switch (state.subPhase) {
      case 'assassin_target':
        return {
          stepBadge: badge,
          title: `1 號【刺客】：指定 1 位角色（2～9 號）進行暗殺`,
          desc: '若對手持有該角色，其本回合立即棄置跳過！結合你輪抽時傳給對手的牌做推演吧。',
          ruleAnchor: 'characters',
          ruleLabel: '查看刺客規則',
          progressPct: pct
        };
      case 'thief_target':
        return {
          stepBadge: badge,
          title: `2 號【盜賊】：指定 1 位角色（3～9 號）進行偷竊`,
          desc: '若對手持有該角色，可從對手個人公庫與／或未受保護的街區合計偷走最多 3 枚金幣。',
          ruleAnchor: 'characters',
          ruleLabel: '查看盜賊規則',
          progressPct: pct
        };
      case 'thief_steal':
        return {
          stepBadge: `${badge} · 偷竊中`,
          title: `盜賊命中！剩餘可偷取 ${state.resolve.stealRemaining} 枚金幣`,
          desc: '點選右側「從對手公庫偷 1 金」、點擊場上未受保護的有金街區，或使用「一鍵最佳偷取」。',
          ruleAnchor: 'characters',
          ruleLabel: '查看盜賊與保護規則',
          progressPct: pct
        };
      case 'king_guard':
        return {
          stepBadge: badge,
          title: `3 號【國王】：點選場上任一街區移動國王衛隊`,
          desc: '議會席位已自動結算！現在點擊中央城市任一街區移動國王衛隊（勾選「附放 1 金」可於移動後放 1 枚金幣在該格）。',
          ruleAnchor: 'council-guard',
          ruleLabel: '查看國王衛隊規則',
          progressPct: pct
        };
      case 'abbot_build': {
        const disc = countOwnedColor(state, state.activePlayer, 'religious', true);
        const opts = getAffordableBuildOptions(state, state.activePlayer, disc);
        return {
          stepBadge: badge,
          title: `4 號【住持】：建造 1 座街區（宗教減免 -${disc} 金）`,
          desc: opts.length > 0
            ? `右側選擇建築（共有 ${opts.length} 種可負擔選項），再點選中央高亮的合法建地即可建造。`
            : '目前金幣不足以建造任何街區，請點選「跳過建造」推進。',
          ruleAnchor: 'characters',
          ruleLabel: '查看住持與建造規則',
          progressPct: pct
        };
      }
      case 'merchant_place': {
        const elig = getMerchantEligibleTiles(state, state.activePlayer);
        return {
          stepBadge: badge,
          title: `5 號【商人】：點選最多 2 座己方商業街區各放 1 金`,
          desc: `已領取 3 枚金幣！場上共有 ${elig.length} 座己方商業街區（含魔法學院）可點選，選好後按「確認放置」。`,
          ruleAnchor: 'characters',
          ruleLabel: '查看商人規則',
          progressPct: pct
        };
      }
      case 'architect_build': {
        const left = 2 - state.resolve.architectBuiltCount;
        const discText = state.resolve.architectDiscountUsed ? '折扣已使用' : '尚有 1 次 -1 金折扣';
        return {
          stepBadge: `${badge} · 剩餘 ${left} 次`,
          title: `6 號【建築師】：可再建造 ${left} 座街區（${discText}）`,
          desc: '從右側建築列或秘密立架選取建築，再點擊中央高亮格子即可建造；也可隨時「結束建造」。',
          ruleAnchor: 'characters',
          ruleLabel: '查看建築師規則',
          progressPct: pct
        };
      }
      case 'diplomat_action': {
        const caps = getCapturableDistricts(state, state.activePlayer, 'diplomat');
        return {
          stepBadge: badge,
          title: `7 號【外交官】：奪取敵方未保護街區 或 獲得 2 席議會`,
          desc: caps.length > 0
            ? `目前有 ${caps.length} 座敵方未保護街區可花費等值議會席位奪取（點擊高亮紅框街區），或於右側直接領取 2 席議會。`
            : '目前無可奪取的敵方未保護街區（或席位不足），請點選右側「獲得 2 席議會」。',
          ruleAnchor: 'characters',
          ruleLabel: '查看外交官規則',
          progressPct: pct
        };
      }
      case 'warlord_action': {
        const caps = getCapturableDistricts(state, state.activePlayer, 'warlord');
        const mil = countOwnedColor(state, state.activePlayer, 'military', true);
        return {
          stepBadge: badge,
          title: `8 號【軍閥】：付費奪取敵方街區（軍事 -${mil} 金）或 移動國王衛隊`,
          desc: caps.length > 0
            ? `有 ${caps.length} 座敵方街區可奪取（點擊高亮目標）；或切換右側「移動國王衛隊」模式調度衛隊。`
            : '目前無可奪取目標，可切換「移動國王衛隊」調整防線或跳過。',
          ruleAnchor: 'characters',
          ruleLabel: '查看軍閥規則',
          progressPct: pct
        };
      }
      default:
        return {
          stepBadge: badge,
          title: `${cid} 號【${ch?.zh || ''}】結算中`,
          desc: ch?.summary || '',
          ruleAnchor: 'characters',
          ruleLabel: '查看角色規則',
          progressPct: pct
        };
    }
  }

  // Phase 3: Expansion Phase
  if (state.phase === 'expansion') {
    if (state.subPhase === 'expansion_majority_build') {
      const opts = getAffordableBuildOptions(state, state.activePlayer, 0);
      return {
        stepBadge: `第 ${state.round} 回合 · 擴張階段 (多數方)`,
        title: `${pName} 主導議會！已獲 3 金，現在可原價建造 1 座街區`,
        desc: opts.length > 0
          ? '選擇右側建築與中央高亮建地完成擴張，或點選「跳過建造」。'
          : '目前無法負擔任何街區，請點選「跳過建造」交給對手。',
        ruleAnchor: 'expansion-phase',
        ruleLabel: '查看擴張階段規則',
        progressPct: pct
      };
    }
    return {
      stepBadge: `第 ${state.round} 回合 · 擴張階段 (少數方)`,
      title: `${pName} 二選一：領取 2 枚金幣 或 原價建造 1 座街區`,
      desc: '點擊右側「領取 2 枚金幣」結束本回合，或挑選 1 座建築與高亮建地直接建造！',
      ruleAnchor: 'expansion-phase',
      ruleLabel: '查看擴張階段規則',
      progressPct: pct
    };
  }

  return {
    stepBadge: `第 ${state.round} 回合`,
    title: '準備行動',
    desc: '依序完成目前階段操作。',
    ruleAnchor: 'turn-flow',
    ruleLabel: '查看完整規則',
    progressPct: pct
  };
}
