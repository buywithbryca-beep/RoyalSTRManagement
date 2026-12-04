import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../src/services/practiceClock.ts', import.meta.url), 'utf8');
const { outputText, diagnostics } = ts.transpileModule(source, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ES2022,
    strict: true,
  },
  reportDiagnostics: true,
});
assert.equal(diagnostics?.length ?? 0, 0);
const { createPracticeClock, elapsedSeconds, formatElapsed } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
);

const KEY = 'royalclean.practice.clock.v1';
const IDS = ['practice-alpha', 'practice-bravo'];
const TIME = '2026-12-04T17:00:08.123Z';
const SKIPPED = { status: 'skipped' };
const CAPTURED = { status: 'captured', latitude: 41.88, longitude: -87.63, accuracy: 12 };

function session(overrides = {}) {
  return {
    version: 1,
    mode: 'practice',
    jobId: IDS[0],
    startedAt: TIME,
    location: SKIPPED,
    ...overrides,
  };
}

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  const calls = { get: 0, set: 0, remove: 0 };
  return {
    values,
    calls,
    getItem(key) {
      calls.get++;
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      calls.set++;
      values.set(key, value);
    },
    removeItem(key) {
      calls.remove++;
      values.delete(key);
    },
  };
}

function clock(storage = memoryStorage(), options = {}) {
  return createPracticeClock(storage, {
    allowedJobIds: IDS,
    now: () => new Date(TIME),
    ...options,
  });
}

function expectError(result, pattern) {
  assert.equal(result.ok, false);
  assert.equal(typeof result.error, 'string');
  assert.ok(result.error.length > 0);
  assert.doesNotMatch(result.error, /[-\u2010-\u2015\u2212]/);
  if (pattern) assert.match(result.error, pattern);
}

function denied() {
  throw new Error('SecurityError: blocked by browser');
}

test('imports without browser globals and reads an empty clock', () => {
  assert.deepEqual(clock().read(), { ok: true, value: null });
});

test('records the actual injected device timestamp and verifies persistence', () => {
  const storage = memoryStorage({ 'royalclean.live.clock.v1': 'untouched' });
  const result = clock(storage).start(IDS[0], CAPTURED);
  assert.deepEqual(result, { ok: true, value: session({ location: CAPTURED }) });
  assert.deepEqual(JSON.parse(storage.values.get(KEY)), result.value);
  assert.equal(storage.calls.get, 2);
  assert.equal(storage.calls.set, 1);
  assert.equal(storage.values.get('royalclean.live.clock.v1'), 'untouched');
  assert.equal(storage.values.size, 2);
});

test('default clock uses current device time rather than a fictional timestamp', () => {
  const before = Date.now();
  const result = createPracticeClock(memoryStorage(), { allowedJobIds: IDS }).start(IDS[0], SKIPPED);
  const after = Date.now();
  assert.equal(result.ok, true);
  assert.ok(Date.parse(result.value.startedAt) >= before);
  assert.ok(Date.parse(result.value.startedAt) <= after);
});

test('round trips across factory instances sharing the same storage adapter', () => {
  const storage = memoryStorage();
  const first = clock(storage).start(IDS[0], CAPTURED);
  assert.deepEqual(clock(storage).read(), first);
});

test('same job duplicate returns the original timestamp and location without writing', () => {
  const storage = memoryStorage();
  let nowCalls = 0;
  const timer = clock(storage, {
    now: () => {
      nowCalls++;
      return new Date(TIME);
    },
  });
  const first = timer.start(IDS[0], CAPTURED);
  const duplicate = timer.start(IDS[0], { status: 'denied' });
  assert.deepEqual(duplicate, first);
  assert.equal(nowCalls, 1);
  assert.equal(storage.calls.set, 1);
});

test('rejects unknown practice jobs and live jobs without writing', () => {
  const storage = memoryStorage();
  for (const id of ['practice-unknown', 'live-job', '', 'practice-']) {
    expectError(clock(storage).start(id, SKIPPED), /not an allowed/);
  }
  assert.equal(storage.calls.set, 0);
});

test('rejects invalid allowlists even when a live job was explicitly included', () => {
  for (const allowedJobIds of [['live-job'], [...IDS, 'live-job'], ['practice-'], [123]]) {
    const storage = memoryStorage();
    const timer = clock(storage, { allowedJobIds });
    expectError(timer.read(), /fictional/);
    expectError(timer.start('live-job', SKIPPED), /fictional/);
    assert.equal(storage.calls.set, 0);
  }
});

test('snapshots the allowlist and does not accept an empty allowlist', () => {
  const allowedJobIds = [IDS[0]];
  const timer = clock(memoryStorage(), { allowedJobIds });
  allowedJobIds.push(IDS[1]);
  expectError(timer.start(IDS[1], SKIPPED));
  expectError(clock(memoryStorage(), { allowedJobIds: [] }).start(IDS[0], SKIPPED));
});

test('rejects a conflicting active job without changing the clock', () => {
  const storage = memoryStorage();
  const timer = clock(storage);
  const first = timer.start(IDS[0], SKIPPED);
  expectError(timer.start(IDS[1], CAPTURED), /already has an active clock/);
  assert.deepEqual(timer.read(), first);
  assert.equal(storage.calls.set, 1);
  assert.equal(storage.calls.remove, 0);
});

