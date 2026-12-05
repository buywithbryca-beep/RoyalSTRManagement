"""Requested integrated LOCAL workflow demonstration. No real OPS, auth or phones.
Build first, then python3 qa/manager_journey.py. Fresh browser/storage, local server.
Actual selected valid PNG files are icon fixtures, not real cleaning photographs.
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
BASE = 'http://127.0.0.1:3109'
FLOW = 'royalclean.practice.turnover.v1.practice-willow'
SCHEDULE = 'royalclean.practice.manager.schedule.v1'
FIXTURE = ROOT / 'public/clean/assets/icons/icon-192.png'
OUT = ROOT / 'qa/manager-screenshots'
OUT.mkdir(exist_ok=True)
results = {'checked_at': datetime.now(timezone.utc).isoformat(), 'scope': 'Fictional same-origin device practice only. No Hospitable import, production permissions, notification delivery, cross-device OPS history or physical phone validation.', 'checks': [], 'screenshots': [], 'errors': [], 'console_errors': [], 'external_requests': []}


def check(name, value):
    results['checks'].append({'name': name, 'pass': bool(value)})
    print(('PASS ' if value else 'FAIL ') + name, flush=True)
    if not value:
        raise AssertionError(name)


def stored(page, key=FLOW):
    return page.evaluate('(key)=>JSON.parse(localStorage.getItem(key))', key)


def capture(page, name):
    page.screenshot(path=str(OUT / name), full_page=True, animations='disabled')
    results['screenshots'].append(name)


def record(page):
    page.on('pageerror', lambda error: results['errors'].append(str(error)))
    page.on('console', lambda message: results['console_errors'].append(message.text) if message.type == 'error' else None)


def go(page, path, manager=False):
    page.goto(BASE + path, wait_until='networkidle')
    page.wait_for_selector('#manager-main' if manager else '#main-content')
    if manager:
        page.wait_for_selector('.manager-freshness')
        page.get_by_text('Practice records on this device · RoyalSTR OPS not connected', exact=True).wait_for()
        page.wait_for_function('!document.querySelector(".manager-load-state")')


def upload(page, name, panel=None):
    panel = panel if panel is not None else page.locator('.practice-photos').filter(has=page.locator('input[aria-label="Choose practice photos from library"]')).first
    before = panel.locator('.media-card').count()
    panel.locator('input[aria-label="Choose practice photos from library"]').set_input_files({'name': name, 'mimeType': 'image/png', 'buffer': FIXTURE.read_bytes()})
    page.wait_for_function('!document.querySelector(".media-drafts")', timeout=15000)
    panel.locator('.media-card').nth(before).wait_for()


def manager_nav(page, label):
    navigation = page.locator('.manager-sidebar nav') if page.viewport_size['width'] > 900 else page.locator('.manager-mobile-nav')
    navigation.get_by_role('link', name=label, exact=True).click()


def route_checks(page, width):
    page.set_viewport_size({'width': width, 'height': 900 if width > 900 else 844})
    for route, title in [('','The day, at a glance'),('/calendar','Cleaning calendar'),('/cleaners','The cleaning team'),('/homes','The homes'),('/quality','Quality control'),('/reports','Cleaning reports')]:
        go(page, '/clean/manager' + route, True)
        check(f'{width}px {route or "/home"} manager section loads', page.get_by_role('heading', name=title, exact=True).is_visible())
        check(f'{width}px {route or "/home"} no horizontal page overflow', page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
    check(f'{width}px six manager navigation entries', (page.locator('.manager-sidebar nav') if width > 900 else page.locator('.manager-mobile-nav')).get_by_role('link').count() == 6)


server = subprocess.Popen(['node', 'serve.mjs'], cwd=ROOT, env={**os.environ, 'PORT': '3109', 'HOST': '127.0.0.1'}, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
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
        context = browser.new_context(viewport={'width': 390, 'height': 844}, locale='en-CA', timezone_id='America/Edmonton', accept_downloads=True)
        def guard(route):
            if route.request.url.startswith(BASE) or route.request.url.startswith(('blob:', 'data:')):
                route.continue_()
            else:
                results['external_requests'].append(route.request.url)
                route.abort()
        context.route('**/*', guard)
        manager = context.new_page(); cleaner = context.new_page()
        record(manager); record(cleaner)
        go(cleaner, '/clean/profile')
        cleaner.get_by_role('button', name='Open manager dashboard', exact=True).click()
        cleaner.get_by_role('heading', name='The day, at a glance', exact=True).wait_for()
        check('New manager entry keeps existing practice photo controls', cleaner.locator('.manager-shell').count() == 1)
        go(manager, '/clean/manager', True)
        check('No synthetic completed reports before cleaner work', 'No saved attendance or completion events' in manager.locator('#manager-main').inner_text())
        capture(manager, 'home-empty-390.png')
        go(manager, '/clean/manager/calendar', True)
        manager.get_by_role('button', name='Manual practice clean', exact=True).click()
        form = manager.locator('.manager-manual-form')
        form.locator('select').nth(0).select_option('practice-cedar')
        form.locator('select').nth(1).select_option('practice-alex')
        form.locator('input[type="datetime-local"]').nth(0).fill('2026-12-05T13:30')
        form.get_by_label('Practice assignment note', exact=True).fill('QA manual appointment. Local schedule only.')
        form.get_by_role('button', name='Create practice clean', exact=True).click()
        form.get_by_text('Manual practice clean durably saved on this device.', exact=False).wait_for()
        schedule = stored(manager, SCHEDULE)
        check('Manual appointment is durably saved, not a production job', len(schedule['jobs']) == 4 and schedule['mode'] == 'practice')
        manager.get_by_role('button', name='Close form', exact=True).click()
        manager.get_by_role('button', name='Assign or edit practice schedule', exact=True).last.click()
        editor = manager.locator('.manager-schedule-editor')
        editor.get_by_label('Assigned cleaner', exact=False).select_option('practice-maya')
        editor.get_by_role('button', name='Save practice assignment', exact=True).click()
        editor.get_by_text('Practice assignment saved on this device.', exact=True).wait_for()
        check('Reassignment persists without inventing cleaner evidence', stored(manager, SCHEDULE)['jobs'][-1]['cleanerId'] == 'practice-maya' and not (stored(manager) or {}).get('finished'))
        editor.locator('input[type="datetime-local"]').fill('2026-12-05T13:45')
        editor.get_by_role('button', name='Save practice start time', exact=True).click()
        editor.get_by_text('Practice start time saved on this device.', exact=True).wait_for()
        check('Reschedule saves a new revision', stored(manager, SCHEDULE)['jobs'][-1]['revision'] == 3)
        manager.once('dialog', lambda dialog: dialog.accept())
        editor.get_by_role('button', name='Cancel this practice clean', exact=True).click()
        manager.wait_for_function('(key)=>JSON.parse(localStorage.getItem(key)).jobs.at(-1).cancelled', arg=SCHEDULE)
        check('Cancellation preserves appointment identity and history', len(stored(manager, SCHEDULE)['jobs']) == 4 and stored(manager, SCHEDULE)['jobs'][-1]['cancelled'])
        manager.reload(wait_until='networkidle')
        check('Calendar schedule survives refresh', stored(manager, SCHEDULE)['jobs'][-1]['cancelled'])
        capture(manager, 'calendar-390.png')

        go(cleaner, '/clean/')
        cleaner.get_by_role('button', name='Clock In', exact=True).click()
        cleaner.get_by_role('button', name='Start practice clock', exact=True).click()
        cleaner.get_by_text('Practice clock running.', exact=True).wait_for()
        go(manager, '/clean/manager', True)
        manager.get_by_text('Locally observed device clock start; no notification was sent.', exact=True).wait_for(timeout=10000)
        check('Same-origin manager observes actual saved cleaner clock', manager.locator('.manager-timer').count() > 0)
        first_timer = manager.locator('.manager-timer').first.inner_text()
        manager.wait_for_timeout(1200)
        check('Manager active timer advances without new clock records', manager.locator('.manager-timer').first.inner_text() != first_timer)
        check('Attendance remains explicitly unverified and no notification claimed', 'unverified' in manager.locator('#manager-main').inner_text())
        actual_clock = stored(cleaner, 'royalclean.practice.clock.v1')
        manager.evaluate('value=>{const old={...value};const d=new Date(old.startedAt);d.setUTCDate(d.getUTCDate()-1);old.startedAt=d.toISOString();localStorage.setItem("royalclean.practice.clock.v1",JSON.stringify(old));}', actual_clock)
        go(manager, '/clean/manager', True)
        arrived = manager.locator('.manager-metric').filter(has=manager.get_by_text('Arrived today', exact=True))
        check('Arrival today is based on clock-in date, not scheduled date', arrived.locator('strong').inner_text() == '0')
        manager.evaluate('value=>localStorage.setItem("royalclean.practice.clock.v1",JSON.stringify(value))', actual_clock)
        for room_id, room_name in [('entry','Entry'),('kitchen','Kitchen'),('living-room','Living Room'),('primary-bedroom','Primary Bedroom'),('bedroom-2','Bedroom 2'),('bathroom','Bathroom'),('laundry','Laundry'),('balcony','Balcony')]:
            go(cleaner, '/clean/job/rooms/' + room_id)
            for box in cleaner.get_by_role('checkbox').all(): box.check()
            cleaner.get_by_role('textbox', name='Notes', exact=False).fill('Manager QA icon fixture evidence for ' + room_name)
            upload(cleaner, room_id + '.png')
            cleaner.get_by_role('button', name='Done', exact=True).click()
            cleaner.get_by_role('heading', name='Your rooms', exact=True).wait_for()
        go(manager, '/clean/manager', True)
        check('Manager progress reflects actual saved eight rooms', '8 of 8 rooms done' in manager.locator('#manager-main').inner_text())
        go(cleaner, '/clean/job/inventory')
        for name, count in [('Coffee pods','24'),('Toilet paper','7'),('Paper towels','2'),('Dishwasher tablets','12'),('Laundry detergent','1'),('Toiletries','4'),('Garbage bags','10')]:
            cleaner.get_by_role('textbox', name='Actual ' + name, exact=True).fill(count)
        cleaner.get_by_role('textbox', name='Note for Toilet paper', exact=True).fill('One roll short. QA observation.')
        go(cleaner, '/clean/job/issues')
        cleaner.get_by_label('Room or location', exact=True).fill('Kitchen')
        cleaner.get_by_label('Issue category', exact=True).select_option('maintenance')
        cleaner.get_by_role('textbox', name='What did you notice?', exact=True).fill('QA routine tap drip; no fault assigned.')
        cleaner.get_by_label('Urgency', exact=True).select_option('routine')
        upload(cleaner, 'maintenance.png')
        cleaner.get_by_role('button', name='Save practice report', exact=True).click()
        cleaner.get_by_role('heading', name='Saved practice reports · 1', exact=True).wait_for()
        go(cleaner, '/clean/job/purchases')
        cleaner.get_by_label('Item purchased', exact=True).select_option('coffee-pods')
        cleaner.get_by_role('textbox', name='Quantity purchased', exact=True).fill('10')
        cleaner.get_by_role('textbox', name='Amount paid CAD', exact=True).fill('19.99')
        cleaner.get_by_role('textbox', name='New actual inventory count', exact=True).fill('34')
        cleaner.get_by_role('textbox', name='Purchase notes', exact=True).fill('QA receipt icon fixture, not a real purchase.')
        upload(cleaner, 'receipt.png')
        cleaner.get_by_role('button', name='Save practice purchase', exact=True).click()
        cleaner.get_by_role('heading', name='Saved practice purchases · 1', exact=True).wait_for()
        go(manager, '/clean/manager', True)
        check('Manager sees genuine saved shortages, maintenance and purchase records', 'Toilet paper' in manager.locator('#manager-main').inner_text() and 'QA routine tap drip' in manager.locator('#manager-main').inner_text() and '19.99' in manager.locator('#manager-main').inner_text())
        go(cleaner, '/clean/job/before-you-leave')
        check('Final checks still gate existing cleaner finish', cleaner.get_by_role('button', name='Clock Out · finish practice', exact=True).is_disabled())
        for box in cleaner.get_by_role('checkbox').all(): box.check()
        cleaner.once('dialog', lambda dialog: dialog.accept())
        cleaner.get_by_role('button', name='Clock Out · finish practice', exact=True).click()
        cleaner.get_by_role('heading', name='Your cleaning summary', exact=True).wait_for()
        original = stored(cleaner)['finished']
        check('Original cleaner evidence frozen with actual selected files', len(original['photos']) == 10 and len(original['purchases']) == 1 and len(original['issues']) == 1)
        go(manager, '/clean/manager/quality', True)
        manager.get_by_role('link', name='Open evidence and review', exact=True).click()
        manager.get_by_role('heading', name='Rooms and photographic evidence', exact=True).wait_for()
        manager.wait_for_function('!document.querySelector(".rc-clean-detail").innerText.includes("Reading saved original photographs")')
        check('Manager detail contains each saved original and room notes', manager.locator('.rc-review-photo').count() == 10 and 'Manager QA icon fixture evidence' in manager.locator('.rc-clean-detail').inner_text())
        manager.locator('.rc-review-photo').first.click()
        manager.get_by_role('dialog', name='Original cleaning photograph', exact=True).wait_for()
        check('Manager opens retained full original image', manager.get_by_role('dialog', name='Original cleaning photograph').locator('img').evaluate('(image)=>image.complete && image.naturalWidth > 0'))
        manager.keyboard.press('Escape')
        manager.get_by_role('button', name='Request corrections locally', exact=True).click()
        check('Correction reason is required', 'Explain what needs correcting' in manager.locator('.rc-clean-detail').inner_text())
        manager.get_by_label('Review note or required correction reason', exact=True).fill('QA reason: check entry presentation. Original must remain preserved.')
        manager.get_by_role('button', name='Request corrections locally', exact=True).click()
        manager.get_by_role('button', name='Confirm local decision', exact=True).click()
        manager.get_by_text('Corrections requested in local practice only.', exact=False).wait_for()
        check('Request changes preserves immutable submitted evidence', stored(manager)['review']['status'] == 'changes_requested' and stored(manager)['finished'] == original)
        go(cleaner, '/clean/jobs')
        cleaner.get_by_role('button', name='Completed', exact=True).click()
        check('Cleaner completed card reports actual local correction request', 'Corrections requested locally' in cleaner.locator('#main-content').inner_text())
        own_note = 'QA local approval demonstration, not a real correction cycle.'
        manager.get_by_label('Review note or required correction reason', exact=True).fill(own_note)
        reviewer = context.new_page(); record(reviewer)
        go(reviewer, manager.url.removeprefix(BASE), True)
        reviewer.get_by_label('Review note or required correction reason', exact=True).fill('Other tab verified local decision. Keep originals.')
        reviewer.get_by_role('button', name='Approve in local practice', exact=True).click()
        reviewer.get_by_role('button', name='Confirm local decision', exact=True).click()
        reviewer.get_by_text('Approved in local practice only.', exact=False).wait_for()
        reconcile = manager.get_by_role('button', name='Use latest record and keep my note', exact=True)
        reconcile.wait_for(timeout=10000)
        history_before = stored(manager)['review']['history']
        manager.get_by_role('button', name='Approve in local practice', exact=True).click()
        check('Refreshed review does not silently adopt a newer revision for stale notes', manager.get_by_label('Review note or required correction reason').input_value() == own_note and stored(manager)['review']['history'] == history_before and manager.get_by_role('dialog', name='Confirm local review decision').count() == 0)
        reconcile.click(); reviewer.close()
        manager.get_by_label('Review note or required correction reason', exact=True).fill('QA local approval demonstration, not a real correction cycle.')
        manager.get_by_role('button', name='Approve in local practice', exact=True).click()
        manager.get_by_role('button', name='Confirm local decision', exact=True).click()
        manager.get_by_text('Approved in local practice only.', exact=False).wait_for()
        check('Manager approval preserves originals and separate unknown readiness', stored(manager)['review']['status'] == 'approved' and stored(manager)['finished'] == original and 'Property readiness: Unknown' in manager.locator('.rc-clean-detail').inner_text())
        check('Prior correction decision remains in review history', any(item['status'] == 'changes_requested' for item in stored(manager)['review']['history']))
        manager.wait_for_function('!Array.from(document.querySelectorAll("button")).find(b=>b.textContent.includes("Print cleaning report"))?.disabled')
        check('Detailed report becomes printable only after retained originals display', manager.get_by_role('button', name='Print cleaning report', exact=True).is_enabled() and manager.locator('.rc-review-photo img').evaluate_all('(images)=>images.every(image=>image.complete && image.naturalWidth>0)'))
        manager.emulate_media(media='print')
        check('Detailed report printing excludes manager chrome and keeps evidence', not manager.locator('.manager-sidebar').is_visible() and not manager.locator('.manager-header').is_visible() and manager.locator('.rc-review-photo').first.is_visible())
        manager.emulate_media(media='screen')
        recovery_note = 'QA exact failed review candidate. Preserve this note and original finish.'
        manager.get_by_label('Review note or required correction reason', exact=True).fill(recovery_note)
        manager.evaluate('key=>{window.__managerSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===key)throw new DOMException("QA full","QuotaExceededError");return window.__managerSet.call(this,k,v);}}', FLOW)
        manager.get_by_role('button', name='Request corrections locally', exact=True).click()
        manager.get_by_role('button', name='Confirm local decision', exact=True).click()
        manager.get_by_role('button', name='Retry unverified review save', exact=True).wait_for()
        check('Unverified review keeps exact note and blocks new decisions', manager.get_by_label('Review note or required correction reason').input_value() == recovery_note and manager.get_by_label('Review note or required correction reason').is_disabled() and manager.get_by_role('button', name='Approve in local practice').is_disabled())
        manager.evaluate('()=>{Storage.prototype.setItem=window.__managerSet;}')
        detail_url = manager.url
        manager.once('dialog', lambda dialog: dialog.accept())
        manager_nav(manager, 'Home')
        manager.get_by_role('heading', name='The day, at a glance', exact=True).wait_for()
        manager_nav(manager, 'Quality')
        manager.get_by_role('button', name='Clear filters', exact=True).click()
        manager.get_by_role('link', name='Open evidence and review', exact=True).click()
        manager.get_by_role('button', name='Retry unverified review save', exact=True).wait_for()
        check('Unverified review recovery remains reachable after detail re-entry', manager.url == detail_url and manager.get_by_role('button', name='Approve in local practice').is_disabled())
        manager.get_by_role('button', name='Retry unverified review save', exact=True).click()
        manager.get_by_text('The exact retained local review save was verified.', exact=False).wait_for()
        check('Explicit review retry saves original candidate once and preserves submitted originals', stored(manager)['review']['note'] == recovery_note and stored(manager)['review']['status'] == 'changes_requested' and stored(manager)['finished'] == original)
        manager.get_by_label('Review note or required correction reason').fill('QA final local approval after explicit storage recovery.')
        manager.get_by_role('button', name='Approve in local practice').click()
        manager.get_by_role('button', name='Confirm local decision').click()
        manager.get_by_text('Approved in local practice only.', exact=False).wait_for()
        capture(manager, 'review-390.png')
        context.set_offline(True)
        manager.wait_for_timeout(200)
        check('Manager QC unavailable offline', manager.get_by_role('button', name='Approve in local practice', exact=True).is_disabled())
        context.set_offline(False)
        manager.wait_for_timeout(200)
        go(manager, '/clean/manager/reports', True)
        manager.get_by_role('button', name='Clear filters', exact=True).click()
        check('Reports include actual saved completed clean and unknown fees', manager.locator('.manager-report-table tbody tr').count() == 1 and 'Unknown' in manager.locator('.manager-report').inner_text())
        with manager.expect_download() as download_info:
            manager.get_by_role('button', name='Export practice CSV', exact=True).click()
        download = download_info.value
        content = Path(download.path()).read_text(encoding='utf-8-sig')
        check('CSV contains actual completion, local QC and no invented fee', 'practice-willow' in content and 'Approved locally' in content and 'Unknown' in content and 'Recorded fee minor' in content)
        check('Google Sheets stays explicitly unconfigured', manager.get_by_role('button', name='Not configured', exact=True).is_disabled())
        manager.emulate_media(media='print')
        check('Print hides manager navigation and exposes report context', not manager.locator('.manager-sidebar').is_visible() and manager.locator('.manager-print-label').is_visible())
        manager.emulate_media(media='screen')
        for width in [375,390,430,1440]:
            route_checks(manager, width)
            if width in [375,1440]:
                go(manager, '/clean/manager', True); capture(manager, f'home-{width}.png')
                go(manager, '/clean/manager/calendar', True); capture(manager, f'calendar-{width}.png')
            if width == 1440:
                go(manager, '/clean/manager/reports', True); capture(manager, 'reports-1440.png')
        go(manager, '/clean/manager/cleaners', True)
        manager.get_by_label('Profile status', exact=False).select_option('inactive')
        check('Inactive cleaner stays reachable without invented history', 'Nora Patel' in manager.locator('#manager-main').inner_text() and manager.locator('.manager-cleaner-card').count() == 1)
        manager.get_by_role('link', name='View profile and history', exact=False).click()
        check('Inactive profile has honest empty history', 'No practice jobs attributed' in manager.locator('#manager-main').inner_text())
        check('No external application request attempts', not results['external_requests'])
        check('No browser runtime errors', not results['errors'])
        check('No browser console errors', not results['console_errors'])
        context.close(); browser.close()
finally:
    server.terminate()
    try: server.wait(timeout=5)
    except subprocess.TimeoutExpired: server.kill(); server.wait()
    results['checks_passed'] = sum(item['pass'] for item in results['checks'])
    results['checks_total'] = len(results['checks'])
    (ROOT / 'qa/manager-journey-results.json').write_text(json.dumps(results, indent=2) + '\n')
print(json.dumps({key: results[key] for key in ['checks_passed','checks_total','screenshots','errors','console_errors','external_requests']}, indent=2))
