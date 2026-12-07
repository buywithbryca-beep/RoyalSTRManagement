import { whoami } from "../auth/session";
import type { SupabaseClient } from '@supabase/supabase-js';
import { convertPhotoToJpeg } from '../analyzer/mediaProcessing';
import { validateFreshLocation, type FreshLocation } from '../services/attendanceLocation';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ACTIVE = ['in_progress', 'corrections_required'];
export const ISSUE_CATEGORIES = ['broken_damaged', 'missing_item', 'running_low', 'maintenance', 'excessive_mess', 'stained_linens', 'guest_belongings', 'appliance', 'safety', 'other', 'pests'] as const;
export const ISSUE_URGENCIES = ['low', 'needs_attention', 'before_next_guest', 'critical'] as const;
export type Readiness = 'guest_ready' | 'guest_ready_minor' | 'not_guest_ready';
export type IssueCategory = typeof ISSUE_CATEGORIES[number];
export type IssueUrgency = typeof ISSUE_URGENCIES[number];
export interface NativeJob { id: string; cleaner_id: string | null; property_id: string; status: string; checked_in_at: string | null; checked_out_at: string | null; submitted_at: string | null; readiness: Readiness | null; readiness_note: string | null; require_arrival_photo: boolean; special_instructions: string | null; incomplete_checkout: boolean; incomplete_reason: string | null; checkout_verification: string; }
export interface NativeSection { id: string; job_id: string; source_section_id: string | null; position: number; title: string; instructions: string | null; mandatory: boolean; allow_na: boolean; status: string; not_applicable: boolean; notes: string | null; completed_at: string | null; }
export interface NativeItem { id: string; job_id: string; job_section_id: string; position: number; kind: 'check' | 'photo'; label: string; required: boolean; allow_gallery: boolean; checked: boolean; }
export interface NativePhoto { id: string; job_id: string; property_id: string; job_section_id: string | null; job_item_id: string | null; issue_id: string | null; photo_type: string; storage_path: string; caption: string | null; uploaded_by: string | null; uploaded_at: string; }
export interface NativeIssue { id: string; job_id: string; property_id: string; job_section_id: string | null; section_label: string | null; category: IssueCategory; urgency: IssueUrgency; notes: string | null; status: string; reported_by: string | null; created_at: string; }
export interface SupplyItem { id: string; property_id: string; name: string; par: number; position: number; }
export interface SupplyCount { id: string; job_id: string; supply_item_id: string | null; name: string; count: number; par: number; counted_at: string; }
export interface SupplyRun { id: string; job_id: string | null; cleaner_id: string; property_id: string | null; amount: number | string; store: string | null; note: string | null; item_photo_path: string; receipt_photo_path: string; status: string; created_at: string; }
export interface NativeReference { id: string; section_id: string; property_id: string | null; storage_path: string; caption: string | null; media_kind: string; position: number; }
export interface NativeSnapshot { job: NativeJob; sections: NativeSection[]; items: NativeItem[]; photos: NativePhoto[]; issues: NativeIssue[]; supplies: SupplyItem[]; counts: SupplyCount[]; purchases: SupplyRun[]; references: NativeReference[]; }
export interface IssueDraft { sectionId: string; category: IssueCategory; urgency: IssueUrgency; notes: string; issueId: string | null; phase: 'editing' | 'sending' | 'uncertain' | 'saved'; previousIds: string[]; }
export interface PurchaseDraft { amount: string; store: string; note: string; itemMediaId: string | null; receiptMediaId: string | null; runId: string | null; phase: 'editing' | 'sending' | 'uncertain' | 'saved'; }
export interface FinishDraft { readiness: Readiness | ''; note: string; reason: string; consent: boolean; phase: 'editing' | 'sending' | 'uncertain' | 'saved'; kind: 'normal' | 'incomplete'; previousSubmittedAt: string | null; }
export interface NativeDraft { revision: number; notes: Record<string, string>; counts: Record<string, string>; issue: IssueDraft; purchase: PurchaseDraft; finish: FinishDraft; }
export function emptyNativeDraft(): NativeDraft { return { revision: 0, notes: {}, counts: {}, issue: { sectionId: '', category: 'other', urgency: 'needs_attention', notes: '', issueId: null, phase: 'editing', previousIds: [] }, purchase: { amount: '', store: '', note: '', itemMediaId: null, receiptMediaId: null, runId: null, phase: 'editing' }, finish: { readiness: '', note: '', reason: '', consent: false, phase: 'editing', kind: 'normal', previousSubmittedAt: null } }; }
export type PhotoLink = { sectionId: string | null; itemId: string | null; issueId: string | null; type: 'arrival' | 'completed' | 'damage' | 'inventory'; caption: string; };
export interface NativeMedia { id: string; original: Blob; name: string; originalMime: string; upload: Blob | null; bucket: 'job-photos' | 'receipts'; path: string; link: PhotoLink | null; status: 'local' | 'uploading' | 'uploaded' | 'registering' | 'registered' | 'uncertain' | 'error' | 'retained'; error: string; photoId: string | null; }
export interface NativeLocalStore { readDraft(): Promise<NativeDraft>; saveDraft(draft: NativeDraft): Promise<NativeDraft>; listMedia(): Promise<NativeMedia[]>; putMedia(media: NativeMedia): Promise<void>; }
export class NativeCleanerError extends Error {
  constructor(message: string, readonly ambiguous = false) { super(message); this.name = 'NativeCleanerError'; }
}
export function nativeCleanerDatabaseName(cleanerId: string, jobId: string): string {
  if (!UUID.test(cleanerId) || !UUID.test(jobId)) throw new NativeCleanerError('An actual OPS actor and job UUID are required.');
  return `royalclean.production.native.gshyqoxhlzlcscvpecah.v1:${cleanerId}:${jobId}`;
}
/** Device-only preservation, not another backend or an automatic retry outbox. No original is deleted. */
export function createIndexedDbNativeStore(cleanerId: string, jobId: string): NativeLocalStore {
  const name = nativeCleanerDatabaseName(cleanerId, jobId);
  let opening: Promise<IDBDatabase> | null = null;
  const open = () => opening ??= new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new NativeCleanerError('Durable device storage is unavailable. Keep your originals; no upload was attempted.')); return; }
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => { request.result.createObjectStore('draft'); request.result.createObjectStore('media', { keyPath: 'id' }); };
    request.onerror = () => { opening = null; reject(new NativeCleanerError('Device storage could not be opened. No pending work was discarded.')); };
    request.onblocked = () => { opening = null; reject(new NativeCleanerError('Close another cleaner tab to unlock device storage.')); };
    request.onsuccess = () => { request.result.onversionchange = () => { request.result.close(); opening = null; }; resolve(request.result); };
  });
  async function transaction<T>(storeName: string, mode: IDBTransactionMode, perform: (store: IDBObjectStore, done: (value: T) => void, fail: (error: Error) => void) => void): Promise<T> {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode); let value: T; let failure: Error | null = null;
      tx.oncomplete = () => resolve(value);
      tx.onerror = tx.onabort = () => reject(failure ?? new NativeCleanerError('Device save failed. Your selected original or unsaved text has not been safely saved.'));
      perform(tx.objectStore(storeName), v => { value = v; }, error => { failure = error; tx.abort(); });
    });
  }
  return {
    readDraft: () => transaction<NativeDraft>('draft', 'readonly', (s, done) => { const r = s.get('current'); r.onsuccess = () => done(r.result ?? emptyNativeDraft()); }),
    saveDraft: draft => transaction<NativeDraft>('draft', 'readwrite', (s, done, fail) => {
      const r = s.get('current'); r.onsuccess = () => {
        if ((r.result?.revision ?? 0) !== draft.revision) { fail(new NativeCleanerError('Another tab changed this job draft. Keep this text and reopen the job before writing; nothing was overwritten.')); return; }
        const saved = { ...draft, revision: draft.revision + 1 }; s.put(saved, 'current'); done(saved);
      };
    }),
    listMedia: () => transaction<NativeMedia[]>('media', 'readonly', (s, done) => { const r = s.getAll(); r.onsuccess = () => done(r.result); }),
    putMedia: media => transaction<void>('media', 'readwrite', (s, done) => { s.put(media); done(undefined); }),
  };
}

