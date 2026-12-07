// TENouttaTEN OSer (Dec 6, 2026). Cobalt look from the first TENouttaTEN design; RoyalSTR Walkthrough simplicity.
// Every clean is its own record: its own copy of the home's checklist, start and finish times, photos, counts and QC.
// The data layer is createNativeCleanerApi (real tables and database functions); this file is only the screens.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { convertPhotoToJpeg } from "../analyzer/mediaProcessing";
import type { ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  ArrowLeftIcon, ArrowRightIcon, CameraIcon, PlusIcon, CaretRightIcon, CheckCircleIcon, ClockIcon, HouseIcon, MapPinIcon, DoorOpenIcon, CookingPotIcon, ForkKnifeIcon, CouchIcon, BedIcon, BathtubIcon, WashingMachineIcon, PlantIcon, MagnifyingGlassIcon, SparkleIcon, DeskIcon, TelevisionIcon, CarIcon, StairsIcon, BarbellIcon, GameControllerIcon, PackageIcon, ScanIcon, SquaresFourIcon,
} from "@phosphor-icons/react";
import { getExplicitOpsClient } from "../manager/opsAuth";
import { whoami } from "../auth/session";
import { BrandWordmark } from "../components/BrandWordmark";
import { CleaningApplications } from "../components/CleaningApplications";
import { FluentIcon } from "../components/icons/FluentIcon";
import { OnboardingGate, openOnboarding } from "../components/Onboarding";
import {
  createNativeCleanerApi, ISSUE_CATEGORIES, ISSUE_URGENCIES,
  type IssueCategory, type IssueUrgency, type NativeCleanerApi, type NativeSnapshot, type NativeSection, type Readiness,
} from "../cleaner/nativeCleanerApi";
import "./clean.css";

type Nav = (path: string) => void;
type Property = { id: string; name: string; address: string | null; timezone: string; photo_path: string | null };
type ListJob = { id: string; status: string; scheduled_start: string; scheduled_end: string; checked_in_at: string | null; submitted_at: string | null; property_id: string; properties: Property | null };

const BASE = "/clean/worker";
const ACTIVE = ["in_progress", "corrections_required"];
const OPEN = ["unassigned", "scheduled"];
const STATUS: Record<string, string> = {
  unassigned: "Not started", scheduled: "Not started", in_progress: "In progress", corrections_required: "Needs corrections",
  awaiting_qc: "Submitted", approved: "Approved", not_guest_ready: "Not guest ready", cancelled: "Cancelled",
};
const words = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
const plain = (e: unknown) => (e instanceof Error ? e.message : String(e ?? "Something went wrong.")).replace(/\bOPS\s*/g, "").replace(/native\s*/gi, "");
const time = (iso: string, tz?: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).replace(":00", "");
const day = (iso: string, tz?: string) => new Date(iso).toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric", timeZone: tz });
const elapsed = (from: string | null, to: number) => {
  if (!from) return "0:00";
  const m = Math.max(0, Math.floor((to - Date.parse(from)) / 60000));
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
};

function useClient(): SupabaseClient | null {
  return useMemo(() => { const r = getExplicitOpsClient(); return r.ok ? r.value : null; }, []);
}
function useNow(ms = 30_000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), ms); return () => window.clearInterval(t); }, [ms]);
  return now;
}
function useSigned(client: SupabaseClient | null, bucket: string, path: string | null | undefined) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let live = true; setUrl("");
    if (client && path) void client.storage.from(bucket).createSignedUrl(path, 3600).then(({ data }) => { if (live && data?.signedUrl) setUrl(data.signedUrl); });
    return () => { live = false; };
  }, [client, bucket, path]);
  return url;
}
function usePropertyPhoto(client: SupabaseClient | null, property: Property | null | undefined) {
  const [path, setPath] = useState<string | null>(property?.photo_path ?? null);
  useEffect(() => {
    setPath(property?.photo_path ?? null);
    if (!client || !property || property.photo_path) return;
    let live = true;
    void client.from("reference_photos").select("storage_path,media_kind").eq("property_id", property.id).neq("media_kind", "video").order("position").limit(1)
      .then(({ data }) => { if (live) setPath(data?.[0]?.storage_path ?? null); });
    return () => { live = false; };
  }, [client, property]);
  return useSigned(client, "reference-photos", path);
}

