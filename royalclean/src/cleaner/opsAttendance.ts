import type { SupabaseClient } from '@supabase/supabase-js';
import { validateFreshLocation, type FreshLocation } from '../services/attendanceLocation';

export interface AttendanceScope { cleanerId: string; jobId: string }
export interface RecordedCheckIn { jobId: string; serverTimestamp: string; verification: string; recovered: boolean }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const JOB_FIELDS = 'id,cleaner_id,status,offer_status,checked_in_at,checkin_verification';

async function authorize(client: SupabaseClient, scope: AttendanceScope) {
  if (!UUID.test(scope.cleanerId) || !UUID.test(scope.jobId)) throw new Error('The assigned job identity is invalid. No attendance was recorded.');
  const user = await client.auth.getUser();
  if (user.error || user.data.user?.id !== scope.cleanerId) throw new Error('Your RoyalSTR cleaner session changed or expired. Sign in again.');
  const profile = await client.from('profiles').select('id,role,active,must_change_password').eq('id', scope.cleanerId).limit(1).maybeSingle();
  if (profile.error || profile.data?.id !== scope.cleanerId || profile.data.role !== 'cleaner' || profile.data.active !== true || profile.data.must_change_password === true) throw new Error('An active authorized cleaner account is required. No attendance was recorded.');
  return readJob(client, scope);
}
async function readJob(client: SupabaseClient, scope: AttendanceScope) {
  const result = await client.from('jobs').select(JOB_FIELDS).eq('id', scope.jobId).eq('cleaner_id', scope.cleanerId).neq('status', 'cancelled').limit(1).maybeSingle();
  if (result.error || !result.data || result.data.id !== scope.jobId || result.data.cleaner_id !== scope.cleanerId) throw new Error('Your assigned OPS job could not be verified. No replacement job was selected.');
  return result.data as { id: string; cleaner_id: string; status: string; offer_status: string; checked_in_at: string | null; checkin_verification: string };
}
function recorded(job: Awaited<ReturnType<typeof readJob>>, recovered: boolean): RecordedCheckIn | null {
  return job.status === 'in_progress' && job.checked_in_at && Number.isFinite(Date.parse(job.checked_in_at))
    ? { jobId: job.id, serverTimestamp: job.checked_in_at, verification: job.checkin_verification, recovered }
    : null;
}
/** Explicit existing offer acceptance. No booking, guest or payment operation. */
export async function acceptAssignedJob(client: SupabaseClient, scope: AttendanceScope): Promise<void> {
  const job = await authorize(client, scope);
  if (job.status !== 'scheduled') throw new Error('This job is not available for acceptance. Refresh the assigned record.');
  if (job.offer_status === 'accepted') return;
  if (job.offer_status !== 'offered') throw new Error('OPS has not returned an open offer for this assigned job.');
  const result = await client.rpc('accept_job', { p_job_id: scope.jobId });
  const after = await readJob(client, scope);
  if (after.status === 'scheduled' && after.offer_status === 'accepted') return;
  throw new Error(result.error?.message || 'Offer acceptance was not confirmed. Refresh this same job before trying again.');
}
/** Actual foreground GPS; native server owns the window, geofence and timestamp.
 * Read after an ambiguous RPC instead of issuing a second check-in automatically.
 * Normal check-in uses no manual exception, synthetic coordinates or client time.
 */
export async function checkInAssignedJob(client: SupabaseClient, scope: AttendanceScope, location: FreshLocation): Promise<RecordedCheckIn> {
  const job = await authorize(client, scope);
  const prior = recorded(job, true);
  if (prior) return prior;
  if (job.status !== 'scheduled' || job.offer_status !== 'accepted') throw new Error('An accepted scheduled job is required before check in.');
  const other = await client.from('jobs').select('id').eq('cleaner_id', scope.cleanerId).neq('status', 'cancelled').in('status', ['in_progress', 'corrections_required']).limit(2);
  if (other.error || !Array.isArray(other.data)) throw new Error('Active assignments could not be checked. Retry reading your assigned job.');
  if (other.data.some(row => row.id !== scope.jobId)) throw new Error('You already have another active assigned job. Finish it or ask Management to reconcile it before starting this job.');
  const fresh = validateFreshLocation(location);
  if (!fresh.ok) throw fresh.error;
  let response: { data: unknown; error: { message: string } | null };
  try {
    response = await client.rpc('check_in', { p_job_id: scope.jobId, p_lat: fresh.value.latitude, p_lng: fresh.value.longitude, p_accuracy: fresh.value.accuracy, p_manual_reason: null });
  } catch {
    const recovered = recorded(await readJob(client, scope), true);
    if (recovered) return recovered;
    throw new Error('The check-in response was interrupted and no server start is confirmed. Refresh this same assigned job before retrying.');
  }
  const after = recorded(await readJob(client, scope), !!response.error);
  if (after) return after;
  if (response.error) throw new Error(response.error.message);
  const result = response.data as { ok?: boolean; verified?: boolean } | null;
  if (result?.ok === false) throw new Error('OPS did not verify your location at this property. Retry Location Verification at the property, or contact Management. No check-in timestamp is confirmed.');
  throw new Error('OPS did not return a recorded start for this job. Refresh the same assigned record; do not start a second job to retry.');
}
