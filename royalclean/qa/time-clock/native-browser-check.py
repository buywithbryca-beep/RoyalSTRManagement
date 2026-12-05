"""Synthetic native cleaner-entry and private recorded-map checks. All Supabase/OSM requests intercepted.
No real login, database, map tiles, attendance writes or owner browser state.
"""
from pathlib import Path
from datetime import datetime, timezone
from urllib.parse import urlparse, parse_qs
import ast, json, os, re, subprocess, time, urllib.request
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2];BASE='http://127.0.0.1:3128'
RESULT={'at':datetime.now(timezone.utc).isoformat(),'scope':'Fully intercepted fictional OPS role/assignment/private recorded-map rendering; no deployed RLS or physical GPS/real tile/notification/attendance writes','checks':[],'runtime_errors':[],'unexpected_requests':[],'tile_requests':[]}
source=ROOT/'qa/ops_manager_browser.py';tree=ast.parse(source.read_text());body=[]
for n in tree.body:
 if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='server' for t in n.targets):break
 body.append(n)
ns={'__file__':str(source)};exec(compile(ast.Module(body=body,type_ignores=[]),str(source),'exec'),ns);ns['BASE']=BASE
ns['ROWS']['properties'][0].update(lat=51.04,lng=-114.07,checkin_radius_m=100)
ns['ROWS']['app_settings'][0].update(max_gps_accuracy_m=150)
ns['ROWS']['jobs'][0].update(checkin_lat=51.0401,checkin_lng=-114.0701,checkin_accuracy_m=12,checkin_distance_m=15,checkout_lat=51.0402,checkout_lng=-114.0702,checkout_accuracy_m=18,checkout_distance_m=27,checkin_manual_reason=None,checkin_reviewed_by=None,checkin_reviewed_at=None)
INIT="""navigator.serviceWorker.register=async()=>({waiting:null,installing:null,addEventListener(){},update:async()=>{}});window.__gpsCalls=0;window.__gpsMode='success';Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition(success,failure){window.__gpsCalls++;if(window.__gpsMode==='unavailable'){failure({code:2});return;}success({coords:{latitude:51.04,longitude:-114.07,accuracy:12},timestamp:Date.now()})},watchPosition(){throw Error('Continuous GPS forbidden')}}});"""
def check(name,value):
 RESULT['checks'].append({'name':name,'pass':bool(value)});print(('PASS ' if value else 'FAIL ')+name,flush=True)
 if not value:raise AssertionError(name)
def intercept(state):
 base=ns['intercept'](state)
 def route(r):
  q=urlparse(r.request.url)
  if q.netloc=='tile.openstreetmap.org':
   RESULT['tile_requests'].append({'url':r.request.url,'query':q.query,'path':q.path});r.fulfill(status=200,content_type='image/png',body=ns['PNG']);return
  if state.get('worker') and q.path=='/rest/v1/jobs' and r.request.method=='GET':
   query=parse_qs(q.query);kind=state.get('kind','scheduled');rows=[]
   if kind not in ['none','admin','inactive']:
    row=json.loads(json.dumps(ns['ROWS']['jobs'][0]));row.update(cleaner_id=ns['ADMIN'],checked_out_at=None,checkout_lat=None,checkout_lng=None,checkout_accuracy_m=None,checkout_distance_m=None,checkout_verification='not_checked',incomplete_checkout=False,status='in_progress' if kind in ['active','multiple'] else 'scheduled',checked_in_at=ns['START'] if kind in ['active','multiple'] else None)
    statuses=query.get('status',[])
    if (any(status.startswith('in.') for status in statuses) and kind in ['active','multiple']) or ('eq.scheduled' in statuses and kind in ['scheduled','unauthorized']):rows=[row]
    if kind=='unauthorized' and rows:rows[0]['cleaner_id']=ns['CLEANER']
    if kind=='multiple' and rows:rows.append({**row,'id':ns['uid'](99)})
   r.fulfill(status=200,content_type='application/json',headers={'access-control-allow-origin':BASE,'cache-control':'no-store'},body=json.dumps(rows));return
  if state.get('worker') and state.get('kind')=='inactive' and q.path=='/rest/v1/profiles':
   row={**ns['ROWS']['profiles'][0],'role':'cleaner','active':False};r.fulfill(status=200,content_type='application/json',headers={'access-control-allow-origin':BASE},body=json.dumps(row));return
  return base(r)
 return route
