// TENouttaTEN Team (Dec 6, 2026). People are the shared sign ins (profiles, through the manage-user function) with their
// RoyalSTR Directory card (company, photo, nickname, management notes). Cleaning companies are Directory businesses.
// What open access may change comes from app_settings.tot_team_policy (tot_team returns it as policy).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CameraIcon, CaretRightIcon, PlusIcon, UserIcon, UsersThreeIcon } from "@phosphor-icons/react";
import { convertPhotoToJpeg } from "../analyzer/mediaProcessing";
import { QcHistory } from "./Quality";
import SignIn from "../auth/SignIn";

type Policy = { manage_cleaners: boolean; manage_companies: boolean; manage_admins: boolean; record_payments: boolean; signed_in_admin: boolean; me?: string | null; owner?: string | null };
/** Signed in admins can change everyone; open access only what tot_team_policy allows. Admins can open every private
 * RoyalSTR record, so changing them always needs a signed in admin (Dec 6, 2026). */
const canAdmins = (p: Policy) => p.manage_admins || p.signed_in_admin;
const canCleaners = (p: Policy) => p.manage_cleaners || p.signed_in_admin;
export type Person = {
  id: string; role: "admin" | "cleaner"; full_name: string | null; active: boolean; is_test: boolean; email: string | null; phone: string | null;
  pay_type: "flat" | "hourly" | "hourly_minimum" | null; hourly_rate: number | null; minimum_hours: number | null;
  card_id: string | null; company_id: string | null; photo_path: string | null; nickname: string | null; notes: string | null; homes: string[];
};
export type Company = { id: string; name: string; email: string | null; phone: string | null; notes: string | null; photo_path: string | null; archived_at: string | null };
type TeamData = { policy: Policy; people: Person[]; companies: Company[] };
type TJob = {
  id: string; status: string; scheduled_start: string; scheduled_end: string; checked_in_at: string | null; checked_out_at: string | null; submitted_at: string | null;
  qc_note: string | null; qc_at: string | null; fee: number | null; pay_type: string | null; additional_charges: number | null; payment_status: string; paid_at: string | null;
  payment_reference: string | null; cleaner_id: string | null; company_id: string | null; properties: { name: string; timezone: string } | null; cleaner: { full_name: string | null } | null;
};
const TJOB = "id,status,scheduled_start,scheduled_end,checked_in_at,checked_out_at,submitted_at,qc_note,qc_at,fee,pay_type,additional_charges,payment_status,paid_at,payment_reference,cleaner_id,company_id,properties(name,timezone),cleaner:profiles!jobs_cleaner_id_fkey(full_name)";
const STATUS: Record<string, string> = { unassigned: "Not assigned", scheduled: "Not started", in_progress: "Cleaning now", awaiting_qc: "Waiting for review", corrections_required: "Corrections requested", approved: "Approved", not_guest_ready: "Not guest ready", cancelled: "Cancelled" };
const PAY: Record<string, string> = { flat: "Per clean (the clean's fee)", hourly: "Hourly", hourly_minimum: "Hourly with a minimum" };
const fmtDay = (iso: string, tz?: string) => new Date(iso).toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric", timeZone: tz });
const fmtTime = (iso: string, tz?: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).replace(":00", "");
const money = (n: number) => n.toLocaleString("en-CA", { style: "currency", currency: "CAD" });
const hrs = (m: number) => `${Math.floor(m / 60)}h ${String(Math.round(m % 60)).padStart(2, "0")}m`;
const workMin = (j: TJob) => (j.checked_in_at && j.checked_out_at ? Math.max(0, (Date.parse(j.checked_out_at) - Date.parse(j.checked_in_at)) / 60000) : null);
const lateMin = (j: TJob) => (j.checked_in_at ? Math.round((Date.parse(j.checked_in_at) - Date.parse(j.scheduled_start)) / 60000) : null);
/** Same rule as RoyalSTR's pay: flat uses the clean's fee; hourly uses clocked time, with the minimum when set. */
const payFor = (j: TJob, p?: Pick<Person, "hourly_rate" | "minimum_hours"> | null) => {
  const extra = Number(j.additional_charges ?? 0);
  if ((j.pay_type ?? "flat") === "flat") return Number(j.fee ?? 0) + extra;
  let h = (workMin(j) ?? 0) / 60;
  if (j.pay_type === "hourly_minimum") h = Math.max(h, Number(p?.minimum_hours ?? 0));
  return Math.round(h * Number(p?.hourly_rate ?? 0) * 100) / 100 + extra;
};
const displayName = (p: Person) => p.full_name || p.nickname || "Team member";

export function useTeam(client: SupabaseClient) {
  const [team, setTeam] = useState<TeamData | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await client.rpc("tot_team");
    if (error) setError(error.message); else setTeam(data as TeamData);
  }, [client]);
  useEffect(() => { void load(); }, [load]);
  return { team, error, load };
}

