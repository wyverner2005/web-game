(function (root) {
  'use strict';

  const SUPREMACY_SCORE = 100000;
  const RESOURCES = ['wood', 'clay', 'stone', 'glass', 'papyrus'];
  const CHAMBER_VPS = [1, 1, 2, 2, 3, 3];

  // =========================================================================
  // 1. STRICT PUBLIC-INFORMATION SANITIZER (ZERO-PEEKING GUARANTEE)
  // =========================================================================
  function sanitizePublicState(rawState, perspectiveIdx) {
    const players = rawState.players.map((p, idx) => {
      const isSelf = idx === perspectiveIdx;
      return {
        name: p.name,
        isAI: Boolean(p.isAI),
        coins: p.coins || 0,
        astarteCoins: p.astarteCoins || 0,
        cards: (p.cards || []).map(c => ({ ...c })),
        wonders: (p.wonders || []).map(w => ({ ...w })),
        tokens: (p.tokens || []).map(t => ({ ...t })),
        leaders: (p.leaders || []).map(l => ({ ...l })),
        leaderPool: isSelf ? (p.leaderPool || []).map(l => ({ ...l })) : [],
        leaderPoolCount: (p.leaderPool || []).length,
        usedLeaderEffects: (p.usedLeaderEffects || []).slice(),
        divinities: (p.divinities || []).map(d => ({ ...d })),
        mythTokens: (p.mythTokens || []).slice(),
        offerings: (p.offerings || []).slice(),
        offeringsCollected: p.offeringsCollected || 0,
        nisabaScience: p.nisabaScience || null,
        buriedLeaderVP: p.buriedLeaderVP || 0,
        conspiracyVP: p.conspiracyVP || 0,
        virtualVP: 0,
        conspiracies: (p.conspiracies || []).map(c => {
          if (isSelf || c.triggered) return { ...c };
          return { prepared: Boolean(c.prepared), triggered: false, hidden: true };
        })
      };
    });

    const pyramid = (rawState.pyramid || []).map(slot => ({
      uid: slot.uid,
      r: slot.r,
      x: slot.x,
      faceUp: Boolean(slot.faceUp),
      taken: Boolean(slot.taken),
      // CRITICAL: Never pass face-down card data to the AI engine!
      card: slot.faceUp && !slot.taken && slot.card ? { ...slot.card } : null,
      mythToken: slot.mythToken || null,
      offeringToken: slot.offeringToken || 0
    }));

    const divinityDeckCounts = {};
    if (rawState.divinityDecks) {
      for (const [k, v] of Object.entries(rawState.divinityDecks)) {
        divinityDeckCounts[k] = Array.isArray(v) ? v.length : (typeof v === 'number' ? v : 0);
      }
    }

    return {
      phase: rawState.phase,
      age: rawState.age || 1,
      turn: rawState.turn,
      exp: { ...(rawState.exp || {}) },
      military: rawState.military || 0,
      minervaPosition: rawState.minervaPosition ?? null,
      committedSlotUid: rawState.committedSlotUid || null,
      conspiracyTriggered: Boolean(rawState.conspiracyTriggered),
      loot: { ...(rawState.loot || {}) },
      players,
      pyramid,
      boardTokens: (rawState.boardTokens || []).map(t => ({ ...t })),
      unusedTokensCount: (rawState.unusedTokens || []).length,
      discardPile: (rawState.discardPile || []).map(c => ({ ...c })),
      removedAgeCardsCount: (rawState.removedAgeCards || []).length,
      pantheonSlots: (rawState.pantheonSlots || []).map(g => (g ? { ...g } : null)),
      divinityDeckCounts,
      senateChambers: (rawState.senateChambers || []).map(ch => ({
        idx: ch.idx,
        p0: ch.p0 || 0,
        p1: ch.p1 || 0,
        vp: ch.vp ?? CHAMBER_VPS[ch.idx] ?? 1,
        revealed: Boolean(ch.revealed),
        decrees: ch.revealed && ch.decrees ? ch.decrees.map(d => ({ ...d })) : []
      })),
      draft: rawState.draft ? { pool: (rawState.draft.pool || []).map(w => ({ ...w })) } : null,
      leaderDraft: rawState.leaderDraft ? {
        round: rawState.leaderDraft.round,
        pool: (rawState.leaderDraft.pool || []).map(l => ({ ...l }))
      } : null
    };
  }

  // =========================================================================
  // 2. PURE RULES ENGINE (MIRRORS index.html EXACTLY)
  // =========================================================================
  function getSpendableCoins(sim, pIdx) {
    const p = sim.players[pIdx];
    return (p.coins || 0) + (p.astarteCoins || 0);
  }

  function spendCoins(sim, pIdx, amount) {
    if (!amount || amount <= 0) return;
    const p = sim.players[pIdx];
    const fromTreasury = Math.min(p.coins, amount);
    p.coins -= fromTreasury;
    const rem = amount - fromTreasury;
    if (rem > 0 && p.astarteCoins > 0) {
      p.astarteCoins = Math.max(0, p.astarteCoins - rem);
    }
  }

  function hasToken(sim, pIdx, id) {
    const toks = sim.players[pIdx].tokens;
    for (let i = 0; i < toks.length; i++) if (toks[i].id === id) return true;
    return false;
  }

  function hasLeaderPassive(sim, pIdx, passive) {
    const lds = sim.players[pIdx].leaders;
    for (let i = 0; i < lds.length; i++) if (lds[i].passive === passive) return true;
    return false;
  }

  function leaderAbilityAvailable(sim, pIdx, id) {
    const p = sim.players[pIdx];
    return p.leaders.some(l => l.id === id) && !p.usedLeaderEffects.includes(id);
  }

  function getControlledDecrees(sim, pIdx) {
    if (!sim.exp.agora) return [];
    const res = [];
    for (let i = 0; i < sim.senateChambers.length; i++) {
      const ch = sim.senateChambers[i];
      if (!ch.revealed || !ch.decrees || !ch.decrees.length) continue;
      if (pIdx === 0 ? ch.p0 > ch.p1 : ch.p1 > ch.p0) {
        for (let j = 0; j < ch.decrees.length; j++) res.push(ch.decrees[j]);
      }
    }
    return res;
  }

  function controlsDecreeProp(sim, pIdx, prop, val = true) {
    const decs = getControlledDecrees(sim, pIdx);
    for (let i = 0; i < decs.length; i++) {
      const d = decs[i];
      if (val === true ? Boolean(d[prop]) : d[prop] === val) return true;
    }
    return false;
  }

  function getDecreeSum(sim, pIdx, prop) {
    const decs = getControlledDecrees(sim, pIdx);
    let s = 0;
    for (let i = 0; i < decs.length; i++) s += decs[i][prop] || 0;
    return s;
  }

  function getControlledChambersCount(sim, pIdx) {
    if (!sim.exp.agora) return 0;
    let c = 0;
    for (let i = 0; i < sim.senateChambers.length; i++) {
      const ch = sim.senateChambers[i];
      if (pIdx === 0 ? ch.p0 > ch.p1 : ch.p1 > ch.p0) c++;
    }
    return c;
  }

  function getInfluenceTotal(sim, pIdx) {
    if (!sim.exp.agora) return 0;
    let s = 0;
    const key = pIdx === 0 ? 'p0' : 'p1';
    for (let i = 0; i < sim.senateChambers.length; i++) s += sim.senateChambers[i][key];
    return s;
  }

  function countCardsByColor(sim, pIdx, colors) {
    const cards = sim.players[pIdx].cards;
    let n = 0;
    for (let i = 0; i < cards.length; i++) {
      if (colors.includes(cards[i].color)) n++;
    }
    return n;
  }

  function getBrownGreyProd(sim, pIdx) {
    const counts = { wood: 0, clay: 0, stone: 0, glass: 0, papyrus: 0 };
    const cards = sim.players[pIdx].cards;
    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      if ((c.color === 'brown' || c.color === 'grey') && c.prod) {
        if (c.prod.wood) counts.wood += c.prod.wood;
        if (c.prod.clay) counts.clay += c.prod.clay;
        if (c.prod.stone) counts.stone += c.prod.stone;
        if (c.prod.glass) counts.glass += c.prod.glass;
        if (c.prod.papyrus) counts.papyrus += c.prod.papyrus;
      }
    }
    return counts;
  }

  function getWildProducers(sim, pIdx) {
    const wilds = [];
    const p = sim.players[pIdx];
    for (let i = 0; i < p.cards.length; i++) if (p.cards[i].wild) wilds.push(p.cards[i].wild);
    for (let i = 0; i < p.wonders.length; i++) if (p.wonders[i].built && p.wonders[i].wild) wilds.push(p.wonders[i].wild);
    return wilds;
  }

  function getTradePrice(sim, pIdx, res, oppProdCache) {
    const cards = sim.players[pIdx].cards;
    for (let i = 0; i < cards.length; i++) {
      if (cards[i].discount && cards[i].discount.includes(res)) return 1;
    }
    const oppProd = oppProdCache || getBrownGreyProd(sim, 1 - pIdx);
    const base = 2 + (oppProd[res] || 0);
    const decreeDisc = controlsDecreeProp(sim, pIdx, 'tradeMinus1') ? 1 : 0;
    return Math.max(1, base - decreeDisc);
  }

  function getOwnedChains(sim, pIdx) {
    const set = new Set();
    const p = sim.players[pIdx];
    for (let i = 0; i < p.cards.length; i++) if (p.cards[i].chainOut) set.add(p.cards[i].chainOut);
    for (let i = 0; i < p.leaders.length; i++) {
      const ch = p.leaders[i].chains;
      if (ch) for (let j = 0; j < ch.length; j++) set.add(ch[j]);
    }
    if (controlsDecreeProp(sim, pIdx, 'oppChains')) {
      const oppCards = sim.players[1 - pIdx].cards;
      for (let i = 0; i < oppCards.length; i++) if (oppCards[i].chainOut) set.add(oppCards[i].chainOut);
    }
    return set;
  }

  function totalWondersBuilt(sim) {
    let n = 0;
    for (let p = 0; p < 2; p++) {
      const ws = sim.players[p].wonders;
      for (let i = 0; i < ws.length; i++) if (ws[i].built) n++;
    }
    return n;
  }

  function canBuildAnotherWonder(sim, pIdx) {
    if (totalWondersBuilt(sim) < 7) return true;
    return hasLeaderPassive(sim, pIdx, 'imhotep');
  }

  function computeBuildCost(sim, pIdx, item, isWonder = false) {
    if (!isWonder && item.chainIn && getOwnedChains(sim, pIdx).has(item.chainIn)) {
      return { total: 0, tradeCost: 0, normalTradeUnits: 0, coinCost: 0, freeByChain: true, canAfford: true };
    }
    if (!isWonder && item.grandTemple && (sim.players[pIdx].mythTokens.includes(item.myth) || hasLeaderPassive(sim, pIdx, 'allTempleChains'))) {
      return { total: 0, tradeCost: 0, normalTradeUnits: 0, coinCost: 0, freeByChain: true, canAfford: true };
    }

    const cost = item.cost || {};
    let baseCoinCost = cost.coins || 0;
    if (item.senatorType) {
      if (hasToken(sim, pIdx, 'corruption')) {
        baseCoinCost = 0;
      } else {
        const senCount = countCardsByColor(sim, pIdx, ['senator']);
        const discount = hasLeaderPassive(sim, pIdx, item.senatorType + 'Discount') ? 1 : 0;
        baseCoinCost = Math.max(0, senCount - discount);
      }
    }

    const prod = getBrownGreyProd(sim, pIdx);
    const missing = [];
    for (let i = 0; i < RESOURCES.length; i++) {
      const res = RESOURCES[i];
      const need = (cost[res] || 0) - (prod[res] || 0);
      for (let k = 0; k < need; k++) missing.push(res);
    }

    if (missing.length === 0) {
      let coinCost = baseCoinCost;
      if (!isWonder && item.color && baseCoinCost > 0 && controlsDecreeProp(sim, pIdx, 'ignoreCost', item.color)) {
        coinCost = 0;
      }
      return {
        total: coinCost,
        tradeCost: 0,
        normalTradeUnits: 0,
        coinCost,
        freeByChain: false,
        canAfford: getSpendableCoins(sim, pIdx) >= coinCost
      };
    }

    const wilds = getWildProducers(sim, pIdx);
    let baseRebate = 0;
    if (isWonder && hasToken(sim, pIdx, 'architecture')) baseRebate += 2;
    if (isWonder) baseRebate += getDecreeSum(sim, pIdx, 'wonderRebate');
    if (!isWonder && item.color === 'blue' && hasToken(sim, pIdx, 'masonry')) baseRebate += 2;

    const bilkis = !isWonder && hasLeaderPassive(sim, pIdx, 'bilkis');
    const oppProd = getBrownGreyProd(sim, 1 - pIdx);
    const prices = {};
    for (let i = 0; i < RESOURCES.length; i++) {
      prices[RESOURCES[i]] = getTradePrice(sim, pIdx, RESOURCES[i], oppProd);
    }

    function solveTrade(rebateCount) {
      let minTrade = Infinity;
      let normalTradeUnits = 0;
      function dfs(wIdx, rem) {
        if (wIdx === wilds.length) {
          const purchases = rem.map(r => prices[r]).sort((a, b) => b - a).slice(rebateCount);
          const savings = bilkis ? Math.max(0, (purchases[0] || 0) - 2) : 0;
          let sum = -savings;
          let units = 0;
          for (let i = 0; i < purchases.length; i++) {
            sum += purchases[i];
            if (purchases[i] > 1) units++;
          }
          if (sum < minTrade || (sum === minTrade && units < normalTradeUnits)) {
            minTrade = sum;
            normalTradeUnits = units;
          }
          return;
        }
        const options = wilds[wIdx];
        const tried = {};
        for (let i = 0; i < rem.length; i++) {
          const r = rem[i];
          if (options.includes(r) && !tried[r]) {
            tried[r] = true;
            dfs(wIdx + 1, rem.slice(0, i).concat(rem.slice(i + 1)));
          }
        }
        dfs(wIdx + 1, rem);
      }
      dfs(0, missing);
      return { minTrade, normalTradeUnits };
    }

    let coinCost = baseCoinCost;
    let best = solveTrade(baseRebate);

    const hasColorDecree = !isWonder && item.color && controlsDecreeProp(sim, pIdx, 'ignoreCost', item.color);
    if (hasColorDecree) {
      const optRes = solveTrade(baseRebate + 1);
      const totalNoDecree = baseCoinCost + best.minTrade;
      const totalRes = baseCoinCost + optRes.minTrade;
      const totalCoin = baseCoinCost > 0 ? best.minTrade : Infinity;
      if (totalCoin <= totalRes && totalCoin < totalNoDecree) {
        coinCost = 0;
      } else if (totalRes < totalNoDecree) {
        best = optRes;
      }
    }

    const total = coinCost + best.minTrade;
    return {
      total,
      tradeCost: best.minTrade,
      normalTradeUnits: best.normalTradeUnits,
      coinCost,
      freeByChain: false,
      canAfford: getSpendableCoins(sim, pIdx) >= total
    };
  }

  function getScienceCounts(sim, pIdx) {
    const map = {};
    const p = sim.players[pIdx];
    for (let i = 0; i < p.cards.length; i++) {
      const s = p.cards[i].science;
      if (s) map[s] = (map[s] || 0) + 1;
    }
    for (let i = 0; i < p.divinities.length; i++) {
      const s = p.divinities[i].science;
      if (s) map[s] = (map[s] || 0) + 1;
    }
    if (p.nisabaScience) map[p.nisabaScience] = (map[p.nisabaScience] || 0) + 1;
    if (hasToken(sim, pIdx, 'law')) map.scales = (map.scales || 0) + 1;
    return map;
  }

  function getPantheonSlotCost(sim, pIdx, slotIdx) {
    const offering = sim.players[pIdx].offerings.reduce((s, v) => s + v, 0);
    const base = pIdx === 0 ? 3 + slotIdx : 8 - slotIdx;
    const gate = sim.pantheonSlots[slotIdx]?.id === 'gate';
    const leaderDiscount = hasLeaderPassive(sim, pIdx, 'pantheonDiscount') ? (base < 6 ? 1 : 2) : 0;
    const sanctuaryDiscount = sim.players[pIdx].wonders.some(w => w.built && w.offeringBonus) ? 2 : 0;
    return Math.max(0, base * (gate ? 2 : 1) - leaderDiscount - sanctuaryDiscount - offering);
  }

  function discardCoinGain(sim, pIdx) {
    return 2 + countCardsByColor(sim, pIdx, ['yellow']) + (hasLeaderPassive(sim, pIdx, 'discardPlus1') ? 1 : 0);
  }

  function isSlotAvailable(sim, slot) {
    if (slot.taken) return false;
    const coveringRow = slot.r + 1;
    const pyr = sim.pyramid;
    for (let i = 0; i < pyr.length; i++) {
      const other = pyr[i];
      if (!other.taken && other.r === coveringRow && Math.abs(other.x - slot.x) === 1) return false;
    }
    return true;
  }

  function computeScoreBreakdown(sim, pIdx) {
    const p = sim.players[pIdx];
    const opp = sim.players[1 - pIdx];
    let blue = 0, green = 0, yellow = 0, purple = 0, wonder = 0, progress = 0, expVP = 0;
    let grandTempleCount = 0;

    for (let i = 0; i < p.cards.length; i++) {
      const c = p.cards[i];
      if (c.color === 'blue') blue += (c.vp || 0);
      else if (c.color === 'green') green += (c.vp || 0);
      else if (c.color === 'yellow') yellow += (c.vp || 0);
      if (c.grandTemple) grandTempleCount++;
      if (c.color === 'purple' && c.guild) {
        const g = c.guild;
        if (g.type === 'color') purple += Math.max(countCardsByColor(sim, pIdx, g.colors), countCardsByColor(sim, 1 - pIdx, g.colors)) * g.vpEnd;
        else if (g.type === 'wonder') purple += Math.max(p.wonders.filter(w => w.built).length, opp.wonders.filter(w => w.built).length) * g.vpEnd;
        else if (g.type === 'coins') purple += Math.max(Math.floor(p.coins / 3), Math.floor(opp.coins / 3)) * g.vpEnd;
      }
    }
    if (hasLeaderPassive(sim, pIdx, 'extraTemple')) grandTempleCount++;
    purple += [0, 5, 12, 21, 32][Math.min(4, grandTempleCount)];

    for (let i = 0; i < p.wonders.length; i++) if (p.wonders[i].built) wonder += (p.wonders[i].vp || 0);
    for (let i = 0; i < p.tokens.length; i++) {
      const tid = p.tokens[i].id;
      if (tid === 'agriculture') progress += 4;
      else if (tid === 'philosophy') progress += 7;
      else if (tid === 'mathematics') progress += p.tokens.length * 3;
    }

    expVP += p.buriedLeaderVP || 0;
    for (let i = 0; i < p.leaders.length; i++) {
      const l = p.leaders[i];
      if (l.vp) expVP += l.vp;
      if (!l.vpCond) continue;
      const cond = l.vpCond;
      if (cond === 'wonder2') expVP += p.wonders.filter(w => w.built).length * 2;
      else if (cond === 'token3') expVP += p.tokens.length * 3;
      else if (cond === 'guild2') expVP += p.cards.filter(card => card.guild).length * 2;
      else if (cond === 'divinity1') expVP += p.divinities.length;
      else if (cond === 'pantheonToken1') expVP += p.mythTokens.length + p.offeringsCollected;
      else if (cond === 'influence1') expVP += getInfluenceTotal(sim, pIdx);
      else if (cond === 'blue1') expVP += countCardsByColor(sim, pIdx, ['blue']);
      else if (cond === 'green1') expVP += countCardsByColor(sim, pIdx, ['green']);
      else if (cond === 'red1') expVP += countCardsByColor(sim, pIdx, ['red']);
      else if (cond === 'brown1') expVP += countCardsByColor(sim, pIdx, ['brown']);
      else if (cond === 'grey2') expVP += countCardsByColor(sim, pIdx, ['grey']) * 2;
      else if (cond === 'yellow1') expVP += countCardsByColor(sim, pIdx, ['yellow']);
      else if (cond === 'coins1') expVP += Math.floor(p.coins / 3);
      else if (cond === 'bgr3') expVP += Math.min(countCardsByColor(sim, pIdx, ['blue']), countCardsByColor(sim, pIdx, ['green']), countCardsByColor(sim, pIdx, ['red'])) * 3;
      else if (cond === 'allColors7') {
        const counts = ['brown', 'grey', 'blue', 'yellow', 'green', 'red'].map(col => countCardsByColor(sim, pIdx, [col]));
        counts.push(sim.exp.pantheon ? p.cards.filter(c => c.grandTemple).length : countCardsByColor(sim, pIdx, ['purple']));
        expVP += 7 * Math.min(...counts);
      } else if (cond === 'chains2') {
        for (const card of p.cards) {
          if (!card.chainIn) continue;
          const buildings = p.cards.filter(it => it !== card && it.chainOut === card.chainIn).length;
          const leaders = p.leaders.filter(ld => ld.chains && ld.chains.includes(card.chainIn)).length;
          expVP += 2 * (buildings + leaders);
        }
      } else if (cond === 'alexander') {
        const removed = pIdx === 0 ? ((!sim.loot.you2 ? 1 : 0) + (!sim.loot.you5 ? 1 : 0)) : ((!sim.loot.opp2 ? 1 : 0) + (!sim.loot.opp5 ? 1 : 0));
        expVP += removed >= 2 ? 5 : removed === 1 ? 2 : 0;
      }
    }

    for (let i = 0; i < p.divinities.length; i++) expVP += (p.divinities[i].vp || 0);
    expVP += (p.astarteCoins || 0);
    expVP += (p.conspiracyVP || 0);
    if (sim.exp.agora) {
      for (let i = 0; i < sim.senateChambers.length; i++) {
        const ch = sim.senateChambers[i];
        const ctrl = pIdx === 0 ? ch.p0 > ch.p1 : ch.p1 > ch.p0;
        if (ctrl) expVP += (ch.vp ?? CHAMBER_VPS[ch.idx] ?? 1);
      }
    }

    const coinsVP = Math.floor(p.coins / 3);
    const m = pIdx === 0 ? sim.military : -sim.military;
    const militaryVP = m >= 6 ? 10 : m >= 3 ? 5 : m >= 1 ? 2 : 0;

    return {
      blue, green, yellow, purple, wonder, progress, expVP, coinsVP, militaryVP,
      total: blue + green + yellow + purple + wonder + progress + expVP + coinsVP + militaryVP
    };
  }

  function cloneSim(sim) {
    return {
      age: sim.age,
      turn: sim.turn,
      exp: sim.exp,
      military: sim.military,
      minervaPosition: sim.minervaPosition,
      committedSlotUid: sim.committedSlotUid,
      conspiracyTriggered: sim.conspiracyTriggered,
      loot: { ...sim.loot },
      players: [
        {
          ...sim.players[0],
          cards: sim.players[0].cards.slice(),
          wonders: sim.players[0].wonders.map(w => ({ ...w })),
          tokens: sim.players[0].tokens.slice(),
          leaders: sim.players[0].leaders.slice(),
          usedLeaderEffects: sim.players[0].usedLeaderEffects.slice(),
          divinities: sim.players[0].divinities.slice(),
          mythTokens: sim.players[0].mythTokens.slice(),
          offerings: sim.players[0].offerings.slice(),
          conspiracies: sim.players[0].conspiracies.map(c => ({ ...c }))
        },
        {
          ...sim.players[1],
          cards: sim.players[1].cards.slice(),
          wonders: sim.players[1].wonders.map(w => ({ ...w })),
          tokens: sim.players[1].tokens.slice(),
          leaders: sim.players[1].leaders.slice(),
          usedLeaderEffects: sim.players[1].usedLeaderEffects.slice(),
          divinities: sim.players[1].divinities.slice(),
          mythTokens: sim.players[1].mythTokens.slice(),
          offerings: sim.players[1].offerings.slice(),
          conspiracies: sim.players[1].conspiracies.map(c => ({ ...c }))
        }
      ],
      pyramid: sim.pyramid.map(s => ({ ...s })),
      boardTokens: sim.boardTokens.slice(),
      unusedTokensCount: sim.unusedTokensCount,
      discardPile: sim.discardPile.slice(),
      removedAgeCardsCount: sim.removedAgeCardsCount,
      pantheonSlots: sim.pantheonSlots.slice(),
      divinityDeckCounts: sim.divinityDeckCounts,
      senateChambers: sim.senateChambers.map(ch => ({ ...ch })),
      winner: sim.winner ?? null
    };
  }

  function projectMilitary(sim, pIdx, shields) {
    if (!shields) return false;
    const aspasiaOwner = [0, 1].find(idx => leaderAbilityAvailable(sim, idx, 'aspasia'));
    if (aspasiaOwner !== undefined) {
      sim.players[aspasiaOwner].usedLeaderEffects.push('aspasia');
      return false;
    }
    const dir = pIdx === 0 ? 1 : -1;
    const from = sim.military;
    for (let i = 0; i < shields && Math.abs(sim.military) < 9; i++) {
      if (sim.military + dir === sim.minervaPosition) {
        sim.minervaPosition = null;
        break;
      }
      sim.military += dir;
    }
    if (Math.abs(sim.military) >= 9 && Math.sign(sim.military) === dir) {
      sim.winner = pIdx;
      return true;
    }
    const thresholds = [[3, 2], [6, 5]];
    for (const [dist, pen] of thresholds) {
      const key = (pIdx === 0 ? 'you' : 'opp') + pen;
      if (sim.loot[key] && from * dir < dist && sim.military * dir >= dist) {
        sim.loot[key] = false;
        if (sim.exp.agora) {
          simulateMilitarySenateStrike(sim, pIdx, pen === 5 ? 2 : 1);
          if (sim.winner !== null) return true;
        } else {
          const opp = sim.players[1 - pIdx];
          const lost = Math.min(opp.coins, pen);
          opp.coins -= lost;
          if (hasLeaderPassive(sim, pIdx, 'leonidas')) sim.players[pIdx].coins += lost;
        }
      }
    }
    return false;
  }

  function simulateMilitarySenateStrike(sim, pIdx, strikes) {
    const oppKey = pIdx === 0 ? 'p1' : 'p0';
    const ownKey = pIdx === 0 ? 'p0' : 'p1';
    for (let s = 0; s < strikes; s++) {
      let bestIdx = -1, bestScore = -1e9;
      for (let i = 0; i < sim.senateChambers.length; i++) {
        const ch = sim.senateChambers[i];
        if (ch[oppKey] <= 0) continue;
        const m = ch[ownKey] - ch[oppKey];
        let sc = (ch.vp || 1) * 2;
        if (m === 0) sc += 32;
        else if (m === -1) sc += 26;
        else if (m < 0) sc += 8;
        if (ch.revealed && ch.decrees && ch.decrees.length) sc += 6;
        if (sc > bestScore) { bestScore = sc; bestIdx = i; }
      }
      if (bestIdx !== -1) {
        sim.senateChambers[bestIdx][oppKey]--;
        checkPoliticalWinSim(sim, pIdx);
      }
    }
  }

  function checkPoliticalWinSim(sim, pIdx) {
    if (!sim.exp.agora) return false;
    const target = hasLeaderPassive(sim, pIdx, 'senateFive') ? 5 : 6;
    if (getControlledChambersCount(sim, pIdx) >= target) {
      sim.winner = pIdx;
      return true;
    }
    return false;
  }

  function simulatePoliticianActions(sim, pIdx, section, actions) {
    const ownKey = pIdx === 0 ? 'p0' : 'p1';
    const oppKey = pIdx === 0 ? 'p1' : 'p0';
    const target = hasLeaderPassive(sim, pIdx, 'senateFive') ? 5 : 6;
    const secStart = section * 2;
    const secEnd = secStart + 1;

    for (let step = 0; step < actions; step++) {
      const used = getInfluenceTotal(sim, pIdx);
      let bestAction = null, bestVal = -1e9;

      if (used < 12) {
        for (let i = secStart; i <= secEnd; i++) {
          const ch = sim.senateChambers[i];
          const m = ch[ownKey] - ch[oppKey];
          let sc = 0;
          if (m === 0) sc += 34 + (ch.vp || 1) * 3;
          else if (m === -1) sc += 25 + (ch.vp || 1) * 2.5;
          else if (m === 1) sc += 7 + (ch.vp || 1);
          else if (m < -1) sc += 5;
          else sc += 1;
          if (ch.revealed && ch.decrees && ch.decrees.length) sc += (m <= 0 ? 11 : 2);
          if (sc > bestVal) { bestVal = sc; bestAction = { kind: 'place', idx: i }; }
        }
      }
      for (let i = 0; i < 6; i++) {
        const ch = sim.senateChambers[i];
        const mFrom = ch[ownKey] - ch[oppKey];
        if (ch[ownKey] <= 0 || mFrom <= 1) continue;
        for (const t of [i - 1, i + 1]) {
          if (t < 0 || t >= 6) continue;
          const chTo = sim.senateChambers[t];
          const mTo = chTo[ownKey] - chTo[oppKey];
          let sc = 0;
          if (mTo === 0) sc += 32 + (chTo.vp || 1) * 3;
          else if (mTo === -1) sc += 22 + (chTo.vp || 1) * 2;
          else continue;
          if (sc > bestVal) { bestVal = sc; bestAction = { kind: 'move', from: i, to: t }; }
        }
      }
      if (!bestAction) break;
      if (bestAction.kind === 'place') {
        sim.senateChambers[bestAction.idx][ownKey]++;
        sim.senateChambers[bestAction.idx].revealed = true;
      } else {
        sim.senateChambers[bestAction.from][ownKey]--;
        sim.senateChambers[bestAction.to][ownKey]++;
        sim.senateChambers[bestAction.to].revealed = true;
      }
      if (getControlledChambersCount(sim, pIdx) >= target) {
        sim.winner = pIdx;
        return true;
      }
    }
    return false;
  }

  function simulateConspiratorAction(sim, pIdx) {
    const ownKey = pIdx === 0 ? 'p0' : 'p1';
    const oppKey = pIdx === 0 ? 'p1' : 'p0';
    const ownCtrl = getControlledChambersCount(sim, pIdx);
    const oppCtrl = getControlledChambersCount(sim, 1 - pIdx);
    if (oppCtrl >= 4 || ownCtrl >= 4) {
      let bestIdx = -1, bestSc = -1e9;
      for (let i = 0; i < 6; i++) {
        const ch = sim.senateChambers[i];
        const m = ch[ownKey] - ch[oppKey];
        const sc = (m === 0 ? 35 : m === -1 ? 28 : 5) + (ch.vp || 1) * 2;
        if (sc > bestSc) { bestSc = sc; bestIdx = i; }
      }
      if (bestIdx !== -1 && getInfluenceTotal(sim, pIdx) < 12) {
        sim.senateChambers[bestIdx][ownKey]++;
        sim.senateChambers[bestIdx].revealed = true;
        checkPoliticalWinSim(sim, pIdx);
        return;
      }
    }
    sim.players[pIdx].conspiracies.push({ prepared: false, triggered: false, type: 'generic', proxy: true });
  }

  function awardDecreeTaxesSim(sim, item, isWonder) {
    if (!sim.exp.agora) return;
    for (let pIdx = 0; pIdx < 2; pIdx++) {
      const decs = getControlledDecrees(sim, pIdx);
      let hits = 0;
      for (let i = 0; i < decs.length; i++) {
        if (isWonder ? decs[i].taxWonder : (item.color && decs[i].taxColor === item.color)) hits++;
      }
      if (hits > 0) sim.players[pIdx].coins += sim.age * hits;
    }
  }

  function grantBuildingCoinsSim(sim, pIdx, card, freeByChain) {
    const p = sim.players[pIdx];
    if (card.coins) p.coins += card.coins;
    if (card.coinPerOwn) {
      const { type, color, amt } = card.coinPerOwn;
      const cnt = type === 'wonder'
        ? p.wonders.filter(w => w.built).length
        : countCardsByColor(sim, pIdx, [color]);
      p.coins += cnt * amt;
    }
    if (card.guild && card.guild.coinNow) {
      const g = card.guild;
      const cnt = g.type === 'color'
        ? Math.max(countCardsByColor(sim, pIdx, g.colors), countCardsByColor(sim, 1 - pIdx, g.colors))
        : 0;
      p.coins += cnt * g.coinNow;
    }
    if (freeByChain && hasToken(sim, pIdx, 'urbanism')) p.coins += 4;
  }

  function checkScienceAndTokenSim(sim, pIdx, scienceSymbol) {
    if (!scienceSymbol) return false;
    const sci = getScienceCounts(sim, pIdx);
    const distinct = Object.keys(sci).length;
    if (distinct >= 6) {
      sim.winner = pIdx;
      return true;
    }
    if (sci[scienceSymbol] === 2 && sim.boardTokens.length > 0) {
      let bestIdx = 0, bestScore = -1e9;
      for (let i = 0; i < sim.boardTokens.length; i++) {
        const tok = sim.boardTokens[i];
        let sc = 6;
        if (tok.id === 'law') sc = (distinct >= 5 && !sci.scales) ? 50000 : (11 + distinct * 2);
        else if (tok.id === 'theology') sc = 13;
        else if (tok.id === 'strategy') sc = 12;
        else if (tok.id === 'economy') sc = sim.age < 3 ? 13 : 4;
        else if (tok.id === 'mathematics') sc = 7 + sim.players[pIdx].tokens.length * 3;
        else if (tok.id === 'philosophy') sc = 10;
        else if (tok.id === 'agriculture') sc = 9;
        else if (tok.id === 'architecture') sc = sim.players[pIdx].wonders.some(w => !w.built) ? 10 : 2;
        else if (tok.id === 'masonry') sc = sim.age < 3 ? 10 : 5;
        else if (tok.id === 'urbanism') sc = sim.age < 3 ? 10 : 3;
        else if (tok.id === 'corruption') sc = sim.exp.agora ? 11 : 3;
        if (sc > bestScore) { bestScore = sc; bestIdx = i; }
      }
      const picked = sim.boardTokens.splice(bestIdx, 1)[0];
      sim.players[pIdx].tokens.push(picked);
      if (picked.id === 'agriculture') sim.players[pIdx].coins += 6;
      if (picked.id === 'urbanism') sim.players[pIdx].coins += 6;
      if (picked.id === 'law') {
        if (Object.keys(getScienceCounts(sim, pIdx)).length >= 6) {
          sim.winner = pIdx;
          return true;
        }
      }
    }
    return false;
  }

  function applyMove(sim, pIdx, move) {
    const next = cloneSim(sim);
    const p = next.players[pIdx];
    const opp = next.players[1 - pIdx];
    let extraTurn = false;
    next.committedSlotUid = null;

    if (move.type === 'flip') {
      const slot = next.pyramid.find(s => s.uid === move.uid);
      if (slot) {
        slot.taken = true;
        if (slot.mythToken) { p.mythTokens.push(slot.mythToken); slot.mythToken = null; }
        if (slot.offeringToken) { p.offerings.push(slot.offeringToken); p.offeringsCollected += 1; slot.offeringToken = 0; }
      }
      const expectedVP = next.age === 1 ? 2.2 : next.age === 2 ? 3.3 : 4.2;
      p.virtualVP = (p.virtualVP || 0) + expectedVP;
      next.turn = 1 - pIdx;
      return next;
    }

    if (move.type === 'pythagoras') {
      p.usedLeaderEffects.push('pythagoras');
      const slot = next.pyramid.find(s => s.uid === move.uid);
      if (slot) slot.taken = true;
      next.turn = pIdx;
      return next;
    }

    if (move.uid) {
      const slot = next.pyramid.find(s => s.uid === move.uid);
      if (slot) {
        slot.taken = true;
        if (slot.mythToken) { p.mythTokens.push(slot.mythToken); slot.mythToken = null; }
        if (slot.offeringToken) { p.offerings.push(slot.offeringToken); p.offeringsCollected += 1; slot.offeringToken = 0; }
      }
      for (let i = 0; i < next.pyramid.length; i++) {
        const s = next.pyramid[i];
        if (!s.taken && (s.mythToken || s.offeringToken) && isSlotAvailable(next, s)) {
          if (s.mythToken) { p.mythTokens.push(s.mythToken); s.mythToken = null; }
          if (s.offeringToken) { p.offerings.push(s.offeringToken); p.offeringsCollected += 1; s.offeringToken = 0; }
        }
      }
    }

    if (move.type === 'discard') {
      p.coins += discardCoinGain(next, pIdx);
      if (move.item) next.discardPile.push(move.item);
    } else if (move.type === 'prepare') {
      if (p.conspiracies[move.conspIdx]) {
        p.conspiracies[move.conspIdx].prepared = true;
      }
    } else if (move.type === 'build') {
      const card = move.item;
      spendCoins(next, pIdx, move.cost);
      if (move.price && move.price.tradeCost > 0) {
        if (hasToken(next, 1 - pIdx, 'economy')) opp.coins += move.price.tradeCost;
        if (hasLeaderPassive(next, 1 - pIdx, 'tradeTax1')) opp.coins += move.price.normalTradeUnits || 0;
      }
      p.cards.push(card);
      grantBuildingCoinsSim(next, pIdx, card, Boolean(move.price && move.price.freeByChain));
      awardDecreeTaxesSim(next, card, false);

      let shields = card.shields || 0;
      if (card.color === 'red' && hasToken(next, pIdx, 'strategy')) shields++;
      if (shields > 0 && projectMilitary(next, pIdx, shields)) return next;
      if (card.science && checkScienceAndTokenSim(next, pIdx, card.science)) return next;

      if (card.senatorType === 'politician') {
        const blueCount = countCardsByColor(next, pIdx, ['blue']) + getDecreeSum(next, pIdx, 'blueBonus');
        const actions = Math.min(3, 1 + Math.floor(blueCount / 2));
        if (simulatePoliticianActions(next, pIdx, card.section ?? 0, actions)) return next;
      } else if (card.senatorType === 'conspirator') {
        simulateConspiratorAction(next, pIdx);
        if (next.winner !== null) return next;
        if (controlsDecreeProp(next, pIdx, 'conspiratorExtraTurn')) extraTurn = true;
      }
    } else if (move.type === 'wonder') {
      const wonder = move.item;
      spendCoins(next, pIdx, move.cost);
      if (move.price && move.price.tradeCost > 0) {
        if (hasToken(next, 1 - pIdx, 'economy')) opp.coins += move.price.tradeCost;
        if (hasLeaderPassive(next, 1 - pIdx, 'tradeTax1')) opp.coins += move.price.normalTradeUnits || 0;
      }
      const wObj = p.wonders.find(w => w.id === wonder.id);
      if (wObj) wObj.built = true;
      if (wonder.coins) p.coins += wonder.coins;
      if (wonder.oppLoseCoins) opp.coins = Math.max(0, opp.coins - wonder.oppLoseCoins);
      awardDecreeTaxesSim(next, wonder, true);

      if (wonder.destroyColor) {
        const idx = opp.cards.findIndex(c => c.color === wonder.destroyColor);
        if (idx !== -1) next.discardPile.push(opp.cards.splice(idx, 1)[0]);
      }
      if (wonder.buildDiscard && next.discardPile.length > 0) {
        let bestIdx = 0, bestV = -1e9;
        for (let i = 0; i < next.discardPile.length; i++) {
          const dc = next.discardPile[i];
          const v = (dc.vp || 0) * 2 + (dc.shields || 0) * 4 + (dc.science ? 8 : 0) + (dc.prod ? 5 : 0);
          if (v > bestV) { bestV = v; bestIdx = i; }
        }
        const built = next.discardPile.splice(bestIdx, 1)[0];
        p.cards.push(built);
        if (built.shields && projectMilitary(next, pIdx, built.shields + (built.color === 'red' && hasToken(next, pIdx, 'strategy') ? 1 : 0))) return next;
        if (built.science && checkScienceAndTokenSim(next, pIdx, built.science)) return next;
      }
      if (wonder.senatePlaceAndMove) {
        simulatePoliticianActions(next, pIdx, 0, 2);
        if (next.winner !== null) return next;
      }
      if (wonder.freeGod) p.virtualVP = (p.virtualVP || 0) + 6.2;
      if (wonder.pickUnusedToken) p.virtualVP = (p.virtualVP || 0) + 5.5;
      if (wonder.shields && projectMilitary(next, pIdx, wonder.shields)) return next;
      if (wonder.extraTurn || hasToken(next, pIdx, 'theology')) extraTurn = true;
    } else if (move.type === 'god') {
      const god = move.item;
      spendCoins(next, pIdx, move.cost);
      p.offerings = [];
      p.divinities.push(god);
      next.pantheonSlots[move.slotIdx] = null;

      if (god.coins) p.coins += god.coins;
      if (god.effect === 'astarte') p.astarteCoins += 7;
      if (god.shields && projectMilitary(next, pIdx, god.shields)) return next;
      if (god.science && checkScienceAndTokenSim(next, pIdx, god.science)) return next;
      if (god.stealResource) {
        const idx = opp.cards.findIndex(c => c.color === 'brown' || c.color === 'grey');
        if (idx !== -1) p.cards.push(opp.cards.splice(idx, 1)[0]);
      }
      if (god.effect === 'ra') {
        const idx = opp.wonders.findIndex(w => !w.built);
        if (idx !== -1) p.wonders.push(opp.wonders.splice(idx, 1)[0]);
      }
      if (god.effect === 'anubis') {
        const w = opp.wonders.find(w => w.built);
        if (w) w.built = false;
      }
      if (god.effect === 'zeus') {
        // Zeus discards the highest-threat or token-bearing slot in pyramid!
        let bestSlot = null, bestZ = -1e9;
        for (let i = 0; i < next.pyramid.length; i++) {
          const s = next.pyramid[i];
          if (s.taken) continue;
          let zv = (s.mythToken ? 5 : 0) + (s.offeringToken ? s.offeringToken * 1.5 : 0);
          if (s.faceUp && s.card) {
            zv += (s.card.vp || 0) * 0.8 + (s.card.shields || 0) * 2.5 + (s.card.science ? 4 : 0);
          }
          if (zv > bestZ) { bestZ = zv; bestSlot = s; }
        }
        if (bestSlot) {
          bestSlot.taken = true;
          if (bestSlot.mythToken) { p.mythTokens.push(bestSlot.mythToken); bestSlot.mythToken = null; }
          if (bestSlot.offeringToken) { p.offerings.push(bestSlot.offeringToken); p.offeringsCollected += 1; bestSlot.offeringToken = 0; }
        }
      }
      if (god.effect === 'isis' && canBuildAnotherWonder(next, pIdx) && next.discardPile.length) {
        const w = p.wonders.find(w => !w.built);
        if (w) {
          w.built = true;
          if (w.coins) p.coins += w.coins;
          if (w.shields && projectMilitary(next, pIdx, w.shields)) return next;
          if (w.extraTurn || hasToken(next, pIdx, 'theology')) extraTurn = true;
        }
      }
      if (god.buildDiscard && next.discardPile.length > 0) {
        let bestIdx = 0, bestV = -1e9;
        for (let i = 0; i < next.discardPile.length; i++) {
          const dc = next.discardPile[i];
          const v = (dc.vp || 0) * 2 + (dc.shields || 0) * 4 + (dc.science ? 8 : 0);
          if (v > bestV) { bestV = v; bestIdx = i; }
        }
        const built = next.discardPile.splice(bestIdx, 1)[0];
        p.cards.push(built);
        if (built.shields && projectMilitary(next, pIdx, built.shields)) return next;
        if (built.science && checkScienceAndTokenSim(next, pIdx, built.science)) return next;
      }
      if (god.effect === 'nisaba') {
        const oppGreens = opp.cards.filter(c => c.color === 'green' && c.science);
        if (oppGreens.length) {
          const sci = getScienceCounts(next, pIdx);
          const pick = oppGreens.find(c => !sci[c.science]) || oppGreens.find(c => sci[c.science] === 1) || oppGreens[0];
          p.nisabaScience = pick.science;
          if (checkScienceAndTokenSim(next, pIdx, pick.science)) return next;
        }
      }
      if (god.minerva) {
        const dir = pIdx === 0 ? 1 : -1;
        const blockPos = next.military - dir;
        if (Math.abs(blockPos) <= 8) next.minervaPosition = blockPos;
      }
      if (god.effect === 'neptune') {
        const oppKey5 = (pIdx === 0 ? 'you' : 'opp') + '5';
        const oppKey2 = (pIdx === 0 ? 'you' : 'opp') + '2';
        if (next.loot[oppKey5]) {
          next.loot[oppKey5] = false;
          if (next.exp.agora) simulateMilitarySenateStrike(next, pIdx, 2);
          else opp.coins = Math.max(0, opp.coins - 5);
        } else if (next.loot[oppKey2]) {
          next.loot[oppKey2] = false;
          if (next.exp.agora) simulateMilitarySenateStrike(next, pIdx, 1);
          else opp.coins = Math.max(0, opp.coins - 2);
        }
      }
      if (god.pickUnusedToken) p.virtualVP = (p.virtualVP || 0) + 5.2;
      if (god.id === 'gate') p.virtualVP = (p.virtualVP || 0) + 5.5;
    }

    next.turn = extraTurn ? pIdx : (1 - pIdx);
    return next;
  }

  // =========================================================================
  // 3. MOVE GENERATION & SMART DIVERSE PRUNING
  // =========================================================================
  function generateMoves(sim, pIdx, requiredUid = null) {
    const p = sim.players[pIdx];
    const moves = [];
    const availableFaceUp = [];
    const availableFaceDown = [];

    for (let i = 0; i < sim.pyramid.length; i++) {
      const slot = sim.pyramid[i];
      if (slot.taken) continue;
      if (requiredUid && slot.uid !== requiredUid) continue;
      if (!isSlotAvailable(sim, slot)) continue;
      if (slot.faceUp && slot.card) availableFaceUp.push(slot);
      else if (!slot.faceUp && !requiredUid) availableFaceDown.push(slot);
    }

    const affordableWonders = [];
    if (canBuildAnotherWonder(sim, pIdx)) {
      for (let i = 0; i < p.wonders.length; i++) {
        const w = p.wonders[i];
        if (w.built) continue;
        const price = computeBuildCost(sim, pIdx, w, true);
        if (price.canAfford) affordableWonders.push({ item: w, price });
      }
    }

    let bestUnpreparedIdx = -1;
    if (sim.exp.agora) {
      let bestCV = -1e9;
      for (let i = 0; i < p.conspiracies.length; i++) {
        const c = p.conspiracies[i];
        if (c.prepared || c.triggered || c.hidden) continue;
        const cv = conspiracyCardValue(sim, pIdx, c);
        if (cv > bestCV) { bestCV = cv; bestUnpreparedIdx = i; }
      }
    }

    const canPythagoras = leaderAbilityAvailable(sim, pIdx, 'pythagoras');

    for (let i = 0; i < availableFaceUp.length; i++) {
      const slot = availableFaceUp[i];
      const price = computeBuildCost(sim, pIdx, slot.card, false);
      if (price.canAfford) {
        moves.push({ type: 'build', uid: slot.uid, item: slot.card, slot, cost: price.total, price });
      }
      moves.push({ type: 'discard', uid: slot.uid, item: slot.card, slot, cost: 0 });
      if (bestUnpreparedIdx !== -1) {
        moves.push({ type: 'prepare', uid: slot.uid, item: slot.card, slot, cost: 0, conspIdx: bestUnpreparedIdx });
      }
      if (canPythagoras) {
        moves.push({ type: 'pythagoras', uid: slot.uid, item: slot.card, slot, cost: 0 });
      }
      for (let w = 0; w < affordableWonders.length; w++) {
        const aw = affordableWonders[w];
        moves.push({ type: 'wonder', uid: slot.uid, item: aw.item, slot, cost: aw.price.total, price: aw.price });
      }
    }

    if (!requiredUid && sim.exp.pantheon && sim.age >= 2) {
      const spendable = getSpendableCoins(sim, pIdx);
      for (let slotIdx = 0; slotIdx < sim.pantheonSlots.length; slotIdx++) {
        const god = sim.pantheonSlots[slotIdx];
        if (!god) continue;
        const cost = getPantheonSlotCost(sim, pIdx, slotIdx);
        if (cost <= spendable) {
          moves.push({ type: 'god', item: god, slotIdx, cost });
        }
      }
    }

    for (let i = 0; i < availableFaceDown.length; i++) {
      moves.push({ type: 'flip', uid: availableFaceDown[i].uid, slot: availableFaceDown[i], cost: 0 });
    }

    return moves;
  }

  function conspiracyCardValue(sim, pIdx, card) {
    if (!card || card.hidden) return 5;
    const p = sim.players[pIdx];
    const opp = sim.players[1 - pIdx];
    const ownTarget = hasLeaderPassive(sim, pIdx, 'senateFive') ? 5 : 6;
    const rivalTarget = hasLeaderPassive(sim, 1 - pIdx, 'senateFive') ? 5 : 6;
    const ownGap = ownTarget - getControlledChambersCount(sim, pIdx);
    const rivalGap = rivalTarget - getControlledChambersCount(sim, 1 - pIdx);

    switch (card.type) {
      case 'placeAndMove': return ownGap <= 2 ? 22 : rivalGap <= 2 ? 20 : 10;
      case 'destroyWonder': return opp.wonders.some(w => w.built) ? 14 : 4;
      case 'stealWonder': return opp.wonders.some(w => !w.built) ? 13 : 2;
      case 'stealHalfCoins': return Math.ceil(opp.coins / 2) * 1.2 + (opp.coins >= 8 ? 3 : 0);
      case 'buildTopCard': return sim.age === 3 ? 12 : 8;
      case 'buildRemovedAge': return sim.removedAgeCardsCount ? 10 : 2;
      case 'takeUnusedToken': return sim.unusedTokensCount ? 10 : 1;
      case 'banToken': return opp.tokens.length ? 9 : sim.boardTokens.length ? 5 : 1;
      case 'stealRes': return opp.cards.some(c => c.color === 'brown' || c.color === 'grey') ? (sim.age < 3 ? 11 : 4) : 1;
      case 'destroyColor': return opp.cards.some(c => c.color === card.color) ? 8 : 2;
      case 'swapBlueGreen': return 7;
      case 'discardTwo': return 6;
      case 'coinsOwnInf': return getInfluenceTotal(sim, pIdx) * 1.0;
      case 'oppLoseInf': return getInfluenceTotal(sim, 1 - pIdx) * 0.9;
      case 'moveDecree': return 7;
      default: return 5;
    }
  }

  // =========================================================================
  // 4. VP-CALIBRATED MASTER POSITION EVALUATOR + FRONTIER THREAT QUIESCENCE
  // =========================================================================
  function evaluateFrontierThreat(sim, mover) {
    // Estimates the value of the single strongest immediate move available to `mover`
    // at a leaf node (solves odd-even horizon effect AND prevents gifting lethal/huge cards!)
    let best = 0;
    const spendable = getSpendableCoins(sim, mover);
    const sci = getScienceCounts(sim, mover);
    const dist = Object.keys(sci).length;
    const milLead = mover === 0 ? sim.military : -sim.military;
    const hasStrat = hasToken(sim, mover, 'strategy');
    const age = sim.age;

    for (let i = 0; i < sim.pyramid.length; i++) {
      const slot = sim.pyramid[i];
      if (slot.taken || !slot.faceUp || !slot.card || !isSlotAvailable(sim, slot)) continue;
      const c = slot.card;
      const cost = computeBuildCost(sim, mover, c, false);
      if (!cost.canAfford) continue;

      let v = (c.vp || 0) * (age === 3 ? 1.1 : 0.85) - cost.total * 0.45;
      if (c.shields) {
        const eff = c.shields + (c.color === 'red' && hasStrat ? 1 : 0);
        if (milLead + eff >= 9) return 450; // Lethal threat on board!
        v += eff * (milLead >= 4 ? 3.5 : 1.8);
      }
      if (c.science) {
        if (!sci[c.science] && dist >= 5) return 450; // Lethal science threat!
        v += !sci[c.science] ? (2.5 + dist * 1.3) : (sci[c.science] === 1 && sim.boardTokens.length ? 5.5 : 0.5);
      }
      if (sim.exp.agora && c.senatorType) {
        const ctrl = getControlledChambersCount(sim, mover);
        const target = hasLeaderPassive(sim, mover, 'senateFive') ? 5 : 6;
        if (ctrl >= target - 1) return 380; // Lethal political threat!
        v += 3.2 + (ctrl >= target - 2 ? 9.0 : 0);
      }
      if (c.prod) v += age === 1 ? 4.2 : age === 2 ? 2.4 : 0.2;
      if (c.wild) v += age < 3 ? 5.0 : 0.6;
      if (c.coins) v += c.coins * 0.55;
      if (c.grandTemple) v += 6.0;
      if (c.guild) v += 5.5;
      if (v > best) best = v;
    }

    // Check affordable Pantheon gods too!
    if (sim.exp.pantheon && age >= 2) {
      for (let i = 0; i < sim.pantheonSlots.length; i++) {
        const god = sim.pantheonSlots[i];
        if (!god) continue;
        const gCost = getPantheonSlotCost(sim, mover, i);
        if (gCost > spendable) continue;
        let gv = (god.vp || 0) - gCost * 0.55;
        if (god.shields) {
          if (milLead + god.shields >= 9) return 450;
          gv += god.shields * 2.5;
        }
        if (god.science && !sci[god.science] && dist >= 5) return 450;
        if (god.effect === 'astarte') gv += 7.5;
        if (god.coins) gv += god.coins * 0.65;
        if (gv > best) best = gv;
      }
    }

    return Math.min(450, Math.max(1.2, best));
  }

  function evaluateState(sim, perspective) {
    if (sim.winner !== null && sim.winner !== undefined) {
      return sim.winner === perspective ? SUPREMACY_SCORE : -SUPREMACY_SCORE;
    }

    let remCount = 0;
    const remSlots = [];
    for (let i = 0; i < sim.pyramid.length; i++) {
      if (!sim.pyramid[i].taken) {
        remCount++;
        remSlots.push(sim.pyramid[i]);
      }
    }

    // Exact Age III terminal scoring
    if (remCount === 0 && sim.age === 3) {
      const s0 = computeScoreBreakdown(sim, perspective);
      const s1 = computeScoreBreakdown(sim, 1 - perspective);
      const diff = (s0.total + (sim.players[perspective].virtualVP || 0)) - (s1.total + (sim.players[1 - perspective].virtualVP || 0));
      if (diff !== 0) return (diff > 0 ? 40000 : -40000) + diff * 100;
      const blueDiff = s0.blue - s1.blue;
      if (blueDiff !== 0) return (blueDiff > 0 ? 35000 : -35000) + blueDiff * 50;
      return 0;
    }

    const age = sim.age;
    const oppIdx = 1 - perspective;
    const p = sim.players[perspective];
    const opp = sim.players[oppIdx];

    // --- A. Exact Score Breakdown ---
    const myScore = computeScoreBreakdown(sim, perspective);
    const oppScore = computeScoreBreakdown(sim, oppIdx);
    let total = (myScore.total - oppScore.total) + ((p.virtualVP || 0) - (opp.virtualVP || 0));
    if (age === 3) total += (myScore.blue - oppScore.blue) * 0.06;

    // --- B. Military Route ---
    const milLead = perspective === 0 ? sim.military : -sim.military;
    const absMil = Math.abs(milLead);
    const milPressure = [0, 0.7, 1.6, 2.9, 5.0, 8.2, 13.5, 24.0, 46.0, 1000][Math.min(9, absMil)];
    total += Math.sign(milLead) * milPressure * (age === 1 ? 0.85 : age === 2 ? 1.05 : 1.0);

    if (sim.minervaPosition !== null) {
      const dir = perspective === 0 ? 1 : -1;
      const relMinerva = sim.minervaPosition * dir;
      if (relMinerva < milLead && milLead < 0) total += 4.2;
      else if (relMinerva > milLead && milLead > 0) total -= 4.2;
    }

    // --- C. Science Route ---
    const mySci = getScienceCounts(sim, perspective);
    const oppSci = getScienceCounts(sim, oppIdx);
    const myDist = Object.keys(mySci).length;
    const oppDist = Object.keys(oppSci).length;
    const sciScale = (age === 3 && remCount <= 4) ? 0.4 : 1.0;
    const sciCurve = [0, 1.5, 3.8, 8.2, 18.5, 48.0, 1000];
    total += (sciCurve[Math.min(6, myDist)] - sciCurve[Math.min(6, oppDist)]) * sciScale;

    const lawOnBoard = sim.boardTokens.some(t => t.id === 'law');
    if (lawOnBoard) {
      if (myDist === 5 && !mySci.scales) total += 15.0;
      if (oppDist === 5 && !oppSci.scales) total -= 17.0;
    }

    // --- D. Political Route (Agora) ---
    if (sim.exp.agora) {
      const myTarget = hasLeaderPassive(sim, perspective, 'senateFive') ? 5 : 6;
      const oppTarget = hasLeaderPassive(sim, oppIdx, 'senateFive') ? 5 : 6;
      const myCtrl = getControlledChambersCount(sim, perspective);
      const oppCtrl = getControlledChambersCount(sim, oppIdx);
      const myGap = Math.max(0, myTarget - myCtrl);
      const oppGap = Math.max(0, oppTarget - oppCtrl);

      const gapBonus = g => (g === 0 ? 1000 : g === 1 ? 50.0 : g === 2 ? 16.0 : g === 3 ? 5.5 : g === 4 ? 1.9 : 0.4);
      total += (gapBonus(myGap) - gapBonus(oppGap));

      const decScale = age === 1 ? 2.6 : age === 2 ? 1.8 : 0.65;
      const myKey = perspective === 0 ? 'p0' : 'p1';
      const oppKey = perspective === 0 ? 'p1' : 'p0';
      for (let i = 0; i < sim.senateChambers.length; i++) {
        const ch = sim.senateChambers[i];
        const m = ch[myKey] - ch[oppKey];
        if (m > 0) total += 0.6 + (ch.revealed && ch.decrees.length ? decScale : 0);
        else if (m < 0) total -= 0.6 + (ch.revealed && ch.decrees.length ? decScale : 0);
      }

      const myPrep = p.conspiracies.filter(c => c.prepared && !c.triggered).length;
      const myUnprep = p.conspiracies.filter(c => !c.prepared && !c.triggered).length;
      const oppPrep = opp.conspiracies.filter(c => c.prepared && !c.triggered).length;
      const oppUnprep = opp.conspiracies.filter(c => !c.prepared && !c.triggered).length;
      total += (myPrep - oppPrep) * 4.8 + (myUnprep - oppUnprep) * 1.9;
    }

    // --- E. Economic Warfare, Resource Monopoly & Coin Liquidity ---
    const myCoins = getSpendableCoins(sim, perspective);
    const oppCoins = getSpendableCoins(sim, oppIdx);
    const coinLiq = age === 1 ? 0.56 : age === 2 ? 0.34 : (remCount > 5 ? 0.14 : 0.04);
    total += (myCoins - oppCoins) * coinLiq;
    if (age < 3) {
      if (myCoins < 3) total -= (3 - myCoins) * 0.9;
      if (oppCoins < 3) total += (3 - oppCoins) * 0.9;
    }

    const myProd = getBrownGreyProd(sim, perspective);
    const oppProd = getBrownGreyProd(sim, oppIdx);
    const resScale = age === 1 ? 3.5 : age === 2 ? 1.85 : 0.15;
    for (let i = 0; i < RESOURCES.length; i++) {
      const r = RESOURCES[i];
      const mp = myProd[r] || 0;
      const op = oppProd[r] || 0;
      const mv = (mp > 0 ? 1 + (mp - 1) * 0.48 : 0) + (mp > 0 && op === 0 ? 0.52 : 0);
      const ov = (op > 0 ? 1 + (op - 1) * 0.48 : 0) + (op > 0 && mp === 0 ? 0.52 : 0);
      total += (mv - ov) * resScale;
    }

    const myWilds = getWildProducers(sim, perspective).length;
    const oppWilds = getWildProducers(sim, oppIdx).length;
    total += (myWilds - oppWilds) * (age === 1 ? 4.8 : age === 2 ? 2.6 : 0.25);

    const myDisc = p.cards.reduce((s, c) => s + (c.discount ? c.discount.length : 0), 0);
    const oppDisc = opp.cards.reduce((s, c) => s + (c.discount ? c.discount.length : 0), 0);
    total += (myDisc - oppDisc) * (age === 1 ? 2.0 : age === 2 ? 1.1 : 0.1);

    // Economic Chokehold: trade cost differential on visible cards & unbuilt wonders
    if (age < 3 || remCount >= 5) {
      let myBurden = 0, oppBurden = 0, checked = 0;
      for (let i = 0; i < remSlots.length && checked < 6; i++) {
        const s = remSlots[i];
        if (!s.faceUp || !s.card) continue;
        checked++;
        myBurden += Math.min(8, computeBuildCost(sim, perspective, s.card, false).tradeCost);
        oppBurden += Math.min(8, computeBuildCost(sim, oppIdx, s.card, false).tradeCost);
      }
      total += (oppBurden - myBurden) * (age === 1 ? 0.28 : age === 2 ? 0.20 : 0.06);
    }

    // Free chains potential
    if (age < 3) {
      const myChains = getOwnedChains(sim, perspective);
      const oppChains = getOwnedChains(sim, oppIdx);
      total += (myChains.size - oppChains.size) * (age === 1 ? 1.2 : 0.6);
      for (let i = 0; i < remSlots.length; i++) {
        const c = remSlots[i].card;
        if (!c || !c.chainIn) continue;
        if (myChains.has(c.chainIn)) total += 1.0;
        if (oppChains.has(c.chainIn)) total -= 1.0;
      }
    }

    // --- F. 7-Wonder Race & Extra-Turn Option Value ---
    const myBuiltW = p.wonders.filter(w => w.built).length;
    const oppBuiltW = opp.wonders.filter(w => w.built).length;
    if (myBuiltW + oppBuiltW >= 7) {
      // Whoever built 4 wonders permanently denied opponent's 4th wonder!
      total += (myBuiltW - oppBuiltW) * 2.2;
    } else {
      const myExtraW = p.wonders.filter(w => !w.built && (w.extraTurn || hasToken(sim, perspective, 'theology'))).length;
      const oppExtraW = opp.wonders.filter(w => !w.built && (w.extraTurn || hasToken(sim, oppIdx, 'theology'))).length;
      total += (myExtraW - oppExtraW) * 1.3;
    }

    // --- G. Pantheon Tokens & Synergy ---
    if (sim.exp.pantheon) {
      const myOff = p.offerings.reduce((s, v) => s + v, 0);
      const oppOff = opp.offerings.reduce((s, v) => s + v, 0);
      total += (myOff - oppOff) * (age <= 2 ? 0.9 : 0.35);
      total += (p.mythTokens.length - opp.mythTokens.length) * (age === 1 ? 2.6 : age === 2 ? 1.5 : 0.3);
    }

    // --- H. Passive Progress Token Future Value ---
    const tokFuture = (idx) => {
      let v = 0;
      const toks = sim.players[idx].tokens;
      for (let i = 0; i < toks.length; i++) {
        const id = toks[i].id;
        if (id === 'theology') v += 3.8;
        else if (id === 'strategy') v += 3.5;
        else if (id === 'economy') v += age < 3 ? 4.5 : 0.8;
        else if (id === 'architecture') v += sim.players[idx].wonders.some(w => !w.built) ? 3.5 : 0;
        else if (id === 'masonry') v += age < 3 ? 3.0 : 0.8;
        else if (id === 'urbanism') v += age < 3 ? 2.8 : 0.5;
        else if (id === 'corruption') v += sim.exp.agora ? 3.0 : 0;
      }
      return v;
    };
    total += tokFuture(perspective) - tokFuture(oppIdx);

    // --- I. Frontier Threat & Turn Tempo (Solves Horizon Effect & Prevents Gifting Key Cards!) ---
    if (remCount > 0) {
      const frontier = evaluateFrontierThreat(sim, sim.turn);
      const tempoVal = frontier >= 300 ? frontier : (frontier * 0.55);
      total += (sim.turn === perspective ? tempoVal : -tempoVal);
    }

    return total;
  }

  // =========================================================================
  // 5. FAST TACTICAL MOVE ORDERING + SMART DIVERSE BEAM SELECTION
  // =========================================================================
  function quickMovePriority(sim, pIdx, move) {
    if (move.type === 'flip') return -1.5;
    if (move.type === 'pythagoras') return 14;
    if (move.type === 'prepare') return 4.5 + conspiracyCardValue(sim, pIdx, sim.players[pIdx].conspiracies[move.conspIdx]) * 0.45;

    const p = sim.players[pIdx];
    const oppIdx = 1 - pIdx;
    const item = move.item;

    let deny = 0;
    if (move.slot && move.slot.card) {
      const sc = move.slot.card;
      const oppSci = getScienceCounts(sim, oppIdx);
      const oppDist = Object.keys(oppSci).length;
      if (sc.science && !oppSci[sc.science] && oppDist >= 4) deny += oppDist >= 5 ? 90 : 14;
      if (sc.shields) {
        const oppLead = -sim.military * (pIdx === 0 ? 1 : -1);
        if (oppLead + sc.shields >= 8) deny += 80;
        else if (oppLead >= 4) deny += sc.shields * 3.8;
      }
      if (sim.exp.agora && sc.senatorType) {
        const oppCtrl = getControlledChambersCount(sim, oppIdx);
        if (oppCtrl >= 4) deny += oppCtrl >= 5 ? 90 : 20;
      }
      if (sc.vp >= 5) deny += sc.vp * 0.65;
    }

    if (move.type === 'discard') {
      const gain = discardCoinGain(sim, pIdx);
      return gain * (p.coins <= 2 ? 1.15 : 0.42) + deny * 0.72 - 2.5;
    }

    let sc = (item.vp || 0) * (sim.age === 3 ? 1.5 : 1.0) - (move.cost || 0) * 0.62 + deny * 0.58;
    if (move.price && move.price.freeByChain) sc += 3.8;
    if (item.shields) {
      const lead = sim.military * (pIdx === 0 ? 1 : -1);
      const effS = item.shields + (move.type === 'build' && item.color === 'red' && hasToken(sim, pIdx, 'strategy') ? 1 : 0);
      if (lead + effS >= 9) return 50000;
      sc += effS * (lead <= -4 ? 4.4 : lead >= 4 ? 4.0 : 2.4);
    }
    if (item.science) {
      const sci = getScienceCounts(sim, pIdx);
      const dist = Object.keys(sci).length;
      if (!sci[item.science] && dist >= 5) return 50000;
      sc += !sci[item.science] ? (3.6 + dist * 1.7) : (sci[item.science] === 1 && sim.boardTokens.length ? 7.2 : 0.8);
    }
    if (item.senatorType) {
      const oppCtrl = getControlledChambersCount(sim, oppIdx);
      const ownCtrl = getControlledChambersCount(sim, pIdx);
      sc += 4.2 + (ownCtrl >= 4 ? 19 : 0) + (oppCtrl >= 4 ? 24 : 0);
    }
    if (item.prod) sc += (sim.age === 1 ? 5.6 : sim.age === 2 ? 3.2 : 0.4);
    if (item.wild) sc += (sim.age < 3 ? 6.4 : 1.0);
    if (item.discount) sc += (sim.age < 3 ? 3.4 : 0.4);
    if (item.coins) sc += item.coins * (sim.age < 3 ? 0.85 : 0.35);
    if (move.type === 'wonder') {
      if (item.extraTurn || hasToken(sim, pIdx, 'theology')) sc += 9.5;
      if (item.buildDiscard || item.senatePlaceAndMove || item.freeGod || item.pickUnusedToken) sc += 4.8;
    }
    if (move.type === 'god') {
      sc += 4.0;
      if (item.effect === 'astarte') sc += 9.5;
      else if (item.effect === 'nisaba') sc += 8.0;
      else if (item.effect === 'isis' || item.effect === 'ra' || item.effect === 'anubis') sc += 7.5;
      else if (item.effect === 'zeus') sc += 6.5;
      else if (item.buildDiscard && sim.discardPile.length) sc += 8.5;
      else if (item.stealResource && sim.players[oppIdx].cards.some(c => c.color === 'brown' || c.color === 'grey')) sc += 8.5;
      else if (item.pickUnusedToken) sc += 7.0;
      else if (item.minerva && (sim.military * (pIdx === 0 ? 1 : -1) <= -3)) sc += 8.0;
      else if (item.id === 'gate') sc += 6.5;
      else if (item.effect === 'neptune') sc += 6.5;
    }
    if (move.slot) {
      if (move.slot.mythToken) sc += 3.8;
      if (move.slot.offeringToken) sc += move.slot.offeringToken * 1.2;
    }
    return sc;
  }

  function selectBeamMoves(ordered, maxWidth, isRoot) {
    if (ordered.length <= maxWidth) return ordered;
    if (isRoot) return ordered.slice(0, maxWidth);
    const picked = [];
    const wonderCount = {};
    for (let i = 0; i < ordered.length && picked.length < maxWidth; i++) {
      const entry = ordered[i];
      if (entry.move.type === 'wonder') {
        const wid = entry.move.item.id;
        wonderCount[wid] = (wonderCount[wid] || 0) + 1;
        if (wonderCount[wid] > 2) continue;
      }
      picked.push(entry);
    }
    return picked;
  }

  // =========================================================================
  // 6. COLLISION-FREE TRANSPOSITION KEY + ITERATIVE DEEPENING ALPHA-BETA
  // =========================================================================
  function stateKey(sim, depth) {
    let pyrBits = '';
    for (let i = 0; i < sim.pyramid.length; i++) pyrBits += sim.pyramid[i].taken ? '1' : '0';
    let godBits = '';
    for (let i = 0; i < sim.pantheonSlots.length; i++) godBits += sim.pantheonSlots[i] ? '1' : '0';
    const p0 = sim.players[0], p1 = sim.players[1];
    let c0 = 0, c1 = 0;
    for (let i = 0; i < p0.cards.length; i++) {
      const id = p0.cards[i].id || '';
      c0 = (c0 * 31 + id.charCodeAt(0) + id.length * 7) | 0;
    }
    for (let i = 0; i < p1.cards.length; i++) {
      const id = p1.cards[i].id || '';
      c1 = (c1 * 31 + id.charCodeAt(0) + id.length * 7) | 0;
    }
    let wBits = 0;
    for (let i = 0; i < p0.wonders.length; i++) if (p0.wonders[i].built) wBits |= (1 << i);
    for (let i = 0; i < p1.wonders.length; i++) if (p1.wonders[i].built) wBits |= (1 << (i + 6));
    let senStr = '';
    if (sim.exp.agora) {
      for (let i = 0; i < sim.senateChambers.length; i++) {
        senStr += sim.senateChambers[i].p0 + ',' + sim.senateChambers[i].p1 + ';';
      }
    }
    return `${sim.turn}|${depth}|${sim.military}|${p0.coins}:${p1.coins}|${p0.cards.length}:${p1.cards.length}|${c0}:${c1}|${wBits}|${pyrBits}|${godBits}|${senStr}`;
  }

  function searchMasterMove(rawState, pIdx, options = {}) {
    const startTime = Date.now();
    const budgetMs = options.budgetMs ?? 450;
    const deadline = startTime + budgetMs;
    const maxNodes = options.maxNodes ?? 45000;

    const rootSim = options.alreadySanitized ? rawState : sanitizePublicState(rawState, pIdx);
    const rootMoves = generateMoves(rootSim, pIdx, rootSim.committedSlotUid);
    if (!rootMoves.length) return { move: null, telemetry: { depth: 0, nodes: 0, elapsedMs: 0 } };
    if (rootMoves.length === 1) return { move: rootMoves[0], telemetry: { depth: 1, nodes: 1, elapsedMs: Date.now() - startTime } };

    const remSlots = rootSim.pyramid.filter(s => !s.taken);
    const remCount = remSlots.length;
    const allFaceUp = remSlots.every(s => s.faceUp);
    const isExactEndgame = rootSim.age === 3 && ((remCount <= 10 && allFaceUp) || remCount <= 7);

    let targetMaxDepth;
    if (isExactEndgame) targetMaxDepth = Math.min(12, remCount + 3);
    else if (remCount <= 10) targetMaxDepth = 6;
    else if (remCount <= 16) targetMaxDepth = 6;
    else targetMaxDepth = 4;

    if (options.maxDepth) targetMaxDepth = Math.min(targetMaxDepth, options.maxDepth);

    const scoredRoot = rootMoves.map(m => ({ move: m, prio: quickMovePriority(rootSim, pIdx, m) }));
    scoredRoot.sort((a, b) => b.prio - a.prio);

    for (let i = 0; i < scoredRoot.length; i++) {
      const m = scoredRoot[i].move;
      if (m.type === 'flip') continue;
      const next = applyMove(rootSim, pIdx, m);
      if (next.winner === pIdx) {
        return {
          move: m,
          telemetry: { depth: 1, nodes: i + 1, elapsedMs: Date.now() - startTime, immediateWin: true }
        };
      }
    }

    const tt = new Map();
    let nodes = 0;
    let timedOut = false;

    function beamWidthFor(ply) {
      if (isExactEndgame) return 18;
      if (ply === 0) return remCount <= 10 ? 18 : 15;
      if (ply === 1) return remCount <= 10 ? 10 : 8;
      if (ply === 2) return 6;
      return 5;
    }

    function alphabeta(sim, depth, alpha, beta, ply, extraExt) {
      nodes++;
      if ((nodes & 63) === 0) {
        if (Date.now() > deadline || nodes > maxNodes) {
          timedOut = true;
          return evaluateState(sim, sim.turn);
        }
      }

      const cur = sim.turn;
      if (sim.winner !== null && sim.winner !== undefined) {
        return sim.winner === cur ? (SUPREMACY_SCORE - ply * 50) : (-SUPREMACY_SCORE + ply * 50);
      }

      let hasRem = false;
      for (let i = 0; i < sim.pyramid.length; i++) {
        if (!sim.pyramid[i].taken) { hasRem = true; break; }
      }
      if (!hasRem || depth <= 0) {
        return evaluateState(sim, cur);
      }

      const key = stateKey(sim, depth);
      const ttEntry = tt.get(key);
      if (ttEntry && ttEntry.depth >= depth) {
        if (ttEntry.flag === 0) return ttEntry.val;
        if (ttEntry.flag === 1 && ttEntry.val > alpha) alpha = ttEntry.val;
        else if (ttEntry.flag === 2 && ttEntry.val < beta) beta = ttEntry.val;
        if (alpha >= beta) return ttEntry.val;
      }

      const moves = generateMoves(sim, cur, null);
      if (!moves.length) return evaluateState(sim, cur);

      const ordered = moves.map(m => ({ move: m, prio: quickMovePriority(sim, cur, m) }));
      ordered.sort((a, b) => b.prio - a.prio);
      const beam = selectBeamMoves(ordered, beamWidthFor(ply), false);

      let bestVal = -Infinity;
      const origAlpha = alpha;

      for (let i = 0; i < beam.length; i++) {
        const m = beam[i].move;
        const nextSim = applyMove(sim, cur, m);
        const samePlayer = nextSim.turn === cur;
        let nextDepth = depth - 1;
        let nextExt = extraExt;
        if (samePlayer && extraExt < 2 && nextSim.winner === null) {
          nextDepth = depth;
          nextExt = extraExt + 1;
        }

        let val;
        if (samePlayer) {
          val = alphabeta(nextSim, nextDepth, alpha, beta, ply + 1, nextExt);
        } else {
          val = -alphabeta(nextSim, nextDepth, -beta, -alpha, ply + 1, nextExt);
        }

        if (timedOut) return bestVal > -Infinity ? bestVal : evaluateState(sim, cur);

        if (val > bestVal) bestVal = val;
        if (val > alpha) alpha = val;
        if (alpha >= beta) break;
      }

      if (tt.size < 55000) {
        const flag = bestVal <= origAlpha ? 2 : bestVal >= beta ? 1 : 0;
        tt.set(key, { depth, val: bestVal, flag });
      }
      return bestVal;
    }

    let bestMove = scoredRoot[0].move;
    let bestScore = -Infinity;
    let completedDepth = 1;
    let rootList = selectBeamMoves(scoredRoot, beamWidthFor(0), true);

    // Prefer even depths (2, 4, 6...) for symmetric opponent-reply evaluation, plus exact endgame depths
    const depths = [];
    for (let d = 2; d <= targetMaxDepth; d += (isExactEndgame ? 1 : 2)) depths.push(d);
    if (depths[depths.length - 1] !== targetMaxDepth) depths.push(targetMaxDepth);

    for (const depth of depths) {
      let iterBestMove = rootList[0].move;
      let iterBestVal = -Infinity;
      let alpha = -Infinity;
      const beta = Infinity;
      const nextOrder = [];
      let iterAborted = false;

      for (let i = 0; i < rootList.length; i++) {
        const m = rootList[i].move;
        const nextSim = applyMove(rootSim, pIdx, m);
        const samePlayer = nextSim.turn === pIdx;
        let val;
        if (samePlayer) {
          val = alphabeta(nextSim, depth, alpha, beta, 1, 1);
        } else {
          val = -alphabeta(nextSim, depth - 1, -beta, -alpha, 1, 0);
        }

        if (timedOut) {
          iterAborted = true;
          break;
        }
        nextOrder.push({ move: m, prio: val });
        if (val > iterBestVal) {
          iterBestVal = val;
          iterBestMove = m;
        }
        if (val > alpha) alpha = val;
      }

      if (!iterAborted) {
        bestMove = iterBestMove;
        bestScore = iterBestVal;
        completedDepth = depth;
        nextOrder.sort((a, b) => b.prio - a.prio);
        rootList = nextOrder;
        if (bestScore >= SUPREMACY_SCORE - 5000) break;
      } else {
        break;
      }
    }

    return {
      move: bestMove,
      telemetry: {
        depth: completedDepth,
        nodes,
        score: Math.round(bestScore * 100) / 100,
        exactEndgame: isExactEndgame,
        timedOut,
        elapsedMs: Date.now() - startTime
      }
    };
  }

  // =========================================================================
  // 7. MASTER AUXILIARY DECISIONS (DRAFT, RECRUIT, CONSPIRACY, AGE STARTER)
  // =========================================================================
  function masterWonderDraftScore(sim, pIdx, wonder) {
    const oppWonders = sim.players[1 - pIdx].wonders || [];
    const ownWonders = sim.players[pIdx].wonders || [];
    const oppHasShields = oppWonders.some(w => (w.shields || 0) > 0);
    const ownHasExtra = ownWonders.filter(w => w.extraTurn).length;

    let sc = 0;
    if (wonder.extraTurn) sc += 17.5 - ownHasExtra * 1.0;
    sc += (wonder.vp || 0) * 1.55;
    sc += (wonder.coins || 0) * 0.95;
    sc += (wonder.oppLoseCoins || 0) * 0.75;
    sc += (wonder.shields || 0) * (oppHasShields ? 4.8 : 3.8);
    if (wonder.wild) sc += 7.8;
    if (wonder.buildDiscard) sc += 6.5;
    if (wonder.pickUnusedToken) sc += 8.4;
    if (wonder.destroyColor) sc += 4.2;
    if (wonder.recruitBonusLeader) sc += sim.exp.leaders ? 7.8 : 0;
    if (wonder.freeGod) sc += sim.exp.pantheon ? 9.5 : 0;
    if (wonder.offeringBonus) sc += sim.exp.pantheon ? 10.2 : 0;
    if (wonder.senatePlaceAndMove) sc += sim.exp.agora ? 11.8 : 0;
    if (wonder.triggerUnpreparedConspiracy) sc += sim.exp.agora ? 10.5 : 0;
    const resCostCount = Object.values(wonder.cost || {}).reduce((s, v) => s + v, 0);
    sc -= resCostCount * 0.45;
    return sc;
  }

  function masterLeaderDraftScore(sim, pIdx, leader) {
    const own = masterLeaderScore(sim, pIdx, leader);
    const rival = masterLeaderScore(sim, 1 - pIdx, leader);
    const cost = leader.cost === 'age' ? 2 : (leader.cost || 0);
    return own + rival * 0.38 - cost * 0.65;
  }

  function masterLeaderScore(sim, pIdx, leader) {
    const age = sim.age || 1;
    const p = sim.players[pIdx];
    const ageScale = age === 1 ? 1.45 : age === 2 ? 0.95 : 0.4;
    let sc = (leader.vp || 0) * (age === 3 ? 2.1 : 1.35)
      + (leader.shields || 0) * 5.0
      + (leader.oppLoseCoins || 0) * 1.0
      + (leader.buildDiscard ? 5.5 : 0)
      + (leader.ageBonus || leader.freeUnusedLeader ? 7.2 * ageScale : 0)
      + (leader.freeDivinityMyth ? 7.8 : 0);

    if (leader.chains && leader.chains.length) {
      sc += Math.min(13, leader.chains.length * 1.8) * ageScale;
    }
    if (leader.passive === 'senateFive') sc += sim.exp.agora ? 22 : 0;
    else if (leader.passive === 'pythagoras') sc += 11.5;
    else if (leader.passive === 'imhotep') sc += 8.5;
    else if (leader.passive === 'bilkis') sc += 8.5 * ageScale;
    else if (leader.passive === 'tradeTax1') sc += 7.8 * ageScale;
    else if (leader.passive === 'discardPlus1') sc += 6.5 * ageScale;
    else if (leader.passive === 'politicianDiscount' || leader.passive === 'conspiratorDiscount') sc += sim.exp.agora ? 8.2 * ageScale : 0;
    else if (leader.passive === 'pantheonDiscount' || leader.passive === 'allTempleChains') sc += sim.exp.pantheon ? 9.0 * ageScale : 0;
    else if (leader.passive === 'extraTemple') sc += sim.exp.pantheon ? 11.5 : 0;
    else if (leader.passive === 'leonidas') sc += 6.0;
    else if (leader.passive === 'aspasia') sc += 6.5;
    else if (leader.passive) sc += 5.0;

    if (leader.vpCond) {
      const c = leader.vpCond;
      if (c === 'wonder2') sc += (p.wonders?.length || 4) * 2.2;
      else if (c === 'token3') sc += (p.tokens?.length || 0) * 3.5 + 5.0;
      else if (c === 'influence1') sc += sim.exp.agora ? 11.0 : 0;
      else if (c === 'blue1') sc += countCardsByColor(sim, pIdx, ['blue']) * 1.8 + 4.2;
      else if (c === 'green1') sc += countCardsByColor(sim, pIdx, ['green']) * 1.9 + 3.8;
      else if (c === 'red1') sc += countCardsByColor(sim, pIdx, ['red']) * 1.8 + 3.5;
      else if (c === 'allColors7') sc += 8.5;
      else sc += 5.0;
    }
    return sc;
  }

  function masterShouldTriggerConspiracy(sim, pIdx, consp) {
    if (!consp || !consp.prepared || consp.triggered || consp.hidden) return false;
    const p = sim.players[pIdx];
    const opp = sim.players[1 - pIdx];
    const remCards = sim.pyramid.filter(s => !s.taken).length;
    if (sim.age === 3 && remCards <= 5) return true;
    const ownTarget = hasLeaderPassive(sim, pIdx, 'senateFive') ? 5 : 6;
    const oppTarget = hasLeaderPassive(sim, 1 - pIdx, 'senateFive') ? 5 : 6;
    const ownGap = ownTarget - getControlledChambersCount(sim, pIdx);
    const oppGap = oppTarget - getControlledChambersCount(sim, 1 - pIdx);

    switch (consp.type) {
      case 'placeAndMove': return ownGap <= 2 || oppGap <= 2 || remCards <= 8;
      case 'destroyWonder': return opp.wonders.some(w => w.built);
      case 'stealWonder': return opp.wonders.some(w => !w.built);
      case 'stealHalfCoins': return opp.coins >= 7 || (opp.coins >= 4 && p.coins <= 2);
      case 'stealRes': return opp.cards.some(c => c.color === 'brown' || c.color === 'grey');
      case 'destroyColor': return opp.cards.some(c => c.color === consp.color);
      case 'banToken': return opp.tokens.length > 0 || sim.boardTokens.length > 0;
      case 'coinsOwnInf': return getInfluenceTotal(sim, pIdx) >= 4 || p.coins <= 2;
      case 'oppLoseInf': return getInfluenceTotal(sim, 1 - pIdx) >= 4 && opp.coins >= 4;
      case 'buildTopCard': return sim.pyramid.some(s => !s.taken && s.faceUp && s.card && !s.card.senatorType);
      default: return true;
    }
  }

  function masterPickAgeStarter(sim, chooserIdx, nextAge) {
    const milLead = chooserIdx === 0 ? sim.military : -sim.military;
    if (milLead <= -4) return chooserIdx;
    if (sim.exp.agora && getControlledChambersCount(sim, 1 - chooserIdx) >= 4) return chooserIdx;
    const hasExtraWonder = sim.players[chooserIdx].wonders.some(w => !w.built && (w.extraTurn || hasToken(sim, chooserIdx, 'theology')));
    if (hasExtraWonder) return chooserIdx;
    if (nextAge === 3 && !sim.exp.agora && milLead >= -2) {
      const oppSci = Object.keys(getScienceCounts(sim, 1 - chooserIdx)).length;
      if (oppSci < 4) return 1 - chooserIdx;
    }
    return chooserIdx;
  }

  const MasterAIEngine = {
    version: '1.3.0',
    sanitizePublicState,
    searchMasterMove,
    evaluateState,
    masterWonderDraftScore,
    masterLeaderScore,
    masterLeaderDraftScore,
    masterShouldTriggerConspiracy,
    masterPickAgeStarter,
    conspiracyCardValue
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = MasterAIEngine;
  } else {
    root.MasterAIEngine = MasterAIEngine;
  }
})(typeof self !== 'undefined' ? self : globalThis);