function Shell({ navigate, children, home = true, client }: { navigate: Nav; children: ReactNode; home?: boolean; client?: SupabaseClient | null }) {
  return (
    <div className="app-shell tot-cleaner">
      <header className="topbar">
        <a href="/clean" className="tot-brand" onClick={(e) => { e.preventDefault(); navigate("/clean"); }}><BrandWordmark /></a>
        <span className="tot-top-actions">
          <button type="button" className="tot-help" onClick={openOnboarding} aria-label="Help: how TENouttaTEN works">Help</button>
          <button type="button" className="tot-switch" onClick={() => navigate("/clean/ops")}>Manager</button>
        </span>
      </header>
      <main id="main-content" className="main-content job-content">{children}</main>
      {client && <OnboardingGate client={client} />}
      {/* Phone navigation (Dec 6, 2026): only screens that work. Hidden on wider screens, where the top bar has Manager. */}
      <nav className="tot-bottom-nav" aria-label="Cleaner">
        <button type="button" className={home ? "active" : ""} aria-current={home ? "page" : undefined} onClick={() => navigate(BASE)}><span><FluentIcon name="home" size={24} /></span>Today</button>
        <button type="button" onClick={() => navigate("/clean/analyzer")}><span><FluentIcon name="analyzer" size={24} /></span>Analyzer</button>
        <button type="button" onClick={() => navigate("/clean/ops")}><span><FluentIcon name="manager" size={24} /></span>Manager</button>
      </nav>
    </div>
  );
}
function Back({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return <button type="button" className="back-button" onClick={onClick}><ArrowLeftIcon size={18} />{children}</button>;
}
function Problem({ text, onRetry }: { text: string; onRetry?: () => void }) {
  if (!text) return null;
  return <div className="practice-error" role="alert"><p>{text}</p>{onRetry && <button type="button" className="secondary-button" onClick={onRetry}>Try again</button>}</div>;
}

export default function CleanerApp({ path, navigate }: { path: string; navigate: Nav }) {
  const client = useClient();
  const parts = path.slice(BASE.length).split("/").filter(Boolean);
  const [jobId, page = "", sectionId = ""] = parts;
  if (!client) return <Shell navigate={navigate}><Problem text="TENouttaTEN could not connect. Refresh to try again." /></Shell>;
  return (
    <Shell navigate={navigate} home={!jobId} client={client}>
      {jobId ? <CleanView key={jobId} client={client} jobId={jobId} page={page} sectionId={sectionId} navigate={navigate} /> : <Today client={client} navigate={navigate} />}
    </Shell>
  );
}

// Today: every clean, grouped. Previous cleans never block a new one.
function Today({ client, navigate }: { client: SupabaseClient; navigate: Nav }) {
  const now = useNow();
  const [jobs, setJobs] = useState<ListJob[] | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setError("");
    const from = new Date(Date.now() - 45 * 86400000).toISOString();
    const { data, error } = await client.from("jobs")
      .select("id,status,scheduled_start,scheduled_end,checked_in_at,submitted_at,property_id,properties(id,name,address,timezone,photo_path)")
      .neq("status", "cancelled").gte("scheduled_end", from).order("scheduled_start", { ascending: true }).limit(200);
    if (error) { setError("Your cleans could not be loaded."); return; }
    setJobs((data ?? []) as unknown as ListJob[]);
  }, [client]);
  useEffect(() => { void load(); }, [load]);
  const hour = new Date(now).getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const active = jobs?.filter((j) => ACTIVE.includes(j.status)) ?? [];
  const coming = jobs?.filter((j) => OPEN.includes(j.status) && Date.parse(j.scheduled_end) > now) ?? [];
  const missed = jobs?.filter((j) => OPEN.includes(j.status) && Date.parse(j.scheduled_end) <= now).reverse() ?? [];
  const done = jobs?.filter((j) => !ACTIVE.includes(j.status) && !OPEN.includes(j.status)).reverse() ?? [];
  const next = active[0] ?? coming[0];
  return (
    <>
      <section className="welcome-row" aria-label="Today">
        <div>
          <p className="eyebrow">LET'S MAKE IT A GOOD DAY</p>
          <h1>{greeting}<span className="greeting-dot">.</span></h1>
          <p className="welcome-copy">A fresh space. A happy guest. You've got this.</p>
        </div>
        <div className="live-clock">
          <span className="clock-time">{new Date(now).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(/\s?[AP]M/, "")}<small>{hour < 12 ? "AM" : "PM"}</small></span>
          <span className="clock-date">{new Date(now).toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" })}</span>
        </div>
      </section>
      <Problem text={error} onRetry={() => void load()} />
      {jobs === null && !error && <p className="section-description">Loading your cleans…</p>}
      {jobs && !jobs.length && (
        <div className="tot-empty">
          <CheckCircleIcon size={40} weight="duotone" />
          <h2>You're all caught up</h2>
          <p>There are no cleans right now. New cleans made in Manager show up here.</p>
          <button type="button" className="secondary-button" onClick={() => navigate("/clean/ops")}>Open Manager</button>
        </div>
      )}
      {next && <NextClean client={client} job={next} navigate={navigate} now={now} />}
      <button type="button" className="secondary-button tot-photo-button tot-analyzer-link" onClick={() => navigate("/clean/analyzer")}><ScanIcon size={20} weight="duotone" />KDABRA Analyzer: assess something without a clean</button>
      <JobGroup title="In progress" jobs={active.slice(next === active[0] ? 1 : 0)} client={client} navigate={navigate} />
      <JobGroup title="Coming up" jobs={coming.filter((j) => j !== next)} client={client} navigate={navigate} />
      <JobGroup title="Previously worked" note="Submitted cleans, kept for review. Tap one to see what was recorded." jobs={done} client={client} navigate={navigate} past />
      <JobGroup title="Past, not started" jobs={missed} client={client} navigate={navigate} past />
      <button type="button" className="text-button tot-howto" onClick={openOnboarding}>How TENouttaTEN works</button>
    </>
  );
}
function NextClean({ client, job, navigate, now }: { client: SupabaseClient; job: ListJob; navigate: Nav; now: number }) {
  const photo = usePropertyPhoto(client, job.properties);
  const p = job.properties;
  const started = ACTIVE.includes(job.status);
  return (
    <section className="today-job">
      <div className="section-heading"><h2>{started ? "Your clean in progress" : "Your next clean"}</h2><span className="subtle-label">{day(job.scheduled_start, p?.timezone)}</span></div>
      <article className="property-card">
        <div className="property-photo">{photo ? <img src={photo} alt={p?.name ?? "Home"} /> : <div className="tot-photo-blank"><HouseIcon size={48} weight="duotone" /></div>}<span className={`tot-photo-chip${started ? " live" : ""}`}>{started ? "Cleaning now" : "Next clean"}</span></div>
        <div className="property-body">
          <div className="property-title-row"><div><h2>{p?.name ?? "Home"}</h2>{p?.address && <p className="address"><MapPinIcon size={16} weight="duotone" />{p.address}</p>}</div></div>
          <div className="scheduled-row"><span><ClockIcon size={19} weight="duotone" />{started ? `Started, ${elapsed(job.checked_in_at, now)} so far` : "Scheduled"}</span><strong>{time(job.scheduled_start, p?.timezone)} to {time(job.scheduled_end, p?.timezone)}</strong></div>
          <button type="button" className="primary-button" onClick={() => navigate(`${BASE}/${job.id}`)}>{started ? "Continue cleaning" : "Open this clean"}<ArrowRightIcon size={20} /></button>
        </div>
      </article>
    </section>
  );
}
function JobGroup({ title, note, jobs, client, navigate, past }: { title: string; note?: string; jobs: ListJob[]; client: SupabaseClient; navigate: Nav; past?: boolean }) {
  if (!jobs.length) return null;
  return (
    <section className={`up-next tot-group${past ? " tot-past" : ""}`}>
      <div className="section-heading"><h2>{title}</h2></div>
      {note && <p className="section-description">{note}</p>}
      <div className="upcoming-list">{jobs.map((j) => <JobCard key={j.id} job={j} client={client} navigate={navigate} />)}</div>
    </section>
  );
}
function JobCard({ job, client, navigate }: { job: ListJob; client: SupabaseClient; navigate: Nav }) {
  const photo = usePropertyPhoto(client, job.properties);
  const tz = job.properties?.timezone;
  return (
    <button type="button" className="upcoming-card" onClick={() => navigate(`${BASE}/${job.id}`)}>
      {photo ? <img src={photo} alt="" loading="lazy" /> : <span className="tot-thumb-blank"><HouseIcon size={26} weight="duotone" /></span>}
      <span className="upcoming-details">
        <span className="upcoming-date">{day(job.scheduled_start, tz)} · {time(job.scheduled_start, tz)}</span>
        <strong>{job.properties?.name ?? "Home"}</strong>
        <span className="upcoming-status"><CheckCircleIcon size={14} weight="duotone" />{STATUS[job.status] ?? words(job.status)}</span>
      </span>
      <CaretRightIcon size={18} className="card-caret" />
    </button>
  );
}

