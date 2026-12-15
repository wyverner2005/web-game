// GWENT v2.5.2 Lightweight Battlefield — Automated Playwright QA & Screenshot Suite
// Usage: NODE_PATH=/path/to/node_modules GWENT_CHROMIUM=/usr/bin/chromium GWENT_TEST_URL=... GWENT_SCREENSHOTS=... node tests/battlefield-v252.test.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const url = process.env.GWENT_TEST_URL || "http://localhost:8452/gwent/";
const screenshots = process.env.GWENT_SCREENSHOTS || "";
const saveKey = "gwent_saved_match_v2";

async function currentMatch(page) {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key)).state, saveKey);
}

async function seedBattlefield(page, scenario = "standard") {
  const fixture = await page.evaluate(scen => {
    const D = window.GWENT_DATA;
    const E = window.GwentEngine;
    const match = E.createMatch("realms", "nilfgaard", "normal");
    E.startRound1WithStarter(match, "player");
    const cards = Object.values(D.CARDS);
    let uid = 500;
    const instance = (def, controller) => ({ uid: `c${uid++}`, cardId: def.id, controller, originalOwner: controller });
    const byAbility = (ability, row, test = () => true) => cards.find(def =>
      def.abilities.includes(ability) && (!row || def.row === row) && test(def));
    const plainUnit = (row) => cards.find(def => def.type === "unit" && !def.hero && !def.isToken && def.abilities.length === 0 && def.row === row);
    const add = (side, row, def) => {
      if (def) match.players[side].rows[row].cards.push(instance(def, side));
    };

    const bond = byAbility("bond", "close", def => def.strength >= 4);
    const hero = cards.find(def => def.hero && def.row === "close");
    const heroMedic = cards.find(def => def.hero && def.abilities.includes("medic")) || cards.find(def => def.hero && def.row === "ranged");
    const spy = byAbility("spy", "close", def => !def.hero);
    const medic = byAbility("medic", "ranged");
    const morale = byAbility("morale", "ranged");
    const muster = byAbility("muster", "close", def => !def.hero);
    const plainClose = plainUnit("close");
    const plainSiege = plainUnit("siege") || cards.find(def => def.row === "siege" && !def.hero && def.strength > 4);

    if (scen === "single") {
      add("player", "close", plainClose);
      match.weather.rain = instance(cards.find(def => def.weatherType === "rain"), "ai");
    } else if (scen === "crowded") {
      // 11 cards in player close row to verify horizontal scroll without wrap/shrinking
      for (let i = 0; i < 3; i++) add("player", "close", bond);
      add("player", "close", hero);
      add("player", "close", plainClose);
      for (let i = 0; i < 3; i++) add("player", "close", muster);
      add("player", "close", spy);
      add("player", "close", plainClose);
      add("player", "close", bond);
      add("ai", "close", spy);
      add("ai", "ranged", medic);
      add("ai", "siege", plainSiege);
      match.weather.rain = instance(cards.find(def => def.weatherType === "rain"), "ai");
      match.players.player.rows.close.hornCard = instance(byAbility("horn"), "player");
    } else {
      // Standard showcase: 5 cards in player close row (3x bond + 1 hero + 1 plain) + 2 in ranged + empty weathered siege!
      for (let i = 0; i < 3; i++) add("player", "close", bond);
      add("player", "close", hero);
      add("player", "close", plainClose);
      add("player", "ranged", medic);
      add("player", "ranged", morale);
      if (heroMedic) add("player", "ranged", heroMedic);
      // Player siege intentionally empty while rain is active to test empty weathered row!
      add("ai", "close", spy);
      add("ai", "close", bond);
      add("ai", "close", muster);
      add("ai", "close", muster);
      add("ai", "ranged", medic);
      add("ai", "ranged", morale);
      add("ai", "siege", plainSiege);
      match.weather.rain = instance(cards.find(def => def.weatherType === "rain"), "ai");
      match.weather.frost = instance(cards.find(def => def.weatherType === "frost"), "ai");
      match.players.player.rows.close.hornCard = instance(byAbility("horn"), "player");
      match.players.player.hand.unshift(instance(byAbility("decoy"), "player"));
      if (hero) match.players.player.hand.splice(1, 0, instance(hero, "player"));
    }
    return { version: 2, savedAt: Date.now(), state: match };
  }, scenario);

  await page.evaluate(({ key, fixture }) => {
    if (window.GwentUI) window.GwentUI.saveSnapshot = () => {};
    localStorage.setItem(key, JSON.stringify(fixture));
  }, { key: saveKey, fixture });
  await page.reload();
  await page.locator("#btn-resume-match").click();
  await page.locator(".board-card").first().waitFor();
}

