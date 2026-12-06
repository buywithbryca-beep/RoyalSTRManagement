// Offline injected SDK/component tests. No live requests or real properties are changed.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const root = fileURLToPath(new URL('../', import.meta.url));
const temp = await mkdtemp(join(tmpdir(), 'manual-property-delete-'));
after(() => rm(temp, { recursive: true, force: true }));
const { build, transform } = createRequire(join(root, 'package.json'))('esbuild');
await build({ entryPoints: [join(root, 'src/manager/nativeManagement.ts')], outfile: join(temp, 'service.mjs'), bundle: true, platform: 'node', format: 'esm', logLevel: 'silent' });
const { readNativeDeletionPreview, deleteNativeEntity } = await import(pathToFileURL(join(temp, 'service.mjs')));
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const time = '2026-12-06T00:00:00.123456+00:00';
const revision = 'a'.repeat(32);
const scope = () => ['public.rs_properties', 'public.properties', 'public.templates', 'public.template_sections', 'public.template_items'].map((table, index) => ({ table, count: 1, ids: [id(index + 1)] }));
const opened = (extra = {}) => ({ kind: 'manual_property', id: id(1), name: 'Manual Home', updated_at: time, revision, can_delete: true, dependencies: [], warnings: ['Provider identities and history are protected.'], scope: scope(), ...extra });
const input = (extra = {}) => ({ kind: 'manual_property', id: id(1), expectedUpdatedAt: time, expectedRevision: revision, confirmedName: 'Manual Home', ...extra });
function fixture(options = {}) {
  const calls = { auth: 0, rpc: [], saved: [] };
  const controller = new AbortController();
  const context = { signal: controller.signal, async beforeWrite() { calls.auth++; }, async run(work) { return await work; }, saved(value) { calls.saved.push(value); } };
  const client = {
    from() { assert.fail('Deletion never writes tables directly'); },
    rpc(name, args) {
      assert.ok(calls.auth > calls.rpc.length);
      return { abortSignal(signal) {
        assert.equal(signal, context.signal); calls.rpc.push({ name, args });
        return Promise.resolve({ error: null, data: name.endsWith('_preview') ? (options.preview || opened()) :
          options.receipt || { ok: true, kind: 'manual_property', id: id(1), deleted: true, revision, scope: scope().map(({ table, ids, count }) => ({ count, ids, table })) } });
      } };
    },
  };
  return { client, context, calls };
}

test('manual preview identifies the canonical master and exact linked setup IDs', async () => {
  const f = fixture(); assert.deepEqual(await readNativeDeletionPreview(f.client, 'manual_property', id(1), f.context), opened());
  assert.deepEqual(f.calls.rpc, [{ name: 'tenouttaten_management_delete_preview', args: { p_kind: 'manual_property', p_id: id(1) } }]);
  assert.deepEqual(f.calls.saved, []);
});
test('manual preview fails closed on missing/malformed revision, scope, master identity or unknown deletion tables', async () => {
  const invalid = [opened({ revision: undefined }), opened({ revision: 'x'.repeat(32) }), opened({ scope: undefined }), opened({ scope: [] }),
    opened({ scope: scope().map((entry, i) => i ? entry : { ...entry, ids: [id(9)] }) }),
    opened({ scope: scope().map((entry, i) => i ? entry : { ...entry, count: 2 }) }),
    opened({ scope: scope().map((entry, i) => i ? entry : { ...entry, ids: ['not-an-id'] }) }),
    opened({ scope: scope().map((entry, i) => i ? entry : { ...entry, table: 'public.jobs' }) }),
    opened({ scope: scope().map((entry, i) => i ? entry : scope()[1]) })];
  for (const value of invalid) {
    const f = fixture({ preview: value }); await assert.rejects(readNativeDeletionPreview(f.client, 'manual_property', id(1), f.context), /could not be verified/);
    assert.equal(f.calls.rpc.length, 1);
  }
});
test('manual deletion re-previews, sends mandatory exact-scope CAS, accepts JSONB key ordering and refreshes through saved context', async () => {
  const f = fixture(); const notice = await deleteNativeEntity(f.client, input(), f.context);
  assert.deepEqual(f.calls.rpc.map(call => call.name), ['tenouttaten_management_delete_preview', 'tenouttaten_management_delete']);
  assert.deepEqual(f.calls.rpc[1].args, { p_kind: 'manual_property', p_id: id(1), p_expected: time, p_confirmation: 'Manual Home', p_revision: revision });
  assert.deepEqual(f.calls.saved, [id(1)]); assert.match(notice, /shared RoyalSTR master directory/); assert.doesNotMatch(notice, /master home was retained/);
});
test('missing or stale scope revision and source/history blockers never reach manual mutation', async () => {
  for (const expectedRevision of [undefined, 'bad']) {
    const f = fixture(); await assert.rejects(deleteNativeEntity(f.client, input({ expectedRevision }), f.context)); assert.equal(f.calls.rpc.length, 0);
  }
  for (const value of [opened({ revision: 'b'.repeat(32) }), opened({ can_delete: false, dependencies: [{ table: 'public.audit_log', column: 'provider_history', count: 2 }] })]) {
    const f = fixture({ preview: value }); await assert.rejects(deleteNativeEntity(f.client, input(), f.context));
    assert.equal(f.calls.rpc.length, 1); assert.deepEqual(f.calls.saved, []);
  }
});
test('manual success requires the server to confirm the exact master, revision and every scope ID', async () => {
  const receipt = { ok: true, deleted: true, kind: 'manual_property', id: id(1), revision, scope: scope() };
  for (const value of [{ ...receipt, revision: 'b'.repeat(32) }, { ...receipt, scope: [] }, { ...receipt, scope: scope().map(entry => ({ ...entry, ids: [id(9)] })) }, { ...receipt, kind: 'property' }]) {
    const f = fixture({ receipt: value }); await assert.rejects(deleteNativeEntity(f.client, input(), f.context), /not confirmed/); assert.deepEqual(f.calls.saved, []);
  }
});

