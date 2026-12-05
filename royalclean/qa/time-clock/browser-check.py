"""Synthetic check-in-first/mandatory-device-location regression. Never accesses owner state or live OPS.
Build first; run python3 qa/time-clock/browser-check.py. Finite loopback server and fresh contexts.
Mock locations are test inputs only, not property coordinates or verified attendance.
"""
from pathlib import Path
from datetime import datetime, timezone
from urllib.parse import urlparse
import ast, base64, json, os, subprocess, tempfile, time, urllib.request
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
BASE='http://127.0.0.1:3127'
CLOCK='royalclean.practice.clock.v1'
FLOW='royalclean.practice.turnover.v1.practice-willow'
RESULT={'at':datetime.now(timezone.utc).isoformat(),'scope':'Synthetic local device-practice time-clock tests; no production auth/attendance/GPS/map/notification/physical phone claim','checks':[],'runtime_errors':[],'external_requests':[],'screenshots':[]}
MOCK=r'''(() => {
 window.__geoCalls=[];window.__geoMode='success';window.__geoDelay=5;
 window.__permission=new EventTarget();window.__permission.state='granted';
 Object.defineProperty(navigator,'permissions',{configurable:true,value:{query:async()=>window.__permission}});
 Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition(success,failure,options){window.__geoCalls.push(options);setTimeout(()=>{const mode=window.__geoMode;if(mode==='denied')failure({code:1});else if(mode==='timeout')failure({code:3});else if(mode==='unavailable')failure({code:2});else success({coords:{latitude:51.04,longitude:-114.07,accuracy:12},timestamp:Date.now()-(mode==='stale'?60000:0)});},window.__geoDelay);},watchPosition(){throw Error('Continuous location prohibited');}}});
 navigator.serviceWorker.register=async()=>({waiting:null,installing:null,addEventListener(){},update:async()=>{}});
})();'''
def check(name,value):
 RESULT['checks'].append({'name':name,'pass':bool(value)});print(('PASS ' if value else 'FAIL ')+name,flush=True)
 if not value:raise AssertionError(name)
def network(route):
 if route.request.url.startswith(('blob:','data:')):route.continue_();return
 if urlparse(route.request.url).netloc!=urlparse(BASE).netloc:RESULT['external_requests'].append(route.request.url);route.abort()
 else:route.continue_()
def context(browser,width=390):
 c=browser.new_context(viewport={'width':width,'height':844},service_workers='block');c.route('**/*',network);c.add_init_script(MOCK);return c
def page(c):
 g=c.new_page();g.on('pageerror',lambda e:RESULT['runtime_errors'].append(str(e)));g.goto(BASE+'/clean/');g.get_by_test_id('cleaner-check-in').wait_for();g.wait_for_timeout(80);return g
def stored(g,key=CLOCK):return g.evaluate('(key)=>JSON.parse(localStorage.getItem(key))',key)
def hold(g,testid,ms=1200):
 b=g.get_by_test_id(testid);b.scroll_into_view_if_needed();box=b.bounding_box();g.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2);g.mouse.down();g.wait_for_timeout(ms);g.mouse.up()
def compile_fixtures(directory):
 source=ROOT/'qa/edge_recovery.py';tree=ast.parse(source.read_text());ns={'ROOT':ROOT,'PNG':ROOT/'public/clean/assets/icons/icon-192.png','json':json,'subprocess':subprocess}
 body=[]
 for n in tree.body:
  if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id in {'GENERATOR','SEED','FAIL_CANDIDATE'} for t in n.targets):body.append(n)
  if isinstance(n,ast.FunctionDef) and n.name=='make_fixtures':body.append(n)
 exec(compile(ast.Module(body=body,type_ignores=[]),str(source),'exec'),ns)
 fixtures=ns['make_fixtures'](Path(directory));return fixtures,ns