async function setBoardPrefs(page, prefs) {
  await page.locator("#btn-open-settings").click();
  for (const [k, v] of Object.entries(prefs)) {
    const loc = page.locator(`[data-board-pref="${k}"]`);
    const tag = await loc.evaluate(el => el.tagName);
    const type = await loc.evaluate(el => el.type);
    if (type === "checkbox") {
      const checked = await loc.isChecked();
      if (checked !== Boolean(v)) await loc.click();
    } else if (type === "range") {
      await loc.fill(String(v));
      await loc.dispatchEvent("input");
      await loc.dispatchEvent("change");
    } else if (tag === "SELECT") {
      await loc.selectOption(String(v));
    }
  }
  await page.locator("#btn-save-close-settings").click();
}

async function assertLayout(page, mobile, viewport, safe) {
  const out = await page.evaluate(({ mobile, safe }) => {
    const rect = selector => {
      const node = document.querySelector(selector);
      const { top, bottom, left, right, height } = node.getBoundingClientRect();
      return { top, bottom, left, right, height };
    };
    const selectors = mobile
      ? ["#top-toolbar", "#ai-hud", ".tabletop-arena", "#player-hud", ".hand-zone", "#mobile-bottom-bar"]
      : ["#top-toolbar", ".tabletop-arena", ".hand-zone"];
    const boxes = selectors.map(rect);
    const rows = [
      ...["siege", "ranged", "close"].map(row => `.battle-row[data-side=ai][data-row=${row}]`),
      ".center-strip",
      ...["close", "ranged", "siege"].map(row => `.battle-row[data-side=player][data-row=${row}]`)
    ].map(rect);
    return {
      overlap: boxes.some((box, i) => i > 0 && box.top < boxes[i - 1].bottom - 1),
      rowOverlap: rows.some((box, i) => i > 0 && box.top < rows[i - 1].bottom - 1),
      clipped: boxes.some(box => box.height <= 0 || box.left < safe[3] - 1 ||
        box.right > innerWidth - safe[1] + 1 || box.top < safe[0] - 1 || box.bottom > innerHeight - safe[2] + 1),
      desktopThreeColumns: getComputedStyle(document.querySelector(".game-layout")).gridTemplateColumns.split(" ").length === 3,
      groupLabelCount: document.querySelectorAll(".board-group-label").length,
      boxes, rows
    };
  }, { mobile, safe });
  assert.equal(out.overlap, false, JSON.stringify({ viewport, out }));
  assert.equal(out.rowOverlap, false, JSON.stringify({ viewport, out }));
  assert.equal(out.clipped, false, JSON.stringify({ viewport, out }));
  assert.equal(out.groupLabelCount, 0, "Redundant .board-group-label must be completely removed");
  if (!mobile) assert.equal(out.desktopThreeColumns, true);
}

async function shot(page, name) {
  if (!screenshots) return;
  await page.locator("#app-toast").waitFor({ state: "hidden" }).catch(() => {});
  await page.waitForTimeout(150);
  fs.mkdirSync(screenshots, { recursive: true });
  await page.screenshot({ path: path.join(screenshots, `${name}.png`), animations: "disabled" });
}

