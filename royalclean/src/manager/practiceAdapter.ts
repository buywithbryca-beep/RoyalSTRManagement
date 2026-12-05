import { practiceService } from "../services/practice";
import { createPracticeClock, type PracticeClockSession } from "../services/practiceClock";
import { listPracticeMedia, PRACTICE_MEDIA_MAX_BYTES, PRACTICE_MEDIA_MAX_PER_JOB, type MediaRecord } from "../services/practiceMedia";
import { practicePersistence } from "../services/practicePersistence";
import { getPracticeRooms } from "../services/practiceRoomConfig";
import { createPracticeRooms, type PracticeRoomsSnapshot } from "../services/practiceRooms";
import { createPracticeTurnover, parsePracticeQuantity, type PracticeTurnoverService, type PracticeTurnoverState, type PracticeReviewEvidence } from "../services/practiceTurnover";
import { getPracticeTurnoverConfig } from "../services/practiceTurnoverConfig";
import type { ManagerAdapter, ManagerCheck, ManagerInventory, ManagerJob, ManagerResult, ManagerReview, ManagerRoom, ManagerSnapshot } from "./model";
import { managerLocalInputToIso } from "./helpers";

// This is a separate device-only practice appointment store, not an OPS schema.
// No cleaner originals, provider reservations, fees, receipts or submissions are created here.
export const MANAGER_PRACTICE_SCHEDULE_KEY = "royalclean.practice.manager.schedule.v1";
export const MANAGER_PRACTICE_LIMITS = Object.freeze({ jobs: 100, note: 2000, bytes: 200_000, revision: 1_000_000 });
// One origin-wide exclusive lock covers schedule and review mutations, including
// asynchronous originals and the verified post-save snapshot. Not a storage CAS.
export const MANAGER_PRACTICE_MUTATION_LOCK = "royalclean.practice.manager.mutation.v1";
const LOCK_WAIT_MS = 5000;
const WILLOW = "practice-willow";
const MAYA = "practice-maya";
const RESERVATION_LABEL = "Reservation example, not imported";
const fixtures = practiceService.getAllJobs();
const propertyIds = new Set(fixtures.map((property) => property.id));
const fixtureStarts = ["2026-12-05T11:00", "2026-12-06T11:30", "2026-12-07T10:00"].map((local) => managerLocalInputToIso(local, "America/Edmonton"));
const fixtureArrivals = [managerLocalInputToIso("2026-12-05T16:00", "America/Edmonton"), managerLocalInputToIso("2026-12-06T16:00", "America/Edmonton"), null];
const cleaners = [
  { id: MAYA, name: practiceService.cleaner.fullName, initials: practiceService.cleaner.initials, active: true, note: "Existing fictional practice cleaner; Seton Social's locked cleaner journey is coupled to Maya." },
  { id: "practice-alex", name: "Alex Chen", initials: "AC", active: true, note: "Fictional practice roster example only. No submitted cleans or payment history." },
  { id: "practice-nora", name: "Nora Patel", initials: "NP", active: false, note: "Inactive fictional practice roster example, retained for historical display only. No completed jobs are invented." },
];
type CreationPayload = { propertyId: string; cleanerId: string; scheduledStartAt: string; scheduledEndAt: string | null; note: string };
type ScheduleJob = {
  id: string; propertyId: string; cleanerId: string; scheduledStartAt: string; scheduledEndAt: string | null;
  guestArrivalAt: string | null; source: "practice_turnover" | "manual"; reservationLabel: string | null;
  cancelled: boolean; revision: number; note: string;
  creationRequestId: string | null; creationPayload: CreationPayload | null;
};
type ScheduleState = { version: 1; mode: "practice"; revision: number; nextManualId: number; jobs: ScheduleJob[] };
type StorageAdapter = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export type ManagerMutationLock = <T>(name: string, work: () => Promise<T>) => Promise<T>;
const storageQueues = new WeakMap<StorageAdapter, Promise<void>>();
// Only non-browser injected storage uses this seam. Browser tabs must use Web Locks.
function serialStorageMutation<T>(storage: StorageAdapter, work: () => Promise<T>): Promise<T> {
  const queued = (storageQueues.get(storage) ?? Promise.resolve()).then(work);
  const tail = queued.then(() => {}, () => {});
  storageQueues.set(storage, tail);
  void tail.then(() => { if (storageQueues.get(storage) === tail) storageQueues.delete(storage); });
  return queued;
}
export interface ManagerPracticeOptions {
  now?: () => Date;
  clock?: Pick<ReturnType<typeof createPracticeClock>, "read">;
  rooms?: Pick<ReturnType<typeof createPracticeRooms>, "read">;
  turnover?: Pick<PracticeTurnoverService, "read" | "review" | "retryPendingWrite">;
  /** Must return actual persisted original Blobs, not metadata or synthetic completion photos. */
  media?: (jobId: string) => Promise<MediaRecord[]>;
  isOnline?: () => boolean;
  /** Test seam: serialize this fixed lock name across all injected tab instances;
   * hold it until work settles and bound acquisition. Never use an unsafe browser fallback. */
  mutationLock?: ManagerMutationLock;
}
class ManagerFault extends Error {
  constructor(public code: "storage" | "validation" | "conflict" | "unsupported", message: string) { super(message); }
}
function need(condition: unknown, message: string, code: ManagerFault["code"] = "validation"): asserts condition {
  if (!condition) throw new ManagerFault(code, message);
}
function object(value: unknown): asserts value is Record<string, unknown> {
  need(typeof value === "object" && value !== null && !Array.isArray(value), "Practice schedule data must be an object.");
}
function exactKeys(value: Record<string, unknown>, keys: string[]) {
  need(Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key)), "Practice schedule fields are invalid; nothing was repaired.");
}
function validTime(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString() === value && date.getUTCFullYear() >= 2000 && date.getUTCFullYear() <= 2100;
}
function time(value: unknown): string {
  need(validTime(value), "Use a valid canonical ISO device time between 2000 and 2100.");
  return value;
}
function integer(value: unknown, minimum = 0): asserts value is number {
  need(Number.isSafeInteger(value) && (value as number) >= minimum && (value as number) <= MANAGER_PRACTICE_LIMITS.revision, "Practice schedule sequence or revision is invalid.");
}
function text(value: unknown): asserts value is string {
  need(typeof value === "string" && value.length <= MANAGER_PRACTICE_LIMITS.note, "Notes must be text of 2,000 characters or fewer.");
}
function activeCleaner(value: unknown): asserts value is string {
  need(typeof value === "string" && cleaners.some((cleaner) => cleaner.id === value && cleaner.active), "Assign only a known active fictional practice cleaner; inactive roster entries cannot receive appointments.");
}
function requestId(value: unknown): asserts value is string {
  need(typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/.test(value), "A stable manual creation request ID of 1 to 120 letters, digits or separators is required.");
}
function creationPayload(value: unknown): CreationPayload {
  object(value); exactKeys(value, ["propertyId", "cleanerId", "scheduledStartAt", "scheduledEndAt", "note"]);
  need(typeof value.propertyId === "string" && propertyIds.has(value.propertyId), "Manual appointments require a known fictional practice property.");
  activeCleaner(value.cleanerId); text(value.note);
  const start = time(value.scheduledStartAt);
  const end = value.scheduledEndAt === null ? null : time(value.scheduledEndAt);
  need(end === null || (Date.parse(end) > Date.parse(start) && Date.parse(end) - Date.parse(start) <= 86_400_000), "Appointment end must follow start by no more than 24 hours.");
  return { propertyId: value.propertyId, cleanerId: value.cleanerId, scheduledStartAt: start, scheduledEndAt: end, note: value.note };
}
function clone<T>(value: T): T { return JSON.parse(JSON.stringify(value)) as T; }
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value !== null && typeof value === "object") return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical((value as Record<string, unknown>)[key])}`).join(",")}}`;
  return JSON.stringify(value) ?? "null";
}
// Opaque content revisions, not timestamps or lossy hashes: same-time changes are detected too.
function jobRevision(schedule: ScheduleJob, clock: PracticeClockSession | null, turnover: PracticeTurnoverState | null, rooms: PracticeRoomsSnapshot | null, media: MediaRecord[] | null) {
  return `practice-manager-v1:${canonical({ schedule, clock, turnover, rooms, media: media?.map(({ blob: _blob, ...record }) => record).sort((a, b) => a.id.localeCompare(b.id)) ?? null })}`;
}
function seeds(): ScheduleState {
  // Fixed fictional Calgary local dates converted once using runtime IANA rules,
  // never a hardcoded UTC offset and never sliding with refresh.
  return { version: 1, mode: "practice", revision: 0, nextManualId: 1, jobs: fixtures.map((job, index) => ({
    id: job.id, propertyId: job.id, cleanerId: job.assignedCleanerId, scheduledStartAt: fixtureStarts[index], scheduledEndAt: null,
    guestArrivalAt: fixtureArrivals[index], source: "practice_turnover", reservationLabel: RESERVATION_LABEL,
    cancelled: false, revision: 0, note: "Fixed fictional Calgary appointment; not a real property or an imported reservation.",
    creationRequestId: null, creationPayload: null,
  })) };
}
function validateSchedule(value: unknown): ScheduleState {
  object(value); exactKeys(value, ["version", "mode", "revision", "nextManualId", "jobs"]);
  need(value.version === 1 && value.mode === "practice", "Practice schedule version or mode is unsupported.");
  integer(value.revision); integer(value.nextManualId, 1);
  need(Array.isArray(value.jobs) && value.jobs.length >= fixtures.length && value.jobs.length <= MANAGER_PRACTICE_LIMITS.jobs, "Practice schedule record limit or fixture set is invalid.");
  const scheduleRevision = value.revision;
  const jobs = value.jobs.map((entry): ScheduleJob => {
    object(entry); exactKeys(entry, ["id", "propertyId", "cleanerId", "scheduledStartAt", "scheduledEndAt", "guestArrivalAt", "source", "reservationLabel", "cancelled", "revision", "note", "creationRequestId", "creationPayload"]);
    need(typeof entry.id === "string" && typeof entry.propertyId === "string" && propertyIds.has(entry.propertyId), "Only known fictional practice properties may be scheduled.");
    activeCleaner(entry.cleanerId); integer(entry.revision); text(entry.note);
    need(entry.revision <= scheduleRevision, "Job revision exceeds schedule revision.");
    need(typeof entry.cancelled === "boolean", "Cancelled state must be boolean.");
    const start = time(entry.scheduledStartAt);
    const end = entry.scheduledEndAt === null ? null : time(entry.scheduledEndAt);
    need(end === null || (Date.parse(end) > Date.parse(start) && Date.parse(end) - Date.parse(start) <= 86_400_000), "Appointment end must follow start by no more than 24 hours.");
    const fixture = fixtures.find((job) => job.id === entry.id);
    let originalPayload: CreationPayload | null = null;
    if (fixture) {
      const initial = seeds().jobs.find((job) => job.id === entry.id)!;
      need(entry.propertyId === fixture.id && entry.source === "practice_turnover" && entry.reservationLabel === RESERVATION_LABEL && entry.guestArrivalAt === initial.guestArrivalAt, "Fictional turnover identity and reservation example metadata must remain unchanged.");
      need(entry.id !== WILLOW || entry.cleanerId === MAYA, "Seton Social's existing cleaner journey is identity-coupled to Maya and cannot be reassigned to another cleaner.");
      need(entry.creationRequestId === null && entry.creationPayload === null, "Turnover examples cannot claim a manual creation request.");
    } else {
      need(/^practice-manual-[1-9]\d{0,5}$/.test(entry.id) && entry.source === "manual" && entry.reservationLabel === null && entry.guestArrivalAt === null, "Manual appointment identity or source is invalid.");
      need(Number(entry.id.slice("practice-manual-".length)) < (value.nextManualId as number), "Manual appointment sequence is invalid.");
      requestId(entry.creationRequestId);
      originalPayload = creationPayload(entry.creationPayload);
      need(originalPayload.propertyId === entry.propertyId, "Original manual creation property must match the retained appointment.");
    }
    return { id: entry.id, propertyId: entry.propertyId, cleanerId: entry.cleanerId, scheduledStartAt: start, scheduledEndAt: end,
      guestArrivalAt: entry.guestArrivalAt as string | null, source: entry.source as ScheduleJob["source"], reservationLabel: entry.reservationLabel as string | null,
      cancelled: entry.cancelled, revision: entry.revision, note: entry.note, creationRequestId: entry.creationRequestId as string | null, creationPayload: originalPayload };
  });
  need(new Set(jobs.map((job) => job.id)).size === jobs.length && fixtures.every((fixture) => jobs.some((job) => job.id === fixture.id)), "Practice appointments contain duplicated IDs or missing original fixtures.");
  const manualJobs = jobs.filter((job) => job.source === "manual");
  need(new Set(manualJobs.map((job) => job.creationRequestId)).size === manualJobs.length, "Manual creation request IDs must be unique.");
  need(value.nextManualId === manualJobs.length + 1 && manualJobs.every((job) => Number(job.id.slice("practice-manual-".length)) <= manualJobs.length), "Manual appointment sequence must retain every original appointment.");
  need(jobs.reduce((total, job) => total + job.revision, 0) === scheduleRevision, "Practice schedule revisions do not match the retained appointment history.");
  return { version: 1, mode: "practice", revision: value.revision, nextManualId: value.nextManualId, jobs };
}
function mapReview(review: PracticeReviewEvidence): ManagerReview {
  return { status: review.status, note: review.note, at: review.reviewedAt, localOnly: true };
}
function mapRooms(propertyId: string, state: PracticeRoomsSnapshot | null, media: readonly Pick<MediaRecord, "id" | "scope" | "key">[], propertyMedia: readonly MediaRecord[] = []): ManagerRoom[] {
  return getPracticeRooms(propertyId).map((room) => ({ id: room.id, name: room.name, instructions: room.instructions,
    status: state?.rooms[room.id]?.status ?? "not_started", notes: state?.rooms[room.id]?.notes ?? "",
    checks: room.checklist.map((check) => ({ ...check, checked: state?.rooms[room.id]?.checkedItemIds.includes(check.id) ?? false })),
    references: room.references.map((reference) => ({ ...reference })), photoIds: media.filter((record) => record.scope === "room" && record.key === room.id).map((record) => record.id),
    referenceMedia: propertyMedia.filter((record) => record.scope === "reference" && record.key === room.id).map((record) => ({ ...record })),
  }));
}
function mapInventory(propertyId: string, state: PracticeTurnoverState | null): ManagerInventory[] {
  const finished = state?.finished;
  return (getPracticeTurnoverConfig(propertyId)?.inventory ?? []).map((item) => {
    const saved = finished?.inventory[item.id] ?? state?.inventory[item.id];
    const parsed = saved ? parsePracticeQuantity(saved.actualInput) : null;
    const actual = finished?.inventory[item.id]?.actualQuantity ?? (parsed?.ok ? parsed.value : null);
    return { id: item.id, name: item.name, unit: item.unit, expected: item.expectedQuantity, actual,
      low: actual === null ? null : actual < item.expectedQuantity, note: saved?.note ?? "", photoIds: [...(saved?.photoIds ?? [])] };
  });
}
function mapFinalChecks(propertyId: string, state: PracticeTurnoverState | null): ManagerCheck[] {
  const departure = state?.finished?.departure ?? state?.departure;
  return (getPracticeTurnoverConfig(propertyId)?.departureChecks ?? []).map((check) => ({ ...check, checked: departure?.checkedIds.includes(check.id) ?? false }));
}
type Context = { raw: string | null; schedule: ScheduleState; clock: PracticeClockSession | null; clockWarning: string | null; turnover: PracticeTurnoverState; rooms: PracticeRoomsSnapshot | null };

