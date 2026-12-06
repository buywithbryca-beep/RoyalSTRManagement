import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = await readFile(join(root, 'src/manager/NativePropertyConfiguration.tsx'), 'utf8');
const temp = await mkdtemp(join(tmpdir(), 'native-property-cover-ui-'));
after(() => rm(temp, { recursive: true, force: true }));
const key = 'royalclean.native-property-cover-ui';
const runtime = {};
globalThis[Symbol.for(key)] = runtime;
after(() => { delete globalThis[Symbol.for(key)]; });
const { build } = createRequire(join(root, 'package.json'))('esbuild');
// Virtual services make this a UI-only test: no SDK, network, browser or storage calls.
await build({
  entryPoints: [join(root, 'src/manager/NativePropertyConfiguration.tsx')],
  outfile: join(temp, 'component.mjs'), bundle: true, platform: 'node', format: 'esm', logLevel: 'silent',
  plugins: [{ name: 'mock-component-dependencies', setup(build) {
    build.onResolve({ filter: /^(react(?:\/jsx-runtime)?|@phosphor-icons\/react|\.\/nativePropertyCover|\.\/nativePropertyConfiguration\.ts|.*\.css)$/ }, args => ({ path: args.path, namespace: 'mock' }));
    build.onLoad({ filter: /.*/, namespace: 'mock' }, ({ path }) => {
      const active = `globalThis[Symbol.for(${JSON.stringify(key)})]`;
      let contents;
      if (path === 'react') contents = `export const useState = (...a) => ${active}.active.useState(...a); export const useRef = (...a) => ${active}.active.useRef(...a); export const useEffect = (...a) => ${active}.active.useEffect(...a);`;
      else if (path === 'react/jsx-runtime') contents = 'export const Fragment = Symbol.for("fragment"); export const jsx = (type, props, key) => ({ type, props: props ?? {}, key }); export const jsxs = jsx;';
      else if (path === '@phosphor-icons/react') contents = 'export const PlusIcon = () => null; export const WarningCircleIcon = () => null;';
      else if (path === './nativePropertyCover') contents = `export const readNativePropertyCover = (...a) => ${active}.services.readCover(...a); export const saveNativePropertyCover = (...a) => ${active}.services.saveCover(...a);`;
      else if (path === './nativePropertyConfiguration.ts') contents = `export const readNativePropertyConfiguration = (...a) => ${active}.services.readConfiguration(...a); export const changeNativePropertyConfiguration = (...a) => ${active}.services.changeConfiguration(...a);`;
      else contents = '';
      return { contents, loader: 'js' };
    });
  } }],
});
const { NativePropertyConfiguration } = await import(pathToFileURL(join(temp, 'component.mjs')));
const propertyId = '00000000-0000-4000-8000-000000000001';
const secondId = '00000000-0000-4000-8000-000000000002';
const cover = (id = propertyId) => ({ id, name: 'Seton Social', updatedAt: 'opened-version', photoPath: null });
const configuration = (id = propertyId, revision = 1) => ({
  property: { id, name: 'Seton Social', address: '', rs_property_id: null, default_template_id: 'shared-template', updated_at: `version-${revision}` },
  templateEditable: false, templateNotice: 'Shared global template is read-only.',
  sections: [], items: [], supplies: [], references: [], rooms: [], mappings: [], homes: [],
});
const photo = (name = 'front.webp', type = 'image/webp', size = 100) => ({ name, type, size });
const deferred = () => { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; };
function nodes(tree) {
  if (tree === null || tree === undefined || typeof tree === 'boolean') return [];
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  if (typeof tree !== 'object') return [];
  return [tree, ...nodes(tree.props?.children)];
}
function text(tree) {
  if (tree === null || tree === undefined || typeof tree === 'boolean') return '';
  if (Array.isArray(tree)) return tree.map(text).join('');
  return typeof tree === 'object' ? text(tree.props?.children) : String(tree);
}
class Harness {
  constructor(options = {}) {
    this.slots = []; this.cursor = 0; this.effects = []; this.needsRender = true;
    this.calls = { read: [], coverRead: [], save: [], change: [], saved: 0, dirty: [], created: [], revoked: [], confirms: [] };
    this.listeners = new Map(); this.confirm = true;
    this.original = { window: globalThis.window, create: URL.createObjectURL, revoke: URL.revokeObjectURL };
    globalThis.window = {
      addEventListener: (name, callback) => this.listeners.set(name, callback),
      removeEventListener: (name, callback) => { if (this.listeners.get(name) === callback) this.listeners.delete(name); },
      confirm: message => { this.calls.confirms.push(message); return this.confirm; },
    };
    URL.createObjectURL = file => { const url = `blob:test-${this.calls.created.length}`; this.calls.created.push({ file, url }); return url; };
    URL.revokeObjectURL = url => this.calls.revoked.push(url);
    this.services = {
      readConfiguration: async (client, id) => { this.calls.read.push({ client, id }); return configuration(id, this.calls.read.length); },
      readCover: async (client, id) => { this.calls.coverRead.push({ client, id }); return options.readCover ? options.readCover(client, id) : cover(id); },
      saveCover: async (...args) => { this.calls.save.push(args); return options.saveCover ? options.saveCover(...args) : 'Property photo saved and read back.'; },
      changeConfiguration: async (...args) => { this.calls.change.push(args); return 'Configuration saved.'; },
    };
    this.props = { client: { mocked: true }, propertyId, onSaved: () => this.calls.saved++, onDirtyChange: value => this.calls.dirty.push(value) };
  }
  useState(initial) {
    const index = this.cursor++;
    if (!this.slots[index]) this.slots[index] = { value: typeof initial === 'function' ? initial() : initial };
    return [this.slots[index].value, value => {
      const next = typeof value === 'function' ? value(this.slots[index].value) : value;
      if (!Object.is(next, this.slots[index].value)) { this.slots[index].value = next; this.needsRender = true; }
    }];
  }
  useRef(initial) {
    const index = this.cursor++;
    if (!this.slots[index]) this.slots[index] = { current: initial };
    return this.slots[index];
  }
  useEffect(effect, deps) {
    const index = this.cursor++;
    const previous = this.slots[index];
    if (!previous || deps.some((value, i) => !Object.is(value, previous.deps[i]))) {
      this.slots[index] = { deps, cleanup: previous?.cleanup };
      this.effects.push(() => { this.slots[index].cleanup?.(); this.slots[index].cleanup = effect(); });
    }
  }
  render() {
    runtime.active = this; runtime.services = this.services;
    this.cursor = 0; this.needsRender = false;
    this.tree = NativePropertyConfiguration(this.props);
    for (const effect of this.effects.splice(0)) effect();
  }
  async settle() {
    for (let i = 0; i < 16; i++) { if (this.needsRender) this.render(); await Promise.resolve(); }
    assert.equal(this.needsRender, false, 'mock component settled');
  }
  all(type) { return nodes(this.tree).filter(node => node.type === type); }
  button(label) { const node = this.all('button').find(node => text(node) === label); assert.ok(node, `Button: ${label}`); return node; }
  async click(label) { const button = this.button(label); assert.ok(!button.props.disabled, `${label} enabled`); button.props.onClick(); await this.settle(); }
  async choose(file) { const input = this.all('input').find(node => node.props.type === 'file'); assert.ok(input); input.props.onChange({ target: { files: file ? [file] : [] } }); await this.settle(); }
  async submit() { const form = this.all('form')[0]; assert.ok(form); form.props.onSubmit({ preventDefault() {} }); await this.settle(); }
  requestId() { return text(this.tree).match(/Request ID: ([0-9a-f-]{36})\./)?.[1]; }
  async ready() { await this.settle(); return this; }
  close() {
    for (const slot of this.slots) slot?.cleanup?.();
    if (this.original.window === undefined) delete globalThis.window; else globalThis.window = this.original.window;
    URL.createObjectURL = this.original.create; URL.revokeObjectURL = this.original.revoke;
  }
}
async function fixture(t, options) { const h = new Harness(options); t.after(() => h.close()); return h.ready(); }

