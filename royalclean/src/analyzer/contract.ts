// V2's specified fields are preserved. Unspecified wire envelopes, limits keys and
// video-frame shape are LOCAL assumptions pending Claude; no production transport exists.
export const ANALYZER_MODE = 'local-simulation' as const;
export const DEMO_JOB_ID = '00000000-0000-4000-8000-000000000101';
export const DEMO_CLEANER_ID = '00000000-0000-4000-8000-000000000102';
export type RequestState = 'open' | 'analyzing' | 'analyzed' | 'submitted' | 'discarded' | 'revoked' | 'failed';
export type MediaKind = 'photo' | 'video' | 'voice';
export type IssueCategory = 'maintenance' | 'appliance' | 'safety' | 'broken_damaged';
export type IssueUrgency = 'low' | 'needs_attention' | 'before_next_guest' | 'critical';
export type EngineUrgency = 'low' | 'moderate' | 'high' | 'immediate';
export interface Receipt {
  request_id: string; job_id: string; state: RequestState;
  media: { capture_id: string; kind: MediaKind }[];
  analysis_attempts: number; assessment_id: string | null; issue_id: string | null;
  attached_to_existing: boolean; created_at: string; updated_at: string; submitted_at: string | null;
}
export interface CleanerAnalysis {
  summary: string; component: string; visible_condition: string; urgency: EngineUrgency;
  urgency_reason: string; safety_now: string[]; questions: string[];
  cleaner_guidance: { safe_steps: string[]; do_not: string[]; guest_ready: string };
}
export interface OpenIssue {
  issue_id: string; room: string; category: IssueCategory; urgency: IssueUrgency;
  title: string; created_at: string; from: 'analyzer' | 'report';
}
export interface Context {
  home: { name: string; locked: true };
  job: { id: string; date: string; status: string };
  rooms: { id: string; name: string; floor: string }[];
  // Local names only; V2 does not define the limits JSON object's keys or MB units.
  limits: { photo_bytes: number; video_bytes: number; voice_bytes: number; visual_count: number; voice_count: number; analyses: number };
  practice: boolean;
}
export interface FinalFinding {
  room_id?: string | null; room_label?: string | null; title: string; description: string;
  category: IssueCategory; urgency: IssueUrgency;
}
export type ErrorCode = 'INVALID_REQUEST' | 'SIGN_IN' | 'NOT_A_CLEANER' | 'NOT_YOUR_JOB' | 'JOB_NOT_ACTIVE' | 'UPLOAD_REFUSED' | 'PRACTICE_ONLY' | 'REQUEST_NOT_FOUND' | 'HOME_NOT_LINKED' | 'IN_PROGRESS' | 'WRONG_STATE' | 'ISSUE_NOT_OPEN' | 'MEDIA_TOO_LARGE' | 'MEDIA_TYPE' | 'MEDIA_NOT_READY' | 'LIMIT_REACHED' | 'AI_UNAVAILABLE' | 'ANALYZER_OFF';
export interface ApiErrorBody { error: { code: ErrorCode; message: string; retry_after_seconds: number | null; receipt: Receipt | null } }
export class AnalyzerApiError extends Error {
  constructor(public status: number, public body: ApiErrorBody) { super(body.error.message); this.name = 'AnalyzerApiError'; }
}
export interface BodyMap {
  context: { action: 'context'; job_id: string };
  open_issues: { action: 'open_issues'; job_id: string };
  start: { action: 'start'; job_id: string; request_id: string };
  add_media: { action: 'add_media'; request_id: string; capture_id: string; kind: MediaKind; content_type: string; size_bytes: number; device_time: string };
  remove_media: { action: 'remove_media'; request_id: string; capture_id: string };
  analyze: { action: 'analyze'; request_id: string; room_id?: string | null; room_label?: string | null; note: string; frames?: { capture_id: string; jpegs: string[] }[]; voice_capture_id?: string | null };
  status: { action: 'status'; request_id: string };
  receipts: { action: 'receipts'; job_id: string };
  submit: { action: 'submit'; request_id: string; final: FinalFinding; attach_to_issue_id: string | null; cleaner_disagrees: boolean; cleaner_note: string };
  discard: { action: 'discard'; request_id: string };
}
export interface ResponseMap {
  context: Context;
  open_issues: { open_issues: OpenIssue[] };
  start: { receipt: Receipt };
  add_media: { receipt: Receipt };
  remove_media: { receipt: Receipt };
  analyze: { receipt: Receipt; analysis: CleanerAnalysis; open_issues: OpenIssue[]; practice?: boolean };
  status: { receipt: Receipt; analysis?: CleanerAnalysis };
  receipts: { receipts: Receipt[] };
  submit: { receipt: Receipt };
  discard: { receipt: Receipt };
}
export type Action = keyof BodyMap;
export type ApiBody = BodyMap[Action];
export type DemoScenario = 'normal' | 'offline' | 'ai_unavailable' | 'timeout_after_submit' | 'home_not_linked' | 'job_closed' | 'sign_in' | 'upload_refused' | 'issue_closed' | 'analyzer_off' | 'not_a_cleaner' | 'not_your_job';
export interface LocalMedia {
  capture_id: string; request_id: string; kind: MediaKind; name: string; content_type: string;
  size_bytes: number; device_time: string; status: 'local' | 'staged' | 'registered' | 'error'; error: string;
}
export interface AnalyzerDraft {
  version: 2; mode: typeof ANALYZER_MODE; job_id: string; cleaner_id: string; revision: number;
  request_id: string | null; step: 'home' | 'capture' | 'review' | 'receipt'; home_confirmed: boolean;
  room_id: string; room_label: string; note: string; final: FinalFinding;
  attach_to_issue_id: string | null; cleaner_disagrees: boolean; cleaner_note: string;
  receipt: Receipt | null; analysis: CleanerAnalysis | null;
  pending_action: ApiBody | null; recovery_required: boolean; saved_at: string;
}
/** Device-only demo adapter. Never replace it with a production fallback or env flag. */
export interface LocalAnalyzerClient {
  readonly mode: typeof ANALYZER_MODE; readonly jobId: string; readonly cleanerId: string;
  call<A extends Action>(body: BodyMap[A]): Promise<ResponseMap[A]>;
  loadDraft(): Promise<AnalyzerDraft | null>;
  saveDraft(draft: AnalyzerDraft): Promise<AnalyzerDraft>;
  storeMedia(requestId: string, file: Blob & { name?: string }, kind: MediaKind): Promise<LocalMedia>;
  listLocalMedia(requestId: string): Promise<LocalMedia[]>;
  readLocalBlob(captureId: string): Promise<Blob | null>;
  stageUpload(requestId: string, captureId: string): Promise<void>;
  updateLocalMedia(media: LocalMedia): Promise<void>;
  removeLocalMedia(captureId: string): Promise<void>;
  setScenario(scenario: DemoScenario): void;
}
export function emptyDraft(): AnalyzerDraft {
  return { version: 2, mode: ANALYZER_MODE, job_id: DEMO_JOB_ID, cleaner_id: DEMO_CLEANER_ID,
    revision: 0, request_id: null, step: 'home', home_confirmed: false, room_id: '', room_label: '', note: '',
    final: { title: '', description: '', category: 'maintenance', urgency: 'needs_attention' },
    attach_to_issue_id: null, cleaner_disagrees: false, cleaner_note: '', receipt: null, analysis: null,
    pending_action: null, recovery_required: false, saved_at: '' };
}
export const issueUrgency = (urgency: EngineUrgency): IssueUrgency => ({ low: 'low', moderate: 'needs_attention', high: 'before_next_guest', immediate: 'critical' } as const)[urgency];
