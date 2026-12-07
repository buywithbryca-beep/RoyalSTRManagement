// TenOuttaTen photo first Quality Control (Dec 6, 2026). One scrolling page per clean: each room shows How it should
// look beside what the cleaner sent (original and correction photos kept apart), its checklist, issues and KDABRA
// assessments, and a result. Standalone inspections walk a home's rooms without a clean. History lives in qc_reviews.
import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CameraIcon, CaretRightIcon, CheckIcon, PlusIcon, XIcon } from "@phosphor-icons/react";
import { convertPhotoToJpeg } from "../analyzer/mediaProcessing";

type Go = (p?: string) => void;
type Nav = (path: string) => void;
const fmtDay = (iso: string, tz?: string) => new Date(iso).toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric", timeZone: tz });
const fmtTime = (iso: string, tz?: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).replace(":00", "");
const nice = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
const DECISION: Record<string, { label: string; tone: string }> = {
  approved: { label: "Approved", tone: "green" }, corrections: { label: "Sent back", tone: "amber" }, pass: { label: "Passed", tone: "green" }, needs_work: { label: "Needs work", tone: "red" },
};
const RESULT: Record<string, string> = { pass: "Looks right", fix: "Needs fixing", na: "Not needed" };

/** Signed links for many files at once, per bucket. */
function useSignedMany(client: SupabaseClient, bucket: string, paths: string[]) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const key = paths.join("|");
  useEffect(() => {
    let live = true;
    const list = paths.filter(Boolean);
    if (!list.length) { setUrls({}); return; }
    void client.storage.from(bucket).createSignedUrls(list, 3600).then(({ data }) => {
      if (!live) return;
      const m: Record<string, string> = {};
      for (const d of data ?? []) if (d.path && d.signedUrl) m[d.path] = d.signedUrl;
      setUrls(m);
    });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, bucket, key]);
  return urls;
}
function Shot({ url, label, tone }: { url?: string; label?: string; tone?: string }) {
  if (!url) return <span className="qc-shot qc-shot-blank" />;
  return <a className="qc-shot" href={url} target="_blank" rel="noreferrer"><img src={url} alt={label ?? ""} loading="lazy" />{label && <b className={`qc-tag ${tone ?? ""}`}>{label}</b>}</a>;
}
function Err({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (text) ref.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }, [text]);
  return text ? <p ref={ref} className="practice-error" role="alert">{text}</p> : null;
}
function ResultPicker({ value, onChange, disabled }: { value: string | null; onChange: (v: string | null) => void; disabled?: boolean }) {
  return (
    <div className="qc-result" role="group" aria-label="Result">
      {(["pass", "fix", "na"] as const).map((k) => (
        <button key={k} type="button" disabled={disabled} className={`qc-r qc-r-${k}${value === k ? " on" : ""}`} onClick={() => onChange(value === k ? null : k)}>{RESULT[k]}</button>
      ))}
    </div>
  );
}

