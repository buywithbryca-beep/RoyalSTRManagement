import type { AnalyzerDraft, CleanerAnalysis, FinalCorrection, FinalFinding, LocalMedia, OpenIssue, Receipt, ServerDraft } from './contract';

export interface StoredMedia {
  metadata: LocalMedia;
  blob: Blob;
  staged: { path: string; content_type: string; size_bytes: number; blob: Blob } | null;
}
export interface StoredRequest {
  cleaner_id: string;
  receipt: Receipt;
  analysis: CleanerAnalysis | null;
  original: Record<string, unknown> | null;
  analyzed_at: string | null;
  analysis_key: string | null;
  attempt_token: string | null;
  timeout_delivered: boolean;
  /** Optional only for earlier V2 persisted snapshots; upgraded in place. */
  draft?: ServerDraft;
  final?: FinalCorrection | null;
}
export interface StoredIssue extends OpenIssue {
  job_id: string;
  room_id: string | null;
  open: boolean;
}
export interface StoredAssessment {
  id: string;
  request_id: string;
  home_id: string;
  room_id: string | null;
  original: Record<string, unknown> | null;
  correction: { final: FinalFinding; cleaner_disagrees: boolean; cleaner_note: string };
  source: { app: 'tenouttaten'; job_id: string; cleaner_id: string; request_id: string; room_label: string | null; analyzed_at: string | null; submitted_at: string; engine_models: string[] };
}
export interface AnalyzerSnapshot {
  version: 2;
  mode: 'local-simulation';
  draft: AnalyzerDraft | null;
  requests: Record<string, StoredRequest>;
  media: Record<string, StoredMedia>;
  issues: StoredIssue[];
  assessments: StoredAssessment[];
  evidence: { issue_id: string; observation_id: string; added_by: string; added_at: string }[];
  captures: { capture_id: string; request_id: string; home_id: string; room_id: string | null; created_by: string; device_time: string; created_at: string; path: string; walkthrough_id: null }[];
  analysis_daily: Record<string, number>;
  counters: { analyses: number; sample_runs: number; assessments: number; issues: number; evidence: number; captures: number; notifications: number };
}
/** The callback is synchronous: all state changes commit together or none do. */
export interface AnalyzerStore {
  transaction<T>(operation: (state: AnalyzerSnapshot | null) => { state: AnalyzerSnapshot; value: T }): Promise<T>;
}
export class LocalPersistenceError extends Error {
  constructor(message = 'This device could not save the local demo. Nothing was confirmed. Please keep this screen open and try again.') {
    super(message);
    this.name = 'LocalPersistenceError';
  }
}

/** Explicit test port, never an automatic browser fallback. Blob bytes are cloned too. */
export function createMemoryAnalyzerStore(initial: AnalyzerSnapshot | null = null): AnalyzerStore {
  let saved = structuredClone(initial);
  let tail: Promise<unknown> = Promise.resolve();
  return {
    transaction<T>(operation: (state: AnalyzerSnapshot | null) => { state: AnalyzerSnapshot; value: T }): Promise<T> {
      const result = tail.then(() => {
        const next = operation(structuredClone(saved));
        const committed = structuredClone(next.state);
        const value = structuredClone(next.value);
        saved = committed;
        return value;
      });
      tail = result.catch(() => undefined);
      return result;
    },
  };
}

/** One record and one read/write transaction include original Blobs and simulated server data. */
export function createIndexedDbAnalyzerStore(options: { indexedDB?: IDBFactory; name?: string } = {}): AnalyzerStore {
  let connection: Promise<IDBDatabase> | null = null;
  function open(): Promise<IDBDatabase> {
    if (connection) return connection;
    const factory = options.indexedDB ?? globalThis.indexedDB;
    if (!factory) return Promise.reject(new LocalPersistenceError('IndexedDB is unavailable. The local demo cannot save receipts or original files on this device.'));
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      let request: IDBOpenDBRequest;
      try { request = factory.open(options.name ?? 'tenouttaten-analyzer-local-v2', 1); }
      catch { reject(new LocalPersistenceError()); return; }
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains('snapshot')) request.result.createObjectStore('snapshot');
      };
      request.onerror = () => reject(new LocalPersistenceError());
      request.onblocked = () => reject(new LocalPersistenceError('Local demo storage is blocked by another tab. Close the other demo tab and try again.'));
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); connection = null; };
        resolve(db);
      };
    }).catch((error: unknown) => { connection = null; throw error; });
    return connection;
  }
  return {
    async transaction<T>(operation: (state: AnalyzerSnapshot | null) => { state: AnalyzerSnapshot; value: T }): Promise<T> {
      const db = await open();
      return new Promise<T>((resolve, reject) => {
        let transaction: IDBTransaction;
        try { transaction = db.transaction('snapshot', 'readwrite'); }
        catch { reject(new LocalPersistenceError()); return; }
        let value: T;
        let failure: unknown;
        const store = transaction.objectStore('snapshot');
        const request = store.get('v2');
        request.onsuccess = () => {
          try {
            const next = operation((request.result as AnalyzerSnapshot | undefined) ?? null);
            value = structuredClone(next.value);
            store.put(next.state, 'v2');
          } catch (error) { failure = error; transaction.abort(); }
        };
        transaction.oncomplete = () => resolve(value);
        transaction.onabort = () => reject(failure ?? new LocalPersistenceError());
        transaction.onerror = () => { failure ??= new LocalPersistenceError(); };
      });
    },
  };
}
