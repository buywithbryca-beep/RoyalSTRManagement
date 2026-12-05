"""Finite assembled manager auth/read test. Every OPS request is intercepted.
Synthetic native rows and bundled PNGs, NOT live auth/cleaning/phone evidence.
Owns loopback :3121; fresh browser contexts; no owner browser or real providers.
Run after npm run build: python3 qa/ops_manager_browser.py
"""
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlparse, parse_qs
import base64
import json
import os
import re
import subprocess
import time
import urllib.request
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = 'http://127.0.0.1:3121'
OPS = 'https://gshyqoxhlzlcscvpecah.supabase.co'
OUTPUT = ROOT / 'qa/ops-integration/browser-results.json'
RESULTS = {'checked_at': datetime.now(timezone.utc).isoformat(), 'scope': 'Assembled headless fictional OPS auth/read fixtures only; no real provider calls, live record mutations or physical device acceptance', 'checks': [], 'runtime_errors': [], 'unexpected_requests': [], 'fixture_requests': []}

def uid(n): return f'00000000-0000-4000-8000-{n:012d}'
def stamp(delta=0): return (datetime.now(timezone.utc)+timedelta(minutes=delta)).isoformat().replace('+00:00','Z')
ADMIN, CLEANER, HOME, TEMPLATE, SECTION, ITEM, JOB, JS, JI, PHOTO, SUPPLY, COUNT, ISSUE, RUN, NOTICE, RESERVATION, REF = map(uid, range(1,18))
START, END = stamp(-120), stamp(-60)
TODAY = datetime.now(timezone.utc).date()
ROWS = {
 'profiles': [dict(id=ADMIN,full_name='Fixture OPS manager',email='manager@example.invalid',role='admin',active=True,must_change_password=False,is_test=True),dict(id=CLEANER,full_name='Fixture OPS cleaner',email='cleaner@example.invalid',role='cleaner',active=True,must_change_password=False,is_test=True)],
 'properties': [dict(id=HOME,name='Fictional OPS home',address='Synthetic test address',timezone='America/Edmonton',default_template_id=TEMPLATE,photo_path=f'{HOME}/hero.png')],
 'templates': [dict(id=TEMPLATE,kind='cleaning',property_id=HOME,name='Fixture cleaning')],
 'template_sections': [dict(id=SECTION,template_id=TEMPLATE,position=0,title='Fixture kitchen',instructions='Fictional setup',mandatory=True,allow_na=False)],
 'template_items': [dict(id=ITEM,section_id=SECTION,position=0,kind='check',label='Fixture surface clean',required=True,allow_gallery=True)],
 'reference_photos': [dict(id=REF,section_id=SECTION,property_id=HOME,storage_path=f'{HOME}/reference.png',caption='Fixture reference',position=0,created_at=START,media_kind='photo')],
 'jobs': [dict(id=JOB,property_id=HOME,cleaner_id=CLEANER,status='awaiting_qc',scheduled_start=START,scheduled_end=stamp(60),next_guest_checkin_at=stamp(240),external_source='hospitable',external_id='fictional-booking',special_instructions='Fictional turnover',updated_at=END,checked_in_at=START,checked_out_at=END,checkin_verification='verified',checkout_verification='manual_approved',arrival_confirmed_at=START,submitted_at=END,readiness='guest_ready',readiness_note='Cleaner declaration only',incomplete_checkout=False,incomplete_reason=None,incomplete_open_rooms=None,fee='75.00',pay_type='flat',additional_charges='0.00',payment_status='unpaid',paid_at=None,offer_status='accepted')],
 'job_sections': [dict(id=JS,job_id=JOB,source_section_id=SECTION,position=0,title='Fixture kitchen',instructions='Fictional setup',mandatory=True,allow_na=False,status='completed',not_applicable=False,notes='Fixture retained cleaner note',completed_at=END,reopened_at=None)],
 'job_items': [dict(id=JI,job_id=JOB,job_section_id=JS,position=0,kind='check',label='Fixture surface clean',required=True,allow_gallery=True,checked=True,checked_at=END)],
 'photos': [dict(id=PHOTO,property_id=HOME,job_id=JOB,job_section_id=JS,job_item_id=None,issue_id=None,photo_type='completed',storage_path=f'{JOB}/evidence.png',caption='Synthetic stored evidence',uploaded_at=END),dict(id=uid(18),property_id=HOME,job_id=JOB,job_section_id=None,job_item_id=None,issue_id=None,photo_type='arrival',storage_path=f'{JOB}/arrival.png',caption='Synthetic unsectioned arrival evidence',uploaded_at=START),dict(id=uid(19),property_id=HOME,job_id=JOB,job_section_id=None,job_item_id=None,issue_id=None,photo_type='inventory',storage_path=f'{JOB}/inventory.png',caption='Synthetic unlinked inventory evidence',uploaded_at=END)],
 'issues': [dict(id=ISSUE,property_id=HOME,job_id=JOB,job_section_id=JS,section_label='Fixture kitchen',category='maintenance',urgency='before_next_guest',notes='Fictional maintenance note',status='open',created_at=END)],
 'supply_items': [dict(id=SUPPLY,property_id=HOME,name='Current fixture pods',par=24,position=0)],
 'supply_counts': [dict(id=COUNT,job_id=JOB,supply_item_id=SUPPLY,name='Recorded fixture pods',count=2,par=24,counted_at=END)],
 'supply_runs': [dict(id=RUN,cleaner_id=CLEANER,property_id=HOME,job_id=JOB,amount='12.34',store='Fixture store',note='Fictional receipt',item_photo_path=f'{CLEANER}/items.png',receipt_photo_path=f'{CLEANER}/receipt.png',status='submitted',created_at=END,paid_at=None)],
 'notifications': [dict(id=NOTICE,recipient_id=ADMIN,type='checkout',title='Fixture recorded notification',body='Recorded, not delivered',job_id=JOB,read_at=None,created_at=END)],
 'reservations': [dict(id=RESERVATION,property_id=HOME,external_source='hospitable',external_id='fictional-booking',check_in=str(TODAY-timedelta(days=2)),check_out=str(TODAY),active=True)],
 'app_settings': [dict(id=1,late_grace_min=15)],
}
ROWS['jobs'][0].update(incomplete_checkout=True,incomplete_reason='Fictional unfinished balcony',incomplete_open_rooms=['Balcony'],readiness='not_guest_ready')
PNG = (ROOT/'public/clean/assets/icons/icon-192.png').read_bytes()
USER = dict(id=ADMIN,aud='authenticated',role='authenticated',email='manager@example.invalid',app_metadata={},user_metadata={},created_at=START)
def b64(value): return base64.urlsafe_b64encode(json.dumps(value).encode()).decode().rstrip('=')
TOKEN = b64({'alg':'HS256','typ':'JWT'})+'.'+b64({'sub':ADMIN,'aud':'authenticated','role':'authenticated','exp':int(time.time())+7200,'iat':int(time.time()),'iss':OPS+'/auth/v1'})+'.fictional_signature'

