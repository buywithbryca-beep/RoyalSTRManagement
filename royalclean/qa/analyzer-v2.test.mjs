import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const temp = await mkdtemp(path.join(root, 'node_modules', '.analyzer-v2-tests-'));
after(() => rm(temp, { recursive: true, force: true }));
await build({ stdin: { contents: "export * from './src/analyzer/localApi.ts'; export * from './src/analyzer/contract.ts';", resolveDir: root, sourcefile: 'test-entry.ts' }, bundle: true, platform: 'node', format: 'esm', target: 'node22', outfile: path.join(temp, 'analyzer.mjs'), logLevel: 'silent' });
const api = await import(pathToFileURL(path.join(temp, 'analyzer.mjs')).href);
const { createLocalAnalyzerClient, createMemoryAnalyzerStore, createIndexedDbAnalyzerStore, AnalyzerApiError, AnalyzerConnectivityError, DraftRevisionError, LocalPersistenceError, DEMO_JOB_ID, DEMO_CLEANER_ID, emptyDraft, getLocalAnalyzerClient } = api;
const id = (n) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ROOM = '00000000-0000-4000-8000-000000000201';
function fixture(options = {}) {
  let inspect;
  let generated = 10000;
  const store = options.store ?? createMemoryAnalyzerStore();
  const client = createLocalAnalyzerClient({ store, now: () => new Date('2026-12-05T16:00:00.000Z'), uuid: () => id(generated++), ...options, inspect: (read) => { inspect = read; } });
  return { client, store, inspect: () => inspect() };
}
const start = (client, requestId = id(1)) => client.call({ action: 'start', job_id: DEMO_JOB_ID, request_id: requestId });
// Successful-analysis fixtures always provide visual evidence; rejection tests call the API directly.
const analysis = async (client, requestId = id(1), extra = {}) => {
  const got = await status(client, requestId);
  if (['open', 'analyzed'].includes(got.receipt.state) && !got.receipt.media.some(item => item.kind !== 'voice')) {
    const meta = await media(client, 'photo', 'image/jpeg', requestId);
    await client.stageUpload(requestId, meta.capture_id); await register(client, meta);
  }
  return client.call({ action: 'analyze', request_id: requestId, room_id: ROOM, note: 'I noticed the handle is loose.', ...extra });
};
const final = { room_id: ROOM, title: 'Loose handle observed', description: 'My own observations for management review.', category: 'maintenance', urgency: 'low' };
const submit = (client, requestId = id(1), extra = {}) => client.call({ action: 'submit', request_id: requestId, final: { ...final }, attach_to_issue_id: null, cleaner_disagrees: false, cleaner_note: '', ...extra });
const status = (client, requestId = id(1)) => client.call({ action: 'status', request_id: requestId });
async function code(promise, expected, http) {
  await assert.rejects(promise, (error) => {
    assert.ok(error instanceof AnalyzerApiError);
    assert.equal(error.body.error.code, expected);
    if (http) assert.equal(error.status, http);
    assert.equal(typeof error.body.error.message, 'string');
    assert.equal(error.body.error.retry_after_seconds, expected === 'IN_PROGRESS' ? 2 : null);
    return true;
  });
}
async function media(client, kind = 'photo', type = 'image/jpeg', requestId = id(1), bytes = new Uint8Array([255, 216, 255, 217])) {
  return client.storeMedia(requestId, Object.assign(new Blob([bytes], { type }), { name: 'original.file' }), kind);
}
const register = (client, meta, extra = {}) => client.call({ action: 'add_media', request_id: meta.request_id, capture_id: meta.capture_id, kind: meta.kind, content_type: meta.content_type, size_bytes: meta.size_bytes, device_time: meta.device_time, ...extra });

test('factory implements the fixed interface and the browser accessor is a singleton', () => {
  const { client } = fixture();
  for (const name of ['call', 'loadDraft', 'saveDraft', 'storeMedia', 'listLocalMedia', 'readLocalBlob', 'stageUpload', 'updateLocalMedia', 'removeLocalMedia', 'setScenario']) assert.equal(typeof client[name], 'function');
  assert.equal(client.mode, 'local-simulation'); assert.equal(client.jobId, DEMO_JOB_ID); assert.equal(client.cleanerId, DEMO_CLEANER_ID);
  assert.equal(getLocalAnalyzerClient(), getLocalAnalyzerClient());
});

test('context locks Seton Social and only supplies linked-home UUID rooms and final V2.3 MiB limits and checklist sections', async () => {
  const { client } = fixture();
  const context = await client.call({ action: 'context', job_id: DEMO_JOB_ID, home_id: id(999), return_url: 'ignored' });
  assert.deepEqual(context.home, { name: 'Seton Social', locked: true });
  assert.equal(context.job.status, 'in_progress'); assert.equal(context.practice, false);
  assert.ok(context.rooms.length > 0); assert.ok(context.rooms.every((r) => r.id.startsWith('00000000-0000-4000-8000-0000000002')));
  assert.deepEqual(context.limits, { photo_bytes: 15 * 1024 ** 2, video_bytes: 50 * 1024 ** 2, voice_bytes: 10 * 1024 ** 2, visual_count: 6, voice_count: 1, analyses: 2 });
});

