import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const temp = await mkdtemp(path.join(root, 'node_modules', '.analyzer-v21-adapter-'));
after(() => rm(temp, { recursive: true, force: true }));
await build({ stdin: { contents: "export * from './src/analyzer/sandboxApi.ts'; export * from './src/analyzer/wireV21.ts'; export * from './src/analyzer/mediaProcessing.ts'; export * from './src/analyzer/sandboxStore.ts'; export * from './src/analyzer/contract.ts';", resolveDir: root }, bundle: true, platform: 'node', format: 'esm', target: 'node22', define: { 'import.meta.env.DEV': 'false' }, outfile: path.join(temp, 'adapter.mjs'), logLevel: 'silent' });
const api = await import(pathToFileURL(path.join(temp, 'adapter.mjs')).href);
const { createSandboxAnalyzerClient, getSandboxAnalyzerClient, createMemorySandboxStore, createIndexedDbSandboxStore, LocalPersistenceError, DraftRevisionError, AnalyzerApiError, AnalyzerConnectivityError, SANDBOX_JOB_ID, SANDBOX_CLEANER_ID, sandboxDatabaseName, sandboxAuthStorageKey, emptyDraft, toWireBodyV21, normalizeResponseV21, parseGatewayErrorV21, prepareMediaUpload, convertPhotoToJpeg, extractVideoFrames, validateFramesV21, V21_LIMITS } = api;
const id = n => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ROOM = '21000000-5a4d-0000-0000-000000000001';
const JPEG = Uint8Array.of(255, 216, 255, 217);
const frame = Buffer.from(JPEG).toString('base64');
const file = (type = 'image/jpeg', bytes = JPEG, name = 'selected-original.jpg') => Object.assign(new Blob([bytes], { type }), { name });
const receipt = (extra = {}) => ({ request_id: id(1), job_id: SANDBOX_JOB_ID, state: 'open', media: [], analysis_current: false, analysis_attempts: 0, assessment_id: null, issue_id: null, attached_to_existing: false, created_at: '2026-12-05T10:00:00Z', updated_at: '2026-12-05T10:00:00Z', submitted_at: null, ...extra });
const analysis = { condition: 'Actual gateway headline', summary: 'Gateway summary', component: 'Sink', visible_condition: 'A drip', urgency: 'moderate', urgency_reason: 'Cabinet damage', safety_now: 'Keep the area dry.', questions: ['Is it wet?'], retake: 'Show the connection.', suggested_urgency: 'needs_attention', cleaner_guidance: { safe_steps: ['Keep dry'], do_not: ['Do not repair'], guest_ready: 'unsure' } };
const serverDraft = { job_section_id: null, room_id: null, room_label: null, note: null };
const context = { practice: false, home: { name: 'Sandbox Condo', locked: true }, job: { id: SANDBOX_JOB_ID, date: '2026-12-05', status: 'in_progress' }, rooms: [{ id: ROOM, name: 'Kitchen', floor: 'Main' }], sections: [{ job_section_id: id(401), title: 'Kitchen', rooms: [{ id: ROOM, name: 'Kitchen', floor: 'Main' }] }, { job_section_id: id(402), title: 'Arrival', rooms: [] }, { job_section_id: id(403), title: 'Bathrooms', rooms: [{ id: id(501), name: 'Bathroom', floor: 'Main' }, { id: id(502), name: 'Ensuite', floor: 'Main' }] }], limits: { max_media: 6, max_voice: 1, max_mb: { photo: 15, video: 50, voice: 10 }, left_this_job: 5, left_today: 15 } };
const finding = { title: 'Cleaner correction', description: 'My own report', category: 'maintenance', urgency: 'low', room_id: ROOM };
const draft = (extra = {}) => ({ ...emptyDraft(), mode: 'integration-sandbox', job_id: SANDBOX_JOB_ID, cleaner_id: SANDBOX_CLEANER_ID, ...extra });
const json = (body, status = 200) => Response.json(body, { status });
const start = client => client.call({ action: 'start', job_id: client.jobId, request_id: id(1) });
const status = client => client.call({ action: 'status', request_id: id(1) });
const register = (client, meta) => client.call({ action: 'add_media', request_id: meta.request_id, capture_id: meta.capture_id, kind: meta.kind, content_type: meta.content_type, size_bytes: meta.size_bytes, device_time: meta.device_time });
function token(id, email) {
  const encode = object => Buffer.from(JSON.stringify(object)).toString('base64url');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: id, email, role: 'authenticated', aud: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 })}.sandbox`;
}
/** Only an offline test transport is mocked. Production adapter still uses the installed SDK. */
function fixture(options = {}) {
  let current = receipt(); let generated = 1000; const requests = []; let uploads = 0;
  const store = options.store ?? createMemorySandboxStore();
  const access = token(SANDBOX_CLEANER_ID, 'casey@sandbox.test');
  const fetch = async (input, init) => {
    const request = new Request(input, init); const url = new URL(request.url);
    const entry = { url: request.url, method: request.method, headers: Object.fromEntries(request.headers), redirect: init.redirect, credentials: init.credentials };
    requests.push(entry);
    if (url.pathname === '/auth/v1/token') {
      entry.body = await request.json();
      if (options.auth) return options.auth(entry);
      return json({ access_token: access, refresh_token: 'sandbox-refresh', token_type: 'bearer', expires_in: 3600, user: { id: SANDBOX_CLEANER_ID, email: 'casey@sandbox.test', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} } });
    }
    if (url.pathname.startsWith('/storage/v1/object/rs-media/')) {
      uploads += 1;
      const parts = await request.formData(); entry.upload = [...parts.values()].find(value => value instanceof Blob);
      if (options.upload) return options.upload(entry, uploads);
      return json({ Id: id(9000), Key: url.pathname.slice('/storage/v1/object/'.length) });
    }
    if (url.pathname === '/functions/v1/cleaner-analyzer') {
      entry.body = await request.json();
      if (options.gateway) return options.gateway(entry, current);
      switch (entry.body.action) {
        case 'context': return json(context);
        case 'open_issues': return json({ issues: [{ issue_id: id(200), job_section_id: null, room: null, category: 'maintenance', urgency: 'low', title: 'Existing', created_at: '2026-12-05T10:00:00Z', from: 'report' }] });
        case 'receipts': return json({ receipts: [current] });
        case 'add_media': if (!current.media.some(m => m.capture_id === entry.body.capture_id)) current = { ...current, media: [...current.media, { capture_id: entry.body.capture_id, kind: entry.body.kind }], analysis_current: false }; return json({ receipt: current });
        case 'remove_media': current = { ...current, media: current.media.filter(m => m.capture_id !== entry.body.capture_id), analysis_current: false }; return json({ receipt: current });
        case 'analyze': current = { ...current, state: 'analyzed', analysis_current: true, analysis_attempts: 1 }; return json({ receipt: current, analysis, open_issues: [] });
        case 'submit': current = { ...current, state: 'submitted', issue_id: id(700), assessment_id: id(701), analysis_current: false }; return json({ receipt: current });
        case 'status': return json({ receipt: current, draft: serverDraft, analysis: current.state === 'analyzed' || current.state === 'submitted' ? analysis : null, final: current.state === 'submitted' ? { ...finding, room_id: undefined, disagrees: true } : null });
        default: return json({ receipt: current });
      }
    }
    throw new Error(`Unexpected offline request ${request.url}`);
  };
  const client = createSandboxAnalyzerClient({ baseUrl: 'http://127.0.0.1:54330', fetch, store, now: () => new Date('2026-12-05T16:00:00Z'), uuid: () => id(generated++), ...options, gateway: undefined, auth: undefined, upload: undefined });
  return { client, requests, store, snapshot: () => store.transaction(state => ({ state, value: state })), setReceipt: value => { current = value; }, getReceipt: () => structuredClone(current), uploadCount: () => uploads };
}
async function code(promise, expected, http) {
  await assert.rejects(promise, error => { assert.ok(error instanceof AnalyzerApiError); assert.equal(error.body.error.code, expected); if (http) assert.equal(error.status, http); return true; });
}

test('synchronous getter fails closed outside DEV; factory rejects production, OPS, non-loopback and URL tricks', () => {
  assert.throws(getSandboxAnalyzerClient, /development preview/);
  for (const baseUrl of ['https://gshyqoxhlzlcscvpecah.supabase.co', 'https://127.0.0.1:54330', 'http://127.0.0.1:54328', 'http://127.0.0.1:54330/rest', 'http://localhost:54330?OPS=true', 'http://user:pass@localhost:54330', 'https://www.tenouttaten.ca/__analyzer-sandbox', 'http://localhost.evil.test:54330']) assert.throws(() => createSandboxAnalyzerClient({ baseUrl }), /sandbox URL/);
  assert.throws(() => createSandboxAnalyzerClient(), /explicit loopback/);
  assert.throws(() => createSandboxAnalyzerClient({ baseUrl: 'http://localhost:54330', jobId: id(777) }), /fixture jobs/);
  assert.throws(() => createSandboxAnalyzerClient({ baseUrl: 'http://localhost:54330', email: 'someone@production.test' }), /fixture cleaner/);
});

test('adapter exposes normalized methods, lazy fixture auth and a separate auth/database namespace', async () => {
  const { client, requests } = fixture();
  assert.equal(client.mode, 'integration-sandbox'); assert.equal(client.jobId, SANDBOX_JOB_ID); assert.equal(client.cleanerId, SANDBOX_CLEANER_ID);
  for (const name of ['call', 'loadDraft', 'saveDraft', 'storeMedia', 'listLocalMedia', 'readLocalBlob', 'stageUpload', 'updateLocalMedia', 'removeLocalMedia', 'prepareAnalyze', 'setScenario']) assert.equal(typeof client[name], 'function');
  assert.equal(requests.length, 0); assert.equal(await client.loadDraft(), null);
  assert.deepEqual(requests[0].body, { email: 'casey@sandbox.test', password: 'sandbox-pass', gotrue_meta_security: {} });
  assert.ok(sandboxAuthStorageKey(SANDBOX_CLEANER_ID).includes('sandbox-v23-auth'));
  assert.ok(sandboxDatabaseName(SANDBOX_JOB_ID, SANDBOX_CLEANER_ID).includes(SANDBOX_JOB_ID));
  assert.notEqual(sandboxDatabaseName(SANDBOX_JOB_ID, SANDBOX_CLEANER_ID), 'tenouttaten-analyzer-local-v2');
  client.setScenario('normal'); assert.throws(() => client.setScenario('offline'), /scenarios are disabled/);
});

test('context/issue/analysis normalization uses exact V2.3 fields and never leaks management analysis', async () => {
  const { client } = fixture();
  const got = await client.call({ action: 'context', job_id: SANDBOX_JOB_ID });
  assert.deepEqual(got.limits, V21_LIMITS); assert.equal(got.home.locked, true);
  assert.equal((await client.call({ action: 'open_issues', job_id: SANDBOX_JOB_ID })).issues[0].room, null);
  const mapped = normalizeResponseV21({ action: 'analyze', request_id: id(1), note: '' }, { receipt: receipt({ state: 'analyzed', analysis_current: true }), analysis: { ...analysis, cost: { low: 10 }, trade: 'Plumber', technical_name: 'Private' }, open_issues: [] }, SANDBOX_JOB_ID);
  assert.deepEqual(mapped.analysis.safety_now, ['Keep the area dry.']); assert.equal(mapped.analysis.condition, 'Actual gateway headline');
  assert.equal(mapped.analysis.retake, 'Show the connection.'); assert.equal(mapped.analysis.suggested_urgency, 'needs_attention'); assert.equal(mapped.analysis.cleaner_guidance.guest_ready, 'unsure');
  for (const field of ['cost', 'trade', 'technical_name']) assert.equal(field in mapped.analysis, false);
  assert.throws(() => normalizeResponseV21({ action: 'status', request_id: id(1) }, { receipt: receipt({ job_id: id(33) }) }, SANDBOX_JOB_ID), /another job/);
});

test('add_media omits phone size; analyze retains frame maps, omits explicit voice and sends job_id', () => {
  const body = toWireBodyV21({ action: 'add_media', request_id: id(1), capture_id: id(2), kind: 'photo', content_type: 'image/jpeg', size_bytes: 123, device_time: '2026-12-05T10:00:00Z', cleaner_id: id(99), home_id: id(98) }, SANDBOX_JOB_ID);
  assert.deepEqual(Object.keys(body).sort(), ['action', 'request_id', 'capture_id', 'kind', 'content_type', 'device_time'].sort());
  const analyze = toWireBodyV21({ action: 'analyze', request_id: id(1), note: 'Observed', room_id: ROOM, room_label: 'Ignored', voice_capture_id: id(5), frames: { [id(3)]: [`data:image/jpeg;base64,${frame}`] } }, SANDBOX_JOB_ID);
  assert.deepEqual(analyze, { action: 'analyze', request_id: id(1), job_id: SANDBOX_JOB_ID, note: 'Observed', room_id: ROOM, frames: { [id(3)]: [frame] } });
  assert.throws(() => validateFramesV21({ [id(3)]: Array(5).fill(frame) }), /one to four/);
  assert.throws(() => validateFramesV21({ [id(3)]: ['A'.repeat(2_000_004)] }), /2,000,000/);
  assert.throws(() => validateFramesV21({ [id(3)]: ['not a jpeg'] }), /base64 JPEG/);
});

test('real SDK auth and upload/function calls use one session, exact scoped path and no upsert or remote reads', async () => {
  const { client, requests } = fixture(); await start(client);
  const meta = await client.storeMedia(id(1), file('IMAGE/JPEG; charset=binary'), 'photo');
  await client.stageUpload(id(1), meta.capture_id); await register(client, meta);
  const upload = requests.find(r => r.upload);
  const functions = requests.filter(r => r.body?.action);
  assert.ok(upload.url.endsWith(`/cleaning/${SANDBOX_JOB_ID}/${SANDBOX_CLEANER_ID}/${id(1)}/${meta.capture_id}.jpg`));
  assert.equal(upload.headers['x-upsert'], 'false'); assert.equal(upload.upload.type, 'image/jpeg');
  assert.ok(functions.every(r => r.headers.authorization === upload.headers.authorization));
  assert.ok(requests.every(r => r.headers.apikey === 'sandbox-anon' && r.redirect === 'error' && r.credentials === 'omit'));
  assert.equal(requests.filter(r => r.url.includes('/auth/v1/token')).length, 1);
  assert.equal(requests.some(r => /\/rest\/|\/sandbox\/|kdabra|anthropic|googleapis/.test(r.url)), false);
  assert.equal('size_bytes' in functions.find(r => r.body.action === 'add_media').body, false);
});

test('real HTTP error body preserves code, HTTP, message, retry and receipt; transport errors never fake receipts', async () => {
  const expected = receipt({ state: 'analyzing', analysis_attempts: 1 });
  const { client } = fixture({ gateway: () => json({ error: { code: 'IN_PROGRESS', message: 'Gateway says wait', retry_after_seconds: 17, receipt: expected } }, 409) });
  await assert.rejects(status(client), error => { assert.equal(error.status, 409); assert.equal(error.message, 'Gateway says wait'); assert.equal(error.body.error.retry_after_seconds, 17); assert.deepEqual(error.body.error.receipt, expected); return true; });
  const future = parseGatewayErrorV21(400, { error: { code: 'FUTURE_GATEWAY_CODE', message: 'Real body', receipt: null } }); assert.equal(future.body.error.code, 'FUTURE_GATEWAY_CODE');
  const dropped = fixture({ gateway: () => { throw new TypeError('offline'); } }); await assert.rejects(status(dropped.client), AnalyzerConnectivityError);
  assert.equal(await dropped.snapshot(), null);
  const malformed = fixture({ gateway: () => new Response('bad html', { status: 500 }) }); await code(status(malformed.client), 'SERVER', 500);
});

test('identity mismatch refuses loading the durable draft and auth failure never substitutes a session', async () => {
  const wrong = fixture({ auth: () => json({ access_token: token(id(999), 'dana@sandbox.test'), refresh_token: 'r', token_type: 'bearer', expires_in: 3600, user: { id: id(999), email: 'dana@sandbox.test' } }) });
  await code(wrong.client.loadDraft(), 'SIGN_IN', 401);
  const denied = fixture({ auth: () => json({ error: 'invalid_grant', error_description: 'Invalid login credentials' }, 400) }); await code(denied.client.loadDraft(), 'SIGN_IN', 400);
  await code(fixture().client.call({ action: 'context', job_id: id(55) }), 'NOT_YOUR_JOB', 403);
});

test('draft compare-and-increment prevents lost updates and mode/job/cleaner confusion', async () => {
  const { client, store } = fixture();
  const saved = await client.saveDraft(draft({ note: 'First', request_id: id(1), pending_action: { action: 'start', job_id: SANDBOX_JOB_ID, request_id: id(1) } }));
  assert.equal(saved.revision, 1);
  const concurrent = await Promise.allSettled([client.saveDraft({ ...saved, note: 'A' }), client.saveDraft({ ...saved, note: 'B' })]);
  assert.equal(concurrent.filter(r => r.status === 'fulfilled').length, 1); assert.ok(concurrent.find(r => r.status === 'rejected').reason instanceof DraftRevisionError);
  await code(client.saveDraft({ ...saved, mode: 'local-simulation' }), 'INVALID_REQUEST');
  await code(client.saveDraft({ ...saved, cleaner_id: id(88) }), 'INVALID_REQUEST');
  await code(client.saveDraft({ ...saved, revision: 2, pending_action: { action: 'status', request_id: id(888) } }), 'INVALID_REQUEST');
  const reopened = fixture({ store }).client; assert.equal((await reopened.loadDraft()).note, 'A');
  const invalid = createMemorySandboxStore({ version: 1, mode: 'local-simulation', job_id: SANDBOX_JOB_ID, cleaner_id: SANDBOX_CLEANER_ID, draft: null, media: {} });
  await assert.rejects(fixture({ store: invalid }).client.loadDraft(), LocalPersistenceError);
});

test('status returns real stored corrections without overwriting a locally dirty final, note or room', async () => {
  const { client, setReceipt } = fixture();
  const saved = await client.saveDraft(draft({ request_id: id(1), room_label: 'Dirty room', cleaner_note: 'Dirty note', final: { ...finding, title: 'Unsynced user title' } }));
  setReceipt(receipt({ state: 'submitted', issue_id: id(30), assessment_id: id(31) }));
  const got = await status(client);
  assert.deepEqual(got.final, { title: finding.title, description: finding.description, category: finding.category, urgency: finding.urgency, cleaner_disagrees: true });
  const reloaded = await client.loadDraft(); assert.equal(reloaded.final.title, saved.final.title); assert.equal(reloaded.room_label, 'Dirty room'); assert.equal(reloaded.cleaner_note, 'Dirty note');
});

test('original and converted JPEG are distinct durable bytes; MIME and metadata describe the upload', async () => {
  const original = file('IMAGE/PNG; x=1', Uint8Array.of(137, 80, 78, 71, 1), 'original.png');
  const { client, store, snapshot } = fixture({ photoConverter: async blob => { assert.equal(blob.type, 'image/png'); return new Blob([JPEG], { type: 'image/jpeg' }); } });
  const pending = await client.storeMedia(id(1), original, 'photo');
  assert.equal(pending.upload_prepared, false); assert.equal(pending.size_bytes, original.size);
  await client.stageUpload(id(1), pending.capture_id);
  const [meta] = await client.listLocalMedia(id(1)); assert.equal(meta.upload_prepared, true);
  assert.equal(meta.content_type, 'image/jpeg'); assert.equal(meta.size_bytes, JPEG.length); assert.equal(meta.original_size_bytes, original.size); assert.equal(meta.original_content_type, 'image/png'); assert.equal(meta.name, 'original.png');
  const state = await snapshot(); const saved = state.media[meta.capture_id];
  assert.deepEqual(new Uint8Array(await saved.original.arrayBuffer()), Uint8Array.of(137, 80, 78, 71, 1)); assert.deepEqual(new Uint8Array(await saved.upload.arrayBuffer()), JPEG);
  const reopened = fixture({ store }).client; const preview = await reopened.readLocalBlob(meta.capture_id);
  assert.deepEqual(new Uint8Array(await preview.arrayBuffer()), new Uint8Array(await original.arrayBuffer())); assert.equal(preview.type, original.type);
  assert.equal('requests' in state, false); assert.equal('receipts' in state, false); assert.equal('assessments' in state, false);
});

test('empty MIME and voice codec parameters normalize without changing original bytes', async () => {
  const inferred = await prepareMediaUpload(file('', JPEG, 'photo.jpeg'), 'photo'); assert.equal(inferred.upload.type, 'image/jpeg'); assert.equal(inferred.original.type, '');
  const voice = await prepareMediaUpload(file('audio/webm;codecs=opus', Uint8Array.of(1, 2), 'voice.webm'), 'voice'); assert.equal(voice.upload.type, 'audio/webm'); assert.equal(voice.original.type, 'audio/webm;codecs=opus');
  assert.equal((await prepareMediaUpload(file('audio/x-m4a', Uint8Array.of(1), 'voice.m4a'), 'voice')).upload.type, 'audio/m4a');
});

test('HEIC cannot be fake-converted, and conversion failure retains the selected original and previous durable media', async () => {
  const { client, snapshot, uploadCount } = fixture({ photoConverter: async blob => new Blob([blob], { type: 'image/jpeg' }) });
  const existing = await client.storeMedia(id(1), file(), 'photo');
  await client.stageUpload(id(1), existing.capture_id);
  const previous = (await snapshot()).media[existing.capture_id];
  const heic = file('image/heic', Uint8Array.of(0, 0, 0, 24, 102, 116, 121, 112), 'original.heic');
  const pending = await client.storeMedia(id(1), heic, 'photo');
  await code(client.stageUpload(id(1), pending.capture_id), 'MEDIA_TYPE', 415);
  assert.deepEqual(new Uint8Array(await heic.arrayBuffer()), Uint8Array.of(0, 0, 0, 24, 102, 116, 121, 112));
  const state = await snapshot(); assert.deepEqual(Object.keys(state.media), [existing.capture_id, pending.capture_id]);
  assert.deepEqual(state.media[existing.capture_id].metadata, previous.metadata);
  assert.deepEqual(new Uint8Array(await state.media[existing.capture_id].upload.arrayBuffer()), JPEG);
  assert.deepEqual(new Uint8Array(await state.media[pending.capture_id].original.arrayBuffer()), new Uint8Array(await heic.arrayBuffer()));
  assert.equal(state.media[pending.capture_id].metadata.upload_prepared, false); assert.equal(state.media[pending.capture_id].metadata.status, 'error');
  assert.match(state.media[pending.capture_id].metadata.error, /actual JPEG/); assert.equal(uploadCount(), 1);
  await assert.rejects(convertPhotoToJpeg(heic), /cannot decode HEIC/);
});

test('photo original/converted, video and voice MiB limits and 6+1 counts are enforced atomically', async () => {
  const { client } = fixture();
  await code(client.storeMedia(id(1), file('image/jpeg', new Uint8Array(15 * 1024 ** 2 + 1)), 'photo'), 'MEDIA_TOO_LARGE', 413);
  await code(client.storeMedia(id(1), file('video/mp4', new Uint8Array(50 * 1024 ** 2 + 1)), 'video'), 'MEDIA_TOO_LARGE', 413);
  await code(client.storeMedia(id(1), file('audio/webm', new Uint8Array(10 * 1024 ** 2 + 1)), 'voice'), 'MEDIA_TOO_LARGE', 413);
  const convertedTooLarge = fixture({ photoConverter: async () => new Blob([JPEG, new Uint8Array(15 * 1024 ** 2)], { type: 'image/jpeg' }) });
  const pending = await convertedTooLarge.client.storeMedia(id(1), file('image/png', Uint8Array.of(137)), 'photo');
  await code(convertedTooLarge.client.stageUpload(id(1), pending.capture_id), 'MEDIA_TOO_LARGE');
  assert.equal((await convertedTooLarge.snapshot()).media[pending.capture_id].metadata.upload_prepared, false);
  assert.equal(convertedTooLarge.uploadCount(), 0);
  for (let i = 0; i < 6; i++) await client.storeMedia(id(1), file(), 'photo');
  await code(client.storeMedia(id(1), file(), 'photo'), 'MEDIA_TOO_LARGE');
  await client.storeMedia(id(1), file('audio/webm', Uint8Array.of(1)), 'voice');
  await code(client.storeMedia(id(1), file('audio/webm', Uint8Array.of(2)), 'voice'), 'MEDIA_TOO_LARGE');
  assert.equal((await client.listLocalMedia(id(1))).length, 7);
});

test('upload refused/network lost preserves originals; server state is read and never synthesized', async () => {
  for (const dropped of [false, true]) {
    const f = fixture({ upload: () => { if (dropped) throw new TypeError('network lost'); return json({ statusCode: '403', error: 'Unauthorized', message: 'Real policy refused' }, 403); } });
    const meta = await f.client.storeMedia(id(1), file(), 'photo');
    if (dropped) await assert.rejects(f.client.stageUpload(id(1), meta.capture_id), AnalyzerConnectivityError);
    else await code(f.client.stageUpload(id(1), meta.capture_id), 'UPLOAD_REFUSED', 403);
    assert.deepEqual(new Uint8Array(await (await f.client.readLocalBlob(meta.capture_id)).arrayBuffer()), JPEG);
    assert.equal((await f.snapshot()).media[meta.capture_id].metadata.status, 'local');
  }
});

test('409 lost-response recovery checks status then add_media verifies the same path without SELECT/upsert/new capture', async () => {
  const f = fixture({ upload: () => json({ statusCode: '409', error: 'Duplicate', message: 'The resource already exists' }, 409) });
  const meta = await f.client.storeMedia(id(1), file(), 'photo');
  await f.client.stageUpload(id(1), meta.capture_id);
  const tail = f.requests.slice(f.requests.findIndex(r => r.upload));
  assert.deepEqual(tail.map(r => r.body?.action ?? 'upload'), ['upload', 'status', 'add_media']);
  assert.equal(f.uploadCount(), 1); assert.equal(f.getReceipt().media[0].capture_id, meta.capture_id);
  assert.equal((await f.snapshot()).media[meta.capture_id].metadata.status, 'registered');
  await f.client.stageUpload(id(1), meta.capture_id); assert.equal(f.uploadCount(), 1);
});

test('409 verification rejection keeps original and real error receipt', async () => {
  let current = receipt();
  const f = fixture({ upload: () => json({ statusCode: '409', message: 'Already exists' }, 409), gateway: entry => entry.body.action === 'add_media' ? json({ error: { code: 'MEDIA_NOT_READY', message: 'SQL object missing', receipt: current, retry_after_seconds: null } }, 422) : json({ receipt: current, analysis: null, final: null, draft: serverDraft }) });
  const meta = await f.client.storeMedia(id(1), file(), 'photo'); await code(f.client.stageUpload(id(1), meta.capture_id), 'MEDIA_NOT_READY', 422);
  assert.ok(await f.client.readLocalBlob(meta.capture_id)); assert.equal(f.uploadCount(), 1);
});

test('submitted evidence remains immutable but confirmed registration metadata can finish after recovery', async () => {
  const f = fixture(); const pending = await f.client.storeMedia(id(1), file(), 'photo'); await f.client.stageUpload(id(1), pending.capture_id);
  const [meta] = await f.client.listLocalMedia(id(1)); await register(f.client, meta);
  f.setReceipt(receipt({ state: 'submitted', media: [{ capture_id: meta.capture_id, kind: 'photo' }], issue_id: id(900) }));
  await f.client.updateLocalMedia({ ...meta, status: 'registered', error: '' });
  await code(f.client.updateLocalMedia({ ...meta, name: 'Mutated', status: 'registered' }), 'INVALID_REQUEST');
  await code(f.client.updateLocalMedia({ ...meta, status: 'error', error: 'Mutated' }), 'WRONG_STATE');
  await code(f.client.removeLocalMedia(meta.capture_id), 'WRONG_STATE');
  await code(f.client.storeMedia(id(1), file(), 'photo'), 'WRONG_STATE');
  await f.client.stageUpload(id(1), meta.capture_id); assert.equal(f.uploadCount(), 1); assert.ok(await f.client.readLocalBlob(meta.capture_id));
});

test('registered originals cannot be deleted until gateway confirms removal; revoked/failed paths preserve originals', async () => {
  const f = fixture(); const meta = await f.client.storeMedia(id(1), file(), 'photo'); await register(f.client, meta);
  await code(f.client.removeLocalMedia(meta.capture_id), 'WRONG_STATE');
  f.setReceipt(receipt({ state: 'revoked', media: [{ capture_id: meta.capture_id, kind: 'photo' }] }));
  await code(f.client.stageUpload(id(1), meta.capture_id + 'bad'), 'INVALID_REQUEST');
  assert.ok(await f.client.readLocalBlob(meta.capture_id));
  await f.client.removeLocalMedia(meta.capture_id); assert.equal(await f.client.readLocalBlob(meta.capture_id), null);
});

test('prepareAnalyze extracts exact registered-video frames before pending commit, caches locally and never calls analyze', async () => {
  let decodes = 0;
  const f = fixture({ frameExtractor: async original => { decodes++; assert.equal(original.type, 'video/mp4'); return [frame, frame, frame, frame]; } });
  const video = await f.client.storeMedia(id(1), file('video/mp4', Uint8Array.of(1, 2), 'clip.mp4'), 'video'); await register(f.client, video);
  const voice = await f.client.storeMedia(id(1), file('audio/webm', Uint8Array.of(3), 'voice.webm'), 'voice'); await register(f.client, voice);
  const body = { action: 'analyze', request_id: id(1), room_id: ROOM, note: 'Observe', voice_capture_id: voice.capture_id };
  const prepared = await f.client.prepareAnalyze(body);
  assert.deepEqual(prepared.frames, { [video.capture_id]: Array(4).fill(frame) }); assert.equal('voice_capture_id' in prepared, false);
  assert.equal(f.requests.some(r => r.body?.action === 'analyze'), false); assert.equal((await f.snapshot()).draft, null);
  await f.client.saveDraft(draft({ request_id: id(1), pending_action: prepared }));
  assert.deepEqual((await f.client.loadDraft()).pending_action, prepared);
  await f.client.prepareAnalyze(body); assert.equal(decodes, 1);
  const actual = toWireBodyV21(prepared, SANDBOX_JOB_ID); assert.deepEqual(actual.frames, { [video.capture_id]: Array(4).fill(frame) });
});

test('video decode failure never creates pending action or drops original; non-video or oversized frames refuse', async () => {
  const f = fixture({ frameExtractor: async () => { throw new Error('Explicit video decode failure'); } });
  const video = await f.client.storeMedia(id(1), file('video/mp4', Uint8Array.of(1)), 'video'); await register(f.client, video);
  await assert.rejects(f.client.prepareAnalyze({ action: 'analyze', request_id: id(1), note: '' }), /decode failure/);
  assert.equal((await f.snapshot()).draft, null); assert.ok(await f.client.readLocalBlob(video.capture_id));
  await code(f.client.prepareAnalyze({ action: 'analyze', request_id: id(1), note: '', frames: { [id(789)]: [frame] } }), 'INVALID_REQUEST');
});

test('real notes-only/voice-only rejection keeps typed observations and returns unchanged gateway attempts', async () => {
  const actual = receipt();
  const f = fixture({ gateway: entry => entry.body.action === 'analyze' ? json({ error: { code: 'MEDIA_NOT_READY', message: 'A registered photo or video is required.', retry_after_seconds: null, receipt: actual } }, 422) : json({ receipt: actual, analysis: null, final: null, draft: serverDraft }) });
  const saved = await f.client.saveDraft(draft({ request_id: id(1), note: 'My accurate observation stays intact.' }));
  await code(f.client.call({ action: 'analyze', request_id: id(1), note: saved.note }), 'MEDIA_NOT_READY', 422);
  assert.equal((await f.client.loadDraft()).note, saved.note); assert.equal((await status(f.client)).receipt.analysis_attempts, 0);
  assert.equal((await status(f.client)).receipt.state, 'open'); assert.equal((await f.snapshot()).draft.analysis, null);
});

test('quota failure after real upload never loses committed original bytes or falsely marks the upload staged', async () => {
  const backing = createMemorySandboxStore();
  let failAcknowledgment = false;
  const store = { transaction(operation) { return backing.transaction(state => { const next = operation(state); if (failAcknowledgment && Object.values(next.state.media).some(item => item.metadata.status === 'staged')) throw new LocalPersistenceError('Injected post-upload quota failure'); return next; }); } };
  const f = fixture({ store }); const meta = await f.client.storeMedia(id(1), file(), 'photo'); failAcknowledgment = true;
  await assert.rejects(f.client.stageUpload(id(1), meta.capture_id), LocalPersistenceError);
  assert.equal(f.uploadCount(), 1); assert.equal((await f.snapshot()).media[meta.capture_id].metadata.status, 'local');
  assert.deepEqual(new Uint8Array(await (await f.client.readLocalBlob(meta.capture_id)).arrayBuffer()), JPEG);
});

test('original-only save is durable before conversion; refusal/reopen/retry keeps one capture and uploads actual JPEG', async () => {
  const originalBytes = Uint8Array.of(0, 0, 0, 24, 102, 116, 121, 112, 104, 101, 105, 99);
  const original = file('', originalBytes, 'selected-original.heic');
  let refusals = 0;
  const f = fixture({ photoConverter: async () => { refusals++; throw new Error('Offline local HEIC conversion refused.'); } });
  const pending = await f.client.storeMedia(id(1), original, 'photo');
  assert.equal(refusals, 0); assert.equal(pending.capture_id, id(1000)); assert.equal(pending.request_id, id(1));
  assert.equal(pending.content_type, 'image/jpeg'); assert.equal(pending.original_content_type, 'image/heic');
  assert.equal(pending.upload_prepared, false); assert.equal(pending.status, 'local'); assert.equal(f.uploadCount(), 0);
  await assert.rejects(f.client.stageUpload(id(1), pending.capture_id), /Offline local HEIC conversion refused/);
  assert.equal(refusals, 1); assert.equal(f.uploadCount(), 0);
  let conversions = 0;
  const reopened = fixture({ store: f.store, uuid: () => { throw new Error('Retry must never allocate a replacement capture.'); }, photoConverter: async blob => {
    conversions++; assert.equal(blob.type, 'image/heic'); assert.deepEqual(new Uint8Array(await blob.arrayBuffer()), originalBytes);
    return new Blob([JPEG], { type: 'image/jpeg' });
  } });
  const [saved] = await reopened.client.listLocalMedia(id(1));
  assert.equal(saved.capture_id, pending.capture_id); assert.equal(saved.device_time, pending.device_time); assert.equal(saved.name, pending.name);
  assert.equal(saved.status, 'error'); assert.match(saved.error, /Offline local HEIC conversion refused/); assert.equal(saved.upload_prepared, false);
  const retained = await reopened.client.readLocalBlob(saved.capture_id); assert.equal(retained.type, original.type);
  assert.deepEqual(new Uint8Array(await retained.arrayBuffer()), originalBytes);
  await reopened.client.stageUpload(id(1), saved.capture_id);
  const [prepared] = await reopened.client.listLocalMedia(id(1));
  assert.equal(conversions, 1); assert.equal(prepared.capture_id, saved.capture_id); assert.equal(prepared.request_id, saved.request_id);
  assert.equal(prepared.device_time, saved.device_time); assert.equal(prepared.upload_prepared, true); assert.equal(prepared.error, '');
  assert.equal(prepared.size_bytes, JPEG.length); assert.equal(prepared.original_size_bytes, originalBytes.length); assert.equal(prepared.original_content_type, 'image/heic');
  const upload = reopened.requests.find(entry => entry.upload);
  assert.ok(upload.url.endsWith(`/${id(1)}/${pending.capture_id}.jpg`)); assert.equal(upload.upload.type, 'image/jpeg');
  assert.deepEqual(new Uint8Array(await upload.upload.arrayBuffer()), JPEG);
  assert.equal(reopened.requests.some(entry => entry.body?.action === 'add_media'), false);
  assert.deepEqual(new Uint8Array(await (await reopened.client.readLocalBlob(saved.capture_id)).arrayBuffer()), originalBytes);
});

test('invalid JPEG placeholders never upload or become staged/registered, and callers cannot assert preparation', async () => {
  const originalBytes = Uint8Array.of(0, 0, 0, 24, 102, 116, 121, 112);
  const f = fixture(); const pending = await f.client.storeMedia(id(1), file('image/jpeg', originalBytes), 'photo');
  await code(f.client.stageUpload(id(1), pending.capture_id), 'MEDIA_TYPE', 415);
  const [saved] = await f.client.listLocalMedia(id(1)); assert.equal(saved.status, 'error'); assert.equal(saved.upload_prepared, false);
  await code(f.client.updateLocalMedia({ ...saved, upload_prepared: true, status: 'local', error: '' }), 'INVALID_REQUEST');
  await code(f.client.updateLocalMedia({ ...saved, upload_prepared: undefined, status: 'local', error: '' }), 'INVALID_REQUEST');
  await code(f.client.updateLocalMedia({ ...saved, status: 'staged', error: '' }), 'MEDIA_NOT_READY');
  f.setReceipt(receipt({ media: [{ capture_id: pending.capture_id, kind: 'photo' }] }));
  await code(f.client.stageUpload(id(1), pending.capture_id), 'MEDIA_NOT_READY');
  await code(f.client.updateLocalMedia({ ...saved, status: 'registered', error: '' }), 'MEDIA_NOT_READY');
  assert.equal(f.uploadCount(), 0); assert.equal(f.requests.some(entry => entry.body?.action === 'add_media'), false);
  assert.deepEqual((await f.snapshot()).media[pending.capture_id].metadata, saved);
  assert.deepEqual(new Uint8Array(await (await f.client.readLocalBlob(pending.capture_id)).arrayBuffer()), originalBytes);
});

test('older V2.1 local records without upload_prepared remain readable and upload their existing prepared copy', async () => {
  const original = file('image/png', Uint8Array.of(137, 80, 78, 71, 1), 'older-original.png');
  const seed = fixture(); const pending = await seed.client.storeMedia(id(1), original, 'photo');
  await seed.store.transaction(state => {
    const item = state.media[pending.capture_id]; item.upload = new Blob([JPEG], { type: 'image/jpeg' });
    item.metadata.size_bytes = JPEG.length; delete item.metadata.upload_prepared;
    return { state, value: null };
  });
  let conversions = 0;
  const reopened = fixture({ store: seed.store, photoConverter: async () => { conversions++; throw new Error('Legacy prepared uploads must not be converted again.'); } });
  const [legacy] = await reopened.client.listLocalMedia(id(1)); assert.equal(legacy.upload_prepared, undefined);
  const blob = await reopened.client.readLocalBlob(legacy.capture_id); assert.equal(blob.type, original.type);
  assert.deepEqual(new Uint8Array(await blob.arrayBuffer()), new Uint8Array(await original.arrayBuffer()));
  await reopened.client.stageUpload(id(1), legacy.capture_id); assert.equal(conversions, 0);
  assert.deepEqual(new Uint8Array(await reopened.requests.find(entry => entry.upload).upload.arrayBuffer()), JPEG);
  const [staged] = await reopened.client.listLocalMedia(id(1)); assert.equal(staged.status, 'staged'); assert.equal(staged.upload_prepared, undefined);
});

test('stale pending metadata cannot overwrite converted size, readiness or registered upload metadata', async () => {
  const f = fixture({ photoConverter: async () => new Blob([JPEG], { type: 'image/jpeg' }) });
  const pending = await f.client.storeMedia(id(1), file('image/png', Uint8Array.of(137, 80, 78, 71, 1)), 'photo');
  await f.client.stageUpload(id(1), pending.capture_id); const [prepared] = await f.client.listLocalMedia(id(1));
  await code(f.client.updateLocalMedia({ ...pending, status: 'staged', error: '' }), 'INVALID_REQUEST');
  await code(f.client.updateLocalMedia({ ...prepared, upload_prepared: false }), 'INVALID_REQUEST');
  await register(f.client, prepared);
  await code(f.client.updateLocalMedia({ ...pending, status: 'registered', error: '' }), 'INVALID_REQUEST');
  await f.client.updateLocalMedia({ ...prepared, status: 'registered', error: '' });
  const [registered] = await f.client.listLocalMedia(id(1)); assert.equal(registered.upload_prepared, true);
  assert.equal(registered.size_bytes, JPEG.length); assert.equal(registered.status, 'registered');
  assert.deepEqual(new Uint8Array(await (await f.snapshot()).media[pending.capture_id].upload.arrayBuffer()), JPEG);
});

test('refused atomic preparation commit retains original/placeholder and prevents upload until a successful same-ID retry', async () => {
  const backing = createMemorySandboxStore(); let refuse = true; let conversions = 0;
  const store = { transaction(operation) { return backing.transaction(state => {
    const next = operation(state);
    if (refuse && Object.values(next.state.media).some(item => item.metadata.upload_prepared === true)) throw new LocalPersistenceError('Injected preparation quota refusal; upload not saved.');
    return next;
  }); } };
  const originalBytes = Uint8Array.of(137, 80, 78, 71, 1, 2);
  const f = fixture({ store, photoConverter: async () => { conversions++; return new Blob([JPEG], { type: 'image/jpeg' }); } });
  const pending = await f.client.storeMedia(id(1), file('image/png', originalBytes), 'photo'); const before = await f.snapshot();
  await assert.rejects(f.client.stageUpload(id(1), pending.capture_id), error => error instanceof LocalPersistenceError && /quota refusal/.test(error.message));
  const failed = await f.snapshot(); assert.deepEqual(failed.media[pending.capture_id].metadata, before.media[pending.capture_id].metadata);
  assert.equal(failed.media[pending.capture_id].metadata.upload_prepared, false); assert.equal(failed.media[pending.capture_id].upload.type, 'image/png');
  assert.deepEqual(new Uint8Array(await failed.media[pending.capture_id].original.arrayBuffer()), originalBytes);
  assert.deepEqual(new Uint8Array(await failed.media[pending.capture_id].upload.arrayBuffer()), originalBytes); assert.equal(f.uploadCount(), 0);
  refuse = false; await f.client.stageUpload(id(1), pending.capture_id); assert.equal(conversions, 2); assert.equal(f.uploadCount(), 1);
  const [prepared] = await f.client.listLocalMedia(id(1)); assert.equal(prepared.capture_id, pending.capture_id); assert.equal(prepared.upload_prepared, true);
  assert.equal(prepared.size_bytes, JPEG.length); assert.deepEqual(new Uint8Array(await (await f.client.readLocalBlob(pending.capture_id)).arrayBuffer()), originalBytes);
});

test('late successful or failed conversion cannot replace or downgrade a concurrently committed upload', async () => {
  for (const lateFailure of [false, true]) {
    let release, fail, started; let conversions = 0;
    const began = new Promise(resolve => { started = resolve; });
    const winner = Uint8Array.of(...JPEG, 2);
    const f = fixture({ photoConverter: async () => {
      conversions++;
      if (conversions === 1) { started(); return new Promise((resolve, reject) => { release = resolve; fail = reject; }); }
      return new Blob([winner], { type: 'image/jpeg' });
    } });
    const originalBytes = Uint8Array.of(137, 80, 78, 71, 1, 2);
    const pending = await f.client.storeMedia(id(1), file('image/png', originalBytes), 'photo');
    const first = f.client.stageUpload(id(1), pending.capture_id); await began;
    await f.client.stageUpload(id(1), pending.capture_id);
    if (lateFailure) fail(new Error('Late conversion failure must not overwrite success.'));
    else release(new Blob([Uint8Array.of(...JPEG, 1, 1)], { type: 'image/jpeg' }));
    await first;
    const saved = (await f.snapshot()).media[pending.capture_id];
    assert.equal(conversions, 2); assert.equal(saved.metadata.upload_prepared, true); assert.equal(saved.metadata.error, '');
    assert.equal(saved.metadata.status, 'staged'); assert.equal(saved.metadata.size_bytes, winner.length);
    assert.deepEqual(new Uint8Array(await saved.upload.arrayBuffer()), winner);
    assert.deepEqual(new Uint8Array(await saved.original.arrayBuffer()), originalBytes);
    for (const entry of f.requests.filter(entry => entry.upload)) {
      assert.ok(entry.url.endsWith(`/${id(1)}/${pending.capture_id}.jpg`));
      assert.deepEqual(new Uint8Array(await entry.upload.arrayBuffer()), winner);
    }
  }
});

function indexedDbHarness() {
  let committed; const ready = []; const waiters = []; const names = [];
  const publish = transaction => waiters.length ? waiters.shift()(transaction) : ready.push(transaction);
  const database = { onversionchange: null, close() {}, transaction() {
    let pending; let aborted = false;
    const transaction = { oncomplete: null, onerror: null, onabort: null,
      objectStore() { return { get() { const request = { result: structuredClone(committed), onsuccess: null }; queueMicrotask(() => { request.onsuccess?.(); if (!aborted) publish(transaction); }); return request; }, put(value) { pending = structuredClone(value); } }; },
      abort() { aborted = true; queueMicrotask(() => transaction.onabort?.()); }, complete() { committed = structuredClone(pending); transaction.oncomplete?.(); }, fail() { aborted = true; transaction.onerror?.(); transaction.onabort?.(); } };
    return transaction;
  } };
  return { names, factory: { open(name) { names.push(name); const request = { result: database, onsuccess: null, onerror: null, onblocked: null }; queueMicrotask(() => request.onsuccess?.()); return request; } }, next: () => ready.length ? Promise.resolve(ready.shift()) : new Promise(resolve => waiters.push(resolve)), snapshot: () => structuredClone(committed) };
}

test('IDB saves acknowledge completion only; abort/quota atomically retain committed original/upload/draft revision', async () => {
  const h = indexedDbHarness(); const store = createIndexedDbSandboxStore({ jobId: SANDBOX_JOB_ID, cleanerId: SANDBOX_CLEANER_ID, indexedDB: h.factory }); const f = fixture({ store });
  let acknowledged = false; const pending = f.client.saveDraft(draft()).then(value => { acknowledged = true; return value; });
  const first = await h.next(); assert.equal(acknowledged, false); assert.equal(h.snapshot(), undefined); first.complete(); const saved = await pending;
  assert.equal(saved.revision, 1); assert.equal(h.names[0], sandboxDatabaseName(SANDBOX_JOB_ID, SANDBOX_CLEANER_ID));
  const savingMedia = f.client.storeMedia(id(1), file(), 'photo'); (await h.next()).complete(); const meta = await savingMedia;
  const previous = h.snapshot(); assert.ok(previous.media[meta.capture_id].original); assert.ok(previous.media[meta.capture_id].upload);
  const failedMedia = f.client.storeMedia(id(1), file(), 'photo'); const failMediaCheck = assert.rejects(failedMedia, LocalPersistenceError); (await h.next()).fail(); await failMediaCheck;
  assert.deepEqual(Object.keys(h.snapshot().media), [meta.capture_id]);
  const failedDraft = f.client.saveDraft({ ...saved, note: 'Not committed' }); const failDraftCheck = assert.rejects(failedDraft, LocalPersistenceError); (await h.next()).fail(); await failDraftCheck;
  assert.equal(h.snapshot().draft.note, ''); assert.equal(h.snapshot().draft.revision, 1);
  assert.deepEqual(new Uint8Array(await h.snapshot().media[meta.capture_id].original.arrayBuffer()), JPEG);
});

test('working IDB commits original before codec refusal, reloads its stable capture, then atomically commits real JPEG before upload', async () => {
  const h = indexedDbHarness(); const store = createIndexedDbSandboxStore({ jobId: SANDBOX_JOB_ID, cleanerId: SANDBOX_CLEANER_ID, indexedDB: h.factory });
  let attempts = 0;
  const originalBytes = Uint8Array.of(0, 0, 0, 24, 102, 116, 121, 112, 104, 101, 105, 99);
  const original = file('IMAGE/HEIC; x=original', originalBytes, 'retained-original.heic');
  const f = fixture({ store, photoConverter: async () => { attempts++; throw new AnalyzerApiError(415, { error: { code: 'MEDIA_TYPE', message: 'Injected offline HEIC codec refusal.', receipt: null, retry_after_seconds: null } }); } });
  let acknowledged = false;
  const saving = f.client.storeMedia(id(1), original, 'photo').then(value => { acknowledged = true; return value; });
  const originalWrite = await h.next(); assert.equal(attempts, 0); assert.equal(acknowledged, false); assert.equal(h.snapshot(), undefined);
  originalWrite.complete(); const pending = await saving;
  assert.equal(attempts, 0); assert.equal(pending.upload_prepared, false); assert.equal(pending.content_type, 'image/jpeg');
  assert.deepEqual(new Uint8Array(await h.snapshot().media[pending.capture_id].original.arrayBuffer()), originalBytes);
  const refusal = code(f.client.stageUpload(id(1), pending.capture_id), 'MEDIA_TYPE', 415);
  (await h.next()).complete();
  const errorWrite = await h.next(); assert.equal(attempts, 1); assert.equal(f.uploadCount(), 0);
  assert.equal(h.snapshot().media[pending.capture_id].metadata.status, 'local'); errorWrite.complete(); await refusal;
  assert.equal(h.snapshot().media[pending.capture_id].metadata.status, 'error'); assert.equal(h.snapshot().media[pending.capture_id].metadata.upload_prepared, false);
  const reopenedStore = createIndexedDbSandboxStore({ jobId: SANDBOX_JOB_ID, cleanerId: SANDBOX_CLEANER_ID, indexedDB: h.factory });
  const reopened = fixture({ store: reopenedStore, uuid: () => { throw new Error('Reopen must reuse the saved capture.'); }, photoConverter: async blob => {
    assert.equal(blob.type, 'image/heic'); assert.deepEqual(new Uint8Array(await blob.arrayBuffer()), originalBytes);
    return new Blob([JPEG], { type: 'image/jpeg' });
  } });
  const listing = reopened.client.listLocalMedia(id(1)); (await h.next()).complete(); const [saved] = await listing;
  assert.equal(saved.capture_id, pending.capture_id); assert.equal(saved.device_time, pending.device_time); assert.match(saved.error, /codec refusal/);
  const reading = reopened.client.readLocalBlob(saved.capture_id); (await h.next()).complete(); const blob = await reading;
  assert.equal(blob.type, original.type); assert.deepEqual(new Uint8Array(await blob.arrayBuffer()), originalBytes);
  const retrying = reopened.client.stageUpload(id(1), saved.capture_id); (await h.next()).complete();
  const preparedWrite = await h.next(); assert.equal(reopened.uploadCount(), 0); assert.equal(h.snapshot().media[saved.capture_id].metadata.upload_prepared, false);
  preparedWrite.complete(); const stagedWrite = await h.next(); assert.equal(reopened.uploadCount(), 1);
  const prepared = h.snapshot().media[saved.capture_id]; assert.equal(prepared.metadata.upload_prepared, true); assert.equal(prepared.metadata.size_bytes, JPEG.length);
  assert.equal(prepared.metadata.content_type, 'image/jpeg'); assert.equal(prepared.metadata.original_content_type, 'image/heic');
  assert.equal(prepared.metadata.original_size_bytes, originalBytes.length); assert.equal(prepared.metadata.device_time, pending.device_time);
  assert.deepEqual(new Uint8Array(await prepared.upload.arrayBuffer()), JPEG); assert.deepEqual(new Uint8Array(await prepared.original.arrayBuffer()), originalBytes);
  stagedWrite.complete(); await retrying;
  const uploaded = reopened.requests.find(entry => entry.upload); assert.ok(uploaded.url.endsWith(`/${id(1)}/${pending.capture_id}.jpg`));
  assert.deepEqual(new Uint8Array(await uploaded.upload.arrayBuffer()), JPEG); assert.equal(uploaded.upload.type, 'image/jpeg');
});

test('IDB refusal before original commit is an explicit limitation, never conversion, upload or a memory-only save', async () => {
  const h = indexedDbHarness(); const store = createIndexedDbSandboxStore({ jobId: SANDBOX_JOB_ID, cleanerId: SANDBOX_CLEANER_ID, indexedDB: h.factory });
  let conversions = 0;
  const f = fixture({ store, photoConverter: async () => { conversions++; return new Blob([JPEG], { type: 'image/jpeg' }); } });
  const originalBytes = Uint8Array.of(0, 0, 0, 24, 102, 116, 121, 112);
  const original = file('image/heic', originalBytes, 'unsaved-original.heic');
  const rejected = assert.rejects(f.client.storeMedia(id(1), original, 'photo'), error => {
    assert.ok(error instanceof LocalPersistenceError); assert.match(error.message, /could not save.*Keep this screen open.*nothing was confirmed/); return true;
  });
  (await h.next()).fail(); await rejected;
  assert.equal(h.snapshot(), undefined); assert.equal(conversions, 0); assert.equal(f.uploadCount(), 0);
  assert.equal(f.requests.some(entry => entry.body?.action === 'add_media'), false);
  assert.deepEqual(new Uint8Array(await original.arrayBuffer()), originalBytes);
});

test('unavailable/blocked IndexedDB fails explicitly, never silently falls back to memory', async () => {
  const f = fixture({ store: createIndexedDbSandboxStore({ jobId: SANDBOX_JOB_ID, cleanerId: SANDBOX_CLEANER_ID }) }); await assert.rejects(f.client.loadDraft(), LocalPersistenceError);
  const blocked = createIndexedDbSandboxStore({ jobId: SANDBOX_JOB_ID, cleanerId: SANDBOX_CLEANER_ID, indexedDB: { open() { throw new Error('security blocked'); } } }); await assert.rejects(fixture({ store: blocked }).client.saveDraft(draft()), LocalPersistenceError);
});

test('browser-local decoder paths produce real JPEGs and clean image/video URLs on success and failure', async () => {
  const oldDocument = globalThis.document, oldImage = globalThis.Image; const oldCreate = URL.createObjectURL, oldRevoke = URL.revokeObjectURL;
  let created = 0, revoked = 0, pauses = 0, removed = 0, seeks = 0, encoded = 0, decodeFail = false;
  class FakeImage { naturalWidth = 20; naturalHeight = 10; set src(value) { queueMicrotask(() => decodeFail ? this.onerror?.() : this.onload?.()); } removeAttribute() { removed++; } }
  class FakeVideo extends EventTarget { duration = 2; videoWidth = 20; videoHeight = 10; #time = 0; get currentTime() { return this.#time; } set currentTime(value) { this.#time = value; seeks++; queueMicrotask(() => this.dispatchEvent(new Event('seeked'))); } load() { if (this.src) queueMicrotask(() => this.dispatchEvent(new Event(decodeFail ? 'error' : 'loadeddata'))); } pause() { pauses++; } removeAttribute() { this.src = ''; removed++; } }
  const surface = () => ({ width: 0, height: 0, getContext: () => ({ fillStyle: '', fillRect() {}, drawImage() {} }), toBlob(callback, type) { encoded++; assert.equal(type, 'image/jpeg'); queueMicrotask(() => callback(new Blob([JPEG], { type }))); } });
  globalThis.Image = FakeImage; globalThis.document = { createElement: kind => kind === 'video' ? new FakeVideo() : surface() }; URL.createObjectURL = () => `blob:test-${++created}`; URL.revokeObjectURL = () => { revoked++; };
  try {
    for (const mime of ['image/png', 'image/webp', 'image/heic']) assert.equal((await convertPhotoToJpeg(new Blob([Uint8Array.of(1)], { type: mime }))).type, 'image/jpeg');
    assert.deepEqual(await extractVideoFrames(new Blob([Uint8Array.of(1)], { type: 'video/mp4' }), 8), Array(4).fill(frame)); assert.equal(seeks, 4); assert.equal(encoded, 7);
    decodeFail = true; await assert.rejects(convertPhotoToJpeg(new Blob([Uint8Array.of(1)], { type: 'image/heic' })), /cannot decode HEIC/);
    await assert.rejects(extractVideoFrames(new Blob([Uint8Array.of(1)], { type: 'video/mp4' })), /could not decode/);
    assert.equal(created, revoked); assert.equal(pauses, 2); assert.equal(removed, created);
  } finally { globalThis.document = oldDocument; globalThis.Image = oldImage; URL.createObjectURL = oldCreate; URL.revokeObjectURL = oldRevoke; }
});

test('practice wire envelopes never manufacture a request receipt or fake contextual home', () => {
  const c = normalizeResponseV21({ action: 'context', job_id: SANDBOX_JOB_ID }, { practice: true }, SANDBOX_JOB_ID); assert.deepEqual(c, { practice: true });
  const a = normalizeResponseV21({ action: 'analyze', request_id: id(1), note: '' }, { practice: true, analysis }, SANDBOX_JOB_ID); assert.equal(a.practice, true); assert.equal('receipt' in a, false);
});

test('assigned source files contain no local simulation fallback, OPS env, service secret or frontend response simulation', async () => {
  const source = await readFile(path.join(root, 'src/analyzer/sandboxApi.ts'), 'utf8');
  assert.equal(/VITE_OPS|SUPABASE_SERVICE_ROLE|createLocalAnalyzerClient|localApi|fetch\([^)]*anthropic|setTimeout.*fake/.test(source), false);
  assert.match(source, /signInWithPassword/); assert.match(source, /functions\.invoke\('cleaner-analyzer'/); assert.match(source, /storage\.from\('rs-media'\)\.upload/);
});

// V2.3 additions; the filename retains the historical adapter test family.
test('V2.3 wire carries job sections and sends only multi-section selected rooms to analyze and submit', async () => {
  const f = fixture();
  for (const [section, chosen, expected] of [[context.sections[0], ROOM, undefined], [context.sections[1], ROOM, undefined], [context.sections[2], id(502), id(502)]]) {
    await f.client.call({ action: 'analyze', request_id: id(1), job_section_id: section.job_section_id, room_id: chosen, room_label: 'Ignored', note: 'My words' });
    const analyze = f.requests.filter(entry => entry.body?.action === 'analyze').at(-1).body;
    assert.equal(analyze.job_section_id, section.job_section_id); assert.equal(analyze.room_id, expected); assert.equal('room_label' in analyze, false);
    const wire = toWireBodyV21({ action: 'submit', request_id: id(1), final: { ...finding, job_section_id: section.job_section_id, room_id: chosen, room_label: 'Ignored' }, attach_to_issue_id: null, cleaner_disagrees: false, cleaner_note: '' }, SANDBOX_JOB_ID, context.sections);
    assert.equal(wire.final.job_section_id, section.job_section_id); assert.equal(wire.final.room_id, expected); assert.equal('room_label' in wire.final, false);
  }
  assert.equal(f.requests.filter(entry => entry.body?.action === 'context').length, 1);
  await code(f.client.call({ action: 'analyze', request_id: id(1), job_section_id: context.sections[2].job_section_id, room_id: ROOM, note: 'Outside' }), 'INVALID_REQUEST');
  const unselected = toWireBodyV21({ action: 'analyze', request_id: id(1), job_section_id: context.sections[2].job_section_id, room_label: 'No room resolved', note: '' }, SANDBOX_JOB_ID, context.sections);
  assert.equal(unselected.room_id, undefined); assert.equal(unselected.room_label, 'No room resolved');
});

test('V2.3 SDK submit transports job_section_id in final and omits single-section room IDs', async () => {
  const f = fixture();
  await f.client.call({ action: 'submit', request_id: id(1), final: { ...finding, job_section_id: context.sections[0].job_section_id }, attach_to_issue_id: null, cleaner_disagrees: true, cleaner_note: 'Mine' });
  const sent = f.requests.find(entry => entry.body?.action === 'submit').body;
  assert.equal(sent.final.job_section_id, context.sections[0].job_section_id);
  assert.equal('room_id' in sent.final, false); assert.equal('room_label' in sent.final, false);
});

test('V2.3 frame maps enforce aggregate 12M boundary and reject legacy arrays at the live wire boundary', () => {
  const big = '/9j/' + 'A'.repeat(1_999_996);
  const exact = { [id(3)]: Array(4).fill(big), [id(4)]: Array(2).fill(big) };
  assert.deepEqual(validateFramesV21(exact), exact);
  assert.throws(() => validateFramesV21({ ...exact, [id(5)]: [frame] }), /12,000,000/);
  assert.throws(() => validateFramesV21([{ capture_id: id(3), jpegs: [frame] }]), /object map/);
  assert.throws(() => validateFramesV21({ [id(3)]: [] }), /one to four/);
});

test('V2.3 status preserves nullable typed server draft and normalized final section without changing dirty device draft', async () => {
  const remoteDraft = { job_section_id: id(401), room_id: ROOM, room_label: null, note: 'Stored on gateway' };
  const f = fixture({ gateway: entry => json({ receipt: receipt(), analysis: null, final: { ...finding, job_section_id: id(401) }, draft: remoteDraft }) });
  await f.client.saveDraft(draft({ request_id: id(1), job_section_id: id(403), note: 'Dirty local words', final: { ...finding, title: 'Dirty title' } }));
  const got = await status(f.client);
  assert.deepEqual(got.draft, remoteDraft); assert.equal(got.analysis, null); assert.equal(got.final.job_section_id, id(401));
  const local = await f.client.loadDraft(); assert.equal(local.note, 'Dirty local words'); assert.equal(local.final.title, 'Dirty title'); assert.equal(local.job_section_id, id(403));
});

test('V2.3 cache namespace preserves V2.1 stores and legacy frame arrays migrate without changing candidate/original bytes', async () => {
  const f = fixture(); const meta = await f.client.storeMedia(id(1), file(), 'photo');
  await f.client.saveDraft(draft({ request_id: id(1), note: 'Keep me', pending_action: { action: 'analyze', request_id: id(1), note: 'Pending words', frames: { [meta.capture_id]: [frame] } } }));
  await f.store.transaction(state => { delete state.draft.job_section_id; state.draft.pending_action.frames = [{ capture_id: meta.capture_id, jpegs: [frame] }]; return { state, value: null }; });
  const got = await fixture({ store: f.store }).client.loadDraft();
  assert.equal(got.job_section_id, ''); assert.equal(got.revision, 1); assert.equal(got.note, 'Keep me'); assert.equal(got.pending_action.note, 'Pending words');
  assert.deepEqual(got.pending_action.frames, { [meta.capture_id]: [frame] });
  assert.ok(sandboxDatabaseName(SANDBOX_JOB_ID, SANDBOX_CLEANER_ID).startsWith('tenouttaten-analyzer-sandbox-v23:'));
  assert.ok(sandboxAuthStorageKey(SANDBOX_CLEANER_ID).includes('sandbox-v23-auth'));
  assert.deepEqual(new Uint8Array(await (await f.client.readLocalBlob(meta.capture_id)).arrayBuffer()), JPEG);
});

async function savedRegistered(f, original = file(), kind = 'photo') {
  const pending = await f.client.storeMedia(id(1), original, kind);
  await f.client.stageUpload(id(1), pending.capture_id);
  const meta = (await f.client.listLocalMedia(id(1))).find(item => item.capture_id === pending.capture_id);
  const response = await register(f.client, meta);
  await f.client.reconcileReceiptMedia(response.receipt);
  return (await f.client.listLocalMedia(id(1))).find(item => item.capture_id === meta.capture_id);
}

test('V2.3 missing registered original requeues exact original/upload/provenance once, locally and atomically', async () => {
  const originalBytes = Uint8Array.of(137, 80, 78, 71, 1, 2, 3);
  const f = fixture({ photoConverter: async () => new Blob([JPEG], { type: 'image/jpeg' }) });
  const meta = await savedRegistered(f, file('image/png', originalBytes, 'exact-original.png'));
  await f.client.saveDraft(draft({ request_id: id(1), note: 'My observation', final: { ...finding, title: 'Dirty title' }, pending_action: { action: 'analyze', request_id: id(1), note: 'Pending words', frames: { [meta.capture_id]: [frame] } } }));
  const prior = await f.snapshot(); const confirmed = receipt({ state: 'analyzed', analysis_current: true, media: [] });
  const calls = f.requests.length;
  const result = await f.client.reconcileReceiptMedia(confirmed);
  assert.equal(f.requests.length, calls); assert.equal(result.length, 1); assert.notEqual(result[0].capture_id, meta.capture_id);
  assert.deepEqual(result[0], { ...meta, capture_id: result[0].capture_id, previous_capture_id: meta.capture_id, status: 'local', error: '' });
  const state = await f.snapshot(); const saved = state.media[result[0].capture_id];
  assert.equal(state.media[meta.capture_id], undefined);
  assert.deepEqual(new Uint8Array(await saved.original.arrayBuffer()), originalBytes);
  assert.deepEqual(new Uint8Array(await saved.upload.arrayBuffer()), JPEG);
  assert.deepEqual(saved.frames, prior.media[meta.capture_id].frames);
  assert.deepEqual(state.draft.final, prior.draft.final); assert.equal(state.draft.note, prior.draft.note);
  assert.equal(state.draft.pending_action.note, 'Pending words'); assert.deepEqual(state.draft.pending_action.frames, { [result[0].capture_id]: [frame] });
  assert.deepEqual(confirmed.media, []); assert.deepEqual(await f.client.reconcileReceiptMedia(confirmed), result);
});

test('V2.3 reconciliation preserves never-registered pending and failed originals and excludes explicit removals', async () => {
  const f = fixture({ photoConverter: async () => { throw new Error('Keep failed original'); } });
  const pending = await f.client.storeMedia(id(1), file(), 'photo');
  const failed = await f.client.storeMedia(id(1), file('image/heic', Uint8Array.of(0, 1), 'failed.heic'), 'photo');
  await assert.rejects(f.client.stageUpload(id(1), failed.capture_id), /Keep failed original/);
  const registered = await savedRegistered(f);
  const before = await f.client.listLocalMedia(id(1));
  const calls = f.requests.length;
  assert.deepEqual(await f.client.reconcileReceiptMedia(receipt(), registered.capture_id), before);
  assert.equal(f.requests.length, calls); assert.equal(before[0].capture_id, pending.capture_id); assert.equal(before[1].capture_id, failed.capture_id);
});

test('V2.3 reconciliation does not requeue closed/analyzing requests or invent files for remote captures', async () => {
  const f = fixture(); const meta = await savedRegistered(f);
  for (const state of ['analyzing', 'submitted', 'failed', 'revoked', 'discarded']) {
    const result = await f.client.reconcileReceiptMedia(receipt({ state, media: [{ capture_id: id(987), kind: 'photo' }] }));
    assert.equal(result[0].capture_id, meta.capture_id); assert.equal(result.length, 1);
  }
  assert.equal(await f.client.readLocalBlob(id(987)), null);
  const remoteOnly = fixture(); const authoritative = receipt({ media: [{ capture_id: id(900), kind: 'photo' }] });
  assert.deepEqual(await remoteOnly.client.reconcileReceiptMedia(authoritative), []);
  assert.deepEqual(authoritative.media, [{ capture_id: id(900), kind: 'photo' }]);
  assert.equal(remoteOnly.requests.length, 0);
});

test('V2.3 reconciliation rollback cannot lose or duplicate original evidence and rejects cross-job receipts', async () => {
  const backing = createMemorySandboxStore(); let refuse = false;
  const store = { transaction(operation) { return backing.transaction(state => { const next = operation(state); if (refuse) throw new LocalPersistenceError('Injected reconciliation quota failure'); return next; }); } };
  const f = fixture({ store }); const meta = await savedRegistered(f); const before = await f.snapshot();
  refuse = true; await assert.rejects(f.client.reconcileReceiptMedia(receipt()), LocalPersistenceError); refuse = false;
  assert.deepEqual((await f.snapshot()).media[meta.capture_id].metadata, before.media[meta.capture_id].metadata);
  await code(f.client.reconcileReceiptMedia(receipt({ job_id: id(999) })), 'NOT_YOUR_JOB');
  assert.deepEqual(new Uint8Array(await (await f.client.readLocalBlob(meta.capture_id)).arrayBuffer()), JPEG);
});

test('V2.3 notes-only and voice-only preparation returns MEDIA_NOT_READY without making an analyze call or attempt', async () => {
  for (const voice of [false, true]) {
    const f = fixture(); if (voice) await savedRegistered(f, file('audio/webm', Uint8Array.of(1), 'voice.webm'), 'voice');
    await code(f.client.prepareAnalyze({ action: 'analyze', request_id: id(1), note: 'Accurate words belong in Report Issue.' }), 'MEDIA_NOT_READY', 422);
    assert.equal(f.requests.some(entry => entry.body?.action === 'analyze'), false);
    assert.equal(f.getReceipt().analysis_attempts, 0); assert.equal((await f.snapshot())?.draft ?? null, null);
  }
});
