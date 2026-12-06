// Offline injected-client/component-handler tests only. No production entity is created or deleted.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const root = fileURLToPath(new URL('../', import.meta.url));
const temp = await mkdtemp(join(tmpdir(), 'native-entity-deletion-'));
after(() => rm(temp, { recursive: true, force: true }));
const { build, transform } = createRequire(join(root, 'package.json'))('esbuild');
await build({ entryPoints: [join(root, 'src/manager/nativeManagement.ts')], outfile: join(temp, 'service.mjs'), bundle: true, platform: 'node', format: 'esm', logLevel: 'silent' });
const { readNativeDeletionPreview: preview, deleteNativeEntity: remove, PINNED_SETON_PROPERTY, PROTECTED_SERVICE_CLEANER } = await import(pathToFileURL(join(temp, 'service.mjs')));
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const time = '2026-12-06T00:00:00.123456+00:00';
const previewName = 'tenouttaten_management_delete_preview';
const deleteName = 'tenouttaten_management_delete';
const opened = (extra = {}) => ({ kind: 'property', id: id(1), name: 'Unused Home', updated_at: time, can_delete: true, dependencies: [{ table: 'jobs', column: 'property_id', count: 0 }], warnings: ['Audit records are retained.'], ...extra });
const input = (extra = {}) => ({ kind: 'property', id: id(1), expectedUpdatedAt: time, confirmedName: 'Unused Home', ...extra });
function fixture(options = {}) {
  const calls = { auth: 0, rpc: [], saved: [], events: [] };
  const controller = new AbortController();
  const client = {
    from() { assert.fail('Property deletion must use its existing RPCs, not direct tables'); },
    functions: { invoke() { assert.fail('Property deletion must not use the shared account function'); } },
    storage: { from() { assert.fail('No client-side storage cascade'); } },
    rpc(name, args) {
      assert.ok([previewName, deleteName].includes(name));
      assert.equal(calls.auth > calls.rpc.length, true, 'Fresh authorization immediately before every RPC');
      return {
        abortSignal(signal) {
          assert.equal(signal, context.signal);
          return { async then(resolve, reject) {
            calls.rpc.push({ name, args }); calls.events.push(name);
            try {
              if (options.throwAt === calls.rpc.length) throw Error('SECRET_BACKEND_TOKEN');
              options.onRpc?.(name, args, controller);
              const response = name === previewName
                ? { data: Object.hasOwn(options, 'preview') ? options.preview : opened({ kind: args.p_kind, id: args.p_id }), error: options.previewError || null, status: options.status }
                : { data: Object.hasOwn(options, 'result') ? options.result : { ok: true, kind: args.p_kind, id: args.p_id, deleted: true }, error: options.deleteError || null, status: options.status };
              return resolve(response);
            } catch (error) { return reject(error); }
          } };
        },
      };
    },
  };
  const context = {
    signal: controller.signal,
    async beforeWrite() {
      calls.auth++; calls.events.push('fresh-admin');
      if (options.denyAt === calls.auth) throw Error('SECRET_AUTH');
      options.onAuth?.(calls.auth, controller);
    },
    saved(value) { calls.saved.push(value); },
    async run(work) { return await work; },
  };
  return { client, context, calls, controller };
}