test('same-job open issues include clearly labeled sample Analyzer and Report Issue sources', async () => {
  const { client } = fixture();
  const issues = (await client.call({ action: 'open_issues', job_id: DEMO_JOB_ID })).issues;
  assert.deepEqual(new Set(issues.map((i) => i.from)), new Set(['analyzer', 'report']));
  assert.ok(issues.every((i) => i.title.includes('Sample')));
  await start(client);
  const result = await analysis(client, id(1), { room_id: '00000000-0000-4000-8000-000000000202' });
  assert.equal(result.open_issues[0].room, 'Bathrooms');
  assert.deepEqual(Object.keys(issues[0]).sort(), ['issue_id', 'job_section_id', 'room', 'category', 'urgency', 'title', 'created_at', 'from'].sort());
});

test('start is stable and idempotent across clients sharing the persisted simulated server', async () => {
  const { client, store, inspect } = fixture();
  const first = await start(client);
  const secondClient = fixture({ store }).client;
  assert.deepEqual(await start(secondClient), first);
  assert.equal(Object.keys((await inspect()).requests).length, 1);
  assert.equal(first.receipt.state, 'open'); assert.deepEqual(first.receipt.media, []);
  assert.equal(first.receipt.assessment_id, null); assert.equal(first.receipt.analysis_attempts, 0);
});

test('visual-evidence success preserves immutable sample separately from final corrections and writes once', async () => {
  const { client, inspect } = fixture(); await start(client);
  const result = await analysis(client); const original = structuredClone(result.analysis);
  result.analysis.summary = 'mutated caller copy';
  const receipt = (await submit(client, id(1), { cleaner_disagrees: true, cleaner_note: 'My own findings differ.' })).receipt;
  assert.equal(receipt.state, 'submitted'); assert.ok(receipt.assessment_id); assert.ok(receipt.issue_id);
  const saved = await inspect();
  assert.deepEqual(saved.counters, { analyses: 1, sample_runs: 1, assessments: 1, issues: 1, evidence: 1, captures: 1, notifications: 1 });
  assert.equal(saved.assessments[0].original.summary, original.summary);
  assert.equal(saved.assessments[0].correction.final.title, final.title);
  assert.equal(saved.assessments[0].correction.final.urgency, 'low'); assert.equal(saved.assessments[0].original.urgency, 'moderate');
  assert.equal(saved.assessments[0].correction.cleaner_disagrees, true);
  assert.equal(saved.assessments[0].source.app, 'tenouttaten');
  assert.equal(saved.assessments[0].source.cleaner_id, DEMO_CLEANER_ID);
  assert.equal(saved.assessments[0].home_id, '00000000-0000-4000-8000-000000000200');
});

test('all analysis/status payloads redact the management-only fields rather than returning the internal original', async () => {
  const { client, inspect } = fixture(); await start(client);
  const analyzed = await analysis(client); const recovered = await status(client);
  const forbidden = ['cost', 'trade', 'professional_required', 'technical_name', 'alternatives', 'causes', 'considerations', 'time_range', 'next_step', 'related_components', 'engine_models'];
  for (const response of [analyzed, recovered]) for (const field of forbidden) assert.ok(!JSON.stringify(response).includes(`"${field}"`), field);
  assert.ok((await inspect()).requests[id(1)].original.cost);
  assert.match(analyzed.analysis.summary, /Fixed sample/); assert.match(analyzed.analysis.summary, /No AI/);
  assert.deepEqual(Object.keys(analyzed.analysis).sort(), ['condition', 'retake', 'suggested_urgency', 'summary', 'component', 'visible_condition', 'urgency', 'urgency_reason', 'safety_now', 'questions', 'cleaner_guidance'].sort());
});

test('every analyze call consumes a new attempt, including identical payloads; status is recovery', async () => {
  const { client, inspect } = fixture(); await start(client);
  const first = await analysis(client); assert.equal(first.receipt.analysis_attempts, 1);
  assert.deepEqual((await status(client)).analysis, first.analysis);
  const second = await analysis(client); assert.equal(second.receipt.analysis_attempts, 2);
  assert.equal((await inspect()).counters.analyses, 2);
  await code(analysis(client), 'LIMIT_REACHED', 429);
  assert.equal((await status(client)).receipt.state, 'analyzed');
});

test('concurrent analyses return IN_PROGRESS while two clients share the atomic state', async () => {
  let release; let entered;
  const blocked = new Promise((r) => { release = r; });
  const began = new Promise((r) => { entered = r; });
  const { client, store, inspect } = fixture({ beforeAnalysisCommit: async () => { entered(); await blocked; } });
  await start(client); const pending = analysis(client); await began;
  const second = fixture({ store }).client;
  await code(analysis(second), 'IN_PROGRESS', 409);
  assert.equal((await status(second)).receipt.state, 'analyzing');
  release(); await pending; assert.equal((await inspect()).counters.analyses, 1);
});

