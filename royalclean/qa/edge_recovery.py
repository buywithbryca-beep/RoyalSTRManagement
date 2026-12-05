"""Focused SYNTHETIC-fixture LOCAL browser recovery/race QA; not production QA.
Build first: npm run build. Run: python3 qa/edge_recovery.py
Requires Python Playwright and its Chromium. Serves existing dist on loopback :3105.
Fixtures use strict-tsc-compiled REAL service factories/config and real bundled PNG
bytes in actual IndexedDB metadata+blobs stores. They are not cleaning photographs.
Four cases at 390px; no camera, real phone, backend/provider, or PWA/offline claims.
All browser/server/fixture resources are finite and cleaned up in finally blocks.
Only persistent output: qa/edge-recovery-results.json.
"""
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse
import base64
import hashlib
import json
import os
import subprocess
import re
import tempfile
import time
import traceback
import urllib.request

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = 'http://127.0.0.1:3105'
CLOCK = 'royalclean.practice.clock.v1'
ROOMS = 'royalclean.practice.rooms.v1.practice-willow'
FLOW = 'royalclean.practice.turnover.v1.practice-willow'
PNG = ROOT / 'public/clean/assets/icons/icon-192.png'
OUTPUT = ROOT / 'qa/edge-recovery-results.json'
RESULTS = {
    'title': 'Synthetic-fixture local browser edge recovery and async race QA',
    'scope': 'Existing production build served locally; fictional practice records only. No camera, real-phone, production backend, upload, notifications, or providers. Service workers blocked to isolate app recovery; not offline/PWA QA.',
    'checked_at': datetime.now(timezone.utc).isoformat(),
    'viewport': {'width': 390, 'height': 844},
    'cases': [], 'checks': [], 'runtime_errors': [], 'console_errors': [],
    'external_requests': [], 'harness_errors': [],
}
CASE = None

# Set only after initial view/media reads have settled. Hold the native readonly
# transaction completion callback, NOT requests, so real metadata+Blob joins run.
# Release explicitly, before the service's 12-second transaction timeout.
HOLD_READS = """() => {
  window.__txOriginal = IDBDatabase.prototype.transaction;
  window.__heldReads = [];
  window.__holdReads = true;
  const descriptor = Object.getOwnPropertyDescriptor(IDBTransaction.prototype, 'oncomplete');
  if (!descriptor || !descriptor.set) throw new Error('No native IDB completion setter');
  IDBDatabase.prototype.transaction = function(stores, mode, ...rest) {
    const tx = window.__txOriginal.call(this, stores, mode, ...rest);
    if (mode === 'readonly' && window.__holdReads) {
      let handler = null;
      Object.defineProperty(tx, 'oncomplete', { configurable: true,
        get: () => handler,
        set: fn => {
          handler = fn;
          descriptor.set.call(tx, function(event) {
            window.__heldReads.push(() => fn.call(tx, event));
          });
        }
      });
    }
    return tx;
  };
}"""
RELEASE_READS = """() => {
  window.__holdReads = false;
  IDBDatabase.prototype.transaction = window.__txOriginal;
  const callbacks = window.__heldReads.splice(0);
  callbacks.forEach(callback => callback());
  return callbacks.length;
}"""

# Fail ONLY the commit/finish candidate, not draft save or reconciliation. Keep
# exact attempted serialized candidate and all later matching writes as evidence.
FAIL_CANDIDATE = """kind => {
  window.__setOriginal = Storage.prototype.setItem;
  window.__failCandidate = true;
  window.__candidateWrites = [];
  Storage.prototype.setItem = function(key, serialized) {
    if (this === window.localStorage && key === 'royalclean.practice.turnover.v1.practice-willow') {
      const value = JSON.parse(serialized);
      const matches = kind === 'finish' ? !!value.finished :
        kind === 'issue' ? value.issues.length === 1 && value.issueDraft === null :
        value.purchases.length === 1 && value.purchaseDraft === null;
      if (matches) {
        window.__candidateWrites.push({ serialized, failed: window.__failCandidate });
        if (window.__failCandidate) throw new DOMException('Synthetic commit storage failure', 'QuotaExceededError');
      }
    }
    return window.__setOriginal.call(this, key, serialized);
  };
}"""