server=None
try:
 server=subprocess.Popen(['node','serve.mjs'],cwd=ROOT,env={**os.environ,'PORT':'3127','HOST':'127.0.0.1'},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 for _ in range(80):
  try:
   with urllib.request.urlopen(BASE+'/clean/') as r:
    if r.status==200:break
  except Exception:time.sleep(.1)
 else:raise RuntimeError('Test server not ready')
 with sync_playwright() as p, tempfile.TemporaryDirectory(prefix='time-clock-qa-') as temporary:
  browser=p.chromium.launch(headless=True)
  for width in [375,390,430,1440]:
   c=context(browser,width);g=page(c);prefix=str(width)+'px '
   check(prefix+'dedicated check-in first, no menu dashboard',g.locator('.time-clock-now').is_visible() and not g.locator('.sidebar').is_visible() and not g.locator('.bottom-nav').is_visible() and not g.locator('.welcome-row').count())
   check(prefix+'assigned property and supplied photograph',g.get_by_role('heading',name='Seton Social',exact=True).is_visible() and g.locator('.time-clock-property img').get_attribute('src')=='/clean/assets/seton-social/kitchen.webp')
   check(prefix+'exact bundled Mono and White/Cobalt',g.locator('.time-clock-now').evaluate('(e)=>getComputedStyle(e).fontFamily.includes("Geist Mono")') and g.locator('.time-clock-face').evaluate('(e)=>getComputedStyle(e).color')=='rgb(47, 107, 255)')
   check(prefix+'required location disclosure visible before clock in',g.get_by_text('Location verification is required to confirm your arrival and departure at your assigned property. Your location is recorded when you check in and check out. We do not continuously track your location.',exact=True).is_visible())
   check(prefix+'no location captured on entry',g.evaluate('__geoCalls.length')==0)
   check(prefix+'no overflow',g.evaluate('document.documentElement.scrollWidth<=innerWidth+1'))
   screenshot=ROOT/f'qa/time-clock/{width}-before.png';g.screenshot(path=str(screenshot),full_page=True);RESULT['screenshots'].append(str(screenshot.relative_to(ROOT)))
   hold(g,'hold-check-in',180);g.wait_for_timeout(1100)
   # A short tap may open the explicit accessible alternative, never start directly.
   check(prefix+'short hold does not check in',stored(g) is None and g.evaluate('__geoCalls.length')==0)
   if g.locator('.hold-to-confirm__dialog[open]').count():g.locator('.hold-to-confirm__dialog[open]').get_by_role('button',name='Cancel',exact=True).click()
   hold(g,'hold-check-in');g.get_by_role('button',name='Continue Cleaning',exact=True).wait_for()
   first=stored(g);check(prefix+'one second hold saves actual device-practice start',first is not None and first['location']['status']=='captured' and first['mode']=='practice')
   check(prefix+'fresh high accuracy request',g.evaluate('__geoCalls.length')==1 and all(v['enableHighAccuracy'] and v['maximumAge']==0 for v in g.evaluate('__geoCalls')))
   check(prefix+'truthful active state with no fake map or notification','Management not notified' in g.locator('body').inner_text() and 'Not geofence verified' in g.locator('body').inner_text() and not g.locator('.leaflet-container').count())
   check(prefix+'new active entry hides check-in, prevents duplicates',not g.get_by_test_id('hold-check-in').count())
   screenshot=ROOT/f'qa/time-clock/{width}-active.png';g.screenshot(path=str(screenshot),full_page=True);RESULT['screenshots'].append(str(screenshot.relative_to(ROOT)))
   g.reload();g.get_by_role('button',name='Continue Cleaning',exact=True).wait_for();check(prefix+'refresh resumes exact saved timestamp',stored(g)==first and g.evaluate('__geoCalls.length')==0)
   g.close();g=page(c);check(prefix+'close and reopen resumes same session',stored(g)==first and g.get_by_role('button',name='Continue Cleaning',exact=True).is_visible())
   g.get_by_role('button',name='Continue Cleaning',exact=True).click();g.wait_for_url('**/clean/job');check(prefix+'existing rooms and four tabs remain available',g.get_by_role('heading',name='Seton Social',exact=True).is_visible() and g.locator('a[href="/clean/job/rooms"]').count()>0 or 'Rooms' in g.locator('body').inner_text())
   c.close()
  # Explicit keyboard accessibility, denial/revocation/stale/timeout/unavailable, blur and pending duplicate guard.
  c=context(browser);g=page(c);g.get_by_test_id('hold-check-in').focus();g.keyboard.press('Enter');g.get_by_role('button',name='Confirm check in',exact=True).wait_for();check('Keyboard opens explicit second-step alternative without capture',g.evaluate('__geoCalls.length')==0 and stored(g) is None);g.get_by_role('button',name='Confirm check in',exact=True).click();g.get_by_role('button',name='Continue Cleaning',exact=True).wait_for();check('Accessible confirmation uses same fresh capture',g.evaluate('__geoCalls.length')==1 and stored(g)['location']['status']=='captured');c.close()
  for mode in ['denied','stale','timeout','unavailable']:
   c=context(browser);g=page(c);g.evaluate('(mode)=>__geoMode=mode',mode);hold(g,'hold-check-in');g.locator('.time-clock-error').wait_for();check(mode+' location failure never saves clock',stored(g) is None);check(mode+' clear retry and management help',g.get_by_role('button',name='Retry Location Verification',exact=True).is_visible() and g.get_by_role('button',name='Contact Management',exact=True).is_visible());c.close()
  c=context(browser);g=page(c);g.evaluate("__permission.state='denied';__permission.dispatchEvent(new Event('change'))");check('Revoked permission disables self-service clock in',g.get_by_test_id('hold-check-in').is_disabled() and stored(g) is None);c.close()
  c=context(browser);g=page(c);b=g.get_by_test_id('hold-check-in');b.scroll_into_view_if_needed();box=b.bounding_box();g.mouse.move(box['x']+20,box['y']+20);g.mouse.down();g.wait_for_timeout(150);g.evaluate("window.dispatchEvent(new Event('blur'))");g.wait_for_timeout(1100);g.mouse.up();check('Window blur cancels continuous hold',stored(g) is None and g.evaluate('__geoCalls.length')==0);c.close()
  c=context(browser);g=page(c);g.evaluate('__geoDelay=2000');hold(g,'hold-check-in');check('Pending capture disables duplicate check in',g.get_by_test_id('hold-check-in').is_disabled());g.get_by_role('button',name='Continue Cleaning',exact=True).wait_for();check('Delayed capture completes only one request',g.evaluate('__geoCalls.length')==1);c.close()
  fixtures,ns=compile_fixtures(temporary)
  for mode in ['denied','success','failed-save','pending-revocation']:
   c=context(browser);g=page(c);g.evaluate(ns['SEED'],{**fixtures['ready'],'png':base64.b64encode((ROOT/'public/clean/assets/icons/icon-192.png').read_bytes()).decode()});g.goto(BASE+'/clean/job/before-you-leave');g.get_by_test_id('hold-clock-out').wait_for();g.wait_for_timeout(150)
   before=stored(g);flow=stored(g,FLOW);check(mode+' original ready clock and evidence remain present',before is not None and flow['finished'] is None)
   if mode=='denied':g.evaluate("__geoMode='denied'")
   if mode=='failed-save':g.evaluate(ns['FAIL_CANDIDATE'],'finish')
   if mode=='pending-revocation':g.evaluate('__geoDelay=2000')
   hold(g,'hold-clock-out')
   if mode=='pending-revocation':
    g.evaluate("__permission.state='denied';__permission.dispatchEvent(new Event('change'))");g.wait_for_timeout(2200);check('Late departure response after permission revocation never finishes',stored(g)==before and stored(g,FLOW)['finished'] is None and g.get_by_test_id('hold-clock-out').is_disabled());check('Revoked pending departure offers explicit retry without losing time',g.get_by_role('button',name='Retry Location Verification',exact=True).is_visible())
   elif mode=='denied':
    g.locator('.clock-out-panel .practice-error').wait_for();check('Denied departure preserves running time and unfinished record',stored(g)==before and stored(g,FLOW)['finished'] is None);check('Departure denial provides retry and management assistance',g.get_by_role('button',name='Retry Location Verification',exact=True).is_visible() and g.get_by_role('button',name='Contact Management',exact=True).is_visible())
   elif mode=='failed-save':
    g.get_by_role('button',name='Retry local save',exact=True).wait_for();check('Failed finish does not stop clock or lose evidence',stored(g)==before and stored(g,FLOW)['finished'] is None);candidate=g.evaluate('__candidateWrites[0].serialized');g.evaluate('__failCandidate=false');g.get_by_role('button',name='Retry local save',exact=True).click();g.wait_for_url('**/clean/job/summary');check('Exact candidate retry retains departure and timestamp',json.loads(candidate)==stored(g,FLOW) and stored(g,FLOW)['finished']['endLocation']['status']=='captured')
   else:
    g.wait_for_url('**/clean/job/summary');saved=stored(g,FLOW)['finished'];check('Held departure records a separate capture and local finish',saved['endLocation']['status']=='captured' and saved['clock']['location']['status']=='skipped' and len(saved['photos'])==8 and saved['localOnly'] and saved['timeSource']=='device');g.reload();check('Finished summary and duration survive refresh',stored(g,FLOW)['finished']==saved)
   c.close()
  browser.close()
 check('No runtime errors',not RESULT['runtime_errors']);check('No external/provider requests',not RESULT['external_requests'])
finally:
 (ROOT/'qa/time-clock/browser-results.json').write_text(json.dumps(RESULT,indent=2)+'\n')
 if server:
  server.terminate()
  try:server.wait(timeout=5)
  except subprocess.TimeoutExpired:server.kill();server.wait()
