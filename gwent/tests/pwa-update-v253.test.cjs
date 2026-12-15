// GWENT v2.5.2 -> v2.5.3 Service Worker upgrade, scoped cache cleanup & offline recovery test
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const http = require("node:http");
const path = require("node:path");
const { chromium } = require("playwright");

const previous = process.env.GWENT_OLD_ROOT;
assert.ok(previous, "Set GWENT_OLD_ROOT to the v2.5.2 GWENT build");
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
  const url = `http://localhost:${server.address().port}/gwent/`;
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
    const before = await page.evaluate(k => JSON.parse(localStorage.getItem(k)).state, key);

    root = current;
    await page.evaluate(async () => (await navigator.serviceWorker.ready).update());
    await page.locator("#sw-update-banner").waitFor();
    assert.match(await page.title(), /v2\.5\.2/);
    await page.locator("#btn-sw-apply-update").click();
    await page.waitForFunction(() => document.title.includes("v2.5.3"));
    await page.locator("#btn-resume-match").click();
    const after = await page.evaluate(k => JSON.parse(localStorage.getItem(k)).state, key);
    assert.deepEqual(after.players.player.hand, before.players.player.hand);

    const cacheKeys = await page.evaluate(() => caches.keys());
    assert.ok(cacheKeys.includes("gwent-v2.5.3-compact-polish"));
    assert.ok(cacheKeys.includes("unrelated-game-check"));
    assert.ok(!cacheKeys.includes("gwent-v2.5.2-lightweight-battlefield"));

    await context.setOffline(true);
    await page.goto(`${url}?offline-check=1`);
    assert.match(await page.title(), /v2\.5\.3/);
    await page.locator("#btn-resume-match").click();
    await page.locator(".hand-card").first().waitFor();
    assert.equal(await page.evaluate(() => !![...document.styleSheets].find(sheet =>
      sheet.href?.includes("battlefield.css?v=2.5.3") && sheet.cssRules.length)), true);
    console.log("PASSED: v2.5.2 -> v2.5.3 SW opt-in update, save recovery, scoped cache cleanup & offline launch.");
  } finally {
    await browser.close();
    server.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
