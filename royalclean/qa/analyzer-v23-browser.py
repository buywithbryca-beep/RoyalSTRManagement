"""Actual Chromium browser + supplied HTTP/SQL sandbox. No owner profile, production or real AI.
Requires existing npm run dev on 3000 and independent V2.3 local sandbox on54330. Never starts either.
Run python3 qa/analyzer-v23-browser.py; fresh contexts only. Fixtures are public icon/tone bytes.
"""
from pathlib import Path
from datetime import datetime, timezone
from urllib.parse import urlparse
import base64, hashlib, json, re, traceback, urllib.request, tempfile
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'qa/analyzer-v23';FIX=ROOT/'qa/analyzer-v21/fixtures'
BASE='http://127.0.0.1:3000';JOB='30000000-5a4d-0000-0000-000000000001';ROOM='21000000-5a4d-0000-0000-000000000002'
DB=f'tenouttaten-analyzer-sandbox-v23:{JOB}:cccccccc-5a4d-0000-0000-000000000001'
R={'at':datetime.now(timezone.utc).isoformat(),'scope':'Actual headless Chromium, mobile viewports/file inputs/device IndexedDB and real supplied HTTP gateway/SQL. Auth/storage/AI stand-ins. GPS mock only for separate fictional cleaning clock. Not physical-phone/real-AI/deployed Supabase acceptance.','checks':[],'runtime_errors':[],'external_requests':[],'requests':[],'screenshots':[],'dropped_responses':[],'contexts':[]}
R['resume_profile']=tempfile.mkdtemp(prefix='analyzer-v23-browser-profile-')
FAULT={'upload':False,'analyze':False,'submit':False}
GEO="""Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition(ok){setTimeout(()=>ok({coords:{latitude:51.04,longitude:-114.07,accuracy:12},timestamp:Date.now()}),5)},watchPosition(){throw Error('No continuous tracking')}}});"""
SNAP="""async(name)=>{const db=await new Promise((ok,no)=>{let r=indexedDB.open(name);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});const v=await new Promise((ok,no)=>{let r=db.transaction('device','readonly').objectStore('device').get('v23');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});db.close();return v} """
MEDIA="""async(name)=>{let db=await new Promise((ok,no)=>{let r=indexedDB.open(name);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});let s=await new Promise((ok,no)=>{let r=db.transaction('device','readonly').objectStore('device').get('v23');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});db.close();async function info(b){const bytes=await b.arrayBuffer();return {type:b.type,size:b.size,sha256:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join(''),signature:Array.from(new Uint8Array(bytes).slice(0,3))}};return await Promise.all(Object.values(s.media).filter(x=>x.metadata.request_id===s.draft.request_id).map(async x=>({metadata:x.metadata,original:await info(x.original),upload:await info(x.upload),frames:x.frames?.map(y=>({length:y.length,signature:atob(y).slice(0,3).split('').map(z=>z.charCodeAt(0))}))}))) }"""
PROGRESS="""async()=>{let storage=Object.fromEntries(Object.entries(localStorage).filter(([k])=>k.startsWith('royalclean.practice')));let databases={};async function stable(v){if(v instanceof Blob)return {type:v.type,size:v.size,hash:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await v.arrayBuffer()))).join(',')};if(Array.isArray(v))return await Promise.all(v.map(stable));if(v&&typeof v==='object')return Object.fromEntries(await Promise.all(Object.entries(v).map(async([k,x])=>[k,await stable(x)])));return v};for(const x of await indexedDB.databases()){if(!x.name.startsWith('royalclean.practice'))continue;let db=await new Promise(ok=>{let r=indexedDB.open(x.name);r.onsuccess=()=>ok(r.result)});databases[x.name]={};for(const store of db.objectStoreNames){const records=await new Promise(ok=>{let r=db.transaction(store,'readonly').objectStore(store).getAll();r.onsuccess=()=>ok(r.result)});databases[x.name][store]=await stable(records)}db.close()}return {storage,databases}}"""
def check(name,v):
 R['checks'].append({'name':name,'pass':bool(v)});print(('PASS ' if v else 'FAIL ')+name,flush=True)
 if not v:raise AssertionError(name)