test('concurrent and repeated submits return one receipt and one set of counters', async () => {
  const { client, store, inspect } = fixture(); await start(client); await analysis(client);
  const other = fixture({ store }).client;
  const receipts = await Promise.all([submit(client), submit(other), submit(client)]);
  assert.deepEqual(receipts[0], receipts[1]); assert.deepEqual(receipts[0], receipts[2]);
  const counts = (await inspect()).counters;
  assert.equal(counts.assessments, 1); assert.equal(counts.issues, 1); assert.equal(counts.evidence, 1); assert.equal(counts.notifications, 1);
});

test('attaching to an open existing issue adds evidence without a new issue', async () => {
  const { client, inspect } = fixture(); await start(client); await analysis(client);
  const issueId = (await client.call({ action: 'open_issues', job_id: DEMO_JOB_ID })).issues[0].issue_id;
  const result = await submit(client, id(1), { attach_to_issue_id: issueId });
  assert.equal(result.receipt.issue_id, issueId); assert.equal(result.receipt.attached_to_existing, true);
  const saved = await inspect(); assert.equal(saved.issues.length, 2); assert.equal(saved.counters.issues, 0); assert.equal(saved.counters.evidence, 1); assert.equal(saved.counters.notifications, 1);
});

test('closed or other-job issue targets are refused without any partial writes', async () => {
  const { client, store, inspect } = fixture(); await start(client); await analysis(client);
  client.setScenario('issue_closed');
  await code(submit(client, id(1), { attach_to_issue_id: '00000000-0000-4000-8000-000000000301' }), 'ISSUE_NOT_OPEN', 409);
  assert.deepEqual((await client.call({ action: 'open_issues', job_id: DEMO_JOB_ID })).issues, []);
  client.setScenario('normal');
  await store.transaction((state) => { state.issues[0].job_id = id(999); return { state, value: null }; });
  await code(submit(client, id(1), { attach_to_issue_id: '00000000-0000-4000-8000-000000000301' }), 'ISSUE_NOT_OPEN', 409);
  assert.equal((await inspect()).assessments.length, 0); assert.equal((await status(client)).receipt.state, 'analyzed');
});

test('two unavailable attempts transition open then failed, allowing a manual description submission', async () => {
  const { client, inspect } = fixture(); await start(client); client.setScenario('ai_unavailable');
  await code(analysis(client), 'AI_UNAVAILABLE', 502);
  let receipt = (await status(client)).receipt; assert.equal(receipt.state, 'open'); assert.equal(receipt.analysis_attempts, 1);
  await code(analysis(client), 'AI_UNAVAILABLE', 502);
  receipt = (await status(client)).receipt; assert.equal(receipt.state, 'failed'); assert.equal(receipt.analysis_attempts, 2);
  assert.equal((await submit(client)).receipt.state, 'submitted');
  const state = await inspect(); assert.equal(state.assessments.length, 0); assert.equal(state.counters.assessments, 0); assert.equal(state.counters.evidence, 0); assert.equal(state.counters.sample_runs, 0); assert.equal(state.counters.captures, 1); assert.equal((await status(client)).receipt.assessment_id, null);
});

test('timeout commits exactly once, status and receipts recover after reopen, and retry uses that same receipt', async () => {
  const { client, store, inspect } = fixture(); await start(client); await analysis(client); client.setScenario('timeout_after_submit');
  await assert.rejects(submit(client), AnalyzerConnectivityError);
  const reopened = fixture({ store }).client; reopened.setScenario('timeout_after_submit');
  const recovered = await status(reopened); assert.equal(recovered.receipt.state, 'submitted');
  assert.deepEqual(await submit(reopened), { receipt: recovered.receipt });
  assert.deepEqual((await reopened.call({ action: 'receipts', job_id: DEMO_JOB_ID })).receipts, [recovered.receipt]);
  assert.equal((await inspect()).counters.notifications, 1); assert.equal((await inspect()).counters.assessments, 1);
});

test('offline throws connectivity error but drafts remain locally saveable for recovery', async () => {
  const { client } = fixture(); client.setScenario('offline');
  await assert.rejects(start(client), AnalyzerConnectivityError);
  await assert.rejects(client.call({ action: 'context', job_id: DEMO_JOB_ID }), AnalyzerConnectivityError);
  const draft = await client.saveDraft(emptyDraft()); assert.equal(draft.revision, 1); assert.deepEqual(await client.loadDraft(), draft);
  client.setScenario('normal'); await start(client);
});

test('drafts revision-check concurrent edits and reopen with stable request IDs and pending recovery', async () => {
  const { client, store } = fixture(); const initial = emptyDraft();
  initial.request_id = id(1); initial.pending_action = { action: 'start', job_id: DEMO_JOB_ID, request_id: id(1) }; initial.recovery_required = true;
  const first = await client.saveDraft(initial); assert.equal(first.revision, 1);
  const other = fixture({ store }).client; assert.deepEqual(await other.loadDraft(), first);
  await assert.rejects(other.saveDraft(initial), DraftRevisionError);
  const results = await Promise.allSettled([client.saveDraft({ ...first, note: 'first tab' }), other.saveDraft({ ...first, note: 'second tab' })]);
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1); assert.equal(results.filter((r) => r.status === 'rejected').length, 1);
  const saved = await client.loadDraft(); assert.equal(saved.revision, 2); assert.equal(saved.request_id, id(1)); assert.equal(saved.pending_action.request_id, id(1));
});

