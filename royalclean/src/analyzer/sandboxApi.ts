import { createClient, FunctionsHttpError } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import { AnalyzerApiError, migrateAnalyzerDraft, rekeyPendingCapture } from './contract';
import type { Action, AnalyzerDraft, ApiBody, BodyMap, Context, DemoScenario, LocalAnalyzerClient, LocalMedia, MediaKind, Receipt, ResponseMap } from './contract';
import { createIndexedDbSandboxStore, DraftRevisionError, LocalPersistenceError, SANDBOX_MODE } from './sandboxStore';
import type { SandboxSnapshot, SandboxStoredMedia, SandboxStore } from './sandboxStore';
import { assertMediaSize, convertPhotoToJpeg, extractVideoFrames, mediaExtension, normalizeMediaMime, prepareMediaUpload } from './mediaProcessing';
import { adapterError, normalizeResponseV21, parseGatewayErrorV21, toWireBodyV21, validateFramesV21 } from './wireV21';

export { createMemorySandboxStore, createIndexedDbSandboxStore, DraftRevisionError, LocalPersistenceError } from './sandboxStore';
export type { SandboxStore, SandboxSnapshot } from './sandboxStore';
export const SANDBOX_JOB_ID = '30000000-5a4d-0000-0000-000000000001';
export const SANDBOX_CLEANER_ID = 'cccccccc-5a4d-0000-0000-000000000001';
export const SANDBOX_ANON_KEY = 'sandbox-anon';
export const SANDBOX_PROXY_PATH = '/__analyzer-sandbox';
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const FIXTURES = {
  'casey@sandbox.test': SANDBOX_CLEANER_ID,
  'dana@sandbox.test': 'cccccccc-5a4d-0000-0000-000000000002',
  'practice@sandbox.test': 'cccccccc-5a4d-0000-0000-000000000003',
} as const;
export class AnalyzerConnectivityError extends Error {
  constructor(message = 'The sandbox connection was lost. Check status with the same request ID before retrying. No replacement request was created.') {
    super(message); this.name = 'AnalyzerConnectivityError';
  }
}
export interface SandboxAnalyzerOptions {
  /** Explicit offline/test port only: current V2.3 loopback on 54330, or the same-origin dev proxy. */
  baseUrl?: string;
  jobId?: string;
  email?: keyof typeof FIXTURES;
  store?: SandboxStore;
  fetch?: typeof globalThis.fetch;
  now?: () => Date;
  uuid?: () => string;
  /** Local deterministic media test ports; neither is an AI/network provider. */
  photoConverter?: typeof convertPhotoToJpeg;
  frameExtractor?: typeof extractVideoFrames;
}
export function sandboxAuthStorageKey(cleanerId: string): string { return `tenouttaten-analyzer-sandbox-v23-auth:${cleanerId}`; }
function developmentBrowser(): boolean { return typeof window !== 'undefined' && import.meta.env?.DEV === true; }
export function validateSandboxBaseUrl(input?: string): string {
  if (typeof window !== 'undefined' && !developmentBrowser()) throw new Error('Integration sandbox is disabled outside the development preview.');
  if (!input && !developmentBrowser()) throw new Error('Node/test sandbox clients require an explicit loopback URL on port 54330.');
  const origin = typeof window !== 'undefined' ? window.location.origin : undefined;
  let url: URL;
  try { url = new URL(input ?? SANDBOX_PROXY_PATH, origin); }
  catch { throw new Error('Invalid sandbox URL. Only the same-origin development proxy or loopback port 54330 is allowed.'); }
  const loopback = url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) && url.port === '54330' && (url.pathname === '/' || url.pathname === '');
  const proxy = developmentBrowser() && url.origin === origin && url.pathname.replace(/\/$/, '') === SANDBOX_PROXY_PATH;
  if ((!loopback && !proxy) || url.username || url.password || url.search || url.hash) throw new Error('Refused non-sandbox URL. Production, OPS and external project endpoints are never allowed.');
  return url.href.replace(/\/$/, '');
}
function validId(value: string): void { if (!UUID.test(value)) throw adapterError('INVALID_REQUEST', 400, 'A valid request or capture UUID is required.'); }
function editable(receipt: Receipt): void {
  if (receipt.state === 'analyzing') throw adapterError('IN_PROGRESS', 409, 'Analysis is still running. Check status before editing files.', receipt);
  if (!['open', 'analyzed'].includes(receipt.state)) throw adapterError('WRONG_STATE', 409, 'Files in this request cannot be changed. The saved originals are retained.', receipt);
}
function immutableMetadata(before: LocalMedia, after: LocalMedia): void {
  for (const key of ['capture_id', 'request_id', 'kind', 'name', 'content_type', 'size_bytes', 'original_size_bytes', 'original_content_type', 'device_time'] as const) {
    if (before[key] !== after[key]) throw adapterError('INVALID_REQUEST', 400, 'Original evidence metadata cannot be changed.');
  }
  if ((before.upload_prepared !== false) !== (after.upload_prepared !== false)) throw adapterError('INVALID_REQUEST', 400, 'Only successful local preparation can change upload readiness.');
}