def make(browser,state,width=390):
 c=browser.new_context(viewport={'width':width,'height':844},service_workers='block');c.route('**/*',intercept(state));c.add_init_script(INIT);g=c.new_page();g.on('pageerror',lambda e:RESULT['runtime_errors'].append(str(e)));return c,g
def worker_login(g):
 g.goto(BASE+'/clean/worker');g.get_by_label('Existing OPS email').wait_for();g.get_by_label('Existing OPS email').fill('cleaner@example.invalid');g.get_by_label('Password',exact=True).fill('fictional_password');g.get_by_role('button',name='Sign in to my assigned job',exact=True).click()
server=None
try:
 server=subprocess.Popen(['node','serve.mjs'],cwd=ROOT,env={**os.environ,'PORT':'3128','HOST':'127.0.0.1'},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 for _ in range(80):
  try:
   with urllib.request.urlopen(BASE+'/clean/') as r:
    if r.status==200:break
  except Exception:time.sleep(.1)
 else:raise RuntimeError('Native fixture server not ready')
 with sync_playwright() as p:
  b=p.chromium.launch(headless=True)
  for width in [375,390,430,1440]:
   state={'worker':True,'cleaner_login':True,'kind':'scheduled'};c,g=make(b,state,width);worker_login(g);g.get_by_role('heading',name='Fictional OPS home',exact=True).wait_for();g.locator('.ops-worker-property img[src^="blob:"]').wait_for();prefix=str(width)+'px '
   check(prefix+'existing cleaner login lands directly on assigned timeclock',g.locator('.ops-worker-clock').is_visible() and not g.locator('.manager-shell').count() and not g.locator('.bottom-nav').count())
   check(prefix+'actual scheduled window and private property photo',g.get_by_text('Scheduled cleaning window',exact=False).count()>0 and g.locator('.ops-worker-property img[src^="blob:"]').count()==1)
   check(prefix+'live check-in remains disabled pending native enforcement',g.get_by_role('button',name='Hold to Check In',exact=True).is_disabled() and 'Live self service check in is not enabled yet' in g.locator('body').inner_text())
   check(prefix+'no automatic GPS or map tile requests',g.evaluate('__gpsCalls')==0 and not g.locator('.leaflet-container').count())
   check(prefix+'native entry has no horizontal overflow',g.evaluate('document.documentElement.scrollWidth<=innerWidth+1'))
   if width==390:
    g.evaluate("__gpsMode='unavailable'");g.get_by_role('button',name='Enable Location',exact=True).click();g.get_by_role('button',name='Retry Location Verification',exact=True).wait_for();check('Transient native GPS error keeps retry enabled',g.get_by_role('button',name='Retry Location Verification',exact=True).is_enabled());g.evaluate("__gpsMode='success'");g.get_by_role('button',name='Retry Location Verification',exact=True).click();g.get_by_text('Not backend verified or recorded.',exact=False).wait_for();check('Native GPS retry succeeds without attendance write',g.evaluate('__gpsCalls')==2 and g.get_by_role('button',name='Hold to Check In',exact=True).is_disabled())
   g.reload();g.get_by_role('heading',name='Fictional OPS home',exact=True).wait_for();check(prefix+'saved auth resumes assigned entry without another login',not g.get_by_role('button',name='Sign in to my assigned job',exact=True).count());c.close()
  for kind in ['none','admin','inactive','unauthorized','multiple']:
   state={'worker':True,'cleaner_login':kind!='admin','kind':kind};c,g=make(b,state);before=len(ns['RESULTS']['fixture_requests']);worker_login(g)
   if kind=='none':g.get_by_role('heading',name='No assigned job',exact=True).wait_for();check('No assigned job disables check in and location',g.get_by_role('button',name='Hold to Check In',exact=True).is_disabled() and g.get_by_role('button',name='Enable Location',exact=True).is_disabled())
   else:
    phrases={'admin':'requires an active OPS cleaner','inactive':'requires an active OPS cleaner','unauthorized':'did not return a valid assigned job','multiple':'more than one active assigned job'};g.get_by_role('alert').filter(has_text=phrases[kind]).wait_for();check(kind+' role or assignment denied without opened record',not g.locator('.ops-worker-property').count() and not g.locator('.leaflet-container').count());check(kind+' preserves account with explicit sign out only',g.get_by_role('button',name='Sign out this device',exact=True).is_visible())
   c.close()
  state={'worker':True,'cleaner_login':True,'kind':'active'};c,g=make(b,state);worker_login(g);g.get_by_text('RECORDED ACTIVE SESSION',exact=True).wait_for();check('Existing active session resumes recorded timestamp, not new check in',not g.get_by_role('button',name='Hold to Check In',exact=True).count() and 'elapsed time is a device-clock estimate' in g.locator('body').inner_text());check('Active session never captures location automatically',g.evaluate('__gpsCalls')==0)
  g.get_by_role('button',name='View recorded map',exact=True).click();g.locator('.leaflet-container').wait_for();g.wait_for_timeout(200);check('Cleaner active map uses separately labeled property and saved arrival',g.locator('.leaflet-interactive[aria-label^="Property"]').count()==1 and g.locator('.leaflet-interactive[aria-label^="Recorded check-in"]').count()==1 and g.locator('.leaflet-interactive[aria-label^="Recorded check-out"]').count()==0);check('Missing departure point is not synthesized', 'Not recorded · no marker plotted' in g.locator('.rc-attendance-checkout').inner_text());check('Map opening never asks for current GPS',g.evaluate('__gpsCalls')==0);g.get_by_role('button',name='Sign out this device',exact=True).click();g.get_by_role('button',name='Sign in to my assigned job',exact=True).wait_for();check('Sign out removes private map and job',not g.locator('.leaflet-container').count() and not g.locator('.ops-worker-property').count());c.close()
  for width in [375,1440]:
   c,g=make(b,{},width);g.goto(BASE+'/clean/ops');ns['login'](g);g.locator('.manager-shell').wait_for();g.goto(BASE+'/clean/ops/jobs/'+ns['JOB']);g.get_by_role('button',name='View recorded map',exact=True).wait_for();before=len(RESULT['tile_requests']);check(str(width)+' manager attendance map is opt-in',not g.locator('.leaflet-container').count())
   g.get_by_role('button',name='View recorded map',exact=True).click();g.locator('.leaflet-container').wait_for();g.wait_for_timeout(200)
   check(str(width)+' manager map plots actual recorded arrival/departure and current property independently',all(g.locator('.leaflet-interactive[aria-label^="'+name+'"]').count()==1 for name in ['Property','Recorded check-in','Recorded check-out']))
   check(str(width)+' map current fence and missing historical metadata are honest','Current property configuration · not event-time evidence' in g.locator('.rc-recorded-attendance').inner_text() and 'Device location capture timestamp' in g.locator('.rc-recorded-attendance').inner_text() and 'Seed/test attendance warning' in g.locator('.rc-recorded-attendance').inner_text())
   check(str(width)+' map never performs device GPS capture',g.evaluate('__gpsCalls')==0)
   check(str(width)+' map mobile layout has no overflow',g.evaluate('document.documentElement.scrollWidth<=innerWidth+1'))
   g.emulate_media(media='print');check(str(width)+' raw attendance map and GPS details excluded from printing',not g.locator('.rc-recorded-attendance').is_visible());g.emulate_media(media='screen');g.get_by_role('button',name='Close recorded map',exact=True).click();check(str(width)+' closing map disposes Leaflet view',not g.locator('.leaflet-container').count());c.close()
  b.close()
 RESULT['unexpected_requests']=ns['RESULTS']['unexpected_requests'];check('Only synthetic tile requests, no private identifiers in tile payload',bool(RESULT['tile_requests']) and all(not q['query'] and re.fullmatch(r'/\d+/\d+/\d+\.png',q['path']) for q in RESULT['tile_requests']))
 check('No attendance-write RPC invoked',not any('check_in' in q['path'] or 'finish_clean' in q['path'] or 'clock_out' in q['path'] for q in ns['RESULTS']['fixture_requests']))
 check('No unexpected provider requests',not RESULT['unexpected_requests']);check('No runtime errors',not RESULT['runtime_errors'])
except Exception:
 try:
  if 'g' in globals() and not g.is_closed():RESULT['failure_body']=g.locator('body').inner_text()
 except Exception:pass
 RESULT['fixture_requests']=ns['RESULTS']['fixture_requests'];RESULT['unexpected_requests']=ns['RESULTS']['unexpected_requests'];raise
finally:
 (ROOT/'qa/time-clock/native-browser-results.json').write_text(json.dumps(RESULT,indent=2)+'\n')
 if server:
  server.terminate()
  try:server.wait(timeout=5)
  except subprocess.TimeoutExpired:server.kill();server.wait()