// One clean.
function CleanView({ client, jobId, page, sectionId, navigate }: { client: SupabaseClient; jobId: string; page: string; sectionId: string; navigate: Nav }) {
  const now = useNow();
  const [api, setApi] = useState<NativeCleanerApi | null>(null);
  const [property, setProperty] = useState<Property | null>(null);
  const [slot, setSlot] = useState<{ scheduled_start: string; scheduled_end: string } | null>(null);
  const [snap, setSnap] = useState<NativeSnapshot | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const photo = usePropertyPhoto(client, property);

  const load = useCallback(async () => {
    setError("");
    try {
      const who = await whoami(client);
      if (!who) throw new Error("Please reopen TENouttaTEN.");
      const { data: job, error } = await client.from("jobs").select("property_id,scheduled_start,scheduled_end,properties(id,name,address,timezone,photo_path)").eq("id", jobId).maybeSingle();
      if (error || !job) throw new Error("This clean could not be found. It may have been deleted.");
      const prop = (job as unknown as { properties: Property }).properties;
      setProperty(prop);
      setSlot({ scheduled_start: job.scheduled_start as string, scheduled_end: job.scheduled_end as string });
      const a = createNativeCleanerApi({ client, jobId, cleanerId: who.id, propertyId: job.property_id as string });
      setApi(a);
      setSnap(await a.read());
    } catch (e) { setError(plain(e)); }
  }, [client, jobId]);
  useEffect(() => { void load(); }, [load]);

  const refresh = useCallback(async () => { if (api) setSnap(await api.read()); }, [api]);
  const run = useCallback(async (action: () => Promise<unknown>, done?: string, quick?: (s: NativeSnapshot) => NativeSnapshot) => {
    if (busy && !quick) return false;
    if (quick) { setSnap((s) => (s ? quick(s) : s)); setError(""); setNotice(""); try { await action(); return true; } catch (e) { setError(plain(e)); await refresh().catch(() => undefined); return false; } }
    setBusy(true); setError(""); setNotice("");
    try { await action(); await refresh(); if (done) setNotice(done); return true; }
    catch (e) { setError(plain(e)); try { await refresh(); } catch { /* keep the error */ } return false; }
    finally { setBusy(false); }
  }, [busy, refresh]);

  const go = (sub = "") => navigate(`${BASE}/${jobId}${sub ? `/${sub}` : ""}`);
  if (!snap || !api || !slot) return <><Back onClick={() => navigate(BASE)}>Back to today</Back>{error ? <Problem text={error} onRetry={() => void load()} /> : <p className="section-description">Opening this clean…</p>}</>;

  const job = snap.job;
  const tz = property?.timezone;
  const open = OPEN.includes(job.status);
  const editable = ACTIVE.includes(job.status);
  const rooms = snap.sections;
  const doneRooms = rooms.filter((s) => s.status === "completed").length;
  const start = () => run(async () => { const { error } = await client.rpc("tot_start_clean", { p_job_id: jobId }); if (error) throw new Error(error.message); }, "Clean started. Your time is running.");

  const header = (
    <article className="compact-property">
      {photo ? <img src={photo} alt={property?.name ?? ""} /> : <span className="tot-thumb-blank"><HouseIcon size={30} weight="duotone" /></span>}
      <div>
        <p className="eyebrow">{day(slot.scheduled_start, tz)} · {time(slot.scheduled_start, tz)} to {time(slot.scheduled_end, tz)}</p>
        <h1>{property?.name ?? "Home"}</h1>
        {property?.address && <p><MapPinIcon size={15} />{property.address}</p>}
      </div>
    </article>
  );
  const status = <Problem text={error} />;
  const ok = notice ? <p className="room-save-state" role="status">{notice}</p> : null;

  if (page === "rooms" && sectionId) {
    const section = rooms.find((s) => s.id === sectionId);
    return <>
      <Back onClick={() => go("rooms")}>Back to rooms</Back>
      {section ? <Room client={client} api={api} snap={snap} section={section} editable={editable} busy={busy} run={run} onDone={() => go("rooms")} onAnalyzer={() => navigate(`/clean/analyzer?job=${jobId}&room=${section.id}`)} /> : <Problem text="That room is not part of this clean." />}
      {status}{ok}
    </>;
  }
  if (page && page !== "") {
    const body =
      page === "rooms" ? <Rooms rooms={rooms} open={(id) => go(`rooms/${id}`)} editable={editable} startAdding={new URLSearchParams(window.location.search).get("add") === "1"} onAdd={async (title, items) => { let id = ""; const ok = await run(async () => { const { data, error } = await client.rpc("tot_add_room", { p_job: jobId, p_title: title, p_items: items }); if (error) throw new Error(error.message); id = data as string; }, "Room added."); if (ok && id) go(`rooms/${id}`); }} /> :
      page === "inventory" ? <Inventory client={client} api={api} snap={snap} editable={editable} busy={busy} run={run} /> :
      page === "issues" ? <Issues api={api} snap={snap} editable={editable} busy={busy} run={run} /> :
      page === "purchases" ? <Purchases api={api} snap={snap} editable={editable} busy={busy} run={run} /> :
      page === "before-you-leave" || page === "finish" ? <Finish client={client} api={api} snap={snap} slot={slot} tz={tz} now={now} editable={editable} busy={busy} run={run} openRoom={(id) => go(`rooms/${id}`)} go={go} navigate={navigate} /> :
      <Problem text="This page does not exist." />;
    return <><Back onClick={() => go()}>Back to your clean</Back>{header}{body}{status}{ok}</>;
  }

  return (
    <>
      <Back onClick={() => navigate(BASE)}>Back to today</Back>
      <article className="os-hero os-clean-hero">
        {photo ? <img src={photo} alt={property?.name ?? ""} /> : <span className="tot-photo-blank"><HouseIcon size={48} weight="duotone" /></span>}
        <span className={`tot-photo-chip${editable ? " live" : ""}`}>{STATUS[job.status] ?? words(job.status)}</span>
        <div className="os-hero-text">
          <p className="eyebrow">{day(slot.scheduled_start, tz)} · {time(slot.scheduled_start, tz)} to {time(slot.scheduled_end, tz)}</p>
          <h1>{property?.name ?? "Home"}</h1>
          {property?.address && <p>{property.address}</p>}
        </div>
      </article>
      {job.special_instructions && <p className="room-guidance">{job.special_instructions}</p>}
      {open && (
        <div className="tot-start">
          <p className="section-description">Starting records the time and sets up the rooms for this clean.</p>
          <button type="button" className="primary-button" disabled={busy} onClick={() => void start()}><ClockIcon size={22} weight="duotone" />{busy ? "Starting…" : "Start clean"}<ArrowRightIcon size={20} /></button>
        </div>
      )}
      {!open && (
        <div className="clean-progress-card">
          <div className="elapsed-block"><span className="eyebrow">{editable ? "TIME SO FAR" : "TOTAL TIME"}</span><strong>{elapsed(job.checked_in_at, job.checked_out_at ? Date.parse(job.checked_out_at) : now)}</strong></div>
          <div className="progress-block"><div><span>Rooms done</span><strong>{doneRooms} of {rooms.length}</strong></div></div>
        </div>
      )}
      {editable && (
        <div className="tot-clean-actions">
          <button type="button" className="secondary-button tot-photo-button" onClick={() => navigate(`${BASE}/${jobId}/rooms?add=1`)}><FluentIcon name="add" size={22} />Add room</button>
        </div>
      )}
      {editable && <CleaningApplications navigate={() => undefined} production={{ analyzerAvailable: true, onAnalyzer: () => navigate(`/clean/analyzer?job=${jobId}`), onSection: (p) => go(p), message: "KDABRA Analyzer: photograph or film something that looks wrong. You choose whether to save the assessment to a room." }} />}
      {editable && (
        <div className="tot-finish-cta">
          <button type="button" className="primary-button" onClick={() => go("finish")}><FluentIcon name="check" size={24} />Finish clean<ArrowRightIcon size={20} /></button>
          <p className="section-description">See everything recorded for this clean in one summary, then submit it once for review.</p>
        </div>
      )}
      {!open && !editable && <><Submitted snap={snap} tz={tz} /><CleanSummary client={client} snap={snap} slot={slot} tz={tz} now={now} openRoom={(id) => go(`rooms/${id}`)} navigate={navigate} /></>}
      {status}{ok}
    </>
  );
}

