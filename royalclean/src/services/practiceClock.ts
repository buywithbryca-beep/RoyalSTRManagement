// Local device time only. This practice clock is not server verified attendance.
// The caller supplies browser sessionStorage. No browser globals are accessed here.

export type PracticeLocation =
  | { status: 'skipped' | 'denied' | 'unavailable' | 'timeout' }
  | { status: 'captured'; latitude: number; longitude: number; accuracy: number };

export interface PracticeClockSession {
  version: 1;
  mode: 'practice';
  jobId: string;
  startedAt: string;
  location: PracticeLocation;
}

export type ClockResult<T> = { ok: true; value: T } | { ok: false; error: string };

type ClockStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const STORAGE_KEY = 'royalclean.practice.clock.v1';

function failure(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPracticeId(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith('practice-') && value.length > 9;
}

function validTimestamp(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString() === value;
}

function validateLocation(value: unknown): ClockResult<PracticeLocation> {
  if (!isRecord(value)) return failure('Practice location is invalid.');

  if (
    value.status === 'skipped' ||
    value.status === 'denied' ||
    value.status === 'unavailable' ||
    value.status === 'timeout'
  ) {
    return { ok: true, value: { status: value.status } };
  }

  if (
    value.status === 'captured' &&
    typeof value.latitude === 'number' &&
    Number.isFinite(value.latitude) &&
    Math.abs(value.latitude) <= 90 &&
    typeof value.longitude === 'number' &&
    Number.isFinite(value.longitude) &&
    Math.abs(value.longitude) <= 180 &&
    typeof value.accuracy === 'number' &&
    Number.isFinite(value.accuracy) &&
    value.accuracy >= 0
  ) {
    return {
      ok: true,
      value: {
        status: 'captured',
        latitude: value.latitude,
        longitude: value.longitude,
        accuracy: value.accuracy,
      },
    };
  }

  return failure('Practice location status or coordinates are invalid.');
}

export function createPracticeClock(
  storage: ClockStorage,
  options: { allowedJobIds: readonly string[]; now?: () => Date },
): {
  read(): ClockResult<PracticeClockSession | null>;
  start(jobId: string, location: PracticeLocation): ClockResult<PracticeClockSession>;
  reset(): ClockResult<null>;
} {
  const validAllowlist =
    Array.isArray(options.allowedJobIds) && options.allowedJobIds.every(isPracticeId);
  const allowedJobIds = new Set<string>(validAllowlist ? options.allowedJobIds : []);
  const now = options.now ?? (() => new Date());

  function validateSession(value: unknown): ClockResult<PracticeClockSession> {
    if (!isRecord(value)) return failure('Stored practice clock data is invalid.');
    if (value.version !== 1) {
      return failure('Stored practice clock version is not supported.');
    }
    if (value.mode !== 'practice') {
      return failure('Stored clock is not in practice mode.');
    }
    if (!isPracticeId(value.jobId) || !allowedJobIds.has(value.jobId)) {
      return failure('Stored practice job is not allowed.');
    }
    if (!validTimestamp(value.startedAt)) {
      return failure('Stored practice clock timestamp is invalid.');
    }
    const location = validateLocation(value.location);
    if (!location.ok) return location;
    return {
      ok: true,
      value: {
        version: 1,
        mode: 'practice',
        jobId: value.jobId,
        startedAt: value.startedAt,
        location: location.value,
      },
    };
  }

  function read(): ClockResult<PracticeClockSession | null> {
    if (!validAllowlist) return failure('Only fictional practice jobs may be allowed.');
    let raw: string | null;
    try {
      raw = storage.getItem(STORAGE_KEY);
    } catch {
      return failure('Practice clock storage could not be read. Browser storage may be blocked.');
    }
    if (raw === null) return { ok: true, value: null };
    if (typeof raw !== 'string') return failure('Stored practice clock data is invalid.');

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return failure('Stored practice clock data is not valid JSON. Nothing was changed.');
    }
    return validateSession(parsed);
  }

  function start(
    jobId: string,
    location: PracticeLocation,
  ): ClockResult<PracticeClockSession> {
    if (!validAllowlist) return failure('Only fictional practice jobs may be allowed.');
    if (!isPracticeId(jobId) || !allowedJobIds.has(jobId)) {
      return failure('This job is not an allowed fictional practice job.');
    }

    const existing = read();
    if (!existing.ok) return existing;
    if (existing.value !== null) {
      if (existing.value.jobId === jobId) return { ok: true, value: existing.value };
      return failure('Another practice job already has an active clock. Reset it before starting another.');
    }

    const validatedLocation = validateLocation(location);
    if (!validatedLocation.ok) return validatedLocation;

    let startedAt: string;
    try {
      startedAt = now().toISOString();
      if (!validTimestamp(startedAt)) return failure('Device clock time is invalid.');
    } catch {
      return failure('Device clock time could not be read.');
    }

    const session: PracticeClockSession = {
      version: 1,
      mode: 'practice',
      jobId,
      startedAt,
      location: validatedLocation.value,
    };
    const serialized = JSON.stringify(session);
    try {
      storage.setItem(STORAGE_KEY, serialized);
    } catch {
      return failure('Practice clock could not be saved. Browser storage may be blocked or full.');
    }

    // Do not claim success on a blocked, discarded, or altered storage write.
    // A failed verification leaves storage untouched for explicit recovery.
    const saved = read();
    if (!saved.ok) {
      return failure(`Practice clock could not be verified after saving. ${saved.error}`);
    }
    if (saved.value === null || JSON.stringify(saved.value) !== serialized) {
      return failure('Practice clock could not be verified after saving. Stored data did not match.');
    }
    return { ok: true, value: saved.value };
  }

  function reset(): ClockResult<null> {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      return failure('Practice clock could not be reset. Browser storage may be blocked.');
    }
    try {
      if (storage.getItem(STORAGE_KEY) !== null) {
        return failure('Practice clock reset could not be verified. Stored data is still present.');
      }
    } catch {
      return failure('Practice clock reset could not be verified. Browser storage could not be read.');
    }
    return { ok: true, value: null };
  }

  return { read, start, reset };
}

export function elapsedSeconds(session: PracticeClockSession, nowMs: number = Date.now()): number {
  const startedAtMs = Date.parse(session.startedAt);
  if (!Number.isFinite(startedAtMs) || !Number.isFinite(nowMs)) return 0;
  const seconds = Math.floor((nowMs - startedAtMs) / 1000);
  return Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
}

export function formatElapsed(seconds: number): string {
  const total = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainder = total % 60;
  return [hours, minutes, remainder].map((part) => String(part).padStart(2, '0')).join(':');
}
