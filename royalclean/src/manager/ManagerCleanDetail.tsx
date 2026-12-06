import { useEffect, useRef, useState } from "react";
import { ArrowLeftIcon, ImageIcon, PrinterIcon, ShieldCheckIcon, XIcon } from "@phosphor-icons/react";
import type { MediaRecord } from "../services/practiceMedia";
import type { ManagerAdapter, ManagerJob, ManagerSnapshot } from "./model";
import { formatManagerDuration, formatManagerMoney, formatManagerTime, managerWorkStatus, managerAttendanceLabel, managerReadinessLabel } from "./helpers";
import { isOpsReferenceSource, PrivateOpsMedia } from "./PrivateOpsMedia";
import { RecordedAttendanceMap } from "./RecordedAttendanceMap";
import { NativeReportActions } from "./NativeReportActions.tsx";
import "./managerDetail.css";

interface Props {
  job: ManagerJob; snapshot: ManagerSnapshot; adapter: ManagerAdapter;
  navigate: (path: string) => void; refresh: () => void;
  registerNavigationGuard: (guard: (() => boolean) | null) => void;
}
function isVideo(record: MediaRecord) {
  return (record.blob.type || record.type).startsWith("video/") || /\.(mp4|webm|mov|m4v)$/i.test(record.name);
}
/** Keep unsectioned job/arrival files and unlinked inventory visible, never infer a supply FK. */
export function additionalManagerEvidence(job: ManagerJob, photos: MediaRecord[]): MediaRecord[] {
  const associated = new Set([...job.rooms, ...job.inventory, ...job.issues, ...job.purchases].flatMap((item) => item.photoIds));
  for (const report of job.actualAnalyzerReports ?? []) for (const id of report.mediaIds) associated.add(id);
  for (const photo of photos) if (photo.scope === "reference" && job.rooms.some((room) => room.id === photo.key)) associated.add(photo.id);
  return photos.filter((photo) => photo.scope !== "hero" && !associated.has(photo.id));
}
function MediaTile({ record, sourceMode = "practice", onOpen, onFailure, onLoaded }: { record: MediaRecord; sourceMode?: "practice" | "ops"; onOpen: (record: MediaRecord) => void; onFailure: () => void; onLoaded: (id: string) => void }) {
  const [src, setSrc] = useState("");
  const [failed, setFailed] = useState(false);
  const live = sourceMode === "ops";
  useEffect(() => {
    const url = URL.createObjectURL(record.blob);
    setSrc(url); setFailed(false);
    return () => URL.revokeObjectURL(url);
  }, [record.blob]);
  const fail = () => { setFailed(true); onFailure(); };
  const caption = <><span>{record.caption || record.name}</span><small>{live ? "Current OPS stored file · may be compressed or replaced" : "Original saved on this device"}</small></>;
  if ((record.blob.type || record.type).startsWith("audio/")) return <div className="rc-review-photo">
    {failed ? <span>Stored voice file could not be played</span> : <audio src={src || undefined} controls preload="metadata" aria-label={record.caption || record.name} onLoadedData={() => onLoaded(record.id)} onError={fail} />}
    {caption}<button type="button" className="rc-review-button" onClick={() => onOpen(record)} disabled={failed}>Open stored voice file</button>
  </div>;
  if (isVideo(record)) return <div className="rc-review-photo">
    {failed ? <span>{live ? "Stored video could not be displayed" : "Original could not be displayed"}</span> : <video src={src || undefined} controls preload="metadata" aria-label={record.caption || record.name} style={{ width: "100%" }} onLoadedData={() => onLoaded(record.id)} onError={fail} />}
    {caption}<button type="button" className="rc-review-button" onClick={() => onOpen(record)} disabled={failed}>Open {live ? "stored video" : "original video"}</button>
  </div>;
  return <button type="button" className="rc-review-photo" onClick={() => onOpen(record)} disabled={failed}>
    {failed ? <span>{live ? "Stored file could not be displayed" : "Original could not be displayed"}</span> : <img src={src || undefined} alt={record.caption || `Saved cleaning evidence: ${record.name}`} onLoad={() => onLoaded(record.id)} onError={fail} />}
    {caption}
  </button>;
}
function OriginalViewer({ record, sourceMode = "practice", close }: { record: MediaRecord; sourceMode?: "practice" | "ops"; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [src, setSrc] = useState("");
  const live = sourceMode === "ops";
  useEffect(() => {
    const url = URL.createObjectURL(record.blob); setSrc(url);
    dialog.current?.showModal();
    return () => URL.revokeObjectURL(url);
  }, [record.blob]);
  return <dialog ref={dialog} className="rc-original-dialog" aria-label={live ? "OPS stored cleaning media" : "Original cleaning photograph"} onCancel={(event) => { event.preventDefault(); close(); }}>
    <button type="button" className="rc-review-button" onClick={close}><XIcon size={20} />{live ? "Close stored file" : "Close original"}</button>
    {(record.blob.type || record.type).startsWith("audio/") ? <audio src={src || undefined} controls aria-label={record.caption || record.name} /> : isVideo(record) ? <video src={src || undefined} controls aria-label={record.caption || record.name} style={{ width: "100%" }} /> : <img src={src || undefined} alt={record.caption || record.name} />}
    <p>{record.caption || record.name}</p><small>{record.type} · {Math.ceil(record.size / 1024)} KB · {live ? "OPS stored file, possibly compressed. Current references can change; no immutable device-original or version-history guarantee." : "Original saved on this device. Not uploaded to OPS."}</small>
  </dialog>;
}
/** Render only stored server content; no guessed findings, receipt outcomes or associations. */
function StoredAnalyzerContent({ value }: { value: unknown }) {
  if (value == null) return <p className="rc-review-muted">Not recorded.</p>;
  if (typeof value !== "object") return <p className="rc-review-notes">{String(value)}</p>;
  if (Array.isArray(value)) return <ul>{value.map((item, index) => <li key={index}><StoredAnalyzerContent value={item} /></li>)}</ul>;
  return <dl className="rc-review-notes">{Object.entries(value).map(([key, item]) => <div key={key}><dt><strong>{key.replaceAll("_", " ")}</strong></dt><dd><StoredAnalyzerContent value={item} /></dd></div>)}</dl>;
}
export function ManagerCleanDetail({ job, snapshot, adapter, navigate, refresh, registerNavigationGuard }: Props) {
  const live = snapshot.mode === "ops";
  const internal = job.internalTesting === true;
  const editableReview = job.canReview && snapshot.capabilities.qc === (live ? "native" : "practice_only");
  const property = snapshot.properties.find((home) => home.id === job.propertyId);
  const cleaner = snapshot.cleaners.find((worker) => worker.id === job.cleanerId);
  const canOpenCleaningJob = live && !!adapter.management && !!adapter.nativeClient && !snapshot.internalTesting && !job.cancelled && job.native?.status !== "cancelled";
  const zone = property?.timeZone || "UTC";
  const [photos, setPhotos] = useState<MediaRecord[]>([]);
  const [mediaError, setMediaError] = useState("");
  const [mediaLoading, setMediaLoading] = useState(true);
  const [mediaAttempt, setMediaAttempt] = useState(0);
  const [displayFailed, setDisplayFailed] = useState(false);
  const [selected, setSelected] = useState<MediaRecord | null>(null);
  const [note, setNote] = useState(job.review?.note || "");
  const initialNote = useRef(job.review?.note || "");
  const [formRevision, setFormRevision] = useState(job.revision);
  const [loadedPhotoIds, setLoadedPhotoIds] = useState<Set<string>>(new Set());
  const [failedAttempt, setFailedAttempt] = useState<{ status: "approved" | "changes_requested"; note: string } | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [decision, setDecision] = useState<"approved" | "changes_requested" | null>(null);
  const [referenceFailures, setReferenceFailures] = useState<Set<string>>(new Set());
  const [online, setOnline] = useState(navigator.onLine);
  const [now, setNow] = useState(Date.now());
  const [uncertainAt, setUncertainAt] = useState<number | null>(null);
  const [reportActionsDirty, setReportActionsDirty] = useState(false);
  const pendingReview = !live && adapter.hasPendingReview();
  const dirty = note !== initialNote.current || pendingReview || !!failedAttempt || uncertainAt !== null || reportActionsDirty;
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const confirmation = useRef<HTMLDialogElement>(null);
  const reviewedRevision = useRef(job.revision);

  useEffect(() => {
    // Polls must never overwrite a retained unsent note or an uncertain decision.
    if (live && !dirtyRef.current && !busy) { setNote(job.review?.note || ""); initialNote.current = job.review?.note || ""; }
  }, [live, job.review?.note]);
  useEffect(() => {
    if (!internal || !job.attendance || job.attendance.endedAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [internal, job.attendance?.startedAt, job.attendance?.endedAt]);
  useEffect(() => {
    let current = true;
    setMediaLoading(true); setMediaError(""); setDisplayFailed(false); setLoadedPhotoIds(new Set());
    setReferenceFailures(new Set());
    void adapter.getMedia(job.id).then((result) => {
      if (!current) return;
      if (result.ok) { setPhotos(result.value); setMediaError(""); }
      else { setPhotos([]); setMediaError(result.error); }
    }).catch(() => { if (current) setMediaError(live ? "OPS stored files could not be read. Refresh or retry media loading." : "Original device photos could not be read. Retry before reviewing."); })
      .finally(() => { if (current) setMediaLoading(false); });
    return () => { current = false; };
  }, [job.id, job.submission?.id, job.evidenceCount, adapter, mediaAttempt, live, live ? job.revision : null]);
  useEffect(() => {
    const connection = () => setOnline(navigator.onLine);
    window.addEventListener("online", connection); window.addEventListener("offline", connection);
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (dirty || busy) { event.preventDefault(); event.returnValue = ""; }
    };
    window.addEventListener("beforeunload", beforeUnload);
    registerNavigationGuard(Object.assign(() => {
      if (busy) { window.alert("Your review is being verified. Keep this view open until it finishes."); return false; }
      if (uncertainAt !== null) { window.alert("Read and reconcile the refreshed server QC record before leaving. Your attempted note is retained; no retry was sent."); return false; }
      if (reportActionsDirty) { window.alert("Close or reconcile the issue or receipt review before leaving."); return false; }
      if (!dirtyRef.current) return true;
      if (!window.confirm("Your review note is not saved. Leave and discard this note?")) return false;
      setNote(initialNote.current); setFailedAttempt(null);
      dirtyRef.current = false;
      return true;
    }, { hasUnsavedChanges: () => busy || dirtyRef.current }));
    return () => {
      window.removeEventListener("online", connection); window.removeEventListener("offline", connection);
      window.removeEventListener("beforeunload", beforeUnload); registerNavigationGuard(null);
    };
  }, [dirty, busy, registerNavigationGuard, uncertainAt, reportActionsDirty]);
  useEffect(() => { if (decision) confirmation.current?.showModal(); else confirmation.current?.close(); }, [decision]);

  const referencePhotos = photos.filter((photo) => photo.scope === "reference");
  const additionalMedia = live ? additionalManagerEvidence(job, photos) : [];
  const extraEvidence = additionalMedia.filter((photo) => photo.scope !== "reference");
  const unlinkedReferences = additionalMedia.filter((photo) => photo.scope === "reference");
  const fallbackReferenceIds = !mediaLoading ? job.rooms.flatMap((room) => referencePhotos.some((photo) => photo.key === room.id) ? [] : room.references.flatMap((reference, index) => live || isOpsReferenceSource(reference.src) ? [`reference:${room.id}:${index}`] : [])) : [];
  const goBack = () => {
    if (busy) return;
    navigate("/clean/manager/quality");
  };
  const openDecision = (status: "approved" | "changes_requested") => {
    setError(""); setNotice("");
    if (!editableReview) return;
    if (uncertainAt !== null) { setError("Reconcile the actual current QC record before another decision. No repeat request was sent."); return; }
    if (formRevision !== job.revision) { setError("This review record changed. Read the latest history and explicitly reconcile the current record before saving your retained note."); return; }
    if (failedAttempt || pendingReview) { setError("Explicitly retry the unverified review save before recording another decision. Its exact note and decision have been retained."); return; }
    if (status === "changes_requested" && !note.trim()) { setError("Explain what needs correcting before requesting changes."); return; }
    reviewedRevision.current = formRevision;
    setDecision(status);
  };
  const saveDecision = async () => {
    if (!editableReview || !decision || busy) return;
    if (!navigator.onLine) { setError("Reconnect before saving a review. No decision was recorded."); setDecision(null); return; }
    setBusy(true); setError("");
    try {
      const result = await adapter.review({ jobId: job.id, status: decision, note, expectedRevision: reviewedRevision.current });
      if (!result.ok) { setError(result.error); if (!live && result.code === "storage") setFailedAttempt({ status: decision, note }); if (live && result.code === "storage") { setUncertainAt(Date.now()); refresh(); } return; }
      initialNote.current = note;
      setFormRevision(result.value.jobs.find((record) => record.id === job.id)?.revision || formRevision);
      setNotice(internal ? "The server confirmed the actual internal test QC decision and saved its review note. Corrections reopen mandatory rooms without deleting evidence. No physical attendance, payment or guest communication is claimed." : live ? "OPS confirmed the job quality decision. Review the current server record below; this is not an immutable submission history or proof of guest communications." : decision === "approved" ? "Approved in local practice only. Property readiness is still unknown." : "Corrections requested in local practice only. The original is preserved. No live correction assignment or notification was sent.");
      refresh();
    } catch { if (!live) setFailedAttempt({ status: decision, note }); else { setUncertainAt(Date.now()); refresh(); } setError(live ? "The OPS outcome was interrupted. Read the latest job before repeating the same decision. Your note remains here." : "The review outcome could not be verified. Explicitly retry the retained save. Your note remains here."); }
    finally { setBusy(false); setDecision(null); }
  };
  const retryReview = async () => {
    if (live || (!failedAttempt && !adapter.hasPendingReview()) || busy || !navigator.onLine) return;
    setBusy(true); setError("");
    try {
      const result = await adapter.retryReview();
      if (!result.ok) { setError(result.error); return; }
      const current = result.value.jobs.find((record) => record.id === job.id);
      const savedNote = current?.review?.note ?? failedAttempt?.note ?? note;
      initialNote.current = savedNote; setNote(savedNote);
      if (current) setFormRevision(current.revision);
      setFailedAttempt(null);
      setNotice("The exact retained local review save was verified. No new decision or notification was created.");
      refresh();
    } catch { setError("The retained review save is still unverified. Keep this view open and retry after device storage is available."); }
    finally { setBusy(false); }
  };
  const photoLoaded = (id: string) => setLoadedPhotoIds((current) => current.has(id) ? current : new Set([...current, id]));
  const canReview = editableReview && !mediaLoading && !mediaError && !displayFailed && online && !busy && !failedAttempt && !pendingReview && uncertainAt === null;
  const originalsDisplayed = !mediaLoading && !mediaError && !displayFailed && !referenceFailures.size && photos.every((record) => record.scope === "hero" || loadedPhotoIds.has(record.id)) && fallbackReferenceIds.every((id) => loadedPhotoIds.has(id));
  const groupedPhotos = (ids: string[]) => photos.filter((photo) => ids.includes(photo.id));
  const renderPhotos = (ids: string[]) => <div className="rc-review-photos">
    {groupedPhotos(ids).map((photo) => <MediaTile key={photo.id} sourceMode={snapshot.mode} record={photo} onOpen={setSelected} onFailure={() => setDisplayFailed(true)} onLoaded={photoLoaded} />)}
    {ids.filter((id) => !photos.some((photo) => photo.id === id)).map((id) => <p className="rc-review-warning" key={id}>{live ? "An associated OPS stored file is unavailable. Retry media loading." : "An associated original is unavailable. Retry device storage."}</p>)}
    {!ids.length && <p className="rc-review-muted">{live ? "No associated stored media files." : "No associated saved photographs."}</p>}
  </div>;

  return <article className="rc-clean-detail">
    <div className="rc-review-heading"><button type="button" className="rc-review-button" onClick={goBack}><ArrowLeftIcon size={18} />Back to quality control</button>
      <button type="button" className="rc-review-button" onClick={() => window.print()} disabled={!job.submission || dirty || busy || !originalsDisplayed || !!failedAttempt}><PrinterIcon size={18} />Print cleaning report</button></div>
    {job.submission && !originalsDisplayed && <p className="rc-review-muted">{live ? "Printing waits for all stored evidence files to load and display. Video playback remains available in this view; printed reports cannot play videos." : "Printing waits for the saved original photographs to load and display."}</p>}
    <header className="rc-review-card">
      <p className="rc-review-eyebrow">{internal ? "CLEANING REPORT · ACTUAL INTERNAL TEST" : live ? "CLEANING REPORT · EXISTING OPS" : "CLEANING REPORT · LOCAL PRACTICE"}</p><h1>{property?.name || "Property unavailable"}</h1>
      <p>{cleaner?.name || "Unassigned"} · {formatManagerTime(job.scheduledStartAt, zone, true)}</p>
      <p className="rc-review-muted">Job {job.id} · {job.submission ? live ? "Current OPS submission · no immutable history of the first submission" : `Local submission ${job.submission.revision}` : "No saved final submission"}</p>
      {canOpenCleaningJob && <div className="rc-review-notes"><button type="button" className="rc-review-button" disabled={busy} onClick={() => navigate(`/clean/ops/work/${encodeURIComponent(job.id)}`)}>Open cleaning job</button><p>Open all six cleaning applications for this selected job as yourself, the signed-in administrator. The assigned worker and saved history stay unchanged. Actual check-in and native completion rules still apply.</p></div>}
      {live && job.note && <p className="rc-review-notes"><strong>Existing job instructions</strong>{job.note}</p>}
      <div className="rc-review-states"><span>Attendance: {live ? managerAttendanceLabel(job) : job.attendance ? job.attendance.endedAt ? "Clocked out locally" : "Active local clock" : "Not checked in"}</span>
        <span>Submission: {job.submission ? live ? "Current submission recorded" : "Finished on this device" : "Not submitted"}</span>
        <span>QC: {live ? managerWorkStatus(job) : job.review?.status === "approved" ? "Approved in practice" : job.review?.status === "changes_requested" ? "Corrections requested locally" : job.submission ? "Awaiting practice review" : "Not applicable"}</span>
        <span>{live ? "Cleaner readiness" : "Property readiness"}: {managerReadinessLabel(job)}</span></div>
      {live && <div className="rc-review-notes"><strong>Incomplete checkout</strong><p>{job.native?.incompleteCheckout === true ? "Cleaner recorded an incomplete checkout." : job.native?.incompleteCheckout === false ? "Incomplete checkout was not flagged in OPS." : "Not recorded; incomplete checkout is unknown."}</p>
        <p><strong>Incomplete checkout reason</strong>{job.native?.incompleteReason || "Not recorded."}</p>
        <p><strong>Open rooms at checkout</strong>{job.native?.incompleteOpenRooms == null ? "Not recorded; open rooms are unknown." : job.native.incompleteOpenRooms.length ? job.native.incompleteOpenRooms.join(", ") : "No open rooms recorded in the OPS checkout list."}</p>
        <p><strong>Cleaner readiness explanation · not a QC note</strong>{job.native?.readinessNote || "Not recorded."}</p></div>}
      <p className="rc-review-warning">{managerWorkStatus(job)}. {live ? "Existing OPS server records. Test verification bypass is not physical attendance proof, and manual approval is not GPS verification. Notification records are not proof of SMS/push delivery. Current stored media may be compressed or replaced." : "These records are not shared with RoyalSTR or KDABRA. Attendance is not verified and no real notification has been sent."}</p>
    </header>
    {live && <RecordedAttendanceMap key={`${job.id}:${job.revision}`} job={job} property={property} cleanerName={cleaner?.name || "Unassigned"} timeZone={zone} />}
    {internal && <section className="rc-review-card"><h2>Internal test server clock, not independently verified attendance</h2><p>The optional clock uses actual saved session server timestamps and device-reported GPS where recorded. Historical missing GPS remains unknown. Recorded coordinates do not certify physical presence, geofence success or completion; clocking in is never required for QC.</p><p>Optional test clock out: {formatManagerTime(job.attendance?.endedAt || null, zone, true)} · Current clean submission timestamp: {formatManagerTime(job.submission?.firstSubmittedAt || null, zone, true)}. Submission is separate from optional clock out; a submission fallback is not used as test-clock attendance.</p></section>}
    {(mediaError || displayFailed) && <div className="rc-review-warning" role="alert"><p>{mediaError || (live ? "An OPS stored file could not be displayed. Retry media loading." : "An original could not be displayed. Review is blocked until it can be verified.")}</p><button type="button" className="rc-review-button" onClick={() => setMediaAttempt((value) => value + 1)}>{live ? "Retry stored files" : "Retry original photographs"}</button></div>}
    {mediaLoading && <p role="status">{live ? "Reading OPS stored media files…" : "Reading saved original photographs…"}</p>}
    {!job.submission && <p className="rc-review-warning">{live ? "No current OPS submitted timestamp is recorded. Native status is shown above; saved section evidence does not imply a completed or approved clean." : "This is scheduled or active practice work, not a completed cleaning report. Any saved evidence below is device work only. Review becomes available after the cleaner finishes the protected workflow."}</p>}

    <section className="rc-review-card"><h2>{live ? "Rooms and stored evidence" : "Rooms and photographic evidence"}</h2>
      {job.rooms.length ? job.rooms.map((room) => <section key={room.id} className="rc-review-room">
        <div className="rc-review-heading"><h3>{room.name}</h3><span className="rc-review-pill">{live && room.notApplicable ? "Not applicable" : room.status === "done" ? "Done" : room.status === "in_progress" ? "In progress" : "Not started"}</span></div>
        <p>{room.instructions}</p>
        <div className="rc-comparison">
          <div><h4>Reference · not cleaning evidence</h4>
            {referencePhotos.filter((photo) => photo.key === room.id).map((photo) => <MediaTile key={photo.id} sourceMode={snapshot.mode} record={photo} onOpen={setSelected} onFailure={() => setDisplayFailed(true)} onLoaded={photoLoaded} />)}
            {!referencePhotos.some((photo) => photo.key === room.id) && (!live || !mediaLoading) && room.references.map((reference, index) => <figure key={`${reference.src}:${mediaAttempt}`}>
              {live || isOpsReferenceSource(reference.src) ? <PrivateOpsMedia source={reference.src} alt={reference.alt || reference.caption} eager video={/video/i.test(reference.alt) || /\.(mp4|webm|mov|m4v)(?:\?|$)/i.test(reference.src)} onLoaded={() => {
                const id = `reference:${room.id}:${index}`; photoLoaded(id); setReferenceFailures((current) => { if (!current.has(id)) return current; const next = new Set(current); next.delete(id); return next; });
              }} onFailure={() => {
                const id = `reference:${room.id}:${index}`; setReferenceFailures((current) => current.has(id) ? current : new Set([...current, id])); setLoadedPhotoIds((current) => { if (!current.has(id)) return current; const next = new Set(current); next.delete(id); return next; });
              }} /> : <img src={reference.src} alt={reference.alt} />}
              <figcaption>{reference.caption}{live || isOpsReferenceSource(reference.src) ? " · current OPS reference, possibly compressed or replaced; not immutable submission evidence" : ""}</figcaption></figure>)}
            {!referencePhotos.some((photo) => photo.key === room.id) && !room.references.length && <p className="rc-review-muted"><ImageIcon size={21} />No reference photograph configured.</p>}
          </div><div><h4>{live ? "Current stored cleaning evidence" : "Actual saved cleaning photographs"}</h4>{renderPhotos(room.photoIds)}</div>
        </div>
        <ul className="rc-review-checks">{room.checks.map((check) => <li key={check.id}><span>{check.checked ? "Complete" : "Not checked"}</span>{check.label}</li>)}</ul>
        <p className="rc-review-notes"><strong>Cleaner notes</strong>{room.notes || "No recorded note."}</p>
      </section>) : <p className="rc-review-muted">{live ? "No job section snapshots in this read. This does not establish whether the current property template is configured." : "This practice appointment has no linked room workflow. Real configured rooms require the existing OPS mapping."}</p>}
    </section>
    {job.actualAnalyzerReports && <section className="rc-review-card"><h2>KDABRA Analyzer findings and receipts</h2><p className="rc-review-muted">Actual saved requests, assessments and submitted findings for this job. Request/capture media remain separate from issue photographs; no association is invented. An analyzed or open request is not a submitted issue or completed clean.</p>{job.actualAnalyzerReports.length ? job.actualAnalyzerReports.map(report => <section key={report.id} className="rc-review-room">
      <h3>{report.roomLabel || "Room not recorded"} · {report.state.replaceAll("_", " ")}</h3><p>Request {report.id}</p><p className="rc-review-notes"><strong>Cleaner observation</strong>{report.note || "No note recorded."}</p>
      <dl className="rc-review-times"><div><dt>Analysis recorded</dt><dd>{formatManagerTime(report.analyzedAt, zone, true)}</dd></div><div><dt>Model</dt><dd>{report.model || "Not recorded"}</dd></div><div><dt>Analysis attempts</dt><dd>{report.analysisAttempts}</dd></div><div><dt>Submitted</dt><dd>{formatManagerTime(report.submittedAt, zone, true)}</dd></div><div><dt>Assessment receipt ID</dt><dd>{report.assessmentId || "Not recorded"}</dd></div><div><dt>Issue receipt ID</dt><dd>{report.issueId || "Not recorded"}</dd></div><div><dt>Server updated</dt><dd>{formatManagerTime(report.updatedAt, zone, true)}</dd></div></dl>
      <h4>Stored cleaner assessment</h4><StoredAnalyzerContent value={report.cleanerAnalysis} /><h4>Stored final finding and cleaner correction</h4><StoredAnalyzerContent value={report.final} />
      <details><summary>Actual saved Analyzer receipt</summary><StoredAnalyzerContent value={report.receipt ?? null} /></details>
      <details><summary>Actual underlying analysis and assessment records</summary><StoredAnalyzerContent value={report.analysis} />{report.assessments.map((assessment, index) => <StoredAnalyzerContent key={index} value={assessment} />)}</details>
      <h4>Actual private request media</h4>{renderPhotos(report.mediaIds)}
    </section>) : <p>No saved Analyzer requests for this job.</p>}</section>}
    {!!extraEvidence.length && <section className="rc-review-card"><h2>Additional job and unlinked inventory stored evidence</h2><p className="rc-review-muted">Stored files not associated with the room, issue, purchase or inventory records above. Job level and arrival evidence remain job level. No association with a particular supply item is inferred for inventory media.</p>
      {extraEvidence.some((photo) => photo.scope !== "inventory") && <><h3>Additional job level stored evidence</h3>{renderPhotos(extraEvidence.filter((photo) => photo.scope !== "inventory").map((photo) => photo.id))}</>}
      {extraEvidence.some((photo) => photo.scope === "inventory") && <><h3>Unlinked inventory stored evidence · supply item unknown</h3>{renderPhotos(extraEvidence.filter((photo) => photo.scope === "inventory").map((photo) => photo.id))}</>}
    </section>}
    {!!unlinkedReferences.length && <section className="rc-review-card"><h2>Additional stored references · not cleaning evidence</h2><p className="rc-review-muted">These reference files have no matching room in this read. No room association is inferred.</p>{renderPhotos(unlinkedReferences.map((photo) => photo.id))}</section>}
    <div className="rc-review-columns">
      <section className="rc-review-card"><h2>Inventory observations</h2>{job.inventory.length ? job.inventory.map((item) => <div className="rc-review-item" key={item.id}><h3>{item.name}</h3>
        <p>Expected {item.expected} {item.unit} · Recorded {item.actual === null ? "Not counted" : `${item.actual} ${item.unit}`}</p>
        {item.low && <span className="rc-review-pill">Shortage recorded</span>}<p>{item.note || "No inventory note."}</p>{renderPhotos(item.photoIds)}
      </div>) : <p>No recorded observations.</p>}<p className="rc-review-muted">Historical counts are not current property stock.</p></section>
      <section className="rc-review-card"><h2>Maintenance and reported issues</h2>{job.issues.length ? job.issues.map((issue) => <div className="rc-review-item" key={issue.id}>
        <h3>{issue.location}</h3><span className="rc-review-pill">{issue.urgency === "urgent" ? "Urgent issue" : "Routine issue"}</span><p>{issue.category} · {issue.note}</p>
        <small>{formatManagerTime(issue.createdAt, zone, true)}</small>{renderPhotos(issue.photoIds)}
        <p className="rc-review-muted">{live ? `OPS issue status: ${issue.nativeStatus || "Not recorded"}. No safety acknowledgement field is available; notification rows do not prove delivery. Resolution uses existing OPS administration.` : `${issue.safetyAcknowledged ? "Cleaner safety notice acknowledged locally" : "No safety acknowledgement recorded"}. Management notification and resolution are not connected.`}</p>
      </div>) : <p>No issues in this saved record.</p>}</section>
    </div>
    <section className="rc-review-card"><h2>{live ? "Purchases and stored receipts" : "Purchases and original receipts"}</h2>{job.purchases.length ? job.purchases.map((purchase) => <div className="rc-review-item" key={purchase.id}>
      <h3>{purchase.description}</h3><p>{purchase.quantity ?? "Not recorded"} purchased · {formatManagerMoney(purchase.amountMinor, purchase.currency)}</p><p>Updated count recorded: {purchase.actualQuantity ?? "Not recorded"}</p>{live && <p>OPS supply-run status: {purchase.nativeStatus || "Not recorded"} · Paid at: {formatManagerTime(purchase.paidAt || null, zone, true)}</p>}<p>{purchase.note}</p>{renderPhotos(purchase.photoIds)}
    </div>) : <p>No saved purchases or receipt records.</p>}<p className="rc-review-muted">{live ? "Amounts are recorded receipt totals, not per unit prices. CAD is the display convention, not a stored ISO currency field. Status is the native status of supply runs, not evidence of a money transfer. No inventory adjustment occurs here." : "A purchase is not reimbursement approval or payment. No inventory adjustment occurs during this review."}</p></section>
    {live && adapter.management && adapter.nativeClient && !snapshot.internalTesting && <NativeReportActions key={job.id} client={adapter.nativeClient} job={job} evidenceReady={originalsDisplayed} onSaved={refresh} onDirtyChange={setReportActionsDirty} />}
    <section className="rc-review-card"><h2>Before You Leave</h2><ul className="rc-review-checks">{job.finalChecks.map((check) => <li key={check.id}><span>{check.checked ? "Complete" : "Not checked"}</span>{check.label}</li>)}</ul>{!job.finalChecks.length && <p>{live ? "Before you leave answers are shown in the actual job checklist sections above when present. No separate final-check answers are invented." : "No departure checks configured for this practice appointment."}</p>}</section>
    <section className="rc-review-card"><h2>Attendance, duration and fees</h2><dl className="rc-review-times">
      <div><dt>{internal ? "Optional internal test clock in" : "Clock in"}</dt><dd>{formatManagerTime(job.attendance?.startedAt || null, zone, true)}</dd></div>
      <div><dt>{internal ? "Optional internal test clock out" : "Clock out"}</dt><dd>{formatManagerTime(job.attendance?.endedAt || null, zone, true)}</dd></div>
      <div><dt>{internal && job.attendance && !job.attendance.endedAt ? "Live elapsed test clock" : "Recorded duration"}</dt><dd>{formatManagerDuration(internal && job.attendance && !job.attendance.endedAt ? Math.max(0, Math.floor((now - Date.parse(job.attendance.startedAt)) / 1000)) : job.attendance?.durationSeconds ?? null)}</dd></div>
      <div><dt>{live ? "Current submitted timestamp" : "Local final submission"}</dt><dd>{formatManagerTime(job.submission?.firstSubmittedAt || null, zone, true)}</dd></div>
      <div><dt>Recorded cleaning fee</dt><dd>{job.feeMinor === null && live ? "Not recorded" : formatManagerMoney(job.feeMinor, job.currency)}</dd></div>
      <div><dt>Payment status</dt><dd>{live ? job.paymentStatus || "Not recorded" : "Not connected"}</dd></div>
    {live && <div><dt>OPS paid at</dt><dd>{formatManagerTime(job.native?.paidAt || null, zone, true)}</dd></div>}</dl><p className="rc-review-muted">{live ? "Server-recorded timestamps and native payment status. CAD is a display convention; fees are not historical wages, extras or hourly compensation, and paid status is not proof of a transfer. Duration is not a wage calculation." : "Device timestamps only. Duration is not a wage calculation. No continuous location history is collected."}</p></section>
    {live ? <section className="rc-review-card"><h2>{internal ? "Actual internal test QC record and review notes" : "Current OPS QC record"}</h2><strong>{managerWorkStatus(job)}</strong><p>{job.review?.note || "No durable manager review note recorded in the mapped contract."}</p>{internal && job.reviewHistory.map((review, index) => <div key={`${review.at}:${index}`} className="rc-review-item"><strong>{review.status === "approved" ? "Approved" : "Corrections requested"}</strong><p className="rc-review-notes">{review.note || "No note recorded."}</p><small>{formatManagerTime(review.at, zone, true)} · actual internal session decision</small></div>)}<p className="rc-review-muted">{internal ? "These review notes are actual preserved internal session decisions, alongside current native job status. Corrections reopen mandatory rooms without deleting media or notes. The current submitted timestamp may change on resubmission; no immutable first-submission/media archive is claimed." : "The current submitted timestamp can be overwritten after corrections. No immutable first submission, complete media version history or durable QC decision ledger is available. Job audit records are not preserved media binaries; caller journal entries are not exhaustive QC history."}</p></section> : <>
    <section className="rc-review-card"><h2>Preserved review history</h2>{[...job.reviewHistory, ...(job.review ? [job.review] : [])].map((review, index) => <div className="rc-review-item" key={`${review.at}-${index}`}>
      <strong>{review.status === "approved" ? "Approved in local practice" : review.status === "changes_requested" ? "Corrections requested locally" : "Awaiting local review"}</strong>
      <p>{review.note || "No review note."}</p><small>{formatManagerTime(review.at, zone, true)} · Unauthenticated practice manager</small>
    </div>)}{!job.review && <p>No local review decision.</p>}<p className="rc-review-muted">Original submissions remain locked. A correction request does not implement a live correction or resubmission cycle.</p></section>
    </>}
    <section className="rc-review-card rc-review-actions" aria-labelledby="rc-review-title"><h2 id="rc-review-title"><ShieldCheckIcon size={24} />Quality control</h2>
      <label htmlFor="rc-manager-note">Review note or required correction reason</label><textarea id="rc-manager-note" maxLength={2000} rows={4} value={note} onChange={(event) => setNote(event.target.value)} disabled={!editableReview || busy || !!failedAttempt || pendingReview} placeholder="Describe the required correction or add a review note." />
      {dirty && <p className="rc-review-muted">This note is not saved until a review decision succeeds.</p>}
      {formRevision !== job.revision && !failedAttempt && !pendingReview && <div className="rc-review-warning" role="alert"><p>The review record changed. Your note was retained, not silently applied to the newer record. Read the current history above before continuing.</p><button type="button" className="rc-review-button" disabled={busy} onClick={() => { setFormRevision(job.revision); initialNote.current = job.review?.note || ""; setError(""); }}>Use latest record and keep my note</button></div>}
      {(failedAttempt || pendingReview) && <div className="rc-review-warning" role="alert"><p>An exact local review save is unverified. The attempted note and decision are retained; no new decision can be made until recovery is verified.</p><button type="button" className="rc-review-button" disabled={busy || !online} onClick={() => void retryReview()}>Retry unverified review save</button></div>}
      {uncertainAt !== null && <div className="rc-review-warning" role="alert"><p>The server QC outcome is uncertain. Your attempted note is retained. Refresh and read the actual current status and review notes above before deciding whether another action is needed; never repeat an already recorded decision.</p><button type="button" className="rc-review-button" disabled={busy || Date.parse(snapshot.fetchedAt) <= uncertainAt} onClick={() => { if (window.confirm("I read the refreshed actual QC status and review notes and reconciled the uncertain result. No retry should run automatically.")) { setUncertainAt(null); setFormRevision(job.revision); initialNote.current = job.review?.note || ""; setError(""); } }}>I reconciled the current server record</button></div>}
      {error && <p className="rc-review-warning" role="alert">{error}</p>}{notice && <p className="rc-review-notice" role="status">{notice}</p>}
      {!online && <p className="rc-review-warning">Review actions are unavailable offline.</p>}
      {!live && !job.canReview && <p className="rc-review-muted">{job.submission ? "Review requires a readable current record and its saved originals." : "Finish the assigned cleaner workflow before reviewing."}</p>}
      {live && <p className="rc-review-warning">{internal ? "Explicit QC affects this actual submitted internal test job only, using its current server revision. Corrections require a reason and reopen mandatory rooms while preserving evidence. No clock prerequisite, physical attendance, payment or guest communication is implied." : "Quality decisions update the current native cleaning job using fresh active-admin authority and its server revision. Corrections require a reason and reopen mandatory rooms while preserving evidence and cleaner notes. No payment, guest communication or booking change is requested."}</p>}
      <div className="rc-review-heading"><button type="button" className="rc-review-button rc-review-primary" disabled={!canReview} onClick={() => openDecision("approved")}>{internal ? "Approve internal test clean" : live ? "Approve clean" : "Approve in local practice"}</button>
        <button type="button" className="rc-review-button" disabled={!canReview} onClick={() => openDecision("changes_requested")}>{internal ? "Request test corrections" : live ? "Request corrections" : "Request corrections locally"}</button></div>
    </section>
    <dialog ref={confirmation} className="rc-review-confirm" aria-label={live ? "Confirm OPS review decision" : "Confirm local review decision"} onCancel={(event) => { event.preventDefault(); if (!busy) setDecision(null); }}>
      <h2>{decision === "approved" ? live ? "Approve this actual clean?" : "Approve this practice clean?" : live ? "Request corrections on this clean?" : "Request corrections locally?"}</h2><p>{property?.name} · {job.id} · {live ? "Current OPS submission" : `Local submission ${job.submission?.revision}`}</p>
      <p>{live ? "This writes the existing native cleaning job. No payment, guest message or booking sync is requested. It does not create an immutable submission history." : "This records a device only demonstration. It does not approve property readiness, notify a real cleaner or write RoyalSTR OPS."}</p>
      <div className="rc-review-heading"><button type="button" className="rc-review-button" disabled={busy} onClick={() => setDecision(null)}>Keep reviewing</button>
        <button type="button" className="rc-review-button rc-review-primary" disabled={busy} onClick={() => void saveDecision()}>{busy ? live ? "Verifying OPS outcome…" : "Verifying local save…" : live ? "Confirm OPS decision" : "Confirm local decision"}</button></div>
    </dialog>
    {selected && <OriginalViewer sourceMode={snapshot.mode} record={selected} close={() => setSelected(null)} />}
  </article>;
}
