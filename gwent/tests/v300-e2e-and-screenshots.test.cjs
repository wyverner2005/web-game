// GWENT v3.0 Complete Edition — Full E2E Regression, Migration, PWA & Screenshot Suite
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const url = process.env.GWENT_TEST_URL || "http://127.0.0.1:8453/gwent/";
const outDir = process.env.GWENT_SCREENSHOTS || path.resolve(__dirname, "../../deliverables_v300/screenshots");
fs.mkdirSync(outDir, { recursive: true });

async function shot(page, name) {
  const full = path.join(outDir, name);
  await page.screenshot({ path: full, fullPage: false });
  console.log("  [SHOT]", name);
}

async function seedAndResume(page, matchBuilderFn, arg) {
  const fixture = await page.evaluate(({ fnStr, arg }) => {
    const builder = eval(`(${fnStr})`);
    const state = builder(window.GWENT_DATA, window.GwentEngine, arg);
    return { version: 2, schemaVersion: 3, rulesetVersion: "3.0.0-complete", savedAt: Date.now(), state };
  }, { fnStr: matchBuilderFn.toString(), arg });

  await page.evaluate(({ fixture }) => {
    if (window.GwentUI) window.GwentUI.saveSnapshot = () => {};
    localStorage.setItem("gwent_saved_match_v2", JSON.stringify(fixture));
  }, { fixture });
  await page.reload({ waitUntil: "networkidle" });
  await page.locator("#btn-resume-match").waitFor({ state: "visible" });
  await page.locator("#btn-resume-match").click();
  await page.locator("#game-screen:not(.hidden)").waitFor({ state: "visible" });
  await page.waitForTimeout(350);
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  const errors = [];
  const failed404s = [];

  const attachGuards = (page) => {
    page.on("pageerror", err => errors.push(`PAGEERROR: ${err.message}`));
    page.on("console", msg => {
      if (msg.type() === "error") {
        const txt = msg.text();
        if (!/firebase|gstatic|googleapis|firestore|Failed to load resource.*net::ERR/i.test(txt)) {
          errors.push(`CONSOLE_ERROR: ${txt}`);
        }
      }
    });
    page.on("response", res => {
      const u = res.url();
      if (u.startsWith("http://127.0.0.1") && res.status() >= 400) {
        failed404s.push(`${res.status()} ${u}`);
      }
    });
  };

  // =========================================================================
  // 1. Desktop 1366x768: Complete Edition Home, Content Sets, 5 Factions,
  //    Deck Workshop, Card Codex 3.0 (Related Cards), Berserker & Kambi
  // =========================================================================
  console.log("1. Desktop 1366x768 Complete Edition Home, Factions, Workshop, Codex & Skellige Mechanics...");
  const ctxDesk = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const page = await ctxDesk.newPage();
  attachGuards(page);

  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);

  // Verify title & branding
  const bodyText = await page.textContent("body");
  assert.ok(bodyText.includes("COMPLETE EDITION") || bodyText.includes("完全版"), "Should display Complete Edition branding");
  assert.ok(bodyText.includes("v3.0"), "Should display v3.0 version");

  // Verify 5 factions present in Complete Edition (default)
  const factionBtns = page.locator("#player-faction-grid [data-player-faction]");
  assert.equal(await factionBtns.count(), 5, "Should render all 5 factions in Complete Edition");
  await shot(page, "01-complete-edition-home-desktop.png");

  // Test Content Set switching: classic -> 4 factions (no Skellige), complete -> 5 factions
  const classicBtn = page.locator('#content-set-bar [data-content-set="classic"]');
  await classicBtn.click();
  await page.waitForTimeout(150);
  assert.equal(await factionBtns.count(), 4, "Classic content set should only show 4 base factions");

  const completeBtn = page.locator('#content-set-bar [data-content-set="complete"]');
  await completeBtn.click();
  await page.waitForTimeout(150);
  assert.equal(await factionBtns.count(), 5, "Complete Edition should show all 5 factions");

  // Select Skellige faction & verify 2 leaders rendered
  await page.locator('#player-faction-grid [data-player-faction="skellige"]').click();
  await page.waitForTimeout(250);
  const skLeaders = page.locator("#player-leader-strip [data-setup-leader]");
  assert.equal(await skLeaders.count(), 2, "Skellige should have 2 leaders (Crach & King Bran)");
  await page.locator("#player-faction-grid").scrollIntoViewIfNeeded();
  await shot(page, "02-five-factions-selector.png");

  // Open Deck Workshop on Skellige Premade Deck
  await page.locator("#btn-open-workshop").click();
  await page.locator("#dw-btn-close").waitFor({ state: "visible" });
  await page.waitForTimeout(350);
  await shot(page, "03-skellige-premade-deck-workshop.png");

  // Edit deck in Deck Workshop: rename & save a custom deck
  await page.locator("#dw-deck-name").fill("史凱利傑狂戰實戰牌組");
  await page.locator("#dw-btn-save").click();
  await page.waitForTimeout(300);
  const customDecksCount = await page.evaluate(() => {
    const raw = localStorage.getItem("gwent_custom_decks_v3");
    if (!raw) return 0;
    const obj = JSON.parse(raw);
    return Array.isArray(obj) ? obj.length : Object.keys(obj).length;
  });
  assert.ok(customDecksCount >= 1, "Custom deck should be persisted in gwent_custom_decks_v3");
  await shot(page, "04-deck-workshop-custom-edit.png");

  // Close Deck Workshop
  await page.locator("#dw-btn-close").click();
  await page.waitForTimeout(250);

  // Open Card Codex 3.0 & verify 198 cards + Related Cards link jump (Kambi -> Hemdall)
  await page.locator("#btn-open-full-codex").click();
  await page.waitForTimeout(450);
  const totalCardsInData = await page.evaluate(() => Object.keys(window.GWENT_DATA.CARDS).length);
  assert.equal(totalCardsInData, 198, "Card database must have 198 canonical definitions");

  // Filter Codex to Skellige / search Kambi
  const searchInput = page.locator("#codex-search-input");
  if (await searchInput.count()) {
    await searchInput.fill("坎比");
    await page.waitForTimeout(300);
  }
  await shot(page, "05-card-codex-v3-skellige.png");

  // Click Kambi card to open viewer and test Related Card jump to Hemdall
  const kambiTile = page.locator(".codex-card-tile, .codex-item, .codex-card").first();
  if (await kambiTile.count()) {
    await kambiTile.click();
    await page.waitForTimeout(300);
    const relBtn = page.locator("[data-codex-related-id]").first();
    if (await relBtn.count()) {
      const relId = await relBtn.getAttribute("data-codex-related-id");
      assert.ok(relId && relId.length > 0, "Related card button should have card ID");
      await relBtn.click();
      await page.waitForTimeout(250);
      const viewerTxt = await page.locator("#codex-viewer-overlay").textContent();
      assert.ok(viewerTxt.includes("海姆達爾") || viewerTxt.includes("Hemdall"), "Related card jump should open Hemdall");
    }
    const backBtn = page.locator("#codex-viewer-back");
    if (await backBtn.isVisible()) await backBtn.click();
  }
  // Close Codex
  const codexClose = page.locator("#codex-btn-close");
  if (await codexClose.isVisible()) await codexClose.click();
  await page.waitForTimeout(250);

  // =========================================================================
  // 2. Berserker Transformation (Before & After Mardroeme) + Kambi -> Hemdall
  // =========================================================================
  console.log("2. Testing Berserker Before/After Transformation & Kambi/Hemdall + Skellige Storm...");
  await seedAndResume(page, (D, E) => {
    const byEn = (re) => Object.values(D.CARDS).find(c => re.test(c.nameEn));
    const m = E.createMatch("skellige", "monsters", "normal", { contentSet: "complete" });
    E.startRound1WithStarter(m, "player");
    let u = 900;
    const mk = (re, side) => {
      const def = byEn(re);
      return { uid: `v3_${u++}`, cardId: def.id, controller: side, originalOwner: side };
    };
    m.players.player.rows.close.cards.push(mk(/^Berserker$/i, "player"), mk(/^Cerys$/i, "player"));
    m.players.player.rows.ranged.cards.push(mk(/^Young Berserker$/i, "player"), mk(/^Young Berserker$/i, "player"));
    m.players.ai.rows.close.cards.push(mk(/^Fiend$/i, "ai"));
    m.players.ai.rows.ranged.cards.push(mk(/Crone.*Brewess|Brewess/i, "ai"));
    m.players.player.hand.unshift(mk(/^Mardroeme$/i, "player"));
    return m;
  });
  await shot(page, "06-berserker-before-transform.png");

  // Trigger Mardroeme on close row & ranged row to show transformed Vidkaarl & Young Vidkaarl
  await seedAndResume(page, (D, E) => {
    const byEn = (re) => Object.values(D.CARDS).find(c => re.test(c.nameEn));
    const m = E.createMatch("skellige", "monsters", "normal", { contentSet: "complete" });
    E.startRound1WithStarter(m, "player");
    let u = 950;
    const mk = (re, side) => {
      const def = byEn(re);
      return { uid: `v3_${u++}`, cardId: def.id, controller: side, originalOwner: side };
    };
    m.players.player.rows.close.cards.push(mk(/^Berserker$/i, "player"), mk(/^Cerys$/i, "player"));
    m.players.player.rows.ranged.cards.push(mk(/^Young Berserker$/i, "player"), mk(/^Young Berserker$/i, "player"));
    m.players.ai.rows.close.cards.push(mk(/^Fiend$/i, "ai"));
    m.players.ai.rows.ranged.cards.push(mk(/Crone.*Brewess|Brewess/i, "ai"));
    const mardClose = mk(/^Mardroeme$/i, "player");
    const mardRanged = mk(/^Mardroeme$/i, "player");
    m.players.player.hand.unshift(mardClose, mardRanged);
    E.playCard(m, "player", mardClose.uid, { targetRow: "close" });
    m.activeSide = "player";
    E.playCard(m, "player", mardRanged.uid, { targetRow: "ranged" });
    m.activeSide = "player";
    return m;
  });
  const transformedNames = await page.evaluate(() => {
    const D = window.GWENT_DATA;
    const st = JSON.parse(localStorage.getItem("gwent_saved_match_v2")).state;
    const closeNames = st.players.player.rows.close.cards.map(c => D.getCardDef(c.cardId).nameEn);
    const rangedNames = st.players.player.rows.ranged.cards.map(c => D.getCardDef(c.cardId).nameEn);
    return { closeNames, rangedNames };
  });
  assert.ok(transformedNames.closeNames.some(n => /Vidkaarl|Vildkaarl/i.test(n)), `Berserker must transform into Vidkaarl: ${JSON.stringify(transformedNames)}`);
  assert.ok(transformedNames.rangedNames.some(n => /Young.*Vidkaarl|Young.*Vildkaarl/i.test(n)), `Young Berserker must transform into Young Vidkaarl: ${JSON.stringify(transformedNames)}`);
  await shot(page, "07-berserker-after-transform.png");

  // Kambi -> Hemdall (Summon Avenger) + Skellige Storm
  await seedAndResume(page, (D, E) => {
    const byEn = (re) => Object.values(D.CARDS).find(c => re.test(c.nameEn));
    const m = E.createMatch("skellige", "nilfgaard", "normal", { contentSet: "complete" });
    E.startRound1WithStarter(m, "player");
    let u = 990;
    const mk = (re, side) => {
      const def = byEn(re);
      return { uid: `v3_${u++}`, cardId: def.id, controller: side, originalOwner: side };
    };
    m.players.player.rows.close.cards.push(mk(/^Kambi$/i, "player"), mk(/^Hemdall$/i, "player"));
    m.players.player.rows.ranged.cards.push(mk(/^Ermion$/i, "player"));
    m.players.ai.rows.ranged.cards.push(mk(/Black Infantry Archer/i, "ai"));
    m.players.ai.rows.siege.cards.push(mk(/Heavy Zerrikanian Fire Scorpion/i, "ai"));
    m.weather.storm = mk(/Skellige Storm/i, "player");
    return m;
  });
  await shot(page, "08-kambi-and-hemdall-avenger.png");

  // =========================================================================
  // 3. Legacy v2.5.4 Save Migration & Auto-Backup Test
  // =========================================================================
  console.log("3. Testing Legacy v2.5.4 Save Migration & Auto-Backup...");
  const migrationRes = await page.evaluate(() => {
    if (window.GwentUI) window.GwentUI.saveSnapshot = () => {};
    const E = window.GwentEngine;
    const m = E.createMatch("realms", "nilfgaard", "normal");
    E.startRound1WithStarter(m, "player");
    delete m.contentSet;
    const legacy = { version: 2, savedAt: Date.now() - 5000, state: m };
    localStorage.removeItem("gwent_saved_match_v2_backup");
    localStorage.setItem("gwent_saved_match_v2", JSON.stringify(legacy));
    return true;
  });
  assert.ok(migrationRes);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  const afterMig = await page.evaluate(() => ({
    backupExists: !!localStorage.getItem("gwent_saved_match_v2_backup"),
    current: JSON.parse(localStorage.getItem("gwent_saved_match_v2") || "{}"),
    resumeVisible: !document.getElementById("resume-match-card").classList.contains("hidden")
  }));
  assert.equal(afterMig.backupExists, true, "Legacy v2 save must be auto-backed up to gwent_saved_match_v2_backup");
  assert.equal(afterMig.current.schemaVersion, 3, "Migrated save must have schemaVersion 3");
  assert.equal(afterMig.resumeVisible, true, "Resume match card must remain available after migration");

  // =========================================================================
  // 4. Service Worker Registration & Cache Name Check
  // =========================================================================
  console.log("4. Verifying Service Worker v3.0.0 cache & precache manifest...");
  const swText = await page.evaluate(async () => {
    const r = await fetch("./sw.js");
    return r.text();
  });
  assert.ok(swText.includes("gwent-v3.0.0-complete-edition"), "sw.js must use gwent-v3.0.0-complete-edition cache");
  assert.ok(swText.includes("./js/deck-workshop.js"), "sw.js must precache deck-workshop.js");
  assert.ok(swText.includes("./css/workshop.css"), "sw.js must precache workshop.css");

  await ctxDesk.close();

  // =========================================================================
  // 5. Mobile 390x844 Compact Battlefield & PWA Standalone Mode
  // =========================================================================
  console.log("5. Testing Mobile 390x844 Compact Battlefield & PWA Standalone...");
  const ctxMob = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true
  });
  const mobPage = await ctxMob.newPage();
  attachGuards(mobPage);
  await mobPage.goto(url, { waitUntil: "networkidle" });
  await seedAndResume(mobPage, (D, E) => {
    const byEn = (re) => Object.values(D.CARDS).find(c => re.test(c.nameEn));
    const m = E.createMatch("skellige", "realms", "normal", { contentSet: "complete" });
    E.startRound1WithStarter(m, "player");
    let u = 1100;
    const mk = (re, side) => {
      const def = byEn(re);
      return { uid: `m3_${u++}`, cardId: def.id, controller: side, originalOwner: side };
    };
    m.players.player.rows.close.cards.push(
      mk(/^Cerys$/i, "player"),
      mk(/Shield Maiden/i, "player"),
      mk(/Shield Maiden/i, "player"),
      mk(/Shield Maiden/i, "player"),
      mk(/^Olaf$/i, "player")
    );
    m.players.player.rows.ranged.cards.push(mk(/^Ermion$/i, "player"), mk(/Young.*Vidkaarl|Young.*Vildkaarl/i, "player"));
    m.players.ai.rows.close.cards.push(mk(/Blue Stripes Commando/i, "ai"), mk(/^Geralt of Rivia$/i, "ai"));
    m.players.ai.rows.ranged.cards.push(mk(/Sheldon Skaggs/i, "ai"));
    m.weather.storm = mk(/Skellige Storm/i, "player");
    return m;
  });

  const mobMetrics = await mobPage.evaluate(() => {
    const bodyText = document.body.innerText;
    const hasGroupBanner = /×\d+\s*・\s*合計/.test(bodyText);
    const cards = Array.from(document.querySelectorAll(".board-card"));
    return {
      hasGroupBanner,
      cardCount: cards.length,
      compactActive: ["compact", "device-compact", "device"].includes(document.body.dataset.boardMode)
    };
  });
  assert.equal(mobMetrics.hasGroupBanner, false, "Must NEVER show redundant group count/total banners on board cards");
  assert.equal(mobMetrics.compactActive, true, "Mobile should default to Compact mode");
  await shot(mobPage, "09-mobile-compact-battlefield-390x844.png");

  // Simulate PWA standalone safe-area + 115% font size
  await mobPage.evaluate(() => {
    document.documentElement.classList.add("pwa-standalone");
    document.documentElement.style.setProperty("--font-scale", "1.15");
    document.documentElement.style.setProperty("--safe-top", "44px");
    document.documentElement.style.setProperty("--safe-bottom", "24px");
  });
  await mobPage.waitForTimeout(250);
  await shot(mobPage, "10-mobile-pwa-standalone-390x844.png");
  await ctxMob.close();

  // =========================================================================
  // 6. Desktop 1920x1080 Fullscreen
  // =========================================================================
  console.log("6. Testing Desktop 1920x1080 Fullscreen...");
  const ctxFull = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const fullPage = await ctxFull.newPage();
  attachGuards(fullPage);
  await fullPage.goto(url, { waitUntil: "networkidle" });
  await seedAndResume(fullPage, (D, E) => {
    const byEn = (re) => Object.values(D.CARDS).find(c => re.test(c.nameEn));
    const m = E.createMatch("skellige", "monsters", "hard", { contentSet: "complete" });
    E.startRound1WithStarter(m, "player");
    let u = 1200;
    const mk = (re, side) => {
      const def = byEn(re);
      return { uid: `f3_${u++}`, cardId: def.id, controller: side, originalOwner: side };
    };
    m.players.player.rows.close.cards.push(mk(/^Cerys$/i, "player"), mk(/Shield Maiden/i, "player"), mk(/Shield Maiden/i, "player"), mk(/Transformed Vildkaarl/i, "player"));
    m.players.player.rows.ranged.cards.push(mk(/^Ermion$/i, "player"), mk(/^Hjalmar$/i, "player"));
    m.players.player.rows.siege.cards.push(mk(/War Longship/i, "player"), mk(/War Longship/i, "player"));
    m.players.ai.rows.close.cards.push(mk(/^Imlerith$/i, "ai"), mk(/Ekimmara/i, "ai"), mk(/Fleder/i, "ai"));
    m.players.ai.rows.ranged.cards.push(mk(/^Toad$/i, "ai"), mk(/Darkness/i, "ai"));
    m.players.ai.rows.siege.cards.push(mk(/Behemoth/i, "ai"));
    return m;
  });
  await shot(fullPage, "11-desktop-fullscreen-1920x1080.png");
  await ctxFull.close();

  await browser.close();

  assert.deepEqual(failed404s, [], `Found HTTP 404/error asset requests: ${JSON.stringify(failed404s)}`);
  assert.deepEqual(errors, [], `Found console/page errors: ${JSON.stringify(errors)}`);
  console.log("=== ALL GWENT v3.0 E2E, MIGRATION, PWA & 11 SCREENSHOTS PASSED ===");
}

run().catch(err => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
