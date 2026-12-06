import { FunctionsHttpError, type SupabaseClient } from '@supabase/supabase-js';
import { getExplicitOpsClient, inspectOpsClientInputs } from '../manager/opsAuth';

export const INTERNAL_NAMESPACE = 'tenouttaten.internal.v1';
export const INTERNAL_SMS_BODY = 'TenOuttaTen internal test for The Seton Social. This is a test message.';
const LINK_KEY = /^[0-9a-f]{64}$/i;
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export interface InternalSession { id: string; token: string; job_id: string; cleaner_id: string; property_id: string }
export interface InternalClock { checked_in_at: string | null; checked_out_at: string | null }
export interface InternalBootstrap { session: InternalSession; clock: InternalClock }
export interface RemoteError { message: string; code?: string; status?: number; statusCode?: string | number; name?: string }
export interface RemoteResult<T = unknown> { data: T | null; error: RemoteError | null }
export class InternalHttpError extends Error {
  constructor(message: string, readonly status: number, readonly payload: unknown) { super(message); this.name = 'InternalHttpError'; }
}
function messageOf(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== 'object') return fallback;
  const value = payload as { message?: unknown; error?: unknown };
  if (typeof value.error === 'string') return value.error;
  if (value.error && typeof value.error === 'object' && 'message' in value.error && typeof value.error.message === 'string') return value.error.message;
  return typeof value.message === 'string' ? value.message : fallback;
}
function remoteError(payload: unknown, status: number): RemoteError {
  const body = payload as { error?: RemoteError } | null;
  return { ...(body?.error && typeof body.error === 'object' ? body.error : {}), message: messageOf(payload, `The internal test server returned HTTP ${status}.`), status, statusCode: status };
}
export function validateInternalSession(value: unknown): InternalSession {
  const session = value as Partial<InternalSession> | null;
  if (!session || !['id', 'job_id', 'cleaner_id', 'property_id'].every(key => typeof session[key as keyof InternalSession] === 'string' && UUID.test(session[key as keyof InternalSession]!)) || typeof session.token !== 'string' || session.token.length < 32) throw new Error('The server did not return an actual internal test session and assigned UUIDs. No replacement job was created by this browser.');
  return session as InternalSession;
}
/** The fragment stays in the address bar for sharing; it is never sent as a URL/query parameter. */
export function readInternalInvite(): { linkKey: string; session: InternalSession | null } {
  const fragment = window.location.hash.slice(1);
  if (fragment && !LINK_KEY.test(fragment)) throw new Error('The invite fragment is not a valid internal test link. Open the complete /clean/try#… invitation.');
  const linkKey = fragment || localStorage.getItem(`${INTERNAL_NAMESPACE}.invite`) || '';
  if (!LINK_KEY.test(linkKey)) throw new Error('Open your complete internal test invitation. No profile, password, or schedule is required.');
  const savedInvite = localStorage.getItem(`${INTERNAL_NAMESPACE}.invite`);
  const raw = savedInvite === linkKey ? localStorage.getItem(`${INTERNAL_NAMESPACE}.session`) : null;
  let session: InternalSession | null = null;
  if (raw) { try { session = validateInternalSession(JSON.parse(raw)); } catch { /* Ask the server for a fresh session; no malformed local capability is trusted. */ } }
  return { linkKey, session };
}
export function persistInternalSession(linkKey: string, session: InternalSession): void {
  if (!LINK_KEY.test(linkKey)) throw new Error('Invalid invite.');
  validateInternalSession(session);
  localStorage.setItem(`${INTERNAL_NAMESPACE}.session:${session.id}`, JSON.stringify(session));
  localStorage.setItem(`${INTERNAL_NAMESPACE}.invite`, linkKey);
  localStorage.setItem(`${INTERNAL_NAMESPACE}.session`, JSON.stringify(session));
}
export function internalShareUrl(linkKey: string): string {
  if (!LINK_KEY.test(linkKey)) throw new Error('Invalid invite.');
  return `${window.location.origin}/clean/try#${linkKey}`;
}

