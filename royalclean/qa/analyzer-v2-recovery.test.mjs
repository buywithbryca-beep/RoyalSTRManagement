// Pure UI recovery rules plus source-wiring checks; not a browser interaction test.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { build } from 'esbuild';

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
  assert.match(source, /if \(hasUnsubmittedAnalyzerDraft\(draftRef\.current\)\)/);
  assert.match(source, /disabled=\{Boolean\(busy \|\| recording \|\| storageError \|\| hasUnsubmittedAnalyzerDraft\(draft\)\)\}/);
  assert.match(source, /retrySubmittedPreview\(item\)/);
  assert.match(source, /Retry original preview/);
  assert.doesNotMatch(source, /window\.confirm\('Open this earlier receipt instead of the current saved draft/);
});
