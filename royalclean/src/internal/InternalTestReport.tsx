import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createNativeCleanerApi, type NativeSnapshot } from '../cleaner/nativeCleanerApi';
import { InternalHttpError, type InternalSession, type InternalTransport } from './internalClient';

export type InternalGuard = (() => boolean) & { hasUnsavedChanges?: () => boolean };
type Props = { sdk: SupabaseClient; session: InternalSession; transport: InternalTransport; registerNavigationGuard?: (guard: InternalGuard | null) => void; refreshVersion: number };
type ReportJob = { id: string; updated_at: string; status: string; special_instructions: string | null };
type AnalyzerReport = { id: string; job_id: string; state: string; note: string | null; room_label: string | null; submitted_at: string | null; analyzed_at: string | null; analysis_model: string | null; cleaner_view: unknown; final: unknown };
type AnalyzerMedia = { capture_id: string; request_id: string; storage_path: string; kind: string; content_type: string; size_bytes: number };
type AnalyzerRecords = { analyzer_reports: AnalyzerReport[]; analyzer_media: AnalyzerMedia[]; assessments: unknown[] };
const text = (error: unknown) => error instanceof Error ? error.message : 'The current internal test record could not be confirmed.';
const label = (value: string) => value.replaceAll('_', ' ');
function StoredFile({ sdk, bucket, path, title }: { sdk: SupabaseClient; bucket: 'job-photos' | 'receipts' | 'rs-media'; path: string; title: string }) {
  const [opened, setOpened] = useState(false), [version, setVersion] = useState(0), [url, setUrl] = useState(''), [mime, setMime] = useState(''), [error, setError] = useState('');
  useEffect(() => {
    if (!opened) return;
    let alive = true, objectUrl = '';
    setError(''); setUrl('');
    void sdk.storage.from(bucket).download(path).then(result => {
      if (result.error || !result.data) throw new Error(result.error?.message ?? 'The stored private file is unavailable.');
      if (!alive) return;
      objectUrl = URL.createObjectURL(result.data); setUrl(objectUrl); setMime(result.data.type);
    }).catch(failure => { if (alive) setError(text(failure)); });
    return () => { alive = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [sdk, bucket, path, opened, version]);
  return <figure className="internal-stored-file"><button type="button" className="secondary-button" onClick={() => setOpened(value => !value)}>{opened ? 'Hide' : 'View stored'} {title}</button>{opened && <>{error ? <p role="alert">{error}<button type="button" className="text-button" onClick={() => setVersion(value => value + 1)}>Retry reading file</button></p> : !url ? <p role="status">Reading private stored media…</p> : mime.startsWith('video/') ? <video controls playsInline src={url} /> : mime.startsWith('image/') ? <img src={url} alt={title} onError={() => setError('This browser cannot display the actual stored image. No replacement preview is shown.')} /> : <a href={url} download>Download stored file</a>}</>}</figure>;
}
/** Limited to this server-authorized test job. No administrator identity or global manager UI. */
export default function InternalTestReport({ sdk, session, transport, registerNavigationGuard, refreshVersion }: Props) {
  const api = useMemo(() => createNativeCleanerApi({ client: sdk, jobId: session.job_id, cleanerId: session.cleaner_id, propertyId: session.property_id, internalTesting: true }), [sdk, session]);
  const [snapshot, setSnapshot] = useState<NativeSnapshot | null>(null), [job, setJob] = useState<ReportJob | null>(null), [loading, setLoading] = useState(true), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [analyzerRecords, setAnalyzerRecords] = useState<AnalyzerRecords | null>(null);
  const [note, setNote] = useState(''), [busy, setBusy] = useState(false), [uncertain, setUncertain] = useState(false), [refresh, setRefresh] = useState(0);
  const stateRef = useRef({ note: '', busy: false, uncertain: false });
  stateRef.current = { note, busy, uncertain };
  const probe = useCallback(() => !!stateRef.current.note.trim() || stateRef.current.busy || stateRef.current.uncertain, []);
  useEffect(() => {
    const guard = Object.assign(() => {
      if (stateRef.current.busy) { setError('Wait for the current test quality review to finish.'); return false; }
      if (stateRef.current.uncertain) { setError('Refresh the actual report and reconcile the uncertain review before leaving. Your note is retained.'); return false; }
      return !stateRef.current.note.trim() || window.confirm('This test quality note has not been sent. Leave this view? Changing sessions or leaving the portal will discard this unsent note; recorded reports and originals are unchanged.');
    }, { hasUnsavedChanges: probe });
    registerNavigationGuard?.(guard);
    return () => registerNavigationGuard?.(null);
  }, [registerNavigationGuard, probe]);
  useEffect(() => {
    let alive = true;
    setLoading(true); setError('');
    void Promise.all([
      api.read(),
      sdk.from('jobs').select('id,updated_at,status,special_instructions').eq('id', session.job_id).limit(1).maybeSingle(),
      transport.request<{ data: AnalyzerRecords | null; error: { message: string } | null }>('report', { job_id: session.job_id }, session.token),
    ]).then(([actual, current, reports]) => {
      if (current.error || !current.data || current.data.id !== session.job_id || typeof current.data.updated_at !== 'string') throw new Error(current.error?.message ?? 'The actual current job revision was not returned. QC is unavailable until it can be read.');
      if (reports.error || !reports.data || !Array.isArray(reports.data.analyzer_reports) || !Array.isArray(reports.data.analyzer_media) || !Array.isArray(reports.data.assessments) || reports.data.analyzer_reports.some(report => report.job_id !== session.job_id)) throw new Error(reports.error?.message ?? 'The actual saved Analyzer report records were not returned for this test job.');
      if (alive) { setSnapshot(actual); setJob(current.data as ReportJob); setAnalyzerRecords(reports.data); }
    }).catch(failure => { if (alive) setError(text(failure)); }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [api, sdk, session.job_id, session.token, transport, refreshVersion, refresh]);
  async function review(decision: 'approved' | 'changes_requested') {
    if (!job || busy || uncertain) return;
    if (job.status !== 'awaiting_qc') { setError('Only an actual submitted test job awaiting quality review can be reviewed. Refresh its current record.'); return; }
    if (decision === 'changes_requested' && !note.trim()) { setError('Describe the corrections for this test review.'); return; }
    if (!window.confirm(`${decision === 'approved' ? 'Approve' : 'Request corrections for'} this internal test job only? This writes its actual native test QC record, not a production management decision.`)) return;
    stateRef.current.busy = true; setBusy(true); setError(''); setNotice('');
    try {
      const result = await transport.request<{ data?: unknown; error?: { message: string } | null }>('review', { job_id: session.job_id, expected_updated_at: job.updated_at, decision: decision === 'approved' ? 'approve' : 'corrections', note: note.trim() }, session.token);
      if (result.error) throw new Error(result.error.message);
      setNote(''); setNotice('The server acknowledged the test quality decision. Refreshing its actual current record; this is not a delivery receipt or immutable history.'); setRefresh(value => value + 1);
    } catch (failure) {
      const ambiguous = !(failure instanceof InternalHttpError) || failure.status >= 500;
      setUncertain(ambiguous); stateRef.current.uncertain = ambiguous;
      setError(`${text(failure)}${ambiguous ? ' The outcome is uncertain. Read the current report before any further quality decision; no retry was sent.' : ' No automatic retry was sent. Refresh the current report before another decision.'}`);
    } finally { stateRef.current.busy = false; setBusy(false); }
  }
  return <section className="section-preview flow-section internal-report" aria-label="Internal test management report"><h2>Test management report</h2><p>Actual records for your internal test at The Seton Social. This is a limited test-job view, not a production administrator account.</p><p className="internal-record-id">Job: {session.job_id}</p><button type="button" className="secondary-button" disabled={busy || loading} onClick={() => setRefresh(value => value + 1)}>Refresh actual report</button>{loading && <p role="status">Reading the current job, notes, media, issues and receipts…</p>}{error && <p className="time-clock-error" role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}{snapshot && <>
    <dl className="internal-report-summary"><div><dt>Current status</dt><dd>{label(snapshot.job.status)}</dd></div><div><dt>Readiness</dt><dd>{snapshot.job.readiness ? label(snapshot.job.readiness) : 'Not recorded'}</dd></div><div><dt>Submitted (server)</dt><dd>{snapshot.job.submitted_at ?? 'Not submitted'}</dd></div><div><dt>Test submission checkout (server)</dt><dd>{snapshot.job.checked_out_at ?? 'Not recorded'}</dd></div></dl>
    {snapshot.job.readiness_note && <p className="internal-preserve-text">Final note: {snapshot.job.readiness_note}</p>}{snapshot.job.incomplete_reason && <p className="internal-preserve-text">Incomplete reason: {snapshot.job.incomplete_reason}</p>}
    <h3>Checklist &amp; room notes</h3>{!snapshot.sections.length && <p>No configured sections returned.</p>}{snapshot.sections.map(section => <article className="flow-record" key={section.id}><strong>{section.title} · {label(section.status)}</strong>{section.notes && <p className="internal-preserve-text">{section.notes}</p>}<ul>{snapshot.items.filter(item => item.job_section_id === section.id).map(item => <li key={item.id}>{item.kind === 'check' ? item.checked ? 'Checked' : 'Not checked' : snapshot.photos.some(photo => photo.job_item_id === item.id) ? 'Photo recorded' : 'No photo recorded'} · {item.label}{item.required ? ' · required' : ''}</li>)}</ul></article>)}
    <h3>Stored job evidence · {snapshot.photos.length}</h3>{snapshot.photos.map(photo => <article className="flow-record" key={photo.id}><p>{photo.caption || label(photo.photo_type)} · {photo.uploaded_at}</p><StoredFile sdk={sdk} bucket="job-photos" path={photo.storage_path} title={photo.caption || 'Job evidence'} /></article>)}
    <h3>Actual inventory observations</h3>{snapshot.counts.length ? snapshot.counts.map(count => <p key={count.id}>{count.name}: {count.count} · par {count.par} · {count.counted_at}</p>) : <p>No counts saved for this job.</p>}
    <h3>Issues · {snapshot.issues.length}</h3>{snapshot.issues.map(issue => <article className="flow-record" key={issue.id}><strong>{label(issue.category)} · {label(issue.urgency)} · {label(issue.status)}</strong><p className="internal-preserve-text">{issue.notes || 'No note recorded'}</p></article>)}
    <h3>Purchases &amp; receipts · {snapshot.purchases.length}</h3>{snapshot.purchases.map(purchase => <article className="flow-record" key={purchase.id}><strong>{purchase.store || 'Store not recorded'} · {Number(purchase.amount).toFixed(2)}</strong><p>{label(purchase.status)} · {purchase.created_at}</p><p className="internal-preserve-text">{purchase.note || 'No note recorded'}</p><StoredFile sdk={sdk} bucket="receipts" path={purchase.item_photo_path} title="Item photograph" /><StoredFile sdk={sdk} bucket="receipts" path={purchase.receipt_photo_path} title="Receipt photograph" /></article>)}
    <h3>Actual KDABRA reports · {analyzerRecords?.analyzer_reports.length ?? 0}</h3>{analyzerRecords?.analyzer_reports.map(report => <article className="flow-record" key={report.id}><strong>{report.room_label || 'Recorded Analyzer request'} · {label(report.state)}</strong><p className="internal-record-id">Request: {report.id}</p><p className="internal-preserve-text">{report.note || 'No observation note recorded'}</p><p>Assessment: {report.analyzed_at ?? 'Not recorded'} · model: {report.analysis_model ?? 'Not recorded'}<br />Submitted: {report.submitted_at ?? 'Not submitted'}</p>{report.cleaner_view != null && <details><summary>Stored assessment (actual server record)</summary><pre className="internal-json">{JSON.stringify(report.cleaner_view, null, 2)}</pre></details>}{report.final != null && <details><summary>Stored submitted finding</summary><pre className="internal-json">{JSON.stringify(report.final, null, 2)}</pre></details>}{analyzerRecords.analyzer_media.filter(media => media.request_id === report.id).map(media => <StoredFile key={media.capture_id} sdk={sdk} bucket="rs-media" path={media.storage_path} title={`Analyzer ${media.kind}`} />)}</article>)}{analyzerRecords && <details><summary>Saved assessment records · {analyzerRecords.assessments.length}</summary><pre className="internal-json">{JSON.stringify(analyzerRecords.assessments, null, 2)}</pre></details>}
    <h3>Internal test quality review</h3><p>Uses the current native job revision. Evidence, receipts and originals are not erased or replaced.</p>{job?.special_instructions && <p className="internal-preserve-text">Current job instructions / review note: {job.special_instructions}</p>}<label className="flow-field"><span>Test quality note</span><textarea maxLength={2000} rows={3} value={note} disabled={busy} onChange={event => setNote(event.target.value)} /></label><div className="flow-controls"><button type="button" className="secondary-button" disabled={busy || loading || uncertain || !job || !snapshot.job.submitted_at} onClick={() => void review('approved')}>Approve test job</button><button type="button" className="secondary-button" disabled={busy || loading || uncertain || !job || !snapshot.job.submitted_at || !note.trim()} onClick={() => void review('changes_requested')}>Request test corrections</button></div>{!snapshot.job.submitted_at && <p>Submit the test clean before recording its quality decision.</p>}{uncertain && <p className="flow-danger">No repeat review is permitted until you read the actual status and note above. <button type="button" className="text-button" disabled={busy || loading || !!error} onClick={() => { if (window.confirm('I have read the refreshed current job status and instructions and reconciled the uncertain quality result. Do not repeat a decision that was already recorded.')) { setUncertain(false); stateRef.current.uncertain = false; setNotice('You reconciled the current record. No review was repeated.'); } }}>I reviewed the current record</button></p>}
  </>}</section>;
}