export interface InternalTransport {
  request<T>(action: string, fields?: Record<string, unknown>, sessionToken?: string): Promise<T>;
  response(action: string, fields?: Record<string, unknown>, sessionToken?: string): Promise<Response>;
  storageUrl(value: string): string;
}
/** Existing OPS configuration is the only approved origin/public key. Never touch its real auth session. */
export function createInternalTransport(): InternalTransport {
  const configured = getExplicitOpsClient();
  if (!configured.ok) throw new Error(configured.error);
  const inputs = inspectOpsClientInputs(import.meta.env);
  if (!inputs.ok) throw new Error(inputs.error);
  const { url, key } = inputs.value;
  const response = (action: string, fields: Record<string, unknown> = {}, sessionToken?: string) => fetch(`${url}/functions/v1/tenouttaten-internal`, {
    method: 'POST', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
    headers: { 'Content-Type': 'application/json', apikey: key },
    body: JSON.stringify({ ...fields, action, ...(sessionToken ? { session_token: sessionToken } : {}) }),
  });
  return {
    response,
    async request<T>(action: string, fields: Record<string, unknown> = {}, sessionToken?: string): Promise<T> {
      const result = await response(action, fields, sessionToken);
      let payload: unknown;
      try { payload = await result.json(); } catch { throw new InternalHttpError('The internal test server returned an unreadable response. Nothing is assumed saved; read the current report before repeating a write.', result.status, null); }
      if (!result.ok) throw new InternalHttpError(messageOf(payload, `Internal test request refused (HTTP ${result.status}).`), result.status, payload);
      return payload as T;
    },
    storageUrl(value: string): string {
      const signed = new URL(value, url);
      if (signed.origin !== url || signed.username || signed.password || !signed.pathname.startsWith('/storage/v1/object/')) throw new Error('The server did not return a signed storage URL in the approved OPS project.');
      return signed.href;
    },
  };
}
export async function bootstrapInternal(transport: InternalTransport, linkKey: string, previous?: InternalSession | null): Promise<InternalBootstrap> {
  if (!LINK_KEY.test(linkKey)) throw new Error('A complete internal invitation is required.');
  const result = await transport.request<InternalBootstrap>('bootstrap', { link_key: linkKey }, previous?.token);
  validateInternalSession(result.session);
  if (!result.clock || !['checked_in_at', 'checked_out_at'].every(key => result.clock[key as keyof InternalClock] === null || typeof result.clock[key as keyof InternalClock] === 'string')) throw new Error('The server returned an invalid internal test clock.');
  return result;
}

interface QueryShape {
  table: string; select: string; filters: { column: string; op: 'eq'; value: unknown }[];
  order: { column: string; ascending: boolean }[]; offset: number; limit: number; single: boolean;
}
class RemoteQuery implements PromiseLike<RemoteResult> {
  private fields: QueryShape;
  private pending: Promise<RemoteResult> | null = null;
  constructor(table: string, private readonly execute: (shape: QueryShape) => Promise<RemoteResult>) { this.fields = { table, select: '', filters: [], order: [], offset: 0, limit: 200, single: false }; }
  select(columns: string) { this.fields.select = columns; return this; }
  eq(column: string, value: unknown) { this.fields.filters.push({ column, op: 'eq', value }); return this; }
  limit(limit: number) { this.fields.limit = limit; return this; }
  maybeSingle() { this.fields.single = true; return this; }
  single() { this.fields.single = true; return this; }
  order(column: string, options: { ascending?: boolean } = {}) { this.fields.order.push({ column, ascending: options.ascending !== false }); return this; }
  range(from: number, to: number) { this.fields.offset = from; this.fields.limit = to - from + 1; return this; }
  then<TResult1 = RemoteResult, TResult2 = never>(onfulfilled?: ((value: RemoteResult) => TResult1 | PromiseLike<TResult1>) | null, onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null): PromiseLike<TResult1 | TResult2> {
    this.pending ??= this.execute(structuredClone(this.fields));
    return this.pending.then(onfulfilled, onrejected);
  }
}
/** Structural SDK facade: EVERY auth/query/RPC/function/storage operation goes to the server.
 * Its access_token is a capability for this facade, NOT a Supabase JWT or a production login.
 */