GENERATOR = r"""
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const dir = process.argv[2];
for (const name of ['practiceTurnover', 'practiceTurnoverConfig', 'practiceRoomConfig', 'practiceRooms', 'practiceClock']) {
  const source = await readFile(join(dir, `${name}.js`), 'utf8');
  await writeFile(join(dir, `${name}.mjs`), source.replace(/from ["'](\.\/[^"']+)["']/g, "from '$1.mjs'"));
}
const {createPracticeTurnover} = await import(pathToFileURL(join(dir, 'practiceTurnover.mjs')));
const {getPracticeTurnoverConfig} = await import(pathToFileURL(join(dir, 'practiceTurnoverConfig.mjs')));
const {getPracticeRooms} = await import(pathToFileURL(join(dir, 'practiceRoomConfig.mjs')));
const {createPracticeRooms} = await import(pathToFileURL(join(dir, 'practiceRooms.mjs')));
const {createPracticeClock} = await import(pathToFileURL(join(dir, 'practiceClock.mjs')));
const job = 'practice-willow';
const config = getPracticeTurnoverConfig(job);
const rooms = getPracticeRooms(job);
const now = new Date();
const earlier = new Date(now.getTime() - 3600000);
const ok = result => { if (!result.ok) throw new Error(result.error); return result.value; };
const outputs = {};
for (const kind of ['issue', 'purchase', 'ready']) {
  const values = new Map();
  const storage = {getItem: k => values.get(k) ?? null, setItem: (k,v) => values.set(k,v), removeItem: k => values.delete(k)};
  const clock = createPracticeClock(storage, {allowedJobIds: [job], now: () => earlier});
  ok(clock.start(job, {status:'skipped'}));
  const roomApi = createPracticeRooms(storage, {now: () => now});
  for (const room of rooms) ok(roomApi.save(job, room.id, {checkedItemIds: room.checklist.map(c => c.id), notes: `SYNTHETIC fixture: ${room.name}`}, true));
  const flow = createPracticeTurnover(storage, {now: () => now});
  for (const item of config.inventory) ok(flow.saveInventory(job, item.id, {actualInput: String(item.expectedQuantity), note:'SYNTHETIC fixture observation', photoIds:[]}));
  ok(flow.setDeparture(job, {checkedIds:config.departureChecks.map(c => c.id)}));
  const photos = rooms.map(room => ({id:`synthetic-room-${room.id}`, jobId:job, scope:'room', key:room.id}));
  if (kind === 'issue') {
    ok(flow.saveIssueDraft(job, {id:'synthetic-issue-original', location:'Kitchen', category:'maintenance', note:'SYNTHETIC factual tap observation', urgency:'routine', photoIds:['synthetic-issue-png'], safetyAcknowledged:false}));
    photos.push({id:'synthetic-issue-png', jobId:job, scope:'issue', key:'synthetic-issue-original'});
  }
  if (kind === 'purchase') {
    ok(flow.savePurchaseDraft(job, {id:'synthetic-purchase-original', itemId:'coffee-pods', quantityInput:'96', amountInput:'19.99', actualInput:'100', note:'SYNTHETIC purchase receipt', photoIds:['synthetic-purchase-png']}));
    photos.push({id:'synthetic-purchase-png', jobId:job, scope:'purchase', key:'synthetic-purchase-original'});
  }
  if (kind === 'ready') ok(flow.outstandingRequirements(job, {clock:ok(clock.read()), rooms:ok(roomApi.read(job)), photos, hasPendingOrFailedMedia:false, endLocation:{status:'skipped'}}));
  outputs[kind] = {storage:Object.fromEntries(values), photos:photos.map(photo => ({...photo, name:`${photo.id}.png`, type:'image/png', size:Number(process.argv[3]), caption:'SYNTHETIC bundled icon, not cleaning evidence', createdAt:now.toISOString()}))};
}
await writeFile(join(dir, 'fixtures.json'), JSON.stringify(outputs));
"""

