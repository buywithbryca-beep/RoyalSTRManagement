// TenOuttaTen Manager (Dec 6, 2026). Built around the cleaning workflow: make a clean, follow it, review it, delete it.
// Homes hold the permanent standards (rooms, checklist items, reference photos, instructions). A clean copies the
// home's rooms when it starts, so changing a home never changes a past clean or its photos.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { InventoryPage } from "./Inventory";
import { CompanyPage, PersonPage, TeamPage, useTeam } from "./Team";
import { AddHome, HOME_FIELDS, HomeDetails, HomeIssues, HomeReport, type HomeRow } from "./HomeHub";
import type { ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ArrowDownIcon, ArrowLeftIcon, ArrowUpIcon, CameraIcon, CaretRightIcon, HouseIcon, PlusIcon } from "@phosphor-icons/react";
import { getExplicitOpsClient } from "../manager/opsAuth";
import { BrandWordmark } from "../components/BrandWordmark";
import { convertPhotoToJpeg } from "../analyzer/mediaProcessing";
import "../clean/clean.css";
import "./manage.css";
import { OpsCalendar, OpsHome } from "./Operations";

type Nav = (path: string) => void;
type Home = { id: string; name: string; address: string | null; timezone: string; photo_path: string | null; default_template_id: string | null };
type Job = {
  id: string; property_id: string; status: string; scheduled_start: string; scheduled_end: string; checked_in_at: string | null; checked_out_at: string | null;
  submitted_at: string | null; readiness: string | null; readiness_note: string | null; special_instructions: string | null; incomplete_reason: string | null;
  external_source: string | null; payment_status: string; qc_note: string | null; qc_at: string | null; cleaner_id: string | null; company_id?: string | null; company?: { full_name: string | null } | null;
  properties: { name: string; timezone: string } | null; cleaner: { full_name: string | null } | null;
};
type Section = { id: string; template_id: string; position: number; title: string; instructions: string | null; mandatory: boolean; allow_na: boolean };
type Item = { id: string; section_id: string; position: number; kind: "check" | "photo"; label: string; required: boolean; allow_gallery: boolean };
type Ref = { id: string; section_id: string; property_id: string | null; storage_path: string; caption: string | null; media_kind: string; position: number };

