import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { build } from 'esbuild';

// Historical v2 test filename; these additional API checks assert the current V2.3 contract.
const root = fileURLToPath(new URL('..', import.meta.url));
const temp = await mkdtemp(path.join(root, 'node_modules', '.analyzer-v23-api-'));
after(() => rm(temp, { recursive: true, force: true }));
await build({ stdin: { contents: "export * from './src/analyzer/localApi.ts'; export * from './src/analyzer/contract.ts';", resolveDir: root }, bundle: true, platform: 'node', format: 'esm', target: 'node22', outfile: path.join(temp, 'api.mjs'), logLevel: 'silent' });
const { createLocalAnalyzerClient, createMemoryAnalyzerStore, DEMO_JOB_ID } = await import(pathToFileURL(path.join(temp, 'api.mjs')).href);
const id = n => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const frame = '/9j/2Q==';
const requestId = id(1);
async function fixture(kind = 'photo') {
  let generated = 1000, inspect;
  const client = createLocalAnalyzerClient({ store: createMemoryAnalyzerStore(), uuid: () => id(generated++), inspect: read => { inspect = read; } });
  await client.call({ action: 'start', job_id: DEMO_JOB_ID, request_id: requestId });
  const context = await client.call({ action: 'context', job_id: DEMO_JOB_ID });
  if (kind) await attach(client, kind);
  return { client, context, inspect: () => inspect() };
}
async function attach(client, kind = 'photo') {
  const type = { photo: 'image/jpeg', video: 'video/mp4', voice: 'audio/webm' }[kind];
  const media = await client.storeMedia(requestId, new Blob([Uint8Array.of(255, 216, 255, 217)], { type }), kind);
  await client.stageUpload(requestId, media.capture_id);
  await client.call({ action: 'add_media', request_id: requestId, ...media });
  return media;
}
const analyze = (client, extra = {}) => client.call({ action: 'analyze', request_id: requestId, note: 'Accurate observation', ...extra });
const status = client => client.call({ action: 'status', request_id: requestId });
const submit = (client, extra = {}) => client.call({ action: 'submit', request_id: requestId, final: { title: 'My title', description: 'My own observation', category: 'maintenance', urgency: 'low', ...extra }, attach_to_issue_id: null, cleaner_disagrees: false, cleaner_note: '' });
async function code(promise, expected) { await assert.rejects(promise, error => error.body?.error.code === expected); }

test('context section DTOs are exact and both open-issue actions retain their distinct envelopes', async () => {
  const { client, context } = await fixture();
  assert.equal(context.limits.video_bytes, 50 * 1024 ** 2);
  assert.deepEqual(context.sections.map(s => s.title), ['Arrival', 'Kitchen', 'Bathrooms', 'Primary bedroom', 'Final inspection']);
  for (const section of context.sections) assert.deepEqual(Object.keys(section).sort(), ['job_section_id', 'title', 'rooms'].sort());
  const open = await client.call({ action: 'open_issues', job_id: DEMO_JOB_ID });
  assert.deepEqual(Object.keys(open), ['issues']);
  assert.ok(open.issues.every(issue => Object.hasOwn(issue, 'job_section_id')));
  assert.ok(open.issues[0].created_at >= open.issues[1].created_at);
  const result = await analyze(client);
  assert.ok(Array.isArray(result.open_issues)); assert.equal('issues' in result, false);
  assert.equal(result.analysis.cleaner_guidance.guest_ready, 'unsure');
  assert.match(result.analysis.condition, /Fixed sample/);
});

for (const [title, choice, expectedLabel] of [['Arrival', null, 'Arrival'], ['Kitchen', null, null], ['Bathrooms', null, 'Bathrooms'], ['Bathrooms', 1, null], ['Final inspection', null, 'Final inspection']]) {
  test(`section precedence: ${title}, ${choice === null ? 'no room choice' : 'selected room'}`, async () => {
    const { client, context } = await fixture();
    const section = context.sections.find(s => s.title === title);
    const roomId = choice === null ? undefined : section.rooms[choice].id;
    await analyze(client, { job_section_id: section.job_section_id, room_id: roomId, room_label: 'Ignored whenever a physical room resolves' });
    const recovered = await status(client);
    assert.deepEqual(recovered.draft, { job_section_id: section.job_section_id, room_id: roomId ?? (section.rooms.length === 1 ? section.rooms[0].id : null), room_label: expectedLabel, note: 'Accurate observation' });
    await submit(client, { job_section_id: section.job_section_id, room_id: roomId });
    const submitted = await status(client);
    assert.equal(submitted.final.job_section_id, section.job_section_id);
    assert.equal(submitted.final.room_id, recovered.draft.room_id);
    assert.equal(submitted.receipt.analysis_current, false);
    assert.ok(submitted.analysis);
  });
}

