import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

// Real strict tsc compilation into a disposable directory, not production/browser tests.
const project = fileURLToPath(new URL('../', import.meta.url));
const temporary = await mkdtemp(join(tmpdir(), 'royalclean-practice-turnover-'));
after(async () => rm(temporary, { recursive: true, force: true }));
execFileSync(process.execPath, [join(project, 'node_modules/typescript/bin/tsc'),
  '--target', 'ES2022', '--module', 'ES2022', '--moduleResolution', 'Bundler',
  '--lib', 'ES2022,DOM', '--strict', '--outDir', temporary,
  join(project, 'src/services/practiceTurnover.ts'), join(project, 'src/services/practiceTurnoverConfig.ts'),
], { cwd: project, stdio: 'pipe' });
for (const name of ['practiceTurnover', 'practiceTurnoverConfig', 'practiceRoomConfig']) {
  const source = await readFile(join(temporary, `${name}.js`), 'utf8');
  await writeFile(join(temporary, `${name}.mjs`), source.replace(/from ["'](\.\/[^"']+)["']/g, "from '$1.mjs'"));
}
const { createPracticeTurnover, getPracticeTurnoverOutstandingRequirements, parsePracticeQuantity, parsePracticeMoneyCents, PRACTICE_TURNOVER_LIMITS: LIMITS, PRACTICE_TURNOVER_STORAGE_PREFIX } = await import(pathToFileURL(join(temporary, 'practiceTurnover.mjs')));
const { getPracticeTurnoverConfig, PRACTICE_ISSUE_CATEGORIES, PRACTICE_URGENT_SAFETY_NOTICE } = await import(pathToFileURL(join(temporary, 'practiceTurnoverConfig.mjs')));
const { getPracticeRooms } = await import(pathToFileURL(join(temporary, 'practiceRoomConfig.mjs')));
const JOB = 'practice-willow';
const KEY = PRACTICE_TURNOVER_STORAGE_PREFIX + JOB;
const START = '2026-12-04T17:00:00.123Z';
const END = '2026-12-04T18:01:02.456Z';
const LATER = '2026-12-04T19:00:00.000Z';
const CONFIG = getPracticeTurnoverConfig(JOB);
const ROOM_CONFIG = getPracticeRooms(JOB);
const INVENTORY_INPUT = { actualInput: '24', note: '', photoIds: [] };
const ISSUE = { id: 'issue-1', location: 'Kitchen', category: 'maintenance', note: 'Tap is leaking', urgency: 'routine', photoIds: ['issue-photo-1'], safetyAcknowledged: false };
const PURCHASE = { id: 'purchase-1', itemId: 'coffee-pods', quantityInput: '96', amountInput: '19.99', actualInput: '100', note: 'Bought a box', photoIds: ['receipt-1'] };
const ISSUE_PHOTO = { id: 'issue-photo-1', scope: 'issue', key: ISSUE.id };
const RECEIPT = { id: 'receipt-1', scope: 'purchase', key: PURCHASE.id };

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  const calls = { get: 0, set: 0 };
  return {
    values, calls,
    getItem(key) { calls.get++; return values.get(key) ?? null; },
    setItem(key, value) { calls.set++; values.set(key, value); },
  };
}
const denied = () => { throw new Error('Storage denied'); };
const service = (storage = memoryStorage(), now = () => new Date(END)) => createPracticeTurnover(storage, { now });
function ok(result) { assert.equal(result.ok, true, result.error); return result.value; }
function error(result, code, pattern) {
  assert.equal(result.ok, false);
  assert.equal(typeof result.error, 'string');
  assert.ok(result.error.length);
  if (code) assert.equal(result.code, code);
  if (pattern) assert.match(result.error, pattern);
  return result;
}
function finishInput() {
  return {
    clock: { version: 1, mode: 'practice', jobId: JOB, startedAt: START, location: { status: 'captured', latitude: 40.25, longitude: -73.25, accuracy: 15.5 } },
    rooms: { version: 1, mode: 'practice', jobId: JOB, rooms: Object.fromEntries(ROOM_CONFIG.map((room) => [room.id, {
      roomId: room.id, status: 'done', checkedItemIds: room.checklist.map((task) => task.id), notes: `${room.name} reset`, updatedAt: END,
    }])) },
    photos: ROOM_CONFIG.map((room) => ({ id: `photo-${room.id}`, scope: 'room', key: room.id })),
    hasPendingOrFailedMedia: false,
    endLocation: { status: 'denied' },
  };
}
function ready(storage = memoryStorage()) {
  const api = service(storage);
  for (const item of CONFIG.inventory) ok(api.saveInventory(JOB, item.id, { actualInput: String(item.expectedQuantity), note: `Observed ${item.name}`, photoIds: [] }));
  ok(api.setDeparture(JOB, { checkedIds: CONFIG.departureChecks.map((check) => check.id) }));
  return { api, storage, input: finishInput() };
}
function savedIssue(api, draft = ISSUE) {
  ok(api.saveIssueDraft(JOB, draft));
  return ok(api.commitIssue(JOB, draft.id, [{ id: draft.photoIds[0], scope: 'issue', key: draft.id }]));
}
function savedPurchase(api, draft = PURCHASE) {
  ok(api.savePurchaseDraft(JOB, draft));
  return ok(api.commitPurchase(JOB, draft.id, [{ id: draft.photoIds[0], scope: 'purchase', key: draft.id }]));
}
function corrupt(value) {
  const raw = typeof value === 'string' ? value : JSON.stringify(value);
  const storage = memoryStorage({ [KEY]: raw, unrelated: 'keep' });
  const api = service(storage);
  error(api.read(JOB), 'corrupt_state');
  error(api.saveInventory(JOB, 'coffee-pods', INVENTORY_INPUT), 'corrupt_state');
  error(api.finish(JOB, finishInput()), 'corrupt_state');
  assert.equal(storage.values.get(KEY), raw);
  assert.equal(storage.values.get('unrelated'), 'keep');
  assert.equal(storage.calls.set, 0);
}

