import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

// Optional QA: npm install --no-save playwright && npx playwright install chromium
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const browser = await chromium.launch({ ...(fs.existsSync('/usr/bin/chromium') ? {executablePath:'/usr/bin/chromium'} : {}), headless:true, args:['--no-sandbox'] });
const results = [];
for (const width of [320,390,768,1440]) {
  const context = await browser.newContext({viewport:{width,height:900},offline:true,reducedMotion:'reduce'});
  const page = await context.newPage();
  const errors = [];
  const external = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (/^https?:/.test(request.url())) external.push(request.url()); });
  await page.goto('file://' + root + '/index.html');
  await page.evaluate(async () => {
    document.querySelectorAll('img').forEach(image => image.loading = 'eager');
    await Promise.all([...document.images].map(image => image.decode()));
    await document.fonts.ready;
  });
  assert.equal(await page.locator('.story-card').count(), 3);
  assert.equal(await page.locator('.questions details').count(), 3);
  assert.equal(await page.locator('h1').count(), 1);
  assert.equal(await page.locator('#experiences').count(), 0);
  assert.equal(await page.locator('#open-menu').isVisible(), width <= 800);
  assert.equal(await page.locator('.desktop-nav').isVisible(), width > 800);
  assert.match(await page.locator('.stories-head h2').innerText(), /We'll help you build/);
  assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'),'noindex, nofollow, noarchive');
  const layout = await page.evaluate(() => ({
    width:innerWidth, scroll:document.documentElement.scrollWidth,
    border:getComputedStyle(document.body).borderTopWidth,
    panels:['.masthead','.principles','.approach','.stories','.long-view','.faq','.contact'].map(selector => getComputedStyle(document.querySelector(selector)).backgroundColor),
    fonts:document.fonts.check('400 16px Outfit') && document.fonts.check('italic 400 16px "Bodoni Moda"'),
    images:[...document.images].map(image => ({width:image.naturalWidth,height:image.naturalHeight,loaded:image.complete})),
    nested:document.querySelectorAll('a a,button a,button button').length,
    deadAnchors:[...document.querySelectorAll('a[href^="#"]')].filter(link => !document.querySelector(link.getAttribute('href'))).length
  }));
  assert.ok(layout.scroll <= width, `Overflow at ${width}: ${layout.scroll}`);
  assert.ok(layout.fonts);
  assert.equal(layout.nested,0);
  assert.equal(layout.deadAnchors,0);
  assert.equal(layout.images.length,4);
  assert.equal(layout.images[0].width,2048);
  assert.equal(layout.images[0].height,1356);
  for (const image of layout.images) assert.ok(image.loaded && image.width > 0);
  const masthead = await page.locator('.giant-brand').boundingBox();
  assert.ok(masthead.x >= 0 && masthead.x + masthead.width <= width);
  for (let index=0; index<3; index++) {
    const trigger = page.locator('.story-card').nth(index);
    await trigger.click();
    assert.ok(await page.locator('#story-dialog').evaluate(dialog => dialog.open));
    assert.ok((await page.locator('#story-copy').innerText()).length > 100);
    await page.keyboard.press('Escape');
    assert.ok(!await page.locator('#story-dialog').evaluate(dialog => dialog.open));
    assert.ok(await trigger.evaluate(element => document.activeElement === element));
    assert.ok(!await page.locator('body').evaluate(body => body.classList.contains('modal-open')));
  }
  await page.locator('.story-card').nth(0).click();
  await page.locator('#story-contact').click();
  await page.waitForTimeout(40);
  assert.equal(new URL(page.url()).hash,'#contact');
  assert.equal(await page.evaluate(() => document.activeElement.id),'lead-name');
  assert.ok(!await page.locator('#story-dialog').evaluate(dialog => dialog.open));
  for (const faq of await page.locator('.questions details').all()) {
    await faq.locator('summary').click();
    assert.ok(await faq.evaluate(element => element.open));
    await faq.locator('summary').press('Enter');
    assert.ok(!await faq.evaluate(element => element.open));
  }
  if (width <= 800) {
    await page.locator('#open-menu').click();
    assert.ok(await page.locator('#navigation-dialog').evaluate(dialog => dialog.open));
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.activeElement.id),'open-menu');
    await page.locator('#open-menu').click();
    await page.locator('#navigation-dialog a[href="#questions"]').click();
    await page.waitForTimeout(40);
    assert.equal(new URL(page.url()).hash,'#questions');
    assert.ok(!await page.locator('#navigation-dialog').evaluate(dialog => dialog.open));
  }
  await page.locator('#lead-form button[type="submit"]').click();
  assert.equal(await page.locator('#form-status').innerText(),'');
  assert.equal(await page.locator('#lead-name').evaluate(input => input.validity.valueMissing),true);
  await page.locator('#lead-name').fill('Design review test');
  await page.locator('#lead-email').fill('not-an-email');
  assert.equal(await page.locator('#lead-email').evaluate(input => input.validity.typeMismatch),true);
  await page.locator('#lead-email').fill('review@example.com');
  await page.locator('#lead-city').fill('Calgary');
  await page.locator('#lead-stage').selectOption('exploring');
  await page.locator('#lead-consent').check();
  await page.locator('#lead-form button[type="submit"]').click();
  await page.waitForFunction(() => document.getElementById('form-status').dataset.state === 'error');
  assert.match(await page.locator('#form-status').innerText(),/could not confirm receipt/);
  assert.equal(await page.locator('#lead-name').inputValue(),'Design review test');
  assert.equal(external.length,1);
  assert.ok(external[0].endsWith('/functions/v1/royal-str-lead'));
  assert.deepEqual(errors,[]);
  await page.locator('#lead-form').evaluate(form => form.reset());
  await page.locator('#form-status').evaluate(element => element.textContent='');
  await page.evaluate(() => scrollTo(0,0));
  if (width===390 || width===1440) {
    await page.screenshot({path:path.join(root,'qa',`page-${width}.png`),fullPage:true});
    await page.screenshot({path:path.join(root,'qa',`hero-${width}.png`)});
  }
  results.push({width,status:'passed',...layout,consoleErrors:errors,externalRequests:external.length});
  await context.close();
}
await browser.close();
fs.writeFileSync(path.join(root,'qa','results.json'),JSON.stringify(results,null,2)+'\n');
console.log(JSON.stringify(results,null,2));