SEED = """async fixture => {
  localStorage.clear(); sessionStorage.clear();
  for (const [key, value] of Object.entries(fixture.storage)) localStorage.setItem(key, value);
  const bytes = Uint8Array.from(atob(fixture.png), c => c.charCodeAt(0));
  const blob = new Blob([bytes], {type:'image/png'});
  const bitmap = await createImageBitmap(blob);
  const dimensions = {width: bitmap.width, height: bitmap.height}; bitmap.close();
  await new Promise((resolve,reject) => {
    const request = indexedDB.open('royalclean.practice.media.v1', 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('metadata')) db.createObjectStore('metadata', {keyPath:'id'}).createIndex('jobId','jobId');
      if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs');
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction(['metadata','blobs'], 'readwrite');
      tx.objectStore('metadata').clear(); tx.objectStore('blobs').clear();
      for (const metadata of fixture.photos) {
        if (metadata.size !== blob.size) throw new Error('Fixture Blob size mismatch');
        tx.objectStore('metadata').put(metadata); tx.objectStore('blobs').put(blob, metadata.id);
      }
      tx.oncomplete = () => {db.close(); resolve();};
      tx.onabort = tx.onerror = () => {db.close(); reject(tx.error);};
    };
  });
  return {dimensions, blobSize:blob.size, records:fixture.photos.length};
}"""


def check(name, value, evidence=None):
    item = {'case': CASE, 'name': name, 'pass': bool(value)}
    if evidence is not None:
        item['evidence'] = evidence
    RESULTS['checks'].append(item)
    print(('PASS ' if value else 'FAIL ') + name, flush=True)
    if not value:
        raise AssertionError(name)


def stored(page, key=FLOW):
    return page.evaluate('(key) => JSON.parse(localStorage.getItem(key))', key)


def go(page, path):
    page.goto(BASE + path, wait_until='networkidle')
    page.wait_for_selector('#main-content')


def record(page):
    page.on('pageerror', lambda error: RESULTS['runtime_errors'].append({'case': CASE, 'error': str(error)}))
    page.on('console', lambda message: RESULTS['console_errors'].append({'case': CASE, 'text': message.text}) if message.type == 'error' else None)


def guard_network(route):
    url = route.request.url
    if url.startswith(('blob:', 'data:')) or urlparse(url).netloc == urlparse(BASE).netloc:
        route.continue_()
    else:
        RESULTS['external_requests'].append({'case': CASE, 'url': url})
        route.abort()  # No external application request is permitted to leave.


def seeded_page(context, fixtures, kind, path):
    page = context.new_page()
    record(page)
    go(page, '/clean/')
    page.wait_for_timeout(100)
    info = page.evaluate(SEED, {**fixtures[kind], 'png': base64.b64encode(PNG.read_bytes()).decode()})
    check('Synthetic fixture uses decoded bundled PNG and actual metadata+Blob stores', info['dimensions'] == {'width':192, 'height':192} and info['blobSize'] == PNG.stat().st_size and info['records'] >= 8, info)
    go(page, path)  # Fresh service instances; all fixture construction is before test.
    return page


def nav_attempt(page, expected_suffix, busy):
    dialogs = []
    def accept(dialog):
        dialogs.append(dialog.message)
        dialog.accept()
    page.once('dialog', accept)
    page.get_by_role('navigation', name='Mobile primary navigation').get_by_role('link', name='Jobs', exact=True).click()
    check('SPA navigation stays on original route during ' + ('async verification' if busy else 'failed-save recovery'), page.url.endswith(expected_suffix) and len(dialogs) == 1 and ('being verified' if busy else 'Retry local save') in dialogs[0], dialogs)


