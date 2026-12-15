// Run against a static server with Playwright and Chromium installed.
// GWENT_TEST_URL, GWENT_CHROMIUM and GWENT_SCREENSHOTS are optional.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium, webkit } = require("playwright");

const url = process.env.GWENT_TEST_URL || "http://localhost:8451/gwent/";
const screenshots = process.env.GWENT_SCREENSHOTS;
const saveKey = "gwent_saved_match_v2";

async function currentMatch(page) {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key)).state, saveKey);
}

async function seedBattlefield(page) {
  const fixture = await page.evaluate(() => {
    const D = window.GWENT_DATA;
    const E = window.GwentEngine;
    const match = E.createMatch("realms", "nilfgaard", "normal");
    E.startRound1WithStarter(match, "player");
    const cards = Object.values(D.CARDS);
    let uid = 500;
    const instance = (def, controller) => ({ uid: `c${uid++}`, cardId: def.id, controller, originalOwner: controller });
    const byAbility = (ability, row, test = () => true) => cards.find(def =>
      def.abilities.includes(ability) && (!row || def.row === row) && test(def));
    const add = (side, row, def) => match.players[side].rows[row].cards.push(instance(def, side));
    const bond = byAbility("bond", "close", def => def.strength >= 4);
    const hero = cards.find(def => def.hero && def.row === "close");
    const spy = byAbility("spy", "close", def => !def.hero);
    const medic = byAbility("medic", "ranged");
    const morale = byAbility("morale", "ranged");
    const muster = byAbility("muster", "close", def => !def.hero);
    for (let i = 0; i < 3; i++) add("player", "close", bond);
    add("player", "close", hero);
    add("player", "ranged", medic);
    add("player", "ranged", morale);
    add("ai", "close", spy);
    add("ai", "close", bond);
    add("ai", "ranged", medic);
    add("ai", "ranged", morale);
    add("ai", "siege", cards.find(def => def.row === "siege" && def.strength > 4));
    add("ai", "close", muster);
    add("ai", "close", muster);
    match.weather.rain = instance(cards.find(def => def.weatherType === "rain"), "ai");
    match.players.player.rows.close.hornCard = instance(byAbility("horn"), "player");
    match.players.player.hand.unshift(instance(byAbility("decoy"), "player"));
    return { version: 2, savedAt: Date.now(), state: match };
  });
  await page.addInitScript(({ key, fixture }) => {
    if (!sessionStorage.getItem("fixtureApplied")) {
      localStorage.setItem(key, JSON.stringify(fixture));
      sessionStorage.setItem("fixtureApplied", "1");
    }
  }, { key: saveKey, fixture });
  await page.reload();
  await page.locator("#btn-resume-match").click();
  await page.locator(".board-card").first().waitFor();
}

async function setBoardMode(page, mode) {
  await page.locator("#btn-open-settings").click();
  await page.locator('[data-board-pref="mode"]').selectOption(mode);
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
      boxes, rows
    };
  }, { mobile, safe });
  assert.equal(out.overlap, false, JSON.stringify({ viewport, out }));
  assert.equal(out.rowOverlap, false, JSON.stringify({ viewport, out }));
  assert.equal(out.clipped, false, JSON.stringify({ viewport, out }));
  if (!mobile) assert.equal(out.desktopThreeColumns, true);
}