test('draft identity, job, mode and receipt bindings cannot cross into another owner or production mode', async () => {
  const { client, store } = fixture();
  for (const override of [{ cleaner_id: id(99) }, { job_id: id(99) }, { mode: 'production' }, { version: 1 }, { request_id: id(1), pending_action: { action: 'submit', request_id: id(2) } }]) await code(client.saveDraft({ ...emptyDraft(), ...override }), 'INVALID_REQUEST');
  await client.saveDraft(emptyDraft());
  await store.transaction((state) => { state.draft.cleaner_id = id(99); return { state, value: null }; });
  await assert.rejects(client.loadDraft(), LocalPersistenceError);
});

test('local media keeps original bytes and metadata atomically through stage, registration, and reopen', async () => {
  const { client, store, inspect } = fixture(); await start(client);
  const bytes = new Uint8Array([0, 1, 2, 255, 16]); const meta = await media(client, 'photo', 'image/png', id(1), bytes);
  assert.equal(meta.status, 'local'); assert.equal(meta.size_bytes, bytes.length); assert.equal(meta.name, 'original.file');
  await code(register(client, meta), 'MEDIA_NOT_READY', 422);
  await client.stageUpload(id(1), meta.capture_id); assert.equal((await client.listLocalMedia(id(1)))[0].status, 'staged');
  const registered = await register(client, meta); assert.equal(registered.receipt.media.length, 1);
  assert.deepEqual(await register(client, meta), registered);
  const reopened = fixture({ store }).client;
  assert.equal((await reopened.listLocalMedia(id(1)))[0].status, 'registered');
  assert.deepEqual(new Uint8Array(await (await reopened.readLocalBlob(meta.capture_id)).arrayBuffer()), bytes);
  const staged = (await inspect()).media[meta.capture_id].staged;
  assert.equal(staged.path, `cleaning/${DEMO_JOB_ID}/${DEMO_CLEANER_ID}/${id(1)}/${meta.capture_id}.png`);
  assert.deepEqual(new Uint8Array(await staged.blob.arrayBuffer()), bytes);
});

test('media metadata cannot be forged and registration verifies staged path, size, type and existing bytes', async () => {
  const { client, store } = fixture(); await start(client); const meta = await media(client); await client.stageUpload(id(1), meta.capture_id);
  for (const override of [{ size_bytes: 99 }, { content_type: 'image/png' }, { device_time: '2026-01-01T00:00:00Z' }]) await code(register(client, meta, override), 'MEDIA_NOT_READY', 422);
  await code(client.updateLocalMedia({ ...meta, size_bytes: 999 }), 'INVALID_REQUEST', 400);
  await store.transaction((state) => { state.media[meta.capture_id].staged.path = 'wrong/path'; return { state, value: null }; });
  await code(register(client, meta), 'MEDIA_NOT_READY', 422);
  await client.stageUpload(id(1), meta.capture_id);
  await store.transaction((state) => { state.media[meta.capture_id].staged.blob = new Blob(['changed'], { type: 'image/jpeg' }); return { state, value: null }; });
  await code(register(client, meta), 'MEDIA_NOT_READY', 422);
});

test('media count limits are six visuals combined and one voice, and allowed MIME types are enforced', async () => {
  const { client } = fixture(); await start(client);
  for (let n = 0; n < 6; n++) await media(client, n % 2 ? 'video' : 'photo', n % 2 ? 'video/mp4' : 'image/jpeg');
  await code(media(client), 'MEDIA_TOO_LARGE', 413);
  await media(client, 'voice', 'audio/webm;codecs=opus'); await code(media(client, 'voice', 'audio/mp4'), 'MEDIA_TOO_LARGE', 413);
  const separate = fixture().client; await start(separate);
  for (const [kind, type] of [['photo', 'image/heic'], ['photo', 'image/gif'], ['video', 'video/webm'], ['voice', 'text/plain']]) await code(media(separate, kind, type), 'MEDIA_TYPE', 415);
  for (const [kind, type] of [['photo', 'image/webp'], ['video', 'video/quicktime'], ['voice', 'audio/m4a']]) await media(separate, kind, type);
});

test('file limits enforce exact 15/50/10 MiB boundaries without registering oversize metadata', async () => {
  const { client } = fixture(); await start(client);
  for (const [kind, type, mib] of [['photo', 'image/jpeg', 15], ['video', 'video/mp4', 50], ['voice', 'audio/mp4', 10]]) {
    await code(client.storeMedia(id(1), new Blob([new Uint8Array(mib * 1024 ** 2 + 1)], { type }), kind), 'MEDIA_TOO_LARGE', 413);
    const boundary = await client.storeMedia(id(1), new Blob([new Uint8Array(mib * 1024 ** 2)], { type }), kind);
    assert.equal(boundary.size_bytes, mib * 1024 ** 2);
    await client.removeLocalMedia(boundary.capture_id);
  }
});

