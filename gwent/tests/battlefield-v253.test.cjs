// GWENT v2.5.3 Compact Battlefield Visual Polish — Automated Playwright QA & Screenshot Suite
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const url = process.env.GWENT_TEST_URL || "http://localhost:8453/gwent/";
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
    const pureHeroClose = cards.find(def => def.hero && def.row === "close" && def.abilities.length === 0);
    const heroSpy = cards.find(def => def.hero && def.abilities.includes("spy"));
    const heroMedic = cards.find(def => def.hero && def.abilities.includes("medic"));
    const spy = byAbility("spy", "close", def => !def.hero);
    const medic = byAbility("medic", "ranged");
    const morale = byAbility("morale", "ranged");
    const muster = byAbility("muster", "close", def => !def.hero);
    const plainClose = plainUnit("close");
    const plainSiege = plainUnit("siege") || cards.find(def => def.row === "siege" && !def.hero && !def.isToken && def.strength > 4);

    if (scen === "single") {
      add("player", "close", plainClose);
      match.weather.rain = instance(cards.find(def => def.weatherType === "rain"), "ai");
    } else if (scen === "crowded") {
      for (let i = 0; i < 3; i++) add("player", "close", bond);
      add("player", "close", pureHeroClose);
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
      // Standard showcase: 5 cards in player close row (3x bond + 1 pure hero + 1 plain)
      // + ranged row with Hero+Medic + Morale + Hero+Spy/Medic so both pure hero and multi-ability hero are verified!
      for (let i = 0; i < 3; i++) add("player", "close", bond);
      add("player", "close", pureHeroClose);
      add("player", "close", plainClose);
      add("player", "ranged", heroMedic || medic);
      add("player", "ranged", morale);
      add("player", "ranged", heroSpy || pureHeroClose);
      // Player siege intentionally empty while rain is active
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
      if (pureHeroClose) match.players.player.hand.splice(1, 0, instance(pureHeroClose, "player"));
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
      groupLabelCount: document.querySelectorAll(".board-group-label").length
    };
  }, { mobile, safe });
  assert.equal(out.overlap, false, JSON.stringify({ viewport, out }));
  assert.equal(out.rowOverlap, false, JSON.stringify({ viewport, out }));
  assert.equal(out.clipped, false, JSON.stringify({ viewport, out }));
  assert.equal(out.groupLabelCount, 0, "Redundant .board-group-label must remain removed");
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
          auth.currentUser = { uid: "qa-v253", displayName: "QA" };
          authObserver(auth.currentUser);
        };
      `,
      firestore: `
        export const getFirestore = () => ({});
        export const doc = (...path) => path.slice(1).join("/");
        export const serverTimestamp = () => 0;
        export const onSnapshot = (ref, _options, cb) => cb({ data: () => ({
          fx: { speed: "fast", quality: "off" }, fontScale: "0.9", boardMode: "classic", artOpacity: 20, weatherIntensity: "normal"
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
    // Also verify v2.5.2 -> v2.5.3 artOpacity migration (old 30% without version -> 55%)
    await page.addInitScript(() => {
      if (!sessionStorage.getItem("v252MigChecked")) {
        localStorage.setItem("gwent_battlefield_display_v251", JSON.stringify({ mode: "compact", artOpacity: 30 }));
        sessionStorage.setItem("v252MigChecked", "1");
      }
    });
    await page.goto(url);
    assert.equal(await page.locator("body").getAttribute("data-board-art-opacity"), "55", "Old v2.5.2 30% default must migrate to v2.5.3 55%");

    await page.locator("#btn-open-settings-setup").click();
    const sliderBounds = await page.locator('[data-board-pref="artOpacity"]').evaluate(el => ({ min: el.min, max: el.max, value: el.value }));
    assert.deepEqual(sliderBounds, { min: "20", max: "100", value: "55" });
    await page.locator('[data-board-pref="artOpacity"]').fill("80");
    await page.locator('[data-board-pref="artOpacity"]').dispatchEvent("change");
    await page.locator('[data-board-pref="mode"]').selectOption("tactical");
    await page.locator("#btn-save-close-settings").click();
    await page.locator("#cloud-login-btn").click();
    await page.waitForFunction(() => document.querySelector("#cloud-status").textContent.includes("已就緒"));
    await page.locator("#cloud-login-btn").click();
    await page.locator("#cloud-resync-btn").click();
    await page.waitForFunction(() => Boolean(window.gwentTestFirebaseWrite));
    const verified = await page.evaluate(() => ({
      mode: document.body.dataset.boardMode,
      artOpacity: document.body.dataset.boardArtOpacity,
      speed: document.body.dataset.fxSpeed,
      write: window.gwentTestFirebaseWrite
    }));
    assert.equal(verified.mode, "tactical");
    assert.equal(verified.artOpacity, "80");
    assert.equal(verified.speed, "fast");
    assert.equal("artOpacity" in verified.write.data, false);
    await page.reload();
    assert.equal(await page.locator("body").getAttribute("data-board-art-opacity"), "80");
    console.log("PASSED: v2.5.3 migration (30->55), 20-100% slider bounds & Firebase local isolation");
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

    // 1. Mobile 390x844 deep verification + screenshots
    {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 }, screen: { width: 390, height: 924 },
        isMobile: true, hasTouch: true, deviceScaleFactor: 2
      });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", e => { errors.push(e.message); console.error(e.stack); });

      await page.goto(url);
      await seedBattlefield(page, "standard");
      await assertLayout(page, true, [390, 844, "device-compact"], [0, 0, 0, 0]);

      // Verify v2.5.3 visual polish metrics:
      const metrics = await page.evaluate(() => {
        const lane = document.querySelector("#lane-player-close");
        const lr = lane.getBoundingClientRect();
        const cards = [...lane.querySelectorAll(".board-card")];
        const normalCard = cards[0]; // Bond unit
        const pureHeroCard = cards[3]; // Pure hero (no other abilities)
        const plainCard = cards[4]; // Plain unit
        const multiHeroCard = document.querySelector("#lane-player-ranged .board-card.is-hero");
        const normalImgOpacity = parseFloat(getComputedStyle(normalCard.querySelector(".board-card-img")).opacity);
        const heroImgOpacity = parseFloat(getComputedStyle(pureHeroCard.querySelector(".board-card-img")).opacity);
        const powerStyle = getComputedStyle(normalCard.querySelector(".card-str-pill"));
        const visibleCount = cards.filter(c => {
          const r = c.getBoundingClientRect();
          return r.left >= lr.left - 1 && r.right <= lr.right + 1;
        }).length;
        const overlapCount = [...document.querySelectorAll(".board-card")].filter(c => {
          const p = c.querySelector(".card-str-pill");
          const a = c.querySelector(".board-abilities");
          return p && a && p.getBoundingClientRect().bottom > a.getBoundingClientRect().top + 1;
        }).length;
        return {
          width: normalCard.getBoundingClientRect().width,
          height: normalCard.getBoundingClientRect().height,
          visibleCount,
          overlapCount,
          normalImgOpacity,
          heroImgOpacity,
          hasStroke: powerStyle.webkitTextStrokeWidth !== "0px",
          pureHeroCornerMarkCount: pureHeroCard.querySelectorAll(".board-hero-mark").length,
          pureHeroAbilityPillCount: pureHeroCard.querySelectorAll(".board-ability").length,
          multiHeroCornerMarkCount: multiHeroCard ? multiHeroCard.querySelectorAll(".board-hero-mark").length : -1,
          multiHeroAbilityText: multiHeroCard ? multiHeroCard.querySelector(".board-abilities")?.innerText.trim() : "",
          plainCardAbilityCount: plainCard.querySelectorAll(".board-abilities").length
        };
      });
      assert.equal(metrics.width, 58);
      assert.equal(metrics.height, 64);
      assert.equal(metrics.visibleCount, 5);
      assert.equal(metrics.overlapCount, 0);
      assert.ok(metrics.normalImgOpacity >= 0.53 && metrics.normalImgOpacity <= 0.57, `Expected ~0.55 normal art opacity, got ${metrics.normalImgOpacity}`);
      assert.ok(metrics.heroImgOpacity > metrics.normalImgOpacity + 0.08, `Hero art (${metrics.heroImgOpacity}) must be brighter than normal (${metrics.normalImgOpacity})`);
      assert.equal(metrics.hasStroke, true, "Power number must have dark text stroke");
      assert.equal(metrics.pureHeroCornerMarkCount, 0, "Pure hero must not duplicate corner hero mark when bottom pill shows 英雄");
      assert.equal(metrics.pureHeroAbilityPillCount, 1, "Pure hero shows single 英雄 pill");
      assert.equal(metrics.multiHeroCornerMarkCount, 1, "Hero with another special ability must keep corner hero mark");
      assert.ok(metrics.multiHeroAbilityText.length > 0 && metrics.multiHeroAbilityText !== "英雄", `Multi-ability hero should show its special ability, got ${metrics.multiHeroAbilityText}`);
      assert.equal(metrics.plainCardAbilityCount, 0, "Plain unit must not render .board-abilities");
      console.log("PASSED: v2.5.3 Compact visual polish metrics", metrics);

      // Shot 02: Mobile Compact 55% default
      await shot(page, "02-mobile-compact-55pct-390x844");

      // Shot 05: Mobile Compact 80% high-brightness background test (proves stroke/shadow legibility!)
      await setBoardPrefs(page, { mode: "compact", artOpacity: 80, weatherIntensity: "low" });
      await shot(page, "05-mobile-compact-80pct-weather-hero");

      // Restore 55% default for remaining shots
      await setBoardPrefs(page, { mode: "classic", artOpacity: 55 });
      await assertLayout(page, true, [390, 844, "classic"], [0, 0, 0, 0]);
      await shot(page, "01-mobile-classic-390x844");

      await setBoardPrefs(page, { mode: "tactical", artOpacity: 55 });
      await assertLayout(page, true, [390, 844, "tactical"], [0, 0, 0, 0]);
      const tacOpacity = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector(".board-card-img")).opacity));
      assert.ok(tacOpacity <= 0.12, `Tactical art opacity must remain ultra-faint (<=0.12), got ${tacOpacity}`);
      await shot(page, "03-mobile-tactical-390x844");

      // Card Codex summary + read-only check
      await setBoardPrefs(page, { mode: "compact", artOpacity: 55 });
      const snap = await currentMatch(page);
      await page.locator("#lane-player-close .board-card").first().click();
      const detail = page.locator("#codex-viewer-detail-pane");
      await detail.waitFor();
      assert.match(await detail.innerText(), /同列群組/);
      await shot(page, "07-card-ability-summary-codex");
      await page.locator("#codex-viewer-back").click();
      assert.deepEqual(await currentMatch(page), snap);

      // Crowded 11-card row
      await seedBattlefield(page, "crowded");
      await setBoardPrefs(page, { mode: "compact", artOpacity: 55 });
      await shot(page, "04-mobile-crowded-row-10cards");

      // Font scales 100%, 115%, 130%
      for (const fsOpt of ["1", "1.15", "1.3"]) {
        await page.locator("#btn-open-settings").click();
        await page.locator(`[data-fs-opt="${fsOpt}"]`).click();
        await page.locator("#btn-save-close-settings").click();
        await assertLayout(page, true, [390, 844, `font-${fsOpt}`], [0, 0, 0, 0]);
      }
      assert.deepEqual(errors, []);
      await context.close();
    }

    // 2. Mobile 375x667 & 844x390 landscape PWA standalone at 130% font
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
      console.log(`PASSED: ${width}x${height} PWA standalone at 130% font`);
      await context.close();
    }

    // 3. Desktop 1920x1080 fullscreen & 2560x1440 compact
    for (const [width, height] of [[1920, 1080], [2560, 1440]]) {
      const context = await browser.newContext({
        viewport: { width, height }, isMobile: false, hasTouch: false, deviceScaleFactor: 1
      });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", e => { errors.push(e.message); console.error(e.stack); });
      await page.goto(url);
      await seedBattlefield(page, "standard");
      await assertLayout(page, false, [width, height, "desktop-classic"], [0, 0, 0, 0]);
      if (width === 1920) {
        await page.locator("#btn-fullscreen").click();
        await page.waitForFunction(() => Boolean(document.fullscreenElement));
        await assertLayout(page, false, [width, height, "desktop-fullscreen"], [0, 0, 0, 0]);
        await shot(page, "06-desktop-fullscreen-1920x1080");
        await page.evaluate(() => document.exitFullscreen());
      }
      await setBoardPrefs(page, { mode: "compact", artOpacity: 55 });
      await assertLayout(page, false, [width, height, "desktop-compact"], [0, 0, 0, 0]);
      if (width === 2560) await shot(page, "10-desktop-2560x1440-compact");
      assert.deepEqual(errors, []);
      console.log(`PASSED: Desktop ${width}x${height} Classic, Fullscreen & Compact`);
      await context.close();
    }

    console.log("=== ALL v2.5.3 REGRESSION & POLISH TESTS PASSED ===");
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
