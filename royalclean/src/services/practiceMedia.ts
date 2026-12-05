// Device-only fictional practice media. No upload, backend, auth or production writes.
// Metadata and original Blob live in separate stores committed atomically. listPracticeMedia
// joins them into MediaRecord; listPracticeMediaMetadata/counts never load image Blobs.
export const PRACTICE_MEDIA_EVENT = 'royalclean:media-change';
export const PRACTICE_MEDIA_JOB = 'practice-willow';
export const PRACTICE_MEDIA_MAX_BYTES = 15 * 1024 * 1024;
export const PRACTICE_MEDIA_MAX_PER_JOB = 40;
export const PRACTICE_MEDIA_CAPTION_LIMIT = 2000;
export const PRACTICE_MEDIA_SCOPES = ['room', 'inventory', 'issue', 'purchase', 'reference', 'hero'] as const;
export type MediaScope = typeof PRACTICE_MEDIA_SCOPES[number];
export interface MediaMetadata {
  id: string; jobId: string; scope: MediaScope; key: string; name: string;
  type: string; size: number; caption: string; createdAt: string;
  order?: number;
}
export interface MediaRecord extends MediaMetadata { blob: Blob }
export interface MediaChangeStatus {
  pending: number; failed: number; unsaved: number; errors: string[];
}
export interface MediaSummary extends MediaChangeStatus {
  persistedOnly: true; persistedCount: number; byScope: Record<MediaScope, number>;
}
export interface MediaTarget { jobId: string; scope: MediaScope; key: string }
const DB_NAME = 'royalclean.practice.media.v1';
const STORE = 'metadata';
const BLOBS = 'blobs';
const active = new Map<string, { jobId: string; promise: Promise<unknown> }>();
const failures = new Map<string, { jobId: string; error: string }>();
const drafts = new Map<string, { jobId: string; unsaved: number; failed: number }>();
let unloadGuardInstalled = false;
let sequence = 0;

