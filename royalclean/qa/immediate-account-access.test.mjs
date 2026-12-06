import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';
import { transform } from 'esbuild';
const source = await readFile(new URL('../supabase/functions/manage-user/index.ts', import.meta.url), 'utf8');
const { code } = await transform(source.replace("import { createClient } from 'npm:@supabase/supabase-js@2'", 'const createClient = globalThis.mockClient'), { loader: 'ts', format: 'iife', target: 'es2022' });
function fixture({ allowed = true, profileError = null } = {}) {
  const calls = { creates: [], updates: [], profile: [], audits: [], emails: 0 };
  const user = { id: '00000000-0000-4000-8000-000000000001', email: 'owner@example.test' };
  let handler;
  const admin = {
    auth: { admin: {
      async createUser(args) { calls.creates.push(args); return { data: { user: { id: '00000000-0000-4000-8000-000000000002' } }, error: null }; },
      async updateUserById(id, args) { calls.updates.push({ id, args }); return { data: {}, error: null }; },
    } },
    from(table) {
      return {
        update(values) { return { async eq(key, id) { calls.profile.push({ table, values, key, id }); return { error: profileError }; } }; },
        async insert(values) { calls.audits.push({ table, values }); return { error: null }; },
      };
    },
  };
  const context = vm.createContext({ Request, Response, Headers, Uint32Array, Uint8Array, crypto: webcrypto,
    fetch() { calls.emails++; throw Error('No automatic email permitted'); },
    Deno: { env: { get(name) { return name === 'SUPABASE_SERVICE_ROLE_KEY' ? 'fixture-service' : 'fixture-public'; } }, serve(fn) { handler = fn; } },
    mockClient(url, key) { return key === 'fixture-service' ? admin : { auth: { async getUser() { return { data: { user } }; } }, async rpc(name) { assert.equal(name, 'is_admin'); return { data: allowed }; } }; },
  });
  vm.runInContext(code, context);
  return { calls, async request(body) { const response = await handler(new Request('https://existing.example.test', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://www.tenouttaten.ca' }, body: JSON.stringify(body) })); return { response, data: await response.json() }; } };
}
for (const role of ['cleaner', 'admin']) test(`created ${role} is email-confirmed and immediately active without a forced change`, async () => {
  const f = fixture();
  const { response, data } = await f.request({ action: 'create', email: 'Person@Example.Test', full_name: 'Person', role });
  assert.equal(response.status, 200);
  assert.equal(f.calls.creates[0].email_confirm, true);
  assert.equal(f.calls.profile[0].values.active, true);
  assert.equal(f.calls.profile[0].values.must_change_password, false);
  assert.equal(f.calls.profile[0].values.role, role);
  assert.equal(data.temp_password, f.calls.creates[0].password);
  assert.ok(data.temp_password.length >= 12);
  assert.equal(f.calls.emails, 0);
});
test('admin-issued reset password also works without a mandatory first change', async () => {
  const f = fixture();
  const { response, data } = await f.request({ action: 'reset_password', id: '00000000-0000-4000-8000-000000000002' });
  assert.equal(response.status, 200);
  assert.equal(f.calls.profile[0].values.must_change_password, false);
  assert.equal(data.temp_password, f.calls.updates[0].args.password);
  assert.equal(f.calls.emails, 0);
});
test('unauthorized callers still cannot create accounts', async () => {
  const f = fixture({ allowed: false });
  const { response } = await f.request({ action: 'create', email: 'person@example.test', full_name: 'Person' });
  assert.equal(response.status, 403);
  assert.equal(f.calls.creates.length, 0);
});
test('profile failure never reports successful account creation', async () => {
  const f = fixture({ profileError: { message: 'Fixture failure' } });
  const { response, data } = await f.request({ action: 'create', email: 'person@example.test', full_name: 'Person' });
  assert.equal(response.status, 500);
  assert.equal(data.temp_password, undefined);
});
test('normal create form has no redundant confirmation or credential reveal prerequisite', async () => {
  const ui = await readFile(new URL('../src/manager/NativeManagementControls.tsx', import.meta.url), 'utf8');
  const add = ui.slice(ui.indexOf('  async function add()'), ui.indexOf('  async function changeAccess()'));
  assert.doesNotMatch(add, /window\.confirm/);
  assert.match(add, /setCredentials\(value\); setRevealed\(true\)/);
  assert.match(add, /No activation, confirmation email or forced password change/);
});
