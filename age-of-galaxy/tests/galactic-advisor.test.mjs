import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { OFFICIAL_FACTIONS, UNIQUE_TECHS } from '../js/official.js';
import { FACTIONS } from '../js/data.js';
import { createMatchState, defaultSetupConfig } from '../js/state.js';
import { applyAction, getFactionById } from '../js/rules.js';
import { createSoloScenarioState, SOLO_SCENARIOS } from '../js/solo.js';
import {
  ADVISOR_VERSION,
  BASE_ADVISOR_WEIGHTS,
  FACTION_PROFILES,
  STRATEGIC_ARCHETYPES,
  getEffectiveWeights,
  generateTriples,
  generatePermutations3,
  evaluateCombination,
  analyzeOpeningHand,
  buildAdvisorContext,
  verifyAllFactionProfiles,
} from '../js/galactic-advisor.js';

test('all 45 official factions (40 base + 5 promo) have verified structured profiles', () => {
  const report = verifyAllFactionProfiles();
  assert.equal(report.ok, true);
  assert.equal(report.totalOfficial, 45);
  assert.equal(report.totalProfiles, 45);
  assert.deepEqual(report.missing, []);
  assert.deepEqual(report.extra, []);

  // Verify every single faction can be analyzed inside a 7-card hand without throwing
  const state = createMatchState(defaultSetupConfig());
  const allIds = OFFICIAL_FACTIONS.map(f => f.id);
  for (let i = 0; i < allIds.length; i += 7) {
    let slice = allIds.slice(i, i + 7);
    while (slice.length < 7) {
      const filler = allIds.find(id => !slice.includes(id));
      slice.push(filler);
    }
    const res = analyzeOpeningHand(state, 0, { handOverride: slice });
    assert.equal(res.totalCombinationsEvaluated, 35);
    assert.equal(res.totalPermutationsEvaluated, 210);
    assert.equal(res.recommendations.length, 3);
    assert(res.recommendations[0].compositeScore >= res.recommendations[1].compositeScore);
    assert(res.recommendations[1].compositeScore >= res.recommendations[2].compositeScore);
    for (const rec of res.recommendations) {
      assert.equal(rec.ids.length, 3);
      assert.equal(new Set(rec.ids).size, 3);
      assert(rec.ids.every(id => slice.includes(id)));
      assert.equal(rec.scoreLabel, '策略適配度');
      assert(rec.compositeScore >= 25 && rec.compositeScore <= 98);
      for (const barKey of ['tech', 'economy', 'military', 'synergy', 'colonize']) {
        assert(rec.bars[barKey] >= 0 && rec.bars[barKey] <= 100);
      }
      assert(rec.reasons.length >= 1);
      assert(rec.scoringSources.length >= 1);
      assert(rec.weaknesses.length >= 1);
      assert(rec.roadmap.length > 20);
    }
  }
});

test('7 distinct factions generate exactly 35 unique combinations and 210 recruitment orders', () => {
  const hand = ['zephrion', 'psykrio', 'jamaireh', 'cheiki', 'auralis', 'vlandeur', 'drorda'];
  const triples = generateTriples(hand);
  assert.equal(triples.length, 35);
  const keys = new Set(triples.map(t => [...t].sort().join('|')));
  assert.equal(keys.size, 35);

  const totalPerms = triples.reduce((sum, t) => sum + generatePermutations3(t).length, 0);
  assert.equal(totalPerms, 210);

  const state = createMatchState(defaultSetupConfig());
  state.players[0].hand = [...hand];
  const res = analyzeOpeningHand(state, 0);
  assert.equal(res.totalCombinationsEvaluated, 35);
  assert.equal(res.totalPermutationsEvaluated, 210);
  assert.equal(res.recommendations.length, 3);
});

