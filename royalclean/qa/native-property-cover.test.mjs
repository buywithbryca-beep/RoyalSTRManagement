import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const temp = await mkdtemp(join(tmpdir(), 'native-property-cover-'));
after(() => rm(temp, { recursive: true, force: true }));
const { build } = createRequire(join(root, 'package.json'))('esbuild');
await build({ entryPoints: [join(root, 'src/manager/nativePropertyCover.ts')], outfile: join(temp, 'service.mjs'), bundle: true, platform: 'node', format: 'esm', logLevel: 'silent' });
const { readNativePropertyCover: read, saveNativePropertyCover: save, PropertyCoverError } = await import(pathToFileURL(join(temp, 'service.mjs')));

const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const propertyId = id(1), requestId = id(2), adminId = id(99), homeId = id(50);
const oldPath = `${propertyId}/${id(3)}.jpg`;
const expectedPath = `${propertyId}/${requestId}.jpg`;
const secret = 'PRIVATE SERVER TOKEN https://private.invalid/file?token=SECRET jwt=SECRET';
const signatures = {
  'image/jpeg': [0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  'image/png': [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0],
  'image/webp': [0x52, 0x49, 0x46, 0x46, 8, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20],
};
function photo(type = 'image/jpeg', options = {}) {
  const bytes = new Uint8Array(options.size ?? 32);
  bytes.set((options.bytes ?? signatures[type] ?? [1, 2, 3]).slice(0, bytes.length));
  return new File([bytes], options.name ?? '../../not-a-safe-filename.exe', { type });
}
function fixture(options = {}) {
  const tables = {
    properties: [{ id: propertyId, name: 'Seton Social', archived_at: null, updated_at: '2026-12-06T00:00:00Z', photo_path: oldPath, rs_property_id: homeId, default_template_id: id(60), address: 'Private native address' }],
    profiles: [{ id: adminId, full_name: 'Admin', role: options.role ?? 'admin', active: options.active ?? true, must_change_password: options.mustChangePassword ?? false, is_test: false }],
    rs_properties: [{ id: homeId, name: 'Master Home', contact: 'Private canonical contact' }],
    jobs: [{ id: id(70), property_id: propertyId, snapshot: 'Historical original' }],
    reference_photos: [{ id: id(80), property_id: propertyId, storage_path: oldPath }],
  };
  const objects = new Set([oldPath]);
  const calls = { auth: 0, rpc: [], reads: [], writes: [], uploads: [], removes: [], events: [] };
  const ctx = { tables, objects, calls };
  class Query {
    constructor(table) { this.table = table; this.filters = []; this.bound = null; this.one = false; }
    select(columns) { assert.ok(!columns.includes('*')); this.columns = columns.split(','); return this; }
    eq(field, value) { this.filters.push({ method: 'eq', field, value }); return this; }
    is(field, value) { this.filters.push({ method: 'is', field, value }); return this; }
    limit(n) { this.bound = n; return this; }
    maybeSingle() { this.one = true; return this; }
    single() { this.one = true; return this; }
    update(value) { this.patch = value; return this; }
    async result() {
      assert.ok(['profiles', 'properties'].includes(this.table), `Unapproved table access: ${this.table}`);
      if (this.patch) {
        assert.equal(this.table, 'properties');
        calls.writes.push({ table: this.table, patch: this.patch, filters: this.filters, columns: this.columns, auth: calls.auth });
        calls.events.push('update');
        options.beforeUpdate?.(ctx);
        if (options.writeThrow) throw Error(secret);
        if (options.writeError) return { data: null, error: { code: '42501', message: secret } };
        const matched = options.zeroMatch ? [] : tables[this.table].filter(row => this.filters.every(f => row[f.field] === f.value));
        matched.forEach(row => Object.assign(row, this.patch, { updated_at: '2026-12-06T00:00:01Z' }));
        options.afterUpdate?.(ctx);
        if (options.writeThrowAfterSave) throw Error(secret);
        if (options.writeSavedWithoutReceipt) return { data: null, error: { message: secret } };
        if (Object.hasOwn(options, 'writeReceipt')) return { data: options.writeReceipt, error: null };
        return { data: matched[0] ? { id: matched[0].id } : null, error: null };
      }
      calls.reads.push({ table: this.table, columns: this.columns, filters: this.filters, bound: this.bound, one: this.one, auth: calls.auth });
      calls.events.push(`read:${this.table}`);
      const number = calls.reads.filter(call => call.table === 'properties').length;
      if (this.table === 'properties') {
        options.onPropertyRead?.({ ...ctx, number });
        if (options.propertyReadThrowAt === number) throw Error(secret);
        if (options.propertyReadErrorAt === number) return { data: null, error: { message: secret } };
      }
      if (this.table === 'profiles' && options.profileError) return { data: null, error: { message: secret } };
      let rows = tables[this.table].filter(row => this.filters.every(f => row[f.field] === f.value));
      if (this.bound !== null) rows = rows.slice(0, this.bound);
      let row = rows[0] ? Object.fromEntries(this.columns.map(column => [column, rows[0][column]])) : null;
      if (this.table === 'properties') row = options.propertyResponse?.(row, { ...ctx, number }) ?? row;
      return { data: row, error: null };
    }
    then(resolve, reject) { return this.result().then(resolve, reject); }
  }
  const client = {
    auth: { async getUser() {
      calls.auth++; calls.events.push('auth');
      if (options.authThrows) throw Error(secret);
      options.onAuth?.(ctx);
      return options.denyAuthAt && calls.auth >= options.denyAuthAt
        ? { data: { user: null }, error: { message: secret } }
        : { data: { user: { id: adminId } }, error: null };
    } },
    from(table) { return new Query(table); },
    async rpc(name, args) {
      assert.equal(name, 'is_admin'); assert.equal(args, undefined);
      calls.rpc.push(name);
      return { data: options.adminCheck !== false, error: options.adminError ? { message: secret } : null };
    },
    storage: { from(bucket) {
      assert.equal(bucket, 'reference-photos');
      return {
        async upload(path, file, config) {
          calls.uploads.push({ bucket, path, file, config, auth: calls.auth }); calls.events.push('upload');
          options.onUpload?.(ctx);
          if (options.uploadStoresBeforeError) objects.add(path);
          if (options.uploadThrows) throw Error(secret);
          if (options.uploadError) return { data: null, error: { message: secret } };
          if (objects.has(path) && !options.uploadStoresBeforeError) return { data: null, error: { message: secret, statusCode: '409' } };
          objects.add(path);
          return Object.hasOwn(options, 'uploadResponse') ? options.uploadResponse : { data: { path }, error: null };
        },
        remove(paths) { calls.removes.push(paths); throw Error('Automatic storage deletion is forbidden'); },
      };
    } },
  };
  return { ...ctx, client };
}
function untouched(f) {
  assert.equal(f.calls.uploads.length, 0);
  assert.equal(f.calls.writes.length, 0);
  assert.equal(f.calls.removes.length, 0);
}
async function uncertainty(promise) {
  await assert.rejects(promise, error => {
    assert.ok(error instanceof PropertyCoverError);
    assert.match(error.message, new RegExp(`Retain request ID ${requestId}`));
    assert.match(error.message, /not atomic/);
    assert.match(error.message, /refresh and reconcile/);
    assert.match(error.message, /No automatic retry runs/);
    assert.doesNotMatch(error.message, /PRIVATE|SECRET|private\.invalid|jwt=/);
    return true;
  });
}

test('read uses a fresh same-client administrator and only bounded exact native cover columns', async () => {
  const f = fixture(); const state = await read(f.client, propertyId);
  assert.deepEqual(state, { id: propertyId, name: 'Seton Social', updatedAt: '2026-12-06T00:00:00Z', photoPath: oldPath });
  assert.equal(f.calls.auth, 1); assert.deepEqual(f.calls.rpc, ['is_admin']);
  const [query] = f.calls.reads.filter(call => call.table === 'properties');
  assert.deepEqual(query.columns, ['id', 'name', 'archived_at', 'updated_at', 'photo_path']);
  assert.equal(query.bound, 1); assert.equal(query.one, true);
  assert.deepEqual(query.filters, [{ method: 'eq', field: 'id', value: propertyId }, { method: 'is', field: 'archived_at', value: null }]);
  untouched(f);
});

test('invalid property UUIDs and URL/path inputs fail without querying or mutating', async () => {
  for (const value of ['', '../bad', 'https://example.invalid/photo.jpg', `${propertyId}/extra`, null]) {
    const f = fixture(); await assert.rejects(read(f.client, value), PropertyCoverError);
    assert.equal(f.calls.auth, 0); untouched(f);
  }
});

test('read rejects unauthenticated, inactive, cleaner, password-change and unconfirmed administrators', async () => {
  for (const options of [{ denyAuthAt: 1 }, { active: false }, { role: 'cleaner' }, { mustChangePassword: true }, { adminCheck: false }, { adminError: true }, { profileError: true }, { authThrows: true }]) {
    const f = fixture(options); await assert.rejects(read(f.client, propertyId), /active OPS administrator/);
    assert.equal(f.calls.reads.filter(call => call.table === 'properties').length, 0); untouched(f);
  }
});

test('read refuses archived, missing and wrong-ID rows without side effects', async () => {
  for (const mode of ['archived', 'missing', 'wrong-id', 'unexpected-archived']) {
    const options = {};
    if (mode === 'wrong-id') options.propertyResponse = row => ({ ...row, id: id(999) });
    if (mode === 'unexpected-archived') options.propertyResponse = row => ({ ...row, archived_at: 'now' });
    const f = fixture(options);
    if (mode === 'archived') f.tables.properties[0].archived_at = 'now';
    if (mode === 'missing') f.tables.properties = [];
    await assert.rejects(read(f.client, propertyId), /archived|accessible/); untouched(f);
  }
});

test('read rejects malformed native state and sanitizes backend and transport errors', async () => {
  for (const patch of [{ name: null }, { updated_at: '' }, { updated_at: 'invalid' }, { photo_path: {} }]) {
    const f = fixture(); Object.assign(f.tables.properties[0], patch);
    await assert.rejects(read(f.client, propertyId), PropertyCoverError); untouched(f);
  }
  for (const options of [{ propertyReadThrowAt: 1 }, { propertyReadErrorAt: 1 }]) {
    const f = fixture(options);
    await assert.rejects(read(f.client, propertyId), error => error instanceof PropertyCoverError && !error.message.includes(secret)); untouched(f);
  }
});

test('save validates the retained request UUID and the opened native snapshot', async () => {
  const f = fixture(); const opened = await read(f.client, propertyId);
  for (const request of ['', '../request', 'https://invalid.example/key', `${requestId}.jpg`]) await assert.rejects(save(f.client, opened, request, photo()), PropertyCoverError);
  for (const state of [null, {}, { ...opened, id: '../bad' }, { ...opened, updatedAt: 'invalid' }]) await assert.rejects(save(f.client, state, requestId, photo()), PropertyCoverError);
  untouched(f);
});

test('save permits only local File input and strict JPEG/PNG/WebP MIME types', async () => {
  const f = fixture(); const opened = await read(f.client, propertyId);
  for (const file of ['https://example.invalid/file.jpg', null, { type: 'image/jpeg', size: 32 }, new Blob([new Uint8Array(signatures['image/jpeg'])], { type: 'image/jpeg' }), photo('image/svg+xml'), photo('image/gif'), photo('video/mp4'), photo('application/octet-stream'), photo('image/jpg')]) {
    await assert.rejects(save(f.client, opened, requestId, file), PropertyCoverError);
  }
  untouched(f);
});

test('save rejects empty and over-10-MB files before any upload', async () => {
  const f = fixture(); const opened = await read(f.client, propertyId);
  for (const file of [photo('image/jpeg', { size: 0 }), photo('image/jpeg', { size: 10 * 1024 * 1024 + 1 })]) await assert.rejects(save(f.client, opened, requestId, file), /non-empty photograph up to 10 MB/);
  untouched(f);
});

test('save checks byte signatures, including mismatched MIME and truncated or unrelated RIFF files', async () => {
  const f = fixture(); const opened = await read(f.client, propertyId);
  for (const [type, bytes] of [['image/jpeg', signatures['image/png']], ['image/png', signatures['image/jpeg']], ['image/webp', [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x41, 0x56, 0x49, 0x20]], ['image/jpeg', [0xff, 0xd8]], ['image/png', [0x89, 0x50]], ['image/webp', signatures['image/webp'].slice(0, 12)], ['image/jpeg', [0x3c, 0x73, 0x76, 0x67]]]) {
    await assert.rejects(save(f.client, opened, requestId, photo(type, { bytes, size: bytes.length })), /bytes do not match/);
  }
  untouched(f);
});

test('file inspection errors are sanitized and cannot trigger upload', async () => {
  const f = fixture(); const opened = await read(f.client, propertyId); const file = photo();
  file.slice = () => ({ async arrayBuffer() { throw Error(secret); } });
  await assert.rejects(save(f.client, opened, requestId, file), error => error instanceof PropertyCoverError && /could not be inspected/.test(error.message) && !error.message.includes(secret)); untouched(f);
});

test('all supported MIME types use native UUID paths, never filenames, URLs or overwrite', async () => {
  for (const [type, extension] of [['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/webp', 'webp']]) {
    const f = fixture(); const opened = await read(f.client, propertyId); const file = photo(type);
    const message = await save(f.client, opened, requestId, file);
    assert.match(message, /saved and read back/);
    assert.equal(f.calls.uploads.length, 1);
    assert.deepEqual(f.calls.uploads[0], { bucket: 'reference-photos', path: `${propertyId}/${requestId}.${extension}`, file, config: { contentType: type, upsert: false }, auth: 2 });
    assert.equal(f.tables.properties[0].photo_path, `${propertyId}/${requestId}.${extension}`);
    assert.equal(f.calls.removes.length, 0);
  }
});

test('exactly 10 MB is accepted and signature inspection reads only 16 bytes', async () => {
  const f = fixture(); const opened = await read(f.client, propertyId); const file = photo('image/jpeg', { size: 10 * 1024 * 1024 });
  const slice = file.slice.bind(file); const slices = [];
  file.slice = (start, end) => { slices.push([start, end]); return slice(start, end); };
  await save(f.client, opened, requestId, file); assert.deepEqual(slices, [[0, 16]]);
});

test('save authenticates freshly immediately before upload, update and final readback', async () => {
  const f = fixture(); const opened = await read(f.client, propertyId); await save(f.client, opened, requestId, photo());
  assert.equal(f.calls.auth, 4); assert.deepEqual(f.calls.rpc, Array(4).fill('is_admin'));
  assert.deepEqual(f.calls.events, ['auth', 'read:profiles', 'read:properties', 'auth', 'read:profiles', 'read:properties', 'upload', 'auth', 'read:profiles', 'read:properties', 'update', 'auth', 'read:profiles', 'read:properties']);
});

test('revoked session, role, active status and admin RPC prevent any upload', async () => {
  for (const mode of ['session', 'role', 'active', 'rpc']) {
    const options = {}; const f = fixture(options); const opened = await read(f.client, propertyId);
    if (mode === 'session') options.denyAuthAt = 2;
    if (mode === 'role') f.tables.profiles[0].role = 'cleaner';
    if (mode === 'active') f.tables.profiles[0].active = false;
    if (mode === 'rpc') options.adminCheck = false;
    await assert.rejects(save(f.client, opened, requestId, photo()), /active OPS administrator/); untouched(f);
  }
});

test('every opened field and the unarchived row must still match before upload', async () => {
  for (const patch of [{ name: 'Renamed' }, { updated_at: '2026-12-06T01:00:00Z' }, { photo_path: `${propertyId}/${id(400)}.png` }, { archived_at: 'now' }]) {
    const f = fixture(); const opened = await read(f.client, propertyId); Object.assign(f.tables.properties[0], patch);
    await assert.rejects(save(f.client, opened, requestId, photo()), /changed|archived/); untouched(f);
  }
});

test('upload receipt must contain the exact requested data.path before any DB write', async () => {
  for (const uploadResponse of [{ data: null, error: null }, { data: {}, error: null }, { data: { path: `${propertyId}/${id(444)}.jpg` }, error: null }, { data: { path: 'https://private.invalid/photo.jpg' }, error: null }, { data: { path: expectedPath }, error: { message: secret } }]) {
    const f = fixture({ uploadResponse }); const opened = await read(f.client, propertyId);
    await uncertainty(save(f.client, opened, requestId, photo()));
    assert.equal(f.calls.uploads.length, 1); assert.equal(f.calls.writes.length, 0); assert.equal(f.tables.properties[0].photo_path, oldPath); assert.equal(f.calls.removes.length, 0);
  }
});

test('upload failures and ambiguous transport retain request ID without retry or cleanup', async () => {
  for (const options of [{ uploadError: true }, { uploadThrows: true }, { uploadThrows: true, uploadStoresBeforeError: true }, { uploadError: true, uploadStoresBeforeError: true }]) {
    const f = fixture(options); const opened = await read(f.client, propertyId);
    await uncertainty(save(f.client, opened, requestId, photo()));
    assert.equal(f.calls.uploads.length, 1); assert.equal(f.calls.writes.length, 0); assert.equal(f.calls.removes.length, 0); assert.ok(f.objects.has(oldPath));
    if (options.uploadStoresBeforeError) assert.ok(f.objects.has(expectedPath));
  }
});

test('an existing request object is never overwritten or deleted to permit retry', async () => {
  const f = fixture(); f.objects.add(expectedPath); const opened = await read(f.client, propertyId);
  await uncertainty(save(f.client, opened, requestId, photo()));
  assert.equal(f.calls.uploads.length, 1); assert.equal(f.calls.uploads[0].config.upsert, false); assert.equal(f.calls.writes.length, 0); assert.equal(f.calls.removes.length, 0); assert.ok(f.objects.has(expectedPath));
});

test('changed or archived property after upload leaves both stored files and sends no DB update', async () => {
  for (const patch of [{ photo_path: `${propertyId}/${id(444)}.webp` }, { updated_at: '2026-12-06T02:00:00Z' }, { name: 'Concurrent rename' }, { archived_at: 'now' }]) {
    const f = fixture({ onUpload({ tables }) { Object.assign(tables.properties[0], patch); } }); const opened = await read(f.client, propertyId);
    await uncertainty(save(f.client, opened, requestId, photo()));
    assert.equal(f.calls.writes.length, 0); assert.equal(f.calls.uploads.length, 1); assert.ok(f.objects.has(oldPath)); assert.ok(f.objects.has(expectedPath)); assert.equal(f.calls.removes.length, 0);
  }
});

test('post-upload authorization is fresh, including active-profile and admin checks', async () => {
  for (const mode of ['session', 'active', 'role', 'rpc']) {
    const options = { onUpload({ tables }) {
      if (mode === 'session') options.denyAuthAt = 3;
      if (mode === 'active') tables.profiles[0].active = false;
      if (mode === 'role') tables.profiles[0].role = 'cleaner';
      if (mode === 'rpc') options.adminCheck = false;
    } };
    const f = fixture(options); const opened = await read(f.client, propertyId);
    await uncertainty(save(f.client, opened, requestId, photo())); assert.equal(f.calls.writes.length, 0); assert.equal(f.tables.properties[0].photo_path, oldPath);
  }
});

test('native update patches ONLY photo_path with exact ID, timestamp, old path and unarchived CAS', async () => {
  for (const previous of [oldPath, null]) {
    const f = fixture(); f.tables.properties[0].photo_path = previous; const opened = await read(f.client, propertyId);
    await save(f.client, opened, requestId, photo());
    assert.equal(f.calls.writes.length, 1);
    assert.deepEqual(f.calls.writes[0], { table: 'properties', patch: { photo_path: expectedPath }, columns: ['id'], auth: 3, filters: [
      { method: 'eq', field: 'id', value: propertyId },
      { method: 'eq', field: 'updated_at', value: opened.updatedAt },
      { method: 'is', field: 'archived_at', value: null },
      { method: previous === null ? 'is' : 'eq', field: 'photo_path', value: previous },
    ] });
  }
});

test('CAS rejects concurrent timestamp, old-path and archive changes after the final prewrite read', async () => {
  for (const patch of [{ updated_at: '2026-12-06T03:00:00Z' }, { photo_path: `${propertyId}/${id(444)}.jpg` }, { archived_at: 'now' }]) {
    const f = fixture({ beforeUpdate({ tables }) { Object.assign(tables.properties[0], patch); } }); const opened = await read(f.client, propertyId);
    await uncertainty(save(f.client, opened, requestId, photo()));
    assert.equal(f.calls.writes.length, 1); assert.notEqual(f.tables.properties[0].photo_path, expectedPath); assert.equal(f.calls.removes.length, 0);
  }
});

test('RLS denial, zero-match and write transport errors never claim success or retry', async () => {
  for (const options of [{ writeError: true }, { zeroMatch: true }, { writeThrow: true }]) {
    const f = fixture(options); const opened = await read(f.client, propertyId);
    await uncertainty(save(f.client, opened, requestId, photo()));
    assert.equal(f.calls.uploads.length, 1); assert.equal(f.calls.writes.length, 1); assert.equal(f.calls.removes.length, 0); assert.equal(f.tables.properties[0].photo_path, oldPath);
  }
});

test('a missing or wrong selected native ID is not an acknowledged save', async () => {
  for (const writeReceipt of [null, {}, { id: id(444) }, []]) {
    const f = fixture({ writeReceipt }); const opened = await read(f.client, propertyId);
    await uncertainty(save(f.client, opened, requestId, photo())); assert.equal(f.calls.writes.length, 1);
  }
});

test('a completed but unacknowledged DB write remains uncertain and is reconciled only by reading', async () => {
  for (const options of [{ writeSavedWithoutReceipt: true }, { writeThrowAfterSave: true }]) {
    const f = fixture(options); const opened = await read(f.client, propertyId);
    await uncertainty(save(f.client, opened, requestId, photo()));
    const refreshed = await read(f.client, propertyId); assert.equal(refreshed.photoPath, expectedPath);
    await assert.rejects(save(f.client, refreshed, requestId, photo()), /already the current property photograph/);
    assert.equal(f.calls.uploads.length, 1); assert.equal(f.calls.writes.length, 1); assert.equal(f.calls.removes.length, 0);
  }
});

test('success requires fresh readback of the same unarchived property and exact saved path', async () => {
  for (const mode of ['wrong-path', 'archived', 'missing', 'wrong-id', 'read-denied', 'read-throws', 'auth']) {
    const options = { afterUpdate({ tables }) {
      if (mode === 'wrong-path') tables.properties[0].photo_path = oldPath;
      if (mode === 'archived') tables.properties[0].archived_at = 'now';
      if (mode === 'missing') tables.properties = [];
    } };
    if (mode === 'wrong-id') options.propertyResponse = (row, { number }) => number === 4 ? { ...row, id: id(444) } : row;
    if (mode === 'read-denied') options.propertyReadErrorAt = 4;
    if (mode === 'read-throws') options.propertyReadThrowAt = 4;
    if (mode === 'auth') options.denyAuthAt = 4;
    const f = fixture(options); const opened = await read(f.client, propertyId);
    await uncertainty(save(f.client, opened, requestId, photo())); assert.equal(f.calls.writes.length, 1); assert.equal(f.calls.uploads.length, 1);
  }
});

test('Seton Social cover replacement preserves canonical identity, pinned template, history and prior objects', async () => {
  const f = fixture(); const before = structuredClone(f.tables); const opened = await read(f.client, propertyId);
  const message = await save(f.client, opened, requestId, photo());
  assert.equal(f.tables.properties.length, 1);
  for (const key of ['id', 'name', 'rs_property_id', 'default_template_id', 'address']) assert.equal(f.tables.properties[0][key], before.properties[0][key]);
  for (const table of ['rs_properties', 'jobs', 'reference_photos', 'profiles']) assert.deepEqual(f.tables[table], before[table]);
  assert.ok(f.objects.has(oldPath)); assert.ok(f.objects.has(expectedPath)); assert.equal(f.calls.removes.length, 0);
  assert.match(message, /Previous stored photographs were retained/); assert.match(message, /historical files were not changed/);
});

test('caller state mutation while inspecting the file cannot redirect the request to another property', async () => {
  const f = fixture(); const opened = await read(f.client, propertyId); const file = photo(); const slice = file.slice.bind(file);
  file.slice = (...args) => { opened.id = id(444); opened.photoPath = 'https://invalid.example/foreign.jpg'; return slice(...args); };
  await save(f.client, opened, requestId, file);
  assert.equal(f.calls.uploads[0].path, expectedPath); assert.equal(f.calls.writes[0].filters[0].value, propertyId);
});

test('all property reads stay exact-ID, bounded and minimal, including verification reads', async () => {
  const f = fixture(); const opened = await read(f.client, propertyId); await save(f.client, opened, requestId, photo());
  const reads = f.calls.reads.filter(call => call.table === 'properties'); assert.equal(reads.length, 4);
  assert.ok(reads.every(call => call.bound === 1 && call.one && call.columns.join(',') === 'id,name,archived_at,updated_at,photo_path' && call.filters.some(f => f.field === 'id' && f.value === propertyId)));
  assert.deepEqual([...new Set(f.calls.reads.map(call => call.table))].sort(), ['profiles', 'properties']);
});

test('service has no new provider, master/job/reference write, deletion, public URL or retry mechanism', async () => {
  const source = await readFile(join(root, 'src/manager/nativePropertyCover.ts'), 'utf8');
  assert.match(source, /readOpsManagerIdentity\(client\)/);
  assert.match(source, /upsert: false/);
  assert.match(source, /uploaded\.path === path/);
  assert.match(source, /update\(\{ photo_path: path \}\)/);
  assert.doesNotMatch(source, /createClient|import\.meta\.env|process\.env|service_role|\.remove\(|\.delete\(|\.upsert\(|getPublicUrl|createSignedUrl|localStorage|sessionStorage|setTimeout|setInterval|fetch\(/);
  assert.doesNotMatch(source, /\.from\('(?:rs_properties|jobs|reference_photos|templates)'\)/);
});