async function shot(page, name) {
  if (!screenshots) return;
  await page.locator("#app-toast").waitFor({ state: "hidden" });
  fs.mkdirSync(screenshots, { recursive: true });
  const prefix = process.env.GWENT_BROWSER === "webkit" ? "webkit-" : "";
  await page.screenshot({ path: path.join(screenshots, `${prefix}${name}.png`), animations: "disabled" });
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
          auth.currentUser = { uid: "qa-fixture", displayName: "QA" };
          authObserver(auth.currentUser);
        };
      `,
      firestore: `
        export const getFirestore = () => ({});
        export const doc = (...path) => path.slice(1).join("/");
        export const serverTimestamp = () => 0;
        export const onSnapshot = (ref, _options, cb) => cb({ data: () => ({
          fx: { speed: "fast", quality: "off" }, fontScale: "0.9", boardMode: "compact"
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
    await page.locator('[data-fs-opt="1.3"]').click();
    await page.locator('[data-quality="low"]').click();
    await page.locator("#btn-save-close-settings").click();
    await page.locator("#cloud-login-btn").click();
    await page.waitForFunction(() => document.querySelector("#cloud-status").textContent.includes("已就緒"));
    await page.locator("#cloud-login-btn").click();
    await page.locator("#cloud-resync-btn").click();
    await page.waitForFunction(() => Boolean(window.gwentTestFirebaseWrite));
    const verified = await page.evaluate(() => ({
      mode: document.body.dataset.boardMode, font: document.body.dataset.fontScale,
      quality: document.body.dataset.fxQuality, speed: document.body.dataset.fxSpeed,
      write: window.gwentTestFirebaseWrite
    }));
    assert.equal(verified.mode, "tactical");
    assert.equal(verified.font, "1.3");
    assert.equal(verified.quality, "low");
    assert.equal(verified.speed, "fast");
    assert.equal(verified.write.ref, "duelAccounts/qa-fixture/state/gwent-settings");
    assert.equal("quality" in verified.write.data.fx, false);
    assert.equal("fontScale" in verified.write.data || "boardMode" in verified.write.data, false);
    await page.reload();
    assert.equal(await page.locator("body").getAttribute("data-board-mode"), "tactical");
    console.log("Firebase mocked auth and sync: shared speed applies; local display preferences are retained.");
  } finally {
    await context.close();
  }
}

async function run() {
  const isWebKit = process.env.GWENT_BROWSER === "webkit";
  const browser = await (isWebKit ? webkit : chromium).launch(isWebKit ? {} : {
    executablePath: process.env.GWENT_CHROMIUM,
    args: ["--no-sandbox"]
  });
  try {
    if (!isWebKit) await assertFirebasePreferenceIsolation(browser);
    const phones = [[390, 844], [375, 667], [844, 390]];
    const sizes = isWebKit ? phones : [...phones, [1366, 768], [1920, 1080], [2560, 1440]];
    for (const [width, height] of sizes) {
      const mobile = width < 1024;
      const variants = mobile ? [false, true] : [false];
      for (const standalone of variants) {
        const context = await browser.newContext({
          viewport: { width, height }, screen: { width, height: height + 80 },
          isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1
        });
        const page = await context.newPage();
        page.setDefaultTimeout(8000);
        const errors = [];
        page.on("pageerror", error => { errors.push(error.message); console.error(error.stack); });
        const safe = standalone ? (width > height ? [0, 47, 21, 47] : [47, 0, 34, 0]) : [0, 0, 0, 0];
        if (standalone) {
          await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
        }
        await page.goto(url);
        if (width === 390 && !standalone) {
          await page.locator('[data-ai-faction="nilfgaard"]').click();
          await page.locator("#btn-start-match").click();
          await page.locator(".codex-checkbox-btn").nth(0).click();
          await page.locator(".codex-checkbox-btn").nth(1).click();
          await page.getByRole("button", { name: /確認換取已選卡牌/ }).last().click();
          await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).state.mulliganLeft === 0, saveKey);
          await page.getByRole("button", { name: /完成換牌|開始對決/ }).last().click();
          await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).state.phase === "playing", saveKey);
          console.log("New match and two-card mulligan passed");
        }
        await seedBattlefield(page);
        if (standalone) {
          await page.addStyleTag({ content: `body.in-match.is-pwa-standalone {
            --safe-top:${safe[0]}px; --safe-right:${safe[1]}px; --safe-bottom:${safe[2]}px; --safe-left:${safe[3]}px;
          }` });
          assert.equal(await page.locator("body").evaluate(body => body.classList.contains("is-pwa-standalone")), true);
        }
        const card = page.locator("#lane-player-close .board-card").first();
        assert.equal(await card.evaluate(node => getComputedStyle(node).display), mobile ? "grid" : "block");
        if (mobile && standalone) {
          await page.locator("#btn-open-settings").click();
          await page.locator('[data-fs-opt="1.3"]').click();
          await page.locator("#btn-save-close-settings").click();
        }
        for (const mode of ["classic", "compact", "tactical"]) {
          await setBoardMode(page, mode);
          await assertLayout(page, mobile, [width, height, mode, standalone], safe);
          assert.equal(await card.evaluate(node => getComputedStyle(node).display), mode === "classic" ? "block" : "grid");
          assert.match(await card.getAttribute("aria-label"), /連結 ×3・合計 \d+/);
          if (mode !== "classic") {
            const clippedPower = await card.evaluate(node => {
              const power = node.querySelector(".card-str-pill").getBoundingClientRect();
              const ability = node.querySelector(".board-abilities").getBoundingClientRect();
              return power.top < node.getBoundingClientRect().top || power.bottom > ability.top + 1;
            });
            assert.equal(clippedPower, false, "Power must fit above ability labels");
          }
          if ((width === 390 && standalone) || width === 1920 || (width === 844 && standalone && mode === "compact") ||
              (width === 375 && standalone && mode === "compact")) {
            await shot(page, `${mobile ? "mobile" : "desktop"}-${width}x${height}-${mode}`);
          }
        }
        if (mobile) {
          await page.locator("#btn-hand-compact").click();
          assert.equal(await page.locator("body").evaluate(body => body.classList.contains("hand-mode-compact")), true);
          await page.locator("#btn-toggle-immersion").click();
          assert.equal(await page.locator("#player-hand").isVisible(), false);
          await page.locator("#btn-expand-hand").click();
          assert.equal(await page.locator("#codex-search-input").isVisible(), true);
          await page.locator("#codex-btn-close").click();
          await page.locator("#btn-toggle-immersion").click();
          assert.equal(await page.locator("#player-hand").isVisible(), true);
        } else {
          await page.locator("#btn-toggle-log-drawer").click();
          assert.equal(await page.locator("#log-drawer").isVisible(), true);
          await page.locator("#btn-close-log-drawer").click();
          await page.locator("#btn-fullscreen").click();
          await page.waitForFunction(() => Boolean(document.fullscreenElement));
          await assertLayout(page, false, [width, height, "fullscreen"], safe);
          if (width === 1920) await shot(page, "desktop-1920x1080-fullscreen");
          await page.evaluate(() => document.exitFullscreen());
        }
        const snapshot = await currentMatch(page);
        await card.click();
        const detail = page.locator("#codex-viewer-detail-pane");
        assert.match(await detail.innerText(), /目前實際戰力/);
        assert.match(await detail.innerText(), /緊密連結 ×3/);
        assert.match(await detail.innerText(), /指揮號角 ×2/);
        assert.equal(await page.locator(".codex-viewer-img").isVisible(), true);
        await page.locator("#codex-viewer-next").click();
        assert.match(await page.locator(".codex-viewer-counter").innerText(), /2 \/ 4/);
        await page.locator("#codex-viewer-back").click();
        assert.deepEqual(await currentMatch(page), snapshot, "Inspection must be read-only");
        if (width === 390 && !standalone) {
          const decoy = snapshot.players.player.hand[0];
          await page.locator(`.hand-card[data-hand-uid="${decoy.uid}"]`).click();
          await page.locator("#mobile-card-sheet [data-ms-play]").click();
          assert.equal(await page.locator("#lane-player-close .target-card").count(), 3);
          assert.equal(await page.locator("#lane-player-close .is-hero.target-card").count(), 0);
          await card.click();
          await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).state.players.player.rows.close.cards.some(c => c.isDecoy), saveKey);
          assert.equal((await currentMatch(page)).players.player.rows.close.cards.length, 4);
          await page.waitForFunction(key => {
            const match = JSON.parse(localStorage.getItem(key)).state;
            return match.activeSide === "player" && Boolean(match.lastAiAction);
          }, saveKey, { timeout: 15000 });
          await page.locator("#btn-mobile-pass").click();
          await page.locator("#btn-pass-confirm").click();
          await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).state.players.player.passed, saveKey);
        }
        assert.deepEqual(errors, [], "No uncaught browser errors");
        console.log(`${width}x${height} ${standalone ? "standalone simulation at 130%" : "browser"} passed`);
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