test('scoring weights sum to 1.00 in both scenario mode and redistributed normal mode', () => {
  const soloW = getEffectiveWeights(true);
  const normalW = getEffectiveWeights(false);
  const sumSolo = Object.values(soloW).reduce((a, b) => a + b, 0);
  const sumNormal = Object.values(normalW).reduce((a, b) => a + b, 0);
  assert(Math.abs(sumSolo - 1.0) < 0.001, `solo weights sum=${sumSolo}`);
  assert(Math.abs(sumNormal - 1.0) < 0.002, `normal weights sum=${sumNormal}`);
  assert.equal(soloW.synergy, 0.30);
  assert.equal(soloW.endgame, 0.25);
  assert.equal(soloW.scenarioFit, 0.05);
  assert.equal(normalW.scenarioFit, 0);
  assert(normalW.synergy > BASE_ADVISOR_WEIGHTS.synergy);
});

test('recruitment order intelligence avoids Chief traps (Voicavus/Pholtar) and sequences Auralis before Vlandeur', () => {
  const state = createMatchState(defaultSetupConfig());
  const ctx = buildAdvisorContext(state, 0);

  const voicavusCombo = evaluateCombination(['voicavus', 'psykrio', 'zephrion'], ctx, ['voicavus', 'psykrio', 'zephrion']);
  assert.notEqual(voicavusCombo.chiefId, 'voicavus', 'Voicavus must not be picked as Chief when strong openers exist');

  const pholtarCombo = evaluateCombination(['pholtar', 'cheiki', 'vlandeur'], ctx, ['pholtar', 'cheiki', 'vlandeur']);
  assert.notEqual(pholtarCombo.chiefId, 'pholtar', 'Pholtar must not be picked as Chief when strong colonizer openers exist');

  const auralisCombo = evaluateCombination(['vlandeur', 'auralis', 'dhafizah'], ctx, ['vlandeur', 'auralis', 'dhafizah']);
  assert.equal(auralisCombo.chiefId, 'auralis', 'Auralis should lead before join-once influence granters to trigger +1 credit');
});

test('synergy engine rewards true combo loops and flags anti-synergies/bottlenecks', () => {
  const state = createMatchState(defaultSetupConfig());
  const ctx = buildAdvisorContext(state, 0);

  const highSyn = evaluateCombination(['zephrion', 'jamaireh', 'cheiki'], ctx, ['zephrion', 'jamaireh', 'cheiki']);
  const conflictMutant = evaluateCombination(['mutant', 'morosol', 'ujamba'], ctx, ['mutant', 'morosol', 'ujamba']);
  assert(highSyn.dimensions.synergy > conflictMutant.dimensions.synergy + 15,
    `Expected Zephrion+Jamaireh+Cheiki (${highSyn.dimensions.synergy}) >> Mutant+Morosol+Ujamba (${conflictMutant.dimensions.synergy})`);
  assert(conflictMutant.weaknesses.some(w => w.includes('變種群') && w.includes('0')), 'Must flag Mutant 0-industry conflict');

  const conflictDrorda = evaluateCombination(['drorda', 'gnox', 'scythe'], ctx, ['drorda', 'gnox', 'scythe']);
  assert(conflictDrorda.weaknesses.some(w => w.includes('德羅達') && w.includes('放棄佔領')), 'Must flag Drorda vs Conquer conflict');

  const noPowerExplorer = evaluateCombination(['celestavis', 'sojourner', 'vlandeur'], ctx, ['celestavis', 'sojourner', 'vlandeur']);
  assert(noPowerExplorer.weaknesses.some(w => w.includes('軍力')), 'Must warn about Power >= 1 requirement for exploring');

  const poweredExplorer = evaluateCombination(['celestavis', 'sojourner', 'drorda'], ctx, ['celestavis', 'sojourner', 'drorda']);
  assert(poweredExplorer.reasons.some(r => r.includes('軍力')), 'Must recognize Drorda unlocking exploration');
});