const lockedJobs = new Set<string>();
let accessGuard: {
  isJobLocked?: (jobId: string) => boolean;
  isPracticeManager?: (jobId: string) => boolean;
} = {};
// Install callbacks that read current parent state (including persisted submission).
// They are evaluated again inside the write transaction after image decoding.
export function setPracticeMediaAccessGuard(guard: typeof accessGuard): void {
  accessGuard = guard;
  announce(PRACTICE_MEDIA_JOB);
}
export function setPracticeMediaJobLocked(jobId: string, locked: boolean): void {
  validateJob(jobId);
  if (locked) lockedJobs.add(jobId); else lockedJobs.delete(jobId);
  announce(jobId);
}
export function isPracticeMediaManager(jobId: string): boolean {
  return jobId === PRACTICE_MEDIA_JOB && accessGuard.isPracticeManager?.(jobId) === true;
}
function assertWritable(target: MediaTarget): void {
  if (lockedJobs.has(target.jobId) || accessGuard.isJobLocked?.(target.jobId)) throw new Error('This submitted practice job is locked. Photo changes are not allowed.');
  if ((target.scope === 'reference' || target.scope === 'hero') && !isPracticeMediaManager(target.jobId)) throw new Error('Property and reference photos are read only for cleaners.');
}
function mediaOrder(a: MediaMetadata, b: MediaMetadata): number {
  const context = a.scope.localeCompare(b.scope) || a.key.localeCompare(b.key);
  if (context) return context;
  const order = (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER);
  if (order) return order;
  return a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);
}
function targetKey(target: MediaTarget): string { return JSON.stringify([target.jobId, target.scope, target.key]); }
function validateTarget(target: MediaTarget, mutation = false): void {
  if (target.jobId !== PRACTICE_MEDIA_JOB) throw new Error('This is not an allowed fictional practice job.');
  if (!PRACTICE_MEDIA_SCOPES.includes(target.scope)) throw new Error('This photo scope is not supported.');
  if (typeof target.key !== 'string' || !target.key.trim() || target.key.length > 160) throw new Error('A photo key of 1–160 characters is required.');
  if (mutation) assertWritable(target);
}
function validateJob(jobId: string): void {
  if (jobId !== PRACTICE_MEDIA_JOB) throw new Error('This is not an allowed fictional practice job.');
}
function captionText(value: string): string {
  if (typeof value !== 'string' || value.length > PRACTICE_MEDIA_CAPTION_LIMIT) throw new Error('Captions must be 2,000 characters or fewer.');
  return value;
}
export function mediaError(error: unknown): string {
  if (error instanceof Error && error.message) {
    if (error.name === 'QuotaExceededError') return 'Device storage is full. Free space or remove a saved practice photo, then retry.';
    if (error.name === 'SecurityError' || error.name === 'InvalidStateError') return 'Device photo storage is blocked or unavailable. Allow browser storage, then retry.';
    return error.message;
  }
  return 'The local photo save failed. Your selection is not confirmed saved. Retry before leaving.';
}
export function getPracticeMediaStatus(jobId?: string): MediaChangeStatus {
  const matches = (value: { jobId: string }) => !jobId || value.jobId === jobId;
  const draftValues = [...drafts.values()].filter(matches);
  const failedValues = [...failures.values()].filter(matches);
  return {
    pending: [...active.values()].filter(matches).length,
    failed: Math.max(failedValues.length, draftValues.reduce((n, d) => n + d.failed, 0)),
    unsaved: draftValues.reduce((n, d) => n + d.unsaved, 0),
    errors: failedValues.map((value) => value.error),
  };
}
export function hasPendingMedia(): boolean {
  const state = getPracticeMediaStatus();
  return state.pending > 0 || state.failed > 0 || state.unsaved > 0;
}
function announce(jobId: string): void {
  if (typeof window === 'undefined') return;
  if (!unloadGuardInstalled) {
    window.addEventListener('beforeunload', (event) => {
      if (hasPendingMedia()) { event.preventDefault(); event.returnValue = ''; }
    });
    unloadGuardInstalled = true;
  }
  window.dispatchEvent(new CustomEvent(PRACTICE_MEDIA_EVENT, { detail: { jobId, ...getPracticeMediaStatus(jobId) } }));
}
// A component keeps failed File/caption drafts in memory and reports them here. Do not
// clear on unmount: navigation must be gated by hasPendingMedia() in the parent router.
export function setPracticeMediaDraftState(token: string, jobId: string, unsaved: number, failed = 0): void {
  validateJob(jobId);
  if (unsaved > 0 || failed > 0) drafts.set(token, { jobId, unsaved, failed });
  else drafts.delete(token);
  announce(jobId);
}
// Explicit discard or retry success only; never silently clear failed saves.
export function clearPracticeMediaFailure(target: MediaTarget): void {
  validateTarget(target);
  failures.delete(targetKey(target));
  announce(target.jobId);
}
// Waits for currently running saves/decodes, not indefinitely for a user retry.
// False means a failed/dirty draft still blocks navigation/clock out.
export async function waitForPendingMedia(): Promise<boolean> {
  while (active.size) await Promise.allSettled([...active.values()].map((item) => item.promise));
  return !hasPendingMedia();
}
function mutate<T>(target: MediaTarget, work: () => Promise<T>): Promise<T> {
  try { validateTarget(target); } catch (error) { return Promise.reject(error); }
  const id = String(++sequence);
  const promise = Promise.resolve().then(work).then((value) => {
    failures.delete(targetKey(target));
    return value;
  }, (error: unknown) => {
    failures.set(targetKey(target), { jobId: target.jobId, error: mediaError(error) });
    throw error;
  }).finally(() => { active.delete(id); announce(target.jobId); });
  active.set(id, { jobId: target.jobId, promise });
  announce(target.jobId);
  return promise;
}
function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) { reject(new Error('IndexedDB photo storage is unavailable in this browser.')); return; }
    let settled = false;
    const timer = setTimeout(() => fail(new Error('Photo storage did not open in time. Close other TenOuttaTen Clean tabs and retry.')), 8000);
    const fail = (error: unknown) => { if (!settled) { settled = true; clearTimeout(timer); reject(error); } };
    let request: IDBOpenDBRequest;
    try { request = window.indexedDB.open(DB_NAME, 1); } catch (error) { fail(error); return; }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' }).createIndex('jobId', 'jobId');
      if (!db.objectStoreNames.contains(BLOBS)) db.createObjectStore(BLOBS);
    };
    request.onblocked = () => fail(new Error('Photo storage is waiting for another tab. Close other TenOuttaTen Clean tabs and retry.'));
    request.onerror = () => fail(request.error ?? new Error('Photo storage could not be opened.'));
    request.onsuccess = () => {
      const db = request.result;
      if (settled) { db.close(); return; }
      settled = true; clearTimeout(timer);
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}
// All success paths wait for transaction completion, not individual request success.
async function transaction<T>(mode: IDBTransactionMode, work: (tx: IDBTransaction, set: (result: T) => void, fail: (error: unknown) => void) => void): Promise<T> {
  const db = await openDatabase();
  return new Promise<T>((resolve, reject) => {
    let tx: IDBTransaction;
    try { tx = db.transaction([STORE, BLOBS], mode); } catch (error) { db.close(); reject(error); return; }
    let result: T;
    let cause: unknown;
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true; clearTimeout(timer); db.close();
      if (ok) resolve(result); else reject(cause ?? tx.error ?? new Error('Local photo transaction was aborted. Nothing is confirmed saved.'));
    };
    const fail = (error: unknown) => { cause = error; try { tx.abort(); } catch { finish(false); } };
    const timer = setTimeout(() => fail(new Error('Local photo save timed out. Retry; no save has been confirmed.')), 12000);
    tx.oncomplete = () => finish(true);
    tx.onabort = () => finish(false);
    tx.onerror = () => { cause ??= tx.error; };
    try { work(tx, (value) => { result = value; }, fail); } catch (error) { fail(error); }
  });
}
function checkedMetadata(value: MediaMetadata, jobId: string): MediaMetadata {
  if (!value || value.jobId !== jobId || typeof value.id !== 'string' || typeof value.name !== 'string' || typeof value.type !== 'string' || typeof value.size !== 'number' || typeof value.createdAt !== 'string') throw new Error('Stored photo metadata is invalid. Nothing was changed.');
  if (value.order !== undefined && (!Number.isSafeInteger(value.order) || value.order < 0)) throw new Error('Stored reference photo order is invalid. Nothing was changed.');
  validateTarget(value); captionText(value.caption);
  return value;
}
export async function listPracticeMediaMetadata(jobId: string): Promise<MediaMetadata[]> {
  validateJob(jobId);
  return transaction<MediaMetadata[]>('readonly', (tx, set, fail) => {
    const request = tx.objectStore(STORE).index('jobId').getAll(jobId);
    request.onsuccess = () => {
      try { set((request.result as MediaMetadata[]).map((item) => checkedMetadata(item, jobId)).sort(mediaOrder)); } catch (error) { fail(error); }
    };
  });
}
export async function listPracticeMedia(jobId: string): Promise<MediaRecord[]> {
  validateJob(jobId);
  return transaction<MediaRecord[]>('readonly', (tx, set, fail) => {
    const request = tx.objectStore(STORE).index('jobId').getAll(jobId);
    request.onsuccess = () => {
      try {
        const metadata = (request.result as MediaMetadata[]).map((item) => checkedMetadata(item, jobId));
        const records: MediaRecord[] = [];
        set(records);
        for (const item of metadata) {
          const blobRequest = tx.objectStore(BLOBS).get(item.id);
          blobRequest.onsuccess = () => {
            if (!(blobRequest.result instanceof Blob) || blobRequest.result.size !== item.size) { fail(new Error('A saved photo Blob is missing or invalid. Nothing was changed.')); return; }
            records.push({ ...item, blob: blobRequest.result });
            records.sort(mediaOrder);
          };
        }
      } catch (error) { fail(error); }
    };
  });
}
export async function countPracticeMedia(jobId: string): Promise<MediaSummary> {
  const records = await listPracticeMediaMetadata(jobId);
  const byScope = Object.fromEntries(PRACTICE_MEDIA_SCOPES.map((scope) => [scope, 0])) as Record<MediaScope, number>;
  for (const record of records) byScope[record.scope]++;
  return { persistedOnly: true, persistedCount: records.length, byScope, ...getPracticeMediaStatus(jobId) };
}
export const getPracticeMediaSummary = countPracticeMedia;

