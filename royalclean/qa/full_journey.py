"""C4 assembled LOCAL practice journey. Not real OPS/backend or real-phone testing.
Build first: npm run build; run python3 qa/full_journey.py.
Optional tooling: Python playwright + its Chromium. Loopback server always stops.
Persistent browser profiles are temporary and removed on exit; no real records.
"""
from pathlib import Path
from datetime import datetime, timezone
import json
import os
import shutil
import subprocess
import tempfile
import time
import urllib.request
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = 'http://127.0.0.1:3103'
CLOCK = 'royalclean.practice.clock.v1'
ROOMS = 'royalclean.practice.rooms.v1.practice-willow'
FLOW = 'royalclean.practice.turnover.v1.practice-willow'
OUT = ROOT / 'qa' / 'journey-screenshots'
OUT.mkdir(exist_ok=True)
FIXTURE = ROOT / 'public/clean/assets/icons/icon-192.png'
results = {'scope': 'Assembled fictional local practice only. No production uploads, notifications, auth or real-phone camera.', 'checked_at': datetime.now(timezone.utc).isoformat(), 'checks': [], 'screenshots': [], 'errors': [], 'external_requests': []}
ROOM_NAMES = [('entry', 'Entry'), ('kitchen', 'Kitchen'), ('living-room', 'Living Room'), ('primary-bedroom', 'Primary Bedroom'), ('bedroom-2', 'Bedroom 2'), ('bathroom', 'Bathroom'), ('laundry', 'Laundry'), ('balcony', 'Balcony')]
COUNTS = [('Coffee pods', '24'), ('Toilet paper', '8'), ('Paper towels', '2'), ('Dishwasher tablets', '12'), ('Laundry detergent', '1'), ('Toiletries', '4'), ('Garbage bags', '10')]

def check(name, value):
    results['checks'].append({'name': name, 'pass': bool(value)})
    print(('PASS ' if value else 'FAIL ') + name, flush=True)
    if not value:
        raise AssertionError(name)

def stored(page, key=FLOW):
    return page.evaluate('(key)=>JSON.parse(localStorage.getItem(key))', key)

def capture(page, name):
    page.screenshot(path=str(OUT/name), full_page=True, animations='disabled')
    results['screenshots'].append(name)

def record(page):
    page.on('pageerror', lambda e: results['errors'].append(str(e)))
    page.on('request', lambda r: results['external_requests'].append(r.url) if not r.url.startswith(BASE) and not r.url.startswith(('blob:', 'data:')) else None)

def go(page, path):
    page.goto(BASE+path, wait_until='networkidle')
    page.wait_for_selector('#main-content')

def nav(page, label):
    page.get_by_role('navigation', name='Mobile primary navigation').get_by_role('link', name=label, exact=True).click()

def media_panel(page):
    return page.locator('.practice-photos').filter(has=page.locator('input[aria-label="Choose practice photos from library"]')).first

def upload(page, panel=None, name='evidence.png'):
    panel = panel if panel is not None else media_panel(page)
    before = panel.locator('.media-card').count()
    panel.locator('input[aria-label="Choose practice photos from library"]').set_input_files({'name': name, 'mimeType': 'image/png', 'buffer': FIXTURE.read_bytes()})
    page.wait_for_function('() => document.querySelectorAll(".media-drafts").length===0', timeout=15000)
    panel.locator('.media-card').nth(before).wait_for()
    return panel

def start(page):
    go(page, '/clean/')
    page.get_by_role('button', name='Clock In', exact=True).click()
    page.get_by_role('button', name='Start practice clock', exact=True).click()
    page.get_by_text('Practice clock running.', exact=True).wait_for()
    return stored(page, CLOCK)

BLOCK_FLOW = """() => { window.__set = Storage.prototype.setItem; Storage.prototype.setItem=function(k,v){ if(k.startsWith('royalclean.practice.turnover.'))throw new DOMException('Full','QuotaExceededError');return window.__set.call(this,k,v);}; }"""
RESTORE_FLOW = '() => { Storage.prototype.setItem=window.__set; }'
BLOCK_MEDIA = """() => { window.__tx=IDBDatabase.prototype.transaction; IDBDatabase.prototype.transaction=function(stores,mode,...rest){if(mode==='readwrite')throw new DOMException('Full','QuotaExceededError');return window.__tx.call(this,stores,mode,...rest);}; }"""
RESTORE_MEDIA = '() => { IDBDatabase.prototype.transaction=window.__tx; }'