async function assertFirebasePreferenceIsolation(browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  try {
    const page = await context.newPage();
    const fakeModules = {
      app: `export const getApps = () => []; export const initializeApp = () => ({});`,
      auth: `
        const auth = { currentUser: null };
        let authObserver;
        export const getAuth = () => auth;
        export class GoogleAuthProvider {}
        export const onAuthStateChanged = (auth, cb) => { authObserver = cb; cb(null); };
        export const getRedirectResult = async () => null;
        export const signInWithPopup = async () => {
          auth.currentUser = { uid: "qa-v252", displayName: "QA" };
          authObserver(auth.currentUser);
        };
      `,
      firestore: `
        export const getFirestore = () => ({});
        export const doc = (...path) => path.slice(1).join("/");
        export const serverTimestamp = () => 0;
        export const onSnapshot = (ref, _options, cb) => cb({ data: () => ({
          fx: { speed: "fast", quality: "off" }, fontScale: "0.9", boardMode: "classic", artOpacity: 60, weatherIntensity: "normal"
        }) });
        export const setDoc = async (ref, data) => { window.gwentTestFirebaseWrite = {ref, data}; };
      `
    };
    await page.route(/firebasejs\/11\.10\.0\/firebase-(app|auth|firestore)\.js$/, route => {
      const part = route.request().url().match(/firebase-(app|auth|firestore)\.js$/)[1];
      return route.fulfill({
        contentType: "application/javascript", headers: { "access-control-allow-origin": "*" }, body: fakeModules[part]
      });
    });
    await page.goto(url);
    await page.locator("#btn-open-settings-setup").click();
    await page.locator('[data-board-pref="mode"]').selectOption("tactical");
    await page.locator('[data-board-pref="artOpacity"]').fill("45");
    await page.locator('[data-board-pref="artOpacity"]').dispatchEvent("change");
    await page.locator('[data-board-pref="weatherIntensity"]').selectOption("off");
    await page.locator('[data-fs-opt="1.15"]').click();
    await page.locator('[data-quality="low"]').click();
    await page.locator("#btn-save-close-settings").click();
    await page.locator("#cloud-login-btn").click();
    await page.waitForFunction(() => document.querySelector("#cloud-status").textContent.includes("已就緒"));
    await page.locator("#cloud-login-btn").click();
    await page.locator("#cloud-resync-btn").click();
    await page.waitForFunction(() => Boolean(window.gwentTestFirebaseWrite));
    const verified = await page.evaluate(() => ({
      mode: document.body.dataset.boardMode,
      artOpacity: document.body.dataset.boardArtOpacity,
      weatherIntensity: document.body.dataset.boardWeatherIntensity,
      font: document.body.dataset.fontScale,
      quality: document.body.dataset.fxQuality,
      speed: document.body.dataset.fxSpeed,
      write: window.gwentTestFirebaseWrite
    }));
    assert.equal(verified.mode, "tactical");
    assert.equal(verified.artOpacity, "45");
    assert.equal(verified.weatherIntensity, "off");
    assert.equal(verified.font, "1.15");
    assert.equal(verified.quality, "low");
    assert.equal(verified.speed, "fast");
    assert.equal("boardMode" in verified.write.data || "artOpacity" in verified.write.data || "weatherIntensity" in verified.write.data, false);
    await page.reload();
    assert.equal(await page.locator("body").getAttribute("data-board-mode"), "tactical");
    assert.equal(await page.locator("body").getAttribute("data-board-art-opacity"), "45");
    assert.equal(await page.locator("body").getAttribute("data-board-weather-intensity"), "off");
    console.log("PASSED: Firebase preference isolation (v2.5.2 artOpacity, weatherIntensity, mode stay local)");
  } finally {
    await context.close();
  }
}

