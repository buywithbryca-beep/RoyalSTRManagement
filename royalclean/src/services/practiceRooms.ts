import { getPracticeRooms, type PracticeRoomConfig } from './practiceRoomConfig';

// Local per job practice state only. Device timestamps are not server verified.
// The caller supplies storage and owns any clock based editing gate in the UI.
// This service has no clock coupling, browser globals, backend or attendance role.
export type PracticeRoomStatus = 'not_started' | 'in_progress' | 'done';

export interface PracticeRoomState {
  roomId: string;
  checkedItemIds: string[];
  notes: string;
  status: PracticeRoomStatus;
  updatedAt: string | null;
}

export interface PracticeRoomsSnapshot {
  version: 1;
  mode: 'practice';
  jobId: string;
  rooms: Record<string, PracticeRoomState>;
}

export type RoomResult<T> = { ok: true; value: T } | { ok: false; error: string };
export const PRACTICE_ROOM_NOTE_LIMIT = 2000;

type RoomStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const STORAGE_PREFIX = 'royalclean.practice.rooms.v1.';

function failure(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validTimestamp(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString() === value;
}

function defaults(jobId: string, config: PracticeRoomConfig[]): PracticeRoomsSnapshot {
  return {
    version: 1,
    mode: 'practice',
    jobId,
    rooms: Object.fromEntries(config.map((room) => [room.id, {
      roomId: room.id,
      checkedItemIds: [],
      notes: '',
      status: 'not_started' as const,
      updatedAt: null,
    }])),
  };
}

function validateChecks(value: unknown, room: PracticeRoomConfig): RoomResult<string[]> {
  if (!Array.isArray(value)) return failure('Practice checklist choices must be a list.');
  const allowed = new Set(room.checklist.map((item) => item.id));
  const selected = new Set<string>();
  for (const id of value) {
    if (typeof id !== 'string' || !allowed.has(id)) {
      return failure('Practice checklist contains an unknown task.');
    }
    if (selected.has(id)) return failure('Practice checklist contains duplicate tasks.');
    selected.add(id);
  }
  // Checklist order is canonical so selecting the same tasks in a different
  // order does not create another edit or change the device timestamp.
  return { ok: true, value: room.checklist.filter((item) => selected.has(item.id)).map((item) => item.id) };
}

function validateNotes(value: unknown): RoomResult<string> {
  if (typeof value !== 'string') return failure('Practice room notes must be text.');
  if (value.length > PRACTICE_ROOM_NOTE_LIMIT) {
    return failure(`Practice room notes must be ${PRACTICE_ROOM_NOTE_LIMIT} characters or fewer.`);
  }
  return { ok: true, value };
}

function validateSnapshot(
  value: unknown,
  jobId: string,
  config: PracticeRoomConfig[],
): RoomResult<PracticeRoomsSnapshot> {
  if (!isRecord(value)) return failure('Stored practice room data is invalid.');
  if (value.version !== 1) return failure('Stored practice room version is not supported.');
  if (value.mode !== 'practice') return failure('Stored rooms are not in practice mode.');
  if (value.jobId !== jobId) return failure('Stored practice rooms belong to a different job.');
  if (
    !isRecord(value.rooms) ||
    Object.keys(value.rooms).length !== config.length ||
    !config.every((room) => Object.hasOwn(value.rooms as object, room.id))
  ) {
    return failure('Stored practice room set does not match the configured rooms.');
  }

  const rooms: Record<string, PracticeRoomState> = {};
  for (const room of config) {
    const stored = value.rooms[room.id];
    if (!isRecord(stored) || stored.roomId !== room.id) {
      return failure('Stored practice room identity is invalid.');
    }
    const checks = validateChecks(stored.checkedItemIds, room);
    if (!checks.ok) return checks;
    const notes = validateNotes(stored.notes);
    if (!notes.ok) return notes;
    if (stored.status !== 'not_started' && stored.status !== 'in_progress' && stored.status !== 'done') {
      return failure('Stored practice room status is invalid.');
    }
    if (stored.status === 'not_started') {
      if (checks.value.length !== 0 || notes.value !== '' || stored.updatedAt !== null) {
        return failure('Stored practice room status does not match its empty state.');
      }
    } else {
      if (!validTimestamp(stored.updatedAt)) {
        return failure('Stored practice room timestamp is invalid.');
      }
      if (stored.status === 'done' && checks.value.length !== room.checklist.length) {
        return failure('Stored practice room marked Done has incomplete tasks.');
      }
    }
    // Unknown schema fields are discarded in the returned copy, never repaired
    // in storage during a read. Room IDs must still match the exact room set.
    rooms[room.id] = {
      roomId: room.id,
      checkedItemIds: checks.value,
      notes: notes.value,
      status: stored.status,
      updatedAt: stored.updatedAt as string | null,
    };
  }
  return { ok: true, value: { version: 1, mode: 'practice', jobId, rooms } };
}

export function createPracticeRooms(
  storage: RoomStorage,
  options?: { now?: () => Date },
): {
  read(jobId: string): RoomResult<PracticeRoomsSnapshot>;
  save(
    jobId: string,
    roomId: string,
    input: { checkedItemIds: readonly string[]; notes: string },
    markDone?: boolean,
  ): RoomResult<PracticeRoomsSnapshot>;
  restore(jobId: string, previous: PracticeRoomState): RoomResult<PracticeRoomsSnapshot>;
  reset(jobId: string): RoomResult<PracticeRoomsSnapshot>;
} {
  const now = options?.now ?? (() => new Date());

  function read(jobId: string): RoomResult<PracticeRoomsSnapshot> {
    const config = getPracticeRooms(jobId);
    if (config.length === 0) return failure('This job is not an allowed fictional practice job.');
    let raw: string | null;
    try {
      raw = storage.getItem(STORAGE_PREFIX + jobId);
    } catch {
      return failure('Practice room storage could not be read. Browser storage may be blocked.');
    }
    if (raw === null) return { ok: true, value: defaults(jobId, config) };
    if (typeof raw !== 'string') return failure('Stored practice room data is invalid.');
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return failure('Stored practice room data is not valid JSON. Nothing was changed.');
    }
    return validateSnapshot(parsed, jobId, config);
  }

  function save(
    jobId: string,
    roomId: string,
    input: { checkedItemIds: readonly string[]; notes: string },
    markDone: boolean = false,
  ): RoomResult<PracticeRoomsSnapshot> {
    const config = getPracticeRooms(jobId);
    if (config.length === 0) return failure('This job is not an allowed fictional practice job.');
    const room = config.find((candidate) => candidate.id === roomId);
    if (!room) return failure('This room is not configured for the practice job.');
    if (!isRecord(input)) return failure('Practice room input is invalid.');
    if (typeof markDone !== 'boolean') return failure('Practice Done choice must be true or false.');
    const checks = validateChecks(input.checkedItemIds, room);
    if (!checks.ok) return checks;
    const notes = validateNotes(input.notes);
    if (!notes.ok) return notes;
    const allChecked = checks.value.length === room.checklist.length;
    if (markDone && !allChecked) return failure('Complete every checklist task before marking this room Done.');

    const existing = read(jobId);
    if (!existing.ok) return existing;
    const previous = existing.value.rooms[roomId];
    const sameData = previous.notes === notes.value &&
      JSON.stringify(previous.checkedItemIds) === JSON.stringify(checks.value);
    if (sameData && (!markDone || previous.status === 'done')) return existing;

    let updatedAt: string;
    try {
      updatedAt = now().toISOString();
      if (!validTimestamp(updatedAt)) return failure('Device clock time is invalid.');
    } catch {
      return failure('Device clock time could not be read.');
    }
    const snapshot = existing.value;
    snapshot.rooms[roomId] = {
      roomId,
      checkedItemIds: checks.value,
      notes: notes.value,
      status: markDone || (previous.status === 'done' && allChecked) ? 'done' : 'in_progress',
      updatedAt,
    };
    const serialized = JSON.stringify(snapshot);
    const key = STORAGE_PREFIX + jobId;
    try {
      storage.setItem(key, serialized);
    } catch {
      return failure('Practice rooms could not be saved. Browser storage may be blocked or full.');
    }
    // A failure never triggers a rollback, deletion or silent repair. Require
    // exact readback so blocked, discarded and altered writes cannot succeed.
    try {
      if (storage.getItem(key) !== serialized) {
        return failure('Practice rooms could not be verified after saving. Stored data did not match.');
      }
    } catch {
      return failure('Practice rooms could not be verified after saving. Storage could not be read.');
    }
    return { ok: true, value: snapshot };
  }

  function restore(jobId: string, previous: PracticeRoomState): RoomResult<PracticeRoomsSnapshot> {
    const config = getPracticeRooms(jobId);
    if (config.length === 0) return failure('This job is not an allowed fictional practice job.');
    if (!isRecord(previous)) return failure('Practice room state is invalid.');
    const room = config.find((candidate) => candidate.id === previous.roomId);
    if (!room) return failure('This room is not configured for the practice job.');

    // Reuse the stored state rules, including the empty default and prior
    // status and timestamp. Validation also creates a detached canonical copy.
    const candidate = defaults(jobId, config);
    candidate.rooms[room.id] = previous;
    const validated = validateSnapshot(candidate, jobId, config);
    if (!validated.ok) return validated;
    const restoredRoom = validated.value.rooms[room.id];

    // Only explicit Discard calls restore. Never roll back an unverified save
    // automatically, and read current rooms before replacing the affected one.
    const existing = read(jobId);
    if (!existing.ok) return existing;
    if (JSON.stringify(existing.value.rooms[room.id]) === JSON.stringify(restoredRoom)) return existing;

    const snapshot = existing.value;
    snapshot.rooms[room.id] = restoredRoom;
    const serialized = JSON.stringify(snapshot);
    const key = STORAGE_PREFIX + jobId;
    try {
      storage.setItem(key, serialized);
    } catch {
      return failure('Practice rooms could not be restored. Browser storage may be blocked or full.');
    }
    try {
      if (storage.getItem(key) !== serialized) {
        return failure('Practice rooms could not be verified after restoring. Stored data did not match.');
      }
    } catch {
      return failure('Practice rooms could not be verified after restoring. Storage could not be read.');
    }
    return { ok: true, value: snapshot };
  }

  function reset(jobId: string): RoomResult<PracticeRoomsSnapshot> {
    const config = getPracticeRooms(jobId);
    if (config.length === 0) return failure('This job is not an allowed fictional practice job.');
    const key = STORAGE_PREFIX + jobId;
    try {
      storage.removeItem(key);
    } catch {
      return failure('Practice rooms could not be reset. Browser storage may be blocked.');
    }
    try {
      if (storage.getItem(key) !== null) {
        return failure('Practice room reset could not be verified. Stored data is still present.');
      }
    } catch {
      return failure('Practice room reset could not be verified. Storage could not be read.');
    }
    return { ok: true, value: defaults(jobId, config) };
  }

  return { read, save, restore, reset };
}
