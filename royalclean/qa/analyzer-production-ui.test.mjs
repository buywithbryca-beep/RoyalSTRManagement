// Offline JSX/source and injected-client checks only. No browser, live gateway,
// native iPhone capture, management delivery, or physical-device acceptance claim.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { transform } from 'esbuild';
import { createElement, Fragment } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = file => readFile(path.join(root, file), 'utf8');
const source = await read('src/analyzer/AnalyzerPreview.tsx');
async function pureModule(file) {
  const { code } = await transform(await read(file), { loader: 'ts', format: 'cjs' });
  const module = { exports: {} };
  return new Function('module', 'exports', `${code}\nreturn module.exports;`)(module, module.exports);
}
const contract = await pureModule('src/analyzer/contract.ts');
const recovery = await pureModule('src/analyzer/recovery.ts');
const stateNames = [...source.slice(source.indexOf('export default function AnalyzerPreview'), source.indexOf('  function replaceMedia(')).matchAll(/const \[(\w+),[^\n]*?= useState/g)].map(match => match[1]);
const iconNames = source.match(/import \{ ([^\n]+) \} from '@phosphor-icons\/react'/)[1].split(',').map(value => value.trim());
const captured = ['submit', 'analyze', 'saveMediaItem', 'selectFiles', 'retryPending', 'navigationReason', 'apiProblem', 'roomFields', 'validLocation', 'roomLabelLimit', 'cleanerNoteLimit', 'gateway', 'production', 'sandbox', 'mounted', 'readyRef', 'draftRef', 'mediaRef', 'busyRef', 'recordingRef', 'storageFailure', 'saveCount', 'editVersion', 'savedRevision'];
const screenSource = source.replace(/^import[^\n]*\n/gm, '').replace('export default function AnalyzerPreview', 'function AnalyzerPreview').replace('  return <div className="analyzer-preview">', `  testCapture({ ${captured.join(', ')} });\n  return <div className="analyzer-preview">`);
const { code: screenCode } = await transform(screenSource, { loader: 'tsx', jsxFactory: 'h', jsxFragment: 'Fragment' });
const requestId = 'offline-request';
const captureId = 'offline-capture';
const receipt = (state = 'open', extra = {}) => ({ request_id: requestId, job_id: 'offline-job', state, media: [{ capture_id: captureId, kind: 'photo' }], analysis_current: state === 'analyzed', analysis_attempts: state === 'failed' ? 2 : 1, assessment_id: state === 'submitted' ? 'offline-assessment' : null, issue_id: state === 'submitted' ? 'offline-issue' : null, attached_to_existing: false, created_at: '2026-12-06T00:00:00Z', updated_at: '2026-12-06T00:00:00Z', submitted_at: state === 'submitted' ? '2026-12-06T00:01:00Z' : null, ...extra });
const analysis = { condition: 'Visible drip', summary: 'Moisture at the connection', component: 'Sink', visible_condition: 'Water below the pipe', urgency: 'moderate', urgency_reason: 'Keep the cabinet dry', suggested_urgency: 'needs_attention', safety_now: ['Avoid electrical equipment'], questions: [], retake: 'Show the connection', cleaner_guidance: { safe_steps: ['Keep clear'], do_not: ['Do not dismantle'], guest_ready: 'unsure' } };
const context = { practice: false, home: { name: 'Offline QA Home', locked: true }, job: { id: 'offline-job', date: '2026-12-06', status: 'in_progress' }, rooms: [{ id: 'room-a', name: 'Kitchen', floor: 'Main' }], sections: [{ job_section_id: 'section-a', title: 'Kitchen checklist', rooms: [{ id: 'room-a', name: 'Kitchen', floor: 'Main' }] }], limits: { photo_bytes: 15 * 1024 ** 2, video_bytes: 60 * 1024 ** 2, voice_bytes: 10 * 1024 ** 2, visual_count: 6, voice_count: 1, analyses: 2 } };
const metadata = (extra = {}) => ({ capture_id: captureId, request_id: requestId, kind: 'photo', name: 'actual-original.png', content_type: 'image/jpeg', original_content_type: 'image/png', original_size_bytes: 12, size_bytes: 4, upload_prepared: true, device_time: '2026-12-06T00:00:00Z', status: 'registered', error: '', ...extra });
const mediaItem = (extra = {}) => ({ key: 'stable-key', kind: 'photo', media: metadata(), blob: new Blob(['original PNG'], { type: 'image/png' }), error: '', working: false, ...extra });

function fixture(options = {}) {
  const mode = options.mode ?? 'production';
  const state = options.state ?? (options.step === 'receipt' ? 'submitted' : options.step === 'review' ? 'analyzed' : 'open');
  let current = receipt(state, options.receipt);
  let local = options.local ?? [metadata()];
  const calls = [], saved = [], updates = [], notices = [];
  const client = {
    mode, jobId: 'offline-job', cleanerId: 'offline-cleaner',
    async call(body) {
      calls.push(structuredClone(body));
      if (options.call) return options.call(body, current);
      if (body.action === 'context') return context;
      if (body.action === 'open_issues') return { issues: [] };
      if (body.action === 'receipts') return { receipts: current.state === 'submitted' ? [current] : [] };
      if (body.action === 'add_media') current = { ...current, media: [{ capture_id: body.capture_id, kind: body.kind }] };
      if (body.action === 'analyze') current = { ...current, state: 'analyzed', analysis_current: true };
      if (body.action === 'submit') current = receipt('submitted', { media: current.media });
      return { receipt: current, analysis: ['analyzed', 'submitted'].includes(current.state) ? analysis : null, draft: { job_section_id: 'section-a', room_id: null, room_label: null, note: '' }, final: null, open_issues: [] };
    },
    async saveDraft(value) { const result = { ...structuredClone(value), revision: value.revision + 1, saved_at: '2026-12-06T00:00:00Z' }; saved.push(result); return result; },
    async listLocalMedia() { return structuredClone(local); },
    async readLocalBlob() { return new Blob(['original PNG'], { type: 'image/png' }); },
    async storeMedia(_request, file, kind) { const value = metadata({ kind, name: file.name, status: 'local', upload_prepared: false }); local = [value]; return value; },
    async stageUpload() { if (options.stageUpload) return options.stageUpload(value => { local = [value]; }); },
    async updateLocalMedia(value) { updates.push(structuredClone(value)); local = [structuredClone(value)]; },
    async removeLocalMedia() { throw new Error('Unexpected original deletion'); },
    setScenario() { throw new Error('Production must not enter a demo scenario'); },
  };
  const draft = { ...contract.emptyDraft(), mode, job_id: client.jobId, cleaner_id: client.cleanerId, request_id: options.step === 'home' ? null : requestId, step: options.step ?? 'capture', home_confirmed: true, job_section_id: 'section-a', receipt: current, analysis: state === 'analyzed' ? analysis : null, final: { title: 'Cleaner title', description: '', category: 'maintenance', urgency: 'needs_attention' }, saved_at: '2026-12-06T00:00:00Z', ...options.draft };
  const states = { draft, ready: true, context, media: options.media ?? [mediaItem()], receipts: options.step === 'receipt' ? [current] : [], roomReady: true, issuesReady: true, duplicateChoice: true, ...options.states };
  let cursor = 0, ui;
  const bindings = {
    ...contract, ...recovery, h: createElement, Fragment,
    useState(initial) { const name = stateNames[cursor++]; const value = Object.hasOwn(states, name) ? states[name] : typeof initial === 'function' ? initial() : initial; return [value, next => { if (name === 'notice') notices.push(next); }]; },
    useRef: current => ({ current }), useEffect() {},
    getLocalAnalyzerClient() { throw new Error('Unexpected local fallback'); },
    BrandWordmark: () => createElement('span', null, 'TenOuttaTen'),
    testCapture(value) { ui = value; },
    ...Object.fromEntries(iconNames.map(name => [name, () => createElement('span', { 'aria-hidden': true })])),
  };
  const screen = new Function(...Object.keys(bindings), `${screenCode}\nreturn AnalyzerPreview;`)(...Object.values(bindings));
  let returned = 0;
  const tree = screen({ apiClient: options.standalone ? undefined : client, onReturn: () => { returned++; } });
  ui.mounted.current = true; ui.readyRef.current = true;
  return { ui, tree, html: () => renderToStaticMarkup(tree), calls, saved, updates, notices, returned: () => returned };
}
function elements(tree, predicate) {
  const found = [];
  function walk(node) { if (!node || typeof node !== 'object') return; if (Array.isArray(node)) { node.forEach(walk); return; } if (predicate(node)) found.push(node); walk(node.props?.children); }
  walk(tree); return found;
}
const button = (f, label) => elements(f.tree, node => node.type === 'button' && renderToStaticMarkup(node).includes(label))[0];
const forbiddenProductionCopy = /fictional|fixed sample|sample assessment|sandbox|simulated|device only preview|nothing is sent|never sent to production|native production writes are disabled|Seton Social|Demo scenarios/i;

test('production renders truthful home/capture/review/receipt branches with no demo controls', () => {
  for (const step of ['home', 'capture', 'review', 'receipt']) {
    const f = fixture({ step }); const html = f.html();
    assert.match(html, /RoyalSTR/); assert.doesNotMatch(html, forbiddenProductionCopy);
    assert.match(html, /Return to cleaning/);
    assert.match(html, /not (?:a )?management delivery or acknowledgment|does not confirm management delivery or acknowledgment/);
  }
  const capture = fixture({ step: 'capture' }).html();
  assert.match(capture, /Analyze with RoyalSTR/); assert.match(capture, /MP4, QuickTime · 50 MB/);
  assert.match(capture, /original image\/png/); assert.match(capture, /RoyalSTR upload: image\/jpeg/);
  assert.match(capture, /Registered with RoyalSTR · original on device/);
  const review = fixture({ step: 'review' }).html();
  assert.match(review, /RoyalSTR analysis · review before submitting/); assert.match(review, /Analysis urgency:/);
  assert.match(review, /guidance only, not management approval/); assert.match(review, /maxLength="1000"/);
  const receiptHtml = fixture({ step: 'receipt' }).html();
  assert.match(receiptHtml, /ROYALSTR GATEWAY RECEIPT/); assert.match(receiptHtml, /Issue ID · RoyalSTR/);
});

test('missing production context never guesses a home, and failed/manual review stays truthful', () => {
  const missing = fixture({ step: 'home', states: { context: null } }).html();
  assert.match(missing, /Home context unavailable/); assert.match(missing, /no home is guessed/);
  assert.doesNotMatch(missing, forbiddenProductionCopy);
  const failed = fixture({ step: 'review', state: 'failed' }).html();
  assert.match(failed, /RoyalSTR analysis failed twice/); assert.match(failed, /no AI diagnosis or assessment record is claimed/);
  assert.doesNotMatch(failed, forbiddenProductionCopy);
});

test('Practice and Sandbox retain their existing truthful labels and independent limits', () => {
  const practice = fixture({ mode: 'local-simulation', standalone: true });
  assert.match(practice.html(), /Local demo\. Nothing is sent to management/);
  assert.match(practice.html(), /Demo scenarios/); assert.match(practice.html(), /sample only/);
  assert.equal(practice.ui.gateway, false); assert.equal(practice.ui.roomLabelLimit, 120); assert.equal(practice.ui.cleanerNoteLimit, 3000);
  const sandbox = fixture({ mode: 'integration-sandbox' });
  assert.match(sandbox.html(), /Integration sandbox\. Nothing is sent to production management/);
  assert.match(sandbox.html(), /Analyze · sandbox sample/); assert.doesNotMatch(sandbox.html(), /Demo scenarios/);
  assert.equal(sandbox.ui.gateway, true); assert.equal(sandbox.ui.roomLabelLimit, 80); assert.equal(sandbox.ui.cleanerNoteLimit, 1000);
});

test('production error guidance reflects actual sessions and rejects Practice without a local fallback', () => {
  const f = fixture();
  for (const code of ['SIGN_IN', 'PRACTICE_ONLY', 'NOT_A_CLEANER', 'NOT_YOUR_JOB', 'JOB_NOT_ACTIVE', 'HOME_NOT_LINKED', 'UPLOAD_REFUSED', 'REQUEST_NOT_FOUND', 'IN_PROGRESS', 'WRONG_STATE', 'ISSUE_NOT_OPEN', 'MEDIA_TOO_LARGE', 'MEDIA_TYPE', 'MEDIA_NOT_READY', 'LIMIT_REACHED', 'AI_UNAVAILABLE', 'ANALYZER_OFF', 'INVALID_REQUEST', 'SERVER']) {
    const problem = f.ui.apiProblem(new contract.AnalyzerApiError(403, { error: { code, message: 'Actual gateway message.', receipt: null, retry_after_seconds: null } }));
    assert.match(problem.title, /RoyalSTR gateway response/); assert.match(problem.message, /Actual gateway message/);
    assert.doesNotMatch(problem.message, /fictional|sandbox|fixed sample|choose normal/i);
    const html = fixture({ states: { problem } }).html(); assert.doesNotMatch(html, forbiddenProductionCopy);
    if (code === 'SIGN_IN') assert.match(problem.message, /RoyalSTR cleaner session is missing or expired/);
    if (code === 'PRACTICE_ONLY') assert.match(problem.message, /independent Practice Mode.*will not switch to a local simulation/);
  }
});

test('production uses the 80-character location boundary and section-first verified mappings', () => {
  const f = fixture(); assert.equal(f.ui.roomLabelLimit, 80); assert.equal(f.ui.cleanerNoteLimit, 1000);
  assert.equal(f.ui.validLocation({ room_label: 'x'.repeat(80) }), true);
  assert.equal(f.ui.validLocation({ room_label: 'x'.repeat(81) }), false);
  assert.deepEqual(f.ui.roomFields({ job_section_id: 'section-a', room_id: 'room-a' }), { job_section_id: 'section-a' });
  assert.equal(f.ui.validLocation({ job_section_id: 'section-a', room_id: 'unmapped' }), false);
});

test('production rejects videos above 50 MiB even when context advertises a larger limit', async () => {
  const f = fixture({ media: [], local: [] });
  await f.ui.selectFiles('video', [{ name: 'too-large.mp4', type: 'video/mp4', size: 50 * 1024 ** 2 + 1 }]);
  assert.match(f.ui.mediaRef.current[0].error, /File exceeds/); assert.equal(f.ui.mediaRef.current[0].invalid, true);
  assert.equal(f.calls.length, 0); assert.equal(f.updates.length, 0);
});

test('production permits an optional analyzed description, but missing assessment and failed description block submit', async () => {
  const success = fixture({ step: 'review' }); assert.equal(button(success, 'Submit finding').props.disabled, false);
  await success.ui.submit(); assert.equal(success.calls.filter(call => call.action === 'submit').length, 1);
  const missing = fixture({ step: 'review', draft: { analysis: null } });
  assert.equal(button(missing, 'Submit finding').props.disabled, true);
  await missing.ui.submit(); assert.equal(missing.calls.some(call => call.action === 'submit'), false); assert.match(missing.notices.at(-1), /assessment has not been recovered/);
  const failed = fixture({ step: 'review', state: 'failed' }); assert.equal(button(failed, 'Submit finding').props.disabled, true);
  await failed.ui.submit(); assert.equal(failed.calls.some(call => call.action === 'submit'), false); assert.match(failed.notices.at(-1), /both a title and description/);
  const manual = fixture({ step: 'review', state: 'failed', draft: { final: { title: 'Own report', description: 'Own observed description', category: 'maintenance', urgency: 'low' } } });
  await manual.ui.submit(); assert.equal(manual.calls.filter(call => call.action === 'submit').length, 1);
  const practice = fixture({ step: 'review', mode: 'local-simulation' });
  await practice.ui.submit(); assert.equal(practice.calls.some(call => call.action === 'submit'), false);
});

test('production stageUpload refreshes converted metadata before registration without replacing original bytes', async () => {
  const original = new Blob(['unchanged original'], { type: 'image/png' });
  const pending = metadata({ size_bytes: 18, original_size_bytes: 18, upload_prepared: false, status: 'local' });
  const prepared = metadata({ size_bytes: 4, original_size_bytes: 18, status: 'staged' });
  const f = fixture({ receipt: { media: [] }, media: [mediaItem({ media: pending, blob: original })], local: [pending], stageUpload: set => set(prepared) });
  await f.ui.saveMediaItem(f.ui.mediaRef.current[0], 'photo');
  const add = f.calls.find(call => call.action === 'add_media'); assert.equal(add.capture_id, captureId); assert.equal(add.content_type, 'image/jpeg'); assert.equal(add.size_bytes, 4);
  assert.equal(f.updates.at(-1).size_bytes, 4); assert.equal(f.updates.at(-1).upload_prepared, true);
  assert.equal(f.ui.mediaRef.current[0].blob, original); assert.equal(await original.text(), 'unchanged original');
  assert.equal(f.saved.find(value => value.pending_action?.action === 'add_media').pending_action.capture_id, captureId);
});

test('production upload failure refreshes durable metadata and consults status while retaining the same original', async () => {
  const original = new Blob(['retained original'], { type: 'image/png' });
  const pending = metadata({ size_bytes: 18, original_size_bytes: 18, upload_prepared: false, status: 'local' });
  const prepared = metadata({ size_bytes: 4, original_size_bytes: 18, status: 'local' });
  const f = fixture({ receipt: { media: [] }, media: [mediaItem({ media: pending, blob: original })], local: [pending], stageUpload: set => { set(prepared); throw new Error('Injected upload failure'); } });
  await f.ui.saveMediaItem(f.ui.mediaRef.current[0], 'photo');
  assert.deepEqual(f.calls.map(call => call.action), ['status']);
  assert.equal(f.ui.mediaRef.current[0].media.size_bytes, 4); assert.equal(f.ui.mediaRef.current[0].media.upload_prepared, true);
  assert.equal(f.ui.mediaRef.current[0].blob, original); assert.match(f.ui.mediaRef.current[0].error, /Injected upload failure/);
  assert.equal(f.ui.draftRef.current.pending_action.capture_id, captureId);
});

test('production retries status first and sends the retained exact analyze candidate', async () => {
  const pending = { action: 'analyze', request_id: requestId, job_id: 'offline-job', job_section_id: 'section-a', note: 'Retained note', frames: { [captureId]: ['retained-JPEG-frame'] } };
  const f = fixture({ draft: { pending_action: pending, recovery_required: true } });
  await f.ui.retryPending();
  assert.deepEqual(f.calls.map(call => call.action), ['status', 'analyze']); assert.deepEqual(f.calls[1], pending);
  assert.equal(f.ui.draftRef.current.request_id, requestId);
});

test('production preserves microphone, pending action, media, revision, and submitted navigation guards', () => {
  const f = fixture();
  f.ui.recordingRef.current = true; assert.match(f.ui.navigationReason(), /Stop the microphone/); f.ui.recordingRef.current = false;
  f.ui.busyRef.current = 'upload'; assert.match(f.ui.navigationReason(), /current RoyalSTR action/); f.ui.busyRef.current = '';
  f.ui.editVersion.current = 1; assert.match(f.ui.navigationReason(), /latest changes are not saved/); f.ui.editVersion.current = 0;
  f.ui.draftRef.current.pending_action = { action: 'analyze' }; assert.match(f.ui.navigationReason(), /unresolved action/); f.ui.draftRef.current.pending_action = null;
  f.ui.mediaRef.current[0].error = 'Cannot read original'; assert.match(f.ui.navigationReason(), /original files are pending or failed/);
  f.ui.draftRef.current.receipt = receipt('submitted'); assert.equal(f.ui.navigationReason(), '');
  const submitted = fixture({ step: 'receipt', media: [mediaItem({ error: 'Cannot read original' })] });
  assert.equal(button(submitted, 'Remove'), undefined); assert.ok(button(submitted, 'Retry original preview'));
  assert.match(source, /generation !== microphoneGeneration\.current/); assert.match(source, /microphoneGeneration\.current \+= 1/);
  assert.match(source, /registerNavigationGuard\?\.\(Object\.assign\(\(\) => guardRef\.current\(\), \{ hasUnsavedChanges: \(\) => !!navigationReason\(\) \}\)\)/); assert.match(source, /beforeunload/);
  assert.match(source, /revision: wireRevision\.current/); assert.match(source, /wireRevision\.current = result\.revision/);
  assert.match(source, /pending \? structuredClone\(pending\) : null/); assert.match(source, /rekeyPendingCapture\(pendingSnapshot/);
  assert.match(source, /hasUnsubmittedAnalyzerDraft\(draftRef\.current\)/); assert.match(source, /sectionClearNeedsAnalysis\(\)/);
  assert.match(source, /URL\.revokeObjectURL/); assert.match(source, /confirmedRemoval\.current = undefined/);
});

test('standalone Practice dependency graph remains backend-free with no production adapter, OPS, or runtime fallback', async () => {
  const visited = new Set();
  async function visit(file) {
    if (visited.has(file)) return; visited.add(file);
    const text = await read(file);
    assert.doesNotMatch(text, /\bfetch\s*\(|XMLHttpRequest|\.functions\.invoke\s*\(|createClient\s*\(|import\.meta\.env|process\.env|SERVICE_ROLE|ANTHROPIC_API_KEY|OPENAI_API_KEY/);
    assert.doesNotMatch(text, /https?:\/\/[^\s]*supabase\.co/);
    for (const match of text.matchAll(/^import (?!type\b)[^\n]*?from ['"]([^'"]+)['"]/gm)) {
      const specifier = match[1]; assert.doesNotMatch(specifier, /productionApi|sandboxApi|supabase|ops/i);
      if (!specifier.startsWith('.')) continue;
      const base = path.posix.normalize(path.posix.join(path.posix.dirname(file), specifier));
      let found = false;
      for (const suffix of ['.tsx', '.ts', '.js']) { try { await read(base + suffix); } catch { continue; } await visit(base + suffix); found = true; break; }
      assert.equal(found, true, `Resolve ${specifier} from ${file}`);
    }
  }
  await visit('src/analyzer/AnalyzerPreview.tsx');
  assert.ok(visited.has('src/analyzer/localApi.ts')); assert.ok(visited.has('src/analyzer/contract.ts'));
  assert.match(source, /clientRef\.current \?\?= getLocalAnalyzerClient\(\)/);
  assert.match(source, /if \(client\(\)\.mode === 'local-simulation'\) client\(\)\.setScenario/);
  assert.match(source, /loaded\.mode !== client\(\)\.mode \|\| loaded\.job_id !== client\(\)\.jobId \|\| loaded\.cleaner_id !== client\(\)\.cleanerId/);
});
