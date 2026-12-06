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
    properties: [{ id: propertyId, name: 'Test home', address: '123 Test Street', timezone: 'America/Edmonton', hospitable_property_id: null, default_template_id: templateId, archived_at: null, updated_at: '2026-12-06T00:00:00Z', rs_property_id: homeId }],
    profiles: [{ id: adminId, full_name: 'Admin', role: options.role ?? 'admin', active: options.active ?? true, must_change_password: false, is_test: false }],
    templates: [{ id: templateId, property_id: options.global ? null : propertyId, kind: 'cleaning', archived_at: null }],
    template_sections: [{ id: sectionId, template_id: templateId, position: 1, title: 'Kitchen', instructions: null, mandatory: true, allow_na: false }],
    template_items: [{ id: id(4), section_id: sectionId, position: 1, kind: 'check', label: 'Clean surfaces', required: true, allow_gallery: false }],
    supply_items: [{ id: id(5), property_id: propertyId, name: 'Soap', par: 2, position: 1 }],
    reference_photos: [{ id: id(6), section_id: sectionId, property_id: propertyId, storage_path: `${propertyId}/${id(6)}.webp`, caption: 'Counter', position: 1, media_kind: 'photo' }],
    rs_properties: [{ id: homeId, name: 'Test home', address: '123 Test Street', contact: 'Private canonical contact', purpose: 'str', stage: 'active' }],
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
      } else {
        calls.reads.push({ table: this.table, columns: this.columns, bounded: this.end !== Infinity || this.one, start: this.start, end: this.end });
        if (options.homeReadDenied && this.table === 'rs_properties') return { data: null, count: null, error: { code: '42501' } };
        if (options.onHomeRead && this.table === 'rs_properties') options.onHomeRead({ tables, calls });
        if (options.onPropertyRead && this.table === 'properties') options.onPropertyRead({ tables, calls });
      }
      const count = matched.length;
      let page = matched.slice(this.start, this.end + 1);
      if (options.cap && !this.action && this.table === 'template_sections') page = [];
      if (options.homeCap && !this.action && this.table === 'rs_properties' && !this.one) page = page.slice(0, Math.max(0, page.length - 1));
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
        if (name === 'tenouttaten_activate_cleaning_home') {
          if (options.activationThrows) return reject(Error('Connection lost'));
          if (options.activationDenied) return resolve({ data: null, error: { code: '42501' } });
          if (options.activationMissing) return resolve({ data: null, error: { code: 'PGRST202' } });
          options.beforeActivation?.({ tables, calls, args });
          const property = tables.properties.find(row => row.id === args.p_existing_property);
          const mappings = tables.properties.filter(row => row.rs_property_id === args.p_home);
          if (!property || mappings.some(row => row.id !== property.id) || (property.rs_property_id && property.rs_property_id !== args.p_home)) return resolve({ data: null, error: { code: '23505' } });
          if (!options.activationZeroMatch) Object.assign(property, { rs_property_id: args.p_home, rs_link_verified_by: adminId, rs_link_verified_at: 'now', updated_at: '2026-12-06T01:00:00Z' });
          if (options.activationSavedWithoutReceipt) return resolve({ data: null, error: { code: 'network' } });
          const receipt = Object.hasOwn(options, 'activationReceipt') ? options.activationReceipt : { ok: true, property_id: property.id, home_id: args.p_home, reused: true };
          return resolve({ data: receipt, error: null });
        }
        if (name === 'rs_save_room') { tables.rs_rooms.push({ id: args.p_id, property_id: args.p_property, floor: args.p_floor, name: args.p_name, sort: args.p_sort }); return resolve({ data: args.p_id, error: null }); }
        if (name === 'rs_map_section_room') { tables.cleaning_section_rooms.push({ property_id: args.p_property, template_section_id: args.p_section, rs_room_id: args.p_room, verified_by: adminId, verified_at: 'now' }); return resolve({ data: null, error: null }); }
        return reject(Error(name));
      } };
    },
    storage: { from(bucket) { assert.equal(bucket, 'reference-photos'); return { async upload(path, file, config) { calls.uploads.push({ path, file, config, auth: calls.auth }); return { data: { path }, error: null }; }, remove() { throw Error('Stored file deletion forbidden'); } }; } },
  };
  return { client, calls, tables };
}
function unlinked(options = {}) {
  const f = fixture(options);
  Object.assign(f.tables.properties[0], { rs_property_id: null, name: 'New property', address: '456 New Street' });
  return f;
}
const linkHome = state => ({ kind: 'linkHome', home: { ...state.homes[0] }, confirmed: true });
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
test('missing linked Home needs Home (HOME_LINK_MISSING), not an Other room, and cannot invent another property', async () => {
  const f = fixture(); f.tables.properties[0].rs_property_id = null;
  const state = await read(f.client, propertyId);
  await assert.rejects(change(f.client, state, { kind: 'createRoom', sectionId, roomId: id(31), name: 'Guest room', floor: 'Upper', confirmed: true }), /needs a linked Home \(HOME_LINK_MISSING\), not an Other room/);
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

test('canonical Home list is count-checked, bounded in pages, and selects only id/name/address', async () => {
  const f = unlinked();
  f.tables.rs_properties = Array.from({ length: 401 }, (_, index) => ({ id: id(1000 + index), name: `Home ${index}`, address: `${index} Test Road`, contact: 'Private' }));
  const state = await read(f.client, propertyId);
  assert.equal(state.homes.length, 401);
  assert.deepEqual(Object.keys(state.homes[0]), ['id', 'name', 'address']);
  const pages = f.calls.reads.filter(call => call.table === 'rs_properties');
  assert.deepEqual(pages.map(page => [page.start, page.end]), [[0, 199], [200, 399], [400, 599]]);
  assert.ok(pages.every(page => page.columns.join(',') === 'id,name,address'));
  assert.equal(f.calls.rpc.length, 0);
});
test('incomplete, denied, duplicated or excessive canonical Home lists fail closed without writes', async () => {
  for (const mode of ['cap', 'denied', 'excessive', 'duplicate']) {
    const f = unlinked({ homeCap: mode === 'cap', homeReadDenied: mode === 'denied' });
    if (mode === 'excessive') f.tables.rs_properties = Array.from({ length: 2001 }, (_, n) => ({ id: id(1000 + n), name: `Home ${n}`, address: null }));
    if (mode === 'duplicate') f.tables.rs_properties.push({ ...f.tables.rs_properties[0] });
    await assert.rejects(read(f.client, propertyId));
    assert.equal(f.calls.rpc.length, 0); assert.equal(f.calls.writes.length, 0);
  }
});
test('explicit existing Home selection links without editing its canonical row or templates', async () => {
  const f = unlinked({ global: true }); const state = await read(f.client, propertyId);
  const before = JSON.stringify(f.tables.rs_properties);
  await assert.rejects(change(f.client, state, { kind: 'linkHome', home: state.homes[0], confirmed: false }), /explicitly confirm/);
  const message = await change(f.client, state, { kind: 'linkHome', home: state.homes[0], confirmed: true });
  assert.deepEqual(f.calls.rpc, [{ name: 'tenouttaten_activate_cleaning_home', args: { p_home: homeId, p_request_id: propertyId, p_timezone: 'America/Edmonton', p_existing_property: propertyId } }]);
  assert.equal(JSON.stringify(f.tables.rs_properties), before);
  assert.equal(f.tables.properties[0].rs_property_id, homeId); assert.match(message, /read back/);
  assert.equal(f.calls.writes.length, 0); assert.ok(f.calls.auth >= 4);
});
test('existing Home selection fails on changed Home, foreign UUID, stale property or an existing link', async () => {
  for (const mode of ['changedHome', 'foreign', 'changedProperty', 'linked', 'changedAddress', 'changedPointer', 'changedTimezone']) {
    const f = unlinked(); const state = await read(f.client, propertyId);
    const home = { ...state.homes[0] };
    if (mode === 'changedHome') f.tables.rs_properties[0].address = 'Changed';
    if (mode === 'foreign') home.id = id(404);
    if (mode === 'changedProperty') f.tables.properties[0].updated_at = 'changed';
    if (mode === 'changedAddress') f.tables.properties[0].address = 'changed without timestamp';
    if (mode === 'changedPointer' || mode === 'linked') f.tables.properties[0].rs_property_id = homeId;
    if (mode === 'changedTimezone') f.tables.properties[0].timezone = 'America/Toronto';
    if (mode === 'linked') Object.assign(state.property, { rs_property_id: homeId });
    await assert.rejects(change(f.client, state, { kind: 'linkHome', home, confirmed: true }));
    assert.equal(f.calls.rpc.length, 0); assert.equal(f.calls.writes.length, 0);
  }
});
test('master creation is rejected, including runtime calls from an obsolete client', async () => {
  const f = unlinked(); const state = await read(f.client, propertyId); const before = JSON.stringify(f.tables);
  await assert.rejects(change(f.client, state, { kind: 'createHome', id: id(71), name: 'New property', address: '456 New Street', confirmed: true }), /Create master Homes in RoyalSTR/);
  assert.equal(JSON.stringify(f.tables), before); assert.equal(f.calls.rpc.length, 0); assert.equal(f.calls.writes.length, 0);
});
test('recovery preserves operational identity, master rooms, mappings, templates, supplies and historical originals', async () => {
  const f = unlinked();
  f.tables.job_sections.push({ id: id(50), source_section_id: sectionId, title: 'Historical snapshot' });
  f.tables.cleaning_section_rooms.push({ property_id: propertyId, template_section_id: sectionId, rs_room_id: id(8), verified_by: adminId, verified_at: 'original' });
  const stable = () => JSON.stringify({ homes: f.tables.rs_properties, rooms: f.tables.rs_rooms, mappings: f.tables.cleaning_section_rooms, templates: f.tables.templates, sections: f.tables.template_sections, items: f.tables.template_items, references: f.tables.reference_photos, jobs: f.tables.job_sections, supplies: f.tables.supply_items });
  const before = stable(); const propertyBefore = { ...f.tables.properties[0] }; const state = await read(f.client, propertyId);
  const message = await change(f.client, state, linkHome(state));
  assert.equal(stable(), before); assert.equal(f.tables.properties.length, 1);
  for (const key of ['id', 'name', 'address', 'timezone', 'default_template_id', 'hospitable_property_id']) assert.equal(f.tables.properties[0][key], propertyBefore[key]);
  assert.equal(f.calls.writes.length, 0); assert.equal(f.calls.rpc.length, 1);
  assert.match(message, /does not make unmapped sections Analyzer-eligible/);
});
test('recovery uses stored timezone, never a browser default or caller replacement', async () => {
  const f = unlinked(); f.tables.properties[0].timezone = 'Pacific/Honolulu'; const state = await read(f.client, propertyId);
  await change(f.client, state, { ...linkHome(state), timezone: 'America/Toronto' });
  assert.equal(f.calls.rpc[0].args.p_timezone, 'Pacific/Honolulu');
  assert.ok(f.calls.reads.filter(call => call.table === 'properties').every(call => call.columns.includes('timezone') || call.columns.join(',') === 'id'));
});
test('missing or malformed stored timezone fails closed rather than inventing provider or browser settings', async () => {
  for (const timezone of [null, undefined, '', '   ', 4]) {
    const f = unlinked(); f.tables.properties[0].timezone = timezone;
    await assert.rejects(read(f.client, propertyId)); assert.equal(f.calls.rpc.length, 0);
  }
});
test('fresh active admin authorization is required immediately before atomic Home recovery', async () => {
  const f = unlinked({ denyAuthAt: 3 }); const state = await read(f.client, propertyId);
  await assert.rejects(change(f.client, state, linkHome(state)));
  assert.equal(f.calls.auth, 3); assert.equal(f.calls.rpc.length, 0); assert.equal(f.calls.writes.length, 0);
});
test('property and Home are re-read immediately before activation and changed rows refuse the write', async () => {
  for (const mode of ['property', 'home']) {
    const options = {}; const f = unlinked(options); const state = await read(f.client, propertyId);
    if (mode === 'property') options.onPropertyRead = ({ tables, calls }) => { if (calls.auth >= 3) tables.properties[0].rs_property_id = id(444); };
    else options.onHomeRead = ({ tables, calls }) => { if (calls.auth >= 3) tables.rs_properties[0].address = 'Changed just before activation'; };
    await assert.rejects(change(f.client, state, linkHome(state)));
    assert.equal(f.calls.rpc.length, 0); assert.equal(f.calls.writes.length, 0);
  }
});
test('already-linked configuration cannot be relinked even to the same Home', async () => {
  const f = fixture(); const state = await read(f.client, propertyId);
  await assert.rejects(change(f.client, state, linkHome(state)), /already has a master Home link/);
  assert.equal(f.calls.rpc.length, 0);
});
test('conflicting or ambiguous mappings are refused without fallback, insertion or remapping', async () => {
  for (const count of [1, 2]) {
    const f = unlinked(); const state = await read(f.client, propertyId);
    for (let n = 0; n < count; n++) f.tables.properties.push({ ...f.tables.properties[0], id: id(200 + n), default_template_id: null, rs_property_id: homeId });
    const before = JSON.stringify(f.tables);
    await assert.rejects(change(f.client, state, linkHome(state)), /link was not confirmed/);
    assert.equal(JSON.stringify(f.tables), before); assert.equal(f.calls.writes.length, 0);
    assert.deepEqual(f.calls.rpc.map(call => call.name), ['tenouttaten_activate_cleaning_home']);
  }
});
test('concurrent linking to another Home is refused by activation and never overwritten', async () => {
  const f = unlinked({ beforeActivation({ tables }) { tables.properties[0].rs_property_id = id(333); } });
  const state = await read(f.client, propertyId);
  await assert.rejects(change(f.client, state, linkHome(state)), /link was not confirmed/);
  assert.equal(f.tables.properties[0].rs_property_id, id(333)); assert.equal(f.calls.rpc.length, 1);
});
test('activation requires ok, the SAME property ID, selected Home ID and boolean reuse receipt', async () => {
  const good = { ok: true, property_id: propertyId, home_id: homeId, reused: true };
  for (const activationReceipt of [null, [], homeId, {}, { ...good, ok: false }, { ...good, property_id: id(900) }, { ...good, home_id: id(901) }, { ...good, reused: 'true' }]) {
    const f = unlinked({ activationReceipt }); const state = await read(f.client, propertyId);
    await assert.rejects(change(f.client, state, linkHome(state)), /link was not confirmed/);
    assert.equal(f.calls.rpc.length, 1); assert.equal(f.calls.writes.length, 0);
  }
});
test('valid receipt cannot substitute for the original property pointer readback', async () => {
  const f = unlinked({ activationZeroMatch: true }); const state = await read(f.client, propertyId);
  await assert.rejects(change(f.client, state, linkHome(state)), /link was not confirmed/);
  assert.equal(f.tables.properties[0].rs_property_id, null); assert.equal(f.calls.rpc.length, 1);
});
test('denied, absent or interrupted activation makes one attempt only with no legacy link or master upsert', async () => {
  for (const options of [{ activationDenied: true }, { activationMissing: true }, { activationThrows: true }]) {
    const f = unlinked(options); const state = await read(f.client, propertyId);
    await assert.rejects(change(f.client, state, linkHome(state)), error => {
      assert.match(error.message, /No automatic retry runs/); assert.match(error.message, new RegExp(`request ID ${propertyId}`)); return true;
    });
    await read(f.client, propertyId);
    assert.deepEqual(f.calls.rpc.map(call => call.name), ['tenouttaten_activate_cleaning_home']);
    assert.equal(f.tables.properties[0].rs_property_id, null); assert.equal(f.calls.writes.length, 0);
  }
});
test('uncertain completed activation reconciles by read and cannot be submitted again after linking', async () => {
  const f = unlinked({ activationSavedWithoutReceipt: true }); const state = await read(f.client, propertyId);
  await assert.rejects(change(f.client, state, linkHome(state)), /Refresh current configuration to reconcile/);
  const refreshed = await read(f.client, propertyId);
  assert.equal(refreshed.property.id, propertyId); assert.equal(refreshed.property.rs_property_id, homeId);
  await assert.rejects(change(f.client, refreshed, linkHome(refreshed)), /already has a master Home link/);
  assert.equal(f.calls.rpc.length, 1); assert.equal(f.tables.properties.length, 1); assert.equal(f.tables.rs_properties.length, 1);
});
test('Home linking unlocks existing room mapping without Hospitable or fake Analyzer eligibility', async () => {
  const f = unlinked(); const before = await read(f.client, propertyId);
  assert.equal(f.tables.properties[0].hospitable_property_id, null);
  await change(f.client, before, linkHome(before));
  const linked = await read(f.client, propertyId);
  assert.equal(linked.rooms.length, 1); assert.equal(linked.mappings.length, 0);
  await change(f.client, linked, { kind: 'map', sectionId, roomId: id(8), confirmed: true });
  assert.deepEqual(f.calls.rpc.map(call => call.name), ['tenouttaten_activate_cleaning_home', 'rs_map_section_room']);
  assert.equal(f.tables.cleaning_section_rooms[0].verified_by, adminId);
});
test('Home UI is historical recovery only with existing selection, stable cleaning ID and no creation affordance', async () => {
  const source = await readFile(join(root, 'src/manager/NativePropertyConfiguration.tsx'), 'utf8');
  assert.match(source, /Master Home link recovery/); assert.match(source, /Link selected existing Home/);
  assert.match(source, /Recovery only for a historical unlinked cleaning configuration/); assert.match(source, /I confirm the selected existing master Home/);
  assert.match(source, /id: state.property.id/); assert.match(source, /if \(!state \|\| state.property.rs_property_id\) return/);
  assert.match(source, /if \(!editor \|\| !state \|\| loading \|\| busy \|\| inFlight.current \|\| uncertain\) return/);
  assert.match(source, /setUncertain\(true\)/); assert.match(source, /No automatic retry runs/);
  assert.match(source, /Hospitable is not required/); assert.match(source, /promote a completed walkthrough there/);
  assert.doesNotMatch(source, /createHome|homeRequest|editor.homeId === 'new'|form.homeId === 'new'|rs_save_property|rs_link_cleaning_home|Select or create canonical Home|Create new Home, then link property/);
  assert.doesNotMatch(source, /service_role|SUPABASE_SECRET|\.from\(|localStorage|sessionStorage|royalstr-ops\.netlify/);
});
test('Analyzer distinguishes missing master Home from unverified physical room mapping', async () => {
  const source = await readFile(join(root, 'src/manager/NativePropertyConfiguration.tsx'), 'utf8');
  assert.match(source, /!state.property.rs_property_id \? 'Needs Home · HOME_LINK_MISSING' : mappings.length/);
  assert.match(source, /Other · no verified canonical room mapping/);
  assert.doesNotMatch(source, /Analyzer remains Other|Until linked and mapped, Analyzer uses Other|stays Analyzer “Other”/);
});
test('recovery service has no client master write, direct pointer mutation or legacy-link fallback', async () => {
  const source = await readFile(join(root, 'src/manager/nativePropertyConfiguration.ts'), 'utf8');
  assert.match(source, /client.rpc\('tenouttaten_activate_cleaning_home'/);
  assert.match(source, /receipt.property_id === current.property.id/); assert.match(source, /linked.rs_property_id === homeId/);
  assert.doesNotMatch(source, /client.rpc\('rs_save_property'|client.rpc\('rs_link_cleaning_home'|\.update\(\{ rs_property_id|\.from\('rs_properties'\)\.(?:insert|upsert|update)/);
});
