"""Isolated C3/C4 browser checks. Run python3 qa/media/checks.py.
Uses only existing local dependencies and a temporary loopback HTTP server.
Does not alter App/main/package, production services, or the user's browser.
"""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from datetime import datetime, timezone
import base64
import json
import subprocess
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
BUILD = ROOT / 'qa/media/build'
REPORT = ROOT / 'qa/media/results.json'
BASE = 'http://127.0.0.1:3113'
result = {'scope': 'isolated device-only media/PWA tests; no production calls', 'checked_at': datetime.now(timezone.utc).isoformat(), 'checks': [], 'errors': [], 'external_requests': []}

def check(name, value):
    result['checks'].append({'name': name, 'pass': bool(value)})
    if not value:
        raise AssertionError(name)

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs): super().__init__(*args, directory=str(BUILD), **kwargs)
    def do_GET(self):
        if self.path.split('?')[0] in ['/clean/', '/clean/job/rooms/bedroom', '/', '/guest/private', '/clean/auth/test']:
            self.path = '/index.html'
        return super().do_GET()
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store' if self.path.endswith('.html') else 'public, max-age=31536000, immutable')
        super().end_headers()
    def log_message(self, *args): pass

subprocess.run([str(ROOT/'node_modules/.bin/vite'), 'build', '--config', 'qa/media/vite.config.mjs'], cwd=ROOT, check=True)
server = ThreadingHTTPServer(('127.0.0.1', 3113), Handler)
Thread(target=server.serve_forever, daemon=True).start()
image = (ROOT/'public/clean/assets/icons/icon-192.png').read_bytes()
payload = {'name': 'bedroom.png', 'mimeType': 'image/png', 'buffer': image}
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        context = browser.new_context(viewport={'width': 390, 'height': 844}, service_workers='allow')
        context.route('**/*', lambda route: route.continue_() if route.request.url.startswith(BASE) else (result['external_requests'].append(route.request.url), route.abort())[-1])
        page = context.new_page()
        page.on('pageerror', lambda error: result['errors'].append(str(error)))
        page.goto(BASE+'/clean/', wait_until='networkidle')
        page.wait_for_function('!!window.media')
        page.get_by_role('button', name='Got it · hide these instructions').click()
        page.reload(wait_until='networkidle')
        check('install help explicit dismissal persists on reload', page.get_by_role('heading', name='Add to your home screen').count() == 0)
        check('camera has image accept and environment capture', page.locator('input[capture="environment"]').get_attribute('accept') == 'image/*')
        check('separate library allows multiple images', page.locator('input[multiple]').count() == 1)
        page.evaluate('window.events=[];window.addEventListener("royalclean:media-change", e=>window.events.push(e.detail))')
        page.locator('input[multiple]').set_input_files(payload)
        page.wait_for_function('window.lastStatus && window.lastStatus.pending===0 && window.lastStatus.unsaved===0')
        page.get_by_role('button', name='View photo bedroom.png').wait_for()
        check('real saved thumbnail loads', page.locator('.media-thumbnail img').evaluate('(image)=>image.complete&&image.naturalWidth>0'))
        saved = page.evaluate('async()=>{let r=(await media.listPracticeMedia("practice-willow"))[0];return {id:r.id,size:r.size,type:r.type,bytes:Array.from(new Uint8Array(await r.blob.arrayBuffer()))}}')
        check('stored original bytes are unchanged', bytes(saved['bytes']) == image)
        check('persisted-only metadata count and event', page.evaluate('async()=>{let c=await media.countPracticeMedia("practice-willow");return c.persistedOnly&&c.persistedCount===1&&events.some(e=>e.pending>0)}'))
        page.get_by_role('button', name='View photo bedroom.png').click()
        check('full photo uses modal dialog', page.locator('dialog').evaluate('(d)=>d.open'))
        page.get_by_role('button', name='Close photo preview').click()
        page.get_by_label('Caption optional').fill('Practice bedroom after cleaning')
        check('unsaved caption locks parent navigation', page.evaluate('media.hasPendingMedia()'))
        page.get_by_role('button', name='Save caption on device').click()
        page.wait_for_function('!media.hasPendingMedia()')
        page.reload(wait_until='networkidle')
        check('original and caption survive normal reload', page.get_by_label('Caption optional').input_value() == 'Practice bedroom after cleaning')
        page.evaluate('()=>{window.oldPut=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(v,k){if(this.name==="blobs")throw new DOMException("Blocked QA write","QuotaExceededError");return window.oldPut.apply(this,arguments)}}')
        page.get_by_role('button', name='Replace photo', exact=True).click()
        page.get_by_label('Choose replacement photo').set_input_files({'name': 'replacement.png', 'mimeType': 'image/png', 'buffer': image})
        page.get_by_role('button', name='Retry local save').wait_for()
        check('failed replacement retains visible File and guard', page.locator('.media-draft img').count() == 1 and page.evaluate('media.hasPendingMedia()'))
        check('aborted replacement preserves original metadata and Blob', page.evaluate('async()=>{let r=(await media.listPracticeMedia("practice-willow"))[0];return r.name==="bedroom.png"&&r.caption==="Practice bedroom after cleaning"&&r.blob.size===r.size}'))
        check('failed-draft close limitation disclosed honestly', page.get_by_text('Failed files that could not enter IndexedDB cannot survive a forced close.', exact=False).count() == 1)
        page.evaluate('()=>{IDBObjectStore.prototype.put=window.oldPut}')
        page.get_by_role('button', name='Retry local save').click()
        page.wait_for_function('!media.hasPendingMedia()')
        page.get_by_role('button', name='View photo replacement.png').wait_for()
        check('retry confirms replacement and clears failure', True)
        page.evaluate('window.__locked=true')
        check('submitted lock blocks service boundary not just UI', page.evaluate('async()=>{try{await media.updatePracticeMediaCaption({jobId:"practice-willow",scope:"room",key:"bedroom"},(await media.listPracticeMedia("practice-willow"))[0].id,"bad");return false}catch(e){return e.message.includes("locked")}}'))
        page.evaluate('window.__locked=false;media.clearPracticeMediaFailure({jobId:"practice-willow",scope:"room",key:"bedroom"})')
        encoded = base64.b64encode(image).decode()
        page.evaluate('(b64)=>{let bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));window.testFile=new File([bytes],"test.png",{type:"text/plain"})}', encoded)
        check('actual decoder accepts real PNG despite misleading MIME', page.evaluate('async()=>{let r=await media.savePracticeMedia({jobId:"practice-willow",scope:"issue",key:"decoder"},testFile);return r.type==="image/png"}'))
        check('corrupt signature-only image rejected by actual browser decode', page.evaluate('async()=>{try{await media.savePracticeMedia({jobId:"practice-willow",scope:"issue",key:"bad"},new File([new Uint8Array([137,80,78,71,13,10,26,10])],"bad.png",{type:"image/png"}));return false}catch(e){media.clearPracticeMediaFailure({jobId:"practice-willow",scope:"issue",key:"bad"});return e.message.includes("decode")}}'))
        check('HEIC honest JPEG selection error', page.evaluate('async()=>{try{await media.savePracticeMedia({jobId:"practice-willow",scope:"issue",key:"heic"},new File(["HEIC"],"phone.heic",{type:"image/heic"}));return false}catch(e){media.clearPracticeMediaFailure({jobId:"practice-willow",scope:"issue",key:"heic"});return e.message.includes("JPEG")&&e.message.includes("not supported")}}'))
        check('15 MiB limit enforced', page.evaluate('async()=>{try{await media.savePracticeMedia({jobId:"practice-willow",scope:"issue",key:"large"},new File([new Uint8Array(15*1024*1024+1)],"large.png"));return false}catch(e){media.clearPracticeMediaFailure({jobId:"practice-willow",scope:"issue",key:"large"});return e.message.includes("15 MiB")}}'))
        check('fictional job allowlist rejects without stale global lock', page.evaluate('async()=>{try{await media.savePracticeMedia({jobId:"real-job",scope:"room",key:"room"},testFile);return false}catch(e){return e.message.includes("fictional")&&!media.hasPendingMedia()}}'))
        check('cleaner cannot mutate reference at boundary', page.evaluate('async()=>{try{await media.savePracticeMedia({jobId:"practice-willow",scope:"reference",key:"setup"},testFile);return false}catch(e){media.clearPracticeMediaFailure({jobId:"practice-willow",scope:"reference",key:"setup"});return e.message.includes("read only")}}'))
        page.evaluate('window.__manager=true')
        check('manager reference reorder is persisted atomically', page.evaluate('async()=>{let t={jobId:"practice-willow",scope:"reference",key:"setup"};let a=await media.savePracticeMedia(t,testFile);let b=await media.savePracticeMedia(t,testFile);await media.reorderPracticeMedia(t,[b.id,a.id]);let r=(await media.listPracticeMedia("practice-willow")).filter(r=>r.scope==="reference");return r[0].id===b.id&&r[1].id===a.id&&r.every(r=>r.blob.size===testFile.size)}'))
        page.evaluate('changeContext({scope:"reference",keyName:"setup",editable:true})')
        page.get_by_role('button', name='Move up').first.wait_for()
        check('practice manager has simple ordering controls', page.get_by_role('button', name='Move down').count() == 2)
        page.evaluate('window.__manager=false;media.setPracticeMediaAccessGuard({isJobLocked:()=>window.__locked,isPracticeManager:()=>window.__manager})')
        page.get_by_text('Reference photos are read only for cleaners, not cleaner evidence.', exact=True).wait_for()
        check('cleaner reference is read only', page.get_by_role('button', name='Move down').count() == 0 and page.get_by_role('button', name='Take photo').count() == 0)
        page.evaluate('window.__manager=true')
        check('40 per job including all scopes, 41st refused', page.evaluate('async()=>{let t={jobId:"practice-willow",scope:"inventory",key:"limit"};let n=(await media.countPracticeMedia(t.jobId)).persistedCount;for(let i=n;i<40;i++)await media.savePracticeMedia(t,testFile);try{await media.savePracticeMedia(t,testFile);return false}catch(e){media.clearPracticeMediaFailure(t);return e.message.includes("40")&&(await media.countPracticeMedia(t.jobId)).persistedCount===40}}'))
        page.evaluate('changeContext({scope:"room",keyName:"bedroom",editable:false})')
        page.get_by_text('Read only. This job is locked or not active; photo changes are disabled.', exact=True).wait_for()
        check('submitted UI is noneditable', page.get_by_role('button', name='Replace photo', exact=True).count() == 0)
        page.evaluate('changeContext({scope:"room",keyName:"bedroom",editable:true})')
        page.get_by_role('button', name='Delete', exact=True).wait_for()
        page.once('dialog', lambda dialog: dialog.dismiss())
        page.get_by_role('button', name='Delete', exact=True).click()
        check('delete cancel preserves original', page.get_by_role('button', name='View photo replacement.png').count() == 1)
        page.once('dialog', lambda dialog: dialog.accept())
        page.get_by_role('button', name='Delete', exact=True).click()
        page.wait_for_function('!media.hasPendingMedia()')
        page.get_by_text('No saved practice photos in this section yet.', exact=True).wait_for()
        check('confirmed delete removes saved original', True)
        page.evaluate('()=>{window.oldOpen=IDBFactory.prototype.open;IDBFactory.prototype.open=function(){return {}}}')
        page.locator('input[multiple]').set_input_files(payload)
        page.get_by_role('button', name='Retry local save').wait_for(timeout=15000)
        check('blocked IDB open times out visibly and retains draft', page.get_by_text('Photo storage did not open in time.', exact=False).count() > 0 and page.evaluate('media.hasPendingMedia()'))
        page.evaluate('()=>{IDBFactory.prototype.open=window.oldOpen}')
        page.get_by_role('button', name='Retry local save').click()
        page.wait_for_function('!media.hasPendingMedia()')
        page.get_by_role('button', name='View photo bedroom.png').wait_for()
        check('blocked-open retry can commit without a hanging lock', True)
        # Production worker installed against no-store HTML in this isolated origin.
        page.evaluate('async()=>{window.reg=await pwa.registerPwa();await navigator.serviceWorker.ready}')
        page.reload(wait_until='networkidle')
        page.wait_for_function('!!navigator.serviceWorker.controller')
        keys = page.evaluate('async()=>{let c=await caches.open("royalclean-shell-v1");return (await c.keys()).map(r=>new URL(r.url).pathname)}')
        check('SW caches immutable bundle and explicit public fixtures', any(k.startswith('/assets/') for k in keys) and '/clean/assets/seton-social/kitchen.webp' in keys)
        check('SW cache excludes all confidential paths and raw HTML', all(not any(s in k for s in ['/api/','/auth/','/guest/','/access/']) for k in keys) and page.evaluate('async()=>{let r=await(await caches.open("royalclean-shell-v1")).match("/clean/");return !(await r.text()).includes("CONFIDENTIAL_SENTINEL")}'))
        check('worker scope cleaner only', page.evaluate('navigator.serviceWorker.controller.scriptURL.endsWith("/clean/sw.js")&&reg.scope.endsWith("/clean/")') if page.evaluate('!!window.reg') else page.evaluate('async()=>{let r=await navigator.serviceWorker.getRegistration();return r.scope.endsWith("/clean/")}'))
        context.set_offline(True)
        page.goto(BASE+'/clean/job/rooms/bedroom', wait_until='networkidle')
        page.wait_for_function('!!window.media')
        check('offline /clean/ deep navigation reopens safe shell', page.locator('#private-sentinel').count() == 0)
        check('offline fixture asset available', page.evaluate('async()=>{let r=await fetch("/clean/assets/seton-social/kitchen.webp");return r.ok}'))
        check('offline confidential path gets no shell fallback', page.evaluate('async()=>{try{await fetch("/clean/auth/test");return false}catch{return true}}'))
        context.set_offline(False)
        page.evaluate('async()=>{window.reg=await pwa.registerPwa()}')
        worker = BUILD/'clean/sw.js'
        worker.write_text(worker.read_text().replace("royalclean-shell-v1", "royalclean-shell-qa-update"))
        page.evaluate('async()=>{await reg.update()}')
        page.wait_for_function('!!reg.waiting')
        check('new worker stays waiting and preserves active cache before approval', page.evaluate('async()=>reg.waiting.state==="installed"&&(await caches.keys()).includes("royalclean-shell-v1")'))
        page.evaluate('media.setPracticeMediaDraftState("qa-update-lock","practice-willow",1)')
        check('explicit update blocked while local draft exists', page.evaluate('async()=>!(await pwa.applyPwaUpdate())&&!!reg.waiting'))
        page.evaluate('media.setPracticeMediaDraftState("qa-update-lock","practice-willow",0)')
        with page.expect_navigation(wait_until='networkidle'):
            page.evaluate('async()=>await pwa.applyPwaUpdate()')
        check('explicit update activates and reloads only after draft clears', page.evaluate('async()=>{let k=await caches.keys();return k.includes("royalclean-shell-qa-update")&&!k.includes("royalclean-shell-v1")}'))
        page.goto(BASE+'/', wait_until='networkidle')
        check('landing is not controlled by cleaner worker', page.evaluate('navigator.serviceWorker.controller===null'))
        check('no runtime JavaScript errors', not result['errors'])
        check('no external/provider requests', not result['external_requests'])
        browser.close()
finally:
    server.shutdown()
    server.server_close()
    REPORT.write_text(json.dumps(result, indent=2)+'\n')
    print(json.dumps(result, indent=2))