export function createInternalSdkFacade(transport: InternalTransport, session: InternalSession): SupabaseClient {
  validateInternalSession(session);
  async function operation<T>(action: string, fields: Record<string, unknown>): Promise<RemoteResult<T>> {
    try { return await transport.request<RemoteResult<T>>(action, fields, session.token); }
    catch (error) { if (error instanceof InternalHttpError) return { data: null, error: remoteError(error.payload, error.status) }; throw error; }
  }
  async function getUser() {
    const result = await operation<{ user: { id: string } }>('auth', {});
    if (!result.error && result.data?.user.id !== session.cleaner_id) return { data: { user: null }, error: { message: 'Internal capability identity no longer matches this test job.', status: 403 } };
    return { data: { user: result.data?.user ?? null }, error: result.error };
  }
  const sdk = {
    auth: {
      getUser,
      async getSession() {
        const result = await getUser();
        return { data: { session: !result.error && result.data.user ? { user: result.data.user, access_token: session.token } : null }, error: result.error };
      },
    },
    from: (table: string) => new RemoteQuery(table, shape => operation('query', { ...shape })),
    rpc: (name: string, args: Record<string, unknown>) => operation('rpc', { name, args }),
    functions: {
      async invoke(name: string, options: { body: unknown }) {
        if (name !== 'cleaner-analyzer') throw new Error('Only the existing cleaner-analyzer is authorized by this internal facade.');
        const response = await transport.response('analyzer', { body: options.body }, session.token);
        // Preserve the actual HTTP status and exact gateway error envelope for productionApi.
        if (!response.ok) return { data: null, error: new FunctionsHttpError(response) };
        return { data: await response.json(), error: null };
      },
    },
    storage: {
      from: (bucket: string) => ({
        async upload(path: string, blob: Blob, options: { contentType?: string; upsert?: boolean } = {}): Promise<RemoteResult<{ path: string }>> {
          if (!(blob instanceof Blob) || !blob.size || options.upsert) throw new Error('Only a real, nonempty upload without overwriting is permitted.');
          const signed = await operation<{ signedUrl: string; token: string; path: string }>('upload', { bucket, path, size: blob.size, type: options.contentType ?? blob.type });
          if (signed.error) return { data: null, error: signed.error };
          if (!signed.data || signed.data.path !== path || !signed.data.token) throw new Error('The signed upload response did not match the requested path.');
          const uploadUrl = new URL(transport.storageUrl(signed.data.signedUrl));
          if (uploadUrl.searchParams.has('token') && uploadUrl.searchParams.get('token') !== signed.data.token) throw new Error('The signed URL token did not match the server reservation.');
          uploadUrl.searchParams.set('token', signed.data.token);
          // Same multipart protocol as Supabase uploadToSignedUrl; no production JWT is used.
          const body = new FormData(); body.append('cacheControl', '0'); body.append('', blob, path.split('/').at(-1));
          const response = await fetch(uploadUrl.href, { method: 'PUT', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', headers: { 'x-upsert': 'false' }, body });
          if (!response.ok) { let payload: unknown = null; try { payload = await response.json(); } catch { /* Keep real HTTP refusal. */ } return { data: null, error: remoteError(payload, response.status) }; }
          const uploaded = await response.json() as { Key?: string };
          if (uploaded.Key !== `${bucket}/${path}`) throw new Error('Storage did not acknowledge the exact uploaded object. Verify the saved path before retrying.');
          return { data: { path }, error: null };
        },
        async download(path: string): Promise<RemoteResult<Blob>> {
          const signed = await operation<{ signedUrl: string }>('download', { bucket, path });
          if (signed.error) return { data: null, error: signed.error };
          if (!signed.data?.signedUrl) throw new Error('The private file URL was not returned.');
          const response = await fetch(transport.storageUrl(signed.data.signedUrl), { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' });
          if (!response.ok) return { data: null, error: remoteError(null, response.status) };
          return { data: await response.blob(), error: null };
        },
      }),
    },
  };
  return sdk as unknown as SupabaseClient;
}
