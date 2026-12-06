// Bounded offline mocks/source checks only. No browser, live auth, gateway writes or deployment.
// Retired launcher-client contracts below are historical isolation coverage, NOT an exposed UI flow.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { transform } from 'esbuild';
import { createElement, Fragment } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const read = file => readFile(new URL(`../${file}`, import.meta.url), 'utf8');
const [helperSource, portalSource, detailSource, internalSource, workflowSource, opsSource, cleanerSource] = await Promise.all([
  'src/internal/adminTestLaunchClient.ts', 'src/internal/InternalTestingPortal.tsx',
  'src/manager/ManagerCleanDetail.tsx', 'src/internal/internalClient.ts',
  'src/cleaner/NativeCleanerWorkflow.tsx', 'src/manager/OpsManagerPortal.tsx',
  'src/cleaner/OpsCleanerPortal.tsx',
].map(read));
async function compile(source, loader = 'ts') {
  return (await transform(source.replace(/^import[^\n]*\n/gm, ''), { loader, format: 'cjs', jsxFactory: 'h', jsxFragment: 'Fragment' })).code;
}
function evaluate(code, bindings) {
  const module = { exports: {} };
  return new Function('module', 'exports', ...Object.keys(bindings), `${code}\nreturn module.exports;`)(module, module.exports, ...Object.values(bindings));
}
const internal = evaluate(await compile(internalSource), {});
const helperCode = await compile(helperSource);
const helper = (configured = { ok: false, error: 'No configured client' }) => evaluate(helperCode, {
  getExplicitOpsClient: () => configured,
  validateInternalSession: internal.validateInternalSession,
  INTERNAL_NAMESPACE: internal.INTERNAL_NAMESPACE,
  localStorage: storage,
});
const storage = { values: new Map(), setItem(key, value) { this.values.set(key, value); }, getItem(key) { return this.values.get(key) ?? null; } };
const api = helper();
const JOB = '00000000-0000-4000-8000-000000000001';
const OTHER = '00000000-0000-4000-8000-000000000002';
const ADMIN = '00000000-0000-4000-8000-000000000003';
const CLEANER = '00000000-0000-4000-8000-000000000004';
const PROPERTY = '00000000-0000-4000-8000-000000000005';
const INVITE = 'f'.repeat(64);
const bootstrap = () => ({ session: { id: OTHER, token: 'a'.repeat(43), job_id: JOB, cleaner_id: CLEANER, property_id: PROPERTY }, clock: { checked_in_at: null, checked_out_at: null } });
const fragment = (session = bootstrap().session) => `#test=${Buffer.from(JSON.stringify(session)).toString('base64url')}`;
function nativeClient(options = {}) {
  const calls = []; let reads = 0;
  return { calls, auth: { async getUser() { calls.push('getUser'); reads++; return { data: { user: options.unsigned ? null : { id: reads > 1 && options.changed ? OTHER : ADMIN } }, error: options.authError ? Error('not verified') : null }; } }, functions: { async invoke(name, optionsArg) { calls.push({ name, ...optionsArg }); if (options.throws) throw Error('Network unavailable'); return { data: options.result ?? bootstrap(), error: options.error ?? null }; } } };
}

test('historical client job parser accepts one UUID and leaves an absent query empty', () => {
  assert.equal(api.readAdminTestJobId(''), null);
  assert.equal(api.readAdminTestJobId(`?job=${JOB}`), JOB);
  assert.equal(api.readAdminTestJobId(`?job=${JOB}&view=home`), JOB);
});

test('empty, malformed, encoded junk and duplicate job parameters fail closed', () => {
  for (const search of ['?job=', '?job=null', '?job=%20' + JOB, '?job=' + JOB + '%2F', `?job=${JOB}&job=${JOB}`, '?job=not-a-uuid']) assert.throws(() => api.readAdminTestJobId(search));
});

