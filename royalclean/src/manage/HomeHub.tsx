// TenOuttaTen Homes hub (Dec 6, 2026): details and cover photo, add (new or from the RoyalSTR directory), archive,
// restore, delete, issues and KDABRA assessments, and a report for one home. Everything uses the existing records:
// properties (linked to rs_properties), jobs, issues, rs_observations, supply records.
import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CameraIcon, CaretRightIcon, DownloadSimpleIcon } from "@phosphor-icons/react";
import { convertPhotoToJpeg } from "../analyzer/mediaProcessing";
import { SAVED_ASSESSMENTS } from "../kdabra/saved";

export type HomeRow = {
  id: string; name: string; address: string | null; timezone: string; photo_path: string | null; default_template_id: string | null;
  archived_at?: string | null; bedrooms?: number | null; bathrooms?: number | null; checkin_time?: string | null; checkout_time?: string | null;
  standard_duration_min?: number | null; standard_fee?: number | null; parking_instructions?: string | null; garbage_instructions?: string | null;
  laundry_instructions?: string | null; supply_closet_location?: string | null; notes?: string | null; hospitable_property_id?: string | null; rs_property_id?: string | null;
};
export const HOME_FIELDS = "id,name,address,timezone,photo_path,default_template_id,archived_at,bedrooms,bathrooms,checkin_time,checkout_time,standard_duration_min,standard_fee,parking_instructions,garbage_instructions,laundry_instructions,supply_closet_location,notes,hospitable_property_id,rs_property_id";

const fmtDay = (iso: string, tz?: string) => new Date(iso).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric", timeZone: tz });
const nice = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
const money = (n: number) => n.toLocaleString("en-CA", { style: "currency", currency: "CAD" });

function Armed({ label, armedLabel = "Tap again to confirm", onConfirm, disabled, danger = true }: { label: string; armedLabel?: string; onConfirm: () => void; disabled?: boolean; danger?: boolean }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const t = window.setTimeout(() => setArmed(false), 5000); return () => window.clearTimeout(t); }, [armed]);
  return <button type="button" className={`secondary-button${danger ? " tot-danger-button" : ""}`} disabled={disabled} onClick={() => (armed ? (setArmed(false), onConfirm()) : setArmed(true))}>{armed ? armedLabel : label}</button>;
}

/** Add a home: start from a RoyalSTR directory home, or create a new one (it is added to the directory too). */
export function AddHome({ client, onDone, onCancel }: { client: SupabaseClient; onDone: (id: string) => void; onCancel: () => void }) {
  const [dir, setDir] = useState<{ id: string; name: string; address: string | null }[]>([]);
  const [pick, setPick] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { void client.rpc("tot_directory_homes").then(({ data }) => setDir((data ?? []) as typeof dir)); }, [client]);
  const save = async () => {
    setBusy(true); setError("");
    const { data, error } = await client.rpc("tot_save_home", { p_id: null, p_link: pick || null, p_details: pick ? {} : { name, address } });
    setBusy(false);
    if (error) setError(error.message); else onDone(data as string);
  };
  return (
    <section className="section-preview flow-section">
      <h2>Add a home</h2>
      <fieldset className="flow-form" disabled={busy}>
        {dir.length > 0 && <label>From the RoyalSTR directory<select value={pick} onChange={(e) => setPick(e.target.value)}><option value="">A new home</option>{dir.map((d) => <option key={d.id} value={d.id}>{d.name}{d.address ? `, ${d.address}` : ""}</option>)}</select></label>}
        {!pick && <><label>Name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Chic Copperfield Townhouse" /></label><label>Address<input value={address} onChange={(e) => setAddress(e.target.value)} /></label></>}
      </fieldset>
      <p className="section-description">{pick ? "Cleaning is set up for this directory home. Its RoyalSTR records stay as they are." : "The home is also added to the RoyalSTR directory, so both apps share one record."}</p>
      {error && <p className="practice-error" role="alert">{error}</p>}
      <div className="tot-actions"><button type="button" className="primary-button" disabled={busy || (!pick && !name.trim())} onClick={() => void save()}>{busy ? "Adding…" : "Add home"}</button><button type="button" className="text-button" onClick={onCancel}>Cancel</button></div>
    </section>
  );
}

