// Offline execution of the actual Edge handle() with an injected SDK only.
// No network, live JWT, database, Storage, provider, deployment or user operation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { transform } from 'esbuild';

const source = await readFile(new URL('../supabase/functions/tenouttaten-internal/index.ts', import.meta.url), 'utf8');
const code = (await transform(source.replace(/^import[^\n]*\n/gm, '').replace('Deno.serve(handle)', ''), { loader: 'ts', format: 'cjs' })).code;
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const TOKEN = 'a'.repeat(43), ORIGINAL = 'b'.repeat(43);
const digest = value => createHash('sha256').update(value).digest('hex');
const JOB = id(1), PROPERTY = id(2), CLEANER = id(3), SESSION = id(4), LINK = id(5), PHOTO = id(6);
const PATH = `${JOB}/${PHOTO}.jpg`;
function fixture(options = {}) {
  const calls = [];
  const scope = { id: SESSION, link_id: LINK, job_id: JOB, property_id: PROPERTY, cleaner_id: CLEANER, home_id: id(7), status: 'in_progress', checked_in_at: null, checked_out_at: null, launch_kind: options.legacy ? 'seton_invite' : 'admin_job', launched_by: options.legacy ? null : id(8) };
  const rows = {
    tenouttaten_internal_sessions: [{ id: SESSION, link_id: LINK, job_id: JOB, token_hash: digest(options.original ? TOKEN : ORIGINAL), admin_token_hash: digest(TOKEN) }],
    tenouttaten_internal_uploads: options.reservation ? [{ id: id(9), session_id: options.foreignReservation ? id(10) : SESSION, bucket: 'job-photos', path: PATH }] : [],
    photos: options.missingPhoto ? [] : [{ id: PHOTO, job_id: options.foreignPhoto ? id(11) : JOB, property_id: PROPERTY, storage_path: PATH }],
  };
  const svc = {
    from(table) {
      const filters = [];
      const q = { select() { return q; }, eq(key, value) { filters.push([key, value]); return q; }, is(key, value) { return q.eq(key, value); }, limit() { return q; }, async maybeSingle() {
        calls.push(['read', table, filters]);
        return { data: (rows[table] ?? []).find(row => filters.every(([key, value]) => row[key] === value)) ?? null, error: null };
      } };
      return q;
    },
    async rpc(name) {
      calls.push(['rpc', name]);
      if (name === 'tenouttaten_internal_assert') return { data: { ...scope, ...(options.changedScope && calls.filter(call => call[0] === 'rpc' && call[1] === name).length > 1 ? { cleaner_id: id(12) } : {}) }, error: null };
      if (name === 'tenouttaten_internal_review') return { data: { ok: true }, error: null };
      throw Error(`Unexpected RPC ${name}`);
    },
    storage: { from(bucket) { return {
      async info(path) { calls.push(['info', bucket, path]); return { data: { name: path, bucketId: bucket, size: options.invalidSize ? 0 : 512, contentType: options.invalidMime ? 'application/octet-stream' : 'image/jpeg' }, error: null }; },
      async createSignedUrl(path) { calls.push(['sign', bucket, path]); return { data: { signedUrl: 'https://storage.example.test/exact-private-file' }, error: null }; },
    }; } },
  };
  const module = { exports: {} };
  const manager = action => async () => { calls.push(['manager', action]); return { data: { authorized: true }, error: null }; };
  const bindings = {
    createClient: () => svc,
    sendSms: () => { throw Error('No SMS'); }, smsReady: () => false,
    createManagerActions: () => ({ snapshot: manager('snapshot'), download: manager('download'), review: manager('review') }),
    createResetActions: () => () => { throw Error('No reset'); },
    createAdminTestLaunch: () => () => { throw Error('No admin launch'); },
    createDelegatedManagerActions: () => ({}), mergeManagerPayloads: () => { throw Error('No admin projection'); },
    Deno: { env: { get: () => undefined } },
  };
  new Function('module', 'exports', ...Object.keys(bindings), code)(module, module.exports, ...Object.values(bindings));
  return { calls, async request(action, extra = {}) {
    const response = await module.exports.handle(new Request('https://edge.example.test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, session_token: TOKEN, ...extra }) }));
    return { status: response.status, body: await response.json() };
  } };
}

test('actual gateway: a legacy admin-token alias cannot read or review invitation-wide jobs', async () => {
  for (const action of ['manager_snapshot', 'manager_download', 'manager_review', 'review']) {
    const f = fixture({ legacy: true }); const result = await f.request(action);
    assert.equal(result.status, 403); assert.equal(result.body.error.code, 'NOT_ALLOWED');
    assert.ok(!f.calls.some(call => call[0] === 'manager' || call[1] === 'tenouttaten_internal_review'));
  }
});

test('actual gateway: the original private invitation token retains its existing manager and review behavior', async () => {
  for (const action of ['manager_snapshot', 'manager_download', 'manager_review', 'review']) {
    const f = fixture({ legacy: true, original: true }); const result = await f.request(action);
    assert.equal(result.status, 200); assert.equal(result.body.error, null);
    assert.ok(f.calls.some(call => call[0] === 'manager' || call[1] === 'tenouttaten_internal_review'));
  }
});

test('actual gateway: admin_job remains job-only even if its primary and alias hashes match', async () => {
  for (const action of ['manager_snapshot', 'manager_download', 'manager_review', 'review']) {
    const f = fixture({ original: true }); assert.equal((await f.request(action)).status, 403);
    assert.ok(!f.calls.some(call => call[0] === 'manager'));
  }
});

test('actual gateway: adoption preserves read-only access to an exact existing native job photo without inventing reservations', async () => {
  const f = fixture(); const result = await f.request('download', { bucket: 'job-photos', path: PATH });
  assert.equal(result.status, 200); assert.ok(result.body.data.signedUrl);
  assert.equal(f.calls.filter(call => call[0] === 'sign').length, 1);
  assert.equal(f.calls.filter(call => call[0] === 'info').length, 1);
  assert.deepEqual(f.calls.filter(call => call[0] === 'rpc').map(call => call[1]), ['tenouttaten_internal_assert', 'tenouttaten_internal_assert']);
  assert.doesNotMatch(source.slice(source.indexOf('async function existingNativePhoto'), source.indexOf('async function upload')), /\.insert\(|\.update\(|\.upsert\(|reserve_upload|register_photo/);
});

test('actual gateway: wrong-job, missing, changed-scope and malformed native objects never produce a signed URL', async () => {
  for (const options of [{ missingPhoto: true }, { foreignPhoto: true }, { invalidSize: true }, { invalidMime: true }, { changedScope: true }]) {
    const f = fixture(options); assert.ok([403, 409].includes((await f.request('download', { bucket: 'job-photos', path: PATH })).status));
    assert.ok(!f.calls.some(call => call[0] === 'sign'));
  }
  for (const path of [`${id(50)}/${PHOTO}.jpg`, `${JOB}/../${PHOTO}.jpg`, `${JOB}/not-a-uuid.jpg`]) {
    const f = fixture(); assert.equal((await f.request('download', { bucket: 'job-photos', path })).status, 403);
    assert.ok(!f.calls.some(call => call[0] === 'sign'));
  }
});

test('actual gateway: private invitation evidence and foreign session reservations retain ledger enforcement', async () => {
  for (const options of [{ legacy: true, original: true }, { reservation: true, foreignReservation: true }]) {
    const f = fixture(options); assert.equal((await f.request('download', { bucket: 'job-photos', path: PATH })).status, 403);
    assert.ok(!f.calls.some(call => call[0] === 'sign'));
  }
});

test('actual gateway: a read-only legacy photo exception cannot register evidence without a reserved upload', async () => {
  const f = fixture();
  const result = await f.request('rpc', { name: 'register_photo', args: { p_job_id: JOB, p_section_id: null, p_item_id: null, p_issue_id: null, p_type: 'room', p_path: PATH, p_caption: 'No reservation' } });
  assert.equal(result.status, 403);
  assert.ok(!f.calls.some(call => call[1] === 'register_photo' || call[0] === 'sign'));
});