const BASE = "/clean/ops";
const JOB_FIELDS = "id,property_id,status,scheduled_start,scheduled_end,checked_in_at,checked_out_at,submitted_at,readiness,readiness_note,special_instructions,incomplete_reason,external_source,payment_status,qc_note,qc_at,cleaner_id,company_id,properties(name,timezone),cleaner:profiles!jobs_cleaner_id_fkey(full_name),company:rs_contacts!jobs_company_id_fkey(full_name)";
const STATUS: Record<string, string> = {
  unassigned: "Not started", scheduled: "Not started", in_progress: "In progress", corrections_required: "Sent back",
  awaiting_qc: "Waiting for review", approved: "Approved", not_guest_ready: "Not guest ready", cancelled: "Cancelled",
};
const TABS = [["", "Home"], ["calendar", "Calendar"], ["review", "Quality"], ["homes", "Homes"], ["inventory", "Inventory"], ["team", "Team"], ["reports", "Reports"]] as const;
const words = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
const plain = (e: unknown) => (e instanceof Error ? e.message : (e as { message?: string })?.message ?? "Something went wrong.");
const time = (iso: string, tz?: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).replace(":00", "");
const day = (iso: string, tz?: string) => new Date(iso).toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric", timeZone: tz });
const minutes = (a: string | null, b: string | null) => (a && b ? Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 60000)) : null);
const hm = (m: number | null) => (m === null ? "" : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`);
const who = (j: Job) => j.cleaner?.full_name ? `${j.cleaner.full_name}${j.company?.full_name ? ` (${j.company.full_name})` : ""}` : j.cleaner_id ? "Team member" : j.company?.full_name ? `${j.company.full_name}, cleaner not chosen` : "Not assigned";
// A date and time typed for the home's time zone, as an exact moment.
function zoned(date: string, clock: string, tz: string) {
  const guess = Date.parse(`${date}T${clock}:00Z`);
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(guess)).map((p) => [p.type, p.value]));
  const shown = Date.parse(`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:00Z`);
  return new Date(guess - (shown - guess)).toISOString();
}
const localParts = (iso: string, tz: string) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, clock: `${p.hour}:${p.minute}` };
};

function useClient() { return useMemo(() => { const r = getExplicitOpsClient(); return r.ok ? r.value : null; }, []); }
function useSigned(client: SupabaseClient, bucket: string, path: string | null | undefined) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let live = true; setUrl("");
    if (path) void client.storage.from(bucket).createSignedUrl(path, 3600).then(({ data }) => { if (live && data?.signedUrl) setUrl(data.signedUrl); });
    return () => { live = false; };
  }, [client, bucket, path]);
  return url;
}
function Photo({ client, bucket, path, alt = "" }: { client: SupabaseClient; bucket: string; path: string; alt?: string }) {
  const url = useSigned(client, bucket, path);
  return url ? <a className="tot-thumb" href={url} target="_blank" rel="noreferrer"><img src={url} alt={alt} loading="lazy" /></a> : <span className="tot-thumb" />;
}
function Problem({ text }: { text: string }) { return text ? <p className="practice-error" role="alert">{text}</p> : null; }
function Back({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return <button type="button" className="back-button" onClick={onClick}><ArrowLeftIcon size={18} />{children}</button>;
}
// Two taps to delete, no browser pop up.
function Confirm({ label, onConfirm, disabled }: { label: string; onConfirm: () => void; disabled?: boolean }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const t = window.setTimeout(() => setArmed(false), 4000); return () => window.clearTimeout(t); }, [armed]);
  return <button type="button" className={`text-button tot-danger ${armed ? "tot-armed" : ""}`} disabled={disabled} onClick={() => (armed ? (setArmed(false), onConfirm()) : setArmed(true))}>{armed ? "Tap again to confirm" : label}</button>;
}

export default function ManagerApp({ path, navigate }: { path: string; navigate: Nav }) {
  const client = useClient();
  const parts = path.slice(BASE.length).split("/").filter(Boolean);
  const tab = parts[0] === "cleans" ? "" : parts[0] ?? "";
  if (!client) return <p className="practice-error">TenOuttaTen could not connect. Refresh to try again.</p>;
  const go = (p = "") => navigate(`${BASE}${p ? `/${p}` : ""}`);
  let body: ReactNode;
  if (parts[0] === "cleans" && parts[1] === "new") body = <NewClean client={client} go={go} homeId={new URLSearchParams(window.location.search).get("home") ?? ""} />;
  else if (parts[0] === "cleans" && parts[1]) body = <CleanDetail key={parts[1]} client={client} id={parts[1]} go={go} navigate={navigate} />;
  else if (parts[0] === "calendar") body = <OpsCalendar client={client} go={go} />;
  else if (parts[0] === "review") body = <Review client={client} go={go} />;
  else if (parts[0] === "homes" && parts[1] && parts[2] === "rooms" && parts[3]) body = <RoomEditor key={parts[3]} client={client} homeId={parts[1]} sectionId={parts[3]} go={go} />;
  else if (parts[0] === "homes" && parts[1]) body = <HomeView key={parts[1]} client={client} id={parts[1]} go={go} navigate={navigate} />;
  else if (parts[0] === "homes") body = <Homes client={client} go={go} />;
  else if (parts[0] === "team" && parts[1] === "company" && parts[2]) body = <CompanyPage key={parts[2]} client={client} id={parts[2]} go={go} />;
  else if (parts[0] === "team" && parts[1]) body = <PersonPage key={parts[1]} client={client} id={parts[1]} go={go} />;
  else if (parts[0] === "team") body = <TeamPage client={client} go={go} />;
  else if (parts[0] === "inventory") body = <InventoryPage client={client} />;
  else if (parts[0] === "reports") body = <Reports client={client} go={go} />;
  else body = <OpsHome client={client} go={go} />;
  return (
    <div className="app-shell tot-cleaner tot-manager">
      <header className="topbar">
        <a href="/clean" className="tot-brand" onClick={(e) => { e.preventDefault(); navigate("/clean"); }}><BrandWordmark /></a>
        <nav className="tot-tabs" aria-label="Manager">{TABS.map(([p, label]) => <button key={p} type="button" className={tab === p ? "active" : ""} onClick={() => go(p)}>{label}</button>)}</nav>
        <button type="button" className="tot-switch" onClick={() => navigate("/clean/worker")}>Cleaner</button>
      </header>
      <main className="main-content tot-manager-main">{body}</main>
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function useJobs(client: SupabaseClient, build: (q: any) => PromiseLike<{ data: unknown; error: { message: string } | null }>, deps: unknown[]) {
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setError("");
    const { data, error } = await build(client.from("jobs").select(JOB_FIELDS));
    if (error) setError("Cleans could not be loaded."); else setJobs((data ?? []) as Job[]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { void load(); }, [load]);
  return { jobs, error, load };
}
function JobRow({ job, go }: { job: Job; go: (p?: string) => void }) {
  const tz = job.properties?.timezone;
  return (
    <button type="button" className="tot-row" onClick={() => go(`cleans/${job.id}`)}>
      <span><strong>{job.properties?.name ?? "Home"}</strong><small>{day(job.scheduled_start, tz)} · {time(job.scheduled_start, tz)} to {time(job.scheduled_end, tz)} · {who(job)}</small></span>
      <span className={`tot-chip s-${job.status}`}>{STATUS[job.status] ?? words(job.status)}</span>
      <CaretRightIcon size={18} />
    </button>
  );
}
function List({ title, jobs, go, empty }: { title: string; jobs: Job[]; go: (p?: string) => void; empty?: string }) {
  if (!jobs.length && !empty) return null;
  return <section className="tot-section"><h2>{title}</h2>{jobs.length ? <div className="tot-rows">{jobs.map((j) => <JobRow key={j.id} job={j} go={go} />)}</div> : <p className="section-description">{empty}</p>}</section>;
}

function Review({ client, go }: { client: SupabaseClient; go: (p?: string) => void }) {
  const { jobs, error } = useJobs(client, (q) => q.in("status", ["awaiting_qc", "not_guest_ready"]).order("submitted_at"), [client]);
  const { jobs: recent } = useJobs(client, (q) => q.in("status", ["approved", "corrections_required"]).not("qc_at", "is", null).order("qc_at", { ascending: false }).limit(20), [client]);
  return (<>
    <div className="tot-pagehead"><div><p className="eyebrow">QUALITY CONTROL</p><h1>Review</h1></div></div>
    <Problem text={error} />
    <List title="Waiting for review" jobs={jobs ?? []} go={go} empty="Nothing waiting. Submitted cleans show up here." />
    <List title="Recently reviewed" jobs={recent ?? []} go={go} />
  </>);
}

function useHomes(client: SupabaseClient) {
  const [homes, setHomes] = useState<Home[] | null>(null);
  useEffect(() => { void client.from("properties").select("id,name,address,timezone,photo_path,default_template_id").is("archived_at", null).order("name").then(({ data }) => setHomes((data ?? []) as Home[])); }, [client]);
  return homes;
}

function NewClean({ client, go, homeId }: { client: SupabaseClient; go: (p?: string) => void; homeId: string }) {
  const homes = useHomes(client);
  const today = new Date(Date.now() + 86400000).toLocaleDateString("en-CA");
  const [home, setHome] = useState(homeId);
  const [date, setDate] = useState(today);
  const [from, setFrom] = useState("11:00");
  const [to, setTo] = useState("15:00");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { if (!home && homes?.length) setHome(homes[0].id); }, [homes, home]);
  const save = async () => {
    const h = homes?.find((x) => x.id === home); if (!h) return;
    setBusy(true); setError("");
    const { data, error } = await client.rpc("tot_create_clean", { p_property_id: h.id, p_start: zoned(date, from, h.timezone), p_end: zoned(date, to, h.timezone), p_notes: notes });
    setBusy(false);
    if (error) setError(error.message); else go(`cleans/${data as string}`);
  };
  return (
    <section className="section-preview flow-section tot-narrow">
      <Back onClick={() => go()}>Back</Back>
      <h1>New clean</h1>
      <fieldset className="flow-form" disabled={busy}>
        <label>Home<select value={home} onChange={(e) => setHome(e.target.value)}>{homes?.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select></label>
        <label>Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <div className="tot-two"><label>Start<input type="time" value={from} onChange={(e) => setFrom(e.target.value)} /></label><label>Finish<input type="time" value={to} onChange={(e) => setTo(e.target.value)} /></label></div>
        <label>Note for the cleaner (optional)<textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
      </fieldset>
      <Problem text={error} />
      <button type="button" className="primary-button" disabled={busy || !home || !date || to <= from} onClick={() => void save()}>{busy ? "Saving…" : "Make clean"}</button>
    </section>
  );
}

// One clean: everything recorded, review, edit, delete.
type Detail = { job: Job; sections: { id: string; title: string; status: string; not_applicable: boolean; notes: string | null; position: number; source_section_id: string | null }[]; photos: { id: string; job_section_id: string | null; issue_id: string | null; storage_path: string; caption: string | null }[];
  issues: { id: string; category: string; urgency: string; notes: string | null; section_label: string | null }[]; counts: { id: string; name: string; count: number; par: number }[]; runs: { id: string; amount: number; store: string | null; note: string | null; status: string; item_photo_path: string; receipt_photo_path: string }[] };
function CleanDetail({ client, id, go, navigate }: { client: SupabaseClient; id: string; go: (p?: string) => void; navigate: Nav }) {
  const [d, setD] = useState<Detail | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [edit, setEdit] = useState<{ date: string; from: string; to: string; notes: string } | null>(null);
  const load = useCallback(async () => {
    setError("");
    const [j, s, p, i, c, r] = await Promise.all([
      client.from("jobs").select(JOB_FIELDS).eq("id", id).maybeSingle(),
      client.from("job_sections").select("id,title,status,not_applicable,notes,position,source_section_id").eq("job_id", id).order("position"),
      client.from("photos").select("id,job_section_id,issue_id,storage_path,caption").eq("job_id", id).order("uploaded_at"),
      client.from("issues").select("id,category,urgency,notes,section_label").eq("job_id", id).order("created_at"),
      client.from("supply_counts").select("id,name,count,par").eq("job_id", id).order("name"),
      client.from("supply_runs").select("id,amount,store,note,status,item_photo_path,receipt_photo_path").eq("job_id", id),
    ]);
    if (j.error || !j.data) { setError("This clean was not found. It may have been deleted."); return; }
    setD({ job: j.data as unknown as Job, sections: (s.data ?? []) as Detail["sections"], photos: (p.data ?? []) as Detail["photos"], issues: (i.data ?? []) as Detail["issues"], counts: (c.data ?? []) as Detail["counts"], runs: (r.data ?? []) as Detail["runs"] });
  }, [client, id]);
  useEffect(() => { void load(); }, [load]);
  const act = async (fn: () => PromiseLike<{ error: { message: string } | null }>, after?: () => void) => {
    setBusy(true); setError("");
    const { error } = await fn();
    setBusy(false);
    if (error) setError(error.message); else { if (after) after(); else await load(); }
  };
  if (!d) return <><Back onClick={() => go()}>Back</Back>{error ? <Problem text={error} /> : <p className="section-description">Opening…</p>}</>;
  const j = d.job, tz = j.properties?.timezone ?? "America/Edmonton";
  const open = ["unassigned", "scheduled"].includes(j.status) && !j.checked_in_at;
  const reviewable = ["awaiting_qc", "not_guest_ready", "approved"].includes(j.status) && !!j.submitted_at;
  const deletable = j.payment_status !== "paid" && j.external_source !== "hospitable";
  const del = () => act(async () => {
    const res = await client.rpc("tot_delete_clean", { p_job_id: id });
    if (!res.error && res.data) {
      const files = res.data as { photos: string[]; receipts: string[]; media?: string[] };
      if (files.photos?.length) await client.storage.from("job-photos").remove(files.photos);
      if (files.receipts?.length) await client.storage.from("receipts").remove(files.receipts);
      if (files.media?.length) await client.storage.from("rs-media").remove(files.media);
    }
    return res;
  }, () => go());
  return (
    <>
      <Back onClick={() => go()}>Back</Back>
      <div className="tot-pagehead"><div><p className="eyebrow">{day(j.scheduled_start, tz)} · {time(j.scheduled_start, tz)} to {time(j.scheduled_end, tz)}</p><h1>{j.properties?.name}</h1><p className="section-description">{who(j)}{j.checked_in_at ? ` · started ${time(j.checked_in_at, tz)}` : ""}{j.checked_out_at ? ` · finished ${time(j.checked_out_at, tz)} (${hm(minutes(j.checked_in_at, j.checked_out_at))})` : ""}</p></div>
        <span className={`tot-chip s-${j.status}`}>{STATUS[j.status] ?? words(j.status)}</span></div>
      <Problem text={error} />
      {j.special_instructions && <p className="room-guidance">{j.special_instructions}</p>}
      <div className="tot-actions">
        {(open || ["in_progress", "corrections_required"].includes(j.status)) && <button type="button" className="primary-button" onClick={() => navigate(`/clean/worker/${j.id}`)}>{open ? "Do this clean in Cleaner" : "Open in Cleaner"}</button>}
        {open && !edit && <button type="button" className="secondary-button" onClick={() => { const a = localParts(j.scheduled_start, tz), b = localParts(j.scheduled_end, tz); setEdit({ date: a.date, from: a.clock, to: b.clock, notes: j.special_instructions ?? "" }); }}>Edit time or note</button>}
      </div>
      <CleanTools client={client} job={j} tz={tz} open={open} onChanged={() => void load()} go={go} />
      {edit && (
        <section className="section-preview flow-section">
          <fieldset className="flow-form" disabled={busy}>
            <label>Date<input type="date" value={edit.date} onChange={(e) => setEdit({ ...edit, date: e.target.value })} /></label>
            <div className="tot-two"><label>Start<input type="time" value={edit.from} onChange={(e) => setEdit({ ...edit, from: e.target.value })} /></label><label>Finish<input type="time" value={edit.to} onChange={(e) => setEdit({ ...edit, to: e.target.value })} /></label></div>
            <label>Note<textarea rows={2} value={edit.notes} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} /></label>
          </fieldset>
          <div className="tot-actions"><button type="button" className="primary-button" disabled={busy || edit.to <= edit.from} onClick={() => void act(() => client.rpc("tot_update_clean", { p_job_id: id, p_start: zoned(edit.date, edit.from, tz), p_end: zoned(edit.date, edit.to, tz), p_notes: edit.notes }), () => { setEdit(null); void load(); })}>Save</button><button type="button" className="text-button" onClick={() => setEdit(null)}>Cancel</button></div>
        </section>
      )}
      {j.submitted_at && (
        <section className="section-preview flow-section">
          <h2>Cleaner's result</h2>
          <p>{j.readiness ? words(j.readiness).replace("Guest ready minor", "Guest ready with minor issues") : "No result"}{j.readiness_note ? `: ${j.readiness_note}` : ""}</p>
          {j.incomplete_reason && <p>Not finished: {j.incomplete_reason}</p>}
          {j.qc_at && <p className="section-description">Reviewed {day(j.qc_at, tz)} at {time(j.qc_at, tz)}{j.qc_note ? `: ${j.qc_note}` : ""}</p>}
          {reviewable && (
            <>
              <label className="tot-field">Note to the cleaner (needed to send back)<textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></label>
              <div className="tot-actions">
                {j.status !== "approved" && <button type="button" className="primary-button" disabled={busy} onClick={() => void act(() => client.rpc("tot_review_clean", { p_job_id: id, p_decision: "approve", p_note: note }))}>Approve</button>}
                <button type="button" className="secondary-button" disabled={busy || !note.trim()} onClick={() => void act(() => client.rpc("tot_review_clean", { p_job_id: id, p_decision: "corrections", p_note: note }))}>Send back for corrections</button>
              </div>
            </>
          )}
        </section>
      )}
      <section className="section-preview flow-section">
        <h2>Rooms</h2>
        {d.sections.length ? d.sections.map((s) => (
          <div className="tot-room-result" key={s.id}>
            <p><strong>{s.title}</strong> · {s.status === "completed" ? (s.not_applicable ? "Not needed" : "Done") : "Not done"}{s.notes ? ` · ${s.notes}` : ""}</p>
            {!s.source_section_id && <button type="button" className="text-button" disabled={busy} onClick={() => void act(() => client.rpc("tot_room_make_permanent", { p_section: s.id }))}>Added during this clean. Keep this room for future cleans</button>}
            <div className="tot-thumbs">{d.photos.filter((p) => p.job_section_id === s.id && !p.issue_id).map((p) => <Photo key={p.id} client={client} bucket="job-photos" path={p.storage_path} alt={p.caption ?? s.title} />)}</div>
          </div>
        )) : <p className="section-description">The rooms are copied from the home when the clean starts.</p>}
      </section>
      {d.issues.length > 0 && <section className="section-preview flow-section"><h2>Issues</h2>{d.issues.map((i) => <div className="tot-room-result" key={i.id}><p><strong>{words(i.category)}</strong> · {words(i.urgency)}{i.section_label ? ` · ${i.section_label}` : ""}</p>{i.notes && <p>{i.notes}</p>}<div className="tot-thumbs">{d.photos.filter((p) => p.issue_id === i.id).map((p) => <Photo key={p.id} client={client} bucket="job-photos" path={p.storage_path} />)}</div></div>)}</section>}
      {d.counts.length > 0 && <section className="section-preview flow-section"><h2>Inventory</h2><div className="tot-counts">{d.counts.map((c) => <p key={c.id} className={c.count < c.par ? "low" : ""}><span>{c.name}</span><strong>{c.count} of {c.par}</strong></p>)}</div></section>}
      <Assessments client={client} jobId={id} navigate={navigate} />
      {d.runs.length > 0 && <section className="section-preview flow-section"><h2>Purchases</h2>{d.runs.map((r) => <div className="tot-room-result" key={r.id}><p><strong>${Number(r.amount).toFixed(2)}</strong> {r.store ?? ""} · {words(r.status)}{r.note ? ` · ${r.note}` : ""}</p><div className="tot-thumbs"><Photo client={client} bucket="receipts" path={r.item_photo_path} /><Photo client={client} bucket="receipts" path={r.receipt_photo_path} /></div></div>)}</section>}
      <section className="tot-delete">
        {deletable ? <Confirm label="Delete this clean" disabled={busy} onConfirm={() => void del()} /> : <p className="section-description">{j.external_source === "hospitable" ? "This clean comes from a Hospitable booking, so it can't be deleted here." : "This clean has been paid, so it is kept."}</p>}
      </section>
    </>
  );
}

// Homes
function HomePhoto({ client, home }: { client: SupabaseClient; home: Home }) {
  const url = useSigned(client, "reference-photos", home.photo_path);
  return url ? <img src={url} alt="" /> : <span className="tot-thumb-blank"><HouseIcon size={26} weight="duotone" /></span>;
}
function Homes({ client, go }: { client: SupabaseClient; go: (p?: string) => void }) {
  const [homes, setHomes] = useState<HomeRow[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  useEffect(() => { void client.from("properties").select(HOME_FIELDS).order("name").then(({ data }) => setHomes((data ?? []) as HomeRow[])); }, [client]);
  const active = (homes ?? []).filter((h) => !h.archived_at), archived = (homes ?? []).filter((h) => h.archived_at);
  const card = (h: HomeRow) => (
    <button type="button" className="upcoming-card" key={h.id} onClick={() => go(`homes/${h.id}`)}><HomePhoto client={client} home={h} /><span className="upcoming-details"><strong>{h.name}</strong><span className="upcoming-date">{h.address}</span></span><CaretRightIcon size={18} className="card-caret" /></button>
  );
  return (<>
    <div className="tot-pagehead"><div><p className="eyebrow">HOMES</p><h1>Homes</h1><p className="section-description">Each home holds its rooms, checklists, reference photos, supplies, cleans, issues and reports.</p></div>
      {!adding && <button type="button" className="primary-button" onClick={() => setAdding(true)}><PlusIcon size={18} />Add home</button>}</div>
    {adding && <AddHome client={client} onDone={(id) => go(`homes/${id}?tab=details`)} onCancel={() => setAdding(false)} />}
    {!homes ? <p className="section-description">Loading…</p> : <div className="upcoming-list">{active.map(card)}</div>}
    {archived.length > 0 && <section className="tot-section">
      <button type="button" className="text-button" onClick={() => setShowArchived(!showArchived)}>{showArchived ? "Hide" : "Show"} archived homes ({archived.length})</button>
      {showArchived && <div className="upcoming-list hub-archived">{archived.map(card)}</div>}
    </section>}
  </>);
}

const HUB_TABS = [["rooms", "Rooms"], ["cleans", "Cleans"], ["supplies", "Supplies"], ["issues", "Issues"], ["report", "Report"], ["details", "Details"]] as const;
type HubTab = (typeof HUB_TABS)[number][0];
function HomeView({ client, id, go, navigate }: { client: SupabaseClient; id: string; go: (p?: string) => void; navigate: Nav }) {
  const [home, setHome] = useState<HomeRow | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [counts, setCounts] = useState<Record<string, { items: number; refs: number }>>({});
  const [view, setViewState] = useState<HubTab>(() => { const t = new URLSearchParams(window.location.search).get("tab"); return (HUB_TABS.some(([k]) => k === t) ? t : "rooms") as HubTab; });
  const setView = (t: HubTab) => { setViewState(t); window.history.replaceState(null, "", `${window.location.pathname}?tab=${t}`); };
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const { jobs } = useJobs(client, (q) => q.eq("property_id", id).neq("status", "cancelled").order("scheduled_start", { ascending: false }).limit(300), [client, id]);
  const load = useCallback(async () => {
    const { data: h } = await client.from("properties").select(HOME_FIELDS).eq("id", id).maybeSingle();
    if (!h) { setError("This home was not found."); setHome(null); return; }
    setHome(h as HomeRow);
    if (!h.default_template_id) { setSections([]); return; }
    const { data: s } = await client.from("template_sections").select("id,template_id,position,title,instructions,mandatory,allow_na").eq("template_id", h.default_template_id).order("position");
    const list = (s ?? []) as Section[]; setSections(list);
    const ids = list.map((x) => x.id);
    if (!ids.length) { setCounts({}); return; }
    const [it, rf] = await Promise.all([client.from("template_items").select("section_id").in("section_id", ids), client.from("reference_photos").select("section_id").in("section_id", ids)]);
    const c: Record<string, { items: number; refs: number }> = Object.fromEntries(ids.map((x) => [x, { items: 0, refs: 0 }]));
    for (const r of it.data ?? []) c[r.section_id].items++;
    for (const r of rf.data ?? []) c[r.section_id].refs++;
    setCounts(c);
  }, [client, id]);
  useEffect(() => { void load(); }, [load]);
  const move = async (i: number, dir: -1 | 1) => {
    const a = sections[i], b = sections[i + dir]; if (!a || !b) return;
    setBusy(true);
    await client.from("template_sections").update({ position: b.position }).eq("id", a.id);
    await client.from("template_sections").update({ position: a.position }).eq("id", b.id);
    setBusy(false); await load();
  };
  const addRoom = async () => {
    setBusy(true); setError("");
    const t = await client.rpc("tot_home_template", { p_property_id: id });
    if (t.error) { setBusy(false); setError(t.error.message); return; }
    const pos = (sections.at(-1)?.position ?? 0) + 1;
    const { data, error } = await client.from("template_sections").insert({ template_id: t.data, position: pos, title: "New room", mandatory: true, allow_na: false }).select("id").single();
    setBusy(false);
    if (error) setError(error.message); else go(`homes/${id}/rooms/${data.id}`);
  };
  const clear = async () => {
    setBusy(true); setError(""); setNotice("");
    const { data, error } = await client.rpc("tot_clear_cleans", { p_property_id: id });
    if (!error && data) { const f = data as { deleted: number; photos: string[]; receipts: string[]; media?: string[] }; if (f.photos?.length) await client.storage.from("job-photos").remove(f.photos); if (f.receipts?.length) await client.storage.from("receipts").remove(f.receipts); if (f.media?.length) await client.storage.from("rs-media").remove(f.media); setNotice(`${f.deleted} clean${f.deleted === 1 ? "" : "s"} deleted.`); }
    setBusy(false); if (error) setError(error.message); else window.location.reload();
  };
  if (!home) return <><Back onClick={() => go("homes")}>All homes</Back><Problem text={error} /></>;
  const now = Date.now();
  const upcoming = (jobs ?? []).filter((j) => !j.submitted_at && new Date(j.scheduled_end).getTime() >= now - 12 * 3600000).reverse();
  const history = (jobs ?? []).filter((j) => !upcoming.includes(j));
  const reviewed = history.filter((j) => j.qc_at);
  return (
    <>
      <Back onClick={() => go("homes")}>All homes</Back>
      <article className="compact-property"><HomePhoto client={client} home={home} /><div><p className="eyebrow">{home.archived_at ? "ARCHIVED HOME" : "HOME"}</p><h1>{home.name}</h1>{home.address && <p>{home.address}</p>}</div></article>
      <div className="tot-seg hub-tabs" role="tablist">{HUB_TABS.map(([k, label]) => <button key={k} type="button" role="tab" className={view === k ? "active" : ""} onClick={() => setView(k)}>{label}</button>)}</div>
      <Problem text={error} />{notice && <p className="room-save-state">{notice}</p>}
      {view === "rooms" && (
        <section className="tot-section">
          <p className="section-description">Every clean gets a fresh copy of these rooms when it starts. Changes here never alter past cleans.</p>
          <div className="tot-rows">{sections.map((s, i) => (
            <div className="tot-row tot-row-edit" key={s.id}>
              <button type="button" className="tot-row-main" onClick={() => go(`homes/${id}/rooms/${s.id}`)}><span><strong>{s.title}</strong><small>{counts[s.id]?.items ?? 0} checklist items · {counts[s.id]?.refs ?? 0} reference photos{s.mandatory ? "" : " · optional"}</small></span><CaretRightIcon size={18} /></button>
              <span className="tot-order"><button type="button" aria-label="Move up" disabled={busy || i === 0} onClick={() => void move(i, -1)}><ArrowUpIcon size={18} /></button><button type="button" aria-label="Move down" disabled={busy || i === sections.length - 1} onClick={() => void move(i, 1)}><ArrowDownIcon size={18} /></button></span>
            </div>
          ))}</div>
          <button type="button" className="secondary-button tot-new" disabled={busy} onClick={() => void addRoom()}><PlusIcon size={18} />Add a room</button>
        </section>
      )}
      {view === "cleans" && (
        <>
          {!home.archived_at && <div className="tot-actions"><button type="button" className="primary-button" onClick={() => go(`cleans/new?home=${id}`)}><PlusIcon size={18} />New clean here</button></div>}
          <List title="Upcoming" jobs={upcoming} go={go} empty="Nothing scheduled." />
          {reviewed.length > 0 && <section className="tot-section"><h2>Review results</h2><div className="tot-rows">{reviewed.slice(0, 20).map((j) => (
            <button type="button" className="tot-row" key={j.id} onClick={() => go(`cleans/${j.id}`)}><span><strong>{day(j.scheduled_start, home.timezone)} · {who(j)}</strong><small>{j.qc_note || "No review note"}</small></span><span className={`tot-chip s-${j.status}`}>{STATUS[j.status] ?? words(j.status)}</span><CaretRightIcon size={18} /></button>
          ))}</div></section>}
          <List title="History" jobs={history} go={go} empty="No past cleans yet." />
          <div className="tot-delete"><p className="section-description">Clear removes every clean made in TenOuttaTen for this home, with its photos and KDABRA assessments. Hospitable and paid cleans stay.</p><Confirm label="Clear TenOuttaTen cleans for this home" disabled={busy} onConfirm={() => void clear()} /></div>
        </>
      )}
      {view === "supplies" && <InventoryPage client={client} homeId={id} />}
      {view === "issues" && <HomeIssues client={client} home={home} openClean={(j) => go(`cleans/${j}`)} openAssessment={(a) => navigate(`/clean/analyzer/${a}`)} />}
      {view === "report" && <HomeReport client={client} home={home} />}
      {view === "details" && <HomeDetails client={client} home={home} onSaved={() => void load()} onGone={() => go("homes")} />}
    </>
  );
}

function RoomEditor({ client, homeId, sectionId, go }: { client: SupabaseClient; homeId: string; sectionId: string; go: (p?: string) => void }) {
  const [room, setRoom] = useState<Section | null>(null);
  const [form, setForm] = useState({ title: "", instructions: "", mandatory: true, allow_na: false });
  const [items, setItems] = useState<Item[]>([]);
  const [refs, setRefs] = useState<Ref[]>([]);
  const [newItem, setNewItem] = useState({ label: "", kind: "check" as "check" | "photo", required: true });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const replacing = useRef<Ref | null>(null);
  const load = useCallback(async () => {
    const [s, i, r] = await Promise.all([
      client.from("template_sections").select("id,template_id,position,title,instructions,mandatory,allow_na").eq("id", sectionId).maybeSingle(),
      client.from("template_items").select("id,section_id,position,kind,label,required,allow_gallery").eq("section_id", sectionId).order("position"),
      client.from("reference_photos").select("id,section_id,property_id,storage_path,caption,media_kind,position").eq("section_id", sectionId).order("position"),
    ]);
    if (!s.data) { setError("This room was not found."); return; }
    setRoom(s.data as Section); setForm({ title: s.data.title, instructions: s.data.instructions ?? "", mandatory: s.data.mandatory, allow_na: s.data.allow_na });
    setItems((i.data ?? []) as Item[]); setRefs((r.data ?? []) as Ref[]);
  }, [client, sectionId]);
  useEffect(() => { void load(); }, [load]);
  const step = async (fn: () => PromiseLike<{ error: { message: string } | null }> | Promise<{ error: { message: string } | null }>, done?: string) => {
    setBusy(true); setError(""); setNotice("");
    try { const { error } = await fn(); if (error) throw error; if (done) setNotice(done); await load(); }
    catch (e) { setError(plain(e)); }
    finally { setBusy(false); }
  };
  const saveRoom = () => step(() => client.from("template_sections").update({ title: form.title.trim() || "Room", instructions: form.instructions.trim() || null, mandatory: form.mandatory, allow_na: form.allow_na }).eq("id", sectionId), "Room saved.");
  const moveItem = (i: number, dir: -1 | 1) => step(async () => {
    const a = items[i], b = items[i + dir];
    const r1 = await client.from("template_items").update({ position: b.position }).eq("id", a.id); if (r1.error) return r1;
    return client.from("template_items").update({ position: a.position }).eq("id", b.id);
  });
  const addItem = () => step(async () => { const r = await client.from("template_items").insert({ section_id: sectionId, position: (items.at(-1)?.position ?? 0) + 1, kind: newItem.kind, label: newItem.label.trim(), required: newItem.required, allow_gallery: true }); if (!r.error) setNewItem({ label: "", kind: "check", required: true }); return r; }, "Item added.");
  const upload = async (file: File) => {
    const old = replacing.current; replacing.current = null;
    await step(async () => {
      const jpeg = await convertPhotoToJpeg(file).catch(() => file);
      const path = `${homeId}/${sectionId}/${crypto.randomUUID()}.jpg`;
      const up = await client.storage.from("reference-photos").upload(path, jpeg, { contentType: "image/jpeg", upsert: false });
      if (up.error) return { error: { message: "The photo could not be uploaded." } };
      if (old) {
        // Replace: the new photo takes the old one's place. Past cleans keep their own photos; only the standard changes.
        const r = await client.from("reference_photos").update({ storage_path: path }).eq("id", old.id);
        if (!r.error) await client.storage.from("reference-photos").remove([old.storage_path]);
        return r;
      }
      return client.from("reference_photos").insert({ section_id: sectionId, property_id: homeId, storage_path: path, media_kind: "photo", position: (refs.at(-1)?.position ?? 0) + 1 });
    }, old ? "Reference photo replaced." : "Reference photo added.");
  };
  const removeRef = (r: Ref) => step(async () => { const res = await client.from("reference_photos").delete().eq("id", r.id); if (!res.error) await client.storage.from("reference-photos").remove([r.storage_path]); return res; }, "Reference photo deleted.");
  const deleteRoom = () => step(async () => {
    const paths = refs.map((r) => r.storage_path);
    const res = await client.from("template_sections").delete().eq("id", sectionId);
    if (!res.error && paths.length) await client.storage.from("reference-photos").remove(paths);
    if (!res.error) go(`homes/${homeId}`);
    return res;
  });
  if (!room) return <><Back onClick={() => go(`homes/${homeId}`)}>Back to the home</Back><Problem text={error} /></>;
  return (
    <>
      <Back onClick={() => go(`homes/${homeId}`)}>Back to the home</Back>
      <section className="section-preview flow-section">
        <p className="eyebrow">ROOM</p>
        <fieldset className="flow-form" disabled={busy}>
          <label>Room name<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
          <label>Cleaning instructions<textarea rows={4} value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} placeholder="What a finished room looks like" /></label>
          <label className="room-check"><input type="checkbox" checked={form.mandatory} onChange={(e) => setForm({ ...form, mandatory: e.target.checked })} /><span>Must be done on every clean</span></label>
          <label className="room-check"><input type="checkbox" checked={form.allow_na} onChange={(e) => setForm({ ...form, allow_na: e.target.checked })} /><span>The cleaner can mark it not needed</span></label>
        </fieldset>
        <button type="button" className="primary-button" disabled={busy} onClick={() => void saveRoom()}>Save room</button>
      </section>
      <Problem text={error} />{notice && <p className="room-save-state" role="status">{notice}</p>}
      <section className="section-preview flow-section">
        <h2>How it should look</h2>
        <p className="section-description">Reference photos are the home's standard. Cleaners see them in this room on every clean.</p>
        <div className="tot-thumbs">{refs.map((r) => (
          <div className="tot-photo-tile" key={r.id}><Photo client={client} bucket="reference-photos" path={r.storage_path} />
            <div className="tot-photo-actions"><button type="button" className="text-button" disabled={busy} onClick={() => { replacing.current = r; fileRef.current?.click(); }}>Replace</button><Confirm label="Delete" disabled={busy} onConfirm={() => void removeRef(r)} /></div></div>
        ))}</div>
        <button type="button" className="secondary-button tot-photo-button" disabled={busy} onClick={() => { replacing.current = null; fileRef.current?.click(); }}><CameraIcon size={20} weight="duotone" />Add reference photo</button>
        <input ref={fileRef} type="file" hidden accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
      </section>
      <section className="section-preview flow-section">
        <h2>Checklist</h2>
        <div className="tot-items">{items.map((it, i) => <ItemRow key={it.id} item={it} first={i === 0} last={i === items.length - 1} busy={busy}
          onSave={(p) => step(() => client.from("template_items").update(p).eq("id", it.id), "Item saved.")}
          onMove={(dir) => void moveItem(i, dir)} onDelete={() => step(() => client.from("template_items").delete().eq("id", it.id), "Item deleted.")} />)}</div>
        <fieldset className="flow-form tot-additem" disabled={busy}>
          <label>New item<input value={newItem.label} onChange={(e) => setNewItem({ ...newItem, label: e.target.value })} placeholder="For example: Wipe the mirror" /></label>
          <div className="tot-two">
            <label>Type<select value={newItem.kind} onChange={(e) => setNewItem({ ...newItem, kind: e.target.value as "check" | "photo" })}><option value="check">Tick box</option><option value="photo">Photo</option></select></label>
            <label className="room-check"><input type="checkbox" checked={newItem.required} onChange={(e) => setNewItem({ ...newItem, required: e.target.checked })} /><span>Required</span></label>
          </div>
        </fieldset>
        <button type="button" className="secondary-button" disabled={busy || !newItem.label.trim()} onClick={() => void addItem()}><PlusIcon size={18} />Add item</button>
      </section>
      <section className="tot-delete"><p className="section-description">Deleting this room removes it from future cleans. Past cleans keep their copy and photos.</p><Confirm label="Delete this room" disabled={busy} onConfirm={() => void deleteRoom()} /></section>
    </>
  );
}
function ItemRow({ item, first, last, busy, onSave, onMove, onDelete }: { item: Item; first: boolean; last: boolean; busy: boolean; onSave: (p: Partial<Item>) => void; onMove: (d: -1 | 1) => void; onDelete: () => void }) {
  const [label, setLabel] = useState(item.label);
  useEffect(() => setLabel(item.label), [item.label]);
  return (
    <div className="tot-item">
      <input value={label} aria-label="Checklist item" onChange={(e) => setLabel(e.target.value)} onBlur={() => { if (label.trim() && label !== item.label) onSave({ label: label.trim() }); }} disabled={busy} />
      <div className="tot-item-controls">
        <select value={item.kind} disabled={busy} onChange={(e) => onSave({ kind: e.target.value as Item["kind"] })} aria-label="Type"><option value="check">Tick box</option><option value="photo">Photo</option></select>
        <label className="room-check"><input type="checkbox" checked={item.required} disabled={busy} onChange={(e) => onSave({ required: e.target.checked })} /><span>Required</span></label>
        <span className="tot-order"><button type="button" aria-label="Move up" disabled={busy || first} onClick={() => onMove(-1)}><ArrowUpIcon size={16} /></button><button type="button" aria-label="Move down" disabled={busy || last} onClick={() => onMove(1)}><ArrowDownIcon size={16} /></button></span>
        <Confirm label="Delete" disabled={busy} onConfirm={onDelete} />
      </div>
    </div>
  );
}

// Reports: cleans in a date range, with a CSV download.
function Reports({ client, go }: { client: SupabaseClient; go: (p?: string) => void }) {
  const [from, setFrom] = useState(new Date(Date.now() - 30 * 86400000).toLocaleDateString("en-CA"));
  const [to, setTo] = useState(new Date().toLocaleDateString("en-CA"));
  const { jobs, error } = useJobs(client, (q) => q.neq("status", "cancelled").gte("scheduled_start", `${from}T00:00:00`).lte("scheduled_start", `${to}T23:59:59`).order("scheduled_start", { ascending: false }), [client, from, to]);
  const rows = jobs ?? [];
  const done = rows.filter((j) => j.submitted_at);
  const total = done.reduce((n, j) => n + (minutes(j.checked_in_at, j.checked_out_at) ?? 0), 0);
  const csv = () => {
    const head = ["Date", "Home", "Cleaner", "Status", "Started", "Finished", "Minutes", "Result", "Review note"];
    const body = rows.map((j) => { const tz = j.properties?.timezone; return [day(j.scheduled_start, tz), j.properties?.name ?? "", who(j), STATUS[j.status] ?? j.status, j.checked_in_at ? time(j.checked_in_at, tz) : "", j.checked_out_at ? time(j.checked_out_at, tz) : "", String(minutes(j.checked_in_at, j.checked_out_at) ?? ""), j.readiness ? words(j.readiness) : "", j.qc_note ?? ""]; });
    const text = [head, ...body].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" })); a.download = `TenOuttaTen cleans ${from} to ${to}.csv`; a.click();
  };
  return (<>
    <div className="tot-pagehead"><div><p className="eyebrow">REPORTS</p><h1>Cleans</h1></div><button type="button" className="secondary-button" disabled={!rows.length} onClick={csv}>Download CSV</button></div>
    <fieldset className="flow-form tot-two"><label>From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label><label>To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label></fieldset>
    <Problem text={error} />
    <div className="tot-stats"><div><strong>{rows.length}</strong><span>Cleans</span></div><div><strong>{done.length}</strong><span>Submitted</span></div><div><strong>{rows.filter((j) => j.status === "approved").length}</strong><span>Approved</span></div><div><strong>{hm(total)}</strong><span>Hours cleaned</span></div></div>
    <div className="tot-rows">{rows.map((j) => <JobRow key={j.id} job={j} go={go} />)}</div>
  </>);
}

// KDABRA Analyzer assessments made during this clean (Dec 6, 2026).
function Assessments({ client, jobId, navigate }: { client: SupabaseClient; jobId: string; navigate: Nav }) {
  const [list, setList] = useState<{ id: string; created_at: string; data: { condition?: string; urgency?: string; system?: string; tot?: { room?: string | null } } }[]>([]);
  useEffect(() => { void client.from("rs_observations").select("id,created_at,data").eq("kind", "assessment").is("property_id", null).eq("data->tot->>job_id", jobId).order("created_at").then(({ data }) => setList((data ?? []) as typeof list)); }, [client, jobId]);
  if (!list.length) return null;
  return (
    <section className="section-preview flow-section"><h2>KDABRA assessments</h2>
      <div className="tot-rows">{list.map((a) => (
        <button type="button" className="tot-row" key={a.id} onClick={() => navigate(`/clean/analyzer/${a.id}`)}>
          <span><strong>{a.data.condition ?? "Assessment"}</strong><small>{[a.data.system, a.data.tot?.room, a.data.urgency ? `${a.data.urgency} urgency` : ""].filter(Boolean).join(" · ")}</small></span><CaretRightIcon size={18} />
        </button>
      ))}</div>
    </section>
  );
}

// Reassign (before it starts) and duplicate to another day (Dec 6, 2026).
function CleanTools({ client, job, tz, open, onChanged, go }: { client: SupabaseClient; job: Job; tz: string; open: boolean; onChanged: () => void; go: (p?: string) => void }) {
  const { team } = useTeam(client);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dup, setDup] = useState<{ date: string; clock: string } | null>(null);
  const run = async (fn: () => PromiseLike<{ data?: unknown; error: { message: string } | null }>, after?: (d: unknown) => void) => {
    setBusy(true); setError("");
    const { data, error } = await fn();
    setBusy(false);
    if (error) setError(error.message); else if (after) after(data); else onChanged();
  };
  const companies = (team?.companies ?? []).filter((c) => !c.archived_at || c.id === job.company_id);
  const cleaners = (team?.people ?? []).filter((p) => p.active && !p.is_test);
  const value = job.company_id ? `c:${job.company_id}` : job.cleaner_id ? `p:${job.cleaner_id}` : "";
  const assign = (cleaner: string | null, company: string | null) => void run(() => client.rpc("tot_assign_team", { p_job: job.id, p_cleaner: cleaner, p_company: company }));
  const members = job.company_id ? cleaners.filter((p) => p.company_id === job.company_id) : [];
  return (
    <section className="tot-tools">
      {open && (
        <>
          <label className="tot-field">Who cleans
            <select value={value} disabled={busy} onChange={(e) => { const v = e.target.value; if (!v) assign(null, null); else if (v.startsWith("c:")) assign(null, v.slice(2)); else assign(v.slice(2), null); }}>
              <option value="">No one yet</option>
              {companies.length > 0 && <optgroup label="Cleaning companies">{companies.map((c) => <option key={c.id} value={`c:${c.id}`}>{c.name}</option>)}</optgroup>}
              <optgroup label="Cleaners">
                {job.cleaner_id && !job.company_id && !cleaners.some((p) => p.id === job.cleaner_id) && <option value={`p:${job.cleaner_id}`}>{who(job)}</option>}
                {cleaners.map((p) => <option key={p.id} value={`p:${p.id}`}>{p.full_name || "Team member"}{p.role === "admin" ? " (admin)" : companies.find((c) => c.id === p.company_id) ? ` (${companies.find((c) => c.id === p.company_id)!.name})` : ""}</option>)}
              </optgroup>
            </select>
          </label>
          {job.company_id && (
            <label className="tot-field">Cleaner from {job.company?.full_name ?? "the company"}
              <select value={job.cleaner_id ?? ""} disabled={busy} onChange={(e) => assign(e.target.value || null, job.company_id!)}>
                <option value="">Company to choose</option>
                {members.map((p) => <option key={p.id} value={p.id}>{p.full_name || "Team member"}</option>)}
              </select>
            </label>
          )}
        </>
      )}
      {!dup ? <button type="button" className="secondary-button" onClick={() => { const a = localParts(job.scheduled_start, tz); const next = new Date(Date.parse(`${a.date}T12:00:00`) + 86400000).toLocaleDateString("en-CA"); setDup({ date: next, clock: a.clock }); }}>Duplicate</button> : (
        <div className="tot-dup">
          <label>Copy to<input type="date" value={dup.date} onChange={(e) => setDup({ ...dup, date: e.target.value })} /></label>
          <label>at<input type="time" value={dup.clock} onChange={(e) => setDup({ ...dup, clock: e.target.value })} /></label>
          <button type="button" className="primary-button" disabled={busy} onClick={() => void run(() => client.rpc("tot_duplicate_clean", { p_job: job.id, p_start: zoned(dup.date, dup.clock, tz) }), (id) => go(`cleans/${id as string}`))}>Make copy</button>
          <button type="button" className="text-button" onClick={() => setDup(null)}>Cancel</button>
        </div>
      )}
      <Problem text={error} />
    </section>
  );
}