def check(name, value):
 RESULTS['checks'].append({'name':name,'pass':bool(value)})
 print(('PASS ' if value else 'FAIL ')+name,flush=True)
 if not value: raise AssertionError(name)

def intercept(state):
 def route_handler(route):
  request=route.request; parsed=urlparse(request.url)
  if request.url.startswith(('data:','blob:')) or parsed.netloc==urlparse(BASE).netloc:
   route.continue_(); return
  if parsed.netloc != urlparse(OPS).netloc:
   RESULTS['unexpected_requests'].append({'method':request.method,'host':parsed.netloc,'path':parsed.path}); route.abort(); return
  path=parsed.path; query=parse_qs(parsed.query)
  RESULTS['fixture_requests'].append({'method':request.method,'path':path})
  def answer(data,status=200,headers=None):
   exposed={'access-control-allow-origin':BASE,'access-control-expose-headers':'Content-Range, Content-Length','cache-control':'no-store'}
   route.fulfill(status=status,content_type='application/json',headers={**exposed,**(headers or {})},body=json.dumps(data))
  if path=='/auth/v1/token' and request.method=='POST':
   if state.get('bad_login'): answer({'error':'invalid_grant','error_description':'Fictional denied credentials'},400)
   else: answer({'access_token':TOKEN,'token_type':'bearer','expires_in':7200,'expires_at':int(time.time())+7200,'refresh_token':'fictional_refresh','user':USER})
  elif path=='/auth/v1/user' and request.method=='GET': answer(USER)
  elif path=='/auth/v1/logout' and request.method=='POST': answer({})
  elif path=='/rest/v1/rpc/is_admin' and request.method=='POST': answer(not state.get('deny_admin',False))
  elif path=='/rest/v1/rpc/my_journal' and request.method=='POST': answer([dict(at=END,kind='ops',title='Fixture shared journal',body='Caller scoped synthetic event',link='/admin/reports')])
  elif path.startswith('/rest/v1/') and request.method=='GET':
   table=path.rsplit('/',1)[-1]
   if table not in ROWS: RESULTS['unexpected_requests'].append({'method':request.method,'path':path});route.abort();return
   if state.get('read_failure') and table=='jobs': answer({'message':'Fictional read failure'},503);return
   rows=json.loads(json.dumps(ROWS[table]))
   if table=='profiles' and state.get('cleaner_login'): rows[0]['role']='cleaner'
   if 'id' in query: rows=[row for row in rows if str(row['id'])==query['id'][0].removeprefix('eq.')]
   if 'recipient_id' in query: rows=[row for row in rows if row['recipient_id']==query['recipient_id'][0].removeprefix('eq.')]
   if 'application/vnd.pgrst.object+json' in request.headers.get('accept',''): answer(rows[0] if rows else None)
   else:
    count=len(rows); offset=int(query.get('offset',['0'])[0]);limit=int(query.get('limit',['200'])[0]);page=rows[offset:offset+limit]
    answer(page,headers={'content-range':f'{offset}-{offset+len(page)-1}/{count}' if page else f'*/{count}'})
  elif path.startswith('/storage/v1/object/sign/reference-photos/') and request.method=='POST': answer({'signedURL':path.replace('/storage/v1','')+'?token=fictional_private_reference'})
  elif path.startswith('/storage/v1/object/') and request.method=='GET':
   if state.get('deny_media') and '/job-photos/' in path: answer({'message':'Fictional storage permission denial'},401)
   else: route.fulfill(status=200,content_type='image/png',body=PNG,headers={'cache-control':'no-store','access-control-allow-origin':BASE})
  else: RESULTS['unexpected_requests'].append({'method':request.method,'path':path});route.abort()
 return route_handler

