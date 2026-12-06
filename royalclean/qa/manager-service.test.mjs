import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

// Same disposable strict-TypeScript compilation pattern as practice-turnover.test.mjs.
// Fixtures are deliberately saved through the real cleaner services; no manager seed
// contains a synthetic finished clean, issue, receipt or attendance record.
const project = fileURLToPath(new URL('../', import.meta.url));
const temporary = await mkdtemp(join(tmpdir(), 'royalclean-manager-'));
after(async () => rm(temporary, { recursive: true, force: true }));
execFileSync(process.execPath, [join(project, 'node_modules/typescript/bin/tsc'),
  '--target', 'ES2022', '--module', 'ES2022', '--moduleResolution', 'Bundler',
  '--lib', 'ES2022,DOM', '--strict', '--verbatimModuleSyntax', '--outDir', temporary,
  join(project, 'src/manager/practiceAdapter.ts'), join(project, 'src/manager/opsGateway.ts'),
  join(project, 'src/vite-env.d.ts'),
], { cwd: project, stdio: 'pipe' });
async function rewrite(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await rewrite(path);
    else if (entry.name.endsWith('.js')) await writeFile(path.replace(/\.js$/, '.mjs'), (await readFile(path, 'utf8')).replace(/from ["'](\.{1,2}\/[^"']+)["']/g, "from '$1.mjs'"));
  }
}
await rewrite(temporary);
const load = (path) => import(pathToFileURL(join(temporary, path + '.mjs')));
const { createManagerPracticeAdapter, MANAGER_PRACTICE_SCHEDULE_KEY: KEY, MANAGER_PRACTICE_LIMITS: LIMITS, MANAGER_PRACTICE_MUTATION_LOCK: LOCK } = await load('manager/practiceAdapter');
const { createOpsManagerGateway } = await load('manager/opsGateway');
const { createPracticeTurnover, PRACTICE_TURNOVER_STORAGE_PREFIX } = await load('services/practiceTurnover');
const { createPracticeClock } = await load('services/practiceClock');
const { createPracticeRooms } = await load('services/practiceRooms');
const { getPracticeRooms } = await load('services/practiceRoomConfig');
const { getPracticeTurnoverConfig } = await load('services/practiceTurnoverConfig');
const { managerLocalInputToIso } = await load('manager/helpers');
const { practiceService } = await load('services/practice');
const JOB = 'practice-willow';
const MAYA = 'practice-maya';
const ALEX = 'practice-alex';
const NORA = 'practice-nora';
const START = '2026-12-05T18:00:00.000Z';
const END = '2026-12-05T19:00:02.000Z';
const LATER = '2026-12-06T18:00:00.000Z';
const SEED_START = managerLocalInputToIso('2026-12-05T11:00', 'America/Edmonton');
const CONFIG = getPracticeTurnoverConfig(JOB);
const ROOM_CONFIG = getPracticeRooms(JOB);
const denied = () => { throw new Error('Storage denied'); };
function memory(initial = {}) {
  const values = new Map(Object.entries(initial));
  const calls = { get: 0, set: 0, keys: [] };
  return { values, calls,
    getItem(key) { calls.get++; return values.get(key) ?? null; },
    setItem(key, value) { calls.set++; calls.keys.push(key); values.set(key, value); },
    removeItem(key) { values.delete(key); },
  };
}
function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}
// Deterministic exclusive Web Locks environment: separate storage wrapper objects
// represent tabs sharing localStorage. Requests remain queued until work settles.
function testLocks() {
  let tail = Promise.resolve();
  const state = { requests: 0, active: 0, maximum: 0 };
  return { state, request(name, options, work) {
    assert.equal(name, LOCK); assert.equal(options.mode, 'exclusive');
    assert.ok(options.signal instanceof AbortSignal); state.requests++;
    const queued = tail.then(async () => {
      assert.equal(options.signal.aborted, false);
      state.active++; state.maximum = Math.max(state.maximum, state.active);
      try { return await work({ name, mode: 'exclusive' }); }
      finally { state.active--; }
    });
    tail = queued.then(() => {}, () => {});
    return queued;
  } };
}
async function browser(locks, work) {
  const descriptors = ['window', 'navigator'].map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { onLine: true, ...(locks ? { locks } : {}) } });
  try { return await work(); }
  finally { for (const [name, descriptor] of descriptors) { if (descriptor) Object.defineProperty(globalThis, name, descriptor); else delete globalThis[name]; } }
}
function ok(result) { assert.equal(result.ok, true, result.error); return result.value; }
function error(result, code, pattern) {
  assert.equal(result.ok, false); assert.ok(result.error?.length);
  if (code) assert.equal(result.code, code);
  if (pattern) assert.match(result.error, pattern);
  return result;
}
const adapter = (storage = memory(), options = {}) => createManagerPracticeAdapter(storage, { now: () => new Date(END), media: async () => [], ...options });
const snapshot = async (api) => ok(await api.getSnapshot());
const job = (value, id = JOB) => value.jobs.find((entry) => entry.id === id);
let creationSequence = 0;
const manual = (patch = {}) => ({ propertyId: 'practice-cedar', cleanerId: ALEX, scheduledStartAt: LATER, scheduledEndAt: null, note: 'Manual fictional appointment', requestId: `test-manual-request-${++creationSequence}`, ...patch });
const assign = (api, current, id = 'practice-cedar', cleanerId = ALEX) => api.assign({ jobId: id, cleanerId, expectedRevision: job(current, id).revision });
const originalBytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aB6kAAAAASUVORK5CYII=', 'base64');
function mediaRecord(photo) {
  const blob = new Blob([originalBytes], { type: 'image/png' });
  return { ...photo, jobId: JOB, name: `${photo.id}.png`, type: 'image/png', size: blob.size, caption: 'Explicit local test fixture original', createdAt: START, blob };
}
function fixture({ finished = false, records = false } = {}) {
  const storage = memory();
  const clock = createPracticeClock(storage, { allowedJobIds: [JOB], now: () => new Date(START) });
  const rooms = createPracticeRooms(storage, { now: () => new Date(END) });
  const turnover = createPracticeTurnover(storage, { now: () => new Date(END) });
  const clockSession = ok(clock.start(JOB, { status: 'skipped' }));
  const photos = ROOM_CONFIG.map((room) => ({ id: `original-${room.id}`, scope: 'room', key: room.id }));
  for (const room of ROOM_CONFIG) ok(rooms.save(JOB, room.id, { checkedItemIds: room.checklist.map((task) => task.id), notes: `Actual saved test note for ${room.name}` }, true));
  for (const item of CONFIG.inventory) ok(turnover.saveInventory(JOB, item.id, { actualInput: String(item.expectedQuantity), note: `Observed test ${item.name}`, photoIds: [] }));
  ok(turnover.setDeparture(JOB, { checkedIds: CONFIG.departureChecks.map((check) => check.id) }));
  if (records) {
    const issue = { id: 'saved-issue', location: 'Kitchen', category: 'maintenance', urgency: 'routine', note: 'Test fixture leaking tap', photoIds: ['saved-issue-photo'], safetyAcknowledged: false };
    const purchase = { id: 'saved-purchase', itemId: 'coffee-pods', quantityInput: '1', amountInput: '1.15', actualInput: '3', note: 'Explicit saved receipt test fixture', photoIds: ['saved-receipt'] };
    const inventoryPhoto = { id: 'saved-stock', scope: 'inventory', key: 'coffee-pods' };
    ok(turnover.saveInventory(JOB, 'coffee-pods', { actualInput: '2', note: 'Test observed stock', photoIds: [inventoryPhoto.id] }));
    photos.push(inventoryPhoto, { id: 'saved-issue-photo', scope: 'issue', key: issue.id }, { id: 'saved-receipt', scope: 'purchase', key: purchase.id });
    ok(turnover.saveIssueDraft(JOB, issue)); ok(turnover.commitIssue(JOB, issue.id, photos));
    ok(turnover.savePurchaseDraft(JOB, purchase)); ok(turnover.commitPurchase(JOB, purchase.id, photos));
  }
  if (finished) ok(turnover.finish(JOB, { clock: clockSession, rooms: ok(rooms.read(JOB)), photos, hasPendingOrFailedMedia: false, endLocation: { status: 'denied' } }));
  const media = photos.map(mediaRecord);
  const api = adapter(storage, { clock, rooms, turnover, media: async () => media });
  return { api, storage, clock, rooms, turnover, media };
}

