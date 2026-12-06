import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

// Offline fixtures only: no credentials, browser, live DB calls, real SDK writes,
// full application builds, or simulated full user journeys.
const project = fileURLToPath(new URL('../', import.meta.url));
const temporary = await mkdtemp(join(tmpdir(), 'royalclean-ops-production-'));
after(() => rm(temporary, { recursive: true, force: true }));
execFileSync(process.execPath, [join(project, 'node_modules/typescript/bin/tsc'), '--target', 'ES2022', '--module', 'ES2022', '--moduleResolution', 'Bundler', '--lib', 'ES2022,DOM', '--strict', '--verbatimModuleSyntax', '--jsx', 'react-jsx', '--esModuleInterop', '--noEmit', join(project, 'src/manager/opsGateway.ts'), join(project, 'src/manager/ManagerWorkspace.tsx')], { cwd: project, stdio: 'pipe' });
const require = createRequire(join(project, 'package.json'));
await require('esbuild').build({ entryPoints: [join(project, 'src/manager/opsGateway.ts')], outfile: join(temporary, 'gateway.mjs'), bundle: true, platform: 'node', format: 'esm', logLevel: 'silent' });
const { createOpsManagerGateway, OPS_OWNER_TEST_SOURCE: SOURCE, OPS_OWNER_TEST_NOTE: TAG, OPS_QC_NOTE: QC_TAG, opsWriteCapabilities, opsWriteNotice, opsSavedPartial, opsOwnerTestJob } = await import(pathToFileURL(join(temporary, 'gateway.mjs')));
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ADMIN = id(1), CLEANER = id(2), OTHER = id(3), PRACTICE = id(4), PROPERTY = id(10), JOB = id(20), NEW = id(21);
const START = '2026-12-08T18:00:00.000Z', END = '2026-12-09T02:00:00.000Z', REV = '2026-12-06T00:00:00.000Z';
const SECRET = 'jwt=SECRET DO-NOT-EXPOSE https://private.invalid/token';
function job(patch = {}) {
  return { id: JOB, property_id: PROPERTY, cleaner_id: CLEANER, status: 'scheduled', scheduled_start: START, scheduled_end: END,
    next_guest_checkin_at: null, external_source: 'analyzer_test', external_id: 'existing-owner-test', special_instructions: null, created_by: null, updated_at: REV,
    checked_in_at: null, checked_out_at: null, checkin_lat: null, checkin_lng: null, checkin_accuracy_m: null, checkin_distance_m: null,
    checkout_lat: null, checkout_lng: null, checkout_accuracy_m: null, checkout_distance_m: null, checkin_verification: 'not_checked', checkout_verification: 'not_checked',
    checkin_manual_reason: null, checkin_reviewed_by: null, checkin_reviewed_at: null, arrival_confirmed_at: null, submitted_at: null, readiness: null,
    readiness_note: null, incomplete_checkout: false, incomplete_reason: null, incomplete_open_rooms: null, fee: '65.10', pay_type: 'hourly',
    additional_charges: '12.00', payment_status: 'unpaid', paid_at: null, offer_status: 'accepted', ...patch };
}
function fixture() {
  return { profiles: [
    { id: ADMIN, role: 'admin', active: true, is_test: false, full_name: 'Owner', email: null },
    { id: CLEANER, role: 'cleaner', active: true, is_test: false, full_name: 'Owner cleaner', email: null },
    { id: OTHER, role: 'cleaner', active: true, is_test: false, full_name: 'Other active cleaner', email: null },
    { id: PRACTICE, role: 'cleaner', active: true, is_test: true, full_name: 'Practice identity', email: null },
  ], properties: [{ id: PROPERTY, name: 'Currie Condo', address: null, timezone: 'America/Edmonton', archived_at: null, default_template_id: null, photo_path: null, lat: null, lng: null, checkin_radius_m: 100 }],
    templates: [], template_sections: [], template_items: [], reference_photos: [], jobs: [job()], job_sections: [], job_items: [], photos: [], issues: [], supply_items: [], supply_counts: [], supply_runs: [], notifications: [], reservations: [], app_settings: [{ id: 1, late_grace_min: 15, max_gps_accuracy_m: 100 }] };
}
function fake(options = {}) {
  const tables = fixture(), state = { userId: ADMIN, admin: true, ...options };
  const calls = { auth: 0, rpc: [], reads: [], writes: [], unsubscribed: 0 };
  let listener, revision = Date.parse(REV);
  function touch(row) { row.updated_at = new Date(++revision).toISOString(); }
  class Query {
    constructor(table) { this.table = table; this.filters = []; this.columns = []; this.bounds = null; this.max = null; this.action = 'read'; }
    select(columns, opts) { this.columns = columns.split(','); this.count = opts?.count; return this; }
    eq(key, value) { this.filters.push(['eq', key, value]); return this; }
    is(key, value) { this.filters.push(['is', key, value]); return this; }
    order() { return this; }
    range(from, to) { this.bounds = [from, to]; return this; }
    limit(max) { this.max = max; return this; }
    maybeSingle() { this.single = true; return this; }
    abortSignal(signal) { this.signal = signal; return this; }
    insert(row) { this.action = 'insert'; this.payload = structuredClone(row); return this; }
    update(row) { this.action = 'update'; this.payload = structuredClone(row); return this; }
    delete() { throw Error('DELETE is forbidden'); }
    upsert() { throw Error('UPSERT is forbidden'); }
    async result() {
      assert.equal(this.signal?.aborted, false);
      await state.beforeQuery?.(this, tables, state);
      const rows = tables[this.table];
      assert.ok(rows, `Only native table ${this.table}`);
      const matches = (row) => this.filters.every(([operation, key, value]) => operation === 'is' ? row[key] === value : value !== null && row[key] === value);
      let selected = rows.filter(matches);
      if (this.action !== 'read') {
        assert.equal(this.table, 'jobs', 'No other table is written');
        assert.equal(this.max, null, 'PK-scoped writes must not use unsupported unordered PostgREST mutation limits');
        calls.writes.push({ action: this.action, payload: this.payload, filters: structuredClone(this.filters), auth: calls.auth });
        if (state.writeError) return { data: null, error: { message: SECRET, code: state.writeErrorCode } };
        if (this.action === 'insert') {
          if (rows.some((r) => r.id === this.payload.id)) return { data: null, error: { code: '23505', message: SECRET } };
          const inserted = job({ ...this.payload, fee: null, pay_type: 'flat', additional_charges: 0 });
          touch(inserted); rows.push(inserted); selected = [inserted];
          if (state.lostInsertResponse) { state.lostInsertResponse = false; throw Error(SECRET); }
        } else {
          for (const row of selected) { Object.assign(row, this.payload); touch(row); }
          if (state.lostUpdateResponse) { state.lostUpdateResponse = false; throw Error(SECRET); }
        }
      } else calls.reads.push({ table: this.table, filters: this.filters, columns: this.columns, max: this.max });
      const count = selected.length;
      if (this.bounds) selected = selected.slice(this.bounds[0], this.bounds[1] + 1);
      if (this.max !== null) selected = selected.slice(0, this.max);
      const projected = selected.map((row) => Object.fromEntries(this.columns.map((key) => [key, row[key]])));
      await state.afterQuery?.(this, tables, state);
      return { data: this.single ? projected[0] ?? null : projected, count, error: null };
    }
    then(resolve, reject) { return this.result().then(resolve, reject); }
  }
  const client = { auth: {
    async getUser() { calls.auth++; await state.afterAuth?.(calls.auth, tables, state); return { data: { user: state.userId ? { id: state.userId } : null }, error: state.authError ? { message: SECRET } : null }; },
    onAuthStateChange(cb) { listener = cb; return { data: { subscription: { unsubscribe() { listener = null; calls.unsubscribed++; } } } }; },
  }, from(table) { return new Query(table); }, rpc(name, args) {
    assert.ok(['is_admin', 'my_journal', 'admin_offer_job'].includes(name), `Only inspected native RPC ${name}`);
    return { abortSignal(signal) { this.signal = signal; return this; }, then(resolve, reject) { return Promise.resolve().then(async () => {
      assert.equal(this.signal?.aborted, false); calls.rpc.push([name, args]);
      await state.beforeRpc?.(name, tables, state);
      if (name === 'is_admin') return { data: state.admin, error: null };
      if (name === 'my_journal') return { data: [], error: null };
      if (state.offerThrows) throw Error(SECRET);
      if (state.offerError) return { data: null, error: { message: SECRET, code: state.offerErrorCode } };
      const row = tables.jobs.find((r) => r.id === args.p_job_id);
      row.cleaner_id = args.p_cleaner; row.status = 'scheduled'; row.offer_status = 'offered'; touch(row);
      await state.afterOffer?.(tables, state);
      return { data: null, error: null };
    }).then(resolve, reject); } };
  }, storage: { from() { throw Error('No storage writes or media needed in production-write fixture'); } } };
  const api = createOpsManagerGateway(client);
  return { api, client, state, calls, tables, changeUser(userId) { state.userId = userId; listener?.('SIGNED_IN', { user: { id: userId } }); } };
}
function ok(result) { assert.equal(result.ok, true, result.error); return result.value; }
function failure(result, code, pattern) {
  assert.equal(result.ok, false); if (code) assert.equal(result.code, code); if (pattern) assert.match(result.error, pattern);
  assert.doesNotMatch(result.error, /SECRET|DO-NOT-EXPOSE|private\.invalid|jwt=/); return result;
}
const revision = (f, jobId = JOB) => `ops-current:${f.tables.jobs.find((j) => j.id === jobId).updated_at}`;
const manual = (patch = {}) => ({ requestId: NEW, propertyId: PROPERTY, cleanerId: CLEANER, scheduledStartAt: START, scheduledEndAt: END, note: 'Phone test only', ...patch });
const reschedule = (f, patch = {}) => f.api.reschedule({ jobId: JOB, expectedRevision: revision(f), scheduledStartAt: '2026-12-06T18:00:00.000Z', ...patch });
const offers = (f) => f.calls.rpc.filter(([name]) => name === 'admin_offer_job');