function Submitted({ snap, tz }: { snap: NativeSnapshot; tz?: string }) {
  const j = snap.job;
  return (
    <section className="section-preview flow-section">
      <h2>{STATUS[j.status] ?? words(j.status)}</h2>
      {j.submitted_at && <p>Submitted {day(j.submitted_at, tz)} at {time(j.submitted_at, tz)}.</p>}
      {j.readiness && <p>Marked {words(j.readiness).replace("Guest ready minor", "Guest ready with minor issues")}.</p>}
      {j.readiness_note && <p>{j.readiness_note}</p>}
      <p>{snap.photos.length} photo{snap.photos.length === 1 ? "" : "s"} · {snap.issues.length} issue{snap.issues.length === 1 ? "" : "s"} reported</p>
      {j.status === "awaiting_qc" && <p className="section-description">Waiting for Manager review.</p>}
    </section>
  );
}

function Rooms({ rooms, open, editable, onAdd, startAdding = false }: { rooms: NativeSection[]; open: (id: string) => void; editable: boolean; onAdd: (title: string, items: string[]) => void; startAdding?: boolean }) {
  const done = rooms.filter((r) => r.status === "completed").length;
  const [adding, setAdding] = useState(startAdding && editable);
  const [title, setTitle] = useState("");
  const [items, setItems] = useState("");
  return (
    <section className="section-preview room-workflow">
      <div className="section-preview-heading"><span className="tile-icon"><SquaresFourIcon size={32} weight="duotone" /></span><div><h2>Your rooms</h2></div></div>
      <p className="section-description">One room at a time. {done} of {rooms.length} done.</p>
      <div className="room-tiles">
        {rooms.map((r) => (
          <button type="button" key={r.id} className={`room-tile practice-room-tile ${r.status === "completed" ? "sample-done" : ""}`} onClick={() => open(r.id)}>
            <RoomIcon title={r.title} /><strong>{r.title}</strong>
            <span>{r.status === "completed" ? (r.not_applicable ? "Not needed" : "Done") : r.status === "in_progress" ? "In progress" : "Not started"}</span>
            {r.status === "completed" && <CheckCircleIcon size={19} weight="fill" />}
          </button>
        ))}
        {editable && !adding && <button type="button" className="room-tile tot-add-room" onClick={() => setAdding(true)}><PlusIcon size={27} weight="bold" /><strong>Add room</strong><span>Not on the list</span></button>}
      </div>
      {adding && (
        <div className="tot-add-room-form">
          <fieldset className="flow-form">
            <label>Room name<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="For example: Basement storage" autoFocus /></label>
            <label>Checklist (optional, one per line)<textarea rows={3} value={items} onChange={(e) => setItems(e.target.value)} placeholder={"Vacuum the floor\nWipe the shelves"} /></label>
          </fieldset>
          <div className="tot-actions"><button type="button" className="primary-button" disabled={!title.trim()} onClick={() => { onAdd(title.trim(), items.split("\n").map((x) => x.trim()).filter(Boolean)); setAdding(false); setTitle(""); setItems(""); }}>Add room</button><button type="button" className="text-button" onClick={() => setAdding(false)}>Cancel</button></div>
          <p className="section-description">The room is added to this clean. Next you can take photos, write notes and tick the checklist in it. Manager can keep it for future cleans.</p>
        </div>
      )}
    </section>
  );
}

// Each room gets an icon that matches its name (Dec 7, 2026); anything unrecognised keeps the house.
const ROOM_ICONS: [RegExp, typeof HouseIcon][] = [
  [/arriv|entry|entrance|foyer|front door|initial/i, DoorOpenIcon], [/kitchen/i, CookingPotIcon], [/dining/i, ForkKnifeIcon],
  [/living|family|lounge|great room/i, CouchIcon], [/bed|guest room|nursery|kids/i, BedIcon], [/bath|ensuite|powder|washroom|toilet/i, BathtubIcon],
  [/laundry|washer|utility/i, WashingMachineIcon], [/balcony|patio|deck|yard|garden|outdoor|porch/i, PlantIcon],
  [/inspection|final|check/i, MagnifyingGlassIcon], [/before you leave|leave|finish/i, SparkleIcon], [/office|study|desk/i, DeskIcon],
  [/tv|media|theat|den/i, TelevisionIcon], [/garage|parking/i, CarIcon], [/stair|hall/i, StairsIcon], [/gym|fitness/i, BarbellIcon],
  [/game|play/i, GameControllerIcon], [/storage|closet|pantry/i, PackageIcon],
];
function RoomIcon({ title }: { title: string }) {
  const Icon = ROOM_ICONS.find(([re]) => re.test(title))?.[1] ?? HouseIcon;
  return <Icon size={27} weight="duotone" />;
}
type Run = (action: () => Promise<unknown>, done?: string, quick?: (s: NativeSnapshot) => NativeSnapshot) => Promise<boolean>;
type PageProps = { api: NativeCleanerApi; snap: NativeSnapshot; editable: boolean; busy: boolean; run: Run };

async function sendPhoto(api: NativeCleanerApi, file: File, link: Parameters<NativeCleanerApi["preserveMedia"]>[2], bucket: "job-photos" | "receipts" = "job-photos") {
  const m = await api.preserveMedia(file, bucket, link);
  await api.uploadMedia(m.id);
  return m.id;
}
function PhotoButton({ label, disabled, onFile, gallery = true }: { label: string; disabled: boolean; onFile: (f: File) => void; gallery?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  return <>
    <button type="button" className="secondary-button tot-photo-button" disabled={disabled} onClick={() => ref.current?.click()}><CameraIcon size={20} weight="duotone" />{label}</button>
    <input ref={ref} type="file" hidden accept="image/*" capture={gallery ? undefined : "environment"} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onFile(f); }} />
  </>;
}
function Thumb({ client, bucket, path }: { client: SupabaseClient; bucket: string; path: string }) {
  const url = useSigned(client, bucket, path);
  return url ? <a href={url} target="_blank" rel="noreferrer" className="tot-thumb"><img src={url} alt="Saved photo" loading="lazy" /></a> : <span className="tot-thumb tot-thumb-loading" />;
}
// A photo taken during this clean, with Replace and Delete while the clean is in progress.
function CleanPhoto({ client, api, photo, can, run }: { client: SupabaseClient; api: NativeCleanerApi; photo: NativeSnapshot["photos"][number]; can: boolean; run: Run }) {
  const remove = async () => {
    const { data, error } = await client.rpc("tot_delete_photo", { p_photo_id: photo.id });
    if (error) throw new Error(error.message);
    if (typeof data === "string") await client.storage.from("job-photos").remove([data]);
  };
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="tot-photo-tile">
      <Thumb client={client} bucket="job-photos" path={photo.storage_path} />
      {can && <div className="tot-photo-actions">
        <button type="button" className="text-button" onClick={() => ref.current?.click()}>Replace</button>
        <button type="button" className="text-button tot-danger" onClick={() => void run(remove, "Photo deleted.")}>Delete</button>
        <input ref={ref} type="file" hidden accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void run(async () => { await sendPhoto(api, f, { sectionId: photo.job_section_id, itemId: photo.job_item_id, issueId: photo.issue_id, type: (photo.photo_type as "completed") || "completed", caption: photo.caption ?? "" }); await remove(); }, "Photo replaced."); }} />
      </div>}
    </div>
  );
}

