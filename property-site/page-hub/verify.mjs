import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root = dirname(fileURLToPath(import.meta.url));
const base = process.env.HUB_TEST_URL || "http://127.0.0.1:3000/page-hub";
const expected = [
  "/arbour-lake",
  "/investment-overview",
  "/calgary-currie",
  "/calgary-currie/neighbourhood",
  "/currie-guest-guide",
  "/copperfield",
  "/copperfield-guest-guide",
  "/copperfield-owner",
  "/vancouver-penthouse",
  "/owner-report",
  "/seton-social",
  "/sample-guest-guide",
  "/seton-investment-overview",
];
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
await mkdir(join(root, "previews"), { recursive: true });
try {
  for (const width of [320, 390, 768, 1440]) {
    const context = await browser.newContext({
      viewport: { width, height: 950 },
      reducedMotion: "reduce",
    });
    await context.addInitScript(() => {
      window.__hubOpened = [];
      window.open = (url, target, features) => {
        window.__hubOpened.push({ url, target, features });
        return null;
      };
    });
    const page = await context.newPage();
    const errors = [];
    const remote = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("request", r => {
      if (
        r.url().startsWith("http") &&
        !r.url().startsWith(new URL(base).origin)
      )
        remote.push(r.url());
    });
    const response = await page.goto(base, { waitUntil: "networkidle" });
    assert.equal(response.status(), 200);
    assert.equal(await page.title(), "Royal STR | Page Hub");
    assert.equal(await page.locator("h1").count(), 1);
    assert.ok(
      await page
        .locator('meta[name="robots"]')
        .getAttribute("content")
        .then(v => v.includes("noindex"))
    );
    const links = await page
      .locator("a[data-page-label]")
      .evaluateAll(els =>
        els.map(a => ({
          path: new URL(a.href).pathname,
          search: new URL(a.href).search,
          hash: new URL(a.href).hash,
          target: a.target,
          rel: a.rel,
        }))
      );
    assert.deepEqual(
      links.map(l => l.path),
      expected
    );
    assert.ok(
      links.every(
        l =>
          !l.search &&
          !l.hash &&
          l.target === "_blank" &&
          l.rel.includes("noopener")
      )
    );
    assert.equal(await page.locator("#hub-select option").count(), 14);
    assert.equal(await page.locator("#hub-select optgroup").count(), 5);
    for (const path of expected) {
      await page
        .locator("#hub-select")
        .selectOption("https://premiumstays.vip" + path);
      await page.locator("#hub-open").click();
    }
    const opened = await page.evaluate(() => window.__hubOpened);
    assert.deepEqual(
      opened.map(x => new URL(x.url).pathname),
      expected
    );
    assert.ok(
      opened.every(
        x => x.target === "_blank" && x.features.includes("noopener")
      )
    );
    assert.equal(await page.locator(".hub-tools[open]").count(), 0);
    await page.locator(".hub-tools summary").first().click();
    assert.equal(await page.locator(".hub-tools[open]").count(), 1);
    for (const [query, count] of [
      ["Currie", 1],
      ["guest", 3],
      ["invest", 2],
      ["zzzz-does-not-exist", 0],
      ["", 5],
    ]) {
      await page.locator("#hub-search").fill(query);
      assert.equal(
        await page.locator(".hub-card:not([hidden])").count(),
        count
      );
      assert.equal(await page.locator("#hub-empty").isVisible(), count === 0);
    }
    assert.equal(
      await page.locator(".hub-tools[open]").count(),
      1,
      "Clearing search restores manually opened sections"
    );
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth
      ),
      "Horizontal overflow"
    );
    assert.deepEqual(remote, []);
    assert.deepEqual(errors, []);
    if (width === 390 || width === 1440)
      await page.screenshot({
        path: join(root, "previews", `hub-${width}.png`),
        fullPage: true,
      });
    await context.close();
    console.log("Passed hub viewport:", width);
  }
  const nojs = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 850 },
  });
  const p = await nojs.newPage();
  await p.goto(base);
  assert.equal(await p.locator("#hub-controls").isVisible(), false);
  assert.equal(await p.locator("a[data-page-label]").count(), 13);
  await p.locator(".hub-tools summary").nth(1).click();
  assert.ok(
    await p
      .locator('a[href="https://premiumstays.vip/currie-guest-guide"]')
      .isVisible()
  );
  await nojs.close();
  const fileContext = await browser.newContext();
  const file = await fileContext.newPage();
  await file.goto("file://" + join(root, "index.html"));
  assert.equal(await file.locator("#hub-select option").count(), 14);
  await fileContext.close();
  console.log(
    "Passed: 13 links/dropdown destinations, search, expandable sections, no-JavaScript fallback and local HTML. No live forms or auth calls."
  );
} finally {
  await browser.close();
}