function Avatar({ client, path, company }: { client: SupabaseClient; path: string | null; company?: boolean }) {
  const [url, setUrl] = useState("");
  useEffect(() => { let live = true; if (path) void client.storage.from("team").createSignedUrl(path, 3600).then(({ data }) => { if (live && data?.signedUrl) setUrl(data.signedUrl); }); else setUrl(""); return () => { live = false; }; }, [client, path]);
  return <span className="team-avatar">{url ? <img src={url} alt="" /> : company ? <UsersThreeIcon size={24} weight="duotone" /> : <UserIcon size={24} weight="duotone" />}</span>;
}
/** An error message that scrolls itself into view, so a problem from a button low on the page is seen on a phone. */
function Err({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (text) ref.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }, [text]);
  return text ? <p ref={ref} className="practice-error" role="alert">{text}</p> : null;
}
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
function Armed({ label, armed: armedLabel, onConfirm, disabled }: { label: string; armed: string; onConfirm: () => void; disabled?: boolean }) {
  const [on, setOn] = useState(false);
  useEffect(() => { if (!on) return; const t = window.setTimeout(() => setOn(false), 5000); return () => window.clearTimeout(t); }, [on]);
  return <button type="button" className="secondary-button tot-danger-button" disabled={disabled} onClick={() => (on ? (setOn(false), onConfirm()) : setOn(true))}>{on ? armedLabel : label}</button>;
}
async function uploadTeamPhoto(client: SupabaseClient, folder: string, file: File) {
  const jpeg = await convertPhotoToJpeg(file).catch(() => file);
  const path = `${folder}/${crypto.randomUUID()}.jpg`;
  const { error } = await client.storage.from("team").upload(path, jpeg, { contentType: "image/jpeg" });
  if (error) throw new Error("The photo could not be uploaded.");
  return path;
}
async function manageUser(client: SupabaseClient, body: Record<string, unknown>) {
  const { data, error } = await client.functions.invoke("manage-user", { body });
  if (error) {
    let msg = error.message;
    try { const j = await (error as { context?: Response }).context?.json(); if (j?.error) msg = j.error; } catch { /* keep the message */ }
    throw new Error(msg);
  }
  if ((data as { error?: string })?.error) throw new Error((data as { error: string }).error);
  return data as Record<string, unknown>;
}

/** Shown where an admin change needs an admin to sign in first. Signing in here keeps you on this page. */
function AdminGate({ onSignedIn, what }: { onSignedIn: () => void; what: string }) {
  return (
    <div className="section-preview flow-section team-admin-gate">
      <h2>Sign in as an admin to {what}</h2>
      <p className="section-description">Admins can open every private RoyalSTR record, so adding, changing, turning off or deleting an admin needs a signed in admin. Cleaners and companies stay open to manage without a sign in.</p>
      <SignIn startOpen onChange={onSignedIn} note="Use your RoyalSTR email and password." />
    </div>
  );
}

// ---------- List ----------
export function TeamPage({ client, go }: { client: SupabaseClient; go: (p?: string) => void }) {
  const { team, error, load } = useTeam(client);
  const [view, setView] = useState<"people" | "companies">(() => (new URLSearchParams(window.location.search).get("view") === "companies" ? "companies" : "people"));
  const [adding, setAdding] = useState<"" | "person" | "admin" | "company">("");
  const [gate, setGate] = useState(false);
  const [showOff, setShowOff] = useState(false);
  if (!team) return error ? <p className="practice-error">{error}</p> : <p className="section-description">Loading…</p>;
  const co = (id: string | null) => team.companies.find((c) => c.id === id)?.name;
  const cleaners = team.people.filter((p) => p.role === "cleaner" && (showOff || p.active));
  const admins = team.people.filter((p) => p.role === "admin" && (showOff || p.active));
  const off = team.people.filter((p) => !p.active).length;
  const row = (p: Person) => (
    <button type="button" className="team-row" key={p.id} onClick={() => go(`team/${p.id}`)}>
      <Avatar client={client} path={p.photo_path} />
      <span className="team-row-main"><strong>{displayName(p)}</strong><small>{[p.role === "admin" ? "Admin" : co(p.company_id) ?? "Independent cleaner", p.phone, !p.active ? "Turned off" : "", p.is_test ? "Test account" : ""].filter(Boolean).join(" · ")}</small></span>
      <CaretRightIcon size={18} />
    </button>
  );
  return (
    <>
      <div className="tot-pagehead"><div><p className="eyebrow">TEAM</p><h1>Team</h1><p className="section-description">Cleaners, cleaning companies and admins. Everyone here is the same person in RoyalSTR.</p></div></div>
      <div className="tot-seg"><button type="button" className={view === "people" ? "active" : ""} onClick={() => setView("people")}>People</button><button type="button" className={view === "companies" ? "active" : ""} onClick={() => setView("companies")}>Companies</button></div>
      {view === "people" ? (
        <>
          {canCleaners(team.policy) && !adding && <button type="button" className="primary-button tot-new" onClick={() => setAdding("person")}><PlusIcon size={18} />Add a cleaner</button>}
          {adding === "person" && <AddPerson client={client} team={team} onCancel={() => setAdding("")} onDone={(id) => go(`team/${id}`)} />}
          <section className="tot-section"><h2>Cleaners</h2>{cleaners.length ? <div className="team-list">{cleaners.map(row)}</div> : <p className="section-description">No cleaners yet.</p>}</section>
          <section className="tot-section"><h2>Admins</h2>
            {adding !== "admin" && <button type="button" className="secondary-button tot-new" onClick={() => (canAdmins(team.policy) ? setAdding("admin") : setGate(!gate))}><PlusIcon size={18} />Add an administrator</button>}
            {adding === "admin" && <AddPerson client={client} team={team} role="admin" onCancel={() => setAdding("")} onDone={(id) => go(`team/${id}`)} />}
            {gate && !canAdmins(team.policy) && <AdminGate what="manage administrators" onSignedIn={() => { setGate(false); void load(); }} />}
            <div className="team-list">{admins.map(row)}</div>
            <p className="section-description">Open an admin to edit, turn off or delete them. The owner account is always kept.</p></section>
          {off > 0 && <button type="button" className="text-button" onClick={() => setShowOff(!showOff)}>{showOff ? "Hide" : "Show"} people who are turned off ({off})</button>}
        </>
      ) : (
        <>
          {team.policy.manage_companies && !adding && <button type="button" className="primary-button tot-new" onClick={() => setAdding("company")}><PlusIcon size={18} />Add a company</button>}
          {adding === "company" && <CompanyForm client={client} onCancel={() => setAdding("")} onDone={(id) => go(`team/company/${id}`)} />}
          <section className="tot-section">{team.companies.length ? <div className="team-list">{team.companies.filter((c) => showOff || !c.archived_at).map((c) => (
            <button type="button" className="team-row" key={c.id} onClick={() => go(`team/company/${c.id}`)}>
              <Avatar client={client} path={c.photo_path} company />
              <span className="team-row-main"><strong>{c.name}</strong><small>{[count(team.people.filter((p) => p.company_id === c.id).length, "cleaner"), c.phone, c.archived_at ? "Archived" : ""].filter(Boolean).join(" · ")}</small></span>
              <CaretRightIcon size={18} />
            </button>
          ))}</div> : <p className="section-description">No cleaning companies yet.</p>}</section>
          {team.companies.some((c) => c.archived_at) && <button type="button" className="text-button" onClick={() => setShowOff(!showOff)}>{showOff ? "Hide" : "Show"} archived companies</button>}
        </>
      )}
    </>
  );
}