test('isolated historical launch uses only the native authenticated function invocation and preserves admin UID', async () => {
  const client = nativeClient();
  assert.deepEqual(await api.launchAdminTestJob(JOB, client), bootstrap());
  assert.deepEqual(client.calls, ['getUser', { name: 'tenouttaten-internal', body: { action: 'admin_open_job', job_id: JOB } }, 'getUser']);
});

test('optional historical client uses the already-configured OPS client, not a new auth identity', async () => {
  const client = nativeClient();
  assert.deepEqual(await helper({ ok: true, value: client }).launchAdminTestJob(JOB), bootstrap());
  await assert.rejects(() => api.launchAdminTestJob(JOB), /No configured client/);
});

test('invalid job and missing or unverifiable existing admin never invoke the gateway', async () => {
  const invalid = nativeClient();
  await assert.rejects(() => api.launchAdminTestJob('wrong', invalid));
  assert.deepEqual(invalid.calls, []);
  for (const options of [{ unsigned: true }, { authError: true }]) {
    const client = nativeClient(options);
    await assert.rejects(() => api.launchAdminTestJob(JOB, client), /existing administrator session/);
    assert.deepEqual(client.calls, ['getUser']);
  }
});

test('changed admin identity rejects the returned capability', async () => {
  const client = nativeClient({ changed: true });
  await assert.rejects(() => api.launchAdminTestJob(JOB, client), /administrator session changed/);
  assert.equal(client.calls.length, 3);
});

