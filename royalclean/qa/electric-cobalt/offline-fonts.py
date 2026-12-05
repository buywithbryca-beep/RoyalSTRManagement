"""Finite public-font/PWA regression in fresh temporary profiles. No owner state/providers."""
from pathlib import Path
from datetime import datetime, timezone
import json, os, subprocess, tempfile, time, urllib.request
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
BASE='http://127.0.0.1:3129'
OUT=ROOT/'qa/electric-cobalt/offline-font-results.json'
result={'at':datetime.now(timezone.utc).isoformat(),'scope':'Real production service worker in temporary headless profile; no physical phone or real OPS state','checks':[],'errors':[],'external_requests':[]}
FONTS=['/clean/assets/fonts/GeistSerif-Regular.woff2','/clean/assets/fonts/GeistMono-Regular.woff2','/clean/assets/fonts/GeistMono-Medium.woff2']
def check(name,value):
    result['checks'].append({'name':name,'pass':bool(value)})
    print(('PASS ' if value else 'FAIL ')+name,flush=True)
    if not value:raise AssertionError(name)
def hook(ctx):
    def route(r):
        if r.request.url.startswith(BASE+'/'):r.continue_()
        else:result['external_requests'].append(r.request.url);r.abort()
    ctx.route('**/*',route)
    ctx.on('page',lambda p:p.on('pageerror',lambda e:result['errors'].append(str(e))))
def font_status(page):
    return page.evaluate('''async () => {
      const requested=['400 16px "Google Sans Flex Variable"','700 16px "Google Sans Flex Variable"','400 24px "Geist Serif"','400 16px "Geist Mono"','500 16px "Geist Mono"'];
      return Promise.all(requested.map(async request=>{const faces=await document.fonts.load(request);return {request,decoded:faces.length>0&&faces.every(f=>f.status==='loaded')};}));
    }''')
server=None
try:
    server=subprocess.Popen(['node','serve.mjs'],cwd=ROOT,env={**os.environ,'PORT':'3129','HOST':'127.0.0.1'},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    for _ in range(80):
        try:
            with urllib.request.urlopen(BASE+'/clean/') as r:
                if r.status==200:break
        except Exception:time.sleep(.1)
    else:raise RuntimeError('QA server not ready')
    with tempfile.TemporaryDirectory(prefix='cobalt-offline-') as profile,sync_playwright() as p:
        ctx=p.chromium.launch_persistent_context(profile,headless=True,viewport={'width':390,'height':844});hook(ctx)
        page=ctx.pages[0];page.on('pageerror',lambda e:result['errors'].append(str(e)))
        page.goto(BASE+'/clean/');page.locator('.topbar').wait_for()
        print("Waiting for actual worker installation",flush=True)
        page.evaluate("async()=>{await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(new Error(\"Worker installation timeout\")),60000))]);}")
        page.reload(wait_until='networkidle');page.locator('.topbar').wait_for()
        page.wait_for_function('navigator.serviceWorker.controller !== null',timeout=20000)
        check('Actual scoped service worker controls /clean/',page.evaluate('navigator.serviceWorker.controller?.scriptURL.endsWith("/clean/sw.js")'))
        online=font_status(page);result['online_fonts']=online
        check('Every requested local font/weight decodes online',all(f['decoded'] for f in online))
        cache_urls=page.evaluate('''async()=>{const out=[];for(const k of await caches.keys())for(const r of await (await caches.open(k)).keys())out.push(r.url);return out;}''')
        result['cache_asset_count']=len(cache_urls)
        check('Three explicit public Geist files are precached',all(BASE+f in cache_urls for f in FONTS))
        check('Hashed Google Sans Flex files are precached',any('/assets/google-sans-flex' in u and u.endswith('.woff2') for u in cache_urls))
        check('No API/auth/private/provider responses in cache',all(u.startswith(BASE+'/') and not any(s in u for s in ['/api/','/auth/','/backend/','/confidential/','supabase.co','blob:']) for u in cache_urls))
        check('Only immutable assets, explicit public files and empty shell cached',all(u==BASE+'/clean/' or '/assets/' in u for u in cache_urls))
        shell=page.evaluate('''async()=>{for(const k of await caches.keys()){const r=await (await caches.open(k)).match('/clean/');if(r)return r.text();}return '';}''')
        check('Offline shell theme is Pure White','name="theme-color" content="#FFFFFF"' in shell)
        check('Offline shell includes mobile safe-area viewport','viewport-fit=cover' in shell)
        check('Offline shell remains empty of business/session records','<div id="root"></div>' in shell and 'Maya' not in shell and 'Seton Social' not in shell)
        ctx.close()
        ctx=p.chromium.launch_persistent_context(profile,headless=True,viewport={'width':390,'height':844});hook(ctx);ctx.set_offline(True)
        page=ctx.pages[0];page.on('pageerror',lambda e:result['errors'].append(str(e)))
        page.goto(BASE+'/clean/job/rooms');page.locator('.topbar').wait_for()
        check('Offline deep route opens after profile close and reopen',page.url.endswith('/clean/job/rooms'))
        offline=font_status(page);result['offline_fonts']=offline
        for f in offline:check('Offline reopened exact font '+f['request'],f['decoded'])
        check('Offline White primary canvas',page.evaluate('getComputedStyle(document.documentElement).backgroundColor')=='rgb(255, 255, 255)')
        ctx.close()
    check('No browser runtime errors',not result['errors'])
    check('No external provider/application requests',not result['external_requests'])
finally:
    OUT.write_text(json.dumps(result,indent=2)+'\n')
    if server:
        server.terminate()
        try:server.wait(timeout=5)
        except subprocess.TimeoutExpired:server.kill();server.wait()
    print('Report: '+str(OUT),flush=True)