test('strict TypeScript compiled and service imports without browser globals', () => {
  assert.equal(typeof window, 'undefined');
  assert.equal(typeof createPracticeTurnover, 'function');
});
test('configuration is only Willow with exactly seven relevant fixed inventory quantities and units', () => {
  assert.deepEqual(CONFIG.inventory, [
    { id: 'coffee-pods', name: 'Coffee pods', expectedQuantity: 24, unit: 'pods' },
    { id: 'toilet-paper', name: 'Toilet paper', expectedQuantity: 8, unit: 'rolls' },
    { id: 'paper-towels', name: 'Paper towels', expectedQuantity: 2, unit: 'rolls' },
    { id: 'dishwasher-tablets', name: 'Dishwasher tablets', expectedQuantity: 12, unit: 'tablets' },
    { id: 'laundry-detergent', name: 'Laundry detergent', expectedQuantity: 1, unit: 'bottles' },
    { id: 'toiletries', name: 'Toiletries', expectedQuantity: 4, unit: 'sets' },
    { id: 'garbage-bags', name: 'Garbage bags', expectedQuantity: 10, unit: 'bags' },
  ]);
  assert.equal(CONFIG.departureChecks.length, 4);
  assert.equal(PRACTICE_ISSUE_CATEGORIES.length, 7);
  assert.match(PRACTICE_URGENT_SAFETY_NOTICE, /does not notify a manager or assign blame/);
  for (const job of ['practice-cedar', 'live-job', '', '__proto__', null]) assert.equal(getPracticeTurnoverConfig(job), null);
});
test('configuration returns detached property specific inventory and departure copies', () => {
  const copy = getPracticeTurnoverConfig(JOB);
  copy.inventory[0].expectedQuantity = 999;
  copy.inventory.pop(); copy.departureChecks[0].label = 'Wrong';
  assert.deepEqual(getPracticeTurnoverConfig(JOB), CONFIG);
});
test('read creates defaults without any writes and defaults are independent', () => {
  const storage = memoryStorage(); const api = service(storage);
  const first = ok(api.read(JOB));
  assert.equal(first.issueDraft, null); assert.equal(first.purchaseDraft, null);
  assert.equal(first.finished, null); assert.equal(first.review, null);
  assert.equal(Object.keys(first.inventory).length, 7);
  for (const item of Object.values(first.inventory)) assert.deepEqual(item, { itemId: item.itemId, actualInput: '', note: '', photoIds: [], updatedAt: null });
  first.inventory['coffee-pods'].note = 'Mutation';
  assert.equal(ok(api.read(JOB)).inventory['coffee-pods'].note, '');
  assert.equal(storage.calls.set, 0); assert.equal(storage.values.size, 0);
});
test('every operation rejects all non Willow jobs without storage access', () => {
  const storage = memoryStorage(); const api = service(storage);
  for (const job of ['practice-cedar', 'practice-other', 'live-job', '', '__proto__', null, undefined]) {
    for (const invoke of [() => api.read(job), () => api.saveInventory(job, 'coffee-pods', INVENTORY_INPUT),
      () => api.outstandingRequirements(job, finishInput()),
      () => api.saveIssueDraft(job, ISSUE), () => api.commitIssue(job, ISSUE.id, [ISSUE_PHOTO]), () => api.acknowledgeIssueSafety(job, ISSUE.id, true),
      () => api.savePurchaseDraft(job, PURCHASE), () => api.commitPurchase(job, PURCHASE.id, [RECEIPT]),
      () => api.setDeparture(job, { checkedIds: [] }), () => api.finish(job, finishInput()),
      () => api.review(job, { status: 'approved', localPractice: true }), () => api.retryPendingWrite(job)]) error(invoke(), 'job_not_allowed');
  }
  assert.deepEqual(storage.calls, { get: 0, set: 0 });
});
test('inventory saves raw invalid count strings and notes across factory refresh without coercion', () => {
  const storage = memoryStorage();
  for (const actualInput of ['', 'NaN', '-1', '1.5', 'Infinity', '  0012  ', 'not a number']) {
    const value = ok(service(storage).saveInventory(JOB, 'coffee-pods', { actualInput, note: ' \nVisible note\t ', photoIds: ['stock-photo'] }));
    assert.equal(value.inventory['coffee-pods'].actualInput, actualInput);
    assert.deepEqual(ok(service(storage).read(JOB)), value);
  }
});
test('inventory validates configured item, input object, string limits and unique photo IDs', () => {
  const storage = memoryStorage(); const api = service(storage);
  error(api.saveInventory(JOB, 'attic', INVENTORY_INPUT), 'invalid_input');
  for (const input of [null, {}, [], { ...INVENTORY_INPUT, actualInput: NaN }, { ...INVENTORY_INPUT, actualInput: 24 },
    { ...INVENTORY_INPUT, actualInput: 'x'.repeat(65) }, { ...INVENTORY_INPUT, note: 'x'.repeat(2001) },
    { ...INVENTORY_INPUT, photoIds: ['p', 'p'] }, { ...INVENTORY_INPUT, photoIds: Array.from({ length: 13 }, (_, i) => `p${i}`) },
    { ...INVENTORY_INPUT, photoIds: [null] }, { ...INVENTORY_INPUT, photoIds: [''] }]) error(api.saveInventory(JOB, 'coffee-pods', input), 'invalid_input');
  assert.equal(storage.calls.set, 0);
});
test('inventory accepts exact raw input and note limits and unchanged save is idempotent', () => {
  const storage = memoryStorage(); const api = service(storage);
  const input = { actualInput: 'x'.repeat(64), note: 'x'.repeat(2000), photoIds: [] };
  const first = ok(api.saveInventory(JOB, 'coffee-pods', input));
  assert.deepEqual(ok(service(storage, denied).saveInventory(JOB, 'coffee-pods', input)), first);
  assert.equal(storage.calls.set, 1); assert.equal(first.inventory['coffee-pods'].updatedAt, END);
});
test('quantity parser accepts zero, integers, whitespace and limits without accidental coercion', () => {
  for (const [input, expected] of [['0', 0], ['0012', 12], [' 24 ', 24], ['1000000', 1000000]]) assert.equal(ok(parsePracticeQuantity(input)), expected);
  assert.equal(ok(parsePracticeQuantity('1', true)), 1);
  error(parsePracticeQuantity('0', true), 'invalid_input');
  error(parsePracticeQuantity('1', 'true'), 'invalid_input');
});
test('quantity parser rejects NaN, fraction, negative, exponent, Infinity and excessive quantities', () => {
  for (const input of [NaN, Infinity, -1, 1.2, 0, null, undefined, {}, '', ' ', '-1', '+1', '1.0', '1.5', 'NaN', 'Infinity', '1e3', '1,000', '1000001', '9007199254740993', '1'.repeat(65)]) error(parsePracticeQuantity(input), 'invalid_input');
});
test('money conversion uses exact decimal cents, including common floating point traps', () => {
  for (const [input, expected] of [['0.01', 1], ['0.29', 29], ['1.15', 115], ['19.99', 1999], ['1.1', 110], ['10', 1000], [' 001.05 ', 105], ['1000000.00', 100000000]]) assert.equal(ok(parsePracticeMoneyCents(input)), expected);
});
test('money rejects zero, negative, NaN, Infinity, exponent, fraction cents, currency and over limit', () => {
  for (const input of [NaN, 19.99, null, '', ' ', '0', '0.00', '-0.01', '+1', 'NaN', 'Infinity', '1e2', '$1.00', '1,000.00', '.5', '1.', '0.001', '1.005', '1000000.01', '1'.repeat(65)]) error(parsePracticeMoneyCents(input), 'invalid_input');
});
test('issue and purchase partial forms preserve all raw inputs and stable IDs across refresh', () => {
  const storage = memoryStorage(); const api = service(storage);
  const issue = { ...ISSUE, location: '', category: '', note: ' \n', urgency: '', photoIds: [] };
  const purchase = { ...PURCHASE, itemId: '', quantityInput: '-1.5', amountInput: 'NaN', actualInput: 'oops', photoIds: [] };
  ok(api.saveIssueDraft(JOB, issue)); const value = ok(api.savePurchaseDraft(JOB, purchase));
  assert.deepEqual(value.issueDraft, issue); assert.deepEqual(value.purchaseDraft, purchase);
  assert.deepEqual(ok(service(storage).read(JOB)), value);
  issue.note = 'Caller mutation'; purchase.photoIds.push('fake');
  assert.equal(ok(service(storage).read(JOB)).issueDraft.note, ' \n');
  assert.deepEqual(ok(service(storage).read(JOB)).purchaseDraft.photoIds, []);
});
test('forms reject oversized and malformed fields, unknown urgency and nonboolean acknowledgement', () => {
  const storage = memoryStorage(); const api = service(storage);
  for (const draft of [undefined, [], {}, { ...ISSUE, id: '' }, { ...ISSUE, id: '__proto__' }, { ...ISSUE, id: 'x'.repeat(81) },
    { ...ISSUE, location: 'x'.repeat(121) }, { ...ISSUE, category: 'x'.repeat(65) }, { ...ISSUE, note: 'x'.repeat(2001) },
    { ...ISSUE, urgency: 'high' }, { ...ISSUE, safetyAcknowledged: 'true' }, { ...ISSUE, photoIds: ['x', 'x'] }]) error(api.saveIssueDraft(JOB, draft), 'invalid_input');
  for (const draft of [undefined, [], {}, { ...PURCHASE, quantityInput: 1 }, { ...PURCHASE, amountInput: 'x'.repeat(65) },
    { ...PURCHASE, actualInput: 'x'.repeat(65) }, { ...PURCHASE, itemId: 'x'.repeat(81) }, { ...PURCHASE, note: 'x'.repeat(2001) }]) error(api.savePurchaseDraft(JOB, draft), 'invalid_input');
  assert.equal(storage.calls.set, 0);
});
test('explicit null form discard clears only that draft and retains the other form and saved evidence', () => {
  const api = service(); savedIssue(api);
  ok(api.saveIssueDraft(JOB, { ...ISSUE, id: 'issue-2' })); ok(api.savePurchaseDraft(JOB, PURCHASE));
  const value = ok(api.saveIssueDraft(JOB, null));
  assert.equal(value.issueDraft, null); assert.equal(value.issues.length, 1); assert.deepEqual(value.purchaseDraft, PURCHASE);
  assert.equal(ok(api.savePurchaseDraft(JOB, null)).purchaseDraft, null);
});
test('committed issues save all fields and actual timestamps with no notification or assigned blame', () => {
  const storage = memoryStorage(); const api = service(storage); const value = savedIssue(api);
  assert.equal(value.issueDraft, null);
  assert.deepEqual(value.issues[0], { ...ISSUE, createdAt: END, safetyAcknowledgedAt: null, responsibility: 'not_assessed', managerNotified: false });
  assert.deepEqual(ok(service(storage).read(JOB)), value);
});
test('issue commit requires saved matching draft, location, category, note, urgency and photo', () => {
  for (const patch of [{ location: '' }, { location: '   ' }, { category: '' }, { category: 'foreign' }, { note: ' ' }, { urgency: '' }, { photoIds: [] }]) {
    const storage = memoryStorage(); const api = service(storage); const draft = { ...ISSUE, ...patch };
    ok(api.saveIssueDraft(JOB, draft)); const before = storage.values.get(KEY);
    error(api.commitIssue(JOB, ISSUE.id, [ISSUE_PHOTO]));
    assert.equal(storage.values.get(KEY), before); assert.deepEqual(ok(api.read(JOB)).issueDraft, draft);
  }
  const api = service(); error(api.commitIssue(JOB, ISSUE.id, [ISSUE_PHOTO]), 'invalid_input');
  ok(api.saveIssueDraft(JOB, ISSUE)); error(api.commitIssue(JOB, 'other-id', [ISSUE_PHOTO]), 'invalid_input');
});
test('issue photo verification rejects missing, wrong scope, wrong draft and duplicate metadata', () => {
  for (const metadata of [[], [{ ...ISSUE_PHOTO, id: 'different' }], [{ ...ISSUE_PHOTO, scope: 'room', key: 'kitchen' }],
    [{ ...ISSUE_PHOTO, scope: 'issue', key: 'issue-other' }], [ISSUE_PHOTO, ISSUE_PHOTO], [{ ...ISSUE_PHOTO, scope: 'video' }]]) {
    const api = service(); ok(api.saveIssueDraft(JOB, ISSUE)); error(api.commitIssue(JOB, ISSUE.id, metadata), 'photo_linkage');
    assert.deepEqual(ok(api.read(JOB)).issueDraft, ISSUE);
  }
});
test('duplicate issue commit is a no write idempotent retry and does not clear a different new form', () => {
  const storage = memoryStorage(); const api = service(storage); savedIssue(api);
  ok(api.saveIssueDraft(JOB, { ...ISSUE, id: 'issue-2' })); const count = storage.calls.set;
  const before = ok(api.read(JOB)); assert.deepEqual(ok(service(storage, denied).commitIssue(JOB, ISSUE.id, [])), before);
  assert.equal(storage.calls.set, count); error(api.saveIssueDraft(JOB, ISSUE), 'invalid_input');
});
test('purchase commit records exact cents and absolute observed count preserving existing inventory notes and photos', () => {
  const storage = memoryStorage(); const api = service(storage);
  ok(api.saveInventory(JOB, 'coffee-pods', { actualInput: '24', note: 'Stock shelf', photoIds: ['stock-photo'] }));
  const value = savedPurchase(api);
  assert.equal(value.purchaseDraft, null);
  assert.deepEqual(value.purchases[0], { ...PURCHASE, quantity: 96, amountCents: 1999, actualQuantity: 100, createdAt: END });
  assert.deepEqual(value.inventory['coffee-pods'], { itemId: 'coffee-pods', actualInput: '100', note: 'Stock shelf', photoIds: ['stock-photo'], updatedAt: END });
  assert.deepEqual(ok(service(storage).read(JOB)), value);
});
test('purchase requires inventory match, positive integer quantity, positive exact money and nonnegative updated count', () => {
  for (const patch of [{ itemId: 'unknown' }, { itemId: '' }, { quantityInput: '0' }, { quantityInput: '-1' }, { quantityInput: '1.5' },
    { quantityInput: 'NaN' }, { quantityInput: '1000001' }, { amountInput: '0' }, { amountInput: '-1' }, { amountInput: '1.005' },
    { amountInput: 'NaN' }, { actualInput: '' }, { actualInput: '-1' }, { actualInput: '1.5' }, { actualInput: 'NaN' }, { photoIds: [] }]) {
    const storage = memoryStorage(); const api = service(storage); const draft = { ...PURCHASE, ...patch };
    ok(api.savePurchaseDraft(JOB, draft)); const before = storage.values.get(KEY); error(api.commitPurchase(JOB, PURCHASE.id, [RECEIPT]));
    assert.equal(storage.values.get(KEY), before); assert.deepEqual(ok(api.read(JOB)).purchaseDraft, draft);
  }
  const api = service(); error(api.commitPurchase(JOB, PURCHASE.id, [RECEIPT]), 'invalid_input');
});
test('purchase accepts zero updated absolute inventory count without adding purchased quantity', () => {
  const api = service(); const value = savedPurchase(api, { ...PURCHASE, actualInput: '0', amountInput: '0.01' });
  assert.equal(value.inventory['coffee-pods'].actualInput, '0'); assert.equal(value.purchases[0].amountCents, 1);
});
test('receipt linkage rejects missing media, wrong scope, wrong purchase ID and duplicate metadata', () => {
  for (const metadata of [[], [{ ...RECEIPT, id: 'missing' }], [{ ...RECEIPT, scope: 'inventory', key: 'coffee-pods' }],
    [{ ...RECEIPT, key: 'another-purchase' }], [RECEIPT, RECEIPT]]) {
    const api = service(); ok(api.savePurchaseDraft(JOB, PURCHASE)); error(api.commitPurchase(JOB, PURCHASE.id, metadata), 'photo_linkage');
    assert.equal(ok(api.read(JOB)).purchases.length, 0);
  }
});
test('duplicate purchase never adds quantity or overwrites a subsequently corrected count or new draft', () => {
  const storage = memoryStorage(); const api = service(storage); savedPurchase(api);
  ok(api.saveInventory(JOB, 'coffee-pods', { ...INVENTORY_INPUT, actualInput: '88' }));
  ok(api.savePurchaseDraft(JOB, { ...PURCHASE, id: 'purchase-2' }));
  const before = ok(api.read(JOB)); const count = storage.calls.set;
  assert.deepEqual(ok(service(storage, denied).commitPurchase(JOB, PURCHASE.id, [])), before);
  assert.equal(storage.calls.set, count); assert.equal(before.inventory['coffee-pods'].actualInput, '88');
  error(api.savePurchaseDraft(JOB, PURCHASE), 'invalid_input');
});
test('departure validates exact configured choices, canonical order and unchanged idempotence', () => {
  const storage = memoryStorage(); const api = service(storage);
  for (const input of [null, {}, { checkedIds: null }, { checkedIds: ['unknown'] }, { checkedIds: ['keys-returned', 'keys-returned'] }]) error(api.setDeparture(JOB, input), 'invalid_input');
  const ids = CONFIG.departureChecks.map((check) => check.id);
  const first = ok(api.setDeparture(JOB, { checkedIds: [...ids].reverse() }));
  assert.deepEqual(first.departure, { checkedIds: ids, updatedAt: END });
  assert.deepEqual(ok(service(storage, denied).setDeparture(JOB, { checkedIds: ids })), first);
  assert.equal(storage.calls.set, 1);
});
test('finish rejects absent, foreign, live, malformed and future starting clocks', () => {
  for (const clock of [null, { ...finishInput().clock, jobId: 'practice-other' }, { ...finishInput().clock, mode: 'live' },
    { ...finishInput().clock, startedAt: LATER }, { ...finishInput().clock, startedAt: 'bad' },
    { ...finishInput().clock, location: { status: 'captured', latitude: NaN, longitude: 1, accuracy: 1 } }]) {
    const { api, input, storage } = ready(); const count = storage.calls.set;
    error(api.finish(JOB, { ...input, clock })); assert.equal(storage.calls.set, count); assert.equal(ok(api.read(JOB)).finished, null);
  }
});
test('finish rejects every incomplete configured room, checklist and mismatching room set', () => {
  for (const room of ROOM_CONFIG) {
    const { api, input } = ready(); input.rooms.rooms[room.id].status = 'in_progress'; error(api.finish(JOB, input), 'incomplete');
  }
  for (const modify of [(input) => delete input.rooms.rooms.balcony,
    (input) => { input.rooms.jobId = 'practice-other'; },
    (input) => { input.rooms.rooms.entry.checkedItemIds.pop(); },
    (input) => { input.rooms.rooms.entry.checkedItemIds[0] = input.rooms.rooms.entry.checkedItemIds[1]; }]) {
    const { api, input } = ready(); modify(input); error(api.finish(JOB, input), 'incomplete');
  }
});
test('finish requires at least one correctly scoped persisted photo for each configured room', () => {
  for (const room of ROOM_CONFIG) {
    const { api, input } = ready(); input.photos = input.photos.filter((photo) => photo.key !== room.id); error(api.finish(JOB, input), 'photo_linkage');
  }
  const { api, input } = ready(); input.photos[0].scope = 'inventory'; input.photos[0].key = 'coffee-pods'; error(api.finish(JOB, input), 'photo_linkage');
});
test('finish rejects duplicate, unknown scope, foreign room and oversized persisted photo metadata', () => {
  for (const extra of [{ id: 'bad', scope: 'room', key: 'attic' }, { id: 'bad', scope: 'inventory', key: 'unknown' }, { id: 'bad', scope: 'video', key: 'entry' }, { ...finishInput().photos[0] }]) {
    const { api, input } = ready(); input.photos.push(extra); error(api.finish(JOB, input), 'photo_linkage');
  }
  const { api, input } = ready(); input.photos = Array.from({ length: 501 }, (_, i) => ({ id: `p${i}`, scope: 'room', key: 'entry' })); error(api.finish(JOB, input), 'invalid_input');
});
test('finish rejects missing and invalid actual counts on each of the seven inventory items', () => {
  for (const item of CONFIG.inventory) {
    const { api, input } = ready(); ok(api.saveInventory(JOB, item.id, { ...INVENTORY_INPUT, actualInput: '' })); error(api.finish(JOB, input), 'invalid_input');
  }
  for (const actualInput of ['NaN', '-1', '1.5', '1000001']) {
    const { api, input } = ready(); ok(api.saveInventory(JOB, 'coffee-pods', { ...INVENTORY_INPUT, actualInput })); error(api.finish(JOB, input), 'invalid_input');
  }
});
test('finish verifies inventory photo IDs against their actual item linkage', () => {
  for (const metadata of [[], [{ id: 'stock-photo', scope: 'inventory', key: 'toilet-paper' }], [{ id: 'stock-photo', scope: 'room', key: 'kitchen' }]]) {
    const { api, input } = ready(); ok(api.saveInventory(JOB, 'coffee-pods', { ...INVENTORY_INPUT, photoIds: ['stock-photo'] }));
    input.photos.push(...metadata); error(api.finish(JOB, input), 'photo_linkage');
  }
  const { api, input } = ready(); ok(api.saveInventory(JOB, 'coffee-pods', { ...INVENTORY_INPUT, photoIds: ['stock-photo'] }));
  input.photos.push({ id: 'stock-photo', scope: 'inventory', key: 'coffee-pods' }); assert.equal(ok(api.finish(JOB, input)).finished.photos.length, 9);
});
test('finish requires complete departure, no open forms and an explicit false unsaved media flag', () => {
  const { api, input } = ready(); ok(api.setDeparture(JOB, { checkedIds: [] })); error(api.finish(JOB, input), 'incomplete');
  for (const kind of ['issue', 'purchase']) {
    const fixture = ready();
    ok(kind === 'issue' ? fixture.api.saveIssueDraft(JOB, ISSUE) : fixture.api.savePurchaseDraft(JOB, PURCHASE));
    error(fixture.api.finish(JOB, fixture.input), 'incomplete', /forms/);
  }
  for (const flag of [true, undefined, null, 'false', 0]) {
    const fixture = ready(); error(fixture.api.finish(JOB, { ...fixture.input, hasPendingOrFailedMedia: flag }), 'incomplete');
  }
});
test('urgent saved issue blocks finish until explicit safety acknowledgement and never claims manager contacted', () => {
  const { api, input } = ready(); savedIssue(api, { ...ISSUE, urgency: 'urgent' }); input.photos.push(ISSUE_PHOTO);
  error(api.finish(JOB, input), 'incomplete', /safety instructions/);
  error(api.acknowledgeIssueSafety(JOB, ISSUE.id, 'true'), 'invalid_input');
  error(api.acknowledgeIssueSafety(JOB, 'unknown', true), 'invalid_input');
  const value = ok(api.acknowledgeIssueSafety(JOB, ISSUE.id, true)); assert.equal(value.issues[0].safetyAcknowledgedAt, END);
  assert.equal(value.issues[0].managerNotified, false); assert.equal(value.issues[0].responsibility, 'not_assessed');
  assert.equal(ok(api.finish(JOB, input)).finished.issues[0].safetyAcknowledged, true);
});
test('explicit urgent acknowledgement in draft is saved, and revocation blocks finish again', () => {
  const { api, input, storage } = ready(); savedIssue(api, { ...ISSUE, urgency: 'urgent', safetyAcknowledged: true }); input.photos.push(ISSUE_PHOTO);
  const count = storage.calls.set; ok(service(storage, denied).acknowledgeIssueSafety(JOB, ISSUE.id, true)); assert.equal(storage.calls.set, count);
  ok(api.acknowledgeIssueSafety(JOB, ISSUE.id, false)); error(api.finish(JOB, input), 'incomplete');
});
test('finish revalidates saved issue and receipt media rather than trusting commit counts', () => {
  for (const kind of ['issue', 'purchase']) {
    const { api, input } = ready(); kind === 'issue' ? savedIssue(api) : savedPurchase(api);
    error(api.finish(JOB, input), 'photo_linkage');
    input.photos.push(kind === 'issue' ? ISSUE_PHOTO : RECEIPT); assert.ok(ok(api.finish(JOB, input)).finished);
  }
});
test('orphan issue, receipt and inventory evidence is not silently omitted from completion', () => {
  for (const extra of [{ id: 'orphan', scope: 'issue', key: 'uncommitted-issue' }, { id: 'orphan', scope: 'purchase', key: 'uncommitted-purchase' }, { id: 'orphan', scope: 'inventory', key: 'coffee-pods' }]) {
    const { api, input } = ready(); input.photos.push(extra); error(api.finish(JOB, input), 'photo_linkage');
  }
});
test('finish creates full immutable snapshot of actual clock, locations, duration, rooms, inventory and saved evidence', () => {
  const { api, input, storage } = ready(); savedIssue(api); savedPurchase(api); input.photos.push(ISSUE_PHOTO, RECEIPT);
  const before = ok(api.read(JOB)); const value = ok(api.finish(JOB, input)); const finished = value.finished;
  assert.equal(finished.startedAt, START); assert.equal(finished.endedAt, END); assert.equal(finished.durationSeconds, 3662);
  assert.deepEqual(finished.clock, input.clock); assert.deepEqual(finished.endLocation, { status: 'denied' });
  assert.equal(finished.timeSource, 'device'); assert.equal(finished.localOnly, true);
  assert.deepEqual(finished.rooms, input.rooms); assert.deepEqual(finished.photos, input.photos);
  assert.deepEqual(finished.issues, before.issues); assert.deepEqual(finished.purchases, before.purchases);
  assert.deepEqual(finished.departure, before.departure);
  for (const item of CONFIG.inventory) {
    assert.equal(finished.inventory[item.id].name, item.name); assert.equal(finished.inventory[item.id].expectedQuantity, item.expectedQuantity);
    assert.equal(finished.inventory[item.id].unit, item.unit); assert.equal(finished.inventory[item.id].actualQuantity, Number(before.inventory[item.id].actualInput));
  }
  assert.equal(finished.inventory['coffee-pods'].actualQuantity, 100);
  assert.deepEqual(value.review, { status: 'pending', note: '', localPractice: true, reviewedAt: END, history: [] });
  assert.ok(Object.isFrozen(finished)); assert.ok(Object.isFrozen(finished.rooms.rooms.entry)); assert.ok(Object.isFrozen(finished.photos));
  assert.throws(() => { finished.endedAt = LATER; }, TypeError);
  input.clock.location.latitude = 0; input.rooms.rooms.entry.notes = 'Mutated'; input.photos.pop();
  assert.equal(finished.clock.location.latitude, 40.25); assert.equal(finished.photos.length, 10);
  assert.deepEqual(ok(service(storage).read(JOB)), value);
});
test('finish is idempotent across factories with same end and snapshot, even absent new inputs or device time', () => {
  const { api, input, storage } = ready(); const first = ok(api.finish(JOB, input)); const count = storage.calls.set;
  assert.deepEqual(ok(service(storage, denied).finish(JOB, null)), first);
  assert.deepEqual(ok(service(storage, () => new Date(LATER)).finish(JOB, finishInput())), first);
  assert.equal(storage.calls.set, count);
});
test('all cleaner methods are locked after finish, including duplicate commits and draft discard', () => {
  const { api, input, storage } = ready(); savedIssue(api); savedPurchase(api); input.photos.push(ISSUE_PHOTO, RECEIPT); ok(api.finish(JOB, input));
  const count = storage.calls.set;
  for (const invoke of [() => api.saveInventory(JOB, 'coffee-pods', INVENTORY_INPUT), () => api.saveIssueDraft(JOB, null), () => api.commitIssue(JOB, ISSUE.id, []),
    () => api.acknowledgeIssueSafety(JOB, ISSUE.id, true), () => api.savePurchaseDraft(JOB, null), () => api.commitPurchase(JOB, PURCHASE.id, []),
    () => api.setDeparture(JOB, { checkedIds: [] })]) error(invoke(), 'finished_locked');
  assert.equal(storage.calls.set, count);
});
test('practice review requires finish and an explicit local practice flag, and validates status and notes', () => {
  const api = service(); error(api.review(JOB, { status: 'approved', localPractice: true }), 'incomplete');
  const fixture = ready(); ok(fixture.api.finish(JOB, fixture.input));
  for (const input of [null, {}, { status: 'approved' }, { status: 'approved', localPractice: false }, { status: 'paid', localPractice: true },
    { status: 'approved', localPractice: true, note: 'x'.repeat(2001) }, { status: 'approved', localPractice: true, note: 1 }]) error(fixture.api.review(JOB, input), 'invalid_input');
});
test('practice review keeps previous evidence and leaves finished cleaner snapshot locked and unchanged', () => {
  const { api, input, storage } = ready(); const original = ok(api.finish(JOB, input)).finished;
  const changed = ok(service(storage, () => new Date(LATER)).review(JOB, { status: 'changes_requested', note: 'Check receipt', localPractice: true }));
  assert.deepEqual(changed.review.history, [{ status: 'pending', note: '', localPractice: true, reviewedAt: END }]);
  const approved = ok(api.review(JOB, { status: 'approved', note: 'Local example only', localPractice: true }));
  assert.equal(approved.review.history.length, 2); assert.equal(approved.review.history[1].note, 'Check receipt');
  assert.equal(approved.review.history[1].reviewedAt, LATER); assert.deepEqual(approved.finished, original);
  error(api.saveIssueDraft(JOB, ISSUE), 'finished_locked');
  assert.deepEqual(ok(service(storage).read(JOB)), approved);
});
test('unchanged review is idempotent and optional note can be empty', () => {
  const { api, input, storage } = ready(); ok(api.finish(JOB, input));
  const first = ok(api.review(JOB, { status: 'approved', localPractice: true })); const count = storage.calls.set;
  assert.deepEqual(ok(service(storage, denied).review(JOB, { status: 'approved', localPractice: true })), first);
  assert.equal(storage.calls.set, count); assert.equal(first.review.note, '');
});
test('malformed JSON and invalid shape/version/mode/job return corruption without erasing or overwriting', () => {
  for (const value of ['{broken', '', 'undefined', null, [], {}, { ...ok(service().read(JOB)), version: 2 },
    { ...ok(service().read(JOB)), mode: 'live' }, { ...ok(service().read(JOB)), jobId: 'practice-other' }]) corrupt(value);
});
test('stored inventory and form field corruption is reported without silent repair', () => {
  for (const modify of [(state) => delete state.inventory['garbage-bags'], (state) => { state.inventory.extra = state.inventory['coffee-pods']; },
    (state) => { state.inventory['coffee-pods'].actualInput = 1; }, (state) => { state.inventory['coffee-pods'].updatedAt = 'bad'; },
    (state) => { state.issueDraft = { ...ISSUE, note: null }; }, (state) => { state.purchaseDraft = { ...PURCHASE, amountInput: 1 }; },
    (state) => { state.departure.checkedIds = ['foreign']; }]) {
    const state = ok(service().read(JOB)); modify(state); corrupt(state);
  }
});
test('stored committed records require unique IDs, actual exact amounts and no fabricated notification/blame', () => {
  const api = service(); savedIssue(api); savedPurchase(api); const original = ok(api.read(JOB));
  for (const modify of [(state) => state.issues.push(state.issues[0]), (state) => state.purchases.push(state.purchases[0]),
    (state) => { state.purchases[0].amountCents = 2000; }, (state) => { state.purchases[0].actualQuantity = -1; },
    (state) => { state.issues[0].managerNotified = true; }, (state) => { state.issues[0].responsibility = 'guest'; },
    (state) => { state.issueDraft = ISSUE; }, (state) => { state.purchaseDraft = PURCHASE; }]) {
    const state = structuredClone(original); modify(state); corrupt(state);
  }
});
test('stored fabricated finish duration, inventory summary, snapshot or media is rejected rather than trusted', () => {
  const { api, input } = ready(); const original = ok(api.finish(JOB, input));
  for (const modify of [(state) => { state.finished.durationSeconds++; }, (state) => { state.finished.inventory['coffee-pods'].actualQuantity++; },
    (state) => { state.finished.inventory['coffee-pods'].expectedQuantity = 999; }, (state) => { state.inventory['coffee-pods'].note = 'Changed'; },
    (state) => { state.finished.photos.pop(); }, (state) => { state.finished.rooms.rooms.entry.status = 'in_progress'; },
    (state) => { state.finished.localOnly = false; }, (state) => { state.review.localPractice = false; }, (state) => { state.issueDraft = ISSUE; }]) {
    const state = structuredClone(original); modify(state); corrupt(state);
  }
});
test('storage read failure and missing or denied adapter return structured errors without mutation', () => {
  const getter = Object.defineProperties({}, { getItem: { get: denied }, setItem: { get: denied } });
  for (const storage of [null, undefined, {}, getter]) {
    error(createPracticeTurnover(storage).read(JOB), 'storage_read'); error(createPracticeTurnover(storage).saveIssueDraft(JOB, ISSUE), 'storage_read');
  }
  const storage = memoryStorage(); storage.getItem = denied; const api = service(storage);
  error(api.read(JOB), 'storage_read'); error(api.finish(JOB, finishInput()), 'storage_read'); assert.equal(storage.calls.set, 0);
});
test('nonstring storage values are corruption rather than empty defaults', () => {
  for (const raw of [undefined, 1, {}, []]) {
    const storage = memoryStorage(); storage.getItem = () => raw;
    error(service(storage).read(JOB), 'corrupt_state'); assert.equal(storage.calls.set, 0);
  }
});
test('write exceptions preserve saved data and provide detached visible attempted draft for explicit retry', () => {
  const storage = memoryStorage(); const api = service(storage); ok(api.saveIssueDraft(JOB, ISSUE));
  const before = storage.values.get(KEY); const set = storage.setItem; storage.setItem = denied;
  const draft = { ...ISSUE, note: 'New visible note' }; const failure = error(api.saveIssueDraft(JOB, draft), 'storage_write');
  assert.equal(storage.values.get(KEY), before); assert.deepEqual(failure.recovery.visibleDrafts.issueDraft, draft);
  assert.deepEqual(failure.recovery.attemptedState.issueDraft, draft);
  failure.recovery.attemptedState.issueDraft.note = 'Cannot mutate retry';
  error(api.saveInventory(JOB, 'coffee-pods', INVENTORY_INPUT), 'recovery_required');
  storage.setItem = set; assert.deepEqual(ok(api.retryPendingWrite(JOB)).issueDraft, draft);
});
test('discarded writes fail exact readback and explicit retry saves attempted inventory strings without rollback', () => {
  const storage = memoryStorage({ unrelated: 'keep' }); const api = service(storage); const set = storage.setItem;
  storage.setItem = () => {};
  const failure = error(api.saveInventory(JOB, 'coffee-pods', { ...INVENTORY_INPUT, actualInput: '-1.5' }), 'storage_verify');
  assert.equal(failure.recovery.attemptedState.inventory['coffee-pods'].actualInput, '-1.5'); assert.equal(storage.values.has(KEY), false);
  storage.setItem = set; assert.equal(ok(api.retryPendingWrite(JOB)).inventory['coffee-pods'].actualInput, '-1.5');
  assert.equal(storage.values.get('unrelated'), 'keep');
});
test('denied commit readback preserves visible purchase form and explicit retry recognizes actual stored commit only once', () => {
  const storage = memoryStorage(); const api = service(storage); ok(api.savePurchaseDraft(JOB, PURCHASE));
  const get = storage.getItem; let readbackDenied = false;
  storage.getItem = (key) => readbackDenied ? denied() : get(key);
  const set = storage.setItem; storage.setItem = (key, value) => { set(key, value); readbackDenied = true; };
  const failure = error(api.commitPurchase(JOB, PURCHASE.id, [RECEIPT]), 'storage_verify');
  assert.deepEqual(failure.recovery.visibleDrafts.purchaseDraft, PURCHASE);
  assert.equal(failure.recovery.attemptedState.purchaseDraft, null);
  assert.equal(JSON.parse(storage.values.get(KEY)).purchases.length, 1);
  readbackDenied = false; storage.setItem = set; const count = storage.calls.set;
  const recovered = ok(api.retryPendingWrite(JOB)); assert.equal(recovered.purchases.length, 1); assert.equal(recovered.inventory['coffee-pods'].actualInput, '100');
  ok(api.commitPurchase(JOB, PURCHASE.id, [])); assert.equal(storage.calls.set, count);
});
test('altered or corrupt readback is never repaired, erased or overwritten even by explicit retry', () => {
  for (const replacement of ['{broken', 'null', '[]', `${JSON.stringify(ok(service().read(JOB)))} `]) {
    const storage = memoryStorage(); const api = service(storage);
    storage.setItem = (key) => storage.values.set(key, replacement);
    const failure = error(api.saveIssueDraft(JOB, ISSUE), 'storage_verify'); assert.deepEqual(failure.recovery.visibleDrafts.issueDraft, ISSUE);
    error(api.retryPendingWrite(JOB), 'recovery_conflict'); assert.equal(storage.values.get(KEY), replacement);
    if (replacement.endsWith(' ')) assert.equal(ok(api.read(JOB)).issueDraft, null);
    else error(api.read(JOB), 'corrupt_state');
  }
});
test('explicit retry refuses another factory edit after failed save rather than silently rolling it back', () => {
  const storage = memoryStorage(); const api = service(storage); const set = storage.setItem; storage.setItem = () => {};
  error(api.saveIssueDraft(JOB, ISSUE), 'storage_verify'); storage.setItem = set;
  const other = service(storage); ok(other.savePurchaseDraft(JOB, PURCHASE)); const before = storage.values.get(KEY);
  const failure = error(api.retryPendingWrite(JOB), 'recovery_conflict'); assert.deepEqual(failure.recovery.visibleDrafts.issueDraft, ISSUE);
  assert.equal(storage.values.get(KEY), before); assert.deepEqual(ok(other.read(JOB)).purchaseDraft, PURCHASE);
});
test('unverified finish retry preserves the first device end and immutable snapshot without a second clock calculation', () => {
  const { api, input, storage } = ready(); const set = storage.setItem; storage.setItem = () => {};
  const failure = error(api.finish(JOB, input), 'storage_verify'); assert.equal(failure.recovery.attemptedState.finished.endedAt, END);
  error(api.finish(JOB, input), 'recovery_required'); storage.setItem = set;
  const recovered = ok(api.retryPendingWrite(JOB)); assert.equal(recovered.finished.endedAt, END);
  assert.deepEqual(ok(service(storage, denied).finish(JOB, null)), recovered);
});
test('invalid injected device timestamps fail without writing or losing existing drafts', () => {
  for (const now of [denied, () => new Date(NaN), () => null, () => ({ toISOString: () => 'invalid' })]) {
    const storage = memoryStorage(); ok(service(storage).saveIssueDraft(JOB, ISSUE)); const before = storage.values.get(KEY);
    error(service(storage, now).commitIssue(JOB, ISSUE.id, [ISSUE_PHOTO]), 'invalid_clock'); assert.equal(storage.values.get(KEY), before);
    error(service(storage, now).saveInventory(JOB, 'coffee-pods', INVENTORY_INPUT), 'invalid_clock'); assert.equal(storage.values.get(KEY), before);
  }
});
test('default device timestamp is current rather than a fixture', () => {
  const before = Date.now(); const value = ok(createPracticeTurnover(memoryStorage()).saveInventory(JOB, 'coffee-pods', INVENTORY_INPUT)); const after = Date.now();
  assert.ok(Date.parse(value.inventory['coffee-pods'].updatedAt) >= before); assert.ok(Date.parse(value.inventory['coffee-pods'].updatedAt) <= after);
});
test('saved issue and purchase record limits reject additional commits while preserving the visible draft', () => {
  const storage = memoryStorage(); const api = service(storage);
  for (let i = 0; i < LIMITS.records; i++) {
    savedIssue(api, { ...ISSUE, id: `issue-${i}`, photoIds: [`ip-${i}`] });
    savedPurchase(api, { ...PURCHASE, id: `purchase-${i}`, photoIds: [`rp-${i}`] });
  }
  const issue = { ...ISSUE, id: 'overflow-issue' }; const purchase = { ...PURCHASE, id: 'overflow-purchase' };
  ok(api.saveIssueDraft(JOB, issue)); ok(api.savePurchaseDraft(JOB, purchase));
  error(api.commitIssue(JOB, issue.id, [{ ...ISSUE_PHOTO, key: issue.id }]), 'invalid_input', /limit/);
  error(api.commitPurchase(JOB, purchase.id, [{ ...RECEIPT, key: purchase.id }]), 'invalid_input', /limit/);
  assert.deepEqual(ok(api.read(JOB)).issueDraft, issue); assert.deepEqual(ok(api.read(JOB)).purchaseDraft, purchase);
});
test('practice review history has an explicit limit without overwriting previous evidence', () => {
  const { api, input, storage } = ready(); ok(api.finish(JOB, input));
  for (let i = 0; i < LIMITS.reviews; i++) ok(api.review(JOB, { status: i % 2 ? 'approved' : 'changes_requested', note: `Local note ${i}`, localPractice: true }));
  const before = storage.values.get(KEY); error(api.review(JOB, { status: 'pending', localPractice: true }), 'invalid_input', /limit/);
  assert.equal(storage.values.get(KEY), before); assert.equal(ok(api.read(JOB)).review.history.length, 100);
});