export function createManagerPracticeAdapter(storage: StorageAdapter = practicePersistence, options: ManagerPracticeOptions = {}): ManagerAdapter {
  const now = options.now ?? (() => new Date());
  const clockReader = options.clock ?? createPracticeClock(storage, { allowedJobIds: [WILLOW], now });
  const roomReader = options.rooms ?? createPracticeRooms(storage, { now });
  const turnoverReader = options.turnover ?? createPracticeTurnover(storage, { now });
  const mediaReader = options.media ?? listPracticeMedia;
  const isOnline = options.isOnline ?? (() => typeof navigator === "undefined" || navigator.onLine !== false);
  let unverifiedWrite = false;
  let pendingReview: PracticeTurnoverState | null = null;
  function deviceTime() { try { return time(now().toISOString()); } catch { throw new ManagerFault("validation", "The device clock is invalid. Nothing was changed."); } }
  function online() { need(isOnline() === true, "Offline manager actions are unavailable. Reconnect and refresh; no action was queued.", "unsupported"); }
  async function result<T>(work: () => T | Promise<T>): Promise<ManagerResult<T>> {
    try { return { ok: true, value: await work() }; }
    catch (error) { return { ok: false, code: error instanceof ManagerFault ? error.code : "storage", error: error instanceof Error ? error.message : "Local practice data could not be read. Nothing was changed." }; }
  }
  async function locked<T>(work: () => Promise<T>): Promise<T> {
    if (options.mutationLock) return options.mutationLock(MANAGER_PRACTICE_MUTATION_LOCK, work);
    if (typeof window === "undefined" && storage !== practicePersistence) return serialStorageMutation(storage, work);
    const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
    need(locks && typeof locks.request === "function", "Safe manager actions require the browser Web Locks API (navigator.locks.request) in a secure context. This browser cannot serialize tab writes; actions are disabled and nothing was queued or changed.", "unsupported");
    const controller = new AbortController();
    let entered = false;
    const timer = setTimeout(() => controller.abort(), LOCK_WAIT_MS);
    try {
      return await locks.request(MANAGER_PRACTICE_MUTATION_LOCK, { mode: "exclusive", signal: controller.signal }, async () => {
        entered = true; clearTimeout(timer);
        return work();
      });
    } catch (error) {
      if (entered) throw error;
      throw new ManagerFault(controller.signal.aborted ? "conflict" : "unsupported", controller.signal.aborted
        ? "Another tab is still completing a manager action. Lock wait expired; nothing was queued or changed. Wait for it to finish and explicitly retry."
        : "The browser could not acquire the Web Lock required for safe manager actions. Nothing was queued or changed; use a secure browser context with Web Locks enabled.");
    } finally { clearTimeout(timer); }
  }
  function mutation<T>(work: () => T | Promise<T>): Promise<ManagerResult<T>> {
    return result(() => { online(); return locked(async () => { online(); return work(); }); });
  }
  function readSchedule() {
    let raw: string | null;
    try { raw = storage.getItem(MANAGER_PRACTICE_SCHEDULE_KEY); } catch { throw new ManagerFault("storage", "Practice schedule storage could not be read. Nothing was changed."); }
    need(raw === null || (typeof raw === "string" && raw.length <= MANAGER_PRACTICE_LIMITS.bytes), "Practice schedule storage is corrupt or exceeds the bounded size. Nothing was changed.", "storage");
    if (raw === null) return { raw, schedule: seeds() };
    try { return { raw, schedule: validateSchedule(JSON.parse(raw)) }; }
    catch (error) { throw new ManagerFault("storage", `Practice schedule is corrupt. Nothing was overwritten. ${error instanceof Error ? error.message : ""}`); }
  }
  function context(): Context {
    const schedule = readSchedule();
    const turnover = turnoverReader.read(WILLOW);
    need(turnover.ok, turnover.ok ? "" : turnover.error, "storage");
    const clock = clockReader.read();
    need(clock.ok || turnover.value.finished !== null, clock.ok ? "" : clock.error, "storage");
    const currentClock = clock.ok ? clock.value : null;
    const clockWarning = clock.ok ? null : clock.error;
    need(currentClock === null || schedule.schedule.jobs.some((job) => job.id === currentClock.jobId), "The saved clock does not belong to a known fictional appointment.", "storage");
    // A submitted clean always uses its original frozen room record, even if current drafts are corrupt.
    let rooms: PracticeRoomsSnapshot | null = null;
    if (!turnover.value.finished) {
      const read = roomReader.read(WILLOW);
      need(read.ok, read.ok ? "" : read.error, "storage");
      rooms = read.value;
    }
    return { ...schedule, clock: currentClock, clockWarning, turnover: turnover.value, rooms };
  }
  async function verifiedMedia(state: PracticeTurnoverState): Promise<MediaRecord[]> {
    const records = await mediaReader(WILLOW);
    need(Array.isArray(records) && records.length <= PRACTICE_MEDIA_MAX_PER_JOB, "Saved photo records exceed the local media limit or are invalid.", "storage");
    need(new Set(records.map((record) => record.id)).size === records.length, "Saved photo identities are duplicated.", "storage");
    for (const record of records) {
      need(record.jobId === WILLOW && typeof record.id === "string" && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/.test(record.id)
        && ["room", "inventory", "issue", "purchase", "reference", "hero"].includes(record.scope)
        && typeof record.key === "string" && record.key.trim().length > 0 && record.key.length <= 160
        && typeof record.name === "string" && typeof record.caption === "string" && record.caption.length <= 2000 && validTime(record.createdAt)
        && ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(record.type)
        && record.blob instanceof Blob && record.blob.size > 0 && record.blob.size === record.size && record.size <= PRACTICE_MEDIA_MAX_BYTES
        && (record.order === undefined || (Number.isSafeInteger(record.order) && record.order >= 0)),
      "A saved original photo Blob or its metadata is missing or invalid. Evidence cannot be verified.", "storage");
      if (record.scope === "room" || record.scope === "reference") need(getPracticeRooms(WILLOW).some((room) => room.id === record.key), "Saved room photo linkage is invalid.", "storage");
      if (record.scope === "inventory") need(getPracticeTurnoverConfig(WILLOW)!.inventory.some((item) => item.id === record.key), "Saved inventory photo linkage is invalid.", "storage");
    }
    // Detached metadata with the immutable original Blob; object URL ownership stays in UI.
    const originals = records.map((record) => ({ ...record })).sort((a, b) => a.scope.localeCompare(b.scope) || a.key.localeCompare(b.key)
      || (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
    if (!state.finished) return originals;
    for (const original of state.finished.photos) need(records.some((record) => record.id === original.id && record.scope === original.scope && record.key === original.key), "A frozen submission photo original is missing or has changed linkage. Review is unavailable.", "storage");
    // No later draft evidence is substituted for the submitted original record.
    return originals.filter((record) => record.scope === "reference" || record.scope === "hero" || state.finished!.photos.some((photo) => photo.id === record.id));
  }
  function revisionFor(job: ScheduleJob, state: Context, media: MediaRecord[] | null): string {
    return job.id === WILLOW ? jobRevision(job, state.clock, state.turnover, state.turnover.finished?.rooms as PracticeRoomsSnapshot ?? state.rooms, media) : jobRevision(job, state.clock?.jobId === job.id ? state.clock : null, null, null, null);
  }
  function makeSnapshot(state: Context, media: MediaRecord[] | null, mediaWarning: string | null, resolvingReview = false): ManagerSnapshot {
    const warnings = ["Device-only fictional practice data. No real OPS connection, shared history, Hospitable import, notification delivery, fees, payment status or Google Sheets sync."];
    if (mediaWarning) warnings.push(`Seton Social photo evidence unavailable: ${mediaWarning} Evidence count is unknown and review is disabled.`);
    if (state.clockWarning) warnings.push(`Current device clock is unreadable: ${state.clockWarning} Completed attendance still uses the frozen original session. Schedule edits are disabled while current attendance is unknown; nothing was repaired.`);
    const onlineNow = isOnline() === true;
    const lockingAvailable = Boolean(options.mutationLock || (typeof window === "undefined" && storage !== practicePersistence)
      || (typeof navigator !== "undefined" && navigator.locks && typeof navigator.locks.request === "function"));
    if (!lockingAvailable) warnings.push("Manager actions are disabled: safe tab serialization requires browser Web Locks (navigator.locks.request) in a secure context. Read-only saved observations remain available; no unsafe fallback is used.");
    if (!onlineNow) warnings.push("Offline: local observations remain readable, but manager actions are unavailable and nothing is queued.");
    if (unverifiedWrite) warnings.push("A schedule save was not verified. No further schedule mutations are allowed in this adapter; inspect storage and reload this page explicitly. Nothing was rolled back.");
    if (pendingReview && !resolvingReview) warnings.push("A local review save is unverified. Explicitly retry the original review with retryReview(); refreshing cannot resolve it. The original decision, note and device timestamp are retained; no new decision or rollback is made.");
    const finished = state.turnover.finished;
    const roomState = finished?.rooms as PracticeRoomsSnapshot ?? state.rooms;
    const photoLinks = finished?.photos ?? media ?? [];
    const jobs: ManagerJob[] = state.schedule.jobs.map((scheduled) => {
      const willow = scheduled.id === WILLOW;
      const localState = willow ? state.turnover : null;
      const submitted = willow ? finished : null;
      const clock = state.clock?.jobId === scheduled.id ? state.clock : null;
      const rooms = mapRooms(scheduled.propertyId, willow ? roomState : null, willow ? photoLinks : [], scheduled.propertyId === WILLOW ? media ?? [] : []);
      // A new manual Seton Social appointment has configuration, but never borrows Seton Social's submitted clean.
      const configured = willow && roomState !== null;
      const { creationRequestId: _requestId, creationPayload: _creationPayload, ...publicSchedule } = scheduled;
      return { ...publicSchedule, revision: revisionFor(scheduled, state, media),
        attendance: submitted ? { startedAt: submitted.startedAt, endedAt: submitted.endedAt, durationSeconds: submitted.durationSeconds, verified: false }
          : clock?.jobId === scheduled.id ? { startedAt: clock.startedAt, endedAt: null, durationSeconds: null, verified: false } : null,
        submission: submitted ? { id: `practice-submission:${scheduled.id}:${submitted.endedAt}`, firstSubmittedAt: submitted.endedAt, revision: 1, localOnly: true } : null,
        review: localState?.review ? mapReview(localState.review) : null,
        reviewHistory: localState?.review?.history.map(mapReview) ?? [], readiness: "unknown",
        progress: configured ? { completed: rooms.filter((room) => room.status === "done").length, total: rooms.length } : null,
        evidenceCount: willow && media !== null ? media.filter((record) => ["room", "inventory", "issue", "purchase"].includes(record.scope)).length : null,
        rooms, inventory: mapInventory(scheduled.propertyId, localState),
        issues: (submitted?.issues ?? localState?.issues ?? []).map((issue) => ({ id: issue.id, location: issue.location, category: issue.category, urgency: issue.urgency,
          note: issue.note, createdAt: issue.createdAt, photoIds: [...issue.photoIds], safetyAcknowledged: issue.safetyAcknowledged })),
        purchases: (submitted?.purchases ?? localState?.purchases ?? []).map((purchase) => ({ id: purchase.id,
          description: getPracticeTurnoverConfig(scheduled.propertyId)?.inventory.find((item) => item.id === purchase.itemId)?.name ?? purchase.itemId,
          quantity: purchase.quantity, amountMinor: purchase.amountCents, currency: "CAD", actualQuantity: purchase.actualQuantity, note: purchase.note,
          createdAt: purchase.createdAt, photoIds: [...purchase.photoIds] })),
        finalChecks: mapFinalChecks(scheduled.propertyId, localState), feeMinor: null, currency: "CAD", paymentStatus: "unknown",
        canReview: Boolean(submitted && !scheduled.cancelled && media !== null && onlineNow && lockingAvailable && (!pendingReview || resolvingReview)),
        canEditSchedule: !scheduled.cancelled && !submitted && clock?.jobId !== scheduled.id && !unverifiedWrite && !state.clockWarning && onlineNow && lockingAvailable,
      };
    });
    return { mode: "practice", connected: false, fetchedAt: deviceTime(), revision: `practice-snapshot-v1:${canonical({ revision: state.schedule.revision, jobs: jobs.map((job) => job.revision) })}`,
      cleaners: clone(cleaners), properties: fixtures.map((property) => ({ id: property.id, name: property.name, address: property.address, image: property.image,
        imageAlt: property.imageAlt, timeZone: "America/Edmonton", rooms: mapRooms(property.id, null, [], property.id === WILLOW ? media ?? [] : []), inventory: mapInventory(property.id, null), finalChecks: mapFinalChecks(property.id, null),
        heroMedia: property.id === WILLOW && media?.some((record) => record.scope === "hero") ? { ...media.find((record) => record.scope === "hero")! } : null,
        configurationAvailable: getPracticeRooms(property.id).length > 0 && getPracticeTurnoverConfig(property.id) !== null })),
      jobs, notifications: jobs.flatMap((job) => [
        ...(job.attendance ? [{ id: `practice-attendance:${job.id}:${job.attendance.startedAt}`, jobId: job.id, kind: "attendance" as const, at: job.attendance.startedAt, message: "Locally observed device clock start; no notification was sent.", delivery: "local_only" as const }] : []),
        ...(job.submission ? [{ id: `practice-completion:${job.id}:${job.submission.firstSubmittedAt}`, jobId: job.id, kind: "completion" as const, at: job.submission.firstSubmittedAt, message: "Locally observed frozen practice submission; no notification was sent.", delivery: "local_only" as const }] : []),
      ]).sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id)), warnings,
      capabilities: { assignments: "practice_only", manualJobs: "practice_only", qc: "practice_only", hospitable: false, notifications: false, sharedHistory: false, googleSheets: false, fees: false },
    };
  }
  async function snapshot(resolvingReview = false): Promise<ManagerSnapshot> {
    const state = context();
    let media: MediaRecord[] | null = null;
    let warning: string | null = null;
    try { media = await verifiedMedia(state.turnover); } catch (error) { warning = error instanceof Error ? error.message : "Saved originals could not be read."; }
    // Avoid mixing a just-finished record with an older asynchronous media read.
    const current = context();
    if (canonical(state) !== canonical(current)) throw new ManagerFault("conflict", "Practice data changed during refresh. Refresh again to read one consistent snapshot.");
    return makeSnapshot(current, media, warning, resolvingReview);
  }
  async function mutationSnapshot(action: string, retryAdvice = "Re-read saved local state before another action.", resolvingReview = false) {
    try { return await snapshot(resolvingReview); }
    catch (error) {
      throw new ManagerFault(error instanceof ManagerFault ? error.code : "storage", `Outcome unverified: ${action} may already be saved, but its post-save snapshot could not be read. ${retryAdvice} ${error instanceof Error ? error.message : "Local snapshot unavailable."}`);
    }
  }
  function selected(state: Context, jobId: unknown, expectedRevision: unknown, media: MediaRecord[] | null): ScheduleJob {
    need(typeof jobId === "string", "Choose a known fictional practice appointment.");
    const job = state.schedule.jobs.find((record) => record.id === jobId);
    need(job, "This is not a known fictional practice appointment.");
    need(typeof expectedRevision === "string" && expectedRevision === revisionFor(job, state, media), "This appointment or its cleaner evidence changed. Refresh before retrying.", "conflict");
    return job;
  }
  function editable(job: ScheduleJob, state: Context) {
    need(state.clockWarning === null, "Current clock data is unreadable, so active attendance is unknown. Schedule changes are blocked and nothing was overwritten.", "storage");
    need(!job.cancelled, "Cancelled appointments cannot be scheduled or changed.", "conflict");
    need(state.clock?.jobId !== job.id, job.id === WILLOW ? "Active Seton Social cannot be changed: its existing cleaner clock and journey are identity-coupled to Maya." : "An appointment with an active practice clock cannot be scheduled or changed.", "conflict");
    need(!(job.id === WILLOW && (state.turnover.finished || state.clock?.jobId === WILLOW)), "Active or submitted Seton Social appointments cannot be reassigned, rescheduled or cancelled. Seton Social's existing cleaner journey is identity-coupled to Maya.", "conflict");
  }
  function persist(base: Context, candidate: ScheduleState) {
    need(base.clockWarning === null, "Current clock data is unreadable, so active attendance is unknown. Schedule changes are blocked and nothing was overwritten.", "storage");
    need(!unverifiedWrite, "The prior schedule write was not verified. Inspect saved data and reload this page before attempting another edit.", "storage");
    const checked = validateSchedule(candidate);
    const serialized = JSON.stringify(checked);
    need(serialized.length <= MANAGER_PRACTICE_LIMITS.bytes, "The bounded practice schedule storage limit has been reached.");
    const current = context();
    need(canonical(current) === canonical(base), "Practice data changed before saving. Nothing was overwritten; refresh before retrying.", "conflict");
    try { storage.setItem(MANAGER_PRACTICE_SCHEDULE_KEY, serialized); }
    catch { unverifiedWrite = true; throw new ManagerFault("storage", "Practice schedule could not be saved. No save is confirmed; nothing was rolled back."); }
    try {
      const verified = storage.getItem(MANAGER_PRACTICE_SCHEDULE_KEY);
      if (verified !== serialized) throw new Error("Stored data did not match.");
      validateSchedule(JSON.parse(verified));
    } catch { unverifiedWrite = true; throw new ManagerFault("storage", "Practice schedule save could not be verified. Inspect storage and reload this page; nothing was overwritten again or rolled back."); }
  }
  async function change(jobId: unknown, expectedRevision: unknown, mutate: (job: ScheduleJob, state: Context) => boolean): Promise<ManagerSnapshot> {
    online(); deviceTime();
    need(!unverifiedWrite, "The prior schedule write was not verified. Inspect saved data and reload this page before attempting another edit.", "storage");
    const base = context();
    let media: MediaRecord[] | null = null;
    // Non-Seton Social schedule revisions do not depend on unavailable cleaner media.
    if (jobId === WILLOW) { try { media = await verifiedMedia(base.turnover); } catch { /* media errors remain visible in the returned snapshot */ } }
    const current = context();
    need(canonical(current) === canonical(base), "Practice data changed while reading evidence. Refresh before retrying.", "conflict");
    const job = selected(current, jobId, expectedRevision, media);
    editable(job, current);
    const candidate = clone(current.schedule);
    const changed = mutate(candidate.jobs.find((record) => record.id === job.id)!, current);
    if (changed) { candidate.revision++; candidate.jobs.find((record) => record.id === job.id)!.revision++; persist(current, candidate); }
    return changed ? mutationSnapshot("The schedule change") : snapshot();
  }
  return {
    getSnapshot: () => result(snapshot),
    assign: (input) => mutation(() => { object(input); activeCleaner(input.cleanerId); return change(input.jobId, input.expectedRevision, (job) => {
      need(job.id !== WILLOW || input.cleanerId === MAYA, "Seton Social cannot be assigned to another cleaner: its existing cleaner journey, clock and frozen evidence are identity-coupled to Maya.");
      if (job.cleanerId === input.cleanerId) return false;
      job.cleanerId = input.cleanerId; return true;
    }); }),
    reschedule: (input) => mutation(() => { object(input); const start = time(input.scheduledStartAt); return change(input.jobId, input.expectedRevision, (job) => {
      if (job.scheduledStartAt === start) return false;
      if (job.scheduledEndAt !== null) job.scheduledEndAt = new Date(Date.parse(start) + Date.parse(job.scheduledEndAt) - Date.parse(job.scheduledStartAt)).toISOString();
      job.scheduledStartAt = start; return true;
    }); }),
    cancel: (input) => mutation(() => { object(input); return change(input.jobId, input.expectedRevision, (job) => { job.cancelled = true; return true; }); }),
    createManual: (input) => mutation(async () => {
      object(input); online(); deviceTime(); requestId(input.requestId);
      const payload = creationPayload({ propertyId: input.propertyId, cleanerId: input.cleanerId, scheduledStartAt: input.scheduledStartAt, scheduledEndAt: input.scheduledEndAt ?? null, note: input.note });
      const base = context();
      const existing = base.schedule.jobs.find((record) => record.creationRequestId === input.requestId);
      if (existing) {
        need(canonical(existing.creationPayload) === canonical(payload), "This manual creation request ID already belongs to different original input. Use a new request ID only for a new intentional appointment.", "conflict");
        return snapshot();
      }
      need(base.schedule.jobs.length < MANAGER_PRACTICE_LIMITS.jobs, "The bounded practice appointment limit has been reached.");
      const candidate = clone(base.schedule);
      candidate.revision++;
      candidate.jobs.push({ id: `practice-manual-${candidate.nextManualId++}`, ...payload, guestArrivalAt: null, source: "manual", reservationLabel: null, cancelled: false, revision: 1,
        creationRequestId: input.requestId, creationPayload: payload });
      persist(base, candidate);
      return mutationSnapshot("The manual appointment", "Re-read saved local state or retry with the same request ID and original input; never generate a new request ID just to retry.");
    }),
    review: (input) => mutation(async () => {
      object(input); online(); deviceTime(); text(input.note);
      need(!pendingReview, "The original local review save is unverified. Use retryReview() explicitly before making another decision; its original note and timestamp are retained.", "storage");
      need(input.status === "approved" || input.status === "changes_requested", "Choose an explicit local practice review decision.");
      need(input.status !== "changes_requested" || input.note.trim().length > 0, "A reason is required when requesting changes. This does not unlock originals or create a resubmission.");
      const base = context();
      need(input.jobId === WILLOW && base.turnover.finished !== null, "Only an actual frozen local Seton Social submission can be reviewed.");
      const media = await verifiedMedia(base.turnover);
      // Re-read all canonical state after the asynchronous original-Blob verification.
      online();
      const current = context();
      need(canonical(current) === canonical(base), "The practice submission or review changed while verifying originals. Refresh before retrying.", "conflict");
      const job = selected(current, input.jobId, input.expectedRevision, media);
      need(!job.cancelled && current.turnover.finished !== null, "Cancelled or unfinished appointments cannot be reviewed.", "conflict");
      const reviewed = turnoverReader.review(WILLOW, { status: input.status, note: input.note, localPractice: true });
      if (!reviewed.ok) {
        if (reviewed.recovery && canonical(reviewed.recovery.attemptedState.finished) === canonical(current.turnover.finished)) pendingReview = clone(reviewed.recovery.attemptedState);
        throw new ManagerFault("storage", `${reviewed.error} ${pendingReview ? "Use retryReview() explicitly to verify or retry the original decision, note and timestamp; refreshing does not clear the pending attempt." : "Nothing was confirmed."}`);
      }
      need(canonical(reviewed.value.finished) === canonical(current.turnover.finished), "The frozen original changed unexpectedly. Review cannot be confirmed.", "storage");
      try { return await mutationSnapshot("The local review", "Re-read the saved review or explicitly retryReview(); originals remain locked and no resubmission was created."); }
      catch (error) { pendingReview = clone(reviewed.value); throw error; }
    }),
    retryReview: () => mutation(async () => {
      // Never manufacture a successful retry or retry an unrelated cleaner draft.
      need(pendingReview, "No retained manager review attempt is available to retry. Read the actual saved review before making an explicit decision; nothing was retried or changed.", "validation");
      const attempt = pendingReview;
      const base = context();
      need(base.turnover.finished !== null && canonical(base.turnover.finished) === canonical(attempt.finished), "The frozen submission changed after the unverified review. Nothing was overwritten; inspect saved data before retrying.", "conflict");
      await verifiedMedia(base.turnover);
      online();
      const current = context();
      need(canonical(current) === canonical(base), "Practice data changed while verifying the original review retry. Nothing was overwritten; refresh before explicitly retrying.", "conflict");
      need(!current.schedule.jobs.find((job) => job.id === WILLOW)!.cancelled, "Cancelled submissions cannot be reviewed or retried.", "conflict");
      const retried = turnoverReader.retryPendingWrite(WILLOW);
      if (!retried.ok) throw new ManagerFault(retried.code === "recovery_conflict" ? "conflict" : "storage", `${retried.error} The original review attempt is retained; use retryReview() explicitly, not a new decision.`);
      need(canonical(retried.value) === canonical(attempt), "The original review attempt could not be verified. No new decision or rollback was made.", "storage");
      const verified = await mutationSnapshot("The original local review retry", "Re-read the saved review or explicitly retryReview(); no new decision, timestamp or history entry is created.", true);
      pendingReview = null;
      return verified;
    }),
    hasPendingReview: () => pendingReview !== null,
    getMedia: (jobId) => result(async () => {
      const base = context();
      need(typeof jobId === "string" && base.schedule.jobs.some((job) => job.id === jobId), "Choose a known fictional practice appointment.");
      if (jobId !== WILLOW) return [];
      const media = await verifiedMedia(base.turnover);
      const current = context();
      need(canonical(current) === canonical(base), "Practice evidence changed while reading originals. Refresh before retrying.", "conflict");
      return media;
    }),
  };
}
