import type { SupabaseClient } from '@supabase/supabase-js'

type Row = Record<string, any>
type Dependencies = {
  call: (name: string, args: Row, client?: SupabaseClient) => Promise<any>
  demand: (ok: unknown, message: string, code?: string, status?: number) => void
  id: (value: unknown) => boolean
}
type Launch = {
  session: { id: string; token: string; job_id: string; cleaner_id: string; property_id: string }
  clock: { checked_in_at: string | null; checked_out_at: string | null }
}
const encoder = new TextEncoder()
const hex = (bytes: Uint8Array) => Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('')
const clockValue = (value: unknown): value is string | null => value === null || (
  typeof value === 'string' && /^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d(?::?\d\d)?)$/.test(value) && Number.isFinite(Date.parse(value)))

/** Caller must run managerAdmin(req) before AND after open(), and pass a fresh
 * Supabase client bearing that same administrator JWT (never the service client).
 * serverSecret is the existing server-only SUPABASE_SERVICE_ROLE_KEY. It is used
 * only as an HMAC key: neither it, the admin JWT nor a cleaner JWT is returned.
 * The token is stable across reopen/devices; candidate metadata UUIDs are not.
 * SQL, not caller-supplied cleaner/property IDs, confirms the current assignment.
 * No account provisioning, auth-session replacement, clocking or invitation UI. */
export function createAdminTestLaunch({ call, demand, id }: Dependencies) {
  return async function open(body: Row, nativeAdminClient: SupabaseClient, serverSecret: string): Promise<Launch> {
    demand(body && body.action === 'admin_open_job' && id(body.job_id), 'Select an actual Calendar job.', 'INVALID_REQUEST', 400)
    demand(nativeAdminClient && typeof nativeAdminClient.rpc === 'function', 'An authenticated OPS administrator client is required.', 'NOT_ALLOWED', 403)
    demand(typeof serverSecret === 'string' && serverSecret.length >= 32, 'The internal launch service is unavailable.', 'SERVER_AUTH', 503)
    const job = (body.job_id as string).toLowerCase()
    let token: string, linkHash: string, tokenHash: string
    try {
      const key = await crypto.subtle.importKey('raw', encoder.encode(serverSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
      const sign = async (domain: string) => new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(`${domain}\u0000${job}`)))
      token = btoa(String.fromCharCode(...await sign('tenouttaten.admin-calendar-session.v1'))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
      linkHash = hex(await sign('tenouttaten.admin-calendar-link.v1'))
      tokenHash = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(token))))
    } catch {
      demand(false, 'The internal launch service is unavailable.', 'SERVER_AUTH', 503)
      throw new Error('Internal launch unavailable.')
    }
    let receipt: Row
    try {
      receipt = await call('tenouttaten_internal_open_calendar_job', {
        p_job: job, p_session: crypto.randomUUID(), p_link: crypto.randomUUID(),
        p_link_hash: linkHash, p_token_hash: tokenHash,
      }, nativeAdminClient)
    } catch (error) {
      // Database errors can contain parameter values, JWTs or provider diagnostics.
      // Never forward arbitrary messages/details, even when the caller is an admin.
      const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : ''
      const denied = code === '42501' || code === 'NOT_ALLOWED' || code === 'SIGN_IN'
      demand(false, denied ? 'OPS did not authorize opening this Calendar job. Check the active administrator, assigned cleaner and saved job state.' : 'The selected Calendar job could not be confirmed as open. Refresh its saved state before retrying; no replacement job was requested.', denied ? 'NOT_ALLOWED' : 'ADMIN_OPEN_UNCERTAIN', denied ? 403 : 409)
      throw new Error('Internal launch unconfirmed.')
    }
    demand(receipt && !Array.isArray(receipt) && id(receipt.id) && id(receipt.link_id)
      && receipt.job_id === job && id(receipt.property_id) && id(receipt.cleaner_id)
      && (receipt.home_id === null || id(receipt.home_id))
      && (receipt.launch_kind === 'seton_invite' && receipt.launched_by === null
        || receipt.launch_kind === 'admin_job' && id(receipt.launched_by))
      && clockValue(receipt.checked_in_at) && clockValue(receipt.checked_out_at),
    'The selected job and delegated cleaner assignment were not confirmed. Refresh before retrying.', 'ADMIN_OPEN_UNCERTAIN', 409)
    // Explicit projection, not a spread: hashes, link keys, provider tokens and any
    // unexpected RPC fields are never exposed in the browser-facing receipt.
    return {
      session: { id: receipt.id, token, job_id: job, cleaner_id: receipt.cleaner_id, property_id: receipt.property_id },
      clock: { checked_in_at: receipt.checked_in_at, checked_out_at: receipt.checked_out_at },
    }
  }
}
