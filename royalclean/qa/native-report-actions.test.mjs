import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const root = fileURLToPath(new URL('../', import.meta.url));
const temp = await mkdtemp(join(tmpdir(), 'native-report-actions-'));
after(() => rm(temp, { recursive: true, force: true }));
const { build } = createRequire(join(root, 'package.json'))('esbuild');
await build({ entryPoints: { service: join(root, 'src/manager/nativeReportActions.ts'), component: join(root, 'src/manager/NativeReportActions.tsx') }, outdir: temp, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', external: ['react', 'react-dom'], outExtension: { '.js': '.mjs' }, logLevel: 'silent' });
const api = await import(pathToFileURL(join(temp, 'service.mjs')));
const { prepareNativeReportAction: prepare, saveNativeReportAction: save, nativeReceiptEvidenceAvailable: evidenceAvailable, nativeReportConfirmation: confirmation } = api;
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const time = '2026-12-05T18:00:00.000Z';
const issue = extra => ({ id: id(4), property_id: id(2), job_id: id(1), job_section_id: null, section_label: 'Kitchen', category: 'appliance', urgency: 'needs_attention', notes: 'Fridge door seal torn', status: 'open', reported_by: id(3), created_at: time, resolved_at: null, resolved_by: null, ...extra });
const purchase = extra => ({ id: id(5), property_id: id(2), job_id: id(1), cleaner_id: id(3), message_id: null, amount: '19.99', store: 'Supply Store', note: 'Cleaning supplies', item_photo_path: `${id(3)}/items.jpg`, receipt_photo_path: `${id(3)}/receipt.jpg`, status: 'submitted', created_at: time, reviewed_at: null, reviewed_by: null, paid_at: null, ...extra });
const managerJob = extra => ({ id: id(1), propertyId: id(2), source: 'hospitable', native: { isTest: false }, revision: `ops-current:${time}`, recordedAttendance: { externalSource: 'hospitable' }, issues: [{ id: id(4) }], purchases: [{ id: id(5), amountMinor: 1999, currency: 'CAD', photoIds: [`${id(5)}:item`, `${id(5)}:receipt`] }], ...extra });
const evidence = { evidenceReady: true, receiptAcknowledged: true };
function fixture(opts = {}) {
  const state = {
    profiles: [{ id: id(9), role: 'admin', active: true, must_change_password: false }],
    jobs: [{ id: id(1), property_id: id(2), external_source: 'hospitable' }],
    issues: [issue()], supply_runs: [purchase()],
  };
  const calls = { reads: [], writes: [], user: 0, rpc: [], events: [] };
  class Query {
    constructor(table) { this.table = table; this.filters = []; this.one = false; this.action = null; }
    select(columns) { this.columns = columns; assert.ok(!columns.includes('*')); return this; }
    eq(key, value) { this.filters.push([key, value]); return this; }
    is(key, value) { assert.equal(value, null); this.filters.push([key, value]); return this; }
    limit(n) { assert.equal(n, 1); this.bound = n; return this; }
    abortSignal(signal) { this.signal = signal; return this; }
    maybeSingle() { this.one = true; return this; }
    update(patch) { this.action = 'update'; this.patch = patch; return this; }
    delete() { throw Error('Deletion forbidden'); }
    insert() { throw Error('Insert forbidden'); }
    async result() {
      assert.equal(this.bound, 1); assert.equal(this.one, true);
      if (this.signal?.aborted) throw Error('Aborted');
      if (this.action) {
        calls.events.push('update'); calls.writes.push({ table: this.table, filters: this.filters, patch: this.patch, columns: this.columns });
        if (opts.race) opts.race(state, calls);
        if (opts.throwWrite) throw Error('Connection interrupted SECRET');
        if (opts.writeError) return { data: null, error: opts.writeError, status: opts.writeStatus };
      } else {
        calls.events.push(`read:${this.table}`); calls.reads.push({ table: this.table, filters: this.filters, columns: this.columns, limit: this.bound });
      }
      const rows = state[this.table].filter(row => this.filters.every(([key, value]) => String(row[key]) === String(value)));
      if (this.action) for (const row of rows) Object.assign(row, this.patch);
      const row = rows[0];
      const data = row ? Object.fromEntries(this.columns.split(',').map(key => [key, row[key]])) : null;
      return { data, error: null, status: 200 };
    }
    then(resolve, reject) { return this.result().then(resolve, reject); }
  }
  const client = {
    auth: { async getUser() { calls.user++; calls.events.push('getUser'); return { data: { user: opts.noUser ? null : { id: opts.userId || id(9) } }, error: opts.userError || null }; } },
    from(table) { assert.ok(Object.hasOwn(state, table)); return new Query(table); },
    rpc(name) { assert.equal(name, 'is_admin'); calls.rpc.push(name); calls.events.push(name); return { abortSignal() { return Promise.resolve({ data: opts.adminDenied ? false : true, error: null }); } }; },
    storage: { from() { throw Error('No storage read, replacement or deletion belongs to this service'); } },
    functions: { invoke() { throw Error('No new backend or capability fallback'); } },
  };
  return { state, calls, client, job: managerJob() };
}
test('prepares only the selected actual native row after fresh server admin checks, with bounded explicit columns', async () => {
  const f = fixture(); const p = await prepare(f.client, f.job, 'issue', id(4));
  assert.equal(p.row.notes, 'Fridge door seal torn');
  assert.deepEqual(f.calls.events, ['getUser', 'read:profiles', 'is_admin', 'read:jobs', 'read:issues']);
  assert.equal(f.calls.writes.length, 0);
  assert.ok(f.calls.reads.every(read => read.limit === 1 && !read.columns.includes('*')));
});
test('public/no-user, inactive, cleaner, password-change and failed database-admin checks cannot review', async () => {
  for (const opts of [{ noUser: true }, { adminDenied: true }, { role: 'cleaner' }, { active: false }, { must_change_password: true }]) {
    const f = fixture(opts); Object.assign(f.state.profiles[0], opts);
    await assert.rejects(prepare(f.client, f.job, 'issue', id(4)), error => error.code === 'auth');
    assert.equal(f.calls.writes.length, 0);
  }
});
test('rejects fictional jobs, invalid IDs, absent/duplicate report records and cross-job/property links', async () => {
  for (const change of [{ source: 'practice_turnover' }, { native: undefined }, { id: 'bad' }, { issues: [] }, { issues: [{ id: id(4) }, { id: id(4) }] }]) {
    const f = fixture(); await assert.rejects(prepare(f.client, { ...f.job, ...change }, 'issue', id(4))); assert.equal(f.calls.writes.length, 0);
  }
  for (const change of [{ job_id: id(77) }, { property_id: id(77) }]) {
    const f = fixture(); Object.assign(f.state.issues[0], change); await assert.rejects(prepare(f.client, f.job, 'issue', id(4))); assert.equal(f.calls.writes.length, 0);
  }
});
test('all supported issue transitions use only native resolution fields and exact row guards', async () => {
  for (const from of ['open', 'in_progress', 'resolved']) for (const to of ['open', 'in_progress', 'resolved']) {
    if (from === to) continue;
    const f = fixture(); Object.assign(f.state.issues[0], { status: from, resolved_at: from === 'resolved' ? time : null, resolved_by: from === 'resolved' ? id(9) : null });
    const p = await prepare(f.client, f.job, 'issue', id(4));
    await save(f.client, f.job, p, to, { evidenceReady: false, receiptAcknowledged: false });
    assert.equal(f.calls.user, 2); assert.deepEqual(f.calls.rpc, ['is_admin', 'is_admin']);
    assert.equal(f.calls.writes.length, 1);
    const w = f.calls.writes[0]; assert.equal(w.table, 'issues');
    assert.deepEqual(Object.keys(w.patch).sort(), ['resolved_at', 'resolved_by', 'status']);
    assert.equal(w.patch.status, to); assert.equal(w.patch.resolved_by, to === 'resolved' ? id(9) : null);
    assert.equal(to === 'resolved' ? Number.isFinite(Date.parse(w.patch.resolved_at)) : w.patch.resolved_at === null, true);
    assert.equal(w.filters.length, Object.keys(p.row).length);
    for (const key of ['id', 'job_id', 'property_id', 'status', 'notes', 'resolved_at', 'resolved_by', 'created_at']) assert.ok(w.filters.some(([name]) => name === key));
    assert.equal(w.filters.some(([name]) => name === 'updated_at'), false);
  }
});
test('same/unsupported issue statuses are not sent and issue notes/media remain unchanged', async () => {
  for (const status of ['open', 'closed', 'approved']) {
    const f = fixture(); const p = await prepare(f.client, f.job, 'issue', id(4));
    await assert.rejects(save(f.client, f.job, p, status, evidence)); assert.equal(f.calls.writes.length, 0);
    assert.equal(f.state.issues[0].notes, 'Fridge door seal torn');
  }
});
test('native submitted receipt approval/rejection review exact totals, reviewer identity and paths, never paid or inventory', async () => {
  for (const decision of ['approved', 'rejected']) {
    const f = fixture(); const p = await prepare(f.client, f.job, 'purchase', id(5));
    assert.equal(p.row.amount, '19.99'); assert.equal(evidenceAvailable(f.job, p, true), true);
    await save(f.client, f.job, p, decision, evidence);
    const w = f.calls.writes[0]; assert.equal(w.table, 'supply_runs');
    assert.deepEqual(Object.keys(w.patch).sort(), ['reviewed_at', 'reviewed_by', 'status']);
    assert.equal(w.patch.reviewed_by, id(9)); assert.equal(w.patch.status, decision);
    for (const [key, value] of [['id', id(5)], ['job_id', id(1)], ['property_id', id(2)], ['status', 'submitted'], ['amount', '19.99'], ['paid_at', null], ['receipt_photo_path', `${id(3)}/receipt.jpg`], ['item_photo_path', `${id(3)}/items.jpg`]]) assert.ok(w.filters.some(([name, actual]) => name === key && actual === value));
    assert.equal(f.state.supply_runs[0].amount, '19.99'); assert.equal(f.state.supply_runs[0].paid_at, null);
  }
});
test('rejecting an unpaid submitted record does not require approving unread receipt evidence', async () => {
  const f = fixture(); const p = await prepare(f.client, f.job, 'purchase', id(5));
  await save(f.client, f.job, p, 'rejected', { evidenceReady: false, receiptAcknowledged: false });
  assert.equal(f.calls.writes.length, 1);
});
test('receipt approval fails closed on unread/missing files, unacknowledged evidence, total mismatch and non-CAD projection', async () => {
  for (const scenario of ['not-ready', 'unacknowledged', 'missing-item', 'missing-receipt', 'changed-amount', 'other-currency', 'bad-path', 'wrong-owner']) {
    const f = fixture();
    if (scenario === 'bad-path') f.state.supply_runs[0].receipt_photo_path = `${id(3)}/../old.jpg`;
    if (scenario === 'wrong-owner') f.state.supply_runs[0].item_photo_path = `${id(8)}/items.jpg`;
    const p = await prepare(f.client, f.job, 'purchase', id(5));
    if (scenario === 'missing-item') f.job.purchases[0].photoIds = [`${id(5)}:receipt`];
    if (scenario === 'missing-receipt') f.job.purchases[0].photoIds = [`${id(5)}:item`];
    if (scenario === 'changed-amount') f.job.purchases[0].amountMinor = 1234;
    if (scenario === 'other-currency') f.job.purchases[0].currency = 'USD';
    await assert.rejects(save(f.client, f.job, p, 'approved', { evidenceReady: scenario !== 'not-ready', receiptAcknowledged: scenario !== 'unacknowledged' }));
    assert.equal(f.calls.writes.length, 0, scenario);
  }
});
test('internal markers, native test markers and fresh server seed source independently prevent payable approval', async () => {
  for (const scope of ['internal', 'seed-projection', 'test', 'server-seed']) {
    const f = fixture();
    if (scope === 'internal') f.job.internalTesting = true;
    if (scope === 'seed-projection') f.job.recordedAttendance.externalSource = 'seed';
    if (scope === 'test') f.job.native.isTest = true;
    if (scope === 'server-seed') f.state.jobs[0].external_source = 'seed';
    const p = await prepare(f.client, f.job, 'purchase', id(5)); assert.equal(p.approvalBlocked, true);
    await assert.rejects(save(f.client, f.job, p, 'approved', evidence)); assert.equal(f.calls.writes.length, 0);
    await save(f.client, f.job, p, 'rejected', evidence); assert.equal(f.calls.writes.length, 1);
  }
});
test('never unrejects, reapproves approved, edits paid, marks paid, or reviews paid-at inconsistent receipts', async () => {
  for (const extra of [{ status: 'rejected' }, { status: 'approved' }, { status: 'paid' }, { paid_at: time }]) for (const decision of ['approved', 'rejected', 'paid']) {
    const f = fixture(); Object.assign(f.state.supply_runs[0], extra);
    const p = await prepare(f.client, f.job, 'purchase', id(5));
    await assert.rejects(save(f.client, f.job, p, decision, evidence)); assert.equal(f.calls.writes.length, 0);
  }
});
test('fresh admin checks rerun before writes; stale admin identity/profile/RPC denial cannot mutate', async () => {
  for (const denial of ['inactive', 'different-admin', 'rpc']) {
    const opts = {}; const f = fixture(opts); const p = await prepare(f.client, f.job, 'issue', id(4));
    if (denial === 'inactive') f.state.profiles[0].active = false;
    if (denial === 'different-admin') { opts.userId = id(8); f.state.profiles[0].id = id(8); }
    if (denial === 'rpc') opts.adminDenied = true;
    await assert.rejects(save(f.client, f.job, p, 'resolved', evidence), error => error.code === 'auth'); assert.equal(f.calls.writes.length, 0);
  }
});
test('stale status/note/amount/receipt/association and changing job source fail before sending updates', async () => {
  for (const [kind, table, key, value] of [['issue', 'issues', 'status', 'resolved'], ['issue', 'issues', 'notes', 'Other repair'], ['issue', 'issues', 'property_id', id(7)], ['purchase', 'supply_runs', 'amount', '29.99'], ['purchase', 'supply_runs', 'receipt_photo_path', `${id(3)}/new.jpg`], ['purchase', 'supply_runs', 'reviewed_at', time]]) {
    const f = fixture(); const p = await prepare(f.client, f.job, kind, kind === 'issue' ? id(4) : id(5)); f.state[table][0][key] = value;
    await assert.rejects(save(f.client, f.job, p, kind === 'issue' ? 'resolved' : 'approved', evidence), error => error.code === 'conflict'); assert.equal(f.calls.writes.length, 0);
  }
  const f = fixture(); const p = await prepare(f.client, f.job, 'purchase', id(5)); f.state.jobs[0].external_source = 'seed';
  await assert.rejects(save(f.client, f.job, p, 'approved', evidence)); assert.equal(f.calls.writes.length, 0);
});
test('atomic reviewed-row guards catch a competing write after final read without overwriting it', async () => {
  for (const kind of ['issue', 'purchase']) {
    const f = fixture({ race(state) { if (kind === 'issue') state.issues[0].status = 'in_progress'; else state.supply_runs[0].receipt_photo_path = `${id(3)}/replacement.jpg`; } });
    const p = await prepare(f.client, f.job, kind, kind === 'issue' ? id(4) : id(5));
    await assert.rejects(save(f.client, f.job, p, kind === 'issue' ? 'resolved' : 'approved', evidence), error => error.code === 'conflict');
    assert.equal(f.calls.writes.length, 1); assert.equal(f.state.issues[0].status, kind === 'issue' ? 'in_progress' : 'open'); assert.equal(f.state.supply_runs[0].status, 'submitted');
  }
});
test('ambiguous connection/backend failures are sanitized and issue exactly one write attempt, never auto-retry', async () => {
  for (const opts of [{ throwWrite: true }, { writeError: { message: 'SECRET', code: 'XX000' } }]) {
    const f = fixture(opts); const p = await prepare(f.client, f.job, 'purchase', id(5));
    await assert.rejects(save(f.client, f.job, p, 'approved', evidence), error => error.code === 'uncertain' && !error.message.includes('SECRET') && /No automatic retry|no automatic retry/.test(error.message)); assert.equal(f.calls.writes.length, 1);
  }
});
test('RLS denial is not treated as success, and an aborted operation cannot write', async () => {
  const f = fixture({ writeError: { code: '42501' }, writeStatus: 403 }); const p = await prepare(f.client, f.job, 'issue', id(4));
  await assert.rejects(save(f.client, f.job, p, 'resolved', evidence), error => error.code === 'auth'); assert.equal(f.calls.writes.length, 1);
  const other = fixture(); const q = await prepare(other.client, other.job, 'issue', id(4)); const controller = new AbortController(); controller.abort();
  await assert.rejects(save(other.client, other.job, q, 'resolved', evidence, controller.signal)); assert.equal(other.calls.writes.length, 0);
});
test('confirmations name the exact issue/location or receipt store, IDs, transition, CAD total and payable limitation', async () => {
  const f = fixture(); const issueText = confirmation(await prepare(f.client, f.job, 'issue', id(4)), 'resolved');
  for (const value of ['Kitchen', 'appliance', 'Fridge door seal torn', 'open to resolved', id(4), id(1), id(2), 'not independent proof']) assert.ok(issueText.includes(value), value);
  const receiptText = confirmation(await prepare(f.client, f.job, 'purchase', id(5)), 'approved');
  for (const value of ['Supply Store', '19.99 CAD', 'submitted → approved', id(5), 'payables', 'NOT mark paid or transfer money', 'not a per-unit price']) assert.ok(receiptText.includes(value), value);
});
test('component preserves existing evidence renderer and explicitly gates approval and uncertain-outcome reconciliation', async () => {
  const component = await readFile(join(root, 'src/manager/NativeReportActions.tsx'), 'utf8');
  const helper = await readFile(join(root, 'src/manager/nativeReportActions.ts'), 'utf8');
  for (const source of [component, helper]) { assert.ok(!source.includes('.delete(')); assert.ok(!source.includes('.storage.')); assert.ok(!source.includes('.functions.invoke(')); }
  for (const text of ['evidenceReady: boolean', 'originalsDisplayed', 'onDirtyChange', 'onAuthStateChange', 'beforeunload', 'receiptAcknowledged', 'needsReconciliation', 'Read current server record—do not retry', 'I reconciled the actual current record', 'window.confirm(nativeReportConfirmation', 'disabled={internalPurchase || !purchaseReady}']) assert.ok(component.includes(text), text);
  assert.ok(!component.includes('<img')); assert.ok(!component.includes('<video')); assert.ok(!component.includes('royalstr-ops.netlify.app'));
  assert.ok(!helper.includes("rpc('set_repair_fixed'"));
  assert.ok(!helper.includes("rpc('pay_cleaner'"));
});