test('strict manager sources import without browser globals or live calls', async () => {
  assert.equal(typeof window, 'undefined');
  assert.equal(typeof createManagerPracticeAdapter, 'function');
  const api = createOpsManagerGateway();
  assert.equal(api.hasPendingReview(), false);
  for (const [name, input] of [['getSnapshot'], ['assign', {}], ['createManual', {}], ['reschedule', {}], ['cancel', {}], ['review', {}], ['retryReview'], ['getMedia', JOB]]) {
    error(await api[name](input), 'unsupported', /existing configured, authenticated RoyalSTR OPS client.*active admin.*No separate backend or practice client/);
  }
});
test('read-only seed snapshots are fixed Calgary fixtures, detached and do not slide or write', async () => {
  const storage = memory(); const api = adapter(storage);
  const first = await snapshot(api);
  assert.deepEqual(first.properties.map((p) => p.id), practiceService.getAllJobs().map((p) => p.id));
  assert.ok(first.properties.every((p) => p.timeZone === 'America/Edmonton'));
  assert.ok(first.jobs.every((j) => j.source === 'practice_turnover' && j.reservationLabel === 'Reservation example, not imported'));
  assert.equal(job(first).scheduledStartAt, SEED_START);
  const revision = first.revision;
  first.jobs[0].rooms[0].notes = 'caller mutation'; first.cleaners[0].name = 'Changed'; first.properties.pop();
  const second = await snapshot(adapter(storage, { now: () => new Date('2027-04-01T15:00:00.000Z') }));
  assert.equal(second.revision, revision); assert.equal(job(second).scheduledStartAt, SEED_START);
  assert.equal(job(second).rooms[0].notes, ''); assert.equal(second.cleaners[0].name, 'Maya Bennett');
  assert.equal(storage.calls.set, 0); assert.equal(storage.values.size, 0);
});
test('empty practice has no invented completion, evidence, attendance, receipts, fee or notifications', async () => {
  const value = await snapshot(adapter());
  assert.equal(value.notifications.length, 0);
  for (const record of value.jobs) {
    assert.equal(record.attendance, null); assert.equal(record.submission, null); assert.equal(record.review, null);
    assert.deepEqual(record.issues, []); assert.deepEqual(record.purchases, []); assert.equal(record.feeMinor, null);
    assert.equal(record.paymentStatus, 'unknown'); assert.equal(record.readiness, 'unknown'); assert.equal(record.canReview, false);
  }
  assert.equal(job(value).evidenceCount, 0);
  assert.equal(job(value, 'practice-cedar').evidenceCount, null); assert.equal(job(value, 'practice-cedar').progress, null);
  assert.ok(job(value).inventory.every((item) => item.actual === null && item.low === null));
  assert.deepEqual(value.capabilities, { assignments: 'practice_only', manualJobs: 'practice_only', qc: 'practice_only', hospitable: false, notifications: false, sharedHistory: false, googleSheets: false, fees: false });
  assert.equal(value.connected, false);
});
test('roster contains existing Maya, clearly fictional Alex and inactive historical-friendly Nora', async () => {
  const value = await snapshot(adapter());
  assert.deepEqual(value.cleaners.map((c) => [c.id, c.active]), [[MAYA, true], [ALEX, true], [NORA, false]]);
  assert.match(value.cleaners[1].note, /Fictional/); assert.match(value.cleaners[2].note, /historical display/);
});
test('assign and reassign persist only in the separate schedule store with idempotent retries', async () => {
  const storage = memory({ unrelated: 'keep' }); const api = adapter(storage);
  const initial = await snapshot(api);
  const changed = ok(await assign(api, initial));
  assert.equal(job(changed, 'practice-cedar').cleanerId, ALEX);
  assert.notEqual(job(changed, 'practice-cedar').revision, job(initial, 'practice-cedar').revision);
  assert.deepEqual(storage.calls.keys, [KEY]);
  const count = storage.calls.set;
  const same = ok(await assign(adapter(storage), changed));
  assert.equal(same.revision, changed.revision); assert.equal(storage.calls.set, count);
  const reassigned = ok(await assign(api, same, 'practice-cedar', MAYA));
  assert.equal(job(reassigned, 'practice-cedar').cleanerId, MAYA);
  assert.equal(storage.values.get('unrelated'), 'keep');
  assert.equal(JSON.parse(storage.values.get(KEY)).version, 1);
});
test('stale assignment revisions fail without overwriting the newer assignment', async () => {
  const storage = memory(); const api = adapter(storage); const initial = await snapshot(api);
  ok(await assign(api, initial)); const saved = storage.values.get(KEY);
  error(await assign(adapter(storage), initial, 'practice-cedar', MAYA), 'conflict', /changed/);
  assert.equal(storage.values.get(KEY), saved); assert.equal(storage.calls.set, 1);
});
test('unknown, inactive and invalid assignment IDs are rejected without writes', async () => {
  const storage = memory(); const api = adapter(storage); const value = await snapshot(api);
  for (const cleanerId of [NORA, 'live-cleaner', '__proto__', '', null, undefined]) error(await api.assign({ jobId: 'practice-cedar', cleanerId, expectedRevision: job(value, 'practice-cedar').revision }), 'validation');
  for (const jobId of ['live-job', '__proto__', 'practice-missing', '', null]) error(await api.assign({ jobId, cleanerId: ALEX, expectedRevision: 'unknown' }), 'validation');
  assert.equal(storage.calls.set, 0);
});
test('Willow cannot be reassigned away from the existing Maya-coupled cleaner journey even before start', async () => {
  const storage = memory(); const api = adapter(storage); const value = await snapshot(api);
  error(await assign(api, value, JOB, ALEX), 'validation', /identity-coupled to Maya/);
  ok(await assign(api, value, JOB, MAYA)); assert.equal(storage.calls.set, 0);
});
test('reschedule updates a fictional appointment and does not rewrite reservation example metadata', async () => {
  const storage = memory(); const api = adapter(storage); const value = await snapshot(api);
  const changed = ok(await api.reschedule({ jobId: 'practice-cedar', scheduledStartAt: '2026-12-06T20:00:00.000Z', expectedRevision: job(value, 'practice-cedar').revision }));
  assert.equal(job(changed, 'practice-cedar').scheduledStartAt, '2026-12-06T20:00:00.000Z');
  assert.equal(job(changed, 'practice-cedar').guestArrivalAt, job(value, 'practice-cedar').guestArrivalAt);
  assert.equal(job(changed, 'practice-cedar').source, 'practice_turnover');
  assert.equal(job(changed, 'practice-cedar').reservationLabel, 'Reservation example, not imported');
  assert.deepEqual(storage.calls.keys, [KEY]);
});
test('cancelled appointments remain visible and reject every further scheduling mutation', async () => {
  const storage = memory(); const api = adapter(storage); const value = await snapshot(api);
  const cancelled = ok(await api.cancel({ jobId: 'practice-cedar', expectedRevision: job(value, 'practice-cedar').revision }));
  const record = job(cancelled, 'practice-cedar'); assert.equal(record.cancelled, true); assert.equal(record.canEditSchedule, false);
  const count = storage.calls.set;
  error(await assign(api, cancelled), 'conflict', /Cancelled/);
  error(await api.reschedule({ jobId: record.id, scheduledStartAt: START, expectedRevision: record.revision }), 'conflict');
  error(await api.cancel({ jobId: record.id, expectedRevision: record.revision }), 'conflict');
  assert.equal(storage.calls.set, count);
});
test('manual appointments accept known active fictional identities and retain dates and duration across refresh', async () => {
  const storage = memory(); const api = adapter(storage);
  const value = ok(await api.createManual(manual({ scheduledEndAt: '2026-12-06T19:30:00.000Z' })));
  const created = job(value, 'practice-manual-1'); assert.equal(created.source, 'manual'); assert.equal(created.reservationLabel, null);
  assert.equal(created.guestArrivalAt, null); assert.equal(created.cleanerId, ALEX); assert.equal(created.submission, null);
  const changed = ok(await api.reschedule({ jobId: created.id, scheduledStartAt: '2026-12-07T18:00:00.000Z', expectedRevision: created.revision }));
  assert.equal(job(changed, created.id).scheduledEndAt, '2026-12-07T19:30:00.000Z');
  assert.equal(job(await snapshot(adapter(storage)), created.id).scheduledStartAt, '2026-12-07T18:00:00.000Z');
  const second = ok(await api.createManual(manual())); assert.ok(job(second, 'practice-manual-2'));
});
test('manual appointments never borrow Willow completed evidence, issues, receipts or attendance', async () => {
  const { api } = fixture({ finished: true, records: true });
  const value = ok(await api.createManual(manual({ propertyId: JOB })));
  const created = job(value, 'practice-manual-1');
  assert.equal(created.submission, null); assert.equal(created.attendance, null); assert.equal(created.review, null);
  assert.equal(created.canReview, false); assert.equal(created.progress, null); assert.equal(created.evidenceCount, null);
  assert.deepEqual(created.issues, []); assert.deepEqual(created.purchases, []);
  assert.ok(created.inventory.every((item) => item.actual === null)); assert.ok(created.rooms.every((room) => room.photoIds.length === 0));
  assert.deepEqual(ok(await api.getMedia(created.id)), []);
});
test('manual appointments reject invalid clock inputs, unknown properties, inactive cleaners and invalid intervals', async () => {
  const storage = memory(); const api = adapter(storage);
  for (const patch of [{ propertyId: 'live-property' }, { propertyId: '__proto__' }, { cleanerId: NORA }, { cleanerId: '' }, { note: null }, { note: 'x'.repeat(2001) },
    ...['', '__proto__', 'x'.repeat(121), null, undefined, 12].map((requestId) => ({ requestId })),
    ...['bad', '', '2026-12-06', '2026-12-06T18:00:00Z', '2026-12-06T11:00:00.000-07:00', '2026-02-30T18:00:00.000Z', '2101-01-01T00:00:00.000Z', null].map((scheduledStartAt) => ({ scheduledStartAt })),
    { scheduledEndAt: START }, { scheduledEndAt: LATER }, { scheduledEndAt: '2026-12-07T18:00:00.001Z' }]) error(await api.createManual(manual(patch)), 'validation');
  assert.equal(storage.calls.set, 0);
  error(await adapter(storage, { now: () => new Date(NaN) }).createManual(manual()), 'validation', /device clock/);
  assert.equal(storage.calls.set, 0);
});
test('active saved Willow clock blocks assign, reschedule and cancel and keeps duration unknown until finish', async () => {
  const { api, storage } = fixture(); const value = await snapshot(api); const record = job(value); const count = storage.calls.set;
  assert.deepEqual(record.attendance, { startedAt: START, endedAt: null, durationSeconds: null, verified: false });
  assert.equal(record.canEditSchedule, false);
  error(await assign(api, value, JOB, MAYA), 'conflict', /identity-coupled/);
  error(await api.reschedule({ jobId: JOB, scheduledStartAt: LATER, expectedRevision: record.revision }), 'conflict');
  error(await api.cancel({ jobId: JOB, expectedRevision: record.revision }), 'conflict');
  assert.equal(storage.calls.set, count);
});
test('an injected actual clock session blocks scheduling for any matching known fictional appointment', async () => {
  const storage = memory(); const clock = createPracticeClock(storage, { allowedJobIds: ['practice-cedar'], now: () => new Date(START) });
  ok(clock.start('practice-cedar', { status: 'denied' }));
  const api = adapter(storage, { clock }); const value = await snapshot(api); const record = job(value, 'practice-cedar');
  assert.equal(record.attendance.startedAt, START); assert.equal(record.canEditSchedule, false);
  error(await assign(api, value), 'conflict', /active practice clock/);
});
test('saved inventory raw input is honest: actual zero stays zero, invalid counts stay unknown, and saved records map exactly', async () => {
  const { api, turnover } = fixture({ records: true });
  ok(turnover.saveInventory(JOB, 'toilet-paper', { actualInput: '0', note: 'None observed', photoIds: [] }));
  ok(turnover.saveInventory(JOB, 'paper-towels', { actualInput: 'NaN', note: 'Unconfirmed count', photoIds: [] }));
  const record = job(await snapshot(api));
  assert.equal(record.inventory.find((item) => item.id === 'coffee-pods').actual, 3);
  assert.equal(record.inventory.find((item) => item.id === 'toilet-paper').actual, 0);
  assert.equal(record.inventory.find((item) => item.id === 'toilet-paper').low, true);
  assert.equal(record.inventory.find((item) => item.id === 'paper-towels').actual, null);
  assert.equal(record.inventory.find((item) => item.id === 'paper-towels').low, null);
  assert.equal(record.issues.length, 1); assert.equal(record.issues[0].createdAt, END); assert.equal(record.issues[0].safetyAcknowledged, false);
  assert.equal(record.purchases.length, 1); assert.equal(record.purchases[0].amountMinor, 115); assert.equal(record.purchases[0].quantity, 1); assert.equal(record.purchases[0].actualQuantity, 3);
  assert.equal(record.purchases[0].currency, 'CAD'); assert.equal(record.feeMinor, null);
});
test('finished mapping uses frozen rooms, quantities, issues, receipts, checks, clock and session not current drafts', async () => {
  const { api, storage, turnover, media } = fixture({ finished: true, records: true });
  const original = ok(turnover.read(JOB)).finished;
  storage.values.set('royalclean.practice.rooms.v1.' + JOB, '{corrupt-current-room-draft');
  storage.values.delete('royalclean.practice.clock.v1');
  const value = await snapshot(api); const record = job(value);
  assert.deepEqual(record.attendance, { startedAt: START, endedAt: END, durationSeconds: 3602, verified: false });
  assert.equal(record.submission.firstSubmittedAt, END); assert.equal(record.submission.revision, 1); assert.equal(record.review.status, 'pending');
  assert.equal(record.progress.completed, 8); assert.equal(record.rooms[0].notes, original.rooms.rooms.entry.notes);
  assert.equal(record.inventory[0].actual, original.inventory['coffee-pods'].actualQuantity);
  assert.equal(record.issues[0].note, original.issues[0].note); assert.equal(record.purchases[0].amountMinor, original.purchases[0].amountCents);
  assert.ok(record.finalChecks.every((check) => check.checked)); assert.equal(record.evidenceCount, media.length);
  assert.equal(record.canReview, true); assert.equal(record.canEditSchedule, false);
  assert.equal(value.jobs.filter((entry) => entry.submission).length, 1);
});
test('submitted Willow remains schedule-locked even after the active clock is reset', async () => {
  const { api, clock, storage } = fixture({ finished: true }); ok(clock.reset());
  const value = await snapshot(api); const record = job(value); const count = storage.calls.set;
  error(await assign(api, value, JOB, MAYA), 'conflict', /identity-coupled/);
  error(await api.reschedule({ jobId: JOB, scheduledStartAt: LATER, expectedRevision: record.revision }), 'conflict');
  error(await api.cancel({ jobId: JOB, expectedRevision: record.revision }), 'conflict');
  assert.equal(storage.calls.set, count);
});
test('reference and hero originals are reviewable media but not counted as submitted cleaning evidence', async () => {
  const { api, media } = fixture({ finished: true });
  media.push(mediaRecord({ id: 'property-reference', scope: 'reference', key: 'living-room' }), mediaRecord({ id: 'property-hero', scope: 'hero', key: JOB }));
  const value = await snapshot(api); assert.equal(job(value).evidenceCount, 8);
  const originals = ok(await api.getMedia(JOB)); assert.equal(originals.length, 10);
  assert.equal(originals.filter((record) => record.scope === 'reference').length, 1);
  assert.equal(originals.filter((record) => record.scope === 'hero').length, 1);
  assert.ok(originals.every((record) => record.blob instanceof Blob));
});
test('unfinished getMedia returns only actual saved device originals, without implying a submitted clean', async () => {
  const storage = memory(); const media = [mediaRecord({ id: 'draft-original', scope: 'issue', key: 'uncommitted-draft' })];
  const api = adapter(storage, { media: async () => media });
  const value = await snapshot(api); assert.equal(job(value).submission, null); assert.deepEqual(job(value).issues, []);
  assert.deepEqual(ok(await api.getMedia(JOB)).map((record) => record.id), ['draft-original']);
});
test('media reader failure surfaces warning, unknown evidence and disabled review instead of zero', async () => {
  const { storage, clock, rooms, turnover } = fixture({ finished: true });
  const api = adapter(storage, { clock, rooms, turnover, media: async () => { throw new Error('Original Blob store denied'); } });
  const value = await snapshot(api); assert.equal(job(value).evidenceCount, null); assert.equal(job(value).canReview, false);
  assert.ok(value.warnings.some((warning) => /Original Blob store denied.*unknown.*disabled/.test(warning)));
  error(await api.getMedia(JOB), 'storage', /Blob store denied/);
  const count = storage.calls.set;
  error(await api.review({ jobId: JOB, status: 'approved', note: '', expectedRevision: job(value).revision }), 'storage');
  assert.equal(storage.calls.set, count);
});
test('missing frozen originals, wrong linkage or invalid Blobs fail closed without synthetic replacement', async () => {
  for (const alter of [(records) => records.pop(), (records) => { records[0] = { ...records[0], blob: null }; },
    (records) => { records[0] = { ...records[0], size: records[0].size + 1 }; }, (records) => { records[0] = { ...records[0], key: 'kitchen' }; }]) {
    const { api, media } = fixture({ finished: true }); alter(media);
    const value = await snapshot(api); assert.equal(job(value).evidenceCount, null); assert.equal(job(value).canReview, false);
    error(await api.getMedia(JOB), 'storage');
  }
});
test('local reviews require a changes reason, retain canonical history and do not unlock or resubmit originals', async () => {
  const { api, turnover, storage } = fixture({ finished: true, records: true });
  const original = JSON.stringify(ok(turnover.read(JOB)).finished);
  const initial = await snapshot(api); const record = job(initial); const count = storage.calls.set;
  for (const note of ['', '   ', '\n\t']) error(await api.review({ jobId: JOB, status: 'changes_requested', note, expectedRevision: record.revision }), 'validation', /reason/);
  assert.equal(storage.calls.set, count);
  const changed = ok(await api.review({ jobId: JOB, status: 'changes_requested', note: 'Inspect the saved receipt', expectedRevision: record.revision }));
  assert.equal(job(changed).review.status, 'changes_requested'); assert.equal(job(changed).review.localOnly, true);
  assert.deepEqual(job(changed).reviewHistory, [{ status: 'pending', note: '', at: END, localOnly: true }]);
  assert.equal(job(changed).submission.id, record.submission.id); assert.equal(job(changed).submission.revision, 1);
  assert.equal(JSON.stringify(ok(turnover.read(JOB)).finished), original);
  error(turnover.saveIssueDraft(JOB, null), 'finished_locked');
  const approved = ok(await api.review({ jobId: JOB, status: 'approved', note: 'Local example checked', expectedRevision: job(changed).revision }));
  assert.equal(job(approved).reviewHistory.length, 2); assert.equal(job(approved).reviewHistory[1].note, 'Inspect the saved receipt');
  assert.equal(JSON.stringify(ok(turnover.read(JOB)).finished), original);
  const writes = storage.calls.set;
  ok(await api.review({ jobId: JOB, status: 'approved', note: 'Local example checked', expectedRevision: job(approved).revision }));
  assert.equal(storage.calls.set, writes);
});
test('review rejects stale same-timestamp revisions and non-submitted fictional jobs', async () => {
  const { api, turnover } = fixture({ finished: true }); const initial = await snapshot(api);
  ok(turnover.review(JOB, { status: 'changes_requested', note: 'Concurrent local outcome', localPractice: true }));
  error(await api.review({ jobId: JOB, status: 'approved', note: '', expectedRevision: job(initial).revision }), 'conflict');
  for (const jobId of ['practice-cedar', 'live-job']) error(await api.review({ jobId, status: 'approved', note: '', expectedRevision: '' }), 'validation');
  const empty = adapter(); const value = await snapshot(empty);
  error(await empty.review({ jobId: JOB, status: 'approved', note: '', expectedRevision: job(value).revision }), 'validation');
});
test('review verifies original media first and re-reads canonical current state before mutation', async () => {
  const { storage, clock, rooms, turnover, media } = fixture({ finished: true });
  let mutate = false;
  const api = adapter(storage, { clock, rooms, turnover, media: async () => {
    if (mutate) { mutate = false; ok(turnover.review(JOB, { status: 'changes_requested', note: 'Other review while reading media', localPractice: true })); }
    return media;
  } });
  const initial = await snapshot(api); mutate = true;
  error(await api.review({ jobId: JOB, status: 'approved', note: '', expectedRevision: job(initial).revision }), 'conflict', /changed while verifying originals/);
  assert.equal(ok(turnover.read(JOB)).review.status, 'changes_requested');
  assert.equal(ok(turnover.read(JOB)).review.history.length, 1);
});
test('schedule changes detect a concurrently started clock after asynchronous original-media reading', async () => {
  const storage = memory(); const clock = createPracticeClock(storage, { allowedJobIds: [JOB], now: () => new Date(START) });
  let mutate = false;
  const api = adapter(storage, { clock, media: async () => { if (mutate) { mutate = false; ok(clock.start(JOB, { status: 'skipped' })); } return []; } });
  const value = await snapshot(api); mutate = true;
  error(await api.reschedule({ jobId: JOB, scheduledStartAt: LATER, expectedRevision: job(value).revision }), 'conflict', /changed while reading evidence/);
  assert.equal(storage.values.has(KEY), false);
});
test('derived local attendance/completion observations use actual stable timestamps and never claim delivery', async () => {
  const { api, turnover } = fixture({ finished: true });
  const initial = await snapshot(api); const ids = initial.notifications.map((n) => n.id);
  assert.deepEqual(initial.notifications.map((n) => [n.kind, n.at, n.delivery]), [['attendance', START, 'local_only'], ['completion', END, 'local_only']]);
  assert.ok(initial.notifications.every((n) => /no notification was sent/.test(n.message)));
  ok(turnover.review(JOB, { status: 'approved', note: 'Local outcome', localPractice: true }));
  const next = await snapshot(api); assert.deepEqual(next.notifications.map((n) => n.id), ids);
  assert.equal(next.capabilities.notifications, false);
});
test('malformed or unsupported schedule state is never overwritten or default-repaired', async () => {
  const source = memory(); ok(await adapter(source).createManual(manual())); const valid = JSON.parse(source.values.get(KEY));
  const variants = ['{broken', '', 'undefined', null, [], {}, { ...valid, version: 2 }, { ...valid, mode: 'live' }];
  for (const mutate of [(state) => { state.extra = true; }, (state) => { state.jobs.pop(); }, (state) => state.jobs.push(state.jobs[0]),
    (state) => { state.jobs[0].cleanerId = NORA; }, (state) => { state.jobs[0].cleanerId = ALEX; }, (state) => { state.jobs[0].scheduledStartAt = 'bad'; },
    (state) => { state.jobs[0].source = 'hospitable'; }, (state) => { state.jobs[0].guestArrivalAt = START; }, (state) => { state.jobs[0].reservationLabel = 'Imported'; },
    (state) => { state.jobs[0].cancelled = 'false'; }, (state) => { state.jobs[0].revision = 20; }, (state) => { state.jobs[0].note = 'x'.repeat(2001); },
    (state) => { state.nextManualId = 999; }, (state) => { state.revision = 999; }, (state) => { state.jobs[3].propertyId = 'live-home'; },
    (state) => { state.jobs[3].id = 'practice-manual-2'; }, (state) => { state.jobs[3].source = 'practice_turnover'; }, (state) => { state.jobs[3].unknown = true; },
    (state) => { state.jobs[0].creationRequestId = 'fake-manual-request'; }, (state) => { state.jobs[3].creationRequestId = null; },
    (state) => { state.jobs[3].creationPayload = null; }, (state) => { state.jobs[3].creationPayload.propertyId = JOB; },
    (state) => { state.jobs[3].creationPayload.scheduledStartAt = 'bad'; }, (state) => { state.jobs[3].creationPayload.extra = true; }]) {
    const state = structuredClone(valid); mutate(state); variants.push(state);
  }
  for (const variant of variants) {
    const raw = typeof variant === 'string' ? variant : JSON.stringify(variant);
    const storage = memory({ [KEY]: raw, unrelated: 'preserve' }); const api = adapter(storage);
    error(await api.getSnapshot(), 'storage', /corrupt/); error(await api.createManual(manual()), 'storage');
    assert.equal(storage.values.get(KEY), raw); assert.equal(storage.values.get('unrelated'), 'preserve'); assert.equal(storage.calls.set, 0);
  }
});
test('storage getter failures and nonstring schedule values fail closed without mutation', async () => {
  for (const value of [undefined, 1, {}, []]) {
    const storage = memory(); const get = storage.getItem;
    storage.getItem = (key) => key === KEY ? value : get(key);
    error(await adapter(storage).getSnapshot(), 'storage'); error(await adapter(storage).createManual(manual()), 'storage');
    assert.equal(storage.calls.set, 0);
  }
  const storage = memory(); storage.getItem = denied;
  error(await adapter(storage).getSnapshot(), 'storage'); error(await adapter(storage).createManual(manual()), 'storage'); assert.equal(storage.calls.set, 0);
});
test('corrupt original clock, rooms or turnover storage is not overwritten through manager mutations', async () => {
  for (const key of ['royalclean.practice.clock.v1', 'royalclean.practice.rooms.v1.' + JOB, PRACTICE_TURNOVER_STORAGE_PREFIX + JOB]) {
    const storage = memory({ [key]: '{corrupt-original', unrelated: 'preserve' }); const api = adapter(storage);
    error(await api.getSnapshot(), 'storage'); error(await api.createManual(manual()), 'storage');
    assert.equal(storage.values.get(key), '{corrupt-original'); assert.equal(storage.values.get('unrelated'), 'preserve'); assert.equal(storage.calls.set, 0);
  }
});
test('denied or discarded schedule writes never claim success and block follow-up overwrites in that adapter', async () => {
  for (const set of [denied, () => {}]) {
    const storage = memory(); const api = adapter(storage); const value = await snapshot(api);
    const original = storage.setItem; storage.setItem = set;
    error(await assign(api, value), 'storage', /not be saved|not be verified/);
    storage.setItem = original;
    error(await assign(api, value), 'storage', /prior schedule write/);
    const current = await snapshot(api); assert.ok(current.warnings.some((warning) => /not verified/.test(warning)));
    assert.equal(storage.values.has(KEY), false);
  }
});
test('altered or denied schedule readback is unverified without rollback or a second overwrite', async () => {
  for (const denyRead of [false, true]) {
    const storage = memory({ unrelated: 'keep' }); const api = adapter(storage); const initial = await snapshot(api);
    const get = storage.getItem; const set = storage.setItem; let written = false;
    storage.setItem = (key, value) => { set(key, denyRead ? value : '{altered-readback'); written = true; };
    storage.getItem = (key) => written && denyRead && key === KEY ? denied() : get(key);
    error(await assign(api, initial), 'storage', /not be verified/);
    storage.getItem = get;
    assert.equal(storage.calls.set, 1); assert.equal(storage.values.get('unrelated'), 'keep');
    assert.equal(storage.values.has(KEY), true);
    if (!denyRead) { error(await api.getSnapshot(), 'storage'); assert.equal(storage.values.get(KEY), '{altered-readback'); }
  }
});
test('bounded schedule reaches its maximum without eviction, sliding dates or invented completions', async () => {
  const storage = memory(); const api = adapter(storage);
  for (let index = 3; index < LIMITS.jobs; index++) ok(await api.createManual(manual({ note: `Explicit fixture appointment ${index}` })));
  const before = storage.values.get(KEY); const value = await snapshot(api);
  assert.equal(value.jobs.length, LIMITS.jobs); assert.ok(value.jobs.every((record) => record.submission === null));
  error(await api.createManual(manual()), 'validation', /limit/);
  assert.equal(storage.values.get(KEY), before); assert.equal(job(value).scheduledStartAt, SEED_START);
});
test('offline manager actions are rejected immediately without queueing or local writes', async () => {
  const { storage, clock, rooms, turnover, media } = fixture({ finished: true });
  const api = adapter(storage, { clock, rooms, turnover, media: async () => media, isOnline: () => false });
  const initial = await snapshot(api); const count = storage.calls.set;
  assert.equal(job(initial).canReview, false);
  assert.equal(job(initial, 'practice-cedar').canEditSchedule, false);
  assert.ok(initial.warnings.some((warning) => /Offline:/.test(warning)));
  for (const invoke of [() => assign(api, initial), () => api.createManual(manual()),
    () => api.reschedule({ jobId: 'practice-cedar', scheduledStartAt: LATER, expectedRevision: job(initial, 'practice-cedar').revision }),
    () => api.cancel({ jobId: 'practice-cedar', expectedRevision: job(initial, 'practice-cedar').revision }),
    () => api.review({ jobId: JOB, status: 'approved', note: '', expectedRevision: job(initial).revision }),
    () => api.retryReview()]) error(await invoke(), 'unsupported', /Offline.*no action was queued/);
  assert.equal(storage.calls.set, count);
});

