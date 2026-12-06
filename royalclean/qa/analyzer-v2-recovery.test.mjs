// Pure UI recovery rules plus source-wiring checks; not a browser interaction test.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { build, transform } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const temp = await mkdtemp(path.join(root, 'node_modules', '.analyzer-recovery-tests-'));
after(() => rm(temp, { recursive: true, force: true }));
await build({ entryPoints: [path.join(root, 'src/analyzer/recovery.ts')], bundle: true, platform: 'node', format: 'esm', outfile: path.join(temp, 'recovery.mjs'), logLevel: 'silent' });
const { analyzerStepAfterReceipt, hasUnsubmittedAnalyzerDraft, reconcileRemovedAnalyzerMedia, hasBlockingAnalyzerMedia } = await import(pathToFileURL(path.join(temp, 'recovery.mjs')).href);
const receipt = (state, media = []) => ({ request_id: 'request-a', state, media });
const current = (step, state) => ({ step, home_confirmed: true, receipt: state ? receipt(state) : null });
const photo = { key: 'a', media: { capture_id: 'capture-a', status: 'registered' }, error: '', working: false };
const other = { key: 'b', media: { capture_id: 'capture-b', status: 'registered' }, error: '', working: false };
const memoryOnly = { key: 'c', error: 'Not saved', working: false };
const remove = { action: 'remove_media', request_id: 'request-a', capture_id: 'capture-a' };

test('historical receipt replacement is blocked for every unfinished draft, including a pending start', () => {
  for (const state of ['open', 'analyzing', 'analyzed', 'failed', 'revoked', 'discarded']) assert.equal(hasUnsubmittedAnalyzerDraft({ request_id: 'draft-b', receipt: receipt(state) }), true);
  assert.equal(hasUnsubmittedAnalyzerDraft({ request_id: 'draft-b', receipt: null }), true);
  assert.equal(hasUnsubmittedAnalyzerDraft({ request_id: null, receipt: null }), false);
  assert.equal(hasUnsubmittedAnalyzerDraft({ request_id: 'request-a', receipt: receipt('submitted') }), false);
});

test('confirmed remove reconciliation deletes only its capture and preserves unrelated saved/memory originals', () => {
  const items = [photo, other, memoryOnly];
  assert.deepEqual(reconcileRemovedAnalyzerMedia(items, remove, receipt('analyzed', [{ capture_id: 'capture-b' }])), [other, memoryOnly]);
  assert.deepEqual(reconcileRemovedAnalyzerMedia(items, remove, receipt('open')), [other, memoryOnly]);
});

test('unfulfilled, unrelated or absent actions cannot silently erase a local original', () => {
  const items = [photo, memoryOnly];
  assert.equal(reconcileRemovedAnalyzerMedia(items, remove, receipt('open', [{ capture_id: 'capture-a' }])), items);
  assert.equal(reconcileRemovedAnalyzerMedia(items, null, receipt('open')), items);
  assert.equal(reconcileRemovedAnalyzerMedia(items, { ...remove, action: 'add_media' }, receipt('open')), items);
  assert.equal(reconcileRemovedAnalyzerMedia(items, remove, { ...receipt('open'), request_id: 'request-b' }), items);
});

test('media acknowledgments and ordinary status checks preserve intentional Capture editing', () => {
  for (const action of ['add_media', 'remove_media', 'status', undefined]) assert.equal(analyzerStepAfterReceipt(current('capture', 'analyzed'), receipt('analyzed'), action), 'capture');
  assert.equal(analyzerStepAfterReceipt(current('review', 'analyzed'), receipt('analyzed'), 'status'), 'review');
});

test('actual media invalidation returning open restores Capture without mutating cleaner input', () => {
  const dirty = { ...current('review', 'analyzed'), final: { title: 'Cleaner correction', room_id: 'bathroom' }, cleaner_note: 'Keep this note' };
  const before = structuredClone(dirty);
  for (const action of ['remove_media', 'add_media', 'status', undefined]) assert.equal(analyzerStepAfterReceipt(dirty, receipt('open'), action), 'capture');
  assert.deepEqual(dirty, before);
});

test('intentional or recovered completed analysis and manual-review failure advance correctly', () => {
  assert.equal(analyzerStepAfterReceipt(current('capture', 'analyzed'), receipt('analyzed'), 'analyze'), 'review');
  assert.equal(analyzerStepAfterReceipt(current('capture', 'open'), receipt('analyzed')), 'review');
  assert.equal(analyzerStepAfterReceipt(current('capture', 'analyzing'), receipt('analyzed'), 'analyze'), 'review');
  assert.equal(analyzerStepAfterReceipt(current('capture', 'open'), receipt('failed'), 'analyze'), 'review');
  assert.equal(analyzerStepAfterReceipt(current('home'), receipt('open'), 'start'), 'capture');
  assert.equal(analyzerStepAfterReceipt(current('capture', 'analyzed'), receipt('submitted'), 'submit'), 'receipt');
});

