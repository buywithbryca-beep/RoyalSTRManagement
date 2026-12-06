import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';

const helperSource = await readFile(new URL('../src/auth/openTestingSession.ts', import.meta.url), 'utf8');
const uiSource = await readFile(new URL('../src/auth/OpenTestingAccess.tsx', import.meta.url), 'utf8');
const transpile = (source, module = ts.ModuleKind.ESNext) => ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module, jsx: ts.JsxEmit.ReactJSX } }).outputText;
const { openTestingSession: open } = await import(`data:text/javascript;base64,${Buffer.from(transpile(helperSource)).toString('base64')}`);
const session = (id, expires_at = Date.now() / 1000 + 3600) => ({ user: { id }, access_token: `fixture-${id}`, expires_at });
const tick = () => new Promise(resolve => setTimeout(resolve, 5));
async function until(predicate) { for (let i = 0; i < 100 && !predicate(); i++) await tick(); assert.ok(predicate(), 'expected state reached'); }

function fixture(options = {}) {
  let current = options.initial ?? null;
  let inCallback = false;
  const listeners = new Set();
  const calls = { bootstrap: 0, otp: [], session: 0, user: 0, admin: 0 };
  const testing = session('testing-admin');
  const emit = event => {
    inCallback = true;
    try { for (const listener of listeners) listener(event, current); } finally { inCallback = false; }
  };
  const api = {
    auth: {
      async getSession() { assert.equal(inCallback, false, 'no SDK calls inside auth callbacks'); calls.session++; return { data: { session: current }, error: null }; },
      async getUser() { assert.equal(inCallback, false); calls.user++; return { data: { user: options.mismatch ? { id: 'different-user' } : current?.user ?? null }, error: options.invalid && !calls.otp.length ? new Error('Expired account') : null }; },
      async verifyOtp(input) {
        calls.otp.push(input);
        if (options.otpError) return { data: {}, error: new Error(options.otpError) };
        current = testing;
        emit('SIGNED_IN');
        return { data: { user: testing.user, session: testing }, error: null };
      },
      onAuthStateChange(listener) { listeners.add(listener); return { data: { subscription: { unsubscribe() { listeners.delete(listener); } } } }; },
    },
    async rpc(name) { assert.equal(name, 'is_admin'); assert.equal(inCallback, false); calls.admin++; return { data: !current?.user.id.includes('cleaner'), error: null }; },
    functions: { async invoke(name, input) {
      assert.equal(inCallback, false);
      calls.bootstrap++;
      assert.equal(name, 'test-login');
      assert.deepEqual(input, { body: { action: 'tenouttaten_open' } });
      if (options.wait) await options.wait;
      return { data: options.data ?? { token_hash: 'fixture-one-time-hash', until: null }, error: options.backendError ?? null };
    } },
  };
  return { api, calls, testing, listeners, signOut() { current = null; emit('SIGNED_OUT'); } };
}

function mount(api, configured = true) {
  const values = [];
  let cursor = 0;
  let effect;
  let cleanup;
  let tree;
  const exports = {};
  const focus = new Map();
  const jsx = (type, props) => ({ type, props });
  const context = vm.createContext({ exports, Error, setTimeout, clearTimeout,
    window: { addEventListener: (name, fn) => focus.set(name, fn), removeEventListener: name => focus.delete(name) },
    require(name) {
      if (name === 'react') return {
        useState(initial) { const index = cursor++; if (!(index in values)) values[index] = initial; return [values[index], update => { values[index] = typeof update === 'function' ? update(values[index]) : update; render(); }]; },
        useEffect(fn) { effect ??= fn; },
      };
      if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx, Fragment: 'fragment' };
      if (name === '../manager/opsAuth') return { getExplicitOpsClient: () => configured ? { ok: true, value: api } : { ok: false, error: 'Invalid configuration. Practice Mode is still available.' } };
      if (name === './openTestingSession') return { openTestingSession: open };
      throw new Error(`Unexpected import ${name}`);
    },
  });
  vm.runInContext(transpile(uiSource, ts.ModuleKind.CommonJS), context);
  function render() { cursor = 0; tree = exports.OpenTestingAccess({ children: 'PRIVATE WORKSPACE' }); }
  render();
  cleanup = effect();
  return {
    get ready() { return tree?.type === 'fragment'; },
    get text() { return JSON.stringify(tree); },
    replay() { cleanup(); cleanup = effect(); },
    unmount() { cleanup(); },
  };
}

for (const id of ['existing-owner', 'existing-admin', 'existing-test-admin']) test(`existing verified administrator ${id} session is preserved`, async () => {
  const initial = session(id);
  const f = fixture({ initial });
  assert.equal(await open(f.api), initial);
  assert.equal(f.calls.session, 1);
  assert.equal(f.calls.user, 1);
  assert.equal(f.calls.admin, 1);
  assert.equal(f.calls.bootstrap, 0);
  assert.equal(f.calls.otp.length, 0);
});

