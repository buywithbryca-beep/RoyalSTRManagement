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
