"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const gwentDir = path.resolve(__dirname, "..");

console.log("=== GWENT v3.3.1 Card Pool, Image Stability & Version Hygiene Test Suite ===");

// Load assets-data.js, image-loader.js, and gwent-data.js into a clean VM
const listeners = {};
const sandbox = {
  window: {},
  document: {
    documentElement: {},
    addEventListener(type, fn) {
      listeners[type] = listeners[type] || [];
      listeners[type].push(fn);
    },
    querySelectorAll: () => []
  },
  MutationObserver: class { observe() {} },
  sessionStorage: {
    _m: new Map(),
    setItem(k, v) { this._m.set(k, v); },
    getItem(k) { return this._m.get(k) || null; }
  },
  setTimeout: (fn) => { fn(); return 0; },
  console
};
sandbox.globalThis = sandbox;

vm.runInNewContext(fs.readFileSync(path.join(gwentDir, "js/assets-data.js"), "utf8"), sandbox);
vm.runInNewContext(fs.readFileSync(path.join(gwentDir, "js/image-loader.js"), "utf8"), sandbox);
vm.runInNewContext(fs.readFileSync(path.join(gwentDir, "data/gwent-data.js"), "utf8"), sandbox);

const ASSETS = sandbox.window.GWENT_ASSETS;
const IMG = sandbox.window.GwentImage;
const DATA = sandbox.window.GWENT_DATA;
const cards = Object.values(DATA.CARDS);

