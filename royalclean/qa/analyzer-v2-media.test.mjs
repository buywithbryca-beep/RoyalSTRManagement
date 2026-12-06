import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const temp = await mkdtemp(path.join(root, 'node_modules', '.analyzer-v23-media-'));
after(() => rm(temp, { recursive: true, force: true }));
await build({ stdin: { contents: "export * from './src/analyzer/localApi.ts'; export * from './src/analyzer/contract.ts';", resolveDir: root }, bundle: true, platform: 'node', format: 'esm', target: 'node22', outfile: path.join(temp, 'api.mjs'), logLevel: 'silent' });
const { createLocalAnalyzerClient, createMemoryAnalyzerStore, DEMO_JOB_ID, emptyDraft, LocalPersistenceError } = await import(pathToFileURL(path.join(temp, 'api.mjs')).href);
const id = n => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const requestId = id(1);
const bytes = Uint8Array.of(255, 216, 255, 217, 42);
async function fixture(options = {}) {
  const store = options.store ?? createMemoryAnalyzerStore(); let generated = 1000;
  const client = createLocalAnalyzerClient({ store, uuid: () => id(generated++), ...options });
  await client.call({ action: 'start', job_id: DEMO_JOB_ID, request_id: requestId });
  const snapshot = () => store.transaction(state => ({ state, value: state }));
  return { client, store, snapshot };
}
async function attach(client, registered = true) {
  const meta = await client.storeMedia(requestId, Object.assign(new Blob([bytes], { type: 'image/jpeg' }), { name: 'exact-original.jpg' }), 'photo');
  if (registered) {
    await client.stageUpload(requestId, meta.capture_id);
    await client.call({ action: 'add_media', request_id: requestId, capture_id: meta.capture_id, kind: meta.kind, content_type: meta.content_type, size_bytes: meta.size_bytes, device_time: meta.device_time });
  }
  return meta;
}
const receipt = async client => (await client.call({ action: 'status', request_id: requestId })).receipt;

test('legacy V2 frame arrays migrate atomically to maps without changing IDs, bytes or candidate fields', async () => {
  const f = await fixture(); const meta = await attach(f.client);
  const originalDraft = { ...emptyDraft(), request_id: requestId, note: 'My observation', final: { title: 'Dirty title', description: 'Untouched', category: 'maintenance', urgency: 'critical' }, pending_action: { action: 'analyze', request_id: requestId, note: 'Same pending words', frames: [{ capture_id: meta.capture_id, jpegs: ['/9j/2Q=='] }] } };
  delete originalDraft.job_section_id;
  await f.store.transaction(state => { state.draft = originalDraft; return { state, value: null }; });
  const reopened = createLocalAnalyzerClient({ store: f.store });
  const got = await reopened.loadDraft();
  assert.equal(got.job_section_id, ''); assert.equal(got.request_id, requestId); assert.equal(got.revision, 0);
  assert.deepEqual(got.final, originalDraft.final); assert.equal(got.note, originalDraft.note);
  assert.deepEqual(got.pending_action.frames, { [meta.capture_id]: ['/9j/2Q=='] });
  assert.equal(got.pending_action.note, originalDraft.pending_action.note);
  assert.deepEqual(new Uint8Array(await (await reopened.readLocalBlob(meta.capture_id)).arrayBuffer()), bytes);
  assert.equal((await f.snapshot()).draft.pending_action.frames[meta.capture_id][0], '/9j/2Q==');
});

