"""Finite design checks: existing dist, isolated synthetic browser, all external traffic intercepted.
Run with phase before or after. Screenshots live OUTSIDE source repository.
No owner browser, real authentication, live writes or physical-phone claims.
"""
from pathlib import Path
from datetime import datetime, timezone
import ast
import json
import os
import subprocess
import sys
import time
import urllib.request
from playwright.sync_api import sync_playwright

ROOT = Path(os.environ.get('ROYALCLEAN_QA_ROOT', str(Path(__file__).resolve().parents[2])))
OUT = Path(os.environ.get('ROYALCLEAN_QA_OUT', '/tmp/royalclean-electric-cobalt-evidence'))
PHASE = sys.argv[1]
assert PHASE in ('before', 'after')
BASE = 'http://127.0.0.1:3125'
report = {'phase': PHASE, 'at': datetime.now(timezone.utc).isoformat(), 'scope': 'Headless synthetic practice and fully intercepted OPS fixtures; no owner state, providers, camera/GPS or installation acceptance', 'checks': [], 'errors': [], 'snapshots': [], 'external': []}
# Reuse reviewed native fixture constants and helpers, not the harness main/server.
source = ROOT / 'qa/ops_manager_browser.py'
tree = ast.parse(source.read_text())
body = []
for node in tree.body:
    if isinstance(node, ast.Assign) and any(isinstance(t, ast.Name) and t.id == 'server' for t in node.targets):
        break
    body.append(node)
ns = {'__file__': str(source)}
exec(compile(ast.Module(body=body, type_ignores=[]), str(source), 'exec'), ns)
ns['BASE'] = BASE

def check(name, value):
    report['checks'].append({'name': name, 'pass': bool(value)})
    print(('PASS ' if value else 'FAIL ') + name, flush=True)
    if not value:
        raise AssertionError(name)