// Cleaner deletion delegates to nativeAccountManagement and the existing manage-user v18 contract.
// Full account validation/partial-receipt coverage lives in shared-account-management.test.mjs.
const accountCountKeys = ['test_cleans', 'test_photos', 'test_issues', 'test_checks', 'test_supply_runs', 'test_assessments', 'test_inspections', 'unassign', 'links', 'named_elsewhere'];
function accountFixture(reported = {}) {
  const f = fixture();
  f.calls.reads = []; f.calls.edge = [];
  const row = { id: id(1), full_name: 'Unused Home', email: 'cleaner@example.test', phone: null, role: 'cleaner', is_test: false, active: true, updated_at: time, pay_type: 'flat', hourly_rate: null, minimum_hours: null };
  f.client.from = table => {
    assert.equal(table, 'profiles');
    return {
      select(columns) { assert.equal(columns, 'id,full_name,email,phone,role,is_test,active,updated_at,pay_type,hourly_rate,minimum_hours'); return this; },
      eq(column, value) { assert.equal(column, 'id'); assert.equal(value, row.id); return this; },
      limit(value) { assert.equal(value, 1); return this; },
      abortSignal(signal) { assert.equal(signal, f.context.signal); return this; },
      async maybeSingle() { assert.equal(f.calls.events.at(-1), 'fresh-admin'); f.calls.reads.push(row.id); f.calls.events.push('profile'); return { data: { ...row }, error: null }; },
    };
  };
  f.client.rpc = () => assert.fail('Cleaner deletion must delegate to shared account management, not the property RPCs');
  f.client.functions.invoke = async (name, invocation) => {
    assert.equal(name, 'manage-user'); assert.equal(invocation.signal, f.context.signal); assert.equal(invocation.headers, undefined);
    assert.equal(f.calls.events.at(-1), 'fresh-admin');
    const body = structuredClone(invocation.body); f.calls.edge.push(body); f.calls.events.push(body.action);
    assert.equal(body.id, row.id); assert.ok(['preview_delete', 'delete'].includes(body.action));
    return { error: null, data: body.action === 'preview_delete'
      ? { name: row.full_name, email: row.email, role: row.role, is_test: row.is_test, active: row.active, ...Object.fromEntries(accountCountKeys.map(key => [key, 0])), blockers: [], ...reported }
      : { ok: true, files: 3, files_left: 0, sign_in_removed: true } };
  };
  return f;
}

