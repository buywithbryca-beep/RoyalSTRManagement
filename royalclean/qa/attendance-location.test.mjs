import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';

const source = await readFile(new URL('../src/services/attendanceLocation.ts', import.meta.url), 'utf8');
const { outputText, diagnostics } = ts.transpileModule(source, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ES2022,
    strict: true,
  },
  reportDiagnostics: true,
});
assert.equal(diagnostics?.length ?? 0, 0);
const {
  LocationFailure,
  LOCATION_DISCLOSURE,
  requestFreshLocation,
  validateFreshLocation,
  evaluateGeofence,
} = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);

const NOW = Date.parse('2026-12-05T12:00:00.000Z');
const syntheticLocation = (overrides = {}) => ({
  latitude: 0,
  longitude: 0,
  accuracy: 10,
  capturedAt: NOW,
  ...overrides,
});
const syntheticFence = (overrides = {}) => ({
  latitude: 0,
  longitude: 0,
  radiusMeters: 100,
  maxAccuracyMeters: 25,
  ...overrides,
});

function expectFailure(result, code) {
  assert.equal(result.ok, false);
  assert.ok(result.error instanceof LocationFailure);
  assert.equal(result.error.code, code);
  assert.ok(result.error.message.length > 0);
}

async function withBrowser(geolocation, action, windowValue) {
  const navigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const windowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: geolocation === null ? undefined : { geolocation },
  });
  Object.defineProperty(globalThis, 'window', { configurable: true, value: windowValue });
  try {
    return await action();
  } finally {
    if (navigatorDescriptor) Object.defineProperty(globalThis, 'navigator', navigatorDescriptor);
    else delete globalThis.navigator;
    if (windowDescriptor) Object.defineProperty(globalThis, 'window', windowDescriptor);
    else delete globalThis.window;
  }
}

async function expectRequestFailure(geolocation, code, windowValue) {
  await withBrowser(geolocation, async () => {
    await assert.rejects(requestFreshLocation(), (error) => {
      assert.ok(error instanceof LocationFailure);
      assert.equal(error.code, code);
      assert.equal(error.name, 'LocationFailure');
      assert.ok(error.message.length > 0);
      return true;
    });
  }, windowValue);
}

function position(overrides = {}) {
  const location = syntheticLocation({ capturedAt: Date.now(), ...overrides });
  return {
    coords: { latitude: location.latitude, longitude: location.longitude, accuracy: location.accuracy },
    timestamp: location.capturedAt,
  };
}

// All coordinates/configurations below are synthetic fixtures, not real assignments.
test('uses the exact required location disclosure', () => {
  assert.equal(LOCATION_DISCLOSURE, 'Location verification is required to confirm your arrival and departure at your assigned property. Your location is recorded when you check in and check out. We do not continuously track your location.');
});

test('validates fresh location without requiring browser globals and returns only needed fields', () => {
  const location = syntheticLocation({ unwanted: 'not copied' });
  const result = validateFreshLocation(location, NOW);
  assert.deepEqual(result, { ok: true, value: syntheticLocation() });
  assert.notEqual(result.value, location);
});

test('accepts coordinate boundaries, the exact age limit, and up to five seconds clock skew', () => {
  for (const overrides of [
    { latitude: -90, longitude: -180 },
    { latitude: 90, longitude: 180 },
    { capturedAt: NOW - 30000 },
    { capturedAt: NOW + 5000 },
  ]) assert.equal(validateFreshLocation(syntheticLocation(overrides), NOW).ok, true);
});

test('rejects malformed location shapes and nonfinite, out-of-range, or nonnumeric coordinates', () => {
  for (const location of [null, undefined, {}, [],
    ...[NaN, Infinity, -Infinity, 91, -91, '0', null, undefined].map((latitude) => syntheticLocation({ latitude })),
    ...[NaN, Infinity, -Infinity, 181, -181, '0', null, undefined].map((longitude) => syntheticLocation({ longitude })),
  ]) expectFailure(validateFreshLocation(location, NOW), 'unavailable');
});

test('rejects nonpositive, nonfinite, or nonnumeric reported accuracy', () => {
  for (const accuracy of [0, -1, NaN, Infinity, -Infinity, '10', null, undefined]) {
    expectFailure(validateFreshLocation(syntheticLocation({ accuracy }), NOW), 'unavailable');
  }
});

