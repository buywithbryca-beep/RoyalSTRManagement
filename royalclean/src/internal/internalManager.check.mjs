import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const root = fileURLToPath(new URL('../../', import.meta.url));
const temp = await mkdtemp(join(tmpdir(), 'internal-manager-'));
after(() => rm(temp, { recursive: true, force: true }));
const require = createRequire(join(root, 'package.json'));
await require('esbuild').build({ entryPoints: [join(root, 'src/internal/internalManagerAdapter.ts'), join(root, 'src/manager/opsMapping.ts'), join(root, 'src/manager/opsReadTypes.ts')], outdir: temp, bundle: true, platform: 'node', format: 'esm', outExtension: { '.js': '.mjs' }, logLevel: 'silent' });
const adapter = await import(pathToFileURL(join(temp, 'internal/internalManagerAdapter.mjs')));
const mapping = await import(pathToFileURL(join(temp, 'manager/opsMapping.mjs')));
const { OPS_READ_SCHEMA } = await import(pathToFileURL(join(temp, 'manager/opsReadTypes.mjs')));
await require('esbuild').build({ entryPoints: [join(root, 'supabase/functions/tenouttaten-internal/manager.ts')], outfile: join(temp, 'manager-actions.mjs'), bundle: true, platform: 'node', format: 'esm', logLevel: 'silent' });
const { createManagerActions } = await import(pathToFileURL(join(temp, 'manager-actions.mjs')));
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const T = '2026-12-06T07:00:00.000Z', END = '2026-12-06T08:00:00.000Z';
const session = { id: id(9), job_id: id(3), cleaner_id: id(1), property_id: id(2), token: 'capability-not-a-jwt'.repeat(3) };
function row(table, patch) { return Object.fromEntries(Object.entries(OPS_READ_SCHEMA[table]).map(([field, type]) => [field, Object.hasOwn(patch, field) ? patch[field] : type.endsWith('?') ? null : type === 'id' ? id(99) : type === 'bool' ? false : type === 'int' || type === 'number' ? 0 : type === 'time' ? T : type === 'money' ? '0.00' : ''])); }
function fixture() {
  const rows = Object.fromEntries(Object.keys(OPS_READ_SCHEMA).map(table => [table, []]));
  rows.profiles = [row('profiles', { id: id(1), role: 'cleaner', full_name: 'Actual test fixture', active: true, is_test: false })];
  rows.properties = [row('properties', { id: id(2), name: 'Seton fixture', timezone: 'America/Edmonton', checkin_radius_m: 100 })];
  rows.jobs = [row('jobs', { id: id(3), property_id: id(2), cleaner_id: id(1), status: 'awaiting_qc', scheduled_start: T, scheduled_end: END, checked_out_at: END, submitted_at: END, external_source: 'seed', external_id: id(9), updated_at: END, checkin_verification: 'not_checked', checkout_verification: 'not_checked', offer_status: 'accepted', pay_type: 'flat', payment_status: 'unpaid' })];
  rows.app_settings = [{ id: 1, late_grace_min: 15, max_gps_accuracy_m: 150 }];
  return { rows, internal_sessions: [{ job_id: id(3), checked_in_at: null, checked_out_at: null, review_notes: [] }], analyzer_reports: [], analyzer_media: [], assessments: [], captures: [] };
}
async function project(data) { const decoded = adapter.decodeInternalManagerData(data, session); return adapter.decorateInternalManagerSnapshot(await mapping.mapOpsSnapshot(mapping.createOpsGraph(decoded.rows, decoded.internalJobIds), id(1), T, null, async () => { throw Error('No fake reference'); }), decoded, true); }
test('native missing-checkin validation exemption applies only to positively mapped internal IDs', async () => {
  const data = fixture(); assert.throws(() => mapping.createOpsGraph(data.rows), /timestamp relationship/);
  assert.doesNotThrow(() => mapping.createOpsGraph(data.rows, new Set([id(3)])));
  data.rows.jobs[0].external_source = 'hospitable'; assert.throws(() => mapping.createOpsGraph(data.rows, new Set([id(3)])), /timestamp relationship/);
});
test('submission without optional clock remains reviewable; no attendance or duration is fabricated', async () => {
  const snapshot = await project(fixture()), job = snapshot.jobs[0];
  assert.equal(job.attendance, null); assert.equal(job.canReview, true); assert.equal(job.recordedAttendance.checkin.serverTimestamp, null);
  assert.equal(job.recordedAttendance.checkout.serverTimestamp, null); assert.equal(snapshot.internalTesting, true); assert.equal(snapshot.capabilities.assignments, 'unsupported');
});
test('actual session clock duration and GPS are projected, not native submission fallback or geofence verification', async () => {
  const data = fixture(); Object.assign(data.internal_sessions[0], { checked_in_at: T, checked_out_at: END, checkin_lat: 51, checkin_lng: -114, checkin_accuracy_m: 12, checkin_gps_captured_at: T });
  const job = (await project(data)).jobs[0]; assert.equal(job.attendance.durationSeconds, 3600); assert.equal(job.attendance.verified, false); assert.equal(job.recordedAttendance.checkin.latitude, 51); assert.equal(job.recordedAttendance.checkin.verification, 'not_checked'); assert.equal(job.recordedAttendance.checkout.latitude, null);
});
test('shared read rejects unrelated job, notification or invalid GPS rather than returning fabricated empty data', () => {
  let data = fixture(); data.internal_sessions[0].job_id = id(300); assert.throws(() => adapter.decodeInternalManagerData(data, session));
  data = fixture(); data.rows.notifications.push(row('notifications', { id: id(55), recipient_id: id(1) })); assert.throws(() => adapter.decodeInternalManagerData(data, session), /business scope/);
  data = fixture(); data.internal_sessions[0].checkin_lat = 91; assert.throws(() => adapter.decodeInternalManagerData(data, session), /GPS latitude/);
});
test('actual preserved session QC notes reflect current job status and no clock prerequisite', async () => {
  const data = fixture(); data.internal_sessions[0].review_notes = [{ at: T, decision: 'corrections', note: 'Actual correction fixture' }]; data.rows.jobs[0].status = 'corrections_required';
  const job = (await project(data)).jobs[0]; assert.equal(job.review.note, 'Actual correction fixture'); assert.equal(job.reviewHistory.length, 1); assert.equal(job.canReview, false);
});
test('admin merge retains ordinary business jobs while only replacing positively scoped internal rows', () => {
  const data = fixture(), decoded = adapter.decodeInternalManagerData(data), native = structuredClone(data.rows);
  native.jobs.push({ ...native.jobs[0], id: id(300), external_source: 'hospitable', checked_in_at: T });
  const merged = adapter.mergeInternalManagerRows(native, decoded); assert.equal(merged.jobs.length, 2); assert.equal(merged.jobs.find(job => job.id === id(300)).external_source, 'hospitable');
});
test('no internal links is an empty admin projection, merged before business settings validation', () => {
  const data = fixture();
  for (const key of Object.keys(data.rows)) data.rows[key] = [];
  data.internal_sessions = [];
  const decoded = adapter.decodeInternalManagerData(data);
  assert.equal(decoded.internalJobIds.size, 0);
  assert.doesNotThrow(() => mapping.createOpsGraph(adapter.mergeInternalManagerRows(fixture().rows, decoded), new Set([id(3)])));
  assert.throws(() => adapter.decodeInternalManagerData(data, session), /invitation scope/);
});
test('actual Analyzer request media stay separate from issue photo associations and retain server receipt', async () => {
  const data = fixture(), request = id(20), capture = id(21);
  data.analyzer_reports.push({ id: request, job_id: id(3), cleaner_id: id(1), property_id: id(2), state: 'submitted', job_section_id: null, room_label: 'Kitchen', note: 'Stored observation', analysis: { finding: 'Stored analysis' }, cleaner_view: { summary: 'Stored summary' }, final: { description: 'Stored final' }, analysis_model: 'recorded-model', analysis_attempts: 1, analyzed_at: T, submitted_at: END, created_at: T, updated_at: END, observation_id: null, issue_id: null, receipt: { request_id: request, state: 'submitted' } });
  data.analyzer_media.push({ capture_id: capture, request_id: request, kind: 'photo', storage_path: `cleaning/${id(3)}/${id(1)}/${request}/${capture}.jpg`, size_bytes: 8, created_at: T });
  const decoded = adapter.decodeInternalManagerData(data, session), job = (await project(data)).jobs[0];
  assert.equal(decoded.media[0].bucket, 'rs-media'); assert.equal(decoded.media[0].key, `analyzer:${request}`); assert.equal(job.issues.length, 0); assert.equal(job.actualAnalyzerReports[0].receipt.state, 'submitted'); assert.equal(job.evidenceCount, 1);
});
test('private byte reader refuses HTML and mismatched actual byte sizes', async () => {
  const original = globalThis.fetch, pointer = { id: 'media', jobId: id(3), scope: 'room', key: id(3), bucket: 'rs-media', path: 'cleaning/a/file', caption: '', createdAt: T };
  try { globalThis.fetch = async () => new Response('<html>not image</html>'); await assert.rejects(() => adapter.fetchInternalManagerMedia(pointer, 'https://fixture.invalid', new AbortController().signal, 1024), /media bytes/);
    globalThis.fetch = async () => new Response(new Uint8Array([137,80,78,71,13,10,26,10])); await assert.rejects(() => adapter.fetchInternalManagerMedia({ ...pointer, expectedBytes: 99 }, 'https://fixture.invalid', new AbortController().signal, 1024), /actual size/);
  } finally { globalThis.fetch = original; }
});
test('adapter uses direct gateway reads across devices and exact CAS corrections wire; no local report cache', async () => {
  const data = fixture(), calls = [], transport = { async request(action, fields, token) { calls.push({ action, fields, token }); if (action === 'manager_snapshot') return { data: structuredClone(data), error: null }; if (action === 'manager_review') { data.rows.jobs[0].status = 'corrections_required'; return { data: { ok: true, job_id: id(3), status: 'corrections_required', updated_at: END }, error: null }; } throw Error(action); } };
  const client = adapter.createInternalManagerAdapter(transport, session);
  assert.equal((await client.getSnapshot()).ok, true); assert.equal((await client.getSnapshot()).ok, true);
  const result = await client.review({ jobId: id(3), status: 'changes_requested', note: 'Correction', expectedRevision: `ops-current:${END}` }); assert.equal(result.ok, true);
  const write = calls.find(call => call.action === 'manager_review'); assert.deepEqual(write.fields, { job_id: id(3), expected_updated_at: END, decision: 'corrections', note: 'Correction' }); assert.equal(write.token, session.token); assert.ok(calls.filter(call => call.action === 'manager_snapshot').length >= 4); assert.equal(client.management, undefined);
});
test('portal mounts native manager components, keeps all six apps and guards; normal admin reuses shared projection', async () => {
  const portal = await readFile(join(root, 'src/internal/InternalTestingPortal.tsx'), 'utf8'), gateway = await readFile(join(root, 'src/manager/opsGateway.ts'), 'utf8'), detail = await readFile(join(root, 'src/manager/ManagerCleanDetail.tsx'), 'utf8');
  assert.match(portal, /<ManagerWorkspace/); assert.match(portal, /<ManagerCleanDetail/); assert.doesNotMatch(portal, /InternalTestReport|savedSessions|history\.(pushState|replaceState)/); assert.match(portal, /CleaningApplications/); assert.match(portal, /workflowGuard, analyzerGuard, managerGuard, detailGuard/); assert.match(portal, /await requestFreshLocation\(\)/); assert.match(portal, /captured_at: new Date\(fresh.value.capturedAt\).toISOString\(\)/);
  assert.match(gateway, /admin_manager_snapshot/); assert.match(gateway, /decorateInternalManagerSnapshot\(snapshot, internal\)/); assert.match(gateway, /tenouttaten_manager_review/); assert.match(detail, /KDABRA Analyzer findings and receipts/); assert.doesNotMatch(await readFile(join(root, 'src/internal/internalManagerAdapter.ts'), 'utf8'), /localStorage|indexedDB|setSession|createClient/);
});

