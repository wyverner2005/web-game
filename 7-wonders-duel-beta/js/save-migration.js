/**
 * 7 Wonders Duel — Save Schema Versioning & Non-Destructive Migration Engine
 * Ensures both localStorage and Firebase cloud saves run the exact same migration flow,
 * updating static card/wonder/decree/leader definitions by ID while preserving all dynamic match state.
 */
(function (global) {
  const BACKUP_KEY = '7wd_migration_backup_v1';
  const MAX_BACKUPS = 3;

  function getVersionInfo() {
    return global.DUEL_VERSION || {
      BUILD_VERSION: '3.0.0-gt-pwa.1',
      SAVE_SCHEMA_VERSION: 2,
      RULES_VERSION: '2026.12.10-agora-v2-audit',
      CARD_DATA_VERSION: '2026.12.10-194cards-v1'
    };
  }

  function cloneValue(val) {
    return val === undefined ? undefined : JSON.parse(JSON.stringify(val));
  }

  function backupBeforeMigration(raw, reason) {
    if (typeof localStorage === 'undefined' || !raw) return false;
    try {
      const existing = JSON.parse(localStorage.getItem(BACKUP_KEY) || '[]');
      const list = Array.isArray(existing) ? existing : [];
      list.unshift({
        backedUpAt: new Date().toISOString(),
        reason: reason || 'schema_migration',
        raw: typeof raw === 'string' ? raw : JSON.stringify(raw)
      });
      localStorage.setItem(BACKUP_KEY, JSON.stringify(list.slice(0, MAX_BACKUPS)));
      return true;
    } catch (_) {
      return false;
    }
  }

  function getMigrationBackups() {
    if (typeof localStorage === 'undefined') return [];
    try {
      const list = JSON.parse(localStorage.getItem(BACKUP_KEY) || '[]');
      return Array.isArray(list) ? list : [];
    } catch (_) {
      return [];
    }
  }

  function stampDuelState(state) {
    if (!state || typeof state !== 'object') return state;
    const v = getVersionInfo();
    state.saveSchemaVersion = v.SAVE_SCHEMA_VERSION;
    state.rulesVersion = v.RULES_VERSION;
    state.cardDataVersion = v.CARD_DATA_VERSION;
    state.buildVersion = v.BUILD_VERSION;
    return state;
  }

  function needsMigration(duel) {
    if (!duel || typeof duel !== 'object') return false;
    const v = getVersionInfo();
    return (
      (duel.saveSchemaVersion || 0) < v.SAVE_SCHEMA_VERSION ||
      duel.rulesVersion !== v.RULES_VERSION ||
      duel.cardDataVersion !== v.CARD_DATA_VERSION
    );
  }

  /**
   * Merge a static definition onto a saved entity while preserving dynamic properties.
   */
  function reconcileEntity(saved, staticDef, dynamicKeys, changes, pathLabel) {
    if (!saved || !staticDef) return saved;
    const next = cloneValue(staticDef);
    for (const k of dynamicKeys) {
      if (Object.prototype.hasOwnProperty.call(saved, k)) {
        next[k] = saved[k];
      }
    }
    // Preserve legally altered science symbol (Euclid -> 'scales' or Ptolemy -> copied symbol)
    if (saved.color === 'green' && saved.science && staticDef.science && saved.science !== staticDef.science) {
      next.science = saved.science;
    }
    // Preserve recruited leader fixed numeric cost (e.g. Theano cost: 'age' fixed at recruitment)
    if (staticDef.cost === 'age' && typeof saved.cost === 'number') {
      next.cost = saved.cost;
    }
    // Detect meaningful static diffs (cost, vp, shields, desc, ignoreCost, tradeMinus1, taxColor, etc.)
    const checkKeys = ['cost', 'vp', 'shields', 'coins', 'prod', 'discount', 'wild', 'chainIn', 'chainOut', 'extraTurn', 'ignoreCost', 'tradeMinus1', 'taxColor', 'taxWonder', 'wonderRebate', 'desc'];
    for (const ck of checkKeys) {
      const a = JSON.stringify(saved[ck] ?? null);
      const b = JSON.stringify(next[ck] ?? null);
      if (a !== b) {
        changes.push(`${pathLabel}.${saved.id}.${ck}: ${a} -> ${b}`);
      }
    }
    return next;
  }

  /**
   * Migrate a parsed duel save object using the live static registries.
   * registries: { cardsById, wondersById, leadersById, divinitiesById, decreesById, conspiraciesById, tokensById }
   */
  function migrateDuelSave(duel, registries, options = {}) {
    if (!duel || typeof duel !== 'object') {
      return { state: duel, migrated: false, changes: [], fromSchema: 0, toSchema: getVersionInfo().SAVE_SCHEMA_VERSION };
    }
    const v = getVersionInfo();
    const fromSchema = duel.saveSchemaVersion || 1;
    const fromRules = duel.rulesVersion || 'legacy-unversioned';
    const fromCardData = duel.cardDataVersion || 'legacy-unversioned';

    if (!needsMigration(duel) && !options.force) {
      return { state: duel, migrated: false, changes: [], fromSchema, toSchema: v.SAVE_SCHEMA_VERSION };
    }

    if (options.backupRaw) {
      backupBeforeMigration(options.backupRaw, `migrate_${fromSchema}_to_${v.SAVE_SCHEMA_VERSION}`);
    }

    const migratedState = cloneValue(duel);
    const changes = [];
    const {
      cardsById = new Map(),
      wondersById = new Map(),
      leadersById = new Map(),
      divinitiesById = new Map(),
      decreesById = new Map(),
      conspiraciesById = new Map(),
      tokensById = new Map()
    } = registries || {};

    const reconcileCard = (card, label) => {
      if (!card || !card.id) return card;
      if (card.senatorType) return card; // Senator cards are dynamically generated with section/age
      const def = cardsById.get(card.id);
      if (!def) return card;
      return reconcileEntity(card, def, ['age'], changes, label);
    };

    const reconcileWonder = (wonder, label) => {
      if (!wonder || !wonder.id) return wonder;
      const def = wondersById.get(wonder.id);
      if (!def) return wonder;
      const updated = reconcileEntity(wonder, def, ['built', 'builtCard'], changes, label);
      if (updated.builtCard) updated.builtCard = reconcileCard(updated.builtCard, `${label}.builtCard`);
      return updated;
    };

    const reconcileLeader = (leader, label) => {
      if (!leader || !leader.id) return leader;
      const def = leadersById.get(leader.id);
      if (!def) return leader;
      const dynamicKeys = (leader.theanoFixedCost || leader.fixedCost) ? ['cost', 'theanoFixedCost', 'fixedCost'] : [];
      return reconcileEntity(leader, def, dynamicKeys, changes, label);
    };

    const reconcileDivinity = (god, label) => {
      if (!god || !god.id || god.id === 'gate') return god;
      const def = divinitiesById.get(god.id);
      if (!def) return god;
      const updated = reconcileEntity(god, def, ['enkiTokens'], changes, label);
      if (Array.isArray(updated.enkiTokens)) {
        updated.enkiTokens = updated.enkiTokens.map(t => reconcileEntity(t, tokensById.get(t?.id), [], changes, `${label}.enkiTokens`));
      }
      return updated;
    };

    const reconcileConspiracy = (consp, label) => {
      if (!consp || !consp.id) return consp;
      const def = conspiraciesById.get(consp.id);
      if (!def) return consp;
      const updated = reconcileEntity(consp, def, ['prepared', 'triggered', 'preparationCard'], changes, label);
      if (updated.preparationCard) updated.preparationCard = reconcileCard(updated.preparationCard, `${label}.prepCard`);
      return updated;
    };

    const reconcileToken = (tok, label) => {
      if (!tok || !tok.id) return tok;
      const def = tokensById.get(tok.id);
      if (!def) return tok;
      return reconcileEntity(tok, def, [], changes, label);
    };

    const reconcileDecree = (dec, label) => {
      if (!dec || !dec.id) return dec;
      const def = decreesById.get(dec.id);
      if (!def) return dec;
      return reconcileEntity(dec, def, [], changes, label);
    };

    // 1. Pyramid slots (preserve uid, r, x, faceUp, taken, mythToken, offeringToken)
    if (Array.isArray(migratedState.pyramid)) {
      migratedState.pyramid.forEach((slot, i) => {
        if (slot?.card) slot.card = reconcileCard(slot.card, `pyramid[${i}]`);
      });
    }

    // 2. Players dynamic & owned entities
    if (Array.isArray(migratedState.players)) {
      migratedState.players.forEach((p, pIdx) => {
        if (!p) return;
        if (Array.isArray(p.cards)) p.cards = p.cards.map(c => reconcileCard(c, `p${pIdx}.cards`));
        if (Array.isArray(p.wonders)) p.wonders = p.wonders.map(w => reconcileWonder(w, `p${pIdx}.wonders`));
        if (Array.isArray(p.leaders)) p.leaders = p.leaders.map(l => reconcileLeader(l, `p${pIdx}.leaders`));
        if (Array.isArray(p.leaderPool)) p.leaderPool = p.leaderPool.map(l => reconcileLeader(l, `p${pIdx}.leaderPool`));
        if (Array.isArray(p.divinities)) p.divinities = p.divinities.map(g => reconcileDivinity(g, `p${pIdx}.divinities`));
        if (Array.isArray(p.conspiracies)) p.conspiracies = p.conspiracies.map(c => reconcileConspiracy(c, `p${pIdx}.conspiracies`));
        if (Array.isArray(p.tokens)) p.tokens = p.tokens.map(t => reconcileToken(t, `p${pIdx}.tokens`));
        if (typeof p.astarteCoins !== 'number') p.astarteCoins = 0;
        if (!Array.isArray(p.usedLeaderEffects)) p.usedLeaderEffects = [];
      });
    }

    // 3. Shared piles, tokens, Pantheon, Senate, Draft pools
    if (Array.isArray(migratedState.discardPile)) {
      migratedState.discardPile = migratedState.discardPile.map(c => reconcileCard(c, 'discardPile'));
    }
    if (Array.isArray(migratedState.unusedAgeCards)) {
      migratedState.unusedAgeCards = migratedState.unusedAgeCards.map(c => reconcileCard(c, 'unusedAgeCards'));
    }
    if (Array.isArray(migratedState.removedAgeCards)) {
      migratedState.removedAgeCards = migratedState.removedAgeCards.map(c => reconcileCard(c, 'removedAgeCards'));
    }
    if (Array.isArray(migratedState.unusedGuildCards)) {
      migratedState.unusedGuildCards = migratedState.unusedGuildCards.map(c => reconcileCard(c, 'unusedGuildCards'));
    }
    if (Array.isArray(migratedState.progressTokens)) {
      migratedState.progressTokens = migratedState.progressTokens.map(t => reconcileToken(t, 'progressTokens'));
    }
    if (Array.isArray(migratedState.unusedTokens)) {
      migratedState.unusedTokens = migratedState.unusedTokens.map(t => reconcileToken(t, 'unusedTokens'));
    }
    if (Array.isArray(migratedState.pantheonSlots)) {
      migratedState.pantheonSlots = migratedState.pantheonSlots.map((g, i) => g ? reconcileDivinity(g, `pantheonSlots[${i}]`) : null);
    }
    if (migratedState.divinityDecks && typeof migratedState.divinityDecks === 'object') {
      for (const [myth, list] of Object.entries(migratedState.divinityDecks)) {
        if (Array.isArray(list)) {
          migratedState.divinityDecks[myth] = list.map(g => reconcileDivinity(g, `divinityDecks.${myth}`));
        }
      }
    }
    if (Array.isArray(migratedState.senateChambers)) {
      migratedState.senateChambers.forEach((ch, idx) => {
        if (Array.isArray(ch?.decrees)) {
          ch.decrees = ch.decrees.map(d => reconcileDecree(d, `senateChambers[${idx}]`));
        }
      });
    }
    if (Array.isArray(migratedState.conspiracyDeck)) {
      migratedState.conspiracyDeck = migratedState.conspiracyDeck.map(c => reconcileConspiracy(c, 'conspiracyDeck'));
    }
    if (migratedState.draft && Array.isArray(migratedState.draft.pool)) {
      migratedState.draft.pool = migratedState.draft.pool.map(w => reconcileWonder(w, 'draft.pool'));
    }
    if (migratedState.leaderDraft && Array.isArray(migratedState.leaderDraft.pool)) {
      migratedState.leaderDraft.pool = migratedState.leaderDraft.pool.map(l => reconcileLeader(l, 'leaderDraft.pool'));
    }

    migratedState.migrationMeta = {
      migratedAt: new Date().toISOString(),
      fromSchema,
      fromRules,
      fromCardData,
      changesCount: changes.length
    };
    stampDuelState(migratedState);

    return {
      state: migratedState,
      migrated: true,
      changes,
      fromSchema,
      toSchema: v.SAVE_SCHEMA_VERSION
    };
  }

  global.DuelSaveMigration = {
    stampDuelState,
    needsMigration,
    migrateDuelSave,
    backupBeforeMigration,
    getMigrationBackups
  };
})(typeof window !== 'undefined' ? window : globalThis);