test('existing verified cleaner automatically switches to the dedicated testing administrator', async () => {
  const f = fixture({ initial: session('existing-cleaner') });
  assert.equal(await open(f.api), f.testing);
  assert.equal(f.calls.bootstrap, 1);
  assert.equal(f.calls.admin, 2);
  assert.equal(f.calls.otp.length, 1);
});

test('absent session bootstraps the dedicated endpoint and verifies a magic link then server/session identity', async () => {
  const f = fixture();
  assert.equal(await open(f.api), f.testing);
  assert.equal(f.calls.bootstrap, 1);
  assert.deepEqual(f.calls.otp, [{ token_hash: 'fixture-one-time-hash', type: 'magiclink' }]);
  assert.equal(f.calls.session, 2);
  assert.equal(f.calls.user, 1);
});

test('invalid existing account is replaced only after the server rejects it', async () => {
  const f = fixture({ initial: session('invalid-user'), invalid: true });
  assert.equal(await open(f.api), f.testing);
  assert.equal(f.calls.bootstrap, 1);
  assert.equal(f.calls.user, 2);
});

test('backend error preserves the actual response detail and does not consume an OTP', async () => {
  const error = Object.assign(new Error('Edge Function returned a non-2xx status code'), { context: new Response(JSON.stringify({ error: 'Open testing is unavailable for this origin.' }), { status: 403 }) });
  const f = fixture({ backendError: error });
  await assert.rejects(open(f.api), /Open testing is unavailable for this origin/);
  assert.equal(f.calls.otp.length, 0);
  await assert.rejects(open(f.api), /Open testing is unavailable/);
  assert.equal(f.calls.bootstrap, 2, 'failed single-flight promise is cleared for retry');
});

test('OTP failure is displayed as its real error', async () => {
  const f = fixture({ otpError: 'Token has expired or is invalid' });
  await assert.rejects(open(f.api), /Token has expired or is invalid/);
});

test('mismatched verified user/session cannot unlock private children', async () => {
  const f = fixture({ mismatch: true });
  await assert.rejects(open(f.api), /session could not be verified/);
});

test('missing bootstrap token cannot unlock access', async () => {
  const f = fixture({ data: { until: null } });
  await assert.rejects(open(f.api), /did not return a sign-in token/);
  assert.equal(f.calls.otp.length, 0);
});

test('concurrent attempts share exactly one bootstrap and OTP; completed promise is cleared', async () => {
  let release;
  const f = fixture({ wait: new Promise(resolve => { release = resolve; }) });
  const first = open(f.api);
  const second = open(f.api);
  assert.equal(first, second);
  release();
  assert.equal(await first, await second);
  assert.equal(f.calls.bootstrap, 1);
  assert.equal(f.calls.otp.length, 1);
  f.signOut();
  await open(f.api);
  assert.equal(f.calls.bootstrap, 2);
});

test('missing configured client fails closed with no Practice fallback', async () => {
  await assert.rejects(open(null), /existing OPS client is not configured/);
  const ui = mount(null, false);
  try {
    assert.match(ui.text, /Opening testing workspace…/);
    await until(() => ui.text.includes('not configured'));
    assert.equal(ui.ready, false);
    assert.match(ui.text, /Retry/);
    assert.doesNotMatch(ui.text, /Practice|PRIVATE WORKSPACE/);
  } finally { ui.unmount(); }
});

test('StrictMode replay has one bootstrap; sign-out immediately blocks children and restores testing access', async () => {
  const f = fixture();
  const ui = mount(f.api);
  ui.replay();
  try {
    await until(() => ui.ready);
    assert.equal(f.calls.bootstrap, 1);
    assert.equal(f.calls.otp.length, 1);
    f.signOut();
    assert.equal(ui.ready, false);
    assert.match(ui.text, /Opening testing workspace…/);
    await until(() => ui.ready);
    assert.equal(f.calls.bootstrap, 2);
  } finally { ui.unmount(); }
  assert.equal(f.listeners.size, 0);
});

test('session expiry automatically blocks and restores testing access', async () => {
  const f = fixture({ initial: session('existing-admin', Date.now() / 1000 + 0.08) });
  const ui = mount(f.api);
  try {
    await until(() => ui.ready);
    assert.equal(f.calls.bootstrap, 0);
    await until(() => f.calls.bootstrap === 1);
    await until(() => ui.ready);
    assert.equal(f.calls.otp.length, 1);
  } finally { ui.unmount(); }
});
