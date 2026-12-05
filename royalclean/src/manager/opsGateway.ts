import type { SupabaseClient } from '@supabase/supabase-js';
import type { ManagerAdapter, ManagerJournalEntry, ManagerResult, ManagerSnapshot } from './model';
import type { MediaRecord } from '../services/practiceMedia';
import { createOpsGraph, mapOpsSnapshot, opsMediaForJob } from './opsMapping';
import { OPS_READ_SCHEMA, OPS_UUID, OpsReadError, decodeOpsRows, readFailure } from './opsReadTypes';
import type { OpsMediaPointer, OpsRows, OpsTable, OpsRow } from './opsReadTypes';

export const OPS_MANAGER_UNAVAILABLE = 'Live OPS manager operations are unsupported without a configured authenticated client. OPS source at e5bc5b0 has been inspected; PROJECT_STANDARDS is absent; deployed schema and authorization policies remain unverified, project origin/key configuration is resolved, and real test sessions/authenticated end to end parity remain unverified. Public auth settings reachability is not authenticated business data verification.';
export const OPS_MANAGER_AUTH_FAILURE = 'OPS authentication changed or could not be authorized. Sign in again as an active admin to retry with a new adapter.';
export const OPS_STORAGE_ORIGIN = 'https://gshyqoxhlzlcscvpecah.supabase.co';
export const OPS_READ_LIMITS = Object.freeze({ pageSize: 200, rowsPerTable: 10000, totalRows: 50000, signedPaths: 1000, signedConcurrency: 4, mediaPerJob: 200, mediaBytes: 100 * 1024 * 1024, receiptBytes: 10 * 1024 * 1024, totalMediaBytes: 128 * 1024 * 1024, operationMs: 90000, signedSeconds: 3600, signedCacheMs: 50 * 60000 });
const MUTATION_GAPS = {
  assign: 'OPS assignment is unsupported: admin_offer_job has no expectedRevision/idempotency key, open state or active/test target guard, and repeated offers send fresh notifications; native Calendar update plus offer is not atomic.',
  createManual: 'OPS manual creation is unsupported: native jobs INSERT does not consume requestId or deduplicate retries; scheduled_end is required, and creation plus offer is not atomic.',
  reschedule: 'OPS rescheduling is unsupported: CURRENT native Calendar operations do not implement expectedRevision/open state CAS or exact retry, a standalone start only/end duration rule or Hospitable manual override protection. PostgREST can predicate UPDATE on actual updated_at, but that is not the inspected Calendar contract or exact retry; native triggers send change notifications.',
  cancel: 'OPS cancellation is unsupported: CURRENT native Calendar cancellation does not implement expectedRevision/open state CAS, exact retry or a server immutable work transition guard. PostgREST can predicate UPDATE on actual updated_at, but native UI restrictions and current operations are not that safe contract; triggers notify cleaners.',
  review: 'OPS QC review is unsupported: native approval is a direct status UPDATE without expectedRevision, durable reviewer/note/decision ID, immutable submission version or atomic correction/reopening contract.',
  retryReview: 'OPS QC retry is unsupported: no durable retained decision/idempotent review command or immutable submission version exists; no decision is queued or retried.',
} as const;
function denied<T>(error: string, code: 'unsupported' | 'auth' | 'storage' | 'validation' = 'unsupported'): ManagerResult<T> { return { ok: false, code, error }; }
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

/** Same OPS Supabase client/session supplied by the host; never constructs a client or writes. */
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
      if (profile.error || !profile.data || profile.data.id !== id || profile.data.role !== 'admin' || profile.data.active !== true) throw new OpsReadError('OPS manager reads require the current server profile to be active and admin.', 'auth');
      const admin = await bounded(ops.rpc('is_admin').abortSignal(signal), signal, 'is_admin authorization', 'auth');
      if (admin.error || admin.data !== true) throw new OpsReadError('OPS server is_admin() did not authorize manager reads.', 'auth');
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
      let query = ops.from(table).select(Object.keys(OPS_READ_SCHEMA[table]).join(','), { count: 'exact' }).order('id', { ascending: true });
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
    getSnapshot: () => operation<ManagerSnapshot>(async (caller, version, signal) => {
      const graph = createOpsGraph(await readCore(caller, version, signal));
      const entries = await journal(signal);
      return mapOpsSnapshot(graph, caller, new Date().toISOString(), entries, signer(caller, version, signal));
    }),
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
    assign: async () => denied(MUTATION_GAPS.assign), createManual: async () => denied(MUTATION_GAPS.createManual),
    reschedule: async () => denied(MUTATION_GAPS.reschedule), cancel: async () => denied(MUTATION_GAPS.cancel),
    review: async () => denied(MUTATION_GAPS.review), retryReview: async () => denied(MUTATION_GAPS.retryReview), hasPendingReview: () => false,
    dispose,
  };
}
