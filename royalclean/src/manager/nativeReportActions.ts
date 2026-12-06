import type { SupabaseClient } from '@supabase/supabase-js';
import type { ManagerJob } from './model';
import { OPS_UUID } from './opsReadTypes';

/** Authority: RoyalSTR OPS migrations 0005_cleaning_qc, 0008_cleaner_flow and
 * 0023_maintenance; native DashboardPage review writes. Neither review table has
 * updated_at. set_repair_fixed exists, but has no expected-state/job/property
 * arguments; use the existing RLS UPDATE instead so the record can be guarded.
 * No public/internal capability adapter, payment RPC or storage write is used. */
export const NATIVE_ISSUE_STATUSES = ['open', 'in_progress', 'resolved'] as const;
export type NativeIssueStatus = typeof NATIVE_ISSUE_STATUSES[number];
export type NativePurchaseDecision = 'approved' | 'rejected';
export type NativeReportKind = 'issue' | 'purchase';
export type NativeReportDecision = NativeIssueStatus | NativePurchaseDecision;
export class NativeReportActionError extends Error {
  constructor(message: string, public readonly code: 'validation' | 'auth' | 'conflict' | 'uncertain' = 'validation') { super(message); }
}
export interface NativeIssueReview {
  id: string; property_id: string; job_id: string; job_section_id: string | null;
  section_label: string | null; category: string; urgency: string; notes: string | null;
  status: NativeIssueStatus; reported_by: string | null; created_at: string;
  resolved_at: string | null; resolved_by: string | null;
}
export interface NativePurchaseReview {
  id: string; property_id: string; job_id: string; cleaner_id: string; message_id: string | null;
  amount: string; store: string | null; note: string | null; item_photo_path: string; receipt_photo_path: string;
  status: 'submitted' | 'approved' | 'rejected' | 'paid'; created_at: string;
  reviewed_at: string | null; reviewed_by: string | null; paid_at: string | null;
}
interface NativeReportJob { id: string; property_id: string; external_source: string | null }
interface PreparedBase { adminId: string; job: NativeReportJob; approvalBlocked: boolean }
export type PreparedNativeReport = PreparedBase & (
  { kind: 'issue'; row: NativeIssueReview } | { kind: 'purchase'; row: NativePurchaseReview }
);
export interface NativeReportEvidence { evidenceReady: boolean; receiptAcknowledged: boolean }
const ISSUE_COLUMNS = 'id,property_id,job_id,job_section_id,section_label,category,urgency,notes,status,reported_by,created_at,resolved_at,resolved_by';
const PURCHASE_COLUMNS = 'id,property_id,job_id,cleaner_id,message_id,amount,store,note,item_photo_path,receipt_photo_path,status,created_at,reviewed_at,reviewed_by,paid_at';
const JOB_COLUMNS = 'id,property_id,external_source';
const isId = (value: unknown): value is string => typeof value === 'string' && OPS_UUID.test(value);
const isTime = (value: unknown): value is string => typeof value === 'string' && Number.isFinite(Date.parse(value));
const nullable = (value: unknown, check: (value: unknown) => boolean) => value === null || check(value);
const isText = (value: unknown): value is string => typeof value === 'string';
function fail(message = 'The current native review record could not be verified. Refresh before reviewing.'): never { throw new NativeReportActionError(message, 'conflict'); }
function active(signal: AbortSignal) {
  if (signal.aborted) throw new NativeReportActionError('The request was interrupted. Read the current server record before another action.', 'auth');
}
function check(response: { error: unknown; status?: number }) {
  const error = response.error as { code?: string; status?: number } | null;
  if (response.status === 401 || response.status === 403 || error?.code === '42501' || error?.status === 401 || error?.status === 403) throw new NativeReportActionError('An active existing OPS administrator session is required. No public test capability grants this access.', 'auth');
  if (response.error) fail('The current native record could not be read. Reconnect and refresh; backend details are withheld.');
}
/** Never accept a cached role, a supplied user ID, or the public internal manager capability. */
async function authorize(client: SupabaseClient, signal: AbortSignal): Promise<string> {
  active(signal);
  try {
    const user = await client.auth.getUser();
    active(signal);
    const id = user.data.user?.id;
    if (user.error || !isId(id)) throw new Error();
    const profile = await client.from('profiles').select('id,role,active,must_change_password').eq('id', id).limit(1).abortSignal(signal).maybeSingle();
    active(signal);
    if (profile.error || profile.data?.id !== id || profile.data?.role !== 'admin' || profile.data?.active !== true || profile.data?.must_change_password !== false) throw new Error();
    const admin = await client.rpc('is_admin').abortSignal(signal);
    active(signal);
    if (admin.error || admin.data !== true) throw new Error();
    return id;
  } catch {
    throw new NativeReportActionError('Fresh server user, active admin profile and is_admin permission must all be verified. Sign in again if needed; no review was sent by this authorization check.', 'auth');
  }
}
export function nativeReportApprovalBlocked(job: ManagerJob): boolean {
  return job.internalTesting === true || job.native?.isTest === true || job.recordedAttendance?.externalSource === 'seed';
}
function assertScope(job: ManagerJob, kind: NativeReportKind, id: string) {
  if (!isId(job.id) || !isId(job.propertyId) || !isId(id) || !job.native || job.source === 'practice_turnover' || !['issue', 'purchase'].includes(kind)) throw new NativeReportActionError('Choose an actual native job report and its linked record.');
  const records = kind === 'issue' ? job.issues : job.purchases;
  if (records.filter(record => record.id === id).length !== 1) throw new NativeReportActionError('The selected record is not uniquely linked to this report. Refresh first.');
}
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return fail();
  return value as Record<string, unknown>;
}
function receiptAmount(value: unknown): string {
  if ((typeof value !== 'number' && typeof value !== 'string') || !/^\d{1,8}(?:\.\d{1,2})?$/.test(String(value))) return fail('The stored receipt total is invalid. Approval is unavailable.');
  const [whole, fraction = ''] = String(value).split('.');
  const minor = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(minor) || minor <= 0) return fail('The stored receipt total is invalid. Approval is unavailable.');
  return `${Number(whole)}.${fraction.padEnd(2, '0')}`;
}
function decodeIssue(value: unknown): NativeIssueReview {
  const row = record(value);
  if (!isId(row.id) || !isId(row.property_id) || !isId(row.job_id) || !nullable(row.job_section_id, isId) || !nullable(row.section_label, isText) || !isText(row.category) || !row.category || !isText(row.urgency) || !nullable(row.notes, isText) || !NATIVE_ISSUE_STATUSES.includes(row.status as NativeIssueStatus) || !nullable(row.reported_by, isId) || !isTime(row.created_at) || !nullable(row.resolved_at, isTime) || !nullable(row.resolved_by, isId)) return fail();
  return Object.fromEntries(ISSUE_COLUMNS.split(',').map(key => [key, row[key]])) as unknown as NativeIssueReview;
}
function decodePurchase(value: unknown): NativePurchaseReview {
  const row = record(value);
  if (!isId(row.id) || !isId(row.property_id) || !isId(row.job_id) || !isId(row.cleaner_id) || !nullable(row.message_id, isId) || !nullable(row.store, isText) || !nullable(row.note, isText) || !isText(row.item_photo_path) || !isText(row.receipt_photo_path) || !['submitted', 'approved', 'rejected', 'paid'].includes(String(row.status)) || !isTime(row.created_at) || !nullable(row.reviewed_at, isTime) || !nullable(row.reviewed_by, isId) || !nullable(row.paid_at, isTime)) return fail();
  return { ...Object.fromEntries(PURCHASE_COLUMNS.split(',').map(key => [key, row[key]])), amount: receiptAmount(row.amount) } as unknown as NativePurchaseReview;
}
async function readJob(client: SupabaseClient, job: ManagerJob, signal: AbortSignal): Promise<NativeReportJob> {
  const response = await client.from('jobs').select(JOB_COLUMNS).eq('id', job.id).eq('property_id', job.propertyId).limit(1).abortSignal(signal).maybeSingle();
  active(signal); check(response);
  const row = record(response.data);
  if (row.id !== job.id || row.property_id !== job.propertyId || !nullable(row.external_source, isText)) return fail('This job or its property association changed. Refresh the report.');
  return { id: job.id, property_id: job.propertyId, external_source: row.external_source as string | null };
}
async function readRecord(client: SupabaseClient, job: ManagerJob, kind: NativeReportKind, id: string, signal: AbortSignal) {
  const columns: string = kind === 'issue' ? ISSUE_COLUMNS : PURCHASE_COLUMNS;
  const response = await client.from(kind === 'issue' ? 'issues' : 'supply_runs').select(columns).eq('id', id).eq('job_id', job.id).eq('property_id', job.propertyId).limit(1).abortSignal(signal).maybeSingle();
  active(signal); check(response);
  const row = kind === 'issue' ? decodeIssue(response.data) : decodePurchase(response.data);
  if (row.id !== id || row.job_id !== job.id || row.property_id !== job.propertyId) return fail();
  return row;
}
/** Read only the named report record; no full-business reads or write fallback. */
export async function prepareNativeReportAction(client: SupabaseClient, job: ManagerJob, kind: NativeReportKind, id: string, signal = new AbortController().signal): Promise<PreparedNativeReport> {
  assertScope(job, kind, id);
  const adminId = await authorize(client, signal);
  const currentJob = await readJob(client, job, signal);
  const row = await readRecord(client, job, kind, id, signal);
  const base = { adminId, job: currentJob, approvalBlocked: nativeReportApprovalBlocked(job) || currentJob.external_source === 'seed' };
  return kind === 'issue' ? { ...base, kind, row: row as NativeIssueReview } : { ...base, kind, row: row as NativePurchaseReview };
}
function validReceiptPath(path: string, cleaner: string): boolean {
  return path.length > cleaner.length + 1 && path.length < 2048 && path.startsWith(`${cleaner}/`) && !/[\\\s\x00-\x1f?#%]/.test(path) && !path.split('/').some(part => !part || part === '.' || part === '..');
}
export function nativeReceiptEvidenceAvailable(job: ManagerJob, prepared: PreparedNativeReport, evidenceReady: boolean): boolean {
  if (prepared.kind !== 'purchase' || evidenceReady !== true) return false;
  const row = prepared.row, purchase = job.purchases.find(item => item.id === row.id);
  return !!purchase && purchase.photoIds.includes(`${row.id}:item`) && purchase.photoIds.includes(`${row.id}:receipt`) && purchase.amountMinor === Math.round(Number(row.amount) * 100) && purchase.currency === 'CAD' && validReceiptPath(row.item_photo_path, row.cleaner_id) && validReceiptPath(row.receipt_photo_path, row.cleaner_id);
}
export function nativeReceiptTotal(row: NativePurchaseReview): string {
  return new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' }).format(Number(row.amount)) + ' CAD';
}
export function nativeReportConfirmation(prepared: PreparedNativeReport, decision: NativeReportDecision): string {
  const row = prepared.row;
  const identity = `Record ${row.id}\nJob ${row.job_id}\nProperty ${row.property_id}`;
  if (prepared.kind === 'issue') return `Change issue “${prepared.row.section_label || 'Location not recorded'} · ${prepared.row.category}” from ${row.status} to ${decision}?\n\n${prepared.row.notes || 'No issue note recorded.'}\n\n${identity}\n\nThis records a native issue status, not independent proof of a repair, a safety acknowledgement or a delivered notification. Stored evidence is retained.`;
  return `${decision === 'approved' ? 'Approve' : 'Reject'} the submitted receipt from “${prepared.row.store || 'Store not recorded'}” for ${nativeReceiptTotal(prepared.row)}?\n\nReceipt total, not a per-unit price. Native status ${row.status} → ${decision}.\n${identity}\n\n${decision === 'approved' ? 'Approval adds this amount to the existing native approved supply-run payables. It does NOT mark paid or transfer money.' : 'Rejection does not pay or transfer money.'} CAD is the native display convention, not a stored currency field. Item photo, receipt and inventory records are retained.`;
}
function sameRecord(a: NativeIssueReview | NativePurchaseReview, b: NativeIssueReview | NativePurchaseReview, kind: NativeReportKind): boolean {
  return (kind === 'issue' ? ISSUE_COLUMNS : PURCHASE_COLUMNS).split(',').every(key => (a as unknown as Record<string, unknown>)[key] === (b as unknown as Record<string, unknown>)[key]);
}
/** One conditional native UPDATE, with no retry. RLS remains the authority. */
export async function saveNativeReportAction(client: SupabaseClient, job: ManagerJob, prepared: PreparedNativeReport, decision: NativeReportDecision, evidence: NativeReportEvidence, signal = new AbortController().signal): Promise<void> {
  assertScope(job, prepared.kind, prepared.row.id);
  if (prepared.job.id !== job.id || prepared.job.property_id !== job.propertyId || prepared.row.job_id !== job.id || prepared.row.property_id !== job.propertyId) return fail();
  if (prepared.kind === 'issue') {
    if (!NATIVE_ISSUE_STATUSES.includes(decision as NativeIssueStatus) || decision === prepared.row.status) throw new NativeReportActionError('Choose a different native issue status.');
  } else {
    if (!['approved', 'rejected'].includes(decision) || prepared.row.status !== 'submitted' || prepared.row.paid_at !== null) throw new NativeReportActionError('Only an unpaid submitted supply run can be approved or rejected. Existing rejected, approved and paid records are not reopened.');
    if (decision === 'approved' && (prepared.approvalBlocked || nativeReportApprovalBlocked(job))) throw new NativeReportActionError('Internal/test receipts must remain nonpayable. Approval is disabled; rejected test expenses cannot be reopened.');
    if (decision === 'approved' && (!nativeReceiptEvidenceAvailable(job, prepared, evidence.evidenceReady) || evidence.receiptAcknowledged !== true)) throw new NativeReportActionError('Read the actual stored item photo and receipt in this report before approval. Missing, invalid or unread files cannot be approved. Refresh the report if its amount or files changed.');
  }
  const adminId = await authorize(client, signal);
  if (adminId !== prepared.adminId) throw new NativeReportActionError('The administrator session changed. Reopen the current record before reviewing.', 'auth');
  const currentJob = await readJob(client, job, signal);
  if (currentJob.external_source !== prepared.job.external_source) return fail('The job source changed. Refresh and review the actual record again.');
  if (prepared.kind === 'purchase' && decision === 'approved' && currentJob.external_source === 'seed') throw new NativeReportActionError('Native seed receipts are nonpayable. Approval is disabled.');
  const current = await readRecord(client, job, prepared.kind, prepared.row.id, signal);
  if (!sameRecord(current, prepared.row, prepared.kind)) return fail('This record changed after you opened it. No review was sent. Refresh and confirm the current amount, evidence and status.');
  active(signal);
  const at = new Date().toISOString();
  const patch = prepared.kind === 'issue'
    ? { status: decision, resolved_at: decision === 'resolved' ? at : null, resolved_by: decision === 'resolved' ? adminId : null }
    : { status: decision, reviewed_at: at, reviewed_by: adminId };
  let query = client.from(prepared.kind === 'issue' ? 'issues' : 'supply_runs').update(patch);
  // The full reviewed row is the expected-state guard. No invented updated_at;
  // status alone would miss a concurrent receipt/amount change or resolve/reopen.
  for (const [key, value] of Object.entries(prepared.row)) query = value === null ? query.is(key, null) : query.eq(key, value);
  let response;
  try {
    response = await query.select('id,job_id,property_id,status').limit(1).abortSignal(signal).maybeSingle();
  } catch {
    throw new NativeReportActionError('The save outcome is uncertain. Read and reconcile the current server record before any new action. No automatic retry was sent.', 'uncertain');
  }
  if (response.error) {
    const error = response.error as { code?: string };
    if (error.code === '42501' || response.status === 401 || response.status === 403) throw new NativeReportActionError('OPS did not authorize this review. Recheck your active admin session and the current record.', 'auth');
    throw new NativeReportActionError('OPS did not confirm the save. Read and reconcile the current record; no automatic retry was sent. Backend details are withheld.', 'uncertain');
  }
  if (!response.data) return fail('The record changed or is no longer writable. No status change was confirmed. Refresh before another review.');
  if (signal.aborted || response.data.id !== prepared.row.id || response.data.job_id !== job.id || response.data.property_id !== job.propertyId || response.data.status !== decision) throw new NativeReportActionError('The review response could not be verified. Read and reconcile the current server record. No retry was sent.', 'uncertain');
}