test('rejects stale, excessively future, invalid, and absent capture timestamps', () => {
  for (const capturedAt of [NOW - 30001, NOW + 5001, 0, -1, NaN, Infinity, -Infinity, '123', null, undefined]) {
    expectFailure(validateFreshLocation(syntheticLocation({ capturedAt }), NOW), 'stale');
  }
});

test('honors an explicitly provided age and accuracy limit including their boundaries', () => {
  assert.equal(validateFreshLocation(syntheticLocation({ capturedAt: NOW - 1000, accuracy: 25 }), NOW, 1000, 25).ok, true);
  expectFailure(validateFreshLocation(syntheticLocation({ capturedAt: NOW - 1001 }), NOW, 1000, 25), 'stale');
  expectFailure(validateFreshLocation(syntheticLocation({ accuracy: 25.001 }), NOW, 30000, 25), 'inaccurate');
  assert.equal(validateFreshLocation(syntheticLocation({ accuracy: 1000 }), NOW).ok, true);
});

test('fails closed on invalid local validation settings instead of accepting coercion', () => {
  for (const now of [NaN, Infinity, -Infinity, 0, -1, '123', null]) {
    expectFailure(validateFreshLocation(syntheticLocation(), now), 'configuration');
  }
  for (const maxAgeMs of [NaN, Infinity, -Infinity, 0, -1, '30000', null]) {
    expectFailure(validateFreshLocation(syntheticLocation(), NOW, maxAgeMs), 'configuration');
  }
  for (const maxAccuracyMeters of [NaN, Infinity, -Infinity, 0, -1, '25', null]) {
    expectFailure(validateFreshLocation(syntheticLocation(), NOW, 30000, maxAccuracyMeters), 'configuration');
  }
});

test('one foreground request asks for high accuracy, no cached fix, and a 15 second timeout', async () => {
  let calls = 0;
  let watches = 0;
  const expected = position();
  await withBrowser({
    getCurrentPosition(success, failure, options) {
      calls++;
      assert.equal(typeof failure, 'function');
      assert.deepEqual(options, { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
      success(expected);
    },
    watchPosition() { watches++; throw new Error('Background location must not be used'); },
  }, async () => {
    assert.deepEqual(await requestFreshLocation(), {
      latitude: expected.coords.latitude,
      longitude: expected.coords.longitude,
      accuracy: expected.coords.accuracy,
      capturedAt: expected.timestamp,
    });
  });
  assert.equal(calls, 1);
  assert.equal(watches, 0);
});

test('denied and revoked permission responses reject without a verification bypass', async () => {
  let calls = 0;
  await withBrowser({ getCurrentPosition(_success, failure) {
    calls++;
    failure({ code: 1 });
  } }, async () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      await assert.rejects(requestFreshLocation(), (error) => error instanceof LocationFailure && error.code === 'denied');
    }
  });
  assert.equal(calls, 2);
});

test('maps browser timeout and unavailable/error responses to distinct coded failures', async () => {
  for (const [browserCode, code] of [[3, 'timeout'], [2, 'unavailable'], [99, 'unavailable'], [undefined, 'unavailable']]) {
    await expectRequestFailure({ getCurrentPosition(_success, failure) { failure({ code: browserCode }); } }, code);
  }
});

test('missing geolocation or an explicitly insecure browser context fails closed', async () => {
  await expectRequestFailure(null, 'unavailable');
  await expectRequestFailure(undefined, 'unavailable');
  let calls = 0;
  await expectRequestFailure({ getCurrentPosition() { calls++; } }, 'unavailable', { isSecureContext: false });
  assert.equal(calls, 0);
});

test('synchronous permission restrictions and provider errors reject, not throw outside the promise', async () => {
  for (const name of ['SecurityError', 'NotAllowedError', 'Error']) {
    await expectRequestFailure({ getCurrentPosition() {
      const error = new Error('synthetic restriction');
      error.name = name;
      throw error;
    } }, name === 'Error' ? 'unavailable' : 'denied');
  }
  const provider = Object.defineProperty({}, 'getCurrentPosition', { get() { throw new Error('unavailable'); } });
  await expectRequestFailure(provider, 'unavailable');
});

