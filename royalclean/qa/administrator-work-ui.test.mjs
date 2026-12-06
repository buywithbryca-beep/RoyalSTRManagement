import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

// These are bounded mock/contract tests, not a live cleaning, GPS or deployment test.
const root = fileURLToPath(new URL('..', import.meta.url));
const temp = await mkdtemp(path.join(root, 'node_modules', '.administrator-work-'));
const originalFetch = globalThis.fetch;
globalThis.fetch = async () => { throw new Error('Administrator work tests prohibit live network operations.'); };
after(async () => { globalThis.fetch = originalFetch; await rm(temp, { recursive: true, force: true }); });
await build({ stdin: { contents: "export * from './src/cleaner/nativeCleanerApi.ts'; export * from './src/cleaner/opsAttendance.ts';", resolveDir: root }, bundle: true, platform: 'node', format: 'esm', target: 'node22', outfile: path.join(temp, 'api.mjs'), logLevel: 'silent' });
const { createNativeCleanerApi, emptyNativeDraft, nativeCleanerDatabaseName, checkInAssignedJob, acceptAssignedJob } = await import(pathToFileURL(path.join(temp, 'api.mjs')).href);
const id = n => `99000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ADMIN = id(1), WORKER = id(2), JOB = id(3), PROPERTY = id(4), SECTION = id(5), ITEM = id(6);
const JPEG = Uint8Array.of(255, 216, 255, 217);
const photo = () => Object.assign(new Blob([JPEG], { type: 'image/jpeg' }), { name: 'actual-selected.jpg' });
const gps = () => ({ latitude: 51.01, longitude: -114.01, accuracy: 12, capturedAt: Date.now() });
const scope = { cleanerId: ADMIN, jobId: JOB };
function localStore() {
  let draft = emptyNativeDraft();
  const media = new Map();
  return { async readDraft() { return structuredClone(draft); }, async saveDraft(next) { assert.equal(next.revision, draft.revision); draft = structuredClone({ ...next, revision: next.revision + 1 }); return structuredClone(draft); }, async listMedia() { return [...media.values()].map(m => structuredClone(m)); }, async putMedia(value) { media.set(value.id, structuredClone(value)); } };
}
function harness(options = {}) {
  let userId = ADMIN, sessionId = ADMIN, next = 100;
  const calls = [], reads = [], uploads = [], downloads = [], objects = new Map();
  const store = localStore();
  const tables = {
    profiles: [{ id: ADMIN, role: options.role ?? 'admin', active: true, must_change_password: false }],
    jobs: [{ id: JOB, cleaner_id: WORKER, property_id: PROPERTY, status: 'in_progress', offer_status: 'offered', scheduled_start: '2030-01-01T08:00:00Z', scheduled_end: '2030-01-01T10:00:00Z', checked_in_at: '2026-12-06T10:00:00Z', checked_out_at: null, submitted_at: null, readiness: null, readiness_note: null, require_arrival_photo: true, special_instructions: 'Keep existing instructions', incomplete_checkout: false, incomplete_reason: null, checkout_verification: 'not_checked', review_note: 'Preserve history', paid_at: '2026-12-01T12:00:00Z' }],
    job_sections: [{ id: SECTION, job_id: JOB, source_section_id: null, position: 1, title: 'Existing room', instructions: 'Existing checklist', mandatory: true, allow_na: false, status: 'in_progress', not_applicable: false, notes: 'Existing worker note', completed_at: null }],
    job_items: [{ id: ITEM, job_id: JOB, job_section_id: SECTION, position: 1, kind: 'check', label: 'Required check', required: true, checked: false }],
    photos: [{ id: id(7), job_id: JOB, property_id: PROPERTY, job_section_id: null, job_item_id: null, issue_id: null, photo_type: 'arrival', storage_path: `${JOB}/${id(8)}.jpg`, caption: 'Existing worker evidence', uploaded_by: WORKER, uploaded_at: '2026-12-06T10:00:00Z' }],
    issues: [], supply_items: [], supply_counts: [], supply_runs: [], reference_photos: [],
  };
  const sdk = {
    auth: { async getUser() { return { data: { user: { id: userId } }, error: null }; }, async getSession() { return { data: { session: { user: { id: sessionId }, access_token: 'existing-real-actor-session' } }, error: null }; } },
    from(table) {
      const filters = []; let start = 0, end = Infinity, single = false;
      const query = {
        select(fields) { assert.notEqual(fields, '*'); return this; },
        eq(key, value) { filters.push(['eq', key, value]); return this; },
        neq(key, value) { filters.push(['neq', key, value]); return this; },
        in(key, values) { filters.push(['in', key, values]); return this; },
        order() { return this; }, limit(n) { end = n - 1; return this; }, range(a, b) { start = a; end = b; return this; }, maybeSingle() { single = true; return this; },
        then(resolve, reject) {
          reads.push({ table, filters: structuredClone(filters) });
          const rows = tables[table].filter(row => filters.every(([kind, key, value]) => kind === 'eq' ? row[key] === value : kind === 'neq' ? row[key] !== value : value.includes(row[key]))).slice(start, end + 1);
          return Promise.resolve({ data: single ? rows[0] ?? null : rows, error: null }).then(resolve, reject);
        },
      };
      return query;
    },
    async rpc(name, args) {
      calls.push({ name, args: structuredClone(args) });
      if (name === 'is_admin') return { data: options.adminResult !== false, error: null };
      if (options.onRpc) { const result = await options.onRpc(name, args, tables); if (result !== undefined) return result; }
      let data = null;
      switch (name) {
        case 'toggle_job_item': tables.job_items[0].checked = args.p_checked; break;
        case 'section_missing': data = tables.job_items.filter(i => !i.checked).map(i => i.label); break;
        case 'complete_section': tables.job_sections[0].status = 'completed'; break;
        case 'save_section_notes': tables.job_sections[0].notes = args.p_notes; break;
        case 'report_issue': data = id(next++); tables.issues.push({ id: data, job_id: JOB, property_id: PROPERTY, job_section_id: args.p_section_id, category: args.p_category, urgency: args.p_urgency, notes: args.p_notes, reported_by: userId, status: 'open', created_at: '2026-12-06T11:00:00Z' }); break;
        case 'register_photo': data = id(next++); tables.photos.push({ id: data, job_id: JOB, property_id: PROPERTY, job_section_id: args.p_section_id, job_item_id: args.p_item_id, issue_id: args.p_issue_id, photo_type: args.p_type, storage_path: args.p_path, caption: args.p_caption, uploaded_by: userId, uploaded_at: '2026-12-06T11:00:00Z' }); break;
        case 'submit_supply_run': data = id(next++); tables.supply_runs.push({ id: data, job_id: JOB, property_id: PROPERTY, cleaner_id: userId, amount: args.p_amount, store: args.p_store, note: args.p_note, item_photo_path: args.p_item_path, receipt_photo_path: args.p_receipt_path }); break;
        case 'check_in': Object.assign(tables.jobs[0], { status: 'in_progress', checked_in_at: '2026-12-06T11:00:00Z', checkin_verification: 'manual_pending' }); data = { ok: true, verified: false }; break;
        case 'accept_job': tables.jobs[0].offer_status = 'accepted'; break;
        case 'finish_clean': Object.assign(tables.jobs[0], { status: 'awaiting_qc', checked_out_at: '2026-12-06T12:00:00Z', submitted_at: '2026-12-06T12:00:00Z' }); data = { ok: true }; break;
        default: throw new Error(`Unexpected mock RPC ${name}`);
      }
      return { data, error: null };
    },
    storage: { from(bucket) { return { async upload(p, blob, opts) { assert.equal(opts.upsert, false); uploads.push({ bucket, path: p }); objects.set(`${bucket}/${p}`, blob); return { data: { path: p }, error: null }; }, async download(p) { downloads.push({ bucket, path: p }); return { data: objects.get(`${bucket}/${p}`) ?? null, error: null }; } }; } },
  };
  const api = createNativeCleanerApi({ client: sdk, cleanerId: ADMIN, jobId: JOB, propertyId: PROPERTY, store, photoConverter: async () => new Blob([JPEG], { type: 'image/jpeg' }), internalTesting: options.internalTesting === true });
  return { api, sdk, tables, store, calls, reads, uploads, downloads, objects, setIdentity(user, session = user) { userId = user; sessionId = session; }, writes() { return calls.filter(c => c.name !== 'is_admin' && c.name !== 'section_missing'); } };
}
function addWorkerPurchase(h, changes = {}) {
  const p = { id: id(20), job_id: JOB, property_id: PROPERTY, cleaner_id: WORKER, amount: '12.34', store: 'Worker store', note: 'Existing purchase', item_photo_path: `${WORKER}/${id(21)}.jpg`, receipt_photo_path: `${WORKER}/${id(22)}.jpg`, ...changes };
  h.tables.supply_runs.push(p);
  for (const path of [p.item_photo_path, p.receipt_photo_path]) h.objects.set(`receipts/${path}`, photo());
  return p;
}

test('administrator reads the exact selected job as self without an assignment filter or history mutation', async () => {
  const h = harness(); const before = structuredClone(h.tables.jobs[0]); const evidence = structuredClone(h.tables.photos);
  const snapshot = await h.api.read();
  assert.equal(snapshot.job.id, JOB); assert.equal(snapshot.job.cleaner_id, WORKER); assert.equal(h.api.cleanerId, ADMIN);
  assert.ok(h.calls.some(c => c.name === 'is_admin'));
  assert.ok(h.reads.filter(r => r.table === 'jobs').every(r => r.filters.some(f => f[1] === 'id' && f[2] === JOB) && !r.filters.some(f => f[1] === 'cleaner_id')));
  assert.deepEqual(h.tables.jobs[0], before); assert.deepEqual(h.tables.photos, evidence); assert.deepEqual(h.writes(), []);
  assert.notEqual(nativeCleanerDatabaseName(ADMIN, JOB), nativeCleanerDatabaseName(WORKER, JOB));
});

test('server user/session, active profile, password change and is_admin all fail closed before native work', async () => {
  for (const change of [h => h.setIdentity(WORKER), h => h.setIdentity(ADMIN, WORKER), h => { h.tables.profiles[0].active = false; }, h => { h.tables.profiles[0].must_change_password = true; }]) {
    const h = harness(); change(h); await assert.rejects(h.api.toggleItem(ITEM, true)); assert.deepEqual(h.writes(), []);
  }
  const denied = harness({ adminResult: false }); await assert.rejects(denied.api.read(), /administrator authority/); assert.equal(denied.reads.some(r => r.table === 'jobs'), false);
  const internal = harness({ internalTesting: true }); await assert.rejects(internal.api.read(), /Internal testing/);
  const h = harness(); await h.api.read(); h.tables.profiles[0].active = false; await assert.rejects(h.api.toggleItem(ITEM, true)); assert.deepEqual(h.writes(), []);
});

test('cleaner assignment guards remain intact and an admin-looking caller ID is not authorization', async () => {
  const cleaner = harness({ role: 'cleaner' }); await assert.rejects(cleaner.api.read(), /no longer authorized/); assert.deepEqual(cleaner.writes(), []);
  cleaner.tables.jobs[0].cleaner_id = ADMIN; await cleaner.api.toggleItem(ITEM, true); assert.equal(cleaner.tables.job_items[0].checked, true);
  assert.equal(cleaner.calls.some(c => c.name === 'is_admin'), false);
});

test('authorized administrator reads do not require an assignee and scheduled status does not unlock native edits', async () => {
  const h = harness(); Object.assign(h.tables.jobs[0], { cleaner_id: null, status: 'scheduled', checked_in_at: null });
  assert.equal((await h.api.read()).job.cleaner_id, null);
  await assert.rejects(h.api.toggleItem(ITEM, true), /does not allow editing/);
  await assert.rejects(h.api.reportIssue({ ...emptyNativeDraft().issue, notes: 'Not checked in' }), /does not allow editing/);
  assert.deepEqual(h.writes(), []);
});

test('administrator purchase reads retain other actual actors and reject foreign job/property/receipt links', async () => {
  const h = harness(); const p = addWorkerPurchase(h); assert.equal((await h.api.read()).purchases[0].cleaner_id, WORKER);
  await h.api.download('receipts', p.receipt_photo_path); assert.equal(h.downloads[0].path, p.receipt_photo_path);
  await assert.rejects(h.api.download('receipts', `${WORKER}/${id(99)}.jpg`), /not linked/);
  h.tables.supply_runs[0].property_id = id(90); await assert.rejects(h.api.read(), /inconsistent/);
  const wrongOwner = harness(); addWorkerPurchase(wrongOwner, { receipt_photo_path: `${ADMIN}/${id(22)}.jpg` }); await assert.rejects(wrongOwner.api.read(), /namespace/);
  const cleaner = harness({ role: 'cleaner' }); cleaner.tables.jobs[0].cleaner_id = ADMIN; addWorkerPurchase(cleaner); await assert.rejects(cleaner.api.read(), /inconsistent/);
});

test('new administrator media, issues and purchases retain actual actor ownership and never overwrite worker evidence', async () => {
  const h = harness(); const workerPhotos = structuredClone(h.tables.photos); const old = addWorkerPurchase(h);
  const link = { sectionId: SECTION, itemId: null, issueId: null, type: 'completed', caption: 'Administrator evidence' };
  const media = await h.api.preserveMedia(photo(), 'job-photos', link); await h.api.uploadMedia(media.id);
  assert.deepEqual(h.tables.photos.slice(0, workerPhotos.length), workerPhotos); assert.equal(h.tables.photos.at(-1).uploaded_by, ADMIN);
  assert.equal(h.uploads[0].path, `${JOB}/${media.id}.jpg`);
  await h.api.reportIssue({ ...emptyNativeDraft().issue, notes: 'Actual observation' }); assert.equal(h.tables.issues[0].reported_by, ADMIN);
  const item = await h.api.preserveMedia(photo(), 'receipts', null), receipt = await h.api.preserveMedia(photo(), 'receipts', null);
  await h.api.uploadMedia(item.id); await h.api.uploadMedia(receipt.id);
  await h.api.submitPurchase({ ...emptyNativeDraft().purchase, amount: '23.45', store: 'Store', note: 'Actual receipt', itemMediaId: item.id, receiptMediaId: receipt.id });
  const run = h.tables.supply_runs.at(-1); assert.equal(run.cleaner_id, ADMIN); assert.equal(run.item_photo_path, `${ADMIN}/${item.id}.jpg`); assert.deepEqual(h.tables.supply_runs[0], old);
  assert.equal(h.tables.jobs[0].cleaner_id, WORKER);
});

test('administrator cannot recover another actor’s registered photo into an own-media draft', async () => {
  const h = harness();
  const m = await h.api.preserveMedia(photo(), 'job-photos', { sectionId: null, itemId: null, issueId: null, type: 'arrival', caption: 'Arrival' });
  await h.store.putMedia({ ...m, upload: photo(), status: 'uploaded' }); h.objects.set(`job-photos/${m.path}`, photo());
  h.tables.photos.push({ id: id(50), job_id: JOB, property_id: PROPERTY, storage_path: m.path, uploaded_by: WORKER, job_section_id: null, job_item_id: null, issue_id: null, photo_type: 'arrival', caption: 'Arrival' });
  await assert.rejects(h.api.verifyMedia(m.id), /does not match/); assert.equal(h.writes().length, 0);
});

test('administrator checks in the selected scheduled job with real supplied GPS, no offer acceptance or other assignment query', async () => {
  const h = harness(); Object.assign(h.tables.jobs[0], { status: 'scheduled', checked_in_at: null, offer_status: 'declined' });
  const before = structuredClone(h.tables.jobs[0]); const location = gps();
  const result = await checkInAssignedJob(h.sdk, scope, location);
  assert.equal(result.jobId, JOB); assert.equal(result.serverTimestamp, '2026-12-06T11:00:00Z'); assert.equal(result.verification, 'manual_pending');
  assert.deepEqual(h.writes().map(c => c.name), ['check_in']);
  assert.deepEqual(h.writes()[0].args, { p_job_id: JOB, p_lat: location.latitude, p_lng: location.longitude, p_accuracy: location.accuracy, p_manual_reason: null });
  assert.ok(h.reads.filter(r => r.table === 'jobs').every(r => !r.filters.some(f => f[1] === 'cleaner_id')));
  for (const key of ['cleaner_id', 'offer_status', 'review_note', 'paid_at', 'scheduled_start', 'scheduled_end']) assert.deepEqual(h.tables.jobs[0][key], before[key]);
  await assert.rejects(acceptAssignedJob(h.sdk, scope), /does not accept/);
});

test('self-created marked practice clean permits an honest manual-pending administrator start from real GPS', async () => {
  const h = harness();
  Object.assign(h.tables.jobs[0], { status: 'scheduled', checked_in_at: null, external_source: 'analyzer_test', created_by: ADMIN, special_instructions: '[TenOuttaTen owner phone test — cleanup required; not a guest reservation] Practice clean' });
  const location = gps();
  const result = await checkInAssignedJob(h.sdk, scope, location);
  assert.equal(result.verification, 'manual_pending');
  assert.match(h.writes()[0].args.p_manual_reason, /Owner authorized practice clean.*Real device GPS/);
  assert.equal(h.writes()[0].args.p_lat, location.latitude);
  assert.equal(h.writes()[0].args.p_lng, location.longitude);
  assert.equal(h.tables.jobs[0].cleaner_id, WORKER);
});

const practiceCheckInJob = { status: 'scheduled', checked_in_at: null, external_source: 'analyzer_test', created_by: ADMIN, special_instructions: '[TenOuttaTen owner phone test — cleanup required; not a guest reservation] Practice clean' };
for (const [label, changes] of [
  ['missing marker', { special_instructions: null }],
  ['incorrect marker prefix', { special_instructions: `Notes: ${practiceCheckInJob.special_instructions}` }],
  ['missing source', { external_source: null }],
  ['incorrect source', { external_source: 'ical' }],
  ['missing creator', { created_by: null }],
  ['incorrect creator', { created_by: WORKER }],
]) {
  test(`administrator practice check-in sends no manual exception with ${label}`, async () => {
    const h = harness(); Object.assign(h.tables.jobs[0], practiceCheckInJob, changes);
    const location = gps(); await checkInAssignedJob(h.sdk, scope, location);
    assert.deepEqual(h.writes().map(c => c.name), ['check_in']);
    assert.deepEqual(h.writes()[0].args, { p_job_id: JOB, p_lat: location.latitude, p_lng: location.longitude, p_accuracy: location.accuracy, p_manual_reason: null });
  });
}

test('ordinary assigned cleaner receives no practice manual exception even with all practice fields', async () => {
  const h = harness({ role: 'cleaner' }); Object.assign(h.tables.jobs[0], practiceCheckInJob, { cleaner_id: ADMIN, offer_status: 'accepted' });
  const location = gps(); await checkInAssignedJob(h.sdk, scope, location);
  assert.deepEqual(h.writes().map(c => c.name), ['check_in']);
  assert.deepEqual(h.writes()[0].args, { p_job_id: JOB, p_lat: location.latitude, p_lng: location.longitude, p_accuracy: location.accuracy, p_manual_reason: null });
  assert.equal(h.calls.some(c => c.name === 'is_admin'), false);
});

test('check-in still refuses stale GPS, inactive admin, mismatched actor, and finalized jobs', async () => {
  const h = harness(); Object.assign(h.tables.jobs[0], { status: 'scheduled', checked_in_at: null });
  await assert.rejects(checkInAssignedJob(h.sdk, scope, { ...gps(), capturedAt: Date.now() - 90_000 }), /fresh/); assert.deepEqual(h.writes(), []);
  h.tables.profiles[0].active = false; await assert.rejects(checkInAssignedJob(h.sdk, scope, gps())); assert.deepEqual(h.writes(), []);
  const mismatch = harness(); mismatch.setIdentity(ADMIN, WORKER); await assert.rejects(checkInAssignedJob(mismatch.sdk, scope, gps()), /session/);
  const closed = harness(); closed.tables.jobs[0].status = 'awaiting_qc'; await assert.rejects(checkInAssignedJob(closed.sdk, scope, gps()), /scheduled/); assert.deepEqual(closed.writes(), []);
});

test('an ambiguous administrator check-in reads the same actual job and never retries the write', async () => {
  const h = harness({ onRpc(name, _args, tables) { if (name === 'check_in') { Object.assign(tables.jobs[0], { status: 'in_progress', checked_in_at: '2026-12-06T11:30:00Z', checkin_verification: 'manual_pending' }); throw new TypeError('Lost response'); } } });
  Object.assign(h.tables.jobs[0], { status: 'scheduled', checked_in_at: null });
  const result = await checkInAssignedJob(h.sdk, scope, gps()); assert.equal(result.recovered, true); assert.equal(result.jobId, JOB); assert.equal(h.writes().length, 1);
});

test('normal native mandatory sections, arrival evidence, readiness and active status still guard administrator finish', async () => {
  const h = harness(); const draft = { ...emptyNativeDraft().finish, readiness: 'guest_ready' };
  await assert.rejects(h.api.finish(draft, gps()), /mandatory/);
  await h.api.toggleItem(ITEM, true); await h.api.completeSection(SECTION);
  h.tables.photos = []; await assert.rejects(h.api.finish(draft, gps()), /arrival photograph/);
  h.tables.photos.push({ id: id(7), job_id: JOB, property_id: PROPERTY, job_section_id: null, photo_type: 'arrival', uploaded_by: WORKER });
  await assert.rejects(h.api.finish({ ...draft, readiness: 'not_guest_ready' }, gps()), /Explain/);
  await h.api.finish(draft, gps()); assert.equal(h.tables.jobs[0].status, 'awaiting_qc'); assert.equal(h.tables.jobs[0].cleaner_id, WORKER);
  assert.equal(h.calls.filter(c => c.name === 'finish_clean').length, 1);
  await assert.rejects(h.api.toggleItem(ITEM, false), /does not allow editing/);
});

test('normal manager route reuses native UI and sends the actual administrator ID to Analyzer with no special bypass', async () => {
  const [portal, manager, detail, apps] = await Promise.all(['src/cleaner/OpsCleanerPortal.tsx', 'src/manager/OpsManagerPortal.tsx', 'src/manager/ManagerCleanDetail.tsx', 'src/components/CleaningApplications.tsx'].map(file => readFile(path.join(root, file), 'utf8')));
  assert.match(manager, /readOpsManagerIdentity\(api\)/);
  assert.match(manager, /<OpsCleanerPortal[^>]*administrator selectedJobId=\{selectedJobId\}/);
  assert.match(manager, /onRequirePasswordChange\?\.\(\)/); assert.match(portal, /onRequirePasswordChange\?\.\(\)/);
  assert.match(portal, /navigate\?\.\("\/clean\/ops"\)/);
  assert.match(detail, /Open cleaning job/); assert.match(detail, /navigate\(`\/clean\/ops\/work\/\$\{encodeURIComponent\(job.id\)\}`\)/);
  assert.doesNotMatch(detail, /Open as cleaner|\/clean\/try|clipboard\.writeText/);
  assert.match(portal, /Choose a clean/); assert.match(portal, /current\.assigneeName/);
  assert.match(portal, /jobId = current.job.id, cleanerId = current.identity.id/);
  assert.match(portal, /createProductionAnalyzerClient\(\{ client: api, jobId, cleanerId \}\)/);
  assert.match(portal, /cleanerId=\{current.identity.id\}/);
  assert.match(portal, /verifyAdministrator\(api, uid\)/);
  assert.match(portal, /!administrator && current.job\?\.offer_status === "offered"/);
  assert.match(portal, /\(!administrator && current.job.offer_status !== "accepted"\)/);
  const titles = [...apps.matchAll(/\btitle: "([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(titles, ['Rooms', 'Inventory', 'Report Issue', 'Purchases', 'Before You Leave']); assert.match(apps, /KDABRA Analyzer/);
  assert.match(manager, /ForgotPasswordRequest api=\{api\}/);
  assert.doesNotMatch(portal, /signInWithPassword|type="password"|Open testing|Restart testing session/);
  for (const source of [portal, manager]) assert.doesNotMatch(source, /mint.*[Tt]oken|signInWithOtp|setSession\(|service_role/);
});