test('verified local uploaded hero and ordered room references project into Homes without object URLs or evidence inflation', async () => {
  const { api, media } = fixture({ finished: true });
  media.push(mediaRecord({ id: 'uploaded-hero', scope: 'hero', key: JOB }),
    { ...mediaRecord({ id: 'reference-last', scope: 'reference', key: 'living-room' }), order: 1 },
    { ...mediaRecord({ id: 'reference-first', scope: 'reference', key: 'living-room' }), order: 0 });
  const createObjectURL = URL.createObjectURL;
  URL.createObjectURL = () => { throw new Error('Adapter must not create object URLs'); };
  try {
    const value = await snapshot(api); const property = value.properties.find((entry) => entry.id === JOB);
    assert.equal(property.heroMedia.id, 'uploaded-hero'); assert.ok(property.heroMedia.blob instanceof Blob);
    const room = property.rooms.find((entry) => entry.id === 'living-room');
    assert.deepEqual(room.referenceMedia.map((record) => record.id), ['reference-first', 'reference-last']);
    assert.equal(room.references.length, 1); // Built-in stock reference remains explicitly illustrative.
    assert.equal(job(value).evidenceCount, 8);
    assert.equal(value.properties.find((entry) => entry.id === 'practice-cedar').heroMedia, null);
    property.heroMedia.caption = 'Caller mutation'; room.referenceMedia[0].caption = 'Caller mutation';
    const refreshed = await snapshot(api); const saved = refreshed.properties.find((entry) => entry.id === JOB);
    assert.equal(saved.heroMedia.caption, 'Explicit local test fixture original');
    assert.equal(saved.rooms.find((entry) => entry.id === 'living-room').referenceMedia[0].caption, 'Explicit local test fixture original');
    const originals = ok(await api.getMedia(JOB)); originals[0].caption = 'Caller mutation';
    assert.equal(ok(await api.getMedia(JOB))[0].caption, 'Explicit local test fixture original');
  } finally { URL.createObjectURL = createObjectURL; }
});

