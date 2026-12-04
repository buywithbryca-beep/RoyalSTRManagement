"""Focused LOCAL C2 rooms checks. No real backend, location or evidence.
Run npm run build, then python3 qa/c2_rooms_smoke.py.
Requires optional Playwright + Chromium. Temporary static server always stops.
"""
from pathlib import Path
from datetime import datetime, timezone
import json
import os
import subprocess
import time
import urllib.request
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = 'http://127.0.0.1:3102'
ROOM_KEY = 'royalclean.practice.rooms.v1.practice-willow'
CLOCK_KEY = 'royalclean.practice.clock.v1'
OUT = ROOT / 'qa' / 'room-screenshots'
OUT.mkdir(exist_ok=True)
results = {'scope':'C2 local practice rooms only, no backend or real phone/media', 'checked_at':datetime.now(timezone.utc).isoformat(), 'checks':[], 'screenshots':[], 'errors':[], 'external_requests':[]}

def check(name, value):
    results['checks'].append({'name':name,'pass':bool(value)})
    if not value:
        raise AssertionError(name)

def capture(page, name):
    page.screenshot(path=str(OUT/name), full_page=True, animations='disabled', style='.workspace {position:relative;} .bottom-nav {position:absolute !important;bottom:0 !important;}')
    results['screenshots'].append(name)

def record(page):
    page.on('pageerror',lambda e:results['errors'].append(str(e)))
    page.on('request',lambda r:results['external_requests'].append(r.url) if not r.url.startswith(BASE) else None)

def stored(page, key=ROOM_KEY):
    return page.evaluate('(key)=>JSON.parse(sessionStorage.getItem(key))',key)

def start_clock(page):
    page.goto(BASE+'/clean/',wait_until='networkidle')
    page.get_by_role('button',name='Clock In',exact=True).click()
    page.get_by_role('button',name='Start practice clock',exact=True).click()
    page.get_by_text('Practice clock running.',exact=True).wait_for()

def rooms(page):
    page.goto(BASE+'/clean/job/rooms',wait_until='networkidle')
    page.get_by_role('heading',name='Your rooms',exact=True).wait_for()

def open_room(page, name, status):
    page.get_by_role('button',name=f'{name}, {status}',exact=True).click()
    page.get_by_role('heading',name=name,exact=True).wait_for()

def complete_checks(page):
    for box in page.get_by_role('checkbox').all():
        box.check()

