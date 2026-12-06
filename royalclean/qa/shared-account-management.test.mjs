// Offline implementation tests only: no live account, profile, storage, password or messaging writes.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const root = fileURLToPath(new URL('../', import.meta.url));
const temp = await mkdtemp(join(tmpdir(), 'shared-account-management-'));
const originalFetch = globalThis.fetch;
globalThis.fetch = async () => { throw Error('Shared-account tests prohibit real network access.'); };
after(async () => { globalThis.fetch = originalFetch; await rm(temp, { recursive: true, force: true }); });
const { build, transform } = createRequire(join(root, 'package.json'))('esbuild');
await build({ stdin: { contents: "export * from './src/manager/nativeManagement.ts'; export { NativeAccountDeletePartialError } from './src/manager/nativeAccountManagement.ts';", resolveDir: root }, outfile: join(temp, 'service.mjs'), bundle: true, platform: 'node', format: 'esm', logLevel: 'silent' });
const { editNativeCleaner, readNativeDeletionPreview: preview, deleteNativeEntity: remove, readNativeCleanerDeletionTargets, NativeAccountDeletePartialError, PROTECTED_SERVICE_CLEANER } = await import(pathToFileURL(join(temp, 'service.mjs')));
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const time = '2026-12-06T10:30:00.000Z', later = '2026-12-06T10:40:00.000Z';
const countKeys = ['test_cleans', 'test_photos', 'test_issues', 'test_checks', 'test_supply_runs', 'test_assessments', 'test_inspections', 'unassign', 'links', 'named_elsewhere'];
const profile = (extra = {}) => ({ id: id(1), full_name: 'Selected Cleaner', email: 'cleaner@example.test', phone: '+1 403 555 0100', role: 'cleaner', is_test: false, active: true, updated_at: time, pay_type: 'hourly_minimum', hourly_rate: 27.5, minimum_hours: 3, ...extra });
// Exact live rs_person_preview shape: no id, updated_at, can_delete, files or revision fields.
const rawPreview = (row = profile(), extra = {}) => ({ name: row.full_name, email: row.email, role: row.role, is_test: row.is_test, active: row.active, ...Object.fromEntries(countKeys.map(key => [key, 0])), blockers: [], ...extra });
const editInput = (changes = { full_name: 'Changed Cleaner' }, extra = {}) => ({ cleanerId: id(1), expectedUpdatedAt: time, changes, ...extra });
function fixture(options = {}) {
  const people = options.people || [profile(options.profile)];
  const calls = { auth: 0, reads: [], edge: [], saved: [], rpc: [] };
  const controller = new AbortController();
  class Query {
    constructor() { this.filters = []; this.bounds = [0, Infinity]; this.single = false; }
    select(columns, opts) { assert.notEqual(columns, '*'); this.columns = columns.split(','); this.count = opts?.count; return this; }
    eq(key, value) { this.filters.push([key, value]); return this; }
    limit(value) { this.bounds = [0, value - 1]; return this; }
    range(a, b) { this.bounds = [a, b]; return this; }
    order() { return this; }
    maybeSingle() { this.single = true; return this; }
    abortSignal(signal) { assert.equal(signal, controller.signal); return this; }
    update() { assert.fail('No direct profile writes'); }
    insert() { assert.fail('No separate account/directory table'); }
    delete() { assert.fail('No direct profile deletion'); }
    then(resolve, reject) {
      calls.reads.push({ columns: this.columns, bounds: this.bounds, filters: this.filters });
      options.onRead?.(calls.reads.length, people, controller);
      if (options.readError) return Promise.resolve({ data: null, error: options.readError }).then(resolve, reject);
      const matched = people.filter(row => this.filters.every(([key, value]) => row[key] === value)).sort((a, b) => a.id.localeCompare(b.id));
      let rows = matched.slice(this.bounds[0], this.bounds[1] + 1).map(row => Object.fromEntries(this.columns.map(key => [key, row[key]])));
      if (options.cap) rows = rows.slice(0, options.cap);
      return Promise.resolve({ data: this.single ? rows[0] || null : rows, error: null, count: options.missingCount ? null : matched.length }).then(resolve, reject);
    }
  }
  const context = { signal: controller.signal, async beforeWrite() { calls.auth++; options.onAuth?.(calls.auth, people, controller); if (options.denyAt === calls.auth) throw Error('SECRET_AUTH'); }, async run(work) { return await work; }, saved(value) { calls.saved.push(value); } };
  const client = {
    from(table) { assert.equal(table, 'profiles'); return new Query(); },
    rpc() { assert.fail('Cleaner deletion must not use the competing legacy RPC engine'); },
    storage: { from() { assert.fail('The existing Edge function owns storage deletion'); } },
    auth: { admin: { deleteUser() { assert.fail('Never expose Auth-admin operations in this client'); } } },
    functions: { async invoke(name, invocation) {
      assert.equal(name, 'manage-user'); assert.ok(calls.auth > 0); assert.equal(invocation.signal, controller.signal); assert.equal(invocation.headers, undefined);
      const body = structuredClone(invocation.body); calls.edge.push(body);
      const custom = await options.invoke?.(body, people, controller);
      if (custom !== undefined) return custom;
      if (options.edgeError) return { data: null, error: options.edgeError };
      if (body.action === 'preview_delete') return { data: options.previewProvider ? options.previewProvider(calls.edge.filter(call => call.action === 'preview_delete').length, people[0]) : rawPreview(people[0], options.preview), error: null };
      if (body.action === 'update') {
        if (!options.skipUpdate) { const { action, id: target, ...patch } = body; Object.assign(people.find(row => row.id === target), patch, { updated_at: later }, options.afterUpdate); }
        return { data: Object.hasOwn(options, 'updateReceipt') ? options.updateReceipt : { ok: true }, error: null };
      }
      assert.equal(body.action, 'delete');
      return { data: Object.hasOwn(options, 'deleteReceipt') ? options.deleteReceipt : { ok: true, files: 3, files_left: 0, sign_in_removed: true }, error: null };
    } },
  };
  return { client, context, calls, people, controller };
}
const deleteInput = (opened, extra = {}) => ({ kind: 'cleaner', id: opened.id, expectedUpdatedAt: opened.updated_at, expectedRevision: opened.account.revision, confirmedName: opened.name, ...extra });
const deletionCalls = f => f.calls.edge.filter(call => call.action === 'delete');

