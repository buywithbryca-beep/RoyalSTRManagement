"""Finite synthetic LOCAL practice-finish regression against existing dist.
Run: python3 qa/practice_finish_fix.py (no build command).
Only persistent output: qa/practice-finish-fix/browser-results.json.
Uses AST-extracted reviewed helpers from edge_recovery.py, never its top-level main.
Fixtures are strict-compiled real service factory output, with bundled icon PNG
Blobs in actual IndexedDB: synthetic icons, NOT cleaning-photo evidence.
Fresh headless contexts; service workers blocked; no owner state/live providers.
"""
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse
import ast
import base64
import hashlib
import json
import os
import socket
import subprocess
import tempfile
import time
import traceback
import urllib.request

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = 'http://127.0.0.1:3117'
CLOCK = 'royalclean.practice.clock.v1'
ROOMS = 'royalclean.practice.rooms.v1.practice-willow'
FLOW = 'royalclean.practice.turnover.v1.practice-willow'
PNG = ROOT / 'public/clean/assets/icons/icon-192.png'
OUTPUT = ROOT / 'qa/practice-finish-fix/browser-results.json'
CASE = None
RESULTS = {
    'title': 'Practice finish wording and local-save finite browser regression',
    'checked_at': datetime.now(timezone.utc).isoformat(),
    'scope': 'Existing production build on owned loopback :3117; fictional local practice only, no camera/physical device/live provider/offline/PWA claims. Service workers blocked. No source, existing harness, documentation, Git, config or owner-state edits.',
    'fixture_disclosure': 'Strict-compiled real service factory/config fixtures; eight actual IndexedDB originals are decoded bundled 192px icon PNG Blobs with SYNTHETIC metadata, not cleaning photographs.',
    'viewport': {'width': 390, 'height': 844},
    'cases': [], 'checks': [], 'runtime_errors': [], 'console_errors': [],
    'external_requests': [], 'provider_requests': [], 'http_errors': [],
    'request_failures': [], 'harness_errors': [], 'cleanup': {},
}

# Extract only literal string constants and one reviewed function. No import,
# exec of top-level code, or invocation of the other harness's main occurs.
def load_helpers():
    source = ROOT / 'qa/edge_recovery.py'
    tree = ast.parse(source.read_text(), filename=str(source))
    names = {'GENERATOR', 'SEED', 'FAIL_CANDIDATE', 'HOLD_READS', 'RELEASE_READS'}
    strings = {}
    function = None
    for node in tree.body:
        if isinstance(node, ast.Assign):
            for target in node.targets:
                if isinstance(target, ast.Name) and target.id in names:
                    value = ast.literal_eval(node.value)
                    if not isinstance(value, str):
                        raise TypeError('Helper constant is not a literal string')
                    strings[target.id] = value
        elif isinstance(node, ast.FunctionDef) and node.name == 'make_fixtures':
            function = node
    if set(strings) != names or function is None or function.decorator_list:
        raise RuntimeError('Reviewed fixture helpers missing or changed contract')
    namespace = {'ROOT': ROOT, 'PNG': PNG, 'json': json,
                 'subprocess': subprocess, 'GENERATOR': strings['GENERATOR']}
    module = ast.Module(body=[function], type_ignores=[])
    exec(compile(ast.fix_missing_locations(module), str(source), 'exec'), namespace)
    return strings, namespace['make_fixtures']

HELPERS, make_fixtures = load_helpers()
SEED = HELPERS['SEED']
FAIL_CANDIDATE = HELPERS['FAIL_CANDIDATE']
HOLD_READS = HELPERS['HOLD_READS']
RELEASE_READS = HELPERS['RELEASE_READS']