test('readiness returns each missing room, room photo, inventory count and departure task rather than only the first', () => {
  const storage = memoryStorage(); const api = service(storage); const input = finishInput();
  input.clock = null; input.photos = [];
  for (const room of Object.values(input.rooms.rooms)) { room.status = 'not_started'; room.checkedItemIds = []; room.notes = ''; room.updatedAt = null; }
  const missing = ok(api.outstandingRequirements(JOB, input));
  assert.equal(new Set(missing.map((item) => item.key)).size, missing.length);
  assert.ok(missing.some((item) => item.key === 'clock'));
  for (const room of ROOM_CONFIG) {
    assert.ok(missing.some((item) => item.key === `room:${room.id}:done`));
    assert.ok(missing.some((item) => item.key === `room:${room.id}:photo`));
  }
  for (const item of CONFIG.inventory) assert.ok(missing.some((requirement) => requirement.key === `inventory:${item.id}:count` && requirement.message.includes(item.name)));
  for (const check of CONFIG.departureChecks) assert.ok(missing.some((item) => item.key === `departure:${check.id}` && item.message === check.label));
  assert.equal(missing.length, 1 + ROOM_CONFIG.length * 2 + CONFIG.inventory.length + CONFIG.departureChecks.length);
  assert.equal(storage.calls.set, 0);
});
test('ready helper reports an empty list without saving and pure export gives the same result', () => {
  const { api, input, storage } = ready(); const count = storage.calls.set;
  assert.deepEqual(ok(service(storage, denied).outstandingRequirements(JOB, input)), []);
  assert.deepEqual(ok(getPracticeTurnoverOutstandingRequirements(JOB, ok(api.read(JOB)), input)), []);
  assert.equal(storage.calls.set, count);
  error(getPracticeTurnoverOutstandingRequirements('live-job', {}, input), 'job_not_allowed');
  error(getPracticeTurnoverOutstandingRequirements(JOB, {}, input), 'corrupt_state');
});
test('readiness independently lists forms, unsaved media, urgent safety and missing receipt and issue evidence', () => {
  const { api, input } = ready(); savedIssue(api, { ...ISSUE, urgency: 'urgent' }); savedPurchase(api);
  ok(api.saveIssueDraft(JOB, { ...ISSUE, id: 'issue-next' })); ok(api.savePurchaseDraft(JOB, { ...PURCHASE, id: 'purchase-next' }));
  input.hasPendingOrFailedMedia = true;
  const keys = ok(api.outstandingRequirements(JOB, input)).map((item) => item.key);
  for (const key of ['issue-draft', 'purchase-draft', 'media-unsaved', 'issue:issue-1:safety', 'issue:issue-1:photos', 'purchase:purchase-1:receipt']) assert.ok(keys.includes(key));
});
test('readiness lists unverified save recovery explicitly while leaving visible drafts and storage untouched', () => {
  const { api, input, storage } = ready(); const set = storage.setItem; storage.setItem = () => {};
  const failure = error(api.saveIssueDraft(JOB, ISSUE), 'storage_verify'); const before = storage.values.get(KEY);
  assert.ok(ok(api.outstandingRequirements(JOB, input)).some((item) => item.key === 'save-unverified'));
  assert.deepEqual(failure.recovery.visibleDrafts.issueDraft, ISSUE); assert.equal(storage.values.get(KEY), before);
  storage.setItem = set; ok(api.retryPendingWrite(JOB)); assert.ok(ok(api.outstandingRequirements(JOB, input)).some((item) => item.key === 'issue-draft'));
});
test('finished readiness is empty without consulting new finish inputs and preserves immutable evidence', () => {
  const { api, input, storage } = ready(); const finished = ok(api.finish(JOB, input)); const count = storage.calls.set;
  assert.deepEqual(ok(api.outstandingRequirements(JOB, null)), []);
  assert.deepEqual(ok(getPracticeTurnoverOutstandingRequirements(JOB, finished, null)), []);
  assert.equal(storage.calls.set, count);
});

