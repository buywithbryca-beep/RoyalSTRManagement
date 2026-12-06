import { ANALYZER_MODE, AnalyzerApiError, DEMO_CLEANER_ID, DEMO_JOB_ID, migrateAnalyzerDraft, rekeyPendingCapture } from './contract';
import type { Action, AnalyzerDraft, ApiBody, BodyMap, CleanerAnalysis, Context, DemoScenario, ErrorCode, FinalFinding, LocalAnalyzerClient, LocalMedia, MediaKind, OpenIssue, Receipt, ResponseMap } from './contract';
import { createIndexedDbAnalyzerStore, LocalPersistenceError } from './localStore';
import type { AnalyzerSnapshot, AnalyzerStore, StoredIssue, StoredMedia, StoredRequest } from './localStore';
import { validateFramesV21 } from './wireV21';

export { createMemoryAnalyzerStore, createIndexedDbAnalyzerStore, LocalPersistenceError } from './localStore';
export type { AnalyzerStore, AnalyzerSnapshot } from './localStore';

const MIB = 1024 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HOME_ID = '00000000-0000-4000-8000-000000000200';
const ROOMS = [
  { id: '00000000-0000-4000-8000-000000000201', name: 'Kitchen', floor: 'Main floor' },
  { id: '00000000-0000-4000-8000-000000000202', name: 'Bathroom', floor: 'Main floor' },
  { id: '00000000-0000-4000-8000-000000000203', name: 'Living room', floor: 'Main floor' },
  { id: '00000000-0000-4000-8000-000000000204', name: 'Bedroom', floor: 'Main floor' },
  { id: '00000000-0000-4000-8000-000000000205', name: 'Ensuite', floor: 'Main floor' },
];
const SECTIONS: Context['sections'] = [
  { job_section_id: '00000000-0000-4000-8000-000000000401', title: 'Arrival', rooms: [] },
  { job_section_id: '00000000-0000-4000-8000-000000000402', title: 'Kitchen', rooms: [ROOMS[0]] },
  { job_section_id: '00000000-0000-4000-8000-000000000403', title: 'Bathrooms', rooms: [ROOMS[1], ROOMS[4]] },
  { job_section_id: '00000000-0000-4000-8000-000000000404', title: 'Primary bedroom', rooms: [ROOMS[3]] },
  { job_section_id: '00000000-0000-4000-8000-000000000405', title: 'Final inspection', rooms: [] },
];
const LIMITS: Context['limits'] = { photo_bytes: 15 * MIB, video_bytes: 50 * MIB, voice_bytes: 10 * MIB, visual_count: 6, voice_count: 1, analyses: 2 };
const TYPES: Record<MediaKind, Record<string, string>> = {
  photo: { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' },
  video: { 'video/mp4': 'mp4', 'video/quicktime': 'mov' },
  voice: { 'audio/webm': 'webm', 'video/webm': 'webm', 'audio/mp4': 'm4a', 'audio/m4a': 'm4a', 'audio/x-m4a': 'm4a' },
};
const SAMPLE: CleanerAnalysis = {
  condition: 'Fixed sample · Loose cabinet handle', retake: 'Sample only: take a clear photo of the actual item.', suggested_urgency: 'needs_attention',
  summary: 'Fixed sample only: a loose cabinet handle may need management attention. No AI or inspection was performed.',
  component: 'Cabinet handle (sample)',
  visible_condition: 'Sample description: the handle appears loose. This is not a diagnosis of your notes or files.',
  urgency: 'moderate',
  urgency_reason: 'Sample guidance only; management should review the actual condition before the next guest.',
  safety_now: ['If the real item seems unsafe, keep guests away and contact management.'],
  questions: ['What did you observe? Add your own accurate description before submitting the local demo.'],
  cleaner_guidance: { safe_steps: ['Record what you can safely see.', 'Notify management using the normal process for a real problem.'], do_not: ['Do not attempt repairs or treat this fixed sample as a diagnosis.'], guest_ready: 'unsure' },
};
// Internal fixed sample is preserved unedited. Only cleanerView() can cross the API boundary.
const ORIGINAL_SAMPLE = { ...SAMPLE, technical_name: 'sample fastener', trade: 'sample management-only trade', professional_required: false, cost: { low: 0, high: 0, basis: 'fictional sample, not an estimate' }, causes: ['sample only'], engine_models: ['fixed-local-sample-no-ai'] };
const SCENARIOS: DemoScenario[] = ['normal', 'offline', 'ai_unavailable', 'timeout_after_submit', 'home_not_linked', 'job_closed', 'sign_in', 'upload_refused', 'issue_closed', 'analyzer_off', 'not_a_cleaner', 'not_your_job'];
const CATEGORIES = ['maintenance', 'appliance', 'safety', 'broken_damaged'];
const URGENCIES = ['low', 'needs_attention', 'before_next_guest', 'critical'];
const ERROR_STATUS: Record<ErrorCode, number> = { INVALID_REQUEST: 400, SIGN_IN: 401, NOT_A_CLEANER: 403, NOT_YOUR_JOB: 403, JOB_NOT_ACTIVE: 403, UPLOAD_REFUSED: 403, PRACTICE_ONLY: 403, REQUEST_NOT_FOUND: 404, HOME_NOT_LINKED: 409, IN_PROGRESS: 409, WRONG_STATE: 409, ISSUE_NOT_OPEN: 409, MEDIA_TOO_LARGE: 413, MEDIA_TYPE: 415, MEDIA_NOT_READY: 422, LIMIT_REACHED: 429, AI_UNAVAILABLE: 502, ANALYZER_OFF: 503, SERVER: 500 };
const MESSAGES: Record<ErrorCode, string> = {
  SERVER: 'The local demo could not finish. Check status and retry the same request.',
  INVALID_REQUEST: 'Check the fields and try again.', SIGN_IN: 'Sign in is unavailable in this local scenario. No real login is attempted.', NOT_A_CLEANER: 'Only an active cleaner can use the Analyzer.', NOT_YOUR_JOB: 'This job is not assigned to this cleaner.', JOB_NOT_ACTIVE: 'This job is no longer active. You can still check your earlier receipts.', UPLOAD_REFUSED: 'The simulated upload was refused. Check this request’s status before retrying.', PRACTICE_ONLY: 'Practice shows a fixed sample only. Nothing can be submitted or uploaded.', REQUEST_NOT_FOUND: 'This request was not found for this cleaner. Check earlier receipts.', HOME_NOT_LINKED: 'This cleaning home has no verified linked Home. Use Report Issue instead.', IN_PROGRESS: 'Analysis is already running. Wait, then check status.', WRONG_STATE: 'This action is not available in the current request state. Follow the receipt.', ISSUE_NOT_OPEN: 'That issue is closed or belongs to another job. Refresh the open issues.', MEDIA_TOO_LARGE: 'The file or number of files exceeds the limit. Retake or remove a file.', MEDIA_TYPE: 'This file type is not supported. Retake or choose a supported file.', MEDIA_NOT_READY: 'The original file is not staged with the expected size, type and path. Stage it again before registering.', LIMIT_REACHED: 'The local demo usage limit has been reached. Use Report Issue instead.', AI_UNAVAILABLE: 'Simulated engine unavailable. Retry with this same request; after two failures you can submit your own description.', ANALYZER_OFF: 'The Analyzer is switched off for this local scenario.',
};
export class AnalyzerConnectivityError extends Error {
  constructor(message = 'Local simulated connection unavailable. Check status with the same request ID before retrying.') { super(message); this.name = 'AnalyzerConnectivityError'; }
}
export class DraftRevisionError extends Error {
  constructor() { super('A newer draft is already saved. Reopen the saved draft before making changes.'); this.name = 'DraftRevisionError'; }
}
export interface SimulatedEligibility {
  signedIn: boolean; role: string; active: boolean; assigned: boolean;
  jobStatus: string; cancelled: boolean; homeLinked: boolean; featureEnabled: boolean;
  isTest: boolean; externalSource: string;
}
export interface LocalAnalyzerOptions {
  store?: AnalyzerStore;
  now?: () => Date;
  uuid?: () => string;
  /** Tests/local controls only. This never reads or asserts a production session. */
  eligibility?: () => Partial<SimulatedEligibility>;
  beforeAnalysisCommit?: () => Promise<void>;
  /** Optional read-only inspection port, deliberately absent from the UI singleton. */
  inspect?: (read: () => Promise<AnalyzerSnapshot>) => void;
}
function fail(code: ErrorCode, receipt: Receipt | null = null, message?: string): never {
  throw new AnalyzerApiError(ERROR_STATUS[code], { error: { code, message: message ?? MESSAGES[code], retry_after_seconds: code === 'IN_PROGRESS' ? 2 : null, receipt: receipt ? structuredClone(receipt) : null } });
}
function uuid(value: unknown): asserts value is string { if (typeof value !== 'string' || !UUID.test(value)) fail('INVALID_REQUEST', null, 'A valid UUID is required.'); }
function text(value: unknown, max: number, required = false): asserts value is string {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) fail('INVALID_REQUEST');
}
function room(value: { job_section_id?: string | null; room_id?: string | null; room_label?: string | null }): { job_section_id: string | null; room_id: string | null; room_label: string | null } {
  if (value.room_label != null) text(value.room_label, 120);
  if (value.job_section_id) {
    uuid(value.job_section_id);
    const section = SECTIONS.find(candidate => candidate.job_section_id === value.job_section_id);
    if (!section) fail('INVALID_REQUEST', null, 'Choose a checklist section belonging to this clean.');
    if (value.room_id) {
      uuid(value.room_id);
      if (!section.rooms.some(candidate => candidate.id === value.room_id)) fail('INVALID_REQUEST', null, 'Choose a physical room within this checklist section.');
      return { job_section_id: section.job_section_id, room_id: value.room_id, room_label: null };
    }
    return { job_section_id: section.job_section_id, room_id: section.rooms.length === 1 ? section.rooms[0].id : null, room_label: section.rooms.length === 1 ? null : section.title };
  }
  if (value.room_id != null && value.room_id !== '') {
    uuid(value.room_id);
    if (!ROOMS.some((candidate) => candidate.id === value.room_id)) fail('INVALID_REQUEST', null, 'Choose a room from the linked Home, not a cleaning job section.');
    return { job_section_id: null, room_id: value.room_id, room_label: null };
  }
  return { job_section_id: null, room_id: null, room_label: value.room_label?.trim().slice(0, 80) || null };
}
function mediaType(kind: unknown, contentType: unknown, size: unknown): asserts kind is MediaKind {
  if (kind !== 'photo' && kind !== 'video' && kind !== 'voice') fail('INVALID_REQUEST');
  if (typeof contentType !== 'string' || !TYPES[kind][contentType.toLowerCase().split(';')[0].trim()]) fail('MEDIA_TYPE');
  if (typeof size !== 'number' || !Number.isSafeInteger(size) || size <= 0) fail('INVALID_REQUEST');
  if (size > LIMITS[`${kind}_bytes`]) fail('MEDIA_TOO_LARGE');
}
function pathFor(requestId: string, captureId: string, kind: MediaKind, type: string): string {
  return `cleaning/${DEMO_JOB_ID}/${DEMO_CLEANER_ID}/${requestId}/${captureId}.${TYPES[kind][type.toLowerCase().split(';')[0].trim()]}`;
}
function cleanerView(analysis: CleanerAnalysis): CleanerAnalysis {
  return structuredClone({ condition: analysis.condition, retake: analysis.retake, suggested_urgency: analysis.suggested_urgency, summary: analysis.summary, component: analysis.component, visible_condition: analysis.visible_condition, urgency: analysis.urgency, urgency_reason: analysis.urgency_reason, safety_now: analysis.safety_now, questions: analysis.questions, cleaner_guidance: { safe_steps: analysis.cleaner_guidance.safe_steps, do_not: analysis.cleaner_guidance.do_not, guest_ready: analysis.cleaner_guidance.guest_ready } });
}
function seed(): AnalyzerSnapshot {
  const issues: StoredIssue[] = [
    { issue_id: '00000000-0000-4000-8000-000000000301', job_section_id: SECTIONS[1].job_section_id, room: 'Kitchen', room_id: ROOMS[0].id, category: 'maintenance', urgency: 'needs_attention', title: 'Sample · Report Issue: loose cabinet handle', created_at: '2026-12-05T10:00:00.000Z', from: 'report', job_id: DEMO_JOB_ID, open: true },
    { issue_id: '00000000-0000-4000-8000-000000000302', job_section_id: SECTIONS[2].job_section_id, room: 'Bathrooms', room_id: ROOMS[1].id, category: 'appliance', urgency: 'before_next_guest', title: 'Sample · Analyzer: noisy bathroom fan', created_at: '2026-12-05T11:00:00.000Z', from: 'analyzer', job_id: DEMO_JOB_ID, open: true },
  ];
  return { version: 2, mode: ANALYZER_MODE, draft: null, requests: {}, media: {}, issues, assessments: [], evidence: [], captures: [], analysis_daily: {}, counters: { analyses: 0, sample_runs: 0, assessments: 0, issues: 0, evidence: 0, captures: 0, notifications: 0 } };
}
function assertSnapshot(state: AnalyzerSnapshot): void {
  if (state.version !== 2 || state.mode !== ANALYZER_MODE) throw new LocalPersistenceError('This device has an incompatible local analyzer draft. No data was changed.');
}