async function run() {
  const browser = await chromium.launch({
    executablePath: process.env.GWENT_CHROMIUM,
    args: ["--no-sandbox"]
  });
  try {
    await assertFirebasePreferenceIsolation(browser);

    // 1. Mobile 390x844 deep verification + primary screenshots
    {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 }, screen: { width: 390, height: 924 },
        isMobile: true, hasTouch: true, deviceScaleFactor: 2
      });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", e => { errors.push(e.message); console.error(e.stack); });

      await page.goto(url);
      // Verify single-card non-stretching & centering
      await seedBattlefield(page, "single");
      const singleMetrics = await page.evaluate(() => {
        const lane = document.querySelector("#lane-player-close");
        const card = lane.querySelector(".board-card");
        const lr = lane.getBoundingClientRect();
        const cr = card.getBoundingClientRect();
        const cs = getComputedStyle(card);
        const img = card.querySelector(".board-card-img");
        const imgs = getComputedStyle(img);
        return {
          display: cs.display,
          flexDirection: cs.flexDirection,
          flexGrow: cs.flexGrow,
          cardOpacity: parseFloat(cs.opacity),
          imgPosition: imgs.position,
          imgOpacity: parseFloat(imgs.opacity),
          width: cr.width,
          height: cr.height,
          laneWidth: lr.width,
          centerOffset: Math.abs((cr.left + cr.width / 2) - (lr.left + lr.width / 2)),
          hasAbilitiesEl: !!card.querySelector(".board-abilities")
        };
      });
      assert.equal(singleMetrics.display, "flex");
      assert.equal(singleMetrics.flexDirection, "column");
      assert.equal(singleMetrics.flexGrow, "0");
      assert.equal(singleMetrics.cardOpacity, 1);
      assert.equal(singleMetrics.imgPosition, "absolute");
      assert.ok(singleMetrics.imgOpacity >= 0.28 && singleMetrics.imgOpacity <= 0.32, `Expected ~0.30 img opacity, got ${singleMetrics.imgOpacity}`);
      assert.ok(singleMetrics.width >= 52 && singleMetrics.width <= 64, `Expected compact width 52-64px, got ${singleMetrics.width}`);
      assert.ok(singleMetrics.height >= 58 && singleMetrics.height <= 72, `Expected compact height 58-72px, got ${singleMetrics.height}`);
      assert.ok(singleMetrics.centerOffset < 10, `Single card should be centered, offset=${singleMetrics.centerOffset}`);
      assert.equal(singleMetrics.hasAbilitiesEl, false, "Plain unit must not render .board-abilities");
      console.log("PASSED: 390x844 single-card 3-layer stack, fixed size, centering & plain unit check", singleMetrics);

      // Standard 5-card row + weather + hero showcase
      await seedBattlefield(page, "standard");
      await assertLayout(page, true, [390, 844, "device-compact"], [0, 0, 0, 0]);

      // Verify 5 cards fit simultaneously in 390px lane!
      const fiveCardCheck = await page.evaluate(() => {
        const lane = document.querySelector("#lane-player-close");
        const lr = lane.getBoundingClientRect();
        const cards = [...lane.querySelectorAll(".board-card")];
        const visibleCount = cards.filter(c => {
          const r = c.getBoundingClientRect();
          return r.left >= lr.left - 1 && r.right <= lr.right + 1;
        }).length;
        const uids = cards.map(c => c.dataset.boardUid);
        const emptyWeatheredRow = document.querySelector('.battle-row[data-side="player"][data-row="siege"]');
        return {
          total: cards.length,
          visibleCount,
          uniqueUids: new Set(uids).size,
          weatheredEmptyVisible: emptyWeatheredRow.classList.contains("is-weathered") &&
            !!emptyWeatheredRow.querySelector(".board-weather-status") &&
            emptyWeatheredRow.getBoundingClientRect().height >= 36
        };
      });
      assert.equal(fiveCardCheck.total, 5);
      assert.equal(fiveCardCheck.visibleCount, 5, `All 5 cards must fit simultaneously on 390px! Got ${fiveCardCheck.visibleCount}`);
      assert.equal(fiveCardCheck.uniqueUids, 5, "Every card must retain an independent instance ID");
      assert.equal(fiveCardCheck.weatheredEmptyVisible, true, "Empty weathered row must remain visible with weather badge");
      console.log("PASSED: 390x844 5 cards fit simultaneously + independent instance IDs + empty weathered row", fiveCardCheck);

      // Screenshot: Mobile Compact (default) + assert zero overlap between power and ability tag
      await setBoardPrefs(page, { mode: "compact", artOpacity: 30, weatherIntensity: "low" });
      const overlapCount = await page.evaluate(() => {
        return [...document.querySelectorAll(".board-card")].filter(c => {
          const p = c.querySelector(".card-str-pill");
          const a = c.querySelector(".board-abilities");
          if (!p || !a) return false;
          return p.getBoundingClientRect().bottom > a.getBoundingClientRect().top + 1;
        }).length;
      });
      assert.equal(overlapCount, 0, "Power number must NEVER overlap ability label in Compact mode");
      await shot(page, "02-mobile-compact-390x844");

      // Screenshot: Weather & Hero focus (with artOpacity 35% & normal weather)
      await setBoardPrefs(page, { mode: "compact", artOpacity: 35, weatherIntensity: "normal" });
      await shot(page, "05-mobile-weather-hero-390x844");

      // Screenshot: Mobile Classic
      await setBoardPrefs(page, { mode: "classic" });
      await assertLayout(page, true, [390, 844, "classic"], [0, 0, 0, 0]);
      await shot(page, "01-mobile-classic-390x844");

      // Screenshot: Mobile Tactical + assert ultra-faint art opacity
      await setBoardPrefs(page, { mode: "tactical", artOpacity: 30, weatherIntensity: "low" });
      await assertLayout(page, true, [390, 844, "tactical"], [0, 0, 0, 0]);
      const tacOpacity = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector(".board-card-img")).opacity));
      assert.ok(tacOpacity <= 0.12, `Tactical card art must be ultra-faint (<=0.12), got ${tacOpacity}`);
      await shot(page, "03-mobile-tactical-390x844");

      // Test Card Codex ability summary on board card click (with groupSummary!)
      await setBoardPrefs(page, { mode: "compact" });
      const snapBeforeInspect = await currentMatch(page);
      await page.locator("#lane-player-close .board-card").first().click();
      const detail = page.locator("#codex-viewer-detail-pane");
      await detail.waitFor();
      const detailText = await detail.innerText();
      assert.match(detailText, /目前實際戰力/);
      assert.match(detailText, /同列群組/);
      assert.match(detailText, /緊密連結 ×3/);
      assert.match(detailText, /指揮號角 ×2/);
      await shot(page, "07-card-ability-summary-codex");
      await page.locator("#codex-viewer-back").click();
      assert.deepEqual(await currentMatch(page), snapBeforeInspect, "Inspection must be read-only");

      // Test Decoy legal target selection (non-hero only)
      const decoyUid = snapBeforeInspect.players.player.hand[0].uid;
      await page.locator(`.hand-card[data-hand-uid="${decoyUid}"]`).click();
      await page.locator("#mobile-card-sheet [data-ms-play]").click();
      assert.equal(await page.locator("#lane-player-close .target-card").count(), 4);
      assert.equal(await page.locator("#lane-player-close .is-hero.target-card").count(), 0);
      await page.locator("#lane-player-close .board-card").first().click();
      await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).state.players.player.rows.close.cards.some(c => c.isDecoy), saveKey);
      console.log("PASSED: Board card inspection (with group summary) + Decoy legal targeting");

      // Test 10+ cards crowded row horizontal scrolling
      await seedBattlefield(page, "crowded");
      await setBoardPrefs(page, { mode: "compact" });
      const crowdedCheck = await page.evaluate(() => {
        const lane = document.querySelector("#lane-player-close");
        const cards = [...lane.querySelectorAll(".board-card")];
        const rects = cards.map(c => c.getBoundingClientRect());
        const sameRow = rects.every(r => Math.abs(r.top - rects[0].top) < 2);
        const minW = Math.min(...rects.map(r => r.width));
        return {
          count: cards.length,
          scrollsHorizontally: lane.scrollWidth > lane.clientWidth,
          sameRow,
          minW
        };
      });
      assert.equal(crowdedCheck.count, 11);
      assert.equal(crowdedCheck.scrollsHorizontally, true);
      assert.equal(crowdedCheck.sameRow, true, "Crowded cards must not wrap across rows");
      assert.ok(crowdedCheck.minW >= 52, `Crowded cards must not shrink below readable size, got ${crowdedCheck.minW}`);
      await shot(page, "04-mobile-crowded-row-10cards");
      console.log("PASSED: 11-card crowded row horizontal scroll without wrap or shrinking", crowdedCheck);

      // Font scales 100%, 115%, 130% on 390x844
      for (const fsOpt of ["1", "1.15", "1.3"]) {
        await page.locator("#btn-open-settings").click();
        await page.locator(`[data-fs-opt="${fsOpt}"]`).click();
        await page.locator("#btn-save-close-settings").click();
        await assertLayout(page, true, [390, 844, `font-${fsOpt}`], [0, 0, 0, 0]);
      }
      assert.deepEqual(errors, []);
      await context.close();
    }

    // 2. Mobile 375x667 & 844x390 landscape with PWA standalone safe areas & 130% font
    for (const [width, height, safe, shotName] of [
      [375, 667, [47, 0, 34, 0], "09-mobile-375x667-pwa-130font"],
      [844, 390, [0, 47, 21, 47], "08-mobile-landscape-844x390-compact"]
    ]) {
      const context = await browser.newContext({
        viewport: { width, height }, screen: { width, height: height + 80 },
        isMobile: true, hasTouch: true, deviceScaleFactor: 2
      });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", e => { errors.push(e.message); console.error(e.stack); });
      await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
      await page.goto(url);
      await seedBattlefield(page, "standard");
      await page.addStyleTag({ content: `body.in-match.is-pwa-standalone {
        --safe-top:${safe[0]}px; --safe-right:${safe[1]}px; --safe-bottom:${safe[2]}px; --safe-left:${safe[3]}px;
      }` });
      await page.locator("#btn-open-settings").click();
      await page.locator('[data-fs-opt="1.3"]').click();
      await page.locator("#btn-save-close-settings").click();
      await assertLayout(page, true, [width, height, "pwa-standalone-130"], safe);
      await shot(page, shotName);
      assert.deepEqual(errors, []);
      console.log(`PASSED: ${width}x${height} PWA standalone simulation at 130% font`);
      await context.close();
    }

    // 3. Desktop 1920x1080 (normal + fullscreen) & 2560x1440
    for (const [width, height] of [[1920, 1080], [2560, 1440]]) {
      const context = await browser.newContext({
        viewport: { width, height }, isMobile: false, hasTouch: false, deviceScaleFactor: 1
      });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", e => { errors.push(e.message); console.error(e.stack); });
      await page.goto(url);
      await seedBattlefield(page, "standard");
      // Desktop defaults to Classic (block)
      const defDisplay = await page.locator("#lane-player-close .board-card").first().evaluate(el => getComputedStyle(el).display);
      assert.equal(defDisplay, "block", "Desktop default mode must be Classic");
      await assertLayout(page, false, [width, height, "desktop-classic"], [0, 0, 0, 0]);
      if (width === 1920) {
        await page.locator("#btn-fullscreen").click();
        await page.waitForFunction(() => Boolean(document.fullscreenElement));
        await assertLayout(page, false, [width, height, "desktop-fullscreen"], [0, 0, 0, 0]);
        await shot(page, "06-desktop-fullscreen-1920x1080");
        await page.evaluate(() => document.exitFullscreen());
      }
      await setBoardPrefs(page, { mode: "compact" });
      await assertLayout(page, false, [width, height, "desktop-compact"], [0, 0, 0, 0]);
      if (width === 2560) await shot(page, "10-desktop-2560x1440-compact");
      assert.deepEqual(errors, []);
      console.log(`PASSED: Desktop ${width}x${height} Classic, Fullscreen & Compact`);
      await context.close();
    }

    console.log("=== ALL v2.5.2 BATTLEFIELD TESTS PASSED ===");
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