test('property preview uses exact RPC arguments and the original SDK context, without any mutation', async () => {
  const f = fixture(); const value = await preview(f.client, 'property', id(1), f.context);
  assert.deepEqual(value, opened());
  assert.deepEqual(f.calls.rpc, [{ name: previewName, args: { p_kind: 'property', p_id: id(1) } }]);
  assert.deepEqual(f.calls.events, ['fresh-admin', previewName]);
  assert.deepEqual(f.calls.saved, []);
});
test('cleaner preview delegates to shared account management using bounded same-UUID reads and the original SDK context', async () => {
  const f = accountFixture(); const value = await preview(f.client, 'cleaner', id(1), f.context);
  assert.equal(value.kind, 'cleaner'); assert.equal(value.id, id(1)); assert.equal(value.name, 'Unused Home'); assert.equal(value.updated_at, time);
  assert.equal(value.can_delete, true); assert.deepEqual(value.dependencies, []);
  assert.equal(value.account.email, 'cleaner@example.test'); assert.match(value.account.revision, /^[a-f0-9]{64}$/);
  assert.deepEqual(value.account.counts, Object.fromEntries(accountCountKeys.map(key => [key, 0])));
  assert.deepEqual(f.calls.reads, [id(1), id(1)]);
  assert.deepEqual(f.calls.edge, [{ action: 'preview_delete', id: id(1) }]);
  assert.deepEqual(f.calls.events, ['fresh-admin', 'profile', 'fresh-admin', 'preview_delete', 'fresh-admin', 'profile']);
  assert.deepEqual(f.calls.rpc, []); assert.deepEqual(f.calls.saved, []);
});
test('preview accepts actual dependency counts and warnings but never a contradictory delete permission', async () => {
  const value = opened({ can_delete: false, dependencies: [{ table: 'reservations', column: 'property_id', count: 13 }, { table: 'storage.objects', column: 'name', count: 2 }, { table: 'public.mapping', column: 'property_id,cleaner_id', count: 3 }] });
  const f = fixture({ preview: value });
  assert.deepEqual(await preview(f.client, 'property', id(1), f.context), value);
  const contradiction = fixture({ preview: { ...value, can_delete: true } });
  await assert.rejects(preview(contradiction.client, 'property', id(1), contradiction.context));
});
test('preview strictly decodes target, timestamp, booleans, bounded arrays and safe integer counts', async () => {
  const invalid = [null, [], [opened()], {}, opened({ kind: 'cleaner' }), opened({ id: id(2) }), opened({ name: '' }), opened({ updated_at: 'not-a-date' }), opened({ updated_at: '2026' }), opened({ can_delete: 'true' }), opened({ dependencies: null }), opened({ warnings: null }), opened({ warnings: [4] }), opened({ warnings: ['x'.repeat(2001)] }), opened({ warnings: Array(101).fill('warning') }), opened({ dependencies: Array(1025).fill({ table: 'jobs', column: 'property_id', count: 0 }) }), opened({ dependencies: [{ table: 'jobs', column: 'property_id', count: 0 }, { table: 'jobs', column: 'property_id', count: 0 }] })];
  for (const count of [-1, 0.5, '0', null, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) invalid.push(opened({ dependencies: [{ table: 'jobs', column: 'property_id', count }] }));
  for (const dep of [null, [], {}, { table: '', column: 'id', count: 0 }, ...['bad column', 'a,', ',a', 'a,,b', 'a;delete', 'a,(b)', 'a, b'].map(column => ({ table: 'jobs', column, count: 0 }))]) invalid.push(opened({ dependencies: [dep] }));
  for (const data of invalid) {
    const f = fixture({ preview: data });
    await assert.rejects(preview(f.client, 'property', id(1), f.context), /could not be verified/);
    assert.equal(f.calls.rpc.length, 1); assert.deepEqual(f.calls.saved, []);
  }
});
test('invalid kind/ID and protected service cleaner fail before RPC; Seton deletion uses server authority', async () => {
  for (const [kind, target] of [['other', id(1)], ['property', 'bad'], ['cleaner', PROTECTED_SERVICE_CLEANER.toUpperCase()]]) {
    const f = fixture(); await assert.rejects(preview(f.client, kind, target, f.context));
    await assert.rejects(remove(f.client, input({ kind, id: target }), f.context));
    assert.equal(f.calls.rpc.length, 0);
  }
  const f = fixture(); await preview(f.client, 'property', PINNED_SETON_PROPERTY, f.context);
  assert.equal(f.calls.rpc[0].args.p_id, PINNED_SETON_PROPERTY);
});
test('property deletion re-previews, revalidates admin again, sends exact CAS/name args and records only confirmed identity', async () => {
  const f = fixture(); const notice = await remove(f.client, input(), f.context);
  assert.deepEqual(f.calls.events, ['fresh-admin', previewName, 'fresh-admin', deleteName]);
  assert.deepEqual(f.calls.rpc, [{ name: previewName, args: { p_kind: 'property', p_id: id(1) } }, { name: deleteName, args: { p_kind: 'property', p_id: id(1), p_expected: time, p_confirmation: 'Unused Home' } }]);
  assert.deepEqual(f.calls.saved, [id(1)]); assert.match(notice, /permanently deleted/);
});
test('cleaner deletion refreshes the shared account scope and sends only v18 delete fields, never legacy RPC CAS arguments', async () => {
  const f = accountFixture(); const value = await preview(f.client, 'cleaner', id(1), f.context);
  const notice = await remove(f.client, input({ kind: 'cleaner', expectedRevision: value.account.revision }), f.context);
  assert.deepEqual(f.calls.edge, [{ action: 'preview_delete', id: id(1) }, { action: 'preview_delete', id: id(1) }, { action: 'delete', id: id(1) }]);
  assert.deepEqual(f.calls.reads, [id(1), id(1), id(1), id(1)]);
  assert.deepEqual(f.calls.events.slice(6), ['fresh-admin', 'profile', 'fresh-admin', 'preview_delete', 'fresh-admin', 'profile', 'fresh-admin', 'delete']);
  assert.deepEqual(f.calls.rpc, []); assert.deepEqual(f.calls.saved, [id(1)]);
  assert.match(notice, /permanently deleted through shared account management/); assert.match(notice, /files=3; files_left=0; sign_in_removed=true/);
});
test('blocked usage, stale revision and non-exact name never reach delete RPC or reinterpret as archive', async () => {
  const cases = [
    { options: { preview: opened({ can_delete: false, dependencies: [{ table: 'jobs', column: 'property_id', count: 3 }] }) }, changes: {} },
    { options: { preview: opened({ updated_at: '2026-12-06T01:00:00Z' }) }, changes: {} },
    ...['unused home', 'Unused Home ', ' Unused Home', 'Wrong'].map(confirmedName => ({ options: {}, changes: { confirmedName } })),
  ];
  for (const { options, changes } of cases) {
    const f = fixture(options); await assert.rejects(remove(f.client, input(changes), f.context));
    assert.deepEqual(f.calls.rpc.map(call => call.name), [previewName]); assert.deepEqual(f.calls.saved, []);
  }
  for (const changes of [{ expectedUpdatedAt: 'stale' }, { confirmedName: '' }]) {
    const f = fixture(); await assert.rejects(remove(f.client, input(changes), f.context)); assert.equal(f.calls.rpc.length, 0);
  }
});
test('fresh authority failure and aborted sessions block preview or final delete with sanitized auth errors', async () => {
  for (const denyAt of [1, 2]) {
    const f = fixture({ denyAt });
    await assert.rejects(remove(f.client, input(), f.context), error => error.code === 'auth' && !/SECRET/.test(error.message));
    assert.equal(f.calls.rpc.length, denyAt - 1); assert.deepEqual(f.calls.saved, []);
  }
  for (const at of ['before', previewName, deleteName]) {
    const f = fixture({ onRpc(name, _args, controller) { if (name === at) controller.abort(); } });
    if (at === 'before') f.controller.abort();
    await assert.rejects(remove(f.client, input(), f.context), error => error.code === 'auth');
    assert.deepEqual(f.calls.saved, []);
  }
});
test('backend permission failures remain auth failures; network/backend failures are sanitized with no retry', async () => {
  for (const options of [{ previewError: { code: '42501', message: 'SECRET' } }, { deleteError: { code: '42501', message: 'SECRET' } }, { status: 403 }]) {
    const f = fixture(options); await assert.rejects(remove(f.client, input(), f.context), error => error.code === 'auth' && !/SECRET/.test(error.message));
    assert.deepEqual(f.calls.saved, []);
  }
  for (const options of [{ throwAt: 1 }, { throwAt: 2 }, { deleteError: { code: '23503', message: 'SECRET' } }]) {
    const f = fixture(options); await assert.rejects(remove(f.client, input(), f.context), error => !/SECRET/.test(error.message));
    assert.ok(f.calls.rpc.filter(call => call.name === deleteName).length <= 1); assert.deepEqual(f.calls.saved, []);
  }
});
test('malformed, wrong-target or unconfirmed delete receipts cannot produce a fake successful deletion', async () => {
  for (const result of [null, [], {}, { ok: true, kind: 'property', id: id(1), deleted: false }, { ok: true, kind: 'cleaner', id: id(1), deleted: true }, { ok: true, kind: 'property', id: id(2), deleted: true }, { ok: 'true', kind: 'property', id: id(1), deleted: true }]) {
    const f = fixture({ result }); await assert.rejects(remove(f.client, input(), f.context), /not confirmed/);
    assert.equal(f.calls.rpc.filter(call => call.name === deleteName).length, 1); assert.deepEqual(f.calls.saved, []);
  }
});

// Exercise real JSX event handlers with injected React hooks. This is not browser acceptance.
const componentSource = await readFile(join(root, 'src/manager/NativeManagementControls.tsx'), 'utf8');
const { code: componentCode } = await transform(componentSource.replace(/^import[^\n]*\n/gm, '').replace('export function NativeManagementControls', 'function NativeManagementControls'), { loader: 'tsx', jsxFactory: 'h', jsxFragment: 'Fragment' });
function uiFixture(options = {}) {
  const slots = []; let cursor = 0, dirty = true, pending = [], tree;
  const calls = { preview: [], remove: [], confirm: [], saved: [], refresh: 0, alternative: 0 };
  const h = (type, props, ...children) => ({ type, props: { ...props, children } });
  const bindings = {
    h, Fragment: 'fragment',
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial;
      return [slots[index], value => { const next = typeof value === 'function' ? value(slots[index]) : value; if (!Object.is(next, slots[index])) { slots[index] = next; dirty = true; } }];
    },
    useRef(initial) { const index = cursor++; return slots[index] ||= { current: initial }; },
    useEffect(effect, deps) {
      const index = cursor++, previous = slots[index];
      if (!previous || deps.some((dep, i) => !Object.is(dep, previous.deps[i]))) {
        pending.push(() => { previous?.cleanup?.(); slots[index] = { deps, cleanup: effect() }; });
      }
    },
    WarningCircleIcon: () => null,
    window: { confirm(message) { calls.confirm.push(message); return options.confirm !== false; } },
  };
  const Component = new Function(...Object.keys(bindings), `${componentCode}\nreturn NativeDeletionForm;`)(...Object.values(bindings));
  const props = {
    management: {
      async previewDeletion(kind, target) { calls.preview.push({ kind, target }); return options.getPreview ? options.getPreview(kind, target) : { ok: true, value: opened({ kind, id: target, ...options.preview }) }; },
      async deleteEntity(value) { calls.remove.push(value); return options.deleteResult || { ok: true, value: { revision: 2 } }; },
    },
    kind: options.kind || 'property', revision: 1, targets: [{ id: id(1), name: 'Unused Home' }], selectedId: id(1), loading: false, readError: '', locked: false, stale: false,
    async mutate(work) { return await work(); }, onSelect(value) { render({ selectedId: value }); },
    onRefresh() { calls.refresh++; render({ selectedId: '' }); }, onAlternative() { calls.alternative++; },
    onSaving(value) { render({ locked: value }); }, onDeleted(name) { calls.saved.push(name); },
  };
  function render(next = {}) { Object.assign(props, next); cursor = 0; dirty = false; pending = []; tree = Component(props); for (const effect of pending) effect(); return tree; }
  async function settle() { for (let i = 0; i < 16; i++) { if (dirty) render(); await Promise.resolve(); } if (dirty) render(); }
  function nodes(type) {
    const result = [];
    const visit = node => { if (Array.isArray(node)) { node.forEach(visit); return; } if (!node || typeof node !== 'object') return; if (node.type === type) result.push(node); visit(node.props?.children); };
    visit(tree); return result;
  }
  function nodeText(node) { if (Array.isArray(node)) return node.map(nodeText).join(''); if (node == null || typeof node === 'boolean') return ''; if (typeof node !== 'object') return String(node); if (typeof node.type === 'function') return nodeText(node.type(node.props)); return nodeText(node.props.children); }
  const text = () => nodeText(tree);
  function typeName(value) { nodes('input')[0].props.onChange({ target: { value } }); render(); }
  function submit() { nodes('form')[0].props.onSubmit({ preventDefault() {} }); }
  render();
  return { calls, props, render, settle, nodes, text, typeName, submit };
}