/** Editable details, cover photo, archive or restore, delete. */
export function HomeDetails({ client, home, onSaved, onGone }: { client: SupabaseClient; home: HomeRow; onSaved: () => void; onGone: () => void }) {
  const t = (v?: string | null) => (v ?? "").slice(0, 5);
  const start = useCallback(() => ({
    name: home.name, address: home.address ?? "", timezone: home.timezone, bedrooms: home.bedrooms ?? "", bathrooms: home.bathrooms ?? "",
    checkin_time: t(home.checkin_time), checkout_time: t(home.checkout_time), standard_duration_min: home.standard_duration_min ?? "", standard_fee: home.standard_fee ?? "",
    parking_instructions: home.parking_instructions ?? "", garbage_instructions: home.garbage_instructions ?? "", laundry_instructions: home.laundry_instructions ?? "",
    supply_closet_location: home.supply_closet_location ?? "", notes: home.notes ?? "",
  }), [home]);
  const [f, setF] = useState<Record<string, string | number>>(start);
  useEffect(() => setF(start()), [start]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [blockers, setBlockers] = useState<string[] | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const [cover, setCover] = useState("");
  useEffect(() => { let live = true; if (home.photo_path) void client.storage.from("reference-photos").createSignedUrl(home.photo_path, 3600).then(({ data }) => { if (live && data?.signedUrl) setCover(data.signedUrl); }); else setCover(""); return () => { live = false; }; }, [client, home.photo_path]);
  useEffect(() => { void client.rpc("tot_home_delete_blockers", { p_id: home.id }).then(({ data }) => setBlockers((data ?? []) as string[])); }, [client, home.id]);
  const act = async (fn: () => PromiseLike<{ error: { message: string } | null } | void>, done: string) => {
    setBusy(true); setError(""); setNotice("");
    try { const r = await fn(); if (r && r.error) throw new Error(r.error.message); setNotice(done); onSaved(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const save = () => act(() => client.rpc("tot_save_home", { p_id: home.id, p_link: null, p_details: f }), "Saved.");
  const setPhoto = (picked: File) => act(async () => {
    const jpeg = await convertPhotoToJpeg(picked).catch(() => picked);
    const path = `${home.id}/cover-${crypto.randomUUID()}.jpg`;
    const up = await client.storage.from("reference-photos").upload(path, jpeg, { contentType: "image/jpeg" });
    if (up.error) throw new Error("The photo could not be uploaded.");
    const r = await client.rpc("tot_save_home", { p_id: home.id, p_link: null, p_details: { ...f, photo_path: path } });
    if (r.error) { await client.storage.from("reference-photos").remove([path]); throw new Error(r.error.message); }
    if (home.photo_path?.includes("/cover-")) await client.storage.from("reference-photos").remove([home.photo_path]);
  }, "Cover photo saved.");
  const remove = () => act(async () => {
    const { data, error } = await client.rpc("tot_delete_home", { p_id: home.id });
    if (error) throw new Error(error.message);
    const r = data as { reference_photos: string[]; inventory: string[] };
    if (r.reference_photos.length) await client.storage.from("reference-photos").remove(r.reference_photos);
    if (r.inventory.length) await client.storage.from("inventory").remove(r.inventory);
    onGone();
  }, "Home deleted.");
  const field = (k: string, label: string, type = "text", extra: Record<string, string> = {}) => (
    <label>{label}<input type={type} value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...extra} /></label>
  );
  const area = (k: string, label: string) => <label>{label}<textarea rows={2} value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>;
  return (
    <>
      <section className="section-preview flow-section">
        <h2>Cover photo</h2>
        <div className="hub-cover">{cover ? <img src={cover} alt="" /> : <span>No cover photo yet</span>}</div>
        <button type="button" className="secondary-button hub-auto" disabled={busy} onClick={() => file.current?.click()}><CameraIcon size={18} /> {home.photo_path ? "Replace cover photo" : "Add cover photo"}</button>
        <input ref={file} type="file" hidden accept="image/*" onChange={(e) => { const p = e.target.files?.[0]; e.target.value = ""; if (p) void setPhoto(p); }} />
      </section>
      <section className="section-preview flow-section">
        <h2>Details</h2>
        <fieldset className="flow-form" disabled={busy}>
          {field("name", "Name")}{field("address", "Address")}
          <div className="tot-two">{field("bedrooms", "Bedrooms", "number", { min: "0", inputMode: "numeric" })}{field("bathrooms", "Bathrooms", "number", { min: "0", step: "0.5", inputMode: "decimal" })}</div>
          <div className="tot-two">{field("checkout_time", "Guest checkout", "time")}{field("checkin_time", "Next guest check in", "time")}</div>
          <div className="tot-two">{field("standard_duration_min", "Usual clean (minutes)", "number", { min: "0", inputMode: "numeric" })}{field("standard_fee", "Usual cleaning pay (CAD)", "number", { min: "0", step: "0.01", inputMode: "decimal" })}</div>
          {area("parking_instructions", "Parking")}{area("garbage_instructions", "Garbage and recycling")}{area("laundry_instructions", "Laundry")}
          {field("supply_closet_location", "Where supplies are kept")}{area("notes", "Notes for cleaners")}
        </fieldset>
        {error && <p className="practice-error" role="alert">{error}</p>}{notice && <p className="room-save-state">{notice}</p>}
        <button type="button" className="primary-button" disabled={busy || !String(f.name ?? "").trim()} onClick={() => void save()}>{busy ? "Saving…" : "Save details"}</button>
        <p className="section-description">Name and address are shared with the RoyalSTR directory, so a change here shows in both apps.</p>
      </section>
      <section className="section-preview flow-section">
        <h2>{home.archived_at ? "Archived" : "Archive or delete"}</h2>
        {home.archived_at ? (
          <><p className="section-description">Archived {fmtDay(home.archived_at)}. It is hidden from new cleans; its history stays.</p>
            <button type="button" className="primary-button hub-auto" disabled={busy} onClick={() => void act(() => client.rpc("tot_archive_home", { p_id: home.id, p_archive: false }), "Restored.")}>Restore this home</button></>
        ) : (
          <><p className="section-description">Archiving hides the home from TenOuttaTen{home.hospitable_property_id ? " and stops new cleans from Hospitable bookings" : ""}. Everything already recorded stays, and you can restore it.</p>
            <Armed label="Archive this home" armedLabel="Tap again to archive" danger={false} disabled={busy} onConfirm={() => void act(() => client.rpc("tot_archive_home", { p_id: home.id, p_archive: true }), "Archived.")} /></>
        )}
        <div className="hub-delete">
          {blockers === null ? null : blockers.length ? (
            <><p className="section-description"><strong>Delete is not available.</strong> Archive it instead. Reasons:</p><ul className="hub-reasons">{blockers.map((b) => <li key={b}>{b}</li>)}</ul></>
          ) : (
            <><p className="section-description">Delete removes this home's rooms, checklists, reference photos and supply setup. It stays in the RoyalSTR directory if RoyalSTR uses it.</p>
              <Armed label="Delete this home" armedLabel="Tap again to delete for good" disabled={busy} onConfirm={() => void remove()} /></>
          )}
        </div>
      </section>
    </>
  );
}

type Issue = { id: string; category: string; urgency: string; notes: string | null; status: string; section_label: string | null; created_at: string; resolved_at: string | null; job_id: string | null; supply_item_id: string | null };
type Assessment = { id: string; created_at: string; data: { condition?: string; urgency?: string; system?: string; tot?: { room?: string | null; job_id?: string | null } } };

/** Maintenance issues (open first, resolve with a note) and every KDABRA assessment made at this home. */
export function HomeIssues({ client, home, openClean, openAssessment }: { client: SupabaseClient; home: HomeRow; openClean: (id: string) => void; openAssessment: (id: string) => void }) {
  const [issues, setIssues] = useState<Issue[] | null>(null);
  const [assess, setAssess] = useState<Assessment[]>([]);
  const [show, setShow] = useState<"open" | "all">("open");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const [i, a] = await Promise.all([
      client.from("issues").select("id,category,urgency,notes,status,section_label,created_at,resolved_at,job_id,supply_item_id").eq("property_id", home.id).order("created_at", { ascending: false }).limit(300),
      client.from("rs_observations").select("id,created_at,data").eq("kind", "assessment").is("property_id", null).eq("data->tot->>property_id", home.id).or(SAVED_ASSESSMENTS).order("created_at", { ascending: false }).limit(100),
    ]);
    setIssues((i.data ?? []) as Issue[]); setAssess((a.data ?? []) as Assessment[]);
  }, [client, home.id]);
  useEffect(() => { void load(); }, [load]);
  const resolve = async (x: Issue, status: "resolved" | "open") => {
    setBusy(true); setError("");
    const { error } = await client.from("issues").update(status === "resolved" ? { status, resolved_at: new Date().toISOString() } : { status, resolved_at: null }).eq("id", x.id);
    setBusy(false); if (error) setError(error.message); else void load();
  };
  if (!issues) return <p className="section-description">Loading…</p>;
  const list = issues.filter((x) => show === "all" || x.status !== "resolved");
  const tone = (u: string) => (u === "critical" || u === "before_next_guest" ? "red" : u === "needs_attention" ? "amber" : "grey");
  return (
    <>
      <section className="section-preview flow-section">
        <div className="inv-head"><h2>Issues</h2><div className="tot-seg hub-seg"><button type="button" className={show === "open" ? "active" : ""} onClick={() => setShow("open")}>Open</button><button type="button" className={show === "all" ? "active" : ""} onClick={() => setShow("all")}>All</button></div></div>
        {error && <p className="practice-error" role="alert">{error}</p>}
        {list.length ? <div className="tot-rows">{list.map((x) => (
          <div className="hub-issue" key={x.id}>
            <div className="hub-issue-top"><strong>{nice(x.category)}{x.section_label ? ` · ${x.section_label}` : ""}</strong><b className={`ops-pill p-${x.status === "resolved" ? "green" : tone(x.urgency)}`}>{x.status === "resolved" ? "Resolved" : nice(x.urgency)}</b></div>
            {x.notes && <p>{x.notes}</p>}
            <small>{fmtDay(x.created_at, home.timezone)}{x.resolved_at ? ` · resolved ${fmtDay(x.resolved_at, home.timezone)}` : ""}</small>
            <div className="tot-actions">
              {x.status === "resolved" ? <button type="button" className="text-button" disabled={busy} onClick={() => void resolve(x, "open")}>Reopen</button> : <button type="button" className="secondary-button hub-auto" disabled={busy} onClick={() => void resolve(x, "resolved")}>Mark resolved</button>}
              {x.job_id && <button type="button" className="text-button" onClick={() => openClean(x.job_id!)}>Open the clean</button>}
            </div>
          </div>
        ))}</div> : <p className="section-description">{show === "open" ? "No open issues." : "No issues reported."}</p>}
      </section>
      <section className="section-preview flow-section">
        <h2>KDABRA assessments</h2>
        {assess.length ? <div className="tot-rows">{assess.map((a) => (
          <button type="button" className="tot-row" key={a.id} onClick={() => openAssessment(a.id)}>
            <span><strong>{a.data.condition ?? "Assessment"}</strong><small>{[fmtDay(a.created_at, home.timezone), a.data.tot?.room, a.data.system, a.data.urgency ? `${a.data.urgency} urgency` : ""].filter(Boolean).join(" · ")}</small></span><CaretRightIcon size={18} />
          </button>
        ))}</div> : <p className="section-description">No assessments at this home yet.</p>}
      </section>
    </>
  );
}

type RJob = { id: string; status: string; scheduled_start: string; scheduled_end: string; checked_in_at: string | null; checked_out_at: string | null; submitted_at: string | null; readiness: string | null; qc_note: string | null; qc_at: string | null; cleaner: { full_name: string | null } | null };
/** One home's report for a date range, with an Excel download. */
export function HomeReport({ client, home }: { client: SupabaseClient; home: HomeRow }) {
  const [from, setFrom] = useState(new Date(Date.now() - 30 * 86400000).toLocaleDateString("en-CA"));
  const [to, setTo] = useState(new Date().toLocaleDateString("en-CA"));
  const [d, setD] = useState<{ jobs: RJob[]; issues: Issue[]; lines: { name: string; quantity: number; unit_price: number | null; created_at: string; delivered_qty: number | null }[]; assess: number } | null>(null);
  useEffect(() => {
    let live = true;
    const a = `${from}T00:00:00`, b = `${to}T23:59:59`;
    void Promise.all([
      client.from("jobs").select("id,status,scheduled_start,scheduled_end,checked_in_at,checked_out_at,submitted_at,readiness,qc_note,qc_at,cleaner:profiles!jobs_cleaner_id_fkey(full_name)").eq("property_id", home.id).neq("status", "cancelled").gte("scheduled_start", a).lte("scheduled_start", b).order("scheduled_start"),
      client.from("issues").select("id,category,urgency,notes,status,section_label,created_at,resolved_at,job_id,supply_item_id").eq("property_id", home.id).gte("created_at", a).lte("created_at", b),
      client.from("supply_run_lines").select("name,quantity,unit_price,created_at,delivered_qty").eq("property_id", home.id).gte("created_at", a).lte("created_at", b),
      client.from("rs_observations").select("id", { count: "exact", head: true }).eq("kind", "assessment").is("property_id", null).eq("data->tot->>property_id", home.id).or(SAVED_ASSESSMENTS).gte("created_at", a).lte("created_at", b),
    ]).then(([j, i, l, s]) => { if (live) setD({ jobs: (j.data ?? []) as unknown as RJob[], issues: (i.data ?? []) as Issue[], lines: (l.data ?? []) as never, assess: s.count ?? 0 }); });
    return () => { live = false; };
  }, [client, home.id, from, to]);
  const mins = (j: RJob) => (j.checked_in_at && j.checked_out_at ? Math.round((+new Date(j.checked_out_at) - +new Date(j.checked_in_at)) / 60000) : null);
  const late = (j: RJob) => (j.checked_in_at ? Math.round((+new Date(j.checked_in_at) - +new Date(j.scheduled_start)) / 60000) : null);
  const s = d && (() => {
    const done = d.jobs.filter((j) => j.submitted_at);
    const reviewed = d.jobs.filter((j) => j.status === "approved" || j.status === "corrections_required");
    const minutes = done.map(mins).filter((m): m is number => m != null);
    const starts = d.jobs.map(late).filter((m): m is number => m != null);
    return {
      cleans: d.jobs.length, done: done.length, approved: d.jobs.filter((j) => j.status === "approved").length, corrections: d.jobs.filter((j) => j.status === "corrections_required").length,
      passRate: reviewed.length ? Math.round((100 * d.jobs.filter((j) => j.status === "approved").length) / reviewed.length) : null,
      avg: minutes.length ? Math.round(minutes.reduce((a, b) => a + b, 0) / minutes.length) : null,
      onTime: starts.length ? Math.round((100 * starts.filter((m) => m <= 15).length) / starts.length) : null,
      issues: d.issues.length, open: d.issues.filter((x) => x.status !== "resolved").length,
      spend: d.lines.reduce((n, l) => n + (l.unit_price ?? 0) * l.quantity, 0),
    };
  })();
  const excel = async () => {
    if (!d || !s) return;
    const { default: write } = await import("write-excel-file/browser");
    const H = (x: string[]) => x.map((value) => ({ value, fontWeight: "bold" as const }));
    const R = (x: (string | number | null)[]) => x.map((value) => ({ value: value ?? "" }));
    const tz = home.timezone;
    const tm = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit", timeZone: tz }) : "");
    await write([
      { sheet: "Summary", data: [H(["Home", "From", "To"]), R([home.name, from, to]), [], H(["Measure", "Value"]),
        ...([["Cleans", s.cleans], ["Submitted", s.done], ["Approved", s.approved], ["Corrections requested", s.corrections], ["Pass rate (%)", s.passRate], ["Average clean (minutes)", s.avg], ["Started within 15 minutes (%)", s.onTime], ["Issues reported", s.issues], ["Issues still open", s.open], ["KDABRA assessments", d.assess], ["Supplies bought (CAD)", Math.round(s.spend * 100) / 100]] as [string, number | null][]).map(R)] },
      { sheet: "Cleans", data: [H(["Date", "Cleaner", "Planned start", "Started", "Finished", "Minutes", "Minutes late", "Status", "Result", "Review note"]),
        ...d.jobs.map((j) => R([fmtDay(j.scheduled_start, tz), j.cleaner?.full_name ?? "Unassigned", tm(j.scheduled_start), tm(j.checked_in_at), tm(j.checked_out_at), mins(j), late(j), nice(j.status), j.readiness ? nice(j.readiness) : "", j.qc_note ?? ""]))] },
      { sheet: "Issues", data: [H(["Reported", "Kind", "Room", "Urgency", "Note", "Status", "Resolved"]), ...d.issues.map((x) => R([fmtDay(x.created_at, tz), nice(x.category), x.section_label, nice(x.urgency), x.notes, nice(x.status), x.resolved_at ? fmtDay(x.resolved_at, tz) : ""]))] },
      { sheet: "Supplies bought", data: [H(["Date", "Item", "Quantity", "Price each", "Total", "Delivered"]), ...d.lines.map((l) => R([fmtDay(l.created_at, tz), l.name, l.quantity, l.unit_price, l.unit_price != null ? Math.round(l.unit_price * l.quantity * 100) / 100 : null, l.delivered_qty]))] },
    ] as never).toFile(`${home.name} report ${from} to ${to}.xlsx`);
  };
  return (
    <section className="section-preview flow-section">
      <div className="inv-head"><h2>Report</h2><button type="button" className="secondary-button hub-auto" disabled={!d} onClick={() => void excel()}><DownloadSimpleIcon size={18} /> Excel</button></div>
      <fieldset className="flow-form tot-two"><label>From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label><label>To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label></fieldset>
      {!s ? <p className="section-description">Loading…</p> : (
        <div className="ops-tiles hub-tiles">
          <div className="ops-tile t-blue"><strong>{s.cleans}</strong><span>Cleans</span></div>
          <div className="ops-tile t-green"><strong>{s.approved}</strong><span>Approved</span></div>
          <div className={`ops-tile t-${s.corrections ? "amber" : "grey"}`}><strong>{s.corrections}</strong><span>Corrections</span></div>
          <div className="ops-tile t-grey"><strong className={s.passRate == null ? "small" : ""}>{s.passRate == null ? "None yet" : `${s.passRate}%`}</strong><span>Passed review</span></div>
          <div className="ops-tile t-grey"><strong className={s.avg == null ? "small" : ""}>{s.avg == null ? "None yet" : `${s.avg} min`}</strong><span>Average clean</span></div>
          <div className="ops-tile t-grey"><strong className={s.onTime == null ? "small" : ""}>{s.onTime == null ? "None yet" : `${s.onTime}%`}</strong><span>Started on time</span></div>
          <div className={`ops-tile t-${s.open ? "red" : "grey"}`}><strong>{s.issues}</strong><span>Issues ({s.open} open)</span></div>
          <div className="ops-tile t-blue"><strong>{money(s.spend)}</strong><span>Supplies bought</span></div>
        </div>
      )}
      <p className="section-description">Started on time means within 15 minutes of the planned start.</p>
    </section>
  );
}