test('partial update sends changed name only, preserves identity/pay/role/test and verifies actual row readback', async () => {
  const f = fixture(); const before = structuredClone(f.people[0]);
  assert.match(await editNativeCleaner(f.client, editInput(), f.context), /same profile UUID/);
  assert.deepEqual(f.calls.edge, [{ action: 'update', id: id(1), full_name: 'Changed Cleaner' }]);
  for (const key of ['id', 'email', 'phone', 'role', 'is_test', 'active', 'pay_type', 'hourly_rate', 'minimum_hours']) assert.equal(f.people[0][key], before[key]);
  assert.equal(f.calls.reads.length, 3); assert.ok(f.calls.reads.every(read => read.bounds[1] === 0 && read.filters[0][1] === id(1)));
  assert.deepEqual(f.calls.saved, [id(1)]);
});
test('email and explicit phone clearing normalize without adding omitted fields or automatic messages', async () => {
  const f = fixture(); const notice = await editNativeCleaner(f.client, editInput({ email: ' NEW@Example.Test ', phone: '' }), f.context);
  assert.deepEqual(f.calls.edge, [{ action: 'update', id: id(1), email: 'new@example.test', phone: null }]);
  assert.match(notice, /actual Auth sign-in email/); assert.match(notice, /No invitation, reset, personal link or message/);
});
test('unchanged fields are omitted and a no-op never invokes manage-user', async () => {
  const f = fixture(); assert.match(await editNativeCleaner(f.client, editInput({ full_name: ' Selected Cleaner ', email: 'CLEANER@example.test', phone: '+1 403 555 0100' }), f.context), /unchanged/);
  assert.equal(f.calls.edge.length, 0); assert.deepEqual(f.calls.saved, []);
});
test('invalid edits and hidden role/test/pay changes are rejected without any account write', async () => {
  for (const changes of [{ full_name: '' }, { email: 'invalid' }, { phone: 7 }, { role: 'admin' }, { is_test: true }, { hourly_rate: 0 }, null, []]) {
    const f = fixture(); await assert.rejects(editNativeCleaner(f.client, editInput(changes), f.context)); assert.equal(f.calls.edge.length, 0);
  }
});
test('details editing rejects stale revisions and admin/test targets', async () => {
  for (const profile of [{ updated_at: later }, { role: 'admin' }, { is_test: true }]) {
    const f = fixture({ profile }); await assert.rejects(editNativeCleaner(f.client, editInput(), f.context)); assert.equal(f.calls.edge.length, 0);
  }
});
test('account change immediately before save is detected, with no claimed atomic CAS', async () => {
  const f = fixture({ onRead(n, people) { if (n === 2) people[0].phone = 'concurrently changed'; } });
  await assert.rejects(editNativeCleaner(f.client, editInput(), f.context), /changed before saving/); assert.equal(f.calls.edge.length, 0);
});
test('update requires success receipt and actual requested details readback', async () => {
  for (const options of [{ updateReceipt: {} }, { updateReceipt: { ok: false } }, { skipUpdate: true }, { afterUpdate: { role: 'admin' } }, { afterUpdate: { hourly_rate: 999 } }]) {
    const f = fixture(options); await assert.rejects(editNativeCleaner(f.client, editInput(), f.context)); assert.equal(f.calls.edge.length, 1);
  }
});
test('fresh parent context authorization and SDK auth failures prevent edits and never disclose raw errors', async () => {
  for (const options of [{ denyAt: 1 }, { denyAt: 3 }, { edgeError: { context: { status: 403 }, message: 'SECRET_JWT' } }]) {
    const f = fixture(options); await assert.rejects(editNativeCleaner(f.client, editInput(), f.context), error => error.code === 'auth' && !/SECRET/.test(error.message));
    assert.ok(f.calls.edge.length <= 1);
  }
});
test('known v18 plain-word duplicate email errors are safe and no retry runs', async () => {
  const f = fixture({ invoke: () => ({ data: { error: 'Someone else already uses that email.' }, error: null }) });
  await assert.rejects(editNativeCleaner(f.client, editInput({ email: 'taken@example.test' }), f.context), /Someone else already uses/); assert.equal(f.calls.edge.length, 1);
});
test('live preview has actual counts/blockers, binds the invoked UUID with profile reads, and performs no mutation', async () => {
  const f = fixture({ preview: { test_cleans: 2, test_photos: 14, test_assessments: 1, named_elsewhere: 9, links: 3 } });
  const opened = await preview(f.client, 'cleaner', id(1), f.context);
  assert.equal(opened.can_delete, true); assert.equal(opened.id, id(1)); assert.equal(opened.updated_at, time);
  assert.deepEqual(opened.account.counts, Object.fromEntries(countKeys.map(key => [key, ({ test_cleans: 2, test_photos: 14, test_assessments: 1, named_elsewhere: 9, links: 3 })[key] || 0])));
  assert.match(opened.account.revision, /^[a-f0-9]{64}$/); assert.deepEqual(f.calls.edge, [{ action: 'preview_delete', id: id(1) }]);
  assert.equal(f.calls.reads.length, 2); assert.deepEqual(f.calls.saved, []);
});
test('real work/QC/pay and actual internal-link blockers disable deletion and remain visible in words', async () => {
  for (const blocker of ['2 real cleans with recorded work, QC or pay. Deactivate this person instead.', "TenOuttaTen's internal testing uses this account. Ask Manus to retire it first.", 'Made real inspections.', 'Sent real KDABRA photo checks.', 'Has real supply runs and receipts.', 'Sent real Analyzer assessments.', 'Ran client presentations.']) {
    const f = fixture({ preview: { blockers: [blocker] } }); const opened = await preview(f.client, 'cleaner', id(1), f.context);
    assert.equal(opened.can_delete, false); assert.deepEqual(opened.account.blockers, [blocker]);
    await assert.rejects(remove(f.client, deleteInput(opened), f.context), /Deletion blocked/); assert.equal(deletionCalls(f).length, 0);
  }
});
test('test accounts and effective internal-service metadata allow previewed test-data cleanup without role/test mutation', async () => {
  for (const options of [{ profile: { is_test: true }, preview: { test_cleans: 5, test_checks: 2 } }, { preview: { is_test: true, test_cleans: 5 } }]) {
    const f = fixture(options); const opened = await preview(f.client, 'cleaner', id(1), f.context); await remove(f.client, deleteInput(opened), f.context);
    assert.deepEqual(deletionCalls(f), [{ action: 'delete', id: id(1) }]); assert.equal(f.calls.edge.some(call => ['update', 'set_active'].includes(call.action)), false);
  }
});
test('preview validates every exact live numeric field and refuses missing or malformed counts', async () => {
  for (const key of countKeys) for (const value of [-1, 1.5, '2', null, undefined, Number.MAX_SAFE_INTEGER + 1]) {
    const f = fixture({ preview: { [key]: value } }); await assert.rejects(preview(f.client, 'cleaner', id(1), f.context), /could not be verified/); assert.equal(deletionCalls(f).length, 0);
  }
});
test('preview rejects mismatched profile identity/status, malformed blockers and invented legacy preview shapes', async () => {
  for (const previewData of [{ name: 'Different person' }, { email: 'different@example.test' }, { role: 'admin' }, { active: false }, { blockers: 'none' }, { blockers: [2] }, { id: id(1) }, { can_delete: true }, { files: [] }]) {
    const f = fixture({ preview: previewData }); await assert.rejects(preview(f.client, 'cleaner', id(1), f.context)); assert.equal(deletionCalls(f).length, 0);
  }
  const changed = fixture({ onRead(n, rows) { if (n === 2) rows[0].updated_at = later; } }); await assert.rejects(preview(changed.client, 'cleaner', id(1), changed.context), /changed while checking/);
});
test('protected service UUID, wrong roles and invalid IDs never invoke an account mutation', async () => {
  for (const target of [PROTECTED_SERVICE_CLEANER.toUpperCase(), 'invalid']) { const f = fixture(); await assert.rejects(preview(f.client, 'cleaner', target, f.context)); assert.equal(f.calls.edge.length, 0); assert.equal(f.calls.reads.length, 0); }
  const admin = fixture({ profile: { role: 'admin' } }); await assert.rejects(preview(admin.client, 'cleaner', id(1), admin.context)); assert.equal(admin.calls.edge.length, 0);
});
test('deletion refreshes exact reported preview and sends only live delete fields through original SDK', async () => {
  const f = fixture(); const opened = await preview(f.client, 'cleaner', id(1), f.context);
  const notice = await remove(f.client, deleteInput(opened), f.context);
  assert.deepEqual(f.calls.edge, [{ action: 'preview_delete', id: id(1) }, { action: 'preview_delete', id: id(1) }, { action: 'delete', id: id(1) }]);
  assert.match(notice, /files=3; files_left=0; sign_in_removed=true/); assert.deepEqual(f.calls.saved, [id(1)]);
});
test('changed reported counts/blockers or profile revision refuse deletion instead of broadening scope', async () => {
  for (const changed of [{ test_photos: 1 }, { named_elsewhere: 4 }, { blockers: ['New real work.'] }, { unassign: 2 }, { is_test: true }]) {
    const f = fixture({ previewProvider: n => rawPreview(profile(), n > 1 ? changed : {}) }); const opened = await preview(f.client, 'cleaner', id(1), f.context);
    await assert.rejects(remove(f.client, deleteInput(opened), f.context), /scope changed/); assert.equal(deletionCalls(f).length, 0);
  }
  const f = fixture(); const opened = await preview(f.client, 'cleaner', id(1), f.context); f.people[0].updated_at = later;
  await assert.rejects(remove(f.client, deleteInput(opened), f.context), /scope changed/); assert.equal(deletionCalls(f).length, 0);
});
test('real unworked assigned cleans require explicit confirm_unassign=true and are never silently retagged', async () => {
  const f = fixture({ preview: { unassign: 3 } }); const opened = await preview(f.client, 'cleaner', id(1), f.context);
  await assert.rejects(remove(f.client, deleteInput(opened), f.context), /Explicitly confirm/); assert.equal(deletionCalls(f).length, 0);
  await remove(f.client, deleteInput(opened, { confirmUnassign: true }), f.context);
  assert.deepEqual(deletionCalls(f), [{ action: 'delete', id: id(1), confirm_unassign: true }]);
});
test('deletion requires exact selected name or email and a real reported-scope revision', async () => {
  for (const confirmedName of ['Selected Cleaner ', 'selected cleaner', 'other@example.test']) { const f = fixture(); const opened = await preview(f.client, 'cleaner', id(1), f.context); await assert.rejects(remove(f.client, deleteInput(opened, { confirmedName }), f.context)); assert.equal(deletionCalls(f).length, 0); }
  const email = fixture(); const opened = await preview(email.client, 'cleaner', id(1), email.context); await remove(email.client, deleteInput(opened, { confirmedName: 'cleaner@example.test' }), email.context); assert.equal(deletionCalls(email).length, 1);
  for (const expectedRevision of [undefined, '', 'invented', 'a'.repeat(32)]) { const f = fixture(); await assert.rejects(remove(f.client, { kind: 'cleaner', id: id(1), expectedUpdatedAt: time, confirmedName: 'Selected Cleaner', expectedRevision }, f.context)); assert.equal(f.calls.edge.length, 0); }
});
test('v18 ok:true with files left or Auth failure is an explicit partial error, never full success', async () => {
  for (const receipt of [{ ok: true, files: 3, files_left: 2, sign_in_removed: true }, { ok: true, files: 3, files_left: 0, sign_in_removed: false }, { ok: true, files: 3, files_left: 3, sign_in_removed: false }]) {
    const f = fixture({ deleteReceipt: receipt }); const opened = await preview(f.client, 'cleaner', id(1), f.context);
    await assert.rejects(remove(f.client, deleteInput(opened), f.context), error => error instanceof NativeAccountDeletePartialError && error.code === 'storage' && error.receipt.files_left === receipt.files_left && error.receipt.sign_in_removed === receipt.sign_in_removed && /Do not retry deletion/.test(error.message));
    assert.equal(deletionCalls(f).length, 1); assert.deepEqual(f.calls.saved, [id(1)]);
  }
});
test('malformed or unconfirmed receipts never claim complete cleanup and never automatically retry', async () => {
  for (const receipt of [null, {}, { ok: false }, { ok: true }, { ok: true, files: 1, files_left: 2, sign_in_removed: true }, { ok: true, files: '3', files_left: 0, sign_in_removed: true }, { ok: true, files: 3, files_left: 0, sign_in_removed: 'true' }]) {
    const f = fixture({ deleteReceipt: receipt }); const opened = await preview(f.client, 'cleaner', id(1), f.context);
    await assert.rejects(remove(f.client, deleteInput(opened), f.context)); assert.equal(deletionCalls(f).length, 1);
  }
});
test('lost destructive response is sanitized, called once, and retains selected UUID for follow-up', async () => {
  const f = fixture({ invoke(body) { if (body.action === 'delete') throw Error('SECRET_BACKEND'); } }); const opened = await preview(f.client, 'cleaner', id(1), f.context);
  await assert.rejects(remove(f.client, deleteInput(opened), f.context), error => !/SECRET/.test(error.message) && /No automatic retry/.test(error.message)); assert.equal(deletionCalls(f).length, 1);
});
test('auth change after preview blocks deletion and no special-token fallback exists', async () => {
  const f = fixture(); const opened = await preview(f.client, 'cleaner', id(1), f.context); f.controller.abort();
  await assert.rejects(remove(f.client, deleteInput(opened), f.context), error => error.code === 'auth'); assert.equal(deletionCalls(f).length, 0);
});
test('separate deletion selector includes normal/test/inactive cleaners, excludes admin/protected and paginates completely', async () => {
  const people = [profile(), profile({ id: id(2), is_test: true }), profile({ id: id(3), active: false }), profile({ id: id(4), role: 'admin' }), profile({ id: PROTECTED_SERVICE_CLEANER })];
  const f = fixture({ people }); const result = await readNativeCleanerDeletionTargets(f.client, f.context);
  assert.deepEqual(result.map(row => [row.id, row.isTest, row.active]), [[id(1), false, true], [id(2), true, true], [id(3), false, false]]);
  assert.deepEqual(f.calls.reads[0].filters, [['role', 'cleaner']]); assert.equal(f.calls.edge.length, 0);
  const paged = fixture({ people: Array.from({ length: 205 }, (_, n) => profile({ id: id(n + 1) })) }); assert.equal((await readNativeCleanerDeletionTargets(paged.client, paged.context)).length, 205); assert.deepEqual(paged.calls.reads.map(read => read.bounds), [[0, 199], [200, 399]]);
  for (const options of [{ missingCount: true }, { cap: 1, people }, { denyAt: 1 }]) { const bad = fixture(options); await assert.rejects(readNativeCleanerDeletionTargets(bad.client, bad.context)); }
});
test('property deletion still uses exact original RPC arguments, never the account function', async () => {
  const calls = []; const value = { kind: 'property', id: id(20), name: 'Unused configuration', updated_at: time, can_delete: true, dependencies: [], warnings: [] };
  const client = { functions: { invoke() { assert.fail('Properties must not use manage-user'); } }, rpc(name, args) { calls.push({ name, args }); return { abortSignal() { return Promise.resolve({ data: name.endsWith('_preview') ? value : { ok: true, deleted: true, kind: 'property', id: id(20) }, error: null }); } }; } };
  const context = { signal: new AbortController().signal, async beforeWrite() {}, async run(work) { return await work; }, saved() {} };
  await remove(client, { kind: 'property', id: id(20), expectedUpdatedAt: time, confirmedName: value.name }, context);
  assert.deepEqual(calls, [{ name: 'tenouttaten_management_delete_preview', args: { p_kind: 'property', p_id: id(20) } }, { name: 'tenouttaten_management_delete', args: { p_kind: 'property', p_id: id(20), p_expected: time, p_confirmation: value.name } }]);
});