test('remove_media cleans up local and staged files idempotently, but submitted evidence is retained', async () => {
  const { client, inspect } = fixture(); await start(client); const first = await media(client); await client.stageUpload(id(1), first.capture_id); await register(client, first);
  const body = { action: 'remove_media', request_id: id(1), capture_id: first.capture_id };
  const removed = await client.call(body); assert.deepEqual(await client.call(body), removed); assert.equal(await client.readLocalBlob(first.capture_id), null);
  await client.removeLocalMedia(first.capture_id); assert.equal((await inspect()).media[first.capture_id], undefined);
  const second = await media(client); await client.stageUpload(id(1), second.capture_id); await register(client, second); await analysis(client); await submit(client);
  await code(client.call({ ...body, capture_id: second.capture_id }), 'WRONG_STATE', 409);
  await code(client.removeLocalMedia(second.capture_id), 'WRONG_STATE', 409);
  assert.ok(await client.readLocalBlob(second.capture_id));
  const saved = await inspect(); assert.equal(saved.counters.captures, 1); assert.equal(saved.captures[0].created_by, DEMO_CLEANER_ID); assert.equal(saved.captures[0].walkthrough_id, null); assert.equal(saved.captures[0].device_time, second.device_time);
});

test('capture IDs are request-bound and cannot be registered or uploaded through another request', async () => {
  const { client } = fixture(); await start(client); await start(client, id(2)); const meta = await media(client); await client.stageUpload(id(1), meta.capture_id);
  await code(register(client, meta, { request_id: id(2) }), 'MEDIA_NOT_READY', 422);
  await code(client.stageUpload(id(2), meta.capture_id), 'MEDIA_NOT_READY', 422);
  await code(client.call({ action: 'remove_media', request_id: id(2), capture_id: meta.capture_id }), 'MEDIA_NOT_READY', 422);
});

test('registration and submission fail closed when a persisted original/staged file is missing', async () => {
  const { client, store, inspect } = fixture(); await start(client); const meta = await media(client); await client.stageUpload(id(1), meta.capture_id); await register(client, meta); await analysis(client);
  await store.transaction((state) => { delete state.media[meta.capture_id]; return { state, value: null }; });
  await code(submit(client), 'MEDIA_NOT_READY', 422);
  assert.equal((await inspect()).counters.assessments, 0); assert.equal((await status(client)).receipt.state, 'analyzed');
});

test('frames are limited to four base64 JPEGs per registered video and voice must reference registered voice', async () => {
  const { client } = fixture(); await start(client); const meta = await media(client, 'video', 'video/mp4'); await client.stageUpload(id(1), meta.capture_id); await register(client, meta);
  await code(analysis(client, id(1), { frames: { [meta.capture_id]: Array(5).fill('/9j/2Q==') } }), 'INVALID_REQUEST');
  await code(analysis(client, id(1), { frames: { [meta.capture_id]: ['not-base64'] } }), 'INVALID_REQUEST');
  await code(analysis(client, id(1), { voice_capture_id: meta.capture_id }), 'INVALID_REQUEST');
  const result = await analysis(client, id(1), { frames: { [meta.capture_id]: ['/9j/2Q=='] } }); assert.equal(result.receipt.state, 'analyzed');
});

test('invalid notes, IDs, final values, room IDs, unknown actions and missing fields are rejected', async () => {
  const { client } = fixture();
  for (const body of [{ action: 'context' }, { action: 'start', job_id: DEMO_JOB_ID }, { action: 'status', request_id: 'oops' }, { action: 'unknown' }, null]) await code(client.call(body), 'INVALID_REQUEST', 400);
  await code(client.call({ action: 'context', job_id: id(999) }), 'NOT_YOUR_JOB', 403);
  await start(client);
  await code(client.call({ action: 'analyze', request_id: id(1), note: '' }), 'MEDIA_NOT_READY');
  await code(analysis(client, id(1), { note: 'x'.repeat(3001) }), 'INVALID_REQUEST');
  await code(analysis(client, id(1), { room_id: id(123) }), 'INVALID_REQUEST');
  await analysis(client);
  for (const invalid of [{ title: '' }, { title: 'x'.repeat(121) }, { description: 'x'.repeat(3001) }, { category: 'other' }, { urgency: 'moderate' }, { room_id: id(999) }]) await code(submit(client, id(1), { final: { ...final, ...invalid } }), 'INVALID_REQUEST');
  await code(submit(client, id(1), { cleaner_disagrees: 'yes' }), 'INVALID_REQUEST');
  await code(submit(client, id(1), { cleaner_note: 'x'.repeat(3001) }), 'INVALID_REQUEST');
});

test('wrong states include durable receipts; discard is idempotent and cannot discard submitted evidence', async () => {
  const { client } = fixture(); await start(client);
  await assert.rejects(submit(client), (error) => error.body.error.code === 'WRONG_STATE' && error.body.error.receipt.state === 'open');
  const discarded = await client.call({ action: 'discard', request_id: id(1) });
  assert.deepEqual(await client.call({ action: 'discard', request_id: id(1) }), discarded);
  await code(analysis(client), 'WRONG_STATE', 409);
  await start(client, id(2)); await analysis(client, id(2)); await submit(client, id(2));
  await code(client.call({ action: 'discard', request_id: id(2) }), 'WRONG_STATE', 409);
  await code(status(client, id(999)), 'REQUEST_NOT_FOUND', 404);
});

