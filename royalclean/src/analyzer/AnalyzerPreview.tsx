import { useEffect, useRef, useState } from 'react';
import { ArrowLeftIcon, ArrowRightIcon, CameraIcon, CheckCircleIcon, CircleNotchIcon, HouseIcon, InfoIcon, LockSimpleIcon, MicrophoneIcon, NotePencilIcon, ShieldCheckIcon, StopCircleIcon, TrashIcon, VideoCameraIcon, WarningCircleIcon } from '@phosphor-icons/react';
import { BrandWordmark } from '../components/BrandWordmark';
import { AnalyzerApiError, emptyDraft, issueUrgency, rekeyPendingCapture } from './contract';
import type { AnalyzerDraft, AnalyzerMode, ApiBody, CleanerAnalysis, Context, DemoScenario, ErrorCode, LocalAnalyzerClient, LocalMedia, MediaKind, OpenIssue, Receipt } from './contract';
import { getLocalAnalyzerClient } from './localApi';
import { analyzerStepAfterReceipt, hasBlockingAnalyzerMedia, hasUnsubmittedAnalyzerDraft, reconcileRemovedAnalyzerMedia } from './recovery';
import './analyzerPreview.css';

type Props = { onReturn: () => void; registerNavigationGuard?: (guard: (() => boolean) | null) => void; apiClient?: LocalAnalyzerClient };
type MediaItem = { key: string; kind: MediaKind; media?: LocalMedia; file?: File; blob?: Blob; error: string; working: boolean; invalid?: boolean; remoteOnly?: boolean };
type LocationFields = { job_section_id?: string | null; room_id?: string | null; room_label?: string | null };
type Problem = { title: string; message: string; code?: ErrorCode; returnLabel?: string };
const SCENARIOS: DemoScenario[] = ['normal', 'offline', 'ai_unavailable', 'timeout_after_submit', 'home_not_linked', 'job_closed', 'sign_in', 'upload_refused', 'issue_closed', 'analyzer_off', 'not_a_cleaner', 'not_your_job'];
const CATEGORIES = { maintenance: 'Maintenance', appliance: 'Appliance', safety: 'Safety', broken_damaged: 'Broken or damaged' } as const;
const URGENCIES = { low: 'Low', needs_attention: 'Needs attention', before_next_guest: 'Before next guest', critical: 'Critical' } as const;
const GUIDANCE: Partial<Record<ErrorCode, { message: string; returnLabel?: string }>> = {
  SIGN_IN: { message: 'Your fictional session needs refreshing. Return to cleaning, or choose normal in Demo scenarios and try again with this same request.', returnLabel: 'Return to cleaning to refresh sign in' },
  NOT_A_CLEANER: { message: 'The fictional account is not an active cleaner. Analyzer actions are unavailable.', returnLabel: 'Return to cleaning' },
  NOT_YOUR_JOB: { message: 'This fictional job is not assigned to the account. No new finding can be submitted.', returnLabel: 'Return to cleaning / job list' },
  JOB_NOT_ACTIVE: { message: 'The fictional clean is no longer active. Existing receipts remain readable; new submissions are blocked.', returnLabel: 'Return to this clean' },
  HOME_NOT_LINKED: { message: 'The fictional home has no verified management link. Nothing is guessed or created. Return to cleaning and use Report Issue instead.', returnLabel: 'Return to cleaning · use Report Issue' },
  UPLOAD_REFUSED: { message: 'The fictional upload was refused. Original files stay on this device. Check the request status, then choose normal to retry or remove the file.' },
  PRACTICE_ONLY: { message: 'Practice cannot submit to management. This preview stays on this device; no production record or notification is created.', returnLabel: 'Return to cleaning' },
  REQUEST_NOT_FOUND: { message: 'This request could not be found. Check the local receipt list below; do not start a second request to retry this one.' },
  IN_PROGRESS: { message: 'The fictional analysis is still in progress. We wait for the supplied retry interval and check once. You can check again afterward.' },
  WRONG_STATE: { message: 'This action is not available in the current request state. Check status and follow the recovered receipt.' },
  ISSUE_NOT_OPEN: { message: 'That issue is no longer open. The issue list for this job has been refreshed. Choose an open issue or “This is a new problem”.' },
  MEDIA_TOO_LARGE: { message: 'A file or file count exceeds the limits. Remove the original from this draft and choose a smaller file.' },
  MEDIA_TYPE: { message: 'This file type is not accepted. Remove it and choose one of the listed formats.' },
  MEDIA_NOT_READY: { message: 'The local demo attachment is not ready. Keep the original and use Retry on that file.' },
  LIMIT_REACHED: { message: 'The fictional usage limit has been reached. Keep this draft or return to cleaning and use Report Issue.', returnLabel: 'Return to cleaning · use Report Issue' },
  AI_UNAVAILABLE: { message: 'The fictional assessment service is unavailable. Your note and original files are kept. Try the same request again; after two failed attempts you can write a manual finding.' },
  ANALYZER_OFF: { message: 'Analyzer is switched off in this fictional scenario. Existing local receipts are still available.', returnLabel: 'Return to cleaning' },
  INVALID_REQUEST: { message: 'Check the room, required fields, and file limits, then try again with the same request.' },
};
const SANDBOX_GUIDANCE: Partial<typeof GUIDANCE> = {
  SIGN_IN: { message: 'The sandbox cleaner session needs refreshing. Keep this request ID and return to cleaning.', returnLabel: 'Return to cleaning' },
  NOT_A_CLEANER: { message: 'This sandbox account is not an active cleaner. Analyzer actions are unavailable.', returnLabel: 'Return to cleaning' },
  NOT_YOUR_JOB: { message: 'This sandbox job is not assigned to the current cleaner.', returnLabel: 'Return to cleaning / job list' },
  JOB_NOT_ACTIVE: { message: 'This sandbox clean is no longer active. Earlier receipts remain readable; new actions are blocked.', returnLabel: 'Return to this clean' },
  HOME_NOT_LINKED: { message: 'The sandbox home has no verified management link. Nothing is guessed or created. Use Report Issue for a real problem.', returnLabel: 'Return to cleaning · use Report Issue' },
  UPLOAD_REFUSED: { message: 'The sandbox upload was refused. Originals stay on this device. Check status before retrying or removing this file.' },
  PRACTICE_ONLY: { message: 'Practice cannot upload or submit through this gateway. Use local Practice Mode instead.', returnLabel: 'Return to cleaning' },
  REQUEST_NOT_FOUND: { message: 'Check the gateway receipts below. Do not create a second request to retry this one.' },
  IN_PROGRESS: { message: 'Analysis is in progress in the sandbox. Wait for the supplied retry interval, then check status with this request ID.' },
  WRONG_STATE: GUIDANCE.WRONG_STATE,
  ISSUE_NOT_OPEN: GUIDANCE.ISSUE_NOT_OPEN,
  MEDIA_TOO_LARGE: GUIDANCE.MEDIA_TOO_LARGE,
  MEDIA_TYPE: { message: 'Choose JPEG, PNG or WebP for upload. HEIC must be converted to JPEG on this device; an unsupported conversion is shown on the file.' },
  MEDIA_NOT_READY: { message: 'The gateway could not find the required ready media. Your note and any originals are kept. Check status before retrying; no assessment success is assumed.' },
  LIMIT_REACHED: { message: 'The sandbox usage limit has been reached. Keep this draft; use the normal Report Issue process for a real problem.', returnLabel: 'Return to cleaning · use Report Issue' },
  AI_UNAVAILABLE: { message: 'The sandbox assessment service could not finish. Keep your note and originals and retry the same request; after two failures you can write a manual finding.' },
  ANALYZER_OFF: { message: 'The sandbox Analyzer is switched off. Earlier receipts are still readable.', returnLabel: 'Return to cleaning' },
  INVALID_REQUEST: GUIDANCE.INVALID_REQUEST,
  SERVER: { message: 'Wait for the supplied retry interval, then check status before retrying the same saved action.' },
};
const PRODUCTION_GUIDANCE: Partial<typeof GUIDANCE> = {
  SIGN_IN: { message: 'Your RoyalSTR cleaner session is missing or expired. Keep this request ID and return to cleaning to sign in again.', returnLabel: 'Return to cleaning' },
  NOT_A_CLEANER: { message: 'This RoyalSTR account is not an active cleaner. Analyzer actions are unavailable.', returnLabel: 'Return to cleaning' },
  NOT_YOUR_JOB: { message: 'This job is not assigned to the current cleaner. No new finding can be submitted.', returnLabel: 'Return to cleaning / job list' },
  JOB_NOT_ACTIVE: { message: 'This clean is no longer active. Earlier receipts remain readable; new actions are blocked.', returnLabel: 'Return to this clean' },
  HOME_NOT_LINKED: { message: 'This home has no verified RoyalSTR management link. Nothing is guessed or created. Return to cleaning and use Report Issue.', returnLabel: 'Return to cleaning · use Report Issue' },
  UPLOAD_REFUSED: { message: 'RoyalSTR refused this upload. Originals stay on this device. Check status before retrying or removing this file.' },
  PRACTICE_ONLY: { message: 'This account or job is Practice-only. This gateway cannot upload or submit it. Return to cleaning and use independent Practice Mode; this request will not switch to a local simulation.', returnLabel: 'Return to cleaning' },
  REQUEST_NOT_FOUND: { message: 'Check your RoyalSTR gateway receipts below. Do not create a second request to retry this one.' },
  IN_PROGRESS: { message: 'RoyalSTR analysis is in progress. Wait for the supplied retry interval, then check status with this request ID.' },
  WRONG_STATE: GUIDANCE.WRONG_STATE,
  ISSUE_NOT_OPEN: GUIDANCE.ISSUE_NOT_OPEN,
  MEDIA_TOO_LARGE: GUIDANCE.MEDIA_TOO_LARGE,
  MEDIA_TYPE: SANDBOX_GUIDANCE.MEDIA_TYPE,
  MEDIA_NOT_READY: SANDBOX_GUIDANCE.MEDIA_NOT_READY,
  LIMIT_REACHED: { message: 'The Analyzer usage limit has been reached. Keep this draft; return to cleaning and use Report Issue.', returnLabel: 'Return to cleaning · use Report Issue' },
  AI_UNAVAILABLE: { message: 'RoyalSTR analysis could not finish. Keep your note and originals and retry the same request; after two failures you can submit your own description without an AI assessment.' },
  ANALYZER_OFF: { message: 'RoyalSTR Analyzer is switched off. Earlier receipts remain readable.', returnLabel: 'Return to cleaning' },
  INVALID_REQUEST: GUIDANCE.INVALID_REQUEST,
  SERVER: SANDBOX_GUIDANCE.SERVER,
};
const BLOCKING_CODES: ErrorCode[] = ['SIGN_IN', 'NOT_A_CLEANER', 'NOT_YOUR_JOB', 'JOB_NOT_ACTIVE', 'HOME_NOT_LINKED', 'ANALYZER_OFF', 'PRACTICE_ONLY'];
function messageOf(error: unknown) { return error instanceof Error ? error.message : 'The operation could not be completed.'; }
function problemFor(error: unknown, mode: AnalyzerMode): Problem {
  const production = mode === 'production';
  const sandbox = mode === 'integration-sandbox';
  if (error instanceof AnalyzerApiError) {
    const { code, message } = error.body.error;
    const guidance = (production ? PRODUCTION_GUIDANCE : sandbox ? SANDBOX_GUIDANCE : GUIDANCE)[code];
    return { title: `${production ? 'RoyalSTR gateway response' : sandbox ? 'Sandbox gateway response' : 'Fictional demo response'} · ${code}`, message: `${message} ${guidance?.message ?? ''}`, code, returnLabel: guidance?.returnLabel };
  }
  return { title: production ? 'RoyalSTR action could not finish' : sandbox ? 'Sandbox action could not finish' : 'Local demo could not finish', message: `${messageOf(error)} Your current input is kept in memory. Check status before retrying; the request ID will not change.` };
}
function draftFor(client?: LocalAnalyzerClient): AnalyzerDraft {
  return { ...emptyDraft(), ...(client ? { mode: client.mode, job_id: client.jobId, cleaner_id: client.cleanerId } : {}) };
}
function formatTime(value: string | null | undefined) {
  if (!value) return 'Not yet submitted';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : `${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })} · ${date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
}
function fileType(file: File, kind: MediaKind) {
  if (file.type) return file.type.toLowerCase().split(';')[0].trim();
  const ext = file.name.split('.').pop()?.toLowerCase();
  return ({ jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', heic: 'image/heic', webp: 'image/webp', mov: 'video/quicktime', webm: 'audio/webm', m4a: 'audio/mp4', mp4: kind === 'voice' ? 'audio/mp4' : 'video/mp4' } as Record<string, string>)[ext ?? ''] ?? '';
}
function Preview({ item }: { item: MediaItem }) {
  const [url, setUrl] = useState('');
  const [unsupported, setUnsupported] = useState(false);
  const blob = item.blob ?? item.file;
  const kind = item.kind;
  const heic = /heic/i.test(item.media?.content_type ?? blob?.type ?? '') || /\.heic$/i.test(item.media?.name ?? item.file?.name ?? '');
  useEffect(() => {
    setUnsupported(false);
    if (!blob || heic) return;
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob, heic]);
  if (heic) return <div className="ap-preview-fallback"><CameraIcon size={25} /><span>HEIC preview is not supported here. The original file is kept.</span></div>;
  if (!blob || !url || unsupported) return <div className="ap-preview-fallback"><InfoIcon size={24} /><span>{unsupported ? 'This browser cannot preview this format. The original file is kept.' : 'Original file preview is not available yet.'}</span></div>;
  if (kind === 'photo') return <img className="ap-image" src={url} alt={`Original evidence: ${item.media?.name ?? item.file?.name ?? 'photo'}`} onError={() => setUnsupported(true)} />;
  if (kind === 'video') return <video className="ap-video" src={url} controls playsInline preload="metadata" onError={() => setUnsupported(true)} />;
  return <audio className="ap-audio" src={url} controls preload="metadata" onError={() => setUnsupported(true)} />;
}

export default function AnalyzerPreview({ onReturn, registerNavigationGuard, apiClient }: Props) {
  const [draft, setDraft] = useState<AnalyzerDraft>(() => draftFor(apiClient));
  const draftRef = useRef(draft);
  const clientRef = useRef<LocalAnalyzerClient | null>(apiClient ?? null);
  const mode = clientRef.current?.mode ?? 'local-simulation';
  const sandbox = mode === 'integration-sandbox';
  const production = mode === 'production';
  const gateway = sandbox || production;
  const roomLabelLimit = gateway ? 80 : 120;
  const cleanerNoteLimit = gateway ? 1000 : 3000;
  function apiProblem(error: unknown) { return problemFor(error, mode); }
  const mounted = useRef(false);
  const bootSequence = useRef(0);
  const [ready, setReady] = useState(false);
  const readyRef = useRef(false);
  const [bootError, setBootError] = useState('');
  const [context, setContext] = useState<Context | null>(null);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const mediaRef = useRef(media);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [issues, setIssues] = useState<OpenIssue[]>([]);
  const [issuesReady, setIssuesReady] = useState(false);
  const [issuesError, setIssuesError] = useState('');
  const [duplicateChoice, setDuplicateChoice] = useState(false);
  const [roomReady, setRoomReady] = useState(false);
  const [busy, setBusy] = useState('');
  const busyRef = useRef('');
  const [problem, setProblem] = useState<Problem | null>(null);
  const [notice, setNotice] = useState('');
  const [scenario, setScenario] = useState<DemoScenario>('normal');
  const [saving, setSaving] = useState(0);
  const saveCount = useRef(0);
  const [storageError, setStorageError] = useState('');
  const storageFailure = useRef('');
  const editVersion = useRef(0);
  const wireRevision = useRef(0);
  const savedRevision = useRef(0);
  const lastCommitted = useRef<AnalyzerDraft | null>(null);
  const saveQueue = useRef<Promise<unknown>>(Promise.resolve());
  const [recording, setRecording] = useState(false);
  const recordingRef = useRef(false);
  const [microphonePending, setMicrophonePending] = useState(false);
  const microphoneGeneration = useRef(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [recordingError, setRecordingError] = useState('');
  const [retryAt, setRetryAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const requestMissing = useRef(false);
  const reconstructLocalContext = useRef(false);
  const confirmedRemoval = useRef<string | undefined>(undefined);
  const waitRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const waitResolve = useRef<(() => void) | null>(null);

  function replaceMedia(next: MediaItem[] | ((old: MediaItem[]) => MediaItem[])) {
    const value = typeof next === 'function' ? next(mediaRef.current) : next;
    mediaRef.current = value;
    if (mounted.current) setMedia(value);
  }
  function patchMedia(key: string, patch: Partial<MediaItem>) { replaceMedia(old => old.map(item => item.key === key ? { ...item, ...patch } : item)); }
  function holdStorage(error: unknown) {
    const text = `${messageOf(error)} Changes are still in memory. Retry saving before submitting or leaving this page.`;
    storageFailure.current = text;
    if (mounted.current) setStorageError(text);
  }
  function replaceDraft(value: AnalyzerDraft) { draftRef.current = value; if (mounted.current) setDraft(value); }
  function persist(snapshot: AnalyzerDraft, explicitRetry = false): Promise<boolean> {
    if (!clientRef.current || (storageFailure.current && !explicitRetry)) return Promise.resolve(false);
    const version = editVersion.current;
    saveCount.current += 1;
    if (mounted.current) setSaving(saveCount.current);
    const operation = saveQueue.current.then(async () => {
      if (storageFailure.current && !explicitRetry) return false;
      try {
        // The adapter compares the last committed revision and increments it itself.
        // Local edit versions are separate, so queued keystrokes cannot reuse stale revisions.
        const result = await clientRef.current!.saveDraft({ ...snapshot, revision: wireRevision.current });
        wireRevision.current = result.revision;
        savedRevision.current = version;
        lastCommitted.current = result;
        if (explicitRetry) { storageFailure.current = ''; if (mounted.current) setStorageError(''); }
        if (editVersion.current === version) replaceDraft({ ...draftRef.current, revision: result.revision, saved_at: result.saved_at });
        return true;
      } catch (error) { holdStorage(error); return false; }
    }).finally(() => { saveCount.current -= 1; if (mounted.current) setSaving(saveCount.current); });
    saveQueue.current = operation;
    return operation;
  }
  function edit(patch: Partial<AnalyzerDraft>) {
    reconstructLocalContext.current = false;
    editVersion.current += 1;
    const next = { ...draftRef.current, ...patch, revision: wireRevision.current };
    replaceDraft(next);
    if (readyRef.current && !storageFailure.current) void persist(next);
    return next;
  }
  async function commit(patch: Partial<AnalyzerDraft>) { return persist(editWithoutSave(patch)); }
  function editWithoutSave(patch: Partial<AnalyzerDraft>) {
    editVersion.current += 1;
    const next = { ...draftRef.current, ...patch, revision: wireRevision.current };
    replaceDraft(next);
    return next;
  }
  function client() { if (!clientRef.current) throw new Error('Local device storage is not ready. Retry opening the draft.'); return clientRef.current; }
  function navigationReason() {
    if (recordingRef.current) return 'Stop the microphone recording and wait for the original audio to finish saving before returning.';
    if (busyRef.current) return `Please wait for the current ${production ? 'RoyalSTR' : sandbox ? 'sandbox' : 'local demo'} action to finish. Then retry any failed saves before returning.`;
    if (storageFailure.current || saveCount.current || editVersion.current > savedRevision.current) return 'Your latest changes are not saved. Use Retry saving (or discard unsaved edits) before returning.';
    if (hasBlockingAnalyzerMedia(mediaRef.current, draftRef.current.receipt)) return 'Some original files are pending or failed. Retry them, or confirm their removal, before returning.';
    if (draftRef.current.pending_action || draftRef.current.recovery_required) return 'This request has an unresolved action. Use Check status, then retry that same action before returning.';
    return '';
  }
  const guardRef = useRef<() => boolean>(() => true);
  guardRef.current = () => { const reason = navigationReason(); if (reason) { setNotice(reason); return false; } return true; };
  function returnToCleaning() { if (guardRef.current()) onReturn(); }
  async function work(label: string, operation: () => Promise<void>) {
    if (busyRef.current || recordingRef.current) { setNotice('Finish the current action or stop recording first.'); return; }
    busyRef.current = label; setBusy(label); setNotice('');
    try { await operation(); } catch (error) { if (mounted.current) setProblem(apiProblem(error)); }
    finally { busyRef.current = ''; if (mounted.current) setBusy(''); }
  }
  function absorb(receipt: Receipt, analysis?: CleanerAnalysis | null, action?: ApiBody['action'], recovered: Partial<AnalyzerDraft> = {}): Partial<AnalyzerDraft> {
    const current = { ...draftRef.current, ...recovered };
    const patch: Partial<AnalyzerDraft> = { receipt, step: analyzerStepAfterReceipt(current, receipt, action) };
    if (receipt.state === 'open' || receipt.state === 'failed') patch.analysis = null;
    const pristineFinding = current.final.job_section_id === undefined && current.final.room_id === undefined && current.final.room_label === undefined && !current.final.title && !current.final.description && !current.cleaner_disagrees && !current.cleaner_note;
    if (analysis) {
      const initializeFinding = !current.analysis && current.receipt?.state !== 'failed' && pristineFinding;
      patch.analysis = analysis;
      patch.final = {
        ...current.final,
        ...(current.final.job_section_id === undefined && current.final.room_id === undefined && current.final.room_label === undefined ? roomFields(current) : {}),
        title: initializeFinding ? current.final.title || (analysis.condition || analysis.summary).slice(0, 120) : current.final.title,
        description: initializeFinding ? current.final.description || current.note || analysis.visible_condition : current.final.description,
        urgency: initializeFinding ? analysis.suggested_urgency ?? issueUrgency(analysis.urgency) : current.final.urgency,
      };
    } else if (receipt.state === 'failed' && current.receipt?.state !== 'failed' && pristineFinding) patch.final = { ...current.final, description: current.note };
    return patch;
  }
  async function loadReceipts() {
    try { const result = await client().call<'receipts'>({ action: 'receipts', job_id: client().jobId }); if (mounted.current) setReceipts(result.receipts); }
    catch (error) { if (mounted.current) setNotice(`${gateway ? 'Gateway' : 'Local'} receipt list could not be refreshed: ${messageOf(error)}. Your open draft is kept.`); }
  }
  async function refreshIssues(): Promise<OpenIssue[] | null> {
    setIssuesReady(false); setIssuesError('');
    try {
      const result = await client().call<'open_issues'>({ action: 'open_issues', job_id: client().jobId });
      if (!mounted.current) return null;
      setIssues(result.issues); setIssuesReady(true);
      const selected = draftRef.current.attach_to_issue_id;
      if (selected && !result.issues.some(issue => issue.issue_id === selected)) {
        edit({ attach_to_issue_id: null }); setDuplicateChoice(false);
        setNotice('The selected issue is no longer open. Choose another issue or “This is a new problem”.');
      }
      return result.issues;
    } catch (error) { if (mounted.current) { setIssuesError(messageOf(error)); setProblem(apiProblem(error)); } return null; }
  }
  function fulfilled(body: ApiBody | null, receipt: Receipt) {
    if (receipt.state === 'submitted' || receipt.state === 'discarded' || receipt.state === 'revoked') return true;
    if (!body) return receipt.state !== 'analyzing';
    switch (body.action) {
      case 'start': return true;
      case 'analyze': return receipt.state === 'analyzed' || receipt.state === 'failed';
      case 'add_media': return receipt.media.some(item => item.capture_id === body.capture_id);
      case 'remove_media': return !receipt.media.some(item => item.capture_id === body.capture_id);
      case 'submit': return false;
      case 'discard': return false;
      default: return true;
    }
  }
  async function checkStatus(pending = draftRef.current.pending_action): Promise<Receipt | null> {
    const id = draftRef.current.request_id;
    if (!id) return null;
    requestMissing.current = false;
    try {
      const result = await client().call<'status'>({ action: 'status', request_id: id });
      if (!mounted.current) return result.receipt;
      const done = fulfilled(pending, result.receipt);
      replaceMedia(old => reconcileRemovedAnalyzerMedia(old, pending, result.receipt));
      const local = await reconcileReceiptRows(result.receipt, pending);
      const pendingSnapshot = { ...draftRef.current, pending_action: pending ? structuredClone(pending) : null };
      for (const item of local ?? []) if (item.previous_capture_id) rekeyPendingCapture(pendingSnapshot, id, item.previous_capture_id, item.capture_id);
      // Pending analyze locks these fields. Ordinary status must never replace later local edits.
      const recoveringAnalyze = pending?.action === 'analyze' && done && ['analyzed', 'failed'].includes(result.receipt.state);
      const recoveringContext = reconstructLocalContext.current;
      const recovered: Partial<AnalyzerDraft> = (recoveringAnalyze || recoveringContext) && result.draft ? {
        job_section_id: result.draft.job_section_id ?? '', room_id: result.draft.room_id ?? '',
        room_label: result.draft.room_label ?? '', note: result.draft.note ?? '',
      } : {};
      if (recoveringContext && result.final) {
        recovered.final = result.final;
        if (typeof result.final.cleaner_disagrees === 'boolean') recovered.cleaner_disagrees = result.final.cleaner_disagrees;
        if (typeof result.final.cleaner_note === 'string') recovered.cleaner_note = result.final.cleaner_note;
      }
      const saved = await commit({ ...recovered, ...absorb(result.receipt, result.analysis, pending?.action, recovered), pending_action: done ? null : pendingSnapshot.pending_action, recovery_required: !done || result.receipt.state === 'analyzing' });
      if (saved && (recoveringAnalyze || recoveringContext)) { reconstructLocalContext.current = false; setRoomReady(validRoom()); }
      if (result.receipt.state === 'submitted') { await loadReceipts(); setNotice(production ? 'The RoyalSTR gateway submission receipt was recovered. No second issue was created. This is not a management acknowledgment.' : sandbox ? 'The sandbox gateway submission receipt was recovered. No second issue was created.' : 'The saved local submission was recovered. No second issue was created.'); }
      else if (result.receipt.state === 'analyzing') setNotice('Still in progress. Automatic checking has stopped. Wait, then use Check status; this request ID stays the same.');
      else if (result.receipt.analysis_current === false && result.receipt.state === 'analyzed') setNotice('The files changed after this assessment. It is out of date and cannot be submitted. Edit evidence or analyze again with this same request. Your corrections are kept.');
      else if (!done) setNotice(`Status checked: ${result.receipt.state}. Use Retry saved action to repeat ${pending?.action ?? 'the action'} with the same request ID.`);
      return result.receipt;
    } catch (error) {
      if (error instanceof AnalyzerApiError && error.body.error.code === 'REQUEST_NOT_FOUND') { requestMissing.current = true; await loadReceipts(); }
      if (error instanceof AnalyzerApiError && ['SERVER', 'IN_PROGRESS'].includes(error.body.error.code)) {
        setRetryAt(Date.now() + Math.max(1, error.body.error.retry_after_seconds ?? 2) * 1000); setNow(Date.now());
      }
      if (mounted.current) setProblem(apiProblem(error));
      return null;
    }
  }
  async function waitOnce(seconds: number) {
    const delay = Math.max(1, seconds);
    setRetryAt(Date.now() + delay * 1000); setNow(Date.now());
    if (delay > 180) { setNotice(`The ${gateway ? 'gateway' : 'demo'} requested a longer wait. Automatic checking has stopped; use Check status after the displayed wait.`); return false; }
    await new Promise<void>(resolve => { waitResolve.current = resolve; waitRef.current = setTimeout(resolve, delay * 1000); });
    waitRef.current = null; waitResolve.current = null;
    if (!mounted.current) return false;
    setRetryAt(0);
    return true;
  }
  async function sendMutation(body: ApiBody): Promise<boolean> {
    if (storageFailure.current) { setNotice('Retry device saving before running another action.'); return false; }
    if (!await commit({ pending_action: body, recovery_required: false })) return false;
    try {
      const result = await client().call(body);
      if (!mounted.current) return false;
      const patch: Partial<AnalyzerDraft> = { pending_action: null, recovery_required: false };
      if ('receipt' in result) {
        replaceMedia(old => reconcileRemovedAnalyzerMedia(old, body, result.receipt));
        await reconcileReceiptRows(result.receipt, body);
        Object.assign(patch, absorb(result.receipt, 'analysis' in result ? result.analysis : undefined, body.action));
      }
      if ('issues' in result) { setIssues(result.issues); setIssuesReady(true); }
      if ('open_issues' in result) { setIssues(result.open_issues); setIssuesReady(true); }
      if (body.action === 'start') patch.step = 'capture';
      const saved = await commit(patch);
      if (body.action === 'submit') await loadReceipts();
      if (saved) setProblem(null);
      return saved;
    } catch (error) {
      if (!mounted.current) return false;
      setProblem(apiProblem(error));
      const apiError = error instanceof AnalyzerApiError ? error.body.error : null;
      await commit({ recovery_required: true, ...(apiError?.receipt ? absorb(apiError.receipt, undefined, body.action) : {}) });
      if (storageFailure.current) return false;
      if (apiError && ['IN_PROGRESS', 'SERVER'].includes(apiError.code) && !await waitOnce(apiError.retry_after_seconds ?? 2)) return false;
      // A lost response never creates a new UUID or repeats a mutation before this read.
      const recovered = await checkStatus(body);
      if (recovered?.state === 'submitted' || (recovered && fulfilled(body, recovered))) {
        if (apiError?.code !== 'AI_UNAVAILABLE') setProblem(null);
        return !storageFailure.current;
      }
      if (apiError && recovered && !['IN_PROGRESS', 'SERVER'].includes(apiError.code)) {
        // Deterministic rejections are safe to correct after consulting status.
        await commit({ pending_action: null, recovery_required: false });
        if (apiError.code === 'ISSUE_NOT_OPEN') { edit({ attach_to_issue_id: null }); setDuplicateChoice(false); await refreshIssues(); }
        if (apiError.code === 'AI_UNAVAILABLE') setNotice(production ? 'Your note and originals are kept. Retry RoyalSTR analysis with this same request; a second failure opens manual review without an AI assessment.' : sandbox ? 'Your note and originals are kept. Retry the sandbox assessment with this same request; a second failure opens manual review.' : 'Your note and originals are kept. Try the sample once more with this same request; a second failure opens manual review.');
      }
      return false;
    }
  }
  async function reconcileReceiptRows(receipt: Receipt, action: ApiBody | null) {
    const removedCaptureId = action?.action === 'remove_media' && !receipt.media.some(item => item.capture_id === action.capture_id) ? action.capture_id : confirmedRemoval.current;
    let local: LocalMedia[] | undefined;
    if (client().reconcileReceiptMedia) {
      try { local = await client().reconcileReceiptMedia!(receipt, removedCaptureId); }
      catch (error) { holdStorage(error); throw error; }
    }
    await restoreMedia(receipt.request_id, local, receipt, removedCaptureId);
    return local;
  }
  async function restoreMedia(requestId: string, reconciled?: LocalMedia[], receipt?: Receipt, removedCaptureId?: string) {
    let local: LocalMedia[];
    try { local = reconciled ?? await client().listLocalMedia(requestId); }
    catch (error) {
      // The durable start candidate can exist before the mock request itself does.
      if (error instanceof AnalyzerApiError && error.body.error.code === 'REQUEST_NOT_FOUND') return;
      throw error;
    }
    const previous = mediaRef.current;
    const items: MediaItem[] = [];
    for (const item of local) {
      if (item.capture_id === removedCaptureId && !receipt?.media.some(value => value.capture_id === removedCaptureId)) continue;
      const existing = previous.find(value => value.media?.capture_id === item.capture_id || (item.previous_capture_id && value.media?.capture_id === item.previous_capture_id));
      try {
        const blob = existing?.blob ?? existing?.file ?? await client().readLocalBlob(item.capture_id);
        items.push({ ...existing, key: existing?.key ?? item.capture_id, kind: item.kind, media: item, blob: blob ?? undefined, remoteOnly: false, working: existing?.working ?? false, error: blob ? (item.status === 'error' ? item.error || 'This attachment needs retrying.' : '') : 'The original could not be read from this device. Retry reading or remove this attachment.' });
      } catch (error) { items.push({ ...existing, key: existing?.key ?? item.capture_id, kind: item.kind, media: item, error: messageOf(error), working: false }); }
    }
    // The receipt can contain a registered capture whose original was never saved here.
    // This descriptor is not a File or Blob and never claims a readable preview.
    for (const capture of receipt?.media ?? []) if (!items.some(item => item.media?.capture_id === capture.capture_id)) {
      items.push({ key: capture.capture_id, kind: capture.kind, remoteOnly: true, working: false,
        media: { capture_id: capture.capture_id, request_id: requestId, kind: capture.kind, name: `Saved ${capture.kind}`, content_type: '', size_bytes: 0, device_time: '', status: 'registered', error: '' },
        error: 'This file is registered on the receipt, but its original is unavailable on this device. No preview can be recovered here.',
      });
    }
    const memoryOnly = previous.filter(item => !item.media);
    if (mounted.current) replaceMedia([...items, ...memoryOnly]);
  }
  async function retrySubmittedPreview(item: MediaItem) {
    if (!item.media || draftRef.current.receipt?.state !== 'submitted') return;
    await work('Reading saved original preview…', async () => {
      patchMedia(item.key, { working: true });
      try {
        const blob = await client().readLocalBlob(item.media!.capture_id);
        if (!blob) throw new Error('The original preview is unavailable on this device. The saved receipt is unchanged and you can return to cleaning.');
        patchMedia(item.key, { blob, working: false, error: '' });
      } catch (error) { patchMedia(item.key, { working: false, error: messageOf(error) }); }
    });
  }
  async function refreshContext() {
    setProblem(null);
    try { const value = await client().call<'context'>({ action: 'context', job_id: client().jobId }); if (mounted.current) setContext(value); }
    catch (error) { if (mounted.current) { setContext(null); setProblem(apiProblem(error)); } }
    await loadReceipts();
  }
  async function initialize() {
    const sequence = ++bootSequence.current;
    setBootError('');
    try {
      clientRef.current ??= getLocalAnalyzerClient();
      if (client().mode === 'local-simulation') client().setScenario(scenario);
      const loaded = await client().loadDraft();
      if (!mounted.current || sequence !== bootSequence.current) return;
      if (loaded && (loaded.version !== 2 || loaded.mode !== client().mode || loaded.job_id !== client().jobId || loaded.cleaner_id !== client().cleanerId)) throw new Error('The saved analyzer draft belongs to another mode, job or cleaner. It was not loaded or overwritten.');
      const next = loaded ?? draftFor(client());
      replaceDraft(next); lastCommitted.current = loaded; wireRevision.current = next.revision;
      editVersion.current = 0; savedRevision.current = 0;
      reconstructLocalContext.current = Boolean(next.request_id && !next.job_section_id && !next.room_id && !next.room_label && !next.note && !next.analysis && !next.final.title && !next.final.description && !next.cleaner_note && !next.cleaner_disagrees && next.final.job_section_id === undefined && next.final.room_id === undefined && next.final.room_label === undefined);
      setRoomReady(Boolean(next.job_section_id || next.room_id || next.room_label.trim())); setDuplicateChoice(Boolean(next.attach_to_issue_id));
      if (next.request_id) await restoreMedia(next.request_id);
      if (!mounted.current || sequence !== bootSequence.current) return;
      readyRef.current = true;
      storageFailure.current = ''; setStorageError('');
      await refreshContext();
      if (next.request_id) await checkStatus(next.pending_action);
      if (mounted.current && sequence === bootSequence.current) setReady(true);
    } catch (error) { if (mounted.current && sequence === bootSequence.current) { if (production && error instanceof AnalyzerApiError) setProblem(apiProblem(error)); setBootError(`${messageOf(error)} ${production && error instanceof AnalyzerApiError ? 'Follow the RoyalSTR gateway guidance below; this request will not switch to Practice.' : 'Enable device storage and retry.'} No replacement draft or successful save has been invented.`); setReady(false); readyRef.current = false; } }
  }

  useEffect(() => {
    mounted.current = true;
    void initialize();
    return () => {
      mounted.current = false; bootSequence.current += 1;
      microphoneGeneration.current += 1;
      if (waitRef.current) clearTimeout(waitRef.current);
      waitResolve.current?.();
      const recorder = recorderRef.current;
      if (recorder) { recorder.ondataavailable = null; recorder.onstop = null; recorder.onerror = null; if (recorder.state !== 'inactive') recorder.stop(); }
      streamRef.current?.getTracks().forEach(track => track.stop());
    };
    // This isolated screen restores once; changing demo scenarios must not reset a draft.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    registerNavigationGuard?.(Object.assign(() => guardRef.current(), { hasUnsavedChanges: () => !!navigationReason() }));
    const unload = (event: BeforeUnloadEvent) => { if (navigationReason()) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', unload);
    return () => { window.removeEventListener('beforeunload', unload); registerNavigationGuard?.(null); };
  }, [registerNavigationGuard]);
  useEffect(() => { if (ready && draft.step === 'review') void refreshIssues(); }, [ready, draft.step]);
  useEffect(() => {
    if (!retryAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [retryAt]);

  async function confirmHome() {
    await work(production ? 'Opening RoyalSTR finding…' : sandbox ? 'Opening sandbox finding…' : 'Opening local finding…', async () => {
      if (!context || storageFailure.current) return;
      const id = draftRef.current.request_id ?? crypto.randomUUID();
      if (!await commit({ request_id: id, home_confirmed: true })) return;
      if (draftRef.current.pending_action) { await checkStatus(); return; }
      await sendMutation({ action: 'start', job_id: client().jobId, request_id: id });
    });
  }
  function validLocation(value: LocationFields) {
    if (value.job_section_id) {
      const section = context?.sections?.find(item => item.job_section_id === value.job_section_id);
      return Boolean(section && (!value.room_id || section.rooms.some(room => room.id === value.room_id)));
    }
    return Boolean(value.room_id ? context?.rooms.some(room => room.id === value.room_id) : value.room_label?.trim() && value.room_label.trim().length <= roomLabelLimit);
  }
  function validRoom() { return validLocation(draftRef.current); }
  function roomFields(value: LocationFields = draftRef.current): LocationFields {
    if (value.job_section_id) {
      const section = context?.sections?.find(item => item.job_section_id === value.job_section_id);
      // One mapped room is resolved by the server; only an explicit multi-room choice is sent.
      return { job_section_id: value.job_section_id, ...(section && section.rooms.length > 1 && value.room_id ? { room_id: value.room_id } : {}) };
    }
    return value.room_id ? { job_section_id: null, room_id: value.room_id, room_label: null } : { job_section_id: null, room_id: null, room_label: value.room_label?.trim() ?? '' };
  }
  function finalLocation(): LocationFields {
    const final = draftRef.current.final;
    return final.job_section_id === undefined && final.room_id === undefined && final.room_label === undefined ? draftRef.current : final;
  }
  function sectionClearNeedsAnalysis() {
    // ca_submit coalesces null with the analyzed section. Only analyze can clear it.
    return Boolean(draftRef.current.job_section_id && !finalLocation().job_section_id);
  }
  function finalRoomFields() {
    const final = draftRef.current.final;
    if (final.job_section_id === undefined && final.room_id === undefined && final.room_label === undefined) return roomFields();
    return roomFields(final);
  }
  function locationName(value: LocationFields) {
    const section = context?.sections?.find(item => item.job_section_id === value.job_section_id);
    if (section) return (section.rooms.length === 1 ? section.rooms[0].name : section.rooms.find(room => room.id === value.room_id)?.name) ?? section.title;
    return context?.rooms.find(room => room.id === value.room_id)?.name ?? value.room_label?.trim() ?? '';
  }
  function locationControls(review: boolean) {
    const value = review ? finalLocation() : draftRef.current;
    const sections = context?.sections ?? [];
    const section = sections.find(item => item.job_section_id === value.job_section_id);
    const other = !value.job_section_id && Boolean(value.room_id || value.room_label);
    const disabled = locked || blocked || !context;
    function changeLocation(next: LocationFields) {
      if (review) edit({ final: { ...draftRef.current.final, ...next } });
      else edit({ job_section_id: next.job_section_id ?? '', room_id: next.room_id ?? '', room_label: next.room_label ?? '' });
    }
    return <>
      {sections.length > 0 && <label className="ap-field">Cleaning section<select value={value.job_section_id || (other ? 'other' : '')} disabled={disabled} onChange={event => {
        const selected = event.target.value;
        changeLocation({ job_section_id: selected === 'other' ? null : selected || null, room_id: null, room_label: selected === 'other' ? ' ' : null });
      }}><option value="">Choose a cleaning section</option>{sections.map(item => <option key={item.job_section_id} value={item.job_section_id}>{item.title}</option>)}<option value="other" disabled={review && Boolean(draftRef.current.job_section_id)}>Other location · without checklist</option></select></label>}
      {review && draftRef.current.job_section_id && <p className="ap-small">Removing a section requires Capture → change location → analyze again, if another attempt is available. Your other corrections stay unchanged.</p>}
      {section && (section.rooms.length > 1 ? <label className="ap-field">Physical room <span className="ap-optional">(optional)</span><select value={value.room_id ?? ''} disabled={disabled} onChange={event => changeLocation({ job_section_id: section.job_section_id, room_id: event.target.value || null, room_label: null })}><option value="">Use section title · {section.title}</option>{section.rooms.map(room => <option key={room.id} value={room.id}>{room.name}{room.floor ? ` · ${room.floor}` : ''}</option>)}</select><small>Choose only a room mapped to this section, or keep the section title.</small></label> : <p className="ap-small">{section.rooms.length === 1 ? `Physical room: ${section.rooms[0].name} · resolved from this section.` : `Location: ${section.title} · no physical room is mapped.`}</p>)}
      {(!sections.length || other) && <>
        <label className="ap-field">Room<select value={value.room_id || (value.room_label ? 'other' : '')} disabled={disabled} onChange={event => {
          const selected = event.target.value;
          changeLocation({ job_section_id: null, room_id: selected === 'other' ? null : selected || null, room_label: selected === 'other' ? value.room_label || ' ' : null });
        }}><option value="">Choose a room</option>{context?.rooms.map(room => <option key={room.id} value={room.id}>{room.name}{room.floor ? ` · ${room.floor}` : ''}</option>)}<option value="other">Other · type a location</option></select></label>
        {!value.room_id && Boolean(value.room_label) && <label className="ap-field">Other location<input value={value.room_label?.trimStart() ?? ''} maxLength={roomLabelLimit} placeholder="e.g. Hallway beside laundry" disabled={disabled} onChange={event => changeLocation({ job_section_id: null, room_id: null, room_label: event.target.value || ' ' })} />{review && <small>{value.room_label?.trim().length ?? 0}/{roomLabelLimit}</small>}</label>}
      </>}
    </>;
  }
  function mediaFailure(item: MediaItem, error: unknown) { patchMedia(item.key, { working: false, error: messageOf(error) }); }
  async function saveMediaItem(original: MediaItem, kind: MediaKind) {
    let item = mediaRef.current.find(value => value.key === original.key) ?? original;
    if (item.invalid) return;
    if (item.remoteOnly) { setNotice('The receipt confirms this file, but no original is saved on this device. Remove this attachment and choose the actual original again; no replacement file or preview is invented.'); return; }
    patchMedia(item.key, { working: true, error: '' });
    try {
      const pending = draftRef.current.pending_action;
      if (pending) {
        const status = await checkStatus(pending);
        if (!status || status.state === 'analyzing') throw new Error('Check status successfully before retrying this original.');
        item = mediaRef.current.find(value => value.key === original.key) ?? item;
        const remaining = draftRef.current.pending_action;
        if (remaining && !(remaining.action === 'add_media' && remaining.capture_id === item.media?.capture_id)) throw new Error('Resolve the other saved action before retrying this original.');
      }
      item = mediaRef.current.find(value => value.key === original.key) ?? item;
      const requestId = draftRef.current.request_id;
      if (!requestId || storageFailure.current || !await persist(draftRef.current)) throw new Error('Retry saving the draft before adding this original. The selected file is kept in memory.');
      let metadata = item.media;
      if (!metadata) {
        if (!item.file) throw new Error('Choose the original file again.');
        try { metadata = await client().storeMedia(requestId, item.file, kind); }
        catch (error) {
          if (error instanceof AnalyzerApiError) setProblem(apiProblem(error));
          else if (!gateway || (error instanceof Error && error.name === 'LocalPersistenceError')) holdStorage(error);
          throw error;
        }
        patchMedia(item.key, { media: metadata });
      }
      if (!item.blob) {
        const blob = item.file ?? await client().readLocalBlob(metadata.capture_id);
        if (!blob) throw new Error('Original file is missing on this device. Remove this attachment and choose the original again.');
        patchMedia(item.key, { blob });
      }
      const registered = draftRef.current.receipt?.media.some(value => value.capture_id === metadata!.capture_id);
      if (!registered) {
        if (gateway && kind === 'photo' && !['image/jpeg', 'image/png', 'image/webp'].includes(metadata.content_type.toLowerCase())) throw new Error('This photo could not be converted to an accepted upload format. HEIC is not uploaded. The original is kept; choose JPEG, PNG or WebP, or retry conversion in a supported browser.');
        const body: ApiBody = { action: 'add_media', request_id: requestId, capture_id: metadata.capture_id, kind: metadata.kind, content_type: metadata.content_type, size_bytes: metadata.size_bytes, device_time: metadata.device_time };
        if (!await commit({ pending_action: body })) throw new Error('Device save failed. The original remains available for retry.');
        try {
          await client().stageUpload(requestId, metadata.capture_id);
          if (gateway) {
            const prepared = (await client().listLocalMedia(requestId)).find(value => value.capture_id === metadata!.capture_id);
            if (!prepared) throw new Error('The saved original metadata could not be recovered. Retry device saving before registering.');
            metadata = prepared;
            patchMedia(item.key, { media: metadata });
            body.content_type = metadata.content_type;
            body.size_bytes = metadata.size_bytes;
          }
        }
        catch (error) {
          if (gateway) {
            try {
              const saved = (await client().listLocalMedia(requestId)).find(value => value.capture_id === metadata!.capture_id);
              if (saved) { metadata = saved; patchMedia(item.key, { media: saved }); }
            } catch (readError) { holdStorage(readError); throw readError; }
          }
          const apiError = error instanceof AnalyzerApiError ? error.body.error : null;
          if (apiError && ['SERVER', 'IN_PROGRESS'].includes(apiError.code) && !await waitOnce(apiError.retry_after_seconds ?? 2)) throw error;
          const checked = await checkStatus(body);
          if (apiError && checked && checked.state !== 'analyzing' && !['SERVER', 'IN_PROGRESS'].includes(apiError.code)) await commit({ pending_action: null, recovery_required: false });
          if (error instanceof Error && error.name === 'LocalPersistenceError') holdStorage(error);
          setProblem(apiProblem(error)); throw error;
        }
        if (!await sendMutation(body)) throw new Error(`The original is saved on this device, but the file was not registered in the ${production ? 'RoyalSTR gateway' : sandbox ? 'integration sandbox' : 'local demo'}. Check status, then retry this file.`);
      }
      const updated: LocalMedia = { ...metadata, status: 'registered', error: '' };
      try { await client().updateLocalMedia(updated); }
      catch (error) { holdStorage(error); throw error; }
      patchMedia(item.key, { media: updated, working: false, error: '' });
      setProblem(null);
    } catch (error) {
      const metadata = mediaRef.current.find(value => value.key === item.key)?.media;
      if (metadata && !storageFailure.current && ['open', 'analyzed'].includes(draftRef.current.receipt?.state ?? '')) {
        const failed: LocalMedia = { ...metadata, status: 'error', error: messageOf(error).slice(0, 1000) };
        try { await client().updateLocalMedia(failed); patchMedia(item.key, { media: failed }); }
        catch (writeError) { if (!(writeError instanceof AnalyzerApiError)) holdStorage(writeError); }
      }
      mediaFailure(item, error);
    }
  }
  async function selectFiles(kind: MediaKind, selected: File[]) {
    if (!selected.length) return;
    if (busyRef.current || recordingRef.current || draftRef.current.pending_action) { setNotice('Finish or recover the current action before choosing another original file.'); return; }
    await work('Saving original files…', async () => {
      const limits = context?.limits;
      let visuals = mediaRef.current.filter(item => item.kind !== 'voice').length;
      let voices = mediaRef.current.length - visuals;
      const additions: MediaItem[] = selected.map(file => {
        const type = fileType(file, kind);
        const allowed = kind === 'photo' ? ['image/jpeg', 'image/png', 'image/heic', 'image/heif', 'image/webp'] : kind === 'video' ? ['video/mp4', 'video/quicktime'] : ['audio/webm', 'audio/mp4', 'audio/m4a', 'audio/x-m4a'];
        const videoLimit = (gateway ? 50 : 60) * 1024 * 1024;
        const max = kind === 'photo' ? Math.min(limits?.photo_bytes ?? 15 * 1024 * 1024, 15 * 1024 * 1024) : kind === 'video' ? Math.min(limits?.video_bytes ?? videoLimit, videoLimit) : Math.min(limits?.voice_bytes ?? 10 * 1024 * 1024, 10 * 1024 * 1024);
        const overCount = kind === 'voice' ? ++voices > Math.min(limits?.voice_count ?? 1, 1) : ++visuals > Math.min(limits?.visual_count ?? 6, 6);
        const error = !allowed.includes(type) ? 'Unsupported format. Remove this file and choose a listed format.' : file.size === 0 ? 'This original is empty. Remove it and choose another file.' : file.size > max ? `File exceeds ${max.toLocaleString()} bytes. Remove it and choose a smaller original.` : overCount ? 'Keep at most 6 photos/videos and 1 voice file. Remove this extra file.' : '';
        // Missing MIME metadata is filled without changing a byte of the original content.
        const original = file.type ? file : new File([file], file.name, { type, lastModified: file.lastModified });
        return { key: crypto.randomUUID(), kind, file: original, blob: original, working: false, error, invalid: Boolean(error) };
      });
      replaceMedia([...mediaRef.current, ...additions]);
      for (const item of additions) if (!item.invalid) await saveMediaItem(item, kind);
    });
  }
  async function removeMedia(item: MediaItem) {
    if (!window.confirm(`Remove “${item.media?.name ?? item.file?.name ?? 'this original'}” from this ${production ? 'RoyalSTR' : sandbox ? 'sandbox' : 'local'} finding and device storage? This cannot be undone.`)) return;
    await work(production ? 'Removing RoyalSTR attachment and local original…' : sandbox ? 'Removing sandbox attachment and local original…' : 'Removing local original…', async () => {
      patchMedia(item.key, { working: true });
      confirmedRemoval.current = item.media?.capture_id;
      try {
        if (item.media) {
          const pending = draftRef.current.pending_action;
          if (pending) {
            const checked = await checkStatus(pending);
            const samePendingAdd = pending.action === 'add_media' && pending.capture_id === item.media.capture_id;
            if (!checked || checked.state === 'analyzing' || (draftRef.current.pending_action && !samePendingAdd)) { patchMedia(item.key, { working: false }); return; }
          }
          const registered = draftRef.current.receipt?.media.some(value => value.capture_id === item.media!.capture_id);
          const terminalRequest = ['discarded', 'revoked'].includes(draftRef.current.receipt?.state ?? '');
          if (registered && !terminalRequest) {
            if (draftRef.current.pending_action) { await checkStatus(); if (draftRef.current.pending_action) { patchMedia(item.key, { working: false }); return; } }
            const removed = await sendMutation({ action: 'remove_media', request_id: draftRef.current.request_id!, capture_id: item.media.capture_id });
            if (!removed && draftRef.current.receipt?.media.some(value => value.capture_id === item.media!.capture_id)) { patchMedia(item.key, { working: false }); return; }
          }
          if (!item.remoteOnly) try { await client().removeLocalMedia(item.media.capture_id); } catch (error) { holdStorage(error); throw error; }
        }
        replaceMedia(old => old.filter(value => value.key !== item.key));
        if (draftRef.current.pending_action?.action === 'add_media' && draftRef.current.pending_action.capture_id === item.media?.capture_id) await commit({ pending_action: null, recovery_required: false });
      } catch (error) { mediaFailure(item, error); }
      finally { confirmedRemoval.current = undefined; }
    });
  }
  const fileHandler = useRef(selectFiles); fileHandler.current = selectFiles;
  async function startRecording() {
    if (busyRef.current || recordingRef.current || mediaRef.current.some(item => item.kind === 'voice')) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { setRecordingError('Microphone recording is not supported here. Choose an existing voice file instead.'); return; }
    const generation = ++microphoneGeneration.current;
    recordingRef.current = true; setRecording(true); setMicrophonePending(true); setRecordingError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      if (!mounted.current || generation !== microphoneGeneration.current) { stream.getTracks().forEach(track => track.stop()); return; }
      setMicrophonePending(false);
      streamRef.current = stream;
      const mimeType = ['audio/webm', 'audio/mp4'].find(type => MediaRecorder.isTypeSupported(type));
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = recorder;
      const chunks: Blob[] = [];
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); if (chunks.reduce((total, chunk) => total + chunk.size, 0) > Math.min(context?.limits.voice_bytes ?? 10 * 1024 * 1024, 10 * 1024 * 1024) && recorder.state !== 'inactive') recorder.stop(); };
      recorder.onerror = () => { setRecordingError('Recording was interrupted. Stop and try again, or choose a voice file.'); if (recorder.state !== 'inactive') recorder.stop(); stream.getTracks().forEach(track => track.stop()); };
      recorder.onstop = () => {
        stream.getTracks().forEach(track => track.stop()); streamRef.current = null; recorderRef.current = null;
        recordingRef.current = false;
        if (!mounted.current) return;
        setRecording(false);
        const type = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunks, { type });
        if (blob.size) void fileHandler.current('voice', [new File([blob], `voice-${new Date().toISOString().replace(/[:.]/g, '-')}.${type.includes('mp4') ? 'm4a' : 'webm'}`, { type })]);
        else setRecordingError('No audio was captured. Try again or choose an existing voice file.');
      };
      recorder.start(500);
    } catch (error) {
      if (generation !== microphoneGeneration.current) return;
      streamRef.current?.getTracks().forEach(track => track.stop()); streamRef.current = null; recorderRef.current = null;
      recordingRef.current = false;
      if (mounted.current) { setRecording(false); setMicrophonePending(false); setRecordingError(`Microphone access was not available: ${messageOf(error)}. Choose an existing voice file below; no permission is required for that.`); }
    }
  }
  function stopRecording() {
    const recorder = recorderRef.current;
    if (!recorder) { microphoneGeneration.current += 1; recordingRef.current = false; setRecording(false); setMicrophonePending(false); }
    else if (recorder.state !== 'inactive') recorder.stop();
    streamRef.current?.getTracks().forEach(track => track.stop());
  }
  async function analyze() {
    await work(production ? 'Preparing RoyalSTR analysis…' : sandbox ? 'Preparing sandbox assessment…' : 'Preparing sample assessment…', async () => {
      if (!validRoom()) { setRoomReady(false); setNotice('Choose a cleaning section, a verified room, or an Other location first.'); return; }
      if (storageFailure.current || mediaRef.current.some(item => item.error || item.working || item.media?.status !== 'registered')) { setNotice('Retry device saving and every pending original, or remove failed files, before analyzing.'); return; }
      if (!hasRegisteredVisual()) { setNotice(production ? 'Add at least one registered photo or video to analyze. Notes and voice are optional context; for words only, return to cleaning and use Report Issue.' : 'Add at least one registered photo or video to analyze. Notes and voice are optional context; words only problems belong in Report Issue. Return to cleaning for Report Issue; the current cleaning workflow is practice and native production writes are disabled.'); return; }
      if (draftRef.current.pending_action) { await checkStatus(); return; }
      const voice = mediaRef.current.find(item => item.media?.kind === 'voice');
      const candidate: Extract<ApiBody, { action: 'analyze' }> = { action: 'analyze', request_id: draftRef.current.request_id!, job_id: client().jobId, ...roomFields(), note: draftRef.current.note.trim(), voice_capture_id: voice?.media?.capture_id ?? null };
      // Conversion/frame preparation finishes before the exact retry candidate is saved.
      // A retry sends that saved candidate unchanged, never another frame extraction.
      const prepared = client().prepareAnalyze ? await client().prepareAnalyze!(candidate) : candidate;
      await sendMutation(prepared);
    });
  }
  async function submit() {
    await work(production ? 'Submitting RoyalSTR finding…' : sandbox ? 'Submitting sandbox finding…' : 'Saving local demo finding…', async () => {
      if (storageFailure.current || !await persist(draftRef.current)) return;
      if (draftRef.current.pending_action) { await checkStatus(); return; }
      if (draftRef.current.receipt?.state === 'analyzed' && draftRef.current.receipt.analysis_current === false) { setNotice('This assessment is out of date because the files changed. Analyze again before submitting; your corrections are kept.'); return; }
      if (gateway && draftRef.current.receipt?.state === 'analyzed' && !draftRef.current.analysis) { setNotice('The assessment has not been recovered. Check status before submitting; your final input is kept.'); return; }
      if (sectionClearNeedsAnalysis()) { setNotice('Submitting cannot remove the analyzed cleaning section. Return to Capture, choose the new location and analyze again if another attempt is available. Your other corrections are kept.'); return; }
      const descriptionRequired = !gateway || draftRef.current.receipt?.state === 'failed';
      if (!validLocation(finalLocation()) || !draftRef.current.final.title.trim() || (descriptionRequired && !draftRef.current.final.description.trim())) { setNotice(descriptionRequired ? 'Choose a valid location and enter both a title and description.' : 'Choose a valid location and enter a title.'); return; }
      if (draftRef.current.cleaner_note.length > cleanerNoteLimit) { setNotice(`Keep the correction / additional note within ${cleanerNoteLimit} characters.`); return; }
      if (!duplicateChoice) { setNotice('Choose “Add to this issue” or “This is a new problem” first.'); return; }
      const selected = draftRef.current.attach_to_issue_id;
      const currentIssues = await refreshIssues();
      if (!currentIssues || (selected && !currentIssues.some(issue => issue.issue_id === selected))) return;
      if (storageFailure.current || mediaRef.current.some(item => item.error || item.working || item.media?.status !== 'registered')) { setNotice('Resolve failed or pending local originals before submitting.'); return; }
      const { job_section_id: _section, room_id: _room, room_label: _label, ...finding } = draftRef.current.final;
      await sendMutation({ action: 'submit', request_id: draftRef.current.request_id!, final: { ...finding, ...finalRoomFields(), title: draftRef.current.final.title.trim(), description: draftRef.current.final.description.trim() }, attach_to_issue_id: selected, cleaner_disagrees: draftRef.current.cleaner_disagrees, cleaner_note: draftRef.current.cleaner_note });
    });
  }
  async function retryPending() {
    await work(production ? 'Recovering saved RoyalSTR action…' : sandbox ? 'Recovering saved sandbox action…' : 'Recovering saved local action…', async () => {
      if (storageFailure.current) return;
      let pending = draftRef.current.pending_action;
      const status = await checkStatus(pending);
      pending = draftRef.current.pending_action;
      if (storageFailure.current || status?.state === 'submitted') return;
      if (status?.state === 'analyzing') {
        if (pending?.action === 'analyze' && Date.now() - Date.parse(status.updated_at) > 180_000) await sendMutation(pending);
        return;
      }
      if (!pending) return;
      if (!status) { if (pending.action === 'start' && requestMissing.current) await sendMutation(pending); return; }
      if (fulfilled(pending, status)) return;
      if (pending.action === 'add_media') {
        const original = mediaRef.current.find(item => item.media?.capture_id === pending.capture_id);
        if (!original) { setNotice('The original is not available. Reload the saved local files before retrying this attachment.'); return; }
        await saveMediaItem(original, original.kind);
      } else await sendMutation(pending);
    });
  }
  async function retrySaving() {
    await work('Retrying device save…', async () => {
      await saveQueue.current;
      if (await persist(draftRef.current, true)) setNotice('The current draft is now saved on this device. Retry any failed file separately.');
    });
  }
  async function discardUnsaved() {
    if (!lastCommitted.current || !window.confirm('Discard unsaved form edits and restore the last committed local draft? Selected original files are kept until you explicitly remove them.')) return;
    await work('Restoring last saved edits…', async () => {
      await saveQueue.current;
      const prior = lastCommitted.current!;
      const next = editWithoutSave(prior);
      if (await persist(next, true)) { setNotice('Last saved form restored. Pending or failed original files are still kept.'); if (next.pending_action) await checkStatus(next.pending_action); }
    });
  }
  async function openReceipt(receipt: Receipt) {
    if (!guardRef.current()) return;
    if (hasUnsubmittedAnalyzerDraft(draftRef.current)) { setNotice('Your unfinished finding is kept. Earlier receipt details cannot replace it. Return to cleaning and resume this finding when ready.'); return; }
    await work(production ? 'Opening RoyalSTR gateway receipt…' : sandbox ? 'Opening sandbox gateway receipt…' : 'Opening local receipt…', async () => {
      if (!await commit({ ...draftFor(client()), request_id: receipt.request_id, receipt, step: 'receipt', home_confirmed: true })) return;
      reconstructLocalContext.current = true;
      await restoreMedia(receipt.request_id); await checkStatus(null);
    });
  }
  async function startAnotherFinding() {
    if (!guardRef.current() || draftRef.current.receipt?.state !== 'submitted') return;
    await work(production ? 'Opening another RoyalSTR finding…' : sandbox ? 'Opening another sandbox finding…' : 'Opening another local finding…', async () => {
      // This is an explicit new finding, never a timeout/retry fallback.
      if (!await commit(draftFor(client()))) return;
      reconstructLocalContext.current = false;
      replaceMedia([]); setRoomReady(false); setDuplicateChoice(false); setIssuesReady(false); setProblem(null);
      await refreshContext();
    });
  }

  function hasRegisteredVisual() {
    return mediaRef.current.some(item => item.kind !== 'voice' && item.media?.status === 'registered' && draftRef.current.receipt?.media.some(capture => capture.capture_id === item.media!.capture_id && capture.kind !== 'voice'));
  }
  const locked = Boolean(busy || recording || storageError || !ready || draft.pending_action || draft.recovery_required);
  const blocked = Boolean(problem?.code && BLOCKING_CODES.includes(problem.code));
  const terminal = draft.receipt?.state === 'discarded' || draft.receipt?.state === 'revoked';
  const reviewRoom = finalRoomFields();
  const location = draft.step === 'review' || draft.step === 'receipt' ? reviewRoom : draft;
  const resolvedRoom = locationName(location);
  const receipt = draft.receipt;
  const remainingWait = Math.max(0, Math.ceil((retryAt - now) / 1000));
  const unsettledMedia = media.some(item => item.error || item.working || !item.media || item.media.status !== 'registered');
  const assessment = draft.analysis;
  // Fresh and twice-failed requests have no analysis at all, rather than a stale one.
  const staleAnalysis = receipt?.state === 'analyzed' && receipt.analysis_current === false;
  const canAnalyzeAgain = staleAnalysis || (receipt?.analysis_attempts ?? 0) < 2;
  const safetyNow = Array.isArray(assessment?.safety_now) ? assessment.safety_now : typeof assessment?.safety_now === 'string' ? [assessment.safety_now] : [];
  const descriptionRequired = !gateway || receipt?.state === 'failed';
  const currentStep = draft.step === 'home' ? 0 : draft.step === 'capture' ? 1 : draft.step === 'review' ? 2 : 3;

  return <div className="analyzer-preview">
    <header className="ap-header"><BrandWordmark /><span className="ap-header-tag"><ShieldCheckIcon size={16} />{production ? 'RoyalSTR Analyzer' : sandbox ? 'Integration sandbox' : 'Device only preview'}</span></header>
    <main className="ap-main">
      <button className="ap-back" type="button" onClick={returnToCleaning}><ArrowLeftIcon size={19} /> Return to cleaning</button>
      <div className="ap-disclosure"><InfoIcon size={23} /><div><strong>{production ? 'RoyalSTR Analyzer · real uploads and analysis.' : sandbox ? 'Integration sandbox. Nothing is sent to production management.' : 'Local demo. Nothing is sent to management.'}</strong><p>{production ? 'Uses your existing RoyalSTR cleaner session to upload evidence and request analysis for this job. Originals stay on this device. Submission is confirmed by a real gateway receipt, not a management delivery or acknowledgment.' : sandbox ? 'The real gateway and SQL rules run in the local test sandbox. Files upload only to that sandbox; originals stay on this device. Assessments use a fixed sample, not AI. No production upload or notification.' : 'Original files and sample findings stay on this device. No AI call, production upload, or notification.'}</p></div></div>
      <div className="ap-heading"><span className="ap-kicker">CLEANER ANALYZER / {production ? 'ROYALSTR' : sandbox ? 'INTEGRATION SANDBOX' : 'LOCAL PREVIEW'}</span><h1>{draft.step === 'home' ? 'Notice it. Capture it.' : draft.step === 'capture' ? roomReady ? 'Show what you found.' : 'Where is the problem?' : draft.step === 'review' ? 'Your eyes. Your final say.' : production ? 'Finding recorded.' : sandbox ? 'Finding recorded. In the sandbox.' : 'Finding saved. Locally.'}</h1><p>{draft.step === 'home' ? 'Keep the details together, then get back to your clean.' : draft.step === 'capture' ? 'A photo or short clip, with optional voice and notes for context.' : draft.step === 'review' ? production ? 'Review the RoyalSTR analysis, correct the details, and choose how to file it.' : sandbox ? 'Review the fixed sandbox sample, correct the details, and choose how to file it.' : 'Review the sample, correct the details, and choose how to file it.' : production ? 'This RoyalSTR gateway receipt confirms the recorded submission, not management delivery or acknowledgment.' : sandbox ? 'This gateway receipt confirms a submission to the local test database, not production management.' : 'This receipt confirms a simulated submission on this device only.'}</p></div>
      <ol className="ap-steps" aria-label="Finding progress">{['Home', 'Capture', 'Review', 'Receipt'].map((label, index) => <li key={label} className={index === currentStep ? 'ap-step-current' : index < currentStep ? 'ap-step-done' : ''} aria-current={index === currentStep ? 'step' : undefined}><span>{index < currentStep ? <CheckCircleIcon size={17} weight="fill" /> : index + 1}</span>{label}</li>)}</ol>
      {notice && <div className="ap-notice" role="status"><InfoIcon size={21} /><p>{notice}</p></div>}
      {busy && <div className="ap-working" role="status"><CircleNotchIcon className="ap-spin" size={20} />{busy}</div>}
      {bootError && <section className="ap-error" role="alert"><h2>{production && problem ? 'Analyzer could not be opened' : 'Device storage could not be opened'}</h2><p>{bootError}</p><button className="ap-button ap-secondary" type="button" disabled={Boolean(busy)} onClick={() => void work('Opening device storage…', initialize)}>Retry device storage</button><button className="ap-text" type="button" onClick={returnToCleaning}>Return without starting a draft</button></section>}
      {storageError && <section className="ap-error" role="alert"><h2>Not saved yet. Your changes are kept here</h2><p>{storageError}</p><div className="ap-actions"><button className="ap-button ap-primary" type="button" disabled={Boolean(busy || recording)} onClick={() => void retrySaving()}>Retry saving</button>{lastCommitted.current && <button className="ap-button ap-secondary" type="button" disabled={Boolean(busy || recording)} onClick={() => void discardUnsaved()}>Discard unsaved form edits</button>}</div></section>}
      {problem && <section className="ap-error" role="alert"><h2>{problem.title}</h2><p>{problem.message}</p><div className="ap-actions"><button className="ap-button ap-secondary" type="button" disabled={Boolean(busy || recording || storageError || remainingWait)} onClick={() => void work(production ? 'Checking RoyalSTR gateway…' : sandbox ? 'Checking sandbox gateway…' : 'Checking local demo…', async () => { await refreshContext(); if (draftRef.current.request_id) await checkStatus(); })}>Try again · check context & status</button>{problem.returnLabel && <button className="ap-text" type="button" onClick={returnToCleaning}>{problem.returnLabel}<ArrowRightIcon size={17} /></button>}</div></section>}
      {!ready && !bootError && <div className="ap-card ap-loading" role="status"><CircleNotchIcon className="ap-spin" size={25} /> Opening saved local draft…</div>}
      {ready && <>
        <div className="ap-home-strip"><span className="ap-icon"><HouseIcon size={23} /></span><div><strong>{context?.home.name ?? (gateway ? 'Home context unavailable' : 'Seton Social')}</strong><span>{context ? `Job ${context.job.date} · ${context.job.status.replaceAll('_', ' ')}` : production ? 'RoyalSTR context unavailable · no home is guessed' : sandbox ? 'Sandbox context unavailable · no home is guessed' : 'Fixed demo home · context unavailable'}</span></div><LockSimpleIcon size={19} aria-label="Home locked" /></div>
        {(draft.pending_action || draft.recovery_required || receipt?.state === 'analyzing') && <section className="ap-card ap-recovery"><h2>Recover this same request</h2><p>{draft.pending_action ? `Saved action: ${draft.pending_action.action}.` : 'The request needs a status check.'} No new request ID will be made.</p>{remainingWait > 0 && <p role="status">Wait {remainingWait} seconds before checking.</p>}<div className="ap-actions"><button className="ap-button ap-secondary" type="button" disabled={Boolean(busy || recording || storageError || remainingWait)} onClick={() => void work('Checking saved request…', async () => { await checkStatus(); })}>Check status</button>{draft.pending_action && <button className="ap-button ap-primary" type="button" disabled={Boolean(busy || recording || storageError || remainingWait)} onClick={() => void retryPending()}>Retry saved action</button>}</div></section>}
        {terminal && <section className="ap-error"><h2>This {production ? 'RoyalSTR' : sandbox ? 'sandbox' : 'local'} request is {receipt?.state}</h2><p>It cannot be submitted. Your saved details are retained; return to cleaning without changing any room completion or clock state.</p></section>}
        {staleAnalysis && !terminal && receipt?.state !== 'submitted' && <div className="ap-notice" role="status"><InfoIcon size={21} /><p>This assessment is out of date because the files changed. It cannot be submitted. Analyze again with this same request; your corrections are kept. Invalidated analyses do not count toward the two-analysis limit.</p></div>}
        {draft.step === 'home' && <section className="ap-card ap-home-card"><span className="ap-kicker">01 / CONFIRM YOUR HOME</span><h2>Right home. No guesswork.</h2><p>This Analyzer belongs to the current {production ? 'RoyalSTR' : sandbox ? 'sandbox' : 'demo'} job at <strong>{context?.home.name ?? (gateway ? 'the verified linked home' : 'Seton Social')}</strong>. The home is locked. You cannot select another property.</p><div className="ap-rule"><LockSimpleIcon size={20} /><span>{production ? 'Only issues and your RoyalSTR gateway receipts for this job appear here.' : sandbox ? 'Only issues and gateway receipts for this sandbox job appear here.' : 'Only issues from this job and this device’s receipts appear here.'}</span></div><button className="ap-button ap-primary" type="button" disabled={locked || blocked || !context} onClick={() => void confirmHome()}>{`Confirm ${context?.home.name ?? (gateway ? 'linked home' : 'Seton Social')}`}<ArrowRightIcon size={20} /></button></section>}
        {draft.step === 'capture' && !terminal && <>
          <section className="ap-card"><div className="ap-section-title"><span className="ap-kicker">01 / LOCATION CONTEXT</span>{roomReady && <button type="button" className="ap-text" disabled={locked} onClick={() => setRoomReady(false)}>Change location</button>}</div>{!roomReady ? <><h2>Choose a location</h2><p>{context?.sections?.length ? 'Choose the cleaning section first. Physical rooms use verified mappings only.' : 'Use a room from this home, or describe another location.'}</p>{locationControls(false)}<button type="button" className="ap-button ap-primary" disabled={locked || !validRoom()} onClick={() => setRoomReady(true)}>Continue to capture<ArrowRightIcon size={19} /></button></> : <div className="ap-room-summary"><CheckCircleIcon size={24} weight="fill" /><h2>{resolvedRoom}</h2></div>}</section>
          {roomReady && <><section className="ap-card"><span className="ap-kicker">02 / KEEP THE ORIGINALS</span><h2>Capture the detail</h2><p>{production ? 'Up to 6 photos/videos and 1 optional voice file. At least one photo or video is required to analyze. Evidence uploads to RoyalSTR with your cleaner session; originals stay on this device.' : sandbox ? 'Up to 6 photos/videos and 1 optional voice file. At least one photo or video is required to analyze. Files upload only to the local test sandbox; originals stay on this device.' : 'Up to 6 photos/videos and 1 optional voice file. At least one photo or video is required to analyze, including Practice. Files are never sent to production.'}</p><div className="ap-capture-grid"><label className={`ap-capture ${locked || blocked ? 'ap-control-disabled' : ''}`}><CameraIcon size={29} /><strong>Photo</strong><span>{gateway ? 'JPEG, PNG, WebP · 15 MB; HEIC converts to JPEG on device' : 'JPEG, PNG, HEIC, WebP · 15 MB'}</span><input type="file" accept="image/jpeg,image/png,image/heic,image/heif,image/webp,.jpg,.jpeg,.png,.heic,.heif,.webp" capture="environment" multiple disabled={locked || blocked} onChange={event => { const files = Array.from(event.target.files ?? []); event.target.value = ''; void selectFiles('photo', files); }} /></label><label className={`ap-capture ${locked || blocked ? 'ap-control-disabled' : ''}`}><VideoCameraIcon size={29} /><strong>Video</strong><span>MP4, QuickTime · {gateway ? 50 : 60} MB</span><input type="file" accept="video/mp4,video/quicktime,.mp4,.mov" capture="environment" multiple disabled={locked || blocked} onChange={event => { const files = Array.from(event.target.files ?? []); event.target.value = ''; void selectFiles('video', files); }} /></label></div><div className="ap-voice"><div><MicrophoneIcon size={22} /><strong>Add a voice note</strong></div><p>Microphone access is requested only when you press Record. WebM, MP4 or M4A · 10 MB.</p>{recording ? <button className="ap-button ap-recording" type="button" onClick={stopRecording}><StopCircleIcon size={23} weight="fill" />{microphonePending ? 'Cancel microphone request' : 'Stop recording & save'}</button> : <button className="ap-button ap-secondary" type="button" disabled={locked || blocked || media.some(item => item.kind === 'voice')} onClick={() => void startRecording()}><MicrophoneIcon size={21} />Record microphone</button>}<label className={`ap-file-choice ${locked || blocked ? 'ap-control-disabled' : ''}`}>Choose existing voice file<input type="file" accept="audio/webm,audio/mp4,audio/m4a,audio/x-m4a,.webm,.mp4,.m4a" disabled={locked || blocked} onChange={event => { const files = Array.from(event.target.files ?? []); event.target.value = ''; void selectFiles('voice', files); }} /></label>{recordingError && <p className="ap-inline-error" role="alert">{recordingError}</p>}</div><label className="ap-field"><span><NotePencilIcon size={18} />What did you notice?</span><textarea rows={5} maxLength={3000} value={draft.note} disabled={Boolean(busy || recording || draft.pending_action)} placeholder="Describe what you can see or hear. No need to diagnose it." onChange={event => edit({ note: event.target.value })} /><small>{draft.note.length}/3000 · Optional context · a registered photo or video is required</small></label></section></>}
        </>}
        {media.length > 0 && <section className="ap-card"><div className="ap-section-title"><h2>Original files <span className="ap-count">{media.length}</span></h2><span className="ap-small">On this device</span></div><div className="ap-media-list">{media.map(item => <article className="ap-media" key={item.key}><Preview item={item} /><div className="ap-media-meta"><strong>{item.media?.name ?? item.file?.name ?? 'Original file'}</strong><span className="ap-small">{item.remoteOnly ? 'Registered on receipt · original unavailable on this device' : <>{((item.media?.original_size_bytes ?? item.media?.size_bytes ?? item.file?.size ?? 0) / 1_000_000).toFixed(2)} MB{gateway && item.kind === 'photo' ? ` · original ${item.media?.original_content_type ?? item.file?.type ?? item.media?.content_type ?? 'type unavailable'}` : ''}{item.media?.device_time ? ` · ${formatTime(item.media.device_time)}` : ''}</>}</span>{gateway && item.media?.upload_prepared === false && <span className="ap-small">Upload preparation pending · original kept unchanged on this device.</span>}{gateway && item.kind === 'photo' && item.media && item.media.upload_prepared !== false && item.media.original_content_type && (item.media.original_content_type !== item.media.content_type || item.media.original_size_bytes !== item.media.size_bytes) && <span className="ap-small">{production ? 'RoyalSTR upload' : 'Sandbox upload'}: {item.media.content_type} · {(item.media.size_bytes / 1_000_000).toFixed(2)} MB. Original kept unchanged on this device.</span>}<span className={item.error ? 'ap-file-error' : 'ap-file-status'}>{item.working ? item.media ? production ? 'Original saved · uploading/registering with RoyalSTR…' : sandbox ? 'Original saved · uploading/registering in local test sandbox…' : 'Saved on this device · adding to local demo…' : 'Saving original on this device…' : item.error ? 'Not ready · retry or remove' : item.media?.status === 'registered' ? production ? 'Registered with RoyalSTR · original on device' : sandbox ? 'Registered in local test sandbox · original on device' : 'Added to local demo' : item.media ? 'Saved on this device' : 'Selected · not saved yet'}</span>{item.error && <p className="ap-inline-error">{item.error}</p>}{receipt?.state === 'submitted' && item.error && <button className="ap-text" type="button" disabled={Boolean(busy || recording || storageError)} onClick={() => void retrySubmittedPreview(item)}>Retry original preview</button>}{receipt?.state !== 'submitted' && <div className="ap-media-actions">{!terminal && !item.invalid && (!item.media || item.error || item.media.status !== 'registered') && <button className="ap-text" type="button" disabled={Boolean(busy || recording || storageError)} onClick={() => void work('Retrying original file…', async () => { await saveMediaItem(item, item.kind); })}>Retry original</button>}<button className="ap-text ap-danger-text" type="button" disabled={Boolean(busy || recording || storageError)} onClick={() => void removeMedia(item)}><TrashIcon size={18} />Remove</button></div>}</div></article>)}</div></section>}
        {draft.step === 'capture' && roomReady && !terminal && <section className="ap-next"><p><ShieldCheckIcon size={18} />Keep yourself safe. Don’t dismantle or repair anything to get a better photo.</p><button className="ap-button ap-primary" type="button" disabled={locked || blocked || unsettledMedia || !canAnalyzeAgain || !hasRegisteredVisual()} onClick={() => void analyze()}>{production ? 'Analyze with RoyalSTR' : sandbox ? 'Analyze · sandbox sample' : 'Analyze · sample only'}<ArrowRightIcon size={20} /></button><p className="ap-small">{production ? 'At least one registered photo or video is required. Notes and voice are optional context. For words only, return to cleaning and use Report Issue.' : 'At least one registered photo or video is required. Notes and voice are optional context. For words only, return to cleaning and use Report Issue. The current cleaning workflow is practice; native production writes are disabled.'}</p><p className="ap-small">{production ? 'Analysis comes from RoyalSTR; review it against what you actually see.' : sandbox ? 'A fixed sample from the sandbox gateway, not an AI diagnosis.' : 'A fixed fictional sample, not an AI diagnosis.'} {staleAnalysis ? 'Analyze again after the file change; the invalidated analysis is refunded.' : <>Attempt {Math.min((receipt?.analysis_attempts ?? 0) + 1, 2)} of 2.</>}</p>{receipt?.state === 'failed' && <button className="ap-button ap-secondary" type="button" onClick={() => edit({ step: 'review' })}>Continue with a manual finding</button>}</section>}
        {draft.step === 'review' && !terminal && <>
          {assessment ? <section className="ap-card ap-assessment"><div className="ap-sample-label"><InfoIcon size={18} />{production ? 'RoyalSTR analysis · review before submitting' : sandbox ? 'Fixed sandbox assessment · not generated by AI' : 'Sample assessment · not generated by AI'}</div><h2>{assessment.condition || assessment.summary}</h2>{gateway && assessment.condition && assessment.summary && <p>{assessment.summary}</p>}<p>{assessment.component} · {assessment.visible_condition}</p><p><strong>{production ? 'Analysis urgency:' : sandbox ? 'Sandbox sample urgency:' : 'Sample urgency:'}</strong> {assessment.urgency} · {assessment.urgency_reason}</p>{assessment.suggested_urgency && <p><strong>Suggested issue urgency:</strong> {URGENCIES[assessment.suggested_urgency]}</p>}{assessment.retake && <p><strong>For a clearer capture:</strong> {assessment.retake}</p>}<details open><summary>Safety & safe steps</summary>{safetyNow.length > 0 && <><h3>Safety now</h3><ul>{safetyNow.map((line, index) => <li key={index}>{line}</li>)}</ul></>}<h3>Safe steps</h3><ul>{assessment.cleaner_guidance.safe_steps.map((line, index) => <li key={index}>{line}</li>)}</ul><h3>Do not</h3><ul>{assessment.cleaner_guidance.do_not.map((line, index) => <li key={index}>{line}</li>)}</ul><p><strong>Guest readiness guidance:</strong> {{ yes: 'Ready', no: 'Not ready', unsure: 'Unsure' }[assessment.cleaner_guidance.guest_ready]} · guidance only, not management approval.</p></details><details><summary>Questions to check</summary>{assessment.questions.length ? <ul>{assessment.questions.map((line, index) => <li key={index}>{line}</li>)}</ul> : <p>No follow up questions in this {production ? 'analysis' : sandbox ? 'sandbox sample' : 'sample'}.</p>}</details></section> : <section className="ap-card"><div className="ap-sample-label">{production ? 'RoyalSTR Analyzer' : sandbox ? 'Integration sandbox' : 'Local demo'} · {receipt?.state === 'failed' ? 'manual review' : 'assessment recovery'}</div><h2>{production ? 'No assessment available' : 'No sample assessment available'}</h2><p>{receipt?.state === 'failed' ? production ? 'RoyalSTR analysis failed twice. Your notes and originals are kept. Write your own description for submission; no AI diagnosis or assessment record is claimed.' : sandbox ? 'The sandbox assessment service failed twice. Your notes and originals are kept. Write your own finding for sandbox manual review; no AI diagnosis or assessment record is claimed.' : 'The fictional service failed twice. Your notes and original files are kept. Write your own finding below; this can be submitted for simulated manual review, without claiming an AI diagnosis.' : 'The assessment has not been recovered. Your final input is kept unchanged. Check status before submitting; do not treat a missing response as a failed or final assessment.'}</p>{receipt?.state !== 'failed' && <button type="button" className="ap-button ap-secondary" disabled={Boolean(busy || recording || storageError || remainingWait)} onClick={() => void work('Recovering assessment…', async () => { await checkStatus(); })}>Check status · recover assessment</button>}</section>}
          <section className="ap-card"><span className="ap-kicker">03 / REVIEW OR CORRECT</span><h2>The cleaner’s finding</h2><p>Location: <strong>{resolvedRoom || 'Saved location'}</strong>. Your corrections stay separate from the original {production ? 'analysis' : sandbox ? 'sandbox sample' : 'sample'}.</p><fieldset className="ap-fieldset" disabled={Boolean(busy || recording || draft.pending_action || terminal)}>{locationControls(true)}<label className="ap-field">Title<input maxLength={120} value={draft.final.title} onChange={event => edit({ final: { ...draftRef.current.final, title: event.target.value } })} /><small>{draft.final.title.length}/120</small></label><label className="ap-field">Description<textarea rows={5} maxLength={3000} value={draft.final.description} onChange={event => edit({ final: { ...draftRef.current.final, description: event.target.value } })} /><small>{draft.final.description.length}/3000</small></label><div className="ap-field-pair"><label className="ap-field">Category<select value={draft.final.category} onChange={event => edit({ final: { ...draftRef.current.final, category: event.target.value as AnalyzerDraft['final']['category'] } })}>{Object.entries(CATEGORIES).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></label><label className="ap-field">Urgency<select value={draft.final.urgency} onChange={event => edit({ final: { ...draftRef.current.final, urgency: event.target.value as AnalyzerDraft['final']['urgency'] } })}>{Object.entries(URGENCIES).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></label></div><label className="ap-check"><input type="checkbox" checked={draft.cleaner_disagrees} onChange={event => edit({ cleaner_disagrees: event.target.checked })} /><span>I disagree with part of the {production ? 'analysis' : sandbox ? 'sandbox sample assessment' : 'sample assessment'}</span></label><label className="ap-field">Correction / additional note <span className="ap-optional">(optional)</span><textarea rows={3} maxLength={cleanerNoteLimit} value={draft.cleaner_note} placeholder="Explain a correction or add useful context." onChange={event => edit({ cleaner_note: event.target.value })} />{gateway && <small>{draft.cleaner_note.length}/{cleanerNoteLimit}</small>}</label></fieldset></section>
          <section className="ap-card"><div className="ap-section-title"><span className="ap-kicker">04 / AVOID A DUPLICATE</span><button type="button" className="ap-text" disabled={Boolean(busy || recording)} onClick={() => void work('Refreshing issues for this job…', async () => { await refreshIssues(); })}>Refresh issues</button></div><h2>Already reported on this clean?</h2><p>Open issues from Analyzer and Report Issue for this job. Nothing from another home or job.</p>{issuesError && <p className="ap-inline-error" role="alert">Could not revalidate issues: {issuesError}. Refresh before submitting.</p>}{!issuesReady && !issuesError && <p role="status">Checking current open issues…</p>}{issuesReady && !issues.length && <p>No open issues on this {production ? 'RoyalSTR' : sandbox ? 'sandbox' : 'demo'} job.</p>}<fieldset className="ap-fieldset" disabled={locked || !issuesReady}>{[...issues].sort((a, b) => Number(b.room === resolvedRoom) - Number(a.room === resolvedRoom)).map(issue => <label className={`ap-issue ${draft.attach_to_issue_id === issue.issue_id && duplicateChoice ? 'ap-issue-selected' : ''}`} key={issue.issue_id}><input type="radio" name="analyzer-issue" checked={draft.attach_to_issue_id === issue.issue_id && duplicateChoice} onChange={() => { setDuplicateChoice(true); edit({ attach_to_issue_id: issue.issue_id }); }} /><span><strong>{issue.title}</strong><span>{issue.room} · {CATEGORIES[issue.category]} · {URGENCIES[issue.urgency]}</span><small>{issue.from === 'report' ? 'Report Issue' : 'Analyzer'} · {formatTime(issue.created_at)}</small><b>Add to this issue</b></span></label>)}<label className={`ap-issue ${duplicateChoice && !draft.attach_to_issue_id ? 'ap-issue-selected' : ''}`}><input type="radio" name="analyzer-issue" checked={duplicateChoice && !draft.attach_to_issue_id} onChange={() => { setDuplicateChoice(true); edit({ attach_to_issue_id: null }); }} /><span><strong>This is a new problem</strong><span>{production ? 'Create one new issue for this RoyalSTR job, not a second copy of an existing one.' : sandbox ? 'Create one new issue in the local sandbox database, not a second copy of an existing one.' : 'Create one new simulated issue, not a second copy of an existing one.'}</span></span></label></fieldset></section>
          <section className="ap-next"><button type="button" className="ap-button ap-primary" disabled={locked || blocked || unsettledMedia || !issuesReady || !duplicateChoice || !draft.final.title.trim() || (descriptionRequired && !draft.final.description.trim()) || !validLocation(finalLocation()) || sectionClearNeedsAnalysis() || draft.cleaner_note.length > cleanerNoteLimit || staleAnalysis || (gateway && receipt?.state === 'analyzed' && !assessment) || !['analyzed', 'failed'].includes(receipt?.state ?? '')} onClick={() => void submit()}>{production ? 'Submit finding' : sandbox ? 'Submit sandbox finding' : 'Save local demo finding'}<CheckCircleIcon size={21} /></button><p className="ap-small">{production ? 'Submits to RoyalSTR and returns a real gateway receipt. A receipt confirms the recorded outcome, not management delivery or acknowledgment. Device draft saving is separate.' : sandbox ? 'Writes a durable gateway receipt and records in the local sandbox database. Nothing is sent to production management. This is separate from saving your device draft.' : 'Nothing is sent to management. No notification is triggered.'}</p>{receipt?.state === 'analyzed' && canAnalyzeAgain && <button className="ap-text" type="button" disabled={locked} onClick={() => { edit({ step: 'capture' }); setRoomReady(true); }}>{gateway ? 'Edit evidence / analyze again' : 'Edit evidence / try sample again'}</button>}</section>
        </>}
        {draft.step === 'receipt' && receipt && <section className="ap-card ap-receipt"><span className="ap-receipt-icon"><CheckCircleIcon size={43} weight="fill" /></span><div className="ap-sample-label">{production ? 'ROYALSTR GATEWAY RECEIPT' : sandbox ? 'GATEWAY RECEIPT · LOCAL SANDBOX SQL' : 'SIMULATED SUBMISSION · DEVICE ONLY'}</div><h2>{receipt.attached_to_existing ? production ? 'Added to the existing issue.' : sandbox ? 'Added to the existing sandbox issue.' : 'Added to the existing local issue.' : production ? 'One new issue recorded.' : sandbox ? 'One new sandbox issue recorded.' : 'One new local issue recorded.'}</h2><p>{production ? 'This receipt comes from the RoyalSTR gateway and confirms the recorded submission. It does not confirm management delivery or acknowledgment.' : sandbox ? 'This durable receipt comes from the real gateway and local sandbox database. It is not an acknowledgment from production management.' : 'This is not a management acknowledgment.'} {storageError || saving ? gateway ? 'The gateway outcome is recorded; the device draft is not saved yet. Wait for a successful device save before leaving.' : 'Receipt is in memory; wait for a successful device save before leaving.' : gateway ? 'A separate copy of the draft and receipt is saved on this device.' : 'Durable receipt saved on this device.'}</p><dl><div><dt>State</dt><dd>{receipt.state}</dd></div><div><dt>Attached to existing</dt><dd>{receipt.attached_to_existing ? 'Yes' : 'No'}</dd></div><div><dt>Submitted at ({production ? 'RoyalSTR gateway' : sandbox ? 'sandbox gateway' : 'local demo'})</dt><dd><time dateTime={receipt.submitted_at ?? undefined}>{formatTime(receipt.submitted_at)}</time></dd></div><div><dt>Request ID · {production ? 'RoyalSTR' : sandbox ? 'sandbox' : 'simulated'}</dt><dd>{receipt.request_id}</dd></div><div><dt>Assessment ID · {production ? 'RoyalSTR' : sandbox ? 'sandbox' : 'simulated'}</dt><dd>{receipt.assessment_id ?? 'None'}</dd></div><div><dt>Issue ID · {production ? 'RoyalSTR' : sandbox ? 'sandbox' : 'simulated'}</dt><dd>{receipt.issue_id ?? 'None'}</dd></div><div><dt>Originals attached</dt><dd>{receipt.media.length}</dd></div></dl><button className="ap-button ap-primary" type="button" onClick={returnToCleaning}>Return to cleaning<ArrowRightIcon size={20} /></button><p className="ap-small">Returning does not mark rooms done, clock you out, or reset your clean.</p><button className="ap-button ap-secondary ap-new-finding" type="button" disabled={Boolean(busy || recording || storageError)} onClick={() => void startAnotherFinding()}>{production ? 'Start another finding' : sandbox ? 'Start another sandbox finding' : 'Start another local demo finding'}</button></section>}
        {receipts.filter(item => item.state === 'submitted').length > 0 && <details className="ap-card ap-receipt-history"><summary>{production ? 'RoyalSTR gateway receipts' : sandbox ? 'Sandbox gateway receipts' : 'Saved local demo receipts'} ({receipts.filter(item => item.state === 'submitted').length})</summary><p>{production ? 'These are your recorded RoyalSTR gateway outcomes for this job, not management delivery or acknowledgments. Device draft saving is separate.' : sandbox ? 'These IDs and outcomes are read from the local sandbox gateway and SQL records, not production management. Device draft saving is separate.' : 'These are simulated IDs from this device, not production records.'}</p>{hasUnsubmittedAnalyzerDraft(draft) && <p>Your unfinished finding is kept. Past receipt details cannot replace it.</p>}{receipts.filter(item => item.state === 'submitted').map(item => <button className="ap-history-item" key={item.request_id} type="button" disabled={Boolean(busy || recording || storageError || hasUnsubmittedAnalyzerDraft(draft))} onClick={() => void openReceipt(item)}><span><strong>{item.attached_to_existing ? 'Added to existing issue' : production ? 'New issue' : sandbox ? 'New sandbox issue' : 'New local issue'}</strong><time dateTime={item.submitted_at ?? undefined}>{formatTime(item.submitted_at)}</time><code>{item.request_id}</code></span><ArrowRightIcon size={19} /></button>)}</details>}
      </>}
      {!gateway && <details className="ap-scenarios"><summary>Demo scenarios <span>Fictional errors only</span></summary><p>These controls simulate local responses. They do not describe production status or contact a live service. Changing scenarios never resets your request or original files.</p><label className="ap-field">Fictional scenario<select value={scenario} disabled={Boolean(busy || recording)} onChange={event => { const value = event.target.value as DemoScenario; setScenario(value); clientRef.current?.setScenario(value); setNotice('Fictional scenario changed. Use Try again to recheck context or retry this same request.'); }}>{SCENARIOS.map(value => <option key={value} value={value}>{value}</option>)}</select></label><button className="ap-button ap-secondary" type="button" disabled={Boolean(busy || recording || storageError || remainingWait)} onClick={() => void work('Retrying local demo context…', async () => { if (!readyRef.current) await initialize(); else { await refreshContext(); if (draftRef.current.request_id) await checkStatus(); } })}>Try again · same local draft</button></details>}
      {ready && <div className="ap-save-status" role="status">{storageError ? <><WarningCircleIcon size={17} />Not saved · retry required</> : saving ? <><CircleNotchIcon className="ap-spin" size={17} />Saving on this device…</> : draft.saved_at ? <><CheckCircleIcon size={17} />Saved on this device · <time dateTime={draft.saved_at}>{formatTime(draft.saved_at)}</time></> : <>No draft started yet</>}</div>}
      <footer className="ap-footer"><LockSimpleIcon size={16} /><span>{production ? 'RoyalSTR Analyzer · real uploads and analysis.' : sandbox ? 'Integration sandbox. Nothing is sent to production management.' : 'Local demo. Nothing is sent to management.'}</span></footer>
    </main>
  </div>;
}