test('one-shot request validates browser coordinates, accuracy, and actual capture timestamps', async () => {
  for (const [overrides, code] of [
    [{ latitude: 91 }, 'unavailable'],
    [{ longitude: Infinity }, 'unavailable'],
    [{ accuracy: 0 }, 'unavailable'],
    [{ capturedAt: Date.now() - 60000 }, 'stale'],
    [{ capturedAt: Date.now() + 10000 }, 'stale'],
    [{ capturedAt: NaN }, 'stale'],
  ]) await expectRequestFailure({ getCurrentPosition(success) { success(position(overrides)); } }, code);
});

test('malformed provider callbacks reject instead of leaving the promise unresolved', async () => {
  for (const value of [null, {}, { coords: null }]) {
    await expectRequestFailure({ getCurrentPosition(success) { success(value); } }, 'unavailable');
  }
});

test('same property coordinates pass with zero distance and accuracy exactly at the limit', () => {
  assert.deepEqual(evaluateGeofence(syntheticLocation({ accuracy: 25 }), syntheticFence(), NOW), { ok: true, distanceMeters: 0 });
});

test('geofence uses computed Haversine meters, accepts the boundary, and rejects outside', () => {
  const longitude = 0.01;
  // At the equator, Haversine reduces to radius times the longitude arc.
  // The expected distance is calculated in JavaScript, not hand-entered.
  const expectedDistance = 6371000 * Math.abs(longitude * Math.PI / 180);
  const location = syntheticLocation({ longitude });
  const result = evaluateGeofence(location, syntheticFence(), NOW);
  expectFailure(result, 'outside');
  assert.ok(Math.abs(result.distanceMeters - expectedDistance) < 1e-6);
  const exactBoundary = syntheticFence({ radiusMeters: result.distanceMeters });
  assert.equal(evaluateGeofence(location, exactBoundary, NOW).ok, true);
  expectFailure(evaluateGeofence(location, syntheticFence({ radiusMeters: result.distanceMeters - 0.001 }), NOW), 'outside');
});

test('poor accuracy takes precedence over outside and does not claim moving inside improves GPS', () => {
  for (const longitude of [0, 0.01]) {
    const result = evaluateGeofence(syntheticLocation({ longitude, accuracy: 50 }), syntheticFence(), NOW);
    expectFailure(result, 'inaccurate');
    assert.equal(typeof result.distanceMeters, 'number');
    assert.match(result.error.message, /Retry Location Verification/);
    assert.doesNotMatch(result.error.message, /move inside/i);
  }
});

test('stale or invalid fixes never pass the geofence and do not fabricate a distance', () => {
  for (const [overrides, code] of [
    [{ capturedAt: NOW - 30001 }, 'stale'],
    [{ capturedAt: NOW + 5001 }, 'stale'],
    [{ latitude: NaN }, 'unavailable'],
  ]) {
    const result = evaluateGeofence(syntheticLocation(overrides), syntheticFence(), NOW);
    expectFailure(result, code);
    assert.equal(result.distanceMeters, undefined);
  }
});

test('missing or invalid property configuration fails closed without invented coordinates or defaults', () => {
  const configurations = [null, undefined, {}, [],
    ...['latitude', 'longitude', 'radiusMeters', 'maxAccuracyMeters'].flatMap((field) =>
      [undefined, null, '25', NaN, Infinity, -Infinity].map((value) => syntheticFence({ [field]: value }))),
    syntheticFence({ latitude: 91 }), syntheticFence({ latitude: -91 }),
    syntheticFence({ longitude: 181 }), syntheticFence({ longitude: -181 }),
    syntheticFence({ radiusMeters: 0 }), syntheticFence({ radiusMeters: -1 }),
    syntheticFence({ maxAccuracyMeters: 0 }), syntheticFence({ maxAccuracyMeters: -1 }),
  ];
  for (const configuration of configurations) {
    const result = evaluateGeofence(syntheticLocation(), configuration, NOW);
    expectFailure(result, 'configuration');
    assert.equal(result.distanceMeters, undefined);
  }
});