test('server refusals and network errors do not retry or create an invitation/job', async () => {
  for (const options of [{ error: Error('denied') }, { throws: true }]) {
    const client = nativeClient(options);
    await assert.rejects(() => api.launchAdminTestJob(JOB, client));
    assert.equal(client.calls.filter(call => typeof call === 'object').length, 1);
  }
  assert.doesNotMatch(helperSource, /bootstrapInternal|readInternalInvite|\.rpc\(|\.from\(/);
});

test('response matches the exact job and requires valid dynamic IDs and a 43-character non-JWT capability', () => {
  for (const key of ['job_id', 'cleaner_id', 'property_id', 'id']) {
    const result = bootstrap(); result.session[key] = key === 'job_id' ? ADMIN : 'bad-id';
    assert.throws(() => api.validateAdminTestBootstrap(result, JOB));
  }
  for (const token of ['a'.repeat(42), 'a'.repeat(44), 'a'.repeat(42) + '.', 'header.payload.signature']) {
    const result = bootstrap(); result.session.token = token;
    assert.throws(() => api.validateAdminTestBootstrap(result, JOB));
  }
});

test('actual optional null clock is valid; malformed or reversed clocks are refused', () => {
  assert.deepEqual(api.validateAdminTestBootstrap(bootstrap(), JOB).clock, bootstrap().clock);
  for (const clock of [undefined, {}, { checked_in_at: 'bad', checked_out_at: null }, { checked_in_at: null, checked_out_at: '2026-12-06T08:00:00Z' }, { checked_in_at: '2026-12-06T09:00:00Z', checked_out_at: '2026-12-06T08:00:00Z' }]) assert.throws(() => api.validateAdminTestBootstrap({ ...bootstrap(), clock }, JOB));
});

test('extra server fields are not returned or persisted as auth material', () => {
  const result = bootstrap(); result.jwt = 'never retain'; result.session.access_token = 'never retain'; result.clock.extra = 'never retain';
  assert.deepEqual(api.validateAdminTestBootstrap(result, JOB), bootstrap());
});

test('historical admin session persistence is exact-job scoped and leaves generic invitation and real auth untouched', () => {
  storage.values.clear();
  const prefix = internal.INTERNAL_NAMESPACE;
  for (const key of [`${prefix}.invite`, `${prefix}.session`, 'royalclean.ops.auth.v1']) storage.values.set(key, `preserved:${key}`);
  api.persistAdminTestSession(JOB, bootstrap().session);
  assert.equal(storage.values.size, 4);
  assert.deepEqual(JSON.parse(storage.getItem(`${prefix}.admin.job:${JOB}`)), bootstrap().session);
  for (const key of [`${prefix}.invite`, `${prefix}.session`, 'royalclean.ops.auth.v1']) assert.equal(storage.getItem(key), `preserved:${key}`);
  assert.throws(() => api.persistAdminTestSession(OTHER, bootstrap().session));
  assert.equal(storage.values.size, 4);
});

test('backend-authorized dynamic cleaner and property IDs are accepted without fixed response pinning', async () => {
  const result = bootstrap(); result.session.cleaner_id = ADMIN; result.session.property_id = OTHER;
  assert.deepEqual(api.validateAdminTestBootstrap(result, JOB), result);
  assert.deepEqual(await api.launchAdminTestJob(JOB, nativeClient({ result })), result);
  assert.doesNotMatch(helperSource + detailSource, /ADMIN_TEST_(?:CLEANER|PROPERTY)_ID|21a2b118-e252-4e7d-9ab0-a016c06b8d94|c043746f-bde8-459b-b8b4-060c7d452a9d/);
});

test('historical base64url parser round-trips exactly five session fields and preserves legacy invitation detection', () => {
  assert.deepEqual(api.readSharedTestSession(fragment()), bootstrap().session);
  assert.equal(api.readSharedTestSession(''), null);
  assert.equal(api.readSharedTestSession('#' + INVITE), null);
  for (const hash of ['#test', '#test=', '#testing=abc', fragment() + '=', fragment() + '&test=abc', '#test=%61', '#test=abc', '#test=' + 'a'.repeat(2049)]) assert.throws(() => api.readSharedTestSession(hash));
});

test('historical shared fragment rejects JWTs, extra fields, invalid UUIDs, arrays and missing fields', () => {
  const variants = [null, [], { ...bootstrap().session, token: 'header.payload.signature' }, { ...bootstrap().session, token: 'a'.repeat(42) }, { ...bootstrap().session, property_id: 'bad' }, { ...bootstrap().session, access_token: 'not allowed' }, { ...bootstrap().session, job_id: undefined }];
  for (const value of variants) assert.throws(() => api.readSharedTestSession(fragment(value)));
});

test('isolated historical resume uses only the transport capability and accepts the actual optional clock', async () => {
  const calls = [], result = bootstrap(); result.clock.checked_in_at = '2026-12-06T09:00:00Z';
  const transport = { async request(...args) { calls.push(args); return result; } };
  assert.deepEqual(await api.resumeSharedTestJob(transport, bootstrap().session), result);
  assert.deepEqual(calls, [['resume_job', {}, bootstrap().session.token]]);
});

test('historical resume rejects changed returned scope, invalid clock and revoked capability without fallback', async () => {
  for (const key of ['id', 'token', 'job_id', 'cleaner_id', 'property_id']) {
    const result = bootstrap(); result.session[key] = key === 'token' ? 'b'.repeat(43) : ADMIN;
    await assert.rejects(() => api.resumeSharedTestJob({ request: async () => result }, bootstrap().session));
  }
  await assert.rejects(() => api.resumeSharedTestJob({ request: async () => ({ ...bootstrap(), clock: {} }) }, bootstrap().session));
  let count = 0;
  await assert.rejects(() => api.resumeSharedTestJob({ async request() { count++; throw Error('revoked'); } }, bootstrap().session), /revoked/);
  assert.equal(count, 1);
});

test('historical share URL requires exact persisted runtime and never overwrites a generic invite', () => {
  storage.values.clear(); storage.setItem(`${internal.INTERNAL_NAMESPACE}.invite`, 'preserved');
  assert.throws(() => api.cleanerTestShareUrl(JOB, bootstrap().session, 'https://example.test'));
  api.persistAdminTestSession(JOB, bootstrap().session);
  const before = [...storage.values], url = api.cleanerTestShareUrl(JOB, bootstrap().session, 'https://example.test');
  assert.equal(url, `https://example.test/clean/try${fragment()}`);
  assert.deepEqual(api.readSharedTestSession(new URL(url).hash), bootstrap().session);
  assert.equal(new URL(url).search, ''); assert.deepEqual([...storage.values], before);
  assert.throws(() => api.cleanerTestShareUrl(OTHER, bootstrap().session, 'https://example.test'));
  assert.throws(() => api.cleanerTestShareUrl(JOB, { ...bootstrap().session, cleaner_id: ADMIN }, 'https://example.test'));
  assert.throws(() => api.cleanerTestShareUrl(JOB, bootstrap().session, 'https://example.test/path'));
});

const captureNames = ['bootstrapAgain', 'acceptBootstrap', 'runtimeRef', 'bootPromise', 'workflowGuard', 'analyzerGuard', 'managerGuard', 'detailGuard', 'guard', 'probe', 'copyInvite', 'openManager', 'navigateManager'];
const portalCode = await compile(portalSource.replace('  return <div className="internal-testing-portal">', `  capture({ ${captureNames.join(', ')} });\n  return <div className="internal-testing-portal">`), 'tsx');
const stateNames = [...portalSource.matchAll(/\[(\w+),\s*set\w+\]\s*=\s*useState/g)].map(match => match[1]);
function fixture(options = {}) {
  const refs = [], memos = [], states = [], effects = [], calls = [], returns = [];
  let stateIndex, refIndex, memoIndex, captured, tree;
  const stub = ({ children }) => createElement('div', null, children);
  const bindings = {
    h: createElement, Fragment,
    useMemo(fn) { const index = memoIndex++; return memos[index] ??= fn(); },
    useCallback: fn => fn,
    useRef(value) { const index = refIndex++; return refs[index] ??= { current: value }; },
    useState(initial) { const index = stateIndex++, name = stateNames[index]; if (!(index in states)) states[index] = Object.hasOwn(options, name) ? options[name] : typeof initial === 'function' ? initial() : initial; return [states[index], next => { states[index] = typeof next === 'function' ? next(states[index]) : next; }]; },
    useEffect(fn) { effects.push(fn); },
    window: { location: { search: '', hash: '#' + INVITE, origin: 'https://example.test' }, addEventListener() {}, removeEventListener() {}, confirm: () => false },
    navigator: { clipboard: { async writeText(url) { calls.push(['clipboard', url]); } } },
    localStorage: { getItem: () => null, setItem() {} },
    createInternalTransport: () => ({ request() { throw Error('No live transport operation is allowed.'); } }),
    readInternalInvite: () => { calls.push(['read-invite']); return { linkKey: INVITE, session: options.inviteSession ?? null }; },
    bootstrapInternal: async (_transport, linkKey, session) => { calls.push(['bootstrap-invite', linkKey, session]); if (options.bootFailure) throw Error('Invitation refused'); return options.result ?? bootstrap(); },
    persistInternalSession: (linkKey, session) => calls.push(['persist-invite', linkKey, session]),
    internalShareUrl: key => `https://example.test/clean/try#${key}`,
    createInternalSdkFacade: () => ({}), createProductionAnalyzerClient: () => ({}), createInternalManagerAdapter: () => ({}),
    INTERNAL_NAMESPACE: internal.INTERNAL_NAMESPACE, INTERNAL_SMS_BODY: internal.INTERNAL_SMS_BODY, InternalHttpError: internal.InternalHttpError,
    BrandWordmark: stub, CleaningApplications: ({ production }) => createElement('div', null, production.message), NativeCleanerWorkflow: stub,
    AnalyzerPreview: stub, ManagerWorkspace: stub, ManagerCleanDetail: stub, ArrowLeftIcon: stub,
    capture: value => { captured = value; },
  };
  const Portal = evaluate(portalCode, bindings).default;
  const render = () => { stateIndex = refIndex = memoIndex = 0; effects.length = 0; tree = Portal({ navigate: path => returns.push(path) }); return tree; };
  render();
  return { calls, effects, returns, render, html: () => renderToStaticMarkup(tree), ui: () => captured, state: name => states[stateNames.indexOf(name)], boot: () => effects.find(fn => fn.toString().includes('bootPromise.current')) };
}
async function settle(f) { await f.ui().bootPromise.current?.catch(() => {}); await Promise.resolve(); await Promise.resolve(); }
const runtime = () => ({ session: bootstrap().session, sdk: {}, analyzer: {}, manager: {} });

test('legacy StrictMode boot reuses one invitation bootstrap and persists only invitation state', async () => {
  const f = fixture(); const boot = f.boot(), cleanup = boot(); cleanup(); boot(); await settle(f); f.render();
  assert.deepEqual(f.calls.filter(([action]) => action === 'bootstrap-invite'), [['bootstrap-invite', INVITE, null]]);
  assert.deepEqual(f.calls.filter(([action]) => action === 'persist-invite'), [['persist-invite', INVITE, bootstrap().session]]);
  assert.equal(f.state('runtime').session.job_id, JOB);
  assert.match(f.html(), /separate server job at The Seton Social/);
});

test('legacy failed bootstrap exposes a manual invitation retry and no launcher action', async () => {
  const f = fixture({ bootFailure: true }); f.boot()(); await settle(f); f.render();
  assert.equal(f.state('runtime'), null); assert.match(f.state('error'), /Invitation refused/);
  assert.match(f.html(), /Retry internal session/); await f.ui().bootstrapAgain();
  assert.equal(f.calls.filter(([action]) => action === 'bootstrap-invite').length, 2);
  assert.ok(f.calls.every(([action]) => ['read-invite', 'bootstrap-invite'].includes(action)));
});

test('legacy refresh retains the mounted runtime and drafts while refreshing the actual optional clock', async () => {
  const current = runtime(), f = fixture({ runtime: current, loading: false });
  await f.ui().bootstrapAgain();
  assert.equal(f.state('runtime'), current); assert.equal(f.ui().runtimeRef.current, current);
  assert.deepEqual(f.calls.filter(([action]) => action === 'bootstrap-invite'), [['bootstrap-invite', INVITE, current.session]]);
  assert.deepEqual(f.state('clock'), bootstrap().clock);
  assert.match(f.state('notice'), /No job submission or SMS was repeated/);
});

test('legacy invitation controls retain the complete invite, manager workspace and explicit fresh-test action', async () => {
  const f = fixture({ loading: false, newTestAvailable: true }); f.boot()(); await settle(f); f.render();
  assert.match(f.html(), /Manager dashboard/); assert.match(f.html(), /Copy test invite/);
  assert.match(f.html(), /New test · keep previous report/); await f.ui().copyInvite();
  assert.deepEqual(f.calls.at(-1), ['clipboard', `https://example.test/clean/try#${INVITE}`]);
  assert.doesNotMatch(f.html(), /Open as cleaner|Copy cleaner test link|Back to Manager Dashboard/);
});

test('legacy all-six-app runtime retains the real Analyzer, native workflow and optional test clock', () => {
  const f = fixture({ runtime: runtime(), loading: false });
  assert.match(f.html(), /All six applications are available now/);
  assert.match(f.html(), /Optional test clock/);
  assert.match(portalSource, /<NativeCleanerWorkflow[^\n]*client=\{runtime\.sdk\}[^\n]*internalTesting/);
  assert.match(portalSource, /createProductionAnalyzerClient\(\{ client: sdk, jobId: result\.session\.job_id, cleanerId: result\.session\.cleaner_id \}\)/);
  assert.match(portalSource, /requestFreshLocation\(\), fresh = validateFreshLocation\(gps\)/);
  assert.match(portalSource, /transport\.request<\{ clock: InternalClock \}>\('clock', \{ kind, lat: fresh\.value\.latitude/);
  assert.match(workflowSource, /internalTesting \? null : await requestFreshLocation\(\)/);
});

test('legacy child unsaved guards and bounded manager navigation remain intact', () => {
  const f = fixture({ runtime: runtime(), loading: false });
  for (const key of ['workflowGuard', 'analyzerGuard', 'managerGuard', 'detailGuard']) {
    let called = false; f.ui()[key].current = Object.assign(() => { called = true; return false; }, { hasUnsavedChanges: () => true });
    assert.equal(f.ui().probe(), true); assert.equal(f.ui().guard(), false); assert.equal(called, true);
    f.ui().openManager(); assert.equal(f.state('view'), 'home'); f.ui()[key].current = null;
  }
  f.ui().openManager(JOB); assert.equal(f.state('view'), 'manager');
  assert.equal(f.state('managerPath'), `/clean/manager/jobs/${JOB}`);
  f.ui().navigateManager('/clean/ops'); assert.match(f.state('error'), /Production administration is separate/);
  assert.equal(f.state('managerPath'), `/clean/manager/jobs/${JOB}`);
  assert.match(portalSource, /window\.addEventListener\('beforeunload', beforeUnload\)/);
  assert.match(portalSource, /onFinished=\{\(\) => \{ setNewTestAvailable\(true\); openManager\(runtime\.session\.job_id\); \}\}/);
});

test('unmounted legacy bootstrap cannot persist or mount a late returned capability', async () => {
  const f = fixture(), cleanup = f.boot()(); cleanup(); await settle(f);
  assert.equal(f.state('runtime'), null);
  assert.deepEqual(f.calls, [['read-invite'], ['bootstrap-invite', INVITE, null]]);
});

test('legacy portal has no administrator launcher import, query-job mode or rejected test-share branch', () => {
  assert.doesNotMatch(portalSource, /adminTestLaunchClient|admin_open_job|launchAdminTestJob|adminMode|shareMode|scopedJobMode|#test|Copy cleaner test link|copyCleanerTestLink|readSharedTestSession|URLSearchParams/);
  assert.match(portalSource, /readInternalInvite\(\)/);
  assert.match(portalSource, /persistInternalSession\(linkKeyRef\.current, result\.session\)/);
});

test('normal manager has no Open as cleaner or special launcher and keeps authenticated native admin-as-self work', () => {
  assert.doesNotMatch(detailSource + opsSource + cleanerSource, /Open as cleaner|adminTestLaunchClient|admin_open_job|launchAdminTestJob|InternalTestingPortal|\/clean\/try|Copy cleaner test link/);
  assert.match(detailSource, />Open cleaning job<\/button>/);
  assert.match(detailSource, /navigate\(`\/clean\/ops\/work\/\$\{encodeURIComponent\(job\.id\)\}`\)/);
  assert.match(opsSource, /readOpsManagerIdentity\(api\)/);
  assert.match(opsSource, /<OpsCleanerPortal[^>]*administrator selectedJobId=\{selectedJobId\}/);
  assert.match(cleanerSource, /jobId = current\.job\.id, cleanerId = current\.identity\.id/);
  assert.match(cleanerSource, /cleanerId=\{current\.identity\.id\}/);
  assert.match(cleanerSource, /Acting as administrator/);
});

test('no auth identity changes, credentials, JWT plumbing or hardcoded selected job were introduced in legacy portal or historical client', () => {
  const isolated = helperSource + portalSource;
  assert.doesNotMatch(isolated + detailSource, /auth\.(?:setSession|signIn|signOut)|createClient\(|signInAs|service_role|service_password|private.window|window\.open\(/i);
  assert.doesNotMatch(isolated, /access_token|refresh_token|console\.(?:log|warn|error)|[?&](?:token|session_token)=/);
  assert.doesNotMatch(isolated + detailSource, /db00ffa9-9112-40f0-9260-fd3ac1c3222e/);
});
