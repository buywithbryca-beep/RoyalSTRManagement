import type { SupabaseClient } from '@supabase/supabase-js';
import type { ManagerAdapter, ManagerJournalEntry, ManagerResult, ManagerSnapshot } from './model';
import type { MediaRecord } from '../services/practiceMedia';
import { createOpsGraph, mapOpsSnapshot, opsMediaForJob } from './opsMapping';
import { OPS_READ_SCHEMA, OPS_UUID, OpsReadError, decodeOpsRows, readFailure } from './opsReadTypes';
import type { OpsMediaPointer, OpsRows, OpsTable, OpsRow } from './opsReadTypes';

export const OPS_MANAGER_UNAVAILABLE = 'Live OPS manager operations require the existing configured, authenticated RoyalSTR OPS client. Sign in as an active admin. No separate backend or practice client is used.';
export const OPS_MANAGER_AUTH_FAILURE = 'OPS authentication changed or could not be authorized. Sign in again as an active admin to retry with a new adapter.';
export const OPS_STORAGE_ORIGIN = 'https://gshyqoxhlzlcscvpecah.supabase.co';
export const OPS_READ_LIMITS = Object.freeze({ pageSize: 200, rowsPerTable: 10000, totalRows: 50000, signedPaths: 1000, signedConcurrency: 4, mediaPerJob: 200, mediaBytes: 100 * 1024 * 1024, receiptBytes: 10 * 1024 * 1024, totalMediaBytes: 128 * 1024 * 1024, operationMs: 90000, signedSeconds: 3600, signedCacheMs: 50 * 60000 });
export const OPS_OWNER_TEST_SOURCE = 'tenouttaten-owner-test';
export const OPS_OWNER_TEST_NOTE = '[TenOuttaTen owner phone test — cleanup required; not a guest reservation]';
export const OPS_QC_NOTE = '[TenOuttaTen QC approval note — current job instructions, not immutable review history]';
// Additional runtime target/scope metadata is never an authorization substitute
// or persisted test profile. Supported shared capabilities are explicitly native.
export interface OpsWriteCapabilities { manualJobs: true; assignments: true; qcApproval: true; callerId: string; assignableIds: string[] }
type OpsWritableSnapshot = ManagerSnapshot & { opsWrites: OpsWriteCapabilities; opsWriteNotice?: string };
export interface OpsSavedPartial { saved: true; jobId: string; snapshot?: ManagerSnapshot }
export function opsWriteCapabilities(snapshot: ManagerSnapshot): OpsWriteCapabilities | undefined {
  return snapshot.mode === 'ops' ? (snapshot as Partial<OpsWritableSnapshot>).opsWrites : undefined;
}
export function opsOwnerTestJob(job: ManagerSnapshot['jobs'][number]): boolean { return (job as typeof job & { opsTestJob?: boolean }).opsTestJob === true; }
export function opsWriteNotice(snapshot: ManagerSnapshot): string | undefined { return (snapshot as Partial<OpsWritableSnapshot>).opsWriteNotice; }
export function opsSavedPartial(result: ManagerResult<ManagerSnapshot>): OpsSavedPartial | undefined {
  return result.ok ? undefined : (result as typeof result & { partial?: OpsSavedPartial }).partial;
}
class OpsMutationError extends Error {
  constructor(message: string, public readonly code: 'storage' | 'validation' | 'conflict' | 'unsupported' = 'validation') { super(message); }
}
function denied<T>(error: string, code: 'unsupported' | 'auth' | 'storage' | 'validation' | 'conflict' = 'unsupported'): Extract<ManagerResult<T>, { ok: false }> { return { ok: false, code, error }; }
function safeError<T>(error: unknown): ManagerResult<T> { return error instanceof OpsReadError ? denied(error.message, error.code) : denied('OPS read failed. No successful empty result was returned; backend error details are withheld.', 'storage'); }
function permissionFailure(value: unknown): boolean {
  const hasCode = (entry: unknown) => {
    if (!entry || typeof entry !== 'object') return false;
    const row = entry as Record<string, unknown>;
    return [row.status, row.statusCode, row.code].some((code) => code === 401 || code === 403 || code === '401' || code === '403' || code === '42501');
  };
  return hasCode(value) || (!!value && typeof value === 'object' && hasCode((value as Record<string, unknown>).error));
}
function checkPermission(value: unknown) { if (permissionFailure(value)) throw new OpsReadError(OPS_MANAGER_AUTH_FAILURE, 'auth'); }
function bounded<T>(work: PromiseLike<T>, signal: AbortSignal, context: string, code: 'storage' | 'auth' = 'storage'): Promise<T> {
  return new Promise((resolve, reject) => {
    const fail = () => reject(new OpsReadError(`OPS ${context} timed out or was invalidated. No stale result was returned.`, code));
    if (signal.aborted) { fail(); return; }
    signal.addEventListener('abort', fail, { once: true });
    Promise.resolve(work).then(resolve, (error: unknown) => reject(new OpsReadError(`OPS ${context} failed. Backend details are withheld.`, permissionFailure(error) ? 'auth' : code))).finally(() => signal.removeEventListener('abort', fail));
  });
}