for (const [scenario, expected, http] of [['home_not_linked', 'HOME_NOT_LINKED', 409], ['job_closed', 'JOB_NOT_ACTIVE', 403], ['sign_in', 'SIGN_IN', 401], ['analyzer_off', 'ANALYZER_OFF', 503], ['not_a_cleaner', 'NOT_A_CLEANER', 403], ['not_your_job', 'NOT_YOUR_JOB', 403]]) {
  test(`scenario ${scenario} maps to ${expected} without creating a request`, async () => {
    const { client, inspect } = fixture(); client.setScenario(scenario);
    await code(client.call({ action: 'context', job_id: DEMO_JOB_ID }), expected, http);
    await code(start(client), expected, http);
    assert.equal(Object.keys((await inspect()).requests).length, 0);
  });
}

test('upload_refused and loss of job eligibility refuse staging without changing local metadata', async () => {
  const { client } = fixture(); await start(client); const meta = await media(client);
  client.setScenario('upload_refused'); await code(client.stageUpload(id(1), meta.capture_id), 'UPLOAD_REFUSED', 403);
  client.setScenario('job_closed'); await code(client.stageUpload(id(1), meta.capture_id), 'UPLOAD_REFUSED', 403);
  assert.equal((await client.listLocalMedia(id(1)))[0].status, 'local');
});

test('historical status/receipts remain available after checkout, feature-off or unlinking but require current assignment', async () => {
  const { client } = fixture(); await start(client); await analysis(client); await submit(client);
  for (const scenario of ['job_closed', 'analyzer_off', 'home_not_linked']) {
    client.setScenario(scenario); assert.equal((await status(client)).receipt.state, 'submitted'); assert.equal((await client.call({ action: 'receipts', job_id: DEMO_JOB_ID })).receipts.length, 1);
  }
  client.setScenario('not_your_job'); await code(status(client), 'NOT_YOUR_JOB', 403); await code(client.call({ action: 'receipts', job_id: DEMO_JOB_ID }), 'NOT_YOUR_JOB', 403);
});

test('job eligibility is enforced for all media mutations, analysis and submit after checkout', async () => {
  const { client } = fixture(); await start(client); const meta = await media(client); await client.stageUpload(id(1), meta.capture_id); await register(client, meta); await analysis(client); client.setScenario('job_closed');
  await code(register(client, meta), 'JOB_NOT_ACTIVE', 403);
  await code(client.call({ action: 'remove_media', request_id: id(1), capture_id: meta.capture_id }), 'JOB_NOT_ACTIVE', 403);
  await code(analysis(client), 'JOB_NOT_ACTIVE', 403); await code(submit(client), 'JOB_NOT_ACTIVE', 403);
});

test('authorization lost while sample analysis is running revokes the request and discards its result', async () => {
  let eligible = true;
  const { client, inspect } = fixture({ eligibility: () => ({ assigned: eligible }), beforeAnalysisCommit: async () => { eligible = false; } });
  await start(client); await code(analysis(client), 'JOB_NOT_ACTIVE', 403);
  eligible = true; const recovered = await status(client); assert.equal(recovered.receipt.state, 'revoked'); assert.equal(recovered.analysis, null);
  const saved = await inspect(); assert.equal(saved.requests[id(1)].original, null); assert.equal(saved.counters.sample_runs, 0); assert.equal(saved.counters.assessments, 0);
});

test('active role, corrections-required and cancellation eligibility are not inferred from the UI', async () => {
  const manager = fixture({ eligibility: () => ({ role: 'admin' }) }).client; await code(start(manager), 'NOT_A_CLEANER', 403);
  const cancelled = fixture({ eligibility: () => ({ cancelled: true }) }).client; await code(start(cancelled), 'JOB_NOT_ACTIVE', 403);
  const corrections = fixture({ eligibility: () => ({ jobStatus: 'corrections_required' }) }).client; await start(corrections); await analysis(corrections); assert.equal((await submit(corrections)).receipt.state, 'submitted');
});

test('authoritative practice signals cannot bypass visual evidence or write any requests or evidence', async () => {
  for (const flags of [{ isTest: true }, { externalSource: 'seed' }]) {
    const { client, inspect } = fixture({ eligibility: () => flags });
    assert.equal((await client.call({ action: 'context', job_id: DEMO_JOB_ID })).practice, true);
    await code(client.call({ action: 'analyze', request_id: id(1), note: 'Words only' }), 'MEDIA_NOT_READY', 422);
    await code(start(client), 'PRACTICE_ONLY', 403); await code(submit(client), 'PRACTICE_ONLY', 403); await code(client.stageUpload(id(1), id(2)), 'PRACTICE_ONLY', 403);
    const saved = await inspect(); assert.deepEqual(saved.requests, {}); assert.equal(saved.assessments.length, 0); assert.equal(saved.captures.length, 0); assert.equal(saved.evidence.length, 0); assert.ok(Object.values(saved.counters).every((n) => n === 0));
  }
});