function AddPerson({ client, team, onDone, onCancel, company, role = "cleaner" }: { client: SupabaseClient; team: TeamData; onDone: (id: string) => void; onCancel: () => void; company?: string; role?: "admin" | "cleaner" }) {
  const admin = role === "admin";
  const [f, setF] = useState({ full_name: "", phone: "", email: "", company_id: company ?? "", pay_type: "flat", hourly_rate: "", minimum_hours: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const save = async () => {
    setBusy(true); setError("");
    try {
      const r = await manageUser(client, admin ? { action: "create", role: "admin", full_name: f.full_name, phone: f.phone, email: f.email } : { action: "create", role: "cleaner", full_name: f.full_name, phone: f.phone, email: f.email, pay_type: f.pay_type, hourly_rate: f.hourly_rate, minimum_hours: f.minimum_hours });
      const id = r.id as string;
      if (f.company_id) { const c = await client.rpc("tot_save_member_card", { p_profile: id, p_details: { company_id: f.company_id } }); if (c.error) throw new Error(c.error.message); }
      onDone(id);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <section className="section-preview flow-section">
      <h2>{admin ? "Add an administrator" : "Add a cleaner"}</h2>
      <fieldset className="flow-form" disabled={busy}>
        <label>Full name<input value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></label>
        <div className="tot-two"><label>Phone<input type="tel" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label><label>{admin ? "Email (their sign in)" : "Email (optional)"}<input type="email" inputMode="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label></div>
        {!admin && <>
        <label>Company<select value={f.company_id} onChange={(e) => setF({ ...f, company_id: e.target.value })}><option value="">Independent cleaner</option>{team.companies.filter((c) => !c.archived_at).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label>Pay<select value={f.pay_type} onChange={(e) => setF({ ...f, pay_type: e.target.value })}>{Object.entries(PAY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        {f.pay_type !== "flat" && <div className="tot-two"><label>Hourly rate (CAD)<input type="number" min="0" step="0.01" inputMode="decimal" value={f.hourly_rate} onChange={(e) => setF({ ...f, hourly_rate: e.target.value })} /></label>
          {f.pay_type === "hourly_minimum" && <label>Minimum hours<input type="number" min="0" step="0.25" inputMode="decimal" value={f.minimum_hours} onChange={(e) => setF({ ...f, minimum_hours: e.target.value })} /></label>}</div>}
        </>}
      </fieldset>
      <p className="section-description">{admin ? "An administrator can open TENouttaTEN and RoyalSTR. They sign in with this email; set their password with them in RoyalSTR." : "They get one RoyalSTR identity. With no email, a private placeholder is used and nothing is ever emailed."}</p>
      <Err text={error} />
      <div className="tot-actions"><button type="button" className="primary-button" disabled={busy || !f.full_name.trim() || (admin && !/^\S+@\S+\.\S+$/.test(f.email.trim()))} onClick={() => void save()}>{busy ? "Adding…" : admin ? "Add administrator" : "Add cleaner"}</button><button type="button" className="text-button" onClick={onCancel}>Cancel</button></div>
    </section>
  );
}

function CompanyForm({ client, company, onDone, onCancel }: { client: SupabaseClient; company?: Company; onDone: (id: string) => void; onCancel?: () => void }) {
  const [f, setF] = useState({ name: company?.name ?? "", phone: company?.phone ?? "", email: company?.email ?? "", notes: company?.notes ?? "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const save = async () => {
    setBusy(true); setError(""); setSaved("");
    const { data, error } = await client.rpc("tot_save_company", { p_id: company?.id ?? null, p_details: f, p_archive: null });
    setBusy(false);
    if (error) setError(error.message); else { setSaved("Saved."); onDone(data as string); }
  };
  return (
    <section className="section-preview flow-section">
      <h2>{company ? "Company details" : "Add a company"}</h2>
      <fieldset className="flow-form" disabled={busy}>
        <label>Company name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <div className="tot-two"><label>Phone<input type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label><label>Email<input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label></div>
        <label>Management notes<textarea rows={3} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></label>
      </fieldset>
      <Err text={error} />{saved && <p className="room-save-state">{saved}</p>}
      <div className="tot-actions"><button type="button" className="primary-button" disabled={busy || !f.name.trim()} onClick={() => void save()}>{busy ? "Saving…" : company ? "Save company" : "Add company"}</button>{onCancel && <button type="button" className="text-button" onClick={onCancel}>Cancel</button>}</div>
    </section>
  );
}

// ---------- Shared work views ----------
function useWork(client: SupabaseClient, column: "cleaner_id" | "company_id", id: string) {
  const [jobs, setJobs] = useState<TJob[] | null>(null);
  useEffect(() => { void client.from("jobs").select(TJOB).eq(column, id).neq("status", "cancelled").order("scheduled_start", { ascending: false }).limit(500).then(({ data }) => setJobs((data ?? []) as unknown as TJob[])); }, [client, column, id]);
  return jobs;
}
function JobLine({ j, go, showCleaner }: { j: TJob; go: (p?: string) => void; showCleaner?: boolean }) {
  const tz = j.properties?.timezone;
  return (
    <button type="button" className="tot-row" onClick={() => go(`cleans/${j.id}`)}>
      <span><strong>{j.properties?.name ?? "Home"}</strong><small>{fmtDay(j.scheduled_start, tz)} · {fmtTime(j.scheduled_start, tz)} to {fmtTime(j.scheduled_end, tz)}{showCleaner ? ` · ${j.cleaner?.full_name ?? "Cleaner not chosen"}` : ""}</small></span>
      <span className={`tot-chip s-${j.status}`}>{STATUS[j.status] ?? j.status}</span><CaretRightIcon size={18} />
    </button>
  );
}
function Work({ jobs, go, showCleaner }: { jobs: TJob[]; go: (p?: string) => void; showCleaner?: boolean }) {
  const now = Date.now();
  const upcoming = jobs.filter((j) => !j.submitted_at && Date.parse(j.scheduled_end) >= now - 12 * 3600000).reverse();
  const history = jobs.filter((j) => !upcoming.includes(j));
  return (<>
    <section className="tot-section"><h2>Upcoming</h2>{upcoming.length ? <div className="tot-rows">{upcoming.map((j) => <JobLine key={j.id} j={j} go={go} showCleaner={showCleaner} />)}</div> : <p className="section-description">Nothing scheduled.</p>}</section>
    <section className="tot-section"><h2>History</h2>{history.length ? <div className="tot-rows">{history.map((j) => <JobLine key={j.id} j={j} go={go} showCleaner={showCleaner} />)}</div> : <p className="section-description">No past cleans.</p>}</section>
  </>);
}
function Performance({ jobs, go }: { jobs: TJob[]; go: (p?: string) => void }) {
  const [from, setFrom] = useState(new Date(Date.now() - 90 * 86400000).toLocaleDateString("en-CA"));
  const [to, setTo] = useState(new Date().toLocaleDateString("en-CA"));
  const inRange = jobs.filter((j) => j.scheduled_start.slice(0, 10) >= from && j.scheduled_start.slice(0, 10) <= to);
  const past = inRange.filter((j) => Date.parse(j.scheduled_start) < Date.now());
  const started = past.filter((j) => j.checked_in_at);
  const late = started.map(lateMin).filter((m): m is number => m != null);
  const onTime = late.filter((m) => m <= 15).length;
  const worked = past.map(workMin).filter((m): m is number => m != null);
  const reviewed = inRange.filter((j) => j.status === "approved" || j.status === "corrections_required" || (j.qc_at && j.qc_note));
  const approved = inRange.filter((j) => j.status === "approved").length;
  const corrections = inRange.filter((j) => j.status === "corrections_required" || (j.qc_note && j.status !== "approved"));
  const missed = past.filter((j) => !j.checked_in_at && Date.parse(j.scheduled_end) < Date.now());
  return (
    <section className="section-preview flow-section">
      <fieldset className="flow-form tot-two"><label>From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label><label>To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label></fieldset>
      <h2>Attendance</h2>
      <div className="ops-tiles hub-tiles">
        <div className="ops-tile t-blue"><strong>{past.length}</strong><span>Cleans scheduled</span></div>
        <div className={`ops-tile t-${started.length ? "green" : "grey"}`}><strong>{started.length}</strong><span>Showed up</span></div>
        <div className={`ops-tile t-${missed.length ? "red" : "grey"}`}><strong>{missed.length}</strong><span>Never started</span></div>
        <div className="ops-tile t-grey"><strong className={late.length ? "" : "small"}>{late.length ? `${Math.round((100 * onTime) / late.length)}%` : "None yet"}</strong><span>On time (15 min)</span></div>
        <div className="ops-tile t-grey"><strong className={late.length ? "" : "small"}>{late.length ? `${Math.round(late.reduce((a, b) => a + b, 0) / late.length)} min` : "None yet"}</strong><span>Average start versus plan</span></div>
        <div className="ops-tile t-blue"><strong className="small">{hrs(worked.reduce((a, b) => a + b, 0))}</strong><span>Hours worked</span></div>
      </div>
      <h2>Quality</h2>
      <div className="ops-tiles hub-tiles">
        <div className="ops-tile t-green"><strong>{approved}</strong><span>Approved</span></div>
        <div className={`ops-tile t-${corrections.length ? "amber" : "grey"}`}><strong>{corrections.length}</strong><span>Corrections</span></div>
        <div className="ops-tile t-grey"><strong className={reviewed.length ? "" : "small"}>{reviewed.length ? `${Math.round((100 * approved) / reviewed.length)}%` : "None yet"}</strong><span>Passed review</span></div>
      </div>
      {corrections.length > 0 && <><h3>Correction history</h3><div className="tot-rows">{corrections.map((j) => (
        <button type="button" className="tot-row" key={j.id} onClick={() => go(`cleans/${j.id}`)}><span><strong>{j.properties?.name} · {fmtDay(j.scheduled_start, j.properties?.timezone)}</strong><small>{j.qc_note || "No note"}</small></span><CaretRightIcon size={18} /></button>
      ))}</div></>}
      <p className="section-description">Hours worked are from clock in to clock out. Missing times count as nothing, never as a guess.</p>
    </section>
  );
}
function PayRecords({ jobs, person, people, go }: { jobs: TJob[]; person?: Person; people?: Person[]; go: (p?: string) => void }) {
  const rateOf = (j: TJob) => person ?? people?.find((p) => p.id === j.cleaner_id) ?? null;
  const done = jobs.filter((j) => j.status === "approved" || j.payment_status === "paid");
  const paid = done.filter((j) => j.payment_status === "paid"), owed = done.filter((j) => j.payment_status !== "paid");
  const sum = (l: TJob[]) => l.reduce((n, j) => n + payFor(j, rateOf(j)), 0);
  return (
    <section className="section-preview flow-section">
      <h2>Pay</h2>
      {person && <p className="section-description">{PAY[person.pay_type ?? "flat"]}{person.pay_type !== "flat" && person.hourly_rate != null ? `, ${money(person.hourly_rate)} an hour` : ""}{person.pay_type === "hourly_minimum" && person.minimum_hours ? `, at least ${person.minimum_hours} hours` : ""}.</p>}
      <div className="ops-tiles hub-tiles">
        <div className={`ops-tile t-${owed.length ? "amber" : "grey"}`}><strong className="small">{money(sum(owed))}</strong><span>Approved, not paid ({owed.length})</span></div>
        <div className="ops-tile t-green"><strong className="small">{money(sum(paid))}</strong><span>Paid ({paid.length})</span></div>
      </div>
      {done.length ? <div className="tot-rows">{done.map((j) => (
        <button type="button" className="tot-row" key={j.id} onClick={() => go(`cleans/${j.id}`)}>
          <span><strong>{j.properties?.name} · {fmtDay(j.scheduled_start, j.properties?.timezone)}</strong><small>{!person && j.cleaner?.full_name ? `${j.cleaner.full_name} · ` : ""}{money(payFor(j, rateOf(j)))}{j.paid_at ? ` · paid ${fmtDay(j.paid_at)}${j.payment_reference ? ` · ${j.payment_reference}` : ""}` : ""}</small></span>
          <b className={`ops-pill p-${j.payment_status === "paid" ? "green" : "amber"}`}>{j.payment_status === "paid" ? "Paid" : "Owed"}</b>
        </button>
      ))}</div> : <p className="section-description">No approved cleans yet.</p>}
      <p className="section-description">Payments are recorded in RoyalSTR (Cleaners, Record and pay) for now. This list updates from those records.</p>
    </section>
  );
}

// ---------- Person ----------
const PTABS = [["profile", "Profile"], ["work", "Cleans"], ["performance", "Attendance and quality"], ["pay", "Pay"]] as const;
export function PersonPage({ client, id, go }: { client: SupabaseClient; id: string; go: (p?: string) => void }) {
  const { team, load } = useTeam(client);
  const jobs = useWork(client, "cleaner_id", id);
  const [tab, setTab] = useState<(typeof PTABS)[number][0]>("profile");
  const person = team?.people.find((p) => p.id === id);
  if (!team) return <p className="section-description">Loading…</p>;
  if (!person) return <><button type="button" className="text-button" onClick={() => go("team")}>All of the team</button><p className="practice-error">This person was not found.</p></>;
  const company = team.companies.find((c) => c.id === person.company_id);
  const can = person.role === "admin" ? canAdmins(team.policy) : canCleaners(team.policy);
  return (
    <>
      <button type="button" className="text-button tot-back" onClick={() => go("team")}>All of the team</button>
      <article className="team-head"><Avatar client={client} path={person.photo_path} /><div><p className="eyebrow">{person.role === "admin" ? "ADMIN" : company ? `CLEANER · ${company.name.toUpperCase()}` : "INDEPENDENT CLEANER"}</p><h1>{displayName(person)}</h1><p>{[person.phone, person.email].filter(Boolean).join(" · ")}{!person.active ? " · Turned off" : ""}</p></div></article>
      <div className="tot-seg hub-tabs">{PTABS.map(([k, label]) => <button key={k} type="button" className={tab === k ? "active" : ""} onClick={() => setTab(k)}>{label}</button>)}</div>
      {tab === "profile" && !can && <AdminGate what="change this administrator" onSignedIn={() => void load()} />}
      {tab === "profile" && <PersonProfile client={client} team={team} person={person} can={can} onChanged={() => void load()} onGone={() => go("team")} go={go} />}
      {tab === "work" && (jobs ? <Work jobs={jobs} go={go} /> : <p className="section-description">Loading…</p>)}
      {tab === "performance" && (jobs ? <><Performance jobs={jobs} go={go} /><QcHistory client={client} go={go} cleanerId={id} /></> : <p className="section-description">Loading…</p>)}
      {tab === "pay" && (jobs ? <PayRecords jobs={jobs} person={person} go={go} /> : <p className="section-description">Loading…</p>)}
    </>
  );
}

function PersonProfile({ client, team, person, can, onChanged, onGone, go }: { client: SupabaseClient; team: TeamData; person: Person; can: boolean; onChanged: () => void; onGone: () => void; go: (p?: string) => void }) {
  const start = useCallback(() => ({
    full_name: person.full_name ?? "", phone: person.phone ?? "", email: person.email ?? "", nickname: person.nickname ?? "", notes: person.notes ?? "",
    company_id: person.company_id ?? "", pay_type: person.pay_type ?? "flat", hourly_rate: person.hourly_rate ?? "", minimum_hours: person.minimum_hours ?? "",
  }), [person]);
  const [f, setF] = useState<Record<string, string | number>>(start);
  useEffect(() => setF(start()), [start]);
  const [homes, setHomes] = useState<{ id: string; name: string }[]>([]);
  const [picked, setPicked] = useState<string[]>(person.homes);
  useEffect(() => setPicked(person.homes), [person.homes]);
  useEffect(() => { void client.from("properties").select("id,name").is("archived_at", null).order("name").then(({ data }) => setHomes((data ?? []) as typeof homes)); }, [client]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [preview, setPreview] = useState<{ blockers: string[]; unassign: number; test_cleans: number } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const act = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true); setError(""); setNotice("");
    try { await fn(); setNotice(done); onChanged(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const rpc = async (name: string, args: Record<string, unknown>) => { const { error } = await client.rpc(name, args); if (error) throw new Error(error.message); };
  const save = () => act(async () => {
    if (person.role === "cleaner") await manageUser(client, { action: "update", id: person.id, full_name: f.full_name, phone: f.phone, email: f.email, pay_type: f.pay_type, hourly_rate: f.hourly_rate, minimum_hours: f.minimum_hours });
    else await manageUser(client, { action: "update", id: person.id, full_name: f.full_name, phone: f.phone, email: f.email });
    await rpc("tot_save_member_card", { p_profile: person.id, p_details: { nickname: f.nickname, notes: f.notes, ...(person.role === "cleaner" ? { company_id: f.company_id } : {}) } });
    if (person.role === "cleaner") await rpc("tot_set_member_homes", { p_profile: person.id, p_homes: picked });
  }, "Saved.");
  const photo = (p: File) => act(async () => {
    const path = await uploadTeamPhoto(client, `people/${person.id}`, p);
    await rpc("tot_save_member_card", { p_profile: person.id, p_details: { photo_path: path } });
    if (person.photo_path) await client.storage.from("team").remove([person.photo_path]);
  }, "Photo saved.");
  const toggle = () => act(() => manageUser(client, { action: "set_active", id: person.id, active: !person.active }), person.active ? "Turned off. Their history stays." : "Turned back on.");
  const check = () => act(async () => setPreview((await manageUser(client, { action: "preview_delete", id: person.id })) as never), "");
  const remove = () => act(async () => {
    await manageUser(client, { action: "delete", id: person.id, confirm_unassign: true });
    if (person.photo_path) await client.storage.from("team").remove([person.photo_path]);
    onGone();
  }, "Deleted.");
  const field = (k: string, label: string, type = "text") => <label>{label}<input type={type} value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>;
  return (
    <>
      <section className="section-preview flow-section">
        <h2>Photo</h2>
        <div className="team-photo-row"><Avatar client={client} path={person.photo_path} /><button type="button" className="secondary-button hub-auto" disabled={busy || !can} onClick={() => file.current?.click()}><CameraIcon size={18} /> {person.photo_path ? "Replace photo" : "Add photo"}</button></div>
        <input ref={file} type="file" hidden accept="image/*" onChange={(e) => { const p = e.target.files?.[0]; e.target.value = ""; if (p) void photo(p); }} />
      </section>
      <section className="section-preview flow-section">
        <h2>Details</h2>
        <fieldset className="flow-form" disabled={busy || !can}>
          {person.role === "cleaner" ? <>
            {field("full_name", "Full name")}
            <div className="tot-two">{field("phone", "Phone", "tel")}{field("email", "Email", "email")}</div>
            {field("nickname", "Goes by")}
            <label>Company<select value={f.company_id} onChange={(e) => setF({ ...f, company_id: e.target.value })}><option value="">Independent cleaner</option>{team.companies.filter((c) => !c.archived_at || c.id === person.company_id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <label>Pay<select value={f.pay_type} onChange={(e) => setF({ ...f, pay_type: e.target.value })}>{Object.entries(PAY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            {f.pay_type !== "flat" && <div className="tot-two">{field("hourly_rate", "Hourly rate (CAD)", "number")}{f.pay_type === "hourly_minimum" && field("minimum_hours", "Minimum hours", "number")}</div>}
            <fieldset className="team-homes"><legend>Homes they usually clean</legend>{homes.map((h) => (
              <label key={h.id} className="team-check"><input type="checkbox" checked={picked.includes(h.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, h.id] : picked.filter((x) => x !== h.id))} />{h.name}</label>
            ))}</fieldset>
          </> : <>
            {field("full_name", "Full name")}
            <div className="tot-two">{field("phone", "Phone", "tel")}{field("email", "Email (their sign in)", "email")}</div>
            {field("nickname", "Goes by")}
          </>}
          <label>Management notes<textarea rows={3} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></label>
        </fieldset>
        <Err text={error} />{notice && <p className="room-save-state">{notice}</p>}
        {can && <button type="button" className="primary-button" disabled={busy || (person.role === "cleaner" && !String(f.full_name).trim())} onClick={() => void save()}>{busy ? "Saving…" : "Save"}</button>}
        {!can && <p className="section-description">Sign in as an admin above to change this administrator.</p>}
      </section>
      {can && (person.id === team.policy.owner || person.id === team.policy.me) && person.role === "admin" && <p className="section-description">{person.id === team.policy.owner ? "This is the owner account. It cannot be turned off or deleted." : "This is you. Another admin can turn off or delete your account."}</p>}
      {can && person.id !== team.policy.owner && person.id !== team.policy.me && (
        <section className="section-preview flow-section">
          <h2>Turn off or delete</h2>
          <p className="section-description">{person.active ? "Turning someone off stops them signing in and being offered cleans. Their cleans, hours, reviews and pay stay." : "This person is turned off. Their history is kept."}</p>
          <button type="button" className="secondary-button hub-auto" disabled={busy} onClick={() => void toggle()}>{person.active ? "Turn off" : "Turn back on"}</button>
          <div className="hub-delete">
            {!preview ? <button type="button" className="text-button" disabled={busy} onClick={() => void check()}>Check whether they can be deleted</button>
              : preview.blockers.length ? <><p className="section-description"><strong>Delete is not available.</strong> Turn them off instead.</p><ul className="hub-reasons">{preview.blockers.map((b) => <li key={b}>{b}</li>)}</ul></>
              : <><p className="section-description">Delete removes this person's sign in.{preview.unassign ? ` ${preview.unassign} upcoming clean${preview.unassign === 1 ? "" : "s"} will need a new cleaner.` : ""}{preview.test_cleans ? ` ${preview.test_cleans} test clean${preview.test_cleans === 1 ? "" : "s"} go too.` : ""} Records from real work stay without their name.</p>
                <Armed label="Delete this person" armed="Tap again to delete for good" disabled={busy} onConfirm={() => void remove()} /></>}
          </div>
        </section>
      )}
      {person.company_id && <button type="button" className="text-button" onClick={() => go(`team/company/${person.company_id}`)}>Open their company</button>}
    </>
  );
}

// ---------- Company ----------
const CTABS = [["details", "Details"], ["cleaners", "Cleaners"], ["work", "Cleans"], ["performance", "Attendance and quality"], ["pay", "Pay"]] as const;
export function CompanyPage({ client, id, go }: { client: SupabaseClient; id: string; go: (p?: string) => void }) {
  const { team, load } = useTeam(client);
  const jobs = useWork(client, "company_id", id);
  const [tab, setTab] = useState<(typeof CTABS)[number][0]>("details");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [join, setJoin] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const company = team?.companies.find((c) => c.id === id);
  const members = useMemo(() => team?.people.filter((p) => p.company_id === id) ?? [], [team, id]);
  if (!team) return <p className="section-description">Loading…</p>;
  if (!company) return <><button type="button" className="text-button" onClick={() => go("team?view=companies")}>All companies</button><p className="practice-error">This company was not found.</p></>;
  const act = async (fn: () => Promise<unknown>) => { setBusy(true); setError(""); try { await fn(); await load(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } };
  const rpc = async (name: string, args: Record<string, unknown>) => { const { data, error } = await client.rpc(name, args); if (error) throw new Error(error.message); return data; };
  const can = team.policy.manage_companies;
  return (
    <>
      <button type="button" className="text-button tot-back" onClick={() => go("team?view=companies")}>All companies</button>
      <article className="team-head"><Avatar client={client} path={company.photo_path} company /><div><p className="eyebrow">{company.archived_at ? "ARCHIVED COMPANY" : "CLEANING COMPANY"}</p><h1>{company.name}</h1><p>{[company.phone, company.email, count(members.length, "cleaner")].filter(Boolean).join(" · ")}</p></div></article>
      <div className="tot-seg hub-tabs">{CTABS.map(([k, label]) => <button key={k} type="button" className={tab === k ? "active" : ""} onClick={() => setTab(k)}>{label}</button>)}</div>
      <Err text={error} />
      {tab === "details" && <>
        <section className="section-preview flow-section"><h2>Logo or photo</h2>
          <div className="team-photo-row"><Avatar client={client} path={company.photo_path} company /><button type="button" className="secondary-button hub-auto" disabled={busy || !can} onClick={() => file.current?.click()}><CameraIcon size={18} /> {company.photo_path ? "Replace" : "Add photo"}</button></div>
          <input ref={file} type="file" hidden accept="image/*" onChange={(e) => { const p = e.target.files?.[0]; e.target.value = ""; if (p) void act(async () => { const path = await uploadTeamPhoto(client, `companies/${company.id}`, p); await rpc("tot_save_company", { p_id: company.id, p_details: { photo_path: path }, p_archive: null }); if (company.photo_path) await client.storage.from("team").remove([company.photo_path]); }); }} />
        </section>
        {can ? <CompanyForm client={client} company={company} onDone={() => void load()} /> : null}
        {can && <section className="section-preview flow-section"><h2>{company.archived_at ? "Archived" : "Archive or delete"}</h2>
          <p className="section-description">{company.archived_at ? "Archived companies cannot get new cleans. Their history stays." : "Archive keeps every clean and record. Delete works only when no clean names this company; its cleaners stay, as independent cleaners."}</p>
          <div className="tot-actions">
            <button type="button" className="secondary-button hub-auto" disabled={busy} onClick={() => void act(() => rpc("tot_save_company", { p_id: company.id, p_details: {}, p_archive: !company.archived_at }))}>{company.archived_at ? "Restore company" : "Archive company"}</button>
            <Armed label="Delete company" armed="Tap again to delete" disabled={busy} onConfirm={() => void act(async () => { const photo = await rpc("tot_delete_company", { p_id: company.id }); if (photo) await client.storage.from("team").remove([photo as string]); go("team?view=companies"); })} />
          </div>
        </section>}
      </>}
      {tab === "cleaners" && <section className="tot-section">
        {members.length ? <div className="team-list">{members.map((p) => (
          <button type="button" className="team-row" key={p.id} onClick={() => go(`team/${p.id}`)}><Avatar client={client} path={p.photo_path} /><span className="team-row-main"><strong>{displayName(p)}</strong><small>{[p.phone, !p.active ? "Turned off" : ""].filter(Boolean).join(" · ")}</small></span><CaretRightIcon size={18} /></button>
        ))}</div> : <p className="section-description">No cleaners in this company yet.</p>}
        {team.policy.manage_cleaners && <>
          <div className="team-join"><select value={join} onChange={(e) => setJoin(e.target.value)}><option value="">Add an existing cleaner…</option>{team.people.filter((p) => p.role === "cleaner" && p.active && p.company_id !== id).map((p) => <option key={p.id} value={p.id}>{displayName(p)}{p.company_id ? " (moves from another company)" : ""}</option>)}</select>
            <button type="button" className="secondary-button hub-auto" disabled={busy || !join} onClick={() => void act(async () => { await rpc("tot_save_member_card", { p_profile: join, p_details: { company_id: id } }); setJoin(""); })}>Add</button></div>
          {!adding ? <button type="button" className="primary-button tot-new" onClick={() => setAdding(true)}><PlusIcon size={18} />New cleaner for {company.name}</button>
            : <AddPerson client={client} team={team} company={id} onCancel={() => setAdding(false)} onDone={() => { setAdding(false); void load(); }} />}
        </>}
      </section>}
      {tab === "work" && (jobs ? <Work jobs={jobs} go={go} showCleaner /> : <p className="section-description">Loading…</p>)}
      {tab === "performance" && (jobs ? <><Performance jobs={jobs} go={go} /><QcHistory client={client} go={go} companyId={id} /></> : <p className="section-description">Loading…</p>)}
      {tab === "pay" && (jobs ? <PayRecords jobs={jobs} people={team.people} go={go} /> : <p className="section-description">Loading…</p>)}
    </>
  );
}
