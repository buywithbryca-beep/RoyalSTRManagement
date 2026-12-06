import { AnalyzerApiError } from './contract';
import type { Action, ApiBody, ApiErrorBody, BodyMap, CleanerAnalysis, Context, ErrorCode, FinalFinding, MediaKind, OpenIssue, Receipt, ResponseMap, ServerDraft } from './contract';

// Historical V21 export family; all schemas below implement final contract V2.3.
export const MIB = 1024 * 1024;
export const MAX_FRAME_BASE64 = 2_000_000;
export const MAX_FRAMES_TOTAL_BASE64 = 12_000_000;
export const V21_LIMITS = { photo_bytes: 15 * MIB, video_bytes: 50 * MIB, voice_bytes: 10 * MIB, visual_count: 6, voice_count: 1, analyses: 2 } as const;
export interface WireCleanerAnalysisV21 extends Omit<CleanerAnalysis, 'safety_now' | 'cleaner_guidance'> {
  condition: string; retake: string;
  safety_now: string;
  cleaner_guidance: { safe_steps: string[]; do_not: string[]; guest_ready: 'yes' | 'no' | 'unsure' };
}
export interface WireOpenIssueV21 extends Omit<OpenIssue, 'room'> { room: string | null }
export type WireFinalV21 = FinalFinding & { cleaner_disagrees?: boolean; cleaner_note?: string };
export interface WireContextV21 {
  practice: false; home: Context['home']; job: Context['job']; rooms: Context['rooms']; sections: Context['sections'];
  limits: { max_media: number; max_voice: number; max_mb: { photo: number; video: number; voice: number }; left_this_job: number; left_today: number };
}
export type WireBodyV21 =
  | BodyMap['context'] | BodyMap['open_issues'] | BodyMap['start'] | BodyMap['remove_media'] | BodyMap['status'] | BodyMap['receipts'] | BodyMap['discard'] | BodyMap['submit']
  | Omit<BodyMap['add_media'], 'size_bytes'>
  | (Omit<BodyMap['analyze'], 'frames' | 'voice_capture_id'> & { job_id: string; frames?: Record<string, string[]> });

export function adapterError(code: ErrorCode, status: number, message: string, receipt: Receipt | null = null): AnalyzerApiError {
  return new AnalyzerApiError(status, { error: { code, message, receipt, retry_after_seconds: null } });
}
function malformed(message: string): never { throw adapterError('SERVER', 502, `Invalid sandbox gateway response: ${message}. Check status with the same request ID.`); }
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return malformed('expected an object');
  return value as Record<string, unknown>;
}
function string(value: unknown): string { if (typeof value !== 'string') return malformed('expected text'); return value; }
function nullableString(value: unknown): string | null { return value === null ? null : string(value); }
function boolean(value: unknown): boolean { if (typeof value !== 'boolean') return malformed('expected a boolean'); return value; }
function number(value: unknown): number { if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return malformed('expected a nonnegative number'); return value; }
function array(value: unknown): unknown[] { if (!Array.isArray(value)) return malformed('expected a list'); return value; }
function strings(value: unknown): string[] { return array(value).map(string); }
function oneOf<T extends string>(value: unknown, choices: readonly T[]): T {
  if (typeof value !== 'string' || !choices.includes(value as T)) return malformed('unexpected enum');
  return value as T;
}
const STATES = ['open', 'analyzing', 'analyzed', 'submitted', 'discarded', 'revoked', 'failed'] as const;
const KINDS = ['photo', 'video', 'voice'] as const;
const CATEGORIES = ['maintenance', 'appliance', 'safety', 'broken_damaged'] as const;
const URGENCIES = ['low', 'needs_attention', 'before_next_guest', 'critical'] as const;