test('manual request retries preserve one original appointment across reload, reassignment, reschedule and cancellation', async () => {
  const storage = memory(); const api = adapter(storage); const input = manual();
  const initial = ok(await api.createManual(input)); const id = 'practice-manual-1'; const count = storage.calls.set;
  const again = ok(await adapter(storage).createManual({ ...input }));
  assert.equal(again.jobs.length, 4); assert.equal(storage.calls.set, count);
  const reassigned = ok(await assign(api, again, id, MAYA));
  const moved = ok(await api.reschedule({ jobId: id, scheduledStartAt: '2026-12-08T18:00:00.000Z', expectedRevision: job(reassigned, id).revision }));
  const cancelled = ok(await api.cancel({ jobId: id, expectedRevision: job(moved, id).revision }));
  const edits = storage.calls.set;
  const retried = ok(await adapter(storage).createManual(input));
  assert.equal(retried.jobs.length, 4); assert.equal(job(retried, id).cleanerId, MAYA);
  assert.equal(job(retried, id).scheduledStartAt, job(cancelled, id).scheduledStartAt); assert.equal(job(retried, id).cancelled, true);
  assert.equal(storage.calls.set, edits);
  const saved = JSON.parse(storage.values.get(KEY)).jobs.find((record) => record.id === id);
  assert.equal(saved.creationRequestId, input.requestId);
  assert.deepEqual(saved.creationPayload, { propertyId: input.propertyId, cleanerId: input.cleanerId, scheduledStartAt: input.scheduledStartAt, scheduledEndAt: null, note: input.note });
  assert.equal(Object.hasOwn(job(initial, id), 'creationPayload'), false); assert.equal(Object.hasOwn(job(initial, id), 'creationRequestId'), false);
});
test('manual request reuse with different original input conflicts, while a new deliberate request creates a new appointment', async () => {
  const storage = memory(); const api = adapter(storage); const input = manual(); ok(await api.createManual(input));
  const saved = storage.values.get(KEY); const count = storage.calls.set;
  for (const patch of [{ propertyId: JOB }, { cleanerId: MAYA }, { scheduledStartAt: START }, { scheduledEndAt: '2026-12-06T19:00:00.000Z' }, { note: 'Different intent' }]) {
    error(await api.createManual({ ...input, ...patch }), 'conflict', /different original input/);
    assert.equal(storage.values.get(KEY), saved); assert.equal(storage.calls.set, count);
  }
  const deliberate = ok(await api.createManual({ ...input, requestId: 'new-intentional-request' }));
  assert.equal(deliberate.jobs.length, 5); assert.ok(job(deliberate, 'practice-manual-2'));
  const corrupt = JSON.parse(storage.values.get(KEY)); corrupt.jobs[4].creationRequestId = corrupt.jobs[3].creationRequestId;
  const raw = JSON.stringify(corrupt); storage.values.set(KEY, raw);
  error(await api.getSnapshot(), 'storage', /request IDs must be unique/);
  error(await api.createManual(manual()), 'storage'); assert.equal(storage.values.get(KEY), raw);
});
test('a caller timing out after a persisted manual request can safely retry without a second appointment', async () => {
  const storage = memory(); const input = manual(); let release;
  const pendingMedia = new Promise((resolve) => { release = resolve; });
  const api = adapter(storage, { media: () => pendingMedia });
  const first = api.createManual(input);
  const timedOut = await Promise.race([first, new Promise((resolve) => setTimeout(() => resolve('caller-timeout'), 2))]);
  assert.equal(timedOut, 'caller-timeout');
  assert.equal(JSON.parse(storage.values.get(KEY)).jobs.length, 4);
  // A caller timeout does not release the full mutation critical section.
  let retryFinished = false;
  const retryPending = adapter(storage).createManual(input).then((value) => { retryFinished = true; return value; });
  await new Promise((resolve) => setTimeout(resolve, 2));
  assert.equal(retryFinished, false); assert.equal(storage.calls.set, 1);
  release([]); const originalOutcome = ok(await first);
  const retry = ok(await retryPending); assert.equal(retry.jobs.length, 4);
  assert.equal(originalOutcome.jobs.length, 4); assert.equal(storage.calls.set, 1);
});
test('post-write snapshot failure reports an unverified manual outcome and a same-request retry returns exactly one appointment', async () => {
  const storage = memory(); const input = manual(); const api = adapter(storage);
  const get = storage.getItem; const set = storage.setItem; let postWriteFailure = false;
  storage.setItem = (key, value) => { set(key, value); if (key === KEY) postWriteFailure = true; };
  storage.getItem = (key) => postWriteFailure && key === 'royalclean.practice.clock.v1' ? denied() : get(key);
  error(await api.createManual(input), 'storage', /Outcome unverified.*same request ID/);
  assert.equal(JSON.parse(storage.values.get(KEY)).jobs.length, 4); assert.equal(storage.calls.set, 1);
  postWriteFailure = false;
  const retry = ok(await api.createManual(input));
  assert.equal(retry.jobs.length, 4); assert.ok(job(retry, 'practice-manual-1')); assert.equal(storage.calls.set, 1);
  const refreshedRetry = ok(await adapter(storage).createManual(input));
  assert.equal(refreshedRetry.jobs.length, 4); assert.equal(storage.calls.set, 1);
});
test('post-write review snapshot failure reports uncertainty and rereading/retrying the saved decision adds no duplicate history', async () => {
  const { api, storage, turnover } = fixture({ finished: true }); const initial = await snapshot(api);
  const original = JSON.stringify(ok(turnover.read(JOB)).finished); const count = storage.calls.set;
  const get = storage.getItem; const set = storage.setItem; let postWriteFailure = false;
  storage.setItem = (key, value) => { set(key, value); if (key === PRACTICE_TURNOVER_STORAGE_PREFIX + JOB) postWriteFailure = true; };
  storage.getItem = (key) => postWriteFailure && key === KEY ? denied() : get(key);
  error(await api.review({ jobId: JOB, status: 'approved', note: 'Actual saved local test decision', expectedRevision: job(initial).revision }), 'storage', /Outcome unverified.*saved review/);
  assert.equal(api.hasPendingReview(), true);
  postWriteFailure = false;
  const current = await snapshot(api); assert.equal(job(current).review.status, 'approved'); assert.equal(job(current).reviewHistory.length, 1);
  assert.equal(api.hasPendingReview(), true); assert.equal(job(current).canReview, false);
  assert.equal(storage.calls.set, count + 1);
  const same = ok(await api.retryReview()); assert.equal(api.hasPendingReview(), false);
  assert.equal(job(same).reviewHistory.length, 1); assert.equal(storage.calls.set, count + 1);
  assert.equal(JSON.stringify(ok(turnover.read(JOB)).finished), original);
});