def commit_recovery(context, fixtures, kind):
    issue = kind == 'issue'
    plural = 'issues' if issue else 'purchases'
    draft_key = 'issueDraft' if issue else 'purchaseDraft'
    primary_label = 'Room or location' if issue else 'Quantity purchased'
    button = 'Save practice report' if issue else 'Save practice purchase'
    page = seeded_page(context, fixtures, kind, '/clean/job/' + plural)
    field = page.get_by_label(primary_label, exact=True)
    page.locator('.media-thumbnail img').first.wait_for()
    check('Synthetic draft PNG thumbnail decodes in actual photo UI', page.locator('.media-thumbnail img').first.evaluate('(image) => image.complete && image.naturalWidth === 192'))
    original = stored(page)[draft_key]
    before = stored(page)
    page.evaluate(FAIL_CANDIDATE, kind)
    if issue:
        page.evaluate(HOLD_READS)
    page.get_by_role('button', name=button, exact=True).click()
    if issue:
        page.wait_for_function('window.__heldReads.length > 0')
        check('Busy asynchronous issue verification disables every draft control', all(control.is_disabled() for control in page.locator('fieldset.flow-form input, fieldset.flow-form textarea, fieldset.flow-form select, fieldset.flow-form button').all()) and page.get_by_role('button', name='Verifying report…', exact=True).is_disabled())
        check('Held async verification has not committed or changed persisted draft', stored(page) == before)
        nav_attempt(page, '/issues', True)
        check('Explicit release resumes real IndexedDB completion', page.evaluate(RELEASE_READS) >= 1)
    retry = page.get_by_role('button', name='Retry local save', exact=True)
    retry.wait_for()
    attempted = page.evaluate('JSON.parse(window.__candidateWrites[0].serialized)')
    check('Fault is at COMMIT, retains visible draft, and leaves zero durable records', len(stored(page)[plural]) == 0 and stored(page)[draft_key] == original and attempted[draft_key] is None and len(attempted[plural]) == 1 and field.is_disabled())
    nav_attempt(page, '/' + plural, False)
    page.wait_for_timeout(1100)  # A recomputed candidate would get a later timestamp.
    page.evaluate('window.__failCandidate = false')
    retry.click()
    field.wait_for(state='visible')
    page.wait_for_function('() => !document.querySelector("fieldset.flow-form").disabled')
    saved = stored(page)
    writes = page.evaluate('window.__candidateWrites')
    check('Global Retry writes EXACT original pending commit candidate once', saved == attempted and len(writes) == 2 and writes[0]['failed'] and not writes[1]['failed'] and writes[0]['serialized'] == writes[1]['serialized'], {'candidate_sha256':hashlib.sha256(writes[0]['serialized'].encode()).hexdigest(), 'createdAt':saved[plural][0]['createdAt'], 'candidate_writes':len(writes)})
    check('Recovered commit clears durable draft and resets child to empty enabled form', saved[draft_key] is None and field.input_value() == '' and field.is_enabled())
    if not issue:
        check('Recovered purchase records exact cents and absolute stock without adding twice', saved['purchases'][0]['amountCents'] == 1999 and saved['inventory']['coffee-pods']['actualInput'] == '100')
    field.fill('Entry' if issue else '2')
    fresh = stored(page)[draft_key]
    check('First edit after recovery persists fresh child draft ID, not committed ID', fresh is not None and fresh['id'] != original['id'] and len(stored(page)[plural]) == 1, {'old_id':original['id'], 'fresh_id':fresh['id']})
    # The initially empty form may correctly be durable null. Probe its ID only
    # after the first edit, rather than dereferencing null after commit.
    page.reload(wait_until='networkidle')
    check('Refresh preserves single committed record and new draft identity', len(stored(page)[plural]) == 1 and stored(page)[draft_key]['id'] == fresh['id'])


def finish_recovery(context, fixtures):
    page = seeded_page(context, fixtures, 'ready', '/clean/job/before-you-leave')
    finish = page.get_by_role('button', name='Finish practice clean', exact=True)
    page.wait_for_function('() => [...document.querySelectorAll("button")].some(button => button.textContent.includes("Finish practice clean") && !button.disabled)')
    check('Synthetic complete fixture enables actual Clock Out', finish.is_enabled())
    before = stored(page)
    clock = stored(page, CLOCK)
    rooms = stored(page, ROOMS)
    page.evaluate(FAIL_CANDIDATE, 'finish')
    page.once('dialog', lambda dialog: dialog.accept())
    finish.click()
    retry = page.get_by_role('button', name='Retry local save', exact=True)
    retry.wait_for()
    candidate = page.evaluate('JSON.parse(window.__candidateWrites[0].serialized)')
    attempted_finish = candidate['finished']
    check('Failed finish write leaves durable finished null and exact active state', stored(page) == before and stored(page)['finished'] is None and page.url.endswith('/before-you-leave'))
    check('Original pending finish includes clock, complete rooms, inventory, departure and real Blob-linked IDs', attempted_finish['clock'] == clock and attempted_finish['rooms'] == rooms and len(attempted_finish['inventory']) == 7 and len(attempted_finish['photos']) == 8 and attempted_finish['departure'] == before['departure'])
    nav_attempt(page, '/before-you-leave', False)
    page.wait_for_timeout(1200)
    page.evaluate('window.__failCandidate = false')
    retry.click()
    page.get_by_role('heading', name='Your cleaning summary', exact=True).wait_for()
    saved = stored(page)
    writes = page.evaluate('window.__candidateWrites')
    check('Recovered finish navigates to /clean/job/summary without refresh or extra finish', page.url.endswith('/clean/job/summary'))
    dates = {label: page.locator('.flow-summary > div').filter(has=page.get_by_text(label, exact=True)).locator('dd').inner_text() for label in ['Started', 'Finished']}
    check('Recovered summary Started/Finished dates are readable and have no YYYY-MM-DD hyphens', all(text.strip() and not re.search(r'\d{4}-\d{2}-\d{2}', text) for text in dates.values()), dates)
    check('Global Retry preserves EXACT original attempted finish timestamp and immutable snapshot', saved == candidate and saved['finished'] == attempted_finish and len(writes) == 2 and writes[0]['serialized'] == writes[1]['serialized'], {'endedAt':saved['finished']['endedAt'], 'startedAt':saved['finished']['startedAt'], 'candidate_sha256':hashlib.sha256(writes[0]['serialized'].encode()).hexdigest()})
    page.reload(wait_until='networkidle')
    check('Recovered immutable finish survives summary refresh unchanged', stored(page) == saved and page.get_by_role('heading', name='Your cleaning summary', exact=True).is_visible())


