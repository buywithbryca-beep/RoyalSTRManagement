import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
const project = fileURLToPath(new URL('../', import.meta.url));
const temp = await mkdtemp(join(tmpdir(), 'royalclean-native-management-'));
after(() => rm(temp, { recursive: true, force: true }));
const { build } = createRequire(join(project, 'package.json'))('esbuild');
await build({ entryPoints: [join(project, 'src/manager/nativeManagement.ts'), join(project, 'src/manager/NativeManagementControls.tsx')], outdir: temp, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', external: ['react', 'react-dom', '@phosphor-icons/react'], loader: { '.css': 'empty' }, outExtension: { '.js': '.mjs' }, logLevel: 'silent' });
const { readNativeProperties, readNativeMasterHomes, readNativePropertyDetails, createNativeProperty, editNativeProperty, archiveNativeProperty, readNativeCleaners, createNativeCleaner, setNativeCleanerActive, PINNED_SETON_PROPERTY, PROTECTED_SERVICE_CLEANER } = await import(pathToFileURL(join(temp, 'nativeManagement.mjs')));
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const time = '2026-12-05T18:00:00.000Z';
const config = { lat: null, lng: null, checkin_radius_m: 100, bedrooms: null, bathrooms: null, parking_instructions: null, garbage_instructions: null, laundry_instructions: null, supply_closet_location: null, standard_duration_min: null, standard_fee: null, notes: null };
const property = (n = 1, extra = {}) => ({ ...config, id: id(n), name: `Property ${n}`, address: null, timezone: 'America/Edmonton', archived_at: null, updated_at: time, rs_property_id: null, ...extra });
const cleaner = (n = 1, extra = {}) => ({ id: id(n), full_name: `Cleaner ${n}`, email: `cleaner${n}@example.test`, phone: null, role: 'cleaner', active: true, updated_at: time, is_test: false, ...extra });
function fixture(rows = [], options = {}) {
  const calls = { reads: [], writes: [], rpc: [], edge: [], beforeWrite: 0, saved: [], from: [] };
  const people = options.people || [];
  class Query {
    constructor(table) { this.table = table; this.filters = []; this.bounds = null; this.single = false; this.action = null; }
    select(columns, opts) { this.columns = columns.split(','); this.count = opts?.count; return this; }
    eq(k, v) { this.filters.push([k, v]); return this; }
    is(k, v) { this.filters.push([k, v]); return this; }
    range(a, b) { this.bounds = [a, b]; return this; }
    limit(n) { this.bounds = [0, n - 1]; return this; }
    order() { return this; }
    maybeSingle() { this.single = true; return this; }
    abortSignal(signal) { this.signal = signal; return this; }
    insert(value) { this.action = 'insert'; this.value = value; return this; }
    update(value) { this.action = 'update'; this.value = value; return this; }
    delete() { throw Error('Entity deletion must use the guarded management RPC, not a direct table delete'); }
    async result() {
      const source = this.table === 'properties' ? rows : this.table === 'rs_properties' ? options.homes || [] : people;
      const matched = source.filter((row) => this.filters.every(([k, v]) => row[k] === v));
      if (this.action) {
        assert.equal(this.table, 'properties', 'Never write profiles directly');
        calls.writes.push({ action: this.action, value: this.value, filters: this.filters });
        if (options.writeError) return { data: null, error: options.writeError };
        if (options.zeroMatches) return { data: null, error: null };
        if (this.action === 'insert') { rows.push({ ...property(1), ...this.value }); return { data: { id: this.value.id }, error: null }; }
        for (const row of matched) Object.assign(row, this.value);
        return { data: matched[0] ? { id: matched[0].id } : null, error: null };
      }
      calls.reads.push({ table: this.table, columns: this.columns, bounds: this.bounds, count: this.count, filters: this.filters });
      if (options.readError) return { data: null, count: null, error: options.readError };
      let data = [...matched].sort((a, b) => a.id.localeCompare(b.id));
      if (this.bounds) data = data.slice(this.bounds[0], this.bounds[1] + 1);
      if (options.cap) data = data.slice(0, options.cap);
      data = data.map((row) => Object.fromEntries(this.columns.map((col) => [col, row[col]])));
      return { data: this.single ? data[0] || null : data, count: options.missingCount ? null : matched.length, error: null };
    }
    then(resolve, reject) { return this.result().then(resolve, reject); }
  }
  const client = {
    from(table) { calls.from.push(table); assert.ok(['properties', 'profiles', 'rs_properties'].includes(table)); return new Query(table); },
    rpc(name, args) {
      assert.equal(name, 'tenouttaten_activate_cleaning_home');
      assert.ok(calls.beforeWrite > 0);
      return { abortSignal(signal) {
        assert.equal(signal, context.signal);
        return { async then(resolve, reject) {
          calls.rpc.push({ name, args });
          if (options.throwRpc) return reject(Error('SECRET_BACKEND'));
          return resolve({ data: Object.hasOwn(options, 'rpcData') ? options.rpcData : { ok: true, property_id: args.p_existing_property || args.p_request_id, home_id: args.p_home, reused: !!args.p_existing_property }, error: options.writeError || null });
        } };
      } };
    },
    functions: { async invoke(name, invocation) {
      assert.equal(name, 'manage-user');
      assert.equal(calls.beforeWrite > 0, true, 'Fresh authorization before Edge invocation');
      assert.equal(invocation.signal, context.signal);
      assert.equal(invocation.headers, undefined, 'No exposed admin token or service credential');
      calls.edge.push({ name, body: invocation.body });
      if (options.edgeError) return { data: null, error: options.edgeError };
      if (options.edgeData) return { data: options.edgeData, error: null };
      if (invocation.body.action === 'set_active') {
        if (!options.skipEdgeUpdate) {
          const target = people.find((person) => person.id === invocation.body.id);
          if (target) Object.assign(target, { active: invocation.body.active, updated_at: '2026-12-05T19:00:00.000Z' });
        }
        return { data: { ok: true }, error: null };
      }
      assert.equal(invocation.body.action, 'create');
      return { data: { id: id(900), email: invocation.body.email, temp_password: 'TransientTestPassword' }, error: null };
    } },
  };
  const context = { signal: new AbortController().signal, async beforeWrite() { calls.beforeWrite++; options.beforeWrite?.(calls.beforeWrite); if (options.denyAuth) throw Error('Auth denied'); }, saved(value) { calls.saved.push(value); }, async run(work) { return await work; } };
  return { client, context, calls, rows, people };
}
const input = (n = 10) => ({ requestId: id(n), name: `Property ${n}`, address: '', timezone: 'America/Edmonton', masterHomeId: id(500) });
const cleanerInput = (extra = {}) => ({ full_name: ' Test Cleaner ', email: ' TEST@Example.Test ', phone: ' +1 (403) 555-0100 ', pay_type: 'flat', hourly_rate: null, minimum_hours: null, ...extra });
const activeInput = (extra = {}) => ({ cleanerId: id(1), expectedUpdatedAt: time, expectedActive: true, confirmedName: 'Cleaner 1', active: false, ...extra });

test('reads property states with explicit bounded columns and complete pagination', async () => {
  const f = fixture(Array.from({ length: 205 }, (_, i) => property(i + 1)));
  assert.equal((await readNativeProperties(f.client, f.context)).length, 205);
  assert.deepEqual(f.calls.reads.map((read) => read.bounds), [[0, 199], [200, 399]]);
  assert.ok(f.calls.reads.every((read) => !read.columns.includes('*') && read.count === 'exact'));
  assert.equal(f.calls.writes.length, 0);
});
test('fails closed on capped or missing-count reads', async () => {
  for (const opts of [{ cap: 1 }, { missingCount: true }]) {
    const f = fixture([property(1), property(2)], opts);
    await assert.rejects(readNativeProperties(f.client, f.context));
    assert.equal(f.calls.writes.length, 0);
  }
});
test('activation uses exact atomic master-first RPC and never inserts an independent property', async () => {
  const f = fixture();
  assert.match(await createNativeProperty(f.client, input(), f.context), /Cleaning service activated/);
  assert.equal(f.calls.beforeWrite, 1);
  assert.deepEqual(f.calls.rpc, [{ name: 'tenouttaten_activate_cleaning_home', args: { p_home: id(500), p_request_id: id(10), p_timezone: 'America/Edmonton', p_existing_property: null } }]);
  assert.deepEqual(f.calls.writes, []); assert.deepEqual(f.calls.from, []);
  assert.deepEqual(f.calls.saved, [id(10)]);
});
test('activation passes only an explicit existing configuration and trusts verified server reuse identity', async () => {
  const f = fixture();
  assert.match(await createNativeProperty(f.client, { ...input(), existingPropertyId: id(3) }, f.context), /existing configuration was reused/);
  assert.equal(f.calls.rpc[0].args.p_existing_property, id(3));
  assert.deepEqual(f.calls.saved, [id(3)]);
  const reused = fixture([], { rpcData: { ok: true, property_id: id(4), home_id: id(500), reused: true } });
  await createNativeProperty(reused.client, input(), reused.context); assert.deepEqual(reused.calls.saved, [id(4)]);
});
test('activation requires a valid master home, explicit valid configuration, time zone and fresh authority', async () => {
  for (const bad of [{ ...input(), masterHomeId: '' }, { ...input(), masterHomeId: undefined }, { ...input(), existingPropertyId: 'bad' }, { ...input(), timezone: 'Invented/Zone' }, { ...input(), requestId: 'bad' }]) {
    const f = fixture();
    await assert.rejects(createNativeProperty(f.client, bad, f.context));
    assert.equal(f.calls.writes.length, 0); assert.equal(f.calls.rpc.length, 0);
  }
  const denied = fixture([], { denyAuth: true });
  await assert.rejects(createNativeProperty(denied.client, input(), denied.context), /Auth denied/);
  assert.equal(denied.calls.writes.length, 0); assert.equal(denied.calls.rpc.length, 0);
});
test('protects pinned Seton from editing/archival before any read or write', async () => {
  const f = fixture();
  await assert.rejects(archiveNativeProperty(f.client, { propertyId: PINNED_SETON_PROPERTY.toUpperCase(), expectedUpdatedAt: time, confirmedName: 'Seton' }, f.context), /protected/);
  await assert.rejects(editNativeProperty(f.client, { ...input(), propertyId: PINNED_SETON_PROPERTY.toUpperCase(), expectedUpdatedAt: time }, f.context), /protected/);
  assert.equal(f.calls.from.length, 0);
  assert.equal(f.calls.writes.length, 0);
});
test('archival requires current named confirmation and unchanged revision', async () => {
  for (const bad of [{ confirmedName: 'Wrong', expectedUpdatedAt: time }, { confirmedName: 'Property 1', expectedUpdatedAt: '2026-12-04T18:00:00Z' }]) {
    const f = fixture([property()]);
    await assert.rejects(archiveNativeProperty(f.client, { propertyId: id(1), ...bad }, f.context));
    assert.equal(f.calls.writes.length, 0);
  }
});
test('archival updates archived_at only and retains linked history', async () => {
  const f = fixture([property()]);
  const notice = await archiveNativeProperty(f.client, { propertyId: id(1), expectedUpdatedAt: time, confirmedName: 'Property 1' }, f.context);
  assert.match(notice, /not permanently deleted/);
  assert.match(notice, /not cancelled/);
  assert.equal(f.calls.beforeWrite, 1);
  assert.deepEqual(Object.keys(f.calls.writes[0].value), ['archived_at']);
  assert.deepEqual(f.calls.writes[0].filters, [['id', id(1)], ['updated_at', time], ['name', 'Property 1'], ['archived_at', null]]);
  assert.deepEqual(f.calls.saved, [id(1)]);
});
test('archived record is not erased; conditional conflicts never claim success', async () => {
  const archived = fixture([property(1, { archived_at: time })]);
  assert.match(await archiveNativeProperty(archived.client, { propertyId: id(1), expectedUpdatedAt: time, confirmedName: 'Property 1' }, archived.context), /already archived/);
  assert.equal(archived.calls.writes.length, 0);
  const conflict = fixture([property()], { zeroMatches: true });
  await assert.rejects(archiveNativeProperty(conflict.client, { propertyId: id(1), expectedUpdatedAt: time, confirmedName: 'Property 1' }, conflict.context), /changed before archival/);
  assert.equal(conflict.calls.saved.length, 0);
});
test('backend errors are sanitized and no property creation retry is automatic', async () => {
  const f = fixture([], { writeError: { message: 'SECRET_SERVICE_DATA' } });
  await assert.rejects(createNativeProperty(f.client, input(), f.context), (error) => !error.message.includes('SECRET_SERVICE_DATA'));
  assert.equal(f.calls.rpc.length, 1); assert.equal(f.calls.writes.length, 0);
  assert.equal(f.calls.saved.length, 0);
});
test('property details read only inspected configuration fields, not access secrets', async () => {
  const f = fixture([property(1, { bedrooms: 2, bathrooms: 1.5, parking_instructions: 'Driveway' })]);
  const details = await readNativePropertyDetails(f.client, id(1), f.context);
  assert.equal(details.configuration.bedrooms, 2);
  assert.equal(details.configuration.bathrooms, 1.5);
  assert.equal(details.configuration.parking_instructions, 'Driveway');
  assert.equal(details.updatedAt, time);
  assert.deepEqual(f.calls.reads[0].bounds, [0, 0]);
  assert.ok(!f.calls.reads[0].columns.some((key) => /password|access_code|template|hospitable/.test(key)));
});
test('property editing uses updated_at CAS and preserves existing setup outside its explicit fields', async () => {
  const f = fixture([property()]);
  const notice = await editNativeProperty(f.client, { propertyId: id(1), expectedUpdatedAt: time, name: ' Updated name ', address: ' 123 Test Street ', timezone: 'America/Toronto', configuration: { ...config, lat: 51, lng: -114, standard_fee: 80, notes: ' Note ' } }, f.context);
  assert.match(notice, /preserved/);
  assert.deepEqual(f.calls.writes[0].filters, [['id', id(1)], ['updated_at', time], ['archived_at', null]]);
  assert.equal(f.calls.writes[0].value.name, 'Updated name');
  assert.equal(f.calls.writes[0].value.address, '123 Test Street');
  assert.equal(f.calls.writes[0].value.notes, 'Note');
  assert.equal(f.calls.writes[0].value.standard_fee, 80);
  assert.ok(!Object.keys(f.calls.writes[0].value).some((key) => /template|access|hospitable|cleaner|archived/.test(key)));
  assert.deepEqual(f.calls.saved, [id(1)]);
});
test('minimal property edits do not invent defaults or overwrite configuration', async () => {
  const f = fixture([property()]);
  await editNativeProperty(f.client, { propertyId: id(1), expectedUpdatedAt: time, name: 'Updated', address: '', timezone: 'America/Edmonton' }, f.context);
  assert.deepEqual(f.calls.writes[0].value, { name: 'Updated', address: null, timezone: 'America/Edmonton' });
});
test('invalid property configuration and stale/archived edit targets fail closed', async () => {
  for (const configuration of [{ ...config, lat: 91, lng: 1 }, { ...config, lat: 51, lng: null }, { ...config, bedrooms: 1.5 }, { ...config, checkin_radius_m: 1 }, { ...config, standard_fee: -1 }]) {
    const f = fixture([property()]);
    await assert.rejects(editNativeProperty(f.client, { ...input(1), propertyId: id(1), expectedUpdatedAt: time, configuration }, f.context));
    assert.equal(f.calls.writes.length, 0);
  }
  for (const row of [property(1, { updated_at: '2026-12-04T18:00:00Z' }), property(1, { archived_at: time })]) {
    const f = fixture([row]);
    await assert.rejects(editNativeProperty(f.client, { ...input(1), propertyId: id(1), expectedUpdatedAt: time }, f.context));
    assert.equal(f.calls.writes.length, 0);
  }
  const f = fixture([property()], { zeroMatches: true });
  await assert.rejects(editNativeProperty(f.client, { ...input(1), propertyId: id(1), expectedUpdatedAt: time }, f.context), /changed before saving/);
  assert.equal(f.calls.saved.length, 0);
});
test('cleaner read is bounded, includes inactive cleaners and hides protected/test/admin accounts', async () => {
  const f = fixture([], { people: [cleaner(1), cleaner(2, { active: false }), cleaner(3, { role: 'admin' }), cleaner(4, { is_test: true }), cleaner(5, { id: PROTECTED_SERVICE_CLEANER })] });
  assert.deepEqual((await readNativeCleaners(f.client, f.context)).map((row) => [row.id, row.active]), [[id(1), true], [id(2), false]]);
  assert.deepEqual(f.calls.reads[0].filters, [['role', 'cleaner'], ['is_test', false]]);
  assert.deepEqual(f.calls.reads[0].bounds, [0, 199]);
  assert.ok(!f.calls.reads[0].columns.includes('*'));
  assert.equal(f.calls.edge.length, 0);
});
test('cleaner pagination checks exact completeness and never writes', async () => {
  const f = fixture([], { people: Array.from({ length: 205 }, (_, i) => cleaner(i + 1)) });
  assert.equal((await readNativeCleaners(f.client, f.context)).length, 205);
  assert.deepEqual(f.calls.reads.map((read) => read.bounds), [[0, 199], [200, 399]]);
  for (const options of [{ cap: 1 }, { missingCount: true }]) {
    const capped = fixture([], { people: [cleaner(1), cleaner(2)], ...options });
    await assert.rejects(readNativeCleaners(capped.client, capped.context));
    assert.equal(capped.calls.edge.length, 0);
  }
});
test('cleaner creation uses the exact existing manage-user create fields and only a transient callback', async () => {
  const f = fixture();
  let credentials;
  const notice = await createNativeCleaner(f.client, cleanerInput(), f.context, (value) => { credentials = value; });
  assert.deepEqual(f.calls.edge, [{ name: 'manage-user', body: { action: 'create', full_name: 'Test Cleaner', email: 'test@example.test', phone: '+1 (403) 555-0100', role: 'cleaner', pay_type: 'flat', hourly_rate: null, minimum_hours: null } }]);
  assert.equal(f.calls.beforeWrite, 2, 'Fresh authority before write and before credential release');
  assert.deepEqual(credentials, { id: id(900), name: 'Test Cleaner', email: 'test@example.test', temp_password: 'TransientTestPassword' });
  assert.deepEqual(f.calls.saved, [id(900)]);
  assert.match(notice, /No invitation email or personal link was sent/);
  assert.ok(!notice.includes(credentials.temp_password));
  assert.equal(f.calls.from.length, 0, 'No direct profile create or update');
});
test('native pay options normalize unused fields and retain optional phone format', async () => {
  for (const [pay_type, hourly_rate, minimum_hours, expected] of [['hourly', 25.5, 3, null], ['hourly_minimum', 25.5, 3, 3]]) {
    const f = fixture();
    await createNativeCleaner(f.client, cleanerInput({ phone: '', pay_type, hourly_rate, minimum_hours }), f.context, () => {});
    assert.equal(f.calls.edge[0].body.phone, null);
    assert.equal(f.calls.edge[0].body.hourly_rate, 25.5);
    assert.equal(f.calls.edge[0].body.minimum_hours, expected);
  }
});
test('cleaner creation validates native fields/rates and requires a transient recipient', async () => {
  for (const bad of [cleanerInput({ full_name: '' }), cleanerInput({ email: 'bad' }), cleanerInput({ phone: null }), cleanerInput({ pay_type: 'unknown' }), cleanerInput({ pay_type: 'hourly', hourly_rate: -1 }), cleanerInput({ pay_type: 'hourly_minimum', hourly_rate: 25, minimum_hours: null })]) {
    const f = fixture();
    await assert.rejects(createNativeCleaner(f.client, bad, f.context, () => {}));
    assert.equal(f.calls.edge.length, 0);
  }
  const f = fixture();
  await assert.rejects(createNativeCleaner(f.client, cleanerInput(), f.context, undefined));
  assert.equal(f.calls.edge.length, 0);
});
test('denied fresh admin authority prevents Edge calls and credential release', async () => {
  const f = fixture([], { denyAuth: true });
  await assert.rejects(createNativeCleaner(f.client, cleanerInput(), f.context, () => assert.fail('No credential release')));
  assert.equal(f.calls.edge.length, 0);
});
test('post-create authority loss withholds credentials but retains known saved identity', async () => {
  const f = fixture([], { beforeWrite(count) { if (count === 2) throw Error('Auth changed'); } });
  await assert.rejects(createNativeCleaner(f.client, cleanerInput(), f.context, () => assert.fail('No credential release')), /Auth changed/);
  assert.equal(f.calls.edge.length, 1);
  assert.deepEqual(f.calls.saved, [id(900)]);
});
test('Edge failures are sanitized, classified and never retried', async () => {
  for (const edgeError of [{ message: 'SECRET_SERVICE_DATA', context: { status: 500 } }, { message: 'SECRET_JWT', context: { status: 403 } }]) {
    const f = fixture([], { edgeError });
    await assert.rejects(createNativeCleaner(f.client, cleanerInput(), f.context, () => assert.fail('No credentials')), (error) => !/SECRET/.test(error.message) && (edgeError.context.status !== 403 || error.code === 'auth'));
    assert.equal(f.calls.edge.length, 1);
    assert.equal(f.calls.writes.length, 0);
  }
});
test('unverified creation results never expose temporary credentials or claim confirmed creation', async () => {
  for (const edgeData of [{ id: 'bad', email: 'test@example.test', temp_password: 'SECRET' }, { id: id(900), email: 'wrong@example.test', temp_password: 'SECRET' }, { id: id(900), email: 'test@example.test' }, { error: 'SECRET' }]) {
    const f = fixture([], { edgeData });
    await assert.rejects(createNativeCleaner(f.client, cleanerInput(), f.context, () => assert.fail('No credentials')), (error) => !error.message.includes('SECRET'));
    assert.equal(f.calls.edge.length, 1);
  }
});
test('protected service cleaner is rejected before reads or account invocation', async () => {
  const f = fixture();
  await assert.rejects(setNativeCleanerActive(f.client, activeInput({ cleanerId: PROTECTED_SERVICE_CLEANER.toUpperCase() }), f.context), /protected/);
  assert.equal(f.calls.from.length, 0);
  assert.equal(f.calls.edge.length, 0);
});
test('cleaner access rejects admin/test targets and requires exact current name and revision', async () => {
  for (const person of [cleaner(1, { role: 'admin' }), cleaner(1, { is_test: true })]) {
    const f = fixture([], { people: [person] });
    await assert.rejects(setNativeCleanerActive(f.client, activeInput(), f.context));
    assert.equal(f.calls.edge.length, 0);
  }
  for (const changes of [{ confirmedName: 'Wrong' }, { expectedUpdatedAt: 'stale' }, { expectedActive: false }]) {
    const f = fixture([], { people: [cleaner()] });
    await assert.rejects(setNativeCleanerActive(f.client, activeInput(changes), f.context));
    assert.equal(f.calls.edge.length, 0);
  }
});
test('deactivation and reactivation preserve the native Auth ban/audit path without direct profiles writes', async () => {
  for (const active of [false, true]) {
    const f = fixture([], { people: [cleaner(1, { active: !active })] });
    const notice = await setNativeCleanerActive(f.client, activeInput({ expectedActive: !active, active }), f.context);
    assert.deepEqual(f.calls.edge, [{ name: 'manage-user', body: { action: 'set_active', id: id(1), active } }]);
    assert.match(notice, active ? /reactivated/ : /deactivated/);
    assert.match(notice, /not deleted/);
    assert.match(notice, /not cancelled/);
    assert.match(notice, /not independently verified/);
    assert.deepEqual(f.calls.saved, [id(1)]);
    assert.equal(f.calls.writes.length, 0);
    assert.ok(f.calls.reads.every((read) => read.bounds[1] === 0));
  }
});
test('access state is rechecked immediately before the non-atomic Edge request', async () => {
  const people = [cleaner()];
  const f = fixture([], { people, beforeWrite() { people[0].updated_at = '2026-12-05T19:00:00.000Z'; } });
  await assert.rejects(setNativeCleanerActive(f.client, activeInput(), f.context), /changed before/);
  assert.equal(f.calls.edge.length, 0);
});
test('already matching access state is no-op; unconfirmed post-write state is not success', async () => {
  const existing = fixture([], { people: [cleaner(1, { active: false })] });
  assert.match(await setNativeCleanerActive(existing.client, activeInput({ expectedActive: false }), existing.context), /already deactivated/);
  assert.equal(existing.calls.edge.length, 0);
  const mismatch = fixture([], { people: [cleaner()], skipEdgeUpdate: true });
  await assert.rejects(setNativeCleanerActive(mismatch.client, activeInput(), mismatch.context), /current cleaner state differs/);
  assert.equal(mismatch.calls.edge.length, 1);
  assert.deepEqual(mismatch.calls.saved, [id(1)]);
});
test('native UI does not redirect management to legacy, export secrets or invent personal-link delivery', async () => {
  const helper = await readFile(join(project, 'src/manager/nativeManagement.ts'), 'utf8');
  const component = await readFile(join(project, 'src/manager/NativeManagementControls.tsx'), 'utf8');
  assert.ok(helper.includes("client.functions.invoke('manage-user'"));
  assert.ok(!helper.includes('.delete('));
  assert.ok(!component.includes('href='));
  assert.ok(!/localStorage|sessionStorage|console\.|clipboard|JSON\.stringify/.test(component));
  assert.match(component, /Reveal for manual sharing/);
  assert.match(component, /Dismiss and clear credentials/);
  assert.match(component, /visibilitychange/);
  assert.match(component, /PROTECTED_SERVICE_CLEANER/);
  assert.match(component, /Edit property details/);
  assert.match(component, /Activate cleaning service/);
  assert.match(component, /Delete cleaning configuration/);
  assert.match(component, /Delete cleaner/);
  assert.doesNotMatch(component, /Cleaner creation is not a prerequisite|public Seton/);
  assert.match(helper, /tenouttaten_management_delete_preview/);
  assert.match(helper, /tenouttaten_management_delete/);
});
test('portable manage-user source adds only approved origins and preserves native auth, bans, audit and actions', async () => {
  const portable = await readFile(join(project, 'supabase/functions/manage-user/index.ts'), 'utf8');
  // SHA-256 of the observed deployed-v16 baseline retained in the review handoff.
  // Tests remain portable: no external sandbox source path is required.
  const baseline = portable.replace(", 'https://www.tenouttaten.ca', 'https://tenouttaten.ca'", '');
  assert.equal(createHash('sha256').update(baseline).digest('hex'), '2a519b7431b3673e3e4de39658536578a8a7e72a984d5dfd67d65f4f5070c331');
  assert.match(portable, /'https:\/\/royalstr-ops.netlify.app', 'http:\/\/localhost:5173', 'http:\/\/localhost:4173'/);
  assert.match(portable, /caller\.auth\.getUser\(\)/);
  assert.match(portable, /caller\.rpc\('is_admin'\)/);
  assert.match(portable, /ban_duration: active \? 'none' : '876000h'/);
  for (const action of ['create', 'reset_password', 'set_active', 'make_link', 'revoke_links']) assert.ok(portable.includes(`action === '${action}'`));
  assert.match(portable, /await audit\(active \? 'person_reactivated' : 'person_deactivated'/);
  assert.ok(!portable.includes("action === 'delete'"));
});

test('RoyalSTR master directory reads bounded RLS-visible ID/name/address pages only', async () => {
  const homes = Array.from({ length: 205 }, (_, index) => ({ id: id(index + 1), name: `RoyalSTR Home ${index + 1}`, address: index ? null : '123 Main Street', private_notes: 'SECRET' }));
  const f = fixture([], { homes });
  const result = await readNativeMasterHomes(f.client, f.context);
  assert.equal(result.length, 205); assert.equal(f.calls.beforeWrite, 1);
  assert.deepEqual(f.calls.reads.map(read => read.bounds), [[0, 199], [200, 399]]);
  assert.ok(f.calls.reads.every(read => read.table === 'rs_properties' && read.columns.join(',') === 'id,name,address' && read.count === 'exact'));
  assert.ok(result.every(home => Object.keys(home).sort().join(',') === 'address,id,name'));
  assert.equal(f.calls.rpc.length, 0); assert.equal(f.calls.writes.length, 0);
});
test('master-directory missing counts, caps, invalid rows and denied authority fail closed', async () => {
  for (const options of [{ missingCount: true }, { cap: 1 }, { denyAuth: true }, { homes: [{ id: 'bad', name: 'Bad', address: null }] }]) {
    const f = fixture([], { homes: [{ id: id(1), name: 'Manual master', address: null }, { id: id(2), name: 'Walkthrough master', address: null }], ...options });
    await assert.rejects(readNativeMasterHomes(f.client, f.context));
    assert.equal(f.calls.writes.length, 0); assert.equal(f.calls.rpc.length, 0);
  }
});
test('activation does not send client names, addresses, booking IDs or create standalone fallbacks', async () => {
  const f = fixture();
  await createNativeProperty(f.client, { ...input(), name: 'IGNORED CLIENT NAME', address: 'IGNORED CLIENT ADDRESS' }, f.context);
  assert.deepEqual(Object.keys(f.calls.rpc[0].args).sort(), ['p_existing_property', 'p_home', 'p_request_id', 'p_timezone']);
  assert.equal(f.calls.writes.length, 0);
  const failed = fixture([], { throwRpc: true }); await assert.rejects(createNativeProperty(failed.client, input(), failed.context), error => !/SECRET/.test(error.message));
  assert.equal(failed.calls.rpc.length, 1); assert.equal(failed.calls.writes.length, 0);
});
test('activation requires a verified same-master receipt before recording the saved cleaning identity', async () => {
  for (const rpcData of [null, [], {}, { ok: true, property_id: 'bad', home_id: id(500), reused: false }, { ok: true, property_id: id(10), home_id: id(999), reused: false }, { ok: true, property_id: id(10), home_id: id(500), reused: 'true' }]) {
    const f = fixture([], { rpcData }); await assert.rejects(createNativeProperty(f.client, input(), f.context));
    assert.deepEqual(f.calls.saved, []); assert.equal(f.calls.rpc.length, 1); assert.equal(f.calls.writes.length, 0);
  }
});
test('linked cleaning details cannot overwrite RoyalSTR master identity or drop its link', async () => {
  const f = fixture([property(1, { rs_property_id: id(500) })]);
  assert.equal((await readNativeProperties(f.client, f.context))[0].masterHomeId, id(500));
  await assert.rejects(editNativeProperty(f.client, { propertyId: id(1), expectedUpdatedAt: time, name: 'Competing identity', address: '', timezone: 'America/Edmonton' }, f.context), /RoyalSTR master/);
  assert.equal(f.calls.writes.length, 0);
  await editNativeProperty(f.client, { propertyId: id(1), expectedUpdatedAt: time, name: 'Property 1', address: '', timezone: 'America/Toronto', configuration: { ...config, standard_fee: 85 } }, f.context);
  assert.equal(f.calls.writes.length, 1); assert.ok(!Object.hasOwn(f.calls.writes[0].value, 'rs_property_id'));
});
test('primary activation UI only selects master homes and explicit unlinked existing configurations', async () => {
  const component = await readFile(join(project, 'src/manager/NativeManagementControls.tsx'), 'utf8');
  assert.match(component, /management\.getMasterHomes\(\)/);
  assert.match(component, /RoyalSTR master home/);
  assert.match(component, /existingPropertyId/);
  assert.match(component, /state\.masterHomeId === null/);
  assert.match(component, /No automatic name\/address matching/);
  assert.match(component, /manual and non Airbnb homes are supported/);
  assert.match(component, /Hospitable is optional/);
  assert.match(component, /Create or complete the master property profile in RoyalSTR first/);
  assert.match(component, /The RoyalSTR master profile is retained/);
});

test('archived unlinked configurations remain explicitly recoverable and require visible reactivation confirmation', async () => {
  const component = await readFile(join(project, 'src/manager/NativeManagementControls.tsx'), 'utf8');
  const selector = component.slice(component.indexOf('Existing unlinked cleaning configuration'), component.indexOf('Name and address come from'));
  assert.match(selector, /state\.masterHomeId === null && state\.id\.toLowerCase\(\) !== PINNED_SETON_PROPERTY/);
  assert.doesNotMatch(selector, /state\.archivedAt === null/);
  assert.match(selector, /archived, will reactivate/);
  const activation = component.slice(component.indexOf('const home = homes.find'), component.indexOf("setError(''); setNotice(''); setSaving(true);", component.indexOf('const home = homes.find')));
  assert.match(activation, /existing\.masterHomeId !== null \|\| existing\.id\.toLowerCase\(\) === PINNED_SETON_PROPERTY/);
  assert.doesNotMatch(activation, /existing\.archivedAt !== null/);
  assert.match(activation, /This archived configuration will also be reactivated/);
  assert.ok(activation.indexOf('window.confirm') < activation.indexOf('This archived configuration will also be reactivated'));
});