// Walk disk files (case-sensitive)
const diskFiles = new Set();
function walk(dir, rel = "") {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = rel ? `${rel}/${ent.name}` : ent.name;
    if (ent.isDirectory()) walk(path.join(dir, ent.name), r);
    else diskFiles.add(r);
  }
}
walk(gwentDir);

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  ✓ ${name}`);
}

// 1. Card Pool Audit Invariants
test("Card pool counts match exact v3.3.1 audit (201 defs, 25 leaders, 4 tokens, 9 variant groups)", () => {
  assert.strictEqual(cards.length, 201);
  const leaders = cards.filter(c => c.type === "leader");
  assert.strictEqual(leaders.length, 25);
  for (const f of ["realms", "nilfgaard", "monsters", "scoiatael", "skellige"]) {
    assert.strictEqual(leaders.filter(c => c.faction === f).length, 5, `${f} must have 5 leaders`);
  }
  const tokens = cards.filter(c => c.isToken);
  assert.deepStrictEqual(tokens.map(c => c.id).sort((a, b) => a - b), [21, 500, 514, 516]);
  for (const t of tokens) {
    assert.strictEqual(t.deckEligible, false, `Token ${t.id} must have deckEligible === false`);
  }
  const eligible = DATA.getDeckEligibleCards("skellige", "complete");
  for (const t of tokens) {
    assert.ok(!eligible.some(c => c.id === t.id), `Token ${t.id} must be excluded from eligible cards`);
  }
});

test("All 9 variant groups have zero double-counting (sum maxCopies === variantGroupMax)", () => {
  const groups = new Map();
  for (const c of cards) {
    if (!c.variantGroup) continue;
    if (!groups.has(c.variantGroup)) groups.set(c.variantGroup, []);
    groups.get(c.variantGroup).push(c);
  }
  assert.strictEqual(groups.size, 9);
  for (const [gk, list] of groups.entries()) {
    const sum = list.reduce((acc, c) => acc + (c.maxCopies || 1), 0);
    const max = list[0].variantGroupMax;
    assert.strictEqual(sum, max, `Variant group ${gk}: sum(${sum}) !== variantGroupMax(${max})`);
  }
});

test("Skellige purple seafarer shield is preserved in data, disk, HTML, and SW", () => {
  assert.strictEqual(DATA.FACTIONS.skellige.shield, "assets/factions/skellige_seafarer_shield.svg");
  assert.ok(diskFiles.has("assets/factions/skellige_seafarer_shield.svg"));
  const html = fs.readFileSync(path.join(gwentDir, "index.html"), "utf8");
  const sw = fs.readFileSync(path.join(gwentDir, "sw.js"), "utf8");
  assert.ok(html.includes("assets/factions/skellige_seafarer_shield.svg"));
  assert.ok(sw.includes("./assets/factions/skellige_seafarer_shield.svg"));
});

// 2. 100% Image Resolution & Valid Binary Headers
test("All 201 cards thumb & full images resolve cleanly (84x2 embedded + 117x2 valid disk WebP)", () => {
  let embThumb = 0, embFull = 0, diskThumb = 0, diskFull = 0;
  for (const c of cards) {
    const rawT = DATA.getCardThumb(c);
    const rawF = DATA.getCardFull(c);
    const resT = IMG.resolve(rawT);
    const resF = IMG.resolve(rawF);
    assert.ok(resT, `Card ${c.id} thumb empty`);
    assert.ok(resF, `Card ${c.id} full empty`);

    if (resT.startsWith("data:image/webp;base64,")) {
      embThumb++;
    } else {
      const clean = resT.split("?")[0];
      assert.ok(diskFiles.has(clean), `Missing disk thumb for card ${c.id}: ${clean}`);
      const buf = fs.readFileSync(path.join(gwentDir, clean));
      assert.strictEqual(buf.slice(0, 4).toString(), "RIFF", `Invalid RIFF header: ${clean}`);
      assert.strictEqual(buf.slice(8, 12).toString(), "WEBP", `Invalid WEBP header: ${clean}`);
      diskThumb++;
    }

    if (resF.startsWith("data:image/webp;base64,")) {
      embFull++;
    } else {
      const clean = resF.split("?")[0];
      assert.ok(diskFiles.has(clean), `Missing disk full for card ${c.id}: ${clean}`);
      const buf = fs.readFileSync(path.join(gwentDir, clean));
      assert.strictEqual(buf.slice(0, 4).toString(), "RIFF", `Invalid RIFF header: ${clean}`);
      assert.strictEqual(buf.slice(8, 12).toString(), "WEBP", `Invalid WEBP header: ${clean}`);
      diskFull++;
    }
  }
  assert.strictEqual(embThumb, 84);
  assert.strictEqual(embFull, 84);
  assert.strictEqual(diskThumb, 117);
  assert.strictEqual(diskFull, 117);
});

test("All faction shields, card backs, ability icons, row icons, and index.html data-src resolve cleanly", () => {
  const check = (p, label) => {
    const res = IMG.resolve(p);
    assert.ok(res, `Empty resolved path for ${label}`);
    if (!res.startsWith("data:")) {
      const clean = res.split("?")[0];
      assert.ok(diskFiles.has(clean), `Missing disk asset for ${label}: ${clean}`);
    }
  };
  for (const [k, f] of Object.entries(DATA.FACTIONS)) {
    check(f.shield, `faction.${k}.shield`);
    check(f.cardBack, `faction.${k}.cardBack`);
  }
  for (const [k, a] of Object.entries(DATA.ABILITIES)) {
    if (a.icon) check(a.icon, `ability.${k}.icon`);
  }
  for (const [k, r] of Object.entries(DATA.ROWS)) {
    if (r.icon) check(r.icon, `row.${k}.icon`);
  }
  const html = fs.readFileSync(path.join(gwentDir, "index.html"), "utf8");
  const matches = [...html.matchAll(/data-src="([^"]+)"/g)];
  assert.ok(matches.length >= 10);
  for (const m of matches) check(m[1], `index.html data-src=${m[1]}`);
});

// 3. GwentImage Resolver, Retry & Fallback Logic
test("GwentImage.resolve prioritizes embedded GWENT_ASSETS even when query string is present", () => {
  const withQuery = IMG.resolve("assets/cards/thumb/neutral_mysterious_elf.webp?v=3.3.1");
  assert.ok(withQuery.startsWith("data:image/webp;base64,"));
  assert.strictEqual(IMG.isEmbedded("assets/cards/full/neutral_mysterious_elf.webp?v=art.1"), true);
  assert.strictEqual(IMG.isEmbedded("assets/cards/full/skellige_532_arnjolf_the_patricide.webp?v=art.1"), false);
});

test("GwentImage.cardImgAttrs emits thumb fallback & instant backdrop for full images", () => {
  const arnjolf = DATA.getCardDef(532);
  const fullAttrs = IMG.cardImgAttrs(arnjolf, { size: "full", priority: "high", surface: "codex-viewer" });
  assert.ok(fullAttrs.includes('src="assets/cards/full/skellige_532_arnjolf_the_patricide.webp?v=art.1"'));
  assert.ok(fullAttrs.includes('data-gw-fallback="assets/cards/thumb/skellige_532_arnjolf_the_patricide.webp?v=art.1"'));
  assert.ok(fullAttrs.includes("background-image:url("));
  assert.ok(fullAttrs.includes('loading="eager"'));
  assert.ok(fullAttrs.includes('fetchpriority="high"'));
});

test("GwentImage error handler retries twice, downgrades Full->Thumb, then falls back to SVG and logs diagnostics", () => {
  IMG.clearFailures();
  const errListener = listeners.error[0];
  assert.strictEqual(typeof errListener, "function");

  const fakeImg = {
    tagName: "IMG",
    isConnected: true,
    alt: "阿尼約夫",
    dataset: {
      gwCanonical: "assets/cards/full/skellige_532_arnjolf_the_patricide.webp?v=art.1",
      gwFallback: "assets/cards/thumb/skellige_532_arnjolf_the_patricide.webp?v=art.1",
      gwCardId: "532",
      gwSurface: "codex-viewer",
      gwName: "阿尼約夫",
      gwFaction: "skellige"
    },
    _src: "assets/cards/full/skellige_532_arnjolf_the_patricide.webp?v=art.1",
    classList: { _s: new Set(), add(c) { this._s.add(c); } },
    closest: () => null,
    getAttribute(k) { return k === "src" ? this._src : null; },
    get src() { return this._src; },
    set src(v) { this._src = v; }
  };

  // Error 1 -> Retry 1
  errListener({ target: fakeImg });
  assert.ok(fakeImg.src.includes("gw_r=1"));
  // Error 2 -> Retry 2
  errListener({ target: fakeImg });
  assert.ok(fakeImg.src.includes("gw_r=2"));
  // Error 3 -> Tier-1 Fallback to Thumb
  errListener({ target: fakeImg });
  assert.strictEqual(fakeImg.src, "assets/cards/thumb/skellige_532_arnjolf_the_patricide.webp?v=art.1");
  assert.strictEqual(fakeImg.dataset.gwFallbackApplied, "thumb");
  // Error 4 -> Tier-2 Fallback to Heraldic SVG
  errListener({ target: fakeImg });
  assert.ok(fakeImg.src.startsWith("data:image/svg+xml;charset=utf-8,"));
  assert.strictEqual(fakeImg.dataset.gwFallbackApplied, "svg");

  const failures = IMG.getFailures();
  assert.strictEqual(failures.length, 4);
  assert.strictEqual(failures[2].status, "fallback_thumb");
  assert.strictEqual(failures[3].status, "fallback_svg");
  IMG.clearFailures();
});

// 4. Static Hygiene & Version Unification Checks
test("Zero unresolved raw card image template tags or lazy-loaded hand/board images remain", () => {
  const uiJs = fs.readFileSync(path.join(gwentDir, "js/ui.js"), "utf8");
  const codexJs = fs.readFileSync(path.join(gwentDir, "js/card-codex.js"), "utf8");
  const mobileJs = fs.readFileSync(path.join(gwentDir, "js/mobile-ui.js"), "utf8");
  const effectsJs = fs.readFileSync(path.join(gwentDir, "js/effects.js"), "utf8");

  assert.ok(!uiJs.includes('src="${DATA.getCardThumb('), "ui.js still has raw DATA.getCardThumb src");
  assert.ok(!uiJs.includes('src="${item.fullUrl}"'), "ui.js still has raw item.fullUrl src");
  assert.ok(!codexJs.includes('src="${item.thumbUrl}"'), "card-codex.js still has raw item.thumbUrl src");
  assert.ok(!codexJs.includes('src="${item.fullUrl}"'), "card-codex.js still has raw item.fullUrl src");
  assert.ok(!mobileJs.includes('src="${DATA.getCardThumb('), "mobile-ui.js still has raw DATA.getCardThumb src");
  assert.ok(!effectsJs.includes('src="${DATA.getCardThumb('), "effects.js still has raw DATA.getCardThumb src");
  assert.ok(!/class="board-card-img"[^>]*loading="lazy"/.test(uiJs), "Battlefield card must not be lazy-loaded");
  assert.ok(!/class="hand-card-img"[^>]*loading="lazy"/.test(uiJs), "Hand card must not be lazy-loaded");
});

test("Version strings unified to v3.3.1 across HTML, Codex, Data, Manifest, and SW", () => {
  const html = fs.readFileSync(path.join(gwentDir, "index.html"), "utf8");
  const codexJs = fs.readFileSync(path.join(gwentDir, "js/card-codex.js"), "utf8");
  const manifest = JSON.parse(fs.readFileSync(path.join(gwentDir, "manifest.webmanifest"), "utf8"));
  const sw = fs.readFileSync(path.join(gwentDir, "sw.js"), "utf8");

  assert.strictEqual(DATA.APP_VERSION, "3.3.1");
  assert.strictEqual(DATA.RULESET_VERSION, "3.3.1-legendary");
  assert.ok(html.includes("GWENT v3.3.1"));
  assert.ok(!html.includes("?v=3.3.0"), "index.html must not contain stale ?v=3.3.0 query params");
  assert.ok(html.includes('src="js/image-loader.js?v=3.3.1"'));
  assert.ok(codexJs.includes("GWENT v3.3.1 完整卡牌圖鑑"));
  assert.ok(!codexJs.includes("GWENT 3.0 完整卡牌圖鑑"), "Stale GWENT 3.0 codex title still present");
  assert.ok(manifest.name.includes("v3.3.1"));
  assert.ok(manifest.short_name.includes("v3.3.1"));
  assert.ok(sw.includes('const CORE_CACHE = "gwent-core-v3.3.1"'));
  assert.ok(sw.includes('const IMG_CACHE = "gwent-img-v3.3.1"'));
  assert.ok(sw.includes("./js/image-loader.js?v=3.3.1"));
  // Verify install listener does not auto-skipWaiting
  const installBlock = sw.slice(sw.indexOf('addEventListener("install"'), sw.indexOf('addEventListener("activate"'));
  assert.ok(!installBlock.includes("self.skipWaiting()"), "SW must never force skipWaiting() during install");
});

console.log(`\n=== ALL ${passed} v3.3.1 STABILITY & AUDIT TESTS PASSED! ===`);