test('read failure of submitted evidence does not trap Return, while unsaved originals still block', () => {
  const failedPreview = { ...photo, error: 'Read transaction failed' };
  const submitted = receipt('submitted', [{ capture_id: 'capture-a' }]);
  assert.equal(hasBlockingAnalyzerMedia([failedPreview], submitted), false);
  assert.equal(hasBlockingAnalyzerMedia([failedPreview], receipt('analyzed', [{ capture_id: 'capture-a' }])), true);
  assert.equal(hasBlockingAnalyzerMedia([failedPreview, memoryOnly], submitted), true);
  assert.equal(hasBlockingAnalyzerMedia([failedPreview], receipt('submitted')), true);
  assert.equal(hasBlockingAnalyzerMedia([{ ...failedPreview, working: true }], submitted), true);
  assert.equal(hasBlockingAnalyzerMedia([photo], receipt('open')), false);
});

test('screen applies removal reconciliation to success and status recovery and uses draft-safe receipt controls', async () => {
  const source = await readFile(path.join(root, 'src/analyzer/AnalyzerPreview.tsx'), 'utf8');
  assert.match(source, /reconcileRemovedAnalyzerMedia\(old, pending, result\.receipt\)/);
  assert.match(source, /reconcileRemovedAnalyzerMedia\(old, body, result\.receipt\)/);
  assert.match(source, /hasBlockingAnalyzerMedia\(mediaRef\.current, draftRef\.current\.receipt\)/);
  assert.match(source, /analyzerStepAfterReceipt\(current, receipt, action\)/);
  assert.match(source, /if \(receipt\.state === 'open' \|\| receipt\.state === 'failed'\) patch\.analysis = null/);
  assert.match(source, /if \(hasUnsubmittedAnalyzerDraft\(draftRef\.current\)\)/);
  assert.match(source, /disabled=\{Boolean\(busy \|\| recording \|\| storageError \|\| hasUnsubmittedAnalyzerDraft\(draft\)\)\}/);
  assert.match(source, /retrySubmittedPreview\(item\)/);
  assert.match(source, /Retry original preview/);
  assert.doesNotMatch(source, /window\.confirm\('Open this earlier receipt instead of the current saved draft/);
});

test('status draft recovery is restricted and exact retry identities are retained unless SDK confirms a requeue', async () => {
  const source = await readFile(path.join(root, 'src/analyzer/AnalyzerPreview.tsx'), 'utf8');
  const status = source.slice(source.indexOf('async function checkStatus'), source.indexOf('async function waitOnce'));
  assert.match(status, /pending\?\.action === 'analyze' && done && \['analyzed', 'failed'\]\.includes/);
  assert.match(status, /\(recoveringAnalyze \|\| recoveringContext\) && result\.draft/);
  assert.match(status, /if \(recoveringContext && result\.final\)/);
  assert.match(status, /pending \? structuredClone\(pending\) : null/);
  assert.match(status, /if \(item\.previous_capture_id\) rekeyPendingCapture/);
  assert.doesNotMatch(status, /randomUUID|action: 'start'|action: 'submit'/);
  assert.match(source, /function edit\(patch: Partial<AnalyzerDraft>\) \{\s*reconstructLocalContext\.current = false/);
  assert.match(source, /client\(\)\.reconcileReceiptMedia!\(receipt, removedCaptureId\)/);
  assert.match(source, /confirmedRemoval\.current = item\.media\?\.capture_id/);
  assert.match(source, /finally \{ confirmedRemoval\.current = undefined; \}/);
  assert.match(source, /const memoryOnly = previous\.filter\(item => !item\.media\)/);
  assert.match(source, /previous_capture_id && value\.media\?\.capture_id === item\.previous_capture_id/);
});

test('actual absorb helper never overwrites initialized or deliberately blank cleaner corrections on new analysis/failure', async () => {
  const source = await readFile(path.join(root, 'src/analyzer/AnalyzerPreview.tsx'), 'utf8');
  const helper = source.slice(source.indexOf('  function absorb('), source.indexOf('  async function loadReceipts'));
  const transformed = await transform(helper, { loader: 'ts' });
  const draftRef = { current: { ...current('capture', 'open'), note: 'Current local note', analysis: null,
    final: { job_section_id: 'section-a', room_id: null, room_label: null, title: '', description: '', category: 'safety', urgency: 'critical' },
    cleaner_disagrees: true, cleaner_note: 'Cleaner correction retained',
  } };
  const ui = new Function('draftRef', 'analyzerStepAfterReceipt', 'roomFields', 'issueUrgency', `${transformed.code}\nreturn absorb;`)(draftRef, analyzerStepAfterReceipt, () => ({ job_section_id: 'draft-section' }), () => 'needs_attention');
  const analysis = { condition: 'Suggested headline', summary: 'Suggested summary', visible_condition: 'Suggested description', urgency: 'moderate', suggested_urgency: 'needs_attention' };
  const before = structuredClone(draftRef.current);
  assert.deepEqual(ui(receipt('analyzed'), analysis, 'analyze').final, before.final);
  assert.equal(ui(receipt('failed'), null, 'analyze').final, undefined);
  assert.deepEqual(draftRef.current, before);
  draftRef.current.final = { title: '', description: '', category: 'maintenance', urgency: 'needs_attention' };
  draftRef.current.cleaner_disagrees = false; draftRef.current.cleaner_note = '';
  const initialized = ui(receipt('analyzed'), analysis, 'analyze');
  assert.equal(initialized.final.title, 'Suggested headline');
  assert.equal(initialized.final.description, 'Current local note');
  assert.equal(initialized.final.job_section_id, 'draft-section');
});

test('actual media restoration follows capture provenance, keeps memory originals and shows remote missing originals without a fake File', async () => {
  const source = await readFile(path.join(root, 'src/analyzer/AnalyzerPreview.tsx'), 'utf8');
  const helper = source.slice(source.indexOf('  async function reconcileReceiptRows('), source.indexOf('  async function retrySubmittedPreview('));
  const transformed = await transform(helper, { loader: 'ts' });
  const original = new Blob(['actual original'], { type: 'image/jpeg' });
  const metadata = id => ({ capture_id: id, request_id: 'request-a', kind: 'photo', name: 'Photo.jpg', content_type: 'image/jpeg', size_bytes: original.size, device_time: '', status: 'registered', error: '' });
  const mediaRef = { current: [
    { key: 'stable-row', kind: 'photo', media: metadata('before'), blob: original, error: '', working: false },
    { key: 'unsaved', kind: 'photo', blob: original, error: 'Not saved', working: false },
  ] };
  let removedArgument;
  let local = [{ ...metadata('after'), previous_capture_id: 'before', status: 'local' }];
  const client = () => ({ reconcileReceiptMedia: async (_receipt, removed) => { removedArgument = removed; return local; }, readLocalBlob: async () => null });
  const ui = new Function('client', 'confirmedRemoval', 'holdStorage', 'mediaRef', 'mounted', 'replaceMedia', 'AnalyzerApiError', 'messageOf', `${transformed.code}\nreturn reconcileReceiptRows;`)(client, { current: undefined }, error => { throw error; }, mediaRef, { current: true }, items => { mediaRef.current = items; }, class extends Error {}, error => error.message);
  await ui({ ...receipt('open'), job_id: 'job-a', media: [{ capture_id: 'remote', kind: 'video' }] }, null);
  assert.equal(mediaRef.current.find(item => item.media?.capture_id === 'after').key, 'stable-row');
  assert.equal(mediaRef.current.find(item => item.media?.capture_id === 'after').blob, original);
  assert.ok(mediaRef.current.some(item => item.key === 'unsaved'));
  const remote = mediaRef.current.find(item => item.media?.capture_id === 'remote');
  assert.equal(remote.remoteOnly, true);
  assert.equal(remote.file, undefined); assert.equal(remote.blob, undefined);
  assert.match(remote.error, /original is unavailable/);
  local = [metadata('after')];
  await ui({ ...receipt('open'), job_id: 'job-a' }, { action: 'remove_media', request_id: 'request-a', capture_id: 'after' });
  assert.equal(removedArgument, 'after');
  assert.ok(!mediaRef.current.some(item => item.media?.capture_id === 'after'));
  assert.ok(mediaRef.current.some(item => item.key === 'unsaved'));
});

test('Review cannot silently clear an analyzed section and keeps other corrections for reanalysis', async () => {
  const source = await readFile(path.join(root, 'src/analyzer/AnalyzerPreview.tsx'), 'utf8');
  const helper = source.slice(source.indexOf('  function sectionClearNeedsAnalysis('), source.indexOf('  function finalRoomFields('));
  const transformed = await transform(helper, { loader: 'ts' });
  const draftRef = { current: { job_section_id: 'section-a', final: { title: 'Keep title', description: 'Keep description' }, cleaner_note: 'Keep correction' } };
  let location = { job_section_id: null, room_label: 'Unlisted closet' };
  const guard = new Function('draftRef', 'finalLocation', `${transformed.code}\nreturn sectionClearNeedsAnalysis;`)(draftRef, () => location);
  const before = structuredClone(draftRef.current);
  assert.equal(guard(), true);
  location = { job_section_id: 'section-b' }; assert.equal(guard(), false);
  location = { job_section_id: 'section-a' }; assert.equal(guard(), false);
  location = { job_section_id: null }; draftRef.current.job_section_id = ''; assert.equal(guard(), false);
  draftRef.current.job_section_id = 'section-a'; assert.deepEqual(draftRef.current, before);
  assert.match(source, /disabled=\{review && Boolean\(draftRef\.current\.job_section_id\)\}>Other location/);
  assert.match(source, /if \(sectionClearNeedsAnalysis\(\)\) \{ setNotice/);
  assert.match(source, /\|\| sectionClearNeedsAnalysis\(\) \|\|/);
});
