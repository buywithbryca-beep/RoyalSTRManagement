import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, join } from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'qa');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
const results = [];
try {
  for (const width of [320, 390, 768, 1024, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: width < 700 ? 844 : 1000 }, deviceScaleFactor: 1, offline: true });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('file://' + join(root, 'index.html'));
    await page.evaluate(() => document.fonts.ready);
    const info = await page.evaluate(() => ({
      width: innerWidth, scroll: document.documentElement.scrollWidth,
      fonts: [...document.fonts].map(f => ({family: f.family, status: f.status})),
      images: [...document.images].every(i => i.complete && i.naturalWidth > 0),
      headline: document.querySelector('h1').innerText.replace(/\s+/g, ' ').trim(),
      height: document.body.scrollHeight,
      headingSize: getComputedStyle(document.querySelector('h1')).fontSize,
      headingHeight: document.querySelector('h1').getBoundingClientRect().height,
      noindex: document.querySelector('meta[name="robots"]').content,
      brokenAnchors: [...document.querySelectorAll('a[href^="#"]')].filter(a => !document.querySelector(a.getAttribute('href'))).length,
      nestedAnchors: document.querySelectorAll('a a').length,
    }));
    assert.ok(info.scroll <= width, `Horizontal overflow at ${width}: ${info.scroll}`);
    assert.ok(info.images);
    assert.ok(info.fonts.every(f => f.status === 'loaded'));
    assert.equal(info.headline, 'A beautiful stay is only the beginning.');
    assert.ok(info.noindex.includes('noindex'));
    assert.equal(info.brokenAnchors, 0);
    assert.equal(info.nestedAnchors, 0);
    await page.screenshot({ path: join(out, `opening-${width}.png`), fullPage: true });
    const approachButton = page.locator('.intro button');
    await approachButton.click();
    await page.locator('#approach-dialog').waitFor({ state: 'visible' });
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#approach-dialog').evaluate(d => d.open), false);
    assert.equal(await approachButton.evaluate(b => document.activeElement === b), true);
    await approachButton.click();
    await page.locator('#approach-enquire').click();
    assert.equal(await page.locator('#enquiry-dialog').evaluate(d => d.open), true);
    assert.equal(await page.locator('#approach-dialog').evaluate(d => d.open), false);
    await page.locator('#enquiry-dialog [data-close]').click();
    await page.waitForFunction(() => !document.body.classList.contains('modal-open'));
    assert.equal(await page.locator('body').evaluate(b => b.classList.contains('modal-open')), false);
    await page.locator('.enquire').click();
    await page.locator('#lead-name').fill('Royal STR QA — mocked only');
    await page.locator('#lead-email').fill('qa-mocked@example.invalid');
    await page.locator('#lead-city').fill('Calgary');
    await page.locator('#lead-stage').selectOption('exploring');
    await page.locator('#lead-consent').check();
    await page.locator('.form-submit').click();
    await page.waitForFunction(() => document.querySelector('#form-status').dataset.state === 'error');
    assert.ok((await page.locator('#form-status').innerText()).includes('could not confirm'));
    assert.ok((await page.locator('#lead-name').inputValue()).includes('mocked only'));
    await page.screenshot({ path: join(out, `enquiry-${width}.png`), fullPage: true });
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.enquire').evaluate(b => document.activeElement === b), true);
    assert.deepEqual(errors, []);
    results.push({ ...info, offlineError: 'passed', dialogKeyboardFocus: 'passed', runtimeErrors: errors });
    await context.close();
  }
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const requests = [];
  await page.route('https://**/functions/v1/royal-str-lead', async route => {
    const data = route.request().postDataJSON();
    requests.push(data);
    await route.fulfill({ status: requests.length === 1 ? 503 : 200, contentType: 'application/json', body: JSON.stringify(requests.length === 1 ? {ok: false} : {ok: true}) });
  });
  await page.goto('file://' + join(root, 'index.html'));
  await page.locator('.enquire').click();
  await page.locator('.form-submit').click();
  assert.equal(requests.length, 0, 'Invalid form should not submit');
  await page.locator('#lead-name').fill('Royal STR QA — mocked only');
  await page.locator('#lead-email').fill('qa-mocked@example.invalid');
  await page.locator('#lead-city').fill('Calgary');
  await page.locator('#lead-stage').selectOption('exploring');
  await page.locator('#lead-consent').check();
  await page.locator('.form-submit').click();
  await page.waitForFunction(() => document.querySelector('#form-status').dataset.state === 'error');
  await page.locator('.form-submit').click();
  await page.waitForFunction(() => document.querySelector('#form-status').dataset.state === 'success');
  assert.equal(requests.length, 2);
  assert.equal(requests[0].requestId, requests[1].requestId, 'Retry must reuse the idempotency ID');
  assert.equal(await page.locator('#lead-name').inputValue(), '');
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior), 'auto');
  await page.keyboard.press('Escape');
  await page.screenshot({ path: join(out, 'opening-phone.png'), fullPage: true });
  await context.close();
  await writeFile(join(out, 'results.json'), JSON.stringify({responsive: results, mockedFormRetry: 'passed', noLiveSubmission: true, reducedMotion: 'passed'}, null, 2) + '\n');
  console.log(JSON.stringify({responsive: results.map(r => ({width:r.width,height:r.height,heading:r.headingSize,headingHeight:r.headingHeight})), mockedFormRetry:'passed', noLiveSubmission:true}, null, 2));
} finally {
  await browser.close();
}