const JOB_FIELDS = 'id,cleaner_id,property_id,status,checked_in_at,checked_out_at,submitted_at,readiness,readiness_note,require_arrival_photo,special_instructions,incomplete_checkout,incomplete_reason,checkout_verification';
const SECTION_FIELDS = 'id,job_id,source_section_id,position,title,instructions,mandatory,allow_na,status,not_applicable,notes,completed_at';
const ITEM_FIELDS = 'id,job_id,job_section_id,position,kind,label,required,allow_gallery,checked';
const PHOTO_FIELDS = 'id,job_id,property_id,job_section_id,job_item_id,issue_id,photo_type,storage_path,caption,uploaded_by,uploaded_at';
const ISSUE_FIELDS = 'id,job_id,property_id,job_section_id,section_label,category,urgency,notes,status,reported_by,created_at';
const PURCHASE_FIELDS = 'id,job_id,cleaner_id,property_id,amount,store,note,item_photo_path,receipt_photo_path,status,created_at';
function checked<T>(result: { data: unknown; error: { message?: string } | null }, context: string): T {
  if (result.error) throw new NativeCleanerError(`${context}: ${result.error.message || 'OPS could not confirm the response.'}`);
  return result.data as T;
}
function pathSafe(path: string, prefix?: string): string {
  if (typeof path !== 'string' || !/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|jpeg|png|webp|heic|heif|mp4|mov|webm)$/i.test(path) || !UUID.test(path.split('/')[0]) || !UUID.test(path.split('/')[1].split('.')[0]) || (prefix && path.split('/')[0] !== prefix)) throw new NativeCleanerError('OPS media path is not in the authorized native namespace.');
  return path;
}
function ambiguous(error: unknown): boolean {
  // PostgreSQL validation/permission errors are definite refusals. Fetch/relay/unknown errors are not proof of failure.
  return !(error && typeof error === 'object' && 'code' in error && typeof error.code === 'string' && /^[0-9A-Z]{5}$/.test(error.code) && error.code !== 'XXXXX');
}
function message(error: unknown): string { return error && typeof error === 'object' && 'message' in error ? String(error.message) : 'OPS response could not be confirmed.'; }
// iPhone Safari (Dec 7, 2026): saving a photo File straight from the camera or photo picker into IndexedDB can fail
// ("Error preparing Blob/File data"), which stopped room photos before any upload. Photos are now copied into plain
// bytes before the device save, and if the device save still fails the photo is kept in memory and sent anyway.
async function plainBlob(blob: Blob | null): Promise<Blob | null> {
  if (!blob) return blob;
  try { return new Blob([await blob.arrayBuffer()], { type: blob.type }); } catch { return blob; }
}
export function resilientMediaStore(inner: NativeLocalStore): NativeLocalStore {
  const memory = new Map<string, NativeMedia>();
  return {
    readDraft: () => inner.readDraft(),
    saveDraft: (d) => inner.saveDraft(d),
    async listMedia() {
      let saved: NativeMedia[] = [];
      try { saved = await inner.listMedia(); } catch { saved = []; }
      const byId = new Map(saved.map((m) => [m.id, m]));
      for (const [id, m] of memory) byId.set(id, m);
      return [...byId.values()];
    },
    async putMedia(media) {
      const copy: NativeMedia = { ...media, original: (await plainBlob(media.original)) ?? media.original, upload: await plainBlob(media.upload) };
      memory.set(media.id, copy);
      try { await inner.putMedia(copy); memory.delete(media.id); }
      catch (error) { console.warn('[TENouttaTEN] Photo kept in memory; device storage refused it.', error); }
    },
  };
}
export function createNativeCleanerApi({ client, jobId, cleanerId, propertyId, store, photoConverter = convertPhotoToJpeg, internalTesting = false }: { client: SupabaseClient; jobId: string; cleanerId: string; propertyId: string; store?: NativeLocalStore; photoConverter?: (blob: Blob) => Promise<Blob>; internalTesting?: boolean }) {
  if (!client?.auth || !client?.storage || !client?.rpc || !UUID.test(jobId) || !UUID.test(cleanerId) || !UUID.test(propertyId)) throw new NativeCleanerError('Pass the existing authenticated OPS SDK and actual actor, job and property UUIDs.');
  const local = resilientMediaStore(store ?? createIndexedDbNativeStore(cleanerId, jobId));
  let operation = false;
  async function localIdentity(): Promise<void> {
    // Device-only writes need the existing same-account session, not a working network.
    // All remote actions independently verify the server user, active profile and assignment.
    const session = await client.auth.getSession();
    if (session.error || session.data.session?.user.id !== cleanerId || !session.data.session.access_token) throw new NativeCleanerError('The OPS session changed or expired. Device work was not saved under another account.');
  }
  async function identity(): Promise<void> {
    const who = await whoami(client);
    if (!who || who.id !== cleanerId) throw new NativeCleanerError('Your session changed. Open TENouttaTEN again; work on this device is kept.');
  }
  async function actorPermission(): Promise<boolean> {
    const who = await whoami(client);
    if (!who || who.id !== cleanerId || !who.active) throw new NativeCleanerError('Your session changed. Open TENouttaTEN again; work on this device is kept.');
    openAccess = who.open;
    return who.operator && !internalTesting;
  }
  let openAccess = false;
  async function authorize(edit = false): Promise<NativeJob> {
    const administrator = await actorPermission();
    let query = client.from('jobs').select(JOB_FIELDS).eq('id', jobId);
    if (!administrator) query = query.eq('cleaner_id', cleanerId);
    const job = checked<NativeJob | null>(await query.limit(1).maybeSingle(), 'Verify selected job');
    if (!job || job.id !== jobId || (!administrator && job.cleaner_id !== cleanerId) || job.property_id !== propertyId || job.status === 'cancelled') throw new NativeCleanerError('This job is no longer authorized for this actor and property. Pending work was not discarded.');
    if (edit && openAccess && job.status === 'scheduled') {
      // Open access (Dec 6, 2026): no mandatory clock in. The first change to a scheduled clean records its start
      // time on the server (check_in stamps now(), no location), then the work continues as usual.
      const started = await client.rpc('check_in', { p_job_id: jobId, p_lat: null, p_lng: null, p_accuracy: null, p_manual_reason: null });
      if (started.error) throw new NativeCleanerError('The start of this clean could not be recorded. Refresh and try again; work on this device is kept.');
      return authorize(edit);
    }
    if (edit && !ACTIVE.includes(job.status)) throw new NativeCleanerError('OPS does not allow editing this job now. Refresh its recorded status.');
    return job;
  }
  async function rows<T>(table: string, fields: string, column: string, value: string, order = 'id'): Promise<T[]> {
    const output: T[] = [];
    // The caller authorizes once; row level security still scopes every read (Dec 6, 2026: no per page re-check).
    for (let offset = 0; offset < 10_000; offset += 200) {
      const query = client.from(table).select(fields).eq(column, value).order(order, { ascending: true });
      if (order !== 'id') query.order('id', { ascending: true });
      const data = checked<unknown>(await query.range(offset, offset + 199), `Read ${table}`);
      if (!Array.isArray(data)) throw new NativeCleanerError(`OPS ${table} records could not be read completely.`);
      output.push(...data as T[]); if (data.length < 200) return output;
    }
    throw new NativeCleanerError(`Too many ${table} records to read safely. No partial list was accepted.`);
  }
  async function section(id: string, edit = true): Promise<NativeSection> {
    if (!UUID.test(id)) throw new NativeCleanerError('Choose an actual job section.');
    await authorize();
    const s = checked<NativeSection | null>(await client.from('job_sections').select(SECTION_FIELDS).eq('id', id).eq('job_id', jobId).limit(1).maybeSingle(), 'Verify job section');
    if (!s || s.id !== id || s.job_id !== jobId) throw new NativeCleanerError('Section does not belong to this job.');
    if (edit && s.status === 'completed') throw new NativeCleanerError('This section is complete and locked. Management must reopen it before changes.');
    return s;
  }
  async function item(id: string, kind: 'check' | 'photo'): Promise<NativeItem> {
    await authorize();
    const i = checked<NativeItem | null>(await client.from('job_items').select(ITEM_FIELDS).eq('id', id).eq('job_id', jobId).limit(1).maybeSingle(), 'Verify checklist item');
    if (!i || i.id !== id || i.job_id !== jobId || i.kind !== kind) throw new NativeCleanerError('Checklist item is not the correct kind on this job.');
    await section(i.job_section_id); return i;
  }
  async function rpc(name: string, args: Record<string, unknown>): Promise<unknown> {
    await authorize(true);
    await identity();
    let response;
    try { response = await client.rpc(name, args); } catch (error) { throw new NativeCleanerError(`${message(error)} The result is uncertain. Read OPS records before trying again; no automatic retry was made.`, true); }
    if (response.error) throw new NativeCleanerError(`${response.error.message}${ambiguous(response.error) ? ' The result is uncertain. Read OPS records before trying again; no automatic retry was made.' : ''}`, ambiguous(response.error));
    return response.data;
  }
  // Saves run one at a time in the order they were made (Dec 6, 2026: a queue instead of refusing a second tap).
  let queue: Promise<unknown> = Promise.resolve();
  async function exclusive<T>(action: () => Promise<T>): Promise<T> {
    const next = queue.then(async () => { operation = true; try { return await action(); } finally { operation = false; } });
    queue = next.catch(() => undefined);
    return next;
  }
  async function read(): Promise<NativeSnapshot> {
    const job = await authorize();
    const [sections, items, photos, issues, supplies, counts, purchases] = await Promise.all([
      rows<NativeSection>('job_sections', SECTION_FIELDS, 'job_id', jobId, 'position'), rows<NativeItem>('job_items', ITEM_FIELDS, 'job_id', jobId, 'position'), rows<NativePhoto>('photos', PHOTO_FIELDS, 'job_id', jobId, 'uploaded_at'), rows<NativeIssue>('issues', ISSUE_FIELDS, 'job_id', jobId, 'created_at'), rows<SupplyItem>('supply_items', 'id,property_id,name,par,position', 'property_id', propertyId, 'position'), rows<SupplyCount>('supply_counts', 'id,job_id,supply_item_id,name,count,par,counted_at', 'job_id', jobId), rows<SupplyRun>('supply_runs', PURCHASE_FIELDS, 'job_id', jobId, 'created_at'),
    ]);
    const sectionIds = new Set(sections.map(s => s.id));
    for (const group of [sections, items, photos, issues, counts]) for (const row of group) if (row.job_id !== jobId || !UUID.test(row.id)) throw new NativeCleanerError('OPS returned a record outside this job.');
    const administrator = await actorPermission();
    if (items.some(i => !sectionIds.has(i.job_section_id)) || photos.some(p => p.property_id !== propertyId || (p.job_section_id && !sectionIds.has(p.job_section_id))) || issues.some(i => i.property_id !== propertyId || (i.job_section_id && !sectionIds.has(i.job_section_id))) || supplies.some(s => s.property_id !== propertyId || !UUID.test(s.id)) || purchases.some(p => (!administrator && p.cleaner_id !== cleanerId) || !UUID.test(p.cleaner_id) || p.property_id !== propertyId || p.job_id !== jobId || !UUID.test(p.id))) throw new NativeCleanerError('OPS returned inconsistent assignment links. No substitute records were used.');
    // Read other actors' job purchases without making their receipt namespace writable.
    for (const p of purchases) { pathSafe(p.item_photo_path, p.cleaner_id); pathSafe(p.receipt_photo_path, p.cleaner_id); }
    // One query for every room's reference photos (Dec 6, 2026), instead of one per room.
    const sourceIds = [...new Set(sections.map(s => s.source_section_id).filter((s): s is string => !!s))];
    const references: NativeReference[] = sourceIds.length ? checked<NativeReference[]>(await client.from('reference_photos').select('id,section_id,property_id,storage_path,caption,media_kind,position').in('section_id', sourceIds).order('position', { ascending: true }), 'Read reference photos') ?? [] : [];
    if (references.some(r => !sourceIds.includes(r.section_id) || (r.property_id && r.property_id !== propertyId))) throw new NativeCleanerError('A reference is not for this property checklist.');
    await identity(); return { job, sections, items, photos, issues, supplies, counts, purchases, references };
  }
  async function checkLink(link: PhotoLink): Promise<void> {
    if (link.sectionId) await section(link.sectionId, !link.issueId);
    if (link.itemId) { const i = await item(link.itemId, 'photo'); if (i.job_section_id !== link.sectionId) throw new NativeCleanerError('Photo item must belong to the selected job section.'); }
    if (link.issueId) {
      await authorize();
      const issue = checked<NativeIssue | null>(await client.from('issues').select(ISSUE_FIELDS).eq('id', link.issueId).eq('job_id', jobId).limit(1).maybeSingle(), 'Verify reported issue');
      if (!issue || issue.job_id !== jobId || issue.id !== link.issueId || issue.property_id !== propertyId || (link.sectionId && issue.job_section_id !== link.sectionId)) throw new NativeCleanerError('Photo issue link is not for this job section.');
    }
  }
  async function verifiedObject(media: NativeMedia): Promise<void> {
    if (!media.upload) throw new NativeCleanerError('The upload copy is not prepared; the original remains on this device.');
    await authorize(); await identity();
    const downloaded = checked<Blob | null>(await client.storage.from(media.bucket).download(pathSafe(media.path, media.bucket === 'job-photos' ? jobId : cleanerId)), 'Verify stored upload');
    if (!downloaded || downloaded.size !== media.upload.size) throw new NativeCleanerError('Stored object could not be verified against the saved upload copy. Do not submit it.', true);
    const [a, b] = await Promise.all([downloaded.arrayBuffer(), media.upload.arrayBuffer()]);
    const x = new Uint8Array(a), y = new Uint8Array(b);
    if (x.some((byte, index) => byte !== y[index])) throw new NativeCleanerError('The existing object differs from this saved upload copy. No overwrite or registration was attempted.', true);
  }
  async function mediaById(id: string): Promise<NativeMedia> {
    await authorize(); const media = (await local.listMedia()).find(m => m.id === id);
    if (!media || !UUID.test(media.id) || !(media.original instanceof Blob)) throw new NativeCleanerError('The preserved original could not be read. No pending media was discarded.');
    pathSafe(media.path, media.bucket === 'job-photos' ? jobId : cleanerId); return media;
  }
  async function findRegistered(media: NativeMedia): Promise<NativePhoto | null> {
    await authorize();
    const photo = checked<NativePhoto | null>(await client.from('photos').select(PHOTO_FIELDS).eq('job_id', jobId).eq('storage_path', media.path).limit(1).maybeSingle(), 'Verify photo registration');
    if (photo) {
      const link = media.link;
      if (!link || photo.job_id !== jobId || photo.property_id !== propertyId || photo.uploaded_by !== cleanerId || photo.storage_path !== media.path || photo.job_section_id !== link.sectionId || photo.job_item_id !== link.itemId || photo.issue_id !== link.issueId || photo.photo_type !== link.type || (photo.caption ?? '') !== link.caption.trim()) throw new NativeCleanerError('The recorded photo does not match this saved attachment. No duplicate was created.', true);
      await verifiedObject(media);
    }
    return photo;
  }
  return {
    jobId, cleanerId, propertyId, read, authorize, isOpen: () => openAccess,
    async loadDraft() { await authorize(); return local.readDraft(); },
    async saveDraft(draft: NativeDraft) { await localIdentity(); return local.saveDraft(draft); },
    async listMedia() { await authorize(); return local.listMedia(); },
    toggleItem: (itemId: string, checkedValue: boolean) => exclusive(async () => { await authorize(true); await item(itemId, 'check'); await rpc('toggle_job_item', { p_item_id: itemId, p_checked: checkedValue }); }),
    saveNotes: (sectionId: string, notes: string) => exclusive(async () => { await authorize(true); await section(sectionId); await rpc('save_section_notes', { p_section_id: sectionId, p_notes: notes }); }),
    completeSection: (sectionId: string) => exclusive(async () => {
      await authorize(true); await section(sectionId);
      await authorize(true);
      const missing = checked<unknown>(await client.rpc('section_missing', { p_section_id: sectionId }), 'Read required section items');
      if (!Array.isArray(missing) || missing.some(m => typeof m !== 'string')) throw new NativeCleanerError('Required section rules could not be read.');
      if (missing.length) throw new NativeCleanerError(`Still needed: ${missing.join(', ')}`);
      await authorize(true); await section(sectionId); await rpc('complete_section', { p_section_id: sectionId });
    }),
    markSectionNA: (sectionId: string, reason: string) => exclusive(async () => { await authorize(true); const s = await section(sectionId); if (!s.allow_na || !reason.trim()) throw new NativeCleanerError('This section must allow not applicable and include a reason.'); await rpc('mark_section_na', { p_section_id: sectionId, p_reason: reason }); }),
    reportIssue: (draft: IssueDraft) => exclusive(async () => {
      await authorize(true); if (draft.sectionId) await section(draft.sectionId, false);
      if (!ISSUE_CATEGORIES.includes(draft.category) || !ISSUE_URGENCIES.includes(draft.urgency)) throw new NativeCleanerError('Choose the existing OPS category and urgency.');
      const result = await rpc('report_issue', { p_job_id: jobId, p_section_id: draft.sectionId || null, p_category: draft.category, p_urgency: draft.urgency, p_notes: draft.notes });
      if (typeof result !== 'string' || !UUID.test(result)) throw new NativeCleanerError('OPS issue creation returned no valid issue ID. Read recorded issues before retrying.', true);
      return result;
    }),
    saveCounts: (values: Record<string, string>) => exclusive(async () => {
      await authorize(true); const supplies = await rows<SupplyItem>('supply_items', 'id,property_id,name,par,position', 'property_id', propertyId, 'position');
      if (!supplies.length) throw new NativeCleanerError('This property has no configured supply items.');
      const p_counts = supplies.map(s => { const raw = values[s.id]; if (s.property_id !== propertyId || !UUID.test(s.id) || !/^\d+$/.test(raw ?? '') || !Number.isSafeInteger(Number(raw)) || Number(raw) > 2147483647) throw new NativeCleanerError(`Enter an actual nonnegative whole count for ${s.name}. No par defaults were submitted.`); return { item_id: s.id, count: Number(raw) }; });
      await authorize(true); const result = await rpc('save_supply_counts', { p_job_id: jobId, p_counts });
      if (!Number.isInteger(result) || (result as number) < 0) throw new NativeCleanerError('OPS count save response was uncertain. Read recorded counts before retrying.', true);
      return result as number;
    }),
    async preserveMedia(original: File, bucket: NativeMedia['bucket'], link: PhotoLink | null): Promise<NativeMedia> {
      await localIdentity(); if (!(original instanceof Blob) || !original.size) throw new NativeCleanerError('Choose a nonempty original file.');
      const id = crypto.randomUUID();
      const media: NativeMedia = { id, original, name: original.name || 'Selected original', originalMime: original.type, upload: null, bucket, path: `${bucket === 'job-photos' ? jobId : cleanerId}/${id}.jpg`, link, status: 'local', error: '', photoId: null };
      // Retain exact original before validation/HEIC decoding or any remote upload.
      await local.putMedia(media); return media;
    },
    uploadMedia: (id: string) => exclusive(async () => {
      let media = await mediaById(id); if (media.status === 'registered') return media;
      try {
        await authorize(true); if (media.link) await checkLink(media.link);
        if (!media.upload) {
          const type = media.original.type.toLowerCase().split(';')[0].trim() || ({ jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' } as Record<string, string>)[media.name.split('.').pop()?.toLowerCase() ?? ''];
          const video = /^video\/(mp4|quicktime|webm)$/.test(type);
          if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(type) && !video) throw new NativeCleanerError('Keep the selected original. Choose JPEG, PNG, WebP, HEIC, MP4, MOV or WebM.');
          if (media.bucket === 'receipts' && video) throw new NativeCleanerError('Native purchase evidence requires photographs, not video. The original is retained.');
          if (media.original.size > 100 * 1024 * 1024) throw new NativeCleanerError('This file exceeds the native 100 MiB limit. The selected original remains on this device.');
          if (media.link?.itemId && video) throw new NativeCleanerError('This required checklist slot needs a photograph. The video original is retained; choose a photograph.');
          const upload = video ? media.original.slice(0, media.original.size, type) : await photoConverter(media.original.slice(0, media.original.size, type));
          if (!upload.size || upload.size > (media.bucket === 'receipts' ? 10 : 100) * 1024 * 1024) throw new NativeCleanerError('The real upload copy exceeds this native bucket limit. The original is retained.');
          if (!video) { const signature = new Uint8Array(await upload.slice(0, 3).arrayBuffer()); if (upload.type !== 'image/jpeg' || signature[0] !== 255 || signature[1] !== 216 || signature[2] !== 255) throw new NativeCleanerError('The decoder did not create real JPEG bytes. No upload was attempted.'); }
          const extension = video ? ({ 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' } as Record<string, string>)[type] : 'jpg';
          media = { ...media, upload, path: `${media.bucket === 'job-photos' ? jobId : cleanerId}/${media.id}.${extension}`, status: 'local', error: '' }; await local.putMedia(media);
        }
        // Every explicit retry first checks a prior object against the saved bytes. Never upsert or assume a 409 succeeded.
        if (['uploading', 'uploaded', 'registering', 'uncertain'].includes(media.status)) await verifiedObject(media);
        else {
          media = { ...media, status: 'uploading', error: '' }; await local.putMedia(media);
          await authorize(true); if (media.link) await checkLink(media.link); await identity();
          const result = await client.storage.from(media.bucket).upload(pathSafe(media.path, media.bucket === 'job-photos' ? jobId : cleanerId), media.upload!, { contentType: media.upload!.type, upsert: false });
          if (result.error) { if (String(result.error.statusCode) === '409' || /already exists|duplicate/i.test(result.error.message)) await verifiedObject(media); else throw new NativeCleanerError(`Upload was not confirmed: ${result.error.message}. Use Verify / Send to check the same saved path.`, true); }
          else await verifiedObject(media);
        }
        media = { ...media, status: 'uploaded', error: '' }; await local.putMedia(media);
        if (media.bucket === 'job-photos') {
          const prior = await findRegistered(media);
          if (prior) { media = { ...media, status: 'registered', photoId: prior.id }; await local.putMedia(media); return media; }
          await authorize(true); if (!media.link) throw new NativeCleanerError('This job photograph has no saved attachment target.'); await checkLink(media.link);
          media = { ...media, status: 'registering' }; await local.putMedia(media);
          const l = media.link!;
          const result = await rpc('register_photo', { p_job_id: jobId, p_section_id: l.sectionId, p_item_id: l.itemId, p_issue_id: l.issueId, p_type: l.type, p_path: media.path, p_caption: l.caption });
          if (typeof result !== 'string' || !UUID.test(result)) throw new NativeCleanerError('Photo registration returned no valid ID. Read the saved path before retrying.', true);
          const confirmed = await findRegistered(media); if (!confirmed || confirmed.id !== result) throw new NativeCleanerError('Photo registration is not yet verified. Keep this pending original.', true);
          media = { ...media, status: 'registered', photoId: confirmed.id };
        }
        await local.putMedia(media); return media;
      } catch (error) {
        // Preserve the attempted stage on ambiguous results so another send cannot blindly repeat it.
        const uncertain = (error instanceof NativeCleanerError && error.ambiguous) || ['uploading', 'registering'].includes(media.status);
        media = { ...media, status: uncertain ? 'uncertain' : media.status === 'uploaded' ? 'uploaded' : 'error', error: message(error) }; await local.putMedia(media);
        throw error;
      }
    }),
    async verifyMedia(id: string): Promise<NativeMedia> {
      let media = await mediaById(id); await verifiedObject(media);
      if (media.bucket === 'job-photos') { const photo = await findRegistered(media); media = { ...media, status: photo ? 'registered' : 'uploaded', photoId: photo?.id ?? null, error: photo ? '' : 'Stored upload verified. Registration has not been recorded. Use Send once.' }; }
      else media = { ...media, status: 'uploaded', error: '' };
      await local.putMedia(media); return media;
    },
    async retainUnusedOriginal(id: string): Promise<void> {
      await authorize(true); const media = await mediaById(id);
      if (!['local', 'error', 'retained'].includes(media.status) || media.photoId) throw new NativeCleanerError('Verify an uncertain upload or registration before changing its attachment. Recorded evidence is never removed here.');
      await local.putMedia({ ...media, status: 'retained', error: 'Original kept on this device only; intentionally not submitted as evidence.' });
    },
    submitPurchase: (draft: PurchaseDraft) => exclusive(async () => {
      await authorize(true);
      if (!/^\d+(\.\d{1,2})?$/.test(draft.amount) || Number(draft.amount) <= 0 || Number(draft.amount) >= 100_000_000) throw new NativeCleanerError('Enter a positive receipt total with at most two decimal places.');
      if (!draft.itemMediaId || !draft.receiptMediaId || draft.itemMediaId === draft.receiptMediaId) throw new NativeCleanerError('Select separate item and receipt photographs.');
      const item = await mediaById(draft.itemMediaId), receipt = await mediaById(draft.receiptMediaId);
      for (const m of [item, receipt]) { if (m.bucket !== 'receipts' || m.status !== 'uploaded') throw new NativeCleanerError('Both real purchase photographs must be uploaded and verified first.'); await verifiedObject(m); }
      await authorize(true);
      const result = await rpc('submit_supply_run', { p_amount: Number(draft.amount), p_store: draft.store, p_note: draft.note, p_item_path: item.path, p_receipt_path: receipt.path, p_job_id: jobId, p_message_id: null });
      if (typeof result !== 'string' || !UUID.test(result)) throw new NativeCleanerError('Purchase returned no valid ID. Verify recorded purchases; do not submit a duplicate payable run.', true);
      return result;
    }),
    finish: (draft: FinishDraft, location: FreshLocation | null) => exclusive(async () => {
      await authorize(true);
      // Only the internal capability server can accept a null-location test submission.
      // Ordinary OPS RPCs still receive GPS and enforce their existing server rules.
      // Open access (Dec 6, 2026): no GPS enforcement; a location is sent only when the phone gave one.
      const noGps = internalTesting || openAccess;
      const valid = noGps ? (location ? validateFreshLocation(location) : null) : validateFreshLocation(location!);
      if (valid && !valid.ok) throw valid.error;
      const media = await local.listMedia(); const localDraft = await local.readDraft();
      const attachedReceipts = new Set([localDraft.purchase.itemMediaId, localDraft.purchase.receiptMediaId]);
      if (media.some(m => m.bucket === 'job-photos' ? !['registered', 'retained'].includes(m.status) : attachedReceipts.has(m.id) && localDraft.purchase.phase !== 'saved')) throw new NativeCleanerError('Pending, failed or uncertain media must be resolved before submission. Originals remain on this device.');
      if (Object.keys(localDraft.notes).length || Object.keys(localDraft.counts).length || localDraft.issue.phase === 'sending' || localDraft.issue.phase === 'uncertain' || (localDraft.issue.phase === 'editing' && (!!localDraft.issue.notes || !!localDraft.issue.sectionId || localDraft.issue.category !== 'other' || localDraft.issue.urgency !== 'needs_attention')) || localDraft.purchase.phase === 'sending' || localDraft.purchase.phase === 'uncertain' || (localDraft.purchase.phase === 'editing' && (!!localDraft.purchase.amount || !!localDraft.purchase.store || !!localDraft.purchase.note || !!localDraft.purchase.itemMediaId || !!localDraft.purchase.receiptMediaId))) throw new NativeCleanerError('Save room notes, inventory, and open issue/purchase drafts before final submission.');
      const snapshot = await read();
      const gps = { p_job_id: jobId, p_lat: valid?.ok ? valid.value.latitude : null, p_lng: valid?.ok ? valid.value.longitude : null, p_accuracy: valid?.ok ? valid.value.accuracy : null };
      if (draft.kind === 'incomplete') {
        if (!draft.consent || draft.reason.trim().length < 10) throw new NativeCleanerError('A reason of at least ten characters and explicit consent are required.');
        await authorize(true); if (!noGps) { const again = validateFreshLocation(location!); if (!again.ok) throw again.error; }
        const result = await rpc('clock_out_incomplete', { ...gps, p_reason: draft.reason.trim(), p_consent: true });
        if (!result || typeof result !== 'object' || !('ok' in result) || result.ok !== true) throw new NativeCleanerError('Incomplete checkout response is uncertain. Verify the recorded job before retrying.', true);
        return result;
      }
      if (!['guest_ready', 'guest_ready_minor', 'not_guest_ready'].includes(draft.readiness)) throw new NativeCleanerError('Choose the actual readiness status.');
      if (!snapshot.sections.length) throw new NativeCleanerError('No configured checklist snapshot was returned. Contact Management before finishing.');
      if (snapshot.sections.some(s => s.mandatory && s.status !== 'completed')) throw new NativeCleanerError('Complete every mandatory configured section before finishing.');
      if (snapshot.job.require_arrival_photo && !snapshot.photos.some(p => p.photo_type === 'arrival')) throw new NativeCleanerError('This job requires an arrival photograph.');
      if (draft.readiness !== 'guest_ready' && !draft.note.trim()) throw new NativeCleanerError('Explain what is still not ready.');
      if (draft.readiness === 'guest_ready' && snapshot.issues.some(i => i.urgency === 'critical' && i.status !== 'resolved')) throw new NativeCleanerError('An unresolved critical issue prevents guest ready.');
      // Revalidate server photo/check requirements for each applicable mandatory section, including reopened jobs.
      for (const s of snapshot.sections.filter(s => s.mandatory && !s.not_applicable)) { await section(s.id, false); await authorize(true); const missing = checked<unknown>(await client.rpc('section_missing', { p_section_id: s.id }), 'Validate configured checklist'); if (!Array.isArray(missing) || missing.length) throw new NativeCleanerError(`Required checks/photos are still missing in ${s.title}.`); }
      // This is actual JSON snapshot content in the existing unconstrained final_checklist column, not invented tables.
      const checklist = { sections: snapshot.sections, items: snapshot.items };
      await authorize(true); if (!noGps) { const again = validateFreshLocation(location!); if (!again.ok) throw again.error; }
      const result = await rpc('finish_clean', { ...gps, p_readiness: draft.readiness, p_note: draft.note, p_checklist: checklist });
      if (!result || typeof result !== 'object' || !('ok' in result) || result.ok !== true) throw new NativeCleanerError('Final submission response is uncertain. Verify the recorded job before retrying.', true);
      return result;
    }),
    async download(bucket: 'job-photos' | 'reference-photos' | 'receipts', path: string): Promise<Blob> {
      await authorize();
      if (bucket === 'receipts' && path.split('/')[0] !== cleanerId) {
        if (!await actorPermission()) throw new NativeCleanerError('This receipt is not owned by the current actor.');
        const purchases = await rows<SupplyRun>('supply_runs', PURCHASE_FIELDS, 'job_id', jobId);
        const purchase = purchases.find(p => p.job_id === jobId && p.property_id === propertyId && UUID.test(p.id) && UUID.test(p.cleaner_id) && [p.item_photo_path, p.receipt_photo_path].includes(path));
        if (!purchase) throw new NativeCleanerError('This receipt is not linked to the selected job and property.');
        pathSafe(path, purchase.cleaner_id);
      } else pathSafe(path, bucket === 'job-photos' ? jobId : bucket === 'receipts' ? cleanerId : undefined);
      await authorize(); await identity();
      const blob = checked<Blob | null>(await client.storage.from(bucket).download(path), 'Read private native media');
      if (!blob?.size || blob.size > (bucket === 'receipts' ? 10 : 100) * 1024 * 1024 || !/^(image\/(jpeg|png|webp|heic|heif)|video\/(mp4|quicktime|webm))$/.test(blob.type)) throw new NativeCleanerError('Private stored media could not be decoded as a supported native file.');
      return blob;
    },
  };
}
export type NativeCleanerApi = ReturnType<typeof createNativeCleanerApi>;