test('top property-photo anchor is visible for Seton and a shared template, with no automatic cover read or upload', async t => {
  const h = await fixture(t);
  const block = nodes(h.tree).find(node => node.props.id === 'native-property-photo');
  assert.ok(block); assert.match(text(block), /Property photo/);
  assert.ok(source.indexOf('id="native-property-photo"') < source.indexOf('<h3>Master Home link recovery</h3>'));
  assert.equal(h.button('Add or change property photo').props.disabled, false);
  assert.equal(h.calls.coverRead.length, 0); assert.equal(h.calls.save.length, 0);
  assert.equal(h.all('input').filter(node => node.props.type === 'file').length, 0);
});

test('choose, thumbnail and filename are local until explicit save; save uses opened metadata and stable request ID then refreshes dashboard/configuration', async t => {
  const opened = cover(); const h = await fixture(t, { readCover: async () => opened });
  await h.click('Add or change property photo');
  assert.equal(h.calls.coverRead.length, 1); assert.equal(h.calls.coverRead[0].id, propertyId);
  assert.equal(h.button('Save property photo').props.disabled, true);
  const request = h.requestId(); assert.ok(request);
  const file = photo('Seton front.webp'); await h.choose(file);
  assert.match(text(h.tree), /Seton front.webp.*Not uploaded yet/);
  assert.equal(h.all('img')[0].props.src, 'blob:test-0');
  assert.equal(h.calls.save.length, 0); assert.equal(h.calls.change.length, 0);
  assert.equal(h.requestId(), request); assert.equal(h.button('Save property photo').props.disabled, false);
  await h.submit();
  assert.deepEqual(h.calls.save[0], [h.props.client, opened, request, file]);
  assert.equal(h.calls.change.length, 0); assert.equal(h.calls.saved, 1);
  assert.equal(h.calls.read.length, 2); assert.equal(h.slots[0].value.property.updated_at, 'version-2');
  assert.deepEqual(h.calls.revoked, ['blob:test-0']); assert.equal(h.all('form').length, 0);
});

