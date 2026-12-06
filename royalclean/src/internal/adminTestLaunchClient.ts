import type { SupabaseClient } from '@supabase/supabase-js';
import { getExplicitOpsClient } from '../manager/opsAuth';
import { INTERNAL_NAMESPACE, validateInternalSession } from './internalClient';
import type { InternalBootstrap, InternalSession, InternalTransport } from './internalClient';

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const CAPABILITY = /^[A-Za-z0-9_-]{43}$/;
const SESSION_FIELDS = ['id', 'token', 'job_id', 'cleaner_id', 'property_id'] as const;
function requireJobId(jobId: string): void {
  if (!UUID.test(jobId)) throw new Error('Open the selected Calendar job again. A single valid job UUID is required; no replacement job will be created.');
}
function jobSession(value: unknown): InternalSession {
  const session = validateInternalSession(value);
  if (!CAPABILITY.test(session.token)) throw new Error('A single job-scoped test capability is required. Production sign-in tokens are not accepted.');
  return { id: session.id, token: session.token, job_id: session.job_id, cleaner_id: session.cleaner_id, property_id: session.property_id };
}
export function sameTestSession(left: InternalSession, right: InternalSession): boolean {
  return SESSION_FIELDS.every(key => left[key] === right[key]);
}

/** A present but malformed/duplicate job parameter must never become an invite launch. */
export function readAdminTestJobId(search: string): string | null {
  const jobs = new URLSearchParams(search).getAll('job');
  if (!jobs.length) return null;
  if (jobs.length !== 1) throw new Error('Open one selected Calendar job at a time. Duplicate job parameters are not accepted.');
  requireJobId(jobs[0]);
  return jobs[0];
}

/** UUIDs come from fresh backend admin authority, not a fixed property or cleaner. */
export function validateAdminTestBootstrap(value: unknown, jobId: string): InternalBootstrap {
  requireJobId(jobId);
  const result = value as Partial<InternalBootstrap> | null;
  const session = jobSession(result?.session);
  if (session.job_id !== jobId) throw new Error('The server did not authorize this exact Calendar job. No substitute job was opened.');
  const clock = result?.clock;
  const timestamp = (value: unknown) => value === null || (typeof value === 'string' && Number.isFinite(Date.parse(value)));
  if (!clock || !timestamp(clock.checked_in_at) || !timestamp(clock.checked_out_at) || (clock.checked_out_at !== null && (clock.checked_in_at === null || Date.parse(clock.checked_out_at) < Date.parse(clock.checked_in_at)))) throw new Error('The server returned an invalid actual test clock. No clock time was invented.');
  // Keep only the internal capability contract, never extra server/auth fields.
  return { session, clock: { checked_in_at: clock.checked_in_at, checked_out_at: clock.checked_out_at } };
}

/** Separate from the private invitation and its generic session; never used as admin authority. */
export function persistAdminTestSession(jobId: string, session: InternalSession): void {
  const validated = validateAdminTestBootstrap({ session, clock: { checked_in_at: null, checked_out_at: null } }, jobId);
  localStorage.setItem(`${INTERNAL_NAMESPACE}.admin.job:${jobId}`, JSON.stringify(validated.session));
}

/** Strict contract: /clean/try#test=<unpadded base64url UTF-8 JSON InternalSession>.
 * All five exact fields are required; no JWT, query token, or generic invitation is accepted.
 */
export function readSharedTestSession(hash: string): InternalSession | null {
  if (!hash.startsWith('#test')) return null;
  const encoded = hash.match(/^#test=([A-Za-z0-9_-]{1,2048})$/)?.[1];
  if (!encoded) throw new Error('The cleaner test link is malformed. Open the complete same-job link; no invitation or new job will be used.');
  try {
    const json = atob(encoded.replaceAll('-', '+').replaceAll('_', '/'));
    if (btoa(json).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '') !== encoded) throw new Error('Noncanonical encoding.');
    const value: unknown = JSON.parse(json);
    if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== SESSION_FIELDS.length || !SESSION_FIELDS.every(key => Object.hasOwn(value, key))) throw new Error('Invalid session fields.');
    return jobSession(value);
  } catch {
    throw new Error('The cleaner test link does not contain a valid single-job capability. Request a new copy from your administrator; no replacement job will be created.');
  }
}

/** Copy only an already persisted, validated admin runtime. This performs no network/write action. */
export function cleanerTestShareUrl(jobId: string, runtimeSession: InternalSession, origin: string): string {
  const raw = localStorage.getItem(`${INTERNAL_NAMESPACE}.admin.job:${jobId}`);
  if (!raw) throw new Error('The authorized job session has not been saved on this device. Refresh this job session before copying its cleaner test link.');
  const saved = jobSession(JSON.parse(raw)), runtime = jobSession(runtimeSession);
  if (saved.job_id !== jobId || !sameTestSession(saved, runtime)) throw new Error('The saved job session no longer matches this open job. No link was copied.');
  const base = new URL(origin);
  if (!['https:', 'http:'].includes(base.protocol) || base.username || base.password || base.origin !== origin) throw new Error('A valid application origin is required.');
  const encoded = btoa(JSON.stringify(saved)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  return `${base.origin}/clean/try#test=${encoded}`;
}

/** No Auth call or bootstrap: the server must validate the capability and return its actual scope. */
export async function resumeSharedTestJob(transport: InternalTransport, previous: InternalSession): Promise<InternalBootstrap> {
  const expected = jobSession(previous);
  const result = validateAdminTestBootstrap(await transport.request<InternalBootstrap>('resume_job', {}, expected.token), expected.job_id);
  if (!sameTestSession(result.session, expected)) throw new Error('The server returned a changed job scope. Existing drafts remain untouched; request the current cleaner test link.');
  return result;
}

/** Reuse the native signed-in admin client. The server performs fresh admin/scope checks. */
export async function launchAdminTestJob(jobId: string, client?: SupabaseClient): Promise<InternalBootstrap> {
  requireJobId(jobId);
  if (!client) {
    const configured = getExplicitOpsClient();
    if (!configured.ok) throw new Error(configured.error);
    client = configured.value;
  }
  const before = await client.auth.getUser();
  const uid = before.data.user?.id;
  if (before.error || !uid) throw new Error('Your existing administrator session could not be verified. Return to Manager Dashboard; no cleaner account or password is needed.');
  const result = await client.functions.invoke('tenouttaten-internal', { body: { action: 'admin_open_job', job_id: jobId } });
  const after = await client.auth.getUser();
  if (after.error || after.data.user?.id !== uid) throw new Error('The administrator session changed while opening this job. Return to Manager Dashboard. No replacement job was opened by this browser.');
  if (result.error) throw new Error('The server could not authorize opening this selected job as its assigned cleaner. Return to Manager Dashboard and verify this job; no invitation or replacement job was created by this browser.');
  return validateAdminTestBootstrap(result.data, jobId);
}