export function createLocalAnalyzerClient(options: LocalAnalyzerOptions = {}): LocalAnalyzerClient {
  const store = options.store ?? createIndexedDbAnalyzerStore();
  const now = options.now ?? (() => new Date());
  const newId = options.uuid ?? (() => globalThis.crypto.randomUUID());
  let scenario: DemoScenario = 'normal';
  function timestamp(): string { return now().toISOString(); }
  function transaction<T>(operation: (state: AnalyzerSnapshot) => T): Promise<T> {
    return store.transaction((stored) => {
      const state = stored ?? seed();
      assertSnapshot(state);
      if (state.draft) migrateAnalyzerDraft(state.draft);
      for (const found of Object.values(state.requests)) {
        found.receipt.analysis_current ??= found.receipt.state === 'analyzed' && !!found.analysis_key;
        found.draft ??= { job_section_id: null, room_id: null, room_label: null, note: null };
        found.final ??= null;
      }
      for (const issue of state.issues) issue.job_section_id ??= null;
      return { state, value: operation(state) };
    });
  }
  function eligibility(): SimulatedEligibility {
    const current: SimulatedEligibility = { signedIn: true, role: 'cleaner', active: true, assigned: true, jobStatus: 'in_progress', cancelled: false, homeLinked: true, featureEnabled: true, isTest: false, externalSource: 'local-demo', ...options.eligibility?.() };
    if (scenario === 'sign_in') current.signedIn = false;
    if (scenario === 'not_a_cleaner') current.active = false;
    if (scenario === 'not_your_job') current.assigned = false;
    if (scenario === 'job_closed') current.jobStatus = 'completed';
    if (scenario === 'home_not_linked') current.homeLinked = false;
    if (scenario === 'analyzer_off') current.featureEnabled = false;
    return current;
  }
  function authorize(historical = false, allowPractice = false): SimulatedEligibility {
    const current = eligibility();
    if (!current.signedIn) fail('SIGN_IN');
    if (current.role !== 'cleaner' || !current.active) fail('NOT_A_CLEANER');
    if (!current.assigned) fail('NOT_YOUR_JOB');
    if (historical) return current;
    if (current.cancelled || !['in_progress', 'corrections_required'].includes(current.jobStatus)) fail('JOB_NOT_ACTIVE');
    if (!current.homeLinked) fail('HOME_NOT_LINKED');
    if (!current.featureEnabled) fail('ANALYZER_OFF');
    if (!allowPractice && (current.isTest || current.externalSource === 'seed')) fail('PRACTICE_ONLY');
    return current;
  }
  function online(): void { if (scenario === 'offline') throw new AnalyzerConnectivityError(); }
  function job(value: unknown): void { uuid(value); if (value !== DEMO_JOB_ID) fail('NOT_YOUR_JOB'); }
  function request(state: AnalyzerSnapshot, id: string): StoredRequest {
    uuid(id);
    const found = state.requests[id];
    if (!found || found.cleaner_id !== DEMO_CLEANER_ID || found.receipt.job_id !== DEMO_JOB_ID) fail('REQUEST_NOT_FOUND');
    return found;
  }
  function stateIs(found: StoredRequest, allowed: Receipt['state'][]): void {
    if (found.receipt.state === 'analyzing') fail('IN_PROGRESS', found.receipt);
    if (!allowed.includes(found.receipt.state)) fail('WRONG_STATE', found.receipt);
  }
  function publicIssues(state: AnalyzerSnapshot): OpenIssue[] {
    return state.issues.filter((issue) => issue.open && issue.job_id === DEMO_JOB_ID && scenario !== 'issue_closed')
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map(({ issue_id, job_section_id, room: issueRoom, category, urgency, title, created_at, from }) => ({ issue_id, job_section_id, room: issueRoom, category, urgency, title, created_at, from }));
  }
  function ownedMedia(state: AnalyzerSnapshot, captureId: string, requestId?: string): StoredMedia {
    uuid(captureId);
    const found = state.media[captureId];
    if (!found || (requestId && found.metadata.request_id !== requestId)) fail('MEDIA_NOT_READY');
    request(state, found.metadata.request_id);
    return found;
  }
  function checkCounts(items: { kind: MediaKind }[], kind: MediaKind): void {
    if (kind === 'voice' ? items.filter((item) => item.kind === 'voice').length >= 1 : items.filter((item) => item.kind !== 'voice').length >= 6) fail('MEDIA_TOO_LARGE');
  }
  function checkStaged(media: StoredMedia): void {
    const meta = media.metadata;
    const stage = media.staged;
    if (meta.upload_prepared === false) fail('MEDIA_NOT_READY');
    if (!stage || stage.path !== pathFor(meta.request_id, meta.capture_id, meta.kind, meta.content_type) || stage.size_bytes !== meta.size_bytes || stage.content_type !== meta.content_type || stage.blob.size !== meta.size_bytes || stage.blob.type !== meta.content_type || media.blob.size !== meta.size_bytes || media.blob.type !== meta.content_type) fail('MEDIA_NOT_READY');
  }
  function validateAnalysis(body: BodyMap['analyze'], state: AnalyzerSnapshot, found: StoredRequest): string {
    text(body.note, 3000);
    room(body);
    if (!found.receipt.media.some(item => item.kind === 'photo' || item.kind === 'video')) fail('MEDIA_NOT_READY', found.receipt, 'Add a photo or video to analyze. Words alone belong in Report Issue.');
    if (body.voice_capture_id != null) {
      uuid(body.voice_capture_id);
      if (!found.receipt.media.some((item) => item.capture_id === body.voice_capture_id && item.kind === 'voice')) fail('INVALID_REQUEST');
    }
    const frames = validateFramesV21(body.frames);
    if (Object.keys(frames).some(captureId => !found.receipt.media.some(item => item.capture_id === captureId && item.kind === 'video'))) fail('INVALID_REQUEST');
    for (const item of found.receipt.media) if (item.kind === 'video' && !frames[item.capture_id]?.length) fail('INVALID_REQUEST', found.receipt, 'Each registered video needs one to four JPEG frames.');
    for (const media of found.receipt.media) checkStaged(ownedMedia(state, media.capture_id, body.request_id));
    return JSON.stringify({ ...room(body), note: body.note, frames, media: found.receipt.media });
  }
  function validateFinal(body: BodyMap['submit'], failed: boolean): void {
    if (!body.final || typeof body.final !== 'object') fail('INVALID_REQUEST');
    text(body.final.title, 120, true);
    text(body.final.description, 3000, failed);
    room(body.final);
    if (!CATEGORIES.includes(body.final.category) || !URGENCIES.includes(body.final.urgency) || typeof body.cleaner_disagrees !== 'boolean') fail('INVALID_REQUEST');
    text(body.cleaner_note, 1000);
    if (body.attach_to_issue_id !== null) uuid(body.attach_to_issue_id);
  }
  function newReceipt(requestId: string, state: Receipt['state'] = 'open'): Receipt {
    const time = timestamp();
    return { request_id: requestId, job_id: DEMO_JOB_ID, state, media: [], analysis_current: false, analysis_attempts: 0, assessment_id: null, issue_id: null, attached_to_existing: false, created_at: time, updated_at: time, submitted_at: null };
  }
  async function analyze(body: BodyMap['analyze']): Promise<ResponseMap['analyze']> {
    uuid(body.request_id);
    const current = authorize(false, true);
    if (current.isTest || current.externalSource === 'seed') {
      text(body.note, 3000); room(body);
      const visual = await transaction(state => Object.values(state.media).some(item => item.metadata.request_id === body.request_id && item.metadata.kind !== 'voice'));
      if (!visual) fail('MEDIA_NOT_READY', null, 'Add a photo or video to view the fixed practice sample. Words alone belong in Report Issue.');
      return { receipt: newReceipt(body.request_id, 'analyzed'), analysis: cleanerView(SAMPLE), open_issues: [], practice: true };
    }
    const begun = await transaction((state) => {
      authorize();
      const found = request(state, body.request_id);
      if (found.receipt.state === 'analyzing' && now().getTime() - Date.parse(found.receipt.updated_at) <= 180_000) fail('IN_PROGRESS', found.receipt);
      if (found.receipt.state === 'analyzing' && found.receipt.analysis_attempts >= 2) {
        found.receipt.state = 'failed'; found.receipt.updated_at = timestamp(); found.attempt_token = null;
        found.receipt.analysis_current = false;
        return { token: '', exhausted: found.receipt };
      }
      if (found.receipt.state === 'analyzing') found.receipt.state = 'open';
      stateIs(found, ['open', 'analyzed']);
      if (found.receipt.analysis_attempts >= 2) {
        if (!found.receipt.analysis_current) { found.receipt.state = 'failed'; found.receipt.updated_at = timestamp(); }
        return { token: '', exhausted: found.receipt };
      }
      const key = validateAnalysis(body, state, found);
      const day = `${DEMO_CLEANER_ID}:${timestamp().slice(0, 10)}`;
      if ((state.analysis_daily[day] ?? 0) >= 15) fail('LIMIT_REACHED', found.receipt);
      const token = newId();
      found.receipt.state = 'analyzing';
      found.receipt.analysis_current = false;
      found.receipt.analysis_attempts += 1;
      found.receipt.updated_at = timestamp();
      found.attempt_token = token;
      found.analysis_key = key;
      found.draft = { ...room(body), note: body.note.trim() || null };
      state.analysis_daily[day] = (state.analysis_daily[day] ?? 0) + 1;
      state.counters.analyses += 1;
      return { token, exhausted: null };
    });
    if (begun.exhausted) fail('LIMIT_REACHED', begun.exhausted);
    let unavailable = scenario === 'ai_unavailable';
    try { await options.beforeAnalysisCommit?.(); } catch { unavailable = true; }
    // No engine, transport, or AI is called: this asynchronous boundary exercises lost authorization.
    const outcome = await transaction((state) => {
      const found = request(state, body.request_id);
      if (found.attempt_token !== begun.token || found.receipt.state !== 'analyzing') return { code: 'WRONG_STATE' as ErrorCode, receipt: found.receipt, response: null };
      try { authorize(); } catch {
        found.receipt.state = 'revoked'; found.receipt.updated_at = timestamp(); found.attempt_token = null;
        return { code: 'JOB_NOT_ACTIVE' as ErrorCode, receipt: found.receipt, response: null };
      }
      found.attempt_token = null;
      found.receipt.updated_at = timestamp();
      if (unavailable) {
        found.receipt.state = found.receipt.analysis_attempts >= 2 ? 'failed' : 'open';
        return { code: 'AI_UNAVAILABLE' as ErrorCode, receipt: found.receipt, response: null };
      }
      found.receipt.state = 'analyzed';
      found.receipt.analysis_current = true;
      found.analysis = cleanerView(SAMPLE);
      found.original = structuredClone(ORIGINAL_SAMPLE);
      found.analyzed_at = timestamp();
      state.counters.sample_runs += 1;
      return { code: null, receipt: found.receipt, response: { receipt: found.receipt, analysis: cleanerView(found.analysis), open_issues: publicIssues(state) } };
    });
    if (outcome.code) fail(outcome.code, outcome.receipt);
    return outcome.response!;
  }
  async function dispatch(body: ApiBody): Promise<ResponseMap[Action]> {
    online();
    if (!body || typeof body !== 'object' || !['context', 'open_issues', 'start', 'add_media', 'remove_media', 'analyze', 'status', 'receipts', 'submit', 'discard'].includes(body.action)) fail('INVALID_REQUEST');
    if (body.action === 'context' || body.action === 'open_issues' || body.action === 'start' || body.action === 'receipts') job(body.job_id);
    if (body.action !== 'context' && body.action !== 'open_issues' && body.action !== 'receipts') uuid(body.request_id);
    if ('job_id' in body && body.job_id != null) job(body.job_id);
    if (body.action === 'analyze') return analyze(body);
    const outcome = await transaction((state) => {
      if (body.action === 'context') {
        const current = authorize(false, true);
        return { response: { home: { name: 'Seton Social', locked: true as const }, job: { id: DEMO_JOB_ID, date: '2026-12-05', status: current.jobStatus }, rooms: structuredClone(ROOMS), sections: structuredClone(SECTIONS), limits: { ...LIMITS }, practice: current.isTest || current.externalSource === 'seed' }, timeout: false };
      }
      if (body.action === 'open_issues') { authorize(); return { response: { issues: publicIssues(state) }, timeout: false }; }
      if (body.action === 'receipts') {
        authorize(true);
        return { response: { receipts: Object.values(state.requests).filter((item) => item.cleaner_id === DEMO_CLEANER_ID && item.receipt.job_id === DEMO_JOB_ID).map((item) => item.receipt).sort((a, b) => b.created_at.localeCompare(a.created_at)) }, timeout: false };
      }
      if (body.action === 'start') {
        authorize();
        const existing = state.requests[body.request_id];
        if (existing) return { response: { receipt: request(state, body.request_id).receipt }, timeout: false };
        const receipt = newReceipt(body.request_id);
        state.requests[body.request_id] = { cleaner_id: DEMO_CLEANER_ID, receipt, analysis: null, original: null, analyzed_at: null, analysis_key: null, attempt_token: null, timeout_delivered: false };
        return { response: { receipt }, timeout: false };
      }
      if (body.action === 'submit') authorize();
      else authorize(body.action === 'status' || body.action === 'discard');
      const found = request(state, body.request_id);
      if (body.action === 'status') return { response: { receipt: found.receipt, analysis: ['analyzed', 'submitted'].includes(found.receipt.state) && found.analysis ? cleanerView(found.analysis) : null, final: found.final ?? null, draft: found.draft! }, timeout: false };
      if (body.action === 'discard') {
        if (found.receipt.state === 'submitted') fail('WRONG_STATE', found.receipt);
        if (found.receipt.state !== 'discarded') { found.receipt.state = 'discarded'; found.receipt.updated_at = timestamp(); found.attempt_token = null; }
        return { response: { receipt: found.receipt }, timeout: false };
      }
      if (body.action === 'add_media') {
        stateIs(found, ['open', 'analyzed']);
        uuid(body.capture_id); mediaType(body.kind, body.content_type, body.size_bytes);
        if (typeof body.device_time !== 'string' || !Number.isFinite(Date.parse(body.device_time))) fail('INVALID_REQUEST');
        const media = ownedMedia(state, body.capture_id, body.request_id);
        const meta = media.metadata;
        if (meta.kind !== body.kind || meta.content_type !== body.content_type || meta.size_bytes !== body.size_bytes || meta.device_time !== body.device_time) fail('MEDIA_NOT_READY', found.receipt);
        checkStaged(media);
        if (!found.receipt.media.some((item) => item.capture_id === body.capture_id)) {
          checkCounts(found.receipt.media, body.kind);
          found.receipt.media.push({ capture_id: body.capture_id, kind: body.kind });
          found.receipt.state = 'open'; found.receipt.analysis_current = false; found.analysis_key = null;
          found.receipt.updated_at = timestamp();
        }
        meta.status = 'registered'; meta.error = '';
        return { response: { receipt: found.receipt }, timeout: false };
      }
      if (body.action === 'remove_media') {
        stateIs(found, ['open', 'analyzed']); uuid(body.capture_id);
        const media = state.media[body.capture_id];
        if (media && media.metadata.request_id !== body.request_id) fail('MEDIA_NOT_READY');
        const count = found.receipt.media.length;
        found.receipt.media = found.receipt.media.filter((item) => item.capture_id !== body.capture_id);
        if (count !== found.receipt.media.length) { found.receipt.state = 'open'; found.receipt.analysis_current = false; found.analysis_key = null; found.receipt.updated_at = timestamp(); }
        delete state.media[body.capture_id];
        return { response: { receipt: found.receipt }, timeout: false };
      }
      if (body.action === 'submit') {
        // The receipt and all simulated writes share this store's transaction and lock.
        if (found.receipt.state === 'submitted') return { response: { receipt: found.receipt }, timeout: false };
        stateIs(found, ['analyzed', 'failed']); validateFinal(body, found.receipt.state === 'failed');
        if (found.receipt.state === 'analyzed' && !found.receipt.analysis_current) fail('WRONG_STATE', found.receipt);
        if (Object.values(state.requests).filter((item) => item.receipt.job_id === DEMO_JOB_ID && item.cleaner_id === DEMO_CLEANER_ID && item.receipt.state === 'submitted').length >= 5) fail('LIMIT_REACHED', found.receipt);
        const attached = body.attach_to_issue_id ? state.issues.find((issue) => issue.issue_id === body.attach_to_issue_id && issue.open && issue.job_id === DEMO_JOB_ID && scenario !== 'issue_closed') : null;
        if (body.attach_to_issue_id && !attached) fail('ISSUE_NOT_OPEN', found.receipt);
        for (const media of found.receipt.media) checkStaged(ownedMedia(state, media.capture_id, body.request_id));
        const time = timestamp();
        const assessmentId = found.receipt.state === 'failed' ? null : newId();
        const issueId = attached?.issue_id ?? newId();
        // The implemented RPC inherits the analyzed section when a final correction omits/nulls it.
        const correctedLocation = body.final.job_section_id || body.final.room_id || body.final.room_label?.trim() ? room({ ...body.final, job_section_id: body.final.job_section_id || found.draft?.job_section_id }) : found.draft!;
        const final: FinalFinding = { title: body.final.title, description: body.final.description, category: body.final.category, urgency: body.final.urgency, job_section_id: correctedLocation.job_section_id, room_id: correctedLocation.room_id, room_label: correctedLocation.room_label };
        if (assessmentId) state.assessments.push({ id: assessmentId, request_id: body.request_id, home_id: HOME_ID, room_id: final.room_id || null, original: structuredClone(found.original), correction: { final, cleaner_disagrees: body.cleaner_disagrees, cleaner_note: body.cleaner_note }, source: { app: 'tenouttaten', job_id: DEMO_JOB_ID, cleaner_id: DEMO_CLEANER_ID, request_id: body.request_id, room_label: final.room_label || null, analyzed_at: found.analyzed_at, submitted_at: time, engine_models: found.original ? ['fixed-local-sample-no-ai'] : [] } });
        for (const item of found.receipt.media) {
          const media = ownedMedia(state, item.capture_id, body.request_id);
          state.captures.push({ capture_id: item.capture_id, request_id: body.request_id, home_id: HOME_ID, room_id: final.room_id || null, created_by: DEMO_CLEANER_ID, device_time: media.metadata.device_time, created_at: time, path: media.staged!.path, walkthrough_id: null });
        }
        if (!attached) state.issues.push({ issue_id: issueId, job_id: DEMO_JOB_ID, job_section_id: final.job_section_id || null, room_id: final.room_id || null, room: SECTIONS.find(section => section.job_section_id === final.job_section_id)?.title ?? ROOMS.find((candidate) => candidate.id === final.room_id)?.name ?? final.room_label ?? null, category: final.category, urgency: final.urgency, title: final.title, created_at: time, from: 'analyzer', open: true });
        if (assessmentId) state.evidence.push({ issue_id: issueId, observation_id: assessmentId, added_by: DEMO_CLEANER_ID, added_at: time });
        state.counters.assessments += assessmentId ? 1 : 0; state.counters.issues += attached ? 0 : 1; state.counters.evidence += assessmentId ? 1 : 0; state.counters.notifications += 1; state.counters.captures += found.receipt.media.length;
        found.draft = { ...correctedLocation, note: found.draft?.note ?? null };
        found.final = { ...final, cleaner_disagrees: body.cleaner_disagrees, cleaner_note: body.cleaner_note };
        found.receipt.state = 'submitted'; found.receipt.analysis_current = false; found.receipt.assessment_id = assessmentId; found.receipt.issue_id = issueId; found.receipt.attached_to_existing = !!attached; found.receipt.submitted_at = time; found.receipt.updated_at = time;
        const timeout = scenario === 'timeout_after_submit' && !found.timeout_delivered;
        if (timeout) found.timeout_delivered = true;
        return { response: { receipt: found.receipt }, timeout };
      }
      return fail('INVALID_REQUEST');
    });
    if (outcome.timeout) throw new AnalyzerConnectivityError('Simulated timeout after the submission committed. Check status with this same request ID; do not create a new request.');
    return outcome.response;
  }
  const client: LocalAnalyzerClient = {
    mode: ANALYZER_MODE, jobId: DEMO_JOB_ID, cleanerId: DEMO_CLEANER_ID,
    async call<A extends Action>(body: BodyMap[A]): Promise<ResponseMap[A]> { return await dispatch(body) as ResponseMap[A]; },
    loadDraft() {
      return transaction((state) => {
        const draft = state.draft;
        if (draft && (draft.job_id !== DEMO_JOB_ID || draft.cleaner_id !== DEMO_CLEANER_ID || draft.version !== 2 || draft.mode !== ANALYZER_MODE)) throw new LocalPersistenceError('The saved draft belongs to a different identity or job. It was not loaded.');
        return draft;
      });
    },
    saveDraft(draft: AnalyzerDraft) {
      return transaction((state) => {
        if (!draft || draft.version !== 2 || draft.mode !== ANALYZER_MODE || draft.job_id !== DEMO_JOB_ID || draft.cleaner_id !== DEMO_CLEANER_ID) fail('INVALID_REQUEST', null, 'A local draft must belong to this demo job and cleaner.');
        if (!Number.isSafeInteger(draft.revision) || draft.revision !== (state.draft?.revision ?? 0)) throw new DraftRevisionError();
        if (state.draft && (state.draft.job_id !== DEMO_JOB_ID || state.draft.cleaner_id !== DEMO_CLEANER_ID)) throw new LocalPersistenceError('The stored draft has a different identity. Nothing was overwritten.');
        if (draft.request_id !== null) uuid(draft.request_id);
        if (!['home', 'capture', 'review', 'receipt'].includes(draft.step) || typeof draft.home_confirmed !== 'boolean' || typeof draft.cleaner_disagrees !== 'boolean' || typeof draft.recovery_required !== 'boolean') fail('INVALID_REQUEST');
        text(draft.note, 3000); text(draft.cleaner_note, 1000); room(draft);
        if (draft.receipt && (draft.receipt.request_id !== draft.request_id || draft.receipt.job_id !== DEMO_JOB_ID)) fail('INVALID_REQUEST');
        if (draft.pending_action && (('job_id' in draft.pending_action && draft.pending_action.job_id !== DEMO_JOB_ID) || ('request_id' in draft.pending_action && draft.pending_action.request_id !== draft.request_id))) fail('INVALID_REQUEST');
        state.draft = { ...structuredClone(draft), revision: draft.revision + 1, saved_at: timestamp() };
        return state.draft;
      });
    },
    storeMedia(requestId, file, kind) {
      return transaction((state) => {
        authorize(); const found = request(state, requestId); stateIs(found, ['open', 'analyzed']);
        if (!(file instanceof Blob)) fail('INVALID_REQUEST');
        mediaType(kind, file.type, file.size);
        checkCounts(Object.values(state.media).filter((item) => item.metadata.request_id === requestId).map((item) => item.metadata), kind);
        const captureId = newId(); uuid(captureId);
        if (state.media[captureId]) fail('INVALID_REQUEST');
        const metadata: LocalMedia = { capture_id: captureId, request_id: requestId, kind, name: (file.name || `${kind}-${captureId}`).slice(0, 255), content_type: file.type, size_bytes: file.size, device_time: timestamp(), status: 'local', error: '' };
        state.media[captureId] = { metadata, blob: file, staged: null };
        return metadata;
      });
    },
    listLocalMedia(requestId) { return transaction((state) => { request(state, requestId); return Object.values(state.media).filter((item) => item.metadata.request_id === requestId).map((item) => item.metadata); }); },
    readLocalBlob(captureId) { return transaction((state) => { uuid(captureId); return state.media[captureId] ? ownedMedia(state, captureId).blob : null; }); },
    async stageUpload(requestId, captureId) {
      online();
      await transaction((state) => {
        try { authorize(); } catch (error) {
          if (error instanceof AnalyzerApiError && error.body.error.code === 'PRACTICE_ONLY') throw error;
          fail('UPLOAD_REFUSED');
        }
        if (scenario === 'upload_refused') fail('UPLOAD_REFUSED');
        const found = request(state, requestId); stateIs(found, ['open', 'analyzed']);
        const media = ownedMedia(state, captureId, requestId);
        const meta = media.metadata; mediaType(meta.kind, meta.content_type, meta.size_bytes);
        if (media.blob.size !== meta.size_bytes || media.blob.type !== meta.content_type) fail('MEDIA_NOT_READY');
        media.staged = { path: pathFor(requestId, captureId, meta.kind, meta.content_type), size_bytes: media.blob.size, content_type: media.blob.type, blob: media.blob };
        meta.status = found.receipt.media.some((item) => item.capture_id === captureId) ? 'registered' : 'staged'; meta.error = '';
      });
    },
    async updateLocalMedia(media) {
      await transaction((state) => {
        const stored = ownedMedia(state, media.capture_id, media.request_id);
        const found = request(state, media.request_id);
        stateIs(found, ['open', 'analyzed']);
        for (const key of ['kind', 'name', 'content_type', 'size_bytes', 'device_time'] as const) if (stored.metadata[key] !== media[key]) fail('INVALID_REQUEST');
        text(media.error, 1000);
        if (!['local', 'staged', 'registered', 'error'].includes(media.status)) fail('INVALID_REQUEST');
        if (media.status === 'staged' && !stored.staged) fail('MEDIA_NOT_READY');
        if (media.status === 'registered' && !found.receipt.media.some((item) => item.capture_id === media.capture_id)) fail('MEDIA_NOT_READY');
        stored.metadata.status = found.receipt.media.some((item) => item.capture_id === media.capture_id) ? 'registered' : stored.staged ? (media.status === 'error' ? 'error' : 'staged') : media.status === 'error' ? 'error' : 'local';
        stored.metadata.error = media.error;
      });
    },
    async removeLocalMedia(captureId) {
      await transaction((state) => {
        uuid(captureId); const media = state.media[captureId]; if (!media) return;
        const found = request(state, media.metadata.request_id);
        if (found.receipt.state === 'submitted') fail('WRONG_STATE', found.receipt);
        if (found.receipt.state === 'analyzing') fail('IN_PROGRESS', found.receipt);
        if (found.receipt.media.some(item => item.capture_id === captureId)) { found.receipt.state = 'open'; found.receipt.analysis_current = false; found.analysis_key = null; }
        found.receipt.media = found.receipt.media.filter((item) => item.capture_id !== captureId);
        found.receipt.updated_at = timestamp(); delete state.media[captureId];
      });
    },
    async reconcileReceiptMedia(receipt, removedCaptureId) {
      uuid(receipt.request_id);
      if (receipt.job_id !== DEMO_JOB_ID) fail('NOT_YOUR_JOB');
      if (removedCaptureId) uuid(removedCaptureId);
      return transaction(state => {
        request(state, receipt.request_id);
        for (const [captureId, item] of Object.entries(state.media)) {
          const meta = item.metadata;
          if (meta.request_id !== receipt.request_id) continue;
          const confirmed = receipt.media.find(value => value.capture_id === captureId);
          if (confirmed) {
            if (confirmed.kind !== meta.kind) fail('MEDIA_NOT_READY', receipt);
            if (meta.upload_prepared !== false && item.staged && item.blob instanceof Blob) { meta.status = 'registered'; meta.error = ''; }
            continue;
          }
          if (captureId === removedCaptureId || !['open', 'analyzed'].includes(receipt.state) || meta.status !== 'registered' || meta.upload_prepared === false || !(item.blob instanceof Blob)) continue;
          const capture = newId(); uuid(capture);
          if (capture === captureId || state.media[capture] || receipt.media.some(value => value.capture_id === capture)) fail('INVALID_REQUEST', receipt);
          item.metadata = { ...meta, capture_id: capture, previous_capture_id: captureId, status: 'local', error: '' };
          item.staged = null;
          state.media[capture] = item; delete state.media[captureId];
          rekeyPendingCapture(state.draft, receipt.request_id, captureId, capture);
        }
        return Object.values(state.media).filter(item => item.metadata.request_id === receipt.request_id).map(item => item.metadata);
      });
    },
    setScenario(value) { if (!SCENARIOS.includes(value)) fail('INVALID_REQUEST'); scenario = value; },
  };
  options.inspect?.(() => transaction((state) => structuredClone(state)));
  return client;
}
let singleton: LocalAnalyzerClient | undefined;
export function getLocalAnalyzerClient(): LocalAnalyzerClient { return singleton ??= createLocalAnalyzerClient(); }