// Integration-review regressions: metadata is caller verified against original IDB blobs.
test('inventory photo reconciliation makes ordinary optional supply photos finishable', () => {
  const { api, input } = ready();
  input.photos.push({ id: 'inventory-photo', scope: 'inventory', key: 'coffee-pods' });
  error(api.finish(JOB, input), 'photo_linkage');
  const linked = ok(api.reconcileMedia(JOB, input.photos));
  assert.deepEqual(linked.inventory['coffee-pods'].photoIds, ['inventory-photo']);
  assert.equal(ok(api.finish(JOB, input)).finished.inventory['coffee-pods'].photoIds[0], 'inventory-photo');
});
test('committed issue and purchase Add/Delete corrections reconcile IDs without altering their facts', () => {
  const { api, input } = ready();
  savedIssue(api); savedPurchase(api);
  input.photos.push({ id: 'corrected-issue', scope: 'issue', key: ISSUE.id }, { id: 'corrected-receipt', scope: 'purchase', key: PURCHASE.id });
  const before = ok(api.read(JOB));
  const corrected = ok(api.reconcileMedia(JOB, input.photos));
  assert.deepEqual(corrected.issues[0].photoIds, ['corrected-issue']);
  assert.deepEqual(corrected.purchases[0].photoIds, ['corrected-receipt']);
  assert.equal(corrected.issues[0].note, before.issues[0].note);
  assert.equal(corrected.purchases[0].amountCents, before.purchases[0].amountCents);
  assert.equal(corrected.purchases[0].createdAt, before.purchases[0].createdAt);
  ok(api.finish(JOB, input));
});
test('deleting last required report receipt photo stays incomplete until new verified photo exists', () => {
  const { api, input } = ready(); savedIssue(api); savedPurchase(api);
  ok(api.reconcileMedia(JOB, input.photos));
  error(api.finish(JOB, input), 'photo_linkage');
  const readiness = ok(api.outstandingRequirements(JOB, input));
  assert.ok(readiness.some(item => item.key === 'issue:issue-1:photos'));
  assert.ok(readiness.some(item => item.key === 'purchase:purchase-1:receipt'));
  input.photos.push(ISSUE_PHOTO, RECEIPT);
  ok(api.reconcileMedia(JOB, input.photos)); ok(api.finish(JOB, input));
});
test('reconcile media remains locked after finish and rejects unknown jobs', () => {
  const { api, input, storage } = ready(); ok(api.finish(JOB, input));
  const before = storage.calls.set;
  error(api.reconcileMedia(JOB, []), 'finished_locked');
  error(api.reconcileMedia('live-job', []), 'job_not_allowed');
  assert.equal(storage.calls.set, before);
});
test('unverified media reconciliation requires explicit retry and preserves final photo IDs', () => {
  const { api, input, storage } = ready();
  const set = storage.setItem; storage.setItem = denied;
  input.photos.push({ id: 'inventory-photo', scope: 'inventory', key: 'coffee-pods' });
  error(api.reconcileMedia(JOB, input.photos), 'storage_write');
  error(api.finish(JOB, input), 'recovery_required');
  storage.setItem = set;
  const recovered = ok(api.retryPendingWrite(JOB));
  assert.deepEqual(recovered.inventory['coffee-pods'].photoIds, ['inventory-photo']);
  ok(api.finish(JOB, input));
});

test('ordinary local QC note typing does not exhaust decision history or imply approval', () => {
  const { api, input } = ready(); const finished = ok(api.finish(JOB, input)).finished;
  for (let length = 1; length <= 200; length++) ok(api.saveReviewNote(JOB, 'x'.repeat(length)));
  const saved = ok(api.read(JOB));
  assert.equal(saved.review.status, 'pending');
  assert.equal(saved.review.history.length, 0);
  assert.equal(saved.review.note.length, 200);
  assert.deepEqual(saved.finished, finished);
  assert.equal(ok(api.review(JOB, { status: 'approved', note: saved.review.note, localPractice: true })).review.status, 'approved');
  error(api.saveReviewNote(JOB, 'x'.repeat(2001)), 'invalid_input');
});