test('accepts each noncaptured location status and coordinate boundary values', () => {
  const locations = [
    ...['skipped', 'denied', 'unavailable', 'timeout'].map((status) => ({ status })),
    { status: 'captured', latitude: -90, longitude: -180, accuracy: 0 },
    { status: 'captured', latitude: 90, longitude: 180, accuracy: 100000 },
  ];
  for (const location of locations) {
    const storage = memoryStorage();
    const result = clock(storage).start(IDS[0], location);
    assert.equal(result.ok, true);
    assert.deepEqual(result.value.location, location);
    assert.deepEqual(clock(storage).read(), result);
  }
});

test('rejects invalid location status and nonfinite or out of range coordinates', () => {
  const locations = [
    null, [], {}, { status: 'live' }, { status: 'captured' },
    ...[NaN, Infinity, -Infinity, 91, -91, '41'].map((latitude) => ({ ...CAPTURED, latitude })),
    ...[NaN, Infinity, -Infinity, 181, -181, '87'].map((longitude) => ({ ...CAPTURED, longitude })),
    ...[NaN, Infinity, -Infinity, -1, '12'].map((accuracy) => ({ ...CAPTURED, accuracy })),
  ];
  for (const location of locations) {
    const storage = memoryStorage();
    expectError(clock(storage).start(IDS[0], location), /location/);
    assert.equal(storage.calls.set, 0);
  }
});

test('corrupted JSON is reported and never silently deleted or overwritten', () => {
  for (const raw of ['{broken', '', 'undefined']) {
    const storage = memoryStorage({ [KEY]: raw });
    const timer = clock(storage);
    expectError(timer.read(), /JSON/);
    expectError(timer.start(IDS[0], SKIPPED), /JSON/);
    assert.equal(storage.values.get(KEY), raw);
    assert.equal(storage.calls.remove, 0);
    assert.equal(storage.calls.set, 0);
  }
});

test('rejects wrong version, wrong mode, invalid job, and invalid stored shapes', () => {
  const invalid = [
    null, [], 'text', {}, session({ version: 2 }), session({ version: '1' }),
    session({ mode: 'live' }), session({ mode: undefined }),
    session({ jobId: 'live-job' }), session({ jobId: 'practice-unknown' }),
  ];
  for (const data of invalid) {
    const raw = JSON.stringify(data);
    const storage = memoryStorage({ [KEY]: raw });
    const timer = clock(storage);
    expectError(timer.read());
    expectError(timer.start(IDS[0], SKIPPED));
    assert.equal(storage.values.get(KEY), raw);
    assert.equal(storage.calls.set, 0);
    assert.equal(storage.calls.remove, 0);
  }
});

test('rejects invalid stored coordinates and location statuses', () => {
  for (const location of [
    null, { status: 'other' }, { ...CAPTURED, latitude: 91 },
    { ...CAPTURED, longitude: -181 }, { ...CAPTURED, accuracy: -1 },
    { ...CAPTURED, latitude: null }, { status: 'captured' },
  ]) {
    const raw = JSON.stringify(session({ location }));
    const storage = memoryStorage({ [KEY]: raw });
    expectError(clock(storage).read(), /location/);
    expectError(clock(storage).start(IDS[0], SKIPPED), /location/);
    assert.equal(storage.values.get(KEY), raw);
  }
});

test('rejects invalid and noncanonical stored ISO timestamps without resetting', () => {
  for (const startedAt of [
    null, 0, '', 'not a date', '2026-12-04', '2026-12-04T17:00:08',
    '2026-02-30T17:00:08.123Z', '2026-12-04T17:00:08.123+00:00',
  ]) {
    const raw = JSON.stringify(session({ startedAt }));
    const storage = memoryStorage({ [KEY]: raw });
    expectError(clock(storage).read(), /timestamp/);
    expectError(clock(storage).start(IDS[0], SKIPPED), /timestamp/);
    assert.equal(storage.values.get(KEY), raw);
    assert.equal(storage.calls.remove, 0);
  }
});

test('reports unavailable storage and storage getter access denial', () => {
  const deniedGetter = Object.defineProperty({}, 'getItem', { get: denied });
  for (const storage of [undefined, null, {}, deniedGetter]) {
    const timer = createPracticeClock(storage, { allowedJobIds: IDS });
    expectError(timer.read(), /storage/);
    expectError(timer.start(IDS[0], SKIPPED), /storage/);
    expectError(timer.reset(), /storage/);
  }
});

test('reports read exceptions without attempting a write', () => {
  const storage = memoryStorage();
  storage.getItem = denied;
  expectError(clock(storage).read(), /could not be read/);
  expectError(clock(storage).start(IDS[0], SKIPPED), /could not be read/);
  assert.equal(storage.calls.set, 0);
});

test('reports write exceptions instead of success', () => {
  const storage = memoryStorage();
  storage.setItem = denied;
  expectError(clock(storage).start(IDS[0], SKIPPED), /could not be saved/);
  assert.equal(storage.values.has(KEY), false);
});