/** Uses only the host's existing OPS SDK/session, RLS, tables and native offer RPC. */
export function createOpsManagerGateway(client?: SupabaseClient, options?: { onAuthFailure?: (message: string) => void }): ManagerAdapter {
  if (!client) {
    const unavailable = async <T>(): Promise<ManagerResult<T>> => denied(OPS_MANAGER_UNAVAILABLE);
    return { getSnapshot: () => unavailable(), getMedia: () => unavailable(), assign: () => unavailable(), createManual: () => unavailable(), reschedule: () => unavailable(), cancel: () => unavailable(), review: () => unavailable(), retryReview: () => unavailable(), hasPendingReview: () => false, dispose: () => {} };
  }
  const ops = client;
  let owner: string | null = null, invalid = false, generation = 0, disposed = false, authFailureNotified = false;
  const signedCache = new Map<string, { url: string; expires: number }>();
  const active = new Set<AbortController>();
  function invalidate(notify = true) {
    if (!invalid) { invalid = true; generation++; }
    signedCache.clear();
    for (const controller of active) controller.abort();
    if (notify && !disposed && !authFailureNotified) {
      authFailureNotified = true;
      try { options?.onAuthFailure?.(OPS_MANAGER_AUTH_FAILURE); } catch { /* Host callbacks cannot bypass invalidation or expose backend details. */ }
    }
  }
  // The listener does not perform SDK calls inside the auth callback. Live getUser
  // and server profile/is_admin checks remain authoritative even without an event.
  // The host constructs this listener-owning adapter in a committed effect, not render.
  const { data: { subscription } } = ops.auth.onAuthStateChange((event, session) => {
    signedCache.clear();
    if (event === 'SIGNED_OUT' || (owner && session?.user?.id !== owner)) invalidate();
  });
  function dispose() {
    if (disposed) return;
    disposed = true;
    invalidate(false);
    try { subscription.unsubscribe(); } catch { /* Never expose auth/session errors during cleanup. */ }
  }
  function checkOwner(expected: string, version: number, signal: AbortSignal) {
    if (invalid || owner !== expected || version !== generation || signal.aborted) throw new OpsReadError('OPS authentication changed. This adapter is invalidated; create a new adapter for the current authorized caller.', 'auth');
  }
  async function authorize(signal: AbortSignal): Promise<string> {
    if (invalid) throw new OpsReadError('OPS authentication changed. Create a new adapter for the current authorized caller.', 'auth');
    try {
      const first = await bounded(ops.auth.getUser(), signal, 'server authentication', 'auth');
      const id = first.data?.user?.id;
      if (first.error || !id || !OPS_UUID.test(id) || (owner && owner !== id)) throw new OpsReadError('OPS requires a fresh authenticated active admin session; local role/profile caches are not authorization.', 'auth');
      owner ??= id;
      const version = generation;
      const profile = await bounded(ops.from('profiles').select('id,role,active').eq('id', id).abortSignal(signal).maybeSingle(), signal, 'admin profile authorization', 'auth');
      if (profile.error || !profile.data || profile.data.id !== id || profile.data.role !== 'admin' || profile.data.active !== true) throw new OpsReadError('OPS manager operations require the current server profile to be active and admin.', 'auth');
      const admin = await bounded(ops.rpc('is_admin').abortSignal(signal), signal, 'is_admin authorization', 'auth');
      if (admin.error || admin.data !== true) throw new OpsReadError('OPS server is_admin() did not authorize manager operations.', 'auth');
      // Detect silent session switches during the profile/RPC round trips as well.
      const last = await bounded(ops.auth.getUser(), signal, 'server authentication confirmation', 'auth');
      if (last.error || last.data?.user?.id !== id) throw new OpsReadError('OPS authentication changed during authorization.', 'auth');
      checkOwner(id, version, signal);
      return id;
    } catch (error) { invalidate(); throw error instanceof OpsReadError ? error : new OpsReadError('OPS server authentication could not be verified.', 'auth'); }
  }
  async function readTable<T extends OpsTable>(table: T, caller: string, version: number, signal: AbortSignal): Promise<OpsRow<T>[]> {
    const rows: OpsRow<T>[] = [];
    let total: number | null = null;
    for (let offset = 0; ; offset += OPS_READ_LIMITS.pageSize) {
      checkOwner(caller, version, signal);
      let query = ops.from(table).select(Object.keys(OPS_READ_SCHEMA[table]).join(',') + (table === 'jobs' ? ',created_by' : ''), { count: 'exact' }).order('id', { ascending: true });
      if (table === 'notifications') query = query.eq('recipient_id', caller);
      const result = await bounded(query.range(offset, offset + OPS_READ_LIMITS.pageSize - 1).abortSignal(signal), signal, `${table} page`);
      checkPermission(result);
      if (result.error || !Number.isSafeInteger(result.count) || result.count === null || result.count < 0) readFailure(`${table} page/count`);
      if (result.count > OPS_READ_LIMITS.rowsPerTable) readFailure(`${table} row bound (narrow the authorized read before retrying)`);
      if (total !== null && total !== result.count) readFailure(`${table} changed during pagination (retry fresh)`);
      total = result.count;
      const page = decodeOpsRows(table, result.data);
      // A short/capped server page is NOT completion unless exact count agrees.
      if (page.length !== Math.min(OPS_READ_LIMITS.pageSize, Math.max(0, total - offset))) readFailure(`${table} incomplete pagination`);
      rows.push(...page);
      if (rows.length >= total) break;
    }
    const ids = rows.map((row) => row.id);
    if (new Set(ids).size !== ids.length) readFailure(`${table} duplicate pagination identity`);
    return rows;
  }
  async function readCore(caller: string, version: number, signal: AbortSignal): Promise<OpsRows> {
    const rows = {} as OpsRows;
    let total = 0;
    // Explicit table reads, not embedded relationship server-limits or name joins.
    for (const table of Object.keys(OPS_READ_SCHEMA) as OpsTable[]) {
      const result = await readTable(table, caller, version, signal);
      total += result.length;
      if (total > OPS_READ_LIMITS.totalRows) readFailure('total row bound');
      Object.assign(rows, { [table]: result });
    }
    return rows;
  }
  async function journal(signal: AbortSignal): Promise<ManagerJournalEntry[] | null> {
    try {
      const result = await bounded(ops.rpc('my_journal', { p_limit: 100 }).abortSignal(signal), signal, 'caller journal');
      checkPermission(result);
      if (result.error || !Array.isArray(result.data) || result.data.length > 100) return null;
      const entries: ManagerJournalEntry[] = [];
      for (const row of result.data as Record<string, unknown>[]) {
        if (!row || typeof row.at !== 'string' || !Number.isFinite(Date.parse(row.at)) || typeof row.kind !== 'string' || typeof row.title !== 'string' || (row.body !== null && typeof row.body !== 'string') || (row.link !== null && typeof row.link !== 'string')) return null;
        // Native links are OPS-relative; never render arbitrary URLs as history links.
        if (typeof row.link === 'string' && (!/^\/(?!\/)[a-zA-Z0-9/_-]*$/.test(row.link))) return null;
        entries.push({ at: row.at, kind: row.kind, title: row.title, body: row.body as string ?? '', link: row.link as string ?? '' });
      }
      return entries;
    } catch (error) { if (error instanceof OpsReadError && error.code === 'auth') throw error; checkPermission(error); return null; }
  }
  function signer(caller: string, version: number, signal: AbortSignal) {
    const pending = new Map<string, Promise<string>>();
    let running = 0;
    const queue: (() => void)[] = [];
    for (const [path, entry] of signedCache) if (entry.expires <= Date.now()) signedCache.delete(path);
    return (path: string): Promise<string> => {
      checkOwner(caller, version, signal);
      const hit = signedCache.get(path);
      if (hit && hit.expires > Date.now()) return Promise.resolve(hit.url);
      const existing = pending.get(path); if (existing) return existing;
      if (pending.size >= OPS_READ_LIMITS.signedPaths) readFailure('signed configuration path bound');
      const promise = new Promise<string>((resolve, reject) => {
        const start = async () => {
          running++;
          try {
            checkOwner(caller, version, signal);
            const response = await bounded(ops.storage.from('reference-photos').createSignedUrl(path, OPS_READ_LIMITS.signedSeconds), signal, 'private configuration signing');
            checkPermission(response);
            if (response.error || !response.data?.signedUrl) readFailure('private configuration signing');
            const url = new URL(response.data.signedUrl);
            if (url.origin !== OPS_STORAGE_ORIGIN || url.username || url.password || decodeURI(url.pathname) !== `/storage/v1/object/sign/reference-photos/${path}`) readFailure('private signed URL contract');
            checkOwner(caller, version, signal);
            if (signedCache.size >= OPS_READ_LIMITS.signedPaths) signedCache.delete(signedCache.keys().next().value!);
            signedCache.set(path, { url: response.data.signedUrl, expires: Date.now() + OPS_READ_LIMITS.signedCacheMs });
            resolve(response.data.signedUrl);
          } catch (error) { reject(error); }
          finally { running--; queue.shift()?.(); }
        };
        if (running < OPS_READ_LIMITS.signedConcurrency) void start(); else queue.push(() => void start());
      });
      pending.set(path, promise);
      return promise;
    };
  }
  async function operation<T>(work: (caller: string, version: number, signal: AbortSignal) => Promise<T>): Promise<ManagerResult<T>> {
    const controller = new AbortController(); active.add(controller);
    const timer = setTimeout(() => controller.abort(), OPS_READ_LIMITS.operationMs);
    try {
      const caller = await authorize(controller.signal), version = generation;
      const value = await work(caller, version, controller.signal);
      await authorize(controller.signal);
      checkOwner(caller, version, controller.signal);
      return { ok: true, value };
    } catch (error) {
      signedCache.clear();
      if ((error instanceof OpsReadError && error.code === 'auth') || permissionFailure(error)) invalidate();
      else if (!invalid && !controller.signal.aborted) {
        // Even a generic missing-object/core error may race a silent role/session
        // revoke. Recheck live authority before permitting a non-auth failure.
        try { await authorize(controller.signal); } catch { /* authorize invalidates and notifies the host. */ }
      }
      return safeError(invalid ? new OpsReadError(OPS_MANAGER_AUTH_FAILURE, 'auth') : error);
    }
    finally { clearTimeout(timer); controller.abort(); active.delete(controller); }
  }
  type NativeJob = OpsRow<'jobs'> & { created_by: string | null };
  const jobColumns = Object.keys(OPS_READ_SCHEMA.jobs).join(',') + ',created_by';
  function testJob(row: OpsRow<'jobs'>, caller: string): boolean {
    const createdBy = (row as NativeJob).created_by;
    return row.external_source === 'analyzer_test' || row.external_source === 'tenouttaten_test' ||
      (row.external_source === OPS_OWNER_TEST_SOURCE && row.external_id === row.id && createdBy === caller && row.special_instructions?.startsWith(OPS_OWNER_TEST_NOTE) === true) ||
      (row.external_source === null && row.external_id === null && createdBy === caller && row.special_instructions?.startsWith(OPS_OWNER_TEST_NOTE) === true);
  }
  function openJob(row: OpsRow<'jobs'>): boolean {
    return ['unassigned', 'scheduled'].includes(row.status) && !row.checked_in_at && !row.checked_out_at && !row.submitted_at;
  }
  function approvableJob(row: OpsRow<'jobs'>): boolean {
    return row.status === 'awaiting_qc' && !!row.submitted_at && !!row.checked_in_at && !!row.checked_out_at;
  }
  async function snapshotFor(caller: string, version: number, signal: AbortSignal, notice?: string): Promise<OpsWritableSnapshot> {
    const graph = createOpsGraph(await readCore(caller, version, signal));
    const snapshot = await mapOpsSnapshot(graph, caller, new Date().toISOString(), await journal(signal), signer(caller, version, signal));
    snapshot.jobs = snapshot.jobs.map((job) => {
      const row = graph.jobs.get(job.id)!;
      const scoped = testJob(row, caller);
      return { ...job, source: scoped ? 'manual' : job.source, opsTestJob: scoped,
        canEditSchedule: scoped && openJob(row), canReview: scoped && approvableJob(row) };
    });
    // Remove the mapping's obsolete blanket read-only claims, retaining provenance limits.
    snapshot.warnings = snapshot.warnings.filter((warning) => !warning.startsWith('Read only:') && !warning.startsWith('Read projection of inspected OPS'));
    snapshot.warnings.unshift('Existing RoyalSTR OPS backend: manual test creation, assignment, reschedule, cancellation and native QC approval are enabled for explicitly tagged test jobs only. Existing reservations, guest messaging, booking sync and payments are not edited.',
      'Job updates use native updated_at/status predicates. The offer RPC has no revision/idempotency parameter: save plus offer is not atomic, native cleaner notices and existing offer lifecycle may run, and offers are never automatically retried. No delivery receipt or immutable submission history is promised.');
    return { ...snapshot, capabilities: { ...snapshot.capabilities, assignments: 'native', manualJobs: 'native', qc: 'native' },
      opsWrites: { manualJobs: true, assignments: true, qcApproval: true, callerId: caller,
      assignableIds: graph.rows.profiles.filter((profile) => profile.role === 'cleaner' && profile.active && !profile.is_test).map((profile) => profile.id) },
      ...(notice ? { opsWriteNotice: notice } : {}) };
  }
  function uuid(value: unknown, context: string): asserts value is string {
    if (typeof value !== 'string' || !OPS_UUID.test(value)) throw new OpsMutationError(`A valid OPS ${context} UUID is required.`);
  }
  function timestamp(value: unknown): string {
    if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(value) || !Number.isFinite(Date.parse(value))) throw new OpsMutationError('An explicit valid scheduled timestamp is required.');
    return new Date(value).toISOString();
  }
  async function jobById(id: string, signal: AbortSignal): Promise<NativeJob | null> {
    uuid(id, 'job');
    const response = await bounded(ops.from('jobs').select(jobColumns).eq('id', id).limit(1).abortSignal(signal).maybeSingle(), signal, 'current job');
    checkPermission(response);
    if (response.error) throw new OpsReadError('The current OPS job could not be verified. Refresh before retrying.');
    if (!response.data) return null;
    const row = decodeOpsRows('jobs', [response.data])[0] as NativeJob;
    if (row.created_by !== null && (typeof row.created_by !== 'string' || !OPS_UUID.test(row.created_by))) throw new OpsReadError('OPS job provenance could not be verified.');
    return row;
  }
  async function target(id: string, signal: AbortSignal) {
    uuid(id, 'assignee');
    const result = await bounded(ops.from('profiles').select('id,role,active,is_test').eq('id', id).limit(1).abortSignal(signal).maybeSingle(), signal, 'active assignment target');
    checkPermission(result);
    if (result.error) throw new OpsReadError('The current OPS assignment target could not be verified.');
    if (!result.data || result.data.id !== id || result.data.active !== true || result.data.is_test !== false || result.data.role !== 'cleaner') throw new OpsMutationError('Choose an active non-practice OPS cleaner. Admin-only and test profiles cannot enter this cleaner workflow or production Analyzer.');
  }
  async function property(id: string, signal: AbortSignal) {
    uuid(id, 'property');
    const result = await bounded(ops.from('properties').select('id,archived_at').eq('id', id).limit(1).abortSignal(signal).maybeSingle(), signal, 'current property');
    checkPermission(result);
    if (result.error) throw new OpsReadError('The current OPS property could not be verified.');
    if (!result.data || result.data.id !== id || result.data.archived_at !== null) throw new OpsMutationError('Choose an existing unarchived OPS property.');
  }
  async function scopedJob(id: string, expected: string, caller: string, signal: AbortSignal): Promise<NativeJob> {
    const row = await jobById(id, signal);
    if (!row || !testJob(row, caller)) throw new OpsMutationError('Only explicit analyzer_test / TenOuttaTen test jobs can be changed here. Existing reservation-linked and other jobs are protected.');
    if (typeof expected !== 'string' || expected !== `ops-current:${row.updated_at}`) throw new OpsMutationError('This OPS job changed. Refresh and review its current record before saving.', 'conflict');
    await property(row.property_id, signal);
    return row;
  }
  type WriteContext = { caller: string; version: number; signal: AbortSignal; saved: (id: string) => void };
  let writing = false;
  async function writeOperation(work: (context: WriteContext) => Promise<string>): Promise<ManagerResult<ManagerSnapshot>> {
    if (writing) return denied('An OPS save is already in progress. Wait before trying another operation.', 'conflict');
    writing = true;
    const controller = new AbortController(); active.add(controller);
    const timer = setTimeout(() => controller.abort(), OPS_READ_LIMITS.operationMs);
    let savedId: string | undefined, caller: string | undefined;
    const version = generation;
    try {
      caller = await authorize(controller.signal);
      const notice = await work({ caller, version, signal: controller.signal, saved: (id) => { savedId = id; } });
      await authorize(controller.signal);
      checkOwner(caller, version, controller.signal);
      const snapshot = await snapshotFor(caller, version, controller.signal, notice);
      await authorize(controller.signal);
      checkOwner(caller, version, controller.signal);
      return { ok: true, value: snapshot };
    } catch (cause) {
      let error = cause;
      if ((cause instanceof OpsReadError && cause.code === 'auth') || permissionFailure(cause)) invalidate();
      else if (!invalid && !controller.signal.aborted) {
        try { await authorize(controller.signal); } catch (authError) { error = authError; }
      }
      const result = invalid ? denied<ManagerSnapshot>(OPS_MANAGER_AUTH_FAILURE, 'auth') :
        error instanceof OpsMutationError || error instanceof OpsReadError ? denied<ManagerSnapshot>(error.message, error.code) :
          denied<ManagerSnapshot>('OPS save could not be confirmed. Refresh before another action; backend details are withheld. Manual creation may be verified using the same job UUID. No offer is retried automatically.', 'storage');
      if (!savedId) return result;
      const partial: OpsSavedPartial = { saved: true, jobId: savedId };
      // A known committed save stays truthfully reported, even when offer/refresh/auth fails.
      // Never return business data after auth invalidation or from an expired operation.
      if (!invalid && !controller.signal.aborted && caller) {
        try {
          partial.snapshot = await snapshotFor(caller, version, controller.signal);
          await authorize(controller.signal);
          checkOwner(caller, version, controller.signal);
        } catch { delete partial.snapshot; }
      }
      if (invalid) { delete partial.snapshot; return { ...denied<ManagerSnapshot>(`The OPS job was saved, but authentication changed before the remaining operation could be verified. ${OPS_MANAGER_AUTH_FAILURE}`, 'auth'), partial } as ManagerResult<ManagerSnapshot>; }
      return { ...result, error: `The OPS job was saved. ${result.ok ? '' : result.error} Do not create a replacement job or automatically retry an offer.`, partial } as ManagerResult<ManagerSnapshot>;
    } finally { clearTimeout(timer); controller.abort(); active.delete(controller); writing = false; }
  }
  async function updateJob(row: NativeJob, changes: Record<string, unknown>, context: WriteContext, schedule: boolean) {
    // Recheck fresh authority immediately before each write, not just on adapter construction.
    await authorize(context.signal); checkOwner(context.caller, context.version, context.signal);
    let query = ops.from('jobs').update(changes).eq('id', row.id).eq('updated_at', row.updated_at).eq('status', row.status).eq('property_id', row.property_id);
    query = row.special_instructions === null ? query.is('special_instructions', null) : query.eq('special_instructions', row.special_instructions);
    query = row.external_source === null ? query.is('external_source', null) : query.eq('external_source', row.external_source);
    query = row.external_id === null ? query.is('external_id', null) : query.eq('external_id', row.external_id);
    query = row.created_by === null ? query.is('created_by', null) : query.eq('created_by', row.created_by);
    query = row.cleaner_id === null ? query.is('cleaner_id', null) : query.eq('cleaner_id', row.cleaner_id);
    if (schedule) query = query.is('checked_in_at', null).is('checked_out_at', null).is('submitted_at', null);
    else query = query.eq('submitted_at', row.submitted_at!).eq('checked_out_at', row.checked_out_at!);
    // The unique id bounds the UPDATE. PostgREST mutation limits require an order
    // and are unnecessary here; maybeSingle truthfully distinguishes zero matches.
    const response = await bounded(query.select('id').abortSignal(context.signal).maybeSingle(), context.signal, 'conditional job save');
    checkPermission(response);
    if (response.error) throw new OpsReadError('OPS conditional job save could not be confirmed. Refresh before retrying.');
    if (!response.data || response.data.id !== row.id) throw new OpsMutationError('This OPS job changed before saving. Nothing was updated; refresh the current record.', 'conflict');
    context.saved(row.id);
  }
  async function offer(row: NativeJob, cleanerId: string, context: WriteContext) {
    await authorize(context.signal); checkOwner(context.caller, context.version, context.signal);
    await target(cleanerId, context.signal);
    const latest = await jobById(row.id, context.signal);
    if (!latest || !testJob(latest, context.caller) || !openJob(latest) || latest.cleaner_id !== cleanerId || latest.updated_at !== row.updated_at) throw new OpsMutationError('Saved, but the record changed before its offer. Refresh; no offer was sent.', 'conflict');
    // Native RPC is non-idempotent and lacks CAS. One explicit call only. There is
    // necessarily a small read/RPC race; no false atomicity or exact retry claim.
    checkOwner(context.caller, context.version, context.signal);
    const response = await bounded(ops.rpc('admin_offer_job', { p_job_id: row.id, p_cleaner: cleanerId }).abortSignal(context.signal), context.signal, 'job offer');
    checkPermission(response);
    if (response.error) throw new OpsMutationError('The job offer could not be confirmed. It may not have been sent; refresh to inspect offer status. No offer was retried.', 'storage');
  }
  async function download(pointer: OpsMediaPointer, remaining: number, caller: string, version: number, signal: AbortSignal): Promise<MediaRecord> {
    checkOwner(caller, version, signal);
    const limit = Math.min(remaining, pointer.bucket === 'receipts' ? OPS_READ_LIMITS.receiptBytes : OPS_READ_LIMITS.mediaBytes);
    // SDK 2.120.0 supports streaming. No confidential browser HTTP cache or Blob cache.
    const response = await bounded(ops.storage.from(pointer.bucket).download(pointer.path, {}, { cache: 'no-store', signal }).asStream(), signal, 'associated stored media download');
    checkPermission(response);
    if (response.error || !response.data || typeof response.data.getReader !== 'function') readFailure('associated stored media download');
    const reader = response.data.getReader();
    const parts: Uint8Array<ArrayBuffer>[] = [];
    let size = 0, complete = false;
    try {
      for (;;) {
        checkOwner(caller, version, signal);
        const chunk = await bounded(reader.read(), signal, 'stored media stream');
        if (chunk.done) { complete = true; break; }
        if (!(chunk.value instanceof Uint8Array)) readFailure('stored media stream bytes');
        size += chunk.value.byteLength;
        if (size > limit) readFailure('stored media byte bound');
        parts.push(new Uint8Array(chunk.value));
      }
    } finally { if (!complete) void reader.cancel().catch(() => {}); reader.releaseLock(); }
    if (size === 0) readFailure('empty associated stored media');
    const head = new Uint8Array(Math.min(size, 32));
    let copied = 0;
    for (const part of parts) { const length = Math.min(part.length, head.length - copied); head.set(part.subarray(0, length), copied); copied += length; if (copied === head.length) break; }
    const ascii = (start: number, end: number) => String.fromCharCode(...head.subarray(start, end));
    const type = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff ? 'image/jpeg' : ascii(1, 4) === 'PNG' && head[0] === 137 ? 'image/png' : ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP' ? 'image/webp' : ascii(4, 8) === 'ftyp' && /hei[cfx]|hevc|mif1/.test(ascii(8, 12)) ? 'image/heic' : ascii(4, 8) === 'ftyp' ? (ascii(8, 12) === 'qt  ' ? 'video/quicktime' : 'video/mp4') : head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3 ? 'video/webm' : null;
    if (!type) readFailure('unrecognized stored media bytes');
    if (pointer.bucket === 'receipts' && !type.startsWith('image/')) readFailure('receipt media type contract');
    const blob = new Blob(parts, { type });
    checkOwner(caller, version, signal);
    // No storage keys/URLs are returned by getMedia; Blob type/size come from bytes.
    return { id: pointer.id, jobId: pointer.jobId, scope: pointer.scope, key: pointer.key, name: `ops-stored-${pointer.id.replace(/[^\w-]/g, '-')}`, type, size: blob.size, caption: pointer.caption, createdAt: pointer.createdAt, ...(pointer.order === undefined ? {} : { order: pointer.order }), blob };
  }
  return {
    getSnapshot: () => operation<ManagerSnapshot>((caller, version, signal) => snapshotFor(caller, version, signal)),
    getMedia: (jobId) => operation<MediaRecord[]>(async (caller, version, signal) => {
      if (typeof jobId !== 'string' || !OPS_UUID.test(jobId)) throw new OpsReadError('A valid current OPS job identity is required for stored media.', 'validation');
      // Re-read associations, never download from an earlier snapshot or caller cache.
      const graph = createOpsGraph(await readCore(caller, version, signal));
      const pointers = opsMediaForJob(graph, jobId);
      if (pointers.length > OPS_READ_LIMITS.mediaPerJob) readFailure('job media count bound');
      const media: MediaRecord[] = []; let bytes = 0;
      for (const pointer of pointers) {
        const record = await download(pointer, OPS_READ_LIMITS.totalMediaBytes - bytes, caller, version, signal);
        bytes += record.size; media.push(record);
      }
      return media;
    }),
    createManual: (input) => writeOperation(async (context) => {
      uuid(input.requestId, 'manual job request');
      const start = timestamp(input.scheduledStartAt), end = timestamp(input.scheduledEndAt);
      const duration = (Date.parse(end) - Date.parse(start)) / 60000;
      if (duration < 1 || duration > 24 * 60) throw new OpsMutationError('The manual test job must last between 1 minute and 24 hours; an end time is required.');
      if (typeof input.note !== 'string' || input.note.length > 2000) throw new OpsMutationError('Keep the manual assignment note within 2000 characters.');
      await property(input.propertyId, context.signal); await target(input.cleanerId, context.signal);
      const notes = `${OPS_OWNER_TEST_NOTE}${input.note.trim() ? `\n${input.note.trim()}` : ''}`;
      const verifyExisting = (existing: NativeJob) => {
        if (existing.external_source !== OPS_OWNER_TEST_SOURCE || existing.external_id !== input.requestId || existing.created_by !== context.caller || existing.property_id !== input.propertyId || existing.cleaner_id !== input.cleanerId || Date.parse(existing.scheduled_start) !== Date.parse(start) || Date.parse(existing.scheduled_end) !== Date.parse(end) || existing.special_instructions !== notes) throw new OpsMutationError('This manual job UUID is already used by a different or changed record. Refresh; no duplicate was created.', 'conflict');
        context.saved(existing.id);
        return 'Existing manual test job verified by its UUID. No duplicate was created and no offer was resent. Inspect its current offer status.';
      };
      const existing = await jobById(input.requestId, context.signal);
      if (existing) return verifyExisting(existing);
      await authorize(context.signal); checkOwner(context.caller, context.version, context.signal);
      // Explicit PK + unique native external pair permit retry-by-identity without an
      // invented request ledger. No fees/payments, guest dates or booking records.
      const response = await bounded(ops.from('jobs').insert({ id: input.requestId, property_id: input.propertyId, cleaner_id: input.cleanerId,
        status: 'scheduled', scheduled_start: start, scheduled_end: end, est_duration_min: Math.round(duration),
        special_instructions: notes, external_source: OPS_OWNER_TEST_SOURCE, external_id: input.requestId, created_by: context.caller })
        .select('id').abortSignal(context.signal).maybeSingle(), context.signal, 'manual job creation');
      checkPermission(response);
      if (response.error || !response.data || response.data.id !== input.requestId) {
        const retry = await jobById(input.requestId, context.signal);
        if (retry) return verifyExisting(retry);
        throw new OpsMutationError('Manual job creation could not be confirmed. Retry only this same form/UUID to verify; do not create a replacement. No offer was sent by this attempt.', 'storage');
      }
      context.saved(input.requestId);
      if (Date.parse(start) > Date.now()) {
        const saved = await jobById(input.requestId, context.signal);
        if (!saved) throw new OpsReadError('Saved job could not be read before offering. No offer was sent.');
        await offer(saved, input.cleanerId, context);
        return 'Manual owner test job saved in RoyalSTR OPS; native cleaner offer requested. Cleanup tag retained. No reservation, guest message or payment was changed.';
      }
      return 'Manual owner test job saved in RoyalSTR OPS. Start is not in the future, so native Calendar behavior sends no offer. Cleanup tag retained; no reservation or payment changed.';
    }),
    assign: (input) => writeOperation(async (context) => {
      const row = await scopedJob(input.jobId, input.expectedRevision, context.caller, context.signal);
      if (!openJob(row)) throw new OpsMutationError('Only unstarted, unsubmitted test jobs can be assigned.');
      await target(input.cleanerId, context.signal);
      if (row.cleaner_id === input.cleanerId) return 'Current test assignment already matches. No save or duplicate offer was sent; inspect current offer status.';
      await updateJob(row, { cleaner_id: input.cleanerId, status: 'scheduled' }, context, true);
      if (Date.parse(row.scheduled_start) > Date.now()) {
        const saved = await jobById(row.id, context.signal);
        if (!saved) throw new OpsReadError('Saved assignment could not be read before offering. No offer was sent.');
        await offer(saved, input.cleanerId, context);
        return 'Test assignment saved in RoyalSTR OPS; native cleaner offer requested. Existing reservations and payments were not changed.';
      }
      return 'Test assignment saved in RoyalSTR OPS. Start is not in the future, so no new offer was sent. Existing reservations and payments were not changed.';
    }),
    reschedule: (input) => writeOperation(async (context) => {
      const row = await scopedJob(input.jobId, input.expectedRevision, context.caller, context.signal);
      if (!openJob(row)) throw new OpsMutationError('Only unstarted, unsubmitted test jobs can be rescheduled.');
      const start = timestamp(input.scheduledStartAt), duration = Date.parse(row.scheduled_end) - Date.parse(row.scheduled_start);
      if (duration < 60000 || duration > 24 * 60 * 60000) throw new OpsMutationError('The existing test duration must be between 1 minute and 24 hours to preserve it.');
      if (Date.parse(start) === Date.parse(row.scheduled_start)) return 'The current test start time already matches. Nothing was changed.';
      await updateJob(row, { scheduled_start: start, scheduled_end: new Date(Date.parse(start) + duration).toISOString() }, context, true);
      return 'Test job rescheduled in RoyalSTR OPS, preserving its duration. Native cleaner change notices may run. No guest dates, reservations or payments were changed.';
    }),
    cancel: (input) => writeOperation(async (context) => {
      const row = await scopedJob(input.jobId, input.expectedRevision, context.caller, context.signal);
      if (!openJob(row)) throw new OpsMutationError('Only unstarted, unsubmitted test jobs can be cancelled. Recorded work is preserved.');
      await updateJob(row, { status: 'cancelled' }, context, true);
      return 'Test job cancelled in RoyalSTR OPS, not deleted. Native cleaner notices may run. No reservation or payment was changed; cleanup provenance remains.';
    }),
    review: (input) => writeOperation(async (context) => {
      if (input.status !== 'approved') throw new OpsMutationError('Native correction decision plus room reopening is not available in this adapter. Use existing OPS administration; no evidence was changed.', 'unsupported');
      if (typeof input.note !== 'string' || input.note.length > 2000) throw new OpsMutationError('Keep the QC approval note within 2000 characters.');
      const row = await scopedJob(input.jobId, input.expectedRevision, context.caller, context.signal);
      if (!approvableJob(row)) throw new OpsMutationError('Native approval requires a current submitted test job awaiting QC with recorded check in and check out.');
      const note = input.note.trim();
      const changes: Record<string, unknown> = { status: 'approved' };
      if (note) {
        const instructions = `${row.special_instructions ?? ''}${row.special_instructions ? '\n\n' : ''}${OPS_QC_NOTE}\n${note}`;
        if (instructions.length > 16000) throw new OpsMutationError('Existing instructions plus this QC note exceed the supported note bound. Nothing was changed.');
        changes.special_instructions = instructions;
      }
      await updateJob(row, changes, context, false);
      return `Native QC status approved in RoyalSTR OPS. ${note ? 'Approval note appended to existing job special instructions as a current mutable note, not immutable QC history. ' : ''}Cleaner readiness, evidence, fees and payment status are unchanged. No immutable submission or durable review ledger is claimed.`;
    }),
    retryReview: async () => denied('No OPS review is queued. Refresh the current test job before an explicit native approval; no decision or offer is automatically retried.'), hasPendingReview: () => false,
    dispose,
  };
}
