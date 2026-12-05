import { useEffect, useRef, useState } from "react";
import { ArrowLeftIcon, ImageIcon, PrinterIcon, ShieldCheckIcon, XIcon } from "@phosphor-icons/react";
import type { MediaRecord } from "../services/practiceMedia";
import type { ManagerAdapter, ManagerJob, ManagerSnapshot } from "./model";
import { formatManagerDuration, formatManagerMoney, formatManagerTime, managerWorkStatus } from "./helpers";
import "./managerDetail.css";

interface Props {
  job: ManagerJob; snapshot: ManagerSnapshot; adapter: ManagerAdapter;
  navigate: (path: string) => void; refresh: () => void;
  registerNavigationGuard: (guard: (() => boolean) | null) => void;
}
function MediaTile({ record, onOpen, onFailure, onLoaded }: { record: MediaRecord; onOpen: (record: MediaRecord) => void; onFailure: () => void; onLoaded: (id: string) => void }) {
  const [src, setSrc] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const url = URL.createObjectURL(record.blob);
    setSrc(url); setFailed(false);
    return () => URL.revokeObjectURL(url);
  }, [record.blob]);
  return <button type="button" className="rc-review-photo" onClick={() => onOpen(record)} disabled={failed}>
    {failed ? <span>Original could not be displayed</span> : <img src={src || undefined} alt={record.caption || `Saved cleaning evidence: ${record.name}`} onLoad={() => onLoaded(record.id)} onError={() => { setFailed(true); onFailure(); }} />}
    <span>{record.caption || record.name}</span><small>Original saved on this device</small>
  </button>;
}
function OriginalViewer({ record, close }: { record: MediaRecord; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [src, setSrc] = useState("");
  useEffect(() => {
    const url = URL.createObjectURL(record.blob); setSrc(url);
    dialog.current?.showModal();
    return () => URL.revokeObjectURL(url);
  }, [record.blob]);
  return <dialog ref={dialog} className="rc-original-dialog" aria-label="Original cleaning photograph" onCancel={(event) => { event.preventDefault(); close(); }}>
    <button type="button" className="rc-review-button" onClick={close}><XIcon size={20} />Close original</button>
    <img src={src || undefined} alt={record.caption || record.name} />
    <p>{record.caption || record.name}</p><small>{record.type} · {Math.ceil(record.size / 1024)} KB · Original saved on this device. Not uploaded to OPS.</small>
  </dialog>;
}
export function ManagerCleanDetail({ job, snapshot, adapter, navigate, refresh, registerNavigationGuard }: Props) {
  const property = snapshot.properties.find((home) => home.id === job.propertyId);
  const cleaner = snapshot.cleaners.find((worker) => worker.id === job.cleanerId);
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
  const [online, setOnline] = useState(navigator.onLine);
  const pendingReview = adapter.hasPendingReview();
  const dirty = note !== initialNote.current || pendingReview || !!failedAttempt;
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const confirmation = useRef<HTMLDialogElement>(null);
  const reviewedRevision = useRef(job.revision);

  useEffect(() => {
    let current = true;
    setMediaLoading(true); setMediaError(""); setDisplayFailed(false); setLoadedPhotoIds(new Set());
    void adapter.getMedia(job.id).then((result) => {
      if (!current) return;
      if (result.ok) { setPhotos(result.value); setMediaError(""); }
      else { setPhotos([]); setMediaError(result.error); }
    }).catch(() => { if (current) setMediaError("Original device photos could not be read. Retry before reviewing."); })
      .finally(() => { if (current) setMediaLoading(false); });
    return () => { current = false; };
  }, [job.id, job.submission?.id, job.evidenceCount, adapter, mediaAttempt]);
  useEffect(() => {
    const connection = () => setOnline(navigator.onLine);
    window.addEventListener("online", connection); window.addEventListener("offline", connection);
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (dirty || busy) { event.preventDefault(); event.returnValue = ""; }
    };
    window.addEventListener("beforeunload", beforeUnload);
    registerNavigationGuard(() => {
      if (busy) { window.alert("Your review is being verified. Keep this view open until it finishes."); return false; }
      if (!dirtyRef.current) return true;
      if (!window.confirm("Your review note is not saved. Leave and discard this note?")) return false;
      dirtyRef.current = false;
      return true;
    });
    return () => {
      window.removeEventListener("online", connection); window.removeEventListener("offline", connection);
      window.removeEventListener("beforeunload", beforeUnload); registerNavigationGuard(null);
    };
  }, [dirty, busy, registerNavigationGuard]);
  useEffect(() => { if (decision) confirmation.current?.showModal(); else confirmation.current?.close(); }, [decision]);

  const referencePhotos = photos.filter((photo) => photo.scope === "reference");
  const goBack = () => {
    if (busy) return;
    navigate("/clean/manager/quality");
  };
  const openDecision = (status: "approved" | "changes_requested") => {
    setError(""); setNotice("");
    if (formRevision !== job.revision) { setError("This review record changed. Read the latest history and explicitly reconcile the current record before saving your retained note."); return; }
    if (failedAttempt || pendingReview) { setError("Explicitly retry the unverified review save before recording another decision. Its exact note and decision have been retained."); return; }
    if (status === "changes_requested" && !note.trim()) { setError("Explain what needs correcting before requesting changes."); return; }
    reviewedRevision.current = formRevision;
    setDecision(status);
  };
  const saveDecision = async () => {
    if (!decision || busy) return;
    if (!navigator.onLine) { setError("Reconnect before saving a review. No decision was recorded."); setDecision(null); return; }
    setBusy(true); setError("");
    try {
      const result = await adapter.review({ jobId: job.id, status: decision, note, expectedRevision: reviewedRevision.current });
      if (!result.ok) { setError(result.error); if (result.code === "storage") setFailedAttempt({ status: decision, note }); return; }
      initialNote.current = note;
      setFormRevision(result.value.jobs.find((record) => record.id === job.id)?.revision || formRevision);
      setNotice(decision === "approved" ? "Approved in local practice only. Property readiness is still unknown." : "Corrections requested in local practice only. The original is preserved. No live correction assignment or notification was sent.");
      refresh();
    } catch { setFailedAttempt({ status: decision, note }); setError("The review outcome could not be verified. Explicitly retry the retained save. Your note remains here."); }
    finally { setBusy(false); setDecision(null); }
  };
  const retryReview = async () => {
    if ((!failedAttempt && !adapter.hasPendingReview()) || busy || !navigator.onLine) return;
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
  const canReview = job.canReview && !mediaLoading && !mediaError && !displayFailed && online && !busy && !failedAttempt && !pendingReview;
  const originalsDisplayed = !mediaLoading && !mediaError && !displayFailed && photos.every((record) => record.scope === "hero" || loadedPhotoIds.has(record.id));
  const groupedPhotos = (ids: string[]) => photos.filter((photo) => ids.includes(photo.id));
  const renderPhotos = (ids: string[]) => <div className="rc-review-photos">
    {groupedPhotos(ids).map((photo) => <MediaTile key={photo.id} record={photo} onOpen={setSelected} onFailure={() => setDisplayFailed(true)} onLoaded={photoLoaded} />)}
    {ids.filter((id) => !photos.some((photo) => photo.id === id)).map((id) => <p className="rc-review-warning" key={id}>An associated original is unavailable. Retry device storage.</p>)}
    {!ids.length && <p className="rc-review-muted">No associated saved photographs.</p>}
  </div>;

  return <article className="rc-clean-detail">
    <div className="rc-review-heading"><button type="button" className="rc-review-button" onClick={goBack}><ArrowLeftIcon size={18} />Back to quality control</button>
      <button type="button" className="rc-review-button" onClick={() => window.print()} disabled={!job.submission || dirty || busy || !originalsDisplayed || !!failedAttempt}><PrinterIcon size={18} />Print cleaning report</button></div>
    {job.submission && !originalsDisplayed && <p className="rc-review-muted">Printing waits for the saved original photographs to load and display.</p>}
    <header className="rc-review-card">
      <p className="rc-review-eyebrow">CLEANING REPORT · LOCAL PRACTICE</p><h1>{property?.name || "Property unavailable"}</h1>
      <p>{cleaner?.name || "Unassigned"} · {formatManagerTime(job.scheduledStartAt, zone, true)}</p>
      <p className="rc-review-muted">Job {job.id} · {job.submission ? `Local submission ${job.submission.revision}` : "No saved final submission"}</p>
      <div className="rc-review-states"><span>Attendance: {job.attendance ? job.attendance.endedAt ? "Clocked out locally" : "Active local clock" : "Not checked in"}</span>
        <span>Submission: {job.submission ? "Finished on this device" : "Not submitted"}</span>
        <span>QC: {job.review?.status === "approved" ? "Approved in practice" : job.review?.status === "changes_requested" ? "Corrections requested locally" : job.submission ? "Awaiting practice review" : "Not applicable"}</span>
        <span>Property readiness: Unknown</span></div>
      <p className="rc-review-warning">{managerWorkStatus(job)}. These records are not shared with RoyalSTR or KDABRA. Attendance is not verified and no real notification has been sent.</p>
    </header>
    {(mediaError || displayFailed) && <div className="rc-review-warning" role="alert"><p>{mediaError || "An original could not be displayed. Review is blocked until it can be verified."}</p><button type="button" className="rc-review-button" onClick={() => setMediaAttempt((value) => value + 1)}>Retry original photographs</button></div>}
    {mediaLoading && <p role="status">Reading saved original photographs…</p>}
    {!job.submission && <p className="rc-review-warning">This is scheduled or active practice work, not a completed cleaning report. Any saved evidence below is device work only. Review becomes available after the cleaner finishes the protected workflow.</p>}

    <section className="rc-review-card"><h2>Rooms and photographic evidence</h2>
      {job.rooms.length ? job.rooms.map((room) => <section key={room.id} className="rc-review-room">
        <div className="rc-review-heading"><h3>{room.name}</h3><span className="rc-review-pill">{room.status === "done" ? "Done" : room.status === "in_progress" ? "In progress" : "Not started"}</span></div>
        <p>{room.instructions}</p>
        <div className="rc-comparison">
          <div><h4>Reference · not cleaning evidence</h4>
            {referencePhotos.filter((photo) => photo.key === room.id).map((photo) => <MediaTile key={photo.id} record={photo} onOpen={setSelected} onFailure={() => setDisplayFailed(true)} onLoaded={photoLoaded} />)}
            {!referencePhotos.some((photo) => photo.key === room.id) && room.references.map((reference) => <figure key={reference.src}><img src={reference.src} alt={reference.alt} /><figcaption>{reference.caption}</figcaption></figure>)}
            {!referencePhotos.some((photo) => photo.key === room.id) && !room.references.length && <p className="rc-review-muted"><ImageIcon size={21} />No reference photograph configured.</p>}
          </div><div><h4>Actual saved cleaning photographs</h4>{renderPhotos(room.photoIds)}</div>
        </div>
        <ul className="rc-review-checks">{room.checks.map((check) => <li key={check.id}><span>{check.checked ? "Complete" : "Not checked"}</span>{check.label}</li>)}</ul>
        <p className="rc-review-notes"><strong>Cleaner notes</strong>{room.notes || "No recorded note."}</p>
      </section>) : <p className="rc-review-muted">This practice appointment has no linked room workflow. Real configured rooms require the existing OPS mapping.</p>}
    </section>
    <div className="rc-review-columns">
      <section className="rc-review-card"><h2>Inventory observations</h2>{job.inventory.length ? job.inventory.map((item) => <div className="rc-review-item" key={item.id}><h3>{item.name}</h3>
        <p>Expected {item.expected} {item.unit} · Recorded {item.actual === null ? "Not counted" : `${item.actual} ${item.unit}`}</p>
        {item.low && <span className="rc-review-pill">Shortage recorded</span>}<p>{item.note || "No inventory note."}</p>{renderPhotos(item.photoIds)}
      </div>) : <p>No recorded observations.</p>}<p className="rc-review-muted">Historical counts are not current property stock.</p></section>
      <section className="rc-review-card"><h2>Maintenance and reported issues</h2>{job.issues.length ? job.issues.map((issue) => <div className="rc-review-item" key={issue.id}>
        <h3>{issue.location}</h3><span className="rc-review-pill">{issue.urgency === "urgent" ? "Urgent issue" : "Routine issue"}</span><p>{issue.category} · {issue.note}</p>
        <small>{formatManagerTime(issue.createdAt, zone, true)}</small>{renderPhotos(issue.photoIds)}
        <p className="rc-review-muted">{issue.safetyAcknowledged ? "Cleaner safety notice acknowledged locally" : "No safety acknowledgement recorded"}. Management notification and resolution are not connected.</p>
      </div>) : <p>No issues in this saved record.</p>}</section>
    </div>
    <section className="rc-review-card"><h2>Purchases and original receipts</h2>{job.purchases.length ? job.purchases.map((purchase) => <div className="rc-review-item" key={purchase.id}>
      <h3>{purchase.description}</h3><p>{purchase.quantity} purchased · {formatManagerMoney(purchase.amountMinor, purchase.currency)}</p><p>Updated count recorded: {purchase.actualQuantity}</p><p>{purchase.note}</p>{renderPhotos(purchase.photoIds)}
    </div>) : <p>No saved purchases or receipt records.</p>}<p className="rc-review-muted">A purchase is not reimbursement approval or payment. No inventory adjustment occurs during this review.</p></section>
    <section className="rc-review-card"><h2>Before You Leave</h2><ul className="rc-review-checks">{job.finalChecks.map((check) => <li key={check.id}><span>{check.checked ? "Complete" : "Not checked"}</span>{check.label}</li>)}</ul>{!job.finalChecks.length && <p>No departure checks configured for this practice appointment.</p>}</section>
    <section className="rc-review-card"><h2>Attendance, duration and fees</h2><dl className="rc-review-times">
      <div><dt>Clock in</dt><dd>{formatManagerTime(job.attendance?.startedAt || null, zone, true)}</dd></div>
      <div><dt>Clock out</dt><dd>{formatManagerTime(job.attendance?.endedAt || null, zone, true)}</dd></div>
      <div><dt>Recorded duration</dt><dd>{formatManagerDuration(job.attendance?.durationSeconds ?? null)}</dd></div>
      <div><dt>Local final submission</dt><dd>{formatManagerTime(job.submission?.firstSubmittedAt || null, zone, true)}</dd></div>
      <div><dt>Recorded cleaning fee</dt><dd>{formatManagerMoney(job.feeMinor, job.currency)}</dd></div>
      <div><dt>Payment status</dt><dd>Not connected</dd></div>
    </dl><p className="rc-review-muted">Device timestamps only. Duration is not a wage calculation. No continuous location history is collected.</p></section>
    <section className="rc-review-card"><h2>Preserved review history</h2>{[...job.reviewHistory, ...(job.review ? [job.review] : [])].map((review, index) => <div className="rc-review-item" key={`${review.at}-${index}`}>
      <strong>{review.status === "approved" ? "Approved in local practice" : review.status === "changes_requested" ? "Corrections requested locally" : "Awaiting local review"}</strong>
      <p>{review.note || "No review note."}</p><small>{formatManagerTime(review.at, zone, true)} · Unauthenticated practice manager</small>
    </div>)}{!job.review && <p>No local review decision.</p>}<p className="rc-review-muted">Original submissions remain locked. A correction request does not implement a live correction or resubmission cycle.</p></section>
    <section className="rc-review-card rc-review-actions" aria-labelledby="rc-review-title"><h2 id="rc-review-title"><ShieldCheckIcon size={24} />Quality control</h2>
      <label htmlFor="rc-manager-note">Review note or required correction reason</label><textarea id="rc-manager-note" maxLength={2000} rows={4} value={note} onChange={(event) => setNote(event.target.value)} disabled={busy || !!failedAttempt || pendingReview} placeholder="Describe the required correction or add a review note." />
      {dirty && <p className="rc-review-muted">This note is not saved until a review decision succeeds.</p>}
      {formRevision !== job.revision && !failedAttempt && !pendingReview && <div className="rc-review-warning" role="alert"><p>The review record changed. Your note was retained, not silently applied to the newer record. Read the current history above before continuing.</p><button type="button" className="rc-review-button" disabled={busy} onClick={() => { setFormRevision(job.revision); initialNote.current = job.review?.note || ""; setError(""); }}>Use latest record and keep my note</button></div>}
      {(failedAttempt || pendingReview) && <div className="rc-review-warning" role="alert"><p>An exact local review save is unverified. The attempted note and decision are retained; no new decision can be made until recovery is verified.</p><button type="button" className="rc-review-button" disabled={busy || !online} onClick={() => void retryReview()}>Retry unverified review save</button></div>}
      {error && <p className="rc-review-warning" role="alert">{error}</p>}{notice && <p className="rc-review-notice" role="status">{notice}</p>}
      {!online && <p className="rc-review-warning">Review actions are unavailable offline.</p>}
      {!job.canReview && <p className="rc-review-muted">{job.submission ? "Review requires a readable current record and its saved originals." : "Finish the assigned cleaner workflow before reviewing."}</p>}
      <div className="rc-review-heading"><button type="button" className="rc-review-button rc-review-primary" disabled={!canReview} onClick={() => openDecision("approved")}>Approve in local practice</button>
        <button type="button" className="rc-review-button" disabled={!canReview} onClick={() => openDecision("changes_requested")}>Request corrections locally</button></div>
    </section>
    <dialog ref={confirmation} className="rc-review-confirm" aria-label="Confirm local review decision" onCancel={(event) => { event.preventDefault(); if (!busy) setDecision(null); }}>
      <h2>{decision === "approved" ? "Approve this practice clean?" : "Request corrections locally?"}</h2><p>{property?.name} · {job.id} · Local submission {job.submission?.revision}</p>
      <p>This records a device only demonstration. It does not approve property readiness, notify a real cleaner or write RoyalSTR OPS.</p>
      <div className="rc-review-heading"><button type="button" className="rc-review-button" disabled={busy} onClick={() => setDecision(null)}>Keep reviewing</button>
        <button type="button" className="rc-review-button rc-review-primary" disabled={busy} onClick={() => void saveDecision()}>{busy ? "Verifying local save…" : "Confirm local decision"}</button></div>
    </dialog>
    {selected && <OriginalViewer record={selected} close={() => setSelected(null)} />}
  </article>;
}