test('five submitted assessments per job are enforced, while repeated submits do not consume the limit', async () => {
  const { client, inspect } = fixture();
  for (let n = 1; n <= 5; n++) { await start(client, id(n)); await analysis(client, id(n)); await submit(client, id(n)); await submit(client, id(n)); }
  await start(client, id(6)); await analysis(client, id(6)); await code(submit(client, id(6)), 'LIMIT_REACHED', 429);
  assert.equal((await inspect()).counters.assessments, 5);
});

test('fifteen analysis attempts per cleaner per day are durable and reset on a new UTC day', async () => {
  let clock = new Date('2026-12-05T16:00:00Z');
  const { client, inspect } = fixture({ now: () => clock });
  for (let n = 1; n <= 15; n++) { await start(client, id(n)); await analysis(client, id(n)); }
  await start(client, id(16)); await code(analysis(client, id(16)), 'LIMIT_REACHED', 429);
  assert.equal((await status(client, id(16))).receipt.analysis_attempts, 0);
  clock = new Date('2026-12-06T00:00:00Z'); await analysis(client, id(16)); assert.equal((await inspect()).counters.analyses, 16);
});

test('stalled analysis older than three minutes may be retried without allowing the old result to overwrite it', async () => {
  let clock = new Date('2026-12-05T16:00:00Z'); let release; let entered;
  const enteredPromise = new Promise((r) => { entered = r; }); const blocked = new Promise((r) => { release = r; });
  const { client, store } = fixture({ now: () => clock, beforeAnalysisCommit: async () => { entered(); await blocked; } });
  await start(client); const first = analysis(client); await enteredPromise;
  clock = new Date('2026-12-05T16:03:01Z');
  const retry = fixture({ store, now: () => clock }).client; const result = await analysis(retry); assert.equal(result.receipt.analysis_attempts, 2);
  release(); await code(first, 'WRONG_STATE', 409);
  assert.deepEqual((await status(retry)).analysis, result.analysis);
});

test('browser persistence never silently substitutes memory when IndexedDB is unavailable', async () => {
  assert.equal(globalThis.indexedDB, undefined);
  const client = createLocalAnalyzerClient();
  await assert.rejects(client.loadDraft(), LocalPersistenceError);
  await assert.rejects(client.saveDraft(emptyDraft()), LocalPersistenceError);
  await assert.rejects(start(client), LocalPersistenceError);
  const store = createIndexedDbAnalyzerStore({ indexedDB: { open() { throw new Error('security blocked'); } } });
  await assert.rejects(store.transaction(() => { throw new Error('unreachable'); }), LocalPersistenceError);
});

test('injected commit failure rolls back complete submission including its receipt and all counters', async () => {
  const backing = createMemoryAnalyzerStore(); let failCommit = false;
  const store = { transaction(operation) { return backing.transaction((state) => { const result = operation(state); if (failCommit) throw new LocalPersistenceError('Injected quota failure'); return result; }); } };
  const { client, inspect } = fixture({ store }); await start(client); await analysis(client); failCommit = true;
  await assert.rejects(submit(client), LocalPersistenceError); failCommit = false;
  assert.equal((await status(client)).receipt.state, 'analyzed');
  const state = await inspect(); assert.equal(state.assessments.length, 0); assert.equal(state.evidence.length, 0); assert.equal(state.counters.notifications, 0);
  assert.equal((await submit(client)).receipt.state, 'submitted'); assert.equal((await inspect()).counters.assessments, 1);
});

test('injected media commit failure stores neither metadata nor original Blob', async () => {
  const backing = createMemoryAnalyzerStore(); let failCommit = false;
  const store = { transaction(operation) { return backing.transaction((state) => { const result = operation(state); if (failCommit) throw new LocalPersistenceError('Injected quota failure'); return result; }); } };
  const { client, inspect } = fixture({ store }); await start(client); failCommit = true;
  await assert.rejects(media(client), LocalPersistenceError); failCommit = false;
  assert.deepEqual(await client.listLocalMedia(id(1)), []); assert.deepEqual((await inspect()).media, {});
});