// Exercise the deployed projection itself, not a frontend fallback or swallowed 409.
function managerHarness({ links = [], profile = false, historical = false, failGuardAt = 0, linkError = null } = {}) {
  const tables = fixture().rows, queries = [], lookups = [], calls = [], signs = [];
  let guards = 0;
  tables.profiles = profile ? [{ ...tables.profiles[0], email: 'service@fixture.invalid', full_name: 'Actual test fixture' }] : [];
  tables.properties[0].default_template_id = id(4);
  tables.templates = [row('templates', { id: id(4), property_id: id(2), kind: 'cleaning', name: 'Seton' }), row('templates', { id: id(5), property_id: null, kind: 'cleaning', name: 'Every clean: before you leave' })].map(value => ({ ...value, archived_at: null }));
  tables.template_sections = [row('template_sections', { id: id(6), template_id: id(4) }), row('template_sections', { id: id(7), template_id: id(5) })];
  tables.tenouttaten_internal_links = links;
  tables.tenouttaten_internal_sessions = historical ? [{ id: id(9), link_id: id(8), job_id: id(3), expires_at: '2020-01-01T00:00:00Z', checked_in_at: null, checked_out_at: null, review_notes: [], created_at: T }] : [];
  function query(table, columns) {
    const filters = []; let start = 0, end = Infinity;
    queries.push({ table, columns, filters });
    const result = () => {
      const rows = (tables[table] ?? []).filter(value => filters.every(([op, key, expected]) => op === 'in' ? expected.includes(value[key]) : op === 'not' ? value[key] !== expected : value[key] === expected)).sort((a, b) => String(a.id).localeCompare(String(b.id)));
      return { data: structuredClone(rows.slice(start, end + 1)), count: rows.length, error: table === 'tenouttaten_internal_links' ? linkError : null };
    };
    const q = {
      eq(key, value) { filters.push(['eq', key, value]); return q; },
      is(key, value) { filters.push(['is', key, value]); return q; },
      not(key, operator, value) { assert.equal(operator, 'is'); filters.push(['not', key, value]); return q; },
      in(key, values) { filters.push(['in', key, values]); return q; },
      or() { assert.equal(table, 'reference_photos'); assert.equal(tables[table].length, 0); return q; },
      order() { return q; }, range(first, last) { start = first; end = last; return q; },
      limit(count) { end = count - 1; return q; }, abortSignal() { return q; },
      async maybeSingle() { const r = result(); return { ...r, data: r.data[0] ?? null }; },
      then(resolve, reject) { return Promise.resolve(result()).then(resolve, reject); },
    };
    return q;
  }
  const actions = createManagerActions({
    svc: { from: table => ({ select: columns => query(table, columns) }), storage: { from: bucket => ({
      async info(path) { const upload = tables.tenouttaten_internal_uploads?.find(value => value.bucket === bucket && value.path === path); return { data: upload ? { name: path, bucketId: bucket, size: upload.size_bytes, contentType: upload.content_type } : null, error: null }; },
      async createSignedUrl(path, ttl) { signs.push({ bucket, path, ttl }); return { data: { signedUrl: 'https://fixture.invalid/private-media' }, error: null }; },
    }) } },
    async one(table, columns, filters) { lookups.push({ table, filters }); return (tables[table] ?? []).find(value => Object.entries(filters).every(([key, expected]) => value[key] === expected)) ?? null; },
    async call(name, args) { calls.push({ name, args }); assert.equal(name, 'tenouttaten_internal_property_ok'); return true; },
    demand(ok, message, code, status) { if (!ok) throw Object.assign(new Error(message), { code, status }); },
    id: value => typeof value === 'string' && /^00000000-0000-4000-8000-\d{12}$/.test(value),
    dbError(error) { throw Object.assign(new Error('Database failure'), error); },
    currentHash() { throw Error('No current capability in the legacy admin path'); },
    async download() { throw Error('No reference download in this fixture'); },
    fields: { cleaner_analyzer_requests: 'id', cleaner_analyzer_media: 'capture_id', rs_observations: 'id', rs_captures: 'id' },
    propertyId: id(2), homeId: id(12), templateId: id(4), cleanerEmail: 'service@fixture.invalid', cleanerName: 'Actual test fixture',
  });
  async function guard() { guards++; if (guards === failGuardAt) throw Object.assign(new Error('Fresh authorization failed'), { code: 'SIGN_IN', status: 401 }); }
  return { actions, guard, queries, lookups, calls, signs, tables, get guards() { return guards; } };
}
const legacyLink = patch => ({ id: id(8), property_id: id(2), cleaner_id: null, active: false, expires_at: '2020-01-01T00:00:00Z', launch_kind: 'seton_invite', ...patch });
function assertEmptyProjection(result) {
  assert.equal(result.error, null);
  assert.deepEqual(Object.keys(result.data.rows).sort(), Object.keys(OPS_READ_SCHEMA).sort());
  for (const values of Object.values(result.data)) {
    if (Array.isArray(values)) assert.deepEqual(values, []);
    else for (const rows of Object.values(values)) assert.deepEqual(rows, []);
  }
}
test('legacy inactive unbound tombstone with deleted service profile returns the authenticated empty projection', async () => {
  const h = managerHarness({ links: [legacyLink()] });
  assertEmptyProjection(await h.actions.snapshot(null, h.guard));
  assert.equal(h.lookups.length, 0); assert.equal(h.calls.length, 0); assert.equal(h.guards, 3);
});
test('legacy active unbound invitation does not demand a service account or unrelated bound links', async () => {
  const h = managerHarness({ links: [legacyLink({ active: true }), legacyLink({ id: id(18), property_id: id(22), cleaner_id: id(1) }), legacyLink({ id: id(19), cleaner_id: id(1), launch_kind: 'another_kind' })] });
  assertEmptyProjection(await h.actions.snapshot(null, h.guard));
  assert.equal(h.lookups.length, 0); assert.equal(h.calls.length, 0);
});
test('legacy inactive bound expired invitation retains its positively mapped historical report', async () => {
  const h = managerHarness({ links: [legacyLink({ cleaner_id: id(1) })], profile: true, historical: true });
  const result = await h.actions.snapshot(null, h.guard);
  assert.equal(result.error, null); assert.deepEqual(result.data.rows.jobs.map(value => value.id), [id(3)]);
  assert.deepEqual(result.data.internal_sessions.map(value => value.job_id), [id(3)]);
  assert.equal(h.calls.filter(value => value.name === 'tenouttaten_internal_property_ok').length, 2);
  assert.ok(h.queries.filter(value => value.table === 'tenouttaten_internal_links').every(value => !value.filters.some(([, key]) => key === 'active' || key === 'expires_at')));
});
test('a bound legacy link still demands the designated service profile rather than silently returning empty', async () => {
  const h = managerHarness({ links: [legacyLink({ cleaner_id: id(1) })], historical: true });
  await assert.rejects(() => h.actions.snapshot(null, h.guard), { code: 'NOT_PROVISIONED', status: 409 });
  assert.equal(h.lookups.filter(value => value.table === 'profiles').length, 1);
});
test('legacy historical reports still require the exact native job to session provenance', async () => {
  const h = managerHarness({ links: [legacyLink({ cleaner_id: id(1) })], profile: true, historical: true });
  h.tables.jobs[0].external_id = id(999);
  assertEmptyProjection(await h.actions.snapshot(null, h.guard));
});
test('legacy empty projection fails closed when fresh authorization or the binding lookup fails', async () => {
  const revoked = managerHarness({ links: [legacyLink()], failGuardAt: 2 });
  await assert.rejects(() => revoked.actions.snapshot(null, revoked.guard), { code: 'SIGN_IN', status: 401 });
  const broken = managerHarness({ linkError: { code: 'DB_FAILURE' } });
  await assert.rejects(() => broken.actions.snapshot(null, broken.guard), { code: 'DB_FAILURE' });
});
test('retired null-cleaner link preserves saved checkout-without-checkin jobs and exact internalJobIds', async () => {
  const h = managerHarness({ links: [legacyLink()], profile: true, historical: true });
  const result = await h.actions.snapshot(null, h.guard);
  assert.deepEqual(result.data.rows.jobs.map(value => value.id), [id(3)]);
  assert.equal(result.data.rows.jobs[0].checked_in_at, null); assert.equal(result.data.rows.jobs[0].checked_out_at, END);
  assert.throws(() => mapping.createOpsGraph(result.data.rows), /timestamp relationship/);
  const decoded = adapter.decodeInternalManagerData(result.data);
  assert.deepEqual([...decoded.internalJobIds], [id(3)]);
  assert.doesNotThrow(() => mapping.createOpsGraph(adapter.mergeInternalManagerRows(fixture().rows, decoded), decoded.internalJobIds));
  assert.equal(h.tables.tenouttaten_internal_links[0].active, false); assert.equal(h.tables.tenouttaten_internal_links[0].cleaner_id, null);
});
test('bound invitation with no saved job returns empty before requiring the service profile', async () => {
  const h = managerHarness({ links: [legacyLink({ cleaner_id: id(1) })] });
  assertEmptyProjection(await h.actions.snapshot(null, h.guard));
  assert.equal(h.lookups.length, 0); assert.equal(h.calls.length, 0);
});
for (const [name, change] of [
  ['job external ID', h => { h.tables.jobs[0].external_id = id(999); }],
  ['job property', h => { h.tables.jobs[0].property_id = id(999); }],
  ['job source', h => { h.tables.jobs[0].external_source = 'hospitable'; }],
  ['job service cleaner', h => { h.tables.jobs[0].cleaner_id = id(999); }],
  ['link launch kind', h => { h.tables.tenouttaten_internal_links[0].launch_kind = 'another_kind'; }],
  ['link property', h => { h.tables.tenouttaten_internal_links[0].property_id = id(999); }],
  ['link cleaner conflict', h => { h.tables.tenouttaten_internal_links[0].cleaner_id = id(999); }],
  ['session link', h => { h.tables.tenouttaten_internal_sessions[0].link_id = id(999); }],
]) test(`retired-link history rejects mismatched ${name}, not a blanket seed exemption`, async () => {
  const h = managerHarness({ links: [legacyLink()], profile: true, historical: true }); change(h);
  assertEmptyProjection(await h.actions.snapshot(null, h.guard));
});
test('retired null-cleaner link permits only its positively mapped reserved historical media', async () => {
  const h = managerHarness({ links: [legacyLink()], profile: true, historical: true }), path = `${id(3)}/${id(30)}.jpg`;
  h.tables.tenouttaten_internal_uploads = [{ id: id(31), session_id: id(9), bucket: 'job-photos', path, size_bytes: 4, content_type: 'image/jpeg', request_id: null }];
  const result = await h.actions.download({ bucket: 'job-photos', path }, null, h.guard);
  assert.equal(result.data.signedUrl, 'https://fixture.invalid/private-media'); assert.equal(h.signs.length, 1);
  h.tables.tenouttaten_internal_uploads[0].session_id = id(999);
  await assert.rejects(() => h.actions.download({ bucket: 'job-photos', path }, null, h.guard), { code: 'NOT_ALLOWED', status: 403 });
  assert.equal(h.signs.length, 1);
});
test('retired null-cleaner history does not restore review or write capability for an unexpired saved session', async () => {
  const h = managerHarness({ links: [legacyLink({ expires_at: '2099-01-01T00:00:00Z' })], profile: true, historical: true });
  h.tables.tenouttaten_internal_sessions[0].expires_at = '2099-01-01T00:00:00Z';
  await assert.rejects(() => h.actions.review({ job_id: id(3), expected_updated_at: END, decision: 'approve' }, null, h.guard), { code: 'SIGN_IN', status: 401 });
  assert.ok(h.calls.every(value => value.name === 'tenouttaten_internal_property_ok'));
  assert.ok(!h.lookups.some(value => value.table === 'tenouttaten_internal_sessions'));
});