// ---------- Quality home ----------
type Waiting = { id: string; status: string; scheduled_start: string; submitted_at: string | null; readiness: string | null; properties: { name: string; timezone: string } | null; cleaner: { full_name: string | null } | null; company: { full_name: string | null } | null };
export function QualityPage({ client, go }: { client: SupabaseClient; go: Go }) {
  const [view, setView] = useState<"waiting" | "inspections" | "history">(() => (new URLSearchParams(window.location.search).get("view") as never) || "waiting");
  const [waiting, setWaiting] = useState<Waiting[] | null>(null);
  const [homes, setHomes] = useState<{ id: string; name: string }[]>([]);
  const [open, setOpen] = useState<{ id: string; created_at: string; properties: { name: string } | null }[]>([]);
  const [home, setHome] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void client.from("jobs").select("id,status,scheduled_start,submitted_at,readiness,properties(name,timezone),cleaner:profiles!jobs_cleaner_id_fkey(full_name),company:rs_contacts!jobs_company_id_fkey(full_name)").in("status", ["awaiting_qc", "not_guest_ready"]).order("submitted_at").then(({ data }) => setWaiting((data ?? []) as unknown as Waiting[]));
    void client.from("properties").select("id,name").is("archived_at", null).order("name").then(({ data }) => { setHomes((data ?? []) as typeof homes); });
    void client.from("qc_reviews").select("id,created_at,properties(name)").eq("kind", "inspection").eq("status", "open").order("created_at", { ascending: false }).then(({ data }) => setOpen((data ?? []) as unknown as typeof open));
  }, [client]);
  const start = async () => {
    setBusy(true); setError("");
    const { data, error } = await client.rpc("tot_qc_start_inspection", { p_property: home });
    setBusy(false);
    if (error) setError(error.message); else go(`review/inspection/${data as string}`);
  };
  return (
    <>
      <div className="tot-pagehead"><div><p className="eyebrow">QUALITY CONTROL</p><h1>Quality</h1><p className="section-description">Review cleans photo by photo against each home's standard, or inspect a home on its own.</p></div></div>
      <div className="tot-seg">{(["waiting", "inspections", "history"] as const).map((k) => <button key={k} type="button" className={view === k ? "active" : ""} onClick={() => setView(k)}>{{ waiting: `To review${waiting?.length ? ` (${waiting.length})` : ""}`, inspections: "Inspections", history: "History" }[k]}</button>)}</div>
      <Err text={error} />
      {view === "waiting" && (waiting === null ? <p className="section-description">Loading…</p> : waiting.length ? <div className="tot-rows">{waiting.map((j) => (
        <button type="button" className="tot-row" key={j.id} onClick={() => go(`review/clean/${j.id}`)}>
          <span><strong>{j.properties?.name}</strong><small>{fmtDay(j.scheduled_start, j.properties?.timezone)} · {j.cleaner?.full_name ?? j.company?.full_name ?? "No cleaner"}{j.readiness ? ` · ${nice(j.readiness)}` : ""}</small></span>
          <span className={`tot-chip s-${j.status}`}>{j.status === "not_guest_ready" ? "Not guest ready" : "Waiting"}</span><CaretRightIcon size={18} />
        </button>
      ))}</div> : <p className="section-description">Nothing waiting. Submitted cleans show up here.</p>)}
      {view === "inspections" && (
        <>
          <section className="section-preview flow-section">
            <h2>Start an inspection</h2>
            <p className="section-description">Walk a home room by room against its standard, without a clean. Use it for spot checks, owner visits or before a big booking.</p>
            <div className="team-join"><select value={home} onChange={(e) => setHome(e.target.value)}><option value="">Choose a home…</option>{homes.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select>
              <button type="button" className="primary-button hub-auto" disabled={busy || !home} onClick={() => void start()}><PlusIcon size={18} />Start</button></div>
          </section>
          {open.length > 0 && <section className="tot-section"><h2>In progress</h2><div className="tot-rows">{open.map((o) => (
            <button type="button" className="tot-row" key={o.id} onClick={() => go(`review/inspection/${o.id}`)}><span><strong>{o.properties?.name}</strong><small>Started {fmtDay(o.created_at)}</small></span><CaretRightIcon size={18} /></button>
          ))}</div></section>}
        </>
      )}
      {view === "history" && <QcHistory client={client} go={go} filters />}
    </>
  );
}

