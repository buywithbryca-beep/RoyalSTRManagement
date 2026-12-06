import { useEffect, useRef, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ManagerJob } from './model';
import {
  NATIVE_ISSUE_STATUSES, NativeReportActionError, nativeReceiptEvidenceAvailable,
  nativeReceiptTotal, nativeReportApprovalBlocked, nativeReportConfirmation,
  prepareNativeReportAction, saveNativeReportAction,
} from './nativeReportActions.ts';
import type { NativeIssueStatus, NativeReportDecision, NativeReportKind, PreparedNativeReport } from './nativeReportActions';

export interface NativeReportActionsProps {
  /** Pass ONLY the existing real-admin authenticated client, never an internal capability. */
  client: SupabaseClient;
  job: ManagerJob;
  /** Existing ManagerCleanDetail originalsDisplayed, not merely a successful media request. */
  evidenceReady: boolean;
  onSaved: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}
/** Add alongside the existing issues/receipts report. Never replaces its evidence renderer. */
export function NativeReportActions(props: NativeReportActionsProps) {
  return <ReportActionsForJob key={props.job.id} {...props} />;
}
function ReportActionsForJob({ client, job, evidenceReady, onSaved, onDirtyChange }: NativeReportActionsProps) {
  const [prepared, setPrepared] = useState<PreparedNativeReport | null>(null);
  const [target, setTarget] = useState<{ kind: NativeReportKind; id: string } | null>(null);
  const [decision, setDecision] = useState<NativeReportDecision>('in_progress');
  const [receiptAcknowledged, setReceiptAcknowledged] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [needsReconciliation, setNeedsReconciliation] = useState(false);
  const [reconciliationRead, setReconciliationRead] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [online, setOnline] = useState(navigator.onLine);
  const [authChanged, setAuthChanged] = useState(false);
  const mounted = useRef(true);
  const operation = useRef<AbortController | null>(null);
  const serial = useRef(0);
  const savingRef = useRef(false);
  const onSavedRef = useRef(onSaved);
  onSavedRef.current = onSaved;
  const dirty = !!target || saving || needsReconciliation;
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  useEffect(() => { onDirtyChange?.(dirty); }, [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);
  useEffect(() => {
    mounted.current = true;
    const connection = () => setOnline(navigator.onLine);
    const unload = (event: BeforeUnloadEvent) => { if (dirtyRef.current || savingRef.current) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('online', connection); window.addEventListener('offline', connection); window.addEventListener('beforeunload', unload);
    const { data } = client.auth.onAuthStateChange((event) => {
      if (event === 'INITIAL_SESSION') return;
      operation.current?.abort(); ++serial.current;
      if (mounted.current) {
        setAuthChanged(true); setLoading(false); setPrepared(null); setReceiptAcknowledged(false);
        if (savingRef.current) { setNeedsReconciliation(true); setBlocked(true); }
        setError('The OPS authentication state changed. Reopen the admin workspace and read the current record before another action. No automatic retry runs.');
      }
    });
    return () => {
      mounted.current = false; ++serial.current; operation.current?.abort(); data.subscription.unsubscribe();
      window.removeEventListener('online', connection); window.removeEventListener('offline', connection); window.removeEventListener('beforeunload', unload);
    };
  }, [client]);
  useEffect(() => { if (!evidenceReady) setReceiptAcknowledged(false); }, [evidenceReady]);

  const unavailable = !online || loading || saving || authChanged;
  const purchaseReady = !!prepared && nativeReceiptEvidenceAvailable(job, prepared, evidenceReady);
  const internalPurchase = nativeReportApprovalBlocked(job) || prepared?.approvalBlocked === true;
  async function read(kind: NativeReportKind, id: string, reconcile = false) {
    if (unavailable || savingRef.current || (needsReconciliation && !reconcile)) return;
    if (!reconcile && target && !window.confirm('Close the current unsaved report review and open this record? No status change will be sent.')) return;
    operation.current?.abort();
    const controller = new AbortController(), request = ++serial.current;
    operation.current = controller;
    setLoading(true); setTarget({ kind, id }); setPrepared(null); setError(''); setNotice(''); setReceiptAcknowledged(false); setReconciliationRead(false);
    try {
      const current = await prepareNativeReportAction(client, job, kind, id, controller.signal);
      if (!mounted.current || request !== serial.current || controller.signal.aborted) return;
      setPrepared(current);
      setDecision(current.kind === 'issue' ? current.row.status === 'open' ? 'in_progress' : 'open' : 'rejected');
      if (reconcile) setReconciliationRead(true);
      else setBlocked(false);
    } catch (cause) {
      if (mounted.current && request === serial.current) setError(cause instanceof NativeReportActionError ? cause.message : 'The current native record could not be read. Reconnect and reopen it. No review was sent.');
    } finally { if (mounted.current && request === serial.current) setLoading(false); }
  }
  async function save() {
    if (unavailable || savingRef.current || blocked || needsReconciliation || !prepared || (prepared.kind === 'purchase' && decision === 'approved' && (internalPurchase || !purchaseReady || !receiptAcknowledged))) return;
    if (!window.confirm(nativeReportConfirmation(prepared, decision))) return;
    if (!navigator.onLine) { setError('Reconnect before saving. No status change was sent.'); return; }
    savingRef.current = true; setSaving(true); setError(''); setNotice('');
    const controller = new AbortController(); operation.current = controller;
    try {
      await saveNativeReportAction(client, job, prepared, decision, { evidenceReady, receiptAcknowledged }, controller.signal);
      if (!mounted.current) return;
      setNotice(prepared.kind === 'issue' ? `OPS confirmed issue ${prepared.row.id}: ${prepared.row.status} → ${decision}. Evidence is retained. This status is not independent proof of repair or notification delivery.` : `OPS confirmed receipt ${prepared.row.id}, ${nativeReceiptTotal(prepared.row)}: submitted → ${decision}. ${decision === 'approved' ? 'This adds the total to native approved supply-run payables.' : 'No payable approval was created.'} No money was transferred or marked paid; no stock was adjusted.`);
      setPrepared(null); setTarget(null); setReceiptAcknowledged(false); setBlocked(false);
      // A report refresh failure must never be presented as a failed write/retry invitation.
      try { onSavedRef.current(); } catch { setError('The review was confirmed, but the report refresh could not start. Refresh the report; do not repeat this decision.'); }
    } catch (cause) {
      if (!mounted.current) return;
      const known = cause instanceof NativeReportActionError;
      const uncertain = !known || cause.code === 'uncertain';
      setError(known ? cause.message : 'The save outcome is uncertain. Read and reconcile the current server record before another action. No automatic retry was sent.');
      setBlocked(true); setNeedsReconciliation(uncertain); setReconciliationRead(false); setReceiptAcknowledged(false);
    } finally { savingRef.current = false; if (mounted.current) setSaving(false); }
  }
  function close() {
    if (savingRef.current || saving || needsReconciliation) return;
    operation.current?.abort(); ++serial.current;
    setTarget(null); setPrepared(null); setReceiptAcknowledged(false); setLoading(false); setBlocked(false); setError('');
  }
  const editablePurchase = prepared?.kind === 'purchase' && prepared.row.status === 'submitted' && prepared.row.paid_at === null;
  const canSave = !!prepared && !unavailable && !blocked && !needsReconciliation && (prepared.kind === 'issue' ? decision !== prepared.row.status : editablePurchase && (decision === 'rejected' || decision === 'approved' && !internalPurchase && purchaseReady && receiptAcknowledged));
  return <section className="rc-review-card rc-native-report-actions" aria-label="Native issue and receipt actions">
    <h2>Issue status and receipt review</h2>
    <p className="rc-review-muted">Existing OPS administrator actions for this job only. Stored evidence stays in the report above. Receipt totals are not per-unit prices; CAD is a display convention, not a stored currency field. Approval creates a native approved payable—not a payment or money transfer. No stock adjustment or file deletion occurs.</p>
    {nativeReportApprovalBlocked(job) && <p className="rc-review-warning">Internal/test receipts remain nonpayable. Approval and reopening rejected expenses are unavailable.</p>}
    {!!job.issues.length && <details><summary>Change an issue status</summary>{job.issues.map(issue => <div className="rc-review-item" key={issue.id}>
      <p><strong>{issue.location || 'Location not recorded'} · {issue.category}</strong> · {issue.nativeStatus || 'Status not recorded'}</p>
      <p>{issue.note || 'No issue note recorded.'}</p>
      <button type="button" className="rc-review-button" disabled={unavailable || needsReconciliation} onClick={() => void read('issue', issue.id)}>Review issue {issue.id}</button>
    </div>)}</details>}
    {!!job.purchases.length && <details><summary>Review a submitted receipt</summary>{job.purchases.map(purchase => <div className="rc-review-item" key={purchase.id}>
      <p><strong>{purchase.description || 'Store not recorded'}</strong> · {purchase.nativeStatus || 'Status not recorded'}</p>
      <button type="button" className="rc-review-button" disabled={unavailable || needsReconciliation} onClick={() => void read('purchase', purchase.id)}>Read receipt review status {purchase.id}</button>
    </div>)}</details>}
    {!job.issues.length && !job.purchases.length && <p>No issues or receipts are linked to this report.</p>}
    {loading && <p role="status">Reading the selected native record and verifying administrator access…</p>}
    {target && <div className="rc-review-item">
      <div className="rc-review-heading"><h3>{target.kind === 'issue' ? 'Selected issue' : 'Selected receipt'} · {target.id}</h3><button type="button" className="rc-review-button" disabled={saving || needsReconciliation} onClick={close}>Close review</button></div>
      {prepared && <>
        <p>Current server status: <strong>{prepared.row.status}</strong> · Job {prepared.row.job_id} · Property {prepared.row.property_id}</p>
        {prepared.kind === 'issue' ? <>
          <p><strong>{prepared.row.section_label || 'Location not recorded'} · {prepared.row.category}</strong> · {prepared.row.urgency}</p>
          <p className="rc-review-notes">{prepared.row.notes || 'No issue note recorded.'}</p>
          <p className="rc-review-muted">Resolved at: {prepared.row.resolved_at || 'Not recorded'} · Resolved by: {prepared.row.resolved_by || 'Not recorded'}</p>
          <label>New native issue status <select aria-label="New native issue status" value={decision} disabled={unavailable || blocked || needsReconciliation} onChange={event => setDecision(event.target.value as NativeIssueStatus)}>{NATIVE_ISSUE_STATUSES.map(status => <option key={status} value={status} disabled={status === prepared.row.status}>{status.replaceAll('_', ' ')}</option>)}</select></label>
          <p className="rc-review-muted">Resolving records the current admin and time. Reopening or marking in progress clears the native resolution fields. No issue note or photo is replaced.</p>
        </> : <>
          <p><strong>{prepared.row.store || 'Store not recorded'} · {nativeReceiptTotal(prepared.row)}</strong> · actual stored receipt total</p>
          <p>{prepared.row.note || 'No receipt note recorded.'}</p>
          <p className="rc-review-muted">Reviewed at: {prepared.row.reviewed_at || 'Not recorded'} · Reviewed by: {prepared.row.reviewed_by || 'Not recorded'} · Paid at: {prepared.row.paid_at || 'Not recorded'}</p>
          {!editablePurchase ? <p className="rc-review-muted">Only an unpaid submitted receipt can be reviewed. Approved, rejected and paid records are not reopened here.</p> : <>
            {internalPurchase && <p className="rc-review-warning">This is an internal/test or native seed job. Reject only; it must not become an approved payable.</p>}
            <label>Receipt decision <select aria-label="Receipt decision" value={decision} disabled={unavailable || blocked || needsReconciliation} onChange={event => { setDecision(event.target.value as 'approved' | 'rejected'); setReceiptAcknowledged(false); }}><option value="rejected">Reject submitted receipt</option><option value="approved" disabled={internalPurchase || !purchaseReady}>Approve submitted receipt</option></select></label>
            {!purchaseReady && <p className="rc-review-warning">Approval is unavailable until the actual stored item photo and receipt both load and display in this report and the displayed total matches. Missing, invalid or unread historical files are not treated as reviewed. Use the existing report's stored-file retry; if the total changed, refresh the report.</p>}
            {decision === 'approved' && <label><input type="checkbox" checked={receiptAcknowledged} disabled={unavailable || !purchaseReady || internalPurchase || blocked || needsReconciliation} onChange={event => setReceiptAcknowledged(event.target.checked)} /> I read the actual stored item photo and receipt above and checked the total of {nativeReceiptTotal(prepared.row)}. Approval adds an existing payable but does not pay it.</label>}
          </>}
        </>}
        {!needsReconciliation && <p><button type="button" className="rc-review-button rc-review-primary" disabled={!canSave} onClick={() => void save()}>{saving ? 'Verifying native review…' : prepared.kind === 'issue' ? 'Confirm named issue status change' : 'Confirm named receipt review'}</button></p>}
      </>}
      {blocked && !needsReconciliation && <button type="button" className="rc-review-button" disabled={unavailable} onClick={() => void read(target.kind, target.id)}>Reopen current server record—no retry</button>}
      {needsReconciliation && <div className="rc-review-warning" role="alert"><p>The previous outcome needs reconciliation. Read the actual current record before another decision. No automatic retry or queued save exists.</p><button type="button" className="rc-review-button" disabled={unavailable} onClick={() => void read(target.kind, target.id, true)}>Read current server record—do not retry</button>{reconciliationRead && prepared && <button type="button" className="rc-review-button" disabled={unavailable} onClick={() => { if (window.confirm('I read and reconciled the current native status and review fields shown here. Do not retry the prior action automatically.')) { setNeedsReconciliation(false); setBlocked(false); setError(''); setPrepared(null); setTarget(null); } }}>I reconciled the actual current record</button>}</div>}
    </div>}
    {!online && <p className="rc-review-warning">Native issue and receipt actions are unavailable offline.</p>}
    {error && <p className="rc-review-warning" role="alert">{error}</p>}
    {notice && <p className="rc-review-notice" role="status">{notice}</p>}
  </section>;
}
