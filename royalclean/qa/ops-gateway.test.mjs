import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

// Disposable strict compilation, like manager-service.test.mjs; esbuild bundles
// the read adapter only. All clients/storage/auth below are isolated fixtures.
const project = fileURLToPath(new URL('../', import.meta.url));
const temporary = await mkdtemp(join(tmpdir(), 'royalclean-ops-read-'));
after(() => rm(temporary, { recursive: true, force: true }));
execFileSync(process.execPath, [join(project, 'node_modules/typescript/bin/tsc'), '--target', 'ES2022', '--module', 'ES2022', '--moduleResolution', 'Bundler', '--lib', 'ES2022,DOM,DOM.Iterable', '--types', 'vite/client,node', '--strict', '--verbatimModuleSyntax', '--allowImportingTsExtensions', '--noEmit', join(project, 'src/manager/opsGateway.ts')], { cwd: project, stdio: 'pipe' });
const require = createRequire(join(project, 'package.json'));
const { build } = require('esbuild');
await build({ entryPoints: [join(project, 'src/manager/opsGateway.ts'), join(project, 'src/manager/opsMapping.ts'), join(project, 'src/manager/RecordedAttendanceMap.tsx')], outdir: temporary, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', external: ['leaflet'], loader: { '.css': 'empty' }, outExtension: { '.js': '.mjs' }, logLevel: 'silent' });
const { createOpsManagerGateway, OPS_MANAGER_UNAVAILABLE, OPS_MANAGER_AUTH_FAILURE: AUTH_FAILURE, OPS_STORAGE_ORIGIN: ORIGIN, OPS_READ_LIMITS: LIMITS } = await import(pathToFileURL(join(temporary, 'opsGateway.mjs')));
const { majorToMinor } = await import(pathToFileURL(join(temporary, 'opsMapping.mjs')));
const { recordedAttendanceMapData } = await import(pathToFileURL(join(temporary, 'RecordedAttendanceMap.mjs')));
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ADMIN = id(1), CLEANER = id(2), TEST = id(3), OTHER = id(4), PROPERTY = id(10), FOREIGN = id(11), TEMPLATE = id(20), SOURCE_SECTION = id(21), SOURCE_ITEM = id(22), SOURCE_PHOTO_ITEM = id(23), REFERENCE = id(24), JOB = id(30), SECTION = id(31), CHECK = id(32), PHOTO_ITEM = id(33), ISSUE = id(34), PHOTO = id(35), ISSUE_PHOTO = id(36), COUNT = id(37), SUPPLY = id(38), RUN = id(39), RESERVATION = id(40);
const START = '2026-12-05T18:00:00.000Z', END = '2026-12-05T19:00:02.000Z';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aB6kAAAAASUVORK5CYII=', 'base64');
const secret = 'jwt=DO-NOT-EXPOSE; token=SECRET; https://private.invalid/secret';
function job(patch = {}) { return { id: JOB, property_id: PROPERTY, cleaner_id: CLEANER, status: 'awaiting_qc', scheduled_start: START, scheduled_end: END, next_guest_checkin_at: '2026-12-05T23:00:00Z', external_source: 'hospitable', external_id: 'booking-1', special_instructions: 'Native instructions', updated_at: END, checked_in_at: START, checked_out_at: END, checkin_lat: 51.0123, checkin_lng: -114.0456, checkin_accuracy_m: 12.5, checkin_distance_m: 18.25, checkout_lat: 51.0234, checkout_lng: -114.0567, checkout_accuracy_m: 21.75, checkout_distance_m: 1500.5, checkin_verification: 'verified', checkout_verification: 'failed', checkin_manual_reason: null, checkin_reviewed_by: null, checkin_reviewed_at: null, arrival_confirmed_at: '2026-12-05T17:00:00Z', submitted_at: END, readiness: 'guest_ready_minor', readiness_note: 'Cleaner declaration, not QC note', incomplete_checkout: false, incomplete_reason: null, incomplete_open_rooms: null, incomplete_consent_at: null, fee: '65.10', pay_type: 'flat', additional_charges: '12.00', payment_status: 'unpaid', paid_at: null, offer_status: 'accepted', ...patch }; }
function fixture() { return {
  profiles: [{ id: ADMIN, role: 'admin', full_name: 'Native Admin', email: null, active: true, is_test: false }, { id: CLEANER, role: 'cleaner', full_name: 'Native Cleaner', email: null, active: true, is_test: false }, { id: TEST, role: 'cleaner', full_name: '', email: 'test@example.invalid', active: true, is_test: true }, { id: OTHER, role: 'cleaner', full_name: 'Historical', email: null, active: false, is_test: false }],
  properties: [{ id: PROPERTY, name: 'OPS home', address: null, timezone: 'America/Edmonton', default_template_id: TEMPLATE, photo_path: `${PROPERTY}/hero.jpg`, lat: 51.0124, lng: -114.0457, checkin_radius_m: 95 }, { id: FOREIGN, name: 'Different OPS property', address: '', timezone: 'America/Edmonton', default_template_id: null, photo_path: null, lat: null, lng: null, checkin_radius_m: 100 }],
  templates: [{ id: TEMPLATE, kind: 'cleaning', property_id: PROPERTY, name: 'Native cleaning' }],
  template_sections: [{ id: SOURCE_SECTION, template_id: TEMPLATE, position: 0, title: 'Native kitchen', instructions: 'Saved template instructions', mandatory: true, allow_na: true }],
  template_items: [{ id: SOURCE_ITEM, section_id: SOURCE_SECTION, position: 0, kind: 'check', label: 'Native task', required: true, allow_gallery: false }, { id: SOURCE_PHOTO_ITEM, section_id: SOURCE_SECTION, position: 1, kind: 'photo', label: 'Required photo (not check)', required: true, allow_gallery: false }],
  reference_photos: [{ id: REFERENCE, section_id: SOURCE_SECTION, property_id: PROPERTY, storage_path: `${PROPERTY}/reference.jpg`, caption: 'Real reference caption', position: 2, created_at: START, media_kind: 'photo' }],
  jobs: [job()],
  job_sections: [{ id: SECTION, job_id: JOB, source_section_id: SOURCE_SECTION, position: 0, title: 'Snapshot kitchen', instructions: 'Copied instructions (not current)', mandatory: true, allow_na: true, status: 'completed', not_applicable: true, notes: 'Actual cleaner notes', completed_at: END, reopened_at: null }],
  job_items: [{ id: CHECK, job_id: JOB, job_section_id: SECTION, position: 0, kind: 'check', label: 'Copied task', required: true, allow_gallery: false, checked: true, checked_at: END }, { id: PHOTO_ITEM, job_id: JOB, job_section_id: SECTION, position: 1, kind: 'photo', label: 'Copied required photo', required: true, allow_gallery: false, checked: false, checked_at: null }],
  photos: [{ id: PHOTO, property_id: PROPERTY, job_id: JOB, job_section_id: SECTION, job_item_id: PHOTO_ITEM, issue_id: null, photo_type: 'completed', storage_path: `${JOB}/evidence.jpg`, caption: 'Native evidence', uploaded_at: END }, { id: ISSUE_PHOTO, property_id: PROPERTY, job_id: JOB, job_section_id: SECTION, job_item_id: null, issue_id: ISSUE, photo_type: 'damage', storage_path: `${JOB}/damage.jpg`, caption: null, uploaded_at: END }],
  issues: [{ id: ISSUE, property_id: PROPERTY, job_id: JOB, job_section_id: SECTION, section_label: 'Recorded section label', category: 'pests', urgency: 'before_next_guest', notes: 'Native issue', status: 'in_progress', created_at: END }],
  supply_items: [{ id: SUPPLY, property_id: PROPERTY, name: 'Current renamed coffee', par: 99, position: 0 }],
  supply_counts: [{ id: COUNT, job_id: JOB, supply_item_id: SUPPLY, name: 'Historical coffee', count: 0, par: 4, counted_at: END }],
  supply_runs: [{ id: RUN, cleaner_id: CLEANER, property_id: PROPERTY, job_id: JOB, amount: '1.15', store: 'Native store', note: 'Recorded receipt total', item_photo_path: `${CLEANER}/items.jpg`, receipt_photo_path: `${CLEANER}/receipt.jpg`, status: 'paid', created_at: END, paid_at: END }],
  notifications: [{ id: id(50), recipient_id: ADMIN, type: 'payment', title: 'Recorded notification', body: 'Not proof of delivery', job_id: null, read_at: END, created_at: END }, { id: id(51), recipient_id: CLEANER, type: 'offer', title: 'Not caller inbox', body: null, job_id: JOB, read_at: null, created_at: END }],
  reservations: [{ id: RESERVATION, property_id: PROPERTY, external_source: 'hospitable', external_id: 'booking-1', check_in: '2026-12-04', check_out: '2026-12-05', active: true }],
  app_settings: [{ id: 1, late_grace_min: 17, max_gps_accuracy_m: 125 }],
}; }
function fake(tables = fixture(), options = {}) {
  const state = { userId: ADMIN, admin: true, authError: false, profileError: false, ...options };
  const calls = { user: 0, unsubscribed: 0, from: [], reads: [], rpc: [], signed: [], downloads: [], writes: [] };
  let listener;
  class Query {
    constructor(table) { this.table = table; this.filters = []; this.columns = []; this.orders = []; this.bounds = null; this.single = false; }
    select(columns, opts) { this.columns = columns.split(','); this.count = opts?.count; return this; }
    eq(column, value) { this.filters.push([column, value]); return this; }
    is(column, value) { this.filters.push([column, value]); return this; }
    limit(max) { this.max = max; return this; }
    order(column, opts) { this.orders.push([column, opts]); return this; }
    range(from, to) { this.bounds = [from, to]; return this; }
    maybeSingle() { this.single = true; return this; }
    abortSignal(signal) { this.signal = signal; return this; }
    insert(payload) { if (!state.allowJobWrites) { calls.writes.push('insert'); throw Error('Forbidden write'); } assert.equal(this.table, 'jobs'); this.action = 'insert'; this.payload = payload; return this; }
    update(payload) { if (!state.allowJobWrites) { calls.writes.push('update'); throw Error('Forbidden write'); } assert.equal(this.table, 'jobs'); this.action = 'update'; this.payload = payload; return this; }
    delete() { calls.writes.push('delete'); throw Error('Forbidden write'); }
    upsert() { calls.writes.push('upsert'); throw Error('Forbidden write'); }
    async result() {
      calls.reads.push({ table: this.table, columns: this.columns, bounds: this.bounds, filters: this.filters, orders: this.orders, count: this.count });
      if (state.failTable === this.table || (this.single && state.profileError)) { await state.afterQuery?.(this.table, this, state, tables); return { data: [], count: 0, status: state.tableStatus, error: state.tableError ?? { message: secret } }; }
      if (state.throwTable === this.table) { await state.afterQuery?.(this.table, this, state, tables); throw state.tableThrow ?? new Error(secret); }
      await state.beforeQuery?.(this, tables, state);
      let rows = [...(tables[this.table] ?? [])].filter((r) => this.filters.every(([k, v]) => r[k] === v));
      if (this.action) {
        assert.equal(state.allowJobWrites, true);
        calls.writes.push({ action: this.action, payload: structuredClone(this.payload), filters: structuredClone(this.filters) });
        const updated_at = new Date(Date.parse(END) + calls.writes.length).toISOString();
        if (this.action === 'insert') {
          if (tables.jobs.some(row => row.id === this.payload.id)) return { data: null, error: { code: '23505' } };
          rows = [job({ created_by: ADMIN, ...this.payload, updated_at })]; tables.jobs.push(rows[0]);
        } else for (const row of rows) Object.assign(row, this.payload, { updated_at });
      }
      rows.sort((a, b) => String(a.id).localeCompare(String(b.id)));
      const count = rows.length;
      if (this.bounds) rows = rows.slice(this.bounds[0], this.bounds[1] + 1);
      if (this.max !== undefined) rows = rows.slice(0, this.max);
      if (state.cap && this.bounds) rows = rows.slice(0, state.cap);
      if (state.duplicatePage === this.table && this.bounds?.[0] > 0) rows = [...(tables[this.table] ?? [])].slice(0, rows.length);
      const projected = rows.map((r) => Object.fromEntries(this.columns.map((c) => [c, r[c]])));
      await state.afterQuery?.(this.table, this, state, tables);
      return { data: state.nullTable === this.table ? null : this.single ? projected[0] ?? null : projected, count: state.missingCount === this.table ? null : state.overrideCount?.(this.table, this.bounds, count) ?? count, error: null };
    }
    then(resolve, reject) { return this.result().then(resolve, reject); }
  }
  const client = {
    auth: { async getUser() { calls.user++; await state.afterUser?.(calls.user, state); return { data: { user: state.userId ? { id: state.userId } : null }, error: state.authError ? { message: secret } : null }; }, onAuthStateChange(cb) { listener = cb; return { data: { subscription: { unsubscribe() { calls.unsubscribed++; listener = undefined; } } } }; } },
    functions: { async invoke(name, options) {
      assert.equal(name, 'tenouttaten-internal'); assert.equal(options.body.action, 'admin_manager_snapshot');
      return { data: { data: state.internalData ?? { rows: Object.fromEntries(Object.keys(fixture()).map(table => [table, []])), internal_sessions: [], analyzer_reports: [], analyzer_media: [], assessments: [], captures: [], journal: [] }, error: null }, error: null };
    } },
    from(table) { assert.ok(Object.hasOwn(tables, table), `Only verified table: ${table}`); calls.from.push(table); return new Query(table); },
    rpc(name, args) {
      assert.ok(['is_admin', 'my_journal', ...(state.allowJobWrites ? ['admin_offer_job', 'tenouttaten_manager_review'] : [])].includes(name), `No unapproved RPC: ${name}`); calls.rpc.push([name, args]);
      return { abortSignal() { return this; }, then(resolve, reject) { return Promise.resolve().then(async () => {
        await state.afterRpc?.(name, state);
        if (name === 'is_admin') return { data: state.admin, error: state.adminError ? { message: secret } : null };
        if (name === 'tenouttaten_manager_review') {
          const row = tables.jobs.find(row => row.id === args.p_job_id);
          if (!row || row.updated_at !== args.p_expected || row.status !== 'awaiting_qc') return { data: null, error: { code: 'conflict' } };
          row.status = args.p_decision === 'approve' ? 'approved' : 'corrections_required';
          row.updated_at = new Date(Date.parse(row.updated_at) + 1).toISOString();
          return { data: null, error: null };
        }
        if (name === 'admin_offer_job') { const row = tables.jobs.find(row => row.id === args.p_job_id); row.offer_status = 'offered'; return { data: null, error: null }; }
        return { data: state.journalData ?? [{ at: END, kind: 'notice', title: 'Caller journal', body: null, link: '/admin/calendar' }], error: state.journalError ? state.journalFailure ?? { message: secret } : null };
      }).then(resolve, reject); } };
    },
    storage: { from(bucket) {
      assert.ok(['job-photos', 'reference-photos', 'receipts'].includes(bucket));
      return {
        async createSignedUrl(path, expires) { calls.signed.push([bucket, path, expires]); await state.afterSign?.(path, state); if (state.signThrow) throw state.signThrow; if (state.signError) return { data: null, error: state.signFailure ?? { message: secret } }; return { data: { signedUrl: state.signedUrl ?? `${ORIGIN}/storage/v1/object/sign/${bucket}/${path}?token=EXPIRING-TEST` }, error: null }; },
        download(path, transform, params) { calls.downloads.push([bucket, path, transform, params]); return { async asStream() {
          await state.afterDownload?.(path, state);
          if (state.downloadError === path) return { data: null, error: state.downloadFailure ?? { message: secret } };
          if (state.downloadThrow === path) throw state.downloadThrownError ?? Error(secret);
          const bytes = state.bytes?.[path] ?? png;
          const stream = new ReadableStream({ start(controller) { if (state.streamError === path) { controller.error(Error(secret)); return; } controller.enqueue(new Uint8Array(bytes)); controller.close(); } });
          return { data: stream, error: null };
        } }; },
        upload() { calls.writes.push('storage upload'); throw Error('Forbidden upload'); }, remove() { calls.writes.push('storage remove'); throw Error('Forbidden remove'); },
      };
    } },
  };
  return { client, tables, state, calls, api: createOpsManagerGateway(client, { onAuthFailure: options.onAuthFailure }), changeUser(userId, event = 'SIGNED_IN') { state.userId = userId; listener?.(event, userId ? { user: { id: userId } } : null); } };
}
function ok(result) { assert.equal(result.ok, true, result.error); return result.value; }
function error(result, code, pattern) { assert.equal(result.ok, false); if (code) assert.equal(result.code, code); if (pattern) assert.match(result.error, pattern); assert.doesNotMatch(result.error, /DO-NOT-EXPOSE|SECRET|jwt=|private\.invalid/); return result; }
const snapshot = async (f) => ok(await f.api.getSnapshot());

test('no configured client fails closed and requires the existing authenticated active-admin OPS client', async () => {
  const api = createOpsManagerGateway(); assert.equal(api.hasPendingReview(), false);
  assert.match(OPS_MANAGER_UNAVAILABLE, /existing configured, authenticated RoyalSTR OPS client/);
  assert.match(OPS_MANAGER_UNAVAILABLE, /active admin.*No separate backend or practice client/);
  for (const method of ['getSnapshot', 'getMedia', 'assign', 'createManual', 'reschedule', 'cancel', 'review', 'retryReview']) error(await api[method]({}), 'unsupported');
});
test('real native projection keeps job snapshots separate from current templates, exact fields and no invented quantities/history', async () => {
  const f = fake(), s = await snapshot(f), j = s.jobs[0];
  assert.equal(s.mode, 'ops'); assert.equal(s.connected, true); assert.equal(s.properties[0].address, '');
  assert.equal(s.properties[0].opsConfiguration, true); assert.equal(s.properties[0].configurationAvailable, true); assert.equal(s.properties[1].configurationAvailable, false);
  assert.match(s.properties[0].image, /storage\/v1\/object\/sign\/reference-photos/); assert.equal(s.properties[0].heroMedia, null);
  assert.equal(s.properties[0].rooms[0].name, 'Native kitchen'); assert.equal(j.rooms[0].name, 'Snapshot kitchen');
  assert.equal(j.rooms[0].instructions, 'Copied instructions (not current)'); assert.equal(j.rooms[0].notes, 'Actual cleaner notes');
  assert.deepEqual(j.rooms[0].checks, [{ id: CHECK, label: 'Copied task', checked: true }]); assert.equal(j.rooms[0].notApplicable, true); assert.equal(j.rooms[0].status, 'done');
  assert.deepEqual(j.progress, { completed: 1, total: 1 }); assert.equal(j.evidenceCount, 4); assert.equal(j.source, 'hospitable');
  assert.equal(j.inventory[0].name, 'Historical coffee'); assert.equal(j.inventory[0].expected, 4); assert.equal(j.inventory[0].actual, 0); assert.equal(j.inventory[0].low, true); assert.equal(j.inventory[0].id, COUNT);
  assert.equal(s.properties[0].inventory[0].name, 'Current renamed coffee'); assert.equal(j.inventory[0].unit, ''); assert.deepEqual(j.inventory[0].photoIds, []);
  assert.equal(j.purchases[0].quantity, null); assert.equal(j.purchases[0].actualQuantity, null); assert.equal(j.purchases[0].amountMinor, 115); assert.equal(j.purchases[0].nativeStatus, 'paid'); assert.equal(j.purchases[0].paidAt, END);
  assert.equal(j.issues[0].nativeStatus, 'in_progress'); assert.equal(j.issues[0].safetyAcknowledged, null); assert.equal(j.issues[0].location, 'Recorded section label'); assert.equal(j.issues[0].urgency, 'urgent'); assert.equal(j.issues[0].category, 'pests');
  assert.equal(j.submission.revision, null); assert.equal(j.submission.localOnly, false); assert.equal(j.submission.firstSubmittedAt, END); assert.equal(j.submission.id, JOB);
  assert.deepEqual(j.review, { status: 'pending', note: '', at: null, localOnly: false }); assert.deepEqual(j.reviewHistory, []); assert.equal(j.readiness, 'guest_ready_minor');
  assert.equal(j.feeMinor, 6510); assert.equal(j.currency, 'CAD'); assert.equal(j.paymentStatus, 'unpaid'); assert.equal(j.canReview, true); assert.equal(j.canEditSchedule, false);
  assert.deepEqual(j.native, { status: 'awaiting_qc', offerStatus: 'accepted', arrivalConfirmedAt: '2026-12-05T17:00:00Z', checkinVerification: 'verified', checkoutVerification: 'failed', isTest: false, lateGraceMinutes: 17, paidAt: null, submissionHistoryAvailable: false, evidenceIsImmutableOriginal: false, incompleteCheckout: false, incompleteReason: null, incompleteOpenRooms: null, readinessNote: 'Cleaner declaration, not QC note' });
  assert.deepEqual(j.finalChecks, []); assert.deepEqual(s.properties[0].finalChecks, []);
  assert.equal(s.cleaners.find((c) => c.id === TEST).isTest, true); assert.match(s.cleaners.find((c) => c.id === ADMIN).note, /admin.*not cleaner/); assert.equal(s.cleaners.find((c) => c.id === OTHER).active, false);
  assert.equal(s.notifications.length, 1); assert.equal(s.notifications[0].jobId, null); assert.equal(s.notifications[0].delivery, 'recorded'); assert.equal(s.notifications[0].readAt, END);
  assert.deepEqual(s.journal, [{ at: END, kind: 'notice', title: 'Caller journal', body: '', link: '/admin/calendar' }]);
  assert.deepEqual(s.capabilities, { assignments: 'native', manualJobs: 'native', qc: 'native', hospitable: true, notifications: true, sharedHistory: true, googleSheets: false, fees: true });
  assert.deepEqual(s.opsWrites, { manualJobs:true,assignments:true,qcApproval:true,callerId:ADMIN,assignableIds:[CLEANER] });
  assert.ok(s.warnings.some((w) => /save plus offer is not atomic.*offers are never automatically retried/.test(w)));
  assert.ok(s.warnings.some((w) => /Reservation\/booking records, guest messaging and payments are not edited/.test(w)));
  for (const pattern of [/CURRENT submission/, /CAD.*no currency/, /not immutable camera/, /not an exhaustive/]) assert.ok(s.warnings.some((w) => pattern.test(w)));
  assert.ok(f.calls.user >= 4); assert.equal(f.calls.rpc.filter(([n]) => n === 'is_admin').length, 2);
  assert.deepEqual(f.calls.writes, []); assert.equal(f.calls.downloads.length, 0);
  assert.ok(f.calls.reads.every((r) => !r.columns.includes('reservation_id') && !r.columns.includes('cover_photo_path')));
});
test('foreign-property reservation with matching external pair never links to a job', async () => {
  const f = fake(); f.tables.reservations[0].property_id = FOREIGN;
  const s = await snapshot(f); assert.equal(s.jobs[0].reservationLabel, null); assert.equal(s.reservations[0].jobId, null);
});
test('real external pair AND property pairing is stable, including cancelled work and inactive bookings', async () => {
  const f = fake(); f.tables.reservations[0].active = false; f.tables.jobs[0].status = 'cancelled';
  const s = await snapshot(f); assert.equal(s.reservations[0].jobId, JOB); assert.equal(s.jobs[0].cancelled, true); assert.match(s.jobs[0].reservationLabel, /inactive/);
});
test('manual, unknown imported and seed sources are distinct; seed/test verification is not GPS proof', async () => {
  for (const [source, cleaner, expected, isTest] of [[null, CLEANER, 'manual', false], ['unknown-import', CLEANER, 'ops', false], ['seed', CLEANER, 'ops', true], ['hospitable', TEST, 'hospitable', true]]) {
    const f = fake(); f.tables.jobs[0] = job({ external_source: source, cleaner_id: cleaner }); const j = (await snapshot(f)).jobs[0];
    assert.equal(j.source, expected); assert.equal(j.native.isTest, isTest); assert.equal(j.attendance.verified, !isTest); assert.equal(j.native.checkinVerification, 'verified');
  }
});
test('manual pending/approved/rejected and failed verification never become GPS attendance', async () => {
  for (const verification of ['manual_pending', 'manual_approved', 'manual_rejected', 'failed', 'not_checked']) {
    const f = fake(); f.tables.jobs[0].checkin_verification = verification; const j = (await snapshot(f)).jobs[0]; assert.equal(j.attendance.verified, false); assert.equal(j.native.checkinVerification, verification);
  }
});
test('native statuses, cleaner readiness and review state are independent without fake QC note or timestamp', async () => {
  for (const [status, review] of [['approved', 'approved'], ['corrections_required', 'changes_requested'], ['not_guest_ready', 'pending']]) {
    const f = fake(); Object.assign(f.tables.jobs[0], { status, readiness: 'not_guest_ready', fee: null, pay_type: 'hourly' }); const j = (await snapshot(f)).jobs[0];
    assert.equal(j.native.status, status); assert.equal(j.readiness, 'not_guest_ready'); assert.equal(j.review.status, review); assert.equal(j.review.note, ''); assert.equal(j.review.at, null); assert.equal(j.feeMinor, null);
  }
});
test('unfinished work has unknown ongoing duration, no submission and no fabricated count/final checks', async () => {
  const f = fake(); Object.assign(f.tables.jobs[0], { status: 'in_progress', checked_out_at: null, submitted_at: null, readiness: null }); f.tables.supply_counts = []; f.tables.job_sections[0].status = 'needs_attention';
  const j = (await snapshot(f)).jobs[0]; assert.equal(j.attendance.durationSeconds, null); assert.equal(j.submission, null); assert.equal(j.review, null); assert.equal(j.readiness, 'unknown'); assert.deepEqual(j.inventory, []); assert.equal(j.rooms[0].status, 'in_progress'); assert.deepEqual(j.progress, { completed: 0, total: 1 });
});
test('decimal major money conversion keeps zero/null exact and never calculates historical pay', () => {
  assert.equal(majorToMinor('1.15'), 115); assert.equal(majorToMinor(0.29), 29); assert.equal(majorToMinor('65.1'), 6510); assert.equal(majorToMinor(0), 0); assert.equal(majorToMinor(null), null); assert.equal(majorToMinor('-0.01'), -1);
  for (const value of [NaN, Infinity, '1.001', 'secret', '999999999999999999999']) assert.throws(() => majorToMinor(value));
});
test('optional caller journal failure is clearly unavailable, not empty successful shared history', async () => {
  for (const options of [{ journalError: true }, { journalData: [{ at: END, kind: 'x', title: 'x', body: null, link: 'https://untrusted.invalid' }] }]) {
    const s = await snapshot(fake(fixture(), options)); assert.equal(s.journal, undefined); assert.equal(s.capabilities.sharedHistory, false); assert.ok(s.warnings.some((w) => /my_journal is unavailable/.test(w)));
  }
});
test('deterministic pages read over 1000 native jobs and count/read every table without silent truncation', async () => {
  const f = fake(); f.tables.jobs = Array.from({ length: 1005 }, (_, n) => job({ id: id(1000 + n), external_source: null, external_id: null, submitted_at: null, checked_in_at: null, checked_out_at: null, status: 'scheduled' }));
  for (const table of ['job_sections', 'job_items', 'photos', 'issues', 'supply_counts', 'supply_runs', 'reservations']) f.tables[table] = [];
  const s = await snapshot(f); assert.equal(s.jobs.length, 1005); const pages = f.calls.reads.filter((r) => r.table === 'jobs'); assert.equal(pages.length, 6);
  assert.deepEqual(pages[5].bounds, [1000, 1199]); assert.ok(pages.every((r) => r.count === 'exact' && r.orders[0][0] === 'id' && r.orders[0][1].ascending === true));
});
test('server short cap, missing exact count, pagination drift and duplicate identity all fail explicitly', async () => {
  const f = fake(); f.tables.jobs = Array.from({ length: 205 }, (_, n) => job({ id: id(1000 + n), external_source: null, external_id: null }));
  for (const options of [{ cap: 1 }, { missingCount: 'jobs' }, { overrideCount: (t, range, count) => t === 'jobs' && range[0] > 0 ? count + 1 : count }, { duplicatePage: 'jobs' }]) error(await fake(structuredClone(f.tables), options).api.getSnapshot(), 'storage', /pagination|count/);
});
test('read bounds fail instead of truncating an otherwise authorized database', async () => {
  const f = fake(fixture(), { overrideCount: (t, range, count) => t === 'jobs' ? LIMITS.rowsPerTable + 1 : count }); error(await f.api.getSnapshot(), 'storage', /row bound/);
});
test('every core table failure fails closed; null data and thrown token-bearing errors never produce empty success', async () => {
  for (const table of Object.keys(fixture())) error(await fake(fixture(), { failTable: table }).api.getSnapshot(), table === 'profiles' ? 'auth' : 'storage');
  error(await fake(fixture(), { nullTable: 'jobs' }).api.getSnapshot(), 'storage'); error(await fake(fixture(), { throwTable: 'photos' }).api.getSnapshot(), 'storage');
});
test('fresh getUser, active server admin profile AND is_admin are required for both read methods', async () => {
  for (const options of [{ userId: null }, { authError: true }, { admin: false }, { adminError: true }, { profileError: true }]) {
    for (const method of ['getSnapshot', 'getMedia']) { const f = fake(fixture(), options); error(await f.api[method](JOB), 'auth'); assert.equal(f.calls.downloads.length, 0); }
  }
  for (const patch of [{ active: false }, { role: 'cleaner' }]) { const f = fake(); Object.assign(f.tables.profiles[0], patch); error(await f.api.getSnapshot(), 'auth'); assert.equal(f.calls.rpc.length, 0); }
});
test('silent user switch while reading refuses old result and permanently invalidates adapter', async () => {
  const f = fake(); f.state.afterQuery = (table, query, state) => { if (table === 'photos') state.userId = OTHER; };
  error(await f.api.getSnapshot(), 'auth'); f.state.userId = ADMIN; error(await f.api.getSnapshot(), 'auth', /changed/);
});
test('profile deactivation before returning data is caught by final server check', async () => {
  const f = fake(); f.state.afterRpc = (name) => { if (name === 'my_journal') f.tables.profiles[0].active = false; }; error(await f.api.getSnapshot(), 'auth');
});
test('auth event clears memory signed paths and refuses later old-adapter snapshot/media', async () => {
  const f = fake(); await snapshot(f); const signed = f.calls.signed.length; await snapshot(f); assert.equal(f.calls.signed.length, signed, 'only in-memory signed URL reuse');
  f.changeUser(ADMIN, 'TOKEN_REFRESHED'); await snapshot(f); assert.ok(f.calls.signed.length > signed);
  f.changeUser(OTHER); error(await f.api.getSnapshot(), 'auth'); error(await f.api.getMedia(JOB), 'auth'); assert.equal(f.calls.downloads.length, 0);
});
test('auth change during signing never returns an old caller URL snapshot', async () => {
  const f = fake(); f.state.afterSign = () => f.changeUser(null, 'SIGNED_OUT'); error(await f.api.getSnapshot(), 'auth');
});
test('native mutations reject invalid input after fresh authorization without writes, assignment RPCs or queues', async () => {
  const f = fake();
  for (const [method, pattern] of [['assign', /valid OPS job UUID/], ['createManual', /valid OPS manual job request UUID/], ['reschedule', /valid OPS job UUID/], ['cancel', /valid OPS job UUID/], ['review', /valid QC decision/]]) {
    const auth = f.calls.user;
    error(await f.api[method]({}), 'validation', pattern);
    assert.ok(f.calls.user > auth, `${method} must check current server authority`);
  }
  error(await f.api.retryReview(), 'unsupported', /No OPS review is queued.*no decision or offer is automatically retried/);
  assert.equal(f.api.hasPendingReview(), false); assert.deepEqual(f.calls.writes, []);
  assert.ok(f.calls.rpc.every(([name]) => name === 'is_admin')); assert.ok(f.calls.from.every((table) => table === 'profiles'));
});
test('native mutations cannot bypass fresh auth, active admin profile and is_admin checks', async () => {
  for (const options of [{userId:null}, {authError:true}, {admin:false}, {adminError:true}, {profileError:true}]) {
    for (const method of ['assign','createManual','reschedule','cancel','review']) {
      const messages = [], f = fake(fixture(), {...options,onAuthFailure:(message)=>messages.push(message)});
      error(await f.api[method]({}), 'auth'); assert.deepEqual(messages,[AUTH_FAILURE]);
      assert.deepEqual(f.calls.writes,[]); assert.ok(f.calls.rpc.every(([name])=>name==='is_admin')); assert.ok(f.calls.from.every((table)=>table==='profiles'));
      f.api.dispose();
    }
  }
});
test('getMedia downloads actual stored bytes only from private buckets with precise native scope keys', async () => {
  const f = fake(), records = ok(await f.api.getMedia(JOB)); assert.equal(records.length, 6);
  for (const r of records) { assert.ok(r.blob instanceof Blob); assert.deepEqual(Buffer.from(await r.blob.arrayBuffer()), png); assert.equal(r.type, 'image/png'); assert.equal(r.size, png.length); assert.equal(r.jobId, JOB); assert.equal(Object.hasOwn(r, 'path'), false); assert.equal(Object.hasOwn(r, 'signedUrl'), false); }
  assert.equal(records.find((r) => r.id === PHOTO).key, SECTION); assert.equal(records.find((r) => r.id === ISSUE_PHOTO).key, ISSUE);
  const reference = records.find((r) => r.scope === 'reference'); assert.equal(reference.key, SECTION); assert.notEqual(reference.key, SOURCE_SECTION); assert.equal(reference.order, 2);
  assert.equal(records.find((r) => r.scope === 'hero').key, PROPERTY);
  assert.equal(records.filter((r) => r.scope === 'purchase').length, 2); assert.ok(records.filter((r) => r.scope === 'purchase').every((r) => r.key === RUN));
  assert.equal(f.calls.signed.length, 0); assert.ok(f.calls.downloads.every(([, , transforms, params]) => Object.keys(transforms).length === 0 && params.cache === 'no-store' && params.signal instanceof AbortSignal));
  assert.deepEqual([...new Set(f.calls.downloads.map(([b]) => b))].sort(), ['job-photos', 'receipts', 'reference-photos']);
  await f.api.getMedia(JOB); assert.equal(f.calls.downloads.length, 12, 'no confidential Blob caching');
});
test('unknown/invalid current job never downloads evidence from caller-supplied keys', async () => {
  for (const value of [id(999), 'practice-willow', `${JOB}/file.jpg`, '', null]) { const f = fake(); error(await f.api.getMedia(value), 'validation'); assert.equal(f.calls.downloads.length, 0); }
});
test('any missing associated evidence/receipt/reference/hero file aborts the whole media result without leaking keys/errors', async () => {
  for (const path of [`${JOB}/evidence.jpg`, `${CLEANER}/receipt.jpg`, `${PROPERTY}/reference.jpg`, `${PROPERTY}/hero.jpg`]) { const f = fake(fixture(), { downloadError: path }); error(await f.api.getMedia(JOB), 'storage', /stored media/); }
  error(await fake(fixture(), { downloadThrow: `${JOB}/evidence.jpg` }).api.getMedia(JOB), 'storage');
  error(await fake(fixture(), { streamError: `${JOB}/evidence.jpg` }).api.getMedia(JOB), 'storage');
  error(await fake(fixture(), { bytes: { [`${JOB}/evidence.jpg`]: Buffer.from('not media') } }).api.getMedia(JOB), 'storage', /unrecognized/);
});
test('auth switch during download refuses all Blobs, with no cached records for next user', async () => {
  const f = fake(); f.state.afterDownload = () => f.changeUser(OTHER); error(await f.api.getMedia(JOB), 'auth'); error(await f.api.getMedia(JOB), 'auth'); assert.equal(f.calls.downloads.length, 1);
});
test('foreign property/job/item/issue/reference/receipt paths fail association checks before download', async () => {
  const alters = [(t) => t.photos[0].property_id = FOREIGN, (t) => t.photos[0].storage_path = `${FOREIGN}/bad.jpg`, (t) => t.photos[0].job_item_id = id(999), (t) => t.issues[0].job_section_id = id(999), (t) => t.reference_photos[0].property_id = FOREIGN, (t) => t.reference_photos[0].storage_path = `${FOREIGN}/ref.jpg`, (t) => t.supply_runs[0].receipt_photo_path = `${ADMIN}/receipt.jpg`, (t) => t.properties[0].photo_path = `${PROPERTY}/../escape.jpg`];
  for (const alter of alters) { const f = fake(); alter(f.tables); error(await f.api.getMedia(JOB), 'storage', /association/); assert.equal(f.calls.downloads.length, 0); }
});
test('signed URL failure and public URL substitution fail snapshot rather than silently omitting referenced media', async () => {
  for (const options of [{ signError: true }, { signedUrl: 'https://public-cdn.invalid/home.jpg' }]) error(await fake(fixture(), options).api.getSnapshot(), 'storage');
});
test('removed reference source does not invent historical refs; unsectioned and inventory photos keep job keys', async () => {
  const f = fake(); f.tables.job_sections[0].source_section_id = null; f.tables.photos[0].job_section_id = null; f.tables.photos[0].job_item_id = null; f.tables.photos[0].photo_type = 'arrival';
  f.tables.photos.push({ ...f.tables.photos[0], id: id(99), photo_type: 'inventory', storage_path: `${JOB}/stock.jpg` });
  const records = ok(await f.api.getMedia(JOB)); assert.equal(records.filter((r) => r.scope === 'reference').length, 0); assert.equal(records.find((r) => r.id === PHOTO).key, JOB); assert.equal(records.find((r) => r.id === id(99)).scope, 'inventory'); assert.equal(records.find((r) => r.id === id(99)).key, JOB);
});
test('deleted supply item identity preserves recorded historical name/par rather than current labels', async () => {
  const f = fake(); f.tables.supply_counts[0].supply_item_id = null; const j = (await snapshot(f)).jobs[0]; assert.equal(j.inventory[0].name, 'Historical coffee'); assert.equal(j.inventory[0].expected, 4);
});

test('media count and receipt streaming byte bounds fail before claiming full evidence', async () => {
  const f = fake(); f.tables.photos = Array.from({ length: LIMITS.mediaPerJob + 1 }, (_, n) => ({ ...f.tables.photos[0], id: id(2000 + n), storage_path: `${JOB}/file-${n}.jpg` }));
  error(await f.api.getMedia(JOB), 'storage', /media count bound/); assert.equal(f.calls.downloads.length, 0);
  const oversized = Buffer.alloc(LIMITS.receiptBytes + 1); png.copy(oversized);
  const g = fake(fixture(), { bytes: { [`${CLEANER}/receipt.jpg`]: oversized } }); error(await g.api.getMedia(JOB), 'storage', /byte bound/);
  error(await fake(fixture(), { bytes: { [`${JOB}/evidence.jpg`]: Buffer.alloc(0) } }).api.getMedia(JOB), 'storage', /empty associated/);
});
test('private signed URL must refer to the actual associated configuration path, not another private key', async () => {
  error(await fake(fixture(), { signedUrl: `https://fake.invalid/storage/v1/object/sign/reference-photos/${FOREIGN}/secret.jpg?token=TEST` }).api.getSnapshot(), 'storage', /signed URL contract/);
});
test('bad native shapes and cross-property default template are explicit failures, never invented defaults', async () => {
  for (const alter of [(t) => delete t.jobs[0].scheduled_end, (t) => t.jobs[0].status = 'invented', (t) => t.properties[0].timezone = 'not/a-zone', (t) => t.templates[0].property_id = FOREIGN, (t) => t.photos[0].job_item_id = CHECK]) {
    const f = fake(); alter(f.tables); error(await f.api.getSnapshot(), 'storage');
  }
});

test('dispose unsubscribes once, clears caller adapter usability and never performs a network write', async () => {
  const f = fake(); await snapshot(f); const reads = f.calls.from.length, auth = f.calls.user;
  f.api.dispose(); f.api.dispose(); assert.equal(f.calls.unsubscribed, 1);
  f.changeUser(ADMIN); error(await f.api.getSnapshot(), 'auth'); error(await f.api.getMedia(JOB), 'auth');
  assert.equal(f.calls.from.length, reads); assert.equal(f.calls.user, auth); assert.deepEqual(f.calls.writes, []);
  const empty = createOpsManagerGateway(); assert.equal(typeof empty.dispose, 'function'); empty.dispose(); empty.dispose(); error(await empty.getSnapshot(), 'unsupported');
});
test('dispose aborts an active metadata read and prevents its late response from escaping', async () => {
  const f = fake(); let entered, release;
  const waiting = new Promise((resolve) => entered = resolve), gate = new Promise((resolve) => release = resolve);
  let query;
  f.state.afterQuery = async (table, current) => { if (table === 'jobs') { query = current; entered(); await gate; } };
  const reading = f.api.getSnapshot(); await waiting; f.api.dispose();
  const result = await reading; error(result, 'auth'); assert.equal(query.signal.aborted, true); assert.equal(f.calls.unsubscribed, 1); release();
  assert.equal(f.calls.signed.length, 0); assert.equal(f.calls.downloads.length, 0);
});
test('signed URLs reject every external or look-alike origin, even with a correct private bucket/path', async () => {
  assert.equal(ORIGIN, 'https://gshyqoxhlzlcscvpecah.supabase.co');
  const path = `/storage/v1/object/sign/reference-photos/${PROPERTY}/hero.jpg?token=TEST`;
  for (const origin of ['https://fake.invalid', 'https://gshyqoxhlzlcscvpecah.supabase.co.evil.invalid', 'http://gshyqoxhlzlcscvpecah.supabase.co', 'https://gshyqoxhlzlcscvpecah.supabase.co:444', 'https://evil@gshyqoxhlzlcscvpecah.supabase.co']) error(await fake(fixture(), { signedUrl: origin + path }).api.getSnapshot(), 'storage', /signed URL contract/);
});
test('signed paths expire in adapter memory and are always requested as temporary 3600-second access', async () => {
  const f = fake(); await snapshot(f); const count = f.calls.signed.length, now = Date.now;
  try { Date.now = () => now() + LIMITS.signedCacheMs + 1; await snapshot(f); } finally { Date.now = now; }
  assert.equal(f.calls.signed.length, count * 2); assert.ok(f.calls.signed.every(([bucket, , seconds]) => bucket === 'reference-photos' && seconds === 3600));
  assert.match(OPS_MANAGER_UNAVAILABLE, /authenticated RoyalSTR OPS client/); assert.match(OPS_MANAGER_UNAVAILABLE, /Sign in as an active admin/);
  f.api.dispose();
});

test('native incomplete departure preserves reason and historical room titles separately from readiness and QC', async () => {
  const f = fake();
  Object.assign(f.tables.jobs[0], { incomplete_checkout: true, incomplete_reason: 'Could not finish before guest arrival.', incomplete_open_rooms: ['Recorded bedroom', 'Recorded bathroom'], incomplete_consent_at: END, readiness: 'not_guest_ready', readiness_note: 'Clocked out before finishing. Could not finish before guest arrival.' });
  const j = (await snapshot(f)).jobs[0];
  assert.equal(j.native.incompleteCheckout, true); assert.equal(j.native.incompleteReason, 'Could not finish before guest arrival.');
  assert.deepEqual(j.native.incompleteOpenRooms, ['Recorded bedroom', 'Recorded bathroom']); assert.notEqual(j.native.incompleteOpenRooms, f.tables.jobs[0].incomplete_open_rooms);
  assert.equal(j.native.readinessNote, f.tables.jobs[0].readiness_note); assert.equal(j.readiness, 'not_guest_ready'); assert.equal(j.native.status, 'awaiting_qc');
  assert.equal(j.review.note, ''); assert.equal(j.note, 'Native instructions'); assert.equal(j.rooms[0].status, 'done');
  assert.ok(f.calls.reads.filter((r) => r.table === 'jobs').every((r) => ['incomplete_checkout', 'incomplete_reason', 'incomplete_open_rooms', 'readiness_note'].every((field) => r.columns.includes(field))));
  // Current finish_clean does not reset these flags. Never infer current status/readiness from them.
  Object.assign(f.tables.jobs[0], { status: 'approved', readiness: 'guest_ready', readiness_note: 'Later cleaner declaration' });
  const later = (await snapshot(f)).jobs[0]; assert.equal(later.native.incompleteCheckout, true); assert.equal(later.native.readinessNote, 'Later cleaner declaration'); assert.equal(later.readiness, 'guest_ready'); assert.equal(later.review.status, 'approved');
  f.api.dispose();
});
test('nullable native exception strings/arrays retain null, empty, and recorded strings without fabricated defaults', async () => {
  for (const [rooms, note, reason] of [[null, null, null], [[], '', ''], [['', 'Native room title'], 'Native declaration', 'Native reason']]) {
    const f = fake(); Object.assign(f.tables.jobs[0], { incomplete_open_rooms: rooms, readiness_note: note, incomplete_reason: reason });
    const j = (await snapshot(f)).jobs[0]; assert.deepEqual(j.native.incompleteOpenRooms, rooms); assert.equal(j.native.readinessNote, note); assert.equal(j.native.incompleteReason, reason); assert.equal(j.native.incompleteCheckout, false);
    f.api.dispose();
  }
});
test('native nullable text-array decoder rejects JSON objects, nonstrings, sparse arrays, missing fields and excessive entries', async () => {
  for (const invalid of [{ rooms: ['Kitchen'] }, [{ title: 'Kitchen' }], ['Kitchen', null], [1], 'Kitchen', undefined, Array(1), ['x'.repeat(32769)], Array(32769).fill('Kitchen')]) {
    for (const method of ['getSnapshot', 'getMedia']) {
      const f = fake(); f.tables.jobs[0].incomplete_open_rooms = invalid; error(await f.api[method](JOB), 'storage', /jobs contract/); assert.equal(f.calls.downloads.length, 0); f.api.dispose();
    }
  }
  for (const field of ['incomplete_checkout', 'incomplete_reason', 'readiness_note']) {
    const f = fake(); delete f.tables.jobs[0][field]; error(await f.api.getSnapshot(), 'storage', /jobs contract/); f.api.dispose();
  }
});
test('snapshot and media auth failures notify the host once using only the exported static safe message', async () => {
  for (const method of ['getSnapshot', 'getMedia']) {
    for (const options of [{ userId: null }, { authError: true }, { admin: false }, { adminError: true }, { profileError: true }]) {
      const messages = [], f = fake(fixture(), { ...options, onAuthFailure: (message) => messages.push(message) });
      assert.deepEqual(messages, [], 'construction does not report a speculative failure');
      error(await f.api[method](JOB), 'auth'); assert.deepEqual(messages, [AUTH_FAILURE]); assert.doesNotMatch(messages[0], /DO-NOT-EXPOSE|SECRET|jwt=|private\.invalid/);
      const authCalls = f.calls.user; error(await f.api.getSnapshot(), 'auth'); error(await f.api.getMedia(JOB), 'auth'); f.changeUser(ADMIN, 'TOKEN_REFRESHED');
      assert.equal(f.calls.user, authCalls); assert.deepEqual(messages, [AUTH_FAILURE]); f.api.dispose(); assert.deepEqual(messages, [AUTH_FAILURE]);
    }
  }
});
test('final profile and is_admin rechecks notify host when authority silently disappears after snapshot or media reads', async () => {
  for (const method of ['getSnapshot', 'getMedia']) {
    const messages = [], f = fake(fixture(), { onAuthFailure: (message) => messages.push(message) });
    if (method === 'getSnapshot') f.state.afterRpc = (name) => { if (name === 'my_journal') f.tables.profiles[0].active = false; };
    else f.state.afterDownload = () => { f.state.admin = false; };
    error(await f.api[method](JOB), 'auth'); assert.deepEqual(messages, [AUTH_FAILURE]); f.api.dispose();
  }
});
test('auth listener reports invalidation once and aborts concurrent snapshot/media work without exposing old results', async () => {
  const messages = [], f = fake(fixture(), { onAuthFailure: (message) => messages.push(message) }); await snapshot(f);
  let entered, release; const waiting = new Promise((resolve) => entered = resolve), gate = new Promise((resolve) => release = resolve);
  f.state.afterQuery = async (table) => { if (table === 'jobs') { entered(); await gate; } };
  const reading = f.api.getSnapshot(), media = f.api.getMedia(JOB); await waiting; f.changeUser(null, 'SIGNED_OUT');
  assert.deepEqual(messages, [AUTH_FAILURE]); error(await reading, 'auth'); error(await media, 'auth');
  f.changeUser(OTHER); error(await f.api.getSnapshot(), 'auth'); assert.deepEqual(messages, [AUTH_FAILURE]); assert.equal(f.calls.downloads.length, 0); release(); f.api.dispose();
});
test('core HTTP 401/403 and SQL 42501 failures invalidate snapshot/media even if getUser/profile/is_admin still say admin', async () => {
  const failures = [
    { tableStatus: 401 }, { tableStatus: 403 },
    { tableError: { message: secret, status: 401 } }, { tableError: { message: secret, statusCode: '403' } },
    { tableError: { message: secret, code: '42501' } },
    { throwTable: 'jobs', tableThrow: { message: secret, status: 403 } },
    { throwTable: 'jobs', tableThrow: { message: secret, code: '42501' } },
  ];
  for (const method of ['getSnapshot', 'getMedia']) for (const failure of failures) {
    const messages = [], f = fake(fixture(), { failTable: failure.throwTable ? undefined : 'jobs', ...failure, onAuthFailure: (message) => messages.push(message) });
    error(await f.api[method](JOB), 'auth'); assert.deepEqual(messages, [AUTH_FAILURE]); assert.equal(f.state.admin, true); assert.equal(f.calls.downloads.length, 0); f.api.dispose();
  }
});
test('private signing, download and optional journal permission failures notify host and cannot downgrade to storage/unavailable', async () => {
  for (const failure of [{ message: secret, status: 401 }, { message: secret, statusCode: '403' }, { message: secret, code: '42501' }]) {
    for (const [method, options] of [
      ['getSnapshot', { signError: true, signFailure: failure }], ['getSnapshot', { signThrow: failure }],
      ['getSnapshot', { journalError: true, journalFailure: failure }],
      ['getMedia', { downloadError: `${JOB}/evidence.jpg`, downloadFailure: failure }],
      ['getMedia', { downloadThrow: `${JOB}/evidence.jpg`, downloadThrownError: failure }],
    ]) {
      const messages = [], f = fake(fixture(), { ...options, onAuthFailure: (message) => messages.push(message) });
      error(await f.api[method](JOB), 'auth'); assert.deepEqual(messages, [AUTH_FAILURE]); f.api.dispose();
    }
  }
});
test('generic core failure reauthorizes before returning storage so a concurrent silent revoke clears stale host identity', async () => {
  const revokes = [(state) => state.userId = null, (state) => state.authError = true, (state) => state.userId = OTHER, (state, tables) => tables.profiles[0].active = false, (state, tables) => tables.profiles[0].role = 'cleaner', (state) => state.admin = false];
  for (const method of ['getSnapshot', 'getMedia']) for (const revoke of revokes) {
    const messages = [], f = fake(fixture(), { onAuthFailure: (message) => messages.push(message) }); await snapshot(f);
    f.state.failTable = 'photos'; f.state.afterQuery = (table, query, state, tables) => { if (table === 'photos') revoke(state, tables); };
    error(await f.api[method](JOB), 'auth'); assert.deepEqual(messages, [AUTH_FAILURE]); assert.equal(f.calls.downloads.length, 0); f.api.dispose();
  }
});
test('generic storage failure reauthorizes snapshot and media before returning a stale nonauth error', async () => {
  for (const method of ['getSnapshot', 'getMedia']) {
    const messages = [], f = fake(fixture(), { onAuthFailure: (message) => messages.push(message) }); await snapshot(f);
    if (method === 'getSnapshot') { f.changeUser(ADMIN, 'TOKEN_REFRESHED'); f.state.signError = true; f.state.afterSign = () => { f.tables.profiles[0].active = false; }; }
    else { f.state.downloadError = `${JOB}/evidence.jpg`; f.state.afterDownload = () => { f.tables.profiles[0].active = false; }; }
    error(await f.api[method](JOB), 'auth'); assert.deepEqual(messages, [AUTH_FAILURE]); f.api.dispose();
  }
});
test('still-authorized nonauth errors do not report auth failure and the same adapter can retry a fresh complete read', async () => {
  for (const method of ['getSnapshot', 'getMedia']) {
    const messages = [], f = fake(fixture(), { failTable: 'photos', onAuthFailure: (message) => messages.push(message) });
    error(await f.api[method](JOB), 'storage'); assert.deepEqual(messages, []); assert.equal(f.calls.rpc.filter(([name]) => name === 'is_admin').length, 2, 'fresh authority was checked after failure');
    f.state.failTable = undefined; ok(await f.api[method](JOB)); assert.deepEqual(messages, []); f.api.dispose();
  }
});
test('new adapter after permission recovery is the retry boundary; the invalidated adapter never revives', async () => {
  const messages = [], f = fake(fixture(), { failTable: 'jobs', tableError: { code: '42501', message: secret }, onAuthFailure: (message) => messages.push(message) });
  error(await f.api.getSnapshot(), 'auth'); assert.deepEqual(messages, [AUTH_FAILURE]); f.state.failTable = undefined;
  const oldReads = f.calls.reads.length; error(await f.api.getSnapshot(), 'auth'); assert.equal(f.calls.reads.length, oldReads); f.api.dispose();
  const recoveredMessages = [], recovered = createOpsManagerGateway(f.client, { onAuthFailure: (message) => recoveredMessages.push(message) });
  assert.equal(ok(await recovered.getSnapshot()).jobs[0].id, JOB); assert.equal(ok(await recovered.getMedia(JOB)).length, 6); assert.deepEqual(recoveredMessages, []);
  error(await f.api.getMedia(JOB), 'auth'); assert.deepEqual(messages, [AUTH_FAILURE]); recovered.dispose(); assert.equal(f.calls.unsubscribed, 2);
});
test('normal disposal is silent and late in-flight errors never call the old host auth callback', async () => {
  const messages = [], f = fake(fixture(), { onAuthFailure: (message) => messages.push(message) }); await snapshot(f);
  let entered, release; const waiting = new Promise((resolve) => entered = resolve), gate = new Promise((resolve) => release = resolve);
  f.state.downloadError = `${JOB}/evidence.jpg`; f.state.downloadFailure = { statusCode: '403', message: secret };
  f.state.afterDownload = async () => { entered(); await gate; };
  const media = f.api.getMedia(JOB); await waiting; f.api.dispose(); f.api.dispose(); error(await media, 'auth'); release();
  await new Promise((resolve) => setImmediate(resolve)); error(await f.api.getSnapshot(), 'auth'); error(await f.api.getMedia(JOB), 'auth');
  assert.deepEqual(messages, []); assert.equal(f.calls.unsubscribed, 1); assert.deepEqual(f.calls.writes, []);
});
test('host callback exceptions cannot leak strings or bypass permanent invalidation', async () => {
  let notified = 0; const f = fake(fixture(), { admin: false, onAuthFailure: () => { notified++; throw Error(secret); } });
  error(await f.api.getSnapshot(), 'auth'); error(await f.api.getMedia(JOB), 'auth'); assert.equal(notified, 1); f.api.dispose();
});

// Attendance fixtures are synthetic; no live GPS/provider/browser is used by these tests.
test('private attendance projection uses exact native saved GPS, timestamps and review columns separately from current settings', async () => {
  const f = fake(); Object.assign(f.tables.jobs[0], { checkin_manual_reason: 'Recorded manual reason', checkin_reviewed_by: ADMIN, checkin_reviewed_at: END });
  const s = await snapshot(f), j = s.jobs[0], p = s.properties[0];
  assert.deepEqual(j.recordedAttendance, {
    checkin: { serverTimestamp: START, latitude: 51.0123, longitude: -114.0456, accuracyMetres: 12.5, distanceMetres: 18.25, verification: 'verified' },
    checkout: { serverTimestamp: END, latitude: 51.0234, longitude: -114.0567, accuracyMetres: 21.75, distanceMetres: 1500.5, verification: 'failed' },
    externalSource: 'hospitable', checkinManualReason: 'Recorded manual reason', checkinReviewedBy: ADMIN, checkinReviewedAt: END,
  });
  assert.deepEqual(p.currentLocationConfiguration, { latitude: 51.0124, longitude: -114.0457, checkinRadiusMetres: 95, maxGpsAccuracyMetres: 125 });
  const reads = f.calls.reads.filter((r) => r.bounds);
  assert.ok(reads.filter((r) => r.table === 'jobs').every((r) => ['checkin_lat', 'checkin_lng', 'checkin_accuracy_m', 'checkin_distance_m', 'checkout_lat', 'checkout_lng', 'checkout_accuracy_m', 'checkout_distance_m', 'checkin_manual_reason', 'checkin_reviewed_by', 'checkin_reviewed_at'].every((c) => r.columns.includes(c))));
  assert.ok(reads.filter((r) => r.table === 'properties').every((r) => ['lat', 'lng', 'checkin_radius_m'].every((c) => r.columns.includes(c))));
  assert.ok(reads.filter((r) => r.table === 'app_settings').every((r) => r.columns.includes('max_gps_accuracy_m')));
  for (const read of reads) for (const absent of ['capture_timestamp', 'location_consent_at', 'checkin_radius_snapshot_m', 'checkout_exception_reason', 'incomplete_consent_at']) assert.equal(read.columns.includes(absent), false, `No invented/incorrect field ${absent}`);
  assert.deepEqual(recordedAttendanceMapData(j, p), {
    points: [{ kind: 'property', latitude: 51.0124, longitude: -114.0457 }, { kind: 'checkin', latitude: 51.0123, longitude: -114.0456 }, { kind: 'checkout', latitude: 51.0234, longitude: -114.0567 }],
    circles: [{ kind: 'property', latitude: 51.0124, longitude: -114.0457, radiusMetres: 95, currentConfiguration: true }, { kind: 'checkin', latitude: 51.0123, longitude: -114.0456, radiusMetres: 12.5, currentConfiguration: false }, { kind: 'checkout', latitude: 51.0234, longitude: -114.0567, radiusMetres: 21.75, currentConfiguration: false }],
  });
  f.tables.properties[0].lat = 50; f.tables.properties[0].checkin_radius_m = 225; f.tables.app_settings[0].max_gps_accuracy_m = 300;
  const newer = await snapshot(f);
  assert.deepEqual(newer.jobs[0].recordedAttendance, j.recordedAttendance, 'Current configuration never rewrites saved GPS, distances, metadata or statuses');
  assert.equal(newer.properties[0].currentLocationConfiguration.latitude, 50); assert.equal(newer.properties[0].currentLocationConfiguration.checkinRadiusMetres, 225);
  assert.deepEqual(f.calls.writes, []); f.api.dispose();
});
test('nullable saved GPS never falls back to property coordinates, address or the other event; zero coordinates/accuracy remain exact', async () => {
  const f = fake();
  for (const field of ['checkin_lat', 'checkin_lng', 'checkin_accuracy_m', 'checkin_distance_m', 'checkout_lat', 'checkout_lng', 'checkout_accuracy_m', 'checkout_distance_m']) f.tables.jobs[0][field] = null;
  let s = await snapshot(f), j = s.jobs[0];
  assert.equal(j.recordedAttendance.checkin.latitude, null); assert.equal(j.recordedAttendance.checkout.longitude, null);
  assert.equal(j.recordedAttendance.checkin.accuracyMetres, null); assert.equal(j.recordedAttendance.checkout.distanceMetres, null);
  assert.deepEqual(recordedAttendanceMapData(j, s.properties[0]).points, [{ kind: 'property', latitude: 51.0124, longitude: -114.0457 }]);
  Object.assign(f.tables.jobs[0], { checkin_lat: 0, checkin_lng: 0, checkin_accuracy_m: 0, checkin_distance_m: 0, checkout_lat: 1, checkout_lng: null });
  s = await snapshot(f); j = s.jobs[0];
  assert.deepEqual(j.recordedAttendance.checkin, { serverTimestamp: START, latitude: 0, longitude: 0, accuracyMetres: 0, distanceMetres: 0, verification: 'verified' });
  assert.deepEqual(recordedAttendanceMapData(j).points, [{ kind: 'checkin', latitude: 0, longitude: 0 }]);
  assert.deepEqual(recordedAttendanceMapData(j).circles, [], 'Zero accuracy is not replaced by a guessed radius');
  f.tables.properties[0].lat = null; f.tables.properties[0].lng = null;
  f.tables.jobs[0].checkin_lat = null;
  s = await snapshot(f);
  assert.deepEqual(recordedAttendanceMapData(s.jobs[0], s.properties[0]), { points: [], circles: [] });
  assert.deepEqual(recordedAttendanceMapData({}), { points: [], circles: [] }, 'Optional practice metadata remains absent');
  assert.deepEqual(f.calls.writes, []); f.api.dispose();
});
test('numeric GPS reads reject missing, nonnumeric and nonfinite data; invalid ranged GPS/negative radii are never plotted or clamped', async () => {
  for (const field of ['checkin_lat', 'checkout_lng', 'checkin_accuracy_m', 'checkout_distance_m']) {
    for (const value of [undefined, '51.01', NaN, Infinity, {}, true]) {
      const f = fake(); f.tables.jobs[0][field] = value; error(await f.api.getSnapshot(), 'storage', /jobs contract/); f.api.dispose();
    }
  }
  for (const [table, field] of [['properties', 'lat'], ['properties', 'checkin_radius_m'], ['app_settings', 'max_gps_accuracy_m']]) {
    const f = fake(); delete f.tables[table][0][field]; error(await f.api.getSnapshot(), 'storage', /contract/); f.api.dispose();
  }
  const f = fake(); Object.assign(f.tables.jobs[0], { checkin_lat: 91, checkout_lng: 181 });
  Object.assign(f.tables.properties[0], { checkin_radius_m: -1 });
  const s = await snapshot(f), j = s.jobs[0];
  assert.equal(j.recordedAttendance.checkin.latitude, 91); assert.equal(j.recordedAttendance.checkout.longitude, 181);
  assert.deepEqual(recordedAttendanceMapData(j, s.properties[0]), { points: [{ kind: 'property', latitude: 51.0124, longitude: -114.0457 }], circles: [] });
  f.api.dispose();
});
test('seed/test bypass keeps native saved results and missing GPS honest without conferring physical attendance verification', async () => {
  for (const [source, cleaner] of [['seed', CLEANER], ['hospitable', TEST]]) {
    const f = fake(); Object.assign(f.tables.jobs[0], { external_source: source, cleaner_id: cleaner, checkin_lat: null, checkin_lng: null });
    const s = await snapshot(f), j = s.jobs[0];
    assert.equal(j.native.isTest, true); assert.equal(j.attendance.verified, false);
    assert.equal(j.recordedAttendance.checkin.verification, 'verified'); assert.equal(j.recordedAttendance.checkin.latitude, null);
    assert.equal(recordedAttendanceMapData(j, s.properties[0]).points.some((p) => p.kind === 'checkin'), false);
    f.api.dispose();
  }
});
test('recorded map source is opt-in, dynamic/local, private-print excluded and never collects GPS or interpolates popup HTML', async () => {
  const source = await readFile(join(project, 'src/manager/RecordedAttendanceMap.tsx'), 'utf8');
  const detail = await readFile(join(project, 'src/manager/ManagerCleanDetail.tsx'), 'utf8');
  const css = await readFile(join(project, 'src/manager/recordedAttendance.css'), 'utf8');
  const auth = await readFile(join(project, 'src/manager/opsAuth.ts'), 'utf8');
  const workspace = await readFile(join(project, 'src/manager/ManagerWorkspace.tsx'), 'utf8');
  assert.match(source, /useState\(false\)/); assert.match(source, /if \(!open/); assert.match(source, /View recorded map/);
  assert.match(source, /import\("leaflet"\)/); assert.match(source, /import\("leaflet\/dist\/leaflet\.css"\)/); assert.match(source, /import\("\.\/recordedAttendance\.css"\)/);
  assert.match(source, /https:\/\/tile\.openstreetmap\.org\/\{z\}\/\{x\}\/\{y\}\.png/);
  assert.match(source, /OpenStreetMap.*contributors/); assert.match(source, /textContent =/); assert.match(source, /\.bindPopup\(popup\)/);
  assert.doesNotMatch(source, /navigator\.geolocation|getCurrentPosition|watchPosition|localStorage|sessionStorage|indexedDB|innerHTML|dangerouslySetInnerHTML/);
  assert.match(source, /map\.remove\(\)/); assert.match(source, /current = false/); assert.match(source, /beforeprint/);
  assert.match(source, /Seed\/test attendance warning/); assert.match(source, /not captured event radius/); assert.match(source, /Not recorded/);
  assert.match(detail, /\{live && <RecordedAttendanceMap/); assert.match(detail, /key=\{`\$\{job\.id\}:\$\{job\.revision\}`\}/);
  assert.match(css, /@media print\s*\{\s*\.rc-recorded-attendance\s*\{ display: none !important;/);
  assert.match(auth, /cache: "no-store"/);
  const csv = workspace.slice(workspace.indexOf('function exportCsv('), workspace.indexOf('function exportCsv(') + 5200);
  assert.doesNotMatch(csv, /recordedAttendance|currentLocationConfiguration|checkin_lat|checkout_lat/);
});

// Production operation fixtures only. These never contact Supabase or mutate live records.
function businessFake(patch = {}, options = {}) {
  const tables = fixture();
  tables.jobs[0] = job({ created_by: OTHER, status: 'scheduled', checked_in_at: null, checked_out_at: null, submitted_at: null, readiness: null, ...patch });
  tables.properties.forEach(property => { property.archived_at = null; });
  tables.profiles.find(profile => profile.id === OTHER).active = true;
  return fake(tables, { allowJobWrites: true, ...options });
}
const currentRevision = f => `ops-current:${f.tables.jobs[0].updated_at}`;

test('ordinary manual/imported jobs are editable without owner labels, ownership or test flags', async () => {
  for (const source of [null, 'hospitable', 'unknown-import', 'seed']) {
    const f = businessFake({ external_source: source, external_id: source ? 'business-reference' : null });
    const projected = (await snapshot(f)).jobs[0];
    assert.equal(projected.canEditSchedule, true, String(source));
    assert.equal(projected.opsTestJob, false);
    const before = structuredClone(f.tables.jobs[0]);
    const result = ok(await f.api.reschedule({ jobId: JOB, expectedRevision: currentRevision(f), scheduledStartAt: '2026-12-05T18:30:00.000Z' }));
    assert.equal(result.jobs[0].scheduledStartAt, '2026-12-05T18:30:00.000Z');
    assert.deepEqual(Object.keys(f.calls.writes[0].payload).sort(), ['scheduled_end', 'scheduled_start']);
    for (const field of ['external_source', 'external_id', 'created_by', 'special_instructions', 'fee', 'payment_status', 'next_guest_checkin_at']) assert.equal(f.tables.jobs[0][field], before[field]);
    f.api.dispose();
  }
});

test('ordinary cleaning assignment and cancellation write real native fields without owner-test provenance', async () => {
  const f = businessFake();
  ok(await f.api.assign({ jobId: JOB, cleanerId: OTHER, expectedRevision: currentRevision(f) }));
  assert.deepEqual(f.calls.writes[0].payload, { cleaner_id: OTHER, status: 'scheduled' });
  assert.equal(f.tables.jobs[0].cleaner_id, OTHER);
  assert.equal(ok(await f.api.cancel({ jobId: JOB, expectedRevision: currentRevision(f) })).jobs[0].cancelled, true);
  assert.deepEqual(f.calls.writes[1].payload, { status: 'cancelled' });
  assert.equal(f.tables.jobs.length, 1, 'cancel preserves the recorded job rather than deleting it');
  f.api.dispose();
});

test('manual job creation saves a production manual record without fictional owner-test source or instruction prefix', async () => {
  const f = businessFake();
  const input = { requestId: id(500), propertyId: PROPERTY, cleanerId: CLEANER, scheduledStartAt: START, scheduledEndAt: END, note: 'Ordinary cleaning instructions' };
  const result = ok(await f.api.createManual(input));
  const created = f.tables.jobs.find(job => job.id === input.requestId);
  assert.equal(created.external_source, null); assert.equal(created.external_id, null);
  assert.equal(created.created_by, ADMIN); assert.equal(created.special_instructions, input.note);
  assert.equal(result.jobs.find(job => job.id === input.requestId).opsTestJob, false);
  assert.equal(f.calls.writes.length, 1);
  ok(await f.api.createManual(input));
  assert.equal(f.calls.writes.length, 1, 'same identity is verified without a duplicate write');
  f.api.dispose();
});

test('submitted ordinary jobs can be approved or returned for corrections through the existing native QC RPC', async () => {
  for (const status of ['approved', 'changes_requested']) {
    const f = businessFake({ status: 'awaiting_qc', submitted_at: END, checked_in_at: START, checked_out_at: END, readiness: 'not_guest_ready' });
    assert.equal((await snapshot(f)).jobs[0].canReview, true);
    const expected = f.tables.jobs[0].updated_at, before = structuredClone(f.tables.jobs[0]);
    const result = ok(await f.api.review({ jobId: JOB, expectedRevision: currentRevision(f), status, note: status === 'changes_requested' ? 'Please finish the recorded task.' : '' }));
    assert.equal(result.jobs[0].native.status, status === 'approved' ? 'approved' : 'corrections_required');
    assert.deepEqual(f.calls.rpc.find(([name]) => name === 'tenouttaten_manager_review'), ['tenouttaten_manager_review', { p_job_id: JOB, p_expected: expected, p_decision: status === 'approved' ? 'approve' : 'corrections', p_note: status === 'changes_requested' ? 'Please finish the recorded task.' : '' }]);
    assert.deepEqual(f.calls.writes, [], 'review delegates to its existing authenticated native RPC');
    for (const field of ['readiness', 'readiness_note', 'fee', 'payment_status', 'submitted_at']) assert.equal(f.tables.jobs[0][field], before[field]);
    f.api.dispose();
  }
});

test('production scope does not remove real started/submitted/cancelled status protections or stale-revision checks', async () => {
  for (const patch of [{ status: 'in_progress', checked_in_at: START }, { submitted_at: END }, { checked_out_at: END }, { status: 'cancelled' }]) {
    for (const method of ['assign', 'reschedule', 'cancel']) {
      const f = businessFake(patch);
      error(await f.api[method]({ jobId: JOB, expectedRevision: currentRevision(f), cleanerId: OTHER, scheduledStartAt: START }), 'validation', /Only unstarted/);
      assert.deepEqual(f.calls.writes, []); f.api.dispose();
    }
  }
  const f = businessFake();
  error(await f.api.cancel({ jobId: JOB, expectedRevision: 'ops-current:stale' }), 'conflict');
  assert.deepEqual(f.calls.writes, []);
  f.state.beforeQuery = query => { if (query.action === 'update') f.tables.jobs[0].updated_at = '2026-12-05T20:00:00.000Z'; };
  error(await f.api.reschedule({ jobId: JOB, expectedRevision: currentRevision(f), scheduledStartAt: '2026-12-05T18:30:00.000Z' }), 'conflict', /Nothing was updated/);
  assert.equal(f.tables.jobs[0].scheduled_start, START); f.api.dispose();
});

test('exact server-associated internal invitation jobs still reject ordinary assignment, schedule and cancellation', async () => {
  const f = businessFake({ external_source: 'seed' });
  const internalRows = structuredClone(f.tables); internalRows.notifications = []; internalRows.reservations = [];
  f.state.internalData = { rows: internalRows, internal_sessions: [{ job_id: JOB, checked_in_at: null, checked_out_at: null, review_notes: [] }], analyzer_reports: [], analyzer_media: [], assessments: [], captures: [], journal: [] };
  const projected = (await snapshot(f)).jobs[0];
  assert.equal(projected.internalTesting, true); assert.equal(projected.canEditSchedule, false);
  for (const method of ['assign', 'reschedule', 'cancel']) error(await f.api[method]({ jobId: JOB, expectedRevision: currentRevision(f), cleanerId: OTHER, scheduledStartAt: START }), 'validation', /Internal invitation jobs retain/);
  assert.deepEqual(f.calls.writes, []); f.api.dispose();
});

test('native deletion preview and execution use the same fresh-admin authorization boundary, not public admin', async () => {
  for (const options of [{ userId: null }, { admin: false }, { profileError: true }]) {
    for (const method of ['previewDeletion', 'deleteEntity']) {
      const f = businessFake({}, options);
      const result = method === 'previewDeletion' ? await f.api.management.previewDeletion('property', PROPERTY) : await f.api.management.deleteEntity({ kind: 'property', id: PROPERTY });
      error(result, 'auth'); assert.deepEqual(f.calls.writes, []);
      assert.ok(f.calls.rpc.every(([name]) => name === 'is_admin')); f.api.dispose();
    }
  }
});

// Returning from the native cleaner screen reuses only this live gateway's last
// successful records, never browser-persisted or another caller's data.
test('last successful records are available only after a verified snapshot', async () => {
  const f = fake();
  assert.equal(f.api.getCachedSnapshot(), null);
  const value = await snapshot(f);
  assert.equal(f.api.getCachedSnapshot(), value);
  assert.equal(fake().api.getCachedSnapshot(), null);
  f.api.dispose();
  assert.equal(f.api.getCachedSnapshot(), null);
});
test('sign out immediately clears the retained records view', async () => {
  const f = fake(); await snapshot(f);
  f.changeUser(null, 'SIGNED_OUT');
  assert.equal(f.api.getCachedSnapshot(), null);
});
test('switching accounts never carries a loaded view to the new account', async () => {
  const f = fake(); await snapshot(f);
  f.changeUser(OTHER);
  assert.equal(f.api.getCachedSnapshot(), null);
});
test('a failed administrator recheck clears the last successful view', async () => {
  const f = fake(); await snapshot(f);
  f.state.admin = false;
  error(await f.api.getSnapshot(), 'auth');
  assert.equal(f.api.getCachedSnapshot(), null);
});
test('failed first reads never become a retained empty dashboard', async () => {
  const f = fake(fixture(), { failTable: 'jobs' });
  error(await f.api.getSnapshot());
  assert.equal(f.api.getCachedSnapshot(), null);
});
