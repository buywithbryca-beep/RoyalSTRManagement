import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const base = process.env.TEST_BASE_URL || 'http://localhost:3000/portfolio-investment';
const assetDir = process.env.TEST_ASSET_DIR || path.resolve(import.meta.dirname, '../site/media');
const screenshots = process.env.TEST_SCREENSHOT_DIR || path.resolve(import.meta.dirname, 'previews');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
await fs.mkdir(screenshots, { recursive: true });
try {
  for (const width of [320, 390, 768, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, javaScriptEnabled: false, acceptDownloads: true });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    if (process.env.TEST_LOCAL_COVERS === '1') {
      await page.route('**/investor-portfolios/*-cover.webp', async route => {
        await route.fulfill({ path: path.join(assetDir, path.basename(new URL(route.request().url()).pathname)), contentType: 'image/webp' });
      });
    }
    const response = await page.goto(base, { waitUntil: 'networkidle' });
    assert.equal(response.status(), 200);
    assert.equal(await page.locator('article.portfolio').count(), 2);
    assert.match(await page.locator('article.radium .file-note').innerText(), /7 pages/);
    assert.match(await page.locator('article.radium .file-note').innerText(), /Private identifiers redacted/);
    assert.match(await page.title(), /Currie & Radium/);
    assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'), 'noindex, nofollow, noarchive');
    assert.equal(await page.locator('script').count(), 0);
    const layout = await page.evaluate(() => ({ overflow: document.documentElement.scrollWidth > innerWidth, images: [...document.images].map(i => ({ loaded: i.complete && i.naturalWidth > 0, fit: getComputedStyle(i).objectFit, ratio: i.naturalWidth / i.naturalHeight })), targets: [...document.querySelectorAll('.action')].map(a => a.getBoundingClientRect().height), links: [...document.querySelectorAll('a.action')].map(a => a.href) }));
    assert.equal(layout.overflow, false, `Overflow at ${width}`);
    assert.ok(layout.images.every(i => i.loaded && i.fit === 'contain' && Math.abs(i.ratio - 850/1100) < .001));
    assert.ok(layout.targets.every(h => h >= 44));
    assert.ok(layout.links.every(url => /(?:Currie|Radium)-Investor-Portfolio(?:-(?:Updated|Complete|Seven-Pages-Redacted))?\.pdf/.test(url)));
    assert.ok(layout.links.every(url => !url.includes('370Dieppe_Portfolio') && !url.includes('Radium_Portfolio.pdf')));
    await page.keyboard.press('Tab');
    assert.equal(await page.locator(':focus').getAttribute('class'), 'skip');
    await page.keyboard.press('Enter');
    await page.waitForURL(url => url.hash === '#portfolios');
    assert.equal(new URL(page.url()).hash, '#portfolios');
    await page.goto(base, { waitUntil: 'networkidle' });
    if ([390,1440].includes(width)) await page.screenshot({ path: path.join(screenshots, `portfolio-${width}.png`), fullPage: true });
    assert.deepEqual(errors, []);
    await context.close();
    console.log(`PASS ${width}px, no JavaScript, complete uncropped previews, keyboard and touch targets`);
  }
  if (process.env.TEST_DOWNLOADS === '1') {
    const context = await browser.newContext({ acceptDownloads: true });
    const page = await context.newPage();
    await page.goto(base, { waitUntil: 'networkidle' });
    for (const name of ['Currie','Radium']) {
      const article = page.locator(`article.${name.toLowerCase()}`);
      const [download] = await Promise.all([page.waitForEvent('download'), article.getByRole('link', { name: 'Download PDF', exact: true }).click()]);
      assert.equal(download.suggestedFilename(), `${name}-Investor-Portfolio.pdf`);
      const downloaded = await fs.readFile(await download.path());
      const local = await fs.readFile(path.join(assetDir, `${name}-Investor-Portfolio.pdf`));
      const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
      assert.equal(hash(downloaded), hash(local));
      const href = await article.getByRole('link', {name: 'View PDF',exact: true}).getAttribute('href');
      const response = await context.request.get(new URL(href, page.url()).href);
      assert.equal(response.status(), 200);
      assert.match(response.headers()['content-type'], /application\/pdf/);
      assert.equal(hash(await response.body()), hash(local));
      console.log(`PASS ${name} actual PDF response and browser download SHA256`);
    }
    await context.close();
  }
} finally { await browser.close(); }