# Additional initial fixture variants are produced by the SAME compiled real
# turnover service, rather than manually fabricating room/count/departure data.
PREPARE = r"""
import {readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const dir = process.argv[2];
const {createPracticeTurnover} = await import(pathToFileURL(join(dir, 'practiceTurnover.mjs')));
const fixtures = JSON.parse(await readFile(join(dir, 'fixtures.json'), 'utf8'));
const ok = r => {if (!r.ok) throw new Error(r.error); return r.value;};
for (const kind of ['zeroDeparture', 'missingWork']) {
  const fixture = structuredClone(fixtures.ready);
  const values = new Map(Object.entries(fixture.storage));
  const storage = {getItem:k => values.get(k) ?? null, setItem:(k,v) => values.set(k,v)};
  const flow = createPracticeTurnover(storage);
  ok(flow.setDeparture('practice-willow', {checkedIds:[]}));
  if (kind === 'missingWork') {
    const state = ok(flow.read('practice-willow'));
    const item = Object.keys(state.inventory)[0];
    ok(flow.saveInventory('practice-willow', item, {...state.inventory[item], actualInput:''}));
  }
  fixture.storage = Object.fromEntries(values);
  fixtures[kind] = fixture;
}
fixtures.noClock = structuredClone(fixtures.ready);
delete fixtures.noClock.storage['royalclean.practice.clock.v1'];
await writeFile(join(dir, 'prepared.json'), JSON.stringify(fixtures));
"""

