// Manager Home (operations at a glance) and Calendar (30 day property timeline: stays above, cleans below). Dec 6, 2026.
import { useCallback, useEffect, useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CaretLeftIcon, CaretRightIcon, HouseIcon, PlusIcon } from "@phosphor-icons/react";

export type OpsJob = {
  id: string; property_id: string; status: string; scheduled_start: string; scheduled_end: string; checked_in_at: string | null; checked_out_at: string | null;
  submitted_at: string | null; offer_status: string | null; cleaner_id: string | null; external_source: string | null; company_id?: string | null; company?: { full_name: string | null } | null;
  properties: { name: string; timezone: string; photo_path: string | null } | null; cleaner: { full_name: string | null } | null;
};
type Home = { id: string; name: string; photo_path: string | null };
type Stay = { id: string; property_id: string; check_in: string; check_out: string; guests: number | null; platform: string | null; guest: string | null };

const FIELDS = "id,property_id,status,scheduled_start,scheduled_end,checked_in_at,checked_out_at,submitted_at,offer_status,cleaner_id,company_id,external_source,properties(name,timezone,photo_path),cleaner:profiles!jobs_cleaner_id_fkey(full_name),company:rs_contacts!jobs_company_id_fkey(full_name)";
const GRACE = 15 * 60000;
const time = (iso: string, tz?: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).replace(":00", "");
const dayKey = (d: Date | string) => new Date(d).toLocaleDateString("en-CA");
const who = (j: OpsJob) => j.cleaner?.full_name || (j.cleaner_id ? "Team member" : j.company?.full_name ? `${j.company.full_name} (choosing)` : "No cleaner");
const OPEN = ["unassigned", "scheduled"];

/** What a clean needs right now, as a word and a colour. */
export function stateOf(j: OpsJob, now = Date.now()): { label: string; tone: "red" | "amber" | "green" | "blue" | "grey" } {
  const start = Date.parse(j.scheduled_start), end = Date.parse(j.scheduled_end);
  if (["in_progress", "corrections_required"].includes(j.status)) return { label: j.status === "corrections_required" ? "Fixing corrections" : "Cleaning now", tone: "blue" };
  if (j.status === "awaiting_qc") return { label: "Waiting for review", tone: "amber" };
  if (j.status === "not_guest_ready") return { label: "Not guest ready", tone: "red" };
  if (j.status === "approved") return { label: "Approved", tone: "green" };
  if (j.status === "cancelled") return { label: "Cancelled", tone: "grey" };
  if (OPEN.includes(j.status) && !j.checked_in_at && now > start + GRACE && now < end) return { label: "Late", tone: "red" };
  if (OPEN.includes(j.status) && now >= end) return { label: "Missed", tone: "red" };
  if (!j.cleaner_id && j.company_id) return { label: "Company choosing cleaner", tone: "amber" };
  if (!j.cleaner_id || j.status === "unassigned") return { label: "No cleaner", tone: "red" };
  if (j.offer_status === "declined" || j.offer_status === "expired") return { label: j.offer_status === "declined" ? "Declined" : "Not answered", tone: "red" };
  if (j.offer_status === "offered") return { label: "Waiting for answer", tone: "amber" };
  return { label: "Accepted", tone: "green" };
}

function usePhoto(client: SupabaseClient, path: string | null | undefined) {
  const [url, setUrl] = useState("");
  useEffect(() => { let live = true; setUrl(""); if (path) void client.storage.from("reference-photos").createSignedUrl(path, 3600).then(({ data }) => { if (live && data?.signedUrl) setUrl(data.signedUrl); }); return () => { live = false; }; }, [client, path]);
  return url;
}

