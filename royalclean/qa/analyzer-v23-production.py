"""Finite isolated Chromium production-bundle gate/local-practice check.
Requires npm run build first. Starts only the portable static file server on 3199,
then stops it. Never starts/restarts Vite, sandbox, database or production services.
"""
from pathlib import Path
from datetime import datetime, timezone
from urllib.parse import urlparse
import json, os, subprocess, time, urllib.request
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'qa/analyzer-v23'
FIX=ROOT/'qa/analyzer-v21/fixtures'
BASE='http://127.0.0.1:3199'
R={'at':datetime.now(timezone.utc).isoformat(),'scope':'Actual isolated Chromium production build, portable static server and independent device-only Practice. Not a deployment/physical phone.','checks':[],'requests':[],'errors':[],'external_requests':[]}
def check(name,value):
 R['checks'].append({'name':name,'pass':bool(value)});print(('PASS ' if value else 'FAIL ')+name,flush=True)
 if not value:raise AssertionError(name)
def route(r):
 u=r.request.url
 R['requests'].append(u)
 if urlparse(u).netloc!=urlparse(BASE).netloc:R['external_requests'].append(u);r.abort()
 else:r.continue_()
server=subprocess.Popen(['node','serve.mjs'],cwd=ROOT,env={**os.environ,'HOST':'127.0.0.1','PORT':'3199'},stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
try:
 for _ in range(60):
  if server.poll() is not None:raise RuntimeError(server.stderr.read().decode())
  try:
   urllib.request.urlopen(BASE+'/clean/').close();break
  except Exception:time.sleep(.1)
 else:raise RuntimeError('Static server did not become ready')
 response=urllib.request.urlopen(BASE+'/__analyzer-sandbox/health')
 check('production static server has no functioning sandbox health proxy','text/html' in response.headers.get('Content-Type',''))
 with sync_playwright() as p:
  b=p.chromium.launch(headless=True);c=b.new_context(viewport={'width':375,'height':844},service_workers='block');c.route('**/*',route);g=c.new_page();g.on('pageerror',lambda e:R['errors'].append(str(e)))
  g.goto(BASE+'/clean/analyzer-preview');g.get_by_role('heading',name='Analyzer integration sandbox',exact=True).wait_for()
  check('production sandbox route is a disabled development-only notice',g.get_by_text('The sandbox is available only in development. Production Analyzer remains disabled.',exact=True).count()==1 and not g.locator('.analyzer-preview').count())
  check('production sandbox gate made no auth/gateway/storage call',not any('/__analyzer-sandbox/' in x or '/auth/v1/' in x or '/functions/v1/' in x for x in R['requests']))
  g.get_by_role('link',name='Open independent local practice',exact=True).click();g.get_by_role('button',name='Confirm Seton Social',exact=True).click();g.locator('.ap-card:not(.ap-scenarios) .ap-field select').first.select_option('other');g.get_by_label('Other location',exact=True).fill('Fictional portable practice closet');g.get_by_role('button',name='Continue to capture',exact=True).click()
  g.locator('.ap-capture input[accept^="image/"]').set_input_files(str(FIX/'public-icon-fixture.jpg'));g.get_by_text('Added to local demo',exact=True).wait_for();g.locator('.ap-field textarea').first.fill('Fictional independent production-bundle Practice finding.');g.wait_for_function("!document.querySelector('.ap-working') && !document.querySelector('.ap-save-status .ap-spin')");g.get_by_role('button',name='Analyze · sample only',exact=True).click();g.get_by_role('heading',name='The cleaner’s finding',exact=True).wait_for();g.get_by_label('This is a new problem',exact=False).check();g.get_by_role('button',name='Save local demo finding',exact=True).click();g.get_by_role('heading',name='One new local issue recorded.',exact=True).wait_for();g.wait_for_function("!document.querySelector('.ap-working') && !document.querySelector('.ap-save-status .ap-spin')")
  receipt=g.locator('.ap-receipt').inner_text();g.reload();g.get_by_role('heading',name='One new local issue recorded.',exact=True).wait_for()
  check('production-bundle independent Practice photo flow/receipt reload works',g.locator('.ap-receipt').inner_text()==receipt and g.get_by_text('public-icon-fixture.jpg',exact=True).count()==1)
  check('375px local Practice production receipt has no overflow',g.evaluate('document.documentElement.scrollWidth<=innerWidth+1'))
  check('production Practice has no sandbox, auth or provider traffic',not R['external_requests'] and not any('/__analyzer-sandbox/' in x or '/auth/v1/' in x or '/functions/v1/' in x for x in R['requests']))
  check('production gate/local Practice have no JavaScript runtime errors',not R['errors'])
  g.screenshot(path=str(OUT/'375-production-practice.png'),full_page=True);c.close();b.close()
except Exception as e:
 R['error']=str(e);raise
finally:
 server.terminate()
 try:server.wait(timeout=5)
 except subprocess.TimeoutExpired:server.kill();server.wait()
 R['passed']=sum(x['pass'] for x in R['checks']);R['failed']=sum(not x['pass'] for x in R['checks']);(OUT/'production-results.json').write_text(json.dumps(R,indent=2)+'\n')
