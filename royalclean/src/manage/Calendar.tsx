// TENouttaTEN Calendar (Dec 7, 2026). Four views over the same live records: Month (phone default), Week, Day and the
// 30 day property timeline (desktop default). Stays come from Hospitable (tot_occupancy), cleans from jobs. Adding,
// editing and assigning a clean open the existing clean screens; nothing here writes or invents schedule data.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  BroomIcon, CaretLeftIcon, CaretRightIcon, CheckCircleIcon, FunnelSimpleIcon, HouseIcon, PlusIcon,
  SignInIcon, SignOutIcon, UserCircleIcon, WarningCircleIcon, XIcon,
} from "@phosphor-icons/react";
import { FIELDS, stateOf, usePhoto, type OpsJob } from "./Operations";

type Home = { id: string; name: string; photo_path: string | null; timezone: string | null; checkin_time: string | null; checkout_time: string | null };
type Stay = { id: string; property_id: string; check_in: string; check_out: string; guests: number | null; platform: string | null; guest: string | null };
type Opt = { id: string; name: string };
type View = "month" | "week" | "day" | "timeline";
type Tone = "red" | "amber" | "green" | "blue" | "grey";
type Filters = { home: string; cleaner: string; company: string; status: "" | Tone };

const TZ = "America/Edmonton";
const HOME_COLORS = ["#7FD3DA", "#C7B8FF", "#FFB4A2", "#FFD166", "#8EE6B5", "#A9C8FF"];
const short = (name: string) => name.replace(/^(the|chic)\s+/i, "").split(/\s+/)[0];
const DAY = 86400000;
const VIEW_KEY = "tot.calendar.view.v1";
const STATUS: [Tone, string][] = [["red", "Needs attention"], ["amber", "Waiting"], ["green", "Confirmed or approved"], ["blue", "Cleaning now"], ["grey", "Completed"]];
const dk = (d: Date | string, tz = TZ) => new Date(d).toLocaleDateString("en-CA", { timeZone: tz });
const noon = (key: string) => new Date(`${key}T12:00:00`);
const addDays = (key: string, n: number) => dk(new Date(noon(key).getTime() + n * DAY), "UTC");
const tm = (iso: string, tz = TZ) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).replace(":00", "");
const clock = (t: string | null) => { if (!t) return ""; const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`; };
const mins = (t: string | null) => { if (!t) return null; const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const localMins = (iso: string, tz = TZ) => { const p = new Intl.DateTimeFormat("en-CA", { timeZone: tz, hourCycle: "h23", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(iso)); return Number(p.find((x) => x.type === "hour")!.value) * 60 + Number(p.find((x) => x.type === "minute")!.value); };
const nice = (key: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }) => noon(key).toLocaleDateString("en-CA", opts);
const rel = (key: string, today: string) => key === today ? "Today" : key === addDays(today, 1) ? "Tomorrow" : nice(key);
const person = (j: OpsJob) => j.cleaner?.full_name || (j.cleaner_id ? "Team member" : j.company?.full_name ? `${j.company.full_name} (choosing)` : "");
const tzOf = (j: OpsJob) => j.properties?.timezone ?? TZ;
const monday = (key: string) => { const d = noon(key).getDay(); return addDays(key, -((d + 6) % 7)); };

/** Status for the calendar: finished, approved cleans in the past read as Completed (grey history). */
function status(j: OpsJob, now: number): { label: string; tone: Tone } {
  const s = stateOf(j, now);
  if (j.status === "approved" && Date.parse(j.scheduled_end) < now) return { label: "Completed", tone: "grey" };
  return s;
}
const ICON: Record<Tone, ReactNode> = {
  red: <WarningCircleIcon size={16} weight="fill" />, amber: <UserCircleIcon size={16} weight="duotone" />, green: <CheckCircleIcon size={16} weight="fill" />,
  blue: <BroomIcon size={16} weight="duotone" />, grey: <CheckCircleIcon size={16} weight="duotone" />,
};
function Chip({ tone, label }: { tone: Tone; label: string }) { return <span className={`cx-chip t-${tone}`}>{ICON[tone]}{label}</span>; }

function Photo({ client, path, className }: { client: SupabaseClient; path: string | null; className: string }) {
  const url = usePhoto(client, path);
  return url ? <img className={className} src={url} alt="" loading="lazy" /> : <span className={`${className} cx-ph`}><HouseIcon size={28} weight="duotone" /></span>;
}

type Turn = { home: Home; date: string; out: Stay; inn: Stay; job: OpsJob | null; window: number | null; flags: string[] };

export function OpsCalendar({ client, go }: { client: SupabaseClient; go: (p?: string) => void }) {
  const now = Date.now();
  const today = dk(new Date());
  const [view, setViewState] = useState<View>(() => {
    try { const v = localStorage.getItem(VIEW_KEY) as View | null; if (v && ["month", "week", "day", "timeline"].includes(v)) return v; } catch { /* private mode */ }
    return typeof window !== "undefined" && window.innerWidth >= 1024 ? "timeline" : "month";
  });
  const setView = (v: View) => { setViewState(v); try { localStorage.setItem(VIEW_KEY, v); } catch { /* private mode */ } };
  const [month, setMonth] = useState(today.slice(0, 7));
  const [sel, setSel] = useState<string | null>(null);
  const [anchor, setAnchor] = useState(today); // week and day views
  const [tlStart, setTlStart] = useState(addDays(today, -2));
  const [f, setF] = useState<Filters>({ home: "", cleaner: "", company: "", status: "" });
  const [showFilters, setShowFilters] = useState(false);
  const [stay, setStay] = useState<Stay | null>(null);
  const [homes, setHomes] = useState<Home[]>([]);
  const [jobs, setJobs] = useState<OpsJob[]>([]);
  const [stays, setStays] = useState<Stay[]>([]);
  const [people, setPeople] = useState<{ cleaners: Opt[]; companies: Opt[] }>({ cleaners: [], companies: [] });
  const [loading, setLoading] = useState(true);

  // Range shown by the current view, plus the next 60 days for the cards below.
  const [from, to] = useMemo(() => {
    let a: string, b: string;
    if (view === "month") { a = addDays(`${month}-01`, -7); const last = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0, 12); b = addDays(dk(last, "UTC"), 7); }
    else if (view === "timeline") { a = tlStart; b = addDays(tlStart, 30); }
    else { a = addDays(monday(anchor), -1); b = addDays(monday(anchor), 8); }
    return [a < addDays(today, -1) ? a : addDays(today, -1), b > addDays(today, 60) ? b : addDays(today, 60)];
  }, [view, month, tlStart, anchor, today]);

  useEffect(() => {
    let live = true; setLoading(true);
    void Promise.all([
      client.from("properties").select("id,name,photo_path,timezone,checkin_time,checkout_time").is("archived_at", null).order("name"),
      client.from("jobs").select(FIELDS).neq("status", "cancelled").gte("scheduled_start", new Date(noon(from).getTime() - DAY).toISOString()).lt("scheduled_start", new Date(noon(to).getTime() + DAY).toISOString()).order("scheduled_start").limit(2000),
      client.rpc("tot_occupancy", { p_from: from, p_to: to }),
    ]).then(([h, j, r]) => {
      if (!live) return;
      setHomes((h.data ?? []) as Home[]); setJobs((j.data ?? []) as unknown as OpsJob[]); setStays((r.data ?? []) as Stay[]); setLoading(false);
    });
    return () => { live = false; };
  }, [client, from, to]);
  useEffect(() => {
    void Promise.all([
      client.from("profiles").select("id,full_name").eq("role", "cleaner").eq("tot_open", false).order("full_name"),
      client.from("rs_contacts").select("id,full_name").eq("cleaning_company", true).order("full_name"),
    ]).then(([p, c]) => setPeople({
      cleaners: ((p.data ?? []) as { id: string; full_name: string | null }[]).map((x) => ({ id: x.id, name: x.full_name ?? "Cleaner" })),
      companies: ((c.data ?? []) as { id: string; full_name: string | null }[]).map((x) => ({ id: x.id, name: x.full_name ?? "Company" })),
    }));
  }, [client]);

  const shownHomes = useMemo(() => homes.filter((h) => !f.home || h.id === f.home), [homes, f.home]);
  const shownJobs = useMemo(() => jobs.filter((j) => (!f.home || j.property_id === f.home) && (!f.cleaner || j.cleaner_id === f.cleaner) && (!f.company || j.company_id === f.company) && (!f.status || status(j, now).tone === f.status)), [jobs, f, now]);
  const shownStays = useMemo(() => (f.cleaner || f.company || f.status ? [] : stays.filter((s) => !f.home || s.property_id === f.home)), [stays, f]);
  const jobsOn = (key: string) => shownJobs.filter((j) => dk(j.scheduled_start, tzOf(j)) === key);
  const homeOf = (id: string) => homes.find((h) => h.id === id);

  // Same day turnovers: one stay ends and the next begins at the same home on the same date.
  const turnoversOn = (key: string): Turn[] => shownHomes.flatMap((h) => {
    const out = stays.find((s) => s.property_id === h.id && s.check_out === key);
    const inn = stays.find((s) => s.property_id === h.id && s.check_in === key);
    if (!out || !inn) return [];
    const job = jobs.find((j) => j.property_id === h.id && dk(j.scheduled_start, tzOf(j)) === key) ?? null;
    const co = mins(h.checkout_time), ci = mins(h.checkin_time);
    const window = co != null && ci != null ? ci - co : null;
    const flags: string[] = [];
    if (!job) flags.push("No clean scheduled");
    else {
      const tz = tzOf(job), a = localMins(job.scheduled_start, tz), b = localMins(job.scheduled_end, tz);
      if (!job.cleaner_id && !job.company_id) flags.push("No cleaner assigned");
      if (co != null && a < co) flags.push(`Starts before checkout at ${clock(h.checkout_time)}`);
      if (ci != null && b > ci) flags.push(`Finishes after check-in at ${clock(h.checkin_time)}`);
      if (job.cleaner_id && jobs.some((o) => o.id !== job.id && o.cleaner_id === job.cleaner_id && Date.parse(o.scheduled_start) < Date.parse(job.scheduled_end) && Date.parse(o.scheduled_end) > Date.parse(job.scheduled_start))) flags.push("Cleaner booked at the same time elsewhere");
    }
    return [{ home: h, date: key, out, inn, job, window, flags }];
  });

  const next = useMemo(() => {
    const active = shownJobs.filter((j) => ["in_progress", "corrections_required"].includes(j.status));
    if (active.length) return active[0];
    return shownJobs.filter((j) => Date.parse(j.scheduled_end) >= now && ["unassigned", "scheduled"].includes(j.status)).sort((a, b) => Date.parse(a.scheduled_start) - Date.parse(b.scheduled_start))[0] ?? null;
  }, [shownJobs, now]);

  const filtersOn = !!(f.home || f.cleaner || f.company || f.status);
  const viewTabs = (
    <div className="cx-views" role="tablist" aria-label="Calendar view">
      {([["month", "Month"], ["week", "Week"], ["day", "Day"], ["timeline", "30 days"]] as [View, string][]).map(([v, l]) => (
        <button key={v} type="button" role="tab" aria-selected={view === v} className={view === v ? "on" : ""} onClick={() => { setView(v); if (v === "day" && sel) setAnchor(sel); }}>{l}</button>
      ))}
    </div>
  );
  const tools = (
    <div className="cx-tools">
      <button type="button" aria-label="Filter" className={`cx-glass${filtersOn ? " on" : ""}`} aria-expanded={showFilters} onClick={() => setShowFilters((x) => !x)}><FunnelSimpleIcon size={18} weight="bold" /><span className="cx-glass-label">{filtersOn ? "Filtered" : "Filter"}</span></button>
      <button type="button" className="cx-glass solid" onClick={() => go(`cleans/new${f.home ? `?home=${f.home}` : ""}`)}><PlusIcon size={18} weight="bold" />Add clean</button>
    </div>
  );

  // ---------- hero navigation per view ----------
  const touch = useRef<number | null>(null);
  const swipe = (dir: number) => {
    if (view === "month") { const d = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + dir, 1, 12); setMonth(dk(d, "UTC").slice(0, 7)); }
    else if (view === "week") setAnchor(addDays(anchor, 7 * dir));
    else if (view === "day") setAnchor(addDays(anchor, dir));
    else setTlStart(addDays(tlStart, 7 * dir));
  };
  const toToday = () => { setMonth(today.slice(0, 7)); setAnchor(today); setTlStart(addDays(today, -2)); setSel(null); };
  const title = view === "month" ? noon(`${month}-01`).toLocaleDateString("en-CA", { month: "long", year: "numeric" })
    : view === "week" ? `${nice(monday(anchor), { month: "short", day: "numeric" })} to ${nice(addDays(monday(anchor), 6), { month: "short", day: "numeric" })}`
    : view === "day" ? nice(anchor, { weekday: "short", month: "short", day: "numeric" })
    : `${nice(tlStart, { month: "short", day: "numeric" })} to ${nice(addDays(tlStart, 29), { month: "short", day: "numeric" })}`;

  const dots = (key: string) => {
    const js = jobsOn(key);
    const tones = js.map((j) => status(j, now).tone);
    const out: string[] = [];
    if (shownStays.some((s) => s.check_in === key || s.check_out === key)) out.push("stay");
    if (tones.includes("red")) out.push("red"); else if (tones.includes("amber")) out.push("amber");
    if (tones.some((t) => t === "green" || t === "blue")) out.push("clean"); else if (tones.includes("grey")) out.push("grey");
    return out.slice(0, 3);
  };
  // One lane per home in every date: the stay bar runs from midday check-in to midday checkout (Airbnb style),
  // and a broom badge marks a clean, coloured by its status.
  const laneHomes = shownHomes.slice(0, 6);
  const colorOf = (id: string) => HOME_COLORS[Math.max(0, homes.findIndex((h) => h.id === id)) % HOME_COLORS.length];
  const lanes = (key: string) => <span className="cx-lanes">{laneHomes.map((h) => {
    const mine = shownStays.filter((x) => x.property_id === h.id);
    const left = mine.some((x) => x.check_in < key && x.check_out >= key);
    const right = mine.some((x) => x.check_in <= key && x.check_out > key);
    const start = mine.find((x) => x.check_in === key);
    const end = mine.some((x) => x.check_out === key);
    const clean = jobsOn(key).find((j) => j.property_id === h.id);
    const tone = clean ? status(clean, now).tone : null;
    return <span key={h.id} className="cx-lane" style={{ ["--c" as string]: colorOf(h.id) }}>
      <s className={`l${left ? " on" : ""}${end ? " end" : ""}`} /><s className={`r${right ? " on" : ""}${start ? " start" : ""}`} />
      {(start || (right && noon(key).getDay() === 1)) && <em className={`cx-lane-name${start ? "" : " cont"}`}>{short(h.name)}</em>}
      {tone && <i className={`cx-cb t-${tone}`}><BroomIcon size={9} weight="bold" /></i>}
    </span>;
  })}</span>;
  const monthGrid = useMemo(() => {
    const first = `${month}-01`, start = monday(first);
    const dim = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();
    const lead = Math.round((noon(first).getTime() - noon(start).getTime()) / DAY);
    return Array.from({ length: Math.ceil((lead + dim) / 7) * 7 }, (_, i) => addDays(start, i));
  }, [month]);
  const pick = (key: string) => { if (view === "month") setSel(sel === key ? null : key); else { setAnchor(key); setSel(key); } };

  const hero = (
    <section className={`cx-hero v-${view}`} onTouchStart={(e) => { touch.current = e.touches[0].clientX; }} onTouchEnd={(e) => { if (touch.current == null) return; const dx = e.changedTouches[0].clientX - touch.current; touch.current = null; if (Math.abs(dx) > 60) swipe(dx < 0 ? 1 : -1); }}>
      <div className="cx-hero-top"><h1>Calendar</h1>{tools}</div>
      {viewTabs}
      <div className="cx-nav">
        <button type="button" className="cx-arrow" aria-label="Previous" onClick={() => swipe(-1)}><CaretLeftIcon size={18} weight="bold" /></button>
        <div className="cx-title"><strong>{title}</strong>{(view !== "month" || month !== today.slice(0, 7) || sel) && <button type="button" className="cx-today" onClick={toToday}>Today</button>}</div>
        <button type="button" className="cx-arrow" aria-label="Next" onClick={() => swipe(1)}><CaretRightIcon size={18} weight="bold" /></button>
      </div>
      {view === "month" && <div className="cx-month">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <span key={d} className="cx-wd">{d}</span>)}
        {monthGrid.map((key) => {
          const out = key.slice(0, 7) !== month;
          return <button key={key} type="button" className={`cx-date${out ? " out" : ""}${key === today ? " today" : ""}${key === sel ? " sel" : ""}`} aria-pressed={key === sel} aria-label={nice(key, { weekday: "long", month: "long", day: "numeric" })} onClick={() => pick(key)}>
            <b>{Number(key.slice(8))}</b>{lanes(key)}
          </button>;
        })}
      </div>}
      {(view === "week" || view === "day") && <div className="cx-strip">
        {Array.from({ length: 7 }, (_, i) => addDays(monday(anchor), i)).map((key) => (
          <button key={key} type="button" className={`cx-date${key === today ? " today" : ""}${view === "day" && key === anchor ? " sel" : ""}`} onClick={() => { setAnchor(key); setView("day"); }}>
            <small>{nice(key, { weekday: "short" })}</small><b>{Number(key.slice(8))}</b>{lanes(key)}
          </button>
        ))}
      </div>}
      {view !== "timeline" && <div className="cx-key">
        <span className="cx-key-homes">{laneHomes.map((h) => <span key={h.id}><i className="cx-key-bar" style={{ background: colorOf(h.id) }} />{h.name}</span>)}</span>
        <span className="cx-key-clean"><span><i className="cx-cb t-green"><BroomIcon size={9} weight="bold" /></i>Clean confirmed</span><span><i className="cx-cb t-amber"><BroomIcon size={9} weight="bold" /></i>Waiting</span><span><i className="cx-cb t-red"><BroomIcon size={9} weight="bold" /></i>Needs attention</span><span><i className="cx-cb t-blue"><BroomIcon size={9} weight="bold" /></i>Cleaning now</span></span>
      </div>}
    </section>
  );

  const filterPanel = showFilters && (
    <section className="cx-filters">
      <label>Home<select value={f.home} onChange={(e) => setF({ ...f, home: e.target.value })}><option value="">All homes</option>{homes.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select></label>
      <label>Cleaner<select value={f.cleaner} onChange={(e) => setF({ ...f, cleaner: e.target.value })}><option value="">All cleaners</option>{people.cleaners.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select></label>
      {people.companies.length > 0 && <label>Company<select value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })}><option value="">All companies</option>{people.companies.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select></label>}
      <label>Status<select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as Filters["status"] })}><option value="">Any status</option>{STATUS.map(([t, l]) => <option key={t} value={t}>{l}</option>)}</select></label>
      {filtersOn && <button type="button" className="text-button" onClick={() => setF({ home: "", cleaner: "", company: "", status: "" })}>Clear filters</button>}
    </section>
  );

  // ---------- pieces under the hero ----------
  const stayLine = (homeId: string, key: string | null) => {
    const h = homeOf(homeId); const base = key ?? today;
    const out = stays.find((s) => s.property_id === homeId && s.check_out >= base && (!key || s.check_out === key));
    const inn = stays.find((s) => s.property_id === homeId && s.check_in >= (out?.check_out ?? base) && (!key || s.check_in === key));
    if (!out && !inn) return null;
    return <span className="cx-stayline">
      {out && <span><SignOutIcon size={15} weight="duotone" />Out {rel(out.check_out, today)}{h?.checkout_time ? `, ${clock(h.checkout_time)}` : ""}</span>}
      {inn && <span><SignInIcon size={15} weight="duotone" />In {rel(inn.check_in, today)}{h?.checkin_time ? `, ${clock(h.checkin_time)}` : ""}</span>}
    </span>;
  };
  const featured = next && (() => {
    const tz = tzOf(next), st = status(next, now), key = dk(next.scheduled_start, tz);
    return <button type="button" className="cx-next" onClick={() => go(`cleans/${next.id}`)}>
      <Photo client={client} path={next.properties?.photo_path ?? homeOf(next.property_id)?.photo_path ?? null} className="cx-next-img" />
      <span className="cx-next-body">
        <span className="cx-next-top"><span className="cx-tag"><BroomIcon size={15} weight="duotone" />{st.tone === "blue" ? "Cleaning now" : "Next up"}</span><span className="cx-when">{rel(key, today)}</span></span>
        <strong>{next.properties?.name ?? homeOf(next.property_id)?.name}</strong>
        <span className="cx-line"><BroomIcon size={16} weight="duotone" />{tm(next.scheduled_start, tz)} to {tm(next.scheduled_end, tz)}</span>
        <span className="cx-line"><UserCircleIcon size={16} weight="duotone" />{person(next) || "No cleaner yet"}</span>
        {stayLine(next.property_id, key)}
        {st.tone !== "blue" && <Chip tone={st.tone} label={st.label} />}
      </span>
      <CaretRightIcon className="cx-go" size={18} />
    </button>;
  })();

  const turnCard = (t: Turn, showDate: boolean) => {
    const st = t.job ? status(t.job, now) : null, tz = t.job ? tzOf(t.job) : TZ;
    return <button type="button" key={`${t.home.id}${t.date}`} className={`cx-turn${t.flags.length ? " flag" : ""}`} onClick={() => (t.job ? go(`cleans/${t.job.id}`) : go(`cleans/new?home=${t.home.id}`))}>
      <span className="cx-turn-head"><strong>{t.home.name}</strong><span>{showDate ? `${rel(t.date, today)} · ` : ""}{t.window != null ? `${Number.isInteger(t.window / 60) ? t.window / 60 : (t.window / 60).toFixed(1)} hour window` : "Window not set"}</span></span>
      <span className="cx-track">
        <span className="cx-stop s-out"><small>Checkout</small><i><SignOutIcon size={16} weight="bold" /></i><b>{clock(t.home.checkout_time) || "Not set"}</b></span>
        <span className={`cx-stop s-clean${t.job ? "" : " none"}`}><small>Cleaning</small><i><BroomIcon size={16} weight="bold" /></i><b>{t.job ? tm(t.job.scheduled_start, tz) : "None"}</b></span>
        <span className="cx-stop s-in"><small>Check-in</small><i><SignInIcon size={16} weight="bold" /></i><b>{clock(t.home.checkin_time) || "Not set"}</b></span>
      </span>
      <span className="cx-turn-foot">{t.job ? <><span className="cx-who"><UserCircleIcon size={16} weight="duotone" />{person(t.job) || "No cleaner"}</span>{st && <Chip tone={st.tone} label={st.label} />}</> : <span className="cx-who">Tap to add a clean</span>}</span>
      {t.flags.length > 0 && <span className="cx-flags">{t.flags.map((x) => <span key={x}><WarningCircleIcon size={15} weight="fill" />{x}</span>)}</span>}
    </button>;
  };
  const turnovers = (key: string | null) => {
    const list = key ? turnoversOn(key) : Array.from({ length: 7 }, (_, i) => addDays(today, i)).flatMap((k) => turnoversOn(k));
    return <section className="cx-sec">
      <div className="cx-sec-head"><h2>Same-day turnovers</h2><span>{key ? nice(key) : "Next 7 days"}</span></div>
      {list.length ? <div className="cx-turns">{list.map((t) => turnCard(t, !key))}</div> : <p className="cx-empty">{loading ? "Loading…" : `No guest leaves and arrives on the same day ${key ? "on this date" : "in the next 7 days"}.`}</p>}
    </section>;
  };

  const homeCard = (h: Home, key: string | null) => {
    const js = key ? jobsOn(key).filter((j) => j.property_id === h.id) : shownJobs.filter((j) => j.property_id === h.id && Date.parse(j.scheduled_end) >= now && !["approved"].includes(j.status));
    const j = js[0]; const st = j ? status(j, now) : null; const tz = j ? tzOf(j) : TZ;
    return <button type="button" key={h.id} className="cx-home" onClick={() => go(`homes/${h.id}`)}>
      <Photo client={client} path={h.photo_path} className="cx-home-img" />
      <span className="cx-home-body">
        <strong>{h.name}</strong>
        {j ? <>
          <span className="cx-line"><BroomIcon size={16} weight="duotone" />{rel(dk(j.scheduled_start, tz), today)} at {tm(j.scheduled_start, tz)}{js.length > 1 ? ` · ${js.length - 1} more` : ""}</span>
          <span className="cx-line"><UserCircleIcon size={16} weight="duotone" />{person(j) || "No cleaner yet"}</span>
        </> : <span className="cx-line muted"><BroomIcon size={16} weight="duotone" />{key ? "No clean this day" : "No clean scheduled"}</span>}
        {stayLine(h.id, key)}
        {st ? <Chip tone={st.tone} label={st.label} /> : <Chip tone="grey" label="Nothing scheduled" />}
      </span>
      <CaretRightIcon className="cx-go" size={18} />
    </button>;
  };
  const homesFor = (key: string | null) => {
    let list = shownHomes;
    if (key) list = list.filter((h) => jobsOn(key).some((j) => j.property_id === h.id) || shownStays.some((s) => s.property_id === h.id && (s.check_in === key || s.check_out === key)));
    else if (f.cleaner || f.company || f.status) list = list.filter((h) => shownJobs.some((j) => j.property_id === h.id && Date.parse(j.scheduled_end) >= now));
    const nextOf = (id: string) => shownJobs.find((j) => j.property_id === id && Date.parse(j.scheduled_end) >= now)?.scheduled_start ?? "9999";
    return [...list].sort((a, b) => nextOf(a.id).localeCompare(nextOf(b.id)) || a.name.localeCompare(b.name));
  };
  const properties = (key: string | null) => {
    const list = homesFor(key);
    return <section className="cx-sec">
      <div className="cx-sec-head"><h2>{key ? `Activity on ${nice(key, { weekday: "long", month: "short", day: "numeric" })}` : "Properties and upcoming cleans"}</h2>{key && <button type="button" className="cx-all" onClick={() => setSel(null)}><XIcon size={14} weight="bold" />Show all upcoming</button>}</div>
      {list.length ? <div className="cx-homes">{list.map((h) => homeCard(h, key))}</div> : <p className="cx-empty">{loading ? "Loading…" : "No cleans, arrivals or departures on this day."}</p>}
    </section>;
  };

  // Day agenda: guests leaving, cleans, guests arriving, in time order.
  const agenda = (key: string) => {
    type Row = { at: number; el: ReactNode };
    const rows: Row[] = [];
    for (const s of shownStays.filter((x) => x.check_out === key)) { const h = homeOf(s.property_id); rows.push({ at: mins(h?.checkout_time ?? "11:00") ?? 660, el: <div className="cx-ag ag-out" key={`o${s.id}`}><i><SignOutIcon size={18} weight="duotone" /></i><span><b>{clock(h?.checkout_time ?? null) || "Checkout"}</b><strong>Guest leaves · {h?.name}</strong>{s.guest && <small>{s.guest}{s.guests ? `, ${s.guests} guests` : ""}</small>}</span></div> }); }
    for (const j of jobsOn(key)) { const tz = tzOf(j), st = status(j, now); rows.push({ at: localMins(j.scheduled_start, tz), el: <button type="button" className={`cx-ag ag-clean t-${st.tone}`} key={j.id} onClick={() => go(`cleans/${j.id}`)}><i><BroomIcon size={18} weight="duotone" /></i><span><b>{tm(j.scheduled_start, tz)} to {tm(j.scheduled_end, tz)}</b><strong>Clean · {j.properties?.name}</strong><small>{person(j) || "No cleaner yet"}</small></span><Chip tone={st.tone} label={st.label} /></button> }); }
    for (const s of shownStays.filter((x) => x.check_in === key)) { const h = homeOf(s.property_id); rows.push({ at: mins(h?.checkin_time ?? "16:00") ?? 960, el: <div className="cx-ag ag-in" key={`i${s.id}`}><i><SignInIcon size={18} weight="duotone" /></i><span><b>{clock(h?.checkin_time ?? null) || "Check-in"}</b><strong>Guest arrives · {h?.name}</strong>{s.guest && <small>{s.guest}{s.guests ? `, ${s.guests} guests` : ""}</small>}</span></div> }); }
    const staying = shownStays.filter((s) => s.check_in < key && s.check_out > key);
    return <section className="cx-sec">
      <div className="cx-sec-head"><h2>Agenda</h2><span>{rows.length} item{rows.length === 1 ? "" : "s"}</span></div>
      {staying.length > 0 && <p className="cx-staying">Guests staying: {staying.map((s) => homeOf(s.property_id)?.name).join(", ")}</p>}
      {rows.length ? <div className="cx-agenda">{rows.sort((a, b) => a.at - b.at).map((r) => r.el)}</div> : <p className="cx-empty">{loading ? "Loading…" : "Nothing scheduled this day."}</p>}
      <button type="button" className="cx-add" onClick={() => go(`cleans/new${f.home ? `?home=${f.home}` : ""}`)}><PlusIcon size={18} weight="bold" />Add a clean</button>
    </section>;
  };

  const week = () => {
    const ks = Array.from({ length: 7 }, (_, i) => addDays(monday(anchor), i));
    return <section className="cx-sec">
      <div className="cx-week">{ks.map((key) => {
        const js = jobsOn(key), outs = shownStays.filter((s) => s.check_out === key), ins = shownStays.filter((s) => s.check_in === key);
        return <div key={key} className={`cx-wday${key === today ? " today" : ""}`}>
          <button type="button" className="cx-wday-head" onClick={() => { setAnchor(key); setView("day"); }}><b>{nice(key, { weekday: "short" })}</b><span>{nice(key, { month: "short", day: "numeric" })}</span></button>
          {outs.map((s) => <span key={`o${s.id}`} className="cx-wi wi-out"><SignOutIcon size={14} weight="duotone" />{homeOf(s.property_id)?.name}</span>)}
          {js.map((j) => { const st = status(j, now); return <button type="button" key={j.id} className={`cx-wi wi-clean t-${st.tone}`} onClick={() => go(`cleans/${j.id}`)}><BroomIcon size={14} weight="duotone" /><span><b>{tm(j.scheduled_start, tzOf(j))}</b> {j.properties?.name}<small>{person(j) || "No cleaner"} · {st.label}</small></span></button>; })}
          {ins.map((s) => <span key={`i${s.id}`} className="cx-wi wi-in"><SignInIcon size={14} weight="duotone" />{homeOf(s.property_id)?.name}</span>)}
          {!js.length && !outs.length && !ins.length && <span className="cx-wi muted">Nothing scheduled</span>}
        </div>;
      })}</div>
    </section>;
  };

  // 30 day property timeline: stays above cleans, one shared grid so both scroll together; names stay fixed.
  const timeline = () => {
    const days = Array.from({ length: 30 }, (_, i) => addDays(tlStart, i));
    const col = (key: string) => Math.round((noon(key).getTime() - noon(tlStart).getTime()) / DAY);
    return <section className="cal-block os-cal cx-tl">
      <div className="cal-scroll" role="region" aria-label="30 day timeline, scroll sideways" tabIndex={0}><div className="cal-grid" style={{ ["--days" as string]: 30 }}>
        <div className="cal-row cal-head"><div className="cal-name" />{days.map((d, i) => <div key={d} style={{ gridColumn: i + 2 }} className={`cal-day ${d === today ? "today" : ""} ${[0, 6].includes(noon(d).getDay()) ? "wk" : ""}`}><small>{nice(d, { weekday: "narrow" })}</small><b>{Number(d.slice(8))}</b></div>)}</div>
        {shownHomes.map((h) => (
          <div className="cal-row os-cal-row" key={h.id}>
            <button type="button" className="cal-name os-cal-name cx-tl-name" onClick={() => go(`homes/${h.id}`)}><Photo client={client} path={h.photo_path} className="cx-tl-img" /><span>{h.name}</span></button>
            {days.map((d, i) => <div key={d} style={{ gridColumn: i + 2 }} className={`cal-cell ${d === today ? "today" : ""} ${[0, 6].includes(noon(d).getDay()) ? "wk" : ""}`} />)}
            {shownStays.filter((s) => s.property_id === h.id).map((s) => {
              const a = Math.max(0, col(s.check_in)), b = Math.min(30, col(s.check_out));
              if (b <= 0 || a >= 30) return null;
              return <button type="button" key={s.id} className={`cal-stay os-stay cx-stay${col(s.check_in) < 0 ? " cut-l" : ""}${col(s.check_out) > 30 ? " cut-r" : ""}`} style={{ gridColumn: `${a + 2} / ${b + 2}` }} onClick={() => setStay(s)}>
                <span>{s.guest ?? "Guest"}{s.guests ? ` · ${s.guests}` : ""}</span><small>{nice(s.check_in, { month: "short", day: "numeric" })} to {nice(s.check_out, { month: "short", day: "numeric" })}</small>
              </button>;
            })}
            {shownJobs.filter((j) => j.property_id === h.id).map((j) => {
              const c = col(dk(j.scheduled_start, tzOf(j))); if (c < 0 || c >= 30) return null;
              const st = status(j, now);
              return <button type="button" key={j.id} className={`cal-clean os-clean p-${st.tone}`} style={{ gridColumn: c + 2 }} title={`${tm(j.scheduled_start, tzOf(j))} · ${person(j) || "No cleaner"} · ${st.label}`} onClick={() => go(`cleans/${j.id}`)}>
                <b>{tm(j.scheduled_start, tzOf(j)).replace(/ ?[AP]M/, "")}</b><small>{(person(j) || "None").split(" ")[0]}</small>
              </button>;
            })}
          </div>
        ))}
      </div></div>
      <p className="cal-legend os-legend"><span className="lg-stay">Guest stay</span><span className="p-blue">Cleaning now</span><span className="p-green">Confirmed or approved</span><span className="p-amber">Waiting</span><span className="p-red">Needs attention</span><span className="p-grey">Completed</span></p>
    </section>;
  };

  const stayHome = stay ? homeOf(stay.property_id) : null;
  return (
    <div className={`cx v-${view}`}>
      {hero}
      {filterPanel}
      {view === "month" && <>
        {!sel && featured}
        {sel ? <>{turnoversOn(sel).length > 0 && turnovers(sel)}{properties(sel)}</> : <>{turnovers(null)}{properties(null)}</>}
      </>}
      {view === "week" && <>{week()}{turnovers(null)}</>}
      {view === "day" && <>{turnoversOn(anchor).length > 0 && turnovers(anchor)}{agenda(anchor)}</>}
      {view === "timeline" && <>{timeline()}{turnovers(null)}</>}
      {stay && <div className="cx-sheet" role="dialog" aria-label="Reservation">
        <button type="button" className="cx-scrim" aria-label="Close" onClick={() => setStay(null)} />
        <div className="cx-sheet-card">
          <div className="cx-sheet-head"><p className="eyebrow">RESERVATION</p><button type="button" className="cx-x" aria-label="Close" onClick={() => setStay(null)}><XIcon size={18} /></button></div>
          <h2>{stayHome?.name}</h2>
          <div className="cx-res">
            <span><SignInIcon size={18} weight="duotone" /><small>Check-in</small><b>{nice(stay.check_in)}{stayHome?.checkin_time ? `, ${clock(stayHome.checkin_time)}` : ""}</b></span>
            <span><SignOutIcon size={18} weight="duotone" /><small>Checkout</small><b>{nice(stay.check_out)}{stayHome?.checkout_time ? `, ${clock(stayHome.checkout_time)}` : ""}</b></span>
          </div>
          <p className="cx-res-meta">{[stay.guest, stay.guests ? `${stay.guests} guests` : "", stay.platform ? stay.platform.replace(/^./, (c) => c.toUpperCase()) : "", `${Math.round((noon(stay.check_out).getTime() - noon(stay.check_in).getTime()) / DAY)} nights`].filter(Boolean).join(" · ")}</p>
          <p className="cx-res-note">From Hospitable. Change the booking in Hospitable or Airbnb.</p>
          <div className="cx-sheet-actions">
            <button type="button" className="primary-button" onClick={() => { setStay(null); setView("day"); setAnchor(stay.check_out); }}>See checkout day</button>
            <button type="button" className="secondary-button" onClick={() => go(`homes/${stay.property_id}`)}>Open home</button>
          </div>
        </div>
      </div>}
    </div>
  );
}