test('local adapter source has no production transport, external endpoints, environment secrets, or new service dependencies', async () => {
  for (const file of ['src/analyzer/localApi.ts', 'src/analyzer/localStore.ts']) {
    const source = await readFile(path.join(root, file), 'utf8');
    assert.doesNotMatch(source, /\bfetch\s*\(|supabase-js|https?:\/\/|import\.meta\.env|process\.env|XMLHttpRequest|WebSocket/);
  }
});

test('a second stalled attempt becomes durably failed and can be manually submitted', async () => {
  const { client, store } = fixture(); await start(client);
  await store.transaction((state) => {
    const request = state.requests[id(1)]; request.receipt.state = 'analyzing'; request.receipt.analysis_attempts = 2;
    request.receipt.updated_at = '2026-12-05T15:56:59.000Z'; request.attempt_token = id(900);
    return { state, value: null };
  });
  await code(analysis(client), 'LIMIT_REACHED', 429);
  assert.equal((await status(client)).receipt.state, 'failed'); assert.equal((await status(client)).receipt.analysis_attempts, 2);
  assert.equal((await submit(client)).receipt.state, 'submitted');
});

test('sign-in and assignment loss deny historical reads, and other-cleaner request IDs are never exposed', async () => {
  const { client, store } = fixture(); await start(client);
  for (const [scenario, error] of [['sign_in', 'SIGN_IN'], ['not_your_job', 'NOT_YOUR_JOB'], ['not_a_cleaner', 'NOT_A_CLEANER']]) {
    client.setScenario(scenario); await code(status(client), error); await code(client.call({ action: 'receipts', job_id: DEMO_JOB_ID }), error);
  }
  client.setScenario('normal');
  await store.transaction((state) => { state.requests[id(1)].cleaner_id = id(999); return { state, value: null }; });
  await code(status(client), 'REQUEST_NOT_FOUND', 404);
  assert.deepEqual((await client.call({ action: 'receipts', job_id: DEMO_JOB_ID })).receipts, []);
  await code(start(client), 'REQUEST_NOT_FOUND', 404);
});

test('submitted media rejects staging, metadata mutation, registration and deletion without changing original evidence', async () => {
  const { client, inspect } = fixture(); await start(client); const meta = await media(client);
  await client.stageUpload(id(1), meta.capture_id); await register(client, meta); await analysis(client); await submit(client);
  const before = await inspect();
  await code(client.stageUpload(id(1), meta.capture_id), 'WRONG_STATE', 409);
  await code(client.updateLocalMedia({ ...meta, status: 'error', error: 'attempted mutation' }), 'WRONG_STATE', 409);
  await code(register(client, meta), 'WRONG_STATE', 409);
  await code(client.removeLocalMedia(meta.capture_id), 'WRONG_STATE', 409);
  const after = await inspect(); assert.deepEqual(after.media[meta.capture_id].metadata, before.media[meta.capture_id].metadata); assert.deepEqual(after.captures, before.captures); assert.deepEqual(after.counters, before.counters);
  assert.deepEqual(new Uint8Array(await after.media[meta.capture_id].blob.arrayBuffer()), new Uint8Array(await before.media[meta.capture_id].blob.arrayBuffer()));
});

// A narrow IndexedDB event harness tests the actual browser port without substituting
// memory inside the client. In particular put success alone must never acknowledge a save.
function indexedDbHarness() {
  let committed;
  const ready = []; const waiters = [];
  function publish(transaction) { if (waiters.length) waiters.shift()(transaction); else ready.push(transaction); }
  const database = {
    onversionchange: null,
    close() {},
    transaction() {
      let pending; let aborted = false;
      const transaction = {
        oncomplete: null, onerror: null, onabort: null,
        objectStore() {
          return {
            get() {
              const request = { result: structuredClone(committed), onsuccess: null };
              queueMicrotask(() => { request.onsuccess?.(); if (!aborted) publish(transaction); });
              return request;
            },
            put(value) { pending = structuredClone(value); return {}; },
          };
        },
        abort() { aborted = true; queueMicrotask(() => transaction.onabort?.()); },
        complete() { committed = structuredClone(pending); transaction.oncomplete?.(); },
        fail() { aborted = true; transaction.onerror?.(); transaction.onabort?.(); },
      };
      return transaction;
    },
  };
  return {
    factory: { open() { const request = { result: database, onsuccess: null, onerror: null, onblocked: null }; queueMicrotask(() => request.onsuccess?.()); return request; } },
    next: () => ready.length ? Promise.resolve(ready.shift()) : new Promise((resolve) => waiters.push(resolve)),
    snapshot: () => structuredClone(committed),
  };
}

test('actual IndexedDB adapter waits for transaction completion and never confirms an aborted draft/media save', async () => {
  const harness = indexedDbHarness(); const store = createIndexedDbAnalyzerStore({ indexedDB: harness.factory });
  const { client } = fixture({ store });
  let acknowledged = false;
  const saving = client.saveDraft(emptyDraft()).then((draft) => { acknowledged = true; return draft; });
  const first = await harness.next(); assert.equal(acknowledged, false); assert.equal(harness.snapshot(), undefined);
  first.complete(); const draft = await saving; assert.equal(draft.revision, 1); assert.equal(acknowledged, true);
  const starting = start(client); (await harness.next()).complete(); await starting;
  const failedMedia = media(client); const failedAssertion = assert.rejects(failedMedia, LocalPersistenceError);
  (await harness.next()).fail(); await failedAssertion; assert.deepEqual(harness.snapshot().media, {});
  const failedDraft = client.saveDraft({ ...draft, note: 'must not be acknowledged' }); const failedDraftAssertion = assert.rejects(failedDraft, LocalPersistenceError);
  (await harness.next()).fail(); await failedDraftAssertion; assert.equal(harness.snapshot().draft.note, ''); assert.equal(harness.snapshot().draft.revision, 1);
  // A new adapter over the same committed database sees the durable draft and server request.
  const reopened = fixture({ store: createIndexedDbAnalyzerStore({ indexedDB: harness.factory }) }).client;
  const loading = reopened.loadDraft(); (await harness.next()).complete(); assert.deepEqual(await loading, draft);
  const recovering = status(reopened); (await harness.next()).complete(); assert.equal((await recovering).receipt.state, 'open');
});