function Room({ client, api, snap, section, editable, busy, run, onDone, onAnalyzer }: PageProps & { client: SupabaseClient; section: NativeSection; onDone: () => void; onAnalyzer: () => void }) {
  const items = snap.items.filter((i) => i.job_section_id === section.id);
  const refs = snap.references.filter((r) => r.section_id === section.source_section_id && r.media_kind !== "video");
  const photos = snap.photos.filter((p) => p.job_section_id === section.id);
  const [notes, setNotes] = useState(section.notes ?? "");
  const done = section.status === "completed";
  const can = editable && !done && !busy;
  const saveNotes = () => { if (editable && !done && notes !== (section.notes ?? "")) void run(() => api.saveNotes(section.id, notes)); };
  const [fix, setFix] = useState<string | null>(null);
  useEffect(() => {
    if (snap.job.status !== "corrections_required") { setFix(null); return; }
    void client.from("qc_review_rooms").select("result,note,qc_reviews!inner(created_at)").eq("job_section_id", section.id).eq("result", "fix").order("created_at", { referencedTable: "qc_reviews", ascending: false }).limit(1)
      .then(({ data }) => { const r = (data ?? [])[0] as { note: string | null } | undefined; setFix(r ? r.note || "Your reviewer asked for this room to be fixed." : null); });
  }, [client, section.id, snap.job.status]);
  return (
    <section className="section-preview room-workflow room-editor">
      {fix && <p className="tot-fix-note"><strong>To fix:</strong> {fix} Add new photos to show it. The earlier photos stay as they are.</p>}
      <div className="room-editor-heading"><div><p className="eyebrow">ROOM</p><h2>{section.title}</h2></div><span className="sample-pill">{done ? (section.not_applicable ? "Not needed" : "Done") : section.status === "in_progress" ? "In progress" : "Not started"}</span></div>
      {section.instructions && <p className="section-description">{section.instructions}</p>}
      <div className="room-reference-section"><h3>How it should look</h3>
        {refs.length ? <div className="tot-thumbs">{refs.map((r) => <Thumb key={r.id} client={client} bucket="reference-photos" path={r.storage_path} />)}</div>
          : <p className="room-guidance">No reference photo for this room yet. Add one in Manager under Homes.</p>}
      </div>
      <fieldset className="room-checklist" disabled={!can}>
        <legend>Checklist</legend>
        {items.map((i) => i.kind === "check" ? (
          <label className="room-check" key={i.id}>
            <input type="checkbox" checked={i.checked} onChange={(e) => { const v = e.target.checked; void run(() => api.toggleItem(i.id, v), undefined, (sn) => ({ ...sn, items: sn.items.map((x) => (x.id === i.id ? { ...x, checked: v } : x)) })); }} />
            <span>{i.label}{i.required ? "" : " (optional)"}</span>
          </label>
        ) : (
          <div className="tot-photo-item" key={i.id}>
            <span>{i.label}{i.required ? "" : " (optional)"}</span>
            <div className="tot-thumbs">{photos.filter((p) => p.job_item_id === i.id).map((p) => <CleanPhoto key={p.id} client={client} api={api} photo={p} can={editable && !busy} run={run} />)}</div>
            <PhotoButton label={photos.some((p) => p.job_item_id === i.id) ? "Add another photo" : "Take photo"} disabled={!can} gallery={i.allow_gallery}
              onFile={(f) => void run(() => sendPhoto(api, f, { sectionId: section.id, itemId: i.id, issueId: null, type: "completed", caption: i.label }), "Photo saved.")} />
          </div>
        ))}
      </fieldset>
      <div className="room-notes">
        <label htmlFor={`notes-${section.id}`}>Notes <span>optional</span></label>
        <textarea id={`notes-${section.id}`} value={notes} maxLength={2000} disabled={!editable || done} placeholder="Anything to mention about this room?" onChange={(e) => setNotes(e.target.value)} onBlur={saveNotes} />
      </div>
      <div className="tot-photo-item">
        <span>More photos of this room</span>
        <div className="tot-thumbs">{photos.filter((p) => !p.job_item_id).map((p) => <CleanPhoto key={p.id} client={client} api={api} photo={p} can={editable && !busy} run={run} />)}</div>
        <PhotoButton label="Add a photo" disabled={!can} onFile={(f) => void run(() => sendPhoto(api, f, { sectionId: section.id, itemId: null, issueId: null, type: "completed", caption: section.title }), "Photo saved.")} />
      </div>
      <RoomAssessments client={client} sectionId={section.id} jobId={section.job_id} />
      <button type="button" className="secondary-button tot-photo-button" onClick={onAnalyzer}><ScanIcon size={20} weight="duotone" />Something looks wrong? KDABRA Analyzer</button>
      {!done && editable && (
        <>
          <button type="button" className="primary-button" disabled={busy} onClick={() => void run(async () => { if (notes !== (section.notes ?? "")) await api.saveNotes(section.id, notes); await api.completeSection(section.id); }).then((ok) => { if (ok) onDone(); })}>
            {busy ? "Saving…" : "Room done"}<ArrowRightIcon size={20} />
          </button>
          {section.allow_na && <button type="button" className="text-button" disabled={busy} onClick={() => { const why = notes.trim() || window.prompt("Why is this room not needed?") || ""; if (why.trim()) void run(() => api.markSectionNA(section.id, why.trim())).then((ok) => { if (ok) onDone(); }); }}>This room isn't needed today</button>}
        </>
      )}
    </section>
  );
}

function ItemPic({ client, path }: { client: SupabaseClient; path: string }) {
  const url = useSigned(client, "inventory", path);
  return <span className="inv-cl-pic">{url ? <img src={url} alt="Product to use" loading="lazy" /> : null}</span>;
}
type InvItem = { id: string; name: string; par: number | null; category: string; unit: string | null ; photo_path?: string | null };
type InvMark = { supply_item_id: string | null; kind: string; quantity: number | null; note: string | null };
function Inventory({ client, snap, editable, busy, run }: PageProps & { client: SupabaseClient }) {
  const home = snap.job.property_id, job = snap.job.id;
  const [items, setItems] = useState<InvItem[] | null>(null);
  const [marks, setMarks] = useState<InvMark[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [count, setCount] = useState("");
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const load = useCallback(async () => {
    const [i, e] = await Promise.all([
      client.from("supply_items").select("id,name,par,category,unit,photo_path").eq("property_id", home).is("archived_at", null).order("position"),
      client.from("supply_events").select("supply_item_id,kind,quantity,note").eq("job_id", job).order("created_at"),
    ]);
    setItems((i.data ?? []) as InvItem[]); setMarks((e.data ?? []) as InvMark[]);
  }, [client, home, job]);
  useEffect(() => { void load(); }, [load]);
  if (!items) return <section className="section-preview flow-section"><h2>Supplies</h2><p>Loading…</p></section>;
  if (!items.length) return <section className="section-preview flow-section"><h2>Supplies</h2><p>No supplies are set up for this home yet.</p></section>;
  const upload = async (f: File) => {
    const jpeg = await convertPhotoToJpeg(f).catch(() => f);
    const path = `${home}/${crypto.randomUUID()}.jpg`;
    const { error } = await client.storage.from("inventory").upload(path, jpeg, { contentType: "image/jpeg" });
    if (error) throw new Error("The photo could not be uploaded. Try again when you have signal.");
    return path;
  };
  const act = (it: InvItem, kind: "restock" | "low" | "out" | "count") => void run(async () => {
    const path = photo ? await upload(photo) : null;
    const rpc = kind === "low" || kind === "out"
      ? await client.rpc("tot_report_shortage", { p_item: it.id, p_level: kind, p_job: job, p_note: note.trim(), p_photo: path })
      : await client.rpc("tot_inv_event", { p_item: it.id, p_kind: kind, p_quantity: kind === "count" ? Number(count) : null, p_job: job, p_photo: path, p_note: note.trim() });
    if (rpc.error) throw new Error(rpc.error.message);
    setOpen(null); setCount(""); setNote(""); setPhoto(null); await load();
  }, kind === "restock" ? "Marked restocked." : kind === "count" ? "Count saved." : "Your host has been told.");
  const stateOf = (it: InvItem) => {
    const m = marks.filter((x) => x.supply_item_id === it.id).at(-1);
    if (!m) return null;
    if (m.kind === "restock") return "Restocked";
    if (m.note === "Out of stock") return "Reported out";
    if (m.note === "Running low") return "Reported low";
    return m.quantity == null ? "Checked" : `Counted ${m.quantity}`;
  };
  return (
    <section className="section-preview flow-section">
      <h2>Supplies</h2>
      <p className="section-description">Top up what you use and tap Restocked. Tell us if something is low or out. A count is optional.</p>
      <div className="tot-inv">
        {items.map((it) => { const st = stateOf(it); return (
          <div className={`tot-inv-item${st ? " done" : ""}`} key={it.id}>
            <button type="button" className="tot-inv-head" disabled={!editable || busy} onClick={() => { setOpen(open === it.id ? null : it.id); setCount(""); setNote(""); setPhoto(null); }}>
              {it.photo_path && <ItemPic client={client} path={it.photo_path} />}<span><strong>{it.name}</strong><small>{it.par ? `Should have ${it.par}${it.unit ? ` ${it.unit}` : ""}` : it.category === "asset" ? "Linens, dishes or equipment" : ""}</small></span>
              {st ? <b className={`tot-inv-state${st.startsWith("Reported") ? " warn" : ""}`}>{st}</b> : <span className="tot-inv-open">Update</span>}
            </button>
            {open === it.id && (
              <div className="tot-inv-body">
                <div className="tot-photo-item"><span>{photo ? "Photo ready" : "Photo of the shelf (recommended)"}</span><PhotoButton label={photo ? "Change photo" : "Take photo"} disabled={busy} onFile={setPhoto} /></div>
                <label className="tot-inv-note">Note (optional)<input value={note} onChange={(e) => setNote(e.target.value)} /></label>
                <div className="tot-inv-acts">
                  <button type="button" className="primary-button" disabled={busy} onClick={() => act(it, "restock")}>Restocked</button>
                  <button type="button" className="secondary-button" disabled={busy} onClick={() => act(it, "low")}>Running low</button>
                  <button type="button" className="secondary-button" disabled={busy} onClick={() => act(it, "out")}>Out</button>
                </div>
                <div className="tot-inv-acts"><input type="number" inputMode="numeric" min="0" placeholder="How many are there?" value={count} onChange={(e) => setCount(e.target.value)} /><button type="button" className="text-button" disabled={busy || !/^\d+$/.test(count)} onClick={() => act(it, "count")}>Save count</button></div>
              </div>
            )}
          </div>); })}
      </div>
    </section>
  );
}

function Issues({ api, snap, editable, busy, run }: PageProps) {
  const [sectionId, setSectionId] = useState("");
  const [category, setCategory] = useState<IssueCategory>("other");
  const [urgency, setUrgency] = useState<IssueUrgency>("needs_attention");
  const [notes, setNotes] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const submit = () => void run(async () => {
    const id = await api.reportIssue({ sectionId, category, urgency, notes: notes.trim(), issueId: null, phase: "editing", previousIds: [] });
    if (photo) await sendPhoto(api, photo, { sectionId: sectionId || null, itemId: null, issueId: id as string, type: "damage", caption: notes.trim() || "Issue" });
    setNotes(""); setPhoto(null); setSectionId("");
  }, "Issue reported.");
  return (
    <section className="section-preview flow-section">
      <h2>Report an issue</h2>
      <fieldset className="flow-form" disabled={!editable || busy}>
        <label>Where<select value={sectionId} onChange={(e) => setSectionId(e.target.value)}><option value="">Whole home</option>{snap.sections.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}</select></label>
        <label>What kind<select value={category} onChange={(e) => setCategory(e.target.value as IssueCategory)}>{ISSUE_CATEGORIES.map((c) => <option key={c} value={c}>{words(c)}</option>)}</select></label>
        <label>How urgent<select value={urgency} onChange={(e) => setUrgency(e.target.value as IssueUrgency)}>{ISSUE_URGENCIES.map((u) => <option key={u} value={u}>{words(u)}</option>)}</select></label>
        <label>What happened<textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Describe what you found" /></label>
      </fieldset>
      <div className="tot-photo-item"><span>{photo ? `Photo ready: ${photo.name || "photo"}` : "Add a photo (optional)"}</span><PhotoButton label={photo ? "Change photo" : "Take photo"} disabled={!editable || busy} onFile={setPhoto} /></div>
      <button type="button" className="primary-button" disabled={!editable || busy || !notes.trim()} onClick={submit}>{busy ? "Sending…" : "Report issue"}<ArrowRightIcon size={20} /></button>
      {snap.issues.length > 0 && <div className="tot-list"><h3>Reported on this clean</h3>{snap.issues.map((i) => <p key={i.id}><strong>{words(i.category)}</strong> · {words(i.urgency)}{i.section_label ? ` · ${i.section_label}` : ""}<br />{i.notes}</p>)}</div>}
    </section>
  );
}

function Purchases({ api, snap, editable, busy, run }: PageProps) {
  const [amount, setAmount] = useState("");
  const [store, setStore] = useState("");
  const [note, setNote] = useState("");
  const [item, setItem] = useState<File | null>(null);
  const [receipt, setReceipt] = useState<File | null>(null);
  const submit = () => void run(async () => {
    const itemId = await sendPhoto(api, item!, null, "receipts");
    const receiptId = await sendPhoto(api, receipt!, null, "receipts");
    await api.submitPurchase({ amount: amount.trim(), store: store.trim(), note: note.trim(), itemMediaId: itemId, receiptMediaId: receiptId, runId: null, phase: "editing" });
    setAmount(""); setStore(""); setNote(""); setItem(null); setReceipt(null);
  }, "Purchase sent for review.");
  return (
    <section className="section-preview flow-section">
      <h2>Purchases</h2>
      <p className="section-description">Bought something for the home? Add the total and two photos: the item and the receipt.</p>
      <fieldset className="flow-form" disabled={!editable || busy}>
        <label>Total paid<input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" /></label>
        <label>Store<input value={store} onChange={(e) => setStore(e.target.value)} /></label>
        <label>Note<textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      </fieldset>
      <div className="tot-photo-item"><span>{item ? "Item photo ready" : "Photo of the item"}</span><PhotoButton label={item ? "Change" : "Take photo"} disabled={!editable || busy} onFile={setItem} /></div>
      <div className="tot-photo-item"><span>{receipt ? "Receipt photo ready" : "Photo of the receipt"}</span><PhotoButton label={receipt ? "Change" : "Take photo"} disabled={!editable || busy} onFile={setReceipt} /></div>
      <button type="button" className="primary-button" disabled={!editable || busy || !item || !receipt || !/^\d+(\.\d{1,2})?$/.test(amount.trim())} onClick={submit}>{busy ? "Sending…" : "Send purchase"}<ArrowRightIcon size={20} /></button>
      {snap.purchases.length > 0 && <div className="tot-list"><h3>Sent on this clean</h3>{snap.purchases.map((p) => <p key={p.id}><strong>${Number(p.amount).toFixed(2)}</strong> {p.store ?? ""} · {words(p.status)}</p>)}</div>}
    </section>
  );
}

type Asmt = { id: string; data: { condition?: string; urgency?: string; tot?: { job_section_id?: string | null; room?: string | null; saved_to_room?: boolean } } };
type Mark = { supply_item_id: string | null; kind: string; quantity: number | null; note: string | null; supply_items: { name: string } | null };
const mins = (m: number) => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`;
/** Everything recorded for one clean, in one place (Dec 6, 2026): rooms, Before you leave, supplies, issues, purchases,
 * KDABRA assessments, time and attendance. Used before submitting and, read only, on a submitted clean. */
function CleanSummary({ client, snap, slot, tz, now, openRoom, navigate, onDrafts }: { client: SupabaseClient; snap: NativeSnapshot; slot: { scheduled_start: string; scheduled_end: string }; tz?: string; now: number; openRoom: (id: string) => void; navigate: Nav; onDrafts?: (n: number) => void }) {
  const job = snap.job;
  const [asmts, setAsmts] = useState<Asmt[] | null>(null);
  const [marks, setMarks] = useState<Mark[] | null>(null);
  const load = useCallback(async () => {
    const [a, m] = await Promise.all([
      client.from("rs_observations").select("id,data").eq("kind", "assessment").is("property_id", null).eq("data->tot->>job_id", job.id).order("created_at"),
      client.from("supply_events").select("supply_item_id,kind,quantity,note,supply_items(name)").eq("job_id", job.id).order("created_at"),
    ]);
    setAsmts((a.data ?? []) as Asmt[]); setMarks((m.data ?? []) as unknown as Mark[]);
  }, [client, job.id]);
  useEffect(() => { void load(); }, [load, snap]);
  const saved = (asmts ?? []).filter((x) => x.data.tot?.saved_to_room);
  const drafts = (asmts ?? []).filter((x) => !x.data.tot?.saved_to_room);
  useEffect(() => { onDrafts?.(drafts.length); }, [drafts.length, onDrafts]);
  const leave = snap.sections.filter((s) => /before you leave/i.test(s.title));
  const rooms = snap.sections.filter((s) => !/before you leave/i.test(s.title));
  const roomLine = (s: NativeSection) => {
    const items = snap.items.filter((i) => i.job_section_id === s.id && i.kind === "check");
    const photos = snap.photos.filter((p) => p.job_section_id === s.id).length;
    const state = s.status === "completed" ? (s.not_applicable ? "Not needed" : "Done") : s.status === "in_progress" ? "In progress" : "Not started";
    return `${state} · ${items.filter((i) => i.checked).length} of ${items.length} checks · ${photos} photo${photos === 1 ? "" : "s"}${s.notes ? " · note" : ""}`;
  };
  // Latest mark per supply item.
  const latest = new Map<string, Mark>();
  for (const m of marks ?? []) if (m.supply_item_id) latest.set(m.supply_item_id, m);
  const supplyText = (m: Mark) => (m.kind === "restock" ? "Restocked" : m.note === "Out of stock" ? "Reported out" : m.note === "Running low" ? "Reported low" : m.quantity == null ? "Checked" : `Counted ${m.quantity}`);
  const end = job.checked_out_at ? Date.parse(job.checked_out_at) : now;
  const worked = job.checked_in_at ? Math.max(0, Math.round((end - Date.parse(job.checked_in_at)) / 60000)) : 0;
  const late = job.checked_in_at ? Math.round((Date.parse(job.checked_in_at) - Date.parse(slot.scheduled_start)) / 60000) : null;
  const plannedMin = Math.round((Date.parse(slot.scheduled_end) - Date.parse(slot.scheduled_start)) / 60000);
  const attendance = late == null ? "Not started" : late > 5 ? `Started ${mins(late)} after the planned start` : late < -5 ? `Started ${mins(-late)} before the planned start` : "Started on time";
  const row = (label: string, value: ReactNode, onClick?: () => void) => onClick
    ? <button type="button" className="tot-sum-row" onClick={onClick}><span>{label}</span><small>{value}</small><CaretRightIcon size={16} /></button>
    : <div className="tot-sum-row"><span>{label}</span><small>{value}</small></div>;
  return (
    <div className="tot-summary">
      <section className="section-preview flow-section"><h2>Time and attendance</h2>
        {row("Planned", `${day(slot.scheduled_start, tz)}, ${time(slot.scheduled_start, tz)} to ${time(slot.scheduled_end, tz)} (${mins(plannedMin)})`)}
        {row("Started", job.checked_in_at ? `${day(job.checked_in_at, tz)} at ${time(job.checked_in_at, tz)}` : "Not started")}
        {row(job.checked_out_at ? "Finished" : "Time so far", job.checked_out_at ? `${time(job.checked_out_at, tz)}, worked ${mins(worked)}` : mins(worked))}
        {row("Attendance", attendance)}
      </section>
      <section className="section-preview flow-section"><h2>Rooms ({rooms.filter((r) => r.status === "completed").length} of {rooms.length} done)</h2>
        {rooms.map((s) => <div key={s.id}>{row(s.title, roomLine(s), () => openRoom(s.id))}</div>)}
      </section>
      <section className="section-preview flow-section"><h2>Before you leave</h2>
        {leave.length ? leave.map((s) => <div key={s.id}>{row(s.title, roomLine(s), () => openRoom(s.id))}</div>) : <p className="section-description">No Before you leave checks on this clean.</p>}
      </section>
      <section className="section-preview flow-section"><h2>Supplies</h2>
        {marks === null ? <p className="section-description">Loading…</p> : latest.size ? [...latest.values()].map((m) => <div key={m.supply_item_id}>{row(m.supply_items?.name ?? "Item", supplyText(m))}</div>) : <p className="section-description">No supplies updated on this clean.</p>}
      </section>
      <section className="section-preview flow-section"><h2>Issues reported ({snap.issues.length})</h2>
        {snap.issues.length ? snap.issues.map((i) => <div key={i.id}>{row(`${words(i.category)} · ${words(i.urgency)}`, `${i.section_label ? `${i.section_label}: ` : ""}${i.notes ?? ""}`)}</div>) : <p className="section-description">None.</p>}
      </section>
      <section className="section-preview flow-section"><h2>Purchases and receipts ({snap.purchases.length})</h2>
        {snap.purchases.length ? snap.purchases.map((p) => <div key={p.id}>{row(`$${Number(p.amount).toFixed(2)}${p.store ? ` at ${p.store}` : ""}`, `Item and receipt photos · ${words(p.status)}`)}</div>) : <p className="section-description">None.</p>}
      </section>
      <section className="section-preview flow-section"><h2>KDABRA assessments ({saved.length} saved)</h2>
        {saved.map((a) => <div key={a.id}>{row(a.data.condition ?? "Assessment", `${a.data.tot?.room ?? "Room"}${a.data.urgency ? ` · ${a.data.urgency} urgency` : ""}`, () => navigate(`/clean/analyzer/${a.id}?job=${job.id}${a.data.tot?.job_section_id ? `&room=${a.data.tot.job_section_id}` : ""}`))}</div>)}
        {!saved.length && !drafts.length && <p className="section-description">None.</p>}
        {drafts.length > 0 && <>
          <p className="room-guidance">{drafts.length} assessment{drafts.length === 1 ? " is" : "s are"} not saved yet. Open {drafts.length === 1 ? "it" : "each"} and choose Save to Room or Discard. Unsaved assessments are not part of this clean.</p>
          {drafts.map((a) => <div key={a.id}>{row(a.data.condition ?? "Assessment", "Not saved yet", () => navigate(`/clean/analyzer/${a.id}?job=${job.id}${a.data.tot?.job_section_id ? `&room=${a.data.tot.job_section_id}` : ""}`))}</div>)}
        </>}
      </section>
    </div>
  );
}

function Finish({ client, api, snap, slot, tz, now, editable, busy, run, openRoom, go, navigate }: PageProps & { client: SupabaseClient; slot: { scheduled_start: string; scheduled_end: string }; tz?: string; now: number; openRoom: (id: string) => void; go: (sub?: string) => void; navigate: Nav }) {
  const [readiness, setReadiness] = useState<Readiness | "">("");
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const [consent, setConsent] = useState(false);
  const [pending, setPending] = useState(0);
  const [drafts, setDrafts] = useState(0);
  const openRooms = snap.sections.filter((s) => s.mandatory && s.status !== "completed");
  const critical = snap.issues.some((i) => i.urgency === "critical" && i.status !== "resolved");
  useEffect(() => { void api.listMedia().then((m) => setPending(m.filter((x) => x.bucket === "job-photos" && !["registered", "retained"].includes(x.status)).length)).catch(() => setPending(0)); }, [api, snap]);
  const retry = () => void run(async () => { for (const m of await api.listMedia()) if (m.bucket === "job-photos" && !["registered", "retained"].includes(m.status)) await api.uploadMedia(m.id); }, "Photos sent.");
  const finish = (kind: "normal" | "incomplete") => void run(() => api.finish({ readiness: kind === "normal" ? readiness : "not_guest_ready", note: note.trim(), reason: reason.trim(), consent, phase: "editing", kind, previousSubmittedAt: snap.job.submitted_at }, null), "Clean submitted for review. Thank you.");
  if (!editable) return <><Submitted snap={snap} tz={tz} /><CleanSummary client={client} snap={snap} slot={slot} tz={tz} now={now} openRoom={openRoom} navigate={navigate} /></>;
  const blockers = [
    ...(openRooms.length ? [`Finish these rooms first: ${openRooms.map((s) => s.title).join(", ")}.`] : []),
    ...(pending ? [`${pending} photo${pending === 1 ? " has" : "s have"} not been sent yet.`] : []),
    ...(drafts ? [`Decide on ${drafts === 1 ? "the unsaved KDABRA assessment" : `${drafts} unsaved KDABRA assessments`}: Save to Room or Discard.`] : []),
  ];
  return (
    <>
      <section className="section-preview flow-section tot-finish-hero"><span className="os-finish-art" aria-hidden="true" /><div><h2>Finish clean</h2><p className="section-description">Check the summary, choose how the home is, then submit once. Everything below goes to Manager as one cleaning record.</p></div></section>
      <CleanSummary client={client} snap={snap} slot={slot} tz={tz} now={now} openRoom={openRoom} navigate={navigate} onDrafts={setDrafts} />
      <section className="section-preview flow-section">
        <h2>Submit</h2>
        {blockers.length > 0 && <div className="room-guidance">{blockers.map((b) => <p key={b}>{b}</p>)}</div>}
        {pending > 0 && <button type="button" className="secondary-button" disabled={busy} onClick={retry}>Send photos now</button>}
        {openRooms.length > 0 && <button type="button" className="secondary-button" onClick={() => go("rooms")}>Go to rooms</button>}
        <fieldset className="flow-form" disabled={busy}>
          <label>How is the home?<select value={readiness} onChange={(e) => setReadiness(e.target.value as Readiness | "")}>
            <option value="">Choose one</option>
            <option value="guest_ready" disabled={critical}>Guest ready</option>
            <option value="guest_ready_minor">Guest ready with minor issues</option>
            <option value="not_guest_ready">Not guest ready</option>
          </select></label>
          <label>Final notes{readiness && readiness !== "guest_ready" ? "" : " (optional)"}<textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        </fieldset>
        <button type="button" className="primary-button" disabled={busy || blockers.length > 0 || !readiness || (readiness !== "guest_ready" && !note.trim())} onClick={() => finish("normal")}>{busy ? "Submitting…" : "Submit clean for review"}<ArrowRightIcon size={20} /></button>
        <details className="tot-incomplete">
          <summary>Can't finish this clean?</summary>
          <p>The clean is submitted as not finished and marked Not guest ready, with your reason.</p>
          <label>Why<textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="At least 10 characters" /></label>
          <label className="room-check"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /><span>I understand this submits an unfinished clean.</span></label>
          <button type="button" className="secondary-button" disabled={busy || !consent || reason.trim().length < 10 || pending > 0 || drafts > 0} onClick={() => finish("incomplete")}>Submit as not finished</button>
        </details>
      </section>
    </>
  );
}

// KDABRA assessments saved into this room (Dec 6, 2026).
function RoomAssessments({ client, sectionId, jobId }: { client: SupabaseClient; sectionId: string; jobId: string }) {
  const [list, setList] = useState<{ id: string; data: { condition?: string; urgency?: string } }[]>([]);
  useEffect(() => { void client.from("rs_observations").select("id,data").eq("kind", "assessment").is("property_id", null).eq("data->tot->>job_section_id", sectionId).eq("data->tot->>saved_to_room", "true").order("created_at").then(({ data }) => setList((data ?? []) as typeof list)); }, [client, sectionId]);
  if (!list.length) return null;
  return (
    <div className="tot-photo-item">
      <span>KDABRA assessments in this room</span>
      <div className="tot-list">{list.map((a) => <a key={a.id} className="tot-assess" href={`/clean/analyzer/${a.id}?job=${jobId}&room=${sectionId}`}><strong>{a.data.condition ?? "Assessment"}</strong>{a.data.urgency ? ` · ${a.data.urgency} urgency` : ""}</a>)}</div>
    </div>
  );
}
