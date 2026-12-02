import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFile, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const base='http://127.0.0.1:8090';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
const results=[];
try {
 for(const width of [320,390,768,1440]) {
  for(const name of ['index','services','investor','portfolio']) {
   const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
   const page=await context.newPage();const errors=[];const remote=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith(base))remote.push(r.url());});
   await page.goto(base+'/'+name+'.html',{waitUntil:'networkidle'});
   await page.evaluate(async()=>{await Promise.all([...document.fonts].map(f=>f.load()));await document.fonts.ready;});
   await page.evaluate(async()=>{document.querySelectorAll('img').forEach(i=>i.loading='eager');await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));});
   const info=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,title:document.title,h1:[...document.querySelectorAll('h1')].map(h=>h.innerText.replace(/\s+/g,' ').trim()),fonts:[...document.fonts].map(f=>({family:f.family,status:f.status})),brokenImages:[...document.images].filter(i=>!i.complete||!i.naturalWidth).map(i=>i.src),badHash:[...document.querySelectorAll('a[href^="#"]')].map(a=>a.getAttribute('href')).filter(h=>h!=='#enquire'&&!document.querySelector(h)),nested:document.querySelectorAll('a a').length,noindex:document.querySelector('meta[name=robots]').content,steps:document.querySelectorAll('.sv-step').length,comps:document.querySelectorAll('.si-comp').length}));
   assert.ok(info.scroll<=width,`Overflow ${name}/${width}: ${info.scroll}`);
   assert.equal(info.h1.length,1);assert.equal(info.nested,0);assert.ok(info.noindex.includes('noindex'));assert.deepEqual(info.badHash,[]);
   assert.deepEqual(info.brokenImages,[],`Broken images ${name}/${width}`);
   assert.ok(info.fonts.every(f=>f.status==='loaded'));assert.deepEqual(remote,[],'Unexpected runtime dependency');assert.deepEqual(errors,[]);
   if(name==='index') {
    assert.equal(info.h1[0],'A beautiful stay is only the beginning.');
    const hero=await page.locator('.luna-cover>img').evaluate(i=>({src:i.src,w:i.clientWidth,h:i.clientHeight,nw:i.naturalWidth,nh:i.naturalHeight,fit:getComputedStyle(i).objectFit}));
    assert.equal(hero.fit,'contain');assert.ok(Math.abs(hero.w/hero.h-hero.nw/hero.nh)<.01,'Hero must preserve the entire frame');
    const original=await readFile(join(root,'assets/royalstr-magazine-stack-logo.png'));
    assert.equal(createHash('sha256').update(Buffer.from(hero.src.split(',')[1],'base64')).digest('hex'),createHash('sha256').update(original).digest('hex'));
    const compact=await page.locator('.luna-cover').evaluate(e=>{const r=e.getBoundingClientRect();const t=e.querySelector('.luna-cover-title').getBoundingClientRect();return {height:r.height,titleInside:t.top>=r.top&&t.bottom<=r.bottom&&t.right<=r.right,displayFont:getComputedStyle(e.querySelector('.luna-bigmark')).fontFamily,contrastFont:getComputedStyle(e.querySelector('.luna-bigmark em')).fontFamily};});
    assert.ok(compact.height<=(width<701?270:480),'Hero height must remain compact');assert.ok(compact.titleInside,'Title must be integrated in the hero, not a separate block');
    assert.ok(compact.displayFont.includes('Barlow Condensed'));assert.ok(compact.contrastFont.includes('Newsreader'));
    assert.equal(await page.locator('.luna-cover-copy,.luna-nameplate').count(),0,'Repeated left hero headline and separate nameplate must be removed');
   }
   if(name==='services')assert.equal(info.steps,11);
   if(name==='investor') {
    assert.equal(info.comps,9);assert.equal(info.steps,0);
    assert.equal(await page.locator('.si-seton-plan').evaluate(e=>e.open),true);
    for(const g of [0,5,7]) {
     await page.locator(`[data-growth="${g}"]`).click();
     const actual=await page.locator('.si-year strong').allTextContents();
     const expected=Array.from({length:5},(_,i)=>(45606*(1+g/100)**i).toLocaleString('en-CA',{style:'currency',currency:'CAD',maximumFractionDigits:0}));
     assert.deepEqual(actual,expected);
    }
    await page.locator('[data-growth="5"]').click();
    await page.locator('.si-hero').scrollIntoViewIfNeeded();await page.evaluate(()=>scrollTo(0,0));
   }
   if(width<700||name==='index') {
    await page.locator('.menu-trigger').click();assert.ok(await page.locator('#navigation-dialog').evaluate(d=>d.open));
    await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.body.classList.contains('modal-open'));
    assert.ok(await page.locator('.menu-trigger').evaluate(b=>b===document.activeElement));
   }
   await page.evaluate(()=>scrollTo(0,0));
   if(width===390||width===1440)await page.screenshot({path:join(root,'qa',`${name}-${width}.png`),fullPage:name==='index'||name==='portfolio'});
   results.push({page:name,width,overflow:false,steps:info.steps,comps:info.comps,images:'passed',fonts:'passed'});
   await context.close();
  }
 }
 const context=await browser.newContext({viewport:{width:390,height:844}});const page=await context.newPage();const submissions=[];
 await page.route('https://**/functions/v1/royal-str-lead',async route=>{submissions.push(route.request().postDataJSON());await route.fulfill({status:submissions.length===1?503:200,contentType:'application/json',body:JSON.stringify({ok:submissions.length!==1})});});
 await page.goto(base+'/index.html#enquire');await page.waitForFunction(()=>document.querySelector('#enquiry-dialog').open);
 await page.locator('.form-submit').click();assert.equal(submissions.length,0);
 await page.locator('#lead-name').fill('Royal STR mocked QA');await page.locator('#lead-email').fill('mock@example.invalid');await page.locator('#lead-city').fill('Calgary');await page.locator('#lead-stage').selectOption('exploring');await page.locator('#lead-consent').check();
 await page.locator('.form-submit').click();await page.waitForFunction(()=>document.querySelector('#form-status').dataset.state==='error');
 await page.locator('.form-submit').click();await page.waitForFunction(()=>document.querySelector('#form-status').dataset.state==='success');
 assert.equal(submissions.length,2);assert.equal(submissions[0].requestId,submissions[1].requestId);
 await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.body.classList.contains('modal-open'));
 await page.goto(base+'/investor.html');
 for(let i=0;i<2;i++) {
  const button=page.locator('.si-report .si-download').nth(i);const downloadEvent=page.waitForEvent('download');await button.click();const download=await downloadEvent;const bytes=await readFile(await download.path());const href=await button.getAttribute('data-download');const original=await readFile(join(root,'dist',href));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),createHash('sha256').update(original).digest('hex'));
 }
 await page.route('**/media/*.pdf',route=>route.fulfill({status:503,body:'Unavailable'}));
 await page.locator('.si-report .si-download').first().click();await page.waitForFunction(()=>document.querySelector('.si-download-status').dataset.state==='error');
 await context.close();
 await writeFile(join(root,'qa/results.json'),JSON.stringify({responsive:results,mockedEnquiryRetry:'passed',liveEnquiriesCreated:0,growthArithmetic:'passed',originalPdfDownloads:'passed',downloadFailure:'passed'},null,2)+'\n');
 console.log(JSON.stringify({responsivePages:results.length,mockedEnquiryRetry:'passed',liveEnquiriesCreated:0,growthArithmetic:'passed',originalPdfDownloads:'passed',downloadFailure:'passed'},null,2));
}finally{await browser.close();}