// Execute actual TSX handlers with injected hooks. These are offline UI-contract tests, not browser acceptance.
const controlsSource = await readFile(join(root, 'src/manager/NativeManagementControls.tsx'), 'utf8');
const detailsSource = await readFile(join(root, 'src/manager/AccountDetailsControls.tsx'), 'utf8');
async function componentFunction(source, name) {
  const { code } = await transform(source.replace(/^import[^\n]*\n/gm, '').replaceAll('export function ', 'function '), { loader: 'tsx', jsxFactory: 'h', jsxFragment: 'Fragment' });
  return bindings => new Function(...Object.keys(bindings), `${code}\nreturn ${name};`)(...Object.values(bindings));
}
const makeDelete = await componentFunction(controlsSource, 'NativeDeletionForm');
const makeDetails = await componentFunction(detailsSource, 'AccountDetailsControls');
function uiHarness(makeComponent, initialProps, options = {}) {
  const slots = []; let cursor = 0, dirty = true, pending = [], tree;
  const calls = { confirms: [] };
  const h = (type, props, ...children) => ({ type, props: { ...props, children } });
  const bindings = { h, Fragment: 'fragment', WarningCircleIcon: () => null,
    useState(initial) { const n = cursor++; if (!(n in slots)) slots[n] = typeof initial === 'function' ? initial() : initial; return [slots[n], value => { const next = typeof value === 'function' ? value(slots[n]) : value; if (!Object.is(next, slots[n])) { slots[n] = next; dirty = true; } }]; },
    useRef(initial) { const n = cursor++; return slots[n] ||= { current: initial }; },
    useEffect(effect, deps) { const n = cursor++, previous = slots[n]; if (!previous || deps.some((dep, i) => !Object.is(dep, previous.deps[i]))) pending.push(() => { previous?.cleanup?.(); slots[n] = { deps, cleanup: effect() }; }); },
    window: { confirm(message) { calls.confirms.push(message); return options.confirm !== false; } },
  };
  const Component = makeComponent(bindings), props = { ...initialProps };
  function render(next = {}) { Object.assign(props, next); cursor = 0; dirty = false; pending = []; tree = Component(props); for (const effect of pending) effect(); return tree; }
  async function settle() { for (let n = 0; n < 24; n++) { if (dirty) render(); await Promise.resolve(); } if (dirty) render(); }
  const nodes = type => { const result = []; function visit(node) { if (Array.isArray(node)) return node.forEach(visit); if (!node || typeof node !== 'object') return; if (node.type === type) result.push(node); visit(node.props?.children); } visit(tree); return result; };
  function textOf(node) { if (Array.isArray(node)) return node.map(textOf).join(''); if (node == null || typeof node === 'boolean') return ''; if (typeof node !== 'object') return String(node); if (typeof node.type === 'function') return textOf(node.type(node.props)); return textOf(node.props?.children); }
  function change(index, value) { const node = nodes('input')[index]; node.props.onChange({ target: { value, checked: value } }); render(); }
  function submit() { nodes('form')[0].props.onSubmit({ preventDefault() {} }); }
  render(); return { props, calls, render, settle, nodes, change, submit, text: () => textOf(tree) };
}
function uiPreview(extra = {}) { return { kind: 'cleaner', id: id(1), name: 'Selected Cleaner', updated_at: time, can_delete: true, dependencies: [], warnings: ['Real work blocks deletion.'], account: { email: 'cleaner@example.test', blockers: [], counts: Object.fromEntries(countKeys.map(key => [key, key === 'unassign' ? 2 : 0])), requiresUnassign: true, revision: 'a'.repeat(64) }, ...extra }; }
function deletionUi(options = {}) {
  const calls = { preview: 0, deletes: [], frozen: 0, refreshed: 0, success: 0 };
  const management = { async previewDeletion() { calls.preview++; return { ok: true, value: options.preview || uiPreview() }; }, async deleteEntity(input) { calls.deletes.push(input); return options.result || { ok: true, value: { revision: 2 } }; } };
  const ui = uiHarness(makeDelete, { management, kind: 'cleaner', revision: 1, targets: [{ id: id(1), name: 'Selected Cleaner' }], selectedId: id(1), loading: false, readError: '', locked: false, stale: false, async mutate(work) { return await work(); }, onSelect() {}, onRefresh() { calls.refreshed++; }, onAlternative() {}, onSaving() {}, onDeleted() { calls.success++; }, onAccountFrozen() { calls.frozen++; } }, options);
  return { ...ui, accountCalls: calls };
}
test('delete UI displays actual counts/blockers and never offers hidden test-flag workarounds', async () => {
  const opened = uiPreview({ can_delete: false }); opened.account.blockers = ['Made real inspections.'];
  const f = deletionUi({ preview: opened }); await f.settle(); assert.match(f.text(), /Actual shared account counts/); assert.match(f.text(), /unassign: 2/); assert.match(f.text(), /Made real inspections/); assert.equal(f.nodes('button')[0].props.disabled, true); f.submit(); await f.settle(); assert.equal(f.accountCalls.deletes.length, 0);
});
test('delete UI requires exact name/email plus explicit unassignment checkbox and browser confirmation', async () => {
  const f = deletionUi(); await f.settle(); f.change(0, 'Selected Cleaner'); assert.equal(f.nodes('button')[0].props.disabled, true);
  f.submit(); await f.settle(); assert.equal(f.accountCalls.deletes.length, 0);
  f.change(1, true); f.change(0, 'cleaner@example.test'); assert.equal(f.nodes('button')[0].props.disabled, false);
  f.submit(); f.submit(); await f.settle(); assert.equal(f.accountCalls.deletes.length, 1); assert.equal(f.calls.confirms.length, 1); assert.match(f.calls.confirms[0], /unassign 2/);
  assert.deepEqual(f.accountCalls.deletes[0], { kind: 'cleaner', id: id(1), expectedUpdatedAt: time, expectedRevision: 'a'.repeat(64), confirmedName: 'cleaner@example.test', confirmUnassign: true });
});
test('partial delete UI retains honest receipt and freezes retry, refresh and alternatives across snapshots', async () => {
  const f = deletionUi({ result: { ok: false, code: 'storage', error: 'PARTIAL: files=3; files_left=2; sign_in_removed=false. Do not retry deletion.' } });
  await f.settle(); f.change(0, 'Selected Cleaner'); f.change(1, true); f.submit(); await f.settle();
  assert.equal(f.accountCalls.deletes.length, 1); assert.equal(f.accountCalls.frozen, 1); assert.equal(f.accountCalls.success, 0);
  assert.match(f.text(), /Account deletion frozen/); assert.match(f.text(), /files_left=2; sign_in_removed=false/);
  assert.ok(f.nodes('button').every(node => node.props.disabled));
  f.render({ revision: 2 }); await f.settle(); f.nodes('button')[1].props.onClick(); f.submit(); await f.settle();
  assert.equal(f.accountCalls.deletes.length, 1); assert.equal(f.accountCalls.refreshed, 0); assert.match(f.text(), /administrator follow-up required/);
});
test('changing snapshot/selection invalidates typed confirmation and checkbox consent before delete', async () => {
  for (const update of [{ revision: 2 }, { stale: true }, { selectedId: id(2) }]) {
    const f = deletionUi(); await f.settle(); f.change(0, 'Selected Cleaner'); f.change(1, true); f.render(update); await f.settle(); f.submit(); await f.settle(); assert.equal(f.accountCalls.deletes.length, 0);
  }
});
test('details UI handler passes changed fields only and does not send messages', async () => {
  const selected = { id: id(1), name: 'Selected Cleaner', email: 'cleaner@example.test', phone: '+1 403 555 0100', active: true, updatedAt: time };
  const edits = []; const f = uiHarness(makeDetails, { management: { async editCleaner(input) { edits.push(input); return { ok: true, value: { revision: 2 } }; } }, people: [selected], selected, revision: 1, loading: false, readError: '', locked: false, stale: false, async mutate(work) { return await work(); }, onSelect() {}, onRefresh() {}, onSaving() {}, onSaved() {} });
  await f.settle(); assert.equal(f.nodes('button')[0].props.disabled, true); f.change(1, ' new@example.test '); f.submit(); f.submit(); await f.settle();
  assert.deepEqual(edits, [editInput({ email: 'new@example.test' })]); assert.match(f.calls.confirms[0], /actual sign in email/); assert.match(f.text(), /No invitation, reset, personal link or message/);
});
test('details UI fails closed without facade support and freezes uncertain saves until explicit read refresh', async () => {
  const selected = { id: id(1), name: 'Selected Cleaner', email: 'cleaner@example.test', phone: null, active: true, updatedAt: time };
  const base = { people: [selected], selected, revision: 1, loading: false, readError: '', locked: false, stale: false, async mutate(work) { return await work(); }, onSelect() {}, onRefresh() {}, onSaving() {}, onSaved() {} };
  const missing = uiHarness(makeDetails, { ...base, management: {} }); await missing.settle(); missing.change(0, 'Changed'); assert.equal(missing.nodes('button')[0].props.disabled, true); assert.match(missing.text(), /unavailable/);
  let writes = 0; const f = uiHarness(makeDetails, { ...base, management: { async editCleaner() { writes++; return { ok: false, code: 'storage', error: 'Unconfirmed.' }; } } }); await f.settle(); f.change(0, 'Changed'); f.submit(); await f.settle(); f.submit(); await f.settle(); assert.equal(writes, 1); assert.equal(f.nodes('button')[0].props.disabled, true); assert.match(f.text(), /same account UUID/);
});
test('source regression: actual SDK only, no automatic messaging, competing account engine, separate tables or persistence', async () => {
  const source = await readFile(join(root, 'src/manager/nativeAccountManagement.ts'), 'utf8');
  assert.match(source, /client\.functions\.invoke\('manage-user'/); assert.doesNotMatch(source, /createClient|AuthProvider|service_role|\.rpc\(|\.from\('(?:accounts|directory|rs_contacts)'\)|\.update\(|\.delete\(|\.insert\(|localStorage|sessionStorage|console\./);
  for (const action of ['invite', 'reset_password', 'make_link', 'set_active']) assert.doesNotMatch(source, new RegExp(`action: '${action}'`));
  assert.match(controlsSource, /getCleanerDeletionTargets/); assert.match(controlsSource, /onAccountFrozen/); assert.match(controlsSource, /Edit cleaner details/);
  assert.doesNotMatch(detailsSource, /localStorage|sessionStorage|console\.|clipboard|createClient/);
});
