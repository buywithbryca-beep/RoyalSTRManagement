import type { SupabaseClient } from '@supabase/supabase-js';
import { validateFreshLocation, type FreshLocation } from '../services/attendanceLocation';

/** cleanerId is the actual current Auth actor, not necessarily the job assignee. */
export interface AttendanceScope { cleanerId: string; jobId: string }
export interface RecordedCheckIn { jobId: string; serverTimestamp: string; verification: string; recovered: boolean }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const JOB_FIELDS = 'id,cleaner_id,status,offer_status,checked_in_at,checkin_verification,external_source,created_by,special_instructions';

async function verifyActor(client: SupabaseClient, scope: AttendanceScope): Promise<boolean> {
  if (!UUID.test(scope.cleanerId) || !UUID.test(scope.jobId)) throw new Error('The actual actor or job identity is invalid. No attendance was recorded.');
  const user = await client.auth.getUser();
  if (user.error || user.data.user?.id !== scope.cleanerId) throw new Error('Your RoyalSTR account session changed or expired. Sign in again.');
  const session = await client.auth.getSession();
  if (session.error || session.data.session?.user.id !== scope.cleanerId || !session.data.session.access_token) throw new Error('Your RoyalSTR session does not match the actual actor. No attendance was recorded.');
  const profile = await client.from('profiles').select('id,role,active,must_change_password').eq('id', scope.cleanerId).limit(1).maybeSingle();
  if (profile.error || profile.data?.id !== scope.cleanerId || !['cleaner', 'admin'].includes(profile.data.role) || profile.data.active !== true || profile.data.must_change_password === true) throw new Error('An active authorized cleaner or administrator account is required. No attendance was recorded.');
  if (profile.data.role !== 'admin') return false;
  const admin = await client.rpc('is_admin');
  if (admin.error || admin.data !== true) throw new Error('OPS did not confirm active administrator authority. No attendance was recorded.');
  return true;
}
async function readJob(client: SupabaseClient, scope: AttendanceScope) {
  const administrator = await verifyActor(client, scope);
  let query = client.from('jobs').select(JOB_FIELDS).eq('id', scope.jobId);
  if (!administrator) query = query.eq('cleaner_id', scope.cleanerId);
  const result = await query.neq('status', 'cancelled').limit(1).maybeSingle();
  if (result.error || !result.data || result.data.id !== scope.jobId || (!administrator && result.data.cleaner_id !== scope.cleanerId)) throw new Error('Your authorized OPS job could not be verified. No replacement job was selected.');
  return { ...result.data as { id: string; cleaner_id: string; status: string; offer_status: string; checked_in_at: string | null; checkin_verification: string; external_source: string | null; created_by: string | null; special_instructions: string | null }, administrator };
}
function recorded(job: Awaited<ReturnType<typeof readJob>>, recovered: boolean): RecordedCheckIn | null {
  return job.status === 'in_progress' && job.checked_in_at && Number.isFinite(Date.parse(job.checked_in_at))
    ? { jobId: job.id, serverTimestamp: job.checked_in_at, verification: job.checkin_verification, recovered }
    : null;
}
/** Explicit existing cleaner offer acceptance; an administrator never accepts another worker's offer. */
export async function acceptAssignedJob(client: SupabaseClient, scope: AttendanceScope): Promise<void> {
  const job = await readJob(client, scope);
  if (job.administrator) throw new Error('Administrator job work does not accept or change the assigned worker’s offer.');
  if (job.status !== 'scheduled') throw new Error('This job is not available for acceptance. Refresh the assigned record.');
  if (job.offer_status === 'accepted') return;
  if (job.offer_status !== 'offered') throw new Error('OPS has not returned an open offer for this assigned job.');
  if (await verifyActor(client, scope)) throw new Error('Administrator job work does not change worker offers.');
  const result = await client.rpc('accept_job', { p_job_id: scope.jobId });
  const after = await readJob(client, scope);
  if (after.status === 'scheduled' && after.offer_status === 'accepted') return;
  throw new Error(result.error?.message || 'Offer acceptance was not confirmed. Refresh this same job before trying again.');
}
/** Actual foreground GPS; native server owns the window, geofence and timestamp.
 * Read after an ambiguous RPC instead of issuing a second check-in automatically.
 * Ordinary work uses no manual exception. Owner-authorized self-created practice
 * jobs may record a manual-pending admin start with real GPS, never verified attendance.
 */
export async function checkInAssignedJob(client: SupabaseClient, scope: AttendanceScope, location: FreshLocation): Promise<RecordedCheckIn> {
  const job = await readJob(client, scope);
  const prior = recorded(job, true);
  if (prior) return prior;
  if (job.status !== 'scheduled' || (!job.administrator && job.offer_status !== 'accepted')) throw new Error('An authorized scheduled job is required before check in. Cleaners must accept their assigned offer.');
  if (!job.administrator) {
    // This remains a cleaner-assignment rule, not an administrator impersonation query.
    await verifyActor(client, scope);
    const other = await client.from('jobs').select('id').eq('cleaner_id', scope.cleanerId).neq('status', 'cancelled').in('status', ['in_progress', 'corrections_required']).limit(2);
    if (other.error || !Array.isArray(other.data)) throw new Error('Active assignments could not be checked. Retry reading your assigned job.');
    if (other.data.some(row => row.id !== scope.jobId)) throw new Error('You already have another active assigned job. Finish it or ask Management to reconcile it before starting this job.');
  }
  const latest = await readJob(client, scope);
  const existing = recorded(latest, true);
  if (existing) return existing;
  if (latest.status !== 'scheduled' || (!latest.administrator && latest.offer_status !== 'accepted')) throw new Error('This job changed before check in. Refresh its actual record.');
  const fresh = validateFreshLocation(location);
  if (!fresh.ok) throw fresh.error;
  const ownerPractice = latest.administrator && latest.created_by === scope.cleanerId
    && ['analyzer_test', 'tenouttaten_test', 'tenouttaten-owner-test'].includes(latest.external_source ?? '')
    && latest.special_instructions?.startsWith('[TenOuttaTen owner phone test — cleanup required; not a guest reservation]') === true;
  const manualReason = ownerPractice ? 'Owner authorized practice clean. Real device GPS recorded; property location verification is not required during testing.' : null;
  let response: { data: unknown; error: { message: string } | null };
  try {
    response = await client.rpc('check_in', { p_job_id: scope.jobId, p_lat: fresh.value.latitude, p_lng: fresh.value.longitude, p_accuracy: fresh.value.accuracy, p_manual_reason: manualReason });
  } catch {
    const recovered = recorded(await readJob(client, scope), true);
    if (recovered) return recovered;
    throw new Error('The check-in response was interrupted and no server start is confirmed. Refresh this same job before retrying.');
  }
  const after = recorded(await readJob(client, scope), !!response.error);
  if (after) return after;
  if (response.error) throw new Error(response.error.message);
  const result = response.data as { ok?: boolean; verified?: boolean } | null;
  if (result?.ok === false) throw new Error('OPS did not verify your location at this property. Retry Location Verification at the property, or contact Management. No check-in timestamp is confirmed.');
  throw new Error('OPS did not return a recorded start for this job. Refresh the same record; do not start a second job to retry.');
}