test('room outside section and foreign section are rejected without consuming an attempt', async () => {
  const { client, context } = await fixture();
  const section = context.sections.find(s => s.title === 'Bathrooms');
  await code(analyze(client, { job_section_id: section.job_section_id, room_id: context.sections[1].rooms[0].id }), 'INVALID_REQUEST');
  await code(analyze(client, { job_section_id: id(999) }), 'INVALID_REQUEST');
  assert.equal((await status(client)).receipt.analysis_attempts, 0);
});

test('status is explicitly nullable before analysis and final corrections replace the analyzed section', async () => {
  const { client, context } = await fixture();
  assert.deepEqual((await status(client)).draft, { job_section_id: null, room_id: null, room_label: null, note: null });
  assert.equal((await status(client)).analysis, null); assert.equal((await status(client)).final, null);
  await analyze(client, { job_section_id: context.sections[1].job_section_id });
  const before = await status(client);
  await submit(client, { description: '', job_section_id: context.sections[2].job_section_id, room_id: context.sections[2].rooms[1].id });
  const after = await status(client);
  assert.equal(after.final.description, '');
  assert.equal(after.final.room_id, context.sections[2].rooms[1].id);
  assert.equal(after.final.job_section_id, context.sections[2].job_section_id);
  assert.equal(after.final.room_label, null);
  assert.deepEqual(after.analysis, before.analysis);
});

for (const kind of [null, 'voice']) {
  test(`${kind ?? 'notes'}-only analysis returns MEDIA_NOT_READY and counts no attempt`, async () => {
    const { client, inspect } = await fixture(kind);
    await code(analyze(client), 'MEDIA_NOT_READY');
    const got = await status(client);
    assert.equal(got.receipt.state, 'open'); assert.equal(got.receipt.analysis_attempts, 0); assert.equal(got.analysis, null);
    const state = await inspect(); assert.equal(state.counters.analyses, 0); assert.equal(state.counters.sample_runs, 0);
    await code(submit(client), 'WRONG_STATE');
  });
}

test('adding/removing evidence invalidates the analysis; notes or rooms alone do not invalidate submit', async () => {
  const { client, inspect } = await fixture();
  await analyze(client);
  const original = (await inspect()).requests[requestId].original;
  const added = await attach(client);
  assert.equal((await status(client)).receipt.analysis_current, false);
  await code(submit(client), 'WRONG_STATE');
  assert.deepEqual((await inspect()).requests[requestId].original, original);
  await analyze(client, { note: 'Second observation' });
  await client.call({ action: 'remove_media', request_id: requestId, capture_id: added.capture_id });
  await code(analyze(client), 'LIMIT_REACHED');
  assert.equal((await status(client)).receipt.state, 'failed');
  await code(submit(client, { description: '' }), 'INVALID_REQUEST');
  const saved = await submit(client);
  assert.equal(saved.receipt.assessment_id, null); assert.equal((await inspect()).assessments.length, 0);
});

test('frames require every registered video, reject arrays and enforce 2M each/12M aggregate exactly', async () => {
  const { client } = await fixture('video');
  const video = (await status(client)).receipt.media[0];
  await code(analyze(client), 'INVALID_REQUEST');
  await code(analyze(client, { frames: [{ capture_id: video.capture_id, jpegs: [frame] }] }), 'INVALID_REQUEST');
  const big = '/9j/' + 'A'.repeat(1_999_996);
  await code(analyze(client, { frames: { [video.capture_id]: [big + 'AAAA'] } }), 'MEDIA_TOO_LARGE');
  const second = await attach(client, 'video');
  await code(analyze(client, { frames: { [video.capture_id]: Array(4).fill(big), [second.capture_id]: Array(3).fill(big) } }), 'MEDIA_TOO_LARGE');
  assert.equal((await status(client)).receipt.analysis_attempts, 0);
  const result = await analyze(client, { frames: { [video.capture_id]: Array(4).fill(big), [second.capture_id]: Array(2).fill(big) } });
  assert.equal(result.receipt.analysis_attempts, 1);
});