test('a corrupt current clock draft does not replace or hide the completed frozen session and blocks unsafe scheduling', async () => {
  const { api, storage, turnover } = fixture({ finished: true });
  const raw = '{corrupt-current-clock-draft'; storage.values.set('royalclean.practice.clock.v1', raw);
  storage.values.set('royalclean.practice.rooms.v1.' + JOB, '{corrupt-current-room-draft');
  const value = await snapshot(api); const completed = job(value); const count = storage.calls.set;
  assert.deepEqual(completed.attendance, { startedAt: START, endedAt: END, durationSeconds: 3602, verified: false });
  assert.equal(completed.canReview, true); assert.equal(completed.progress.completed, 8);
  assert.equal(job(value, 'practice-cedar').canEditSchedule, false);
  assert.ok(value.warnings.some((warning) => /Completed attendance still uses the frozen original session.*nothing was repaired/.test(warning)));
  error(await assign(api, value), 'storage', /active attendance is unknown/);
  error(await api.createManual(manual()), 'storage', /active attendance is unknown/);
  assert.equal(storage.calls.set, count); assert.equal(storage.values.get('royalclean.practice.clock.v1'), raw);
  const reviewed = ok(await api.review({ jobId: JOB, status: 'approved', note: 'Frozen originals checked', expectedRevision: completed.revision }));
  assert.equal(job(reviewed).review.status, 'approved'); assert.equal(ok(turnover.read(JOB)).finished.durationSeconds, 3602);
  assert.equal(storage.values.get('royalclean.practice.clock.v1'), raw);
});

