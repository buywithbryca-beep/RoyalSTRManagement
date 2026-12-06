import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, ReactNode } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { ArrowLeftIcon, CaretRightIcon, CheckCircleIcon, SquaresFourIcon } from '@phosphor-icons/react';
import { BrandWordmark } from '../components/BrandWordmark';
import { CleaningApplications } from '../components/CleaningApplications';
import { HoldToConfirm } from '../components/HoldToConfirm';
import { LOCATION_DISCLOSURE, requestFreshLocation } from '../services/attendanceLocation';
import { createNativeCleanerApi, emptyNativeDraft, ISSUE_CATEGORIES, ISSUE_URGENCIES, NativeCleanerError } from './nativeCleanerApi';
import type { NativeCleanerApi, NativeDraft, NativeMedia, NativeSnapshot, PhotoLink, Readiness } from './nativeCleanerApi';
import '../workflow.css';
import './opsCleanerPortal.css';

export interface NativeCleanerWorkflowProps {
  client: SupabaseClient; jobId: string; cleanerId: string; propertyId: string;
  onBack: () => void; onFinished: () => void;
  registerNavigationGuard?: (guard: (() => boolean) | null) => void;
  onAnalyzer: () => void; analyzerAvailable: boolean;
  initialSection?: string;
  initialSectionVersion?: number;
  /** Only the scoped internal capability parent enables this; ordinary OPS is unchanged. */
  internalTesting?: boolean;
}
const ACTIVE = ['in_progress', 'corrections_required'];
type Page = 'home' | 'rooms' | 'inventory' | 'issues' | 'purchases' | 'before-you-leave' | 'finish';
type UnpreservedSelection = { id: string; original: File; bucket: NativeMedia['bucket']; link: PhotoLink | null; purchaseSlot?: 'itemMediaId' | 'receiptMediaId' };
const label = (value: string) => value.replaceAll('_', ' ');
const errorText = (error: unknown) => error instanceof Error ? error.message : 'The native operation could not be confirmed.';
const isUncertain = (error: unknown) => !(error instanceof NativeCleanerError) || error.ambiguous;
const issueHasDraft = (d: NativeDraft) => d.issue.phase === 'editing' && (!!d.issue.notes || !!d.issue.sectionId || d.issue.category !== 'other' || d.issue.urgency !== 'needs_attention');
const purchaseHasDraft = (d: NativeDraft) => d.purchase.phase === 'editing' && (!!d.purchase.amount || !!d.purchase.store || !!d.purchase.note || !!d.purchase.itemMediaId || !!d.purchase.receiptMediaId);
/** A pure guard probe: never asks permission or triggers work during PWA update checks. */
export function nativeHasUnsavedChanges(draft: NativeDraft | null, media: NativeMedia[], busy = false, saving = false, persistenceError = ''): boolean {
  if (busy || saving || persistenceError) return true;
  if (media.some(m => m.bucket === 'job-photos' && !['registered', 'retained'].includes(m.status))) return true;
  if (!draft) return false;
  return !!Object.keys(draft.notes).length || !!Object.keys(draft.counts).length || issueHasDraft(draft) || purchaseHasDraft(draft) || ['sending', 'uncertain'].includes(draft.issue.phase) || ['sending', 'uncertain'].includes(draft.purchase.phase) || ['sending', 'uncertain'].includes(draft.finish.phase) || (draft.finish.phase === 'editing' && (!!draft.finish.readiness || !!draft.finish.note || !!draft.finish.reason || draft.finish.consent));
}
export function purchaseMatches(snapshot: NativeSnapshot, draft: NativeDraft, media: NativeMedia[]) {
  const p = draft.purchase, item = media.find(m => m.id === p.itemMediaId), receipt = media.find(m => m.id === p.receiptMediaId);
  if (!item || !receipt) return [];
  return snapshot.purchases.filter(row => row.item_photo_path === item.path && row.receipt_photo_path === receipt.path && Number(row.amount) === Number(p.amount) && (row.store ?? '') === p.store.trim() && (row.note ?? '') === p.note.trim());
}
export function issueCandidates(snapshot: NativeSnapshot, draft: NativeDraft, cleanerId: string) {
  const issue = draft.issue;
  return snapshot.issues.filter(i => !issue.previousIds.includes(i.id) && i.reported_by === cleanerId && i.job_section_id === (issue.sectionId || null) && i.category === issue.category && i.urgency === issue.urgency && (i.notes ?? '') === issue.notes.trim());
}
export function finishMatches(snapshot: NativeSnapshot, draft: NativeDraft): boolean {
  const j = snapshot.job, f = draft.finish;
  if (!j.submitted_at || !j.checked_out_at || j.submitted_at === f.previousSubmittedAt || ACTIVE.includes(j.status)) return false;
  return f.kind === 'incomplete' ? j.incomplete_checkout && j.incomplete_reason === f.reason.trim().slice(0, 2000) && j.readiness === 'not_guest_ready' : j.readiness === f.readiness && (j.readiness_note ?? '') === f.note.trim();
}
function Field({ title, children }: { title: string; children: ReactNode }) { return <label className="flow-field"><span>{title}</span>{children}</label>; }
function PrivateMedia({ api, bucket, path, title }: { api: NativeCleanerApi; bucket: 'job-photos' | 'receipts' | 'reference-photos'; path: string; title: string }) {
  const [opened, setOpened] = useState(false), [attempt, setAttempt] = useState(0);
  const [file, setFile] = useState<{ url: string; type: string; error: string }>({ url: '', type: '', error: '' });
  useEffect(() => {
    if (!opened) return;
    let alive = true, objectUrl = '';
    setFile({ url: '', type: '', error: '' });
    void api.download(bucket, path).then(blob => { if (!alive) return; objectUrl = URL.createObjectURL(blob); setFile({ url: objectUrl, type: blob.type, error: '' }); }).catch(error => { if (alive) setFile({ url: '', type: '', error: errorText(error) }); });
    return () => { alive = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [api, bucket, path, opened, attempt]);
  return <figure className="room-reference"><button type="button" className="secondary-button" onClick={() => setOpened(v => !v)}>{opened ? 'Hide' : 'View'} {title}</button>{opened && <>{file.error ? <p role="alert">{file.error}<button type="button" className="text-button" onClick={() => setAttempt(v => v + 1)}>Retry private file</button></p> : !file.url ? <p role="status">Reading private OPS file…</p> : file.type.startsWith('video/') ? <video controls playsInline src={file.url} style={{ maxWidth: '100%' }} onError={() => setFile(v => ({ ...v, error: 'The browser cannot display this stored video. The original is unchanged.' }))} /> : <img src={file.url} alt={title} onError={() => setFile(v => ({ ...v, error: 'The browser cannot display this stored photograph. The original is unchanged.' }))} />}<figcaption>{title}</figcaption></>}</figure>;
}
function saveOriginal(media: { original: Blob; name: string }) {
  const url = URL.createObjectURL(media.original), a = document.createElement('a'); a.href = url; a.download = media.name; a.click(); window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Real assigned-job workflow only. The parent supplies its one existing OPS SDK, real check-in and Analyzer. */
export function NativeCleanerWorkflow({ client, jobId, cleanerId, propertyId, onBack, onFinished, registerNavigationGuard, onAnalyzer, analyzerAvailable, initialSection, initialSectionVersion = 0, internalTesting = false }: NativeCleanerWorkflowProps) {
  const api = useMemo(() => createNativeCleanerApi({ client, jobId, cleanerId, propertyId, internalTesting }), [client, jobId, cleanerId, propertyId, internalTesting]);
  const [snapshot, setSnapshot] = useState<NativeSnapshot | null>(null), [draft, setDraft] = useState<NativeDraft | null>(null), [media, setMedia] = useState<NativeMedia[]>([]);
  const [page, setPage] = useState<Page>('home'), [selectedSection, setSelectedSection] = useState<string | null>(null);
  const [busy, setBusy] = useState(false), [loading, setLoading] = useState(true), [error, setError] = useState(''), [status, setStatus] = useState(''), [persistenceError, setPersistenceError] = useState('');
  const [saving, setSaving] = useState(false);
  const [unpreserved, setUnpreserved] = useState<UnpreservedSelection[]>([]);
  const unpreservedRef = useRef<UnpreservedSelection[]>([]);
  const draftRef = useRef<NativeDraft | null>(null), mediaRef = useRef<NativeMedia[]>([]), busyRef = useRef(false), savingRef = useRef(0), persistenceErrorRef = useRef('');
  const savedRevision = useRef(0), savingQueue = useRef<Promise<void>>(Promise.resolve()), alive = useRef(true), generation = useRef(0);
  const mountedScope = `${cleanerId}:${jobId}:${propertyId}`;
  const scopeRef = useRef(mountedScope); scopeRef.current = mountedScope;
  const applyMedia = useCallback((next: NativeMedia[]) => { mediaRef.current = next; setMedia(next); }, []);
  const persist = useCallback((next: NativeDraft): Promise<void> => {
    draftRef.current = next; setDraft(next); ++savingRef.current; setSaving(true);
    const scope = scopeRef.current;
    const queued = savingQueue.current.then(async () => {
      if (persistenceErrorRef.current) throw new NativeCleanerError(persistenceErrorRef.current);
      const saved = await api.saveDraft({ ...next, revision: savedRevision.current });
      if (!alive.current || scope !== scopeRef.current) return;
      savedRevision.current = saved.revision;
      if (draftRef.current === next) { draftRef.current = saved; setDraft(saved); }
    });
    savingQueue.current = queued.catch(failure => {
      if (alive.current && scope === scopeRef.current) { persistenceErrorRef.current = errorText(failure); setPersistenceError(errorText(failure)); }
    }).finally(() => { if (alive.current && scope === scopeRef.current) { --savingRef.current; setSaving(savingRef.current > 0); } });
    return queued;
  }, [api]);
  const change = (updater: (current: NativeDraft) => NativeDraft) => { if (draftRef.current) void persist(updater(draftRef.current)).catch(() => { /* Visible persistence error; originals/text stay in memory. */ }); };
  const settle = async () => { await savingQueue.current; if (persistenceErrorRef.current) throw new NativeCleanerError(persistenceErrorRef.current); };
  const refresh = useCallback(async () => {
    const stamp = generation.current;
    const [read, localMedia] = await Promise.all([api.read(), api.listMedia()]);
    if (alive.current && stamp === generation.current) { setSnapshot(read); applyMedia(localMedia); }
    return { read, localMedia };
  }, [api, applyMedia]);
  useEffect(() => {
    alive.current = true; const stamp = ++generation.current;
    setLoading(true); setSnapshot(null); setDraft(null); setError(''); setPersistenceError(''); persistenceErrorRef.current = ''; savedRevision.current = 0; savingRef.current = 0; setSaving(false); draftRef.current = null; applyMedia([]); setPage(initialSection && ['rooms', 'inventory', 'issues', 'purchases', 'before-you-leave', 'finish'].includes(initialSection) ? initialSection as Page : 'home'); setSelectedSection(null);
    void (async () => {
      try {
        const [read, stored, localMedia] = await Promise.all([api.read(), api.loadDraft(), api.listMedia()]);
        if (!alive.current || stamp !== generation.current) return;
        savedRevision.current = stored.revision; draftRef.current = stored; setDraft(stored); setSnapshot(read); applyMedia(localMedia);
        // A page close in flight is an uncertain response, never permission to repeat a create RPC.
        if ([stored.issue.phase, stored.purchase.phase, stored.finish.phase].includes('sending')) await persist({ ...stored, issue: { ...stored.issue, phase: stored.issue.phase === 'sending' ? 'uncertain' : stored.issue.phase }, purchase: { ...stored.purchase, phase: stored.purchase.phase === 'sending' ? 'uncertain' : stored.purchase.phase }, finish: { ...stored.finish, phase: stored.finish.phase === 'sending' ? 'uncertain' : stored.finish.phase } });
      } catch (failure) { if (alive.current && stamp === generation.current) setError(errorText(failure)); }
      finally { if (alive.current && stamp === generation.current) setLoading(false); }
    })();
    return () => { alive.current = false; ++generation.current; };
  }, [api, applyMedia, persist]);
  useEffect(() => {
    if (initialSection && ['rooms', 'inventory', 'issues', 'purchases', 'before-you-leave', 'finish'].includes(initialSection)) {
      setPage(initialSection as Page); setSelectedSection(null);
    }
  }, [initialSection, initialSectionVersion]);
  const probe = useCallback(() => !!unpreservedRef.current.length || nativeHasUnsavedChanges(draftRef.current, mediaRef.current, busyRef.current, savingRef.current > 0, persistenceErrorRef.current), []);
  const guard = useCallback(() => {
    if (busyRef.current || savingRef.current > 0 || persistenceErrorRef.current || unpreservedRef.current.length) { setError('Wait for the current operation or resolve the device-save error before leaving. Unsaved text and originals are still here.'); return false; }
    return !probe() || window.confirm('This job has pending work saved on this device. Leave this screen? Return with the same OPS account on this device to finish it. No pending upload or submission will be retried automatically.');
  }, [probe]);
  useEffect(() => {
    const registered = Object.assign(guard, { hasUnsavedChanges: probe }); registerNavigationGuard?.(registered);
    const beforeUnload = (event: BeforeUnloadEvent) => { if (probe()) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', beforeUnload);
    return () => { registerNavigationGuard?.(null); window.removeEventListener('beforeunload', beforeUnload); };
  }, [registerNavigationGuard, guard, probe]);
  async function run(action: () => Promise<void>) {
    if (busyRef.current) return; busyRef.current = true; setBusy(true); setError(''); setStatus('');
    try { await settle(); await action(); } catch (failure) { if (alive.current) setError(errorText(failure)); }
    finally { busyRef.current = false; if (alive.current) setBusy(false); }
  }
  async function saveRoomNotes(sectionId: string) {
    const value = draftRef.current?.notes[sectionId]; if (value === undefined) return;
    await api.saveNotes(sectionId, value);
    const updated = await api.read(); const recorded = updated.sections.find(s => s.id === sectionId);
    if (!recorded || (recorded.notes ?? '') !== value.trim()) throw new NativeCleanerError('OPS notes do not yet match your draft. Keep the draft and refresh before retrying.', true);
    setSnapshot(updated); const current = draftRef.current!; const notes = { ...current.notes }; delete notes[sectionId]; await persist({ ...current, notes });
  }
  function choosePage(path: string) { if (!['rooms', 'inventory', 'issues', 'purchases', 'before-you-leave'].includes(path)) return; setPage(path as Page); setSelectedSection(null); setStatus(''); }
  function openAnalyzer() {
    if (probe()) { setError('Resolve pending media, unsaved notes and open drafts before opening Analyzer. Your originals are retained in this assigned job.'); return; }
    if (guard()) onAnalyzer();
  }
  async function pickMedia(event: ChangeEvent<HTMLInputElement>, bucket: NativeMedia['bucket'], link: PhotoLink | null, purchaseSlot?: 'itemMediaId' | 'receiptMediaId') {
    const original = event.target.files?.[0]; event.target.value = ''; if (!original) return;
    const selection = { id: crypto.randomUUID(), original, bucket, link, purchaseSlot };
    unpreservedRef.current = [...unpreservedRef.current, selection]; setUnpreserved(unpreservedRef.current);
    await storeSelectedOriginal(selection);
  }
  async function storeSelectedOriginal(selection: UnpreservedSelection) {
    await run(async () => {
      const preserved = await api.preserveMedia(selection.original, selection.bucket, selection.link); applyMedia([...mediaRef.current, preserved]);
      unpreservedRef.current = unpreservedRef.current.filter(s => s.id !== selection.id); setUnpreserved(unpreservedRef.current);
      if (selection.purchaseSlot) await persist({ ...draftRef.current!, purchase: { ...draftRef.current!.purchase, [selection.purchaseSlot]: preserved.id } });
      setStatus('Selected original saved on this device. Send it explicitly when ready. Native storage receives a JPEG upload copy for photographs; it is not an immutable original.');
    });
  }
  async function verifyRecords() {
    await run(async () => {
      const { read, localMedia } = await refresh(); let next = draftRef.current!;
      const notes = { ...next.notes }; for (const s of read.sections) if (notes[s.id] !== undefined && (s.notes ?? '') === notes[s.id].trim()) delete notes[s.id];
      let counts = next.counts;
      if (Object.keys(counts).length && Object.entries(counts).every(([id, raw]) => read.counts.filter(c => c.supply_item_id === id).length === 1 && read.counts.find(c => c.supply_item_id === id)?.count === Number(raw))) counts = {};
      next = { ...next, notes, counts };
      if (['sending', 'uncertain'].includes(next.purchase.phase)) {
        const matches = purchaseMatches(read, next, localMedia); if (matches.length === 1) next = { ...next, purchase: { ...next.purchase, phase: 'saved', runId: matches[0].id } };
      }
      if (['sending', 'uncertain'].includes(next.finish.phase) && finishMatches(read, next)) next = { ...next, finish: { ...next.finish, phase: 'saved' } };
      await persist(next); setStatus('Fresh OPS records loaded. Uncertain issues require your explicit record selection; no create operation was repeated.');
    });
  }
  async function report() {
    await run(async () => {
      const current = draftRef.current!; if (current.issue.phase !== 'editing') throw new NativeCleanerError('Verify the recorded issue before starting or repeating a report.');
      const read = await api.read(); const issue = { ...current.issue, phase: 'sending' as const, previousIds: read.issues.map(i => i.id) }; await persist({ ...current, issue });
      try {
        const issueId = await api.reportIssue(issue); await persist({ ...draftRef.current!, issue: { ...issue, phase: 'saved', issueId } });
        await refresh(); setStatus('Issue recorded in OPS. Add real damage evidence below if needed. Notification delivery is not confirmed by this screen.');
      } catch (failure) { if (draftRef.current!.issue.phase === 'sending') await persist({ ...draftRef.current!, issue: { ...issue, phase: isUncertain(failure) ? 'uncertain' : 'editing' } }); throw failure; }
    });
  }
  async function purchase() {
    await run(async () => {
      const current = draftRef.current!; if (current.purchase.phase !== 'editing') throw new NativeCleanerError('Verify the recorded purchase first; a duplicate run could become payable.');
      const p = { ...current.purchase, phase: 'sending' as const }; await persist({ ...current, purchase: p });
      try {
        const runId = await api.submitPurchase(p); await persist({ ...draftRef.current!, purchase: { ...p, phase: 'saved', runId } }); await refresh(); setStatus('Purchase recorded for OPS review. No payment or inventory adjustment was performed.');
      } catch (failure) { if (draftRef.current!.purchase.phase === 'sending') await persist({ ...draftRef.current!, purchase: { ...p, phase: isUncertain(failure) ? 'uncertain' : 'editing' } }); throw failure; }
    });
  }
  async function finish(kind: 'normal' | 'incomplete') {
    await run(async () => {
      const current = draftRef.current!; if (current.finish.phase !== 'editing') throw new NativeCleanerError('This submission must be verified against OPS before another attempt.');
      if (issueHasDraft(current) || purchaseHasDraft(current)) throw new NativeCleanerError('Save or explicitly cancel open issue/purchase drafts first.');
      const read = await api.read();
      // Production still captures fresh GPS. Internal null coordinates are accepted only by its scoped server gate.
      const gps = internalTesting || api.isOpen() ? null : await requestFreshLocation();
      const candidate = { ...current.finish, kind, phase: 'sending' as const, previousSubmittedAt: read.job.submitted_at };
      await persist({ ...current, finish: candidate });
      let acknowledged = false;
      try {
        await api.finish(candidate, gps); acknowledged = true; const fresh = await api.read(); setSnapshot(fresh);
        if (!finishMatches(fresh, { ...draftRef.current!, finish: candidate })) throw new NativeCleanerError('OPS submission response was received, but recorded checkout is not yet verified. Read the job; do not resubmit.', true);
        await persist({ ...draftRef.current!, finish: { ...candidate, phase: 'saved' } }); setStatus('Final submission and checkout recorded in OPS. Awaiting Management review.');
      } catch (failure) { if (draftRef.current!.finish.phase === 'sending') await persist({ ...draftRef.current!, finish: { ...candidate, phase: acknowledged || isUncertain(failure) ? 'uncertain' : 'editing' } }); throw failure; }
    });
  }
  function MediaRow({ item }: { item: NativeMedia }) {
    const recorded = item.status === 'registered', retained = item.status === 'retained';
    return <article className="flow-record"><strong>{item.name}</strong><p>{retained ? 'Original retained on device only' : recorded ? 'OPS photograph registered' : item.bucket === 'receipts' && item.status === 'uploaded' ? 'Purchase upload verified; attach and submit the purchase' : `Pending: ${label(item.status)}`}</p>{item.error && <p role="alert">{item.error}</p>}<div className="flow-controls"><button type="button" className="text-button" onClick={() => saveOriginal(item)}>Save original file</button>{!recorded && !retained && <><button type="button" className="secondary-button" disabled={busy || !editable} onClick={() => void run(async () => { await api.uploadMedia(item.id); await refresh(); setStatus(item.bucket === 'receipts' ? 'Private purchase file uploaded and verified. Submit the purchase separately.' : 'Native photo uploaded and its OPS registration verified.'); })}>Send / verify saved media</button>{item.upload && <button type="button" className="text-button" disabled={busy} onClick={() => void run(async () => { await api.verifyMedia(item.id); await refresh(); setStatus('Read verification completed. No create RPC was called.'); })}>Verify only</button>}{['local', 'error'].includes(item.status) && <button type="button" className="text-button" disabled={busy || !editable} onClick={() => { if (window.confirm('Keep the exact original on this device but do not attach it as evidence? It will not be deleted or called submitted.')) void run(async () => { await api.retainUnusedOriginal(item.id); await refresh(); if ([draftRef.current!.purchase.itemMediaId, draftRef.current!.purchase.receiptMediaId].includes(item.id)) await persist({ ...draftRef.current!, purchase: { ...draftRef.current!.purchase, itemMediaId: draftRef.current!.purchase.itemMediaId === item.id ? null : draftRef.current!.purchase.itemMediaId, receiptMediaId: draftRef.current!.purchase.receiptMediaId === item.id ? null : draftRef.current!.purchase.receiptMediaId } }); }); }}>Keep unused original only</button>}</> }</div>{recorded && <PrivateMedia api={api} bucket="job-photos" path={item.path} title={item.link?.caption || 'Recorded job evidence'} />}</article>;
  }
  const editable = !!snapshot && (ACTIVE.includes(snapshot.job.status) || (snapshot.job.status === 'scheduled' && api.isOpen()));
  const currentSection = snapshot?.sections.find(s => s.id === selectedSection);
  const beforeLeaving = snapshot?.sections.filter(s => /before\s+you\s+leave/i.test(s.title.trim())) ?? [];
  const roomList = page === 'before-you-leave' ? beforeLeaving : snapshot?.sections ?? [];
  const allMedia = (ids: (string | null)[]) => media.filter(m => ids.includes(m.id));
  const photoInput = (title: string, link: PhotoLink, allowGallery = true) => <Field title={title}><input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" capture={allowGallery ? undefined : 'environment'} disabled={busy || !editable} onChange={event => void pickMedia(event, 'job-photos', link)} /></Field>;
  const navigateBack = () => { if (page !== 'home') { setPage('home'); setSelectedSection(null); } else if (guard()) onBack(); };
  const retryLocalSave = () => { persistenceErrorRef.current = ''; setPersistenceError(''); if (draftRef.current) void persist(draftRef.current).catch(() => {}); };
  if (loading) return <main className="ops-worker-shell"><section className="cleaner-time-clock ops-worker-clock"><p role="status">Reading the selected OPS checklist and your preserved device draft…</p></section></main>;
  if (!snapshot || !draft) return <main className="ops-worker-shell"><section className="cleaner-time-clock ops-worker-clock"><p className="time-clock-error" role="alert">{error || 'The selected workflow could not be loaded. No substitute job was used.'}</p><button type="button" className="secondary-button" onClick={onBack}>Back to cleaning job</button></section></main>;
  const d = draft;
  const finishSaved = d.finish.phase === 'saved' && finishMatches(snapshot, d);
  const waitingIssue = ['sending', 'uncertain'].includes(d.issue.phase), waitingPurchase = ['sending', 'uncertain'].includes(d.purchase.phase), waitingFinish = ['sending', 'uncertain'].includes(d.finish.phase);
  const unresolvedMedia = media.filter(m => m.bucket === 'job-photos' && !['registered', 'retained'].includes(m.status));
  const critical = snapshot.issues.some(i => i.urgency === 'critical' && i.status !== 'resolved');
  const openRooms = snapshot.sections.filter(s => s.mandatory && s.status !== 'completed');
  return <main className="ops-worker-shell"><section className="cleaner-time-clock ops-worker-clock" aria-label="Native OPS cleaning workflow">
    <header className="time-clock-header"><BrandWordmark /><button type="button" className="time-clock-profile" aria-label={page === 'home' ? 'Back to cleaning job' : 'Back to cleaning applications'} onClick={navigateBack} disabled={busy}><ArrowLeftIcon size={22} /></button></header>
    <p className="time-clock-eyebrow">{internalTesting ? 'INTERNAL TESTING · THE SETON SOCIAL' : 'SELECTED CLEANING JOB'} · {label(snapshot.job.status).toUpperCase()}</p>
    {snapshot.job.special_instructions && <p className="room-guidance">{snapshot.job.special_instructions}</p>}
    {error && <p className="time-clock-error" role="alert">{error}</p>}
    {unpreserved.map(selection => <div className="flow-record flow-danger" key={selection.id} role="alert"><p>{selection.original.name}: this original has not been durably saved. Keep this screen open.</p><button type="button" className="secondary-button" onClick={() => saveOriginal({ original: selection.original, name: selection.original.name })}>Save selected original file</button><button type="button" className="secondary-button" disabled={busy} onClick={() => void storeSelectedOriginal(selection)}>Retry original device save</button><button type="button" className="text-button" disabled={busy} onClick={() => { if (window.confirm('Stop attaching this original? Keep its source file or download it first. It has not been uploaded or safely saved by this app.')) { unpreservedRef.current = unpreservedRef.current.filter(s => s.id !== selection.id); setUnpreserved(unpreservedRef.current); } }}>Cancel this unsaved attachment</button></div>)}
    {persistenceError && <div className="flow-record flow-danger" role="alert"><p>Device save failed: {persistenceError}</p><p>Do not close this screen. Copy your unsaved text and save selected originals before retrying.</p><button type="button" className="secondary-button" disabled={busy} onClick={retryLocalSave}>Retry device draft save</button></div>}
    {(busy || saving) && <p role="status">{busy ? 'Confirming the native operation…' : 'Saving this device draft…'}</p>}
    {status && <p className="flow-status" role="status">{status}</p>}
    {!editable && !finishSaved && <p className="flow-status">This job is {label(snapshot.job.status)}. Native edits are locked. Recorded progress and local originals remain available.</p>}
    {page === 'home' && <><CleaningApplications navigate={() => {}} production={{ analyzerAvailable: editable && analyzerAvailable, onAnalyzer: openAnalyzer, onSection: choosePage, message: internalTesting ? 'Applications use your actual internal test job at The Seton Social. The test timer does not gate access.' : 'Applications use this selected OPS job and your actual signed-in account. Analyzer opens separately; Practice is untouched.' }} /><section className="section-preview flow-section"><h2>Cleaning progress</h2><p>{snapshot.sections.filter(s => s.status === 'completed').length} of {snapshot.sections.length} configured sections complete · {snapshot.photos.length} recorded photos</p>{snapshot.job.require_arrival_photo && !snapshot.photos.some(p => p.photo_type === 'arrival') && photoInput('Required arrival photograph', { sectionId: null, itemId: null, issueId: null, type: 'arrival', caption: 'Arrival' }, false)}<button type="button" className="primary-button" onClick={() => setPage('finish')}>Review &amp; finish cleaning<CaretRightIcon size={20} /></button>{unresolvedMedia.length > 0 && <p role="alert">{unresolvedMedia.length} pending / failed / uncertain media item(s). Resolve them before finishing.</p>}</section></>}
    {(page === 'rooms' || page === 'before-you-leave') && <section className="section-preview flow-section room-workflow"><h2>{page === 'rooms' ? 'Rooms' : 'Before You Leave'}</h2>{!currentSection ? <><p>Current OPS job checklist snapshot. Required checks and photos come from its configured sections.</p>{!roomList.length && <p>{page === 'before-you-leave' ? 'No “Before you leave” section exists in this job snapshot. Review all configured rooms; no reminders were fabricated.' : 'No configured room checklist exists for this job. Contact Management.'}</p>}<div className="room-tiles">{roomList.map(s => <button type="button" className="room-tile" key={s.id} onClick={() => setSelectedSection(s.id)}><SquaresFourIcon size={28} /><span><strong>{s.title}</strong><small>{label(s.status)}{s.mandatory ? ' · required' : ' · optional'}</small></span>{s.status === 'completed' ? <CheckCircleIcon size={22} /> : <CaretRightIcon size={20} />}</button>)}</div><button type="button" className="secondary-button" onClick={() => setPage('finish')}>Review final submission</button></> : <article className="room-editor"><button type="button" className="text-button" onClick={() => setSelectedSection(null)}>All configured sections</button><h3>{currentSection.title}</h3>{currentSection.instructions && <p className="room-guidance">{currentSection.instructions}</p>}<p>{label(currentSection.status)}{currentSection.not_applicable ? ' · not applicable' : ''}</p>{snapshot.references.filter(r => r.section_id === currentSection.source_section_id).map(r => <PrivateMedia key={r.id} api={api} bucket="reference-photos" path={r.storage_path} title={r.caption || `${currentSection.title} reference`} />)}<fieldset className="room-checklist" disabled={busy || !editable || currentSection.status === 'completed'}><legend>Configured checklist</legend>{snapshot.items.filter(i => i.job_section_id === currentSection.id).map(i => i.kind === 'check' ? <label className="room-check" key={i.id}><input type="checkbox" checked={i.checked} onChange={e => { const value = e.target.checked; void run(async () => { await api.toggleItem(i.id, value); await refresh(); }); }} /><span>{i.label}{i.required ? ' · required' : ''}</span></label> : <div className="flow-record" key={i.id}><strong>{i.label}{i.required ? ' · required photo' : ' · optional photo'}</strong>{snapshot.photos.filter(p => p.job_item_id === i.id).map(p => <PrivateMedia key={p.id} api={api} bucket="job-photos" path={p.storage_path} title={p.caption || i.label} />)}{photoInput('Add checklist photograph', { sectionId: currentSection.id, itemId: i.id, issueId: null, type: 'completed', caption: i.label }, i.allow_gallery)}</div>)}</fieldset><div className="room-notes"><Field title="Room notes"><textarea rows={4} value={d.notes[currentSection.id] ?? currentSection.notes ?? ''} disabled={busy || !editable || currentSection.status === 'completed'} onChange={e => { const value = e.target.value; change(c => ({ ...c, notes: { ...c.notes, [currentSection.id]: value } })); }} /></Field></div><button type="button" className="secondary-button" disabled={busy || !editable || currentSection.status === 'completed' || d.notes[currentSection.id] === undefined} onClick={() => void run(async () => { await saveRoomNotes(currentSection.id); setStatus('Room notes verified in OPS.'); })}>Save room notes</button>{currentSection.status !== 'completed' && <><button type="button" className="primary-button" disabled={busy || !editable || media.some(m => m.link?.sectionId === currentSection.id && !['registered', 'retained'].includes(m.status))} onClick={() => void run(async () => { await saveRoomNotes(currentSection.id); await api.completeSection(currentSection.id); await refresh(); setStatus('Section completion recorded by OPS after mandatory check/photo validation.'); })}>Complete section</button>{currentSection.allow_na && <button type="button" className="secondary-button" disabled={busy || !editable} onClick={() => void run(async () => { const reason = d.notes[currentSection.id] ?? currentSection.notes ?? ''; await api.markSectionNA(currentSection.id, reason); const next = draftRef.current!, notes = { ...next.notes }; delete notes[currentSection.id]; await persist({ ...next, notes }); await refresh(); })}>Mark not applicable using the room note as reason</button>}{photoInput('Additional room photograph', { sectionId: currentSection.id, itemId: null, issueId: null, type: 'completed', caption: currentSection.title })}</>}{media.filter(m => m.link?.sectionId === currentSection.id).map(m => <MediaRow key={m.id} item={m} />)}</article>}</section>}
    {page === 'inventory' && <section className="section-preview flow-section"><h2>Inventory</h2><p>Enter actual whole-number observations. Par is a configured target, not a counted default. OPS stores only name, par and count.</p>{snapshot.supplies.length ? <><fieldset className="flow-form" disabled={busy || !editable}>{snapshot.supplies.map(item => { const previous = snapshot.counts.filter(c => c.supply_item_id === item.id); const value = d.counts[item.id] ?? (previous.length === 1 ? String(previous[0].count) : ''); return <article className="inventory-card" key={item.id}><h3>{item.name}</h3><p>Par: {item.par}{previous.length === 1 ? ` · saved observation: ${previous[0].count}` : previous.length > 1 ? ' · duplicate stored counts; recount this item' : ' · not counted'}</p><Field title={`Actual count · ${item.name}`}><input type="number" min="0" step="1" inputMode="numeric" value={value} onChange={e => { const raw = e.target.value; change(c => ({ ...c, counts: { ...c.counts, [item.id]: raw } })); }} /></Field></article>; })}</fieldset><button type="button" className="primary-button" disabled={busy || !editable} onClick={() => void run(async () => { const current = draftRef.current!, values: Record<string, string> = {}; for (const s of snapshot.supplies) { const previous = snapshot.counts.filter(c => c.supply_item_id === s.id); values[s.id] = current.counts[s.id] ?? (previous.length === 1 ? String(previous[0].count) : ''); } const low = await api.saveCounts(values); const fresh = await api.read(); for (const [id, count] of Object.entries(values)) if (fresh.counts.filter(c => c.supply_item_id === id).length !== 1 || fresh.counts.find(c => c.supply_item_id === id)?.count !== Number(count)) throw new NativeCleanerError('Recorded counts do not yet match your observations. Keep the device draft and verify.', true); setSnapshot(fresh); await persist({ ...draftRef.current!, counts: {} }); setStatus(`Inventory saved in OPS · ${low} item(s) below par. This replaces the previous job counts.`); })}>Save actual inventory counts</button></> : <p>No supply items are configured for this property.</p>}</section>}
    {page === 'issues' && <section className="section-preview flow-section"><h2>Report Issue</h2>{waitingIssue ? <div className="flow-record flow-danger"><p>The issue-create result is uncertain. No retry will run automatically. Refresh records, then select only the issue you recognize.</p>{issueCandidates(snapshot, d, cleanerId).map(i => <article key={i.id}><p>{label(i.category)} · {label(i.urgency)} · {i.notes || 'No note'} · {i.created_at}</p><button type="button" className="secondary-button" disabled={busy} onClick={() => void run(async () => { await api.authorize(); const read = await api.read(); if (!issueCandidates(read, draftRef.current!, cleanerId).some(row => row.id === i.id)) throw new NativeCleanerError('That matching issue is no longer readable for this job.'); await persist({ ...draftRef.current!, issue: { ...draftRef.current!.issue, phase: 'saved', issueId: i.id } }); setSnapshot(read); setStatus('You selected the recorded issue. No duplicate issue was created.'); })}>Use this recorded issue</button></article>)}<p>If no matching record appears, contact Management before retrying a non-idempotent issue creation.</p></div> : d.issue.phase === 'saved' ? <div className="flow-record"><p>Issue recorded · {label(d.issue.category)} · {label(d.issue.urgency)}</p>{photoInput('Add damage / issue photograph', { sectionId: d.issue.sectionId || null, itemId: null, issueId: d.issue.issueId, type: 'damage', caption: d.issue.notes })}<button type="button" className="secondary-button" disabled={busy || !editable} onClick={() => change(c => ({ ...c, issue: emptyNativeDraft().issue }))}>Start another issue</button></div> : <><fieldset className="flow-form" disabled={busy || !editable}><Field title="Configured section"><select value={d.issue.sectionId} onChange={e => { const sectionId = e.target.value; change(c => ({ ...c, issue: { ...c.issue, sectionId } })); }}><option value="">Whole property / no section</option>{snapshot.sections.map(s => <option value={s.id} key={s.id}>{s.title}</option>)}</select></Field><Field title="OPS category"><select value={d.issue.category} onChange={e => { const category = e.target.value as typeof d.issue.category; change(c => ({ ...c, issue: { ...c.issue, category } })); }}>{ISSUE_CATEGORIES.map(c => <option key={c} value={c}>{label(c)}</option>)}</select></Field><Field title="OPS urgency"><select value={d.issue.urgency} onChange={e => { const urgency = e.target.value as typeof d.issue.urgency; change(c => ({ ...c, issue: { ...c.issue, urgency } })); }}>{ISSUE_URGENCIES.map(u => <option key={u} value={u}>{label(u)}</option>)}</select></Field><Field title="Issue notes"><textarea rows={4} value={d.issue.notes} onChange={e => { const notes = e.target.value; change(c => ({ ...c, issue: { ...c.issue, notes } })); }} /></Field></fieldset><button type="button" className="primary-button" disabled={busy || !editable} onClick={() => void report()}>Record issue in OPS</button><button type="button" className="text-button" disabled={busy} onClick={() => { if (window.confirm('Cancel this unsent issue draft? No recorded issue or original media will be deleted.')) change(c => ({ ...c, issue: emptyNativeDraft().issue })); }}>Cancel unsent issue draft</button></>}{snapshot.issues.map(i => <article className="flow-record" key={i.id}><strong>{i.section_label || 'Property'} · {label(i.category)}</strong><p>{label(i.urgency)} · {label(i.status)}</p><p>{i.notes || 'No note recorded'}</p>{snapshot.photos.filter(p => p.issue_id === i.id).map(p => <PrivateMedia key={p.id} api={api} bucket="job-photos" path={p.storage_path} title={p.caption || 'Issue evidence'} />)}</article>)}{media.filter(m => m.link?.issueId).map(m => <MediaRow key={m.id} item={m} />)}</section>}
    {page === 'purchases' && <section className="section-preview flow-section"><h2>Purchases</h2><p>OPS records receipt total, store, note, item photograph and receipt photograph. No quantity, currency or inventory adjustment field is invented here.</p>{waitingPurchase ? <p className="flow-record flow-danger">Purchase submission is uncertain. Refresh recorded OPS purchases to verify the exact two stored photo paths. Do not submit another payable run.</p> : d.purchase.phase === 'saved' ? <div className="flow-record"><p>Purchase recorded for OPS review.</p><button type="button" className="secondary-button" disabled={busy || !editable} onClick={() => change(c => ({ ...c, purchase: emptyNativeDraft().purchase }))}>Start another purchase</button></div> : <><fieldset className="flow-form" disabled={busy || !editable}><Field title="Receipt total"><input type="number" min="0.01" step="0.01" inputMode="decimal" value={d.purchase.amount} onChange={e => { const amount = e.target.value; change(c => ({ ...c, purchase: { ...c.purchase, amount } })); }} /></Field><Field title="Store"><input value={d.purchase.store} onChange={e => { const store = e.target.value; change(c => ({ ...c, purchase: { ...c.purchase, store } })); }} /></Field><Field title="Purchase note"><textarea rows={3} value={d.purchase.note} onChange={e => { const note = e.target.value; change(c => ({ ...c, purchase: { ...c.purchase, note } })); }} /></Field>{(['itemMediaId', 'receiptMediaId'] as const).map(slot => <div key={slot}><Field title={slot === 'itemMediaId' ? 'Item photograph' : 'Receipt photograph'}><input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" onChange={e => void pickMedia(e, 'receipts', null, slot)} /></Field><Field title={slot === 'itemMediaId' ? 'Saved item original' : 'Saved receipt original'}><select value={d.purchase[slot] ?? ''} onChange={e => { const id = e.target.value || null; change(c => ({ ...c, purchase: { ...c.purchase, [slot]: id } })); }}><option value="">Select preserved photograph</option>{media.filter(m => m.bucket === 'receipts' && m.status !== 'retained').map(m => <option value={m.id} key={m.id}>{m.name} · {label(m.status)}</option>)}</select></Field></div>)}</fieldset><button type="button" className="primary-button" disabled={busy || !editable || allMedia([d.purchase.itemMediaId, d.purchase.receiptMediaId]).length !== 2 || allMedia([d.purchase.itemMediaId, d.purchase.receiptMediaId]).some(m => m.status !== 'uploaded')} onClick={() => void purchase()}>Submit purchase for OPS review</button><button type="button" className="text-button" disabled={busy} onClick={() => { if (window.confirm('Cancel this unsent purchase draft? The selected originals remain on this device. No recorded purchase will be deleted. Native receipt storage cannot clean up abandoned uploads.')) change(c => ({ ...c, purchase: emptyNativeDraft().purchase })); }}>Cancel unsent purchase draft</button></>}{media.filter(m => m.bucket === 'receipts').map(m => <MediaRow key={m.id} item={m} />)}{snapshot.purchases.map(p => <article className="flow-record" key={p.id}><strong>{p.store || 'Store not recorded'} · {Number(p.amount).toFixed(2)}</strong><p>{p.note || 'No purchase note'} · {label(p.status)}</p><PrivateMedia api={api} bucket="receipts" path={p.item_photo_path} title="Recorded item photograph" /><PrivateMedia api={api} bucket="receipts" path={p.receipt_photo_path} title="Recorded receipt photograph" /></article>)}</section>}
    {page === 'finish' && <section className="section-preview flow-section"><h2>{finishSaved ? 'Submission recorded' : 'Review & Finish'}</h2>{finishSaved ? <><p>OPS status: {label(snapshot.job.status)}</p><p>Submitted: {snapshot.job.submitted_at}</p><p>Checked out: {snapshot.job.checked_out_at}</p><p>{internalTesting ? `Internal test submission · ${label(snapshot.job.checkout_verification)}. No physical departure or GPS verification was performed.` : api.isOpen() ? 'Submitted without a location check.' : `Departure verification: ${label(snapshot.job.checkout_verification)}. Browser location is not tamper-proof.`}</p><button type="button" className="primary-button" onClick={onFinished}>{internalTesting ? 'View saved test report' : 'Back to cleaning jobs'}</button></> : <><p>{snapshot.sections.filter(s => s.status === 'completed').length} of {snapshot.sections.length} configured sections complete · {snapshot.photos.length} recorded photos · {snapshot.issues.length} issues</p>{openRooms.length > 0 && <p role="alert">Mandatory sections still open: {openRooms.map(s => s.title).join(', ')}</p>}{unresolvedMedia.length > 0 && <p role="alert">Resolve {unresolvedMedia.length} pending / failed / uncertain media item(s) before submission.</p>}{waitingFinish ? <p className="flow-record flow-danger">Final submission is uncertain. Read the job below; do not repeat checkout. Original drafts and media are retained.</p> : <><fieldset className="flow-form" disabled={busy || !editable}><Field title="Readiness"><select value={d.finish.readiness} onChange={e => { const readiness = e.target.value as Readiness | ''; change(c => ({ ...c, finish: { ...c.finish, readiness } })); }}><option value="">Choose actual readiness</option><option value="guest_ready" disabled={critical}>Guest ready</option><option value="guest_ready_minor">Guest ready with minor issues</option><option value="not_guest_ready">Not guest ready</option></select></Field><Field title="Readiness / final notes"><textarea rows={4} value={d.finish.note} onChange={e => { const note = e.target.value; change(c => ({ ...c, finish: { ...c.finish, note } })); }} /></Field></fieldset><p className="flow-status">{internalTesting ? 'This submits the actual internal test clean using server timestamps, without GPS or physical attendance verification. The optional test timer stays independent.' : api.isOpen() ? 'This submits the clean and records the finish time. No location is needed.' : `${LOCATION_DISCLOSURE} This final action submits the clean and clocks out together. OPS determines recorded verification and uses server timestamps.`}</p><HoldToConfirm label={internalTesting ? 'Hold to submit test clean' : 'Hold to finish & clock out'} confirmationLabel={internalTesting ? 'Submit internal test clean' : 'Submit clean and clock out'} disabled={busy || !editable || !!openRooms.length || !!unresolvedMedia.length || !d.finish.readiness || (d.finish.readiness !== 'guest_ready' && !d.finish.note.trim()) || issueHasDraft(d) || purchaseHasDraft(d) || waitingIssue || waitingPurchase || !!Object.keys(d.notes).length || !!Object.keys(d.counts).length} onConfirm={() => void finish('normal')} /><details className="flow-record"><summary>Cannot finish? Record incomplete checkout</summary><p>{internalTesting ? 'The server records this test job’s unfinished sections, reason and server time without a location. The test submission is not guest ready; this is not a completed clean or verified attendance.' : 'OPS records unfinished mandatory sections, your reason, server time and departure location. The property is marked not guest ready. This is not a completed clean.'}</p><Field title="Why the clean is unfinished · at least 10 characters"><textarea rows={4} maxLength={2000} value={d.finish.reason} disabled={busy || !editable} onChange={e => { const reason = e.target.value; change(c => ({ ...c, finish: { ...c.finish, reason } })); }} /></Field><label className="flow-check"><input type="checkbox" checked={d.finish.consent} disabled={busy || !editable} onChange={e => { const consent = e.target.checked; change(c => ({ ...c, finish: { ...c.finish, consent } })); }} /><span>{internalTesting ? 'I understand this submits an incomplete internal test clean with my reason and server time for test quality review, without GPS.' : api.isOpen() ? 'I understand this submits an incomplete clean with my reason and the time for Management review.' : 'I understand this submits an incomplete clean with my reason, time and location for Management review.'}</span></label><HoldToConfirm label={internalTesting ? 'Hold to submit incomplete test' : 'Hold to clock out incomplete'} confirmationLabel={internalTesting ? 'Record incomplete internal test clean' : 'Record incomplete clean and clock out'} disabled={busy || !editable || !d.finish.consent || d.finish.reason.trim().length < 10 || !!unresolvedMedia.length || issueHasDraft(d) || purchaseHasDraft(d) || waitingIssue || waitingPurchase || !!Object.keys(d.notes).length || !!Object.keys(d.counts).length} onConfirm={() => void finish('incomplete')} /></details></>}</>}{snapshot.sections.map(s => <article className="flow-record" key={s.id}><strong>{s.title}</strong><p>{label(s.status)}{s.not_applicable ? ' · not applicable' : ''}</p>{s.notes && <p>{s.notes}</p>}<button type="button" className="text-button" onClick={() => { setPage('rooms'); setSelectedSection(s.id); }}>Review configured section</button></article>)}</section>}
    {(page === 'home' || page === 'finish') && media.filter(m => m.bucket === 'job-photos').map(m => <MediaRow key={m.id} item={m} />)}
    {(page === 'home' || page === 'finish') && snapshot.photos.filter(p => !media.some(m => m.photoId === p.id)).map(p => <PrivateMedia key={p.id} api={api} bucket="job-photos" path={p.storage_path} title={p.caption || `${label(p.photo_type)} photograph`} />)}
    <button type="button" className="ops-worker-refresh" disabled={busy || saving} onClick={() => void verifyRecords()}>Refresh / verify recorded OPS work</button>
    <p className="flow-status">Pending originals and notes are scoped to your actual OPS account and job on this device. They are not an online backup. Compressed upload copies are not immutable originals. No background or automatic non-idempotent retries run here.</p>
  </section></main>;
}
export default NativeCleanerWorkflow;