const componentSource = await readFile(join(root, 'src/manager/NativeManagementControls.tsx'), 'utf8');
const { code } = await transform(componentSource.replace(/^import[^\n]*\n/gm, '').replace('export function NativeManagementControls', 'function NativeManagementControls'), { loader: 'tsx', jsxFactory: 'h', jsxFragment: 'Fragment' });
function uiFixture() {
  const slots = []; let cursor = 0, dirty = true, pending = [], tree;
  const calls = { preview: [], remove: [], confirmation: [] };
  const bindings = {
    h: (type, props, ...children) => ({ type, props: { ...props, children } }), Fragment: 'fragment',
    useState(initial) { const index = cursor++; if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial; return [slots[index], value => { const next = typeof value === 'function' ? value(slots[index]) : value; if (!Object.is(next, slots[index])) { slots[index] = next; dirty = true; } }]; },
    useRef(initial) { const index = cursor++; return slots[index] ||= { current: initial }; },
    useEffect(effect, deps) { const index = cursor++, previous = slots[index]; if (!previous || deps.some((dep, i) => !Object.is(dep, previous.deps[i]))) pending.push(() => { previous?.cleanup?.(); slots[index] = { deps, cleanup: effect() }; }); },
    WarningCircleIcon: () => null, window: { confirm(value) { calls.confirmation.push(value); return true; } },
  };
  const Component = new Function(...Object.keys(bindings), `${code}\nreturn NativeDeletionForm;`)(...Object.values(bindings));
  const props = { kind: 'manual_property', revision: 1, targets: [{ id: id(1), name: 'Manual Home' }], selectedId: id(1), loading: false, readError: '', locked: false, stale: false,
    management: { async previewDeletion(kind, target) { calls.preview.push({ kind, target }); return { ok: true, value: opened() }; }, async deleteEntity(value) { calls.remove.push(value); return { ok: true, value: { revision: 2 } }; } },
    async mutate(work) { return await work(); }, onSelect() {}, onRefresh() {}, onAlternative() {}, onSaving(value) { render({ locked: value }); }, onDeleted() {},
  };
  function render(next = {}) { Object.assign(props, next); cursor = 0; dirty = false; pending = []; tree = Component(props); for (const effect of pending) effect(); }
  function nodes(type) { const result = []; const visit = node => { if (Array.isArray(node)) return node.forEach(visit); if (!node || typeof node !== 'object') return; if (node.type === type) result.push(node); visit(node.props.children); }; visit(tree); return result; }
  function text(node = tree) { if (Array.isArray(node)) return node.map(value => text(value)).join(''); if (node == null || typeof node === 'boolean') return ''; if (typeof node !== 'object') return String(node); return text(node.props.children); }
  async function settle() { for (let i = 0; i < 16; i++) { if (dirty) render(); await Promise.resolve(); } if (dirty) render(); }
  render(); return { calls, nodes, text, settle, render, type(value) { nodes('input')[0].props.onChange({ target: { value } }); render(); }, submit() { nodes('form')[0].props.onSubmit({ preventDefault() {} }); } };
}
test('manual UI displays canonical deletion scope and requires typed name plus explicit master-deletion confirmation', async () => {
  const f = uiFixture(); await f.settle();
  assert.match(f.text(), /Exact deletion scope/); assert.match(f.text(), /public.rs_properties: 1/); assert.match(f.text(), /Airbnb and Hospitable/);
  assert.equal(f.nodes('button')[0].props.disabled, true); f.submit(); assert.equal(f.calls.confirmation.length, 0);
  f.type('Manual Home'); f.submit(); await f.settle();
  assert.deepEqual(f.calls.remove, [input()]); assert.match(f.calls.confirmation[0], /MASTER HOME WILL BE DELETED/); assert.match(f.calls.confirmation[0], /public.template_items: 1/); assert.match(f.calls.confirmation[0], new RegExp(revision));
});
test('manual selector is in existing Homes controls and uses all master homes rather than only native/unlinked cleaning configurations', () => {
  assert.match(componentSource, /open\('delete_manual'\).*Delete manual property/);
  assert.match(componentSource, /editing === 'add' \|\| editing === 'delete_manual' \|\| editing === 'create_master' \|\| editing === 'edit_master' \? management.getMasterHomes\(\)/);
  assert.match(componentSource, /kind="manual_property"[^\n]*targets=\{homes\}/);
  assert.match(componentSource, /kind="property"[^\n]*targets=\{states\}/);
  assert.match(componentSource, /kind="cleaner"[^\n]*targets=\{people\}/);
});
