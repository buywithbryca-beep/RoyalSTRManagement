import type { AnalyzerDraft, LocalMedia } from './contract';

export const PRODUCTION_MODE = 'production' as const;
export interface ProductionStoredMedia {
  metadata: LocalMedia;
  /** Exact selected bytes, never replaced by conversion or a remote download. */
  original: Blob;
  /** Separate upload copy; original-only placeholder until upload_prepared is not false. */
  upload: Blob;
  frames: string[] | null;
}
/** Device cache only; server records remain authoritative through cleaner-analyzer. */
export interface ProductionSnapshot {
  version: 1;
  mode: typeof PRODUCTION_MODE;
  job_id: string;
  cleaner_id: string;
  draft: AnalyzerDraft | null;
  media: Record<string, ProductionStoredMedia>;
}
export interface ProductionStore {
  transaction<T>(operation: (state: ProductionSnapshot | null) => { state: ProductionSnapshot; value: T }): Promise<T>;
}
export class LocalPersistenceError extends Error {
  constructor(message = 'This device could not save the production draft and original files. Keep this screen open and retry; nothing was confirmed.') {
    super(message); this.name = 'LocalPersistenceError';
  }
}
export class DraftRevisionError extends Error {
  constructor() { super('A newer production draft is already saved. Reopen it before changing this draft.'); this.name = 'DraftRevisionError'; }
}
export function productionDatabaseName(jobId: string, cleanerId: string): string {
  return `tenouttaten-analyzer-production-v23:${jobId}:${cleanerId}`;
}
/** Explicit injected test port only, never a fallback for unavailable browser persistence. */
export function createMemoryProductionStore(initial: ProductionSnapshot | null = null): ProductionStore {
  let saved = structuredClone(initial);
  let tail: Promise<unknown> = Promise.resolve();
  return {
    transaction<T>(operation: (state: ProductionSnapshot | null) => { state: ProductionSnapshot; value: T }): Promise<T> {
      const pending = tail.then(() => {
        const next = operation(structuredClone(saved));
        const committed = structuredClone(next.state);
        const value = structuredClone(next.value);
        saved = committed;
        return value;
      });
      tail = pending.catch(() => undefined);
      return pending;
    },
  };
}
/** Compare durable metadata/frames and Blob descriptors without asynchronously releasing the IDB transaction.
 * IndexedDB's structured clone stores the original Blob bytes; no codec or remote readback is involved. */
function readbackMatches(expected: unknown, actual: unknown): boolean {
  if (expected instanceof Blob) return actual instanceof Blob && expected.size === actual.size && expected.type === actual.type;
  if (expected === null || typeof expected !== 'object') return Object.is(expected, actual);
  if (!actual || typeof actual !== 'object' || Array.isArray(expected) !== Array.isArray(actual)) return false;
  const left = Object.keys(expected), right = Object.keys(actual);
  if (left.length !== right.length || left.some(key => !Object.hasOwn(actual, key))) return false;
  return left.every(key => readbackMatches((expected as Record<string, unknown>)[key], (actual as Record<string, unknown>)[key]));
}
/** One read/write transaction commits draft, metadata, originals, upload bytes and frames atomically.
 * Readback is checked in that same transaction; success is acknowledged only after oncomplete. */
export function createIndexedDbProductionStore(options: { jobId: string; cleanerId: string; indexedDB?: IDBFactory }): ProductionStore {
  let connection: Promise<IDBDatabase> | null = null;
  function open(): Promise<IDBDatabase> {
    if (connection) return connection;
    const factory = options.indexedDB ?? globalThis.indexedDB;
    if (!factory) return Promise.reject(new LocalPersistenceError('IndexedDB is unavailable. Production originals cannot be saved on this device. No memory-only fallback was started.'));
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      let request: IDBOpenDBRequest;
      try { request = factory.open(productionDatabaseName(options.jobId, options.cleanerId), 1); }
      catch { reject(new LocalPersistenceError()); return; }
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains('device')) request.result.createObjectStore('device');
      };
      request.onerror = () => reject(new LocalPersistenceError());
      request.onblocked = () => reject(new LocalPersistenceError('Production storage is blocked by another tab. Close that tab and retry.'));
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); connection = null; };
        resolve(db);
      };
    }).catch((error: unknown) => { connection = null; throw error; });
    return connection;
  }
  return {
    async transaction<T>(operation: (state: ProductionSnapshot | null) => { state: ProductionSnapshot; value: T }): Promise<T> {
      const db = await open();
      return new Promise<T>((resolve, reject) => {
        let transaction: IDBTransaction;
        try { transaction = db.transaction('device', 'readwrite'); }
        catch { reject(new LocalPersistenceError()); return; }
        let value: T;
        let failure: unknown;
        let verified = false;
        const records = transaction.objectStore('device');
        const request = records.get('v23');
        request.onsuccess = () => {
          try {
            const next = operation((request.result as ProductionSnapshot | undefined) ?? null);
            value = structuredClone(next.value);
            const expected = structuredClone(next.state);
            records.put(expected, 'v23');
            const readback = records.get('v23');
            readback.onsuccess = () => {
              try {
                if (!readbackMatches(expected, readback.result)) throw new LocalPersistenceError('Production storage readback did not match the saved draft and originals. Nothing was confirmed.');
                verified = true;
              } catch (error) { failure = error; transaction.abort(); }
            };
          } catch (error) { failure = error; transaction.abort(); }
        };
        transaction.oncomplete = () => verified ? resolve(value) : reject(new LocalPersistenceError('Production storage completed without verified readback. Nothing was confirmed.'));
        transaction.onabort = () => reject(failure ?? new LocalPersistenceError());
        transaction.onerror = () => { failure ??= new LocalPersistenceError(); };
      });
    },
  };
}