export function normalizeReceiptV21(value: unknown, jobId?: string): Receipt {
  const r = record(value);
  const receipt: Receipt = {
    request_id: string(r.request_id), job_id: string(r.job_id), state: oneOf(r.state, STATES),
    media: array(r.media).map(item => { const m = record(item); return { capture_id: string(m.capture_id), kind: oneOf(m.kind, KINDS) as MediaKind }; }),
    analysis_current: boolean(r.analysis_current), analysis_attempts: number(r.analysis_attempts),
    assessment_id: nullableString(r.assessment_id), issue_id: nullableString(r.issue_id), attached_to_existing: boolean(r.attached_to_existing),
    created_at: string(r.created_at), updated_at: string(r.updated_at), submitted_at: nullableString(r.submitted_at),
  };
  if (jobId && receipt.job_id !== jobId) return malformed('receipt belongs to another job');
  return receipt;
}
export function normalizeAnalysisV21(value: unknown): CleanerAnalysis {
  const a = record(value); const g = record(a.cleaner_guidance);
  const safety = string(a.safety_now);
  return {
    condition: string(a.condition), summary: string(a.summary), component: string(a.component), visible_condition: string(a.visible_condition),
    urgency: oneOf(a.urgency, ['low', 'moderate', 'high', 'immediate'] as const), urgency_reason: string(a.urgency_reason),
    safety_now: safety.trim() ? [safety] : [], questions: strings(a.questions), retake: string(a.retake),
    suggested_urgency: oneOf(a.suggested_urgency, URGENCIES),
    cleaner_guidance: { safe_steps: strings(g.safe_steps), do_not: strings(g.do_not), guest_ready: oneOf(g.guest_ready, ['yes', 'no', 'unsure'] as const) },
  };
}
export function normalizeIssuesV21(value: unknown): OpenIssue[] {
  return array(value).map(item => {
    const i = record(item);
    return { issue_id: string(i.issue_id), job_section_id: nullableString(i.job_section_id), room: nullableString(i.room), category: oneOf(i.category, CATEGORIES), urgency: oneOf(i.urgency, URGENCIES), title: string(i.title), created_at: string(i.created_at), from: oneOf(i.from, ['analyzer', 'report'] as const) };
  });
}
export function normalizeFinalV21(value: unknown): WireFinalV21 | null {
  if (value == null) return null;
  const f = record(value);
  return { title: string(f.title), description: f.description == null ? '' : string(f.description), category: oneOf(f.category, CATEGORIES), urgency: oneOf(f.urgency, URGENCIES),
    ...(f.job_section_id == null ? {} : { job_section_id: string(f.job_section_id) }),
    ...(f.room_id == null ? {} : { room_id: string(f.room_id) }), ...(f.room_label == null ? {} : { room_label: string(f.room_label) }),
    ...(typeof f.disagrees === 'boolean' ? { cleaner_disagrees: f.disagrees } : typeof f.cleaner_disagrees === 'boolean' ? { cleaner_disagrees: f.cleaner_disagrees } : {}),
    ...(typeof f.cleaner_note === 'string' ? { cleaner_note: f.cleaner_note } : {}) };
}
/** Preserve real codes/messages/retry intervals/receipts, including future gateway error codes. */
export function parseGatewayErrorV21(status: number, value: unknown, jobId?: string): AnalyzerApiError {
  const envelope = record(value); const error = record(envelope.error);
  const body: ApiErrorBody = { error: { code: string(error.code) as ErrorCode, message: string(error.message),
    retry_after_seconds: error.retry_after_seconds == null ? null : number(error.retry_after_seconds),
    receipt: error.receipt == null ? null : normalizeReceiptV21(error.receipt, jobId) } };
  return new AnalyzerApiError(status, body);
}
export function validateFramesV21(frames: BodyMap['analyze']['frames']): Record<string, string[]> {
  const mapped: Record<string, string[]> = {};
  if (frames != null && (typeof frames !== 'object' || Array.isArray(frames))) throw adapterError('INVALID_REQUEST', 400, 'Video frames must be a capture-ID object map.');
  let total = 0;
  for (const [captureId, jpegs] of Object.entries(frames ?? {})) {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(captureId) || !Array.isArray(jpegs) || !jpegs.length || jpegs.length > 4) {
      throw adapterError('INVALID_REQUEST', 400, 'Each registered video needs one to four JPEG frames.');
    }
    mapped[captureId] = jpegs.map(image => {
      const base64 = typeof image === 'string' ? image.replace(/^data:image\/jpeg;base64,/, '') : '';
      if (base64.length > MAX_FRAME_BASE64) throw adapterError('MEDIA_TOO_LARGE', 413, 'A video frame exceeds 2,000,000 base64 characters.');
      total += base64.length;
      if (total > MAX_FRAMES_TOTAL_BASE64) throw adapterError('MEDIA_TOO_LARGE', 413, 'Video frames exceed 12,000,000 base64 characters in total.');
      if (!base64.startsWith('/9j/') || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64) || base64.length % 4 !== 0) throw adapterError('INVALID_REQUEST', 400, 'Video frames must be base64 JPEG images.');
      return base64;
    });
  }
  return mapped;
}
/** Section is authoritative: only a selected room in a multi-room section is sent. */
export function sectionLocationV23(value: { job_section_id?: string | null; room_id?: string | null; room_label?: string | null }, sections?: Context['sections']): Pick<FinalFinding, 'job_section_id' | 'room_id' | 'room_label'> {
  if (value.job_section_id && sections) {
    const section = sections.find(item => item.job_section_id === value.job_section_id);
    if (!section) throw adapterError('INVALID_REQUEST', 400, 'Choose a checklist section belonging to this clean.');
    if (section.rooms.length <= 1) return { job_section_id: value.job_section_id };
    if (value.room_id) {
      if (!section.rooms.some(item => item.id === value.room_id)) throw adapterError('INVALID_REQUEST', 400, 'Choose a physical room within this checklist section.');
      return { job_section_id: value.job_section_id, room_id: value.room_id };
    }
    return { job_section_id: value.job_section_id, ...(value.room_label ? { room_label: value.room_label } : {}) };
  }
  return { ...(value.job_section_id ? { job_section_id: value.job_section_id } : {}),
    ...(value.room_id ? { room_id: value.room_id } : value.room_label ? { room_label: value.room_label } : {}) };
}
/** Whitelist every outbound field: no UI byte size, explicit voice, home or identity assertion crosses the wire. */
export function toWireBodyV21(body: ApiBody, jobId: string, sections?: Context['sections']): WireBodyV21 {
  switch (body.action) {
    case 'context': case 'open_issues': case 'receipts': return { action: body.action, job_id: body.job_id };
    case 'start': return { action: body.action, job_id: body.job_id, request_id: body.request_id };
    case 'status': case 'discard': return { action: body.action, request_id: body.request_id };
    case 'add_media': return { action: body.action, request_id: body.request_id, capture_id: body.capture_id, kind: body.kind, content_type: body.content_type, device_time: body.device_time };
    case 'remove_media': return { action: body.action, request_id: body.request_id, capture_id: body.capture_id };
    case 'analyze': {
      const frames = validateFramesV21(body.frames);
      return { action: body.action, request_id: body.request_id, job_id: jobId, note: body.note,
        ...sectionLocationV23(body, sections),
        ...(Object.keys(frames).length ? { frames } : {}) };
    }
    case 'submit': return { action: body.action, request_id: body.request_id,
      final: { title: body.final.title, description: body.final.description, category: body.final.category, urgency: body.final.urgency,
        ...sectionLocationV23(body.final, sections) },
      attach_to_issue_id: body.attach_to_issue_id, cleaner_disagrees: body.cleaner_disagrees, cleaner_note: body.cleaner_note };
  }
}
export function normalizeResponseV21<A extends Action>(body: BodyMap[A], value: unknown, jobId: string): ResponseMap[A] {
  const r = record(value);
  if (r.error) throw parseGatewayErrorV21(400, r, jobId);
  // Real practice envelopes have no home, job or receipt. Never manufacture server records to fill UI types.
  if (r.practice === true) {
    if (body.action === 'context') return { practice: true } as ResponseMap[A];
    if (body.action === 'analyze') return { practice: true, analysis: normalizeAnalysisV21(r.analysis) } as ResponseMap[A];
    return malformed('unexpected practice envelope');
  }
  if (body.action === 'context') {
    const h = record(r.home), j = record(r.job), l = record(r.limits), mb = record(l.max_mb);
    if (string(j.id) !== jobId || h.locked !== true || r.practice !== false) return malformed('invalid locked context');
    const normalizeRoom = (item: unknown): Context['rooms'][number] => { const room = record(item); return { id: string(room.id), name: string(room.name), floor: room.floor == null ? '' : string(room.floor) }; };
    const context: Context = { practice: false, home: { name: string(h.name), locked: true }, job: { id: string(j.id), date: string(j.date), status: string(j.status) },
      rooms: array(r.rooms).map(normalizeRoom),
      sections: array(r.sections).map(item => { const section = record(item); return { job_section_id: string(section.job_section_id), title: string(section.title), rooms: array(section.rooms).map(normalizeRoom) }; }),
      limits: { photo_bytes: number(mb.photo) * MIB, video_bytes: number(mb.video) * MIB, voice_bytes: number(mb.voice) * MIB, visual_count: number(l.max_media), voice_count: number(l.max_voice), analyses: 2 } };
    return context as ResponseMap[A];
  }
  if (body.action === 'open_issues') return { issues: normalizeIssuesV21(r.issues) } as ResponseMap[A];
  if (body.action === 'receipts') return { receipts: array(r.receipts).map(item => normalizeReceiptV21(item, jobId)) } as ResponseMap[A];
  const receipt = normalizeReceiptV21(r.receipt, jobId);
  if ('request_id' in body && receipt.request_id !== body.request_id) return malformed('receipt belongs to another request');
  if (body.action === 'analyze') return { receipt, analysis: normalizeAnalysisV21(r.analysis), open_issues: normalizeIssuesV21(r.open_issues) } as ResponseMap[A];
  if (body.action === 'status') {
    const d = record(r.draft);
    const draft: ServerDraft = { job_section_id: nullableString(d.job_section_id), room_id: nullableString(d.room_id), room_label: nullableString(d.room_label), note: nullableString(d.note) };
    return { receipt, analysis: r.analysis == null ? null : normalizeAnalysisV21(r.analysis), final: normalizeFinalV21(r.final), draft } as ResponseMap[A];
  }
  return { receipt } as ResponseMap[A];
}
