import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultSetupConfig } from '../js/state.js';
import { renderSetupScreen } from '../js/ui.js';
import { SOLO_SCENARIOS } from '../js/solo.js';

class FakeElement {
  constructor(attrs = {}, tag = 'div') {
    this.attrs = attrs;
    this.tag = tag;
    this.open = 'open' in attrs;
    this.dataset = Object.fromEntries(
      Object.entries(attrs)
        .filter(([k]) => k.startsWith('data-'))
        .map(([k, v]) => [k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase()), v])
    );
    this.events = {};
    this.nodes = [];
  }
  set innerHTML(html) {
    this.html = html;
    this.nodes = [...html.matchAll(/<(\w+)\b([^>]*)>/g)].map(([, tag, raw]) => {
      const attrs = Object.fromEntries(
        [...raw.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map(([, key, value]) => [key, value || ''])
      );
      return new FakeElement(attrs, tag);
    });
  }
  get innerHTML() { return this.html || ''; }
  querySelectorAll(selector) {
    return this.nodes.filter(n =>
      selector.startsWith('#') ? n.attrs.id === selector.slice(1)
        : selector.startsWith('[') ? selector.slice(1, -1) in n.attrs
        : n.tag === selector
    );
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  addEventListener(type, fn) { (this.events[type] ||= []).push(fn); }
  dispatch(type) { for (const fn of this.events[type] || []) fn({ currentTarget: this, target: this }); }
}

test('homepage omits quick preset buttons and collapses solo scenarios by default', () => {
  const container = new FakeElement();
  const cfg = defaultSetupConfig();
  let toggledState = null;
  let startedSolo = null;
  let startedMatch = false;
  let pickedCount = null;

  renderSetupScreen(container, cfg, null, {
    soloScenariosOpen: false,
    onSoloToggle: open => { toggledState = open; },
    onSeatCount: n => { pickedCount = n; },
    onSeatName() {},
    onSeatType() {},
    onSeatDiff() {},
    onStart: () => { startedMatch = true; },
    onStartSoloScenario: id => { startedSolo = id; },
    onOpenRules() {},
    onOpenHistory() {},
  });

  // Quick preset buttons shown in the removed row must not exist
  assert.equal(container.querySelectorAll('[data-preset]').length, 0);
  assert.doesNotMatch(container.innerHTML, /1 真人 vs 1 AI|雙人同機輪流|1 真人＋3 AI|2 真人＋2 AI|4 人同機輪流/);

  // Solo scenarios section is a collapsible <details> element, closed by default
  const soloDetails = container.querySelector('[data-solo-collapse]');
  assert.ok(soloDetails);
  assert.equal(soloDetails.tag, 'details');
  assert.equal(soloDetails.open, false);

  // All 5 solo scenarios remain launchable inside the collapsible drawer
  const soloBtns = container.querySelectorAll('[data-start-solo]');
  assert.equal(soloBtns.length, SOLO_SCENARIOS.length);
  soloBtns[0].dispatch('click');
  assert.equal(startedSolo, SOLO_SCENARIOS[0].id);

  // Toggling persists state via onSoloToggle
  soloDetails.open = true;
  soloDetails.dispatch('toggle');
  assert.equal(toggledState, true);

  // Core setup controls and cloud host slot remain functional
  container.querySelectorAll('[data-seat-count]')[2].dispatch('click');
  assert.equal(pickedCount, 4);
  container.querySelector('#btn-start-match').dispatch('click');
  assert.equal(startedMatch, true);
  assert.ok(container.querySelector('[data-cloud-host]'));
});

test('homepage preserves expanded solo scenarios state across re-renders', () => {
  const container = new FakeElement();
  renderSetupScreen(container, defaultSetupConfig(), null, {
    soloScenariosOpen: true,
    onSeatCount() {},
    onSeatName() {},
    onSeatType() {},
    onSeatDiff() {},
    onStart() {},
    onStartSoloScenario() {},
    onOpenRules() {},
    onOpenHistory() {},
  });

  const soloDetails = container.querySelector('[data-solo-collapse]');
  assert.ok(soloDetails);
  assert.equal(soloDetails.open, true);
});