test('Haversine remains finite at poles, the antimeridian, and antipodes', () => {
  for (const [location, fence] of [
    [syntheticLocation({ latitude: 90, longitude: 180 }), syntheticFence({ latitude: 90, longitude: -180 })],
    [syntheticLocation({ longitude: -179.999 }), syntheticFence({ longitude: 179.999 })],
    [syntheticLocation({ longitude: 180 }), syntheticFence()],
    [syntheticLocation({ latitude: -90, longitude: -180 }), syntheticFence({ latitude: 90, longitude: 180 })],
  ]) {
    const result = evaluateGeofence(location, fence, NOW);
    assert.ok(Number.isFinite(result.distanceMeters));
    assert.ok(result.distanceMeters >= 0);
    assert.ok(result.distanceMeters <= Math.PI * 6371000);
  }
});

test('pure location evaluation does not mutate inputs or persist data', () => {
  const location = Object.freeze(syntheticLocation());
  const fence = Object.freeze(syntheticFence());
  assert.equal(evaluateGeofence(location, fence, NOW).ok, true);
  assert.equal(validateFreshLocation(location, NOW).ok, true);
  assert.doesNotMatch(source, /\b(localStorage|sessionStorage|indexedDB|fetch|watchPosition|setInterval)\s*[.(]/);
  assert.match(source, /FRONTEND PRECHECK ONLY/);
});

// Deterministic component tests: mocked React hooks, native dialog/pointer nodes,
// and a virtual clock. These do NOT claim real-phone/browser accessibility QA.
const holdSource = await readFile(new URL('../src/components/HoldToConfirm.tsx', import.meta.url), 'utf8');
const holdCompiled = ts.transpileModule(holdSource, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
    jsx: ts.JsxEmit.ReactJSX,
    strict: true,
  },
  reportDiagnostics: true,
});
assert.equal(holdCompiled.diagnostics?.length ?? 0, 0);