test('UI selection only previews, displays property dependencies or shared account blockers and offers explicit archive/deactivate alternatives', async () => {
  for (const kind of ['property', 'cleaner']) {
    const account = kind === 'cleaner' ? accountFixture({ blockers: ['Real work blocks deletion.'], named_elsewhere: 4 }) : null;
    const value = kind === 'cleaner'
      ? await preview(account.client, kind, id(1), account.context)
      : opened({ can_delete: false, dependencies: [{ table: 'jobs', column: 'property_id', count: 4 }] });
    const f = uiFixture({ kind, preview: value });
    await f.settle(); assert.equal(f.calls.preview.length, 1); assert.equal(f.calls.remove.length, 0);
    assert.match(f.text(), /Permanent deletion blocked: Unused Home/);
    if (kind === 'cleaner') { assert.match(f.text(), /Actual shared account counts/); assert.match(f.text(), /named_elsewhere: 4/); assert.match(f.text(), /Real work blocks deletion/); }
    else { assert.match(f.text(), /jobs.property_id: 4/); assert.match(f.text(), /Audit records are retained/); }
    assert.equal(f.nodes('input').length, 0); assert.equal(f.nodes('button')[0].props.disabled, true);
    f.submit(); await f.settle(); assert.equal(f.calls.confirm.length, 0); assert.equal(f.calls.remove.length, 0);
    f.nodes('button')[2].props.onClick(); assert.equal(f.calls.alternative, 1); assert.equal(f.calls.remove.length, 0);
  }
});
test('UI requires exact typed name, explicit irreversible browser confirmation and current revision', async () => {
  const f = uiFixture(); await f.settle();
  f.submit(); assert.equal(f.calls.confirm.length, 0);
  for (const wrong of ['Unused Home ', 'unused home']) { f.typeName(wrong); assert.equal(f.nodes('button')[0].props.disabled, true); f.submit(); }
  f.typeName('Unused Home'); assert.equal(f.nodes('button')[0].props.disabled, false);
  f.submit(); f.submit(); await f.settle();
  assert.equal(f.calls.confirm.length, 1); assert.match(f.calls.confirm[0], /irreversible/); assert.match(f.calls.confirm[0], /Unused Home/);
  assert.deepEqual(f.calls.remove, [input()]); assert.deepEqual(f.calls.saved, ['Unused Home']);
  const cancelled = uiFixture({ confirm: false }); await cancelled.settle(); cancelled.typeName('Unused Home'); cancelled.submit(); await cancelled.settle(); assert.equal(cancelled.calls.remove.length, 0);
});
test('UI invalidates typed confirmation on snapshot refresh, target change or stale status', async () => {
  for (const update of [{ revision: 2 }, { selectedId: id(2) }, { stale: true }]) {
    const f = uiFixture(); await f.settle(); f.typeName('Unused Home'); f.render(update);
    assert.equal(f.nodes('button')[0].props.disabled, true); f.submit(); await f.settle();
    assert.equal(f.calls.remove.length, 0); assert.equal(f.calls.confirm.length, 0);
    if (f.nodes('input')[0]) assert.equal(f.nodes('input')[0].props.value, '');
  }
});
test('late previews never enable deletion for the wrong target or refreshed snapshot', async () => {
  const pending = [];
  const f = uiFixture({ getPreview(kind, target) { return new Promise(resolve => pending.push(() => resolve({ ok: true, value: opened({ kind, id: target }) }))); } });
  f.render({ selectedId: id(2), revision: 2 });
  pending[0](); await f.settle(); assert.equal(f.nodes('button')[0].props.disabled, true); assert.equal(f.nodes('input').length, 0);
  pending[1](); await f.settle(); assert.match(f.text(), new RegExp(id(2))); assert.equal(f.nodes('input')[0].props.value, '');
});
test('UI blocks unconfirmed mutation retries until an explicit records/check refresh', async () => {
  const f = uiFixture({ deleteResult: { ok: false, code: 'storage', error: 'Deletion was not confirmed.' } });
  await f.settle(); f.typeName('Unused Home'); f.submit(); await f.settle();
  assert.equal(f.calls.remove.length, 1); assert.equal(f.nodes('button')[0].props.disabled, true); assert.match(f.text(), /No automatic retry/);
  f.render({ revision: 2 }); await f.settle(); f.submit(); await f.settle();
  assert.equal(f.calls.remove.length, 1); assert.equal(f.calls.saved.length, 0); assert.match(f.text(), /Refresh current records/);
  f.nodes('button')[1].props.onClick(); await f.settle(); assert.equal(f.calls.refresh, 1); assert.equal(f.props.selectedId, '');
});
test('delete target lists do not use the pinned-property archive/edit exclusion and preserve existing dirty guards', () => {
  assert.match(componentSource, /kind="property"[^\n]*targets=\{states\}/);
  assert.match(componentSource, /kind="cleaner"[^\n]*targets=\{people\}/);
  const deletionSource = componentSource.slice(componentSource.indexOf('function NativeDeletionForm'), componentSource.indexOf('function CleanerControls'));
  assert.doesNotMatch(deletionSource, /PINNED_SETON_PROPERTY|\.trim\(\) !== preview.name/);
  assert.match(componentSource, /useDirty\(dirty, onDirtyChange\)/);
  assert.match(componentSource, /Discard this property form/);
  assert.doesNotMatch(componentSource, /localStorage|sessionStorage|console\.|clipboard/);
});