def finish_room_race(context, fixtures):
    page = seeded_page(context, fixtures, 'ready', '/clean/job/before-you-leave')
    other = context.new_page()
    record(other)
    go(other, '/clean/job/rooms/entry')
    first_task = other.get_by_role('checkbox').first
    check('Second real SPA tab sees synthetic saved Done room', first_task.is_checked() and stored(other, ROOMS)['rooms']['entry']['status'] == 'done')
    finish = page.get_by_role('button', name='Finish practice clean', exact=True)
    page.wait_for_function('() => [...document.querySelectorAll("button")].some(button => button.textContent.includes("Finish practice clean") && !button.disabled)')
    page.evaluate(HOLD_READS)
    page.once('dialog', lambda dialog: dialog.accept())
    finish.click()
    page.wait_for_function('window.__heldReads.length > 0')
    check('Finish is held in actual async Blob verification with duplicate finish disabled', page.get_by_role('button', name='Verifying local finish…', exact=True).is_disabled() and stored(page)['finished'] is None)
    nav_attempt(page, '/before-you-leave', True)
    # A genuine UI mutation in a second tab emits a native localStorage event.
    first_task.uncheck()
    changed = stored(other, ROOMS)['rooms']['entry']
    original_checks = json.loads(fixtures['ready']['storage'][ROOMS])['rooms']['entry']['checkedItemIds']
    check('Second-tab UI uncheck saves in_progress before held finish is released', changed['status'] == 'in_progress' and len(changed['checkedItemIds']) < len(original_checks))
    page.evaluate(RELEASE_READS)
    page.get_by_text('The clock or room checklist changed in another view during verification. Check the current rooms before clock out.', exact=True).wait_for()
    check('Async finish revalidation rejects stale room snapshot and leaves finished null', stored(page)['finished'] is None and page.url.endswith('/before-you-leave') and stored(page, ROOMS)['rooms']['entry']['status'] == 'in_progress', {'message':page.locator('.clock-out-panel [role=alert]').inner_text(), 'room_status':stored(page, ROOMS)['rooms']['entry']['status']})
    check('Revalidation rejection restores nonbusy finish control without creating summary', page.get_by_role('button', name='Finish practice clean', exact=True).count() == 1 and page.get_by_role('heading', name='Your cleaning summary', exact=True).count() == 0)


def make_fixtures(directory):
    args = ['node', str(ROOT / 'node_modules/typescript/bin/tsc'), '--target', 'ES2022', '--module', 'ES2022', '--moduleResolution', 'Bundler', '--lib', 'ES2022,DOM', '--strict', '--outDir', str(directory)]
    args += [str(ROOT / 'src/services' / name) for name in ['practiceTurnover.ts', 'practiceTurnoverConfig.ts', 'practiceRooms.ts', 'practiceClock.ts']]
    subprocess.run(args, cwd=ROOT, check=True, capture_output=True, text=True)
    generator = directory / 'generate-fixtures.mjs'
    generator.write_text(GENERATOR)
    subprocess.run(['node', str(generator), str(directory), str(PNG.stat().st_size)], cwd=ROOT, check=True, capture_output=True, text=True)
    return json.loads((directory / 'fixtures.json').read_text())