test('confirmed missing registered media is requeued under one new ID without changing receipt, request, bytes or final', async () => {
  const f = await fixture(); const meta = await attach(f.client);
  const confirmed = { ...await receipt(f.client), media: [] };
  const saved = await f.client.saveDraft({ ...emptyDraft(), request_id: requestId, final: { title: 'Dirty', description: 'Mine', category: 'safety', urgency: 'critical' }, pending_action: { action: 'analyze', request_id: requestId, note: 'Same observation', frames: { [meta.capture_id]: ['/9j/2Q=='] } } });
  const serverBefore = (await f.snapshot()).requests;
  const got = await f.client.reconcileReceiptMedia(confirmed);
  assert.equal(got.length, 1); assert.notEqual(got[0].capture_id, meta.capture_id); assert.equal(got[0].previous_capture_id, meta.capture_id);
  assert.equal(got[0].request_id, requestId); assert.equal(got[0].status, 'local'); assert.equal(got[0].device_time, meta.device_time); assert.equal(got[0].name, meta.name);
  assert.equal(await f.client.readLocalBlob(meta.capture_id), null);
  assert.deepEqual(new Uint8Array(await (await f.client.readLocalBlob(got[0].capture_id)).arrayBuffer()), bytes);
  assert.deepEqual((await f.snapshot()).requests, serverBefore); assert.deepEqual(confirmed.media, []);
  const draft = await f.client.loadDraft(); assert.deepEqual(draft.final, saved.final); assert.equal(draft.pending_action.note, 'Same observation');
  assert.deepEqual(draft.pending_action.frames, { [got[0].capture_id]: ['/9j/2Q=='] });
  assert.deepEqual(await f.client.reconcileReceiptMedia(confirmed), got);
});

test('never registered local/staged/error originals keep their stable capture IDs', async () => {
  const f = await fixture(); const pending = await attach(f.client, false); const staged = await attach(f.client, false);
  await f.client.stageUpload(requestId, staged.capture_id);
  const failed = await attach(f.client, false);
  await f.client.updateLocalMedia({ ...failed, status: 'error', error: 'Original retained' });
  const before = await f.client.listLocalMedia(requestId);
  const got = await f.client.reconcileReceiptMedia(await receipt(f.client));
  assert.deepEqual(got, before); assert.equal(got[0].capture_id, pending.capture_id);
});

test('explicit removals and terminal/analyzing receipts do not requeue registered originals', async () => {
  for (const state of ['open', 'analyzing', 'submitted', 'failed', 'revoked', 'discarded']) {
    const f = await fixture(); const meta = await attach(f.client);
    const confirmed = { ...await receipt(f.client), state, media: [] };
    const got = await f.client.reconcileReceiptMedia(confirmed, state === 'open' ? meta.capture_id : undefined);
    assert.equal(got[0].capture_id, meta.capture_id); assert.equal(got[0].status, 'registered');
    assert.ok(await f.client.readLocalBlob(meta.capture_id));
  }
});

test('remote capture without local bytes stays in the authoritative receipt without a fake local file', async () => {
  const f = await fixture(); const confirmed = { ...await receipt(f.client), media: [{ capture_id: id(900), kind: 'photo' }] };
  assert.deepEqual(await f.client.reconcileReceiptMedia(confirmed), []);
  assert.deepEqual(confirmed.media, [{ capture_id: id(900), kind: 'photo' }]);
  assert.equal(await f.client.readLocalBlob(id(900)), null);
});

test('atomic reconciliation refusal retains original ID, pending candidate and original bytes', async () => {
  const backing = createMemoryAnalyzerStore(); let refuse = false;
  const store = { transaction(operation) { return backing.transaction(state => { const next = operation(state); if (refuse) throw new LocalPersistenceError('Injected requeue quota failure'); return next; }); } };
  const f = await fixture({ store }); const meta = await attach(f.client);
  const confirmed = { ...await receipt(f.client), media: [] };
  const before = await f.snapshot(); refuse = true;
  await assert.rejects(f.client.reconcileReceiptMedia(confirmed), LocalPersistenceError); refuse = false;
  assert.deepEqual(await f.client.listLocalMedia(requestId), [before.media[meta.capture_id].metadata]);
  assert.deepEqual(new Uint8Array(await (await f.client.readLocalBlob(meta.capture_id)).arrayBuffer()), bytes);
});

test('reconciliation refuses cross-job receipts without changing device storage', async () => {
  const f = await fixture(); const meta = await attach(f.client);
  await assert.rejects(f.client.reconcileReceiptMedia({ ...await receipt(f.client), job_id: id(999), media: [] }), error => error.body.error.code === 'NOT_YOUR_JOB');
  assert.ok(await f.client.readLocalBlob(meta.capture_id));
});