/** Real package gateway + SQL via the existing Supabase SDK. Never a production or simulated-response adapter. */
export function createSandboxAnalyzerClient(options: SandboxAnalyzerOptions = {}): LocalAnalyzerClient {
  const baseUrl = validateSandboxBaseUrl(options.baseUrl);
  const jobId = options.jobId ?? SANDBOX_JOB_ID;
  if (!/^30000000-5a4d-0000-0000-00000000000[1-6]$/.test(jobId)) throw new Error('Only the six attached sandbox fixture jobs are supported.');
  const email = options.email ?? 'casey@sandbox.test';
  const cleanerId = FIXTURES[email];
  if (!cleanerId) throw new Error('Only an attached sandbox fixture cleaner can sign in.');
  const store = options.store ?? createIndexedDbSandboxStore({ jobId, cleanerId });
  const now = options.now ?? (() => new Date());
  const newId = options.uuid ?? (() => globalThis.crypto.randomUUID());
  const transport = options.fetch ?? globalThis.fetch;
  const base = new URL(baseUrl);
  const prefix = base.pathname.replace(/\/$/, '');
  const scopedFetch: typeof globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const path = url.pathname.slice(prefix.length);
    const auth = /^\/auth\/v1\/(token|user|logout)$/.test(path);
    const gateway = path === '/functions/v1/cleaner-analyzer';
    const storage = path.startsWith(`/storage/v1/object/rs-media/cleaning/${jobId}/${cleanerId}/`);
    if (url.origin !== base.origin || !url.pathname.startsWith(`${prefix}/`) || (!auth && !gateway && !storage)) throw new Error('Sandbox transport refused an out-of-scope endpoint.');
    // No credential-bearing redirects, production cookies, management REST reads or other functions.
    return transport(input, { ...init, redirect: 'error', credentials: 'omit' });
  };
  let sdk: SupabaseClient | null = null;
  function supabase(): SupabaseClient {
    return sdk ??= createClient(baseUrl, SANDBOX_ANON_KEY, { auth: {
      storageKey: sandboxAuthStorageKey(cleanerId), persistSession: developmentBrowser(), autoRefreshToken: false, detectSessionInUrl: false,
    }, global: { fetch: scopedFetch } });
  }
  let authentication: Promise<void> | null = null;
  async function signIn(): Promise<void> {
    if (!authentication) {
      authentication = (async () => {
        const { data, error } = await supabase().auth.signInWithPassword({ email, password: 'sandbox-pass' });
        if (error) {
          if (error.status === 0 || !error.status || error.name === 'AuthRetryableFetchError') throw new AnalyzerConnectivityError('Sandbox sign in could not connect. The draft and original files were not replaced.');
          throw adapterError('SIGN_IN', error.status, error.message);
        }
        if (!data.session || data.user?.id !== cleanerId || data.user.email?.toLowerCase() !== email) throw adapterError('SIGN_IN', 401, 'Sandbox sign in returned a different identity. Nothing was loaded or overwritten.');
      })().catch((error: unknown) => { authentication = null; throw error; });
    }
    await authentication;
    const { data, error } = await supabase().auth.getSession();
    if (error || !data.session || data.session.user.id !== cleanerId) {
      authentication = null;
      throw adapterError('SIGN_IN', 401, error?.message ?? 'The sandbox session is unavailable. Retry with the same request ID.');
    }
  }
  function transaction<T>(operation: (state: SandboxSnapshot) => T): Promise<T> {
    return store.transaction(stored => {
      const state: SandboxSnapshot = stored ?? { version: 1, mode: SANDBOX_MODE, job_id: jobId, cleaner_id: cleanerId, draft: null, media: {} };
      if (state.version !== 1 || state.mode !== SANDBOX_MODE || state.job_id !== jobId || state.cleaner_id !== cleanerId) throw new LocalPersistenceError('The saved sandbox data belongs to a different mode, job or cleaner. Nothing was overwritten.');
      if (state.draft) migrateAnalyzerDraft(state.draft);
      return { state, value: operation(state) };
    });
  }
  function ownedMedia(state: SandboxSnapshot, captureId: string, requestId?: string): SandboxStoredMedia {
    validId(captureId);
    const media = state.media[captureId];
    if (!media || media.metadata.capture_id !== captureId || (requestId && media.metadata.request_id !== requestId)) throw adapterError('MEDIA_NOT_READY', 422, 'The original file is not saved for this request. Keep the selected original and retry saving.');
    return media;
  }
  let sections: Context['sections'] | undefined;
  async function call<A extends Action>(body: BodyMap[A]): Promise<ResponseMap[A]> {
    if ('job_id' in body && body.job_id !== jobId) throw adapterError('NOT_YOUR_JOB', 403, 'This adapter is scoped to one sandbox job.');
    if ('request_id' in body) validId(body.request_id);
    const sectionId = body.action === 'analyze' ? body.job_section_id : body.action === 'submit' ? body.final.job_section_id : null;
    if (sectionId && !sections) await call<'context'>({ action: 'context', job_id: jobId });
    const wire = toWireBodyV21(body, jobId, sections);
    await signIn();
    // Same SDK/session as storage; no separately asserted identity or function bearer token.
    const result = await supabase().functions.invoke('cleaner-analyzer', { body: wire });
    if (result.error) {
      if (result.error instanceof FunctionsHttpError && result.error.context instanceof Response) {
        let payload: unknown;
        try { payload = await result.error.context.json(); }
        catch { throw adapterError('SERVER', result.error.context.status, 'The sandbox gateway returned an unreadable error. Check status before retrying.'); }
        throw parseGatewayErrorV21(result.error.context.status, payload, jobId);
      }
      throw new AnalyzerConnectivityError();
    }
    const response = normalizeResponseV21(body, result.data, jobId);
    if (body.action === 'context' && !(response as ResponseMap['context']).practice) sections = (response as ResponseMap['context']).sections;
    return response;
  }
  const status = async (requestId: string): Promise<Receipt> => (await call<'status'>({ action: 'status', request_id: requestId })).receipt;
  async function prepareSavedUpload(item: SandboxStoredMedia): Promise<{ item: SandboxStoredMedia; prepared: true } | { item: SandboxStoredMedia; prepared: false; error: unknown }> {
    // V2.1 records saved before this flag existed already contain a prepared upload.
    if (item.metadata.upload_prepared !== false) return { item, prepared: true };
    const meta = item.metadata;
    function pending(current: SandboxStoredMedia): void {
      immutableMetadata(meta, current.metadata);
      if (!['local', 'error'].includes(current.metadata.status)) throw adapterError('MEDIA_NOT_READY', 422, 'An unprepared file cannot be staged or registered. The original is retained.');
    }
    pending(item);
    let prepared: Awaited<ReturnType<typeof prepareMediaUpload>>;
    try {
      // Recover MIME inference from saved metadata even when Blob cloning drops the filename.
      // This copy is codec input only: the exact selected original is never replaced.
      const input = Object.assign(item.original.slice(0, item.original.size, meta.original_content_type ?? item.original.type), { name: meta.name });
      prepared = await prepareMediaUpload(input, meta.kind, options.photoConverter);
    } catch (error) {
      const retained = await transaction(state => {
        const current = ownedMedia(state, meta.capture_id, meta.request_id);
        if (current.metadata.upload_prepared !== false) return current; // A concurrent successful preparation wins.
        pending(current);
        current.metadata.status = 'error';
        current.metadata.error = (error instanceof Error ? error.message : 'This device could not prepare the saved original for upload. Retry this same capture.').slice(0, 1000);
        return current;
      });
      return retained.metadata.upload_prepared !== false ? { item: retained, prepared: true } : { item: retained, prepared: false, error };
    }
    const committed = await transaction(state => {
      const current = ownedMedia(state, meta.capture_id, meta.request_id);
      if (current.metadata.upload_prepared !== false) return current; // Never replace a committed or possibly uploaded copy.
      pending(current);
      current.upload = prepared.upload;
      current.metadata.content_type = prepared.upload.type;
      current.metadata.size_bytes = prepared.upload.size;
      current.metadata.upload_prepared = true;
      current.metadata.status = 'local';
      current.metadata.error = '';
      return current;
    });
    return { item: committed, prepared: true };
  }
  async function recordUploadStatus(captureId: string, registered: boolean): Promise<void> {
    await transaction(state => {
      const item = ownedMedia(state, captureId);
      if (item.metadata.upload_prepared === false) throw adapterError('MEDIA_NOT_READY', 422, 'The saved original has not been prepared for upload. Nothing was marked staged or registered.');
      item.metadata.status = registered ? 'registered' : 'staged'; item.metadata.error = '';
    });
  }
  const client: LocalAnalyzerClient = {
    mode: SANDBOX_MODE, jobId, cleanerId, call,
    async loadDraft() {
      await signIn();
      return transaction(state => {
        const draft = state.draft;
        if (draft && (draft.version !== 2 || draft.mode !== SANDBOX_MODE || draft.job_id !== jobId || draft.cleaner_id !== cleanerId)) throw new LocalPersistenceError('The stored draft is not owned by this sandbox cleaner and job. Nothing was changed.');
        return draft;
      });
    },
    async saveDraft(draft) {
      return transaction(state => {
        if (!draft || draft.version !== 2 || draft.mode !== SANDBOX_MODE || draft.job_id !== jobId || draft.cleaner_id !== cleanerId) throw adapterError('INVALID_REQUEST', 400, 'The draft must belong to this sandbox job, cleaner and mode.');
        if (state.draft && (state.draft.mode !== SANDBOX_MODE || state.draft.cleaner_id !== cleanerId || state.draft.job_id !== jobId)) throw new LocalPersistenceError('A different draft identity is already stored. Nothing was overwritten.');
        if (!Number.isSafeInteger(draft.revision) || draft.revision !== (state.draft?.revision ?? 0)) throw new DraftRevisionError();
        if (draft.request_id !== null) validId(draft.request_id);
        if (draft.receipt && (draft.receipt.job_id !== jobId || draft.receipt.request_id !== draft.request_id)) throw adapterError('INVALID_REQUEST', 400, 'The draft receipt belongs to a different request.');
        if (draft.pending_action && (('request_id' in draft.pending_action && draft.pending_action.request_id !== draft.request_id) || ('job_id' in draft.pending_action && draft.pending_action.job_id !== jobId))) throw adapterError('INVALID_REQUEST', 400, 'The pending action belongs to a different job or request.');
        if (!['home', 'capture', 'review', 'receipt'].includes(draft.step) || typeof draft.home_confirmed !== 'boolean' || typeof draft.recovery_required !== 'boolean' || typeof draft.cleaner_disagrees !== 'boolean') throw adapterError('INVALID_REQUEST', 400, 'The draft shape is invalid.');
        if (typeof draft.note !== 'string' || draft.note.length > 3000 || typeof draft.cleaner_note !== 'string' || draft.cleaner_note.length > 1000) throw adapterError('INVALID_REQUEST', 400, 'The observation or cleaner note exceeds the gateway limit.');
        state.draft = { ...structuredClone(draft), revision: draft.revision + 1, saved_at: now().toISOString() };
        return state.draft;
      });
    },
    async storeMedia(requestId, file, kind) {
      validId(requestId);
      editable(await status(requestId));
      if (!(file instanceof Blob)) throw adapterError('INVALID_REQUEST', 400, 'Choose an original file first.');
      const originalMime = normalizeMediaMime(file, kind);
      assertMediaSize(file, kind);
      const captureId = newId(); validId(captureId);
      return transaction(state => {
        const items = Object.values(state.media).filter(item => item.metadata.request_id === requestId);
        if (kind === 'voice' ? items.filter(item => item.metadata.kind === 'voice').length >= 1 : items.filter(item => item.metadata.kind !== 'voice').length >= 6) throw adapterError('MEDIA_TOO_LARGE', 413, 'Keep at most six photos/videos and one voice file. Your selected original is unchanged.');
        if (state.media[captureId]) throw adapterError('INVALID_REQUEST', 400, 'This capture ID is already saved.');
        // Planned photo format fixes the eventual .jpg path, not the placeholder's actual encoding.
        // The size is provisional until preparation commits matching bytes and upload_prepared=true.
        const metadata: LocalMedia = { capture_id: captureId, request_id: requestId, kind, name: (file.name || `${kind}-${captureId}`).slice(0, 255),
          content_type: kind === 'photo' ? 'image/jpeg' : originalMime, size_bytes: file.size, original_size_bytes: file.size, original_content_type: originalMime,
          device_time: now().toISOString(), status: 'local', error: '', upload_prepared: false };
        state.media[captureId] = { metadata, original: file, upload: file.slice(0, file.size, originalMime), frames: null };
        return metadata;
      });
    },
    async listLocalMedia(requestId) { validId(requestId); return transaction(state => Object.values(state.media).filter(item => item.metadata.request_id === requestId).map(item => item.metadata)); },
    async readLocalBlob(captureId) { validId(captureId); return transaction(state => state.media[captureId] ? ownedMedia(state, captureId).original : null); },
    async stageUpload(requestId, captureId) {
      validId(requestId); validId(captureId);
      let item = await transaction(state => ownedMedia(state, captureId, requestId));
      const receipt = await status(requestId);
      if (receipt.media.some(media => media.capture_id === captureId && media.kind === item.metadata.kind)) { await recordUploadStatus(captureId, true); return; }
      editable(receipt);
      const preparation = await prepareSavedUpload(item);
      if (!preparation.prepared) throw preparation.error;
      item = preparation.item;
      const meta = item.metadata;
      if (meta.upload_prepared === false) throw adapterError('MEDIA_NOT_READY', 422, 'The saved original has not been prepared for upload. No upload was attempted.');
      assertMediaSize(item.upload, meta.kind);
      if (meta.content_type !== item.upload.type || meta.size_bytes !== item.upload.size) throw adapterError('MEDIA_NOT_READY', 422, 'Saved upload bytes do not match their metadata. Original evidence was not changed.');
      const path = `cleaning/${jobId}/${cleanerId}/${requestId}/${captureId}.${mediaExtension(meta.content_type)}`;
      await signIn();
      const { error } = await supabase().storage.from('rs-media').upload(path, item.upload, { contentType: meta.content_type, upsert: false });
      if (error) {
        const storageError = error as Error & { statusCode?: string | number; status?: number };
        const http = Number(storageError.statusCode ?? storageError.status ?? 0);
        if (http === 409 || /already exists|duplicate/i.test(error.message)) {
          // Lost upload response: no SELECT policy exists. Check the actual request, then let add_media verify the existing object in SQL.
          const recovered = await status(requestId);
          if (recovered.media.some(media => media.capture_id === captureId && media.kind === meta.kind)) { await recordUploadStatus(captureId, true); return; }
          editable(recovered);
          const registered = await call<'add_media'>({ action: 'add_media', request_id: requestId, capture_id: captureId, kind: meta.kind, content_type: meta.content_type, size_bytes: meta.size_bytes, device_time: meta.device_time });
          if (!registered.receipt.media.some(media => media.capture_id === captureId && media.kind === meta.kind)) throw adapterError('MEDIA_NOT_READY', 422, 'The existing upload was not registered. Keep the original and check status.', registered.receipt);
          await recordUploadStatus(captureId, true); return;
        }
        if (http) throw adapterError(http === 413 ? 'MEDIA_TOO_LARGE' : 'UPLOAD_REFUSED', http, error.message, receipt);
        throw new AnalyzerConnectivityError('The sandbox upload connection was lost. The original remains saved; check status, then retry this same capture ID and path.');
      }
      await recordUploadStatus(captureId, false);
    },
    async updateLocalMedia(media) {
      const receipt = await status(media.request_id);
      await transaction(state => {
        const item = ownedMedia(state, media.capture_id, media.request_id);
        immutableMetadata(item.metadata, media);
        const registered = receipt.media.some(value => value.capture_id === media.capture_id && value.kind === media.kind);
        if (receipt.state === 'submitted') {
          // The UI may finish the confirmation after a lost response. Permit only the exact confirmed metadata acknowledgment.
          if (!registered || media.status !== 'registered' || media.error) throw adapterError('WRONG_STATE', 409, 'Submitted evidence is immutable. The original is retained.', receipt);
        } else if (['discarded', 'revoked'].includes(receipt.state)) {
          if (media.status !== 'error') throw adapterError('WRONG_STATE', 409, 'This request is closed. Original evidence is retained.', receipt);
        } else if (receipt.state === 'analyzing') throw adapterError('IN_PROGRESS', 409, 'Wait for analysis before changing attachment metadata.', receipt);
        if (!['local', 'staged', 'registered', 'error'].includes(media.status) || typeof media.error !== 'string' || media.error.length > 1000) throw adapterError('INVALID_REQUEST', 400, 'The attachment status is invalid.');
        if (media.status === 'registered' && !registered) throw adapterError('MEDIA_NOT_READY', 422, 'The gateway has not registered this file.', receipt);
        if ((registered || media.status === 'staged') && item.metadata.upload_prepared === false) throw adapterError('MEDIA_NOT_READY', 422, 'An unprepared original cannot be marked staged or registered.', receipt);
        item.metadata.status = registered ? 'registered' : media.status;
        item.metadata.error = media.error;
      });
    },
    async removeLocalMedia(captureId) {
      const item = await transaction(state => state.media[captureId] ? ownedMedia(state, captureId) : null);
      if (!item) return;
      const receipt = await status(item.metadata.request_id);
      if (receipt.state === 'submitted') throw adapterError('WRONG_STATE', 409, 'Submitted evidence cannot be removed from this client.', receipt);
      if (receipt.state === 'analyzing') throw adapterError('IN_PROGRESS', 409, 'Wait for analysis before removing a file.', receipt);
      if (receipt.media.some(value => value.capture_id === captureId) && !['discarded', 'revoked'].includes(receipt.state)) throw adapterError('WRONG_STATE', 409, 'Confirm remove_media with the gateway before deleting the local original.', receipt);
      await transaction(state => { delete state.media[captureId]; });
    },
    async reconcileReceiptMedia(receipt, removedCaptureId) {
      validId(receipt.request_id);
      if (receipt.job_id !== jobId) throw adapterError('NOT_YOUR_JOB', 403, 'The confirmed receipt belongs to another sandbox job.');
      if (removedCaptureId) validId(removedCaptureId);
      return transaction(state => {
        for (const [captureId, item] of Object.entries(state.media)) {
          const meta = item.metadata;
          if (meta.request_id !== receipt.request_id) continue;
          const confirmed = receipt.media.find(value => value.capture_id === captureId);
          if (confirmed) {
            if (confirmed.kind !== meta.kind) throw adapterError('MEDIA_NOT_READY', 422, 'Confirmed media type does not match the saved original.', receipt);
            if (meta.upload_prepared !== false && item.upload instanceof Blob && item.upload.size === meta.size_bytes && item.upload.type === meta.content_type) { meta.status = 'registered'; meta.error = ''; }
            continue;
          }
          // An interrupted, never-registered upload must keep its stable ID/path.
          // Missing remote evidence is queued only from a previously confirmed local registration.
          if (captureId === removedCaptureId || !['open', 'analyzed'].includes(receipt.state) || meta.status !== 'registered' || meta.upload_prepared === false || !(item.original instanceof Blob) || !(item.upload instanceof Blob)) continue;
          const capture = newId(); validId(capture);
          if (capture === captureId || state.media[capture] || receipt.media.some(value => value.capture_id === capture)) throw adapterError('INVALID_REQUEST', 400, 'A recovery capture ID must be new. Original evidence was retained.');
          item.metadata = { ...meta, capture_id: capture, previous_capture_id: captureId, status: 'local', error: '' };
          state.media[capture] = item;
          delete state.media[captureId];
          rekeyPendingCapture(state.draft, receipt.request_id, captureId, capture);
        }
        return Object.values(state.media).filter(item => item.metadata.request_id === receipt.request_id).map(item => item.metadata);
      });
    },
    async prepareAnalyze(body) {
      validId(body.request_id);
      const receipt = await status(body.request_id);
      editable(receipt);
      if (!receipt.media.some(item => item.kind === 'photo' || item.kind === 'video')) throw adapterError('MEDIA_NOT_READY', 422, 'Add a photo or video to analyze. Words alone belong in Report Issue.', receipt);
      const supplied = validateFramesV21(body.frames);
      const videos = receipt.media.filter(item => item.kind === 'video');
      if (Object.keys(supplied).some(captureId => !videos.some(video => video.capture_id === captureId))) throw adapterError('INVALID_REQUEST', 400, 'Frames must belong to registered videos in this request.');
      const frames: NonNullable<BodyMap['analyze']['frames']> = {};
      for (const video of videos) {
        const item = await transaction(state => ownedMedia(state, video.capture_id, body.request_id));
        const jpegs = supplied[video.capture_id] ?? item.frames ?? await (options.frameExtractor ?? extractVideoFrames)(item.original, 4);
        validateFramesV21({ [video.capture_id]: jpegs });
        if (!item.frames || supplied[video.capture_id]) await transaction(state => { ownedMedia(state, video.capture_id, body.request_id).frames = [...jpegs]; });
        frames[video.capture_id] = [...jpegs];
      }
      validateFramesV21(frames);
      const result = { ...structuredClone(body), ...(Object.keys(frames).length ? { frames } : {}) };
      delete result.voice_capture_id;
      // This body is now ready to commit as pending_action before the only analyze network call.
      return result;
    },
    setScenario(scenario: DemoScenario) {
      if (scenario !== 'normal') throw new Error('Frontend scenarios are disabled for the real sandbox adapter. Use actual sandbox controls or network interception.');
    },
  };
  return client;
}
let singleton: LocalAnalyzerClient | undefined;
export function getSandboxAnalyzerClient(): LocalAnalyzerClient {
  // This guard is intentionally unconditional; no live flag, environment URL or production fallback exists.
  if (!developmentBrowser()) throw new Error('Integration sandbox is available only in the development preview.');
  return singleton ??= createSandboxAnalyzerClient();
}