test('privacy boundary: advisor never reads hidden opponent hands, unrevealed systems, or hidden anomaly rewards', () => {
  const state = createMatchState(defaultSetupConfig());
  const baseline = JSON.stringify(analyzeOpeningHand(state, 0));

  // Mutate all hidden information that player 0 cannot legally observe
  state.players[1].hand = ['zephrion', 'psykrio', 'jamaireh', 'rt182', 'cheiki', 'tekhlifa', 'auralis'];
  for (const sys of state.systems) {
    if (!sys.revealed) {
      for (const pl of sys.planets) pl.type = 'volcanic';
      sys.planets.push({ id: 'fake_hidden', type: 'oceanic', x: 50, y: 50, reward: { prestige: 99 }, label: '+99', owner: null, level: 0 });
    }
    for (const an of sys.anomalies) {
      if (an.claimedBy === null) {
        an._hidden = { name: 'MUTATED_SECRET', reward: { prestige: 999 }, label: '+999' };
      }
    }
  }

  const afterHiddenMutation = JSON.stringify(analyzeOpeningHand(state, 0));
  assert.equal(afterHiddenMutation, baseline, 'Advisor output must be 100% invariant to hidden state mutations');
});

test('mulligan recommendations respect 0..3 discard cap and recalculate cleanly after redraw', () => {
  const state = createMatchState(defaultSetupConfig());
  const beforeHand = [...state.players[0].hand];
  const before = analyzeOpeningHand(state, 0);

  assert.equal(before.step, 'mulligan');
  assert(before.mulligan.discardIds.length >= 0 && before.mulligan.discardIds.length <= 3);
  assert(before.mulligan.discardIds.every(id => beforeHand.includes(id)));
  assert(before.mulligan.cards.length === 7);

  // Execute mulligan discarding 2 cards
  const toDiscard = beforeHand.slice(0, 2);
  const resAction = applyAction(state, { type: 'draft_mulligan', playerIdx: 0, discardIds: toDiscard });
  assert.equal(resAction.ok, true);

  const afterHand = [...state.players[0].hand];
  assert.equal(afterHand.length, 7);
  assert(toDiscard.every(id => !afterHand.includes(id)));

  const after = analyzeOpeningHand(state, 0);
  assert.equal(after.step, 'chief');
  assert.equal(after.totalCombinationsEvaluated, 35);
  assert.equal(after.totalPermutationsEvaluated, 210);
  for (const rec of after.recommendations) {
    assert(rec.ids.every(id => afterHand.includes(id)), 'All post-redraw recommendations must exist in the new hand');
    assert(rec.ids.every(id => !toDiscard.includes(id)), 'Discarded cards must never appear after redraw');
  }
});

test('all 5 official solo scenarios are handled accurately with explicit limitations where appropriate', () => {
  for (const sc of SOLO_SCENARIOS) {
    const s = createSoloScenarioState(sc.id);
    const res = analyzeOpeningHand(s, 0);
    assert(res.soloScenario && res.soloScenario.id === sc.id);
    assert(res.soloScenario.limitationNotice.length > 20, `${sc.id} must provide an honest limitation notice`);

    if (sc.id === 'interstellar_merchant' || sc.id === 'menace_swarm') {
      assert.equal(res.mode, 'solo_draft');
      assert.equal(res.canScoreCombos, true);
      assert.equal(res.totalCombinationsEvaluated, 15);
      assert.equal(res.totalPermutationsEvaluated, 30);
      assert.equal(res.recommendations.length, 3);
      const expectedChief = sc.id === 'interstellar_merchant' ? 'mobesus' : 'human';
      for (const rec of res.recommendations) {
        assert.equal(rec.chiefId, expectedChief, `${sc.id} must keep fixed Chief ${expectedChief}`);
        assert(rec.ids.every(id => [expectedChief, ...sc.hand].includes(id)));
      }
    } else {
      assert.equal(res.mode, 'solo_fixed');
      assert.equal(res.canScoreCombos, false);
      assert.equal(res.recommendations.length, 0, `${sc.id} must not fabricate fake combo scores`);
      assert(res.fixedAlliance.length >= 1);
      assert(res.soloScenario.r1ToR5Plan.length >= 3);
    }
  }
});