// ---------- Home ----------
type Bucket = { key: string; label: string; tone: "red" | "amber" | "green" | "blue" | "grey"; jobs: OpsJob[] };
export function OpsHome({ client, go }: { client: SupabaseClient; go: (p?: string) => void }) {
  const [jobs, setJobs] = useState<OpsJob[] | null>(null);
  const [now, setNow] = useState(Date.now());
  const [pick, setPick] = useState("");
  const load = useCallback(async () => {
    const from = new Date(Date.now() - 3 * 86400000).toISOString(), to = new Date(Date.now() + 8 * 86400000).toISOString();
    const [a, b] = await Promise.all([
      client.from("jobs").select(FIELDS).neq("status", "cancelled").gte("scheduled_end", from).lte("scheduled_start", to).order("scheduled_start"),
      client.from("jobs").select(FIELDS).in("status", ["awaiting_qc", "not_guest_ready", "in_progress", "corrections_required"]).order("scheduled_start"),
    ]);
    const all = new Map<string, OpsJob>();
    for (const j of [...((a.data ?? []) as unknown as OpsJob[]), ...((b.data ?? []) as unknown as OpsJob[])]) all.set(j.id, j);
    setJobs([...all.values()]); setNow(Date.now());
  }, [client]);
  useEffect(() => { void load(); const t = window.setInterval(() => void load(), 60000); return () => window.clearInterval(t); }, [load]);
  const today = dayKey(new Date(now));
  const list = jobs ?? [];
  const future = (j: OpsJob) => Date.parse(j.scheduled_end) > now && OPEN.includes(j.status);
  const buckets: Bucket[] = [
    { key: "today", label: "Today's cleans", tone: "blue", jobs: list.filter((j) => dayKey(j.scheduled_start) === today) },
    { key: "working", label: "Cleaning now", tone: "blue", jobs: list.filter((j) => ["in_progress", "corrections_required"].includes(j.status)) },
    { key: "late", label: "Late arrivals", tone: "red", jobs: list.filter((j) => stateOf(j, now).label === "Late") },
    { key: "qc", label: "Waiting for review", tone: "amber", jobs: list.filter((j) => ["awaiting_qc", "not_guest_ready"].includes(j.status)) },
    { key: "unassigned", label: "No cleaner", tone: "red", jobs: list.filter((j) => future(j) && !j.company_id && (!j.cleaner_id || j.status === "unassigned")) },
    { key: "pending", label: "Waiting for answer", tone: "amber", jobs: list.filter((j) => future(j) && j.cleaner_id && j.offer_status === "offered") },
    { key: "declined", label: "Declined", tone: "red", jobs: list.filter((j) => future(j) && ["declined", "expired"].includes(j.offer_status ?? "")) },
    { key: "accepted", label: "Accepted", tone: "green", jobs: list.filter((j) => future(j) && j.cleaner_id && j.status === "scheduled" && (j.offer_status === "accepted" || !j.offer_status)) },
    { key: "upcoming", label: "Next 7 days", tone: "grey", jobs: list.filter((j) => future(j) && dayKey(j.scheduled_start) !== today) },
  ];
  const first = ["working", "late", "qc", "unassigned", "declined", "pending", "today", "upcoming"].map((k) => buckets.find((b) => b.key === k)!).find((b) => b.jobs.length)?.key ?? "today";
  const shown = buckets.find((b) => b.key === (pick || first)) ?? buckets[0];
  return (
    <>
      <div className="tot-pagehead"><div><p className="eyebrow">{new Date(now).toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" })}</p><h1>Operations</h1></div>
        <button type="button" className="primary-button tot-new" onClick={() => go("cleans/new")}><PlusIcon size={20} weight="bold" />Add clean</button></div>
      {jobs === null ? <p className="section-description">Loading…</p> : (
        <>
          <div className="ops-tiles">{buckets.map((b) => (
            <button type="button" key={b.key} className={`ops-tile t-${b.jobs.length ? b.tone : "grey"} ${shown.key === b.key ? "on" : ""}`} onClick={() => setPick(b.key)}>
              <strong>{b.jobs.length}</strong><span>{b.label}</span>
            </button>
          ))}</div>
          <section className="tot-section">
            <h2>{shown.label}</h2>
            {shown.jobs.length ? <div className="ops-cards">{shown.jobs.map((j) => <OpsCard key={j.id} client={client} job={j} now={now} go={go} />)}</div>
              : <p className="section-description">Nothing here right now.</p>}
          </section>
        </>
      )}
    </>
  );
}
function OpsCard({ client, job, now, go }: { client: SupabaseClient; job: OpsJob; now: number; go: (p?: string) => void }) {
  const photo = usePhoto(client, job.properties?.photo_path);
  const tz = job.properties?.timezone, s = stateOf(job, now);
  const mins = job.checked_in_at && !job.checked_out_at ? Math.round((now - Date.parse(job.checked_in_at)) / 60000) : null;
  return (
    <button type="button" className={`ops-card b-${s.tone}`} onClick={() => go(`cleans/${job.id}`)}>
      {photo ? <img src={photo} alt="" /> : <span className="ops-ph"><HouseIcon size={26} weight="duotone" /></span>}
      <span className="ops-body">
        <strong>{job.properties?.name ?? "Home"}</strong>
        <small>{new Date(job.scheduled_start).toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric", timeZone: tz })} · {time(job.scheduled_start, tz)} to {time(job.scheduled_end, tz)}</small>
        <small>{who(job)}{mins !== null ? ` · ${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, "0")} so far` : ""}</small>
      </span>
      <span className={`ops-pill p-${s.tone}`}>{s.label}</span>
    </button>
  );
}

// ---------- Calendar ----------
const DAYS = 30;
export function OpsCalendar({ client, go }: { client: SupabaseClient; go: (p?: string) => void }) {
  const [offset, setOffset] = useState(0);
  const start = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 2 + offset); return d; }, [offset]);
  const days = useMemo(() => Array.from({ length: DAYS }, (_, i) => new Date(start.getTime() + i * 86400000)), [start]);
  const end = days[DAYS - 1];
  const [homes, setHomes] = useState<Home[]>([]);
  const [jobs, setJobs] = useState<OpsJob[]>([]);
  const [stays, setStays] = useState<Stay[]>([]);
  useEffect(() => {
    void (async () => {
      const to = new Date(end.getTime() + 86400000).toISOString();
      const [h, j, r] = await Promise.all([
        client.from("properties").select("id,name,photo_path").is("archived_at", null).order("name"),
        client.from("jobs").select(FIELDS).neq("status", "cancelled").gte("scheduled_start", start.toISOString()).lt("scheduled_start", to).order("scheduled_start"),
        client.rpc("tot_occupancy", { p_from: dayKey(start), p_to: dayKey(end) }),
      ]);
      setHomes((h.data ?? []) as Home[]); setJobs((j.data ?? []) as unknown as OpsJob[]); setStays((r.data ?? []) as Stay[]);
    })();
  }, [client, start, end]);
  const col = (d: string) => Math.round((Date.parse(`${d}T12:00:00`) - start.getTime()) / 86400000);
  const today = dayKey(new Date());
  const head = (
    <div className="cal-row cal-head">
      <div className="cal-name" />
      {days.map((d, i) => <div key={d.toISOString()} style={{ gridColumn: i + 2 }} className={`cal-day ${dayKey(d) === today ? "today" : ""} ${[0, 6].includes(d.getDay()) ? "wk" : ""}`}><small>{d.toLocaleDateString("en-CA", { weekday: "narrow" })}</small><b>{d.getDate()}</b></div>)}
    </div>
  );
  return (
    <>
      <div className="tot-pagehead"><div><p className="eyebrow">CALENDAR</p><h1>{start.toLocaleDateString("en-CA", { month: "long", day: "numeric" })} to {end.toLocaleDateString("en-CA", { month: "long", day: "numeric" })}</h1></div>
        <div className="tot-weeknav">
          <button type="button" className="secondary-button" aria-label="Earlier" onClick={() => setOffset((o) => o - 7)}><CaretLeftIcon size={18} /></button>
          <button type="button" className="secondary-button" onClick={() => setOffset(0)}>Today</button>
          <button type="button" className="secondary-button" aria-label="Later" onClick={() => setOffset((o) => o + 7)}><CaretRightIcon size={18} /></button>
          <button type="button" className="primary-button tot-new" onClick={() => go("cleans/new")}><PlusIcon size={20} weight="bold" />Add clean</button>
        </div></div>
      <section className="cal-block">
        <h2>Guest stays</h2>
        <div className="cal-scroll"><div className="cal-grid" style={{ ["--days" as string]: DAYS }}>
          {head}
          {homes.map((h) => (
            <div className="cal-row" key={h.id}>
              <div className="cal-name">{h.name}</div>
              {days.map((d, i) => <div key={d.toISOString()} style={{ gridColumn: i + 2 }} className={`cal-cell ${dayKey(d) === today ? "today" : ""}`} />)}
              {stays.filter((s) => s.property_id === h.id).map((s) => {
                const a = Math.max(0, col(s.check_in)) , b = Math.min(DAYS, col(s.check_out));
                if (b <= 0 || a >= DAYS) return null;
                return <div key={s.id} className="cal-stay" style={{ gridColumn: `${a + 2} / ${b + 2}`, gridRow: 1 }} title={`${s.check_in} to ${s.check_out}`}>{s.guest ?? "Booked"}{s.guests ? ` · ${s.guests}` : ""}</div>;
              })}
            </div>
          ))}
        </div></div>
      </section>
      <section className="cal-block">
        <h2>Cleans</h2>
        <div className="cal-scroll"><div className="cal-grid" style={{ ["--days" as string]: DAYS }}>
          {head}
          {homes.map((h) => (
            <div className="cal-row" key={h.id}>
              <div className="cal-name">{h.name}</div>
              {days.map((d, i) => {
                const list = jobs.filter((j) => j.property_id === h.id && dayKey(j.scheduled_start) === dayKey(d));
                return (
                  <div key={d.toISOString()} style={{ gridColumn: i + 2 }} className={`cal-cell ${dayKey(d) === today ? "today" : ""}`}>
                    {list.map((j) => { const s = stateOf(j); return <button type="button" key={j.id} className={`cal-clean p-${s.tone}`} title={`${time(j.scheduled_start, j.properties?.timezone)} · ${who(j)} · ${s.label}`} onClick={() => go(`cleans/${j.id}`)}>{time(j.scheduled_start, j.properties?.timezone).replace(/ ?[AP]M/, "")}<small>{(j.cleaner?.full_name ?? (j.cleaner_id ? "Team" : j.company?.full_name ?? "None")).split(" ")[0]}</small></button>; })}
                  </div>
                );
              })}
            </div>
          ))}
        </div></div>
        <p className="cal-legend"><span className="p-green">Accepted or approved</span><span className="p-amber">Waiting</span><span className="p-red">Needs action</span><span className="p-blue">Cleaning now</span></p>
      </section>
    </>
  );
}