SNAPSHOT = """async () => {
  const local = Object.fromEntries(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)]));
  const session = Object.fromEntries(Object.keys(sessionStorage).sort().map(k => [k, sessionStorage.getItem(k)]));
  const data = await new Promise((resolve, reject) => {
    const request = indexedDB.open('royalclean.practice.media.v1', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction(['metadata', 'blobs'], 'readonly');
      const metadata = tx.objectStore('metadata').getAll();
      const keys = tx.objectStore('blobs').getAllKeys();
      const blobs = tx.objectStore('blobs').getAll();
      tx.oncomplete = () => {db.close(); resolve({metadata:metadata.result, keys:keys.result, blobs:blobs.result});};
      tx.onabort = tx.onerror = () => {db.close(); reject(tx.error);};
    };
  });
  const originals = await Promise.all(data.blobs.map(async (blob, i) => ({
    id:data.keys[i], size:blob.size, type:blob.type,
    sha256:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))).map(x => x.toString(16).padStart(2,'0')).join('')
  })));
  return {local, session, metadata:data.metadata.sort((a,b) => a.id.localeCompare(b.id)), originals};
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


def fingerprint(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True).encode()).hexdigest()


def build_hashes():
    return {str(path.relative_to(ROOT / 'dist')): hashlib.sha256(path.read_bytes()).hexdigest()
            for path in sorted((ROOT / 'dist').rglob('*')) if path.is_file()}


def guard_network(route):
    request = route.request
    parsed = urlparse(request.url)
    if request.url.startswith(('blob:', 'data:')):
        route.continue_()
    elif parsed.scheme not in ('http', 'https') or parsed.netloc != urlparse(BASE).netloc:
        RESULTS['external_requests'].append({'case': CASE, 'url': request.url})
        route.abort()
    elif request.method not in ('GET', 'HEAD') or parsed.path.startswith(('/api/', '/trpc', '/rpc')):
        RESULTS['provider_requests'].append({'case': CASE, 'url': request.url, 'method': request.method})
        route.abort()
    else:
        route.continue_()


def go(page, path):
    page.goto(BASE + path, wait_until='networkidle')
    page.wait_for_selector('#main-content')


def seeded_page(context, fixtures, kind):
    page = context.new_page()
    page.on('pageerror', lambda error: RESULTS['runtime_errors'].append({'case': CASE, 'error': str(error)}))
    page.on('console', lambda message: RESULTS['console_errors'].append({'case': CASE, 'text': message.text}) if message.type == 'error' else None)
    page.on('response', lambda response: RESULTS['http_errors'].append({'case': CASE, 'url': response.url, 'status': response.status}) if response.status >= 400 else None)
    page.on('requestfailed', lambda request: RESULTS['request_failures'].append({'case': CASE, 'url': request.url, 'failure': request.failure}))
    go(page, '/clean/')
    info = page.evaluate(SEED, {**fixtures[kind], 'png': base64.b64encode(PNG.read_bytes()).decode()})
    check('Seed uses eight decoded original PNG Blobs and actual IndexedDB stores', info == {'dimensions': {'width':192, 'height':192}, 'blobSize':PNG.stat().st_size, 'records':8}, info)
    go(page, '/clean/job/before-you-leave')
    page.get_by_role('heading', name='Before You Leave', exact=True).wait_for()
    return page


def hint(page):
    return page.get_by_role('button', name='Finish practice clean', exact=True).evaluate('(button) => document.getElementById(button.getAttribute("aria-describedby")).textContent')


def no_ops_warning(page):
    body = page.locator('#main-content').inner_text()
    forbidden = ['OPS finish actions are not available in Practice Mode', 'OPS unavailable', 'OPS is unavailable', 'OPS-unavailable']
    check('Misleading OPS-unavailable warning absent', not any(text.lower() in body.lower() for text in forbidden), {'local_explanation':page.locator('.clock-out-panel').inner_text()})


def no_clock(context, fixtures):
    page = seeded_page(context, fixtures, 'noClock')
    finish = page.get_by_role('button', name='Finish practice clean', exact=True)
    check('No-clock finish disabled with accessible clear Clock In reason', finish.is_disabled() and hint(page) == 'Clock In to start this practice clean before finishing.' and stored(page, CLOCK) is None, {'hint':hint(page)})
    check('No-clock final checks and optional location controls disabled', all(c.is_disabled() for c in page.locator('fieldset.flow-form input').all()) and page.get_by_role('button', name='Optional finish location', exact=True).is_disabled())
    no_ops_warning(page)


def missing_work(context, fixtures):
    page = seeded_page(context, fixtures, 'missingWork')
    page.get_by_role('heading', name='Still to do', exact=True).wait_for()
    finish = page.get_by_role('button', name='Finish practice clean', exact=True)
    tasks = page.locator('.flow-record').filter(has=page.get_by_role('heading', name='Still to do', exact=True)).inner_text()
    check('Missing actual count disables finish and directs to explicit Still to do work', finish.is_disabled() and hint(page) == 'Complete the items under Still to do, then tick the final checks above.' and 'Record a valid actual count' in tasks, {'hint':hint(page), 'tasks':tasks})
    no_ops_warning(page)


def summary_assertions(page, before, original_snapshot, started_ms, finished_ms):
    page.get_by_role('heading', name='Your cleaning summary', exact=True).wait_for()
    saved = stored(page)
    finished = saved['finished']
    check('Accepted actual local finish navigates to saved summary and stops active practice', page.url.endswith('/clean/job/summary') and page.get_by_text('Finished locally', exact=True).is_visible() and page.get_by_text('Local timer running', exact=True).count() == 0)
    ended_ms = datetime.fromisoformat(finished['endedAt'].replace('Z', '+00:00')).timestamp() * 1000
    start_ms = datetime.fromisoformat(finished['startedAt'].replace('Z', '+00:00')).timestamp() * 1000
    check('Finish timestamp is actual device time within accepted-operation interval', started_ms <= ended_ms <= finished_ms and finished['startedAt'] == stored(page, CLOCK)['startedAt'] and finished['durationSeconds'] == int((ended_ms - start_ms) // 1000), {'startedAt':finished['startedAt'], 'endedAt':finished['endedAt'], 'durationSeconds':finished['durationSeconds'], 'accepted_operation_ms':[started_ms, finished_ms]})
    check('Finish preserves exact original clock, room note/checklist and departure snapshots', finished['clock'] == json.loads(original_snapshot['local'][CLOCK]) and finished['rooms'] == json.loads(original_snapshot['local'][ROOMS]) and finished['departure'] == before['departure'] and stored(page, ROOMS) == finished['rooms'])
    inventory_same = all(all(finished['inventory'][key][field] == value[field] for field in ['itemId', 'actualInput', 'note', 'photoIds', 'updatedAt']) for key, value in before['inventory'].items())
    check('Finish preserves actual supply inputs/notes and unchanged issue/purchase data', inventory_same and saved['inventory'] == before['inventory'] and finished['issues'] == before['issues'] and finished['purchases'] == before['purchases'])
    snapshot = page.evaluate(SNAPSHOT)
    photo_ids = {photo['id'] for photo in finished['photos']}
    originals = snapshot['originals']
    check('Saved summary links exactly eight unchanged actual original PNG Blobs', len(finished['photos']) == 8 and len(originals) == 8 and photo_ids == {blob['id'] for blob in originals} and snapshot['metadata'] == original_snapshot['metadata'] and originals == original_snapshot['originals'] and all(blob['sha256'] == RESULTS['fixture_png_sha256'] for blob in originals), {'original_count':len(originals), 'linked_count':len(photo_ids), 'originals':originals})
    photo_value = page.locator('.flow-summary > div').filter(has=page.get_by_text('Actual device photos', exact=True)).locator('dd').inner_text()
    check('Summary displays actual eight-photo total and skipped optional location honestly', photo_value == '8' and finished['endLocation'] == {'status':'skipped'} and finished['localOnly'] is True and finished['timeSource'] == 'device', {'Actual device photos':photo_value, 'endLocation':finished['endLocation']})
    images = page.locator('.media-thumbnail img')
    page.wait_for_function('() => document.querySelectorAll(".media-thumbnail img").length === 8 && [...document.querySelectorAll(".media-thumbnail img")].every(i => i.complete && i.naturalWidth === 192)')
    check('All eight original thumbnails decode in locked actual summary photo UI', images.count() == 8 and page.get_by_role('button', name='Delete photo', exact=True).count() == 0 and page.locator('input[type=file]').count() == 0)
    text = page.locator('#main-content').inner_text()
    check('Summary explicitly says no live submission/management notification and evidence locked', 'No RoyalSTR submission or management notification was sent.' in text and 'Local evidence is locked against changes.' in text)
    for room in finished['rooms']['rooms'].values():
        if not page.get_by_text(room['notes'], exact=True).is_visible():
            raise AssertionError('Saved room note not visible in summary')
    check('All eight original synthetic room notes remain visible', len(finished['rooms']['rooms']) == 8)
    stable = page.evaluate(SNAPSHOT)
    page.reload(wait_until='networkidle')
    page.get_by_role('heading', name='Your cleaning summary', exact=True).wait_for()
    check('Summary reload preserves exact immutable persisted state, metadata and originals', page.evaluate(SNAPSHOT) == stable and stored(page) == saved, {'snapshot_sha256':fingerprint(stable)})
    check('Reload remains honest about no live management notification', 'No RoyalSTR submission or management notification was sent.' in page.locator('#main-content').inner_text())
    go(page, '/clean/job')
    elapsed = page.get_by_test_id('job-elapsed').inner_text()
    duration = finished['durationSeconds']
    expected = f'{duration // 3600:02d}:{(duration % 3600) // 60:02d}:{duration % 60:02d}'
    page.wait_for_timeout(1250)
    check('Actual practice timer is frozen at saved duration with no reset/start control', elapsed == expected and page.get_by_test_id('job-elapsed').inner_text() == elapsed and page.get_by_text('Practice clean finished locally.', exact=True).is_visible() and page.get_by_role('button', name='Reset practice clock', exact=True).count() == 0 and page.get_by_role('button', name='Try practice Clock In', exact=True).count() == 0, {'elapsed':elapsed, 'saved_duration_seconds':duration})
    go(page, '/clean/job/summary')
    check('Reviewing stopped timer does not change immutable local snapshot', page.evaluate(SNAPSHOT) == stable)


def progress_cancel_accept(context, fixtures):
    page = seeded_page(context, fixtures, 'zeroDeparture')
    page.wait_for_function('() => document.querySelector(".clock-out-panel button.primary-button").getAttribute("aria-describedby") && document.getElementById(document.querySelector(".clock-out-panel button.primary-button").getAttribute("aria-describedby")).textContent.includes("4 remaining final checks")')
    finish = page.get_by_role('button', name='Finish practice clean', exact=True)
    checks = page.locator('fieldset.flow-form').get_by_role('checkbox')
    check('Prepared rooms/counts/photos with zero checks shows four remaining and disabled finish', checks.count() == 4 and all(not c.is_checked() for c in checks.all()) and finish.is_disabled() and hint(page) == 'Tick the 4 remaining final checks above to finish this practice clean.' and '0 of 4 complete' in page.locator('fieldset legend').inner_text() and page.get_by_role('heading', name='Still to do', exact=True).count() == 0, {'hint':hint(page), 'legend':page.locator('fieldset legend').inner_text()})
    no_ops_warning(page)
    initial = page.evaluate(SNAPSHOT)
    for index in range(checks.count()):
        checks.nth(index).check()
        page.wait_for_function('(n) => document.querySelector("fieldset legend").textContent.includes(`${n} of 4 complete`)', arg=index + 1)
        remaining = checks.count() - index - 1
        expected_hint = f'Tick the {remaining} remaining final {"check" if remaining == 1 else "checks"} above to finish this practice clean.' if remaining else 'You can finish this practice clean now.'
        check(f'Actual UI check {index + 1} updates durable count, hint and finish gating', len(stored(page)['departure']['checkedIds']) == index + 1 and hint(page) == expected_hint and finish.is_enabled() == (remaining == 0), {'hint':hint(page), 'legend':page.locator('fieldset legend').inner_text(), 'finish_enabled':finish.is_enabled()})
    check('Ticking final UI checks leaves exact room and supply note/checklist data unchanged', stored(page, ROOMS) == json.loads(initial['local'][ROOMS]) and stored(page)['inventory'] == json.loads(initial['local'][FLOW])['inventory'])
    before = stored(page)
    original = page.evaluate(SNAPSHOT)
    dialogs = []
    def cancel(dialog):
        dialogs.append({'type':dialog.type, 'message':dialog.message, 'action':'dismiss'})
        dialog.dismiss()
    page.once('dialog', cancel)
    finish.click()
    page.wait_for_timeout(150)
    check('Native confirmation cancel leaves exact active local snapshot unchanged', len(dialogs) == 1 and dialogs[0]['type'] == 'confirm' and page.evaluate(SNAPSHOT) == original and stored(page)['finished'] is None and page.url.endswith('/before-you-leave') and finish.is_enabled(), {'dialog':dialogs[0], 'active_snapshot_sha256':fingerprint(original)})
    check('Native confirmation clearly describes local finish and no live notification', 'stops your practice timer' in dialogs[0]['message'] and 'on this device only' in dialogs[0]['message'] and 'No live property readiness update or management notification will be sent.' in dialogs[0]['message'])
    page.evaluate(HOLD_READS)
    start = page.evaluate('Date.now()')
    page.once('dialog', lambda dialog: dialog.accept())
    finish.click()
    page.wait_for_function('window.__heldReads.length > 0')
    busy = page.get_by_role('button', name='Verifying local finish…', exact=True)
    check('Accepted finish performs actual asynchronous verification with exact disabled busy label', busy.is_disabled() and busy.evaluate('(button) => document.getElementById(button.getAttribute("aria-describedby")).textContent') == 'Checking and saving your practice clean. Keep this screen open.' and stored(page)['finished'] is None)
    check('Release of native IndexedDB completion resumes real local finish verification', page.evaluate(RELEASE_READS) >= 1)
    page.get_by_role('heading', name='Your cleaning summary', exact=True).wait_for()
    end = page.evaluate('Date.now()')
    summary_assertions(page, before, original, start, end)


def failed_write_retry(context, fixtures):
    page = seeded_page(context, fixtures, 'ready')
    finish = page.get_by_role('button', name='Finish practice clean', exact=True)
    page.wait_for_function('() => !document.querySelector(".clock-out-panel button.primary-button").disabled')
    before = page.evaluate(SNAPSHOT)
    page.evaluate(FAIL_CANDIDATE, 'finish')
    page.once('dialog', lambda dialog: dialog.accept())
    finish.click()
    retry = page.get_by_role('button', name='Retry local save', exact=True)
    retry.wait_for()
    writes = page.evaluate('window.__candidateWrites')
    candidate = json.loads(writes[0]['serialized'])
    check('Synthetic exact finish-write failure leaves durable active state unchanged', page.evaluate(SNAPSHOT) == before and stored(page)['finished'] is None and page.url.endswith('/before-you-leave') and len(writes) == 1 and writes[0]['failed'], {'candidate_sha256':hashlib.sha256(writes[0]['serialized'].encode()).hexdigest(), 'candidate_endedAt':candidate['finished']['endedAt']})
    check('Failed local finish shows explicit Retry and disabled recovery reason', finish.is_disabled() and hint(page) == 'Use Retry local save to recover your current change before finishing.' and retry.is_enabled(), {'hint':hint(page)})
    check('Failed candidate retains exact clock/rooms/departure and eight linked originals', candidate['finished']['clock'] == json.loads(before['local'][CLOCK]) and candidate['finished']['rooms'] == json.loads(before['local'][ROOMS]) and candidate['finished']['departure'] == json.loads(before['local'][FLOW])['departure'] and len(candidate['finished']['photos']) == 8)
    page.wait_for_timeout(1200)
    page.evaluate('window.__failCandidate = false')
    retry.click()
    page.get_by_role('heading', name='Your cleaning summary', exact=True).wait_for()
    writes = page.evaluate('window.__candidateWrites')
    check('Retry local save writes exact original candidate once without recomputing timestamp', len(writes) == 2 and writes[0]['failed'] and not writes[1]['failed'] and writes[0]['serialized'] == writes[1]['serialized'] and stored(page) == candidate and page.url.endswith('/clean/job/summary'), {'candidate_writes':len(writes), 'endedAt':stored(page)['finished']['endedAt'], 'candidate_sha256':hashlib.sha256(writes[0]['serialized'].encode()).hexdigest()})
    check('Recovered finish leaves original IndexedDB metadata and Blobs unchanged', page.evaluate(SNAPSHOT)['metadata'] == before['metadata'] and page.evaluate(SNAPSHOT)['originals'] == before['originals'])
    saved = page.evaluate(SNAPSHOT)
    page.reload(wait_until='networkidle')
    check('Recovered immutable summary reload is exact and still honest about notification', page.evaluate(SNAPSHOT) == saved and page.get_by_role('heading', name='Your cleaning summary', exact=True).is_visible() and 'No RoyalSTR submission or management notification was sent.' in page.locator('#main-content').inner_text())


def stop_server(server):
    if server is not None:
        server.terminate()
        try:
            server.wait(timeout=7)
        except subprocess.TimeoutExpired:
            server.kill()
            server.wait(timeout=7)
        RESULTS['cleanup']['owned_server_stopped'] = server.poll() is not None


def main():
    global CASE
    server = None
    started = time.monotonic()
    contexts_closed = 0
    browser_closed = False
    baseline = None
    try:
        baseline = build_hashes()
        RESULTS['build_hashes_before'] = baseline
        RESULTS['fixture_png_sha256'] = hashlib.sha256(PNG.read_bytes()).hexdigest()
        with socket.socket() as probe:
            probe.bind(('127.0.0.1', 3117))
        with tempfile.TemporaryDirectory(prefix='royalclean-practice-finish-', dir='/tmp') as temporary:
            directory = Path(temporary)
            fixtures = make_fixtures(directory)
            prepare = directory / 'prepare.mjs'
            prepare.write_text(PREPARE + '\n')
            subprocess.run(['node', str(prepare), str(directory)], cwd=ROOT, check=True, capture_output=True, text=True)
            fixtures = json.loads((directory / 'prepared.json').read_text())
            RESULTS['fixture_generation'] = 'AST-extracted GENERATOR and make_fixtures strictly compile real factories to owned /tmp only; same compiled turnover factory creates zero-departure/missing-count initial variants; no-clock variant omits only clock key.'
            server_log = directory / 'server.log'
            with server_log.open('w+') as log:
                server = subprocess.Popen(['node', 'serve.mjs'], cwd=ROOT, env={**os.environ, 'HOST':'127.0.0.1', 'PORT':'3117'}, stdout=log, stderr=subprocess.STDOUT)
                RESULTS['owned_server_pid'] = server.pid
                for _ in range(60):
                    if server.poll() is not None:
                        raise RuntimeError('Owned server exited: ' + server_log.read_text())
                    try:
                        urllib.request.urlopen(BASE + '/clean/', timeout=1).close()
                        break
                    except OSError:
                        time.sleep(.1)
                else:
                    raise RuntimeError('Loopback server startup timed out')
                try:
                    with sync_playwright() as playwright:
                        browser = playwright.chromium.launch(headless=True, args=['--no-sandbox', '--disable-background-networking'])
                        try:
                            RESULTS['browser'] = 'Headless Chromium ' + browser.version
                            cases = [('No practice clock', no_clock), ('Missing actual supply work', missing_work), ('Four UI final checks, cancel, accept and immutable summary', progress_cancel_accept), ('Exact failed finish-write recovery', failed_write_retry)]
                            for title, action in cases:
                                CASE = title
                                context = browser.new_context(viewport=RESULTS['viewport'], locale='en-CA', service_workers='block')
                                context.route('**/*', guard_network)
                                context.set_default_timeout(9000)
                                item = {'name':title, 'pass':False}
                                RESULTS['cases'].append(item)
                                try:
                                    action(context, fixtures)
                                    item['pass'] = True
                                except Exception as error:
                                    item['error'] = str(error)
                                    item['traceback'] = traceback.format_exc()
                                    print('CASE FAIL ' + title + ': ' + str(error), flush=True)
                                finally:
                                    context.close()
                                    contexts_closed += 1
                            CASE = 'Cross-case safety'
                            for name, field in [('No browser runtime errors', 'runtime_errors'), ('No browser console errors', 'console_errors'), ('No external app requests or blocked attempts', 'external_requests'), ('No live/provider requests or blocked attempts', 'provider_requests'), ('No HTTP asset errors', 'http_errors'), ('No failed app requests', 'request_failures')]:
                                check(name, not RESULTS[field], RESULTS[field])
                        finally:
                            browser.close()
                            browser_closed = True
                finally:
                    stop_server(server)
                    server = None
        RESULTS['cleanup']['temporary_directory_removed'] = not directory.exists()
    except Exception as error:
        RESULTS['harness_errors'].append({'error':str(error), 'traceback':traceback.format_exc()})
        print('HARNESS FAIL ' + str(error), flush=True)
    finally:
        stop_server(server)
        RESULTS['cleanup'].update({'fresh_contexts_closed':contexts_closed, 'browser_closed':browser_closed})
        if baseline is not None:
            CASE = 'Build integrity'
            RESULTS['build_hashes_after'] = build_hashes()
            RESULTS['checks'].append({'case':CASE, 'name':'Existing production dist unchanged byte-for-byte', 'pass':RESULTS['build_hashes_after'] == baseline})
        RESULTS['duration_seconds'] = round(time.monotonic() - started, 2)
        RESULTS['checks_passed'] = sum(item['pass'] for item in RESULTS['checks'])
        RESULTS['checks_total'] = len(RESULTS['checks'])
        RESULTS['cases_passed'] = sum(item['pass'] for item in RESULTS['cases'])
        RESULTS['cases_total'] = len(RESULTS['cases'])
        RESULTS['pass'] = RESULTS['cases_total'] == 4 and RESULTS['cases_passed'] == 4 and not RESULTS['harness_errors'] and all(item['pass'] for item in RESULTS['checks']) and all(not RESULTS[field] for field in ['runtime_errors','console_errors','external_requests','provider_requests','http_errors','request_failures']) and browser_closed and contexts_closed == 4 and RESULTS['cleanup'].get('owned_server_stopped', False) and RESULTS['cleanup'].get('temporary_directory_removed', False)
        OUTPUT.parent.mkdir(parents=True, exist_ok=True)
        OUTPUT.write_text(json.dumps(RESULTS, indent=2) + '\n')
    print(json.dumps({key:RESULTS[key] for key in ['pass','cases_passed','cases_total','checks_passed','checks_total','duration_seconds','cleanup']}, indent=2))
    return 0 if RESULTS['pass'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