test('V1.1 concise strategic summary fields and P1 archetype colors are accurate and scannable', () => {
  assert.equal(ADVISOR_VERSION, '1.1.0');
  assert.equal(STRATEGIC_ARCHETYPES.tech.color, '#38bdf8');
  assert.equal(STRATEGIC_ARCHETYPES.industry.color, '#fb923c');
  assert.equal(STRATEGIC_ARCHETYPES.military.color, '#fb7185');
  assert.equal(STRATEGIC_ARCHETYPES.diplomacy.color, '#fde047');
  assert.equal(STRATEGIC_ARCHETYPES.culture.color, '#c084fc');
  assert.equal(STRATEGIC_ARCHETYPES.expansion.color, '#34d399');

  const state = createMatchState(defaultSetupConfig());
  const res = analyzeOpeningHand(state, 0);
  for (const rec of res.recommendations) {
    assert(rec.coreStrategy.length >= 16 && rec.coreStrategy.length <= 45, `coreStrategy length=${rec.coreStrategy.length}`);
    assert.equal(rec.rolePositions.length, 3);
    assert(rec.conciseReasons.length >= 1 && rec.conciseReasons.length <= 3);
    assert(rec.scoringTags.length >= 1 && rec.scoringTags.length <= 3);
    assert(rec.conciseWeaknesses.length >= 1 && rec.conciseWeaknesses.length <= 2);
    assert.equal(rec.timeline.length, 5);
    assert.deepEqual(rec.timeline.map(t => t.round), ['R1', 'R2', 'R3', 'R4', 'R5']);
  }
  for (const card of res.mulligan.cards) {
    assert(card.shortReason && card.shortReason.length <= 35, `shortReason=${card.shortReason}`);
  }
});