function holdHarness(initialProps = {}) {
  const hooks = [];
  let hookIndex = 0;
  let now = 0;
  let timerId = 0;
  let tree;
  let calls = 0;
  let vibrations = 0;
  let props = { label: 'Hold to Check In', confirmationLabel: 'Confirm check in', onConfirm: () => { calls++; }, ...initialProps };
  const timers = new Map();
  const windowListeners = new Map();
  const documentListeners = new Map();
  const document = { visibilityState: 'visible',
    addEventListener: (name, fn) => documentListeners.set(name, fn),
    removeEventListener: (name) => documentListeners.delete(name),
  };
  const window = {
    addEventListener: (name, fn) => windowListeners.set(name, fn),
    removeEventListener: (name) => windowListeners.delete(name),
  };
  const dependenciesChanged = (before, after) => !before || !after || before.length !== after.length || before.some((value, index) => !Object.is(value, after[index]));
  const react = {
    useId() { hookIndex++; return 'test-hold'; },
    useRef(initial) { const index = hookIndex++; return hooks[index] ??= { current: initial }; },
    useState(initial) {
      const index = hookIndex++;
      hooks[index] ??= { value: initial };
      return [hooks[index].value, (value) => { hooks[index].value = value; }];
    },
    useCallback(callback, dependencies) {
      const index = hookIndex++;
      if (!hooks[index] || dependenciesChanged(hooks[index].dependencies, dependencies)) hooks[index] = { callback, dependencies };
      return hooks[index].callback;
    },
    useEffect(callback, dependencies) {
      const index = hookIndex++;
      const previous = hooks[index];
      if (!previous || dependenciesChanged(previous.dependencies, dependencies)) hooks[index] = {
        dependencies, cleanup: previous?.cleanup, callback, pending: true,
      };
    },
  };
  function jsx(type, elementProps) {
    if (elementProps?.ref && !elementProps.ref.current) {
      const captured = new Set();
      elementProps.ref.current = type === 'dialog'
        ? { open: false, showModal() { this.open = true; }, close() { this.open = false; } }
        : {
          setPointerCapture: (id) => captured.add(id),
          hasPointerCapture: (id) => captured.has(id),
          releasePointerCapture: (id) => captured.delete(id),
          getBoundingClientRect: () => ({ left: 0, top: 0, right: 300, bottom: 88 }),
          focus() {},
        };
    }
    return { type, props: elementProps ?? {} };
  }
  const schedule = (fn, delay) => { const id = ++timerId; timers.set(id, { at: now + delay, fn }); return id; };
  const module = { exports: {} };
  vm.runInNewContext(holdCompiled.outputText, {
    module, exports: module.exports,
    require(name) {
      if (name === 'react') return react;
      if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx };
      if (name === '@phosphor-icons/react') return { FingerprintIcon: () => null };
      if (name === './holdToConfirm.css') return {};
      throw new Error(`Unexpected component import ${name}`);
    },
    window, document,
    navigator: { vibrate() { vibrations++; } },
    performance: { now: () => now },
    setTimeout: schedule,
    clearTimeout: (id) => timers.delete(id),
    requestAnimationFrame: (fn) => schedule(fn, 16),
    cancelAnimationFrame: (id) => timers.delete(id),
  });
  function render(updates = {}) {
    props = { ...props, ...updates };
    hookIndex = 0;
    tree = module.exports.HoldToConfirm(props);
    for (const hook of hooks) if (hook?.pending) {
      hook.pending = false;
      hook.cleanup?.();
      hook.cleanup = hook.callback();
    }
    return tree;
  }
  function find(predicate, node = tree) {
    if (!node || typeof node !== 'object') return undefined;
    if (Array.isArray(node)) return node.map((child) => find(predicate, child)).find(Boolean);
    if (predicate(node)) return node;
    if (node.props?.children === undefined) return undefined;
    return find(predicate, node.props?.children);
  }
  const button = () => find((node) => node.type === 'button' && node.props['aria-haspopup'] === 'dialog');
  const dialog = () => find((node) => node.type === 'dialog');
  function pointer(eventName, updates = {}) {
    const control = button();
    control.props[eventName]?.({
      currentTarget: control.props.ref.current,
      pointerId: 1, isPrimary: true, button: 0, clientX: 100, clientY: 40,
      preventDefault() {}, ...updates,
    });
    render();
  }
  async function advance(milliseconds) {
    const end = now + milliseconds;
    while (true) {
      const ready = [...timers.entries()].filter(([, item]) => item.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!ready) break;
      now = ready[1].at;
      timers.delete(ready[0]);
      ready[1].fn();
    }
    now = end;
    await Promise.resolve();
    await Promise.resolve();
    await new Promise((resolve) => setImmediate(resolve));
    render();
  }
  render();
  return {
    render, pointer, advance, button, dialog,
    calls: () => calls,
    vibrations: () => vibrations,
    dialogOpen: () => dialog().props.ref.current.open,
    click() { button().props.onClick(); render(); },
    confirm() { find((node) => node.type === 'button' && node.props.className === 'hold-to-confirm__confirm').props.onClick(); render(); },
    key(key, repeat = false) { button().props.onKeyDown({ key, repeat, preventDefault() {} }); render(); },
    blur() { windowListeners.get('blur')?.(); render(); },
    hide() { document.visibilityState = 'hidden'; documentListeners.get('visibilitychange')?.(); render(); },
    unmount() { for (const hook of hooks) hook?.cleanup?.(); },
  };
}

test('short pointer hold cancels and a tap needs an explicit second confirmation', async () => {
  const ui = holdHarness();
  ui.pointer('onPointerDown');
  await ui.advance(999);
  assert.equal(ui.calls(), 0);
  ui.pointer('onPointerUp');
  await ui.advance(1);
  assert.equal(ui.calls(), 0);
  ui.click();
  assert.equal(ui.dialogOpen(), true);
  assert.equal(ui.calls(), 0);
  ui.confirm();
  assert.equal(ui.calls(), 1);
});

test('full continuous 1000ms hold submits once, with no generated-click dialog', async () => {
  const ui = holdHarness();
  ui.pointer('onPointerDown');
  await ui.advance(999);
  assert.equal(ui.calls(), 0);
  await ui.advance(1);
  assert.equal(ui.calls(), 1);
  assert.equal(ui.vibrations(), 1);
  await ui.advance(3000);
  assert.equal(ui.calls(), 1);
  ui.pointer('onPointerUp');
  ui.click();
  assert.equal(ui.dialogOpen(), false);
  assert.equal(ui.calls(), 1);
});