// ---------- History (also used on homes, people and companies) ----------
type HistRow = { id: string; kind: string; decision: string | null; status: string; created_at: string; completed_at: string | null; cleaner_note: string | null; internal_note: string | null; job_id: string | null; property_id: string; cleaner_id: string | null; company_id: string | null; properties: { name: string; timezone: string } | null; cleaner: { full_name: string | null } | null; qc_review_rooms: { result: string | null }[] };
export function QcHistory({ client, go, propertyId, cleanerId, companyId, filters }: { client: SupabaseClient; go: Go; propertyId?: string; cleanerId?: string; companyId?: string; filters?: boolean }) {
  const [rows, setRows] = useState<HistRow[] | null>(null);
  const [home, setHome] = useState(propertyId ?? "");
  const [kind, setKind] = useState("");
  const [homes, setHomes] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => { if (filters) void client.from("properties").select("id,name").order("name").then(({ data }) => setHomes((data ?? []) as typeof homes)); }, [client, filters]);
  useEffect(() => {
    let q = client.from("qc_reviews").select("id,kind,decision,status,created_at,completed_at,cleaner_note,internal_note,job_id,property_id,cleaner_id,company_id,properties(name,timezone),cleaner:profiles!qc_reviews_cleaner_id_fkey(full_name),qc_review_rooms(result)").order("created_at", { ascending: false }).limit(200);
    if (home) q = q.eq("property_id", home);
    if (cleanerId) q = q.eq("cleaner_id", cleanerId);
    if (companyId) q = q.eq("company_id", companyId);
    if (kind) q = q.eq("kind", kind);
    void q.then(({ data }) => setRows((data ?? []) as unknown as HistRow[]));
  }, [client, home, cleanerId, companyId, kind]);
  return (
    <section className="tot-section">
      {filters && <div className="team-join">
        <select value={home} onChange={(e) => setHome(e.target.value)}><option value="">All homes</option>{homes.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select>
        <select value={kind} onChange={(e) => setKind(e.target.value)}><option value="">Reviews and inspections</option><option value="clean">Clean reviews</option><option value="inspection">Inspections</option></select>
      </div>}
      {!filters && <h2>Quality history</h2>}
      {rows === null ? <p className="section-description">Loading…</p> : rows.length ? <div className="tot-rows">{rows.map((r) => {
        const d = r.decision ? DECISION[r.decision] : { label: "In progress", tone: "blue" };
        const fix = r.qc_review_rooms.filter((x) => x.result === "fix").length;
        return (
          <button type="button" className="tot-row" key={r.id} onClick={() => go(r.kind === "clean" && r.job_id ? `review/clean/${r.job_id}` : `review/inspection/${r.id}`)}>
            <span><strong>{r.kind === "inspection" ? "Inspection" : "Clean review"} · {r.properties?.name}</strong>
              <small>{fmtDay(r.created_at, r.properties?.timezone)}{r.cleaner?.full_name ? ` · ${r.cleaner.full_name}` : ""}{fix ? ` · ${fix} room${fix === 1 ? "" : "s"} to fix` : ""}{r.cleaner_note ? ` · ${r.cleaner_note}` : ""}</small></span>
            <b className={`ops-pill p-${d.tone}`}>{d.label}</b><CaretRightIcon size={18} />
          </button>
        );
      })}</div> : <p className="section-description">No reviews yet.</p>}
    </section>
  );
}

// ---------- Clean review ----------
type Sec = { id: string; title: string; status: string; not_applicable: boolean; notes: string | null; position: number; source_section_id: string | null; reopened_at: string | null };
type Item = { id: string; job_section_id: string; label: string; checked: boolean; required: boolean; kind: string };
type Pic = { id: string; job_section_id: string | null; issue_id: string | null; storage_path: string; caption: string | null; uploaded_at: string; photo_type: string };
type Ref = { section_id: string; storage_path: string; media_kind: string | null; caption: string | null };
type Iss = { id: string; category: string; urgency: string; notes: string | null; section_label: string | null; job_section_id: string | null; status: string };
type Ev = { id: string; item_name: string; kind: string; quantity: number | null; note: string | null; photo_path: string | null; created_at: string };
type Run = { id: string; amount: number; store: string | null; note: string | null; item_photo_path: string | null; receipt_photo_path: string | null };
type Asmt = { id: string; created_at: string; data: { condition?: string; urgency?: string; system?: string; tot?: { job_section_id?: string | null; room?: string | null } } };
type Rev = { id: string; decision: string | null; cleaner_note: string | null; internal_note: string | null; created_at: string; qc_review_rooms: { job_section_id: string | null; title: string; result: string | null; note: string | null }[] };
type CleanData = {
  job: { id: string; status: string; property_id: string; scheduled_start: string; scheduled_end: string; checked_in_at: string | null; checked_out_at: string | null; submitted_at: string | null; readiness: string | null; readiness_note: string | null; incomplete_reason: string | null; qc_at: string | null; properties: { name: string; timezone: string } | null; cleaner: { full_name: string | null } | null; company: { full_name: string | null } | null };
  secs: Sec[]; items: Item[]; pics: Pic[]; refs: Ref[]; issues: Iss[]; events: Ev[]; runs: Run[]; asmts: Asmt[]; reviews: Rev[];
};