async function verifiedImage(file: Blob, name: string): Promise<string> {
  if (!(file instanceof Blob) || file.size === 0) throw new Error('Choose a non-empty image file.');
  if (file.size > PRACTICE_MEDIA_MAX_BYTES) throw new Error('Each photo must be 15 MiB or smaller. Choose a smaller JPEG, PNG, WebP or GIF.');
  const head = new Uint8Array(await file.slice(0, 32).arrayBuffer());
  const ascii = (start: number, end: number) => String.fromCharCode(...head.slice(start, end));
  let type = '';
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) type = 'image/jpeg';
  else if ([137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => head[index] === byte)) type = 'image/png';
  else if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') type = 'image/webp';
  else if (ascii(0, 6) === 'GIF87a' || ascii(0, 6) === 'GIF89a') type = 'image/gif';
  if (!type) {
    if (/\.(heic|heif)$/i.test(name) || ascii(4, 8) === 'ftyp') throw new Error('HEIC/HEIF is not supported here. On iPhone choose a JPEG from your library or use Camera Settings → Formats → Most Compatible, then select again. No conversion or upload occurred.');
    throw new Error('Choose a real JPEG, PNG, WebP or GIF image. The selected file format is not supported.');
  }
  if (typeof window === 'undefined') throw new Error('Image verification requires a browser.');
  const url = URL.createObjectURL(new Blob([file], { type }));
  try {
    await new Promise<void>((resolve, reject) => {
      const image = new Image();
      const finish = (error?: Error) => { clearTimeout(timer); image.onload = null; image.onerror = null; image.src = ''; if (error) reject(error); else resolve(); };
      const timer = setTimeout(() => finish(new Error('This image could not be decoded in time. Choose another JPEG, PNG, WebP or GIF.')), 10000);
      image.onload = () => finish(image.naturalWidth > 0 && image.naturalHeight > 0 ? undefined : new Error('This image has no readable pixels.'));
      image.onerror = () => finish(new Error('This browser could not decode the image. Choose another JPEG, PNG, WebP or GIF; no save is confirmed.'));
      image.src = url;
    });
  } finally { URL.revokeObjectURL(url); }
  return type;
}
export function savePracticeMedia(target: MediaTarget, file: File, caption = ''): Promise<MediaRecord> {
  return mutate(target, async () => {
    validateTarget(target, true); captionText(caption);
    const type = await verifiedImage(file, file.name);
    const id = window.crypto.randomUUID();
    const record: MediaRecord = { ...target, id, name: file.name.slice(0, 255), type, size: file.size, caption, createdAt: new Date().toISOString(), blob: file };
    await transaction<void>('readwrite', (tx, set, fail) => {
      const count = tx.objectStore(STORE).index('jobId').count(target.jobId);
      count.onsuccess = () => {
        try { assertWritable(target); } catch (error) { fail(error); return; }
        if (count.result >= PRACTICE_MEDIA_MAX_PER_JOB) { fail(new Error('This practice job already has 40 saved photos. Remove a saved photo before adding another.')); return; }
        const { blob, ...metadata } = record;
        tx.objectStore(STORE).add(metadata); tx.objectStore(BLOBS).add(blob, id); set(undefined);
      };
    });
    return record;
  });
}
function existingRecord(tx: IDBTransaction, target: MediaTarget, id: string, callback: (record: MediaMetadata) => void, fail: (error: unknown) => void): void {
  const request = tx.objectStore(STORE).get(id);
  request.onsuccess = () => {
    try {
      assertWritable(target);
      const record = checkedMetadata(request.result as MediaMetadata, target.jobId);
      if (record.scope !== target.scope || record.key !== target.key) throw new Error('This photo belongs to a different practice section.');
      callback(record);
    } catch (error) { fail(error); }
  };
}
export function replacePracticeMedia(target: MediaTarget, id: string, file: File): Promise<MediaMetadata> {
  return mutate(target, async () => {
    validateTarget(target, true);
    const type = await verifiedImage(file, file.name);
    return transaction<MediaMetadata>('readwrite', (tx, set, fail) => {
      existingRecord(tx, target, id, (old) => {
        const record = { ...old, name: file.name.slice(0, 255), type, size: file.size };
        tx.objectStore(STORE).put(record); tx.objectStore(BLOBS).put(file, id); set(record);
      }, fail);
    });
  });
}
export function updatePracticeMediaCaption(target: MediaTarget, id: string, caption: string): Promise<MediaMetadata> {
  return mutate(target, async () => {
    validateTarget(target, true); captionText(caption);
    return transaction<MediaMetadata>('readwrite', (tx, set, fail) => {
      existingRecord(tx, target, id, (old) => { const record = { ...old, caption }; tx.objectStore(STORE).put(record); set(record); }, fail);
    });
  });
}
export function deletePracticeMedia(target: MediaTarget, id: string): Promise<void> {
  return mutate(target, async () => {
    validateTarget(target, true);
    await transaction<void>('readwrite', (tx, set, fail) => {
      existingRecord(tx, target, id, () => { tx.objectStore(STORE).delete(id); tx.objectStore(BLOBS).delete(id); set(undefined); }, fail);
    });
  });
}

// Manager-only, exact-set atomic reorder. Never rewrites or drops the original Blobs.
export function reorderPracticeMedia(target: MediaTarget, orderedIds: string[]): Promise<void> {
  return mutate(target, async () => {
    validateTarget(target, true);
    if (target.scope !== 'reference' || !isPracticeMediaManager(target.jobId)) throw new Error('Only the practice manager can reorder reference photos.');
    if (!Array.isArray(orderedIds) || new Set(orderedIds).size !== orderedIds.length) throw new Error('Reference order must contain each photo exactly once.');
    await transaction<void>('readwrite', (tx, set, fail) => {
      const request = tx.objectStore(STORE).index('jobId').getAll(target.jobId);
      request.onsuccess = () => {
        try {
          assertWritable(target);
          const records = (request.result as MediaMetadata[]).filter((item) => item.scope === target.scope && item.key === target.key);
          if (records.length !== orderedIds.length || records.some((item) => !orderedIds.includes(item.id))) throw new Error('The reference photos changed. Reload and retry ordering.');
          for (const record of records) tx.objectStore(STORE).put({ ...record, order: orderedIds.indexOf(record.id) });
          set(undefined);
        } catch (error) { fail(error); }
      };
    });
  });
}