def main():
    global CASE
    server = None
    started = time.monotonic()
    try:
        RESULTS['build_index_sha256'] = hashlib.sha256((ROOT / 'dist/index.html').read_bytes()).hexdigest()
        RESULTS['fixture_png_sha256'] = hashlib.sha256(PNG.read_bytes()).hexdigest()
        with tempfile.TemporaryDirectory(prefix='royalclean-edge-', dir='/tmp') as temporary:
            fixtures = make_fixtures(Path(temporary))
            RESULTS['fixture_generation'] = 'Strict tsc compiled real turnover/rooms/clock factories and config into /tmp; no source/build edits.'
            server_log = Path(temporary) / 'server.log'
            with server_log.open('w+') as log:
                server = subprocess.Popen(['node', 'serve.mjs'], cwd=ROOT, env={**os.environ, 'HOST':'127.0.0.1', 'PORT':'3105'}, stdout=log, stderr=subprocess.STDOUT)
                for _ in range(60):
                    if server.poll() is not None:
                        raise RuntimeError('Own server exited: ' + server_log.read_text())
                    try:
                        urllib.request.urlopen(BASE + '/clean/', timeout=1).close()
                        break
                    except OSError:
                        time.sleep(.1)
                else:
                    raise RuntimeError('Loopback server startup timed out')
                with sync_playwright() as playwright:
                    browser = playwright.chromium.launch(headless=True, args=['--no-sandbox'])
                    try:
                        RESULTS['browser'] = 'Headless Chromium ' + browser.version
                        cases = [
                            ('Synthetic issue COMMIT recovery + async busy guard', lambda ctx: commit_recovery(ctx, fixtures, 'issue')),
                            ('Synthetic purchase COMMIT recovery', lambda ctx: commit_recovery(ctx, fixtures, 'purchase')),
                            ('Synthetic Clock Out write recovery + original snapshot/navigation', lambda ctx: finish_recovery(ctx, fixtures)),
                            ('Synthetic second-tab room uncheck during async finish', lambda ctx: finish_room_race(ctx, fixtures)),
                        ]
                        for title, action in cases:
                            CASE = title
                            context = browser.new_context(viewport=RESULTS['viewport'], locale='en-CA', service_workers='block')
                            context.route('**/*', guard_network)
                            context.set_default_timeout(8000)
                            item = {'name':title, 'pass':False}
                            RESULTS['cases'].append(item)
                            try:
                                action(context)
                                item['pass'] = True
                            except Exception as error:
                                item['error'] = str(error)
                                item['traceback'] = traceback.format_exc()
                                print('CASE FAIL ' + title + ': ' + str(error), flush=True)
                            finally:
                                context.close()
                        CASE = 'Cross-case safety assertions'
                        check('No browser JavaScript runtime errors', not RESULTS['runtime_errors'])
                        check('No browser console errors', not RESULTS['console_errors'])
                        check('No external application requests (external attempts are blocked)', not RESULTS['external_requests'])
                    finally:
                        browser.close()
                server.terminate()
                try:
                    server.wait(timeout=7)
                except subprocess.TimeoutExpired:
                    server.kill(); server.wait()
                server = None
    except Exception as error:
        RESULTS['harness_errors'].append({'error':str(error), 'traceback':traceback.format_exc()})
        print('HARNESS FAIL ' + str(error), flush=True)
    finally:
        if server is not None:
            server.terminate()
            try:
                server.wait(timeout=7)
            except subprocess.TimeoutExpired:
                server.kill(); server.wait()
        RESULTS['duration_seconds'] = round(time.monotonic() - started, 2)
        RESULTS['checks_passed'] = sum(check['pass'] for check in RESULTS['checks'])
        RESULTS['checks_total'] = len(RESULTS['checks'])
        RESULTS['cases_passed'] = sum(case['pass'] for case in RESULTS['cases'])
        RESULTS['pass'] = RESULTS['cases_passed'] == 4 and not RESULTS['harness_errors'] and all(check['pass'] for check in RESULTS['checks']) and not RESULTS['runtime_errors'] and not RESULTS['console_errors'] and not RESULTS['external_requests']
        OUTPUT.write_text(json.dumps(RESULTS, indent=2) + '\n')
    print(json.dumps({key:RESULTS[key] for key in ['pass','cases_passed','checks_passed','checks_total','duration_seconds']}, indent=2))
    return 0 if RESULTS['pass'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