def login(page):
 page.get_by_label('Existing OPS email').fill('manager@example.invalid')
 page.get_by_label('Password',exact=True).fill('fictional_password')
 page.get_by_role('button',name='Sign in to existing OPS',exact=True).click()

def section(page,name):
 pattern='^Quality(?: control)?$' if name=='Quality Control' else '^'+re.escape(name)+'$'
 page.locator('a.manager-mobile-nav-link:visible, a.manager-nav-link:visible').filter(has_text=re.compile(pattern,re.I)).first.click()

server=None
try:
 env=dict(os.environ,PORT='3121',HOST='127.0.0.1')
 server=subprocess.Popen(['node','serve.mjs'],cwd=ROOT,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 for attempt in range(80):
  try:
   with urllib.request.urlopen(BASE+'/clean/') as response:
    if response.status==200: break
  except Exception: time.sleep(.1)
 else: raise RuntimeError('Owned fixture server did not become ready')
 with sync_playwright() as p:
  browser=p.chromium.launch(headless=True)
  for width in [375,1440]:
   state={}; context=browser.new_context(viewport={'width':width,'height':900},service_workers='block');context.route('**/*',intercept(state))
   context.add_init_script("""(() => { const original = window.fetch.bind(window); window.__opsFetchAudit = []; window.fetch = (input, init) => { const url = new URL(typeof input === 'string' ? input : input.url); if (url.hostname === 'gshyqoxhlzlcscvpecah.supabase.co') window.__opsFetchAudit.push({path:url.pathname, cache:init?.cache || (input instanceof Request ? input.cache : 'default')}); return original(input, init); }; })();""")
   page=context.new_page();page.on('pageerror',lambda error:RESULTS['runtime_errors'].append(str(error)))
   before=len(RESULTS['fixture_requests']);page.goto(BASE+'/clean/profile');page.get_by_role('button',name='Open live OPS manager',exact=True).wait_for();page.wait_for_timeout(300)
   check(f'{width} practice makes no OPS requests',len(RESULTS['fixture_requests'])==before)
   page.get_by_role('button',name='Open live OPS manager',exact=True).click();page.get_by_label('Existing OPS email').wait_for()
   check(f'{width} explicit entry is unauthenticated',page.locator('.manager-shell').count()==0)
   state['bad_login']=True;login(page);page.get_by_role('alert').filter(has_text='OPS sign in failed').wait_for()
   check(f'{width} failed sign in never loads jobs',not any(item['path']=='/rest/v1/jobs' for item in RESULTS['fixture_requests'][before:]))
   state['bad_login']=False;login(page);page.locator('.manager-shell').wait_for()
   try: page.get_by_text('Fictional OPS home',exact=True).first.wait_for(timeout=15000)
   except Exception:
    RESULTS['failure_body']=page.locator('body').inner_text();raise
   check(f'{width} actual assembled adapter shows fixture home',page.get_by_text('Fictional OPS home',exact=True).count()>0)
   check(f'{width} live links keep live destinations',page.locator('.manager-shell a[href^="/clean/manager"]').count()==0)
   for name,slug in [('Calendar','calendar'),('Cleaners','cleaners'),('Homes','homes'),('Quality Control','quality'),('Reports','reports')]:
    section(page,name);page.wait_for_url('**/clean/ops/'+slug)
    check(f'{width} {name} route remains live','/clean/ops/'+slug in page.url)
    check(f'{width} {name} has no horizontal overflow',page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'))
   page.goto(BASE+'/clean/ops/jobs/'+JOB);page.get_by_text('Synthetic stored evidence',exact=True).first.wait_for();page.wait_for_timeout(400)
   check(f'{width} stored media loaded through private adapter',page.locator('.rc-review-photo img').count()>0)
   check(f'{width} live QC notes are disabled',page.locator('#rc-manager-note').is_disabled())
   check(f'{width} stored files not called device originals','Original saved on this device' not in page.locator('.rc-clean-detail').inner_text())
   check(f'{width} unsectioned arrival evidence is visible',page.get_by_text('Synthetic unsectioned arrival evidence',exact=True).count()>0)
   check(f'{width} unlinked inventory evidence is visible',page.get_by_text('Synthetic unlinked inventory evidence',exact=True).count()>0)
   check(f'{width} native incomplete reason is retained',page.get_by_text('Fictional unfinished balcony',exact=False).count()>0)
   check(f'{width} cleaner readiness note remains separate',page.get_by_text('Cleaner declaration only',exact=False).count()>0)
   check(f'{width} private configuration renders Blob URLs only',page.locator('img[src^="https://gshyqoxhlzlcscvpecah.supabase.co"],video[src^="https://gshyqoxhlzlcscvpecah.supabase.co"],a[href^="https://gshyqoxhlzlcscvpecah.supabase.co"]').count()==0)
   check(f'{width} all private requests use no store',page.evaluate('window.__opsFetchAudit.length > 0 && window.__opsFetchAudit.every(item => item.cache === "no-store")'))
   for image in page.locator('.rc-review-photo img').all(): image.scroll_into_view_if_needed()
   page.wait_for_function("[...document.querySelectorAll('button')].some(button => button.textContent.includes('Print cleaning report') && !button.disabled)")
   check(f'{width} additional evidence no longer blocks printing',page.get_by_role('button',name='Print cleaning report',exact=True).is_enabled())
   page.reload();page.locator('.manager-shell').wait_for();page.get_by_text('Synthetic stored evidence',exact=True).first.wait_for()
   check(f'{width} saved session reverified on reload',page.locator('.ops-account-bar').count()==1)
   state['deny_admin']=True;page.get_by_role('button',name=re.compile('Refresh OPS records|Refresh manager records')).click();page.get_by_role('alert').filter(has_text='OPS authentication changed').wait_for()
   check(f'{width} role revocation removes private snapshot',page.locator('.rc-clean-detail').count()==0)
   state['deny_admin']=False;page.get_by_role('button',name='Retry saved session',exact=True).click();page.locator('.manager-shell').wait_for();page.get_by_text('Synthetic stored evidence',exact=True).first.wait_for()
   check(f'{width} retry revalidates identity and creates fresh adapter',page.locator('.ops-account-bar').count()==1)
   state['deny_media']=True;page.reload();page.get_by_role('alert').filter(has_text='OPS authentication changed').wait_for()
   check(f'{width} media permission denial immediately removes private view',page.locator('.manager-shell').count()==0)
   state['deny_media']=False;page.get_by_role('button',name='Retry saved session',exact=True).click();page.get_by_text('Synthetic stored evidence',exact=True).first.wait_for()
   check(f'{width} media denial recovery loads a fresh authorized adapter',page.locator('.rc-clean-detail').count()==1)
   page.get_by_role('button',name='Sign out this device',exact=True).first.click();page.get_by_label('Existing OPS email').wait_for()
   check(f'{width} sign out hides manager records',page.locator('.manager-shell').count()==0)
   page.get_by_role('button',name='Back to Practice Mode',exact=True).click();page.wait_for_url('**/clean/profile');paused=len(RESULTS['fixture_requests']);page.wait_for_timeout(500)
   check(f'{width} return to practice stops OPS requests',len(RESULTS['fixture_requests'])==paused)
   context.close()
  browser.close()
 check('No real or unexpected provider calls',not RESULTS['unexpected_requests'])
 check('No JavaScript runtime errors',not RESULTS['runtime_errors'])
finally:
 if server:
  server.terminate()
  try: server.wait(timeout=5)
  except subprocess.TimeoutExpired: server.kill();server.wait()
 OUTPUT.parent.mkdir(parents=True,exist_ok=True);OUTPUT.write_text(json.dumps(RESULTS,indent=2)+'\n')
 print('Evidence:',OUTPUT,flush=True)
