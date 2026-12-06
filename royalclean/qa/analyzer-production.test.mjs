import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const temp = await mkdtemp(path.join(root, 'node_modules', '.analyzer-production-'));
const originalFetch = globalThis.fetch;
globalThis.fetch = async () => { throw new Error('Production tests forbid all real network/auth/backend access.'); };
after(async () => { globalThis.fetch = originalFetch; await rm(temp, { recursive: true, force: true }); });
await build({ stdin: { contents: "export * from './src/analyzer/productionApi.ts'; export * from './src/analyzer/wireV21.ts'; export * from './src/analyzer/contract.ts'; export { FunctionsHttpError } from '@supabase/supabase-js';", resolveDir: root }, bundle: true, platform: 'node', format: 'esm', target: 'node22', outfile: path.join(temp, 'adapter.mjs'), logLevel: 'silent' });
const api = await import(pathToFileURL(path.join(temp, 'adapter.mjs')).href);
const { createProductionAnalyzerClient, createMemoryProductionStore, createIndexedDbProductionStore, productionDatabaseName, PRODUCTION_MODE, LocalPersistenceError, DraftRevisionError, AnalyzerConnectivityError, AnalyzerApiError, FunctionsHttpError, emptyDraft, V21_LIMITS, validateFramesV21 } = api;
const id = n => `87000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const JOB = id(10), CLEANER = id(20), ROOM = id(30);
const JPEG = Uint8Array.of(255, 216, 255, 217), frame = Buffer.from(JPEG).toString('base64');
const file = (type = 'image/jpeg', bytes = JPEG, name = 'original.jpg') => Object.assign(new Blob([bytes], { type }), { name });
const bytes = async blob => new Uint8Array(await blob.arrayBuffer());
const receipt = (extra = {}) => ({ request_id: id(1), job_id: JOB, state: 'open', media: [], analysis_current: false, analysis_attempts: 0, assessment_id: null, issue_id: null, attached_to_existing: false, created_at: '2026-12-06T06:00:00Z', updated_at: '2026-12-06T06:00:00Z', submitted_at: null, ...extra });
const analysis = { condition: 'Gateway headline', summary: 'Gateway description', component: 'Sink', visible_condition: 'Drip', urgency: 'moderate', urgency_reason: 'Wet cabinet', safety_now: 'Keep clear.', questions: ['Is the area wet?'], retake: 'Show the connection.', suggested_urgency: 'needs_attention', cleaner_guidance: { safe_steps: ['Keep clear'], do_not: ['Do not repair'], guest_ready: 'unsure' } };
const serverDraft = { job_section_id: null, room_id: null, room_label: null, note: null };
const context = { practice: false, home: { name: 'Injected test home', locked: true }, job: { id: JOB, date: '2026-12-06', status: 'in_progress' }, rooms: [{ id: ROOM, name: 'Kitchen', floor: 'Main' }], sections: [{ job_section_id: id(401), title: 'Kitchen', rooms: [{ id: ROOM, name: 'Kitchen', floor: 'Main' }] }, { job_section_id: id(402), title: 'Arrival', rooms: [] }, { job_section_id: id(403), title: 'Bathrooms', rooms: [{ id: id(501), name: 'Bathroom', floor: 'Main' }, { id: id(502), name: 'Ensuite', floor: 'Main' }] }], limits: { max_media: 6, max_voice: 1, max_mb: { photo: 15, video: 50, voice: 10 }, left_this_job: 5, left_today: 15 } };
const finding = { title: 'Cleaner correction', description: 'My original words', category: 'maintenance', urgency: 'low', room_id: ROOM };
const draft = (extra = {}) => ({ ...emptyDraft(), mode: PRODUCTION_MODE, job_id: JOB, cleaner_id: CLEANER, ...extra });
const httpError = (body, status = 409) => ({ data: null, error: new FunctionsHttpError(Response.json(body, { status })) });
const gatewayError = (code, status, message = `Server ${code}`, extra = {}) => httpError({ error: { code, message, retry_after_seconds: null, receipt: null, ...extra } }, status);
/** Only this injected SDK/store is exercised. No passwords, live session, endpoints or real writes. */
function harness(options = {}) {
  let current = receipt(), generated = 1000, userId = CLEANER, sessionId = CLEANER;
  const calls = [], uploads = [], events = [];
  const store = options.store ?? createMemoryProductionStore();
  const sdk = {
    auth: {
      async getUser() { events.push('getUser'); return options.user ? options.user() : { data: { user: userId ? { id: userId } : null }, error: null }; },
      async getSession() { events.push('getSession'); return options.session ? options.session() : { data: { session: sessionId ? { access_token: 'injected-existing-ops-session', user: { id: sessionId } } : null }, error: null }; },
    },
    functions: { async invoke(name, { body }) {
      assert.equal(name, 'cleaner-analyzer'); events.push(body.action); calls.push(structuredClone(body));
      if (options.gateway) { const response = await options.gateway(body, structuredClone(current)); if (response !== undefined) return response; }
      let data;
      switch (body.action) {
        case 'context': data = context; break;
        case 'open_issues': data = { issues: [{ issue_id: id(200), job_section_id: null, room: null, category: 'maintenance', urgency: 'low', title: 'Existing issue', created_at: '2026-12-06T06:00:00Z', from: 'report' }] }; break;
        case 'receipts': data = { receipts: [current] }; break;
        case 'add_media': if (!current.media.some(m => m.capture_id === body.capture_id)) current = { ...current, media: [...current.media, { capture_id: body.capture_id, kind: body.kind }], analysis_current: false }; data = { receipt: current }; break;
        case 'remove_media': current = { ...current, media: current.media.filter(m => m.capture_id !== body.capture_id), analysis_current: false }; data = { receipt: current }; break;
        case 'analyze': current = { ...current, state: 'analyzed', analysis_current: true, analysis_attempts: current.analysis_attempts + 1 }; data = { receipt: current, analysis: { ...analysis, cost: 999, trade: 'private', technical_name: 'private' }, open_issues: [] }; break;
        case 'submit': current = { ...current, state: 'submitted', assessment_id: id(700), issue_id: id(701), submitted_at: '2026-12-06T06:00:00Z' }; data = { receipt: current }; break;
        case 'discard': current = { ...current, state: 'discarded' }; data = { receipt: current }; break;
        case 'status': data = { receipt: current, draft: serverDraft, analysis: ['analyzed', 'submitted'].includes(current.state) ? analysis : null, final: current.state === 'submitted' ? { ...finding, disagrees: true } : null }; break;
        default: data = { receipt: current };
      }
      return { data: structuredClone(data), error: null };
    } },
    storage: { from(bucket) { assert.equal(bucket, 'rs-media'); return { async upload(uploadPath, blob, uploadOptions) {
      events.push('upload'); const entry = { path: uploadPath, blob, options: uploadOptions }; uploads.push(entry);
      return options.upload ? options.upload(entry, uploads.length) : { data: { path: uploadPath }, error: null };
    } }; } },
  };
  const client = createProductionAnalyzerClient({ client: sdk, jobId: options.jobId ?? JOB, cleanerId: options.cleanerId ?? CLEANER, store, now: () => new Date('2026-12-06T06:30:00Z'), uuid: options.uuid ?? (() => id(generated++)), photoConverter: options.photoConverter, frameExtractor: options.frameExtractor });
  return { client, sdk, store, calls, uploads, events, snapshot: () => store.transaction(state => ({ state, value: state })), setReceipt: next => { current = next; }, getReceipt: () => structuredClone(current), setIdentity: (user, session = user) => { userId = user; sessionId = session; } };
}
async function code(promise, expected, http) {
  await assert.rejects(promise, error => { assert.ok(error instanceof AnalyzerApiError); assert.equal(error.body.error.code, expected); if (http) assert.equal(error.status, http); return true; });
}
const status = client => client.call({ action: 'status', request_id: id(1) });
const register = (client, meta) => client.call({ action: 'add_media', request_id: meta.request_id, capture_id: meta.capture_id, kind: meta.kind, content_type: meta.content_type, size_bytes: meta.size_bytes, device_time: meta.device_time });
async function registered(h, original = file(), kind = 'photo') {
  const pending = await h.client.storeMedia(id(1), original, kind);
  await h.client.stageUpload(id(1), pending.capture_id);
  const [meta] = (await h.client.listLocalMedia(id(1))).filter(item => item.capture_id === pending.capture_id);
  const response = await register(h.client, meta); await h.client.reconcileReceiptMedia(response.receipt);
  return (await h.client.listLocalMedia(id(1))).find(item => item.capture_id === meta.capture_id);
}

test('factory requires the existing injected SDK and actual UUIDs; creation has no authentication or requests', () => {
  assert.throws(() => createProductionAnalyzerClient(), /existing OPS/);
  assert.throws(() => harness({ jobId: 'not-a-job' }), /UUID/);
  assert.throws(() => harness({ cleanerId: '../other' }), /UUID/);
  const h = harness({ jobId: id(998), cleanerId: id(999) }); assert.equal(h.client.jobId, id(998)); assert.equal(h.client.cleanerId, id(999)); assert.equal(h.client.mode, 'production'); assert.deepEqual(h.events, []);
  for (const method of ['call', 'loadDraft', 'saveDraft', 'storeMedia', 'listLocalMedia', 'readLocalBlob', 'stageUpload', 'updateLocalMedia', 'removeLocalMedia', 'reconcileReceiptMedia', 'prepareAnalyze']) assert.equal(typeof h.client[method], 'function');
  h.client.setScenario('normal'); assert.throws(() => h.client.setScenario('offline'), /production Analyzer.*No simulated/);
});

test('every gateway and storage remote action verifies the same existing server user and SDK session', async () => {
  const h = harness(); await h.client.call({ action: 'start', job_id: JOB, request_id: id(1) });
  const meta = await h.client.storeMedia(id(1), file(), 'photo'); await h.client.stageUpload(id(1), meta.capture_id); await register(h.client, meta);
  for (let i = 0; i < h.events.length; i++) if (!['getUser', 'getSession'].includes(h.events[i])) assert.deepEqual(h.events.slice(i - 2, i), ['getUser', 'getSession']);
  assert.equal(h.uploads[0].path, `cleaning/${JOB}/${CLEANER}/${id(1)}/${meta.capture_id}.jpg`);
  assert.deepEqual(h.uploads[0].options, { contentType: 'image/jpeg', upsert: false });
  assert.equal(Object.hasOwn(h.calls.find(body => body.action === 'add_media'), 'size_bytes'), false);
});

test('server-user mismatch and session-user mismatch reject before any remote action or draft read', async () => {
  for (const [user, session] of [[id(99), id(99)], [CLEANER, id(99)], [null, null], [CLEANER, null]]) {
    const h = harness(); h.setIdentity(user, session); await code(h.client.loadDraft(), 'SIGN_IN', 401); await code(status(h.client), 'SIGN_IN', 401); assert.deepEqual(h.calls, []); assert.deepEqual(h.uploads, []); assert.equal(await h.snapshot(), null);
  }
});

test('identity changed after status during conversion is refused immediately before upload', async () => {
  let h; h = harness({ photoConverter: async () => { h.setIdentity(id(99)); return new Blob([JPEG], { type: 'image/jpeg' }); } });
  const original = file('image/png', Uint8Array.of(137, 80, 78, 71)); const meta = await h.client.storeMedia(id(1), original, 'photo');
  await code(h.client.stageUpload(id(1), meta.capture_id), 'SIGN_IN', 401); assert.equal(h.uploads.length, 0); assert.deepEqual(await bytes(await h.client.readLocalBlob(meta.capture_id)), await bytes(original));
});

test('session verification failures are truthful; there is no login, refresh or simulated session', async () => {
  await code(status(harness({ user: () => ({ data: { user: null }, error: { status: 401, message: 'Expired OPS session' } }) }).client), 'SIGN_IN', 401);
  await assert.rejects(status(harness({ user: () => { throw new TypeError('offline'); } }).client), AnalyzerConnectivityError);
  await assert.rejects(status(harness({ user: () => ({ data: { user: null }, error: { name: 'AuthRetryableFetchError', status: 0 } }) }).client), AnalyzerConnectivityError);
  await code(status(harness({ session: () => ({ data: { session: { user: { id: CLEANER } } }, error: null }) }).client), 'SIGN_IN', 401);
});

test('all direct and unexpected nested body job IDs are scoped before calls, including analyze and submit', async () => {
  const h = harness();
  for (const body of [{ action: 'context', job_id: id(99) }, { action: 'open_issues', job_id: id(99) }, { action: 'start', job_id: id(99), request_id: id(1) }, { action: 'receipts', job_id: id(99) }, { action: 'analyze', request_id: id(1), job_id: id(99), note: '' }, { action: 'status', request_id: id(1), job_id: id(99) }, { action: 'submit', request_id: id(1), final: { ...finding, job_id: id(99) }, attach_to_issue_id: null, cleaner_disagrees: false, cleaner_note: '' }]) await code(h.client.call(body), 'NOT_YOUR_JOB', 403);
  await code(h.client.prepareAnalyze({ action: 'analyze', request_id: id(1), job_id: id(99), note: '' }), 'NOT_YOUR_JOB');
  assert.equal(h.events.length, 0);
});

test('response job/request mismatch is rejected; errors never fabricate records', async () => {
  for (const remote of [receipt({ job_id: id(99) }), receipt({ request_id: id(99) })]) await assert.rejects(status(harness({ gateway: () => ({ data: { receipt: remote }, error: null }) }).client), error => error.status === 502 && /Invalid production Analyzer response:/.test(error.message) && !/sandbox/.test(error.message));
  await code(harness({ gateway: () => ({ data: { ...context, job: { ...context.job, id: id(99) } }, error: null }) }).client.call({ action: 'context', job_id: JOB }), 'SERVER', 502);
});

test('exact V2.3 context, issue, analysis, final and server-draft normalization hides management fields', async () => {
  const h = harness(); const c = await h.client.call({ action: 'context', job_id: JOB }); assert.deepEqual(c.limits, V21_LIMITS); assert.equal(c.home.locked, true); assert.deepEqual(c.sections, context.sections);
  assert.equal((await h.client.call({ action: 'open_issues', job_id: JOB })).issues[0].room, null);
  const a = await h.client.call({ action: 'analyze', request_id: id(1), note: 'Observed' }); assert.deepEqual(a.analysis.safety_now, ['Keep clear.']); assert.equal(a.analysis.condition, analysis.condition); assert.equal(a.analysis.retake, analysis.retake); assert.equal(a.analysis.cleaner_guidance.guest_ready, 'unsure');
  for (const field of ['cost', 'trade', 'technical_name']) assert.equal(field in a.analysis, false);
  await h.client.call({ action: 'submit', request_id: id(1), final: finding, attach_to_issue_id: null, cleaner_disagrees: true, cleaner_note: 'My correction' });
  const s = await status(h.client); assert.deepEqual(s.draft, serverDraft); assert.equal(s.final.cleaner_disagrees, true);
});

test('request field whitelists remove byte size, home, identity, provider, management and explicit voice assertions', async () => {
  const h = harness(); const privateFields = { cleaner_id: id(22), home_id: id(33), provider: 'forbidden', authorization: 'forbidden', role: 'admin' };
  await h.client.call({ action: 'context', job_id: JOB, ...privateFields }); assert.deepEqual(h.calls.at(-1), { action: 'context', job_id: JOB });
  await register(h.client, { request_id: id(1), capture_id: id(2), kind: 'photo', content_type: 'image/jpeg', size_bytes: 999, device_time: 'frozen time', ...privateFields });
  assert.deepEqual(h.calls.at(-1), { action: 'add_media', request_id: id(1), capture_id: id(2), kind: 'photo', content_type: 'image/jpeg', device_time: 'frozen time' });
  await h.client.call({ action: 'analyze', request_id: id(1), note: 'Frozen', voice_capture_id: id(5), room_id: ROOM, room_label: 'Ignored', frames: { [id(3)]: [`data:image/jpeg;base64,${frame}`] }, ...privateFields });
  assert.deepEqual(h.calls.at(-1), { action: 'analyze', request_id: id(1), job_id: JOB, note: 'Frozen', room_id: ROOM, frames: { [id(3)]: [frame] } });
  await h.client.call({ action: 'submit', request_id: id(1), final: { ...finding, ...privateFields }, attach_to_issue_id: id(200), cleaner_disagrees: true, cleaner_note: 'Mine', ...privateFields });
  assert.deepEqual(h.calls.at(-1), { action: 'submit', request_id: id(1), final: finding, attach_to_issue_id: id(200), cleaner_disagrees: true, cleaner_note: 'Mine' });
});

test('V2.3 section precedence uses server sections; single/no-room section suppresses room and multi-room validates selection', async () => {
  const h = harness();
  for (const [section, room, expected] of [[context.sections[0], ROOM, undefined], [context.sections[1], ROOM, undefined], [context.sections[2], id(502), id(502)]]) {
    await h.client.call({ action: 'analyze', request_id: id(1), job_section_id: section.job_section_id, room_id: room, room_label: 'Ignored', note: '' });
    assert.equal(h.calls.at(-1).room_id, expected); assert.equal(h.calls.at(-1).job_section_id, section.job_section_id); assert.equal('room_label' in h.calls.at(-1), false);
    await h.client.call({ action: 'submit', request_id: id(1), final: { ...finding, job_section_id: section.job_section_id, room_id: room, room_label: 'Ignored' }, attach_to_issue_id: null, cleaner_disagrees: false, cleaner_note: '' });
    assert.equal(h.calls.at(-1).final.room_id, expected); assert.equal('room_label' in h.calls.at(-1).final, false);
  }
  assert.equal(h.calls.filter(body => body.action === 'context').length, 1);
  await code(h.client.call({ action: 'analyze', request_id: id(1), job_section_id: id(403), room_id: ROOM, note: '' }), 'INVALID_REQUEST');
  await code(h.client.call({ action: 'analyze', request_id: id(1), job_section_id: id(999), note: '' }), 'INVALID_REQUEST');
  await h.client.call({ action: 'analyze', request_id: id(1), job_section_id: id(403), room_label: 'Unresolved', note: '' }); assert.equal(h.calls.at(-1).room_label, 'Unresolved');
});

test('backend gates are authoritative, retain original codes/messages/retry intervals/receipt and never fall back', async () => {
  for (const [gate, http] of [['NOT_A_CLEANER', 403], ['NOT_YOUR_JOB', 403], ['JOB_NOT_ACTIVE', 403], ['PRACTICE_ONLY', 403], ['HOME_NOT_LINKED', 409], ['ANALYZER_OFF', 503], ['AI_UNAVAILABLE', 502], ['IN_PROGRESS', 409], ['FUTURE_GATEWAY_CODE', 400]]) {
    const expected = receipt({ state: 'analyzing' }); const h = harness({ gateway: () => gatewayError(gate, http, `Actual ${gate}`, { retry_after_seconds: 17, receipt: expected }) });
    await assert.rejects(status(h.client), error => { assert.equal(error.status, http); assert.equal(error.message, `Actual ${gate}`); assert.equal(error.body.error.code, gate); assert.equal(error.body.error.retry_after_seconds, 17); assert.deepEqual(error.body.error.receipt, expected); return true; }); assert.equal(await h.snapshot(), null);
  }
  const realMessage = 'Invalid sandbox gateway response: actual server wording';
  await assert.rejects(status(harness({ gateway: () => gatewayError('SERVER', 502, realMessage) }).client), error => error.message === realMessage);
});

test('unreadable HTTP errors and failed transport are truthful production errors, never fake successful receipts', async () => {
  await assert.rejects(status(harness({ gateway: () => ({ data: null, error: new FunctionsHttpError(new Response('not json', { status: 500 })) }) }).client), error => error.status === 500 && /production Analyzer/.test(error.message));
  for (const gateway of [() => { throw new TypeError('offline'); }, () => ({ data: null, error: new Error('relay refused') })]) await assert.rejects(status(harness({ gateway }).client), error => error instanceof AnalyzerConnectivityError && /production/.test(error.message));
});

test('server practice envelopes remain explicit and contain no manufactured home or receipt', async () => {
  const h = harness({ gateway: body => ({ data: body.action === 'context' ? { practice: true } : { practice: true, analysis }, error: null }) });
  assert.deepEqual(await h.client.call({ action: 'context', job_id: JOB }), { practice: true }); const result = await h.client.call({ action: 'analyze', request_id: id(1), note: '' }); assert.equal(result.practice, true); assert.equal('receipt' in result, false); assert.equal(h.uploads.length, 0); assert.equal(await h.snapshot(), null);
});

test('draft compare-and-increment prevents stale and simultaneous updates; reload retains the exact frozen candidate', async () => {
  const h = harness(); const pending = { action: 'analyze', request_id: id(1), job_id: JOB, note: 'Frozen candidate', frames: { [id(3)]: [frame] } };
  const saved = await h.client.saveDraft(draft({ request_id: id(1), note: 'Dirty user text', pending_action: pending, recovery_required: true })); assert.equal(saved.revision, 1); assert.equal(saved.saved_at, '2026-12-06T06:30:00.000Z');
  const results = await Promise.allSettled([h.client.saveDraft({ ...saved, note: 'A' }), h.client.saveDraft({ ...saved, note: 'B' })]); assert.equal(results.filter(r => r.status === 'fulfilled').length, 1); assert.ok(results.find(r => r.status === 'rejected').reason instanceof DraftRevisionError);
  await assert.rejects(h.client.saveDraft(saved), DraftRevisionError); const reloaded = await harness({ store: h.store }).client.loadDraft(); assert.equal(reloaded.note, 'A'); assert.deepEqual(reloaded.pending_action, pending); assert.equal(reloaded.recovery_required, true);
});

test('draft and snapshot ownership isolate production, Practice, sandbox, actual jobs and cleaners without clearing anything', async () => {
  const h = harness();
  for (const extra of [{ mode: 'local-simulation' }, { mode: 'integration-sandbox' }, { job_id: id(99) }, { cleaner_id: id(99) }, { pending_action: { action: 'status', request_id: id(99) } }, { receipt: receipt({ job_id: id(99) }) }]) await code(h.client.saveDraft(draft(extra)), 'INVALID_REQUEST');
  for (const extra of [{ mode: 'local-simulation' }, { mode: 'integration-sandbox' }, { job_id: id(99) }, { cleaner_id: id(99) }]) {
    const initial = { version: 1, mode: 'production', job_id: JOB, cleaner_id: CLEANER, draft: null, media: {}, ...extra }; const store = createMemoryProductionStore(initial); await assert.rejects(harness({ store }).client.loadDraft(), LocalPersistenceError); assert.deepEqual(await store.transaction(state => ({ state, value: state })), initial);
  }
  assert.equal(productionDatabaseName(JOB, CLEANER), `tenouttaten-analyzer-production-v23:${JOB}:${CLEANER}`); assert.notEqual(productionDatabaseName(id(99), CLEANER), productionDatabaseName(JOB, CLEANER)); assert.notEqual(productionDatabaseName(JOB, id(99)), productionDatabaseName(JOB, CLEANER));
});

test('remote status does not overwrite unsynced local final, section, note or cleaner correction', async () => {
  const h = harness(); const saved = await h.client.saveDraft(draft({ request_id: id(1), job_section_id: id(403), note: 'Dirty words', final: { ...finding, title: 'Dirty title' }, cleaner_note: 'Dirty correction' })); h.setReceipt(receipt({ state: 'submitted', issue_id: id(999) }));
  await status(h.client); const got = await h.client.loadDraft(); assert.deepEqual(got, saved);
});

test('original-first atomic save happens before codec; original and real converted JPEG remain distinct across reopen', async () => {
  const originalBytes = Uint8Array.of(137, 80, 78, 71, 9); const original = file('IMAGE/PNG; x=original', originalBytes, 'selected.png'); let conversions = 0;
  const h = harness({ photoConverter: async blob => { conversions++; const stored = await h.snapshot(); assert.deepEqual(await bytes(stored.media[id(1000)].original), originalBytes); assert.equal(blob.type, 'image/png'); return new Blob([JPEG], { type: 'image/jpeg' }); } });
  const pending = await h.client.storeMedia(id(1), original, 'photo'); assert.equal(conversions, 0); assert.equal(pending.upload_prepared, false); assert.equal(pending.content_type, 'image/jpeg'); assert.equal(h.uploads.length, 0);
  await h.client.stageUpload(id(1), pending.capture_id); const [meta] = await h.client.listLocalMedia(id(1)); assert.equal(conversions, 1); assert.equal(meta.upload_prepared, true); assert.equal(meta.size_bytes, JPEG.length); assert.equal(meta.original_size_bytes, originalBytes.length); assert.equal(meta.name, 'selected.png');
  const stored = (await h.snapshot()).media[meta.capture_id]; assert.deepEqual(await bytes(stored.original), originalBytes); assert.equal(stored.original.type, original.type); assert.deepEqual(await bytes(stored.upload), JPEG);
  const reopened = harness({ store: h.store }); assert.deepEqual(await bytes(await reopened.client.readLocalBlob(meta.capture_id)), originalBytes);
  assert.deepEqual(Object.keys(await h.snapshot()).sort(), ['version', 'mode', 'job_id', 'cleaner_id', 'draft', 'media'].sort());
});

test('failed HEIC preparation retains exact original, metadata and capture ID; reopen retry uses actual JPEG without a new capture', async () => {
  const originalBytes = Uint8Array.of(0, 0, 0, 24, 102, 116, 121, 112); const original = file('', originalBytes, 'selected.heic');
  const h = harness({ photoConverter: async () => { throw new Error('Injected local HEIC decoder refusal'); } }); const pending = await h.client.storeMedia(id(1), original, 'photo'); await assert.rejects(h.client.stageUpload(id(1), pending.capture_id), /decoder refusal/);
  const [failed] = await h.client.listLocalMedia(id(1)); assert.equal(failed.status, 'error'); assert.equal(failed.upload_prepared, false); assert.equal(h.uploads.length, 0); assert.deepEqual(await bytes(await h.client.readLocalBlob(failed.capture_id)), originalBytes);
  const reopened = harness({ store: h.store, uuid: () => { throw new Error('No new capture on retry'); }, photoConverter: async blob => { assert.equal(blob.type, 'image/heic'); assert.deepEqual(await bytes(blob), originalBytes); return new Blob([JPEG], { type: 'image/jpeg' }); } });
  await reopened.client.stageUpload(id(1), failed.capture_id); const [prepared] = await reopened.client.listLocalMedia(id(1)); assert.equal(prepared.capture_id, pending.capture_id); assert.equal(prepared.device_time, pending.device_time); assert.equal(prepared.error, ''); assert.equal(prepared.upload_prepared, true); assert.deepEqual(await bytes(reopened.uploads[0].blob), JPEG); assert.deepEqual(await bytes(await reopened.client.readLocalBlob(failed.capture_id)), originalBytes);
});

test('invalid JPEG conversion and caller-asserted preparation refuse without upload or dropping original', async () => {
  const h = harness({ photoConverter: async blob => new Blob([blob], { type: 'image/jpeg' }) }); const pending = await h.client.storeMedia(id(1), file('image/heic', Uint8Array.of(0, 1)), 'photo'); await code(h.client.stageUpload(id(1), pending.capture_id), 'MEDIA_TYPE', 415);
  const [saved] = await h.client.listLocalMedia(id(1)); await code(h.client.updateLocalMedia({ ...saved, upload_prepared: true }), 'INVALID_REQUEST'); await code(h.client.updateLocalMedia({ ...saved, status: 'staged', error: '' }), 'MEDIA_NOT_READY'); assert.equal(h.uploads.length, 0); assert.ok(await h.client.readLocalBlob(saved.capture_id));
});

test('file and converted-copy MiB limits and 6+1 counts are enforced atomically', async () => {
  const h = harness();
  for (const [type, kind, limit] of [['image/jpeg', 'photo', 15], ['video/mp4', 'video', 50], ['audio/webm', 'voice', 10]]) await code(h.client.storeMedia(id(1), file(type, new Uint8Array(limit * 1024 ** 2 + 1)), kind), 'MEDIA_TOO_LARGE', 413);
  for (let n = 0; n < 6; n++) await h.client.storeMedia(id(1), file(), 'photo'); await code(h.client.storeMedia(id(1), file(), 'photo'), 'MEDIA_TOO_LARGE'); await h.client.storeMedia(id(1), file('audio/webm', Uint8Array.of(1)), 'voice'); await code(h.client.storeMedia(id(1), file('audio/webm', Uint8Array.of(2)), 'voice'), 'MEDIA_TOO_LARGE'); assert.equal((await h.client.listLocalMedia(id(1))).length, 7);
  const huge = harness({ photoConverter: async () => new Blob([JPEG, new Uint8Array(15 * 1024 ** 2)], { type: 'image/jpeg' }) }); const pending = await huge.client.storeMedia(id(1), file('image/png', Uint8Array.of(1)), 'photo'); await code(huge.client.stageUpload(id(1), pending.capture_id), 'MEDIA_TOO_LARGE'); assert.equal(huge.uploads.length, 0); assert.equal((await huge.snapshot()).media[pending.capture_id].metadata.upload_prepared, false);
});

test('upload refusal and dropped SDK upload preserve original bytes and stable IDs without false staging', async () => {
  for (const upload of [() => ({ data: null, error: { statusCode: '403', message: 'Actual storage policy refused' } }), () => ({ data: null, error: { message: 'Network lost' } }), () => { throw new TypeError('Network lost'); }]) {
    const h = harness({ upload }); const meta = await h.client.storeMedia(id(1), file(), 'photo'); await assert.rejects(h.client.stageUpload(id(1), meta.capture_id), error => error instanceof AnalyzerConnectivityError || error.body.error.code === 'UPLOAD_REFUSED'); assert.deepEqual(await bytes(await h.client.readLocalBlob(meta.capture_id)), JPEG); assert.equal((await h.snapshot()).media[meta.capture_id].metadata.status, 'local'); assert.equal(h.uploads[0].path, `cleaning/${JOB}/${CLEANER}/${id(1)}/${meta.capture_id}.jpg`);
  }
});

test('same-ID 409 recovery runs status then real add_media; no SELECT, replacement capture or upsert', async () => {
  const h = harness({ uuid: () => id(1000), upload: () => ({ data: null, error: { statusCode: '409', message: 'Already exists' } }) }); const meta = await h.client.storeMedia(id(1), file(), 'photo'); await h.client.stageUpload(id(1), meta.capture_id);
  assert.deepEqual(h.events.slice(h.events.indexOf('upload')).filter(e => !['getUser', 'getSession'].includes(e)), ['upload', 'status', 'add_media']); assert.equal(h.getReceipt().media[0].capture_id, meta.capture_id); assert.equal((await h.snapshot()).media[meta.capture_id].metadata.status, 'registered');
  await h.client.stageUpload(id(1), meta.capture_id); assert.equal(h.uploads.length, 1); assert.deepEqual(Object.keys((await h.snapshot()).media), [id(1000)]);
});

test('same-ID 409 verification rejection retains original and real MEDIA_NOT_READY receipt', async () => {
  const expected = receipt(); const h = harness({ upload: () => ({ data: null, error: { statusCode: 409, message: 'Duplicate' } }), gateway: body => body.action === 'add_media' ? gatewayError('MEDIA_NOT_READY', 422, 'Actual object missing', { receipt: expected }) : undefined });
  const meta = await h.client.storeMedia(id(1), file(), 'photo'); await code(h.client.stageUpload(id(1), meta.capture_id), 'MEDIA_NOT_READY', 422); assert.ok(await h.client.readLocalBlob(meta.capture_id)); assert.equal((await h.snapshot()).media[meta.capture_id].metadata.status, 'local'); assert.equal(h.uploads.length, 1);
});

test('lost upload response followed by duplicate retries identical bytes/path without allocating a capture', async () => {
  const h = harness({ upload: (_entry, n) => n === 1 ? { data: null, error: { message: 'Lost response' } } : { data: null, error: { statusCode: 409, message: 'Duplicate' } } }); const pending = await h.client.storeMedia(id(1), file(), 'photo'); await assert.rejects(h.client.stageUpload(id(1), pending.capture_id), AnalyzerConnectivityError); await h.client.stageUpload(id(1), pending.capture_id); assert.equal(h.uploads.length, 2); assert.equal(h.uploads[0].path, h.uploads[1].path); assert.deepEqual(await bytes(h.uploads[0].blob), await bytes(h.uploads[1].blob));
});

test('submitted media is immutable while exact confirmed registration acknowledgment can finish after a lost response', async () => {
  const h = harness(); const meta = await registered(h); h.setReceipt(receipt({ state: 'submitted', media: [{ capture_id: meta.capture_id, kind: 'photo' }] }));
  await h.client.updateLocalMedia({ ...meta, status: 'registered', error: '' }); await code(h.client.updateLocalMedia({ ...meta, name: 'Mutated' }), 'INVALID_REQUEST'); await code(h.client.updateLocalMedia({ ...meta, status: 'error', error: 'Mutated' }), 'WRONG_STATE'); await code(h.client.removeLocalMedia(meta.capture_id), 'WRONG_STATE'); await code(h.client.storeMedia(id(1), file(), 'photo'), 'WRONG_STATE'); await h.client.stageUpload(id(1), meta.capture_id); assert.equal(h.uploads.length, 1); assert.ok(await h.client.readLocalBlob(meta.capture_id));
});

test('registered originals cannot be deleted before gateway removal; analyzing blocks edits, revoked retains recoverable originals', async () => {
  const h = harness(); const meta = await registered(h); await code(h.client.removeLocalMedia(meta.capture_id), 'WRONG_STATE'); h.setReceipt(receipt({ state: 'analyzing', media: [{ capture_id: meta.capture_id, kind: 'photo' }] })); await code(h.client.removeLocalMedia(meta.capture_id), 'IN_PROGRESS'); await code(h.client.updateLocalMedia(meta), 'IN_PROGRESS');
  h.setReceipt(receipt({ state: 'revoked', media: [{ capture_id: meta.capture_id, kind: 'photo' }] })); assert.ok(await h.client.readLocalBlob(meta.capture_id)); await h.client.removeLocalMedia(meta.capture_id); assert.equal(await h.client.readLocalBlob(meta.capture_id), null);
});

test('prepareAnalyze caches exact original-video frames before pending commit and never performs analyze or explicit voice selection', async () => {
  let decodes = 0; const h = harness({ frameExtractor: async original => { decodes++; assert.equal(original.type, 'video/mp4'); return Array(4).fill(frame); } });
  const video = await registered(h, file('video/mp4', Uint8Array.of(1, 2), 'clip.mp4'), 'video'); const voice = await registered(h, file('audio/webm', Uint8Array.of(3), 'voice.webm'), 'voice');
  const body = { action: 'analyze', request_id: id(1), job_id: JOB, note: 'Frozen words', voice_capture_id: voice.capture_id }; const prepared = await h.client.prepareAnalyze(body); assert.deepEqual(prepared.frames, { [video.capture_id]: Array(4).fill(frame) }); assert.equal('voice_capture_id' in prepared, false); assert.equal(h.calls.some(b => b.action === 'analyze'), false); assert.equal((await h.snapshot()).draft, null);
  await h.client.saveDraft(draft({ request_id: id(1), pending_action: prepared })); assert.deepEqual((await harness({ store: h.store }).client.loadDraft()).pending_action, prepared); await h.client.prepareAnalyze(body); assert.equal(decodes, 1);
});

test('video decode failures and invalid frame maps keep original bytes, no pending action and no analyze attempt', async () => {
  const h = harness({ frameExtractor: async () => { throw new Error('Injected video decoder refusal'); } }); const video = await registered(h, file('video/mp4', Uint8Array.of(1)), 'video');
  await assert.rejects(h.client.prepareAnalyze({ action: 'analyze', request_id: id(1), note: '' }), /decoder refusal/); assert.equal((await h.snapshot()).draft, null); assert.ok(await h.client.readLocalBlob(video.capture_id));
  await code(h.client.prepareAnalyze({ action: 'analyze', request_id: id(1), note: '', frames: { [id(999)]: [frame] } }), 'INVALID_REQUEST');
  for (const frames of [{ [video.capture_id]: Array(5).fill(frame) }, [{ capture_id: video.capture_id, jpegs: [frame] }], { [video.capture_id]: ['not jpeg'] }]) await code(h.client.prepareAnalyze({ action: 'analyze', request_id: id(1), note: '', frames }), 'INVALID_REQUEST'); assert.equal(h.calls.some(b => b.action === 'analyze'), false);
  const big = '/9j/' + 'A'.repeat(1_999_996); assert.deepEqual(validateFramesV21({ [id(3)]: Array(4).fill(big), [id(4)]: Array(2).fill(big) }), { [id(3)]: Array(4).fill(big), [id(4)]: Array(2).fill(big) }); assert.throws(() => validateFramesV21({ [id(3)]: Array(4).fill(big), [id(4)]: Array(2).fill(big), [id(5)]: [frame] }), /12,000,000/);
});

test('notes-only and voice-only preparation retain observations and make no analyze attempt', async () => {
  for (const voice of [false, true]) {
    const h = harness(); if (voice) await registered(h, file('audio/webm', Uint8Array.of(1)), 'voice'); const saved = await h.client.saveDraft(draft({ request_id: id(1), note: 'My accurate observation' })); await code(h.client.prepareAnalyze({ action: 'analyze', request_id: id(1), note: saved.note }), 'MEDIA_NOT_READY', 422); assert.equal(h.calls.some(b => b.action === 'analyze'), false); assert.equal(h.getReceipt().analysis_attempts, 0); assert.equal((await h.client.loadDraft()).note, saved.note);
  }
});

test('missing formerly registered original atomically rekeys once, preserving exact original/upload/frames and pending candidate', async () => {
  const originalBytes = Uint8Array.of(137, 80, 78, 71, 1, 2); const h = harness({ photoConverter: async () => new Blob([JPEG], { type: 'image/jpeg' }) }); const meta = await registered(h, file('image/png', originalBytes, 'selected.png'));
  await h.client.saveDraft(draft({ request_id: id(1), note: 'Dirty words', final: { ...finding, title: 'Dirty title' }, pending_action: { action: 'analyze', request_id: id(1), note: 'Frozen words', frames: { [meta.capture_id]: [frame] } } })); const before = await h.snapshot(); const calls = h.calls.length; const confirmed = receipt({ state: 'analyzed', media: [] }); const result = await h.client.reconcileReceiptMedia(confirmed); assert.equal(h.calls.length, calls); const rekeyed = result[0]; assert.notEqual(rekeyed.capture_id, meta.capture_id); assert.equal(rekeyed.previous_capture_id, meta.capture_id);
  const state = await h.snapshot(); assert.equal(state.media[meta.capture_id], undefined); assert.deepEqual(await bytes(state.media[rekeyed.capture_id].original), originalBytes); assert.deepEqual(await bytes(state.media[rekeyed.capture_id].upload), JPEG); assert.deepEqual(state.draft.final, before.draft.final); assert.equal(state.draft.note, before.draft.note); assert.equal(state.draft.pending_action.note, 'Frozen words'); assert.deepEqual(state.draft.pending_action.frames, { [rekeyed.capture_id]: [frame] }); assert.deepEqual(await h.client.reconcileReceiptMedia(confirmed), result);
});

test('reconciliation preserves pending/failed originals and explicit removals and never invents remote blobs', async () => {
  const h = harness({ photoConverter: async () => { throw new Error('Keep failed original'); } }); const pending = await h.client.storeMedia(id(1), file(), 'photo'); const failed = await h.client.storeMedia(id(1), file('image/heic', Uint8Array.of(0)), 'photo'); await assert.rejects(h.client.stageUpload(id(1), failed.capture_id)); const meta = await registered(h); const before = await h.client.listLocalMedia(id(1)); assert.deepEqual(await h.client.reconcileReceiptMedia(receipt(), meta.capture_id), before);
  for (const state of ['submitted', 'analyzing', 'failed', 'revoked', 'discarded']) assert.deepEqual(await h.client.reconcileReceiptMedia(receipt({ state, media: [{ capture_id: id(999), kind: 'photo' }] })), before); assert.equal(await h.client.readLocalBlob(id(999)), null); assert.equal(before[0].capture_id, pending.capture_id); assert.equal(before[1].capture_id, failed.capture_id); await code(h.client.reconcileReceiptMedia(receipt({ job_id: id(999) })), 'NOT_YOUR_JOB');
});

test('reconciliation rekeys frozen add/remove capture references and voice selection, not IDs of unrelated requests', async () => {
  for (const action of ['add_media', 'remove_media', 'analyze']) {
    const h = harness(); const meta = await registered(h, file('audio/webm', Uint8Array.of(1)), 'voice'); const pending = action === 'analyze' ? { action, request_id: id(1), note: 'Exact', voice_capture_id: meta.capture_id } : { action, request_id: id(1), capture_id: meta.capture_id, kind: 'voice', content_type: 'audio/webm', device_time: meta.device_time, size_bytes: meta.size_bytes };
    await h.client.saveDraft(draft({ request_id: id(1), pending_action: pending })); const [rekeyed] = await h.client.reconcileReceiptMedia(receipt()); const loaded = await h.client.loadDraft(); assert.equal(action === 'analyze' ? loaded.pending_action.voice_capture_id : loaded.pending_action.capture_id, rekeyed.capture_id); assert.equal(loaded.pending_action.request_id, id(1));
  }
});

test('quota failures before preparation/reconciliation/acknowledgment retain atomically committed originals and revision', async () => {
  const backing = createMemoryProductionStore(); let refusal = ''; const store = { transaction(operation) { return backing.transaction(state => { const next = operation(state); if (refusal && (refusal === 'all' || Object.values(next.state.media).some(item => refusal === 'prepare' ? item.metadata.upload_prepared === true : item.metadata.status === 'staged'))) throw new LocalPersistenceError('Injected quota refusal'); return next; }); } };
  const h = harness({ store, photoConverter: async () => new Blob([JPEG], { type: 'image/jpeg' }) }); const originalBytes = Uint8Array.of(137, 80, 78, 71, 1); const pending = await h.client.storeMedia(id(1), file('image/png', originalBytes), 'photo'); const before = await h.snapshot(); refusal = 'prepare'; await assert.rejects(h.client.stageUpload(id(1), pending.capture_id), LocalPersistenceError); refusal = ''; assert.deepEqual((await h.snapshot()).media[pending.capture_id].metadata, before.media[pending.capture_id].metadata); assert.equal(h.uploads.length, 0);
  refusal = 'staged'; await assert.rejects(h.client.stageUpload(id(1), pending.capture_id), LocalPersistenceError); refusal = ''; assert.equal(h.uploads.length, 1); assert.equal((await h.snapshot()).media[pending.capture_id].metadata.status, 'local'); assert.deepEqual(await bytes(await h.client.readLocalBlob(pending.capture_id)), originalBytes);
  await register(h.client, (await h.client.listLocalMedia(id(1)))[0]); await h.client.reconcileReceiptMedia(h.getReceipt()); const registeredBefore = await h.snapshot(); refusal = 'all'; await assert.rejects(h.client.reconcileReceiptMedia(receipt()), LocalPersistenceError); refusal = ''; assert.deepEqual((await h.snapshot()).media[pending.capture_id].metadata, registeredBefore.media[pending.capture_id].metadata);
});

test('late successful or failed conversion cannot replace a concurrently committed upload', async () => {
  for (const lateFailure of [false, true]) {
    let release, reject, started; let conversions = 0; const began = new Promise(resolve => { started = resolve; }); const winner = Uint8Array.of(...JPEG, 2);
    const h = harness({ photoConverter: async () => { conversions++; if (conversions === 1) { started(); return new Promise((yes, no) => { release = yes; reject = no; }); } return new Blob([winner], { type: 'image/jpeg' }); } });
    const original = file('image/png', Uint8Array.of(137, 80, 78, 71, 1)); const pending = await h.client.storeMedia(id(1), original, 'photo'); const first = h.client.stageUpload(id(1), pending.capture_id); await began; await h.client.stageUpload(id(1), pending.capture_id); if (lateFailure) reject(new Error('Late codec error')); else release(new Blob([Uint8Array.of(...JPEG, 9, 9)], { type: 'image/jpeg' })); await first;
    const saved = (await h.snapshot()).media[pending.capture_id]; assert.deepEqual(await bytes(saved.upload), winner); assert.deepEqual(await bytes(saved.original), await bytes(original)); assert.equal(saved.metadata.error, ''); assert.equal(saved.metadata.status, 'staged');
    for (const upload of h.uploads) assert.deepEqual(await bytes(upload.blob), winner);
  }
});

/** Explicit fake IDB with held completion and same-transaction pending readback. */
function indexedDbHarness() {
  let committed; let corruptReadback = false; const ready = [], waiters = [], names = [], operations = [];
  const publish = transaction => waiters.length ? waiters.shift()(transaction) : ready.push(transaction);
  const database = { onversionchange: null, close() {}, transaction(name, mode) {
    assert.equal(name, 'device'); assert.equal(mode, 'readwrite'); let pending; let put = false, aborted = false;
    const transaction = { oncomplete: null, onerror: null, onabort: null,
      objectStore() { return {
        get(key) { assert.equal(key, 'v23'); operations.push('get'); const readback = put; const value = structuredClone(readback ? pending : committed); const request = { result: corruptReadback && readback ? { ...value, cleaner_id: id(999) } : value, onsuccess: null }; queueMicrotask(() => { request.onsuccess?.(); if (readback && !aborted) publish(transaction); }); return request; },
        put(value, key) { assert.equal(key, 'v23'); operations.push('put'); put = true; pending = structuredClone(value); },
      }; },
      abort() { aborted = true; queueMicrotask(() => transaction.onabort?.()); }, complete() { if (!aborted) { committed = structuredClone(pending); transaction.oncomplete?.(); } }, fail() { aborted = true; transaction.onerror?.(); transaction.onabort?.(); },
    }; return transaction;
  } };
  return { names, operations, factory: { open(name) { names.push(name); const request = { result: database, onsuccess: null, onerror: null, onblocked: null }; queueMicrotask(() => request.onsuccess?.()); return request; } }, next: () => ready.length ? Promise.resolve(ready.shift()) : new Promise(resolve => waiters.push(resolve)), snapshot: () => structuredClone(committed), corrupt: value => { corruptReadback = value; } };
}

test('production IDB uses only its dedicated namespace and same-transaction get/put/readback; completion alone acknowledges', async () => {
  const db = indexedDbHarness(); const store = createIndexedDbProductionStore({ jobId: JOB, cleanerId: CLEANER, indexedDB: db.factory }); const h = harness({ store }); let acknowledged = false;
  const saving = h.client.saveDraft(draft()).then(value => { acknowledged = true; return value; }); const transaction = await db.next(); assert.equal(acknowledged, false); assert.equal(db.snapshot(), undefined); assert.deepEqual(db.operations, ['get', 'put', 'get']); transaction.complete(); const saved = await saving; assert.equal(acknowledged, true); assert.equal(saved.revision, 1); assert.deepEqual(db.names, [productionDatabaseName(JOB, CLEANER)]);
  const mediaSave = h.client.storeMedia(id(1), file(), 'photo'); (await db.next()).complete(); const meta = await mediaSave; assert.deepEqual(await bytes(db.snapshot().media[meta.capture_id].original), JPEG);
  const failing = h.client.saveDraft({ ...saved, note: 'Not committed' }); const rejection = assert.rejects(failing, LocalPersistenceError); (await db.next()).fail(); await rejection; assert.equal(db.snapshot().draft.note, ''); assert.equal(db.snapshot().draft.revision, 1); assert.deepEqual(await bytes(db.snapshot().media[meta.capture_id].original), JPEG);
});

test('production IDB failed original transaction never converts, uploads or reports a memory-only save', async () => {
  const db = indexedDbHarness(); let conversions = 0; const h = harness({ store: createIndexedDbProductionStore({ jobId: JOB, cleanerId: CLEANER, indexedDB: db.factory }), photoConverter: async () => { conversions++; return new Blob([JPEG], { type: 'image/jpeg' }); } }); const original = file('image/heic', Uint8Array.of(0, 1));
  const rejected = assert.rejects(h.client.storeMedia(id(1), original, 'photo'), LocalPersistenceError); (await db.next()).fail(); await rejected; assert.equal(db.snapshot(), undefined); assert.equal(conversions, 0); assert.equal(h.uploads.length, 0); assert.deepEqual(await bytes(original), Uint8Array.of(0, 1));
});

test('production IDB readback mismatch aborts atomically; unavailable or blocked persistence never falls back', async () => {
  const db = indexedDbHarness(); const store = createIndexedDbProductionStore({ jobId: JOB, cleanerId: CLEANER, indexedDB: db.factory }); const h = harness({ store }); const saving = h.client.saveDraft(draft()); (await db.next()).complete(); const saved = await saving; db.corrupt(true); await assert.rejects(h.client.saveDraft({ ...saved, note: 'Wrong readback' }), error => error instanceof LocalPersistenceError && /readback/.test(error.message)); assert.equal(db.snapshot().draft.note, ''); assert.equal(db.snapshot().draft.revision, 1);
  await assert.rejects(harness({ store: createIndexedDbProductionStore({ jobId: JOB, cleanerId: CLEANER }) }).client.loadDraft(), error => error instanceof LocalPersistenceError && /No memory-only fallback/.test(error.message));
  await assert.rejects(harness({ store: createIndexedDbProductionStore({ jobId: JOB, cleanerId: CLEANER, indexedDB: { open() { throw new Error('Blocked'); } } }) }).client.saveDraft(draft()), LocalPersistenceError);
});

test('production IDB preserves HEIC original before failed codec, then commits actual JPEG before any upload after reopen', async () => {
  const db = indexedDbHarness(); const store = createIndexedDbProductionStore({ jobId: JOB, cleanerId: CLEANER, indexedDB: db.factory }); const originalBytes = Uint8Array.of(0, 0, 0, 24, 102, 116, 121, 112); let conversions = 0;
  const h = harness({ store, photoConverter: async () => { conversions++; throw new Error('Injected HEIC codec refusal'); } }); const saving = h.client.storeMedia(id(1), file('image/heic', originalBytes, 'exact.heic'), 'photo'); (await db.next()).complete(); const pending = await saving; assert.equal(conversions, 0); assert.deepEqual(await bytes(db.snapshot().media[pending.capture_id].original), originalBytes);
  const refusal = assert.rejects(h.client.stageUpload(id(1), pending.capture_id), /codec refusal/); (await db.next()).complete(); const errorWrite = await db.next(); assert.equal(db.snapshot().media[pending.capture_id].metadata.status, 'local'); errorWrite.complete(); await refusal; assert.equal(db.snapshot().media[pending.capture_id].metadata.status, 'error');
  const reopened = harness({ store: createIndexedDbProductionStore({ jobId: JOB, cleanerId: CLEANER, indexedDB: db.factory }), uuid: () => { throw new Error('No replacement capture'); }, photoConverter: async blob => { assert.deepEqual(await bytes(blob), originalBytes); return new Blob([JPEG], { type: 'image/jpeg' }); } });
  const retry = reopened.client.stageUpload(id(1), pending.capture_id); (await db.next()).complete(); const preparedWrite = await db.next(); assert.equal(reopened.uploads.length, 0); assert.equal(db.snapshot().media[pending.capture_id].metadata.upload_prepared, false); preparedWrite.complete(); const stagedWrite = await db.next(); assert.equal(reopened.uploads.length, 1); assert.equal(db.snapshot().media[pending.capture_id].metadata.upload_prepared, true); assert.deepEqual(await bytes(db.snapshot().media[pending.capture_id].upload), JPEG); stagedWrite.complete(); await retry; assert.deepEqual(await bytes(db.snapshot().media[pending.capture_id].original), originalBytes);
});

test('private production source contains no fixtures, alternate auth, provider, external URL, simulation, storage reads or DB clearing', async () => {
  const source = await readFile(path.join(root, 'src/analyzer/productionApi.ts'), 'utf8'); const storage = await readFile(path.join(root, 'src/analyzer/productionStore.ts'), 'utf8');
  assert.equal(/createClient\s*\(|signInWithPassword|signUp\s*\(|signOut\s*\(|refreshSession\s*\(|setSession\s*\(|FIXTURES|sandbox-pass|sandbox\.test|https?:\/\/|createLocalAnalyzerClient|from ['"]\.\/sandbox|localApi|service_role|SERVICE_ROLE|anthropic|googleapis|kdabra-walk/.test(source), false);
  assert.match(source, /sdk\.auth\.getUser\(\)/); assert.match(source, /sdk\.auth\.getSession\(\)/); assert.match(source, /sdk\.functions\.invoke\('cleaner-analyzer'/); assert.match(source, /sdk\.storage\.from\('rs-media'\)\.upload/); assert.match(source, /upsert: false/);
  assert.equal(/\.download\(|createSignedUrl|\.list\(|\.remove\(|deleteDatabase|localStorage|sessionStorage|sandbox-v23|analyzer-local|createMemoryProductionStore\(/.test(source), false); assert.equal(/deleteDatabase|\.clear\(|sandbox-v23|analyzer-local|auth\.storageKey/.test(storage), false);
});

test('request-only mutations verify immutable selected-job ownership before writing another job of the same cleaner', async () => {
  for (const body of [{ action: 'add_media', request_id: id(1), capture_id: id(2), kind: 'photo', content_type: 'image/jpeg', device_time: 'frozen', size_bytes: 4 }, { action: 'remove_media', request_id: id(1), capture_id: id(2) }, { action: 'analyze', request_id: id(1), note: 'Wrong job must not be analyzed' }, { action: 'submit', request_id: id(1), final: finding, attach_to_issue_id: null, cleaner_disagrees: false, cleaner_note: '' }, { action: 'discard', request_id: id(1) }]) {
    const h = harness({ gateway: candidate => candidate.action === 'status' ? { data: { receipt: receipt({ job_id: id(999) }), analysis: null, final: null, draft: serverDraft }, error: null } : undefined });
    await code(h.client.call(body), 'SERVER', 502); assert.equal(h.calls.some(candidate => candidate.action === body.action), false); assert.equal(h.uploads.length, 0); assert.equal(await h.snapshot(), null);
  }
});

test('production-owned modules type-check against the agreed AnalyzerMode production extension without editing shared files', async () => {
  const ts = (await import('typescript')).default;
  const filenames = ['src/analyzer/productionApi.ts', 'src/analyzer/productionStore.ts'].map(name => path.join(root, name));
  const options = { noEmit: true, strict: true, skipLibCheck: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'], types: ['node'] };
  const host = ts.createCompilerHost(options); const read = host.readFile;
  host.readFile = filename => { let source = read(filename); if (filename === path.join(root, 'src/analyzer/contract.ts') && source && !/type AnalyzerMode[^;]*'production'/.test(source)) source = source.replace(/(type AnalyzerMode[^;]*)(;)/, "$1 | 'production'$2"); return source; };
  const program = ts.createProgram(filenames, options, host);
  const diagnostics = ts.getPreEmitDiagnostics(program).filter(diagnostic => diagnostic.file && filenames.includes(diagnostic.file.fileName));
  assert.equal(diagnostics.length, 0, ts.formatDiagnosticsWithColorAndContext(diagnostics, { getCanonicalFileName: name => name, getCurrentDirectory: () => root, getNewLine: () => '\n' }));
});
