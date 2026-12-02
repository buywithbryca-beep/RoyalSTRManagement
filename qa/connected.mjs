import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const browser=await chromium.launch({...fs.existsSync('/usr/bin/chromium')?{executablePath:'/usr/bin/chromium'}:{},headless:true,args:['--no-sandbox']});
const context=await browser.newContext({viewport:{width:390,height:900},reducedMotion:'reduce'});
const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto('file://'+root+'/index.html');
async function fill(email){
 await page.locator('#lead-name').fill('ROYAL STR browser QA - delete after test');
 await page.locator('#lead-email').fill(email);
 await page.locator('#lead-city').fill('TEST Calgary');
 await page.locator('#lead-stage').selectOption('exploring');
 await page.locator('#lead-message').fill('Automated integration test. Not a genuine enquiry.');
 await page.locator('#lead-consent').check();
}
const attempts=[];const statuses=[503,429,200];
await page.route('**/functions/v1/royal-str-lead',async route=>{
 attempts.push(route.request().postDataJSON());
 await new Promise(resolve=>setTimeout(resolve,120));
 const status=statuses.shift();
 await route.fulfill({status,contentType:'application/json',body:JSON.stringify({ok:status===200,code:status===429?'rate_limited':status===503?'unavailable':undefined})});
});
await fill('royal-str-ui-qa@example.com');
for(const expected of ['error','error','success']){
 await page.locator('.form-submit').click();
 await page.waitForFunction(state=>document.getElementById('form-status').dataset.state===state,expected);
 if(expected==='error')assert.equal(await page.locator('#lead-city').inputValue(),'TEST Calgary');
}
assert.equal(attempts.length,3);assert.equal(new Set(attempts.map(p=>p.requestId)).size,1);
assert.equal(await page.locator('#lead-name').inputValue(),'');
assert.equal(await page.locator('#lead-consent').isChecked(),false);
assert.equal(await page.locator('.form-submit').isDisabled(),false);
await page.unroute('**/functions/v1/royal-str-lead');
const result={mockedUiCases:['503 preserves input','429 preserves input','same request ID reused','200 confirmed success clears input'],live:null,errors};
if(process.argv.includes('--live')){
 const email='royal-str-browser-qa-'+Date.now()+'@example.com';
 await fill(email);
 const requestPromise=page.waitForRequest(request=>request.url().endsWith('/functions/v1/royal-str-lead'));
 const responsePromise=page.waitForResponse(response=>response.url().endsWith('/functions/v1/royal-str-lead'));
 await page.locator('.form-submit').click();
 const request=await requestPromise;const response=await responsePromise;
 assert.equal(response.status(),200);assert.equal((await response.json()).ok,true);
 await page.waitForFunction(()=>document.getElementById('form-status').dataset.state==='success');
 assert.match(await page.locator('#form-status').innerText(),/has been received/);
 assert.equal(await page.locator('#lead-email').inputValue(),'');
 result.live={requestId:request.postDataJSON().requestId,email,httpStatus:response.status(),uiConfirmed:true};
 await page.screenshot({path:path.join(root,'qa','lead-success-390.png')});
}
assert.deepEqual(errors,[]);
fs.writeFileSync(path.join(root,'qa','connected-results.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result,null,2));await browser.close();