test('reports discarded writes after actually checking storage', () => {
  const storage = memoryStorage();
  storage.setItem = () => {};
  expectError(clock(storage).start(IDS[0], SKIPPED), /verified after saving/);
  assert.equal(storage.calls.get, 2);
});

test('reports read back denial and leaves the saved clock intact', () => {
  const storage = memoryStorage();
  const getItem = storage.getItem;
  storage.getItem = (key) => {
    if (storage.calls.set > 0) return denied();
    return getItem(key);
  };
  expectError(clock(storage).start(IDS[0], SKIPPED), /verified after saving/);
  assert.equal(storage.values.get(KEY), JSON.stringify(session()));
  assert.equal(storage.calls.remove, 0);
});

test('reports corrupt or altered read back without trying to repair it', () => {
  for (const replacement of ['{broken', JSON.stringify(session({ startedAt: '2026-12-04T18:00:00.000Z' }))]) {
    const storage = memoryStorage();
    storage.setItem = (key) => storage.values.set(key, replacement);
    expectError(clock(storage).start(IDS[0], SKIPPED), /verified after saving/);
    assert.equal(storage.values.get(KEY), replacement);
    assert.equal(storage.calls.remove, 0);
  }
});

test('invalid or unavailable device time is an error before any write', () => {
  for (const now of [() => new Date(NaN), denied, () => null]) {
    const storage = memoryStorage();
    expectError(clock(storage, { now }).start(IDS[0], SKIPPED), /Device clock/);
    assert.equal(storage.calls.set, 0);
  }
});

test('successful reset verifies removal and touches only the practice key', () => {
  const storage = memoryStorage({ unrelated: 'keep' });
  const timer = clock(storage);
  assert.equal(timer.start(IDS[0], SKIPPED).ok, true);
  const readsBefore = storage.calls.get;
  assert.deepEqual(timer.reset(), { ok: true, value: null });
  assert.equal(storage.calls.get, readsBefore + 1);
  assert.equal(storage.values.has(KEY), false);
  assert.equal(storage.values.get('unrelated'), 'keep');
  assert.deepEqual(timer.read(), { ok: true, value: null });
  assert.equal(timer.start(IDS[1], SKIPPED).ok, true);
});

test('explicit reset can remove corrupted data and is idempotent', () => {
  const storage = memoryStorage({ [KEY]: '{broken' });
  const timer = clock(storage);
  expectError(timer.read());
  assert.deepEqual(timer.reset(), { ok: true, value: null });
  assert.deepEqual(timer.reset(), { ok: true, value: null });
});

test('reports remove exceptions and keeps the active clock', () => {
  const raw = JSON.stringify(session());
  const storage = memoryStorage({ [KEY]: raw });
  storage.removeItem = denied;
  expectError(clock(storage).reset(), /could not be reset/);
  assert.equal(storage.values.get(KEY), raw);
});

test('reports a reset that did not actually remove storage', () => {
  const raw = JSON.stringify(session());
  const storage = memoryStorage({ [KEY]: raw });
  storage.removeItem = () => {};
  expectError(clock(storage).reset(), /still present/);
  assert.equal(storage.values.get(KEY), raw);
});

test('reports reset verification read failures even after removal succeeded', () => {
  const storage = memoryStorage({ [KEY]: JSON.stringify(session()) });
  storage.getItem = denied;
  expectError(clock(storage).reset(), /reset could not be verified/);
  assert.equal(storage.values.has(KEY), false);
});

test('elapsed seconds uses device timestamps, floors fractions, and clamps clock rollback', () => {
  const active = session();
  const start = Date.parse(TIME);
  assert.equal(elapsedSeconds(active, start), 0);
  assert.equal(elapsedSeconds(active, start + 999), 0);
  assert.equal(elapsedSeconds(active, start + 12345), 12);
  assert.equal(elapsedSeconds(active, start - 10000), 0);
  const originalNow = Date.now;
  try {
    Date.now = () => start + 9000;
    assert.equal(elapsedSeconds(active), 9);
  } finally {
    Date.now = originalNow;
  }
});

test('elapsed seconds clamps nonfinite time and invalid timestamps', () => {
  for (const nowMs of [NaN, Infinity, -Infinity]) {
    assert.equal(elapsedSeconds(session(), nowMs), 0);
  }
  assert.equal(elapsedSeconds(session({ startedAt: 'invalid' }), Date.now()), 0);
});

test('formats hours minutes and seconds without wrapping at a day', () => {
  for (const [seconds, expected] of [
    [0, '00:00:00'], [9, '00:00:09'], [59.9, '00:00:59'],
    [60, '00:01:00'], [3599, '00:59:59'], [3600, '01:00:00'],
    [3661, '01:01:01'], [86400, '24:00:00'], [360000, '100:00:00'],
    [-1, '00:00:00'], [-0.5, '00:00:00'], [NaN, '00:00:00'],
    [Infinity, '00:00:00'], [-Infinity, '00:00:00'],
  ]) {
    assert.equal(formatElapsed(seconds), expected);
  }
});
