import type { InternalSession, InternalTransport, RemoteResult } from './internalClient';
import type { ManagerAdapter, ManagerAnalyzerReport, ManagerJob, ManagerResult, ManagerReview, ManagerSnapshot } from '../manager/model';
import type { MediaRecord } from '../services/practiceMedia';
import { createOpsGraph, mapOpsSnapshot, opsMediaForJob } from '../manager/opsMapping';
import { OPS_READ_SCHEMA, OPS_UUID, OpsReadError, decodeOpsRows, privatePath, readFailure } from '../manager/opsReadTypes';
import type { OpsMediaPointer, OpsRows, OpsTable } from '../manager/opsReadTypes';

// Shared by the invitation workspace AND the already authenticated OPS admin gateway.
// These records are server reads, held in memory only. They never establish an admin role.
export const INTERNAL_MANAGER_CLOCK_PROVENANCE = 'Internal test server clock · device GPS where recorded, not independently verified physical attendance';
export const INTERNAL_MANAGER_LIMITS = Object.freeze({ rows: 50000, mediaPerJob: 200, fileBytes: 100 * 1024 * 1024, receiptBytes: 10 * 1024 * 1024, totalBytes: 128 * 1024 * 1024, timeoutMs: 90000 });
type Row = Record<string, unknown>;
interface InternalManagerSession { job_id: string; checked_in_at: string | null; checked_out_at: string | null; review_notes: ManagerReview[]; reviewable: boolean; checkin: NonNullable<ManagerJob['recordedAttendance']>['checkin']; checkout: NonNullable<ManagerJob['recordedAttendance']>['checkout'] }
export interface InternalManagerData { rows: OpsRows; sessions: InternalManagerSession[]; reports: ManagerAnalyzerReport[]; media: InternalManagerMediaPointer[]; internalJobIds: ReadonlySet<string>; delegatedJobIds: ReadonlySet<string> }
export type InternalManagerMediaPointer = Omit<OpsMediaPointer, 'bucket'> & { bucket: OpsMediaPointer['bucket'] | 'rs-media'; expectedBytes?: number; kind?: string };
const rowOf = (value: unknown): Row => { if (!value || typeof value !== 'object' || Array.isArray(value)) readFailure('internal manager record'); return value as Row; };
const listOf = (value: unknown): Row[] => { if (!Array.isArray(value) || value.length > INTERNAL_MANAGER_LIMITS.rows) readFailure('internal manager array'); return value.map(rowOf); };
function text(value: unknown, nullable = false): string | null { if (nullable && value === null) return null; if (typeof value !== 'string' || value.length > 32768) readFailure('internal manager text'); return value; }
function uuid(value: unknown): string { if (typeof value !== 'string' || !OPS_UUID.test(value)) readFailure('internal manager identity'); return value; }
function time(value: unknown, nullable = false): string | null { const valueText = text(value, nullable); if (valueText !== null && (!/^\d{4}-\d\d-\d\dT/.test(valueText) || !Number.isFinite(Date.parse(valueText)))) readFailure('internal manager timestamp'); return valueText; }
function optionalId(value: unknown): string | null { return value == null ? null : uuid(value); }
function internalGps(record: Row, kind: 'checkin' | 'checkout', serverTimestamp: string | null): NonNullable<ManagerJob['recordedAttendance']>['checkin'] {
  const latitude = record[`${kind}_lat`] ?? null, longitude = record[`${kind}_lng`] ?? null, accuracy = record[`${kind}_accuracy_m`] ?? null;
  const capturedAt = record[`${kind}_gps_captured_at`] ?? null;
  if (latitude !== null && (typeof latitude !== 'number' || !Number.isFinite(latitude) || Math.abs(latitude) > 90)) readFailure('internal recorded GPS latitude');
  if (longitude !== null && (typeof longitude !== 'number' || !Number.isFinite(longitude) || Math.abs(longitude) > 180)) readFailure('internal recorded GPS longitude');
  if (accuracy !== null && (typeof accuracy !== 'number' || !Number.isFinite(accuracy) || accuracy < 0)) readFailure('internal recorded GPS accuracy');
  if ((latitude === null) !== (longitude === null)) readFailure('internal recorded GPS pair');
  return { serverTimestamp, latitude: latitude as number | null, longitude: longitude as number | null, accuracyMetres: accuracy as number | null, distanceMetres: null, verification: 'not_checked', deviceCapturedAt: time(capturedAt, true) };
}
export function internalManagerResultData<T>(result: RemoteResult<T>): T {
  if (result.error) {
    const status = result.error.status ?? result.error.statusCode;
    throw new OpsReadError(result.error.message || 'The internal manager gateway refused the operation.', status === 401 || status === 403 ? 'auth' : 'storage');
  }
  if (result.data === null || result.data === undefined) readFailure('internal manager response');
  return result.data;
}
/** Full native schema validation plus positive server-returned internal session/job associations. */
export function decodeInternalManagerData(value: unknown, invitation?: InternalSession): InternalManagerData {
  const data = rowOf(value), native = rowOf(data.rows), rows = {} as OpsRows;
  let count = 0;
  for (const table of Object.keys(OPS_READ_SCHEMA) as OpsTable[]) {
    const decoded = decodeOpsRows(table, native[table]); count += decoded.length;
    if (count > INTERNAL_MANAGER_LIMITS.rows) readFailure('internal manager row bound');
    Object.assign(rows, { [table]: decoded });
  }
  if (rows.notifications.length || rows.reservations.length) readFailure('internal manager business scope');
  if (invitation && (rows.properties.length !== 1 || rows.properties[0].id !== invitation.property_id || rows.profiles.length !== 1 || rows.profiles[0].id !== invitation.cleaner_id || !rows.jobs.some(job => job.id === invitation.job_id))) readFailure('internal invitation scope');
  const jobs = new Map(rows.jobs.map(job => [job.id, job]));
  const delegatedJobIds = new Set<string>(), homeByJob = new Map<string, string | null>(), issuedCleanerByJob = new Map<string, string>();
  const sessions = listOf(data.internal_sessions).map((record): InternalManagerSession => {
    const jobId = uuid(record.job_id), job = jobs.get(jobId);
    const delegated = record.launch_kind === 'admin_job';
    if (record.launch_kind !== undefined && record.launch_kind !== 'seton_invite' && !delegated) readFailure('internal launch provenance');
    if (!job || job.external_source !== 'seed' || (!delegated && (!job.cleaner_id || !rows.profiles.some(profile => profile.id === job.cleaner_id && profile.is_test === false && profile.active && profile.role === 'cleaner'))) || (invitation && (delegated || job.property_id !== invitation.property_id || job.cleaner_id !== invitation.cleaner_id))) readFailure('verified internal job association');
    if (delegated) {
      // Marker alone is not enough: require the complete server-associated issuance tuple.
      if (job.external_id !== uuid(record.id) || record.property_id !== job.property_id || record.cleaner_id !== job.cleaner_id) readFailure('admin-issued internal job association');
      uuid(record.link_id); uuid(record.launched_by);
      const issuedCleaner = uuid(record.issued_cleaner_id);
      if (typeof record.scope_active !== 'boolean' || typeof record.reviewable !== 'boolean' || (issuedCleaner !== job.cleaner_id && record.scope_active !== false) || !rows.profiles.some(profile => profile.id === issuedCleaner)) readFailure('admin-issued historical cleaner association');
      issuedCleanerByJob.set(jobId, issuedCleaner);
      if (!Object.hasOwn(record, 'home_id')) readFailure('admin-issued home configuration');
      homeByJob.set(jobId, record.home_id === null ? null : uuid(record.home_id)); delegatedJobIds.add(jobId);
    }
    const start = time(record.checked_in_at, true), end = time(record.checked_out_at, true);
    if (end && (!start || Date.parse(end) < Date.parse(start))) readFailure('internal clock relationship');
    const reviews = listOf(record.review_notes).map((review): ManagerReview => {
      if (!['approve', 'corrections'].includes(String(review.decision))) readFailure('internal review decision');
      return { status: review.decision === 'approve' ? 'approved' : 'changes_requested', note: text(review.note)!, at: time(review.at), localOnly: false };
    });
    return { job_id: jobId, checked_in_at: start, checked_out_at: end, review_notes: reviews, reviewable: !delegated || record.reviewable === true, checkin: internalGps(record, 'checkin', start), checkout: internalGps(record, 'checkout', end) };
  });
  const ids = new Set(sessions.map(record => record.job_id));
  if (ids.size !== sessions.length || ids.size !== jobs.size) readFailure('complete internal session coverage');
  // Only these exact server-associated IDs receive the null-checkin exception.
  // An admin's wholly empty internal projection is merged with ordinary native
  // business rows/settings before full graph validation (e.g. after a reset).
  if (count > 0 || invitation) createOpsGraph(rows, ids, delegatedJobIds);
  const reports = listOf(data.analyzer_reports).map((record): ManagerAnalyzerReport => {
    const jobId = uuid(record.job_id), job = jobs.get(jobId)!;
    if (!ids.has(jobId) || record.cleaner_id !== (issuedCleanerByJob.get(jobId) ?? job.cleaner_id) || record.property_id !== job.property_id || (delegatedJobIds.has(jobId) && record.home_id !== homeByJob.get(jobId))) readFailure('internal analyzer job association');
    const sectionId = optionalId(record.job_section_id);
    if (sectionId && !rows.job_sections.some(section => section.id === sectionId && section.job_id === jobId)) readFailure('internal analyzer section association');
    const state = text(record.state)!;
    if (!['open', 'analyzing', 'analyzed', 'submitted', 'discarded', 'revoked', 'failed'].includes(state)) readFailure('internal analyzer state');
    if (!Number.isSafeInteger(record.analysis_attempts) || Number(record.analysis_attempts) < 0) readFailure('internal analyzer attempts');
    return { id: uuid(record.id), jobId, jobSectionId: sectionId, roomLabel: text(record.room_label, true), note: text(record.note, true), state,
      analysis: record.analysis ?? null, cleanerAnalysis: record.cleaner_view ?? null, final: record.final ?? null,
      model: text(record.analysis_model, true), analyzedAt: time(record.analyzed_at, true), submittedAt: time(record.submitted_at, true),
      createdAt: time(record.created_at)!, updatedAt: time(record.updated_at)!, analysisAttempts: Number(record.analysis_attempts),
      assessmentId: optionalId(record.observation_id), issueId: optionalId(record.issue_id), receipt: record.receipt ?? null, mediaIds: [], assessments: [], captures: [] };
  });
  const requests = new Map(reports.map(report => [report.id, report]));
  if (requests.size !== reports.length) readFailure('duplicate internal analyzer request');
  const captures = listOf(data.captures), assessments = listOf(data.assessments);
  const media = listOf(data.analyzer_media).map((record): InternalManagerMediaPointer => {
    const requestId = uuid(record.request_id), report = requests.get(requestId);
    if (!report) readFailure('internal analyzer media request');
    const captureId = uuid(record.capture_id), kind = text(record.kind)!;
    if (!['photo', 'video', 'voice'].includes(kind) || !Number.isSafeInteger(record.size_bytes) || Number(record.size_bytes) < 1 || Number(record.size_bytes) > INTERNAL_MANAGER_LIMITS.fileBytes) readFailure('internal analyzer media metadata');
    const path = text(record.storage_path)!;
    privatePath(path, 'cleaning');
    const pathParts = path.split('/'), job = jobs.get(report.jobId)!;
    const issuedCleaner = issuedCleanerByJob.get(report.jobId) ?? job.cleaner_id;
    if (pathParts.length < 5 || pathParts[1] !== report.jobId || pathParts[2] !== issuedCleaner || pathParts[3] !== report.id) readFailure('internal analyzer actual storage pointer');
    const capture = captures.find(candidate => candidate.id === captureId);
    if (capture) {
      if (capture.storage_path !== path || capture.kind !== kind || (delegatedJobIds.has(report.jobId) && (capture.property_id !== homeByJob.get(report.jobId) || capture.created_by !== issuedCleaner))) readFailure('internal capture pointer association');
      report.captures.push(capture);
    }
    const mediaId = `internal-analyzer:${captureId}`;
    report.mediaIds.push(mediaId);
    return { id: mediaId, jobId: report.jobId, scope: 'room', key: `analyzer:${requestId}`, bucket: 'rs-media', path, caption: `Analyzer ${kind} · ${report.roomLabel || 'room not recorded'}`, createdAt: time(record.created_at)!, expectedBytes: Number(record.size_bytes), kind };
  });
  if (new Set(media.map(pointer => pointer.id)).size !== media.length) readFailure('duplicate internal capture');
  for (const assessment of assessments) {
    const id = uuid(assessment.id), report = reports.find(candidate => candidate.assessmentId === id);
    if (!report) readFailure('internal assessment request association');
    if (delegatedJobIds.has(report.jobId) && (assessment.property_id !== homeByJob.get(report.jobId) || assessment.created_by !== issuedCleanerByJob.get(report.jobId))) readFailure('internal assessment home association');
    report.assessments.push(assessment);
  }
  for (const capture of captures) if (!media.some(pointer => pointer.id === `internal-analyzer:${uuid(capture.id)}`)) readFailure('internal capture request association');
  return { rows, sessions, reports, media, internalJobIds: ids, delegatedJobIds };
}
/** Keep ordinary RLS business rows. Only positively scoped internal rows are added/refreshed. */
export function mergeInternalManagerRows(native: OpsRows, internal: InternalManagerData): OpsRows {
  const result = {} as OpsRows;
  let count = 0;
  for (const table of Object.keys(OPS_READ_SCHEMA) as OpsTable[]) {
    const merged = new Map<string | number, unknown>();
    for (const row of native[table]) merged.set(row.id, row);
    for (const row of internal.rows[table]) merged.set(row.id, row);
    count += merged.size;
    if (merged.size > 10000 || count > INTERNAL_MANAGER_LIMITS.rows) readFailure('merged internal manager row bound');
    Object.assign(result, { [table]: [...merged.values()] });
  }
  return result;
}
export function decorateInternalManagerSnapshot(snapshot: ManagerSnapshot, data: InternalManagerData, invitation = false): ManagerSnapshot {
  const sessions = new Map(data.sessions.map(session => [session.job_id, session]));
  const jobs = snapshot.jobs.map((job): ManagerJob => {
    const session = sessions.get(job.id); if (!session) return job;
    const reviews = session.review_notes, latest = reviews.at(-1);
    const currentStatus: ManagerReview['status'] = job.native?.status === 'approved' ? 'approved' : job.native?.status === 'corrections_required' ? 'changes_requested' : 'pending';
    return { ...job, internalTesting: true,
      attendance: session.checked_in_at ? { startedAt: session.checked_in_at, endedAt: session.checked_out_at, durationSeconds: session.checked_out_at ? Math.floor((Date.parse(session.checked_out_at) - Date.parse(session.checked_in_at)) / 1000) : null, verified: false, provenance: INTERNAL_MANAGER_CLOCK_PROVENANCE } : null,
      recordedAttendance: { checkin: session.checkin, checkout: session.checkout, externalSource: 'seed', checkinManualReason: null, checkinReviewedBy: null, checkinReviewedAt: null },
      review: job.submission || latest ? { status: currentStatus, note: latest?.note ?? '', at: latest?.at ?? null, localOnly: false } : null,
      reviewHistory: [...reviews], actualAnalyzerReports: data.reports.filter(report => report.jobId === job.id),
      evidenceCount: (job.evidenceCount ?? 0) + data.media.filter(pointer => pointer.jobId === job.id).length,
      canReview: session.reviewable && !!job.submission && job.native?.status === 'awaiting_qc', canEditSchedule: false,
      native: job.native ? { ...job.native, isTest: true } : job.native };
  });
  return { ...snapshot, jobs, ...(invitation ? { internalTesting: true, notifications: [], reservations: [],
    warnings: ['Actual shared native records for all tests on this invitation, read directly from the server. This capability is not a production administrator login.', `${INTERNAL_MANAGER_CLOCK_PROVENANCE}. Explicit clock actions save actual device-reported GPS and server time; the optional clock is independent of submission and QC. Historical missing GPS remains unknown; no physical-attendance/geofence verdict is inferred.`, 'Review notes are actual internal session decisions. Native status and submitted_at reflect the current job; a resubmission can replace that timestamp. Stored uploads are not an immutable camera-original archive.', 'Analyzer media retain their actual request/capture pointers. No issue-photo relationship is inferred. No reservations, payroll, notifications or external integrations are loaded for this invitation.'],
    capabilities: { assignments: 'unsupported', manualJobs: 'unsupported', qc: 'native', hospitable: false, notifications: false, sharedHistory: true, googleSheets: false, fees: false } } : {}) };
}
export function internalManagerMediaForJob(data: InternalManagerData, jobId: string): InternalManagerMediaPointer[] { return data.media.filter(pointer => pointer.jobId === jobId); }
export function validateInternalManagerSignedUrl(source: string, pointer: Pick<InternalManagerMediaPointer, 'bucket' | 'path'>, approvedUrl: (source: string) => string): string {
  try {
    const safe = approvedUrl(source), url = new URL(safe);
    if (url.protocol !== 'https:' || url.username || url.password || url.hash || decodeURI(url.pathname) !== `/storage/v1/object/sign/${pointer.bucket}/${pointer.path}` || url.searchParams.getAll('token').length !== 1 || !url.searchParams.get('token') || [...url.searchParams.keys()].some(key => key !== 'token')) throw new Error();
    return safe;
  } catch { readFailure('internal manager signed file'); }
}
/** Stream real private bytes with finite bounds, then identify content from bytes rather than filename/MIME assertions. */
export async function fetchInternalManagerMedia(pointer: InternalManagerMediaPointer, source: string, signal: AbortSignal, remaining: number): Promise<MediaRecord> {
  const limit = Math.min(remaining, pointer.bucket === 'receipts' ? INTERNAL_MANAGER_LIMITS.receiptBytes : INTERNAL_MANAGER_LIMITS.fileBytes);
  const response = await fetch(source, { cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', signal });
  if (!response.ok || response.redirected || !response.body) readFailure('internal private file download');
  const length = response.headers.get('content-length');
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > limit)) { void response.body.cancel().catch(() => {}); readFailure('internal private byte bound'); }
  const reader = response.body.getReader(), parts: Uint8Array<ArrayBuffer>[] = [];
  let size = 0, complete = false;
  try { for (;;) { const next = await reader.read(); if (next.done) { complete = true; break; } size += next.value.byteLength; if (size > limit || signal.aborted) readFailure('internal private byte bound'); parts.push(new Uint8Array(next.value)); } }
  finally { if (!complete) void reader.cancel().catch(() => {}); reader.releaseLock(); }
  if (!size || signal.aborted || (pointer.expectedBytes !== undefined && pointer.expectedBytes !== size)) readFailure('internal private actual size');
  const head = new Uint8Array(Math.min(size, 32)); let copied = 0;
  for (const part of parts) { const n = Math.min(part.length, head.length - copied); head.set(part.subarray(0, n), copied); copied += n; if (copied === head.length) break; }
  const ascii = (start: number, end: number) => String.fromCharCode(...head.subarray(start, end));
  const type = head[0] === 255 && head[1] === 216 && head[2] === 255 ? 'image/jpeg' : head[0] === 137 && ascii(1, 4) === 'PNG' ? 'image/png' : ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP' ? 'image/webp' : ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WAVE' ? 'audio/wav' : ascii(0, 3) === 'ID3' || (head[0] === 255 && (head[1] & 224) === 224) ? 'audio/mpeg' : ascii(0, 4) === 'OggS' ? 'audio/ogg' : ascii(4, 8) === 'ftyp' && /hei[cfx]|hevc|mif1/.test(ascii(8, 12)) ? 'image/heic' : ascii(4, 8) === 'ftyp' ? /M4A|M4B/.test(ascii(8, 12)) ? 'audio/mp4' : ascii(8, 12) === 'qt  ' ? 'video/quicktime' : 'video/mp4' : head[0] === 26 && head[1] === 69 && head[2] === 223 && head[3] === 163 ? pointer.kind === 'voice' ? 'audio/webm' : 'video/webm' : null;
  if (!type || (pointer.bucket === 'receipts' && !type.startsWith('image/')) || (pointer.kind === 'photo' && !type.startsWith('image/')) || (pointer.kind === 'video' && !type.startsWith('video/')) || (pointer.kind === 'voice' && !type.startsWith('audio/'))) readFailure('internal private media bytes');
  const blob = new Blob(parts, { type });
  return { id: pointer.id, jobId: pointer.jobId, scope: pointer.scope, key: pointer.key, name: `server-stored-${pointer.id.replace(/[^\w-]/g, '-')}`, type, size, caption: pointer.caption, createdAt: pointer.createdAt, ...(pointer.order === undefined ? {} : { order: pointer.order }), blob };
}
function failure<T>(error: unknown): ManagerResult<T> {
  const status = (error as { status?: number })?.status;
  return { ok: false, code: error instanceof OpsReadError ? error.code : status === 401 || status === 403 ? 'auth' : status === 409 ? 'conflict' : 'storage', error: error instanceof Error ? error.message : 'The internal manager operation could not be confirmed. Refresh the actual record; no retry was sent.' };
}
export function createInternalManagerAdapter(transport: InternalTransport, session: InternalSession): ManagerAdapter {
  let disposed = false, writing = false;
  const controllers = new Set<AbortController>();
  async function actual(): Promise<InternalManagerData> { const result = await transport.request<RemoteResult<unknown>>('manager_snapshot', {}, session.token); if (disposed) throw new OpsReadError('Internal manager view closed.', 'auth'); return decodeInternalManagerData(internalManagerResultData(result), session); }
  async function sign(pointer: Pick<InternalManagerMediaPointer, 'bucket' | 'path'>): Promise<string> {
    const result = await transport.request<RemoteResult<{ signedUrl: string }>>('manager_download', { bucket: pointer.bucket, path: pointer.path }, session.token);
    return validateInternalManagerSignedUrl(internalManagerResultData(result).signedUrl, pointer, transport.storageUrl);
  }
  async function snapshot(): Promise<ManagerSnapshot> { const data = await actual(); const graph = createOpsGraph(data.rows, data.internalJobIds, data.delegatedJobIds); return decorateInternalManagerSnapshot(await mapOpsSnapshot(graph, session.cleaner_id, new Date().toISOString(), null, path => sign({ bucket: 'reference-photos', path })), data, true); }
  async function operation<T>(work: () => Promise<T>): Promise<ManagerResult<T>> { try { if (disposed) throw new OpsReadError('Internal manager view closed.', 'auth'); return { ok: true, value: await work() }; } catch (error) { return failure(error); } }
  const unsupported = async (): Promise<ManagerResult<ManagerSnapshot>> => ({ ok: false, code: 'unsupported', error: 'This invitation only reads shared test records and records explicit test QC. It cannot modify production schedules or assignments.' });
  return {
    getSnapshot: () => operation(snapshot), assign: unsupported, createManual: unsupported, reschedule: unsupported, cancel: unsupported,
    review: input => operation(async () => {
      if (writing) throw new OpsReadError('Wait for the current internal QC action.');
      if (!['approved', 'changes_requested'].includes(input.status) || typeof input.note !== 'string' || input.note.length > 2000 || (input.status === 'changes_requested' && !input.note.trim())) throw new OpsReadError('Enter a valid decision and a correction reason when requesting corrections.', 'validation');
      writing = true;
      try {
        const data = await actual(), job = data.rows.jobs.find(job => job.id === input.jobId);
        if (!job || !data.internalJobIds.has(job.id) || !job.submitted_at || job.status !== 'awaiting_qc') throw new OpsReadError('Only a submitted job on this invitation awaiting QC can be reviewed.', 'validation');
        if (input.expectedRevision !== `ops-current:${job.updated_at}`) throw new OpsReadError('This test job changed. Refresh and reconcile its current record before saving.', 'validation');
        const result = await transport.request<RemoteResult<{ ok: boolean; job_id: string; status: string; updated_at: string }>>('manager_review', { job_id: job.id, expected_updated_at: job.updated_at, decision: input.status === 'approved' ? 'approve' : 'corrections', note: input.note.trim() }, session.token);
        const saved = internalManagerResultData(result);
        if (!saved.ok || saved.job_id !== job.id || saved.status !== (input.status === 'approved' ? 'approved' : 'corrections_required') || !Number.isFinite(Date.parse(saved.updated_at))) readFailure('internal QC acknowledgement');
        return await snapshot();
      } finally { writing = false; }
    }),
    retryReview: unsupported, hasPendingReview: () => false,
    getMedia: jobId => operation(async () => {
      const data = await actual(), graph = createOpsGraph(data.rows, data.internalJobIds, data.delegatedJobIds);
      const pointers = [...opsMediaForJob(graph, jobId), ...internalManagerMediaForJob(data, jobId)];
      if (pointers.length > INTERNAL_MANAGER_LIMITS.mediaPerJob) readFailure('internal manager media count');
      const controller = new AbortController(); controllers.add(controller);
      const timer = setTimeout(() => controller.abort(), INTERNAL_MANAGER_LIMITS.timeoutMs);
      try { const files: MediaRecord[] = []; let bytes = 0; for (const pointer of pointers) { if (disposed) throw new OpsReadError('Internal manager view closed.', 'auth'); const file = await fetchInternalManagerMedia(pointer, await sign(pointer), controller.signal, INTERNAL_MANAGER_LIMITS.totalBytes - bytes); bytes += file.size; files.push(file); } return files; }
      finally { clearTimeout(timer); controller.abort(); controllers.delete(controller); }
    }),
    dispose() { disposed = true; for (const controller of controllers) controller.abort(); },
  };
}