test('V1.1 Command Center: integrated mulligan pre-select, swipeable tabs, collapsed details, direct chief pick, and Codex return preservation', async () => {
  class Element {
    constructor(attrs = {}) {
      this.attrs = attrs;
      this.dataset = Object.fromEntries(
        Object.entries(attrs)
          .filter(([k]) => k.startsWith('data-'))
          .map(([k, v]) => [k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase()), v])
      );
      this.events = {};
      this.scrollTop = 0;
      this.nodes = [];
      const classes = new Set((attrs.class || '').split(' ').filter(Boolean));
      this.classList = {
        add: c => classes.add(c),
        remove: c => classes.delete(c),
        contains: c => classes.has(c),
        toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)),
      };
    }
    set innerHTML(html) {
      this.html = html;
      this.nodes = [...html.matchAll(/<(\w+)\b([^>]*)>/g)].map(([, tag, raw]) => {
        const attrs = Object.fromEntries([...raw.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map(([, key, value]) => [key, value || '']));
        const node = new Element(attrs);
        node.tag = tag;
        return node;
      });
    }
    get innerHTML() { return this.html || ''; }
    querySelectorAll(selector) {
      return this.nodes.filter(n =>
        selector.startsWith('#') ? n.attrs.id === selector.slice(1)
          : selector.startsWith('.') ? n.classList.contains(selector.slice(1))
            : selector.startsWith('[') ? selector.slice(1, -1) in n.attrs : false
      );
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
    addEventListener(type, fn) { (this.events[type] ||= []).push(fn); }
    click() { for (const fn of this.events.click || []) fn({ target: this, preventDefault() {}, stopPropagation() {} }); }
  }

  const elements = new Map();
  const doc = {
    body: new Element(),
    getElementById(id) { if (!elements.has(id)) elements.set(id, new Element({ id })); return elements.get(id); },
    querySelectorAll() { return []; },
    querySelector() { return null; },
  };
  const source = fs.readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  const bindings = {};
  for (const [, names, file] of source.matchAll(/import\s*\{([\s\S]*?)\}\s*from\s*'\.\/([\w-]+)\.js[^']*';/g)) {
    const mod = await import(new URL(`../js/${file}.js`, import.meta.url));
    for (const name of names.split(',').map(n => n.trim()).filter(Boolean)) {
      bindings[name] = mod[name];
    }
  }
  const scope = vm.createContext({
    ...bindings,
    Image: class {},
    document: doc,
    window: { addEventListener() {}, scrollTo() {} },
    setTimeout() {},
    clearTimeout() {},
    console,
    playTone() {},
  });
  vm.runInContext(source.replace(/import\s*\{[\s\S]*?\}\s*from\s*'[^']+';/g, ''), scope);
  vm.runInContext('renderApp = () => {}; scheduleAIIfNeeded = () => {}; showToast = () => {};', scope);
  scope.applyAction = applyAction;
  vm.runInContext('executeAndRefresh = action => applyAction(state, action).ok;', scope);

  const run = code => vm.runInContext(code, scope);
  const modal = doc.getElementById('detail-modal');
  scope.match = createMatchState(defaultSetupConfig());
  run('state = match; uiState.mulliganSelection = []; uiState.advisorOpen = false; uiState.advisorTab = 0; uiState.advisorView = "mulligan"; uiState.advisorDetailsOpen = false;');

  // 1. Default collapsed inside 7-card draft preview
  run('openDraftPreviewModal()');
  assert.equal(run('uiState.advisorOpen'), false);
  assert(modal.querySelector('#btn-toggle-draft-advisor'), 'Must render advisor entry button');
  assert.equal(modal.querySelector('.aog-advisor-modal'), null, 'Command Center must not auto-open');

  // 2. Open Command Center in Step 1/2 -> shows integrated 7-card checklist
  modal.querySelector('#btn-toggle-draft-advisor').click();
  assert.equal(run('uiState.advisorOpen'), true);
  assert(modal.querySelector('.aog-advisor-modal'), 'Must open independent Command Center modal');
  assert.equal(modal.querySelectorAll('[data-advisor-toggle-discard]').length, 7, 'Integrated list must include all 7 discard checkboxes');

  // 3. Apply suggested discards -> ONLY pre-selects, NEVER executes mulligan!
  modal.querySelector('#btn-advisor-apply-discards').click();
  assert.equal(scope.match.players[0].mulliganDone, false, 'Apply suggested discards must NOT execute redraw');
  const expectedDiscards = analyzeOpeningHand(scope.match, 0).mulligan.discardIds;
  assert.deepEqual(Array.from(run('uiState.mulliganSelection')), expectedDiscards);

  // Manually toggle first card if suggested was 0, ensuring >=1 selected for return test
  if (run('uiState.mulliganSelection.length') === 0) {
    modal.querySelectorAll('[data-advisor-toggle-discard]')[0].click();
  }
  const selCountBefore = run('uiState.mulliganSelection.length');

  // 4. Switch to 3-scheme combos preview in Step 1 -> verify tabs, swipe, collapsed details, Codex return
  modal.querySelectorAll('[data-advisor-view]').find(b => b.dataset.advisorView === 'combos').click();
  assert.equal(run('uiState.advisorTab'), 0, 'Default must show scheme 1');
  assert.equal(modal.querySelectorAll('.advisor-scheme-tab').length, 3, 'Must render 3 top scheme tabs');
  assert.equal(modal.querySelector('.advisor-details-body'), null, 'Detailed analysis must be collapsed by default');
  assert(modal.innerHTML.includes('策略適配度'), 'Must label score as 策略適配度');

  // Touch swipe left -> advances to Tab 1
  const swipeStage = modal.querySelector('#advisor-swipe-stage');
  swipeStage.events.touchstart[0]({ touches: [{ clientX: 260, clientY: 200 }] });
  swipeStage.events.touchend[0]({ changedTouches: [{ clientX: 120, clientY: 210 }] });
  assert.equal(run('uiState.advisorTab'), 1, 'Swipe left must switch to scheme 2');

  // Expand detailed analysis & scroll -> open Card Codex -> Back must preserve tab, details, scroll, and mulligan selection
  modal.querySelector('#btn-toggle-advisor-details').click();
  assert(modal.querySelector('.advisor-details-body'), 'Details should expand when toggled');
  modal.querySelector('.aog-modal-scroll').scrollTop = 240;
  modal.querySelectorAll('[data-advisor-faction]')[0].click();
  assert(modal.innerHTML.includes('返回戰略指揮室'));
  modal.querySelector('#btn-back-detail-modal').click();
  assert.equal(run('uiState.advisorTab'), 1, 'Codex return preserves active tab');
  assert.equal(modal.querySelector('.aog-modal-scroll').scrollTop, 240, 'Codex return preserves scroll position');
  assert.equal(run('uiState.mulliganSelection.length'), selCountBefore, 'Codex return preserves mulligan selection');

  // 5. Confirm mulligan directly from Command Center footer -> auto switches to Step 2/2 Chief recommendations!
  modal.querySelector('#btn-advisor-confirm-mulligan').click();
  assert.equal(scope.match.players[0].mulliganDone, true);
  assert.equal(run('uiState.advisorView'), 'combos');
  assert.equal(run('uiState.advisorTab'), 0);
  assert(modal.innerHTML.includes('步驟 2/2'), 'Must transition to Step 2/2 Chief selection');

  // 6. Direct Chief selection button opens official Card Codex confirmation -> confirming executes legal draft_pick
  const chiefBtn = modal.querySelector('[data-advisor-select-chief]');
  assert(chiefBtn, 'Step 2/2 must provide direct Select Chief button');
  const expectedChiefId = chiefBtn.dataset.advisorSelectChief;
  chiefBtn.click();
  assert(modal.innerHTML.includes('確認選定'), 'Direct Chief button must reuse official Card Codex confirm flow');
  const confirmActionBtn = modal.querySelectorAll('[data-modal-action]')[0];
  confirmActionBtn.click();
  assert.equal(scope.match.players[0].alliance[0], expectedChiefId, 'Confirming must legally pick the recommended Chief');
  assert.equal(scope.match.players[0].draftDone, true);

  // 7. Solo scenario advisor modal works for both draftable (Scenario 3) and fixed (Scenario 1)
  scope.solo3 = createSoloScenarioState('interstellar_merchant');
  run('state = solo3; openSoloAdvisorModal(0, { reset: true });');
  assert.equal(modal.querySelectorAll('.advisor-scheme-tab').length, 3);
  assert(modal.innerHTML.includes('評估限制'));

  scope.solo1 = createSoloScenarioState('jamaireh_great');
  run('state = solo1; openSoloAdvisorModal(0, { reset: true });');
  assert.equal(modal.querySelectorAll('.advisor-scheme-tab').length, 0);
  assert(modal.innerHTML.includes('固定陣營配置'));
});

test('cache busting and service worker versions are synchronized to v3-10', () => {
  const indexHtml = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const swJs = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const mainJs = fs.readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  assert(indexHtml.includes('styles.css?v=v3-10'));
  assert(indexHtml.includes('js/main.js?v=v3-10'));
  assert(indexHtml.includes('js/galactic-advisor.js?v=v3-10'));
  assert(indexHtml.includes('viewport-fit=cover'));
  assert(swJs.includes("cachePrefix + 'v3-10'"));
  assert(swJs.includes('skipWaiting'));
  assert(mainJs.includes("./galactic-advisor.js?v=v3-10"));
  assert(mainJs.includes("./ui.js?v=v3-10"));
});

