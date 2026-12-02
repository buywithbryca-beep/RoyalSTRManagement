import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

const base = process.argv[2] || 'http://localhost:3000';
const out = process.argv[3] || path.resolve(import.meta.dirname, 'previews');
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
const label = 'Currie + Radium portfolios';
try {
  for (const width of [320,390,761,1024,1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    await page.goto(`${base}/seton-social`, { waitUntil: 'domcontentloaded' });
    await page.locator('.ss-nav').waitFor();
    const desktop = page.locator('.ss-desktop-nav').getByRole('link', { name: label, exact: true, includeHidden: true });
    const footer = page.locator('.ss-footer').getByRole('link', { name: label, exact: true });
    const owner = page.locator('#investors').getByRole('link', { name: label, exact: true });
    for (const link of [desktop,footer,owner]) assert.equal(await link.getAttribute('href'), '/portfolio-investment');
    assert.equal(await desktop.isVisible(), width > 760);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    if (width > 760) {
      assert.ok(await desktop.isVisible());
      const bounds = await desktop.boundingBox();
      assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width);
      await desktop.click();
      await page.waitForURL('**/portfolio-investment');
      assert.equal(await page.locator('article.portfolio').count(), 2);
      await page.goto(`${base}/seton-social`, { waitUntil: 'domcontentloaded' });
    }
    await page.getByRole('button', { name: 'Open Seton menu', exact: true }).click();
    const menu = page.getByRole('dialog', { name: 'Seton menu', exact: true });
    const mobile = menu.getByRole('link', { name: label, exact: true });
    await mobile.scrollIntoViewIfNeeded();
    assert.ok(await mobile.isVisible());
    assert.equal(await mobile.getAttribute('href'), '/portfolio-investment');
    if (width === 390) await menu.screenshot({ path: path.join(out,'seton-mobile-portfolio-menu.png') });
    await mobile.click();
    await page.waitForURL('**/portfolio-investment');
    assert.equal(await page.locator('article.portfolio').count(), 2);
    assert.equal(await page.evaluate(() => document.body.style.overflow), '');
    await page.goto(`${base}/seton-social`, { waitUntil: 'domcontentloaded' });
    const finalFooter = page.locator('.ss-footer').getByRole('link', { name: label, exact: true });
    await finalFooter.scrollIntoViewIfNeeded();
    assert.ok(await finalFooter.isVisible());
    await finalFooter.click();
    await page.waitForURL('**/portfolio-investment');
    assert.equal(await page.locator('article.portfolio').count(), 2);
    if (width === 1440) {
      await page.goto(`${base}/seton-social`, {waitUntil: 'domcontentloaded'});
      await page.locator('.ss-nav').screenshot({path:path.join(out,'seton-desktop-portfolio-nav.png')});
    }
    await page.close();
    console.log(`PASS ${width}px: header breakpoint, mobile menu, footer, Owner Edition retained, exact target, no overflow`);
  }
} finally { await browser.close(); }