BLOCK_WRITES = """() => { window.__setItem = Storage.prototype.setItem;
Storage.prototype.setItem = function(key,value) { if(key.startsWith('royalclean.practice.rooms.')) throw new DOMException('Blocked','SecurityError'); return window.__setItem.call(this,key,value); }; }"""
FAIL_VERIFICATION = """() => {
 window.__roomSet = Storage.prototype.setItem; window.__roomGet = Storage.prototype.getItem; window.__failRoomRead = false;
 Storage.prototype.setItem = function(key,value) { window.__roomSet.call(this,key,value); if(key.startsWith('royalclean.practice.rooms.')) window.__failRoomRead = true; };
 Storage.prototype.getItem = function(key) { if(key.startsWith('royalclean.practice.rooms.') && window.__failRoomRead) { window.__failRoomRead = false; throw new Error('Verification unavailable'); } return window.__roomGet.call(this,key); };
}"""
RESTORE_READBACK = '() => { Storage.prototype.setItem=window.__roomSet; Storage.prototype.getItem=window.__roomGet; }'
server = subprocess.Popen(['node','serve.mjs'],cwd=ROOT,env={**os.environ,'PORT':'3102','HOST':'127.0.0.1'},stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
try:
    for _ in range(60):
        try:
            urllib.request.urlopen(BASE+'/clean/',timeout=1)
            break
        except OSError:
            if server.poll() is not None:
                raise RuntimeError(server.stdout.read().decode())
            time.sleep(.2)
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True,args=['--no-sandbox'])
        context = browser.new_context(viewport={'width':390,'height':844},locale='en-CA')
        page = context.new_page()
        record(page)
        for width in [375,390,430]:
            page.set_viewport_size({'width':width,'height':844})
            rooms(page)
            check(f'{width}px eight clickable room squares',page.locator('button.practice-room-tile').count()==8)
            check(f'{width}px all rooms initially Not Started',page.get_by_role('button',name='Not Started',exact=False).count()==8)
            check(f'{width}px no horizontal overflow',page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
            check(f'{width}px room controls have large touch targets',page.locator('.practice-room-tile').evaluate_all('(elements)=>elements.every(e=>e.getBoundingClientRect().width>=44 && e.getBoundingClientRect().height>=44)'))
            capture(page,f'rooms-{width}.png')
            open_room(page,'Entry','Not Started')
            check(f'{width}px exploration disables editing without clock',page.get_by_role('checkbox').first.is_disabled() and page.get_by_role('textbox',name='Notes',exact=False).is_disabled() and page.get_by_role('button',name='Done',exact=True).is_disabled())
            check(f'{width}px no fabricated reference',page.get_by_text('No reference photo is configured',exact=False).is_visible())
            check(f'{width}px browsing creates no room save',stored(page) is None)
        page.set_viewport_size({'width':390,'height':844})
        start_clock(page)
        clock = stored(page,CLOCK_KEY)
        rooms(page)
        open_room(page,'Entry','Not Started')
        page.get_by_role('button',name='Done',exact=True).click()
        check('Incomplete Done shows validation and stays in room',page.url.endswith('/entry') and page.get_by_role('alert').is_visible())
        check('Incomplete Done creates no saved completion',stored(page) is None)
        note = page.get_by_role('textbox',name='Notes',exact=False)
        note.fill('Practice entry note')
        check('Typed note is verified locally',stored(page)['rooms']['entry']['notes']=='Practice entry note' and page.get_by_text('Checklist and notes saved in this tab only.',exact=True).is_visible())
        check('First edit moves room to In Progress',stored(page)['rooms']['entry']['status']=='in_progress')
        complete_checks(page)
        check('All checked is not automatically Done',stored(page)['rooms']['entry']['status']=='in_progress')
        capture(page,'entry-checklist-390.png')
        page.get_by_role('button',name='Done',exact=True).click()
        check('Done saves and returns to squares',page.url.endswith('/rooms') and page.get_by_role('button',name='Entry, Done',exact=True).is_visible())
        page.get_by_role('button',name='Back to your clean',exact=True).click()
        check('Job progress derives from saved room data',page.get_by_text('1 of 8',exact=True).is_visible() and page.get_by_role('img',name='1 of 8 practice rooms marked Done',exact=True).is_visible())
        capture(page,'job-room-progress-390.png')
        rooms(page)
        open_room(page,'Entry','Done')
        note = page.get_by_role('textbox',name='Notes',exact=False)
        note.fill('Corrected practice entry note')
        check('Completed room note can be corrected while keeping Done',stored(page)['rooms']['entry']['status']=='done' and stored(page)['rooms']['entry']['notes']=='Corrected practice entry note')
        page.get_by_role('checkbox').first.uncheck()
        check('Unchecking a completed requirement reopens room',stored(page)['rooms']['entry']['status']=='in_progress')
        page.reload(wait_until='networkidle')
        check('Room deep link refresh restores note and checklist',page.get_by_role('textbox',name='Notes',exact=False).input_value()=='Corrected practice entry note' and not page.get_by_role('checkbox').first.is_checked())
        nav = page.get_by_role('navigation',name='Mobile primary navigation')
        nav.get_by_role('link',name='Jobs',exact=True).click()
        nav.get_by_role('link',name='Today',exact=True).click()
        page.get_by_role('button',name='Continue Cleaning',exact=True).click()
        page.get_by_role('button',name='Rooms',exact=False).click()
        open_room(page,'Entry','In Progress')
        check('Navigation retains practice edits without changing clock',page.get_by_role('textbox',name='Notes',exact=False).input_value()=='Corrected practice entry note' and stored(page,CLOCK_KEY)['startedAt']==clock['startedAt'])
        page.get_by_role('button',name='Back to rooms',exact=True).click()
        open_room(page,'Living Room','Not Started')
        check('Only relevant existing reference loads',page.locator('.room-reference img').evaluate('(img)=>img.complete && img.naturalWidth>0') and page.get_by_text('Reference only, not cleaner evidence.',exact=False).is_visible())
        capture(page,'living-room-reference-390.png')
        page.get_by_role('button',name='View Living Room reference photograph',exact=True).click()
        check('Reference opens a read only viewer',page.get_by_role('dialog',name='Reference photo preview').is_visible() and page.locator('input[type=file]').count()==0)
        page.keyboard.press('Escape')
        check('Reference viewer dismisses without changing room',not page.get_by_role('dialog',name='Reference photo preview').is_visible() and stored(page)['rooms']['living-room']['status']=='not_started')
        check('Camera media dictation limits are disclosed',page.get_by_text('Photo capture, library upload and optional video come in C3.',exact=False).is_visible() and page.get_by_text('Dictation is not enabled.',exact=False).is_visible())
        page.get_by_role('button',name='Back to rooms',exact=True).click()
        open_room(page,'Entry','In Progress')
        confirmed = stored(page)
        page.evaluate(BLOCK_WRITES)
        page.get_by_role('textbox',name='Notes',exact=False).fill('Unsaved fictional correction')
        check('Blocked save keeps unsaved edit visible',page.get_by_role('alert').is_visible() and page.get_by_role('textbox',name='Notes',exact=False).input_value()=='Unsaved fictional correction' and stored(page)==confirmed)
        capture(page,'room-save-failure-390.png')
        prompts=[]
        def decline(dialog):
            prompts.append(dialog.message)
            dialog.dismiss()
        page.on('dialog',decline)
        page.get_by_role('navigation',name='Mobile primary navigation').get_by_role('link',name='Jobs',exact=True).click()
        check('Declining leave prevents silent navigation loss',page.url.endswith('/entry') and len(prompts)==1 and page.get_by_role('textbox',name='Notes',exact=False).input_value()=='Unsaved fictional correction')
        page.evaluate('history.back()')
        page.wait_for_timeout(200)
        check('Declining browser Back keeps room and edits',page.url.endswith('/entry') and len(prompts)==2 and page.get_by_role('textbox',name='Notes',exact=False).input_value()=='Unsaved fictional correction')
        page.get_by_role('button',name='Discard unsaved edits',exact=True).click()
        check('Cancelling explicit discard retains visible edit',page.get_by_role('textbox',name='Notes',exact=False).input_value()=='Unsaved fictional correction')
        page.remove_listener('dialog',decline)
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Discard unsaved edits',exact=True).click()
        check('Confirmed discard restores last confirmed room only',page.get_by_role('textbox',name='Notes',exact=False).input_value()=='Corrected practice entry note' and stored(page)==confirmed)
        page.get_by_role('textbox',name='Notes',exact=False).fill('Retried practice correction')
        page.evaluate('() => { Storage.prototype.setItem = window.__setItem; }')
        page.get_by_role('button',name='Retry room save',exact=True).click()
        check('Retry verifies latest edit and clears error',page.get_by_role('alert').count()==0 and stored(page)['rooms']['entry']['notes']=='Retried practice correction')
        page.evaluate(BLOCK_WRITES)
        complete_checks(page)
        page.evaluate('() => { Storage.prototype.setItem = window.__setItem; }')
        page.get_by_role('button',name='Done',exact=True).click()
        check('Done retries latest complete draft and returns without stale leave prompt',page.url.endswith('/rooms') and page.get_by_role('button',name='Entry, Done',exact=True).is_visible())
        open_room(page,'Entry','Done')
        last_confirmed=stored(page)
        page.evaluate(FAIL_VERIFICATION)
        page.get_by_role('textbox',name='Notes',exact=False).fill('Persisted but unverified practice note')
        check('Readback failure is honest even when write reached storage',page.get_by_role('alert').is_visible() and stored(page)['rooms']['entry']['notes']=='Persisted but unverified practice note')
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('navigation',name='Mobile primary navigation').get_by_role('link',name='Jobs',exact=True).click()
        check('Failed verified restoration blocks confirmed navigation and retains edit',page.url.endswith('/entry') and page.get_by_text('Discard could not be confirmed.',exact=False).is_visible() and page.get_by_role('textbox',name='Notes',exact=False).input_value()=='Persisted but unverified practice note')
        page.evaluate(RESTORE_READBACK)
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Discard unsaved edits',exact=True).click()
        check('Explicit discard restores storage not just React state',stored(page)==last_confirmed and page.get_by_role('alert').count()==0)
        page.reload(wait_until='networkidle')
        check('Discarded unverified edit cannot resurrect after refresh',page.get_by_role('textbox',name='Notes',exact=False).input_value()==last_confirmed['rooms']['entry']['notes'] and stored(page)==last_confirmed)
        page.evaluate(FAIL_VERIFICATION)
        page.get_by_role('textbox',name='Notes',exact=False).fill('Unverified note discarded by navigation')
        page.evaluate(RESTORE_READBACK)
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('navigation',name='Mobile primary navigation').get_by_role('link',name='Jobs',exact=True).click()
        check('Confirmed navigation uses same verified restoration',page.url.endswith('/jobs') and stored(page)==last_confirmed)
        rooms(page)
        saved_rooms=stored(page)
        page.get_by_role('button',name='Back to your clean',exact=True).click()
        page.get_by_role('button',name='Reset practice clock',exact=True).click()
        page.get_by_role('button',name='Clear this practice clock',exact=True).click()
        check('Clock reset preserves room drafts',stored(page)==saved_rooms and stored(page,CLOCK_KEY) is None)
        start_clock(page)
        new_clock=stored(page,CLOCK_KEY)
        rooms(page)
        page.once('dialog',lambda dialog:dialog.dismiss())
        page.get_by_role('button',name='Reset practice rooms',exact=True).click()
        check('Cancelled room reset keeps room and clock',stored(page)==saved_rooms and stored(page,CLOCK_KEY)==new_clock)
        page.evaluate('() => { window.__removeItem=Storage.prototype.removeItem;Storage.prototype.removeItem=function(key){if(key.startsWith("royalclean.practice.rooms."))throw new Error("Blocked"); return window.__removeItem.call(this,key)}; }')
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Reset practice rooms',exact=True).click()
        check('Failed room reset is honest and retains data',page.get_by_role('alert').is_visible() and stored(page)==saved_rooms)
        page.evaluate('() => { Storage.prototype.removeItem=window.__removeItem; }')
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Reset practice rooms',exact=True).click()
        check('Confirmed room reset removes only room data',stored(page) is None and stored(page,CLOCK_KEY)==new_clock and page.get_by_role('button',name='Not Started',exact=False).count()==8)
        page.goto(BASE+'/clean/job/rooms/not-a-room',wait_until='networkidle')
        check('Unknown room cannot create editable form',page.get_by_text('That practice room is not configured.',exact=True).is_visible() and page.get_by_role('textbox').count()==0)
        context.close()
        corrupt=browser.new_context(viewport={'width':375,'height':812})
        corrupt.add_init_script(f'sessionStorage.setItem({json.dumps(ROOM_KEY)},"not valid JSON")')
        error_page=corrupt.new_page()
        record(error_page)
        error_page.goto(BASE+'/clean/job/rooms',wait_until='networkidle')
        check('Corrupt room store is visible not auto cleared',error_page.get_by_role('alert').is_visible() and error_page.evaluate('(key)=>sessionStorage.getItem(key)',ROOM_KEY)=='not valid JSON')
        error_page.once('dialog',lambda dialog:dialog.accept())
        error_page.get_by_role('button',name='Reset practice rooms',exact=True).click()
        check('Explicit reset recovers corrupt practice rooms',error_page.get_by_role('heading',name='Your rooms',exact=True).is_visible() and stored(error_page) is None)
        manifest=json.loads(urllib.request.urlopen(BASE+'/manus-routes.json').read())
        check('Route manifest includes room detail pattern',any(route['path']=='/clean/job/rooms/:roomId' for route in manifest['routes']))
        check('No external application requests',not results['external_requests'])
        check('No browser JavaScript errors',not results['errors'])
        corrupt.close()
        browser.close()
finally:
    server.terminate()
    try:
        server.wait(timeout=5)
    except subprocess.TimeoutExpired:
        server.kill()
        server.wait()
    (ROOT/'qa'/'c2-rooms-results.json').write_text(json.dumps(results,indent=2)+'\n')
print(json.dumps({'checks_passed':sum(item['pass'] for item in results['checks']),'screenshots':len(results['screenshots']),'errors':results['errors'],'external_requests':results['external_requests']},indent=2))