// Fix clock only for fixtures so native future-start offer behavior is deterministic.
const originalNow = Date.now;
Date.now = () => Date.parse('2026-12-06T06:00:00.000Z');
after(() => { Date.now = originalNow; });

test('unconfigured client stays unavailable and cannot write', async () => {
  const api = createOpsManagerGateway();
  for (const method of ['getSnapshot', 'createManual', 'assign', 'reschedule', 'cancel', 'review']) failure(await api[method]({}), 'unsupported');
});
test('live capability metadata enables existing controls without pretending practice or fake native test flags', async () => {
  const f = fake(), snapshot = ok(await f.api.getSnapshot());
  assert.equal(snapshot.mode, 'ops'); assert.equal(snapshot.connected, true);
  assert.equal(snapshot.capabilities.assignments, 'native'); assert.equal(snapshot.capabilities.manualJobs, 'native'); assert.equal(snapshot.capabilities.qc, 'native');
  assert.deepEqual(opsWriteCapabilities(snapshot), { manualJobs: true, assignments: true, qcApproval: true, callerId: ADMIN, assignableIds: [CLEANER, OTHER] });
  assert.equal(snapshot.jobs[0].canEditSchedule, true); assert.equal(opsOwnerTestJob(snapshot.jobs[0]), true);
  assert.equal(snapshot.jobs[0].native.isTest, false); assert.equal(snapshot.jobs[0].canReview, false);
  assert.ok(snapshot.warnings.some((w) => /offer.*not atomic/.test(w)));
  assert.ok(!snapshot.warnings.some((w) => /^Read only:/.test(w)));
  assert.deepEqual(f.calls.writes, []);
});
test('manual creation uses explicit UUID and actual native tags without pay, guest, seed or profile writes', async () => {
  const f = fake(), snapshot = ok(await f.api.createManual(manual()));
  const created = snapshot.jobs.find((j) => j.id === NEW);
  assert.ok(created); assert.equal(created.source, 'manual'); assert.equal(created.native.isTest, false); assert.equal(opsOwnerTestJob(created), true);
  assert.deepEqual(f.calls.writes[0].payload, { id: NEW, property_id: PROPERTY, cleaner_id: CLEANER, status: 'scheduled', scheduled_start: START, scheduled_end: END, est_duration_min: 480,
    special_instructions: `${TAG}\nPhone test only`, external_source: SOURCE, external_id: NEW, created_by: ADMIN });
  assert.deepEqual(offers(f), [['admin_offer_job', { p_job_id: NEW, p_cleaner: CLEANER }]]);
  assert.ok(f.calls.writes[0].auth >= 4); assert.match(opsWriteNotice(snapshot), /saved.*offer requested/);
});
test('retry identical manual UUID verifies existing job and never inserts or reoffers again', async () => {
  const f = fake(); ok(await f.api.createManual(manual()));
  const result = ok(await f.api.createManual(manual()));
  assert.equal(f.calls.writes.length, 1); assert.equal(offers(f).length, 1); assert.equal(f.tables.jobs.filter((j) => j.id === NEW).length, 1);
  assert.match(opsWriteNotice(result), /verified.*UUID.*No duplicate/);
  failure(await f.api.createManual(manual({ note: 'Different request' })), 'conflict', /UUID/);
  assert.equal(f.calls.writes.length, 1);
});
test('lost insert response is safely verified by same UUID on explicit retry without a duplicate or offer', async () => {
  const f = fake({ lostInsertResponse: true });
  failure(await f.api.createManual(manual()), 'storage');
  assert.equal(f.tables.jobs.filter((j) => j.id === NEW).length, 1);
  ok(await f.api.createManual(manual())); assert.equal(f.calls.writes.length, 1); assert.equal(offers(f).length, 0);
});
test('a native duplicate-key race is read back by UUID rather than reinserted or reoffered', async () => {
  const f = fake();
  f.state.beforeQuery = (query) => {
    if (query.action === 'insert' && !f.tables.jobs.some((j) => j.id === NEW)) f.tables.jobs.push(job({ ...query.payload, updated_at: REV }));
  };
  ok(await f.api.createManual(manual())); assert.equal(f.calls.writes.length, 1); assert.equal(offers(f).length, 0);
});
test('missing end, malformed UUID, duration bounds, long note and inactive/practice targets never insert', async () => {
  for (const patch of [{ scheduledEndAt: null }, { requestId: 'not-a-uuid' }, { scheduledEndAt: START }, { scheduledEndAt: '2026-12-10T02:00:00Z' }, { note: 'x'.repeat(2001) }, { cleanerId: PRACTICE }, { cleanerId: ADMIN }]) {
    const f = fake(); failure(await f.api.createManual(manual(patch)), 'validation'); assert.equal(f.calls.writes.length, 0);
  }
  for (const patch of [{ active: false }, { role: 'guest' }]) {
    const f = fake(); Object.assign(f.tables.profiles[1], patch); failure(await f.api.createManual(manual()), 'validation'); assert.equal(f.calls.writes.length, 0);
  }
});
test('past or current start follows native Calendar behavior without sending a new offer', async () => {
  const f = fake(); const s = ok(await f.api.createManual(manual({ scheduledStartAt: '2026-12-06T05:00:00Z', scheduledEndAt: '2026-12-06T07:00:00Z', cleanerId: CLEANER })));
  assert.equal(offers(f).length, 0); assert.match(opsWriteNotice(s), /no offer/); assert.equal(s.jobs.find((j) => j.id === NEW).cleanerId, CLEANER);
});
test('fresh server authentication, active admin profile and is_admin are required for every production operation', async () => {
  for (const options of [{ userId: null }, { authError: true }, { admin: false }]) {
    const f = fake(options); failure(await f.api.createManual(manual()), 'auth'); assert.equal(f.calls.writes.length, 0);
  }
  const f = fake(); ok(await f.api.getSnapshot()); f.tables.profiles[0].active = false;
  failure(await reschedule(f), 'auth'); assert.equal(f.calls.writes.length, 0);
});
test('silent session switch just before a write is reauthorized and invalidates the old adapter', async () => {
  const f = fake();
  f.state.afterQuery = (query, tables, state) => { if (query.table === 'properties' && query.single) state.userId = OTHER; };
  failure(await reschedule(f), 'auth'); assert.equal(f.calls.writes.length, 0);
  f.state.userId = ADMIN; failure(await reschedule(f), 'auth');
});
test('existing analyzer_test job can be rescheduled preserving duration and all guest/payment columns', async () => {
  const f = fake(), before = structuredClone(f.tables.jobs[0]);
  const s = ok(await reschedule(f)); assert.equal(s.jobs[0].scheduledStartAt, '2026-12-06T18:00:00.000Z'); assert.equal(s.jobs[0].scheduledEndAt, '2026-12-07T02:00:00.000Z');
  assert.deepEqual(Object.keys(f.calls.writes[0].payload).sort(), ['scheduled_end', 'scheduled_start']);
  for (const key of ['fee', 'pay_type', 'additional_charges', 'payment_status', 'paid_at', 'next_guest_checkin_at', 'external_source', 'external_id']) assert.equal(f.tables.jobs[0][key], before[key]);
  const filters = f.calls.writes[0].filters;
  for (const [operation, key, value] of [['eq', 'id', JOB], ['eq', 'updated_at', REV], ['eq', 'status', 'scheduled'], ['eq', 'external_source', 'analyzer_test'], ['is', 'created_by', null], ['is', 'special_instructions', null], ['is', 'checked_in_at', null]]) assert.ok(filters.some((f) => JSON.stringify(f) === JSON.stringify([operation, key, value])));
  assert.equal(offers(f).length, 0);
});
test('tenouttaten_test and owner-created explicitly prefixed manual jobs are editable, arbitrary manual is protected', async () => {
  for (const patch of [{ external_source: 'tenouttaten_test' }, { external_source: null, external_id: null, created_by: ADMIN, special_instructions: TAG }]) {
    const f = fake(); Object.assign(f.tables.jobs[0], patch); ok(await reschedule(f));
  }
  for (const patch of [{ external_source: null, external_id: null }, { external_source: null, external_id: null, created_by: OTHER, special_instructions: TAG }, { external_source: SOURCE, external_id: JOB, created_by: OTHER, special_instructions: TAG }]) {
    const f = fake(); Object.assign(f.tables.jobs[0], patch); failure(await reschedule(f), 'validation', /Only explicit/); assert.equal(f.calls.writes.length, 0);
  }
});
test('existing Hospitable reservation-linked records and seed work remain protected from every test mutation', async () => {
  for (const source of ['hospitable', 'seed', 'unknown-import']) {
    const f = fake(); f.tables.jobs[0].external_source = source;
    const input = { jobId: JOB, expectedRevision: revision(f), cleanerId: OTHER, scheduledStartAt: START, status: 'approved', note: '' };
    for (const method of ['assign', 'reschedule', 'cancel', 'review']) failure(await f.api[method](input), 'validation', /Only explicit/);
    assert.equal(f.calls.writes.length, 0); assert.equal(offers(f).length, 0);
  }
});
test('stale expected revision and a server race produce conflicts rather than unconditional updates', async () => {
  const f = fake(); failure(await reschedule(f, { expectedRevision: 'ops-current:old' }), 'conflict'); assert.equal(f.calls.writes.length, 0);
  const g = fake(); g.state.beforeQuery = (query, tables) => { if (query.action === 'update') tables.jobs[0].updated_at = '2026-12-06T01:00:00.000Z'; };
  failure(await reschedule(g), 'conflict', /Nothing was updated/); assert.equal(g.tables.jobs[0].scheduled_start, START);
});
test('check-in or provenance racing a conditional update blocks schedule changes', async () => {
  for (const patch of [{ status: 'in_progress', checked_in_at: START }, { checked_in_at: START }, { external_source: 'hospitable' }, { special_instructions: 'different' }]) {
    const f = fake(); f.state.beforeQuery = (query, tables) => { if (query.action === 'update') Object.assign(tables.jobs[0], patch); };
    failure(await reschedule(f), 'conflict'); assert.equal(f.tables.jobs[0].scheduled_start, START);
  }
});
test('active, submitted, cancelled work is not assignable/reschedulable/cancellable', async () => {
  for (const patch of [{ status: 'in_progress', checked_in_at: START }, { submitted_at: END }, { status: 'cancelled' }, { checked_out_at: END }]) {
    const f = fake(); Object.assign(f.tables.jobs[0], patch);
    for (const method of ['assign', 'reschedule', 'cancel']) failure(await f.api[method]({ jobId: JOB, expectedRevision: revision(f), cleanerId: OTHER, scheduledStartAt: START }), 'validation');
    assert.equal(f.calls.writes.length, 0);
  }
});
test('assignment uses native conditional save then exact offer RPC once, without pay mutation', async () => {
  const f = fake(); ok(await f.api.assign({ jobId: JOB, cleanerId: OTHER, expectedRevision: revision(f) }));
  assert.deepEqual(f.calls.writes[0].payload, { cleaner_id: OTHER, status: 'scheduled' });
  assert.deepEqual(offers(f), [['admin_offer_job', { p_job_id: JOB, p_cleaner: OTHER }]]);
  ok(await f.api.assign({ jobId: JOB, cleanerId: OTHER, expectedRevision: revision(f) })); assert.equal(f.calls.writes.length, 1); assert.equal(offers(f).length, 1);
});
test('save then failed or thrown offer reports a partial saved job and never retries the non-idempotent RPC', async () => {
  for (const options of [{ offerError: true }, { offerThrows: true }]) {
    const f = fake(options), result = failure(await f.api.createManual(manual()), 'storage', /job was saved/);
    const partial = opsSavedPartial(result); assert.equal(partial.saved, true); assert.equal(partial.jobId, NEW); assert.ok(partial.snapshot.jobs.find((j) => j.id === NEW));
    assert.equal(f.calls.writes.length, 1); assert.equal(offers(f).length, 1);
    ok(await f.api.createManual(manual())); assert.equal(f.calls.writes.length, 1); assert.equal(offers(f).length, 1);
  }
});
test('assignment save followed by offer failure retains assignment and exposes truthful partial result', async () => {
  const f = fake({ offerError: true }), result = failure(await f.api.assign({ jobId: JOB, cleanerId: OTHER, expectedRevision: revision(f) }), 'storage', /saved/);
  assert.equal(opsSavedPartial(result).snapshot.jobs[0].cleanerId, OTHER); assert.equal(f.tables.jobs[0].cleaner_id, OTHER); assert.equal(offers(f).length, 1);
});
test('auth revocation after committed save reports saved but no stale snapshot or subsequent offer', async () => {
  const f = fake(); f.state.afterQuery = (query, tables, state) => { if (query.action === 'insert') state.userId = OTHER; };
  const result = failure(await f.api.createManual(manual()), 'auth', /saved/);
  assert.equal(opsSavedPartial(result).saved, true); assert.equal(opsSavedPartial(result).snapshot, undefined); assert.equal(offers(f).length, 0);
});
test('cancel uses status-only conditional update, never DELETE or payment edits', async () => {
  const f = fake(), s = ok(await f.api.cancel({ jobId: JOB, expectedRevision: revision(f) }));
  assert.equal(s.jobs[0].cancelled, true); assert.deepEqual(f.calls.writes[0].payload, { status: 'cancelled' }); assert.equal(f.tables.jobs.length, 1);
});
test('QC approval is conditional native status only and preserves cleaner readiness/evidence/payment', async () => {
  const f = fake(); Object.assign(f.tables.jobs[0], { status: 'awaiting_qc', checked_in_at: START, checked_out_at: END, submitted_at: END, readiness: 'not_guest_ready', readiness_note: 'Cleaner declaration' });
  assert.equal(ok(await f.api.getSnapshot()).jobs[0].canReview, true);
  const s = ok(await f.api.review({ jobId: JOB, status: 'approved', note: '', expectedRevision: revision(f) }));
  assert.equal(s.jobs[0].native.status, 'approved'); assert.equal(s.jobs[0].readiness, 'not_guest_ready'); assert.equal(s.jobs[0].paymentStatus, 'unpaid');
  assert.deepEqual(f.calls.writes[0].payload, { status: 'approved' });
  assert.ok(f.calls.writes[0].filters.some((f) => f[1] === 'submitted_at' && f[2] === END));
  assert.match(opsWriteNotice(s), /readiness, evidence, fees and payment status are unchanged/);
});
test('approval notes append to actual instructions preserving cleanup and existing notes, not invented QC history', async () => {
  const f = fake();
  const original = `${TAG}\nExisting cleaner instructions`;
  Object.assign(f.tables.jobs[0], { status: 'awaiting_qc', checked_in_at: START, checked_out_at: END, submitted_at: END, special_instructions: original });
  const s = ok(await f.api.review({ jobId: JOB, status: 'approved', note: 'Owner inspected on phone', expectedRevision: revision(f) }));
  const expected = `${original}\n\n${QC_TAG}\nOwner inspected on phone`;
  assert.deepEqual(f.calls.writes[0].payload, { status: 'approved', special_instructions: expected });
  assert.equal(s.jobs[0].note, expected); assert.equal(s.jobs[0].review.note, ''); assert.deepEqual(s.jobs[0].reviewHistory, []);
  assert.match(opsWriteNotice(s), /current mutable note, not immutable QC history/);
});
test('unsupported corrections and oversized QC notes are not silently approximated or discarded; no queue exists', async () => {
  const f = fake();
  failure(await f.api.review({ jobId: JOB, status: 'changes_requested', note: 'Fix room', expectedRevision: revision(f) }), 'unsupported', /room reopening/);
  failure(await f.api.review({ jobId: JOB, status: 'approved', note: 'x'.repeat(2001), expectedRevision: revision(f) }), 'validation', /2000/);
  failure(await f.api.retryReview(), 'unsupported', /No OPS review is queued/); assert.equal(f.api.hasPendingReview(), false); assert.equal(f.calls.writes.length, 0);
});
test('RLS denial invalidates authorization and does not reveal backend errors', async () => {
  const f = fake({ writeError: true, writeErrorCode: '42501' }); failure(await reschedule(f), 'auth');
  failure(await reschedule(f), 'auth'); assert.equal(f.calls.writes.length, 1);
});
test('dispose retains auth listener cleanup and prevents production operations', async () => {
  const f = fake(); f.api.dispose(); f.api.dispose(); failure(await reschedule(f), 'auth'); assert.equal(f.calls.unsubscribed, 1); assert.equal(f.calls.writes.length, 0);
});
test('workspace exposes existing live controls, blocks offline/stale writes and displays partial saves truthfully', async () => {
  const source = await readFile(join(project, 'src/manager/ManagerWorkspace.tsx'), 'utf8');
  assert.match(source, /allowManual = live \? snapshot\.capabilities\.manualJobs === "native"/);
  assert.match(source, /allowSchedule = live \? snapshot\.capabilities\.assignments === "native"/);
  assert.match(source, /opsSavedPartial\(response\)/); assert.match(source, /partial\?\.saved\) setSavedId\(partial\.jobId\)/);
  assert.match(source, /opsSavedPartial\(result\)/); assert.match(source, /if \(readError\)/); assert.match(source, /if \(!online\)/);
  assert.match(source, /Approve OPS test QC/); assert.match(source, /required=\{live\}/);
  assert.match(source, /Owner phone test · cleanup required/);
  assert.doesNotMatch(source, /if \(live\) return \{ ok: false, code: "unsupported"/);
});