test('browser without Web Locks rejects every manager mutation without an unsafe storage queue fallback', async () => {
  await browser(null, async () => {
    const { storage, media } = fixture({ finished: true });
    const api = adapter(storage, { media: async () => media });
    const initial = await snapshot(api); const count = storage.calls.set;
    assert.equal(job(initial).canReview, false); assert.equal(job(initial, 'practice-cedar').canEditSchedule, false);
    assert.ok(initial.warnings.some((warning) => /Web Locks.*no unsafe fallback/.test(warning)));
    for (const invoke of [() => assign(api, initial), () => api.createManual(manual()),
      () => api.reschedule({ jobId: 'practice-cedar', scheduledStartAt: LATER, expectedRevision: job(initial, 'practice-cedar').revision }),
      () => api.cancel({ jobId: 'practice-cedar', expectedRevision: job(initial, 'practice-cedar').revision }),
      () => api.review({ jobId: JOB, status: 'approved', note: '', expectedRevision: job(initial).revision }),
      () => api.retryReview()]) error(await invoke(), 'unsupported', /Web Locks API.*secure context.*nothing was queued or changed/);
    assert.equal(storage.calls.set, count);
  });
});
test('browser lock acquisition rejection never enters the storage critical section', async () => {
  await browser({ request: async () => { throw new Error('Browser denied the lock'); } }, async () => {
    const storage = memory(); const api = adapter(storage);
    error(await api.createManual(manual()), 'unsupported', /could not acquire the Web Lock.*Nothing was queued or changed/);
    assert.equal(storage.calls.get, 0); assert.equal(storage.calls.set, 0);
  });
});
test('browser lock acquisition is bounded and aborts the request before any mutation', async () => {
  const originalSetTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (work, delay, ...args) => originalSetTimeout(work, delay === 5000 ? 2 : delay, ...args);
  try {
    await browser({ request: (_name, options) => new Promise((_resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(new Error('Lock wait aborted')), { once: true });
    }) }, async () => {
      const storage = memory();
      error(await adapter(storage).createManual(manual()), 'conflict', /Lock wait expired.*nothing was queued or changed/);
      assert.equal(storage.calls.get, 0); assert.equal(storage.calls.set, 0);
    });
  } finally { globalThis.setTimeout = originalSetTimeout; }
});
test('browser tabs serialize colliding manual writes and hold the lock through the original post-save snapshot', async () => {
  for (const kind of ['distinct', 'same', 'conflicting']) {
    const locks = testLocks();
    await browser(locks, async () => {
      const storage = memory(); const tabA = { ...storage }; const tabB = { ...storage };
      const input = manual({ requestId: `browser-collision-${kind}` });
      const secondInput = kind === 'distinct' ? { ...input, requestId: 'second-intent', note: 'Second intentional appointment' }
        : kind === 'conflicting' ? { ...input, note: 'Different input for the same request' } : { ...input };
      const reachedSnapshot = deferred(); const releaseSnapshot = deferred();
      const apiA = adapter(tabA, { media: async () => { reachedSnapshot.resolve(); return releaseSnapshot.promise; } });
      const apiB = adapter(tabB); let second;
      tabA.setItem = (key, value) => {
        // Actual reentrant interleaving at check/set: without a shared lock both
        // operations allocate manual-1, acknowledge it and overwrite each other.
        if (key === KEY && !second) second = apiB.createManual(secondInput);
        storage.setItem(key, value);
      };
      const first = apiA.createManual(input);
      await reachedSnapshot.promise;
      assert.ok(second); assert.equal(locks.state.requests, 2); assert.equal(locks.state.active, 1);
      assert.equal(storage.calls.set, 1); assert.equal(JSON.parse(storage.values.get(KEY)).jobs.length, 4);
      let completed = false; void second.then(() => { completed = true; });
      await new Promise((resolve) => setTimeout(resolve, 2)); assert.equal(completed, false);
      releaseSnapshot.resolve([]);
      const original = ok(await first); assert.equal(original.jobs.length, 4);
      const outcome = await second;
      if (kind === 'conflicting') error(outcome, 'conflict', /different original input/);
      else assert.equal(ok(outcome).jobs.length, kind === 'distinct' ? 5 : 4);
      const saved = JSON.parse(storage.values.get(KEY));
      assert.deepEqual(saved.jobs.filter((entry) => entry.source === 'manual').map((entry) => entry.id), kind === 'distinct' ? ['practice-manual-1', 'practice-manual-2'] : ['practice-manual-1']);
      assert.equal(saved.nextManualId, kind === 'distinct' ? 3 : 2);
      assert.equal(storage.calls.set, kind === 'distinct' ? 2 : 1); assert.equal(locks.state.maximum, 1);
    });
  }
});
test('browser tabs cannot acknowledge two schedule changes with one stale revision', async () => {
  const locks = testLocks();
  await browser(locks, async () => {
    const storage = memory(); const tabA = { ...storage }; const tabB = { ...storage };
    const apiA = adapter(tabA); const apiB = adapter(tabB); const initial = await snapshot(apiA); let second;
    tabA.setItem = (key, value) => { if (key === KEY && !second) second = assign(apiB, initial, 'practice-cedar', MAYA); storage.setItem(key, value); };
    ok(await assign(apiA, initial)); error(await second, 'conflict', /changed/);
    assert.equal(job(await snapshot(apiB), 'practice-cedar').cleanerId, ALEX);
    assert.equal(storage.calls.set, 1); assert.equal(locks.state.maximum, 1);
  });
});
test('an injectable exclusive lock coordinates distinct Node tab storage wrappers without browser globals', async () => {
  const locks = testLocks(); const storage = memory();
  const mutationLock = (name, work) => locks.request(name, { mode: 'exclusive', signal: new AbortController().signal }, work);
  const apiA = adapter({ ...storage }, { mutationLock }); const apiB = adapter({ ...storage }, { mutationLock });
  const values = await Promise.all([apiA.createManual(manual()), apiB.createManual(manual())]);
  assert.ok(values.every((value) => value.ok));
  assert.equal(JSON.parse(storage.values.get(KEY)).jobs.length, 5); assert.equal(locks.state.maximum, 1);
});
test('explicit private-turnover review retries preserve the original decision time and note for denied, discarded and unreadable saves', async () => {
  for (const failure of ['denied', 'discarded', 'unreadable']) {
    const { storage, media } = fixture({ finished: true, records: true });
    let reviewTime = '2026-12-05T20:00:00.000Z';
    const api = adapter(storage, { now: () => new Date(reviewTime), media: async () => media });
    const initial = await snapshot(api); const original = JSON.stringify(ok(createPracticeTurnover(storage).read(JOB)).finished);
    const key = PRACTICE_TURNOVER_STORAGE_PREFIX + JOB;
    const originalRaw = storage.values.get(key); const set = storage.setItem; const get = storage.getItem; let wrote = false;
    storage.setItem = (name, value) => {
      if (name !== key) return set(name, value);
      if (failure === 'denied') return denied();
      if (failure === 'discarded') return;
      set(name, value); wrote = true;
    };
    storage.getItem = (name) => failure === 'unreadable' && wrote && name === key ? denied() : get(name);
    const input = { jobId: JOB, status: 'changes_requested', note: 'Keep this exact original retry note', expectedRevision: job(initial).revision };
    error(await api.review(input), 'storage', /retryReview\(\).*original decision/);
    assert.equal(api.hasPendingReview(), true);
    storage.setItem = set; storage.getItem = get;
    if (failure !== 'unreadable') assert.equal(storage.values.get(key), originalRaw);
    const readOnly = await snapshot(api); const writes = storage.calls.set;
    assert.equal(job(readOnly).canReview, false); assert.ok(readOnly.warnings.some((warning) => /retryReview\(\).*refreshing cannot resolve/.test(warning)));
    assert.equal(storage.calls.set, writes); // Refresh never retries or clears the private attempt.
    input.note = 'A later caller mutation is not a new decision'; reviewTime = '2026-12-06T22:00:00.000Z';
    error(await api.review({ ...input, status: 'approved', expectedRevision: job(readOnly).revision }), 'storage', /retryReview\(\).*original note and timestamp/);
    const retried = ok(await api.retryReview()); const review = job(retried).review;
    assert.deepEqual(review, { status: 'changes_requested', note: 'Keep this exact original retry note', at: '2026-12-05T20:00:00.000Z', localOnly: true });
    assert.equal(job(retried).canReview, true); assert.equal(job(retried).reviewHistory.length, 1);
    assert.equal(job(retried).submission.id, job(initial).submission.id);
    assert.equal(JSON.stringify(ok(createPracticeTurnover(storage).read(JOB)).finished), original);
    assert.equal(api.hasPendingReview(), false);
    const count = storage.calls.set;
    error(await api.retryReview(), 'validation', /No retained manager review attempt.*nothing was retried or changed/);
    const again = await snapshot(api); assert.equal(again.revision, retried.revision); assert.equal(storage.calls.set, count);
    assert.equal(job(again).reviewHistory.length, 1);
  }
});
test('review retry cannot overwrite changed or corrupt state, and missing original Blobs keep the attempt pending', async () => {
  for (const failure of ['changed', 'corrupt', 'missing-state', 'missing-original']) {
    const { storage, media } = fixture({ finished: true }); const api = adapter(storage, { media: async () => media });
    const initial = await snapshot(api); const key = PRACTICE_TURNOVER_STORAGE_PREFIX + JOB;
    const set = storage.setItem; storage.setItem = () => {};
    error(await api.review({ jobId: JOB, status: 'changes_requested', note: 'Original pending review', expectedRevision: job(initial).revision }), 'storage');
    storage.setItem = set;
    if (failure === 'changed') ok(createPracticeTurnover(storage).review(JOB, { status: 'approved', note: 'Different tab saved this outcome', localPractice: true }));
    if (failure === 'corrupt') storage.values.set(key, '{corrupt-after-review-failure');
    if (failure === 'missing-state') storage.values.delete(key);
    let removed; if (failure === 'missing-original') removed = media.pop();
    const raw = storage.values.get(key); const count = storage.calls.set;
    error(await api.retryReview(), failure === 'changed' || failure === 'missing-state' ? 'conflict' : 'storage', failure === 'changed' ? /Stored data changed.*Nothing was overwritten/ : undefined);
    assert.equal(storage.values.get(key), raw); assert.equal(storage.calls.set, count);
    if (failure === 'missing-original') {
      media.push(removed);
      const retried = ok(await api.retryReview()); assert.equal(job(retried).review.note, 'Original pending review'); assert.equal(job(retried).reviewHistory.length, 1);
    }
  }
});
test('browser review retry holds the shared lock during original verification and rejects a competing stale review', async () => {
  const locks = testLocks();
  await browser(locks, async () => {
    const { storage, media } = fixture({ finished: true }); const tabA = { ...storage }; const tabB = { ...storage };
    const entered = deferred(); const release = deferred(); let pause = false;
    const apiA = adapter(tabA, { media: async () => { if (pause) { pause = false; entered.resolve(); await release.promise; } return media; } });
    const apiB = adapter(tabB, { media: async () => media }); const initial = await snapshot(apiA);
    const set = tabA.setItem; tabA.setItem = () => {};
    error(await apiA.review({ jobId: JOB, status: 'changes_requested', note: 'Exact original retry', expectedRevision: job(initial).revision }), 'storage');
    tabA.setItem = set; const before = storage.calls.set; pause = true;
    const retry = apiA.retryReview(); await entered.promise;
    const competitor = apiB.review({ jobId: JOB, status: 'approved', note: 'Competing stale approval', expectedRevision: job(initial).revision });
    await new Promise((resolve) => setTimeout(resolve, 2)); assert.equal(storage.calls.set, before); assert.equal(locks.state.active, 1);
    release.resolve(); const retried = ok(await retry); error(await competitor, 'conflict', /changed/);
    assert.equal(job(retried).review.note, 'Exact original retry'); assert.equal(job(retried).reviewHistory.length, 1);
    assert.equal(storage.calls.set, before + 1); assert.equal(locks.state.maximum, 1);
  });
});

