// GWENT_OLD_ROOT must point to the previous deployed build's gwent directory.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const http = require("node:http");
const path = require("node:path");
const { chromium } = require("playwright");

const previous = process.env.GWENT_OLD_ROOT;
assert.ok(previous, "Set GWENT_OLD_ROOT to the previous GWENT build");
const current = path.resolve(__dirname, "..");
const types = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
  ".png": "image/png", ".webmanifest": "application/manifest+json"
};

async function run() {
  let root = previous;
  const server = http.createServer(async (req, res) => {
    const { pathname } = new URL(req.url, "http://localhost");
    if (!pathname.startsWith("/gwent/")) { res.writeHead(404).end(); return; }
    const file = path.join(root, pathname.slice("/gwent/".length) || "index.html");
    try {
      const buffer = await fs.readFile(file);
      res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
      res.end(buffer);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${server.address().port}/gwent/`;
  const browser = await chromium.launch({ executablePath: process.env.GWENT_CHROMIUM, args: ["--no-sandbox"] });
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(url);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await page.waitForLoadState("load");
    await page.evaluate(() => caches.open("unrelated-game-check"));
    await page.locator("#btn-start-match").click();
    await page.getByRole("button", { name: "完成換牌・開始對決" }).click();
    await page.locator("#desktop-btn-pass:not([disabled])").waitFor();
    const key = "gwent_saved_match_v2";
    const before = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).state, key);
    const second = await context.newPage();
    await second.goto(url);
    await second.waitForFunction(() => !!navigator.serviceWorker.controller);
    root = current;
    await page.evaluate(async () => (await navigator.serviceWorker.ready).update());
    await page.locator("#sw-update-banner").waitFor();
    assert.match(await page.title(), /v2\.5 —/);
    const waiting = await page.evaluate(async () => Boolean((await navigator.serviceWorker.ready).waiting));
    assert.equal(waiting, true);
    await page.evaluate(() => {
      navigator.serviceWorker.addEventListener("message", event => {
        window.gwentTestWorkerMessage = event.data.type;
      }, { once: true });
    });
    await page.locator("#btn-sw-apply-update").click();
    await page.waitForFunction(() => window.gwentTestWorkerMessage === "GWENT_UPDATE_OTHER_WINDOWS");
    assert.match(await page.title(), /v2\.5 —/);
    await second.close();
    await page.locator("#btn-sw-apply-update").click();
    await page.waitForFunction(() => document.title.includes("v2.5.1"));
    await page.locator("#btn-resume-match").click();
    const after = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).state, key);
    assert.deepEqual(after.players.player.hand, before.players.player.hand);
    const cacheKeys = await page.evaluate(() => caches.keys());
    assert.ok(cacheKeys.includes("gwent-v2.5.1-battlefield"));
    assert.ok(cacheKeys.includes("unrelated-game-check"));
    assert.ok(!cacheKeys.includes("gwent-v2.5.0-immersive-pwa"));
    await context.setOffline(true);
    await page.goto(`${url}?offline-check=1`);
    assert.match(await page.title(), /v2\.5\.1/);
    await page.locator("#btn-resume-match").click();
    await page.locator(".hand-card").first().waitFor();
    assert.equal(await page.evaluate(() => Boolean(window.CardCodex)), true);
    assert.equal(await page.evaluate(() => !![...document.styleSheets].find(sheet =>
      sheet.href?.includes("battlefield.css?v=2.5.1") && sheet.cssRules.length)), true);
    console.log("PASSED: actual v2.5 worker → waiting v2.5.1, multi-tab deferral, opt-in update, save recovery, scoped cache cleanup and offline launch.");
  } finally {
    await browser.close();
    server.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
