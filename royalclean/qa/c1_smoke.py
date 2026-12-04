"""C1 design/navigation checks only. Requires Python Playwright + Chromium.
Run after npm run build: python3 qa/c1_smoke.py
Starts a temporary portable production server on 3100 and always stops it.
No production credentials, browser accounts, backend writes or real-phone APIs.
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
OUT = ROOT / 'qa' / 'screenshots'
OUT.mkdir(parents=True, exist_ok=True)
BASE = 'http://127.0.0.1:3100'
results = {'scope': 'C1 design and navigation only', 'checked_at': datetime.now(timezone.utc).isoformat(), 'checks': [], 'screenshots': [], 'errors': [], 'external_requests': []}

def check(name, condition):
    results['checks'].append({'name': name, 'pass': bool(condition)})
    if not condition:
        raise AssertionError(name)

def screenshot(page, name, full_page=True):
    # Capture-only positioning prevents a fixed nav obscuring long screenshots.
    # Viewport captures remain unmodified evidence of actual fixed navigation.
    page.screenshot(path=str(OUT / name), full_page=full_page, animations='disabled', style='.workspace { position: relative; } .bottom-nav { position: absolute !important; bottom: 0 !important; }' if full_page else None)
    results['screenshots'].append(name)

def layout(page, label):
    check(label + ': no horizontal overflow', page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
    check(label + ': all photos loaded', page.locator('img').evaluate_all('(els) => els.every(i => i.complete && i.naturalWidth > 0)'))

server = subprocess.Popen(['node', 'serve.mjs'], cwd=ROOT, env={**os.environ, 'PORT': '3100', 'HOST': '127.0.0.1'}, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
try:
    for attempt in range(60):
        try:
            urllib.request.urlopen(BASE + '/clean/', timeout=1)
            break
        except OSError:
            if server.poll() is not None:
                raise RuntimeError(server.stdout.read().decode())
            time.sleep(.2)
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, args=['--no-sandbox'])
        context = browser.new_context(viewport={'width':390, 'height':844}, device_scale_factor=1, locale='en-CA')
        page = context.new_page()
        page.on('pageerror', lambda error: results['errors'].append(str(error)))
        page.on('request', lambda request: results['external_requests'].append(request.url) if not request.url.startswith(BASE) else None)
        for width, height in [(375,812),(390,844),(430,932)]:
            page.set_viewport_size({'width':width,'height':height})
            page.goto(BASE + '/clean/', wait_until='networkidle')
            page.evaluate('document.fonts.ready')
            page.wait_for_timeout(300)
            layout(page, f'Today {width}px')
            check(f'Today {width}px: Practice Mode visible', page.get_by_role('button', name='Practice Mode').is_visible())
            check(f'Today {width}px: Clock In present', page.get_by_role('button', name='Clock In', exact=True).is_visible())
            check(f'Today {width}px: bottom navigation available', page.get_by_role('navigation', name='Mobile primary navigation').is_visible())
            screenshot(page, f'today-{width}.png')
            screenshot(page, f'today-{width}-viewport.png', False)
        page.set_viewport_size({'width':390,'height':844})
        nav=page.get_by_role('navigation', name='Mobile primary navigation')
        page.get_by_role('button', name='Clock In', exact=True).click()
        check('Clock In opens honest design-only dialog', page.get_by_role('dialog').is_visible() and page.get_by_text('A preview, not a clock-in.').is_visible())
        screenshot(page,'clock-in-preview-390.png',False)
        page.keyboard.press('Escape')
        check('Escape dismisses modal', not page.get_by_role('dialog').is_visible())
        page.get_by_role('button', name='Clock In', exact=True).click()
        page.get_by_role('button', name='View active-job design').click()
        check('Active-job design route', page.url.endswith('/clean/job'))
        layout(page, 'Active job 390px')
        screenshot(page,'active-job-390.png')
        for title, slug in [('Rooms','rooms'),('Inventory','inventory'),('Report Issue','issues'),('Purchases','purchases'),('Before You Leave','before-you-leave')]:
            page.get_by_role('button', name=title, exact=False).click()
            check(title + ': navigates to its section', page.url.endswith('/clean/job/' + slug))
            layout(page, title + ' 390px')
            if slug == 'rooms':
                screenshot(page,'rooms-390.png')
            check(title + ': has no input form', page.locator('input,textarea,select').count() == 0)
            page.get_by_role('button', name='Back to your clean', exact=True).click()
        page.get_by_role('button', name='View Continue Cleaning on Today').click()
        check('Continue Cleaning is sample navigation', page.get_by_role('button', name='Continue Cleaning', exact=True).is_visible() and page.get_by_text('Active-job design only · no clock-in recorded').is_visible())
        nav.get_by_role('link', name='Jobs', exact=True).click()
        check('Jobs nav selected', nav.get_by_role('link',name='Jobs',exact=True).get_attribute('aria-current') == 'page')
        check('Jobs shows three fictional assignments', page.locator('.job-list-card').count() == 3)
        layout(page,'Jobs 390px')
        screenshot(page,'jobs-390.png')
        page.get_by_role('button', name='Completed',exact=True).click()
        check('Completed shows honest empty state', page.get_by_text('A clean slate.').is_visible())
        nav.get_by_role('link',name='Earnings',exact=True).click()
        check('Estimated is not approved or paid', page.get_by_text('Illustrative estimate · not approved or paid').is_visible())
        layout(page,'Earnings 390px')
        screenshot(page,'earnings-390.png')
        nav.get_by_role('link',name='Profile',exact=True).click()
        check('Profile identity is fictional', page.get_by_text('Fictional practice cleaner',exact=True).is_visible())
        layout(page,'Profile 390px')
        screenshot(page,'profile-390.png')
        page.reload(wait_until='networkidle')
        check('Profile deep-link refresh', page.get_by_role('heading',name='Your profile').is_visible())
        page.goto(BASE + '/clean/job/rooms',wait_until='networkidle')
        check('Rooms deep-link refresh', page.locator('.room-tile').count() == 8)
        page.goto(BASE + '/clean/',wait_until='networkidle')
        check('Sample session resets on reload', page.get_by_role('button',name='Clock In',exact=True).is_visible())
        check('No storage persistence introduced', page.evaluate('localStorage.length === 0 && sessionStorage.length === 0'))
        check('No service worker registered', page.evaluate('navigator.serviceWorker.getRegistrations().then(r => r.length === 0)'))
        page.set_viewport_size({'width':1440,'height':1000})
        page.wait_for_timeout(200)
        layout(page,'Desktop 1440px')
        screenshot(page,'today-desktop-1440.png')
        check('Route manifest is JSON', json.loads(urllib.request.urlopen(BASE + '/manus-routes.json').read())['routes'][0]['path'] == '/')
        check('No external runtime requests', not results['external_requests'])
        check('No browser JavaScript errors', not results['errors'])
        browser.close()
finally:
    server.terminate()
    try:
        server.wait(timeout=5)
    except subprocess.TimeoutExpired:
        server.kill()
        server.wait()
    (ROOT / 'qa' / 'c1-results.json').write_text(json.dumps(results,indent=2) + '\n')

print(json.dumps({'checks_passed':sum(x['pass'] for x in results['checks']), 'screenshots':len(results['screenshots']), 'errors':results['errors'], 'external_requests':results['external_requests']},indent=2))
