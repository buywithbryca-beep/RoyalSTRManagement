import type { AnalyzerDraft, LocalMedia } from './contract';

export const SANDBOX_MODE = 'integration-sandbox' as const;
export interface SandboxStoredMedia {
  metadata: LocalMedia;
  /** Exact selected bytes, never replaced by a conversion or a remote download. */
  original: Blob;
  /** Separate upload copy; original-only placeholder until metadata.upload_prepared is not false. */
  upload: Blob;
  frames: string[] | null;
}
/** Device cache only. There is deliberately no request/receipt/server-record table. */
export interface SandboxSnapshot {
  version: 1;
  mode: typeof SANDBOX_MODE;
  job_id: string;
  cleaner_id: string;
  draft: AnalyzerDraft | null;
  media: Record<string, SandboxStoredMedia>;
}
export interface SandboxStore {
  transaction<T>(operation: (state: SandboxSnapshot | null) => { state: SandboxSnapshot; value: T }): Promise<T>;
}
export class LocalPersistenceError extends Error {
  constructor(message = 'This device could not save the sandbox draft and original files. Keep this screen open and retry; nothing was confirmed.') {
    super(message); this.name = 'LocalPersistenceError';
  }
}
export class DraftRevisionError extends Error {
  constructor() { super('A newer sandbox draft is already saved. Reopen it before changing this draft.'); this.name = 'DraftRevisionError'; }
}
export function sandboxDatabaseName(jobId: string, cleanerId: string): string {
  return `tenouttaten-analyzer-sandbox-v23:${jobId}:${cleanerId}`;
}
/** Explicit offline test port, never a fallback for unavailable browser persistence. */
export function createMemorySandboxStore(initial: SandboxSnapshot | null = null): SandboxStore {
  let saved = structuredClone(initial);
  let tail: Promise<unknown> = Promise.resolve();
  return {
    transaction<T>(operation: (state: SandboxSnapshot | null) => { state: SandboxSnapshot; value: T }): Promise<T> {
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
/** One IDB read/write transaction commits draft, metadata, originals, upload bytes and frames atomically. */
export function createIndexedDbSandboxStore(options: { jobId: string; cleanerId: string; indexedDB?: IDBFactory }): SandboxStore {
  let connection: Promise<IDBDatabase> | null = null;
  function open(): Promise<IDBDatabase> {
    if (connection) return connection;
    const factory = options.indexedDB ?? globalThis.indexedDB;
    if (!factory) return Promise.reject(new LocalPersistenceError('IndexedDB is unavailable. Sandbox originals cannot be saved on this device. No memory-only fallback was started.'));
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      let request: IDBOpenDBRequest;
      try { request = factory.open(sandboxDatabaseName(options.jobId, options.cleanerId), 1); }
      catch { reject(new LocalPersistenceError()); return; }
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains('device')) request.result.createObjectStore('device');
      };
      request.onerror = () => reject(new LocalPersistenceError());
      request.onblocked = () => reject(new LocalPersistenceError('Sandbox storage is blocked by another tab. Close that tab and retry.'));
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); connection = null; };
        resolve(db);
      };
    }).catch((error: unknown) => { connection = null; throw error; });
    return connection;
  }
  return {
    async transaction<T>(operation: (state: SandboxSnapshot | null) => { state: SandboxSnapshot; value: T }): Promise<T> {
      const db = await open();
      return new Promise<T>((resolve, reject) => {
        let transaction: IDBTransaction;
        try { transaction = db.transaction('device', 'readwrite'); }
        catch { reject(new LocalPersistenceError()); return; }
        let value: T;
        let failure: unknown;
        const records = transaction.objectStore('device');
        const request = records.get('v23');
        request.onsuccess = () => {
          try {
            const next = operation((request.result as SandboxSnapshot | undefined) ?? null);
            value = structuredClone(next.value);
            records.put(next.state, 'v23');
          } catch (error) { failure = error; transaction.abort(); }
        };
        transaction.oncomplete = () => resolve(value);
        transaction.onabort = () => reject(failure ?? new LocalPersistenceError());
        transaction.onerror = () => { failure ??= new LocalPersistenceError(); };
      });
    },
  };
}
