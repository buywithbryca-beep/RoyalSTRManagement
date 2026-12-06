import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const temp = await mkdtemp(join(tmpdir(), 'native-property-config-'));
after(() => rm(temp, { recursive: true, force: true }));
const { build } = createRequire(join(root, 'package.json'))('esbuild');
await build({ entryPoints: [join(root, 'src/manager/nativePropertyConfiguration.ts')], outfile: join(temp, 'service.mjs'), bundle: true, platform: 'node', format: 'esm', logLevel: 'silent' });
const { readNativePropertyConfiguration: read, changeNativePropertyConfiguration: change, nativeReferencePath } = await import(pathToFileURL(join(temp, 'service.mjs')));
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const propertyId = id(1), templateId = id(2), sectionId = id(3), adminId = id(99), homeId = id(7);
function fixture(options = {}) {
  const tables = {
    properties: [{ id: propertyId, name: 'Test home', default_template_id: templateId, archived_at: null, updated_at: '2026-12-06T00:00:00Z', rs_property_id: homeId }],
    profiles: [{ id: adminId, full_name: 'Admin', role: options.role ?? 'admin', active: options.active ?? true, must_change_password: false, is_test: false }],
    templates: [{ id: templateId, property_id: options.global ? null : propertyId, kind: 'cleaning', archived_at: null }],
    template_sections: [{ id: sectionId, template_id: templateId, position: 1, title: 'Kitchen', instructions: null, mandatory: true, allow_na: false }],
    template_items: [{ id: id(4), section_id: sectionId, position: 1, kind: 'check', label: 'Clean surfaces', required: true, allow_gallery: false }],
    supply_items: [{ id: id(5), property_id: propertyId, name: 'Soap', par: 2, position: 1 }],
    reference_photos: [{ id: id(6), section_id: sectionId, property_id: propertyId, storage_path: `${propertyId}/${id(6)}.webp`, caption: 'Counter', position: 1, media_kind: 'photo' }],
    rs_rooms: [{ id: id(8), property_id: homeId, floor: 'Main', name: 'Kitchen', sort: 1 }],
    cleaning_section_rooms: [], job_sections: [], supply_counts: [],
  };
  const calls = { writes: [], reads: [], rpc: [], uploads: [], auth: 0 };
  class Query {
    constructor(table) { this.table = table; this.filters = []; this.start = 0; this.end = Infinity; this.one = false; this.action = null; }
    select(columns, config = {}) { assert.ok(!columns.includes('*')); this.columns = columns.split(','); this.config = config; return this; }
    eq(key, value) { this.filters.push(row => row[key] === value); return this; }
    neq(key, value) { this.filters.push(row => row[key] !== value); return this; }
    is(key, value) { return this.eq(key, value); }
    in(key, values) { this.filters.push(row => values.includes(row[key])); return this; }
    or(expression) { const value = expression.split('.eq.')[1]; this.filters.push(row => row.property_id === null || row.property_id === value); return this; }
    order() { return this; }
    range(start, end) { this.start = start; this.end = end; return this; }
    limit(count) { this.end = count - 1; return this; }
    maybeSingle() { this.one = true; return this; }
    single() { this.one = true; return this; }
    insert(value) { this.action = 'insert'; this.value = value; return this; }
    update(value) { this.action = 'update'; this.value = value; return this; }
    delete() { this.action = 'delete'; return this; }
    async result() {
      const source = tables[this.table]; assert.ok(source, this.table);
      let matched = source.filter(row => this.filters.every(filter => filter(row)));
      if (this.action) {
        calls.writes.push({ table: this.table, action: this.action, value: this.value, matched: matched.map(row => row.id) });
        if (options.writeDenied) return { data: null, error: { code: '42501' } };
        if (options.zeroMatch && this.action !== 'insert') matched = [];
        if (this.action === 'insert') { if (source.some(row => row.id === this.value.id)) return { data: null, error: { code: '23505' } }; matched = [{ ...this.value }]; source.push(...matched); }
        if (this.action === 'update') matched.forEach(row => Object.assign(row, this.value));
        if (this.action === 'delete') tables[this.table] = source.filter(row => !matched.includes(row));
      } else calls.reads.push({ table: this.table, columns: this.columns, bounded: this.end !== Infinity || this.one });
      const count = matched.length;
      let page = matched.slice(this.start, this.end + 1);
      if (options.cap && !this.action && this.table === 'template_sections') page = [];
      page = page.map(row => Object.fromEntries(this.columns.map(column => [column, row[column]])));
      return { data: this.config?.head ? null : this.one ? page[0] ?? null : page, count: options.missingCount ? null : count, error: null };
    }
    then(resolve, reject) { return this.result().then(resolve, reject); }
  }
  const client = {
    auth: { async getUser() { calls.auth++; return options.denyAuthAt && calls.auth >= options.denyAuthAt ? { data: { user: null }, error: {} } : { data: { user: { id: adminId } }, error: null }; } },
    from(table) { return new Query(table); },
    rpc(name, args) {
      if (name === 'is_admin') return Promise.resolve({ data: options.adminCheck !== false, error: null });
      return { async then(resolve, reject) {
        calls.rpc.push({ name, args });
        if (options.rpcDenied) return resolve({ data: null, error: { code: '42501' } });
        if (name === 'rs_save_room') { tables.rs_rooms.push({ id: args.p_id, property_id: args.p_property, floor: args.p_floor, name: args.p_name, sort: args.p_sort }); return resolve({ data: args.p_id, error: null }); }
        if (name === 'rs_map_section_room') { tables.cleaning_section_rooms.push({ property_id: args.p_property, template_section_id: args.p_section, rs_room_id: args.p_room, verified_by: adminId, verified_at: 'now' }); return resolve({ data: null, error: null }); }
        return reject(Error(name));
      } };
    },
    storage: { from(bucket) { assert.equal(bucket, 'reference-photos'); return { async upload(path, file, config) { calls.uploads.push({ path, file, config, auth: calls.auth }); return { data: { path }, error: null }; }, remove() { throw Error('Stored file deletion forbidden'); } }; } },
  };
  return { client, calls, tables };
}
const sectionChange = state => ({ kind: 'section', id: sectionId, expected: { ...state.sections[0] }, title: 'Updated kitchen', instructions: 'Use a soft cloth', mandatory: true, allow_na: false });
test('bounded explicit native reads and no writes on load', async () => {
  const f = fixture(); const state = await read(f.client, propertyId);
  assert.equal(state.templateEditable, true); assert.equal(state.sections.length, 1);
  assert.equal(f.calls.writes.length, 0); assert.equal(f.calls.rpc.length, 0); assert.equal(f.calls.uploads.length, 0);
  assert.ok(f.calls.reads.every(call => call.bounded));
});
test('rejects inactive, cleaner, unconfirmed admin and capped reads without any write', async () => {
  for (const options of [{ active: false }, { role: 'cleaner' }, { adminCheck: false }, { cap: true }, { missingCount: true }]) {
    const f = fixture(options); await assert.rejects(read(f.client, propertyId)); assert.equal(f.calls.writes.length, 0);
  }
});
test('section edit uses native configuration only, checks current admin again and preserves job snapshots', async () => {
  const f = fixture(); const state = await read(f.client, propertyId);
  f.tables.job_sections.push({ id: id(50), source_section_id: sectionId, title: 'Kitchen snapshot' });
  const jobsBefore = JSON.stringify(f.tables.job_sections);
  await change(f.client, state, sectionChange(state));
  assert.equal(f.calls.writes.length, 1); assert.equal(f.calls.writes[0].table, 'template_sections');
  assert.deepEqual(f.calls.writes[0].value, { title: 'Updated kitchen', instructions: 'Use a soft cloth', mandatory: true, allow_na: false });
  assert.equal(JSON.stringify(f.tables.job_sections), jobsBefore); assert.ok(f.calls.auth >= 3);
});
test('stale expected row, shared global template and stale property fail closed', async () => {
  for (const variant of ['row', 'property', 'global', 'shared']) {
    const f = fixture(); const state = await read(f.client, propertyId);
    if (variant === 'row') f.tables.template_sections[0].title = 'Changed';
    if (variant === 'property') f.tables.properties[0].updated_at = 'changed';
    if (variant === 'global') f.tables.templates[0].property_id = null;
    if (variant === 'shared') f.tables.properties.push({ id: id(123), default_template_id: templateId });
    await assert.rejects(change(f.client, state, sectionChange(state))); assert.equal(f.calls.writes.length, 0);
  }
});
test('authorization is rechecked immediately before mutation', async () => {
  const f = fixture({ denyAuthAt: 3 }); const state = await read(f.client, propertyId);
  await assert.rejects(change(f.client, state, sectionChange(state))); assert.equal(f.calls.writes.length, 0);
});
test('supply CRUD scopes property, uses expected fields and validates whole-number par', async () => {
  const f = fixture(); let state = await read(f.client, propertyId);
  await change(f.client, state, { kind: 'supply', id: id(20), name: 'Towels', par: 6 });
  assert.deepEqual(f.calls.writes[0].value, { id: id(20), property_id: propertyId, position: 2, name: 'Towels', par: 6 });
  state = await read(f.client, propertyId);
  await assert.rejects(change(f.client, state, { kind: 'supply', id: id(21), name: 'Invalid', par: 1.5 }));
  await change(f.client, state, { kind: 'supply', id: id(5), expected: state.supplies[0], name: 'Hand soap', par: 3 });
  assert.equal(f.tables.supply_items.find(row => row.id === id(5)).name, 'Hand soap');
});
test('items support native check/photo, required and allow_gallery without job writes', async () => {
  const f = fixture(); const state = await read(f.client, propertyId);
  await change(f.client, state, { kind: 'item', id: id(23), sectionId, label: 'Finished room', itemKind: 'photo', required: true, allow_gallery: true });
  assert.deepEqual(f.calls.writes[0].value, { id: id(23), section_id: sectionId, position: 2, label: 'Finished room', kind: 'photo', required: true, allow_gallery: true });
  await assert.rejects(change(f.client, state, { kind: 'item', id: id(24), sectionId: id(888), label: 'No', itemKind: 'check', required: true, allow_gallery: false }));
});
test('deletion demands exact named confirmation and refuses historical section/supply detachment', async () => {
  for (const table of ['template_sections', 'supply_items']) {
    const f = fixture(); const state = await read(f.client, propertyId);
    const expected = table === 'template_sections' ? state.sections[0] : state.supplies[0];
    const name = table === 'template_sections' ? expected.title : expected.name;
    await assert.rejects(change(f.client, state, { kind: 'delete', table, expected, confirmedName: 'wrong' }));
    f.tables[table === 'template_sections' ? 'job_sections' : 'supply_counts'].push({ id: id(50), [table === 'template_sections' ? 'source_section_id' : 'supply_item_id']: expected.id });
    await assert.rejects(change(f.client, state, { kind: 'delete', table, expected, confirmedName: name }), /historical/);
    assert.equal(f.calls.writes.length, 0);
  }
});
test('reference caption/delete affect configuration only and never delete stored files', async () => {
  const f = fixture(); let state = await read(f.client, propertyId);
  await change(f.client, state, { kind: 'reference', expected: state.references[0], caption: 'Clean counter' });
  state = await read(f.client, propertyId);
  await change(f.client, state, { kind: 'delete', table: 'reference_photos', expected: state.references[0], confirmedName: 'Clean counter' });
  assert.deepEqual(f.calls.writes.map(call => call.table), ['reference_photos', 'reference_photos']); assert.equal(f.calls.uploads.length, 0);
});
test('safe private UUID paths only; upload begins after auth, never public URL or overwrite', async () => {
  assert.equal(nativeReferencePath(propertyId, id(30), 'image/webp'), `${propertyId}/${id(30)}.webp`);
  assert.throws(() => nativeReferencePath('../bad', id(30), 'image/jpeg'));
  assert.throws(() => nativeReferencePath(propertyId, id(30), 'image/svg+xml'));
  const f = fixture(); const state = await read(f.client, propertyId);
  await change(f.client, state, { kind: 'upload', id: id(30), sectionId, file: { type: 'image/webp', size: 100 }, caption: 'Room' });
  assert.equal(f.calls.uploads[0].path, `${propertyId}/${id(30)}.webp`); assert.equal(f.calls.uploads[0].config.upsert, false); assert.ok(f.calls.uploads[0].auth >= 3);
  const denied = fixture({ denyAuthAt: 3 }); const opened = await read(denied.client, propertyId);
  await assert.rejects(change(denied.client, opened, { kind: 'upload', id: id(30), sectionId, file: { type: 'image/webp', size: 100 }, caption: '' })); assert.equal(denied.calls.uploads.length, 0);
});
test('canonical room mapping uses only existing RPCs and requires explicit human confirmation', async () => {
  const f = fixture(); const state = await read(f.client, propertyId);
  await assert.rejects(change(f.client, state, { kind: 'createRoom', sectionId, roomId: id(31), name: 'Guest room', floor: 'Upper', confirmed: false }));
  assert.equal(f.calls.rpc.length, 0);
  await change(f.client, state, { kind: 'createRoom', sectionId, roomId: id(31), name: 'Guest room', floor: 'Upper', confirmed: true });
  assert.deepEqual(f.calls.rpc.map(call => call.name), ['rs_save_room', 'rs_map_section_room']);
  assert.equal(f.calls.rpc[0].args.p_property, homeId); assert.equal(f.calls.rpc[1].args.p_property, propertyId);
  assert.equal(f.calls.writes.length, 0);
});
test('missing linked home stays Other and cannot invent another property', async () => {
  const f = fixture(); f.tables.properties[0].rs_property_id = null;
  const state = await read(f.client, propertyId);
  await assert.rejects(change(f.client, state, { kind: 'createRoom', sectionId, roomId: id(31), name: 'Guest room', floor: 'Upper', confirmed: true }), /Other/);
  assert.equal(f.calls.rpc.length, 0); assert.equal(f.calls.writes.length, 0);
});
test('property checklist initialization owns native template and uses guarded property pointer only', async () => {
  const f = fixture(); f.tables.properties[0].default_template_id = null;
  const state = await read(f.client, propertyId);
  await change(f.client, state, { kind: 'initialize', id: id(32) });
  assert.deepEqual(f.calls.writes.map(call => call.table), ['templates', 'properties']);
  assert.equal(f.calls.writes[0].value.property_id, propertyId); assert.deepEqual(f.calls.writes[1].value, { default_template_id: id(32) });
});
test('backend RLS failure and CAS zero-match never report a save', async () => {
  for (const options of [{ writeDenied: true }, { zeroMatch: true }]) {
    const f = fixture(options); const state = await read(f.client, propertyId);
    await assert.rejects(change(f.client, state, sectionChange(state)));
  }
});
test('component declares real-admin props and contains no legacy edit links, capability writes or automatic deletion', async () => {
  const source = await readFile(join(root, 'src/manager/NativePropertyConfiguration.tsx'), 'utf8');
  assert.match(source, /client: SupabaseClient/); assert.match(source, /propertyId: string/); assert.match(source, /onSaved: \(\) => void/);
  assert.match(source, /onDirtyChange\?:/); assert.match(source, /Other · no verified canonical room mapping/);
  assert.match(source, /Type “\{editor.name\}” to confirm/); assert.match(source, /beforeunload/);
  assert.doesNotMatch(source, /royalstr-ops\.netlify|\.from\(|functions\.invoke|localStorage|sessionStorage/);
});