def audit(page, name, screenshot=False):
    page.wait_for_timeout(160)
    page.evaluate('document.fonts.ready')
    if PHASE == 'after':
        loaded = page.evaluate('''async () => {
          const faces = await Promise.all([
            document.fonts.load('400 16px "Google Sans Flex Variable"'),
            document.fonts.load('400 24px "Geist Serif"'),
            document.fonts.load('500 20px "Geist Mono"')
          ]);
          return faces.map(group=>group.length>0 && group.every(face=>face.status==='loaded'));
        }''')
        check(name + ' all exact local fonts decoded', all(loaded))
    check(name + ' no caught registration fixture error', page.get_by_text("Cannot read properties of undefined (reading 'waiting')", exact=True).count() == 0)
    check(name + ' no horizontal page overflow', page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
    info = page.evaluate("""() => {
      const selectors = ['.topbar','.primary-button','.tile-icon','.nav-link.selected','.manager-shell','.manager-nav-active','.manager-button','.ops-login','.clock-time','.manager-header-clock time','.flow-field input'];
      const result = {width:innerWidth, height:innerHeight, bodyBackground:getComputedStyle(document.documentElement).backgroundColor, nodes:{}};
      for (const selector of selectors) {
        const el=document.querySelector(selector); if(!el)continue;
        const s=getComputedStyle(el),r=el.getBoundingClientRect();
        result.nodes[selector]={color:s.color,background:s.backgroundColor,font:s.fontFamily,fontSize:s.fontSize,border:s.borderColor,x:r.x,y:r.y,width:r.width,height:r.height};
      }
      return result;
    }""")
    report['snapshots'].append({'name': name, **info})
    if PHASE == 'after':
        check(name + ' white primary canvas', info['bodyBackground'] == 'rgb(255, 255, 255)')
        contrast = page.evaluate('''() => {
          const rgb = value => {const c=(value.match(/[\\d.]+/g)||[]).map(Number);return value.startsWith('color(srgb')?c.map((v,i)=>i<3?v*255:v):c;};
          const lum = c => c.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
          const ratio = (a,b) => {const v=[lum(a),lum(b)].sort((x,y)=>x-y);return (v[1]+.05)/(v[0]+.05)};
          const failures=[]; let checked=0;
          for(const el of document.querySelectorAll('body *')) {
            if(![...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()) || el.closest('[disabled],script,style,option')) continue;
            const s=getComputedStyle(el),r=el.getBoundingClientRect();
            if(!r.width||!r.height||s.visibility!=='visible'||s.display==='none')continue;
            let bg=[255,255,255],node=el;
            while(node){const c=rgb(getComputedStyle(node).backgroundColor); if(c.length>=3 && (c.length<4||c[3]>=.99)){bg=c;break;} node=node.parentElement;}
            const fg=rgb(s.color); if(fg.length<3)continue;
            const large=parseFloat(s.fontSize)>=24||(parseFloat(s.fontSize)>=18.66&&parseFloat(s.fontWeight)>=700);
            const result=ratio(fg,bg),minimum=large?3:4.5; checked++;
            if(result+1e-6<minimum) failures.push({tag:el.tagName,class:el.className,text:el.textContent.trim().slice(0,75),color:s.color,background:bg,ratio:result,minimum});
          }
          return {checked,failures};
        }''')
        report['snapshots'][-1]['rendered_contrast'] = contrast
        check(name + ' sampled rendered text AA contrast', not contrast['failures'])
        if '.primary-button' in info['nodes']:
            check(name + ' accessible cobalt primary action', info['nodes']['.primary-button']['background'] == 'rgb(31, 79, 214)')
        if '.tile-icon' in info['nodes']:
            check(name + ' cobalt module icon', info['nodes']['.tile-icon']['background'] == 'rgb(47, 107, 255)')
    if screenshot:
        page.screenshot(path=str(OUT / PHASE / (name.replace(' ', '-')+'.png')), full_page=True)

server = None
try:
    (OUT / PHASE).mkdir(parents=True, exist_ok=True)
    server = subprocess.Popen(['node','serve.mjs'], cwd=ROOT, env={**os.environ,'PORT':'3125','HOST':'127.0.0.1'}, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(80):
        try:
            with urllib.request.urlopen(BASE+'/clean/') as response:
                if response.status == 200: break
        except Exception: time.sleep(.1)
    else: raise RuntimeError('Fixture server not ready')
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        for width in [375,390,430,1440]:
            ctx = browser.new_context(viewport={'width':width,'height':900}, service_workers='block', reduced_motion='reduce')
            ctx.route('**/*', ns['intercept']({}))
            # Playwright's blocked worker register resolves undefined. Supply the
            # complete inert registration contract, not an app code change.
            ctx.add_init_script("navigator.serviceWorker.register = async () => ({waiting:null,installing:null,addEventListener(){},update:async()=>{},unregister:async()=>true});")
            page = ctx.new_page()
            page.on('pageerror', lambda e: report['errors'].append(str(e)))
            for slug in ['', 'jobs', 'earnings', 'profile', 'job', 'job/rooms']:
                page.goto(BASE+'/clean/'+slug)
                page.locator('.topbar').wait_for()
                name = str(width)+' cleaner '+(slug.replace('/',' ') or 'today')
                audit(page,name,screenshot=slug in ['', 'job'])
            page.goto(BASE+'/clean/ops')
            page.get_by_label('Existing OPS email').wait_for()
            audit(page,str(width)+' OPS login')
            ns['login'](page)
            page.locator('.manager-shell').wait_for()
            page.get_by_text('Fictional OPS home',exact=True).first.wait_for()
            audit(page,str(width)+' manager home',screenshot=width in [375,1440])
            for name,slug in [('Calendar','calendar'),('Cleaners','cleaners'),('Homes','homes'),('Quality Control','quality'),('Reports','reports')]:
                ns['section'](page,name)
                page.wait_for_url('**/clean/ops/'+slug)
                audit(page,str(width)+' manager '+slug,screenshot=slug=='calendar' and width in [375,1440])
            page.goto(BASE+'/clean/ops/jobs/'+ns['JOB'])
            page.get_by_text('Synthetic stored evidence',exact=True).first.wait_for()
            page.wait_for_function("[...document.querySelectorAll('button')].some(b=>b.textContent.includes('Print cleaning report') && !b.disabled)")
            audit(page,str(width)+' manager detail',screenshot=width==390)
            check(str(width)+' QC remains disabled',page.locator('#rc-manager-note').is_disabled())
            ctx.close()
        browser.close()
    check('No browser runtime errors', not report['errors'])
    check('No real or unexpected external requests', not ns['RESULTS']['unexpected_requests'])
finally:
    report['external'] = ns['RESULTS']['unexpected_requests']
    (OUT / (PHASE+'.json')).write_text(json.dumps(report,indent=2)+'\n')
    if server:
        server.terminate()
        try: server.wait(timeout=5)
        except subprocess.TimeoutExpired: server.kill(); server.wait()
    print('Report:', OUT / (PHASE+'.json'), flush=True)