export function QcClean({ client, jobId, go, navigate }: { client: SupabaseClient; jobId: string; go: Go; navigate: Nav }) {
  const [d, setD] = useState<CleanData | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [marks, setMarks] = useState<Record<string, { result: string | null; note: string }>>({});
  const [toCleaner, setToCleaner] = useState("");
  const [internal, setInternal] = useState("");
  const [done, setDone] = useState("");
  const load = useCallback(async () => {
    const [j, s, it, p, i, e, r, a, v] = await Promise.all([
      client.from("jobs").select("id,status,property_id,scheduled_start,scheduled_end,checked_in_at,checked_out_at,submitted_at,readiness,readiness_note,incomplete_reason,qc_at,properties(name,timezone),cleaner:profiles!jobs_cleaner_id_fkey(full_name),company:rs_contacts!jobs_company_id_fkey(full_name)").eq("id", jobId).maybeSingle(),
      client.from("job_sections").select("id,title,status,not_applicable,notes,position,source_section_id,reopened_at").eq("job_id", jobId).order("position"),
      client.from("job_items").select("id,job_section_id,label,checked,required,kind").eq("job_id", jobId).order("position"),
      client.from("photos").select("id,job_section_id,issue_id,storage_path,caption,uploaded_at,photo_type").eq("job_id", jobId).order("uploaded_at"),
      client.from("issues").select("id,category,urgency,notes,section_label,job_section_id,status").eq("job_id", jobId).order("created_at"),
      client.from("supply_events").select("id,item_name,kind,quantity,note,photo_path,created_at").eq("job_id", jobId).order("created_at"),
      client.from("supply_runs").select("id,amount,store,note,item_photo_path,receipt_photo_path").eq("job_id", jobId),
      client.from("rs_observations").select("id,created_at,data").eq("kind", "assessment").is("property_id", null).eq("data->tot->>job_id", jobId).eq("data->tot->>saved_to_room", "true").order("created_at"),
      client.from("qc_reviews").select("id,decision,cleaner_note,internal_note,created_at,qc_review_rooms(job_section_id,title,result,note)").eq("job_id", jobId).order("created_at"),
    ]);
    if (!j.data) { setError("This clean was not found."); return; }
    const secs = (s.data ?? []) as Sec[];
    const src = secs.map((x) => x.source_section_id).filter(Boolean) as string[];
    const refs = src.length ? ((await client.from("reference_photos").select("section_id,storage_path,media_kind,caption").in("section_id", src).order("position")).data ?? []) as Ref[] : [];
    setD({ job: j.data as unknown as CleanData["job"], secs, items: (it.data ?? []) as Item[], pics: (p.data ?? []) as Pic[], refs, issues: (i.data ?? []) as Iss[], events: (e.data ?? []) as Ev[], runs: (r.data ?? []) as Run[], asmts: (a.data ?? []) as Asmt[], reviews: (v.data ?? []) as Rev[] });
  }, [client, jobId]);
  useEffect(() => { void load(); }, [load]);
  const picUrls = useSignedMany(client, "job-photos", d?.pics.map((p) => p.storage_path) ?? []);
  const refUrls = useSignedMany(client, "reference-photos", d?.refs.filter((r) => r.media_kind !== "video").map((r) => r.storage_path) ?? []);
  const invUrls = useSignedMany(client, "inventory", d?.events.map((e) => e.photo_path ?? "").filter(Boolean) ?? []);
  const rcptUrls = useSignedMany(client, "receipts", d?.runs.flatMap((r) => [r.item_photo_path ?? "", r.receipt_photo_path ?? ""]).filter(Boolean) ?? []);
  const roomRefs = useRef<Record<string, HTMLElement | null>>({});
  if (!d) return <><button type="button" className="text-button tot-back" onClick={() => go("review")}>Quality</button>{error ? <Err text={error} /> : <p className="section-description">Opening…</p>}</>;
  const j = d.job, tz = j.properties?.timezone;
  const reviewable = ["awaiting_qc", "not_guest_ready", "approved"].includes(j.status) && !!j.submitted_at;
  const reviewTimes = d.reviews.map((r) => r.created_at);
  const stage = (p: Pic) => { const before = reviewTimes.filter((t) => t < p.uploaded_at).length; return before === 0 ? { label: "Original", tone: "" } : { label: `Correction ${before}`, tone: "fix" }; };
  const fixCount = Object.values(marks).filter((m) => m.result === "fix").length;
  const decide = async (decision: "approve" | "corrections") => {
    setBusy(true); setError(""); setDone("");
    const rooms = Object.entries(marks).map(([job_section_id, m]) => ({ job_section_id, result: m.result, note: m.note }));
    const { error } = await client.rpc("tot_qc_review_clean", { p_job: jobId, p_decision: decision, p_cleaner_note: toCleaner, p_internal_note: internal, p_rooms: rooms });
    setBusy(false);
    if (error) setError(error.message); else { setDone(decision === "approve" ? "Approved." : "Sent back. Only the rooms marked Needs fixing reopen for the cleaner."); setMarks({}); setToCleaner(""); setInternal(""); await load(); }
  };
  const last = d.reviews.at(-1);
  return (
    <>
      <button type="button" className="text-button tot-back" onClick={() => go("review")}>Quality</button>
      <div className="tot-pagehead"><div><p className="eyebrow">{fmtDay(j.scheduled_start, tz)} · {fmtTime(j.scheduled_start, tz)} to {fmtTime(j.scheduled_end, tz)}</p><h1>{j.properties?.name}</h1>
        <p className="section-description">{j.cleaner?.full_name ?? "No cleaner"}{j.company?.full_name ? ` (${j.company.full_name})` : ""}{j.checked_in_at ? ` · started ${fmtTime(j.checked_in_at, tz)}` : ""}{j.checked_out_at ? ` · finished ${fmtTime(j.checked_out_at, tz)}` : ""}{j.readiness ? ` · cleaner says ${nice(j.readiness).toLowerCase()}` : ""}</p>
        {(j.readiness_note || j.incomplete_reason) && <p className="room-guidance">{j.readiness_note}{j.incomplete_reason ? ` Not finished: ${j.incomplete_reason}` : ""}</p>}</div>
        <button type="button" className="secondary-button hub-auto" onClick={() => go(`cleans/${jobId}`)}>Clean details</button></div>
      {last && <p className={`qc-last p-${DECISION[last.decision ?? ""]?.tone ?? "grey"}`}>{DECISION[last.decision ?? ""]?.label ?? "Reviewed"} {fmtDay(last.created_at, tz)} at {fmtTime(last.created_at, tz)}{last.cleaner_note ? `: ${last.cleaner_note}` : ""}</p>}
      <nav className="qc-jump" aria-label="Rooms">{d.secs.map((s) => <button key={s.id} type="button" className={marks[s.id]?.result ? `on qc-j-${marks[s.id].result}` : ""} onClick={() => roomRefs.current[s.id]?.scrollIntoView({ behavior: "smooth", block: "start" })}>{s.title}</button>)}</nav>
      {d.secs.map((s) => {
        const refs = d.refs.filter((r) => r.section_id === s.source_section_id && r.media_kind !== "video");
        const pics = d.pics.filter((p) => p.job_section_id === s.id && !p.issue_id);
        const items = d.items.filter((x) => x.job_section_id === s.id && x.kind !== "photo");
        const issues = d.issues.filter((x) => x.job_section_id === s.id);
        const asmts = d.asmts.filter((x) => x.data.tot?.job_section_id === s.id);
        const prev = d.reviews.flatMap((r) => r.qc_review_rooms.filter((x) => x.job_section_id === s.id && (x.result || x.note)).map((x) => ({ ...x, at: r.created_at })));
        const m = marks[s.id] ?? { result: null, note: "" };
        return (
          <section className="section-preview flow-section qc-room" key={s.id} ref={(el) => { roomRefs.current[s.id] = el; }}>
            <div className="inv-head"><h2>{s.title}</h2><span className={`ops-pill p-${s.not_applicable ? "grey" : s.status === "completed" ? "green" : "amber"}`}>{s.not_applicable ? "Not needed" : s.status === "completed" ? "Done" : "Not done"}</span></div>
            {s.notes && <p className="room-guidance">Cleaner: {s.notes}</p>}
            <div className="qc-compare">
              <div><h3>How it should look</h3><div className="qc-grid">{refs.length ? refs.map((r) => <Shot key={r.storage_path} url={refUrls[r.storage_path]} />) : <p className="section-description">No reference photo for this room.</p>}</div></div>
              <div><h3>What was sent</h3><div className="qc-grid">{pics.length ? pics.map((p) => { const st = stage(p); return <Shot key={p.id} url={picUrls[p.storage_path]} label={`${st.label} · ${fmtTime(p.uploaded_at, tz)}`} tone={st.tone} />; }) : <p className="section-description">No photos.</p>}</div></div>
            </div>
            {items.length > 0 && <ul className="qc-check">{items.map((x) => <li key={x.id} className={x.checked ? "ok" : "no"}>{x.checked ? <CheckIcon size={16} weight="bold" /> : <XIcon size={16} weight="bold" />}{x.label}</li>)}</ul>}
            {issues.map((x) => <p key={x.id} className="qc-flag">Issue: {nice(x.category)} · {nice(x.urgency)}{x.notes ? `. ${x.notes}` : ""}</p>)}
            {asmts.map((a) => <button key={a.id} type="button" className="qc-flag qc-link" onClick={() => navigate(`/clean/analyzer/${a.id}`)}>KDABRA: {a.data.condition ?? "Assessment"}{a.data.urgency ? ` · ${a.data.urgency} urgency` : ""}</button>)}
            {prev.map((x, i) => <p key={i} className="section-description">Earlier review {fmtDay(x.at, tz)}: {x.result ? RESULT[x.result] : ""}{x.note ? `. ${x.note}` : ""}</p>)}
            {reviewable && <>
              <ResultPicker value={m.result} disabled={busy} onChange={(v) => setMarks({ ...marks, [s.id]: { ...m, result: v } })} />
              {m.result === "fix" && <label className="tot-field">What to fix<input value={m.note} onChange={(e) => setMarks({ ...marks, [s.id]: { ...m, note: e.target.value } })} placeholder="Streaks on the mirror" /></label>}
            </>}
          </section>
        );
      })}
      {d.issues.some((x) => !x.job_section_id) && <section className="section-preview flow-section"><h2>Other issues</h2>{d.issues.filter((x) => !x.job_section_id).map((x) => <div className="tot-room-result" key={x.id}><p><strong>{nice(x.category)}</strong> · {nice(x.urgency)}{x.section_label ? ` · ${x.section_label}` : ""}</p>{x.notes && <p>{x.notes}</p>}<div className="qc-grid">{d.pics.filter((p) => p.issue_id === x.id).map((p) => <Shot key={p.id} url={picUrls[p.storage_path]} />)}</div></div>)}</section>}
      {d.events.length > 0 && <section className="section-preview flow-section"><h2>Supplies</h2><div className="qc-events">{d.events.map((e) => (
        <div key={e.id} className="qc-event">{e.photo_path ? <Shot url={invUrls[e.photo_path]} /> : null}<span><strong>{e.item_name}</strong><small>{e.kind === "restock" ? "Restocked" : e.note === "Out of stock" ? "Reported out" : e.note === "Running low" ? "Reported low" : e.quantity == null ? "Checked" : `Counted ${e.quantity}`}</small></span></div>
      ))}</div></section>}
      {d.runs.length > 0 && <section className="section-preview flow-section"><h2>Purchases</h2>{d.runs.map((r) => <div className="tot-room-result" key={r.id}><p><strong>${Number(r.amount).toFixed(2)}</strong> {r.store ?? ""}{r.note ? ` · ${r.note}` : ""}</p><div className="qc-grid">{r.item_photo_path && <Shot url={rcptUrls[r.item_photo_path]} label="Item" />}{r.receipt_photo_path && <Shot url={rcptUrls[r.receipt_photo_path]} label="Receipt" />}</div></div>)}</section>}
      {d.asmts.some((a) => !a.data.tot?.job_section_id) && <section className="section-preview flow-section"><h2>KDABRA assessments</h2>{d.asmts.filter((a) => !a.data.tot?.job_section_id).map((a) => <button key={a.id} type="button" className="tot-row" onClick={() => navigate(`/clean/analyzer/${a.id}`)}><span><strong>{a.data.condition ?? "Assessment"}</strong><small>{[a.data.system, a.data.urgency ? `${a.data.urgency} urgency` : ""].filter(Boolean).join(" · ")}</small></span><CaretRightIcon size={18} /></button>)}</section>}
      {reviewable ? (
        <section className="section-preview flow-section qc-decide">
          <h2>Decision</h2>
          <p className="section-description">{fixCount ? `${fixCount} room${fixCount === 1 ? "" : "s"} marked Needs fixing. Send back reopens only those rooms.` : "Mark rooms above, or write what needs fixing."}</p>
          <label className="tot-field">Note to the cleaner<textarea rows={2} value={toCleaner} onChange={(e) => setToCleaner(e.target.value)} /></label>
          <label className="tot-field">Management note (never shown to the cleaner or an owner)<textarea rows={2} value={internal} onChange={(e) => setInternal(e.target.value)} /></label>
          <Err text={error} />{done && <p className="room-save-state">{done}</p>}
          <div className="tot-actions">
            {j.status !== "approved" && <button type="button" className="primary-button" disabled={busy || fixCount > 0} onClick={() => void decide("approve")}>Approve</button>}
            <button type="button" className="secondary-button hub-auto" disabled={busy || (!fixCount && !toCleaner.trim())} onClick={() => void decide("corrections")}>Send back for corrections</button>
          </div>
        </section>
      ) : <section className="section-preview flow-section"><p className="section-description">{j.status === "corrections_required" ? "Sent back. The cleaner's correction photos will show beside the originals when they submit again." : "This clean has not been submitted yet."}</p>{done && <p className="room-save-state">{done}</p>}</section>}
      {d.reviews.length > 0 && <section className="section-preview flow-section"><h2>Review history</h2>{d.reviews.slice().reverse().map((r) => (
        <div className="hub-issue" key={r.id}><div className="hub-issue-top"><strong>{fmtDay(r.created_at, tz)} {fmtTime(r.created_at, tz)}</strong><b className={`ops-pill p-${DECISION[r.decision ?? ""]?.tone ?? "grey"}`}>{DECISION[r.decision ?? ""]?.label ?? "Reviewed"}</b></div>
          {r.cleaner_note && <p>To cleaner: {r.cleaner_note}</p>}{r.internal_note && <p className="section-description">Management: {r.internal_note}</p>}
          {r.qc_review_rooms.filter((x) => x.result === "fix").map((x, i) => <small key={i}>Fix {x.title}{x.note ? `: ${x.note}` : ""}</small>)}</div>
      ))}</section>}
    </>
  );
}