test('a retry with no retained manager attempt reports no attempt instead of manufacturing success', async () => {
  const { api, storage } = fixture({ finished: true }); const initial = await snapshot(api); const count = storage.calls.set;
  assert.equal(api.hasPendingReview(), false);
  error(await api.retryReview(), 'validation', /No retained manager review attempt.*nothing was retried or changed/);
  error(await api.review({ jobId: JOB, status: 'approved', note: '', expectedRevision: 'invalid-loaded-revision' }), 'conflict');
  assert.equal(api.hasPendingReview(), false);
  error(await api.retryReview(), 'validation', /No retained manager review attempt/);
  assert.equal((await snapshot(api)).revision, initial.revision); assert.equal(storage.calls.set, count);
});
test('a saved retry with an unreadable post-save snapshot remains reachable and verifies without another history entry', async () => {
  const { storage, media } = fixture({ finished: true }); const api = adapter(storage, { media: async () => media });
  const initial = await snapshot(api); const key = PRACTICE_TURNOVER_STORAGE_PREFIX + JOB;
  const get = storage.getItem; const set = storage.setItem; storage.setItem = () => {};
  error(await api.review({ jobId: JOB, status: 'changes_requested', note: 'Retain through retry snapshot failure', expectedRevision: job(initial).revision }), 'storage');
  let wrote = false;
  storage.setItem = (name, value) => { set(name, value); if (name === key) wrote = true; };
  storage.getItem = (name) => wrote && name === KEY ? denied() : get(name);
  const before = storage.calls.set;
  error(await api.retryReview(), 'storage', /Outcome unverified.*explicitly retryReview/);
  assert.equal(api.hasPendingReview(), true); assert.equal(storage.calls.set, before + 1);
  storage.setItem = set; storage.getItem = get;
  const refreshed = await snapshot(api); assert.equal(api.hasPendingReview(), true);
  assert.equal(job(refreshed).reviewHistory.length, 1); assert.equal(job(refreshed).review.note, 'Retain through retry snapshot failure');
  const verified = ok(await api.retryReview()); assert.equal(api.hasPendingReview(), false);
  assert.equal(job(verified).reviewHistory.length, 1); assert.equal(storage.calls.set, before + 1);
});
test('browser tabs serialize two reviews using the same loaded revision and preserve the exact frozen original', async () => {
  const locks = testLocks();
  await browser(locks, async () => {
    const { storage, media } = fixture({ finished: true }); const tabA = { ...storage }; const tabB = { ...storage };
    const reached = deferred(); const release = deferred(); let pause = false;
    const apiA = adapter(tabA, { media: async () => { if (pause) { pause = false; reached.resolve(); await release.promise; } return media; } });
    const apiB = adapter(tabB, { media: async () => media }); const initial = await snapshot(apiA);
    const original = JSON.stringify(ok(createPracticeTurnover(storage).read(JOB)).finished); const before = storage.calls.set;
    pause = true;
    const first = apiA.review({ jobId: JOB, status: 'changes_requested', note: 'First explicit review', expectedRevision: job(initial).revision });
    await reached.promise;
    const second = apiB.review({ jobId: JOB, status: 'approved', note: 'Second stale review', expectedRevision: job(initial).revision });
    await new Promise((resolve) => setTimeout(resolve, 2)); assert.equal(storage.calls.set, before);
    release.resolve(); ok(await first); error(await second, 'conflict', /changed/);
    const current = await snapshot(apiB); assert.equal(job(current).review.note, 'First explicit review'); assert.equal(job(current).reviewHistory.length, 1);
    assert.equal(JSON.stringify(ok(createPracticeTurnover(storage).read(JOB)).finished), original);
    assert.equal(storage.calls.set, before + 1); assert.equal(locks.state.maximum, 1);
  });
});
