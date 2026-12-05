import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

async function compile(relativePath) {
  const source = await readFile(new URL(relativePath, import.meta.url), 'utf8');
  const { outputText, diagnostics } = ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ES2022,
      strict: true,
    },
    reportDiagnostics: true,
  });
  assert.equal(diagnostics?.length ?? 0, 0);
  return outputText;
}

function dataUrl(source) {
  return `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
}

const configUrl = dataUrl(await compile('../src/services/practiceRoomConfig.ts'));
const { getPracticeRooms } = await import(configUrl);
const emittedService = await compile('../src/services/practiceRooms.ts');
const linkedService = emittedService.replace("from './practiceRoomConfig'", `from '${configUrl}'`);
assert.notEqual(linkedService, emittedService, 'The emitted config import must be linked to its data URL');
const { createPracticeRooms, PRACTICE_ROOM_NOTE_LIMIT } = await import(dataUrl(linkedService));

const JOB = 'practice-willow';
const KEY = `royalclean.practice.rooms.v1.${JOB}`;
const TIME = '2026-12-04T17:00:08.123Z';
const LATER = '2026-12-04T18:00:09.456Z';
const ROOM_IDS = ['entry', 'kitchen', 'living-room', 'primary-bedroom', 'bedroom-2', 'bathroom', 'laundry', 'balcony'];
const ROOM_NAMES = ['Entry', 'Kitchen', 'Living Room', 'Primary Bedroom', 'Bedroom 2', 'Bathroom', 'Laundry', 'Balcony'];
const CONFIG = getPracticeRooms(JOB);
const checksFor = (roomId) => CONFIG.find((room) => room.id === roomId).checklist.map((item) => item.id);
const ENTRY_CHECKS = checksFor('entry');
const INPUT = { checkedItemIds: [ENTRY_CHECKS[0]], notes: 'Entry mat cleaned' };

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  const calls = { get: 0, set: 0, remove: 0, keys: [] };
  return {
    values,
    calls,
    getItem(key) {
      calls.get++;
      calls.keys.push(['get', key]);
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      calls.set++;
      calls.keys.push(['set', key]);
      values.set(key, value);
    },
    removeItem(key) {
      calls.remove++;
      calls.keys.push(['remove', key]);
      values.delete(key);
    },
  };
}

function rooms(storage = memoryStorage(), options = {}) {
  return createPracticeRooms(storage, { now: () => new Date(TIME), ...options });
}

function defaultSnapshot() {
  return {
    version: 1,
    mode: 'practice',
    jobId: JOB,
    rooms: Object.fromEntries(ROOM_IDS.map((roomId) => [roomId, {
      roomId, checkedItemIds: [], notes: '', status: 'not_started', updatedAt: null,
    }])),
  };
}

function editedSnapshot() {
  const value = defaultSnapshot();
  value.rooms.entry = { roomId: 'entry', ...INPUT, status: 'in_progress', updatedAt: TIME };
  return structuredClone(value);
}

function expectError(result, pattern) {
  assert.equal(result.ok, false);
  assert.equal(typeof result.error, 'string');
  assert.ok(result.error.length > 0);
  assert.doesNotMatch(result.error, /[-\u2010-\u2015\u2212]/);
  if (pattern) assert.match(result.error, pattern);
}

function denied() {
  throw new Error('Storage access denied');
}

function assertCorrupt(raw, pattern) {
  const storage = memoryStorage({ [KEY]: raw });
  const service = rooms(storage);
  expectError(service.read(JOB), pattern);
  expectError(service.save(JOB, 'entry', INPUT), pattern);
  expectError(service.restore(JOB, defaultSnapshot().rooms.entry), pattern);
  assert.equal(storage.values.get(KEY), raw);
  assert.equal(storage.calls.set, 0);
  assert.equal(storage.calls.remove, 0);
}

test('config provides only the eight Seton Social rooms with the expected friendly names', () => {
  assert.deepEqual(CONFIG.map((room) => room.id), ROOM_IDS);
  assert.deepEqual(CONFIG.map((room) => room.name), ROOM_NAMES);
  for (const jobId of ['practice-cedar', 'practice-parkview', 'practice-unknown', 'live-job', '', '__proto__', null, undefined]) {
    assert.deepEqual(getPracticeRooms(jobId), []);
  }
  for (const room of CONFIG) {
    assert.match(room.instructions, /Seton Social/);
    assert.ok(room.checklist.length >= 2 && room.checklist.length <= 3);
    assert.equal(new Set(room.checklist.map((item) => item.id)).size, room.checklist.length);
    for (const text of [room.name, room.instructions, ...room.checklist.map((item) => item.label), ...room.references.flatMap((reference) => [reference.alt, reference.caption])]) {
      assert.ok(text.length > 0);
      assert.doesNotMatch(text, /[-\u2010-\u2015\u2212]/);
    }
  }
});

test('config references the ten supplied samples only in matching configured rooms', () => {
  const expected = { entry: 1, kitchen: 3, 'living-room': 1, 'primary-bedroom': 1, 'bedroom-2': 1, bathroom: 1, laundry: 2, balcony: 0 };
  for (const room of CONFIG) {
    assert.equal(room.references.length, expected[room.id]);
    for (const reference of room.references) {
      assert.match(reference.src, /^\/clean\/assets\/seton-social\/[a-z0-9-]+\.(?:webp|jpeg)$/);
      assert.match(reference.caption, /not actual cleaning evidence/i);
    }
  }
});

test('config deeply copies room objects, checklists and references on every call', () => {
  const first = getPracticeRooms(JOB);
  first[0].name = 'Changed';
  first[0].instructions = 'Changed';
  first[0].checklist[0].label = 'Changed';
  first[0].checklist.push({ id: 'extra', label: 'Extra' });
  first[2].references[0].caption = 'Changed';
  first[2].references.push({ src: 'fake', alt: 'fake', caption: 'fake' });
  first.pop();
  assert.deepEqual(getPracticeRooms(JOB), CONFIG);
});

test('imports without browser globals and defaults all eight rooms without any write', () => {
  assert.equal(typeof window, 'undefined');
  const storage = memoryStorage();
  assert.deepEqual(rooms(storage).read(JOB), { ok: true, value: defaultSnapshot() });
  assert.equal(storage.calls.get, 1);
  assert.equal(storage.calls.set, 0);
  assert.equal(storage.calls.remove, 0);
  assert.equal(storage.values.size, 0);
});

test('default snapshots are independent and opening a room does not persist state', () => {
  const storage = memoryStorage();
  const service = rooms(storage);
  const first = service.read(JOB);
  first.value.rooms.entry.notes = 'Caller mutation';
  first.value.rooms.entry.checkedItemIds.push(ENTRY_CHECKS[0]);
  delete first.value.rooms.kitchen;
  assert.deepEqual(service.read(JOB), { ok: true, value: defaultSnapshot() });
  assert.equal(storage.calls.set, 0);
});

test('unknown jobs are rejected by every operation without storage access', () => {
  const storage = memoryStorage();
  const service = rooms(storage);
  for (const jobId of ['practice-cedar', 'practice-parkview', 'practice-other', 'live-job', '', '__proto__', null, undefined]) {
    expectError(service.read(jobId), /fictional practice job/);
    expectError(service.save(jobId, 'entry', INPUT), /fictional practice job/);
    expectError(service.restore(jobId, editedSnapshot().rooms.entry), /fictional practice job/);
    expectError(service.reset(jobId), /fictional practice job/);
  }
  assert.deepEqual(storage.calls, { get: 0, set: 0, remove: 0, keys: [] });
});

test('unknown rooms are rejected without reading or changing storage', () => {
  const storage = memoryStorage();
  for (const roomId of ['attic', '__proto__', 'Entry', '', null, undefined]) {
    expectError(rooms(storage).save(JOB, roomId, INPUT), /not configured/);
  }
  assert.equal(storage.calls.get, 0);
  assert.equal(storage.calls.set, 0);
});

test('valid edits become in progress using the injected actual device timestamp and verified write', () => {
  const storage = memoryStorage();
  const result = rooms(storage).save(JOB, 'entry', INPUT);
  assert.deepEqual(result, { ok: true, value: editedSnapshot() });
  assert.deepEqual(JSON.parse(storage.values.get(KEY)), result.value);
  assert.equal(storage.calls.set, 1);
  assert.equal(storage.calls.get, 2);
  assert.deepEqual(storage.calls.keys, [['get', KEY], ['set', KEY], ['get', KEY]]);
});

test('the default clock records current device time rather than a fixture timestamp', () => {
  const before = Date.now();
  const result = createPracticeRooms(memoryStorage()).save(JOB, 'entry', INPUT);
  const after = Date.now();
  assert.equal(result.ok, true);
  assert.ok(Date.parse(result.value.rooms.entry.updatedAt) >= before);
  assert.ok(Date.parse(result.value.rooms.entry.updatedAt) <= after);
  assert.equal(new Date(result.value.rooms.entry.updatedAt).toISOString(), result.value.rooms.entry.updatedAt);
});

test('notes preserve whitespace and accept the exact note limit', () => {
  assert.equal(PRACTICE_ROOM_NOTE_LIMIT, 2000);
  const storage = memoryStorage();
  const notes = ` \n${'x'.repeat(PRACTICE_ROOM_NOTE_LIMIT - 4)}\t `;
  assert.equal(notes.length, 2000);
  const result = rooms(storage).save(JOB, 'entry', { checkedItemIds: [], notes });
  assert.equal(result.ok, true);
  assert.equal(result.value.rooms.entry.notes, notes);
  assert.equal(result.value.rooms.entry.status, 'in_progress');
  assert.equal(rooms(storage).read(JOB).value.rooms.entry.notes, notes);
});

test('rejects oversized and nonstring notes without persisting anything', () => {
  for (const notes of ['x'.repeat(2001), null, undefined, 10, {}, []]) {
    const storage = memoryStorage();
    expectError(rooms(storage).save(JOB, 'entry', { checkedItemIds: [], notes }), /notes/);
    assert.equal(storage.calls.set, 0);
  }
});

test('rejects unknown, duplicate, foreign and invalid checklist IDs', () => {
  for (const checkedItemIds of [null, {}, 'entry', [ENTRY_CHECKS[0], ENTRY_CHECKS[0]], ['missing'], [checksFor('kitchen')[0]], [null], [1], ['__proto__']]) {
    const storage = memoryStorage();
    expectError(rooms(storage).save(JOB, 'entry', { checkedItemIds, notes: '' }), /checklist/);
    assert.equal(storage.calls.set, 0);
  }
});

test('rejects malformed input and nonboolean Done flags', () => {
  const storage = memoryStorage();
  const service = rooms(storage);
  for (const input of [null, undefined, [], 'text', {}, { notes: '' }, { checkedItemIds: [] }]) {
    expectError(service.save(JOB, 'entry', input));
  }
  for (const markDone of ['true', 1, null]) {
    expectError(service.save(JOB, 'entry', INPUT, markDone), /Done choice/);
  }
  assert.equal(storage.calls.set, 0);
});

test('unchanged empty not started save never writes or consults device time', () => {
  const storage = memoryStorage();
  const service = rooms(storage, { now: denied });
  assert.deepEqual(service.save(JOB, 'entry', { checkedItemIds: [], notes: '' }), { ok: true, value: defaultSnapshot() });
  assert.equal(storage.calls.set, 0);
});

test('normal save of all checked tasks remains in progress until explicit Done', () => {
  const result = rooms().save(JOB, 'entry', { checkedItemIds: ENTRY_CHECKS, notes: '' });
  assert.equal(result.ok, true);
  assert.equal(result.value.rooms.entry.status, 'in_progress');
});

test('Done rejects incomplete checklists and preserves any existing state', () => {
  const storage = memoryStorage();
  const service = rooms(storage);
  expectError(service.save(JOB, 'entry', INPUT, true), /every checklist task/);
  assert.equal(storage.calls.set, 0);
  assert.equal(service.save(JOB, 'entry', INPUT).ok, true);
  const raw = storage.values.get(KEY);
  expectError(service.save(JOB, 'entry', { checkedItemIds: [], notes: 'Changed' }, true));
  assert.equal(storage.values.get(KEY), raw);
  assert.equal(storage.calls.set, 1);
});

test('Done checks every configured task and writes the complete room snapshot', () => {
  const storage = memoryStorage();
  const result = rooms(storage).save(JOB, 'entry', { checkedItemIds: ENTRY_CHECKS, notes: 'Ready' }, true);
  assert.equal(result.ok, true);
  assert.deepEqual(result.value.rooms.entry, {
    roomId: 'entry', checkedItemIds: ENTRY_CHECKS, notes: 'Ready', status: 'done', updatedAt: TIME,
  });
  assert.deepEqual(rooms(storage).read(JOB), result);
});

test('explicit Done on an unchanged complete in progress room updates status and timestamp', () => {
  const storage = memoryStorage();
  const input = { checkedItemIds: ENTRY_CHECKS, notes: '' };
  assert.equal(rooms(storage).save(JOB, 'entry', input).ok, true);
  const result = rooms(storage, { now: () => new Date(LATER) }).save(JOB, 'entry', input, true);
  assert.equal(result.ok, true);
  assert.equal(result.value.rooms.entry.status, 'done');
  assert.equal(result.value.rooms.entry.updatedAt, LATER);
  assert.equal(storage.calls.set, 2);
});

test('revisiting Done for a notes correction preserves Done and records the new timestamp', () => {
  const storage = memoryStorage();
  rooms(storage).save(JOB, 'entry', { checkedItemIds: ENTRY_CHECKS, notes: 'Ready' }, true);
  const result = rooms(storage, { now: () => new Date(LATER) }).save(JOB, 'entry', { checkedItemIds: ENTRY_CHECKS, notes: '  Corrected note\n' });
  assert.equal(result.ok, true);
  assert.equal(result.value.rooms.entry.status, 'done');
  assert.equal(result.value.rooms.entry.notes, '  Corrected note\n');
  assert.equal(result.value.rooms.entry.updatedAt, LATER);
});

test('unchecking a Done room reopens it and permits zero checks in progress', () => {
  const storage = memoryStorage();
  rooms(storage).save(JOB, 'entry', { checkedItemIds: ENTRY_CHECKS, notes: '' }, true);
  const result = rooms(storage, { now: () => new Date(LATER) }).save(JOB, 'entry', { checkedItemIds: [], notes: '' });
  assert.equal(result.ok, true);
  assert.deepEqual(result.value.rooms.entry, {
    roomId: 'entry', checkedItemIds: [], notes: '', status: 'in_progress', updatedAt: LATER,
  });
  assert.deepEqual(rooms(storage).read(JOB), result);
});

test('checking every task after reopening does not automatically mark Done again', () => {
  const storage = memoryStorage();
  const service = rooms(storage);
  service.save(JOB, 'entry', { checkedItemIds: ENTRY_CHECKS, notes: '' }, true);
  service.save(JOB, 'entry', { checkedItemIds: [], notes: '' });
  const result = service.save(JOB, 'entry', { checkedItemIds: ENTRY_CHECKS, notes: '' });
  assert.equal(result.ok, true);
  assert.equal(result.value.rooms.entry.status, 'in_progress');
});

test('duplicate Done and unchanged normal saves are idempotent with no new timestamp or write', () => {
  const storage = memoryStorage();
  const input = { checkedItemIds: ENTRY_CHECKS, notes: 'Ready' };
  const first = rooms(storage).save(JOB, 'entry', input, true);
  const service = rooms(storage, { now: denied });
  assert.deepEqual(service.save(JOB, 'entry', input, true), first);
  assert.deepEqual(service.save(JOB, 'entry', input), first);
  assert.equal(storage.calls.set, 1);
});

test('unchanged in progress saves and reordered task selections are idempotent', () => {
  const storage = memoryStorage();
  const input = { checkedItemIds: ENTRY_CHECKS, notes: '' };
  const first = rooms(storage).save(JOB, 'entry', input);
  assert.deepEqual(rooms(storage, { now: denied }).save(JOB, 'entry', { ...input, checkedItemIds: [...ENTRY_CHECKS].reverse() }), first);
  assert.equal(storage.calls.set, 1);
});

test('fresh factory instances round trip edits and return detached state', () => {
  const storage = memoryStorage();
  const input = { checkedItemIds: [...INPUT.checkedItemIds], notes: INPUT.notes };
  const first = rooms(storage).save(JOB, 'entry', input);
  input.checkedItemIds.push(ENTRY_CHECKS[1]);
  assert.deepEqual(rooms(storage).read(JOB), first);
  first.value.rooms.entry.notes = 'Caller mutation';
  first.value.rooms.entry.checkedItemIds.push(ENTRY_CHECKS[2]);
  assert.deepEqual(rooms(storage).read(JOB), { ok: true, value: editedSnapshot() });
});

test('saving another room preserves all earlier room data and timestamps', () => {
  const storage = memoryStorage();
  const first = rooms(storage).save(JOB, 'entry', INPUT);
  const result = rooms(storage, { now: () => new Date(LATER) }).save(JOB, 'kitchen', { checkedItemIds: checksFor('kitchen'), notes: 'Kitchen reset' }, true);
  assert.equal(result.ok, true);
  assert.deepEqual(result.value.rooms.entry, first.value.rooms.entry);
  assert.equal(result.value.rooms.kitchen.updatedAt, LATER);
  assert.equal(result.value.rooms.kitchen.status, 'done');
  assert.deepEqual(result.value.rooms.balcony, defaultSnapshot().rooms.balcony);
  assert.deepEqual(rooms(storage).read(JOB), result);
});

test('every configured room can be saved and marked Done using its own checklist', () => {
  const storage = memoryStorage();
  const service = rooms(storage);
  for (const roomId of ROOM_IDS) {
    const result = service.save(JOB, roomId, { checkedItemIds: checksFor(roomId), notes: '' }, true);
    assert.equal(result.ok, true);
    assert.equal(result.value.rooms[roomId].status, 'done');
  }
  assert.ok(Object.values(service.read(JOB).value.rooms).every((room) => room.status === 'done'));
  assert.equal(storage.calls.set, 8);
});

test('malformed JSON is never silently deleted, repaired or overwritten', () => {
  for (const raw of ['{broken', '', 'undefined']) assertCorrupt(raw, /JSON/);
});

test('stored snapshot shape, version, mode and exact job identity are validated', () => {
  for (const value of [
    null, [], 'text', {},
    ...[2, '1', null, undefined].map((version) => ({ ...editedSnapshot(), version })),
    ...['live', null, undefined].map((mode) => ({ ...editedSnapshot(), mode })),
    ...['practice-cedar', 'practice-other', 'live-job', null, undefined].map((jobId) => ({ ...editedSnapshot(), jobId })),
  ]) assertCorrupt(JSON.stringify(value));
});

test('stored rooms must contain exactly the configured room IDs', () => {
  const missing = editedSnapshot();
  delete missing.rooms.balcony;
  const extra = editedSnapshot();
  extra.rooms.attic = { ...extra.rooms.entry, roomId: 'attic' };
  const substituted = editedSnapshot();
  delete substituted.rooms.balcony;
  substituted.rooms.attic = { ...substituted.rooms.entry, roomId: 'attic' };
  const prototypeKey = JSON.parse(JSON.stringify(editedSnapshot()));
  Object.defineProperty(prototypeKey.rooms, '__proto__', { value: {}, enumerable: true });
  for (const value of [missing, extra, substituted, prototypeKey, ...[null, [], 'text', {}].map((roomSet) => ({ ...editedSnapshot(), rooms: roomSet }))]) {
    assertCorrupt(JSON.stringify(value), /room set/);
  }
});

test('stored individual room identity and shape are validated', () => {
  for (const entry of [null, [], 'text', {}, { ...editedSnapshot().rooms.entry, roomId: 'kitchen' }, { ...editedSnapshot().rooms.entry, roomId: undefined }]) {
    const value = editedSnapshot();
    value.rooms.entry = entry;
    assertCorrupt(JSON.stringify(value), /identity/);
  }
});

test('stored statuses must be known and not started must have no data or timestamp', () => {
  for (const patch of [
    { status: 'complete' }, { status: null }, { status: undefined },
    { status: 'not_started' },
    { status: 'not_started', checkedItemIds: [], notes: ' ' , updatedAt: null },
    { status: 'not_started', checkedItemIds: [], notes: '', updatedAt: TIME },
  ]) {
    const value = editedSnapshot();
    Object.assign(value.rooms.entry, patch);
    assertCorrupt(JSON.stringify(value), /status/);
  }
});

test('stored Done requires every configured task as well as a valid timestamp', () => {
  const incomplete = editedSnapshot();
  incomplete.rooms.entry.status = 'done';
  assertCorrupt(JSON.stringify(incomplete), /incomplete/);
  const noTime = editedSnapshot();
  Object.assign(noTime.rooms.entry, { status: 'done', checkedItemIds: ENTRY_CHECKS, updatedAt: null });
  assertCorrupt(JSON.stringify(noTime), /timestamp/);
});

test('stored edited timestamps must be finite canonical ISO strings', () => {
  for (const updatedAt of [null, 0, '', 'not a date', 'Infinity', '2026-12-04', '2026-12-04T17:00:08', '2026-02-30T17:00:08.123Z', '2026-12-04T17:00:08.123+00:00', '2026-12-04T17:00:08Z', '+999999-12-04T17:00:08.123Z']) {
    const value = editedSnapshot();
    value.rooms.entry.updatedAt = updatedAt;
    assertCorrupt(JSON.stringify(value), /timestamp/);
  }
});

test('stored notes must be strings within the same note limit', () => {
  for (const notes of [null, 2, [], {}, 'x'.repeat(2001)]) {
    const value = editedSnapshot();
    value.rooms.entry.notes = notes;
    assertCorrupt(JSON.stringify(value), /notes/);
  }
});

test('stored checks must be a unique list of known tasks belonging to that room', () => {
  for (const checkedItemIds of [null, {}, '', [ENTRY_CHECKS[0], ENTRY_CHECKS[0]], ['unknown'], [checksFor('kitchen')[0]], [null], [1]]) {
    const value = editedSnapshot();
    value.rooms.entry.checkedItemIds = checkedItemIds;
    assertCorrupt(JSON.stringify(value), /checklist/);
  }
});

test('valid zero check in progress state and canonical reordered checks remain readable without writes', () => {
  const value = editedSnapshot();
  value.rooms.entry.checkedItemIds = [];
  value.rooms.entry.notes = '';
  const storage = memoryStorage({ [KEY]: JSON.stringify(value) });
  assert.deepEqual(rooms(storage).read(JOB), { ok: true, value });
  value.rooms.entry.checkedItemIds = [...ENTRY_CHECKS].reverse();
  storage.values.set(KEY, JSON.stringify(value));
  assert.deepEqual(rooms(storage).read(JOB).value.rooms.entry.checkedItemIds, ENTRY_CHECKS);
  assert.equal(storage.calls.set, 0);
});

test('unknown schema fields are sanitized in returned copies without a storage repair', () => {
  const value = editedSnapshot();
  value.extra = 'discard';
  value.rooms.entry.extra = 'discard';
  const raw = JSON.stringify(value);
  const storage = memoryStorage({ [KEY]: raw });
  assert.deepEqual(rooms(storage).read(JOB), { ok: true, value: editedSnapshot() });
  assert.equal(storage.values.get(KEY), raw);
  assert.equal(storage.calls.set, 0);
  assert.equal(storage.calls.remove, 0);
});

test('unavailable storage and denied property access return errors rather than throwing', () => {
  const deniedGetter = Object.defineProperties({}, {
    getItem: { get: denied }, setItem: { get: denied }, removeItem: { get: denied },
  });
  for (const storage of [undefined, null, {}, deniedGetter]) {
    const service = createPracticeRooms(storage, { now: () => new Date(TIME) });
    expectError(service.read(JOB), /storage/);
    expectError(service.save(JOB, 'entry', INPUT), /storage/);
    expectError(service.restore(JOB, defaultSnapshot().rooms.entry), /storage/);
    expectError(service.reset(JOB), /reset/);
  }
});

test('storage read exceptions are reported without any mutation', () => {
  const storage = memoryStorage();
  storage.getItem = denied;
  const service = rooms(storage);
  expectError(service.read(JOB), /could not be read/);
  expectError(service.save(JOB, 'entry', INPUT), /could not be read/);
  expectError(service.restore(JOB, defaultSnapshot().rooms.entry), /could not be read/);
  assert.equal(storage.calls.set, 0);
  assert.equal(storage.calls.remove, 0);
});

test('nonstring adapter data is invalid rather than mistaken for empty storage', () => {
  for (const raw of [undefined, 7, {}, []]) {
    const storage = memoryStorage();
    storage.getItem = () => raw;
    expectError(rooms(storage).read(JOB), /invalid/);
    expectError(rooms(storage).save(JOB, 'entry', INPUT), /invalid/);
    expectError(rooms(storage).restore(JOB, defaultSnapshot().rooms.entry), /invalid/);
    assert.equal(storage.calls.set, 0);
  }
});

test('write exceptions report failure and preserve previous persisted state', () => {
  const original = JSON.stringify(editedSnapshot());
  const storage = memoryStorage({ [KEY]: original });
  storage.setItem = denied;
  expectError(rooms(storage).save(JOB, 'entry', { ...INPUT, notes: 'Changed' }), /could not be saved/);
  assert.equal(storage.values.get(KEY), original);
  assert.equal(storage.calls.remove, 0);
});

test('discarded writes report failed verification and do not remove older state', () => {
  for (const initial of [{}, { [KEY]: JSON.stringify(editedSnapshot()) }]) {
    const storage = memoryStorage(initial);
    storage.setItem = () => {};
    expectError(rooms(storage).save(JOB, 'entry', { ...INPUT, notes: 'Changed' }), /verified after saving/);
    assert.deepEqual(Object.fromEntries(storage.values), initial);
    assert.equal(storage.calls.get, 2);
    assert.equal(storage.calls.remove, 0);
  }
});

test('readback denial reports failure even if the write succeeded and leaves it intact', () => {
  const storage = memoryStorage();
  const getItem = storage.getItem;
  storage.getItem = (key) => storage.calls.set > 0 ? denied() : getItem(key);
  expectError(rooms(storage).save(JOB, 'entry', INPUT), /verified after saving/);
  assert.deepEqual(JSON.parse(storage.values.get(KEY)), editedSnapshot());
  assert.equal(storage.calls.remove, 0);
});

test('corrupt, altered and mismatched readback is never reported as success or repaired', () => {
  const altered = editedSnapshot();
  altered.rooms.entry.updatedAt = LATER;
  for (const replacement of ['{broken', JSON.stringify(altered), JSON.stringify({ ...editedSnapshot(), mode: 'live' }), `${JSON.stringify(editedSnapshot())} `, null]) {
    const storage = memoryStorage();
    storage.setItem = (key) => storage.values.set(key, replacement);
    expectError(rooms(storage).save(JOB, 'entry', INPUT), /verified after saving/);
    assert.equal(storage.values.get(KEY), replacement);
    assert.equal(storage.calls.remove, 0);
  }
});

test('invalid or unavailable device time fails before any write and preserves older data', () => {
  for (const now of [() => new Date(NaN), denied, () => null, () => ({ toISOString: () => 'invalid' })]) {
    const original = JSON.stringify(editedSnapshot());
    const storage = memoryStorage({ [KEY]: original });
    expectError(rooms(storage, { now }).save(JOB, 'entry', { ...INPUT, notes: 'Changed' }), /Device clock/);
    assert.equal(storage.values.get(KEY), original);
    assert.equal(storage.calls.set, 0);
  }
});

test('explicit reset removes only the selected room key and verifies null before returning defaults', () => {
  const otherKeys = {
    'royalclean.practice.clock.v1': 'keep clock',
    'royalclean.practice.rooms.v1.practice-cedar': 'keep other practice room data',
    'royalclean.live.rooms.v1.production': 'keep live data',
    unrelated: 'keep unrelated data',
  };
  const storage = memoryStorage({ ...otherKeys, [KEY]: JSON.stringify(editedSnapshot()) });
  const result = rooms(storage).reset(JOB);
  assert.deepEqual(result, { ok: true, value: defaultSnapshot() });
  assert.deepEqual(Object.fromEntries(storage.values), otherKeys);
  assert.deepEqual(storage.calls.keys, [['remove', KEY], ['get', KEY]]);
  assert.equal(storage.calls.set, 0);
  assert.deepEqual(rooms(storage).read(JOB), result);
});

test('explicit reset may remove corrupt data and repeated reset is idempotent', () => {
  const storage = memoryStorage({ [KEY]: '{broken' });
  const service = rooms(storage);
  expectError(service.read(JOB));
  assert.deepEqual(service.reset(JOB), { ok: true, value: defaultSnapshot() });
  assert.deepEqual(service.reset(JOB), { ok: true, value: defaultSnapshot() });
  assert.equal(storage.values.has(KEY), false);
  assert.equal(storage.calls.set, 0);
});

test('reset remove exceptions fail without destroying existing state', () => {
  const raw = JSON.stringify(editedSnapshot());
  const storage = memoryStorage({ [KEY]: raw });
  storage.removeItem = denied;
  expectError(rooms(storage).reset(JOB), /could not be reset/);
  assert.equal(storage.values.get(KEY), raw);
  assert.equal(storage.calls.get, 0);
});

test('discarded reset removals report that data is still present', () => {
  const raw = JSON.stringify(editedSnapshot());
  const storage = memoryStorage({ [KEY]: raw });
  storage.removeItem = () => {};
  expectError(rooms(storage).reset(JOB), /still present/);
  assert.equal(storage.values.get(KEY), raw);
});

test('reset verification read exceptions report failure even after removal succeeded', () => {
  const storage = memoryStorage({ [KEY]: JSON.stringify(editedSnapshot()) });
  storage.getItem = denied;
  expectError(rooms(storage).reset(JOB), /reset could not be verified/);
  assert.equal(storage.values.has(KEY), false);
  assert.equal(storage.calls.remove, 1);
});

test('reset requires actual null rather than an undefined or empty adapter value', () => {
  for (const raw of [undefined, '', 0]) {
    const storage = memoryStorage();
    storage.getItem = () => raw;
    expectError(rooms(storage).reset(JOB), /still present/);
  }
});

test('explicit restore recovers the confirmed room after a successful save with denied verification', () => {
  const original = editedSnapshot();
  Object.assign(original.rooms.entry, { checkedItemIds: [...ENTRY_CHECKS], notes: 'Confirmed complete', status: 'done' });
  const storage = memoryStorage({ [KEY]: JSON.stringify(original) });
  const getItem = storage.getItem;
  let denyReadback = true;
  storage.getItem = (key) => denyReadback && storage.calls.set > 0 ? denied() : getItem(key);
  expectError(rooms(storage, { now: () => new Date(LATER) }).save(JOB, 'entry', INPUT), /verified after saving/);
  const unverified = JSON.parse(storage.values.get(KEY));
  assert.equal(unverified.rooms.entry.status, 'in_progress');
  assert.equal(unverified.rooms.entry.updatedAt, LATER);
  assert.equal(storage.calls.set, 1);
  assert.equal(storage.calls.remove, 0);

  denyReadback = false;
  const result = rooms(storage, { now: denied }).restore(JOB, original.rooms.entry);
  assert.deepEqual(result, { ok: true, value: original });
  assert.equal(storage.values.get(KEY), JSON.stringify(original));
  assert.equal(storage.calls.set, 2);
  assert.equal(storage.calls.remove, 0);
  assert.deepEqual(storage.calls.keys.slice(-3), [['get', KEY], ['set', KEY], ['get', KEY]]);
});

test('restore writes the original default not started room instead of deleting the snapshot', () => {
  const storage = memoryStorage({ [KEY]: JSON.stringify(editedSnapshot()) });
  const result = rooms(storage, { now: denied }).restore(JOB, defaultSnapshot().rooms.entry);
  assert.deepEqual(result, { ok: true, value: defaultSnapshot() });
  assert.equal(storage.values.get(KEY), JSON.stringify(defaultSnapshot()));
  assert.deepEqual(storage.calls.keys, [['get', KEY], ['set', KEY], ['get', KEY]]);
  assert.equal(storage.calls.remove, 0);
});

test('restore preserves current other rooms, their timestamps, clock data and unrelated keys', () => {
  const otherKeys = {
    'royalclean.practice.clock.v1': 'keep clock',
    'royalclean.practice.rooms.v1.practice-cedar': 'keep other practice room data',
    'royalclean.live.rooms.v1.production': 'keep live data',
    unrelated: 'keep unrelated data',
  };
  const previous = editedSnapshot().rooms.entry;
  const current = editedSnapshot();
  current.rooms.entry.notes = 'Unconfirmed entry';
  current.rooms.entry.updatedAt = LATER;
  current.rooms.kitchen = {
    roomId: 'kitchen', checkedItemIds: checksFor('kitchen'), notes: 'Latest kitchen', status: 'done', updatedAt: LATER,
  };
  const storage = memoryStorage({ ...otherKeys, [KEY]: JSON.stringify(current) });
  const expected = structuredClone(current);
  expected.rooms.entry = previous;
  const result = rooms(storage, { now: denied }).restore(JOB, previous);
  assert.deepEqual(result, { ok: true, value: expected });
  assert.deepEqual(Object.fromEntries(storage.values), { ...otherKeys, [KEY]: JSON.stringify(expected) });
  assert.deepEqual(storage.calls.keys, [['get', KEY], ['set', KEY], ['get', KEY]]);
  assert.equal(storage.calls.remove, 0);
});

test('restore validates and deeply copies previous state using canonical checklist order', () => {
  const previous = { ...editedSnapshot().rooms.entry, checkedItemIds: [...ENTRY_CHECKS].reverse(), extra: 'discard' };
  const expected = editedSnapshot();
  expected.rooms.entry.checkedItemIds = [...ENTRY_CHECKS];
  const storage = memoryStorage();
  const result = rooms(storage, { now: denied }).restore(JOB, previous);
  assert.deepEqual(result, { ok: true, value: expected });
  assert.notEqual(result.value.rooms.entry, previous);
  assert.notEqual(result.value.rooms.entry.checkedItemIds, previous.checkedItemIds);
  previous.checkedItemIds.length = 0;
  previous.notes = 'Caller mutation';
  assert.deepEqual(result.value, expected);
  result.value.rooms.entry.checkedItemIds.length = 0;
  result.value.rooms.entry.notes = 'Returned mutation';
  assert.deepEqual(rooms(storage).read(JOB), { ok: true, value: expected });
});

test('restore accepts a prior empty in progress room without changing status or timestamp', () => {
  const previous = { roomId: 'entry', checkedItemIds: [], notes: '', status: 'in_progress', updatedAt: TIME };
  const storage = memoryStorage({ [KEY]: JSON.stringify(editedSnapshot()) });
  const result = rooms(storage, { now: denied }).restore(JOB, previous);
  assert.equal(result.ok, true);
  assert.deepEqual(result.value.rooms.entry, previous);
  assert.deepEqual(JSON.parse(storage.values.get(KEY)).rooms.entry, previous);
});

test('restore can target every configured room using only its own previous state', () => {
  const storage = memoryStorage();
  const service = rooms(storage, { now: denied });
  for (const roomId of ROOM_IDS) {
    const previous = { roomId, checkedItemIds: checksFor(roomId), notes: 'Confirmed', status: 'done', updatedAt: TIME };
    const result = service.restore(JOB, previous);
    assert.equal(result.ok, true);
    assert.deepEqual(result.value.rooms[roomId], previous);
  }
  assert.ok(Object.values(service.read(JOB).value.rooms).every((room) => room.status === 'done'));
  assert.equal(storage.calls.set, ROOM_IDS.length);
  assert.equal(storage.calls.remove, 0);
});

test('restore rejects malformed previous state and unknown room identity without storage access', () => {
  const storage = memoryStorage();
  const service = rooms(storage);
  for (const previous of [null, undefined, [], 'entry', 1, true]) {
    expectError(service.restore(JOB, previous), /state is invalid/);
  }
  for (const roomId of ['attic', '__proto__', 'Entry', '', null, undefined, 1]) {
    expectError(service.restore(JOB, { ...editedSnapshot().rooms.entry, roomId }), /not configured/);
  }
  expectError(service.restore(JOB, {}), /not configured/);
  assert.deepEqual(storage.calls, { get: 0, set: 0, remove: 0, keys: [] });
});

test('restore rejects previous invalid notes and checklist choices before reading storage', () => {
  const storage = memoryStorage();
  const service = rooms(storage);
  for (const notes of [null, undefined, 1, [], {}, 'x'.repeat(PRACTICE_ROOM_NOTE_LIMIT + 1)]) {
    expectError(service.restore(JOB, { ...editedSnapshot().rooms.entry, notes }), /notes/);
  }
  for (const checkedItemIds of [null, undefined, {}, '', [ENTRY_CHECKS[0], ENTRY_CHECKS[0]], ['missing'], [checksFor('kitchen')[0]], [null], [1], ['__proto__']]) {
    expectError(service.restore(JOB, { ...editedSnapshot().rooms.entry, checkedItemIds }), /checklist/);
  }
  assert.deepEqual(storage.calls, { get: 0, set: 0, remove: 0, keys: [] });
});

test('restore rejects invalid status and nonempty not started state before reading storage', () => {
  const storage = memoryStorage();
  const service = rooms(storage);
  for (const patch of [
    { status: 'complete' }, { status: null }, { status: undefined },
    { status: 'not_started' },
    { status: 'not_started', checkedItemIds: [], notes: ' ', updatedAt: null },
    { status: 'not_started', checkedItemIds: [], notes: '', updatedAt: TIME },
  ]) {
    expectError(service.restore(JOB, { ...editedSnapshot().rooms.entry, ...patch }), /status/);
  }
  expectError(service.restore(JOB, { ...editedSnapshot().rooms.entry, status: 'done' }), /incomplete/);
  assert.deepEqual(storage.calls, { get: 0, set: 0, remove: 0, keys: [] });
});

test('restore rejects invalid previous timestamps before reading storage', () => {
  const storage = memoryStorage();
  const service = rooms(storage);
  for (const updatedAt of [null, undefined, 0, '', 'not a date', 'Infinity', '2026-12-04', '2026-12-04T17:00:08', '2026-02-30T17:00:08.123Z', '2026-12-04T17:00:08.123+00:00', '2026-12-04T17:00:08Z']) {
    expectError(service.restore(JOB, { ...editedSnapshot().rooms.entry, updatedAt }), /timestamp/);
  }
  assert.deepEqual(storage.calls, { get: 0, set: 0, remove: 0, keys: [] });
});

test('unchanged restore validates the read and returns current rooms without writing or consulting time', () => {
  const current = editedSnapshot();
  current.rooms.kitchen = {
    roomId: 'kitchen', checkedItemIds: [], notes: 'Current kitchen', status: 'in_progress', updatedAt: LATER,
  };
  const storage = memoryStorage({ [KEY]: JSON.stringify(current) });
  storage.setItem = denied;
  const service = rooms(storage, { now: denied });
  assert.deepEqual(service.restore(JOB, editedSnapshot().rooms.entry), { ok: true, value: current });
  assert.deepEqual(service.restore(JOB, editedSnapshot().rooms.entry), { ok: true, value: current });
  assert.deepEqual(storage.calls.keys, [['get', KEY], ['get', KEY]]);
  assert.equal(storage.calls.set, 0);
  assert.equal(storage.calls.remove, 0);
});

test('unchanged default restore reads once and does not create a storage key', () => {
  const storage = memoryStorage();
  assert.deepEqual(rooms(storage, { now: denied }).restore(JOB, defaultSnapshot().rooms.entry), { ok: true, value: defaultSnapshot() });
  assert.deepEqual(storage.calls.keys, [['get', KEY]]);
  assert.equal(storage.values.size, 0);
});

test('unchanged canonical restore does not repair unknown metadata or reordered stored checks', () => {
  const current = editedSnapshot();
  current.extra = 'leave in storage';
  current.rooms.entry.extra = 'leave in storage';
  current.rooms.entry.checkedItemIds = [...ENTRY_CHECKS].reverse();
  const raw = JSON.stringify(current);
  const storage = memoryStorage({ [KEY]: raw });
  const previous = { ...editedSnapshot().rooms.entry, checkedItemIds: [...ENTRY_CHECKS], extra: 'discard' };
  const result = rooms(storage).restore(JOB, previous);
  const expected = editedSnapshot();
  expected.rooms.entry.checkedItemIds = [...ENTRY_CHECKS];
  assert.deepEqual(result, { ok: true, value: expected });
  assert.equal(storage.values.get(KEY), raw);
  assert.equal(storage.calls.get, 1);
  assert.equal(storage.calls.set, 0);
  assert.equal(storage.calls.remove, 0);
});

test('restore uses the canonical snapshot shape when an explicit room replacement needs a write', () => {
  const current = editedSnapshot();
  current.extra = 'discard';
  current.rooms.kitchen.extra = 'discard';
  const storage = memoryStorage({ [KEY]: JSON.stringify(current) });
  const result = rooms(storage).restore(JOB, { ...defaultSnapshot().rooms.entry, extra: 'discard' });
  assert.deepEqual(result, { ok: true, value: defaultSnapshot() });
  assert.equal(storage.values.get(KEY), JSON.stringify(defaultSnapshot()));
  assert.equal(storage.calls.set, 1);
  assert.equal(storage.calls.remove, 0);
});

test('restore write exceptions report failure without removing or replacing previous data', () => {
  const raw = JSON.stringify(editedSnapshot());
  const storage = memoryStorage({ [KEY]: raw });
  storage.setItem = denied;
  expectError(rooms(storage).restore(JOB, defaultSnapshot().rooms.entry), /could not be restored/);
  assert.equal(storage.values.get(KEY), raw);
  assert.equal(storage.calls.get, 1);
  assert.equal(storage.calls.remove, 0);
});

test('discarded restore writes fail verification and leave existing data intact', () => {
  const raw = JSON.stringify(editedSnapshot());
  const storage = memoryStorage({ [KEY]: raw });
  storage.setItem = () => {};
  expectError(rooms(storage).restore(JOB, defaultSnapshot().rooms.entry), /verified after restoring/);
  assert.equal(storage.values.get(KEY), raw);
  assert.equal(storage.calls.get, 2);
  assert.equal(storage.calls.remove, 0);
});

test('denied restore readback returns an honest error after writing and a recovered retry is idempotent', () => {
  const storage = memoryStorage({ [KEY]: JSON.stringify(editedSnapshot()) });
  const getItem = storage.getItem;
  let denyReadback = true;
  storage.getItem = (key) => denyReadback && storage.calls.set > 0 ? denied() : getItem(key);
  const service = rooms(storage, { now: denied });
  expectError(service.restore(JOB, defaultSnapshot().rooms.entry), /verified after restoring.*could not be read/);
  assert.equal(storage.values.get(KEY), JSON.stringify(defaultSnapshot()));
  assert.equal(storage.calls.set, 1);
  assert.equal(storage.calls.remove, 0);
  denyReadback = false;
  assert.deepEqual(service.restore(JOB, defaultSnapshot().rooms.entry), { ok: true, value: defaultSnapshot() });
  assert.equal(storage.calls.set, 1);
  assert.equal(storage.calls.remove, 0);
});

test('restore requires exact readback and never rolls back or repairs altered writes', () => {
  const altered = defaultSnapshot();
  altered.rooms.kitchen = {
    roomId: 'kitchen', checkedItemIds: [], notes: 'Unexpected change', status: 'in_progress', updatedAt: LATER,
  };
  for (const replacement of ['{broken', JSON.stringify(altered), JSON.stringify({ ...defaultSnapshot(), mode: 'live' }), `${JSON.stringify(defaultSnapshot())} `, null, undefined]) {
    const storage = memoryStorage({ [KEY]: JSON.stringify(editedSnapshot()) });
    storage.setItem = (key) => {
      storage.calls.set++;
      storage.values.set(key, replacement);
    };
    expectError(rooms(storage).restore(JOB, defaultSnapshot().rooms.entry), /verified after restoring.*did not match/);
    assert.equal(storage.values.get(KEY), replacement);
    assert.equal(storage.calls.set, 1);
    assert.equal(storage.calls.get, 2);
    assert.equal(storage.calls.remove, 0);
  }
});
