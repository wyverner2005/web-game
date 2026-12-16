// Run with Playwright against a static server serving the repository root.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const url = process.env.GWENT_TEST_URL || "http://127.0.0.1:8453/gwent/";
const saveKey = "gwent_saved_match_v2";

async function seedAndResume(page) {
  await page.goto(url);
  const save = await page.evaluate(() => {
    const E = window.GwentEngine;
    const state = E.createMatch("skellige", "realms", "normal", { contentSet: "complete" });
    E.startRound1WithStarter(state, "player");
    const card = (uid, cardId) => ({ uid, cardId, controller: "player", originalOwner: "player" });
    state.players.player.hand = [card("qa_mushroom", 526), card("qa_spare", 513)];
    state.players.player.rows.ranged.cards = [card("qa_berserker", 515)];
    state.players.player.rows.ranged.hornCard = card("qa_horn", 5);
    state.players.player.rows.close.mardroemeCard = card("qa_previous", 526);
    const preview = E.previewPlayCard(state, "player", "qa_mushroom");
    if (preview.needsChoice !== "mardroeme" || preview.rowPreviews.ranged.myDelta !== 12 ||
        Object.keys(preview.rowPreviews).join() !== "ranged,siege" ||
        E.previewPlayCard(state, "player", "qa_mushroom", { targetRow: "close" }).ok ||
        state.players.player.rows.ranged.cards[0].cardId !== 515) {
      throw new Error("Mushroom preview must simulate legal targets without mutating the board");
    }
    return { version: 2, schemaVersion: 3, rulesetVersion: "3.0.0-complete", savedAt: Date.now(), state };
  });
  await page.evaluate(({ key, save }) => localStorage.setItem(key, JSON.stringify(save)), { key: saveKey, save });
  await page.reload();
  await page.locator("#btn-resume-match").click();
}

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.GWENT_CHROMIUM });
  try {
    for (const mobile of [true, false]) {
      const context = await browser.newContext({
        viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
        isMobile: mobile, hasTouch: mobile
      });
      await context.route(/^https:\/\/(?:fonts\.|www\.gstatic\.com)/, route => route.abort());
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      if (mobile) await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
      await seedAndResume(page);
      const hand = page.locator('.hand-card[data-hand-uid="qa_mushroom"]');
      const row = page.locator('.battle-row[data-side="player"][data-row="ranged"]');
      if (mobile) {
        await hand.tap();
        await page.locator("#mobile-card-sheet [data-ms-play]").tap();
        assert.match(await page.locator("#mobile-target-banner").textContent(), /特殊蘑菇/);
        assert.equal(await page.locator('.battle-row[data-side="ai"].target-valid').count(), 0);
        assert.equal(await page.locator('.battle-row[data-side="player"][data-row="close"].target-valid').count(), 0);
        assert.equal(await page.locator('.battle-row[data-side="player"].target-valid').count(), 2);
        assert.match(await row.locator(".row-preview-badge").textContent(), /蘑菇 \+12/);
        await row.getByRole("button", { name: /部署蘑菇/ }).tap();
      } else {
        await hand.dragTo(row.locator(".row-sidebar"));
      }
      await page.waitForFunction(key => {
        const row = JSON.parse(localStorage.getItem(key)).state.players.player.rows.ranged;
        return row.mardroemeCard?.uid === "qa_mushroom" && row.cards[0]?.cardId === 516 && row.hornCard?.uid === "qa_horn";
      }, saveKey);
      assert.deepEqual(errors, []);
      console.log(`Mardroeme ${mobile ? "standalone touch deployment" : "desktop drag-and-drop"} passed`);
      await context.close();
    }
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