def state():return json.load(urllib.request.urlopen('http://127.0.0.1:54330/sandbox/state'))
def actual(body):
 auth=json.load(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:54330/auth/v1/token?grant_type=password',data=json.dumps({'email':'casey@sandbox.test','password':'sandbox-pass'}).encode(),headers={'apikey':'sandbox-anon','Content-Type':'application/json'})))
 return json.load(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:54330/functions/v1/cleaner-analyzer',data=json.dumps(body).encode(),headers={'apikey':'sandbox-anon','Authorization':'Bearer '+auth['access_token'],'Content-Type':'application/json'})))
def network(route):
 req=route.request
 if req.url.startswith(('blob:','data:')):route.continue_();return
 if urlparse(req.url).netloc!=urlparse(BASE).netloc:R['external_requests'].append(req.url);route.abort();return
 if '/__analyzer-sandbox/' not in req.url:route.continue_();return
 body=None
 if '/functions/v1/cleaner-analyzer' in req.url:
  body=req.post_data_json;record={**body};record['frames']={k:len(v) for k,v in body.get('frames',{}).items()};R['requests'].append(record)
 kind='upload' if '/storage/v1/object/' in req.url and req.method=='POST' else body.get('action') if body else None
 if kind in FAULT and FAULT[kind]:
  FAULT[kind]=False
  response=route.fetch()
  R['dropped_responses'].append({'kind':kind,'status':response.status,'request_id':body.get('request_id') if body else None,'committed_before_abort':response.status==200})
  route.abort('failed')
 elif kind=='context':
  response=route.fetch();R['contexts'].append(response.json());route.fulfill(response=response)
 else:route.continue_()
def page(c,path):
 g=c.new_page();g.on('pageerror',lambda e:R['runtime_errors'].append(str(e)));g.on('dialog',lambda d:d.accept());g.goto(BASE+path);return g
def idle(g):
 g.wait_for_function("!document.querySelector('.ap-working') && !document.querySelector('.ap-save-status .ap-spin')");g.wait_for_timeout(100)
def snap(g):return g.evaluate(SNAP,DB)
def capture_selects(g):
 g.locator('.ap-card:not(.ap-scenarios) .ap-field select').first.wait_for(state='visible');return g.locator('.ap-card:not(.ap-scenarios) .ap-field select')
def choose_section(g,title):
 sections=R['contexts'][-1]['sections'];item=next(x for x in sections if x['title']==title);capture_selects(g).first.select_option(item['job_section_id']);idle(g);R['selected_section']=item['job_section_id']
def choose_physical(g):
 global ROOM
 section=next(x for x in R['contexts'][-1]['sections'] if x['title']=='Bathrooms');physical=next(x for x in section['rooms'] if x['name']=='Ensuite');capture_selects(g).nth(1).select_option(physical['id']);idle(g);ROOM=physical['id'];R['corrected_room']=ROOM;R['corrected_section']=section['job_section_id']
def shot(g,name):
 p=OUT/name;g.screenshot(path=str(p),full_page=True);R['screenshots'].append(str(p.relative_to(ROOT)))
def upload(g,kind,files):
 sel={ 'photo':'.ap-capture input[accept^="image/"]','video':'.ap-capture input[accept^="video/"]','voice':'.ap-file-choice input' }[kind]
 g.locator(sel).set_input_files([str(FIX/f) for f in files]);idle(g)
if (OUT/'browser-results.json').exists():raise RuntimeError('Prior browser result exists; inspect and resume preserved IDs/profile instead of replaying this journey.')
try:
 p=sync_playwright().start()
 c=p.chromium.launch_persistent_context(R['resume_profile'],headless=True,viewport={'width':390,'height':844},has_touch=True,permissions=['geolocation'],service_workers='block');b=c.browser;c.route('**/*',network);c.add_init_script(GEO)
 g=page(c,'/clean/');g.get_by_test_id('hold-check-in').wait_for();g.wait_for_function("!document.querySelector('[data-testid=hold-check-in]').disabled");g.get_by_test_id('hold-check-in').focus();g.keyboard.press('Enter');g.get_by_role('button',name='Confirm check in',exact=True).click();g.get_by_role('button',name='Continue Cleaning',exact=True).click();g.wait_for_url('**/clean/job')
 g.get_by_role('button',name=re.compile('^Rooms')).click();g.get_by_role('button',name=re.compile('Kitchen')).first.click();g.locator('.room-notes textarea').fill('Fictional cleaning progress stays intact during Analyzer.');g.locator('.room-checklist input').first.check();g.get_by_label('Choose practice photos from library',exact=True).first.set_input_files(str(FIX/'public-icon-fixture.jpg'));g.get_by_text('Saved on this device · not uploaded',exact=True).first.wait_for();g.wait_for_timeout(200)
 beforeProgress=g.evaluate(PROGRESS);R['progress_before']=beforeProgress
 g.goto(BASE+'/clean/job');g.get_by_role('button',name='Try Analyzer sandbox',exact=True).click();g.get_by_role('button',name='Confirm Sandbox Condo',exact=True).wait_for();idle(g)
 check('actual sandbox home locked; fictional scenario controls absent',g.get_by_text('Sandbox Condo',exact=True).count()>0 and not g.locator('.ap-scenarios').count() and g.get_by_label('Home locked').count()==1)
 for width in [375,390,430,1440]:
  g.set_viewport_size({'width':width,'height':844});check(f'{width}px no horizontal overflow',g.evaluate('document.documentElement.scrollWidth<=innerWidth+1'));check(f'{width}px existing cobalt primary action and touch size',g.locator('.ap-home-card .ap-primary').evaluate('(e)=>["rgb(47, 107, 255)","rgb(31, 79, 214)"].includes(getComputedStyle(e).backgroundColor) && e.getBoundingClientRect().height>=44'));shot(g,f'{width}-home.png')
 g.set_viewport_size({'width':390,'height':844});g.get_by_role('button',name='Confirm Sandbox Condo',exact=True).click();choose_section(g,'Kitchen');g.get_by_role('button',name='Continue to capture',exact=True).click();g.locator('.ap-field textarea').first.fill('Fictional sink concern for valid file handling. #slow');idle(g)
 req=snap(g)['draft']['request_id'];R['primary_request']=req
 check('sandbox words-only Analyze is disabled with Report Issue guidance',g.get_by_role('button',name='Analyze · sandbox sample',exact=True).is_disabled() and 'Report Issue' in g.locator('body').inner_text())
 # Accepted but undecodable file: real IDB persistence before codec failure.
 corrupt=b'fictional invalid HEIC fixture';preFiles=len(state()['staged_files'])
 g.locator('.ap-capture input[accept^="image/"]').set_input_files({'name':'unsupported.heic','mimeType':'image/heic','buffer':corrupt});idle(g)
 failedMedia=g.evaluate(MEDIA,DB);bad=failedMedia[0];R['failed_conversion']=bad
 check('failed conversion persists original bytes and a stable capture before any upload',len(failedMedia)==1 and bad['original']['sha256']==hashlib.sha256(corrupt).hexdigest() and bad['metadata'].get('upload_prepared')==False and len(state()['staged_files'])==preFiles)
 g.reload();g.get_by_text('Not ready · retry or remove',exact=True).wait_for();idle(g);recoveredBad=g.evaluate(MEDIA,DB)[0]
 check('conversion failure reload retains same request, capture and original',snap(g)['draft']['request_id']==req and recoveredBad['metadata']['capture_id']==bad['metadata']['capture_id'] and recoveredBad['original']['sha256']==bad['original']['sha256'])
 g.locator('.ap-media').filter(has_text='unsupported.heic').get_by_role('button',name='Remove',exact=True).click();idle(g)
 if g.get_by_role('button',name='Continue to capture',exact=True).count():g.get_by_role('button',name='Continue to capture',exact=True).click()
 FAULT['upload']=True;upload(g,'photo',['public-icon-fixture.jpg']);check('lost actual upload response preserves original and same pending request',snap(g)['draft']['request_id']==req and g.get_by_text('Not ready · retry or remove',exact=True).count()==1)
 g.get_by_role('button',name='Return to cleaning',exact=True).first.click();check('pending original blocks return without losing input',g.url.endswith('/clean/analyzer-preview'))
 g.get_by_role('button',name='Retry original',exact=True).first.click();idle(g);check('409 uncertain upload recovers registration without second capture',snap(g)['draft']['receipt']['media'] and len(snap(g)['draft']['receipt']['media'])==1)
 upload(g,'photo',['public-icon-fixture.png','public-icon-fixture.webp','public-icon-fixture.heic']);upload(g,'video',['public-icon-fixture.mp4']);g.get_by_role('button',name='Record microphone',exact=True).click();g.get_by_text(re.compile('Microphone access was not available')).wait_for()
 check('unavailable headless microphone is visible without discarding notes or other originals',len(snap(g)['draft']['receipt']['media'])==5 and snap(g)['draft']['note'].startswith('Fictional sink concern'))
 upload(g,'voice',['voice-fixture.m4a'])
 media=g.evaluate(MEDIA,DB);R['media_after_upload']=media
 check('actual JPEG/PNG/WebP/HEIC/video/voice originals all register',len(media)==6 and len(snap(g)['draft']['receipt']['media'])==6 and not g.get_by_text('Not ready · retry or remove',exact=True).count())
 check('every original byte hash equals selected fixture',all(x['original']['sha256']==hashlib.sha256((FIX/x['metadata']['name']).read_bytes()).hexdigest() for x in media))
 check('PNG/WebP/HEIC use separately encoded JPEG uploads, not relabeled originals',all(x['upload']['type']=='image/jpeg' and x['upload']['signature']==[255,216,255] and x['upload']['sha256']!=x['original']['sha256'] for x in media if x['metadata']['name'].endswith(('.png','.webp','.heic'))))
 # Real server-side remove outside this UI, then authoritative status recovery.
 old=next(x for x in media if x['metadata']['name']=='public-icon-fixture.jpg');oldid=old['metadata']['capture_id'];removed=actual({'action':'remove_media','request_id':req,'capture_id':oldid});R['external_remove_receipt']=removed['receipt']
 g.reload();g.locator('.ap-media').filter(has_text='public-icon-fixture.jpg').get_by_role('button',name='Retry original',exact=True).wait_for();idle(g);requeued=next(x for x in g.evaluate(MEDIA,DB) if x['metadata']['name']=='public-icon-fixture.jpg');R['authoritative_requeue']=requeued
 check('confirmed missing registered original is atomically requeued under a new capture ID',requeued['metadata']['capture_id']!=oldid and requeued['metadata']['previous_capture_id']==oldid and requeued['original']['sha256']==old['original']['sha256'] and snap(g)['draft']['request_id']==req)
 g.locator('.ap-media').filter(has_text='public-icon-fixture.jpg').get_by_role('button',name='Retry original',exact=True).click();idle(g)
 check('requeued original reuploads under new path and registers once',len(snap(g)['draft']['receipt']['media'])==6 and oldid not in [x['capture_id'] for x in snap(g)['draft']['receipt']['media']] and requeued['metadata']['capture_id'] in [x['capture_id'] for x in snap(g)['draft']['receipt']['media']])
 # Actual input-limit rejection: oversized file is never sent to the sandbox.
 initialUploads=len([x for x in R['dropped_responses'] if x['kind']=='upload']);g.locator('.ap-capture input[accept^="video/"]').evaluate("e=>{const f=new File([new Uint8Array(50*1024*1024+1)],'oversize.mp4',{type:'video/mp4'});const d=new DataTransfer();d.items.add(f);e.files=d.files;e.dispatchEvent(new Event('change',{bubbles:true}))}");idle(g)
 check('50 MiB + 1 video visibly rejected before persistence/upload',g.get_by_text(re.compile('File exceeds 52,428,800')).count()==1 and len(snap(g)['draft']['receipt']['media'])==6);g.locator('.ap-media').filter(has_text='oversize.mp4').get_by_role('button',name='Remove',exact=True).click();idle(g)
 # Device draft failure and guard, actual IndexedDB throw at the next write.
 g.evaluate("()=>{window.__failSave=true;window.__put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...a){if(window.__failSave&&this.name==='device')throw new DOMException('QA quota failure','QuotaExceededError');return window.__put.apply(this,a)};}")
 g.locator('.ap-field textarea').first.fill('Fictional unsaved correction retained. #slow');g.get_by_role('button',name='Retry saving',exact=True).wait_for();g.get_by_role('button',name='Return to cleaning',exact=True).first.click();check('actual IDB failure keeps edit and blocks navigation',g.url.endswith('/clean/analyzer-preview') and g.locator('.ap-field textarea').first.input_value()=='Fictional unsaved correction retained. #slow');g.evaluate('__failSave=false');g.get_by_role('button',name='Retry saving',exact=True).click();idle(g)
 FAULT['analyze']=True;g.get_by_role('button',name='Analyze · sandbox sample',exact=True).click();g.get_by_role('heading',name='The cleaner’s finding',exact=True).wait_for(timeout=60000);idle(g)
 check('V2.3 lost analyzed response recovers durable same-ID analysis with one call',snap(g)['draft']['request_id']==req and snap(g)['draft']['receipt']['analysis_current'] and len([x for x in R['requests'] if x.get('action')=='analyze' and x.get('request_id')==req])==1)
 media=g.evaluate(MEDIA,DB);video=next(x for x in media if x['metadata']['kind']=='video');check('actual original MP4 produces four persisted bounded JPEG frames',len(video['frames'])==4 and all(x['length']<=2000000 and x['signature']==[255,216,255] for x in video['frames']))
 check('Review prevents unsupported section clearing instead of silently filing the old location',capture_selects(g).first.locator('option[value=other]').evaluate('(e)=>e.disabled'))
 guidance=snap(g)['draft']['analysis']['cleaner_guidance']['guest_ready'];check('guest readiness enum is displayed as guidance',{'yes':'Ready','no':'Not ready','unsure':'Unsure'}[guidance] in g.locator('.ap-assessment').inner_text())
 choose_section(g,'Bathrooms');choose_physical(g);g.get_by_role('textbox',name=re.compile('^Title')).fill('Corrected browser bathroom finding');g.locator('.ap-field-pair select').nth(1).select_option('low');g.get_by_label('Correction / additional note',exact=False).fill('Fictional correction beside original engine output.');g.get_by_label('I disagree with part',exact=False).check();g.get_by_label('This is a new problem',exact=False).check();idle(g)
 g.locator('.ap-media').filter(has_text='public-icon-fixture.jpg').get_by_role('button',name='Remove',exact=True).click();idle(g);check('actual Review removal restores Capture, clears obsolete analysis and keeps corrections',snap(g)['draft']['receipt']['analysis_current']==False and snap(g)['draft']['step']=='capture' and snap(g)['draft']['analysis']==None and snap(g)['draft']['final']['room_id']==R['corrected_room'] and snap(g)['draft']['final']['job_section_id']==R['corrected_section'])
 g.locator('.ap-field textarea').first.fill('Fictional final evidence after removal.');g.get_by_role('button',name='Analyze · sandbox sample',exact=True).click();g.get_by_role('heading',name='The cleaner’s finding',exact=True).wait_for();idle(g);check('invalidated analysis is refunded and current review restores',snap(g)['draft']['receipt']['analysis_current'] and snap(g)['draft']['final']['room_id']==R['corrected_room'] and snap(g)['draft']['final']['job_section_id']==R['corrected_section'] and snap(g)['draft']['final']['title']=='Corrected browser bathroom finding')
 g.get_by_label('This is a new problem',exact=False).check();idle(g)
 for width in [375,390,430,1440]:
  g.set_viewport_size({'width':width,'height':844});check(f'{width}px current review no overflow',g.evaluate('document.documentElement.scrollWidth<=innerWidth+1'));shot(g,f'{width}-review.png')
 pre=state();FAULT['submit']=True;g.get_by_role('button',name='Submit sandbox finding',exact=True).click();g.get_by_role('heading',name='One new sandbox issue recorded.',exact=True).wait_for(timeout=30000);idle(g);receipt=snap(g)['draft']['receipt'];R['submission_receipt']=receipt;post=state()
 check('lost submitted response recovers one issue, assessment and sandbox alert',receipt['state']=='submitted' and len(post['issues'])==len(pre['issues'])+1 and len(post['assessments'])==len(pre['assessments'])+1 and len(post['notifications'])==len(pre['notifications'])+1)
 observation=next(x for x in post['assessments'] if x['id']==receipt['assessment_id']);check('submitted assessment uses corrected room and separate cleaner report',observation['room_id']==R['corrected_room'] and observation['engine_urgency']=='moderate' and observation['cleaner_report']['urgency']=='low' and observation['cleaner_report']['note']=='Fictional correction beside original engine output.')
 g.reload();g.get_by_role('heading',name='One new sandbox issue recorded.',exact=True).wait_for();idle(g);check('browser reload keeps same submitted receipt and original hashes',snap(g)['draft']['receipt']['request_id']==req and len(g.evaluate(MEDIA,DB))==5)
 for width in [375,390,430,1440]:
  g.set_viewport_size({'width':width,'height':844});check(f'{width}px durable receipt no overflow',g.evaluate('document.documentElement.scrollWidth<=innerWidth+1'));shot(g,f'{width}-receipt.png')
 g.get_by_role('button',name='Return to cleaning',exact=True).first.click();g.wait_for_url('**/clean/job');check('production tile remains literally disabled in approved six-tile grid',g.get_by_role('button',name=re.compile('KDABRA Analyzer')).is_disabled() and g.locator('.section-tile').count()==6)
 afterProgress=g.evaluate(PROGRESS);R['progress_after']=afterProgress;check('clock, checklist, note, turnover and original photo stores unchanged after return/reload',afterProgress==beforeProgress)
 # A second actual browser request uses real engine-failure marker and existing issue.
 g.goto(BASE+'/clean/analyzer-preview');g.get_by_role('button',name='Start another sandbox finding',exact=True).wait_for();g.get_by_role('button',name='Start another sandbox finding',exact=True).click();idle(g);g.get_by_role('button',name='Confirm Sandbox Condo',exact=True).click();choose_section(g,'Bathrooms');g.get_by_role('button',name='Continue to capture',exact=True).click();upload(g,'photo',['public-icon-fixture.jpg']);g.locator('.ap-field textarea').first.fill('Fictional manual finding. #ai-down');idle(g)
 for attempt in [1,2]:
  g.get_by_role('button',name='Analyze · sandbox sample',exact=True).click();idle(g)
  check(f'actual engine failure attempt {attempt} keeps same original and records attempt',snap(g)['draft']['receipt']['analysis_attempts']==attempt and len(snap(g)['draft']['receipt']['media'])==1)
 g.get_by_role('heading',name='The cleaner’s finding',exact=True).wait_for();check('twice-failed manual review shows no obsolete assessment',snap(g)['draft']['receipt']['state']=='failed' and snap(g)['draft']['analysis']==None and not g.locator('.ap-assessment').count())
 g.get_by_role('textbox',name=re.compile('^Title')).fill('Fictional manual browser finding');g.locator('.ap-issue').filter(has_text='Bathroom fan is loud').locator('input[type=radio]').check();idle(g);preManual=state();g.get_by_role('button',name='Submit sandbox finding',exact=True).click();g.get_by_role('heading',name='Added to the existing sandbox issue.',exact=True).wait_for();idle(g);manual=snap(g)['draft']['receipt'];R['manual_duplicate_receipt']=manual;postManual=state()
 check('actual manual duplicate filing returns seeded issue with no second issue or assessment',manual['attached_to_existing'] and manual['issue_id']=='60000000-5a4d-0000-0000-000000000001' and manual['assessment_id']==None and len(postManual['issues'])==len(preManual['issues']) and len(postManual['assessments'])==len(preManual['assessments']))
 g.reload();g.get_by_role('heading',name='Added to the existing sandbox issue.',exact=True).wait_for();idle(g);check('manual receipt survives reload with same request ID',snap(g)['draft']['request_id']==manual['request_id']);check('second sandbox flow still leaves original cleaning progress unchanged',g.evaluate(PROGRESS)==beforeProgress)
 # Controls alter only the supplied throwaway fixture; always restore its original state.
 def control(path,body):return json.load(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:54330/sandbox/'+path,data=json.dumps(body).encode(),headers={'Content-Type':'application/json'})))
 ectx=b.new_context(viewport={'width':390,'height':844},service_workers='block');ectx.route('**/*',network)
 try:
  control('switch',{'on':False});e=page(ectx,'/clean/analyzer-preview');e.locator('.ap-error').wait_for();idle(e);check('actual feature switch off disables fresh browser home confirmation',e.locator('.ap-home-card .ap-primary').is_disabled());e.close();control('switch',{'on':True})
  control('job',{'job_id':JOB,'status':'awaiting_qc'});e=page(ectx,'/clean/analyzer-preview');e.locator('.ap-error').wait_for();idle(e);check('actual ended-job context disables fresh browser home confirmation',e.locator('.ap-home-card .ap-primary').is_disabled());e.close();g.reload();g.get_by_role('heading',name='Added to the existing sandbox issue.',exact=True).wait_for();check('historical actual submitted receipt remains readable after job ends',snap(g)['draft']['receipt']['request_id']==manual['request_id'])
 finally:control('job',{'job_id':JOB,'status':'in_progress'});control('switch',{'on':True});ectx.close()
 # Separate owner-isolated local practice: no sandbox calls even while sandbox exists.
 d=b.new_context(viewport={'width':375,'height':844},has_touch=True,service_workers='block');d.route('**/*',network);h=page(d,'/clean/analyzer-practice');h.get_by_role('button',name='Confirm Seton Social',exact=True).wait_for();n=len(R['requests']);h.get_by_role('button',name='Confirm Seton Social',exact=True).click();h.locator('.ap-card:not(.ap-scenarios) .ap-field select').first.select_option('other');h.get_by_label('Other location',exact=True).fill('Fictional practice closet');h.get_by_role('button',name='Continue to capture',exact=True).click();h.locator('.ap-field textarea').first.fill('Fictional words-only context independent of sandbox.');idle(h);check('Practice words-only Analyzer is disabled and explains Report Issue',h.get_by_role('button',name='Analyze · sample only',exact=True).is_disabled() and 'Report Issue' in h.locator('body').inner_text());h.locator('.ap-capture input[accept^=\"image/\"]').set_input_files(str(FIX/'public-icon-fixture.jpg'));h.get_by_text('Added to local demo',exact=True).wait_for();idle(h);h.get_by_role('button',name='Analyze · sample only',exact=True).click();h.get_by_role('heading',name='The cleaner’s finding',exact=True).wait_for();h.get_by_label('This is a new problem',exact=False).check();h.get_by_role('button',name='Save local demo finding',exact=True).click();h.get_by_role('heading',name='One new local issue recorded.',exact=True).wait_for();h.reload();h.get_by_role('heading',name='One new local issue recorded.',exact=True).wait_for();check('independent local Practice photo flow/reload makes no sandbox request',len(R['requests'])==n);shot(h,'375-practice-receipt.png');d.close();c.close();b.close()
 check('no browser runtime errors or external provider requests',not R['runtime_errors'] and not R['external_requests'])
except Exception as e:
 R['error']=str(e);R['traceback']=traceback.format_exc();print(R['traceback'],flush=True)
 try:shot(g,'failure.png');R['failure_dom']=g.locator('body').inner_text()
 except Exception:pass
 raise
finally:
 R['passed']=sum(x['pass'] for x in R['checks']);R['failed']=sum(not x['pass'] for x in R['checks']);(OUT/'browser-results.json').write_text(json.dumps(R,indent=2)+'\n')
 try:c.close()
 except Exception:pass
 try:p.stop()
 except Exception:pass