test('promise ref lock prevents duplicate pointer/click/dialog submission until completion', async () => {
  let submissions = 0;
  let finish;
  const pending = new Promise((resolve) => { finish = resolve; });
  const ui = holdHarness({ onConfirm: () => { submissions++; return pending; } });
  ui.pointer('onPointerDown');
  await ui.advance(1000);
  ui.pointer('onPointerUp');
  ui.click();
  ui.click();
  ui.pointer('onPointerDown');
  ui.confirm();
  await ui.advance(2000);
  assert.equal(submissions, 1);
  assert.equal(ui.dialogOpen(), false);
  assert.equal(ui.button().props.disabled, true);
  finish();
  await ui.advance(0);
  assert.equal(ui.button().props.disabled, false);
});

test('pointer cancellation, lost capture, exit, blur, hidden tab, and unmount cancel the timer', async () => {
  for (const cancel of [
    (ui) => ui.pointer('onPointerCancel'),
    (ui) => ui.pointer('onLostPointerCapture'),
    (ui) => ui.pointer('onPointerLeave'),
    (ui) => ui.pointer('onPointerMove', { clientX: 301 }),
    (ui) => ui.blur(),
    (ui) => ui.hide(),
    (ui) => ui.unmount(),
  ]) {
    const ui = holdHarness();
    ui.pointer('onPointerDown');
    await ui.advance(500);
    cancel(ui);
    await ui.advance(1000);
    assert.equal(ui.calls(), 0);
    assert.equal(ui.vibrations(), 0);
  }
});

test('separate interrupted holds cannot accumulate time', async () => {
  const ui = holdHarness();
  ui.pointer('onPointerDown');
  await ui.advance(600);
  ui.pointer('onPointerUp');
  ui.pointer('onPointerDown');
  await ui.advance(600);
  assert.equal(ui.calls(), 0);
  await ui.advance(400);
  assert.equal(ui.calls(), 1);
});

test('Enter and Space open a labelled modal and require its second button', async () => {
  for (const key of ['Enter', ' ']) {
    const ui = holdHarness({ confirmationLabel: 'Confirm clock out' });
    ui.key(key);
    assert.equal(ui.dialogOpen(), true);
    assert.equal(ui.dialog().props['aria-modal'], 'true');
    assert.ok(ui.dialog().props['aria-labelledby']);
    assert.ok(ui.dialog().props['aria-describedby']);
    assert.equal(ui.calls(), 0);
    ui.confirm();
    await ui.advance(0);
    assert.equal(ui.calls(), 1);
    assert.equal(ui.dialogOpen(), false);
  }
});

test('disabled, busy, secondary pointers, and repeated keyboard events cannot initiate confirmation', async () => {
  for (const options of [{ disabled: true }, { busy: true }]) {
    const ui = holdHarness(options);
    ui.pointer('onPointerDown');
    ui.key('Enter');
    ui.click();
    await ui.advance(1000);
    assert.equal(ui.calls(), 0);
    assert.equal(ui.dialogOpen(), false);
  }
  const ui = holdHarness();
  ui.pointer('onPointerDown', { isPrimary: false });
  ui.pointer('onPointerDown', { button: 2 });
  ui.key('Enter', true);
  await ui.advance(1000);
  assert.equal(ui.calls(), 0);
  assert.equal(ui.dialogOpen(), false);
});

test('new disabled/busy props cancel an in-progress hold', async () => {
  for (const options of [{ disabled: true }, { busy: true }]) {
    const ui = holdHarness();
    ui.pointer('onPointerDown');
    await ui.advance(500);
    ui.render(options);
    await ui.advance(1000);
    assert.equal(ui.calls(), 0);
  }
});

test('rejected confirmation releases the lock and reports a retryable status', async () => {
  const ui = holdHarness({ onConfirm: () => Promise.reject(new Error('synthetic failure')) });
  ui.key('Enter');
  ui.confirm();
  await ui.advance(0);
  assert.equal(ui.button().props.disabled, false);
  assert.equal(ui.dialogOpen(), false);
  ui.key('Enter');
  assert.equal(ui.dialogOpen(), true);
});
