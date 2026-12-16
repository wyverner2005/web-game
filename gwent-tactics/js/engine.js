/* ==========================================================================
   GWENT TACTICS — Two-Row Event-Driven Game Engine (v1.0.0)
   Supports: 2 Rows (Melee/Ranged), Adjacent Slots, Statuses, Defender,
   Orders/Cooldowns, Row Effects, Graveyard, Resilience, Post-Match Log, Sandbox
   ========================================================================== */
(function (global) {
  "use strict";

  const getData = () => global.GwentData;
  const getBus = () => global.GwentEvents;

  let uidCounter = 1;
  function nextUid() { return "u_" + (uidCounter++); }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function createUnitInstance(cardId, owner) {
    const def = getData().getCardById(cardId);
    if (!def) return null;
    const kw = def.keywords || [];
    return {
      uid: nextUid(),
      cardId: def.id,
      name: def.name,
      faction: def.faction,
      tier: def.tier,
      type: def.type,
      owner,
      basePower: def.power || 0,
      power: def.power || 0,
      armor: def.armor || 0,
      rowLock: def.row || "any",
      tags: (def.tags || []).slice(),
      keywords: kw.slice(),
      abilityId: def.abilityId || "none",
      orderAbilityId: def.orderAbilityId || null,
      orderCharges: def.orderCharges || 0,
      orderCooldown: def.zeal ? 0 : (def.orderCooldown ? 1 : 0),
      maxCooldown: def.orderCooldown || 1,
      zeal: !!def.zeal || kw.includes("zeal"),
      targetType: def.targetType || "none",
      // Statuses
      shield: kw.includes("shield"),
      vitality: 0,
      bleeding: 0,
      poison: 0,
      locked: false,
      veil: kw.includes("veil"),
      defender: kw.includes("defender"),
      resilience: kw.includes("resilience"),
      doomed: kw.includes("doomed") || def.type === "stratagem"
    };
  }

  function createTokenInstance(name, power, armor, owner, tags = [], keywords = ["doomed"]) {
    return {
      uid: nextUid(),
      cardId: "token_" + name,
      name,
      faction: "neutral",
      tier: "bronze",
      type: "unit",
      owner,
      basePower: power,
      power,
      armor,
      rowLock: "any",
      tags,
      keywords,
      abilityId: "none",
      orderAbilityId: null,
      orderCharges: 0,
      orderCooldown: 0,
      maxCooldown: 1,
      zeal: false,
      targetType: "none",
      shield: keywords.includes("shield"),
      vitality: 0,
      bleeding: 0,
      poison: 0,
      locked: false,
      veil: keywords.includes("veil"),
      defender: keywords.includes("defender"),
      resilience: keywords.includes("resilience"),
      doomed: true
    };
  }

  class GwentEngine {
    constructor() {
      this.state = null;
      this.listeners = [];
    }

    startMatch(config) {
      const D = getData();
      const pDeckIds = shuffle(config.playerDeck || D.STARTER_DECKS.ironbound.cards);
      const aDeckIds = shuffle(config.aiDeck || D.STARTER_DECKS.shadow.cards);
      const pLeader = D.getLeaderById(config.playerLeaderId || D.STARTER_DECKS.ironbound.leaderId);
      const aLeader = D.getLeaderById(config.aiLeaderId || D.STARTER_DECKS.shadow.leaderId);
      const pStratId = config.playerStratagemId || "strat_tactical";
      const aStratId = config.aiStratagemId || "strat_tactical";

      const firstSide = config.firstSide || (Math.random() < 0.5 ? "player" : "ai");

      this.state = {
        mode: config.mode || "ai", // "ai" | "sandbox"
        aiDifficulty: config.aiDifficulty || "normal",
        round: 1,
        phase: config.skipMulligan ? "play" : "mulligan", // "mulligan" | "play" | "roundEnd" | "matchEnd"
        firstSide,
        activeSide: firstSide,
        turnCount: 1,
        passed: { player: false, ai: false },
        roundsWon: { player: 0, ai: 0 },
        roundScores: [], // [{ round, player, ai, winner }]
        log: [], // [{ round, turn, side, action, cardName, detail, scoreAfter }]
        sides: {
          player: {
            faction: config.playerFaction || pLeader.faction,
            leader: { ...pLeader, chargesLeft: pLeader.charges },
            stratagemId: pStratId,
            deck: pDeckIds,
            hand: [],
            graveyard: [],
            rows: { melee: [], ranged: [] },
            rowEffects: { melee: null, ranged: null },
            mulligansLeft: firstSide === "player" ? 3 : 2,
            mulliganDone: false
          },
          ai: {
            faction: config.aiFaction || aLeader.faction,
            leader: { ...aLeader, chargesLeft: aLeader.charges },
            stratagemId: aStratId,
            deck: aDeckIds,
            hand: [],
            graveyard: [],
            rows: { melee: [], ranged: [] },
            rowEffects: { melee: null, ranged: null },
            mulligansLeft: firstSide === "ai" ? 3 : 2,
            mulliganDone: false
          }
        }
      };

      // Draw initial 10 cards
      this.drawCards("player", 10);
      this.drawCards("ai", 10);

      // Place Stratagem on firstSide's Melee row
      const stratUnit = createUnitInstance(
        firstSide === "player" ? pStratId : aStratId,
        firstSide
      );
      if (stratUnit) {
        stratUnit.orderCharges = 1;
        stratUnit.orderCooldown = 0;
        stratUnit.zeal = true;
        this.state.sides[firstSide].rows.melee.push(stratUnit);
      }

      if (config.skipMulligan) {
        this.state.sides.player.mulliganDone = true;
        this.state.sides.ai.mulliganDone = true;
      }

      this._addLog("system", "對戰開始", `${firstSide === "player" ? "我方" : "敵方"}取得先攻（藍幣）與戰術物優勢。`);
      this._emit("matchStarted", this.state);
      return this.state;
    }

    _emit(ev, payload) {
      const bus = getBus();
      if (bus) bus.emit(ev, payload);
    }

    _addLog(side, cardName, detail) {
      if (!this.state) return;
      this.state.log.push({
        round: this.state.round,
        turn: this.state.turnCount,
        side,
        cardName,
        detail,
        playerScore: this.getTotalPower("player"),
        aiScore: this.getTotalPower("ai")
      });
    }

    drawCards(side, count) {
      const s = this.state.sides[side];
      const drawn = [];
      for (let i = 0; i < count; i++) {
        if (s.deck.length === 0) break;
        if (s.hand.length >= 10) {
          // Excess draw in R2/R3 grants +1 mulligan instead of burning card
          s.mulligansLeft += 1;
          break;
        }
        const cid = s.deck.shift();
        s.hand.push(cid);
        drawn.push(cid);
      }
      return drawn;
    }

    mulliganCard(side, handIndex) {
      const s = this.state.sides[side];
      if (this.state.phase !== "mulligan" || s.mulligansLeft <= 0) return false;
      if (handIndex < 0 || handIndex >= s.hand.length || s.deck.length === 0) return false;

      const [removed] = s.hand.splice(handIndex, 1);
      const newCard = s.deck.shift();
      s.hand.splice(handIndex, 0, newCard);
      // Put removed card at random position in deck
      const pos = Math.floor(Math.random() * (s.deck.length + 1));
      s.deck.splice(pos, 0, removed);
      s.mulligansLeft -= 1;
      this._emit("mulligan", { side, removed, newCard });
      return true;
    }

    finishMulligan(side) {
      const s = this.state.sides[side];
      s.mulliganDone = true;
      if (side === "player" && !this.state.sides.ai.mulliganDone) {
        this._aiMulligan();
      }
      if (this.state.sides.player.mulliganDone && this.state.sides.ai.mulliganDone) {
        this.state.phase = "play";
        this._emit("phaseChanged", "play");
      }
    }

    _aiMulligan() {
      const ai = this.state.sides.ai;
      const D = getData();
      while (ai.mulligansLeft > 0 && ai.deck.length > 0) {
        // Mulligan lowest provision bronze card if > 4 bronzes
        let worstIdx = -1;
        let worstProv = 99;
        ai.hand.forEach((cid, idx) => {
          const c = D.getCardById(cid);
          if (c && c.tier === "bronze" && c.provision < worstProv) {
            worstProv = c.provision;
            worstIdx = idx;
          }
        });
        if (worstIdx >= 0 && worstProv <= 4) {
          this.mulliganCard("ai", worstIdx);
        } else {
          break;
        }
      }
      ai.mulliganDone = true;
    }

    getRowPower(side, rowName) {
      return this.state.sides[side].rows[rowName].reduce((sum, u) => sum + Math.max(0, u.power), 0);
    }

    getTotalPower(side) {
      return this.getRowPower(side, "melee") + this.getRowPower(side, "ranged");
    }

    findUnit(uid) {
      for (const side of ["player", "ai"]) {
        for (const rowName of ["melee", "ranged"]) {
          const row = this.state.sides[side].rows[rowName];
          const idx = row.findIndex(u => u.uid === uid);
          if (idx !== -1) return { unit: row[idx], side, rowName, index: idx, row };
        }
      }
      return null;
    }

    getAdjacentUnits(unitUid) {
      const loc = this.findUnit(unitUid);
      if (!loc) return [];
      const adj = [];
      if (loc.index > 0) adj.push(loc.row[loc.index - 1]);
      if (loc.index < loc.row.length - 1) adj.push(loc.row[loc.index + 1]);
      return adj;
    }

    getAllUnits(side) {
      return [
        ...this.state.sides[side].rows.melee,
        ...this.state.sides[side].rows.ranged
      ];
    }

    getDamagedEnemyCount(mySide) {
      const opp = mySide === "player" ? "ai" : "player";
      return this.getAllUnits(opp).filter(u => u.type === "unit" && u.power < u.basePower).length;
    }

    getValidTargets(actingSide, targetType) {
      const opp = actingSide === "player" ? "ai" : "player";
      if (targetType === "target_ally") {
        return this.getAllUnits(actingSide).filter(u => u.type === "unit").map(u => u.uid);
      }
      if (targetType === "target_enemy") {
        const res = [];
        for (const r of ["melee", "ranged"]) {
          const units = this.state.sides[opp].rows[r].filter(u => u.type === "unit");
          const defenders = units.filter(u => u.defender && !u.locked);
          const pool = defenders.length > 0 ? defenders : units;
          pool.forEach(u => res.push(u.uid));
        }
        return res;
      }
      if (targetType === "target_any_unit") {
        return [
          ...this.getValidTargets(actingSide, "target_ally"),
          ...this.getValidTargets(actingSide, "target_enemy")
        ];
      }
      return [];
    }

    // Core combat mutations
    boostUnit(uid, amount, sourceName = "") {
      const loc = this.findUnit(uid);
      if (!loc || loc.unit.type !== "unit" || amount <= 0) return;
      loc.unit.power += amount;
      this._emit("unitBoosted", { uid, amount, sourceName, side: loc.side });
    }

    grantArmor(uid, amount) {
      const loc = this.findUnit(uid);
      if (!loc || loc.unit.type !== "unit" || amount <= 0) return;
      loc.unit.armor += amount;
      this._emit("armorGranted", { uid, amount, side: loc.side });
    }

    damageUnit(uid, amount, ignoreArmor = false) {
      const loc = this.findUnit(uid);
      if (!loc || loc.unit.type !== "unit" || amount <= 0) return 0;
      const u = loc.unit;
      if (u.shield) {
        u.shield = false;
        this._emit("shieldBroken", { uid, side: loc.side });
        return 0;
      }
      let rem = amount;
      if (!ignoreArmor && u.armor > 0) {
        const absorbed = Math.min(u.armor, rem);
        u.armor -= absorbed;
        rem -= absorbed;
      }
      if (rem > 0) {
        u.power = Math.max(0, u.power - rem);
        this._emit("unitDamaged", { uid, amount: rem, side: loc.side });
      }
      if (u.power <= 0) {
        this.destroyUnit(uid);
      }
      return rem;
    }

    applyStatus(uid, status, value = 1) {
      const loc = this.findUnit(uid);
      if (!loc || loc.unit.type !== "unit") return false;
      const u = loc.unit;
      if (u.veil && status !== "purify") {
        this._emit("statusBlocked", { uid, status });
        return false;
      }
      if (status === "shield") {
        u.shield = true;
        this._onStatusReactive(loc.side, "shield");
      } else if (status === "vitality") {
        u.vitality += value;
        if (u.bleeding > 0) {
          const cancel = Math.min(u.vitality, u.bleeding);
          u.vitality -= cancel;
          u.bleeding -= cancel;
        }
      } else if (status === "bleeding") {
        u.bleeding += value;
        if (u.vitality > 0) {
          const cancel = Math.min(u.vitality, u.bleeding);
          u.vitality -= cancel;
          u.bleeding -= cancel;
        }
        this._onStatusReactive(loc.side === "player" ? "ai" : "player", "bleeding");
      } else if (status === "poison") {
        u.poison += 1;
        this._onStatusReactive(loc.side === "player" ? "ai" : "player", "poison");
        if (u.poison >= 2) {
          this.destroyUnit(uid);
        }
      } else if (status === "lock") {
        u.locked = true;
        u.defender = false;
        u.orderCharges = 0;
      } else if (status === "veil") {
        u.veil = true;
      } else if (status === "resilience") {
        u.resilience = true;
      } else if (status === "purify") {
        u.shield = false;
        u.vitality = 0;
        u.bleeding = 0;
        u.poison = 0;
        u.locked = false;
        u.veil = false;
        u.defender = false;
        u.resilience = false;
      }
      this._emit("statusApplied", { uid, status, value });
      return true;
    }

    _onStatusReactive(beneficiarySide, status) {
      for (const u of this.getAllUnits(beneficiarySide)) {
        if (u.locked) continue;
        if (u.abilityId === "sh_nightmare_engine" && (status === "bleeding" || status === "poison")) {
          this.boostUnit(u.uid, 1, u.name);
        }
        if (u.abilityId === "as_apprentice_engine" && status === "shield") {
          this.boostUnit(u.uid, 1, u.name);
        }
      }
    }

    moveUnit(uid, destRowName) {
      const loc = this.findUnit(uid);
      if (!loc) return false;
      const targetRow = destRowName || (loc.rowName === "melee" ? "ranged" : "melee");
      if (loc.rowName === targetRow) return false;
      loc.row.splice(loc.index, 1);
      this.state.sides[loc.side].rows[targetRow].push(loc.unit);
      this._emit("unitMoved", { uid, from: loc.rowName, to: targetRow });
      return true;
    }

    destroyUnit(uid, isConsume = false) {
      const loc = this.findUnit(uid);
      if (!loc) return;
      const u = loc.unit;
      loc.row.splice(loc.index, 1);
      if (!u.doomed && u.type === "unit") {
        this.state.sides[loc.side].graveyard.push(u.cardId);
      }
      this._emit("unitDestroyed", { unit: u, side: loc.side, rowName: loc.rowName, isConsume });

      // Trigger Deathwish if not locked
      if (!u.locked && u.abilityId && u.abilityId.endsWith("_deathwish")) {
        this._resolveAbility(u.abilityId, loc.side, u, loc.rowName, {});
      }

      // Reactive: ab_barnacle_engine
      for (const ally of this.getAllUnits(loc.side)) {
        if (!ally.locked && ally.abilityId === "ab_barnacle_engine") {
          this.boostUnit(ally.uid, 1, ally.name);
        }
      }
    }

    summonToken(side, rowName, name, power, armor = 0, insertIdx = null) {
      const row = this.state.sides[side].rows[rowName];
      if (row.length >= 9) return null;
      const tok = createTokenInstance(name, power, armor, side);
      if (insertIdx !== null && insertIdx >= 0 && insertIdx <= row.length) {
        row.splice(insertIdx, 0, tok);
      } else {
        row.push(tok);
      }
      this._emit("unitSummoned", { unit: tok, side, rowName });
      return tok;
    }

    applyRowEffect(targetSide, rowName, effectType, turns) {
      this.state.sides[targetSide].rowEffects[rowName] = { type: effectType, turns };
      this._emit("rowEffectApplied", { targetSide, rowName, effectType, turns });
    }

    // Play a card from hand
    playCard(side, handIndex, targetRow = "melee", insertIndex = null, targetInfo = {}) {
      if (!this.state || this.state.phase !== "play") return false;
      if (this.state.mode !== "sandbox" && this.state.activeSide !== side) return false;
      const s = this.state.sides[side];
      if (s.passed && this.state.mode !== "sandbox") return false;
      if (handIndex < 0 || handIndex >= s.hand.length) return false;

      const cardId = s.hand[handIndex];
      const def = getData().getCardById(cardId);
      if (!def) return false;

      // Remove from hand
      s.hand.splice(handIndex, 1);

      if (def.type === "special") {
        this._resolveAbility(def.abilityId, side, null, targetRow, targetInfo);
        s.graveyard.push(def.id);
        this._onSpecialPlayed(side, def);
        this._addLog(side, def.name, def.desc);
      } else {
        const rowName = (def.row === "melee" || def.row === "ranged") ? def.row : (targetRow || "melee");
        const row = s.rows[rowName];
        if (row.length >= 9) {
          s.graveyard.push(def.id);
          this._addLog(side, def.name, "戰場該排已滿（上限 9 名），卡牌直接進入墓場。");
        } else {
          const unit = createUnitInstance(def.id, side);
          const idx = (insertIndex !== null && insertIndex >= 0 && insertIndex <= row.length) ? insertIndex : row.length;
          row.splice(idx, 0, unit);

          // Formation check
          if (unit.keywords.includes("formation")) {
            if (rowName === "melee") {
              unit.zeal = true;
              unit.orderCooldown = 0;
              if (!unit.orderAbilityId) this.boostUnit(unit.uid, 1, "列陣（近戰）");
            } else {
              this.grantArmor(unit.uid, 2);
              this.boostUnit(unit.uid, 1, "列陣（遠程）");
            }
          }

          // Deploy ability
          const rowMatches = def.row === "any" || def.row === rowName;
          if (rowMatches && unit.abilityId && unit.abilityId !== "none" && !unit.abilityId.endsWith("_deathwish") && !unit.abilityId.endsWith("_engine")) {
            this._resolveAbility(unit.abilityId, side, unit, rowName, targetInfo);
          }

          // Reactive on unit played
          this._onCardPlayed(side, def);
          this._addLog(side, def.name, `部署於${rowName === "melee" ? "近戰排" : "遠程排"}`);
        }
      }

      this._endTurn(side);
      return true;
    }

    _onSpecialPlayed(side, def) {
      const isSpell = (def.tags || []).includes("法術");
      const isNature = (def.tags || []).includes("自然");
      // Leader Eileen recharge
      const ldr = this.state.sides[side].leader;
      if (isSpell && ldr.id === "ldr_eileen" && ldr.chargesLeft < ldr.charges) {
        ldr.chargesLeft += 1;
      }
      for (const u of this.getAllUnits(side)) {
        if (u.locked) continue;
        if (isSpell && u.abilityId === "as_archon_engine") this.boostUnit(u.uid, 2, u.name);
        if (isSpell && u.abilityId === "as_oracle_order" && u.orderCharges < 5) u.orderCharges += 1;
        if (isNature && u.abilityId === "vd_sapling_engine") this.boostUnit(u.uid, 1, u.name);
      }
    }

    _onCardPlayed(side, def) {
      const tags = def.tags || [];
      if (tags.includes("林精")) {
        for (const u of this.getAllUnits(side)) {
          if (!u.locked && u.abilityId === "vd_sapling_engine" && u.cardId !== def.id) {
            this.boostUnit(u.uid, 1, u.name);
          }
        }
      }
    }

    useOrder(side, unitUid, targetInfo = {}) {
      if (!this.state || this.state.phase !== "play") return false;
      if (this.state.mode !== "sandbox" && this.state.activeSide !== side) return false;
      const loc = this.findUnit(unitUid);
      if (!loc || loc.side !== side) return false;
      const u = loc.unit;
      if (u.locked || u.orderCharges <= 0 || u.orderCooldown > 0 || !u.orderAbilityId) return false;

      u.orderCharges -= 1;
      u.orderCooldown = u.maxCooldown;
      this._resolveAbility(u.orderAbilityId, side, u, loc.rowName, targetInfo);
      this._addLog(side, `${u.name}（指令）`, "發動場上指令技能");

      if (u.type === "stratagem" && u.orderCharges <= 0) {
        this.destroyUnit(u.uid);
      }
      this._emit("orderUsed", { side, unit: u });
      return true;
    }

    useLeader(side, targetInfo = {}) {
      if (!this.state || this.state.phase !== "play") return false;
      if (this.state.mode !== "sandbox" && this.state.activeSide !== side) return false;
      const ldr = this.state.sides[side].leader;
      if (ldr.chargesLeft <= 0) return false;

      ldr.chargesLeft -= 1;
      this._resolveAbility(ldr.id, side, null, "melee", targetInfo);
      this._addLog(side, `${ldr.name}（領袖）`, ldr.desc);
      this._emit("leaderUsed", { side, leader: ldr });
      return true;
    }

    passTurn(side) {
      if (!this.state || this.state.phase !== "play") return false;
      if (this.state.mode !== "sandbox" && this.state.activeSide !== side) return false;
      this.state.sides[side] && (this.state.passed[side] = true);
      this._addLog(side, "讓過（Pass）", `以 ${this.getTotalPower(side)} 戰力結束本回合出牌`);
      this._emit("playerPassed", { side });

      if (this.state.passed.player && this.state.passed.ai) {
        this._resolveRoundEnd();
      } else {
        this._endTurn(side, true);
      }
      return true;
    }

    _endTurn(actingSide, justPassed = false) {
      const opp = actingSide === "player" ? "ai" : "player";
      // Process end-of-turn ticks for actingSide
      this._tickEndOfTurn(actingSide);

      if (this.state.mode === "sandbox") {
        this.state.turnCount += 1;
        this._emit("turnChanged", this.state);
        return;
      }

      if (this.state.passed.player && this.state.passed.ai) {
        this._resolveRoundEnd();
        return;
      }

      // If opponent already passed, actingSide keeps playing (unless actingSide also passed)
      if (!this.state.passed[opp]) {
        this.state.activeSide = opp;
      } else if (justPassed) {
        this._resolveRoundEnd();
        return;
      }

      this.state.turnCount += 1;
      this._emit("turnChanged", this.state);
    }

    _tickEndOfTurn(side) {
      const opp = side === "player" ? "ai" : "player";
      const s = this.state.sides[side];

      // 1. Cooldowns & Unit End-of-Turn engines + Vitality / Bleeding
      for (const rowName of ["melee", "ranged"]) {
        const units = s.rows[rowName].slice();
        for (const u of units) {
          if (!this.findUnit(u.uid)) continue;
          if (u.orderCooldown > 0) u.orderCooldown -= 1;

          if (!u.locked) {
            if (u.abilityId === "ib_drummer_engine") {
              const row = s.rows[rowName];
              const idx = row.findIndex(x => x.uid === u.uid);
              if (idx !== -1 && idx + 1 < row.length) this.boostUnit(row[idx + 1].uid, 1, u.name);
            } else if (u.abilityId === "ib_trebuchet_engine" && rowName === "ranged") {
              const targets = this.state.sides[opp].rows.ranged.filter(x => x.type === "unit");
              if (targets.length > 0) {
                const t = targets[Math.floor(Math.random() * targets.length)];
                this.damageUnit(t.uid, 1);
              }
            } else if (u.abilityId === "vd_dryad_engine" && u.vitality > 0) {
              for (const adj of this.getAdjacentUnits(u.uid)) this.boostUnit(adj.uid, 1, u.name);
            } else if (u.abilityId === "fc_axeman_engine" && this.getDamagedEnemyCount(side) >= 2) {
              this.boostUnit(u.uid, 1, u.name);
            } else if (u.abilityId === "fc_ulfric_deploy" && u.power < u.basePower) {
              this.boostUnit(u.uid, 1, u.name);
            }
          }

          if (u.vitality > 0) {
            u.vitality -= 1;
            this.boostUnit(u.uid, 1, "活力");
          }
          if (u.bleeding > 0) {
            u.bleeding -= 1;
            this.damageUnit(u.uid, 1, false);
          }
        }
      }

      // 2. Row Weather Effects on actingSide's rows at start/end of their turn
      for (const rowName of ["melee", "ranged"]) {
        const eff = s.rowEffects[rowName];
        if (!eff || eff.turns <= 0) continue;
        const targets = s.rows[rowName].filter(u => u.type === "unit");
        if (targets.length > 0) {
          if (eff.type === "frost" || eff.type === "fog") {
            let maxP = -1;
            targets.forEach(u => { if (u.power > maxP) maxP = u.power; });
            const top = targets.filter(u => u.power === maxP);
            const pick = top[Math.floor(Math.random() * top.length)];
            this.damageUnit(pick.uid, 2);
          } else if (eff.type === "rain") {
            const shuffled = shuffle(targets).slice(0, 2);
            shuffled.forEach(t => this.damageUnit(t.uid, 1));
          }
        }
        eff.turns -= 1;
        if (eff.turns <= 0) s.rowEffects[rowName] = null;
      }
    }

    _resolveRoundEnd() {
      const pScore = this.getTotalPower("player");
      const aScore = this.getTotalPower("ai");
      let winner = "draw";
      if (pScore > aScore) {
        winner = "player";
        this.state.roundsWon.player += 1;
      } else if (aScore > pScore) {
        winner = "ai";
        this.state.roundsWon.ai += 1;
      } else {
        this.state.roundsWon.player += 1;
        this.state.roundsWon.ai += 1;
      }

      this.state.roundScores.push({
        round: this.state.round,
        player: pScore,
        ai: aScore,
        winner
      });

      this._addLog("system", `第 ${this.state.round} 回合結束`, `比數 ${pScore} : ${aScore}（${winner === "player" ? "我方勝" : winner === "ai" ? "敵方勝" : "平手各得一冠"}）`);

      // Check match end
      if (this.state.roundsWon.player >= 2 || this.state.roundsWon.ai >= 2 || this.state.round >= 3) {
        this.state.phase = "matchEnd";
        this._emit("matchEnded", this.state);
        return;
      }

      // Advance to next round
      this.state.round += 1;
      this.state.passed = { player: false, ai: false };
      this.state.activeSide = winner === "ai" ? "ai" : "player";

      // Clear board (except Resilience units, which reset to basePower and lose resilience)
      for (const side of ["player", "ai"]) {
        const s = this.state.sides[side];
        for (const r of ["melee", "ranged"]) {
          s.rowEffects[r] = null;
          const survivors = [];
          for (const u of s.rows[r]) {
            if (u.resilience && !u.locked) {
              u.power = u.basePower;
              u.resilience = false;
              u.vitality = 0;
              u.bleeding = 0;
              u.poison = 0;
              survivors.push(u);
            } else if (!u.doomed && u.type === "unit") {
              s.graveyard.push(u.cardId);
            }
          }
          s.rows[r] = survivors;
        }
      }

      // Draw 3 cards each
      this.drawCards("player", 3);
      this.drawCards("ai", 3);

      this.state.sides.player.mulligansLeft = 2;
      this.state.sides.player.mulliganDone = false;
      this.state.sides.ai.mulligansLeft = 2;
      this.state.sides.ai.mulliganDone = false;
      this.state.phase = "mulligan";

      this._emit("roundStarted", this.state);
    }

    // ==================== ABILITY RESOLVER ====================
    _resolveAbility(abilityId, side, sourceUnit, rowName, targetInfo = {}) {
      const opp = side === "player" ? "ai" : "player";
      const s = this.state.sides[side];
      const o = this.state.sides[opp];
      const tUid = targetInfo.targetUid || null;
      const tRow = targetInfo.targetRow || "melee";

      const pickRandomEnemy = () => {
        const all = this.getValidTargets(side, "target_enemy");
        return all.length ? all[Math.floor(Math.random() * all.length)] : null;
      };
      const pickRandomAlly = (excludeUid = null) => {
        const all = this.getAllUnits(side).filter(u => u.type === "unit" && u.uid !== excludeUid);
        return all.length ? all[Math.floor(Math.random() * all.length)].uid : null;
      };

      switch (abilityId) {
        // --- LEADERS ---
        case "ldr_aldric": {
          const u = tUid || pickRandomAlly();
          if (u) { this.boostUnit(u, 2, "大元帥指令"); this.grantArmor(u, 2); }
          break;
        }
        case "ldr_belissa": {
          const r1 = this.summonToken(side, "melee", "鐵衛新兵", 3, 1);
          this.summonToken(side, "melee", "鐵衛新兵", 3, 1);
          if (r1) {
            const loc = this.findUnit(r1.uid);
            if (loc && loc.index > 0) this.boostUnit(loc.row[loc.index - 1].uid, 1, "誓約之盾");
          }
          break;
        }
        case "ldr_nightveil": {
          const u = tUid || pickRandomEnemy();
          if (u) {
            const loc = this.findUnit(u);
            const hasNeg = loc && (loc.unit.bleeding > 0 || loc.unit.poison > 0 || loc.unit.locked);
            this.applyStatus(u, "poison", 1);
            if (hasNeg && this.findUnit(u)) this.damageUnit(u, 2);
          }
          break;
        }
        case "ldr_kalven": {
          const u = tUid || pickRandomEnemy();
          if (u) {
            const adj = this.getAdjacentUnits(u).map(x => x.uid);
            this.applyStatus(u, "lock", 1);
            this.applyStatus(u, "bleeding", 3);
            adj.forEach(auid => this.damageUnit(auid, 1));
          }
          break;
        }
        case "ldr_leya": {
          const u = tUid || pickRandomAlly();
          if (u) {
            const loc = this.findUnit(u);
            if (loc) {
              this.moveUnit(u);
              if (loc.side === side) this.applyStatus(u, "vitality", 2);
              else this.damageUnit(u, 2);
            }
          }
          break;
        }
        case "ldr_thorn": {
          // Boost all units in hand by +1 (represented via bonus token power or summoning buffed)
          this.summonToken(side, "ranged", "林精射手", 4 + Math.min(3, Math.floor(s.hand.length / 3)), 0);
          break;
        }
        case "ldr_mor": {
          const u = tUid || pickRandomAlly();
          if (u) {
            const loc = this.findUnit(u);
            if (loc && !loc.unit.locked && loc.unit.abilityId && loc.unit.abilityId.endsWith("_deathwish")) {
              this._resolveAbility(loc.unit.abilityId, side, loc.unit, loc.rowName, {});
              this.boostUnit(u, 2, "深淵巨口");
            } else {
              this.boostUnit(u, 3, "深淵巨口");
            }
          }
          break;
        }
        case "ldr_scourge": {
          this.applyRowEffect(opp, "melee", "fog", 2);
          this.applyRowEffect(opp, "ranged", "fog", 2);
          break;
        }
        case "ldr_helga": {
          const u = tUid || pickRandomEnemy();
          if (u) {
            const loc = this.findUnit(u);
            const dmg = (loc && loc.unit.power < loc.unit.basePower) ? 3 : 2;
            this.damageUnit(u, dmg);
          }
          break;
        }
        case "ldr_olaf": {
          const D = getData();
          const cands = s.graveyard.filter(cid => {
            const c = D.getCardById(cid);
            return c && c.type === "unit" && c.tier === "bronze" && c.provision <= 7;
          });
          if (cands.length > 0) {
            const cid = cands[Math.floor(Math.random() * cands.length)];
            const idx = s.graveyard.indexOf(cid);
            if (idx !== -1) s.graveyard.splice(idx, 1);
            const u = createUnitInstance(cid, side);
            if (u && s.rows.melee.length < 9) {
              u.resilience = true;
              s.rows.melee.push(u);
            }
          }
          break;
        }
        case "ldr_eileen": {
          const u = tUid || pickRandomAlly();
          if (u) { this.applyStatus(u, "shield", 1); this.boostUnit(u, 1, "秘法織星"); }
          break;
        }
        case "ldr_soren": {
          const D = getData();
          const idx = s.deck.findIndex(cid => {
            const c = D.getCardById(cid);
            return c && (c.tier === "gold" || (c.tags || []).includes("法術"));
          });
          if (idx !== -1 && s.hand.length < 10) {
            const [cid] = s.deck.splice(idx, 1);
            s.hand.push(cid);
            if (s.hand.length > 1) {
              const retIdx = Math.floor(Math.random() * (s.hand.length - 1));
              const [ret] = s.hand.splice(retIdx, 1);
              s.deck.push(ret);
              s.deck = shuffle(s.deck);
            }
          }
          break;
        }

        // --- STRATAGEMS ---
        case "strat_tactical": { const u = tUid || pickRandomAlly(); if (u) this.boostUnit(u, 5, "戰術優勢"); break; }
        case "strat_lantern": {
          this.getAllUnits(side).forEach(u => this.boostUnit(u.uid, 1, "晶壁魔燈"));
          this.summonToken(side, "melee", "秘法燈靈", 4, 0);
          break;
        }
        case "strat_bastion": { const u = tUid || pickRandomAlly(); if (u) { this.boostUnit(u, 3); this.grantArmor(u, 2); this.applyStatus(u, "veil", 1); } break; }
        case "strat_scroll": {
          const D = getData();
          const idx = s.deck.findIndex(cid => { const c = D.getCardById(cid); return c && c.tier === "gold"; });
          if (idx !== -1 && s.hand.length < 10) {
            const [cid] = s.deck.splice(idx, 1);
            s.hand.push(cid);
          } else {
            const u = pickRandomAlly();
            if (u) this.boostUnit(u, 3, "秘法卷軸");
          }
          break;
        }
        case "strat_venom": { const u = tUid || pickRandomEnemy(); if (u) { this.applyStatus(u, "poison", 1); this.applyStatus(u, "bleeding", 3); } break; }
        case "strat_warhorn": {
          const u = tUid || pickRandomAlly();
          if (u) {
            this.boostUnit(u, 2, "先鋒戰號");
            this.getAdjacentUnits(u).forEach(a => this.boostUnit(a.uid, 2, "先鋒戰號"));
          }
          break;
        }

        // --- IRONBOUND ---
        case "ib_reinhardt_deploy":
          s.rows[rowName].forEach(u => { if (u.uid !== sourceUnit.uid && u.type === "unit") { this.boostUnit(u.uid, 1); this.grantArmor(u.uid, 1); } });
          break;
        case "ib_valerius_order":
          this.getAdjacentUnits(sourceUnit.uid).forEach(a => { this.boostUnit(a.uid, 2); this.grantArmor(a.uid, 1); });
          break;
        case "ib_siege_deploy": { const u = tUid || pickRandomEnemy(); if (u) this.damageUnit(u, 3); break; }
        case "ib_siege_order": {
          const totalArm = this.getAllUnits(side).reduce((sum, u) => sum + u.armor, 0);
          const dmg = Math.min(5, Math.floor(totalArm / 2));
          const u = tUid || pickRandomEnemy();
          if (u && dmg > 0) this.damageUnit(u, dmg);
          break;
        }
        case "ib_banner_deploy": {
          s.rows[rowName].forEach(u => {
            if (u.uid !== sourceUnit.uid && (u.tags.includes("士兵") || u.tags.includes("騎士"))) this.boostUnit(u.uid, 1);
          });
          if (this.getAdjacentUnits(sourceUnit.uid).length === 2) this.boostUnit(sourceUnit.uid, 2);
          break;
        }
        case "ib_royal_order":
          s.rows[tRow].forEach(u => { if (u.type === "unit") { this.boostUnit(u.uid, 1); this.grantArmor(u.uid, 2); } });
          this.summonToken(side, tRow, "鐵衛新兵", 3, 1);
          break;
        case "ib_phalanx_deploy":
          if (this.getAdjacentUnits(sourceUnit.uid).length > 0) { this.boostUnit(sourceUnit.uid, 2); this.grantArmor(sourceUnit.uid, 1); }
          break;
        case "ib_crossbow_deploy": {
          const u = tUid || pickRandomEnemy();
          if (u) this.damageUnit(u, sourceUnit.armor > 0 ? 3 : 2);
          break;
        }
        case "ib_armorsmith_deploy": { const u = tUid || pickRandomAlly(sourceUnit.uid); if (u) { this.grantArmor(u, 3); this.boostUnit(u, 1); } break; }
        case "ib_ballista_order": { const u = tUid || pickRandomEnemy(); if (u) this.damageUnit(u, 2); break; }
        case "ib_shieldmaiden_deploy":
          this.getAdjacentUnits(sourceUnit.uid).forEach(a => this.grantArmor(a.uid, 2));
          break;
        case "ib_reinforce": { const u = tUid || pickRandomAlly(); if (u) { this.boostUnit(u, 4); this.grantArmor(u, 2); } break; }

        // --- SHADOW ---
        case "sh_morvath_deploy": {
          const u = tUid || pickRandomEnemy();
          if (u) {
            const adj = this.getAdjacentUnits(u).map(x => x.uid);
            this.applyStatus(u, "poison", 1);
            adj.forEach(auid => this.damageUnit(auid, 2));
          }
          break;
        }
        case "sh_vespera_deploy":
          o.rows[tRow].slice().forEach(u => { if (u.type === "unit") this.applyStatus(u.uid, "bleeding", 2); });
          break;
        case "sh_inquisitor_deploy": { const u = tUid || pickRandomEnemy(); if (u) { this.applyStatus(u, "lock", 1); this.damageUnit(u, 3); } break; }
        case "sh_mirage_deploy":
          this.summonToken(side, rowName === "melee" ? "ranged" : "melee", "影分身", 4, 0);
          break;
        case "sh_assassinate": {
          const u = tUid || pickRandomEnemy();
          if (u) {
            const isolated = this.getAdjacentUnits(u).length === 0;
            this.damageUnit(u, isolated ? 8 : 5);
          }
          break;
        }
        case "sh_fang_deploy":
        case "sh_chemist_order": { const u = tUid || pickRandomEnemy(); if (u) this.applyStatus(u, "poison", 1); break; }
        case "sh_ripper_deploy": { const u = tUid || pickRandomEnemy(); if (u) { this.damageUnit(u, 2); if (this.findUnit(u)) this.applyStatus(u, "bleeding", 2); } break; }
        case "sh_silencer_deploy": { const u = tUid || pickRandomEnemy(); if (u) this.applyStatus(u, "lock", 1); break; }
        case "sh_bleeder_deploy": { const u = tUid || pickRandomEnemy(); if (u) this.applyStatus(u, "bleeding", 4); break; }
        case "sh_executioner_deploy": {
          const u = tUid || pickRandomEnemy();
          if (u) {
            const loc = this.findUnit(u);
            const hasDot = loc && (loc.unit.bleeding > 0 || loc.unit.poison > 0);
            this.damageUnit(u, hasDot ? 4 : 1);
          }
          break;
        }
        case "sh_cloak": { const u = tUid || pickRandomAlly(); if (u) { this.boostUnit(u, 3); this.applyStatus(u, "veil", 1); } break; }
        case "sh_toxic_brew": { const u = tUid || pickRandomEnemy(); if (u) { this.damageUnit(u, 2); if (this.findUnit(u)) this.applyStatus(u, "poison", 1); } break; }

        // --- VERDANT ---
        case "vd_sylvia_deploy":
          s.rows[rowName].forEach(u => { if (u.uid !== sourceUnit.uid && u.type === "unit") this.applyStatus(u.uid, "vitality", 2); });
          this.getAdjacentUnits(sourceUnit.uid).forEach(a => this.boostUnit(a.uid, 2));
          break;
        case "vd_gale_deploy": {
          const u = tUid || pickRandomEnemy();
          if (u) { this.moveUnit(u); this.damageUnit(u, 3); }
          break;
        }
        case "vd_gale_order":
          o.rows.ranged.slice().forEach(u => this.damageUnit(u.uid, 1));
          break;
        case "vd_treant_deploy": this.applyStatus(sourceUnit.uid, "vitality", 3); break;
        case "vd_ambush_deploy":
          this.summonToken(side, rowName, "林精新兵", 2, 0);
          this.summonToken(side, rowName, "林精新兵", 2, 0);
          break;
        case "vd_nature_wrath": {
          const u = tUid || pickRandomEnemy();
          if (u) { this.damageUnit(u, 4); if (this.findUnit(u)) this.moveUnit(u); }
          const ally = pickRandomAlly();
          if (ally) this.applyStatus(ally, "vitality", 4);
          break;
        }
        case "vd_archer_deploy": { const u = tUid || pickRandomEnemy(); if (u) this.damageUnit(u, 2); break; }
        case "vd_mover_deploy": {
          const u = tUid || pickRandomAlly(sourceUnit.uid);
          if (u) {
            const loc = this.findUnit(u);
            if (loc) {
              this.moveUnit(u);
              if (loc.side === side) this.boostUnit(u, 2);
              else this.damageUnit(u, 2);
            }
          }
          break;
        }
        case "vd_healer_deploy": {
          const u = tUid || pickRandomAlly(sourceUnit.uid);
          if (u) {
            const loc = this.findUnit(u);
            if (loc && loc.unit.vitality > 0) this.boostUnit(u, 2);
            else this.applyStatus(u, "vitality", 4);
          }
          break;
        }
        case "vd_panther_deploy": {
          const cands = o.rows.melee.filter(u => u.type === "unit");
          const u = (tUid && cands.some(x => x.uid === tUid)) ? tUid : (cands[0] ? cands[0].uid : null);
          if (u) this.damageUnit(u, 3);
          break;
        }
        case "vd_wind_order":
          this.moveUnit(sourceUnit.uid);
          this.boostUnit(sourceUnit.uid, 2);
          break;
        case "vd_thorn_trap": {
          const u = tUid || pickRandomEnemy();
          if (u) {
            const loc = this.findUnit(u);
            if (loc && loc.rowName === "ranged") this.moveUnit(u, "melee");
            this.damageUnit(u, 3);
          }
          break;
        }
        case "vd_dew": { const u = tUid || pickRandomAlly(); if (u) { this.boostUnit(u, 2); this.applyStatus(u, "vitality", 4); } break; }
        case "vd_sentinel_deploy": this.applyStatus(sourceUnit.uid, "vitality", 1); break;

        // --- ABYSSAL ---
        case "ab_leviathan_deploy":
        case "ab_consume_deploy": {
          const u = tUid || pickRandomAlly(sourceUnit.uid);
          if (u) {
            const loc = this.findUnit(u);
            if (loc && loc.uid !== sourceUnit.uid) {
              const gain = loc.unit.power + (abilityId === "ab_leviathan_deploy" ? 2 : 0);
              this.destroyUnit(u, true);
              this.boostUnit(sourceUnit.uid, gain, "吞噬");
            }
          }
          break;
        }
        case "ab_siren_deploy": this.applyRowEffect(opp, tRow, "rain", 3); break;
        case "ab_king_deathwish":
          this.summonToken(side, rowName, "深海怨靈", 4, 0);
          this.summonToken(side, rowName, "深海怨靈", 4, 0);
          break;
        case "ab_kraken_deploy": {
          const targets = o.rows.melee.slice().filter(u => u.type === "unit");
          targets.forEach(t => {
            this.damageUnit(t.uid, 1);
            this.boostUnit(sourceUnit.uid, 1);
          });
          break;
        }
        case "ab_hag_deploy": {
          const u = tUid || pickRandomAlly(sourceUnit.uid);
          if (u) {
            const loc = this.findUnit(u);
            if (loc && !loc.unit.locked && loc.unit.abilityId && loc.unit.abilityId.endsWith("_deathwish")) {
              this._resolveAbility(loc.unit.abilityId, side, loc.unit, loc.rowName, {});
            }
            this.boostUnit(sourceUnit.uid, 2);
          }
          break;
        }
        case "ab_maelstrom":
          o.rows[tRow].slice().forEach(u => this.damageUnit(u.uid, 2));
          this.applyRowEffect(opp, tRow, "fog", 2);
          break;
        case "ab_larva_deathwish": {
          const r = Math.random() < 0.5 ? "melee" : "ranged";
          this.summonToken(side, r, "深淵幼蟲", 3, 0);
          this.summonToken(side, r, "深淵幼蟲", 3, 0);
          break;
        }
        case "ab_wraith_deathwish": { const u = pickRandomEnemy(); if (u) this.damageUnit(u, 4); break; }
        case "ab_foglet_deathwish": { const u = pickRandomAlly(); if (u) this.boostUnit(u, 4); break; }
        case "ab_harpy_deploy": {
          const u = tUid || pickRandomEnemy();
          if (u) this.damageUnit(u, 2);
          this.summonToken(side, "melee", "幼雛", 2, 0);
          break;
        }
        case "ab_frost_wave": this.applyRowEffect(opp, tRow, "frost", 3); break;
        case "ab_dark_ritual": {
          const u = tUid || pickRandomAlly();
          if (u) this.destroyUnit(u, true);
          this.getAllUnits(side).forEach(a => this.boostUnit(a.uid, 1));
          break;
        }

        // --- FROSTCROWN ---
        case "fc_bjorn_deploy": {
          const u = tUid || pickRandomEnemy();
          if (u) this.damageUnit(u, 3);
          if (this.getDamagedEnemyCount(side) >= 2) this.boostUnit(sourceUnit.uid, 4, "嗜血 2");
          break;
        }
        case "fc_freya_deploy":
        case "fc_medic_deploy": {
          const D = getData();
          const maxProv = abilityId === "fc_medic_deploy" ? 5 : 99;
          let cid = targetInfo.graveyardCardId;
          if (!cid) {
            const cands = s.graveyard.filter(id => { const c = D.getCardById(id); return c && c.type === "unit" && c.tier === "bronze" && c.provision <= maxProv; });
            cid = cands.length ? cands[0] : null;
          }
          if (cid) {
            const idx = s.graveyard.indexOf(cid);
            if (idx !== -1) s.graveyard.splice(idx, 1);
            const u = createUnitInstance(cid, side);
            if (u && s.rows.melee.length < 9) {
              s.rows.melee.push(u);
              if (u.abilityId && u.abilityId.endsWith("_deploy")) this._resolveAbility(u.abilityId, side, u, "melee", {});
            }
          }
          break;
        }
        case "fc_ulfric_deploy": this.damageUnit(sourceUnit.uid, 2, true); break;
        case "fc_harald_deploy":
          for (let i = 0; i < 5; i++) { const u = pickRandomEnemy(); if (u) this.damageUnit(u, 1); }
          break;
        case "fc_valkyrie_deploy": {
          const u = tUid || pickRandomEnemy();
          if (u) this.damageUnit(u, this.getDamagedEnemyCount(side) >= 3 ? 5 : 2);
          break;
        }
        case "fc_blood_eagle": {
          const u = tUid || pickRandomEnemy();
          let killed = false;
          if (u) {
            this.damageUnit(u, 3);
            if (!this.findUnit(u)) killed = true;
          }
          if (killed || this.getDamagedEnemyCount(side) >= 3) {
            const D = getData();
            const idx = s.deck.findIndex(id => { const c = D.getCardById(id); return c && c.tier === "bronze" && (c.tags || []).includes("戰士"); });
            if (idx !== -1 && s.rows.melee.length < 9) {
              const [cid] = s.deck.splice(idx, 1);
              const summoned = createUnitInstance(cid, side);
              if (summoned) s.rows.melee.push(summoned);
            }
          }
          break;
        }
        case "fc_berserker_deploy": {
          this.damageUnit(sourceUnit.uid, 1, true);
          const u = pickRandomEnemy();
          if (u) this.damageUnit(u, 3);
          break;
        }
        case "fc_raider_deploy": {
          const u = tUid || pickRandomEnemy();
          if (u) this.damageUnit(u, this.getDamagedEnemyCount(side) >= 1 ? 3 : 2);
          break;
        }
        case "fc_shield_maiden_deploy": {
          const u = tUid || pickRandomAlly(sourceUnit.uid);
          if (u) { this.boostUnit(u, 3); this.grantArmor(u, 2); }
          break;
        }
        case "fc_harpoon_deploy": {
          const u = tUid || pickRandomEnemy();
          if (u) {
            const loc = this.findUnit(u);
            this.damageUnit(u, (loc && loc.rowName === "melee") ? 3 : 2);
          }
          break;
        }
        case "fc_war_cry": {
          const u = tUid || pickRandomAlly();
          if (u) {
            const loc = this.findUnit(u);
            this.boostUnit(u, (loc && loc.unit.power < loc.unit.basePower) ? 5 : 3);
          }
          break;
        }
        case "fc_skirmish": { const u = tUid || pickRandomEnemy(); if (u) this.damageUnit(u, 4); break; }

        // --- ASTRAL ---
        case "as_celeste_deploy":
          s.rows[rowName].forEach(u => { if (u.uid !== sourceUnit.uid && u.type === "unit") this.applyStatus(u.uid, "shield", 1); });
          break;
        case "as_celeste_order": { const u = tUid || pickRandomEnemy(); if (u) this.damageUnit(u, 3); break; }
        case "as_chronos_deploy": {
          const D = getData();
          const idx = s.deck.findIndex(id => { const c = D.getCardById(id); return c && c.type === "special" && c.tier === "bronze"; });
          if (idx !== -1) {
            const [cid] = s.deck.splice(idx, 1);
            const sp = D.getCardById(cid);
            if (sp) {
              this._resolveAbility(sp.abilityId, side, null, "melee", {});
              s.graveyard.push(cid);
              this._onSpecialPlayed(side, sp);
            }
          }
          break;
        }
        case "as_aegis_deploy":
          this.getAdjacentUnits(sourceUnit.uid).forEach(a => this.applyStatus(a.uid, "shield", 1));
          break;
        case "as_oracle_order": { const u = tUid || pickRandomAlly(); if (u) this.boostUnit(u, 2); break; }
        case "as_nova": {
          const list = o.rows[tRow].slice().filter(u => u.type === "unit");
          const dmg = list.length >= 4 ? 3 : 2;
          list.forEach(u => this.damageUnit(u.uid, dmg));
          break;
        }
        case "as_battlemage_deploy": { const u = tUid || pickRandomEnemy(); if (u) this.damageUnit(u, 2); break; }
        case "as_charger_deploy": { const u = tUid || pickRandomAlly(sourceUnit.uid); if (u) { this.applyStatus(u, "shield", 1); this.boostUnit(u, 1); } break; }
        case "as_scribe_order": { const u = tUid || pickRandomEnemy(); if (u) this.damageUnit(u, 2); break; }
        case "as_prism_deploy":
          if (this.getAdjacentUnits(sourceUnit.uid).some(a => a.shield)) this.boostUnit(sourceUnit.uid, 3);
          break;
        case "as_bolt": { const u = tUid || pickRandomEnemy(); if (u) this.damageUnit(u, 4); break; }
        case "as_aegis_spell": { const u = tUid || pickRandomAlly(); if (u) { this.boostUnit(u, 3); this.applyStatus(u, "shield", 1); } break; }
        case "as_dispel": {
          const u = tUid || pickRandomEnemy();
          if (u) {
            const loc = this.findUnit(u);
            if (loc) {
              this.applyStatus(u, "purify", 1);
              if (loc.side === side) this.boostUnit(u, 2);
              else this.damageUnit(u, 2);
            }
          }
          break;
        }

        // --- NEUTRAL ---
        case "neu_wanderer_deploy": {
          const u = tUid || pickRandomEnemy();
          if (u) {
            const loc = this.findUnit(u);
            if (loc && loc.unit.power >= 9) this.destroyUnit(u);
          }
          break;
        }
        case "neu_igni": {
          const all = [...this.getAllUnits("player"), ...this.getAllUnits("ai")].filter(u => u.type === "unit");
          if (all.length > 0) {
            const maxP = Math.max(...all.map(u => u.power));
            if (maxP > 0) all.filter(u => u.power === maxP).forEach(u => this.destroyUnit(u.uid));
          }
          break;
        }
        case "neu_royal_decree": {
          const D = getData();
          let bestIdx = -1, bestProv = -1;
          s.deck.forEach((cid, i) => {
            const c = D.getCardById(cid);
            if (c && c.type === "unit" && c.provision > bestProv) { bestProv = c.provision; bestIdx = i; }
          });
          if (bestIdx !== -1) {
            const [cid] = s.deck.splice(bestIdx, 1);
            const u = createUnitInstance(cid, side);
            const targetR = (u.rowLock === "ranged") ? "ranged" : "melee";
            if (u && s.rows[targetR].length < 9) {
              s.rows[targetR].push(u);
              this.boostUnit(u.uid, 1);
              if (u.abilityId && u.abilityId !== "none" && !u.abilityId.endsWith("_deathwish") && !u.abilityId.endsWith("_engine")) {
                this._resolveAbility(u.abilityId, side, u, targetR, {});
              }
            }
          }
          break;
        }
        case "neu_horn": {
          const u = tUid || pickRandomAlly();
          if (u) {
            const loc = this.findUnit(u);
            if (loc) {
              const start = Math.max(0, loc.index - 2);
              const end = Math.min(loc.row.length - 1, loc.index + 2);
              for (let i = start; i <= end; i++) this.boostUnit(loc.row[i].uid, 2, "指揮官號角");
            }
          }
          break;
        }
        case "neu_matta_deploy":
          if (s.hand.length < 10 && o.hand.length < 10) {
            this.drawCards("player", 1);
            this.drawCards("ai", 1);
          } else {
            this.boostUnit(sourceUnit.uid, 3);
          }
          break;
        case "neu_triss_deploy": { const u = tUid || pickRandomEnemy(); if (u) this.damageUnit(u, 4); break; }
        case "neu_vesemir_deploy":
          this.getAllUnits(side).slice(0, 3).forEach(u => this.boostUnit(u.uid, 1));
          break;
        case "neu_clear_sky":
          s.rowEffects.melee = null;
          s.rowEffects.ranged = null;
          this.getAllUnits(side).forEach(u => { if (u.power < u.basePower) this.boostUnit(u.uid, 1); });
          break;
        case "neu_thunder": { const u = tUid || pickRandomAlly(); if (u) this.boostUnit(u, 5); break; }
        case "neu_swallow": { const u = tUid || pickRandomAlly(); if (u) { this.boostUnit(u, 4); this.applyStatus(u, "vitality", 2); } break; }
        case "neu_shackles": { const u = tUid || pickRandomEnemy(); if (u) { this.applyStatus(u, "lock", 1); this.damageUnit(u, 2); } break; }
        case "neu_spore": {
          const u = tUid || pickRandomEnemy();
          if (u) {
            const loc = this.findUnit(u);
            if (loc) { this.applyStatus(u, "purify", 1); loc.unit.power = loc.unit.basePower; }
          }
          break;
        }
        case "neu_lacerate":
          o.rows[tRow].slice().forEach(u => this.damageUnit(u.uid, 2));
          break;
        case "neu_squirrel_deploy":
          if (o.graveyard.length > 0) {
            o.graveyard.pop();
            this.boostUnit(sourceUnit.uid, 1);
          }
          break;
        case "neu_bard_deploy": { const u = tUid || pickRandomAlly(sourceUnit.uid); if (u) { this.boostUnit(u, 2); this.applyStatus(u, "vitality", 2); } break; }
      }
    }

    exportState() {
      return JSON.stringify(this.state);
    }

    importState(jsonStr) {
      const parsed = JSON.parse(jsonStr);
      if (parsed && parsed.sides && parsed.round) {
        this.state = parsed;
        return true;
      }
      return false;
    }
  }

  global.GwentEngine = new GwentEngine();
})(typeof window !== "undefined" ? window : globalThis);