test('concurrent explicit production operations are bounded to one save without starting a second RPC', async () => {
  const f = fake(); let entered, release;
  const waiting = new Promise((resolve) => { entered = resolve; });
  const gate = new Promise((resolve) => { release = resolve; });
  f.state.beforeQuery = async (query) => { if (query.action === 'update') { entered(); await gate; } };
  const first = reschedule(f); await waiting;
  failure(await f.api.cancel({ jobId: JOB, expectedRevision: revision(f) }), 'conflict', /already in progress/);
  release(); ok(await first); assert.equal(f.calls.writes.length, 1); assert.equal(offers(f).length, 0);
});
test('archived or missing current property is rejected before creating or modifying a job', async () => {
  for (const missing of [false, true]) {
    const f = fake(); if (missing) f.tables.properties = []; else f.tables.properties[0].archived_at = REV;
    failure(await f.api.createManual(manual()), 'validation', /unarchived/);
    failure(await reschedule(f), 'validation', /unarchived/); assert.equal(f.calls.writes.length, 0);
  }
});
test('committed save followed by failed snapshot remains a truthful partial save, without fake successful empty data', async () => {
  const f = fake(); f.state.beforeQuery = (query) => { if (f.calls.writes.length && query.table === 'templates') throw Error(SECRET); };
  const result = failure(await reschedule(f), 'storage', /job was saved/);
  assert.equal(opsSavedPartial(result).saved, true); assert.equal(opsSavedPartial(result).snapshot, undefined);
  assert.equal(f.calls.writes.length, 1); assert.equal(f.tables.jobs[0].scheduled_start, '2026-12-06T18:00:00.000Z');
});