test('picker and validation accept only nonempty JPEG/PNG/WebP up to 10 MB, never video/SVG/URL', async t => {
  const h = await fixture(t); await h.click('Add or change property photo');
  const picker = h.all('input').find(node => node.props.type === 'file');
  assert.equal(picker.props.accept, 'image/jpeg,image/png,image/webp');
  assert.equal(picker.props.multiple, undefined);
  for (const file of [photo('clip.mp4', 'video/mp4'), photo('drawing.svg', 'image/svg+xml'), photo('url', 'text/uri-list'), photo('huge.jpg', 'image/jpeg', 10 * 1024 * 1024 + 1), photo('empty.png', 'image/png', 0)]) {
    await h.choose(file); assert.equal(h.button('Save property photo').props.disabled, true);
    await h.submit(); assert.equal(h.calls.save.length, 0); assert.equal(h.all('img').length, 0);
  }
  for (const type of ['image/jpeg', 'image/png', 'image/webp']) {
    await h.choose(photo('valid', type, 10 * 1024 * 1024));
    assert.equal(h.button('Save property photo').props.disabled, false);
  }
  assert.equal(h.calls.save.length, 0);
});

test('object URLs are revoked on file replacement, close and unmount; new opens keep no old file', async t => {
  const h = await fixture(t); await h.click('Add or change property photo');
  await h.choose(photo('one.jpg', 'image/jpeg')); await h.choose(photo('two.png', 'image/png'));
  assert.deepEqual(h.calls.revoked, ['blob:test-0']);
  await h.click('Close form'); assert.deepEqual(h.calls.revoked, ['blob:test-0', 'blob:test-1']);
  await h.click('Add or change property photo');
  assert.equal(h.button('Save property photo').props.disabled, true); assert.equal(h.all('img').length, 0);
  await h.choose(photo());
  h.close(); h.close = () => {};
  assert.deepEqual(h.calls.revoked, ['blob:test-0', 'blob:test-1', 'blob:test-2']);
});

test('refusing to discard a supply draft starts no cover read and refresh preserves it too', async t => {
  const h = await fixture(t); await h.click('Add supply');
  const input = h.all('input').find(node => node.props.type !== 'number');
  input.props.onChange({ target: { value: 'Keep my draft soap' } }); await h.settle();
  const request = h.requestId(); h.confirm = false;
  await h.click('Add or change property photo'); await h.click('Refresh configuration');
  assert.equal(h.calls.coverRead.length, 0); assert.equal(h.calls.read.length, 1);
  assert.equal(h.requestId(), request);
  assert.ok(h.all('input').some(node => node.props.value === 'Keep my draft soap'));
  h.confirm = true; await h.submit();
  assert.equal(h.calls.change.length, 1); assert.equal(h.calls.change[0][2].kind, 'supply');
  assert.equal(h.calls.save.length, 0);
});