// ---------- Standalone inspection ----------
type IRoom = { id: string; title: string; position: number; result: string | null; note: string | null; template_section_id: string | null };
type IPhoto = { id: string; room_id: string | null; storage_path: string; created_at: string };
export function QcInspection({ client, id, go }: { client: SupabaseClient; id: string; go: Go }) {
  const [rev, setRev] = useState<{ id: string; status: string; decision: string | null; internal_note: string | null; created_at: string; property_id: string; properties: { name: string; timezone: string } | null } | null>(null);
  const [rooms, setRooms] = useState<IRoom[]>([]);
  const [photos, setPhotos] = useState<IPhoto[]>([]);
  const [refs, setRefs] = useState<Ref[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [internal, setInternal] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [armed, setArmed] = useState(false);
  const files = useRef<HTMLInputElement>(null);
  const target = useRef<string>("");
  const load = useCallback(async () => {
    const [r, rm, ph] = await Promise.all([
      client.from("qc_reviews").select("id,status,decision,internal_note,created_at,property_id,properties(name,timezone)").eq("id", id).maybeSingle(),
      client.from("qc_review_rooms").select("id,title,position,result,note,template_section_id").eq("review_id", id).order("position"),
      client.from("qc_photos").select("id,room_id,storage_path,created_at").eq("review_id", id).order("created_at"),
    ]);
    if (!r.data) { setError("This inspection was not found."); return; }
    setRev(r.data as never); const list = (rm.data ?? []) as IRoom[]; setRooms(list); setPhotos((ph.data ?? []) as IPhoto[]);
    setNotes(Object.fromEntries(list.map((x) => [x.id, x.note ?? ""]))); setInternal((r.data as { internal_note: string | null }).internal_note ?? "");
    const src = list.map((x) => x.template_section_id).filter(Boolean) as string[];
    setRefs(src.length ? ((await client.from("reference_photos").select("section_id,storage_path,media_kind,caption").in("section_id", src).order("position")).data ?? []) as Ref[] : []);
  }, [client, id]);
  useEffect(() => { void load(); }, [load]);
  const refUrls = useSignedMany(client, "reference-photos", refs.filter((r) => r.media_kind !== "video").map((r) => r.storage_path));
  const urls = useSignedMany(client, "qc", photos.map((p) => p.storage_path));
  const act = async (fn: () => Promise<void>) => { setBusy(true); setError(""); try { await fn(); await load(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } };
  const rpc = async (name: string, args: Record<string, unknown>) => { const { data, error } = await client.rpc(name, args); if (error) throw new Error(error.message); return data; };
  const setRoom = (r: IRoom, result: string | null, note?: string) => act(async () => { await rpc("tot_qc_room", { p_room: r.id, p_result: result, p_note: note ?? notes[r.id] ?? "" }); });
  const addPhoto = (f: File) => act(async () => {
    const jpeg = await convertPhotoToJpeg(f).catch(() => f);
    const path = `${id}/${target.current}/${crypto.randomUUID()}.jpg`;
    const up = await client.storage.from("qc").upload(path, jpeg, { contentType: "image/jpeg" });
    if (up.error) throw new Error("The photo could not be uploaded.");
    const ins = await client.from("qc_photos").insert({ review_id: id, room_id: target.current, storage_path: path });
    if (ins.error) { await client.storage.from("qc").remove([path]); throw new Error(ins.error.message); }
  });
  const removePhoto = (p: IPhoto) => act(async () => { const r = await client.from("qc_photos").delete().eq("id", p.id); if (r.error) throw new Error(r.error.message); await client.storage.from("qc").remove([p.storage_path]); });
  if (!rev) return <><button type="button" className="text-button tot-back" onClick={() => go("review?view=inspections")}>Inspections</button>{error ? <Err text={error} /> : <p className="section-description">Opening…</p>}</>;
  const open = rev.status === "open", tz = rev.properties?.timezone;
  const fix = rooms.filter((r) => r.result === "fix").length, marked = rooms.filter((r) => r.result).length;
  return (
    <>
      <button type="button" className="text-button tot-back" onClick={() => go("review?view=inspections")}>Inspections</button>
      <div className="tot-pagehead"><div><p className="eyebrow">INSPECTION · {fmtDay(rev.created_at, tz)}</p><h1>{rev.properties?.name}</h1><p className="section-description">{marked} of {rooms.length} rooms checked{fix ? ` · ${fix} to fix` : ""}</p></div>
        {rev.decision && <b className={`ops-pill p-${DECISION[rev.decision].tone}`}>{DECISION[rev.decision].label}</b>}</div>
      <Err text={error} />
      <input ref={files} type="file" hidden accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void addPhoto(f); }} />
      {rooms.map((r) => {
        const rr = refs.filter((x) => x.section_id === r.template_section_id && x.media_kind !== "video");
        const mine = photos.filter((p) => p.room_id === r.id);
        return (
          <section className="section-preview flow-section qc-room" key={r.id}>
            <div className="inv-head"><h2>{r.title}</h2>{r.result && <span className={`ops-pill p-${r.result === "pass" ? "green" : r.result === "fix" ? "amber" : "grey"}`}>{RESULT[r.result]}</span>}</div>
            <div className="qc-compare">
              <div><h3>How it should look</h3><div className="qc-grid">{rr.length ? rr.map((x) => <Shot key={x.storage_path} url={refUrls[x.storage_path]} />) : <p className="section-description">No reference photo.</p>}</div></div>
              <div><h3>Now</h3><div className="qc-grid">{mine.map((p) => <span key={p.id} className="qc-own"><Shot url={urls[p.storage_path]} label={fmtTime(p.created_at, tz)} />{open && <button type="button" className="text-button tot-danger" disabled={busy} onClick={() => void removePhoto(p)}>Remove</button>}</span>)}
                {open && <button type="button" className="qc-add" disabled={busy} onClick={() => { target.current = r.id; files.current?.click(); }}><CameraIcon size={22} />Add photo</button>}
                {!open && !mine.length && <p className="section-description">No photos.</p>}</div></div>
            </div>
            {open ? <>
              <ResultPicker value={r.result} disabled={busy} onChange={(v) => void setRoom(r, v)} />
              <label className="tot-field">Note<input value={notes[r.id] ?? ""} onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })} onBlur={() => { if ((notes[r.id] ?? "") !== (r.note ?? "")) void setRoom(r, r.result); }} /></label>
            </> : r.note && <p className="section-description">{r.note}</p>}
          </section>
        );
      })}
      <section className="section-preview flow-section qc-decide">
        <h2>{open ? "Finish" : "Result"}</h2>
        {open ? <>
          <label className="tot-field">Management note<textarea rows={2} value={internal} onChange={(e) => setInternal(e.target.value)} /></label>
          <div className="tot-actions">
            <button type="button" className="primary-button" disabled={busy || fix > 0} onClick={() => void act(async () => { await rpc("tot_qc_finish", { p_review: id, p_decision: "pass", p_internal_note: internal }); })}>Passed</button>
            <button type="button" className="secondary-button hub-auto" disabled={busy} onClick={() => void act(async () => { await rpc("tot_qc_finish", { p_review: id, p_decision: "needs_work", p_internal_note: internal }); })}>Needs work</button>
          </div>
        </> : rev.internal_note && <p>{rev.internal_note}</p>}
        <div className="hub-delete"><button type="button" className="secondary-button tot-danger-button" disabled={busy} onClick={() => { if (!armed) { setArmed(true); window.setTimeout(() => setArmed(false), 5000); return; } void act(async () => { const paths = (await rpc("tot_qc_delete_inspection", { p_review: id })) as string[]; if (paths.length) await client.storage.from("qc").remove(paths); go("review?view=inspections"); }); }}>{armed ? "Tap again to delete" : "Delete this inspection"}</button></div>
      </section>
    </>
  );
}