server = subprocess.Popen(['node','serve.mjs'], cwd=ROOT, env={**os.environ, 'PORT':'3103','HOST':'127.0.0.1'}, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
profiles = []
try:
    for _ in range(60):
        try:
            urllib.request.urlopen(BASE+'/clean/', timeout=1)
            break
        except OSError:
            if server.poll() is not None:
                raise RuntimeError(server.stdout.read().decode())
            time.sleep(.2)
    with sync_playwright() as p:
        for width in [375, 390, 430]:
            profile = tempfile.mkdtemp(prefix=f'royalclean-c4-{width}-')
            profiles.append(profile)
            options = {'headless':True, 'args':['--no-sandbox'], 'viewport':{'width':width, 'height':844}, 'locale':'en-CA'}
            context = p.chromium.launch_persistent_context(profile, **options)
            page = context.new_page()
            record(page)
            prefix = f'{width}px '
            go(page, '/clean/job/rooms/entry')
            check(prefix+'without clock room edits and Done disabled', page.get_by_role('textbox',name='Notes',exact=False).is_disabled() and page.get_by_role('button',name='Done',exact=True).is_disabled())
            check(prefix+'no fake evidence from reference photographs', stored(page, ROOMS) is None)
            initial = start(page)
            check(prefix+'actual device clock stored durably', initial['jobId']=='practice-willow' and initial['startedAt'] and page.get_by_test_id('job-elapsed').inner_text()!='')
            check(prefix+'notification is honestly not sent', page.get_by_text('No notification was sent.',exact=False).is_visible())
            capture(page, f'active-{width}.png')
            page.evaluate('async()=>{ await navigator.serviceWorker.ready; }')
            page.reload(wait_until='networkidle')
            page.wait_for_function('navigator.serviceWorker.controller !== null',timeout=20000)
            check(prefix+'worker scope cleaner only', page.evaluate("async()=> (await navigator.serviceWorker.getRegistration('/clean/')).scope").endswith('/clean/'))
            go(page, '/clean/')
            check(prefix+'duplicate Clock In replaced with Continue',page.get_by_role('button',name='Clock In',exact=True).count()==0 and stored(page,CLOCK)==initial)
            go(page, '/clean/job/before-you-leave')
            check(prefix+'incomplete clean cannot clock out',page.get_by_role('button',name='Clock Out · finish practice',exact=True).is_disabled() and (stored(page) or {}).get('finished') is None)
            go(page, '/clean/job/rooms/entry')
            note=page.get_by_role('textbox',name='Notes',exact=False)
            note.fill(f'Fictional entry note {width}')
            for box in page.get_by_role('checkbox').all(): box.check()
            page.get_by_role('button',name='Done',exact=True).click()
            page.get_by_role('alert').last.wait_for()
            check(prefix+'missing mandatory room photo blocks Done',page.url.endswith('/entry') and page.get_by_role('alert').count()>0 and stored(page,ROOMS)['rooms']['entry']['status']=='in_progress')
            panel=upload(page,name='entry.png')
            check(prefix+'actual original photo thumbnail decoded',panel.locator('.media-thumbnail img').evaluate('(i)=>i.complete && i.naturalWidth>0'))
            panel.get_by_role('button',name='View photo entry.png',exact=True).click()
            check(prefix+'full photo opens native modal',page.get_by_role('dialog',name='Full photo preview').is_visible())
            page.keyboard.press('Escape')
            caption=panel.get_by_role('textbox',name='Caption',exact=False)
            caption.fill('Fictional entry evidence')
            prompts=[]
            def accept_alert(dialog):
                prompts.append(dialog.message)
                dialog.accept()
            page.on('dialog',accept_alert)
            nav(page,'Jobs')
            check(prefix+'unsaved caption blocks accidental app navigation',page.url.endswith('/entry') and len(prompts)==1 and caption.input_value()=='Fictional entry evidence')
            page.remove_listener('dialog',accept_alert)
            panel.get_by_role('button',name='Save caption on device',exact=True).click()
            page.wait_for_selector('.media-drafts',state='detached')
            check(prefix+'caption saved locally',panel.get_by_role('textbox',name='Caption',exact=False).input_value()=='Fictional entry evidence')
            page.get_by_role('button',name='Done',exact=True).click()
            page.get_by_role('heading',name='Your rooms',exact=True).wait_for()
            check(prefix+'Done returns to room grid only after photo verification',stored(page,ROOMS)['rooms']['entry']['status']=='done')
            page.close()
            context.close()
            context=p.chromium.launch_persistent_context(profile,**options)
            page=context.new_page()
            record(page)
            go(page,'/clean/job/rooms/entry')
            check(prefix+'close and reopen restores timestamp note checklist and photo',stored(page,CLOCK)==initial and page.get_by_role('textbox',name='Notes',exact=False).input_value()==f'Fictional entry note {width}' and page.locator('.media-card').count()==1 and all(b.is_checked() for b in page.get_by_role('checkbox').all()))
            context.set_offline(True)
            page.reload(wait_until='networkidle')
            check(prefix+'offline deep route and local photo resume',page.get_by_role('heading',name='Entry',exact=True).is_visible() and page.locator('.media-thumbnail img').first.evaluate('(i)=>i.complete && i.naturalWidth>0') and page.get_by_text('You are offline.',exact=False).is_visible())
            page.get_by_role('textbox',name='Notes',exact=False).fill(f'Offline note {width}')
            check(prefix+'offline edits save without pretending upload',stored(page,ROOMS)['rooms']['entry']['notes']==f'Offline note {width}' and page.get_by_text('Saved on this device · not uploaded',exact=True).count()>0)
            context.set_offline(False)
            go(page,'/clean/job/rooms/entry')
            page.get_by_role('checkbox').first.uncheck()
            check(prefix+'revisiting Done can reopen unfinished room',stored(page,ROOMS)['rooms']['entry']['status']=='in_progress')
            page.get_by_role('checkbox').first.check()
            page.get_by_role('button',name='Done',exact=True).click()
            page.get_by_role('heading',name='Your rooms',exact=True).wait_for()
            for room_id,room_name in ROOM_NAMES[1:]:
                page.get_by_role('button',name=f'{room_name}, Not Started',exact=True).click()
                for box in page.get_by_role('checkbox').all(): box.check()
                page.get_by_role('textbox',name='Notes',exact=False).fill(f'{room_name} fictional evidence')
                upload(page,name=f'{room_id}.png')
                page.get_by_role('button',name='Done',exact=True).click()
                page.get_by_role('heading',name='Your rooms',exact=True).wait_for()
            check(prefix+'all eight rooms have actual photos and saved Done states',all(r['status']=='done' for r in stored(page,ROOMS)['rooms'].values()) and page.get_by_role('button',name=', Done',exact=False).count()==8)
            capture(page,f'rooms-{width}.png')
            go(page,'/clean/job/inventory')
            actual=page.get_by_role('textbox',name='Actual Coffee pods',exact=True)
            actual.fill('-1')
            check(prefix+'incorrect count is retained with correction guidance',actual.input_value()=='-1' and page.get_by_role('alert').count()>0 and stored(page)['inventory']['coffee-pods']['actualInput']=='-1')
            actual.fill('1.5')
            page.reload(wait_until='networkidle')
            check(prefix+'invalid count survives refresh rather than coercion',page.get_by_role('textbox',name='Actual Coffee pods',exact=True).input_value()=='1.5')
            for name,count in COUNTS: page.get_by_role('textbox',name=f'Actual {name}',exact=True).fill(count)
            page.get_by_role('textbox',name='Note for Coffee pods',exact=True).fill('Fictional supply check')
            inventory_panel=page.locator('.inventory-card').first.locator('.practice-photos')
            upload(page,inventory_panel,name='inventory.png')
            page.wait_for_function('(key)=>JSON.parse(localStorage.getItem(key)).inventory["coffee-pods"].photoIds.length===1',arg=FLOW)
            check(prefix+'inventory photo links to its saved count',len(stored(page)['inventory']['coffee-pods']['photoIds'])==1)
            if width==390:
                page.evaluate(BLOCK_FLOW)
                actual=page.get_by_role('textbox',name='Actual Coffee pods',exact=True)
                actual.fill('23')
                check('390px failed count save retains draft and freezes subsequent edits',actual.input_value()=='23' and actual.is_disabled() and stored(page)['inventory']['coffee-pods']['actualInput']=='24')
                page.once('dialog',lambda d:d.accept())
                nav(page,'Jobs')
                check('390px failed inventory save blocks leaving',page.url.endswith('/inventory'))
                page.evaluate(RESTORE_FLOW)
                page.get_by_role('button',name='Retry local save',exact=True).click()
                check('390px explicit retry confirms visible count and unfreezes edits',stored(page)['inventory']['coffee-pods']['actualInput']=='23' and not actual.is_disabled())
                actual.fill('24')
            capture(page,f'inventory-{width}.png')
            go(page,'/clean/job/issues')
            page.get_by_label('Room or location',exact=True).fill('Kitchen')
            page.get_by_label('Issue category',exact=True).select_option('maintenance')
            page.get_by_role('textbox',name='What did you notice?',exact=True).fill('Fictional urgent leak')
            page.get_by_label('Urgency',exact=True).select_option('urgent')
            upload(page,name='issue.png')
            page.get_by_role('button',name='Save practice report',exact=True).click()
            page.wait_for_timeout(300)
            if stored(page)['issues']:
                check(prefix+'urgent issue records but final finish requires safety',not stored(page)['issues'][0]['safetyAcknowledged'])
                page.get_by_role('checkbox',name='Safety guidance acknowledged',exact=True).check()
            else:
                check(prefix+'urgent report cannot commit without explicit safety',stored(page)['issueDraft'] is not None)
                page.get_by_role('checkbox',name='I have read the safety guidance.',exact=False).check()
                page.get_by_role('button',name='Save practice report',exact=True).click()
            page.get_by_role('heading',name='Saved practice reports · 1',exact=True).wait_for()
            check(prefix+'urgent report is local and does not blame or notify',stored(page)['issues'][0]['responsibility']=='not_assessed' and not stored(page)['issues'][0]['managerNotified'])
            saved_report=page.locator('article.flow-record').last
            upload(page,saved_report.locator('.practice-photos'),name='issue-extra.png')
            page.once('dialog',lambda d:d.accept())
            saved_report.get_by_role('button',name='Delete',exact=True).first.click()
            page.wait_for_selector('.media-drafts',state='detached')
            page.wait_for_function('(key)=>JSON.parse(localStorage.getItem(key)).issues[0].photoIds.length===1',arg=FLOW)
            check(prefix+'saved issue Add/Delete corrections reconcile required evidence',saved_report.locator('.media-card').count()==1 and len(stored(page)['issues'][0]['photoIds'])==1)
            go(page,'/clean/job/purchases')
            page.get_by_label('Item purchased',exact=True).select_option('coffee-pods')
            page.get_by_role('textbox',name='Quantity purchased',exact=True).fill('96')
            page.get_by_role('textbox',name='Amount paid CAD',exact=True).fill('19.99')
            page.get_by_role('textbox',name='New actual inventory count',exact=True).fill('100')
            page.get_by_role('textbox',name='Purchase notes',exact=True).fill('Fictional receipt')
            page.get_by_role('button',name='Save practice purchase',exact=True).click()
            page.wait_for_timeout(250)
            check(prefix+'purchase without actual receipt cannot commit',len(stored(page)['purchases'])==0)
            upload(page,name='receipt.png')
            if width==390:
                page.evaluate(BLOCK_MEDIA)
                saved=media_panel(page)
                saved.locator('input[aria-label="Choose replacement photo"]').set_input_files({'name':'receipt-replacement.png','mimeType':'image/png','buffer':FIXTURE.read_bytes()})
                # Replacement needs its stable record ID set by the button first.
                saved.get_by_role('button',name='Replace photo',exact=True).click()
                saved.locator('input[aria-label="Choose replacement photo"]').set_input_files({'name':'receipt-replacement.png','mimeType':'image/png','buffer':FIXTURE.read_bytes()})
                page.get_by_text('Local save failed.',exact=False).wait_for()
                check('390px interrupted local replacement preserves original and visible failed selection',saved.locator('.media-card').count()==1 and saved.get_by_role('button',name='Preview unsaved receipt-replacement.png',exact=True).is_visible())
                page.once('dialog',lambda d:d.accept())
                nav(page,'Jobs')
                check('390px failed media navigation guarded',page.url.endswith('/purchases'))
                page.evaluate(RESTORE_MEDIA)
                saved.get_by_role('button',name='Retry local save',exact=True).click()
                page.wait_for_selector('.media-drafts',state='detached')
                check('390px replacement retry succeeds without duplicate receipt',saved.locator('.media-card').count()==1 and saved.get_by_role('button',name='View photo receipt-replacement.png',exact=True).is_visible())
            page.get_by_role('button',name='Save practice purchase',exact=True).click()
            page.get_by_role('heading',name='Saved practice purchases · 1',exact=True).wait_for()
            check(prefix+'purchase records exact cents and absolute updated inventory once',stored(page)['purchases'][0]['amountCents']==1999 and stored(page)['inventory']['coffee-pods']['actualInput']=='100')
            check(prefix+'committed form resets to a fresh empty draft',page.get_by_role('textbox',name='Quantity purchased',exact=True).input_value()=='' and stored(page)['purchaseDraft'] is None)
            go(page,'/clean/job/before-you-leave')
            check(prefix+'required final checks prevent incomplete clock out',page.get_by_role('button',name='Clock Out · finish practice',exact=True).is_disabled())
            for box in page.get_by_role('checkbox').all(): box.check()
            check(prefix+'complete rooms counts report receipt and final checks enable clock out',page.get_by_role('button',name='Clock Out · finish practice',exact=True).is_enabled())
            if width==390:
                page.evaluate("()=>Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:(s,f)=>f({code:1})}})")
                page.get_by_role('button',name='Optional finish location',exact=True).click()
                check('390px denied one-time location remains optional and truthful',page.get_by_text('Location denied.',exact=False).is_visible())
            capture(page,f'final-checks-{width}.png')
            page.once('dialog',lambda d:d.dismiss())
            page.get_by_role('button',name='Clock Out · finish practice',exact=True).click()
            check(prefix+'cancelled finish leaves active record untouched',(stored(page) or {}).get('finished') is None)
            page.once('dialog',lambda d:d.accept())
            page.get_by_role('button',name='Clock Out · finish practice',exact=True).click()
            page.get_by_role('heading',name='Your cleaning summary',exact=True).wait_for()
            finish=stored(page)['finished']
            check(prefix+'finish stores actual start end duration full rooms records and linked photos',finish['startedAt']==initial['startedAt'] and finish['endedAt'] and finish['durationSeconds']>=0 and len(finish['photos'])==11 and len(finish['issues'])==1 and len(finish['purchases'])==1)
            check(prefix+'finished summary has locked actual photos and no false server success',page.get_by_text('No RoyalSTR submission or management notification was sent.',exact=False).is_visible() and page.get_by_role('button',name='Delete',exact=True).count()==0)
            capture(page,f'summary-{width}.png')
            page.reload(wait_until='networkidle')
            check(prefix+'repeated summary refresh preserves immutable finish timestamp',stored(page)['finished']==finish)
            go(page,'/clean/job/rooms/entry')
            check(prefix+'finished room checklist and photo mutations disabled',page.get_by_role('checkbox').first.is_disabled() and page.get_by_role('button',name='Done',exact=True).is_disabled() and page.locator('input[type=file]').count()==0)
            nav(page,'Profile')
            page.get_by_role('button',name='Open practice management',exact=True).click()
            page.get_by_role('button',name='Review practice cleaning',exact=True).click()
            page.get_by_role('textbox',name='Practice review note',exact=True).fill('Fictional local QC observation')
            check(prefix+'QC note persists before approval and remains pending',stored(page)['review']['note']=='Fictional local QC observation' and stored(page)['review']['status']=='pending')
            page.get_by_role('button',name='Approve practice clean',exact=True).click()
            check(prefix+'local review approval preserves immutable cleaner evidence',stored(page)['review']['status']=='approved' and stored(page)['finished']==finish)
            capture(page,f'qc-{width}.png')
            for path in ['/clean/','/clean/job/summary','/clean/job/inventory','/clean/profile']:
                go(page,path)
                check(prefix+path+' no horizontal overflow',page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
            context.close()
        check('No external application requests',not results['external_requests'])
        check('No browser JavaScript runtime errors',not results['errors'])
finally:
    server.terminate()
    try: server.wait(timeout=5)
    except subprocess.TimeoutExpired:
        server.kill(); server.wait()
    for profile in profiles: shutil.rmtree(profile,ignore_errors=True)
    (ROOT/'qa/full-journey-results.json').write_text(json.dumps(results,indent=2)+'\n')
print(json.dumps({'checks_passed':sum(i['pass'] for i in results['checks']),'screenshots':len(results['screenshots']),'errors':results['errors'],'external_requests':results['external_requests']},indent=2))
