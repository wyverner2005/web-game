// Start a static server at the repository root and run this test with Playwright.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const url = process.env.GWENT_TEST_URL || "http://localhost:8451/gwent/index.html";
const saveKey = "gwent_saved_match_v2";

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.GWENT_CHROMIUM, args: ["--no-sandbox"] });
  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148"
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
    let allowModules;
    const ready = new Promise(resolve => { allowModules = resolve; });
    const fakeModules = {
      app: `export const getApps = () => []; export const initializeApp = () => ({});`,
      auth: `
        const auth = { currentUser: null };
        let authObserver;
        export const getAuth = () => auth;
        export class GoogleAuthProvider {}
        export const onAuthStateChanged = (_, cb) => { authObserver = cb; cb(null); };
        export const signInWithRedirect = () => { window.qaRedirect = true; throw new Error("Unexpected redirect"); };
        export const signInWithPopup = async () => {
          window.qaPopup = (window.qaPopup || 0) + 1;
          window.qaActiveGesture = navigator.userActivation.isActive;
          if (window.qaPopup === 1) throw { code: "auth/popup-blocked" };
          auth.currentUser = { uid: "qa-standalone", displayName: "QA" };
          authObserver(auth.currentUser);
        };
      `,
      firestore: `
        export const getFirestore = () => ({});
        export const doc = (...path) => path.slice(1).join("/");
        export const serverTimestamp = () => 0;
        export const onSnapshot = (ref, options, cb) => {
          cb({ metadata: { fromCache: true }, data: () => undefined });
          window.qaServerSnapshot = () => cb({ metadata: { fromCache: false }, data: () => ({ fx: { speed: "fast" } }) });
          return () => {};
        };
        export const setDoc = async (ref, data) => { window.qaFirebaseWrite = { ref, data }; };
      `
    };
    await page.route(/firebasejs\/11\.10\.0\/firebase-(app|auth|firestore)\.js$/, async route => {
      await ready;
      const part = route.request().url().match(/firebase-(app|auth|firestore)\.js$/)[1];
      await route.fulfill({
        contentType: "application/javascript", headers: { "access-control-allow-origin": "*" }, body: fakeModules[part]
      });
    });
    await page.goto(url);
    await page.evaluate(key => {
      const state = window.GwentEngine.createMatch("realms", "nilfgaard", "normal");
      localStorage.setItem(key, JSON.stringify({ version: 2, savedAt: Date.now(), state }));
    }, saveKey);
    const before = await page.evaluate(key => localStorage.getItem(key), saveKey);
    const login = page.locator("#cloud-login-btn");
    const status = page.locator("#cloud-status");
    await login.click();
    assert.match(await status.innerText(), /載入中/);
    allowModules();
    await status.getByText(/已就緒/).waitFor();
    assert.equal(await page.evaluate(() => window.qaPopup), undefined);
    await login.click();
    await status.getByText(/auth\/popup-blocked/).waitFor();
    assert.equal(await page.locator("#cloud-data-safari").isVisible(), true);
    assert.equal(await page.locator("#cloud-data-safari").getAttribute("target"), "_blank");
    await login.click();
    await status.getByText(/等待雲端連線/).waitFor();
    assert.equal(await page.locator("#cloud-data-safari").isVisible(), false);
    assert.equal(await page.evaluate(() => window.qaActiveGesture), true);
    assert.equal(await page.evaluate(() => window.qaPopup), 2);
    assert.equal(await page.evaluate(() => window.qaRedirect), undefined);
    const resync = page.locator("#cloud-resync-btn");
    await resync.click();
    assert.equal(await page.evaluate(() => window.qaFirebaseWrite), undefined);
    await page.evaluate(() => window.qaServerSnapshot());
    await status.getByText(/已連上雲端/).waitFor();
    assert.equal(await page.evaluate(() => window.qaFirebaseWrite), undefined);
    await resync.click();
    await page.waitForFunction(() => Boolean(window.qaFirebaseWrite));
    assert.equal(await page.evaluate(() => window.qaFirebaseWrite.ref), "duelAccounts/qa-standalone/state/gwent-settings");
    assert.equal(await page.evaluate(() => window.qaFirebaseWrite.data.fx.speed), "fast");
    assert.equal(await page.evaluate(key => localStorage.getItem(key), saveKey), before);
    assert.deepEqual(errors, []);
    console.log("Standalone login warmup, fresh popup gesture, fallback, retry, cloud read-before-write and save preservation passed.");
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