test('out-of-order cover reads cannot populate a closed or newer editor', async t => {
  const first = deferred(), second = deferred(); let reads = 0;
  const h = await fixture(t, { readCover: () => (++reads === 1 ? first.promise : second.promise) });
  await h.click('Add or change property photo'); const oldRequest = h.requestId();
  assert.equal(h.all('input').length, 0);
  await h.click('Close form'); await h.click('Add or change property photo'); const request = h.requestId();
  assert.notEqual(request, oldRequest);
  first.resolve({ ...cover(), name: 'Obsolete cover' }); await h.settle();
  assert.doesNotMatch(text(h.tree), /Obsolete cover/); assert.equal(h.all('input').length, 0);
  second.resolve({ ...cover(), name: 'Fresh property' }); await h.settle();
  assert.match(text(h.tree), /Fresh property/); assert.equal(h.all('input').length, 1);
  assert.equal(h.requestId(), request); assert.equal(h.calls.save.length, 0);
});

test('late read failure cannot replace another draft, and property changes invalidate pending cover reads', async t => {
  const pending = deferred(); const h = await fixture(t, { readCover: () => pending.promise });
  await h.click('Add or change property photo'); await h.click('Add supply');
  const request = h.requestId(); pending.reject(Error('Obsolete read failed')); await h.settle();
  assert.doesNotMatch(text(h.tree), /Obsolete read failed/); assert.equal(h.requestId(), request);
  const pendingOther = deferred(); h.services.readCover = () => pendingOther.promise;
  await h.click('Add or change property photo');
  h.props = { ...h.props, propertyId: secondId }; h.needsRender = true; await h.settle();
  pendingOther.resolve(cover(propertyId)); await h.settle();
  assert.equal(h.all('form').length, 0); assert.equal(h.calls.save.length, 0);
  assert.equal(h.calls.read.at(-1).id, secondId);
});

test('busy/uncertain save retains request and file, blocks duplicates, and remains covered by dirty/unload guards', async t => {
  const pending = deferred(); const h = await fixture(t, { saveCover: () => pending.promise });
  await h.click('Add or change property photo'); const file = photo(); await h.choose(file);
  const request = h.requestId(); assert.equal(h.calls.dirty.at(-1), true);
  const event = { prevented: false, preventDefault() { this.prevented = true; } };
  h.listeners.get('beforeunload')(event); assert.equal(event.prevented, true); assert.equal(event.returnValue, '');
  await h.submit(); await h.submit(); assert.equal(h.calls.save.length, 1);
  assert.equal(h.button('Verifying native save…').props.disabled, true);
  assert.equal(h.button('Close form').props.disabled, true);
  pending.reject(Error('Uncertain photo save; retain request ID.')); await h.settle();
  assert.equal(h.requestId(), request); assert.match(text(h.tree), /front.webp/);
  assert.equal(h.button('Save property photo').props.disabled, true);
  assert.equal(h.button('Add or change property photo').props.disabled, true);
  await h.submit(); assert.equal(h.calls.save.length, 1); assert.equal(h.calls.saved, 0);
  h.confirm = false; await h.click('Refresh before another action'); assert.equal(h.requestId(), request);
  h.confirm = true; await h.click('Refresh before another action');
  assert.equal(h.all('form').length, 0); assert.equal(h.calls.dirty.at(-1), false);
});

test('fresh read failures or mismatched property metadata cannot enable file selection/save and can be closed', async t => {
  let count = 0;
  const h = await fixture(t, { readCover: async () => { if (++count === 1) throw Error('Admin check failed'); return cover(secondId); } });
  await h.click('Add or change property photo'); assert.match(text(h.tree), /Admin check failed/);
  assert.equal(h.all('input').length, 0); assert.equal(h.button('Save property photo').props.disabled, true);
  await h.click('Close form'); await h.click('Add or change property photo');
  assert.match(text(h.tree), /did not match this property/); assert.equal(h.all('input').length, 0);
  await h.submit(); assert.equal(h.calls.save.length, 0);
});

test('cover UI delegates all writes, retains existing room/reference controls and never persists preview URLs', () => {
  assert.match(source, /saveNativePropertyCover\(client, form\.cover!, form\.id, form\.file!\)/);
  assert.match(source, /changeNativePropertyConfiguration\(client, state, change!\)/);
  assert.match(source, /readNativePropertyConfiguration\(client, propertyId\)/);
  assert.match(source, /Upload private reference/); assert.match(source, /Map physical room/);
  assert.match(source, /Master Home link recovery/); assert.match(source, /Supplies to count/);
  assert.doesNotMatch(source, /\.from\(|\.rpc\(|localStorage|sessionStorage|createSignedUrl|getPublicUrl|service_role|SUPABASE_SECRET/);
});
