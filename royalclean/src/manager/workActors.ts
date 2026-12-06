import type { ManagerJob, ManagerSnapshot, ManagerWorkActor } from './model';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('The saved work actor response is invalid.');
  return value as Record<string, unknown>;
}
function actor(value: unknown, id: unknown, timestamp: string | null): ManagerWorkActor | null {
  if (value === null) {
    if (id !== null) throw new Error('The saved work actor response is inconsistent.');
    return null;
  }
  const row = object(value);
  if (typeof row.actor_id !== 'string' || !UUID.test(row.actor_id) || row.actor_id !== id ||
      !(row.full_name === null || (typeof row.full_name === 'string' && row.full_name.length <= 4096)) ||
      !(row.role === null || row.role === 'admin' || row.role === 'cleaner') ||
      typeof row.at !== 'string' || !Number.isFinite(Date.parse(row.at)) || !timestamp ||
      Date.parse(row.at) !== Date.parse(timestamp)) throw new Error('The saved clock and its actor could not be matched.');
  return { id: row.actor_id, fullName: row.full_name, currentRole: row.role, at: row.at, provenance: 'native_audit' };
}

/** Exact requested jobs only. This is not a directory lookup or an assignment fallback. */
export function applyNativeWorkActors(snapshot: ManagerSnapshot, payload: unknown, requested: readonly string[]): ManagerSnapshot {
  if (requested.length > 200 || new Set(requested).size !== requested.length || requested.some((id) => !UUID.test(id))) throw new Error('Invalid work actor request.');
  const result = object(payload);
  if (!Array.isArray(result.jobs) || result.jobs.length !== requested.length) throw new Error('Saved work actors are incomplete.');
  const expected = new Set(requested);
  const jobs = new Map(snapshot.jobs.map((job) => [job.id, job]));
  const updates = new Map<string, ManagerJob>();
  for (const value of result.jobs) {
    const row = object(value);
    if (typeof row.job_id !== 'string' || !expected.has(row.job_id) || updates.has(row.job_id)) throw new Error('Saved work actor job scope changed.');
    const job = jobs.get(row.job_id);
    if (!job?.native || !job.recordedAttendance) throw new Error('The native job clock is unavailable.');
    const saved = job.recordedAttendance;
    const checkinActor = actor(row.checkin, row.checkin_actor_id, saved.checkin.serverTimestamp);
    const checkoutActor = actor(row.checkout, row.checkout_actor_id, saved.checkout.serverTimestamp);
    updates.set(job.id, { ...job, recordedAttendance: { ...saved,
      checkin: { ...saved.checkin, actor: checkinActor }, checkout: { ...saved.checkout, actor: checkoutActor } } });
  }
  return { ...snapshot, jobs: snapshot.jobs.map((job) => updates.get(job.id) ?? job) };
}

export function workActorLabel(actor: ManagerWorkActor | null | undefined): string {
  if (!actor) return 'Not recorded in clock audit';
  const name = actor.fullName || `Account ${actor.id}`;
  const role = actor.currentRole === 'admin' ? 'administrator' : actor.currentRole === 'cleaner' ? 'cleaner' : 'profile unavailable';
  return `${name} · ${role === 'profile unavailable' ? role : `current ${role} profile`}`;
}

/** Narrow identity-only export. Never return GPS, locations, manual reasons, or consent metadata. */
export function workActorCsvFields(job: ManagerJob): string[] {
  return [job.recordedAttendance?.checkin.actor, job.recordedAttendance?.checkout.actor].flatMap((value) => [
    value?.id || 'Not recorded', value?.fullName || 'Not recorded', value?.currentRole || 'Not recorded',
  ]);
}

/** Both clock boundaries must match; a job duration is not proof of every person's work hours. */
export function hasAttributedClockDuration(job: ManagerJob, profileId: string): boolean {
  if (!job.native) return job.cleanerId === profileId && job.attendance?.durationSeconds != null;
  return job.attendance?.durationSeconds != null && job.recordedAttendance?.checkin.actor?.id === profileId &&
    job.recordedAttendance?.checkout.actor?.id === profileId;
}
