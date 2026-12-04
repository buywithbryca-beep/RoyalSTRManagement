"""Isolated C2 practice clock browser checks. No real location or backend.
Run npm run build, then python3 qa/c2_clock_smoke.py.
Requires optional Python Playwright and Chromium, not application dependencies.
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
BASE = 'http://127.0.0.1:3101'
KEY = 'royalclean.practice.clock.v1'
OUT = ROOT / 'qa' / 'c2-screenshots'
OUT.mkdir(exist_ok=True)
results = {'scope': 'Isolated C2 local practice Clock In only. Mocked geolocation, no real location.', 'checked_at': datetime.now(timezone.utc).isoformat(), 'checks': [], 'errors': [], 'external_requests': [], 'screenshots': []}

def check(name, condition):
    results['checks'].append({'name': name, 'pass': bool(condition)})
    if not condition:
        raise AssertionError(name)

def capture(page, name):
    page.screenshot(path=str(OUT / name), full_page=True, animations='disabled', style='.workspace { position: relative; } .bottom-nav { position: absolute !important; bottom: 0 !important; }')
    results['screenshots'].append(name)

def stored(page):
    return page.evaluate('(key) => JSON.parse(sessionStorage.getItem(key))', KEY)

def open_clock(page):
    page.goto(BASE + '/clean/', wait_until='networkidle')
    page.get_by_role('button', name='Clock In', exact=True).click()
    page.get_by_role('heading', name='Ready to try Clock In?').wait_for()

MOCK_LOCATION = """
window.__locationCalls = 0;
window.__locationBehavior = 'captured';
Object.defineProperty(navigator, 'geolocation', { configurable: true, value: {
 getCurrentPosition(success, failure) {
   window.__locationCalls++;
   const mode = window.__locationBehavior;
   if (mode === 'pending') return;
   setTimeout(() => mode === 'captured' ? success({coords: {latitude: 51.05, longitude: -114.07, accuracy: 25}}) : failure({code: mode === 'denied' ? 1 : mode === 'timeout' ? 3 : 2}), 0);
 }
}});
"""
server = subprocess.Popen(['node', 'serve.mjs'], cwd=ROOT, env={**os.environ, 'PORT': '3101', 'HOST': '127.0.0.1'}, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
try:
    for _ in range(60):
        try:
            urllib.request.urlopen(BASE + '/clean/', timeout=1)
            break
        except OSError:
            if server.poll() is not None:
                raise RuntimeError(server.stdout.read().decode())
            time.sleep(.2)
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, args=['--no-sandbox'])
        context = browser.new_context(viewport={'width':390,'height':844}, locale='en-CA')
        context.add_init_script(MOCK_LOCATION)
        page = context.new_page()
        page.on('pageerror', lambda e: results['errors'].append(str(e)))
        page.on('request', lambda r: results['external_requests'].append(r.url) if not r.url.startswith(BASE) else None)
        for width in [375,390,430]:
            page.set_viewport_size({'width':width,'height':844})
            open_clock(page)
            check(f'{width}px dialog has no horizontal overflow', page.evaluate('document.documentElement.scrollWidth <= innerWidth && document.querySelector("dialog").scrollWidth <= document.querySelector("dialog").clientWidth'))
            check(f'{width}px no location without explicit action', page.evaluate('window.__locationCalls === 0'))
            check(f'{width}px says local practice only', page.get_by_text('LOCAL PRACTICE ONLY', exact=True).is_visible())
            check(f'{width}px visible copy has no hyphens', page.locator('body').inner_text().find('-') == -1)
            capture(page, f'clock-dialog-{width}.png')
            page.keyboard.press('Escape')
            check(f'{width}px cancel creates no clock', stored(page) is None)
        page.set_viewport_size({'width':390,'height':844})
        page.get_by_role('button', name='Explore the job design').click()
        check('Exploring layout does not create clock', stored(page) is None and page.get_by_test_id('job-elapsed').inner_text() == '00:00:00')
        open_clock(page)
        page.get_by_role('button', name='Start practice clock', exact=True).evaluate('(button) => {button.click(); button.click();}')
        page.get_by_text('Practice clock running.', exact=True).wait_for()
        original = stored(page)
        check('Actual local clock saved once', original['mode'] == 'practice' and original['jobId'] == 'practice-willow' and original['location']['status'] == 'skipped')
        check('Timestamp is current device time', abs(page.evaluate('Date.now()') - datetime.fromisoformat(original['startedAt'].replace('Z','+00:00')).timestamp()*1000) < 10000)
        check('No notification success invented', page.get_by_text('Start saved in this tab. No notification was sent.', exact=False).is_visible())
        check('Running clock visible date and copy have no hyphens', '-' not in page.locator('body').inner_text())
        check('Clock In does not complete rooms', page.get_by_text('0 of 8', exact=True).is_visible() and page.get_by_role('img',name='0 of 8 practice rooms marked Done').is_visible())
        page.wait_for_function('document.querySelector(\'[data-testid="job-elapsed"]\').textContent >= "00:00:02"', timeout=6000)
        check('Elapsed display ticks', page.get_by_test_id('job-elapsed').inner_text() >= '00:00:02')
        capture(page,'active-clock-390.png')
        nav = page.get_by_role('navigation',name='Mobile primary navigation')
        nav.get_by_role('link',name='Jobs',exact=True).click()
        nav.get_by_role('link',name='Today',exact=True).click()
        check('Navigation keeps start and Continue Cleaning', stored(page)['startedAt'] == original['startedAt'] and page.get_by_role('button',name='Continue Cleaning',exact=True).is_visible())
        page.reload(wait_until='networkidle')
        check('Refresh resumes same clock', stored(page)['startedAt'] == original['startedAt'] and page.get_by_test_id('today-elapsed').inner_text() >= '00:00:02')
        capture(page,'today-running-390.png')
        page.get_by_role('button',name='Continue Cleaning',exact=True).click()
        page.get_by_role('button',name='Reset practice clock',exact=True).click()
        page.get_by_role('button',name='Keep my practice clock').click()
        check('Cancelling reset preserves session', stored(page) == original)
        page.get_by_role('button',name='Reset practice clock',exact=True).click()
        check('Reset is not Clock Out or submission', page.get_by_text('It is not Clock Out',exact=False).is_visible())
        page.get_by_role('button',name='Clear this practice clock').click()
        check('Confirmed reset removes only clock', stored(page) is None)
        open_clock(page)
        for behavior, message in [('denied','Location permission was denied.'),('timeout','Location timed out.'),('unavailable','Location is unavailable.')]:
            page.evaluate('(value) => window.__locationBehavior = value', behavior)
            page.get_by_role('button',name='Use device location',exact=True).click()
            page.get_by_text(message,exact=False).wait_for()
            check(f'{behavior} location is honest and does not create clock', stored(page) is None)
        page.evaluate('window.__locationBehavior = "pending"')
        page.get_by_role('button',name='Use device location',exact=True).click()
        check('Location request blocks start until resolved or skipped', page.get_by_role('button',name='Start practice clock').is_disabled())
        page.get_by_role('button',name='Continue without location').click()
        check('Pending location can be skipped', page.get_by_role('button',name='Start practice clock').is_enabled())
        page.evaluate('window.__locationBehavior = "captured"')
        page.get_by_role('button',name='Use device location',exact=True).click()
        page.get_by_text('Location captured once.',exact=False).wait_for()
        page.get_by_role('button',name='Start practice clock').click()
        page.get_by_text('Practice clock running.',exact=True).wait_for()
        check('Only explicitly requested mocked location saved', stored(page)['location'] == {'status':'captured','latitude':51.05,'longitude':-114.07,'accuracy':25})
        page.reload(wait_until='networkidle')
        check('Resuming clock never requests location again', page.evaluate('window.__locationCalls === 0'))
        page.get_by_role('navigation',name='Mobile primary navigation').get_by_role('link',name='Profile',exact=True).click()
        check('Profile privacy wording is accurate', page.get_by_text('Optional practice location stays in this tab only').is_visible())
        context.close()
        failure = browser.new_context(viewport={'width':375,'height':812})
        failure.add_init_script('Storage.prototype.setItem = () => { throw new DOMException("Blocked", "SecurityError"); };')
        error_page = failure.new_page()
        open_clock(error_page)
        error_page.get_by_role('button',name='Start practice clock').click()
        error_page.get_by_role('alert').wait_for()
        check('Write failure shows honest error and stays in dialog', error_page.get_by_role('dialog').is_visible() and error_page.get_by_role('alert').is_visible())
        check('Failed start creates no running session', error_page.get_by_test_id('today-elapsed').count() == 0 and stored(error_page) is None)
        capture(error_page,'storage-failure-375.png')
        failure.close()
        corrupt = browser.new_context()
        corrupt.add_init_script(f'sessionStorage.setItem({json.dumps(KEY)}, "not valid JSON");')
        corrupt_page = corrupt.new_page()
        corrupt_page.goto(BASE + '/clean/',wait_until='networkidle')
        check('Corrupt storage is visible, not silently overwritten', corrupt_page.get_by_role('alert').is_visible())
        corrupt_page.get_by_role('button',name='Reset local practice storage').click()
        corrupt_page.get_by_role('button',name='Clear this practice clock').click()
        check('Confirmed reset recovers corrupt local storage', corrupt_page.get_by_role('alert').count() == 0 and stored(corrupt_page) is None)
        corrupt.close()
        check('No application requests to external services', not results['external_requests'])
        check('No browser JavaScript errors', not results['errors'])
        browser.close()
finally:
    server.terminate()
    try:
        server.wait(timeout=5)
    except subprocess.TimeoutExpired:
        server.kill()
        server.wait()
    (ROOT/'qa'/'c2-clock-results.json').write_text(json.dumps(results,indent=2)+'\n')
print(json.dumps({'checks_passed':sum(c['pass'] for c in results['checks']), 'screenshots':len(results['screenshots']), 'errors':results['errors'], 'external_requests':results['external_requests']},indent=2))
